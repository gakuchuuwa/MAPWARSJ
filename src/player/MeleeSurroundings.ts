/**
 * 乱斗解说的眼睛（2026-12-28 主人「战略地图上多介绍实时行军，周边环境」）：这一刻走在什么样的地方。
 * 地势、林木、鸟兽、庄稼、生计、河海、天色全照战略地图同一套环境数据取；没有数据就是 null，解说便不提。
 */
import { peekWeatherAt } from '../map/WeatherLayer';
import type { nearestStrategicRiver } from '../map/StrategicRiverProximity';
import type { City } from '../types/core';
import { shortestLongitudeDelta } from '../utils/GeoLongitude';
import { wildPoolAt } from '../world/environment/animalCatalog';
import { envZoneAt, type EnvZone } from '../world/environment/envZones';
import { cropSystemAt, farmlandDensityAt } from '../world/environment/farmland';
import { FOREST_COVER_THRESHOLD, forestCoverAt, forestPotentialAt, treeLineAt } from '../world/environment/forestModel';
import { buildLivelihoodGeo, livelihoodCandidates, NOMADIC_HERDER_CULTURES } from '../world/environment/livelihoodCatalog';
import { ZONE_PLANTS } from '../world/environment/plantCatalog';
import type { WeatherKind } from '../world/environment/weatherCatalog';
import { LandSeaSystem } from '../world/land-sea/LandSeaSystem';
import { LandTerrainSystem } from '../world/land-sea/LandTerrainSystem';
import { livesHere, type CropKey, type Trade, type Tree } from './MeleeScenery';

export type Heading = '东' | '东南' | '南' | '西南' | '西' | '西北' | '北' | '东北';

/** 赶路时脚下与四周的实况 */
export interface RoadSurvey {
    heading: Heading | null;
    land: 'plain' | 'mountain' | null;
    /** 海拔，米 */
    elev: number | null;
    /** 成片的林子、疏疏落落、开阔地 */
    wood: 'deep' | 'thin' | 'open' | null;
    trees: Tree[];
    /** 当地真有的鸟兽（ANIMAL_CATALOG 的键，常见的重复多次） */
    beasts: string[];
    /** 四周种着什么；不是庄稼地就是 null */
    crop: CropKey | null;
    /** 左近那座据点除种田之外的营生 */
    trade: { kind: Trade; city: string } | null;
    /** 陆上＝海在左近；船上＝岸在左近 */
    coast: boolean;
    /** 正沿着走的大河 */
    river: string | null;
    /** 刚渡过去的大河 */
    crossed: string | null;
    sky: WeatherKind | null;
}

const HEADINGS: readonly Heading[] = ['东', '东北', '北', '西北', '西', '西南', '南', '东南'];
/** 从甲地望乙地是哪一方 */
export function headingOf(from: { lat: number; lng: number }, to: { lat: number; lng: number }): Heading {
    const east = shortestLongitudeDelta(from.lng, to.lng) * Math.cos(from.lat * Math.PI / 180), north = to.lat - from.lat;
    return HEADINGS[(Math.round(Math.atan2(north, east) / (Math.PI / 4)) + 8) % 8];
}

const ZONE_TREES: Partial<Record<EnvZone, Partial<Record<string, Tree>>>> = {
    EAS: { GREEN_OAK: '青冈树' }, SWM: { GREEN_OAK: '青冈树' }, HDS: { PALM: '椰枣树' }, AND: { GREEN_OAK: undefined },
};
const TREES: Readonly<Record<string, Tree>> = {
    ASIAN_PINE: '松树', PINE: '松树', ITALIAN_PINE: '松树', SPRUCE: '云杉', CYPRESS: '柏树', BIRCH_GREEN: '白桦', WILLOW: '柳树', ASIAN_MAPLE_GREEN: '枫树',
    BAMBOO: '竹子', LUSH_BAMBOO: '竹子', OAK: '橡树', GREEN_OAK: '橡树', OLIVE: '橄榄树', WAX_PALM: '棕榈', PALM: '棕榈', ACACIA: '金合欢', BAOBAB: '猴面包树',
    MONKEY_PUZZLE: '南洋杉', RAINFOREST: '密林', JUNGLE: '密林',
};
function treesOf(zone: EnvZone): Tree[] {
    const own = ZONE_TREES[zone];
    return [...new Set(ZONE_PLANTS[zone].main.flatMap(([asset]) => own && asset in own ? own[asset] ?? [] : TREES[asset] ?? []))];
}

const KM = 111.3;
const FARM_MIN = 0.3;
const TRADES: ReadonlySet<string> = new Set<Trade>(['nomadic_steppe', 'nomadic_oasis', 'highland_pastoral', 'forest_hunting', 'forest_logging', 'maritime_fishing', 'mining_foraging']);
type River = NonNullable<ReturnType<typeof nearestStrategicRiver>>;

export class RoadScout {
    private at: { lat: number; lng: number } | null = null;
    /** 上回定方向时站的地方 */
    private anchor: { lat: number; lng: number } | null = null;
    private heading: Heading | null = null;
    private river: River | null = null;
    private crossed: { name: string; ticks: number } | null = null;

