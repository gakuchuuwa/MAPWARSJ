import L from 'leaflet';
import type { AtlasCity } from '../ui/WorldAtlas';
import { getStrategicRiverFeatures } from './StrategicRiverProximity';
import { MACRO_FADE_ZOOM, MACRO_VIEW_MAX_ZOOM } from '../config/StrategicView';
import type { CityType } from '../types/core';

const MASK_URL = '/world/land-mask-ne10m.png';
const MASK_W = 4096;
const MASK_H = 2048;
const DEM_Z = 4;
const DEM_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

const PANE_RIVER = 'macroRiverPane';
const PANE_BORDER = 'macroInfluenceBorderPane';
const PANE_OVERLAY = 'macroInfluenceOverlayPane';

const CITY_RANK: Record<CityType, number> = {
    big_city: 3,
    medium_city: 2,
    small_city: 1,
    stockade: 0,
    pass: 0,
};

function cityRank(c: AtlasCity): number {
    return c.type ? (CITY_RANK[c.type] ?? 0) : 0;
}

type Rgb = readonly [number, number, number];

type FactionPalette = {
    fill: Rgb;
    border: Rgb;
    label: string;
    dot: string;
};

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
    const rn = r / 255, gn = g / 255, bn = b / 255;
    const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
    const l = (max + min) / 2;
    if (max === min) return [0, 0, l];
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h = 0;
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): Rgb {
    const hn = ((h % 360) + 360) % 360;
    if (s <= 0) {
        const v = Math.round(clamp(l, 0, 1) * 255);
        return [v, v, v];
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const f = (t: number) => {
        const tn = ((t % 1) + 1) % 1;
        if (tn < 1 / 6) return p + (q - p) * 6 * tn;
        if (tn < 1 / 2) return q;
        if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
        return p;
    };
    const hk = hn / 360;
    return [
        Math.round(clamp(f(hk + 1 / 3), 0, 1) * 255),
        Math.round(clamp(f(hk), 0, 1) * 255),
        Math.round(clamp(f(hk - 1 / 3), 0, 1) * 255),
    ];
}

function rgbHex(rgb: Rgb): string {
    return '#' + rgb.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
}

/**
 * 为「边界内侧渐变色带」调校古典矿物色调：
 * 因为腹地全透明不再铺死山川，边界色带可以保留更明快、清澈、高级的古典色相（紫棠/石青/琥珀/朱砂/墨玉），
 * 同时严控刺眼荧光色与过黑死色。
 */
function buildPalette(hex: string): FactionPalette {
    const safe = /^#[\da-f]{6}$/i.test(hex) ? hex : '#8f8574';
    const r = parseInt(safe.slice(1, 3), 16);
    const g = parseInt(safe.slice(3, 5), 16);
    const b = parseInt(safe.slice(5, 7), 16);
    const [h, s, l] = rgbToHsl(r, g, b);
    const chroma = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;

    // 尚黑（秦、北魏等）：温润玄墨青灰，边框深墨，避免死黑
    if (s < 0.14 && l < 0.28) {
        const fill = hslToRgb(210, 0.14, 0.26);
        const border = hslToRgb(210, 0.16, 0.14);
        return { fill, border, label: '#f6edd8', dot: '#3a3834' };
    }
    // 尚白（宋等浅色）：清润素月银蓝，避免发脏
    if (chroma < 0.12 && l > 0.72) {
        const fill = hslToRgb(204, 0.34, 0.80);
        const border = hslToRgb(208, 0.28, 0.28);
        return { fill, border, label: '#f7f1e0', dot: '#dce6ee' };
    }
    // 彩色政权：高辨识度古典矿物色（略提亮提纯，避免泥汤感）
    const sFill = clamp(0.56 + 0.22 * Math.min(1, s / 0.8), 0.50, 0.78);
    const lFill = clamp(0.48 + (l - 0.35) * 0.28, 0.44, 0.64);
    const fill = hslToRgb(h, sFill, lFill);
    const border = hslToRgb(h, clamp(sFill * 0.72, 0.30, 0.62), clamp(lFill * 0.36, 0.14, 0.24));
    const dot = rgbHex(hslToRgb(h, clamp(sFill + 0.04, 0.45, 0.78), clamp(lFill, 0.42, 0.58)));
    return { fill, border, label: '#faf2de', dot };
}

function hash2(ix: number, iy: number): number {
    let n = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483647.5 - 1;
}

function geoNoise(x: number, y: number): number {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const n00 = hash2(xi, yi);
    const n10 = hash2(xi + 1, yi);
    const n01 = hash2(xi, yi + 1);
    const n11 = hash2(xi + 1, yi + 1);
    const nx0 = n00 + (n10 - n00) * u;
    const nx1 = n01 + (n11 - n01) * u;
    return nx0 + (nx1 - nx0) * v;
}

/** 极简小顶堆，供山河地形阻力扩散（Dijkstra）使用 */
class MinHeap {
    private keys: number[] = [];
    private vals: number[] = [];
    get size(): number { return this.keys.length; }
    push(val: number, key: number): void {
        const ks = this.keys, vs = this.vals;
        let i = ks.length;
        ks.push(key); vs.push(val);
        while (i > 0) {
            const p = (i - 1) >> 1;
            if (ks[p] <= key) break;
            ks[i] = ks[p]; vs[i] = vs[p];
            i = p;
        }
        ks[i] = key; vs[i] = val;
    }
    pop(): [number, number] {
        const ks = this.keys, vs = this.vals;
        const topK = ks[0], topV = vs[0];
        const lastK = ks.pop()!, lastV = vs.pop()!;
        const n = ks.length;
        if (n > 0) {
            let i = 0;
            while (true) {
                const l = (i << 1) + 1;
                if (l >= n) break;
                const r = l + 1;
                const c = (r < n && ks[r] < ks[l]) ? r : l;
                if (ks[c] >= lastK) break;
                ks[i] = ks[c]; vs[i] = vs[c];
                i = c;
            }
            ks[i] = lastK; vs[i] = lastV;
        }
        return [topV, topK];
    }
}

/** 两遍 Chamfer 距离变换：计算每个像素到种子集合（target=1）的近似欧氏距离（格单位） */
function chamferDistance(seed: Uint8Array, w: number, h: number, maxDist: number): Float32Array {
    const INF = maxDist + 2;
    const d = new Float32Array(w * h);
    for (let i = 0; i < d.length; i++) d[i] = seed[i] ? 0 : INF;
    for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
            const i = row + x;
            let v = d[i];
            if (v === 0) continue;
            if (x > 0) v = Math.min(v, d[i - 1] + 1);
            if (y > 0) {
                v = Math.min(v, d[i - w] + 1);
                if (x > 0) v = Math.min(v, d[i - w - 1] + 1.414);
                if (x + 1 < w) v = Math.min(v, d[i - w + 1] + 1.414);
            }
            d[i] = v;
        }
    }
    for (let y = h - 1; y >= 0; y--) {
        const row = y * w;
        for (let x = w - 1; x >= 0; x--) {
            const i = row + x;
            let v = d[i];
            if (v === 0) continue;
            if (x + 1 < w) v = Math.min(v, d[i + 1] + 1);
            if (y + 1 < h) {
                v = Math.min(v, d[i + w] + 1);
                if (x + 1 < w) v = Math.min(v, d[i + w + 1] + 1.414);
                if (x > 0) v = Math.min(v, d[i + w - 1] + 1.414);
            }
            d[i] = v;
        }
    }
    return d;
}

