/**
 * ZOOM 13 时段色调（2026-09-03 主人定：先做，很重要）。
 *
 * 目的：每场战斗按「时段 × 季节 × 生物群系 × 纬度」给整个战场一层统一调色，
 * 让同一块地图打十场看起来不是同一场。
 *
 * 实现约束（13 性能史）：
 *   - 第一版用 DOM `mix-blend-mode` 覆盖层，主人实测「卡的不行」——混合层的背景是整个 body
 *     堆叠上下文（含地图 DOM 与几千个矢量元素），浏览器每帧都得把它们合成进混合组。已废。
 *   - 现行：在 13 自己的 canvas 上、所有精灵画完之后做 **两次整画布合成**（multiply 压色 + screen 提亮）。
 *     动态水面的教训是「每个 patch 每帧 3 次整画布」= 几十次；这里固定 2 次，与 patch 数无关。
 *     DEV 下单独计时进 perf.tint，落盘可查。
 *   - 开关：window.__s13Tint = false 关闭（只影响画面）。
 *
 * 时段来源：TimeSystem 没有时辰，故按环境种子确定性抽取（同一场仗重放结果相同），
 * 战斗 AI / 伤害 / 出兵一律不读这里的随机。
 */

import { hashString } from './Random';
import type { Biome } from '../Scene13Biome';
import type { WeatherKind } from '../../world/environment/weatherCatalog';

export type DayPhase = 'dawn' | 'morning' | 'noon' | 'afternoon' | 'dusk' | 'night';

type RGB = [number, number, number];

export interface ScreenGlow {
    /** 提亮色 */
    rgb: RGB;
    /** 顶部 alpha（渐变起点） */
    top: number;
    /** 渐变终点所在高度比例（0~1）；0 = 纯色平铺（用 top 作 alpha） */
    fadeTo: number;
}

export interface TimeOfDayGrade {
    phase: DayPhase;
    /** multiply 层颜色（白 = 不改变） */
    multiply: RGB;
    /** screen 层提亮 */
    screen: ScreenGlow;
    /** 战斗内缓慢漂移：multiply 目标色（例如黄昏→入夜），null = 不漂移 */
    driftTo: RGB | null;
}

interface ResolveInput {
    /**
     * 🔴 [2026-10-03 主人令「21 场中有夜战，添加一个夜晚滤镜」] 这一场是不是史实上的夜战。
     * 为真时返回夜晚滤镜；为假时照旧什么滤镜都没有（2026-09-17 主人已删除其余全部时段滤镜，恢复 DE 原色）。
     */
    forceNight?: boolean;
    /** 史载特殊天气（用于夜战 × 雨/雪/严寒复合叠加时微调亮度，防止过暗看不清兵） */
    weatherKind?: WeatherKind | null;
    seed: string;
    /** TimeSystem 枚举：春0 夏1 秋2 冬3 */
    calendarSeason: number;
    biome: Biome | null;
    lat: number | null;
    isSiege: boolean;
    isNaval: boolean;
}

const BASE_MULTIPLY: Record<DayPhase, RGB> = {
    dawn:      [236, 214, 206],
    morning:   [255, 250, 236],
    noon:      [255, 255, 250],
    afternoon: [255, 241, 216],
    dusk:      [226, 188, 168],
    night:     [138, 156, 204],   // ⚠️ 已停用：2026-09-11 主人「夜晚的滤镜删除」→ resolveTimeOfDay 对 night 直接返回恒等
};

const BASE_SCREEN: Record<DayPhase, ScreenGlow> = {
    dawn:      { rgb: [255, 160, 110], top: 0.20, fadeTo: 0.75 },
    morning:   { rgb: [255, 245, 215], top: 0.08, fadeTo: 0.60 },
    noon:      { rgb: [255, 255, 235], top: 0.05, fadeTo: 0 },
    afternoon: { rgb: [255, 225, 170], top: 0.10, fadeTo: 0.65 },
    dusk:      { rgb: [255, 120, 55],  top: 0.24, fadeTo: 0.70 },
    night:     { rgb: [0, 0, 0],       top: 0,    fadeTo: 0 },   // 🔴 [2026-11-20] 彻底去除 screen 浮白膜，保证夜间暗部深沉纯正
};

