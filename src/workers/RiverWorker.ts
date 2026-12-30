import { isWaterPixel } from '../world/land-sea/WaterMask';
import { TERRARIUM_TILE_URL } from '../world/land-sea/TerrariumCodec';
import { loadStrategicWaterTexture, renderStrategicWater, type WaterTileMask } from '../map/StrategicWaterMaterial';
import { neighborChangesTile, renderPaintedWater, setOpenCanals, setAncientLakes, setPaintedRiverLines, waitPaintedRivers, WATER_PAD, type WaterFields } from '../map/PaintedWater';
import { loadModernReservoirs } from '../map/modernReservoirs';
import { loadRiverIce } from '../world/environment/riverIce';
import type { RiverLinesMessage } from '../map/paintedRivers';

export interface RiverWorkerRequest {
    id: number; width: number; height: number; bitmap: ImageBitmap;
    x: number; y: number; z: number;
}
export interface RiverWorkerResponse {
    id: number;
    data: Uint8ClampedArray;
    waves?: Float32Array | null;
    ripples?: Float32Array | null;
    /** 写实水面的封冻版；本块冬天不结冰时没有 */
    winter?: Uint8ClampedArray | null;
    cacheKey?: string;
}
/** 写实水面开关与通水运河；切换后主线程会清缓存、整层重建 */
export interface PaintedWaterMessage { type: 'paintedWater'; on: boolean; canalBits: number; lakeEpoch: number }
let painted = false;
const tiles = new Map<string, WaterTileMask>();
const MAX_TILES_CACHE = 320;
const keyOf = (t: {x: number; y: number; z: number}) => `${t.z}/${t.x}/${t.y}`;

function putTile(key: string, tile: WaterTileMask): void {
    tiles.delete(key);
    tiles.set(key, tile);
    while (tiles.size > MAX_TILES_CACHE) {
        const oldest = tiles.keys().next().value;
        if (oldest === undefined) break;
        tiles.delete(oldest);
    }
}

const PAD = 32;

/** 检查 tile 朝向 (dx, dy) 方向的外侧 32px 边缘带内是否存在陆地像素（mask === 0） */
function borderHasLand(tile: WaterTileMask, dx: number, dy: number): boolean {
    const { width: w, height: h, mask } = tile;
    const x0 = dx < 0 ? 0 : (dx > 0 ? w - PAD : 0);
    const x1 = dx < 0 ? PAD : (dx > 0 ? w : w);
    const y0 = dy < 0 ? 0 : (dy > 0 ? h - PAD : 0);
    const y1 = dy < 0 ? PAD : (dy > 0 ? h : h);
    for (let y = y0; y < y1; y++) {
        const row = y * w;
        for (let x = x0; x < x1; x++) {
            if (mask[row + x] === 0) return true;
        }
    }
    return false;
}

/** 邻块 nb（在 tile 的 dx, dy 方向）到齐会不会改变 tile 的画面 */
const neighborMatters = (tile: WaterTileMask, nb: WaterTileMask, dx: number, dy: number): boolean => painted
    ? neighborChangesTile(tile, nb, dx, dy)
    : borderHasLand(tile, dx, dy) || borderHasLand(nb, -dx, -dy);

/** 按当前画法出一块并寄回主线程 */
function drawAndPost(tile: WaterTileMask, texture: Float32Array | null): void {
    tile.renderedNeighborMask = computeCoastalNeighborMask(tile);
    let data: Uint8ClampedArray | null = null, waves: Float32Array | null = null, ripples: Float32Array | null = null, winter: Uint8ClampedArray | null = null;
    if (painted) {
        const res = renderPaintedWater(tile, tiles, texture, tile.fields ?? null);
        if (res) ({ data, waves, ripples, winter } = res);
    } else if (tile.mask.some(v => v !== 0)) {
        ({ data, waves, ripples } = renderStrategicWater(tile, tiles, texture));
    }
    data ??= new Uint8ClampedArray(tile.width * tile.height * 4);
    const transfer: Transferable[] = [data.buffer as ArrayBuffer];
    for (const buf of [waves, ripples, winter]) if (buf) transfer.push(buf.buffer as ArrayBuffer);
    self.postMessage({ id: tile.id, cacheKey: keyOf(tile), data, waves, ripples, winter }, transfer as any);
}

