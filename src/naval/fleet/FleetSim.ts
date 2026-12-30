/**
 * 新海战推演：船按真实长宽当一条「胶囊」算，撞腰、擦身断桨、自己人挤撞、撞完倒桨退出、贴住跳帮。
 * 六计、天气、计谋槽、火势、残兵折算都沿用 NavalBattleSim；这里只换「怎么摆、怎么走、怎么打」。
 * 坐标单位沿用老场面（2800×1600，1 米＝4 单位），好让外头的面板、计谋特效照旧对得上。
 */
import type { TacticalSixSet } from '../../data/TacticalSkillCatalog';
import { COMBAT_PACE, FRENZY_ATKSPD, FRENZY_DMG, FRENZY_MOVE, NAVAL_WORLD_H, NAVAL_WORLD_W, NavalBattleSim, PANIC_MOVE, angDiff, type FleetWeapon, type NavalPhase, type NavalRole, type NavalShip, type NavalSide, type NavalSimInit } from '../NavalBattleSim';
import { FLEETS, type FleetRole } from '../ships/fleets.mjs';
import { specOf } from '../ships/live.mjs';
import { armsOf, enginesOf, fitted, type Engines, type HandArms } from '../ships/arms.mjs';
import { muster } from '../ships/array.mjs';
import type { FleetBarrier, FleetBerth, FleetOrder, FleetStage } from './stages';

/** 1 米＝几单位 */
export const M = 4;
const CX = NAVAL_WORLD_W / 2, CY = NAVAL_WORLD_H / 2;
/** 巡航、冲撞、倒桨（单位/秒）与回转（弧度/秒）。场景时间比真实快 1.7 倍，冲撞看上去约 8 米/秒，仍比真的三列桨船快，别再往上加 */
const CRUISE = 12.2, SPRINT = 19.7, ASTERN = 8.8, TURN = .24, GAIN = 5.4, BRAKE = 7.5;
/**
 * 一场打多久由这几个数定（主人 2026-12-25「战斗的时间是不是有点短」：51 秒拉到两分钟上下）。
 * 撞击照旧最狠，放箭、扫桨、肉搏慢慢磨，这样分胜负靠撞；改完跑 tools/naval-fleet-check.mts。
 */
const GRIND = .26, RAM = 1.2, WEAR = .3, RAM_CD = 18, BACK_OFF = 13, GRAPPLE = .12, BOARD_CD = 60;
/** 火：一秒烧掉船身几成、隔着多宽的水（单位）还燎得过去 */
const BURN = .034, LEAP = 52;
/** 【败】一条船从中箭到挨完，拖几秒；火往下风一条接一条烧过去，隔多远（单位）晚一秒 */
const SCORCH = 6, CREEP = 130;
/** 舷侧炮、船首炮打多远（米），中一门掉船身几成；大风：拴着的一对船每秒磕碰几次，磕一次掉船身几成 */
const SIDE_RANGE = 115, BOW_RANGE = 95, GUN = .034, GRIND_RATE = .15, WRECK = .3;
/**
 * 各样兵器够多远（单位，4 单位＝1 米）：弓、火枪 75 米，重弩 120 米，投石 16～100 米，标枪 26 米，火罐、喷火管 17 米，拍竿 10 米。
 * 《纪效新书》卷十八操练的远近：佛狼机百步、鸟铳八十步、弩箭六十步、标枪二十步。
 */
const SHOT = 300, BOLT = 480, STONE = [64, 400] as const, HURL = 104, POT = 68, FLAME = 68, POLE = 40;
/** 一下伤多少（占船身几成，再乘 GRIND 与攻守兵力）：重弩一支、船上石弹一颗、岸上回回巨炮一颗、喷一次火、拍一竿 */
const BOLT_HIT = .022, STONE_HIT = .085, SHORE_STONE = .04, FLAME_HIT = .08, POLE_HIT = .5;
/** 一舷过九门，多出来的每门只顶一成：战列舰一舷二三十门，照样要对轰许多轮才见分晓 */
const thin = (n: number): number => n > 9 ? (9 + (n - 9) * .1) / n : 1;
const cl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), other = (s: NavalSide): NavalSide => s === 'attacker' ? 'defender' : 'attacker';

/** 船身上的事：多大、桨断了几成、破口在哪、正在干什么 */
export interface Hull {
    type: string; legion: string; fleetRole: FleetRole;
    L: number; B: number; reach: number; mass: number;
    /** 有没有撞角：没有的顶上去只是一碰 */
    ram: boolean;
    /** 阵位；后备排在第二排的，等前头有空档再上 */
    hx: number; hy: number; rot0: number; second: boolean; entered: boolean;
    /** 撞完倒桨、被撞懵、受损退下的剩余秒数 */
    recoil: number; stun: number; quit: boolean;
    passed: number; passedAt: number; thinkAt: number; loiter: number;
    vx: number; vy: number; spin: number;
    brokeL: number; brokeR: number; char: number; hits: number; leak: number;
    holeX: number; holeSide: number; holeR: number;
    /** 拴着、下着锚；links 是用大索连着的邻船；wave、gx、gy 见 FleetBerth */
    tie: boolean; moor: boolean; links: number[]; wave: number; goal: readonly [number, number] | null; weighAt: number;
    /** 大风里锚断索断、由着风浪推的 */
    adrift: boolean;
    /** 一舷几门、船首几门；左舷、右舷、船首几时装好 */
    sideGuns: number; bowGuns: number; loadAt: [number, number, number];
    /** 甲板上的人用什么、船上架着什么（ships/arms.mjs）；armAt 下次看要不要出手，ready 各样几时能再放 */
    arms: HandArms; engines: Engines; armAt: number; ready: Record<'jav' | 'pot' | 'bolt' | 'stone' | 'flame' | 'pole', number>;
    /** 点着了去撞的火船；raft 是冲走铁锥的草人大筏 */
    brand: boolean; raft: boolean;
    /** 棕缆横锁水口的船：被靠上多久了（砍缆要工夫） */
    cable: boolean; hacked: number;
    /** 火有多大 0～1；luck 这条船上的人救不救得下来 */
    blaze: number; luck: number;
    /** 火是【败】放的：伤害另有定数，只管烧给人看，不再另扣、不再另往旁边燎 */
    tame: boolean;
    roll: number; list: number; settle: number; phase: number; beat: number; shearAt: number; volleyAt: number;
}
/** 从船上飞出去的东西：箭、火箭、火枪弹、标枪、手掷石块、重弩箭、石弹、火罐 */
export type FleetShot = 'arrow' | 'fire' | 'ball' | 'javelin' | 'rock' | 'bolt' | 'stone' | 'pot';
/** 给画面用的一次性动静（坐标为推演单位） */
export type FleetFx =
    | { k: 'ram'; x: number; y: number; ang: number; p: number }
    | { k: 'oars'; x: number; y: number; ang: number; n: number }
    | { k: 'clash'; x: number; y: number }
    /** 喷火管从船首喷过去 */
    | { k: 'flame'; from: number; to: number; dur: number }
    /** 拍竿砸下来 */
    | { k: 'pole'; from: number; to: number; x: number; y: number }
    /** boom：火药舱着了，整条船炸开 */
    | { k: 'sink'; id: number; boom?: boolean }
    | { k: 'grapple'; x: number; y: number }
    | { k: 'cut'; id: number }
    | { k: 'six'; six: TacticalSixSet; side: NavalSide; x: number; y: number; ids: number[] }
    /** 放炮：n 门里中了 hits 门；ang 炮口朝哪；from＝-1 是岸炮 */
    | { k: 'gun'; from: number; ax: number; ay: number; ang: number; bow: boolean; bx: number; by: number; to: number; n: number; hits: number; dur: number }
    /** 放出去一轮：arm 是什么、n 几支、hits 几支打在船上（只有重弩、石弹、火罐分得清）、z 从多高放出去（米，不写按船舷） */
    | { k: 'volley'; arm: FleetShot; from: number; to: number; ax: number; ay: number; bx: number; by: number; n: number; hits?: number; z?: number; dur: number };

export interface FleetSimInit extends NavalSimInit {
    legions: Record<NavalSide, string>;
    counts: Record<NavalSide, number>;
}

/** 岸的深浅，开战时采一遍 */
export class Depth {
    private readonly g: Float32Array; private readonly w: number; private readonly h: number;
    constructor(private readonly s: FleetStage, private readonly cell = 4) {
        const [x, y, w, h] = s.world; this.w = Math.ceil(w / cell) + 1; this.h = Math.ceil(h / cell) + 1; this.g = new Float32Array(this.w * this.h);
        for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) this.g[j * this.w + i] = s.height(x + i * cell, y + j * cell);
    }
    /** 推演坐标 → 高度（米），水里为负；画面外按边上那一格 */
    public at(x: number, y: number): number {
        const u = cl(((x - CX) / M - this.s.world[0]) / this.cell, 0, this.w - 1.001), v = cl(((y - CY) / M - this.s.world[1]) / this.cell, 0, this.h - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, g = this.g, k = j * this.w + i;
        return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + this.w] * (1 - a) + g[k + this.w + 1] * a) * b;
    }
}

/** 横江障碍的一节（浮桥、铁锁、水栅、铁锥），单位同推演坐标 */
export interface BarrierSeg {
    id: number; kind: FleetBarrier['kind']; side: NavalSide;
    x: number; y: number; len: number; hp: number; maxHp: number;
    burn: boolean; blaze: number; char: number; broken: boolean; sink: number; volleyAt: number;
}
/** 已经放出去、还没落下的：炮弹、石弹、重弩箭、喷出去的火、砸下来的拍竿 */
interface Salvo { at: number; to: number; side: NavalSide; hits: number; dmg: number; x: number; y: number; by: 'cannon' | 'trebuchet' | 'greekfire' | Exclude<FleetWeapon, 'musket' | 'pot'> }
interface Near { d: number; ta: number; tb: number; ax: number; ay: number; bx: number; by: number }

export class FleetSim extends NavalBattleSim {
    public readonly hulls: Hull[] = [];
    public readonly barriers: BarrierSeg[] = [];
    private fxq: FleetFx[] = [];
    private salvos: Salvo[] = [];
    private readonly fortAt: number[] = [];
    private readonly flagDown: Record<NavalSide, boolean> = { attacker: false, defender: false };
    private hot = false;
    /** 拴着的船队垮了：旗从这一刻起一条接一条倒 */
    public readonly struckAt: Record<NavalSide, number> = { attacker: -1, defender: -1 };
    private readonly chasers: number[] = [];
    /** 画面上方偏离正北多少（弧度）：罗盘与风名要跟着转 */
    public readonly tilt: number;
    /** 大风刮到几成 */
    public gale = 0;
    /** 【败】还没挨完的：哪条船、几时起、还欠多少船力、每秒扣多少 */
    private scorch: { id: number; side: NavalSide; at: number; left: number; rate: number; fire: boolean }[] = [];
    private readonly near: Near = { d: 0, ta: 0, tb: 0, ax: 0, ay: 0, bx: 0, by: 0 };

