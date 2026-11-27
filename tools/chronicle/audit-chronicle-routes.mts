/**
 * 全书出发点／续行／挂点审计（原 DD 单，UU 脚本化 · 2026-11-26）
 * 跑法：npx tsx --import ./tools/sim-preload.mjs tools/chronicle/audit-chronicle-routes.mts
 *
 * 判据文件：
 * - 同将续行（定稿 R3.1，无 restart）：PlayerQuestSystem / import-mainline
 * - from／ROUTE_LEGS 覆盖：import-mainline
 * - 归属表：ChronicleCityOwnership.ts + ChronicleDirector.chronicleOwnershipAt
 * - 建城年：cityFoundedYears.ts；武将登场：GeneralLifeYears.getGeneralDebutYear
 * - 挂屏：锚点数＝战略屏数（废除每屏 28 秒）
 */
(import.meta as { env?: unknown }).env ??= { DEV: false };
import { readFileSync, writeFileSync } from 'node:fs';
import { CITIES_V2 } from '../../src/data/cities_v2.ts';
import { BATTLEFIELDS } from '../../src/data/Battlefields.ts';
import { CITY_FOUNDED_YEAR } from '../../src/data/cityFoundedYears.ts';
import { getCityAnchoredGenerals } from '../../src/data/CityGeneralBridge.ts';
import { getGeneralDebutYear } from '../../src/data/GeneralLifeYears.ts';
import { getGeneralRecordByGeneralId } from '../../src/data/FactionGenerals.ts';
import { CHRONICLE_MAINLINE } from '../../src/data/chronicle/ChronicleMainline.generated.ts';
import { CHRONICLE_CITY_OWNERSHIP } from '../../src/data/chronicle/ChronicleCityOwnership.ts';
import { checkLeadFactionGate, partitionHits } from './hardGates.mts';

const MEASURE = '剧本模式/99_GG任务与交付/UU交付_逐场行军实测_2026-11-26.json';
const OUT_MD = '剧本模式/99_GG任务与交付/UU交付_审计复核与第二批落库_2026-11-26.md';
const OUT_JSON = '剧本模式/99_GG任务与交付/UU交付_全书出发点与续行审计_2026-11-26.json';
const YEAR_GAP = 1;
const KM_GAP = 1500;

/** 2026-11-26 CC：出发城为本方盟友（非本势力、亦非敌），不计归属异方 */
const FROM_ALLY_OK = new Set([
  'evt_0083', // 普拉提亚：底比斯附波斯，马多尼乌斯自底比斯出
]);

/**
 * 2026-11-26 CC：承继政权在审计里按同一方算（不合并势力 ID）。
 * 唐↔武周、蒙古↔元、北魏↔代国。
 * 东晋↔刘宋：按 420 年分开（本表不互认；420 后归属应写刘宋）。
 */
const FACTION_SAME_SIDE: ReadonlyArray<readonly [string, string]> = [
  ['tang', 'wuzhou_d'],
  ['menggu_d', 'yuan_d'],
  ['tuoba', 'daiguo'],
];

function sameSide(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  for (const [x, y] of FACTION_SAME_SIDE) {
    if ((a === x && b === y) || (a === y && b === x)) return true;
  }
  return false;
}


/** 2026-11-26 CC：就地出动／起兵／守城 0 km 合法（明文） */
const SAME_POINT_OK = new Set([
  'evt_0183', // 泰吉拉 自底比斯出
  'evt_0187', // 留克特拉 自底比斯出
  'evt_0204', // 梅托涅 自佩拉出
  'evt_0610', // 莒县 就地起兵
  'evt_0827', // 逍遥津 合肥出城逆击
  'evt_1485', // 沙州 就地起兵
  'evt_0832', // 襄樊 曹仁屯樊就地守
  'evt_0083', // 普拉提亚：底比斯出，战场坐标贴城
  'evt_0134', // 安菲波利斯：跟守方就地
  'evt_0431', // 努曼提亚：本方城下

  'evt_0233', // UU第11轮 BB：加拜 出发＝战场
  'evt_0461', // UU第11轮 BB：高阙夜袭 出发＝战场
  'evt_0682', // UU第11轮 BB：疏勒番辰 出发＝战场
  'evt_0920', // UU第11轮 BB：邺城 出发＝战场
  'evt_1222', // UU第11轮 BB：灵州塞外 出发＝战场
  'evt_2149', // UU第11轮 BB：埃里库尔 出发＝战场
]);

