/**
 * MAPWAR 立绘调校
 * 访问：http://localhost:5173/portrait-tuner.html
 */
import {
    PORTRAIT_ADJUST_NEUTRAL,
    PORTRAIT_GUIDE_PREVIEW_CHIN_LINE_Y,
    PORTRAIT_GUIDE_PREVIEW_CHEST_LINE_X,
    PORTRAIT_GUIDE_PREVIEW_EYE_LINE_Y,
    PORTRAIT_GUIDE_PREVIEW_FACE_OVAL_CENTER_DX,
    PORTRAIT_GUIDE_PREVIEW_FACE_OVAL_CENTER_DY,
    PORTRAIT_GUIDE_PREVIEW_FACE_OVAL_H,
    PORTRAIT_GUIDE_PREVIEW_FACE_OVAL_W,
    PORTRAIT_GUIDE_PREVIEW_TOP_LINE_Y,
    PORTRAIT_GUIDE_PREVIEW_WAIST_LINE_Y,
    applyPortraitAdjustToElement,
    applyPortraitEdgeMask,
    hasPortraitImageOverride,
    resolvePortraitAdjust,
} from '../config/PortraitAdjust';

import {
    DEFAULT_PORTRAIT_ADJUST,
    PORTRAIT_GUIDE_DEFAULT,
    type PortraitAdjustData,
    type PortraitAdjustValues,
    type PortraitFolderGuide,
} from '../data/portrait_adjust';
import { HUGUANG_CITY_IDS } from '../data/cities_v2';
import { ALL_BRANCHES_MAP, toCulture66 } from '../systems/CultureHierarchy';
import { getFactionCultureAt } from '../data/FactionCulture';
import '../data/FactionEra';   // 登记「武将文化随势力年代走」，少了它 getGeneralCulture 只查静态表
import { getGeneralCulture } from '../data/GeneralCulture';

type ImageEntry = { path: string; hash: string };
type CatalogEntry = { folder: string; label: string; images: ImageEntry[] };

function safeCardId(path: string): string {
    return encodeURIComponent(path).replace(/[^a-z0-9]/gi, '');
}

const SLIDER = {
    scale: { min: 0.4, max: 2.2, step: 0.01 },
    offset: { min: -240, max: 240, step: 1 },
} as const;

const DEFAULT_GUIDE: PortraitFolderGuide = { ...PORTRAIT_GUIDE_DEFAULT };

let adjustData: PortraitAdjustData = structuredClone(DEFAULT_PORTRAIT_ADJUST);
/** 本页改过的 images 键；保存时先取磁盘最新，只覆盖这些键——防止用本页旧快照整份覆盖掉 F2/其它标签页刚存的调校 */
const dirtyKeys = new Set<string>();
let portraitCatalog: CatalogEntry[] = [];
let selectedFolder = '';
let selectedImage = '';
let draft: Required<PortraitAdjustValues> = { ...PORTRAIT_ADJUST_NEUTRAL };
let dirty = false;
/**
 * draft 每改一次 +1。保存要跨两次 await（先拉盘再写盘），期间用户完全可能继续按方向键；
 * 若保存结束时无条件 dirty=false，就会把这段时间的改动当成"已保存"静默丢掉
 * （屏幕上还显示着新位置，切走再切回就变回去了）。所以只在版本号没变时才清 dirty。
 */
let editVersion = 0;

/**
 * 串行闸：保存 / 切图 / 切文件夹都是异步的，并发跑会互相踩
 * （快速连按 [ ] 时，先发起的那次在 await 后又把 selectedImage 写回自己的旧目标）。
 * 所有会改全局状态的异步操作一律排队执行。
 */
let opQueue: Promise<unknown> = Promise.resolve();
function serialize<T>(task: () => Promise<T>): Promise<T> {
    const run = opQueue.then(task, task);
    opQueue = run.catch(() => { /* 失败不阻断后续排队 */ });
    return run;
}

type GeneralEntry = { generalId: string; generalName: string; factionId: string; factionName: string; portrait: string; region: string; cityName: string; portraitFolder: string; cultureLabel: string };
let generals: GeneralEntry[] = [];
let selectedGeneralId = '';
/** 按势力筛选武将列表；空串＝全部势力 */
let selectedFactionId = '';

const app = document.getElementById('app')!;
app.innerHTML = `
<header class="pt-header">
  <div class="pt-title">MAPWAR 立绘调校</div>
  <div class="pt-header-actions">
    <span class="pt-hint">快捷键：[ ] 上/下一张，方向键平移，W/S 缩放（Shift 加速），Ctrl+S 保存</span>
    <a href="/" class="pt-link">← 返回游戏</a>
    <button type="button" id="pt-undo-delete" class="pt-btn pt-btn-danger" hidden>撤销删除</button>
    <button type="button" id="pt-reload" class="pt-btn pt-btn-ghost">重新加载</button>
    <button type="button" id="pt-save-file" class="pt-btn pt-btn-primary">保存 (Ctrl+S)</button>
  </div>
</header>
<div class="pt-body">
  <aside class="pt-sidebar">
    <label class="pt-label">文件夹
      <select id="pt-folder" class="pt-select"></select>
    </label>
    <input id="pt-search" class="pt-input" type="search" placeholder="搜索文件名…" />
    <div id="pt-stats" class="pt-stats"></div>
    <div id="pt-save-toast" class="pt-save-toast"></div>
    <div style="margin-top:14px;padding-top:12px;border-top:1px solid #2a2620;">
      <div style="font-weight:600;margin-bottom:6px;">给武将绑定立绘</div>
      <div style="font-size:12px;color:#9a8f7d;margin-bottom:8px;">先在右侧点选一张图，再按势力挑或搜索选中武将，点绑定。只把武将「指向」该图，不移动/复制任何立绘文件。建议选与武将同文化区的图。</div>
      <select id="pt-gen-faction" class="pt-select" style="width:100%;margin-bottom:6px;"></select>
      <input id="pt-gen-search" class="pt-input" type="search" placeholder="搜索武将名 / ID…" style="width:100%;margin-bottom:6px;" />
      <select id="pt-gen-select" class="pt-select" size="8" style="width:100%;"></select>
      <div id="pt-gen-current" style="font-size:12px;color:#c8bda8;margin:6px 0;word-break:break-all;"></div>
      <div id="pt-gen-portrait" class="pt-gen-portrait"></div>
      <button type="button" id="pt-bind-btn" class="pt-btn pt-btn-primary" style="width:100%;" disabled>绑定选中图给该武将</button>
      <div id="pt-bind-status" style="font-size:12px;margin-top:6px;min-height:16px;"></div>
    </div>
    <div style="margin-top:14px;padding-top:12px;border-top:1px solid #2a2620;">
      <div id="pt-missing-title" style="font-weight:600;margin-bottom:6px;">❌ 缺失立绘报错</div>
      <div id="pt-missing-report-box" class="pt-missing-report-box" style="display:none;">
        <div class="pt-missing-actions">
          <button type="button" id="pt-missing-copy-report" class="pt-btn pt-missing-btn">复制完整报告</button>
          <button type="button" id="pt-missing-copy-names" class="pt-btn pt-missing-btn">复制势力+人名</button>
        </div>
        <textarea id="pt-missing-report" class="pt-missing-report" readonly rows="4" title="可直接全选复制"></textarea>
      </div>
      <div id="pt-missing-list" style="font-size:12px;max-height:240px;overflow-y:auto;"></div>
    </div>
    <div style="margin-top:14px;padding-top:12px;border-top:1px solid #2a2620;">
      <div style="font-weight:600;margin-bottom:6px;">⚠️ 立绘重复检测</div>
      <div id="pt-dup-list" style="font-size:12px;color:#e8c878;max-height:200px;overflow-y:auto;"></div>
    </div>
  </aside>
  <main class="pt-main">
    <div class="pt-grid" id="pt-grid"></div>
  </main>
</div>
`;

injectStyles();

const els = {
    folder: document.getElementById('pt-folder') as HTMLSelectElement,
    search: document.getElementById('pt-search') as HTMLInputElement,
    stats: document.getElementById('pt-stats')!,
    grid: document.getElementById('pt-grid')!,
    saveToast: document.getElementById('pt-save-toast')!,
    genSearch: document.getElementById('pt-gen-search') as HTMLInputElement,
    genSelect: document.getElementById('pt-gen-select') as HTMLSelectElement,
    genFaction: document.getElementById('pt-gen-faction') as HTMLSelectElement,
    genCurrent: document.getElementById('pt-gen-current')!,
    genPortrait: document.getElementById('pt-gen-portrait')!,
    bindBtn: document.getElementById('pt-bind-btn') as HTMLButtonElement,
    bindStatus: document.getElementById('pt-bind-status')!,
    missingTitle: document.getElementById('pt-missing-title')!,
    missingReportBox: document.getElementById('pt-missing-report-box')!,
    missingReport: document.getElementById('pt-missing-report') as HTMLTextAreaElement,
    missingCopyReportBtn: document.getElementById('pt-missing-copy-report') as HTMLButtonElement,
    missingCopyNamesBtn: document.getElementById('pt-missing-copy-names') as HTMLButtonElement,
    missingList: document.getElementById('pt-missing-list')!,
    dupList: document.getElementById('pt-dup-list')!,
    undoDeleteBtn: document.getElementById('pt-undo-delete') as HTMLButtonElement,
};

