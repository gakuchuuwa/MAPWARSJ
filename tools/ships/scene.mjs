/**
 * 海战样图：用船型谱和舰队表摆两支船队，画出接战那一刻。
 *   node tools/ships/scene.mjs <场次> <输出.jpg> [宽 高 超采样]
 * 船、旗、桨、箭是立体模型；尾迹先铺进一张泡沫图；火、烟、水柱最后叠上去。
 */
import sharp from 'sharp'; import { SHIPS } from './types.mjs'; import { FLEETS, liveryOf } from './fleets.mjs'; import { buildShip } from './build.mjs'; import { Mesh, rng, PI, TAU, mul } from './mesh.mjs'; import { render, makeSea, noise, YK, ZK } from './raster.mjs';
import { pathToFileURL } from 'url';
export const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, sm = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); }, fbm = (x, y, s) => noise(x, y, s) * .55 + noise(x * 2.1, y * 2.1, s + 1) * .3 + noise(x * 4.3, y * 4.3, s + 2) * .15;

/** 一条船放进场面。q：{legion, role 或 id, x, y, rot, v 航速 0～1, roll, sink, side, opt} */
export function placeShip(mesh, q, wind) { const id = q.id ?? FLEETS[q.legion][q.role ?? 'main'], s = q.stow ? { ...SHIPS[id], oars: undefined } : SHIPS[id], ly = liveryOf(q.legion), sh = buildShip({ id, ...s }, { ...ly, side: q.side ?? ly.liv.TRIM, wind: wind - q.rot, phase: q.ph ?? 1, seed: q.seed ?? `${q.x | 0},${q.y | 0}`, ...q.opt }); { const k = .84 + (Math.abs(Math.sin(q.x * 12.9 + q.y * 78.2)) % 1) * .26, w = 1 + Math.sin(q.x * 3.7 + q.y) * .04; for (let i = 0; i < sh.v.length; i += 12) { sh.v[i + 6] *= k * w; sh.v[i + 7] *= k; sh.v[i + 8] *= k / w; } }
    mesh.add(sh, { x: q.x, y: q.y, z: -(q.sink ?? 0), rot: q.rot, roll: q.roll ?? 0, pitch: q.pitch ?? 0 }); return { ...q, s, id, L: s.L, B: s.B, oar: Math.max(0, ...(s.oars ?? []).map(o => o.len)) }; }

