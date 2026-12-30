import { latLngToTile } from '../../map/TileMapConfig';
import { latLngToTilePixel } from './ElevationSampler';
import { DEM_ZOOM, TERRARIUM_TILE_SIZE } from './TerrariumCodec';
import { ancientWaterAt } from '../../map/ancientLakes';
import { ESRI_SHADED_RELIEF_URL, buildWaterMask, isDefectGrayTile } from './WaterMask';
import { decodeTileRGBA, decodeOnFrameBudget, tileWorkerAvailable, decodeTileInWorker } from './TileDecoder';

/** 瓦片取回失败后的重试冷却（真实毫秒）：期间不再重发请求，网络恢复后仍能重试 */
const TILE_RETRY_COOLDOWN_MS = 60_000;
/** 负缓存/警告去重表的上限，超了整表清空（宁可多试一次，也不让 Map 无限涨） */
const TILE_FAIL_CACHE_MAX = 4096;


/** 取图超时 (ms)：拿不到就回退海拔判据，不能让判定悬着 */
const TILE_TIMEOUT_MS = 8000;

type TileLoadedListener = () => void;

/**
 * 瓦片缓存键：**用数字，不用字符串**。
 *
 * 🔴 [2026-11-06 修「玩家移动卡顿」] 原实现是 `${zoom}/${x}/${y}` 模板字符串 ——
 *    每次查询都新建一个字符串。植被重采样/动物/民生层一帧要查几千个点
 *    （CPU Profile 实测 41 秒内 touchCache 1080ms、isWaterSync 1600ms，约 1000 万次调用），
 *    等于每秒往堆里丢 25 万个临时字符串：既吃 CPU，又是 GC 顿挫的来源之一。
 *    zoom ≤ 14、x/y < 2^14、像素 < 2^8，全部塞进一个安全整数里，查表不再分配。
 */
function tileCacheKey(zoom: number, x: number, y: number): number {
    return (zoom * 16384 + x) * 16384 + y;
}

/**
 * 拉 ESRI 晕渲瓦片并按像素查「是不是水」；瓦片 LRU 缓存供同步查询。
 *
 * 结构刻意与 ElevationSampler 保持一致（同样的瓦片编号、同样的 LRU、同样的
 * scheduleFetch / prefetchBounds 语义），这样 LandSeaSystem 两边可以并排使用。
 * 判水依据见 WaterMask.ts。
 */
export class WaterMaskSampler {
    /**
     * 值为 null = 该瓦片不可用（ESRI 缓存烤坏的纯灰块）。
     * 仍然入缓存是刻意的：否则每次查询都会重新发起拉取，把坏瓦片反复拉个不停。
     * 查到 null 时 isWaterSync 返回 null，调用方回退到海拔判据。
     */
    private readonly cache = new Map<number, Uint8Array | null>();
    private readonly cacheOrder = new Set<number>();
    private readonly pending = new Set<number>();
    /**
     * 🔴 [2026-09-02 主人「周围没据点反而卡，尤其海上/咸海/撒哈拉」] 取瓦片**失败**的负缓存。
     * 改前：ensureTile 失败只 console.warn + return false，`finally` 把 key 从 pending 删掉，
     * 既不入 cache 也不记失败 —— 于是下一次 scheduleFetch 又是全新的一次 new Image() 请求。
     * 而 Army.update **每帧**都调 scheduleFetch（还有 isSeaAt 在 elev===null 时也调），
     * 所以只要瓦片源在那一带没有数据（大洋 / 咸海 / 撒哈拉这类 404 或空覆盖区），
     * 就变成「每帧发一次注定失败的请求 + 每帧一条 console.warn」，一顿一顿的就是这么来的。
     * 反过来，据点和军团多的地方是陆地核心区、瓦片齐全，命中缓存反而不卡 —— 与主人观察一致。
     * 失败后冷却 TILE_RETRY_COOLDOWN_MS 才允许重试（网络抖动仍能恢复，不会永久放弃）。
     */
    private readonly failedAt = new Map<number, number>();
    /** 已经警告过的 key：同一块瓦片只吼一次，别刷屏（console.warn 本身在热路径上也不便宜） */
    private readonly warnedKeys = new Set<number>();
    private readonly maxCacheTiles: number;
    private tileLoadedListeners = new Set<TileLoadedListener>();

    /**
     * 🔴 [2026-11-06] LRU 记账按**帧**去重：同一块瓦片在一帧内只 touch 一次。
     *
     * 植被重采样一帧会沿几千个像素问「是不是水」，其中绝大多数落在同一两块瓦片上；
     * 逐点 `Set.delete + Set.add` 实测占 touchCache 全部耗时（41s / 1080ms），而对淘汰顺序
     * 没有任何额外好处 —— 一帧内 touch 一次与一万次，LRU 顺序完全相同。
     */
    private touchStamp = -1;
    private touchedThisFrame = new Set<number>();

