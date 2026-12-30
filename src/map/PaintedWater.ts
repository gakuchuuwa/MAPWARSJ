/**
 * 写实江河湖海（水面 Worker 内运行）。以 ZOOM 9 为准，别的级只跟着缩放。
 *
 * 旧画法的毛病：河是一条等宽的浅蓝管子，和影像掩膜的河道错开叠成双股；海岸套一圈等宽亮边；江河不分清浊；冬天不封冻。
 * 新画法：掩膜与河流中心线先合成**一片**水体，再按离岸距离、岸坡、真实水深、含沙量上色；
 * 所有噪声按世界像素取值，跨瓦片连续；陆地侧只画一圈湿滩（半透明），不碰地面本身。
 */
import { smoothRiverLine } from './RiverGeometry';
import type { RiverLinesMessage } from './paintedRivers';
import { eraseModernReservoirs } from './modernReservoirs';
import { ancientDryZone, ancientWaterAt, fillAncientLakes, NO_ANCIENT_LAKES, setCurrentAncientLakes } from './ancientLakes';
import { riverIceAt } from '../world/environment/riverIce';
import { DEFAULT_RIVER_SILT } from '../world/environment/riverCatalog';
import { sampleRipples, waterDetailAt, type StrategicWaterResult, type WaterTileMask } from './StrategicWaterMaterial';

/** 外扩像素：水体合并、离岸距离都要看到邻块这么远 */
export const WATER_PAD = 32;
const P = WATER_PAD, Z9 = 131072;

export interface WaterFields {
    /** 外扩区逐像素水深权重 0（岸/陆）~65535（深海），粗级高程平滑而来 */
    depth: Uint16Array;
    /** 外扩区逐像素岸坡：粗级高程每格升降（米，封顶 255） */
    relief: Uint8Array;
}
export interface PaintedWaterResult extends StrategicWaterResult {
    /** 封冻版；本块冬天不结冰时为 null */
    winter: Uint8ClampedArray | null;
}

const clamp01 = (v: number): number => v <= 0 ? 0 : v >= 1 ? 1 : v;
const sm = (a: number, b: number, v: number): number => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (x: number, y: number, s: number): number => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** 世界像素值噪声 0~1，period＝格距 */
const noise = (x: number, y: number, period: number, s: number): number => {
    x /= period; y /= period;
    const ix = Math.floor(x), iy = Math.floor(y);
    let fx = x - ix, fy = y - iy;
    fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy);
    const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
};

// ── 河流中心线：收到后只算包围盒，某条河第一次入镜才圆滑 ─────────────────────────
interface RiverLine { x0: number; y0: number; x1: number; y1: number; from: number; to: number; rank: number; silt: number; lake: boolean; canal: number; chunks: RiverChunk[] | null }
/** 一小段河：点为 ZOOM 9 世界像素，along＝沿河里程（像素） */
interface RiverChunk { x0: number; y0: number; x1: number; y1: number; pts: Float32Array; along: Float32Array }
let coords: Float32Array | null = null;
let rivers: RiverLine[] = [];
/** 浑水河的两个线端；line＝从线端往上游的点，古海岸比今天靠内时要退到当年的岸边 */
let ends: { line: [number, number][]; silt: number; canal: number }[] = [];
let mouths: { x: number; y: number; silt: number }[] | null = null;
let resolveRivers: () => void = () => { };
const riversReady = new Promise<void>(r => { resolveRivers = r; });
let canalBits = 0;
let lakeEpoch = NO_ANCIENT_LAKES;

const mx = (lng: number): number => (lng + 180) / 360 * Z9;
const my = (lat: number): number => { const s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * Z9; };

/** 咸海里的河线按退缩后的湖岸收尾，线头在满湖中央，那里不画浑水舌 */
const inAral = (lng: number, lat: number): boolean => lng > 57.9 && lng < 62.3 && lat > 43.2 && lat < 47;

