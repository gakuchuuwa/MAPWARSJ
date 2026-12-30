import L from 'leaflet';
import { gameLog } from '../utils/GameLogger';
import { displaySeasonBlend } from './seasonBlend';
import { openCanalBits } from '../world/environment/riverCatalog';
import { ancientEpoch, NO_ANCIENT_LAKES, setCurrentAncientLakes } from './ancientLakes';
import { getGameMode } from '../data/generalOnStage';
import type { RiverLinesMessage } from './paintedRivers';
import type { PaintedWaterMessage } from '../workers/RiverWorker';

/**
 * RiverOverlayLayer - 基于 Canvas 的河流滤镜图层
 * 同时加载 ESRI 和本地 Google Terrain 瓦片，提取蓝色水域并叠加
 * 
 * [OPTIMIZED] 使用 Web Worker 进行像素处理，避免阻塞主线程。
 */

// Worker Interface
interface RiverWorkerResponse {
    id: number;
    data: Uint8ClampedArray;
    waves?: Float32Array | null;
    ripples?: Float32Array | null;
    winter?: Uint8ClampedArray | null;
    cacheKey?: string;
}

interface WaterTileCacheEntry {
    imgData: ImageData;
    /** 封冻版；本块冬天不结冰时为 null */
    winter: ImageData | null;
    waves: Float32Array | null;
    ripples: Float32Array | null;
    /** 换季淡入淡出用的两张位图（平常版、封冻版）：换季时才做，走完就还 */
    fade?: [ImageBitmap, ImageBitmap] | 'making';
}

interface IceTile { el: HTMLCanvasElement; coords: L.Coords; entry: WaterTileCacheEntry }

export interface RiverOverlayOptions extends L.GridLayerOptions {
    /** 写实江河湖海（src/map/PaintedWater.ts）：河流中心线也由本层画 */
    painted?: boolean;
}

const WATER_TILE_CACHE_MAX = 240;
/** 换季重画每帧最多占多少毫秒，画不完下一帧接着画 */
const ICE_FRAME_MS = 3;

export class RiverOverlayLayer extends L.GridLayer {
    private esriUrl: string;

    private worker: Worker;
    private msgIdCounter: number = 0;
    private pendingTiles: Map<number, { ctx: CanvasRenderingContext2D, tile: HTMLElement, coords: L.Coords, done: L.DoneCallback, completed: boolean, cacheKey: string }> = new Map();
    /** LRU 缓存已算好的水面瓦片像素与浪花点，平移/缩放回看瞬时上屏 */
    private tileCache: Map<string, WaterTileCacheEntry> = new Map();
    /** 瓦片 putImageData 逐帧预算队列：跟拍跨越瓦片边界时 6~12 块瓦片同时到达，分摊到每帧 ≤2.5ms 避免单帧卡顿 */
    private commitQueue: Array<() => void> = [];
    private commitRaf = 0;

    private enqueueTileCommit(fn: () => void): void {
        this.commitQueue.push(fn);
        if (!this.commitRaf) {
            this.commitRaf = requestAnimationFrame(() => this.drainCommitQueue());
        }
    }

    private drainCommitQueue(): void {
        this.commitRaf = 0;
        const deadline = performance.now() + 2.5;
        while (this.commitQueue.length > 0) {
            this.commitQueue.shift()!();
            if (performance.now() >= deadline) break;
        }
        if (this.commitQueue.length > 0) {
            this.commitRaf = requestAnimationFrame(() => this.drainCommitQueue());
        }
    }

    /** 写实水面开关 */
    private painted: boolean;
    private canalBits = openCanalBits(0);
    private lakeEpoch = ancientEpoch(0);
    /** 南北半球各自的封冻程度 0~1（北半球日历冬、南半球日历夏） */
    private iceNorth = 0;
    private iceSouth = 0;
    private paintedTimer: number | null = null;
    private iceRaf = 0;
    /** 本轮还没重画的瓦片；一轮画完才开下一轮，免得每帧都只轮到前几块 */
    private iceQueue: IceTile[] = [];

