/**
 * 农田：哪里种、种什么、四季什么样（口径见 docs/AGENTS/environment-architecture.md「战略田野」）。
 *
 *   种多少 = 史实土地利用（HYDE 3.3，随年份）× 本区耕地占比 ⊕ 据点四郊（文化的农耕权重）
 *   种什么 = 环境区 → 耕作制度；每种制度由几样轮作组成，各有春夏秋冬的样子
 *
 * 战略地面的连片田野（PaintedFields）与据点民生层的近景田块（CityLifeAmbientLayer）共用这一份，颜色与节令一致。
 */
import { CITIES_V2 } from '../../data/cities_v2';
import { cityExistsInYear } from '../../events/cityInYear';
import { koppenClassIdAt } from '../../data/KoppenGeigerGrid';
import { queryLandUseFraction } from '../../map/LandUseMask';
import { envZoneAt, type EnvZone } from './envZones';
import { LIVELIHOOD_WEIGHTS } from './livelihoodCatalog';

/** 地里长着什么：颜色＋质感。rows 田垄、water 水面、dots 成行的树、grass 草地（休耕） */
export interface CropStand { rgb: readonly [number, number, number]; look: 'rows' | 'water' | 'dots' | 'grass' }
const stand = (r: number, g: number, b: number, look: CropStand['look'] = 'rows'): CropStand => ({ rgb: [r, g, b], look });
/** 裸土、留茬、休耕地的蓝色分量要压在 90 以下：地面偏黄绿，蓝一多，土就显得发粉 */
export const CROP_STANDS = {
    sprout: stand(134, 148, 74), green: stand(112, 138, 58), lush: stand(96, 126, 50), deep: stand(86, 110, 50),
    gold: stand(188, 168, 92), amber: stand(172, 148, 80), stubble: stand(172, 164, 82),
    loam: stand(154, 149, 72), earth: stand(139, 134, 64), mud: stand(130, 126, 72),
    flood: stand(124, 146, 142, 'water'), silt: stand(150, 138, 88, 'water'),
    mustard: stand(200, 178, 66), vine: stand(116, 126, 60), vineRed: stand(152, 132, 62), vineBare: stand(149, 146, 74),
    olive: stand(134, 148, 70, 'dots'), palm: stand(132, 146, 68, 'dots'), mulberry: stand(124, 142, 62, 'dots'), orchard: stand(130, 147, 66, 'dots'),
    fallow: stand(142, 149, 73, 'grass'),
} as const satisfies Record<string, CropStand>;
export type CropStandId = keyof typeof CROP_STANDS;

/** 一样轮作：占多少，春、夏、秋、冬各是什么样 */
type Rotation = readonly [share: number, spring: CropStandId, summer: CropStandId, autumn: CropStandId, winter: CropStandId];

export interface CropSystem {
    name: string;
    rotations: readonly Rotation[];
    /** 地块长宽（zoom 9 像素，正投影下）、地界歪斜程度、同一片田的朝向散布（弧度） */
    w: number; h: number; warp: number; turn: number;
    /** 一大片同种一样（三圃制），还是一块一样 */
    byBlock?: boolean;
    /** 能种到多陡的地方（起伏，米；华北平原约 1，黄土塬约 15，山地 25 以上） */
    rough: number;
}

export type CropSystemId = 'millet' | 'paddy' | 'monsoon' | 'rabi' | 'nile' | 'irrigated' | 'oasis' | 'med' | 'threeField' | 'rye' | 'savanna' | 'maize' | 'highland';

