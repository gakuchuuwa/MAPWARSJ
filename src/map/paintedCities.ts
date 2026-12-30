/**
 * 战略地图上「自己画的据点」：略微倾斜的俯视（北朝上），跟写实山林地貌同一个方向的光。
 *   - 图由 `tools/topdown-cities` 离线画好（69 个文化各有自己的城形、城墙、街道、屋顶、地标），
 *     放在 `public/SUCAI_CITY/`，每座分两层：地面层铺在河水下面，建筑层压在河水上面——
 *     城底下透出河水是主人定的效果，保留。
 *   - 清单 `paintedCitiesManifest.generated.ts` 由 `tools/topdown-cities/plan-jobs.mts` 生成，不要手改。
 *   - 光的方向画死在图里，所以这些图**不能左右镜像**；大城按据点编号和当年选图，其他同文化据点靠不同的变体区分。
 *   - 险要分两支（`City.branch`）：堡垒要塞是独立的堡，占山头或平地、整圈城防、主楼最高，每座的地势与形制见 `tools/topdown-cities/fort-look.mts`（`PAINTED_FORTS`）。
 *   - 险要关隘谷口两头都有关墙，朝向分 8 档，名关按史书和真实地形点名、其余顺着穿过它的陆路；一面临水的那侧不画石山（`PAINTED_PASS_LOOK`，出图时算好）。
 *   - 只管战略地图。战术战场守方城池仍用 DE 的建筑栈（`TerritorySystem.buildCityStackInnerHtml`）。
 */
import { CITIES_V2 } from '../data/cities_v2';
import { PAINTED_BIG_CITIES, PAINTED_CITY_DIM, PAINTED_CITY_ERA, PAINTED_CITY_SHEETS, PAINTED_FORTS, PAINTED_PASS_LOOK } from '../data/paintedCitiesManifest.generated';
import { getWonderGateYear } from '../data/wonderFoundedYears';
import type { CityType } from '../types/core';

export const PAINTED_CITY_DIR = '/SUCAI_CITY';
const STORAGE_KEY = 'mapwar.paintedCities.enabled';
/** 堡垒要塞：和关隘同属险要，画法不同 */
const FORT_IDS: ReadonlySet<string> = new Set(CITIES_V2.filter(c => c.type === 'pass' && c.branch === '堡垒要塞').map(c => c.id));
const LETTER: Record<CityType, string> = { big_city: 'b', medium_city: 'm', small_city: 's', stockade: 'c', pass: 'p' };
/** 缺某一档城级的图时，按样子最接近的次序往下找 */
const FALLBACK: Record<CityType, CityType[]> = {
    big_city: ['medium_city', 'small_city', 'stockade'],
    medium_city: ['medium_city', 'small_city', 'stockade'],
    small_city: ['small_city', 'medium_city', 'stockade'],
    stockade: ['stockade', 'small_city', 'medium_city'],
    pass: ['pass'], // 没有关隘图的文化用本文化的通用要塞，见 pickSheet
};

let enabled = (() => {
    try { return localStorage.getItem(STORAGE_KEY) !== 'false'; }
    catch { return true; }
})();
export const isPaintedCitiesEnabled = (): boolean => enabled;
export function setPaintedCitiesEnabled(on: boolean): void {
    enabled = on;
    try { localStorage.setItem(STORAGE_KEY, String(on)); }
    catch { /* 存储不可用时仍正常切换当前画面。 */ }
}

export interface PaintedCitySource { id: string; type: CityType; lat: number; lng: number; buildingStyle?: string }
export interface PaintedCityLook {
    /** 样貌签名：换了就要重画这座城 */
    key: string;
    groundHtml: string;
    buildingHtml: string;
    /** 旗杆底落在城心以北多少像素（北墙里侧） */
    flagBaseUp: number;
    /** 南墙外沿在城心以南多少像素（城名写在它下面） */
    southEdge: number;
    /** 城墙直径（像素），城内奇观按它收小 */
    span: number;
}

// 地图世界坐标（zoom 9 像素）
const toPx = (lat: number, lng: number): [number, number] => {
    const s = Math.sin(lat * Math.PI / 180);
    return [(lng + 180) / 360 * 131072, (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 131072];
};

/** 同文化据点挨得近的尽量不用同一张图：按离得最近的几座已排定的邻居挑一个没用过的变体号 */
let variantById: Map<string, number> | null = null;
function variantOf(id: string): number {
    if (!variantById) {
        variantById = new Map();
        const byCulture = new Map<string, { x: number; y: number; v: number }[]>();
        for (const c of CITIES_V2) {
            const k = `${c.buildingStyle ?? ''}`, [x, y] = toPx(c.lat, c.lng);
            let list = byCulture.get(k); if (!list) byCulture.set(k, list = []);
            const near = [...list].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)).slice(0, 3).map(q => q.v);
            let v = list.length % 4; for (let i = 0; i < 4 && near.includes(v); i++) v = (v + 1) % 4;
            list.push({ x, y, v }); variantById.set(c.id, v);
        }
    }
    return variantById.get(id) ?? [...id].reduce((s, ch) => (s * 31 + ch.charCodeAt(0)) >>> 0, 7) % 4;
}

/** 按年份取图：periods 按起始年倒序，早于第一段的用最早那张；无年代的模式用 peak */
const periodKey = ({ peak, periods }: { peak: string; periods: [number, string][] }, year: number | null): string =>
    year === null || !periods.length ? peak : (periods.find(([from]) => from <= year) ?? periods[periods.length - 1])[1];

