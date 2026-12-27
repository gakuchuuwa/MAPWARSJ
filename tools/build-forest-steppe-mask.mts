/**
 * 把北半球各「森林草原」（林子成块、草地相间）的天然林占比烘进战略森林掩膜的 B 通道（R = 群系编号、G = 树冠密度，原样不动）。
 *
 * RESOLVE 2017 的群系只有「林」和「草原」两档，夹在中间的森林草原被硬分到两头：
 *   · 东欧、松辽平原、匈牙利大平原归在温带阔叶林，照群系画会成连绵密林；
 *   · 漠北、达斡尔、南西伯利亚、西西伯利亚归在草原，照群系画会一棵树没有。
 * B = 0 不在带内；1–255 = 天然林占几成 × 255，从挨着草原一侧到挨着密林一侧，按到两侧的距离比在 share 两端之间过渡。
 *
 * share 的来历：东欧一档有出处（《乌克兰百科全书》：原先约四分之一到三分之一是林，偏西更多）；
 * 其余只有定性记载（松辽主体以草原为主、漠北林在阴坡、西西伯利亚是桦树小林、匈牙利大平原是疏林草原），数字是据此估的。
 *
 * 用法：npx tsx tools/build-forest-steppe-mask.mts   （从 UNEP-WCMC 的 RESOLVE 公开服务取边界，CC BY 4.0）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

type Pt = [number, number];
const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public/world/strategic-forest-mask.png');
const SERVICE = 'https://data-gis.unep-wcmc.org/server/rest/services/Bio-geographicalRegions/Resolve_Ecoregions/MapServer/0/query';
/** 天然有林的群系（与 forestModel.POTENTIAL_BY_RESOLVE_BIOME 同表） */
const FOREST_BIOMES = new Set([1, 2, 3, 4, 5, 6, 12, 14]);

/** 第聂伯河右岸：RESOLVE 划给了生态区 654「中欧混交林」，按《乌克兰百科全书》「森林带」「草原」两条的界线补进。
 *  北界卢茨克—日托米尔—基辅，南到草原群系边缘；西到兹布鲁奇河，不含摩尔多瓦科德里林区 */
const RIGHT_BANK: Pt[] = [[26, 50.65], [28.66, 50.25], [30.5, 50.45], [34.5, 50.6], [34.5, 46.5], [29.3, 46.5], [29.3, 47.8], [26, 47.8]];
/** 匈牙利大平原：多瑙河以东、北山地以南、外西凡尼亚山麓以西、贝尔格莱德以北（生态区 674 还含丘陵山地，不能整块用） */
const GREAT_PLAIN: Pt[] = [[19.0, 47.55], [20.0, 47.75], [20.9, 48.0], [21.8, 48.25], [22.6, 47.9], [22.0, 47.2], [21.7, 46.5], [21.5, 45.8], [21.3, 45.1], [20.5, 44.85], [19.6, 45.2], [18.9, 45.7], [18.9, 46.6]];

const REGIONS: readonly { name: string; eco?: number; extra?: Pt[]; share: readonly [number, number] }[] = [
    { name: '东欧森林草原', eco: 661, extra: RIGHT_BANK, share: [.16, .42] },
    { name: '匈牙利大平原', extra: GREAT_PLAIN, share: [.12, .32] },
    { name: '松辽平原', eco: 673, share: [.04, .32] },
    { name: '西西伯利亚森林草原', eco: 731, share: [.06, .34] },
    { name: '南西伯利亚森林草原', eco: 738, share: [.08, .38] },
    { name: '达斡尔森林草原', eco: 726, share: [.06, .36] },
    { name: '色楞格—鄂尔浑森林草原', eco: 737, share: [.08, .34] },
];