function injectStyles(): void {
    const style = document.createElement('style');
    style.textContent = `
      .pt-header {
        display: flex; align-items: center; justify-content: space-between;
        padding: 10px 16px; border-bottom: 1px solid #2a2620; background: #141210;
      }
      .pt-title { font-size: 18px; font-weight: 700; color: #f5e6c8; }
      .pt-header-actions { display: flex; gap: 16px; align-items: center; }
      .pt-link { color: #8ab4c4; font-size: 13px; text-decoration: none; }
      .pt-hint { font-size: 13px; color: #a89f7a; }
      .pt-body { flex: 1; display: flex; min-height: 0; }
      .pt-sidebar {
        width: 260px; border-right: 1px solid #2a2620; padding: 12px;
        display: flex; flex-direction: column; gap: 8px; background: #12100e;
        overflow-y: auto;
      }
      .pt-missing-report-box {
        margin-bottom: 8px; display: flex; flex-direction: column; gap: 6px;
      }
      .pt-missing-actions {
        display: flex; gap: 6px; flex-wrap: wrap;
      }
      .pt-missing-btn {
        flex: 1; padding: 4px 8px; font-size: 11px; white-space: nowrap;
      }
      .pt-missing-report {
        width: 100%; resize: vertical; min-height: 68px;
        background: #1a1414; border: 1px solid #5c2b2b; border-radius: 3px;
        color: #f0d8d0; font-size: 11px; line-height: 1.45; padding: 6px;
        font-family: Consolas, "Microsoft YaHei", monospace;
        user-select: text;
      }
      .pt-missing-item {
        margin-bottom: 6px; padding: 5px 7px; background: #2c1717;
        border: 1px solid #5c2b2b; border-radius: 3px; cursor: text;
        transition: background 0.12s, border-color 0.12s;
        user-select: text;
      }
      .pt-missing-item:hover { background: #3b1e1e; border-color: #8c3f3f; }
      .pt-missing-name { color: #ffb4a8; font-weight: 600; }
      .pt-missing-faction { color: #f5d78e; margin-right: 4px; }
      .pt-missing-reason { color: #e09686; font-size: 11px; word-break: break-all; margin-top: 2px; }
      .pt-missing-meta { color: #a88880; font-size: 10px; margin-top: 2px; }
      .pt-main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
      .pt-label { font-size: 12px; color: #a89f8f; display: flex; flex-direction: column; gap: 4px; }
      .pt-select, .pt-input {
        background: #1c1916; border: 1px solid #3a342c; color: #eee; border-radius: 4px; padding: 6px 8px;
      }
      .pt-stats { font-size: 11px; color: #888; margin-top: 10px; }
      
      .pt-grid {
        flex: 1; padding: 16px; overflow-y: auto;
        display: grid; grid-template-columns: repeat(auto-fill, minmax(600px, 1fr));
        gap: 20px; background: #1a1816;
      }
      .pt-grid-card {
        background: #1a1815; border: 2px solid transparent; border-radius: 6px;
        cursor: pointer; transition: border-color 0.15s, box-shadow 0.15s;
      }
      .pt-grid-card:hover { border-color: #3a342c; }
      .pt-grid-card.is-active {
        border-color: #f5d78e; box-shadow: 0 0 0 2px #f5d78e;
      }
      .pt-grid-canvas-wrap {
        /* 立绘逻辑高严格 = 游戏战斗立绘高 uiPx(550)=385px，保证 offset 像素位移与游戏一致；
           显示用 --pt-zoom 整体放大看清脸，不改变内部相对关系（所见即游戏所得）。
           若游戏 COMBAT_UI_SCALE(0.7) 或 max-height(550) 变了，--pt-stage-h 需同步。 */
        --pt-stage-h: 385px;
        --pt-zoom: 2.4;
        width: 100%; height: calc(var(--pt-stage-h) * var(--pt-zoom));
        position: relative; overflow: hidden;
        border-radius: 4px 4px 0 0;
        display: flex; align-items: flex-end; justify-content: center;
        background-color: #2e2e34;
        background-image:
          linear-gradient(45deg, #3a3a42 25%, transparent 25%),
          linear-gradient(-45deg, #3a3a42 25%, transparent 25%),
          linear-gradient(45deg, transparent 75%, #3a3a42 75%),
          linear-gradient(-45deg, transparent 75%, #3a3a42 75%);
        background-size: 12px 12px;
        background-position: 0 0, 0 6px, 6px -6px, -6px 0;
      }
      .pt-grid-img-slot { display: contents; }
      .img-wrapper {
        position: relative; height: var(--pt-stage-h); display: inline-block;
        transform: scale(var(--pt-zoom)); transform-origin: center bottom;
      }
      .img-wrapper img {
        height: 100%; width: auto; max-width: none; display: block;
        filter: drop-shadow(0 12px 20px rgba(0, 0, 0, 0.5));
      }
      .pt-grid-foot { display: flex; align-items: center; gap: 8px; padding-right: 8px; border-top: 1px solid #2a2620; }
      .pt-grid-name {
        flex: 1; min-width: 0;
        padding: 10px; font-size: 15px; font-weight: bold; color: #a89f8f; text-align: center;
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      }
      .pt-grid-del { flex: none; max-width: 60%; padding: 4px 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .pt-grid-card.is-tuned .pt-grid-name::before { content: '● '; color: #7cb87c; }
      
      .pt-crosshair { position:absolute; inset:0; pointer-events:none; z-index:6; }
      .pt-crosshair .ch-face {
          position:absolute; box-sizing:border-box;
          border:2px dashed #e8c878; border-radius:50%;
          background:rgba(232,200,120,0.07);
          box-shadow:0 0 10px rgba(232,200,120,0.45);
      }
      .pt-crosshair .ch-top { position:absolute; left:0; right:0; height:0; border-top:2px dashed #ffa8ec; box-shadow:0 0 6px rgba(255,168,236,0.85); }
      .pt-crosshair .ch-eye { position:absolute; left:0; right:0; height:0; border-top:2px dashed #6ec8ff; box-shadow:0 0 6px rgba(96,196,255,0.85); }
      .pt-crosshair .ch-chin { position:absolute; left:0; right:0; height:0; border-top:2px dashed #88e0d0; box-shadow:0 0 6px rgba(120,220,200,0.8); }
      .pt-crosshair .ch-waist { position:absolute; left:0; right:0; height:0; border-top:2px dashed #c8a8e8; box-shadow:0 0 6px rgba(200,168,232,0.75); }
      .pt-crosshair .ch-mid { position:absolute; top:0; bottom:0; width:0; border-left:2px dashed #ff9a7a; box-shadow:0 0 6px rgba(255,120,80,0.85); }

      .pt-btn {
        background: #2a2620; color: #e8e0d0; border: 1px solid #4a4238;
        border-radius: 4px; padding: 6px 16px; cursor: pointer; font-size: 13px; font-weight: 600;
      }
      .pt-btn:hover { background: #3a342c; }
      .pt-btn-primary { background: #5a4a28; border-color: #8a7038; color: #fff8e8; }
      .pt-btn-ghost { background: transparent; }
      .pt-btn-danger { background: transparent; border-color: #6a3a3a; color: #e09686; }
      .pt-btn-danger:hover { background: #3b1e1e; }
      .pt-btn-danger.is-armed { background: #a03028; border-color: #d8584c; color: #fff; }
      .pt-save-toast {
        margin-top: 12px; padding: 10px; border-radius: 4px; font-size: 12px;
        background: #1a3020; color: #9fd4a8; border: 1px solid #3a6a48;
        min-height: 1.2em;
        /* 🔴 [2026-10-16 主人令「错误提示显示太短，还没看完就不显示了，请长一点」] */
        line-height: 1.5; white-space: pre-wrap; user-select: text;
      }
      .pt-save-toast:empty { display: none; }
      .pt-save-toast.is-error { background: #301a1a; color: #ffb4a8; border-color: #6a3a3a; cursor: pointer; }
      .pt-save-toast.is-error::after { content: '  ✕ 点一下关闭'; opacity: 0.55; font-size: 11px; }
      .pt-gen-portrait {
        width: 100%; aspect-ratio: 3/4; background: #1c1916; border: 1px solid #3a342c;
        border-radius: 4px; overflow: hidden; position: relative; display: none;
        margin-bottom: 8px;
      }
      .pt-gen-portrait.has-img { display: block; }
      .pt-gen-portrait img {
        width: 100%; height: 100%; object-fit: cover; object-position: center top;
      }
      #app { height: 100vh; }
    `;
    document.head.appendChild(style);
}