/** UU20：出发点可为 bf_*，按 Battlefields 取坐标 */
const cityMap = new Map<string, { id: string; name: string; lat: number; lng: number }>([
  ...CITIES_V2.map((c) => [c.id, c] as [string, { id: string; name: string; lat: number; lng: number }]),
  ...BATTLEFIELDS.map((b) => [b.id, { id: b.id, name: b.name, lat: b.lat, lng: b.lng }] as [string, { id: string; name: string; lat: number; lng: number }]),
]);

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
type FromBad = {
  id: string; title: string; year: number; from: string; issue: string; detail: string;
  /** A＝挂在对手／敌城；B＝史写出兵口但归属表写成别家 */
  ab?: 'A' | 'B';
};
type SamePoint = { id: string; title: string; from: string; place: string; km: number; role: string; category: string };
type ViaTarget = { id: string; title: string; viaName: string; target: string };
type FactionSeam = { prevId: string; id: string; prevFac: string; fac: string; chapterFirst: boolean; actFirst: boolean; nearestChapter: string };
type ScreenRow = { id: string; title: string; totalSec: number; maxScreens: number; written: number; anchors: string[] };

const cont: ContRow[] = [];
const fromBad: FromBad[] = [];
const fromOwnerA: FromBad[] = [];
const fromOwnerB: FromBad[] = [];
const samePoint: SamePoint[] = [];
const samePointSkippedDefend: SamePoint[] = [];
const viaTarget: ViaTarget[] = [];
const seams: FactionSeam[] = [];
const screens: ScreenRow[] = [];
let skippedChainFrom = 0;

