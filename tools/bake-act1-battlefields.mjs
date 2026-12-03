// node tools/bake-act1-battlefields.mjs
// 战国末至汉初的地形重建。幅宽、坡形和水量按战术视野取舍，坐标沿用已有事件。
import { writeFileSync } from 'node:fs';

const size = 120;
const shallow = 1;
const silt = 2;
const dirt = 3;
const grass = 12;
const water = 23;
const rock = 40;
const dryGrass = 100;

function bell(value, center, radius) {
    return Math.exp(-(((value - center) / radius) ** 2));
}

// 鄢郢、大梁取引水已经抵达城郊的阶段，城内和部分出入通道仍露地。
function floodedPlain(x, y, ripple, northInflow) {
    const upstream = northInflow ? y : x;
    const across = northInflow ? x : y;
    const bank = 33 + (northInflow ? 12 : 16) * bell(upstream, 53, 23) + 1.5 * Math.sin(upstream / 7);
    const channel = Math.abs(across - bank);
    const basin = Math.hypot((x - (northInflow ? 53 : 35)) / 21, (y - (northInflow ? 39 : 58)) / 19);
    const tail = Math.hypot((x - 75) / 23, (y - (northInflow ? 46 : 76)) / 12);
    const flood = Math.min(basin, tail + 0.14);
    if (upstream < 65 && channel < 3.7 + 0.4 * ripple) return [channel < 1.4 ? water : shallow, 0];
    if (flood < 0.95 + ripple * 0.13) return [shallow, 0];
    if (flood < 1.29 + ripple * 0.12) return [silt, 0];
    const level = flood < 1.53 ? 0 : Math.round(1 + 1.2 * bell(y, 97, 20) + 0.22 * ripple);
    return [ripple > 0.28 ? dirt : grass, level];
}

function riverCrossing(x, y, ripple, shape) {
    const axis = shape.center + shape.bend * bell(x, 37, 21) - 0.73 * shape.bend * bell(x, 87, 23)
        + 1.35 * Math.sin(x / 9 + shape.phase);
    const distance = Math.abs(y - axis);
    const near = y < axis;
    const shoal = bell(x, shape.shoal, 13);
    const width = shape.width - 1.25 * shoal + 0.43 * Math.sin(x / 6.7);
    const highSide = near === shape.northBank;
    const foot = width + (highSide ? 5 + 4 * bell(x, 99, 23) : 12 + 6 * bell(x, 27, 20));
    const slope = Math.max(0, distance - foot + ripple);
    const level = Math.round((1 - Math.exp(-slope / 12)) * (highSide ? shape.relief + 1.25 * bell(x, 50, 24) : 1.9));

    if (distance < width) return [distance < width - 2.1 - 0.8 * shoal ? water : shallow, 0];
    if (distance < width + 1.6 + 4 * shoal && ripple + 0.74 * shoal > 0.48) return [silt, 0];
    if (highSide && level >= 3 && ripple > -0.26) return [rock, level];
    return [ripple > 0.45 && distance > width + 7 ? dirt : ripple < -0.3 ? grass : dryGrass, level];
}

function jingxing(x, y, ripple) {
    const outlet = 60 + 8 * bell(x, 47, 21) - 5 * bell(x, 85, 19) + 1.4 * Math.sin(x / 7);
    const narrow = Math.abs(y - outlet);
    // 绵蔓水在韩信营地前方、战场中线偏西，汉军东渡后可背河迎敌。
    const riverAxis = 49 - 6 * bell(y, 29, 20) + 4 * bell(y, 91, 22) + 1.3 * Math.sin(y / 9);
    const riverDistance = Math.abs(x - riverAxis);
    if (riverDistance < 3.0 + 0.36 * Math.sin(y / 8)) return [riverDistance < 1.1 ? water : shallow, 0];
    if (riverDistance < 5.3 && ripple > 0.3) return [silt, 0];

    const gate = bell(x, 46, 20);
    const foothill = 14 - 9 * gate + 2 * Math.sin(x / 9 + (y < outlet ? 0 : 1.3));
    const slope = Math.max(0, narrow - foothill + ripple);
    const landEast = 1 - 0.65 * bell(x, 104, 26);
    const rise = (1 - Math.exp(-slope / 9)) * (4 + 2.5 * gate) * landEast;
    const level = Math.round(rise * Math.min(1, Math.max(0, (riverDistance - 3.2) / 12)));
    if (level >= 3 && ripple > -0.27) return [rock, level];
    const track = x < riverAxis - 4 && narrow < 1.9 + 0.45 * ripple;
    return [track ? dirt : level >= 3 || ripple > 0.1 ? dryGrass : grass, level];
}

