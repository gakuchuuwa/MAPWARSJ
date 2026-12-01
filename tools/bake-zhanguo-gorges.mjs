// node tools/bake-zhanguo-gorges.mjs
// 伊阙取龙门两山夹伊水的地貌；阏与取《史记》所载险狭道路与北山。
// 两图为战术尺度重建，坐标沿用编年史事件。
import { writeFileSync } from 'node:fs';

const size = 120;
const grass = 12;
const dryGrass = 100;
const dirt = 3;
const rock = 40;
const shallowWater = 1;
const deepWater = 23;
const wetBar = 2;

function hill(value, center, radius) {
    return Math.exp(-(((value - center) / radius) ** 2));
}

function yique(x, y, relief) {
    const river = 62 + 8 * hill(y, 28, 23) - 9 * hill(y, 87, 25) + 1.3 * Math.sin(y / 10.5);
    const distance = Math.abs(x - river);
    const west = x < river;
    const throat = hill(y, 58, 20);
    const halfWidth = 3.3 - 0.35 * throat + 0.32 * Math.sin(y / 7);
    const foot = (west ? 21 : 19) - 12 * throat + 2 * Math.sin(y / 9 + (west ? 0.1 : 1.6));
    const ridgeAxis = y + (x - river) * (west ? 0.26 : -0.23);
    const ridge = west ? hill(ridgeAxis, 49, 19) : hill(ridgeAxis, 66, 21);
    const slope = Math.max(0, distance - foot);
    const level = Math.round((1 - Math.exp(-slope / 8.5)) * (3.7 + 2.6 * ridge + 0.32 * relief));

    if (distance < halfWidth) return [distance < 1.35 ? deepWater : shallowWater, 0];
    if (distance < halfWidth + 2.3 && Math.sin(y / 6 + (west ? 0 : 1.9)) + relief * 0.45 > 0.74) return [wetBar, 0];
    if (level >= 2 && (slope < 13.5 + 2 * relief || relief > 0.43)) return [rock, level];
    return [relief < -0.15 ? grass : dryGrass, level];
}

function eyu(x, y, relief) {
    const valley = 64 - 10 * hill(x, 26, 22) + 8 * hill(x, 83, 27) + 1.25 * Math.sin(x / 9);
    const north = y < valley;
    const spurX = x + (y - valley) * (north ? -0.26 : 0.38);
    const northPeak = hill(spurX, 64, 17);
    const southSpur = hill(spurX, 41, 17);
    const foot = north ? 15 - 9 * northPeak : 13 - 6 * southSpur;
    const distance = Math.abs(y - valley);
    const slope = Math.max(0, distance - foot + 1.4 * relief);
    const peak = north ? 3.7 + 3.4 * northPeak : 3.2 + 1.5 * southSpur;
    const level = Math.round((1 - Math.exp(-slope / (north ? 10 : 13))) * (peak + 0.24 * relief));
    const track = Math.abs(y - valley + 0.8 * Math.sin(x / 5.1)) < 2.15 + 0.42 * relief;
    if (track || (level >= 3 && relief > 0.63)) return [dirt, level];
    return [relief > -0.2 ? dryGrass : grass, level];
}

const maps = [
    { event: 'evt_0273', site: 'city_luoyang', script: 'YiqueAncientGeo', year: 293, lat: 34.62, lng: 112.45,
        water: 'yi_river', sample: yique, source: '伊阙战术地形重建（龙门东西两山、伊水与山口外谷地）' },
    { event: 'evt_0299', site: 'city_eyu', script: 'EyuAncientGeo', year: 269, lat: 36.487, lng: 113.381,
        sample: eyu, source: '阏与战术地形重建（狭谷土径与北侧高地）' },
];

for (const { event, site, script, year, lat, lng, water, sample, source } of maps) {
    const terrain = new Array(size * size);
    const layer = new Array(size * size).fill(-1);
    const elev = new Array(size * size);
    const objects = [];

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const relief = 0.64 * Math.sin(x / 6.4 + y / 5.7) + 0.36 * Math.sin(x / 3.4 - y / 4.9);
            const [ground, level] = sample(x, y, relief);
            const cell = x * size + y; // Scene13 转置前的存储布局。
            terrain[cell] = ground;
            elev[cell] = level;
            if (ground === rock) layer[cell] = rock;
            const scatter = (Math.imul(x + year, 374761393) ^ Math.imul(y, 668265263)) >>> 0;
            if (level > 0 && relief < -0.22 && ground !== rock && scatter % 15 === 0) {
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
        source,
        width: size,
        height: size,
        terrain,
        layer,
        elev,
        objects,
    };
    writeFileSync(new URL(`../public/battlefields/site_${event}.json`, import.meta.url), `${JSON.stringify(map)}\n`);
}
