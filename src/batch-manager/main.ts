/**
 * MAPWAR 实体批量管理工具
 * 访问：http://localhost:5173/batch-manager.html
 *
 * 功能：查看/新增/校验 据点、势力、旗号、武将、武将技、精锐
 */

import { pinyin } from 'pinyin-pro';
import { FACTION_COMPOSITIONS } from '../data/FactionCompositions';
import { eliteNameViolation } from '../data/EliteNameRules';
import type { GeneralEra } from '../data/GeneralEra';
import { FACTION_ERA, getGeneralEra } from '../data/FactionEra';
import { FACTIONS } from '../data/factions';
import { HISTORICAL_EVENT_SCRIPT } from '../data/HistoricalEventScript';
import { FACTION_GENERALS } from '../data/FactionGenerals';
import { getGeneralCulture } from '../data/GeneralCulture';
import { BATTLEFIELD_CHARACTERS } from '../data/BattlefieldCharacters';
import { PORTRAIT_CANONICAL_MAP } from '../config/portrait_canonical';
import { getCityRegion, REGION_ORDER } from '../systems/RegionSystem';
import { resolveCityDeBuildingStyle } from '../systems/cityDeStyle';
import { getCultureLegionName, getLegionNameOfGeneral } from '../types/CultureFormations';
import {
    BASE16_STYLES,
    BASE16_NAMES,
    CULTURE_62_GROUPS,
    LAYER3_CUSTOM_GROUPS,
    ALL_BRANCHES_MAP,
    resolveCityHierarchy,
    type Base16StyleKey,
    type CityBase16Resolution,
} from '../systems/CultureHierarchy';
// 🔴 [2026-10-16 主人令] 武将细分属性标签（四时代之下的细分）：「他们属于古典里的先秦」
import { getGeneralEraSubtagLabel } from '../data/GeneralEraSubtags';

export const ERA_LABELS: Record<GeneralEra, string> = {
    antiquity: '古典时代',
    feudal: '封建时代',
    castle: '城堡时代',
    imperial: '帝王时代',
};

export const ERA_ORDER: Record<GeneralEra, number> = {
    antiquity: 1,
    feudal: 2,
    castle: 3,
    imperial: 4,
};

/** 一位武将的展示用摘要（一个势力可挂多位武将，页面按「势力」一行显示，但搜索/展示要看全） */
interface GeneralBrief {
    id: string;
    name: string;
    portrait: string;
    cityId?: string;
    cityName?: string;
    tier?: string;
    era?: GeneralEra;
    eraLabel?: string;
    tacticalSkillId?: string;
    /** 武将自己的条目字段（FactionGenerals 里写的 legionName / eliteName / eliteTier；没有＝跟势力/据点兜底） */
    ownLegionName?: string;
    ownEliteName?: string;
    ownEliteTier?: number;
    /** 游戏实际采用的军团（走唯一入口 getLegionNameOfGeneral：条目 → 时代×据点文化 → 势力兜底） */
    resolvedLegion?: string;
}

interface FactionRow {
    id: string;
    name: string;
    flagText?: string;
    cityId?: string;
    cityName?: string;
    lat?: number;
    lng?: number;
    cityType?: string;
    mirror?: boolean;
    generalId?: string;
    generalName?: string;
    portrait?: string;
    tier?: string;
    era?: GeneralEra;
    eraLabel?: string;
    tacticalSkillId?: string;
    strategicSkillId?: string;
    advantageSkillId?: string;
    balanceSkillId?: string;
    disadvantageSkillId?: string;
    atkAdvantageSkillId?: string;
    atkBalanceSkillId?: string;
    atkDisadvantageSkillId?: string;
    defAdvantageSkillId?: string;
    defBalanceSkillId?: string;
    defDisadvantageSkillId?: string;
    aptitude?: string;
    attackStyle?: 'attack' | 'defense' | 'balanced';
    eliteName?: string;
    eliteTier?: number;
    /** 🔴 [2026-09-18] 势力表那一列：游戏实际采用的建筑风格（resolveCityDeBuildingStyle 的结果） */
    cityStyle?: string;
    cityRegion?: string;
    /** 🔴 [2026-09-18 主人定「据点只认建筑风格三级」] 面板回填用：一级母体（buildingStyle） */
    cityBuildingStyle?: string;
    legionName?: string;
    completeness: number;
    /**
     * 🔴 [2026-10-25 主人报「batch-manager 搜不到洪承畴」] 一个势力可挂多位武将，
     *   而 `entityData.generals` 只给每势力**第一位**（大明第一位＝汪乔年，洪承畴排第 9 位就搜不到）。
     *   这里存该势力**全部**武将，供搜索与「武将」列显示用；第 0 位＝原来那一位。
     */
    allGenerals: GeneralBrief[];
}

interface EntityData {
    factions: Array<{ id: string; name: string }>;
    cities: Array<{
        id: string; name: string; factionId: string; lat: number; lng: number;
        type: string; troops: number; region?: string; tier?: number; mirror?: boolean;
        /** 2026-09-11 加：据点编辑器要显示/编辑这三项（服务端 /api/entity-data 已同步返回） */
        buildingStyle?: string; note?: string;
    }>;
    flags: Record<string, string>;
    capitals: Record<string, string>;
    generals: Record<string, { generalId: string; generalName: string; portrait: string }>;
    /** 全部武将（一人一条；generals 只给每势力首位。2026-10-25 加：搜索/显示要覆盖全部武将） */
    allGenerals?: Array<{ generalId: string; generalName: string; portrait: string; factionId: string; cityId?: string }>;
    /** 全部战场人物（2026-11-14 加：防重检查与名称审计覆盖 BattlefieldCharacters.ts） */
    battlefieldCharacters?: Array<{ generalId: string; generalName: string; portrait: string; factionId: string }>;
    profiles: Record<string, {
        tier: string; tacticalSkillId: string; strategicSkillId?: string;
        advantageSkillId?: string; balanceSkillId?: string; disadvantageSkillId?: string;
        atkAdvantageSkillId?: string; atkBalanceSkillId?: string; atkDisadvantageSkillId?: string;
        defAdvantageSkillId?: string; defBalanceSkillId?: string; defDisadvantageSkillId?: string;
        aptitude?: string;
        attackStyle?: 'attack' | 'defense' | 'balanced';
    }>;
    elites: Record<string, { name: string; tier: number; region: string }>;
    eras?: Record<string, string>;
    tacticalSkills: Array<{ id: string; grid: string; displayName: string; assignTier?: string; triClass?: string; sixClass?: string }>;
    strategicSkills: Array<{ id: string; grid: string; displayName: string; effect: string; magnitude: number }>;
    regions: string[];
}

interface ValidationIssue {
    level: string;
    msg: string;
    factionId?: string;
}


interface SkillCoverageReport {
    ok: boolean;
    tactical: { total: number; used: number };
    strategic: { total: number; used: number };
    unusedTactical: Array<{ id: string; displayName: string }>;
    unusedStrategic: Array<{ id: string; displayName: string }>;
    error?: string;
}

// ── Pinyin helpers ──

function toPinyinId(chinese: string): string {
    return pinyin(chinese, { toneType: 'none', type: 'array' })
        .map(s => s.replace(/\s+/g, ''))
        .join('')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
}

/** 归一化立绘路径：反斜杠→正斜杠、去盘符/public 前缀、补前导斜杠 → /assets/.../x.png。
 *  兼容直接粘贴 Windows 路径（C:\...\public\assets\X\y.png、assets\X\y.png 等）。 */
function normalizePortraitPath(p: string): string {
    if (!p) return p;
    const s = p.replace(/\\/g, '/');
    const i = s.toLowerCase().indexOf('/assets/');
    if (i >= 0) return s.slice(i);
    const j = s.toLowerCase().indexOf('assets/');
    if (j >= 0) return '/' + s.slice(j);
    return s;
}

function makeUniqueId(base: string, existingIds: Set<string>): string {
    if (!existingIds.has(base)) return base;
    if (!existingIds.has(base + '_d')) return base + '_d';
    for (let i = 2; i < 100; i++) {
        const candidate = `${base}_d${i}`;
        if (!existingIds.has(candidate)) return candidate;
    }
    return base + '_' + Date.now();
}

let entityData: EntityData | null = null;
let rows: FactionRow[] = [];
let filteredRows: FactionRow[] = [];
let issues: ValidationIssue[] = [];
let searchQuery = '';
let filterMode: 'all' | 'incomplete' | 'no-general' | 'no-portrait' | 'no-elite' | 'no-legion' | 'no-skill' | 'errors'
    | 'era-antiquity' | 'era-feudal' | 'era-castle' | 'era-imperial' | 'no-era' = 'all';
let sortCol = 'id';
let sortAsc = true;
let editingFactionId: string | null = null;
/** 搜索命中的武将（点行时记下，编辑面板顶部提示「本页只编辑该势力第一位武将」） */
let searchHitGeneralId: string | null = null;

const app = document.getElementById('app')!;
app.innerHTML = `
<header class="bm-header">
  <div class="bm-title">MAPWAR 实体批量管理</div>
  <div class="bm-header-actions">
    <a href="/" class="bm-link">← 返回游戏</a>
    <a href="/legion-editor.html" class="bm-link">军团方阵</a>
    <a href="/portrait-tuner.html" class="bm-link">立绘调校</a>
    <button type="button" id="bm-reload" class="bm-btn">刷新数据</button>
    <button type="button" id="bm-export" class="bm-btn">导出名册</button>
    <button type="button" id="bm-skill-coverage" class="bm-btn bm-btn-warn" title="只检查武将可佩戴技能；不含长驱深入、据险而守">检查技能覆盖</button>
    <button type="button" id="bm-name-audit" class="bm-btn bm-btn-warn" title="精锐番号史源名不限字数、自拟 4–8 字；旗号 1–2 字；武将/势力/据点 ≤9 字（音译名取通行简称）；全局不重名；武将名本名优先，重名用称呼">名称审计</button>
    <button type="button" id="bm-validate" class="bm-btn bm-btn-warn">运行校验</button>
  </div>
</header>
<div class="bm-viewbar">
  <button type="button" id="bm-view-entities" class="bm-btn bm-btn-primary">🧩 实体录入（现有）</button>
  <button type="button" id="bm-view-cities" class="bm-btn">🏙️ 据点编辑（全部据点）</button>
</div>
<div class="bm-toolbar" id="bm-toolbar-entities">
  <input id="bm-search" class="bm-input" type="search" placeholder="搜索 ID / 名称 / 旗号 / 时代 / 武将…" />
  <select id="bm-filter" class="bm-select">
    <option value="all">全部</option>
    <option value="era-antiquity">古典时代</option>
    <option value="era-feudal">封建时代</option>
    <option value="era-castle">城堡时代</option>
    <option value="era-imperial">帝王时代</option>
    <option value="no-era">缺时代</option>
    <option value="incomplete">不完整</option>
    <option value="no-general">缺武将</option>
    <option value="no-portrait">缺立绘</option>
    <option value="no-elite">缺精锐</option>
    <option value="no-legion">缺军团</option>
    <option value="no-skill">缺武将技</option>
    <option value="errors">有错误</option>
  </select>
  <span id="bm-stats" class="bm-stats"></span>
  <button type="button" id="bm-add-new" class="bm-btn bm-btn-primary">+ 新增实体</button>
</div>
<div class="bm-body" id="bm-body-entities">
  <main class="bm-main">
    <div id="bm-table-wrap" class="bm-table-wrap"></div>
  </main>
  <aside id="bm-panel" class="bm-panel" style="display:none">
    <div id="bm-panel-content"></div>
  </aside>
</div>

<!-- 🔴 [2026-09-11 主人需求] 据点编辑视图：全部据点列出 + 编辑属性（含建筑风格下拉） -->
<div class="bm-toolbar" id="bm-toolbar-cities" style="display:none">
  <input id="bm-city-search" class="bm-input" type="search" placeholder="搜索 据点名 / ID / 势力 / 武将 / 备注…" />
  <select id="bm-city-type" class="bm-select">
    <option value="all">全部等级</option>
    <option value="big_city">大城 big_city</option>
    <option value="medium_city">中城 medium_city</option>
    <option value="small_city">小城 small_city</option>
    <option value="pass">险要 pass</option>
    <option value="stockade">城寨 stockade</option>
  </select>
  <select id="bm-city-style" class="bm-select"><option value="all">全部建筑风格</option></select>
  <span id="bm-city-stats" class="bm-stats"></span>
</div>
<div class="bm-body" id="bm-body-cities" style="display:none">
  <main class="bm-main">
    <div id="bm-city-table-wrap" class="bm-table-wrap"></div>
  </main>
  <aside id="bm-city-panel" class="bm-panel" style="display:none">
    <div id="bm-city-panel-content"></div>
  </aside>
</div>
<div id="bm-validation" class="bm-validation" style="display:none">
  <div class="bm-validation-header">
    <span id="bm-validation-title">校验结果</span>
    <button type="button" id="bm-close-validation" class="bm-btn bm-btn-sm">关闭</button>
  </div>
  <div id="bm-validation-list"></div>
</div>
<div id="bm-toast" class="bm-toast"></div>
`;

injectStyles();

const els = {
    search: document.getElementById('bm-search') as HTMLInputElement,
    filter: document.getElementById('bm-filter') as HTMLSelectElement,
    stats: document.getElementById('bm-stats')!,
    tableWrap: document.getElementById('bm-table-wrap')!,
    panel: document.getElementById('bm-panel')!,
    panelContent: document.getElementById('bm-panel-content')!,
    validation: document.getElementById('bm-validation')!,
    validationTitle: document.getElementById('bm-validation-title')!,
    validationList: document.getElementById('bm-validation-list')!,
    toast: document.getElementById('bm-toast')!,
    // 据点编辑视图
    viewEntities: document.getElementById('bm-view-entities') as HTMLButtonElement,
    viewCities: document.getElementById('bm-view-cities') as HTMLButtonElement,
    toolbarEntities: document.getElementById('bm-toolbar-entities')!,
    toolbarCities: document.getElementById('bm-toolbar-cities')!,
    bodyEntities: document.getElementById('bm-body-entities')!,
    bodyCities: document.getElementById('bm-body-cities')!,
    citySearch: document.getElementById('bm-city-search') as HTMLInputElement,
    cityType: document.getElementById('bm-city-type') as HTMLSelectElement,
    cityStyle: document.getElementById('bm-city-style') as HTMLSelectElement,
    cityStats: document.getElementById('bm-city-stats')!,
    cityTableWrap: document.getElementById('bm-city-table-wrap')!,
    cityPanel: document.getElementById('bm-city-panel')!,
    cityPanelContent: document.getElementById('bm-city-panel-content')!,
};

function injectStyles(): void {
    const s = document.createElement('style');
    s.textContent = `
      .bm-header {
        display:flex; align-items:center; justify-content:space-between;
        padding:10px 16px; border-bottom:1px solid #2a2620; background:#141210;
      }
      .bm-title { font-size:18px; font-weight:700; color:#f5e6c8; }
      .bm-header-actions { display:flex; gap:12px; align-items:center; }
      .bm-link { color:#8ab4c4; font-size:13px; text-decoration:none; }
      .bm-toolbar {
        display:flex; gap:12px; align-items:center; padding:8px 16px;
        border-bottom:1px solid #2a2620; background:#12100e;
      }
      .bm-input, .bm-select {
        background:#1c1916; border:1px solid #3a342c; color:#eee;
        border-radius:4px; padding:6px 10px; font-size:13px;
      }
      .bm-input { width:260px; }
      .bm-stats { font-size:12px; color:#a89f8f; flex:1; text-align:right; }
      .bm-btn {
        background:#2a2620; color:#e8e0d0; border:1px solid #4a4238;
        border-radius:4px; padding:6px 14px; cursor:pointer; font-size:13px;
        font-weight:600; white-space:nowrap;
      }
      .bm-btn:hover { background:#3a342c; }
      .bm-btn-primary { background:#5a4a28; border-color:#8a7038; color:#fff8e8; }
      .bm-btn-warn { background:#5a2828; border-color:#8a3838; }
      .bm-btn-sm { padding:3px 8px; font-size:12px; }
      .bm-btn-success { background:#285a28; border-color:#388a38; }
      .bm-body { flex:1; display:flex; min-height:0; overflow:hidden; }
      .bm-main { flex:1; overflow:auto; }
      .bm-panel {
        width:460px; border-left:1px solid #2a2620; background:#12100e;
        overflow-y:auto; padding:16px; flex-shrink:0;
      }
      .bm-table-wrap { padding:0; }
      table.bm-table {
        width:100%; border-collapse:collapse; font-size:12px;
      }
      .bm-table th {
        background:#1a1816; color:#a89f8f; padding:6px 8px; text-align:left;
        border-bottom:1px solid #2a2620; cursor:pointer; user-select:none;
        position:sticky; top:0; z-index:2; white-space:nowrap;
      }
      .bm-table th:hover { color:#f5e6c8; }
      .bm-table th.sorted { color:#f5d78e; }
      .bm-table td {
        padding:5px 8px; border-bottom:1px solid #1e1c18; white-space:nowrap;
        max-width:140px; overflow:hidden; text-overflow:ellipsis;
      }
      .bm-table tr:hover td { background:#1e1c18; }
      .bm-table tr.selected td { background:#2a2418; }
      .bm-table .cell-ok { color:#7cb87c; }
      .bm-table .cell-miss { color:#b87c7c; }
      /* 🔴 [2026-10-25] 一势力多将：武将列要能放下「搜索命中的那位＋据点」，其余截断、全量看 title */
      .bm-table td.cell-general { max-width:380px; }
      .bm-table .bm-gen-more { color:#a89f8f; font-size:11px; }
      .bm-edit-hint {
        margin:0 0 10px; padding:8px 10px; border-radius:6px; line-height:1.6;
        background:#2a2214; border:1px solid #6a5a2a; color:#e8d8a8; font-size:12px;
      }
      .bm-table .cell-id { color:#8ab4c4; font-family:monospace; }
      .bm-table .cell-flag { font-size:15px; font-weight:bold; }
      .bm-table .cell-region { font-size:10px; color:#a89f8f; font-family:monospace; }
      .bm-table .cell-bar {
        display:inline-block; height:6px; border-radius:3px;
        background:#3a342c; width:60px; position:relative; vertical-align:middle;
      }
      .bm-table .cell-bar-fill {
        position:absolute; left:0; top:0; height:100%; border-radius:3px;
      }
      .bar-100 { background:#7cb87c; }
      .bar-75 { background:#b8b87c; }
      .bar-50 { background:#b8a07c; }
      .bar-25 { background:#b87c7c; }
      .badge-era {
        display:inline-block; padding:1px 6px; border-radius:3px;
        font-size:11px; font-weight:600; line-height:1.4; letter-spacing:0.5px;
      }
      .badge-era-antiquity { background:#2a2210; color:#e5c158; border:1px solid #6b5320; }
      .badge-era-feudal { background:#142614; color:#78c878; border:1px solid #286028; }
      .badge-era-castle { background:#142036; color:#8ab4f8; border:1px solid #284478; }
      .badge-era-imperial { background:#301414; color:#f08080; border:1px solid #782828; }

      .bm-form label { display:block; margin-bottom:10px; font-size:12px; color:#a89f8f; }
      .bm-form label span { display:block; margin-bottom:3px; }
      .bm-form input, .bm-form select {
        width:100%; background:#1c1916; border:1px solid #3a342c; color:#eee;
        border-radius:4px; padding:6px 8px; font-size:13px;
      }
      .bm-form input[readonly] { opacity:0.6; }
      .bm-form .form-row { display:flex; gap:8px; }
      .bm-form .form-row label { flex:1; }
      .bm-form .form-actions { display:flex; gap:8px; margin-top:16px; }
      .bm-form h3 { color:#f5e6c8; font-size:14px; margin:16px 0 8px; border-bottom:1px solid #2a2620; padding-bottom:4px; }
      .bm-form h3:first-child { margin-top:0; }
      .bm-id-preview {
        font-family:monospace; font-size:11px; color:#8ab4c4;
        background:#1a1816; padding:6px 10px; border-radius:4px;
        margin:8px 0; border:1px solid #2a2620; line-height:1.6;
      }
      .bm-id-preview .id-label { color:#a89f8f; }
      .bm-id-preview .id-value { color:#f5d78e; }
      .bm-id-preview .id-dup { color:#ff9a8a; font-size:10px; }
      .bm-portrait-preview {
        margin:6px 0 10px; padding:8px; background:#1a1816; border:1px solid #2a2620;
        border-radius:4px; display:flex; gap:10px; align-items:flex-start;
      }
      .bm-portrait-preview img {
        width:96px; height:128px; object-fit:cover; object-position:center top;
        background:#0e0d0c; border-radius:3px; border:1px solid #3a342c;
      }
      .bm-portrait-preview .portrait-empty {
        width:96px; height:128px; background:#0e0d0c; border:1px dashed #3a342c;
        border-radius:3px; display:flex; align-items:center; justify-content:center;
        color:#5a5040; font-size:11px;
      }
      .bm-portrait-preview .portrait-info { flex:1; font-size:11px; color:#8a7f6f; }
      .bm-portrait-preview .portrait-info b { color:#c8bda8; }
      .bm-portrait-search-wrap { position:relative; }
      .bm-portrait-suggest {
        position:absolute; left:0; right:0; top:100%; z-index:30;
        max-height:260px; overflow-y:auto; background:#1c1916;
        border:1px solid #5a5040; border-radius:0 0 4px 4px;
        box-shadow:0 6px 16px #000a;
      }
      .bm-portrait-suggest:empty { display:none; }
      .bm-portrait-suggest .suggest-item {
        display:flex; align-items:center; gap:8px; padding:4px 8px;
        font-size:12px; color:#c8bda8; cursor:pointer; white-space:nowrap;
        overflow:hidden; text-overflow:ellipsis;
      }
      .bm-portrait-suggest .suggest-item:hover { background:#2e2a22; color:#f5d78e; }
      .bm-portrait-suggest .suggest-item img {
        width:28px; height:36px; object-fit:cover; object-position:center top;
        background:#0e0d0c; border-radius:2px; flex:none;
      }
      .bm-portrait-suggest .suggest-item .hl { color:#f5d78e; font-weight:bold; }
      .bm-portrait-suggest .suggest-more { padding:4px 8px; font-size:11px; color:#8a7f6f; }
      .bm-checkbox-label { display:flex; align-items:center; gap:8px; cursor:pointer; margin:6px 0; }
      .bm-checkbox-label input[type="checkbox"] { width:15px; height:15px; accent-color:#c8a84b; cursor:pointer; }
      .bm-checkbox-label span { font-size:13px; color:#c8bda8; }

      .bm-validation {
        position:fixed; bottom:0; left:0; right:0; max-height:40vh;
        background:#12100e; border-top:2px solid #5a2828;
        overflow-y:auto; padding:12px 16px; z-index:10;
      }
      .bm-validation-header {
        display:flex; justify-content:space-between; align-items:center;
        margin-bottom:8px; font-weight:bold; color:#f5e6c8;
      }
      .bm-copy-btn { background:none; border:1px solid #555; border-radius:3px; cursor:pointer; padding:1px 4px; font-size:12px; opacity:0.5; }
      .bm-copy-btn:hover { opacity:1; border-color:#c89b3c; }
      .bm-validation .issue { padding:3px 0; font-size:12px; }
      .bm-validation .issue[data-fid]:hover { text-decoration:underline; background:#ffffff10; }
      .bm-validation .issue-error { color:#ff9a8a; }
      .bm-validation .issue-warn { color:#f5d78e; }
      .bm-validation .issue-info { color:#8ab4c4; }

      .bm-toast {
        position:fixed; bottom:20px; right:20px; padding:10px 18px;
        border-radius:6px; font-size:13px; z-index:20;
        background:#1a3020; color:#9fd4a8; border:1px solid #3a6a48;
        transition: opacity 0.3s;
        /* 🔴 [2026-10-16 主人令「错误提示显示太短，还没看完就不显示了，请长一点」] */
        max-width:min(760px, 62vw); line-height:1.5; white-space:pre-wrap;
        user-select:text;
      }
      .bm-toast:empty { display:none; }
      .bm-toast.is-error { background:#301a1a; color:#ffb4a8; border-color:#6a3a3a; cursor:pointer; }
      .bm-toast.is-error::after { content:'  ✕ 点一下关闭'; opacity:0.55; font-size:11px; }
    `;
    document.head.appendChild(s);
}