    constructor(options?: RiverOverlayOptions) {
        super({
            tileSize: 256,
            // 🔴 [2026-09-18] 与底图同口径：跟拍平移时 50ms 补一次瓦片，别让边缘留空（默认 200ms）
            updateInterval: 50,
            pane: 'riverPane',
            zIndex: 340, // 位于领土/道路(350)之下
            // DE texture supplies water detail; hide discontinuous DEM colors below.
            opacity: 1.0,
            ...options
        });

        // Initialize Worker
        this.worker = new Worker(new URL('../workers/RiverWorker.ts', import.meta.url), { type: 'module' });

        this.worker.onmessage = this.handleWorkerMessage.bind(this);
        this.painted = options?.painted === true;
        if (this.painted) this.sendPaintedState();
        this.syncIce();
        this.on('add', this.startPaintedWatch);
        this.on('remove', this.stopPaintedWatch);
        this.on('tileunload', (event: L.TileEvent) => {
            for (const [id, task] of this.pendingTiles) {
                if (task.tile !== event.tile) continue;
                this.pendingTiles.delete(id);
                this.worker.postMessage({ removeId: id });
            }
        });
        gameLog('startup', '💧 [RiverOverlayLayer] Web Worker Initialized.');

        // ESRI World Shaded Relief URL (256px tiles)——buildTileUrl 只用这一个源
        this.esriUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Shaded_Relief/MapServer/tile/{z}/{y}/{x}';
    }

    /** 河流中心线（只读）；null = 加载失败，Worker 不再等待 */
    public setRiverLines(lines: RiverLinesMessage['lines']): void {
        const msg: RiverLinesMessage = { type: 'riverLines', lines };
        this.worker.postMessage(msg);
    }

    public setPainted(on: boolean): void {
        if (this.painted === on) return;
        this.painted = on;
        this.rebuildPainted();
    }

    private sendPaintedState(): void {
        const msg: PaintedWaterMessage = { type: 'paintedWater', on: this.painted, canalBits: this.canalBits, lakeEpoch: this.lakeEpoch };
        this.worker.postMessage(msg);
        setCurrentAncientLakes(this.painted ? this.lakeEpoch : NO_ANCIENT_LAKES);
    }

    /** 画法、通水运河或古湖变了：旧瓦片全部作废重出 */
    private rebuildPainted(): void {
        this.sendPaintedState();
        this.tileCache.clear();
        if ((this as any)._map) this.redraw();
    }

    private startPaintedWatch = (): void => {
        this.paintedTimer ??= window.setInterval(() => {
            if (!this.painted || this.mapHidden()) return;
            const g = (window as any).game;
            const unlimited = getGameMode() === 'melee' || g?.cityManager?.getIsEditorMode?.() === true;
            const year = unlimited ? null : g?.timeSystem?.getYear?.();
            if (year === null || typeof year === 'number') {
                const bits = openCanalBits(year), lakes = ancientEpoch(year);
                if (bits !== this.canalBits || lakes !== this.lakeEpoch) { this.canalBits = bits; this.lakeEpoch = lakes; this.rebuildPainted(); }
            }
            // 同一时刻只许有一条逐帧循环：已经在跑就不再开
            if ((this.syncIce() || this.iceMoving() || this.iceQueue.length) && !this.iceRaf) this.iceRaf = requestAnimationFrame(this.stepIce);
        }, 180);
    };

    private stopPaintedWatch = (): void => {
        if (this.paintedTimer !== null) { window.clearInterval(this.paintedTimer); this.paintedTimer = null; }
        if (this.iceRaf) { cancelAnimationFrame(this.iceRaf); this.iceRaf = 0; }
        this.iceQueue = [];
    };

    /** 战术画面盖住了战略地图 */
    private mapHidden(): boolean { return (this as any)._map?.getContainer()?.style?.visibility === 'hidden'; }

