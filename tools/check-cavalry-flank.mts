/**
 * 骑兵绕侧自检（离线推演，不开画面）：第二、三排的近战骑兵绕过去以后，砍的是对方后排还是前排。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-cavalry-flank.mts [场次] [种子]
 *   mid＝左方骑兵在第二排、弓手在第三排；back＝反过来；both＝双方都是骑兵第二排；wing＝双方骑兵开阵就在两翼；bare＝对方三排全是步兵口、编在第一排（没有后排可打）。
 *   lead / leadha＝中排正中那队是主将队（近战骑兵／弓骑），主将队一个都不许绕，别的近战骑兵照绕。
 *   ha＝中排后排全是弓骑：弓骑不绕翼（2027-01-01 主人令，改为画圆包围，自检在 check-ride-shot.mts）。
 */
import assert from 'node:assert/strict';
const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { window: globalThis, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
  document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null }, addEventListener() {}, removeEventListener() {}, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080,
  location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }) });
const { Scene13WarLayer } = await import('../src/ui/Scene13WarLayer') as any;
const ROWS: Record<string, string[][]> = {
    mid: [['militia', 'cavalier', 'archer'], ['militia', 'archer', 'archer']], back: [['militia', 'archer', 'cavalier'], ['militia', 'archer', 'archer']],
    both: [['militia', 'cavalier', 'archer'], ['militia', 'cavalier', 'archer']], bare: [['militia', 'cavalier', 'archer'], ['militia', 'militia', 'militia']],
    wing: [['militia', 'cavalier', 'archer'], ['militia', 'cavalier', 'archer']],
    lead: [['militia', 'cavalier', 'archer'], ['militia', 'archer', 'archer']], leadha: [['militia', 'cav_archer', 'cav_archer'], ['militia', 'archer', 'archer']],
    ha: [['militia', 'cav_archer', 'cav_archer'], ['militia', 'archer', 'archer']],
};
const run = (MODE: string, SEED: number): any => {
    let seed = SEED;
    Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const CX = 6000, CY = 3000, DT = 1 / 30, SP = 24, L = new Scene13WarLayer();
    const adv = [{ x: 1, y: 0 }, { x: -1, y: 0 }], side = [{ x: 0, y: 1 }, { x: 0, y: 1 }], base = [{ x: CX - 600, y: CY }, { x: CX + 600, y: CY }];
    Object.assign(L, { worldCX: CX, worldCY: CY, battleSec: 1, deployT: 0, battleType: 'field', advanceVec: adv, sideVec: side, spawnBases: base, spawnTick() {}, checkEnd() {} });
    const KEYS = ROWS[MODE];
    const spawns: any[] = [], men: any[] = [];
    let id = 0;
    for (const f of [0, 1] as const) for (let i = 0; i < 9; i++) {
        const row = Math.floor(i / 3), key = KEYS[f][row], lane = f * 10 + i, x0 = base[f].x + adv[f].x * (1 - row) * 260, wing = MODE === 'wing' && row === 1, y0 = CY + (wing ? [-640, f ? -900 : 900, 640][i % 3] : (i % 3 - 1) * 330);
        spawns[lane] = { f, key, x: x0, y: y0, pool: 0, pop: 1, lane, row: wing ? 0 : MODE === 'bare' && f ? 0 : row, wing, commander: MODE.startsWith('lead') && !f && i === 4, spawned: 0, slotN: 0 };
        for (let k = 0; k < 50; k++) {
            const x = x0 - adv[f].x * Math.floor(k / 10) * SP, y = y0 + (k % 10 - 4.5) * SP;
            men.push({ f, key, lane, zid: id++, x, y, tx: x, ty: y, prevX: x, prevY: y, anchorX: x, anchorY: y, y0: y, hp: L.statsFor(key, f).hp, dir: 0, ph: 0, st: 0, foe: null, next: Math.random() * .2, fightT: 0, aimT: 0, fadeT: 0, fadeMax: 1, sepX: 0, sepY: 0, netT: 0, stuckT: 0, stepMax: 0, jx: (Math.random() - .5) * 20, jy: (Math.random() - .5) * 20, dep: Math.floor(k / 10) * SP, slotY: (k % 10 - 4.5) * SP, pop: 1, claims: 0, claimsNext: 0, atkers: 0, atkNext: 0, lock: 0, atkSt: 0, flag: false, fo: 0, march: false });
        }
    }
    for (let l = 0; l < 20; l++) spawns[l] ??= { f: l < 10 ? 0 : 1, key: 'militia', x: base[l < 10 ? 0 : 1].x, y: CY, pool: 0, pop: 1, lane: l, row: 0, spawned: 0, slotN: 0 };
    Object.assign(L, { spawns, men });
    const riders = men.filter(m => m.key === (MODE.endsWith('ha') ? 'cav_archer' : 'cavalier')), alive = (f: number): number => L.men.filter((m: any) => m.hp > 0 && m.f === f).length;
    const r = { 绕过: 0, 首个后排: 0, 首个前排: 0, 砍后排: 0, 砍前排: 0, 绕用时: 0, 时长: 0, 剩: '', 每步ms: 0, 干顶: 0, 绕秒: 0, 左右绕过: [0, 0], 上下两翼: [0, 0], 主将队绕: 0, 主将队偏出: 0, 主将队交战秒: 0 };
    const chief = men.filter(m => spawns[m.lane].commander);
    const T0 = performance.now(); let n = 0;
    for (let t = 0; t < 150; t += DT, n++) {
        L.step(DT);
        for (const m of riders) {
            if (m.hp > 0 && m.flk && m.flk.done === undefined) { r.绕秒 += DT; if (m.stuckT > 0.4) r.干顶 += DT; }
            if (m.hp <= 0 || !m.flk || m.flk.done === undefined) continue;
            if (m._d !== m.flk.done) { m._d = m.flk.done; m._hit = false; r.绕过++; r.左右绕过[m.f]++; r.上下两翼[m.y < CY ? 0 : 1]++; r.绕用时 += m.flk.done - m.flk.from; }
            if (m.st === 0 || !m.foe || 'sprite' in m.foe || L.battleSec - m._d > 15) continue;
            if (spawns[m.foe.lane].wing) continue;   // 先打对方两翼骑兵是该做的，不算前排
            const back = spawns[m.foe.lane].row > 0;
            if (!m._hit) { m._hit = true; back ? r.首个后排++ : r.首个前排++; }
            back ? r.砍后排 += DT : r.砍前排 += DT;
        }
        for (const m of chief) {
            if (m.flk) r.主将队绕++;
            if (m.hp > 0 && m.st !== 0) r.主将队交战秒 += DT;
        }
        if (t < 30) { const q = chief.filter(m => m.hp > 0); if (q.length > 10) r.主将队偏出 = Math.max(r.主将队偏出, Math.round(Math.abs(q.reduce((s, m) => s + m.y - CY, 0) / q.length))); }
        r.时长 = Math.round(t);
        if (!alive(0) || !alive(1)) break;
    }
    r.干顶 = +r.干顶.toFixed(1); r.绕秒 = Math.round(r.绕秒);
    r.每步ms = +((performance.now() - T0) / n).toFixed(2); r.剩 = alive(0) + '/' + alive(1); r.绕用时 = +(r.绕用时 / Math.max(1, r.绕过)).toFixed(1); r.砍后排 = Math.round(r.砍后排); r.砍前排 = Math.round(r.砍前排);
    return r;
};
const modes = process.argv[2] ? [process.argv[2]] : Object.keys(ROWS), seeds = process.argv[3] ? [Number(process.argv[3])] : [7];
for (const mode of modes) for (const seed of seeds) {
    const r = run(mode, seed), n = r.首个后排 + r.首个前排;
    console.log(mode, '种子', seed, JSON.stringify(r));
    if (mode.endsWith('ha')) assert.ok(r.绕过 === 0 && r.绕秒 === 0, '弓骑兵又往两翼绕了');
    else assert.ok(r.绕过 > 20, '骑兵没绕');
    if (mode.startsWith('lead')) assert.ok(r.主将队绕 === 0 && r.主将队交战秒 > 0, '主将队绕路了，或一直没打上');
    if (mode !== 'bare' && !mode.endsWith('ha')) assert.ok(r.首个前排 < n * 0.15, '绕过去的骑兵还在打前排');
    assert.ok(r.干顶 <= r.绕秒 * 0.05, '绕的路上被顶住走不动');
}
console.log('全部合格');
