/**
 * 全书主线逐场行军实测（2026-11-26 UU）。
 * 只测数、不改库。寻路只用 buildChronicleLeg / findPathFromPoint。
 *
 * 跑法：npx tsx --import ./tools/sim-preload.mjs tools/chronicle/measure-march.mts
 */
(import.meta as { env?: unknown }).env ??= { DEV: false };
import { writeFileSync, renameSync } from 'node:fs';
import { CITIES_V2 } from '../../src/data/cities_v2.ts';
import { BATTLEFIELDS } from '../../src/data/Battlefields.ts';
import { roadRegistry } from '../../src/roads/RoadRegistry.ts';
import { CHRONICLE_MAINLINE } from '../../src/data/chronicle/ChronicleMainline.generated.ts';
import { PLAYER_SPEED_TIERS, SEA_SPEED_MULTIPLIER } from '../../src/config/GameConfig.ts';
import { buildChronicleLeg, findPathFromPoint, pruneRouteStopsOnTheWay } from '../../src/events/scriptMarchPath.ts';
import { LandSeaSystem } from '../../src/world/land-sea';
import { checkMarchDetourGate, partitionHits } from './hardGates.mts';

// Node 无 Image：与 scratch/bb_gua_*.mts 同口径，关闭海陆掩膜闸（仅影响入路 straightCrossesSea）
LandSeaSystem.isSeaAt = () => false;

roadRegistry.initialize(CITIES_V2 as never);
/** UU20：出发点可为 bf_*，按 Battlefields 取坐标 */
const cityMap = new Map<string, { id: string; name: string; lat: number; lng: number }>([
    ...CITIES_V2.map((c) => [c.id, c] as [string, { id: string; name: string; lat: number; lng: number }]),
    ...BATTLEFIELDS.map((b) => [b.id, { id: b.id, name: b.name, lat: b.lat, lng: b.lng }] as [string, { id: string; name: string; lat: number; lng: number }]),
]);

/** 与 scriptMarchPath.lenDeg 同口径（度），再 ×111 → km */
function lenDeg(path: readonly { lat: number; lng: number }[]): number {
    let s = 0;
    for (let i = 1; i < path.length; i++) {
        const cos = Math.cos((path[i].lat * Math.PI) / 180);
        s += Math.hypot(path[i].lat - path[i - 1].lat, (path[i].lng - path[i - 1].lng) * cos);
    }
    return s;
}
const degToKm = (d: number) => d * 111;
const straightKm = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => degToKm(lenDeg([a, b]));
/** 点到 a→b 线段的平面近似垂直距（km）；🔴 [2026-11-27 UU27] 跳点走廊门禁 */
function crossTrackKm(p: { lat: number; lng: number }, a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
    const cos = Math.cos((a.lat * Math.PI) / 180);
    const ax = a.lng * 111 * cos, ay = a.lat * 111;
    const bx = b.lng * 111 * cos, by = b.lat * 111;
    const px = p.lng * 111 * cos, py = p.lat * 111;
    const abx = bx - ax, aby = by - ay;
    const apx = px - ax, apy = py - ay;
    const ab2 = abx * abx + aby * aby;
    if (ab2 < 1) return Math.hypot(apx, apy);
    let t = (apx * abx + apy * aby) / ab2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + t * abx), py - (ay + t * aby));
}

/** 陆：UNIFIED_MARCH_SPEED；海：× SEA_SPEED_MULTIPLIER。不含地形/编成倍率。 */
const LAND_DEG_PER_SEC = PLAYER_SPEED_TIERS.UNIFIED_MARCH_SPEED; // 0.2 · GameConfig.ts:549
const SEA_DEG_PER_SEC = LAND_DEG_PER_SEC * SEA_SPEED_MULTIPLIER; // 0.24 · GameConfig.ts:557；Army.ts:183

type SegOut = {
    fromLabel: string;
    toLabel: string;
    mode: 'land' | 'sea' | 'mixed' | 'straight_fallback';
    pathPoints: number;
    km: number;
    landKm: number;
    seaKm: number;
    sec: number;
    landSec: number;
    seaSec: number;
    straightKm: number;
    detourRatio: number | null;
    pathFailed: boolean;
    backtrack: boolean;
};

