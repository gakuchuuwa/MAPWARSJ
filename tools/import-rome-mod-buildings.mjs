// 把本机「Rome at War」模组的房子转成城池拼装用的素材目录：
//   古埃及 → EGYPT_*、巴比伦 → BABYLON_*、罗马 → ROMAN_*、凯尔特圆草屋 → CELTIC_*
// 用法：node tools/import-rome-mod-buildings.mjs，跑完接着跑 node scratch/_gen_sprite_sizes.mjs 登记尺寸与锚点。
// 模组素材是别人做的，只在本机用：这四个前缀已写进 .vercelignore 与 tools/github_mirror.cjs，不上线、不推公开仓库。
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const SRC = 'public/rome-at-war/buildings';
const DST = 'public/SUCAI_BUILDING';
const PREFIX = { meso: 'EGYPT', orie: 'BABYLON', medi: 'ROMAN', celtic: 'CELTIC' };
/** 占地格数，与 DE 同类建筑相同 */
const TILES = { house: 2, mill: 2, tower: 1, barracks: 3, stable: 3, archery_range: 3, blacksmith: 3, monastery: 3, market: 4, university: 4, town_center: 4, siege_workshop: 4, castle: 4 };
/** 大城用的单件地标：模组文件名 → [素材目录名, 占地格数] */
const LANDMARKS = {
    b_cothon: ['ROMAN_COTHON_AGE3', 6], b_scen_roman_hippodrome: ['ROMAN_CIRCUS_AGE3', 5], b_all_forum_idlea: ['ROMAN_FORUM_AGE3', 4],
    b_asia_wonder_koreans: ['ROMAN_LIGHTHOUSE_AGE3', 6], b_medi_wonder_italians: ['ROMAN_BASILICA_AGE3', 5], b_asia_wonder_chinese: ['ROMAN_TEMPLE_AGE3', 5],
};
/** 模组图是两倍像素；一格菱形高 48px */
const SCALE = 0.5, TILE_H = 48;
/** 最低点不在占地前角的几件：前角在原图里的位置 */
const FRONT = {
    meso_market_age2: [350, 412], meso_monastery_age3: [334, 494],
    meso_siege_workshop_age3: [406, 484], meso_university_age4: [425, 558],
    orie_market_age2: [400, 404], orie_market_age3: [448, 468],
    orie_market_age4: [444, 460], orie_siege_workshop_age3: [380, 470],
    medi_mill_age2: [270, 362], medi_mill_age3: [290, 340],
    medi_barracks_age3: [324, 388], medi_siege_workshop_age3: [422, 508],
    medi_town_center_age2: [300, 440], b_cothon: [558, 628],
};

async function load(file) {
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return { data, w: info.width, h: info.height };
}
function frontCorner({ data, w, h }) {
    let low = 0;
    const xs = [];
    for (let y = h - 1; y >= 0 && !low; y--) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 128) { low = y; break; }
    for (let x = 0; x < w; x++) for (let y = low; y >= low - 3; y--) if (data[(y * w + x) * 4 + 3] > 128) { xs.push(x); break; }
    return [(xs[0] + xs[xs.length - 1]) / 2, low + 3];
}
/** 模组把势力色画成纯红：换成中性灰底，另出一张白色遮罩，与 DE 素材同一格式 */
function splitTeamColour({ data }) {
    const mask = Buffer.alloc(data.length, 255);
    for (let i = 0; i < data.length; i += 4) {
        const r = data[i], side = Math.max(data[i + 1], data[i + 2]);
        const team = data[i + 3] > 8 && r > 50 && side < r * 0.3;
        mask[i + 3] = team ? data[i + 3] : 0;
        if (!team) continue;
        const grey = Math.min(235, Math.round(r * 0.72 + side * 0.4));
        data[i] = grey; data[i + 1] = Math.round(grey * 0.96); data[i + 2] = Math.round(grey * 0.88);
    }
    return mask;
}
async function write(name, img, mask, anchor, source, tiles) {
    const dir = path.join(DST, name);
    fs.mkdirSync(dir, { recursive: true });
    const w = Math.round(img.w * SCALE), h = Math.round(img.h * SCALE);
    const shrink = (buf) => sharp(buf, { raw: { width: img.w, height: img.h, channels: 4 } }).resize(w, h, { fit: 'fill' }).png({ compressionLevel: 9 }).toBuffer();
    const base = await shrink(img.data);
    fs.writeFileSync(path.join(dir, 'frames.png'), base);
    if (mask) {
        fs.writeFileSync(path.join(dir, 'preview.png'), base);
        fs.writeFileSync(path.join(dir, 'frames.pc.png'), await shrink(mask));
    }
    fs.writeFileSync(path.join(dir, '_meta.json'), JSON.stringify({
        name, frames: 1, box_w: w, box_h: h, anchor_x: Math.round(anchor[0] * SCALE), anchor_y: Math.round(anchor[1] * SCALE), mod_source: source, ...(tiles ? { footprint: [tiles, tiles] } : {}),
    }, null, 2));
}

let n = 0;
for (const file of fs.readdirSync(SRC)) {
    const m = /^b_(meso|orie|medi|celtic)_([a-z_]+)_age([234])\.webp$/.exec(file);
    if (!m || !TILES[m[2]]) continue;
    const [, set, kind, age] = m;
    const key = `${set}_${kind}_age${age}`, name = `${PREFIX[set]}_${kind.toUpperCase()}_AGE${age}`;
    const img = await load(path.join(SRC, file));
    const front = FRONT[key] ?? frontCorner(img);
    const half = TILES[kind] * TILE_H;                    // 前角到占地中心（两倍像素下）
    await write(name, img, splitTeamColour(img), [front[0], front[1] - half], file);
    const rubble = file.replace('.webp', '_rubble.webp');
    if (fs.existsSync(path.join(SRC, rubble))) {
        const r = await load(path.join(SRC, rubble));
        splitTeamColour(r);
        const low = frontCorner(r);
        await write(`${name}_RUBBLE`, r, null, [r.w / 2, Math.max(r.h / 2, low[1] - half)], rubble);
    }
    n++;
}
for (const [file, [name, tiles]] of Object.entries(LANDMARKS)) {
    const img = await load(path.join(SRC, `${file}.webp`));
    const front = FRONT[file] ?? frontCorner(img);
    await write(name, img, splitTeamColour(img), [front[0], front[1] - tiles * TILE_H], `${file}.webp`, tiles);
    n++;
}
console.log(`转换 ${n} 件`);