export function setPaintedRiverLines(lines: RiverLinesMessage['lines']): void {
    rivers = []; ends = []; mouths = null; coords = lines?.coords ?? null;
    if (lines) for (let k = 0; k < lines.rank.length; k++) {
        const from = lines.start[k], to = lines.start[k + 1];
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let i = from; i < to; i++) {
            const x = mx(lines.coords[i * 2]), y = my(lines.coords[i * 2 + 1]);
            if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
        rivers.push({ x0, y0, x1, y1, from, to, rank: lines.rank[k], silt: lines.silt[k], lake: lines.lake[k] === 1, canal: lines.canal[k], chunks: null });
        // 浑水舌只在海里显形，内陆的线头落在陆上，画不出来
        if (lines.silt[k] >= 0.3 && !lines.lake[k]) for (const step of [1, -1]) {
            const line: [number, number][] = [];
            for (let i = step > 0 ? from : to - 1; i >= from && i < to; i += step) line.push([lines.coords[i * 2], lines.coords[i * 2 + 1]]);
            if (!inAral(line[0][0], line[0][1])) ends.push({ line: line.map(c => [mx(c[0]), my(c[1])]), silt: lines.silt[k], canal: lines.canal[k] });
        }
    }
    resolveRivers();
}
export const waitPaintedRivers = (): Promise<unknown> => Promise.race([riversReady, new Promise(r => setTimeout(r, 10000))]);
export function setOpenCanals(bits: number): void { if (bits !== canalBits) { canalBits = bits; mouths = null; } }
export function setAncientLakes(epoch: number): void { if (epoch !== lakeEpoch) { lakeEpoch = epoch; setCurrentAncientLakes(epoch); mouths = null; } }
/** 当年有水的河口；整条都在水里的（近代才淤出来的河段）没有河口 */
function openMouths(): { x: number; y: number; silt: number }[] {
    return mouths ??= ends.flatMap(e => {
        if (e.canal && !(canalBits >> e.canal & 1)) return [];
        const p = e.line.find(c => ancientWaterAt(c[0], c[1]) !== true);
        return p ? [{ x: p[0], y: p[1], silt: e.silt }] : [];
    });
}

function chunksOf(r: RiverLine): RiverChunk[] {
    if (r.chunks) return r.chunks;
    const raw: [number, number][] = [];
    for (let i = r.from; i < r.to; i++) raw.push([coords![i * 2], coords![i * 2 + 1]]);
    const xs: number[] = [], ys: number[] = [], al: number[] = [];
    let run = 0;
    const line = smoothRiverLine(raw);
    line.forEach((c, i) => {
        const x = mx(c[0]), y = my(c[1]), n = xs.length;
        if (n > 0) {
            const d = Math.hypot(x - xs[n - 1], y - ys[n - 1]);
            if (d < 0.5 && i < line.length - 1) return;
            run += d;
        }
        xs.push(x); ys.push(y); al.push(run);
    });
    const out: RiverChunk[] = [];
    for (let a = 0; a < xs.length - 1; a += 48) {
        const b = Math.min(xs.length - 1, a + 48), m = b - a + 1;
        const c: RiverChunk = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, pts: new Float32Array(m * 2), along: new Float32Array(m) };
        for (let i = 0; i < m; i++) {
            const x = c.pts[i * 2] = xs[a + i], y = c.pts[i * 2 + 1] = ys[a + i];
            c.along[i] = al[a + i];
            if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
        }
        out.push(c);
    }
    return r.chunks = out;
}

/** ZOOM 9 的河面半宽（像素）：干流宽、支流细，差距比旧线宽拉得开 */
const halfWidth = (rank: number): number => 4.6 * (1.6 - (rank - 1) * 0.1) / 2;

// ── 计算用缓冲（Worker 单线程，逐块复用）─────────────────────────────────────────
let N = 0, PW = 0, PH = 0;
let bufs: Float32Array[] = [];
let bytes: Uint8Array[] = [];
function ensure(w: number, h: number): void {
    if (PW === w && PH === h) return;
    PW = w; PH = h; N = w * h;
    bufs = Array.from({ length: 10 }, () => new Float32Array(N));
    bytes = Array.from({ length: 3 }, () => new Uint8Array(N));
}

function blur3(src: Float32Array, dst: Float32Array, tmp: Float32Array): void {
    for (let y = 0; y < PH; y++) {
        const r = y * PW;
        tmp[r] = (src[r] * 2 + src[r + 1]) / 3;
        for (let x = 1; x < PW - 1; x++) tmp[r + x] = (src[r + x - 1] + src[r + x] + src[r + x + 1]) / 3;
        tmp[r + PW - 1] = (src[r + PW - 1] * 2 + src[r + PW - 2]) / 3;
    }
    for (let y = 0; y < PH; y++) {
        const r = y * PW, u = y ? r - PW : r, d = y < PH - 1 ? r + PW : r;
        for (let x = 0; x < PW; x++) dst[r + x] = (tmp[u + x] + tmp[r + x] + tmp[d + x]) / 3;
    }
}

