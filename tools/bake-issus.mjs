// node tools/bake-issus.mjs
// 阿里安《亚历山大远征记》II.7–11；波利比乌斯《通史》XII.17–22。
import { writeFileSync } from 'node:fs';

const size = 120;
const shallow = 1;
const shingle = 2;
const dirt = 3;
const grass = 12;
const sea = 15;
const river = 23;
const rock = 40;
const dryGrass = 100;
const terrain = new Array(size * size);
const layer = new Array(size * size).fill(-1);
const elev = new Array(size * size);

for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
        const cell = x * size + y; // Scene13 转置前的存储布局。
        const east = (x - y) / 2;
        const north = (size - 1 - x - y) / 2;
        const coast = -43 + 3.3 * Math.sin(north / 15) + 0.9 * Math.cos(north / 5.8);
        const riverNorth = 3 + east * 0.10 + 2.2 * Math.sin((east + 12) / 10) + 0.8 * Math.cos(east / 4.4);
        const fromRiver = north - riverNorth;
        // 靠山的河段留一处可涉浅水，岸坡在开口两侧再度收紧。
        const ford = Math.exp(-(((east - 16) / 5.2) ** 2));
        const riverWidth = 1.7 + 0.34 * Math.cos(east / 6.7) - 0.35 * ford;
        const foothillEdge = 25 + 5 * Math.cos((north - 12) / 18) + 3.1 * Math.sin(north / 7.3);
        const foothillDepth = Math.max(0, east - foothillEdge);

        if (east < coast) {
            terrain[cell] = east < coast - 1.7 ? sea : shallow;
            elev[cell] = 0;
        } else if (Math.abs(fromRiver) < riverWidth) {
            terrain[cell] = Math.abs(fromRiver) < riverWidth - 0.62 - 1.45 * ford && east > coast + 2 ? river : shallow;
            elev[cell] = 0;
        } else if (east < coast + 2.7) {
            terrain[cell] = shingle;
            elev[cell] = 0;
        } else {
            const bankDistance = Math.abs(fromRiver) - riverWidth;
            const bankRise = fromRiver > 0 ? (2 - 1.65 * ford) * Math.min(1, bankDistance / 2.7) : Math.min(1, bankDistance / 6);
            const hillRise = 5 * (1 - Math.exp(-((foothillDepth / 14) ** 2)));
            const cover = 0.54 * Math.sin(east / 7.4 + north / 11.9) + 0.46 * Math.cos(east / 4.4 - north / 8.6);
            elev[cell] = Math.round(bankRise + hillRise);

            if (hillRise > 1.8 && cover > 0.05) {
                terrain[cell] = rock;
                layer[cell] = rock;
            } else if (bankDistance < 1.8) {
                terrain[cell] = shingle;
            } else {
                terrain[cell] = cover > 0.27 ? grass : cover < -0.35 ? dirt : dryGrass;
            }
        }
    }
}

const map = {
    header: {
        formatVersion: 1,
        script: 'IssusAncientGeo',
        seed: 333,
        size,
        usedSkeleton: true,
        fixedOrientation: true,
        preserveElev: true,
        bakedRiverBanks: true,
        waterVariant: 'river',
        skeleton: { siteId: 'evt_0226', lat: 36.7525, lng: 36.1923, water: 'pinarus' },
    },
    source: '伊苏斯会战地貌复原（阿里安 II.7–11；波利比乌斯 XII.17–22）。西侧海岸、东侧阿马努斯山麓与入海的皮纳罗斯河按战术尺度重建。古河道及渡点位置为示意。',
    width: size,
    height: size,
    terrain,
    layer,
    elev,
    objects: [],
};

writeFileSync(new URL('../public/battlefields/site_evt_0226.json', import.meta.url), `${JSON.stringify(map)}\n`);