function getFolderGuide(folder: string): PortraitFolderGuide {
    const g = adjustData.folderGuides?.[folder];
    if (!g) return { ...DEFAULT_GUIDE };
    return {
        samplePath: g.samplePath ?? '',
        eyeLineY: g.eyeLineY ?? DEFAULT_GUIDE.eyeLineY,
        chestLineX: g.chestLineX ?? DEFAULT_GUIDE.chestLineX,
    };
}

/** 目录索引：O(1) 查立绘 hash、存在性、内容重复组（省去重复全盘扫哈希） */
const pathToHash = new Map<string, string>();
const hashToPaths = new Map<string, string[]>();
/** 内容完全相同的立绘分组：path → 同组其它文件 */
const duplicateSiblings = new Map<string, string[]>();

function escapeHtml(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function rebuildCatalogIndexes(): void {
    pathToHash.clear();
    hashToPaths.clear();
    duplicateSiblings.clear();
    for (const cat of portraitCatalog) {
        for (const img of cat.images) {
            pathToHash.set(img.path, img.hash);
            if (!img.hash) continue;
            const arr = hashToPaths.get(img.hash);
            if (arr) arr.push(img.path);
            else hashToPaths.set(img.hash, [img.path]);
        }
    }
    for (const paths of hashToPaths.values()) {
        if (paths.length < 2) continue;
        for (const p of paths) {
            duplicateSiblings.set(p, paths.filter((q) => q !== p));
        }
    }
}

function getImageHashTag(path: string): string {
    const hash = pathToHash.get(path);
    return hash ? hash.slice(0, 10) : '';
}

function buildThumbUrl(path: string): string {
    const v = getImageHashTag(path);
    return `/api/portrait-thumb?path=${encodeURIComponent(path)}${v ? `&v=${v}` : ''}`;
}

const isPng = (p: string) => /\.png$/i.test(p);
/** 自动选中只挑 webp：PNG 要主人自己点了才转换 */
const firstWebp = (images: string[]) => images.find((p) => !isPng(p)) ?? '';

function getFilteredImages(): string[] {
    const cat = portraitCatalog.find((c) => c.folder === selectedFolder);
    if (!cat) return [];
    const q = els.search.value.trim().toLowerCase();
    let imgs = cat.images.map(i => i.path);
    if (q) imgs = imgs.filter(p => p.toLowerCase().includes(q));
    // 待转换的 PNG 排最前面，一眼看得到
    return [...imgs.filter(isPng), ...imgs.filter((p) => !isPng(p))];
}

function renderGrid(): void {
    const images = getFilteredImages();
    if (!images.includes(selectedImage) && images.length > 0) {
        selectedImage = firstWebp(images);
        loadDraftForSelected();
    }

    const folderG = getFolderGuide(selectedFolder);
    const topPct = (PORTRAIT_GUIDE_PREVIEW_TOP_LINE_Y * 100).toFixed(1);
    const eyePct = (PORTRAIT_GUIDE_PREVIEW_EYE_LINE_Y * 100).toFixed(1);
    const chinPct = (PORTRAIT_GUIDE_PREVIEW_CHIN_LINE_Y * 100).toFixed(1);
    const waistPct = (PORTRAIT_GUIDE_PREVIEW_WAIST_LINE_Y * 100).toFixed(1);
    const chestPct = (PORTRAIT_GUIDE_PREVIEW_CHEST_LINE_X * 100).toFixed(1);
    const ovalW = PORTRAIT_GUIDE_PREVIEW_FACE_OVAL_W * 100;
    const ovalH = PORTRAIT_GUIDE_PREVIEW_FACE_OVAL_H * 100;
    const ovalCx = (PORTRAIT_GUIDE_PREVIEW_CHEST_LINE_X + PORTRAIT_GUIDE_PREVIEW_FACE_OVAL_CENTER_DX) * 100;
    const ovalCy = (PORTRAIT_GUIDE_PREVIEW_EYE_LINE_Y + PORTRAIT_GUIDE_PREVIEW_FACE_OVAL_CENTER_DY) * 100;

    els.grid.innerHTML = images.map((path) => {
        const name = path.split('/').pop() ?? path;
        const active = path === selectedImage ? ' is-active' : '';
        const mark = hasPortraitImageOverride(path, adjustData) ? ' is-tuned' : '';
        
        return `
          <div class="pt-grid-card${active}${mark}" data-path="${path}" id="card-${safeCardId(path)}">
            <div class="pt-grid-canvas-wrap">
              <div class="pt-grid-img-slot">
                <div class="img-wrapper">
                  <img src="${buildThumbUrl(path)}" data-img-path="${path}" loading="lazy" decoding="async" />
                  <div class="pt-crosshair">
                    <div class="ch-face" style="left: ${ovalCx - ovalW / 2}%; top: ${ovalCy - ovalH / 2}%; width: ${ovalW}%; height: ${ovalH}%;"></div>
                    <div class="ch-top" style="top: ${topPct}%;"></div>
                    <div class="ch-eye" style="top: ${eyePct}%;"></div>
                    <div class="ch-chin" style="top: ${chinPct}%;"></div>
                    <div class="ch-waist" style="top: ${waistPct}%;"></div>
                    <div class="ch-mid" style="left: ${chestPct}%;"></div>
                  </div>
                </div>
              </div>
            </div>
            <div class="pt-grid-foot">
              <div class="pt-grid-name">${isPng(path) ? '<span style="color:#ffb060;">PNG · 点一下生成 WEBP</span> · ' : ''}${name}</div>
              <button type="button" class="pt-btn pt-btn-danger pt-grid-del">删除</button>
            </div>
          </div>
        `;
    }).join('');

    els.grid.querySelectorAll('.pt-grid-card').forEach((card) => {
        card.addEventListener('click', () => {
            selectImageAndAutoSave((card as HTMLElement).dataset.path!);
        });
        card.querySelector('.pt-grid-del')!.addEventListener('click', (e) => {
            e.stopPropagation();   // 别顺带选中这张图（PNG 会被拿去转换）
            onDeleteClick(e.currentTarget as HTMLButtonElement, (card as HTMLElement).dataset.path!);
        });
    });

    const imageCount = Object.keys(adjustData.images ?? {}).length;
    const total = portraitCatalog.reduce((n, c) => n + c.images.length, 0);
    els.stats.textContent = `已调校单张：${imageCount} 张 | 共有立绘 ${total} 张`;

    updateAllGridTransforms();
}

function updateAllGridTransforms(): void {
    els.grid.querySelectorAll('.pt-grid-card').forEach((card) => {
        const path = (card as HTMLElement).dataset.path!;
        const img = card.querySelector('img') as HTMLImageElement;
        if (img) {
            const dataToApply = path === selectedImage ? getPreviewAdjustData() : adjustData;
            applyPortraitAdjustToElement(img, path, dataToApply);
            applyPortraitEdgeMask(img);
        }
    });
}

function updateSingleGridTransform(path: string): void {
    const cardId = `card-${safeCardId(path)}`;
    const card = document.getElementById(cardId);
    if (!card) return;
    const img = card.querySelector('img') as HTMLImageElement;
    if (img) {
        applyPortraitAdjustToElement(img, path, getPreviewAdjustData());
        applyPortraitEdgeMask(img);
    }
}

/** 选中图 + 它的内容重复兄弟，一起刷新（兄弟保存时写的就是同一份值，预览必须一致） */
function updateGridTransformWithSiblings(path: string): void {
    updateSingleGridTransform(path);
    for (const sib of duplicateSiblings.get(path) ?? []) {
        updateSingleGridTransform(sib);
    }
}

function getPreviewAdjustData(): PortraitAdjustData {
    const draftCopy = { ...draft };
    const images: Record<string, PortraitAdjustValues> = {
        ...adjustData.images,
        [selectedImage]: draftCopy,
    };
    // [FIX 2026-08-05] 内容重复的兄弟图一并按 draft 预览。
    // commitDraftToAdjustData 保存时本来就会把同一份值写进每个兄弟的键，
    // 但预览这里只映射了 selectedImage、刷新也只刷选中格 —— 于是「数据同步了、画面没动」，
    // 看起来就像联动根本没生效（主人反馈"调一张另一张不跟着变"的直接原因）。
    for (const sib of duplicateSiblings.get(selectedImage) ?? []) {
        images[sib] = { ...draftCopy };
    }
    return { ...adjustData, images };
}

function loadDraftForSelected(): void {
    draft = { ...resolvePortraitAdjust(selectedImage, adjustData) };
}

/** toast 自动清除定时器：每次调用先清旧的，避免批量进度被旧定时器提前清掉 */
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let toastClickBound = false;

/**
 * 🔴 [2026-10-16 主人令「错误提示显示太短，还没看完就不显示了，请长一点」]
 *  · 错误（isError）＝**不自动消失**，点一下才关（长报错能看完、能复制）；
 *  · 普通提示按字数给时间（3 秒起、每字 120ms、封顶 12 秒）。
 */
function showSaveToast(message: string, isError = false, persist = false): void {
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    els.saveToast.textContent = message;
    els.saveToast.className = isError ? 'pt-save-toast is-error' : 'pt-save-toast';
    els.saveToast.title = isError ? '点一下关闭' : '';
    if (!toastClickBound) {
        toastClickBound = true;
        els.saveToast.addEventListener('click', () => {
            if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
            els.saveToast.textContent = '';
            els.saveToast.className = 'pt-save-toast';
            els.saveToast.title = '';
        });
    }
    if (persist || isError) return; // 持久显示：批量进度/完成信息、错误，等点击或下次操作覆盖
    toastTimer = setTimeout(() => {
        if (els.saveToast.textContent === message) {
            els.saveToast.textContent = '';
            els.saveToast.className = 'pt-save-toast';
        }
        toastTimer = null;
    }, Math.min(12000, Math.max(3000, message.length * 120)));
}

function commitDraftToAdjustData(): void {
    // 没选中图时绝不落键：否则会往调校表里写入 "" 这种垃圾键
    if (!selectedImage) return;
    adjustData.images = adjustData.images ?? {};
    // 内容完全相同的立绘一起写：同一张图的正确缩放位移必然相同，
    // 分别调会出现「同一张图在两个夹里显示效果不同」（实测 41 组重复里 25 组不一致）。
    // 注意与 2026-06-27 废弃的 canonical 共享不同：那个是多文件抢同一个槽位，
    // 会互相覆盖；这里是各写各的键，只是值相同，谁也不会把谁挤掉。
    for (const sib of duplicateSiblings.get(selectedImage) ?? []) {
        adjustData.images[sib] = { scale: draft.scale, offsetX: draft.offsetX, offsetY: draft.offsetY };
        dirtyKeys.add(sib);
    }
    // 每张立绘按自身路径各存各的（与 F2、resolvePortraitAdjust 完全一致）。
    // 不再按「内容相同」自动扩写到其他文件——那会把独立立绘互相覆盖（调了又丢）。
    // 想让多个武将共享调校：让他们指向同一个文件（同一路径），自然共享。
    adjustData.images[selectedImage] = { scale: draft.scale, offsetX: draft.offsetX, offsetY: draft.offsetY };
    dirtyKeys.add(selectedImage);
}

function selectImageAndAutoSave(newImagePath: string): Promise<void> {
    // 排队执行：连按 [ ] 时若并发跑，先发起的那次会在 await 之后
    // 把 selectedImage 覆写回它自己的旧目标，导致选中项往回跳、draft 与选中图错配。
    return serialize(() => selectImageAndAutoSaveInner(newImagePath));
}

async function selectImageAndAutoSaveInner(newImagePath: string): Promise<void> {
    if (newImagePath === selectedImage) return;

    if (dirty) {
        commitDraftToAdjustData();
        try {
            await saveAdjustToServer(false);
        } catch (e) {
            // 保存失败就别切走：draft 会被下一张覆盖，改动就真没了
            showSaveToast(`保存失败，已留在当前图：${e}`, true);
            return;
        }
    }

    if (isPng(newImagePath)) {
        await convertPngAndSelect(newImagePath);
        return;
    }

    selectedImage = newImagePath;
    loadDraftForSelected();
    
    els.grid.querySelectorAll('.pt-grid-card').forEach(c => c.classList.remove('is-active'));
    const targetId = `card-${safeCardId(newImagePath)}`;
    const targetCard = document.getElementById(targetId);
    if (targetCard) {
        targetCard.classList.add('is-active');
    }

    updateGridTransformWithSiblings(selectedImage);
    updateBindPanel();
}

/** 本次打开页面后删掉的图，供「撤销删除」一张张往回放 */
const deletedStack: { path: string; trashId: string }[] = [];

function updateUndoDeleteButton(): void {
    const last = deletedStack[deletedStack.length - 1];
    els.undoDeleteBtn.hidden = !last;
    if (last) els.undoDeleteBtn.textContent = `撤销删除：${last.path.split('/').pop()}`;
}

/** 点第一下变红并写明谁在用，再点一下才删；4 秒不点自动复原 */
function onDeleteClick(btn: HTMLButtonElement, imagePath: string): void {
    if (!btn.classList.contains('is-armed')) {
        const users = generals.filter((g) => g.portrait === imagePath).map((g) => g.generalName);
        btn.classList.add('is-armed');
        btn.textContent = users.length > 0 ? `${users.join('、')} 正在用，再点一下删除` : '再点一下删除';
        btn.title = btn.textContent;
        setTimeout(() => {
            if (btn.disabled) return;
            btn.classList.remove('is-armed');
            btn.textContent = '删除';
            btn.title = '';
        }, 4000);
        return;
    }
    btn.disabled = true;
    void serialize(() => deletePortraitInner(imagePath)).finally(() => {
        btn.disabled = false;
        btn.classList.remove('is-armed');
        btn.textContent = '删除';
        btn.title = '';
    });
}

async function postPortraitTrash(url: string, body: object): Promise<{ path: string; trashId?: string }> {
    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    const result = await res.json().catch(() => ({}));
    if (!res.ok || !result.ok) throw new Error(result.error || `HTTP ${res.status}`);
    return result;
}

/** 删除／撤销之后按磁盘重扫，网格停在原来的滚动位置 */
async function refreshAfterTrash(): Promise<void> {
    await loadCatalogFromServer();
    loadDraftForSelected();
    populateFolders();
    const top = els.grid.scrollTop;
    renderGrid();
    els.grid.scrollTop = top;
    checkMissingPortraits();
    checkDuplicatePortraits();
    updateBindPanel();
}

/** 只删点名的这一张；调校记录原样留着，撤销后照旧生效 */
async function deletePortraitInner(imagePath: string): Promise<void> {
    try {
        if (dirty) {
            commitDraftToAdjustData();
            await saveAdjustToServer(false);
        }
        const images = getFilteredImages().filter((p) => p === imagePath || !isPng(p));
        const idx = images.indexOf(imagePath);
        const { trashId } = await postPortraitTrash('/api/delete-portrait', { path: imagePath });
        deletedStack.push({ path: imagePath, trashId: trashId! });
        updateUndoDeleteButton();
        if (selectedImage === imagePath) selectedImage = images[idx + 1] ?? images[idx - 1] ?? '';
        await refreshAfterTrash();
        showSaveToast(`✓ 已删除 ${imagePath.split('/').pop()}，删错了点上方「撤销删除」`);
    } catch (e) {
        showSaveToast(`删除失败：${e instanceof Error ? e.message : String(e)}`, true);
    }
}

async function undoDeleteInner(): Promise<void> {
    const last = deletedStack[deletedStack.length - 1];
    if (!last) return;
    try {
        if (dirty) {
            commitDraftToAdjustData();
            await saveAdjustToServer(false);
        }
        await postPortraitTrash('/api/restore-portrait', { trashId: last.trashId });
        deletedStack.pop();
        updateUndoDeleteButton();
        selectedFolder = last.path.replace(/[^/]+$/, '');
        if (!isPng(last.path)) selectedImage = last.path;
        await refreshAfterTrash();
        document.getElementById(`card-${safeCardId(last.path)}`)?.scrollIntoView({ block: 'center' });
        showSaveToast(`✓ 已恢复 ${last.path.split('/').pop()}`);
    } catch (e) {
        showSaveToast(`恢复失败：${e instanceof Error ? e.message : String(e)}`, true);
    }
}

/** 生成同名 webp、重扫目录并选中新图 */
async function convertPngAndSelect(pngPath: string): Promise<void> {
    showSaveToast('⏳ 正在生成 WEBP…', false, true);
    try {
        const res = await fetch('/api/convert-portrait-png', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path: pngPath }),
        });
        const result = await res.json();
        if (!res.ok || !result.ok) throw new Error(result.error || `HTTP ${res.status}`);
        selectedImage = result.path;
        await loadCatalogFromServer();
        loadDraftForSelected();
        populateFolders();
        renderGrid();
        updateBindPanel();
        document.getElementById(`card-${safeCardId(selectedImage)}`)?.scrollIntoView({ block: 'center' });
        showSaveToast(`✓ 已生成 ${selectedImage.split('/').pop()}（原 PNG 保留未动）`);
    } catch (e) {
        showSaveToast(`生成 WEBP 失败：${e instanceof Error ? e.message : String(e)}`, true);
    }
}

