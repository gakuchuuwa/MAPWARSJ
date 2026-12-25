import type { TacticalSixSet } from '../../data/TacticalSkillCatalog';
import type { WarMan } from './Scene13Types';

/**
 * 六计在战场上的样子。🔴 [2026-12-25 主人令「要和陆战和海战的风格统一」]
 * 只用战场上本来就有的东西：尘土、烟、火箭、火、盾牌、旗。不画图标、光圈、光柱、罩子、旋涡，计名大字只在立绘上（CombatUI）。
 *   攻：全军压上，脚下扬尘；胜：举起盾牌，箭插在盾上；敌：伏兵杀出，先见尘头；
 *   混：烟尘罩住敌阵，兵乱转、旗东倒西歪；并：旧旗倒下，换上新旗；败：一阵火箭落下，地上起火冒烟。
 * 海战新场面（FleetView）自己画同一套，这里末尾只管还没重做的老海战。
 */
export interface Scene13SkillVfxPoint { x: number; y: number }

/** 六计释放特效：只读视觉事件，不参与伤害、兵力或选计结算。 */
export interface Scene13SkillVfx {
    six: TacticalSixSet;
    side: 0 | 1;
    x: number;
    y: number;
    angle: number;
    startMs: number;
    dur: number;
    /** 特效类型：默认六计；'hundredKill' = 百人斩战场爆发特效 */
    kind?: 'hundredKill';
    /** 跟随锚点（如触发百人斩的主将） */
    anchor?: WarMan | null;
    /** 达成斩杀数（100 / 200 / ...） */
    kills?: number;
    targets: WarMan[];
    points: Scene13SkillVfxPoint[];
}

export interface Scene13SkillVisualState {
    frenzy: number;
    shield: number;
    panic: number;
}

export type SkillVfxLayer = 'ground' | 'top';
type Lift = (x: number, y: number) => number;
/** 在 (x, y) 画一团火苗；素材在谁手里谁来画 */
export type FlameDrawer = (x: number, y: number, k: number, seed: number, alpha: number) => void;
/** 眼下扬起来的是什么：旱地扬黄尘，雪地扬雪粉，雨天、海上起白雾 */
export type HazeTone = 'dust' | 'snow' | 'mist';

const TAU = Math.PI * 2;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const easeOut = (p: number) => 1 - (1 - p) ** 3;
const hash01 = (k: number) => { const s = Math.sin(k * 12.9898) * 43758.5453; return s - Math.floor(s); };

/** 一计的画面演多久（秒）；败战计的火要烧一阵 */
export const SIX_VFX_SEC = 4.5, SIX_FIRE_SEC = 9;

interface DeDustFlipbookSpec {
    url: string;
    frames: number;
    boxW: number;
    boxH: number;
    anchorX: number;
    anchorY: number;
}
const DE_DUST_SPECS: Record<'UNIT_DUST' | 'UNIT_DUST_LIGHT' | 'IMPACT_DUST', DeDustFlipbookSpec> = {
    UNIT_DUST: {
        url: '/SUCAI_FX/DUST/UNIT_DUST/fly_0.png',
        frames: 8,
        boxW: 59,
        boxH: 58,
        anchorX: 24,
        anchorY: 28,
    },
    UNIT_DUST_LIGHT: {
        url: '/SUCAI_FX/DUST/UNIT_DUST_LIGHT/fly_0.png',
        frames: 8,
        boxW: 52,
        boxH: 51,
        anchorX: 20,
        anchorY: 23,
    },
    IMPACT_DUST: {
        url: '/SUCAI_FX/IMPACT_DUST/dir00/fly_0.png',
        frames: 8,
        boxW: 135,
        boxH: 78,
        anchorX: 27,
        anchorY: 39,
    },
};
const deDustImages = new Map<keyof typeof DE_DUST_SPECS, HTMLImageElement>();
const deDustFlippedImages = new Map<keyof typeof DE_DUST_SPECS, HTMLCanvasElement>();
const deDustLoading = new Set<keyof typeof DE_DUST_SPECS>();

function buildDeDustFlippedStrip(key: keyof typeof DE_DUST_SPECS, img: HTMLImageElement): HTMLCanvasElement {
    const spec = DE_DUST_SPECS[key];
    const cv = document.createElement('canvas');
    cv.width = spec.frames * spec.boxW;
    cv.height = spec.boxH;
    const g = cv.getContext('2d')!;
    for (let f = 0; f < spec.frames; f++) {
        const sx = f * spec.boxW;
        g.save();
        g.translate(sx + spec.boxW, 0);
        g.scale(-1, 1);
        g.drawImage(img, sx, 0, spec.boxW, spec.boxH, 0, 0, spec.boxW, spec.boxH);
        g.restore();
    }
    deDustFlippedImages.set(key, cv);
    return cv;
}