/** 泡沫图：船首浪、两舷碎沫、桨花、船尾流 */
export function foamMap(ships, box, cell = .4) {
    const W = Math.ceil((box[2] - box[0]) / cell), H = Math.ceil((box[3] - box[1]) / cell), F = new Float32Array(W * H);
    for (const q of ships) {
        const v = q.v ?? .6, C = Math.cos(q.rot), S = Math.sin(q.rot), L = q.L / 2, B = q.B / 2, R = L * 3.4 + 12, i0 = Math.max(0, ((q.x - R - box[0]) / cell) | 0), i1 = Math.min(W - 1, ((q.x + R - box[0]) / cell) | 0), j0 = Math.max(0, ((q.y - R - box[1]) / cell) | 0), j1 = Math.min(H - 1, ((q.y + R - box[1]) / cell) | 0);
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
            const dx = box[0] + i * cell - q.x, dy = box[1] + j * cell - q.y, lx = dx * C + dy * S, ly = Math.abs(-dx * S + dy * C); if (ly > R * .6) continue; let f = 0; const t = lx / L, hb = Math.abs(t) < 1 ? B * Math.pow(1 - t * t * t * t, .6) * .86 : 0;
            if (Math.abs(t) < 1.02) { const d = Math.max(0, ly - hb); f = Math.exp(-d * d / (.5 + v * .9)) * (.22 + .5 * v); }
            if (t < 1 && v > .1) { const back = L - lx, arm = hb * (t > -1 ? 1 : 0) + (t <= -1 ? B * .8 : 0) + .3 + back * .20, w = .5 + back * .035; f = Math.max(f, Math.exp(-Math.pow((ly - arm) / w, 2)) * v * Math.exp(-back / (L * 1.7)) * 1.1); }
            if (t < -.9 && v > .1) { const d = -lx - L * .9, w = B * .55 + d * .10; f = Math.max(f, (1 - sm(w * .35, w, ly)) * v * Math.exp(-d / (L * 1.5)) * (.55 + .6 * noise(lx * .5, ly * 2.2, 31))); }
            if (q.oar && v > .1 && t > -.78 && t < .74) { const oy = ly - (B + q.oar * .78); f = Math.max(f, Math.exp(-oy * oy * .9) * (.25 + .75 * Math.pow(Math.abs(Math.sin(lx * 1.9)), 4)) * .62 * v); }
            const o = j * W + i; if (f > F[o]) F[o] = f;
        }
    }
    return (x, y) => { const u = (x - box[0]) / cell, w = (y - box[1]) / cell, i = u | 0, j = w | 0; if (i < 0 || j < 0 || i >= W - 1 || j >= H - 1) return 0; const a = u - i, b = w - j, o = j * W + i; return (F[o] * (1 - a) + F[o + 1] * a) * (1 - b) + (F[o + W] * (1 - a) + F[o + W + 1] * a) * b; };
}
/** 一排箭：从 a 到 b 的弧线上散开的一群 */
export function volley(mesh, a, b, n, r, { arc = .22, u0 = .25, u1 = .8, fire = false, bolt = false } = {}) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let i = 0; i < n; i++) { const u = u0 + (u1 - u0) * r(), ox = (r() - .5) * 9, oy = (r() - .5) * 9, P = t => [a[0] + (b[0] - a[0]) * t + ox, a[1] + (b[1] - a[1]) * t + oy, a[2] + (b[2] - a[2]) * t + 4 * arc * d * t * (1 - t)], p = P(u), l = (bolt ? 2.6 : 2.0) / d, e = P(u + l), k = bolt ? .075 : .055; mesh.beam(p, e, k, [92, 70, 48], k * .8); mesh.beam(p, P(u + l * .28), k * 2.2, fire ? [250, 170, 60] : [226, 220, 204], k * .7); if (fire) fire.push([...e, .5]); } }
/** 落水的木板、断桨、桶和人 */
export function wreck(mesh, x, y, n, r, spread = 10) { for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * spread, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, k = r(); if (k < .62) mesh.box(px, py, .08, .8 + r() * 2.6, .14 + r() * .22, .12, mul([170, 132, 88], .7 + r() * .4), r() * PI, 1); else if (k < .74) mesh.cyl([px - .4, py, .15], [px + .4, py + .2, .15], .34, [138, 98, 60], .34, 8, 1); else { mesh.ball(px, py, .22, .24, [198, 150, 112], 6); mesh.ball(px - .1, py, .3, .22, [64, 46, 36], 6); mesh.beam([px + .2, py, .1], [px + .7, py + .35, .35], .07, [198, 150, 112]); } } }

