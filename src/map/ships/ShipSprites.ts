/**
 * 战略地图上的船：跟海战同一批船模，后台线程画成 32 个朝向的小图，这里只管要图、存图、贴图。
 * 没画好之前返回 null（通常不到一秒）；图占的内存有上限，久不露面的先丢。
 */
import { HEADINGS, type ShipBake, type ShipBakeJob } from '../../naval/fleet/ShipBaker';
import { STRATEGIC_ARMY_SCALE } from '../strategicSpriteScale';

/** 画面纵向压到几成：跟海战、手绘山河据点同一个俯角 */
export const GROUND_Y = .74;
const LIMIT = 160 * 1024 * 1024, KEEP_MS = 20000, SHARP = 1.35, TAU = Math.PI * 2;
/** 船在屏幕上多长（像素）。照真实长度分大小，但收着点：三十米的船一百一，十三米的独木舟约六十，五十四米的战列舰一百五十几，再乘军团缩放 */
export function shipPixels(meters: number, scale: number): number { return 110 * Math.pow(meters / 30, .6) * scale; }

export interface ShipSprite extends ShipBake { ppm: number }
interface Entry { sprite: ShipSprite | null; bytes: number; seen: number; ppm: number }

const store = new Map<string, Entry>();
let worker: Worker | null = null, broken = false, total = 0;

function drop(key: string): void {
    const e = store.get(key);
    if (!e) return;
    e.sprite?.image.close(); total -= e.bytes; store.delete(key);
}
function open(): Worker | null {
    if (worker || broken) return worker;
    try {
        worker = new Worker(new URL('../../workers/ShipBakeWorker.ts', import.meta.url), { type: 'module' });
        worker.onmessage = (ev: MessageEvent<{ key: string; bake?: ShipBake; error?: string; fatal?: boolean }>) => {
            const { key, bake, error, fatal } = ev.data, e = store.get(key);
            if (error) { console.warn('[战略船只] 没画成', key, error); if (fatal) broken = true; return; }
            if (!bake) return;
            if (!e) { bake.image.close(); return; }
            e.sprite = { ...bake, ppm: e.ppm }; e.bytes = bake.image.width * bake.image.height * 4; total += e.bytes;
            if (total > LIMIT) {
                const now = performance.now();
                for (const [k, v] of [...store].sort((a, b) => a[1].seen - b[1].seen)) { if (total <= LIMIT) break; if (v.sprite && now - v.seen > KEEP_MS) drop(k); }
            }
        };
        worker.onerror = (ev) => { console.warn('[战略船只] 后台线程出错', ev.message); broken = true; };
    } catch (err) { console.warn('[战略船只] 开不了后台线程', err); broken = true; }
    return worker;
}
/** 显卡不支持时返回 true，调用方退回旧素材 */
export function shipsBroken(): boolean { return broken; }

/** 势力色 → 旗面颜色，跟海战里的旗同一个算法 */
const cloths = new Map<string, readonly [number, number, number]>();
function cloth(hex: string): readonly [number, number, number] {
    let c = cloths.get(hex);
    if (!c) {
        const n = parseInt(hex.replace('#', ''), 16) || 0, v = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((q) => q / 255), m = Math.max(...v, .01), k = m < .55 ? .55 / m : m > .92 ? .92 / m : 1;
        cloths.set(hex, c = v.map((q) => .05 + q * k * .92) as unknown as readonly [number, number, number]);
    }
    return c;
}

/** 取一种船的小图。hex＝旗色；null＝商船（本色帆、不挂旗、不带兵器） */
export function shipSprite(ship: string, legion: string, hex: string | null, meters: number): ShipSprite | null {
    const key = `${ship}|${legion}|${hex ?? '商'}`, now = performance.now();
    let e = store.get(key);
    if (!e) {
        const w = open();
        if (!w || broken) return null;
        const ppm = shipPixels(meters, STRATEGIC_ARMY_SCALE) * SHARP / meters, job: ShipBakeJob = { ship, legion, color: hex ? cloth(hex) : null, ppm };
        store.set(key, e = { sprite: null, bytes: 0, seen: now, ppm });
        w.postMessage({ key, job });
    }
    e.seen = now;
    return e.sprite;
}

/** 屏幕罗盘角（0＝上，顺时针）→ 该用第几个朝向、还差多少角度、船头在屏幕上的方向（每一像素船长） */
export function shipPose(deg: number): { dir: number; rest: number; rot: number; ax: number; ay: number } {
    const a = deg * Math.PI / 180, sx = Math.sin(a), sy = -Math.cos(a), rot = Math.atan2(sy / GROUND_Y, sx), step = TAU / HEADINGS, i = Math.round(rot / step), r = i * step;
    let rest = Math.atan2(sy, sx) - Math.atan2(Math.sin(r) * GROUND_Y, Math.cos(r));
    if (rest > Math.PI) rest -= TAU; else if (rest < -Math.PI) rest += TAU;
    return { dir: ((i % HEADINGS) + HEADINGS) % HEADINGS, rest, rot, ax: Math.cos(rot), ay: Math.sin(rot) * GROUND_Y };
}

/** 贴一条船。x y＝船中心水面点；pixels＝船长；beat＝桨拍（可带小数）；sink＝沉下去几成 */
export function drawShip(ctx: CanvasRenderingContext2D, s: ShipSprite, x: number, y: number, deg: number, pixels: number, o: { beat?: number; roll?: number; dy?: number; alpha?: number } = {}): void {
    const p = shipPose(deg), n = s.beats, b = ((Math.floor(o.beat ?? 0) % n) + n) % n, q = (p.dir * n + b) * 6, c = s.cells, k = pixels / s.length / s.ppm, turn = p.rest + (o.roll ?? 0), alpha = ctx.globalAlpha;
    ctx.save();
    if (o.alpha !== undefined) ctx.globalAlpha = alpha * o.alpha;
    ctx.translate(x, y + (o.dy ?? 0));
    if (Math.abs(turn) > .001) ctx.rotate(turn);
    ctx.drawImage(s.image, c[q], c[q + 1], c[q + 2], c[q + 3], -c[q + 4] * k, -c[q + 5] * k, c[q + 2] * k, c[q + 3] * k);
    ctx.restore();
}
/** 船顶离水面多高（像素），给头顶名牌让位 */
export function shipTop(s: ShipSprite, deg: number, pixels: number): number { return s.cells[shipPose(deg).dir * s.beats * 6 + 5] * pixels / s.length / s.ppm; }