// ── 立绘搜索（/api/portrait-catalog 全清单 + 输入即时筛选，大小写不敏感） ──

let portraitCatalogPaths: string[] | null = null;
let portraitCatalogLoading: Promise<string[]> | null = null;

async function loadPortraitCatalog(): Promise<string[]> {
    if (portraitCatalogPaths) return portraitCatalogPaths;
    if (!portraitCatalogLoading) {
        portraitCatalogLoading = fetch('/api/portrait-catalog')
            .then(r => r.json())
            .then((folders: Array<{ folder: string; images: Array<{ path: string }> }>) => {
                // 目录里还带着待转换的 PNG（调校页用），这里只能选 webp
                portraitCatalogPaths = (folders ?? []).flatMap(f => f.images.map(img => img.path)).filter(p => /\.webp$/i.test(p));
                return portraitCatalogPaths;
            })
            .catch(() => {
                portraitCatalogLoading = null; // 失败允许下次重试
                return [];
            });
    }
    return portraitCatalogLoading;
}

/** 给立绘路径输入框挂即时筛选下拉：输入 ≥2 字符按子串匹配（忽略大小写），点选后回填并触发 input 事件刷新预览 */
function attachPortraitSearch(input: HTMLInputElement): void {
    const wrap = input.parentElement;
    if (!wrap) return;
    wrap.classList.add('bm-portrait-search-wrap');
    const dropdown = document.createElement('div');
    dropdown.className = 'bm-portrait-suggest';
    wrap.appendChild(dropdown);

    const MAX_SHOWN = 30;
    let suppressOnce = false; // 点选回填触发的 input 事件不再弹下拉

    const render = (paths: string[], query: string) => {
        if (paths.length === 0) { dropdown.innerHTML = ''; return; }
        const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
        const q = query.toLowerCase();
        const hl = (p: string) => {
            const i = p.toLowerCase().indexOf(q);
            if (i < 0) return esc(p);
            return `${esc(p.slice(0, i))}<span class="hl">${esc(p.slice(i, i + q.length))}</span>${esc(p.slice(i + q.length))}`;
        };
        dropdown.innerHTML = paths.slice(0, MAX_SHOWN).map(p =>
            `<div class="suggest-item" data-path="${esc(p)}"><img src="${esc(p)}" loading="lazy" alt="" />${hl(p)}</div>`
        ).join('') + (paths.length > MAX_SHOWN ? `<div class="suggest-more">… 共 ${paths.length} 个匹配，继续输入缩小范围</div>` : '');
        dropdown.querySelectorAll('.suggest-item').forEach(el => {
            // mousedown 先于 input 的 blur，保证点选生效
            el.addEventListener('mousedown', (e) => {
                e.preventDefault();
                input.value = (el as HTMLElement).dataset.path!;
                dropdown.innerHTML = '';
                suppressOnce = true;
                input.dispatchEvent(new Event('input', { bubbles: true }));
            });
        });
    };

    input.addEventListener('input', async () => {
        if (suppressOnce) { suppressOnce = false; return; }
        const q = input.value.trim().toLowerCase();
        if (q.length < 2) { dropdown.innerHTML = ''; return; }
        const all = await loadPortraitCatalog();
        if (input.value.trim().toLowerCase() !== q) return; // 已过期的异步结果
        render(all.filter(p => p.toLowerCase().includes(q)), q);
    });
    input.addEventListener('blur', () => { setTimeout(() => { dropdown.innerHTML = ''; }, 150); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Escape') dropdown.innerHTML = ''; });
}

// ── Data Loading ──

async function loadData(): Promise<void> {
    const res = await fetch('/api/entity-data', { cache: 'no-store' });
    if (!res.ok) throw new Error(await res.text());
    entityData = await res.json();
    buildRows();
    applyFilter();
    renderTable();
    updateStats();
}

/** 据点 id → 该据点挂的武将（按武将自己的 cityId）。据点编辑视图搜索武将名要用。 */
let generalsAtCityMap = new Map<string, GeneralBrief[]>();
/** generalId → FactionGenerals 里那一条原始条目（取 legionName / eliteName 这类逐将字段） */
let rawGeneralEntryMap = new Map<string, Record<string, any>>();

function buildGeneralBrief(g: { generalId: string; generalName: string; portrait: string; cityId?: string; factionId?: string }, cityMap: Map<string, { name: string }>, factionId: string): GeneralBrief {
    const p = entityData!.profiles[g.generalId];
    // 🔴 [2026-10-25 主人令「时代归势力」] 时代先走 FactionEra.getGeneralEra（势力年段 × 经典战/登场年），
    //    实体接口里那张 `eras` 是 GENERAL_ERA 原值，只作旧数据兜底（不然明朝将领还显示成名年各算的旧时代）。
    const era = (getGeneralEra(g.generalId, factionId) ?? entityData!.eras?.[g.generalId]) as GeneralEra | undefined;
    const raw = rawGeneralEntryMap.get(g.generalId);
    return {
        id: g.generalId,
        name: g.generalName,
        portrait: g.portrait,
        cityId: g.cityId,
        cityName: g.cityId ? cityMap.get(g.cityId)?.name : undefined,
        tier: p?.tier,
        era,
        eraLabel: (getGeneralEraSubtagLabel(g.generalId) ?? (era ? ERA_LABELS[era] : undefined)) || undefined,
        tacticalSkillId: p?.tacticalSkillId,
        ownLegionName: raw?.legionName,
        ownEliteName: raw?.eliteName,
        ownEliteTier: raw?.eliteTier,
        resolvedLegion: getLegionNameOfGeneral(factionId, g.generalId),
    };
}

function buildRows(): void {
    if (!entityData) return;
    const capitalReverse = new Map<string, string>();
    for (const [fId, cId] of Object.entries(entityData.capitals)) {
        capitalReverse.set(fId, cId);
    }
    const cityMap = new Map(entityData.cities.map(c => [c.id, c]));

    // 🔴 [2026-10-25 主人报「搜不到洪承畴」] 一个势力可挂多位武将：按势力、按据点各建一份全将索引
    rawGeneralEntryMap = new Map();
    for (const raw of Object.values(FACTION_GENERALS as Record<string, any>)) {
        for (const g of (Array.isArray(raw) ? raw : [raw]) as any[]) {
            if (g?.generalId) rawGeneralEntryMap.set(g.generalId, g);
        }
    }
    const generalsByFaction = new Map<string, GeneralBrief[]>();
    generalsAtCityMap = new Map();
    for (const g of entityData.allGenerals ?? []) {
        const brief = buildGeneralBrief(g, cityMap, g.factionId);
        (generalsByFaction.get(g.factionId) ?? generalsByFaction.set(g.factionId, []).get(g.factionId)!).push(brief);
        if (g.cityId) (generalsAtCityMap.get(g.cityId) ?? generalsAtCityMap.set(g.cityId, []).get(g.cityId)!).push(brief);
    }

    rows = entityData.factions.map(f => {
        const cId = capitalReverse.get(f.id);
        const city = cId ? cityMap.get(cId) : undefined;
        const gen = entityData!.generals[f.id];
        const profile = gen ? entityData!.profiles[gen.generalId] : undefined;
        const elite = entityData!.elites[f.id];
        const flag = entityData!.flags[f.id];

        // 🔴 与 legion-editor 保持一致：势力没有专属军团名时，回退显示所属文化区的军团名
        //    （一个文化 = 一个军团，人人都有；否则这里会误报「缺军团」）
        const region = city
            ? getCityRegion({ latitude: city.lat, longitude: city.lng, region: city.region })
            : 'CENTRAL';
        const legionName = FACTION_COMPOSITIONS[f.id]?.legionName || getCultureLegionName(region);

        let completeness = 0;
        if (flag) completeness++;
        if (cId && city) completeness++;
        if (gen) completeness++;
        if (profile?.tacticalSkillId) completeness++;
        else if (gen) { /* 有武将无战术技：不计入技能完整度 */ }
        if (elite) completeness++;
        if (legionName) completeness++;
        completeness = Math.round(completeness / 6 * 100);

        const era = gen
            ? ((getGeneralEra(gen.generalId, f.id) ?? entityData!.eras?.[gen.generalId]) as GeneralEra | undefined)
            : undefined;
        // 🔴 [2026-10-16 主人令] 打了细分标签的（如「古典 · 先秦」）优先显示细分，没打标签的只显示四时代
        const eraLabel = (gen ? getGeneralEraSubtagLabel(gen.generalId) : null) ?? (era ? ERA_LABELS[era] : undefined);

        // 该势力全部武将（第一位＝原来 `generals[f.id]` 那位；接口没给 allGenerals 时退回单将）
        const allGenerals = generalsByFaction.get(f.id)
            ?? (gen ? [buildGeneralBrief({ ...gen, cityId: undefined }, cityMap, f.id)] : []);

        return {
            id: f.id,
            name: f.name,
            flagText: flag,
            cityId: cId,
            cityName: city?.name,
            lat: city?.lat,
            lng: city?.lng,
            cityType: city?.type,
            mirror: city?.mirror,
            generalId: gen?.generalId,
            generalName: gen?.generalName,
            portrait: gen?.portrait,
            tier: profile?.tier,
            era,
            eraLabel,
            tacticalSkillId: profile?.tacticalSkillId,
            advantageSkillId: profile?.advantageSkillId,
            balanceSkillId: profile?.balanceSkillId,
            disadvantageSkillId: profile?.disadvantageSkillId,
            atkAdvantageSkillId: profile?.atkAdvantageSkillId,
            atkBalanceSkillId: profile?.atkBalanceSkillId,
            atkDisadvantageSkillId: profile?.atkDisadvantageSkillId,
            defAdvantageSkillId: profile?.defAdvantageSkillId,
            defBalanceSkillId: profile?.defBalanceSkillId,
            defDisadvantageSkillId: profile?.defDisadvantageSkillId,
            aptitude: profile?.aptitude,
            attackStyle: profile?.attackStyle,
            eliteName: elite?.name,
            eliteTier: elite?.tier,
            cityRegion: city?.region,
            cityBuildingStyle: city?.buildingStyle,
            // 🔴 [2026-09-18 主人定「据点只认建筑风格三级」] 势力表那一列改显示**游戏实际采用的建筑风格**
            //    （走游戏唯一解析源），不再是 region 原值 —— region 被两种语义混用过。
            cityStyle: city
                ? (resolveCityDeBuildingStyle(city.id, city.type, city.region, city.lat, city.lng, city.buildingStyle) ?? undefined)
                : undefined,
            legionName,
            completeness,
            allGenerals,
        };
    });
}

function rowHasSkillError(r: FactionRow): boolean {
    return !!r.generalId && !r.tacticalSkillId;
}

/** 六槽 id → 存档用 tacticalSkillId（优先攻·优势，与战斗回退一致） */
type SixSlotIds = {
    atkAdvantageSkillId?: string;
    atkBalanceSkillId?: string;
    atkDisadvantageSkillId?: string;
    defAdvantageSkillId?: string;
    defBalanceSkillId?: string;
    defDisadvantageSkillId?: string;
};

function deriveTacticalSkillIdFromSix(slots: SixSlotIds, fallback?: string): string {
    return slots.atkAdvantageSkillId || slots.atkBalanceSkillId || slots.atkDisadvantageSkillId
        || slots.defAdvantageSkillId || slots.defBalanceSkillId || slots.defDisadvantageSkillId
        || fallback || '';
}

function readSixSlotsFromForm(form: HTMLFormElement): SixSlotIds {
    const get = (n: string) => (form.querySelector(`[name="${n}"]`) as HTMLSelectElement | null)?.value ?? '';
    return {
        atkAdvantageSkillId: get('atkAdvantageSkillId'),
        atkBalanceSkillId: get('atkBalanceSkillId'),
        atkDisadvantageSkillId: get('atkDisadvantageSkillId'),
        defAdvantageSkillId: get('defAdvantageSkillId'),
        defBalanceSkillId: get('defBalanceSkillId'),
        defDisadvantageSkillId: get('defDisadvantageSkillId'),
    };
}

function applyFilter(): void {
    const errorFactionIds = new Set(issues.filter(i => i.level === 'error' && i.factionId).map(i => i.factionId));
    filteredRows = rows.filter(r => {
        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            // 🔴 [2026-10-25 主人报「搜不到洪承畴」] 武将名/ID 要覆盖该势力**全部**武将（原来只搜每势力第一位）
            const allGenHay = r.allGenerals.map(g => `${g.name} ${g.id} ${g.cityName ?? ''}`).join(' ');
            const haystack = `${r.id} ${r.name} ${r.flagText ?? ''} ${r.cityName ?? ''} ${r.generalName ?? ''} ${allGenHay} ${r.eraLabel ?? ''} ${r.eliteName ?? ''}`.toLowerCase();
            if (!haystack.includes(q)) return false;
        }
        switch (filterMode) {
            case 'era-antiquity': return r.era === 'antiquity';
            case 'era-feudal': return r.era === 'feudal';
            case 'era-castle': return r.era === 'castle';
            case 'era-imperial': return r.era === 'imperial';
            case 'no-era': return !!r.generalId && !r.era;
            case 'incomplete': return r.completeness < 100;
            case 'no-general': return !r.generalId;
            // 🔴 [2026-10-20 主人令「把所有缺少立绘的武将都要报错」] 一个势力多位武将：任一位缺立绘就显示（原只看第一位）
            case 'no-portrait': return !!r.generalId && factionHasMissingPortrait(r.id);
            case 'no-elite': return !r.eliteName;
            case 'no-legion': return !r.legionName;
            case 'no-skill': return rowHasSkillError(r);
            case 'errors': return errorFactionIds.has(r.id) || rowHasSkillError(r);
        }
        return true;
    });
    sortRows();
}

function sortRows(): void {
    filteredRows.sort((a, b) => {
        if (sortCol === 'era') {
            const oa = a.era ? (ERA_ORDER[a.era] ?? 99) : 99;
            const ob = b.era ? (ERA_ORDER[b.era] ?? 99) : 99;
            return sortAsc ? oa - ob : ob - oa;
        }
        let va: any = (a as any)[sortCol] ?? '';
        let vb: any = (b as any)[sortCol] ?? '';
        if (typeof va === 'number' && typeof vb === 'number') return sortAsc ? va - vb : vb - va;
        va = String(va); vb = String(vb);
        return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
    });
}

function updateStats(): void {
    const total = rows.length;
    const complete = rows.filter(r => r.completeness === 100).length;
    const noGen = rows.filter(r => !r.generalId).length;
    // 🔴 [2026-10-20 主人令「没有立绘的武将应该报错」] 缺立绘按全库武将逐条统计（不是按势力行，避免同势力多武将漏计）
    //    2026-10-20 再补：战场人物（经典战里只出场一仗的人）也算，与「运行校验」报错同一口径
    const noPortrait = countMissingPortraits();
    const noSkill = rows.filter(r => rowHasSkillError(r)).length;
    const noElite = rows.filter(r => !r.eliteName).length;
    const noLegion = rows.filter(r => !r.legionName).length;
    const famous = rows.filter(r => r.tier === 'famous').length;
    const ordinary = rows.filter(r => r.tier === 'ordinary').length;
    const t = [0, 0, 0, 0, 0];
    for (const r of rows) if (r.eliteTier != null && r.eliteTier >= 0 && r.eliteTier <= 4) t[r.eliteTier]++;
    const eraCounts: Record<GeneralEra, number> = { antiquity: 0, feudal: 0, castle: 0, imperial: 0 };
    let noEra = 0;
    for (const r of rows) {
        if (r.generalId) {
            if (r.era && eraCounts[r.era] !== undefined) eraCounts[r.era]++;
            else noEra++;
        }
    }
    // 🔴 [2026-10-25 主人令] 势力级「缺时代」＝FACTIONS 里没在 FACTION_ERA 登记的正规势力（panshu 叛军豁免）
    const noFactionEra = rows.filter((r) => !factionHasEra(r.id)).length;
    els.stats.innerHTML =
        `共 ${total} 势力 | 完整 ${complete} | 缺武将 ${noGen} | 缺武将技 ${noSkill} | <span style="color:#e06060">缺立绘 ${noPortrait}</span> | 缺精锐 ${noElite} | 缺军团 ${noLegion} | 显示 ${filteredRows.length}`
        + `<br><span style="color:#c8a868">名将 ${famous} | 普将 ${ordinary}</span>`
        + `<span style="margin-left:12px;color:#8ab4c4">T0:<b>${t[0]}</b> T1:<b>${t[1]}</b> T2:<b>${t[2]}</b> T3:<b>${t[3]}</b> T4:<b>${t[4]}</b></span>`
        + `<span style="margin-left:12px;color:#e5c158">古典:<b>${eraCounts.antiquity}</b></span> <span style="color:#78c878">封建:<b>${eraCounts.feudal}</b></span> <span style="color:#8ab4f8">城堡:<b>${eraCounts.castle}</b></span> <span style="color:#f08080">帝王:<b>${eraCounts.imperial}</b></span>`
        + (noEra > 0 ? ` <span style="color:#b87c7c">缺时代:<b>${noEra}</b></span>` : '')
        + (noFactionEra > 0 ? ` <span style="color:#b87c7c">缺势力时代:<b>${noFactionEra}</b></span>` : '');
}

// ── Table Rendering ──

const COLUMNS: Array<{ key: string; label: string; width?: string }> = [
    { key: '_actions', label: '', width: '36px' },
    { key: 'id', label: 'ID', width: '120px' },
    { key: 'name', label: '势力' },
    { key: 'cityStyle', label: '建筑风格', width: '110px' },
    { key: 'flagText', label: '旗号', width: '50px' },
    { key: 'cityName', label: '据点' },
    { key: 'lat', label: '纬度', width: '60px' },
    { key: 'lng', label: '经度', width: '60px' },
    { key: 'generalName', label: '武将' },
    { key: 'era', label: '时代', width: '85px' },
    { key: 'tacticalSkillId', label: '战术技', width: '70px' },
    { key: 'strategicSkillId', label: '战略技', width: '120px' },
    { key: 'eliteName', label: '精锐' },
    { key: 'eliteTier', label: 'T', width: '30px' },
    { key: 'legionName', label: '军团', width: '130px' },
    { key: 'completeness', label: '完整度', width: '80px' },
];

function renderTable(): void {
    const thead = COLUMNS.map(c => {
        const cls = sortCol === c.key ? ' class="sorted"' : '';
        const arrow = sortCol === c.key ? (sortAsc ? ' ↑' : ' ↓') : '';
        const w = c.width ? ` style="width:${c.width}"` : '';
        return `<th${cls}${w} data-col="${c.key}">${c.label}${arrow}</th>`;
    }).join('');

    // 🔴 [2026-10-25 主人报「搜不到洪承畴」] 搜索命中哪位武将，武将列/时代/战术技就显示那位
    //   （势力行只存 `generals` 的第一位，不这样切，搜到了也看不到他本人的时代与技能）
    const q = searchQuery.trim().toLowerCase();
    const tbody = filteredRows.map(r => {
        const selected = r.id === editingFactionId ? ' class="selected"' : '';
        const hits = q
            ? r.allGenerals.filter(g => `${g.name} ${g.id} ${g.cityName ?? ''}`.toLowerCase().includes(q))
            : [];
        const dg: GeneralBrief | undefined = hits[0] ?? r.allGenerals[0];
        const shownGens = hits.length ? hits : (dg ? [dg] : []);
        const genTip = r.allGenerals.map(g => (g.cityName ? `${g.name}（${g.cityName}）` : g.name)).join('、');
        const genCell = shownGens.length
            ? `<span class="cell-ok" title="${genTip}">${shownGens.map(g => (hits.length && g.cityName ? `${g.name}<span class="cell-region" style="font-size:11px">（${g.cityName}）</span>` : g.name)).join('、')}</span>`
                + (r.allGenerals.length > shownGens.length
                    ? `<span class="bm-gen-more" title="${genTip}"> +${r.allGenerals.length - shownGens.length}</span>`
                    : '')
            : '<span class="cell-miss">✗</span>';
        return `<tr${selected} data-fid="${r.id}"${hits.length && hits[0].id !== r.allGenerals[0]?.id ? ` data-hit-gen="${hits[0].id}"` : ''}>
            <td><button class="bm-copy-btn" data-copy-fid="${r.id}" title="复制为快速录入格式">📋</button></td>
            <td class="cell-id">${r.id}</td>
            <td>${r.name}</td>
            <td class="cell-region">${r.cityStyle ? `<span style="color:#8fd6a0;font-weight:600">${r.cityStyle}</span>` : '<span class="cell-miss">✗</span>'}</td>
            <td class="cell-flag">${r.flagText ?? '<span class="cell-miss">✗</span>'}</td>
            <td>${r.cityName ?? '<span class="cell-miss">✗</span>'}</td>
            <td>${r.lat != null ? r.lat.toFixed(1) : ''}</td>
            <td>${r.lng != null ? r.lng.toFixed(1) : ''}</td>
            <td class="cell-general">${genCell}</td>
            <td class="cell-era">${dg?.era ? `<span class="badge-era badge-era-${dg.era}">${dg.eraLabel}</span>` : (dg ? '<span class="cell-miss">✗</span>' : '—')}</td>
            <td>${dg?.tacticalSkillId ? formatSkill(dg.tacticalSkillId) : (dg ? '<span class="cell-miss">✗</span>' : '')}</td>
            <td>${r.strategicSkillId ? formatSkill(r.strategicSkillId) : '—'}</td>
            <td>${r.eliteName ? `<span class="cell-ok">${r.eliteName}</span>` : '<span class="cell-miss">✗</span>'}</td>
            <td>${r.eliteTier != null ? `T${r.eliteTier}` : ''}</td>
            <td title="武将实际军团：${dg?.resolvedLegion ?? '—'}｜势力编制（无将守城兜底）：${r.legionName ?? '—'}">${dg?.resolvedLegion ? `<span class="cell-ok">${dg.resolvedLegion}</span>` : (r.legionName ? `<span class="cell-ok">${r.legionName}</span>` : '<span class="cell-miss">✗</span>')}</td>
            <td>${renderBar(r.completeness)}</td>
        </tr>`;
    }).join('');

    els.tableWrap.innerHTML = `<table class="bm-table"><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table>`;

    els.tableWrap.querySelectorAll('th').forEach(th => {
        th.addEventListener('click', () => {
            const col = (th as HTMLElement).dataset.col!;
            if (col === '_actions') return; // 操作列无数据，不参与排序
            if (sortCol === col) sortAsc = !sortAsc;
            else { sortCol = col; sortAsc = true; }
            sortRows();
            renderTable();
        });
    });
    els.tableWrap.querySelectorAll('tr[data-fid]').forEach(tr => {
        tr.addEventListener('click', (e) => {
            if ((e.target as HTMLElement).closest('.bm-copy-btn')) return;
            editingFactionId = (tr as HTMLElement).dataset.fid!;
            searchHitGeneralId = (tr as HTMLElement).dataset.hitGen ?? null;
            openEditPanel(editingFactionId);
            renderTable();
        });
    });
    els.tableWrap.querySelectorAll('.bm-copy-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const fid = (btn as HTMLElement).dataset.copyFid!;
            const r = rows.find(row => row.id === fid);
            if (!r) return;
            const parts: string[] = [];
            if (r.cityName) parts.push(`据点：${r.cityName}（坐标：${r.lat?.toFixed(2) ?? '?'}, ${r.lng?.toFixed(2) ?? '?'}）`);
            if (r.name) parts.push(`势力：${r.name}`);
            if (r.flagText) parts.push(`旗号：${r.flagText}`);
            if (r.generalName) parts.push(`武将：${r.generalName}`);
            if (r.eliteName) parts.push(`精锐：${r.eliteName}，T${r.eliteTier ?? '?'}`);
            const text = parts.join('，') + '。';
            const copyFallback = (s: string) => {
                const ta = document.createElement('textarea');
                ta.value = s; ta.style.cssText = 'position:fixed;opacity:0';
                document.body.appendChild(ta); ta.select(); document.execCommand('copy');
                document.body.removeChild(ta);
            };
            try {
                navigator.clipboard.writeText(text).then(() => showToast('已复制')).catch(() => { copyFallback(text); showToast('已复制'); });
            } catch { copyFallback(text); showToast('已复制'); }
        });
    });
}

