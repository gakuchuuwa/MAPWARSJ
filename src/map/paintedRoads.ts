/** 道路折线 → zoom 9 世界像素线段 [x1, y1, x2, y2] × N，发给晕渲 Worker 在林子里让出路（只读道路数据，不改） */
interface RoadLike { geometry?: { coordinates?: readonly (readonly [number, number])[] } }

export function buildPaintedRoadSegments(features: readonly RoadLike[]): Float32Array {
    const out: number[] = [];
    for (const f of features) {
        const c = f.geometry?.coordinates;
        if (!c || c.length < 2) continue;
        let px = 0, py = 0;
        for (let i = 0; i < c.length; i++) {
            const s = Math.sin(c[i][1] * Math.PI / 180);
            const x = (c[i][0] + 180) / 360 * 131072, y = (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 131072;
            if (i > 0) out.push(px, py, x, y);
            px = x; py = y;
        }
    }
    return new Float32Array(out);
}
