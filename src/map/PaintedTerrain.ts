/**
 * 写实山林地貌：战略地面的山势光影、林野底色、成片树林（在晕渲 Worker 里跑，纯计算，不碰 DOM）。
 *
 * 做法（2026-12-24 主人看过荆襄样图后定）：
 *  ① 山势：四档尺度的坡度叠加（大山势为主、细沟为辅）＋朝太阳方向找更高的山投影＋提脊压谷；
 *  ② 林子：forestModel 的「潜在林 × 开垦」给多少，坡度定位置——开垦先占平地，林子退到坡上；
 *  ③ 树：DE 树素材缩小成片铺进瓦片，树种只从植物总表取，向阳山脊留空露出地面；
 *  ④ 平原：田地与草色成片变化，不再是一整块平涂。
 *
 * 跨瓦片无缝：所有噪声、树位都按全局像素坐标算；树伸出瓦片的部分由相邻瓦片各画一半，
 * 所以林子程度、光影要在瓦片外扩 MARGIN 像素内也算出来，且两边算出的值一致。
 */
import { CITIES_V2 } from '../data/cities_v2';
import { envZoneAt, type EnvZone } from '../world/environment/envZones';
import { plantTreeAt } from '../world/environment/plantCatalog';
import { forestCoverAt, forestModelReady, forestPotentialAt, isForestSteppeAt, treeLineAt } from '../world/environment/forestModel';
import { localSeasonAtLat, type CalendarSeason4 } from '../world/environment/seasonalGround';
import { seasonalDeTree } from '../ui/scene13/Scene13DeTrees';
import { loadStrategicForestMask } from './StrategicForestMask';
import { loadLandUseMask } from './LandUseMask';
import { PAINTED_TREE_ATLAS, PAINTED_TREE_ATLAS_URL } from './paintedTreeAtlas';

/** 高程外扩：最宽一档模糊（σ18px，取 2.6σ）＋树的外扩 40px 都要落在真实高程上 */
export const PAINTED_PAD = 96;
const PW = 256 + 2 * PAINTED_PAD;
const Q = PW / 4;
const HALF = PW / 2;

/** 道路线段（主线程发来）：zoom 9 世界像素 [x1, y1, x2, y2] × N，只用来在林子里让出路 */
export interface RoadSegmentsMessage { type: 'roads'; segs: Float32Array }
let roadSegs: Float32Array | null = null;
export function setPaintedRoadSegments(segs: Float32Array): void { roadSegs = segs; }

const sm = (v: number, a: number, b: number): number => {
    const t = v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a);
    return t * t * (3 - 2 * t);
};
const hash = (x: number, y: number, s: number): number => {
    let v = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1442695041);
    v = Math.imul(v ^ (v >>> 13), 1274126177);
    return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
};
const noise = (x: number, y: number, s: number): number => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
};

/** 可分离高斯模糊（w×h，边缘钳制） */
function blur(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
    const R = Math.ceil(sigma * 2.6);
    const k = new Float32Array(2 * R + 1);
    let sum = 0;
    for (let i = -R; i <= R; i++) { k[i + R] = Math.exp(-(i * i) / (2 * sigma * sigma)); sum += k[i + R]; }
    for (let i = 0; i < k.length; i++) k[i] /= sum;
    const t = new Float32Array(w * h), o = new Float32Array(w * h);
    const line = new Float32Array(Math.max(w, h) + 2 * R);
    for (let y = 0; y < h; y++) {
        const r = y * w;
        for (let i = 0; i < R; i++) { line[i] = src[r]; line[R + w + i] = src[r + w - 1]; }
        for (let x = 0; x < w; x++) line[R + x] = src[r + x];
        for (let x = 0; x < w; x++) { let v = 0; for (let i = 0; i <= 2 * R; i++) v += line[x + i] * k[i]; t[r + x] = v; }
    }
    for (let y = 0; y < h; y++) for (let i = -R; i <= R; i++) {
        const yy = y + i < 0 ? 0 : y + i >= h ? h - 1 : y + i;
        const r = y * w, rr = yy * w, kk = k[i + R];
        for (let x = 0; x < w; x++) o[r + x] += t[rr + x] * kk;
    }
    return o;
}

/** n×n 块平均缩小 */
function shrink(src: Float32Array, w: number, n: number): Float32Array {
    const q = w / n, o = new Float32Array(q * q), inv = 1 / (n * n);
    for (let y = 0; y < w; y++) { const r = Math.floor(y / n) * q; for (let x = 0; x < w; x++) o[r + ((x / n) | 0)] += src[y * w + x] * inv; }
    return o;
}