    constructor(maxCacheTiles = 320) {
        this.maxCacheTiles = maxCacheTiles;
    }

    onTileLoaded(listener: TileLoadedListener): () => void {
        this.tileLoadedListeners.add(listener);
        return () => this.tileLoadedListeners.delete(listener);
    }

    private notifyTileLoaded(): void {
        for (const listener of this.tileLoadedListeners) listener();
    }

    private touchCache(key: number): void {
        // 同一帧同一块瓦片只记一次账（见 touchStamp 注释）
        const stamp = Math.floor(performance.now() / 16);
        if (stamp !== this.touchStamp) {
            this.touchStamp = stamp;
            this.touchedThisFrame.clear();
        }
        if (this.touchedThisFrame.has(key)) return;
        this.touchedThisFrame.add(key);
        this.cacheOrder.delete(key);
        this.cacheOrder.add(key);
    }

    private evictIfNeeded(): void {
        while (this.cache.size > this.maxCacheTiles && this.cacheOrder.size > 0) {
            const oldest = this.cacheOrder.values().next().value!;
            this.cacheOrder.delete(oldest);
            this.cache.delete(oldest);
        }
    }

    hasTile(zoom: number, x: number, y: number): boolean {
        return this.cache.has(tileCacheKey(zoom, x, y));
    }

    /**
     * 该点所在瓦片是否**还没到**（true = 还在等；false = 已缓存含已知坏瓦片，或处于失败冷却期）。
     * isWaterSync 返回 null 有两种情况：瓦片未到（会变）与坏瓦片/拉取失败（冷却期内不会变）——
     * 植被层的格缓存只需在前一种情况下放弃缓存。
     */
    isPendingSync(lat: number, lng: number, zoom = DEM_ZOOM): boolean {
        const { tileX, tileY } = latLngToTilePixel(lat, lng, zoom);
        const key = tileCacheKey(zoom, tileX, tileY);
        if (this.cache.has(key)) return false;
        if (this.pending.has(key)) return true;
        const failedTs = this.failedAt.get(key);
        return failedTs === undefined || Date.now() - failedTs >= TILE_RETRY_COOLDOWN_MS;
    }

    /**
     * 同步查询「该点是不是水」。
     * 瓦片未缓存时返回 null（调用方据此回退到海拔判据）并触发后台拉取。
     */
    isWaterSync(lat: number, lng: number, zoom = DEM_ZOOM): boolean | null {
        return this.sampleWaterSync(lat, lng, zoom) ?? null;
    }

    /** 批量采样逐点查一次。undefined 表示待加载，null 表示坏瓦片或失败冷却。 */
    sampleWaterSync(lat: number, lng: number, zoom = DEM_ZOOM): boolean | null | undefined {
        const { tileX, tileY, pixelX, pixelY } = latLngToTilePixel(lat, lng, zoom);
        // 与现代影像不同的古湖：不用等瓦片
        const k = 2 ** (9 - zoom);
        const ancient = ancientWaterAt((tileX * TERRARIUM_TILE_SIZE + pixelX) * k, (tileY * TERRARIUM_TILE_SIZE + pixelY) * k);
        if (ancient !== null) return ancient;
        const key = tileCacheKey(zoom, tileX, tileY);
        const mask = this.cache.get(key);
        if (mask !== undefined) {
            this.touchCache(key);
            return mask === null ? null : mask[pixelY * TERRARIUM_TILE_SIZE + pixelX] === 1;
        }
        if (this.pending.has(key)) return undefined;
        const failedTs = this.failedAt.get(key);
        if (failedTs !== undefined && Date.now() - failedTs < TILE_RETRY_COOLDOWN_MS) return null;
        void this.ensureTile(zoom, tileX, tileY);
        return this.pending.has(key) ? undefined : null;
    }

    /**
     * 整块掩膜（批量采样用）：调用方自己按像素索引取值，避免逐点走 isWaterSync
     * ——那条路每次都要 touchCache 做 O(缓存条数) 的线性扫描。
     *
     * 返回 undefined = 瓦片未缓存；{ mask: null } = 已知的坏瓦片（纯灰块，判定不可用）。
     */
    getTileMaskSync(zoom: number, x: number, y: number): { mask: Uint8Array | null } | undefined {
        const key = tileCacheKey(zoom, x, y);
        if (!this.cache.has(key)) return undefined;
        this.touchCache(key);
        return { mask: this.cache.get(key) ?? null };
    }

    scheduleFetch(lat: number, lng: number, zoom = DEM_ZOOM): void {
        const { tileX, tileY } = latLngToTilePixel(lat, lng, zoom);
        void this.ensureTile(zoom, tileX, tileY);
    }