function getDeDustImg(key: keyof typeof DE_DUST_SPECS): HTMLImageElement | null {
    const cached = deDustImages.get(key);
    if (cached) return cached;
    if (typeof Image !== 'undefined' && !deDustLoading.has(key)) {
        deDustLoading.add(key);
        const img = new Image();
        img.onload = () => {
            deDustLoading.delete(key);
            deDustImages.set(key, img);
            buildDeDustFlippedStrip(key, img);
        };
        img.onerror = () => {
            deDustLoading.delete(key);
        };
        img.src = DE_DUST_SPECS[key].url;
    }
    return null;
}

if (typeof Image !== 'undefined') {
    getDeDustImg('UNIT_DUST');
    getDeDustImg('UNIT_DUST_LIGHT');
    getDeDustImg('IMPACT_DUST');
}

function drawDeDustFrame(
    ctx: CanvasRenderingContext2D,
    key: keyof typeof DE_DUST_SPECS,
    normProgress: number,
    x: number,
    y: number,
    scaleX = 1.0,
    scaleY = scaleX,
    alpha = 1.0,
    flipX = false,
): void {
    const spec = DE_DUST_SPECS[key];
    const img = getDeDustImg(key);
    if (!spec || !img || alpha <= 0.01) return;
    const frameIdx = Math.max(0, Math.min(spec.frames - 1, Math.floor(clamp01(normProgress) * spec.frames)));
    const sx = frameIdx * spec.boxW;
    const dw = spec.boxW * scaleX;
    const dh = spec.boxH * scaleY;
    ctx.globalAlpha = alpha;
    if (flipX) {
        const flipImg = deDustFlippedImages.get(key) ?? buildDeDustFlippedStrip(key, img);
        const dx = x - (spec.boxW - spec.anchorX) * scaleX;
        const dy = y - spec.anchorY * scaleY;
        ctx.drawImage(flipImg, sx, 0, spec.boxW, spec.boxH, dx, dy, dw, dh);
    } else {
        const dx = x - spec.anchorX * scaleX;
        const dy = y - spec.anchorY * scaleY;
        ctx.drawImage(img, sx, 0, spec.boxW, spec.boxH, dx, dy, dw, dh);
    }
}

function drawTaperedCrescent(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    thickness: number,
    spanAngle: number,
    outerColor: string,
    coreColor = '#fff7d6',
): void {
    const half = spanAngle * 0.5;
    const steps = 18;
    const buildPath = (thickScale: number) => {
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const a = -half + t * spanAngle;
            const w = Math.sin(t * Math.PI) * thickness * thickScale;
            const r = radius + w * 0.55;
            const px = cx + Math.cos(a) * r;
            const py = cy + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        for (let i = steps; i >= 0; i--) {
            const t = i / steps;
            const a = -half + t * spanAngle;
            const w = Math.sin(t * Math.PI) * thickness * thickScale;
            const r = Math.max(1, radius - w * 0.45);
            const px = cx + Math.cos(a) * r;
            const py = cy + Math.sin(a) * r;
            ctx.lineTo(px, py);
        }
        ctx.closePath();
    };
    ctx.fillStyle = outerColor;
    buildPath(1.0);
    ctx.fill();

    ctx.fillStyle = coreColor;
    buildPath(0.42);
    ctx.fill();
}

function drawTaperedSlash(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    maxHalfWidth: number,
    outerColor: string,
    coreColor = '#fff5dc',
): void {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5;

    ctx.fillStyle = outerColor;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx + nx * maxHalfWidth, my + ny * maxHalfWidth, x2, y2);
    ctx.quadraticCurveTo(mx - nx * maxHalfWidth, my - ny * maxHalfWidth, x1, y1);
    ctx.closePath();
    ctx.fill();

    const cw = maxHalfWidth * 0.42;
    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.moveTo(x1 + dx * 0.08, y1 + dy * 0.08);
    ctx.quadraticCurveTo(mx + nx * cw, my + ny * cw, x2 - dx * 0.08, y2 - dy * 0.08);
    ctx.quadraticCurveTo(mx - nx * cw, my - ny * cw, x1 + dx * 0.08, y1 + dy * 0.08);
    ctx.closePath();
    ctx.fill();
}

// ── 烟尘团：几个柔边圆叠成一团，预先画好反复用 ──
const HAZE_RGB: Record<HazeTone | 'smoke', string> = { dust: '222,206,174', snow: '226,232,240', mist: '202,208,208', smoke: '58,54,51' };
const hazeStamps = new Map<string, HTMLCanvasElement>();
function hazeStamp(tone: HazeTone | 'smoke'): HTMLCanvasElement {
    let cv = hazeStamps.get(tone);
    if (cv) return cv;
    cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g = cv.getContext('2d')!, rgb = HAZE_RGB[tone];
    for (const [x, y, r] of [[64, 64, 46], [40, 70, 32], [90, 60, 34], [58, 42, 28], [80, 86, 28], [30, 52, 20], [102, 78, 20]]) {
        const grad = g.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, `rgba(${rgb},0.62)`);
        grad.addColorStop(0.5, `rgba(${rgb},0.30)`);
        grad.addColorStop(1, `rgba(${rgb},0)`);
        g.fillStyle = grad;
        g.fillRect(0, 0, 128, 128);
    }
    hazeStamps.set(tone, cv);
    return cv;
}
function puff(ctx: CanvasRenderingContext2D, tone: HazeTone | 'smoke', x: number, y: number, r: number, alpha: number, flat = 0.62): void {
    if (alpha <= 0.01) return;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.drawImage(hazeStamp(tone), x - r, y - r * flat, r * 2, r * 2 * flat);
}