type TreeTone = readonly [number, number, number];
/** 林色 [春, 夏, 秋, 冬]：树素材往这个色调靠拢，远看才是一片林子而不是一堆花点 */
const TONE_TEMPERATE: readonly TreeTone[] = [[98, 114, 52], [78, 98, 40], [134, 104, 46], [104, 94, 64]];
const TONE_SUBTROPIC: readonly TreeTone[] = [[90, 110, 46], [78, 98, 40], [104, 98, 44], [92, 96, 54]];
const TONE_BOREAL: readonly TreeTone[] = [[74, 92, 48], [68, 90, 42], [100, 96, 46], [72, 82, 54]];
const TONE_TROPIC: readonly TreeTone[] = [[72, 96, 38], [72, 96, 38], [72, 96, 38], [72, 96, 38]];
const TONE_DRY: readonly TreeTone[] = [[96, 106, 54], [102, 104, 54], [106, 100, 52], [94, 102, 56]];
const ZONE_TONE: Readonly<Record<EnvZone, readonly TreeTone[]>> = {
    TIB: TONE_BOREAL, SWM: TONE_SUBTROPIC, SEA: TONE_TROPIC, SAS: TONE_TROPIC, EAS: TONE_SUBTROPIC, NCP: TONE_TEMPERATE,
    LOE: TONE_TEMPERATE, NEB: TONE_TEMPERATE, STP: TONE_TEMPERATE, CAD: TONE_DRY, WAH: TONE_DRY, HDS: TONE_DRY, MED: TONE_DRY,
    WEU: TONE_TEMPERATE, CEU: TONE_TEMPERATE, ARC: TONE_BOREAL, SIB: TONE_BOREAL, NAM: TONE_TEMPERATE, NEO: TONE_TROPIC,
    AND: TONE_DRY, AFR: TONE_TROPIC, AUS: TONE_DRY,
};

/** 林子疏密（1 = 郁闭）：干旱半干旱区是疏林，山坡上隔几步一棵，谷地敞着；扎格罗斯栎林、地中海灌丛、黄土高原都不是密林 */
const ZONE_CANOPY: Readonly<Record<EnvZone, number>> = {
    TIB: .72, SWM: 1, SEA: 1, SAS: .78, EAS: 1, NCP: .95, LOE: .62, NEB: 1, STP: .62, CAD: .42, WAH: .36, HDS: .30, MED: .62,
    WEU: 1, CEU: 1, ARC: .7, SIB: 1, NAM: 1, NEO: 1, AND: .75, AFR: .6, AUS: .5,
};

/** 一块瓦片的地貌预算结果。region* 数组含四周 margin 像素（给树用），tile* 只有 256×256 */
export interface PaintedTile {
    z: number; x: number; y: number;
    margin: number; rw: number;
    regionShade: Float32Array; regionLit: Float32Array; regionForest: Float32Array;
    /** 1 = 平原，0 = 山 */
    flat: Float32Array;
    /** 平原金绿斑 0–1 */
    gold: Float32Array;
    /** 地面细纹理明暗倍数 */
    grain: Float32Array;
    /** 陡崖露石 0–1 */
    cliff: Float32Array;
    /** 天然该不该长林 0–1（岩石少露一点） */
    wooded: Float32Array;
    /** 林下地面颜色：四季 × RGB（按瓦片四角双线性，避免分区交界直边） */
    floor: Float32Array;
    /** 起伏（米，折算到 zoom 9 中纬度手感）：华北平原约 1，黄土塬约 15，山地 25 以上 */
    rough: Float32Array;
    /** 铺树时要知道的积雪程度（日历夏给南半球、日历冬给北半球） */
    snowSummer: Uint8Array; snowWinter: Uint8Array;
    hasForest: boolean;
}

/** 逐级缩放的树：[树高倍数, 格距px, 外扩px]；zoom 7 太远不画单棵 */
export function treeStyle(z: number): { k: number; cell: number; margin: number } {
    if (z <= 7) return { k: 0, cell: 0, margin: 0 };
    if (z === 8) return { k: 0.6, cell: 3, margin: 12 };
    if (z === 9) return { k: 1, cell: 4, margin: 16 };
    if (z === 10) return { k: 1.7, cell: 7, margin: 24 };
    return { k: 2.6, cell: 10, margin: 36 };
}

const latOfY = (y9: number): number => Math.atan(Math.sinh(Math.PI * (1 - 2 * y9 / 131072))) * 180 / Math.PI;
const lngOfX = (x9: number): number => x9 / 131072 * 360 - 180;

