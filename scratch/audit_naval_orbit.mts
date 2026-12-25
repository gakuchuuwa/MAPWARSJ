// @ts-nocheck
/**
 * 海军绕圈验收（2026-09-05「海军在某个地点转两圈再走」的回归脚本）
 *
 * 跑法：npm run naval:orbit-audit
 *
 * 症状与根因见 Army.navalOrbitAngle 的注释。一句话：绕圈时距离**忽近忽远**，
 * 三道基于「距离」的脱出判据全部失灵（3 秒兜底的计时器被反复清零），
 * 所以改用「绕当前路点累计转过的角度」当主判据。
 *
 * 本脚本复刻 `Army.advanceNaval` 的逐帧逻辑，喂**真实海路折线**，对比修前/修后：
 *   · 修前：只有 捕获半径 / 掠过判定 / 3 秒兜底
 *   · 修后：加一条「累计转角 ≥ NAVAL_ORBIT_ANGLE_LIMIT 即判过点」
 *
 * 验收判据（任一不满足即失败）：
 *   ① 修后**最多绕圈数 < 0.75 圈**（看不到完整一圈；事件数不是判据——只要阈值>0 必然有达到阈值的事件）
 *   ② 修后总航行时间不比修前长（提前过点不该让航程变慢）
 *   ③ 脱出时离路点的距离在转弯半径量级内（不能变成「抄近路」跳过路点、偏离航线）
 *
 * 🔴 改 Army 里这几个常量后必须重跑：NAVAL_TURN_RATE_RAD_S / NAVAL_MIN_FORWARD_FACTOR /
 *    NAVAL_ORBIT_BAILOUT_SEC / NAVAL_ORBIT_ANGLE_LIMIT / NAVAL_FINAL_SNAP_DEG。
 */
import { SEA_ROUTE_DATA } from '../src/data/VectorSeaRouteData';

// —— 与 Army.ts / GameConfig 保持一致 ——
const SPEED = 0.2 * 1.2;                       // UNIFIED_MARCH_SPEED × SEA_SPEED_MULTIPLIER
const OMEGA = 120 * Math.PI / 180;             // NAVAL_TURN_RATE_RAD_S
const MIN_FWD = 0.12;                          // NAVAL_MIN_FORWARD_FACTOR
const BAILOUT_SEC = 3;                         // NAVAL_ORBIT_BAILOUT_SEC
const FINAL_SNAP = 0.02;                       // NAVAL_FINAL_SNAP_DEG
const ORBIT_ANGLE_LIMIT = Math.PI * 1.2;       // NAVAL_ORBIT_ANGLE_LIMIT（修后新增，0.6 圈）
const R = SPEED / OMEGA * 1.25;                // minTurnRadius
const DT = 1 / 30;
const T_MAX = 3000;

