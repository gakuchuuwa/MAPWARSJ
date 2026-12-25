/**
 * 近景田块：据点民生层脚下的农田、水田、放牧草地、营地踩踏土场（主线程按需画一次、缓存，纯计算不碰 DOM）。
 * 作物、节令、颜色与地面瓦片里的连片田野同一份（farmland.ts），只是离得近，看得见一垄一垄。
 *
 * 坐标：四块地是 2×2 的斜角格，p 朝东南、q 朝西南，每格一个单位；格号与民生层 PLOT_CELL_OFFSETS 一致
 * （0 北、1 西、2 东、3 南）。相邻两块连成一片，中间只隔田埂；外缘毛边，不露菱形硬边。
 */
import { CROP_STANDS, CROP_SYSTEMS, cropStandsFor, type CropStandId, type CropSystemId } from '../world/environment/farmland';

/** 营地地面：soil 房前屋后踩实的土场，chips 伐木场的木屑，rubble 矿场碎石 */
export type YardKind = 'soil' | 'chips' | 'rubble';
export interface NearPlotSpec {
    kind: 'farm' | 'pasture' | 'yard';
    /** 铺了哪几块（0 北 1 西 2 东 3 南） */
    cells: readonly number[];
    system: CropSystemId;
    /** 当地季节：0 春 1 夏 2 秋 3 冬 */
    season: number;
    /** 积雪 0–1 */
    snow: number;
    variant: number;
    /** 中间盖着房子：房前屋后留一块踩实的土场 */
    yard: YardKind | null;
}
/** 画好的一片：ax、ay 是四块地正中心在图里的位置 */
export interface NearPlotImage { data: Uint8ClampedArray<ArrayBuffer>; w: number; h: number; ax: number; ay: number }

const hash = (x: number, y: number, s: number): number => {
    let v = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1442695041);
    v = Math.imul(v ^ (v >>> 13), 1274126177);
    return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
};
const noise = (x: number, y: number, s: number): number => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
};
const sm = (v: number, a: number, b: number): number => { const t = v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a); return t * t * (3 - 2 * t); };

type RGB = readonly [number, number, number];
const SOIL: RGB = [156, 146, 76], WET_SOIL: RGB = [122, 120, 74], SNOW: RGB = [222, 227, 230];
const YARD_RGB: Readonly<Record<YardKind, RGB>> = { soil: [165, 154, 92], chips: [172, 148, 100], rubble: [164, 150, 120] };
/** 放牧草地四季：草色、露出的土 */
const PASTURE_RGB: readonly RGB[] = [[150, 162, 78], [150, 160, 76], [174, 162, 84], [162, 154, 94]];

/** 一垄的样子：cover 庄稼盖住多宽，tuft 一丛一丛有多明显 */
const ROW_LOOK: Readonly<Partial<Record<CropStandId, readonly [cover: number, tuft: number, gap: number]>>> = {
    sprout: [.34, .75, 5.2], green: [.66, .45, 5.2], lush: [.86, .35, 5.2], deep: [.86, .35, 5.2], gold: [.90, .40, 5], amber: [.84, .45, 5],
    stubble: [.42, .85, 4.6], mustard: [.88, .5, 5.2], vine: [.44, .6, 8], vineRed: [.42, .6, 8], vineBare: [.20, .8, 8],
};
const DW = 48, DH = 32;   // 一格半宽半高，同 PLOT_DX、PLOT_DY
const LEN = Math.hypot(DW, DH);
const CELL_PQ: readonly (readonly [number, number])[] = [[-1, -1], [-1, 0], [0, -1], [0, 0]];