// ── 盾牌：圆皮盾、方木盾、长盾各样混着，后两种已经插了箭。按两倍大画好 ──
const SHIELD_W = 34, SHIELD_H = 46, SHIELD_KINDS = 6;
let shieldStrip: HTMLCanvasElement | null = null;
function shieldSprites(): HTMLCanvasElement {
    if (shieldStrip) return shieldStrip;
    const cv = document.createElement('canvas');
    cv.width = SHIELD_W * SHIELD_KINDS; cv.height = SHIELD_H;
    const g = cv.getContext('2d')!, wood = ['#a9824f', '#94683f', '#a24a36', '#bb9560', '#9c7650', '#8f4634'];
    for (let i = 0; i < SHIELD_KINDS; i++) {
        const cx = i * SHIELD_W + SHIELD_W / 2, cy = SHIELD_H / 2 + 2, round = i % 3 === 0, w = round ? 13 : 11, h = round ? 14 : i % 3 === 1 ? 17 : 18;
        const shape = () => { g.beginPath(); if (round) g.ellipse(cx, cy, w, h, 0, 0, TAU); else if (i % 3 === 1) g.roundRect(cx - w, cy - h, w * 2, h * 2, 4); else { g.moveTo(cx - w, cy - h + 3); g.quadraticCurveTo(cx, cy - h - 3, cx + w, cy - h + 3); g.lineTo(cx + w, cy + 4); g.quadraticCurveTo(cx + w * .7, cy + h - 4, cx, cy + h); g.quadraticCurveTo(cx - w * .7, cy + h - 4, cx - w, cy + 4); g.closePath(); } };
        shape(); g.fillStyle = wood[i]; g.fill(); g.save(); g.clip();
        g.strokeStyle = 'rgba(30,18,10,0.42)'; g.lineWidth = 1.2; for (let x = -w; x <= w; x += 5.4) { g.beginPath(); g.moveTo(cx + x, cy - h - 2); g.lineTo(cx + x, cy + h + 2); g.stroke(); }
        const lit = g.createLinearGradient(cx - w, cy - h, cx + w, cy + h); lit.addColorStop(0, 'rgba(255,236,200,0.34)'); lit.addColorStop(.5, 'rgba(255,236,200,0)'); lit.addColorStop(1, 'rgba(12,8,4,0.46)'); g.fillStyle = lit; g.fillRect(cx - w, cy - h - 3, w * 2, h * 2 + 6); g.restore();
        shape(); g.strokeStyle = '#2c2018'; g.lineWidth = 3; g.stroke(); shape(); g.strokeStyle = i % 2 ? '#cfc6ae' : '#d8bd78'; g.lineWidth = 1.7; g.stroke();
        g.beginPath(); g.arc(cx, cy - 1, 3.8, 0, TAU); g.fillStyle = '#c9a964'; g.fill(); g.beginPath(); g.arc(cx - 1, cy - 2, 1.5, 0, TAU); g.fillStyle = '#e2dccb'; g.fill();
        if (i >= 3) for (const [ax, ay, a] of [[-5, -7, -2.2], [5, 4, -.9]]) { const x = cx + ax, y = cy + ay, ex = x + Math.cos(a) * 13, ey = y + Math.sin(a) * 13; g.strokeStyle = '#4c3a28'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke(); g.strokeStyle = '#e4dcc8'; g.lineWidth = 3; g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex - Math.cos(a) * 4, ey - Math.sin(a) * 4); g.stroke(); }
    }
    return shieldStrip = cv;
}
/** 举在身前的一面盾。(x, y) 脚下；(fx, fy) 脸朝哪；k 举起几成；sz 兵模大小。脸朝上的在画人之前画，其余在画人之后画 */
export function drawUnitShield(ctx: CanvasRenderingContext2D, x: number, y: number, fx: number, fy: number, zid: number, k: number, sz: number): void {
    const kind = zid % SHIELD_KINDS, e = k * k * (3 - 2 * k), s = 0.68 * sz, w = SHIELD_W * s * (0.74 + 0.26 * Math.abs(fy)), h = SHIELD_H * s;
    const px = x + fx * 11 * sz, py = y + fy * 6 * sz - (8 + 11 * e) * sz;
    ctx.globalAlpha = Math.min(1, k * 3);
    ctx.drawImage(shieldSprites(), kind * SHIELD_W, 0, SHIELD_W, SHIELD_H, px - w / 2, py - h / 2, w, h);
    ctx.globalAlpha = 1;
}

