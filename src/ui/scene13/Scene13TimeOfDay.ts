/**
 * 战术战场的昼夜：只有白天和史实夜战两种。
 *
 * 白天一律不调色（2026-09-17 主人删除全部时段滤镜）；夜战只给史书上就在夜里打的那一仗，由调用方传 forceNight。
 * 🔴 [2026-12-25 主人令「清除晋级赛的夜战」] 原先按环境种子随机抽时段（黎明／上午／……／黑夜），
 *    滤镜删了、抽签没删，约每 25 场抽中一场「黑夜」，战场美化的火光层就把它当夜战压黑。随机抽时段已整段删除，不要再加回来。
 */

import type { WeatherKind } from '../../world/environment/weatherCatalog';

export type DayPhase = 'day' | 'night';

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
}

/** 夜战压色。不加 screen 提亮：2026-11-20 主人令去掉士兵身上的膜 */
const NIGHT_MULTIPLY: RGB = [138, 156, 204];
const NO_SCREEN: ScreenGlow = { rgb: [0, 0, 0], top: 0, fadeTo: 0 };

function mix(a: RGB, b: RGB, t: number): RGB {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** 测试口：window.__s13Phase = 'night' 强制夜战（只影响画面，不进存档） */
function forcedNight(): boolean {
    return (globalThis as any).__s13Phase === 'night';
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
    if (input.forceNight || forcedNight()) {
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
        return { phase: 'night', multiply: NIGHT_MULTIPLY, screen: NO_SCREEN, driftTo: null };
    }
    // 🔴 [2026-09-17 主人定] 彻底删除战术模式全屏时段滤镜（黄昏/黎明/时段/季节压暗全面废除，恢复 DE 原版纯正清亮通透原色）。例外只有战场美化（2026-12-23 主人令，12-24 起全部战术模式共用，带开关，见 Scene13BattleLook）。
    return {
        phase: 'day',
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