const EFFECT_CN: Record<string, string> = {
    march_speed_mult: '行军加速',
    mountain_march_immunity: '山地不减速',
    ignore_small_city_zoc: '无视小城',
    skip_post_battle_rest: '免休整',
    field_resupply: '野外回血',
    march_attrition_immunity: '行军减兵全免',
    post_battle_troop_pct: '胜后补兵',
    city_growth_mult: '城市增长',
    recruit_cooldown_mult: '离城可募',
    equal_power_mult: '均势×',
};

function formatSkill(id?: string): string {
    if (!id) return '';
    if (!entityData) return id;
    const tac = entityData.tacticalSkills.find(s => s.id === id);
    if (tac) return `<span title="${tac.displayName}">${tac.grid}</span>`;
    const str = entityData.strategicSkills.find(s => s.id === id);
    if (str) {
        const cn = EFFECT_CN[str.effect] ?? str.effect;
        const mag = str.magnitude !== 1 && str.magnitude !== 0 ? (str.magnitude > 1 ? `×${str.magnitude}` : `${(str.magnitude * 100).toFixed(0)}%`) : '';
        const tip = `${str.displayName}｜${cn}${mag ? ' ' + mag : ''}`;
        return `<span title="${tip}">${str.grid}${str.displayName}</span>`;
    }
    return id;
}

function renderBar(pct: number): string {
    const cls = pct === 100 ? 'bar-100' : pct >= 75 ? 'bar-75' : pct >= 50 ? 'bar-50' : 'bar-25';
    return `<span class="cell-bar"><span class="cell-bar-fill ${cls}" style="width:${pct}%"></span></span> ${pct}%`;
}

// ── ID generation helpers ──

