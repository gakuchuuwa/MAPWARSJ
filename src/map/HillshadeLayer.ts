import * as L from 'leaflet';
import { perfDoctor } from '../debug/PerfDoctor';
import HillshadeWorker from '../workers/HillshadeWorker?worker'; // Vite Worker Import
import type { HillshadeRequest, HillshadeResponse, HillshadeRegion } from '../workers/HillshadeWorker';
import { HISTORICAL_REGIONS, NILE_VALLEY_EXP_BOUNDS } from '../data/HistoricalRegions';
import { gameLog } from '../utils/GameLogger';
import { ESRI_SHADED_RELIEF_URL } from '../world/land-sea/WaterMask';
import { MATERIAL_BUDGET_BYTES } from './StrategicTerrainMaterial';
import type { RiverSegmentsMessage } from './RiverStripData';
import { LandSeaSystem } from '../world/land-sea/LandSeaSystem';
import { DEM_ZOOM, TERRARIUM_TILE_SIZE } from '../world/land-sea/TerrariumCodec';

/**
 * 晕渲未就绪时的陆海分色占位（轻量版）。
 * 只用中心点探测 + fillRect，禁止 getImageData 吸色/邻格重铺（会拖慢精渲上屏）。
 * 海色与战略深海 deep[22,62,100] 对齐。
 */
const PLACEHOLDER_SEA = 'rgb(22, 62, 100)';
const PLACEHOLDER_LAND = 'rgb(117, 129, 85)';

// 转换 HistoricalRegion 为 Worker 友好结构(扁平化, 默认值)
const REGIONS_FOR_WORKER: HillshadeRegion[] = HISTORICAL_REGIONS.map(r => ({
    center: r.center,
    radii: r.radii,
    color: r.color,
    blendStrength: r.blendStrength,
    elevMin: r.elevMin ?? -1000,
    elevMax: r.elevMax ?? 9000
}));



// 瓦片 (z, x, y) → lat/lng 边界 (Web Mercator)
function tileBoundsFromCoords(z: number, x: number, y: number) {
    const n = Math.pow(2, z);
    const lngWest = x / n * 360 - 180;
    const lngEast = (x + 1) / n * 360 - 180;
    const latN = Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI;
    const latS = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + 1) / n))) * 180 / Math.PI;
    return { north: latN, south: latS, west: lngWest, east: lngEast };
}

interface HillshadeOptions extends L.GridLayerOptions {
    azimuth?: number;
    altitude?: number;
    zFactor?: number;
    shadowOpacity?: number;
    useElevationColor?: boolean;
    /** 沙漠/湿地/古湖等历史区域涂色（HISTORICAL_REGIONS），默认开 */
    useDesertColoring?: boolean;
    /** 战略山体浮雕（Zoom7–12），默认开 */
    experimentalRelief?: boolean;
    /** 尼罗河谷冲积地貌试验（ZOOM 9），独立开关 */
    valleyReliefExp?: boolean;
    /** 7 层高地试验（DE 台地光照，浮雕瓦片 Zoom7–12），默认关 */
    terraceExp?: boolean;
    /** 文明6风格光影试验，默认开 */
    civ6LightExp?: boolean;
}

const WORKER_POOL_SIZE = 3;

/**
 * 已算好的瓦片位图缓存上限。
 * 1080p 视口每层约 60~80 块（256px），存 240 块≈覆盖三个 zoom 层级，
 * 让 9↔10 来回切换第二次起直接命中，既省网络也省 Worker 计算。
 * 单块 256×256 RGBA ≈ 256KB，满载约 60MB。
 */
const TILE_CACHE_MAX = 260;

/**
 * 玩家在战略地图移动时，跨过 256px 瓦片边界会同时触发 6~12 块缓存命中或 Worker 批量回传。
 * 采用与 TileDecoder.ts 同口径的双路驱动（requestAnimationFrame + 后台标签页 setTimeout 兜底）帧预算队列，
 * 将单帧瓦片画布合成与 Leaflet DOM 挂载严格控制在 ~2.0ms 以内（每帧保底至少上屏 1 块），优先保证玩家移动丝滑不卡。
 */
const TILE_COMMIT_BUDGET_MS = 2.0;

type PendingTileTask = {
    ctx: CanvasRenderingContext2D;
    tile: HTMLCanvasElement;
    done: L.DoneCallback;
    cacheKey: string;
    modeVersion: number;
    coords: L.Coords;
    size: L.Point;
    bounds: { north: number; south: number; east: number; west: number };
    isExpTile: boolean;
    isValleyTile: boolean;
    retryCount: number;
};

type TileCommitJob =
    | {
        kind: 'worker';
        task: PendingTileTask;
        bitmap: ImageBitmap;
        summerBitmap?: ImageBitmap;
        autumnBitmap?: ImageBitmap;
        winterBitmap?: ImageBitmap;
        isCoarseFallback?: boolean;
    }
    | {
        kind: 'cache';
        coords: L.Coords;
        size: L.Point;
        bounds: { north: number; south: number; east: number; west: number };
        ctx: CanvasRenderingContext2D;
        tile: HTMLCanvasElement;
        done: L.DoneCallback;
        cacheKey: string;
        isExpTile: boolean;
        isValleyTile: boolean;
        modeVersion: number;
    };

/** ESRI World_Shaded_Relief 最细一级（更高缩放借这一级的父瓦片当水域掩膜） */
const ESRI_MASK_MAX_Z = 13;
/** zoom > 12（如海战 zoom 15）统一从原生 zoom 12 瓦片裁剪平滑放大，避免高缩放 DEM 缺块与 0m 误判绿块 */
const HILLSHADE_MAX_NATIVE_Z = 12;

export class HillshadeLayer extends L.GridLayer {
    private zFactor: number;
    private shadowOpacity: number;
    private useElevationColor: boolean;
    private useDesertColoring: boolean;
    private experimentalRelief: boolean = true;
    private valleyReliefExp: boolean = true;
    private terraceExp: boolean = false;
    private civ6LightExp: boolean = false;
    private modeVersion: number = 0;

    private workers: Worker[] = [];
    /** 沙漠河流绿带用的河流线段（主线程抽稀好）；undefined = 还没加载完，null = 加载失败 */
    private riverSegments: Float32Array | null | undefined = undefined;
    private materialBytesByWorker = new Map<Worker, number>();
    private workerRenderMs = 0;
    private workerRenderSamples = 0;
    private rrIndex: number = 0; // Worker 轮询下标
    private msgIdCounter: number = 0;
    private pendingTiles: Map<number, PendingTileTask> = new Map();
    private commitQueue: TileCommitJob[] = [];
    private commitScheduled = false;
    private commitRafId: number | null = null;
    private commitTimerId: number | null = null;
    private activeCacheKeysScratch: Set<string> = new Set();
    /** LRU：Map 迭代序即插入序，命中时删了重插即「最近使用」（日历春季 0 主位图） */
    private tileCache: Map<string, ImageBitmap> = new Map();
    /** 日历夏季(1)瓦片位图缓存（夏草苍翠 / 地中海夏干焦黄 / 热带雨季返青 / 南半球冬雪与冬枯） */
    private summerTileCache: Map<string, ImageBitmap> = new Map();
    /** 日历秋季(2)瓦片位图缓存（温带与草原秋草金黄 / 南半球春芽嫩绿） */
    private autumnTileCache: Map<string, ImageBitmap> = new Map();
    /** 日历冬季(3)瓦片位图缓存（北半球冬雪冰封 / 无雪温带冬枯霜褐 / 地中海冬润返青 / 热带旱季枯黄 / 南半球盛夏） */
    private winterTileCache: Map<string, ImageBitmap> = new Map();
    /** 当前日历季节（0春 1夏 2秋 3冬）与向下一季过渡权重（0..1，季末最后 5 秒 smoothstep 插值） */
    private currentSeason: 0 | 1 | 2 | 3 = 1;
    private currentSeasonBlend: number = 0;
    private currentSeasonNext: 0 | 1 | 2 | 3 = 2;
    private seasonTimer: number | null = null;
    private seasonRafId: number | null = null;
    /** 已发过预取请求的 z/x/y，避免每次 zoomend 重复占用连接 */
    private prefetchedKeys: Set<string> = new Set();
    /** zoom > 12 共用同一块 zoom 12 原生瓦片的回调队列 */
    private nativePendingCallbacks: Map<string, Array<(bmp: ImageBitmap) => void>> = new Map();

