/**
 * 地物素材加载：树木、岩石、建筑、战场残骸、动物、商贸车船。按素材名前缀认目录，图和锚点到了就填进传入的 NatureAsset。
 * [2026-12-24 主人令整理 Scene13WarLayer.ts] 从主文件搬出，加载逻辑未改。
 */
import { ensureDeCampaignSpriteMeta, getDeCampaignSpriteMetaSync, loadDeCampaignSpriteQueued } from './Scene13DeCampaignLoader';
import { DE_STYLE_TO_SAIL_GROUP, getSailDeltas, getSailPartDir, loadSailPartAsync, needsSail } from '../../data/NavalSails';
import { ANIMAL_BASE_URL, BATTLEFIELD_BASE_URL, BUILDING_BASE_URL, NATURE_BASE_URL } from './Scene13CombatMath';
import type { Scene13WarLayer } from '../Scene13WarLayer';
import type { NatureAsset, NatureMeta } from './Scene13Types';
import { isQuickBattleMode } from '../../app/UnattendedStream';
import { releaseGradedDecor } from './Scene13BattleLook';

const animalMetaCache: Record<string, any> = {};
/** 🔴 [2026-10-31] 动物帧图按 URL 复用同一张 Image（水怪 idle/walk/run 共用同一份 90 帧图，只解码一次） */
const animalImgCache = new Map<string, HTMLImageElement>();

/** 估算一条地物/建筑/倒塌缓存占用的解码字节数（w×h×4 + data URL 字符串）。 */
export function natureAssetBytes(na: NatureAsset | undefined): number {
    const img = na?.img as (HTMLImageElement | HTMLCanvasElement | null | undefined);
    if (!img) return 0;
    const w = (img as HTMLImageElement).naturalWidth || img.width || 0;
    const h = (img as HTMLImageElement).naturalHeight || img.height || 0;
    const src = (img as HTMLImageElement).src;
    return w * h * 4 + (typeof src === 'string' && src.startsWith('data:') ? src.length * 2 : 0);
}

/** 地物/建筑图缓存的字节上限。即时战斗连播每场换文化，只留最近用过的 */
export const NATURE_CACHE_MAX_BYTES = (isQuickBattleMode() ? 600 : 1500) * 1024 * 1024;

/** 收场时调用：超过上限就从最久没用的删起，下一场用到会重新载入 */
export function trimNatureCache(cache: Record<string, NatureAsset>, usedAt: Map<string, number>): void {
    let total = Object.values(cache).reduce((n, na) => n + natureAssetBytes(na), 0);
    if (total <= NATURE_CACHE_MAX_BYTES) return;
    for (const key of Object.keys(cache).sort((a, b) => (usedAt.get(a) ?? 0) - (usedAt.get(b) ?? 0))) {
        if (total <= NATURE_CACHE_MAX_BYTES) break;
        const bytes = natureAssetBytes(cache[key]);
        if (!bytes) continue;
        total -= bytes;
        releaseGradedDecor(cache[key].img);
        delete cache[key];
        usedAt.delete(key);
    }
    const kept = new Set<object | null>(Object.values(cache).map(na => na.img));
    for (const [url, img] of animalImgCache) if (!kept.has(img)) animalImgCache.delete(url);
}

/**
 * 加载 frames.png + _meta.json 填进 na。buildingStyle＝守方建筑风格（只有商船配帆用得到，图到了才问）。
 * `BUILDING:` 前缀 = 出兵口军事建筑（SUCAI_BUILDING）：改加载 `preview.png` 单帧，
 * 规避马厩 180 帧 54720px 超宽 strip（超浏览器 canvas 单边上限，整图 drawImage 会失败）。
 */