function runRoute(pts, useAngleRule) {
    let pos = { lat: pts[0].lat, lng: pts[0].lng };
    const queue = pts.slice(1);
    let dest = queue.shift();
    let heading = null, orbitSec = 0, prevDist = null, prevBearing = null, orbitAngle = 0;
    let t = 0;
    const spins = [];          // 绕圈事件（脱出时已累计 ≥0.75 圈）
    const bailDists = [];      // 因累计转角脱出时，离路点多远
    let maxLaps = 0;           // 🔴 独立统计：所有过点时刻的累计圈数峰值，不能只在 spins 里取
    let wp = 1;
    while (t < T_MAX && dest) {
        const dx = dest.lat - pos.lat, dy = dest.lng - pos.lng;
        const distToNext = Math.hypot(dx, dy);
        const moveDist = SPEED * DT;
        if (distToNext <= 1e-6) { dest = queue.shift(); wp++; prevDist = null; prevBearing = null; orbitAngle = 0; orbitSec = 0; continue; }

        const targetHeading = Math.atan2(dy, dx);
        if (heading === null) heading = targetHeading;
        if (prevBearing !== null) {
            let bd = targetHeading - prevBearing;
            while (bd <= -Math.PI) bd += Math.PI * 2;
            while (bd > Math.PI) bd -= Math.PI * 2;
            orbitAngle += bd;
        }
        prevBearing = targetHeading;

        let diff = targetHeading - heading;
        while (diff <= -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        const maxTurn = OMEGA * DT;
        const turn = Math.max(-maxTurn, Math.min(maxTurn, diff));
        heading += turn;
        const rem = Math.abs(diff - turn);
        const advance = moveDist * (MIN_FWD + (1 - MIN_FWD) * Math.max(0, Math.cos(rem)));

        const isFinal = queue.length === 0;
        const capture = Math.max(1e-6, moveDist, isFinal ? FINAL_SNAP : 0);
        const laps = Math.abs(orbitAngle) / (Math.PI * 2);
        const nextWp = (viaAngle) => {
            if (laps > maxLaps) maxLaps = laps;
            if (laps >= 0.75) spins.push({ wp, laps: +laps.toFixed(1) });
            if (viaAngle) bailDists.push(distToNext);
            dest = queue.shift(); wp++;
            prevDist = null; prevBearing = null; orbitAngle = 0; orbitSec = 0;
        };

        if (distToNext <= capture) {
            pos = { ...dest };
            nextWp(false);
        } else if (useAngleRule && Math.abs(orbitAngle) >= ORBIT_ANGLE_LIMIT) {
            nextWp(true);
        } else {
            const receding = prevDist !== null && distToNext > prevDist;
            if (receding && distToNext <= R) {
                nextWp(false);
            } else {
                const notCloser = prevDist !== null && distToNext >= prevDist - 1e-9;
                if (notCloser && orbitSec + DT >= BAILOUT_SEC) nextWp(false);
                else { orbitSec = notCloser ? orbitSec + DT : 0; prevDist = distToNext; }
            }
        }
        if (dest) { pos.lat += Math.cos(heading) * advance; pos.lng += Math.sin(heading) * advance; }
        t += DT;
    }
    return { done: !dest, t, spins, bailDists, maxLaps };
}

const feats = (SEA_ROUTE_DATA as any).features ?? [];
const routes = [];
for (const f of feats) {
    const g = f.geometry;
    const lines = g.type === 'LineString' ? [g.coordinates] : g.coordinates;
    for (const line of lines) {
        if (line.length < 3) continue;
        routes.push({ name: f.properties?.name ?? '(无名)', pts: line.map(([x, y]) => ({ lat: y, lng: x })) });
    }
}

const sum = (a) => a.reduce((p, c) => p + c, 0);
const tally = (useAngleRule) => {
    let spinRoutes = 0, spinEvents = 0, maxLaps = 0, totalTime = 0, unfinished = 0;
    const bail = [];
    for (const r of routes) {
        const res = runRoute(r.pts, useAngleRule);
        totalTime += res.t;
        if (!res.done) unfinished++;
        maxLaps = Math.max(maxLaps, res.maxLaps);
        if (res.spins.length) { spinRoutes++; spinEvents += res.spins.length; }
        bail.push(...res.bailDists);
    }
    return { spinRoutes, spinEvents, maxLaps, totalTime, unfinished, bail };
};

const before = tally(false);
const after = tally(true);

console.log(`真实海路 ${routes.length} 条 | 最小转弯半径 R=${R.toFixed(4)}° (≈${(R * 111).toFixed(0)}km)\n`);
const row = (n, v) => `${n.padEnd(22)} ${String(v.spinRoutes).padStart(6)} ${String(v.spinEvents).padStart(8)} ${v.maxLaps.toFixed(1).padStart(8)} ${v.totalTime.toFixed(0).padStart(10)}`;
console.log('                        绕圈航线  绕圈次数  最多圈数   总航时(s)');
console.log(row('修前（仅距离判据）', before));
console.log(row('修后（+累计转角）', after));

const okSpin = after.maxLaps < 0.75;
const okTime = after.totalTime <= before.totalTime * 1.02;
const maxBail = after.bail.length ? Math.max(...after.bail) : 0;
const okBail = maxBail <= R * 2.5;
console.log('');
console.log(`① 最多绕圈数 <0.75：${okSpin ? '✅' : '🔴'} ${before.maxLaps.toFixed(1)} 圈 → ${after.maxLaps.toFixed(1)} 圈`);
console.log(`② 航程不变慢：  ${okTime ? '✅' : '🔴'} ${before.totalTime.toFixed(0)}s → ${after.totalTime.toFixed(0)}s（${((after.totalTime / before.totalTime - 1) * 100).toFixed(1)}%）`);
console.log(`③ 不抄近路：    ${okBail ? '✅' : '🔴'} 因转角脱出 ${after.bail.length} 次，离路点最远 ${maxBail.toFixed(3)}° (≈${(maxBail * 111).toFixed(0)}km) ≤ 2.5R=${(R * 2.5).toFixed(3)}°`);
if (before.unfinished || after.unfinished) console.log(`⚠ 未走完的航线：修前 ${before.unfinished} 条 / 修后 ${after.unfinished} 条`);

const pass = okSpin && okTime && okBail;
console.log('\n' + (pass ? '✅ 验收通过' : '🔴 验收未通过'));
process.exit(pass ? 0 : 1);