    // [诊断 2026-07-27] 只读计数器，供 ZoomPerfProbe 判断某次缩放到底新算了多少块瓦片
    private statTilesComputed = 0;
    private statCacheHits = 0;
    /** 陆海分色占位：次数与累计主线程毫秒（供安科纳行船探针读） */
    private placeholderPaintCount = 0;
    private placeholderPaintMs = 0;
    /** 防止「采样邻格 → 刷新占位 → 再采样」重入 */
    private placeholderRefreshGuard = false;

    /** 供性能探针读取的瓦片统计（不影响任何渲染行为） */
    public getStats() {
        return {
            computed: this.statTilesComputed,
            cacheHits: this.statCacheHits,
            cacheSize: this.tileCache.size,
            cacheMax: TILE_CACHE_MAX,
            pending: this.pendingTiles.size,
            materialBytes: [...this.materialBytesByWorker.values()].reduce((sum, bytes) => sum + bytes, 0),
            workerRenderMeanMs: this.workerRenderSamples ? this.workerRenderMs / this.workerRenderSamples : 0,
            placeholderPaintCount: this.placeholderPaintCount,
            placeholderPaintMs: this.placeholderPaintMs,
            placeholderPaintMeanMs: this.placeholderPaintCount
                ? this.placeholderPaintMs / this.placeholderPaintCount
                : 0,
        };
    }

    /**
     * 把精渲采样到的海/陆平均色写入占位色。
     * 纯海样本（几乎无陆）→ 直接覆盖，避免 EMA 被沿岸浅色拖浅后与深海精渲形成直线缝。
     */
    private absorbPlaceholderColor(
        kind: 'sea' | 'land',
        r: number,
        g: number,
        b: number,
        n: number,
        pure = false,
    ): void {
        if (n < 8) return;
        const dest = kind === 'sea' ? placeholderSeaRGB : placeholderLandRGB;
        if (pure) {
            dest[0] = Math.round(r);
            dest[1] = Math.round(g);
            dest[2] = Math.round(b);
            return;
        }
        const a = PLACEHOLDER_COLOR_EMA;
        dest[0] = Math.round(dest[0] * (1 - a) + r * a);
        dest[1] = Math.round(dest[1] * (1 - a) + g * a);
        dest[2] = Math.round(dest[2] * (1 - a) + b * a);
    }

    /**
     * 从已精渲画布采海/陆平均色并写入 EMA。
     * @returns 是否采到有效样本。不刷新邻格（吸色与上屏后刷新必须分开，否则新占位会连环重铺）。
     */
    private absorbPlaceholderColorsFromCanvas(
        ctx: CanvasRenderingContext2D,
        coords: L.Coords,
        size: L.Point,
    ): boolean {
        if (coords.z !== DEM_ZOOM) return false;
        try {
            // 一次读整格，禁止逐点 getImageData（主线程会卡）
            const img = ctx.getImageData(0, 0, size.x, size.y);
            const data = img.data;
            const prober = LandSeaSystem.createBlockProber(DEM_ZOOM);
            const step = 16;
            let seaR = 0, seaG = 0, seaB = 0, seaN = 0;
            let landR = 0, landG = 0, landB = 0, landN = 0;
            for (let py = step >> 1; py < size.y; py += step) {
                for (let px = step >> 1; px < size.x; px += step) {
                    const i = (py * size.x + px) * 4;
                    if (data[i + 3] < 200) continue;
                    const kind = prober(
                        coords.x * TERRARIUM_TILE_SIZE + px,
                        coords.y * TERRARIUM_TILE_SIZE + py,
                    );
                    if (kind === 'sea') { seaR += data[i]; seaG += data[i + 1]; seaB += data[i + 2]; seaN++; }
                    else if (kind === 'land') { landR += data[i]; landG += data[i + 1]; landB += data[i + 2]; landN++; }
                }
            }
            if (seaN) {
                // 陆点数很少 → 当作外海纯海样本，直接对齐精渲深海
                this.absorbPlaceholderColor('sea', seaR / seaN, seaG / seaN, seaB / seaN, seaN, landN <= 2);
            }
            if (landN) this.absorbPlaceholderColor('land', landR / landN, landG / landN, landB / landN, landN, false);
            return seaN > 0 || landN > 0;
        } catch {
            return false;
        }
    }

    /** 精渲上屏后：吸色 + 刷新仍停在占位态的邻格 */
    private samplePlaceholderColorsFromPaintedTile(
        ctx: CanvasRenderingContext2D,
        coords: L.Coords,
        size: L.Point,
    ): void {
        if (this.absorbPlaceholderColorsFromCanvas(ctx, coords, size)) {
            this.refreshNeighborPlaceholders(coords);
        }
    }

    /** 邻格若仍是占位（尚无 __hsBmps），用刚更新的占位色重铺，消掉笔直双色缝 */
    private refreshNeighborPlaceholders(coords: L.Coords): void {
        if (this.placeholderRefreshGuard) return;
        this.placeholderRefreshGuard = true;
        try {
            const tilesObj = (this as any)._tiles as Record<string, { el?: HTMLElement }> | undefined;
            if (!tilesObj) return;
            const dirs: Array<[number, number]> = [[-1, 0], [1, 0], [0, -1], [0, 1]];
            for (const [dx, dy] of dirs) {
                const nCoords = { x: coords.x + dx, y: coords.y + dy, z: coords.z } as L.Coords;
                const key = (this as any)._tileCoordsToKey(nCoords) as string;
                const el = tilesObj[key]?.el as HTMLCanvasElement | undefined;
                if (!el?.width || (el as any).__hsBmps) continue;
                const nctx = el.getContext('2d');
                if (!nctx) continue;
                this.paintLandSeaPlaceholder(nctx, nCoords, { x: el.width, y: el.height } as L.Point);
            }
        } finally {
            this.placeholderRefreshGuard = false;
        }
    }

    /** 新占位格创建时：只从四邻精渲吸色，不触发邻格刷新 */
    private absorbPlaceholderColorsFromNeighbors(coords: L.Coords): void {
        if (coords.z !== DEM_ZOOM) return;
        const tilesObj = (this as any)._tiles as Record<string, { el?: HTMLElement }> | undefined;
        if (!tilesObj) return;
        const dirs: Array<[number, number]> = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (const [dx, dy] of dirs) {
            const nCoords = { x: coords.x + dx, y: coords.y + dy, z: coords.z } as L.Coords;
            const key = (this as any)._tileCoordsToKey(nCoords) as string;
            const el = tilesObj[key]?.el as HTMLCanvasElement | undefined;
            if (!el?.width || !(el as any).__hsBmps) continue;
            const ctx = el.getContext('2d', { willReadFrequently: true });
            if (!ctx) continue;
            this.absorbPlaceholderColorsFromCanvas(ctx, nCoords, { x: el.width, y: el.height } as L.Point);
        }
    }

