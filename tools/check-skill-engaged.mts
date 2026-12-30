/**
 * 放计时机自检（2026-12-26 主人报「怎么武将技都不放呢」）：槽满以后，隔墙拆打、弓弩对射、肉搏都要放得出来；两军没碰上时攒着不放。
 * 另查败战计：来一队弓箭手（本军团有弓箭手就用本军团的），像偷袭兵一样出现在敌阵侧翼、射程以内齐射，折损人数照旧按比例，射完参战。
 * 直接推进 Scene13WarLayer 的真实 step，不开画面。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-skill-engaged.mts
 */
import assert from 'node:assert/strict';
import { buildFortifiedRectRingOnGrid, buildCornerGateRectRingOnGrid, PASS_SQUARE_RINGS } from '../src/systems/cityWallShared';
import { shapeMan } from '../src/ui/scene13/Scene13Types';

const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, {
    window: globalThis, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
    document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null },
    addEventListener() {}, removeEventListener() {}, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080,
    location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }),
});
const { Scene13WarLayer } = await import('../src/ui/Scene13WarLayer') as any;
const { TOURNAMENT_FORT_X: FX, TOURNAMENT_FORT_Y: FY } = await import('../src/ui/scene13/Scene13TournamentGround') as any;
let seed = 7;
Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const TW = 96, TH = 48, CX = 6000, CY = 3000, DT = 1 / 30;
const seg = PASS_SQUARE_RINGS.inner.segI;
const rings = [buildFortifiedRectRingOnGrid(seg, seg, TW, TH), buildCornerGateRectRingOnGrid(seg + 6, seg + 6, TW, TH), buildFortifiedRectRingOnGrid(seg + 12, seg + 12, TW, TH)];
let id = 0;
const man = (f: 0 | 1, key: string, x: number, y: number, lane: number, hp: number, more: object = {}): any => shapeMan({
    f, key, lane, zid: ++id, x, y, tx: x, ty: y, prevX: x, prevY: y, anchorX: x, anchorY: y, y0: y, hp, dir: 0, ph: 0, st: 0, foe: null, next: (id % 6) * .03, fightT: 0, aimT: (id % 15) * .033,
    fadeT: 0, sepX: 0, sepY: 0, netT: 0, stuckT: 0, stepMax: 0, jx: Math.random() * 40 - 20, jy: Math.random() * 40 - 20, dep: 0, slotY: 0, pop: 1, claims: 0, claimsNext: 0, atkers: 0, atkNext: 0, lock: 0, ...more,
} as any);
/** 晋级赛两座三圈要塞；攻城战一座外圈，城心在地图正中 */
function make(mode: 'field' | 'siege' | 'tournament', key: string): any {
    const L = new Scene13WarLayer(), sprites: any[] = [], walls: any[] = [], blds: any[] = [];
    const sp = (x: number, y: number, h = .95) => { const s = { asset: '', x, y, flip: false, layer: 'world', obstruction: { x: h, y: h }, obstructionContactSec: 0, obstructionTouched: false, obstructionDisabled: false }; sprites.push(s); return s; };
    const fort = (f: 0 | 1, ox: number, oy: number, rs: number[]) => {
        for (const ring of rs) for (const p of rings[ring].pieces as any[]) {
            const x = ox + p.x, y = oy + p.y, gate = p.type === 'GATE', s = p.gateDir === 'SE' ? 1 : -1;
            walls.push({ f, key: gate ? 'STONE_GATE' : 'STONE_WALL', x, y, hp: 1e6, maxHp: 1e6, claims: 0, claimsNext: 0, atkNext: 0, atkers: 0, linked: true, sprite: sp(x, y), extraSprites: gate ? [-3, -2, -1, 1, 2, 3].map((k) => sp(x + k * 24, y + k * 12 * s)) : undefined });
        }
        for (const [i, j, h] of [[-17.5, -3.5, 1], [-17, 13, 1.5], [-11.5, -3.5, 1], [5, 5, 2]]) {
            const s = sp(ox + (i - j) * TW / 2, oy + (i + j) * TH / 2, h);
            blds.push({ f, key: 'BLD:H', x: s.x, y: s.y, hp: 1e6, maxHp: 1e6, claims: 0, claimsNext: 0, atkNext: 0, atkers: 0, bld: { name: 'H' }, sprite: s, cd: 1e9 });
        }
    };
    if (mode === 'tournament') for (const f of [0, 1] as const) fort(f, CX + (f ? FX : -FX), CY + FY - TH / 2, [0, 1, 2]);
    if (mode === 'siege') fort(1, CX, CY, [2]);
    const spawns = [0, 1].map((f) => ({ f, key: f ? 'militia' : key, pop: 1, pool: 0, x: CX, y: CY, lane: f, row: 0, spawned: 0, slotN: 0 }));
    Object.assign(L, {
        worldCX: CX, worldCY: CY, battleSec: 1, deployT: 0, battleType: mode === 'siege' ? 'siege' : 'field', siegeWithWalls: mode === 'siege', marching: false,
        advanceVec: [{ x: 1, y: 0 }, { x: -1, y: 0 }], sideVec: [{ x: 0, y: 1 }, { x: 0, y: 1 }], spawnBases: [{ x: CX - 3000, y: CY }, { x: CX, y: CY }],
        spawnTick() {}, checkEnd() {}, stepArrowTowers() {}, stepEffects() {}, triggerScene13Skill(f: number) { this.casts[f]++; }, resolveAutoNextSkill: () => 'gongzhan', casts: [0, 0], convertSiegeEngines() {}, playBattleSound() {},
        decorSprites: sprites, wallGates: walls, defBuildings: blds, spawns, troopsPerSprite: 10, canvas: {}, elevationLevelAt: () => 0,
        groundLayerGL: { isIce: false, isWaterAt: () => false, isBridgeAt: () => false, terrainSpeedAt: () => 1, elevationLevelAt: () => 0, elevationLiftAt: () => 0 },
    });
    if (mode !== 'tournament') L.relay = { pools: spawns, reserves: [[], []], waveOut: [1, 1], heirs: [[], []], standing: [new Set(), new Set()], fallen: [[], []], risen: [[], []] };
    if (mode === 'tournament') L.tournament = { pools: spawns, reserves: [[], []], gates: [], cultures: ['A', 'B'], waveOut: [5, 5], heirs: [[], []], standing: [new Set(), new Set()], fallen: [[], []], sentries: [0, 0], viewerSquads: [0, 0] };
    return L;
}

