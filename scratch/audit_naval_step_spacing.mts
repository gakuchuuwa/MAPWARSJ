// @ts-nocheck
import { SEA_ROUTE_DATA } from '../src/data/VectorSeaRouteData';

const feats = (SEA_ROUTE_DATA as any).features ?? [];
const gaps: number[] = [];
for (const f of feats) {
    const g = f.geometry;
    const lines = g.type === 'LineString' ? [g.coordinates] : g.coordinates;
    for (const line of lines) {
        for (let i = 1; i < line.length; i++) {
            const [x0, y0] = line[i - 1], [x1, y1] = line[i];
            gaps.push(Math.hypot(y1 - y0, x1 - x0));
        }
    }
}
gaps.sort((a, b) => a - b);
const q = (p: number) => gaps[Math.floor(gaps.length * p)];
console.log(`海路航段数 ${feats.length}，相邻顶点间距（度）：`);
console.log(`  中位 ${q(0.5).toFixed(4)} | p75 ${q(0.75).toFixed(4)} | p90 ${q(0.9).toFixed(4)} | p99 ${q(0.99).toFixed(4)} | 最大 ${gaps[gaps.length-1].toFixed(4)}`);

const SPEED = 0.2 * 1.2;            // UNIFIED_MARCH_SPEED × SEA_SPEED_MULTIPLIER
const OMEGA = 120 * Math.PI / 180;  // Army.NAVAL_TURN_RATE_RAD_S（2026-09-01 起 120°/s）
const minTurnRadius = SPEED / OMEGA * 1.25;
console.log(`\n海上速度 ${SPEED} 度/游戏秒，转弯角速度 ${(OMEGA).toFixed(3)} rad/s`);
console.log(`最小转弯半径 = ${minTurnRadius.toFixed(4)} 度 ≈ ${(minTurnRadius*111).toFixed(0)} km`);
// 验收：最小转弯半径必须远小于航段中位间距，否则船对不准下一个路点 → 常年低速偏航（一颤一颤）
const median = q(0.5);
if (minTurnRadius <= median * 0.4) {
    console.log(`  ✅ 转弯半径 ${minTurnRadius.toFixed(3)}° ≤ 航段中位 ${median.toFixed(3)}° 的 40%，船能贴合航线`);
} else {
    console.log(`  🔴 转弯半径 ${minTurnRadius.toFixed(3)}° 相对航段中位 ${median.toFixed(3)}° 过大 —— 船会常年偏航减速，调高 Army.NAVAL_TURN_RATE_RAD_S`);
}
console.log(`（到达判定只用本帧步距，不再用转弯半径当捕获半径 —— 用它会让 ${(gaps.filter(g => g <= minTurnRadius).length / gaps.length * 100).toFixed(1)}% 的路点靠瞬移通过）`);