    /**
     * 晕渲 Worker 未回传前：按已预取陆海掩膜分块铺海/陆平均色，避免透出 #map 羊皮纸底成方洞。
     * 只读 LandSeaSystem 同步缓存，不占 Worker。返回本次主线程耗时（ms）。
     */
    private paintLandSeaPlaceholder(
        ctx: CanvasRenderingContext2D,
        coords: L.Coords,
        size: L.Point,
    ): number {
        const t0 = performance.now();
        // 非邻格刷新路径才吸色，避免 refreshNeighbor ↔ paint 重入
        if (!this.placeholderRefreshGuard) {
            this.absorbPlaceholderColorsFromNeighbors(coords);
        }

        const img = ctx.createImageData(size.x, size.y);
        const data = img.data;
        const sea = placeholderSeaRGB;
        const land = placeholderLandRGB;
        const B = PLACEHOLDER_BLOCK;
        let any = false;
        let seaBlocks = 0;
        let landBlocks = 0;
        const pendingBlocks: Array<[number, number]> = [];

        const fillBlock = (bx: number, by: number, rgb: readonly [number, number, number]) => {
            const y1 = Math.min(by + B, size.y);
            const x1 = Math.min(bx + B, size.x);
            for (let y = by; y < y1; y++) {
                let i = (y * size.x + bx) * 4;
                for (let x = bx; x < x1; x++) {
                    data[i] = rgb[0];
                    data[i + 1] = rgb[1];
                    data[i + 2] = rgb[2];
                    data[i + 3] = 255;
                    i += 4;
                }
            }
            any = true;
        };

        if (coords.z === DEM_ZOOM) {
            const prober = LandSeaSystem.createBlockProber(DEM_ZOOM);
            for (let by = 0; by < size.y; by += B) {
                for (let bx = 0; bx < size.x; bx += B) {
                    const gx = coords.x * TERRARIUM_TILE_SIZE + bx + (B >> 1);
                    const gy = coords.y * TERRARIUM_TILE_SIZE + by + (B >> 1);
                    const kind = prober(gx, gy);
                    if (kind === 'pending') { pendingBlocks.push([bx, by]); continue; }
                    if (kind === 'sea') { seaBlocks++; fillBlock(bx, by, sea); }
                    else { landBlocks++; fillBlock(bx, by, land); }
                }
            }
        } else {
            const bounds = tileBoundsFromCoords(coords.z, coords.x, coords.y);
            const latSpan = bounds.north - bounds.south;
            const lngSpan = bounds.east - bounds.west;
            for (let by = 0; by < size.y; by += B) {
                for (let bx = 0; bx < size.x; bx += B) {
                    const lat = bounds.north - ((by + (B >> 1)) / size.y) * latSpan;
                    const lng = bounds.west + ((bx + (B >> 1)) / size.x) * lngSpan;
                    const kind = LandSeaSystem.probeLandSea(lat, lng);
                    if (kind === 'pending') { pendingBlocks.push([bx, by]); continue; }
                    if (kind === 'sea') { seaBlocks++; fillBlock(bx, by, sea); }
                    else { landBlocks++; fillBlock(bx, by, land); }
                }
            }
        }

        // 掩膜未到的块：跟本格已判明的多数类；整格都 pending 时按海色铺满（行船外海最常见，避免透出底色方洞）
        if (pendingBlocks.length) {
            const rgb = (seaBlocks || landBlocks)
                ? (seaBlocks >= landBlocks ? sea : land)
                : sea;
            for (const [bx, by] of pendingBlocks) fillBlock(bx, by, rgb);
        }
        // 极端：探测全失败也整格铺海色，禁止空白 canvas 透底
        if (!any) {
            for (let by = 0; by < size.y; by += B) {
                for (let bx = 0; bx < size.x; bx += B) fillBlock(bx, by, sea);
            }
        }

        if (any) {
            ctx.putImageData(img, 0, 0);
            (ctx.canvas as HTMLCanvasElement).style.opacity = '1';
        }
        const dt = performance.now() - t0;
        this.placeholderPaintCount++;
        this.placeholderPaintMs += dt;
        perfDoctor.note('HillshadeLayer.paintLandSeaPlaceholder(陆海分色占位)', dt, 'src/map/HillshadeLayer.ts:paintLandSeaPlaceholder');
        return dt;
    }

    constructor(options?: HillshadeOptions) {
        super({
            tileSize: 256,
            opacity: 1.0,
            zIndex: 2,
            // 🔴 [2026-09-18] 与底图同口径：跟拍平移时 50ms 补一次瓦片，别让边缘留空（默认 200ms）
            updateInterval: 50,
            keepBuffer: 6,
            azimuth: 315,
            altitude: 40,
            ...options
        });

        this.zFactor = options?.zFactor ?? 33.0;
        this.shadowOpacity = options?.shadowOpacity ?? 1.0;
        this.useElevationColor = options?.useElevationColor ?? true;
        this.useDesertColoring = options?.useDesertColoring ?? true;
        this.experimentalRelief = options?.experimentalRelief ?? true;
        this.valleyReliefExp = options?.valleyReliefExp ?? true;
        this.terraceExp = options?.terraceExp ?? false;
        this.civ6LightExp = options?.civ6LightExp ?? false;
        perfDoctor.registerCache({
            name: 'HillshadeLayer:DE materials(战略地表)',
            where: 'src/map/StrategicTerrainMaterial.ts:textures',
            entries: () => this.materialBytesByWorker.size,
            bytes: () => [...this.materialBytesByWorker.values()].reduce((sum, bytes) => sum + bytes, 0),
            limitKind: 'bytes',
            limitValue: MATERIAL_BUDGET_BYTES * WORKER_POOL_SIZE,
            churn: () => ({ evicts: 0, reAdds: 0 }),
        });

        this.ensureWorkers();
        const initState = this.computeSeasonState();
        this.currentSeason = initState.season;
        this.currentSeasonNext = initState.next;
        this.currentSeasonBlend = initState.blend;
        this.startSeasonBlendWatch();

        gameLog('startup', `HillshadeLayer: Initialized with ${WORKER_POOL_SIZE} Web Workers (z=${this.zFactor})`);
    }

    /**
     * 建（或重建）Worker 池。
     * onRemove 会 terminate 整池，而 toggleHillshade 复用同一个图层实例再 addTo，
     * 所以取瓦片前必须确认池子还在，否则 postMessage 打到 undefined。
     */
    private ensureWorkers(): void {
        if (this.workers.length > 0) return;
        for (let i = 0; i < WORKER_POOL_SIZE; i++) {
            const w = new HillshadeWorker();
            w.onmessage = this.handleWorkerMessage.bind(this);
            // 重建的 Worker 也要拿到河流线段（沙漠河流绿带用）
            if (this.riverSegments !== undefined) w.postMessage({ type: 'rivers', segs: this.riverSegments } satisfies RiverSegmentsMessage);
            this.workers.push(w);
        }
        this.rrIndex = 0;
    }