type EvOut = {
    id: string;
    title: string;
    act: number;
    chapter: number;
    year: number;
    season: number;
    leadGeneralId: string;
    chained: boolean;
    from: { kind: 'city' | 'prev_battlefield' | 'missing'; id?: string; lat: number; lng: number };
    totalKm: number;
    landKm: number;
    seaKm: number;
    totalSec: number;
    landSec: number;
    seaSec: number;
    segments: SegOut[];
    flags: { pathFailed: boolean; detourOver2x: boolean; backtrack: boolean; wholeBacktrack?: boolean };
    wholeJourney?: { straightKm: number; riseKm: number; ratio: number | null };
};

function pathModeStats(path: Array<{ lat: number; lng: number; sea?: boolean }>) {
    let landDeg = 0;
    let seaDeg = 0;
    for (let i = 1; i < path.length; i++) {
        const a = path[i - 1];
        const b = path[i];
        const d = lenDeg([a, b]);
        // 段上任一点标 sea 即计海（与军团 currentLegSea 同向）
        if (a.sea || b.sea) seaDeg += d;
        else landDeg += d;
    }
    return { landDeg, seaDeg, totalDeg: landDeg + seaDeg };
}

function detectBacktrack(path: Array<{ lat: number; lng: number }>, start: { lat: number; lng: number }, end: { lat: number; lng: number }): boolean {
    if (path.length < 4) return false;
    // 沿折线累计「到终点的直线距离」若出现大幅回升（比此前最小值多出 >40km），判回头
    let minToEnd = Infinity;
    let rose = 0;
    for (const p of path) {
        const d = straightKm(p, end);
        if (d < minToEnd) {
            minToEnd = d;
            rose = 0;
        } else if (d > minToEnd + 40) {
            rose = Math.max(rose, d - minToEnd);
        }
    }
    // 另：路径中段比起点更远离终点，且又折回靠近起点超过 80km
    const mid = path[Math.floor(path.length / 2)];
    const midBack = straightKm(mid, start) < straightKm(start, end) * 0.35 && straightKm(path[path.length - 1], end) < 30;
    return rose > 80 || (midBack && straightKm(mid, end) > straightKm(start, end) * 0.7);
}

const evList = CHRONICLE_MAINLINE as any[];
const events: EvOut[] = [];
const failList: Array<{ id: string; title: string; reason: string }> = [];
const detourList: Array<{ id: string; title: string; ratio: number; km: number; straight: number }> = [];
const backList: Array<{ id: string; title: string; seg: string }> = [];
const wholeBackList: Array<{ id: string; title: string; totalKm: number; straightKm: number; riseKm: number }> = [];

