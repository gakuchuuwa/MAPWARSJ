/**
 * 基辅罗斯纹章 RURIK_TRIDENT：弗拉基米尔大公银币上的留里克三叉戟（2026-12-29 重画，旧版直笔画看着像汉字）。
 * 出图 public/emblem-flags/RURIK_TRIDENT_{w|b}.png，4 帧 × 6 朝向，单格 128×160；末尾另出一张对照样图。
 * 用法：node tools/bake-rurik-emblem.mjs [样图路径]
 */
import sharp from 'sharp';

const CW = 128, CH = 160, COLS = 4, ROWS = 6;
/** 每行图案中心（格内像素），与其他纹章同一套位置 */
const REF = 'public/emblem-flags/POLOTSK_RURIK_IZYASLAV_TAMGA_w.png';
/** 每行倾斜：2、3 行向左倒，5、6 行向右倒 */
const SHEAR = [0, 0.13, 0.13, 0, -0.13, -0.13];
const H = 60, VB_W = 104, VB_H = 134;

/** 实心部分：两侧刀形戟齿、中间矛形戟齿；空心部分：交织的底座 */
const SOLID = [
    'M8,6 C24,20 32,38 32,66 L32,74 L8,74 Z',
    'M96,6 C80,20 72,38 72,66 L72,74 L96,74 Z',
    'M52,4 C61,18 60,34 57,52 L57,74 L47,74 L47,52 C44,34 43,18 52,4 Z',
];
const LINES = [
    'M12,70 V104 H92 V70',
    'M52,60 C50,78 40,86 28,86 M52,60 C54,78 64,86 76,86',
    'M34,104 C36,116 44,122 52,128 C60,122 68,116 70,104 M52,84 V126',
];
const svg = (fill, edge) => {
    const solid = SOLID.map(d => `<path d="${d}"/>`).join(''), lines = LINES.map(d => `<path d="${d}"/>`).join('');
    return `<g stroke-linejoin="round" stroke-linecap="round">
      <g fill="${edge}" stroke="${edge}" stroke-width="9">${solid}</g><g fill="none" stroke="${edge}" stroke-width="16">${lines}</g>
      <g fill="${fill}" stroke="none">${solid}</g><g fill="none" stroke="${fill}" stroke-width="7.5">${lines}</g></g>`;
};

/** 参照图每一格图案的中心 */
async function centers() {
    const { data, info } = await sharp(REF).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const out = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        let x0 = CW, x1 = 0, y0 = CH, y1 = 0;
        for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
            if (data[((r * CH + y) * info.width + c * CW + x) * 4 + 3] <= 40) continue;
            x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
        out.push([c * CW + (x0 + x1) / 2, r * CH + (y0 + y1) / 2]);
    }
    return out;
}

const pos = await centers(), k = H / VB_H;
for (const [name, fill, edge] of [['w', '#f8f8f4', '#111111'], ['b', '#111111', '#f8f8f4']]) {
    const g = pos.map(([x, y], i) => `<g transform="translate(${x},${y}) matrix(1,0,${SHEAR[Math.floor(i / COLS)]},1,0,0) scale(${k}) translate(${-VB_W / 2},${-VB_H / 2})">${svg(fill, edge)}</g>`).join('');
    await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${CW * COLS}" height="${CH * ROWS}">${g}</svg>`)).png({ compressionLevel: 9 }).toFile(`public/emblem-flags/RURIK_TRIDENT_${name}.png`);
}

const preview = process.argv[2];
if (preview) {
    const cells = [];
    for (const [i, f] of ['emblem-flags/RURIK_TRIDENT_w', 'emblem-flags/RURIK_TRIDENT_b', 'emblem-flags/POLOTSK_RURIK_IZYASLAV_TAMGA_w', 'culture-emblems/faction/slavs_w'].entries()) {
        const cell = await sharp(`public/${f}.png`).extract({ left: 0, top: 4 * CH, width: 110, height: 100 }).png().toBuffer();
        cells.push({ input: cell, left: i * 110, top: 0 }, { input: await sharp(cell).resize(330, 300).png().toBuffer(), left: i * 330, top: 110 });
    }
    await sharp({ create: { width: 1320, height: 420, channels: 3, background: '#B08A2E' } }).composite(cells).png().toFile(preview);
}