/**
 * 战略主图宏观势力层（Zoom 5–8）——「内侧渐变色带 + 腹地全透山河 + 山川河道自动吸附边界」
 *
 * 相比旧版满屏涂色（容易盖死山脉平原、且 Voronoi 多边形边界生硬）：
 *   1. 使用真实海陆掩膜 + 矢量主干河道（ne_10m_rivers）+ 粗级高程坡度（Terrarium z5）
 *      共同构建地形阻力场，跑快速 Dijkstra 势场扩散，让疆界天然贴着大河与山脊分水岭走；
 *   2. 接壤边界画深墨细实线 + 两侧向内渐变色带（22–32px），腹地完全透明还原写实山河；
 *   3. 外围接壤无主荒野处不封黑线，仅留柔和渐隐色带；
 *   4. 同屏绘制清亮主干江河（与阻力河道严格同源），形成纪录片级历史地图观感。
 */
export class MacroInfluenceLayer {
    private readonly map: L.Map;
    private readonly riverCanvas: HTMLCanvasElement;
    private readonly borderCanvas: HTMLCanvasElement;
    private readonly overlayCanvas: HTMLCanvasElement;
    private readonly riverPane: HTMLElement;
    private readonly borderPane: HTMLElement;
    private readonly overlayPane: HTMLElement;

    private land: Uint8Array | null = null;
    private maskPromise: Promise<ImageBitmap> | null = null;
    private demTiles = new Map<string, Float32Array | null>();
    private demPending = new Set<string>();
    private demRedrawTimer: number | null = null;

    private readCities: (() => AtlasCity[]) | null = null;
    private citiesCache: AtlasCity[] = [];
    private palettes = new Map<string, FactionPalette>();
    private revision = 0;
    private lastCitySig = '';
    private riversReadyVersion = 0;
    private rafId = 0;
    private dragging = false;
    private initialized = false;

    // 缓存上一帧边界表面，拖动时仅做平移零卡顿
    private cachedBorderCanvas = document.createElement('canvas');
    private cachedRiverCanvas = document.createElement('canvas');
    private cachedSig = '';
    private cachedOriginX = 0;
    private cachedOriginY = 0;
    private cachedZoom = -1;
    private cachedLabels: Array<{
        fid: string; name: string; x: number; y: number;
        clearancePx: number; areaPx: number; palette: FactionPalette;
    }> = [];

    constructor(map: L.Map) {
        this.map = map;

        this.riverPane = this.ensurePane(PANE_RIVER, '348');
        this.borderPane = this.ensurePane(PANE_BORDER, '356');
        this.overlayPane = this.ensurePane(PANE_OVERLAY, '646');

        this.riverCanvas = this.createCanvas(this.riverPane);
        this.borderCanvas = this.createCanvas(this.borderPane);
        this.overlayCanvas = this.createCanvas(this.overlayPane);

        this.map.on('moveend zoomend resize', this.scheduleDraw);
        this.map.on('zoom', this.syncOpacity);
        this.map.on('dragstart', this.onDragStart);
        this.map.on('drag', this.onDrag);
        this.map.on('dragend', this.onDragEnd);
        window.addEventListener('strategic-rivers-ready', this.onRiversReady);

        this.syncOpacity();
    }

    private ensurePane(name: string, zIndex: string): HTMLElement {
        let pane = this.map.getPane(name);
        if (!pane) pane = this.map.createPane(name);
        pane.style.zIndex = zIndex;
        pane.style.pointerEvents = 'none';
        return pane;
    }

    private createCanvas(parent: HTMLElement): HTMLCanvasElement {
        const cv = document.createElement('canvas');
        cv.style.position = 'absolute';
        cv.style.left = '0';
        cv.style.top = '0';
        cv.style.pointerEvents = 'none';
        parent.appendChild(cv);
        return cv;
    }

    private onRiversReady = (): void => {
        this.riversReadyVersion++;
        this.cachedSig = '';
        this.scheduleDraw();
    };

    public setCityReader(reader: () => AtlasCity[]): void {
        this.readCities = reader;
        this.initialized = true;
        this.ensureLandMask();
        this.refresh(true);
    }

    public refresh(force = false): void {
        const z = this.map.getZoom();
        if (z > MACRO_FADE_ZOOM + 0.5) {
            this.syncOpacity();
            return;
        }
        if (force) this.cachedSig = '';
        this.scheduleDraw();
    }