    /** river：左近最近的一条有名字的河；town：左近最近的据点 */
    survey(at: { lat: number; lng: number }, sea: boolean, winter: boolean, year: number, river: River | null, town: City | null): RoadSurvey {
        const lng = shortestLongitudeDelta(0, at.lng), k = Math.cos(at.lat * Math.PI / 180);
        const gap = (a: { lat: number; lng: number } | null): number => a ? Math.hypot(at.lat - a.lat, shortestLongitudeDelta(a.lng, at.lng) * k) * KM : Infinity;
        const moved = gap(this.at);
        if (moved > 60) { this.anchor = null; this.heading = null; this.river = null; this.crossed = null; }   // 换了一支军团跟
        if (!this.anchor) this.anchor = { ...at };
        else if (gap(this.anchor) >= 6) { this.heading = headingOf(this.anchor, at); this.anchor = { ...at }; }
        // 上一眼河在左手，这一眼到了右手，两段距离又都在这一步之内：过河了
        const was = this.river;
        if (river?.name && was?.name === river.name && !sea && was.sideE * river.sideE + was.sideN * river.sideN < -0.3 && was.distKm + river.distKm <= moved + 0.5) {
            this.crossed = { name: river.name, ticks: 5 };
        } else if (this.crossed && --this.crossed.ticks <= 0) this.crossed = null;
        this.at = { ...at };
        this.river = river;

        const zone = envZoneAt(at.lat, lng), kind = sea ? null : LandTerrainSystem.classifyAt({ lat: at.lat, lng });
        const land = kind === 'sea' ? null : kind, elev = sea ? null : LandSeaSystem.getElevationSync(at.lat, lng);
        const cover = sea ? null : elev !== null && elev > treeLineAt(at.lat, lng) ? 0 : forestCoverAt(at.lat, lng, year, elev);
        const wood = cover === null ? null : cover >= FOREST_COVER_THRESHOLD ? 'deep' : cover >= 0.12 ? 'thin' : 'open';
        const coast = [0, 1, 2, 3, 4, 5, 6, 7].some(i => LandSeaSystem.isSeaAtMajority(at.lat + Math.sin(i * Math.PI / 4) * 0.2, lng + Math.cos(i * Math.PI / 4) * 0.2 / k) !== sea);
        const byRiver = !!river && river.distKm < 10;

        let crop: CropKey | null = null;
        if (!sea && land !== 'mountain' && wood !== 'deep') {
            const { density, oasis } = farmlandDensityAt(at.lat, lng, year);
            const system = cropSystemAt(at.lat, lng);
            const watered = zone !== 'HDS' && zone !== 'CAD' || oasis > 0 || byRiver || system === 'nile' && at.lat > 30.1;   // 荒漠里只有水边、尼罗河三角洲有田
            if (density >= FARM_MIN && watered) crop = zone === 'AND' ? 'andes' : system;
        }
        let trees = wood === 'deep' || wood === 'thin' ? treesOf(zone) : [];
        // 雨林与草原同在一区的：密处是雨林，疏处才是金合欢、猴面包树
        if (trees.includes('密林')) trees = trees.filter(t => wood === 'deep' ? t !== '金合欢' && t !== '猴面包树' : t !== '密林');
        if (crop === 'med' && !trees.includes('橄榄树')) trees.push('橄榄树');
        if (zone === 'HDS' && crop && !trees.includes('椰枣树')) trees.push('椰枣树');

        const pool = wildPoolAt(at.lat, lng, winter);
        const beasts = [...sea ? [] : pool.land, ...pool.birds].filter(sp => livesHere(sp, { land, wood, river: byRiver, coast, farmed: !!crop }));

        const turn = this.heading && HEADINGS.indexOf(this.heading) * Math.PI / 4;
        const along = !sea && byRiver && turn !== null && Math.abs(river.dirE * Math.cos(turn) + river.dirN * Math.sin(turn)) > 0.75;
        const sky = peekWeatherAt(at.lat, lng, sea, elev);
        return {
            heading: this.heading, land, elev, wood, trees, beasts, crop, coast, trade: sea ? null : this.trade(town, coast),
            river: along ? river.name ?? null : null, crossed: this.crossed?.name ?? null, sky: sky && sky.strength >= 0.3 ? sky.kind : null,
        };
    }

    /** 据点一带种田之外最要紧的营生，同民生层一套口径 */
    private trade(town: City | null, coast: boolean): RoadSurvey['trade'] {
        if (!town) return null;
        const { latitude: lat, longitude: lng } = town, style = town.buildingStyle ?? 'CENTRAL';
        const geo = buildLivelihoodGeo(lat, lng, LandTerrainSystem.isMountainAt({ lat, lng }), (forestPotentialAt(lat, lng) ?? 0) >= FOREST_COVER_THRESHOLD);
        const all = livelihoodCandidates(style, geo, lat, lng), sum = all.reduce((n, c) => n + c.w, 0);
        const best = all.filter(c => TRADES.has(c.cat) && (c.cat !== 'maritime_fishing' || coast)).sort((a, b) => b.w - a.w)[0];
        if (!best || best.w < sum * 0.2) return null;
        const kind = best.cat === 'nomadic_steppe' && !NOMADIC_HERDER_CULTURES.has(style) ? 'ranch' : best.cat as Trade;
        return { kind, city: town.name };
    }
}