export function preparePaintedTile(
    demIn: Float32Array, z: number, tx: number, ty: number, year: number,
    light: { azimuth: number; zFactor: number; opacity: number },
): PaintedTile {
    const P = PAINTED_PAD, s9 = 2 ** (9 - z);
    const { margin: M } = treeStyle(z), rw = 256 + 2 * M, off = P - M;
    // 海底不参与山势（否则海岸陆地会朝深海倾斜）
    const dem = new Float32Array(PW * PW);
    for (let i = 0; i < dem.length; i++) dem[i] = demIn[i] > 0 ? demIn[i] : 0;
    const mpp = 40075016.686 * Math.cos(latOfY((ty + 0.5) * 256 * s9) * Math.PI / 180) / (256 * 2 ** z);

    // ── ① 四档尺度 ──
    const b1 = blur(dem, PW, PW, 1.3);
    const h3 = blur(shrink(dem, PW, 2), HALF, HALF, 1.55);
    const q0 = shrink(dem, PW, 4), b8 = blur(q0, Q, Q, 1.98), b18 = blur(q0, Q, Q, 4.49);
    const qx = new Float32Array(PW), qi = new Int32Array(PW), hx = new Float32Array(PW), hi = new Int32Array(PW);
    for (let i = 0; i < PW; i++) {
        const u = Math.max(0, Math.min(Q - 1.001, (i - 1.5) / 4)); qi[i] = u | 0; qx[i] = u - qi[i];
        const v = Math.max(0, Math.min(HALF - 1.001, (i - 0.5) / 2)); hi[i] = v | 0; hx[i] = v - hi[i];
    }
    const up = (a: Float32Array, w: number, ix: number, fx: number, iy: number, fy: number): number => {
        const k = iy * w + ix;
        return (a[k] * (1 - fx) + a[k + 1] * fx) * (1 - fy) + (a[k + w] * (1 - fx) + a[k + w + 1] * fx) * fy;
    };
    // 起伏程度：离 8px 大势的平均偏差
    const devQ = new Float32Array(Q * Q);
    for (let y = 0; y < PW; y++) { const r = (y >> 2) * Q; for (let x = 0; x < PW; x++) devQ[r + (x >> 2)] += Math.abs(dem[y * PW + x] - up(b8, Q, qi[x], qx[x], qi[y], qx[y])) / 16; }
    const rough = blur(devQ, Q, Q, 1.25);
    // 大尺度坡度先在粗格上合成
    const gxQ = new Float32Array(Q * Q), gyQ = new Float32Array(Q * Q);
    for (let y = 1; y < Q - 1; y++) for (let x = 1; x < Q - 1; x++) {
        const i = y * Q + x;
        gxQ[i] = ((b8[i + 1] - b8[i - 1]) * 4.2 + (b18[i + 1] - b18[i - 1]) * 5.0) / 8;
        gyQ[i] = ((b8[i + Q] - b8[i - Q]) * 4.2 + (b18[i + Q] - b18[i - Q]) * 5.0) / 8;
    }
    const gxH = new Float32Array(HALF * HALF), gyH = new Float32Array(HALF * HALF);
    for (let y = 1; y < HALF - 1; y++) for (let x = 1; x < HALF - 1; x++) {
        const i = y * HALF + x;
        gxH[i] = (h3[i + 1] - h3[i - 1]) / 4 * 3.4; gyH[i] = (h3[i + HALF] - h3[i - HALF]) / 4 * 3.4;
    }

    // ── ② 林子：粗格点查森林模型，坐标带扭曲，免得露出掩膜方格 ──
    const G = z >= 9 ? 16 : 8, g0 = -Math.ceil(M / G) * G, gn = (256 - 2 * g0) / G + 2;
    const cov = new Float32Array(gn * gn), pot = new Float32Array(gn * gn), canopy = new Float32Array(gn * gn), line = new Float32Array(gn * gn), steppe = new Float32Array(gn * gn);
    let potMax = 0, steppeMax = 0;
    if (forestModelReady()) for (let j = 0; j < gn; j++) for (let i = 0; i < gn; i++) {
        const px = g0 + i * G, py = g0 + j * G, wx = (tx * 256 + px) * s9, wy = (ty * 256 + py) * s9;
        const wa = (noise(wx / 40, wy / 40, 1) - .5) * 50, wb = (noise(wx / 40, wy / 40, 2) - .5) * 50;
        const elev = b8[Math.max(0, Math.min(Q - 1, (py + P) >> 2)) * Q + Math.max(0, Math.min(Q - 1, (px + P) >> 2))];
        let c = 0, p = 0, d = 0, st = 0;
        for (const [ox, oy] of WARP_TAPS) {
            const la = latOfY(wy + oy + wb), ln = lngOfX(wx + ox + wa), pp = forestPotentialAt(la, ln) ?? 0;
            p += pp / WARP_TAPS.length;
            d += ZONE_CANOPY[envZoneAt(la, ln)] / WARP_TAPS.length;
            if (isForestSteppeAt(la, ln)) st += 1 / WARP_TAPS.length;
            if (pp > 0) c += (forestCoverAt(la, ln, year, elev) ?? 0) / WARP_TAPS.length;
        }
        const k = j * gn + i, la = latOfY(wy), ln = lngOfX(wx);
        cov[k] = c; pot[k] = p; canopy[k] = d; steppe[k] = st; if (st > steppeMax) steppeMax = st;
        line[k] = (treeLineAt(la - 1.2, ln) + treeLineAt(la - .4, ln) + treeLineAt(la + .4, ln) + treeLineAt(la + 1.2, ln)) / 4;
        if (p > potMax) potMax = p;
    }
    // 低频噪声 4px 一格（zoom 9 像素为尺，各级缩放图案一致）
    const nn = rw / 4 + 2, N0 = new Float32Array(nn * nn), N1 = new Float32Array(nn * nn), NP = new Float32Array(nn * nn), NG = new Float32Array(nn * nn), NS = new Float32Array(steppeMax > 0 ? nn * nn : 0);
    for (let j = 0; j < nn; j++) for (let i = 0; i < nn; i++) {
        const wx = (tx * 256 - M + i * 4) * s9, wy = (ty * 256 - M + j * 4) * s9, k = j * nn + i;
        const n1 = noise(wx / 46, wy / 46, 5), n0 = noise(wx / 13, wy / 13, 6);
        N1[k] = n1; N0[k] = n0; NG[k] = noise((tx * 256 - M + i * 4) / 19, (ty * 256 - M + j * 4) / 16, 9);
        // 森林草原的林块：三档噪声各转一个角度，林缘才不横平竖直
        if (steppeMax > 0) NS[k] = noise((wx * .8 + wy * .6) / 44, (wy * .8 - wx * .6) / 44, 12) * .50
            + noise((wx * .6 - wy * .8) / 20, (wy * .6 + wx * .8) / 20, 13) * .27 + noise((wx * .95 + wy * .31) / 9, (wy * .95 - wx * .31) / 9, 14) * .11;
        NP[k] = noise(wx / 150 + n1, wy / 120 + n0 * .3, 7) * .6 + noise(wx / 58, wy / 50, 8) * .4;
    }

    const az = light.azimuth * Math.PI / 180, SX = Math.sin(az), SY = -Math.cos(az), LZ = Math.sin(40 * Math.PI / 180), LH = Math.cos(40 * Math.PI / 180);
    /** 像素越细，同样的山在像素尺度上越缓：起伏与坡度按每像素米数折算回 zoom 9 中纬度的手感 */
    const mk = (256 / mpp) ** 0.8, sk = (mpp / 256) ** 0.35 * light.zFactor / 33;
    const steps: { o: number; k: number }[] = [];
    for (let k = 2; k <= 34; k += 2) steps.push({ o: Math.round(SY * k) * PW + Math.round(SX * k), k });

    const regionShade = new Float32Array(rw * rw), regionLit = new Float32Array(rw * rw), regionForest = new Float32Array(rw * rw);
    const flat = new Float32Array(65536), gold = new Float32Array(65536), grain = new Float32Array(65536), cliff = new Float32Array(65536), wooded = new Float32Array(65536), roughTile = new Float32Array(65536);
    let forestMax = 0;
    const northSlope = new Float32Array(rw);
    if (steppeMax > 0) for (let x = 0; x < rw; x++) northSlope[x] = sm(lngOfX((tx * 256 + x - M) * s9), 56, 66);
    const fine = z <= 10 ? 1 : 0.55;   // 高倍层高程自身有 1~2m 噪点，细坡度减半，免得平原像砂纸
    for (let y = 0; y < rw; y++) {
        const py = y + off, iy = qi[py], fy = qx[py], jy = hi[py], hy = hx[py];
        const gy = (y - M - g0) / G, giy = gy | 0, gfy = gy - giy, ny = y >> 2, nfy = (y & 3) / 4;
        for (let x = 0; x < rw; x++) {
            const px = x + off, i = py * PW + px, o = y * rw + x;
            // 粗格取值：同一套双线性权重给几张图共用
            const fx = qx[px], q00 = iy * Q + qi[px], a11 = fx * fy, a01 = fx - a11, a10 = fy - a11, a00 = 1 - fx - a10;
            const rg = (rough[q00] * a00 + rough[q00 + 1] * a01 + rough[q00 + Q] * a10 + rough[q00 + Q + 1] * a11) * mk;
            const d1x = (b1[i + 1] - b1[i - 1]) / 2, d1y = (b1[i + PW] - b1[i - PW]) / 2;
            const f3 = hx[px], k3 = jy * HALF + hi[px], c11 = f3 * hy, c01 = f3 - c11, c10 = hy - c11, c00 = 1 - f3 - c10;
            const h3x = gxH[k3] * c00 + gxH[k3 + 1] * c01 + gxH[k3 + HALF] * c10 + gxH[k3 + HALF + 1] * c11;
            const h3y = gyH[k3] * c00 + gyH[k3 + 1] * c01 + gyH[k3 + HALF] * c10 + gyH[k3 + HALF + 1] * c11;
            const bigX = gxQ[q00] * a00 + gxQ[q00 + 1] * a01 + gxQ[q00 + Q] * a10 + gxQ[q00 + Q + 1] * a11;
            const bigY = gyQ[q00] * a00 + gyQ[q00 + 1] * a01 + gyQ[q00 + Q] * a10 + gyQ[q00 + Q + 1] * a11;
            // 极高山（帕米尔、喜马拉雅）坡度本就到顶，压一压才留得住层次
            const ex = sk / mpp / (1 + Math.max(0, rg - 70) / 190);
            const gx = (d1x * 2.4 * fine + h3x + bigX) * ex, gyy = (d1y * 2.4 * fine + h3y + bigY) * ex;
            const lit = Math.max(0, (-gx * SX * LH - gyy * SY * LH + LZ) / Math.sqrt(gx * gx + gyy * gyy + 1)) / LZ;
            let sh = 0;
            if (rg > 3) for (const st of steps) {
                const over = b1[i + st.o] - b1[i] - st.k * mpp * .075;
                if (over > 0) { const v = Math.min(1, over * mk / 170) * (1 - st.k / 46); if (v > sh) sh = v; }
            }
            const mt = sm(rg, 9, 42), tpi = (b1[i] - (b18[q00] * a00 + b18[q00 + 1] * a01 + b18[q00 + Q] * a10 + b18[q00 + Q + 1] * a11)) * mk / (110 + rg * 1.6);
            let shade = (.34 + .66 * Math.pow(lit, 1.30)) * (1 - .44 * sh);
            shade *= 1 + Math.max(-.30, Math.min(.20, tpi * .22)) * (.3 + .7 * mt);
            if (shade > 1) shade = 1 + .34 * (1 - Math.exp(-(shade - 1) / .34));   // 阳坡封顶，不泛白发黄
            if (shade < .62) shade = .62 - (.62 - shade) * .72;                      // 山影不死黑
            shade = 1 + (shade - 1) * light.opacity;
            regionShade[o] = shade; regionLit[o] = lit;

            const nk = ny * nn + (x >> 2), nfx = (x & 3) / 4, e11 = nfx * nfy, e01 = nfx - e11, e10 = nfy - e11, e00 = 1 - nfx - e10;
            const n1 = N1[nk] * e00 + N1[nk + 1] * e01 + N1[nk + nn] * e10 + N1[nk + nn + 1] * e11;
            const n0 = N0[nk] * e00 + N0[nk + 1] * e01 + N0[nk + nn] * e10 + N0[nk + nn + 1] * e11;
            const np = NP[nk] * e00 + NP[nk + 1] * e01 + NP[nk + nn] * e10 + NP[nk + nn + 1] * e11;
            let f = 0, woodedHere = 0;
            if (potMax > .03) {
                const ggx = (x - M - g0) / G, gix = ggx | 0, gfx = ggx - gix;
                const p = up(pot, gn, gix, gfx, giy, gfy);
                woodedHere = sm(p, .15, .45);
                const st = up(steppe, gn, gix, gfx, giy, gfy);
                if (woodedHere > 0 || st > 0) {
                    const c = up(cov, gn, gix, gfx, giy, gfy), need = 1 - c / p;
                    const upland = sm(rg + (n1 - .5) * 16 + (n0 - .5) * 9, 7 + 9 * need, 17 + 22 * need);
                    // 没怎么开垦的地方（泰加、热带雨林、日耳曼森林）平地也是林
                    // （疏林区的平地敞着；密林里按大片噪声留林间草地）
                    const dens = up(canopy, gn, gix, gfx, giy, gfy);
                    const wild = sm(c + (n1 - .5) * .40 + (n0 - .5) * .34, .50, .82) * sm(dens, .55, .92) * (1 - .92 * sm(np + (n0 - .5) * .16, .56, .68));
                    const grove = sm(n1 * .62 + n0 * .38, .70 + .10 * need, .78 + .10 * need) * .9 * (1 - need * .45);
                    const tl = up(line, gn, gix, gfx, giy, gfy) + (n0 - .5) * 260;
                    f = Math.max(upland, wild, grove) * Math.min(1, p * 1.15) * dens * woodedHere;
                    // 森林草原：林子成块，块内照样郁闭，块外是草地；林占几成就圈出几成，先占沟谷坡岸和丘陵
                    if (st > 0) {
                        const field = NS[nk] * e00 + NS[nk + 1] * e01 + NS[nk + nn] * e10 + NS[nk + nn + 1] * e11 + sm(rg, 3, 20) * .16
                            // 乌拉尔以东干冷，林子只在背阴的北坡站得住，南坡是草
                            + northSlope[x] * sm(rg, 6, 24) * Math.max(-1, Math.min(1, gyy / (Math.hypot(gx, gyy) + .12))) * .20;
                        const gate = STEPPE_GATE_TOP - STEPPE_GATE_SPAN * Math.min(1, c / .5);
                        f += (sm(field, gate - .035, gate + .045) * dens * sm(c, .02, .10) - f) * st;
                    }
                    f *= 1 - sm(b1[i], tl - 300, tl + 150);
                }
            }
            regionForest[o] = f; if (f > forestMax) forestMax = f;

            const x0 = x - M, y0 = y - M;
            if (x0 < 0 || y0 < 0 || x0 > 255 || y0 > 255) continue;
            const t = y0 * 256 + x0, wx = tx * 256 + x0, wy = ty * 256 + y0;
            flat[t] = 1 - mt; wooded[t] = woodedHere; roughTile[t] = rg;
            gold[t] = sm(np, .42, .78) * (1 - mt);
            grain[t] = 1 + (NG[nk] * e00 + NG[nk + 1] * e01 + NG[nk + nn] * e10 + NG[nk + nn + 1] * e11 - .5) * .10 + (noise(wx / 3.1, wy / 2.3, 10) - .5) * .085 + (n0 - .5) * .07;
            cliff[t] = sm(Math.hypot(d1x, d1y) / mpp, .34, .62) * sm(lit, .85, 1.35) * .72;
        }
    }

    // 林下地面颜色：四角各查一次分区
    const floor = new Float32Array(4 * 4 * 3);
    for (let c = 0; c < 4; c++) {
        const la = latOfY((ty + (c >> 1)) * 256 * s9), ln = lngOfX((tx + (c & 1)) * 256 * s9), tone = ZONE_TONE[envZoneAt(la, ln)];
        for (let s = 0; s < 4; s++) { const tn = tone[localSeasonAtLat(s as CalendarSeason4, la)]; for (let k = 0; k < 3; k++) floor[(c * 4 + s) * 3 + k] = tn[k] + (k === 0 ? 6 : k === 1 ? 2 : 0); }
    }
    return {
        z, x: tx, y: ty, margin: M, rw, regionShade, regionLit, regionForest, flat, gold, grain, cliff, wooded, floor, rough: roughTile,
        snowSummer: new Uint8Array(65536), snowWinter: new Uint8Array(65536), hasForest: forestMax > .04,
    };
}
/** 森林草原圈林的门槛：林占近零 → 五成，按下面 field 的实际分布取分位，圈出来的面积才等于林占的成数 */
const STEPPE_GATE_TOP = .722, STEPPE_GATE_SPAN = .20;
const WARP_TAPS: readonly (readonly [number, number])[] = [[0, 0], [22, 9], [-20, 12], [7, -23], [-9, -17]];