let measureById = new Map<string, { totalSec: number; totalKm: number; segments: { toLabel: string; sec: number }[] }>();
/** 🔴 [2026-11-27 第29轮] leadFactionId／换将播报／9km 防误翻／旧敌途经 */
const leadFactionNoNote: { id: string; title: string; leadFactionId: string; archive: string }[] = [];
const leadNameBriefingWarn: { id: string; title: string; generalName: string }[] = [];
const nearCityNoAt: { id: string; title: string; cityId: string; cityName: string; km: number }[] = [];
const staleEnemyRoute: { id: string; title: string; issue: string }[] = [];
const r61ScreenGap: { id: string; title: string; totalKm: number; written: number; anchors: number; detail: string }[] = [];
const NEAR_FLAG_KM = 9;
const dirSrc = (() => {
  try { return readFileSync('src/data/chronicle/ChronicleDirectorScript.ts', 'utf8'); }
  catch { return ''; }
})();
try {
  const raw = JSON.parse(readFileSync(MEASURE, 'utf8'));
  const list = Array.isArray(raw) ? raw : raw.events ?? [];
  for (const e of list) {
    measureById.set(e.id, {
      totalSec: e.totalSec ?? 0,
      totalKm: e.totalKm ?? 0,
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

  // 🔴 [2026-11-27 定稿 R3.1] 同将续行永不因年差断开；长跨度只作途经点缺口提示
  if ((ev as { restart?: unknown }).restart) {
    throw new Error(`${ev.id} 残留 restart（已废除）`);
  }
  if (prev && prev.leadGeneralId === ev.leadGeneralId) {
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

  // 同将续行或 fromPrevField：运行时不用 from → 不计出发点误报
  const chainedSame = !!(
    prev
    && (prev.leadGeneralId === ev.leadGeneralId || !!ev.fromPrevField)
  );
  // 跟守方守城：就地 0 km 合法
  const defendInPlace = !!(
    ev.battle?.role === 'defender'
    && (ev.battleCategory === '守城' || ev.battle?.battleType === 'siege' || !!ev.battle?.chronicleCity)
  );

  // 2) 出发据点当年能否用（剔同将续行）
  if (chainedSame) {
    skippedChainFrom++;
  } else if (fromId && cityMap.has(fromId)) {
    // 2026-11-26 主人／CC：出发点只看史书从哪出兵；删「出发城归属」审计（规矩总表第 10 条）
    // 只留：出发据点当年显示不显示
    const dy = displayYear(fromId);
    if (dy != null && ev.year < dy) {
      fromBad.push({
        id: ev.id, title: ev.title, year: ev.year, from: fromId,
        issue: '未显示', detail: `显示年 ${fmtY(dy)} > 事件年 ${fmtY(ev.year)}`,
      });
    }
  } else if (fromId && !chainedSame) {
    fromBad.push({ id: ev.id, title: ev.title, year: ev.year, from: fromId, issue: '据点不在库', detail: fromId });
  }

  // 3) 出发＝战场 0 km（剔守城就地）
  if (fromId && cityMap.has(fromId)) {
    const c = cityMap.get(fromId)!;
    const km = haversineKm(c, place);
    if (km < 1) {
      const row: SamePoint = {
        id: ev.id, title: ev.title, from: `${c.name}(${fromId})`, place: place.name,
        km: Math.round(km * 10) / 10,
        role: ev.battle?.role ?? '',
        category: ev.battleCategory ?? '',
      };
      if (defendInPlace || SAME_POINT_OK.has(ev.id)) samePointSkippedDefend.push(row);
      else samePoint.push(row);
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

  // 6) 屏数（定稿 R6.1：废除 28 秒；只记战略屏数与已写锚点名）
  const m = measureById.get(ev.id);
  const totalSec = m?.totalSec ?? 0;
  const totalKm = m?.totalKm ?? 0;
  const written = ev.strategic?.length ?? 0;
  const writtenAnchors = (ev.strategicAnchors ?? []).map((a: { kind?: string; name?: string }) =>
    a.kind === 'depart' ? '开拔' : (a.name ?? a.kind ?? '?'),
  );
  screens.push({
    id: ev.id, title: ev.title, totalSec: Math.round(totalSec * 10) / 10,
    maxScreens: Math.max(1, written),
    written,
    anchors: writtenAnchors.length ? writtenAnchors : ['（无锚／单屏）'],
  });

  // ── 第 29 轮 R2.3 四项门禁 ──
  const archiveFac = getGeneralRecordByGeneralId(ev.leadGeneralId)?.factionId ?? '';
  // 🔴 [2026-11-27 第30轮] 废 //易帜 注释通行证 → leadFactionRegistry
  if (ev.leadFactionId) {
    const hits = checkLeadFactionGate({
      eventId: ev.id,
      leadFactionId: ev.leadFactionId,
      leadGeneralId: ev.leadGeneralId,
      chapterNo: ev.chapter?.no,
    });
    const part = partitionHits(hits);
    for (const err of part.errors) {
      leadFactionNoNote.push({
        id: ev.id, title: `${ev.title}｜${err}`, leadFactionId: ev.leadFactionId, archive: archiveFac,
      });
    }
    for (const w of part.warns) {
      leadFactionNoNote.push({
        id: ev.id, title: `${ev.title}｜WARN ${w}`, leadFactionId: ev.leadFactionId, archive: archiveFac,
      });
    }
  }
  if (prev && prev.leadGeneralId !== ev.leadGeneralId) {
    const gname = getGeneralRecordByGeneralId(ev.leadGeneralId)?.generalName;
    const body = [...(ev.strategic ?? []), ...(ev.tactical ?? [])].join('');
    if (gname && gname.length >= 2 && !body.includes(gname)) {
      leadNameBriefingWarn.push({ id: ev.id, title: ev.title, generalName: gname });
    }
    const prevVia = (prev.battle?.routeVia ?? []).map((v) => v.name).join('|');
    const curVia = via.map((v) => v.name).join('|');
    if (prevVia && curVia && prevVia === curVia) {
      staleEnemyRoute.push({ id: ev.id, title: ev.title, issue: '换将后途经与上一场完全相同（疑似旧敌途经未清）' });
    }
    if (
      prev.battle?.chronicleFrom
      && ev.battle?.chronicleFrom
      && prev.battle.chronicleFrom === ev.battle.chronicleFrom
      && !ev.fromPrevField
      && !chainedSame
    ) {
      staleEnemyRoute.push({ id: ev.id, title: ev.title, issue: '换将后 from 与上一场相同（疑似残留）' });
    }
  }
  // 野战：战场 9 km 内他方无将城缺 city.at 保护 → 告警（攻城本场 chronicleCity 已覆盖则跳过该城）
  const isField = ev.battleCategory === '野战' || (ev.battle?.battleType === 'field' && !ev.battle?.chronicleCity);
  if (isField) {
    const locked = new Set<string>();
    if (ev.battle?.chronicleCity?.cityId) locked.add(ev.battle.chronicleCity.cityId);
    for (const c of CITIES_V2) {
      const km = haversineKm({ lat: c.lat, lng: c.lng }, place);
      if (km > NEAR_FLAG_KM) continue;
      if (locked.has(c.id)) continue;
      const anchored = getCityAnchoredGenerals(c.id);
      const hasOnStage = anchored.some((g) => {
        const debut = getGeneralDebutYear(g.generalId);
        return debut == null || debut <= ev.year;
      });
      if (hasOnStage) continue;
      nearCityNoAt.push({
        id: ev.id, title: ev.title, cityId: c.id, cityName: c.name, km: Math.round(km * 10) / 10,
      });
    }
  }
  // R6.1：有多屏锚点时，锚点数须＝战略屏数；超长行军（>700km）却单屏 → 提示复核
  const anchorN = ev.strategicAnchors?.length ?? 0;
  if (anchorN > 0 && anchorN !== written) {
    r61ScreenGap.push({
      id: ev.id, title: ev.title, totalKm: Math.round(totalKm), written, anchors: anchorN,
      detail: `锚点 ${anchorN} ≠ 战略屏 ${written}`,
    });
  } else if (totalKm > 700 && written <= 1) {
    r61ScreenGap.push({
      id: ev.id, title: ev.title, totalKm: Math.round(totalKm), written, anchors: anchorN,
      detail: `实测 ${Math.round(totalKm)} km >700 仍单屏，换将/改边后请复核挂屏`,
    });
  }
}

const screenDist: Record<number, number> = {};
for (const s of screens) screenDist[s.maxScreens] = (screenDist[s.maxScreens] ?? 0) + 1;

const report = {
  generatedAt: new Date().toISOString(),
  mainlineCount: ml.length,
  rules: {
    continue: '定稿 R3.1：同将／fromPrevField → 续行（restart／年差断开已废除）',
    fromSkipChain: '同将续行 → 运行时不用 from，不计未显示误报',
    sameSkipDefend: '守城就地／SAME_POINT_OK（泰吉拉等就地出动）→ 0 km 合法，剔出',
    fromOwnerCheck: '已删（2026-11-26 主人：归属跟出发点无关）',
    fromOverride: 'import-mainline',
    displayYear: 'min(CITY_FOUNDED_YEAR, 最早挂将 getGeneralDebutYear)；出发据点只查当年显示不显示',
    screen: '定稿 R6.1：锚点数＝战略屏数（废除每屏 28 秒）',
  },
  counts: {
    continueGap: cont.length,
    fromBad: fromBad.length,
    fromOwnerA: fromOwnerA.length,
    fromOwnerB: fromOwnerB.length,
    fromNotDisplayed: fromBad.filter((x) => x.issue === '未显示').length,
    skippedChainFrom,
    samePointAttackerOrField: samePoint.length,
    samePointSkippedDefend: samePointSkippedDefend.length,
    viaIsTarget: viaTarget.length,
    factionSeamNonChapter: seams.length,
    // 第 29 轮
    leadFactionNoNote: leadFactionNoNote.length,
    leadNameBriefingWarn: leadNameBriefingWarn.length,
    nearCityNoAt: nearCityNoAt.length,
    staleEnemyRoute: staleEnemyRoute.length,
    r61ScreenGap: r61ScreenGap.length,
  },
  screenDistribution: screenDist,
  continueGap: cont,
  fromOwnerA,
  fromOwnerB,
  fromBad,
  samePoint,
  samePointSkippedDefend,
  viaIsTarget: viaTarget,
  factionSeamNonChapter: seams,
  screens,
  r29: {
    leadFactionNoNote,
    leadNameBriefingWarn,
    nearCityNoAt,
    staleEnemyRoute,
    r61ScreenGap,
  },
};

writeFileSync(OUT_JSON, JSON.stringify(report, null, 2), 'utf8');
console.log('counts', report.counts);
console.log('screenDist', screenDist);
console.log('r29', {
  leadFactionNoNote: leadFactionNoNote.length,
  leadNameBriefingWarn: leadNameBriefingWarn.length,
  nearCityNoAt: nearCityNoAt.length,
  staleEnemyRoute: staleEnemyRoute.length,
  r61ScreenGap: r61ScreenGap.length,
});
console.log('wrote', OUT_JSON);
console.log('(交付 MD 由 batch2 落库后手工／脚本写，本脚本只刷 JSON)');
// 🔴 [2026-11-27 第30轮] 闸1 封章 ERROR → exit 1（WARN 仅记账）
const gate1Hard = leadFactionNoNote.filter((x) => x.title.includes('[闸1]') && !x.title.includes('WARN'));
if (gate1Hard.length) {
  console.error(`❌ 闸1 leadFactionRegistry 硬拦 ${gate1Hard.length} 场`);
  for (const x of gate1Hard.slice(0, 20)) console.error(`  ${x.id} ${x.title}`);
  process.exit(1);
}
