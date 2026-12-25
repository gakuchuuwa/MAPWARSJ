/**
 * 造船底层：只管三角面，不碰画布，网页和命令行都能用。
 *   坐标（米）：x 朝船头、y 朝右舷、z 朝上，水面 z＝0。
 *   每个顶点带 位置3、法线3、颜色3、贴花(u,v)、花样编号。
 */
export const PI = Math.PI, TAU = PI * 2;
export const mul = (c, m) => [c[0] * m, c[1] * m, c[2] * m];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const strSeed = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
export const hash = (x, y, s = 0) => { let v = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041); v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
export const noise = (x, y, s = 0) => { const i = Math.floor(x), j = Math.floor(y), f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j); return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j + 1, s) * (1 - u) + hash(i + 1, j + 1, s) * u) * v; };
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, fbm = (x, y, s) => noise(x, y, s) * .55 + noise(x * 2.1, y * 2.1, s + 1) * .3 + noise(x * 4.3, y * 4.3, s + 2) * .15;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** 花样：0 素面 1 船壳板（横缝）2 甲板（顺缝）3 布帆 4 硬帆（竹篾横条）5 席、草、芦苇 6 瓦 7 金属 8 皮 9 布旗 10 龟甲 11 破帆 */
export const M = { plain: 0, plank: 1, deck: 2, cloth: 3, batten: 4, mat: 5, tile: 6, metal: 7, hide: 8, flag: 9, scute: 10, torn: 11 };