async function saveAdjustToServer(showToast = true): Promise<void> {
    // [2026-08-03] 保存计时：主人反馈"保存后要等会才能读下一张"，服务端实测仅 ~9ms，
    // 埋点找真凶——F12 控制台看这行日志，GET/POST 哪边毫秒数大就是哪边的问题。
    const saveT0 = performance.now();
    // 本次保存覆盖哪些键、基于哪个编辑版本，都在发起 await 之前定格。
    const versionAtStart = editVersion;
    const keysBeingSaved = [...dirtyKeys];

    // 先取磁盘最新数据，只覆盖本页改过的键（与游戏内 F2 的保存策略一致）；
    // 直接整份写回会把 F2 / 其它 tuner 标签页在本页打开后保存的调校覆盖掉。
    // [2026-08-03 乐观锁] GET 时带回 X-Adjust-Mtime，POST 原样交回；服务端发现读写间隙
    // 有别人写盘会回 409，这里自动重拉重合并（最多 3 次）——两个页面同时保存谁也不丢。
    let payload!: PortraitAdjustData;
    let skippedOrphans = 0;
    for (let attempt = 0; ; attempt++) {
        const fresh = await fetch('/api/portrait-adjust');
        if (!fresh.ok) {
            // 拉不到盘上最新数据就不能写：旧行为是退回整份覆盖，那会把本页打开之后
            // F2 / 其它标签页存的调校全部抹掉。宁可保存失败让用户重试。
            throw new Error(`读取磁盘数据失败（HTTP ${fresh.status}），已中止保存以免覆盖他处改动`);
        }
        const baseMtime = fresh.headers.get('X-Adjust-Mtime') ?? '';
        payload = await fresh.json();
        payload.images = payload.images ?? {};
        // 2026-08-03 血训修复：保存前校验 key 指向的文件存在，防止把"失联 key"继续写回表里
        // （图片被改名/删除后 key 悬空，保存会固化死键，下次读取回落默认 → 调好又变）
        // ⚠ 性能血训（同日）：这里原先每次保存都 fetch('/api/portrait-catalog')，而那个接口
        //   会把全库 1.5GB PNG 完整读盘算 MD5（实测 2.3 秒/次）——就是主人反馈的
        //   "保存一张要等会才能读下一张"。校验只需要文件名，用启动时已加载的目录快照即可；
        //   代价是快照可能过期（本次会话中途删的图拦不住），下次打开 tuner 的自检弹窗会兜底。
        skippedOrphans = 0;
        for (const k of keysBeingSaved) {
            const v = adjustData.images?.[k];
            if (!v) continue;
            if (pathToHash.size > 0 && !pathToHash.has(k)) {
                // 文件已不存在：不写死键，提示主人（防"调好又变"）
                skippedOrphans++;
                continue;
            }
            payload.images[k] = { ...v };
        }
        if (!payload.folderGuides) payload.folderGuides = {};

        const res = await fetch('/api/save-portrait-adjust', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Adjust-Base-Mtime': baseMtime },
            body: JSON.stringify(payload),
        });
        if (res.status === 409 && attempt < 2) {
            console.warn(`[PortraitTuner] 保存冲突（读写间隙他处写盘），自动重拉合并重试 ${attempt + 1}/2`);
            continue;
        }
        if (!res.ok) {
            const text = await res.text();
            throw new Error(text || `HTTP ${res.status}`);
        }
        const result = await res.json();
        if (!result.ok) throw new Error(result.error || '保存失败');
        break;
    }
    if (skippedOrphans > 0) {
        showSaveToast(`⚠ ${skippedOrphans} 条调校指向不存在的文件，已跳过保存（防固化死键）`, true);
    }

    console.log(`[PortraitTuner] 保存耗时 ${Math.round(performance.now() - saveT0)}ms（含读盘+写盘两次请求；正常应 <100ms）`);

    adjustData = payload;
    // 只消掉本次确实写进去的键；保存期间新产生的脏键必须留着
    for (const k of keysBeingSaved) dirtyKeys.delete(k);
    // 保存期间用户又动了 draft → 版本号变了 → 保持 dirty，交给下一次保存
    if (editVersion === versionAtStart) dirty = false;

    if (showToast) {
        showSaveToast(dirty ? '✓ 已保存（保存期间的新改动待下次写入）' : '✓ 保存成功');
    }

    // 标记刚写进去的那几张，而不是"当前选中"——切图/切夹时选中项可能已经变了
    for (const k of keysBeingSaved) {
        document.getElementById(`card-${safeCardId(k)}`)?.classList.add('is-tuned');
    }
}

