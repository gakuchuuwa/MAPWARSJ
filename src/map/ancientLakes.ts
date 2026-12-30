/**
 * 古今不同的湖泊与海岸：水域掩膜来自现代影像，这里按年代换成当年的水面。
 * 轮廓、年代与出处在 tools/build-ancient-lakes.mts，生成到 ancientLakes.generated.ts。
 */
import { ANCIENT_LAKES } from './ancientLakes.generated';

const Z9 = 131072;
/** ZOOM 9 世界像素里的一圈轮廓 */
interface Ring { p: Float32Array; x0: number; y0: number; x1: number; y1: number }
interface Stage { from: number; to: number; timeless: boolean; sea: boolean; drop: Ring | null; rings: Ring[] }

const toRing = (flat: readonly number[]): Ring => {
    const p = new Float32Array(flat.length);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < p.length; i += 2) {
        const s = Math.sin(flat[i + 1] * Math.PI / 180);
        const x = p[i] = (flat[i] + 180) / 360 * Z9, y = p[i + 1] = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * Z9;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return { p, x0, y0, x1, y1 };
};
const stages: Stage[] = ANCIENT_LAKES.map(l => ({
    from: l.from, to: l.to, timeless: l.timeless === true, sea: l.sea === true, drop: l.drop ? toRing(l.drop) : null, rings: l.rings.map(toRing),
}));

/** 不限年代（乱斗、编辑器）：取数据里标 timeless 的那些 */
const TIMELESS = -1;
/** 不换水面（旧画法） */
export const NO_ANCIENT_LAKES = -2;
/** 水面有变化的年份；两个年份之间样子不变，用区间序号代表，换年时序号没变就不必重画 */
const breaks = [...new Set(stages.flatMap(s => [s.from, s.to + 1]))].sort((a, b) => a - b);
export function ancientEpoch(year: number | null): number {
    if (year === null) return TIMELESS;
    let i = 0;
    while (i < breaks.length && breaks[i] <= year) i++;
    return i;
}
const byEpoch = new Map<number, Stage[]>();
function active(epoch: number): Stage[] {
    let list = byEpoch.get(epoch);
    if (!list) {
        const year = breaks[epoch - 1];
        list = epoch === NO_ANCIENT_LAKES || epoch === 0 ? [] : stages.filter(s => epoch === TIMELESS ? s.timeless : year >= s.from && year <= s.to);
        byEpoch.set(epoch, list);
    }
    return list;
}

/** 把一圈轮廓里的像素写成 value；out 传 null 只问碰不碰得到 */
function paint(r: Ring, out: Uint8Array | null, value: number, w: number, h: number, k: number, ox: number, oy: number): boolean {
    if (r.x1 * k < ox || r.x0 * k > ox + w || r.y1 * k < oy || r.y0 * k > oy + h) return false;
    if (!out) return true;
    const p = r.p, n = p.length;
    for (let y = Math.max(0, Math.floor(r.y0 * k - oy)); y < Math.min(h, r.y1 * k - oy + 1); y++) {
        const wy = (oy + y + 0.5) / k, hits: number[] = [];
        for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
            if ((p[i + 1] > wy) !== (p[j + 1] > wy)) hits.push(((p[j] - p[i]) * (wy - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) * k - ox);
        }
        hits.sort((a, c) => a - c);
        for (let q = 0; q + 1 < hits.length; q += 2) {
            const a = Math.max(0, Math.ceil(hits[q] - 0.5)), b = Math.min(w - 1, Math.floor(hits[q + 1] - 0.5));
            if (b >= a) out.fill(value, y * w + a, y * w + b + 1);
        }
    }
    return true;
}

/** 把当年水面写进 mask（宽 w、高 h，左上角为本级世界像素 ox, oy；1＝湖，2＝古代的海）；mask 传 null 只问这一块有没有古今差异 */
export function fillAncientLakes(mask: Uint8Array | null, w: number, h: number, z: number, ox: number, oy: number, epoch: number): boolean {
    const k = 2 ** (z - 9), list = active(epoch);
    let hit = false;
    for (const s of list) if (s.drop && paint(s.drop, mask, 0, w, h, k, ox, oy)) hit = true;
    for (const s of list) for (const r of s.rings) if (paint(r, mask, s.sea ? 2 : 1, w, h, k, ox, oy)) hit = true;
    return hit;
}

/** 当年还没有的湖所占的范围（1＝在内）：里面要用湖心线还原河道；没有就返回 null */
export function ancientDryZone(w: number, h: number, z: number, ox: number, oy: number, epoch: number): Uint8Array | null {
    let zone: Uint8Array | null = null;
    for (const s of active(epoch)) {
        if (!s.drop || !paint(s.drop, null, 1, w, h, 2 ** (z - 9), ox, oy)) continue;
        paint(s.drop, zone ??= new Uint8Array(w * h), 1, w, h, 2 ** (z - 9), ox, oy);
    }
    return zone;
}

function inside(r: Ring, x: number, y: number): boolean {
    if (x < r.x0 || x > r.x1 || y < r.y0 || y > r.y1) return false;
    const p = r.p;
    let odd = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        if ((p[i + 1] > y) !== (p[j + 1] > y) && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) odd = !odd;
    }
    return odd;
}

/** 主线程当前年代：按 256 像素一格登记有差异的地方，绝大多数查询一次查表就返回 */
let cells = new Map<number, Stage[]>();
export function setCurrentAncientLakes(epoch: number): void {
    cells = new Map();
    for (const s of active(epoch)) for (const r of s.drop ? [s.drop, ...s.rings] : s.rings) {
        for (let cy = r.y0 >> 8; cy <= r.y1 >> 8; cy++) for (let cx = r.x0 >> 8; cx <= r.x1 >> 8; cx++) {
            const key = cy * 512 + cx, list = cells.get(key);
            if (!list) cells.set(key, [s]); else if (!list.includes(s)) list.push(s);
        }
    }
}
setCurrentAncientLakes(ancientEpoch(0));

/** 该点此刻是不是水（动物、草木避水用）：当年的水面 true，当年还是陆地 false，其余 null＝照现代掩膜；wx, wy 为 ZOOM 9 世界像素 */
export function ancientWaterAt(wx: number, wy: number): boolean | null {
    const list = cells.get((wy >> 8) * 512 + (wx >> 8));
    if (!list) return null;
    for (const s of list) for (const r of s.rings) if (inside(r, wx, wy)) return true;
    for (const s of list) if (s.drop && inside(s.drop, wx, wy)) return false;
    return null;
}