export class Mesh {
    constructor() { this.v = []; this.n = 0; }
    vert(p, n, c, u, v, m) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], u, v, m); }
    tri(a, b, c, col, m = 0, na, nb, nc, ua = [0, 0], ub = [0, 0], uc = [0, 0], cb = col, cc = col) {
        const f = na ? null : norm(cross(sub(b, a), sub(c, a)));
        this.vert(a, na || f, col, ua[0], ua[1], m); this.vert(b, nb || f, cb, ub[0], ub[1], m); this.vert(c, nc || f, cc, uc[0], uc[1], m); this.n++;
    }
    quad(a, b, c, d, col, m = 0, U = 1, V = 1) { this.tri(a, b, c, col, m, 0, 0, 0, [0, 0], [U, 0], [U, V]); this.tri(a, c, d, col, m, 0, 0, 0, [0, 0], [U, V], [0, V]); }
    /** 曲面：fn(i/nu, j/nv) → 点；法线取平滑值。col 可以是函数 (u,v)→颜色 */
    grid(fn, nu, nv, col, m = 0, US = 1, VS = 1) {
        const P = [], N = [], C = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(fn(i / nu, j / nv)); C.push(typeof col === 'function' ? col(i / nu, j / nv) : col); }
        const at = (i, j) => P[Math.min(nv, Math.max(0, j)) * (nu + 1) + Math.min(nu, Math.max(0, i))];
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) N.push(norm(cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1)))));
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
            const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1, c = d + 1, uv = k => [(k % (nu + 1)) / nu * US, Math.floor(k / (nu + 1)) / nv * VS];
            this.tri(P[a], P[b], P[c], C[a], m, N[a], N[b], N[c], uv(a), uv(b), uv(c), C[b], C[c]); this.tri(P[a], P[c], P[d], C[a], m, N[a], N[c], N[d], uv(a), uv(c), uv(d), C[c], C[d]);
        }
    }
    /** 方杆：两点之间，r 半宽 */
    beam(a, b, r, col, r2 = r, m = 0) {
        const d = norm(sub(b, a)), h = Math.abs(d[2]) > .9 ? [1, 0, 0] : [0, 0, 1], s = norm(cross(d, h)), t = norm(cross(s, d)), q = (p, i, w) => { const e = i * PI / 2 + PI / 4, c = Math.cos(e) * w * 1.414, k = Math.sin(e) * w * 1.414; return [p[0] + s[0] * c + t[0] * k, p[1] + s[1] * c + t[1] * k, p[2] + s[2] * c + t[2] * k]; };
        const L = Math.hypot(...sub(b, a)); for (let i = 0; i < 4; i++) this.quad(q(a, i, r), q(b, i, r2), q(b, i + 1, r2), q(a, i + 1, r), col, m, L, r * 2);
        this.quad(q(b, 0, r2), q(b, 1, r2), q(b, 2, r2), q(b, 3, r2), col, m); this.quad(q(a, 0, r), q(a, 1, r), q(a, 2, r), q(a, 3, r), col, m);
    }
    /** 圆杆 */
    cyl(a, b, r, col, r2 = r, n = 8, m = 0, cap = true) {
        const d = norm(sub(b, a)), h = Math.abs(d[2]) > .9 ? [1, 0, 0] : [0, 0, 1], s = norm(cross(d, h)), t = norm(cross(s, d)), dir = i => { const e = i / n * TAU, c = Math.cos(e), k = Math.sin(e); return [s[0] * c + t[0] * k, s[1] * c + t[1] * k, s[2] * c + t[2] * k]; }, at = (p, v, w) => [p[0] + v[0] * w, p[1] + v[1] * w, p[2] + v[2] * w], L = Math.hypot(...sub(b, a));
        for (let i = 0; i < n; i++) { const u = dir(i), v = dir(i + 1); this.tri(at(a, u, r), at(b, u, r2), at(b, v, r2), col, m, u, u, v, [0, i / n * 4], [L, i / n * 4], [L, (i + 1) / n * 4]); this.tri(at(a, u, r), at(b, v, r2), at(a, v, r), col, m, u, v, v, [0, i / n * 4], [L, (i + 1) / n * 4], [0, (i + 1) / n * 4]); if (cap) { this.tri(b, at(b, u, r2), at(b, v, r2), col, m); this.tri(a, at(a, u, r), at(a, v, r), col, m); } }
    }
    /** 沿折线的圆管（船首像、藤索、芦苇捆） */
    tube(P, R, col, n = 7, m = 0) { for (let i = 0; i + 1 < P.length; i++) this.cyl(P[i], P[i + 1], Array.isArray(R) ? R[i] : R, typeof col === 'function' ? col(i / (P.length - 1)) : col, Array.isArray(R) ? R[i + 1] : R, n, m, i === 0 || i === P.length - 2); }
    /** 长方块：中心、长宽高、绕竖轴转角 */
    box(x, y, z, l, w, h, col, rot = 0, m = 0, top = col, tm = m) {
        const C = Math.cos(rot), S = Math.sin(rot), q = (u, v, k) => [x + u * l / 2 * C - v * w / 2 * S, y + u * l / 2 * S + v * w / 2 * C, z + k * h];
        this.quad(q(-1, -1, 0), q(1, -1, 0), q(1, -1, 1), q(-1, -1, 1), col, m, l, h); this.quad(q(-1, 1, 0), q(1, 1, 0), q(1, 1, 1), q(-1, 1, 1), col, m, l, h);
        this.quad(q(-1, -1, 0), q(-1, 1, 0), q(-1, 1, 1), q(-1, -1, 1), col, m, w, h); this.quad(q(1, -1, 0), q(1, 1, 0), q(1, 1, 1), q(1, -1, 1), col, m, w, h);
        this.quad(q(-1, -1, 1), q(1, -1, 1), q(1, 1, 1), q(-1, 1, 1), top, tm, l, w);
    }
    ball(x, y, z, r, col, n = 6, m = 0, kz = 1) { this.grid((u, v) => { const a = u * TAU, b = (v - .5) * PI; return [x + Math.cos(a) * Math.cos(b) * r, y + Math.sin(a) * Math.cos(b) * r, z + Math.sin(b) * r * kz]; }, n, Math.max(3, n >> 1), col, m); }
    disc(p, nrm, r, col, m = 0, n = 10, boss) { const d = norm(nrm), h = Math.abs(d[2]) > .9 ? [1, 0, 0] : [0, 0, 1], s = norm(cross(d, h)), t = norm(cross(s, d)), q = (i, w) => { const e = i / n * TAU; return [p[0] + (s[0] * Math.cos(e) + t[0] * Math.sin(e)) * w, p[1] + (s[1] * Math.cos(e) + t[1] * Math.sin(e)) * w, p[2] + (s[2] * Math.cos(e) + t[2] * Math.sin(e)) * w]; }, o = [p[0] + d[0] * r * .16, p[1] + d[1] * r * .16, p[2] + d[2] * r * .16]; for (let i = 0; i < n; i++) { const c = Array.isArray(col[0]) ? col[i % col.length] : col; this.tri(o, q(i, r), q(i + 1, r), c, m); } if (boss) this.ball(o[0], o[1], o[2], r * .26, boss, 5); }
    /** 把另一块网格搬进来：缩放、转、挪 */
    add(o, { x = 0, y = 0, z = 0, rot = 0, pitch = 0, roll = 0, k = 1 } = {}) {
        const cy = Math.cos(rot), sy = Math.sin(rot), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
        const R = (a, b, c) => { let y1 = b * cr - c * sr, z1 = b * sr + c * cr, x1 = a; const x2 = x1 * cp - z1 * sp, z2 = x1 * sp + z1 * cp; return [x2 * cy - y1 * sy, x2 * sy + y1 * cy, z2]; };
        for (let i = 0; i < o.v.length; i += 12) { const p = R(o.v[i] * k, o.v[i + 1] * k, o.v[i + 2] * k), n = R(o.v[i + 3], o.v[i + 4], o.v[i + 5]); this.v.push(p[0] + x, p[1] + y, p[2] + z, n[0], n[1], n[2], o.v[i + 6], o.v[i + 7], o.v[i + 8], o.v[i + 9], o.v[i + 10], o.v[i + 11]); }
        this.n += o.n; return this;
    }
}