/** 只看当年实际城级。大城绑定不会随改名而改变的据点编号，降级后仍按原文化取图。 */
function pickSheet(c: PaintedCitySource, year: number | null): { type: CityType; key: string; fort?: boolean } | null {
    const city = c.type === 'big_city' && PAINTED_BIG_CITIES[c.id];
    if (city) {
        return { type: c.type, key: periodKey(city, year) };
    }
    const fort = c.type === 'pass' && PAINTED_FORTS[c.id];
    if (fort) return { type: c.type, key: periodKey(fort, year), fort: true };
    const culture = c.buildingStyle ?? '', sheets = PAINTED_CITY_SHEETS[culture]; if (!sheets) return null;
    const turn = PAINTED_CITY_ERA[culture], era = turn !== undefined && year !== null && year < turn ? 'e' : 'l';
    // 新加的要塞还没重跑出图脚本、或本文化没有关隘图的险要：用本文化的通用要塞
    if (c.type === 'pass' && (FORT_IDS.has(c.id) || !sheets[`p${era}`]?.length)) return { type: c.type, key: `${culture}_f${era}0`, fort: true };
    for (const type of FALLBACK[c.type] ?? FALLBACK.small_city) {
        const have = sheets[`${LETTER[type]}${era}`]; if (!have?.length) continue;
        const look = PAINTED_PASS_LOOK[c.id]; // 新加的险要还没重跑出图脚本时，先借本文化现成的一张
        const n = type === 'pass' ? (have.includes(look) ? look : have[0]) : have[variantOf(c.id) % have.length];
        return { type, key: `${culture}_${LETTER[type]}${era}${n}` };
    }
    return null;
}

/** 样貌签名；关掉开关或没有图时为空串 */
export function paintedCityKey(c: PaintedCitySource): string {
    if (!enabled) return '';
    return pickSheet(c, getWonderGateYear())?.key ?? '';
}

/** 一座据点的两层图；没有图时返回 null（调用方退回 DE 建筑栈） */
export function paintedCityLook(c: PaintedCitySource): PaintedCityLook | null {
    if (!enabled) return null;
    const s = pickSheet(c, getWonderGateYear()); if (!s) return null;
    const { key } = s, d = PAINTED_CITY_DIM[s.fort ? 'f' : LETTER[s.type]];
    // 0×0 的定位点就是城心；图按城心对齐，攻城、停驻时整摞绕城心放大
    const img = (layer: 'g' | 'b') => `<div class="painted-city" style="position:relative;width:0;height:0;"><img class="painted-city-img" src="${PAINTED_CITY_DIR}/${key}_${layer}.webp" alt="" draggable="false" style="position:absolute;left:${-d.w / 2}px;top:${-d.cy}px;width:${d.w}px;height:${d.h}px;max-width:none;pointer-events:none;"></div>`;
    return { key, groundHtml: img('g'), buildingHtml: img('b'), flagBaseUp: d.flag, southEdge: d.south, span: d.span };
}

/** 险要图里关墙与山脚的外沿（原图像素：北、南、东、西），按朝向号从成图量出 */
const PASS_EDGE: Record<number, [number, number, number, number]> = {
    0: [43, 39, 42, 37], 4: [25, 20, 47, 47], 8: [24, 39, 23, 23], 9: [29, 40, 25, 48], 10: [31, 41, 28, 49],
    11: [27, 42, 27, 45], 12: [29, 25, 22, 48], 13: [42, 21, 27, 49], 14: [44, 23, 27, 49], 15: [46, 22, 27, 49],
    16: [42, 16, 19, 20], 17: [44, 22, 46, 25], 21: [28, 41, 47, 26], 22: [31, 41, 49, 28],
};
/** 要塞图里城墙与山脚的外沿：208 张成图量出的平均 */
const FORT_EDGE: [number, number, number, number] = [30, 27, 36, 36];
const PASS_EDGE_DEFAULT: [number, number, number, number] = [44, 40, 48, 48];

/** 从城心沿屏幕方向 (nx 向东, ny 向南) 走到城墙外沿有多少像素（城未放大时）；没有自己画的图时返回 null */
export function paintedCityEdge(c: Pick<PaintedCitySource, 'id' | 'type' | 'buildingStyle'>, nx: number, ny: number): number | null {
    if (!enabled) return null;
    const s = pickSheet(c as PaintedCitySource, getWonderGateYear()); if (!s) return null;
    const d = PAINTED_CITY_DIM[s.fort ? 'f' : LETTER[s.type]];
    const [n, so, e, w] = s.fort ? FORT_EDGE : s.type === 'pass'
        ? PASS_EDGE[Number(s.key.match(/\d+$/)?.[0])] ?? PASS_EDGE_DEFAULT
        : [d.south * .92, d.south * .92, d.span / 2, d.span / 2];
    return 1 / Math.hypot(nx / (nx < 0 ? w : e), ny / (ny < 0 ? n : so));
}

// periods 倒序，末项是初始画面。跨过改样年份时沿用据点层已有的签名检查。
const changeYears = [...Object.values(PAINTED_CITY_ERA),
    ...[...Object.values(PAINTED_BIG_CITIES), ...Object.values(PAINTED_FORTS)].flatMap(c => c.periods.slice(0, -1).map(([year]) => year))];
export function paintedEraStage(year: number | null): number {
    return year === null ? -1 : changeYears.filter(y => y <= year).length;
}

/** 离某个坐标最近的据点用的建筑文化（战场上的攻城砦没有自己的文化，跟着当地走） */
export function nearestCityCulture(lat: number, lng: number): string | undefined {
    const [x, y] = toPx(lat, lng); let best = Infinity, style: string | undefined;
    for (const c of CITIES_V2) { if (!c.buildingStyle) continue; const [a, b] = toPx(c.lat, c.lng), d = Math.hypot(a - x, b - y); if (d < best) { best = d; style = c.buildingStyle; } }
    return style;
}
