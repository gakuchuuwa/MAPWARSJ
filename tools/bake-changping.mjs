// node tools/bake-changping.mjs
// 《水经注》卷九记丹水自长平北山南流；地形按战术画面取景，沿用现有战场坐标。
import { writeFileSync } from 'node:fs';

const size = 120;
const terrain = new Array(size * size);
const elev = new Array(size * size);
const objects = [];
const shallowWater = 1;
const wetBar = 2;
const grass = 12;
const deepWater = 23;
const dryGrass = 100;
const earth = 3;

function hill(value, center, radius) {
    return Math.exp(-(((value - center) / radius) ** 2));
}

for (let y = 0; y < size; y++) {
    const river = 60 - 11 * hill(y, 35, 22) + 9 * hill(y, 92, 24) + 1.2 * Math.sin(y / 6.7);
    const westSlope = river - 15 - 7 * hill(y, 78, 22) + 5 * hill(y, 30, 14);
    const eastSlope = river + 19 + 8 * hill(y, 35, 21) - 7 * hill(y, 88, 17);

    for (let x = 0; x < size; x++) {
        const west = x < river;
        const relief = Math.sin(x / 7.6 + y / 8.1) + 0.6 * Math.sin(x / 3.6 - y / 5.3);
        const distance = Math.abs(x - river);
        // 保持河心横跨渲染器的平滑宽度，窄段也能连成一条水道。
        const halfWidth = 2.75 + 0.35 * Math.sin(y / 6) + 0.45 * hill(y, 72, 16);
        const slope = Math.max(0, west ? westSlope - x : x - eastSlope);
        const spurY = y + (x - river) * (west ? 0.24 : -0.19);
        const ridges = west
            ? 1.2 * hill(spurY, 20, 17) + 2.3 * hill(spurY, 55, 12) + 1.5 * hill(spurY, 101, 19)
            : 1.4 * hill(spurY, 31, 12) + 2.5 * hill(spurY, 84, 19);
        const level = Math.max(0, Math.round((1 - Math.exp(-slope / 13)) * (2.7 + ridges + 0.34 * relief)));
        // 🔴 [2026-12-02 主人令「旋转90度，现在两军是南北对峙，河也是南北流淌，不符合历史」] 整张图转 90 度后存。
        const cell = y * size + (size - 1 - x);
        const onBar = distance < halfWidth + 2.4 && Math.sin(y / 5.8 + (west ? 1 : -0.8)) + 0.45 * relief > 0.45;

        elev[cell] = level;
        if (distance < halfWidth) terrain[cell] = distance < 0.9 ? deepWater : shallowWater;
        else if (onBar) terrain[cell] = wetBar;
        else terrain[cell] = level >= 3 && relief > 0.8 ? earth : relief > -0.12 ? dryGrass : grass;

        const scatter = (Math.imul(x + 260, 374761393) ^ Math.imul(y, 668265263)) >>> 0;
        if (distance > 6 && level >= 1 && relief < -0.3 && scatter % 19 === 0) {
            objects.push({ id: 411, name: 'FORTR', kind: '树/灌木', x: size - 1 - x + 0.5, y: y + 0.5,
                cell, clearW: 0.5, clearH: 0.5, cells: [cell] });
        }
    }
}

const siteId = 'bf_changping';
const map = {
    header: {
        formatVersion: 1,
        script: 'ChangpingAncientGeo',
        seed: 260,
        size,
        usedSkeleton: true,
        fixedOrientation: true,
        preserveElev: true,
        skeleton: { siteId, lat: 35.84, lng: 112.92, water: 'dan_river' },
        waterVariant: 'river',
    },
    source: '长平战术地形重建（丹水河谷、错落丘脊、零散冲积浅滩）',
    width: size,
    height: size,
    terrain,
    elev,
    objects,
};

writeFileSync(new URL(`../public/battlefields/site_${siteId}.json`, import.meta.url), `${JSON.stringify(map)}\n`);