// ── ③ 铺树 ─────────────────────────────────────────────

interface Sprite { w: number; h: number; /** 不透明像素 [dx, dy, r, g, b, a] × n */ px: Float32Array }
let atlas: { data: Uint8ClampedArray; w: number } | null = null;
let assetsLoading: Promise<void> | null = null;
const spriteCache = new Map<string, Sprite>();

/** 只载树图集（植被层在主线程画零星小树也用它）。返回载没载到 */
let treeAtlasLoading: Promise<boolean> | null = null;
export function loadPaintedTreeAtlas(): Promise<boolean> {
    if (atlas) return Promise.resolve(true);
    return treeAtlasLoading ??= (async () => {
        try {
            const resp = await fetch(PAINTED_TREE_ATLAS_URL);
            if (!resp.ok) return false;
            const bmp = await createImageBitmap(await resp.blob());
            const ctx = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d', { willReadFrequently: true });
            if (ctx) { ctx.drawImage(bmp, 0, 0); atlas = { data: ctx.getImageData(0, 0, bmp.width, bmp.height).data, w: bmp.width }; }
            bmp.close();
            return !!atlas;
        } catch { return false; }
        finally { treeAtlasLoading = null; }
    })();
}

/** 树图集、森林掩膜、土地利用掩膜：第一次出图前载入。载不到也照常出图（只是没有树），下一块瓦片再试 */
export function loadPaintedAssets(): Promise<void> {
    if (atlas && forestModelReady()) return Promise.resolve();
    return assetsLoading ??= (async () => {
        await Promise.all([loadPaintedTreeAtlas(), loadStrategicForestMask(), loadLandUseMask()]);
        assetsLoading = null;
    })();
}