// ── 后叠的火、烟、水柱 ──
export class Over {
    constructor(img, view) { this.dep = img.depth; this.d = img.data; this.w = img.w; this.h = img.h; this.v = view; }
    at([x, y, z]) { const v = this.v; return [(x - v.cx) * v.scale + v.w / 2, ((y - v.cy) * YK - z * ZK) * v.scale + v.h / 2 + (v.lift ?? 0)]; }
    each(cx, cy, rx, ry, fn) { const i0 = Math.max(0, (cx - rx) | 0), i1 = Math.min(this.w - 1, (cx + rx) | 0), j0 = Math.max(0, (cy - ry) | 0), j1 = Math.min(this.h - 1, (cy + ry) | 0); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn((i - cx) / rx, (j - cy) / ry, (j * this.w + i) * 3); }
    /** 被船挡住的部分不画：p 处的纵深比画面上已有的东西更远就淡掉 */
    vis(o, D, soft) { return cl(1 - (this.dep[o / 3] - D) / soft); }
    mixIn(o, c, a) { const d = this.d; d[o] += (c[0] - d[o]) * a; d[o + 1] += (c[1] - d[o + 1]) * a; d[o + 2] += (c[2] - d[o + 2]) * a; }
    puff(p, R, c, a, s) { const D = p[1] * ZK + p[2] * YK + R * .5, [x, y] = this.at(p), r = R * this.v.scale; this.each(x, y, r, r, (u, v, o) => { const e = Math.hypot(u, v); if (e >= 1) return; const n = fbm(u * 2.2 + s * 3.1, v * 2.2 + s, 40), k = sm(1, .15, e + (n - .5) * .9) * a * this.vis(o, D, R); if (k <= .004) return; const l = .80 + .30 * (n - .5) * 2 - .26 * (u * .55 + v * .75); this.mixIn(o, [cl(c[0] * l, 0, 255), cl(c[1] * l, 0, 255), cl(c[2] * l, 0, 255)], cl(k)); }); }
    /** 炮口：火舌＋一大团往下风滚的白烟 */
    muzzle(p, dir, k, s, wind) { const D = [Math.cos(dir), Math.sin(dir)]; for (let i = 7; i >= 0; i--) { const f = 1 + i * 1.35 * k; this.puff([p[0] + D[0] * f + Math.cos(wind) * i * .9, p[1] + D[1] * f + Math.sin(wind) * i * .9, p[2] + .35 * i], (1.0 + i * .62) * k, [214 - i * 4, 210 - i * 4, 200 - i * 3], .74 - i * .065, s + i * 1.9); }
        const a = this.at([p[0], p[1], p[2]]), b = this.at([p[0] + D[0] * 3.6 * k, p[1] + D[1] * 3.6 * k, p[2] + .2]), d = this.d, dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, R = 1.0 * k * this.v.scale, Z = p[1] * ZK + p[2] * YK + .8, gx = (a[0] + b[0]) / 2, gy = (a[1] + b[1]) / 2, G = R * 3.4; this.each(gx, gy, G, G, (u, v, o) => { const vs = this.vis(o, Z, .8); if (vs <= 0) return; const px = gx + u * G, py = gy + v * G, t = cl(((px - a[0]) * dx + (py - a[1]) * dy) / l2), e = Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t) / (R * (.75 - .5 * t) * (.7 + .7 * noise(px * .3, py * .3, s))), g = cl(1 - e), h = Math.pow(cl(1 - Math.hypot(u, v)), 2) * .42 * vs; d[o] = Math.min(255, d[o] + 210 * h); d[o + 1] = Math.min(255, d[o + 1] + 128 * h); d[o + 2] = Math.min(255, d[o + 2] + 44 * h); if (g > 0) this.mixIn(o, g > .5 ? [255, 244, 196] : [255, 178, 70], cl(g * 2.4) * vs); }); }
    /** 一片火：宽 w、高 h（米），火舌往下风歪 */
    flame(p, h, w, s, lean = .5) { const [x, y] = this.at(p), H = h * this.v.scale * .5, W = w * this.v.scale * .5, d = this.d, gl = Math.max(W, H) * 2.6; this.each(x, y, gl, gl * .62, (u, v, o) => { const g = Math.pow(cl(1 - Math.hypot(u, v)), 2) * .40; d[o] = Math.min(255, d[o] + 200 * g); d[o + 1] = Math.min(255, d[o + 1] + 88 * g); d[o + 2] = Math.min(255, d[o + 2] + 20 * g); });
        const X = W * 1.7; this.each(x + lean * H * .5, y - H * .82, X, H, (u0, v, o) => { const q = (1 - v) / 2, u = (u0 * X - lean * H * (q * 1.5 - .5)) / W, l = 1 - u * u; if (l <= 0) return; const n = fbm(u * 2.1 + s * 3, q * 3.1 * h / 6 + s * 1.7 + u * .3, 50), foot = sm(-.02, .20, q - (noise(u * 5 + s, s, 52) - .3) * .16 - u * u * .10), I = (l * (1.12 - q * 1.35) + (n - .52) * 2.2 * (.35 + q * .9)) * foot; if (I < .08) return; const st = [[.08, 96, 34, 20], [.30, 206, 78, 26], [.52, 246, 138, 44], [.78, 255, 196, 88], [1.05, 255, 238, 178]]; let c = st[4].slice(1); for (let i = 1; i < 5; i++) if (I < st[i][0]) { const t = (I - st[i - 1][0]) / (st[i][0] - st[i - 1][0]); c = [1, 2, 3].map(k => st[i - 1][k] + (st[i][k] - st[i - 1][k]) * t); break; } this.mixIn(o, c, cl(sm(.08, .46, I) * (.94 - q * .3))); }); }
    /** 水柱：炮弹落水 */
    splash(p, h, s) { for (let j = 0; j < 12; j++) this.puff([p[0] + Math.cos(j * .524) * h * .26, p[1] + Math.sin(j * .524) * h * .26, .15], h * .13, [204, 220, 224], .46, s + j); for (let i = 0; i < 13; i++) { const f = i / 12, sw = (noise(i * .7, s, 3) - .5) * h * .10 * f; this.puff([p[0] + sw, p[1], h * f * 1.25], h * (.115 - .055 * f + .03 * Math.sin(f * 6 + s)), [218, 230, 233], .70 - f * .34, s + i * 1.7); } for (let j = 0; j < 9; j++) { const a = j * .7 + s, k = .18 + .16 * noise(j, s, 5); this.puff([p[0] + Math.cos(a) * h * k, p[1] + Math.sin(a) * h * k * .5, h * (.5 + .55 * noise(j, s, 6))], h * .045, [222, 233, 236], .55, s + j * 2.1); } }
    /** 整船起火：甲板上连片火头，黑烟成柱往下风滚 */
    burn(p, n, k, s, wind, r, along = 0, span = 10) { const fire = []; for (let i = 0; i < n; i++) { const t = (i / Math.max(1, n - 1) - .5) * span; fire.push([p[0] + Math.cos(along) * t + (r() - .5) * 1.4, p[1] + Math.sin(along) * t + (r() - .5) * 1.4, p[2] + r() * .6]); } for (let i = 44; i >= 0; i--) { const f = i / 44, q = fire[i % n], g = 34 + 66 * f; this.puff([q[0] + Math.cos(wind) * f * f * 46 * k + (r() - .5) * 5 * f, q[1] + Math.sin(wind) * f * f * 46 * k + (r() - .5) * 5 * f, q[2] + 2.5 * k + f * 34 * k], (1.9 + f * 8.4) * k, [g * 1.04, g, g * .96], .80 * (1 - f * .74), s + i * 1.3); } fire.sort((a, b) => a[1] - b[1]); for (const [i, q] of fire.entries()) this.flame(q, (5 + r() * 4) * k, (span / n * 1.5 * Math.abs(Math.cos(along)) + 1.6 + 3.4 * Math.abs(Math.sin(along))) * k, s + i * 2.3, Math.cos(wind) * .55); }
    /** 收尾：远处发灰的雾气、压暗四角、去艳 */
    grade({ haze = [138, 146, 148], far = .34, near = .05, vig = .30, warm = 1, lift = 116 } = {}) { const { d, w, h } = this; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = (j * w + i) * 3, y = j / h, a = near + (far - near) * Math.pow(1 - y, 1.6) + .10 * (fbm(i / w * 5, y * 6, 90) - .5); let r = d[o] + (haze[0] - d[o]) * a, g = d[o + 1] + (haze[1] - d[o + 1]) * a, b = d[o + 2] + (haze[2] - d[o + 2]) * a; const L = r * .3 + g * .59 + b * .11, q = .82, c = 1.10, e = Math.hypot(i / w - .5, (y - .5) * .9) * 1.42, v = 1 - vig * e * e * e * 1.5, hi = cl((L - 90) / 120), F = (x, t) => ((L + (x - L) * q - 112) * c + lift) * v * t; d[o] = cl(F(r, 1 + .05 * hi * warm), 0, 255); d[o + 1] = cl(F(g, 1), 0, 255); d[o + 2] = cl(F(b, 1.03 - .09 * hi * warm), 0, 255); } }
}

