// node tools/bake-plataea.mjs
// 希罗多德《历史》IX.19–25、49–57、61–69。基泰龙山麓至阿索波斯河按战术尺度压缩。
import { writeFileSync } from 'node:fs';

const size = 120;
const shallow = 1;
const gravel = 2;
const dirt = 3;
const grass = 12;
const river = 23;
const rock = 40;
const dryGrass = 100;
const terrain = new Array(size * size);
const layer = new Array(size * size).fill(-1);
const elev = new Array(size * size);
const objects = [];

// 每行是向平原伸出的山脊，由东向位置、北向位置、高度和坡脚宽度组成。
const ridges = [
    [[-41, -32, 4.5, 9], [-32, -25, 3.4, 7], [-35, -17, 2.3, 5], [-27, -13, 1.3, 5], [-25, -5, 0, 3]],
    [[-34, -23, 2.7, 6], [-24, -24, 2.4, 6.3], [-21, -17, 1.8, 4.3], [-14, -15, 0, 3]],
    [[-19, -46, 5.2, 9], [-14, -35, 3.9, 7.5], [-17, -28, 2.8, 6], [-11, -23, 2.2, 4.8], [-7, -15, 0, 3]],
    [[-15, -34, 3.6, 6], [-7, -32, 3.1, 5], [-3, -26, 1.8, 5.4], [3, -26, 0, 3]],
    [[7, -45, 5.4, 8.5], [12, -35, 3.6, 7.5], [10, -28, 2.7, 5.7], [17, -22, 1.8, 5], [17, -13, 0, 3]],
    [[12, -35, 3.4, 6], [22, -34, 3.3, 6], [27, -28, 2.8, 5], [25, -18, 1.4, 5.4], [32, -15, 0, 3]],
    [[32, -28, 3.5, 7.5], [36, -20, 2.2, 5], [33, -14, 1.6, 4.4], [40, -8, 0, 4]],
];
const segments = ridges.flatMap(line => line.slice(1).map(([east, north, height, width], index) => {
    const [startEast, startNorth, startHeight, startWidth] = line[index];
    const dx = east - startEast;
    const dy = north - startNorth;
    return { startEast, startNorth, startHeight, startWidth, dx, dy,
        heightDelta: height - startHeight, widthDelta: width - startWidth, lengthSquared: dx * dx + dy * dy };
}));

function foothillHeight(east, north) {
    const warpedEast = east + 0.9 * Math.cos(north / 3.8 + east / 8.4);
    const warpedNorth = north + 0.8 * Math.sin(east / 3.9 - north / 5.7);
    let height = 0;
    for (const ridge of segments) {
        const x = warpedEast - ridge.startEast;
        const y = warpedNorth - ridge.startNorth;
        const along = Math.max(0, Math.min(1, (x * ridge.dx + y * ridge.dy) / ridge.lengthSquared));
        const slopeWidth = (ridge.startWidth + along * ridge.widthDelta) * (x * ridge.dy < y * ridge.dx ? 0.78 : 1.14);
        const distance = Math.hypot(x - along * ridge.dx, y - along * ridge.dy);
        const shoulder = Math.max(0, 1 - distance / slopeWidth);
        const crest = ridge.startHeight + along * ridge.heightDelta;
        height = Math.max(height, crest * shoulder * shoulder * (3 - 2 * shoulder));
    }
    return height;
}

for (let x = 0; x < size; x++) {
    for (let y = 0; y < size; y++) {
        const cell = x * size + y; // Scene13 转置前的存储布局。
        const east = (x - y) / 2;
        const north = (size - 1 - x - y) / 2;
        const texture = 0.45 * Math.sin(east / 7.3 + north / 11.5) + 0.32 * Math.cos(north / 5.9 - east / 8.2)
            + 0.23 * Math.sin(east / 2.8 - north / 4.7 + Math.cos(north / 4.9));
        const riverNorth = 26 + 4 * Math.sin((east + 8) / 13.7) - 2 * Math.cos(east / 6.3) + 0.05 * east;
        const riverDistance = Math.abs(north - riverNorth);
        const halfWidth = 1.25 + 0.28 * Math.sin(east / 7.9);
        const scatter = ((Math.imul(x + 479, 374761393) ^ Math.imul(y + 21, 668265263)) >>> 0) / 4294967296;
        const bank = halfWidth + 1.35 + 0.48 * texture;
        let name;

        if (riverDistance < halfWidth) {
            terrain[cell] = riverDistance < halfWidth * 0.50 ? river : shallow;
            elev[cell] = 0;
        } else if (riverDistance < bank) {
            terrain[cell] = gravel;
            elev[cell] = 0;
            if (texture > 0.1 && scatter < 0.095) name = 'REEDS';
        } else {
            const hill = foothillHeight(east, north);
            const plain = Math.min(1, (riverDistance - bank) / 4) * (0.09 + 0.06 * texture);
            elev[cell] = Math.round(Math.max(hill, plain) * 100) / 100;
            // 山前的宽浅排水沟保留碎土色，河边只留薄草带。
            const washEast = 3.2 + 4.1 * Math.sin(north / 8.3) - 0.12 * north;
            const wash = north < 8 + 3.2 * texture && Math.abs(east - washEast) < 0.65 + 0.75 * texture;
            if (hill > 1.4 && texture > -0.37) {
                terrain[cell] = rock;
                layer[cell] = rock;
                if (scatter < 0.085) name = 'ROCK_LIMESTONE';
            } else {
                const dryPatches = texture + 0.19 * Math.cos(east / 3.3 + north / 3.9);
                terrain[cell] = riverDistance < bank + 2.1 && texture < 0.34 ? grass : wash || dryPatches < -0.43 ? dirt : dryGrass;
                if (hill > 0.5 && texture > 0.26 && scatter < 0.065) name = scatter < 0.023 ? 'OLIVE' : 'SHRUB_GREEN';
            }
        }
        if (name) objects.push({ name, x: y + 0.5, y: x + 0.5, cell });
    }
}

const map = {
    header: {
        formatVersion: 1,
        script: 'PlataeaAncientGeo',
        seed: 479,
        size,
        usedSkeleton: true,
        fixedOrientation: true,
        preserveElev: true,
        bakedRiverBanks: true,
        waterVariant: 'river',
        skeleton: { siteId: 'evt_0083', lat: 38.2217, lng: 23.2747, water: 'asopus' },
    },
    source: '普拉提亚之战地貌复原（希罗多德《历史》第九卷）。北侧阿索波斯河、南侧基泰龙山麓与中部旱地按战术尺度压缩。古河曲、旱沟与山脊细节均为示意。',
    width: size,
    height: size,
    terrain,
    layer,
    elev,
    objects,
};

writeFileSync(new URL('../public/battlefields/site_evt_0083.json', import.meta.url), `${JSON.stringify(map)}\n`);
