/**
 * 火船后头系的走舸（赤壁）。《三国志·周瑜传》：黄盖的火船装薪草、灌膏油，「又豫备走舸，各系大船后」，
 * 临近曹营「放诸船，同时发火」。点了火的人要靠走舸脱身。
 *
 * 系着走 → 快点火时收短绳子、人从船尾下到走舸 → 解缆 → 掉头划回自家船队，系在大船后头；
 * 大船已经杀上去、赶不上的，就退到战场后头歇桨等着，不追进去。
 * 只是画面：不算船数、不挨打、不挡路，胜负照旧由推演定。坐标都是米，原点在战场中间。
 */
import { NAVAL_WORLD_H, NAVAL_WORLD_W, type NavalShip } from '../NavalBattleSim';
import { M, type FleetSim } from './FleetSim';

const CX = NAVAL_WORLD_W / 2, CY = NAVAL_WORLD_H / 2, cl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** 船长、船宽、桨伸出多远；系绳平时多长、收短后多长（米） */
export const SKIFF = { L: 14, B: 2.8, oar: 2.4 };
const ROPE = 6.5, SHORT = .7;
/** 离敌船多近开始收绳下人（米）；收绳几秒、下完人几秒；划多快（米/秒）、转多快（弧度/秒） */
const NEAR = 92, HAUL = 2.2, CROSS = 3.6, ROW = 5.6, TURN = .85;
/** 划多少秒还没赶上大船就不赶了；离敌船多远（米）才歇桨 */
const GIVE_UP = 48, CLEAR = 105;

export interface Skiff {
    /** 系在哪条船后头；-1 是自己划 */
    host: number; readonly from: number; home: number;
    x: number; y: number; rot: number; v: number; phase: number; rope: number;
    /** 下来几成人；点火船上就少几成 */
    over: number; rest: boolean; stage: 'tow' | 'haul' | 'row' | 'back'; t: number;
}
/** 画面上那条船此刻的位置（推演坐标）与朝向 */
type At = (id: number) => { x: number; y: number; rot: number };

export class Skiffs {
    public readonly all: Skiff[] = [];
    private readonly bySource = new Map<number, Skiff>();
    constructor(private readonly sim: FleetSim) {
        for (const s of sim.ships) {
            const h = sim.hullOf(s); if (!h.brand) continue;
            const k: Skiff = { host: s.id, from: s.id, home: -1, x: 0, y: 0, rot: s.heading, v: 0, phase: s.id * 1.3, rope: ROPE, over: 0, rest: false, stage: 'tow', t: 0 };
            const back = h.L / M / 2 + ROPE + SKIFF.L / 2; k.x = (s.x - CX) / M - Math.cos(s.heading) * back; k.y = (s.y - CY) / M - Math.sin(s.heading) * back;
            this.all.push(k); this.bySource.set(s.id, k);
        }
    }
    /** 这条火船上的人走了几成 */
    public gone(id: number): number { return this.bySource.get(id)?.over ?? 0; }

    /** 船尾系绳的那一点 */
    public stern(id: number, at: At): [number, number] { const p = at(id), L = this.sim.halfLen(this.sim.ships[id]) / M * .94; return [(p.x - CX) / M - Math.cos(p.rot) * L, (p.y - CY) / M - Math.sin(p.rot) * L]; }

    public step(dt: number, at: At): void { if (dt > 0) for (const k of this.all) { k.t += dt; if (k.host >= 0) this.towed(k, dt, at); else this.row(k, dt, at); } }

