/**
 * 战略据点「略倾斜俯视」画法的底层：把一座城当成一小块高度场来画。
 *   - 世界坐标：原点在城心，x 向东、y 向南，1 单位 = 战略地图 1 个 CSS 像素；z 是高度。
 *   - 视角：北朝上、从南边略微倾斜往下看（地面纵向压到 YK，高度按 ZK 往上抬），看得到朝南的墙面。
 *   - 光：与 PaintedTerrain 的山影同向（西北，方位 305°）。
 *   - 出两层：地面层（土、街、护城河，铺在河水下面）与建筑层（墙、屋、树、投影，压在河水上面）。
 */
export const U = 8;             // 每单位采样点数
export const K = 4;             // 成图每单位像素数（攻城放大约 2.3～3.4 倍、屏幕 150% 时仍清楚）
export const YK = 0.88, ZK = 0.72;
const LIGHT = [1.05, 1.0, 0.90];

export const hash = (x, y, s = 0) => { let v = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041); v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
export const noise = (x, y, s = 0) => { const i = Math.floor(x), j = Math.floor(y), f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j); return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j + 1, s) * (1 - u) + hash(i + 1, j + 1, s) * u) * v; };
export const sm = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const strSeed = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };

export const inPoly = (x, y, P) => { let s = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) s = !s; return s; };
export const segDist = (x, y, a, b) => { const ex = b[0] - a[0], ey = b[1] - a[1], wx = x - a[0], wy = y - a[1], t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(wx - ex * t, wy - ey * t); };
export const sdPoly = (x, y, P) => { let d = 1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) d = Math.min(d, segDist(x, y, P[j], P[i])); return inPoly(x, y, P) ? -d : d; };

/** 立面花样：0 素面 1 民居门窗 2 城砖 3 门洞 4 柱廊 5 木骨架 6 原木 7 藏式窗 8 拱券 9 茅草檐 10 尖桩 */
export const FACE = { plain: 0, house: 1, brick: 2, gate: 3, columns: 4, timber: 5, log: 6, tibet: 7, arcade: 8, thatch: 9, stake: 10 };

/** 压一点饱和、收住高光，和写实山水的底色合得来 */
const tone = v => v <= 0 ? 0 : v < 170 ? v : 170 + 78 * (1 - Math.exp(-(v - 170) / 78));

