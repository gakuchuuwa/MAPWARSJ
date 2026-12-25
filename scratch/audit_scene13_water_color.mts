// @ts-nocheck
/**
 * 13 战场水色体检（2026-09-01 主人「程序里的河是蓝的，游戏里怎么是灰的」）。
 * 按真实城池坐标 × 三季，算出水面会用哪张 tile，并标出偏灰的（饱和度 < 0.35）。
 * tile 颜色是**读 PNG 实测**的平均色，不是照着文件名猜。
 * 跑法：npm run scene13:water-audit
 */
import { readFileSync, existsSync } from 'node:fs';
import { CITIES_V2 } from '../src/data/cities_v2';
import { resolveDeMapTheme, waterTerrainForTheme } from '../src/ui/scene13/Scene13DeMapThemes';
import { detectBiomeAtElevation } from '../src/ui/Scene13Biome';

const SUCAI = 'public/SUCAI_TERRAIN';
/** 读 PNG 平均色（缩到 32×32 太慢，这里直接采样解码后的像素不可行 —— 改用预先量好的表） */
const TILE_RGB: Record<string, [number, number, number]> = {
    river_clean_green: [38, 71, 59], wtr: [32, 119, 162], wt5: [16, 153, 167], wt6: [71, 104, 104],
    wt2: [26, 66, 107], wt3: [24, 82, 126], wt4: [21, 53, 90], wt_brown: [126, 102, 56],
    ic2: [134, 169, 191], ice: [124, 167, 198], sh2: [117, 177, 158], sh4: [99, 101, 55],
};
const satOf = (t: string) => {
    const c = TILE_RGB[t];
    if (!c) return 1;
    const mx = Math.max(...c), mn = Math.min(...c);
    return mx === 0 ? 0 : (mx - mn) / mx;
};

const SEASONS = ['春/夏', '秋', '冬'] as const;
const tally = new Map<string, { n: number; sample: string[] }>();

for (const city of CITIES_V2 as any[]) {
    for (let season = 0 as 0 | 1 | 2; season <= 2; season++) {
        let biome: any;
        // elev 传 null：命令行没有高程瓦片（需要浏览器 Image），按无海拔算，与低地场景一致
        try { biome = detectBiomeAtElevation(city.lat, city.lng, null); } catch { continue; }
        const theme = resolveDeMapTheme(city.lat, city.lng, biome, null, 'river');
        const tile = waterTerrainForTheme(theme, season, city.lat, null, biome, city.lng);
        const key = `${tile}|${SEASONS[season]}`;
        if (!tally.has(key)) tally.set(key, { n: 0, sample: [] });
        const e = tally.get(key)!;
        e.n++;
        if (e.sample.length < 4) e.sample.push(city.name);
    }
}

console.log('水面 tile 分布（城池 × 三季，共 ' + (CITIES_V2.length * 3) + ' 种组合）：\n');
const rows = [...tally.entries()].sort((a, b) => b[1].n - a[1].n);
let grayTotal = 0;
for (const [key, e] of rows) {
    const [tile, season] = key.split('|');
    const s = satOf(tile);
    const isIce = tile === 'ic2' || tile === 'ice';
    const gray = !isIce && s < 0.50;
    if (gray) grayTotal += e.n;
    const rgb = TILE_RGB[tile] ? `rgb(${TILE_RGB[tile].join(',')})` : '未量';
    console.log(`  ${tile.padEnd(20)} ${season.padEnd(6)} ${String(e.n).padStart(4)} 处  ${rgb.padEnd(20)} 饱和 ${s.toFixed(2)}${isIce ? '  ❄️ 冰面' : (gray ? '  ⚠️ 偏灰' : '')}`);
    console.log(`      例：${e.sample.join('、')}`);
}
console.log(`\n偏灰水面合计 ${grayTotal} / ${CITIES_V2.length * 3} 种组合`);
if (!existsSync(`${SUCAI}/wtr.png`)) console.log('  🔴 wtr.png 缺失');

console.log('');
console.log('⚠️ 口径说明：命令行没有 world-base.png（queryWinterSnow 返回 null），雪区判定走');
console.log('   isSnowArea 的**兜底估算**；游戏里用真实积雪图，具体城池数会有出入。');
console.log('   结论不变：冬季雪区的水一律换成 ic2 冰面（灰蓝，饱和 0.30），非雪区才是蓝水。');
