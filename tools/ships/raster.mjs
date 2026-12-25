/**
 * 出图：把网格从南边斜着往下看画出来，光从西北来，跟战略地图的山河、据点同一个方向。
 *   纵向压到 YK，高度按 ZK 往上抬。海面在 z＝0（可带浪），水下的部分不画。
 */
import { norm } from './mesh.mjs';
export const YK = .74, ZK = .70;
const az = 300 * Math.PI / 180, alt = 42 * Math.PI / 180;
export const SUN = [Math.sin(az) * Math.cos(alt), -Math.cos(az) * Math.cos(alt), Math.sin(alt)];
const hash = (x, y, s = 0) => { let v = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041); v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
export const noise = (x, y, s = 0) => { const i = Math.floor(x), j = Math.floor(y), f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j); return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j + 1, s) * (1 - u) + hash(i + 1, j + 1, s) * u) * v; };
const fr = x => x - Math.floor(x);
/** 花样：返回明暗倍数 */
function tex(m, u, v) {
    switch (m) {
        case 1: { const k = fr(v * 2.6), row = Math.floor(v * 2.6); return (k < .13 ? .70 : 1) * (.88 + .20 * noise(u * .7 + row * 7.3, v * 9, 3)) * (fr(u * .16 + row * .37) < .012 ? .78 : 1); }
        case 2: { const k = fr(v * 2.4), row = Math.floor(v * 2.4); return (k < .14 ? .76 : 1) * (.88 + .22 * hash(row, Math.floor(u * .22 + row * .31), 5)); }
        case 3: { return (fr(u) < .03 ? .90 : 1) * (.94 + .10 * noise(u * 2.4, v * 1.4, 8)); }
        case 4: { return (fr(v) < .085 ? .52 : 1) * (.90 + .16 * noise(u * 9, v * 3, 9)); }
        case 5: { return (.80 + .30 * hash(Math.floor(u * 9), Math.floor(v * 9), 6)) * (fr(v * 1.1) < .10 ? .80 : 1); }
        case 6: { return (fr(u * 2.2) < .28 ? .74 : 1) * (.90 + .16 * noise(u * 3, v * 3, 4)); }
        case 7: { return .86 + .30 * noise(u * 3, v * 3, 2); }
        case 8: { return .84 + .14 * noise(u * 1.7, v * 1.7, 12) + .10 * noise(u * 6, v * 6, 16); }
        case 10: { const a = u * .9, b = v * 1.04, i = Math.floor(b), x = fr(a + (i & 1) * .5) - .5, y = fr(b) - .5, d = Math.max(Math.abs(x) * 1.0, Math.abs(x) * .5 + Math.abs(y) * .9); return d > .43 ? .55 : .92 + .34 * (.43 - d) + .10 * hash(Math.floor(a + (i & 1) * .5), i, 4); }
        default: return 1;
    }
}
/**
 * mesh：世界坐标网格（x 东、y 南、z 高，单位米）；view {w,h,scale 每米像素, cx,cy 画面中心对应的世界点, ss 超采样}
 * sea(x,y) → {z 浪高, c:[r,g,b]}；返回 RGB Buffer。layer:true 时不画海，返回带透明度的 RGBA。
 */