    private handleWorkerMessage(e: MessageEvent<HillshadeResponse>) {
        const { id, bitmap, summerBitmap, autumnBitmap, winterBitmap, error } = e.data;
        if (e.data.materialBytes !== undefined) {
            this.materialBytesByWorker.set(e.target as Worker, e.data.materialBytes);
        }
        if (e.data.renderMs !== undefined) {
            this.workerRenderMs += e.data.renderMs;
            this.workerRenderSamples++;
        }
        const task = this.pendingTiles.get(id);
        this.pendingTiles.delete(id);

        if (!task) {
            // 瓦片已被 Leaflet 剔除（快速连切 zoom）：位图无人认领，直接释放
            bitmap?.close();
            summerBitmap?.close();
            autumnBitmap?.close();
            winterBitmap?.close();
            return;
        }

        // 快速开关保护：旧 Worker 任务完成时如果 modeVersion 不匹配，直接丢弃位图避免串画
        if (task.modeVersion !== this.modeVersion) {
            bitmap?.close();
            summerBitmap?.close();
            autumnBitmap?.close();
            winterBitmap?.close();
            task.done(undefined, task.tile);
            return;
        }

        const { ctx, tile, done, cacheKey, coords, size, bounds, isExpTile, isValleyTile, retryCount } = task;

        if (!bitmap) {
            summerBitmap?.close();
            autumnBitmap?.close();
            winterBitmap?.close();
            // 取图/解码超时或偶发失败：保留陆海分色占位并在后台自动延时重试，绝不留透底方洞或死块
            if (error) console.warn('[Hillshade] tile delayed, keeping land-sea placeholder & scheduling retry:', error);
            if (retryCount < 10) {
                const nextRetry = retryCount + 1;
                const delayMs = Math.min(8000, 1200 * nextRetry);
                setTimeout(() => {
                    if ((!tile.isConnected && !(tile as any).__hsNativeFetch) || task.modeVersion !== this.modeVersion) return;
                    this.dispatchTile(coords, size, bounds, ctx, tile, done, cacheKey, isExpTile, isValleyTile, nextRetry);
                }, delayMs);
            }
            return;
        }

        this.commitQueue.push({
            kind: 'worker',
            task,
            bitmap,
            summerBitmap,
            autumnBitmap,
            winterBitmap,
            isCoarseFallback: e.data.isCoarseFallback,
        });
        this.scheduleCommitDrain();
    }

    private scheduleCommitDrain(): void {
        if (this.commitScheduled) return;
        this.commitScheduled = true;
        const run = () => {
            if (this.commitRafId !== null) {
                cancelAnimationFrame(this.commitRafId);
                this.commitRafId = null;
            }
            if (this.commitTimerId !== null) {
                window.clearTimeout(this.commitTimerId);
                this.commitTimerId = null;
            }
            this.drainCommitQueue();
        };
        this.commitRafId = requestAnimationFrame(run);
        // 后台标签页 rAF 暂停时由 setTimeout 兜底推进，避免切回前台时堆积突刺
        this.commitTimerId = window.setTimeout(run, 100);
    }

    private drainCommitQueue(): void {
        this.commitScheduled = false;
        if (this.commitQueue.length === 0) return;

        const frameStart = performance.now();
        const st = this.computeSeasonState();
        this.currentSeason = st.season;
        this.currentSeasonNext = st.next;
        this.currentSeasonBlend = st.blend;

        while (this.commitQueue.length > 0) {
            const job = this.commitQueue.shift()!;
            this.executeCommitJob(job);
            if (performance.now() - frameStart >= TILE_COMMIT_BUDGET_MS) {
                break;
            }
        }

        if (this.commitQueue.length > 0) {
            this.scheduleCommitDrain();
        }
    }

    private executeCommitJob(job: TileCommitJob): void {
        if (job.kind === 'worker') {
            const { task, bitmap, summerBitmap, autumnBitmap, winterBitmap, isCoarseFallback } = job;
            if (task.modeVersion !== this.modeVersion) {
                bitmap.close();
                summerBitmap?.close();
                autumnBitmap?.close();
                winterBitmap?.close();
                task.done(undefined, task.tile);
                return;
            }
            const { ctx, tile, done, cacheKey, coords, size, bounds, isExpTile, isValleyTile, retryCount } = task;
            try {
                const _t0 = performance.now();
                const isNativeFetch = !!(tile as any).__hsNativeFetch;
                if (isCoarseFallback) {
                    if (isNativeFetch) {
                        const cbs = this.nativePendingCallbacks.get(cacheKey);
                        if (cbs) {
                            this.nativePendingCallbacks.delete(cacheKey);
                            for (const cb of cbs) cb(bitmap);
                        }
                        bitmap.close();
                        summerBitmap?.close();
                        autumnBitmap?.close();
                        winterBitmap?.close();
                    } else if (tile.isConnected) {
                        this.paintTileCanvas(ctx, size.x, size.y, bitmap, summerBitmap, autumnBitmap, winterBitmap);
                        this.attachTileBitmaps(tile, bitmap, summerBitmap, autumnBitmap, winterBitmap, true);
                        this.samplePlaceholderColorsFromPaintedTile(ctx, coords, size);
                    } else {
                        bitmap.close();
                        summerBitmap?.close();
                        autumnBitmap?.close();
                        winterBitmap?.close();
                    }
                    if (retryCount < 4) {
                        const nextRetry = retryCount + 1;
                        const delayMs = 2000 * nextRetry;
                        setTimeout(() => {
                            if ((!tile.isConnected && !isNativeFetch) || task.modeVersion !== this.modeVersion) return;
                            this.dispatchTile(coords, size, bounds, ctx, tile, () => {}, cacheKey, isExpTile, isValleyTile, nextRetry);
                        }, delayMs);
                    }
                } else {
                    if (tile.isConnected && !isNativeFetch) {
                        this.paintTileCanvas(ctx, size.x, size.y, bitmap, summerBitmap, autumnBitmap, winterBitmap);
                        this.attachTileBitmaps(tile, bitmap, summerBitmap, autumnBitmap, winterBitmap, false);
                        this.samplePlaceholderColorsFromPaintedTile(ctx, coords, size);
                    }
                    this.cachePut(cacheKey, bitmap, summerBitmap, autumnBitmap, winterBitmap);
                    const cbs = this.nativePendingCallbacks.get(cacheKey);
                    if (cbs) {
                        this.nativePendingCallbacks.delete(cacheKey);
                        for (const cb of cbs) cb(bitmap);
                    }
                }
                perfDoctor.note('HillshadeLayer.handleWorkerMessage(山体瓦片上屏)', performance.now() - _t0, 'src/map/HillshadeLayer.ts:handleWorkerMessage');
            } catch (err) {
                console.warn('[Hillshade] 位图绘制失败:', err);
                bitmap.close();
                summerBitmap?.close();
                autumnBitmap?.close();
                winterBitmap?.close();
            }
            done(undefined, tile);
            return;
        }

        // job.kind === 'cache'
        const { coords, size, bounds, ctx, tile, done, cacheKey, isExpTile, isValleyTile, modeVersion } = job;
        if (modeVersion !== this.modeVersion || !tile.isConnected) {
            done(undefined, tile);
            return;
        }
        const fresh = this.cacheGet(cacheKey);
        if (!fresh) {
            this.dispatchTile(coords, size, bounds, ctx, tile, done, cacheKey, isExpTile, isValleyTile, 0);
            return;
        }
        const freshSummer = this.summerTileCache.get(cacheKey);
        const freshAutumn = this.autumnTileCache.get(cacheKey);
        const freshWinter = this.winterTileCache.get(cacheKey);
        try {
            this.attachTileBitmaps(tile, fresh, freshSummer, freshAutumn, freshWinter, false);
            this.paintTileCanvas(ctx, size.x, size.y, fresh, freshSummer, freshAutumn, freshWinter);
            this.samplePlaceholderColorsFromPaintedTile(ctx, coords, size);
        } catch (err) {
            console.warn('[Hillshade] 缓存位图绘制失败，改为重算:', err);
            this.dispatchTile(coords, size, bounds, ctx, tile, done, cacheKey, isExpTile, isValleyTile, 0);
            return;
        }
        done(undefined, tile);
    }

