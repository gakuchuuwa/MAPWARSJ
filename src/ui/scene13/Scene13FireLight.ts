/**
 * 战场火光（2026-12-24 主人看过 Where Kingdoms Grow 后令「用晋级赛优化，再统一到其他模式」）：
 * 夜里全场压成深蓝，着火的房子、城头火盆、营火、火把、火箭把四周照回原色并染暖；阴雨天着火处也微微泛暖。
 *
 * 做法：每帧把灯点到一张小图上（屏幕每 10 像素一格），再放大盖满画布，只画这一次。
 * 地面、城内地基、士兵、旗都在它下面，所以一起暗、一起亮，不用各层分别压色。
 * 陆战和海战共用；坐标由调用方给，本文件不认识战场。
 */

/** 一盏灯：x、y 是世界坐标（y 已含地势抬升），r 照多远（世界像素），k 多亮（1＝着火的房子） */
export interface FireLight { x: number; y: number; r: number; k: number; seed: number }
/** 世界坐标到画布像素：屏幕 = 世界 × scale + (ox, oy) */
export interface FireCam { scale: number; ox: number; oy: number }

/** 屏幕上多少像素合成一格 */
export const FIRE_CELL = 10;
/** 一帧最多点多少盏，防止整圈木墙一起烧时算不完 */
export const FIRE_MAX = 160;
/** 没有火光的地方压暗多少。士兵本身就暗，再压就看不清兵 */
export const NIGHT_DARK = 0.60;
/** 夜里又下雨下雪，天气自己会再压一层，这里少压一点 */
export const NIGHT_DARK_WET = 0.48;
const NIGHT_RGB = [9, 20, 52] as const;
const WARM_RGB = [255, 138, 48] as const;
const NIGHT_WARM = 0.17;

/**
 * 把灯烤成一张小图（RGBA，不预乘）。night 0～1 是入夜程度，dark 是全黑处的压暗量，glow 是白天的暖色量。
 * 纯计算，自检和离线模拟图直接喂假数据。
 */
export function bakeFireVeil(
    out: Uint8ClampedArray, sum: Float32Array, w: number, h: number,
    lights: readonly FireLight[], cam: FireCam, sec: number, night: number, dark: number, glow: number,
): void {
    sum.fill(0);
    for (const l of lights) {
        const cx = (l.x * cam.scale + cam.ox) / FIRE_CELL - 0.5, cy = (l.y * cam.scale + cam.oy) / FIRE_CELL - 0.5;
        const rx = l.r * cam.scale / FIRE_CELL, ry = rx * 0.62;   // 斜着看地面，光圈是扁的
        if (rx < 0.5 || cx + rx < 0 || cx - rx > w || cy + ry < 0 || cy - ry > h) continue;
        const k = l.k * (0.93 + 0.05 * Math.sin(sec * 7.3 + l.seed) + 0.03 * Math.sin(sec * 13.1 + l.seed * 2.7));
        const x0 = Math.max(0, Math.ceil(cx - rx)), x1 = Math.min(w - 1, Math.floor(cx + rx));
        const y0 = Math.max(0, Math.ceil(cy - ry)), y1 = Math.min(h - 1, Math.floor(cy + ry));
        for (let y = y0; y <= y1; y++) {
            const dy = (y - cy) / ry, dy2 = dy * dy;
            for (let x = x0; x <= x1; x++) {
                const dx = (x - cx) / rx, q = dx * dx + dy2;
                if (q < 1) sum[y * w + x] += k * (1 - q) * (1 - q);
            }
        }
    }
    const shade = night * dark, warm = night * NIGHT_WARM + glow;
    for (let i = 0, n = w * h; i < n; i++) {
        const lit = sum[i] > 0 ? 1 - Math.exp(-1.35 * sum[i]) : 0;
        const a = shade * (1 - 0.95 * lit), b = warm * lit, t = a + b, o = i * 4;
        if (t <= 0) { out[o + 3] = 0; continue; }
        for (let c = 0; c < 3; c++) out[o + c] = (NIGHT_RGB[c] * a + WARM_RGB[c] * b) / t;
        out[o + 3] = t * 255;
    }
}

/** 一块画布的火光层：画东西的时候边画边报灯，最后盖一次 */
export class FireVeil {
    private lights: FireLight[] = [];
    private cv: HTMLCanvasElement | null = null;
    private img: ImageData | null = null;
    private sum = new Float32Array(0);
    /** 这一帧收不收灯；关着美化、晴朗白天都不收 */
    open = false;

    begin(open: boolean): void {
        this.open = open;
        this.lights.length = 0;
    }

    add(x: number, y: number, r: number, k: number, seed = 0): void {
        if (this.open && k > 0.02 && this.lights.length < FIRE_MAX) this.lights.push({ x, y, r, k, seed });
    }

    /** 盖到画布上。ctx 的变换会被临时清掉，cam 要按画布像素给 */
    draw(ctx: CanvasRenderingContext2D, cam: FireCam, sec: number, night: number, dark: number, glow: number): void {
        if (!this.open || (night <= 0 && !this.lights.length)) return;
        const W = ctx.canvas.width, H = ctx.canvas.height;
        const w = Math.ceil(W / FIRE_CELL), h = Math.ceil(H / FIRE_CELL);
        const cv = this.cv ??= document.createElement('canvas');
        const g = cv.getContext('2d');
        if (!g) return;
        if (!this.img || cv.width !== w || cv.height !== h) {
            cv.width = w;
            cv.height = h;
            this.img = g.createImageData(w, h);
            this.sum = new Float32Array(w * h);
        }
        bakeFireVeil(this.img.data, this.sum, w, h, this.lights, cam, sec, night, dark, glow);
        g.putImageData(this.img, 0, 0);
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(cv, 0, 0, w * FIRE_CELL, h * FIRE_CELL);
        ctx.restore();
    }
}

let logs: HTMLCanvasElement | null = null;
/** 营火底下那几根交叉的木柴（预先画好复用） */
export function campfireLogs(): HTMLCanvasElement {
    if (logs) return logs;
    const cv = document.createElement('canvas');
    cv.width = 34;
    cv.height = 18;
    const g = cv.getContext('2d')!;
    g.lineCap = 'round';
    for (const [x0, y0, x1, y1] of [[5, 6, 28, 13], [28, 5, 6, 14], [4, 10, 30, 9], [15, 3, 19, 16]]) {
        for (const [width, color] of [[5, '#1d130c'], [3, '#5b3d25'], [1, '#8a6240']] as const) {
            g.lineWidth = width;
            g.strokeStyle = color;
            g.beginPath();
            g.moveTo(x0, y0);
            g.lineTo(x1, y1);
            g.stroke();
        }
    }
    return logs = cv;
}
