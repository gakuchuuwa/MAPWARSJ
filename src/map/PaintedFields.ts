/**
 * 战略田野：把成片的田地画进地面瓦片（晕渲 Worker 里跑，纯计算，不碰 DOM）。
 * 哪里种、种什么、四季什么样，全查 farmland.ts；这里只管怎么画。
 *
 *   田区：约 70 像素一片，每片一个朝向、一种耕作制度（真实的田也是一村一个走向）
 *   田块：田区里按长宽切，错缝、歪边；一块一样作物，整块换季
 *   疏密：先按田区定开不开，开了就从村子（田区中心）往外连成一片；开垦多了，开的田区变多、每片往外长，直到连满。
 *         太稀的地方整区不开——散在野地里的零碎田块远看只像污渍（2026-12-25）
 *
 * 跨瓦片无缝：田区、田块都按 zoom 9 世界像素算，可种程度是平滑场，两边算出的值一致。
 */
import { CROP_STANDS, CROP_SYSTEMS, cropStandsFor, cropSystemAt, farmlandDensityAt, type CropStand, type CropSystem } from '../world/environment/farmland';
import { localSeasonAtLat, type CalendarSeason4 } from '../world/environment/seasonalGround';

const hash = (x: number, y: number, s: number): number => {
    let v = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1442695041);
    v = Math.imul(v ^ (v >>> 13), 1274126177);
    return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
};
const latOfY = (y9: number): number => Math.atan(Math.sinh(Math.PI * (1 - 2 * y9 / 131072))) * 180 / Math.PI;
const lngOfX = (x9: number): number => x9 / 131072 * 360 - 180;

/** 地图带一点俯视的斜度：田块竖向压扁，与据点、兵模的视角一致 */
export const FIELD_SQUASH = 0.72;
const BLOCK = 72;
/** 每个田块一条：四季各一种样子 */
interface Parcel { roll: number; stands: readonly CropStand[]; tone: number }

interface Block { cx: number; cy: number; cos: number; sin: number; sys: CropSystem; seed: number; fill: number; seasons: readonly number[]; parcels: Map<number, Parcel> }

/** 一块瓦片的田野。rgb 依次为日历春夏秋冬，没打光、没盖雪 */
export interface FieldTile {
    /** 田从村子往外开到几成 0–1（人文 × 坡度 × 调用方给的条件） */
    lead: Float32Array;
    /** 本块田离村子的远近 0–1（带一点随机）：开到这么远才画 */
    roll: Float32Array;
    /** 田区之间的村路、地头处为 0 */
    lane: Float32Array;
    /** 干旱处的水源 0–1：绿洲城四郊有水（河边的水由调用方另算） */
    oasis: Float32Array;
    rgb: Float32Array;
}
/** 田盖住地面的程度 0–1。water 0–1 是这一像素的水源（湿润处恒为 1） */
export function fieldWeight(f: FieldTile, p: number, water: number): number {
    if (f.lane[p] <= 0) return 0;
    const a = (f.lead[p] * Math.max(water, f.oasis[p]) - f.roll[p]) * 9;
    return a <= 0 ? 0 : (a < 1 ? a : 1) * f.lane[p];
}

/** 田块内部的质感：返回明暗倍数。u、v 是离田块左下角的像素，横着是垄的方向 */
export function cropTexture(look: CropStand['look'], u: number, v: number, seed: number): number {
    if (look === 'rows') return 1 + .034 * Math.sin(v * 2.05 + seed * 6.28);
    if (look === 'water') return 1 + .05 * Math.sin(v * .8 + u * .22 + seed * 6.28);
    if (look === 'dots') {
        const a = u / 3.9, b = v / 3.4, i = Math.floor(a), j = Math.floor(b), du = a - i - .5 + (hash(i, j, 61) - .5) * .3, dv = b - j - .5 + (hash(i, j, 62) - .5) * .3;
        const d = du * du + dv * dv;
        return d < .20 ? .76 + d * 1.2 : 1.03;
    }
    return 1 + (hash(Math.floor(u / 2), Math.floor(v / 2), 63) - .5) * .07;
}