export class Field {
    constructor(W, H, cy = 0.54) {
        this.W = W; this.H = H; this.w = W * U; this.sh = H * U; this.cy = cy * H;
        // 世界纵向范围按倾斜后能盖满画布来取
        this.top = -this.cy / YK - 1; this.h = Math.ceil(((H - this.cy) / YK + 14 - this.top) * U);
        const n = this.w * this.h; this.n = n;
        this.z = new Float32Array(n); this.c = new Uint8ClampedArray(n * 3); this.f = new Uint8ClampedArray(n * 3); this.fp = new Uint8Array(n); this.fx = new Float32Array(n);
        this.gc = new Uint8ClampedArray(n * 3); this.ga = new Float32Array(n);
        this.al = new Float32Array(n).fill(1); this.lift = null; // lift(x,y)：坡地高度，盖在坡上的墙、塔、屋都加上它
    }
    ix(x, y) { const i = ((x + this.W / 2) * U) | 0, j = ((y - this.top) * U) | 0; return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i; }
    zAt(x, y) { const o = this.ix(x, y); return o < 0 ? 0 : this.z[o]; }
    /** 在旋转的矩形范围里逐点画：fn(u,v,x,y) → [高度, r, g, b, 不透明度?] 或 null；face = {c:立面色, p:花样} */
    box(cx, cy, hw, hh, rot, fn, face) {
        const C = Math.cos(rot), S = Math.sin(rot), rx = Math.abs(hw * C) + Math.abs(hh * S), ry = Math.abs(hw * S) + Math.abs(hh * C);
        const i0 = Math.max(0, ((cx - rx + this.W / 2) * U) | 0), i1 = Math.min(this.w, ((cx + rx + this.W / 2) * U + 1) | 0), j0 = Math.max(0, ((cy - ry - this.top) * U) | 0), j1 = Math.min(this.h, ((cy + ry - this.top) * U + 1) | 0);
        for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
            const x = (i + .5) / U - this.W / 2 - cx, y = (j + .5) / U + this.top - cy, u = x * C + y * S, v = -x * S + y * C;
            if (Math.abs(u) > hw || Math.abs(v) > hh) continue;
            const q = fn(u, v, x + cx, y + cy); if (!q) continue;
            const o = j * this.w + i, zz = q[0] + (this.lift ? this.lift(x + cx, y + cy) : 0); if (zz <= this.z[o] - .01) continue;
            this.z[o] = zz; this.al[o] = q[4] ?? 1; const p = o * 3; this.c[p] = q[1]; this.c[p + 1] = q[2]; this.c[p + 2] = q[3];
            const fc = face?.c; if (fc) { this.f[p] = fc[0]; this.f[p + 1] = fc[1]; this.f[p + 2] = fc[2]; } else { this.f[p] = q[1]; this.f[p + 1] = q[2]; this.f[p + 2] = q[3]; }
            this.fp[o] = face?.p ?? 0; this.fx[o] = x;
        }
    }
    /** 平铺地面（不起高度）：fn(x,y) → [r,g,b,alpha] 或 null，与已有地面叠加 */
    ground(fn, cx = 0, cy = 0, hw = 1e3, hh = 1e3) {
        const i0 = Math.max(0, ((cx - hw + this.W / 2) * U) | 0), i1 = Math.min(this.w, ((cx + hw + this.W / 2) * U + 1) | 0), j0 = Math.max(0, ((cy - hh - this.top) * U) | 0), j1 = Math.min(this.h, ((cy + hh - this.top) * U + 1) | 0);
        for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
            const q = fn((i + .5) / U - this.W / 2, (j + .5) / U + this.top); if (!q || q[3] <= 0) continue;
            const o = j * this.w + i, p = o * 3, a = Math.min(1, q[3]), b = this.ga[o], t = a + b * (1 - a);
            for (let k = 0; k < 3; k++) this.gc[p + k] = (q[k] * a + this.gc[p + k] * b * (1 - a)) / t;
            this.ga[o] = t;
        }
    }
    /** 出图：{ ground, build }，各为 K 倍 RGBA */
    render() {
        const { w, h, z, W, H } = this, sH = this.sh, az = 305 * Math.PI / 180, alt = 43 * Math.PI / 180, lx = Math.sin(az), ly = -Math.cos(az), lt = Math.tan(alt), sc = Math.sin(alt), cc = Math.cos(alt);
        let zmax = 0; for (let o = 0; o < this.n; o++) if (z[o] > zmax) zmax = z[o];
        // 投影
        const st = 1.6, sh = new Float32Array(this.n);
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
            const o = j * w + i, z0 = z[o]; if (z0 >= zmax) continue;
            for (let t = 1.2; ; t += st) { const need = z0 + t / U * lt; if (need > zmax) break; const x = (i + lx * t) | 0, y = (j + ly * t) | 0; if (x < 0 || y < 0 || x >= w || y >= h) break; const q = y * w + x; if (z[q] * this.al[q] > need + .05) { sh[o] = 1; break; } }
        }
        const blur = (src, r) => { const t = new Float32Array(this.n), q = new Float32Array(this.n), k = 1 / (2 * r + 1); for (let j = 0; j < h; j++) { let s = 0; for (let i = -r; i < w; i++) { if (i + r < w) s += src[j * w + i + r]; if (i - r - 1 >= 0) s -= src[j * w + i - r - 1]; if (i >= 0) t[j * w + i] = s * k; } } for (let i = 0; i < w; i++) { let s = 0; for (let j = -r; j < h; j++) { if (j + r < h) s += t[(j + r) * w + i]; if (j - r - 1 >= 0) s -= t[(j - r - 1) * w + i]; if (j >= 0) q[j * w + i] = s * k; } } return q; };
        const ss = blur(sh, 2), zb = blur(z, 8);
        const G = new Float32Array(W * K * H * K * 4), B = new Float32Array(W * K * H * K * 4), d = U / K, oW = W * K, put = (D, X, Y, r, g, b, a) => { const o = (((Y / d) | 0) * oW + ((X / d) | 0)) * 4; D[o] += r * a; D[o + 1] += g * a; D[o + 2] += b * a; D[o + 3] += a; };
        for (let i = 0; i < w; i++) {
            let minY = sH;
            for (let j = h - 1; j >= 0 && minY > 0; j--) {
                const o = j * w + i, wy = (j + .5) / U + this.top, zs = z[o], base = this.cy + wy * YK, yT = Math.round((base - zs * ZK) * U); if (yT >= minY) continue;
                const zp = j < h - 1 ? z[o + w] : 0, step = zs - zp, faceFrom = step > .22 ? yT + 1 : 1e9, p = o * 3;
                for (let Y = minY - 1; Y >= Math.max(0, yT); Y--) {
                    if (Y >= sH) continue;
                    if (zs <= .04) { // 地面：土在地面层，影子在建筑层
                        const a = this.ga[o]; if (a > 0) { const dim = 1 - Math.min(.35, Math.max(0, zb[o]) * .10); put(G, i, Y, this.gc[p] * dim, this.gc[p + 1] * dim, this.gc[p + 2] * dim, a); }
                        const s = Math.min(.62, ss[o] * .46 + Math.min(.22, zb[o] * .08)); if (s > .01) put(B, i, Y, 14, 14, 20, s); continue;
                    }
                    let r, g, b;
                    if (Y > faceFrom - 1 && Y >= faceFrom) {
                        const hh = Math.max(0, zs - (Y - yT) / U / ZK), rel = (hh - zp) / Math.max(.2, step); let m = 1; const x = this.fx[o], wx = (i + .5) / U;
                        r = this.f[p]; g = this.f[p + 1]; b = this.f[p + 2];
                        switch (this.fp[o]) {
                            case 1: { const k = ((x * .78 + 100.5) % 1 + 1) % 1; if (step > 1.0 && rel > .30 && rel < .74 && k > .34 && k < .66) m = .42; break; }
                            case 2: { m = .93 + .10 * noise(wx * 2.1, hh * 3.2, 5); if (((hh * 2.2) % 1) < .22) m *= .90; break; }
                            case 3: { const ar = 1.15; if (Math.abs(x) < ar && hh < 2.0 + Math.sqrt(Math.max(0, ar * ar - x * x)) * .8) m = .20; else if (((hh * 2.2) % 1) < .22) m = .90; break; }
                            case 4: { const k = ((x * .85 + 100.5) % 1 + 1) % 1; m = rel > .90 ? 1.0 : k > .30 && k < .70 ? 1.05 : .42; break; }
                            case 5: { const k = ((x * .9 + 100) % 1 + 1) % 1; if (k < .16 || (rel > .44 && rel < .56) || rel < .08) m = .38; break; }
                            case 6: { m = ((hh * 1.9) % 1) < .36 ? .62 : 1; if (Math.abs(x) < .38 && rel < .62) m = .28; break; }
                            case 7: { const k = ((x * .62 + 100.5) % 1 + 1) % 1, v = (hh * .60) % 1; if (rel > .84) { r = 122; g = 46; b = 38; } else if (k > .30 && k < .70 && v > .34 && v < .76) m = .24; break; }
                            case 8: { const k = ((x * .60 + 100.5) % 1 + 1) % 1 - .5; m = rel < .80 && Math.abs(k) < .30 && rel < .5 + Math.sqrt(Math.max(0, .09 - k * k)) ? .30 : 1; break; }
                            case 9: { m = rel > .55 ? 1 : .55; break; }
                            case 10: { m = (((wx * 1.7) % 1) + 1) % 1 < .30 ? .55 : 1; break; }
                        }
                        const lit = (.60 + .16 * Math.min(1, rel)) * (1 - ss[o] * .10) * m; r *= lit * 1.02; g *= lit; b *= lit * .98;
                    } else {
                        const gx = (z[j * w + Math.min(w - 1, i + 1)] - z[j * w + Math.max(0, i - 1)]) * U / 2, gy = ((j < h - 1 ? z[o + w] : zs) - (j > 0 ? z[o - w] : zs)) * U / 2, cl = v => v > 1.5 ? 1.5 : v < -1.5 ? -1.5 : v, nx = -cl(gx), ny = -cl(gy), nl = 1 / Math.hypot(nx, ny, 1);
                        const lam = Math.max(0, (nx * lx * cc + ny * ly * cc + sc) * nl) / sc, dir = Math.min(1.45, lam) * (1 - ss[o] * .82), ao = 1 - Math.min(.32, Math.max(0, zb[o] - zs) * .13);
                        r = this.c[p] * (.42 + .60 * dir * LIGHT[0]) * ao; g = this.c[p + 1] * (.44 + .60 * dir * LIGHT[1]) * ao; b = this.c[p + 2] * (.50 + .60 * dir * LIGHT[2]) * ao;
                    }
                    const lu = r * .3 + g * .59 + b * .11, sa = .80; r = tone(lu + (r - lu) * sa); g = tone(lu + (g - lu) * sa); b = tone(lu + (b - lu) * sa); const A = this.al[o]; put(B, i, Y, r, g, b, A);
                    if (A < .99) { // 半透明的坡脚：底下的土和影子照样露出来，影子才不会断成碎块
                        const a = this.ga[o]; if (a > 0) put(G, i, Y, this.gc[p], this.gc[p + 1], this.gc[p + 2], a);
                        const s = Math.min(.62, ss[o] * .46 + Math.min(.22, zb[o] * .08)) * (1 - A); if (s > .01) put(B, i, Y, 14, 14, 20, s);
                    }
                }
                minY = yT;
            }
        }
        const fin = D => { const out = Buffer.alloc(D.length), q = d * d; for (let o = 0; o < D.length; o += 4) { const a = D[o + 3]; if (a <= 0) continue; out[o] = Math.min(255, D[o] / a); out[o + 1] = Math.min(255, D[o + 1] / a); out[o + 2] = Math.min(255, D[o + 2] / a); out[o + 3] = Math.min(255, a / q * 255); } return out; };
        return { ground: fin(G), build: fin(B), w: oW, h: H * K };
    }
}