const load = async (id: number): Promise<Pt[][]> => {
    const url = `${SERVICE}?where=ECO_ID%3D${id}&outFields=ECO_NAME&returnGeometry=true&outSR=4326&maxAllowableOffset=0.02&geometryPrecision=3&f=json`;
    const rings = ((await (await fetch(url, { signal: AbortSignal.timeout(40000) })).json()) as any).features.flatMap((f: any) => f.geometry.rings);
    if (rings.length === 0) throw new Error(`没取到生态区 ${id} 的边界`);
    return rings;
};
const inside = (rings: Pt[][], x: number, y: number): boolean => {
    let c = false;
    for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const [ax, ay] = r[i], [bx, by] = r[j];
        if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) c = !c;
    }
    return c;
};

const shapes = await Promise.all(REGIONS.map(async (g) => ({ eco: g.eco ? await load(g.eco) : [], extra: g.extra ? [g.extra] : [] })));
const { data, info } = await sharp(FILE).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info, step = 360 / W;
for (let i = 2; i < data.length; i += 3) data[i] = 0;

/** 每格属于第几个地区（-1 = 不在带内） */
const owner = new Int8Array(W * H).fill(-1);
const cells: Pt[][] = REGIONS.map(() => []);
shapes.forEach(({ eco, extra }, g) => {
    const all = [...eco, ...extra].flat();
    const lngs = all.map((p) => p[0]), lats = all.map((p) => p[1]);
    const x0 = Math.floor((Math.min(...lngs) + 180) / step), x1 = Math.ceil((Math.max(...lngs) + 180) / step);
    const y0 = Math.floor((90 - Math.max(...lats)) / step), y1 = Math.ceil((90 - Math.min(...lats)) / step);
    for (let y = y0; y <= y1; y++) for (let x = x0; x < Math.min(W, x1 + 1); x++) {
        const o = y * W + x, lat = 90 - (y + .5) * step, lng = (x + .5) * step - 180;
        if (owner[o] >= 0) continue;
        // 手画的补充区只收本来算林的格子，草原照旧是草原
        if (!inside(eco, lng, lat) && !(FOREST_BIOMES.has(data[o * 3]) && inside(extra, lng, lat))) continue;
        owner[o] = g; cells[g].push([x, y]);
    }
});
// 边界上夹着的零星单格（林中草甸、草原孤林）不当边界：取第 4 近的距离
const near = (list: Pt[], x: number, y: number, kx: number): number => {
    const best = [99, 99, 99, 99];
    for (const [a, b] of list) {
        let d = Math.hypot((a - x) * kx, b - y);
        for (let i = 0; i < 4; i++) if (d < best[i]) { const t = best[i]; best[i] = d; d = t; }
    }
    return best[3];
};
REGIONS.forEach((g, id) => {
    const seen = new Set<number>(), forest: Pt[] = [], steppe: Pt[] = [];
    for (const [x, y] of cells[id]) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const o = (y + dy) * W + x + dx;
        if (owner[o] >= 0 || seen.has(o)) continue;
        seen.add(o); (FOREST_BIOMES.has(data[o * 3]) ? forest : steppe).push([x + dx, y + dy]);
    }
    let sum = 0;
    for (const [x, y] of cells[id]) {
        const kx = Math.cos((90 - (y + .5) * step) * Math.PI / 180), df = near(forest, x, y, kx), ds = near(steppe, x, y, kx);
        const v = g.share[0] + (g.share[1] - g.share[0]) * ds / (ds + df);
        sum += v; data[(y * W + x) * 3 + 2] = Math.max(1, Math.round(255 * v));
    }
    console.log(`${g.name}：${cells[id].length} 格，平均林占 ${(sum / Math.max(1, cells[id].length) * 100).toFixed(0)}%`);
});
const png = await sharp(data, { raw: { width: W, height: H, channels: 3 } }).png({ compressionLevel: 9 }).toBuffer();
fs.writeFileSync(FILE, png);
console.log(`掩膜 ${(png.length / 1024).toFixed(0)}KB`);
