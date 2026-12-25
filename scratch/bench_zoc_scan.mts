// @ts-nocheck
/**
 * ZOC 找敌城：全表线性扫 vs 空间索引（2026-09-03 修「行军卡」时建立）。
 *
 * 背景：findHostileCityNear 原来逐帧扫全部 1027 座城，而它在 LegionManager.update
 * 的**每军团循环**里被调 —— 99 军团 × 1027 城 = 10 万次距离计算/帧。
 * 项目里早就有 SpatialRegistry.getCitiesInRadius，但**零调用**。
 *
 * 这个脚本用真实城池坐标同时验两件事：① 结果完全一致 ② 到底快多少。
 * 跑法：npm run legion:zoc-bench
 */
import { CITIES_V2 } from '../src/data/cities_v2';
import { SpatialRegistry } from '../src/world/SpatialRegistry';
import { getEuclideanDistance } from '../src/core/DistanceUtils';

const ZOC = 0.15;
const cities = CITIES_V2.map((c: any) => ({
    id: c.id, factionId: c.factionId || 'neutral',
    lat: c.lat ?? c.latitude, lng: c.lng ?? c.longitude,
}));
console.log(`城池 ${cities.length} 座`);

const reg = SpatialRegistry.getInstance();
reg.clearCityRegistry();
for (const c of cities) reg.registerCity(c.lat, c.lng, c.factionId, c.id);

const armies: any[] = [];
for (let i = 0; i < 99; i++) {
    const c = cities[(i * 97) % cities.length];
    armies.push({ lat: c.lat + (Math.random() - 0.5) * 2, lng: c.lng + (Math.random() - 0.5) * 2, faction: 'X' });
}

function linear(pos: any) {
    let nearest: any = null, min = Infinity;
    for (const city of cities) {
        if (!city.factionId || city.factionId === pos.faction) continue;
        const d = getEuclideanDistance(pos, { lat: city.lat, lng: city.lng });
        if (d <= ZOC && d < min) { min = d; nearest = city; }
    }
    return nearest;
}
function indexed(pos: any) {
    let nearest: any = null, min = Infinity;
    for (const city of reg.getCitiesInRadius(pos.lat, pos.lng, ZOC)) {
        if (!city.factionId || city.factionId === pos.faction) continue;
        const d = getEuclideanDistance(pos, { lat: city.lat, lng: city.lng });
        if (d <= ZOC && d < min) { min = d; nearest = city; }
    }
    return nearest;
}

let mismatch = 0;
for (const a of armies) if ((linear(a)?.id ?? null) !== (indexed(a)?.id ?? null)) mismatch++;
console.log(mismatch === 0 ? '✅ 两种实现结果完全一致' : `🔴 结果不一致 ${mismatch}/99`);

function bench(fn: any, label: string) {
    for (let w = 0; w < 20; w++) for (const a of armies) fn(a);
    const N = 60;
    const t = performance.now();
    for (let f = 0; f < N; f++) for (const a of armies) fn(a);
    const ms = performance.now() - t;
    console.log(`${label}：${N} 帧 × 99 军团 = ${ms.toFixed(1)}ms，单帧 ${(ms / N).toFixed(2)}ms`);
    return ms / N;
}
const a = bench(linear, '全表线性扫（旧）');
const b = bench(indexed, '空间索引（现行）');
console.log(`\n单帧提速 ${(a / b).toFixed(1)} 倍，每帧省 ${(a - b).toFixed(2)}ms`);

const t2 = performance.now();
for (let i = 0; i < 100; i++) {
    reg.clearCityRegistry();
    for (const c of cities) reg.registerCity(c.lat, c.lng, c.factionId, c.id);
}
console.log(`refreshCityRegistry 单次重建 ${((performance.now() - t2) / 100).toFixed(2)}ms —— 旧代码每次 updateCity（含改兵力）都触发，现已改成每帧至多一次`);

process.exit(mismatch === 0 ? 0 : 1);