/** 八邻域距离：d 里 0 为源点，其余先填大数 */
function spread(d: Float32Array): void {
    const S = Math.SQRT2;
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
        const i = y * PW + x; let v = d[i];
        if (v === 0) continue;
        if (x && d[i - 1] + 1 < v) v = d[i - 1] + 1;
        if (y) {
            if (d[i - PW] + 1 < v) v = d[i - PW] + 1;
            if (x && d[i - PW - 1] + S < v) v = d[i - PW - 1] + S;
            if (x < PW - 1 && d[i - PW + 1] + S < v) v = d[i - PW + 1] + S;
        }
        d[i] = v;
    }
    for (let y = PH - 1; y >= 0; y--) for (let x = PW - 1; x >= 0; x--) {
        const i = y * PW + x; let v = d[i];
        if (v === 0) continue;
        if (x < PW - 1 && d[i + 1] + 1 < v) v = d[i + 1] + 1;
        if (y < PH - 1) {
            if (d[i + PW] + 1 < v) v = d[i + PW] + 1;
            if (x < PW - 1 && d[i + PW + 1] + S < v) v = d[i + PW + 1] + S;
            if (x && d[i + PW - 1] + S < v) v = d[i + PW - 1] + S;
        }
        d[i] = v;
    }
}

// ── 水色 ─────────────────────────────────────────────────────────────────────────
const RIVER_EDGE = [104, 148, 132], RIVER = [58, 126, 144], LAKE = [44, 100, 124];
const MUD = [176, 152, 96], MUD_CORE = [158, 164, 128];
const SEA_EDGE_CLEAR = [112, 168, 152], SEA_EDGE_MUD = [132, 146, 118];
const SHELF_CLEAR = [58, 140, 152], SHELF_MUD = [70, 124, 128];
const MID = [34, 94, 126], DEEP = [22, 62, 100];
const SAND = [182, 164, 122], WET = [104, 104, 70];
/** 湖心色：湖色掺一点天然河水的底色，与逐像素算法在远岸处的结果一致 */
const LAKE_FAR = LAKE.map((v, c) => v + (MUD[c] + MUD_CORE[c] - MUD[c] - v) * DEFAULT_RIVER_SILT * 0.48);
const ICE = [206, 218, 227], ICE_BLUE = [150, 180, 198], CRACK = [98, 132, 154];

const CELL = 4, GN = 256 / CELL + 1;
/** 大尺度噪声只在 4 像素格点上算，像素处插值：省掉八成噪声计算，肉眼无差 */
const lowNoise = (fn: (wx: number, wy: number) => number, gx: number, gy: number): Float32Array => {
    const g = new Float32Array(GN * GN);
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) g[j * GN + i] = fn(gx + i * CELL, gy + j * CELL);
    return g;
};

/** 古代海湾一律当几米深的浅海 */
const ANCIENT_SEA_DEPTH = 0.12;
/** 离岸到这里，浅滩过渡已全部走完（最宽浅滩 × 1.55 ≤ 此值） */
const FAR = 31.9;
/** 大河入海口的浑水舌强度 */
function plumeAt(m: { x: number; y: number; silt: number }, wx: number, wy: number, k: number, U: number): number {
    const ex = wx - m.x * k, ey = wy - m.y * k, dist = Math.sqrt(ex * ex + ey * ey) / U, edge = 24 + 46 * m.silt;
    return dist > edge + 13 ? 0 : m.silt * 0.62 * sm(edge, 3, dist + (noise(wx, wy, 30, 34) - 0.5) * 26);
}
/** 海底起伏：同一束西北光，深浅坡略分明暗 */
const seabed = (depth: Uint16Array, i: number): number => Math.max(-7, Math.min(7, (depth[i - PW * 3 - 3] - depth[i + PW * 3 + 3]) * (-70 / 65535)));

/** 水面叠在湿滩之上，写一个像素 */
function put(buf: Uint8ClampedArray, o: number, a: number, r: number, g: number, b: number, bank: number, br: number, bg: number, bb: number): void {
    const under = bank * (1 - a), alpha = a + under;
    if (alpha <= 0.004) return;
    buf[o] = (r * a + br * under) / alpha; buf[o + 1] = (g * a + bg * under) / alpha; buf[o + 2] = (b * a + bb * under) / alpha; buf[o + 3] = alpha * 255;
}

/** 本块外扩区的掩膜：邻块没到就顺延本块边缘 */
function gatherMask(tile: WaterTileMask, tiles: ReadonlyMap<string, WaterTileMask>, out: Uint8Array): void {
    const { width: w, height: h, mask } = tile, world = 2 ** tile.z;
    for (let ty = -1; ty <= 1; ty++) for (let tx = -1; tx <= 1; tx++) {
        const nx = ((tile.x + tx) % world + world) % world;
        const m = tx === 0 && ty === 0 ? mask : tiles.get(`${tile.z}/${nx}/${tile.y + ty}`)?.mask;
        const ya = ty < 0 ? -P : ty > 0 ? h : 0, yb = ty < 0 ? 0 : ty > 0 ? h + P : h;
        const xa = tx < 0 ? -P : tx > 0 ? w : 0, xb = tx < 0 ? 0 : tx > 0 ? w + P : w;
        for (let y = ya; y < yb; y++) {
            const o = (y + P) * PW + P;
            if (m) { const s = (y - ty * h) * w - tx * w; for (let x = xa; x < xb; x++) out[o + x] = m[s + x]; }
            else { const s = Math.max(0, Math.min(h - 1, y)) * w; for (let x = xa; x < xb; x++) out[o + x] = mask[s + (x < 0 ? 0 : x >= w ? w - 1 : x)]; }
        }
    }
}