/** 人物名防重归一化：去空白、中点、连字符、引号与括注外壳 */
function normalizePersonNameForDup(s: string): string {
    return (s ?? '').replace(/[\s·・\-—–_'’"“”()（）\[\]【】]/g, '');
}

/** 汇总全库全部人物（FactionGenerals 全部条目 ＋ BattlefieldCharacters 战场人物；优先取服务端最新盘面） */
function collectAllKnownPeople(): Array<{ generalId: string; generalName: string; factionId: string; sourceLabel: string }> {
    const out: Array<{ generalId: string; generalName: string; factionId: string; sourceLabel: string }> = [];
    if (entityData?.allGenerals?.length) {
        for (const g of entityData.allGenerals) {
            out.push({ generalId: g.generalId, generalName: g.generalName, factionId: g.factionId, sourceLabel: '武将' });
        }
    } else {
        for (const [fid, raw] of Object.entries(FACTION_GENERALS as Record<string, any>)) {
            for (const g of (Array.isArray(raw) ? raw : [raw])) {
                if (!g?.generalId) continue;
                out.push({ generalId: g.generalId, generalName: g.generalName ?? '', factionId: g.factionId ?? fid, sourceLabel: '武将' });
            }
        }
    }
    if (entityData?.battlefieldCharacters?.length) {
        for (const c of entityData.battlefieldCharacters) {
            out.push({ generalId: c.generalId, generalName: c.generalName, factionId: c.factionId, sourceLabel: '战场人物' });
        }
    } else {
        for (const c of Object.values(BATTLEFIELD_CHARACTERS)) {
            out.push({ generalId: c.generalId, generalName: c.generalName, factionId: c.factionId, sourceLabel: '战场人物' });
        }
    }
    return out;
}

function getAllExistingIds(): { factionIds: Set<string>; cityIds: Set<string>; generalIds: Set<string> } {
    if (!entityData) return { factionIds: new Set(), cityIds: new Set(), generalIds: new Set() };
    return {
        factionIds: new Set(entityData.factions.map(f => f.id)),
        cityIds: new Set(entityData.cities.map(c => c.id)),
        generalIds: new Set(collectAllKnownPeople().map(g => g.generalId)),
    };
}

function computeIds(factionName: string, cityName: string, generalName: string): {
    factionId: string; cityId: string; generalId: string;
    factionDup: boolean; cityDup: boolean; generalDup: boolean;
} {
    const existing = getAllExistingIds();
    const factionBase = toPinyinId(factionName);
    const cityBase = 'city_' + toPinyinId(cityName);
    const factionId = factionBase ? makeUniqueId(factionBase, existing.factionIds) : '';
    const cityId = cityBase !== 'city_' ? makeUniqueId(cityBase, existing.cityIds) : '';
    const generalBase = factionId + '_' + toPinyinId(generalName);
    const generalId = generalName ? makeUniqueId(generalBase, existing.generalIds) : '';
    return {
        factionId, cityId, generalId,
        factionDup: factionBase !== '' && factionBase !== factionId,
        cityDup: cityBase !== 'city_' && cityBase !== cityId,
        generalDup: generalName !== '' && generalBase !== generalId,
    };
}

function checkNameDuplicates(cityName: string, factionName: string, generalName: string, eliteName: string): string[] {
    const warnings: string[] = [];
    const check = (newName: string, label: string, field: keyof FactionRow, existLabel: string) => {
        if (!newName || newName.length < 2) return;
        for (const row of rows) {
            const exist = row[field] as string | undefined;
            if (!exist || exist.length < 2) continue;
            if (newName === exist) {
                warnings.push(`${label}"${newName}" 与已有${existLabel}"${exist}"(${row.name}) 完全同名`);
            }
        }
    };
    check(cityName, '据点', 'cityName', '据点');
    check(factionName, '势力', 'name', '势力');
    if (generalName) {
        const normNew = normalizePersonNameForDup(generalName);
        if (normNew) {
            for (const p of collectAllKnownPeople()) {
                const normEx = normalizePersonNameForDup(p.generalName);
                if (normEx && normNew === normEx) {
                    warnings.push(`武将"${generalName}" 与已有${p.sourceLabel}"${p.generalName}"(${p.generalId}@${p.factionId}) 重复`);
                }
            }
        }
    }
    check(eliteName, '精锐', 'eliteName', '精锐');
    // 🔴 [2026-10-24 主人令]「势力名不能和据点名重复」已删除 → 不再做「势力名 ↔ 据点名」跨类型同名提示；
    //    城邦政权与据点同名合法（雅典、斯巴达、迦太基…）。
    return warnings;
}

/** 🔴 [2026-09-11 主人定 / 2026-11-14 扩至全库武将＋战场人物] 势力、武将重名报错（阻止提交）。返回错误信息，null=通过。 */
function checkFactionGeneralNameConflict(factionName: string, generalName: string, excludeFactionId?: string, excludeGeneralId?: string): string | null {
    for (const row of rows) {
        if (excludeFactionId && row.id === excludeFactionId) continue; // 编辑自身势力时排除自己
        if (factionName && factionName.length >= 2 && row.name === factionName) {
            return `势力名重名："${factionName}" 与已有势力"${row.name}"(${row.id}) 完全同名`;
        }
    }
    if (generalName) {
        const normNew = normalizePersonNameForDup(generalName);
        const strippedNew = normNew.replace(/(首领|主将|守将|统帅|头目)$/, '');
        const hasNewSuffix = strippedNew !== normNew && strippedNew.length >= 2;
        if (normNew) {
            for (const p of collectAllKnownPeople()) {
                if (excludeGeneralId && p.generalId === excludeGeneralId) continue;
                const normEx = normalizePersonNameForDup(p.generalName);
                if (!normEx) continue;
                if (normNew === normEx) {
                    return `武将名重复："${generalName}" 与已有${p.sourceLabel}"${p.generalName}"(${p.generalId} @ ${p.factionId}) 重复`;
                }
                const strippedEx = normEx.replace(/(首领|主将|守将|统帅|头目)$/, '');
                const hasExSuffix = strippedEx !== normEx && strippedEx.length >= 2;
                if ((hasNewSuffix && strippedNew === normEx) || (hasExSuffix && strippedEx === normNew)) {
                    return `武将重复："${generalName}" 与已有${p.sourceLabel}"${p.generalName}"(${p.generalId} @ ${p.factionId}) 属实名/泛指重复`;
                }
            }
        }
    }
    return null;
}

// ── Edit / Add Panel ──

/** 文化区代码 → 中文名（下拉显示用；option value 仍存代码，与 cities_v2 的 region 字段一致，不影响保存/解析） */
const REGION_LABELS: Record<string, string> = {
    SLAVIC: '斯拉夫', GERMANIC: '日耳曼', LATIN: '拉丁',
    CENTRAL: '中原', NORTH: '北方', JIANGNAN: '江南', LINGNAN: '岭南',
    TIBET: '青藏', STEPPE: '草原', NORTHEAST: '东北', KOREA: '朝鲜',
    JAPAN: '日本', CENTRAL_ASIA: '中亚', WEST_ASIA: '西亚',
    INDIA: '印度', BERBER: '柏柏尔', AMERICA: '美洲', AFRICA: '非洲',
    MALAY: '马来', ANDE: '安第斯', PURU: '南印度', ORIE: '阿拉伯',
    EAST: '东欧', GREEK: '希腊', THRACIAN: '色雷斯', PERSIAN: '波斯', CUMAN: '库曼',
    BRITONS: '英格兰', GOTHS: '哥特', HUNS: '匈人', TEUTONS: '条顿',
    VIKINGS: '维京', ITALIANS: '意大利', SICILIANS: '西西里',
    BULGARIANS: '保加利亚', MAGYAR: '马扎尔', LITHUANIANS: '立陶宛', POLES: '波兰',
    BOHEMIANS: '波希米亚', BURGUNDIANS: '勃艮第', SPANISH: '西班牙', PORTUGUESE: '葡萄牙',
    ETHIOPIANS: '埃塞俄比亚', BENGALIS: '孟加拉', GURJARAS: '瞿折罗', PORUS: '补噜',
    VIETNAMESE: '越南', KHMER: '高棉', MAYANS: '玛雅', MAPUCHE: '马普切',
    MUISCA: '穆伊斯卡', TUPI: '图皮', ARMENIANS: '亚美尼亚', GEORGIANS: '格鲁吉亚',
    ACHAEMENIDS: '阿契美尼德',
    BURMESE: '缅甸', WALLACHIA: '瓦拉几亚',
};

async function openEditPanel(factionId: string | null): Promise<void> {
    // 每次打开前强制刷一次数据, 防止缓存 rows 与磁盘不同步 (SC 补齐等)
    if (factionId) {
        try { await loadData(); } catch { /* ignore, fall back to cached rows */ }
    }
    els.panel.style.display = 'block';
    const row = factionId ? rows.find(r => r.id === factionId) : null;
    const isNew = !row;
    const title = isNew ? '新增实体' : `编辑: ${row!.name}`;

    // 精锐番号随武将：不再有「精锐所属区/精锐文件」（2026-11-07 远征番号系统已删）

    if (isNew) {
        // ── New entity: quick-input mode ──
        const qInput = (id: string, placeholder = '') =>
            `<input id="${id}" style="width:100%;background:#1c1916;border:1px solid #3a342c;color:#eee;border-radius:4px;padding:6px 8px;font-size:13px" placeholder="${placeholder}" />`;
        els.panelContent.innerHTML = `
        <div class="bm-form">
          <h3>快速录入（识别自动填 → 手动修改 → 提交）</h3>
          <label><span>粘贴一行文字，自动识别填入下方字段（不覆盖已手填内容）</span>
            <textarea id="bm-quick-input" rows="3" style="width:100%;background:#1c1916;border:1px solid #3a342c;color:#eee;border-radius:4px;padding:8px;font-size:13px;resize:vertical;font-family:inherit"
              placeholder="据点：梓州，势力：梓州，旗号：梓，武将：王建，精锐：西川牙兵，T2。lat: 31.1141, lng: 105.0623"></textarea>
          </label>
          <h3 style="margin-top:12px">① 势力与据点</h3>
          <div class="form-row">
            <label><span>势力名 *</span>${qInput('bm-quick-fname')}</label>
            <label><span>旗号（留空取势力名首字）</span>${qInput('bm-quick-flag')}</label>
          </div>
          <div class="form-row">
            <label><span>据点名 *</span>${qInput('bm-quick-cname')}</label>
            <!-- 🔴 [2026-09-18 主人定「据点只认建筑风格三级，文化区不做可选风格」]
                 原来这里是「文化区 *」下拉 —— 已换成建筑风格三级（与 _citytest.html 同一套表）：
                 ① 一级 16 母体（写 buildingStyle）　② 二级 62 文明 / ③ 三级 3 自建（写 region，二/三层键）。
                 地区不再手选（由坐标自动判定）。 -->
            <label><span>① 建筑风格 · 母体 (16) *</span>
              <select id="bm-quick-wall" style="width:100%;background:#1c1916;border:1px solid #3a342c;color:#eee;border-radius:4px;padding:6px 8px;font-size:13px">
                <option value="">请选择</option>
                ${BASE16_STYLES.map(s => `<option value="${s.key}">${s.emoji} ${s.name} (${s.key})</option>`).join('')}
              </select>
            </label>
          </div>
          <div class="form-row">
            <label><span>② 建筑风格 · 二级文明 (62)</span>
              <select id="bm-quick-branch" style="width:100%;background:#1c1916;border:1px solid #3a342c;color:#eee;border-radius:4px;padding:6px 8px;font-size:13px">
                <option value="">── 不选二级 ──</option>
                ${CULTURE_62_GROUPS.map(g => `<optgroup label="${g.group}">${g.branches.map(b => `<option value="${b.key}">${b.label}</option>`).join('')}</optgroup>`).join('')}
              </select>
            </label>
            <label><span>③ 建筑风格 · 三级自建 (3)</span>
              <select id="bm-quick-custom" style="width:100%;background:#1c1916;border:1px solid #3a342c;color:#eee;border-radius:4px;padding:6px 8px;font-size:13px">
                <option value="">── 不选三级 ──</option>
                ${LAYER3_CUSTOM_GROUPS.map(g => `<optgroup label="${g.group}">${g.branches.map(b => `<option value="${b.key}">${b.label}</option>`).join('')}</optgroup>`).join('')}
              </select>
            </label>
          </div>
          <div class="form-row">
            <label><span>纬度 lat *</span>${qInput('bm-quick-lat')}</label>
            <label><span>经度 lng *</span>${qInput('bm-quick-lng')}</label>
          </div>
          <h3 style="margin-top:14px">② 武将（可选 · 立绘/武将技不选则随机，不留空）</h3>
          <div class="form-row">
            <label><span>武将名（留空则不建武将）</span>${qInput('bm-quick-genname', '从文本识别自动填入，可手改')}</label>
            <label><span>品阶</span>
              <select id="bm-quick-tier" style="width:100%;background:#1c1916;border:1px solid #3a342c;color:#eee;border-radius:4px;padding:6px 8px;font-size:13px">
                <option value="ordinary">普将</option>
                <option value="famous">名将</option>
              </select>
            </label>
            <label><span>时代</span>
              <select id="bm-quick-era" style="width:100%;background:#1c1916;border:1px solid #3a342c;color:#eee;border-radius:4px;padding:6px 8px;font-size:13px">
                <option value="antiquity">古典时代 (≤476)</option>
                <option value="feudal" selected>封建时代 (476-1050)</option>
                <option value="castle">城堡时代 (1050-1500)</option>
                <option value="imperial">帝王时代 (1500-1900)</option>
              </select>
            </label>
          </div>
          <label><span>立绘（输入拼音/势力key 即时筛选，如 liguang）</span>
            ${qInput('bm-quick-portrait', '留空 → 立绘留空（按主人令不随机）')}
          </label>
          <div class="bm-portrait-preview">
            <img id="bm-quick-portrait-img" style="display:none" alt="立绘" />
            <div class="portrait-empty" id="bm-quick-portrait-empty">未选立绘</div>
            <div class="portrait-info"><div><b>立绘预览</b></div><div style="margin-top:4px">从筛选下拉点选后显示；留空提交时随机</div></div>
          </div>
          <div class="form-row" style="margin-top:8px">
            <p style="font-size:12px;color:#9a9080;margin:4px 0">战略技已全随机（2026-08-03 起名将战略技由运行时随机池分配，不写入档案）。</p>
          </div>
          <p style="font-size:12px;color:#9a9080;margin:4px 0">战术六槽提交时按<strong>六计各一</strong>自动配齐（攻守互补；仅 common 档）；不单独选「战术技」。</p>
          <h3 style="margin-top:14px">③ 精锐（可选，写在该武将条目上）</h3>
          <div class="form-row">
            <label><span>番号名（留空则该将没有精锐）</span>${qInput('bm-quick-elite')}</label>
            <label><span>级别</span>
              <select id="bm-quick-elitetier" style="width:100%;background:#1c1916;border:1px solid #3a342c;color:#eee;border-radius:4px;padding:6px 8px;font-size:13px">
                <option value="0">T0</option><option value="1">T1</option>
                <option value="2" selected>T2</option><option value="3">T3</option><option value="4">T4</option>
              </select>
            </label>
            <!-- 🔴 [2026-11-07 主人令「远征军团名…没用的删除」] 原「精锐所属区（写精锐文件用）」已删：
                 精锐番号只写在该武将条目的 eliteName/eliteTier（FactionGenerals），不再有按区存放的番号文件 -->
          </div>

          <div id="bm-quick-preview" class="bm-id-preview" style="margin-top:12px">
            <span class="id-label">粘贴文字或手动填写…</span>
          </div>

          <div class="form-actions">
            <button type="button" id="bm-quick-submit" class="bm-btn bm-btn-primary">提交添加</button>
            <button type="button" class="bm-btn" id="bm-panel-close">关闭</button>
          </div>
        </div>
        `;

        const quickInput = document.getElementById('bm-quick-input') as HTMLTextAreaElement;
        quickInput.addEventListener('input', () => { fillQuickFieldsFromText(); updateQuickPreview(); });
        document.getElementById('bm-quick-submit')!.addEventListener('click', handleQuickSubmit);
        document.getElementById('bm-panel-close')!.addEventListener('click', closePanel);

        // 所有字段变更 → 实时刷新预览
        for (const id of ['bm-quick-fname', 'bm-quick-flag', 'bm-quick-cname', 'bm-quick-lat', 'bm-quick-lng',
            'bm-quick-genname', 'bm-quick-elite']) {
            document.getElementById(id)!.addEventListener('input', () => updateQuickPreview());
        }
        for (const id of ['bm-quick-wall', 'bm-quick-branch', 'bm-quick-custom', 'bm-quick-tier', 'bm-quick-tac', 'bm-quick-elitetier']) {
            document.getElementById(id)!.addEventListener('change', () => updateQuickPreview());
        }

        // 立绘搜索 + 预览联动
        const qPortrait = document.getElementById('bm-quick-portrait') as HTMLInputElement;
        const qPortraitImg = document.getElementById('bm-quick-portrait-img') as HTMLImageElement;
        const qPortraitEmpty = document.getElementById('bm-quick-portrait-empty') as HTMLElement;
        attachPortraitSearch(qPortrait);
        qPortrait.addEventListener('input', () => {
            const p = qPortrait.value.trim();
            if (p) {
                qPortraitImg.src = p;
                qPortraitImg.style.display = '';
                qPortraitEmpty.style.display = 'none';
            } else {
                qPortraitImg.style.display = 'none';
                qPortraitEmpty.textContent = '未选立绘';
                qPortraitEmpty.style.display = '';
            }
            updateQuickPreview();
        });
        qPortraitImg.addEventListener('error', () => {
            qPortraitImg.style.display = 'none';
            qPortraitEmpty.textContent = '加载失败';
            qPortraitEmpty.style.display = '';
        });

        quickInput.focus();
        return;
    } else {
        // ── Edit existing: show IDs as readonly ──
        // 🔴 [2026-09-18 主人报障「选了一个据点，怎么不显示二级或者三级？」]
        //    回填**必须走 resolveCityHierarchy**（与表格同一解析器、与游戏同源），
        //    不能拿字段原值硬填：实测 1088 座里 buildingStyle 有 506 座存的是二级键、146 座是三级键，
        //    直接塞进 ①（16 母体）会全部落空 → ②③ 也跟着空，看上去就是"不显示二级/三级"。
        const cityLikeForStyle = { buildingStyle: row!.cityBuildingStyle, region: row!.cityRegion };
        const hStyle = resolveCityHierarchy(cityLikeForStyle);
        const curWall = hStyle.base16;
        const curBranchKey = hStyle.branchKey ?? '';
        const isCustom = LAYER3_CUSTOM_GROUPS.some(g => g.branches.some(b => b.key === curBranchKey));
        // 🔴 [2026-10-25 主人报「搜不到洪承畴」] 搜索命中的可能不是该势力第一位武将；
        //    本页保存链路只写第一位，这里必须明示，免得把「洪承畴」的数据看成面板里那位。
        const hitGeneral = searchHitGeneralId ? row!.allGenerals.find(g => g.id === searchHitGeneralId) : undefined;
        const hitIdx = hitGeneral ? row!.allGenerals.findIndex(g => g.id === hitGeneral.id) + 1 : 0;
        const hitHintHtml = hitGeneral && hitGeneral.id !== row!.generalId
            ? `<div class="bm-edit-hint">🔎 搜索命中的是「${hitGeneral.name}」——该势力第 ${hitIdx}/${row!.allGenerals.length} 位武将。<br>
                据点 ${hitGeneral.cityName ?? '—'}｜${hitGeneral.eraLabel ?? '无时代'}｜精锐 ${hitGeneral.ownEliteName ? `${hitGeneral.ownEliteName} T${hitGeneral.ownEliteTier ?? '?'}` : '（条目没写，跟势力）'}｜军团 ${hitGeneral.resolvedLegion ?? hitGeneral.ownLegionName ?? '—'}<br>
                本页每位势力只编辑<b>第一位</b>武将「${row!.generalName ?? '—'}」；逐个武将的编辑还没做，下面这些字段改了不会落到「${hitGeneral.name}」头上。</div>`
            : '';
        els.panelContent.innerHTML = `
        <form class="bm-form" id="bm-edit-form">
          <h3>编辑: ${row!.name}</h3>
          ${hitHintHtml}
          <div style="margin-bottom:12px;padding:8px;border:1px dashed #5a5040;border-radius:6px;background:#1a1710">
            <label style="font-size:12px;color:#aa9970;margin-bottom:4px;display:block">粘贴快速格式，自动填入下方表单：</label>
            <div style="display:flex;gap:6px">
              <input id="bm-edit-quick-fill" type="text" style="flex:1;background:#1c1916;border:1px solid #3a342c;color:#eee;border-radius:4px;padding:5px 8px;font-size:12px"
                placeholder="据点：宕昌（坐标：33.70, 104.52），势力：阴平，旗号：阴平，武将：邓艾，精锐：阴平奇兵，T0" />
              <button type="button" id="bm-edit-quick-apply" class="bm-btn" style="padding:4px 10px;font-size:12px;white-space:nowrap">识别填入</button>
            </div>
          </div>
          <input type="hidden" name="factionId" value="${row!.id}" />
          <div class="form-row">
            <label><span>势力 ID</span><input value="${row!.id}" readonly /></label>
            <label><span>势力名称</span><input name="factionName" value="${row!.name}" required /></label>
          </div>
          <label><span>旗号 (1-2字)</span><input name="flagText" value="${row!.flagText ?? ''}" maxlength="2" required /></label>
          <div class="form-row">
            <label><span>据点 ID</span><input value="${row!.cityId ?? ''}" readonly /></label>
            <label><span>据点名称</span><input name="cityName" value="${row!.cityName ?? ''}" required /></label>
          </div>
          <input type="hidden" name="cityId" value="${row!.cityId ?? ''}" />
          <div class="form-row">
            <label><span>纬度 (lat)</span><input name="lat" type="number" step="any" value="${row!.lat ?? ''}" required /></label>
            <label><span>经度 (lng)</span><input name="lng" type="number" step="any" value="${row!.lng ?? ''}" required /></label>
          </div>
          <!-- 🔴 [2026-09-18 主人定「据点只认建筑风格三级，文化区不做可选风格」]
               原「文化区」下拉 → 换成建筑风格三级（与 _citytest.html 同一套表、同一写盘口径） -->
          <label><span>① 建筑风格 · 母体 (16) *</span>
            <select name="wallStyle">
              <option value="">请选择</option>
              ${BASE16_STYLES.map(s => `<option value="${s.key}" ${curWall === s.key ? 'selected' : ''}>${s.emoji} ${s.name} (${s.key})</option>`).join('')}
            </select>
          </label>
          <label><span>② 建筑风格 · 二级文明 (62)</span>
            <select name="castleBranch">
              <option value="">── 不选二级 ──</option>
              ${CULTURE_62_GROUPS.map(g => `
                <optgroup label="${g.group}">
                  ${g.branches.map(b => `<option value="${b.key}" ${!isCustom && curBranchKey === b.key ? 'selected' : ''}>${b.label}</option>`).join('')}
                </optgroup>
              `).join('')}
            </select>
          </label>
          <label><span>③ 建筑风格 · 三级自建 (3)</span>
            <select name="customStyle">
              <option value="">── 不选三级 ──</option>
              ${LAYER3_CUSTOM_GROUPS.map(g => `
                <optgroup label="${g.group}">
                  ${g.branches.map(b => `<option value="${b.key}" ${isCustom && curBranchKey === b.key ? 'selected' : ''}>${b.label}</option>`).join('')}
                </optgroup>
              `).join('')}
            </select>
          </label>
          <label><span>据点类型</span>
            <select name="cityType">
              <option value="small_city" ${(row!.cityType ?? 'small_city') === 'small_city' ? 'selected' : ''}>小城 (small_city)</option>
              <option value="medium_city" ${row!.cityType === 'medium_city' ? 'selected' : ''}>中城 (medium_city)</option>
              <option value="big_city" ${row!.cityType === 'big_city' ? 'selected' : ''}>大城 (big_city)</option>
              <option value="stockade" ${row!.cityType === 'stockade' ? 'selected' : ''}>城寨 (stockade)</option>
              <option value="pass" ${row!.cityType === 'pass' ? 'selected' : ''}>关隘 (pass)</option>
            </select>
          </label>
          <label class="bm-checkbox-label" id="bm-mirror-label">
            <input type="checkbox" name="mirror" ${row!.mirror ? 'checked' : ''} />
            <span>镜像立绘 (mirror)</span>
          </label>

          <h3>② 武将</h3>
          <div class="form-row">
            <label><span>武将 ID</span><input id="bm-edit-genid-view" value="${row!.generalId ?? ''}" readonly /></label>
            <label><span>武将名</span><input name="generalName" id="bm-edit-genname" value="${row!.generalName ?? ''}" /></label>
          </div>
          <input type="hidden" name="generalId" id="bm-edit-genid" value="${row!.generalId ?? ''}" />
          <input type="hidden" name="oldGeneralId" value="${row!.generalId ?? ''}" />
          <input type="hidden" name="oldGeneralName" value="${row!.generalName ?? ''}" />
          <div id="bm-edit-general-hint" style="display:none;font-size:12px;color:#e0a030;margin:2px 0 6px;line-height:1.5"></div>
          <label><span>立绘路径</span><input name="portrait" id="bm-edit-portrait" value="${row!.portrait ?? ''}" /></label>
          <div class="bm-portrait-preview" id="bm-portrait-preview">
            <img id="bm-portrait-img" src="${row!.portrait ?? ''}" alt="立绘" style="${row!.portrait ? '' : 'display:none'}" />
            <div class="portrait-empty" id="bm-portrait-empty" style="${row!.portrait ? 'display:none' : ''}">无立绘</div>
            <div class="portrait-info">
              <div><b>预览</b></div>
              <div style="margin-top:4px">修改上面路径后自动刷新</div>
            </div>
          </div>
          <div class="form-row">
            <label><span>品阶</span>
              <select name="tier">
                ${row!.tier ? '' : '<option value="" selected>请选择</option>'}
                <option value="famous" ${row!.tier === 'famous' ? 'selected' : ''}>名将 (famous)</option>
                <option value="ordinary" ${row!.tier === 'ordinary' ? 'selected' : ''}>普将 (ordinary)</option>
              </select>
            </label>
            <label><span>时代（按辉煌年代/30岁判定）</span>
              <select name="era">
                ${row!.era ? '' : '<option value="" selected>请选择时代</option>'}
                <option value="antiquity" ${row!.era === 'antiquity' ? 'selected' : ''}>古典时代 (≤476)</option>
                <option value="feudal" ${row!.era === 'feudal' ? 'selected' : ''}>封建时代 (476-1050)</option>
                <option value="castle" ${row!.era === 'castle' ? 'selected' : ''}>城堡时代 (1050-1500)</option>
                <option value="imperial" ${row!.era === 'imperial' ? 'selected' : ''}>帝王时代 (1500-1900)</option>
              </select>
            </label>
          </div>
          <h4 style="margin:10px 0 6px;font-size:13px;color:#8ab4c4">攻守风格 · 人物标签（影子字段，不参与战斗结算）</h4>
          <div class="form-row">
            <label><span>攻守风格（独立于三势，不是技能）</span>
              <select name="attackStyle">
                ${row!.attackStyle ? '' : '<option value="" selected>请选择</option>'}
                <option value="attack" ${row!.attackStyle === 'attack' ? 'selected' : ''}>善攻 attack</option>
                <option value="defense" ${row!.attackStyle === 'defense' ? 'selected' : ''}>善防 defense</option>
                <option value="balanced" ${row!.attackStyle === 'balanced' ? 'selected' : ''}>双行 balanced</option>
              </select>
            </label>
            <label><span>三势 aptitude</span>
              <select name="aptitude">
                ${row!.aptitude ? '' : '<option value="" selected>请选择</option>'}
                <option value="create" ${row!.aptitude === 'create' ? 'selected' : ''}>造势 create</option>
                <option value="leverage" ${row!.aptitude === 'leverage' ? 'selected' : ''}>借势 leverage</option>
                <option value="reverse" ${row!.aptitude === 'reverse' ? 'selected' : ''}>逆势 reverse</option>
              </select>
            </label>
          </div>

          <h3>③ 精锐（写在该武将条目上）</h3>
          <div class="form-row">
            <label><span>番号名</span><input name="eliteName" value="${row!.eliteName ?? ''}" /></label>
            <label><span>级别</span>
              <select name="eliteTier">
                ${row!.eliteTier == null ? '<option value="" selected>请选择</option>' : ''}
                <option value="0" ${row!.eliteTier === 0 ? 'selected' : ''}>T0</option>
                <option value="1" ${row!.eliteTier === 1 ? 'selected' : ''}>T1</option>
                <option value="2" ${row!.eliteTier === 2 ? 'selected' : ''}>T2</option>
                <option value="3" ${row!.eliteTier === 3 ? 'selected' : ''}>T3</option>
                <option value="4" ${row!.eliteTier === 4 ? 'selected' : ''}>T4</option>
              </select>
            </label>
            <!-- 🔴 [2026-11-07 主人令「远征军团名…没用的删除」] 原「精锐所属区（写精锐文件用）」已删：
                 精锐番号只写在该武将条目的 eliteName/eliteTier（FactionGenerals），不再有按区存放的番号文件 -->
          </div>

          <div class="form-actions">
            <button type="submit" class="bm-btn bm-btn-primary">保存修改</button>
            <button type="button" class="bm-btn" id="bm-panel-close">关闭</button>
            ${!isNew ? `<button type="button" class="bm-btn bm-btn-warn" id="bm-panel-delete">删除该势力</button>` : ''}
          </div>
        </form>
        `;
    }

    document.getElementById('bm-panel-close')!.addEventListener('click', closePanel);
    document.getElementById('bm-edit-form')!.addEventListener('submit', handleFormSubmit);
    // 换将：改武将名 → 自动重算 generalId；立绘不变（主人要求：改名字不丢立绘）
    if (!isNew && row) {
        const gName = document.getElementById('bm-edit-genname') as HTMLInputElement | null;
        const gIdHidden = document.getElementById('bm-edit-genid') as HTMLInputElement | null;
        const gIdView = document.getElementById('bm-edit-genid-view') as HTMLInputElement | null;
        const gHint = document.getElementById('bm-edit-general-hint');
        const origName = row.generalName ?? '';
        const origId = row.generalId ?? '';
        gName?.addEventListener('input', () => {
            const nm = gName.value.trim();
            const changed = !!nm && nm !== origName;
            const newId = changed ? `${row!.id}_${toPinyinId(nm)}` : origId;
            if (gIdHidden) gIdHidden.value = newId;
            if (gIdView) gIdView.value = newId;
            if (gHint) {
                gHint.style.display = changed ? 'block' : 'none';
                if (changed) gHint.textContent = `换将 → 新 ID：${newId}。请为「${nm}」重设战术技/战略技。旧武将「${origName}」的技能档会被清理。`;
            }
        });
    }
    if (!isNew && row) {
        document.getElementById('bm-panel-delete')?.addEventListener('click', () => void handleDeleteFaction(row!));
    }

    // 镜像立绘只适用险要（城市 DE 模型已自动镜像朝向）：cityType 改成 pass 时才显示镜像复选框
    const cityTypeSel = document.querySelector('select[name="cityType"]') as HTMLSelectElement | null;
    const mirrorLabel = document.getElementById('bm-mirror-label');
    const syncMirrorVisible = () => {
        if (mirrorLabel) mirrorLabel.style.display = cityTypeSel?.value === 'pass' ? '' : 'none';
    };
    cityTypeSel?.addEventListener('change', syncMirrorVisible);
    syncMirrorVisible();

    // 立绘路径改动 → 实时刷新预览图
    const portraitInput = document.getElementById('bm-edit-portrait') as HTMLInputElement | null;
    const portraitImg = document.getElementById('bm-portrait-img') as HTMLImageElement | null;
    const portraitEmpty = document.getElementById('bm-portrait-empty') as HTMLElement | null;
    if (portraitInput && portraitImg && portraitEmpty) {
        const refresh = () => {
            const path = portraitInput.value.trim();
            if (path) {
                portraitImg.src = path;
                portraitImg.style.display = '';
                portraitEmpty.style.display = 'none';
            } else {
                portraitImg.style.display = 'none';
                portraitEmpty.style.display = '';
            }
        };
        portraitInput.addEventListener('input', refresh);
        attachPortraitSearch(portraitInput);
        portraitImg.addEventListener('error', () => {
            portraitImg.style.display = 'none';
            portraitEmpty.textContent = '加载失败';
            portraitEmpty.style.display = '';
        });
        portraitImg.addEventListener('load', () => {
            portraitEmpty.textContent = '无立绘';
        });
    }

    // 快速填入：解析粘贴文本并填入表单
    const quickFillInput = document.getElementById('bm-edit-quick-fill') as HTMLInputElement;
    const quickFillBtn = document.getElementById('bm-edit-quick-apply') as HTMLButtonElement;
    if (quickFillInput && quickFillBtn) {
        const applyQuickFill = () => {
            const parsed = parseQuickInput(quickFillInput.value);
            if (!parsed) { showToast('无法解析，请检查格式', true); return; }
            const form = document.getElementById('bm-edit-form') as HTMLFormElement;
            const set = (name: string, val: string) => {
                const el = form.querySelector(`[name="${name}"]`) as HTMLInputElement | HTMLSelectElement | null;
                if (el && val) el.value = val;
            };
            set('factionName', parsed.factionName);
            set('flagText', parsed.flagText);
            set('cityName', parsed.cityName);
            if (!isNaN(parsed.lat)) set('lat', String(parsed.lat));
            if (!isNaN(parsed.lng)) set('lng', String(parsed.lng));
            set('generalName', parsed.generalName);
            set('eliteName', parsed.eliteName);
            set('eliteTier', String(parsed.eliteTier));
            set('tier', parsed.tier);
            if (parsed.region) set('region', parsed.region);
            showToast('✓ 已填入，可手动微调后保存');
        };
        quickFillBtn.addEventListener('click', applyQuickFill);
        quickFillInput.addEventListener('paste', () => setTimeout(applyQuickFill, 50));
    }
}

// ── Quick-input parsing ──

interface ParsedEntity {
    cityName: string;
    factionName: string;
    flagText: string;
    generalName: string;
    eliteName: string;
    eliteTier: number;
    lat: number;
    lng: number;
    tier: 'famous' | 'ordinary';
    region: string;
}

const REGION_ALIAS: Record<string, string> = {
    '斯拉夫': 'SLAVIC',
    '日耳曼': 'GERMANIC',
    '拉丁': 'LATIN',
    '日本': 'JAPAN',
    '朝鲜': 'KOREA', '韩国': 'KOREA',
    '东北': 'NORTHEAST',
    '草原': 'STEPPE', '蒙古': 'STEPPE',
    '西域': 'WESTERN',
    '中亚': 'CENTRAL_ASIA',
    '西亚': 'WEST_ASIA',
    '吐蕃': 'TIBET', '青藏': 'TIBET', '羌藏': 'TIBET',
    '缅甸': 'BURMESE',
    '河西': 'HEXI',
    '北方': 'NORTH',
    '中原': 'CENTRAL',
    '江南': 'JIANGNAN',
};

function parseQuickInput(text: string): ParsedEntity | null {
    const t = text.trim();
    if (!t) return null;

    const extract = (patterns: RegExp[]): string => {
        for (const re of patterns) {
            const m = t.match(re);
            if (m) return m[1].trim();
        }
        return '';
    };

    // 据点：宕昌（坐标：33.70, 104.52） 或 据点：宕昌
    const cityWithCoord = t.match(/据点[：:]\s*([^（(，,。\s]+)[（(]坐标[：:]\s*(-?[\d.]+)[,，]\s*(-?[\d.]+)[)）]/);
    const cityName = cityWithCoord ? cityWithCoord[1].trim() : extract([/据点[：:]\s*([^，,。\s（(]+)/]);
    const factionName = extract([/势力[：:]\s*([^，,。\s]+)/]);
    const flagText = extract([/旗号[：:]\s*([^，,。\s]+)/]);
    const generalName = extract([/武将[：:]\s*([^，,。\s]+)/]);
    const eliteName = extract([/精锐[：:]\s*([^，,。T\d\s]+)/]);

    // T0-T4
    const tierMatch = t.match(/[,，。\s]T(\d)/i);
    const eliteTier = tierMatch ? parseInt(tierMatch[1]) : 2;

    // lat/lng: 优先从括号坐标提取，否则从 lat:/lng: 格式提取
    let lat: number, lng: number;
    if (cityWithCoord) {
        lat = parseFloat(cityWithCoord[2]);
        lng = parseFloat(cityWithCoord[3]);
    } else {
        const latMatch = t.match(/lat[：:\s]*(-?[\d.]+)/i);
        const lngMatch = t.match(/lng[：:\s]*(-?[\d.]+)/i);
        lat = latMatch ? parseFloat(latMatch[1]) : NaN;
        lng = lngMatch ? parseFloat(lngMatch[1]) : NaN;
    }

    // 名将/普将 (default ordinary)
    const isFamous = /名将/.test(t);
    const tier = isFamous ? 'famous' as const : 'ordinary' as const;

    // 文化区：文化：青藏 → TIBET
    const cultureText = extract([/文化[：:]\s*([^，,。\s]+)/]);
    const region = REGION_ALIAS[cultureText] ?? '';

    if (!factionName || !cityName) return null;

    return {
        cityName, factionName,
        flagText: flagText || factionName.slice(0, 1),
        generalName, eliteName, eliteTier,
        lat, lng, tier, region,
    };
}

/** 识别文本 → 预填空字段（只填空的，不覆盖手动修改） */
function fillQuickFieldsFromText(): void {
    const input = document.getElementById('bm-quick-input') as HTMLTextAreaElement | null;
    if (!input) return;
    const parsed = parseQuickInput(input.value);
    if (!parsed) return;
    const fillIfEmpty = (id: string, val: string): boolean => {
        const el = document.getElementById(id) as HTMLInputElement | null;
        if (el && val && !el.value.trim()) { el.value = val; return true; }
        return false;
    };
    fillIfEmpty('bm-quick-fname', parsed.factionName);
    fillIfEmpty('bm-quick-flag', parsed.flagText);
    fillIfEmpty('bm-quick-cname', parsed.cityName);
    if (!isNaN(parsed.lat)) fillIfEmpty('bm-quick-lat', String(parsed.lat));
    if (!isNaN(parsed.lng)) fillIfEmpty('bm-quick-lng', String(parsed.lng));
    // 🔴 [2026-09-18 主人定「据点只认建筑风格三级，文化区不做可选风格」]
    //    粘贴文本里的「文化区」不再写进据点（地区由坐标自动判定）。
    //    仅当它恰好就是 16 母体键（ASIA/WEST/CEAS…）时，顺手填到 ① 建筑风格；其余忽略。
    const wallSelect = document.getElementById('bm-quick-wall') as HTMLSelectElement | null;
    if (wallSelect && parsed.region && !wallSelect.value && BASE16_STYLES.some(s => s.key === parsed.region)) {
        wallSelect.value = parsed.region;
    }
    if (fillIfEmpty('bm-quick-genname', parsed.generalName)) {
        const tierSelect = document.getElementById('bm-quick-tier') as HTMLSelectElement | null;
        if (tierSelect) tierSelect.value = parsed.tier;
    }
    if (fillIfEmpty('bm-quick-elite', parsed.eliteName)) {
        const eliteTierSel = document.getElementById('bm-quick-elitetier') as HTMLSelectElement | null;
        if (eliteTierSel) eliteTierSel.value = String(parsed.eliteTier);
    }
}

/** 读取新增面板所有字段（提交与预览共用同一读法） */
function readQuickFields() {
    const val = (id: string) => (document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null)?.value?.trim() ?? '';
    const factionName = val('bm-quick-fname');
    return {
        factionName,
        flagText: val('bm-quick-flag') || factionName.slice(0, 1),
        cityName: val('bm-quick-cname'),
        lat: parseFloat(val('bm-quick-lat')),
        lng: parseFloat(val('bm-quick-lng')),
        /** 🔴 [2026-09-18 主人定] 建筑风格三级：① 母体（写 buildingStyle）/ ② 62 / ③ 3（写 region，二/三层键） */
        wallStyle: val('bm-quick-wall'),
        branchStyle: val('bm-quick-branch'),
        customStyle: val('bm-quick-custom'),
        /** 写进据点 region 的**二/三层键**（与 _citytest.html、据点编辑面板同一口径） */
        cityBranchKey: val('bm-quick-custom') || val('bm-quick-branch'),
        genName: val('bm-quick-genname'),
        genTier: (val('bm-quick-tier') === 'famous' ? 'famous' : 'ordinary') as 'famous' | 'ordinary',
        portrait: val('bm-quick-portrait'),
        eliteName: val('bm-quick-elite'),
        eliteTier: parseInt(val('bm-quick-elitetier') || '2', 10),
    };
}

// ── 随机分配（不选就随机，不留空） ──

function pickRandom<T>(arr: readonly T[]): T | null {
    if (arr.length === 0) return null;
    return arr[Math.floor(Math.random() * arr.length)] ?? null;
}

/** 随机战术技只从 common 档挑：limited/gamble/专属等限量档禁止随机乱发（见 TACTICAL_ASSIGN_TIER） */
function pickRandomTacticalSkill(): { id: string; displayName: string } | null {
    return pickRandom((entityData?.tacticalSkills ?? []).filter(s => s.assignTier === 'common'));
}

/**
 * 按六计各一 + 攻守互补随机配齐攻防六槽（与 AGENTS 六槽铁律 / 校验 11.12 一致）。
 * 三对槽：优势=攻战+胜战、均势=敌战+混战、劣势=并战+败战；攻守各取其一、不得重复。
 */
function pickComplementarySixSlots(): Partial<Record<
    'atkAdvantageSkillId' | 'atkBalanceSkillId' | 'atkDisadvantageSkillId'
    | 'defAdvantageSkillId' | 'defBalanceSkillId' | 'defDisadvantageSkillId',
    string
>> | { error: string } {
    type SixSlotKey = 'atkAdvantageSkillId' | 'atkBalanceSkillId' | 'atkDisadvantageSkillId'
        | 'defAdvantageSkillId' | 'defBalanceSkillId' | 'defDisadvantageSkillId';
    const common = (entityData?.tacticalSkills ?? []).filter(s => s.assignTier === 'common' && s.sixClass);
    const usedIds = new Set<string>();
    const pickFromClass = (cls: string): { id: string; displayName: string } | null => {
        const pool = common.filter(s => s.sixClass === cls && !usedIds.has(s.id));
        return pickRandom(pool);
    };
    const pairs: Array<[SixSlotKey, SixSlotKey, [string, string]]> = [
        ['atkAdvantageSkillId', 'defAdvantageSkillId', ['攻战计', '胜战计']],
        ['atkBalanceSkillId', 'defBalanceSkillId', ['敌战计', '混战计']],
        ['atkDisadvantageSkillId', 'defDisadvantageSkillId', ['并战计', '败战计']],
    ];
    const out: Partial<Record<SixSlotKey, string>> = {};
    for (const [atkKey, defKey, [a, b]] of pairs) {
        const atkClass = Math.random() < 0.5 ? a : b;
        const defClass = atkClass === a ? b : a;
        const atkSkill = pickFromClass(atkClass);
        if (!atkSkill) return { error: `common∩${atkClass} 池为空（或已用尽）` };
        usedIds.add(atkSkill.id);
        const defSkill = pickFromClass(defClass);
        if (!defSkill) return { error: `common∩${defClass} 池为空（或已用尽）` };
        usedIds.add(defSkill.id);
        out[atkKey] = atkSkill.id;
        out[defKey] = defSkill.id;
    }
    return out;
}

function pickRandomStrategicSkill(): { id: string; displayName: string } | null {
    return pickRandom(entityData?.strategicSkills ?? []);
}

/** 随机立绘：优先挑未被任何武将占用的，避免两人共用一张脸；全占用才复用 */
async function pickRandomUnusedPortrait(): Promise<string | null> {
    const all = await loadPortraitCatalog();
    if (all.length === 0) return null;
    const used = new Set(rows.map(r => (r.portrait ?? '').trim()).filter(Boolean));
    const unused = all.filter(p => !used.has(p));
    return pickRandom(unused.length > 0 ? unused : all);
}

function updateQuickPreview(): void {
    const preview = document.getElementById('bm-quick-preview');
    if (!preview || !document.getElementById('bm-quick-fname')) return;
    const f = readQuickFields();
    if (!f.factionName && !f.cityName) {
        preview.innerHTML = '<span class="id-label">粘贴文字或手动填写…</span>';
        return;
    }

    const ids = computeIds(f.factionName, f.cityName, f.genName);
    const lines: string[] = [
        `<span class="id-label">势力:</span> ${f.factionName || '<span class="id-dup">必填</span>'} → <span class="id-value">${ids.factionId}</span>${ids.factionDup ? ' <span class="id-dup">(+后缀)</span>' : ''}`,
        `<span class="id-label">旗号:</span> ${f.flagText || '<span class="id-dup">取势力名首字</span>'}`,
        `<span class="id-label">据点:</span> ${f.cityName || '<span class="id-dup">必填</span>'} → <span class="id-value">${ids.cityId}</span>${ids.cityDup ? ' <span class="id-dup">(+后缀)</span>' : ''}`,
        `<span class="id-label">坐标:</span> ${isNaN(f.lat) || isNaN(f.lng) ? '<span class="id-dup">必填</span>' : `${f.lat}, ${f.lng}`}`,
        `<span class="id-label">建筑风格:</span> ① ${f.wallStyle || '<span class="id-dup">请选择</span>'} ②/③ ${f.cityBranchKey || '<span class="id-dup">请选择</span>'}`,
    ];
    const existingFaction = rows.find(r => r.id === ids.factionId);
    if (existingFaction) {
        lines.push(`<span class="id-dup">⚠ 势力已存在，将跳过据点导入，仅补充武将/精锐</span>`);
    }
    if (f.genName) {
        lines.push(`<span class="id-label">武将:</span> ${f.genName} → <span class="id-value">${ids.generalId}</span>${ids.generalDup ? ' <span class="id-dup">(+后缀)</span>' : ''} (${f.genTier === 'famous' ? '名将' : '普将'})`);
        lines.push(f.portrait
            ? `<span class="id-label">立绘:</span> <span class="id-value">${f.portrait}</span> (已选择)`
            : `<span class="id-label">立绘:</span> 未选 → <span class="id-value">提交时从未占用立绘中随机</span>`);
        lines.push(`<span class="id-label">战术:</span> <span class="id-value">提交时按六计各一配齐攻防六槽（攻守互补）</span>`);
        lines.push(`<span class="id-label">战略技:</span> <span class="id-value">全随机（2026-08-03 起名将战略技由运行时随机池分配，不写入档案）</span>`);
    }
    if (f.eliteName) {
        lines.push(`<span class="id-label">精锐:</span> ${f.eliteName} T${f.eliteTier}`);
    }
    const dupWarnings = checkNameDuplicates(f.cityName, f.factionName, f.genName, f.eliteName);
    for (const w of dupWarnings) {
        lines.push(`<span class="id-dup">⚠ ${w}（仅提醒，不阻止提交）</span>`);
    }
    preview.innerHTML = lines.join('<br>');
}

async function handleQuickSubmit(): Promise<void> {
    const f = readQuickFields();

    // 硬校验：必填项与数据完整性（重名不在此列——只提醒不阻止）
    if (!f.factionName || !f.cityName) {
        showToast('势力名与据点名必填（可粘贴文字自动识别）', true);
        return;
    }
    if (isNaN(f.lat) || isNaN(f.lng)) {
        showToast('坐标必填，如 lat: 31.11, lng: 105.06', true);
        return;
    }
    // 🔴 [2026-09-18 主人定「据点只认建筑风格三级」] 一级 16 必选 + 二级 62 / 三级 3 至少选一个
    if (!f.wallStyle) {
        showToast('请选择建筑风格① 母体（16 套之一）', true);
        return;
    }
    if (!f.cityBranchKey) {
        showToast('请选择建筑风格② 二级文明（62）或 ③ 三级自建（3）中的一种', true);
        return;
    }
    // 🔴 [2026-11-07] 精锐不再需要「所属区」：番号写在该武将条目上（eliteName/eliteTier）

    const ids = computeIds(f.factionName, f.cityName, f.genName);
    if (!ids.factionId || !ids.cityId) {
        showToast('无法生成 ID，请检查名称', true);
        return;
    }

    // 🔴 [2026-09-11 主人定] 势力、武将重名要报错（阻止提交）
    const nameConflict = checkFactionGeneralNameConflict(f.factionName, f.genName);
    if (nameConflict) {
        showToast(`❌ ${nameConflict}，禁止提交`, true);
        return;
    }

    // 据点/精锐重名：只提醒，不阻止（预览区已实时列出全部重名）
    const dupWarnings = checkNameDuplicates(f.cityName, f.factionName, f.genName, f.eliteName);
    if (dupWarnings.length > 0) {
        showToast(`⚠ 重名提醒（继续提交）: ${dupWarnings[0]}${dupWarnings.length > 1 ? ` 等 ${dupWarnings.length} 条` : ''}`, true);
    }

    // 武将：立绘/武将技不选则随机，不留空
    let portrait = normalizePortraitPath(f.portrait);
    if (portrait && !portrait.toLowerCase().endsWith('.webp')) {
        showToast(`立绘路径必须是 .webp: ${portrait}`, true);
        return;
    }
    // 2026-08-03 主人定：名将战略技全随机（运行时随机池），不再写入档案 strategicSkillId
    const strategicSkillId = '';
    const randomNotes: string[] = [];
    type SixSlotKey = 'atkAdvantageSkillId' | 'atkBalanceSkillId' | 'atkDisadvantageSkillId'
        | 'defAdvantageSkillId' | 'defBalanceSkillId' | 'defDisadvantageSkillId';
    const sixSlots: Partial<Record<SixSlotKey, string>> = {};
    let aptitude = '';
    let tacticalSkillId = '';
    if (f.genName) {
        // 六计各一 + 攻守互补（勿六槽各自从两类池独立抽，否则会重复同一计）
        const picked = pickComplementarySixSlots();
        if ('error' in picked) {
            showToast(`随机六槽失败：${picked.error}`, true);
            return;
        }
        Object.assign(sixSlots, picked);
        tacticalSkillId = deriveTacticalSkillIdFromSix(sixSlots as SixSlotIds);
        randomNotes.push('攻防六槽已按六计各一配齐');
        aptitude = pickRandom(['create', 'leverage', 'reverse'] as const) ?? 'leverage';
        randomNotes.push(`三势=${aptitude}`);
        if (!portrait) {
            // 🔴 [2026-10-20 主人令「立绘一律留空，禁代建/代填/随机配图」] 不再随机补立绘
            randomNotes.push('立绘留空（按主人令）');
        }
    }

    const existingFaction = rows.find(r => r.id === ids.factionId);

    try {
        // Step 0: 45km proximity check（游戏规则约束，保持拦截）
        const proxRes = await fetch('/api/check-proximity', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                lat: f.lat, lng: f.lng,
                excludeCityId: existingFaction?.cityId || '',
            }),
        });
        const proxData = await proxRes.json();
        if (!proxData.ok && proxData.issues?.length > 0) {
            const nearest = proxData.issues[0];
            showToast(`距 "${nearest.name}" 仅 ${nearest.km.toFixed(1)}km (≤ 45km)，不允许添加`, true);
            return;
        }

        // Step 1: batch-import (skip if faction already exists)
        if (existingFaction) {
            showToast(`势力 "${f.factionName}" 已存在，跳过据点导入，补充武将/精锐…`);
        } else {
            const importRes = await fetch('/api/batch-import', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    entries: [{
                        factionId: ids.factionId,
                        factionName: f.factionName,
                        flagText: f.flagText,
                        cityId: ids.cityId,
                        cityName: f.cityName,
                        lat: f.lat, lng: f.lng,
                        region: f.cityBranchKey,
                        buildingStyle: f.cityBranchKey,   // 🔴 [2026-10-14] buildingStyle 只写 67 种之一
                    }]
                }),
            });
            const importData = await importRes.json();
            if (!importData.ok) {
                const errMsg = importData.results?.find((r: any) => !r.ok)?.error ?? '导入失败';
                showToast(`导入失败: ${errMsg}`, true);
                return;
            }
        }

        // Step 2: save general (if provided)
        if (f.genName) {
            const genRes = await fetch('/api/save-general', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    factionId: ids.factionId,
                    generalId: ids.generalId,
                    generalName: f.genName,
                    portrait,
                    tier: f.genTier,
                    era: (document.getElementById('bm-quick-era') as HTMLSelectElement)?.value || undefined,
                    tacticalSkillId,
                    strategicSkillId: strategicSkillId || undefined,
                    atkAdvantageSkillId: sixSlots.atkAdvantageSkillId,
                    atkBalanceSkillId: sixSlots.atkBalanceSkillId,
                    atkDisadvantageSkillId: sixSlots.atkDisadvantageSkillId,
                    defAdvantageSkillId: sixSlots.defAdvantageSkillId,
                    defBalanceSkillId: sixSlots.defBalanceSkillId,
                    defDisadvantageSkillId: sixSlots.defDisadvantageSkillId,
                    aptitude: aptitude || undefined,
                    // 🔴 [2026-11-07 主人令「远征军团名…没用的删除」] 精锐番号随武将：直接写进 FactionGenerals 条目，
                    //    不再走「精锐文件 + 所属区」那一套（/api/save-elite 已删）
                    eliteName: f.eliteName || undefined,
                    eliteTier: f.eliteName ? f.eliteTier : undefined,
                }),
            });
            const genData = await genRes.json();
            if (!genData.ok) {
                showToast(`武将保存失败: ${genData.error}`, true);
                return;
            }
            const portraitWarning = genData.results?.find((r: string) => r.includes('⚠'));
            if (portraitWarning) {
                showToast(portraitWarning, true);
            }
        }

        // 🔴 [2026-11-07 主人令「远征军团名…没用的删除」] 原 Step 3「save elite」（写各区域 ExpeditionLegions 文件）
        //    已整段删除：精锐番号上面随 /api/save-general 写进该武将条目（eliteName/eliteTier）。

        showToast(`✓ ${f.factionName} 添加成功 → ${ids.factionId}${randomNotes.length ? `（随机分配：${randomNotes.join('，')}）` : ''}`);
        await loadData();
        editingFactionId = ids.factionId;
        openEditPanel(ids.factionId);
    } catch (err: any) {
        showToast(`错误: ${err.message}`, true);
    }
}