function sprite(asset: string, frame: number, height: number, tone: TreeTone): Sprite | null {
    const frames = PAINTED_TREE_ATLAS[asset];
    if (!atlas || !frames) return null;
    const [sx, sy, sw, sh] = frames[frame % frames.length];
    const h = Math.max(3, Math.round(height * Math.max(.62, Math.min(1.12, sh / 46)))), w = Math.max(3, Math.round(sw * h / sh));
    const key = `${asset}|${frame % frames.length}|${h}|${tone[0]},${tone[1]},${tone[2]}`;
    const hit = spriteCache.get(key);
    if (hit) return hit;
    // 各树种素材明暗差很多（枫、柳特别亮），先拉到同一档，成片时才是一片林子、山势才看得出来
    let sum = 0, cnt = 0;
    for (let v = 0; v < sh; v++) for (let u = 0; u < sw; u++) { const i = ((sy + v) * atlas.w + sx + u) * 4, d = atlas.data; if (d[i + 3] > 200) { sum += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; cnt++; } }
    const even = Math.pow(82 / Math.max(30, cnt ? sum / cnt : 82), .75);
    const px: number[] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const x0 = Math.floor(x * sw / w), x1 = Math.max(x0 + 1, Math.ceil((x + 1) * sw / w)), y0 = Math.floor(y * sh / h), y1 = Math.max(y0 + 1, Math.ceil((y + 1) * sh / h));
        let r = 0, g = 0, b = 0, a = 0, n = 0;
        for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) { const i = ((sy + v) * atlas.w + sx + u) * 4, al = atlas.data[i + 3]; r += atlas.data[i] * al; g += atlas.data[i + 1] * al; b += atlas.data[i + 2] * al; a += al; n++; }
        const al = a / n / 255;
        if (al < .05) continue;
        r *= even / a; g *= even / a; b *= even / a;
        const l = (r * .3 + g * .59 + b * .11) / 88;
        const own = r > g * 1.6 ? .32 : .45;   // 红枫收一点，秋山是染红，不是撒红点
        px.push(x - (w >> 1), y - h + 2, (r * own + tone[0] * l * (1 - own)) * 1.10, (g * own + tone[1] * l * (1 - own)) * 1.02, (b * own + tone[2] * l * (1 - own)) * .86, al);
    }
    const out = { w, h, px: new Float32Array(px) };
    if (spriteCache.size > 3000) spriteCache.clear();
    spriteCache.set(key, out);
    return out;
}

