/**
 * 战场美化（2026-12-23 主人令「就按他的路子改，用右下那种」；12-24 主人令「把美化后的效果统一到其他模式」）：
 * 全部战术战斗共用：晋级赛、即时战斗、历史模式、海战。
 * 地面不再一片平，靠明暗光斑、踩出来的泥地、交战线上的尘和上缘薄雾拉开层次。素材不换，草地仍是绿的。
 *   · 地面：WebGL 着色器 uLook（Scene13GroundLayerGL）画光斑、泥地、四角收暗；
 *   · 树石与建筑：每帧图调一次色后缓存（gradedDecorFrame）；
 *   · 士兵与旗：整张精灵画布的 CSS 滤镜微提（LOOK_CSS_FILTER，由显卡合成，不拷贝画布）；
 *     站在云影里的兵、树、建筑只略暗一点，与地面共用一张云影图（drawCloudShade），只乘暗、不蒙灰；旗不跟着暗；
 *   · 尸体：倒地过一会儿才慢慢叠上低清剪影压暗压灰（drawCorpseShade，时机见 Scene13CorpseGround），活人才浮得出来；雨雪风沙天不出阳光光斑；
 *   · 尘分两种：脚下的底尘画在活人之下，交战线上的小团尘画在活人之上、旗面之下；
 *   · 夜里与着火处的火光见 Scene13FireLight；雨天的湿地和积水在地面着色器 uWet。
 * 开关在战场顶栏，记在本机；关掉即原样。
 */
import type { WarGunSmoke } from './Scene13Types';
import { isGroundCoverVegetation } from './DecorFit';

const STORE_KEY = 'mapwar.tournamentLook';
let on = true;
try { on = globalThis.localStorage?.getItem(STORE_KEY) !== '0'; } catch { /* 禁用本机存储时按默认打开 */ }

export function battleLookOn(): boolean { return on; }
export function setBattleLook(next: boolean): void {
    on = next;
    try { globalThis.localStorage?.setItem(STORE_KEY, next ? '1' : '0'); } catch { /* 同上：只在本页有效 */ }
}

/** 函数顺序必须以 brightness 开头、saturate 紧随：进场淡入要在两者之间插 blur 才能平滑过渡（见 beginEntryFade） */
// 🔴 [2026-12-23 主人「是不是曝光了」] 士兵和旗只许微提，再提白旗会冲成一片纯白，褶皱全丢
export const LOOK_CSS_FILTER = 'brightness(1.06) saturate(1.12)';

const NATURE_RE = /TREE|PINE|OAK|BAMBOO|PALM|BIRCH|CYPRESS|MAPLE|WILLOW|OLIVE|BAOBAB|BRAZILWOOD|JUNGLE|RAINFOREST|ACACIA|MANGROVE|BLOSSOM|GINKGO|EUCALYPTUS|MONKEY_PUZZLE|SPRUCE|ROCK|MOUNTAIN|CLIFF|PLANT|BUSH|SHRUB|^DECAL_/;
const TREE_UPRIGHT_RE = /TREE|PINE|OAK|BAMBOO|PALM|BIRCH|CYPRESS|MAPLE|WILLOW|OLIVE|BAOBAB|BRAZILWOOD|JUNGLE|RAINFOREST|ACACIA|MANGROVE|BLOSSOM|GINKGO|EUCALYPTUS|MONKEY_PUZZLE|SPRUCE/;
const WALL_SHADOW_RE = /^(?:BUILDING|BUILDINGANIM):.*(?:WALL|PALISADE|FENCE)/;

/** 乔木素材原图已烤好右面受光与左上斜影，开启战场美化时不左右翻转，保持林木光向一致 */
export function isTreeKeepSunSide(asset: string): boolean {
    if (asset.includes(':') || isGroundCoverVegetation(asset)) return false;
    if (/^(?:ROCK|MOUNTAIN|CLIFF|MINE_|STUMP_|FELLED_|GRAVES|SKELETON|BARRELS|DECAL_)/.test(asset)) return false;
    return TREE_UPRIGHT_RE.test(asset);
}

