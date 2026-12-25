/** 河流中心线 → 一次性发给水面 Worker 的紧凑数组（只读数据；圆滑、索引都在 Worker 里按需做） */
import { canalIndex, DEFAULT_RIVER_SILT, RIVER_SILT } from '../world/environment/riverCatalog';

export interface RiverLinesMessage {
    type: 'riverLines';
    /** null = 主线程加载失败，Worker 不再等待 */
    lines: {
        /** 经纬度交替 */
        coords: Float32Array;
        /** 第 i 条线占 coords 的 [start[i], start[i+1]) 个点 */
        start: Uint32Array;
        rank: Uint8Array;
        silt: Float32Array;
        /** 1 = 湖心线：只在被抹掉的现代水库里画，还原筑坝前的河道 */
        lake: Uint8Array;
        /** 0 = 天然河；否则为人工运河编号 */
        canal: Uint8Array;
    } | null;
}

export function buildRiverLines(geojson: any): NonNullable<RiverLinesMessage['lines']> {
    const coords: number[] = [], start: number[] = [0], rank: number[] = [], silt: number[] = [], lake: number[] = [], canal: number[] = [];
    for (const f of geojson?.features ?? []) {
        const p = f?.properties ?? {}, g = f?.geometry;
        if (!g) continue;
        for (const line of (g.type === 'LineString' ? [g.coordinates] : g.coordinates) as [number, number][][]) {
            if (!line || line.length < 2) continue;
            for (const c of line) coords.push(c[0], c[1]);
            start.push(coords.length / 2);
            rank.push(Number.isFinite(p.scalerank) ? Math.max(1, Math.min(10, p.scalerank)) : 7);
            silt.push(RIVER_SILT[p.name_en] ?? RIVER_SILT[p.name] ?? DEFAULT_RIVER_SILT);
            lake.push(p.featurecla === 'Lake Centerline' ? 1 : 0);
            canal.push(canalIndex(p.name_en) || canalIndex(p.name));
        }
    }
    return {
        coords: new Float32Array(coords), start: new Uint32Array(start), rank: new Uint8Array(rank),
        silt: new Float32Array(silt), lake: new Uint8Array(lake), canal: new Uint8Array(canal),
    };
}
