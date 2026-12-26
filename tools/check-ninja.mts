/**
 * 忍者自检（2026-12-25 主人令「能够穿过所有城墙，建筑，栅栏。敌方看不到忍者，除非忍者先攻击，攻击后现身」）：直接推进 Scene13WarLayer 的真实 step，不开画面。
 *   ① 攻城战、晋级赛：城门城墙一件没破，忍者直穿进城砍人，不碰门墙房屋；同一局换成普通步兵则进不去；
 *   ② 没出手的忍者，敌兵不锁、箭塔不射；出过手的敌兵才还手；
 *   ③ 双方场上都只剩没露面的忍者，也打得起来。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-ninja.mts
 */
import assert from 'node:assert/strict';
import { buildFortifiedRectRingOnGrid, buildCornerGateRectRingOnGrid, PASS_SQUARE_RINGS } from '../src/systems/cityWallShared';
import { TournamentFinale } from '../src/ui/scene13/Scene13Finale';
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
        spawnTick() {}, checkEnd() {}, stepArrowTowers() {}, stepEffects() {}, tickScene13Skills() {}, convertTournamentSiege() {}, playBattleSound() {},
        decorSprites: sprites, wallGates: walls, defBuildings: blds, spawns, troopsPerSprite: 10, canvas: {}, elevationLevelAt: () => 0,
        groundLayerGL: { isIce: false, isWaterAt: () => false, isBridgeAt: () => false, terrainSpeedAt: () => 1, elevationLevelAt: () => 0, elevationLiftAt: () => 0 },
    });
    if (mode === 'tournament') L.tournament = { finale: new TournamentFinale(), pools: spawns, reserves: [[], []], gates: [], cultures: ['A', 'B'], waveOut: [5, 5], heirs: [[], []], standing: [new Set(), new Set()], fallen: [[], []], sentries: [0, 0], viewerSquads: [0, 0], blasts: [0, 1].map(() => ({ gid: null, used: [], nextSec: 0 })) };
    return L;
}
/** 24 名攻方从城外出发，24 名民兵守在城心。返回：几秒砍到第一刀、敌兵锁过几次没露面的、城里还有活敌兵时动过几次门墙房屋、现身几人、被还手几次 */
function raid(mode: 'siege' | 'tournament', key: string, sec: number) {
    const L = make(mode, key), c = mode === 'siege' ? { x: CX, y: CY } : L.tournamentFortCenter(1);
    const own = Array.from({ length: 24 }, (_, i) => man(0, key, c.x - 1900 + (i % 4) * 30, c.y + ((i / 4 | 0) - 2.5) * 30, 0, 60));
    const foes = Array.from({ length: 24 }, (_, i) => man(1, 'militia', c.x - 90 + (i % 6) * 34, c.y - 150 + (i / 6 | 0) * 30, 1, 40, mode === 'siege' ? { guardPost: { x: c.x - 90 + (i % 6) * 34, y: c.y - 150 + (i / 6 | 0) * 30 } } : {}));
    L.men = [...own, ...foes];
    let first = 0, seenHidden = 0, hitBld = 0, back = 0, blocked = 0;
    for (let t = 0; t < sec; t += DT) {
        L.step(DT);
        for (const m of foes) if (m.hp > 0 && m.foe) { if (m.foe.unseen) seenHidden++; else back++; }
        for (const m of own) if (m.hp > 0) {
            if (m.foe && 'sprite' in m.foe && foes.some((o) => o.hp > 0)) hitBld++;   // 守军死光以后拆房不算
            if (m.st && !first) first = t;
            if (m.lastObsAt !== undefined) blocked++;
        }
    }
    return { first, seenHidden, hitBld, back, blocked, shown: own.filter((m) => !m.unseen).length, foeLeft: foes.filter((m) => m.hp > 0).length, standing: L.wallGates.every((b: any) => L.wallStanding(b)) };
}
for (const [mode, name] of [['siege', '攻城战'], ['tournament', '晋级赛']] as const) {
    const n = raid(mode, 'ninja', 60), p = raid(mode, 'spearman', 60);
    console.log(`${name}·忍者：第 ${n.first.toFixed(0)} 秒砍到人，打门墙房屋 ${n.hitBld} 次、被挡 ${n.blocked} 次，没露面时被锁 ${n.seenHidden} 次，现身 ${n.shown}/24，守军剩 ${n.foeLeft}/24；换成长枪兵守军剩 ${p.foeLeft}/24`);
    assert.ok(n.standing, '城墙不该破');
    assert.ok(n.first > 0 && n.foeLeft < 24, '忍者没进城砍到人');
    assert.equal(n.hitBld, 0, '忍者停下来打门墙房屋');
    assert.equal(n.blocked, 0, '忍者被墙或房屋挡住');
    assert.equal(n.seenHidden, 0, '敌兵锁住了没露面的忍者');
    assert.ok(n.back > 0, '忍者现身后敌兵不还手');
    if (mode === 'siege') assert.equal(p.foeLeft, 24, '对照的长枪兵隔着完整城墙砍到了人');
}
// 箭塔：没露面不射，露了面才射
{
    const L = make('field', 'ninja'), m = man(0, 'ninja', CX, CY, 0, 50);
    L.men = [m];
    assert.equal(L.fireDefBuildingVolley(CX + 60, CY, 0, 400, 5, 3, 'H', 1), false, '箭塔射了没露面的忍者');
    m.unseen = false;
    assert.equal(L.fireDefBuildingVolley(CX + 60, CY, 0, 400, 5, 3, 'H', 1), true, '箭塔不射露了面的忍者');
}
// 两边都只剩没露面的忍者
{
    const L = make('field', 'ninja');
    L.men = [0, 1].flatMap((f) => Array.from({ length: 10 }, (_, i) => man(f as 0 | 1, 'ninja', CX + (f ? 300 : -300), CY + (i - 5) * 30, f, 40)));
    for (let t = 0; t < 60; t += DT) L.step(DT);
    const left = [0, 1].map((f) => L.men.filter((m: any) => m.f === f && m.hp > 0).length);
    console.log(`双方各 10 名忍者对打 60 秒，剩 ${left.join(' 对 ')}`);
    assert.ok(Math.min(...left) < 10, '谁也看不见谁，打不起来');
}
console.log('全部合格');
process.exit(0);