    /** 将当前瓦片的四季位图挂载到 DOM 节点，确保粗高程过渡期或缓存淘汰边缘仍能 100% 同步换季 */
    private attachTileBitmaps(
        tile: HTMLCanvasElement,
        spring: ImageBitmap,
        summer?: ImageBitmap,
        autumn?: ImageBitmap,
        winter?: ImageBitmap,
        ownedByTile: boolean = false,
    ): void {
        const prev = (tile as any).__hsBmps as {
            spring?: ImageBitmap;
            summer?: ImageBitmap;
            autumn?: ImageBitmap;
            winter?: ImageBitmap;
            ownedByTile?: boolean;
        } | undefined;
        if (prev?.ownedByTile) {
            if (prev.spring && prev.spring !== spring) prev.spring.close();
            if (prev.summer && prev.summer !== summer) prev.summer.close();
            if (prev.autumn && prev.autumn !== autumn) prev.autumn.close();
            if (prev.winter && prev.winter !== winter) prev.winter.close();
        }
        (tile as any).__hsBmps = { spring, summer, autumn, winter, ownedByTile };
    }

    private releaseTileOwnedBitmaps(tile: HTMLCanvasElement | undefined): void {
        if (!tile) return;
        const prev = (tile as any).__hsBmps as {
            spring?: ImageBitmap;
            summer?: ImageBitmap;
            autumn?: ImageBitmap;
            winter?: ImageBitmap;
            ownedByTile?: boolean;
        } | undefined;
        if (prev?.ownedByTile) {
            prev.spring?.close();
            prev.summer?.close();
            prev.autumn?.close();
            prev.winter?.close();
        }
        delete (tile as any).__hsBmps;
    }

    /** 山体浮雕试验的适用瓦片：只在战略档位 zoom7~12 生效 */
    private isReliefTile(z: number): boolean {
        return this.experimentalRelief && z >= 7 && z <= 12;
    }

    /** 尼罗河谷试验的适用瓦片：zoom9 且与试验范围相交 */
    private isValleyTile(z: number, bounds: { north: number; south: number; east: number; west: number }): boolean {
        return this.valleyReliefExp && z === 9 && !(
            bounds.south > NILE_VALLEY_EXP_BOUNDS.north ||
            bounds.north < NILE_VALLEY_EXP_BOUNDS.south ||
            bounds.east < NILE_VALLEY_EXP_BOUNDS.west ||
            bounds.west > NILE_VALLEY_EXP_BOUNDS.east
        );
    }

    /**
     * 位图缓存键：坐标 + 渲染模式标签。
     * 🔴 createTile 与 prefetchAdjacentZoom 必须走这一个函数——两边各写一份标签字面量时，
     *    预取侧的版本号落后（v3 vs v6）就再也判不出「这块已经算好了」，每次切 zoom 都白发一轮请求。
     */
    private tileCacheKey(z: number, x: number, y: number, isRelief: boolean, isValley: boolean): string {
        return `${z}/${x}/${y}:${isRelief ? 'relief_4season_v21' : 'std_4season_v12'}:${isValley ? 'valley_nile_v1' : 'v0'}${isRelief && this.terraceExp ? ':terrace7_v1' : ''}`;
    }

    /** LRU 读：命中则移到队尾标记为最近使用 */
    private cacheGet(key: string): ImageBitmap | undefined {
        const hit = this.tileCache.get(key);
        if (hit) {
            this.tileCache.delete(key);
            this.tileCache.set(key, hit);
        }
        return hit;
    }

    /** LRU 写：超上限则淘汰最久未用的一块并释放其显存（保护当前挂载在视口中的活跃瓦片不被淘汰） */
    private cachePut(
        key: string,
        bitmap: ImageBitmap,
        summerBitmap?: ImageBitmap,
        autumnBitmap?: ImageBitmap,
        winterBitmap?: ImageBitmap,
    ): void {
        const prev = this.tileCache.get(key);
        if (prev && prev !== bitmap) prev.close();
        this.tileCache.delete(key);
        this.tileCache.set(key, bitmap);

        const prevSummer = this.summerTileCache.get(key);
        if (prevSummer && prevSummer !== summerBitmap) prevSummer.close();
        this.summerTileCache.delete(key);
        if (summerBitmap) this.summerTileCache.set(key, summerBitmap);

        const prevAutumn = this.autumnTileCache.get(key);
        if (prevAutumn && prevAutumn !== autumnBitmap) prevAutumn.close();
        this.autumnTileCache.delete(key);
        if (autumnBitmap) this.autumnTileCache.set(key, autumnBitmap);

        const prevWinter = this.winterTileCache.get(key);
        if (prevWinter && prevWinter !== winterBitmap) prevWinter.close();
        this.winterTileCache.delete(key);
        if (winterBitmap) {
            this.winterTileCache.set(key, winterBitmap);
        }

        if (this.tileCache.size > TILE_CACHE_MAX) {
            const activeKeys = this.activeCacheKeysScratch;
            activeKeys.clear();
            const tilesObj = (this as any)._tiles as Record<string, { el?: HTMLElement }> | undefined;
            if (tilesObj) {
                for (const k in tilesObj) {
                    const el = tilesObj[k]?.el as any;
                    if (el?.isConnected && el.__hsCacheKey) activeKeys.add(el.__hsCacheKey);
                }
            }
            const targetSize = TILE_CACHE_MAX - 12;
            for (const candKey of this.tileCache.keys()) {
                if (this.tileCache.size <= targetSize) break;
                if (activeKeys.has(candKey)) continue;
                this.tileCache.get(candKey)?.close();
                this.tileCache.delete(candKey);
                this.summerTileCache.get(candKey)?.close();
                this.summerTileCache.delete(candKey);
                this.autumnTileCache.get(candKey)?.close();
                this.autumnTileCache.delete(candKey);
                this.winterTileCache.get(candKey)?.close();
                this.winterTileCache.delete(candKey);
            }
            activeKeys.clear();
        }
    }

    private clearCommitQueue(): void {
        if (this.commitRafId !== null) {
            cancelAnimationFrame(this.commitRafId);
            this.commitRafId = null;
        }
        if (this.commitTimerId !== null) {
            window.clearTimeout(this.commitTimerId);
            this.commitTimerId = null;
        }
        this.commitScheduled = false;
        for (const job of this.commitQueue) {
            if (job.kind === 'worker') {
                job.bitmap.close();
                job.summerBitmap?.close();
                job.autumnBitmap?.close();
                job.winterBitmap?.close();
                job.task.done(undefined, job.task.tile);
            } else {
                job.done(undefined, job.tile);
            }
        }
        this.commitQueue.length = 0;
    }

    /** 参数变了 → 旧位图全部作废 */
    private clearTileCache(): void {
        this.clearCommitQueue();
        const tilesObj = (this as any)._tiles as Record<string, { el?: HTMLElement }> | undefined;
        if (tilesObj) {
            for (const k in tilesObj) {
                this.releaseTileOwnedBitmaps(tilesObj[k]?.el as HTMLCanvasElement | undefined);
            }
        }
        for (const bmp of this.tileCache.values()) bmp.close();
        this.tileCache.clear();
        for (const bmp of this.summerTileCache.values()) bmp.close();
        this.summerTileCache.clear();
        for (const bmp of this.autumnTileCache.values()) bmp.close();
        this.autumnTileCache.clear();
        for (const bmp of this.winterTileCache.values()) bmp.close();
        this.winterTileCache.clear();
    }

