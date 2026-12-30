/**
 * 生成 public/world/modern-reservoirs.json：Natural Earth 10m 湖泊里的现代水库外圈（公有领域）。
 * 用法：npx tsx tools/build-modern-reservoirs.mts <ne_10m_lakes.geojson 路径>
 * 源：https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_lakes.geojson
 */
import { readFileSync, writeFileSync } from 'node:fs';

/** Natural Earth 标成水库、其实是筑坝抬高水位的天然湖：古代就有，保留 */
const NATURAL = new Set([
    'Lake Zaysan', 'Lake Habbaniyah', 'Lake Kovdozero', 'Lake Imandra', 'Ondozero', 'Koitere', 'Rikkavesi', "Lake Il'Men'", 'Oulujärvi', 'Kemijärvi',
    'Umbozero Lake', 'Akkajaure', 'Stora Lulevatten', 'Mjøsa', 'Ozero Kubenskoye',
    'Lac Low', 'Southern Indian Lake', 'Cedar Lake', 'Sipiwesk Lac', 'Umfreville Lake', 'Lac Seul', 'Lake Abitibi', 'Lac Saint-Jean', 'Lac Bermen',
    'Lower Arrow Lake', 'Upper Arrow Lake', 'Lake Chelan', 'Lake Pukaki', 'Lake Manapouri', 'Lake Te Anau', 'Lake Hawea', 'Lake Coleridge',
    'Lake Waikaremoana', 'Lake Monowai', 'Lake Pedder',
]);
/** Natural Earth 外圈没画全的人工湖，补一个大圈 [lng, lat]：圈内除河道外全是现代水面，河道另由河流中心线画出 */
const EXTRA: { name: string; ring: [number, number][] }[] = [
    // 纳赛尔湖的阿拉基干谷支汊（1964 年阿斯旺高坝截流后淹出）与图什卡诸湖（1998 年起溢洪形成）；北界止于高坝
    { name: '纳赛尔湖支汊与图什卡诸湖', ring: [[29.8, 23.95], [34.6, 23.95], [34.6, 21.6], [29.8, 21.6]] },
    // 法尤姆西南的拉扬洼地两湖（1973 年起引农田排水灌成，古代是干洼地）；北界止于天然的加龙湖以南
    { name: '拉扬洼地两湖', ring: [[30.27, 29.32], [30.6, 29.32], [30.6, 29.03], [30.27, 29.03]] },
    // 迪亚巴克尔西北的底格里斯河上游水库（1997 年蓄水）；西界让开天然的哈扎尔湖
    { name: '克拉尔克兹与底格里斯水库', ring: [[39.65, 38.45], [40.25, 38.45], [40.25, 38], [39.65, 38]] },
    // 沙拉瓦蒂河（1964 年蓄水）；西界不到海岸
    { name: '林加纳马基水库', ring: [[74.68, 14.25], [75.15, 14.25], [75.15, 13.65], [74.68, 13.65]] },
    // 安加拉河（1974 年起蓄水）的南段
    { name: '乌斯季伊利姆斯克水库南段', ring: [[100.9, 57.3], [102.7, 57.3], [102.7, 56.6], [100.9, 56.6]] },
];
const src = process.argv[2];
if (!src) throw new Error('缺少 ne_10m_lakes.geojson 路径');
const TOL = 0.004;   // 约 400 米，ZOOM 9 不到两个像素
type P = [number, number];
const simplify = (pts: P[]): P[] => {
    const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const stack: [number, number][] = [[0, pts.length - 1]];
    while (stack.length) {
        const [a, b] = stack.pop()!; let best = 0, at = -1;
        const dx = pts[b][0] - pts[a][0], dy = pts[b][1] - pts[a][1], len = Math.hypot(dx, dy);
        for (let i = a + 1; i < b; i++) {
            const d = len < 1e-9 ? Math.hypot(pts[i][0] - pts[a][0], pts[i][1] - pts[a][1]) : Math.abs((pts[i][0] - pts[a][0]) * dy - (pts[i][1] - pts[a][1]) * dx) / len;
            if (d > best) { best = d; at = i; }
        }
        if (best > TOL) { keep[at] = 1; stack.push([a, at], [at, b]); }
    }
    return pts.filter((_, i) => keep[i]);
};
const rings: number[][] = [], kept: string[] = [];
let used = 0;
for (const f of JSON.parse(readFileSync(src, 'utf8')).features) {
    const p = f.properties;
    if (p.featurecla !== 'Reservoir') continue;
    if (NATURAL.has(p.name)) { kept.push(p.name); continue; }
    used++;
    for (const poly of (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as P[][][]) {
        const r = simplify(poly[0]);
        if (r.length >= 4) rings.push(r.flatMap(c => [+c[0].toFixed(3), +c[1].toFixed(3)]));
    }
}
for (const e of EXTRA) rings.push([...e.ring, e.ring[0]].flat());
writeFileSync('public/world/modern-reservoirs.json', JSON.stringify({ note: 'Natural Earth 10m lakes（公有领域）里的现代水库外圈；由 tools/build-modern-reservoirs.mts 生成', rings }));
console.log(`水库 ${used} 座、外圈 ${rings.length} 个、顶点 ${rings.reduce((n, r) => n + r.length / 2, 0)}；保留天然湖 ${kept.length} 个（名单 ${NATURAL.size} 个）：${kept.join('、')}`);