/** 这一村的田开到几成。稀到一定程度整村不开；一开就至少有村边一片 */
const blockFill = (density: number, roll: number): number => {
    const over = density - .08 - .50 * roll;
    return over <= 0 ? 0 : Math.min(1, .45 + over * 2.4);
};

/**
 * suit：每像素「能不能种」0–1（水面、林子由调用方判；干旱处的水源在 fieldWeight 里另乘）。
 */
export function paintFieldTile(z: number, tx: number, ty: number, year: number, rough: (x: number, y: number) => number, suit: (p: number) => number): FieldTile | null {
    // 垄沟、树点按屏幕像素画，放大了也还是一道一道，不会糊成一片
    const s9 = 2 ** (9 - z), tk = 1 / s9 / (z > 9 ? 1.4 : 1), G = 16, gn = 256 / G + 1;
    const dens = new Float32Array(gn * gn), wet = new Float32Array(gn * gn);
    let top = 0;
    for (let j = 0; j < gn; j++) for (let i = 0; i < gn; i++) {
        const d = farmlandDensityAt(latOfY((ty * 256 + j * G) * s9), lngOfX((tx * 256 + i * G) * s9), year);
        dens[j * gn + i] = d.density; wet[j * gn + i] = d.oasis; if (d.density > top) top = d.density;
    }
    if (top < .02) return null;

    const blocks = new Map<number, Block>();
    const blockAt = (bx: number, by: number): Block => {
        const key = by * 4096 + bx, hit = blocks.get(key);
        if (hit) return hit;
        const cx = (bx + .15 + .7 * hash(bx, by, 41)) * BLOCK, cy = (by + .15 + .7 * hash(bx, by, 42)) * BLOCK;
        const lat = latOfY(cy), lng = lngOfX(cx), sys = CROP_SYSTEMS[cropSystemAt(lat, lng)];
        const a = (hash(bx, by, 43) - .5) * 2 * sys.turn + (sys.turn < .2 ? 0 : (hash(bx, by, 44) < .5 ? .12 : -.12));
        const b: Block = { cx, cy, cos: Math.cos(a), sin: Math.sin(a), sys, seed: Math.floor(hash(bx, by, 45) * 1e6), fill: blockFill(farmlandDensityAt(lat, lng, year).density, hash(bx, by, 53)), seasons: [0, 1, 2, 3].map(s => localSeasonAtLat(s as CalendarSeason4, lat)), parcels: new Map() };
        blocks.set(key, b);
        return b;
    };
    const lead = new Float32Array(65536), rolls = new Float32Array(65536), lanes = new Float32Array(65536), oasis = new Float32Array(65536), rgb = new Float32Array(65536 * 12);
    let any = false;
    // 相邻像素多半在同一格、同一块田：九个候选田区与上一块田记着，不必每像素重查
    const around: Block[] = new Array(9);
    let ax = NaN, ay = NaN, lastBlock: Block | null = null, lastKey = -1, lastParcel: Parcel | undefined;
    for (let y = 0; y < 256; y++) {
        const wy0 = (ty * 256 + y + .5) * s9, gj = y / G, j0 = gj | 0, fj = gj - j0;
        for (let x = 0; x < 256; x++) {
            const gi = x / G, i0 = gi | 0, fi = gi - i0, k = j0 * gn + i0;
            const d0 = (dens[k] * (1 - fi) + dens[k + 1] * fi) * (1 - fj) + (dens[k + gn] * (1 - fi) + dens[k + gn + 1] * fi) * fj;
            if (d0 < .02) continue;
            const p = y * 256 + x, fit = suit(p);
            if (fit < .02) continue;
            const wx0 = (tx * 256 + x + .5) * s9;
            // 田区边界弯一弯，不是直线
            const wx = wx0 + 5 * Math.sin(wy0 / 23) + 3 * Math.sin(wy0 / 9.1 + 1), wy = wy0 + 4 * Math.sin(wx0 / 19) + 3 * Math.sin(wx0 / 8.3 + 2);
            const bx0 = Math.floor(wx / BLOCK), by0 = Math.floor(wy / BLOCK);
            if (bx0 !== ax || by0 !== ay) { ax = bx0; ay = by0; for (let q = 0; q < 9; q++) around[q] = blockAt(bx0 - 1 + q % 3, by0 - 1 + (q / 3 | 0)); }
            let best = 1e9, second = 1e9, bk: Block | null = null;
            for (let q = 0; q < 9; q++) {
                const b = around[q], dx = wx - b.cx, dy = wy - b.cy, d = dx * dx + dy * dy;
                if (d < best) { second = best; best = d; bk = b; } else if (d < second) second = d;
            }
            if (!bk) continue;
            if (bk.fill <= 0) continue;
            const sys = bk.sys, dx = wx0 - bk.cx, dy = (wy0 - bk.cy) / FIELD_SQUASH;
            const u0 = dx * bk.cos + dy * bk.sin, v0 = -dx * bk.sin + dy * bk.cos;
            const u = u0 + sys.warp * Math.sin(v0 / 11 + bk.seed), v = v0 + sys.warp * Math.sin(u0 / 17 + bk.seed * 1.7);
            const row = Math.floor(v / sys.h), off = hash(row, bk.seed, 46), wid = sys.w * (.75 + .5 * hash(row, bk.seed, 47)), col = Math.floor(u / wid + off);
            const pk = (row + 512) * 1024 + col + 512;
            let pc = bk === lastBlock && pk === lastKey ? lastParcel : bk.parcels.get(pk);
            if (!pc) {
                const roll = sys.byBlock ? (hash(Math.floor(col / 2), bk.seed, 48) * .75 + hash(row >> 2, bk.seed, 49) * .25) : hash(row * 131 + col, bk.seed, 50);
                const st = cropStandsFor(sys, Math.min(.999, roll));
                // 田块中心离村子多远；田区边角约在 .8 个 BLOCK 外
                const far = Math.hypot((col + .5 - off) * wid, (row + .5) * sys.h) / (BLOCK * .8);
                pc = { roll: Math.min(.95, .8 * far + .2 * hash(row * 131 + col, bk.seed, 51)), stands: bk.seasons.map(s => CROP_STANDS[st[s]]), tone: .94 + .12 * hash(row * 131 + col, bk.seed, 52) };
                bk.parcels.set(pk, pc);
            }
            lastBlock = bk; lastKey = pk; lastParcel = pc;
            // 太陡不种；越接近极限，田越稀
            const lim = sys.rough, rg = rough(x, y), slope = rg <= lim * .45 ? 1 : rg >= lim ? 0 : 1 - (rg - lim * .45) / (lim * .55);
            const ld = bk.fill * fit * slope;
            if (ld <= pc.roll) continue;
            const eu = (u / wid + off - col) * wid, ev = v - row * sys.h;
            // 田埂：块与块之间留一道细边；田区之间是村路与地头
            const edge = Math.min(eu, wid - eu, ev, sys.h - ev) / s9, lane = (Math.sqrt(second) - Math.sqrt(best)) / s9;
            const bund = edge < 1 ? .38 * (1 - edge) : 0;
            lead[p] = ld; rolls[p] = pc.roll; lanes[p] = lane < 3 ? Math.max(0, lane / 3) : 1; any = true;
            oasis[p] = (wet[k] * (1 - fi) + wet[k + 1] * fi) * (1 - fj) + (wet[k + gn] * (1 - fi) + wet[k + gn + 1] * fi) * fj;
            for (let s = 0; s < 4; s++) {
                const st = pc.stands[s], m = pc.tone * cropTexture(st.look, eu * tk, ev * tk, pc.roll), o = p * 12 + s * 3;
                rgb[o] = (st.rgb[0] + (128 - st.rgb[0]) * bund) * m; rgb[o + 1] = (st.rgb[1] + (122 - st.rgb[1]) * bund) * m; rgb[o + 2] = (st.rgb[2] + (74 - st.rgb[2]) * bund) * m;
            }
        }
    }
    return any ? { lead, roll: rolls, lane: lanes, oasis, rgb } : null;
}
