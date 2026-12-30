/**
 * 战略地图的雪后白地：哪里下过雪，哪里的地面就慢慢变白，雪停后留一阵再化。
 * 🔴 [2026-12-29 主人「战略和战术都要符合。相关的设计要相关」] 战术开打时地面铺不铺雪也查这里，两边同一份。
 * 铺在地貌瓦片之上、河湖海之下：水面不会被涂白。一场雪只画一张图，分到多帧里画（每帧 PAINT_MS），之后只改透明度。
 */
import * as L from 'leaflet';
import { queryWinterSnow } from '../ui/scene13/WorldBaseMap';
import { localSeasonAtLat, type CalendarSeason4 } from '../world/environment/seasonalGround';
import { canSustainSnowAt } from '../world/environment/weatherCatalog';

const PANE = 'snowCoverPane';
const SIZE = 512;
const GRID = 24;
const MAX_OPACITY = 0.66;
/** 积满、雪停后留着、化完各要多久（秒，只在战略画面走时） */
const PAINT_MS = 2;
const GROW_SEC = 14, LINGER_SEC = 60, MELT_SEC = 25;

export interface SnowSource { id: number; lat: number; lng: number; radiusDeg: number; locked: boolean }
interface Cover extends SnowSource { level: number; idle: number; overlay: L.SVGOverlay | null; job: Generator<void, L.SVGOverlay> | null; shown: number }

const hash = (x: number, y: number): number => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const noise = (x: number, y: number): number => {
    const ix = Math.floor(x), iy = Math.floor(y), u = x - ix, v = y - iy;
    const fx = u * u * (3 - 2 * u), fy = v * v * (3 - 2 * v);
    const a = hash(ix, iy) * (1 - fx) + hash(ix + 1, iy) * fx, b = hash(ix, iy + 1) * (1 - fx) + hash(ix + 1, iy + 1) * fx;
    return a * (1 - fy) + b * fy;
};
/** 3×3 均匀一遍 */
const soften = (a: Float32Array): Float32Array<ArrayBuffer> => {
    const N = GRID + 1, out = new Float32Array(a.length);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        let sum = 0, n = 0;
        for (let y = Math.max(0, j - 1); y <= Math.min(N - 1, j + 1); y++) for (let x = Math.max(0, i - 1); x <= Math.min(N - 1, i + 1); x++) { sum += a[y * N + x]; n++; }
        out[j * N + i] = sum / n;
    }
    return out;
};
const lngRadius = (c: SnowSource): number => c.radiusDeg / Math.max(0.25, Math.cos(c.lat * Math.PI / 180));

export class SnowCover {
    private covers: Cover[] = [];

    constructor(private readonly map: L.Map, private readonly elevAt: (lat: number, lng: number) => number | null) {
        const pane = map.getPane(PANE) ?? map.createPane(PANE);
        pane.style.zIndex = '320';   // 地貌瓦片(200)之上，河湖海(335/340)、道路(350)之下
        pane.style.pointerEvents = 'none';
    }

    /** 登记一场雪；full＝仗在雪里打，回到战略时地面已经白透 */
    public add(src: SnowSource, full = false): void {
        let c = this.covers.find((v) => v.id === src.id);
        if (!c) {
            c = { ...src, level: 0, idle: 0, overlay: null, job: null, shown: -1 };
            this.covers.push(c);
        }
        c.idle = 0;
        if (full) c.level = 1;
    }

    /** 战略画面每帧走一步；snowing＝此刻正在下的雪团 */
    public step(dt: number, snowing: readonly SnowSource[], season: CalendarSeason4): void {
        for (const s of snowing) this.add(s);
        this.covers = this.covers.filter((c) => {
            const falling = snowing.some((s) => s.id === c.id);
            const warm = !c.locked && !canSustainSnowAt(c.lat, c.lng, season, this.elevAt(c.lat, c.lng));
            if (falling) c.level = Math.min(1, c.level + dt / GROW_SEC);
            else if (warm || (c.idle += dt) > LINGER_SEC) c.level -= dt / MELT_SEC;
            if (c.level <= 0) { c.overlay?.remove(); return false; }
            if (!c.overlay) {
                const job = c.job ??= this.paint(c, season), stop = performance.now() + PAINT_MS;
                do {
                    const r = job.next();
                    if (r.done) { c.overlay = r.value; c.job = null; }
                } while (!c.overlay && performance.now() < stop);
                if (!c.overlay) return true;
            }
            if (Math.abs(c.level - c.shown) >= 0.01) {
                c.shown = c.level;
                c.overlay.setOpacity(c.level * MAX_OPACITY);
            }
            return true;
        });
    }