/** 小树的高度（像素）：地面铺的树和植被层的零星树同一把尺子，roll 取 0..1 */
export const paintedTreeHeight = (roll: number, treeK: number): number => (6.5 + 4.5 * roll) * treeK;

/** 这里、这一季（当地季节）的林色 */
export const paintedTreeTone = (lat: number, lng: number, localSeason: number): TreeTone => ZONE_TONE[envZoneAt(lat, lng)][localSeason];

/** 平地上的光影系数（stampPaintedTrees 里山势光影 = 1 时的值） */
const FLAT_TREE_SHADE = .62 + .38 * 1.30;
const treeImages = new Map<string, OffscreenCanvas>();

/** 一棵小树的成图，根部落在 (width >> 1, height - 2)；图集没载到或没有这种树时返回 null */
export function paintedTreeImage(asset: string, frame: number, height: number, tone: TreeTone, snow: boolean): OffscreenCanvas | null {
    const sp = sprite(asset, frame, height, tone);
    if (!sp) return null;
    const key = `${asset}|${frame}|${sp.h}|${tone[0]},${tone[1]},${tone[2]}|${snow ? 1 : 0}`;
    const hit = treeImages.get(key);
    if (hit) return hit;
    const img = new ImageData(sp.w, sp.h), d = img.data, p = sp.px;
    for (let i = 0; i < p.length; i += 6) {
        const o = ((p[i + 1] + sp.h - 2) * sp.w + p[i] + (sp.w >> 1)) * 4;
        const w = snow ? .85 * (1 - .6 * (p[i + 1] + sp.h - 2) / sp.h) : 0;
        d[o] = (p[i + 2] + (225 - p[i + 2]) * w) * FLAT_TREE_SHADE;
        d[o + 1] = (p[i + 3] + (232 - p[i + 3]) * w) * FLAT_TREE_SHADE;
        d[o + 2] = (p[i + 4] + (242 - p[i + 4]) * w) * FLAT_TREE_SHADE;
        d[o + 3] = p[i + 5] * 255;
    }
    const cv = new OffscreenCanvas(sp.w, sp.h);
    cv.getContext('2d')?.putImageData(img, 0, 0);
    if (treeImages.size > 3000) treeImages.clear();
    treeImages.set(key, cv);
    return cv;
}

