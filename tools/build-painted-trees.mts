/**
 * 烘焙「油彩地貌」用的小树图集：把 DE 树素材缩小排成一张图，Worker 只取这一张。
 * 树种与季节形态从植物总表（ZONE_PLANTS）和换季表（seasonalDeTree）推出，帧取 VegetationLayer.TREE_METAS 登记的可用帧。
 * 产物：public/world/painted-trees.png ＋ src/map/paintedTreeAtlas.ts
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/build-painted-trees.mts
 */
import fs from 'node:fs';
import sharp from 'sharp';
import { ZONE_PLANTS } from '../src/world/environment/plantCatalog';
import { seasonalDeTree } from '../src/ui/scene13/Scene13DeTrees';

const FRAMES_PER_TREE = 4;
/** 200px 高的 DE 大树在图集里的高度；放到最大一档缩放也够用 */
const SCALE = 52 / 200;

const src = fs.readFileSync('src/map/VegetationLayer.ts', 'utf8');
const metas = new Map<string, { w: number; h: number; frames: number[] }>();
for (const m of src.matchAll(/^\s+([A-Z_]+): \{ boxW: (\d+), boxH: (\d+), anchorX: \d+, anchorY: \d+, frames: \[([\d, ]+)\]/gm)) {
    metas.set(m[1], { w: Number(m[2]), h: Number(m[3]), frames: m[4].split(',').map(Number) });
}
const assets = new Set<string>();
for (const zone of Object.values(ZONE_PLANTS)) for (const [a] of zone.main) for (let s = 0; s < 4; s++) assets.add(seasonalDeTree(a, s, false));

const items: { asset: string; png: Buffer; w: number; h: number }[] = [];
for (const asset of [...assets].sort()) {
    const meta = metas.get(asset);
    const file = `public/SUCAI_NATURE/${asset}/frames.png`;
    if (!meta || !fs.existsSync(file)) { console.error('缺素材或未登记：', asset); process.exitCode = 1; continue; }
    const n = Math.min(FRAMES_PER_TREE, meta.frames.length);
    for (let k = 0; k < n; k++) {
        const f = meta.frames[Math.floor(k * meta.frames.length / n)];
        const cell = await sharp(file).extract({ left: f * meta.w, top: 0, width: meta.w, height: meta.h }).png().toBuffer();
        const { data, info } = await sharp(cell).trim().png().toBuffer({ resolveWithObject: true });
        const w = Math.max(4, Math.round(info.width * SCALE)), h = Math.max(4, Math.round(info.height * SCALE));
        items.push({ asset, png: await sharp(data).resize(w, h, { fit: 'fill', kernel: 'lanczos3' }).png().toBuffer(), w, h });
    }
}
const W = 1024;
let x = 0, y = 0, row = 0;
const place: { input: Buffer; left: number; top: number }[] = [];
const table: Record<string, number[][]> = {};
for (const it of items) {
    if (x + it.w + 1 > W) { x = 0; y += row + 1; row = 0; }
    place.push({ input: it.png, left: x, top: y });
    (table[it.asset] ??= []).push([x, y, it.w, it.h]);
    x += it.w + 1; row = Math.max(row, it.h);
}
const H = y + row;
await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(place).png({ compressionLevel: 9, palette: true, quality: 95 }).toFile('public/world/painted-trees.png');
fs.writeFileSync('src/map/paintedTreeAtlas.ts',
    `/** 自动生成（tools/build-painted-trees.mts），勿手改。每种树的若干帧在 public/world/painted-trees.png 里的 [x, y, 宽, 高]。 */\n`
    + `export const PAINTED_TREE_ATLAS_URL = '/world/painted-trees.png';\n`
    + `export const PAINTED_TREE_ATLAS: Readonly<Record<string, readonly (readonly [number, number, number, number])[]>> = {\n`
    + Object.entries(table).map(([k, v]) => `    ${k}: [${v.map(r => `[${r.join(', ')}]`).join(', ')}],`).join('\n') + `\n};\n`);
console.log(Object.keys(table).length, '种', items.length, '帧', W, H, fs.statSync('public/world/painted-trees.png').size);