    /** 正在换季（封冻程度在 0 与 1 之间） */
    private iceMoving(): boolean { return this.iceNorth % 1 > 0 || this.iceSouth % 1 > 0; }

    private iceAt(coords: { y: number; z: number }): number {
        return (coords.y + 0.5) / 2 ** coords.z < 0.5 ? this.iceNorth : this.iceSouth;
    }

    /** 按当前季节更新封冻程度，有变化返回 true */
    private syncIce(): boolean {
        const { season, next, blend } = displaySeasonBlend();
        const weight = (cold: number): number => (season === cold ? 1 - blend : 0) + (next === cold ? blend : 0);
        const n = weight(3), s = weight(1);
        // 走到头的 0 和 1 必须原样记下：差一点点没记，就永远算「还在换季」，逐帧重画停不下来
        const same = (now: number, was: number): boolean => now === was || (now % 1 > 0 && Math.abs(now - was) < 0.004);
        if (same(n, this.iceNorth) && same(s, this.iceSouth)) return false;
        this.iceNorth = n; this.iceSouth = s;
        return true;
    }

    /** 屏上会结冰、而且画的不是当前封冻程度的瓦片 */
    private staleIceTiles(): IceTile[] {
        const tiles = (this as any)._tiles as Record<string, { el?: HTMLCanvasElement; coords: L.Coords }> | undefined;
        const out: IceTile[] = [];
        for (const key in tiles) {
            const { el, coords } = tiles[key], entry = (el as any)?._waterEntry as WaterTileCacheEntry | undefined;
            if (el?.isConnected && entry?.winter && (el as any)._iceAt !== this.iceAt(coords)) out.push({ el, coords, entry });
        }
        return out;
    }

    /** 换季逐帧淡入淡出：每帧限时；换季走完、都画到位就停；地图被战术画面盖住也停，回来由定时器接着画 */
    private stepIce = (): void => {
        this.iceRaf = 0;
        if (this.mapHidden()) return;
        this.syncIce();
        if (!this.iceQueue.length) this.iceQueue = this.staleIceTiles();
        const deadline = performance.now() + ICE_FRAME_MS;
        while (this.iceQueue.length) {
            const { el, coords, entry } = this.iceQueue.pop()!;
            const ctx = el.isConnected && (el as any)._waterEntry === entry ? el.getContext('2d') : null;
            if (ctx) this.paintEntry(ctx, el, entry, coords);
            if (performance.now() >= deadline) break;
        }
        if (!this.iceQueue.length && !this.iceMoving()) this.iceQueue = this.staleIceTiles();
        if (this.iceQueue.length || this.iceMoving()) this.iceRaf = requestAnimationFrame(this.stepIce);
        else for (const entry of this.tileCache.values()) this.releaseFade(entry);
    };

    /** 备好淡入淡出的两张位图；做好之前瓦片先按离得近的一版画 */
    private makeFade(entry: WaterTileCacheEntry): void {
        entry.fade = 'making';
        void Promise.all([createImageBitmap(entry.imgData), createImageBitmap(entry.winter!)]).then(pair => {
            if (this.iceMoving() && entry.fade === 'making') { entry.fade = pair; return; }
            for (const bmp of pair) bmp.close();
            if (entry.fade === 'making') entry.fade = undefined;
        }, () => { entry.fade = undefined; });
    }

    private releaseFade(entry: WaterTileCacheEntry): void {
        if (Array.isArray(entry.fade)) for (const bmp of entry.fade) bmp.close();
        entry.fade = undefined;
    }