    /** 这里的地面此刻是不是白的 */
    public whiteAt(lat: number, lng: number): boolean {
        return this.covers.some((c) => c.level > 0.4
            && Math.hypot((lat - c.lat) / c.radiusDeg, (lng - c.lng) / lngRadius(c)) < 0.75);
    }

    public setVisible(visible: boolean): void {
        const pane = this.map.getPane(PANE);
        if (pane) pane.style.display = visible ? '' : 'none';
    }

    public clear(): void {
        for (const c of this.covers) c.overlay?.remove();
        this.covers = [];
    }

    private *paint(c: Cover, season: CalendarSeason4): Generator<void, L.SVGOverlay> {
        const rLng = lngRadius(c), north = c.lat + c.radiusDeg, west = c.lng - rLng;
        // 下不了雪的地方（如里斯本之于萨拉曼卡）不白；冬天底图本来就是雪原的只薄薄添一层
        const N = GRID + 1;
        let mask = new Float32Array(N * N), thin = new Float32Array(N * N).fill(1);
        for (let j = 0; j <= GRID; j++, yield) for (let i = 0; i <= GRID; i++) {
            const lat = north - j / GRID * 2 * c.radiusDeg, lng = west + i / GRID * 2 * rLng;
            if (!c.locked && !canSustainSnowAt(lat, lng, season, this.elevAt(lat, lng))) continue;
            const flag = localSeasonAtLat(season, lat) === 3 ? queryWinterSnow(lat, lng) ?? 0 : 0;
            mask[j * N + i] = 1;
            if (flag >= 1 && flag <= 3) thin[j * N + i] = 0.35;
        }
        // 气候数据一格约 18 公里，先抹匀，再让噪声去咬边，免得露出台阶
        mask = soften(soften(mask)); thin = soften(soften(thin));
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = SIZE;
        const g = canvas.getContext('2d')!, img = g.createImageData(SIZE, SIZE), d = img.data;
        const ox = (c.id % 97) * 31, oy = (c.id % 89) * 17;
        for (let y = 0; y < SIZE; y++, yield) for (let x = 0; x < SIZE; x++) {
            const u = (x + 0.5) / SIZE, v = (y + 0.5) / SIZE;
            const far = Math.hypot(u * 2 - 1, v * 2 - 1);
            if (far >= 1) continue;
            const gx = u * GRID, gy = v * GRID, i = Math.min(GRID - 1, gx | 0), j = Math.min(GRID - 1, gy | 0), fx = gx - i, fy = gy - j, p = j * N + i;
            const mix = (a: Float32Array): number => (a[p] * (1 - fx) + a[p + 1] * fx) * (1 - fy) + (a[p + N] * (1 - fx) + a[p + N + 1] * fx) * fy;
            const m = mix(mask);
            if (m <= 0.01) continue;
            const n = noise(ox + u * 9, oy + v * 9) * 0.5 + noise(ox + u * 34, oy + v * 34) * 0.3 + noise(ox + u * 120, oy + v * 120) * 0.2;
            const edge = Math.min(m, (1 - far) / 0.45);
            // 边上先露土、中间连成片
            const cover = Math.max(0, Math.min(1, (edge * 1.5 + n * 1.5 - 1.25) / 0.75)) * mix(thin) * (0.65 + n * 0.45);
            const q = (y * SIZE + x) * 4;
            d[q] = 238; d[q + 1] = 243; d[q + 2] = 249; d[q + 3] = Math.min(255, cover * 255);
        }
        g.putImageData(img, 0, 0);
        // Leaflet 的 svgOverlay 收任何现成元素，缩放动画由它管
        return L.svgOverlay(canvas as unknown as SVGElement, [[c.lat - c.radiusDeg, west], [north, c.lng + rLng]], { pane: PANE, opacity: 0, interactive: false }).addTo(this.map);
    }
}
