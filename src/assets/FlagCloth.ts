import type { FlagShape } from '../data/FlagShapes';

/**
 * 布旗染色：旗形底图（tools/topdown-cities/flag.mjs 出图）＋势力色 → 一张四帧一行的旗面。
 * 底图红＝明暗、绿＝皱褶反光、透明度＝布和淡影；五种旗形各只取一次图，之后每个势力只算像素。
 */
export const FLAG_POLE_SRC = '/SUCAI_CITY/flag_pole.webp';
/** 旗杆图宽 ÷ 高（杆在正中，两侧是淡影） */
export const FLAG_POLE_ASPECT = 8 / 52;
/** 将旗（竖幡）的横杆，盖在幡布上沿 */
export const STANDARD_BAR_SRC = '/SUCAI_CITY/flag_std_bar.webp';
/** 横旗五种旗形；std_ 开头的是同一文化的将旗（竖幡） */
export type ClothShape = FlagShape | `std_${FlagShape}`;
/** 没有势力色时的灰布（与小地图无主色同口径） */
export const NEUTRAL_FLAG_COLOR = '#999999';
/** 与 flag.mjs 里的同名常量必须一致 */
const LUM_MAX = 1.12, SHEEN_MAX = 32;

const templates = new Map<ClothShape, Promise<ImageData>>();

function newCanvas(w: number, h: number): CanvasRenderingContext2D {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas 2d unavailable');
    return ctx;
}

function loadTemplate(shape: ClothShape): Promise<ImageData> {
    let pending = templates.get(shape);
    if (!pending) {
        pending = (async () => {
            const resp = await fetch(`/SUCAI_CITY/flag_${shape}.webp`);
            if (!resp.ok) throw new Error(`旗形底图取不到：${shape}`);
            const img = await createImageBitmap(await resp.blob(), { colorSpaceConversion: 'none' });
            const ctx = newCanvas(img.width, img.height);
            ctx.drawImage(img, 0, 0);
            img.close();
            return ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
        })();
        // 取图失败不记住，下次再取
        pending.catch(() => templates.delete(shape));
        templates.set(shape, pending);
    }
    return pending;
}

/** 势力色染到布上：压掉三成艳度、封住最亮，红紫荧光绿就像染过的布，不刺眼 */
function dyeColor(hex: string): [number, number, number] {
    const n = parseInt(/^#?([a-f\d]{6})$/i.exec(hex)?.[1] ?? NEUTRAL_FLAG_COLOR.slice(1), 16);
    const c = [n >> 16, (n >> 8) & 255, n & 255], l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
    const m = c.map((v) => l + (v - l) * 0.74), k = Math.min(1, 205 / Math.max(...m, 1)) * 0.96;
    return [m[0] * k, m[1] * k, m[2] * k];
}

/** 按旗形和势力色染出一面旗，返回可以直接当背景图用的地址 */
export async function dyeFlagCloth(shape: ClothShape, hex: string): Promise<string> {
    const tpl = await loadTemplate(shape), src = tpl.data, [r, g, b] = dyeColor(hex);
    const ctx = newCanvas(tpl.width, tpl.height), img = ctx.createImageData(tpl.width, tpl.height), out = img.data;
    for (let i = 0; i < src.length; i += 4) {
        const a = src[i + 3];
        if (a === 0) continue;
        const lum = src[i] / 255 * LUM_MAX, sheen = src[i + 1] / 255 * SHEEN_MAX;
        out[i] = r * lum + sheen;
        out[i + 1] = g * lum + sheen;
        out[i + 2] = b * lum + sheen * 0.92;
        out[i + 3] = a;
    }
    ctx.putImageData(img, 0, 0);
    return ctx.canvas.toDataURL('image/webp', 0.92);
}