export const CROP_SYSTEMS: Readonly<Record<CropSystemId, CropSystem>> = {
    // 冬麦：春青、夏收、秋播；粟：春播、夏青、秋熟
    millet: { name: '粟麦', w: 17, h: 11, warp: 1.6, turn: .10, rough: 15, rotations: [[38, 'green', 'gold', 'loam', 'sprout'], [42, 'loam', 'green', 'amber', 'stubble'], [11, 'sprout', 'lush', 'stubble', 'loam'], [9, 'fallow', 'fallow', 'fallow', 'fallow']] },
    // 春灌水插秧，夏青，秋黄，冬留茬或种麦
    paddy: { name: '稻', w: 13, h: 9, warp: 3.4, turn: .5, rough: 13, rotations: [[50, 'flood', 'lush', 'gold', 'stubble'], [26, 'sprout', 'lush', 'gold', 'mud'], [14, 'mud', 'green', 'amber', 'sprout'], [10, 'mulberry', 'mulberry', 'mulberry', 'mulberry']] },
    // 热带季风：春旱、夏灌水、秋青、冬收
    monsoon: { name: '季风稻', w: 13, h: 9, warp: 3.4, turn: .6, rough: 11, rotations: [[52, 'stubble', 'flood', 'lush', 'gold'], [34, 'loam', 'sprout', 'green', 'stubble'], [14, 'palm', 'palm', 'palm', 'palm']] },
    // 印度河、恒河上游：冬季作物（麦、芥）冬青春熟，夏季作物雨季青、秋熟
    rabi: { name: '印度冬麦', w: 15, h: 11, warp: 2, turn: .4, rough: 11, rotations: [[54, 'gold', 'loam', 'loam', 'green'], [34, 'loam', 'green', 'amber', 'stubble'], [12, 'stubble', 'earth', 'sprout', 'mustard']] },
    // 尼罗河：夏秋泛滥，退水后播种，冬青，春收
    nile: { name: '尼罗河泛滥农业', w: 16, h: 9, warp: 1.4, turn: .3, rough: 8, rotations: [[62, 'gold', 'silt', 'mud', 'lush'], [26, 'stubble', 'silt', 'mud', 'green'], [12, 'palm', 'palm', 'palm', 'palm']] },
    // 两河、伊朗、叙利亚：大麦小麦秋播春熟，椰枣园
    irrigated: { name: '灌溉麦作', w: 13, h: 9, warp: 1.6, turn: .4, rough: 11, rotations: [[34, 'green', 'stubble', 'loam', 'sprout'], [30, 'gold', 'stubble', 'loam', 'sprout'], [18, 'loam', 'green', 'amber', 'stubble'], [18, 'palm', 'palm', 'palm', 'palm']] },
    // 河西、西域、河中：春播夏熟，葡萄与果园
    oasis: { name: '绿洲农业', w: 13, h: 9, warp: 1.6, turn: .4, rough: 12, rotations: [[42, 'sprout', 'gold', 'loam', 'loam'], [32, 'loam', 'green', 'amber', 'stubble'], [12, 'vineBare', 'vine', 'vineRed', 'vineBare'], [14, 'orchard', 'orchard', 'orchard', 'orchard']] },
    // 地中海：冬雨麦作、二圃休耕、橄榄、葡萄
    med: { name: '地中海', w: 14, h: 11, warp: 2.4, turn: .9, rough: 17, rotations: [[36, 'green', 'stubble', 'loam', 'sprout'], [24, 'fallow', 'stubble', 'fallow', 'loam'], [24, 'olive', 'olive', 'olive', 'olive'], [16, 'vineBare', 'vine', 'vineRed', 'vineBare']] },
    // 西欧、中欧：长条田，冬麦／春麦／休耕三区轮换
    threeField: { name: '三圃条田', w: 34, h: 5.5, warp: 1.8, turn: 1.6, byBlock: true, rough: 13, rotations: [[34, 'green', 'gold', 'stubble', 'sprout'], [33, 'loam', 'green', 'gold', 'earth'], [33, 'fallow', 'fallow', 'earth', 'sprout']] },
    rye: { name: '黑麦', w: 24, h: 6, warp: 2, turn: 1.6, byBlock: true, rough: 12, rotations: [[40, 'sprout', 'gold', 'loam', 'sprout'], [36, 'earth', 'green', 'stubble', 'earth'], [24, 'fallow', 'fallow', 'fallow', 'fallow']] },
    savanna: { name: '高粱小米', w: 13, h: 10, warp: 4, turn: 1.6, rough: 12, rotations: [[60, 'loam', 'green', 'amber', 'stubble'], [40, 'fallow', 'fallow', 'fallow', 'fallow']] },
    maize: { name: '玉米', w: 13, h: 10, warp: 4, turn: 1.6, rough: 14, rotations: [[68, 'loam', 'lush', 'amber', 'stubble'], [32, 'fallow', 'fallow', 'fallow', 'fallow']] },
    // 青稞／马铃薯：一年一熟
    highland: { name: '高原青稞', w: 13, h: 9, warp: 2.6, turn: .8, rough: 20, rotations: [[62, 'loam', 'green', 'gold', 'loam'], [38, 'fallow', 'fallow', 'fallow', 'fallow']] },
};

