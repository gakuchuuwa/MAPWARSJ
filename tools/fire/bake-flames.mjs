/**
 * 烤全游戏共用的火苗（2026-12-29 主人令「用战略更好看的。只用一套」）：node tools/fire/bake-flames.mjs
 * 火舌、飞火的算法与战略攻城火 public/effects/siege-*.webp 相同，只烤火苗和火星；烟、照亮四周的火光由战场自己画。
 * 产出 public/SUCAI_FX/FLAME/<档>/dirNN/fly_0.png：每档几个样子，FRAMES 帧横排，首尾相接；画法见 Scene13DecorDraw.drawFlame。
 */
import fs from 'node:fs';
import sharp from 'sharp';

const FRAMES = 48;
/** 一个算法单位画成几个图像像素；画到场上再乘 FLAME_PX（Scene13ProjectilesAndFx） */
const PX = 4.5;
const { sin, cos, floor, exp, min, max, abs, PI } = Math, tau = PI * 2;
const sat = x => min(1, max(0, x)), smooth = x => x * x * (3 - 2 * x), s = (a, b, x) => smooth(sat((x - a) / (b - a))), mix = (x, y, t) => x + (y - x) * t;

/** 每条火舌 [横位, 根部高低, 粗细, 高]；box＝左、右、上、下留多宽；root＝挂点在火根上方多高；high＝飞火最高窜多少；glow＝火根暖光多强 */
const KINDS = {
    LARGE: {
        box: [18, 26, 43, 5], root: 7.5, sparks: 26, high: 36, glow: 0.30, looks: [
            [[-10, 1.4, 2.7, 11], [-6, -.5, 4, 20], [-2, 1, 4.6, 34], [1.6, -1, 4.8, 25], [5.4, 0, 3.6, 20], [8.4, 1, 2.6, 13], [11, -.7, 1.7, 8]],
            [[-11, -1, 2.2, 10], [-8, 0, 3.1, 16], [-4, 2, 3, 12], [1, -.7, 5, 23], [4.6, 1, 4.8, 32], [7.6, -.6, 3.5, 17], [10.4, 1.5, 2.1, 11]],
            [[-10, 0, 2.7, 12], [-6, 0, 4.2, 30], [-2.6, -.5, 4.8, 33], [1.4, 1, 3.8, 21], [4.4, 2, 2.8, 13], [8, 1, 3.2, 18], [11, 1.7, 2.1, 9]],
        ],
    },
    MEDIUM: {
        box: [12, 19, 31, 4], root: 5.8, sparks: 14, high: 25, glow: 0.24, looks: [
            [[-6, .6, 2.4, 10], [-2.4, -.4, 3.8, 22], [1.4, .4, 3.8, 16], [5, 0, 2.5, 10]],
            [[-6, 0, 2.2, 8], [-2.6, .6, 3.3, 14], [1.6, -.5, 4, 23], [5.4, .5, 2.3, 11]],
            [[-5.4, 0, 2.8, 15], [-1.6, -.5, 3.7, 19], [2.2, .6, 3, 12], [5.6, .4, 2.4, 14]],
        ],
    },
    SMALL: {
        box: [8, 12, 19, 3], root: 5.2, sparks: 6, high: 14, glow: 0.16, looks: [
            [[-3, .3, 2, 7], [.2, -.3, 2.9, 13], [3.2, .2, 1.9, 8]],
            [[-2.8, 0, 2.4, 11], [.8, .3, 2.6, 9], [3.4, 0, 1.7, 6]],
            [[-3.2, .2, 1.8, 6], [-.4, 0, 2.5, 10], [2.4, -.2, 2.4, 12]],
        ],
    },
    TORCH: { box: [5, 8, 15, 2], root: 4.6, sparks: 3, high: 11, glow: 0, looks: [[[-.7, 0, 1.8, 8], [.6, 0, 2.1, 12]]] },
};