    constructor(private readonly setup: FleetSimInit, public readonly stage: FleetStage, private readonly depth: Depth) {
        super({ ...setup, isWater: (x, y) => depth.at(x, y) < -.9 });
        this.tilt = (stage.north ?? -Math.PI / 2) + Math.PI / 2; this.windAng += this.tilt;
        if (stage.wind !== undefined) { this.windLocked = true; this.windAng = stage.wind; this.windStrength = .9; }
        if (stage.storm) { this.windLocked = true; this.windAng = stage.storm.wind; this.windStrength = .3; this.setWeather(null, 0); }
        for (const side of ['attacker', 'defender'] as const) this.lineUp(side);
        if (setup.meleeEncounter) {
            // 临场混编的船长宽悬殊，开画前用原有碰撞解开重叠。船都静止，不推进时间或交战。
            for (let i = 0; i < 16; i++) this.contacts(.25);
            for (const s of this.ships) { const h = this.hullOf(s); h.hx = s.x; h.hy = s.y; h.spin = 0; }
        }
        this.buildBarriers();
        for (const side of ['attacker', 'defender'] as const) { this.captureFormOffsets(side); this.assignRepShip(side); }
    }
    /** 按场面登记搭横江障碍，每一节只放在水面里 */
    private buildBarriers(): void {
        const SPAN: Record<FleetBarrier['kind'], number> = { bridge: 22, chain: 22, boom: 20, stakes: 18 };
        const HP: Record<FleetBarrier['kind'], number> = { bridge: 56, chain: 38, boom: 44, stakes: 24 };
        for (const b of this.stage.barriers ?? []) {
            const L = SPAN[b.kind], y0 = Math.min(b.y0, b.y1), y1 = Math.max(b.y0, b.y1), n = Math.max(1, Math.round((y1 - y0) / L));
            for (let i = 0; i < n; i++) {
                const ym = y0 + (i + .5) * (y1 - y0) / n, x = CX + b.x * M, y = CY + ym * M;
                if (this.depth.at(x, y) > -.4) continue;
                const maxHp = HP[b.kind] * (b.hp ?? 1);
                this.barriers.push({ id: this.barriers.length, kind: b.kind, side: b.side, x, y, len: ((y1 - y0) / n) * M, hp: maxHp, maxHp, burn: b.burn ?? (b.kind !== 'stakes'), blaze: 0, char: 0, broken: false, sink: 0, volleyAt: 4 + this.rng() * 4 });
            }
        }
    }
    /** 半路起风的场次，天气由场面说了算，外头给的天气、风向都不听 */
    public override setWeather(kind: string | null, strength: number): void { if (this.stage?.storm) { if (this.gale > .02) super.setWeather('SEA_STORM', this.gale); else super.setWeather(null, 0); } else super.setWeather(kind, strength); }
    public override setWindFromWeather(xSign: number): void { if (!this.stage.storm && this.stage.wind === undefined) super.setWindFromWeather(xSign); }
    /** 本类自己摆阵，父类那一遍跳过 */
    protected override spawnFleet(): void { /* 见 lineUp */ }
    protected override get routEndDelay(): number { return 32; }
    public override routAlpha(): number { return 1; }
    public isWaterHere(x: number, y: number): boolean { return this.isWater(x, y); }
    public drainFx(): FleetFx[] { const f = this.fxq; this.fxq = []; return f; }
    public hullOf(s: NavalShip): Hull { return this.hulls[s.id]; }
    public halfLen(s: NavalShip): number { return this.hulls[s.id].L / 2; }

    private lineUp(side: NavalSide): void {
        const n = this.setup.counts[side], legion = this.setup.legions[side], crew = muster(FLEETS[legion], n), at = this.stage[side].berths(n);
        const type = crew.map((q, i) => at[i].ship ?? q.id), size = crew.map((q, i) => { const s = specOf(type[i]); return Math.sqrt(s.L * s.B) * (q.role === 'flag' ? 1.6 : 1) * (at[i].bulk ?? 1); }), all = size.reduce((a, b) => a + b, 0), hp = 1000 * this.mult[side].hp ** 2;
        crew.forEach((q, i) => { const b = at[i], s = this.launch(side, q.role as NavalRole, CX + b.x * M, CY + b.y * M, type[i], b.rot, hp * size[i] / all); this.berth(this.hulls[s.id], b); });
        this.rope(side);
        this.initHp[side] = this.ships.filter((s) => s.side === side).reduce((a, s) => a + s.maxHp, 0);
        this.initCount[side] = n;
    }

    private berth(h: Hull, b: FleetBerth): void { h.second = !!b.second; h.tie = !!b.tie; h.moor = !!b.moor; h.brand = !!b.brand; h.cable = !!b.cable; h.wave = b.wave ?? 0; h.goal = b.goal ? [CX + b.goal[0] * M, CY + b.goal[1] * M] : null; }
    /** 挨着的拴着的船，两两连上 */
    private rope(side: NavalSide): void {
        for (const a of this.ships) for (const b of this.ships) {
            const p = this.hulls[a.id], q = this.hulls[b.id]; if (a.id >= b.id || a.side !== side || b.side !== side || !p.tie || !q.tie) continue;
            if (this.closest(a, p, b, q).d - (p.B + q.B) * .5 < 34) { p.links.push(b.id); q.links.push(a.id); }
        }
    }

    private launch(side: NavalSide, role: NavalRole, x: number, y: number, type: string, heading: number, hp: number): NavalShip {
        const f = this.fleets[side], fleet = FLEETS[this.setup.legions[side]], spec = fitted(specOf(type), fleet?.age), gear = enginesOf(spec), reach = Math.max(0, ...(spec.oars ?? []).map((o) => o.len)) * M, id = this.ships.length, crew = role === 'flag' ? 140 : 100;
        const ship: NavalShip = {
            id, side, origSide: side, role, shipKey: type, factionId: f.factionId, x, y, heading, speed: 0, speedMul: 1, mass: spec.L * spec.B, radius: spec.L * M * .32,
            hp, maxHp: hp, crew, maxCrew: crew, weapons: ['ram', 'arrow'], cooldowns: {}, targetId: null, state: 'alive', sinkAt: 0, burnT: 0, boardingWith: null, boardCd: 6 + this.rng() * 6, ramCd: 0,
            captured: false, routing: false, lastFireAt: -9, lastHitAt: -9, orbitSign: this.rng() < .5 ? 1 : -1, shoreEsc: heading, shoreEscUntil: -1, trail: [], trailAcc: 0,
            tech: { arrow: 1, heavy: 1, range: 1 }, healPerSec: 0, healTo: 0, defectInvulnT: 0, panicAng: heading, panicTurnT: 0, formOx: 0, formOy: 0,
        };
        this.ships.push(ship); this.order.push(id);
        this.hulls.push({
            type, legion: this.setup.legions[side], fleetRole: role as FleetRole, L: spec.L * M, B: spec.B * M, reach, mass: spec.L * spec.B, ram: spec.w.includes('ram'),
            hx: x, hy: y, rot0: heading, second: false, entered: Math.abs(x - CX) < CX - 60, recoil: 0, stun: 0, quit: false, passed: -1, passedAt: -99, thinkAt: this.rng() * .5, loiter: 0,
            vx: 0, vy: 0, spin: 0, brokeL: 0, brokeR: 0, char: 0, hits: 0, leak: 0, holeX: 0, holeSide: 0, holeR: 0, roll: 0, list: 0, settle: 0, phase: this.rng() * 6, beat: 0, shearAt: -9, volleyAt: this.rng() * 2,
            tie: false, moor: false, links: [], wave: 0, goal: null, weighAt: -1, adrift: false, sideGuns: gear.side, bowGuns: gear.bow, loadAt: [this.rng() * 5, this.rng() * 5, this.rng() * 3],
            arms: armsOf(type, fleet), engines: gear, armAt: this.rng() * .3, ready: { jav: this.rng() * 2, pot: this.rng() * 5, bolt: this.rng() * 5, stone: this.rng() * 7, flame: 0, pole: 0 }, brand: false, cable: false, hacked: 0, raft: type === 'strawraft', blaze: 0, luck: 0, tame: false,
        });
        return ship;
    }

    /** 【敌】伏兵：从登记好的地方驶入 */
    protected override spawnAmbush(side: NavalSide, quota: number): number[] {
        const legion = this.setup.legions[side], role: FleetRole = 'front', type = this.stage[side].scout ?? FLEETS[legion][role], full = this.initHp[side] / Math.max(1, this.initCount[side]), k = Math.max(1, Math.min(3, Math.ceil(quota / full))), at = this.stage[side].ambush, ids: number[] = [];
        for (let i = 0; i < k; i++) {
            const [x, y, r] = at[i % at.length], p = this.nearestWater(CX + x * M, CY + y * M), s = this.launch(side, role as NavalRole, p.x, p.y, type, r, quota / k);
            s.speed = CRUISE; s.routing = this.routSide === side; this.hulls[s.id].entered = true; ids.push(s.id);
        }
        return ids;
    }