const jit = (r, k) => (r() - .5) * k;
/** 船队列阵：x 列、y 自上而下排开 */
const line = (r, legion, roles, x, y0, dy, rot, o = {}) => roles.map((role, i) => ({ legion, role, x: x + jit(r, o.jx ?? 6), y: y0 + i * dy + jit(r, 3), rot: rot + jit(r, o.jr ?? .12), v: .8, ph: r() * TAU, ...o.each?.(i) }));
const FX = () => ({ arrows: [], muz: [], burn: [], splash: [], wreck: [], smoke: [], flames: [] });
/** 各场：返回 {view, sea, wind, ships, fx} */
export const SCENES = {
    // 前 480 年：腓尼基船队在窄水道挤作一团，雅典三列桨拦腰撞上去
    salamis(r) {
        const A = '古典时代雅典军团', P = '古典时代法尔斯军团', fx = FX(), broke = (sd, a, b) => (s, t) => s === sd && t > a && t < b, W = { stuck: 14 }; const ships = [
            { legion: A, role: 'flag', x: -10.6, y: -6, rot: .07, v: .8, ph: .6, opt: { ...W, broke: broke(1, .45, .8) } }, { legion: A, role: 'main', x: -50, y: -38, rot: .16, v: 1, ph: .4, opt: W }, { legion: A, role: 'main', x: -62, y: 20, rot: -.05, v: 1, ph: 1.5, opt: W }, { legion: A, role: 'main', x: 14, y: 47, rot: .10, v: .7, ph: 2.4, opt: { ...W, broke: broke(-1, -.7, .3) } }, { legion: A, role: 'main', x: -34, y: 55, rot: -.03, v: 1, ph: .9 }, { legion: A, role: 'front', x: -74, y: -8, rot: .04, v: 1, ph: 4 },
            { legion: P, role: 'main', x: 12, y: -3, rot: 1.74, v: .15, roll: -.24, sink: .75, ph: 5, opt: { stuck: 20, broke: broke(1, -.75, .6), fell: [0] } }, { legion: P, role: 'main', x: 42, y: 31, rot: 3.22, v: .4, ph: 1.2, opt: { stuck: 16, broke: broke(-1, -.2, .72), torn: 1 } }, { legion: P, role: 'flag', x: 54, y: -14, rot: 3.02, v: .8, ph: 2, opt: W }, { legion: P, role: 'main', x: 32, y: -45, rot: 2.76, v: .8, ph: .3, opt: W }, { legion: P, role: 'main', x: 84, y: 10, rot: 3.12, v: .8, ph: 1.1 }, { legion: P, role: 'main', x: 82, y: -48, rot: 2.96, v: .8, ph: 2.5 }, { legion: P, role: 'front', x: 78, y: 50, rot: 3.3, v: .9, ph: 3.3 }, { legion: P, role: 'main', x: 57, y: 4, rot: 2.94, v: .5, ph: 4, opt: { stuck: 10, broke: broke(1, -.4, .3) } }, { legion: P, role: 'main', x: 62, y: -31, rot: 3.10, v: .6, ph: .9, opt: W }];
        fx.wreck.push([4, 16, 60, 15], [24, -20, 26, 12], [26, 38, 24, 8]); fx.arrows.push([[50, -14, 4], [-14, -6, 2], 34, {}], [[30, -42, 4], [-48, -36, 2], 26, {}], [[-16, -8, 4], [40, 30, 3], 24, {}], [[-34, 54, 4], [40, 30, 3], 20, {}]); fx.splash.push([-1, -11, 4], [2, 3, 3.4], [22, 41, 3]);
        fx.smoke.push([60, -60, 26, [150, 154, 154], .22, 9], [-70, -58, 24, [150, 156, 156], .20, 8]);
        return { view: { scale: 12.2, cx: 2, cy: 3 }, sea: { deep: [22, 66, 86], light: [66, 124, 136], chop: 1.05, wind: 1.25 }, wind: .5, ships, fx };
    },
    // 663 年：唐军大船夹岸列阵，艨艟四出放火，“烟焰涨天，海水皆赤”
    baekgang(r) {
        const T = '封建时代中原军团', W = '封建时代平安军团', fx = FX(), K = { stuck: 22 }, B = { stuck: 16, char: [[-.4, 5], [.2, 6]] }; const ships = [
            { legion: T, role: 'flag', x: -44, y: -8, rot: .06, v: .4, ph: 1, opt: { stuck: 30 } }, { legion: T, id: 'louchuan', x: -52, y: -52, rot: .14, v: .4, ph: .5, opt: K }, { legion: T, id: 'louchuan', x: -58, y: 38, rot: -.10, v: .4, ph: 1.7, opt: K }, { legion: T, role: 'front', x: -4, y: -30, rot: .30, v: 1, ph: .7, opt: K }, { legion: T, role: 'front', x: 0, y: 14, rot: -.16, v: 1, ph: 2.6, opt: K }, { legion: T, id: 'doujian', x: -16, y: 50, rot: -.16, v: .6, ph: 3, opt: K },
            { legion: W, role: 'main', x: 20, y: -22, rot: 2.86, v: .1, ph: 2, roll: .16, sink: .35, opt: B }, { legion: W, role: 'main', x: 25, y: 7, rot: 3.35, v: .1, ph: 3, roll: -.10, sink: .3, opt: B }, { legion: W, role: 'main', x: 28, y: 38, rot: 3.5, v: .2, ph: 5, roll: -.18, sink: .5, opt: B }, { legion: W, role: 'front', x: 42, y: -44, rot: 2.96, v: .7, ph: 1, opt: K }, { legion: W, role: 'main', x: 48, y: -14, rot: 3.1, v: .5, ph: 1, opt: B }, { legion: W, role: 'flag', x: 66, y: 10, rot: 3.08, v: .4, ph: 1, opt: { stuck: 18, torn: 1 } }, { legion: W, role: 'main', x: 52, y: 48, rot: 3.3, v: .7, ph: 2, opt: K }, { legion: W, role: 'main', x: 72, y: -34, rot: 3.05, v: .7, ph: 3.8 }, { legion: W, role: 'main', x: 78, y: 40, rot: 3.2, v: .7, ph: .9 }, { legion: W, role: 'back', x: 6, y: 60, rot: 3.6, v: .6, ph: 2.2, opt: K }];
        const fl = []; fx.arrows.push([[-30, -8, 12], [22, -20, 2], 40, { fire: fl }], [[-8, 48, 5], [28, 38, 2], 26, { fire: fl, u0: .2 }], [[-36, -50, 8], [40, -44, 2], 30, { fire: fl }], [[62, 10, 5], [0, 14, 2], 22, {}]); fx.flames = fl;
        fx.burn.push([[20, -22, 1.5], 5, .95, 2.86, 14], [[25, 7, 1.3], 5, 1, 3.35, 14], [[28, 38, 1.2], 4, 1.05, 3.5, 13], [[49, -14, 1.5], 3, .8, 3.1, 8]); fx.wreck.push([14, -6, 44, 14], [16, 28, 36, 13], [36, 22, 20, 10]);
        fx.smoke.push([44, -30, 20, [92, 84, 78], .34, 12], [40, 24, 20, [96, 86, 78], .30, 12], [-20, -64, 24, [140, 138, 130], .20, 8]);
        return { view: { scale: 11.6, cx: 6, cy: -2 }, sea: { deep: [48, 72, 72], light: [112, 122, 102], chop: .8, wind: 1.0 }, wind: .30, ships, fx, grade: { haze: [152, 138, 120], far: .40 } };
    },
    // 1340 年：英军柯克船压上来靠帮，弓手从船楼往下射
    sluys(r) {
        const E = '城堡时代英格兰军团', F = '城堡时代法兰西骑士军团', fx = FX(), K = { stuck: 26 }; const ships = [
            { legion: E, role: 'flag', x: -6, y: 8, rot: .05, v: .2, opt: K }, { legion: F, role: 'flag', x: 4, y: -3.4, rot: 3.10, v: .1, opt: { stuck: 46, torn: 1 } }, { legion: E, role: 'main', x: 34, y: 40, rot: .10, v: .2, opt: K }, { legion: F, role: 'back', x: 38, y: 31, rot: 3.16, v: .1, opt: { stuck: 34, fell: [0] } }, { legion: E, role: 'main', x: -44, y: -26, rot: .14, v: .9, opt: { stuck: 10 } }, { legion: E, role: 'main', x: -52, y: 30, rot: -.05, v: .9, opt: { stuck: 10 } }, { legion: E, role: 'front', x: -20, y: 46, rot: -.08, v: 1, ph: 2, opt: K }, { legion: E, role: 'back', x: -12, y: -44, rot: .16, v: .8, opt: K },
            { legion: F, role: 'back', x: 22, y: -37, rot: 3.02, v: .2, opt: { stuck: 30, torn: 1 } }, { legion: F, role: 'main', x: 50, y: -6, rot: 3.18, v: .7, ph: 1, opt: K }, { legion: F, role: 'flag', x: 66, y: -40, rot: 3.05, v: .2, opt: K }, { legion: F, role: 'back', x: 72, y: 18, rot: 3.1, v: .3, opt: K }, { legion: F, role: 'back', x: 70, y: 50, rot: 3.18, v: .3 }];
        fx.arrows.push([[-40, -24, 9], [2, -4, 7], 40, {}], [[-10, -42, 9], [24, -36, 5], 30, { u0: .1 }], [[-48, 30, 8], [36, 32, 4], 34, {}], [[50, -6, 5], [-4, 8, 6], 22, { bolt: true, arc: .08 }]); fx.wreck.push([18, 14, 30, 12], [6, 26, 24, 10], [2, -28, 20, 9]);
        fx.burn.push([[70, 50, 5], 3, .9, 3.18, 8]); fx.smoke.push([-60, -48, 26, [156, 158, 154], .26, 9], [40, 8, 22, [150, 150, 146], .20, 9]);
        return { view: { scale: 13.4, cx: 6, cy: 0 }, sea: { deep: [38, 62, 68], light: [92, 112, 104], chop: 1.1, wind: .5 }, wind: .45, ships, fx, grade: { haze: [150, 152, 146], far: .40 } };
    },
    // 1597 年：急流里十三艘板屋船横住海口，舷侧铳筒轮番打
    myeongnyang(r) {
        const K = '帝国时代朝鲜军团', J = '帝国时代武家军团', fx = FX(), A = { stuck: 26 }, D = { stuck: 18, shot: 9, shotSide: 1 }; const ships = [
            { legion: K, role: 'flag', x: -30, y: -4, rot: .66, v: .3, ph: 1, opt: { stuck: 40 } }, { legion: K, role: 'main', x: -46, y: -44, rot: .56, v: .3, ph: 2, opt: A }, { legion: K, role: 'main', x: -50, y: 36, rot: .42, v: .3, ph: 3, opt: A }, { legion: K, role: 'main', x: -78, y: -4, rot: .5, v: .3, ph: 1.4 },
            { legion: J, role: 'main', x: 10, y: -24, rot: 2.94, v: .1, ph: 2, roll: .26, sink: .9, opt: { ...D, char: [[-.3, 6], [.3, 6]] } }, { legion: J, role: 'front', x: -7, y: 14, rot: 3.62, v: .6, ph: 2, opt: A }, { legion: J, role: 'main', x: 20, y: 10, rot: 3.28, v: .6, ph: 3, opt: D }, { legion: J, role: 'main', x: 34, y: -46, rot: 2.98, v: .7, ph: 1.1, opt: D }, { legion: J, role: 'main', x: 38, y: 36, rot: 3.24, v: .7, ph: .5, opt: D }, { legion: J, role: 'front', x: 2, y: 44, rot: 3.44, v: .9, ph: .1, opt: A }, { legion: J, role: 'front', x: 0, y: -52, rot: 2.8, v: .9, ph: 1.6, opt: A }, { legion: J, role: 'flag', x: 58, y: -10, rot: 3.05, v: .5, ph: 1, opt: { stuck: 20, shot: 6, shotSide: 1 } }, { legion: J, role: 'back', x: 72, y: 30, rot: 3.16, v: .8, ph: 3 }, { legion: J, role: 'back', x: 76, y: -44, rot: 3.05, v: .8, ph: .2 }, { legion: J, role: 'front', x: 24, y: 58, rot: 3.3, v: .9, ph: 5 }];
        const gun = (n, ks) => { const s = ships[n], a = s.rot; for (const k of ks) fx.muz.push([[s.x + Math.cos(a) * k * 16 + Math.sin(a) * 5, s.y + Math.sin(a) * k * 16 - Math.cos(a) * 5, 3.4], a - PI / 2, 1.0]); }; gun(0, [-.62, -.38, -.14, .10, .34, .58]); gun(2, [-.5, -.2, .1, .4]); gun(1, [.1, .4]);
        fx.burn.push([[12, -24, 4], 5, 1.0, 2.94, 15]); fx.arrows.push([[34, 8, 5], [-30, -4, 6], 30, {}], [[-28, 2, 7], [0, 42, 3], 24, {}], [[50, -10, 7], [-30, -4, 6], 20, {}]); fx.splash.push([2, 2, 7], [28, -12, 9], [22, 26, 7], [46, 14, 6]); fx.wreck.push([10, -8, 50, 14], [6, 28, 30, 12]);
        fx.smoke.push([-26, -24, 14, [186, 186, 178], .42, 12], [-36, 18, 13, [186, 186, 178], .34, 10], [36, -40, 20, [88, 82, 78], .26, 10]);
        return { view: { scale: 12, cx: 4, cy: -1 }, sea: { deep: [30, 66, 74], light: [88, 124, 118], chop: 1.2, wind: .45 }, wind: .25, ships, fx };
    },
    // 1805 年：英军分两路切进联合舰队的长列，舷侧齐射
    trafalgar(r) {
        const B = '帝国时代大不列颠军团', F = '帝国时代法兰西军团', S = '帝国时代西班牙方阵军团', fx = FX(), D = { shot: 16, torn: 1 }; const ships = [
            { legion: B, role: 'flag', x: -10, y: 4, rot: .10, v: .5, opt: { shot: 8, torn: 1 } }, { legion: B, role: 'flag', x: -74, y: -4, rot: .08, v: .7, opt: { shot: 4 } }, { legion: B, role: 'main', x: -46, y: 52, rot: -.04, v: .7, opt: { shot: 4 } }, { legion: B, role: 'main', x: -70, y: -56, rot: .14, v: .8 },
            { legion: F, role: 'flag', x: 28, y: -38, rot: -1.40, v: .4, opt: D }, { legion: F, role: 'flag', x: 42, y: 40, rot: -1.52, v: .2, roll: .06, opt: { ...D, shot: 26, fell: [0, 1], char: [[-.2, 9]] } }, { legion: S, id: 'liner', x: 84, y: -8, rot: -1.62, v: .4, opt: D }, { legion: F, role: 'main', x: 86, y: 62, rot: -1.6, v: .5 }];
        const side = (n, sd, m, k0 = -.72, k1 = .6) => { const s = ships[n]; for (let i = 0; i < m; i++) { const k = k0 + (k1 - k0) * i / (m - 1), a = s.rot; fx.muz.push([[s.x + Math.cos(a) * k * 27 - Math.sin(a) * 7 * sd, s.y + Math.sin(a) * k * 27 + Math.cos(a) * 7 * sd, 3.2], a + sd * PI / 2, 1.25]); } };
        side(0, 1, 11); side(0, -1, 10); side(4, -1, 9); side(5, -1, 7); side(2, 1, 4, .1, .6);
        fx.splash.push([-36, -26, 10], [6, 40, 9], [-30, 26, 9]); fx.burn.push([[42, 46, 6], 4, 1.5, 1.6, 14]); fx.wreck.push([26, 16, 60, 18], [58, 34, 34, 14]);
        fx.smoke.push([0, 20, 20, [196, 194, 184], .46, 12], [6, -14, 18, [196, 194, 184], .42, 12], [40, -40, 22, [180, 178, 170], .30, 10], [60, 20, 26, [120, 114, 108], .30, 10], [-80, -30, 26, [170, 172, 168], .18, 8]);
        return { view: { scale: 9.2, cx: 6, cy: 0 }, sea: { deep: [30, 58, 74], light: [84, 112, 118], chop: 1.35, wind: .8 }, wind: .32, ships, fx, grade: { far: .42 } };
    },
};
export async function draw(name, file, W = 1920, H = 1080, ss = 2) {
    const r = rng(name.length * 977 + 5), sc = SCENES[name](r), view = { w: W, h: H, ss, shadow: 3200, ...sc.view, scale: sc.view.scale * W / 1920 }, m = new Mesh(), hx = W / view.scale / 2 + 30, hy = H / view.scale / YK / 2 + 30, placed = sc.ships.map(q => placeShip(m, q, sc.wind));
    const f0 = foamMap(placed, [view.cx - hx, view.cy - hy, view.cx + hx, view.cy + hy + 20]), foam = (x, y) => { let f = f0(x, y); for (const [ex, ey, R] of sc.eddies ?? []) { const dx = x - ex, dy = y - ey, d = Math.hypot(dx, dy) / R; if (d < 1.5) f = Math.max(f, Math.pow(Math.abs(Math.sin(Math.atan2(dy, dx) + d * 5.2)), 6) * (1 - sm(.7, 1.5, d)) * .7); } return f; };
    for (const [a, b, n, o] of sc.fx.arrows) volley(m, a, b, n, r, o); for (const [x, y, n, s] of sc.fx.wreck) wreck(m, x, y, n, r, s);
    const img = render(m, view, { sea: makeSea({ t: .3, ...sc.sea, foam }) }), O = new Over(img, view);
    for (const [x, y, h] of sc.fx.splash) O.splash([x, y, 0], h, x * .37 + y); for (const [p, n, k, al, sp] of sc.fx.burn) O.burn(p, n, k, p[0] * .13 + 3, sc.wind, r, al, sp); for (const [p, d, k] of [...sc.fx.muz].sort((a, b) => a[0][1] - b[0][1])) O.muzzle(p, d, k, p[0] * .31 + p[1] * .17, sc.wind); for (const f of sc.fx.flames) O.flame([f[0], f[1], f[2]], .9, .6, f[0]);
    for (const [x, y, R, c, a, n = 10, fl = .3] of sc.fx.smoke) for (let i = 0; i < n; i++) { const u = i / n, e = i * 2.4; O.puff([x + Math.cos(sc.wind) * u * R * 2.2 + Math.cos(e) * R * .5, y + Math.sin(sc.wind) * u * R * 2.2 + Math.sin(e) * R * fl, 2 + 4 * u], R * (.55 + .5 * u), c, a * (1 - u * .55), x * .3 + i * 1.7); }
    O.grade(sc.grade);
    await sharp(img.data, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 92 }).toFile(file); return m.n;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const t = performance.now(), [n, f, w, h, s] = process.argv.slice(2), k = await draw(n, f, +(w ?? 1920), +(h ?? 1080), +(s ?? 2)); console.log(n, k, '面', ((performance.now() - t) / 1000).toFixed(1) + ' 秒'); }
