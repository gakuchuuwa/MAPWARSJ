/**
 * 海战样图：用船型谱和舰队表摆两支船队，画出接战那一刻。
 *   node tools/ships/scene.mjs <场次> <输出.jpg> [宽 高 超采样]
 * 船、旗、桨、箭是立体模型；尾迹先铺进一张泡沫图；火、烟、水柱最后叠上去。
 */
import sharp from 'sharp'; import { SHIPS } from './types.mjs'; import { FLEETS, liveryOf } from './fleets.mjs'; import { buildShip } from './build.mjs'; import { Mesh, rng, PI, TAU, mul } from './mesh.mjs'; import { render, makeSea, noise, YK, ZK } from './raster.mjs';
import { pathToFileURL } from 'url';
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, sm = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); }, fbm = (x, y, s) => noise(x, y, s) * .55 + noise(x * 2.1, y * 2.1, s + 1) * .3 + noise(x * 4.3, y * 4.3, s + 2) * .15;

/** 一条船放进场面。q：{legion, role 或 id, x, y, rot, v 航速 0～1, roll, sink, side, opt} */
export function placeShip(mesh, q, wind) { const id = q.id ?? FLEETS[q.legion][q.role ?? 'main'], s = SHIPS[id], ly = liveryOf(q.legion), sh = buildShip({ id, ...s }, { ...ly, side: q.side ?? ly.liv.TRIM, wind: wind - q.rot, phase: q.ph ?? 1, seed: q.seed ?? `${q.x | 0},${q.y | 0}`, ...q.opt }); mesh.add(sh, { x: q.x, y: q.y, z: -(q.sink ?? 0), rot: q.rot, roll: q.roll ?? 0, pitch: q.pitch ?? 0 }); return { ...q, s, id, L: s.L, B: s.B, oar: Math.max(0, ...(s.oars ?? []).map(o => o.len)) }; }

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
class Over {
    constructor(img, view) { this.d = img.data; this.w = img.w; this.h = img.h; this.v = view; }
    at([x, y, z]) { const v = this.v; return [(x - v.cx) * v.scale + v.w / 2, ((y - v.cy) * YK - z * ZK) * v.scale + v.h / 2 + (v.lift ?? 0)]; }
    each(cx, cy, rx, ry, fn) { const i0 = Math.max(0, (cx - rx) | 0), i1 = Math.min(this.w - 1, (cx + rx) | 0), j0 = Math.max(0, (cy - ry) | 0), j1 = Math.min(this.h - 1, (cy + ry) | 0); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn((i - cx) / rx, (j - cy) / ry, (j * this.w + i) * 3); }
    mixIn(o, c, a) { const d = this.d; d[o] += (c[0] - d[o]) * a; d[o + 1] += (c[1] - d[o + 1]) * a; d[o + 2] += (c[2] - d[o + 2]) * a; }
    puff(p, R, c, a, s) { const [x, y] = this.at(p), r = R * this.v.scale; this.each(x, y, r, r, (u, v, o) => { const e = Math.hypot(u, v); if (e >= 1) return; const n = fbm(u * 2.2 + s * 3.1, v * 2.2 + s, 40), k = sm(1, .15, e + (n - .5) * .9) * a; if (k <= .004) return; const l = .80 + .30 * (n - .5) * 2 - .26 * (u * .55 + v * .75); this.mixIn(o, [cl(c[0] * l, 0, 255), cl(c[1] * l, 0, 255), cl(c[2] * l, 0, 255)], cl(k)); }); }
    /** 炮口：一团火光＋往外喷的白烟 */
    muzzle(p, dir, k, s, wind) { const D = [Math.cos(dir), Math.sin(dir)]; for (let i = 0; i < 4; i++) { const f = 1.4 + i * 1.7 * k; this.puff([p[0] + D[0] * f + Math.cos(wind) * i * .35, p[1] + D[1] * f + Math.sin(wind) * i * .35, p[2] + .25 * i], (.9 + i * .55) * k, [232, 228, 218], .62 - i * .09, s + i); } const [x, y] = this.at([p[0] + D[0] * 1.1, p[1] + D[1] * 1.1, p[2]]), r = 1.5 * k * this.v.scale, d = this.d; this.each(x, y, r, r, (u, v, o) => { const g = Math.pow(cl(1 - Math.hypot(u, v)), 1.6); d[o] = Math.min(255, d[o] + 255 * g); d[o + 1] = Math.min(255, d[o + 1] + 190 * g); d[o + 2] = Math.min(255, d[o + 2] + 80 * g); }); }
    flame(p, h, w, s) { const [x, y] = this.at(p), H = h * this.v.scale * .5, W = w * this.v.scale * .7, d = this.d; const gl = Math.max(W, H) * 2.2; this.each(x, y, gl, gl * .7, (u, v, o) => { const g = Math.pow(cl(1 - Math.hypot(u, v)), 2) * .34; d[o] = Math.min(255, d[o] + 190 * g); d[o + 1] = Math.min(255, d[o + 1] + 92 * g); d[o + 2] = Math.min(255, d[o + 2] + 24 * g); }); this.each(x, y - H * .8, W, H, (u, v, o) => { const q = (1 - v) / 2, sway = (noise(q * 3.2 + s * 5, s * 7, 50) - .5) * .9 * q, e = Math.abs(u - sway) / Math.max(.05, Math.pow(1 - q, .75) * (.50 + .7 * noise(u * 3 + s * 9, q * 5 - s * 3, 51))); if (e >= 1 || q > .99) return; const t = (1 - e) * (1.15 - q * .8), c = t > .62 ? [255, 236, 168] : t > .36 ? [255, 184, 64] : [226, 92, 28]; this.mixIn(o, c, cl(sm(0, .24, 1 - e) * (1 - q * .45))); }); }
    /** 水柱：炮弹落水 */
    splash(p, h, s) { for (let i = 0; i < 7; i++) { const f = i / 6; this.puff([p[0] + (noise(i, s, 3) - .5) * h * .22 * (1 + f), p[1] + (noise(i, s, 4) - .5) * h * .12, h * f], h * (.17 - .07 * f), [236, 244, 246], .74 - f * .25, s + i); } }
    /** 整船起火：甲板上几处火头，黑烟往下风拖 */
    burn(p, n, k, s, wind, r, along = 0, span = 10) { const fire = []; for (let i = 0; i < n; i++) { const t = (i / Math.max(1, n - 1) - .5) * span; fire.push([p[0] + Math.cos(along) * t + (r() - .5) * 2, p[1] + Math.sin(along) * t + (r() - .5) * 2, p[2] + r() * .8]); } for (let i = 26; i >= 0; i--) { const f = i / 26, q = fire[i % n], g = 58 + 70 * f; this.puff([q[0] + Math.cos(wind) * f * 26 * k + (r() - .5) * 3 * f, q[1] + Math.sin(wind) * f * 26 * k + (r() - .5) * 3 * f, q[2] + 3 * k + f * 24 * k], (1.6 + f * 5.4) * k, [g, g * .97, g * .95], .56 * (1 - f * .72), s + i); } fire.sort((a, b) => a[1] - b[1]); for (const [i, q] of fire.entries()) this.flame(q, (3.6 + r() * 3) * k, (1.7 + r()) * k, s + i * 1.7); }
}