    public override castSixSkill(side: NavalSide, six: TacticalSixSet): { mult: number; x: number; y: number } {
        const r = super.castSixSkill(side, six), e = this.events[this.events.length - 1]; this.fxq.push({ k: 'six', six, side, x: r.x, y: r.y, ids: e?.type === 'sixSkill' ? e.hitShipIds : [] }); return r;
    }
    /** 【败】一阵火箭：先中的那条在上风，火顺着风往旁边的船上烧。挨多少跟原来当场扣的一样，只是分几秒扣完 */
    protected override strikeShips(opp: NavalSide, quota: number): number[] {
        const list = this.sixVictims(opp, false); if (!list.length) return [];
        const a = list[0], wx = Math.cos(this.windAng), wy = Math.sin(this.windAng), rank = (s: NavalShip) => s.role === 'flag' ? 2 : s.role === a.role ? 0 : 1;
        const far = (s: NavalShip) => { const dx = s.x - a.x, dy = s.y - a.y; return Math.hypot(dx, dy) - .5 * (dx * wx + dy * wy); };
        list.sort((p, q) => rank(p) - rank(q) || far(p) - far(q));
        // 涂了泥、蒙了湿毡的，或者天潮的点不着：一样挨箭，只是不起火
        const fire = (this.stage[opp].dry ?? 1) * this.wx.ignite > .3, ids: number[] = []; let left = quota;
        for (const s of list) {
            if (left <= 0) break; const owed = this.scorch.reduce((n, q) => n + (q.id === s.id ? q.left : 0), 0), take = Math.min(left, s.hp - owed); if (take <= 0) continue; left -= take; ids.push(s.id);
            const at = this.time + 1.6 + (fire ? Math.min(4, Math.max(0, far(s)) / CREEP) : this.rng() * .6); this.scorch.push({ id: s.id, side: opp, at, left: take, rate: take / SCORCH, fire }); this.shower(s, other(opp), fire, ids.length === 1 ? 3 : 1);
        }
        return ids;
    }
    /** 离得近的几条己船一起往那条船上放箭 */
    private shower(t: NavalShip, side: NavalSide, fire: boolean, k: number): void {
        const own = this.ships.filter((s) => s.side === side && s.state === 'alive').sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y)).slice(0, 2 + k);
        for (const s of own) for (let i = 0; i < k; i++) this.fxq.push({ k: 'volley', from: s.id, to: t.id, ax: s.x, ay: s.y, bx: t.x, by: t.y, n: 16, dur: 1.1 + i * .55 + Math.min(.6, Math.hypot(t.x - s.x, t.y - s.y) / 900), arm: fire ? 'fire' : 'arrow' });
    }
    private stepScorch(dt: number): void {
        for (const q of this.scorch) {
            if (this.time < q.at) continue; let s = this.ships[q.id];
            if (s.state !== 'alive' || s.side !== q.side) { const o = this.ships.filter((v) => v.side === q.side && v.state === 'alive').sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0]; if (!o) { q.left = 0; continue; } q.id = o.id; s = o; }
            const h = this.hulls[s.id], d = Math.min(q.left, q.rate * dt); q.left -= d; s.hp -= d; s.crew = Math.max(0, s.crew - s.maxCrew * d / Math.max(1, s.maxHp)); s.lastHitAt = this.time; h.hits = Math.min(1, h.hits + dt * .3);
            if (q.fire) { if (h.blaze <= 0) { h.tame = true; this.events.push({ type: 'ignite', side: s.side, x: s.x, y: s.y, shipId: s.id, isFlag: s.role === 'flag' }); } h.luck = 1; h.blaze = Math.max(h.blaze, Math.min(.9, h.blaze + dt * .3)); s.burnT = 1 + h.blaze * 8; }
            if (s.hp <= .5) this.sink(s);
        }
        this.scorch = this.scorch.filter((q) => q.left > 0);
    }

    public override step(dt: number): void {
        if (this.result) return;
        dt = Math.min(dt, .1); this.lastDt = dt; this.time += dt;
        this.updateWind(); if (this.stage.storm) this.blow(dt, this.stage.storm);
        if (this.stage.calm !== undefined && this.time >= this.stage.calm) this.windStrength = Math.max(.04, this.windStrength - dt * .08);
        const windward = this.windwardSide(), order = this.order, n = this.ships.length;
        for (let i = 0; i < n; i++) this.chasers[i] = 0;
        for (const s of this.ships) if (s.state === 'alive' && s.targetId !== null) this.chasers[s.targetId]++;
        for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)), t = order[i]; order[i] = order[j]; order[j] = t; }
        for (const id of order) {
            const s = this.ships[id], h = this.hulls[id];
            if (s.state === 'sinking' || s.state === 'sunk') { this.wallow(s, h, dt); continue; }
            if (s.state !== 'alive') continue;
            this.updateBurn(s, dt);
            if (s.state === 'alive' && h.leak > 0) { h.leak = Math.max(0, h.leak - dt * .0016); this.hurt(s, s.maxHp * h.leak * dt, 0, null); }
            if (s.state !== 'alive') continue;
            if (h.tie) this.bind(s, h, dt);
            h.recoil = Math.max(0, h.recoil - dt); h.stun = Math.max(0, h.stun - dt); s.ramCd = Math.max(0, s.ramCd - dt); s.boardCd = Math.max(0, s.boardCd - dt);
            // 号令一退，钩着的也撒手
            if (s.boardingWith !== null && (this.orderOf(s, h).do === 'back' || this.orderOf(s, h).do === 'post') && this.rng() < dt * .4) this.breakBoarding(s);
            if (s.boardingWith !== null) { this.updateBoarding(s, dt); this.wrench(s, h, dt); }
            else this.sail(s, h, dt);
            if (s.state === 'alive' && !h.brand) { this.volley(s, h, windward); this.cannonade(s, h); this.handArms(s, h); }
        }
        if (this.stage.tide) this.flow(dt, this.stage.tide);
        if (this.barriers.length) this.stepBarriers(dt);
        this.contacts(dt); this.stepForts(); this.stepSalvos();
        this.updateProjectiles(dt); this.stepScorch(dt); this.stepSixSkills(dt); this.stepSkillShips(dt);
        this.updatePhase(); this.assignRepShip('attacker'); this.assignRepShip('defender'); this.checkEnd();
    }
    /** 相持未决的仗：被火箭烧残的一方船力折到登记的成数就收手，不打到一船不剩 */
    protected override checkEnd(): void {
        super.checkEnd();
        const p = this.stage.part; if (this.result || !p || this.strength(p.side) > p.at) return;
        const winner: NavalSide = p.side === 'attacker' ? 'defender' : 'attacker';
        this.result = { winner, winnerStrength: Math.max(.05, this.strength(winner)), loserStrength: this.strength(p.side) };
    }
    /** 判完胜负后的余波：船还在走，沉船还在沉，不再打 */
    public drift(dt: number): void {
        this.time += dt;
        for (const s of this.ships) {
            const h = this.hulls[s.id];
            if (s.state === 'sinking' || s.state === 'sunk') { this.wallow(s, h, dt); continue; }
            if (s.state !== 'alive') continue;
            if (s.routing) { this.sail(s, h, dt); continue; }
            this.move(s, h, dt, s.heading, s.speed > 0 ? 5 : 0);
        }
    }

    // ───────────── 怎么走 ─────────────
    private orderOf(s: NavalShip, h: Hull): FleetOrder { const q0 = this.stage[s.side], o = h.wave && !s.captured && q0.waves?.[h.wave - 1] || q0.orders; let k = o[0]; for (const q of o) if (this.time >= q.t) k = q; return k; }

    private sail(s: NavalShip, h: Hull, dt: number): void {
        const side = this.stage[s.side], frenzy = this.skillFrenzyTimer[s.side] > 0 ? FRENZY_MOVE : 1;
        if (h.adrift && h.cable) { this.swing(s, h, dt); return; }
        if (h.adrift) { this.toss(s, h, dt); return; }
        if (h.raft && !s.routing) { this.sailRaft(s, h, dt); return; }
        if (h.brand && !s.routing) { this.ramBrand(s, h, dt); return; }
        if (h.tie) { this.ride(s, h, dt); return; }
        if (h.moor) {
            if (h.weighAt < 0 && (s.routing || this.orderOf(s, h).do !== 'hold' || h.blaze > .1)) h.weighAt = this.time + 3 + this.rng() * 14;
            if (h.weighAt < 0 || this.time < h.weighAt) { this.ride(s, h, dt); return; } h.moor = false;
        }
        if (this.isPanicked(s)) {
            s.panicTurnT -= dt; if (s.panicTurnT <= 0) { s.panicAng = s.heading + (this.rng() - .5) * 2.4; s.panicTurnT = .75 + this.rng() * .75; }
            this.move(s, h, dt, s.panicAng, CRUISE * PANIC_MOVE); return;
        }
        if (h.recoil > 0) { this.move(s, h, dt, s.heading, h.recoil > BACK_OFF - .6 ? 0 : -ASTERN); return; }
        if (h.stun > 0) { this.move(s, h, dt, s.heading, 2); return; }
        if (s.routing) { this.move(s, h, dt, side.exit + cl((CY - s.y) / 900, -.4, .4) * Math.cos(side.exit), SPRINT * 1.05 * frenzy); if (Math.abs(s.x - CX) > CX + 340) s.state = 'fled'; return; }
        if (h.quit) {
            // 受了重伤的退下去：掉头往自家那边走，走远了就停下
            const back = (s.x - CX) * Math.cos(side.exit), far = back > CX - 260; this.move(s, h, dt, side.exit, far ? 3 : CRUISE * .8); if (far && s.hp > s.maxHp * .5) h.quit = false; return;
        }
        const o = this.orderOf(s, h), v = (o.v ?? 0) * M;
        if (o.do === 'hold') { const ahead = (h.hx - s.x) * Math.cos(h.rot0) + (h.hy - s.y) * Math.sin(h.rot0); this.move(s, h, dt, h.rot0, cl(ahead * .3, -4, 6), true); return; }
        if (o.do === 'back') { h.hx = s.x; this.move(s, h, dt, h.rot0, -v, true); return; }
        if (o.do === 'flank' && h.goal) {
            const dx = h.goal[0] - s.x, dy = h.goal[1] - s.y, d = Math.hypot(dx, dy); if (d < 70) h.goal = null; else { this.move(s, h, dt, Math.atan2(dy, dx), Math.min(v || CRUISE, d * .4) * frenzy); return; }
        }
        if (o.do === 'post' && h.goal) { const dx = h.goal[0] - s.x, dy = h.goal[1] - s.y, d = Math.hypot(dx, dy); if (d < 60) this.move(s, h, dt, h.rot0, 0); else this.move(s, h, dt, Math.atan2(dy, dx), Math.min(v || CRUISE, d * .2) * frenzy); return; }
        const t = this.aim(s, h, o.do === 'free');
        if (!t) {
            // 顺着自己那一列往前开；后头的不知道前头停了，还往前挤
            const f = Math.cos(h.rot0); let pace = (o.do === 'lane' && v ? v : CRUISE) * frenzy;
            const lead = this.leader(s, h); if (lead) pace = Math.min(pace, Math.max(0, lead.speed) + 3 + 8 * side.loose);
            const end = (s.x - CX) * f > CX - 420; this.move(s, h, dt, end ? s.heading : Math.atan2(cl((h.hy - s.y) / 260, -.5, .5), f), end ? 2 : pace); return;
        }
        // 头一个冲出去的是阿梅尼阿斯，余下的一两秒里跟上；第二排压着半程
        const wait = o.do === 'free' && this.time < o.t + 14 ? (s.id * 37 % 10) * .28 + (h.second ? 7 : 0) : 0;
        if (wait > this.time - o.t) { this.move(s, h, dt, s.heading, h.second ? 4 : 0); return; }
        const [want, pace] = h.sideGuns >= 4 && !side.guns?.close ? this.gunCourse(s, h, t) : this.ramCourse(s, h, t); this.move(s, h, dt, want, pace * frenzy);
    }

    /** 挑一条最好下手的敌船：近、正前方、肚子对着我、还没被别人盯上 */
    private aim(s: NavalShip, h: Hull, free: boolean): NavalShip | undefined {
        const cur = this.getShip(s.targetId);
        if (cur && cur.state === 'alive' && cur.side !== s.side && this.time < h.thinkAt) return cur;
        h.thinkAt = this.time + .5 + this.rng() * .5;
        let best: NavalShip | undefined, bs = free ? 2400 : 330;
        for (const o of this.ships) {
            if (o.side === s.side || o.state !== 'alive') continue;
            const dx = o.x - s.x, dy = o.y - s.y, d = Math.hypot(dx, dy); if (d > 1500) continue;
            const q = this.hulls[o.id]; if (q.blaze > .45 || this.struck(o) || (q.tie && this.inside(o))) continue;   // 烧透了的、落了旗的不去碰，水寨里圈的够不着
            const b = Math.atan2(dy, dx), off = Math.abs(angDiff(b, s.heading)), cross = Math.abs(Math.sin(b - o.heading));
            let k = d * (1 + .6 * off) * (1.4 - .55 * cross) * (1 + .5 * Math.max(0, this.chasers[o.id] - (s.targetId === o.id ? 1 : 0)));
            if (q.stun > 0 || q.brokeL + q.brokeR > .7) k *= .8; if (o.role === 'flag') k *= .88; if (o.routing) k *= 1.25;
            if (h.passed === o.id && this.time - h.passedAt < 7) k += 500; if (Math.abs(o.x - CX) > CX - 80) k += 700;
            if (k < bs) { bs = k; best = o; }
        }
        s.targetId = best ? best.id : null; return best;
    }

    /** 往哪开、多快：能撞腰就冲腰，船头对船头就从旁边擦过去扫桨，擦过去再兜回来 */
    private ramCourse(s: NavalShip, h: Hull, t: NavalShip): [number, number] {
        const q = this.hulls[t.id], dx = t.x - s.x, dy = t.y - s.y, d = Math.hypot(dx, dy) || 1, tc = Math.cos(t.heading), ts = Math.sin(t.heading);
        if (q.tie) return [Math.atan2(dy, dx), d < (h.L + q.L) * .5 + 60 ? CRUISE * .45 : CRUISE * .85];   // 靠连着的船：贴上去钩，不冲
        const lead = cl(d / 40, 0, 6) * .85, ax = t.x + tc * (t.speed * lead - q.L * .14), ay = t.y + ts * (t.speed * lead - q.L * .14), way = Math.atan2(ay - s.y, ax - s.x), cross = Math.abs(Math.sin(way - t.heading)), off = Math.abs(angDiff(way, s.heading));
        if (cross > .42 || t.speed < 4) return [way, off < .32 && d < 420 ? SPRINT : off < 1 ? CRUISE : CRUISE * .7];
        // 顺着同一条线：错开一个船身，擦过去
        const along = -(dx * tc + dy * ts), lat = dx * -ts + dy * tc, sd = -lat >= 0 ? 1 : -1, gap = (h.B + q.B) * .5 + Math.max(4, q.reach * .5);
        if (along < -q.L * .5 && Math.cos(s.heading - t.heading) > 0) return [way, SPRINT];
        if (d < h.L * .6 && along < 0) { h.passed = t.id; h.passedAt = this.time; }
        const px = t.x - ts * sd * gap - tc * q.L * .3, py = t.y + tc * sd * gap - ts * q.L * .3; return [Math.atan2(py - s.y, px - s.x), off < .5 ? SPRINT * .92 : CRUISE];
    }

    /** 舷侧炮船：隔着炮距横过来，拿一舷对着人家，慢慢兜着走 */
    private gunCourse(s: NavalShip, h: Hull, t: NavalShip): [number, number] {
        const dx = t.x - s.x, dy = t.y - s.y, d = Math.hypot(dx, dy) || 1, way = Math.atan2(dy, dx), R = (this.stage[s.side].guns?.range ?? SIDE_RANGE) * M * .5; if (d > R * 1.9) return [way, CRUISE];
        const sd = Math.abs(angDiff(way - Math.PI / 2, s.heading)) < Math.abs(angDiff(way + Math.PI / 2, s.heading)) ? -1 : 1, near = cl((d - R) / R, -.8, .8);
        // 那一头是浅滩就换个方向兜，两头都浅就直着过去
        const reef = (a: number): boolean => this.depth.at(s.x + Math.cos(a) * h.L * 1.4, s.y + Math.sin(a) * h.L * 1.4) > -2; const go = way + sd * (Math.PI / 2 - near), alt = way - sd * (Math.PI / 2 - near);
        return [!reef(go) ? go : !reef(alt) ? alt : way, CRUISE * .55];
    }

    /** 正前方紧挨着的自家船 */
    private leader(s: NavalShip, h: Hull): NavalShip | null {
        const c = Math.cos(s.heading), n = Math.sin(s.heading); let best: NavalShip | null = null, bd = h.L * 1.35;
        for (const o of this.ships) { if (o === s || o.side !== s.side || o.state !== 'alive') continue; const dx = o.x - s.x, dy = o.y - s.y, f = dx * c + dy * n; if (f > 0 && f < bd && Math.abs(-dx * n + dy * c) < h.B + h.reach) { bd = f; best = o; } }
        return best;
    }

    private move(s: NavalShip, h: Hull, dt: number, want: number, pace: number, dress = false): void {
        const loose = this.stage[s.side].loose, c = Math.cos(s.heading), n = Math.sin(s.heading), fwd = pace > 2;
        if (fwd) {
            let ax = Math.cos(want), ay = Math.sin(want); const look = h.L * .5 + s.speed * 1.4, px = s.x + c * look, py = s.y + n * look, care = 1.5 - .75 * loose;
            for (const o of this.ships) {
                if (o === s || o.state === 'fled' || (o.side !== s.side && o.state === 'alive' && this.hulls[o.id].blaze < .3)) continue;
                const q = this.hulls[o.id], ox = Math.cos(o.heading), oy = Math.sin(o.heading), hl = q.L * .5, dx = px - o.x, dy = py - o.y; if (Math.abs(dx) + Math.abs(dy) > 420) continue;
                const u = cl(dx * ox + dy * oy, -hl, hl), ex = dx - ox * u, ey = dy - oy * u, d = Math.hypot(ex, ey) || .1, lim = (h.B + q.B) * .5 + (h.reach + q.reach) * .75 + 6;
                if (d < lim * 1.5) { const w = (1 - d / (lim * 1.5)) * care * (o.state === 'alive' ? 1 : .7); ax += ex / d * w; ay += ey / d * w; }
            }
            // 离岸近了就往外让
            const e = 26, z = Math.max(this.depth.at(px, py), this.depth.at(s.x, s.y)); if (z > -2.7) { const gx = this.depth.at(px + e, py) - this.depth.at(px - e, py), gy = this.depth.at(px, py + e) - this.depth.at(px, py - e), g = Math.hypot(gx, gy) || 1, w = cl((z + 2.7) * .75, 0, 2.6); ax -= gx / g * w; ay -= gy / g * w; }
            if (!s.routing && h.entered) { const m = 150; if (s.x < m) ax += (m - s.x) / m * 2; if (s.x > NAVAL_WORLD_W - m) ax -= (s.x - NAVAL_WORLD_W + m) / m * 2; }
            want = Math.atan2(ay, ax);
        }
        if (Math.abs(s.x - CX) < CX - 80) h.entered = true;
        const broke = Math.max(h.brokeL, h.brokeR), dif = angDiff(want, s.heading), slow = 1 - .55 * broke, rate = TURN * (.45 + .55 * cl(Math.abs(s.speed) / CRUISE)) * slow * (s.role === 'flag' ? .9 : 1) * (h.L > 160 ? 160 / h.L : 1);
        let turn = cl(dif, -rate * dt, rate * dt); if (dress) turn *= .6;
        turn += (h.brokeR - h.brokeL) * .07 * cl(s.speed / CRUISE, -1, 1) * dt + h.spin * dt; h.spin *= Math.exp(-dt * 1.3); s.heading += turn;
        const wet = .55 + .45 * cl(s.hp / s.maxHp * 1.6), sharp = fwd ? 1 - Math.min(.5, Math.abs(dif) * .38) : 1, becalm = this.stage.calm !== undefined && this.time >= this.stage.calm && h.reach === 0 ? .26 : 1, goal = pace * slow * wet * sharp * becalm * this.wx.speed * (1 + .05 * Math.cos(s.heading - this.windAng));
        const k = goal > s.speed ? GAIN : BRAKE; s.speed += cl(goal - s.speed, -k * dt, k * dt);
        const hc = Math.cos(s.heading), hs = Math.sin(s.heading), nx = s.x + (hc * s.speed + h.vx) * dt, ny = s.y + (hs * s.speed + h.vy) * dt, f = Math.exp(-dt * 1.1); h.vx *= f; h.vy *= f;
        const tip = h.L * .46 * (s.speed < 0 ? -1 : 1), z1 = this.depth.at(nx + hc * tip, ny + hs * tip), z0 = this.depth.at(s.x + hc * tip, s.y + hs * tip);
        if (z1 > -.5 && z1 >= z0) { s.speed *= Math.exp(-dt * 6); const gx = this.depth.at(s.x + 30, s.y) - this.depth.at(s.x - 30, s.y), gy = this.depth.at(s.x, s.y + 30) - this.depth.at(s.x, s.y - 30), g = Math.hypot(gx, gy) || 1; s.x -= gx / g * 7 * dt; s.y -= gy / g * 7 * dt; } else { s.x = nx; s.y = ny; }
        h.beat = (Math.abs(s.speed) < 1.5 ? .5 : 1.5 + Math.abs(s.speed) / CRUISE * 1.6) * (this.skillFrenzyTimer[s.side] > 0 ? 1.4 : 1) * (s.speed < -1 ? 1 : -1); h.phase += dt * h.beat;
        h.roll += ((h.list + cl(turn / dt, -.4, .4) * .16) - h.roll) * Math.min(1, dt * .9);
    }
    /** 沉船：灌满水半浮着，慢慢歪、慢慢往下坐 */
    private wallow(s: NavalShip, h: Hull, dt: number): void {
        const el = this.time - s.sinkAt; if (s.state === 'sinking' && el > 6) s.state = 'sunk';
        h.beat = 0; h.settle = Math.min(1, h.settle + dt / 16); s.speed *= Math.exp(-dt * .5); const f = Math.exp(-dt * .6); h.vx *= f; h.vy *= f; s.heading += h.spin * dt; h.spin *= f;
        s.x += (Math.cos(s.heading) * s.speed + h.vx + Math.cos(this.windAng) * .5) * dt; s.y += (Math.sin(s.heading) * s.speed + h.vy + Math.sin(this.windAng) * .5) * dt; h.roll += (h.list * 2.6 - h.roll) * Math.min(1, dt * .16);
    }

    // ───────────── 火炮 ─────────────
    /** 左舷、右舷、船首，哪边装好了、哪边有敌船正对着，就放哪边 */
    private cannonade(s: NavalShip, h: Hull): void {
        if (h.sideGuns + h.bowGuns <= 0) return; const g = this.stage[s.side].guns;
        if (this.time < (g?.from ?? 0) || this.time < (this.stage[s.side].screen ?? 0) || this.isPanicked(s) || this.struck(s) || s.crew < s.maxCrew * .15 || h.blaze > .6) return;
        for (let k = 0; k < 3; k++) {
            const bow = k === 2, n = bow ? h.bowGuns : h.sideGuns; if (!n || this.time < h.loadAt[k]) continue;
            const ang = s.heading + (bow ? 0 : k ? Math.PI / 2 : -Math.PI / 2), t = this.bearing(s, ang, bow ? .24 : .5, (g?.range ?? (bow ? BOW_RANGE : SIDE_RANGE)) * M * this.wx.range);
            if (!t) { h.loadAt[k] = this.time + .4 + this.rng() * .4; continue; }
            h.loadAt[k] = this.time + (g?.reload ?? 10) * (.85 + this.rng() * .4) / (this.skillFrenzyTimer[s.side] > 0 ? FRENZY_ATKSPD : 1); s.lastFireAt = this.time; if (!bow) h.roll += k ? -.035 : .035;
            this.salvo(s.id, s.side, s.x + (bow ? Math.cos(ang) * h.L * .45 : 0), s.y + (bow ? Math.sin(ang) * h.L * .45 : 0), ang, bow, n, t, s.maxHp, this.force(s));
        }
    }
    /** 炮口朝着的那一片里最近的敌船；自己人挡在中间的不放 */
    private bearing(s: { x: number; y: number; side: NavalSide; id: number }, ang: number, arc: number, R: number): NavalShip | null {
        let best: NavalShip | null = null, bd = R;
        for (const o of this.ships) {
            if (o.side === s.side || o.state !== 'alive' || this.struck(o) || this.hulls[o.id].blaze > .6) continue; const dx = o.x - s.x, dy = o.y - s.y, d = Math.hypot(dx, dy); if (d >= bd || d < 20) continue;
            if (Math.abs(angDiff(Math.atan2(dy, dx), ang)) > arc + Math.min(.4, this.hulls[o.id].L * .35 / d)) continue;
            const ux = dx / d, uy = dy / d; if (this.ships.some((q) => { if (q.side !== s.side || q.id === s.id || q.state !== 'alive') return false; const a = (q.x - s.x) * ux + (q.y - s.y) * uy; return a > 0 && a < d && Math.abs(-(q.x - s.x) * uy + (q.y - s.y) * ux) < this.hulls[q.id].L * .3; })) continue;
            bd = d; best = o;
        }
        return best;
    }
    /** 一次齐射：一门一门数中没中；从船头船尾灌进去的伤得重 */
    private salvo(from: number, side: NavalSide, x: number, y: number, ang: number, bow: boolean, n: number, t: NavalShip, hp: number, force: number): void {
        const d = Math.hypot(t.x - x, t.y - y), dur = .2 + d / 1100, p = .82 * (1 - d / 1300) * this.wx.acc, rake = Math.abs(Math.cos(Math.atan2(t.y - y, t.x - x) - t.heading)) > .8 ? 1.5 : 1; let hits = 0; for (let i = 0; i < n; i++) if (this.rng() < p) hits++;
        const bx = t.x + Math.cos(t.heading) * t.speed * dur, by = t.y + Math.sin(t.heading) * t.speed * dur;
        this.salvos.push({ at: this.time + dur + .35, to: t.id, side, hits, dmg: Math.sqrt(hp * t.maxHp) * GUN * hits * thin(n) * rake * force * (bow ? 1.6 : 1), x: bx, y: by, by: 'cannon' });
        this.fxq.push({ k: 'gun', from, ax: x, ay: y, ang, bow, bx, by, to: t.id, n, hits, dur }); this.events.push({ type: 'fire', weapon: 'cannon', side, x, y, shipId: from, tx: bx, ty: by, dur });
    }
    private stepSalvos(): void {
        if (!this.salvos.length) return;
        for (const q of this.salvos) {
            if (this.time < q.at) continue; const t = this.ships[q.to], h = this.hulls[q.to]; this.events.push({ type: 'impact', weapon: q.by, hit: q.hits > 0, x: q.x, y: q.y }); if (!q.hits || t.state !== 'alive') continue;
            if (q.by === 'bolt') { h.hits = Math.min(1, h.hits + .03); this.hurt(t, q.dmg, 1.6 * GRIND * 2, q.side); continue; }
            if (q.by === 'greekfire') { this.hot = true; this.hurt(t, q.dmg, 5, q.side); if (this.rng() < .55) this.kindle(t, .30); continue; }
            if (q.by === 'pole') { this.hot = true; h.leak = Math.min(.05, h.leak + .012); h.list = cl(h.list + (this.rng() - .5) * .16, -.3, .3); h.spin += (this.rng() - .5) * .12; this.breach(h, 1.4); this.hurt(t, q.dmg, 9, q.side); continue; }
            if (q.by === 'trebuchet') { h.leak = Math.min(.03, h.leak + .003 * q.hits); this.breach(h, .9); this.hurt(t, q.dmg, q.hits * 1.6, q.side); continue; }
            this.hot = true; if (q.hits > 1) this.breach(h, .5 + .08 * q.hits); h.leak = Math.min(.03, h.leak + .0007 * q.hits); if (h.reach > 0 && this.rng() < .5) { if (this.rng() < .5) h.brokeL = Math.min(.9, h.brokeL + .02 * q.hits); else h.brokeR = Math.min(.9, h.brokeR + .02 * q.hits); }
            this.hurt(t, q.dmg, q.hits * 1.3, q.side); if (t.state === 'alive' && this.rng() < q.hits * .012) this.kindle(t, .10);
        }
        this.salvos = this.salvos.filter((q) => this.time < q.at);
    }
    /** 船身上砸出、打出个窟窿：已经有更大的就不改 */
    private breach(h: Hull, r: number): void { if (h.holeR >= r) return; h.holeR = r; h.holeX = (this.rng() - .5) * h.L / M * .6; h.holeSide = this.rng() < .5 ? -1 : 1; }

    // ───────────── 重弩、投石、标枪、火罐、喷火管、拍竿 ─────────────
    /** 船上除了弓箭、火炮以外的家伙：远的重弩、投石，近了掷标枪、扔火罐、喷火，贴上了拍竿砸 */
    private handArms(s: NavalShip, h: Hull): void {
        if (this.time < h.armAt) return; h.armAt = this.time + .2;
        const own = this.stage[s.side]; if (this.time < (own.screen ?? 0) || this.isPanicked(s) || this.struck(s) || h.blaze > .6 || s.crew < s.maxCrew * .12) return;
        const a = h.arms, e = h.engines, w = h.ready, rush = this.skillFrenzyTimer[s.side] > 0 ? FRENZY_ATKSPD : 1, now = this.time, wait = (sec: number) => now + sec * (.8 + this.rng() * .5) / rush;
        // 远：重弩、投石轮着放，几架就放得几倍勤
        if (e.bolts.length && now >= w.bolt) { const t = this.farther(s, 24, BOLT * this.wx.range); w.bolt = t ? wait(8 / e.bolts.length) : now + .6; if (t) this.engine(s, t, 'bolt', e.bolts[Math.floor(this.rng() * e.bolts.length)]); }
        if (e.stones.length && now >= w.stone) { const t = this.farther(s, STONE[0], STONE[1] * this.wx.range); w.stone = t ? wait(10 / e.stones.length) : now + .6; if (t) this.engine(s, t, 'stone', e.stones[Math.floor(this.rng() * e.stones.length)]); }
        if (!a.jav && !a.pot && !e.flame && !e.pole) return;
        // 近：找船身挨得最近的那条
        let t: NavalShip | null = null, gap = HURL, ax = 0, ay = 0, bx = 0, by = 0;
        for (const o of this.ships) {
            if (o.side === s.side || o.state !== 'alive' || this.struck(o)) continue; const q = this.hulls[o.id]; if (Math.abs(o.x - s.x) + Math.abs(o.y - s.y) > (h.L + q.L) * .75 + HURL * 1.5) continue;
            const n = this.closest(s, h, o, q), g = n.d - (h.B + q.B) * .5; if (g < gap) { gap = g; t = o; ax = n.ax; ay = n.ay; bx = n.bx; by = n.by; }
        }
        if (!t) return; const q = this.hulls[t.id], unit = Math.sqrt(s.maxHp * t.maxHp), f = this.force(s), grip = s.boardingWith === t.id, near = Math.max(0, gap);
        if (a.jav && now >= w.jav) {
            w.jav = wait(grip ? 3.4 : 2.6); const n = a.jav, dur = .45 + near / 120, arm: FleetShot = this.rng() < a.rock ? 'rock' : 'javelin';
            this.projectiles.push({ kind: 'javelin', side: s.side, x0: ax, y0: ay, x1: bx, y1: by, t: 0, dur, arc: .2, targetId: t.id, hit: this.rng() < .82, damage: unit * .0012 * n * f / COMBAT_PACE, crewDamage: .16 * n / COMBAT_PACE, splash: 0, ignite: false });
            this.fxq.push({ k: 'volley', arm, from: s.id, to: t.id, ax, ay, bx, by, n: n + Math.floor(this.rng() * 3), dur });
        }
        if (a.pot && gap < POT && !grip && now >= w.pot) {
            w.pot = wait(8 / Math.sqrt(a.pot)); const dur = .6 + near / 110, hit = this.rng() < .7;
            this.projectiles.push({ kind: 'pot', side: s.side, x0: ax, y0: ay, x1: bx, y1: by, t: 0, dur, arc: .3, targetId: t.id, hit, damage: unit * .010 * f / COMBAT_PACE, crewDamage: 1.1 / COMBAT_PACE, splash: 0, ignite: this.rng() < .10 });
            this.fxq.push({ k: 'volley', arm: 'pot', from: s.id, to: t.id, ax, ay, bx, by, n: a.pot, hits: hit ? a.pot : 0, dur });
        }
        // 喷火管在船首，得把船头对过去
        if (e.flame && !grip && now >= w.flame) {
            const nx = s.x + Math.cos(s.heading) * h.L * .45, ny = s.y + Math.sin(s.heading) * h.L * .45, d = Math.hypot(bx - nx, by - ny);
            if (d < FLAME + q.B * .5 && Math.abs(angDiff(Math.atan2(by - ny, bx - nx), s.heading)) < 1) {
                w.flame = wait(15); this.fxq.push({ k: 'flame', from: s.id, to: t.id, dur: 2.2 }); this.events.push({ type: 'fire', weapon: 'greekfire', side: s.side, x: nx, y: ny, shipId: s.id, tx: bx, ty: by, dur: 1 });
                this.salvos.push({ at: now + 1, to: t.id, side: s.side, hits: 1, dmg: unit * FLAME_HIT * f, x: bx, y: by, by: 'greekfire' });
            }
        }
        // 拍竿砸得动差不多大和更小的
        if (e.pole && gap < POLE && q.mass < h.mass * 1.5 && now >= w.pole) {
            w.pole = wait(18 / e.pole); this.fxq.push({ k: 'pole', from: s.id, to: t.id, x: bx, y: by });
            this.salvos.push({ at: now + .55, to: t.id, side: s.side, hits: 1, dmg: unit * POLE_HIT * f * Math.min(1.6, h.mass / q.mass), x: bx, y: by, by: 'pole' });
        }
    }
    /** 重弩、投石挑的靶子：先打正盯着的那条，再挑近的；跟自己人钩在一起的不打 */
    private farther(s: NavalShip, min: number, max: number): NavalShip | null {
        const ok = (o: NavalShip): boolean => o.side !== s.side && o.state === 'alive' && o.boardingWith === null && !this.struck(o) && this.hulls[o.id].blaze < .6, cur = this.getShip(s.targetId);
        if (cur && ok(cur)) { const d = Math.hypot(cur.x - s.x, cur.y - s.y); if (d > min && d < max) return cur; }
        let best: NavalShip | null = null, bd = max; for (const o of this.ships) { if (!ok(o)) continue; const d = Math.hypot(o.x - s.x, o.y - s.y); if (d > min && d < bd) { bd = d; best = o; } } return best;
    }
    /** 一架重弩、一架投石放一次：从架着它的地方出去 */
    private engine(s: NavalShip, t: NavalShip, arm: 'bolt' | 'stone', at: readonly [number, number]): void {
        const ax = s.x + Math.cos(s.heading) * at[0] * M, ay = s.y + Math.sin(s.heading) * at[0] * M, d = Math.hypot(t.x - ax, t.y - ay), bolt = arm === 'bolt', dur = bolt ? .35 + d / 420 : 1.1 + d / 330, hit = this.rng() < (bolt ? .8 * (1 - d / 1000) : .62 * (1 - d / 900)) * this.wx.acc;
        const bx = t.x + Math.cos(t.heading) * t.speed * dur, by = t.y + Math.sin(t.heading) * t.speed * dur, hide = this.time < (this.stage[t.side].screen ?? 0) ? .2 : 1; s.lastFireAt = this.time;
        this.salvos.push({ at: this.time + dur, to: t.id, side: s.side, hits: hit ? 1 : 0, dmg: Math.sqrt(s.maxHp * t.maxHp) * (bolt ? BOLT_HIT : STONE_HIT) * this.force(s) * hide, x: bx, y: by, by: bolt ? 'bolt' : 'trebuchet' });
        this.fxq.push({ k: 'volley', arm, from: s.id, to: t.id, ax, ay, bx, by, n: 1, hits: hit ? 1 : 0, z: at[1], dur }); this.events.push({ type: 'fire', weapon: bolt ? 'bolt' : 'trebuchet', side: s.side, x: ax, y: ay, shipId: s.id, tx: bx, ty: by, dur });
    }
    /** 岸上的回回巨炮：配重抛石机，不冒火不冒烟，石弹走高弧 */
    private shoreStones(side: NavalSide, x: number, y: number, n: number, t: NavalShip, force: number): void {
        const d = Math.hypot(t.x - x, t.y - y), dur = 1.4 + d / 330, p = .7 * (1 - d / 1500) * this.wx.acc, bx = t.x + Math.cos(t.heading) * t.speed * dur, by = t.y + Math.sin(t.heading) * t.speed * dur; let hits = 0; for (let i = 0; i < n; i++) if (this.rng() < p) hits++;
        this.salvos.push({ at: this.time + dur, to: t.id, side, hits, dmg: t.maxHp * SHORE_STONE * hits * force, x: bx, y: by, by: 'trebuchet' });
        this.fxq.push({ k: 'volley', arm: 'stone', from: -1, to: t.id, ax: x, ay: y, bx, by, n, hits, z: 9, dur }); this.events.push({ type: 'fire', weapon: 'trebuchet', side, x, y, shipId: -1, tx: bx, ty: by, dur });
    }
    /** 岸上火力：炮台、回回巨炮、岸上投火；守的一方垮了就哑了 */
    private stepForts(): void {
        (this.stage.forts ?? []).forEach((f, i) => {
            if (this.routSide === f.side || this.time < (this.fortAt[i] ??= 10 + this.rng() * 6)) return; const x = CX + f.x * M, y = CY + f.y * M;
            let t: NavalShip | null = null, bd = (f.kind === 'fire' ? 160 : 195) * M; for (const o of this.ships) { if (o.side === f.side || o.state !== 'alive') continue; const d = Math.hypot(o.x - x, o.y - y); if (d < bd) { bd = d; t = o; } }
            if (!t) { this.fortAt[i] = this.time + 1; return; }
            if (f.kind === 'fire') {
                this.fortAt[i] = this.time + 4.5 + this.rng() * 3; const d = Math.hypot(t.x - x, t.y - y), dur = .65 + d / 210;
                this.fxq.push({ k: 'volley', from: -1, to: t.id, ax: x, ay: y, bx: t.x, by: t.y, n: f.n * 3, dur, arm: 'fire' });
                this.hurt(t, t.maxHp * .018 * f.n * GRIND * this.mult[f.side].dmg, f.n * 1.2, f.side);
                if (this.rng() < .32) this.kindle(t, .14);
                return;
            }
            this.fortAt[i] = this.time + (f.kind === 'trebuchet' ? 9 : 11) + this.rng() * 5;
            if (f.kind === 'trebuchet') this.shoreStones(f.side, x, y, f.n, t, GRIND * 1.7 * this.mult[f.side].dmg);
            else this.salvo(-1, f.side, x, y, Math.atan2(t.y - y, t.x - x), false, f.n, t, t.maxHp, GRIND * this.mult[f.side].dmg);
        });
    }

    // ───────────── 火船、草人大筏、拦江障碍、潮水 ─────────────
    /** 草人大筏：顺流直扑未清掉的铁锥，撞上就把铁锥带走 */
    private sailRaft(s: NavalShip, h: Hull, dt: number): void {
        if (this.orderOf(s, h).do === 'hold') { this.move(s, h, dt, h.rot0, 0); return; }
        // 各走各的一路，不去抢旁边大筏面前的铁锥；带着铁锥漂到铁锁跟前就顶住，等锁烧断再走
        const mates = this.ships.filter(o => o !== s && o.side === s.side && o.state === 'alive' && this.hulls[o.id].raft), dir = Math.cos(h.rot0) >= 0 ? 1 : -1;
        let best: BarrierSeg | null = null, bd = 1e9;
        for (const seg of this.barriers) {
            if (seg.broken || seg.side === s.side) continue;
            if (seg.kind !== 'stakes') { const gap = (seg.x - s.x) * dir; if (gap > -20 && gap < h.L * .5 + 60) { this.move(s, h, dt, h.rot0, 0); return; } continue; }
            const dy = Math.abs(seg.y - h.hy); if (dy < bd && !mates.some(o => Math.abs(this.hulls[o.id].hy - seg.y) < dy)) { bd = dy; best = seg; }
        }
        this.move(s, h, dt, best ? Math.atan2(best.y - s.y, best.x - s.x) : h.rot0, CRUISE * (best ? 1.15 : .7));
    }
    /** 横江障碍：挡船、浮桥放箭、被火船或火箭点燃、破开缺口后放行 */
    private stepBarriers(dt: number): void {
        for (const seg of this.barriers) {
            if (seg.broken) { seg.sink = Math.min(1, seg.sink + dt / 8); continue; }
            if (seg.blaze > 0) {
                seg.char = Math.min(1, seg.char + dt * .14 * seg.blaze);
                seg.hp -= dt * (seg.kind === 'chain' ? 7.5 : 5.0) * seg.blaze;
                for (const o of this.barriers) if (!o.broken && o !== seg && o.burn && o.blaze <= 0 && Math.abs(o.x - seg.x) < 16 && Math.abs(o.y - seg.y) < seg.len * 1.35 && this.rng() < dt * .35 * seg.blaze) o.blaze = .55;
            }
            if ((seg.kind === 'bridge' || seg.kind === 'boom') && this.routSide !== seg.side && this.time >= seg.volleyAt) {
                seg.volleyAt = this.time + 3.2 + this.rng() * 2.5;
                let t: NavalShip | null = null, bd = 240;
                for (const o of this.ships) { if (o.side === seg.side || o.state !== 'alive') continue; const d = Math.hypot(o.x - seg.x, o.y - seg.y); if (d < bd) { bd = d; t = o; } }
                if (t) { this.fxq.push({ k: 'volley', from: -1, to: t.id, ax: seg.x, ay: seg.y, bx: t.x, by: t.y, n: 8, dur: .65, arm: 'arrow' }); this.hurt(t, t.maxHp * .012 * GRIND, 1.5, seg.side); }
            }
            for (const s of this.ships) {
                if (s.state !== 'alive' || s.side === seg.side) continue;
                const h = this.hulls[s.id], halfX = h.L * .45 + 16, halfY = seg.len * .52 + h.B * .45;
                if (Math.abs(s.x - seg.x) >= halfX || Math.abs(s.y - seg.y) >= halfY) continue;
                if (seg.kind === 'stakes') {
                    if (h.raft) { seg.hp = 0; this.hurt(s, s.maxHp * .22, 0, null); this.fxq.push({ k: 'clash', x: seg.x, y: seg.y }); }
                    else { h.leak = Math.min(.04, h.leak + .004 * dt); this.hurt(s, s.maxHp * .05 * dt, 0, null); s.speed *= Math.exp(-dt * 4); seg.hp -= dt * 4.5; }
                } else {
                    const back = Math.cos(h.rot0) >= 0 ? -1 : 1;
                    if ((s.x - seg.x) * back < halfX) s.x = seg.x + back * halfX;
                    s.speed *= Math.exp(-dt * 5);
                    seg.hp -= dt * (seg.kind === 'chain' ? 1.5 : 4.2) * (h.ram ? 1.4 : 1);
                    if (seg.burn && (h.brand || h.blaze > .2 || (this.stage[s.side].fire && this.time >= this.stage[s.side].fire!.from))) seg.blaze = Math.max(seg.blaze, h.brand ? .95 : .55);
                }
            }
            if (seg.hp <= 0) { seg.broken = true; this.hot = true; this.fxq.push({ k: 'ram', x: seg.x, y: seg.y, ang: 0, p: 1 }); }
        }
    }
    /** 火船：顺风冲着拦江障碍或下锚大船去，挨近了点着，贴上就烧过去 */
    private ramBrand(s: NavalShip, h: Hull, dt: number): void {
        if (this.orderOf(s, h).do === 'hold') { this.move(s, h, dt, h.rot0, 0); return; }
        // 若前头还有烧得断的浮桥、铁锁、水栅，火船先冲它
        let bseg: BarrierSeg | null = null, bbd = 1e9;
        for (const seg of this.barriers) { if (seg.broken || seg.side === s.side || !seg.burn || seg.blaze > .7) continue; const d = Math.hypot(seg.x - s.x, seg.y - s.y); if (d < bbd) { bbd = d; bseg = seg; } }
        if (bseg) {
            if (bbd < 240 && h.blaze <= 0) { h.luck = 0; h.blaze = .45; s.burnT = 5; this.events.push({ type: 'ignite', side: s.side, x: s.x, y: s.y, shipId: s.id, isFlag: false }); }
            if (bbd < h.L * .5 + 24) { bseg.blaze = Math.max(bseg.blaze, .95); bseg.hp -= dt * 10; this.move(s, h, dt, s.heading, 0); return; }
            this.move(s, h, dt, Math.atan2(bseg.y - s.y, bseg.x - s.x), SPRINT); return;
        }
        let t = this.getShip(s.targetId); if (!t || t.state !== 'alive' || t.side === s.side || (this.hulls[t.id].blaze > .3 && h.blaze <= 0)) { let bd = 1e9; t = undefined; for (const o of this.ships) { if (o.side === s.side || o.state !== 'alive' || this.hulls[o.id].blaze > .3) continue; const d = Math.hypot(o.x - s.x, o.y - s.y) * (this.hulls[o.id].moor ? 1 : 1.6) * (1 + .4 * this.chasers[o.id]); if (d < bd) { bd = d; t = o; } } s.targetId = t ? t.id : null; }
        if (!t) { this.move(s, h, dt, s.heading, 4); return; } const q = this.hulls[t.id], w = this.closest(s, h, t, q), gap = w.d - (h.B + q.B) * .5;
        if (gap < 240 && h.blaze <= 0) { h.luck = 0; h.blaze = .35; s.burnT = 4; this.events.push({ type: 'ignite', side: s.side, x: s.x, y: s.y, shipId: s.id, isFlag: false }); }
        if (gap < 10) { this.move(s, h, dt, s.heading, 0); if (q.blaze <= .3 && this.rng() < dt * .9) { q.luck = 0; q.tame = false; q.blaze = Math.max(q.blaze, .3); t.burnT = 4; this.hot = true; this.events.push({ type: 'ignite', side: t.side, x: t.x, y: t.y, shipId: t.id, isFlag: t.role === 'flag' }); } return; }
        this.move(s, h, dt, Math.atan2(t.y - s.y, t.x - s.x), SPRINT);
    }
    /** 潮有多急（单位/秒，转过来的方向为正） */
    public tideNow(): number { const w = this.stage.tide; return w ? w.v * M * Math.tanh((this.time - w.turn) / 9) : 0; }
    /** 潮水带着没下锚、没在原地划桨顶着的船走 */
    private flow(dt: number, w: NonNullable<FleetStage['tide']>): void {
        const v = this.tideNow() * dt, dx = Math.cos(w.dir) * v, dy = Math.sin(w.dir) * v;
        for (const s of this.ships) { const h = this.hulls[s.id]; if (s.state === 'fled' || h.tie || h.moor || (s.state === 'alive' && (this.orderOf(s, h).do === 'hold' || this.orderOf(s, h).do === 'post'))) continue; const tip = h.L * .45 * Math.sign(dx * Math.cos(s.heading)) || 0; if (this.isWater(s.x + dx * 6, s.y + dy * 6) && this.isWater(s.x + dx + Math.cos(s.heading) * tip, s.y + dy + Math.sin(s.heading) * tip)) { s.x += dx; s.y += dy; } }
    }

    // ───────────── 大风 ─────────────
    /** 风一阵紧似一阵：拴着的互相磕碰、大索崩断，锚也拖不住 */
    private blow(dt: number, w: NonNullable<FleetStage['storm']>): void {
        const up = cl((this.time - w.from) / (w.full - w.from)), g = this.time < w.to ? up * up * (3 - 2 * up) : 1 - .7 * cl((this.time - w.to) / 14);
        this.gale = g; this.windStrength = .3 + .7 * g; this.setWeather(null, 0); if (g < .25) return;
        for (const s of this.ships) {
            const h = this.hulls[s.id]; if (s.state !== 'alive') continue;
            if (h.tie) for (const id of h.links) {
                const o = this.ships[id], q = this.hulls[id]; if (id < s.id || o.state !== 'alive' || !q.tie || this.rng() > dt * GRIND_RATE * g) continue;
                this.batter(s, h, o, q, (s.x + o.x) / 2, (s.y + o.y) / 2, .5);
                if (this.rng() < .5 * g) { const [v, k] = this.rng() < .5 ? [s, h] : [o, q]; this.cast(v, k); k.adrift = true; break; }
            }
            else if (h.moor && this.rng() < dt * .12 * g) { h.moor = false; h.adrift = true; this.fxq.push({ k: 'cut', id: s.id }); }
        }
    }
    /** 两条船让浪抛着撞在一起：都伤，漏水 */
    private batter(a: NavalShip, p: Hull, b: NavalShip, q: Hull, x: number, y: number, k: number): void {
        p.shearAt = q.shearAt = this.time; this.hot = true; this.fxq.push({ k: 'clash', x, y });
        for (const [s, h] of [[a, p], [b, q]] as const) { const v = k * (.6 + this.rng() * .8) * this.gale; this.hurt(s, s.maxHp * WRECK * v, 9 * v, null); h.leak = Math.min(.03, h.leak + .006 * v); h.list = cl(h.list + (this.rng() - .5) * .12 * v, -.3, .3); h.hits = Math.min(1, h.hits + .12 * v); h.spin += (this.rng() - .5) * .12 * v; }
    }
    /** 钩上以后的两手绝活：砍断棕缆放蒙冲横漂（夏口）；铁链大钩一拽一条（黄天荡） */
    private wrench(s: NavalShip, h: Hull, dt: number): void {
        const o = this.getShip(s.boardingWith); if (!o) return; const q = this.hulls[o.id];
        if (h.cable && !h.adrift && (h.hacked += dt) > 7) { this.breakBoarding(s); this.cast(s, h); h.adrift = true; s.boardCd = 999; this.hot = true; return; }
        const k = this.stage[s.side].hook; if (!k || this.time > k.to || q.mass > h.mass * .45) return;
        if ((h.hacked += dt) > 5) { h.hacked = 0; this.fxq.push({ k: 'ram', x: o.x, y: o.y, ang: s.heading, p: 1.1 }); q.list = (this.rng() < .5 ? -1 : 1) * .5; this.sink(o); }
    }
    /** 断了缆的大船：打着横顺水漂开，把水口让出来；船上的人还在，照样挨打 */
    private swing(s: NavalShip, h: Hull, dt: number): void {
        const out = Math.sign(h.hy - CY) || 1, to = Math.cos(this.stage[other(s.side)].exit);
        h.vx += (to * 9 - h.vx) * dt * .3; h.vy += (out * 12 - h.vy) * dt * .3; h.spin += (out * .05 - h.spin) * dt * .4;
        const nx = s.x + Math.sign(h.vx) * h.B * 1.2, ny = s.y + Math.sign(h.vy) * h.L * .55; if (this.depth.at(nx, s.y) > -2) h.vx = 0; if (this.depth.at(s.x, ny) > -2) h.vy = h.spin = 0;
        this.move(s, h, dt, s.heading, 0);
    }
    /** 由着风浪推：横过来、打着转往下风去，蹭上礁石就磕破 */
    private toss(s: NavalShip, h: Hull, dt: number): void {
        const g = this.gale, u = this.time * .9 + s.id * 2.4; if (g < .32 && !s.routing) { h.adrift = false; h.hx = s.x; h.hy = s.y; return; }
        h.vx += (Math.cos(this.windAng) * 13 + Math.cos(u) * 9) * g * dt; h.vy += (Math.sin(this.windAng) * 13 + Math.sin(u * 1.3) * 9) * g * dt; h.spin += Math.sin(u * .7) * .16 * g * dt;
        const e = 30, reach = h.L * .4, z = Math.max(this.depth.at(s.x, s.y), this.depth.at(s.x + Math.cos(s.heading) * reach, s.y + Math.sin(s.heading) * reach), this.depth.at(s.x - Math.cos(s.heading) * reach, s.y - Math.sin(s.heading) * reach));
        if (z > -3.4) { const gx = this.depth.at(s.x + e, s.y) - this.depth.at(s.x - e, s.y), gy = this.depth.at(s.x, s.y + e) - this.depth.at(s.x, s.y - e), n = Math.hypot(gx, gy) || 1, into = Math.max(0, (h.vx * gx + h.vy * gy) / n) + 26 * dt; h.vx -= gx / n * into; h.vy -= gy / n * into; this.hurt(s, s.maxHp * .06 * WRECK * g * dt, 0, null); }
        this.move(s, h, dt, s.heading, 0);
    }

    // ───────────── 拴着、下着锚 ─────────────
    /** 原地随浪晃：被挤开了慢慢拽回来 */
    private ride(s: NavalShip, h: Hull, dt: number): void {
        this.move(s, h, dt, h.rot0, 0); s.speed = 0; const k = Math.min(1, dt * .8); s.x += (h.hx - s.x) * k; s.y += (h.hy - s.y) * k; s.heading += angDiff(h.rot0, s.heading) * k; h.spin *= .9;
    }
    /** 船头、船尾、左舷、右舷四面，哪面还连着自家的船 */
    public linkedOn(s: NavalShip): [boolean, boolean, boolean, boolean] {
        const h = this.hulls[s.id], r: [boolean, boolean, boolean, boolean] = [false, false, false, false], c = Math.cos(h.rot0), n = Math.sin(h.rot0);
        for (const id of h.links) { const o = this.ships[id], q = this.hulls[id]; if (o.state !== 'alive' || o.side !== s.side || !q.tie) continue; const dx = o.x - s.x, dy = o.y - s.y, f = dx * c + dy * n, l = -dx * n + dy * c; r[Math.abs(f) > (h.L + q.L) * .3 ? (f > 0 ? 0 : 1) : l < 0 ? 2 : 3] = true; }
        return r;
    }
    /** 四面都是自家连着的船 */
    private inside(s: NavalShip): boolean { return this.linkedOn(s).every(Boolean); }
    /** 落了旗、不再打的 */
    public struck(s: NavalShip): boolean { return s.routing && (this.hulls[s.id].tie || this.hulls[s.id].adrift); }
    /** 连着的船：倒戈的当场砍索；人从邻船跑过来补；旁边烧起来了，边上的砍断大索躲开 */
    private bind(s: NavalShip, h: Hull, dt: number): void {
        if (s.side !== s.origSide) { this.cast(s, h); return; }
        let hot = 0;
        for (const id of h.links) {
            const o = this.ships[id], q = this.hulls[id]; if (o.state !== 'alive') continue; hot = Math.max(hot, q.blaze); if (o.side !== s.side || !q.tie || h.blaze > .3) continue;
            const more = o.crew / o.maxCrew - s.crew / s.maxCrew; if (more > .04) { const m = Math.min(more, .4) * .06 * dt; s.crew += m * s.maxCrew; o.crew -= m * o.maxCrew; }
        }
        if (hot > .35 && h.blaze < .2 && s.boardingWith === null && this.linkedOn(s).filter(Boolean).length <= 2 && this.rng() < dt * .06) this.cast(s, h);
    }
    private cast(s: NavalShip, h: Hull): void { h.tie = h.moor = false; for (const id of h.links) this.hulls[id].links = this.hulls[id].links.filter((v) => v !== s.id); h.links = []; this.fxq.push({ k: 'cut', id: s.id }); }

    // ───────────── 火 ─────────────
    protected override ignite(s: NavalShip): void { this.kindle(s, .10); }
    /** 点着一处：这条船上人多、天潮，就多半救得下来 */
    private kindle(s: NavalShip, k: number): void {
        const h = this.hulls[s.id]; if (s.state !== 'alive' || this.rng() > (this.stage[s.origSide].dry ?? 1) * this.wx.ignite) return;
        if (h.blaze <= 0) { h.luck = this.rng(); this.events.push({ type: 'ignite', side: s.side, x: s.x, y: s.y, shipId: s.id, isFlag: s.role === 'flag' }); }
        h.tame = false; h.blaze = Math.min(1, h.blaze + k); s.burnT = 1 + h.blaze * 8;
    }
    protected override updateBurn(s: NavalShip, dt: number): void {
        const h = this.hulls[s.id]; if (s.burnT <= 0) { h.blaze = 0; h.tame = false; return; }   // 被夺、倒戈的由父类清了火
        if (h.tame) { h.char = Math.min(1, h.char + dt * .09 * h.blaze); if (h.blaze > .55 && s.boardingWith !== null) this.breakBoarding(s); if (!this.scorch.some((q) => q.id === s.id && this.time >= q.at)) { h.blaze = Math.max(0, h.blaze - .09 * dt); s.burnT = h.blaze > 0 ? 1 + h.blaze * 8 : 0; } return; }
        const men = s.crew / s.maxCrew * (s.boardingWith === null ? 1 : .4), save = h.luck * (.35 + .9 * men) * this.wx.burnOut * (1.25 - h.blaze * 1.6) / Math.max(1, this.stage[s.origSide].dry ?? 1);   // 油浸过的帆，泼水也压不住
        h.blaze = cl(h.blaze + (save > .56 ? -.035 : .05 * this.wx.ignite * (.7 + .5 * this.windStrength)) * dt); s.burnT = h.blaze > 0 ? 1 + h.blaze * 8 : 0; if (h.blaze <= 0) return;
        h.char = Math.min(1, h.char + dt * .06 * h.blaze); this.hurt(s, s.maxHp * BURN * h.blaze * dt, 2.4 * h.blaze * dt, null); if (s.state !== 'alive' || h.blaze < .3) return;
        if (h.blaze > .55 && s.boardingWith !== null) this.breakBoarding(s);
        // 往下风燎：挨得越近、越在下风越容易着，拴在一起的躲不开
        const wx = Math.cos(this.windAng), wy = Math.sin(this.windAng);
        for (const o of this.ships) {
            if (o === s || o.state !== 'alive' || Math.abs(o.x - s.x) + Math.abs(o.y - s.y) > 420) continue; const q = this.hulls[o.id]; if (q.blaze > 0) continue;
            const w = this.closest(s, h, o, q), gap = Math.max(0, w.d - (h.B + q.B) * .5); if (gap > LEAP) continue;
            const dx = o.x - s.x, dy = o.y - s.y, down = (dx * wx + dy * wy) / (Math.hypot(dx, dy) || 1);
            if (this.rng() < (.035 + Math.max(0, down) * .11 * this.windStrength) * h.blaze * (1 - gap / LEAP) * (h.tie && q.tie ? 1.8 : 1) * dt) this.kindle(o, .10);
        }
    }

    // ───────────── 怎么打 ─────────────
    private hurt(s: NavalShip, hp: number, crew: number, from: NavalSide | null): void { this.damage(s, hp / COMBAT_PACE, crew / COMBAT_PACE, from); }
    /** 出手的分量：兵力、攻计，再看队形乱不乱（乱成一团的提不起速、对不准） */
    private force(s: NavalShip): number { return GRIND * this.mult[s.side].dmg * (1 - .48 * this.stage[s.side].loose) * (this.skillFrenzyTimer[s.side] > 0 ? FRENZY_DMG : 1); }

    /** 两条船身（中轴线段）最近处 */
    private closest(a: NavalShip, p: Hull, b: NavalShip, q: Hull): Near {
        const la = (p.L - p.B) * .5, lb = (q.L - q.B) * .5, ux = Math.cos(a.heading), uy = Math.sin(a.heading), vx = Math.cos(b.heading), vy = Math.sin(b.heading), rx = a.x - b.x, ry = a.y - b.y, k = ux * vx + uy * vy, c = ux * rx + uy * ry, f = vx * rx + vy * ry, den = 1 - k * k, o = this.near;
        let s = den > 1e-4 ? cl((k * f - c) / den, -la, la) : 0, t = k * s + f; if (t < -lb || t > lb) { t = cl(t, -lb, lb); s = cl(k * t - c, -la, la); }
        o.ax = a.x + ux * s; o.ay = a.y + uy * s; o.bx = b.x + vx * t; o.by = b.y + vy * t; o.d = Math.hypot(o.bx - o.ax, o.by - o.ay); o.ta = s / la; o.tb = t / lb; return o;
    }

    private contacts(dt: number): void {
        const S = this.ships, H = this.hulls;
        for (let i = 0; i < S.length; i++) {
            const a = S[i], p = H[i]; if (a.state === 'fled') continue; const da = a.state !== 'alive';
            for (let j = i + 1; j < S.length; j++) {
                const b = S[j], q = H[j]; if (b.state === 'fled') continue; const db = b.state !== 'alive'; if (da && db) continue;
                if (a.side === b.side && p.tie && q.tie) continue;
                const R = (p.L + q.L) * .5 + p.reach + q.reach; if (Math.abs(a.x - b.x) > R || Math.abs(a.y - b.y) > R) continue;
                const w = this.closest(a, p, b, q), hull = w.d - (p.B + q.B) * .5; if (hull > (p.reach + q.reach) * .62) continue;
                let nx = (w.bx - w.ax) / (w.d || 1), ny = (w.by - w.ay) / (w.d || 1); if (w.d < .01) { nx = -Math.sin(a.heading); ny = Math.cos(a.heading); }
                const ac = Math.cos(a.heading), as = Math.sin(a.heading), bc = Math.cos(b.heading), bs = Math.sin(b.heading), vax = ac * a.speed + p.vx, vay = as * a.speed + p.vy, vbx = bc * b.speed + q.vx, vby = bs * b.speed + q.vy, rvx = vax - vbx, rvy = vay - vby, closing = rvx * nx + rvy * ny, foes = a.side !== b.side && !da && !db, sin = Math.abs(ac * bs - as * bc), { ta, tb, ax, ay, bx, by } = w;
                if (hull <= 0) {
                    if (foes && a.boardingWith === null && b.boardingWith === null) {
                        if (ta > .72 && sin > .4 && tb < .9 && a.ramCd <= 0 && !this.isPanicked(a) && rvx * ac + rvy * as > 7.5 && nx * ac + ny * as > .55) this.ram(a, p, b, q, bx, by, rvx * ac + rvy * as, sin, tb);
                        else if (tb > .72 && sin > .4 && ta < .9 && b.ramCd <= 0 && !this.isPanicked(b) && -(rvx * bc + rvy * bs) > 7.5 && -(nx * bc + ny * bs) > .55) this.ram(b, q, a, p, ax, ay, -(rvx * bc + rvy * bs), sin, ta);
                    } else if (!foes && !da && !db && this.gale > .3 && (p.adrift || q.adrift)) { if (closing > 1 && this.time - Math.max(p.shearAt, q.shearAt) > 2.4) this.batter(a, p, b, q, (ax + bx) / 2, (ay + by) / 2, 1); }
                    else if (!foes && !da && !db && closing > 4.8 && this.time - Math.max(p.shearAt, q.shearAt) > 3) this.clash(a, p, b, q, (ax + bx) / 2, (ay + by) / 2, nx, ny);
                    // 顶开：轻的让得多；船头已经扎进去的留一点
                    const ma = da ? p.mass * .3 : p.mass * (p.tie ? 12 : 1), mb = db ? q.mass * .3 : q.mass * (q.tie ? 12 : 1), push = Math.min(-hull, 40 * dt + -hull * .3), ka = mb / (ma + mb), kb = 1 - ka;
                    if (this.isWater(a.x - nx * push * ka, a.y - ny * push * ka)) { a.x -= nx * push * ka; a.y -= ny * push * ka; } if (this.isWater(b.x + nx * push * kb, b.y + ny * push * kb)) { b.x += nx * push * kb; b.y += ny * push * kb; }
                    const ra = (ax - a.x) * -ny + (ay - a.y) * nx, rb = (bx - b.x) * ny - (by - b.y) * nx; p.spin += cl(ra / p.L, -.5, .5) * .35 * dt * ka * 2; q.spin += cl(rb / q.L, -.5, .5) * .35 * dt * kb * 2;
                    if (closing > 0) { const z = 1 - Math.min(.9, dt * 2.2 * Math.abs(nx * ac + ny * as)), y = 1 - Math.min(.9, dt * 2.2 * Math.abs(nx * bc + ny * bs)); a.speed *= z; b.speed *= y; }
                }
                // 桨够得着：迎面或并排擦过去，扫断一片
                if (foes && !p.tie && !q.tie && sin < .5 && Math.abs(rvx * ac + rvy * as) > 10.2 && this.time - p.shearAt > 3 && this.time - q.shearAt > 3 && Math.abs(tb) < .98) this.shear(a, p, b, q, nx, ny, (ax + bx) / 2, (ay + by) / 2);
                else if (!foes && !da && !db && p.reach + q.reach > 0 && hull < (p.reach + q.reach) * .55) { const k = 9 * dt * (1 - hull / ((p.reach + q.reach) * .55)); if (this.isWater(a.x - nx * k, a.y - ny * k)) { a.x -= nx * k; a.y -= ny * k; } if (this.isWater(b.x + nx * k, b.y + ny * k)) { b.x += nx * k; b.y += ny * k; } }
                // 贴住了又都走不动：抛钩跳帮
                if (foes && hull < 6 && p.blaze < .45 && q.blaze < .45 && a.boardingWith === null && b.boardingWith === null && a.boardCd <= 0 && b.boardCd <= 0 && p.recoil <= 0 && q.recoil <= 0 && Math.hypot(rvx, rvy) < 8.8 && Math.min(a.crew / a.maxCrew, b.crew / b.maxCrew) > .15 && !this.isPanicked(a) && !this.isPanicked(b) && !a.routing && !b.routing && this.orderOf(a, p).do !== 'post' && this.orderOf(b, q).do !== 'post' && this.rng() < GRAPPLE * Math.max(this.stage[a.side].board ?? 1, this.stage[b.side].board ?? 1) * dt) {
                    a.boardingWith = b.id; b.boardingWith = a.id; const x = (ax + bx) / 2, y = (ay + by) / 2; this.hot = true; this.fxq.push({ k: 'grapple', x, y }); this.events.push({ type: 'boardStart', side: a.crew >= b.crew ? a.side : b.side, x, y, a: a.id, b: b.id });
                }
            }
        }
    }

    /** 撞腰：越正、越快，破口越大；撞的一方顿住，倒桨退出来 */
    private ram(a: NavalShip, p: Hull, b: NavalShip, q: Hull, x: number, y: number, v: number, sin: number, tb: number): void {
        const pw = cl(v / SPRINT, .35, 1.3) * (.5 + .5 * sin), c = Math.cos(b.heading), n = Math.sin(b.heading), sd = (a.x - b.x) * -n + (a.y - b.y) * c > 0 ? 1 : -1, unit = Math.sqrt(a.maxHp * b.maxHp), ac = Math.cos(a.heading), as = Math.sin(a.heading);
        this.hot = true; a.ramCd = RAM_CD; p.recoil = BACK_OFF; p.shearAt = q.shearAt = this.time; h1(q, pw, sd, tb);
        q.vx += ac * 13 * pw; q.vy += as * 13 * pw; q.spin += sd * -cl(tb, -.8, .8) * .28 * pw; q.stun = 2.2 + 2 * pw; a.speed *= .12; b.speed *= .5; b.targetId = null;
        this.fxq.push({ k: 'ram', x, y, ang: a.heading, p: pw }); this.events.push({ type: 'ram', side: a.side, x, y });
        this.hurt(a, a.maxHp * .025 * WEAR, 1, null); const beak = p.ram ? 1 : .15; this.hurt(b, unit * RAM * pw * beak * this.force(a), 12 * pw * beak, a.side); q.leak = Math.min(.05, q.leak + .022 * pw * beak * GRIND);
        if (b.state === 'alive' && b.hp < b.maxHp * .4 && b.role !== 'flag') q.quit = true;
        function h1(t: Hull, k: number, side: number, at: number) { t.holeX = at * t.L * .42 / M; t.holeSide = side; t.holeR = .9 + 1.2 * k; t.list = cl(t.list + side * (.07 + .08 * k), -.3, .3); if (side > 0) t.brokeR = Math.min(.95, t.brokeR + .16); else t.brokeL = Math.min(.95, t.brokeL + .16); }
    }
    /** 擦身扫桨：盯着对方来的那条先收了桨，断得少 */
    private shear(a: NavalShip, p: Hull, b: NavalShip, q: Hull, nx: number, ny: number, x: number, y: number): void {
        p.shearAt = q.shearAt = this.time; this.hot = true;
        const hit = (s: NavalShip, h: Hull, ox: number, oy: number, ready: boolean, by: NavalShip) => {
            const k = (ready ? .10 : .42) * (.7 + this.rng() * .6) * (1 - .3 * (1 - this.stage[s.side].loose)); if (-ox * Math.sin(s.heading) + oy * Math.cos(s.heading) > 0) h.brokeR = Math.min(.95, h.brokeR + k); else h.brokeL = Math.min(.95, h.brokeL + k);
            this.hurt(s, Math.sqrt(s.maxHp * by.maxHp) * .16 * k * 2 * this.force(by), 9 * k * 2, by.side); this.fxq.push({ k: 'oars', x, y, ang: s.heading, n: Math.round(4 + k * 22) });
        };
        hit(a, p, nx, ny, a.targetId === b.id && b.targetId !== a.id, b); hit(b, q, -nx, -ny, b.targetId === a.id && a.targetId !== b.id, a);
        if (a.targetId === b.id) { p.passed = b.id; p.passedAt = this.time; } if (b.targetId === a.id) { q.passed = a.id; q.passedAt = this.time; }
    }
    /** 自己人挤撞：前头的想退，后头的还往里挤 */
    private clash(a: NavalShip, p: Hull, b: NavalShip, q: Hull, x: number, y: number, nx: number, ny: number): void {
        p.shearAt = q.shearAt = this.time; this.fxq.push({ k: 'clash', x, y });
        for (const [s, h, sx, sy] of [[a, p, nx, ny], [b, q, -nx, -ny]] as const) { const k = .05 + .13 * this.rng(); if (-sx * Math.sin(s.heading) + sy * Math.cos(s.heading) > 0) h.brokeR = Math.min(.9, h.brokeR + k); else h.brokeL = Math.min(.9, h.brokeL + k); this.hurt(s, s.maxHp * .035 * WEAR, 1, null); s.speed *= .6; }
    }

    /** 甲板上的人放箭、放火枪：一次一排，落点散在对方船身上下。画出来的支数比算伤害的多，只管看着密 */
    private volley(s: NavalShip, h: Hull, windward: NavalSide | null): void {
        if (this.time < h.volleyAt || this.isPanicked(s) || s.crew < s.maxCrew * .1) return;
        const own = this.stage[s.side]; if (this.time < (own.screen ?? 0) || this.struck(s)) { h.volleyAt = this.time + .5 + this.rng(); return; }
        const range = SHOT * this.wx.range * (windward === s.side ? 1.1 : 1), t0 = this.getShip(s.targetId); let t: NavalShip | null = null, bd = range;
        if (t0 && t0.state === 'alive' && t0.side !== s.side && Math.hypot(t0.x - s.x, t0.y - s.y) < range) t = t0;
        else for (const o of this.ships) { if (o.side === s.side || o.state !== 'alive' || this.struck(o)) continue; const d = Math.hypot(o.x - s.x, o.y - s.y); if (d < bd) { bd = d; t = o; } }
        if (!t) { h.volleyAt = this.time + .5; return; }
        const n = own.archers, frenzy = this.skillFrenzyTimer[s.side] > 0 ? FRENZY_ATKSPD : 1, d = Math.hypot(t.x - s.x, t.y - s.y), dur = .6 + d / 190, lead = t.speed * dur, bx = t.x + Math.cos(t.heading) * lead, by = t.y + Math.sin(t.heading) * lead;
        h.volleyAt = this.time + (1.8 + this.rng() * 1.6) / frenzy; s.lastFireAt = this.time;
        const hit = this.rng() < .86 * (1 - d / 760) * this.wx.acc, hide = this.time < (this.stage[t.side].screen ?? 0) ? .2 : 1, dmg = Math.sqrt(s.maxHp * t.maxHp) * .0014 * n * this.force(s) / COMBAT_PACE * hide, fire = !!own.fire && this.time >= own.fire.from && this.rng() < own.fire.share;
        this.projectiles.push({ kind: 'arrow', side: s.side, x0: s.x, y0: s.y, x1: bx, y1: by, t: 0, dur, arc: .2, targetId: t.id, hit, damage: dmg, crewDamage: .24 * n / COMBAT_PACE * hide, splash: 0, ignite: fire && this.rng() < .30 });
        const ball = !fire && this.rng() < (own.muskets ?? h.arms.gun);
        this.fxq.push({ k: 'volley', arm: fire ? 'fire' : ball ? 'ball' : 'arrow', from: s.id, to: t.id, ax: s.x, ay: s.y, bx, by, n: (ball ? n + 2 : Math.round(n * 1.8)) + Math.floor(this.rng() * 4), dur: ball ? dur * .3 : dur });
        if (hit && !ball) this.hulls[t.id].hits = Math.min(1, this.hulls[t.id].hits + .02 * n / 4); this.events.push({ type: 'fire', weapon: ball ? 'musket' : 'arrow', side: s.side, x: s.x, y: s.y, shipId: s.id, tx: bx, ty: by, dur });
    }

    /** 跳帮：两船钩在一起，人对人拼到一边没了人 */
    protected override updateBoarding(s: NavalShip, dt: number): void {
        const o = this.getShip(s.boardingWith); if (!o || o.state !== 'alive' || o.boardingWith !== s.id) { s.boardingWith = null; return; }
        if (s.id > o.id) return;
        const p = this.hulls[s.id], q = this.hulls[o.id], d = angDiff(o.heading, s.heading), pair = Math.abs(d) > Math.PI / 2 ? angDiff(d, Math.PI) : d, k = cl(pair, -.06, .06) * dt; if (!p.tie) s.heading += k; if (!q.tie) o.heading -= k;
        const w = this.closest(s, p, o, q), gap = w.d - (p.B + q.B) * .5; if (gap > 1) { const m = Math.min(gap * .5, 7 * dt), x = (w.bx - w.ax) / w.d * m, y = (w.by - w.ay) / w.d * m, j = p.tie ? 0 : q.tie ? 2 : 1, i = 2 - j; s.x += x * j; s.y += y * j; o.x -= x * i; o.y -= y * i; }
        for (const [u, h] of [[s, p], [o, q]] as const) { u.speed *= Math.exp(-dt * 1.4); this.move(u, h, dt, u.heading, 0); }
        const ms = this.force(s), mo = this.force(o), num = (u: NavalShip) => u.maxHp / 25;
        const ls = (o.crew * .055 * num(o) / num(s) + 1.6) * mo * (.7 + this.rng() * .6) * dt * this.takenMul(s), lo = (s.crew * .055 * num(s) / num(o) + 1.6) * ms * (.7 + this.rng() * .6) * dt * this.takenMul(o);
        s.crew = Math.max(0, s.crew - ls); o.crew = Math.max(0, o.crew - lo); s.lastHitAt = o.lastHitAt = this.time;
        const so = s.crew <= s.maxCrew * .08, oo = o.crew <= o.maxCrew * .08; if (!so && !oo) return;
        const [win, lose] = so && !oo ? [o, s] : !so && oo ? [s, o] : s.crew >= o.crew ? [s, o] : [o, s]; win.boardingWith = lose.boardingWith = null; win.boardCd = lose.boardCd = BOARD_CD;
        if (!this.holdsFast(lose) && lose.hp > lose.maxHp * .3 && this.rng() < .35) { this.capture(lose, win); this.hulls[lose.id].quit = true; } else this.hurt(lose, lose.maxHp, 0, win.side);
    }

    // ───────────── 士气与收场 ─────────────
    protected override sink(s: NavalShip): void {
        if (s.state !== 'alive') return; if (this.holdsFast(s)) { s.hp = s.maxHp * .05; return; }
        const h = this.hulls[s.id], flag = s.role === 'flag'; s.hp = 0; s.state = 'sinking'; s.sinkAt = this.time; this.breakBoarding(s);
        if (Math.abs(h.list) < .08) h.list = (this.rng() < .5 ? -1 : 1) * (.1 + this.rng() * .08); 
        // 火烧到火药舱：带舷侧炮的船着着火沉下去，多半是炸的
        const boom = h.sideGuns >= 4 && h.blaze > .35; this.fxq.push({ k: 'sink', id: s.id, boom });
        this.events.push({ type: 'sink', side: s.side, x: s.x, y: s.y, shipId: s.id, isFlag: flag, explode: boom }); if (flag) this.flagDown[s.origSide] = true;
    }
    /** 旗舰没了不再当场全溃，只是士气大跌；撑不住了才整队逃 */
    protected override startRout(side: NavalSide, reason: 'flag' | 'losses'): void { if (reason === 'flag') { this.flagDown[side] = true; return; } super.startRout(side, reason); this.strike(side); }
    /** 拴着的船队一垮：靠外头的几条砍断大索冲出去，其余的落旗，一条倒了条条倒；大风里漂着的，挑还结实的走 */
    private strike(side: NavalSide): void {
        const tied = this.ships.filter((s) => s.side === side && s.state === 'alive' && (this.hulls[s.id].tie || this.hulls[s.id].adrift)); if (!tied.length) return; this.struckAt[side] = this.time;
        const out = Math.cos(this.stage[side].exit); let n = this.stage[side].cut ?? 0;
        for (const s of tied.filter((q) => q.role !== 'flag').sort((a, b) => (b.x - a.x) * out)) { if (n-- <= 0) break; this.cast(s, this.hulls[s.id]); this.hulls[s.id].adrift = false; }
    }
    public morale(side: NavalSide): number { return this.strength(side) - (this.flagDown[side] ? .1 : 0); }
    protected override updatePhase(): void {
        const next: NavalPhase = this.routSide ? 'rout' : this.hot ? 'melee' : this.projectiles.length + this.salvos.length > 0 ? 'exchange' : this.phase;
        if (next !== this.phase && !(this.phase === 'melee' && next === 'exchange')) { this.phase = next; this.events.push({ type: 'phase', phase: next }); }
        if (!this.routSide) for (const side of ['attacker', 'defender'] as const) if (this.morale(side) < this.stage[side].breakAt || this.countAlive(side) <= 2) { this.startRout(side, 'losses'); this.quitAll(other(side)); break; }
    }
    /** 这条船的旗倒了几成 */
    public flagFall(s: NavalShip): number { const at = this.struckAt[s.origSide]; if (at < 0 || !this.struck(s)) return 0; const f = this.ships.find((q) => q.origSide === s.origSide && q.role === 'flag'); return cl((this.time - at - 1 - (f ? Math.hypot(f.x - s.x, f.y - s.y) / 60 : 0)) / 1.6); }
    private quitAll(side: NavalSide): void { for (const s of this.ships) if (s.side === side) this.hulls[s.id].quit = false; }
}