/** 手动保存入口（按钮 / Ctrl+S）：排队 + 统一报错 */
function requestSave(): Promise<void> {
    return serialize(async () => {
        if (!selectedImage) {
            showSaveToast('当前没有选中的立绘', true);
            return;
        }
        commitDraftToAdjustData();
        try {
            await saveAdjustToServer(true);
        } catch (e) {
            showSaveToast(String(e), true);
        }
    });
}

function bindEvents(): void {
    els.folder.addEventListener('change', () => {
        const nextFolder = els.folder.value;
        void serialize(async () => {
            // 必须等保存完成再换夹：旧版不 await 就同步改 selectedImage，
            // 保存内部再去读 selectedImage 就已经是新夹的图了。
            if (dirty) {
                commitDraftToAdjustData();
                try {
                    await saveAdjustToServer(false);
                } catch (e) {
                    showSaveToast(`保存失败：${e}`, true);
                }
            }
            selectedFolder = nextFolder;
            try { localStorage.setItem('pt_selected_folder', selectedFolder); } catch { /* ignore */ }
            const cat = portraitCatalog.find((c) => c.folder === selectedFolder);
            selectedImage = firstWebp(cat?.images.map((i) => i.path) ?? []);
            loadDraftForSelected();
            renderGrid();
        });
    });

    els.search.addEventListener('input', () => {
        try { localStorage.setItem('pt_file_search', els.search.value); } catch { /* ignore */ }
        renderGrid();
    });

    els.genSearch.addEventListener('input', () => {
        try { localStorage.setItem('pt_gen_search', els.genSearch.value); } catch { /* ignore */ }
        renderGeneralOptions();
    });
    els.genFaction.addEventListener('change', () => {
        selectedFactionId = els.genFaction.value;
        // 换势力时清掉搜索词，免得两个条件叠在一起搜出空列表
        els.genSearch.value = '';
        try {
            localStorage.setItem('pt_gen_faction', selectedFactionId);
            localStorage.setItem('pt_gen_search', '');
        } catch { /* ignore */ }
        renderGeneralOptions();
    });
    els.genSelect.addEventListener('change', () => {
        selectedGeneralId = els.genSelect.value;
        try { localStorage.setItem('pt_selected_general_id', selectedGeneralId); } catch { /* ignore */ }
        updateBindPanel();
    });
    els.bindBtn.addEventListener('click', () => { void bindSelectedImageToGeneral(); });
    els.missingCopyReportBtn.addEventListener('click', () => {
        void copyTextWithFeedback(lastMissingReportText, els.missingCopyReportBtn, '复制完整报告');
    });
    els.missingCopyNamesBtn.addEventListener('click', () => {
        void copyTextWithFeedback(lastMissingNamesText, els.missingCopyNamesBtn, '复制势力+人名');
    });

    document.getElementById('pt-save-file')!.addEventListener('click', () => {
        void requestSave();
    });

    els.undoDeleteBtn.addEventListener('click', () => { void serialize(undoDeleteInner); });

    document.getElementById('pt-reload')!.addEventListener('click', () => {
        // 🔴 [2026-11-07 主人报「立绘名字和文件夹中不同步」] 旧版只重读调校表、**不重扫立绘目录**：
        //   立绘目录是打开页面那一瞬间的快照，之后磁盘上 rename / 新增 / 删除（dev 启动的分类改名脚本、
        //   F2 换图、外部改名、别的标签页绑图）一律看不到——网格里挂的还是旧文件名、文件夹下拉还是旧张数，
        //   必须 F5 整页刷新才同步。这里连目录一起重扫，名字与张数一律以磁盘当前内容为准。
        void serialize(async () => {
            showSaveToast('⏳ 正在按磁盘重扫立绘目录…', false, true);
            try {
                await Promise.all([
                    loadCatalogFromServer(),
                    loadAdjustFromServer(),
                    loadGenerals(),
                ]);
                populateFolders();
                loadDraftForSelected();
                renderGrid();
                const total = portraitCatalog.reduce((n, c) => n + c.images.length, 0);
                checkMissingPortraits();
                checkDuplicatePortraits();
                updateBindPanel();
                showSaveToast(`✓ 已按磁盘重扫：${portraitCatalog.length} 个文件夹 / ${total} 张立绘`
                    + `\n当前夹 ${selectedFolder} 已重读；若刚在磁盘上改过名，这里显示的就是新名字。`, false, true);
            } catch (err) {
                console.error('[PortraitTuner] 重新加载失败', err);
                showSaveToast(`重新加载失败：${err instanceof Error ? err.message : String(err)}`, true);
            }
        });
    });

    window.addEventListener('keydown', (e) => {
        if (document.activeElement?.tagName === 'INPUT' || document.activeElement?.tagName === 'SELECT' || document.activeElement?.tagName === 'TEXTAREA') return;

        if (e.key === 's' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            void requestSave();
            return;
        }

        if (!selectedImage) return;

        let changed = false;
        const speed = e.shiftKey ? 10 : 1;
        const scaleSpeed = e.shiftKey ? 0.05 : 0.01;

        switch (e.key) {
            case 'ArrowUp':
                draft.offsetY -= speed;
                changed = true;
                e.preventDefault();
                break;
            case 'ArrowDown':
                draft.offsetY += speed;
                changed = true;
                e.preventDefault();
                break;
            case 'ArrowLeft':
                draft.offsetX -= speed;
                changed = true;
                e.preventDefault();
                break;
            case 'ArrowRight':
                draft.offsetX += speed;
                changed = true;
                e.preventDefault();
                break;
            case 'w':
            case 'W':
            case '=':
            case '+':
                draft.scale = Math.min(SLIDER.scale.max, +(draft.scale + scaleSpeed).toFixed(2));
                changed = true;
                e.preventDefault();
                break;
            case 's':
            case 'S':
            case '-':
            case '_':
                draft.scale = Math.max(SLIDER.scale.min, +(draft.scale - scaleSpeed).toFixed(2));
                changed = true;
                e.preventDefault();
                break;
            case '[':
            case ']': {
                e.preventDefault();
                const imgs = getFilteredImages();
                const idx = imgs.indexOf(selectedImage);
                if (idx < 0 || imgs.length < 2) break;
                const next = e.key === '[' ? (idx - 1 + imgs.length) % imgs.length : (idx + 1) % imgs.length;
                selectImageAndAutoSave(imgs[next]).then(() => {
                    const el = document.getElementById(`card-${safeCardId(selectedImage)}`);
                    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                });
                break;
            }
        }

        if (changed) {
            dirty = true;
            editVersion++;   // 让进行中的保存知道"这之后还有新改动"，别把 dirty 清掉
            updateGridTransformWithSiblings(selectedImage);
        }
    });

    window.addEventListener('beforeunload', (e) => {
        // dirtyKeys 非空 = 已提交但上次保存失败，同样不能让用户无提示地关掉
        if (dirty || dirtyKeys.size > 0) {
            e.preventDefault();
            e.returnValue = '';
        }
    });
}

