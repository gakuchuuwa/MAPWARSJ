// node tools/bake-marathon.mjs
// 希罗多德《历史》VI.102、VI.112–115；保萨尼阿斯《希腊志》I.32.7。
import { writeFileSync } from 'node:fs';

const size = 120;
const shallow = 1;
const sand = 2;
const dirt = 3;
const grass = 12;
const sea = 15;
const rock = 40;
const mud = 76;
const reedBed = 92;
const dryGrass = 100;
const seed = 490;
const terrain = new Array(size * size);
const layer = new Array(size * size).fill(-1);
const elev = new Array(size * size);
const objects = [];

let randomState = seed;
function nextRandom() {
    randomState = (Math.imul(1664525, randomState) + 1013904223) >>> 0;
    return randomState / 4294967296;
}

// 每个控制点为东向、北向、高程和坡脚宽度。短脊可以分叉、收窄或在低鞍处相接。
const ridgeLines = [
    [[-34, 33, 1.5, 6.5], [-28, 28, 3, 7.5], [-23, 27, 2.1, 4.5], [-19, 21, 2.7, 7], [-11, 22, 0, 3]],
    [[-27, 29, 2.4, 5.3], [-25, 35, 1.5, 5.6], [-17, 36, 0, 3]],
    [[-24, 26, 1.8, 5.1], [-27, 19, 1.2, 4.7], [-23, 15, 0, 3]],
    [[-38, 14, 2.8, 6], [-32, 10, 2.1, 5], [-29, 13, 1.5, 4.2], [-25, 8, 0, 3]],
    [[-37, -7, 2.8, 6.2], [-34, 0, 1.6, 4.8], [-32, -4, 1.4, 3.8], [-30, -9, 0, 3]],
    [[-37, -21, 3, 7], [-29, -24, 2.9, 7], [-24, -21, 1.7, 4], [-18, -27, 2.4, 5.8], [-13, -25, 0, 3]],
    [[-30, -25, 2.7, 5.4], [-25, -32, 2.2, 6], [-15, -38, 2, 7], [-10, -43, 0, 4]],
    [[-24, -38, 3.5, 7], [-15, -34, 2.6, 5], [-10, -37, 1.6, 4.2], [-4, -36, 0, 3]],
    [[-16, -48, 3.6, 8], [-7, -44, 2.8, 7], [0, -44, 2.1, 5], [5, -41, 0, 3]],
];

const ridgeSegments = [];
for (const line of ridgeLines) {
    const points = line.map(([east, north, height, width]) => ({
        east: east + (nextRandom() - 0.5) * 1.4,
        north: north + (nextRandom() - 0.5) * 1.4,
        height,
        width: width + (nextRandom() - 0.5) * 0.9,
    }));
    for (let index = 1; index < points.length; index++) {
        const start = points[index - 1];
        const end = points[index];
        const east = end.east - start.east;
        const north = end.north - start.north;
        ridgeSegments.push({ start, end, east, north, lengthSquared: east * east + north * north });
    }
}

function sampleRidges(east, north) {
    // Offset local samples at several scales so contours do not repeat the same cross-section.
    const warpedEast = east + 1.12 * Math.sin(north / 3.8 + east / 9.7) + 0.46 * Math.cos(east / 2.1 - north / 3.1);
    const warpedNorth = north + 0.92 * Math.cos(east / 4.9 - north / 8.1) + 0.48 * Math.sin(north / 2.2 + east / 2.9);
    let rise = 0;
    for (const { start, end, east: de, north: dn, lengthSquared } of ridgeSegments) {
        const dx = warpedEast - start.east;
        const dy = warpedNorth - start.north;
        const along = Math.max(0, Math.min(1, (dx * de + dy * dn) / lengthSquared));
        const side = dx * dn - dy * de;
        const width = (start.width + along * (end.width - start.width)) * (side < 0 ? 0.72 : 1.13);
        const distance = Math.hypot(dx - along * de, dy - along * dn);
        const shoulder = Math.max(0, 1 - distance / width);
        const height = start.height + along * (end.height - start.height);
        rise = Math.max(rise, height * shoulder * shoulder * (3 - 2 * shoulder));
    }
    return rise;
}

const pools = [[15, 29, 3.8, 2.1], [6, 36, 2.6, 1.7], [18, 42, 3.1, 1.8]];

