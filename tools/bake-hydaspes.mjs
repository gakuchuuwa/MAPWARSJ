// node tools/bake-hydaspes.mjs
// 阿里安《亚历山大远征记》V.11–15：河弯与林岛、登陆浅汊、岸边泥地、波鲁斯列阵的坚实沙地。
// 地貌按战术尺度取舍，沿用现有战场坐标。
import { writeFileSync } from 'node:fs';

const size = 120;
const terrain = new Array(size * size);
const elev = new Array(size * size);
const objects = [];
const shallows = 1;
const sand = 2;
const forest = 10;
const water = 23;
const mud = 76;
const dryGrass = 100;

function bell(value, center, radius) {
    return Math.exp(-(((value - center) / radius) ** 2));
}

for (let y = 0; y < size; y++) {
    const riverAxis = 31 + 9 * bell(y, 46, 25) - 5 * bell(y, 92, 29) + 1.25 * Math.sin(y / 10);
    const halfWidth = 12 + 2.8 * bell(y, 58, 21) + 0.9 * Math.sin(y / 12 + 1.3);
    const westBank = riverAxis - halfWidth + 0.8 * Math.sin(y / 4.4);
    const eastBank = riverAxis + halfWidth + 0.9 * Math.sin(y / 5.3 + 0.8);

    for (let x = 0; x < size; x++) {
        const texture = 0.6 * Math.sin(x / 6.9 + y / 7.3) + 0.4 * Math.sin(x / 4.8 - y / 8.6);
        const woodedIsland = Math.hypot((x - riverAxis - 2) / 5.6, (y - 51) / 15) < 1 + 0.14 * texture;
        const landingIsland = Math.hypot((x - eastBank + 8.1) / 3.1, (y - 77) / 7.6) < 1 + 0.12 * texture;
        const wet = x > westBank && x < eastBank && !woodedIsland && !landingIsland;
        const bankDistance = Math.min(Math.abs(x - westBank), Math.abs(x - eastBank));
        const shallowBranch = bankDistance < 2.2 || (Math.abs(y - 77) < 10 && x > eastBank - 5.2);
        const woodedHeadland = x <= westBank && Math.hypot((x - westBank + 4) / 7, (y - 48) / 16) < 1 + 0.13 * texture;
        const isForest = woodedHeadland || woodedIsland;
        const index = x * size + y; // Scene13 转置前的存储布局。

        if (wet) terrain[index] = shallowBranch ? shallows : water;
        else if (isForest) terrain[index] = forest;
        else if (landingIsland || bankDistance < 1.25 + 0.6 * texture) terrain[index] = sand;
        else terrain[index] = bankDistance < 5 + 3 * texture ? mud : dryGrass;

        // 东岸列阵地保持连贯平坦；上游西岸林地略高于河滩。
        elev[index] = woodedHeadland && bankDistance >= 4 ? 1 : 0;
        const scatter = (Math.imul(x + 326, 374761393) ^ Math.imul(y, 668265263)) >>> 0;
        if (isForest && scatter % 13 < 4) {
            objects.push({ id: 411, name: 'FORTR', kind: '树/灌木', x: y + 0.5, y: x + 0.5,
                cell: index, clearW: 0.5, clearH: 0.5, cells: [index] });
        }
    }
}

const siteId = 'bf_haidasipaisihe';
const map = {
    header: {
        formatVersion: 1,
        script: 'HydaspesAncientGeo',
        seed: 326,
        size,
        usedSkeleton: true,
        fixedOrientation: true,
        preserveElev: true,
        skeleton: { siteId, lat: 32.9158, lng: 73.7129, water: 'hydaspes_river' },
        waterVariant: 'river',
    },
    source: '海达斯佩斯河战术地形重建（河弯、林岛、东岸浅汊与阵地沙原）',
    width: size,
    height: size,
    terrain,
    elev,
    objects,
};

writeFileSync(new URL(`../public/battlefields/site_${siteId}.json`, import.meta.url), `${JSON.stringify(map)}\n`);