// ── 持续的三计（攻、胜、混）升起落下的快慢；敌战计给伏兵记名 ──
interface Hold { frenzy: number; shield: number; panic: number }
const holds: [Hold, Hold] = [{ frenzy: 0, shield: 0, panic: 0 }, { frenzy: 0, shield: 0, panic: 0 }];
let holdSec = 0;
/** 每帧推一次：计开始时慢慢起来，剩不到半秒时慢慢落下 */
export function stepSkillHold(states: readonly [Scene13SkillVisualState, Scene13SkillVisualState], nowSec: number): void {
    const dt = Math.max(0, Math.min(0.1, nowSec - holdSec));
    holdSec = nowSec;
    for (const f of [0, 1] as const) {
        const h = holds[f], s = states[f], go = (now: number, on: boolean, up: number, down: number) => clamp01(now + (on ? dt / up : -dt / down));
        h.frenzy = go(h.frenzy, s.frenzy > 0.4, 0.5, 0.8);
        h.shield = go(h.shield, s.shield > 0.4, 0.45, 0.6);
        h.panic = go(h.panic, s.panic > 0.6, 0.9, 1.6);
    }
}
export function skillHold(f: 0 | 1): Readonly<Hold> { return holds[f]; }

const AMBUSH_SEC = 12;
const ambushUntil = new WeakMap<WarMan, number>();
const ambushSeen = new WeakSet<Scene13SkillVfx>();
let ambushActiveUntil = 0;
export function syncScene13SkillCastMeta(effects: readonly Scene13SkillVfx[], nowSec: number): void {
    for (const v of effects) {
        if (v.kind || ambushSeen.has(v)) continue;
        ambushSeen.add(v);
        if (v.six === 'hunzhan') for (const m of v.targets) ambushUntil.delete(m);
        if (v.six !== 'dizhan') continue;
        ambushActiveUntil = nowSec + AMBUSH_SEC;
        for (const m of v.targets) ambushUntil.set(m, ambushActiveUntil);
    }
}

export function getDizhanUnitEffectRatio(m: WarMan, nowSec: number): number {
    if (nowSec >= ambushActiveUntil) return 0;
    const until = ambushUntil.get(m);
    return until === undefined ? 0 : clamp01((until - nowSec) / 1.2);
}

/**
 * 敌战计伏兵单兵连续扬尘带（DE 原生 UNIT_DUST / UNIT_DUST_LIGHT 多相位紧密重叠流）：
 * - 'under'：铺在兵模与残影脚底及身后的 7 团连续滚滚烟尘（间距约 7px，重叠度 >85%，彻底消除断续感）
 * - 'over' ：掠过马蹄/脚踝外侧的 2 团轻薄浮尘，使本体与残影融于尘浪之中
 */
export function drawDizhanUnitContinuousDust(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    fwdX: number,
    fwdY: number,
    zid: number,
    nowSec: number,
    effectAlpha: number,
    layer: 'under' | 'over',
    dense = false,
): void {
    if (effectAlpha <= 0.01) return;
    const sideX = -fwdY;
    const sideY = fwdX;
    if (layer === 'under') {
        const PUFF_COUNT = 9;
        const step = dense ? 2 : 1;
        for (let k = dense ? (zid & 1) : 0; k < PUFF_COUNT; k += step) {
            const phase = (nowSec * 3.2 + zid * 0.23 + k / PUFF_COUNT) % 1;
            const bell = Math.sin(phase * Math.PI);
            const backDist = 6 + phase * 172;
            const laneSpread = ((k % 3) - 1) * (10 + phase * 8) + Math.sin(nowSec * 6 + zid + k * 1.9) * 3;
            const px = x - fwdX * backDist + sideX * laneSpread;
            const py = y - fwdY * backDist + sideY * laneSpread + 3;
            const sc = 1.08 + phase * 0.52;
            drawDeDustFrame(
                ctx,
                k % 2 === 0 ? 'UNIT_DUST' : 'UNIT_DUST_LIGHT',
                phase,
                px,
                py,
                sc,
                sc * 0.92,
                bell * 0.84 * effectAlpha,
                (zid + k) % 2 === 1,
            );
        }
    } else {
        const step = dense ? 2 : 1;
        for (let k = dense ? (zid & 1) : 0; k < 3; k += step) {
            const phase = (nowSec * 3.6 + zid * 0.31 + k / 3) % 1;
            const bell = Math.sin(phase * Math.PI);
            const backDist = 10 + phase * 135;
            const laneSpread = ((k % 3) - 1) * (9 + phase * 6);
            const px = x - fwdX * backDist + sideX * laneSpread;
            const py = y - fwdY * backDist + sideY * laneSpread + 2;
            const sc = 0.94 + phase * 0.35;
            drawDeDustFrame(
                ctx,
                'UNIT_DUST_LIGHT',
                phase,
                px,
                py,
                sc,
                sc * 0.88,
                bell * 0.42 * effectAlpha,
                (zid + k) % 2 === 0,
            );
        }
    }
    ctx.globalAlpha = 1;
}