for (let idx = 0; idx < evList.length; idx++) {
    const ev = evList[idx];
    const b = ev.battle;
    if (!b) continue;
    const t = { lat: b.targetLat as number, lng: b.targetLng as number };
    const prev = idx > 0 ? evList[idx - 1] : null;
    // 🔴 [2026-11-27 定稿 R3.1] 同将或 fromPrevField → 续行；restart／年差断开已废除
    if ((ev as { restart?: unknown }).restart) {
        failList.push({ id: ev.id, title: ev.title, reason: '残留 restart 字段（已废除）' });
    }
    const chained = !!(prev && prev.battle && (
        prev.leadGeneralId === ev.leadGeneralId || !!ev.fromPrevField
    ));
    const fromCity = b.chronicleFrom ? cityMap.get(b.chronicleFrom) : null;
    const occupation = chained ? prev.battle.chronicleOccupyAfter : undefined;
    const occupiedCity = occupation ? cityMap.get(occupation.cityId) : undefined;
    let from: EvOut['from'];
    if (occupiedCity) {
        from = { kind: 'city', id: occupiedCity.id, lat: occupiedCity.lat, lng: occupiedCity.lng };
    } else if (chained) {
        from = {
            kind: 'prev_battlefield',
            id: prev.battle?.battleId,
            lat: prev.battle.targetLat,
            lng: prev.battle.targetLng,
        };
    } else if (fromCity) {
        from = { kind: 'city', id: fromCity.id, lat: fromCity.lat, lng: fromCity.lng };
    } else {
        from = { kind: 'missing', lat: t.lat, lng: t.lng };
        failList.push({ id: ev.id, title: ev.title, reason: '无出发点（缺 chronicleFrom 且非连战）' });
    }

    const fromPt = { lat: from.lat, lng: from.lng };
    const viaRaw = ((b.routeVia ?? []) as Array<{ name: string; lat: number; lng: number; leg?: any }>)
        .filter((wp) => Number.isFinite(wp?.lat) && Number.isFinite(wp?.lng));
    let kept = viaRaw;
    try {
        kept = pruneRouteStopsOnTheWay(fromPt, viaRaw, { ...t, leg: b.routeFinalLeg }).kept;
    } catch (err) {
        failList.push({ id: ev.id, title: ev.title, reason: `pruneRouteStops 抛错：${(err as Error).message}` });
    }
    const wps = [...kept, { name: b.targetName || '战场', lat: t.lat, lng: t.lng, leg: b.routeFinalLeg }];

    const segments: SegOut[] = [];
    let cur = fromPt;
    let curLabel = from.kind === 'city' ? (occupiedCity?.name ?? fromCity?.name ?? from.id ?? '出发') : chained ? '上一战场' : '出发';
    let totalLandDeg = 0;
    let totalSeaDeg = 0;
    let anyFail = false;
    let anyDetour = false;
    let anyBack = false;
    let worstDetour: { ratio: number; km: number; straight: number } | null = null;
    const fullPath: Array<{ lat: number; lng: number }> = [];

    try {
        for (const wp of wps) {
            if (!Number.isFinite(wp.lat) || !Number.isFinite(wp.lng)) {
                anyFail = true;
                failList.push({ id: ev.id, title: ev.title, reason: `途经点坐标无效：${wp.name}` });
                continue;
            }
            const to = { lat: wp.lat, lng: wp.lng };
            const straight = straightKm(cur, to);
            // 🔴 [2026-11-27 UU27] routeVia／leg hops 偏离 from→via 走廊：>300 warn；>500 fail（防串路）
            //    同将续行起点＝上一战场时 hops 仍按本场 from 城写，走廊测距会假阳 → 跳过
            if (!chained && wp.leg?.hops?.length) {
                for (const h of wp.leg.hops) {
                    const hopPt = cityMap.get(h.id) ?? ('lat' in h && 'lng' in h ? h as { lat: number; lng: number } : null);
                    if (!hopPt || !Number.isFinite(hopPt.lat) || !Number.isFinite(hopPt.lng)) continue;
                    const off = crossTrackKm(hopPt, cur, to);
                    if (off > 500) {
                        anyFail = true;
                        failList.push({
                            id: ev.id,
                            title: ev.title,
                            reason: `跳点「${(h as any).name ?? h.id}」偏离 ${curLabel}→${wp.name} 走廊 ${off.toFixed(0)} km > 500`,
                        });
                    } else if (off > 300) {
                        console.warn(
                            `⚠ ${ev.id} 跳点「${(h as any).name ?? h.id}」偏离 ${curLabel}→${wp.name} 走廊 ${off.toFixed(0)} km > 300`,
                        );
                    }
                }
            }
            let path: Array<{ lat: number; lng: number; sea?: boolean }> | null = null;
            let usedFallback = false;
            try {
                if (wp.leg) path = buildChronicleLeg(cur, to, wp.leg);
                if (!path || path.length < 2) path = findPathFromPoint(cur, to);
            } catch (err) {
                path = null;
                failList.push({ id: ev.id, title: ev.title, reason: `寻路抛错：${curLabel} → ${wp.name}（${(err as Error).message}）` });
            }
            if (!path || path.length < 2 || path.some((p) => !Number.isFinite(p?.lat) || !Number.isFinite(p?.lng))) {
                path = [cur, to];
                usedFallback = true;
                anyFail = true;
                failList.push({ id: ev.id, title: ev.title, reason: `寻路失败：${curLabel} → ${wp.name}` });
            }

            const { landDeg, seaDeg } = pathModeStats(path);
            const landKm = degToKm(landDeg);
            const seaKm = degToKm(seaDeg);
            const km = landKm + seaKm;
            const landSec = landDeg / LAND_DEG_PER_SEC;
            const seaSec = seaDeg / SEA_DEG_PER_SEC;
            const sec = landSec + seaSec;
            const ratio = straight > 0.5 ? km / straight : null;
            const back = detectBacktrack(path, cur, to);
            if (ratio != null && ratio > 2) {
                anyDetour = true;
                if (!worstDetour || ratio > worstDetour.ratio) worstDetour = { ratio, km, straight };
            }
            if (back) {
                anyBack = true;
                backList.push({ id: ev.id, title: ev.title, seg: `${curLabel} → ${wp.name}` });
            }

            let mode: SegOut['mode'] = 'land';
            if (usedFallback) mode = 'straight_fallback';
            else if (seaKm > 0 && landKm > 0) mode = 'mixed';
            else if (seaKm > 0) mode = 'sea';

            segments.push({
                fromLabel: curLabel,
                toLabel: wp.name,
                mode,
                pathPoints: path.length,
                km: +km.toFixed(2),
                landKm: +landKm.toFixed(2),
                seaKm: +seaKm.toFixed(2),
                sec: +sec.toFixed(2),
                landSec: +landSec.toFixed(2),
                seaSec: +seaSec.toFixed(2),
                straightKm: +straight.toFixed(2),
                detourRatio: ratio == null ? null : +ratio.toFixed(3),
                pathFailed: usedFallback,
                backtrack: back,
            });

            totalLandDeg += landDeg;
            totalSeaDeg += seaDeg;
            for (const pt of path) {
                const last = fullPath[fullPath.length - 1];
                if (!last || Math.abs(last.lat - pt.lat) > 1e-6 || Math.abs(last.lng - pt.lng) > 1e-6) {
                    fullPath.push({ lat: pt.lat, lng: pt.lng });
                }
            }
            cur = to;
            curLabel = wp.name;
        }
    } catch (err) {
        anyFail = true;
        failList.push({ id: ev.id, title: ev.title, reason: `整场抛错：${(err as Error).message}` });
    }

    if (worstDetour) {
        detourList.push({
            id: ev.id,
            title: ev.title,
            ratio: +worstDetour.ratio.toFixed(3),
            km: +worstDetour.km.toFixed(1),
            straight: +worstDetour.straight.toFixed(1),
        });
    }

    const landKm = degToKm(totalLandDeg);
    const seaKm = degToKm(totalSeaDeg);
    const totalKm = +(landKm + seaKm).toFixed(2);
    const wholeStraightKm = straightKm(fromPt, t);
    let minToEnd = Infinity;
    let wholeRiseKm = 0;
    for (const p of fullPath) {
        const d = straightKm(p, t);
        if (d < minToEnd) minToEnd = d;
        else if (d - minToEnd > wholeRiseKm) wholeRiseKm = d - minToEnd;
    }
    const wholeBack = wholeRiseKm > 300 || (wholeStraightKm > 50 && totalKm > wholeStraightKm * 3 && totalKm - wholeStraightKm > 400);

    if (wholeBack) {
        wholeBackList.push({
            id: ev.id,
            title: ev.title,
            totalKm,
            straightKm: +wholeStraightKm.toFixed(1),
            riseKm: +wholeRiseKm.toFixed(1),
        });
    }
    events.push({
        id: ev.id,
        title: ev.title,
        act: ev.chapter?.act ?? 0,
        chapter: ev.chapter?.no ?? 0,
        year: ev.year,
        season: ev.season,
        leadGeneralId: ev.leadGeneralId,
        chained,
        from,
        totalKm,
        landKm: +landKm.toFixed(2),
        seaKm: +seaKm.toFixed(2),
        totalSec: +((totalLandDeg / LAND_DEG_PER_SEC) + (totalSeaDeg / SEA_DEG_PER_SEC)).toFixed(2),
        landSec: +(totalLandDeg / LAND_DEG_PER_SEC).toFixed(2),
        seaSec: +(totalSeaDeg / SEA_DEG_PER_SEC).toFixed(2),
        segments,
        flags: { pathFailed: anyFail, detourOver2x: anyDetour, backtrack: anyBack, wholeBacktrack: wholeBack },
        wholeJourney: {
            straightKm: +wholeStraightKm.toFixed(1),
            riseKm: +wholeRiseKm.toFixed(1),
            ratio: wholeStraightKm > 50 ? +(totalKm / wholeStraightKm).toFixed(3) : null,
        },
    });
}

