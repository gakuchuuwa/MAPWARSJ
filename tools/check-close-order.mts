/**
 * 步兵接战才散阵自检（离线推演，不开画面）：全军散开后，步兵队碰上敌人之前队形不许乱；碰上就得散开打；不许有人一直列着不打。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-close-order.mts [种子]
 */
import assert from 'node:assert/strict';
const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { window: globalThis, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
  document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null }, addEventListener() {}, removeEventListener() {}, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080,
  location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }) });
const { Scene13WarLayer } = await import('../src/ui/Scene13WarLayer') as any;
let seed = Number(process.argv[2] ?? 7);
Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const CX = 6000, CY = 3000, DT = 1 / 30, SP = 24;
// foot＝步兵对步兵；narrow＝对方只有一翼有步兵；kite＝对方全是弓骑
const CASES: Record<string, [string, number, number][][]> = {
    foot: [[['militia', 0, -500], ['militia', 0, 0], ['militia', 0, 500], ['cavalier', 0, -900], ['cavalier', 0, 900], ['archer', 1, 0]], [['militia', 0, -500], ['militia', 0, 0], ['militia', 0, 500], ['cavalier', 0, -900], ['cavalier', 0, 900], ['archer', 1, 0]]],
    narrow: [[['militia', 0, -500], ['militia', 0, 0], ['militia', 0, 500], ['archer', 1, 0]], [['militia', 0, 500], ['archer', 1, 500]]],
    kite: [[['militia', 0, -330], ['militia', 0, 0], ['militia', 0, 330]], [['cav_archer', 0, -200], ['cav_archer', 0, 200]]],
};
for (const [name, sides] of Object.entries(CASES)) {
    const L = new Scene13WarLayer(), adv = [{ x: 1, y: 0 }, { x: -1, y: 0 }], base = [{ x: CX - 900, y: CY }, { x: CX + 900, y: CY }];
    Object.assign(L, { worldCX: CX, worldCY: CY, battleSec: 1, deployT: 0, marching: true, battleType: 'field', advanceVec: adv, sideVec: [{ x: 0, y: 1 }, { x: 0, y: 1 }], spawnBases: base, spawnTick() {}, checkEnd() {} });
    const spawns: any[] = [], men: any[] = [];
    let id = 0;
    for (const f of [0, 1] as const) for (let i = 0; i < 10; i++) {
        const [key, row, y] = sides[f][i] ?? ['militia', 0, 0], lane = f * 10 + i, x0 = base[f].x - adv[f].x * row * 400, y0 = CY + y;
        const sp = spawns[lane] = { f, key, x: x0, y: y0, pool: 0, pop: 1, lane, row, wing: key === 'cavalier', spawned: 0, slotN: 0 };
        if (sides[f][i]) for (let k = 0; k < 50; k++) {
            const dep = Math.floor(k / 10) * SP, slotY = (k % 10 - 4.5) * SP, x = x0 - adv[f].x * dep, yy = y0 + slotY;
            men.push({ f, key, lane, zid: id++, x, y: yy, tx: x, ty: yy, prevX: x, prevY: yy, anchorX: x, anchorY: yy, y0: yy, hp: L.statsFor(key, f).hp, dir: 0, ph: 0, st: 0, foe: null, next: Math.random() * .2, fightT: 0, aimT: 0, fadeT: 0, fadeMax: 1, sepX: 0, sepY: 0, netT: 0, stuckT: 0, stepMax: 0, jx: 0, jy: 0, march: true, port: sp, dep, slotY, pop: 1, claims: 0, lock: 0 });
        }
    }
    Object.assign(L, { spawns, men });
    const start = new Map(men.map(m => [m, [m.dep, m.slotY]])), alive = (f: number) => L.men.filter((m: any) => m.hp > 0 && m.f === f);
    let broke = -1, held = 0, worst = 0, last = -1, early = 0, t = 0;
    const was = new Map<number, boolean>();
    for (; t < 90; t += DT) {
        L.step(DT);
        if (broke < 0 && !L.marching) broke = t;
        if (broke < 0) continue;
        for (let lane = 0; lane < 20; lane++) {
            const q = L.men.filter((m: any) => m.lane === lane && m.key === 'militia' && m.hp > 0), co = q.filter((m: any) => m.co);
            if (co.length) {
                last = t; held = Math.max(held, t - broke);
                // 队形：每人相对队里第一人的位置，和开局差多少
                const [d0, s0] = start.get(co[0])!, u = adv[co[0].f];
                for (const m of co) { const [d, s] = start.get(m)!; worst = Math.max(worst, Math.hypot((m.x - co[0].x) * u.x + (d - d0), (m.y - co[0].y) - (s - s0))); }
            } else if (was.get(lane) && q.length && name === 'foot') {
                // 刚散：本队附近得有敌人
                const near = Math.min(...q.map((m: any) => Math.min(...alive(1 - q[0].f).map((o: any) => Math.hypot(o.x - m.x, o.y - m.y)))));
                if (near > 90) early++;
            }
            was.set(lane, co.length > 0);
        }
        if (!alive(0).length || !alive(1).length) break;
    }
    console.log(name, JSON.stringify({ 全军散开: +broke.toFixed(1), 步兵多撑: +held.toFixed(1), 最后一队散: +last.toFixed(1), 队形最大走样: Math.round(worst), 没碰上就散: early, 打完: Math.round(t), 剩: alive(0).length + '/' + alive(1).length }));
    assert.ok(held > 0.5, '步兵没有列阵压上');
    assert.ok(worst < 45, '接战前队形乱了');
    assert.equal(early, 0, '没碰上敌人就散了');
    assert.ok(held <= 21, '列阵撑得太久');
}
console.log('全部合格');
