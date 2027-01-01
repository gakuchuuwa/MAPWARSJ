/**
 * 战术战斗反差色：两家势力色撞了，乱入者一方保留本色，对手这一场换一种分得开的颜色；旗上的字和图案不变。
 * 🔴 [2026-12-28 主人「应该把主色调改为乱入者，对手的势力色用反差色，不看攻方和守方，看乱入者」]
 *    无乱入者时默认攻方保留本色、守方换反差色。
 *
 * 换了色的势力用「势力编号＋颜色」当新编号（paintId）去取染好的兵和旗，各处按编号存的缓存自然分开，原来那套不动、下一场照用。
 */

type Lab = [number, number, number];

/**
 * 反差色备四种，色相约隔 90°：朱红、金黄、靛蓝、青碧，都是古代旗帜、衣甲常见的染料，草地、沙土、雪地上也看得清。
 * 挑色按互补色（色相差 180°，两色放一起最顺眼，如黄配蓝、红配青）：取离「保留本色的互补色」最近、又不撞色的一种。
 * 保留本色是灰、白、黑这类没有色相的，没有互补色可言，取四种里差得最远的。
 * 明黄在沙土上、白在雪地上、浅绿在草地上会糊，黑的看不出衣甲，所以黄取偏深的金黄，青取偏深的青碧。
 */
const CONTRAST_COLORS: readonly string[] = ['#D0281E', '#D99A1E', '#1F4FB0', '#1A8C8C'];

/** 色差小于这么多，算撞色 */
const CLASH_DIST = 15;
/** 同一色系（色相差多少度以内）、明暗又差不多的，也算撞色：正红对暗红色差有 43，混战里照样分不清。
 *  🔴 [2027-01-01 主人「这不算撞色吗？」] 色相界从 10° 放到 20°：南宋 #DC4851 对东汉 #E0452C
 *     明度几乎一样、色相差 13.8°，原阈值漏判成不撞色，两军都还是红旗。 */
const CLASH_HUE = 20, CLASH_LIGHT = 10, GREY_CHROMA = 20;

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

/** 对手这一场该换的反差色；不撞就不换，返回 null。keptColor 是保留本色的一方（乱入者），awayColor 是对手 */
export function contrastColorFor(keptColor: string, awayColor: string): string | null {
    const kept = lab(keptColor);
    if (!kept || !colorsClash(keptColor, awayColor)) return null;
    const usable = CONTRAST_COLORS.filter((c) => !colorsClash(c, keptColor));
    if (Math.hypot(kept[1], kept[2]) < GREY_CHROMA) {
        const gap = (hex: string) => dist(lab(hex)!, kept);
        return usable.reduce((a, b) => (gap(b) > gap(a) ? b : a));
    }
    const hue = (hex: string) => { const q = lab(hex)!; return Math.atan2(q[2], q[1]) * 180 / Math.PI; };
    const offComplement = (hex: string) => { const turn = Math.abs(hue(hex) - hue(keptColor) - 180) % 360; return Math.min(turn, 360 - turn); };
    return usable.reduce((a, b) => (offComplement(b) < offComplement(a) ? b : a));
}

/** 换了反差色的势力，取兵和旗用的编号 */
export function paintId(factionId: string, hex: string): string {
    return `${factionId}${MARK}${hex.slice(1)}`;
}
/** 去掉反差色，还原成势力编号 */
export function baseFactionId(id: string): string {
    const i = id.indexOf(MARK);
    return i < 0 ? id : id.slice(0, i);
}
/** 编号里带的反差色；没换色返回 null */
export function paintColorOf(id: string): string | null {
    const i = id.indexOf(MARK);
    return i < 0 ? null : `#${id.slice(i + MARK.length)}`;
}