/** 一块地里某点的颜色。a 顺垄、c 跨垄（像素），写进 out；返回不透明度倍数 */
function cropAt(id: CropStandId, a: number, c: number, seed: number, out: number[]): number {
    const st = CROP_STANDS[id], g = noise(a / 7, c / 7, seed), f = hash(Math.floor(a), Math.floor(c), seed + 1);
    if (st.look === 'water') {
        // 水面映天光，插下去的秧一撮一撮
        const muddy = id === 'silt', sheen = .5 + .5 * Math.sin(a * .11 + c * .23 + g * 3), k = .90 + .16 * sheen;
        out[0] = st.rgb[0] * k; out[1] = st.rgb[1] * k; out[2] = st.rgb[2] * k + (muddy ? 0 : 6 * sheen);
        if (!muddy) {
            const ia = Math.floor(a / 5), ic = Math.floor(c / 4.6), da = a / 5 - ia - .5, dc = c / 4.6 - ic - .5;
            const w = da * da + dc * dc < .10 ? .72 : 0;
            out[0] += (96 - out[0]) * w; out[1] += (124 - out[1]) * w; out[2] += (64 - out[2]) * w;
        }
        return 1;
    }
    if (st.look === 'dots') {
        // 果园：一棵一棵有影子，树下是草或翻过的土
        const S = 13, k = .95 + .1 * f;
        out[0] = 146 * k; out[1] = 142 * k; out[2] = 86 * k;
        const ia = Math.floor(a / S), ic = Math.floor(c / S);
        for (let n = 0; n < 9; n++) {
            const ja = ia - 1 + n % 3, jc = ic - 1 + (n / 3 | 0);
            const da = a - (ja + .5 + (hash(ja, jc, seed + 2) - .5) * .3) * S, dc = c - (jc + .5 + (hash(ja, jc, seed + 3) - .5) * .3) * S;
            const r = 4.6 + 1.2 * hash(ja, jc, seed + 4), sh = Math.hypot(da - 2.2, dc - 1.2) / r, cr = Math.hypot(da, dc) / r;
            if (cr < 1) {
                const l = .82 + .34 * Math.max(0, -(da + dc) / r) * .7 + (f - .5) * .22 - .18 * cr;
                const olive = id === 'olive';
                out[0] = (olive ? 116 : 92) * l; out[1] = (olive ? 124 : 114) * l; out[2] = (olive ? 82 : 50) * l;
                return 1;
            }
            if (sh < 1) { const d = 1 - .30 * (1 - sh * .5); out[0] *= d; out[1] *= d; out[2] *= d; }
        }
        return 1;
    }
    if (st.look === 'grass') {
        const k = .92 + .10 * g + .10 * f;
        out[0] = st.rgb[0] * k; out[1] = st.rgb[1] * k; out[2] = st.rgb[2] * k;
        return .55;
    }
    const look = ROW_LOOK[id];
    if (!look) {
        // 翻过的地：只有犁沟
        const r = c / 4.6 + .12 * g, t = r - Math.floor(r), k = (t < .5 ? 1.08 : .90) + (f - .5) * .10;
        out[0] = st.rgb[0] * k; out[1] = st.rgb[1] * k; out[2] = st.rgb[2] * k;
        return 1;
    }
    const [cover, tuft, gap] = look, r = c / gap + .16 * (g - .5), t = r - Math.floor(r), row = Math.floor(r);
    const wet = id === 'lush' || id === 'deep' ? 1 : 0, base = wet ? WET_SOIL : SOIL, sk = .92 + .12 * f;
    out[0] = base[0] * sk; out[1] = base[1] * sk; out[2] = base[2] * sk;
    const clump = hash(Math.floor(a / 2.6), row, seed + 5), half = cover / 2 * (1 + tuft * (clump - .45)), off = Math.abs(t - .5);
    const w = 1 - sm(off, half - .07, half + .07);
    if (w > 0) {
        // 迎光一侧亮、背光一侧暗，垄才立得起来
        const k = 1 + (.5 - t) * .34 + (f - .5) * .20 + (g - .5) * .10;
        out[0] += (st.rgb[0] * k - out[0]) * w; out[1] += (st.rgb[1] * k - out[1]) * w; out[2] += (st.rgb[2] * k - out[2]) * w;
    } else if (t > .5 + half && t < .5 + half + .2) { out[0] *= .86; out[1] *= .86; out[2] *= .86; }
    return 1;
}

