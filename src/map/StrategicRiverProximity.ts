import { RIVER_NAME_ZH } from '../data/marchGeography';

export interface RiverFeatureIndex {
    bbox: [number, number, number, number];
    name?: string;
    scalerank?: number;
    lines: ReadonlyArray<ReadonlyArray<readonly [number, number]>>;
}

let riverIndex: RiverFeatureIndex[] = [];

/** 供战略植被层等只读消费已缓存的矢量河流中心线（按 bbox 裁剪后做河道林间走廊退让）。 */
export function getStrategicRiverFeatures(): ReadonlyArray<RiverFeatureIndex> {
    return riverIndex;
}

function collectLines(coords: unknown, out: Array<Array<readonly [number, number]>>): void {
    if (!Array.isArray(coords) || coords.length === 0) return;
    if (typeof coords[0]?.[0] === 'number') {
        const line = (coords as unknown[])
            .filter((p): p is [number, number] => Array.isArray(p) && typeof p[0] === 'number' && typeof p[1] === 'number')
            .map((p) => [p[0], p[1]] as const);
        if (line.length >= 2) out.push(line);
        return;
    }
    for (const child of coords) collectLines(child, out);
}

/** 缓存战略地图正在使用的 Natural Earth 河流中心线，仅建立只读邻近索引。 */
export function setStrategicRiverProximityData(geojson: any): void {
    const next: RiverFeatureIndex[] = [];
    for (const feature of geojson?.features ?? []) {
        if (feature?.properties?.featurecla === 'Lake Centerline') continue;
        const lines: Array<Array<readonly [number, number]>> = [];
        collectLines(feature?.geometry?.coordinates, lines);
        if (lines.length === 0) continue;
        let minLng = Infinity, minLat = Infinity, maxLng = -Infinity, maxLat = -Infinity;
        for (const line of lines) for (const [lng, lat] of line) {
            if (lng < minLng) minLng = lng;
            if (lng > maxLng) maxLng = lng;
            if (lat < minLat) minLat = lat;
            if (lat > maxLat) maxLat = lat;
        }
        const sr = typeof feature?.properties?.scalerank === 'number' ? feature.properties.scalerank : undefined;
        next.push({ bbox: [minLng, minLat, maxLng, maxLat], scalerank: sr, lines, name: RIVER_NAME_ZH[feature.properties?.rivernum] });
    }
    riverIndex = next;
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('strategic-rivers-ready'));
    }
}

function pointSegmentDistanceKm(
    lat: number,
    lng: number,
    a: readonly [number, number],
    b: readonly [number, number],
): number {
    const cosLat = Math.max(0.01, Math.cos(lat * Math.PI / 180));
    const ax = (a[0] - lng) * cosLat * 111.32;
    const ay = (a[1] - lat) * 111.32;
    const bx = (b[0] - lng) * cosLat * 111.32;
    const by = (b[1] - lat) * 111.32;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
    return Math.hypot(ax + dx * t, ay + dy * t);
}

/** 有没有河道穿过这块菱形地（中心经纬度、半宽经度、半高纬度）。河流数据还没到 → null */
export function riverCrossesDiamond(lat: number, lng: number, halfLng: number, halfLat: number): boolean | null {
    if (riverIndex.length === 0) return null;
    for (const entry of riverIndex) {
        const [minLng, minLat, maxLng, maxLat] = entry.bbox;
        if (maxLng < lng - halfLng || minLng > lng + halfLng || maxLat < lat - halfLat || minLat > lat + halfLat) continue;
        for (const line of entry.lines) for (let i = 1; i < line.length; i++) {
            const ax = (line[i - 1][0] - lng) / halfLng, ay = (line[i - 1][1] - lat) / halfLat, bx = (line[i][0] - lng) / halfLng, by = (line[i][1] - lat) / halfLat;
            if ((ax > 1 && bx > 1) || (ax < -1 && bx < -1) || (ay > 1 && by > 1) || (ay < -1 && by < -1)) continue;
            // 斜 45 度看，菱形就是 [-1, 1]² 的方块：线段裁剪
            let t0 = 0, t1 = 1;
            for (const [s, e] of [[ax + ay, bx + by], [ax - ay, bx - by]]) {
                const d = e - s;
                if (Math.abs(d) < 1e-9) { if (Math.abs(s) > 1) t1 = -1; continue; }
                const u = (-1 - s) / d, v = (1 - s) / d;
                t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
            }
            if (t0 <= t1) return true;
        }
    }
    return false;
}

/** 战略地图的矢量河流中心线是否位于据点指定公里数内。 */
export function isNearStrategicRiver(lat: number, lng: number, maxDistanceKm = 25): boolean {
    if (riverIndex.length === 0) return false;
    const latPad = maxDistanceKm / 111.32;
    const lngPad = latPad / Math.max(0.01, Math.cos(lat * Math.PI / 180));
    for (const entry of riverIndex) {
        const [minLng, minLat, maxLng, maxLat] = entry.bbox;
        if (maxLng < lng - lngPad || minLng > lng + lngPad || maxLat < lat - latPad || minLat > lat + latPad) continue;
        for (const line of entry.lines) {
            for (let i = 1; i < line.length; i++) {
                if (pointSegmentDistanceKm(lat, lng, line[i - 1], line[i]) <= maxDistanceKm) return true;
            }
        }
    }
    return false;
}

/**
 * 🔴 [2026-10-13 主人令「河流都在战术地图右上角、不在城边」→ 战术地图按真实河道重挖河] 最近的一段河道：
 *   distKm  据点到河道中心线的距离；
 *   dirE/dirN  该段河道的走向（单位向量，东、北为正）；
 *   sideE/sideN  从据点指向河道最近点的方向（单位向量；据点正在河上时为 0,0）。
 * 没有河流数据或范围内没有河 → null。
 */
export function nearestStrategicRiver(lat: number, lng: number, maxDistanceKm = 25, namedOnly = false):
    { name?: string; distKm: number; dirE: number; dirN: number; sideE: number; sideN: number } | null {
    if (riverIndex.length === 0) return null;
    const latPad = maxDistanceKm / 111.32;
    const lngPad = latPad / Math.max(0.01, Math.cos(lat * Math.PI / 180));
    const cosLat = Math.max(0.01, Math.cos(lat * Math.PI / 180));
    let best: ReturnType<typeof nearestStrategicRiver> = null;
    for (const entry of riverIndex) {
        if (namedOnly && !entry.name) continue;
        const [minLng, minLat, maxLng, maxLat] = entry.bbox;
        if (maxLng < lng - lngPad || minLng > lng + lngPad || maxLat < lat - latPad || minLat > lat + latPad) continue;
        for (const line of entry.lines) {
            for (let i = 1; i < line.length; i++) {
                const a = line[i - 1], b = line[i];
                const ax = (a[0] - lng) * cosLat * 111.32, ay = (a[1] - lat) * 111.32;
                const bx = (b[0] - lng) * cosLat * 111.32, by = (b[1] - lat) * 111.32;
                const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
                if (len2 <= 0) continue;
                const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2));
                const px = ax + dx * t, py = ay + dy * t, d = Math.hypot(px, py);
                if (d > maxDistanceKm || (best && d >= best.distKm)) continue;
                const len = Math.sqrt(len2);
                best = { name: entry.name, distKm: d, dirE: dx / len, dirN: dy / len, sideE: d > 1e-6 ? px / d : 0, sideN: d > 1e-6 ? py / d : 0 };
            }
        }
    }
    return best;
}