/** 各时段抽取权重（战斗多在白天；夜战存在但少） */
function phaseWeights(input: ResolveInput): Record<DayPhase, number> {
    // [2026-09-03 主人定] 夜战要少：一场仗里色调基本不变（只有黄昏/黎明慢漂），夜里整场都暗没意思
    const w: Record<DayPhase, number> = { dawn: 0.14, morning: 0.28, noon: 0.24, afternoon: 0.16, dusk: 0.14, night: 0.04 };
    // 水战夜里基本不打
    if (input.isNaval) { w.night = 0.01; w.morning += 0.05; w.noon += 0.02; }
    // 高纬度太阳低：晨昏更长、正午更少
    if (input.lat != null && Math.abs(input.lat) > 50) { w.dawn += 0.04; w.dusk += 0.05; w.noon -= 0.06; }
    // 冬季白天短：晨昏/夜略增
    if (input.calendarSeason === 3) { w.dusk += 0.03; w.night += 0.01; w.noon -= 0.04; }
    // 夏季白天长
    if (input.calendarSeason === 1) { w.noon += 0.04; w.afternoon += 0.03; w.night -= 0.03; }
    for (const k of Object.keys(w) as DayPhase[]) w[k] = Math.max(0.01, w[k]);
    return w;
}

function pickPhase(seed: string, input: ResolveInput): DayPhase {
    const w = phaseWeights(input);
    const total = Object.values(w).reduce((a, b) => a + b, 0);
    let r = (hashString(seed + '|tod') / 0xffffffff) * total;
    for (const k of Object.keys(w) as DayPhase[]) {
        r -= w[k];
        if (r <= 0) return k;
    }
    return 'morning';
}

