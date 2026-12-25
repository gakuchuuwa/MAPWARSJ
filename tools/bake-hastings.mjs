// node tools/bake-hastings.mjs
//
// 黑斯廷斯战场（1066 年 10 月 14 日）专属底图 · 逐场优化。
//
// 地貌直接取真实高程（Terrarium z13，本机 cache；1066 年的丘脊与谷地与此同形）：
//   森拉克山脊（今 Battle Abbey 一线，约 83 m）横贯地图中部；脊北先是巴特尔镇所在的浅谷（约 58–62 m），
//   再抬到卡尔德贝克山（约 101 m）；脊南坡落到约 52–55 m 的低地（诺曼军列阵处），
//   更南 1 km 的特勒姆山约 60 m（威廉最初列阵处）。
// 因此：英军主力（哈罗德二世）在脊顶结成盾墙，诺曼军（征服者威廉）自南面低地仰攻。
//
// 史料：《盎格鲁-撒克逊编年史》《巴约挂毯》与维基「Battle of Hastings」所述：
//   英军据森拉克山脊，前方与两翼坡陡，脊后有林；诺曼军自南面特勒姆山方向推进，先弓手、再步卒、后骑士，
//   佯退诱敌离坡；黄昏哈罗德战死。村庄、修道院均为战后之物，不入图。
//
// 古岸线、林地边界、沼泽范围无精确史载，按「山脊—浅谷—林地」的相对关系作战术尺度示意。
import fs from 'node:fs';
import sharp from 'sharp';
import { cellLatLng, CELLS, tileIndex } from '../tools/rms/skeleton.mjs';

const LAT = 50.9147, LNG = 0.4878;
const SIZE = CELLS;               // 120
const Z = 13, TS = 256;
const SITE_ID = 'bf_fcam7_3';

// DE 地形 id（见 src/data/battlefield/deTerrainData.ts）
const T = {
  grass: 9,        // Grass 3
  dryGrass: 100,   // Dry Grass
  dirt: 3,         // Dirt 3
  beach: 2,        // Beach（泥滩，做谷底湿地）
  wood: 20,        // Forest, Oak Bush
  scrub: 89,       // Forest, Bush
  rock: 40,        // Rock 1
};

// ── 真实高程 ────────────────────────────────────────────────
const idx = tileIndex();
const webMerc = (lat, lng) => { const n = 2 ** Z * TS, r = (lat * Math.PI) / 180; return [(lng + 180) / 360 * n, (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n]; };

const lat = new Float64Array(SIZE * SIZE), lng = new Float64Array(SIZE * SIZE);
const px = new Float64Array(SIZE * SIZE), py = new Float64Array(SIZE * SIZE);
const need = new Set();
for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
  const i = y * SIZE + x;
  const [la, ln] = cellLatLng(x, y, LAT, LNG);
  lat[i] = la; lng[i] = ln;
  const [gx, gy] = webMerc(la, ln);
  px[i] = gx; py[i] = gy;
  need.add(`${Math.floor(gx / TS)}_${Math.floor(gy / TS)}`);
}
const missing = [...need].filter((k) => !idx.has(k));
if (missing.length) {
  console.error('缺高程瓦片：' + missing.join(' ') + '（先补 scratch/tiles_z13）');
  process.exit(1);
}
const raw = new Map();
for (const k of need) {
  const { data } = await sharp(idx.get(k)).raw().toBuffer({ resolveWithObject: true });
  raw.set(k, data);
}
let H = new Float64Array(SIZE * SIZE);
for (let i = 0; i < SIZE * SIZE; i++) {
  const tx = Math.floor(px[i] / TS), ty = Math.floor(py[i] / TS), data = raw.get(`${tx}_${ty}`);
  const fx = px[i] - tx * TS, fy = py[i] - ty * TS;
  const ix = Math.min(TS - 2, Math.floor(fx)), iy = Math.min(TS - 2, Math.floor(fy));
  const a = fx - ix, b = fy - iy;
  const g = (m, n) => { const o = ((iy + n) * TS + (ix + m)) * 3; return data[o] * 256 + data[o + 1] + data[o + 2] / 256 - 32768; };
  H[i] = g(0, 0) * (1 - a) * (1 - b) + g(1, 0) * a * (1 - b) + g(0, 1) * (1 - a) * b + g(1, 1) * a * b;
}
const h0min = Math.min(...H), h0max = Math.max(...H);

// 3×3 平滑两遍：去掉 DEM 的格点噪声，留下丘脊与坡脚（DE 的丘是团块，不是噪点）
const blur = (src) => {
  const out = new Float64Array(src.length);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    let s = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) continue;
      s += src[ny * SIZE + nx]; n++;
    }
    out[y * SIZE + x] = s / n;
  }
  return out;
};
H = blur(blur(H));