    private onDragStart = (): void => { this.dragging = true; };
    private onDrag = (): void => {
        if (this.dragging && this.map.getZoom() <= MACRO_FADE_ZOOM + 0.5) this.scheduleDraw();
    };
    private onDragEnd = (): void => {
        this.dragging = false;
        this.scheduleDraw();
    };

    private syncOpacity = (): void => {
        const z = this.map.getZoom();
        let borderOp = 0;
        let riverOp = 0;
        let overlayOp = 0;
        if (z <= MACRO_VIEW_MAX_ZOOM) {
            borderOp = 1.0;
            riverOp = 0.92;
            overlayOp = 1.0;
        } else if (z < MACRO_FADE_ZOOM + 1) {
            // 7 → 8 → 9：边界色带柔和淡出，zoom 8 仅余 ~0.35 淡彩作为过渡指引，zoom 9 完全退场
            const t = clamp((z - MACRO_VIEW_MAX_ZOOM) / 2, 0, 1);
            const smooth = 1 - t * t * (3 - 2 * t);
            borderOp = smooth * 0.72;
            riverOp = smooth * 0.55;
            overlayOp = smooth * 0.50;
        }
        const visible = borderOp > 0.01 || overlayOp > 0.01;
        const disp = visible ? '' : 'none';
        this.riverPane.style.display = disp;
        this.borderPane.style.display = disp;
        this.overlayPane.style.display = disp;
        if (!visible) return;
        this.riverPane.style.opacity = riverOp.toFixed(3);
        this.borderPane.style.opacity = borderOp.toFixed(3);
        this.overlayPane.style.opacity = overlayOp.toFixed(3);
    };

    private scheduleDraw = (): void => {
        if (this.rafId) return;
        this.rafId = requestAnimationFrame(() => {
            this.rafId = 0;
            this.drawNow();
        });
    };

    private ensureLandMask(): void {
        if (this.land || this.maskPromise) return;
        this.maskPromise = fetch(MASK_URL)
            .then(r => {
                if (!r.ok) throw new Error(`land mask HTTP ${r.status}`);
                return r.blob();
            })
            .then(blob => createImageBitmap(blob, { resizeWidth: MASK_W, resizeHeight: MASK_H }))
            .then(bitmap => {
                const cv = document.createElement('canvas');
                cv.width = MASK_W; cv.height = MASK_H;
                const ctx = cv.getContext('2d')!;
                ctx.drawImage(bitmap, 0, 0, MASK_W, MASK_H);
                bitmap.close?.();
                const rgba = ctx.getImageData(0, 0, MASK_W, MASK_H).data;
                const land = new Uint8Array(MASK_W * MASK_H);
                for (let i = 0; i < land.length; i++) land[i] = rgba[i * 4];
                this.land = land;
                this.cachedSig = '';
                this.scheduleDraw();
                return null as any;
            })
            .catch(() => {
                this.maskPromise = null;
                window.setTimeout(() => this.ensureLandMask(), 1500);
                return null as any;
            });
    }