/** 双方槽满后推演 sec 秒，看各放了几计、有没有肉搏 */
function run(name: string, L: any, men: any[], sec: number, want: boolean): void {
    for (const f of [0, 1]) men.find((m) => m.f === f).leads = `将${f}`;   // 武将在阵才放得出计
    L.men = men; L.skillGauge = [100, 100]; L.skillRatePerSec = [0, 0]; L.skillCastWallUntil = -1e9;
    let melee = 0, fight = 0;
    for (let t = 0; t < sec; t += DT) { L.skillCastWallUntil = -1e9; L.step(DT); melee = Math.max(melee, L.meleeContactCount); fight = Math.max(fight, L.fightingCount); }
    console.log(`${name}：攻方放 ${L.casts[0]} 计，守方放 ${L.casts[1]} 计（肉搏最多 ${melee} 人，交战最多 ${fight} 人）`);
    assert.deepEqual(L.casts, want ? [1, 1] : [0, 0], name);
    if (name.includes('不肉搏')) assert.equal(melee, 0, name + '：样例里出现了肉搏，查不出问题');
}
const squad = (f: 0 | 1, key: string, x: number, y: number, n: number) => Array.from({ length: n }, (_, i) => man(f, key, x + (i % 5) * 24, y + Math.floor(i / 5) * 24, f, 1e6));
{
    const L = make('tournament', 'militia'), wall = L.wallGates.filter((w: any) => w.f === 1 && w.key === 'STONE_GATE').sort((p: any, q: any) => p.x - q.x)[0];
    run('隔墙拆门、不肉搏', L, [...squad(0, 'militia', wall.x - 200, wall.y, 20), ...squad(1, 'militia', CX + FX, CY + FY, 20).map((m) => ({ ...m, guardPost: { x: m.x, y: m.y, sentry: true } }))], 12, true);
}
run('弓弩对射、不肉搏', make('field', 'archer'), [...squad(0, 'archer', CX - 150, CY, 20), ...squad(1, 'archer', CX + 150, CY, 20)], 8, true);
run('肉搏', make('field', 'militia'), [...squad(0, 'militia', CX - 100, CY, 20), ...squad(1, 'militia', CX + 100, CY, 20)], 12, true);
run('两军相隔很远', make('field', 'militia'), [...squad(0, 'militia', CX - 3000, CY, 20), ...squad(1, 'militia', CX + 3000, CY, 20)], 5, false);
// 败战计：弓箭手从哪来、站得对不对、杀伤变没变、射完打不打
const FOES = 400;
function volley(name: string, mode: 'field' | 'siege' | 'tournament', key: string, own: [number, number], foe: [number, number], want: string): void {
    const L = make(mode, key); delete L.triggerScene13Skill;
    const men = [...squad(0, key, ...own, 120), ...squad(1, 'militia', ...foe, FOES)];
    for (const m of men) m.hp = 1e6;
    Object.assign(L, { men, initPool: [120, FOES], skillRatePerSec: [0, 0], over: false });
    L.step(DT);
    const quota = L.sixInstantQuota(1, 1, 'baizhan'), was = new Set(L.men);
    L.triggerScene13Skill(0, 'baizhan');
    const bows = L.men.filter((m: any) => !was.has(m)), x = bows.reduce((a: number, m: any) => a + m.x, 0) / bows.length, y = bows.reduce((a: number, m: any) => a + m.y, 0) / bows.length;
    const live = () => L.men.filter((m: any) => m.f === 1 && m.hp > 0).length, near = Math.min(...bows.map((m: any) => Math.min(...L.men.filter((o: any) => o.f === 1 && o.hp > 0).map((o: any) => Math.hypot(o.x - m.x, o.y - m.y)))));
    assert.deepEqual([bows.length, [...new Set(bows.map((m: any) => m.key))].join(), bows.every((m: any) => m.f === 0 && m.volley)], [50, want, true], name);
    assert.ok(near >= (mode === 'siege' ? 90 : 140), name + '：弓箭手出在敌兵堆里');
    const v = L.skillVfx.at(-1), far = Math.hypot(x - v.points[0].x, y - v.points[0].y);
    assert.equal(v.from.length, 50); assert.equal(L.skillKillQueue.length, quota, name + '：折损人数变了');
    let moved = 0, shot = 0;
    const at = bows.map((m: any) => [m.x, m.y]);
    for (let t = 0; t < 2.4; t += DT) { L.step(DT); shot = Math.max(shot, bows.filter((m: any) => m.volley && m.st === 1).length); }
    bows.forEach((m: any, i: number) => { moved = Math.max(moved, Math.hypot(m.x - at[i][0], m.y - at[i][1])); });
    for (let t = 0; t < 6; t += DT) L.step(DT);
    const left = live(), dead = FOES - left;
    assert.equal(shot, 50, name + '：没站着放箭'); assert.ok(moved < 30, name + '：放箭时被挪走 ' + moved);
    assert.ok(bows.every((m: any) => !m.volley), name + '：射完还站着');
    assert.equal(dead, quota, name + '：实际倒下的人数不对');
    let fight = 0;
    for (let t = 0; t < 25; t += DT) { L.step(DT); fight = Math.max(fight, bows.filter((m: any) => m.foe && m.st !== 0).length); }
    console.log(`${name}：来 ${bows.length} 名 ${want}，离落箭处 ${Math.round(far)}，最近敌兵 ${Math.round(near)}，折损 ${dead}，射完参战 ${fight} 人`);
    if (mode === 'field') assert.ok(fight > 25, name + '：射完没有参战');
}
// 站位：几种阵势、多次随机，逐个弓箭手量离敌兵多远、整队离落箭处多远
{
    const block = (f: 0 | 1, key: string, x: number, y: number, n: number, cols: number, gap = 26) => Array.from({ length: n }, (_, i) => man(f, key, x + (i % cols) * gap, y + Math.floor(i / cols) * gap, f, 1e6));
    const foeRows = (x: number) => ['militia', 'archer', 'knight'].flatMap((k, r) => block(1, k, x + r * 220, CY - 500, 270, 7, 28));
    const cases: Record<string, () => any[]> = {
        两军对阵: () => [...block(0, 'militia', CX - 500, CY - 400, 400, 12), ...foeRows(CX)],
        短兵相接: () => [...block(0, 'militia', CX - 280, CY - 400, 400, 12), ...foeRows(CX)],
        混战交错: () => [...Array.from({ length: 300 }, () => man(0, 'militia', CX - 350 + Math.random() * 600, CY - 400 + Math.random() * 800, 0, 1e6)), ...Array.from({ length: 500 }, () => man(1, 'militia', CX - 200 + Math.random() * 900, CY - 400 + Math.random() * 800, 1, 1e6))],
        己方被围: () => [...block(0, 'militia', CX - 60, CY - 60, 30, 6), ...Array.from({ length: 700 }, (_, i) => { const a = i * 2.4, r = 200 + (i % 9) * 30; return man(1, 'militia', CX + Math.cos(a) * r, CY + Math.sin(a) * r, 1, 1e6); })],
    };
    for (const [name, build] of Object.entries(cases)) {
        let near = Infinity, far = 0, cost = 0, wings = 0, fly = 0; const sides = new Set<number>();
        for (let k = 0; k < 12; k++) {
            const L = make('field', 'militia'); delete L.triggerScene13Skill;
            const men = build();
            Object.assign(L, { men, initPool: [400, 810], skillRatePerSec: [0, 0], over: false });
            const was = new Set(men), t0 = performance.now();
            L.triggerScene13Skill(0, 'baizhan'); cost = Math.max(cost, performance.now() - t0);
            const bows = L.men.filter((m: any) => !was.has(m)), foes = men.filter((m) => m.f === 1), r = bows[0].volley;
            near = Math.min(near, ...bows.map((m: any) => Math.min(...foes.map((o) => Math.hypot(o.x - m.x, o.y - m.y)))));
            far = Math.max(far, Math.hypot(r.dx, r.dy));
            const v = L.skillVfx.at(-1), shots = v.points.map((p: any, i: number) => Math.hypot(p.x - v.from[i % v.from.length].x, p.y - v.from[i % v.from.length].y)).sort((p: number, q: number) => p - q);
            fly = Math.max(fly, shots[shots.length >> 1]);
            const top = Math.min(...foes.map((o) => o.y)), low = Math.max(...foes.map((o) => o.y)), y = bows.reduce((n: number, m: any) => n + m.y, 0) / bows.length;
            if (y < top + 200 || y > low - 200) { wings++; sides.add(Math.sign(y - (top + low) / 2)); }
        }
        console.log(`败战计站位·${name}：离最近敌兵至少 ${Math.round(near)}，离落箭处最远 ${Math.round(far)}，火箭一般飞 ${Math.round(fly)} 以内，12 次里 ${wings} 次在侧翼，放计最慢 ${cost.toFixed(0)} 毫秒`);
        assert.ok(near >= 90, name + '：弓箭手出在敌兵堆里'); assert.ok(far <= 330 && fly <= 460, name + '：弓箭手离得太远');
        if (name === '两军对阵' || name === '短兵相接') assert.deepEqual([wings, sides.size], [12, 2], name + '：没出现在敌阵两翼');
    }
}
volley('败战计·野战·军团没有弓箭手', 'field', 'militia', [CX - 200, CY - 200], [CX + 60, CY - 300], 'archer');
volley('败战计·野战·用本军团弓箭手', 'field', 'longbowman', [CX - 260, CY - 200], [CX + 60, CY - 300], 'longbowman');
volley('败战计·攻城', 'siege', 'militia', [CX - 1600, CY - 200], [CX - 1300, CY - 300], 'archer');
volley('败战计·晋级赛·贴着敌方要塞', 'tournament', 'militia', [CX + FX - 2450, CY + FY - 200], [CX + FX - 2200, CY + FY - 300], 'archer');
console.log('全部合格');