/** 环境区 → 耕作制度，以及「耕地＋牧场」里耕地占几成。ARC、AUS 不种地；
 *  HDS 的草场都在旱地，画地面时按水源筛掉，剩下的河谷绿洲几乎全是耕地 */
const ZONE_FARMING: Readonly<Record<EnvZone, readonly [CropSystemId, number]>> = {
    NCP: ['millet', .95], LOE: ['millet', .8], NEB: ['millet', .5], EAS: ['paddy', .95], SWM: ['paddy', .6], SEA: ['monsoon', .85], SAS: ['monsoon', .85],
    STP: ['rye', .12], CAD: ['oasis', .35], WAH: ['irrigated', .6], HDS: ['irrigated', .95], MED: ['med', .65], WEU: ['threeField', .65], CEU: ['threeField', .65],
    TIB: ['highland', .15], ARC: ['rye', 0], SIB: ['rye', .2], NAM: ['maize', .5], NEO: ['maize', .5], AND: ['highland', .4], AFR: ['savanna', .4], AUS: ['savanna', 0],
};

/** 柯本编号：3＝Aw，4–7＝干旱带 B，11＝Cwa */
const isDryClimate = (k: number): boolean => k >= 4 && k <= 7;

/** 尼罗河谷与三角洲 */
const inNileFarmland = (zone: EnvZone, lat: number, lng: number): boolean => zone === 'HDS' && lat > 21.5 && lat < 31.8 && lng > 29.5 && lng < 33.2;
/** 尼罗河泛滥地至少开垦到这么密：HYDE 一格把河谷与两边荒漠平均了，数字偏低，而埃及的人历来全挤在河谷里 */
const NILE_DENSITY_MIN = .5;

/** 这里是哪种耕作制度。rice：民生层已判定为水田／旱田时传入，优先照办 */
export function cropSystemAt(lat: number, lng: number, rice?: boolean): CropSystemId {
    const zone = envZoneAt(lat, lng);
    let id = ZONE_FARMING[zone][0];
    // 尼罗河谷与三角洲：节令跟着泛滥走，与两河相反
    if (inNileFarmland(zone, lat, lng)) id = 'nile';
    else if (zone === 'NCP' && lng >= 124 && lat < 39) id = 'paddy';                               // 朝鲜半岛南部，与 livelihoodGeoAllowed 同一口径
    else if (zone === 'SAS') { const k = koppenClassIdAt(lat, lng) ?? 0; if (isDryClimate(k) || (k === 11 && lng < 82)) id = 'rabi'; }
    else if (zone === 'STP' && isDryClimate(koppenClassIdAt(lat, lng) ?? 0) && lng > 60) id = 'oasis';
    if (rice === true) return id === 'paddy' || id === 'monsoon' ? id : zone === 'SEA' || zone === 'SAS' ? 'monsoon' : 'paddy';
    if (rice === false && id === 'paddy') return 'millet';
    if (rice === false && id === 'monsoon') return 'rabi';
    return id;
}

