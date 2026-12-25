/**
 * 现代水库不进古代地图：水域掩膜来自现代影像，这里按 Natural Earth 的水库范围把它们抹回陆地。
 * 数据 public/world/modern-reservoirs.json 由 tools/build-modern-reservoirs.mts 生成（天然湖已剔除）。
 */
type Ring = { x0: number; y0: number; x1: number; y1: number; p: Float32Array };
let rings: Ring[] | null = null;
let pending: Promise<void> | null = null;
const Z9 = 131072;

export function loadModernReservoirs(url = '/world/modern-reservoirs.json'): Promise<void> {
    if (rings) return Promise.resolve();
    return pending ??= fetch(url, { signal: AbortSignal.timeout(8000) })
        .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
        .then((data: { rings: number[][] }) => {
            rings = data.rings.map(flat => {
                const p = new Float32Array(flat.length);
                let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
                for (let i = 0; i < flat.length; i += 2) {
                    const s = Math.sin(flat[i + 1] * Math.PI / 180);
                    const x = p[i] = (flat[i] + 180) / 360 * Z9, y = p[i + 1] = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * Z9;
                    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
                }
                return { x0, y0, x1, y1, p };
            });
        })
        .catch(() => { /* 失败不缓存，下一块瓦片再试；这一块按原掩膜画 */ })
        .finally(() => { pending = null; });
}

/**
 * 把 mask（宽 w、高 h，左上角为本级世界像素 ox, oy）里的现代水库改成陆地。
 * 返回水库范围（含外扩），没有命中任何水库时返回 null。
 */
export function eraseModernReservoirs(mask: Uint8Array, w: number, h: number, z: number, ox: number, oy: number): Uint8Array | null {
    if (!rings) return null;
    const k = 2 ** (z - 9), grow = Math.max(2, Math.round(5 * k)), reach = Math.max(4, Math.round(14 * k));
    let zone: Uint8Array | null = null;
    for (const r of rings) {
        if (r.x1 * k < ox - grow || r.x0 * k > ox + w + grow || r.y1 * k < oy - grow || r.y0 * k > oy + h + grow) continue;
        zone ??= new Uint8Array(w * h);
        const p = r.p, n = p.length;
        for (let y = Math.max(0, Math.floor(r.y0 * k - oy)); y < Math.min(h, r.y1 * k - oy + 1); y++) {
            const wy = (oy + y + 0.5) / k, hits: number[] = [];
            for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
                if ((p[i + 1] > wy) !== (p[j + 1] > wy)) hits.push(((p[j] - p[i]) * (wy - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) * k - ox);
            }
            hits.sort((a, b) => a - b);
            for (let q = 0; q + 1 < hits.length; q += 2) for (let x = Math.max(0, Math.floor(hits[q])); x <= Math.min(w - 1, hits[q + 1]); x++) zone[y * w + x] = 1;
        }
    }
    if (!zone) return null;
    // 两份数据的岸线差几个像素：先外扩，再沿相连的水面多抹一段
    let front: number[] = [];
    for (let i = 0; i < zone.length; i++) if (zone[i]) front.push(i);
    if (!front.length) return null;
    for (let step = 0; step < reach && front.length; step++) {
        const next: number[] = [];
        for (const i of front) {
            const x = i % w, y = (i - x) / w;
            for (let d = 0; d < 4; d++) {
                const nx = x + (d === 0 ? 1 : d === 1 ? -1 : 0), ny = y + (d === 2 ? 1 : d === 3 ? -1 : 0);
                if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
                const j = ny * w + nx;
                if (zone[j] || (step >= grow && !mask[j])) continue;
                zone[j] = 1; next.push(j);
            }
        }
        front = next;
    }
    for (let i = 0; i < zone.length; i++) if (zone[i]) mask[i] = 0;
    return zone;
}
