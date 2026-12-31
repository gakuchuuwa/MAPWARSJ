/**
 * 晋级赛攻城目标自检（靠近城门城墙的变器械、先打门、进城拆建筑、有兵先打兵、砸墙挨箭会去追弓手、落石只伤弹着点）：直接调用 Scene13WarLayer 的真实方法，墙圈用真实排布，不跑游戏。
 * 末尾另查六计（一万保底、同时集满先后随机）与卡死收场。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-tournament-siege-gate.mts
 */
import assert from 'node:assert/strict';
import { TournamentFinale } from '../src/ui/scene13/Scene13Finale';
import { buildFortifiedRectRingOnGrid, buildCornerGateRectRingOnGrid, PASS_SQUARE_RINGS } from '../src/systems/cityWallShared';
import { Scene13WallIndex } from '../src/ui/scene13/Scene13WallIndex';
import { MIN_RANGE_TYPES, SUICIDE_TYPES, SUICIDE_BLD_MULT } from '../src/ui/scene13/Scene13ProjectilesAndFx';
import { TOURNAMENT_SIEGE_CONVERT_R, TOURNAMENT_BLAST_GAP_SEC, DE_RULER_K, DE_TILE_PX, HKEY, CELL_R } from '../src/ui/scene13/Scene13CombatMath';

// 浏览器空壳：只为能载入战斗层模块
const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, {
    window: globalThis, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
    document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null },
    addEventListener() {}, removeEventListener() {}, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080,
    location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }),
});
const { Scene13WarLayer } = await import('../src/ui/Scene13WarLayer') as any;
const { hitBuilding, buildingDefense } = await import('../src/ui/scene13/Scene13CityFight');
const { CITY_TYPE_GATE_FLOOR_SEC, dmgVs } = await import('../src/ui/scene13/Scene13CombatMath');
const { WALL_GATE_STATS } = await import('../src/ui/scene13/Scene13UnitTables');
const { pieceKind } = await import('../src/ui/scene13/Scene13StrategicCity');
const { WAR_TYPES } = await import('../src/data/WarTypes');
const { orderDefectors } = await import('../src/ui/scene13/Scene13Skills');

const TW = 96, TH = 48, CX = 6000, CY = 3000;
const seg = PASS_SQUARE_RINGS.inner.segI;
const rings = [
    buildFortifiedRectRingOnGrid(seg, seg, TW, TH),
    buildCornerGateRectRingOnGrid(seg + 6, seg + 6, TW, TH),
    buildFortifiedRectRingOnGrid(seg + 12, seg + 12, TW, TH),
];
type Wall = { f: 0 | 1; key: string; x: number; y: number; hp: number; maxHp: number; claims: number; atkNext: number; sprite: any; extraSprites?: any[]; linked: true; ring: number };
/** 两座要塞的三圈墙门，摆法同 buildDeCity + registerWallGatePiece */
function buildWalls(): Wall[] {
    const out: Wall[] = [];
    const sp = (x: number, y: number) => ({ asset: '', x, y, flip: false, obstruction: { x: 0.95, y: 0.95 } });
    for (const f of [0, 1] as const) rings.forEach((r, ring) => r.pieces.forEach((p) => {
        const x = CX + (f ? 38 : -38) * TW + p.x, y = CY - TH / 2 + p.y;
        const gate = p.type === 'GATE', s = (p as { gateDir?: string }).gateDir === 'SE' ? 1 : -1;
        const key = gate ? 'STONE_GATE' : 'STONE_WALL', hp = WALL_GATE_STATS[key].hp;
        out.push({
            f, ring, key, x, y, hp, maxHp: hp, claims: 0, atkNext: 0, linked: true, sprite: { ...sp(x, y), asset: 'BUILDING:STONE_WALL_' + p.type },
            extraSprites: gate ? [-3, -2, -1, 1, 2, 3].map((k) => sp(x + k * 24, y + k * 12 * s)) : undefined,
        });
    }));
    return out;
}
const RANGE: Record<string, number> = { mangonel: 360, trebuchet: 640, bombard_cannon: 560 };
const KIT = ['battering_ram', 'mangonel', 'trebuchet', 'bombard_cannon', 'scorpion', 'battering_ram', 'mangonel', 'trebuchet', 'scorpion'];
function layer(): any {
    const L = Object.create(Scene13WarLayer.prototype);
    Object.assign(L, {
        finale: new TournamentFinale(), campWalls: [], campRings: [], tournament: {}, siegeBlasts: [0, 1].map(() => ({ gid: null, used: [], nextSec: 0 })), siegeCrewPop: new WeakMap(), wallBreachRatios: new WeakMap(), pendingWallFalls: [], battleType: 'field', worldCX: CX, worldCY: CY, battleSec: 1, men: [], wallGates: buildWalls(), wallIndex: new Scene13WallIndex(),
        defBuildings: [], tourIntrudersSec: -1, tourIntruders: [[], []], tourOpenFoeSec: -1, tourOpenFoe: new Map(), spawns: [], siegeTeamOf: new WeakMap(), sideGeneralId: [null, null], sideCulture: ['CENTRAL', 'CENTRAL'], rosterVer: 0, manSeq: 1,
        tournamentBreach: [[false, false, false], [false, false, false]], tournamentBreachSec: -1, laneTargets: new Map(), sideVec: [{ x: 0, y: 1 }, { x: 0, y: 1 }], gr: new Map(), gm: new Map(), grNot: [new Map(), new Map()],
        siegeKitFor: () => KIT, sideLegionName: () => '', ensureType() {}, radiusOf: () => 14, leashHome: () => null, fwdOf: () => ({ x: 1, y: 0 }), sideOf: () => ({ x: 0, y: 1 }), releaseReservedTarget() {},
        statsFor: (k: string) => ({ hp: 100, rng: (RANGE[k] ?? 0) * DE_RULER_K, spd: 40, sight: 600 }),
    });
    return L;
}
const man = (x: number, y: number, lane: number) => ({ f: 0, key: 'militia', x, y, lane, hp: 40, jx: 0, jy: 0, zid: lane });
const gateDist = (L: any, m: any) => Math.sqrt(Math.min(...L.wallGates.filter((b: Wall) => b.f === 1 && b.key === 'STONE_GATE').map((b: Wall) => L.bldDist2(m.x, m.y, b))));