function frontierHills(x, y, ripple, baideng) {
    if (baideng) {
        const summit = Math.hypot((x - 65 + 0.31 * (y - 52)) / 20, (y - 53) / 16);
        const shoulder = Math.hypot((x - 83) / 13, (y - 39) / 13);
        const ridge = 6.8 * Math.exp(-(summit ** 2)) + 2.2 * Math.exp(-(shoulder ** 2));
        const level = Math.round(Math.max(0, 0.6 + ridge + 0.24 * ripple));
        return [level > 3 && ripple > 0.45 ? rock : ripple > -0.32 ? dryGrass : dirt, level];
    }
    const axis = 37 + 12 * bell(x, 32, 17) - 10 * bell(x, 79, 15) + 1.6 * Math.sin(x / 8);
    const notch = bell(x, 61, 14);
    const distance = Math.max(0, axis - y + 1.5 * ripple);
    const level = Math.round((1 - Math.exp(-distance / 12)) * (5.9 - 3.4 * notch + 0.55 * ripple));
    return [level >= 2 && ripple > -0.23 ? rock : ripple < -0.38 ? grass : dryGrass, level];
}

function yunzhong(x, y, ripple) {
    const edge = 36 + 7 * bell(x, 38, 19) - 5 * bell(x, 92, 21);
    const slope = Math.max(0, edge - y + 2.4 * ripple);
    const level = Math.round((1 - Math.exp(-slope / 14)) * (3.2 + 0.4 * ripple));
    return [ripple < -0.53 ? dirt : ripple > 0.26 ? grass : dryGrass, level];
}

function fei(x, y, ripple) {
    const fan = 30 + 12 * bell(y, 59, 25) - 6 * bell(y, 100, 17);
    const slope = Math.max(0, fan - x + 1.7 * ripple);
    const level = Math.round((1 - Math.exp(-slope / 13)) * (3 + 0.45 * ripple));
    return [ripple > 0.49 ? dirt : ripple < -0.22 ? grass : dryGrass, level];
}