/** 是否为需要检查并自动补齐朝左斜影的城墙/栅栏/篱笆立面件（残骸碎石堆除外） */
export function needsWallShadowCheck(asset: string): boolean {
    return WALL_SHADOW_RE.test(asset) && !asset.includes('_RUBBLE') && !asset.endsWith('_DESTR');
}

/**
 * 为缺失阴影的城墙/栅栏像素框补烘朝左上方的柔和地面斜影（与 DE 城门及 _D25 破损墙原版影子同向同浓度）。
 * 若原图已自带半透明暗影（如城门、_N 段、_D25 破损墙），直接返回 false 不重复叠影。
 * padL 为左侧预留的像素留白（防止斜影在左边界被裁断）。
 */
export function bakeMissingWallShadow(rgba: Uint8ClampedArray, w: number, h: number, padL = 0): boolean {
    let body = 0, shade = 0;
    for (let y = 0; y < h; y++) {
        for (let x = padL; x < w; x++) {
            const i = (y * w + x) * 4, a = rgba[i + 3];
            if (a >= 240) body++;
            else if (a >= 20 && a < 205 && rgba[i] + rgba[i + 1] + rgba[i + 2] < 135) shade++;
        }
    }
    if (body < 32 || shade > body * 0.018) return false;

    const raw = new Float32Array(w * h);
    for (let x = padL; x < w; x++) {
        let yTop = -1, yBot = -1;
        for (let y = 0; y < h; y++) {
            if (rgba[(y * w + x) * 4 + 3] >= 200) {
                if (yTop < 0) yTop = y;
                yBot = y;
            }
        }
        if (yTop < 0 || yBot < yTop) continue;
        const colH = yBot - yTop + 1;
        const len = Math.min(34, Math.max(8, Math.round(colH * 0.44)));
        for (let s = 1; s <= len; s++) {
            const px = x - s;
            if (px < 0) break;
            const py = Math.round(yBot - s * 0.45);
            const v = 1 - (s / len) * 0.55;
            for (let dy = -2; dy <= 2; dy++) {
                const yy = py + dy;
                if (yy < 0 || yy >= h) continue;
                const idx = yy * w + px;
                if (v > raw[idx]) raw[idx] = v;
            }
        }
        // 墙根接地暗晕（Contact AO）
        for (let dy = 0; dy <= 2; dy++) {
            const yy = yBot + dy;
            if (yy >= 0 && yy < h) {
                const idx = yy * w + x;
                const ao = dy === 0 ? 0.65 : (dy === 1 ? 0.45 : 0.22);
                if (ao > raw[idx]) raw[idx] = ao;
            }
        }
    }

    // 5×5 可分离柔化模糊，消除投影阶梯锯齿
    const tmp = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
        const r = y * w;
        for (let x = 0; x < w; x++) {
            const x0 = Math.max(0, x - 2), x1 = Math.max(0, x - 1), x3 = Math.min(w - 1, x + 1), x4 = Math.min(w - 1, x + 2);
            tmp[r + x] = (raw[r + x0] + raw[r + x1] * 2 + raw[r + x] * 3 + raw[r + x3] * 2 + raw[r + x4]) / 9;
        }
    }
    for (let y = 0; y < h; y++) {
        const y0 = Math.max(0, y - 2) * w, y1 = Math.max(0, y - 1) * w, y2 = y * w, y3 = Math.min(h - 1, y + 1) * w, y4 = Math.min(h - 1, y + 2) * w;
        for (let x = 0; x < w; x++) {
            const b = (tmp[y0 + x] + tmp[y1 + x] * 2 + tmp[y2 + x] * 3 + tmp[y3 + x] * 2 + tmp[y4 + x]) / 9;
            if (b <= 0.008) continue;
            const i = y2 * 4 + x * 4;
            const oa = rgba[i + 3] / 255;
            if (oa >= 0.996) continue;
            const sa = Math.min(0.34, b * 0.34);
            if (oa <= 0.004) {
                rgba[i] = rgba[i + 1] = rgba[i + 2] = 0;
                rgba[i + 3] = Math.round(sa * 255);
            } else {
                // destination-over：把暗影垫在墙体抗锯齿半透明边缘下方，不污染墙面颜色
                const fa = oa + sa * (1 - oa);
                const k = oa / fa;
                rgba[i] = Math.round(rgba[i] * k);
                rgba[i + 1] = Math.round(rgba[i + 1] * k);
                rgba[i + 2] = Math.round(rgba[i + 2] * k);
                rgba[i + 3] = Math.round(fa * 255);
            }
        }
    }
    return true;
}