/**
 * 邻块到齐后要不要重画本块：对方贴边 32 像素里的水陆，与「顺延本块边缘」的猜测有出入才要。
 */
export function neighborChangesTile(tile: WaterTileMask, nb: WaterTileMask, dx: number, dy: number): boolean {
    const { width: w, height: h, mask } = tile;
    const ya = dy < 0 ? h - P : 0, yb = dy > 0 ? P : h, xa = dx < 0 ? w - P : 0, xb = dx > 0 ? P : w;
    for (let y = ya; y < yb; y++) {
        const ey = dy < 0 ? 0 : dy > 0 ? h - 1 : y;
        for (let x = xa; x < xb; x++) if (nb.mask[y * w + x] !== mask[ey * w + (dx < 0 ? 0 : dx > 0 ? w - 1 : x)]) return true;
    }
    return false;
}

export function renderPaintedWater(
    tile: WaterTileMask, tiles: ReadonlyMap<string, WaterTileMask>, detail: Float32Array | null, fields: WaterFields | null,
): PaintedWaterResult | null {
    const { width: w, height: h, z } = tile;
    ensure(w + P * 2, h + P * 2);
    const mask = bytes[0], salt = bytes[2];
    const GX = tile.x * w, GY = tile.y * h, OX = GX - P, OY = GY - P;
    const k = 2 ** (z - 9);                                                   // 本级 1 像素 = 1/k 个 ZOOM 9 像素
    const U = z >= 12 ? 2 : z >= 10 ? 1.5 : z <= 7 ? 0.6 : 1;                  // 线条粗细随级
    gatherMask(tile, tiles, mask);
    let reservoir = eraseModernReservoirs(mask, PW, PH, z, OX, OY);
    const dry = ancientDryZone(PW, PH, z, OX, OY, lakeEpoch);
    if (dry && reservoir) for (let i = 0; i < N; i++) dry[i] |= reservoir[i];
    reservoir = dry ?? reservoir;
    // 古代的海今天是陆地，高程算不出水深：记下来按浅海上色
    salt.fill(0);
    if (fillAncientLakes(mask, PW, PH, z, OX, OY, lakeEpoch)) for (let i = 0; i < N; i++) if (mask[i] === 2) { mask[i] = 1; salt[i] = 1; }

    // ── 1. 河流中心线 → 距离场（正＝河面内）、沿河里程、横向位置、含沙量
    const [rf, along, across, silt, cov, a1, a2, sd, tmp] = bufs;
    rf.fill(-99); silt.fill(0); sd.fill(0); tmp.fill(0);                       // silt／sd／tmp 先当含沙量的加权和、权重、远近淡出，铺完再合成
    const siltK = Math.max(1, Math.min(4, k));                               // 放大后河面宽几倍，含沙量也要铺得开几倍
    let hasRiver = false;
    if (z >= 8 && coords) for (const r of rivers) {
        if (r.canal && !(canalBits >> r.canal & 1)) continue;
        if (r.lake && !reservoir) continue;
        const muddy = r.silt > DEFAULT_RIVER_SILT + 0.02, lo = muddy ? -19 * siltK : -9, hi = muddy ? -9 * siltK : -2, mass = 1 + 30 * r.silt;
        const hw0 = halfWidth(r.rank) * U, R = hw0 * 1.3 - lo + 1;
        if (r.x1 * k < OX - R || r.x0 * k > OX + PW + R || r.y1 * k < OY - R || r.y0 * k > OY + PH + R) continue;
        for (const c of chunksOf(r)) {
            if (c.x1 * k < OX - R || c.x0 * k > OX + PW + R || c.y1 * k < OY - R || c.y0 * k > OY + PH + R) continue;
            for (let q = 1; q < c.along.length; q++) {
                const ax = c.pts[q * 2 - 2] * k - OX, ay = c.pts[q * 2 - 1] * k - OY, bx = c.pts[q * 2] * k - OX, by = c.pts[q * 2 + 1] * k - OY;
                const xa = Math.max(0, Math.floor(Math.min(ax, bx) - R)), xb = Math.min(PW - 1, Math.ceil(Math.max(ax, bx) + R));
                const ya = Math.max(0, Math.floor(Math.min(ay, by) - R)), yb = Math.min(PH - 1, Math.ceil(Math.max(ay, by) + R));
                if (xa > xb || ya > yb) continue;
                const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-6, L = Math.sqrt(L2);
                const la = c.along[q - 1], lb = c.along[q];
                // 河面宽窄沿河起伏
                const wa = hw0 * (0.76 + 0.48 * noise(la, r.from, 19, 3)), wb = hw0 * (0.76 + 0.48 * noise(lb, r.from, 19, 3));
                for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
                    const px = x + 0.5 - ax, py = y + 0.5 - ay, t = clamp01((px * dx + py * dy) / L2);
                    const ex = px - dx * t, ey = py - dy * t, v = wa + (wb - wa) * t - Math.sqrt(ex * ex + ey * ey), i = y * PW + x;
                    if (v <= lo || (r.lake && !reservoir![i])) continue;
                    const f = sm(lo, hi, v);
                    sd[i] += f * mass; silt[i] += f * mass * r.silt; if (f > tmp[i]) tmp[i] = f;
                    if (v <= rf[i]) continue;
                    rf[i] = v; along[i] = la + (lb - la) * t; across[i] = (dx * py - dy * px) / L;
                    hasRiver = true;
                }
            }
        }
    }
    let water = 0;
    for (let i = 0; i < N; i++) { water += mask[i]; silt[i] = DEFAULT_RIVER_SILT + (sd[i] > 0 ? silt[i] / sd[i] - DEFAULT_RIVER_SILT : 0) * tmp[i]; }
    if (!water && !hasRiver) return null;

    // ── 2. 合成一片水体 → 带符号离岸距离 sd（正＝水）
    if (water === N) sd.fill(P + 1);
    else {
        for (let i = 0; i < N; i++) a1[i] = mask[i];
        blur3(a1, a2, tmp); blur3(a2, cov, tmp);
        const close = 3.2 * U;
        for (let i = 0; i < N; i++) a1[i] = cov[i] > 0.42 || rf[i] > 0 ? 0 : 1e4;
        spread(a1);                                                           // 先胀后缩：并行的两股、断开的碎块接成一条
        for (let i = 0; i < N; i++) a2[i] = a1[i] <= close ? 1e4 : 0;
        spread(a2);
        const wet = bytes[1];
        for (let i = 0; i < N; i++) wet[i] = a1[i] === 0 || a2[i] > close ? 1 : 0;
        for (let i = 0; i < N; i++) { a1[i] = wet[i] ? 1e4 : 0; a2[i] = wet[i] ? 0 : 1e4; }
        spread(a1); spread(a2);
        for (let i = 0; i < N; i++) a1[i] = wet[i] ? Math.min(P + 1, a1[i]) - 0.5 : 0.5 - Math.min(P + 1, a2[i]);
        blur3(a1, a2, tmp); blur3(a2, sd, tmp);
    }

    // ── 3. 冬季封冻权重：四角取值再插值
    const latAt = (wy: number): number => Math.atan(Math.sinh(Math.PI * (1 - 2 * wy / (2 ** z * h)))) * 180 / Math.PI;
    const lngAt = (wx: number): number => wx / (2 ** z * w) * 360 - 180;
    const G = 4, ice = new Float32Array((G + 1) * (G + 1));
    let iceMax = 0;
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) iceMax = Math.max(iceMax, ice[j * (G + 1) + i] = riverIceAt(latAt(GY + j * h / G), lngAt(GX + i * w / G)));
    const plumes = openMouths().filter(m => m.x * k > GX - 80 * U && m.x * k < GX + w + 80 * U && m.y * k > GY - 80 * U && m.y * k < GY + h + 80 * U);

    // ── 4. 上色
    const out = new Uint8ClampedArray(w * h * 4), winter = iceMax > 0.02 ? new Uint8ClampedArray(w * h * 4) : null;
    const waves: number[] = [];
    const nBig = lowNoise((x, y) => (noise(x, y, 130, 41) - 0.5) * 9 + (noise(x, y, 43, 42) - 0.5) * 6, GX, GY);
    const nReach = lowNoise((x, y) => 0.45 + 1.1 * noise(x, y, 44, 32), GX, GY);
    const nDeep = lowNoise((x, y) => (noise(x, y, 90, 33) - 0.5) * 0.14, GX, GY);
    const at = (x: number, y: number): number => sd[y * PW + x];
    for (let y = 0; y < h; y++) {
        const wy = GY + y, absLat = Math.abs(latAt(wy + 0.5));
        const warm = clamp01((26 - absLat) / 10), cold = clamp01((absLat - 50) / 16);
        for (let x = 0; x < w; x++) {
            const i = (y + P) * PW + x + P, raw = sd[i];
            if (raw < -8 * U) continue;
            const wx = GX + x, o = (y * w + x) * 4;
            const lx = x & 3, ly = y & 3, li = (y >> 2) * GN + (x >> 2), l1 = lx * (4 - ly) / 16, l2 = (4 - lx) * ly / 16, l3 = lx * ly / 16, l0 = 1 - l1 - l2 - l3;
            // 离岸已远的开阔水面占大半：岸、浅滩、投影全不用算，只留深浅、起伏与水纹
            if (raw >= FAR && rf[i] < -18) {
                const d = Math.max(fields ? fields.depth[i] / 65535 : 0, salt[i] * ANCIENT_SEA_DEPTH), sea = sm(0.008, 0.05, d);
                if (!winter || sea === 1) {
                    const t2 = 0.5 + 0.5 * sm(0.06, 0.45, d), t3 = sm(0.42, 0.98, d + nDeep[li] * l0 + nDeep[li + 1] * l1 + nDeep[li + GN] * l2 + nDeep[li + GN + 1] * l3);
                    const clear = clamp01(Math.max(fields ? sm(18, 150, fields.relief[i]) : 0.3, sm(0.3, 0.62, d)) * 1.1 + warm * 0.4 - cold * 0.3);
                    let r = SHELF_MUD[0] + (SHELF_CLEAR[0] - SHELF_MUD[0]) * clear, g = SHELF_MUD[1] + (SHELF_CLEAR[1] - SHELF_MUD[1]) * clear + warm * 8 - cold * 6, b = SHELF_MUD[2] + (SHELF_CLEAR[2] - SHELF_MUD[2]) * clear;
                    r += (MID[0] - r) * t2; g += (MID[1] - cold * 5 - g) * t2; b += (MID[2] - cold * 8 - b) * t2;
                    r += (DEEP[0] - r) * t3; g += (DEEP[1] - g) * t3; b += (DEEP[2] - b) * t3;
                    for (const m of plumes) {
                        const f = plumeAt(m, wx, wy, k, U);
                        if (f > 0) { r += (MUD[0] - 14 - r) * f; g += (MUD[1] - 8 - g) * f; b += (MUD[2] + 6 - b) * f; }
                    }
                    const v = fields ? seabed(fields.depth, i) : 0;
                    r += v * 0.6; g += v * 0.9; b += v;
                    if (sea < 1) { r = LAKE_FAR[0] + (r - LAKE_FAR[0]) * sea; g = LAKE_FAR[1] + (g - LAKE_FAR[1]) * sea; b = LAKE_FAR[2] + (b - LAKE_FAR[2]) * sea; }
                    const big = nBig[li] * l0 + nBig[li + 1] * l1 + nBig[li + GN] * l2 + nBig[li + GN + 1] * l3;
                    const grain = (waterDetailAt(detail, wx, wy) * 0.16 + waterDetailAt(detail, (wx + wy * 0.25) * 0.22, (wy - wx * 0.12) * 0.8 + Math.sin(wx / 143 + wy / 219) * 4) * 0.55) * (0.35 + 0.65 * sea) + big * (0.3 + 0.7 * sea);
                    out[o] = r + grain * 0.7; out[o + 1] = g + grain * 0.95; out[o + 2] = b + grain; out[o + 3] = 255;
                    if (winter) { winter[o] = out[o]; winter[o + 1] = out[o + 1]; winter[o + 2] = out[o + 2]; winter[o + 3] = 255; }
                    continue;
                }
            }
            // 岸线加两档细碎起伏，不再是光滑的管壁
            const s = raw > 8 ? raw : raw + (noise(wx, wy, 6, 11) - 0.5) * 1.1 + (noise(wx, wy, 15, 12) - 0.5) * 1.3;
            const d = Math.max(fields ? fields.depth[i] / 65535 : 0, salt[i] * ANCIENT_SEA_DEPTH), sea = sm(0.008, 0.05, d) * sm(0, 1, mask[i] ? 1 : cov[i] * 2);
            // 小岛在粗级高程里看不见，但它四周水深，岸就是陡的
            const steep = Math.max(fields ? sm(18, 150, fields.relief[i]) : 0.3, sm(0.3, 0.62, d));
            const near = sm(-9 * U, -1, rf[i]), st = silt[i];

            // 岸：湿滩。平缓处宽、陡岸窄；浊河沿岸左右交替出沙洲
            let bank = 0, br = 0, bg = 0, bb = 0;
            if (s < 0.8) {
                const bar = near > 0.5 ? sm(0.56, 0.82, noise(along[i] + (across[i] > 0 ? 5000 : 0), 7, 26, 21)) : 0;
                const wide = (sea > 0.5 ? 1.4 + (1 - steep) * 3 : 1 + st * 1.6 + bar * (1.6 + st * 2.6)) * U;
                bank = sm(-wide - 1.4, -0.2, s + (noise(wx, wy, 7, 22) - 0.5) * 1.6) * (0.6 - 0.46 * steep) * (sea > 0.5 ? 0.95 : 0.6 + 0.4 * Math.max(bar, st));
                const t = sea > 0.5 ? 1 : clamp01(0.25 + st * 0.7 + bar * 0.6);
                br = WET[0] + (SAND[0] - WET[0]) * t; bg = WET[1] + (SAND[1] - WET[1]) * t; bb = WET[2] + (SAND[2] - WET[2]) * t;
            }
            const a = sm(-0.6, 0.6, s);
            let r = 0, g = 0, b = 0, shade = 0;
            if (a > 0) {
                // 江河湖：岸浅心深，浊河泥色在边、河心泛天光
                const core = sm(0.2, 4.2 * U, s), lake = sm(5 * U, 14 * U, s) * (1 - near * 0.7);
                r = RIVER_EDGE[0] + (RIVER[0] - RIVER_EDGE[0]) * (0.35 + 0.65 * core); g = RIVER_EDGE[1] + (RIVER[1] - RIVER_EDGE[1]) * (0.35 + 0.65 * core); b = RIVER_EDGE[2] + (RIVER[2] - RIVER_EDGE[2]) * (0.35 + 0.65 * core);
                r += (LAKE[0] - r) * lake; g += (LAKE[1] - g) * lake; b += (LAKE[2] - b) * lake;
                const mc = sm(0.1, 2 * U, s), mt = st * (0.84 - 0.36 * mc);   // 泥色只到五成上下：再浓就像土路，不像水
                r += (MUD[0] + (MUD_CORE[0] - MUD[0]) * mc - r) * mt; g += (MUD[1] + (MUD_CORE[1] - MUD[1]) * mc - g) * mt; b += (MUD[2] + (MUD_CORE[2] - MUD[2]) * mc - b) * mt;
                if (near > 0 && sea < 1) {                                      // 顺流水纹
                    const f = (noise(along[i], across[i] * 5 + 900, 9, 31) - 0.5) * 26 * near * (1 - sea) * core;
                    r += f * 0.8; g += f; b += f;
                }
                if (sea > 0) {
                    // 海：浅滩宽窄看岸坡，再用噪声打散；陡岸水清、平岸水浑
                    const clear = clamp01(steep * 1.1 + warm * 0.4 - cold * 0.3), reach = Math.min(20.5, (4 + (1 - steep) * 9) * (nReach[li] * l0 + nReach[li + 1] * l1 + nReach[li + GN] * l2 + nReach[li + GN + 1] * l3) * Math.min(1.3, U));
                    const off = raw / reach, t1 = sm(0, 0.7, off), t2 = sm(0.35, 1.55, off) * (0.5 + 0.5 * sm(0.06, 0.45, d)), t3 = sm(0.42, 0.98, d + nDeep[li] * l0 + nDeep[li + 1] * l1 + nDeep[li + GN] * l2 + nDeep[li + GN + 1] * l3) * sm(0.7, 1.55, off);
                    let sr = SEA_EDGE_MUD[0] + (SEA_EDGE_CLEAR[0] - SEA_EDGE_MUD[0]) * clear, sg = SEA_EDGE_MUD[1] + (SEA_EDGE_CLEAR[1] - SEA_EDGE_MUD[1]) * clear, sb = SEA_EDGE_MUD[2] + (SEA_EDGE_CLEAR[2] - SEA_EDGE_MUD[2]) * clear;
                    sr += (SHELF_MUD[0] + (SHELF_CLEAR[0] - SHELF_MUD[0]) * clear - sr) * t1; sg += (SHELF_MUD[1] + (SHELF_CLEAR[1] - SHELF_MUD[1]) * clear + warm * 8 - cold * 6 - sg) * t1; sb += (SHELF_MUD[2] + (SHELF_CLEAR[2] - SHELF_MUD[2]) * clear - sb) * t1;
                    sr += (MID[0] - sr) * t2; sg += (MID[1] - cold * 5 - sg) * t2; sb += (MID[2] - cold * 8 - sb) * t2;
                    sr += (DEEP[0] - sr) * t3; sg += (DEEP[1] - sg) * t3; sb += (DEEP[2] - sb) * t3;
                    for (const m of plumes) {                                   // 大河入海口的浑水舌
                        const f = plumeAt(m, wx, wy, k, U);
                        if (f > 0) { sr += (MUD[0] - 14 - sr) * f; sg += (MUD[1] - 8 - sg) * f; sb += (MUD[2] + 6 - sb) * f; }
                    }
                    if (fields && raw > 4) { const v = seabed(fields.depth, i); sr += v * 0.6; sg += v * 0.9; sb += v; }
                    r += (sr - r) * sea; g += (sg - g) * sea; b += (sb - b) * sea;
                }
                const big = nBig[li] * l0 + nBig[li + 1] * l1 + nBig[li + GN] * l2 + nBig[li + GN + 1] * l3;
                const swell = waterDetailAt(detail, (wx + wy * 0.25) * 0.22, (wy - wx * 0.12) * 0.8 + Math.sin(wx / 143 + wy / 219) * 4);
                const grain = (waterDetailAt(detail, wx, wy) * 0.16 + swell * 0.55) * (0.35 + 0.65 * sea) + big * (0.3 + 0.7 * sea);
                r += grain * 0.7; g += grain * 0.95; b += grain;
                // 水面陷在地里：西北岸投影、东南侧受光
                if (raw < 6 * U) {
                    const q = U > 1.2 ? 3 : 2;
                    shade = sm(1.6, -1.4, at(x + P - q, y + P - q)) * (0.2 + 0.24 * steep) * (1 - 0.35 * sea) * (1 - 0.45 * near * (1 - steep));
                    const lit = sm(1.2, -1.4, at(x + P + q, y + P + q)) * (1 - 0.5 * sea) * 16;
                    r = r * (1 - shade) + lit; g = g * (1 - shade) + lit; b = b * (1 - shade * 0.85) + lit * 0.85;
                    // 迎浪岸的断续白沫
                    if (sea > 0.5 && raw < 2.6) {
                        const foam = sm(0.55, 0.8, noise(wx, wy, 5, 51)) * sm(0.42, 0.7, noise(wx, wy, 27, 52)) * sm(2.6, 0.6, raw) * 0.55;
                        r += (226 - r) * foam; g += (234 - g) * foam; b += (230 - b) * foam;
                    }
                }
            }
            put(out, o, a, r, g, b, bank, br, bg, bb);
            if (winter) {
                const gx = x / w * G, gy = y / h * G, cx = Math.min(G - 1, Math.floor(gx)), cy = Math.min(G - 1, Math.floor(gy)), fx = gx - cx, fy = gy - cy, c0 = cy * (G + 1) + cx;
                const iw = (ice[c0] * (1 - fx) + ice[c0 + 1] * fx) * (1 - fy) + (ice[c0 + G + 1] * (1 - fx) + ice[c0 + G + 2] * fx) * fy;
                // 过渡带先出浮冰、再封河；海上只有近岸一圈冻住
                const fz = a > 0 ? sm(0.3, 0.72, iw + (noise(wx, wy, 11, 61) - 0.5) * 0.55 - sea * sm(3, 20 * U, raw + (noise(wx, wy, 24, 64) - 0.5) * 14)) * 0.94 : 0;
                let ir = r, ig = g, ib = b;
                if (fz > 0) {
                    // 坐标先揉皱再取噪声，冰面才没有方格子
                    const qx = wx + (noise(wx, wy, 37, 66) - 0.5) * 34 + (noise(wx, wy, 11, 69) - 0.5) * 9, qy = wy + (noise(wx, wy, 37, 67) - 0.5) * 34 + (noise(wx, wy, 11, 70) - 0.5) * 9;
                    const bl = sm(0.36, 0.72, noise(qx, qy, 33, 62) * 0.62 + noise(qx, qy, 9, 68) * 0.38) * 0.55;
                    const crack = sm(0.026, 0.006, Math.abs(noise(qx, qy, 41, 63) - 0.5)) * sm(0.35, 0.65, noise(wx, wy, 60, 65)) * 0.45;
                    const dim = 1 - shade * 0.7;
                    const er = ICE[0] + (ICE_BLUE[0] - ICE[0]) * bl, eg = ICE[1] + (ICE_BLUE[1] - ICE[1]) * bl, eb = ICE[2] + (ICE_BLUE[2] - ICE[2]) * bl;
                    ir += ((er + (CRACK[0] - er) * crack) * dim - r) * fz; ig += ((eg + (CRACK[1] - eg) * crack) * dim - g) * fz; ib += ((eb + (CRACK[2] - eb) * crack) * dim - b) * fz;
                }
                put(winter, o, a, ir, ig, ib, bank * (1 - 0.75 * iw), br, bg, bb);
            }
            if (raw >= 1 && raw <= 2.6 && (x * 17 + y * 23) % 47 === 0 && (wx + wy) % 11 === 0) {
                let nx = (sd[i + 1] - sd[i - 1]) * 0.5, ny = (sd[i + PW] - sd[i - PW]) * 0.5;
                const len = Math.hypot(nx, ny);
                if (len > 0.05) { nx /= len; ny /= len; waves.push(x, y, raw, nx, ny, Math.sin(wx * 0.08 + wy * 0.06)); }
            }
        }
    }
    const ripples = sampleRipples(tile, (sx, sy) => at(sx + P, sy + P) >= 20);
    return { data: out, winter, waves: new Float32Array(waves), ripples: new Float32Array(ripples) };
}
