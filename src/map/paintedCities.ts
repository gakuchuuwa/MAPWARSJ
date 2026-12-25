/**
 * 战略地图上「自己画的据点」：略微倾斜的俯视（北朝上），跟写实山林地貌同一个方向的光。
 *   - 图由 `tools/topdown-cities` 离线画好（67 个文化各有自己的城形、城墙、街道、屋顶、地标），
 *     放在 `public/SUCAI_CITY/`，每座分两层：地面层铺在河水下面，建筑层压在河水上面——
 *     城底下透出河水是主人定的效果，保留。
 *   - 清单 `paintedCitiesManifest.generated.ts` 由 `tools/topdown-cities/plan-jobs.mts` 生成，不要手改。
 *   - 光的方向画死在图里，所以这些图**不能左右镜像**；同文化据点靠不同的变体区分。
 *   - 险要（关隘）谷口两头都有关墙，朝向对准穿过它的战略陆路（分 4 档）。
 *   - 只管战略地图。战术战场守方城池仍用 DE 的建筑栈（`TerritorySystem.buildCityStackInnerHtml`）。
 */
import { CITIES_V2 } from '../data/cities_v2';
import { VECTOR_ROAD_DATA } from '../data/VectorRoadData';
import { PAINTED_CITY_DIM, PAINTED_CITY_ERA, PAINTED_CITY_SHEETS } from '../data/paintedCitiesManifest.generated';
import { getWonderGateYear } from '../data/wonderFoundedYears';
import type { CityType } from '../types/core';