/** 树、草、石、路只轻压，保住绿色；建筑压得更轻。两档都已扣掉画布滤镜会再提亮的那一份 */
export function decorFilterOf(asset: string): string {
    const nature = !/^(BUILDING|BUILDINGANIM|BATTLEFIELD):/.test(asset) && (isGroundCoverVegetation(asset) || NATURE_RE.test(asset));
    return nature ? 'saturate(0.86) brightness(0.86)' : 'saturate(0.85) brightness(0.92)';
}

export interface GradedDecorSprite {
    cv: HTMLCanvasElement;
    ax: number;
    ay: number;
    preFlipped: boolean;
}

const graded = new WeakMap<object, Map<string, HTMLCanvasElement>>();
const gradedWalls = new WeakMap<object, Map<string, GradedDecorSprite>>();

/** 把一帧图调好色存起来；同一帧全场只调一次。倒塌长条图不入画布缓存，避免每栋建筑钉死上百张离屏画布。 */
export function gradedDecorFrame(
    img: HTMLImageElement | HTMLCanvasElement, asset: string, sx: number, sy: number, sw: number, sh: number,
): HTMLCanvasElement | null {
    if (asset.startsWith('BUILDINGANIM:') && asset.endsWith('_DESTR')) return null;
    let frames = graded.get(img);
    if (!frames) graded.set(img, frames = new Map());
    const key = `${sx},${sy}`;
    const hit = frames.get(key);
    if (hit) return hit;
    const cv = document.createElement('canvas');
    cv.width = sw;
    cv.height = sh;
    const g = cv.getContext('2d');
    if (!g) return null;
    g.filter = decorFilterOf(asset);
    g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    frames.set(key, cv);
    return cv;
}

/**
 * 城墙/栅栏专用调色与补影缓存：无论墙件自身是否水平翻转（flip），补出的地面斜影始终朝世界左上方，
 * 返回单张已排好朝向与阴影的离屏画布，调用方每帧仅需一次普通 drawImage。
 */
export function gradedWallSprite(
    img: HTMLImageElement | HTMLCanvasElement, asset: string,
    sx: number, sy: number, sw: number, sh: number, ax: number, ay: number, flip: boolean,
): GradedDecorSprite | null {
    if (!needsWallShadowCheck(asset)) return null;
    let map = gradedWalls.get(img);
    if (!map) gradedWalls.set(img, map = new Map());
    const key = `${sx},${sy},${flip ? 1 : 0}`;
    const hit = map.get(key);
    if (hit) return hit;
    const padL = 36;
    const cw = sw + padL;
    const cv = document.createElement('canvas');
    cv.width = cw;
    cv.height = sh;
    const g = cv.getContext('2d');
    if (!g) return null;
    g.save();
    g.filter = decorFilterOf(asset);
    if (flip) {
        g.translate(padL + sw, 0);
        g.scale(-1, 1);
        g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    } else {
        g.drawImage(img, sx, sy, sw, sh, padL, 0, sw, sh);
    }
    g.restore();
    try {
        const id = g.getImageData(0, 0, cw, sh);
        if (bakeMissingWallShadow(id.data, cw, sh, padL)) {
            g.putImageData(id, 0, 0);
        }
    } catch { /* 跨域图片兜底保持原调色结果 */ }
    const out: GradedDecorSprite = { cv, ax: padL + (flip ? sw - ax : ax), ay, preFlipped: true };
    map.set(key, out);
    return out;
}