// ── 放计那一下 ──
/** 伏兵杀出的地方先腾起一堵尘头 */
function drawAmbushDust(ctx: CanvasRenderingContext2D, v: Scene13SkillVfx, sec: number, lift: Lift, tone: HazeTone): void {
    const pts = v.points.length ? v.points : [v];
    pts.forEach((p, i) => {
        const y = p.y - lift(p.x, p.y);
        for (let k = 0; k < 12; k++) {
            const h = hash01(i * 31 + k * 7 + 3), t = (sec - h * 1.6) / 2.6;
            if (t <= 0 || t >= 1) continue;
            const a = k / 12 * TAU, d = 16 + t * 62;
            puff(ctx, tone, p.x + Math.cos(a) * d + t * 16, y + Math.sin(a) * d * 0.45 - t * 20, 30 + t * 50, 0.8 * Math.sin(Math.PI * Math.min(1, t * 1.25)));
        }
    });
}

/** 一支缚火的箭：两倍大画好，箭头朝右，箭头在 (52, 12)；三种火苗轮着用 */
let fireArrow: HTMLCanvasElement | null = null;
function fireArrowSprite(): HTMLCanvasElement {
    if (fireArrow) return fireArrow;
    const cv = document.createElement('canvas'); cv.width = 64 * 3; cv.height = 24;
    const g = cv.getContext('2d')!;
    for (let i = 0; i < 3; i++) {
        const x = i * 64, y = 12;
        g.lineCap = 'round'; g.strokeStyle = '#20160e'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 6, y); g.lineTo(x + 50, y); g.stroke();
        g.strokeStyle = '#9c7a50'; g.lineWidth = 2; g.stroke();
        g.fillStyle = '#e8e0cc'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + 5, y); g.lineTo(x + 1, y + s * 5); g.lineTo(x + 12, y + s * 5); g.lineTo(x + 17, y); g.fill(); }
        const glow = g.createRadialGradient(x + 46, y, 0, x + 46, y, 12); glow.addColorStop(0, 'rgba(255,150,40,0.85)'); glow.addColorStop(1, 'rgba(255,90,10,0)'); g.fillStyle = glow; g.fillRect(x + 32, 0, 28, 24);
        for (const [c, k] of [['#e2541a', 1], ['#ffa02e', .68], ['#ffe9a0', .36]] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(x + 54, y); g.quadraticCurveTo(x + 48, y - 8 * k, x + 46 - (15 + i * 4) * k, y - (3 - i * 2) * k); g.quadraticCurveTo(x + 46, y + 8 * k, x + 54, y); g.fill(); }
    }
    return fireArrow = cv;
}
/** 一阵火箭落下，落点起火冒烟。火顺着风（全场从左往右）一处接一处烧开 */
function drawFireVolley(ctx: CanvasRenderingContext2D, v: Scene13SkillVfx, sec: number, layer: SkillVfxLayer, lift: Lift, flame?: FlameDrawer): void {
    const src = v.points.length ? v.points : v.targets, n = src.length, dir = Math.cos(v.angle) >= 0 ? 1 : -1;
    const at = (i: number): [number, number] => {
        if (!n) { const a = hash01(i + 2) * TAU, r = Math.sqrt(hash01(i + 9)) * 120; return [v.x + Math.cos(a) * r, v.y + Math.sin(a) * r * 0.55]; }
        const p = src[i % n]; return [p.x + (hash01(i * 5 + 1) - 0.5) * 34, p.y - lift(p.x, p.y) + (hash01(i * 3 + 7) - 0.5) * 22];
    };
    const fires = Math.min(16, Math.max(6, Math.ceil(n / 5))), step = n ? Math.max(1, Math.floor(n / fires)) : 1;
    if (layer === 'ground') {
        // 烧焦的地
        for (let i = 0; i < fires; i++) { const [x, y] = at(i * step), t = sec - 1.1 - hash01(i * 17) * 1.6; if (t > 0) puff(ctx, 'smoke', x, y, 34, 0.55 * clamp01(t / 1.5) * clamp01((v.dur - sec) / 1.5), 0.45); }
        return;
    }
    // 火和烟：先远后近
    const list = Array.from({ length: fires }, (_, i) => { const [x, y] = at(i * step); return { x, y, t: sec - 1.0 - hash01(i * 17) * 1.6 - clamp01((x - v.x + 120) / 240) * 0.9, i }; }).filter((q) => q.t > 0).sort((a, b) => a.y - b.y);
    for (const q of list) {
        const left = v.dur - sec, k = clamp01(q.t / 0.8) * clamp01(left / 2.2), big = 0.95 + hash01(q.i * 11) * 0.6;
        for (let s = 0; s < 6; s++) { const u = (sec * 0.32 + s / 6 + q.i * 0.37) % 1; if (u * 3 > q.t) continue; puff(ctx, 'smoke', q.x + u * 46 + Math.sin(s * 3 + q.i) * 6, q.y - 14 - u * 92, 14 + u * 34, 0.78 * k * Math.sin(Math.PI * Math.min(1, u * 1.1 + 0.08)), 0.9); }
        flame?.(q.x, q.y + 4, big * (0.55 + 0.45 * k), q.i * 13 + 1, k);
        if (big > 1.2) flame?.(q.x + 17, q.y + 9, big * 0.6, q.i * 7 + 5, k);
    }
    const img = fireArrowSprite();
    const count = Math.max(70, Math.min(150, n * 2)), S = 0.5;
    for (let i = 0; i < count; i++) {
        const h1 = hash01(i * 19 + 5), h2 = hash01(i * 37 + 13), h3 = hash01(i * 53 + 29), t0 = h1 * 1.9, fly = 0.85 + h2 * 0.25, t = (sec - t0) / fly;
        if (t < 0 || t > 3.6) continue;
        const [tx, ty] = at(i), sx = tx - dir * 300 * (0.85 + h3 * 0.3), sy = ty - 150 * (0.85 + h2 * 0.3), arc = 95, q = Math.min(1, t), x = sx + (tx - sx) * q, y = sy + (ty - sy) * q - 4 * arc * q * (1 - q), ang = Math.atan2(ty - sy - 4 * arc * (1 - 2 * q), tx - sx);
        if (t < 1) for (let s = 1; s <= 3; s++) puff(ctx, 'smoke', x - Math.cos(ang) * s * 9, y - Math.sin(ang) * s * 9, 4 + s * 1.8, 0.44 - s * 0.08, 1);
        ctx.globalAlpha = t < 1 ? Math.min(1, t * 6) : clamp01((3.6 - t) / 1.2) * 0.95;
        ctx.translate(x, y); ctx.rotate(ang);
        ctx.drawImage(img, (i + Math.floor(sec * 12)) % 3 * 64, 0, 64, 24, -52 * S, -12 * S, 64 * S, 24 * S);
        ctx.rotate(-ang); ctx.translate(-x, -y);
    }
    ctx.globalAlpha = 1;
}