    /**
     * 计算当前游戏季节（0春 1夏 2秋 3冬）与向下一季的过渡混合系数（0..1），
     * 与 VegetationLayer / CityLifeAmbientLayer 的 SEASON_BLEND_SECONDS = 5.0 100% 同步。
     */
    private computeSeasonState(): { season: 0 | 1 | 2 | 3; next: 0 | 1 | 2 | 3; blend: number } {
        const ts = (window as any).game?.timeSystem;
        const rawSeason = ts?.getDisplaySeason?.();
        const season = (typeof rawSeason === 'number' ? (rawSeason & 3) : 1) as 0 | 1 | 2 | 3;
        const rawNext = ts?.getDisplayNextSeason?.();
        const next = (typeof rawNext === 'number' ? (rawNext & 3) : ((season + 1) & 3)) as 0 | 1 | 2 | 3;
        const remain = ts?.getDisplayTimeToNextSeason?.();
        const BLEND_SEC = 5.0;
        if (typeof remain !== 'number' || remain >= BLEND_SEC) {
            return { season, next, blend: 0 };
        }
        const t = Math.min(1, Math.max(0, (BLEND_SEC - Math.max(0, remain)) / BLEND_SEC));
        return { season, next, blend: t * t * (3 - 2 * t) };
    }

    private pickSeasonBmp(
        season: 0 | 1 | 2 | 3,
        springBmp: ImageBitmap,
        summerBmp?: ImageBitmap,
        autumnBmp?: ImageBitmap,
        winterBmp?: ImageBitmap,
    ): ImageBitmap {
        if (season === 1) return summerBmp ?? springBmp;
        if (season === 2) return autumnBmp ?? summerBmp ?? springBmp;
        if (season === 3) return winterBmp ?? springBmp;
        return springBmp;
    }

    /** 将单张瓦片的四季位图按当前 currentSeason 与 currentSeasonBlend 合成到瓦片画布 */
    private paintTileCanvas(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        springBmp: ImageBitmap,
        summerBmp?: ImageBitmap,
        autumnBmp?: ImageBitmap,
        winterBmp?: ImageBitmap,
    ): void {
        ctx.clearRect(0, 0, width, height);
        const curSeason = this.currentSeason;
        const nextSeason = this.currentSeasonNext;
        const curBmp = this.pickSeasonBmp(curSeason, springBmp, summerBmp, autumnBmp, winterBmp);
        const nextBmp = this.pickSeasonBmp(nextSeason, springBmp, summerBmp, autumnBmp, winterBmp);
        const blend = curBmp === nextBmp ? 0 : this.currentSeasonBlend;

        if (blend >= 0.999) {
            ctx.globalAlpha = 1;
            ctx.drawImage(nextBmp, 0, 0);
            return;
        }
        ctx.globalAlpha = 1;
        ctx.drawImage(curBmp, 0, 0);
        if (blend > 0.001) {
            ctx.globalAlpha = blend;
            ctx.drawImage(nextBmp, 0, 0);
            ctx.globalAlpha = 1;
        }
    }

    /** 当季节或季节过渡系数变化时，仅重绘当前视口内拥有四季差异位图的活跃瓦片（零 Worker 重算，60FPS 丝滑换季） */
    private seasonPaintDeferred = false;
    private repaintVisibleSeasonTiles(): void {
        if (this._map?.getContainer()?.style?.visibility === 'hidden') {
            this.seasonPaintDeferred = true;
            return;
        }
        this.seasonPaintDeferred = false;
        const tilesObj = (this as any)._tiles as Record<string, { el?: HTMLElement }> | undefined;
        if (!tilesObj) return;
        for (const key in tilesObj) {
            const tile = tilesObj[key]?.el as HTMLCanvasElement | undefined;
            if (!tile || !tile.isConnected) continue;
            const cacheKey = (tile as any).__hsCacheKey as string | undefined;
            const attached = (tile as any).__hsBmps as {
                spring?: ImageBitmap;
                summer?: ImageBitmap;
                autumn?: ImageBitmap;
                winter?: ImageBitmap;
            } | undefined;
            const springBmp = (cacheKey ? this.tileCache.get(cacheKey) : undefined) ?? attached?.spring;
            if (!springBmp) continue;
            const summerBmp = (cacheKey ? this.summerTileCache.get(cacheKey) : undefined) ?? attached?.summer;
            const autumnBmp = (cacheKey ? this.autumnTileCache.get(cacheKey) : undefined) ?? attached?.autumn;
            const winterBmp = (cacheKey ? this.winterTileCache.get(cacheKey) : undefined) ?? attached?.winter;
            if (!summerBmp && !autumnBmp && !winterBmp) continue;
            const ctx = tile.getContext('2d');
            if (!ctx) continue;
            this.paintTileCanvas(ctx, tile.width, tile.height, springBmp, summerBmp, autumnBmp, winterBmp);
        }
    }

    private startSeasonBlendWatch(): void {
        if (this.seasonTimer !== null || this.seasonRafId !== null) return;
        let isRafActive = false;

        const syncBlend = () => {
            if (this.seasonPaintDeferred && this._map?.getContainer()?.style?.visibility !== 'hidden') {
                const st = this.computeSeasonState();
                this.currentSeason = st.season;
                this.currentSeasonNext = st.next;
                this.currentSeasonBlend = st.blend;
                this.repaintVisibleSeasonTiles();
                return st.blend;
            }
            const st = this.computeSeasonState();
            if (st.season !== this.currentSeason || st.next !== this.currentSeasonNext || Math.abs(st.blend - this.currentSeasonBlend) > 0.002) {
                this.currentSeason = st.season;
                this.currentSeasonNext = st.next;
                this.currentSeasonBlend = st.blend;
                this.repaintVisibleSeasonTiles();
            }
            return st.blend;
        };

        const rafLoop = () => {
            if (this._map?.getContainer()?.style?.visibility === 'hidden') {
                this.seasonPaintDeferred = true;
                isRafActive = false;
                this.seasonRafId = null;
                return;
            }
            const b = syncBlend();
            if (b > 0.001 && b < 0.999) {
                this.seasonRafId = requestAnimationFrame(rafLoop);
            } else {
                isRafActive = false;
                this.seasonRafId = null;
            }
        };

        this.seasonTimer = window.setInterval(() => {
            const b = syncBlend();
            if (b > 0.001 && b < 0.999 && !isRafActive && this._map?.getContainer()?.style?.visibility !== 'hidden') {
                isRafActive = true;
                this.seasonRafId = requestAnimationFrame(rafLoop);
            }
        }, 180);
    }

