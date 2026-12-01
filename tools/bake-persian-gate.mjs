// node tools/bake-persian-gate.mjs
// 波斯门专用战术底图。参照 Tang-e Meyran 战址说的谷道收束、转弯与夹谷高坡，
// 保留既有战场坐标。地形作战术尺度重建，现地照片用于参照形态与季节。
// https://www.livius.org/articles/battle/persian-gate-330-bce/
import { writeFileSync } from 'node:fs';

const size = 120;
const terrain = new Array(size * size);
const layer = new Array(size * size).fill(-1);
const elev = new Array(size * size);
const objects = [];

const dirt = 3;
const grass = 9;
const rock = 40;
const snow = 73;
const shallows = 1;

function sample(x, y) {
    let hash = Math.imul(x, 374761393) + Math.imul(y, 668265263) + 330;
    hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
    return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

function mix(a, b, weight) {
    return a + (b - a) * weight;
}

function smooth(value) {
    const t = Math.min(1, Math.max(0, value));
    return t * t * (3 - 2 * t);
}

function noise(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const u = smooth(x - ix);
    const v = smooth(y - iy);
    return mix(mix(sample(ix, iy), sample(ix + 1, iy), u),
        mix(sample(ix, iy + 1), sample(ix + 1, iy + 1), u), v) - 0.5;
}

function hill(value, center, radius) {
    return Math.exp(-(((value - center) / radius) ** 2));
}

for (let x = 0; x < size; x++) {
    const bend = 59 + 9 * hill(x, 42, 20) - 7 * hill(x, 98, 17) + 2 * noise(x / 14, 8);
    const neck = hill(x, 71, 14);
    const northBank = bend - (17 - 12 * neck + 1.8 * noise(x / 9, 12));
    const southBank = bend + (19 - 12 * neck + 2.2 * noise(x / 8, 25));
    const stream = bend + 2.8 + 2 * noise(x / 12, 19);

    for (let y = 0; y < size; y++) {
        const isNorth = y < bend;
        const slopeDistance = Math.max(0, isNorth ? northBank - y : y - southBank);
        const spurX = x + (y - bend) * 0.21 + 5 * noise(x / 19, y / 16);
        const spurs = isNorth
            ? hill(spurX, 28, 9) + 1.3 * hill(spurX, 70, 11) + 0.7 * hill(spurX, 105, 14)
            : 0.8 * hill(spurX, 19, 11) + hill(spurX, 52, 10) + 1.2 * hill(spurX, 89, 12);
        const relief = noise(x / 10, y / 8) + 0.34 * noise(x / 3.7, y / 4.7);
        const rise = 1 - Math.exp(-slopeDistance / (isNorth ? 12 : 16));
        const level = Math.max(0, Math.min(6, Math.round(rise * (5 + spurs + 1.6 * relief))));
        const wet = Math.abs(y - stream) < 1.2;
        const snowy = level >= 2 && level + 5 * noise(x / 7, y / 7) + 1.3 * relief > 4.5;
        const onTrack = Math.abs(y - bend + 1.7) < 1.7;
        const cell = x * size + y; // Scene13 转置前的存储布局。
        elev[cell] = wet ? 0 : level;
        terrain[cell] = wet ? shallows : snowy ? snow : level >= 2 ? rock : onTrack || relief < 0.12 ? dirt : grass;
        if (!wet && level >= 2) layer[cell] = rock;

        if (!wet && level >= 2 && !snowy && sample(x, y) < 0.055) {
            objects.push({ id: 623, name: 'ROCKX', kind: '岩石', x: y + 0.5, y: x + 0.5,
                cell, clearW: 0.5, clearH: 0.5, cells: [cell] });
        }
    }
}

const map = {
    header: {
        formatVersion: 1,
        script: 'PersianGateAncientGeo',
        seed: 330,
        theme: 'palaearctic_middle_east_highland',
        size,
        usedSkeleton: true,
        fixedOrientation: true,
        preserveElev: true,
        customMountains: [
            { gx: 66, gy: 43, scale: 1.35 },
            { gx: 75, gy: 79, scale: 1.4, flip: true },
        ],
        skeleton: { siteId: 'bf_bosimen', lat: 30.7083, lng: 51.5986, water: 'meyran_brook' },
        waterVariant: 'river',
    },
    source: '波斯门战术地形重建（Tang-e Meyran 战址说，宽谷入口、曲折隘道、两侧岩脊与冬季坡地残雪）',
    width: size,
    height: size,
    terrain,
    layer,
    elev,
    objects,
};

writeFileSync(new URL('../public/battlefields/site_bf_bosimen.json', import.meta.url), `${JSON.stringify(map)}\n`);