/** 等着补画的邻块：一批瓦片同时到齐时每块只补一次，且让路给新瓦片的第一次出图 */
const dirty = new Set<WaterTileMask>();
let dirtyTimer: ReturnType<typeof setTimeout> | null = null;
function markDirty(tile: WaterTileMask): void {
    dirty.add(tile);
    dirtyTimer ??= setTimeout(drainDirty, 40);
}
async function drainDirty(): Promise<void> {
    dirtyTimer = null;
    const tile = dirty.values().next().value as WaterTileMask | undefined;
    if (!tile) return;
    dirty.delete(tile);
    if (painted && tiles.get(keyOf(tile)) === tile && tile.depthT !== undefined && tile.renderedNeighborMask !== computeCoastalNeighborMask(tile)) {
        drawAndPost(tile, await loadStrategicWaterTexture());
    }
    if (dirty.size) dirtyTimer ??= setTimeout(drainDirty, 0);
}

/** 计算 tile 当前在 tiles 中已就绪、且交界 32px 带内含陆地的邻块位掩码 */
function computeCoastalNeighborMask(tile: WaterTileMask): number {
    const worldWidth = 2 ** tile.z;
    let bits = 0;
    let bit = 1;
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if (dx !== 0 || dy !== 0) {
                const nx = ((tile.x + dx) % worldWidth + worldWidth) % worldWidth;
                const nb = tiles.get(`${tile.z}/${nx}/${tile.y + dy}`);
                if (nb && neighborMatters(tile, nb, dx, dy)) {
                    bits |= bit;
                }
            }
            bit <<= 1;
        }
    }
    return bits;
}

self.onmessage = async (e: MessageEvent<RiverWorkerRequest | RiverLinesMessage | PaintedWaterMessage | { removeId: number } | { rebindId: number; x: number; y: number; z: number }>) => {
    if ('type' in e.data) {
        if (e.data.type === 'riverLines') setPaintedRiverLines(e.data.lines);
        else { painted = e.data.on; setOpenCanals(e.data.canalBits); setAncientLakes(e.data.lakeEpoch); tiles.clear(); dirty.clear(); }
        return;
    }
    if ('removeId' in e.data) {
        return;
    }
    if ('rebindId' in e.data) {
        const key = keyOf(e.data);
        const existing = tiles.get(key);
        if (existing) {
            existing.id = e.data.rebindId;
            putTile(key, existing);
            // 若该瓦片上次在缓存中生成时邻块尚未到齐，如今含岸线的邻块已补齐，立即重绘消除跨块硬边
            if (existing.depthT !== undefined && existing.renderedNeighborMask !== computeCoastalNeighborMask(existing)) {
                const texture = await loadStrategicWaterTexture();
                if (tiles.get(key) === existing) {
                    drawAndPost(existing, texture);
                }
            }
        }
        return;
    }
    const { id, width, height, bitmap, x, y, z } = e.data;
    if (!bitmap) {
        const data = new Uint8ClampedArray(width * height * 4);
        self.postMessage({ id, data, waves: null }, [data.buffer] as any);
        return;
    }
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(bitmap, 0, 0);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    bitmap.close();
    const mask = new Uint8Array(width * height);
    let hasWater = false;
    for (let i = 0; i < mask.length; i++) {
        const w = isWaterPixel(pixels[i*4], pixels[i*4+1], pixels[i*4+2]) ? 1 : 0;
        mask[i] = w;
        if (w) hasWater = true;
    }
    // 先把 ESRI 掩膜同步挂进 tiles（depthT 仍为 undefined），让并发先算完水深的邻块第一帧就能读到本块岸线
    const tile: WaterTileMask = { id, width, height, x, y, z, mask };
    putTile(keyOf(tile), tile);
    // 写实水面：河流中心线、水库范围、封冻数据先到齐；三者都只等一次
    const paintedNow = painted;
    if (paintedNow) await Promise.all([waitPaintedRivers(), loadModernReservoirs(), loadRiverIce()]);
    const measure = (): Promise<boolean> => paintedNow
        ? computeFields(x, y, z, width, height).catch(() => null).then(f => { if (f) { tile.fields = packFields(f); tile.depthT = null; } return !!f; })
        : computeDepthT(x, y, z, width, height).catch(() => null).then(d => { tile.depthT = d ?? undefined; return !!d; });
    // 先等水深算好再画第一次：避免「先平色、后变深」的闪烁与新旧块混排
    const needDepth = hasWater || paintedNow;
    const [texture, first] = await Promise.all([loadStrategicWaterTexture(), needDepth ? measure() : Promise.resolve(true)]);
    let ready = first;
    // 高程下载失败（行船时请求挤、超时）：不画、不缓存平色，退避重试到拿齐为止；瓦片卸载即停。
    // 旧做法按水深 0 涂整格浅蓝并永久缓存，就是海上深浅蓝方块的来源。
    for (let wait = 1000; !ready; wait = Math.min(wait * 2, 8000)) {
        await new Promise<void>((r) => setTimeout(r, wait));
        if (tiles.get(keyOf(tile)) !== tile) return;
        ready = await measure();
    }
    tile.depthT ??= null;
    if (tiles.get(keyOf(tile)) !== tile) return;
    // 新邻居到达时：仅重绘自身，以及交界 32px 内存在陆地（海岸线跨界）的相邻瓦片；
    // 纯海面交界不改变邻居的岸线距离，跳过无意义的 8 邻域重复重绘。
    const worldWidth = 2 ** z;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const isSelf = dx === 0 && dy === 0;
        const nx = ((x + dx) % worldWidth + worldWidth) % worldWidth;
        const neighbor = isSelf ? tile : tiles.get(`${z}/${nx}/${y+dy}`);
        if (!neighbor) continue;
        // 邻块水深还没算好（undefined）就先别画它，等它自己算完再画 —— 否则会先出一块平色，再变深，拼成方块
        if (neighbor.depthT === undefined) continue;
        if (!isSelf && !neighborMatters(neighbor, tile, -dx, -dy)) continue;
        if (!isSelf && painted) { markDirty(neighbor); continue; }
        drawAndPost(neighbor, texture);
    }
};