    private paintEntry(ctx: CanvasRenderingContext2D, tile: HTMLElement, entry: WaterTileCacheEntry, coords: { y: number; z: number }): void {
        const ice = entry.winter ? this.iceAt(coords) : 0;
        const mixing = ice > 0.002 && ice < 0.998;
        if (mixing && !entry.fade) this.makeFade(entry);
        const fade = mixing && Array.isArray(entry.fade) ? entry.fade : null;
        (tile as any)._waterEntry = entry;
        // 位图还没做好的记成没画到位，下一轮再画
        (tile as any)._iceAt = mixing && !fade ? NaN : ice;
        // 封冻的岸边不再推碎浪
        (tile as any)._coastalWaves = ice > 0.5 ? null : entry.waves;
        (tile as any)._seaRipples = entry.ripples;
        if (!fade) { ctx.putImageData(ice > 0.5 ? entry.winter! : entry.imgData, 0, 0); return; }
        ctx.clearRect(0, 0, 256, 256);
        ctx.drawImage(fade[0], 0, 0);
        ctx.globalAlpha = ice;
        ctx.drawImage(fade[1], 0, 0);
        ctx.globalAlpha = 1;
    }

    private cachePut(key: string, entry: WaterTileCacheEntry): void {
        this.tileCache.delete(key);
        this.tileCache.set(key, entry);
        while (this.tileCache.size > WATER_TILE_CACHE_MAX) {
            const oldest = this.tileCache.keys().next().value as string | undefined;
            if (oldest === undefined) break;
            const gone = this.tileCache.get(oldest);
            if (gone) this.releaseFade(gone);
            this.tileCache.delete(oldest);
        }
    }

    private handleWorkerMessage(e: MessageEvent<RiverWorkerResponse>) {
        const { id, data, waves, ripples, winter, cacheKey: respCacheKey } = e.data;
        const task = this.pendingTiles.get(id);
        // 瓦片已滑出视口卸载、但邻块补齐后重绘出了完整边缘：只刷新缓存，防止回看时复现硬边
        const key = task?.cacheKey ?? (respCacheKey && this.tileCache.has(respCacheKey) ? respCacheKey : null);
        if (!key) return;
        const entry: WaterTileCacheEntry = {
            imgData: new ImageData(data as any, 256, 256),
            winter: winter ? new ImageData(winter as any, 256, 256) : null,
            waves: waves && waves.length > 0 ? waves : null,
            ripples: ripples && ripples.length > 0 ? ripples : null,
        };
        this.cachePut(key, entry);
        if (!task) return;
        const { ctx, tile, coords, done } = task;
        this.enqueueTileCommit(() => {
            if (!this.pendingTiles.has(id)) return;
            this.paintEntry(ctx, tile, entry, coords);
            if (!task.completed) {
                task.completed = true;
                done(undefined, tile);
            }
        });
    }

    /** 获取当前加载到 DOM 中、带海岸浪潮或开阔水面细纹的瓦片。 */
    public getActiveWaveTiles(): Array<{
        tile: HTMLElement;
        waves: Float32Array | null;
        ripples: Float32Array | null;
        coords: L.Coords;
    }> {
        const res: Array<{
            tile: HTMLElement;
            waves: Float32Array | null;
            ripples: Float32Array | null;
            coords: L.Coords;
        }> = [];
        const tiles = (this as any)._tiles;
        if (!tiles) return res;
        for (const key in tiles) {
            const el = tiles[key]?.el as any;
            const waves = el?._coastalWaves as Float32Array | null | undefined;
            const ripples = el?._seaRipples as Float32Array | null | undefined;
            if (el && ((waves && waves.length > 0) || (ripples && ripples.length > 0))) {
                res.push({ tile: el, waves: waves ?? null, ripples: ripples ?? null, coords: tiles[key].coords });
            }
        }
        return res;
    }

    // [OPTIMIZATION] Shared Canvas for image data extraction
    private static sharedCanvas: HTMLCanvasElement | null = null;
    private static sharedCtx: CanvasRenderingContext2D | null = null;

    /**
     * ESRI 缓存缺陷瓦片的纯色灰。
     * 实测 2026-07-19：World_Shaded_Relief 在**仅 zoom 10** 的 z6 瓦片 (57,23) 范围
     * （北海道及其东侧海面，z10 的 x=912~927 / y=368~383）整块返回 rgb(51,52,54)，
     * 陆地海面一律如此；同一地点 z9=13431B、z11=7192B 均为完整地形，故非数据缺失，
     * 而是该级瓦片缓存没烤出来。灰色不满足水域判定（需蓝色占优）→ 不涂色 → 露出海底浮雕。
     */
    private static readonly DEFECT_GRAY: readonly [number, number, number] = [51, 52, 54];
    private static readonly DEFECT_TOLERANCE = 6;