/** 释放某张地物/建筑图对应的全部调色离屏画布（立刻归还像素缓冲，不等 GC）。 */
export function releaseGradedDecor(img: object | null | undefined): void {
    if (!img) return;
    const frames = graded.get(img);
    if (frames) {
        for (const cv of frames.values()) {
            cv.width = 0;
            cv.height = 0;
        }
        frames.clear();
        graded.delete(img);
    }
    const wFrames = gradedWalls.get(img);
    if (wFrames) {
        for (const it of wFrames.values()) {
            it.cv.width = 0;
            it.cv.height = 0;
        }
        wFrames.clear();
        gradedWalls.delete(img);
    }
}

// ── 云影：一张图铺满整张地图，四边首尾相接，慢慢从左飘到右 ──
export const CLOUD_SIZE = 512;
/** 云影飘的速度（世界像素／秒），与全场风向一致 */
export const CLOUD_DRIFT = 12;
/** 整张地图横竖各多少块光斑：地图 11520×5760，一块约 520×260 */
const CLOUD_CELLS = 22;
let cloud: Uint8Array | null = null;
/** 云影图：255＝太阳照着，0＝云影正中。地面着色器和士兵共用，明暗才对得上 */
export function cloudSunMap(): Uint8Array {
    if (cloud) return cloud;
    const px = new Uint8Array(CLOUD_SIZE * CLOUD_SIZE);
    const ease = (t: number) => t * t * (3 - 2 * t);
    const octaves = [[CLOUD_CELLS, 0.55], [CLOUD_CELLS * 2, 0.28], [CLOUD_CELLS * 4, 0.17]].map(([n, w]) => ({
        n, w, grid: Float32Array.from({ length: n * n }, () => Math.random()),
    }));
    for (let y = 0; y < CLOUD_SIZE; y++) for (let x = 0; x < CLOUD_SIZE; x++) {
        let v = 0;
        for (const { n, w, grid } of octaves) {
            const u = x / CLOUD_SIZE * n, t = y / CLOUD_SIZE * n;
            const x0 = Math.floor(u), y0 = Math.floor(t), x1 = (x0 + 1) % n, y1 = (y0 + 1) % n;
            const fx = ease(u - x0), fy = ease(t - y0);
            v += w * ((grid[y0 * n + x0] * (1 - fx) + grid[y0 * n + x1] * fx) * (1 - fy)
                + (grid[y1 * n + x0] * (1 - fx) + grid[y1 * n + x1] * fx) * fy);
        }
        px[y * CLOUD_SIZE + x] = 255 * ease(Math.min(1, Math.max(0, (v - 0.34) / 0.36)));
    }
    return cloud = px;
}

export interface LookViewBounds { minX: number; maxX: number; minY: number; maxY: number }

let cloudShade: HTMLCanvasElement | null = null;
/**
 * 让已画好的兵、树、建筑跟着地面的云影略暗：只落在已有像素上，等于乘暗，颜色不变灰。压重了兵会陷进地里。
 * 传入 view 时只对可见视口裁片绘制，避免每帧对两张 11520×5760 全图做 source-atop 合成。
 */
export function drawCloudShade(
    ctx: CanvasRenderingContext2D, left: number, top: number, w: number, h: number,
    sec: number, strength: number, view?: LookViewBounds,
): void {
    if (strength <= 0.005 || w <= 0 || h <= 0) return;
    if (!cloudShade) {
        const sun = cloudSunMap();
        const cv = document.createElement('canvas');
        cv.width = cv.height = CLOUD_SIZE;
        const g = cv.getContext('2d');
        if (!g) return;
        const img = g.createImageData(CLOUD_SIZE, CLOUD_SIZE);
        for (let i = 0; i < sun.length; i++) img.data[i * 4 + 3] = 255 - sun[i];
        g.putImageData(img, 0, 0);
        cloudShade = cv;
    }
    const rx0 = view ? Math.max(left, view.minX) : left;
    const rx1 = view ? Math.min(left + w, view.maxX) : left + w;
    const ry0 = view ? Math.max(top, view.minY) : top;
    const ry1 = view ? Math.min(top + h, view.maxY) : top + h;
    if (rx1 <= rx0 || ry1 <= ry0) return;

    const drift = ((sec * CLOUD_DRIFT) % w + w) % w;
    const u0 = ((((rx0 - left - drift) % w) + w) % w) / w * CLOUD_SIZE;
    const uw = (rx1 - rx0) / w * CLOUD_SIZE;
    const v0 = (ry0 - top) / h * CLOUD_SIZE;
    const vh = (ry1 - ry0) / h * CLOUD_SIZE;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = 0.14 * strength;
    if (u0 + uw <= CLOUD_SIZE) {
        ctx.drawImage(cloudShade, u0, v0, uw, vh, rx0, ry0, rx1 - rx0, ry1 - ry0);
    } else {
        const uw1 = CLOUD_SIZE - u0;
        const dw1 = (rx1 - rx0) * (uw1 / uw);
        ctx.drawImage(cloudShade, u0, v0, uw1, vh, rx0, ry0, dw1, ry1 - ry0);
        ctx.drawImage(cloudShade, 0, v0, uw - uw1, vh, rx0 + dw1, ry0, (rx1 - rx0) - dw1, ry1 - ry0);
    }
    ctx.restore();
}