function bake(kind, id, tongueSpec) {
    let seed = (38541 + id * 73831 + kind.sparks * 977) | 0;
    const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
    const g = Float32Array.from({ length: 256 * 16 }, () => rnd() * 2 - 1);
    const n = (x, y) => {
        const i = floor(x), j = floor(y), x1 = i & 255, x2 = (i + 1) & 255, y1 = (j & 15) * 256, y2 = ((j + 1) & 15) * 256, u = smooth(x - i), v = smooth(y - j);
        return mix(mix(g[y1 + x1], g[y1 + x2], u), mix(g[y2 + x1], g[y2 + x2], u), v);
    };
    const fract = (x, y) => n(x, y) * .58 + n(x * 2 + 27, y * 2 + 7) * .26 + n(x * 4 + 73, y * 4 + 11) * .12 + n(x * 8 + 23, y * 8 + 5) * .07;
    const tongues = tongueSpec.map(([x, y, r, l]) => ({ x: x * .8, y, r: r * 1.16, l, k: rnd() * tau, f: 3 + floor(rnd() * 4) }));
    const half = max(...tongueSpec.map(t => abs(t[0]) + t[2])), tall = max(...tongueSpec.map(t => t[3]));
    const sparks = Array.from({ length: kind.sparks }, () => ({ x: (rnd() * 2 - 1) * half * .7, y: 1 + rnd() * 4, high: kind.high * (.35 + rnd() * .65), t: rnd(), dx: rnd() * half * .6, amp: rnd() * 1.4, q: rnd(), r: .2 + rnd() * .3 }));
    const [L, R, T, D] = kind.box, w = Math.round((L + R) * PX), h = Math.round((T + D) * PX), out = Buffer.alloc(w * FRAMES * h * 4);
    for (let f = 0; f < FRAMES; f++) {
        const t = f / FRAMES, p = t * tau, coal = .9 + .06 * sin(p * 7) + .04 * sin(p * 5 + 1.2);
        const at = (i, j) => (j * w * FRAMES + f * w + i) * 4;
        for (let j = 0; j < h; j++) {
            const y = T - (j + .5) / PX;
            for (let i = 0; i < w; i++) {
                const x = (i + .5) / PX - L;
                let A = 0, C = 0, G = 0, B = 0;
                const layer = (r, gg, b, a) => { if (a <= 0) return; const v = 1 - a; C = C * v + r * a; G = G * v + gg * a; B = B * v + b * a; A = A * v + a; };
                // 边上收到零，免得露出方框
                const rim = s(-L, -L + 3, x) * s(R, R - 3, x) * s(-D, -D + 2.5, y);
                const q0 = (x / (half * 1.15)) ** 2 + ((y - tall * .22) / (tall * .5)) ** 2;
                // 火根焦痕，火才像从屋面、墙头烧出来的
                const c0 = (x / (half * .95)) ** 2 + ((y - .6) / 4.2) ** 2;
                if (kind.glow) layer(34, 17, 11, .62 * exp(-c0 * 1.5) * s(2.2, .8, c0) * rim);
                layer(255, 105, 20, kind.glow * coal * exp(-q0 * 1.6) * s(1.9, .6, q0) * rim);
                const heat = n(x * .16 + 3, y * .20 - t * 32), turb = fract(x * .39 + 28, y * .26 - t * 48);
                const tw = fract(x * .26 + 35, y * .19 - t * 32), gran = n(x * 1.22 + 41, y * .83 - t * 80);
                const sx = x - .19 * y + (heat * 1.6 + turb * .9 + tw * .78) * (.6 + .055 * max(0, y)) * min(1, .35 + half / 20);
                let power = 0;
                for (const a of tongues) {
                    const y1 = y - a.y, l = a.l * (1 + sin(p * a.f + a.k) * .17 + cos(p * (a.f + 3) + a.k * 3) * .16), u = y1 / l;
                    if (u > 1.28 || y1 < -4) continue;
                    const r = a.r * (1 - .72 * sat(u)), v = (sx - a.x - sin(a.k + u * 4 + p * a.f) * u * min(1.8, a.r * .5)) / r;
                    const q = 1 - v * v - max(0, u) * .98 - min(y1 * .38, 0) ** 2;
                    if (q > -.16) power = max(power, q * .85 + max(q, 0) * .15 * max(0, 1 - u));
                }
                const fire = power + .28 * turb + .12 * heat + .1 * gran;
                layer(255, 70, 6, s(0, .56, power + .15 * turb) * s(-2.5, 1.6, y) * .72 * rim);
                if (power > .001) {
                    const k = sat(fire * 1.02);
                    layer(242 + 13 * s(0, .3, k), 42 + 112 * s(.02, .5, k) + 97 * s(.5, 1, k), 5 + 24 * s(.26, .62, k) + 146 * s(.67, 1, k), s(.04, .32, fire) * s(0, .2, power) * s(-2.6, 2.2, y + turb * 2.2) * rim);
                }
                if (A > .004) { const o = at(i, j); out[o] = min(255, C / A + .5); out[o + 1] = min(255, G / A + .5); out[o + 2] = min(255, B / A + .5); out[o + 3] = min(255, A * 255 + .5); }
            }
        }
        // 带拖尾的飞火
        for (const e of sparks) {
            const u = (t * 2 + e.t) % 1, y = e.y + e.high * u, x = e.x + y * (.13 + y * .004) + e.dx * u + e.amp * sin(u * 6 + e.t * tau);
            const lit = s(0, .14, u) * s(1, .56, u) * (.72 + .28 * sin((u + e.q) * 24)), cx = (L + x) * PX, cy = (T - y) * PX, reach = 7;
            for (let k = -reach; k <= reach; k++) for (let m = -reach; m <= reach; m++) {
                const i = floor(cx) + m, j = floor(cy) + k;
                if (i < 0 || j < 0 || i >= w || j >= h) continue;
                const dx = (i + .5 - cx) / PX, dy = (j + .5 - cy) / PX, d = ((dx + dy * .42) ** 2 + dy * dy * .38) / (e.r * e.r), a = lit * min(1, 1.23 * exp(-d * 1.22));
                if (a < .02) continue;
                const o = at(i, j), b = out[o + 3] / 255 * (1 - a), al = b + a;
                out[o] = (b * out[o] + a * 255) / al; out[o + 1] = (b * out[o + 1] + a * (106 + 126 * exp(-d))) / al; out[o + 2] = (b * out[o + 2] + a * (12 + 79 * exp(-d))) / al; out[o + 3] = al * 255;
            }
        }
    }
    return { out, w, h, meta: { frames: FRAMES, box_w: w, box_h: h, anchor_x: Math.round(L * PX), anchor_y: Math.round((T - kind.root) * PX) } };
}

const root = new URL('../../public/SUCAI_FX/FLAME/', import.meta.url);
for (const [name, kind] of Object.entries(KINDS)) for (const [id, look] of kind.looks.entries()) {
    const { out, w, h, meta } = bake(kind, id, look), dir = new URL(`${name}/dir0${id}/`, root);
    fs.mkdirSync(dir, { recursive: true });
    const png = await sharp(out, { raw: { width: w * FRAMES, height: h, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer();
    fs.writeFileSync(new URL('fly_0.png', dir), png);
    fs.writeFileSync(new URL('_meta.json', dir), JSON.stringify(meta));
    console.log(name, id, `${w}×${h}`, (png.length / 1024 | 0) + 'KB');
}