function closePanel(): void {
    els.panel.style.display = 'none';
    editingFactionId = null;
    renderTable();
}

/** 删除整套势力数据：势力+据点+旗号+武将+技能+精锐+道路（走事务式 /api/batch-delete，全成才落盘） */
async function handleDeleteFaction(row: FactionRow): Promise<void> {
    const fid = row.id;
    const cid = row.cityId;
    // 🔴 [FIX 2026-10-24] 首府登记表常与史实冲突（金陵=东晋/南梁/南齐/南唐，长安=后秦/唐，开封=后周/宋，
    //   熊本=龙造寺/南朝…）。只有「首府城确实归本势力」时才连带删城；否则盲删会把别家的城一起删掉
    //   （例：删「龙造寺」会把南朝的熊本删了）。SC 条目由服务端 factionId 分支单独清。
    const ownedCapital = !!cid && !!entityData?.cities.some(c => c.id === cid && c.factionId === fid);
    const parts = [`势力「${row.name}」(${fid})`];
    if (ownedCapital) parts.push(`据点「${row.cityName ?? cid}」`);
    else if (cid) parts.push(`首府登记（${row.cityName ?? cid}，属别家，不删城，仅清登记）`);
    if (row.generalName) parts.push(`武将「${row.generalName}」`);
    if (row.eliteName) parts.push(`精锐「${row.eliteName}」`);
    parts.push('旗号、技能档案、关联道路等全部数据');
    if (!confirm(`确认删除以下全部数据？此操作不可撤销：\n\n${parts.join('\n')}`)) return;

    const targets: Array<{ factionId?: string; cityId?: string }> = [{ factionId: fid }];
    if (ownedCapital) targets.push({ cityId: cid! });
    try {
        const res = await fetch('/api/batch-delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ targets }),
        });
        const data = await res.json();
        if (!data.ok) {
            showToast(`删除失败: ${JSON.stringify(data.results ?? data.error)}`, true);
            return;
        }
        const files = (data.results ?? []).filter((r: any) => r.ok).map((r: any) => r.file).join(', ');
        showToast(`✅ 已删除「${row.name}」（${files || '无残留'}）`);
        closePanel();
        await loadData();
    } catch (err: any) {
        showToast(`删除失败: ${err.message}`, true);
    }
}