// ── 水深：一律取 z6 高程（粗级数据没有 z9 那种「海面被压成 0 m / −29 m」的方块），逐像素双线性 ──
const DEPTH_Z = 6;
/** 该深度（米）起算满深色；开方曲线让大陆架到大陆坡变化明显 */
const FULL_DEPTH_M = 3000;
/** 里海湖面约 −28 m：盆地内高程要加回这个值，否则浅岸也会被算成 28 m 深 */
const CASPIAN_SURFACE_M = -28;
/** 咸海满湖约 53 m，湖底高程全在 0 以上：不减掉湖面就算不出深浅，整片一个蓝 */
const ARAL_SURFACE_M = 53;
const demCache = new Map<string, Promise<Float32Array | null>>();

function fetchDem(z: number, x: number, y: number): Promise<Float32Array | null> {
    const n = 2 ** z;
    if (y < 0 || y >= n) return Promise.resolve(null);
    x = ((x % n) + n) % n;
    const key = `${z}/${x}/${y}`;
    let p = demCache.get(key);
    if (!p) {
        p = (async () => {
            try {
                const url = TERRARIUM_TILE_URL.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y));
                const resp = await fetch(url, { mode: 'cors', signal: AbortSignal.timeout(8000) });
                if (!resp.ok) return null;
                const bmp = await createImageBitmap(await resp.blob());
                const c = new OffscreenCanvas(256, 256);
                const ctx = c.getContext('2d', { willReadFrequently: true });
                if (!ctx) { bmp.close(); return null; }
                ctx.drawImage(bmp, 0, 0, 256, 256);
                bmp.close();
                const px = ctx.getImageData(0, 0, 256, 256).data;
                const dem = new Float32Array(256 * 256);
                for (let i = 0; i < dem.length; i++) dem[i] = px[i*4] * 256 + px[i*4+1] + px[i*4+2] / 256 - 32768;
                return dem;
            } catch { return null; }
        })();
        demCache.set(key, p);
        // 失败的不缓存，下次再试
        p.then(v => { if (!v) demCache.delete(key); });
    }
    return p;
}