    private towed(k: Skiff, dt: number, at: At): void {
        const s = this.sim.ships[k.host], h = this.sim.hullOf(s);
        if (k.stage === 'tow' && (h.blaze > 0 || s.state !== 'alive' || this.foe(s) < NEAR)) { k.stage = 'haul'; k.t = 0; }
        if (k.stage === 'haul') {
            k.rope = Math.max(SHORT, k.rope - dt * (ROPE - SHORT) / HAUL); if (k.rope <= SHORT + .01) k.over = Math.min(1, k.over + dt / CROSS);
            // 人下齐、火点着，才解缆；大船先沉了就马上走
            if ((k.over >= 1 && h.blaze > 0) || (s.state !== 'alive' && k.t > .6)) { k.host = -1; k.stage = 'row'; k.t = 0; k.over = 1; return; }
        } else if (k.stage === 'back') { k.over = Math.max(.15, k.over - dt / 9); if (s.state !== 'alive' || s.captured) { k.host = -1; k.home = -1; k.stage = 'row'; k.t = 0; return; } }
        // 绳子拽着船头走，船身顺着拽的方向摆过去；绳子松了就漂着
        const [ax, ay] = this.stern(k.host, at), half = SKIFF.L / 2, c = Math.cos(k.rot), n = Math.sin(k.rot), bx = k.x + c * half, by = k.y + n * half, d = Math.hypot(ax - bx, ay - by), pull = d - k.rope;
        if (pull > 0) {
            const nx = ax - (ax - bx) / d * k.rope, ny = ay - (ay - by) / d * k.rope, to = Math.atan2(ny - k.y, nx - k.x), x0 = k.x, y0 = k.y;
            k.rot += Math.atan2(Math.sin(to - k.rot), Math.cos(to - k.rot)) * Math.min(1, dt * 3 + pull * .05); k.x = nx - Math.cos(k.rot) * half; k.y = ny - Math.sin(k.rot) * half;
            k.v += (Math.min(6, Math.hypot(k.x - x0, k.y - y0) / dt) - k.v) * Math.min(1, dt * 3);
        } else k.v *= Math.exp(-dt * .8);
    }
    /** 离最近的敌船多远（米，船身到船身的大概数） */
    private foe(s: NavalShip): number { let bd = 1e9; for (const o of this.sim.ships) if (o.side !== s.side && o.state === 'alive') bd = Math.min(bd, Math.hypot(o.x - s.x, o.y - s.y) - this.sim.halfLen(o) - this.sim.halfLen(s)); return bd / M; }
    /** 回哪条大船：自家的、好好的、还没有走舸要去的，近的先 */
    private pick(k: Skiff): number {
        let best = -1, bd = 1e9;
        for (const o of this.sim.ships) {
            const h = this.sim.hullOf(o); if (o.side !== this.sim.ships[k.from].side || o.state !== 'alive' || h.brand || h.blaze > 0) continue;
            const d = Math.hypot((o.x - CX) / M - k.x, (o.y - CY) / M - k.y) + (this.all.some((q) => q !== k && q.home === o.id) ? 400 : 0) + (o.boardingWith !== null ? 150 : 0); if (d < bd) { bd = d; best = o.id; }
        }
        return best;
    }
    private row(k: Skiff, dt: number, at: At): void {
        const mine = this.sim.ships[k.from], h = k.home >= 0 ? this.sim.ships[k.home] : null; if (!h || h.state !== 'alive' || h.captured) k.home = this.pick(k);
        const away = this.sim.stage[mine.side].exit; let ax = Math.cos(away), ay = Math.sin(away), top = ROW; const late = k.t > GIVE_UP;
        if (late) { let bd = 1e9; for (const o of this.sim.ships) if (o.side !== mine.side && o.state === 'alive') bd = Math.min(bd, Math.hypot((o.x - CX) / M - k.x, (o.y - CY) / M - k.y)); k.rest = bd > CLEAR; if (k.rest) ax = ay = 0; }
        if (k.home >= 0 && !late) {
            const [sx, sy] = this.stern(k.home, at), r = at(k.home).rot, back = ROPE + SKIFF.L * .5, gx = sx - Math.cos(r) * back, gy = sy - Math.sin(r) * back, d = Math.hypot(gx - k.x, gy - k.y);
            const bow = Math.hypot(k.x + Math.cos(k.rot) * SKIFF.L / 2 - sx, k.y + Math.sin(k.rot) * SKIFF.L / 2 - sy);
            if (d < 7 || bow < ROPE + 1) { k.host = k.home; k.stage = 'back'; k.t = 0; k.rope = Math.max(ROPE, bow); return; }
            ax = (gx - k.x) / d; ay = (gy - k.y) / d; top = Math.min(ROW, 2.4 + d * .12);
        }
        // 让开大船和别的走舸：谁的船身挡在前头就往外偏
        const c = Math.cos(k.rot), n = Math.sin(k.rot), look = 5 + k.v * 1.6, px = k.x + c * look, py = k.y + n * look;
        const shun = (ox: number, oy: number, rot: number, half: number, lim: number, w: number) => { const u = cl((px - ox) * Math.cos(rot) + (py - oy) * Math.sin(rot), -half, half), ex = px - ox - Math.cos(rot) * u, ey = py - oy - Math.sin(rot) * u, d = Math.hypot(ex, ey) || .1; if (d < lim) { const f = (1 - d / lim) * w; ax += ex / d * f; ay += ey / d * f; } };
        for (const o of this.sim.ships) { if (o.state === 'fled' || o.state === 'sunk') continue; const q = this.sim.hullOf(o), p = at(o.id), near = o.id === k.home ? .7 : 1; if (o.id === k.from && k.t < 2) continue; shun((p.x - CX) / M, (p.y - CY) / M, p.rot, q.L / M / 2, (q.B / M / 2 + q.reach / M + SKIFF.B + 9) * near, 3.4); }
        for (const o of this.all) if (o !== k) shun(o.x, o.y, o.rot, SKIFF.L / 2, 15, 2.6);
        // 歇着的也得给开上来的大船让路
        if (k.rest) { const f = Math.hypot(ax, ay); top = f > .15 ? Math.min(ROW, 2 + f * 4) : 0; if (!top) { ax = c; ay = n; } }
        // 前头是岸就往江心拐
        if (!this.sim.isWaterHere(CX + (k.x + c * 26) * M, CY + (k.y + n * 26) * M)) { ay -= Math.sign(k.y) * 3; }
        const want = Math.atan2(ay, ax), off = Math.atan2(Math.sin(want - k.rot), Math.cos(want - k.rot)), turn = cl(off * 1.6, -TURN, TURN);
        k.rot += turn * dt * (top ? 1 : cl(k.v / 3)); const v = top * cl(1.15 - Math.abs(off) * .45, .3, 1) * Math.min(1, .25 + k.t * .5); k.v += (v - k.v) * Math.min(1, dt * 1.1);
        k.x += Math.cos(k.rot) * k.v * dt; k.y += Math.sin(k.rot) * k.v * dt; k.phase -= dt * (k.rest ? .4 : 1.5 + k.v * .55);
    }
}