/** 尸体剪影图的缩小倍数：边缘糊开几像素，正好当尸体压在地上的阴影 */
export const CORPSE_SHADE_SCALE = 0.25;
export const CORPSE_SHADE_COLOR = 'rgb(34,33,30)';
export function drawCorpseShade(ctx: CanvasRenderingContext2D, shade: HTMLCanvasElement, left: number, top: number, strength: number,
    w = shade.width / CORPSE_SHADE_SCALE, h = shade.height / CORPSE_SHADE_SCALE): void {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 0.42 * strength;
    ctx.drawImage(shade, left, top, w, h);
    ctx.restore();
}

/** 画面上缘的薄雾：只到画面高度两成多，屏幕坐标，不随镜头动 */
export function drawFarHaze(ctx: CanvasRenderingContext2D, w: number, h: number, snow: boolean, strength: number): void {
    const rgb = snow ? '141,151,162' : '79,81,72';
    const grad = ctx.createLinearGradient(0, 0, 0, h * 0.24);
    for (const [at, a] of [[0, 0.30], [0.3, 0.25], [0.53, 0.15], [0.77, 0.05], [1, 0]]) grad.addColorStop(at, `rgba(${rgb},${a * strength})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h * 0.24);
}

/** 每秒随机点多少个兵看要不要扬尘：打得越密的地方，点中的越多，尘越厚 */
interface DustKind { tries: number; max: number; spread: number; r0: number; r1: number; dur: number; alpha: number }
/** 脚下的底尘：大而淡，画在活人之下 */
export const FOOT_DUST: DustKind = { tries: 260, max: 180, spread: 44, r0: 20, r1: 62, dur: 1.8, alpha: 0.17 };
/** 交战线上的小团尘：小而淡，画在活人之上，只在两军贴身处，不整片蒙人 */
export const CLASH_DUST: DustKind = { tries: 110, max: 70, spread: 26, r0: 10, r1: 30, dur: 1.2, alpha: 0.24 };

/** 推进一种战尘；at 返回起尘点（y 已含地势抬升），返回 null 的兵不扬尘。返回仍在飘的那些。 */
export function stepBattleDust<M>(
    dust: readonly WarGunSmoke[], men: readonly M[], dt: number, kind: DustKind,
    at: (m: M) => { x: number; y: number } | null, rnd: () => number = Math.random,
): WarGunSmoke[] {
    const out: WarGunSmoke[] = [];
    for (const d of dust) {
        d.t += dt;
        if (d.t >= d.dur) continue;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        out.push(d);
    }
    if (!men.length) return out;
    for (let n = kind.tries * dt + rnd(); n >= 1 && out.length < kind.max; n--) {
        const p = at(men[Math.floor(rnd() * men.length)]);
        if (!p) continue;
        out.push({
            x: p.x + (rnd() - 0.5) * kind.spread,
            y: p.y + (rnd() - 0.5) * kind.spread * 0.5,
            // 风向与全场一致：从左向右，略微上浮
            vx: 8 + rnd() * 14, vy: -(3 + rnd() * 5),
            r0: kind.r0 * (1 + rnd() * 0.7), r1: kind.r1 * (1 + rnd() * 0.5),
            t: 0, dur: kind.dur * (1 + rnd() * 0.8),
            alpha: kind.alpha * (1 + rnd() * 0.6),
        });
    }
    return out;
}

const DUST_SPRITES: Record<string, HTMLCanvasElement> = {};
/** 几团柔边圆拼成的一团尘（预渲染复用）；雪地扬的是雪粉 */
function dustSprite(snow: boolean): HTMLCanvasElement {
    const rgb = snow ? '226,232,240' : '172,152,122';
    const cached = DUST_SPRITES[rgb];
    if (cached) return cached;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g = cv.getContext('2d')!;
    const lobes = [[64, 64, 44], [42, 70, 32], [88, 60, 34], [58, 46, 28], [78, 84, 28], [34, 54, 20], [100, 76, 20]];
    for (const [x, y, r] of lobes) {
        const grad = g.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, `rgba(${rgb},0.55)`);
        grad.addColorStop(0.5, `rgba(${rgb},0.26)`);
        grad.addColorStop(1, `rgba(${rgb},0)`);
        g.fillStyle = grad;
        g.fillRect(0, 0, 128, 128);
    }
    return DUST_SPRITES[rgb] = cv;
}

export function drawBattleDust(ctx: CanvasRenderingContext2D, dust: readonly WarGunSmoke[], snow: boolean, view?: LookViewBounds): void {
    if (!dust.length) return;
    const img = dustSprite(snow);
    ctx.save();
    for (const d of dust) {
        const p = d.t / d.dur;
        const r = d.r0 + (d.r1 - d.r0) * Math.sqrt(p);
        if (view && (d.x + r < view.minX || d.x - r > view.maxX || d.y + r * 0.55 < view.minY || d.y - r * 0.55 > view.maxY)) continue;
        ctx.globalAlpha = d.alpha * Math.min(1, p / 0.2) * (1 - p);
        ctx.drawImage(img, d.x - r, d.y - r * 0.55, r * 2, r * 1.1);
    }
    ctx.restore();
}

// ── 起火建筑与火场顺风黑烟 + 余烬火星（风向严格从左向右 vx > 0） ──
export const FIRE_SMOKE_MAX = 150;

export interface FireSmokePuff {
    x: number;
    y: number;
    vx: number;
    vy: number;
    r0: number;
    r1: number;
    t: number;
    dur: number;
    alpha: number;
    /** true = 随浓烟窜出的余烬火星 */
    ember?: boolean;
}

export interface FireSmokeSource {
    x: number;
    y: number;
    /** 火势档位：0＝小火，1＝中火，2＝大火 */
    tier: 0 | 1 | 2;
    /** 散布半宽（世界像素） */
    spread: number;
}

export function stepFireSmoke(
    smoke: readonly FireSmokePuff[],
    sources: readonly FireSmokeSource[],
    dt: number,
    rnd: () => number = Math.random,
): FireSmokePuff[] {
    const out: FireSmokePuff[] = [];
    for (const s of smoke) {
        s.t += dt;
        if (s.t >= s.dur) continue;
        // 越往上受高空横风拉扯越明显（始终向右 vx > 0）
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (!s.ember) s.vx += 4.5 * dt;
        out.push(s);
    }
    if (!sources.length || dt <= 0) return out;
    const rateOf = (src: FireSmokeSource) => src.tier === 2 ? 5.2 : (src.tier === 1 ? 3.4 : 2.0);
    // 着火的地方太多时，每处一起少冒一点；不然名额全给了排在前面的几栋，后面的只有火没有烟（一团约飘 3 秒）
    const share = Math.min(1, FIRE_SMOKE_MAX * 0.9 / (3.4 * sources.reduce((n, src) => n + rateOf(src), 0)));
    for (const src of sources) {
        if (out.length >= FIRE_SMOKE_MAX) break;
        const rate = rateOf(src) * share;
        for (let acc = rate * dt + rnd(); acc >= 1 && out.length < FIRE_SMOKE_MAX; acc--) {
            const k = 1 + src.tier * 0.28;
            out.push({
                x: src.x + (rnd() - 0.5) * src.spread,
                y: src.y + (rnd() - 0.5) * src.spread * 0.4,
                vx: (16 + rnd() * 14) * (0.9 + src.tier * 0.12),
                vy: -(20 + rnd() * 15) * (0.92 + src.tier * 0.10),
                r0: (10 + rnd() * 6) * k,
                r1: (30 + rnd() * 20) * k,
                t: 0,
                dur: (2.1 + rnd() * 1.4) * (0.95 + src.tier * 0.12),
                alpha: (0.24 + src.tier * 0.06) * (0.85 + rnd() * 0.35),
            });
            // 中大火偶发夹带顺风飞散的余烬火星
            if (src.tier >= 1 && rnd() < (src.tier === 2 ? 0.32 : 0.16) && out.length < FIRE_SMOKE_MAX) {
                out.push({
                    x: src.x + (rnd() - 0.5) * src.spread * 0.7,
                    y: src.y + (rnd() - 0.5) * 8,
                    vx: 24 + rnd() * 26,
                    vy: -(26 + rnd() * 22),
                    r0: 1.3 + rnd() * 1.1,
                    r1: 0.6,
                    t: 0,
                    dur: 0.85 + rnd() * 0.75,
                    alpha: 0.85 + rnd() * 0.15,
                    ember: true,
                });
            }
        }
    }
    return out;
}

let darkSmokeCv: HTMLCanvasElement | null = null;
let warmSmokeCv: HTMLCanvasElement | null = null;

function makeSmokePuffSprite(rgb: string): HTMLCanvasElement {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 96;
    const g = cv.getContext('2d')!;
    const lobes = [[48, 48, 33], [32, 52, 24], [65, 44, 25], [44, 33, 21], [58, 62, 21], [27, 39, 15], [72, 56, 16]];
    for (const [x, y, r] of lobes) {
        const grad = g.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, `rgba(${rgb},0.62)`);
        grad.addColorStop(0.52, `rgba(${rgb},0.28)`);
        grad.addColorStop(1, `rgba(${rgb},0)`);
        g.fillStyle = grad;
        g.fillRect(0, 0, 96, 96);
    }
    return cv;
}

export function drawFireSmoke(ctx: CanvasRenderingContext2D, smoke: readonly FireSmokePuff[], view?: LookViewBounds): void {
    if (!smoke.length) return;
    darkSmokeCv ??= makeSmokePuffSprite('30,29,28');
    warmSmokeCv ??= makeSmokePuffSprite('82,50,34');
    ctx.save();
    for (const s of smoke) {
        const p = s.t / s.dur;
        if (s.ember) {
            if (view && (s.x < view.minX - 8 || s.x > view.maxX + 8 || s.y < view.minY - 8 || s.y > view.maxY + 8)) continue;
            const a = s.alpha * (1 - p * p);
            if (a <= 0.02) continue;
            const rad = s.r0 * (1 - p * 0.55);
            ctx.globalAlpha = a;
            ctx.fillStyle = p < 0.35 ? '#ffd27a' : '#ff6a22';
            ctx.beginPath();
            ctx.arc(s.x, s.y, rad, 0, Math.PI * 2);
            ctx.fill();
            continue;
        }
        const r = s.r0 + (s.r1 - s.r0) * Math.sqrt(p);
        const rh = r * 0.78;
        if (view && (s.x + r < view.minX || s.x - r > view.maxX || s.y + rh < view.minY || s.y - rh > view.maxY)) continue;
        const fade = Math.min(1, p / 0.16) * (1 - p) ** 1.25;
        const a = s.alpha * fade;
        if (a <= 0.006) continue;
        // 刚离火苗时略带火映暗暖褐，升起后翻滚冷却为煤黑浓烟
        if (p < 0.28) {
            const warmW = 1 - p / 0.28;
            ctx.globalAlpha = a * warmW * 0.75;
            ctx.drawImage(warmSmokeCv, s.x - r * 0.85, s.y - rh * 0.85, r * 1.7, rh * 1.7);
        }
        ctx.globalAlpha = a;
        ctx.drawImage(darkSmokeCv, s.x - r, s.y - rh, r * 2, rh * 2);
    }
    ctx.restore();
}
