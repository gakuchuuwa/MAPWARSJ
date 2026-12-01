// node tools/bake-jaxartes.mjs
// 按阿里安《亚历山大远征记》卷四第四章重建前329年的战术地形。
// 取两岸对峙、短渡河段和北岸开阔地；河弯与尺度为战术复原。
import { writeFileSync } from 'node:fs';

const size = 120;
const terrain = new Array(size * size);
const elev = new Array(size * size);
const shallowWater = 1;
const riverWater = 23;
const sandBank = 2;
const dirt = 3;
const dryGrass = 100;

for (let x = 0; x < size; x++) {
    const eastBend = Math.exp(-(((x - 97) / 26) ** 2));
    const westBend = Math.exp(-(((x - 19) / 23) ** 2));
    const crossing = Math.exp(-(((x - 62) / 18) ** 2));
    const course = 62 + 8 * westBend - 7 * eastBend + 1.1 * Math.sin(x / 9.3);
    const width = 7.0 - 3.1 * crossing + 0.7 * Math.sin(x / 7.7);
    const northBank = course - width - 0.65 * Math.sin(x / 2.9);
    const southBank = course + width + 0.85 * Math.sin(x / 4.2 + 1);

    for (let y = 0; y < size; y++) {
        const index = x * size + y; // Scene13 转置前的存储布局。
        const wet = y >= northBank && y <= southBank;
        const distance = wet ? 0 : Math.min(Math.abs(y - northBank), Math.abs(y - southBank));
        const shore = wet && Math.min(y - northBank, southBank - y) < 2.4;
        const northLanding = y < northBank && crossing > 0.45;
        const texture = Math.sin(x / 4.9 + y / 9.2) * 0.52 + Math.sin(x / 11.8 - y / 7.7) * 0.48;
        // 湿沙宽度随两岸分别起伏，北岸登陆滩局部放宽，再过渡到贴岸沙土与干草。
        const sandWidth = (northLanding ? 1.25 + 1.3 * crossing : 0.85) + 1.45 * texture;
        const dirtWidth = 2.2 + 0.85 * texture + (northLanding ? crossing : 0);
        terrain[index] = wet ? (shore ? shallowWater : riverWater)
            : distance < sandWidth ? sandBank : distance < dirtWidth || texture > 0.57 ? dirt : dryGrass;
        // 中央登陆场保留连贯低地，高差限制在两岸远端的低缓河阶。
        const shelf = Math.max(0, Math.min(1, (distance - 14) / 18));
        const southRise = y > southBank && distance > 25 ? 0.65 : 0;
        elev[index] = wet ? 0 : Math.round(shelf * (1 + southRise + 0.44 * texture));
    }
}

const map = {
    header: {
        formatVersion: 1,
        script: 'Jaxartes329AncientGeo',
        seed: 329,
        theme: 'palaearctic_asia_steppe',
        size,
        usedSkeleton: true,
        fixedOrientation: true,
        preserveElev: true,
        skeleton: { siteId: 'bf_xierhe', lat: 40.2833, lng: 69.6167, water: 'jaxartes_river' },
        waterVariant: 'river',
    },
    source: '前329年药杀水战术地形重建（弯曲河段、渡河窄处、北岸登陆滩与草原）',
    width: size,
    height: size,
    terrain,
    elev,
    objects: [],
};

writeFileSync(new URL('../public/battlefields/site_bf_xierhe.json', import.meta.url), `${JSON.stringify(map)}\n`);
