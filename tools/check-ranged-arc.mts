/**
 * 远程兵挤不进去就绕行的自检：喂一队弓手和站着不动的敌人，直接推进 Scene13WarLayer 的真实 step，比较关掉 / 打开绕行，不开画面。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-ranged-arc.mts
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


let seed = 1;
Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const CX = 6000, CY = 3000, DT = 1 / 30, GAP = 24, SEC = 24, SEEDS = [7, 11, 23];
const man = (f: 0 | 1, key: string, x: number, y: number, i: number): any => ({
    f, key, lane: -1, zid: i, x, y, tx: x, ty: y, prevX: x, prevY: y, anchorX: x, anchorY: y, y0: y, hp: 1e9, dir: 0, ph: 0, st: 0, foe: null, next: (i % 6) * 0.03, fightT: 0, aimT: 0,
    fadeT: 0, sepX: 0, sepY: 0, netT: 0, stuckT: 0, stepMax: 0, jx: Math.random() - .5, jy: Math.random() - .5, dep: 0, slotY: 0, pop: 1, claims: 0, claimsNext: 0, atkers: 0, atkNext: 0, lock: 0,
});
/** 我方弓手 rows 排 × files 列朝 +x 冲（前面可再摆 front 排步兵），敌兵不动不死；各量取几个种子的平均 */
function run(arc: boolean, files: number, rows: number, foes: [number, number][], front: number) {
    const sum = { shoot: 0, spread: 0, behind: 0, flips: 0 };
    for (seed of SEEDS) {
        const L = new Scene13WarLayer();
        Object.assign(L, { worldCX: CX, worldCY: CY, battleSec: 1, deployT: 0, battleType: 'field', advanceVec: [{ x: 1, y: 0 }, { x: -1, y: 0 }], sideVec: [{ x: 0, y: 1 }, { x: 0, y: 1 }], spawnTick() {}, checkEnd() {} });
        if (!arc) L.rangedArcDir = () => undefined;
        const block = (key: string, n: number, x0: number, id: number) => Array.from({ length: files * n }, (_, i) => man(0, key, x0 - Math.floor(i / files) * GAP, CY + (i % files - (files - 1) / 2) * GAP, id + i));
        const inf = block('militia', front, CX - 80, 500);
        const own = block('archer', rows, CX - Math.max(L.statsFor('archer', 0).rng + 60, 100 + front * GAP), 0);
        L.men = [...own, ...inf, ...foes.map(([x, y], i) => man(1, 'militia', CX + x, CY + y, 1000 + i))];
        const step = L.stepMan.bind(L);
        L.stepMan = (m: any, ...r: any[]) => { if (m.f === 0) step(m, ...r); };
        const side = new Map<any, number>();
        for (let t = 0; t < SEC; t += DT) {
            L.step(DT);
            for (const m of own) if (m.arc?.off) { const s = Math.sign(m.arc.off); if (side.has(m) && side.get(m) !== s) sum.flips++; side.set(m, s); }
        }
        assert.ok(inf.every((m) => !m.arc), '近战兵不该走远程绕行');
        const shoot = own.filter((m) => m.st !== 0), ang = shoot.map((m) => Math.atan2(m.y - CY, CX - m.x) * 180 / Math.PI);
        sum.shoot += shoot.length; sum.spread += Math.max(...ang) - Math.min(...ang); sum.behind += own.filter((m) => m.x > CX + 30).length;
    }
    for (const k of Object.keys(sum) as (keyof typeof sum)[]) sum[k] /= SEEDS.length;
    return sum;
}
const line: [number, number][] = Array.from({ length: 12 }, (_, i) => [0, (i - 5.5) * 26]);
let before = 0, after = 0, spread = 0;
for (const [name, foes, files, rows, front] of [['一个敌兵', [[0, 0]], 6, 8, 0], ['一排敌兵', line, 12, 6, 0], ['前面有8排步兵', line, 12, 5, 8]] as [string, [number, number][], number, number, number][]) {
    const a = run(false, files, rows, foes, front), b = run(true, files, rows, foes, front), n = files * rows;
    console.log(`${name}：${n} 个弓手，射得到 ${a.shoot.toFixed(0)} → ${b.shoot.toFixed(0)} 人，张开 ${a.spread.toFixed(0)}° → ${b.spread.toFixed(0)}°，中途换边 ${b.flips.toFixed(0)} 次`);
    assert.ok(b.shoot >= a.shoot * 0.95, name + '：绕行后射得到的人反而少了');
    assert.ok(b.behind <= a.behind + 1, name + '：绕到敌人背后去了');
    assert.ok(b.flips <= n * 0.25, name + '：来回换边太多');
    before += a.shoot; after += b.shoot; spread += b.spread - a.spread;
}
assert.ok(after >= before && spread > 0, '绕行没有让更多人射得到、也没有往两翼张开');
console.log('全部合格');