async function loadCatalogFromServer(): Promise<void> {
    const res = await fetch('/api/portrait-catalog');
    if (!res.ok) throw new Error(await res.text());
    portraitCatalog = await res.json();
    if (portraitCatalog.length === 0) throw new Error('未扫描到任何立绘 PNG');
    rebuildCatalogIndexes();

    const savedFolder = selectedFolder || (() => { try { return localStorage.getItem('pt_selected_folder') ?? ''; } catch { return ''; } })();
    const matchedCat = portraitCatalog.find((c) => c.folder === savedFolder) ?? portraitCatalog[0];
    selectedFolder = matchedCat.folder;
    if (!matchedCat.images.some((img) => img.path === selectedImage)) {
        selectedImage = firstWebp(matchedCat.images.map((i) => i.path));
    }
}

async function loadAdjustFromServer(): Promise<void> {
    const res = await fetch('/api/portrait-adjust');
    if (!res.ok) throw new Error(await res.text());
    adjustData = await res.json();
    if (!adjustData.folderGuides) adjustData.folderGuides = {};
    dirtyKeys.clear();
    dirty = false;
}

function populateFolders(): void {
    els.folder.innerHTML = portraitCatalog.map(
        (c) => `<option value="${c.folder}">${c.label} (${c.images.length})</option>`,
    ).join('');
    if (selectedFolder) els.folder.value = selectedFolder;
}

// ── 给指定武将绑定立绘（无需进战斗；旧立绘自动转闲置，由服务端 bind 处理）──
async function loadGenerals(): Promise<void> {
    try {
        const res = await fetch('/api/entity-data');
        if (!res.ok) return;
        const data = await res.json();

        // 构建 factionId → 势力中文名、cityId → 据点文化 → 立绘文件夹 查找链
        const factionNameById: Map<string, string> = new Map(
            (data.factions ?? []).map((f: any) => [String(f.id), String(f.name || f.id)]),
        );
        const capitals: Record<string, string> = data.capitals ?? {};
        const cityById: Map<string, { name: string; region?: string; buildingStyle?: string }> = new Map(
            (data.cities ?? []).map((c: any) => [c.id, { name: c.name, region: c.region, buildingStyle: c.buildingStyle }]),
        );

        // 🔴 [2026-09-16 修「缺多将势力非首位武将」] 优先用 allGenerals（含多将数组全部对象）；
        //    服务端还没这个字段时回退到 generals（每势力首位）。
        // 🔴 [2026-12-03 修「漏检 BattlefieldCharacters.ts 缺失立绘」] 合并 battlefieldCharacters（按 generalId 去重），
        //    否则战场人物总表里的武将既不会出现在缺失立绘报错里，也无法在面板中绑定立绘。
        const baseGenerals: Array<{ generalId: string; generalName: string; portrait: string; factionId: string; cityId?: string }> =
            (data.allGenerals && data.allGenerals.length > 0)
                ? data.allGenerals
                : Object.entries((data.generals ?? {}) as Record<string, { generalId: string; generalName: string; portrait: string; cityId?: string }>)
                    .map(([factionId, g]) => ({ ...g, factionId }));
        const seenGeneralIds = new Set(baseGenerals.map((g) => g.generalId));
        const bfGenerals: Array<{ generalId: string; generalName: string; portrait: string; factionId: string; cityId?: string }> =
            ((data.battlefieldCharacters ?? []) as Array<{ generalId: string; generalName: string; portrait: string; factionId: string; cityId?: string }>)
                .filter((g) => g.generalId && !seenGeneralIds.has(g.generalId));
        for (const g of bfGenerals) seenGeneralIds.add(g.generalId);
        const evGenerals: Array<{ generalId: string; generalName: string; portrait: string; factionId: string; cityId?: string }> =
            ((data.eventGenerals ?? []) as Array<{ generalId: string; generalName: string; portrait: string; factionId: string; cityId?: string }>)
                .filter((g) => g.generalId && !seenGeneralIds.has(g.generalId));
        const rawGenerals = [...baseGenerals, ...bfGenerals, ...evGenerals];
        generals = rawGenerals
            .map((g) => {
                const cityId = g.cityId || capitals[g.factionId] || '';
                const city = cityId ? cityById.get(cityId) : null;
                // 🔴 [2026-12-26 主人「怎么找不到人呢」] 归哪一夹看武将自己的文化，不看据点：驻临邛的中原人王吉，图在 CENTRAL，曾被归到 BASHU。
                //    没登记文化的（无名守将等）才退回据点。
                const rawStyle = getGeneralCulture(g.generalId)
                    ?? ((cityId && HUGUANG_CITY_IDS.has(cityId)) ? 'HUGUANG' : (city?.buildingStyle || city?.region || 'CENTRAL'));
                const cultureKey = toCulture66(rawStyle);
                const portraitFolder = cultureKey;
                const branch = ALL_BRANCHES_MAP[cultureKey];
                const cultureLabel = branch
                    ? branch.label.replace(/^[^\s]+\s+/, '').replace(/（.*$/, '').trim()
                    : cultureKey;
                const region = `${portraitFolder} · ${cultureLabel}`;
                const factionName = factionNameById.get(g.factionId) || g.factionId || '未知势力';
                return {
                    generalId: g.generalId,
                    generalName: g.generalName,
                    factionId: g.factionId,
                    factionName,
                    portrait: g.portrait,
                    region,
                    cityName: city?.name ?? cityId,
                    portraitFolder,
                    cultureLabel,
                };
            })
            .sort((a, b) => {
                // 先按区域排，再按武将名排
                const r = a.region.localeCompare(b.region, 'zh-CN');
                if (r !== 0) return r;
                return a.generalName.localeCompare(b.generalName, 'zh-CN');
            });
        populateFactions();
        renderGeneralOptions();
    } catch (e) {
        console.warn('[PortraitTuner] 加载武将列表失败', e);
    }
}