    async ensureTile(zoom: number, x: number, y: number): Promise<boolean> {
        const key = tileCacheKey(zoom, x, y);
        if (this.cache.has(key)) return true;
        if (this.pending.has(key)) return false;
        // 负缓存：上次失败还在冷却期内 → 直接放弃，不再发请求（见 failedAt 注释）
        const failedTs = this.failedAt.get(key);
        if (failedTs !== undefined && Date.now() - failedTs < TILE_RETRY_COOLDOWN_MS) return false;

        this.pending.add(key);
        try {
            // 注意 ESRI 的路径顺序是 {z}/{y}/{x}，y 在前——与 Terrarium 相反，别写反
            const url = ESRI_SHADED_RELIEF_URL.replace('{z}', String(zoom))
                .replace('{y}', String(y))
                .replace('{x}', String(x));

            let mask: Uint8Array | null | undefined;
            if (tileWorkerAvailable()) {
                // 🔴 [2026-11-09] 下载 + 解码 + 坏瓦片判定 + 建掩膜整段在后台线程（见 TileDecoder.ts 末段），与下方主线程路径同口径
                mask = await decodeTileInWorker(url, TERRARIUM_TILE_SIZE, 'watermask', TILE_TIMEOUT_MS);
            } else {
            const img = await new Promise<HTMLImageElement>((resolve, reject) => {
                const el = new Image();
                el.crossOrigin = 'Anonymous';
                const timer = setTimeout(() => {
                    el.src = '';   // 中断加载，释放连接
                    reject(new Error(`ESRI tile timeout: ${url}`));
                }, TILE_TIMEOUT_MS);
                el.onload = () => { clearTimeout(timer); resolve(el); };
                el.onerror = () => { clearTimeout(timer); reject(new Error(`ESRI tile failed: ${url}`)); };
                el.src = url;
            });

            // ESRI 瓦片原生 256px，与 TERRARIUM_TILE_SIZE 一致；万一尺寸不符 decodeTileRGBA 会缩放到同一网格。
            // [2026-09-05] 画布改共享复用（原来逐瓦片新建）；willReadFrequently 本来就有，保持。
            // 🔴 [2026-09-16] 解码 + 建掩膜整段排进逐帧预算队列（见 TileDecoder.decodeOnFrameBudget）：
            //    整屏预取的 onload 会扎堆在同一帧，每块 2~3ms，十块就是一次可见的整帧冻结。
            //    undefined = 解码失败；null = 坏瓦片（合法结果，要入缓存占位）。
            mask = await decodeOnFrameBudget<Uint8Array | null | undefined>(() => {
                const rgba = decodeTileRGBA(img, TERRARIUM_TILE_SIZE);
                if (!rgba) return undefined;
                // 坏瓦片（整块纯灰）会被误读成「整块都是陆地」，会让海面变成可行军的陆地。
                // 存 null 占位：既标记为不可用，又避免每次查询都重新拉取。
                return isDefectGrayTile(rgba, TERRARIUM_TILE_SIZE, TERRARIUM_TILE_SIZE)
                    ? null
                    : buildWaterMask(rgba, TERRARIUM_TILE_SIZE * TERRARIUM_TILE_SIZE);
            });
            }
            if (mask === undefined) return false;
            this.cache.set(key, mask);
            this.touchCache(key);
            this.evictIfNeeded();
            this.failedAt.delete(key);
            this.notifyTileLoaded();
            return true;
        } catch (err) {
            // 记负缓存 + 只警告一次：这块瓦片在冷却期内不再重试，避免每帧重发（见 failedAt 注释）
            this.failedAt.set(key, Date.now());
            if (this.failedAt.size > TILE_FAIL_CACHE_MAX) this.failedAt.clear();
            if (!this.warnedKeys.has(key)) {
                this.warnedKeys.add(key);
                if (this.warnedKeys.size > TILE_FAIL_CACHE_MAX) this.warnedKeys.clear();
                console.warn('[WaterMaskSampler]', err);
            }
            return false;
        } finally {
            this.pending.delete(key);
        }
    }

    /** 预取视口内瓦片（不阻塞） */
    prefetchBounds(
        north: number,
        south: number,
        west: number,
        east: number,
        zoom = DEM_ZOOM,
        padding = 1
    ): void {
        const nw = latLngToTile(north, west, zoom);
        const se = latLngToTile(south, east, zoom);
        const xMin = Math.min(nw.x, se.x) - padding;
        const xMax = Math.max(nw.x, se.x) + padding;
        const yMin = Math.min(nw.y, se.y) - padding;
        const yMax = Math.max(nw.y, se.y) + padding;
        const maxTile = Math.pow(2, zoom);

        for (let ty = yMin; ty <= yMax; ty++) {
            for (let tx = xMin; tx <= xMax; tx++) {
                if (tx < 0 || ty < 0 || tx >= maxTile || ty >= maxTile) continue;
                void this.ensureTile(zoom, tx, ty);
            }
        }
    }
}
