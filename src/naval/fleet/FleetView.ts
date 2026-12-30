/** 新海战的演出：把推演里的船、撞击、箭、火翻成画面上的东西，外加运镜和帧时间记录 */
import type { NavalShip, NavalSide } from '../NavalBattleSim';
import { FLEETS } from '../ships/fleets.mjs';
import { barriers, flotsam, liveShip, rigging, shields, specOf } from '../ships/live.mjs';
import { NAVAL_WORLD_H, NAVAL_WORLD_W } from '../NavalBattleSim';
import { DART_KIND, FleetGL, type FoamStamp, type HullView, type Puff } from './FleetGL';
import { M, type FleetFx, type FleetShot, type FleetSim } from './FleetSim';
import { shoreModel } from './shoreModel';
import { SKIFF, Skiffs } from './skiffs';
import type { FleetStage } from './stages';

type RGB = [number, number, number];
const CX = NAVAL_WORLD_W / 2, CY = NAVAL_WORLD_H / 2, TAU = Math.PI * 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t, cl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** 纵向压扁的倍数，与着色程序一致 */
export const YK = .74;
/** 高度往上抬的倍数，与着色程序一致 */
const ZK = .70;
/** 夜里压暗几成。船尾势力旗的旗面高（米）：旗舰、其余。再高，密排的横阵旗杆会连成一条线 */
const NIGHT = .62, FLAG_H = { flag: 13, ship: 9 };
const AMBUSH_SEC = 12;
/** 一面船尾旗：旗杆脚在页面上的位置、旗面高多少像素、歪几成（弧度）、浓淡 */
export interface ShipFlag { x: number; y: number; h: number; lean: number; alpha: number; side: NavalSide; phase: number }
/** 势力色当布面颜色用：太黑太白都收一收 */
function cloth(hex: string): RGB { const n = parseInt(hex.replace('#', ''), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255) as RGB, m = Math.max(...c, .01), k = m < .55 ? .55 / m : m > .92 ? .92 / m : 1; return c.map((v) => .05 + v * k * .92) as RGB; }

interface Look { x: number; y: number; rot: number; model: number; flag: number; crew: number;
    /** 六计：盾牌竖起几成、薄雾罩了几成、伏兵抢进到什么时候；side、turn 是换旗用的，turn＜0 没在换 */
    guard: number; mist: number; dash: number; side: NavalSide; turn: number;
    /** 下着锚收着帆的，起了锚换成张帆的样子 */
    stow: boolean;
    /** 人都下到走舸上去了，桨停在哪儿 */
    still?: number }
/** 飞出去的东西画多长、多粗（米）：比真的放大些，直播画面缩小三倍也认得出是标枪还是石头 */
const SHAFT: Record<FleetShot, readonly [kind: number, len: number, wid: number]> = {
    arrow: [DART_KIND.arrow, 2.8, .16], fire: [DART_KIND.fire, 3.1, .22], ball: [DART_KIND.ball, 3.4, .16], javelin: [DART_KIND.javelin, 4.2, .34],
    rock: [DART_KIND.stone, 0, .62], bolt: [DART_KIND.bolt, 6.2, .5], stone: [DART_KIND.stone, 0, 1.5], pot: [DART_KIND.pot, 0, .85],
};
const POWDER: RGB = [222, 219, 210], WATER: RGB = [224, 235, 239], CHIP: RGB = [150, 122, 88];
interface Junk { v: HullView; vx: number; vy: number; spin: number; age: number }
interface Spray { p: Puff; vx: number; vy: number; vz: number; age: number; life: number; a: number; grow: number; g: number }