async function handleFormSubmit(e: Event): Promise<void> {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const fd = new FormData(form);
    const get = (k: string) => (fd.get(k) as string ?? '').trim();

    const factionName = get('factionName');
    const flagText = get('flagText');
    const cityName = get('cityName');
    const lat = parseFloat(get('lat'));
    const lng = parseFloat(get('lng'));

    // 🔴 [2026-09-18 主人定「据点只认建筑风格三级，文化区不做可选风格」]
    //    一级 16 → buildingStyle；二级 62 / 三级 3 → region（二/三层键，与 _citytest.html、据点编辑面板同口径）
    const wallStyle = get('wallStyle');
    const castleBranch = get('castleBranch');
    const customStyle = get('customStyle');
    const region = customStyle || castleBranch;
    // 🔴 [2026-11-07] 精锐番号随武将（eliteName/eliteTier 走 /api/save-general），不再有「精锐所属区」

    if (!factionName || !flagText || !cityName || isNaN(lat) || isNaN(lng)) {
        showToast('请填写完整的势力和据点信息', true);
        return;
    }
    if (!wallStyle) {
        showToast('请选择建筑风格① 母体（16 套之一）', true);
        return;
    }
    if (!region) {
        showToast('请选择建筑风格② 二级文明（62）或 ③ 三级自建（3）中的一种', true);
        return;
    }

    // Determine IDs: for new entities, auto-generate; for edits, use hidden fields
    let factionId = get('factionId');
    let cityId = get('cityId');
    let generalId = get('generalId');
    const oldGeneralId = get('oldGeneralId');
    const isNew = !factionId;

    if (isNew) {
        const ids = computeIds(factionName, cityName, get('generalName'));
        factionId = ids.factionId;
        cityId = ids.cityId;
        generalId = ids.generalId;
        if (!factionId || !cityId) {
            showToast('无法生成 ID，请检查名称是否包含汉字', true);
            return;
        }
    } else {
        // 换将：仅当武将名真的改了才按新名重算 generalId（{factionId}_拼音）。
        // 名字没变必须保持原 ID——历史手工 ID（leloi/agui/pugu_puguhuaien 等 9 条）不符合
        // 新规则，无条件重算会把普通保存（改坐标/换技能）当成换将，删旧档 + 断远征目标表。
        const gn = get('generalName');
        const oldGn = get('oldGeneralName');
        if (gn && gn !== oldGn) {
            generalId = makeUniqueId(`${factionId}_${toPinyinId(gn)}`, getAllExistingIds().generalIds);
        } else if (gn && oldGeneralId) {
            generalId = oldGeneralId; // 名字没变：无视隐藏字段可能被中途改写过的值，锁回原 ID
        }
    }

    // 武将/立绘字段先行校验：填了武将名但缺品阶时不落盘，避免半保存状态。
    const generalName = get('generalName');
    const portrait = normalizePortraitPath(get('portrait'));
    if (portrait && !portrait.toLowerCase().endsWith('.webp')) {
        showToast('立绘路径必须以 .webp 结尾！', true);
        return;
    }
    const tier = get('tier');
    const strategicSkillId = ''; // 2026-08-03 起名将战略技全随机，不写入档案
    const sixSlots = readSixSlotsFromForm(form);
    const existingRow = rows.find(r => r.id === factionId);
    const tacticalSkillId = deriveTacticalSkillIdFromSix(sixSlots, existingRow?.tacticalSkillId);
    if (generalName && !tier) {
        showToast(`武将「${generalName}」缺少品阶，请选择后再保存`, true);
        return;
    }
    // 🔴 [2026-09-11 主人定 / 2026-11-14 全库防重] 势力、武将重名要报错（阻止提交）；编辑自身时分别排除自身势力与自身武将 ID
    const nameConflict = checkFactionGeneralNameConflict(factionName, generalName, isNew ? undefined : factionId, isNew ? undefined : (oldGeneralId || generalId));
    if (nameConflict) {
        showToast(`❌ ${nameConflict}，禁止提交`, true);
        return;
    }
    const attackStyle = get('attackStyle');

    try {
        // Step 1: batch-import (faction + city + flag + startingCapital + region)
        const importRes = await fetch('/api/batch-import', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                entries: [{
                    factionId, factionName, flagText,
                    cityId, cityName, lat, lng,
                    region: region || undefined,
                    buildingStyle: region || undefined,   // 🔴 [2026-10-14] buildingStyle 只写 67 种之一
                    cityType: get('cityType') || 'small_city',
                    mirror: (form.querySelector('input[name="mirror"]') as HTMLInputElement | null)?.checked || undefined,
                }]
            }),
        });
        const importData = await importRes.json();
        if (!importData.ok) {
            const errMsg = importData.results?.find((r: any) => !r.ok)?.error ?? '导入失败';
            showToast(`导入失败: ${errMsg}`, true);
            return;
        }

        // Step 2: save general (if provided)
        if (generalName && tier) {
            if (!generalId) {
                const ids = computeIds(factionName, cityName, generalName);
                generalId = ids.generalId;
            }
            const genRes = await fetch('/api/save-general', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    factionId, generalId, generalName,
                    portrait,
                    tier,
                    era: get('era') || undefined,
                    tacticalSkillId,
                    strategicSkillId,
                    atkAdvantageSkillId: get('atkAdvantageSkillId') || undefined,
                    atkBalanceSkillId: get('atkBalanceSkillId') || undefined,
                    atkDisadvantageSkillId: get('atkDisadvantageSkillId') || undefined,
                    defAdvantageSkillId: get('defAdvantageSkillId') || undefined,
                    defBalanceSkillId: get('defBalanceSkillId') || undefined,
                    defDisadvantageSkillId: get('defDisadvantageSkillId') || undefined,
                    aptitude: get('aptitude') || undefined,
                    attackStyle,
                    oldGeneralId: oldGeneralId || undefined,
                    // 🔴 [2026-11-07 主人令「远征军团名…没用的删除」] 精锐番号随武将写进 FactionGenerals 条目
                    eliteName: get('eliteName') || undefined,
                    eliteTier: get('eliteName') ? (get('eliteTier') === '' ? undefined : parseInt(get('eliteTier'), 10)) : undefined,
                }),
            });
            const genData = await genRes.json();
            if (!genData.ok) {
                showToast(`武将保存失败: ${genData.error}`, true);
                return;
            }
        }

        // 🔴 [2026-11-07 主人令「远征军团名…没用的删除」] 原 Step 3「save elite」（写各区域 ExpeditionLegions 文件、
        //    还要先选「精锐所属区」）已整段删除：精锐番号上面随 /api/save-general 写进该武将条目。

        showToast(`✓ ${factionName} 保存成功 (${factionId})`);
        await loadData();
        editingFactionId = factionId;
        openEditPanel(factionId);
    } catch (err: any) {
        showToast(`错误: ${err.message}`, true);
    }
}

// ── Validation ──

/** 🔴 [2026-10-02 主人令「战场的武将没有立绘，校验不报错？这得修复」] 剧本人物立绘检查（并入「运行校验」）。
 *  剧本里每一场的攻方／守方武将（`attackerGeneralId` / `defenderGeneralId`）和剧本主角（`generalId`），逐个查：
 *   ① 武将表里没有这个人；② 立绘是空的；③ 立绘文件不存在（被挪走／改名／删了）；
 *   ④ 立绘内容去重映射指向的代表文件不存在；⑤ 同一张脸挂给了两位武将。
 *  全部报 error，只检查、不改任何立绘与路径。主人 2026-10-02：别报「与随机池里的图相同」这类警告，也不要统计行。 */
async function collectScriptPortraitIssues(): Promise<ValidationIssue[]> {
    const out: ValidationIssue[] = [];
    if (!entityData) return out;
    // 剧本人物：id → 出现的场次标题
    const people = new Map<string, Set<string>>();
    const add = (id: unknown, title: string) => { if (typeof id === 'string' && id) (people.get(id) ?? people.set(id, new Set()).get(id)!).add(title); };
    const walk = (o: unknown, title: string, depth = 0): void => {
        if (!o || typeof o !== 'object' || depth > 6) return;
        for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
            if (k === 'attackerGeneralId' || k === 'defenderGeneralId') add(v, title);
            else if (v && typeof v === 'object') walk(v, title, depth + 1);
        }
    };
    for (const ev of HISTORICAL_EVENT_SCRIPT as any[]) {
        const title = String(ev.title ?? '').replace(/^公元前\s*\d+\s*年\s*/, '');
        add(ev.generalId, title);
        walk(ev, title);
    }
    // 武将表：generalId → 条目；立绘路径 → 持有人
    const byGid = new Map<string, { fid: string; name: string; portrait: string }>();
    const ownerOfPath = new Map<string, string[]>();
    // 直接读游戏自己的武将表（一个势力可挂多位武将、写成数组；页面接口只给每势力一位，会漏人）
    for (const [fid, raw] of Object.entries(FACTION_GENERALS as Record<string, any>)) {
        for (const g of (Array.isArray(raw) ? raw : [raw])) {
            if (!g) continue;
            const pp = normalizePortraitPath(g.portrait ?? '');
            if (g.generalId) byGid.set(g.generalId, { fid, name: g.generalName, portrait: pp });
            if (pp) (ownerOfPath.get(pp) ?? ownerOfPath.set(pp, []).get(pp)!).push(`${g.generalName}（${fid}）`);
        }
    }
    const catalog = new Set((await loadPortraitCatalog()).map(normalizePortraitPath));
    const catalogLoaded = catalog.size > 0;
    // 内容相同的一组图（去重映射：副本 → 代表）
    const groupOf = new Map<string, string[]>();
    for (const [copy, rep] of Object.entries(PORTRAIT_CANONICAL_MAP)) {
        const c = normalizePortraitPath(copy), r = normalizePortraitPath(rep);
        const g = groupOf.get(r) ?? groupOf.get(c) ?? [r];
        if (!g.includes(r)) g.push(r);
        if (!g.includes(c)) g.push(c);
        groupOf.set(r, g); groupOf.set(c, g);
    }
    for (const [gid, titles] of [...people.entries()].sort()) {
        const where = `（剧本：${[...titles].slice(0, 3).join('、')}${titles.size > 3 ? '…' : ''}）`;
        const g = byGid.get(gid);
        if (!g) { out.push({ level: 'error', msg: `剧本人物 ${gid} ${where} 在武将表里没有这个人（没有立绘）` }); continue; }
        const who = `${g.name}（${gid} / ${g.fid}）${where}`;
        // 没有立绘 / 文件不存在：已由全库武将立绘检查（collectAllGeneralPortraitIssues）逐个报过，这里不再重复报
        if (!g.portrait) continue;
        if (catalogLoaded && !catalog.has(g.portrait)) continue;
        const grp = groupOf.get(g.portrait);
        if (grp) {
            for (const other of grp.filter(x => x !== g.portrait)) {
                if (catalogLoaded && !catalog.has(other)) { out.push({ level: 'error', factionId: g.fid, msg: `剧本人物 ${who} 的立绘在「内容去重映射」里指向不存在的文件：${other}` }); continue; }
                const owners = (ownerOfPath.get(other) ?? []).filter(n => !n.startsWith(`${g.name}（${g.fid}）`));
                if (owners.length) out.push({ level: 'error', factionId: g.fid, msg: `剧本人物 ${who} 的立绘与 ${owners.join('、')} 是同一张图：${g.portrait} ≡ ${other}` });
            }
        }
        const sameOwners = (ownerOfPath.get(g.portrait) ?? []).filter(n => !n.startsWith(`${g.name}（${g.fid}）`));
        if (sameOwners.length) out.push({ level: 'error', factionId: g.fid, msg: `剧本人物 ${who} 的立绘路径同时挂给了 ${sameOwners.join('、')}：${g.portrait}` });
    }
    return out;
}

/**
 * 🔴 [2026-10-20 主人令「把所有缺少立绘的武将都要报错，不然我无法知道哪些武将缺少立绘」]
 * 全库武将立绘检查（并入「运行校验」）：据点武将（FACTION_GENERALS，一个势力多位武将逐个查）
 * ＋ 战场人物（BATTLEFIELD_CHARACTERS，经典战里只出场一仗的人），逐个报 error：
 *   ① 没有立绘；② 立绘文件不存在（被挪走／改名／删了）。只检查、不改任何立绘与路径。
 */
async function collectAllGeneralPortraitIssues(): Promise<ValidationIssue[]> {
    const out: ValidationIssue[] = [];
    const catalog = new Set((await loadPortraitCatalog()).map(normalizePortraitPath));
    const catalogLoaded = catalog.size > 0;
    const seen = new Set<string>();
    // 🔴 [2026-11-09 主人令「报告武将错误的时候，要写上势力，不然 AI 不知道这个武将的立绘应该按什么势力，也就不知道什么文化」]
    //    写明：势力中文名（武将自己的 factionId，不是名单块的键）＋ 文化（据点文化）＋ 据点，立绘就放进该文化文件夹。
    const factionNameOf = (id: string): string => (FACTIONS as Array<{ id: string; name: string }>).find((f) => f.id === id)?.name ?? id;
    const check = (fid: string, gid: string, name: string, portrait: string, kind: string, cityId?: string): void => {
        if (!gid || seen.has(gid)) return;
        seen.add(gid);
        const culture = getGeneralCulture(gid) ?? '未知文化';
        const who = `${kind} ${name}（${gid}｜势力 ${factionNameOf(fid)}（${fid}）｜文化 ${culture}${cityId ? `｜据点 ${cityId}` : ''}）`;
        const pp = normalizePortraitPath(portrait ?? '');
        if (!pp.trim()) { out.push({ level: 'error', factionId: fid, msg: `${who} 没有立绘` }); return; }
        if (catalogLoaded && !catalog.has(pp)) out.push({ level: 'error', factionId: fid, msg: `${who} 立绘文件不存在：${pp}（被挪走／改名／删了？）` });
    };
    for (const [fid, raw] of Object.entries(FACTION_GENERALS as Record<string, any>)) {
        for (const g of (Array.isArray(raw) ? raw : [raw])) if (g) check(g.factionId ?? fid, g.generalId, g.generalName, g.portrait, '武将', g.cityId);
    }
    for (const c of Object.values(BATTLEFIELD_CHARACTERS)) check(c.factionId, c.generalId, c.generalName, c.portrait ?? '', '战场人物');
    return out;
}

/** 状态栏「缺立绘」：与上面报错同一口径（据点武将 ＋ 战场人物，同一 id 只算一次） */
function countMissingPortraits(): number {
    const seen = new Set<string>();
    let n = 0;
    const tally = (gid: string, portrait: string | undefined) => {
        if (!gid || seen.has(gid)) return;
        seen.add(gid);
        if (!(portrait ?? '').trim()) n++;
    };
    for (const e of Object.values(FACTION_GENERALS as any)) for (const g of (Array.isArray(e) ? e : [e]) as any[]) if (g) tally(g.generalId, g.portrait);
    for (const c of Object.values(BATTLEFIELD_CHARACTERS)) tally(c.generalId, c.portrait);
    return n;
}

/** 该势力里任一武将缺立绘（「缺立绘」筛选用：一个势力多位武将，不能只看第一位） */
function factionHasMissingPortrait(fid: string): boolean {
    const raw = (FACTION_GENERALS as Record<string, any>)[fid];
    if (!raw) return false;
    return (Array.isArray(raw) ? raw : [raw]).some((g: any) => g && !(g.portrait ?? '').trim());
}

/** 四时代年段（全局定义，2026-10-25 主人令） */
const ERA_BANDS_TEXT = '古典＝起始–476｜封建＝476–1050｜城堡＝1050–1500｜帝国＝1500–1900';

/** 该势力在 FACTION_ERA 里登记了吗（panshu 叛军＝特殊势力，不挂时代） */
function factionHasEra(factionId: string): boolean {
    if (factionId === 'panshu') return true;   // 豁免
    const segs = (FACTION_ERA as Record<string, readonly { from: number }[] | undefined>)[factionId];
    return !!segs && segs.length > 0;
}

/**
 * 🔴 [2026-10-25 主人令「应该给游戏中每一个势力挂一个时代」「包括以后要新增的势力，也要有」]
 * 每个正规势力必须在 FACTION_ERA 登记时代；段起点必须递增。panshu（叛军）是特殊势力，豁免。
 */
