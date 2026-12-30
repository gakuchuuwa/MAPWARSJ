/** 一座城的通用骨架：城形、街道、城墙、沿街摆屋、种树。各文化的差别全在 cultures.mjs 里给参数。 */
import { Field, FACE, hash, noise, sm, rng, strSeed, sdPoly, segDist } from './field.mjs';
export { FACE, hash, noise, sm };
const PI = Math.PI, TAU = PI * 2;
const mul = (c, m) => [c[0] * m, c[1] * m, c[2] * m];
export const pick = (list, q) => { let s = 0; for (const e of list) s += e[1]; q *= s; for (const e of list) { q -= e[1]; if (q <= 0) return e[0]; } return list[0][0]; };

// ── 城形 ──
export const rect = (hw, hh, ch = 0) => ch ? [[-hw + ch, -hh], [hw - ch, -hh], [hw, -hh + ch], [hw, hh - ch], [hw - ch, hh], [-hw + ch, hh], [-hw, hh - ch], [-hw, -hh + ch]] : [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
export const ring = (rx, ry = rx, n = 36, a0 = 0) => Array.from({ length: n }, (_, i) => [Math.cos(a0 + i / n * TAU) * rx, Math.sin(a0 + i / n * TAU) * ry]);
export const blob = (rx, ry, n, irr, r) => Array.from({ length: n }, (_, i) => { const a = (i + (r() - .5) * .5) / n * TAU, k = 1 - irr * r(); return [Math.cos(a) * rx * k, Math.sin(a) * ry * k]; });
export const turn = (P, a) => P.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
export const shift = (P, dx, dy) => P.map(([x, y]) => [x + dx, y + dy]);
/** 棱堡城：正多边形每个角伸出一个箭头 */
export const star = (r, n, out = 1.28, a0 = 0) => { const P = []; for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, p = (rr, da) => P.push([Math.cos(a + da) * rr, Math.sin(a + da) * rr]), w = TAU / n; p(r * .93, -w * .26); p(r * 1.03, -w * .17); p(r * out, 0); p(r * 1.03, w * .17); p(r * .93, w * .26); } return P; };

export const DIM = { big_city: { R: 55, W: 168, H: 160 }, medium_city: { R: 48, W: 148, H: 142 }, small_city: { R: 38, W: 120, H: 118 }, stockade: { R: 30, W: 98, H: 98 }, pass: { R: 44, W: 136, H: 132 }, fort: { R: 40, W: 136, H: 132 }, village: { R: 14, W: 54, H: 50 } };

export class Town {
    constructor(type, seed) {
        this.type = type; const d = DIM[type]; this.R = d.R; this.F = new Field(d.W, d.H); this.rnd = rng(strSeed(seed)); this.seed = strSeed(seed) & 0xffff;
        this.rank = { big_city: 3, medium_city: 2, small_city: 1, stockade: 0, pass: 0, fort: 0 }[type]; this.res = []; this.streets = []; this.gates = []; this.loop = ring(d.R);
    }
    sd(x, y) { return sdPoly(x, y, this.loop); }
    reserve(x, y, hw, hh = hw, rot = 0) { this.res.push([x, y, hw, hh, Math.cos(rot), Math.sin(rot)]); }
    reserved(x, y) { for (const [a, b, hw, hh, C, S] of this.res) { const dx = x - a, dy = y - b; if (Math.abs(dx * C + dy * S) < hw && Math.abs(-dx * S + dy * C) < hh) return true; } return false; }
    streetD(x, y) { let d = 1e9; for (const s of this.streets) d = Math.min(d, segDist(x, y, s.a, s.b) - s.w); return d; }
    street(a, b, w = 1, kind = 'road') { this.streets.push({ a, b, w, kind }); }
    path(P, w = 1, kind = 'road', closed = false) { for (let i = 0; i < P.length - (closed ? 0 : 1); i++) this.street(P[i], P[(i + 1) % P.length], w, kind); }

