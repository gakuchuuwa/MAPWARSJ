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
/** 树、草、石、路只轻压，保住绿色；建筑压得更轻。两档都已扣掉画布滤镜会再提亮的那一份 */
export function decorFilterOf(asset: string): string {
    const nature = !/^(BUILDING|BUILDINGANIM|BATTLEFIELD):/.test(asset) && (isGroundCoverVegetation(asset) || NATURE_RE.test(asset));
    return nature ? 'saturate(0.86) brightness(0.86)' : 'saturate(0.85) brightness(0.92)';
}

const graded = new WeakMap<object, Map<string, HTMLCanvasElement>>();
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

/** 释放某张地物/建筑图对应的全部调色离屏画布（立刻归还像素缓冲，不等 GC）。 */
export function releaseGradedDecor(img: object | null | undefined): void {
    if (!img) return;
    const frames = graded.get(img);
    if (!frames) return;
    for (const cv of frames.values()) {
        cv.width = 0;
        cv.height = 0;
    }
    frames.clear();
    graded.delete(img);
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

let cloudShade: HTMLCanvasElement | null = null;
/** 让已画好的兵、树、建筑跟着地面的云影略暗：只落在已有像素上，等于乘暗，颜色不变灰。压重了兵会陷进地里 */
export function drawCloudShade(ctx: CanvasRenderingContext2D, left: number, top: number, w: number, h: number, sec: number, strength: number): void {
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
    const x = left + (sec * CLOUD_DRIFT) % w;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = 0.14 * strength;
    ctx.drawImage(cloudShade, x, top, w, h);
    ctx.drawImage(cloudShade, x - w, top, w, h);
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

export function drawBattleDust(ctx: CanvasRenderingContext2D, dust: readonly WarGunSmoke[], snow: boolean): void {
    if (!dust.length) return;
    const img = dustSprite(snow);
    ctx.save();
    for (const d of dust) {
        const p = d.t / d.dur;
        const r = d.r0 + (d.r1 - d.r0) * Math.sqrt(p);
        ctx.globalAlpha = d.alpha * Math.min(1, p / 0.2) * (1 - p);
        ctx.drawImage(img, d.x - r, d.y - r * 0.55, r * 2, r * 1.1);
    }
    ctx.restore();
}
