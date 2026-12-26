/**
 * 布旗：五种旗形＋旗杆，另有主将队的将旗（挂在横杆上的竖幡，下摆同样分五种），写到 public/SUCAI_CITY/flag_*.webp。用法：npm run flag:paint
 *
 * 旗面一张四帧、一行，每帧 32×40 单位（和旗号文字、文化图案同一格子，字的位置不用动）。
 * 图里不带颜色，存的是「怎么染」：红＝明暗（除以 1.12 倍存）、绿＝皱褶反光（除以 32 存）、透明度＝布和一圈淡影。
 * 游戏里 src/assets/FlagCloth.ts 按势力色合成：颜色 × 明暗 ＋ 反光。
 */
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { sdPoly } from './field.mjs';
const T0 = 3.2, B0 = 24.6;
export const SHAPES = {
    // 东亚：旗身后面拖几条旒
    liu: [[.6, T0], [21.5, T0 + .2], [30.6, 4.6], [22.2, 7.6], [22, 8.6], [31.2, 10.6], [22.2, 12.8], [22.2, 14], [31.4, 16], [22.2, 18.3], [22, 19.6], [30.8, 22.4], [21.4, B0 - .1], [.6, B0]],
    // 草原：三条长尾
    three: [[.6, T0], [17.5, T0 + .3], [30.8, 6.4], [19, 10.2], [31.4, 14.2], [19, 17.9], [30.8, 22], [17.5, B0 - .2], [.6, B0]],
    // 欧洲：燕尾
    swallow: [[.6, T0], [30.6, T0 + 1.2], [23.6, 14], [30.6, B0 - .9], [.6, B0]],
    // 西亚、印度：收尖
    point: [[.6, T0], [20.5, T0 + .8], [31.4, 14], [20.5, B0 - .8], [.6, B0]],
    // 方旗
    square: [[.6, T0], [27.4, T0 + .3], [27.4, B0 - .2], [.6, B0]],
};
/** 明暗、反光的存储倍数，与 src/assets/FlagCloth.ts 的 LUM_MAX / SHEEN_MAX 必须一致 */
const LUM_MAX = 1.12, SHEEN_MAX = 32;
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, sm = (v, a, b) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 一帧旗面 → {明暗, 反光, 透明度} */
function clothFrame(P, f, k, put, ss = 3) {
    const W = 32 * k, H = 40 * k, ph = f * Math.PI / 2, n = ss * ss;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        let L = 0, S = 0, A = 0;
        for (let q = 0; q < n; q++) {
            const x = (i + (q % ss + .5) / ss) / k, y = (j + (((q / ss) | 0) + .5) / ss) / k;
            const g = cl((x - .6) / 27), amp = 1.55 * Math.pow(g, .85), wv = x * .30 + y * .055 - ph, yy = y - amp * Math.sin(wv) - .9 * g * g;
            const d = sdPoly(x, yy, P);
            if (d > 0) { A += .46 * Math.exp(-d * 1.55); continue; }   // 一圈淡影，压得住花地形
            // 皱褶：主波＋从上角斜拉下来的细褶
            const s1 = -Math.cos(wv) * (.35 + .65 * g), s2 = Math.sin((x * .62 + yy * .34) - ph) * .5 * (1 - .4 * g) * sm(x, 1, 7), hoist = 1 - .22 * sm(3.2 - x, 0, 3);
            const edge = -d < .45 ? .42 : -d < 1.75 ? .70 : -d < 2.05 ? .52 : 1;   // 描边、镶边、压线
            L += cl(.88 + .19 * s1 + .13 * s2, .34, 1.12) * hoist * (1 - .10 * sm(yy, 13, 25)) * edge;
            S += 26 * cl(s1 * .6 + s2 * .5 + .15) * (edge === 1 ? 1 : .6); A += 1;
        }
        if (A > 0) put(i, j, L / A, S / A, A / n);
    }
}
/** 旗杆：木杆＋铜矛头，宽 8 单位、高 h 单位（杆在正中） */
function pole(h, k, ss = 3) {
    const W = 8 * k, H = h * k, out = Buffer.alloc(W * H * 4), n = ss * ss;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        let R = 0, G = 0, B = 0, A = 0;
        for (let q = 0; q < n; q++) {
            const x = (i + (q % ss + .5) / ss) / k - 4, y = (j + (((q / ss) | 0) + .5) / ss) / k, tip = 7;
            const hw = y < tip ? (y < 4.6 ? 1.75 * Math.sqrt(Math.max(0, y / 4.6)) : 1.75 - (y - 4.6) * .42) : y < tip + 1.4 ? 1.7 : 1.3, d = Math.abs(x) - hw; let a, c = [0, 0, 0];
            if (d <= 0) { const u = x / hw, l = .62 + .5 * (1 - Math.abs(u + .35)) - .25 * (u > .4 ? 1 : 0); c = y < tip ? [226 * l, 214 * l, 186 * l] : y < tip + 1.4 ? [214 * l, 164 * l, 78 * l] : [132 * l, 92 * l, 58 * l]; if (-d < .28) c = c.map(v => v * .55); a = 1; } else a = .40 * Math.exp(-d * 1.4);
            R += c[0] * a; G += c[1] * a; B += c[2] * a; A += a;
        }
        const o = (j * W + i) * 4; if (A <= 0) continue; out[o] = cl(R / A, 0, 255); out[o + 1] = cl(G / A, 0, 255); out[o + 2] = cl(B / A, 0, 255); out[o + 3] = 255 * A / n;
    }
    return { data: out, w: W, h: H };
}
/**
 * 将旗：挂在横杆上的竖幡（2026-12-26 主人「用竖的旗帜更好吧」）。每帧 36×64 单位，横杆在 y＝8，杆在正中 x＝18。
 * 下摆与同文化的横旗一个路数：拖旒、长尾、燕尾、收尖、平底。
 */
