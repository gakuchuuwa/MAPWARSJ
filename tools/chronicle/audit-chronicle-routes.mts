/**
 * 全书出发点／续行／挂点审计（原 DD 单，UU 脚本化 · 2026-11-26）
 * 跑法：npx tsx --import ./tools/sim-preload.mjs tools/chronicle/audit-chronicle-routes.mts
 *
 * 判据文件：
 * - 同将续行／restart：PlayerQuestSystem.ts:4077–4088；import-mainline.mts:346–349
 * - from／ROUTE_LEGS 覆盖：import-mainline.mts:343–402
 * - 归属表：ChronicleCityOwnership.ts + ChronicleDirector.chronicleOwnershipAt
 * - 建城年：cityFoundedYears.ts；武将登场：GeneralLifeYears.getGeneralDebutYear
 * - 行军秒数：UU交付_逐场行军实测_2026-11-26.json（每屏 28 秒）
 */
(import.meta as { env?: unknown }).env ??= { DEV: false };
import { readFileSync, writeFileSync } from 'node:fs';
import { CITIES_V2 } from '../../src/data/cities_v2.ts';
import { CITY_FOUNDED_YEAR } from '../../src/data/cityFoundedYears.ts';
import { getCityAnchoredGenerals } from '../../src/data/CityGeneralBridge.ts';
import { getGeneralDebutYear } from '../../src/data/GeneralLifeYears.ts';
import { getGeneralRecordByGeneralId } from '../../src/data/FactionGenerals.ts';
import { CHRONICLE_MAINLINE } from '../../src/data/chronicle/ChronicleMainline.generated.ts';
import { CHRONICLE_CITY_OWNERSHIP } from '../../src/data/chronicle/ChronicleCityOwnership.ts';

const MEASURE = '剧本模式/99_GG任务与交付/UU交付_逐场行军实测_2026-11-26.json';
const OUT_MD = '剧本模式/99_GG任务与交付/UU交付_出发点续行批量落库与审计_2026-11-26.md';
const OUT_JSON = '剧本模式/99_GG任务与交付/UU交付_全书出发点与续行审计_2026-11-26.json';
const SCREEN_SEC = 28;
const YEAR_GAP = 1;
const KM_GAP = 1500;

