/**
 * 乱斗解说「战场点数」自检（离线推演，不开画面）：拿真的一场野战推着走，逐项核对 fieldReport 报的数对不对得上场上的兵。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-melee-field.mts [种子]
 * 攻方从左往右打：骑兵在第二排、弓手在第三排；主将队是第 10 队。攻方左手一翼（画面上方）故意多摆一倍的兵，核对左右没有说反。
 */
import assert from 'node:assert/strict';
const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [], remove() {} });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { window: globalThis, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
    document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null },
    addEventListener() {}, removeEventListener() {}, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080,
    location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }) });
const { Scene13WarLayer } = await import('../src/ui/Scene13WarLayer') as any;
const { fieldReport } = await import('../src/ui/scene13/Scene13FieldReport');
const { LegionTally } = await import('../src/ui/scene13/LegionTally');
const { rowClassOf } = await import('../src/types/LegionRowOrder');

let seed = Number(process.argv[2] ?? 7);
Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const CX = 6000, CY = 3000, DT = 1 / 30, SP = 24, PER = 10, L = new Scene13WarLayer();
const adv = [{ x: 1, y: 0 }, { x: -1, y: 0 }], side = [{ x: 0, y: 1 }, { x: 0, y: 1 }], base = [{ x: CX - 600, y: CY }, { x: CX + 600, y: CY }];
Object.assign(L, { worldCX: CX, worldCY: CY, battleSec: 1, deployT: 0, battleType: 'field', advanceVec: adv, sideVec: side, spawnBases: base, troopsPerSprite: PER, spawnTick() {}, checkEnd() {} });
const KEYS = [['militia', 'cavalier', 'archer'], ['militia', 'archer', 'archer']];
const spawns: any[] = [], men: any[] = [];
for (const f of [0, 1] as const) for (let i = 0; i < 10; i++) {
    const chief = i === 9, row = chief ? 1 : Math.floor(i / 3), key = KEYS[f][row], lane = f * 10 + i;
    const x0 = base[f].x + adv[f].x * (1 - row) * 260, y0 = CY + (chief ? 0 : (i % 3 - 1) * 330);
    spawns[lane] = { f, key, x: x0, y: y0, pool: 0, pop: 1, lane, row, spawned: 0, slotN: 0, commander: chief };
    // 攻方朝右走，左手边是画面上方（y 小）：那一翼攻方的步兵加一倍，守方减半
    const n = !chief && row === 0 && i % 3 === 0 ? (f ? 25 : 100) : 50;
    for (let k = 0; k < n; k++) {
        const x = x0 - adv[f].x * Math.floor(k / 10) * SP, y = y0 + (k % 10 - 4.5) * SP;
        men.push({ f, key, lane, zid: men.length, x, y, tx: x, ty: y, prevX: x, prevY: y, anchorX: x, anchorY: y, y0: y, hp: L.statsFor(key, f).hp, dir: 0, ph: 0, st: 0, foe: null, next: Math.random() * .2, fightT: 0, aimT: 0, fadeT: 0, fadeMax: 1, sepX: 0, sepY: 0, netT: 0, stuckT: 0, stepMax: 0, jx: (Math.random() - .5) * 20, jy: (Math.random() - .5) * 20, dep: Math.floor(k / 10) * SP, slotY: (k % 10 - 4.5) * SP, pop: 1, claims: 0, claimsNext: 0, atkers: 0, atkNext: 0, lock: 0, atkSt: 0, flag: false, fo: 0, march: false });
    }
}
Object.assign(L, { spawns, men });
const tally = new LegionTally();
for (const f of [0, 1] as const) tally.add({ f, legion: '军团', generalId: `g${f}`, factionId: `f${f}`, general: '某', faction: '某' });

