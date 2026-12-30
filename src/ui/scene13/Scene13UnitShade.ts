import { UNIT_SHADE_ALPHA } from '../../systems/tinting/MaskTintPixels';

/**
 * 全场兵的影子合成一层铺在地上（2026-12-29 主人报「特写镜头拉近的时候，影子闪」）。
 * 影子原来烘在各自的兵模里。特写慢动作把前后两帧叠着画，半透明的影子等于画了两遍，每过一帧就深一下；
 * 平时人挤人也叠一层黑一层，还会扫到后排兵身上。
 * 现在影子以满格浓度相加画进同一张画布，加到满格为止，最后整层只按单个影子的浓度压一次。
 * 两帧过渡时前后两张按 1-k 和 k 相加，总浓度不变。
 */

/** 影子层相对屏幕的缩小倍数，影子本来就软，省四分之三的填充 */
const SCALE = 0.5;

/** 取第 frame 帧单独画，影子先垫回脚下（烙尸体用） */
export function drawFrameWithShade(g: CanvasRenderingContext2D, img: CanvasImageSource, frame: number, w: number, h: number): void {
    const shade = (img as { shade?: ImageBitmap }).shade;
    if (shade) {
        g.globalAlpha = UNIT_SHADE_ALPHA / 255;
        g.drawImage(shade, frame * w / 2, 0, w / 2, h / 2, 0, 0, w, h);
        g.globalAlpha = 1;
    }
    g.drawImage(img, frame * w, 0, w, h, 0, 0, w, h);
}

export class UnitShadeLayer {
    private ctx: CanvasRenderingContext2D | null = null;
    private used = false;

    /** 清空并对齐镜头；base 是战场画布当前的变换 */
    begin(w: number, h: number, base: DOMMatrix): void {
        const g = this.ctx ??= document.createElement('canvas').getContext('2d');
        if (!g) return;
        const lw = Math.ceil(w * SCALE), lh = Math.ceil(h * SCALE);
        if (g.canvas.width !== lw || g.canvas.height !== lh) { g.canvas.width = lw; g.canvas.height = lh; }
        else if (this.used) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, lw, lh); }
        this.used = false;
        g.globalCompositeOperation = 'lighter';
        g.setTransform(base.a * SCALE, base.b * SCALE, base.c * SCALE, base.d * SCALE, base.e * SCALE, base.f * SCALE);
    }

    /** 画一个影子；sx、sw、sh 按兵模原图给，影子图长宽各是它的一半 */
    add(shade: ImageBitmap, sx: number, sw: number, sh: number, x: number, y: number, w: number, h: number, alpha: number): void {
        const g = this.ctx;
        if (!g) return;
        g.globalAlpha = alpha;
        g.drawImage(shade, sx / 2, 0, sw / 2, sh / 2, x, y, w, h);
        this.used = true;
    }

    /** 整层铺到战场画布上 */
    flush(ctx: CanvasRenderingContext2D): void {
        const g = this.ctx;
        if (!g || !this.used) return;
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.globalAlpha = UNIT_SHADE_ALPHA / 255;
        ctx.drawImage(g.canvas, 0, 0, g.canvas.width / SCALE, g.canvas.height / SCALE);
        ctx.restore();
    }
}