export const PAINTED_CITY_DIR = '/SUCAI_CITY';
const STORAGE_KEY = 'mapwar.paintedCities.enabled';
const LETTER: Record<CityType, string> = { big_city: 'b', medium_city: 'm', small_city: 's', stockade: 'c', pass: 'p' };
/** 缺某一档城级的图时，按样子最接近的次序往下找 */
const FALLBACK: Record<CityType, CityType[]> = {
    big_city: ['big_city', 'medium_city', 'small_city', 'stockade'],
    medium_city: ['medium_city', 'big_city', 'small_city', 'stockade'],
    small_city: ['small_city', 'medium_city', 'stockade', 'big_city'],
    stockade: ['stockade', 'small_city', 'medium_city', 'big_city'],
    pass: ['pass', 'stockade', 'small_city', 'medium_city'],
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

const AXIS_REACH = 60;
const axisCache = new Map<string, number>();
/**
 * 险要的谷道走向，0＝东西、1＝西北—东南、2＝南北、3＝东北—西南。
 * 取附近陆路离开关口的方向（两条以上挑最接近一条直线的两条），没有路就南北向。只读道路数据。
 */
export function paintedPassAxis(id: string, lat: number, lng: number): number {
    const hit = axisCache.get(id); if (hit !== undefined) return hit;
    const [cx, cy] = toPx(lat, lng), angles: number[] = [], dLng = AXIS_REACH / 131072 * 360 * 1.2;
    for (const f of VECTOR_ROAD_DATA.features) {
        const pts = f.geometry.coordinates;
        const ends = [pts[0], pts[pts.length - 1]];
        if (!ends.some(p => Math.abs(p[0] - lng) < dLng && Math.abs(p[1] - lat) < dLng) && !pts.some(p => Math.abs(p[0] - lng) < dLng * .2 && Math.abs(p[1] - lat) < dLng * .2)) continue;
        const px = pts.map(p => { const q = toPx(p[1], p[0]); return [q[0] - cx, q[1] - cy] as [number, number]; });
        let near = 0; for (let i = 1; i < px.length; i++) if (Math.hypot(...px[i]) < Math.hypot(...px[near])) near = i;
        if (Math.hypot(...px[near]) > 22) continue;
        for (const step of [-1, 1]) { // 从最近点往两头走，走出约一座关的范围，取那时的方向
            let i = near; while (i + step >= 0 && i + step < px.length && Math.hypot(px[i][0] - px[near][0], px[i][1] - px[near][1]) < AXIS_REACH) i += step;
            const dx = px[i][0] - px[near][0], dy = px[i][1] - px[near][1]; if (Math.hypot(dx, dy) > 12) angles.push(Math.atan2(dy, dx));
        }
    }
    let axis = Math.PI / 2;
    if (angles.length === 1) axis = angles[0];
    else if (angles.length > 1) {
        let best = Infinity;
        for (let i = 0; i < angles.length; i++) for (let j = i + 1; j < angles.length; j++) {
            let d = Math.abs(angles[i] - angles[j]) % (2 * Math.PI); if (d > Math.PI) d = 2 * Math.PI - d;
            if (Math.PI - d >= best) continue; best = Math.PI - d;
            axis = Math.atan2(Math.sin(angles[i]) - Math.sin(angles[j]), Math.cos(angles[i]) - Math.cos(angles[j]));
        }
    }
    const q = ((Math.round(axis / (Math.PI / 4)) % 4) + 4) % 4;
    axisCache.set(id, q); return q;
}

/** 选图：返回 [文化, 城级, 时代字母, 变体或朝向]；没有这个文化的图时返回 null */
function pickSheet(c: PaintedCitySource, year: number | null): { culture: string; type: CityType; era: 'e' | 'l'; n: number } | null {
    const culture = c.buildingStyle ?? '', sheets = PAINTED_CITY_SHEETS[culture]; if (!sheets) return null;
    const turn = PAINTED_CITY_ERA[culture], era = turn !== undefined && year !== null && year < turn ? 'e' : 'l';
    for (const type of FALLBACK[c.type] ?? FALLBACK.small_city) {
        const have = sheets[`${LETTER[type]}${era}`]; if (!have?.length) continue;
        if (type !== 'pass') return { culture, type, era, n: have[variantOf(c.id) % have.length] };
        const ax = paintedPassAxis(c.id, c.lat, c.lng); // 没画那一档朝向（主人后来改了路）就用最近的一档
        return { culture, type, era, n: [...have].sort((a, b) => Math.min((a - ax + 4) % 4, (ax - a + 4) % 4) - Math.min((b - ax + 4) % 4, (ax - b + 4) % 4))[0] };
    }
    return null;
}

/** 样貌签名；关掉开关或没有图时为空串 */
export function paintedCityKey(c: PaintedCitySource): string {
    if (!enabled) return '';
    const s = pickSheet(c, getWonderGateYear());
    return s ? `${s.culture}_${LETTER[s.type]}${s.era}${s.n}` : '';
}

/** 一座据点的两层图；没有图时返回 null（调用方退回 DE 建筑栈） */
export function paintedCityLook(c: PaintedCitySource): PaintedCityLook | null {
    if (!enabled) return null;
    const s = pickSheet(c, getWonderGateYear()); if (!s) return null;
    const key = `${s.culture}_${LETTER[s.type]}${s.era}${s.n}`, d = PAINTED_CITY_DIM[LETTER[s.type]];
    // 0×0 的定位点就是城心；图按城心对齐，攻城、停驻时整摞绕城心放大
    const img = (layer: 'g' | 'b') => `<div class="painted-city" style="position:relative;width:0;height:0;"><img class="painted-city-img" src="${PAINTED_CITY_DIR}/${key}_${layer}.webp" alt="" draggable="false" style="position:absolute;left:${-d.w / 2}px;top:${-d.cy}px;width:${d.w}px;height:${d.h}px;max-width:none;pointer-events:none;"></div>`;
    return { key, groundHtml: img('g'), buildingHtml: img('b'), flagBaseUp: d.flag, southEdge: d.south, span: d.span };
}

/** 这一年已经换成后期样貌的文化个数；跨年时变了，据点层就要重画一遍 */
export function paintedEraStage(year: number | null): number {
    return year === null ? -1 : Object.values(PAINTED_CITY_ERA).filter(y => y <= year).length;
}

/** 离某个坐标最近的据点用的建筑文化（战场上的攻城砦没有自己的文化，跟着当地走） */
export function nearestCityCulture(lat: number, lng: number): string | undefined {
    const [x, y] = toPx(lat, lng); let best = Infinity, style: string | undefined;
    for (const c of CITIES_V2) { if (!c.buildingStyle) continue; const [a, b] = toPx(c.lat, c.lng), d = Math.hypot(a - x, b - y); if (d < best) { best = d; style = c.buildingStyle; } }
    return style;
}