// ① 每件墙门认对圈；外圈任何一件倒了，只算外圈有缺口
{
    const L = layer();
    for (const b of L.wallGates) assert.equal(L.tournamentWallRing(b), b.ring, `墙件认错圈（${b.x - CX},${b.y - CY}）`);
    for (const b of L.wallGates as Wall[]) {
        b.sprite.destroyed = true; L.battleSec++;
        L.refreshTournamentBreach();
        assert.deepEqual(L.tournamentBreach[b.f], [0, 1, 2].map((k) => k === b.ring), '缺口记错圈');
        b.sprite.destroyed = false;
    }
}
// ② 站外圈门边、墙边都变，墙边变出来的就地砸这段墙；同队离门最近的先变；十几队只变最近的九队
{
    const L = layer(), outer = (L.wallGates as Wall[]).filter((b) => b.f === 1 && b.ring === 2);
    for (const g of outer.filter((b) => b.key === 'STONE_GATE')) {
        const nx = Math.sign(g.x - CX - 38 * TW), ny = Math.sign(g.y - CY);   // 朝外
        const at = (d: number, lane: number) => man(g.x + nx * d * 0.447, g.y + ny * d * 0.894, lane);
        const far = at(140, 1), near = at(70, 1);
        L.men = [far, near]; L.siegeTeamOf = new WeakMap(); L.convertSiegeEngines();
        assert.ok(L.men.includes(far) && !L.men.includes(near) && L.men.some((m: any) => m.siegeW && m.x === near.x), '同队没让离门最近的先变');
        L.men = Array.from({ length: 13 }, (_, i) => at(130 - i * 6, i)); L.siegeTeamOf = new WeakMap();
        const last9 = L.men.slice(-9); L.convertSiegeEngines();
        assert.equal(L.men.filter((m: any) => m.siegeW).length, 9);
        assert.ok(last9.every((m: any) => !L.men.includes(m)), '变的不是离门最近的九队');
    }
    let tried = 0;
    for (const w of outer.filter((b) => b.key === 'STONE_WALL')) {
        const m = man(w.x + Math.sign(w.x - CX - 38 * TW) * 30, w.y + Math.sign(w.y - CY) * 50, 1);
        if (gateDist(L, m) < TOURNAMENT_SIEGE_CONVERT_R) continue;
        tried++; L.men = [m]; L.siegeTeamOf = new WeakMap(); L.convertSiegeEngines();
        const ram = L.men[0];
        assert.ok(ram !== m && ram.siegeW, '贴着城墙的兵没变');
        const hit = L.siegeFirstTier(ram);
        assert.ok(hit.length && hit.every((b: Wall) => b.key === 'STONE_WALL' && b.f === 1 && b.ring === 2 && L.bldDist2(ram.x, ram.y, b) <= TOURNAMENT_SIEGE_CONVERT_R ** 2), '墙边变出来的冲车没就地砸墙');
        // 离墙还远的不变
        const off = man(w.x + Math.sign(w.x - CX - 38 * TW) * 400, w.y + Math.sign(w.y - CY) * 400, 1);
        L.men = [off]; L.convertSiegeEngines();
        assert.ok(L.men[0] === off, '离墙还远的兵也变了');
    }
    assert.ok(tried > 60);
}
// ②′ 自爆兵：变出一秒就炸。每位武将只有配置里那几个，隔够了才变下一个，不再连着变、连着炸；冲车打坏照补
{
    const L = layer(), g = (L.wallGates as Wall[]).find((b) => b.f === 1 && b.ring === 2 && b.key === 'STONE_GATE')!;
    const at = (lane: number) => man(g.x + Math.sign(g.x - CX - 38 * TW) * 31, g.y + Math.sign(g.y - CY) * 63, lane);
    L.siegeKitFor = () => ['battering_ram', 'battering_ram', 'petard', 'petard', 'petard', 'mangonel'];
    L.men = Array.from({ length: 200 }, (_, i) => at(i % 10));
    const blasts: number[] = [];
    let rams = 0;
    const play = (sec: number) => {
        for (const end = L.battleSec + sec; L.battleSec < end; L.battleSec++) {
            const before = new Set(L.men);
            L.convertSiegeEngines();
            for (const m of L.men) if (!before.has(m)) { if (SUICIDE_TYPES.has(m.key)) blasts.push(L.battleSec); else if (m.key === 'battering_ram') rams++; }
            L.men = L.men.filter((m: any) => !SUICIDE_TYPES.has(m.key));   // 炸了
        }
    };
    L.sideGeneralId[0] = 'a';
    play(200);
    assert.equal(blasts.length, 3, `一位武将变了 ${blasts.length} 个自爆兵，配置里只有三个`);
    L.men = L.men.filter((m: any) => m.key !== 'battering_ram');
    play(5);
    assert.equal(rams, 4, '冲车打坏了没补上');
    L.sideGeneralId[0] = 'b';
    play(200);
    assert.equal(blasts.length, 6, '换了武将没重新给自爆兵');
    assert.ok(blasts.every((t, i) => !i || t - blasts[i - 1] >= TOURNAMENT_BLAST_GAP_SEC), `自爆兵隔得太近：${blasts}`);
}
// ②″ 攻城战：只有攻方变，三个兵换一件，最多九件；进了城的不为旁边的门再变；最后几个兵不变；投石先退出盲区
{
    const L = layer(), walls = (L.wallGates as Wall[]).filter((b) => b.f === 1 && b.ring === 2), c = { x: CX + 38 * TW, y: CY - TH / 2 };
    const cheb = (p: { x: number; y: number }) => { const [a, b] = L.tileAB(p.x, p.y), [ca, cb] = L.tileAB(c.x, c.y); return Math.max(Math.abs(a - ca), Math.abs(b - cb)); };
    Object.assign(L, { tournament: null, battleType: 'siege', deployT: 0, wallGates: walls, deCity: {}, deCityCenter: c, siegeWithWalls: true, relay: null, insideRing: (x: number, y: number) => cheb({ x, y }) < 20 });
    for (const g of walls.filter((b) => b.key === 'STONE_GATE')) {
        const nx = Math.sign(g.x - c.x), ny = Math.sign(g.y - c.y);
        const at = (d: number, lane: number, f = 0) => ({ ...man(g.x + nx * d * 0.447, g.y + ny * d * 0.894, lane), f, pop: 1 });
        const run = (men: any[]) => { L.men = men; L.siegeTeamOf = new WeakMap(); L.convertSiegeEngines(); return L.men.filter((m: any) => m.siegeW); };
        const far = at(90, 1);
        const three = [at(60, 1), at(65, 1), at(70, 1)];
        assert.equal(run([...three, far, at(80, 2)]).length, 1, '三个兵没变成一件');
        assert.ok(three.every((m) => !L.men.includes(m)) && L.men.includes(far) && L.men.length === 3, '换下的不是离门最近的三个本队兵');
        assert.equal(L.siegeCrewLeft(), 3);
        assert.equal(run([at(60, 1), at(65, 1)]).length, 0, '两个兵也变了');
        assert.equal(run([at(60, 1), at(65, 1), at(70, 1)]).length, 0, '把最后三个兵变没了');
        assert.equal(run(Array.from({ length: 12 * 5 }, (_, i) => at(60 + (i % 5) * 8, i % 12))).length, 9, '没封顶九件');
        assert.equal(L.men.length, 60 - 27 + 9);
        assert.equal(run(Array.from({ length: 20 }, (_, i) => at(60, i % 4, 1))).length, 0, '守方也变了');
        assert.equal(run(Array.from({ length: 20 }, (_, i) => at(-90, i % 4))).length, 0, '城里的兵也变了');
        const w = walls.filter((b) => b.key === 'STONE_WALL' && (b as any).section?.gate === g).sort((p, q) => Math.hypot(q.x - g.x, q.y - g.y) - Math.hypot(p.x - g.x, p.y - g.y))[0];
        const by = (side: number, i: number) => ({ ...man(w.x + nx * side * 30, w.y + ny * side * 60, i % 2), f: 0, pop: 1 });
        const [ram] = run(Array.from({ length: 8 }, (_, i) => by(1, i)));
        assert.ok(ram, '攻城战贴着城墙的兵没变');
        assert.ok(L.siegeFirstTier(ram).every((b: any) => b.key === 'STONE_WALL') && L.siegeFirstTier(ram).some((b: any) => b.section.gate === g), '攻城战墙边变出来的没就地砸墙');
        assert.equal(run(Array.from({ length: 8 }, (_, i) => { const k = 130 / Math.hypot(w.x - c.x, w.y - c.y); return { ...man(w.x - (w.x - c.x) * k, w.y - (w.y - c.y) * k, i % 2), f: 0, pop: 1 }; })).length, 0, '城里贴着墙的兵也变了');
        const cat = { ...at(60, -1), key: 'mangonel', siegeW: true }, d0 = Math.sqrt(L.bldDist2(cat.x, cat.y, g));
        L.men = [cat]; L.search = () => null;
        const aim = L.aimAtRaw(cat);
        assert.ok(d0 < MIN_RANGE_TYPES.mangonel && Math.sqrt(L.bldDist2(aim.x, aim.y, g)) > d0, '投石贴着门没往外退');
        delete L.search;
    }
}
// ③ 目标：圈外只认外圈四门；外圈破了才认中圈，越过的门不回头打
{
    const L = layer(), at = (x: number, y: number) => ({ f: 0, x, y });
    const ringsOf = (m: any) => [...new Set(L.siegeFirstTier(m).map((b: Wall) => b.ring))].sort().join();
    const out = at(CX, CY), inOuter = at(CX + 38 * TW - 17.5 * TW, CY);
    assert.equal(ringsOf(out), '2'); assert.equal(L.siegeFirstTier(out).length, 4);
    const g = L.wallGates.find((b: Wall) => b.f === 1 && b.ring === 2 && b.key === 'STONE_GATE');
    g.sprite.destroyed = true; L.battleSec++;
    assert.equal(ringsOf(out), '1,2'); assert.equal(ringsOf(inOuter), '1');
}
// ③′ 破门拉近：只认中圈城门，一座城只拉第一次；外圈、内圈的门和塌墙都不拉
{
    const L = layer(), shots: Wall[] = [];
    Object.assign(L, { userInteractingTimer: 0, playBattleSound() {}, spawnFx() {}, collapseToRubble() {}, elevationLiftAt: () => 0, wallBreachRatio: () => 0 });
    L.camera = { focus: (kind: string, b: Wall) => { assert.equal(kind, 'breach'); shots.push(b); } };
    const order = [2, 0, 1].flatMap((ring) => (L.wallGates as Wall[]).filter((b) => b.ring === ring));
    for (const b of order) { L.battleSec++; L.collapseOneWall(b); }
    assert.ok(order.filter((b) => b.key === 'STONE_GATE' && b.ring === 1).length > 2);
    assert.deepEqual(shots.map((b) => `${b.f}${b.ring}${b.key}`), ['01STONE_GATE', '11STONE_GATE'], '破门镜头不是每座城的中圈城门各一次');
}
// 共用血槽：真实两座三圈要塞，内外圈四门、中圈八门；每节墙只跟同一面上最近的门。
{
    assert.equal(pieceKind('SCEN_TORII_GATE'), 'building');
    for (const dir of ['FENCE_GATE_SE', 'DARK_GATE_PALISADE_NE', 'ASIA_GATE_STONE_NE', 'ASIA_GATE_FORTIFIED_SE']) assert.equal(pieceKind(dir), 'gate');
    const L = layer(), shots: any[] = [], sounds: string[] = [];
    Object.assign(L, { userInteractingTimer: 0, camera: { focus: (_: string, b: any) => shots.push(b) },
        playBattleSound: (k: string) => sounds.push(k), spawnFx() {}, elevationLiftAt: () => 0, defenderCityType: 'pass' });
    L.ensureGateInfo();
    const gates = L.wallGates.filter((b: Wall) => b.key === 'STONE_GATE');
    assert.equal(new Set(gates.map((b: any) => b.section)).size, 32);
    for (const b of L.wallGates) {
        assert.ok(b.section, '城角、城墙要归进墙段');   // 2026-12-31 主人令：城角和城门城墙绑一起
        const candidates = gates.filter((g: any) => g.f === b.f && g.ring === b.ring && Math.abs(g.x - b.x) === 2 * Math.abs(g.y - b.y));
        const dist = (g: any) => Math.hypot(g.x - b.x, g.y - b.y);
        assert.equal(dist(b.section.gate), Math.min(...candidates.map(dist)), '城墙没有归最近的门');
        assert.equal(b.section.gate.f, b.f);
        assert.equal(b.section.gate.ring, b.ring);
        assert.equal(b.section.members.filter((p: any) => p === b).length, 1);
        assert.equal(b.hp, 4125);
    }
    const g = gates.find((b: any) => b.f === 1 && b.ring === 1);
    const parts = g.section.members, walls = parts.filter((b: Wall) => b !== g);
    assert.ok(walls.length > 1);
    // 四种破口档轮着给，核对共用血槽时每节墙仍各破各的
    const LEVELS = [0.75, 0.5, 0.25, 0];
    walls.forEach((w: any, i: number) => { w.destrAssets = ['WALL_D25', 'WALL_D50', 'WALL_D75']; w.sprite.asset = 'WALL'; L.wallBreachRatios.set(w, LEVELS[i % 4]); });
    // 血剩 75%、50%、25% 时，四种墙各自该是什么样（0＝完好，1～3＝D25～D75）
    const LOOKS = [[0, 0, 0, 1], [0, 1, 1, 2], [0, 1, 2, 3]];
    hitBuilding.call(L, walls[0], 1e6);
    assert.equal(g.hitAt, 1);
    L.gateSpriteSet = null; L.ensureGateInfo();
    assert.equal(g.hp, 4125, '重算墙索引时重复加血');
    for (let k = 1; k <= 3; k++) {
        L.battleSec = 1 + k * 35 / 4;
        hitBuilding.call(L, k === 2 ? g : walls.at(-1), 1e6);
        for (const b of parts) {
            assert.equal(b.hp, 4125 * (1 - k / 4));
            assert.ok(L.wallStanding(b) && b.sprite.obstruction && b.hitAt === 1);
        }
        walls.forEach((w: any, i: number) => {
            const want = LOOKS[k - 1][i % 4];
            assert.equal(w.sprite.asset, want ? 'BUILDINGANIM:WALL_D' + want * 25 : 'WALL', '各节墙破损程度不对');
        });
        assert.equal(L.tournamentMidGateDown(1), false);
    }
    L.battleSec = 36;
    hitBuilding.call(L, walls[0], 1e6);
    hitBuilding.call(L, g, 1e6);
    assert.equal(L.tournamentMidGateDown(1), true);
    assert.ok(shots.length === 1 && shots[0] === g);
    assert.deepEqual(sounds, ['wall_collapse']);
    for (const b of L.wallGates) {
        const down = b.section === g.section;
        assert.equal(L.wallStanding(b), !down, '误伤了邻门或另一圈墙，或本段城角没一起倒');
        if (down) {
            assert.equal(b.hp, 0);
            for (const sp of [b.sprite, ...b.extraSprites ?? []]) assert.ok(sp.obstructionDisabled && !sp.obstruction);
        }
    }
    // 当场放行，墙体从门向外逐节倒，倒完各停在自己的破口档
    const falls = L.pendingWallFalls;
    assert.equal(falls.length, walls.length);
    assert.ok(new Set(falls.map((p: any) => p.at)).size > 1, '整段墙同时倒下');
    const far = (b: any) => Math.hypot(b.x - g.x, b.y - g.y);
    for (const p of falls) for (const q of falls) if (far(p.b) < far(q.b) - 1) assert.ok(p.at < q.at, '不是从门向外倒');
    for (const p of falls) L.collapseOneWall(p.b, true);
    walls.forEach((w: any, i: number) => assert.equal(w.sprite.asset,
        'BUILDINGANIM:' + ['WALL_D25', 'WALL_D50', 'WALL_D75', 'FOUNDATION_1X1_RUBBLE'][i % 4], '塌后没停在自己的破口档'));
    assert.equal(sounds.length, 1, '逐节倒塌重复播了倒塌音');
    // 真实抽档：四种都要抽得到
    const fresh = layer(), seen = new Set(fresh.wallGates.filter((b: any) => b.key !== 'STONE_GATE').map((b: any) => fresh.wallBreachRatio(b)));
    assert.deepEqual([...seen].sort(), [0, 0.25, 0.5, 0.75]);
}
// 五种据点、三种门材质：先打墙再打门，计时不重置；篱笆门两扇只有一条血。
for (const [city, row] of Object.entries(CITY_TYPE_GATE_FLOOR_SEC)) for (const material of ['wood', 'stone', 'fortified'] as const) {
    const L = layer(), wood = material === 'wood';
    const base = WALL_GATE_STATS[wood ? 'WOOD_WALL' : material === 'fortified' ? 'FORTIFIED_GATE' : 'STONE_GATE'].hp;
    const part = (t: number, gate: boolean) => {
        const x = CX + 48 * t, y = CY + 24 * t, asset = (wood ? 'FENCE_' : 'STONE_') + (gate ? 'GATE_SE' : 'WALL_SE');
        return { f: 1, x, y, hp: base, maxHp: base, key: gate ? 'STONE_GATE' : wood ? 'WOOD_WALL' : material === 'fortified' ? 'FORTIFIED_WALL' : 'STONE_WALL',
            sprite: { x, y, asset, obstruction: { x: 0.95, y: 0.95 } }, claims: 0, atkNext: 0 };
    };
    const g = part(wood ? -0.5 : 0, true), w = part(wood ? 1.5 : 2.5, false);
    Object.assign(L, { tournament: null, battleType: 'siege', defenderCityType: city, siegeWithWalls: true,
        campWalls: [], campRings: [], wallGates: wood ? [g, part(0.5, true), w, part(-1.5, false)] : [g, w, part(-2.5, false)],
        playBattleSound() {}, spawnFx() {}, elevationLiftAt: () => 0, userInteractingTimer: 1 });
    L.ensureGateInfo();
    const hp = { wood: 810, stone: 4125, fortified: 6000 }[material];
    assert.ok(L.wallGates.every((b: any) => b.hp === hp && b.section.gate === g));
    assert.ok(buildingDefense(g as any).meleeArmor < buildingDefense(w as any).meleeArmor);
    assert.ok(buildingDefense(g as any).pierceArmor < buildingDefense(w as any).pierceArmor);
    for (const key of ['elite_iron_pagoda', 'battering_ram', 'petard']) {
        assert.ok(dmgVs(WAR_TYPES[key], buildingDefense(g as any)) > dmgVs(WAR_TYPES[key], buildingDefense(w as any)),
            key + ' 打 ' + material + ' 门的伤害没有高于同段墙');
    }
    hitBuilding.call(L, w as any, 1e6);
    L.battleSec += row[material] / 2;
    hitBuilding.call(L, g as any, 1e6);
    assert.equal(w.hp, hp / 2);
    assert.equal(L.isDefenderGateDestroyed(), false);
    L.battleSec += row[material] / 2;
    hitBuilding.call(L, w as any, 1e6);
    assert.ok(L.wallGates.every((b: any) => !L.wallStanding(b) && b.hp === 0));
    assert.equal(L.isDefenderGateDestroyed(), true);
}
// 同一发爆破覆盖多节墙，只按实际命中的部件结算一次。近战兵可在墙根就近挥刀。
{
    const L = layer();
    Object.assign(L, { sideBonus: [1, 1], frenzyDmgMul: () => 1, frenzyAtkSpdMul: () => 1 });
    L.ensureGateInfo();
    const w = L.wallGates.find((b: any) => b.f === 1 && b.ring === 2 && b.key === 'STONE_WALL' && b.section
        && Math.abs(b.x - b.section.gate.x) > 300 && b.x < CX + 38 * TW && b.y < CY - 200);
    const g = w.section.gate;
    const m = man(w.x - 48, w.y - 24, 0);
    L.men = [m];
    const target = L.search(m, 700);
    assert.ok(target?.section === g.section && target.key === 'STONE_WALL', '近战兵越过身边的墙挤去砍门');
    Object.assign(L, { tournament: null, battleType: 'siege', siegeWithWalls: true, insideRing: () => false });
    L.laneTargets.set(0, { targetBld: g });
    const siegeTarget = L.search(m, 700);
    assert.ok(siegeTarget?.section === g.section && siegeTarget.key === 'STONE_WALL', '攻城战分队锁门后，近战兵没能就近攻墙');
    const shooter = { ...WALL_GATE_STATS.STONE_GATE, atk: 100, reload: 1 };
    hitBuilding.call(L, g, 1);
    L.battleSec += 60;
    L.splash({ ...m, key: 'petard', x: w.x, y: w.y, foe: w }, 100, shooter, 1);
    assert.equal(g.hp, 4125 - dmgVs(shooter, buildingDefense(w)) * SUICIDE_BLD_MULT);
    const edge = g.extraSprites[0], before = g.hp;
    L.splash({ ...m, key: 'petard', x: edge.x - 48, y: edge.y - 24, foe: g }, 75, shooter, 1);
    assert.equal(g.hp, before - dmgVs(shooter, buildingDefense(g)) * SUICIDE_BLD_MULT, '贴门塔爆破时漏算了门的碰撞体');
    assert.ok(w.section.members.every((b: any) => b.hp === g.hp));
}
// ④ 贴着门变出的远程器械：先退出射击盲区，再锁住同一座门开打
{
    const L = layer();
    for (const key of Object.keys(RANGE)) for (const g of (L.wallGates as Wall[]).filter((b) => b.f === 1 && b.ring === 2 && b.key === 'STONE_GATE')) {
        const m: any = { ...man(g.x + Math.sign(g.x - CX - 38 * TW) * 40, g.y + Math.sign(g.y - CY) * 50, -1), key, siegeW: true };
        L.men = [m];
        const minR = MIN_RANGE_TYPES[key];
        assert.ok(gateDist(L, m) < minR);
        let foe = null, steps = 0;
        for (; steps < 400 && !(foe = L.search(m, 600, minR)); steps++) {
            const t = L.aimAtRaw(m), d = Math.hypot(t.x - m.x, t.y - m.y) || 1;
            m.x += (t.x - m.x) / d * Math.min(4, d); m.y += (t.y - m.y) / d * Math.min(4, d);
        }
        assert.equal(foe, g, `${key} 没锁住身边这座门`);
        const d = Math.sqrt(L.bldDist2(m.x, m.y, g));
        assert.ok(d >= minR && d < minR + 40, `${key} 停在离门 ${d.toFixed(0)}，盲区 ${minR.toFixed(0)}`);
    }
}
// ⑤～⑧ 用的建筑：外层兵营、外层民居、内城城堡（圈号按 r = 等轴半距）
const bld = (f: 0 | 1, name: string, i: number, j: number, half: number): any => {
    const x = CX + (f ? 38 : -38) * TW + (i - j) * TW / 2, y = CY - TH / 2 + (i + j) * TH / 2;
    return { f, key: 'BLD:' + name, x, y, hp: 900, maxHp: 900, claims: 0, atkNext: 0, atkers: 0, bld: { name }, sprite: { asset: 'BUILDING:' + name, x, y, flip: false, obstruction: { x: half, y: half } } };
};
const town = (): any[] => ([0, 1] as const).flatMap((f) => [bld(f, 'HOUSE', -17.5, -3.5, 1), bld(f, 'BARRACKS', -17, 13, 1.5), bld(f, 'HOUSE2', -11.5, -3.5, 1), bld(f, 'CASTLE', 0.5, 0.5, 2)]);
const name = (b: any) => (b ? b.bld?.name ?? `${b.key}${b.ring ?? ''}` : null);
const breakGate = (L: any, f: 0 | 1, ring: number) => { const g = L.wallGates.find((b: Wall) => b.f === f && b.ring === ring && b.key === 'STONE_GATE'); g.sprite.destroyed = true; L.battleSec++; };
// ⑤ 士兵：双方对称；外圈没破不隔墙锁建筑；进了城打最近的建筑；普通远程兵全场还有够得着的兵就不拆房；自己城里进了敌兵先回城
for (const f of [0, 1] as const) for (const key of ['militia', 'archer']) {
    const L = layer(); L.defBuildings = town(); RANGE.archer = 200; L.rangedHitsBuildings = () => false;
    const s = 1 - f as 0 | 1, house = L.defBuildings.find((b: any) => b.f === s && b.bld.name === 'HOUSE');
    const at = (dx: number, dy: number) => ({ ...man(house.x + dx, house.y + dy, -1), f, key, stuckT: 0 });
    const inside = at(0, 110), outside = at(-150, -170);
    assert.equal(L.tournamentRingOf(s, inside.x, inside.y), 2); assert.equal(L.tournamentRingOf(s, outside.x, outside.y), 3);
    L.men = [outside];
    assert.ok(!L.search(outside, 450)?.bld, `${key} 隔着完整栅栏锁了城里的房子`);
    breakGate(L, s, 2);
    L.men = [inside];
    assert.equal(name(L.search(inside, 450)), 'HOUSE', `${key} 进了城不打最近的房子`);
    assert.notEqual(L.search(inside, 450).f, f);
    // 本方城里进了敌兵：近战先回城，不拆房；远程照「全场还有够得着的兵」同样先去打人
    const home = L.defBuildings.find((b: any) => b.f === f && b.bld.name === 'HOUSE');
    L.men = [inside, { ...man(home.x, home.y + 110, -1), f: s }]; L.battleSec++;
    assert.equal(L.search(inside, 450), null, `${key} 自家城里有敌兵还在拆房`);
    // 入城的是冲车：近战回去砍，弓箭手不回
    L.men = [inside, { ...man(home.x, home.y + 110, -1), f: s, siegeW: true }]; L.battleSec++;
    assert.equal(name(L.search(inside, 450)), key === 'militia' ? null : 'HOUSE');
    // 眼前有敌兵：先打兵
    const foe: any = { ...at(-30, 90), f: s, lane: 3 };
    L.men = [inside, foe]; L.battleSec++; L.grNot[f].set(HKEY((foe.x / CELL_R) | 0, (foe.y / CELL_R) | 0), [foe]);
    assert.equal(L.search(inside, 450), foe, `${key} 眼前有敌兵却去拆房`);
    L.grNot[f].clear();
    // 贴着墙却没被顶死：打房子；被顶死才砍墙
    if (key === 'militia') {
        L.men = [inside]; L.battleSec++;
        const far: any = at(0, 130);
        far.blockedBy = L.wallGates.find((b: Wall) => b.f === s && b.ring === 1 && b.key === 'STONE_WALL'); far.blockedAt = L.battleSec;
        assert.equal(name(L.search(far, 450)), 'HOUSE', '擦着墙就去砍墙');
        far.stuckT = 0.5; assert.equal(L.search(far, 450), far.blockedBy);
    }
}
// ⑥ 器械：前方还有门先打门；门全破了拆建筑，不去拆剩下的墙
{
    const L = layer(); L.defBuildings = town();
    const m: any = { ...man(CX, CY, -1), key: 'battering_ram', siegeW: true };
    assert.ok(L.siegeFirstTier(m).every((b: any) => b.key === 'STONE_GATE'));
    for (const g of L.wallGates as Wall[]) if (g.f === 1 && g.key === 'STONE_GATE') g.sprite.destroyed = true;
    L.battleSec++;
    assert.deepEqual(L.siegeFirstTier(m).map(name).sort(), ['BARRACKS', 'CASTLE', 'HOUSE', 'HOUSE2']);
    for (const b of L.defBuildings) if (b.f === 1) b.hp = 0;
    assert.ok(L.siegeFirstTier(m).every((b: any) => b.key === 'STONE_WALL') && L.siegeFirstTier(m).length > 0);
}
// ⑥′ 攻城战：士兵先找兵，路上碰到建筑才打；器械先城门、破城后门和建筑就近，最后才是墙
{
    const L = layer(), walls = (L.wallGates as Wall[]).filter((b) => b.f === 1 && b.ring === 2), c = { x: CX + 38 * TW, y: CY - TH / 2 };
    const deep = (x: number, y: number) => { const [a, b] = L.tileAB(x, y), [ca, cb] = L.tileAB(c.x, c.y); return Math.max(Math.abs(a - ca), Math.abs(b - cb)); };
    Object.assign(L, { tournament: null, battleType: 'siege', deployT: 0, wallGates: walls, defBuildings: town().filter((b: any) => b.f === 1), deCity: {}, deCityCenter: c, siegeWithWalls: true, relay: null, insideRing: (x: number, y: number) => deep(x, y) < 20 });
    L.ensureGateInfo();
    const kinds = (m: any) => [...new Set(L.siegeFirstTier(m).map((b: any) => b.bld ? '房' : b.key === 'STONE_GATE' ? '门' : '墙'))].sort().join('');
    const out: any = { ...man(CX, CY, -1), key: 'battering_ram', siegeW: true };
    assert.equal(kinds(out), '门', '城没破，器械没先打门');
    const gates = walls.filter((b) => b.key === 'STONE_GATE'), g = gates[0], gone = (b: any) => { b.sprite.obstructionDisabled = true; };
    // 正砸门墙：这一边来了敌兵算打得到，墙后的不算
    const nx = Math.sign(g.x - c.x), ny = Math.sign(g.y - c.y), by = (b: any, d: number) => ({ x: b.x + nx * d * 0.447, y: b.y + ny * d * 0.894, f: 0 });
    const post = walls.filter((w: any) => w.sprite.asset.endsWith('_POST')).sort((p, q) => Math.hypot(p.x - g.x, p.y - g.y) - Math.hypot(q.x - g.x, q.y - g.y))[0];
    for (const b of [g, walls.find((w: any) => w.section?.gate === g && w !== g)!, post]) {
        assert.equal(L.beyondWall(b, by(b, 60), by(b, 200)), false, '墙这边的敌兵被当成在墙后');
        assert.equal(L.beyondWall(b, by(b, 60), by(b, -200)), true, '墙后的敌兵被当成在这边');
    }
    // 城角外侧的敌兵绕个角就到，不算墙后
    const end = walls.filter((w: any) => w.section?.gate === g && !w.sprite.asset.endsWith('_POST')).sort((p, q) => Math.hypot(q.x - g.x, q.y - g.y) - Math.hypot(p.x - g.x, p.y - g.y))[0], ux = (end.x - g.x) / Math.hypot(end.x - g.x, end.y - g.y), uy = (end.y - g.y) / Math.hypot(end.x - g.x, end.y - g.y), far = { x: end.x + ux * 900, y: end.y + uy * 900 };
    assert.equal(L.beyondWall(end, by(end, 60), by(far, -60)), false, '城角外的敌兵被当成在墙后');
    // 别的门破了，正砸这座门的兵：跳过门后更近的敌兵，去打墙这边的；这边没人就接着砸
    {
        Object.assign(L, { foeIdxNot: [[], []], foeIdxLane: new Map(), foeIdxMen: null });
        const other = gates[1], keepOther = other.sprite.obstructionDisabled, foeAt = (d: number) => ({ ...man(0, 0, 0), ...by(g, d), f: 1 });
        other.sprite.obstructionDisabled = true; L.battleSec++;
        const m = { ...man(0, 0, -1), ...by(g, 60) }, back = foeAt(-60), front = foeAt(260);
        const look = (foes: any[], behind?: any) => { L.men = [m, ...foes]; L.grNot[0].clear(); for (const o of foes) L.grNot[0].set(HKEY((o.x / CELL_R) | 0, (o.y / CELL_R) | 0), foes.filter((p) => ((p.x / CELL_R) | 0) === ((o.x / CELL_R) | 0) && ((p.y / CELL_R) | 0) === ((o.y / CELL_R) | 0))); return L.search(m, 450, 0, false, behind); };
        assert.equal(look([back, front], g), front, '墙这边有敌兵，砸门的兵却没去打');
        assert.ok(look([back], g) !== back, '砸门的兵放下门去追墙后的敌兵');
        other.sprite.obstructionDisabled = keepOther; L.men = []; L.grNot[0].clear(); L.battleSec++;
    }
    gone(g); L.battleSec++;
    assert.equal(kinds(out), '房门', '破城后器械没把门和建筑放在一起就近打');
    for (const b of gates) gone(b); for (const b of L.defBuildings) b.hp = 0; L.battleSec++;
    assert.equal(kinds(out), '墙');
    // 本队要去打人：远处的房子不拆，伸手够得着的才打；没有敌队可打就照旧就近拆
    L.defBuildings = town().filter((b: any) => b.f === 1);
    const h = L.defBuildings.find((b: any) => name(b) === 'HOUSE'), at = (d: number) => { let x = h.x; while (Math.sqrt(L.bldDist2(x, h.y, h)) < d) x += 4; return { ...man(x, h.y, 3) }; };
    L.defBuildings = [h];
    for (const [d, seek, want] of [[250, true, null], [30, true, h], [250, false, h]] as const) {
        const m = at(d); L.men = [m]; L.battleSec++;
        L.laneTargets = new Map(seek ? [[3, { targetLane: 7, x: c.x, y: c.y }]] : []);
        assert.equal(L.search(m, 450), want, `离房子 ${d}、${seek ? '要去打人' : '没人可打'}，选错了目标`);
    }
}
// ⑥″ 近战兵砸着墙挨了箭：射他的人在视野外也去追，走得到才追；隔在墙后的不追，没盯着他射的不算。两种攻城场面都走真实的逐兵推进
for (const mode of ['tournament', 'siege'] as const) {
    const wall = (L: any) => (L.wallGates as Wall[]).filter((b) => b.f === 1 && b.ring === 2 && b.key === 'STONE_WALL' && (b as any).section
        && Math.abs(b.x - (b as any).section.gate.x) > 200 && b.x < CX + 38 * TW && b.y < CY - 200)[0];
    const scene = (dist: number, aim = true, hold = false) => {
        const L = layer(), c = { x: CX + 38 * TW, y: CY - TH / 2 };
        const deep = (x: number, y: number) => { const [a, b] = L.tileAB(x, y), [ca, cb] = L.tileAB(c.x, c.y); return Math.max(Math.abs(a - ca), Math.abs(b - cb)); };
        Object.assign(L, {
            heroMan: null, heroClickOrder: null, playerCmd: hold ? 'hold' : 'auto', playerCtlLanes: new Set(hold ? [-1] : []), holdLanes: new Set(), remnantLanes: new Set(), foeIdxNot: [[], []], foeIdxLane: new Map(), foeIdxMen: null,
            foeIdxLen: -1, foeIdxVer: -1, gs: new Map(), bank: {}, sideBonus: [1, 1], sixPlots: [], landWx: { gun: 1, range: 1, bow: 1 }, techStats: [new Map(), new Map()], flow: { toCenter: null, toGate: null }, playerSixPanicMaxTimer: 0, slashes: [], sparks: [], gateHitSfxAt: -99,
            unitHasShield: () => false, unitHasPanic: () => false, unitHasFrenzy: () => false, elevationLevelAt: () => 0, uphillSpeedK: () => 1, wadeDir: (_: any, x: number, y: number) => [x, y], fieldBound: (x: number, y: number) => [x, y],
            frenzyDmgMul: () => 1, frenzyAtkSpdMul: () => 1, attritionMul: () => 1, chargeMul: () => 1, waterDmgMul: () => 1, shieldTakenMul: () => 1, panicTakenMul: () => 1, passWallTaken: () => 1, playBattleSound() {}, terrainSpeedAt: () => 1, speedFieldAt: () => 1,
            statsFor: (k: string) => (WALL_GATE_STATS[k] ?? { hp: 100, atk: 10, reload: 2, dmgType: k === 'archer' ? 'pierce' : 'melee', meleeArmor: 0, pierceArmor: 0, rng: k === 'archer' ? 7 * DE_TILE_PX : 0, spd: 75, sight: k === 'archer' ? 480 : 215 }),
        });
        if (mode === 'siege') Object.assign(L, { tournament: null, battleType: 'siege', deCity: {}, deCityCenter: c, siegeWithWalls: true, relay: null, outsideWave1Alive: false, insideRing: (x: number, y: number) => deep(x, y) < 20 });
        L.ensureGateInfo();
        const w = wall(L), out = (d: number) => ({ x: w.x - d * 0.894, y: w.y - d * 0.447 });
        const rider: any = { ...man(0, 0, -1), ...out(70), key: 'knight', hp: 100, st: 1, foe: w, next: 0, stuckT: 0, fadeT: 0, ph: 0, claims: 0, atkers: 0, atkNext: 0, noFoeSec: 0, aimT: 0, slotY: 0, dir: 0, dep: 0, pop: 1, jx: 1, jy: 0 };
        const bow: any = { ...rider, ...out(dist), f: 1, key: 'archer', foe: aim ? rider : null };
        L.men = [rider, bow];
        return { L, w, rider, bow };
    };
    const play = ({ L, rider, bow }: any, sec: number, until: () => boolean) => {
        const log: any[] = [];
        for (let t = 0; t < sec && !until(); t += 1 / 30) {
            L.battleSec += 1 / 30; rider.hurtBy = bow; rider.hurtAt = L.battleSec;
            const cell = HKEY((bow.x / CELL_R) | 0, (bow.y / CELL_R) | 0);
            L.grNot[0].clear(); L.grNot[0].set(cell, [bow]);
            L.stepMan(rider, 1 / 30, false, new Map(), new Map(), () => [rider.x, rider.y]);
            log.push(rider.foe);
        }
        return log;
    };
    const far = scene(440), log = play(far, 12, () => far.bow.hp < 100);
    assert.equal(log[0], far.bow, `${mode} 砸墙的骑兵挨了视野外的箭不还手`);
    assert.ok(log.every((x) => x === far.bow), `${mode} 追到半路又掉头：${log.findIndex((x) => x !== far.bow)}`);
    assert.ok(far.bow.hp < 100, `${mode} 没追上砍到弓手`);
    for (const [why, s] of [['隔在墙后', scene(-300)], ['射的不是他', scene(440, false)], ['射程外太远', scene(900)], ['玩家令待命', scene(440, true, true)]] as const) {
        const seen = play(s, 2, () => false);
        assert.ok(seen.every((x: any) => x !== s.bow), `${mode} ${why}，却放下墙去追`);
        assert.ok(seen.some((x: any) => x?.key === 'STONE_WALL' || x?.key === 'STONE_GATE'), `${mode} ${why}，墙也不砸了`);
    }
}
// ⑦ 远程器械在建筑旁边：盲区外还有别的建筑就打别的，没有就退开打这座
for (const key of Object.keys(MIN_RANGE_TYPES).filter((k) => RANGE[k])) {
    const L = layer(); L.defBuildings = town();
    for (const g of L.wallGates as Wall[]) if (g.f === 1) g.sprite.destroyed = true;
    const castle = L.defBuildings.find((b: any) => b.f === 1 && b.bld.name === 'CASTLE');
    const m: any = { ...man(castle.x + 120, castle.y + 90, -1), key, siegeW: true }, minR = MIN_RANGE_TYPES[key];
    L.men = [m];
    assert.equal(name(L.search(m, 700, minR)), 'HOUSE2', `${key} 盲区外有房子却不打`);
    L.defBuildings = [castle];
    let foe = null, n = 0;
    for (; n < 400 && !(foe = L.search(m, 700, minR)); n++) {
        const t = L.aimAtRaw(m), d = Math.hypot(t.x - m.x, t.y - m.y) || 1;
        m.x += (t.x - m.x) / d * Math.min(4, d); m.y += (t.y - m.y) / d * Math.min(4, d);
    }
    assert.equal(foe, castle, `${key} 贴着城堡退不出盲区`); assert.ok(L.bldDist2(m.x, m.y, castle) >= minR ** 2);
}
// ⑧ 落石只伤弹着点一格左右；战象踩踏照旧以自己为圆心
{
    const L = layer(), hits: number[][] = [];
    L.splash = (_m: any, r: number, _s: any, _d: number, _k: number, at?: any) => hits.push([r, (at ?? _m).x]);
    const m = { ...man(100, 0, -1), key: 'mangonel' }, foe = { ...man(500, 0, -1), f: 1 };
    L.splashFrom(m, foe, 390, { rng: 280 }, 0.1, 1); L.splashFrom({ ...m, key: 'elephant' }, foe, 79, { rng: 0 }, 0.1, 1);
    assert.deepEqual(hits.map((h) => h.map(Math.round)), [[54, 500], [79, 100]]);
}
// ⑨ 六计：按在场人数，不足一万按一万；敌、败二成，并一成，不论倍率都有一万人的量；攻战计残兵也有一万人放计的增伤，封顶十倍，攻速不变。别的模式照旧
{
    const L = layer(); L.troopsPerSprite = 10; L.initPool = [500, 500];
    const army = (n: number) => { L.men = Array.from({ length: n }, (_, i) => man(i, 0, 0)); };
    const quota = (n: number, mult: number, six: string) => { army(n); return L.sixInstantQuota(0, mult, six) * 10; };
    for (const [six, k] of [['dizhan', 2], ['baizhan', 2], ['bingzhan', 1]] as const)
        assert.deepEqual([quota(30, 1, six), quota(30, 1.5, six), quota(1000, 0.5, six), quota(1000, 1, six), quota(1500, 1, six), quota(1500, 1.5, six)].map((n) => n / k), [1000, 1500, 1000, 1000, 1500, 2250], six);
    // 增加的杀伤 × 人数：两千人放计＝一万人放计；一万五按一万五；一百人只补十倍
    const gain = (n: number) => { army(n); Object.assign(L, { skillFrenzyTimer: [10, 0], skillFrenzyDmg: [L.sixFrenzyDmg(0), 1] }); return Math.round((L.frenzyDmgMul(L.men[0]) * L.frenzyAtkSpdMul(L.men[0]) - 1) * n); };
    assert.deepEqual([gain(1000), gain(200), gain(1500), gain(10)], [1560, 1560, 2340, 156]);
    assert.equal(L.frenzyAtkSpdMul(L.men[0]), 1.6);
    L.skillFrenzyTimer = [0, 0]; assert.equal(L.frenzyDmgMul(L.men[0]) * L.frenzyAtkSpdMul(L.men[0]), 1);
    L.tournament = null;
    assert.equal(quota(30, 1, 'baizhan'), 500); assert.equal(gain(1000), 440); assert.equal(gain(200), 88);
}
// ⑨之一 混战计：晋级赛至少乱满 10 秒、受伤 ×1.5，普将对名将只是掉血减半；别的模式 5～15 秒、×2.5
{
    const L = layer(), foe = { ...man(0, 0, 0), f: 1 };
    const panic = (tournament: object | null, mult: number) => { Object.assign(L, { tournament, skillPanicTimer: [0, 0], skillPanicBleedRate: [0, 0] }); L.startPanic(1, 0.1, mult); return [L.skillPanicTimer[1], +(L.skillPanicTimer[1] * L.skillPanicBleedRate[1]).toFixed(3), L.panicTakenMul(foe)]; };
    assert.deepEqual([1, 1.5, 0.5].map((k) => panic({}, k)), [[10, 0.1, 1.5], [15, 0.15, 1.5], [10, 0.05, 1.5]]);
    assert.deepEqual([1, 1.5, 0.5].map((k) => panic(null, k)), [[10, 0.1, 2.5], [15, 0.15, 2.5], [5, 0.05, 2.5]]);
    L.skillPanicTimer = [0, 0]; assert.equal(L.panicTakenMul(foe), 1);
}
// ⑨之〇 并战计临阵倒戈：正在交手的先倒戈，不够才取离阵前最近的，后面赶路的轮在最后；正在砍城门的不算交手
{
    const L = layer(), en = (x: number, more: object = {}) => ({ ...man(x, CY, 0), f: 1, pop: 1, st: 0, foe: null, ...more });
    const own = Array.from({ length: 5 }, (_, i) => ({ ...man(CX + i, CY, 1), pop: 1 }));
    const march = Array.from({ length: 200 }, (_, i) => en(CX + 400 + i * 10));
    const fight = Array.from({ length: 30 }, (_, i) => en(CX + 40 + i, { key: i % 2 ? 'militia' : 'archer', st: 1, foe: own[i % 5] }));
    const cut = en(CX + 50, { cutAt: L.battleSec }), gate = en(CX + 3000, { st: 1, foe: L.wallGates[0] });
    const list = [gate, ...march, cut, ...fight];
    L.men = [...own, ...list];
    for (let i = 0; i < 50; i++) {
        const few = orderDefectors.call(L, list as any, 1, 20), many = orderDefectors.call(L, list as any, 1, 100);
        assert.equal(few.length, 31, '交战的够数，却还排了没接战的');
        assert.ok(many.slice(0, 31).every((m: any) => m === cut || fight.includes(m)), '赶路的排到了交战的前面');
        assert.deepEqual(many.slice(31, 100), march.slice(0, 69), '不够数时没按离阵前远近补');
        assert.equal(many[many.length - 1], gate);
    }
}
// ⑨之二 敌战计三百个伏兵贴着要塞栅栏外出现：一个不少，没有一个生在墙里
{
    const L = layer(), f = CX + 38 * TW, out = { x: -Math.SQRT1_2, y: Math.SQRT1_2 }, side = { x: Math.SQRT1_2, y: Math.SQRT1_2 };
    Object.assign(L, {
        troopsPerSprite: 10, advanceVec: [{ x: 1, y: 0 }, { x: -1, y: 0 }], sideFrontCentroid: () => [f - 2500, CY], fieldBound: (x: number, y: number) => [x, y],
        spawns: Array.from({ length: 9 }, (_, lane) => ({ f: 0, key: 'knight', pop: 1, pool: 0, x: 0, y: 0, lane, row: 0, spawned: 0, slotN: 0 })),
    });
    const anchors = Array.from({ length: 9 }, (_, i) => ({ x: f - 11 * TW + (i - 4) * 40, y: CY + 10.5 * TH + (i - 4) * 40, fwd: out, side }));
    const real = L.inTournamentFort.bind(L), inWall = () => { L.men = []; L.spawnImmediateSkillReinforcements(0, 300, ['knight'], undefined, true, anchors); assert.equal(L.men.length, 300); return L.men.filter((m: any) => real(m.x, m.y)).length; };
    L.inTournamentFort = () => false; assert.ok(inWall() > 0, '样例没摆到栅栏边，查不出问题');
    L.inTournamentFort = real; assert.equal(inWall(), 0, '伏兵生在要塞墙里');
}
// ⑩ 双方同时集满：晋级赛谁先放随机，别的模式照旧攻方先
{
    const first = (tournament: object | null, relay: object | null = null) => {
        const n = [0, 0], L = layer();
        Object.defineProperty(L, 'effSpeed', { value: 1 });
        Object.assign(L, {
            tournament, relay, skillFrenzyTimer: [0, 0], skillShieldTimer: [0, 0], skillPanicTimer: [0, 0], skillRatePerSec: [0, 0], queuedSkill: [null, null],
            over: false, engagedQuietSec: 0, historyTilt: false, rallyCd: 0, rallyCheckT: 1, stepSkillKills() {}, resolveAutoNextSkill: () => 'gongzhan', triggerScene13Skill: (f: number) => n[f]++,
        });
        for (let i = 0; i < 400; i++) { L.skillGauge = [100, 100]; L.skillCastCooldown = 0; L.skillCastWallUntil = 0; L.tickScene13Skills(0.01, false); }
        return n;
    };
    const lineup = { fallen: [[], []], standing: [new Set(['甲']), new Set(['戊'])], reserves: [[], []] }, n = first(lineup);
    assert.equal(n[0] + n[1], 400); assert.ok(Math.abs(n[0] - 200) < 60, `同时集满先后不均：${n}`);
    assert.deepEqual(first(null, lineup), [400, 0]);
}
// ⑪ 卡死巡查：一直在走不算，推演报错或没人推才算；第一次重赛，再卡按剩余兵力判，兵力相同仍重赛
{
    const L = layer(), out: string[] = [];
    Object.assign(L, { tickDone: 0, tickSeen: -1, tickStill: 0, active: true, lingering: true, over: false, troopsPerSprite: 10, diagPush() {}, diagFlush() {}, onDecision: (w: string) => out.push(w) });
    assert.equal(L.frozenLooks(), 0); L.tickDone++; assert.equal(L.frozenLooks(), 0);
    assert.deepEqual([L.frozenLooks(), L.frozenLooks()], [1, 2]);
    Object.assign(L, { pending: 0, assetsReadyOnce: true, deferredAssetLoads: [], diagAssetsReady: true, battleSpeed: 1, step() { throw new Error('推演报错'); } });
    assert.throws(() => L.tick(0.02), /推演报错/); assert.equal(L.frozenLooks(), 3);
    L.tournament = { pools: [] };
    const end = (mine: number, foe: number, byTroops: boolean) => { L.over = false; L.men = [...Array(mine).fill({ ...man(0, 0, 0), pop: 1 }), ...Array(foe).fill({ ...man(0, 0, 0), f: 1, pop: 1 })]; L.endFrozenBattle(byTroops); };
    const warn = console.warn; console.warn = () => {};
    end(9, 10, false); end(9, 10, true); end(10, 9, true); end(9, 9, true);
    console.warn = warn;
    assert.deepEqual(out, ['draw', 'defender', 'attacker', 'draw']);
}
// ⑩ 观众的兵随到随上：从当前武将前排口列阵开出，不跟主将队；领头那个扛旗站正中；正列阵行军、还没开战时先等着
{
    const L = layer(), troop = (viewer: string) => ({ uid: viewer, viewer, side: 0, deployed: true, kills: 0 }), vt = troop('甲');
    let queue: any[] = [vt], greeted = 0;   // 交给镜头去看的有几队
    const port = (lane: number, row: number, key: string, commander = false) => ({ f: 0, key, x: CX - 2000 - row * 375, y: CY + lane * 300, row, lane, pop: 1, pool: 0, commander });
    Object.assign(L, {
        camera: { enlist: (uid: string, u: any[]) => { assert.ok(uid && u.length === 50 && u.every(m => m.vt.uid === uid)); greeted++; } }, tournament: { pools: [] }, viewerAid: { squads: [[], []], lines: [] }, troopsPerSprite: 10, deployT: 1, marching: false, waveMarch: [false, false], adv: [500, 0], initPool: [5000, 5000], manSeq: 1,
        advanceVec: [{ x: 1, y: 0 }, { x: -1, y: 0 }], filesOfSide: () => 10, spawns: [port(0, 0, 'militia'), port(1, 1, 'archer'), port(9, 0, 'monk', true)],
        viewerTroopSource: { waiting: (side: number) => side === 0 ? queue.length : 0, take: (side: number, max: number) => side === 0 ? queue.splice(0, max) : [] },
    });
    const pool = () => L.troopPools.filter((p: any) => p.f === 0).reduce((n: number, p: any) => n + p.pool * p.pop, 0);
    L.tickViewerTroops(); assert.equal(L.men.length, 0, '没开战就派兵');
    assert.ok(pool() === 50 && L.initPool[0] === 5050, '发了弹幕没算进兵力');
    L.tickViewerTroops(); assert.equal(L.initPool[0], 5050, '排队的兵力算重了');
    assert.equal(L.drainSidePool(0, 40).length, 0, '武将技扣掉了还没上阵的观众兵');
    // 前一拨列阵的还压在出兵口上就等着，走出去了就跟上
    const ahead = { ...man(CX - 2100, CY), f: 0, march: true }; L.men = [ahead];
    L.deployT = 0; L.waveMarch[0] = true; L.tickViewerTroops(); assert.equal(L.men.length, 1, '撞进还没走出去的方阵');
    ahead.x = CX - 1500; L.tickViewerTroops(); assert.equal(L.men.length, 51, '前一拨走远了还不放人');
    const late = L.men[1];
    assert.ok(L.adv[0] === 500 && late.port.x + L.adv[0] - late.dep === late.x, '后到的一拨没从出兵口起步');
    assert.ok(pool() === 0 && L.initPool[0] === 5050, '上了阵的还算在排队里');
    Object.assign(L, { men: [], initPool: [5000, 5000], waveMarch: [false, false] }); L.viewerAid.squads[0] = []; queue = [vt]; L.tickViewerTroops();
    assert.equal(L.men.length, 50); assert.ok(L.men.every((m: any) => m.key === 'militia' && m.vt === vt && m.march && m.lane === 0));
    assert.ok(L.waveMarch[0] && L.adv[0] === 0 && L.initPool[0] === 5050 && L.viewerAid.squads[0][0] === vt);
    const [head] = L.men, front = Math.max(...L.men.map((m: any) => m.x));
    assert.ok(head.flag && L.men.filter((m: any) => m.flag).length === 1 && head.x === front && Math.abs(head.y - CY) < 40, '领头的不在前排正中');
    assert.ok(new Set(L.men.map((m: any) => `${m.x},${m.y}`)).size === 50, '有人叠在一起');
    // 一百队：场上站满就排队，倒下一批补一批；排着的全算兵力，一队不少
    Object.assign(L, { men: [], waveMarch: [false, false], spawns: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => port(i, i / 3 | 0, i < 3 ? 'militia' : 'archer')) }); L.viewerAid.squads[0] = [];
    queue = Array.from({ length: 100 }, (_, i) => troop(`客${i}`));
    L.tickViewerTroops();
    assert.ok(L.men.length === 18 * 50 && pool() === 82 * 50, `头一拨上了 ${L.men.length} 个`);
    assert.ok(new Set(L.men.map((m: any) => `${m.x},${m.y}`)).size === L.men.length, '两队叠在一起');
    for (let n = 0; n < 40 && queue.length; n++) {
        L.waveMarch[0] = false; L.tickViewerTroops();
        assert.ok(L.men.length <= 1500, `同屏 ${L.men.length} 个，超了`);
        if (n) L.men = L.men.slice(500);
    }
    assert.ok(!queue.length && pool() === 0 && L.viewerAid.squads[0].length === 100, '有人没上阵');
    assert.equal(greeted, 102, '有观众上了阵却没交给镜头');
    // 武将那一批刚站好：观众兵只排在他前面一排，不压进方阵；看客再多也不耽误下一位武将上场
    Object.assign(L, { men: [], waveMarch: [true, false], adv: [0, 0] }); queue = Array.from({ length: 9 }, () => troop('乙'));
    L.spawnViewerTroops(0, true, true);
    assert.ok(L.men.length === 150 && L.men.every((m: any) => m.x > CX - 2000) && queue.length === 6, '跟武将同出时压进了方阵');
    for (const [vtOf, out] of [[vt, 2], [undefined, 1]] as const) {
        Object.assign(L.tournament, { waveOut: [1, 1], fallen: [[], []], standing: [new Set(), new Set()], reserves: [[{ generalId: '甲', ports: [] }], []] });
        Object.assign(L, { trigger: 500, batchCd: 0, men: Array.from({ length: 600 }, () => ({ ...man(CX, CY), f: 0, pop: 1, vt: vtOf })) });
        L.spawnTick(0.1);
        assert.equal(L.tournament.waveOut[0], out, vtOf ? '场上全是看客的兵，下一位武将却不来' : '武将的兵还多，下一位抢着上了');
    }
    // 乱斗判负、中途退出算残兵：观众的兵不并进军团，场上的、排着队的都剔除；晋级赛照算
    {
        const T = L.tournament;
        Object.assign(L, { men: [...Array.from({ length: 30 }, () => ({ ...man(CX, CY), f: 0, pop: 1 })), ...Array.from({ length: 20 }, () => ({ ...man(CX, CY), f: 0, pop: 1, vt }))] });
        L.viewerAid.lines = [{ f: 0, pool: 50, pop: 1 }];
        L.tournament = null; assert.deepEqual(L.survivorsOf([100, 7]), { attacker: 300, defender: 70 }, '观众的兵算进了军团残兵');
        L.tournament = T; assert.equal(L.survivorsOf([100, 7]).attacker, 1000);
        L.viewerAid.lines = [];
    }
    // 第五将守在城里：援军从城外出兵口列阵杀来，不挂警戒；城里站岗的口原样不动
    const post = { ...port(2, 0, 'militia'), x: CX - 3000 + 40, y: CY + 10, sentry: true };
    Object.assign(L, { men: [], spawns: [, , post], tournamentFortCenter: () => ({ x: CX - 3000, y: CY }), tournamentWaveTurn: () => ({ base: { x: CX - 1500, y: CY - 600 }, fwd: { x: 1, y: 0 }, side: { x: 0, y: 1 } }) });
    L.spawns = [post]; L.waveMarch[0] = false; queue = [vt]; L.tickViewerTroops();
    assert.equal(L.men.length, 50);
    assert.ok(L.men.every((m: any) => m.x > CX - 1700 && !m.guardPost && m.march && m.port.x === CX - 1500 + 80 && m.port.y === CY - 600 + 20 && !m.port.sentry), '第五将守城时援军没从城外来');
    assert.ok(post.sentry && post.x === CX - 3000 + 40, '改动了城里站岗的出兵口');
}
// ⑫ 出兵照旧、换将另算：兵到了旧将还掌帅；主将队死光才由已上场、主将队还有人的下一位接掌；没人可接，下一位也不提前来，等场上减半或到点；乱入者不算主将队的兵
{
    const L = layer(), squad = (leads: string, n: number, over = {}) => Array.from({ length: n }, () => ({ ...man(CX, CY), f: 0, pop: 1, leads, ...over }));
    const port = (gid: string, commander: boolean) => ({ f: 0, key: 'militia', x: CX - 2000, y: CY, row: 0, lane: commander ? 9 : 0, pop: 1, pool: 50, spawned: 0, slotN: 0, commander, leads: commander ? gid : undefined });
    const wave = (gid: string) => ({ generalId: gid, ports: [port(gid, false), port(gid, true)] });
    const shown: string[] = [];   // 每批出阵交给镜头的是哪队
    Object.assign(L, {
        camera: { arrive: (u: any[]) => shown.push(`${u[0].leads}${u.length}`) }, viewerAid: { squads: [[], []], lines: [] }, tournament: { pools: [], waveOut: [1, 1], heirs: [[], []], standing: [new Set(), new Set()], fallen: [[], []], sentries: [0, 0], reserves: [[wave('乙'), wave('丙'), wave('丁')], []] },
        troopsPerSprite: 10, sideCap: 1000, trigger: 500, battleSec: 0, deployT: 0, closeOrders: [], marching: false, waveMarch: [false, false], adv: [0, 0], manSeq: 1, initPool: [5000, 5000],
        advanceVec: [{ x: 1, y: 0 }, { x: -1, y: 0 }], sideVec: [{ x: 0, y: 1 }, { x: 0, y: 1 }], enemyCen: [null, { x: CX + 2000, y: CY }], filesOfSide: () => 10, spawns: Array.from({ length: 10 }, (_, i) => ({ ...port('甲', i === 9), lane: i, pool: 0 })),
        viewerTroopSource: null, marchNearSince: [-1, -1, -1], playBattleSound() {}, sideGeneralId: ['甲', '戊'], skillGauge: [60, 0], sideIsFamous: [false, false], sideEliteTier: [null, null], skillRateMult: [1, 1], skillRatePerSec: [1, 1], plannedSkill: [null, null], queuedSkill: [null, null],
    });
    const out = () => L.tournament.waveOut[0], lead = () => L.sideGeneralId[0], tick = () => { L.batchCd = 0; L.spawnTick(0.1); L.tickTournamentCommand(); };
    const fell = (gid: string) => { for (const m of L.men) if (m.leads === gid) m.hp = 0; };
    const crowd = squad('', 480, { leads: undefined });
    L.men = [...crowd, ...squad('甲', 100), ...squad('戊', 1, { f: 1 })];
    tick(); assert.deepEqual([out(), lead()], [1, '甲'], '没减半也没到点就出兵');
    for (const m of L.men.slice(0, 400)) m.hp = 0;
    tick(); assert.deepEqual([out(), lead()], [2, '甲'], '减半没照常出兵，或旧将主将队还在就换将');
    assert.equal(L.men.filter((m: any) => m.leads === '乙').length, 50, '主将队的兵没记上跟谁');
    L.men.push(...squad('', 600, { leads: undefined })); L.battleSec = 181; tick(); assert.equal(out(), 2, '第二批已提前出过，到三分钟又多出一批');
    L.battleSec = 361; tick(); assert.deepEqual([out(), lead()], [3, '甲'], '到点没照常出兵');
    L.men.filter((m: any) => m.leads === '甲').slice(1).forEach((m: any) => { m.hp = 0; });
    tick(); assert.equal(lead(), '甲', '主将队还剩一个兵就换将');
    fell('乙'); fell('甲'); L.men.push({ ...man(CX, CY), f: 0, pop: 1, hero: true });
    tick(); assert.deepEqual([lead(), L.skillGauge[0]], ['丙', 0], '没跳过主将队已打光的那位，或换将没有重新集气');
    assert.deepEqual(new Set(L.tournament.fallen[0]), new Set(['甲', '乙']), '主将队死光的没记阵亡');
    fell('丙'); tick(); assert.deepEqual([out(), lead()], [3, '丙'], '没人可接却换了将');
    const full = L.men.filter((m: any) => m.hp > 0 && !m.hero).length; assert.ok(full >= 500, `场上只有 ${full} 个，测不出提没提前`);
    tick(); assert.deepEqual([out(), L.noGeneralLeft(0)], [3, true], '上一将败阵，下一将没等自己那一波就提前上场');
    L.battleSec = 541; tick(); assert.deepEqual([out(), lead()], [4, '丁'], '到了自己那一波，下一将没上场接掌');
    tick(); assert.equal(out(), 4, '有武将在阵又多出一批');
    // 武将皆败不放计：攒的气当场清空；五将败尽不再集气。对面照放
    const cast: number[] = [], skills = () => { L.engagedQuietSec = 0; L.skillCastCooldown = 0; L.skillCastWallUntil = -1; L.tickScene13Skills(0.1, false); };
    Object.assign(L, { triggerScene13Skill: (f: number) => cast.push(f), resolveAutoNextSkill: () => 'gongzhan', stepSkillKills() {}, over: false, skillFrenzyTimer: [0, 0], skillShieldTimer: [0, 0], skillPanicTimer: [0, 0], historyTilt: false, rallyCd: 0, rallyCheckT: 1 });
    Object.defineProperty(L, 'effSpeed', { value: 1 });
    L.skillGauge = [100, 0]; skills(); assert.deepEqual(cast, [0], '主将在阵，满了却不放');
    fell('丁'); tick(); assert.equal(lead(), '丁', '最后一位主将队打光后没了主将');
    const rest = L.tournament.reserves[0]; L.tournament.reserves[0] = [wave('戊')];
    L.skillGauge = [100, 0]; skills(); assert.deepEqual([cast.length, L.skillGauge[0]], [1, 0], '下一将还没到就放了计，或败阵武将攒的气没清空');
    L.tournament.reserves[0] = rest; skills(); assert.deepEqual([cast.length, L.skillGauge[0], L.generalsSpent(0)], [1, 0, true], '五将败尽还在集气放计');
    L.skillGauge = [0, 100]; skills(); assert.deepEqual(cast, [0, 1], '对面的计也放不出来了');
    assert.deepEqual([L.tournament.fallen[0].slice(2), L.tournament.fallen[0].length, L.tournament.fallen[1]], [['丙', '丁'], 4, []], '阵亡名单漏记或重记');
    assert.equal(L.sideGeneralId[1], '戊');
    assert.deepEqual(shown, ['乙50', '丙50', '丁50'], '每批出阵没把主将队交给镜头，或交重了');
}
console.log('全部合格：主将队死光才换将、上一将败阵下一将等自己那一波、武将皆败不放计、观众兵随到随上、一百队照收、圈号、按离门墙远近变、自爆兵不连着变、破门镜头只拉中圈第一次、先打前方城门、远程器械退出盲区、进城拆建筑、有兵先打兵、砸墙挨箭会去追弓手、落石只伤弹着点、六计一万保底、混战计乱满十秒、同时集满先后随机、卡死能收场');
process.exit(0);