export function loadNatureAsset(asset: string, na: NatureAsset, buildingStyle: () => ReturnType<Scene13WarLayer['buildingStyleFor']>): void {
    // 🔴 [2026-08-22] BUILDINGANIM: 前缀 = 多帧动画素材（城门倒塌 50 帧 / 城墙破损档）——
    //    加载 frames.png 整条 strip 而非 preview.png 单帧，drawDecorSprite 按 frame 切片。
    if (asset.startsWith('DECAMP:')) {
        const spKey = asset.slice('DECAMP:'.length);
        const applyMeta = (m: { w: number; h: number; ax: number; ay: number } | undefined) => {
            if (!m) return;
            na.meta = { box_w: m.w, box_h: m.h, anchor_x: m.ax, anchor_y: m.ay, frames: 1 };
        };
        const syncM = getDeCampaignSpriteMetaSync(spKey);
        if (syncM) applyMeta(syncM);
        else void ensureDeCampaignSpriteMeta().then((all) => applyMeta(all[spKey]));
        loadDeCampaignSpriteQueued(spKey, (im) => {
            if (!im) return;
            if (!na.meta) na.meta = { box_w: im.naturalWidth, box_h: im.naturalHeight, anchor_x: Math.round(im.naturalWidth / 2), anchor_y: Math.round(im.naturalHeight / 2), frames: 1 };
            na.img = im;
        });
        return;
    }
    const isAnim = asset.startsWith('BUILDINGANIM:');
    const isBuilding = asset.startsWith('BUILDING:') || isAnim;
    const isBattlefield = asset.startsWith('BATTLEFIELD:');
    const isAnimal = asset.startsWith('ANIMAL:');
    const isTrade = asset.startsWith('TRADE:');
    const isResource = asset.startsWith('RESOURCE:');
    const base = isBattlefield ? BATTLEFIELD_BASE_URL : (isBuilding ? BUILDING_BASE_URL : (isAnimal ? ANIMAL_BASE_URL : (isTrade ? '/SUCAI_TRADE/' : (isResource ? '/SUCAI_RESOURCE/' : NATURE_BASE_URL))));
    const name = isBattlefield ? asset.slice('BATTLEFIELD:'.length) : (isAnim ? asset.slice('BUILDINGANIM:'.length) : (isBuilding ? asset.slice('BUILDING:'.length) : (isAnimal ? asset.slice('ANIMAL:'.length) : (isTrade ? asset.slice('TRADE:'.length) : (isResource ? asset.slice('RESOURCE:'.length) : asset)))));
    if (isAnimal || isTrade) {
        // 🔴 [2026-10-13 主人令「动物要会动」] 支持动物各种动作与朝向（ANIMAL:<species>/<action>_<dir>）
        // 🔴 [2026-11-04] 同步支持 SUCAI_TRADE 商贸船车静态陈设（TRADE:<species>/<action>_<dir>）
        const slashIdx = name.indexOf('/');
        const species = slashIdx >= 0 ? name.slice(0, slashIdx) : name;
        const actDirStr = slashIdx >= 0 ? name.slice(slashIdx + 1) : '';
        const metaKey = isTrade ? ('TRADE:' + species) : species;
        const getMeta = async () => {
            if (animalMetaCache[metaKey]) return animalMetaCache[metaKey];
            try {
                const r = await fetch(base + species + '/_meta.json');
                if (r.ok) {
                    const j = await r.json();
                    animalMetaCache[metaKey] = j;
                    return j;
                }
            } catch {}
            return null;
        };
        void getMeta().then((m) => {
            if (!m) return;
            let actName = 'idle';
            let dirNum = 0;
            if (actDirStr) {
                const under = actDirStr.lastIndexOf('_');
                if (under >= 0) {
                    actName = actDirStr.slice(0, under);
                    dirNum = parseInt(actDirStr.slice(under + 1), 10) || 0;
                } else {
                    actName = actDirStr;
                }
            } else {
                actName = m.idle ? 'idle' : (m.move ? 'move' : (m.hover ? 'hover' : (m.fly ? 'fly' : 'walk')));
            }
            const actMeta = m[actName] ?? m.idle ?? m.move;
            const d = actMeta?.dirs?.[String(dirNum)] ?? actMeta?.dirs?.[dirNum] ?? actMeta?.dirs?.['0'] ?? actMeta?.dirs?.[0];
            const isStaticTradeIdle = isTrade && actName === 'idle';
            const finalMeta: NatureMeta = {
                box_w: d?.fw ?? 40,
                box_h: d?.fh ?? 40,
                anchor_x: d?.hx ?? 20,
                anchor_y: d?.hy ?? 35,
                frames: isStaticTradeIdle ? 1 : (actMeta?.frames ?? 1),
                // 🔴 2026-10-31 主人报「尼斯湖水怪动作太快、动画没解析全」：
                //    DE 原生 180 帧的水怪素材被降采样（src_frames=180），
                //    仍按 15fps 播就是 DE 的倍增速；这里把原生帧数带上，播放端按比例还原速度。
                src_frames: isStaticTradeIdle ? 1 : (actMeta?.src_frames ?? actMeta?.frames ?? 1),
                // 多行网格（水怪 90 帧＝45 列 × 2 行，横条宽度才不超浏览器上限）
                cols: actMeta?.cols ?? 0,
            };
            na.meta = finalMeta;
            // 🔴 2026-10-31 主人问「尼斯湖水怪的动画帧数对吗」：DE 水怪只有一套动画，walk/run 与 idle 是同一份帧。
            //    素材只留 idle_<dir>.png，三个动作共用同一张图（按 URL 复用同一 Image，三个动作只解码一份，省 3 倍内存）。
            // 🔴 2026-11-07 商贸车马（SUCAI_TRADE）驻留（idle）时复用 move_<dir>.png 首帧静态展示，逃跑（move）时播放完整 30 帧动画。
            const fileAct = isTrade
                ? (m[actName] ? actName : (m.move ? 'move' : 'idle'))
                : (m.sharedActions ? 'idle' : actName);
            const url = base + species + '/' + fileAct + '_' + dirNum + '.png';
            let im = animalImgCache.get(url);
            if (!im) {
                im = new Image();
                animalImgCache.set(url, im);
                im.src = url;
            }
            const ready = im;
            const commitHullImg = (imgEl: HTMLImageElement) => {
                if (typeof imgEl.decode === 'function') {
                    imgEl.decode().catch(() => {}).finally(() => { na.img = imgEl; });
                } else {
                    na.img = imgEl;
                }
            };
            const applyReadyHull = (hullImg: HTMLImageElement) => {
                if (!isTrade || !needsSail(species)) {
                    commitHullImg(hullImg);
                    return;
                }
                const deltas = getSailDeltas(species);
                if (!deltas || deltas.length === 0) {
                    commitHullImg(hullImg);
                    return;
                }
                const deStyle = buildingStyle();
                const rawGroup = (deStyle && DE_STYLE_TO_SAIL_GROUP[deStyle]) || 'west';
                const sailGroup = species === 'TRADE_COG' ? 'west' : (species === 'TRANSPORT_SHIP' && rawGroup === 'meso' ? 'medi' : rawGroup);
                void Promise.all(deltas.map(dl => loadSailPartAsync(getSailPartDir(dl.part, sailGroup)))).then((parts) => {
                    const fw = finalMeta.box_w;
                    const fh = finalMeta.box_h;
                    const hx = finalMeta.anchor_x;
                    const hy = finalMeta.anchor_y;
                    let minX = -hx, maxX = fw - hx, minY = -hy, maxY = fh - hy;
                    const layers: { img: HTMLImageElement; ox: number; oy: number; w: number; h: number }[] = [];
                    for (let i = 0; i < deltas.length; i++) {
                        const part = parts[i];
                        if (!part) continue;
                        const sm = part.dirs[String(dirNum)];
                        const simg = part.imgs[dirNum];
                        if (!sm || !simg || !simg.complete || simg.naturalWidth === 0) continue;
                        const ox = -sm.hx;
                        const oy = -sm.hy + deltas[i].oy;
                        minX = Math.min(minX, ox);
                        maxX = Math.max(maxX, ox + sm.fw);
                        minY = Math.min(minY, oy);
                        maxY = Math.max(maxY, oy + sm.fh);
                        layers.push({ img: simg, ox, oy, w: sm.fw, h: sm.fh });
                    }
                    if (layers.length === 0) {
                        na.img = hullImg;
                        return;
                    }
                    const cw = Math.max(1, Math.round(maxX - minX));
                    const ch = Math.max(1, Math.round(maxY - minY));
                    const newHx = -minX;
                    const newHy = -minY;
                    const cv = document.createElement('canvas');
                    cv.width = cw;
                    cv.height = ch;
                    const cctx = cv.getContext('2d');
                    if (cctx) {
                        cctx.drawImage(hullImg, 0, 0, fw, fh, newHx - hx, newHy - hy, fw, fh);
                        for (const sl of layers) {
                            cctx.drawImage(sl.img, newHx + sl.ox, newHy + sl.oy, sl.w, sl.h);
                        }
                    }
                    na.meta = {
                        ...finalMeta,
                        box_w: cw,
                        box_h: ch,
                        anchor_x: newHx,
                        anchor_y: newHy,
                    };
                    const outImg = new Image();
                    outImg.onload = () => { na.img = outImg; };
                    outImg.src = cv.toDataURL();
                });
            };
            if (ready.complete && ready.naturalWidth > 0) applyReadyHull(ready);
            else ready.addEventListener('load', () => { applyReadyHull(ready); }, { once: true });
        });
    } else {
        const im = new Image();
        im.onload = () => {
            // 🔴 [2026-11-04 主人令「道路应该在尸体下方，应该和地图融合，有渐变。」]
            //    DECAL_PATH_1~4 原始贴图为硬边深褐泥条；加载时离屏做高斯边缘羽化 + 椭圆径向渐隐遮罩，
            //    使道路两侧与两端平滑渐隐融入地表草地/沙地/雪地，不再有生硬切边。
            if (/^DECAL_PATH_\d+$/.test(name) && im.naturalWidth > 0 && im.naturalHeight > 0) {
                const w = im.naturalWidth, h = im.naturalHeight;
                const cv = document.createElement('canvas');
                cv.width = w;
                cv.height = h;
                const ctx = cv.getContext('2d');
                const maskCv = document.createElement('canvas');
                maskCv.width = w;
                maskCv.height = h;
                const mctx = maskCv.getContext('2d');
                if (ctx && mctx) {
                    ctx.drawImage(im, 0, 0);
                    // 1) 轮廓高斯模糊内缩羽化：消除原始贴图外沿 1px 硬切锯齿，让路沿与地表平滑过渡
                    mctx.filter = 'blur(7px)';
                    mctx.drawImage(im, 0, 0);
                    mctx.filter = 'none';
                    ctx.globalCompositeOperation = 'destination-in';
                    ctx.drawImage(maskCv, 0, 0);
                    ctx.drawImage(maskCv, 0, 0);
                    // 2) 椭圆径向渐变遮罩：中心半透明透出底层草地肌理，两端平滑渐隐至 0
                    mctx.clearRect(0, 0, w, h);
                    mctx.save();
                    mctx.translate(w * 0.5, h * 0.5);
                    mctx.scale(w * 0.5, h * 0.5);
                    const grad = mctx.createRadialGradient(0, 0, 0.08, 0, 0, 0.98);
                    grad.addColorStop(0.0, 'rgba(255,255,255,0.58)');
                    grad.addColorStop(0.48, 'rgba(255,255,255,0.44)');
                    grad.addColorStop(0.78, 'rgba(255,255,255,0.18)');
                    grad.addColorStop(1.0, 'rgba(255,255,255,0)');
                    mctx.fillStyle = grad;
                    mctx.fillRect(-1.1, -1.1, 2.2, 2.2);
                    mctx.restore();
                    ctx.drawImage(maskCv, 0, 0);
                    ctx.globalCompositeOperation = 'source-over';
                    (cv as unknown as { complete: boolean }).complete = true;
                    na.img = cv as unknown as HTMLImageElement;
                    return;
                }
            }
            // 🔴 [2026-11-26 性能优化] 建筑/城墙/奇观/树木贴图先在浏览器后台线程预解码再挂载，避免首帧 drawImage 集中阻塞主线程
            if (typeof im.decode === 'function') {
                im.decode().catch(() => {}).finally(() => { na.img = im; });
            } else {
                na.img = im;
            }
        };
        // BATTLEFIELD 素材用 preview.png 单帧（DECAY_* 攻城器械残骸 frames.png 达 480~960 帧超宽 strip，整图 drawImage 会失败）；
        // FENCE_RUBBLE（DE b_scen_fence_rubble）仅 5 帧（500×60px，对应 NE/SE/CORNER/GATE/POST 五向），加载 frames.png 按朝向切片。
        const useFenceStrip = isBattlefield && (name === 'FENCE_RUBBLE' || name === 'BEACHED_WHALE');
        const file = isBattlefield ? (useFenceStrip ? 'frames.png' : 'preview.png') : (isAnim ? 'frames.png' : (isBuilding ? 'preview.png' : 'frames.png'));
        im.src = base + name + '/' + file;
        fetch(base + name + '/_meta.json')
            .then((r) => (r.ok ? r.json() : null))
            .then((m) => { if (m) { if ((isBattlefield && !useFenceStrip) || (isBuilding && !isAnim)) m.frames = 1; na.meta = m as NatureMeta; } })
            .catch(() => {});
    }
}