// 章汇总
const chapterMap = new Map<string, { act: number; chapter: number; count: number; totalKm: number; totalSec: number }>();
for (const e of events) {
    const k = `${e.act}-${e.chapter}`;
    const row = chapterMap.get(k) ?? { act: e.act, chapter: e.chapter, count: 0, totalKm: 0, totalSec: 0 };
    row.count++;
    row.totalKm += e.totalKm;
    row.totalSec += e.totalSec;
    chapterMap.set(k, row);
}
const chapters = [...chapterMap.values()].sort((a, b) => a.act - b.act || a.chapter - b.chapter);

const meta = {
    generatedAt: new Date().toISOString(),
    eventCount: events.length,
    speed: {
        landDegPerSec: LAND_DEG_PER_SEC,
        seaDegPerSec: SEA_DEG_PER_SEC,
        kmPerDeg: 111,
        landKmPerSec: LAND_DEG_PER_SEC * 111,
        seaKmPerSec: SEA_DEG_PER_SEC * 111,
        source: {
            UNIFIED_MARCH_SPEED: 'src/config/GameConfig.ts PLAYER_SPEED_TIERS.UNIFIED_MARCH_SPEED (=0.2 度/游戏秒)',
            SEA_SPEED_MULTIPLIER: 'src/config/GameConfig.ts SEA_SPEED_MULTIPLIER (=1.2)；Army.ts NAVAL_BASE_SEA_SPEED',
            pathKm: 'src/events/scriptMarchPath.ts lenDeg×111',
            note: '秒数按基速折算，不含地形倍率与编成最慢兵种倍率',
        },
    },
    failCount: failList.length,
    detourOver2xCount: detourList.length,
    backtrackCount: backList.length,
    wholeBacktrackCount: wholeBackList.length,
};

