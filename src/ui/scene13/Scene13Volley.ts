/**
 * 败战计的步弓手（2026-12-28 主人令「败战计，不要干放箭了，直接给一队步弓手，然后让步弓手放箭，战后直接参战」
 *   「如果本军团有弓箭手，就用本军团的弓箭手」）。
 *   · 谁来射：放计方多出一队 SQUAD_TROOPS 人。本军团九个出兵口里有拿弓的步兵就用他们，没有才用通用的步弓手。
 *   · 站哪里：像一队偷袭兵，突然出现在敌阵侧翼，离敌兵近但不挨着，面朝要射的那群敌人；避开水、墙、房屋和自己人的队伍，不隔着墙圈站到别处去。
 *     🔴 [2026-12-28 主人「败战计弓箭手出现在敌人附近，不要离太远，太远射出的火箭不真实」「就好像这是一队偷袭兵」]
 *   · 怎么射：站定齐射 VOLLEYS 轮，火箭从他们手里飞出去；射完就是普通弓手，自己找敌人打。
 *   · 杀伤不归他们管：折损多少、折谁，照旧由败战计按敌方在场兵力的比例定（见 Scene13Skills），这里只管箭从哪来、什么时候到。
 */
import type { Scene13WarLayer } from '../Scene13WarLayer';
import { GameConfig } from '../../config/GameConfig';
import { AIM_JITTER, FADE_IN, FLAG_EVERY } from './Scene13CombatMath';
import { DEFAULT_SHOOT_PHASE, SHOOT_PHASE_BY_TYPE } from './Scene13ProjectilesAndFx';
import { VOLLEYS, VOLLEY_FIRST_SEC, VOLLEY_GAP_SEC } from './Scene13SkillVfx';
import { type WarMan, shapeMan } from './Scene13Types';
import { marchDepthSpacingOf, marchSpacingOf } from './Scene13UnitTables';

/** 一队多少人 */
const SQUAD_TROOPS = 500;
/** 通用步弓手 */
const PLAIN_BOWMAN = 'archer';
/** 拿弓的步兵，逐个看过兵模；弩手、连弩、标枪、投石、火器不算 */
const FOOT_BOWMEN = new Set([
    'archer', 'outlaw', 'bowman', 'laminated_bowman', 'recurve_bowman', 'cretan_archer', 'bactrian_archer', 'amazon_archer',
    'composite_bowman', 'elite_composite_bowman', 'immortal_ranged', 'elite_immortal_ranged', 'longbowman', 'longbowman_elite',
    'fire_archer', 'elite_fire_archer', 'rattan_archer', 'rattan_archer_elite', 'pattiyoda_longbowman', 'elite_pattiyoda_longbowman',
    'blackwood_archer', 'elite_blackwood_archer', 'plumed_archer', 'elite_plumed_archer',
    'rm_egypt_bowman', 'rm_composite_bowman', 'rm_bowman',
]);
/** 每个弓箭手离最近的敌兵至少这么远（px）；实在挤不开时的下限；四周都站不下时最多超出射程多少 */
const CLEAR = 140, CLEAR_TIGHT = 90, OVERSHOOT = 250;

export interface VolleyRun { from: number; dx: number; dy: number }
type Pt = { x: number; y: number };

/** 这一方的弓箭手用哪种兵模，以及对应的出兵口（通用步弓手没有） */
export function bowmanOf(w: Scene13WarLayer, f: 0 | 1): { key: string; port?: Scene13WarLayer['spawns'][number] } {
    const port = w.spawns.find((sp) => sp.f === f && !sp.playerElite && !sp.commander && FOOT_BOWMEN.has(sp.key));
    return port ? { key: port.key, port } : { key: PLAIN_BOWMAN };
}

