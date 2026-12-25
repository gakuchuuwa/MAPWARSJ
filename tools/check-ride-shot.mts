/**
 * 弓骑边跑边射的自检：一名弓骑被长枪兵追砍，直接推进 Scene13WarLayer 的真实 step，不开画面。
 *   ① 背后有墙：不许在原地跑；② 被砍的同时又被弓手射：不许跑成一截截碎步。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-ride-shot.mts
 */
import assert from 'node:assert/strict';

const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, {
    window: globalThis, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
    document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null },
    addEventListener() {}, removeEventListener() {}, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080,
    location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }),
});
const { Scene13WarLayer } = await import('../src/ui/Scene13WarLayer') as any;

let seed = 7;
Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const CX = 6000, CY = 3000, DT = 1 / 30;
const man = (f: 0 | 1, key: string, x: number, y: number, i: number): any => ({
    f, key, lane: -1, zid: i, x, y, tx: x, ty: y, prevX: x, prevY: y, anchorX: x, anchorY: y, y0: y, hp: 1e9, dir: 0, ph: 0, st: 0, foe: null, next: 0, fightT: 0, aimT: 0,
    fadeT: 0, sepX: 0, sepY: 0, netT: 0, stuckT: 0, stepMax: 0, jx: .1, jy: .1, dep: 0, slotY: 0, pop: 1, claims: 0, claimsNext: 0, atkers: 0, atkNext: 0, lock: 0,
});
/** men[0] 是弓骑，men[1] 是追他的长枪兵，都不会死；返回跑了几次、跑了几秒、其中原地跑几秒、挨砍时间占比 */
function run(men: any[], sec: number, decorSprites: any[] = []) {
    const L = new Scene13WarLayer(), [rider, pike] = men;
    Object.assign(L, { worldCX: CX, worldCY: CY, battleSec: 1, deployT: 0, battleType: 'field', advanceVec: [{ x: 1, y: 0 }, { x: -1, y: 0 }], sideVec: [{ x: 0, y: 1 }, { x: 0, y: 1 }], spawnTick() {}, checkEnd() {}, men, decorSprites });
    let runs = 0, ran = 0, stay = 0, cut = 0, on = false;
    for (let t = 0; t < sec; t += DT) {
        const { x, y } = rider, before = rider.rideRun ?? 0;
        L.step(DT);
        const step = (rider.rideRun ?? 0) - before;
        if (step > 0) { ran += DT; if (!on) runs++; if (Math.hypot(rider.x - x, rider.y - y) < step * 0.3) stay += DT; }
        on = step > 0;
        if (rider.cutAt === L.battleSec && rider.cutBy === pike) cut += DT / sec;
    }
    return { runs, ran, stay, cut };
}
for (const back of [130, 200]) {
    const rider = man(0, 'cav_archer', CX, CY, 1), pike = man(1, 'pikeman', CX + 85, CY, 2);
    rider.foe = pike; pike.foe = rider;
    const wall = Array.from({ length: 9 }, (_, i) => ({ layer: 'world', x: CX - back, y: CY + (i - 4) * 48, asset: 'X', obstruction: { x: 1, y: 1 } }));
    const r = run([rider, pike], 12, wall);
    console.log(`背后 ${back}px 有墙：12 秒里跑 ${r.ran.toFixed(1)} 秒，其中原地跑 ${r.stay.toFixed(1)} 秒`);
    assert.ok(r.ran > 0 && r.stay < 1, '贴着墙原地跑');
}
for (const shot of [false, true]) {
    const rider = man(0, 'cav_archer', CX, CY, 1), pike = man(1, 'pikeman', CX + 60, CY + 20, 2), bow = man(1, 'archer', CX + 150, CY - 60, 3);
    rider.foe = bow; pike.foe = rider;
    if (shot) bow.foe = rider;
    const r = run([rider, pike, bow], 20);
    console.log(`射着弓手、被长枪兵追砍${shot ? '、弓手也在射他' : ''}：20 秒跑 ${r.runs} 次共 ${r.ran.toFixed(1)} 秒，挨砍时间 ${(r.cut * 100).toFixed(0)}%`);
    assert.ok(r.runs > 0 && r.ran / r.runs > 1, '跑成碎步');
    assert.ok(r.cut < 0.2, '人还在身后砍，却不躲');
}
console.log('全部合格');