export function bakeNearPlot(s: NearPlotSpec): NearPlotImage {
    const w = 2 * DW * 2 + 20, h = 2 * DH * 2 + 20, ax = w >> 1, ay = h >> 1;
    const data = new Uint8ClampedArray(w * h * 4), col = [0, 0, 0], sys = CROP_SYSTEMS[s.system], V = s.variant * 131 + 17;
    const has = [0, 1, 2, 3].map(k => s.cells.includes(k));
    // 每块地切成几条：长条田切得细，方块田切两三条；同一组的走向一致，像同一个村的地
    const along = hash(V, 1, 71) < .5, strips = sys.w / sys.h > 3 ? 4 : 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const dx = x + .5 - ax, dy = y + .5 - ay;
        if (Math.abs(dx) / (2 * DW) + Math.abs(dy) / (2 * DH) > 1.14) continue;   // 菱形外的四个角
        const n1 = noise(dx / 9 + V, dy / 7, 72) - .5, n2 = noise(dx / 3.2 + V, dy / 2.6, 73) - .5;
        const p = dx / (2 * DW) + dy / (2 * DH), q = dy / (2 * DH) - dx / (2 * DW);
        let r = 0, g = 0, b = 0, al = 0;
        if (s.kind !== 'yard') {
            // 落在哪一格（格外一点点的毛边归最近那格）
            let cell = -1, near = -.2;
            for (let k = 0; k < 4; k++) if (has[k]) {
                const u = p - CELL_PQ[k][0], v = q - CELL_PQ[k][1], e = Math.min(u, 1 - u, v, 1 - v);
                if (e > near) { near = e; cell = k; }
            }
            if (cell >= 0) {
                // 离这片地外缘多远（格）；与邻块共边的那一侧不算外缘
                const cu = p - CELL_PQ[cell][0], cv = q - CELL_PQ[cell][1];
                const inside = Math.min(cell >= 2 && has[cell - 2] ? 1 : cu, cell < 2 && has[cell + 2] ? 1 : 1 - cu, cell % 2 === 1 && has[cell - 1] ? 1 : cv, cell % 2 === 0 && has[cell + 1] ? 1 : 1 - cv);
                if (s.kind === 'pasture') {
                    al = sm(inside + n1 * .34 + n2 * .08, .02, .26);
                    if (al > 0) {
                        // 啃短了的草比周围浅，羊道和踩秃的地方露土，没啃到的草丛一团团深一些
                        const c = PASTURE_RGB[s.season], f = hash(x, y, 75);
                        const worn = sm(noise(dx / 16 + V, dy / 9, 74) * .7 + noise(dx / 5 + V, dy / 3.4, 77) * .3 + n2 * .1, .54, .74) * .8;
                        const tall = sm(noise(dx / 6.5 + V, dy / 4.4, 76) * .65 + noise(dx / 2.4 + V, dy / 1.9, 78) * .35, .58, .74) * (1 - worn);
                        const k = (.95 + .10 * f + n2 * .10) * (1 - .24 * tall);
                        r = (c[0] + (SOIL[0] + 8 - c[0]) * worn) * k * (1 - .05 * tall); g = (c[1] + (SOIL[1] + 8 - c[1]) * worn) * k; b = (c[2] + (SOIL[2] + 6 - c[2]) * worn) * k * (1 - .10 * tall);
                        const a = .56 + .22 * Math.max(worn, tall);
                        al *= a;
                    }
                } else {
                    al = sm(inside + n1 * .07 + n2 * .05, .0, .07);
                    if (al > 0) {
                        const u = cu, v = cv, across = (along ? v : u) + n1 * .02, run = along ? u : v;
                        const si = Math.max(0, Math.min(strips - 1, Math.floor(across * strips)));
                        const roll = hash(cell * 7 + si, V, 79), id = cropStandsFor(sys, Math.min(.999, roll))[s.season];
                        const k = cropAt(id, run * LEN, across * LEN, 80 + cell * 7 + si + V, col), tone = .95 + .10 * hash(cell * 7 + si, V, 81);
                        r = col[0] * tone; g = col[1] * tone; b = col[2] * tone; al *= k;
                        // 田埂：条与条、块与块之间一道长草的窄埂
                        const sd = Math.min(across * strips - si, si + 1 - across * strips) / strips * LEN, cd = Math.min(u, 1 - u, v, 1 - v) * LEN;
                        const water = CROP_STANDS[id].look === 'water', bw = water ? 1.9 : 1.3;
                        const bd = Math.max(1 - sd / bw, 1 - cd / (bw + .5));
                        if (bd > 0) { const m = Math.min(1, bd * 1.6), t = .92 + .2 * hash(x, y, 82); r += (122 * t - r) * m; g += (130 * t - g) * m; b += (72 * t - b) * m; }
                    }
                }
            }
        }
        if (s.yard) {
            // 房前屋后踩实的土场：越往外越淡
            const big = s.kind === 'yard', rx = big ? 46 : 25, ry = big ? 27 : 15, oy = big ? 0 : 4;
            const d = Math.hypot(dx / rx, (dy - oy) / ry), a = (1 - sm(d + n1 * .55 + n2 * .18, big ? .35 : .55, 1)) * (big ? .62 : .80);
            if (a > .01) {
                const c = YARD_RGB[s.yard], f = hash(x, y, 83), fleck = hash(Math.floor(x / 2), Math.floor(y / 1.6), 84);
                let k = .95 + .10 * f + n1 * .10;
                if (s.yard !== 'soil' && fleck > .86) k *= s.yard === 'chips' ? 1.16 : fleck > .93 ? 1.18 : .80;
                const na = a + al * (1 - a);
                r = (c[0] * k * a + r * al * (1 - a)) / na; g = (c[1] * k * a + g * al * (1 - a)) / na; b = (c[2] * k * a + b * al * (1 - a)) / na; al = na;
            }
        }
        if (al <= .004) continue;
        if (s.snow > 0) {
            // 雪落在垄背上，沟里、草根还露着
            const l = (r * .3 + g * .59 + b * .11) / 130, m = s.snow * Math.max(.35, Math.min(.92, .40 + .42 * l + n2 * .3));
            r += (SNOW[0] - r) * m; g += (SNOW[1] - g) * m; b += (SNOW[2] - b) * m;
        }
        const i = (y * w + x) * 4;
        data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = al * 255;
    }
    return { data, w, h, ax, ay };
}