const cityMap = new Map(CITIES_V2.map((c) => [c.id, c]));

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const toR = (d: number) => (d * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat);
  const dLng = toR(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function ownerAt(cityId: string, year: number): string | null {
  const rows = CHRONICLE_CITY_OWNERSHIP[cityId];
  if (!rows) return null;
  let hit: string | null = null;
  for (const [y, f] of rows) if (y <= year) hit = f;
  return hit;
}

/** 显示年 = min(建城年, 最早挂将登场年)；无则视为已显示 */
function displayYear(cityId: string): number | null {
  const founded = CITY_FOUNDED_YEAR[cityId];
  let earliestDebut: number | null = null;
  for (const g of getCityAnchoredGenerals(cityId)) {
    const d = getGeneralDebutYear(g.generalId);
    if (d != null && (earliestDebut == null || d < earliestDebut)) earliestDebut = d;
  }
  if (founded == null && earliestDebut == null) return null;
  if (founded == null) return earliestDebut;
  if (earliestDebut == null) return founded;
  return Math.min(founded, earliestDebut);
}

function seasonLabel(s: number): string {
  return ['春', '夏', '秋', '冬'][s] ?? String(s);
}

function fmtY(y: number): string {
  return y < 0 ? `前${-y}` : `${y}`;
}

type ContRow = {
  prevId: string; id: string; generalId: string; yearGap: number; km: number; reason: string;
  prevYear: number; year: number; prevTitle: string; title: string;
};
type FromBad = { id: string; title: string; year: number; from: string; issue: string; detail: string };
type SamePoint = { id: string; title: string; from: string; place: string; km: number };
type ViaTarget = { id: string; title: string; viaName: string; target: string };
type FactionSeam = { prevId: string; id: string; prevFac: string; fac: string; chapterFirst: boolean; actFirst: boolean; nearestChapter: string };
type ScreenRow = { id: string; title: string; totalSec: number; maxScreens: number; written: number; anchors: string[] };

const cont: ContRow[] = [];
const fromBad: FromBad[] = [];
const samePoint: SamePoint[] = [];
const viaTarget: ViaTarget[] = [];
const seams: FactionSeam[] = [];
const screens: ScreenRow[] = [];

let measureById = new Map<string, { totalSec: number; segments: { toLabel: string; sec: number }[] }>();
try {
  const raw = JSON.parse(readFileSync(MEASURE, 'utf8'));
  const list = Array.isArray(raw) ? raw : raw.events ?? [];
  for (const e of list) {
    measureById.set(e.id, {
      totalSec: e.totalSec ?? 0,
      segments: (e.segments ?? []).map((s: { toLabel: string; sec: number }) => ({ toLabel: s.toLabel, sec: s.sec })),
    });
  }
} catch {
  console.warn('measure json missing, screen audit will use 0 sec');
}

const ml = CHRONICLE_MAINLINE;
console.log('mainline events', ml.length);

for (let i = 0; i < ml.length; i++) {
  const ev = ml[i];
  const prev = i > 0 ? ml[i - 1] : null;
  const fromId = ev.battle?.chronicleFrom;
  const place = ev.place;
  const via = ev.battle?.routeVia ?? [];
  const targetCityId = ev.battle?.targetCityId ?? ev.battle?.chronicleCity?.cityId;
  const targetCity = targetCityId ? cityMap.get(targetCityId) : null;

  // 1) 同将续行 gap
  if (prev && prev.leadGeneralId === ev.leadGeneralId && !ev.restart) {
    const yearGap = ev.year - prev.year;
    const km = haversineKm(prev.place, place);
    if (yearGap > YEAR_GAP || km > KM_GAP) {
      cont.push({
        prevId: prev.id, id: ev.id, generalId: ev.leadGeneralId,
        yearGap, km: Math.round(km),
        reason: yearGap > YEAR_GAP && km > KM_GAP ? '年+距' : yearGap > YEAR_GAP ? '隔年' : '过远',
        prevYear: prev.year, year: ev.year, prevTitle: prev.title, title: ev.title,
      });
    }
  }

  // 2) 出发据点当年能否用
  if (fromId && cityMap.has(fromId)) {
    const dy = displayYear(fromId);
    if (dy != null && ev.year < dy) {
      fromBad.push({
        id: ev.id, title: ev.title, year: ev.year, from: fromId,
        issue: '未显示', detail: `显示年 ${fmtY(dy)} > 事件年 ${fmtY(ev.year)}`,
      });
    }
    const own = ownerAt(fromId, ev.year);
    const rec = getGeneralRecordByGeneralId(ev.leadGeneralId);
    const fac = rec?.factionId;
    // 战后改写 before 归属：攻城开战前归属看 chronicleCity.before
    const before = ev.battle?.chronicleCity?.before;
    if (fac && own && own !== fac && before !== fac && own !== before) {
      // 友盟粗判：仅报「归属≠随行方且≠开战前本方」
      fromBad.push({
        id: ev.id, title: ev.title, year: ev.year, from: fromId,
        issue: '归属异方', detail: `表归 ${own}；随行 ${fac}${before ? `；开战前城 ${before}` : ''}`,
      });
    }
  } else if (fromId) {
    fromBad.push({ id: ev.id, title: ev.title, year: ev.year, from: fromId, issue: '据点不在库', detail: fromId });
  }

  // 3) 出发＝战场 0 km
  if (fromId && cityMap.has(fromId)) {
    const c = cityMap.get(fromId)!;
    const km = haversineKm(c, place);
    if (km < 1) {
      samePoint.push({ id: ev.id, title: ev.title, from: `${c.name}(${fromId})`, place: place.name, km: Math.round(km * 10) / 10 });
    }
  }

  // 4) 途经＝本场目标城
  if (targetCity) {
    for (const v of via) {
      const near = haversineKm(v, targetCity) < 5 || v.name === targetCity.name;
      if (near) viaTarget.push({ id: ev.id, title: ev.title, viaName: v.name, target: targetCity.name });
    }
  }
  // 亦比战场地名
  for (const v of via) {
    if (v.name && place.name && (v.name === place.name || place.name.includes(v.name) || v.name.includes(place.name))) {
      if (!viaTarget.some((x) => x.id === ev.id && x.viaName === v.name)) {
        viaTarget.push({ id: ev.id, title: ev.title, viaName: v.name, target: place.name });
      }
    }
  }

  // 5) 换势力接缝
  if (prev) {
    const a = getGeneralRecordByGeneralId(prev.leadGeneralId)?.factionId ?? '?';
    const b = getGeneralRecordByGeneralId(ev.leadGeneralId)?.factionId ?? '?';
    if (a !== b) {
      const chapterFirst = !!ev.chapter?.first;
      const actFirst = !!ev.chapter?.actFirst;
      if (!chapterFirst && !actFirst) {
        seams.push({
          prevId: prev.id, id: ev.id, prevFac: a, fac: b,
          chapterFirst, actFirst,
          nearestChapter: ev.chapter ? `第${ev.chapter.act}幕第${ev.chapter.no}章《${ev.chapter.title}》` : '无章信息',
        });
      }
    }
  }

  // 6) 屏数
  const m = measureById.get(ev.id);
  const totalSec = m?.totalSec ?? 0;
  const maxScreens = Math.max(1, Math.floor(totalSec / SCREEN_SEC) || (totalSec > 0 ? 1 : 1));
  // 按段累计够 28s 的挂点
  const anchors: string[] = [];
  if (m) {
    let acc = 0;
    for (const seg of m.segments) {
      acc += seg.sec;
      if (acc >= SCREEN_SEC && anchors.length < maxScreens) {
        anchors.push(seg.toLabel);
        acc = 0;
      }
    }
  }
  if (anchors.length === 0) anchors.push('（开拔／就地）');
  screens.push({
    id: ev.id, title: ev.title, totalSec: Math.round(totalSec * 10) / 10,
    maxScreens: Math.min(maxScreens, Math.max(1, anchors.length)),
    written: ev.strategic?.length ?? 0,
    anchors,
  });
}

const screenDist: Record<number, number> = {};
for (const s of screens) screenDist[s.maxScreens] = (screenDist[s.maxScreens] ?? 0) + 1;

const report = {
  generatedAt: new Date().toISOString(),
  mainlineCount: ml.length,
  rules: {
    continue: 'PlayerQuestSystem.ts:4077–4088；import-mainline.mts:346–349（同将且 !restart → 续行）',
    fromOverride: 'import-mainline.mts:343–402（编排 from 优先；ROUTE_LEGS 盖 via）',
    ownership: 'ChronicleCityOwnership.ts 历年表（chronicleOwnershipAt 同学口径）',
    displayYear: 'min(CITY_FOUNDED_YEAR, 最早挂将 getGeneralDebutYear)',
    screen: 'UU交付_逐场行军实测 totalSec；每屏 28 秒',
  },
  counts: {
    continueGap: cont.length,
    fromBad: fromBad.length,
    samePoint: samePoint.length,
    viaIsTarget: viaTarget.length,
    factionSeamNonChapter: seams.length,
  },
  screenDistribution: screenDist,
  continueGap: cont,
  fromBad,
  samePoint,
  viaIsTarget: viaTarget,
  factionSeamNonChapter: seams,
  screens,
};

writeFileSync(OUT_JSON, JSON.stringify(report, null, 2), 'utf8');

const md: string[] = [
  '# UU 交付｜出发点续行批量落库与全书审计（2026-11-26）',
  '',
  '> 任务单：`UU任务单_出发点续行批量落库与全书审计脚本_2026-11-26.md`。不许碰道路／立绘。',
  '',
  '## 落库摘要',
  '',
  '- 换边 65 场：照 BB 核查改导演表 `from`／`route`；段表 `ROUTE_LEGS` 同步 via／from（括号匹配，避免嵌套 `hops:[]` 截断）。',
  '- 续行断开：BB 11＋GG 另起兵等共 **restart** 写入导演表并导入主线。',
  '- GG 8 处挂错出发点已改（列日→亚眠代理佩罗讷、莫拉特→洛桑、莫哈奇→君堡、长久手→大坂、萨尔浒→辽阳、山海关→盛京、入藏→打箭炉、诸罗→清净寺／泉州）。',
  '- 年季 4 处：引擎全库 `年份year`＋`季节`＋战略／战术正文年季字样已改（南锡／帕维亚／三方原→该年春；热兰遮→1661 春）。',
  '- 阏与 `evt_0299`：开战前归属赵；出发上党。',
  '',
  '## 审计脚本',
  '',
  '`tools/chronicle/audit-chronicle-routes.mts`（本报告由其生成 JSON 侧栏；落库说明见上）。',
  '',
  `主线场数：**${ml.length}**`,
  '',
  '### 判据出处',
  '',
  '| 项 | 依据 |',
  '|---|---|',
  `| 同将续行／restart | \`PlayerQuestSystem.ts:4077–4088\`；\`import-mainline.mts:346–349\` |`,
  `| from／段表盖 via | \`import-mainline.mts:343–402\` |`,
  `| 归属 | \`ChronicleCityOwnership.ts\` |`,
  `| 显示年 | \`cityFoundedYears\` ∩ 挂将 \`getGeneralDebutYear\` 取早 |`,
  `| 屏数 | 实测 JSON；每屏 28 秒 |`,
  '',
  '### 计数',
  '',
  `| # | 项 | 数 |`,
  `|---|---|---:|`,
  `| 1 | 同将续行且隔年>1 或距>1500 km | **${cont.length}** |`,
  `| 2 | 出发据点未显示／归属异方／不在库 | **${fromBad.length}** |`,
  `| 3 | 出发＝战场（<1 km） | **${samePoint.length}** |`,
  `| 4 | 途经＝本场目标／战场名 | **${viaTarget.length}** |`,
  `| 5 | 换势力且非章／幕首 | **${seams.length}** |`,
  '',
  '### 1 同将续行异常',
  '',
  cont.length === 0 ? '_无_' : [
    '| 上场 | 本场 | 将 | 年间 | km | 由 |',
    '|---|---|---|---:|---:|---|',
    ...cont.map((r) => `| ${r.prevId} ${r.prevTitle} | ${r.id} ${r.title} | \`${r.generalId}\` | ${r.yearGap} | ${r.km} | ${r.reason} |`),
  ].join('\n'),
  '',
  '### 2 出发据点问题（摘前 80）',
  '',
  fromBad.length === 0 ? '_无_' : [
    '| 事件 | 年 | from | 问题 | 详情 |',
    '|---|---|---|---|---|',
    ...fromBad.slice(0, 80).map((r) => `| ${r.id} ${r.title} | ${fmtY(r.year)}${''} | \`${r.from}\` | ${r.issue} | ${r.detail} |`),
    fromBad.length > 80 ? `\n… 另有 ${fromBad.length - 80} 条见 JSON` : '',
  ].join('\n'),
  '',
  '### 3 出发＝战场',
  '',
  samePoint.length === 0 ? '_无_' : [
    '| 事件 | from | 战场 | km |',
    '|---|---|---|---:|',
    ...samePoint.map((r) => `| ${r.id} ${r.title} | ${r.from} | ${r.place} | ${r.km} |`),
  ].join('\n'),
  '',
  '### 4 途经＝目标城',
  '',
  viaTarget.length === 0 ? '_无_' : [
    '| 事件 | 途经 | 目标／战场 |',
    '|---|---|---|',
    ...viaTarget.map((r) => `| ${r.id} ${r.title} | ${r.viaName} | ${r.target} |`),
  ].join('\n'),
  '',
  '### 5 换势力非章首（摘前 60）',
  '',
  seams.length === 0 ? '_无_' : [
    '| 上场→本场 | 势力 | 最近章 |',
    '|---|---|---|',
    ...seams.slice(0, 60).map((r) => `| ${r.prevId}→${r.id} | ${r.prevFac}→${r.fac} | ${r.nearestChapter} |`),
    seams.length > 60 ? `\n… 另有 ${seams.length - 60} 条见 JSON` : '',
  ].join('\n'),
  '',
  '### 6 屏数分布（按实测秒／28）',
  '',
  '| 可挂屏数 | 场数 |',
  '|---:|---:|',
  ...Object.keys(screenDist).map(Number).sort((a, b) => a - b).map((k) => `| ${k} | ${screenDist[k]} |`),
  '',
  '明细见 `' + OUT_JSON + '` 的 `screens`。',
  '',
  '## 重测（基辅／锡季河）',
  '',
  '_见同目录交付后半：跑 `measure-march.mts` 后补。_',
  '',
];

writeFileSync(OUT_MD, md.join('\n'), 'utf8');
console.log('counts', report.counts);
console.log('screenDist', screenDist);
console.log('wrote', OUT_MD, OUT_JSON);
