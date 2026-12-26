/**
 * 客场色：晋级赛两家势力色撞了，攻方这一场换一种和守方分得开的颜色；旗上的字和图案不变。
 * 🔴 [2026-12-26 主人「改，撞色时攻方换客场色」] 守方是主场（地图、天气也取守方），保留本色。
 *
 * 换了色的势力用「势力编号＋颜色」当新编号（paintId）去取染好的兵和旗，各处按编号存的缓存自然分开，原来那套不动、下一场照用。
 */

type Lab = [number, number, number];

/**
 * 客场色只备朱红、靛蓝两种：古代旗帜、衣甲最常见的染料，草地、沙土、雪地上都看得清，彼此也差得最远，守方是什么颜色都有一种分得开。
 * 明黄在沙土上、白在雪地上、绿在草地上会糊，黑的看不出衣甲，紫是贵重染料，都不用。
 */
const AWAY_COLORS: readonly string[] = ['#D0281E', '#1F4FB0'];

/** 色差小于这么多，算撞色 */
const CLASH_DIST = 35;
/** 同一色系（色相差多少度以内）、明暗又差不多的，也算撞色：正红对暗红色差有 43，混战里照样分不清 */
const CLASH_HUE = 30, CLASH_LIGHT = 30, GREY_CHROMA = 20;

const MARK = '__away_';

function lab(hex: string): Lab | null {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})/i.exec(hex);
    if (!m) return null;
    const [r, g, b] = [m[1], m[2], m[3]].map((h) => { const c = parseInt(h, 16) / 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; });
    const f = (t: number) => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
    const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const dist = (p: Lab, q: Lab): number => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

/** 两种旗色混在一起分不分得清 */
export function colorsClash(a: string, b: string): boolean {
    const p = lab(a), q = lab(b);
    if (!p || !q) return false;
    if (dist(p, q) < CLASH_DIST) return true;
    if (Math.min(Math.hypot(p[1], p[2]), Math.hypot(q[1], q[2])) < GREY_CHROMA || Math.abs(p[0] - q[0]) >= CLASH_LIGHT) return false;
    const turn = Math.abs(Math.atan2(p[2], p[1]) - Math.atan2(q[2], q[1])) * 180 / Math.PI;
    return Math.min(turn, 360 - turn) < CLASH_HUE;
}

/** 攻方这一场该换的客场色；不撞就不换，返回 null */
export function awayColorFor(attacker: string, defender: string): string | null {
    const home = lab(defender);
    if (!home || !colorsClash(attacker, defender)) return null;
    const gap = (hex: string) => dist(lab(hex)!, home);
    return AWAY_COLORS.filter((c) => !colorsClash(c, defender)).reduce((a, b) => (gap(b) > gap(a) ? b : a));
}

/** 换了客场色的势力，取兵和旗用的编号 */
export function paintId(factionId: string, hex: string): string {
    return `${factionId}${MARK}${hex.slice(1)}`;
}
/** 去掉客场色，还原成势力编号 */
export function baseFactionId(id: string): string {
    const i = id.indexOf(MARK);
    return i < 0 ? id : id.slice(0, i);
}
/** 编号里带的客场色；没换色返回 null */
export function paintColorOf(id: string): string | null {
    const i = id.indexOf(MARK);
    return i < 0 ? null : `#${id.slice(i + MARK.length)}`;
}