/** 出一队弓箭手，对着 v 站好并开始齐射；返回这一队 */
export function spawnVolleySquad(w: Scene13WarLayer, f: 0 | 1, v: Pt): WarMan[] {
    const { key, port } = bowmanOf(w, f), pop = Math.max(1, port?.pop ?? w.spawns.find((sp) => sp.f === f && !sp.commander)?.pop ?? 1);
    w.ensureType(key, f);
    const n = Math.max(1, Math.round(SQUAD_TROOPS / w.troopsPerSprite / pop));
    const files = Math.min(n, 13), gap = marchSpacingOf(key), deep = marchDepthSpacingOf(key);
    const stats = w.statsFor(key, f), hp = stats.hp;
    // 🔴 [2026-12-28 主人令「败战计，刷出的弓手位置，要在被攻击地点的射程范围。不能像放导弹一样，射老远」]
    //    严格按该弓手实际射程（与 rangedShootReach2 同口径）定上限，不再无上限往后退
    const maxShot = Math.max(160, stats.rng + w.radiusOf(key) + 18);
    const spots = standAt(w, f, v, maxShot, Array.from({ length: n }, (_, i) => ({ x: ((i % files) - (files - 1) / 2) * gap, y: Math.floor(i / files) * deep })));
    const cx = spots.reduce((a, p) => a + p.x, 0) / n, cy = spots.reduce((a, p) => a + p.y, 0) / n;
    // 城门还关着时，守方出在城里的照城里守军的规矩站岗，免得往墙上撞
    const guard = f === 1 && w.battleType === 'siege' && !!w.deCity && !w.isDefenderGateDestroyed() && w.insideRing(cx, cy);
    const men = spots.map(({ x, y }, i) => shapeMan({
        f, key, tally: port?.tally, zid: w.manSeq++, lane: -1,   // 同伏兵：不入分队，不然被本队拽回去
        jx: (Math.random() - 0.5) * 2 * AIM_JITTER, jy: (Math.random() - 0.5) * 2 * AIM_JITTER,
        x, y, tx: x, ty: y, prevX: x, prevY: y, anchorX: x, anchorY: y, y0: y, hp, dir: w.dir8(v.x - cx, v.y - cy),
        ph: 0, st: 0, foe: null, next: (i % 6) * 0.03, fightT: 0, aimT: 0, lock: 0, atkSt: 0, atkFlip: false,
        netT: 0, stuckT: 0, sepX: 0, sepY: 0, flag: i % FLAG_EVERY === 0, fo: Math.random() * 600,
        march: false, port: null, dep: 0, slotY: 0, pop, guardPost: guard ? { x, y } : undefined,
        claims: 0, claimsNext: 0, atkers: 0, atkNext: 0, fadeT: FADE_IN, fadeMax: FADE_IN,
        volley: { from: w.battleSec, dx: v.x - cx, dy: v.y - cy },
    }));
    w.men.push(...men);
    return men;
}

/**
 * 像一队偷袭兵：贴着敌阵外沿、从落箭处往阵外的方向，找一块站得下整队的空地：离敌兵越近越好，但每个人都要离最近的敌兵 CLEAR 以上。
 * 找不到时依次放宽：可以插进自己人的队伍 → 离敌兵 CLEAR_TIGHT 也行 → 可以跨墙圈 → 可以略出射程。站进敌兵堆里始终不行。
 */