    private buildTileUrl(z: number, x: number, y: number): string {
        return this.esriUrl
            .replace('{z}', z.toString())
            .replace('{y}', y.toString())
            .replace('{x}', x.toString());
    }

    private loadImage(url: string): Promise<HTMLImageElement> {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'Anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error(`ESRI tile load failed: ${url}`));
            img.src = url;
        });
    }

    /**
     * 是否整块都是缺陷灰。抽 8×8 网格，任一点不符即否——
     * 正常晕渲图必有纹理，不可能整块同一个精确灰值，故误判概率极低。
     */
    private isDefectGrayTile(img: CanvasImageSource, w: number, h: number): boolean {
        if (!RiverOverlayLayer.sharedCanvas) {
            RiverOverlayLayer.sharedCanvas = document.createElement('canvas');
            RiverOverlayLayer.sharedCanvas.width = w;
            RiverOverlayLayer.sharedCanvas.height = h;
            RiverOverlayLayer.sharedCtx = RiverOverlayLayer.sharedCanvas.getContext('2d', { willReadFrequently: true });
        }
        const g = RiverOverlayLayer.sharedCtx;
        if (!g) return false;
        g.drawImage(img as CanvasImageSource, 0, 0);
        let d: Uint8ClampedArray;
        try {
            d = g.getImageData(0, 0, w, h).data;
        } catch {
            return false; // 跨域污染等读不到像素时，按"正常"处理，不改变原行为
        }
        const [gr, gg, gb] = RiverOverlayLayer.DEFECT_GRAY;
        const tol = RiverOverlayLayer.DEFECT_TOLERANCE;
        for (let sy = 0; sy < 8; sy++) {
            for (let sx = 0; sx < 8; sx++) {
                const px = Math.min(w - 1, Math.floor((sx + 0.5) * w / 8));
                const py = Math.min(h - 1, Math.floor((sy + 0.5) * h / 8));
                const i = (py * w + px) * 4;
                if (Math.abs(d[i] - gr) > tol ||
                    Math.abs(d[i + 1] - gg) > tol ||
                    Math.abs(d[i + 2] - gb) > tol) {
                    return false;
                }
            }
        }
        return true;
    }

    /**
     * 缺陷瓦片替补：取上一级父瓦片的对应象限放大到整块。
     * 父级完好（实测 z9/z11 均正常），因此拿到的是真实地形内容而非猜色填充；
     * 一块父瓦片被 4 块子瓦片共用，浏览器 HTTP 缓存下额外请求很少。
     */
    private async buildParentSubstitute(
        coords: L.Coords,
        w: number,
        h: number,
    ): Promise<HTMLCanvasElement | null> {
        if (coords.z < 1) return null;
        const parent = await this.loadImage(
            this.buildTileUrl(coords.z - 1, coords.x >> 1, coords.y >> 1),
        );
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const g = c.getContext('2d');
        if (!g) return null;
        g.imageSmoothingEnabled = true;
        // 本瓦片位于父瓦片的哪个象限
        const sx = (coords.x & 1) * (w / 2);
        const sy = (coords.y & 1) * (h / 2);
        g.drawImage(parent, sx, sy, w / 2, h / 2, 0, 0, w, h);
        return c;
    }

    /**
     * 创建瓦片
     */
    protected createTile(coords: L.Coords, done: L.DoneCallback): HTMLElement {
        const tile = L.DomUtil.create('canvas', 'leaflet-tile') as HTMLCanvasElement;
        const size = this.getTileSize();
        tile.width = size.x;
        tile.height = size.y;
        tile.style.pointerEvents = 'none';

        const ctx = tile.getContext('2d');
        if (!ctx) {
            done(undefined, tile);
            return tile;
        }

        const cacheKey = `${coords.z}/${coords.x}/${coords.y}`;
        const cached = this.tileCache.get(cacheKey);
        if (cached) {
            this.tileCache.delete(cacheKey);
            this.tileCache.set(cacheKey, cached);
            const reqId = this.msgIdCounter++;
            this.pendingTiles.set(reqId, { ctx, tile, coords, done, completed: true, cacheKey });
            this.worker.postMessage({ rebindId: reqId, x: coords.x, y: coords.y, z: coords.z });
            this.enqueueTileCommit(() => {
                if (!this.pendingTiles.has(reqId)) return;
                this.paintEntry(ctx, tile, cached, coords);
                done(undefined, tile);
            });
            return tile;
        }

        // 构造 ESRI 瓦片 URL
        const esriTileUrl = this.esriUrl
            .replace('{z}', coords.z.toString())
            .replace('{y}', coords.y.toString())
            .replace('{x}', coords.x.toString());

        // 加载图片
        const esriImg = new Image();
        let unloaded = false;
        const onUnload = (event: L.TileEvent) => {
            if ((event.tile as HTMLElement) === tile) {
                unloaded = true;
                esriImg.src = '';
                this.off('tileunload', onUnload);
            }
        };
        this.on('tileunload', onUnload);
        esriImg.crossOrigin = 'Anonymous';

        esriImg.onload = async () => {
            try {
                let source: CanvasImageSource = esriImg;

                // 仅在已知 ESRI z10 缺陷区块（北海道及东侧海面 x=912~927, y=368~383）才回读像素检测，避免主线程每块瓦片同步 getImageData
                const mayBeDefect = coords.z === 10 && coords.x >= 912 && coords.x <= 927 && coords.y >= 368 && coords.y <= 383;
                if (mayBeDefect && this.isDefectGrayTile(esriImg, size.x, size.y)) {
                    const substitute = await this.buildParentSubstitute(coords, size.x, size.y)
                        .catch(() => null);
                    if (substitute) source = substitute;
                }

                // [OPTIMIZATION] Use createImageBitmap to avoid main thread canvas read
                const bitmap = await createImageBitmap(source as ImageBitmapSource);
                if (unloaded) { bitmap.close(); return; }
                this.off('tileunload', onUnload);
                const reqId = this.msgIdCounter++;

                // Store callback info
                this.pendingTiles.set(reqId, { ctx, tile, coords, done, completed: false, cacheKey });

                // Send to worker with bitmap transfer
                this.worker.postMessage({
                    id: reqId,
                    width: size.x,
                    height: size.y,
                    x: coords.x, y: coords.y, z: coords.z,
                    bitmap: bitmap // Pass bitmap instead of raw data
                }, [bitmap]); // Transfer ownership

            } catch (err) {
                this.off('tileunload', onUnload);
                console.error('River bitmap creation failed:', err);
                if (!cached) done(undefined, tile);
            }
        };

        let retries = 0;
        esriImg.onerror = () => {
            if (unloaded) return;
            // 写实水面里河也画在本层，掩膜偶尔拉不到不能让这一格的河断掉：退避重试三次
            if (this.painted && retries < 3) {
                window.setTimeout(() => { if (!unloaded) esriImg.src = `${esriTileUrl}?r=${retries}`; }, 1200 * ++retries);
                return;
            }
            this.off('tileunload', onUnload);
            if (!cached) done(undefined, tile);
        };

        esriImg.src = esriTileUrl;

        return tile;
    }

    public addTo(map: L.Map): this {
        // @ts-ignore
        if (!map.getPane(this.options.pane)) {
            // @ts-ignore
            map.createPane(this.options.pane);
            // @ts-ignore
            map.getPane(this.options.pane).style.zIndex = this.options.zIndex;
        }
        return super.addTo(map);
    }

    public onRemove(map: L.Map): this {
        // Optional: terminate worker to save memory if layer is destroyed
        // this.worker.terminate();
        return super.onRemove(map);
    }
}