    /**
     * 预取相邻 zoom level 的高程 PNG，灌进浏览器 HTTP 缓存。
     *
     * [PERF 2026-07-27] 旧实现每次 zoomend 都无条件重发最多 120 个请求（上下两级各 60 块），
     * 打的是和可见瓦片同一个域，等于每次切镜头都自己制造网络拥塞。现在：
     * 已算好（在位图缓存里）或已预取过的一律跳过，且读完响应体及时释放连接。
     */
    public prefetchAdjacentZoom(currentZoom: number, map: L.Map): void {
        const targetZooms = [currentZoom - 1, currentZoom + 1].filter(z => z >= 9 && z <= 10);
        if (targetZooms.length === 0) return;

        const bounds = map.getBounds();
        const sw = bounds.getSouthWest();
        const ne = bounds.getNorthEast();
        const PREFETCH_LIMIT = 60; // 最多预取 60 块

        for (const z of targetZooms) {
            const n = Math.pow(2, z);
            const xMin = Math.floor((sw.lng + 180) / 360 * n);
            const xMax = Math.floor((ne.lng + 180) / 360 * n);
            const latRad = (lat: number) => lat * Math.PI / 180;
            const yMax = Math.floor((1 - Math.log(Math.tan(latRad(sw.lat)) + 1 / Math.cos(latRad(sw.lat))) / Math.PI) / 2 * n);
            const yMin = Math.floor((1 - Math.log(Math.tan(latRad(ne.lat)) + 1 / Math.cos(latRad(ne.lat))) / Math.PI) / 2 * n);

            let count = 0;
            for (let x = xMin; x <= xMax && count < PREFETCH_LIMIT; x++) {
                for (let y = yMin; y <= yMax && count < PREFETCH_LIMIT; y++) {
                    const key = `${z}/${x}/${y}`;
                    const cacheKey = this.tileCacheKey(
                        z, x, y,
                        this.isReliefTile(z),
                        this.isValleyTile(z, tileBoundsFromCoords(z, x, y)),
                    );
                    if (this.tileCache.has(cacheKey) || this.prefetchedKeys.has(key)) continue;
                    this.prefetchedKeys.add(key);

                    const url = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
                    // 只灌 HTTP 缓存，不解码：Worker 稍后 fetch 同一 URL 时直接命中。
                    // 必须读完 body，否则连接迟迟不归还，反过来卡住可见瓦片。
                    fetch(url, { mode: 'cors' })
                        .then(r => r.arrayBuffer())
                        .catch(() => { this.prefetchedKeys.delete(key); });
                    count++;
                }
            }
        }
    }

    public setParams(params: { zFactor?: number; shadowOpacity?: number; altitude?: number; useElevationColor?: boolean; useDesertColoring?: boolean }) {
        let changed = false;
        if (params.zFactor !== undefined && params.zFactor !== this.zFactor) {
            this.zFactor = params.zFactor;
            changed = true;
        }
        if (params.shadowOpacity !== undefined && params.shadowOpacity !== this.shadowOpacity) {
            this.shadowOpacity = params.shadowOpacity;
            changed = true;
        }
        if (params.altitude !== undefined && params.altitude !== (this.options as HillshadeOptions).altitude) {
            (this.options as HillshadeOptions).altitude = params.altitude;
            changed = true;
        }
        if (params.useElevationColor !== undefined && params.useElevationColor !== this.useElevationColor) {
            this.useElevationColor = params.useElevationColor;
            changed = true;
        }
        if (params.useDesertColoring !== undefined && params.useDesertColoring !== this.useDesertColoring) {
            this.useDesertColoring = params.useDesertColoring;
            changed = true;
        }

        if (changed) {
            // 参数变了，缓存里算好的位图全部作废
            this.modeVersion++;
            this.clearTileCache();
            this.redraw();
        }
    }

    public setExperimentalRelief(enabled: boolean): void {
        if (this.experimentalRelief === enabled) return;
        this.experimentalRelief = enabled;
        this.modeVersion++;
        this.clearTileCache();
        this.redraw();
    }

    /**
     * 🔴 [2026-09-30] 河流线段（src/map/RiverStripData.ts 抽稀）发给各 Worker，干旱瓦片画沙漠河流绿带用。
     *    主线程本来就要加载解析这份河流数据，在这里转交，Worker 不再各自下载 6MB。
     */
    public setRiverSegments(segs: Float32Array | null): void {
        this.riverSegments = segs;
        for (const w of this.workers) w.postMessage({ type: 'rivers', segs } satisfies RiverSegmentsMessage);
    }

    public setValleyReliefExp(enabled: boolean): void {
        if (this.valleyReliefExp === enabled) return;
        this.valleyReliefExp = enabled;
        this.modeVersion++;
        this.clearTileCache();
        this.redraw();
    }

    public setTerraceExp(enabled: boolean): void {
        if (this.terraceExp === enabled) return;
        this.terraceExp = enabled;
        this.modeVersion++;
        this.clearTileCache();
        this.redraw();
    }

    public setCiv6LightExp(enabled: boolean): void {
        if (this.civ6LightExp === enabled) return;
        this.civ6LightExp = enabled;
        this.modeVersion++;
        this.clearTileCache();
        this.redraw();
    }

    createTile(coords: L.Coords, done: L.DoneCallback): HTMLElement {
        const tile = L.DomUtil.create('canvas', 'leaflet-tile') as HTMLCanvasElement;
        tile.style.pointerEvents = 'none';

        const size = this.getTileSize();
        tile.width = size.x;
        tile.height = size.y;

        const ctx = tile.getContext('2d');
        if (!ctx) {
            done(new Error("Canvas context missing"), tile);
            return tile;
        }

        this.ensureWorkers();
        if (coords.z > HILLSHADE_MAX_NATIVE_Z) {
            const d = coords.z - HILLSHADE_MAX_NATIVE_Z;
            const nx = coords.x >> d;
            const ny = coords.y >> d;
            const nz = HILLSHADE_MAX_NATIVE_Z;
            const sub = size.x >> d;
            const sx = (coords.x - (nx << d)) * sub;
            const sy = (coords.y - (ny << d)) * sub;
            const nBounds = tileBoundsFromCoords(nz, nx, ny);
            const nExp = this.isReliefTile(nz);
            const nValley = this.isValleyTile(nz, nBounds);
            const nKey = this.tileCacheKey(nz, nx, ny, nExp, nValley);
            const modeVer = this.modeVersion;
            const paintSub = (bmp: ImageBitmap) => {
                if (!tile.isConnected || modeVer !== this.modeVersion) return;
                const padL = sx > 0 ? 1 : 0;
                const padT = sy > 0 ? 1 : 0;
                const padR = sx + sub < bmp.width ? 1 : 0;
                const padB = sy + sub < bmp.height ? 1 : 0;
                const sc = size.x / sub;
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.clearRect(0, 0, size.x, size.y);
                ctx.drawImage(
                    bmp,
                    sx - padL, sy - padT, sub + padL + padR, sub + padT + padB,
                    -padL * sc, -padT * sc, size.x + (padL + padR) * sc, size.y + (padT + padB) * sc,
                );
            };
            const cachedNative = this.cacheGet(nKey);
            if (cachedNative) {
                this.statCacheHits++;
                queueMicrotask(() => {
                    paintSub(cachedNative);
                    done(undefined, tile);
                });
                return tile;
            }
            let list = this.nativePendingCallbacks.get(nKey);
            const isFirst = !list;
            if (!list) {
                list = [];
                this.nativePendingCallbacks.set(nKey, list);
            }
            list.push((bmp) => {
                paintSub(bmp);
                done(undefined, tile);
            });
            // 等原生父瓦片时先按陆海分色占位，避免透出 #map 底色方洞
            this.paintLandSeaPlaceholder(ctx, coords, size);
            if (isFirst) {
                const dummy = document.createElement('canvas');
                dummy.width = size.x;
                dummy.height = size.y;
                (dummy as any).__hsNativeFetch = true;
                const dCtx = dummy.getContext('2d');
                if (dCtx) {
                    this.dispatchTile({ z: nz, x: nx, y: ny } as L.Coords, size, nBounds, dCtx, dummy, () => {}, nKey, nExp, nValley, 0);
                }
            }
            return tile;
        }
        const bounds = tileBoundsFromCoords(coords.z, coords.x, coords.y);
        const isExpTile = this.isReliefTile(coords.z);
        const isValleyTile = this.isValleyTile(coords.z, bounds);
        const cacheKey = this.tileCacheKey(coords.z, coords.x, coords.y, isExpTile, isValleyTile);
        (tile as any).__hsCacheKey = cacheKey;

        // ── 缓存命中：来回切 zoom 或沿途往返时的常见路径，无网络、无 Worker、无像素回读 ──
        // 统一排入 2.0ms 帧预算队列分帧上屏，避免玩家跨越 256px 瓦片边界时 6~12 块缓存瓦片在同一帧微任务内扎堆 drawImage + DOM 挂载导致主线程卡顿
        const cached = this.cacheGet(cacheKey);
        if (cached) {
            this.statCacheHits++;
            this.commitQueue.push({
                kind: 'cache',
                coords,
                size,
                bounds,
                ctx,
                tile,
                done,
                cacheKey,
                isExpTile,
                isValleyTile,
                modeVersion: this.modeVersion,
            });
            this.scheduleCommitDrain();
            return tile;
        }

        // 未命中：主线程按陆海掩膜分色占位（不占 Worker），再派发精算；算完后 paintTileCanvas 覆盖
        this.paintLandSeaPlaceholder(ctx, coords, size);
        this.dispatchTile(coords, size, bounds, ctx, tile, done, cacheKey, isExpTile, isValleyTile, 0);
        return tile;
    }