/** 文化键 → 「JIANGNAN · 江南」这样的分组标题 */
function cultureGroupLabel(cultureKey: string): string {
    const branch = ALL_BRANCHES_MAP[cultureKey];
    const label = branch ? branch.label.replace(/^[^\s]+\s+/, '').replace(/（.*$/, '').trim() : cultureKey;
    return `${cultureKey} · ${label}`;
}

/** 势力下拉：按势力自己的文化分组（不按某个武将驻地），组内按势力名排 */
function populateFactions(): void {
    const factions = new Map<string, { name: string; region: string; count: number }>();
    for (const g of generals) {
        const f = factions.get(g.factionId);
        if (f) f.count++;
        else {
            const culture = getFactionCultureAt(g.factionId, null);
            const region = culture ? cultureGroupLabel(toCulture66(culture)) : g.region;
            factions.set(g.factionId, { name: g.factionName, region, count: 1 });
        }
    }
    const groups = new Map<string, Array<[string, { name: string; count: number }]>>();
    for (const [id, f] of factions) {
        const arr = groups.get(f.region) ?? [];
        arr.push([id, f]);
        groups.set(f.region, arr);
    }
    els.genFaction.innerHTML = `<option value="">全部势力（${factions.size}）</option>` + Array.from(groups.entries())
        .sort((a, b) => a[0].localeCompare(b[0], 'zh-CN'))
        .map(([region, items]) => {
            const opts = items
                .sort((a, b) => a[1].name.localeCompare(b[1].name, 'zh-CN'))
                .map(([id, f]) => `<option value="${escapeHtml(id)}">${escapeHtml(f.name)}（${f.count} 将）</option>`)
                .join('');
            return `<optgroup label="${escapeHtml(region)}">${opts}</optgroup>`;
        })
        .join('');
    if (!factions.has(selectedFactionId)) selectedFactionId = '';
    els.genFaction.value = selectedFactionId;
}

function renderGeneralOptions(): void {
    const q = els.genSearch.value.trim().toLowerCase();
    let list = selectedFactionId ? generals.filter((g) => g.factionId === selectedFactionId) : generals;
    if (q) list = list.filter((g) => g.generalName.toLowerCase().includes(q) || g.generalId.toLowerCase().includes(q));

    // 按区域分组
    const groups = new Map<string, GeneralEntry[]>();
    for (const g of list) {
        const arr = groups.get(g.region) || [];
        arr.push(g);
        groups.set(g.region, arr);
    }

    els.genSelect.innerHTML = Array.from(groups.entries())
        .map(([region, gens]) => {
            const opts = gens
                .map((g) => `<option value="${g.generalId}">${g.generalName} [${g.portraitFolder}]（${g.generalId}）</option>`)
                .join('');
            return `<optgroup label="${region}（${gens.length} 将）">${opts}</optgroup>`;
        })
        .join('');

    if (list.some((g) => g.generalId === selectedGeneralId)) {
        els.genSelect.value = selectedGeneralId;
    } else if ((q || selectedFactionId) && list.length > 0) {
        selectedGeneralId = list[0].generalId;
        els.genSelect.value = selectedGeneralId;
    } else {
        selectedGeneralId = '';
    }
    try { localStorage.setItem('pt_selected_general_id', selectedGeneralId); } catch { /* ignore */ }
    updateBindPanel();
}

function updateBindPanel(): void {
    const gen = generals.find((g) => g.generalId === selectedGeneralId);
    els.genCurrent.innerHTML = gen
        ? `应属文件夹：<strong style="color:#f5d78e;">${gen.portraitFolder}</strong>（<code>/assets/${gen.portraitFolder}/</code> · ${gen.cultureLabel}${gen.cityName ? ` · 据点${gen.cityName}` : ''}）<br>当前立绘：<code>${gen.portrait || '(无)'}</code>`
        : '';
    if (gen?.portrait) {
        const previewSrc = /^\/assets\/[^/]+\/[^/]+\.webp$/i.test(gen.portrait) ? buildThumbUrl(gen.portrait) : gen.portrait;
        els.genPortrait.innerHTML = `<img src="${previewSrc}" alt="${gen.generalName}" />`;
        els.genPortrait.classList.add('has-img');
    } else {
        els.genPortrait.innerHTML = '';
        els.genPortrait.classList.remove('has-img');
    }
    const imgHint = selectedImage ? '' : '（请先在右侧点选一张图）';
    els.bindBtn.textContent = `把选中图指给该武将${imgHint}`;
    els.bindBtn.disabled = !(gen && selectedImage);
}

function bindSelectedImageToGeneral(): Promise<void> {
    // 绑定会改名源图并迁移调校键，必须与保存/切图串行，不能并发
    return serialize(() => bindSelectedImageToGeneralInner());
}

async function bindSelectedImageToGeneralInner(): Promise<void> {
    const gen = generals.find((g) => g.generalId === selectedGeneralId);
    if (!gen || !selectedImage) return;
    if (!selectedImage.toLowerCase().endsWith('.webp')) {
        els.bindStatus.textContent = '⚠ 立绘必须是 .webp';
        els.bindStatus.style.color = '#e08a7a';
        return;
    }
    // 绑定前先提交未保存的调校，防止丢失
    if (dirty) {
        commitDraftToAdjustData();
        try {
            await saveAdjustToServer(false);
        } catch (e) {
            console.warn('[BindPortrait] 保存调校失败（继续绑定）:', e);
        }
    }
    // 跨文化区提醒：选中图与武将当前文化区夹不同时先确认（仍就地引用、不移动文件）
    const genFolder = ((gen.portrait || '').match(/^\/assets\/([^/]+)\//) || [])[1] || gen.portraitFolder;
    const imgFolder = (selectedImage.match(/^\/assets\/([^/]+)\//) || [])[1];
    if (genFolder && imgFolder && genFolder.toLowerCase() !== imgFolder.toLowerCase()) {
        const ok = window.confirm(
            `注意：所选图在【${imgFolder}】夹，而 ${gen.generalName} 属于【${genFolder}】文化区。\n` +
            `绑定不会跨夹搬运（新立绘留在【${imgFolder}】夹内改名），但该武将会使用跨文化区的样貌，可能不搭。\n是否继续？`,
        );
        if (!ok) return;
    }
    els.bindBtn.disabled = true;
    els.bindStatus.textContent = '绑定中…';
    els.bindStatus.style.color = '#c8bda8';
    try {
        // 绑定：源图在「自己的夹」内改名为 {generalId}.png（认领闲置图不留重复），旧立绘转闲置。
        // 不传 targetFolder → 服务端用源图所在夹，绝不把图搬进别的文化区。
        const res = await fetch('/api/bind-general-portrait', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ generalId: gen.generalId, sourcePath: selectedImage }),
        });
        const result = await res.json();
        if (!res.ok || !result.ok) throw new Error(result.error || `HTTP ${res.status}`);
        els.bindStatus.textContent = `✓ ${gen.generalName} 新立绘已就位：${result.portraitPath || ''}（旧立绘已转闲置）`;
        els.bindStatus.style.color = '#8bbf7a';
        // 服务端绑定时已把源图调校迁移/同步到新路径——取回最新数据，防止本页后续保存把它覆盖掉
        await Promise.all([
            loadGenerals(),
            loadCatalogFromServer(),
            loadAdjustFromServer(),
        ]);
        // 🔴 [2026-11-07] 绑定会把源图改名/复制成 {势力key_拼音}.png，旧路径随之消失；
        //   loadCatalogFromServer 发现当前选中项不在了，会回落到本夹第一张——
        //   屏幕上突然换成另一张图，看着就像「名字和文件夹不同步」。绑定成功后直接指到新文件。
        const boundPath = typeof result.portraitPath === 'string' ? result.portraitPath : '';
        if (boundPath) {
            selectedFolder = boundPath.replace(/\/[^/]+$/, '/');
            selectedImage = boundPath;
        }
        loadDraftForSelected();
        populateFolders();
        renderGrid();
        if (boundPath) {
            document.getElementById(`card-${safeCardId(boundPath)}`)?.classList.add('is-active');
        }
        checkMissingPortraits();
        checkDuplicatePortraits();
        updateBindPanel();
    } catch (e) {
        els.bindStatus.textContent = `✗ 绑定失败：${e instanceof Error ? e.message : String(e)}`;
        els.bindStatus.style.color = '#e08a7a';
    } finally {
        els.bindBtn.disabled = !(selectedGeneralId && selectedImage);
    }
}

let lastMissingReportText = '';
let lastMissingNamesText = '';

async function copyTextWithFeedback(text: string, btn: HTMLButtonElement, defaultLabel: string): Promise<void> {
    if (!text) return;
    let copied = false;
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            copied = true;
        }
    } catch { /* fallback below */ }
    if (!copied) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        try { copied = document.execCommand('copy'); } catch { copied = false; }
        document.body.removeChild(ta);
    }
    if (copied) {
        btn.textContent = '✓ 已复制';
        setTimeout(() => { btn.textContent = defaultLabel; }, 1800);
    } else {
        els.missingReport.focus();
        els.missingReport.select();
        showSaveToast('浏览器限制剪贴板自动写入，已为你全选报告文本，按 Ctrl+C 复制即可', true);
    }
}

