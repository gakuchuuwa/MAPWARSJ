/**
 * 审计：编年史随行军团「路过改旗」把据点改走之后，被卡在改旗方多少年（2026-11-30 主人报障「佩拉不变势力」）。
 * 寻路与 measure-march.mts 同口径（buildChronicleLeg / findPathFromPoint）；改旗判据与
 * PlayerQuestSystem.claimRouteCities 同口径（途经 9 km 内、非本场结算据点、非本方、据点没有守将＝该城当前归属势力的在场武将）；
 * 归属回放与 ChronicleDirector.chronicleOwnershipAt 同口径（表项 ＋ 战事改写 ＋ 路过改旗，改写年 ≥ 表项年才压过表；势力灭亡归文化）。
 * 输出每一次改旗：改到谁、卡到哪年、这段时间表里本该是谁。只测不改库。
 * 卡住＝改旗方与表上当年归属不同、且跨年后仍挂着（现行规则下只剩「表里下一次易手正好归改旗方」这一种，属先打下后入表）。
 *
 * 跑法：npx tsx --import ./tools/sim-preload.mjs tools/chronicle/audit-route-claim-stuck.mts [卡住门槛年数=1]
 */
(import.meta as { env?: unknown }).env ??= { DEV: false };
import { writeFileSync } from 'node:fs';
import { CITIES_V2 } from '../../src/data/cities_v2.ts';
import { BATTLEFIELDS } from '../../src/data/Battlefields.ts';
import { FACTIONS } from '../../src/data/factions.ts';
import { roadRegistry } from '../../src/roads/RoadRegistry.ts';
import { CHRONICLE_MAINLINE } from '../../src/data/chronicle/ChronicleMainline.generated.ts';
import { CHRONICLE_CITY_OWNERSHIP as T } from '../../src/data/chronicle/ChronicleCityOwnership.ts';
import { resolveChronicleLeadFactionId, routeClaimHolds } from '../../src/data/chronicle/ChronicleDirector.ts';
import { buildChronicleLeg, findPathFromPoint, pruneRouteStopsOnTheWay } from '../../src/events/scriptMarchPath.ts';
import { getCityAnchoredGenerals } from '../../src/data/CityGeneralBridge.ts';
import { getCentenarianStageWindow } from '../../src/data/generalOnStage.ts';
import { FACTION_SPAN } from '../../src/data/FactionLifeYears.ts';
import { minDistanceToPolyline } from '../../src/core/DistanceUtils.ts';
import { LandSeaSystem } from '../../src/world/land-sea';

LandSeaSystem.isSeaAt = () => false;   // Node 无 Image（同 measure-march）
roadRegistry.initialize(CITIES_V2 as never);

const MIN_STUCK = Number(process.argv[2] ?? 1);
const RADIUS = 0.08;   // = PlayerQuestSystem.ROUTE_CLAIM_RADIUS_DEG
type P = { lat: number; lng: number };
const cities = CITIES_V2 as { id: string; name: string; lat: number; lng: number }[];
const cityMap = new Map<string, P & { name: string }>([
    ...cities.map((c) => [c.id, c] as [string, P & { name: string }]),
    ...BATTLEFIELDS.map((b) => [b.id, { name: b.name, lat: b.lat, lng: b.lng }] as [string, P & { name: string }]),
]);
const fName = new Map(FACTIONS.map((f) => [f.id, f.name]));
const evs = CHRONICLE_MAINLINE as any[];
const END = evs[evs.length - 1].year;

/** 据点 → 改写（战事 / 路过），按主线先后 */
const rew = new Map<string, { y: number; f: string; idx: number; route?: boolean }[]>();
function ownerAt(cityId: string, year: number, uptoIdx: number): string | undefined {
    let hit: readonly [number, string] | undefined;
    const rows = T[cityId] ?? [];
    for (const r of rows) if (r[0] < year || (r === rows[0] && r[0] <= year)) hit = r;
    let f = hit?.[1];
    const ty = hit?.[0] ?? -Infinity;
    for (const r of rew.get(cityId) ?? []) {
        if (r.idx > uptoIdx || r.y > year || r.y < ty) continue;
        if (r.route && !routeClaimHolds(cityId, { factionId: r.f, year: r.y }, year)) continue;
        f = r.f;
    }
    // 同 chronicleOwnershipAt 末段：势力已由已演场次收场灭亡、或不在存续年内 → 归文化
    const span = f ? FACTION_SPAN[f] : undefined;
    if (f && (endedBy(f, uptoIdx) || (span && (year < span.start || year > span.end)))) return 'panshu';
    return f;
}
function endedBy(f: string, uptoIdx: number): boolean {
    for (let i = 0; i <= uptoIdx; i++) if (evs[i].factionEndsAfter === f) return true;
    return false;
}
function onStage(gid: string, year: number): boolean {
    const w = getCentenarianStageWindow(gid);
    return !!w && year >= w.from && year <= w.to;
}