/** 据点在 zoom 9 世界像素里的位置 */
let cityPx: Float32Array | null = null;
function cityPixels(): Float32Array {
    if (cityPx) return cityPx;
    cityPx = new Float32Array(CITIES_V2.length * 2);
    CITIES_V2.forEach((c, i) => {
        const s = Math.sin(c.lat * Math.PI / 180);
        cityPx![i * 2] = (c.lng + 180) / 360 * 131072;
        cityPx![i * 2 + 1] = (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 131072;
    });
    return cityPx;
}

/** 林间让路、城边让地（zoom 9 像素）：路两侧 5px 内不长树、到 9px 恢复；据点 40px 内不长树、到 62px 恢复 */
function makeClearing(tx: number, ty: number, s9: number, padPx: number): (x9: number, y9: number) => number {
    const x0 = (tx * 256 - padPx) * s9 - 64, y0 = (ty * 256 - padPx) * s9 - 64, x1 = ((tx + 1) * 256 + padPx) * s9 + 64, y1 = ((ty + 1) * 256 + padPx) * s9 + 64;
    const roads: number[] = [], cities: number[] = [], cp = cityPixels();
    for (let i = 0; i < cp.length; i += 2) if (cp[i] > x0 && cp[i] < x1 && cp[i + 1] > y0 && cp[i + 1] < y1) cities.push(cp[i], cp[i + 1]);
    if (roadSegs) for (let i = 0; i < roadSegs.length; i += 4) {
        const ax = roadSegs[i], ay = roadSegs[i + 1], bx = roadSegs[i + 2], by = roadSegs[i + 3];
        if ((ax < x0 && bx < x0) || (ax > x1 && bx > x1) || (ay < y0 && by < y0) || (ay > y1 && by > y1)) continue;
        roads.push(ax, ay, bx, by);
    }
    return (x, y) => {
        let keep = 1;
        for (let i = 0; i < cities.length; i += 2) { const d = Math.hypot(x - cities[i], (y - cities[i + 1]) * 1.25); if (d < 62) keep *= sm(d, 40, 62); }
        if (keep <= 0) return 0;
        let best = 81;
        for (let i = 0; i < roads.length; i += 4) {
            const ax = roads[i], ay = roads[i + 1], dx = roads[i + 2] - ax, dy = roads[i + 3] - ay, l2 = dx * dx + dy * dy;
            let t = l2 > 0 ? ((x - ax) * dx + (y - ay) * dy) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
            const ex = x - ax - dx * t, ey = y - ay - dy * t, d2 = ex * ex + ey * ey;
            if (d2 < best) best = d2;
        }
        return best < 81 ? keep * sm(Math.sqrt(best), 5, 9) : keep;
    };
}

/** 把树铺到四季画面上（outs 依次为日历春夏秋冬；缺的传 null）。返回画了多少棵 */
export function stampPaintedTrees(t: PaintedTile, outs: readonly (Uint8ClampedArray | null)[], water: Uint8Array | null): number {
    const { k: treeK, cell: C } = treeStyle(t.z);
    if (!t.hasForest || !atlas || treeK === 0) return 0;
    const M = t.margin, s9 = 2 ** (9 - t.z), ox = t.x * 256, oy = t.y * 256, rw = t.rw;
    const keepAt = makeClearing(t.x, t.y, s9, M);
    const cx0 = Math.floor((ox - M + 2) / C), cx1 = Math.floor((ox + 255 + M - 2) / C), cy0 = Math.floor((oy - 3) / C), cy1 = Math.floor((oy + 255 + M - 2) / C);
    let count = 0;
    const row: { x: number; y: number; qx: number }[] = [];
    for (let qy = cy0; qy <= cy1; qy++) {
        row.length = 0;
        for (let qx = cx0; qx <= cx1; qx++) row.push({ x: Math.floor((qx + hash(qx, qy, 21)) * C) - ox, y: Math.floor((qy + hash(qx, qy, 22)) * C) - oy, qx });
        row.sort((a, b) => a.y - b.y || a.x - b.x);
        for (const { x, y, qx } of row) {
            const rx = x + M, ry = y + M;
            if (rx < 0 || ry < 0 || rx >= rw || ry >= rw) continue;
            const o = ry * rw + rx, f = t.regionForest[o];
            if (f < .03) continue;
            const wx = (ox + x) * s9, wy = (oy + y) * s9;
            const open = sm(t.regionLit[o], 1.04, 1.34) * .80, clump = .55 + .75 * noise(wx / 17, wy / 15, 23);
            if (hash(qx, qy, 24) > f * (1 - open) * clump) continue;
            const inTile = x >= 0 && y >= 0 && x < 256 && y < 256;
            if (inTile && water && (water[y * 256 + x] || water[Math.max(0, y - 6) * 256 + x])) continue;
            if (hash(qx, qy, 29) > keepAt(wx, wy - 3)) continue;
            // 树种：成片聚生；查分区时坐标抖一抖，两区交界处的树自然混交，不出直边
            const la = latOfY(wy + (hash(qx, qy, 30) - .5) * 150), ln = lngOfX(wx + (hash(qx, qy, 31) - .5) * 150);
            const kind = noise(wx / 30, wy / 30, 25) * .7 + hash(qx, qy, 26) * .3;
            const base = plantTreeAt(la, ln, Math.max(0, Math.min(.999, (kind - .2) / .6)));
            const tones = ZONE_TONE[envZoneAt(la, ln)];
            const hh = paintedTreeHeight(hash(qx, qy, 27), treeK), fr = Math.floor(hash(qx, qy, 32) * 4);
            const sh = Math.max(.30, Math.min(1.36, .62 + (t.regionShade[o] - .62) * 1.30)) * (.90 + .2 * hash(qx, qy, 28));
            const ci = Math.max(0, Math.min(255, y)) * 256 + Math.max(0, Math.min(255, x));
            count++;
            for (let s = 0; s < 4; s++) {
                const out = outs[s];
                if (!out) continue;
                const ls = localSeasonAtLat(s as CalendarSeason4, la);
                // 积雪由下面的 wn 按当地雪量染白，这里一律取无雪形态，免得雪线两侧换树种露出边界。
                // 普通竹素材缩小后发黄像枯草，同族改用茂竹素材
                let asset = seasonalDeTree(base, ls, false);
                if (asset === 'BAMBOO') asset = 'LUSH_BAMBOO';
                const sp = sprite(asset, fr, hh, tones[ls]);
                if (!sp) continue;
                const wn = (s === 3 ? t.snowWinter[ci] : s === 1 ? t.snowSummer[ci] : 0) / 255 * .85;
                const p = sp.px;
                for (let i = 0; i < p.length; i += 6) {
                    const X = x + p[i], Y = y + p[i + 1];
                    if (X < 0 || Y < 0 || X > 255 || Y > 255) continue;
                    const w = wn > 0 ? wn * (1 - .6 * (p[i + 1] + sp.h - 2) / sp.h) : 0, al = p[i + 5], d = (Y * 256 + X) * 4;
                    out[d] += (Math.min(255, (p[i + 2] + (225 - p[i + 2]) * w) * sh) - out[d]) * al;
                    out[d + 1] += (Math.min(255, (p[i + 3] + (232 - p[i + 3]) * w) * sh) - out[d + 1]) * al;
                    out[d + 2] += (Math.min(255, (p[i + 4] + (242 - p[i + 4]) * w) * sh) - out[d + 2]) * al;
                }
            }
        }
    }
    return count;
}