    // ── 街道格局 ──
    grid(cols, rows, w = .9, rot = 0, main = 1.5) { const L = 2 * this.R, C = Math.cos(rot), S = Math.sin(rot), t = (u, v) => [u * C - v * S, u * S + v * C]; for (const u of cols) this.street(t(u, -L), t(u, L), u === 0 ? main : w); for (const v of rows) this.street(t(-L, v), t(L, v), v === 0 ? main : w); }
    radial(n, a0 = 0, rings = [], w = .9, r0 = 0) { for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; this.street([Math.cos(a) * r0, Math.sin(a) * r0], [Math.cos(a) * this.R * 1.3, Math.sin(a) * this.R * 1.3], w); } for (const q of rings) { const P = Array.isArray(q) ? ring(q[0], q[1], 28) : ring(q, q, 28); this.path(P, w * .85, 'road', true); } }
    /** 自然长成的街：从中心弯弯曲曲通到各城门，再加几条横向小巷 */
    organic(center, angles, alleys = 6, w = .9) {
        const r = this.rnd, ends = [];
        for (const a of angles) { const P = [center]; let q = [...center]; const n = 6, L = this.R * 1.15; for (let i = 1; i <= n; i++) { const k = i / n * L, b = a + (r() - .5) * .34 * (1 - i / n); q = [center[0] * (1 - i / n) + Math.cos(b) * k, center[1] * (1 - i / n) + Math.sin(b) * k]; P.push(q); } this.path(P, w * 1.15); ends.push(P); }
        for (let i = 0; i < alleys; i++) { const A = ends[i % ends.length], B = ends[(i + 1) % ends.length], k = 2 + (i / ends.length | 0) * 1.6, p = A[Math.min(5, k | 0)], q = B[Math.min(5, (k + r() * 1.4) | 0)], m = [(p[0] + q[0]) / 2 * 1.16 + (r() - .5) * 5, (p[1] + q[1]) / 2 * 1.16 + (r() - .5) * 5]; this.path([p, m, q], w * .72); }
    }

    // ── 地面 ──
    soil(col, { wear = 7, inner = .95, wild = 0, pave = null } = {}) {
        const s = this.seed;
        this.F.ground((x, y) => {
            const d = this.sd(x, y), n = noise(x / 5, y / 5, s) * .6 + noise(x / 1.8, y / 1.8, s + 1) * .4; let a = d < 0 ? inner - wild * n : Math.max(0, 1 - (d + n * wear * .9 - 1) / wear) * Math.min(.74, inner - wild * n * .6);
            const m = .82 + .30 * n; let c = col, st = 0;
            if (pave && d < 1) { let q = 1e9; for (const t of this.streets) if (t.kind === 'road') q = Math.min(q, segDist(x, y, t.a, t.b) - t.w); st = 1 - sm(q, -.25, .35); if (st > 0) { c = [col[0] + (pave[0] - col[0]) * st, col[1] + (pave[1] - col[1]) * st, col[2] + (pave[2] - col[2]) * st]; a = Math.max(a, st * .96); } }
            return a > 0 ? [c[0] * m, c[1] * m, c[2] * m, a] : null;
        });
    }
    /** 城门外的土路，走到远处淡掉 */
    exits(col, len = 17) { for (const g of this.gates) { const [x, y] = g.p, [nx, ny] = g.n, b = (hash(x * 7, y * 7) - .5) * 5; this.F.ground((X, Y) => { const t = (X - x) * nx + (Y - y) * ny; if (t < -1 || t > len) return null; const q = Math.abs(-(X - x) * ny + (Y - y) * nx - b * (t / len) ** 2) + (noise(X / 2, Y / 2, 3) - .5) * 1.0; const a = (1 - sm(q, .6, 1.8)) * (1 - sm(t, len * .3, len)) * .85; return a > 0 ? [col[0], col[1], col[2], a] : null; }, x + nx * len / 2, y + ny * len / 2, len, len); } }
    /** 水面；伸到城外的部分慢慢淡掉，好和地图上真的河海接上 */
    water(P, col = [66, 104, 108], a = .93) { this.F.ground((x, y) => { const d = sdPoly(x, y, P); if (d > 0) return null; const k = a * (1 - sm(this.sd(x, y) + (noise(x / 4, y / 4, 8) - .5) * 5, 2, 14)); return -d < .55 ? [col[0] + 34, col[1] + 22, col[2] - 8, k] : [col[0], col[1], col[2], k]; }); }
    moat(gap = 2.4, w = 2.2, col = [64, 102, 106], loop = this.loop, bridges = true) {
        const s = this.seed; this.F.ground((x, y) => { const d = sdPoly(x, y, loop) - gap, ww = w + noise(x / 6, y / 6, s) * .5; if (d < 0 || d > ww) return null; if (bridges) for (const g of this.gates) { const t = -(x - g.p[0]) * g.n[1] + (y - g.p[1]) * g.n[0], q = (x - g.p[0]) * g.n[0] + (y - g.p[1]) * g.n[1]; if (Math.abs(t) < 1.7 && q > -2) return null; } const e = Math.min(d, ww - d) < .42; return e ? [col[0] + 40, col[1] + 26, col[2] - 12, .92] : [col[0], col[1], col[2], .94]; });
    }
    canals(col = [70, 108, 110]) { for (const t of this.streets) if (t.kind === 'canal') { const L = Math.hypot(t.b[0] - t.a[0], t.b[1] - t.a[1]), cx = (t.a[0] + t.b[0]) / 2, cy = (t.a[1] + t.b[1]) / 2; this.F.ground((x, y) => { if (this.sd(x, y) > 1.6) return null; const d = segDist(x, y, t.a, t.b); return d > t.w ? null : d > t.w - .4 ? [150, 144, 124, .95] : [col[0], col[1], col[2], .95]; }, cx, cy, L / 2 + 3, L / 2 + 3); } }
    plaza(x, y, hw, hh, rot, col, a = .97, stripe = 0) { const C = Math.cos(rot), S = Math.sin(rot); this.reserve(x, y, hw, hh, rot); this.F.ground((X, Y) => { const u = (X - x) * C + (Y - y) * S, v = -(X - x) * S + (Y - y) * C; if (Math.abs(u) > hw || Math.abs(v) > hh) return null; const m = (.93 + .12 * noise(X, Y, 4)) * (stripe && (((u / stripe) % 1 + 1) % 1 < .12 || ((v / stripe) % 1 + 1) % 1 < .12) ? .88 : 1); return [col[0] * m, col[1] * m, col[2] * m, a]; }, x, y, hw + hh, hw + hh); }
    disc(x, y, r, col, a = .95) { this.reserve(x, y, r, r); this.F.ground((X, Y) => { const d = Math.hypot(X - x, Y - y) - r + (noise(X, Y, 6) - .5) * .7; if (d > 0) return null; const m = .92 + .14 * noise(X * 1.2, Y * 1.2, 4); return [col[0] * m, col[1] * m, col[2] * m, a]; }, x, y, r + 1, r + 1); }

    // ── 城门与城墙 ──
    gateAt(a, loop = this.loop) { const dx = Math.cos(a), dy = Math.sin(a); let best = null; for (let i = 0; i < loop.length; i++) { const p = loop[i], q = loop[(i + 1) % loop.length], ex = q[0] - p[0], ey = q[1] - p[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue; const t = (p[0] * ey - p[1] * ex) / den, s = Math.abs(ex) > Math.abs(ey) ? (dx * t - p[0]) / ex : (dy * t - p[1]) / ey; if (t > 0 && s >= -1e-6 && s <= 1 + 1e-6 && (!best || t > best.t)) { const L = Math.hypot(ex, ey); let n = [ey / L, -ex / L]; if (n[0] * dx + n[1] * dy < 0) n = [-n[0], -n[1]]; best = { t, p: [dx * t, dy * t], n, r: Math.atan2(ey, ex) }; } } return best; }
    setGates(angles) { this.gates = angles.map(a => this.gateAt(a)).filter(Boolean); return this; }
    /** 一段墙。o: t 厚 h 高 c 色 f 立面花样 fc 立面色 top 'cren'|'walk'|'stake'|'bank'|'none' */
    wallSeg(a, b, o) {
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) return; const r = Math.atan2(b[1] - a[1], b[0] - a[0]), t = o.t, h = o.h, c = o.c, top = o.top ?? 'cren', c2 = o.c2;
        this.F.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2 + (top === 'bank' ? t / 2 : t * .4), t / 2, r, (u, v, x, y) => {
            const e = t / 2 - Math.abs(v), n = noise(x * 1.9, y * 1.9, 5);
            if (top === 'bank') { const k = Math.min(1, e / (t * .34)) * h * (.9 + .2 * n), g = c2 ?? c, w = e > t * .38 ? 1 : 0; return [k, (w ? c[0] : g[0]) * (.86 + .28 * n), (w ? c[1] : g[1]) * (.86 + .28 * n), (w ? c[2] : g[2]) * (.86 + .28 * n)]; }
            if (top === 'stake') { const k = (((x + y) * 1.45 % 1) + 1) % 1, m = k < .30 ? .58 : .86 + .3 * n; return [h + (k < .3 ? -.5 : .3 * n), c[0] * m, c[1] * m, c[2] * m]; }
            const par = e < .36, cren = top === 'cren' && par && (((u * .95 % 1) + 1) % 1) < .42, m = (par ? 1.10 : .90) * (.88 + .24 * n), k = c2 && !par ? c2 : c;
            return [h + (par && top !== 'none' ? (cren ? .05 : .7) : 0), k[0] * m, k[1] * m, k[2] * m];
        }, { c: o.fc ?? mul(c, .96), p: top === 'stake' ? FACE.stake : o.f ?? FACE.brick });
    }
    tower(x, y, s, h, o) { // o: c, shape round|square, roof null|hip|cone|dome|flat, rc
        const c = o.c, rd = o.shape === 'round', face = { c: o.fc ?? mul(c, .97), p: o.f ?? FACE.brick };
        this.F.box(x, y, s / 2, s / 2, rd ? 0 : o.rot ?? 0, (u, v) => { const e = rd ? s / 2 - Math.hypot(u, v) : s / 2 - Math.max(Math.abs(u), Math.abs(v)); if (e < 0) return null; const p = e < .38, m = p ? 1.12 : .90; return [h + (p ? .6 : 0), c[0] * m, c[1] * m, c[2] * m]; }, face);
        if (o.roof === 'cone') this.cone(x, y, s / 2 + .25, h + .4, s * (o.rk ?? .8), o.rc); else if (o.roof === 'dome') this.dome(x, y, s * .42, h + .3, o.rc); else if (o.roof === 'hip') this.roof(x, y, s * .92, s * .86, o.rot ?? 0, h + .9, s * .34, o.rc, 'hip', { c: mul(c, .9), p: FACE.columns });
    }
    gatehouse(g, o) { // o: w 宽 d 深 h 高 c 墙色 roof 屋顶色 kind hip|flat|twin|gable|arch
        const { p: [x, y], r, n } = g, w = o.w ?? 7, d = o.d ?? 4.4, h = o.h, c = o.c, face = { c: o.fc ?? mul(c, .97), p: FACE.gate };
        this.F.box(x, y, w / 2, d / 2, r, (u, v) => { const e = Math.min(w / 2 - Math.abs(u), d / 2 - Math.abs(v)), m = e < .36 ? 1.10 : .93; return [h + (e < .36 ? .55 : 0), c[0] * m, c[1] * m, c[2] * m]; }, face);
        if (o.kind === 'twin') for (const s of [-1, 1]) this.tower(x + Math.cos(r) * s * (w / 2 + .4) + n[0] * .8, y + Math.sin(r) * s * (w / 2 + .4) + n[1] * .8, o.ts ?? 4, h + (o.th ?? 1.4), { c, fc: o.fc, shape: o.shape ?? 'round', roof: o.troof, rc: o.roof, rk: o.rk, rot: r });
        else if (o.kind !== 'flat' && o.roof) this.roof(x, y, w * .84, d * .86, r, h + (o.hall ?? 1.5), o.rh ?? 1.7, o.roof, o.kind === 'gable' ? 'gable' : 'hip', { c: o.hc ?? [128, 66, 46], p: FACE.columns });
        if (o.barbican) { const bw = w * .9, bd = d + 4.2, L = (u, v) => [x + Math.cos(r) * u + n[0] * v, y + Math.sin(r) * u + n[1] * v]; const P = [L(-bw / 2, d / 2 - .4), L(-bw / 2, bd - 1.4), L(-bw / 2 + 1.4, bd), L(bw / 2 - 1.4, bd), L(bw / 2, bd - 1.4), L(bw / 2, d / 2 - .4)]; for (let i = 0; i < 5; i++) this.wallSeg(P[i], P[i + 1], { t: 1.7, h: h * .8, c, fc: o.fc, f: i === 2 ? FACE.gate : FACE.brick }); }
    }
    /** 整圈城墙。o.wall 同 wallSeg；o.tower {every,s,h,...}；o.gate 同 gatehouse；o.skip(x,y) 不筑墙处 */
    walls(o, loop = this.loop, gates = this.gates) {
        const n = loop.length, w = o.wall, T = o.tower;
        for (let i = 0; i < n; i++) { const a = loop[i], b = loop[(i + 1) % n]; if (o.skip) { const N = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)); for (let k = 0; k < N; k++) { const p = [a[0] + (b[0] - a[0]) * k / N, a[1] + (b[1] - a[1]) * k / N], q = [a[0] + (b[0] - a[0]) * (k + 1) / N, a[1] + (b[1] - a[1]) * (k + 1) / N]; if (!o.skip((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) this.wallSeg(p, q, w); } } else this.wallSeg(a, b, w); }
        if (T) { let acc = T.off ?? 0; const near = (x, y) => gates.some(g => Math.hypot(g.p[0] - x, g.p[1] - y) < (T.clear ?? 6)); for (let i = 0; i < n; i++) { const a = loop[i], b = loop[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), r = Math.atan2(b[1] - a[1], b[0] - a[0]); if (T.corner && !near(...a) && !(o.skip?.(...a))) this.tower(a[0], a[1], T.cs ?? T.s * 1.25, T.ch ?? T.h * 1.06, { ...T, rot: T.crot ?? r }); if (T.every) { let s = T.every - acc; if (T.corner) { const m = Math.max(1, Math.round(L / T.every)); for (let k = 1; k < m; k++) { const x = a[0] + (b[0] - a[0]) * k / m, y = a[1] + (b[1] - a[1]) * k / m; if (!near(x, y) && !(o.skip?.(x, y))) this.tower(x, y, T.s, T.h, { ...T, rot: r }); } } else { for (; s <= L; s += T.every) { const x = a[0] + (b[0] - a[0]) * s / L, y = a[1] + (b[1] - a[1]) * s / L; if (!near(x, y) && !(o.skip?.(x, y))) this.tower(x, y, T.s, T.h, { ...T, rot: r }); } acc = L - (s - T.every); } } } }
        if (o.gate) for (const g of gates) if (!(o.skip?.(...g.p))) this.gatehouse(g, o.gate);
    }

    // ── 屋顶与房子 ──
    roof(x, y, w, d, rot, h0, rh, col, kind = 'gable', face) {
        if (d > w) { [w, d] = [d, w]; rot += PI / 2; } const k = .90 + .20 * hash(x * 37, y * 41, 7), hip = kind === 'hip', sad = kind === 'saddle', bow = kind === 'curved';
        this.F.box(x, y, w / 2, d / 2, rot, (u, v) => { const e = d / 2 - Math.abs(v), e2 = w / 2 - Math.abs(u), s = hip ? Math.min(e, e2 * 1.15) : e, t = Math.min(1, s / (d / 2)), rg = (hip ? e > d / 2 - .24 && e2 > d / 2 * .78 : e > d / 2 - .22) ? 1.20 : 1, m = k * rg * (1 + .09 * Math.sin(u * TAU / .72)) * (s < .18 ? .74 : 1), up = sad ? (u / (w / 2)) ** 2 * rh * .75 : bow ? -((u / (w / 2)) ** 2) * rh * .6 : 0; return [h0 + rh * t + up * t, col[0] * m, col[1] * m, col[2] * m]; }, face ?? { c: mul(col, .7), p: FACE.house });
    }
    cone(x, y, r, h0, rh, col, face) { this.F.box(x, y, r, r, 0, (u, v) => { const d = Math.hypot(u, v); if (d > r) return null; const m = (1 + .08 * Math.cos(Math.atan2(v, u) * 9)) * (d < r * .14 ? .8 : d > r * .9 ? .8 : 1) * (.94 + .12 * hash(x * 9, y * 9)); return [h0 + rh * (1 - d / r), col[0] * m, col[1] * m, col[2] * m]; }, face ?? { c: mul(col, .7), p: 0 }); }
    dome(x, y, r, h0, col, k = 1, face, rib = 0) { this.F.box(x, y, r, r, 0, (u, v) => { const d = Math.hypot(u, v); if (d > r) return null; const m = (rib ? 1 + .10 * Math.cos(Math.atan2(v, u) * rib) : 1) * (d < r * .12 ? 1.2 : 1); return [h0 + k * Math.sqrt(Math.max(0, r * r - d * d)), col[0] * m, col[1] * m, col[2] * m]; }, face ?? { c: mul(col, .82), p: 0 }); }
    block(x, y, w, d, rot, h, col, face, par = .5) { this.F.box(x, y, w / 2, d / 2, rot, (u, v, X, Y) => { const e = Math.min(w / 2 - Math.abs(u), d / 2 - Math.abs(v)), p = e < .34, m = (p ? 1.12 : .92) * (.93 + .14 * noise(X * 1.4, Y * 1.4, 8)); return [h + (p ? par : 0), col[0] * m, col[1] * m, col[2] * m]; }, face); }
    drum(x, y, r, h, col, face, par = .4) { this.F.box(x, y, r, r, 0, (u, v) => { const d = Math.hypot(u, v); if (d > r) return null; const p = d > r - .34; return [h + (p ? par : 0), col[0] * (p ? 1.1 : .94), col[1] * (p ? 1.1 : .94), col[2] * (p ? 1.1 : .94)]; }, face); }
    tree(x, y, r, col, kind = 'round') {
        if (kind === 'palm') { this.F.box(x, y, .22, .22, 0, () => [r * 2.2, 112, 88, 58]); this.F.box(x, y, r * 1.25, r * 1.25, 0, (u, v) => { const d = Math.hypot(u, v), a = Math.atan2(v, u) + x; return d > r * 1.2 * (.45 + .55 * Math.abs(Math.cos(a * 3.5))) ? null : [r * 2.5 - d * .6, col[0] * 1.05, col[1] * 1.05, col[2]]; }); return; }
        if (kind === 'cypress') { this.cone(x, y, r * .55, .3, r * 3.0, col, { c: mul(col, .8), p: 0 }); return; }
        if (kind === 'pine') { this.cone(x, y, r * .82, .3, r * 2.1, col, { c: mul(col, .72), p: 0 }); return; }
        this.F.box(x, y, r, r, 0, (u, v) => { const d = Math.hypot(u, v) / r + .28 * (noise(u * 3 + x * 9, v * 3 + y * 9) - .5); if (d > 1) return null; const m = .78 + .44 * noise(u * 4 + x, v * 4 + y, 3); return [.5 + r * 1.5 * Math.sqrt(1 - Math.min(1, d * d)), col[0] * m, col[1] * m, col[2] * m]; });
    }
    trees(n, col, kind = 'round', { r = 1.35, inside = true, band = 7 } = {}) { let c = 0; for (let i = 0; i < n * 14 && c < n; i++) { const a = this.rnd() * TAU, k = inside ? Math.sqrt(this.rnd()) : 1, L = this.R * 1.25, x = inside ? Math.cos(a) * L * k : 0, y = inside ? Math.sin(a) * L * k : 0; let X = x, Y = y; if (!inside) { const g = this.gateAt(a); if (!g) continue; const q = 3.5 + this.rnd() * band; X = g.p[0] + g.n[0] * q; Y = g.p[1] + g.n[1] * q; } const s = this.sd(X, Y), rr = r * (.75 + .5 * this.rnd()); if (inside ? s > -3 : s < 3) continue; if (this.streetD(X, Y) < rr * .6 || this.reserved(X, Y) || this.F.zAt(X, Y) > .05 || this.F.zAt(X + rr, Y) > .05 || this.F.zAt(X, Y + rr) > .05 || this.F.zAt(X - rr, Y) > .05) continue; this.tree(X, Y, rr, col, kind); c++; } }

    /** 一栋民居。h: {k 类型, w, d, roof [[色,权]], wall 立面色, p 花样, h0 檐高, rh 屋面高} */
    house(x, y, w, d, rot, h, q) {
        const roofC = pick(h.roof, hash(x * 13, y * 17, 11)), wall = h.wall ?? [150, 120, 84], face = { c: wall, p: h.p ?? FACE.house }, h0 = (h.h0 ?? 2.0) * (.85 + .35 * q), rh = (h.rh ?? 1.3) * (.9 + .25 * q);
        switch (h.k) {
            case 'hip': case 'gable': case 'saddle': case 'curved': return this.roof(x, y, w, d, rot, h0, rh, roofC, h.k, face);
            case 'flat': this.block(x, y, w, d, rot, h0 + (q > .7 ? .9 : 0), roofC, face); if (q > .45 && w > 3) this.block(x + (q - .7) * 2, y - d * .14, w * .42, d * .44, rot, h0 + 1.5, mul(roofC, 1.05), face); return;
            case 'domed': this.block(x, y, w, d, rot, h0, roofC, face, .3); this.dome(x, y, Math.min(w, d) * .36, h0 + .2, h.dome ?? roofC, .9); return;
            case 'court': { const t = Math.min(w, d) * .30; this.F.box(x, y, w / 2, d / 2, rot, (u, v) => { const e = Math.min(w / 2 - Math.abs(u), d / 2 - Math.abs(v)); if (e > t) return null; const p = e < .3 || e > t - .28, m = p ? 1.1 : .92; return [h0 + (p ? .4 : 0), roofC[0] * m, roofC[1] * m, roofC[2] * m]; }, face); if (h.yard) this.tree(x, y, Math.min(w, d) * .16, h.yard); return; }
            case 'siheyuan': { const C = Math.cos(rot), S = Math.sin(rot), at = (u, v) => [x + u * C - v * S, y + u * S + v * C], t = Math.min(w, d) * .30; for (const [u, v, a, b, r] of [[0, -d / 2 + t / 2, w, t, 0], [0, d / 2 - t / 2, w, t * .9, 0], [-w / 2 + t / 2, 0, d - 2 * t, t * .9, PI / 2], [w / 2 - t / 2, 0, d - 2 * t, t * .9, PI / 2]]) { const [X, Y] = at(u, v); this.roof(X, Y, a, b, rot + r, h0 * (v < 0 ? 1.1 : .9), rh * .8, roofC, 'gable', face); } if (h.yard && q > .4) this.tree(x, y, .8, h.yard); return; }
            case 'round': this.drum(x, y, w * .40, h0 * .7, wall, face, 0); this.cone(x, y, w / 2, h0 * .72, rh * 1.5, roofC, { c: wall, p: FACE.thatch }); return;
            case 'yurt': this.F.box(x, y, w / 2, w / 2, 0, (u, v) => { const r = w / 2, e = Math.hypot(u, v); if (e > r) return null; const m = (1 + .06 * Math.cos(Math.atan2(v, u) * 10)) * (e < r * .20 ? .55 : e > r * .86 ? .84 : 1); return [h0 * .8 + rh * Math.sqrt(1 - (e / r) ** 2), roofC[0] * m, roofC[1] * m, roofC[2] * m]; }, { c: mul(roofC, .86), p: 0 }); return;
            case 'tent': this.F.box(x, y, w / 2, d / 2, rot, (u, v) => { const a = Math.abs(u) / (w / 2), b = Math.abs(v) / (d / 2), e = Math.max(a, b) + .22 * a * b; if (e > .96) return null; const m = Math.abs(v) < .22 ? 1.4 : 1 - .16 * Math.cos(u * 4); return [.4 + rh * 1.4 * (1 - e), roofC[0] * m, roofC[1] * m, roofC[2] * m]; }); return;
            case 'long': this.F.box(x, y, w / 2, d / 2, rot, (u, v) => { const k = 1 - .30 * (u / (w / 2)) ** 2, e = d / 2 * k - Math.abs(v); if (e < 0) return null; const e2 = w / 2 - Math.abs(u), t = Math.min(1, e / (d / 2 * k)) * Math.min(1, .4 + e2 / 1.2), m = (e > d / 2 * k - .24 ? 1.22 : 1) * (.92 + .16 * noise(u * 2 + x, v * 2 + y, 2)); return [h0 * .8 + rh * t, roofC[0] * m, roofC[1] * m, roofC[2] * m]; }, face); return;
            case 'oval': this.F.box(x, y, w / 2, d / 2, rot, (u, v) => { const e = Math.hypot(u / (w / 2), v / (d / 2)); if (e > 1) return null; const m = (Math.abs(v) < .22 && Math.abs(u) < w * .24 ? .6 : 1) * (.92 + .16 * noise(u * 2 + x, v * 2 + y, 2)); return [.6 + (h0 + rh) * Math.sqrt(1 - e * e), roofC[0] * m, roofC[1] * m, roofC[2] * m]; }, { c: mul(roofC, .72), p: FACE.thatch }); return;
            case 'apsed': this.roof(x, y, w, d, rot, h0, rh, roofC, 'gable', face); this.cone(x + Math.cos(rot) * w / 2, y + Math.sin(rot) * w / 2, d / 2, h0, rh * .8, roofC, face); return;
        }
    }
    canPlace(x, y, w, d, rot, inset) {
        const C = Math.cos(rot), S = Math.sin(rot);
        for (const [a, b] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) { const u = a * w / 2, v = b * d / 2, X = x + u * C - v * S, Y = y + u * S + v * C; if (this.F.zAt(X, Y) > .05 || this.sd(X, Y) > -inset || this.reserved(X, Y) || this.streetD(X, Y) < .05 || this.no?.(X, Y)) return false; }
        return true;
    }
    /** 沿街一排排摆屋：每条街两边各 rows 排 */
    fill(h, { rows = 3, inset = 2.6, gap = .45, skip = .05, back = .7, set = .35, limit = 900 } = {}) {
        let c = 0; const r = this.rnd;
        for (const t of this.streets) {
            const L = Math.hypot(t.b[0] - t.a[0], t.b[1] - t.a[1]); if (L < 1) continue; const dx = (t.b[0] - t.a[0]) / L, dy = (t.b[1] - t.a[1]) / L, rot = Math.atan2(dy, dx);
            for (let k = 0; k < rows; k++) for (const sd of [-1, 1]) for (let s = r() * 1.5; s < L;) {
                const q = r(), w = h.w * (.82 + .42 * q), d = h.d * (.9 + .2 * r()), off = t.w + set + d / 2 + k * (h.d + back), x = t.a[0] + dx * (s + w / 2) - dy * sd * off, y = t.a[1] + dy * (s + w / 2) + dx * sd * off;
                if (r() > skip && c < limit && this.canPlace(x, y, w, d, rot, inset)) { this.house(x, y, w, d, rot, h, q); c++; s += w + gap; } else s += Math.min(1.2, w * .4);
            }
        }
        return c;
    }
    /** 补空：街边摆完以后，空地上再塞些房子，方向跟着最近的街 */
    infill(h, n, inset = 2.6) { let c = 0; const r = this.rnd; for (let i = 0; i < n * 22 && c < n; i++) { const a = r() * TAU, k = Math.sqrt(r()) * this.R * 1.15, x = Math.cos(a) * k, y = Math.sin(a) * k; if (this.sd(x, y) > -inset) continue; let bd = 1e9, rot = 0; for (const s of this.streets) { const d = segDist(x, y, s.a, s.b); if (d < bd) { bd = d; rot = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]); } } const q = r(), w = h.w * (.8 + .35 * q), d = h.d * (.88 + .2 * r()); if (this.canPlace(x, y, w + .7, d + .7, rot, inset)) { this.house(x, y, w, d, rot, h, q); c++; } } return c; }
    /** 不沿街、散着摆（营地、村寨） */
    scatter(h, n, { inset = 2, rot = null, pad = .6 } = {}) { let c = 0; for (let i = 0; i < n * 30 && c < n; i++) { const a = this.rnd() * TAU, k = Math.sqrt(this.rnd()) * this.R * 1.2, x = Math.cos(a) * k, y = Math.sin(a) * k, q = this.rnd(), w = h.w * (.85 + .35 * q), d = h.d * (.85 + .35 * q), o = rot === null ? this.rnd() * PI : rot + (this.rnd() - .5) * .3; if (this.canPlace(x, y, w + pad, d + pad, o, inset)) { this.house(x, y, w, d, o, h, q); c++; } } return c; }
    /** 围着一点一圈圈摆 */
    rings(h, x0, y0, list, { squash = .92, open = null, face = true } = {}) { for (const [r, n, k = 1] of list) for (let i = 0; i < n; i++) { const q = hash(i * 3, r * 7, this.seed), a = i / n * TAU + r * .7 + (q - .5) * .16; if (open !== null && Math.abs(Math.atan2(Math.sin(a - open), Math.cos(a - open))) < .28) continue; const x = x0 + Math.cos(a) * r, y = y0 + Math.sin(a) * r * squash, w = h.w * k * (.88 + .26 * q), d = h.d * k * (.9 + .2 * q); if (this.F.zAt(x, y) > (this.F.lift?.(x, y) ?? 0) + .05 || this.reserved(x, y)) continue; this.house(x, y, w, d, face ? a + PI / 2 : 0, h, q); } }
}