function standAt(w: Scene13WarLayer, f: 0 | 1, v: Pt, maxShot: number, grid: Pt[]): Pt[] {
    const own: { m: WarMan; d: number }[] = [], foes: WarMan[] = [];
    for (const m of w.men) {
        if (m.hp <= 0 || m.siegeW) continue;
        if (m.f === f) own.push({ m, d: (m.x - v.x) ** 2 + (m.y - v.y) ** 2 }); else foes.push(m);
    }
    own.sort((a, b) => a.d - b.d);
    const near = own.slice(0, 40), adv = w.advanceVec[f];
    const home = near.length ? { x: near.reduce((a, o) => a + o.m.x, 0) / near.length, y: near.reduce((a, o) => a + o.m.y, 0) / near.length } : { x: v.x - adv.x * maxShot, y: v.y - adv.y * maxShot };
    // 往阵外的方向：从敌方大队正中指向落箭处；落箭处就在正中时朝己方
    const mass = foes.length ? { x: foes.reduce((a, m) => a + m.x, 0) / foes.length, y: foes.reduce((a, m) => a + m.y, 0) / foes.length } : v;
    const out = Math.hypot(v.x - mass.x, v.y - mass.y) > 40 ? { x: v.x - mass.x, y: v.y - mass.y } : { x: home.x - v.x, y: home.y - v.y };
    const len = Math.hypot(out.x, out.y), u = len > 40 ? { x: out.x / len, y: out.y / len } : { x: -adv.x, y: -adv.y };
    const zoneOf = (x: number, y: number): string => w.tournament ? `${w.tournamentRingOf(0, x, y)},${w.tournamentRingOf(1, x, y)}`
        : w.battleType === 'siege' && w.siegeWithWalls ? String(w.insideRing(x, y)) : '';
    const zone = zoneOf(v.x, v.y);
    const blocks = w.decorSprites.filter((sp) => sp.layer === 'world' && sp.obstruction && !sp.obstructionDisabled && !sp.destroyed)
        .map((sp) => { const [a, b] = w.tileAB(sp.x, sp.y); return { a, b, x: sp.obstruction!.x + 0.3, y: sp.obstruction!.y + 0.3 }; });
    const free = (x: number, y: number): boolean => {
        const [bx, by] = w.fieldBound(x, y);
        if (Math.abs(bx - x) + Math.abs(by - y) > 1 || w.isWaterAt(x, y)) return false;
        const [a, b] = w.tileAB(x, y);
        return !blocks.some((o) => Math.abs(a - o.a) < o.x && Math.abs(b - o.b) < o.y);
    };
    const place = (d: number, rad: number): Pt[] => {
        const c = Math.cos(rad), s = Math.sin(rad);
        const dir = { x: u.x * c - u.y * s, y: u.x * s + u.y * c };
        const ox = v.x + dir.x * d, oy = v.y + dir.y * d;
        return grid.map((p) => ({ x: ox + dir.x * p.y - dir.y * p.x, y: oy + dir.y * p.y + dir.x * p.x }));
    };
    const hits = (spots: Pt[], men: readonly WarMan[], r: number): boolean => spots.some((p) => men.some((o) => (o.x - p.x) ** 2 + (o.y - p.y) ** 2 < r * r));
    // 队伍正中离落箭处不超过射程；从近到远、先正朝阵外再往两边绕
    const half = Math.max(...grid.map((p) => p.y)) / 2, far = maxShot + OVERSHOOT;
    const tries: { d: number; rad: number; cost: number }[] = [];
    for (let d = CLEAR; d + half <= far; d += 25) for (const deg of [0, 20, -20, 40, -40, 60, -60, 85, -85, 115, -115, 145, -145, 180]) {
        const rad = deg * Math.PI / 180;
        tries.push({ d, rad, cost: d + Math.abs(rad) * 60 });
    }
    tries.sort((a, b) => a.cost - b.cost);
    const mates = own.filter((o) => o.d < (far + 400) ** 2).map((o) => o.m), enemies = foes.filter((m) => (m.x - v.x) ** 2 + (m.y - v.y) ** 2 < (far + 600) ** 2);
    // 每个候选只算一次：能不能站、挤不挤、跨不跨圈、出没出射程，取最不将就的那个里最近的
    let best: Pt[] | null = null, bestRank = Infinity;
    for (const { d, rad } of tries) {
        const over = d + half > maxShot ? 8 : 0;
        if (over >= bestRank) continue;
        const spots = place(d, rad);
        if (hits(spots, enemies, CLEAR_TIGHT) || !spots.every((p) => free(p.x, p.y))) continue;
        const rank = over + (spots.every((p) => zoneOf(p.x, p.y) === zone) ? 0 : 4) + (hits(spots, enemies, CLEAR) ? 2 : 0) + (hits(spots, mates, 28) ? 1 : 0);
        if (rank < bestRank) { best = spots; bestRank = rank; }
        if (!rank) break;
    }
    if (best) return best;
    // 四面都是敌兵、水或墙：站到最近的自己人那里去
    const at = near[0]?.m ?? home;
    return place(0, 0).map((p) => { const [x, y] = w.fieldBound(p.x - v.x + at.x, p.y - v.y + at.y); return { x, y }; });
}

/** 正在齐射的人这一帧站着拉弓，返回 true；射完摘掉标记，返回 false */
export function stepVolley(w: Scene13WarLayer, m: WarMan, dt: number): boolean {
    const r = m.volley!, sec = (w.battleSec - r.from) / GameConfig.COMBAT.SCENE13_TIME_SCALE;
    const shoot = SHOOT_PHASE_BY_TYPE[m.key] ?? DEFAULT_SHOOT_PHASE;
    // 每轮的放箭相位正好落在箭起飞那一刻（VOLLEY_FIRST_SEC + 第几轮 × VOLLEY_GAP_SEC）
    const beat = (sec - VOLLEY_FIRST_SEC) / VOLLEY_GAP_SEC * 8 + shoot;
    if (beat >= VOLLEYS * 8 || w.skillPanicTimer[m.f] > 0) { m.volley = undefined; m.st = 0; m.ph = 0; return false; }
    m.st = beat >= 0 ? 1 : 0;
    m.ph = beat >= 0 ? beat % 8 : 0;
    m.foe = null;
    m.tx = m.x; m.ty = m.y;
    w.steerManDir(m, r.dx, r.dy, dt);
    if (m.fadeT > 0) m.fadeT -= dt;
    return true;
}