    protected _removeTile(key: string): void {
        const tile = (this as any)._tiles?.[key]?.el as HTMLCanvasElement | undefined;
        this.releaseTileOwnedBitmaps(tile);
        (L.GridLayer.prototype as any)._removeTile?.call(this, key);
    }

    /**
     * 把一块瓦片派发给 Worker 计算。
     * 🔴 单独成方法是因为**缓存命中的那条路径也可能落空**（见 createTile 里的微任务）：
     *    落空时必须重新走这里算一遍，绝不能 done() 一张空白画布 —— 那会被 Leaflet 记成
     *    「已加载」，此后永不重建，图上就留下一块**永久透明的方格**。
     */
    private dispatchTile(
        coords: L.Coords,
        size: L.Point,
        bounds: { north: number; south: number; east: number; west: number },
        ctx: CanvasRenderingContext2D,
        tile: HTMLCanvasElement,
        done: L.DoneCallback,
        cacheKey: string,
        isExpTile: boolean,
        isValleyTile: boolean,
        retryCount: number = 0,
    ): void {
        this.ensureWorkers();
        const reqId = this.msgIdCounter++;
        // 仅传与当前瓦片相交的区域,减少 Worker 内逐像素检查的循环次数
        // 沙漠涂色关闭（调试开关）→ 不传任何区域，Worker 走纯海拔着色，可对比开关前后效果
        const relevantRegions = this.useDesertColoring
            ? REGIONS_FOR_WORKER.filter(r => {
                const latMin = r.center[0] - r.radii[0];
                const latMax = r.center[0] + r.radii[0];
                const lngMin = r.center[1] - r.radii[1];
                const lngMax = r.center[1] + r.radii[1];
                return !(latMax < bounds.south || latMin > bounds.north ||
                         lngMax < bounds.west || lngMin > bounds.east);
            })
            : [];

        const request: HillshadeRequest = {
            id: reqId,
            url: `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${coords.z}/${coords.x}/${coords.y}.png`,
            // 注意 ESRI 是 {z}/{y}/{x}，y 在前。Worker 只在该瓦片确实含海平面以下像素时
            // 才会真去取（见 hasBelowSeaPixel），内陆瓦片这个 URL 根本不会被请求。
            // 🔴 [2026-11-16 海战 zoom 15 试验] ESRI 晕渲底图最细只到 zoom 13：更高缩放借 zoom 13 父瓦片的对应一块放大用，
            //    否则 zoom 14/15 拿不到掩膜，海拔高于海面的江河湖泊会被画成陆地。zoom ≤ 13 与原来完全一样。
            waterMaskUrl: ESRI_SHADED_RELIEF_URL
                .replace('{z}', String(Math.min(coords.z, ESRI_MASK_MAX_Z)))
                .replace('{y}', String(coords.z > ESRI_MASK_MAX_Z ? coords.y >> (coords.z - ESRI_MASK_MAX_Z) : coords.y))
                .replace('{x}', String(coords.z > ESRI_MASK_MAX_Z ? coords.x >> (coords.z - ESRI_MASK_MAX_Z) : coords.x)),
            waterMaskSub: coords.z > ESRI_MASK_MAX_Z ? (() => {
                const d = coords.z - ESRI_MASK_MAX_Z;
                const sub = 256 >> d;
                return { sx: (coords.x - ((coords.x >> d) << d)) * sub, sy: (coords.y - ((coords.y >> d) << d)) * sub, size: sub };
            })() : undefined,
            width: size.x,
            height: size.y,
            params: {
                azimuth: (this.options as HillshadeOptions).azimuth ?? 315,
                altitude: (this.options as HillshadeOptions).altitude ?? 40,
                zFactor: this.zFactor,
                opacity: this.shadowOpacity,
                useElevationColor: this.useElevationColor
            },
            tileBounds: bounds,
            regions: relevantRegions,
            coords: { z: coords.z, x: coords.x, y: coords.y },
            experimentalRelief: isExpTile,
            valleyReliefExp: isValleyTile,
            terraceExp: isExpTile && this.terraceExp,
            civ6LightExp: this.civ6LightExp,
            modeVersion: this.modeVersion
        };

        this.statTilesComputed++;
        this.pendingTiles.set(reqId, {
            ctx,
            tile,
            done,
            cacheKey,
            modeVersion: this.modeVersion,
            coords,
            size,
            bounds,
            isExpTile,
            isValleyTile,
            retryCount,
        });

        // 按 2×2 瓦片块空间分配 Worker：相邻瓦片共享同一 Worker 内的 rawDemCache 与 demPending，避免 3 个 Worker 重复拉取同一批邻块高程
        const workerIdx = ((Math.floor(coords.x / 2) + Math.floor(coords.y / 2)) % this.workers.length + this.workers.length) % this.workers.length;
        this.workers[workerIdx].postMessage(request);
    }

    // [FIX] 避免过渡动画完成时图层已被 remove 导致的 TypeError: Cannot read properties of null (reading 'getCenter')
    protected _resetView(e?: any): void {
        if (!this._map) return;
        (L.GridLayer.prototype as any)._resetView?.call(this, e);
    }

    onAdd(map: L.Map): this {
        const st = this.computeSeasonState();
        this.currentSeason = st.season;
        this.currentSeasonNext = st.next;
        this.currentSeasonBlend = st.blend;
        this.startSeasonBlendWatch();
        return super.onAdd(map);
    }

    // Cleanup if layer removed
    onRemove(map: L.Map): this {
        if (this.seasonTimer !== null) {
            window.clearInterval(this.seasonTimer);
            this.seasonTimer = null;
        }
        if (this.seasonRafId !== null) {
            cancelAnimationFrame(this.seasonRafId);
            this.seasonRafId = null;
        }
        for (const w of this.workers) w.terminate();
        this.materialBytesByWorker.clear();
        this.workers.length = 0;
        this.pendingTiles.clear();
        this.clearTileCache();
        return super.onRemove(map);
    }
}