export function drawScene13SkillCastVfx(
    ctx: CanvasRenderingContext2D,
    effects: readonly Scene13SkillVfx[],
    layer: SkillVfxLayer,
    lift: Lift,
    nowMs: number,
    tone: HazeTone = 'dust',
    flame?: FlameDrawer,
): void {
    if (!effects.length) return;
    ctx.save();
    for (const v of effects) {
        const sec = (nowMs - v.startMs) / 1000, p = clamp01(sec / v.dur);
        if (p >= 1) continue;
        ctx.save();
        if (v.kind === 'hundredKill') {
            if (layer === 'ground') drawHundredKillGround(ctx, v, p, lift);
            else drawHundredKillTop(ctx, v, p, lift);
        } else if (v.six === 'baizhan') drawFireVolley(ctx, v, sec, layer, lift, flame);
        else if (v.six === 'dizhan' && layer === 'top') drawAmbushDust(ctx, v, sec, lift, tone);
        ctx.restore();
    }
    ctx.restore();
}

// ── 计还没完的那段时间 ──
/** ground：攻战计脚下扬尘，画在人下面；top：混战计罩住敌阵的烟尘，画在人上面。人多时隔几个画一团 */
export function drawScene13SkillStatusVfx(
    ctx: CanvasRenderingContext2D,
    men: readonly WarMan[],
    layer: SkillVfxLayer,
    lift: Lift,
    nowSec: number,
    tone: HazeTone,
    view: { minX: number; maxX: number; minY: number; maxY: number },
): void {
    const top = layer === 'top', a = top ? holds[0].panic : holds[0].frenzy, b = top ? holds[1].panic : holds[1].frenzy;
    // 被法师迷住的单个兵也罩一小团
    const single = top && men.some((m) => (m.playerPanicTimer ?? 0) > 0);
    if (a <= 0.01 && b <= 0.01 && !single) return;
    if (!top && tone === 'mist') return;   // 雨天地湿，扬不起尘
    let seen = 0;
    for (const m of men) if (m.hp > 0 && (m.f === 0 ? a : b) > 0.01 && m.x > view.minX && m.x < view.maxX) seen++;
    const every = Math.max(1, Math.round(seen / (top ? 80 : 110)));
    ctx.save();
    for (const m of men) {
        if (m.hp <= 0 || m.siegeW) continue;
        const own = m.f === 0 ? a : b, solo = top ? clamp01((m.playerPanicTimer ?? 0) / 1.2) : 0, k = Math.max(own, solo);
        if (k <= 0.01 || (top && m.hero) || (solo <= 0 && m.zid % every !== 0)) continue;
        const y = m.y - lift(m.x, m.y);
        if (m.x < view.minX - 60 || m.x > view.maxX + 60 || y < view.minY - 60 || y > view.maxY + 60) continue;
        const h = hash01(m.zid + 1);
        if (top) {
            const u = nowSec * 0.55 + h * 9, r = own > 0.01 ? 44 + h * 26 : 22;
            puff(ctx, tone, m.x + Math.sin(u) * 14, y - 12 + Math.cos(u * 0.8) * 6, r, (0.42 + 0.12 * Math.sin(u * 1.7)) * k);
        } else {
            // 往前冲的尘拖在身后，正在拼杀的在脚边打转
            const back = m.st === 0 ? 1 : 0.35, r = (((9 - m.dir) % 8 + 8) % 8) * Math.PI / 4, bx = -Math.cos(r), by = Math.sin(r);
            for (let s = 0; s < 3; s++) { const t = (nowSec * 0.9 + h + s / 3) % 1; puff(ctx, tone, m.x + (h - 0.5) * 14 + bx * (8 + t * 40) * back, y + 1 + by * (6 + t * 30) * back - t * 13, 12 + t * 26, 0.85 * k * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.14))); }
        }
    }
    ctx.restore();
}