function mix(a: RGB, b: RGB, t: number): RGB {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function round(c: RGB): RGB {
    return [Math.round(c[0]), Math.round(c[1]), Math.round(c[2])];
}

/** 季节 / 群系对 multiply 色的偏移（白天生效强、夜里减半） */
function applyClimate(base: RGB, phase: DayPhase, input: ResolveInput): RGB {
    let c = base;
    const k = phase === 'night' ? 0.5 : 1;
    switch (input.calendarSeason) {
        case 3: c = mix(c, [226, 236, 255], 0.30 * k); break;   // 冬：冷青白
        case 2: c = mix(c, [255, 226, 190], 0.20 * k); break;   // 秋：琥珀
        case 1: c = mix(c, [255, 246, 220], 0.12 * k); break;   // 夏：暖
        default: break;                                        // 春：中性
    }
    switch (input.biome) {
        case 'desert':              c = mix(c, [255, 236, 190], 0.25 * k); break;   // 烈日炙烤
        case 'savanna':             c = mix(c, [255, 240, 200], 0.15 * k); break;
        case 'tropical_rainforest': c = mix(c, [232, 255, 214], 0.18 * k); break;   // 湿热绿雾
        case 'tundra_snow':
        case 'boreal':              c = mix(c, [222, 234, 255], 0.22 * k); break;   // 高寒冷光
        case 'mediterranean':       c = mix(c, [255, 248, 226], 0.10 * k); break;
        default: break;
    }
    return c;
}

/** 测试口：window.__s13Phase = 'dusk' 强制时段（只影响画面，不进存档） */
function forcedPhase(): DayPhase | null {
    const v = (globalThis as any).__s13Phase;
    return (v && v in BASE_MULTIPLY) ? (v as DayPhase) : null;
}

/**
 * 史实上「主战斗就在夜里」的场次（只收这一类；夜里行军 / 渡河、拂晓开打的不算夜战）。
 *   · 佩利昂（公元前335年）：阿里安《远征记》I.6 —— 亚历山大趁夜率持盾卫队、弓箭手与阿格里安人渡河，
 *     突袭疏于防备的伊利里亚营地，决定性的一仗就在夜里。
 * 未收的（夜里行军或渡河、拂晓才开打）：多瑙河渡河（I.3–4）、乌克西亚隘口（III.17）、波斯门（III.18）、
 *   索格狄亚那岩（IV.19）、海达斯佩斯河（V.9–12）。要加哪一场，往下面表里加一行并写出处。
 * 键 = 攻城战守方据点 id（佩利昂是攻城战）或战斗标题关键字（野战）。
 */
const NIGHT_BATTLE_CITY_IDS: readonly string[] = ['city_peiliang'];
const NIGHT_BATTLE_TITLE_KEYS: readonly string[] = [];

export function isNightBattle(init: { defenderCityId?: string | null; title?: string | null }): boolean {
    if (init.defenderCityId && NIGHT_BATTLE_CITY_IDS.includes(init.defenderCityId)) return true;
    const t = init.title ?? '';
    return !!t && NIGHT_BATTLE_TITLE_KEYS.some((k) => t.includes(k));
}
/**
 * ⚠️ 本函数**只判「这一场在史书上是不是夜战」**，不判现在是不是史实战 —— 调用方必须自己再加一道闸：
 *    现行口径是 `forceNight: isNightBattle(init) && (init.classicBattle === true || getGameMode() === 'centenarian')`
 *    （历史模式与编年史/经典战才开；剧本模式 2026-11-12 已删，旧写法 isScriptPeriod() 恒 false、21 场夜战一场没开，2026-11-19 修）。
 *    🔴 [2026-10-05 主人令「佩利昂的战术，只有在剧本中才套用夜晚滤镜，乱斗和夜晚滤镜没有关系」]
 *      同一座城在乱斗里被攻是现打的遭遇战，不是史书上那一场夜袭 → 乱斗一律不开滤镜。
 *    别处要复用它，必须照抄那道闸，否则乱斗里的佩利昂又会变黑。
 */

export function resolveTimeOfDay(input: ResolveInput): TimeOfDayGrade {
    if (input.forceNight || forcedPhase() === 'night') {
        const w = input.weatherKind ?? null;
        // 夜战与雨/雷雨/雪/严寒叠加时微抬亮度与冷月提亮，防止压暗后看不清兵模与旗帜
        const isDarkWeather =
            w === 'SEA_STORM' || w === 'MONSOON_SQUALL' || w === 'DRIZZLE_MIST' ||
            w === 'SNOW' || w === 'BLIZZARD' || w === 'FREEZE';
        if (isDarkWeather) {
            return {
                phase: 'night',
                multiply: [156, 174, 218],
                screen: { rgb: [0, 0, 0], top: 0, fadeTo: 0 },
                driftTo: null,
            };
        }
        return { phase: 'night', multiply: BASE_MULTIPLY.night, screen: BASE_SCREEN.night, driftTo: null };
    }
    const phase = forcedPhase() ?? pickPhase(input.seed, input);
    // 🔴 [2026-09-17 主人定] 彻底删除战术模式全屏时段滤镜（黄昏/黎明/时段/季节压暗全面废除，恢复 DE 原版纯正清亮通透原色）。例外只有战场美化（2026-12-23 主人令，12-24 起全部战术模式共用，带开关，见 Scene13BattleLook）。
    return {
        phase,
        multiply: [255, 255, 255],
        screen: { rgb: [255, 255, 255], top: 0, fadeTo: 0 },
        driftTo: null,
    };
}

/**
 * 画布内调色：每帧固定两次整画布合成（multiply + screen）。
 * 进场 1.5s 淡入（避免硬切），黄昏/黎明 60s 线性漂移。
 */
export class Scene13TimeOfDayGrader {
    private grade: TimeOfDayGrade | null = null;
    private t0 = 0;
    private gradCache: { w: number; h: number; key: string; g: CanvasGradient | string } | null = null;
    private lastCssFilter = '';
    /** 精灵画布平时挂的滤镜（战场美化用，见 Scene13BattleLook）；空串 = 原样 */
    dayCssFilter = '';
    /**
     * 夜里怎么画，每帧由渲染层按美化开关定：
     *   lit  ＝ 开着美化：地面和兵都不在这里压暗，统一交给火光层（Scene13FireLight），火光照得亮四周；
     *   flat ＝ 关着美化：老办法，整张一起压暗。
     */
    nightMode: 'lit' | 'flat' = 'flat';
    private static readonly FADE_MS = 1500;
    private static readonly DRIFT_MS = 60_000;

    begin(grade: TimeOfDayGrade, now: number): void {
        this.grade = grade;
        this.t0 = now;
        this.gradCache = null;
        this.lastCssFilter = '';
        this.dayCssFilter = '';
    }

    end(): void {
        this.grade = null;
        this.gradCache = null;
        this.lastCssFilter = '';
    }

    get active(): boolean { return !!this.grade; }

    /** 这一场是不是夜里 */
    get isNight(): boolean { return this.grade?.phase === 'night'; }

    /** 入夜程度 0～1（含进场淡入）；白天恒 0 */
    nightAmount(now: number): number {
        return this.isNight ? Math.min(1, Math.max(0, (now - this.t0) / Scene13TimeOfDayGrader.FADE_MS)) : 0;
    }

    /**
     * 老办法的夜战压色（0~1 RGB，含进场淡入）；白天、或火光层接手时返回 null。
     * 供 WebGL 地面层与 2D 精灵同步乘色。
     */
    getNightMultiply01(now: number): [number, number, number] | null {
        const g = this.grade;
        if (this.nightMode !== 'flat' || !g || g.phase !== 'night' || g.multiply[0] >= 255) return null;
        const k = Math.min(1, Math.max(0, (now - this.t0) / Scene13TimeOfDayGrader.FADE_MS));
        const m = mix([255, 255, 255], g.multiply, k);
        return [m[0] / 255, m[1] / 255, m[2] / 255];
    }

    /**
     * 当前夜战月光冷色提亮（0~1 RGBA，含进场淡入与顶部强度）；非夜战或关闭 screen 返回 null。
     * 🔴 [2026-11-20 主人令「请去掉」士兵身上的膜儿] 停用 screen，地面与精灵暗部都不再被抬成青灰浮雾。
     */
    getNightScreen01(now: number): [number, number, number, number] | null {
        const g = this.grade;
        if (this.nightMode !== 'flat' || !g || g.phase !== 'night' || g.multiply[0] >= 255 || g.screen.top <= 0) return null;
        const k = Math.min(1, Math.max(0, (now - this.t0) / Scene13TimeOfDayGrader.FADE_MS));
        const s = g.screen;
        return [s.rgb[0] / 255, s.rgb[1] / 255, s.rgb[2] / 255, s.top * k];
    }

    /**
     * 计算当前帧精灵画布的 CSS filter 字符串（老办法的夜战＝压暗；其余＝dayCssFilter，平时是空串）。
     * 🔴 [2026-11-26 性能优化] 替代原先每帧把 2552×1274 画布拷进离屏 alphaMaskCv 再挂 2D ctx.filter 画回来的双拷贝路径
     *    （巴比伦夜战实测每帧烧 25~80ms）；直接挂在 2D 精灵画布 DOM 元素的 style.filter 上由 GPU 合成器零拷贝完成，
     *    原像素 alpha 1:1 保留、暗部不泛青灰膜，视觉逐像素等价且 1.5s 渐入完成后零 DOM 写入。
     */
    getCanvasCssFilter(now: number): string {
        const g = this.grade;
        if (this.nightMode !== 'flat' || !g || g.phase !== 'night' || g.multiply[0] >= 255) return g ? this.dayCssFilter : '';
        const k = Math.min(1, Math.max(0, (now - this.t0) / Scene13TimeOfDayGrader.FADE_MS));
        const m = mix([255, 255, 255], g.multiply, k);
        const bri = (m[0] * 0.299 + m[1] * 0.587 + m[2] * 0.114) / 255;
        const sat = 1.0 - 0.15 * k;
        return `brightness(${bri.toFixed(3)}) saturate(${sat.toFixed(3)})`;
    }

    noteAppliedCssFilter(filterStr: string): void {
        this.lastCssFilter = filterStr;
    }

    syncCanvasFilter(cv: HTMLCanvasElement, enabled: boolean, now: number): void {
        const next = enabled ? this.getCanvasCssFilter(now) : '';
        if (next === this.lastCssFilter) return;
        this.lastCssFilter = next;
        cv.style.filter = next;
    }

    private screenFill(ctx: CanvasRenderingContext2D, s: ScreenGlow, w: number, h: number): CanvasGradient | string {
        const key = `${s.rgb.join(',')}|${s.top}|${s.fadeTo}`;
        const c = this.gradCache;
        if (c && c.w === w && c.h === h && c.key === key) return c.g;
        const [r, gg, b] = s.rgb;
        let fill: CanvasGradient | string;
        if (s.fadeTo <= 0) {
            fill = `rgba(${r},${gg},${b},${s.top})`;
        } else {
            const grad = ctx.createLinearGradient(0, 0, 0, h * s.fadeTo);
            grad.addColorStop(0, `rgba(${r},${gg},${b},${s.top})`);
            grad.addColorStop(0.55, `rgba(${r},${gg},${b},${s.top * 0.3})`);
            grad.addColorStop(1, `rgba(${r},${gg},${b},0)`);
            fill = grad;
        }
        this.gradCache = { w, h, key, g: fill };
        return fill;
    }
}
