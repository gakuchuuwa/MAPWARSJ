// node tools/bake-mycale.mjs
// 希罗多德《历史》IX.96–99、102。古岸线、沟谷和植被边界为战术尺度示意。
import { writeFileSync } from 'node:fs';

const size = 120;
const seed = 479;
const shallow = 1;
const sand = 2;
const gravel = 3;
const sea = 15;
const rock = 40;
const dryGrass = 100;
const forest = 88;
const scrub = 89;
const terrain = new Array(size * size);
const layer = new Array(size * size).fill(-1);
const elev = new Array(size * size);
const objects = [];

// 东向、北向、横宽、纵深、坡向。林缘由地形和局部扰动共同裁切。
const groves = [
    [-34, 9, 8, 5, 0.6],
    [-25, 24, 6, 8, -0.4],
    [-6, 12, 5, 9, 0.8],
    [9, 28, 9, 6, -0.7],
    [23, 12, 11, 5, 0.4],
    [36, 3, 5, 4, 0.5],
];

for (let x = 0; x < size; x++) {
    for (let y = 0; y < size; y++) {
        const cell = x * size + y; // Scene13 转置前的存储布局。
        const east = (x - y) / 2;
        const north = (size - 1 - x - y) / 2;
        const shore = -21 + 2.8 * Math.sin(east / 16) + 1.2 * Math.cos(east / 7.3) + 0.045 * east;
        const inland = north - shore;
        const texture = 0.48 * Math.sin(east / 5.2 + north / 8.4)
            + 0.33 * Math.cos(north / 4.6 - east / 9.1)
            + 0.19 * Math.sin(east / 2.3 - north / 3.2);
        const beachWidth = 1.9 + 0.6 * texture + 0.27 * Math.cos(east / 9.9);
        if (inland < beachWidth) {
            terrain[cell] = inland < -1.6 ? sea : inland < 0 ? shallow : sand;
            elev[cell] = 0;
            continue;
        }

        // 山前有向海伸出的支脊、较低的天然鞍部和蜿蜒沟底。
        const apron = 9.5 + 3.8 * Math.sin(east / 13) - 2.2 * Math.cos(east / 5.7);
        const slopeDepth = Math.max(0, inland - apron);
        const warp = east + 2.3 * Math.sin(north / 8.6) + 0.9 * Math.sin(north / 3.9);
        const ribs = 0.5 + 0.27 * Math.sin(warp / 4.3 + north / 16)
            + 0.23 * Math.cos(warp / 7.9 - north / 20);
        const ravineAxis = -12 + 0.39 * north + 3.1 * Math.sin(north / 7.2);
        const ravineWidth = 3.5 + 0.7 * Math.cos(north / 8.1);
        const ravineDistance = Math.abs(east - ravineAxis);
        const ravine = Math.exp(-1 * (ravineDistance / ravineWidth) ** 2);
        const ravineCut = Math.min(0.83, ravine * (0.60 + 0.009 * slopeDepth));
        const mountain = 5.9 * (1 - Math.exp(-1 * (slopeDepth / 24) ** 1.35));
        const relief = mountain * (0.63 + 0.42 * ribs + 0.14 * texture) * (1 - ravineCut);
        // 两组错位的短脊在山前交接、分叉，留下宽窄不一的浅洼。
        const foldedEast = east + 2.7 * Math.sin(north / 4.7) + 1.5 * Math.sin((east + north) / 7.3);
        const foldedNorth = north + 2.9 * Math.cos(east / 6.2) + 1.1 * Math.sin((east - north) / 4.4);
        const spur = 0.51 * Math.sin(foldedEast / 3.7 + foldedNorth / 6.2)
            + 0.32 * Math.cos(foldedEast / 6.4 - foldedNorth / 2.8)
            + 0.17 * Math.sin(foldedEast / 2.3 + foldedNorth / 3.7);
        const shoulder = 0.59 * Math.cos(foldedEast / 9.2 + foldedNorth / 7.1)
            + 0.41 * Math.sin(foldedEast / 5.3 - foldedNorth / 8.7);
        const shoreFade = Math.max(0, Math.min(1, (inland - beachWidth - 1.6) / 4.4));
        const foothillFade = 1 - Math.min(0.50, relief * 0.10);
        const lowRise = (0.16 + 3.05 * ((spur + 1) / 2) ** 2.05 + 0.39 * shoulder)
            * shoreFade * foothillFade * (1 - 0.73 * ravine);
        const height = Math.min(7, Math.max(0, relief + lowRise));
        elev[cell] = Math.round(height * 100) / 100;

        const wash = ravineDistance < 0.8 + 0.35 * texture && inland > 6;
        const outcrop = relief > 2.2 && ravine < 0.5 && texture + (relief - 2.2) * 0.22 > 0.29;
        const grove = Math.max(...groves.map(([cx, cy, width, length, lean]) => {
            const dy = north - cy;
            return 1 - ((east - cx - lean * dy) / width) ** 2 - (dy / length) ** 2;
        })) + 0.28 * texture;

        const scatter = ((Math.imul(x + seed, 374761393) ^ Math.imul(y + 21, 668265263)) >>> 0) / 4294967296;
        let name;
        if (outcrop) {
            terrain[cell] = rock;
            layer[cell] = rock;
        } else if (!wash && height > 0.7 && grove > 0.43) {
            terrain[cell] = forest;
            if (scatter < 0.52) name = scatter < 0.24 ? 'ITALIAN_PINE' : scatter < 0.46 ? 'OLIVE' : 'CYPRESS';
        } else if (!wash && height > 0.52 && grove > 0.10) {
            terrain[cell] = scrub;
            if (scatter < 0.19) name = 'SHRUB_GREEN';
        } else {
            const exposedShoulder = lowRise > 1.28 && spur + 0.52 * texture > 0.65;
            terrain[cell] = wash || exposedShoulder || texture < -0.39 || inland < 5 ? gravel : dryGrass;
        }
        if (name) objects.push({ name, x: y + 0.5, y: x + 0.5, cell });
    }
}

const map = {
    header: {
        formatVersion: 1,
        script: 'MycaleAncientGeo',
        seed,
        size,
        usedSkeleton: true,
        fixedOrientation: true,
        preserveElev: true,
        waterVariant: 'sea',
        skeleton: { siteId: 'evt_0084', lat: 37.691, lng: 27.157, water: 'aegean_sea' },
    },
    source: '米卡列战场地貌示意（希罗多德《历史》IX.96–99、102）。南面是古海湾和狭长滩地，往北经过起伏的山前低脊与浅洼，再接米卡列山的支脊、山沟和地中海疏林。古岸线、沟谷和植被的精确边界未定。',
    width: size,
    height: size,
    terrain,
    layer,
    elev,
    objects,
};

writeFileSync(new URL('../public/battlefields/site_evt_0084.json', import.meta.url), `${JSON.stringify(map)}\n`);