// ── 还没重做的老海战：同一套东西，水上换成白雾和浪花 ──
export interface ShipSkillStatusItem {
    /** 屏幕坐标、船长（像素）、船头朝向 */
    x: number; y: number; size: number; ang: number;
    shield: number; panic: number; rush: number;
    zid: number;
}
export function drawShipSkillStatusVfx(ctx: CanvasRenderingContext2D, items: readonly ShipSkillStatusItem[], nowSec: number): void {
    if (!items.length) return;
    ctx.save();
    for (const q of items) {
        const c = Math.cos(q.ang), s = Math.sin(q.ang) * 0.6, L = q.size, k = L / 120;
        if (q.rush > 0.01) for (let i = 0; i < 6; i++) { const t = (nowSec * 1.9 + i / 6 + q.zid * 0.31) % 1, sd = i % 2 ? 1 : -1; puff(ctx, 'mist', q.x + c * L * 0.44 - s * sd * t * 26 * k, q.y + s * L * 0.44 + c * sd * t * 15 * k - Math.sin(t * Math.PI) * 9 * k, (5 + t * 13) * k, 0.8 * q.rush * (1 - t)); }
        if (q.shield > 0.01) {
            const n = Math.max(4, Math.round(L * 0.6 / (12 * k)));
            for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 2 - 1; drawUnitShield(ctx, q.x + c * u * L * 0.31, q.y + s * u * L * 0.31 + 5 * k, 0, 1, q.zid + i, q.shield, k); }
        }
        if (q.panic > 0.01) for (let i = 0; i < 5; i++) { const u = nowSec * 0.4 + i * 1.7 + q.zid; puff(ctx, 'mist', q.x + c * (i - 2) * L * 0.24 + Math.sin(u) * 8 * k, q.y + s * (i - 2) * L * 0.24 + Math.cos(u) * 5 * k, (38 + (i * 37 % 5) * 5) * k, 0.62 * q.panic); }
    }
    ctx.restore();
}

// ── 陆战「百人斩」战场特效（脚下裂地冲击波 + 十字裂空刀罡 + 战气火星 + 头顶战印） ──
function resolveHundredKillOrigin(v: Scene13SkillVfx, lift: Lift): { x: number; y: number } {
    const a = v.anchor;
    const wx = a && a.hp > 0 ? a.x : v.x;
    const wy = a && a.hp > 0 ? a.y : v.y;
    return { x: wx, y: wy - lift(wx, wy) };
}

function drawHundredKillGround(
    ctx: CanvasRenderingContext2D,
    v: Scene13SkillVfx,
    p: number,
    lift: Lift,
): void {
    const { x, y } = resolveHundredKillOrigin(v, lift);
    const fade = p < 0.7 ? 1 : clamp01((1 - p) / 0.3);
    const e = easeOut(Math.min(1, p * 1.45));

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1. 脚下赤金战气光晕底盘
    const baseR = 62 + Math.sin(p * Math.PI * 4) * 6;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.5);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, baseR);
    g.addColorStop(0, `rgba(255,245,190,${(0.62 * fade).toFixed(3)})`);
    g.addColorStop(0.45, `rgba(255,90,36,${(0.48 * fade).toFixed(3)})`);
    g.addColorStop(1, 'rgba(220,25,30,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, baseR, 0, TAU);
    ctx.fill();

    // 2. 双层赤金裂地冲击波环
    for (let ring = 0; ring < 2; ring++) {
        const rp = clamp01(p * 1.6 - ring * 0.16);
        if (rp <= 0 || rp >= 1) continue;
        const rr = 22 + easeOut(rp) * (ring === 0 ? 150 : 112);
        const ra = (1 - rp) * (ring === 0 ? 0.85 : 0.65);
        ctx.strokeStyle = ring === 0
            ? `rgba(255,215,90,${ra.toFixed(3)})`
            : `rgba(255,60,40,${ra.toFixed(3)})`;
        ctx.lineWidth = Math.max(1.5, (1 - rp) * (ring === 0 ? 5.5 : 3.5));
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, TAU);
        ctx.stroke();
    }

    // 3. 12 道辐射状剑气裂地光痕
    const rayAlpha = (1 - clamp01(p * 1.25)) * 0.78;
    if (rayAlpha > 0.02) {
        for (let i = 0; i < 12; i++) {
            const ang = (i / 12) * TAU + 0.18;
            const r0 = 16 + e * 18;
            const r1 = 48 + e * (82 + (i % 2) * 26);
            drawTaperedSlash(
                ctx,
                Math.cos(ang) * r0, Math.sin(ang) * r0,
                Math.cos(ang) * r1, Math.sin(ang) * r1,
                3.8 * (1 - clamp01(p * 1.1)),
                `rgba(255,75,36,${rayAlpha.toFixed(3)})`,
                `rgba(255,248,210,${rayAlpha.toFixed(3)})`,
            );
        }
    }
    ctx.restore();
    ctx.restore();
}