const jit = (r, k) => (r() - .5) * k;
/** 船队列阵：x 列、y 自上而下排开 */
const line = (r, legion, roles, x, y0, dy, rot, o = {}) => roles.map((role, i) => ({ legion, role, x: x + jit(r, o.jx ?? 6), y: y0 + i * dy + jit(r, 3), rot: rot + jit(r, o.jr ?? .12), v: .8, ph: r() * TAU, ...o.each?.(i) }));
const FX = () => ({ arrows: [], muz: [], burn: [], splash: [], wreck: [], smoke: [], flames: [] });
/** 各场：返回 {view, sea, wind, ships, fx} */
export const SCENES = {
    // 前 480 年：腓尼基船队在窄水道挤作一团，雅典三列桨从侧面撞上去
    salamis(r) {
        const A = '古典时代雅典军团', P = '古典时代法尔斯军团', fx = FX(), broke = (sd, a, b) => (s, t) => s === sd && t > a && t < b; const ships = [
            { legion: A, role: 'main', x: -96, y: -76, rot: .10, v: 1, ph: .4 }, { legion: A, role: 'flag', x: -50, y: -48, rot: .30, v: .9, ph: .6, opt: { broke: broke(1, .5, .8) } }, { legion: A, role: 'main', x: -104, y: -26, rot: -.06, v: 1, ph: 1.5 }, { legion: A, role: 'main', x: -36, y: 12, rot: -.34, v: .5, ph: 2.4 }, { legion: A, role: 'front', x: -92, y: 22, rot: .14, v: 1, ph: 3 }, { legion: A, role: 'main', x: -64, y: 58, rot: -.10, v: 1, ph: .9 }, { legion: A, role: 'back', x: -114, y: 70, rot: .04, v: 1, ph: 4 }, { legion: A, role: 'main', x: -40, y: 92, rot: .16, v: 1, ph: 2 },
            { legion: P, role: 'main', x: -8, y: -34, rot: 1.72, v: .2, roll: -.20, sink: .5, ph: 5, opt: { broke: broke(1, -.6, .5), fell: [0] } }, { legion: P, role: 'main', x: 8, y: 4, rot: 2.86, v: .3, ph: 1.2, opt: { broke: broke(-1, -.1, .7) } }, { legion: P, role: 'flag', x: 66, y: -14, rot: 3.02, v: .8, ph: 2 }, { legion: P, role: 'main', x: 50, y: -66, rot: 2.70, v: .8, ph: .3 }, { legion: P, role: 'main', x: 104, y: -48, rot: 3.10, v: .8, ph: 1.1 }, { legion: P, role: 'front', x: 34, y: 40, rot: 3.42, v: .9, ph: 2.5 }, { legion: P, role: 'main', x: 82, y: 32, rot: 3.24, v: .8, ph: 3.3 }, { legion: P, role: 'back', x: 116, y: 66, rot: 3.18, v: .8, ph: .8 }, { legion: P, role: 'front', x: 40, y: 82, rot: 3.02, v: .9, ph: 1.9 }, { legion: P, role: 'main', x: 74, y: 98, rot: 3.30, v: .8, ph: 4.4 }];
        fx.wreck.push([-6, -14, 26, 13], [16, 18, 16, 9]); fx.arrows.push([[60, -14, 4], [-36, 12, 2], 26, {}], [[36, 40, 3], [-60, 56, 2], 22, {}], [[-92, 20, 3], [30, 40, 3], 18, {}]); fx.splash.push([-24, -30, 3.2]);
        return { view: { scale: 7.4, cx: 0, cy: 4 }, sea: { deep: [18, 84, 118], light: [64, 150, 172], chop: .8, wind: 1.3 }, wind: .5, ships, fx };
    },
    // 663 年：唐军大船夹岸列阵，倭船争进，艨艟四出放火
    baekgang(r) {
        const T = '封建时代中原军团', W = '封建时代平安军团', fx = FX(); const ships = [
            { legion: T, role: 'flag', x: -58, y: -14, rot: .06, v: .35, ph: 1 }, { legion: T, id: 'doujian', x: -46, y: -62, rot: .24, v: .5, ph: 2 }, { legion: T, id: 'louchuan', x: -92, y: -58, rot: .12, v: .4, ph: .5 }, { legion: T, role: 'main', x: -50, y: 34, rot: -.10, v: .5, ph: 3 }, { legion: T, id: 'louchuan', x: -94, y: 44, rot: -.12, v: .4, ph: 1.7 }, { legion: T, role: 'front', x: -4, y: -40, rot: .34, v: 1, ph: .7 }, { legion: T, role: 'front', x: 2, y: 22, rot: -.22, v: 1, ph: 2.6 }, { legion: T, role: 'back', x: -36, y: 66, rot: -.20, v: .6, ph: 4 }, { legion: T, role: 'front', x: 16, y: 58, rot: -.40, v: 1, ph: 5 },
            { legion: W, role: 'flag', x: 82, y: -6, rot: 3.10, v: .4, ph: 1 }, { legion: W, role: 'main', x: 30, y: -52, rot: 2.9, v: .2, ph: 2, roll: .14, sink: .35 }, { legion: W, role: 'main', x: 36, y: -14, rot: 3.3, v: .3, ph: 3 }, { legion: W, role: 'main', x: 40, y: 12, rot: 2.95, v: .4, ph: 4 }, { legion: W, role: 'front', x: 60, y: -36, rot: 3.02, v: .7, ph: 1 }, { legion: W, role: 'front', x: 44, y: 42, rot: 3.5, v: .3, ph: 5, roll: -.12, sink: .3 }, { legion: W, role: 'main', x: 68, y: 26, rot: 3.2, v: .7, ph: .2 }, { legion: W, role: 'main', x: 72, y: 56, rot: 3.36, v: .7, ph: 2 }, { legion: W, role: 'back', x: 102, y: 38, rot: 3.12, v: .6, ph: 2.2 }, { legion: W, role: 'main', x: 66, y: -66, rot: 2.86, v: .7, ph: 3.1 }, { legion: W, role: 'main', x: 100, y: -46, rot: 3.05, v: .7, ph: 3.8 }, { legion: W, role: 'front', x: 98, y: 72, rot: 3.3, v: .7, ph: .9 }];
        const fl = []; fx.arrows.push([[-44, -14, 12], [36, -14, 2], 34, { fire: fl }], [[-40, 34, 5], [44, 42, 2], 26, { fire: fl }], [[-40, -60, 5], [32, -52, 2], 22, {}], [[80, -4, 5], [0, 20, 2], 16, {}]); fx.flames = fl; fx.burn.push([[30, -52, 1.6], 4, 1.05, 2.9, 14], [[44, 42, 1.4], 4, 1, 3.5, 13], [[37, -13, 1.4], 2, .7, 3.3, 7]); fx.wreck.push([32, -34, 18, 10], [30, 34, 18, 10]);
        return { view: { scale: 7.9, cx: 4, cy: 0 }, sea: { deep: [46, 88, 92], light: [104, 136, 120], chop: .55, wind: 1.0 }, wind: .35, ships, fx };
    },
    // 1340 年：英军柯克船顺风压下来，弓手从船楼往下射，再跳帮
    sluys(r) {
        const E = '城堡时代英格兰军团', F = '城堡时代法兰西骑士军团', fx = FX(); const ships = [
            { legion: E, role: 'flag', x: -54, y: -6, rot: .10, v: .9 }, { legion: E, role: 'main', x: -36, y: -46, rot: .16, v: .9 }, { legion: E, role: 'back', x: -78, y: -40, rot: .05, v: 1 }, { legion: E, role: 'main', x: -10, y: 22, rot: -.10, v: .3 }, { legion: E, role: 'front', x: -58, y: 34, rot: -.06, v: 1, ph: 2 }, { legion: E, role: 'main', x: -88, y: 14, rot: .02, v: 1 }, { legion: E, role: 'back', x: -34, y: 62, rot: -.12, v: .9 }, { legion: E, role: 'main', x: -84, y: 62, rot: 0, v: 1 },
            { legion: F, role: 'flag', x: 44, y: -14, rot: 3.05, v: .2 }, { legion: F, role: 'back', x: 6, y: -44, rot: 3.0, v: .15, opt: { fell: [0] } }, { legion: F, role: 'back', x: 14, y: 14, rot: 3.02, v: .15 }, { legion: F, role: 'main', x: 58, y: 22, rot: 3.2, v: .7, ph: 1 }, { legion: F, role: 'main', x: 66, y: -48, rot: 3.05, v: .6, ph: 3 }, { legion: F, role: 'front', x: 26, y: 50, rot: 3.3, v: .7, ph: 2 }, { legion: F, role: 'back', x: 88, y: -4, rot: 3.1, v: .3 }, { legion: F, role: 'back', x: 74, y: 56, rot: 3.18, v: .3 }, { legion: F, role: 'flag', x: 96, y: 34, rot: 3.1, v: .2 }];
        fx.arrows.push([[-50, -6, 9], [40, -14, 7], 40, {}], [[-34, -44, 9], [6, -44, 5], 26, { u0: .1 }], [[-32, 60, 8], [26, 50, 3], 28, {}], [[42, -14, 9], [-36, -4, 5], 18, { bolt: true, arc: .08 }]); fx.wreck.push([2, -30, 12, 8], [0, 34, 10, 7]);
        return { view: { scale: 8.6, cx: 2, cy: 2 }, sea: { deep: [40, 78, 92], light: [92, 128, 128], chop: .9, wind: .5 }, wind: .45, ships, fx };
    },
    // 1597 年：急流里十三艘板屋船横着挡住海口，龟船未必在场，样图不放
    myeongnyang(r) {
        const K = '帝国时代朝鲜军团', J = '帝国时代武家军团', fx = FX(); const ships = [
            { legion: K, role: 'flag', x: -34, y: -10, rot: .92, v: .3, ph: 1 }, { legion: K, role: 'main', x: -56, y: -48, rot: .86, v: .3, ph: 2 }, { legion: K, role: 'main', x: -58, y: 24, rot: .74, v: .3, ph: 3 }, { legion: K, role: 'main', x: -94, y: -18, rot: .62, v: .3, ph: 1.4 }, { legion: K, role: 'back', x: -98, y: 52, rot: .5, v: .4, ph: .4 }, { legion: K, role: 'back', x: -42, y: 62, rot: .64, v: .3, ph: 2.2 },
            { legion: J, role: 'flag', x: 78, y: -14, rot: 3.05, v: .5, ph: 1 }, { legion: J, role: 'main', x: 20, y: -26, rot: 2.92, v: .2, ph: 2, roll: .22, sink: .7 }, { legion: J, role: 'main', x: 24, y: 8, rot: 3.3, v: .6, ph: 3 }, { legion: J, role: 'main', x: 34, y: -56, rot: 2.95, v: .7, ph: 1.1 }, { legion: J, role: 'main', x: 44, y: 28, rot: 3.2, v: .7, ph: .5 }, { legion: J, role: 'front', x: 4, y: 30, rot: 3.5, v: .9, ph: 2 }, { legion: J, role: 'front', x: 12, y: -44, rot: 2.7, v: .9, ph: 1.6 }, { legion: J, role: 'front', x: 26, y: 52, rot: 3.4, v: .9, ph: .1 }, { legion: J, role: 'main', x: 62, y: 54, rot: 3.3, v: .8, ph: 4 }, { legion: J, role: 'back', x: 66, y: -48, rot: 3.0, v: .8, ph: 2 }, { legion: J, role: 'back', x: 98, y: 30, rot: 3.16, v: .8, ph: 3 }, { legion: J, role: 'back', x: 98, y: 62, rot: 3.2, v: .8, ph: 5 }, { legion: J, role: 'back', x: 100, y: -52, rot: 3.05, v: .8, ph: .2 }, { legion: J, role: 'front', x: 50, y: 2, rot: 3.1, v: .9, ph: 5.5 }];
        for (const [i, k] of [[0, -.62], [0, -.4], [0, -.18], [0, .04], [0, .26], [0, .48], [1, -.5], [1, -.2], [1, .1], [1, .4], [2, -.4], [2, -.1], [2, .2]]) { const s = ships[i], a = s.rot, sd = -1; fx.muz.push([[s.x + Math.cos(a) * k * 16 - Math.sin(a) * 4.8 * sd, s.y + Math.sin(a) * k * 16 + Math.cos(a) * 4.8 * sd, 3.4], a + sd * PI / 2, 1.15]); }
        fx.burn.push([[21, -26, 4], 4, 1.05, 2.92, 13]); fx.arrows.push([[40, 8, 5], [-34, -8, 6], 20, {}], [[-32, -8, 7], [30, 10, 4], 22, {}]); fx.splash.push([8, -8, 6], [40, -34, 7], [16, 20, 5]); fx.wreck.push([14, -14, 24, 11], [2, 12, 10, 7]);
        const g = (x, y) => { const a = Math.atan2(y + 4 - 72 * 0, x - 4), d = Math.hypot(x - 2, y - 10); return d; };
        return { view: { scale: 8.3, cx: 2, cy: 0 }, sea: { deep: [28, 82, 92], light: [84, 142, 140], chop: 1.25, wind: .25 }, wind: .3, ships, fx, eddies: [[-14, 44, 9], [4, -6, 7], [-20, -62, 8]] };
    },
    // 1805 年：英军分两路顺风切进联合舰队的长列，舷侧齐射
    trafalgar(r) {
        const B = '帝国时代大不列颠军团', F = '帝国时代法兰西军团', S = '帝国时代西班牙方阵军团', fx = FX(); const ships = [
            { legion: B, role: 'flag', x: -6, y: 10, rot: .14, v: .6 }, { legion: B, role: 'flag', x: -78, y: 2, rot: .10, v: .7 }, { legion: B, role: 'flag', x: -146, y: -8, rot: .10, v: .7 }, { legion: B, role: 'main', x: -96, y: 74, rot: -.06, v: .7 }, { legion: B, role: 'flag', x: -20, y: 86, rot: .02, v: .6 }, { legion: B, role: 'main', x: -110, y: -66, rot: .16, v: .8 },
            { legion: F, role: 'flag', x: 32, y: -44, rot: -1.38, v: .5 }, { legion: F, role: 'flag', x: 50, y: 40, rot: -1.50, v: .4, opt: { fell: [0] } }, { legion: S, id: 'liner', x: 62, y: 116, rot: -1.62, v: .4 }, { legion: F, role: 'main', x: 112, y: -14, rot: -1.72, v: .5 }, { legion: F, role: 'flag', x: 128, y: 70, rot: -1.64, v: .5 }, { legion: S, id: 'frigate', x: 104, y: -92, rot: -1.5, v: .5 }];
        const side = (s, sd, n, z, b, k0 = -.72, k1 = .6) => { for (let i = 0; i < n; i++) { const k = k0 + (k1 - k0) * i / (n - 1), a = s.rot, l = 27; fx.muz.push([[s.x + Math.cos(a) * k * l - Math.sin(a) * b * sd, s.y + Math.sin(a) * k * l + Math.cos(a) * b * sd, z], a + sd * PI / 2, 1.5]); } };
        side(ships[0], 1, 9, 3, 7); side(ships[0], -1, 9, 3, 7); side(ships[7], -1, 8, 3, 7); side(ships[6], -1, 7, 3, 7); side(ships[4], -1, 6, 3, 7);
        fx.splash.push([-34, -30, 9], [-46, 42, 8], [10, -80, 8]); fx.burn.push([[50, 44, 6], 3, 1.3, 1.6, 12]); fx.wreck.push([30, 24, 22, 13]);
        return { view: { scale: 5.3, cx: -4, cy: 8 }, sea: { deep: [26, 74, 106], light: [72, 130, 152], chop: 1.35, wind: .35 }, wind: .35, ships, fx };
    },
};
export async function draw(name, file, W = 1920, H = 1080, ss = 2) {
    const r = rng(name.length * 977 + 5), sc = SCENES[name](r), view = { w: W, h: H, ss, shadow: 3200, ...sc.view, scale: sc.view.scale * W / 1920 }, m = new Mesh(), hx = W / view.scale / 2 + 30, hy = H / view.scale / YK / 2 + 30, placed = sc.ships.map(q => placeShip(m, q, sc.wind));
    const f0 = foamMap(placed, [view.cx - hx, view.cy - hy, view.cx + hx, view.cy + hy + 20]), foam = (x, y) => { let f = f0(x, y); for (const [ex, ey, R] of sc.eddies ?? []) { const dx = x - ex, dy = y - ey, d = Math.hypot(dx, dy) / R; if (d < 1.5) f = Math.max(f, Math.pow(Math.abs(Math.sin(Math.atan2(dy, dx) + d * 5.2)), 6) * (1 - sm(.7, 1.5, d)) * .7); } return f; };
    for (const [a, b, n, o] of sc.fx.arrows) volley(m, a, b, n, r, o); for (const [x, y, n, s] of sc.fx.wreck) wreck(m, x, y, n, r, s);
    const img = render(m, view, { sea: makeSea({ t: .3, ...sc.sea, foam }) }), O = new Over(img, view);
    for (const [x, y, h] of sc.fx.splash) O.splash([x, y, 0], h, x * .37 + y); for (const [p, n, k, al, sp] of sc.fx.burn) O.burn(p, n, k, p[0] * .13 + 3, sc.wind, r, al, sp); for (const [p, d, k] of [...sc.fx.muz].sort((a, b) => a[0][1] - b[0][1])) O.muzzle(p, d, k, p[0] * .31 + p[1] * .17, sc.wind); for (const f of sc.fx.flames) O.flame([f[0], f[1], f[2]], 1.0, .5, f[0]);
    await sharp(img.data, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 92 }).toFile(file); return m.n;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const t = performance.now(), [n, f, w, h, s] = process.argv.slice(2), k = await draw(n, f, +(w ?? 1920), +(h ?? 1080), +(s ?? 2)); console.log(n, k, '面', ((performance.now() - t) / 1000).toFixed(1) + ' 秒'); }