function collectFactionEraIssues(): ValidationIssue[] {
    const out: ValidationIssue[] = [];
    for (const f of FACTIONS as Array<{ id: string; name: string }>) {
        if (f.id === 'panshu') continue;
        const segs = (FACTION_ERA as Record<string, readonly { from: number; era: string }[] | undefined>)[f.id];
        if (!segs || segs.length === 0) {
            out.push({ level: 'error', factionId: f.id, msg: `势力「${f.name}」（${f.id}）没有挂时代：请在 src/data/FactionEra.ts 登记（${ERA_BANDS_TEXT}）` });
            continue;
        }
        for (let i = 1; i < segs.length; i++) {
            if (!(segs[i].from > segs[i - 1].from)) {
                out.push({ level: 'error', factionId: f.id, msg: `势力「${f.name}」的时代段起点未递增：${segs.map((s) => s.from).join(' → ')}` });
                break;
            }
        }
    }
    return out;
}

async function runValidation(): Promise<void> {
    try {
        const res = await fetch('/api/validate-entities');
        const data = await res.json();
        // 服务端每个势力只查第一位武将的立绘（会漏同势力其余武将）⇒ 这两类改由下面的全库检查统一报，去掉服务端的，免得重复
        issues = (data.issues ?? []).filter((i: ValidationIssue) => !/武将 ".*" 立绘(路径为空|不存在)/.test(i.msg));
        // 🔴 [2026-10-25 主人令「应该给游戏中每一个势力挂一个时代」「包括以后要新增的势力，也要有」]
        issues = [...issues, ...collectFactionEraIssues()];
        // 全库武将缺立绘 / 立绘文件丢失（据点武将 ＋ 战场人物，逐个报错）
        try { issues = [...issues, ...(await collectAllGeneralPortraitIssues())]; } catch (e: any) { issues.push({ level: 'warn', msg: `全库武将立绘检查没跑成：${e?.message ?? e}` }); }
        // 剧本人物立绘（战场武将没有立绘、文件丢了、同一张脸挂两个人……）并入同一份校验结果
        try { issues = [...issues, ...(await collectScriptPortraitIssues())]; } catch (e: any) { issues.push({ level: 'warn', msg: `剧本人物立绘检查没跑成：${e?.message ?? e}` }); }
        
        const errorsOrWarns = issues.filter(i => i.level === 'error' || i.level === 'warn');
        if (errorsOrWarns.length > 0) {
            els.validationTitle.textContent = '校验结果';
            renderValidation();
            els.validation.style.display = 'block';
            showToast(`校验发现 ${errorsOrWarns.length} 处问题`, true);
        } else {
            els.validation.style.display = 'none';
            showToast('✓ 校验通过，未发现任何错误');
        }
        applyFilter();
        renderTable();
        updateStats();
    } catch (err: any) {
        showToast(`校验失败: ${err.message}`, true);
    }
}

async function runSkillCoverageCheck(): Promise<void> {
    try {
        const res = await fetch('/api/check-skill-coverage');
        const report = await res.json() as SkillCoverageReport;
        if (!res.ok || report.error) {
            throw new Error(report.error ?? `HTTP ${res.status}`);
        }

        issues = [
            ...report.unusedTactical.map(s => ({
                level: 'error',
                msg: `战术技 "${s.displayName}"(${s.id}) 未被任何武将的攻防六槽使用`,
            })),
            ...report.unusedStrategic.map(s => ({
                level: 'error',
                msg: `战略技 "${s.displayName}"(${s.id}) 无任何武将佩戴`,
            })),
            {
                level: 'info',
                msg: `技能覆盖：战术 ${report.tactical.used}/${report.tactical.total}，战略 ${report.strategic.used}/${report.strategic.total}`,
            },
            {
                level: 'info',
                msg: '排除：特殊持有技 str_11、关隘/文化中心系统技、不在册战术技（随机池）、已封存战略技（str_05/17/18/25/26/27）',
            },
        ];

        els.validationTitle.textContent = '武将技能覆盖检查';
        renderValidation();
        els.validation.style.display = 'block';
        applyFilter();
        renderTable();
        updateStats();

        const missing = report.unusedTactical.length + report.unusedStrategic.length;
        showToast(
            missing === 0
                ? `✓ 所有武将技能均有人使用（战术 ${report.tactical.total}，战略 ${report.strategic.total}）`
                : `技能覆盖失败：${missing} 个技能无人使用`,
            missing > 0,
        );
    } catch (err: any) {
        showToast(`技能覆盖检查失败: ${err.message}`, true);
    }
}

/** 名称审计（2026-08-03 主人定，2026-09-11 主人修订）：精锐番号字数按 EliteNameRules（2026-11-07：史源名不限、自拟 4–8 字）、旗号 1–2 字、武将/势力/据点 ≤9 字，均全局不重名。
 *  武将名分层标准：①本名/本名+序数（阿方索六世、腓特烈二世）——本身就是大众熟知叫法，用之；
 *  ②通用历史符号型称呼（成吉思汗、熙德、黑太子、巴巴罗萨）——大众比本名更熟且称呼已成通用名，用之；
 *  ③纯描述性绰号/封号（勇敢者、沉默者、救主、左贤王）——不像名字看不出是谁，必须用本名。 */
function runNameAudit(): void {
    if (!entityData) { showToast('数据未加载，请先刷新', true); return; }
    const ed = entityData; // 收窄引用（闭包内 entityData 不被 null 检查收窄）
    const problems: ValidationIssue[] = [];
    const over9 = (s: string) => s.length > 9;  // 武将/势力/据点 ≤9 字
    const facNameOf = (fid: string) => ed.factions.find(f => f.id === fid)?.name ?? fid;

    // 武将名（2026-11-14 扩至全库武将＋战场人物；🔴 2026-11-23 主人令改口径「音译名取通行简称、最长 9 字」，带中点译名不再豁免）
    const allPeople = collectAllKnownPeople();
    const seenGids = new Map<string, string>();
    const genByNormName = new Map<string, { name: string; gid: string; fid: string; label: string }>();
    for (const p of allPeople) {
        const n = p.generalName;
        const fid = p.factionId;
        const desc = `${p.sourceLabel}"${n}"(${p.generalId}) @ ${fid}（${facNameOf(fid)}）`;
        if (seenGids.has(p.generalId)) {
            problems.push({ level: 'error', msg: `人物 ID 重复: "${p.generalId}" @ ${desc} 与 ${seenGids.get(p.generalId)}` });
        } else {
            seenGids.set(p.generalId, desc);
        }
        if (!n) continue;
        if (over9(n)) {
            problems.push({ level: 'error', msg: `武将名超9字: "${n}"(${n.length}字) @ ${fid}（${facNameOf(fid)}）` });
        }
        const norm = normalizePersonNameForDup(n);
        if (!norm) continue;
        const prev = genByNormName.get(norm);
        if (prev && prev.gid !== p.generalId) {
            problems.push({ level: 'error', msg: `武将名重复: ${desc} 与 ${prev.label}"${prev.name}"(${prev.gid}) @ ${prev.fid}（${facNameOf(prev.fid)}）` });
        } else {
            genByNormName.set(norm, { name: n, gid: p.generalId, fid, label: p.sourceLabel });
        }
    }
    for (const p of allPeople) {
        const norm = normalizePersonNameForDup(p.generalName);
        const stripped = norm.replace(/(首领|主将|守将|统帅|头目)$/, '');
        if (stripped === norm || stripped.length < 2) continue;
        const hit = genByNormName.get(stripped);
        if (hit && hit.gid !== p.generalId) {
            problems.push({ level: 'error', msg: `泛指与实名重复: ${p.sourceLabel}"${p.generalName}"(${p.generalId}@${p.factionId}) 与 ${hit.label}"${hit.name}"(${hit.gid}@${hit.fid})` });
        }
    }

    // 精锐番号
    for (const [fid, e] of Object.entries(ed.elites)) {
        const n = e.name;
        if (!n) continue;
        // 2026-11-07 主人令：史源名不限字数，自拟名 4–8 字（规则与判定都在 EliteNameRules）
        const badEliteName = eliteNameViolation(n);
        if (badEliteName) problems.push({ level: 'error', msg: `${badEliteName} @ ${fid}（${facNameOf(fid)}）` });
        // 🔴 [2026-11-07 主人令「精锐名可重复…除了 T0，两个武将可以用一个精锐」] 不再查番号重名；
        //    同一个番号带几个人由档位定（T0 1 人／T1 2／T2 4／T3 8／T4 8），人数超限由精锐审计报，不在这里拦。
    }

    // 势力名
    const facByName = new Map<string, string>();
    for (const f of ed.factions) {
        if (over9(f.name)) problems.push({ level: 'error', msg: `势力名超9字: "${f.name}"(${f.name.length}字) @ ${f.id}` });
        if (facByName.has(f.name)) problems.push({ level: 'error', msg: `势力名重复: "${f.name}" @ ${f.id} 与 ${facByName.get(f.name)}` });
        else facByName.set(f.name, f.id);
    }

    // 旗号（1–2 字；2026-10-18 收紧）
    for (const [fid, flag] of Object.entries(ed.flags ?? {})) {
        const n = String(flag ?? '');
        if (!n) continue;
        if ([...n].length > 2) problems.push({ level: 'error', msg: `旗号超2字: "${n}"(${[...n].length}字) @ ${fid}（${facNameOf(fid)}）` });
    }

    // 据点名
    const cityByName = new Map<string, string>();
    for (const c of ed.cities) {
        if (over9(c.name)) problems.push({ level: 'error', msg: `据点名超9字: "${c.name}"(${c.name.length}字) @ ${c.id}` });
        if (cityByName.has(c.name)) problems.push({ level: 'error', msg: `据点名重复: "${c.name}" @ ${c.id} 与 ${cityByName.get(c.name)}` });
        else cityByName.set(c.name, c.id);
    }

    const errs = problems.filter(p => p.level === 'error').length;
    problems.push({
        level: errs === 0 ? 'info' : 'warn',
        msg: `名称审计：人物 ${allPeople.length} · 精锐 ${Object.keys(ed.elites).length} · 势力 ${ed.factions.length} · 据点 ${ed.cities.length}；旗号 1–2 字、全局不重名${errs === 0 ? '，全部合规 ✓' : `，${errs} 处违规`}`,
    });

    issues = problems;
    els.validationTitle.textContent = '名称审计（精锐自拟 4–8/史源不限 · 旗号1–2 · 武将/势力/据点≤9 · 不重名）';
    renderValidation();
    els.validation.style.display = 'block';
    applyFilter();
    renderTable();
    updateStats();
    showToast(
        errs === 0 ? '✓ 全部名称合规（精锐自拟 4–8 字、史源名不限；旗号 1–2 字；武将/势力/据点 ≤9 字；无重名）' : `名称违规：${errs} 处（超字数/重名）`,
        errs > 0,
    );
}

function renderValidation(): void {
    const errors = issues.filter(i => i.level === 'error');
    const warns = issues.filter(i => i.level === 'warn');
    const infos = issues.filter(i => i.level === 'info');

    const isOrphanFaction = (i: typeof issues[0]) => i.msg.includes('不在 factions.ts');
    const isMissingSC = (i: typeof issues[0]) => i.msg.includes('缺 StartingCapitals');
    const findCityByFactionId = (fid: string) => entityData?.cities.find(c => c.factionId === fid);

    const issueHtml = (i: typeof issues[0], icon: string) => {
        // 🔴 [FIX 2026-10-24 程序问题] 情报行不靠消息里的括号猜势力 id —— 会从「平陇(city_pinglong)」里
        //    猜出 city_pinglong 当成势力 id，点「点击编辑」打开一个不存在的势力。情报只认服务端明确给的 factionId。
        const fid = i.factionId
            ?? (i.level === 'info' ? null : i.msg.match(/\((\w+)\)/)?.[1])
            ?? null;
        if (fid && isOrphanFaction(i)) {
            return `<div class="issue issue-${i.level}">${icon} ${i.msg} `
                + `<button class="bm-btn bm-btn-warn" data-orphan-fid="${fid}" style="margin-left:6px;padding:2px 8px;font-size:11px">🔧 一键清扫</button>`
                + `</div>`;
        }
        if (fid && isMissingSC(i)) {
            const city = findCityByFactionId(fid);
            if (city) {
                return `<div class="issue issue-${i.level}">${icon} ${i.msg} `
                    + `<button class="bm-btn bm-btn-primary" data-repair-fid="${fid}" data-repair-cid="${city.id}" style="margin-left:6px;padding:2px 8px;font-size:11px">🔧 用现有据点 "${city.name}" 补 SC</button>`
                    + `</div>`;
            }
        }
        if (fid) {
            return `<div class="issue issue-${i.level}" data-fid="${fid}" style="cursor:pointer">${icon} ${i.msg} → 点击编辑</div>`;
        }
        return `<div class="issue issue-${i.level}">${icon} ${i.msg}</div>`;
    };

    els.validationList.innerHTML = [
        `<div style="margin-bottom:6px;color:#a89f8f">错误 ${errors.length} | 警告 ${warns.length} | 信息 ${infos.length}</div>`,
        ...errors.map(i => issueHtml(i, '✗')),
        ...warns.map(i => issueHtml(i, '⚠')),
        ...infos.slice(0, 50).map(i => issueHtml(i, 'ℹ')),
        infos.length > 50 ? `<div class="issue issue-info">… 还有 ${infos.length - 50} 条信息</div>` : '',
    ].join('');

    els.validationList.querySelectorAll('[data-fid]').forEach(el => {
        el.addEventListener('click', () => {
            const fid = (el as HTMLElement).dataset.fid!;
            editingFactionId = fid;
            openEditPanel(fid);
        });
    });

    els.validationList.querySelectorAll('[data-repair-fid]').forEach(el => {
        el.addEventListener('click', async (ev) => {
            ev.stopPropagation();
            const fid = (el as HTMLElement).dataset.repairFid!;
            const cid = (el as HTMLElement).dataset.repairCid!;
            try {
                const res = await fetch('/api/repair-missing-sc', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ factionId: fid, cityId: cid }),
                });
                const data = await res.json();
                if (!data.ok) {
                    showToast(`修复失败: ${data.error ?? '未知错误'}`, true);
                    return;
                }
                showToast(`✅ 已补 SC: ${fid} → ${cid}`);
                await loadData();
                runValidation();
            } catch (err: any) {
                showToast(`修复失败: ${err.message}`, true);
            }
        });
    });

    els.validationList.querySelectorAll('[data-orphan-fid]').forEach(el => {
        el.addEventListener('click', async (ev) => {
            ev.stopPropagation();
            const fid = (el as HTMLElement).dataset.orphanFid!;
            const cityId = entityData?.capitals?.[fid];
            const city = cityId ? entityData?.cities.find(c => c.id === cityId) : undefined;
            // 🔴 [FIX 2026-10-24] 同 handleDeleteFaction：只有「该城确实归这个（已不存在的）势力」才连带删城，
            //   否则首府登记表里写的是别家的城（金陵/长安/开封/熊本…），盲删会毁别家据点。
            const cityOwnedByOrphan = !!cityId && !!city && city.factionId === fid;
            const targets: Array<{ factionId?: string; cityId?: string }> = [{ factionId: fid }];
            if (cityOwnedByOrphan) targets.push({ cityId });
            const cityHint = cityOwnedByOrphan
                ? `\n以及关联据点 "${city!.name}" (${cityId})`
                : cityId ? `\n以及首府登记 "${city?.name ?? cityId}" (${cityId})（属别家，不删城，仅清 SC 引用）` : '';
            const filesTip = `StartingCapitals / CityAssetManager / SandboxDisplayNames / FactionGenerals / general-skills/profiles / 势力色 / 军团编制 / 立绘池 / 旗号图案 / 武将时代·文化·生卒·经典战 / 战场人物 / 14 区精锐${cityOwnedByOrphan ? ' / cities_v2 / VectorRoadData' : ''}`;
            if (!confirm(`确认清扫孤儿势力 "${fid}"${cityHint}？\n将从 ${filesTip} 中删除所有残留。`)) return;
            try {
                const res = await fetch('/api/batch-delete', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ targets }),
                });
                const data = await res.json();
                if (!data.ok) {
                    showToast(`清扫失败: ${JSON.stringify(data.results ?? data.error)}`, true);
                    return;
                }
                const files = (data.results ?? []).filter((r: any) => r.ok).map((r: any) => r.file).join(', ');
                showToast(`✅ 已清扫 ${fid}${cityOwnedByOrphan ? ` + ${cityId}` : ''}（${files || '无残留'}）`);
                await loadData();
                runValidation();
            } catch (err: any) {
                showToast(`清扫失败: ${err.message}`, true);
            }
        });
    });
}

// ── Toast ──

/**
 * 🔴 [2026-10-16 主人令「错误提示显示太短，还没看完就不显示了，请长一点」]
 *  · 错误（isError）：**不自动消失，点一下才关**（长报错能看完、能选中复制）；
 *  · 普通提示：按字数给时间（3.5 秒起、每字 120ms、封顶 12 秒）。
 */
let bmToastTimer: number | undefined;
let bmToastClickBound = false;
function showToast(msg: string, isError = false): void {
    window.clearTimeout(bmToastTimer);
    els.toast.textContent = msg;
    els.toast.className = isError ? 'bm-toast is-error' : 'bm-toast';
    els.toast.title = isError ? '点一下关闭' : '';
    if (!bmToastClickBound) {
        bmToastClickBound = true;
        els.toast.addEventListener('click', () => {
            window.clearTimeout(bmToastTimer);
            els.toast.textContent = '';
            els.toast.className = 'bm-toast';
            els.toast.title = '';
        });
    }
    if (isError) { bmToastTimer = undefined; return; }   // 错误常驻，等主人点
    bmToastTimer = window.setTimeout(() => { els.toast.textContent = ''; },
        Math.min(12000, Math.max(3500, msg.length * 120)));
}

// ── Export 名册 (Markdown) ──

/** 把战术/战略技 id 解析成「格 显示名」纯文本，如「③ 侵掠如火」 */
function skillLabelPlain(id?: string): string {
    if (!id || !entityData) return id ?? '';
    const tac = entityData.tacticalSkills.find(s => s.id === id);
    if (tac) return `${tac.grid} ${tac.displayName}`;
    const str = entityData.strategicSkills.find(s => s.id === id);
    if (str) return `${str.grid} ${str.displayName}`;
    return id;
}