const live = (f: number, ok: (m: any) => boolean = () => true): number => L.men.filter((m: any) => m.hp > 0 && m.f === f && ok(m)).length * PER;
const first = fieldReport(L, tally), gap0 = base[1].x - base[0].x - 2 * 260;
assert.deepEqual(first.guard, [500, 500], '主将队人数');
assert.equal(first.clash.length, 0, '没接战就报谁打谁');
assert.ok(Math.abs(first.gap! - gap0) < 80, `两军相隔 ${first.gap}，摆的是 ${gap0}`);
const gaps: number[] = [], fronts: number[] = [], wings: [number, number][] = [], pairs = new Map<string, number>();
let flank = 0, hunt = 0, cost = 0, shots = 0, end = 0, met = false;
for (let t = 0, n = 0; t < 150; t += DT, n++) {
    L.step(DT);
    if (n % 12) continue;
    const from = performance.now(), r = fieldReport(L, tally);
    cost += performance.now() - from; shots++;
    for (const f of [0, 1] as const) {
        assert.equal(Object.values(r.corps[f]).reduce((a, b) => a + b, 0), live(f), '各兵种加起来不等于场上的兵');
        assert.equal(r.guard[f], live(f, m => m.lane % 10 === 9), '主将队人数');
        for (const c of r.clash.filter(x => x.f === f)) {
            assert.equal(c.men, live(f, m => m.st === 1 && m.foe?.hp > 0 && !('sprite' in m.foe) && rowClassOf(m.key) === c.by && rowClassOf(m.foe.key) === c.on), `${c.by}打${c.on}的人数`);
            assert.ok(c.men <= (r.corps[f][c.by] ?? 0), '动手的比在场的多');
            pairs.set(`${f ? '守' : '攻'}${c.by}→${c.on}`, Math.max(c.men, pairs.get(`${f ? '守' : '攻'}${c.by}→${c.on}`) ?? 0));
        }
    }
    if (r.clash.length) met = true;
    if (!met && r.gap !== null) gaps.push(r.gap);
    if (r.front !== null) fronts.push(r.front);
    if (r.wings) wings.push(r.wings);
    flank = Math.max(flank, r.flank[0]); hunt = Math.max(hunt, r.hunt[0]);
    assert.equal(r.flank[1] + r.hunt[1], 0, '守方没有骑兵，却报他绕侧');
    end = t;
    if (!live(0) || !live(1)) break;
}
console.log(`打了 ${end.toFixed(0)} 秒，余 ${live(0)}／${live(1)}；点数 ${shots} 次，每次 ${(cost / shots).toFixed(2)} 毫秒`);
console.log('谁打过谁（最多时人数）：', [...pairs].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join('、'));
console.log(`相隔 ${gaps.slice(0, 6).map(g => g.toFixed(0)).join('→')}；战线 ${fronts[0]?.toFixed(2)} → ${fronts.at(-1)?.toFixed(2)}；绕侧最多 ${flank} 人，打后排最多 ${hunt} 人`);
console.log(`两翼攻方所占（左、右）：${wings.filter((_, i) => i % 8 === 0).map(w => w.map(x => x.toFixed(2)).join('/')).join('  ')}`);
assert.ok(gaps.length > 1 && gaps.every((g, i) => !i || g <= gaps[i - 1] + 5), '两军走近，相隔却没缩小');
assert.ok(fronts.length && fronts[0] > 0.2 && fronts[0] < 0.8, '初交手的战线不在两军中间');
assert.ok(flank > 200 && hunt > 100, '骑兵绕侧没数到');
// 看头二十次的平均：初交手那几下两翼都只有几十人在打，单次会擦着线（换随机种子新旧代码都遇到过），平均下来差一成以上才算数对
const early = wings.slice(0, 20), share = (i: 0 | 1): number => early.reduce((n, w) => n + w[i], 0) / early.length;
assert.ok(early.length > 3 && share(0) > share(1) + 0.1, '攻方左翼人多，却没数出来：左右可能说反了');
assert.ok(cost / shots < 2, '点一次数太慢');
console.log('全部合格');
process.exit(0);