for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
        const cell = x * size + y; // Scene13 转置前的存储布局。
        const east = (x - y) / 2;
        const north = (size - 1 - x - y) / 2;
        const coast = 36 + 0.12 * north - 5.5 * Math.exp(-(((north + 22) / 17) ** 2)) + 0.55 * Math.sin(north / 8.3);
        const inland = coast - east;
        const cover = 0.57 * Math.sin(east / 7.3 + north / 10.1) + 0.43 * Math.cos(north / 5.8 - east / 8.5);
        const scatter = ((Math.imul(x + seed, 374761393) ^ Math.imul(y + 21, 668265263)) >>> 0) / 4294967296;

        // 斯基尼亚斯海滩后是低沙丘和纵向湿地，泥滩边随地势伸缩。
        const duneCrest = 5.7 + 0.75 * Math.sin(north / 9);
        const dune = Math.max(0, 1 - Math.abs(inland - duneCrest) / 3.5) * Math.max(0, Math.min(1, (north - 5) / 12));
        const marshDepth = Math.min(
            inland - 9.2 - 2.1 * Math.sin(north / 6.1),
            40.5 + 3.2 * Math.sin(north / 9.2) - inland,
            north - 18.7 - 4.4 * Math.cos((inland - 17) / 7),
        ) + 1.6 * cover;
        const southSlope = Math.exp(-(((north + 49) / 13) ** 2));
        const hillEdge = -36 + 4.3 * Math.sin(north / 12) + 2 * Math.cos(north / 5.7) + 25 * southSlope;
        const hillDepth = Math.max(0, hillEdge - east);
        const hillRise = 4.7 * (1 - Math.exp(-((hillDepth / 13) ** 2)));
        let name;

        if (inland < 0) {
            terrain[cell] = inland < -1.4 ? sea : shallow;
            elev[cell] = 0;
        } else if (inland < 3 + 0.45 * Math.cos(north / 7) || dune > 0.1) {
            terrain[cell] = sand;
            elev[cell] = Math.round(0.62 * dune * dune * 100) / 100;
        } else if (marshDepth > 0) {
            const pocket = pools.some(([px, py, width, length]) => {
                const dy = north - py;
                return ((east - px + 0.35 * dy) / width) ** 2 + (dy / length) ** 2 + 0.19 * cover < 1;
            });
            const reedPatch = cover + 0.40 * Math.sin(east / 3.4 + north / 5.7);
            terrain[cell] = pocket ? shallow : reedPatch > -0.28 ? reedBed : mud;
            if (!pocket && terrain[cell] === reedBed && scatter < 0.23) name = 'REEDS';
            elev[cell] = 0;
        } else {
            const rise = sampleRidges(east, north);
            const swaleAxis = -2 + 3.7 * Math.sin(east / 13) - 0.11 * east;
            const dust = Math.abs(north - swaleAxis) < 1 + 0.34 * cover && east < coast - 6;
            const fieldTexture = Math.sin(north / 3.5 + 0.72 * Math.sin(east / 11) + 0.36 * Math.cos(north / 5.8))
                * Math.sin(east / 12.7 + north / 17) + 0.19 * cover;
            const dryGroundWeight = Math.min(1, Math.max(0, (inland - 3.8) / 7), -marshDepth / 3);
            const plainRelief = dryGroundWeight * Math.max(rise, 0.07 + 0.05 * cover);
            elev[cell] = Math.round(Math.max(hillRise, plainRelief) * 100) / 100;
            const foothill = Math.max(hillRise, rise);
            if (foothill > 1.25 && cover > -0.40) {
                terrain[cell] = rock;
                layer[cell] = rock;
            } else {
                const dampFoot = foothill > 0.2 && cover > 0.45;
                terrain[cell] = dampFoot ? grass : dust || fieldTexture < -0.42 ? dirt : dryGrass;
            }
            if (foothill > 0.45 && foothill < 2.2 && cover > 0.27 && scatter < 0.04) name = cover > 0.63 ? 'ITALIAN_PINE' : 'OLIVE';
            else if (foothill > 0.35 && foothill < 1.8 && cover > 0.06 && scatter < 0.055) name = 'SHRUB_GREEN';
            else if (terrain[cell] === rock && scatter < 0.08) name = 'ROCK_LIMESTONE';
        }
        if (name) objects.push({ name, x: y + 0.5, y: x + 0.5, cell });
    }
}

const map = {
    header: {
        formatVersion: 1,
        script: 'MarathonAncientGeo',
        seed,
        size,
        usedSkeleton: true,
        fixedOrientation: true,
        preserveElev: true,
        waterVariant: 'sea',
        skeleton: { siteId: 'evt_0072', lat: 38.12, lng: 23.97, water: 'marathon_bay' },
    },
    source: '马拉松战场地貌复原（希罗多德《历史》VI；保萨尼阿斯《希腊志》I.32.7）。东侧海湾经沙滩和低沙丘过渡到东北芦苇湿地，干燥平原在南端收向山口。古岸线、湿地边界及局部地表均为战术尺度示意。',
    width: size,
    height: size,
    terrain,
    layer,
    elev,
    objects,
};

writeFileSync(new URL('../public/battlefields/site_evt_0072.json', import.meta.url), `${JSON.stringify(map)}\n`);