const hmin = Math.min(...H), hmax = Math.max(...H);
const relief = hmax - hmin;
/** 高程级：0–7，真实高差等分后再以中位级为轴拉开 1.5 倍 —— 森拉克脊到坡脚的真实落差约 30 m（2.5 级），
 *  战术尺度上要能一眼看出「仰攻的陡坡」，故按示意尺度夸张（不改变脊线位置与走向）。 */
const RIDGE_EXAGGERATION = 1.5;
const level = (h) => {
  const raw = ((h - hmin) / relief) * 7;
  return Math.max(0, Math.min(7, 3.5 + (raw - 3.5) * RIDGE_EXAGGERATION));
};

// ── 噪声（用于林缘、草色斑块，不用等距直线）────────────────────
const hash2 = (x, y, seed) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const smooth = (t) => t * t * (3 - 2 * t);
const noise = (u, v, seed) => {
  const x0 = Math.floor(u), y0 = Math.floor(v), fx = smooth(u - x0), fy = smooth(v - y0);
  const a = hash2(x0, y0, seed), b = hash2(x0 + 1, y0, seed);
  const c = hash2(x0, y0 + 1, seed), d = hash2(x0 + 1, y0 + 1, seed);
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
};
const fbm = (u, v, seed) => 0.6 * noise(u, v, seed) + 0.3 * noise(u * 2.1, v * 2.1, seed + 7) + 0.1 * noise(u * 4.3, v * 4.3, seed + 13);

// ── 逐格定地形 ──────────────────────────────────────────────
const terrain = new Array(SIZE * SIZE).fill(T.dryGrass);
const layer = new Array(SIZE * SIZE).fill(-1);
const elev = new Array(SIZE * SIZE).fill(0);
const objects = [];

const mPerLat = 111320, mPerLng = 111320 * Math.cos((LAT * Math.PI) / 180);
let woodCells = 0, scrubCells = 0, marshCells = 0;

for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
  const i = y * SIZE + x;
  const north = (lat[i] - LAT) * mPerLat;          // 正北为 +（米）
  const east = (lng[i] - LNG) * mPerLng;           // 正东为 +（米）
  const lv = level(H[i]);
  elev[i] = Math.round(lv);   // DE 地形级是整级台阶，台阶边才能让人一眼看出脊线与坡脚

  // 坡度（级/格）：南北脊的陡坡与脊后缓坡分得开
  const xl = Math.max(0, x - 1), xr = Math.min(SIZE - 1, x + 1);
  const yl = Math.max(0, y - 1), yr = Math.min(SIZE - 1, y + 1);
  const dhx = level(H[y * SIZE + xr]) - level(H[y * SIZE + xl]);
  const dhy = level(H[yr * SIZE + x]) - level(H[yl * SIZE + x]);
  const slope = Math.hypot(dhx, dhy);

  // 森拉克脊顶一线（哈罗德盾墙）+ 两军展开地：留空，不种树
  const onRidge = Math.abs(north) < 170;
  const fieldSouth = north < -170 && north > -760 && Math.abs(east) < 900;  // 诺曼军仰攻的开阔坡
  const clearing = onRidge || fieldSouth;

  // 谷底湿地（脊南坡脚一线、北侧浅谷各一处）：秋雨后的软地
  const wetBand = (north < -330 && north > -680 && Math.abs(east) < 760)
    || (north > 120 && north < 340 && Math.abs(east) < 520);
  const wet = wetBand && lv < 2.0 && fbm(east / 150, north / 150, 91) > 0.45;

  // 林地：脊北的卡尔德贝克山地与东侧韦尔德林缘（史料：脊后有林、两翼有树）
  const northWood = north > 300 && fbm(east / 260, north / 260, 17) > 0.46;
  const eastWood = east > 820 && north > -420 && east < 1450 && fbm(east / 220, north / 220, 29) > 0.5;
  const westEdge = east < -1100 && fbm(east / 160, north / 160, 41) > 0.6;
  const wood = !clearing && !wet && (northWood || eastWood || westEdge);

  if (wood) {
    terrain[i] = T.wood;
    woodCells++;
  } else if (!clearing && !wet && fbm(east / 95, north / 95, 53) > 0.76) {
    terrain[i] = T.scrub;          // 林缘与荒坡灌丛
    scrubCells++;
  } else if (wet) {
    terrain[i] = fbm(east / 60, north / 60, 67) > 0.5 ? T.dirt : T.beach;   // 软地/泥滩
    marshCells++;
  } else if (slope > 1.0 && fbm(east / 80, north / 80, 83) > 0.8) {
    terrain[i] = T.dirt;           // 陡坡露出的白垩土/踩踏土痕
  } else if (slope > 0.9 && fbm(east / 55, north / 55, 97) > 0.8) {
    terrain[i] = T.rock;           // 白垩石脊
  } else {
    // 草色跟湿度与坡位走：谷底与阴坡更绿，脊顶与南坡十月放牧过的短草更干
    const damp = lv + 0.9 * (fbm(east / 140, north / 140, 71) - 0.5);
    terrain[i] = damp < 2.2 ? T.grass : T.dryGrass;
  }
}

