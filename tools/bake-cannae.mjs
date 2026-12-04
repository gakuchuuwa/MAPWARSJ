// node tools/bake-cannae.mjs
// 古河道和滩岸为战术尺度复原。地貌参照波利比乌斯《通史》3.110–114 和 Mahaney (2024), 10.24425/sq.2023.148037。
import { writeFileSync } from 'node:fs';

const size = 120;
const seed = 216;
const shallow = 1;
const river = 23;
const bank = 2;
const dirt = 3;
const grass = 12;
const limestone = 40;
const dryGrass = 100;

const terrain = new Array(size * size);
const layer = new Array(size * size).fill(-1);
const elev = new Array(size * size);
const objects = [];

function hill(value, center, radius) {
    return Math.exp(-(((value - center) / radius) ** 2));
}

function lattice(x, y) {
    let hash = Math.imul(x + seed, 374761393) ^ Math.imul(y - seed, 668265263);
    hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
    return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

function noise(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const dx = x - ix;
    const dy = y - iy;
    const u = dx * dx * (3 - 2 * dx);
    const v = dy * dy * (3 - 2 * dy);
    const top = lattice(ix, iy) * (1 - u) + lattice(ix + 1, iy) * u;
    const bottom = lattice(ix, iy + 1) * (1 - u) + lattice(ix + 1, iy + 1) * u;
    return (top * (1 - v) + bottom * v) * 2 - 1;
}

for (let x = 0; x < size; x++) {
    // 沿河从上游采样到下游。主战地在河与坎尼台地之间的开阔右岸。
    const riverAxis = 22 + 7 * hill(x, 27, 17) - 8 * hill(x, 82, 23) + 1.7 * Math.sin(x / 10);
    const shoal = hill(x, 30, 8);
    const innerBar = hill(x, 82, 9);
    const halfWidth = 2.25 + 0.44 * Math.sin(x / 11) + 0.24 * Math.sin(x / 4.3);
    const terraceEdge = 94 - 10 * hill(x, 89, 21) + 5 * hill(x, 30, 24) + 1.4 * Math.sin(x / 8);

    for (let y = 0; y < size; y++) {
        // 底图北朝上，古河道放在两军西侧，接罗马右翼和迦太基左翼。
        const cell = y * size + (size - 1 - x); // Scene13 转置前的存储布局。
        const distance = Math.abs(y - riverAxis);
        const variation = 0.68 * noise(x / 16, y / 11) + 0.32 * noise(x / 4, y / 5);
        const terraceDepth = Math.max(0, y - terraceEdge + 1.6 * variation);
        const terraceRise = 3.7 * (1 - Math.exp(-terraceDepth / 12));

        if (distance < halfWidth) {
            terrain[cell] = distance < halfWidth - 0.85 - 1.55 * shoal ? river : shallow;
            elev[cell] = 0;
        } else if (distance < halfWidth + 1.2 + shoal + (y > riverAxis ? 2.8 * innerBar : 0) + 0.55 * variation) {
            terrain[cell] = bank;
            elev[cell] = 0;
        } else {
            const lowTerrace = Math.max(0, Math.min(1, (y - riverAxis - 8) / 20));
            elev[cell] = Math.round(lowTerrace + terraceRise);
            if (terraceDepth > 3 && terraceDepth < 16 && variation > 0.16) {
                terrain[cell] = limestone;
                layer[cell] = limestone;
            } else {
                terrain[cell] = distance < 10 && variation < 0.23 ? grass : variation > 0.33 ? dirt : dryGrass;
            }
        }

        // 三段错开的湿岸草丛，中间留出裸露泥沙；碎石只在东侧台地坡脚集中。
        const patch = Math.max(hill(x, 23, 3), hill(x, 55, 4), hill(x, 90, 3));
        const scatter = lattice(x + 9, y);
        let name;
        if (y > riverAxis && terrain[cell] === bank && scatter < 0.62 * patch) name = 'REEDS';
        else if (y > riverAxis && distance < halfWidth + 6 && terrain[cell] === grass && scatter < 0.38 * patch) name = 'SHRUB_GREEN';
        else if (terraceDepth > 2 && terraceDepth < 8 && variation > 0.05 && scatter < 0.06) name = 'ROCK_LIMESTONE';
        if (name) objects.push({ name, x: size - 1 - x + 0.5, y: y + 0.5, cell });
    }
}

const map = {
    header: {
        formatVersion: 1,
        script: 'CannaeAncientGeo',
        seed,
        size,
        usedSkeleton: true,
        fixedOrientation: true,
        preserveElev: true,
        bakedRiverBanks: true,
        waterVariant: 'river',
        skeleton: { siteId: 'bf_kanni', lat: 41.2966, lng: 16.1513, water: 'aufidus' },
    },
    source: '坎尼会战地貌复原（波利比乌斯《通史》3.110–114；Mahaney，2024）。西侧奥菲杜斯河弯与夏季浅滩、中部冲积平原、东侧石灰岩台地。为对齐史载两军临河侧翼，古河道走向按战术尺度作了简化。',
    width: size,
    height: size,
    terrain,
    layer,
    elev,
    objects,
};

writeFileSync(new URL('../public/battlefields/site_bf_kanni.json', import.meta.url), `${JSON.stringify(map)}\n`);