function checkMissingPortraits(): void {
    const missing: Array<{ gen: GeneralEntry; reason: string }> = [];
    for (const g of generals) {
        const p = (g.portrait ?? '').trim();
        if (!p) {
            // 事件补录武将不填 portrait 时按设计使用同文化通用立绘，不当作缺失立绘报错
            missing.push({ gen: g, reason: '未配置立绘路径' });
        } else if (!/\.webp$/i.test(p)) {
            missing.push({ gen: g, reason: `立绘格式非 PNG：${p}` });
        } else if (pathToHash.size > 0 && !pathToHash.has(p)) {
            missing.push({ gen: g, reason: `立绘文件不存在：${p}` });
        }
    }

    if (missing.length === 0) {
        lastMissingReportText = '';
        lastMissingNamesText = '';
        els.missingReportBox.style.display = 'none';
        els.missingReport.value = '';
        els.missingTitle.innerHTML = '❌ 缺失立绘报错';
        els.missingList.innerHTML = '<span style="color:#7cb87c">✓ 全部武将均有有效立绘</span>';
        return;
    }

    lastMissingNamesText = missing
        .map(({ gen }) => `${gen.factionName}｜${gen.generalName}`)
        .join('\n');
    lastMissingReportText = [
        `缺失立绘报告（共 ${missing.length} 将）`,
        ...missing.map(({ gen, reason }, idx) => {
            const loc = `${gen.region}${gen.cityName ? ` · ${gen.cityName}` : ''}`;
            return `${idx + 1}. ${gen.factionName}｜${gen.generalName}（${gen.generalId}）｜${reason}｜${loc}`;
        }),
    ].join('\n');

    els.missingReport.value = lastMissingReportText;
    els.missingReportBox.style.display = 'flex';
    els.missingTitle.innerHTML = `❌ 缺失立绘报错 <span style="color:#ff8a7a;">（${missing.length} 将）</span>`;
    els.missingList.innerHTML = missing.map(({ gen, reason }) => `
      <div class="pt-missing-item" data-general-id="${escapeHtml(gen.generalId)}" title="可直接划选复制；单击定位该武将以绑定立绘">
        <div class="pt-missing-name"><span class="pt-missing-faction">【${escapeHtml(gen.factionName)}】</span>${escapeHtml(gen.generalName)}（${escapeHtml(gen.generalId)}）</div>
        <div class="pt-missing-reason">${escapeHtml(reason)}</div>
        <div class="pt-missing-meta">${escapeHtml(gen.region)}${gen.cityName ? ` · ${escapeHtml(gen.cityName)}` : ''}</div>
      </div>
    `).join('');

    els.missingList.querySelectorAll('.pt-missing-item').forEach((item) => {
        item.addEventListener('click', () => {
            // 用户正在划选文字复制时，不抢焦点、不跳转
            if (window.getSelection()?.toString().trim()) return;
            const gid = (item as HTMLElement).dataset.generalId;
            if (!gid) return;
            selectedGeneralId = gid;
            if (els.genSearch.value) {
                els.genSearch.value = '';
                try { localStorage.setItem('pt_gen_search', ''); } catch { /* ignore */ }
            }
            // 目标武将可能不在当前筛选的势力里，退回全部势力
            selectedFactionId = '';
            els.genFaction.value = '';
            try { localStorage.setItem('pt_gen_faction', ''); } catch { /* ignore */ }
            renderGeneralOptions();
            els.genSelect.focus();
            els.genSelect.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
    });
}

function checkDuplicatePortraits(): void {
    // 按内容 hash 分组所有武将
    const byHash = new Map<string, GeneralEntry[]>();
    for (const g of generals) {
        if (!g.portrait) continue;
        const hash = pathToHash.get(g.portrait);
        if (!hash) continue; // 立绘不在目录中（已在缺失立绘报错中列出）
        const arr = byHash.get(hash) || [];
        arr.push(g);
        byHash.set(hash, arr);
    }

    // 筛出重复：同一 hash 下有 ≥2 个武将
    const dups = [...byHash.entries()].filter(([, v]) => v.length > 1);

    if (dups.length === 0) {
        els.dupList.innerHTML = '<span style="color:#7cb87c">✓ 无重复立绘</span>';
        return;
    }

    els.dupList.innerHTML = dups.map(([hash, gens]) => {
        const names = gens.map(g => `${g.generalName}（${g.region}·${g.cityName}）`).join('、');
        // 查该 hash 对应的所有文件名
        const files = (hashToPaths.get(hash) || []).map(p => p.split('/').pop()).join(', ');
        return `<div style="margin-bottom:6px;padding:4px 6px;background:#2a2010;border-radius:3px;">
          <div style="color:#f0c060;">📋 ${files}</div>
          <div style="color:#e8c878;">${names}</div>
          <div style="color:#a08060;font-size:10px;">hash: ${hash.slice(0,12)}</div>
        </div>`;
    }).join('');
    els.dupList.innerHTML += `<div style="margin-top:4px;color:#c08050;">共 ${dups.length} 组重复</div>`;
}

/**
 * 悬空调校**只报告，绝不删除**。
 *
 * 🔴 [2026-08-26 主人拍板，覆盖 2026-08-03 的「静默清死键」方案]
 *    原话：「立绘调整好缩放大小和位置以后，如果取消立绘的话，就会复原，导致下次再用还要重调，
 *    我调一次不容易，而且都是手动调整的，请改为调整好后，**除非删除了这张图，再也没有了，
 *    不然不要乱改**。」「以前就说过这个问题，记住了，不要总让我跳来跳去的。」
 *
 *    旧实现每次打开 tuner 就把「不在 catalog 里」的键删掉并**写盘**。判据是
 *    「图片当前在不在目录快照里」，而不是「这张图是不是真的没了」——
 *    改名迁移只要有一次没跟上、catalog 只要有一丝不全，手调就被永久抹掉。
 *    而改名场景有一堆（F2 换图、tuner 绑图、dev 启动三层分类、旧立绘转闲置），
 *    靠「每条路径都不出错」来保住手调，是拿主人的心血赌。
 *
 *    现在反过来：**孤儿键一律留着**。图哪天改名回来、或从备份恢复，调校自动重新生效；
 *    图真被永久删了，也不过是表里多一条几十字节的死键——1350 条里多几十条无害。
 *    宁可留垃圾，绝不丢手调。
 *
 *    ⚠️ 不许再加回任何形式的自动清除（写盘删键 / 弹窗让主人确认 / 「顺手清一下」）。
 *    要清理只能是主人明确要求时，用独立工具手动跑。
 */
async function reportOrphanAdjustKeys(): Promise<void> {
    if (!adjustData?.images) return;
    // 目录快照空着 = 目录接口没加载成功，此时全表都会误判失联
    if (pathToHash.size === 0) return;
    const orphans = Object.keys(adjustData.images).filter((k) => !pathToHash.has(k));
    if (orphans.length === 0) return;

    // 只在控制台留痕，**不写盘、不 delete**。图回来了这些键会自动重新生效。
    console.warn(
        `[PortraitTuner] ${orphans.length} 条调校记录当前找不到对应图片（改名/删图/目录未收录）。`
        + `按主人 2026-08-26 定的规矩：原样保留，不清理——图回来就自动生效。`,
    );
    for (const k of orphans) console.warn('   ', k, JSON.stringify(adjustData.images[k]));
}

async function boot(): Promise<void> {
    try {
        els.genSearch.value = localStorage.getItem('pt_gen_search') ?? '';
        selectedGeneralId = localStorage.getItem('pt_selected_general_id') ?? '';
        selectedFactionId = localStorage.getItem('pt_gen_faction') ?? '';
        els.search.value = localStorage.getItem('pt_file_search') ?? '';
    } catch { /* ignore */ }
    bindEvents();

    await Promise.all([
        loadCatalogFromServer(),
        loadGenerals(),
        loadAdjustFromServer().catch((err) => {
            console.warn('[PortraitTuner] 使用内置默认配置', err);
            adjustData = structuredClone(DEFAULT_PORTRAIT_ADJUST);
        }),
    ]);

    populateFolders();
    checkMissingPortraits();
    checkDuplicatePortraits();
    await reportOrphanAdjustKeys();

    loadDraftForSelected();
    renderGrid();
}

boot().catch((err) => {
    console.error(err);
    alert(`立绘调校工具启动失败：${err}`);
});
