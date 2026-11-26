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
const OUT_MD = '剧本模式/99_GG任务与交付/UU交付_审计复核与第二批落库_2026-11-26.md';
const OUT_JSON = '剧本模式/99_GG任务与交付/UU交付_全书出发点与续行审计_2026-11-26.json';
const SCREEN_SEC = 28;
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

  // 同将续行（无 restart）或 fromPrevField：运行时不用 from → 不计出发点误报
  const chainedSame = !!(
    prev
    && !ev.restart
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
    const enemy = ev.battle?.enemyFactionId ?? '';
    // 🔴 UU15／CC 两级判法（只改脚本）：
    // ① 本方／承继 → 通过
    // ② 盟方／借道／客居：表归≠本场敌 → 通过（旧 B 不报）
    // ③ 上一场刚攻下该出发城 → 通过
    // 仅出发城表归＝敌方且非刚攻下 → 报红（A）
    const prevConquered = !!(
      prev
      && fromId
      && fac
      && (prev.battle?.chronicleCity?.cityId === fromId || prev.battle?.targetCityId === fromId)
      && prev.winner === 'attacker'
      && sameSide(getGeneralRecordByGeneralId(prev.leadGeneralId)?.factionId, fac)
    );
    const before = ev.battle?.chronicleCity?.before;
    const isSelf = !!fac && !!own && (sameSide(own, fac) || FROM_ALLY_OK.has(ev.id));
    // 盟方／借道：表归不是敌 → 不报（旧 B）
    // 敌方城：仅当表归＝敌、且≠开战前目标城归属（旧 A 口径）才报；刚攻下豁免
    const isEnemyOwned = !!own && !!enemy && (own === enemy || sameSide(own, enemy));
    if (fac && own && !isSelf && !prevConquered && isEnemyOwned && own !== before && !sameSide(before, fac)) {
      const row: FromBad = {
        id: ev.id, title: ev.title, year: ev.year, from: fromId,
        issue: '归属异方',
        detail: `表归 ${own}；随行 ${fac}；敌 ${enemy}${before ? `；开战前城 ${before}` : ''}`,
        ab: 'A' as const,
      };
      fromBad.push(row);
      fromOwnerA.push(row);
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
    fromSkipChain: '同将续行无 restart → 运行时不用 from，不计归属／未显示误报（CC 2026-11-26）',
    sameSkipDefend: '守城就地／SAME_POINT_OK（泰吉拉等就地出动）→ 0 km 合法，剔出',
    fromAllyOk: 'UU15／CC 两级：本方通过；表归≠敌（旧B盟方／借道）不报；上一场刚攻下通过；仅表归＝敌且非刚攻下报 A',
    abSplit: 'A＝表归===敌势力；B 已不再报红（盟方／借道／客居／表桶问题）',
    fromOverride: 'import-mainline.mts:343–402',
    ownership: 'ChronicleCityOwnership.ts',
    displayYear: 'min(CITY_FOUNDED_YEAR, 最早挂将 getGeneralDebutYear)',
    screen: 'UU交付_逐场行军实测 totalSec；每屏 28 秒',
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
};

writeFileSync(OUT_JSON, JSON.stringify(report, null, 2), 'utf8');
console.log('counts', report.counts);
console.log('screenDist', screenDist);
console.log('wrote', OUT_JSON);
console.log('(交付 MD 由 batch2 落库后手工／脚本写，本脚本只刷 JSON)');