/** 🔴 [2026-11-29 主人令] 输出文件被占用时不再整趟白跑：先写临时文件再改名；改名失败则写时间戳副本并返回实际路径 */
function writeTextSafe(path: string, text: string): string {
    const tmp = `${path}.tmp-${process.pid}`;
    writeFileSync(tmp, text, 'utf8');
    try {
        renameSync(tmp, path);
        return path;
    } catch {
        const alt = `${path}.${new Date().toISOString().replace(/[:.]/g, '-')}`;
        renameSync(tmp, alt);
        console.log(`⚠ 目标文件被占用，已改写到：${alt}`);
        return alt;
    }
}

const outJson = {
    meta,
    chapters: chapters.map((c) => ({
        ...c,
        totalKm: +c.totalKm.toFixed(1),
        totalSec: +c.totalSec.toFixed(1),
    })),
    failures: failList,
    detoursOver2x: detourList,
    backtracks: backList,
    wholeBacktracks: wholeBackList,
    events,
};

const jsonPath = writeTextSafe('剧本模式/99_GG任务与交付/UU交付_逐场行军实测_2026-11-26.json', JSON.stringify(outJson, null, 2));

const md: string[] = [
    '# UU 交付｜逐场行军实测（2026-11-26）',
    '',
    `> 全书 **${events.length}** 场。寻路：\`buildChronicleLeg\` / \`findPathFromPoint\`。`,
    `> 速度：陆 \`${LAND_DEG_PER_SEC}\` 度/游戏秒（\`GameConfig.ts\` \`UNIFIED_MARCH_SPEED\`），海 ×\`${SEA_SPEED_MULTIPLIER}\`（同文件 \`SEA_SPEED_MULTIPLIER\`；\`Army.ts\` 海速基准）。`,
    `> 里程：\`scriptMarchPath\` 的 \`lenDeg × 111\`。不含地形/编成倍率。`,
    `> 明细 JSON：\`${jsonPath}\``,
    '',
    '## 章汇总',
    '',
    '| 幕 | 章 | 场数 | 总里程 km | 总行军秒 |',
    '|---:|---:|---:|---:|---:|',
];
for (const c of chapters) {
    md.push(`| ${c.act} | ${c.chapter} | ${c.count} | ${c.totalKm.toFixed(1)} | ${c.totalSec.toFixed(1)} |`);
}
md.push('');
md.push(`全书合计：${events.reduce((s, e) => s + e.totalKm, 0).toFixed(1)} km / ${events.reduce((s, e) => s + e.totalSec, 0).toFixed(1)} 秒`);
md.push('');
md.push('## 寻路失败');
md.push('');
if (!failList.length) md.push('（无）');
else {
    md.push(`共 **${failList.length}** 条：`);
    for (const f of failList) md.push(`- \`${f.id}\` ${f.title}：${f.reason}`);
}
md.push('');
md.push('## 绕远超过直线 2 倍（按段最差）');
md.push('');
if (!detourList.length) md.push('（无）');
else {
    md.push(`共 **${detourList.length}** 场：`);
    md.push('| 事件 | 名称 | 倍率 | 沿路 km | 直线 km |');
    md.push('|---|---|---:|---:|---:|');
    for (const d of detourList.sort((a, b) => b.ratio - a.ratio)) {
        md.push(`| \`${d.id}\` | ${d.title} | ${d.ratio} | ${d.km} | ${d.straight} |`);
    }
}
md.push('');
md.push('## 疑似回头路');
md.push('');
if (!backList.length) md.push('（无）');
else {
    md.push(`共 **${backList.length}** 条：`);
    for (const b of backList) md.push(`- \`${b.id}\` ${b.title}：${b.seg}`);
}
md.push('');