// ── 物件：树随林走，草簇与碎石点缀 ──────────────────────────
const put = (name, x, y, kind) => objects.push({ id: 0, name, kind, x: x + 0.5, y: y + 0.5, cell: y * SIZE + x, clearW: 0.5, clearH: 0.5, cells: [y * SIZE + x] });
const treeMix = (u) => {
  // 十月英格兰低地橡树林：橡为主，混少量空地与灌丛
  if (u < 0.10) return 'BUSH';
  if (u < 0.16) return 'PLAN_SHRUB_GREEN';
  if (u < 0.20) return 'STUMP2';
  return 'FOAK';
};
for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
  const i = y * SIZE + x;
  const t = terrain[i];
  const r = hash2(x, y, 5);
  if (t === T.wood) {
    if (r < 0.97) put(treeMix(hash2(x, y, 11)), x, y, '树/灌木');
  } else if (t === T.scrub) {
    if (r < 0.42) put(r < 0.18 ? 'BUSH' : 'PLAN_SHRUB_GREEN', x, y, '树/灌木');
  } else if (t === T.dryGrass) {
    if (r < 0.10) put('GRASS_DRY', x, y, '草');
  } else if (t === T.grass) {
    if (r < 0.12) put('GRASS_GREEN', x, y, '草');
  } else if (t === T.rock) {
    // 白垩石脊只留在陡坡上；战场中间不摆大石堆
    if (r < 0.35) put('ROCK1', x, y, '岩石/山');
  }
}

// ── 输出 ────────────────────────────────────────────────────
// ── 营盘：攻方军营的踩实土地面 ───────────────────────────────
// 营地由引擎按出兵口排布，实测中排出兵口格心在 (59.5, 111.6)；围栏整圈约 10×11.6 格。
// 这里把这一块菱形铺成 Dirt 3（踩实的干土），与参考图营内黄土一致；营盘里不再留树与草簇。
// ⚠️ 坐标系：烘焙数组是「转置前」布局，引擎 transposeMapData 后 运行期格 (gx,gy) = 烘焙格 (x=gy, y=gx)。
//    实测营心运行期格 (59.5, 111.6) ⇒ 烘焙格 (x=111.6, y=59.5)。
const CAMP = { x: 111.6, y: 59.5, rx: 5.8, ry: 5.2 };
const inCamp = (x, y) => Math.abs(x + 0.5 - CAMP.x) / CAMP.rx + Math.abs(y + 0.5 - CAMP.y) / CAMP.ry <= 1;
for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (inCamp(x, y)) terrain[y * SIZE + x] = T.dirt;

for (let k = objects.length - 1; k >= 0; k--) {
  const o = objects[k];
  if (inCamp(Math.floor(o.x), Math.floor(o.y))) objects.splice(k, 1);
}
const map = {
  header: {
    formatVersion: 1,
    script: 'HastingsGeo1066',
    seed: 1066,
    size: SIZE,
    usedSkeleton: true,
    fixedOrientation: true,
    preserveElev: true,
    waterVariant: 'none',
    skeleton: { siteId: SITE_ID, lat: LAT, lng: LNG, water: 'none', hmin: +hmin.toFixed(1), hmax: +hmax.toFixed(1) },
  },
  source: '黑斯廷斯战场 1066-10-14 专属底图：高程取本机 Terrarium z13 真实数据（森拉克山脊—北侧浅谷—卡尔德贝克山—南面低地—特勒姆山）。'
    + '英军（哈罗德二世）据脊顶，诺曼军（征服者威廉）自南面仰攻。林地与湿地边界为战术尺度示意，村庄与修道院为战后之物不入图。',
  width: SIZE,
  height: SIZE,
  terrain,
  layer,
  elev,
  objects,
};

const out = new URL('../public/battlefields/site_bf_fcam7_3.json', import.meta.url);
fs.writeFileSync(out, JSON.stringify(map));


const hist = {};
for (const t of terrain) hist[t] = (hist[t] || 0) + 1;
const pct = (n) => (100 * n / (SIZE * SIZE)).toFixed(1) + '%';
console.log(`高程 ${hmin.toFixed(1)}–${hmax.toFixed(1)} m（原始 ${h0min.toFixed(1)}–${h0max.toFixed(1)}） 高差 ${relief.toFixed(1)} m`);
console.log(`森林 ${pct(woodCells)} · 灌丛 ${pct(scrubCells)} · 湿地 ${pct(marshCells)} · 物件 ${objects.length}`);
console.log('地形分布', Object.entries(hist).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${pct(v)}`).join(' '));
console.log('写入', out.pathname);