    /** 拉取视口覆盖的粗级（z5）高程瓦片，仅 1–4 块，用于山脊分水岭自动吸附 */
    private ensureDemForBounds(bounds: L.LatLngBounds): void {
        const n = 2 ** DEM_Z;
        const latToY = (lat: number) => {
            const rad = clamp(lat, -85, 85) * Math.PI / 180;
            return Math.floor((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2 * n);
        };
        const x0 = Math.floor((bounds.getWest() + 180) / 360 * n);
        const x1 = Math.floor((bounds.getEast() + 180) / 360 * n);
        const y0 = Math.max(0, latToY(bounds.getNorth()));
        const y1 = Math.min(n - 1, latToY(bounds.getSouth()));
        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
                const nx = ((x % n) + n) % n;
                const key = `${nx}/${y}`;
                if (this.demTiles.has(key) || this.demPending.has(key)) continue;
                this.demPending.add(key);
                const url = DEM_URL.replace('{z}', String(DEM_Z)).replace('{x}', String(nx)).replace('{y}', String(y));
                fetch(url, { mode: 'cors', signal: AbortSignal.timeout(6000) })
                    .then(r => { if (!r.ok) throw new Error(`DEM ${r.status}`); return r.blob(); })
                    .then(b => createImageBitmap(b))
                    .then(bmp => {
                        const cv = document.createElement('canvas');
                        cv.width = 256; cv.height = 256;
                        const c = cv.getContext('2d', { willReadFrequently: true })!;
                        c.drawImage(bmp, 0, 0, 256, 256);
                        bmp.close();
                        const d = c.getImageData(0, 0, 256, 256).data;
                        const dem = new Float32Array(256 * 256);
                        for (let i = 0, p = 0; p < 65536; i += 4, p++) {
                            dem[p] = (d[i] * 256 + d[i + 1] + d[i + 2] * 0.00390625) - 32768;
                        }
                        this.demTiles.set(key, dem);
                        this.demPending.delete(key);
                        if (this.demRedrawTimer !== null) window.clearTimeout(this.demRedrawTimer);
                        this.demRedrawTimer = window.setTimeout(() => {
                            this.demRedrawTimer = null;
                            this.cachedSig = '';
                            this.scheduleDraw();
                        }, 220);
                    })
                    .catch(() => {
                        this.demTiles.set(key, null);
                        this.demPending.delete(key);
                    });
            }
        }
    }

    private sampleElev(lat: number, lng: number): number | null {
        const n = 2 ** DEM_Z;
        const rad = clamp(lat, -85, 85) * Math.PI / 180;
        const fx = (((lng + 180) / 360 * n) % n + n) % n * 256;
        const fy = clamp(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2 * n) * 256, 0, n * 256 - 1);
        const tx = Math.floor(fx / 256) % n;
        const ty = Math.floor(fy / 256);
        const dem = this.demTiles.get(`${tx}/${ty}`);
        if (!dem) return null;
        const px = clamp(Math.floor(fx % 256), 0, 255);
        const py = clamp(Math.floor(fy % 256), 0, 255);
        return dem[py * 256 + px];
    }

    private ensureCities(): void {
        if (!this.readCities) return;
        const list = this.readCities();
        let sig = `${list.length}`;
        const stride = Math.max(1, Math.floor(list.length / 60));
        for (let i = 0; i < list.length; i += stride) {
            const c = list[i];
            sig += `|${c.id}:${c.factionId ?? ''}:${c.color}`;
        }
        if (sig !== this.lastCitySig) {
            this.lastCitySig = sig;
            this.citiesCache = list;
            this.palettes.clear();
            for (const c of list) {
                if (!c.factionId || c.factionId === 'panshu' || this.palettes.has(c.factionId)) continue;
                this.palettes.set(c.factionId, buildPalette(c.color));
            }
            this.revision++;
            this.cachedSig = '';
        }
    }

    private drawNow(): void {
        this.syncOpacity();
        const z = this.map.getZoom();
        if (z > MACRO_FADE_ZOOM + 0.5 || !this.initialized) return;

        this.ensureLandMask();
        this.ensureCities();

        const size = this.map.getSize();
        const w = Math.max(1, Math.round(size.x));
        const h = Math.max(1, Math.round(size.y));
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        const tw = Math.round(w * ratio);
        const th = Math.round(h * ratio);

        const topLeft = this.map.containerPointToLayerPoint([0, 0]);
        for (const cv of [this.riverCanvas, this.borderCanvas, this.overlayCanvas]) {
            L.DomUtil.setPosition(cv, topLeft);
            if (cv.width !== tw || cv.height !== th) {
                cv.width = tw; cv.height = th;
                cv.style.width = `${w}px`; cv.style.height = `${h}px`;
            }
        }

        const rCtx = this.riverCanvas.getContext('2d')!;
        const bCtx = this.borderCanvas.getContext('2d')!;
        const oCtx = this.overlayCanvas.getContext('2d')!;
        rCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
        bCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
        oCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
        rCtx.clearRect(0, 0, w, h);
        bCtx.clearRect(0, 0, w, h);
        oCtx.clearRect(0, 0, w, h);

        if (this.citiesCache.length === 0) return;

        const bounds = this.map.getBounds().pad(0.25);
        this.ensureDemForBounds(bounds);

        const world = this.map.options.crs!.scale(z);
        const project = (p: { lat: number; lng: number }) => {
            const v = this.map.latLngToContainerPoint([p.lat, p.lng]);
            v.x += Math.round((w / 2 - v.x) / world) * world;
            return v;
        };
        const origin = project({ lat: 0, lng: 0 });
        const sig = `${this.revision}|${this.riversReadyVersion}|${z.toFixed(2)}|${Math.round(origin.x)}|${Math.round(origin.y)}|${w}x${h}`;

        // 拖动期间仅平移缓存画布，松手后精确重算
        if (this.dragging && this.cachedSig && Math.abs(z - this.cachedZoom) < 0.01) {
            const dx = origin.x - this.cachedOriginX;
            const dy = origin.y - this.cachedOriginY;
            rCtx.drawImage(this.cachedRiverCanvas, dx, dy, w, h);
            bCtx.drawImage(this.cachedBorderCanvas, dx, dy, w, h);
            this.drawOverlayLabels(oCtx, w, h, z, project, dx, dy);
            return;
        }

        if (sig !== this.cachedSig && this.land) {
            this.recomputeSurfaces(w, h, z, world, origin, bounds, project);
            this.cachedSig = sig;
            this.cachedOriginX = origin.x;
            this.cachedOriginY = origin.y;
            this.cachedZoom = z;
        }

        if (this.cachedRiverCanvas.width > 0) rCtx.drawImage(this.cachedRiverCanvas, 0, 0, w, h);
        if (this.cachedBorderCanvas.width > 0) bCtx.drawImage(this.cachedBorderCanvas, 0, 0, w, h);
        this.drawOverlayLabels(oCtx, w, h, z, project, 0, 0);
    }

    private recomputeSurfaces(
        w: number, h: number, z: number, world: number,
        origin: L.Point, bounds: L.LatLngBounds,
        project: (p: { lat: number; lng: number }) => L.Point,
    ): void {
        const land = this.land!;
        const step = z <= 5 ? 4 : z <= 6 ? 3 : 2;
        const gw = Math.ceil(w / step);
        const gh = Math.ceil(h / step);
        const total = gw * gh;

        // 1. 构建主干江河图层 + 同源河道阻力栅格（scalerank ≤ 6，Zoom 5 取 ≤ 4）
        this.cachedRiverCanvas.width = w;
        this.cachedRiverCanvas.height = h;
        const rCtx = this.cachedRiverCanvas.getContext('2d')!;
        rCtx.clearRect(0, 0, w, h);

        const riverMaskCanvas = document.createElement('canvas');
        riverMaskCanvas.width = gw; riverMaskCanvas.height = gh;
        const rmCtx = riverMaskCanvas.getContext('2d', { willReadFrequently: true })!;
        rmCtx.strokeStyle = '#fff';
        rmCtx.lineCap = 'round';
        rmCtx.lineJoin = 'round';

        const rivers = getStrategicRiverFeatures();
        const west = bounds.getWest(), east = bounds.getEast();
        const south = bounds.getSouth(), north = bounds.getNorth();
        const maxSrDraw = z <= 5 ? 4 : z <= 6 ? 6 : 8;
        const maxSrBarrier = z <= 5 ? 4 : 6;

        // 第一遍深蓝微河床轮廓，第二遍清亮湛蓝主水体（参考图 3 的河水/洛水观感）
        for (const pass of [0, 1]) {
            rCtx.save();
            rCtx.lineCap = 'round';
            rCtx.lineJoin = 'round';
            for (const f of rivers) {
                const sr = f.scalerank ?? 6;
                if (sr > maxSrDraw) continue;
                const [minLng, minLat, maxLng, maxLat] = f.bbox;
                if (maxLng < west || minLng > east || maxLat < south || minLat > north) continue;
                const baseW = sr <= 1 ? 3.2 : sr <= 2 ? 2.5 : sr <= 3 ? 2.0 : sr <= 5 ? 1.45 : 1.05;
                const zoomScale = z <= 5 ? 0.85 : z <= 6 ? 1.0 : 1.25;
                const lw = baseW * zoomScale;
                rCtx.lineWidth = pass === 0 ? lw + 1.4 : lw;
                rCtx.strokeStyle = pass === 0 ? 'rgba(18, 48, 88, 0.48)' : 'rgba(54, 134, 214, 0.88)';
                rCtx.beginPath();
                for (const line of f.lines) {
                    for (let i = 0; i < line.length; i++) {
                        const p = project({ lat: line[i][1], lng: line[i][0] });
                        if (i === 0) rCtx.moveTo(p.x, p.y);
                        else rCtx.lineTo(p.x, p.y);
                    }
                }
                rCtx.stroke();

                // 只在第一遍同步光栅化阻力河道
                if (pass === 0 && sr <= maxSrBarrier) {
                    rmCtx.lineWidth = sr <= 2 ? 2.2 : 1.4;
                    rmCtx.beginPath();
                    for (const line of f.lines) {
                        for (let i = 0; i < line.length; i++) {
                            const p = project({ lat: line[i][1], lng: line[i][0] });
                            if (i === 0) rmCtx.moveTo(p.x / step, p.y / step);
                            else rmCtx.lineTo(p.x / step, p.y / step);
                        }
                    }
                    rmCtx.stroke();
                }
            }
            rCtx.restore();
        }
        const rmData = rmCtx.getImageData(0, 0, gw, gh).data;
        const isRiver = new Uint8Array(total);
        for (let i = 0; i < total; i++) if (rmData[i * 4 + 3] > 60) isRiver[i] = 1;

        // 2. 海陆掩膜 + 粗级地形坡度阻力（让山脊如太行/秦岭/大别山自然成为分界线）
        const isLand = new Uint8Array(total);
        const stepCost = new Float32Array(total);
        const col0 = new Int32Array(gw), col1 = new Int32Array(gw), colT = new Float32Array(gw);
        const colLng = new Float32Array(gw);
        for (let i = 0; i < gw; i++) {
            const u = ((i + 0.5) * step - origin.x) / world + 0.5;
            const uf = u - Math.floor(u);
            colLng[i] = (uf - 0.5) * 360;
            const fx = uf * MASK_W - 0.5;
            const x0 = Math.floor(fx);
            colT[i] = fx - x0;
            col0[i] = (x0 + MASK_W) % MASK_W;
            col1[i] = (x0 + 1) % MASK_W;
        }
        const elevGrid = new Float32Array(total);
        let hasElev = false;
        for (let j = 0; j < gh; j++) {
            const yNorm = ((j + 0.5) * step - origin.y) / world;
            if (Math.abs(yNorm) > 0.5) continue;
            const latRad = Math.atan(Math.sinh(-2 * Math.PI * yNorm));
            const lat = latRad * 180 / Math.PI;
            const fy = (0.5 - latRad / Math.PI) * MASK_H - 0.5;
            const y0 = Math.max(0, Math.floor(fy));
            const y1 = Math.min(MASK_H - 1, y0 + 1);
            const ty = clamp(fy - y0, 0, 1);
            const r0 = y0 * MASK_W, r1 = y1 * MASK_W;
            for (let i = 0; i < gw; i++) {
                const k = j * gw + i;
                const tx = colT[i];
                const top = land[r0 + col0[i]] * (1 - tx) + land[r0 + col1[i]] * tx;
                const bot = land[r1 + col0[i]] * (1 - tx) + land[r1 + col1[i]] * tx;
                if (top * (1 - ty) + bot * ty < 128) continue;
                isLand[k] = 1;
                const e = this.sampleElev(lat, colLng[i]);
                if (e !== null) { elevGrid[k] = Math.max(0, e); hasElev = true; }
            }
        }
        for (let j = 0; j < gh; j++) {
            for (let i = 0; i < gw; i++) {
                const k = j * gw + i;
                if (!isLand[k]) { stepCost[k] = 1e6; continue; }
                let ridgePenalty = 0;
                if (hasElev) {
                    const eL = i > 0 ? elevGrid[k - 1] : elevGrid[k];
                    const eR = i + 1 < gw ? elevGrid[k + 1] : elevGrid[k];
                    const eU = j > 0 ? elevGrid[k - gw] : elevGrid[k];
                    const eD = j + 1 < gh ? elevGrid[k + gw] : elevGrid[k];
                    const diff = Math.hypot(eR - eL, eD - eU);
                    // 山脊与高海拔（秦岭/太行/大别山）显著提高扩张阻力
                    ridgePenalty = Math.min(2.8, diff * 0.0042 + Math.max(0, elevGrid[k] - 500) * 0.00045);
                }
                // 温和经纬度有机扰动，让无山无河的平原外缘也呈现手绘自然弧线
                const noise = 0.22 * geoNoise(colLng[i] * 1.1 + 7.3, j * 0.09 + 2.1);
                const riverPenalty = isRiver[k] ? 3.8 : 0;
                stepCost[k] = Math.max(0.55, 1.0 + ridgePenalty + riverPenalty + noise);
            }
        }

        // 3. 多源加权地形阻力扩散（Dijkstra），决定每格归属哪个政权
        const factionIds: string[] = [];
        const factionIdx = new Map<string, number>();
        const factionName = new Map<string, string>();
        const dist = new Float32Array(total).fill(1e9);
        const owner = new Int32Array(total).fill(-1);
        const heap = new MinHeap();

        // 势力最大扩张半径（度 → 屏格）：让腹地外的无主荒原/深山保持开放，避免强行填满全球
        const maxRangeCostBase = world * 2.55 / (360 * step);
        const padPx = maxRangeCostBase * step * 1.6;

        for (const c of this.citiesCache) {
            const p = project(c);
            if (p.x < -padPx || p.x > w + padPx || p.y < -padPx || p.y > h + padPx) continue;
            const gx = clamp(Math.floor(p.x / step), 0, gw - 1);
            const gy = clamp(Math.floor(p.y / step), 0, gh - 1);
            const k = gy * gw + gx;
            if (!isLand[k]) continue;

            let fidNum = -2; // 无主据点仅占坑阻挡，不上色
            if (c.factionId && c.factionId !== 'panshu') {
                let hit = factionIdx.get(c.factionId);
                if (hit === undefined) {
                    hit = factionIds.length;
                    factionIds.push(c.factionId);
                    factionIdx.set(c.factionId, hit);
                    if (c.faction) factionName.set(c.factionId, c.faction);
                }
                fidNum = hit;
                if (!factionName.has(c.factionId) && c.faction) factionName.set(c.factionId, c.faction);
            }
            if (0 < dist[k]) {
                dist[k] = 0;
                owner[k] = fidNum;
                heap.push(k, 0);
            }
        }

        const dx8 = [-1, 1, 0, 0, -1, 1, -1, 1];
        const dy8 = [0, 0, -1, 1, -1, -1, 1, 1];
        const dl8 = [1, 1, 1, 1, 1.414, 1.414, 1.414, 1.414];
        const maxCost = maxRangeCostBase * 1.45;

        while (heap.size > 0) {
            const [cur, curD] = heap.pop();
            if (curD > dist[cur]) continue;
            if (curD >= maxCost) break;
            const curO = owner[cur];
            const cx = cur % gw;
            const cy = (cur - cx) / gw;
            for (let d = 0; d < 8; d++) {
                const nx = cx + dx8[d];
                const ny = cy + dy8[d];
                if (nx < 0 || nx >= gw || ny < 0 || ny >= gh) continue;
                const nk = ny * gw + nx;
                if (!isLand[nk]) continue;
                const nd = curD + dl8[d] * stepCost[nk];
                if (nd < dist[nk] && nd <= maxCost) {
                    dist[nk] = nd;
                    owner[nk] = curO;
                    heap.push(nk, nd);
                }
            }
        }

        // 4. 两遍温和众数平滑（消灭尖锐折角与飞地毛刺，保留顺滑河道边界）
        const temp = new Int32Array(total);
        for (let pass = 0; pass < 2; pass++) {
            temp.set(owner);
            for (let y = 1; y < gh - 1; y++) {
                const row = y * gw;
                for (let x = 1; x < gw - 1; x++) {
                    const k = row + x;
                    if (!isLand[k] || isRiver[k]) continue; // 河道处锁定不抹平，确保紧贴大河
                    const self = temp[k];
                    let same = 0;
                    let bestO = self, bestC = 0;
                    for (let dy = -1; dy <= 1; dy++) {
                        for (let dx = -1; dx <= 1; dx++) {
                            if (dx === 0 && dy === 0) continue;
                            const nb = temp[(y + dy) * gw + (x + dx)];
                            if (nb === self) same++;
                            else if (nb >= 0) {
                                let cnt = 0;
                                for (let dy2 = -1; dy2 <= 1; dy2++) {
                                    for (let dx2 = -1; dx2 <= 1; dx2++) {
                                        if (temp[(y + dy2) * gw + (x + dx2)] === nb) cnt++;
                                    }
                                }
                                if (cnt > bestC) { bestC = cnt; bestO = nb; }
                            }
                        }
                    }
                    if (same <= 2 && bestC >= 5) owner[k] = bestO;
                }
            }
        }

        // 5. 提取边界种子，算精确内侧距离场（区分「邻国接壤」/「无主荒野」/「海岸」）
        const foreignSeed = new Uint8Array(total);
        const frontierSeed = new Uint8Array(total);
        const coastSeed = new Uint8Array(total);
        for (let y = 0; y < gh; y++) {
            const row = y * gw;
            for (let x = 0; x < gw; x++) {
                const k = row + x;
                const o = owner[k];
                if (o < 0 || !isLand[k]) continue;
                let touchesForeign = false, touchesFrontier = false, touchesSea = false;
                for (let d = 0; d < 4; d++) {
                    const nx = x + dx8[d], ny = y + dy8[d];
                    if (nx < 0 || nx >= gw || ny < 0 || ny >= gh) continue;
                    const nk = ny * gw + nx;
                    if (!isLand[nk]) { touchesSea = true; continue; }
                    const no = owner[nk];
                    if (no >= 0 && no !== o) touchesForeign = true;
                    else if (no < 0) touchesFrontier = true;
                }
                if (touchesForeign) foreignSeed[k] = 1;
                if (touchesFrontier) frontierSeed[k] = 1;
                if (touchesSea) coastSeed[k] = 1;
            }
        }

        const ribbonPxForeign = z <= 5 ? 20 : z <= 6 ? 26 : 34;
        const ribbonPxFrontier = z <= 5 ? 16 : z <= 6 ? 22 : 28;
        const ribbonPxCoast = z <= 5 ? 12 : 16;
        const maxGridD = Math.ceil(Math.max(ribbonPxForeign, ribbonPxFrontier) / step) + 4;
        const distForeign = chamferDistance(foreignSeed, gw, gh, maxGridD);
        const distFrontier = chamferDistance(frontierSeed, gw, gh, maxGridD);
        const distCoast = chamferDistance(coastSeed, gw, gh, maxGridD);

        // 6. 渲染「内侧渐变色带 + 腹地全透山河 + 邻国深墨细界线」（参考图 3）
        const surf = document.createElement('canvas');
        surf.width = gw; surf.height = gh;
        const sCtx = surf.getContext('2d')!;
        const img = sCtx.createImageData(gw, gh);
        const px = img.data;
        const fPalettes = factionIds.map(id => this.palettes.get(id) ?? buildPalette('#8f8574'));

        // 同时统计各政权最开阔的腹地位置（极点距离最大化 → 国号大字永远正中舒展不压边）
        const bestLabelScore = new Float32Array(factionIds.length).fill(-1);
        const bestLabelX = new Float32Array(factionIds.length);
        const bestLabelY = new Float32Array(factionIds.length);
        const areaCount = new Uint32Array(factionIds.length);

        const maxCellsF = ribbonPxForeign / step;
        const maxCellsFr = ribbonPxFrontier / step;
        const maxCellsC = ribbonPxCoast / step;

        for (let y = 0; y < gh; y++) {
            const row = y * gw;
            for (let x = 0; x < gw; x++) {
                const k = row + x;
                const o = owner[k];
                if (o < 0 || !isLand[k]) continue;
                areaCount[o]++;

                const dF = distForeign[k];
                const dFr = distFrontier[k];
                const dC = distCoast[k];
                const minClear = Math.min(dF, dFr, dC);
                if (x > 6 && x < gw - 6 && y > 6 && y < gh - 6) {
                    const edgeWeight = Math.min(minClear, maxGridD);
                    if (edgeWeight > bestLabelScore[o]) {
                        bestLabelScore[o] = edgeWeight;
                        bestLabelX[o] = (x + 0.5) * step;
                        bestLabelY[o] = (y + 0.5) * step;
                    }
                }

                // ① 邻国接壤：浓郁内晕色带（边缘 0.62 → 腹地 0.00，腹地完全透明还原真山河）
                let a = 0;
                if (dF < maxCellsF) {
                    const t = 1 - dF / maxCellsF;
                    a = Math.max(a, 0.62 * Math.pow(t, 1.48));
                }
                // ② 无主荒野/深山外缘：不封黑线，仅柔和渐隐色带
                if (dFr < maxCellsFr) {
                    const t = 1 - dFr / maxCellsFr;
                    a = Math.max(a, 0.34 * Math.pow(t, 1.75));
                }
                // ③ 海岸线：极淡内岸晕边
                if (dC < maxCellsC) {
                    const t = 1 - dC / maxCellsC;
                    a = Math.max(a, 0.24 * Math.pow(t, 1.8));
                }

                const pal = fPalettes[o];
                const alpha = Math.round(clamp(a, 0, 1) * 255);

                if (alpha > 0) {
                    const off = k * 4;
                    px[off] = pal.fill[0];
                    px[off + 1] = pal.fill[1];
                    px[off + 2] = pal.fill[2];
                    px[off + 3] = alpha;
                }
            }
        }
        sCtx.putImageData(img, 0, 0);

        this.cachedBorderCanvas.width = w;
        this.cachedBorderCanvas.height = h;
        const bc = this.cachedBorderCanvas.getContext('2d')!;
        bc.clearRect(0, 0, w, h);
        bc.imageSmoothingEnabled = true;
        bc.imageSmoothingQuality = 'high';
        bc.drawImage(surf, 0, 0, gw, gh, 0, 0, w, h);

        // 全分辨率（1px 级）单侧抗锯齿细界线：避免在低分辨率网格两侧同时描粗黑边
        // 按 2×2 格角的等值边做 Marching Squares 线段拼接，消灭台阶并保持 0.9~1.1px 纤细墨线
        bc.save();
        bc.lineCap = 'round';
        bc.lineJoin = 'round';
        bc.strokeStyle = 'rgba(28, 22, 17, 0.56)';
        bc.lineWidth = z <= 6 ? 1.0 : 1.15;
        bc.beginPath();
        const isDiffFaction = (a: number, b: number) => a >= 0 && b >= 0 && a !== b;
        for (let y = 0; y < gh - 1; y++) {
            const row = y * gw;
            const py = (y + 1) * step;
            for (let x = 0; x < gw - 1; x++) {
                const tl = owner[row + x];
                const tr = owner[row + x + 1];
                const bl = owner[row + gw + x];
                const br = owner[row + gw + x + 1];
                const px0 = (x + 1) * step;

                const eT = isDiffFaction(tl, tr);
                const eB = isDiffFaction(bl, br);
                const eL = isDiffFaction(tl, bl);
                const eR = isDiffFaction(tr, br);
                const count = (eT ? 1 : 0) + (eB ? 1 : 0) + (eL ? 1 : 0) + (eR ? 1 : 0);
                if (count < 2) continue;

                const half = step * 0.5;
                const pT: [number, number] = [px0, py - half];
                const pB: [number, number] = [px0, py + half];
                const pL: [number, number] = [px0 - half, py];
                const pR: [number, number] = [px0 + half, py];

                if (count === 2) {
                    const pts: [number, number][] = [];
                    if (eT) pts.push(pT);
                    if (eR) pts.push(pR);
                    if (eB) pts.push(pB);
                    if (eL) pts.push(pL);
                    bc.moveTo(pts[0][0], pts[0][1]);
                    bc.lineTo(pts[1][0], pts[1][1]);
                } else {
                    // 三/四国交汇节点：从各条活跃边连向格角中心点
                    if (eT) { bc.moveTo(pT[0], pT[1]); bc.lineTo(px0, py); }
                    if (eR) { bc.moveTo(pR[0], pR[1]); bc.lineTo(px0, py); }
                    if (eB) { bc.moveTo(pB[0], pB[1]); bc.lineTo(px0, py); }
                    if (eL) { bc.moveTo(pL[0], pL[1]); bc.lineTo(px0, py); }
                }
            }
        }
        bc.stroke();
        bc.restore();

        // 7. 整理国号标签列表
        this.cachedLabels = [];
        for (let fid = 0; fid < factionIds.length; fid++) {
            const areaPx = areaCount[fid] * step * step;
            const id = factionIds[fid];
            const name = factionName.get(id);
            if (!name || areaPx < 650 || bestLabelScore[fid] < 0) continue;
            this.cachedLabels.push({
                fid: id,
                name,
                x: bestLabelX[fid],
                y: bestLabelY[fid],
                clearancePx: bestLabelScore[fid] * step,
                areaPx,
                palette: fPalettes[fid],
            });
        }
        this.cachedLabels.sort((a, b) => b.areaPx - a.areaPx);
    }

    private drawOverlayLabels(
        oCtx: CanvasRenderingContext2D, w: number, h: number, z: number,
        project: (p: { lat: number; lng: number }) => L.Point,
        dx: number, dy: number,
    ): void {
        // zoom 8 过渡层不再叠加大国号与圆点，仅留柔和淡出的色带与大河
        if (z > MACRO_VIEW_MAX_ZOOM + 0.01) return;

        const boxes: number[][] = [];
        // 1. 先绘制居中舒展的古典国号（宣纸暖白字 + 深墨柔晕，腹地透明山河上清晰夺目）
        for (const item of this.cachedLabels) {
            const sizePx = item.areaPx >= 160000 ? 31 : item.areaPx >= 50000 ? 25 : item.areaPx >= 14000 ? 20 : 15;
            const spacing = item.name.length <= 1 ? 0 : item.areaPx >= 160000 ? 12 : item.areaPx >= 50000 ? 8 : item.areaPx >= 14000 ? 4.5 : 2;
            oCtx.font = `700 ${sizePx}px "Noto Serif SC", "Songti SC", SimSun, serif`;
            const chars = Array.from(item.name);
            const widths = chars.map(ch => oCtx.measureText(ch).width);
            const totalW = widths.reduce((a, b) => a + b, 0) + Math.max(0, chars.length - 1) * spacing;
            const halfW = totalW / 2 + 8;
            const halfH = sizePx * 0.6;
            const lx = item.x + dx;
            const ly = item.y + dy;
            if (lx < halfW || lx > w - halfW || ly < halfH + 6 || ly > h - halfH - 6) continue;
            if (boxes.some(([l, u, r, b]) => lx + halfW > l && lx - halfW < r && ly + halfH > u && ly - halfH < b)) continue;
            boxes.push([lx - halfW, ly - halfH, lx + halfW, ly + halfH]);

            oCtx.save();
            oCtx.textAlign = 'center';
            oCtx.textBaseline = 'middle';
            oCtx.lineJoin = 'round';
            oCtx.lineWidth = sizePx >= 24 ? 5.2 : 4.0;
            oCtx.strokeStyle = 'rgba(20, 16, 12, 0.80)';
            oCtx.fillStyle = item.palette.label;
            oCtx.shadowColor = 'rgba(10, 8, 5, 0.55)';
            oCtx.shadowBlur = 7;
            oCtx.shadowOffsetY = 2;
            let cursor = lx - totalW / 2;
            for (let i = 0; i < chars.length; i++) {
                const cx = cursor + widths[i] / 2;
                oCtx.strokeText(chars[i], cx, ly);
                oCtx.fillText(chars[i], cx, ly);
                cursor += widths[i] + spacing;
            }
            oCtx.restore();
        }

        // 2. 绘制重点据点圆点与城名（低密度，保证宏观视图清爽耐看）
        const occupied = new Set<number>();
        const minRank = z < 6 ? 2 : z < 7 ? 1 : 0;
        const cell = z < 6 ? 18 : 10;
        const sorted = [...this.citiesCache].sort((a, b) => cityRank(b) - cityRank(a));

        for (const city of sorted) {
            const r = cityRank(city);
            if (r < minRank) continue;
            const { x, y } = project(city);
            if (x < 0 || y < 0 || x >= w || y >= h) continue;
            const k = Math.floor(y / cell) * 100000 + Math.floor(x / cell);
            if (occupied.has(k)) continue;
            occupied.add(k);

            const dotR = r === 3 ? 4.4 : r === 2 ? 3.5 : r === 1 ? 2.5 : 1.9;
            const pal = (city.factionId && this.palettes.get(city.factionId)) || buildPalette(city.color);
            oCtx.save();
            oCtx.beginPath();
            oCtx.arc(x, y, dotR + 0.9, 0, Math.PI * 2);
            oCtx.strokeStyle = 'rgba(18, 14, 10, 0.88)';
            oCtx.lineWidth = 1.2;
            oCtx.stroke();
            oCtx.beginPath();
            oCtx.arc(x, y, dotR, 0, Math.PI * 2);
            oCtx.fillStyle = pal.dot;
            oCtx.fill();
            oCtx.strokeStyle = r >= 2 ? '#f7ecd1' : 'rgba(242, 232, 206, 0.72)';
            oCtx.lineWidth = r >= 2 ? 1.4 : 0.9;
            oCtx.stroke();
            oCtx.restore();

            const showName = r >= 2 || (z >= 7 && r >= 1);
            if (!showName) continue;
            const fontSize = r === 3 ? 13 : r === 2 ? 11.5 : 10.5;
            oCtx.font = `${r >= 3 ? 600 : 500} ${fontSize}px "Noto Serif SC", "Songti SC", SimSun, serif`;
            const halfW = oCtx.measureText(city.name).width / 2 + 4;
            const halfH = fontSize * 0.6 + 1;
            const ly = y - dotR - halfH - 2;
            if (x < halfW || x > w - halfW || ly < halfH || ly > h - halfH) continue;
            if (boxes.some(([l, u, r2, b]) => x + halfW > l && x - halfW < r2 && ly + halfH > u && ly - halfH < b)) continue;
            boxes.push([x - halfW, ly - halfH, x + halfW, ly + halfH]);

            oCtx.save();
            oCtx.textAlign = 'center';
            oCtx.textBaseline = 'middle';
            oCtx.lineJoin = 'round';
            oCtx.lineWidth = 3;
            oCtx.strokeStyle = 'rgba(18, 15, 11, 0.88)';
            oCtx.strokeText(city.name, x, ly);
            oCtx.fillStyle = r >= 2 ? '#f5ead0' : '#dfd4ba';
            oCtx.fillText(city.name, x, ly);
            oCtx.restore();
        }
    }

    public destroy(): void {
        if (this.rafId) cancelAnimationFrame(this.rafId);
        this.map.off('moveend zoomend resize', this.scheduleDraw);
        this.map.off('zoom', this.syncOpacity);
        this.map.off('dragstart', this.onDragStart);
        this.map.off('drag', this.onDrag);
        this.map.off('dragend', this.onDragEnd);
        window.removeEventListener('strategic-rivers-ready', this.onRiversReady);
        this.riverCanvas.remove();
        this.borderCanvas.remove();
        this.overlayCanvas.remove();
    }
}
