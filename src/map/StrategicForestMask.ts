interface StrategicForestMaskData {
    width: number;
    height: number;
    pixels: Uint8Array;
}

let store: StrategicForestMaskData | null = null;
let loading: Promise<boolean> | null = null;

export function queryStrategicForestBiome(lat: number, lng: number): number {
    if (!store) return 0;
    const x = ((Math.floor(((lng + 180) / 360) * store.width) % store.width) + store.width) % store.width;
    const y = Math.max(0, Math.min(store.height - 1, Math.floor(((90 - lat) / 180) * store.height)));
    return store.pixels[(y * store.width + x) * 3] ?? 0;
}

export function queryStrategicCanopyDensity(lat: number, lng: number): number {
    if (!store) return 0;
    const x = ((Math.floor(((lng + 180) / 360) * store.width) % store.width) + store.width) % store.width;
    const y = Math.max(0, Math.min(store.height - 1, Math.floor(((90 - lat) / 180) * store.height)));
    return store.pixels[(y * store.width + x) * 3 + 1] ?? 0;
}

/** 森林草原（林子成块、草地相间）的天然林占比 0–1；0 = 不在带内。由 tools/build-forest-steppe-mask.mts 烘进 B 通道 */
export function queryForestSteppe(lat: number, lng: number): number {
    if (!store) return 0;
    const x = ((Math.floor(((lng + 180) / 360) * store.width) % store.width) + store.width) % store.width;
    const y = Math.max(0, Math.min(store.height - 1, Math.floor(((90 - lat) / 180) * store.height)));
    return (store.pixels[(y * store.width + x) * 3 + 2] ?? 0) / 255;
}

/** 掩膜是否已载入（未载入时调用方保持旧逻辑，不按「全无森林」处理） */
export function isStrategicForestMaskReady(): boolean {
    return store !== null;
}

/** 命令行工具直接注入像素（与 WorldBaseMap.setWorldBaseData 同一做法） */
export function setStrategicForestMaskData(pixels: Uint8ClampedArray, width: number, height: number): void {
    // RGBA → 只留群系、树冠密度、森林草原（3 字节一格），主线程与 3 个 Worker 各存一份也不占多少内存
    const packed = new Uint8Array(width * height * 3);
    for (let i = 0, p = 0; p < packed.length; i += 4) for (let c = 0; c < 3; c++) packed[p++] = pixels[i + c];
    store = { width, height, pixels: packed };
}

export function loadStrategicForestMask(url = '/world/strategic-forest-mask.png'): Promise<boolean> {
    if (store) return Promise.resolve(true);
    if (loading) return loading;
    loading = (async () => {
        try {
            const response = await fetch(url);
            if (!response.ok) return false;
            const bitmap = await createImageBitmap(await response.blob());
            // 晕渲 Worker 也要用这份掩膜，Worker 里没有 document
            const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d', { willReadFrequently: true });
            if (!ctx) return false;
            ctx.drawImage(bitmap, 0, 0);
            const data = ctx.getImageData(0, 0, bitmap.width, bitmap.height).data;
            setStrategicForestMaskData(data, bitmap.width, bitmap.height);
            bitmap.close();
            return true;
        } catch {
            return false;
        } finally {
            loading = null;
        }
    })();
    return loading;
}