const maps = [
    { id: 'evt_0266', title: '云中', year: 300, lat: 40.273, lng: 111.14,
        sample: yunzhong, terrainNote: '阴山远坡与连续开阔草地' },
    { id: 'evt_0290', title: '鄢郢', year: 278, lat: 30.35, lng: 112.18, waterway: 'man_river',
        sample: (x, y, n) => floodedPlain(x, y, n, false), terrainNote: '西侧引水、城郊漫水与湿土' },
    { id: 'evt_0335', title: '平阳', year: 234, lat: 36.1, lng: 114.39, waterway: 'zhang_river',
        crossing: { center: 94, bend: 8, width: 4, shoal: 67, phase: 0.2, relief: 1, northBank: false },
        terrainNote: '漳水北侧平原及一侧低河滩' },
    { id: 'evt_0336', title: '肥', year: 233, lat: 38.13, lng: 114.59,
        sample: fei, terrainNote: '太行山前缓坡和低平开阔地' },
    { id: 'evt_0343', title: '大梁', year: 225, lat: 34.8, lng: 114.31, waterway: 'honggou',
        sample: (x, y, n) => floodedPlain(x, y, n, true), terrainNote: '低平原野、引水与城外漫水' },
    { id: 'evt_0357', title: '高阙河套', year: 215, lat: 41.195, lng: 107.166,
        sample: (x, y, n) => frontierHills(x, y, n, false), terrainNote: '阴山山脚、关口与开阔草地' },
    { id: 'evt_0368', title: '巨鹿', year: 207, lat: 37.22, lng: 115.04, waterway: 'zhang_river',
        crossing: { center: 88, bend: 6, width: 3.3, shoal: 48, phase: 1.1, relief: 1, northBank: false },
        terrainNote: '漳水靠一侧，巨鹿城外围置开阔平地' },
    { id: 'evt_0372', title: '彭城', year: 205, lat: 34.27, lng: 117.18, waterway: 'si_river',
        crossing: { center: 77, bend: -12, width: 4.6, shoal: 74, phase: 0.6, relief: 1, northBank: false },
        terrainNote: '彭城外围平地与泗水滩岸' },
    { id: 'evt_0373', title: '井陉', year: 205, lat: 38.02, lng: 114, waterway: 'mianman_river',
        sample: jingxing, terrainNote: '收束山口、谷外展地和绵蔓水' },
    { id: 'evt_0374', title: '潍水', year: 204, lat: 36.42, lng: 119.41, waterway: 'wei_river',
        crossing: { center: 56, bend: 11, width: 7, shoal: 58, phase: 0.3, relief: 1.2, northBank: true },
        terrainNote: '潍水开阔河谷、浅滩及两岸低阶地' },
    { id: 'evt_0375', title: '成皋', year: 203, lat: 34.81, lng: 113.17, waterway: 'si_crossing',
        crossing: { center: 61, bend: -8, width: 4.6, shoal: 58, phase: 1.7, relief: 4.2, northBank: true },
        terrainNote: '成皋山脚、汜水弯道与渡口浅滩' },
    { id: 'evt_0380', title: '白登', year: 200, lat: 40.08, lng: 113.3,
        sample: (x, y, n) => frontierHills(x, y, n, true), terrainNote: '孤立丘脊、开阔绕山坡脚与北地冬景' },
];

for (const { id, title, year, lat, lng, waterway, sample, crossing, terrainNote } of maps) {
    const terrain = new Array(size * size);
    const layer = new Array(size * size).fill(-1);
    const elev = new Array(size * size);
    const objects = [];
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const ripple = 0.63 * Math.sin(x / 6.3 + y / 5.9) + 0.37 * Math.sin(x / 3.8 - y / 5.2);
            const [ground, level] = crossing ? riverCrossing(x, y, ripple, crossing) : sample(x, y, ripple);
            const cell = x * size + y; // Scene13 转置前的存储布局。
            terrain[cell] = ground;
            elev[cell] = level;
            if (ground === rock) layer[cell] = rock;
            const scatter = (Math.imul(x + year, 374761393) ^ Math.imul(y, 668265263)) >>> 0;
            if (ground === grass && level > 0 && scatter % 27 === 0) {
                objects.push({ id: 411, name: 'FORTR', kind: '树/灌木', x: y + 0.5, y: x + 0.5,
                    cell, clearW: 0.5, clearH: 0.5, cells: [cell] });
            }
        }
    }
    const map = {
        header: {
            formatVersion: 1, script: 'Act1AncientGeo', seed: year, size, usedSkeleton: true, fixedOrientation: true, preserveElev: true,
            skeleton: { siteId: id, lat, lng, water: waterway },
            waterVariant: waterway ? 'river' : 'none',
            bakedRiverBanks: Boolean(waterway),
            dryWinterGround: ['evt_0335', 'evt_0336', 'evt_0368', 'evt_0373', 'evt_0374'].includes(id),
            floodedOutskirts: id === 'evt_0290' || id === 'evt_0343',
        },
        source: `${title}战术地形重建（${terrainNote}）`,
        width: size, height: size, terrain, layer, elev, objects,
    };
    writeFileSync(new URL(`../public/battlefields/site_${id}.json`, import.meta.url), `${JSON.stringify(map)}\n`);
}
