// node tools/bake-gaugamela.mjs
// 阿里安《亚历山大远征记》III.8、III.13；Szypuła 等，《Iranica Antiqua》59（2024）。
import { writeFileSync } from 'node:fs';

const size = 120;
const dirt = 3;
const dryGrass = 100;
const terrain = new Array(size * size);
const layer = new Array(size * size).fill(-1);
const elev = new Array(size * size);

for (let y = 0; y < size; y++) {
    // 平原边界有低丘的短缓坡，坡线横向收放，中央保留宽阔平地。
    const foothillEdge = 20 + 7 * Math.exp(-(((y - 79) / 24) ** 2)) - 5 * Math.exp(-(((y - 29) / 19) ** 2));
    for (let x = 0; x < size; x++) {
        const cell = x * size + y; // Scene13 转置前的存储布局。
        const foothillDepth = Math.max(0, foothillEdge - x);
        elev[cell] = Math.round(3.4 * (1 - Math.exp(-((foothillDepth / 16) ** 2))));

        const grassCover = 0.44 * Math.sin(x / 10.7 + y / 12.5)
            + 0.34 * Math.cos(x / 15.6 - y / 10.1)
            + 0.22 * Math.sin((x + y) / 4.9);
        terrain[cell] = grassCover + foothillDepth / 65 > 0.06 ? dryGrass : dirt;
    }
}

const map = {
    header: {
        formatVersion: 1,
        script: 'GaugamelaAncientGeo',
        seed: 331,
        size,
        usedSkeleton: true,
        fixedOrientation: true,
        preserveElev: true,
        waterVariant: 'none',
        skeleton: { siteId: 'evt_0229', lat: 36.56, lng: 43.444 },
    },
    source: '高加米拉会战地貌复原（阿里安《亚历山大远征记》第三卷；《In Search of the Plains of Gaugamela》）。开阔平地与边缘低丘按战术尺度重建，沿用剧本坐标。',
    width: size,
    height: size,
    terrain,
    layer,
    elev,
    objects: [],
};

writeFileSync(new URL('../public/battlefields/site_evt_0229.json', import.meta.url), `${JSON.stringify(map)}\n`);
