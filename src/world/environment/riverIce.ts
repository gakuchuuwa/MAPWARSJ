/**
 * 冬季江河封冻（分类层）：查 world-base 的冬季标志（WorldClim 最冷月气温）。
 * 1/2/3＝严寒区，河湖封冻；0/4＝不封冻。塔里木、河西等干旱盆地冬天不积雪但照样封河，所以取原始标志，不走积雪修正。
 */
let grid: Uint8Array | null = null, gw = 0, gh = 0;
let pending: Promise<boolean> | null = null;

/** 每格 0＝不冻 1＝冻 2＝海面无数据 */
export function setRiverIceData(rgba: Uint8ClampedArray, width: number, height: number): void {
    const g = new Uint8Array(width * height);
    for (let p = 0, i = 0; p < g.length; p++, i += 4) g[p] = rgba[i] === 0 && rgba[i + 1] === 0 ? 2 : rgba[i + 2] >= 1 && rgba[i + 2] <= 3 ? 1 : 0;
    grid = g; gw = width; gh = height;
}

export function loadRiverIce(url = '/world/world-base.png'): Promise<boolean> {
    if (grid) return Promise.resolve(true);
    return pending ??= (async () => {
        try {
            const resp = await fetch(url, { signal: AbortSignal.timeout(8000) });
            if (!resp.ok) return false;
            const bmp = await createImageBitmap(await resp.blob());
            const ctx = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d', { willReadFrequently: true });
            if (!ctx) return false;
            ctx.drawImage(bmp, 0, 0);
            setRiverIceData(ctx.getImageData(0, 0, bmp.width, bmp.height).data, bmp.width, bmp.height);
            bmp.close();
            return true;
        } catch { return false; } finally { pending = null; }
    })();
}

/** 封冻权重 0~1：周围 4 格双线性，海面格不计；四格全是海时往外找 */
export function riverIceAt(lat: number, lng: number): number {
    if (!grid) return 0;
    const fx = (lng + 180) / 360 * gw - 0.5, fy = (90 - lat) / 180 * gh - 0.5;
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    for (let r = 0; r <= 3; r++) {
        let sum = 0, wt = 0;
        for (let y = y0 - r; y <= y0 + 1 + r; y++) for (let x = x0 - r; x <= x0 + 1 + r; x++) {
            if (y < 0 || y >= gh) continue;
            const v = grid[y * gw + ((x % gw) + gw) % gw];
            if (v === 2) continue;
            const w = Math.max(0.001, 1 + r - Math.abs(x - fx)) * Math.max(0.001, 1 + r - Math.abs(y - fy));
            sum += v * w; wt += w;
        }
        if (wt > 0.02) return sum / wt;
    }
    return 0;
}
