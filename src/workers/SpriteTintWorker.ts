import { splitUnitShade, tintMaskPixels } from '../systems/tinting/MaskTintPixels';

self.onmessage = async (event: MessageEvent) => {
    const { id, sprite, mask, tint, weakCoverage, extraTint, knownWeak, splitShade } = event.data;
    try {
        const canvas = new OffscreenCanvas(sprite.width, sprite.height);
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
        ctx.drawImage(sprite, 0, 0);
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const maskCanvas = new OffscreenCanvas(mask.width, mask.height);
        const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true })!;
        maskCtx.drawImage(mask, 0, 0);
        const maskPixels = maskCtx.getImageData(0, 0, mask.width, mask.height);
        const weak = tintMaskPixels(pixels.data, maskPixels.data, tint, weakCoverage, extraTint, knownWeak);
        // 必须在染色之后拆：染色要按带影子的原图判断势力色够不够显眼
        const cut = splitShade ? splitUnitShade(pixels.data, canvas.width, canvas.height) : null;
        ctx.putImageData(pixels, 0, 0);
        const bitmap = canvas.transferToImageBitmap();
        const shade = cut ? await createImageBitmap(new ImageData(cut.data, cut.w, cut.h)) : undefined;
        self.postMessage({ id, bitmap, weak, shade }, { transfer: shade ? [bitmap, shade] : [bitmap] });
    } catch (error) {
        self.postMessage({ id, error: String(error) });
    } finally {
        sprite.close();
        mask.close();
    }
};
