/** 河流中心线 → 一次性发给水面 Worker 的紧凑数组（只读数据；圆滑、索引都在 Worker 里按需做） */
import { ANCIENT_CHANNELS, canalIndex, DEFAULT_RIVER_SILT, modernReachAt, RIVER_SILT } from '../world/environment/riverCatalog';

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
        /** 0 = 天然河；否则为人工运河、古河道、近代河段编号 */
        canal: Uint8Array;
    } | null;
}

/** 古河道是逐点手录的，两点之间太直：逐段中点错位，做出平原河流的弯曲（按坐标取随机，几条故道共用的上游段弯得一样） */
function meander(a: readonly [number, number], b: readonly [number, number], out: number[]): void {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    if (Math.hypot(dx, dy) < 0.035) { out.push(a[0], a[1]); return; }
    const s = Math.sin(a[0] * 127.1 + a[1] * 311.7 + b[0] * 74.7 + b[1] * 269.5) * 43758.5453, r = ((s - Math.floor(s)) * 2 - 1) * 0.24;
    const m = [(a[0] + b[0]) / 2 - dy * r, (a[1] + b[1]) / 2 + dx * r] as const;
    meander(a, m, out); meander(m, b, out);
}

export function buildRiverLines(geojson: any): NonNullable<RiverLinesMessage['lines']> {
    const coords: number[] = [], start: number[] = [0], rank: number[] = [], silt: number[] = [], lake: number[] = [], canal: number[] = [];
    for (const f of geojson?.features ?? []) {
        const p = f?.properties ?? {}, g = f?.geometry;
        if (!g) continue;
        for (const line of (g.type === 'LineString' ? [g.coordinates] : g.coordinates) as [number, number][][]) {
            if (!line || line.length < 2) continue;
            const fixed = canalIndex(p.name_en) || canalIndex(p.name);
            // 近代才有的河段从整条河里切开，单独按年代画；切口处共用一个点，不断线
            for (let a = 0; a < line.length - 1;) {
                const reach = modernReachAt(p.name_en, line[a + 1][0], line[a + 1][1]);
                let b = a + 1;
                while (b < line.length - 1 && modernReachAt(p.name_en, line[b + 1][0], line[b + 1][1]) === reach) b++;
                for (let i = a; i <= b; i++) coords.push(line[i][0], line[i][1]);
                start.push(coords.length / 2);
                rank.push(Number.isFinite(p.scalerank) ? Math.max(1, Math.min(10, p.scalerank)) : 7);
                silt.push(RIVER_SILT[p.name_en] ?? RIVER_SILT[p.name] ?? DEFAULT_RIVER_SILT);
                lake.push(p.featurecla === 'Lake Centerline' ? 1 : 0);
                canal.push(fixed || reach);
                a = b;
            }
        }
    }
    for (const c of ANCIENT_CHANNELS) {
        for (let i = 0; i + 1 < c.line.length; i++) meander(c.line[i], c.line[i + 1], coords);
        coords.push(...c.line[c.line.length - 1]);
        start.push(coords.length / 2); rank.push(c.rank); silt.push(c.silt); lake.push(0); canal.push(canalIndex(c.name));
    }
    return {
        coords: new Float32Array(coords), start: new Uint32Array(start), rank: new Uint8Array(rank),
        silt: new Float32Array(silt), lake: new Uint8Array(lake), canal: new Uint8Array(canal),
    };
}