/** Markdown 表格单元格转义：竖线、换行 */
function mdCell(v: string | number | null | undefined): string {
    if (v == null || v === '') return '—';
    return String(v).replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

function exportCatalog(): void {
    if (!filteredRows.length) { showToast('暂无数据可导出', true); return; }

    const now = new Date();
    const pad2 = (n: number) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
    const stampFull = `${stamp} ${pad2(now.getHours())}:${pad2(now.getMinutes())}`;

    const exportRows = filteredRows.slice();
    const totalAll = rows.length;
    const complete = exportRows.filter(r => r.completeness === 100).length;
    const noGen = exportRows.filter(r => !r.generalId).length;
    const noElite = exportRows.filter(r => !r.eliteName).length;
    const sortLabel = COLUMNS.find(c => c.key === sortCol)?.label ?? sortCol;
    const sortInfo = `${sortLabel} ${sortAsc ? '升序' : '降序'}`;
    const filteredNote = exportRows.length < totalAll
        ? `｜ 已筛选 ${exportRows.length} / ${totalAll}`
        : '';

    const tierCn = (t?: string) => t === 'famous' ? '名将' : t === 'ordinary' ? '普将' : '';
    const header = '| 势力 | 据点 | 坐标(lat, lng) | 旗号 | 武将 | 品阶 | 时代 | 战术技 | 战略技 | 精锐 | 级别 | 完整度 |';
    const divider = '|---|---|---|---|---|---|---|---|---|---|---|---|';

    const lines: string[] = [
        '# MAPWAR 实体名册',
        '',
        `> 导出时间：${stampFull}　`,
        `> 共 ${exportRows.length} 势力 ｜ 完整 ${complete} ｜ 缺武将 ${noGen} ｜ 缺精锐 ${noElite}${filteredNote}`,
        `> 排序：${sortInfo}（与当前表格一致）`,
        '',
        header,
        divider,
    ];

    for (const r of exportRows) {
        const coord = (r.lat != null && r.lng != null) ? `${r.lat.toFixed(2)}, ${r.lng.toFixed(2)}` : '';
        lines.push('| ' + [
            mdCell(r.name),
            mdCell(r.cityName),
            mdCell(coord),
            mdCell(r.flagText),
            mdCell(r.generalName),
            mdCell(tierCn(r.tier)),
            mdCell(r.eraLabel),
            mdCell(skillLabelPlain(r.tacticalSkillId)),
            mdCell(skillLabelPlain(r.strategicSkillId)),
            mdCell(r.eliteName),
            mdCell(r.eliteTier != null ? `T${r.eliteTier}` : ''),
            mdCell(`${r.completeness}%`),
        ].join(' | ') + ' |');
    }
    lines.push('');

    const md = lines.join('\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MAPWAR名册_${stamp}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`✓ 已导出 ${exportRows.length} 势力 → MAPWAR名册_${stamp}.md`);
}

// ═══════════════════════════════════════════════════════════════════
// 🏙️ 据点编辑视图（2026-09-11 主人需求）
//   全部据点列出 → 点一行 → 右侧编辑据点属性
//   属性：据点名 / ID / 等级 / 文化区 / **建筑风格(下拉)** / 势力 / 兵力 / 纬度 / 经度 / 层级 / 镜像立绘 / 备注
//   保存走 /api/save-city：**只改传入字段**，note / buildingStyle / tier 等其余字段一个不丢；
//   改坐标会先过 45km 邻近检查（§2.1.1 铁律），不通过则整条不写盘。
// ═══════════════════════════════════════════════════════════════════

/** 建筑风格：**与游戏侧一一对应**（cities_v2.BuildingStyle 16 套 + TerritorySystem 显式支持的 YURT 毡帐）。 */
const BUILDING_STYLES: Array<[string, string]> = [
    ['ASIA', '东亚'], ['WEST', '西欧'], ['EAST', '东南欧'], ['SLAV', '东北欧'],
    ['MEDI', '地中海'], ['ORIE', '中东'], ['CEAS', '中亚'], ['INDI', '印度'],
    ['PURU', '普鲁'], ['SEAS', '东南亚'], ['MESO', '中美'], ['ANDE', '安第斯'],
    ['AFRI', '非洲'], ['PERSIAN', '波斯'], ['GREEK', '希腊'], ['THRACIAN', '色雷斯'],
    ['YURT', '草原毡帐营地（TerritorySystem 显式支持，城堡=MONG_CASTLE_AGE3）'],
];

const CITY_TYPES: Array<[string, string]> = [
    ['big_city', '大城 big_city'], ['medium_city', '中城 medium_city'], ['small_city', '小城 small_city'],
    ['pass', '险要 pass'], ['stockade', '城寨 stockade'],
];

// 视图与筛选记忆：保存会改写 cities_v2.ts → Vite 整页热重载，记忆后回到原位（2026-09-11）
let viewMode: 'entities' | 'cities' = localStorage.getItem('bm-view') === 'cities' ? 'cities' : 'entities';
let citySearch = localStorage.getItem('bm-city-search') ?? '';
let cityTypeFilter = localStorage.getItem('bm-city-type') ?? 'all';
let cityStyleFilter = localStorage.getItem('bm-city-style') ?? 'all';
let selectedCityId: string | null = localStorage.getItem('bm-city-selected') || null;

function cityList(): EntityData['cities'] {
    return entityData?.cities ?? [];
}

function setView(mode: 'entities' | 'cities'): void {
    viewMode = mode;
    localStorage.setItem('bm-view', mode);
    const isCities = mode === 'cities';
    els.toolbarEntities.style.display = isCities ? 'none' : '';
    els.bodyEntities.style.display = isCities ? 'none' : '';
    els.toolbarCities.style.display = isCities ? '' : 'none';
    els.bodyCities.style.display = isCities ? '' : 'none';
    els.viewEntities.className = 'bm-btn' + (isCities ? '' : ' bm-btn-primary');
    els.viewCities.className = 'bm-btn' + (isCities ? ' bm-btn-primary' : '');
    if (isCities) {
        els.cityStyle.innerHTML = '<option value="all">全部建筑风格 (16母体全量)</option>'
            + BASE16_STYLES.map(s => `<option value="${s.key}">${s.emoji} ${s.name} (${s.key})</option>`).join('')
            + '<option value="__none__">（未设建筑风格）</option>';
        els.citySearch.value = citySearch;
        els.cityType.value = cityTypeFilter;
        els.cityStyle.value = cityStyleFilter;
        renderCityTable();
        // 热重载后自动回到上次编辑的那座据点
        if (selectedCityId && cityList().some(c => c.id === selectedCityId)) openCityPanel(selectedCityId);
    }
}

function filterCities(): Array<EntityData['cities'][number] & { hierarchy: CityBase16Resolution }> {
    const q = citySearch.toLowerCase();
    const factionNameMap = new Map((entityData?.factions ?? []).map(f => [f.id, f.name]));
    const all = cityList().map(c => ({
        ...c,
        hierarchy: resolveCityHierarchy(c),
    }));
    return all.filter(c => {
        if (cityTypeFilter !== 'all' && c.type !== cityTypeFilter) return false;
        if (cityStyleFilter === '__none__') {
            if (c.buildingStyle) return false;
        } else if (cityStyleFilter !== 'all') {
            // 🔴 核心：按 16 母体筛选！选 ASIA 涵盖所有东亚细分分支
            if (c.hierarchy.base16 !== cityStyleFilter) return false;
        }
        if (!q) return true;
        const fName = factionNameMap.get(c.factionId) ?? '';
        const flag = entityData?.flags?.[c.factionId] ?? '';
        const genName = entityData?.generals?.[c.factionId]?.generalName ?? '';
        const eliteName = entityData?.elites?.[c.factionId]?.name ?? '';
        // 🔴 [2026-10-25 主人报「搜不到洪承畴」] 据点搜索要覆盖**挂在这座据点上的武将**
        //   （原来只搜「据点原主势力的第一位武将」，洪承畴这类非首位武将怎么搜都搜不出）
        const cityGenHay = (generalsAtCityMap.get(c.id) ?? []).map(g => `${g.name} ${g.id}`).join(' ');
        return `${c.name} ${c.id} ${c.factionId} ${fName} ${flag} ${genName} ${cityGenHay} ${eliteName} ${c.region ?? ''} ${c.buildingStyle ?? ''} ${c.hierarchy.base16} ${c.hierarchy.base16Name} ${c.hierarchy.branchKey ?? ''} ${c.hierarchy.branchName ?? ''} ${c.note ?? ''}`
            .toLowerCase().includes(q);
    });
}

function renderCityTable(): void {
    const list = filterCities();
    const typeCn = new Map(CITY_TYPES);
    const factionNameMap = new Map((entityData?.factions ?? []).map(f => [f.id, f.name]));
    const tbody = list.map(c => {
        const sel = c.id === selectedCityId ? ' class="selected"' : '';
        const note = (c.note ?? '').slice(0, 24);
        const h = c.hierarchy;
        const fName = factionNameMap.get(c.factionId);
        // 🔴 [2026-09-18 主人定] 这一列改显示「**游戏实际采用的建筑风格**」（走游戏唯一解析源），
        //    不再显示 region 原值 —— region 被两种语义混用过（二/三层键 与 文化区名），
        //    直接展示会让人误以为据点该选"文化区"。据点只认建筑风格三级，文化区不做可选风格。
        const gameStyle = resolveCityDeBuildingStyle(c.id, c.type, c.region, c.lat, c.lng, c.buildingStyle);
        const branchHtml = h.branchName
            ? `<span style="color:#f5e6c8;font-weight:600">${h.branchName}</span> <span class="cell-region" style="font-size:10px;color:#8fa3bb">(${h.branchKey})</span>`
            : '<span style="color:#64748b">—</span>';
        // 🔴 [2026-10-25 主人报「搜不到洪承畴」] 据点表加「武将」列：显示**挂在这座据点上的武将**
        //   （据点只和武将有关系，与据点原主势力无关；宁远城＝洪承畴、袁崇焕）
        const cityGens = generalsAtCityMap.get(c.id) ?? [];
        const cityGenTip = cityGens.map(g => `${g.name}（${g.id}）`).join('、');
        const cityGenCell = cityGens.length
            ? `<span class="cell-ok" title="${cityGenTip}">${cityGens.slice(0, 3).map(g => g.name).join('、')}</span>`
                + (cityGens.length > 3 ? `<span class="bm-gen-more" title="${cityGenTip}"> +${cityGens.length - 3}</span>` : '')
            : '<span class="cell-miss">✗</span>';
        return `<tr${sel} data-cid="${c.id}">
            <td><b>${c.name}</b></td>
            <td class="cell-id">${c.id}</td>
            <td>${typeCn.get(c.type) ?? c.type}</td>
            <td class="cell-region" style="font-weight:700;color:#f5d78e">${h.base16Emoji} ${h.base16Name} (${h.base16})</td>
            <td>${branchHtml}</td>
            <td class="cell-region">${gameStyle ? `<span style="color:#8fd6a0;font-weight:600">${gameStyle}</span>` : '<span class="cell-miss">✗</span>'}</td>
            <td>${fName ? `${fName} <span class="cell-region">(${c.factionId})</span>` : c.factionId}</td>
            <td class="cell-general">${cityGenCell}</td>
            <td>${c.troops ?? ''}</td>
            <td class="cell-region">${c.lat?.toFixed(2)}, ${c.lng?.toFixed(2)}</td>
            <td class="cell-region" title="${(c.note ?? '').replace(/"/g, '&quot;')}">${note}</td>
        </tr>`;
    }).join('');

    els.cityTableWrap.innerHTML = `<table class="bm-table"><thead><tr>
        <th>据点</th><th>ID</th><th>等级</th><th>16母体风格</th><th>细分文明/定制 (62+3)</th><th>游戏实际采用建筑风格</th>
        <th>势力</th><th>武将</th><th>兵力</th><th>坐标</th><th>备注</th>
    </tr></thead><tbody>${tbody}</tbody></table>`;

    els.cityTableWrap.querySelectorAll('tr[data-cid]').forEach(tr => {
        tr.addEventListener('click', () => {
            selectedCityId = (tr as HTMLElement).dataset.cid!;
            localStorage.setItem('bm-city-selected', selectedCityId);
            openCityPanel(selectedCityId);
            renderCityTable();
        });
    });

    const baseCounts: Record<string, number> = {};
    for (const c of cityList()) {
        const h = resolveCityHierarchy(c);
        baseCounts[h.base16] = (baseCounts[h.base16] || 0) + 1;
    }
    const summary16 = BASE16_STYLES.map(s => `${s.name}: ${baseCounts[s.key] || 0}`).join(' · ');
    els.cityStats.innerHTML = `<span style="color:#f5d78e">共 ${cityList().length} 座据点（当前显示 ${list.length} 座）</span><span style="margin-left:12px;color:#a89f8f;font-size:11px">16母体覆盖：${summary16}</span>`;
}

function openCityPanel(cityId: string): void {
    const c = cityList().find(x => x.id === cityId);
    if (!c) return;
    const factions = entityData?.factions ?? [];
    // 🔴 [2026-10-14 主人令「据点编辑中设计哪种建筑风格，就是哪种……只能在这67种中选择，显示，和其他一切无关，
    //    一级只是一种城墙样式的备注而已」] 只留一个 67 选 1，存盘只写 buildingStyle；一级只按所选风格显示为备注。
    const curStyle = resolveCityHierarchy(c).branchKey ?? '';
    const wallNoteOf = (k: string): string => {
        const b = ALL_BRANCHES_MAP[k];
        const m = b ? BASE16_STYLES.find(s => s.key === b.deStyle) : undefined;
        return m ? `${m.emoji} ${m.name} (${m.key})` : '（未选建筑风格）';
    };

    els.cityPanel.style.display = '';
    els.cityPanelContent.innerHTML = `
      <form class="bm-form" id="bm-city-form">
        <h3>🏙️ 编辑据点：${c.name}</h3>
        <div class="form-row">
          <label><span>据点 ID（只读）</span><input value="${c.id}" readonly /></label>
          <label><span>据点名称</span><input name="name" value="${c.name}" required /></label>
        </div>
        <label><span>据点等级 (type)</span>
          <select name="type">
            ${CITY_TYPES.map(([k, cn]) => `<option value="${k}" ${c.type === k ? 'selected' : ''}>${cn}</option>`).join('')}
          </select>
        </label>
        <div style="background:#16130f;padding:10px 12px;border:1px solid #3a342c;border-radius:6px;margin-bottom:12px">
          <label><span>🏛️ 建筑风格（67 选 1：二级 62 ＋ 三级 4）</span>
            <select name="buildingStyle" id="bm-ce-style">
              <option value="" ${curStyle ? '' : 'selected'}>── 请选择 ──</option>
              ${[...CULTURE_62_GROUPS, ...LAYER3_CUSTOM_GROUPS].map(g => `
                <optgroup label="${g.group}">
                  ${g.branches.map(b => `<option value="${b.key}" ${curStyle === b.key ? 'selected' : ''}>${b.label}</option>`).join('')}
                </optgroup>
              `).join('')}
            </select>
          </label>
          <div id="bm-ce-wallnote" style="font-size:12px;color:#8a8272;margin-top:4px">城墙样式（一级，备注）：${wallNoteOf(curStyle)}</div>
        </div>

        <!-- 🔴 [2026-09-18 主人定「据点只留建筑风格三级，文化区不做可选风格」]
             原处有一格「文化区 (region · 只读)」输入框 —— 已删除。
             原因：region 这个字段被两种语义混用过（保存口径写二/三层键，存量数据里绝大多数写文化区名），
             摆在建筑风格三级体系旁边只会让人以为据点要选"文化区"。
             据点的一级/二级/三级就是上面 ①②③；游戏实际采用哪套由 resolveCityDeBuildingStyle 决定（面板上方已只读展示）。 -->
        <label><span>势力 (factionId)</span>
          <select name="factionId">
            ${factions.map(f => `<option value="${f.id}" ${c.factionId === f.id ? 'selected' : ''}>${f.name}（${f.id}）</option>`).join('')}
          </select>
        </label>
        <div class="form-row">
          <label><span>兵力 (troops)</span><input name="troops" type="number" value="${c.troops ?? ''}" /></label>
          <label><span>层级 (tier)</span><input name="tier" type="number" value="${c.tier ?? ''}" placeholder="0/1/2/4" /></label>
        </div>
        <div class="form-row">
          <label><span>纬度 (lat)</span><input name="lat" type="number" step="any" value="${c.lat ?? ''}" /></label>
          <label><span>经度 (lng)</span><input name="lng" type="number" step="any" value="${c.lng ?? ''}" /></label>
        </div>
        <label class="bm-checkbox-label">
          <input type="checkbox" name="mirror" ${c.mirror ? 'checked' : ''} />
          <span>镜像立绘 (mirror)</span>
        </label>
        <label><span>备注 (note)</span>
          <textarea name="note" rows="4" style="width:100%;background:#1c1916;border:1px solid #3a342c;color:#eee;border-radius:4px;padding:6px 8px;font-size:12px">${c.note ?? ''}</textarea>
        </label>
        <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
          <button type="submit" class="bm-btn bm-btn-primary">保存到 cities_v2</button>
          <button type="button" id="bm-city-reset" class="bm-btn">重置</button>
          <button type="button" id="bm-city-close" class="bm-btn">关闭</button>
        </div>
        <p style="font-size:11px;color:#8a8272;margin-top:8px;line-height:1.6">
          建筑风格只写 buildingStyle（67 选 1），地图与战场只认这一项。<br />
          改坐标会先做 45km 邻近检查（项目铁律），不过关则整条不写盘。
        </p>
      </form>`;

    const form = document.getElementById('bm-city-form') as HTMLFormElement;
    form.addEventListener('submit', (e) => { e.preventDefault(); void saveCityEdits(c.id, form); });

    const elStyle = document.getElementById('bm-ce-style') as HTMLSelectElement | null;
    elStyle?.addEventListener('change', () => {
        const el = document.getElementById('bm-ce-wallnote');
        if (el) el.textContent = `城墙样式（一级，备注）：${wallNoteOf(elStyle.value)}`;
    });
    document.getElementById('bm-city-reset')!.addEventListener('click', () => openCityPanel(c.id));
    document.getElementById('bm-city-close')!.addEventListener('click', () => {
        els.cityPanel.style.display = 'none';
        selectedCityId = null;
        localStorage.removeItem('bm-city-selected');
        renderCityTable();
    });
}

async function saveCityEdits(cityId: string, form: HTMLFormElement): Promise<void> {
    const fd = new FormData(form);
    const style = String(fd.get('buildingStyle') ?? '').trim();
    if (!ALL_BRANCHES_MAP[style]) { showToast('请选择建筑风格（67 种之一）', true); return; }

    // 🔴 [2026-10-14 主人令] 建筑风格只写 buildingStyle（67 选 1），不再写 region。
    const fields: Record<string, string | number | boolean | null> = {
        name: String(fd.get('name') ?? '').trim(),
        type: String(fd.get('type') ?? ''),
        factionId: String(fd.get('factionId') ?? ''),
        buildingStyle: style,
        troops: String(fd.get('troops') ?? '').trim(),
        tier: String(fd.get('tier') ?? '').trim(),
        lat: String(fd.get('lat') ?? '').trim(),
        lng: String(fd.get('lng') ?? '').trim(),
        mirror: fd.get('mirror') === 'on',
        note: String(fd.get('note') ?? ''),
    };

    try {
        localStorage.setItem('bm-city-saving', cityId);
        const res = await fetch('/api/save-city', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: cityId, fields }),
        });
        const json = await res.json();
        if (!res.ok || !json.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
        const changed: string[] = json.changed ?? [];
        if (changed.length === 0) {
            localStorage.removeItem('bm-city-saving');
            showToast('没有字段变化，未写盘');
        } else {
            localStorage.setItem('bm-city-saved-msg', `✓ 已保存 ${cityId}：${changed.join(', ')}`);
        }
        await loadData();
        renderCityTable();
        openCityPanel(cityId);
    } catch (err: any) {
        localStorage.removeItem('bm-city-saving');
        showToast(`保存失败: ${err.message}`, true);
    }
}

// ── Events ──

function bindEvents(): void {
    els.search.addEventListener('input', () => {
        searchQuery = els.search.value.trim();
        localStorage.setItem('bm-search', searchQuery);
        applyFilter();
        renderTable();
        updateStats();
    });
    els.filter.addEventListener('change', () => {
        filterMode = els.filter.value as typeof filterMode;
        localStorage.setItem('bm-filter', filterMode);
        applyFilter();
        renderTable();
        updateStats();
    });
    document.getElementById('bm-reload')!.addEventListener('click', () => {
        loadData().then(() => showToast('✓ 数据已刷新')).catch(e => showToast(String(e), true));
    });
    document.getElementById('bm-export')!.addEventListener('click', () => {
        exportCatalog();
    });
    document.getElementById('bm-skill-coverage')!.addEventListener('click', () => {
        runSkillCoverageCheck();
    });
    document.getElementById('bm-name-audit')!.addEventListener('click', () => {
        runNameAudit();
    });
    document.getElementById('bm-validate')!.addEventListener('click', () => {
        runValidation();
    });
    document.getElementById('bm-add-new')!.addEventListener('click', () => {
        editingFactionId = null;
        openEditPanel(null);
    });
    document.getElementById('bm-close-validation')!.addEventListener('click', () => {
        els.validation.style.display = 'none';
    });

    // ── 据点编辑视图（2026-09-11 主人需求）──
    els.viewEntities.addEventListener('click', () => setView('entities'));
    els.viewCities.addEventListener('click', () => setView('cities'));
    els.citySearch.addEventListener('input', () => {
        citySearch = els.citySearch.value.trim();
        localStorage.setItem('bm-city-search', citySearch);
        renderCityTable();
    });
    els.cityType.addEventListener('change', () => {
        cityTypeFilter = els.cityType.value;
        localStorage.setItem('bm-city-type', cityTypeFilter);
        renderCityTable();
    });
    els.cityStyle.addEventListener('change', () => {
        cityStyleFilter = els.cityStyle.value;
        localStorage.setItem('bm-city-style', cityStyleFilter);
        renderCityTable();
    });
}

// ── Boot ──

async function boot(): Promise<void> {
    bindEvents();
    searchQuery = localStorage.getItem('bm-search') ?? '';
    filterMode = (localStorage.getItem('bm-filter') ?? 'all') as typeof filterMode;
    els.search.value = searchQuery;
    els.filter.value = filterMode;
    await loadData();
    await runValidation();
    // 上次停在「据点编辑」视图 → 热重载后回到那里
    if (viewMode === 'cities') setView('cities');
    // 上一次保存若被热重载冲掉了提示，这里补弹一次
    const savedMsg = localStorage.getItem('bm-city-saved-msg');
    if (savedMsg) { localStorage.removeItem('bm-city-saved-msg'); localStorage.removeItem('bm-city-saving'); showToast(savedMsg); }
    const errN = issues.filter(i => i.level === 'error').length;
    const noSkillN = rows.filter(r => rowHasSkillError(r)).length;
    if (errN > 0 || noSkillN > 0) {
        showToast(`校验：错误 ${errN} 条${noSkillN > 0 ? `，缺武将技 ${noSkillN} 势力` : ''}`, true);
    }
}

boot().catch(err => {
    console.error(err);
    app.innerHTML = `<div style="padding:40px;color:#ff9a8a">启动失败: ${err}</div>`;
});



