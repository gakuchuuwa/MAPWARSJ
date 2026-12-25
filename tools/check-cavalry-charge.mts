/**
 * 骑兵冲锋自检：直接推进 Scene13WarLayer 的真实 step，不开画面，量一名兵奔向 400px 外站着不动的敌兵跑多快。
 *   近战骑兵要冲起来；步兵、弓骑、战象照平常；水里林里、追着边跑边射的弓骑时不冲。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-cavalry-charge.mts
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
const { CAVALRY_CHARGE_MOVE: K } = await import('../src/ui/scene13/Scene13CombatMath') as any;

const CX = 6000, CY = 3000, DT = 1 / 30;
const man = (f: 0 | 1, key: string, x: number, i: number): any => ({
    f, key, lane: -1, zid: i, x, y: CY, tx: x, ty: CY, prevX: x, prevY: CY, anchorX: x, anchorY: CY, y0: CY, hp: 1e9, dir: 0, ph: 0, st: 0, foe: null, next: 0, fightT: 0, aimT: 0,
    fadeT: 0, sepX: 0, sepY: 0, netT: 0, stuckT: 0, stepMax: 0, jx: .1, jy: .1, dep: 0, slotY: 0, pop: 1, claims: 0, claimsNext: 0, atkers: 0, atkNext: 0, lock: 0,
});
/** 头 1.2 秒的平均速度 ÷ 这种兵平常的速度 */
function pace(key: string, dist: number, terrain = 1, kiting = false): number {
    const L = new Scene13WarLayer(), me = man(0, key, CX, 7), foe = man(1, 'militia', CX + dist, 8);
    if (kiting) { foe.kiting = true; me.foe = foe; }
    Object.assign(L, { worldCX: CX, worldCY: CY, battleSec: 1, deployT: 0, battleType: 'field', advanceVec: [{ x: 1, y: 0 }, { x: -1, y: 0 }], sideVec: [{ x: 0, y: 1 }, { x: 0, y: 1 }], spawnTick() {}, checkEnd() {}, terrainSpeedAt: () => terrain, men: [me, foe] });
    const step = L.stepMan.bind(L);
    L.stepMan = (m: any, ...r: any[]) => { if (m === me) step(m, ...r); };
    let way = 0;
    for (let i = 0; i < 36; i++) { const { x, y } = me; L.step(DT); way += Math.hypot(me.x - x, me.y - y); }
    return way / (36 * DT) / L.statsFor(key, 0).spd / terrain;
}
const near = (a: number, b: number) => Math.abs(a - b) < 0.06;
for (const [what, key, dist, want, terrain, kiting] of [
    ['骑士，敌兵在视野边上', 'knight', 210, K], ['骑士，敌兵还远', 'knight', 420, K], ['轻骑', 'light_cavalry', 420, K],
    ['步兵', 'militia', 420, 1], ['弓骑', 'cav_archer', 420, 1], ['战象', 'war_elephant', 420, 1],
    ['骑士，水里', 'knight', 420, 1, 0.35], ['骑士，追边跑边射的弓骑', 'knight', 210, 1, 1, true],
] as [string, string, number, number, number?, boolean?][]) {
    const v = pace(key, dist, terrain, kiting);
    console.log(`${what}：平常速度的 ${v.toFixed(2)} 倍`);
    assert.ok(near(v, want), `${what} 应是 ${want} 倍`);
}
console.log('全部合格');
