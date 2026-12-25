/**
 * 战略地图上船走过的水花：船头两道斜浪往外推，船尾一条翻白的水，慢慢散掉。
 * 浪花记在地图坐标上，镜头怎么动它都留在原来那片水里；船停了就不再起浪。
 */
import { GROUND_Y, shipPose } from './ShipSprites';

type P = { x: number; y: number };
export interface WakeProjection { toWorld(p: P): P; toScreen(p: P): P }
/** x y＝船中心；deg＝屏幕罗盘角；len＝船长（像素） */
export interface WakeShip { x: number; y: number; deg: number; len: number; alpha?: number }
interface Foam { a: P; b: P; ang: number; born: number; dur: number; w0: number; w1: number; h0: number; h1: number; k: number; tex: number }
interface Fleet { foam: Foam[]; last: (P | null)[]; seen: number }

const fleets = new Map<string, Fleet>();
let textures: HTMLCanvasElement[] | null = null, cleaned = 0;

/** 一小片碎浪：长条里撒满大小不一的白点，边上稀、当中密 */
function foamTextures(): HTMLCanvasElement[] {
    return textures ??= [1, 2, 3, 4].map((seed) => {
        const c = document.createElement('canvas'); c.width = 64; c.height = 32;
        const g = c.getContext('2d')!; let v = seed * 7919;
        const r = () => (v = (v * 48271) % 2147483647) / 2147483647;
        for (let i = 0; i < 90; i++) {
            const a = r() * Math.PI * 2, d = Math.pow(r(), .7), x = 32 + Math.cos(a) * d * 27, y = 16 + Math.sin(a) * d * 12, q = .7 + r() * 2.3 * (1 - d * .5);
            g.fillStyle = `rgba(236,243,242,${(.16 + r() * .42) * (1 - d * .55)})`;
            g.beginPath(); g.ellipse(x, y, q * 1.7, q * .8, 0, 0, Math.PI * 2); g.fill();
        }
        return c;
    });
}

export function drawWakes(ctx: CanvasRenderingContext2D, id: string, ships: readonly WakeShip[], tick: number, moving: boolean, at: WakeProjection): void {
    if (!id) return;
    if (tick - cleaned > 3000 || tick < cleaned) { for (const [k, f] of fleets) if (Math.abs(tick - f.seen) > 3000) fleets.delete(k); cleaned = tick; }
    let f = fleets.get(id);
    if (!f || tick < f.seen) fleets.set(id, f = { foam: [], last: [], seen: tick });
    f.seen = tick;
    f.foam = f.foam.filter((q) => tick - q.born < q.dur);
    if (!moving) f.last.length = 0;
    else for (let i = 0; i < ships.length; i++) {
        const s = ships[i], old = f.last[i], here = { x: s.x, y: s.y };
        if (!old) { f.last[i] = at.toWorld(here); continue; }
        const was = at.toScreen(old), mx = here.x - was.x, my = here.y - was.y, gone = Math.hypot(mx, my), step = Math.max(3, s.len * .075);
        if (gone < step) continue;
        f.last[i] = at.toWorld(here);
        if (gone > s.len * 1.5) continue;   // 换镜头、跳点：不补中间的浪
        const p = shipPose(s.deg), L = s.len, W = L * .17, c = Math.cos(p.rot), n = Math.sin(p.rot), k = s.alpha ?? 1;
        const put = (fwd: number, side: number) => ({ x: s.x + c * fwd - n * side, y: s.y + (n * fwd + c * side) * GROUND_Y });
        const add = (a: P, b: P, ang: number, dur: number, w0: number, w1: number, h0: number, h1: number, q: number) => f!.foam.push({ a: at.toWorld(a), b: at.toWorld(b), ang, born: tick, dur, w0, w1, h0, h1, k: q * k, tex: Math.random() * 4 | 0 });
        const j = (Math.random() - .5) * W * .5;
        add(put(-L * .44, j), put(-L * .46, j * 2.2), p.rot, 1900 + Math.random() * 500, L * .20, L * .30, W * .8, W * 1.7, .62);
        // 船身横着被水流带偏时（刚拐弯）船头不翻浪，不然两道浪跟船尾对不上
        const drift = Math.abs(Math.atan2(mx * p.ay - my * p.ax, mx * p.ax + my * p.ay));
        if (drift < .3) for (const e of [-1, 1]) add(put(L * .40, e * W * .28), put(L * .22, e * (W * 1.0 + L * .13)), p.rot + e * .42, 1000 + Math.random() * 250, L * .13, L * .20, W * .32, W * .48, .74);
    }
    if (!f.foam.length) return;
    const tex = foamTextures(), base = ctx.globalAlpha;
    for (const q of f.foam) {
        const u = (tick - q.born) / q.dur, a = at.toScreen(q.a), b = at.toScreen(q.b), v = 1 - (1 - u) * (1 - u), w = q.w0 + (q.w1 - q.w0) * u, h = q.h0 + (q.h1 - q.h0) * u;
        ctx.save();
        ctx.globalAlpha = base * q.k * Math.min(1, u * 9) * (1 - u) * (1 - u * .3);
        ctx.translate(a.x + (b.x - a.x) * v, a.y + (b.y - a.y) * v); ctx.scale(1, GROUND_Y); ctx.rotate(q.ang);
        ctx.drawImage(tex[q.tex], -w / 2, -h / 2, w, h);
        ctx.restore();
    }
}
