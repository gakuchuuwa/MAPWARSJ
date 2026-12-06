/**
 * 以战略地图 ZOOM 13 平面数据（Terrarium z13 高程 + WorldCover 10m 水体）为参考底稿，
 * 自动生成 DE 斜 45° 等轴测菱形网格战术战场地图（样板：evt_0988 剑阁绵竹之战）。
 *
 * 设计要点：
 * 1. 地形完全以 ZOOM 13 平面图（3km × 3km，15m/px）真实高程与水系为骨架（剑阁海拔 487~1146m，高差 659m）；
 * 2. 高程范围从 1–7 扩展至 0–16 级：山地本体全部由层层起伏的分阶高地与立体丘脊构成，绝不用大山贴图在平地上假充山地；
 * 3. 同一海拔带内绝不做成死板平地或大斜板：在河谷低地、山腰阶地与高山脊背上均按种子随机分布大小、朝向各异的平顶高地、弯曲短脊与凹鞍；
 * 4. DE 的山贴图（MOUNTAIN_*）仅作为峰顶冠冕立在全图最高的两座 15~16 级主峰尖顶上做「山峰」；
 * 5. 充分调动 DE 全套协调素材：地表六槽、竹林、松杉、青冈、红枫、山桃、垂柳、灌丛、野果、蕨草、百花、枫叶贴花、树桩倒木、青灰石灰岩/苔石/石矿、鱼鳖芦苇睡莲与巴蜀原生鸟兽。
 *
 * 用法：node tools/bake-z13-jiange.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { tileIndex } from './rms/skeleton.mjs';

const N = 120;
const CELL_M = 25;
const Z = 13;
const TS = 256;
const MAX_ELEV = 16;

const SITE_ID = 'evt_0988';
const LAT0 = 32.28;
const LNG0 = 105.53;
const SEED = 3730988;
const WC_FILE = 'scratch/worldcover/site_cache/grid_32.2800_105.5300.json';
const OUT_FILE = 'public/battlefields/site_evt_0988.json';

let rngState = SEED >>> 0;
function rnd() {
    rngState = (Math.imul(rngState, 1664525) + 1013904223) >>> 0;
    return rngState / 4294967296;
}
function hash2(x, y, salt = 0) {
    let h = (Math.imul(x + 31, 374761393) ^ Math.imul(y + 17, 668265263) ^ Math.imul(salt + 1, 1274126177)) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function smoothstep(a, b, v) {
    const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
}
function vnoise(x, y, salt = 0) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const n00 = hash2(ix, iy, salt), n10 = hash2(ix + 1, iy, salt);
    const n01 = hash2(ix, iy + 1, salt), n11 = hash2(ix + 1, iy + 1, salt);
    return (n00 * (1 - ux) + n10 * ux) * (1 - uy) + (n01 * (1 - ux) + n11 * ux) * uy;
}
function fbm(x, y, salt = 0) {
    return (
        (vnoise(x, y, salt) - 0.5) * 1.0 +
        (vnoise(x * 2.07, y * 2.07, salt + 11) - 0.5) * 0.5 +
        (vnoise(x * 4.13, y * 4.13, salt + 23) - 0.5) * 0.25
    );
}

function webMercPx(lat, lng) {
    const scale = (2 ** Z) * TS;
    const r = (lat * Math.PI) / 180;
    return [
        ((lng + 180) / 360) * scale,
        ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * scale,
    ];
}

async function buildFromZoom13() {
    const idx = tileIndex();
    const cosLat = Math.cos((LAT0 * Math.PI) / 180);

    // ── 1. 在屏幕网格 (gx: 0..119 西→东, gy: 0..119 北→南) 采样 ZOOM 13 平面高程瓦片 ──
    const needTiles = new Set();
    const sampleCoords = new Array(N * N);
    for (let gy = 0; gy < N; gy++) {
        for (let gx = 0; gx < N; gx++) {
            const dEast = (gx - 59.5) * CELL_M;
            const dNorth = (59.5 - gy) * CELL_M;
            const lat = LAT0 + dNorth / 111320;
            const lng = LNG0 + dEast / (111320 * cosLat);
            const [px, py] = webMercPx(lat, lng);
            sampleCoords[gy * N + gx] = { dEast, dNorth, px, py };
            for (const dx of [0, 1]) for (const dy of [0, 1]) {
                needTiles.add(`${Math.floor((px + dx) / TS)}_${Math.floor((py + dy) / TS)}`);
            }
        }
    }

    const tilePixels = new Map();
    for (const key of needTiles) {
        if (!idx.has(key)) continue;
        const { data } = await sharp(idx.get(key)).raw().toBuffer({ resolveWithObject: true });
        tilePixels.set(key, data);
    }

    const demAtPx = (gxPx, gyPx) => {
        const tx = Math.floor(gxPx / TS), ty = Math.floor(gyPx / TS);
        const data = tilePixels.get(`${tx}_${ty}`);
        if (!data) return 500;
        const ix = Math.max(0, Math.min(TS - 1, gxPx - tx * TS));
        const iy = Math.max(0, Math.min(TS - 1, gyPx - ty * TS));
        const o = (iy * TS + ix) * 3;
        return data[o] * 256 + data[o + 1] + data[o + 2] / 256 - 32768;
    };

    const H = new Float64Array(N * N);
    let hMin = Infinity, hMax = -Infinity;
    for (let i = 0; i < N * N; i++) {
        const { px, py } = sampleCoords[i];
        const x0 = Math.floor(px - 0.5), y0 = Math.floor(py - 0.5);
        const fx = px - 0.5 - x0, fy = py - 0.5 - y0;
        const h =
            (demAtPx(x0, y0) * (1 - fx) + demAtPx(x0 + 1, y0) * fx) * (1 - fy) +
            (demAtPx(x0, y0 + 1) * (1 - fx) + demAtPx(x0 + 1, y0 + 1) * fx) * fy;
        H[i] = h;
        if (h < hMin) hMin = h;
        if (h > hMax) hMax = h;
    }

    // ── 2. 读取 WorldCover 10m 水体平面数据并顺着 Z13 河槽贯通清江水系 ──
    const wcRaw = JSON.parse(fs.readFileSync(WC_FILE, 'utf8')).waterGrid;
    const isWater = new Uint8Array(N * N);
    for (let gy = 0; gy < N; gy++) {
        for (let gx = 0; gx < N; gx++) {
            const { dEast, dNorth } = sampleCoords[gy * N + gx];
            const u = Math.round(-(dEast + dNorth) * Math.SQRT2 / 50 + 59.5);
            const v = Math.round((dEast - dNorth) * Math.SQRT2 / 50 + 59.5);
            if (u >= 0 && u < N && v >= 0 && v < N && wcRaw[v * N + u]) {
                isWater[gy * N + gx] = 1;
            }
        }
    }

    for (let pass = 0; pass < 2; pass++) {
        const nextW = new Uint8Array(isWater);
        for (let gy = 2; gy < N - 2; gy++) {
            for (let gx = 2; gx < N - 2; gx++) {
                const idx = gy * N + gx;
                if (isWater[idx] || H[idx] > hMin + 28) continue;
                let wNear = 0;
                for (let dy = -2; dy <= 2; dy++) {
                    for (let dx = -2; dx <= 2; dx++) {
                        if (dx === 0 && dy === 0) continue;
                        if (isWater[(gy + dy) * N + (gx + dx)]) wNear++;
                    }
                }
                if (wNear >= 7) nextW[idx] = 1;
            }
        }
        isWater.set(nextW);
    }

    // 沿西南最低河槽把清江主河道贯通至南界，无断节
    let curRiverX = 41.0;
    for (let gy = 54; gy < N; gy++) {
        const guideX = gy < 78 ? (41 - (gy - 54) * 0.65) : (25 - (gy - 78) * 0.28);
        let bestX = guideX, bestScore = Infinity;
        const xLo = Math.max(6, Math.floor(guideX - 6));
        const xHi = Math.min(48, Math.ceil(guideX + 6));
        for (let gx = xLo; gx <= xHi; gx++) {
            const score = H[gy * N + gx] * 0.6 + Math.abs(gx - guideX) * 2.2 - (isWater[gy * N + gx] ? 5.0 : 0);
            if (score < bestScore) { bestScore = score; bestX = gx; }
        }
        curRiverX = curRiverX * 0.65 + bestX * 0.35;
        const halfW = 2.6 + 0.55 * Math.sin(gy * 0.21);
        for (let gx = Math.max(0, Math.floor(curRiverX - halfW - 1)); gx <= Math.min(N - 1, Math.ceil(curRiverX + halfW + 1)); gx++) {
            if (Math.abs(gx - curRiverX) <= halfW) {
                isWater[gy * N + gx] = 1;
            }
        }
    }

    const distToWater = new Float32Array(N * N).fill(999);
    const bfs = [];
    for (let i = 0; i < N * N; i++) {
        if (isWater[i]) {
            distToWater[i] = 0;
            bfs.push(i);
        }
    }
    for (let head = 0; head < bfs.length; head++) {
        const cur = bfs[head];
        const cx = cur % N, cy = (cur / N) | 0;
        const cd = distToWater[cur];
        if (cd > 18) continue;
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            const nx = cx + dx, ny = cy + dy;
            if (nx < 0 || nx >= N || ny < 0 || ny >= N) continue;
            const step = dx !== 0 && dy !== 0 ? 1.414 : 1;
            const nd = cd + step;
            if (nd < distToWater[ny * N + nx]) {
                distToWater[ny * N + nx] = nd;
                bfs.push(ny * N + nx);
            }
        }
    }

    const waterDepthDist = new Float32Array(N * N).fill(0);
    for (let gy = 0; gy < N; gy++) {
        for (let gx = 0; gx < N; gx++) {
            const idx = gy * N + gx;
            if (!isWater[idx]) continue;
            let minLand = 99;
            for (let dy = -4; dy <= 4; dy++) {
                for (let dx = -4; dx <= 4; dx++) {
                    const nx = gx + dx, ny = gy + dy;
                    if (nx < 0 || nx >= N || ny < 0 || ny >= N) continue;
                    if (!isWater[ny * N + nx]) {
                        const d = Math.hypot(dx, dy);
                        if (d < minLand) minLand = d;
                    }
                }
            }
            waterDepthDist[idx] = minLand;
        }
    }

    // ── 3. 构建 0–16 级立体高地（Z13 分阶台地山脉 + 同海拔带随机多样化 DE 高地团块） ──
    const protectZones = [
        { gx: 20, gy: 46, r: 5.5 },
        { gx: 60, gy: 64, r: 5.5 },
    ];
    const protectWeightAt = (gx, gy) => {
        let w = 1.0;
        for (const pz of protectZones) {
            const d = Math.hypot(gx - pz.gx, gy - pz.gy);
            w = Math.min(w, smoothstep(pz.r * 0.6, pz.r * 1.6, d));
        }
        return w;
    };

    // 生成 78 组形态各异的 DE 平顶/脊状高地与凹鞍，确保同一海拔带内绝不平坦单调！
    const localHills = [];
    for (let k = 0; k < 78; k++) {
        const cx = 6 + rnd() * (N - 12);
        const cy = 6 + rnd() * (N - 12);
        const ci = Math.round(cy) * N + Math.round(cx);
        if (distToWater[ci] < 3.2) continue;
        const relH = (H[ci] - hMin) / Math.max(1, hMax - hMin);
        const isValleyBand = relH < 0.16;
        const isSaddle = !isValleyBand && k % 6 === 5;
        const angle = rnd() * Math.PI;
        // 混合圆润平顶高台、弯曲长脊与紧凑陡丘
        const shapeKind = k % 3;
        const len = shapeKind === 0
            ? (3.2 + rnd() * 3.5)
            : (5.2 + rnd() * 6.8);
        const wid = shapeKind === 0
            ? (2.8 + rnd() * 3.2)
            : (2.2 + rnd() * 3.4);
        const asym = 0.65 + rnd() * 0.70;
        const amp = isSaddle
            ? -(1.6 + rnd() * 1.8)
            : isValleyBand
                ? Math.round(1.5 + rnd() * 2.3) // 低海拔河谷内随机立起 2~4 级鲜明平顶高地！
                : Math.round(2.0 + rnd() * 2.8); // 山腰与高山阶地上随机立起 +2~+5 级独立子峰与台地！
        const flatTop = 0.42 + rnd() * 0.28; // 鲜明的 DE 平顶台面（42%~70% 平顶核 + 四周陡坡）
        localHills.push({ cx, cy, cosA: Math.cos(angle), sinA: Math.sin(angle), len, wid, asym, amp, flatTop });
    }

    // 额外在 Z13 东中主山梁（gx≈97, gy≈46）与东南绝顶主峰（gx≈96, gy≈97）锚定两座 15~16 级雄伟主峰基座
    const summitAnchors = [
        { cx: 96, cy: 96, rx: 12.5, ry: 10.5, topH: 15.5 },
        { cx: 98, cy: 44, rx: 11.5, ry: 10.0, topH: 14.5 },
    ];

    function sampleLocalHills(gx, gy) {
        let posBoost = 0;
        let negDip = 0;
        const warpX = gx + fbm(gx * 0.16, gy * 0.16, 71) * 1.8;
        const warpY = gy + fbm(gx * 0.16, gy * 0.16, 89) * 1.8;
        for (const h of localHills) {
            const dx = warpX - h.cx, dy = warpY - h.cy;
            if (Math.abs(dx) > h.len * 2.0 && Math.abs(dy) > h.len * 2.0) continue;
            const u = (dx * h.cosA + dy * h.sinA) / h.len;
            const vRaw = -dx * h.sinA + dy * h.cosA;
            const wSide = vRaw >= 0 ? h.wid * h.asym : h.wid / h.asym;
            const v = vRaw / wSide;
            const d = Math.hypot(u, v);
            if (d >= 1.0) continue;
            const profile = d <= h.flatTop ? 1.0 : 1.0 - smoothstep(h.flatTop, 1.0, d);
            if (h.amp >= 0) {
                posBoost = Math.max(posBoost, h.amp * profile);
            } else {
                negDip = Math.min(negDip, h.amp * profile);
            }
        }
        return posBoost + negDip;
    }

    // 把连续 Z13 海拔转化为带蜿蜒阶梯陡坎的 DE 山体基底（消除单调缓斜板，使每层山阶都有清晰的明暗折面与边坡岩石！）
    function terracedMacroElev(rawNorm, gx, gy) {
        const warp = fbm(gx * 0.09, gy * 0.09, 211) * 0.075;
        const t = Math.max(0, Math.min(1, rawNorm + warp)) * 12.5;
        // 每 2.5 级形成一层台地 + 陡坎过渡（既保留宏观高度走势，又形成层层叠叠的山体阶梯）
        const stepUnit = 2.5;
        const k = Math.floor(t / stepUnit);
        const f = (t - k * stepUnit) / stepUnit;
        const sharpRamp = smoothstep(0.52, 0.92, f);
        return (k + sharpRamp) * stepUnit;
    }

    const sElev = new Float32Array(N * N);
    for (let gy = 0; gy < N; gy++) {
        for (let gx = 0; gx < N; gx++) {
            const idx = gy * N + gx;
            if (isWater[idx]) {
                sElev[idx] = 0;
                continue;
            }
            const shoreFade = smoothstep(1.4, 4.6, distToWater[idx]);
            const pw = protectWeightAt(gx, gy);

            const aboveValley = Math.max(0, H[idx] - (hMin + 16));
            const macroNorm = aboveValley / Math.max(1, hMax - (hMin + 16));
            const macroTerrace = terracedMacroElev(macroNorm, gx, gy);

            const clumpElev = sampleLocalHills(gx, gy);
            let summitBoost = 0;
            for (const sa of summitAnchors) {
                const d = Math.hypot((gx - sa.cx) / sa.rx, (gy - sa.cy) / sa.ry);
                if (d < 1.0) {
                    const p = d <= 0.28 ? 1.0 : 1.0 - smoothstep(0.28, 1.0, d);
                    summitBoost = Math.max(summitBoost, sa.topH * p);
                }
            }

            let rawE = Math.max(macroTerrace + clumpElev * pw, summitBoost) * shoreFade;
            if (macroTerrace < 0.25 && clumpElev < 0.45) {
                rawE = 0; // 丘间保留干净的 0 级谷底通道，衬托周围 2~4 级高地拔地而起！
            }
            sElev[idx] = Math.max(0, Math.min(MAX_ELEV, Math.round(rawE)));
        }
    }

    // DE 梯级平滑约束：强制相邻格高度差 ≤ 1 级（每阶坡宽恰好 1 格 = 最经典的 DE 360° 明暗立体斜坡！）
    for (let pass = 0; pass < 20; pass++) {
        for (let gy = 1; gy < N - 1; gy++) {
            for (let gx = 1; gx < N - 1; gx++) {
                const idx = gy * N + gx;
                if (isWater[idx]) { sElev[idx] = 0; continue; }
                const minNbr = Math.min(
                    sElev[gy * N + (gx - 1)],
                    sElev[gy * N + (gx + 1)],
                    sElev[(gy - 1) * N + gx],
                    sElev[(gy + 1) * N + gx],
                );
                if (sElev[idx] > minNbr + 1) {
                    sElev[idx] = minNbr + 1;
                }
            }
        }
    }

    // ── 4. DE 的山贴图只用来做最高主峰尖顶（立在 14~16 级高地之巅，选用温带无雪青岩峰冠 MOUNTAIN_01 / MOUNTAIN_02！） ──
    const customMountains = [
        { gx: 96, gy: 96, scale: 1.08, flip: false, asset: 'MOUNTAIN_01' },
        { gx: 98, gy: 44, scale: 0.98, flip: true, asset: 'MOUNTAIN_02' },
    ];

    // ── 5. 分配 DE 地表材质（terrain & layer）与全套 DE 自然/水生/鸟兽素材 ──
    const sTerrain = new Int16Array(N * N);
    const sLayer = new Int16Array(N * N).fill(-1);
    const objects = [];

    const slopeAt = (gx, gy) => {
        const x0 = Math.max(0, gx - 1), x1 = Math.min(N - 1, gx + 1);
        const y0 = Math.max(0, gy - 1), y1 = Math.min(N - 1, gy + 1);
        const dx = (sElev[gy * N + x1] - sElev[gy * N + x0]) * 0.5;
        const dy = (sElev[y1 * N + gx] - sElev[y0 * N + gx]) * 0.5;
        return Math.hypot(dx, dy);
    };

    const pushObj = (name, gx, gy, extra = {}) => {
        objects.push({
            name,
            x: gy + 0.5,
            y: gx + 0.5,
            cell: gx * N + gy,
            ...extra,
        });
    };

    for (let gy = 0; gy < N; gy++) {
        for (let gx = 0; gx < N; gx++) {
            const idx = gy * N + gx;
            const e = sElev[idx];
            const dw = distToWater[idx];
            const sl = slopeAt(gx, gy);
            const nForestPatch = fbm(gx * 0.085, gy * 0.085, 501);
            const nPatch2 = fbm(gx * 0.16, gy * 0.16, 617);
            const hRand = hash2(gx, gy, 991);

            // ① 水体：浅滩渡口（1） vs 清江深水（23），点缀鱼鳖、睡莲与芦苇
            if (isWater[idx]) {
                const wd = waterDepthDist[idx];
                const isFordZone = Math.abs(gy - 52) < 5.5 || wd < 1.65;
                sTerrain[idx] = isFordZone ? 1 : 23;
                if (gx > 4 && gx < N - 4 && gy > 4 && gy < N - 4) {
                    if (wd >= 1.8 && hRand < 0.025) {
                        const fishTypes = ['FISHS', 'PERCH_FISH', 'SALMON_FISH', 'SNAPPER_FISH'];
                        pushObj(fishTypes[(gx + gy) % fishTypes.length], gx, gy);
                    } else if (wd >= 1.1 && wd < 2.1 && hRand > 0.985) {
                        pushObj('TURTLES', gx, gy);
                    } else if (wd < 1.45 && nPatch2 > 0.14 && hRand < 0.16) {
                        pushObj(hRand < 0.06 ? 'WATER_LILY' : 'REEDS', gx, gy);
                    }
                }
                continue;
            }

            // ② 河岸湿砾滩（108）与芦苇滩（92）
            if (dw < 1.85 + nPatch2 * 0.85) {
                if (nPatch2 > 0.20) {
                    sTerrain[idx] = 92; // Reed Bed
                    if (hRand < 0.30) pushObj('REEDS', gx, gy);
                } else {
                    sTerrain[idx] = dw < 1.25 ? 108 : 2;
                    if (hRand < 0.04) pushObj('ROCK_MOSSY', gx, gy);
                }
                continue;
            }

            // ③ 穿过中部剑阁山口的自然古道（Dirt 3 + 古道车辙贴花）
            const roadAxisY = 66 - Math.max(0, gx - 38) * 0.15 + Math.sin(gx * 0.08) * 3.2;
            const onAncientPassRoad = gx >= 16 && gx <= 102 && Math.abs(gy - roadAxisY) < 1.5 && e < 9.0;
            if (onAncientPassRoad) {
                sTerrain[idx] = 3;
                sLayer[idx] = 3;
                if (hRand < 0.12) {
                    const decals = ['DECAL_PATH_1', 'DECAL_PATH_2', 'DECAL_PATH_3', 'DECAL_PATH_4'];
                    pushObj(decals[(gx + gy) % decals.length], gx, gy);
                }
                continue;
            }

            // ④ 高地斜坡与高山岩台：铺设青灰山岩（40 Rock）+ 协调的石灰岩/青苔石/石矿（剔除沙漠红黄砂岩与海蚀拱门！）
            const nearSummitPeak = customMountains.some((m) => Math.hypot(gx - m.gx, gy - m.gy) < 4.5);
            if (sl >= 0.48 || (e >= 10 && nForestPatch < 0.10)) {
                sTerrain[idx] = 40;
                sLayer[idx] = 40;
                if (!nearSummitPeak && gx > 3 && gx < N - 3 && gy > 3 && gy < N - 3 && protectWeightAt(gx, gy) > 0.6) {
                    if (hRand < 0.072) {
                        const mountainRocks = ['ROCK1', 'ROCK2', 'ROCK3', 'ROCK_LIMESTONE', 'ROCK_MOSSY'];
                        pushObj(mountainRocks[(gx * 7 + gy * 3) % mountainRocks.length], gx, gy);
                    } else if (sl >= 0.70 && hRand > 0.986) {
                        pushObj('MINE_STONE', gx, gy);
                    } else if (e >= 11 && hRand > 0.968 && hRand <= 0.986) {
                        pushObj('DEAD_TREE', gx, gy);
                    }
                }
                continue;
            }

            // ⑤ 立体森林带（滨水竹柳林、山腰青冈红枫混交林、高山苍松云杉林）
            const inMainCenter = Math.hypot(gx - 48, (gy - 58) * 1.1) < 11;
            const forestScore = nForestPatch + (e >= 2 && e <= 12 ? 0.12 : -0.05);
            if (!nearSummitPeak && !inMainCenter && protectWeightAt(gx, gy) > 0.75 && forestScore > 0.13) {
                if (dw < 9.5 && e <= 3) {
                    sTerrain[idx] = nPatch2 > 0 ? 113 : 18; // Lush Bamboo / Bamboo
                    if (hRand < 0.62) {
                        const pick = hRand < 0.06 ? 'PEACH_BLOSSOM' : hRand < 0.18 ? 'WILLOW' : (hRand < 0.40 ? 'LUSH_BAMBOO' : 'BAMBOO');
                        pushObj(pick, gx, gy, { riparian: true });
                    } else if (hRand < 0.70) {
                        pushObj(hRand < 0.66 ? 'STUMP_BAMBOO' : 'FELLED_BAMBOO', gx, gy);
                    }
                } else if (e >= 8) {
                    sTerrain[idx] = nPatch2 > 0.05 ? 131 : 19; // Spruce / Pine Forest
                    if (hRand < 0.64) {
                        const alpineTrees = ['SPRUCE', 'ASIAN_PINE', 'ASIAN_PINE', 'GREEN_OAK'];
                        pushObj(alpineTrees[(gx * 3 + gy) % alpineTrees.length], gx, gy);
                    } else if (hRand < 0.72) {
                        pushObj(hRand < 0.68 ? 'FERNPATCH' : 'ROCK_MOSSY', gx, gy);
                    }
                } else {
                    sTerrain[idx] = nPatch2 > 0.12 ? 104 : 10; // Autumn Forest / Oak Forest
                    if (hRand < 0.62) {
                        const mixedTrees = ['ASIAN_PINE', 'GREEN_OAK', 'ASIAN_MAPLE_GREEN', 'ASIAN_MAPLE_AUTUMN', 'BAMBOO', 'AUTUMN_OAK'];
                        pushObj(mixedTrees[(gx * 5 + gy * 3) % mixedTrees.length], gx, gy);
                    } else if (hRand < 0.70) {
                        const floorDecals = ['FALLEN_LEAVES_MAPLE_AUTUMN', 'FALLEN_LEAVES_MAPLE_RED', 'FERNPATCH', 'UNDERBRUSH', 'STUMP_GENERIC', 'FELLED_GENERIC'];
                        pushObj(floorDecals[(gx + gy * 7) % floorDecals.length], gx, gy);
                    }
                }
                continue;
            }

            // ⑥ 草甸、高台旱草与散落花木奇石
            if (e >= 4 && nPatch2 < 0.02) {
                sTerrain[idx] = 100; // Dry Grass
            } else if (nPatch2 < -0.30) {
                sTerrain[idx] = 3;
                sLayer[idx] = 3;
            } else {
                sTerrain[idx] = e >= 2 && nPatch2 > 0.16 ? 100 : 12; // Grass 2 / Dry Grass
            }

            if (!nearSummitPeak && gx > 4 && gx < N - 4 && gy > 4 && gy < N - 4 && protectWeightAt(gx, gy) > 0.45) {
                if (!inMainCenter && hRand < 0.015) {
                    const stragglers = dw < 10
                        ? ['WILLOW', 'PEACH_BLOSSOM', 'BAMBOO']
                        : ['ASIAN_PINE', 'GREEN_OAK', 'ASIAN_MAPLE_AUTUMN'];
                    pushObj(stragglers[(gx + gy) % stragglers.length], gx, gy, { riparian: dw < 10 });
                } else if (hRand >= 0.015 && hRand < 0.045) {
                    const bushes = ['BUSH_GREEN', 'BUSH_TREE_A', 'BUSH_TREE_B', 'SHRUB_GREEN', 'FORAGE_BUSH', 'FORAGE_FRUIT'];
                    pushObj(bushes[(gx * 11 + gy * 3) % bushes.length], gx, gy);
                } else if (hRand >= 0.045 && hRand < 0.090) {
                    const flora = [
                        'FLOWER', 'FLOWER_1', 'FLOWER_2', 'FLOWER_3', 'FLOWER_4',
                        'FERNPATCH', 'HEATHER', 'PLANT', 'GRASS_GREEN_PATCH', 'GRASS_DRY_PATCH', 'WEED',
                    ];
                    pushObj(flora[(gx * 7 + gy * 13) % flora.length], gx, gy);
                } else if (e >= 2 && hRand >= 0.090 && hRand < 0.106) {
                    const fieldRocks = ['ROCK1', 'ROCK2', 'ROCK3', 'ROCK_LIMESTONE', 'ROCK_MOSSY'];
                    pushObj(fieldRocks[(gx + gy * 5) % fieldRocks.length], gx, gy);
                } else if (sl > 0.38 && hRand >= 0.106 && hRand < 0.114) {
                    pushObj('DECAL_CRACK', gx, gy);
                }
            }
        }
    }

    // ── 6. 布置 DE 原生野生动物与成群飞鸟 ──
    const animalGroups = [
        { name: 'DEER', spots: [[28, 22], [29, 24], [27, 25], [30, 23], [48, 86], [50, 87], [47, 88]] },
        { name: 'BOAR', spots: [[66, 30], [68, 31], [65, 32]] },
        { name: 'HAREA', spots: [[36, 38], [38, 40], [42, 76]] },
        { name: 'REDFOX', spots: [[56, 20], [72, 84]] },
        { name: 'PHEASANT', spots: [[40, 28], [42, 29], [58, 78], [60, 79]] },
        { name: 'TIGER', spots: [[90, 24]] },
        { name: 'CRANE', spots: [[18, 34], [19, 35], [20, 36], [17, 37]] },
        { name: 'GOOSE', spots: [[24, 72], [25, 73], [26, 74], [23, 75], [25, 76]] },
        { name: 'FALCO', spots: [[94, 92], [94, 42]] },
    ];
    for (const grp of animalGroups) {
        for (const [gx, gy] of grp.spots) {
            if (gx >= 2 && gx < N - 2 && gy >= 2 && gy < N - 2 && !isWater[gy * N + gx]) {
                pushObj(grp.name, gx, gy);
            }
        }
    }

    // ── 7. 按 Scene13 转置前存储格式打包输出 JSON ──
    const outTerrain = new Array(N * N);
    const outLayer = new Array(N * N);
    const outElev = new Array(N * N);
    for (let gy = 0; gy < N; gy++) {
        for (let gx = 0; gx < N; gx++) {
            const srcIdx = gy * N + gx;
            const dstIdx = gx * N + gy;
            outTerrain[dstIdx] = sTerrain[srcIdx];
            outLayer[dstIdx] = sLayer[srcIdx];
            outElev[dstIdx] = sElev[srcIdx];
        }
    }

    const waterCells = outTerrain.filter((t) => t === 1 || t === 23).length;
    let maxGridElev = 0;
    for (const v of outElev) if (v > maxGridElev) maxGridElev = v;

    const mapJson = {
        header: {
            formatVersion: 1,
            script: 'Zoom13AutoIsometricGenerator',
            seed: SEED,
            theme: 'palaearctic_asia_temperate',
            size: N,
            usedSkeleton: true,
            fixedOrientation: true,
            preserveElev: true,
            z13AutoGenerated: true,
            noSnowGround: true,
            bakedRiverBanks: true,
            waterVariant: 'river',
            customMountains,
            skeleton: {
                siteId: SITE_ID,
                lat: LAT0,
                lng: LNG0,
                zoom: Z,
                water: 'WorldCover_10m_qingjiang',
                hmin: Math.round(hMin),
                hmax: Math.round(hMax),
                maxTacElev: maxGridElev,
            },
        },
        source: `由战略地图 ZOOM ${Z} 平面高程瓦片（${Math.round(hMin)}~${Math.round(hMax)}m）与 WorldCover 10m 水体自动生成的 DE 斜 45° 等轴测战场（剑阁之战 ${SITE_ID}，0~${MAX_ELEV} 级立体高地 + 山尖双峰 + 全套 DE 生态素材）`,
        width: N,
        height: N,
        terrain: outTerrain,
        layer: outLayer,
        elev: outElev,
        objects,
    };

    fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
    fs.writeFileSync(OUT_FILE, `${JSON.stringify(mapJson)}\n`);

    const uniqueAssets = new Set(objects.map((o) => o.name));
    console.log(`✅ 已生成 ${OUT_FILE}`);
    console.log(`   真实 Z13 海拔：${Math.round(hMin)}m ~ ${Math.round(hMax)}m（高差 ${Math.round(hMax - hMin)}m）`);
    console.log(`   战术高地范围：0 ~ ${maxGridElev} 级（每级 24px，最高抬升 ${Math.round(maxGridElev * 24)}px）`);
    console.log(`   水体占比：${waterCells} 格 (${((waterCells / (N * N)) * 100).toFixed(1)}%)`);
    console.log(`   山峰尖顶（MOUNTAIN_*）：${customMountains.length} 座 ->`, JSON.stringify(customMountains));
    console.log(`   摆放 DE 自然/水生/鸟兽物件：${objects.length} 个（涵盖 ${uniqueAssets.size} 种不同 DE 素材）`);
}

await buildFromZoom13();