md.push('## 全场大折返／绕远（起止直线复核）');
md.push('');
if (!wholeBackList.length) md.push('（无）');
else {
    md.push(`共 **${wholeBackList.length}** 场：`);
    for (const w of wholeBackList) md.push(`- \`${w.id}\` ${w.title}：全程 ${w.totalKm} km / 直线 ${w.straightKm} km（最大回升 ${w.riseKm} km）`);
}
md.push('');

const mdPath = writeTextSafe('剧本模式/99_GG任务与交付/UU交付_逐场行军实测_2026-11-26.md', md.join('\n'));
// 🔴 [2026-11-27 第30轮] 闸3：wholeBacktrack 硬拦；封章章 detour>2× 硬拦／未封章 WARN
const detourRatioById = new Map(detourList.map((d) => [d.id, d.ratio] as const));
const gate3Hits = [];
for (const e of events) {
    gate3Hits.push(...checkMarchDetourGate({
        eventId: e.id,
        chapterNo: e.chapter || undefined,
        detourOver2x: e.flags.detourOver2x,
        detourRatio: detourRatioById.get(e.id),
        wholeBacktrack: e.flags.wholeBacktrack,
    }));
}
const gate3 = partitionHits(gate3Hits);
if (gate3.warns.length) {
    console.warn(`⚠ 闸3 detour>2× 未封章 WARN（${gate3.warns.length}）：`);
    for (const w of gate3.warns.slice(0, 20)) console.warn('  ' + w);
}
if (gate3.errors.length) {
    console.error(`❌ 闸3 硬拦（${gate3.errors.length}）：`);
    for (const e of gate3.errors) console.error('  ' + e);
}

console.log(`events=${events.length} fail=${failList.length} detour2x=${detourList.length} backtrack=${backList.length} wholeBack=${wholeBackList.length}`);
console.log(`wrote ${jsonPath}`);
console.log(`wrote ${mdPath}`);
if (gate3.errors.length) process.exit(1);
