// node tools/bake-qin-frontiers.mjs
// 易水取《资治通鉴》秦纪的易水西岸地理；越城岭取秦越战争史载的深山丛林。
// 沿用编年史战略挂点，地形以战术场景尺度取舍。
import { writeFileSync } from 'node:fs';

const size = 120;
const shallowWater = 1;
const wetSand = 2;
const dirt = 3;
const grass = 12;
const deepWater = 23;
const greenOak = 133;
const bamboo = 113;
const dryGrass = 100;

function hill(value, center, radius) {
    return Math.exp(-(((value - center) / radius) ** 2));
}

function yiRiver(x, y, relief) {
    const river = 52 + 10 * hill(x, 35, 23) - 8 * hill(x, 87, 24) + 1.2 * Math.sin(x / 8);
    const side = y < river ? -1 : 1;
    const distance = Math.abs(y - river);
    const shoal = hill(x, 38, 12) + 0.84 * hill(x, 87, 13);
    const halfWidth = 5.6 + 0.55 * Math.sin(x / 10) - 1.15 * shoal;
    const gravelBar = hill(x, side < 0 ? 31 : 88, side < 0 ? 15 : 20);
    const terraceStart = 15 + 8 * hill(x, side < 0 ? 84 : 30, 22);
    const slope = Math.max(0, distance - terraceStart + 1.8 * relief);
    const level = Math.min(3, Math.round((1 - Math.exp(-slope / 15)) * (2.2 + 0.8 * hill(x, 62, 25))));

    if (distance < halfWidth) {
        return [distance < 3.1 - 2.55 * shoal ? deepWater : shallowWater, 0];
    }
    if (distance < halfWidth + 3.7 * gravelBar && gravelBar + 0.25 * relief > 0.4) return [wetSand, 0];
    if (level === 0 && relief < -0.36) return [dirt, 0];
    return [relief > 0.24 && level > 0 ? grass : dryGrass, level];
}

function yuechengling(x, y, relief) {
    const valley = 60 - 14 * hill(x, 30, 20) + 10 * hill(x, 87, 24) + 1.4 * Math.sin(x / 8);
    const north = y < valley;
    const distance = Math.abs(y - valley);
    const spurX = x + (y - valley) * (north ? 0.37 : -0.34);
    const spur = north ? hill(spurX, 57, 15) : hill(spurX, 78, 14);
    const foot = (north ? 11 : 13) - 7 * spur;
    const slope = Math.max(0, distance - foot + 1.2 * relief);
    const ridge = north ? hill(spurX, 87, 17) : hill(spurX, 37, 16);
    const level = Math.min(7, Math.round((1 - Math.exp(-slope / 11)) * (4 + 2.6 * spur + 1.8 * ridge + 0.3 * relief)));
    const track = Math.abs(y - valley + Math.sin(x / 6.9)) < 1.65 + 0.32 * relief;

    if (track) return [dirt, level];
    if (distance > 4.8 && level >= 1 && relief + (level > 2 ? 0.48 : 0.14) > 0.04) {
        return [relief > 0.58 && level <= 4 ? bamboo : greenOak, level];
    }
    return [level >= 3 && relief < -0.48 ? dirt : grass, level];
}

const maps = [
    { event: 'evt_0342', site: 'city_beijing', script: 'YiRiverAncientGeo', year: 226, lat: 39.9, lng: 116.41,
        water: 'yi_river', sample: yiRiver, source: '易水战术地形重建（开阔河谷、浅水段与不连续冲积滩）' },
    { event: 'evt_0352', site: 'city_lingqu', script: 'YuechenglingAncientGeo', year: 218, lat: 25.27, lng: 110.29,
        sample: yuechengling, source: '越城岭战术地形重建（东西错落山脊、常绿林与收窄谷道）' },
];

for (const { event, site, script, year, lat, lng, water, sample, source } of maps) {
    const terrain = new Array(size * size);
    const elev = new Array(size * size);
    const objects = [];
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const relief = 0.59 * Math.sin(x / 6.7 + y / 6.2) + 0.41 * Math.sin(x / 3.9 - y / 5.3);
            const [ground, level] = sample(x, y, relief);
            const cell = x * size + y; // Scene13 转置前的存储布局。
            terrain[cell] = ground;
            elev[cell] = level;
            const scatter = (Math.imul(x + year, 374761393) ^ Math.imul(y, 668265263)) >>> 0;
            if ((ground === greenOak || ground === bamboo || (water && level > 0 && relief > 0.48))
                && scatter % (water ? 29 : 3) === 0) {
                objects.push({ id: 411, name: 'FORTR', kind: '树/灌木', x: y + 0.5, y: x + 0.5,
                    cell, clearW: 0.5, clearH: 0.5, cells: [cell] });
            }
        }
    }
    const map = {
        header: {
            formatVersion: 1, script, seed: year, size, usedSkeleton: true, fixedOrientation: true, preserveElev: true,
            skeleton: { siteId: event, cityId: site, lat, lng, water },
            waterVariant: water ? 'river' : 'none',
        },
        source, width: size, height: size, terrain, elev, objects,
    };
    writeFileSync(new URL(`../public/battlefields/site_${event}.json`, import.meta.url), `${JSON.stringify(map)}\n`);
}