export function render(mesh, view, { sea, layer = false, sun = [1.16, 1.06, .90], sky = [.50, .57, .68], shadowK = .74, outline = .55 } = {}) {
    const ss = view.ss ?? 2, W = view.w * ss, H = view.h * ss, S = view.scale * ss, V = mesh.v, N = W * H, OX = W / 2 - view.cx * S, OY = H / 2 - view.cy * YK * S + (view.lift ?? 0) * ss;
    const D = new Float32Array(N).fill(-1e9), I = new Int32Array(N).fill(-1), B1 = new Float32Array(N), B2 = new Float32Array(N);
    const nT = V.length / 36, zmaxRef = { v: 0 };
    // ── 影子图：从太阳方向看
    const sx = norm([SUN[1], -SUN[0], 0]), sy = [sx[1] * SUN[2] - sx[2] * SUN[1], sx[2] * SUN[0] - sx[0] * SUN[2], sx[0] * SUN[1] - sx[1] * SUN[0]];
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (let i = 0; i < V.length; i += 12) { const a = V[i] * sx[0] + V[i + 1] * sx[1] + V[i + 2] * sx[2], b = V[i] * sy[0] + V[i + 1] * sy[1] + V[i + 2] * sy[2]; if (a < a0) a0 = a; if (a > a1) a1 = a; if (b < b0) b0 = b; if (b > b1) b1 = b; }
    const R = view.shadow ?? 1400, SK = (R - 8) / Math.max(1e-3, a1 - a0, b1 - b0), SM = new Float32Array(R * R).fill(-1e9);
    const fill = (x0, y0, d0, x1, y1, d1, x2, y2, d2, w, h, put) => {
        const ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(ar) < 1e-9) return; const i0 = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - .5)), i1 = Math.min(w - 1, Math.floor(Math.max(x0, x1, x2) - .5)), j0 = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - .5)), j1 = Math.min(h - 1, Math.floor(Math.max(y0, y1, y2) - .5)), k = 1 / ar;
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const px = i + .5, py = j + .5, w1 = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) * k, w2 = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) * k, w0 = 1 - w1 - w2; if (w0 < -1e-5 || w1 < -1e-5 || w2 < -1e-5) continue; put(j * w + i, w0 * d0 + w1 * d1 + w2 * d2, w1, w2); }
    };
    const pr = i => { const x = V[i], y = V[i + 1], z = V[i + 2]; return [x * S + OX, (y * YK - z * ZK) * S + OY, y * ZK + z * YK]; }, ps = i => { const x = V[i], y = V[i + 1], z = V[i + 2]; return [(x * sx[0] + y * sx[1] + z * sx[2] - a0) * SK + 4, (x * sy[0] + y * sy[1] + z * sy[2] - b0) * SK + 4, x * SUN[0] + y * SUN[1] + z * SUN[2]]; };
    for (let t = 0; t < nT; t++) {
        const q = t * 36, A = pr(q), B = pr(q + 12), C = pr(q + 24); fill(...A, ...B, ...C, W, H, (o, d, w1, w2) => { if (d > D[o]) { D[o] = d; I[o] = t; B1[o] = w1; B2[o] = w2; } });
        const a = ps(q), b = ps(q + 12), c = ps(q + 24); fill(...a, ...b, ...c, R, R, (o, d) => { if (d > SM[o]) SM[o] = d; });
        zmaxRef.v = Math.max(zmaxRef.v, V[q + 2]);
    }
    const lit = (x, y, z, bias) => { const u = (x * sx[0] + y * sx[1] + z * sx[2] - a0) * SK + 4, v = (x * sy[0] + y * sy[1] + z * sy[2] - b0) * SK + 4, d = x * SUN[0] + y * SUN[1] + z * SUN[2] + bias; let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = (u + i) | 0, q = (v + j) | 0; s += p < 0 || q < 0 || p >= R || q >= R || SM[q * R + p] <= d ? 1 : 0; } return s / 9; };
    const out = new Float32Array(N * 3), al = layer ? new Float32Array(N) : null, dep = new Float32Array(N);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const o = j * W + i, wx = (i + .5 - OX) / S, wyG = (j + .5 - OY) / S / YK, t = I[o]; let r, g, b, ok = false;
        if (t >= 0) {
            const q = t * 36, w1 = B1[o], w2 = B2[o], w0 = 1 - w1 - w2, f = k => V[q + k] * w0 + V[q + 12 + k] * w1 + V[q + 24 + k] * w2, z = f(2), x = f(0), y = f(1), sz = sea ? sea.z(x, y) : 0;
            if (z > sz) {
                ok = true; let nx = f(3), ny = f(4), nz = f(5); const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; if (ny * ZK + nz * YK < 0) { nx = -nx; ny = -ny; nz = -nz; }
                const m = V[q + 11], k = tex(m, f(9), f(10)), nl = nx * SUN[0] + ny * SUN[1] + nz * SUN[2], cloth = m === 3 || m === 4 || m === 9, sh = lit(x + nx * .06, y + ny * .06, z + nz * .06, .10);
                const di = (cloth ? Math.max(.34 + .5 * nl, nl) : Math.max(0, nl)) * (1 - shadowK * (1 - sh)), fillL = .20 * Math.max(0, ny * .8 + nz * .3) + .10 * Math.max(0, -nx * .4 + ny * .5), hem = .66 + .34 * nz, wet = z - sz < .5 ? .72 + .56 * (z - sz) : 1;
                r = f(6) * k * wet * (sky[0] * hem + sun[0] * di * .80 + fillL); g = f(7) * k * wet * (sky[1] * hem + sun[1] * di * .80 + fillL); b = f(8) * k * wet * (sky[2] * hem + sun[2] * di * .80 + fillL * .94);
                if (m === 7 || m === 10) { const hy = SUN[1] + ZK, hz = SUN[2] + YK, hl = Math.hypot(SUN[0], hy, hz), sp = Math.pow(Math.max(0, (nx * SUN[0] + ny * hy + nz * hz) / hl), 24) * sh * 90; r += sp; g += sp; b += sp * .8; }
                dep[o] = D[o];
            }
        }
        if (!ok) {
            I[o] = -1; if (sea) { const c = sea.c(wx, wyG); const s = lit(wx, wyG, .02, .12); const k = .70 + .30 * s; r = c[0] * k; g = c[1] * (k + .02); b = c[2] * (k + .05); } else if (layer) { const s = 1 - lit(wx, wyG, .02, .12); r = 8; g = 20; b = 34; al[o] = s * .30; } else { r = g = b = 0; }
            dep[o] = wyG * ZK;
        } else if (al) al[o] = 1;
        out[o * 3] = r; out[o * 3 + 1] = g; out[o * 3 + 2] = b;
    }
    // ── 凹处压暗、轮廓勾边：缩小看也分得清
    const blur = (src, rad) => { const t = new Float32Array(N), q = new Float32Array(N), k = 1 / (2 * rad + 1); for (let j = 0; j < H; j++) { let s = 0; const at = i => src[j * W + (i < 0 ? 0 : i >= W ? W - 1 : i)]; for (let i = -rad; i <= rad; i++) s += at(i); for (let i = 0; i < W; i++) { t[j * W + i] = s * k; s += at(i + rad + 1) - at(i - rad); } } for (let i = 0; i < W; i++) { let s = 0; const at = j => t[(j < 0 ? 0 : j >= H ? H - 1 : j) * W + i]; for (let j = -rad; j <= rad; j++) s += at(j); for (let j = 0; j < H; j++) { q[j * W + i] = s * k; s += at(j + rad + 1) - at(j - rad); } } return q; };
    const bl = blur(dep, Math.max(2, Math.round(S * .55)));
    const rgb = new Float32Array(view.w * view.h * 4), k2 = 1 / (ss * ss);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const o = j * W + i; let m = 1; if (I[o] >= 0) { m -= Math.min(.42, Math.max(0, bl[o] - dep[o]) * .34); const e = Math.max(Math.abs(D[o] - (i ? dep[o - 1] : D[o])), Math.abs(D[o] - (j ? dep[o - W] : D[o])), Math.abs(D[o] - (i < W - 1 ? dep[o + 1] : D[o])), Math.abs(D[o] - (j < H - 1 ? dep[o + W] : D[o]))); if (e > .9) m *= 1 - outline * Math.min(1, (e - .9) * .8); }
        const p = (((j / ss) | 0) * view.w + ((i / ss) | 0)) * 4, a = al ? al[o] : 1; rgb[p] += out[o * 3] * m * a * k2; rgb[p + 1] += out[o * 3 + 1] * m * a * k2; rgb[p + 2] += out[o * 3 + 2] * m * a * k2; rgb[p + 3] += a * k2;
    }
    const tone = v => v <= 0 ? 0 : v < 176 ? v : 176 + 76 * (1 - Math.exp(-(v - 176) / 76)), ch = layer ? 4 : 3, buf = Buffer.alloc(view.w * view.h * ch);
    for (let p = 0, q = 0; p < rgb.length; p += 4, q += ch) { const a = rgb[p + 3] || 1, r = rgb[p] / a, g = rgb[p + 1] / a, b = rgb[p + 2] / a, lu = r * .3 + g * .59 + b * .11, s = .92; buf[q] = tone(lu + (r - lu) * s); buf[q + 1] = tone(lu + (g - lu) * s); buf[q + 2] = tone(lu + (b - lu) * s); if (layer) buf[q + 3] = Math.min(255, rgb[p + 3] * 255); }
    return { data: buf, w: view.w, h: view.h, ch };
}
/** 海面：长涌、短浪、碎波三层，浪头带白沫；t 秒，wind 浪往哪边走（弧度，东 0、南 π/2） */
export function makeSea({ deep = [22, 68, 102], light = [54, 124, 154], wind = 1.15, chop = 1, t = 0, foam, tint } = {}) {
    const C = Math.cos(wind), S = Math.sin(wind), ridge = (x, y, s) => 1 - Math.abs(noise(x, y, s) * 2 - 1);
    const h = (x, y) => { const wx = x + 5 * noise(x * .05, y * .05, 21), wy = y + 5 * noise(x * .05, y * .05, 22), u = wx * C + wy * S, v = -wx * S + wy * C; const a = ridge(u * .070 - t * .35, v * .022, 1), b = ridge(u * .19 - t * .7, v * .055, 2), c = ridge(u * .46 - t * 1.2, v * .17, 3); return a * a * .80 + b * b * .46 + c * c * .20 - .62; };
    return {
        h, z: (x, y) => h(x, y) * .62 * chop,
        c: (x, y) => {
            const e = .30, a = h(x, y), rp = (noise(x * 1.5 + t, y * 2.6, 13) - .5) * .16 + (noise(x * 3.4, y * 5.4 + t * 2, 14) - .5) * .10, dx = (h(x + e, y) - a) / e * chop * 1.15 + rp, dy = (h(x, y + e) - a) / e * chop * 1.15 + rp * .8, big = noise(x * .010, y * .013, 7) * .7 + noise(x * .034, y * .045, 17) * .3, k = Math.min(1, Math.max(0, .22 + a * .62 * chop + (big - .5) * .62)), l = 1 / Math.hypot(dx, dy, 1), nx = -dx * l, ny = -dy * l, nz = l;
            let r = deep[0] + (light[0] - deep[0]) * k, g = deep[1] + (light[1] - deep[1]) * k, b = deep[2] + (light[2] - deep[2]) * k; if (tint) [r, g, b] = tint(x, y, r, g, b); const li = nx * SUN[0] + ny * SUN[1] + nz * SUN[2], s = .58 + .62 * li; r *= s; g *= s; b *= s;
            const hy = SUN[1] + ZK, hz = SUN[2] + YK, hl = Math.hypot(SUN[0], hy, hz), sp = Math.pow(Math.max(0, (nx * SUN[0] + ny * hy + nz * hz) / hl), 90) * 52; r += sp; g += sp; b += sp * .94;
            const br = noise(x * 1.1, y * 1.9, 11) * .5 + noise(x * 3.1, y * 4.9, 12) * .3 + noise(x * 7, y * 11, 15) * .2, crest = Math.max(0, a * chop - .40) * 3.4 * Math.max(0, br - .47) * 3.4; let f = Math.min(.70, crest); if (foam) { const q = foam(x, y); if (q > 0) f = Math.max(f, Math.min(.94, q * (.55 + .9 * Math.max(0, br - .22)))); }
            return f > 0 ? [r + (222 - r) * f, g + (236 - g) * f, b + (240 - b) * f] : [r, g, b];
        },
    };
}
