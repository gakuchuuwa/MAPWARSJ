/**
 * 晋级赛出城自检：城中心一整批兵撤岗出击，直接推进 Scene13WarLayer 的真实 step（三圈墙、民居、城门照真实排布），60 秒内要全部出城，且大多数走城门而不是穿墙。
 * 2026-12-23 主人报「这些士兵卡在城门这里出不来了」时，改前 90 秒还有八成堵在内墙与中墙之间。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-tournament-sally.mts
 */
import assert from 'node:assert/strict';
import { buildFortifiedRectRingOnGrid, buildCornerGateRectRingOnGrid, PASS_SQUARE_RINGS } from '../src/systems/cityWallShared';
import { fortFootprint, tournamentFortBuildings } from '../src/systems/tournamentFortLayout';
import { createRandom } from '../src/ui/scene13/Random';
import { TournamentFinale } from '../src/ui/scene13/Scene13Finale';
const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { window: globalThis, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
    document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null },
    addEventListener() {}, removeEventListener() {}, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080,
    location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }) });
const { Scene13WarLayer } = await import('../src/ui/Scene13WarLayer') as any;
const { TOURNAMENT_FORT_X: FXX, TOURNAMENT_FORT_Y: FYY } = await import('../src/ui/scene13/Scene13TournamentGround') as any;
let seed = 7; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const TW = 96, TH = 48, CX = 6000, CY = 3000, DT = 1 / 30;
const seg = PASS_SQUARE_RINGS.inner.segI;
const rings = [buildFortifiedRectRingOnGrid(seg, seg, TW, TH), buildCornerGateRectRingOnGrid(seg + 6, seg + 6, TW, TH), buildFortifiedRectRingOnGrid(seg + 12, seg + 12, TW, TH)];
// 城内建筑照真实格位表摆，再加正中的城堡；两座要塞各抽一种朝向
const blocks = (f: number, turn: number): number[][] => [...tournamentFortBuildings(createRandom(`城${f}${turn}`).next, f === 1).map((p) => [p.a + 0.5, p.bb + 0.5, fortFootprint(p.b) / 2]), [0.5, 0.5, 2]];
function make(nPer: number, foeAt: [number, number], keys: string[], turn: number) {
    const L = new Scene13WarLayer();
    const sprites: any[] = [], walls: any[] = [], blds: any[] = [];
    const sp = (x: number, y: number, h = .95) => { const s = { asset: '', x, y, flip: false, layer: 'world', obstruction: { x: h, y: h }, obstructionContactSec: 0, obstructionTouched: false, obstructionDisabled: false }; sprites.push(s); return s; };
    for (const f of [0, 1] as const) {
        const ox = CX + (f ? FXX : -FXX), oy = CY + FYY - TH / 2;
        rings.forEach((r, ring) => r.pieces.forEach((p: any) => {
            const x = ox + p.x, y = oy + p.y, gate = p.type === 'GATE', s = p.gateDir === 'SE' ? 1 : -1;
            walls.push({ f, ring, key: gate ? 'STONE_GATE' : 'STONE_WALL', x, y, hp: 1e9, maxHp: 1e9, claims: 0, claimsNext: 0, atkNext: 0, atkers: 0, linked: true, sprite: sp(x, y), extraSprites: gate ? [-3, -2, -1, 1, 2, 3].map((k) => sp(x + k * 24, y + k * 12 * s)) : undefined });
        }));
        for (const [i, j, h] of blocks(f, turn)) {
            const s = sp(ox + (i - j) * TW / 2, oy + (i + j) * TH / 2, h);
            blds.push({ f, key: 'BLD:H', x: s.x, y: s.y, hp: 1e9, maxHp: 1e9, claims: 0, claimsNext: 0, atkNext: 0, atkers: 0, bld: { name: 'H' }, sprite: s, cd: 1e9 });
        }
    }
    const spawns = keys.map((key, lane) => ({ f: 1, key, pop: 1, pool: 0, x: 0, y: 0, lane, row: 0, spawned: 0, slotN: 0 }));
    Object.assign(L, { worldCX: CX, worldCY: CY, battleSec: 1, deployT: 0, battleType: 'field', marching: false, advanceVec: [{ x: 1, y: 0 }, { x: -1, y: 0 }], sideVec: [{ x: 0, y: 1 }, { x: 0, y: 1 }], spawnTick() {}, checkEnd() {}, stepArrowTowers() {}, stepEffects() {}, tickScene13Skills() {}, convertTournamentSiege() {},
        decorSprites: sprites, wallGates: walls, defBuildings: blds, spawns, troopsPerSprite: 10, canvas: {}, groundLayerGL: { isIce: false, isWaterAt: () => false, terrainSpeedAt: () => 1, elevationLevelAt: () => 0, elevationLiftAt: () => 0 },
        tournament: { finale: new TournamentFinale(), pools: spawns, reserves: [[], []], gates: [], cultures: ['A', 'B'], waveOut: [5, 5], heirs: [[], []], standing: [new Set(), new Set()], fallen: [[], []], sentries: [0, 0], viewerSquads: [0, 0], blasts: [{ gid: null, used: [], nextSec: 0 }, { gid: null, used: [], nextSec: 0 }] } });
    const c = L.tournamentFortCenter(1), men: any[] = [];
    const man = (f: 0 | 1, key: string, x: number, y: number, i: number, lane: number, dep = 0, slotY = 0): any => ({ f, key, lane, zid: i, x, y, tx: x, ty: y, prevX: x, prevY: y, anchorX: x, anchorY: y, y0: y, hp: 1e9, dir: 0, ph: 0, st: 0, foe: null, next: (i % 6) * .03, fightT: 0, aimT: (i % 15) * .033, fadeT: 0, sepX: 0, sepY: 0, netT: 0, stuckT: 0, stepMax: 0, jx: Math.random() * 40 - 20, jy: Math.random() * 40 - 20, dep, slotY, pop: 1, claims: 0, claimsNext: 0, atkers: 0, atkNext: 0, lock: 0 });
    keys.forEach((key, lane) => { for (let k = 0; k < nPer; k++) {
        const files = 6, dep = ((k / files) | 0) * 30, slotY = (k % files - 2.5) * 30;
        const [x, y] = L.tournamentSentrySpot(1, c.x + (lane % 3 - 1) * 200 + dep * .5, c.y + ((lane / 3 | 0) - 1) * 150 + slotY * .5);
        men.push(man(1, key, x, y, men.length, lane, dep, slotY));
    } });
    for (let i = 0; i < 40; i++) men.push(man(0, 'militia', CX + foeAt[0] + (i % 8) * 30, CY + foeAt[1] + (i / 8 | 0) * 30, 5000 + i, -1));
    L.men = men;
    const step = L.stepMan.bind(L); L.stepMan = (m: any, ...r: any[]) => { if (m.f === 1) step(m, ...r); };
    return L;
}
const keys = ['militia', 'spearman', 'militia', 'spearman', 'militia', 'archer', 'archer', 'archer', 'militia'];
for (const [turn, foeAt] of ([[0, 0], [600, 1200]] as [number, number][]).entries()) {
    const L = make(40, foeAt, keys, turn), own = L.men.filter((m: any) => m.f === 1), ghosts = new Set<any>();
    for (let n = 0; n < 60 / DT; n++) {
        L.step(DT);
        for (const m of own) if ((m.wallGhostT ?? 0) > 0) ghosts.add(m);
    }
    const left = own.filter((m: any) => L.tournamentRingOf(1, m.x, m.y) < 3).length;
    console.log(`敌在 ${foeAt}：${own.length} 人出击，60 秒后还在城里 ${left} 人，穿过自家墙或房屋的 ${ghosts.size} 人`);
    assert.ok(left <= own.length * 0.02, '还有人堵在城里');
    assert.ok(ghosts.size < own.length * 0.4, '太多人穿墙，没走城门');
}
console.log('全部合格');
process.exit(0);
