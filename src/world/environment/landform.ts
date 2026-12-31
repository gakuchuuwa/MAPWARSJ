import { LandSeaSystem } from '../land-sea/LandSeaSystem';
import { latLngToTilePixel } from '../land-sea/ElevationSampler';

/**
 * 地貌（自然轴「分类层」，遵循 docs/AGENTS/environment-architecture.md）：一处地方起伏多大、山在哪一边。
 *
 * 🔴 [2026-12-31 主人「战术地图，一定要多样化。看战略地图的位置来设计地形地貌，天气变化，要真实」]
 *    读的就是战略地图那份高程瓦片：平原就平，山城就陡，北边有山战场北边就起山。
 *    分平原还是山地只看起伏，不看海拔：高原上的草原是平的，海边的山城是陡的。
 */
export type LandformKind = 'plain' | 'rolling' | 'hills' | 'mountains';

export interface RealRelief {
    kind: LandformKind;
    /** 五公里见方之内的高差（米），取周围一带偏陡的那几处 */
    reliefM: number;
    /** 战场上最高起到几级 */
    maxLevel: number;
    /** 真实地势，(n+1)×(n+1) 个格角：横向由西到东、纵向由北到南，单位＝级 */
    levels: Float32Array;
    n: number;
}

/** 战场四边各到中心多少公里：站在城头看得见的山都收进来 */
const HALF_KM = 8;
/** 高差（米）→ 最高几级，中间按直线取 */
const LEVEL_BY_RELIEF: ReadonlyArray<readonly [reliefM: number, level: number]> = [
    [0, 1], [40, 1.5], [80, 2.5], [150, 3.5], [300, 5], [500, 6.5], [800, 8], [1200, 9],
];
const KM_PER_DEG = 111.32;

export function landformKindOf(reliefM: number): LandformKind {
    return reliefM < 50 ? 'plain' : reliefM < 120 ? 'rolling' : reliefM < 300 ? 'hills' : 'mountains';
}

function levelOf(reliefM: number): number {
    for (let i = 1; i < LEVEL_BY_RELIEF.length; i++) {
        const [r0, l0] = LEVEL_BY_RELIEF[i - 1], [r1, l1] = LEVEL_BY_RELIEF[i];
        if (reliefM <= r1) return l0 + (l1 - l0) * (reliefM - r0) / (r1 - r0);
    }
    return LEVEL_BY_RELIEF[LEVEL_BY_RELIEF.length - 1][1];
}

const quantile = (sorted: ArrayLike<number>, q: number): number => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];

/** 由高程取样算出地势。有一处取不到就返回 null（调用方按海拔档的老办法来） */
export function buildRealRelief(elevAt: (lat: number, lng: number) => number | null, lat: number, lng: number, n: number): RealRelief | null {
    const S = 65, raw = new Float32Array(S * S);
    const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
    const center = elevAt(lat, lng);
    if (center === null) return null;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const e = (i / (S - 1) * 2 - 1) * HALF_KM, s = (j / (S - 1) * 2 - 1) * HALF_KM;
        const h = elevAt(lat - s / KM_PER_DEG, lng + e / (KM_PER_DEG * cosLat));
        if (h === null) return null;
        raw[j * S + i] = center >= 0 ? Math.max(0, h) : h;   // 海底不算落差；吐鲁番、死海这类洼地照实
    }
    // 磨掉单个像素的毛刺（树冠、屋顶也会被测成高程）
    const h = new Float32Array(S * S);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        let sum = 0, w = 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            const x = i + di, y = j + dj;
            if (x < 0 || y < 0 || x >= S || y >= S) continue;
            const k = (di ? 1 : 2) * (dj ? 1 : 2);
            sum += raw[y * S + x] * k; w += k;
        }
        h[j * S + i] = sum / w;
    }
    // 起伏：五公里见方的小窗里量高差。整片缓缓倾斜的平原（山前、河套）不会因为一头高一头低被当成山
    const win = Math.round(5 / (HALF_KM * 2) * (S - 1)), local: number[] = [];
    for (let j = 0; j + win < S; j += 6) for (let i = 0; i + win < S; i += 6) {
        const v: number[] = [];
        for (let y = j; y <= j + win; y++) for (let x = i; x <= i + win; x++) v.push(h[y * S + x]);
        v.sort((a, b) => a - b);
        local.push(quantile(v, 0.97) - quantile(v, 0.03));
    }
    local.sort((a, b) => a - b);
    const reliefM = quantile(local, 0.75);
    const maxLevel = levelOf(reliefM);
    // 平地基准：战场中央附近那一带；比它高的才是山，比它低的一律算平地
    const sorted = Float32Array.from(h).sort();
    const base = Math.min(h[((S - 1) / 2) * S + (S - 1) / 2], quantile(sorted, 0.4));
    const span = Math.max(20, quantile(sorted, 0.98) - base);
    const levels = new Float32Array((n + 1) * (n + 1));
    for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) {
        const fx = x / n * (S - 1), fy = y / n * (S - 1), ix = Math.min(S - 2, Math.floor(fx)), iy = Math.min(S - 2, Math.floor(fy));
        const u = fx - ix, v = fy - iy, k = iy * S + ix;
        const m = (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + S] * (1 - u) + h[k + S + 1] * u) * v;
        levels[y * (n + 1) + x] = Math.max(0, Math.min(1, (m - base) / span)) * maxLevel;
    }
    return { kind: landformKindOf(reliefM), reliefM, maxLevel, levels, n };
}

/** 战场所在地的真实地势。瓦片多半战略地图已经读过；没读过的等最多 waitMs，还不到就返回 null */
export async function loadRealRelief(lat: number, lng: number, n: number, waitMs = 2500): Promise<RealRelief | null> {
    const sampler = LandSeaSystem.getSampler();
    const dLat = HALF_KM / KM_PER_DEG, dLng = dLat / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
    const a = latLngToTilePixel(lat + dLat, lng - dLng), b = latLngToTilePixel(lat - dLat, lng + dLng);
    const tiles: Array<[number, number]> = [];
    for (const x of new Set([a.tileX, b.tileX])) for (const y of new Set([a.tileY, b.tileY])) tiles.push([x, y]);
    for (const [x, y] of tiles) void sampler.ensureTile(a.zoom, x, y);
    const until = performance.now() + waitMs;
    while (tiles.some(([x, y]) => sampler.isTilePending(a.zoom, x, y)) && performance.now() < until) {
        await new Promise<void>((r) => window.setTimeout(r, 40));
    }
    if (!tiles.every(([x, y]) => sampler.hasTile(a.zoom, x, y))) return null;
    return buildRealRelief((la, lo) => sampler.getElevationSync(la, lo), lat, lng, n);
}
