/**
 * 队旗自检（2026-12-25 主人令「一队中，最后至少要保留一面旗帜，直至最后一个士兵倒下」）：直接推进 Scene13WarLayer 的真实 step，不开画面。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-squad-flag.mts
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
// 四队对四队打到分出胜负：每一步，每个还有人的队都得有旗；全队死光旗才倒
for (const mode of ['field', 'tournament'] as const) {
    const L = make(mode, 'spearman'), y0 = mode === 'field' ? CY : CY - 900;
    L.spawns = Array.from({ length: 8 }, (_, i) => ({ ...L.spawns[i < 4 ? 0 : 1], lane: i }));
    L.men = L.spawns.flatMap((s: any) => Array.from({ length: s.lane % 4 === 3 ? 7 : 40 }, (_, i) => man(s.f, s.f ? 'militia' : 'spearman', CX + (s.f ? 160 : -160) + (i % 5) * 30 * (s.f ? 1 : -1), y0 + ((s.lane % 4) - 1.5) * 260 + (i / 5 | 0) * 24, s.lane, 50, { flag: i === 19 })));
    let bare = 0, last = 0, steps = 0; const total = L.men.length;
    for (let t = 0; t < 120; t += DT) {
        L.step(DT); steps++;
        const team = new Map<number, number>();
        for (const m of L.men) if (m.hp > 0) team.set(m.lane, (team.get(m.lane) ?? 0) + (m.flag ? 1 : 0));
        for (const n of team.values()) if (!n) bare++;
        for (const lane of team.keys()) if (L.men.filter((m: any) => m.lane === lane).length === 1) last++;
        if (new Set(L.men.map((m: any) => m.f)).size < 2) break;
    }
    console.log(`${mode === 'field' ? '野战' : '晋级赛'}：${total} 人打到剩 ${L.men.length} 人，${steps} 步里缺旗 ${bare} 次，队里只剩一人还举着旗 ${last} 步`);
    assert.ok(L.men.length < total * .7 && last > 0, '没打到残队，验不出来');
    assert.equal(bare, 0, '有队伍还有人却没有旗');
}
console.log('队旗自检通过');
