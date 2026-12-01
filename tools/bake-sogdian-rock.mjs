// node tools/bake-sogdian-rock.mjs
// 阿里安《亚历山大远征记》IV.18–19：四侧陡崖、岩顶积雪、崖面局部露岩。
// 据点位置沿用现有落点，绝壁和岩台轮廓按战术尺度重建。
import { writeFileSync } from 'node:fs';

const size = 120;
const terrain = new Array(size * size);
const layer = new Array(size * size).fill(-1);
const elev = new Array(size * size);
const objects = [];
const snow = 32;
const rock = 40;

function noise(x, y) {
    return 0.49 * Math.sin(x / 5.8 + y / 8.3)
        + 0.33 * Math.cos(x / 10.3 - y / 5.5)
        + 0.18 * Math.sin(x / 3.1 + y / 2.9);
}

function rise(distance, from, to) {
    const t = Math.max(0, Math.min(1, (distance - from) / (to - from)));
    return t * t * (3 - 2 * t);
}

for (let x = 0; x < size; x++) {
    for (let y = 0; y < size; y++) {
        const dx = x - 60;
        const dy = y - 60;
        const shape = noise(x, y);
        const angle = Math.atan2(dy, dx);
        const radius = Math.hypot((dx + 0.24 * dy) / 12.5, (dy - 0.1 * dx) / 15);
        const rim = 1 + 0.12 * Math.sin(angle * 3 + 0.6) + 0.08 * Math.cos(angle * 5 - 0.4);
        const fromRim = radius - rim;
        const mesa = 1 - rise(fromRim, -0.19, 0.47);
        const foothill = Math.max(0, 2.7 * (1 - rise(fromRim, 0.43, 1.45)));
        const outerRidges = 2.2 * rise(0.85 * dx - dy, 37, 64) + 1.8 * rise(dy - 0.35 * dx, 32, 52);
        const summit = Math.hypot(dx / 9, dy / 11) < 1;
        const index = x * size + y; // Scene13 转置前的存储布局。
        elev[index] = summit ? 7 : Math.min(7, Math.max(0, Math.round(Math.max(7 * mesa, foothill, outerRidges + shape * 0.7))));
        const cliff = !summit && fromRim > -0.2 && fromRim < 0.67 + 0.26 * shape;
        const scree = !summit && fromRim < 1.15 && shape > 0.44;
        terrain[index] = cliff || scree ? rock : snow;
        if (cliff || scree) layer[index] = rock;

        const stoneSeed = (Math.imul(x + 327, 374761393) ^ Math.imul(y, 668265263)) >>> 0;
        if (fromRim > 0.32 && fromRim < 1.27 && stoneSeed % 29 === 0) {
            const [id, name] = stoneSeed % 2 === 0 ? [1323, 'ROCKF1'] : [1324, 'ROCKF2'];
            objects.push({ id, name, kind: '岩石', x: y + 0.5, y: x + 0.5,
                cell: index, clearW: 0.5, clearH: 0.5, cells: [index] });
        }
    }
}

const siteId = 'city_suogediyanayan';
const map = {
    header: {
        formatVersion: 1,
        script: 'SogdianRockAncientGeo',
        seed: 327,
        size,
        usedSkeleton: true,
        fixedOrientation: true,
        preserveElev: true,
        skeleton: { id: siteId, siteId, lat: 38.21, lng: 67.02 },
    },
    source: '粟特岩战术地形重建（积雪岩顶、四侧绝壁、岩脚碎石）',
    width: size,
    height: size,
    terrain,
    layer,
    elev,
    objects,
};

writeFileSync(new URL(`../public/battlefields/site_${siteId}.json`, import.meta.url), `${JSON.stringify(map)}\n`);