const SL = 6, SR = 30, ST = 8;
export const STD_SHAPES = {
    liu: [[SL, ST], [SR, ST], [SR, 50], [27.4, 53], [24.9, 50], [24.9, 40.6], [23.3, 40.6], [23.3, 53.4], [20.7, 56.4], [18.7, 53.4], [18.7, 40.6], [17.3, 40.6], [17.3, 53.4], [15.3, 56.4], [12.7, 53.4], [12.7, 40.6], [11.1, 40.6], [11.1, 50], [8.6, 53], [SL, 50]],
    three: [[SL, ST], [SR, ST], [SR, 37], [26.6, 53], [22.2, 38.6], [18, 57], [13.8, 38.6], [9.4, 53], [SL, 37]],
    swallow: [[SL, ST], [SR, ST], [SR, 54], [18, 43], [SL, 54]],
    point: [[SL, ST], [SR, ST], [SR, 41], [18, 55], [SL, 41]],
    square: [[SL, ST], [SR, ST], [SR, 48], [SL, 48]],
};
/** 一帧竖幡：越往下摆得越开，竖向垂褶 */
function hangFrame(P, f, k, put, ss = 3) {
    const W = 36 * k, H = 64 * k, ph = f * Math.PI / 2, n = ss * ss;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        let L = 0, S = 0, A = 0;
        for (let q = 0; q < n; q++) {
            const x = (i + (q % ss + .5) / ss) / k, y = (j + (((q / ss) | 0) + .5) / ss) / k;
            const g = cl((y - ST) / 46), wv = y * .17 - ph, xx = x - 1.9 * Math.pow(g, 1.3) * Math.sin(wv), yy = y - .5 * g * Math.sin(x * .35 - ph);
            const d = sdPoly(xx, yy, P);
            if (d > 0) { A += .46 * Math.exp(-d * 1.55); continue; }
            const s1 = Math.sin(xx * .62 + 1.1 + .7 * g * Math.sin(wv)) * (.4 + .6 * g), s2 = -Math.cos(wv) * g, top = 1 - .26 * sm(ST + 3 - yy, 0, 3);
            const edge = -d < .45 ? .42 : -d < 1.75 ? .70 : -d < 2.05 ? .52 : 1;
            L += cl(.90 + .13 * s1 + .15 * s2, .34, 1.12) * top * edge;
            S += 26 * cl(s1 * .45 + s2 * .5 + .15) * (edge === 1 ? 1 : .6); A += 1;
        }
        if (A > 0) put(i, j, L / A, S / A, A / n);
    }
}
/** 挂幡的横杆：木杆、铜帽，两根细绳吊在旗杆上；带颜色，盖在幡布上沿 */
function crossbar(k, ss = 3) {
    const W = 36 * k, H = 12 * k, out = Buffer.alloc(W * H * 4), n = ss * ss;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        let R = 0, G = 0, B = 0, A = 0;
        for (let q = 0; q < n; q++) {
            const x = (i + (q % ss + .5) / ss) / k, y = (j + (((q / ss) | 0) + .5) / ss) / k, u = Math.abs(x - 18), cap = u > 12.6;
            const bar = Math.max(Math.abs(y - ST) - (cap ? 1.45 : 1), u - 14.4), rope = u < 11 ? Math.abs(y - (1.6 + u * .5)) * .89 - .34 : 9;
            const d = Math.min(bar, rope); let a, c = [0, 0, 0];
            if (d <= 0) {
                if (bar <= 0) { const l = .66 + .46 * (1 - Math.abs((y - ST) / 1.2 + .35)); c = cap ? [214 * l, 164 * l, 78 * l] : [132 * l, 92 * l, 58 * l]; if (-bar < .26) c = c.map(v => v * .55); } else c = [150, 124, 84];
                a = 1;
            } else a = (rope < bar ? .22 : .40) * Math.exp(-d * 1.5);
            R += c[0] * a; G += c[1] * a; B += c[2] * a; A += a;
        }
        const o = (j * W + i) * 4; if (A <= 0) continue; out[o] = cl(R / A, 0, 255); out[o + 1] = cl(G / A, 0, 255); out[o + 2] = cl(B / A, 0, 255); out[o + 3] = 255 * A / n;
    }
    return { data: out, w: W, h: H };
}
const file = n => fileURLToPath(new URL(`../../public/SUCAI_CITY/flag_${n}.webp`, import.meta.url));
const K = 3, W = 32 * K;
for (const [name, P] of Object.entries(SHAPES)) {
    const w = W * 4, h = 40 * K, o = Buffer.alloc(w * h * 4);
    for (let f = 0; f < 4; f++) clothFrame(P, f, K, (i, j, l, s, a) => { const p = (j * w + f * W + i) * 4; o[p] = Math.round(l / LUM_MAX * 255); o[p + 1] = Math.round(s / SHEEN_MAX * 255); o[p + 3] = Math.round(a * 255); });
    await sharp(o, { raw: { width: w, height: h, channels: 4 } }).webp({ lossless: true, exact: true, effort: 6 }).toFile(file(name));
}
for (const [name, P] of Object.entries(STD_SHAPES)) {
    const k = 4, fw = 36 * k, w = fw * 4, h = 64 * k, o = Buffer.alloc(w * h * 4);
    for (let f = 0; f < 4; f++) hangFrame(P, f, k, (i, j, l, s, a) => { const p = (j * w + f * fw + i) * 4; o[p] = Math.round(l / LUM_MAX * 255); o[p + 1] = Math.round(s / SHEEN_MAX * 255); o[p + 3] = Math.round(a * 255); });
    await sharp(o, { raw: { width: w, height: h, channels: 4 } }).webp({ lossless: true, exact: true, effort: 6 }).toFile(file('std_' + name));
}
const bar = crossbar(4);
await sharp(bar.data, { raw: { width: bar.w, height: bar.h, channels: 4 } }).webp({ quality: 92, effort: 6 }).toFile(file('std_bar'));
const p = pole(52, 4);
await sharp(p.data, { raw: { width: p.w, height: p.h, channels: 4 } }).webp({ quality: 92, effort: 6 }).toFile(file('pole'));
console.log(`旗面 ${Object.keys(SHAPES).length} 种＋将旗 ${Object.keys(STD_SHAPES).length} 种＋旗杆 1 根、横杆 1 根，已写入 public/SUCAI_CITY/`);
