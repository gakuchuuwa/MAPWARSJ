/** 主线程与 Worker 共用同一份玩家色算法，覆盖率和褶皱亮度保持一致。 */
export function tintMaskPixels(main: Uint8ClampedArray, mask: Uint8ClampedArray,
    tint: { r: number; g: number; b: number }, weakCoverage: number, extraTint: number,
    knownWeak?: boolean): boolean {
    const n = Math.min(main.length, mask.length);
    let weak = knownWeak;
    if (weak === undefined) {
        let body = 0, pc = 0;
        for (let i = 3; i < n; i += 4) {
            if (main[i] > 16) body++;
            if (mask[i] > 16) pc++;
        }
        weak = body > 0 && pc / body < weakCoverage;
    }
    const K = weak ? extraTint : 0;
    for (let i = 0; i < n; i += 4) {
        const ma = mask[i + 3];
        if (ma === 0) {
            if (K > 0 && main[i + 3] > 16) {
                const l0 = (0.299 * main[i] + 0.587 * main[i + 1] + 0.114 * main[i + 2]) / 255;
                main[i] = Math.round(main[i] * (1 - K) + tint.r * l0 * K);
                main[i + 1] = Math.round(main[i + 1] * (1 - K) + tint.g * l0 * K);
                main[i + 2] = Math.round(main[i + 2] * (1 - K) + tint.b * l0 * K);
            }
            continue;
        }
        const w = ma / 255;
        const lum = 0.299 * main[i] + 0.587 * main[i + 1] + 0.114 * main[i + 2];
        const s = Math.min(255, lum * 2.2);
        main[i] = Math.round((tint.r * s / 255) * w + main[i] * (1 - w));
        main[i + 1] = Math.round((tint.g * s / 255) * w + main[i + 1] * (1 - w));
        main[i + 2] = Math.round((tint.b * s / 255) * w + main[i + 2] * (1 - w));
    }
    return weak;
}

/** 单个影子的正常浓度（0～255）。拆出来的影子以它为满格，整层再按它压暗，见 Scene13UnitShade */
export const UNIT_SHADE_ALPHA = 88;

/**
 * 把烘在兵模里的影子拆出来：影子像素是纯黑半透明，兵身不透明或带颜色。
 * 原图里的影子就地擦掉，返回长宽各一半的影子浓度图（RGBA，颜色恒为黑）；没有影子返回 null。
 */
export function splitUnitShade(px: Uint8ClampedArray, w: number, h: number): { data: Uint8ClampedArray<ArrayBuffer>; w: number; h: number } | null {
    const sw = Math.ceil(w / 2), sh = Math.ceil(h / 2);
    const sum = new Float32Array(sw * sh);
    let found = false;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4, a = px[i + 3];
        if (a === 0 || a >= 205 || px[i] || px[i + 1] || px[i + 2]) continue;
        sum[(y >> 1) * sw + (x >> 1)] += Math.min(1, a / UNIT_SHADE_ALPHA);
        px[i + 3] = 0;
        found = true;
    }
    if (!found) return null;
    const data = new Uint8ClampedArray(sw * sh * 4);
    for (let i = 0; i < sum.length; i++) data[i * 4 + 3] = sum[i] / 4 * 255;
    return { data, w: sw, h: sh };
}