function drawHundredKillTop(
    ctx: CanvasRenderingContext2D,
    v: Scene13SkillVfx,
    p: number,
    lift: Lift,
): void {
    const { x, y } = resolveHundredKillOrigin(v, lift);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1. 爆发期十字交叉裂空刀罡 + 旋转弯月斩刃
    if (p < 0.55) {
        const bp = p / 0.55;
        const bAlpha = Math.sin(bp * Math.PI);
        const slashLen = 48 + easeOut(bp) * 64;
        const slashAngles = [-0.62, 0.62, -2.52, 2.52, -0.15, 2.99];
        for (let i = 0; i < slashAngles.length; i++) {
            const a = slashAngles[i] + bp * (i % 2 === 0 ? 0.18 : -0.18);
            const dx = Math.cos(a) * slashLen;
            const dy = Math.sin(a) * slashLen * 0.68;
            drawTaperedSlash(
                ctx,
                x - dx * 0.45, y - 16 - dy * 0.45,
                x + dx, y - 16 + dy,
                (i < 4 ? 7.5 : 5.2) * (1 - bp * 0.55),
                `rgba(255,62,38,${(0.9 * bAlpha).toFixed(3)})`,
                `rgba(255,250,220,${bAlpha.toFixed(3)})`,
            );
        }
        for (let c = 0; c < 2; c++) {
            ctx.save();
            ctx.translate(x, y - 16);
            ctx.rotate(c * Math.PI + bp * (c === 0 ? 1.8 : -1.5));
            drawTaperedCrescent(
                ctx, 0, 0,
                34 + easeOut(bp) * 42,
                11 * (1 - bp * 0.5),
                Math.PI * 0.95,
                `rgba(255,130,40,${(0.82 * bAlpha).toFixed(3)})`,
                `rgba(255,248,215,${(0.95 * bAlpha).toFixed(3)})`,
            );
            ctx.restore();
        }
    }

    // 2. 升腾赤金战气火星粒子
    const sparkFade = p < 0.65 ? 1 : clamp01((1 - p) / 0.35);
    for (let i = 0; i < 24; i++) {
        const seed = (i * 73 + 19) % 100;
        const sp = clamp01(p * 1.15 - (seed / 100) * 0.25);
        if (sp <= 0 || sp >= 1) continue;
        const ang = (i / 24) * TAU + sp * 2.2;
        const rad = 16 + easeOut(sp) * (46 + (seed % 38));
        const sx = x + Math.cos(ang) * rad;
        const sy = y - 10 + Math.sin(ang) * rad * 0.48 - sp * (65 + (seed % 45));
        const sz = (1.6 + (seed % 3) * 0.9) * (1 - sp * 0.6);
        const sa = (1 - sp) * sparkFade;
        ctx.fillStyle = i % 3 === 0
            ? `rgba(255,245,180,${sa.toFixed(3)})`
            : `rgba(255,95,40,${sa.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sz, 0, TAU);
        ctx.fill();
    }
    ctx.restore();

    // 3. 主将头顶「百人斩／千人斩」鎏金古纹印记（世界坐标随主将移动，非屏幕 UI 横幅）
    const badgeAlpha = p < 0.14
        ? p / 0.14
        : (p < 0.72 ? 1 : clamp01((1 - p) / 0.28));
    if (badgeAlpha > 0.02) {
        const pop = p < 0.16 ? 0.55 + easeOut(p / 0.16) * 0.58 : (p < 0.26 ? 1.13 - ((p - 0.16) / 0.10) * 0.13 : 1.0);
        const rise = p * 18;
        const bx = x;
        const by = y - 62 - rise;
        const label = (v.kills && v.kills >= 1000) ? '千人斩' : '百人斩';

        ctx.save();
        ctx.translate(bx, by);
        ctx.scale(pop, pop);
        ctx.globalAlpha = badgeAlpha;

        // 背后赤金光轮
        const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
        halo.addColorStop(0, 'rgba(255,80,35,0.68)');
        halo.addColorStop(0.65, 'rgba(255,185,50,0.28)');
        halo.addColorStop(1, 'rgba(255,80,35,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, 34, 0, TAU);
        ctx.fill();

        ctx.font = "900 18px 'Noto Serif SC','STSong','SimSun',serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(42,6,6,0.92)';
        ctx.strokeText(label, 0, 0);
        const tg = ctx.createLinearGradient(0, -10, 0, 10);
        tg.addColorStop(0, '#fff7cc');
        tg.addColorStop(0.5, '#ffd24c');
        tg.addColorStop(1, '#ff6828');
        ctx.fillStyle = tg;
        ctx.fillText(label, 0, 0);
        ctx.restore();
    }
}