function marchPath(idx: number): P[] {
    const ev = evs[idx];
    const b = ev.battle;
    const t = { lat: b.targetLat, lng: b.targetLng };
    const prev = idx > 0 ? evs[idx - 1] : null;
    const chained = !!(prev?.battle && (prev.leadGeneralId === ev.leadGeneralId || ev.fromPrevField));
    const occ = chained ? prev.battle.chronicleOccupyAfter : undefined;
    const from: P | undefined = (occ && cityMap.get(occ.cityId))
        || (chained ? { lat: prev.battle.targetLat, lng: prev.battle.targetLng } : undefined)
        || (b.chronicleFrom ? cityMap.get(b.chronicleFrom) : undefined);
    if (!from) return [];
    const via = (b.routeVia ?? []).filter((w: P) => Number.isFinite(w?.lat) && Number.isFinite(w?.lng));
    let kept = via;
    try { kept = pruneRouteStopsOnTheWay(from, via, { ...t, leg: b.routeFinalLeg }).kept; } catch { /* 同 measure-march：保留原途经 */ }
    const out: P[] = [];
    let cur: P = { lat: from.lat, lng: from.lng };
    for (const wp of [...kept, { ...t, leg: b.routeFinalLeg }]) {
        let path: P[] | null = null;
        try {
            if (wp.leg) path = buildChronicleLeg(cur, wp, wp.leg);
            if (!path || path.length < 2) path = findPathFromPoint(cur, wp);
        } catch { path = null; }
        if (!path || path.length < 2) path = [cur, { lat: wp.lat, lng: wp.lng }];
        out.push(...path);
        cur = { lat: wp.lat, lng: wp.lng };
    }
    return out;
}

type Claim = { idx: number; ev: string; title: string; year: number; cityId: string; city: string; was: string; to: string };
const claims: Claim[] = [];
for (let idx = 0; idx < evs.length; idx++) {
    const ev = evs[idx];
    const b = ev.battle;
    if (!b) continue;
    const mine = resolveChronicleLeadFactionId(ev, ev.leadGeneralId);
    if (!mine) continue;
    const reserved = new Set([b.targetCityId, b.chronicleCity?.cityId, b.chronicleOccupyAfter?.cityId, ...(b.chronicleCitiesAfter ?? []).map((c: any) => c.cityId)]);
    const legs: P[][] = [marchPath(idx)];
    // 战后进占：战场 → 进占据点（PlayerQuestSystem.tickChronicleOccupy 同样沿途改旗）
    if (b.chronicleOccupyAfter && cityMap.get(b.chronicleOccupyAfter.cityId)) {
        try { legs.push(findPathFromPoint({ lat: b.targetLat, lng: b.targetLng }, cityMap.get(b.chronicleOccupyAfter.cityId)!) ?? []); } catch { /* 无路 */ }
    }
    for (const path of legs) {
        if (path.length < 2) continue;
        for (const c of cities) {
            if (reserved.has(c.id)) continue;
            if (minDistanceToPolyline(c, path) > RADIUS) continue;
            const was = ownerAt(c.id, ev.year, idx - 1);
            if (!was || was === mine) continue;
            if (getCityAnchoredGenerals(c.id).some((g) => g.factionId === was && onStage(g.generalId, ev.year))) continue;
            claims.push({ idx, ev: ev.id, title: ev.title, year: ev.year, cityId: c.id, city: c.name, was, to: mine });
            (rew.get(c.id) ?? rew.set(c.id, []).get(c.id)!).push({ y: ev.year, f: mine, idx, route: true });
        }
    }
    // 本场战后结算（战事改写），排在路过之后
    for (const c of [...(b.chronicleCity ? [b.chronicleCity] : []), ...(b.chronicleCitiesAfter ?? []), ...(b.chronicleOccupyAfter ? [b.chronicleOccupyAfter] : [])]) {
        (rew.get(c.cityId) ?? rew.set(c.cityId, []).get(c.cityId)!).push({ y: ev.year, f: c.after, idx });
    }
}

// 每次改旗卡到哪年：下一条表项（年份 > 改旗年）、或之后的改写，取早者
const lines: string[] = [];
const rows: object[] = [];
for (const c of claims) {
    const nextRow = (T[c.cityId] ?? []).find((r) => r[0] > c.year);
    const nextRew = (rew.get(c.cityId) ?? []).find((r) => r.idx > c.idx);
    // 现行规则（ChronicleDirector.routeClaimHolds）：本场打完后的次年回表；表里下一次易手正好归改旗方才保持到那年（离线按主线年份算，不模拟本场跨年）
    const holdTo = nextRow && nextRow[1] === c.to ? nextRow[0] : c.year;
    const until = Math.min(holdTo, nextRew?.y ?? END, END);
    const stuck = until - c.year;
    // 这段时间表里本该是谁（不含改写）
    const should = new Set<string>();
    for (const r of T[c.cityId] ?? []) if (r[0] <= until && r[0] >= c.year - 1000) should.add(r[1]);
    let tableNow: string | undefined;
    for (const r of T[c.cityId] ?? []) if (r[0] <= c.year) tableNow = r[1];
    if (stuck < MIN_STUCK) continue;
    const by = nextRew && nextRew.y <= (nextRow?.[0] ?? Infinity) ? `主线改写(${evs[nextRew.idx].id})` : nextRow ? `表项${nextRow[0]}` : '主线终点';
    lines.push(`${c.ev}\t${c.year}\t${c.title}\t${c.cityId}\t${c.city}\t${fName.get(c.was) ?? c.was}→${fName.get(c.to) ?? c.to}\t卡到${until}(${by})\t${stuck}年\t表当年=${fName.get(tableNow ?? '') ?? tableNow}`);
    rows.push({ ...c, until, by, stuck, tableNow, nextRow });
}
writeFileSync('tools/chronicle/_route-claim-stuck.json', JSON.stringify(rows, null, 1));
console.log(`路过改旗共 ${claims.length} 次；卡住 ≥${MIN_STUCK} 年的 ${lines.length} 次`);
console.log(lines.join('\n'));