export class FleetView {
    public readonly gl: FleetGL;
    private t = 0;
    private readonly models = new Map<string, number>();
    private flags: { x: number; y: number; z: number; h: number; lean: number; alpha: number; side: NavalSide; phase: number }[] = [];
    private readonly junkModels: number[];
    private readonly guardModel: number;
    /** 连船的大索、楼棚、布帐；没有连船的场次不造 */
    private readonly rig: Record<'rope' | 'wall' | 'cloth', number> | null = null;
    /** 横江障碍的模型（浮桥、铁锁、水栅、铁锥）；没有障碍的场次不造 */
    private readonly barModels: Record<'bridge' | 'chain' | 'boom' | 'stakes', number> | null = null;
    /** 火船后头系的走舸（赤壁）；没有的场次不造 */
    private readonly skiffs: { set: Skiffs; model: number } | null = null;
    private readonly openAt: [boolean, boolean, boolean, boolean][] = [];
    private readonly looks: Look[] = [];
    private readonly junk: Junk[] = [];
    private sprays: Spray[] = [];
    /** 隔一会儿才出来的动静：一门接一门放的炮、飞到了才溅起的水柱 */
    private later: { t: number; f: () => void }[] = [];
    private rings: { x: number; y: number; r: number; age: number; k: number }[] = [];
    private readonly shore: HullView;
    /** 画布像素对页面像素的倍数，显卡吃紧时自动降 */
    private quality = 1;
    private slow = 0; private warm = 0;
    private readonly frames: number[] = []; private readonly gpu: number[] = []; private last = 0; private tris = 0;
    private cam = { x: 0, y: 0, span: 0, vx: 0, vy: 0, vs: 0, tx: 0, ty: 0, ts: 0 };
    private hits: { x: number; y: number; t: number }[] = [];
    private readonly rnd = (() => { let a = 20480; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();

    constructor(private readonly canvas: HTMLCanvasElement, private readonly sim: FleetSim, private readonly stage: FleetStage, private readonly colors: Record<NavalSide, string>) {
        if (!canvas.width || canvas.width < 64) { canvas.width = 1280; canvas.height = 720; }
        this.gl = new FleetGL(canvas, { world: stage.world, height: stage.height, sea: stage.sea });
        const base = this.blank(); this.shore = { ...base, model: this.gl.addModel(shoreModel(stage.from ?? stage, { attacker: cloth(colors.attacker), defender: cloth(colors.defender) }), 1), seed: -.5, rot: stage.from ? Math.PI : 0 };
        this.junkModels = flotsam().map((m) => this.gl.addModel(m, 90, false)); this.guardModel = this.gl.addModel(shields(), 640);
        for (const s of sim.ships) { const h = sim.hullOf(s); this.look(s); if (h.tie || h.moor) this.modelOf(h.legion, h.fleetRole, h.type); }
        if (sim.hulls.some((h) => h.tie)) { const r = rigging(); this.rig = { rope: this.gl.addModel(r.rope, 60, false), wall: this.gl.addModel(r.wall, 90), cloth: this.gl.addModel(r.cloth, 40) }; for (const s of sim.ships) this.openAt[s.id] = sim.linkedOn(s); }
        if (sim.barriers.length) { const b = barriers(); this.barModels = { bridge: this.gl.addModel(b.bridge, 24), chain: this.gl.addModel(b.chain, 24), boom: this.gl.addModel(b.boom, 24), stakes: this.gl.addModel(b.stakes, 24, false) }; }
        if (stage.skiffs) { const set = new Skiffs(sim), one = set.all[0]; if (one) this.skiffs = { set, model: this.modelOf(sim.hullOf(sim.ships[one.from]).legion, 'skiff', 'zouge') }; }
        // 伏兵用前锋船，先备好，免得半场顿一下
        for (const side of ['attacker', 'defender'] as const) { const l = sim.ships.find((s) => s.side === side); if (l) { const h = sim.hullOf(l); this.modelOf(h.legion, 'front', stage[side].scout ?? FLEETS[h.legion].front); } }
        this.cam.span = this.cam.ts = 700;
    }
    private blank(): HullView { return { model: 0, x: 0, y: 0, z: 0, rot: 0, roll: 0, pitch: 0, phase: 0, crew: 1, brokeL: 0, brokeR: 0, char: 0, hits: 0, color: [1, 1, 1], seed: .5, scale: 1, holeX: 0, holeSide: 0, holeR: 0 }; }
    private modelOf(legion: string, role: string, type: string, stow = false): number {
        const k = `${legion}|${type}|${role === 'flag' ? 'flag' : 'main'}${stow ? '|收帆' : ''}`; let m = this.models.get(k);
        // 乱斗可能双方同军团，同型船共用一个模型，须容下两边各 40 条和伏兵。
        if (m === undefined) { m = this.gl.addModel(liveShip(legion, role === 'flag' ? 'flag' : 'main', type, stow ? { sail: 0 } : undefined), 96); this.models.set(k, m); }
        return m;
    }
    private look(s: NavalShip): Look { const h = this.sim.hullOf(s); return this.looks[s.id] ??= { x: s.x, y: s.y, rot: s.heading, model: this.modelOf(h.legion, h.fleetRole, h.type, h.tie || h.moor), flag: this.rnd(), crew: 1, guard: 0, mist: 0, dash: 0, side: s.side, turn: -1, stow: h.tie || h.moor }; }

    /** 推演坐标 → 页面像素（贴着水面那一点） */
    public toScreen(x: number, y: number): { x: number; y: number } { const S = this.scale(); return { x: innerWidth / 2 + ((x - CX) / M - this.cam.x) * S, y: innerHeight / 2 + ((y - CY) / M - this.cam.y) * S * YK }; }
    /**
     * 这一帧每条船的船尾旗，远的在前。旗面由 NavalWarLayer 用 LegionFlagDrawer 画：与陆战、战略地图同一面势力旗
     * （2026-12-25 主人「怎么不用势力旗帜」，原来是一块只有势力色的布）。
     */
    public shipFlags(): ShipFlag[] { const S = this.scale(); return this.flags.sort((a, b) => a.y - b.y).map((f) => ({ ...f, x: innerWidth / 2 + (f.x - this.cam.x) * S, y: innerHeight / 2 + ((f.y - this.cam.y) * YK - f.z * ZK) * S, h: f.h * S })); }
    /** 每米多少页面像素 */
    public scale(): number { return innerWidth / this.cam.span; }

    /** dt 场景秒；lag 推演落后画面多少秒，船按航速往前补这一截 */
    public frame(dt: number, lag: number): void {
        const sim = this.sim; this.t += dt; this.pace();
        const cw = Math.round(innerWidth * Math.min(2, devicePixelRatio || 1) * this.quality), ch = Math.round(innerHeight * Math.min(2, devicePixelRatio || 1) * this.quality);
        if (this.canvas.width !== cw || this.canvas.height !== ch) { this.canvas.width = cw; this.canvas.height = ch; }
        for (const f of sim.drainFx()) this.play(f);
        if (this.later.length) { const due = this.later.filter((q) => q.t <= this.t); if (due.length) { this.later = this.later.filter((q) => q.t > this.t); for (const q of due) q.f(); } }
        this.shoot(dt);
        const hulls: HullView[] = [this.shore], foams: FoamStamp[] = [], puffs: Puff[] = [], k = 1 - Math.exp(-dt / .11), t = this.t;
        this.flags = []; const wx = Math.cos(sim.windAng), wy = Math.sin(sim.windAng); this.gust(dt, wx, wy);
        for (const s of sim.ships) {
            if (s.state === 'fled') continue;
            const h = sim.hullOf(s), l = this.look(s); if (l.stow && !h.tie && !h.moor && !h.adrift) { l.stow = false; l.model = this.modelOf(h.legion, h.fleetRole, h.type); }
            const c = Math.cos(s.heading), n = Math.sin(s.heading), tx = s.x + (c * s.speed + h.vx) * lag, ty = s.y + (n * s.speed + h.vy) * lag;
            if (Math.hypot(tx - l.x, ty - l.y) > 60) { l.x = tx; l.y = ty; l.rot = s.heading; }
            l.x = lerp(l.x, tx, k); l.y = lerp(l.y, ty, k); l.rot += Math.atan2(Math.sin(s.heading - l.rot), Math.cos(s.heading - l.rot)) * k;
            const x = (l.x - CX) / M, y = (l.y - CY) / M, L = h.L / M, B = h.B / M, up = s.state === 'alive', sway = s.id * 1.7, men = h.raft && up ? 1 : up ? .12 + .88 * s.crew / s.maxCrew : Math.max(0, .5 - h.settle * 3), left = this.skiffs?.set.gone(s.id) ?? 0; if (left >= 1) l.still ??= h.phase + h.beat * lag; l.crew = lerp(l.crew, men * (1 - left), Math.min(1, dt * 2));
            const g = sim.gale, swell = t * 1.5 - (x * wx + y * wy) * .075, z = -h.settle * 1.75 + Math.sin(t * .8 + sway) * .10 + Math.sin(swell) * .75 * g, roll = h.roll + Math.sin(t * .95 + sway) * .022 + Math.sin(swell + 1.2) * .15 * g * Math.abs(Math.sin(l.rot - sim.windAng));
            if (l.side !== s.side && l.turn < 0) { l.turn = 0; l.dash = 0; }
            const rush = up && !s.routing && s.boardingWith === null && (sim.skillFrenzyTimer[s.side] > 0 || t < l.dash);
            const v = cl(Math.abs(s.speed) / 18.5 * (rush ? 1.35 : 1), 0, 1.25), fall = this.six(puffs, s, l, x, y, L, B, dt, rush), col = cloth(this.colors[l.side]);
            hulls.push({ model: l.model, x, y, z, rot: l.rot, roll, pitch: Math.sin(t * .7 + sway * 1.3) * .008 + Math.cos(swell) * .075 * g * Math.cos(l.rot - sim.windAng) + (up ? 0 : h.settle * .035 * Math.sign(h.holeX || 1)), phase: l.still ?? h.phase + h.beat * lag, crew: l.crew, brokeL: up ? h.brokeL : Math.max(h.brokeL, h.settle * .9), brokeR: up ? h.brokeR : Math.max(h.brokeR, h.settle * .9), char: h.char, hits: h.hits, color: col, seed: .02 + (s.id * .618) % .96, scale: 1, holeX: h.holeX, holeSide: h.holeSide, holeR: h.holeR });
            // 船尾的势力旗：草人大筏不挂旗，沉了就没有了
            if (!h.raft && (up || h.settle < .45)) {
                const fx = -L * .40;
                // 倒戈时，旗落到舷内再换旗号，不让平躺的旗面突然变色。
                const alpha = !up ? cl((.45 - h.settle) / .12) : s.defectInvulnT > 0 ? cl((1 - fall) * 3) : 1;
                this.flags.push({ x: x + Math.cos(l.rot) * fx, y: y + Math.sin(l.rot) * fx, z: z + 1.4, h: s.role === 'flag' ? FLAG_H.flag : FLAG_H.ship, lean: roll * Math.cos(l.rot) + Math.max(sim.flagFall(s), fall) * 1.35 + l.mist * .30 * Math.sin(t * 2.1 + sway * 3), alpha, side: l.side, phase: l.flag });
            }
            if (l.guard > .02) this.guard(hulls, l, x, y, z, roll, h.type, L, B, s.id);
            if (this.rig && up) this.dress(hulls, s, x, y, z, l.rot, L, B);
            if (up) foams.push({ x, y, rot: s.speed < -1 ? l.rot + Math.PI : l.rot, v: v * (s.boardingWith === null ? 1 : .3), len: L, wid: B, oar: h.reach / M, k: 1 }); else if (h.settle < .9) foams.push({ x, y, rot: 0, v: 0, len: B * (1.4 + Math.sin(t * 3 + sway) * .3), wid: 0, oar: -1, k: .35 * (1 - h.settle) });
            if (s.burnT > 0 || (!up && h.char > .3 && h.settle < .7)) { const f = h.type === 'torchboat' ? L * .55 : 0; this.burn(puffs, x + Math.cos(l.rot) * f, y + Math.sin(l.rot) * f, l.rot, f ? 12 : L, s.id, cl(s.burnT / 6, .4, 1), f ? 3 : 0); }
        }
        if (this.barModels) for (const seg of sim.barriers) {
            if (seg.sink >= .99) continue;
            const bx = (seg.x - CX) / M, by = (seg.y - CY) / M;
            hulls.push({ ...this.blank(), model: this.barModels[seg.kind], x: bx, y: by, z: -seg.sink * 3.8 + Math.sin(t * 1.1 + seg.id) * .06, rot: seg.side === 'defender' ? 0 : Math.PI, roll: seg.sink * .42 * (seg.id % 2 ? 1 : -1), char: seg.char, seed: .05 + (seg.id * .31) % .9 });
            if (seg.blaze > .08 && seg.sink < .65) this.burn(puffs, bx, by, Math.PI / 2, seg.len / M, 900 + seg.id, cl(seg.blaze, .4, 1));
        }
        if (this.skiffs) this.boats(hulls, foams, dt);
        this.campFires(puffs, dt);
        const tide = sim.tideNow() / M, tideDir = this.stage.tide?.dir ?? 0;
        for (const j of this.junk) { j.age += dt; j.v.x += j.vx * dt; j.v.y += j.vy * dt; const f = Math.exp(-dt * .5); j.vx = lerp(j.vx, Math.cos(sim.windAng) * .12 + tide * Math.cos(tideDir), 1 - f); j.vy = lerp(j.vy, Math.sin(sim.windAng) * .12 + tide * Math.sin(tideDir), 1 - f); j.v.rot += j.spin * dt; j.spin *= f; j.v.z = Math.sin(t * 1.3 + j.v.seed * 30) * .07 - Math.max(0, j.age - 70) * .05; j.v.roll = Math.sin(t * 1.1 + j.v.seed * 50) * .1; hulls.push(j.v); }
        while (this.junk.length && (this.junk[0].age > 90 || this.junk.length > 300)) this.junk.shift();
        for (const r of this.rings) { r.age += dt; foams.push({ x: r.x, y: r.y, rot: 0, v: 0, len: r.r * (.5 + r.age * .8), wid: 0, oar: -1, k: r.k * Math.max(0, 1 - r.age / 1.3) }); }
        this.rings = this.rings.filter((r) => r.age < 1.3);
        for (const q of this.sprays) { q.age += dt; const u = q.age / q.life; q.p.x += q.vx * dt; q.p.y += q.vy * dt; q.p.z = Math.max(0, q.p.z + q.vz * dt); q.vz -= q.g * dt; q.p.r += q.grow * dt; q.p.a = q.a * (1 - u) * Math.min(1, u * 8); puffs.push(q.p); }
        this.sprays = this.sprays.filter((q) => q.age < q.life);
        this.track(dt);
        const dawn = this.stage.dawn ?? 0; this.gl.gale = sim.gale; this.gl.night = Math.max(this.stage.night ? NIGHT : 0, NIGHT * cl((dawn - sim.time) / 16), this.stage.dusk === undefined ? 0 : NIGHT * .8 * cl((sim.time - this.stage.dusk) / 40), .16 * sim.gale);
        this.gl.windAng = sim.windAng; this.gl.cam.x = this.cam.x; this.gl.cam.y = this.cam.y; this.gl.cam.scale = cw / this.cam.span;
        this.gl.draw(hulls, foams, puffs, t, dt); this.tris = this.gl.triangles;
    }
    /** 走舸：系着的画一根绳子到大船船尾，划着的桨动起来、带出水花 */
    private boats(hulls: HullView[], foams: FoamStamp[], dt: number): void {
        const { set, model } = this.skiffs!, at = (id: number) => this.looks[id] ?? this.look(this.sim.ships[id]); set.step(dt, at);
        for (const k of set.all) {
            const s = this.sim.ships[k.from], z = Math.sin(this.t * 1.1 + k.from * 2.3) * .09;
            hulls.push({ ...this.blank(), model, x: k.x, y: k.y, z, rot: k.rot, roll: Math.sin(this.t * 1.3 + k.from) * .035, phase: k.phase, crew: .15 + .85 * k.over, seed: .02 + (k.from * .43) % .96, color: cloth(this.colors[s.side]) });
            foams.push({ x: k.x, y: k.y, rot: k.rot, v: cl(k.v / 5), len: SKIFF.L, wid: SKIFF.B, oar: k.host < 0 ? SKIFF.oar : 0, k: .9 });
            if (k.host >= 0 && this.rig) { const [ax, ay] = set.stern(k.host, at), bx = k.x + Math.cos(k.rot) * SKIFF.L * .47, by = k.y + Math.sin(k.rot) * SKIFF.L * .47; hulls.push({ ...this.blank(), model: this.rig.rope, x: ax, y: ay, z: 1.7, rot: Math.atan2(by - ay, bx - ax), scale: Math.hypot(bx - ax, by - ay) }); }
        }
    }
    private campHeat = 0;
    /** 火延岸上营落：守方的船烧到登记的那几成，岸营一片接一片着起来 */
    private campFires(out: Puff[], dt: number): void {
        const need = this.stage.campFire; if (need === undefined) return; let n = 0, lit = 0;
        for (const s of this.sim.ships) if (s.side === 'defender') { n++; if (this.sim.hullOf(s).char > .25) lit++; }
        if (lit / Math.max(1, n) >= need) this.campHeat = Math.min(1, this.campHeat + dt / 26); if (this.campHeat <= 0) return;
        const flip = this.stage.from ? -1 : 1;
        this.stage.camps.forEach(([x, y, w, d], i) => { if (x * flip > 40) return; for (let j = 0; j < 5; j++) { const k = cl((this.campHeat - i * .12 - j * .13) / .25); if (k <= 0) continue; const a = x + ((j * 2 % 5) - 2) * w * .2, b = y + ((j * 3 % 5) - 2) * d * .16; this.burn(out, a, b, 0, 15, 700 + i * 9 + j, k, Math.max(0, this.stage.height(a, b)) + 1.5); } });
    }
    /** 大风：浪头翻白、贴着水面的飞沫一阵阵扫过去，浪打在船身上溅起来 */
    private gust(dt: number, wx: number, wy: number): void {
        const g = this.sim.gale; if (g < .08) return; const w = this.cam.span, h = innerHeight / innerWidth * w / YK, any = () => [this.cam.x + (this.rnd() - .5) * w * 1.1, this.cam.y + (this.rnd() - .5) * h * 1.1] as const;
        for (let n = dt * 46 * g; n > 0; n--) if (n >= 1 || this.rnd() < n) { const [x, y] = any(); this.rings.push({ x, y, r: 3 + this.rnd() * 4.5, age: 0, k: .5 * g }); }
        for (let n = dt * 30 * g; n > 0; n--) if (n >= 1 || this.rnd() < n) { const [x, y] = any(), v = 26 + this.rnd() * 14; this.sprays.push({ p: { x, y, z: 1 + this.rnd() * 5, r: 5 + this.rnd() * 6, rgb: [214, 224, 228], a: 0, seed: this.rnd() * 50, churn: .8 }, vx: wx * v, vy: wy * v, vz: 0, age: 0, life: 1.3 + this.rnd() * .8, a: .17 * g, grow: 6, g: 0 }); }
        for (const s of this.sim.ships) if (s.state === 'alive' && this.rnd() < dt * .8 * g) {
            const q = this.sim.hullOf(s), x = (s.x - CX) / M, y = (s.y - CY) / M, L = q.L / M, B = q.B / M, c = Math.cos(s.heading), n = Math.sin(s.heading), sd = wx * -n + wy * c > 0 ? -1 : 1, u = (this.rnd() - .5) * L * .8;
            for (let i = 0; i < 7; i++) { const f = u + (this.rnd() - .5) * 6; this.spray(x + c * f - n * sd * B * .5, y + n * f + c * sd * B * .5, .8, Math.atan2(wy, wx) + (this.rnd() - .5) * .9, 4 + this.rnd() * 5, 4.5 + this.rnd() * 4.5, 1.1 + this.rnd() * 1.1, [224, 234, 238], .62 * g, 1 + this.rnd() * .5); }
        }
    }

    // ───────────── 六计 ─────────────
    /** 每条船这一帧的六计样子：船头激浪、薄雾、盾牌升降、换旗；返回旗倒下几成 */
    private six(out: Puff[], s: NavalShip, l: Look, x: number, y: number, L: number, B: number, dt: number, rush: boolean): number {
        const sim = this.sim, up = s.state === 'alive', to = (now: number, on: boolean, a: number, b: number) => cl(now + (on ? dt / a : -dt / b)), c = Math.cos(l.rot), n = Math.sin(l.rot);
        l.guard = to(l.guard, up && !s.routing && sim.skillShieldTimer[s.side] > .8, .9, .8); l.mist = to(l.mist, up && !s.routing && sim.skillPanicTimer[s.side] > .6, 1.6, 2.4);
        if (rush && s.speed > 6) {
            // 攻战计随航速在船首劈开两道浪，水珠往两舷后方回落。
            const force = cl(s.speed / 18.5, .4, 1.2);
            if (this.rnd() < dt * (9 + force * 6)) for (const sd of [-1, 1]) {
                this.spray(x + c * L * .46 - n * sd * B * .22, y + n * L * .46 + c * sd * B * .22, .5,
                    l.rot + sd * (1.65 + this.rnd() * .55), (3 + this.rnd() * 3.4) * force, (3.4 + this.rnd() * 3.4) * force,
                    .85 + this.rnd() * .95, [228, 238, 242], .78, .85 + this.rnd() * .45);
            }
            // 伏兵船冲出时，薄雾向两侧分开，船首先露出，船尾最后露出。
            const age = this.t - (l.dash - AMBUSH_SEC);
            if (age < 3) for (let i = 0; i < 6; i++) {
                const u = i / 5, across = (i % 2 ? 1 : -1) * (B * .24 + age * 3.4);
                const along = L * (.34 - u * .76) - age * 4;
                out.push({ x: x + c * along - n * across, y: y + n * along + c * across, z: 1.2 + age * .6,
                    r: 5 + u * 3 + age, rgb: [210, 222, 226], a: .62 * cl(1 - age / (1.4 + u * 1.6)), seed: s.id * 7 + i * 2.1, churn: .18 });
            }
        }
        if (l.mist > .01) for (let i = 0; i < 7; i++) { const f = (i - 3) * L * .19, u = this.t * .22 + i * 1.7 + s.id * .7, w = Math.sin(u) * 3 + (i % 2 ? 3.5 : -2.5); out.push({ x: x + c * f - n * w, y: y + n * f + c * w + 1, z: 1.5 + (i % 3) * 1.3, r: 11 + (i * 37 % 5) * 1.3, rgb: [206, 212, 210], a: .50 * l.mist, seed: s.id * 2.7 + i * 5.3, churn: .10 }); }
        // 倒戈：旧旗放倒，换上新旗再竖起来
        if (l.turn < 0) return 0;
        l.turn += dt * (s.defectInvulnT > 0 ? 1.4 : 1);
        if (l.turn > 1.4) l.side = s.side;
        const k = l.turn < 1.4 ? cl(l.turn / 1.1) : 1 - cl((l.turn - 1.8) / 1.3);
        if (l.turn > 3.2) l.turn = -1;
        return k * k * (3 - 2 * k);
    }
    /** 两舷竖起一溜盾牌 */
    private guard(out: HullView[], l: Look, x: number, y: number, z: number, roll: number, type: string, L: number, B: number, id: number): void {
        const c = Math.cos(l.rot), n = Math.sin(l.rot), H = specOf(type).H, k = Math.max(3, Math.round(L * .72 / 3.7)), g = l.guard * l.guard * (3 - 2 * l.guard);
        for (let i = 0; i < k; i++) for (const sd of [-1, 1]) { const u = (i + .5) / k * 2 - 1, f = u * L * .37, w = sd * B * .47 * Math.sqrt(1 - u * u * .42); out.push({ ...this.blank(), model: this.guardModel, x: x + c * f - n * w, y: y + n * f + c * w, z: z + H + .1 - (1 - g) * 2.2 + w * roll, rot: l.rot + sd * (Math.PI / 2 - u * .30), roll: 0, seed: .02 + (id * .37 + i * .13) % .96 }); }
    }
    /** 连船的外圈立楼棚、船与船之间牵大索；蒙布帐靠上来的船，撤帐之前船尾战楼罩着布 */
    private dress(out: HullView[], s: NavalShip, x: number, y: number, z: number, rot: number, L: number, B: number): void {
        const h = this.sim.hullOf(s), rig = this.rig!, c = Math.cos(rot), n = Math.sin(rot), put = (model: number, f: number, l: number, up: number, r: number, scale: number) => out.push({ ...this.blank(), model, x: x + c * f - n * l, y: y + n * f + c * l, z: z + up, rot: rot + r, seed: .02 + (s.id * .37 + f * .013 + l * .07 + 9) % .96, scale, color: cloth(this.colors[s.side]) });
        if (!h.tie) { if (this.sim.time < (this.stage[s.side].screen ?? 0)) put(rig.cloth, -L * .33, 0, 1.6, 0, Math.min(1.25, B / 6.6)); return; }
        const open = this.openAt[s.id];
        if (this.stage.sheds && L >= 24 && B >= 6) {
            if (!open[0]) put(rig.wall, L * .40, 0, 1.2, 0, 1); if (!open[1]) put(rig.wall, -L * .42, 0, 1.4, Math.PI, 1);
            for (const [i, sd] of [[2, -1], [3, 1]] as const) if (!open[i]) for (let k = -1; k <= 1; k++) put(rig.wall, k * L * .27, sd * B * .40, 1.3, sd * Math.PI / 2, L * .27 / 10.9);
        }
        for (const id of h.links) {
            const o = this.sim.ships[id], q = this.sim.hullOf(o), m = this.looks[id]; if (id < s.id || o.state !== 'alive' || !q.tie || !m) continue;
            const ox = (m.x - CX) / M, oy = (m.y - CY) / M, f = (ox - x) * c + (oy - y) * n, l = -(ox - x) * n + (oy - y) * c, far = Math.abs(f) > (L + q.L / M) * .3, sg = far ? Math.sign(f) : Math.sign(l);
            for (const e of far ? [0] : [-L * .26, L * .22]) {
                const ax = far ? sg * L * .40 : e, ay = far ? e : sg * B * .30, bx = far ? f - sg * q.L / M * .40 : f + e, by = far ? l + e : l - sg * q.B / M * .30, d = Math.hypot(bx - ax, by - ay);
                put(rig.rope, ax, ay, 2.9, Math.atan2(by - ay, bx - ax), d);
            }
        }
    }
    public destroy(): void { this.gl.destroy(); }

    // ───────────── 动静 ─────────────
    private play(f: FleetFx): void {
        const at = (x: number, y: number): [number, number] => [(x - CX) / M, (y - CY) / M];
        if (f.k === 'volley') {
            this.volley(f, ...at(f.ax, f.ay), ...at(f.bx, f.by)); return;
        }
        if (f.k === 'gun') { this.gun(f, ...at(f.ax, f.ay), ...at(f.bx, f.by)); return; }
        if (f.k === 'flame') { this.flame(f); return; }
        if (f.k === 'pole') { this.smash(f, ...at(f.x, f.y)); return; }
        if (f.k === 'six') {
            const [x, y] = at(f.x, f.y); this.focus = { x, y, until: this.t + 5.5 };
            if (f.six === 'dizhan') for (const id of f.ids) { this.look(this.sim.ships[id]).dash = this.t + AMBUSH_SEC; }
            return;
        }
        if (f.k === 'cut') { const s = this.sim.ships[f.id], [x, y] = at(s.x, s.y); for (let i = 0; i < 3; i++) this.drop(1, x, y, 5); return; }
        if (f.k === 'sink') { const s = this.sim.ships[f.id], h = this.sim.hullOf(s), [x, y] = at(s.x, s.y); if (f.boom) this.blast(x, y, h.L / M); for (let i = 0; i < 9; i++) { const u = (this.rnd() - .5) * h.L / M * .8, w = (this.rnd() < .5 ? -1 : 1) * (h.B / M * .7 + this.rnd() * 5); this.drop(i % 3 ? 4 : this.rnd() * 4 | 0, x + Math.cos(s.heading) * u - Math.sin(s.heading) * w, y + Math.sin(s.heading) * u + Math.cos(s.heading) * w, 1); } return; }
        const [x, y] = at(f.x, f.y);
        if (f.k === 'ram') {
            this.hits.push({ x, y, t: this.t }); this.rings.push({ x, y, r: 5 + f.p * 3, age: 0, k: 1 });
            for (let i = 0; i < 14; i++) { const a = this.rnd() * TAU, v = 2 + this.rnd() * 5 * f.p; this.spray(x, y, .6, a, v, 4 + this.rnd() * 6 * f.p, .7 + this.rnd() * .8, [206, 222, 228], .6, 1.1 + this.rnd() * .5); }
            for (let i = 0; i < 4; i++) this.spray(x, y, 2, this.rnd() * TAU, 1.5, 1.6, 1.6 + this.rnd(), [150, 136, 116], .30, 1.8);
            this.chips(x, y, 1.6, 16, 1.1); for (let i = 0; i < 6; i++) this.drop(i % 2 ? 0 : 2, x, y, 5); for (let i = 0; i < 4; i++) this.drop(1, x, y, 4); if (this.rnd() < .7) this.drop(4, x, y, 4);
        } else if (f.k === 'oars') {
            this.hits.push({ x, y, t: this.t }); for (let i = 0; i < Math.min(9, f.n * .6); i++) this.drop(1, x + Math.cos(f.ang) * (this.rnd() - .5) * 16, y + Math.sin(f.ang) * (this.rnd() - .5) * 16, 2.5);
            for (let i = 0; i < 6; i++) this.spray(x + Math.cos(f.ang) * (this.rnd() - .5) * 14, y + Math.sin(f.ang) * (this.rnd() - .5) * 14, .4, this.rnd() * TAU, 1.5, 3 + this.rnd() * 3, .5 + this.rnd() * .5, [206, 222, 228], .45, .8);
        } else if (f.k === 'clash') { if (this.sim.gale > .3) { this.hits.push({ x, y, t: this.t }); for (let i = 0; i < 3; i++) this.drop(i ? 2 : 0, x, y, 5); } for (let i = 0; i < 3; i++) this.drop(1, x, y, 3); for (let i = 0; i < 4; i++) this.spray(x, y, .4, this.rnd() * TAU, 1.5, 3, .7, [206, 222, 228], .4, .8); }
        else this.hits.push({ x, y, t: this.t });
    }
    /** 硝烟：先喷出去，再顺风散开 */
    private smoke(x: number, y: number, z: number, a: number, v: number, r: number, al: number, life: number, rgb: RGB = POWDER): void { const w = this.sim.windAng; this.sprays.push({ p: { x, y, z, r, rgb, a: 0, seed: this.rnd() * 50, churn: .35 }, vx: Math.cos(a) * v + Math.cos(w) * 1.6, vy: Math.sin(a) * v + Math.sin(w) * 1.6, vz: .5, age: 0, life, a: al, grow: r * .5 + 4 / (life + 2), g: .1 }); }
    /** 炮口、枪口的一团火光：一闪就没 */
    private flash(x: number, y: number, z: number, r: number, life: number, rgb: RGB = [255, 176, 84], vx = 0, vy = 0): void { this.sprays.push({ p: { x, y, z, r, rgb, a: 0, seed: 0, glow: true }, vx, vy, vz: 0, age: life * .1, life, a: 1, grow: r * 1.2 / life, g: 0 }); }
    /** 木屑：从打中的地方往四面飞 */
    private chips(x: number, y: number, z: number, n: number, k: number): void { for (let i = 0; i < n; i++) { const a = this.rnd() * TAU, d = (1.5 + this.rnd() * 5) * k; this.gl.shoot({ a: [x, y, z], b: [x + Math.cos(a) * d, y + Math.sin(a) * d, 0], t0: this.t + this.rnd() * .08, dur: .5 + this.rnd() * .5, arc: (1 + this.rnd() * 2.6) * k, kind: DART_KIND.chip, len: .6 + this.rnd() * .9, wid: .24 }); } }
    /** 砸进水里：一根水柱，落下来再荡开一圈。k 多大：标枪 .3、铁弹 1、石弹 1.6 */
    private splash(x: number, y: number, k: number): void {
        const v = Math.sqrt(k); for (let i = 0; i < 3 + k * 4; i++) this.spray(x, y, .3, this.rnd() * TAU, (.2 + this.rnd() * .9) * v, (4.5 + this.rnd() * 6) * v, (.55 + this.rnd() * .6) * v, WATER, .85, (.8 + this.rnd() * .5) * v);
        if (k > .5) this.rings.push({ x, y, r: 3 * v, age: 0, k: .8 });
    }
    /** 放出去一轮：弓箭、火枪、标枪、石块沿船舷一排；重弩、投石从架着的地方单发；落下来各有各的动静 */
    private volley(f: Extract<FleetFx, { k: 'volley' }>, ax: number, ay: number, bx: number, by: number): void {
        const a = f.from >= 0 ? this.sim.ships[f.from] : null, b = this.sim.ships[f.to], h = a && this.sim.hullOf(a), q = this.sim.hullOf(b), far = Math.hypot(bx - ax, by - ay), to = Math.atan2(by - ay, bx - ax), c = Math.cos(to), n = Math.sin(to), t = this.t, [kind, len, wid] = SHAFT[f.arm];
        const ah = a ? a.heading : to + Math.PI / 2, bc = Math.cos(b.heading), bn = Math.sin(b.heading), lb = q.L / M, deck = specOf(q.type).H, heavy = f.arm === 'bolt' || f.arm === 'stone', close = f.arm === 'javelin' || f.arm === 'rock' || f.arm === 'pot';
        const la = heavy ? 0 : close ? Math.min(12, h ? h.L / M * .4 : 8) : a ? h!.L / M * .6 : 12, z = f.z ?? (h ? specOf(h.type).H + 1.6 : 5.2);
        for (let i = 0; i < f.n; i++) {
            // 分得清中没中的，落点跟着推演走：中了落在甲板上，没中落在船边水里
            const known = f.hits !== undefined, hit = known ? i < f.hits! : this.rnd() < .7, u = (this.rnd() - .5) * la, v = (this.rnd() - .5) * lb * (close ? .35 : .75), w = hit ? (this.rnd() - .5) * q.B / M * .8 : (this.rnd() < .5 ? -1 : 1) * (q.B / M * .5 + 1.5 + this.rnd() * (heavy ? 8 : 4));
            const gx = ax + Math.cos(ah) * u, gy = ay + Math.sin(ah) * u, hx = bx + bc * v - bn * w, hy = by + bn * v + bc * w, wait = heavy ? 0 : this.rnd() * (f.arm === 'ball' ? .35 : .5), dur = f.dur * (heavy ? 1 : .92 + this.rnd() * .2);
            const arc = f.arm === 'ball' ? .2 : f.arm === 'bolt' ? far * .035 : f.arm === 'stone' ? far * .26 + 4 : close ? far * .10 + 1.4 : far * (.10 + this.rnd() * .07) + 1;
            this.gl.shoot({ a: [gx, gy, z], b: [hx, hy, hit ? deck : 0], t0: t + wait, dur, arc, kind, len, wid });
            if (f.arm === 'arrow' || f.arm === 'fire') continue;
            if (f.arm === 'ball') {   // 火绳枪：枪口一点火，一小团白烟
                if (i % 2 === 0) this.later.push({ t: t + wait, f: () => { this.flash(gx + c * 1.2, gy + n * 1.2, z, .8, .11); this.smoke(gx + c * 2, gy + n * 2, z, to, 2.4 + this.rnd(), .8, .62, 1.5 + this.rnd() * .8); } });
                continue;
            }
            this.later.push({ t: t + wait + dur, f: () => {
                if (f.arm === 'pot') {
                    if (!hit) { this.splash(hx, hy, .4); return; }
                    this.flash(hx, hy, deck + .4, 1.5, .3, [255, 150, 60]); for (let k = 0; k < 2; k++) this.sprays.push({ p: { x: hx + (this.rnd() - .5) * 2, y: hy + (this.rnd() - .5) * 2, z: deck, r: 1 + this.rnd() * .6, rgb: [0, 0, 0], a: 0, seed: this.rnd() * 50, flame: true, h: 3 + this.rnd() * 2, lean: 0 }, vx: 0, vy: 0, vz: 0, age: 0, life: 1.1 + this.rnd() * .7, a: .9, grow: 0, g: 0 });
                    this.spray(hx, hy, deck + 1, this.rnd() * TAU, .6, 1.4, 1.3, [96, 90, 86], .5, 1.8); return;
                }
                if (!hit) { this.splash(hx, hy, f.arm === 'stone' ? 1.7 : f.arm === 'bolt' ? .6 : .22); return; }
                if (f.arm === 'stone') { this.chips(hx, hy, deck, 14, 1.15); for (let k = 0; k < 3; k++) this.spray(hx, hy, deck, this.rnd() * TAU, 1.5 + this.rnd() * 2, 2 + this.rnd() * 2, .9 + this.rnd() * .5, CHIP, .6, .8 + this.rnd() * .4); this.drop(this.rnd() < .5 ? 0 : 2, hx, hy, 4); if (this.rnd() < .5) this.drop(4, hx, hy, 4); }
                else if (f.arm === 'bolt') { this.chips(hx, hy, deck, 5, .7); if (this.rnd() < .3) this.drop(4, hx, hy, 4); }
                else if (this.rnd() < .05) this.drop(4, hx, hy, 3.5);
            } });
        }
        // 一排枪放完，船舷外头罩上一层烟
        if (f.arm === 'ball') { const m = a ? (h!.B / M) * .5 + 2 : 2; this.smoke(ax + c * m, ay + n * m, z, to, 1.6, 2.6, .34, 4 + this.rnd() * 2); }
        if (f.arm === 'stone' && f.from < 0) this.smoke(ax, ay, 1.5, to, .4, 2, .2, 1.6);
    }
    /** 希腊火、猛火油：船首铜管喷出一道火，烧到对面，水面上也着着火 */
    private flame(f: Extract<FleetFx, { k: 'flame' }>): void {
        const s = this.sim.ships[f.from], t = this.sim.ships[f.to], L = this.sim.halfLen(s) / M, H = specOf(this.sim.hullOf(s).type).H + .8;
        for (let i = 0; i < 40; i++) this.later.push({ t: this.t + i / 40 * f.dur, f: () => {
            const a = this.look(s), b = this.look(t), x = (a.x - CX) / M + Math.cos(a.rot) * L * .95, y = (a.y - CY) / M + Math.sin(a.rot) * L * .95, tx = (b.x - CX) / M, ty = (b.y - CY) / M, d = Math.max(4, Math.min(20, Math.hypot(tx - x, ty - y) - this.sim.hullOf(t).B / M * .3)), g = Math.atan2(ty - y, tx - x) + (this.rnd() - .5) * .16, v = d / .55;
            this.sprays.push({ p: { x, y, z: H, r: .7, rgb: [255, 196, 92], a: 0, seed: this.rnd() * 50, ...(i % 3 ? { flame: true, h: 2.2 + this.rnd() * 1.6, lean: Math.cos(g) * .5 } : { glow: true }) }, vx: Math.cos(g) * v, vy: Math.sin(g) * v, vz: 1.6 + this.rnd(), age: .04, life: .62, a: .95, grow: 3.6, g: 7 });
            if (i % 3 === 0) this.smoke(x + Math.cos(g) * d * .6, y + Math.sin(g) * d * .6, H + 1.5, g, 3, 1.8, .4, 2.6, [70, 62, 58]);
            if (i % 4 === 2) { const u = d * (.6 + this.rnd() * .45), e = (this.rnd() - .5) * 5; this.sprays.push({ p: { x: x + Math.cos(g) * u - Math.sin(g) * e, y: y + Math.sin(g) * u + Math.cos(g) * e, z: .1, r: 1.1 + this.rnd() * .7, rgb: [0, 0, 0], a: 0, seed: this.rnd() * 50, flame: true, h: 3 + this.rnd() * 2.4, lean: Math.cos(this.sim.windAng) * .5 }, vx: 0, vy: 0, vz: 0, age: 0, life: 2.4 + this.rnd() * 1.6, a: .95, grow: 0, g: 0 }); }
        } });
    }
    /** 拍竿：杆头大石从高处砸下来，船板碎裂、人掉进水里 */
    private smash(f: Extract<FleetFx, { k: 'pole' }>, x: number, y: number): void {
        const s = this.sim.ships[f.from], sx = (s.x - CX) / M, sy = (s.y - CY) / M, d = Math.hypot(x - sx, y - sy) || 1, ux = (x - sx) / d, uy = (y - sy) / d, deck = specOf(this.sim.hullOf(this.sim.ships[f.to]).type).H;
        this.gl.shoot({ a: [x - ux * 3, y - uy * 3, 14], b: [x + ux * 1.5, y + uy * 1.5, deck], t0: this.t + .1, dur: .45, arc: 1.2, kind: DART_KIND.stone, len: 0, wid: 1.9 });
        this.later.push({ t: this.t + .55, f: () => { this.hits.push({ x, y, t: this.t }); this.chips(x, y, deck, 26, 1.4); this.splash(x + ux * 3, y + uy * 3, 1.4); this.rings.push({ x, y, r: 6, age: 0, k: 1 }); for (let i = 0; i < 4; i++) this.spray(x, y, deck, this.rnd() * TAU, 2, 2.5, 1.2, CHIP, .6, 1.1); for (let i = 0; i < 4; i++) this.drop([0, 2, 4, 1][i], x, y, 5); } });
    }
    /** 火药舱炸了：一团火光冲上去，碎木、黑烟、水柱 */
    private blast(x: number, y: number, L: number): void {
        this.hits.push({ x, y, t: this.t }); this.flash(x, y, 4, L * .55, .55, [255, 150, 60]); this.flash(x, y, 7, L * .3, .9, [255, 196, 110]);
        for (let i = 0; i < 9; i++) { const a = this.rnd() * TAU, r = this.rnd() * L * .3; this.sprays.push({ p: { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, z: 3 + this.rnd() * 4, r: 3 + this.rnd() * 2, rgb: [66, 60, 56], a: 0, seed: this.rnd() * 50, churn: .5 }, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, vz: 5 + this.rnd() * 5, age: 0, life: 4 + this.rnd() * 3, a: .8, grow: 2.4, g: 1.4 }); }
        this.chips(x, y, 4, 46, 3); for (let i = 0; i < 5; i++) { const a = this.rnd() * TAU; this.splash(x + Math.cos(a) * L * .5, y + Math.sin(a) * L * .4, 1.2); } for (let i = 0; i < 9; i++) this.drop(i % 5, x, y, L * .4);
    }
    /** 放炮：从船头到船尾一门接一门吐火，白烟成片往外滚、顺风漂；铁弹中了木屑横飞，没中溅起水柱 */
    private gun(f: Extract<FleetFx, { k: 'gun' }>, ax: number, ay: number, bx: number, by: number): void {
        const s = f.from >= 0 ? this.sim.ships[f.from] : null, h = s && this.sim.hullOf(s), t = this.sim.ships[f.to], q = this.sim.hullOf(t), L = h ? h.L / M : 14, B = h ? h.B / M : 2, tl = q.L / M, tb = q.B / M, c = Math.cos(f.ang), n = Math.sin(f.ang), z = s ? specOf(h!.type).H * .55 + .8 : 6, deck = specOf(q.type).H;
        if (this.sim.phase !== 'approach') this.hits.push({ x: bx, y: by, t: this.t });
        // 一舷的炮排成一条线，从船头挨个放到船尾；中了的混在里头，不是前几门全中
        const step = Math.min(.11, 1.7 / f.n), fore = this.rnd() < .8 ? 1 : -1, lucky = Array.from({ length: f.n }, (_, i) => i).sort(() => this.rnd() - .5).slice(0, f.hits), bank = f.n > 9 ? 3 : 2, big = f.bow || !s ? 1.35 : 1;
        for (let i = 0; i < f.n; i++) {
            const hit = lucky.includes(i), wait = i * step + this.rnd() * .05, u = f.bow ? 0 : fore * (.5 - (i + .5) / f.n) * L * .66, w = f.bow ? (i - (f.n - 1) / 2) * .8 : 0, out = f.bow ? 0 : B * .5 + .8, sg = s ? 1 : 0, gx = ax + c * out + (sg ? Math.cos(s!.heading) : -n) * u - n * w, gy = ay + n * out + (sg ? Math.sin(s!.heading) : c) * u + c * w;
            const along = (this.rnd() - .5) * tl * .7, off = hit ? (this.rnd() - .5) * tb * .5 : (this.rnd() < .5 ? -1 : 1) * (tb * .5 + 2 + this.rnd() * 9), hx = bx + Math.cos(t.heading) * along - Math.sin(t.heading) * off, hy = by + Math.sin(t.heading) * along + Math.cos(t.heading) * off;
            this.later.push({ t: this.t + wait, f: () => {
                for (const [e, r] of [[1, 1.5], [2.9, 1.15], [4.6, .75]] as const) this.flash(gx + c * e * big, gy + n * e * big, z, r * big, .17, e < 2 ? [255, 206, 120] : [255, 150, 58], c * 5, n * 5);
                this.smoke(gx + c * 2.4, gy + n * 2.4, z, f.ang + (this.rnd() - .5) * .3, 8 + this.rnd() * 5, 1.7 * big, .9, 1.5 + this.rnd() * .6);
                if (i % bank === 0) this.smoke(gx + c * 5.5, gy + n * 5.5, z + .4, f.ang + (this.rnd() - .5) * .7, 2.4 + this.rnd() * 1.6, 3.4 * big, .62, 7 + this.rnd() * 4);
                this.gl.shoot({ a: [gx, gy, z], b: [hx, hy, hit ? deck * .6 : 0], t0: this.t, dur: f.dur, arc: 1.2, kind: DART_KIND.iron, len: 3.6, wid: .62 });
            } });
            this.later.push({ t: this.t + wait + f.dur, f: () => {
                if (!hit) { this.splash(hx, hy, 1.05); return; }
                this.chips(hx, hy, deck * .8, 9, 1); for (let k = 0; k < 2; k++) this.spray(hx, hy, deck * .8, this.rnd() * TAU, 2 + this.rnd() * 2, 2 + this.rnd() * 2, .9 + this.rnd() * .5, CHIP, .7, .7 + this.rnd() * .4);
                if (this.rnd() < .4) this.drop(this.rnd() < .5 ? 0 : 2, hx, hy, 4); if (this.rnd() < .16) this.drop(4, hx, hy, 4);
            } });
        }
    }
    private drop(kind: number, x: number, y: number, r: number): void { const a = this.rnd() * TAU, d = this.rnd() * r, v = this.rnd() * r * .35; this.junk.push({ v: { ...this.blank(), model: this.junkModels[kind], x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, rot: this.rnd() * TAU, seed: .02 + this.rnd() * .96, scale: 1.35 }, vx: Math.cos(a) * v, vy: Math.sin(a) * v, spin: (this.rnd() - .5) * 1.6, age: 0 }); }
    private spray(x: number, y: number, z: number, a: number, v: number, vz: number, r: number, rgb: RGB, al: number, life: number): void { this.sprays.push({ p: { x, y, z, r, rgb, a: 0, seed: this.rnd() * 50 }, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz, age: 0, life, a: al, grow: 1.6, g: vz > 2.5 ? 9 : .6 }); }
    private burn(out: Puff[], x: number, y: number, rot: number, L: number, id: number, k: number, z0 = 0): void {
        const c = Math.cos(rot), s = Math.sin(rot), t = this.t, wx = Math.cos(this.sim.windAng), wy = Math.sin(this.sim.windAng);
        for (let i = 0; i < 3; i++) { const u = (i - 1) * L * .20 + Math.sin(id * 3 + i) * 2; out.push({ x: x + c * u, y: y + s * u, z: z0 + 1.6, r: 2.2 + k, rgb: [0, 0, 0], a: k, seed: id * 7.3 + i * 3.1, flame: true, h: (5 + 2.6 * Math.sin(id + i * 2)) * k + 2, lean: wx * .5 }); }
        for (let i = 0; i < 11; i++) { const u = ((t * .13 + i / 11 + id * .37) % 1), q = u * (26 + 16 * k); out.push({ x: x + wx * q * .7 + Math.sin(i * 5 + id) * 2, y: y + wy * q * .7, z: z0 + 4 + u * 24, r: 2.4 + u * (7 + 3 * k), rgb: [58, 54, 52], a: .55 * k * Math.sin(Math.PI * Math.min(1, u * 1.15 + .06)), seed: id * 3.3 + i * 1.9, churn: .3 }); }
    }

    // ───────────── 运镜 ─────────────
    /** 放计时去看的地方 */
    private focus = { x: 0, y: 0, until: -1 };
    private wanted = { x: 0, y: 0, span: 700, at: -99 };
    /**
     * 开局整条水道；撞上以后慢慢推近，框住打得最凶的一片；溃散后拉回来看追击。
     * 平时不动：要看的地方出了画面中间一大块才慢慢跟过去。
     */
    private shoot(dt: number): void {
        const w = this.wanted, t = this.t; this.hits = this.hits.filter((h) => t - h.t < 9);
        if (t - w.at > .5) {
            w.at = t; const sim = this.sim;
            if (t < this.focus.until) { w.x = this.focus.x; w.y = this.focus.y; w.span = Math.min(this.cam.ts, 460); }
            else if (sim.phase === 'approach' || (sim.phase === 'exchange' && !this.hits.length)) { w.x = 0; w.y = 0; w.span = 700; }
            else {
                let x = 0, y = 0, n = 0; for (const h of this.hits) { const k = 1.4 - (t - h.t) / 9; x += h.x * k; y += h.y * k; n += k; }
                for (const s of sim.ships) if (s.state === 'alive' && (s.boardingWith !== null || sim.hullOf(s).recoil > 0 || sim.hullOf(s).stun > 0)) { x += (s.x - CX) / M * .5; y += (s.y - CY) / M * .5; n += .5; }
                if (n > 0) { x /= n; y /= n; w.x = x; w.y = y; }
                w.span = Math.max(sim.phase === 'rout' ? 560 : 400, this.stage.wide ?? 0);
            }
        }
        void dt;
    }
    private track(dt: number): void {
        const c = this.cam, w = this.wanted, hy = innerHeight / innerWidth * c.span / YK;
        // 死区：要看的点偏出中间四成才挪
        if (Math.abs(w.x - c.tx) > c.span * .10 || Math.abs(w.y - c.ty) > hy * .11 || w.span > c.ts + 1) { c.tx = w.x; c.ty = w.y; }
        if (Math.abs(w.span - c.ts) > 1) { c.ts = w.span; c.tx = w.x; c.ty = w.y; }
        const spring = (p: number, v: number, to: number, T: number): [number, number] => { const o = 2 / T, a = o * dt, e = 1 / (1 + a + .48 * a * a + .235 * a * a * a), d = p - to, m = (v + o * d) * dt; return [to + (d + m) * e, (v - o * m) * e]; };
        [c.span, c.vs] = spring(c.span, c.vs, c.ts, 7); [c.x, c.vx] = spring(c.x, c.vx, cl(c.tx, -(390 - c.span * .42), 390 - c.span * .42), 6);
        const lim = Math.max(0, (this.stage.rim ?? 300) - innerHeight / innerWidth * c.span / YK * .5); [c.y, c.vy] = spring(c.y, c.vy, cl(c.ty, -lim, lim), 6);
    }

    // ───────────── 流畅度 ─────────────
    /** 显卡跟不上就降一档清晰度，不让它掉帧；稳住了也不来回调 */
    private pace(): void {
        const now = performance.now(), ms = now - this.last; this.last = now; if (ms <= 0 || ms > 400) return; this.warm++;
        this.frames.push(ms); if (this.gl.gpuMs) this.gpu.push(this.gl.gpuMs); if (this.warm < 60) return;
        this.slow = this.slow * .97 + (ms > 20 ? .03 : 0);
        if (this.slow > .5 && this.quality > .5 && this.warm > 90 && (!this.gl.gpuMs || this.gl.gpuMs > 11)) { this.quality = Math.max(.5, this.quality * .85); this.slow = 0; this.warm = 0; }
    }
    /** 这一场的帧时间汇总 */
    public report(): Record<string, unknown> {
        const f = this.frames.slice(30).sort((a, b) => a - b), g = this.gpu.slice(30).sort((a, b) => a - b), at = (a: number[], p: number) => a.length ? +a[Math.min(a.length - 1, a.length * p | 0)].toFixed(1) : null;
        return { frames: f.length, fps: f.length ? +(1000 / (f.reduce((a, b) => a + b, 0) / f.length)).toFixed(1) : null, p50: at(f, .5), p95: at(f, .95), p99: at(f, .99), over20: f.length ? +(f.filter((v) => v > 20).length / f.length).toFixed(3) : null, gpu50: at(g, .5), gpu95: at(g, .95), quality: +this.quality.toFixed(2), size: `${this.canvas.width}x${this.canvas.height}`, tris: Math.round(this.tris), ships: this.sim.ships.length };
    }
}