/** 按 0–1 的随机数取一样轮作在四季的样子 */
export function cropStandsFor(sys: CropSystem, roll: number): readonly [CropStandId, CropStandId, CropStandId, CropStandId] {
    let total = 0;
    for (const r of sys.rotations) total += r[0];
    let left = roll * total;
    for (const r of sys.rotations) { left -= r[0]; if (left < 0) return [r[1], r[2], r[3], r[4]]; }
    const r = sys.rotations[sys.rotations.length - 1];
    return [r[1], r[2], r[3], r[4]];
}

/** 据点四郊的田开到多远（度），与开垦圈（forestModel）同一量级 */
const FARM_RADIUS_DEG: Readonly<Record<string, number>> = { big_city: .52, medium_city: .42, small_city: .32, stockade: .2 };
let buckets: Map<number, { id: string; lat: number; lng: number; r: number; w: number }[]> | null = null;
/** 地面 200 年一档（HillshadeLayer.gameForestYear），城建在这一档后半段的也算，免得城已立起、四郊还荒着 */
const YEAR_STEP_HALF = 100;
const bucketKey = (row: number, col: number): number => (row + 100) * 1000 + col + 200;

function cityBuckets(): NonNullable<typeof buckets> {
    if (buckets) return buckets;
    buckets = new Map();
    for (const c of CITIES_V2) {
        const r = FARM_RADIUS_DEG[String(c.type)];
        if (!r || !Number.isFinite(c.lat) || !Number.isFinite(c.lng)) continue;
        const weights = LIVELIHOOD_WEIGHTS[c.buildingStyle ?? 'CENTRAL'] ?? { farming_dry: 1 };
        let all = 0;
        for (const v of Object.values(weights)) all += v ?? 0;
        // 主业是种田的文化四郊开满，游牧渔猎的文化只有零星几片
        const share = Math.min(1, ((weights.farming_dry ?? 0) + (weights.farming_rice ?? 0)) / Math.max(1, all) / .6);
        if (share <= .05) continue;
        const key = bucketKey(Math.floor(c.lat), Math.floor(c.lng)), entry = { id: c.id, lat: c.lat, lng: c.lng, r, w: .88 * share };
        const list = buckets.get(key);
        if (list) list.push(entry); else buckets.set(key, [entry]);
    }
    return buckets;
}

/**
 * density：田地有多密 0–1（只看人文与区域，不看坡度、水源、林子，那些由画地面的一方按像素判）。
 * oasis：据点近郊 0–1——荒漠里有城就有水，城边一圈照样有田。
 */
export function farmlandDensityAt(lat: number, lng: number, year: number): { density: number; oasis: number } {
    const zone = envZoneAt(lat, lng), share = ZONE_FARMING[zone][1];
    if (share <= 0) return { density: 0, oasis: 0 };
    let oasis = 0;
    let keep = 1 - Math.min(.9, (queryLandUseFraction(lat, lng, year) ?? 0) * 3 * share);
    const map = cityBuckets(), row = Math.floor(lat), col = Math.floor(lng), kx = Math.cos(lat * Math.PI / 180);
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const list = map.get(bucketKey(row + dr, col + dc));
        if (list) for (const c of list) {
            const d = Math.hypot(lat - c.lat, (lng - c.lng) * kx) / c.r;
            if (d >= 1 || !cityExistsInYear(c.id, year + YEAR_STEP_HALF)) continue;
            keep *= 1 - c.w * (d < .45 ? 1 : 1 - (d - .45) / .55);
            if (d < .55) oasis = Math.max(oasis, d < .25 ? 1 : (.55 - d) / .3);
        }
    }
    return { density: inNileFarmland(zone, lat, lng) ? Math.max(NILE_DENSITY_MIN, 1 - keep) : 1 - keep, oasis };
}