/** 每块要一直留着给邻块补画用：压成 16 位水深、8 位岸坡，省三分之二内存 */
function packFields(f: { depth: Float32Array; relief: Float32Array }): WaterFields {
    const depth = new Uint16Array(f.depth.length), relief = new Uint8Array(f.relief.length);
    for (let i = 0; i < depth.length; i++) { depth[i] = f.depth[i] * 65535; relief[i] = Math.min(255, f.relief[i]); }
    return { depth, relief };
}

const computeDepthT = (x: number, y: number, z: number, w: number, h: number): Promise<Float32Array | null> =>
    computeCoarse(x, y, z, w, h, 0, false).then(f => f && f.depth);
const computeFields = (x: number, y: number, z: number, w: number, h: number): Promise<{ depth: Float32Array; relief: Float32Array } | null> => computeCoarse(x, y, z, w, h, WATER_PAD, true);

/** 外扩 pad 像素的水深权重；wantRelief 时同一份粗级高程再算岸坡 */
async function computeCoarse(x: number, y: number, z: number, w: number, h: number, pad: number, wantRelief: boolean): Promise<{ depth: Float32Array; relief: Float32Array } | null> {
    const dz = Math.min(DEPTH_Z, z);
    const scale = 2 ** (z - dz);            // 本级 1 像素 = 1/scale 个粗级像素
    // 本块在粗级世界像素里的范围（外扩 4 像素供三遍 3×3 高斯平滑 + 插值，基于世界坐标跨瓦片天然无缝）
    const gx0 = Math.floor((x * w - pad) / scale) - 4, gx1 = Math.floor(((x + 1) * w + pad) / scale) + 4;
    const gy0 = Math.floor((y * h - pad) / scale) - 4, gy1 = Math.floor(((y + 1) * h + pad) / scale) + 4;
    const tiles = new Map<string, Float32Array | null>();
    const need: Promise<void>[] = [];
    for (let ty = Math.floor(gy0 / 256); ty <= Math.floor(gy1 / 256); ty++) {
        for (let tx = Math.floor(gx0 / 256); tx <= Math.floor(gx1 / 256); tx++) {
            need.push(fetchDem(dz, tx, ty).then(d => { tiles.set(`${tx}/${ty}`, d); }));
        }
    }
    await Promise.all(need);
    for (const d of tiles.values()) if (!d) return null;   // 缺一块就返回 null，由调用方等数据到齐再画，绝不半深半浅
    const n = 2 ** dz;
    const coarseWorldPx = n * 256;
    const rawElevAt = (gx: number, gy: number): number => {
        gy = Math.max(0, Math.min(coarseWorldPx - 1, gy));
        const tx = Math.floor(gx / 256), ty = Math.floor(gy / 256);
        const dem = tiles.get(`${tx}/${ty}`)!;
        return dem[(gy - ty * 256) * 256 + (gx - tx * 256)];
    };

    // 🔴 关键全球化设计：先在每个粗网格点上把米制高程转为有界水深权重 t0 ∈ [0, 1]，再对 t0 做多遍高斯平滑。
    //    原因：全球大陆架边缘或海沟处（如加勒比海、日本海沟、地中海），相邻两个 z=6 粗像素水深可从 20m 骤降到 2000m+；
    //    若直接对「米」做平滑与插值，-2000m 会以 100 倍权重吞噬 -20m，导致 20m→300m 过渡带被挤压在 1~2 个屏幕像素内，
    //    在全图大陆架边缘暴露出 z=6 粗网格的锯齿折线。先映射到有界 [0, 1] 再平滑，任何海沟深度都不会拉偏过渡带宽。
    const gw = gx1 - gx0 + 1, gh = gy1 - gy0 + 1;
    let bufA: Float32Array = new Float32Array(gw * gh);
    const bufB = new Float32Array(gw * gh);
    const land = wantRelief ? new Float32Array(gw * gh) : null;
    for (let gy = gy0; gy <= gy1; gy++) {
        const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (gy + 0.5) / coarseWorldPx))) * 180 / Math.PI;
        const inCaspianLat = lat > 36.5 && lat < 47.3;
        const rowOff = (gy - gy0) * gw;
        for (let gx = gx0; gx <= gx1; gx++) {
            let e = rawElevAt(gx, gy);
            if (inCaspianLat) {
                const lng = (gx + 0.5) / coarseWorldPx * 360 - 180;
                if (lng > 46.4 && lng < 55.6) e -= CASPIAN_SURFACE_M;
                else if (lat > 43.2 && lng > 57.9 && lng < 62.3) e -= ARAL_SURFACE_M;
            }
            if (land) land[rowOff + (gx - gx0)] = Math.max(0, e);
            const depth = -e;
            let t = 0;
            if (depth > 0) {
                if (depth <= 35) {
                    t = Math.pow(depth / 35, 0.80) * 0.50;
                } else {
                    const s = Math.min(1, (depth - 35) / 1400);
                    t = 0.50 + 0.50 * Math.pow(s, 0.60);
                }
            }
            bufA[rowOff + (gx - gx0)] = t;
        }
    }

    // 抑制深海中孤立 1~2 粗像素的水下暗沙尖峰（周围 8 邻域平均明显更深时，向邻域拉拢，避免无岛屿处浮现亮蓝斑块）
    for (let y0 = 1; y0 < gh - 1; y0++) {
        const rowOff = y0 * gw;
        for (let x0 = 1; x0 < gw - 1; x0++) {
            const c = rowOff + x0;
            const v = bufA[c];
            const ringMean = (
                bufA[c - gw - 1] + bufA[c - gw] + bufA[c - gw + 1] +
                bufA[c - 1] + bufA[c + 1] +
                bufA[c + gw - 1] + bufA[c + gw] + bufA[c + gw + 1]
            ) * 0.125;
            bufB[c] = ringMean - v > 0.12 ? v + (ringMean - v) * 0.65 : v;
        }
    }
    bufA.set(bufB);

    // 三遍 3×3 高斯核平滑（等效 7×7 高斯核）：将 z=6 粗网格阶跃完全抹成宽广柔和的海底渐变带
    const smooth3 = (a: Float32Array, b: Float32Array): Float32Array => {
        for (let pass = 0; pass < 3; pass++) {
            const margin = pass + 1;
            for (let y0 = margin; y0 < gh - margin; y0++) {
                const rowOff = y0 * gw;
                for (let x0 = margin; x0 < gw - margin; x0++) {
                    const c = rowOff + x0;
                    b[c] = (
                        a[c - gw - 1] + a[c - gw] * 2 + a[c - gw + 1] +
                        a[c - 1] * 2 + a[c] * 4 + a[c + 1] * 2 +
                        a[c + gw - 1] + a[c + gw] * 2 + a[c + gw + 1]
                    ) * 0.0625;
                }
            }
            const tmp = a; a = b; b = tmp;
        }
        return a;
    };
    let slope: Float32Array | null = null;
    if (land) {
        // 岸坡：平滑前先取每格升降，窄海岸山脉才不会被抹平
        slope = new Float32Array(gw * gh);
        for (let y0 = 1; y0 < gh - 1; y0++) for (let x0 = 1; x0 < gw - 1; x0++) {
            const c = y0 * gw + x0;
            slope[c] = Math.hypot(land[c + 1] - land[c - 1], land[c + gw] - land[c - gw]) * 0.5;
        }
        slope = smooth3(slope, land);
    }
    bufA = smooth3(bufA, bufB);

    const ow = w + pad * 2, oh = h + pad * 2;
    const out = new Float32Array(ow * oh), relief = new Float32Array(slope ? ow * oh : 0);
    for (let py = -pad; py < h + pad; py++) {
        const wy = y * h + py + 0.5;
        const fy = wy / scale - 0.5;
        const iy = Math.floor(fy), rawTy = fy - iy;
        const ty = rawTy * rawTy * (3 - 2 * rawTy);
        const rowOff = (iy - gy0) * gw;
        for (let px = -pad; px < w + pad; px++) {
            const wx = x * w + px + 0.5;
            const fx = wx / scale - 0.5;
            const ix = Math.floor(fx), rawTx = fx - ix;
            const tx = rawTx * rawTx * (3 - 2 * rawTx);
            const idx = rowOff + (ix - gx0);
            const o = (py + pad) * ow + px + pad;
            const lerp = (f: Float32Array): number =>
                (f[idx] * (1 - tx) + f[idx + 1] * tx) * (1 - ty) + (f[idx + gw] * (1 - tx) + f[idx + gw + 1] * tx) * ty;
            out[o] = lerp(bufA);
            if (slope) relief[o] = lerp(slope);
        }
    }
    return { depth: out, relief };
}
