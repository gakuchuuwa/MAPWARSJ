import type { CalendarSeason4 } from './seasonalGround';
import { resolveWeatherPoolAt, type WeatherKind } from './weatherCatalog';
import { CITIES_V2 } from '../../data/cities_v2';
import { CITY_WONDER } from '../../data/CityWonders';

/**
 * 晋级赛 / 无史实坐标对战专用：文化 → 主场地理气候锚点（真实历史核心区经纬度）。
 *
 * 复用现有 `resolveEnvironmentClimate`、`resolveWeatherPoolAt`、`plantTreeAt` 等完整自然轴管线，
 * 避免沙漠势力落入冰天雪地、北欧势力落入热带雨林等违和组合。
 */
export interface CultureClimateAnchor {
    lat: number;
    lng: number;
    /** 仅说明用途的中文地理锚点名 */
    region: string;
}

export const DEFAULT_CLIMATE_ANCHOR: CultureClimateAnchor = { lat: 34.26, lng: 108.94, region: '关中（默认温带）' };

export const CULTURE_CLIMATE_ANCHOR: Readonly<Record<string, CultureClimateAnchor>> = {
    // ── 东亚 ──
    CENTRAL:      { lat: 34.26, lng: 108.94, region: '关中长安' },
    WEI:          { lat: 34.75, lng: 113.62, region: '中原洛阳/许昌' },
    JIANGNAN:     { lat: 31.23, lng: 120.58, region: '江南苏杭' },
    HUGUANG:      { lat: 30.59, lng: 114.30, region: '江汉湖广' },
    BASHU:        { lat: 30.66, lng: 104.06, region: '巴蜀成都' },
    HEXI:         { lat: 38.93, lng: 100.45, region: '河西走廊张掖' },
    NORTHEAST:    { lat: 41.80, lng: 123.43, region: '辽沈东北' },
    MONGOL:       { lat: 47.92, lng: 106.92, region: '漠北草原' },
    XIANBEI:      { lat: 43.88, lng: 116.09, region: '锡林郭勒草原' },
    TIBET:        { lat: 29.65, lng: 91.14,  region: '吐蕃拉萨高原' },
    JAPAN:        { lat: 35.0254, lng: 135.7621, region: '京都畿内' },
    KOREA:        { lat: 37.57, lng: 126.98, region: '朝鲜半岛汉城' },

    // ── 东南亚与南亚 ──
    MALAY:        { lat: 2.19,  lng: 102.25, region: '马来马六甲' },
    BURMESE:      { lat: 21.17, lng: 94.86,  region: '缅甸蒲甘' },
    KHMER:        { lat: 13.41, lng: 103.87, region: '高棉吴哥' },
    VIETNAMESE:   { lat: 21.03, lng: 105.85, region: '交趾升龙' },
    INDIA:        { lat: 25.32, lng: 82.97,  region: '恒河中游' },
    MUGHAL:       { lat: 27.18, lng: 78.02,  region: '阿格拉' },
    BENGALIS:     { lat: 23.81, lng: 90.41,  region: '孟加拉三角洲' },
    PURU:         { lat: 31.55, lng: 74.34,  region: '旁遮普' },
    GURJARAS:     { lat: 26.91, lng: 75.79,  region: '拉贾斯坦旱地' },

    // ── 中亚与游牧 ──
    CENTRAL_ASIA: { lat: 39.65, lng: 66.96,  region: '河中撒马尔罕' },
    TURKS:        { lat: 40.99, lng: 28.98,  region: '安纳托利亚' },
    CUMAN:        { lat: 47.22, lng: 39.72,  region: '钦察草原' },
    HUNS:         { lat: 47.50, lng: 19.04,  region: '潘诺尼亚草原' },
    MAGYAR:       { lat: 47.50, lng: 19.04,  region: '匈牙利平原' },

    // ── 中东与北非（干旱/荒漠/绿洲）──
    ORIE:         { lat: 33.31, lng: 44.36,  region: '巴格达美索不达米亚' },
    EGYPT:        { lat: 29.85, lng: 31.25,  region: '孟菲斯尼罗河谷' },
    BABYLON:      { lat: 32.54, lng: 44.42,  region: '巴比伦冲积平原' },
    PERSIAN:      { lat: 29.93, lng: 52.89,  region: '波斯波利斯高原旱地' },
    SASANIAN:     { lat: 33.09, lng: 44.58,  region: '泰西封' },
    BERBER:       { lat: 31.63, lng: -8.00,  region: '北非马拉喀什旱漠' },
    ETHIOPIANS:   { lat: 14.12, lng: 38.72,  region: '埃塞俄比亚阿克苏姆' },
    AFRICA:       { lat: 13.51, lng: 2.11,   region: '萨赫勒稀树草原' },

    // ── 高加索与东欧 ──
    ARMENIANS:    { lat: 40.18, lng: 44.51,  region: '亚美尼亚高地' },
    GEORGIANS:    { lat: 41.72, lng: 44.78,  region: '格鲁吉亚高加索' },
    SLAVIC:       { lat: 50.45, lng: 30.52,  region: '基辅罗斯平原' },
    POLES:        { lat: 50.06, lng: 19.94,  region: '波兰克拉科夫' },
    LITHUANIANS:  { lat: 54.69, lng: 25.28,  region: '立陶宛林地' },
    BOHEMIANS:    { lat: 50.08, lng: 14.44,  region: '波希米亚布拉格' },
    BULGARIANS:   { lat: 42.70, lng: 23.32,  region: '保加利亚巴尔干' },
    THRACIAN:     { lat: 42.14, lng: 24.75,  region: '色雷斯山地' },
    VARANGIANS:   { lat: 58.52, lng: 31.27,  region: '诺夫哥罗德寒林' },

    // ── 地中海与古典欧洲 ──
    ROMA:         { lat: 41.90, lng: 12.50,  region: '拉丁姆罗马' },
    LATIN:        { lat: 41.90, lng: 12.50,  region: '意大利中部' },
    SICILIANS:    { lat: 38.12, lng: 13.36,  region: '西西里地中海' },
    BYZANTINE:    { lat: 41.01, lng: 28.98,  region: '君士坦丁堡' },
    GREECE:       { lat: 37.98, lng: 23.73,  region: '希腊爱琴海' },
    ATHENIANS:    { lat: 37.98, lng: 23.73,  region: '雅典阿提卡' },
    SPARTANS:     { lat: 37.07, lng: 22.43,  region: '斯巴达伯罗奔尼撒' },
    MACEDONIAN:   { lat: 40.64, lng: 22.94,  region: '马其顿佩拉' },
    SPANISH:      { lat: 40.42, lng: -3.70,  region: '伊比利亚卡斯蒂利亚' },
    PORTUGUESE:   { lat: 38.72, lng: -9.14,  region: '葡萄牙里斯本' },

    // ── 西欧与北欧 ──
    FRANKS:       { lat: 48.86, lng: 2.35,   region: '法兰西巴黎盆地' },
    BURGUNDIANS:  { lat: 47.32, lng: 5.04,   region: '勃艮第第戎' },
    WESTERN:      { lat: 49.00, lng: 6.00,   region: '西欧温带平原' },
    GERMANIC:     { lat: 50.94, lng: 6.96,   region: '莱茵河日耳曼' },
    GOTHS:        { lat: 48.21, lng: 16.37,  region: '多瑙河中游' },
    SAXONS:       { lat: 53.55, lng: 9.99,   region: '萨克森北德平原' },
    BRITONS:      { lat: 51.51, lng: -0.13,  region: '不列颠泰晤士' },
    CELTS:        { lat: 55.95, lng: -3.19,  region: '凯尔特苏格兰高地' },
    DANES:        { lat: 55.68, lng: 12.57,  region: '丹麦日德兰' },
    VIKINGS:      { lat: 59.91, lng: 10.75,  region: '斯堪的纳维亚寒带' },

    // ── 美洲 ──
    INCA:         { lat: -13.53, lng: -71.97, region: '安第斯库斯科高原' },
    MAYANS:       { lat: 20.68, lng: -88.57,  region: '尤卡坦热带雨林' },
    AMERICA:      { lat: 19.43, lng: -99.13,  region: '墨西哥谷地高原' },
    TUPI:         { lat: -14.23, lng: -51.92, region: '南美热带雨林' },
    MUISCA:       { lat: 4.71,  lng: -74.07,  region: '安第斯波哥大高地' },
    MAPUCHE:      { lat: -38.74, lng: -72.59, region: '智利南部温带林' },
};

let citiesByCulture: Map<string, { lat: number; lng: number; name: string }[]> | null = null;
function citiesOfCulture(key: string): { lat: number; lng: number; name: string }[] {
    if (!citiesByCulture) {
        citiesByCulture = new Map();
        for (const c of CITIES_V2) {
            const k = String(c.buildingStyle ?? '').toUpperCase();
            if (!k || !Number.isFinite(c.lat) || !Number.isFinite(c.lng)) continue;
            if (!citiesByCulture.has(k)) citiesByCulture.set(k, []);
            citiesByCulture.get(k)!.push({ lat: c.lat, lng: c.lng, name: c.name });
        }
    }
    return citiesByCulture.get(key) ?? [];
}

export interface TournamentClimateRoll {
    lat: number;
    lng: number;
    region: string;
    calendarSeason: CalendarSeason4;
    /** null 表示晴天；非 null 则为该气候×季节合法池内随机抽中的天气 */
    weatherKind: WeatherKind | null;
}

/**
 * 为晋级赛按主场（守方）文化锚定地理气候，并在该气候×随机季节的合法天气池内随机抽取天气。
 */
export function rollTournamentClimate(
    defenderCulture: string | null | undefined,
    rnd: () => number = Math.random,
    /** 已经抽过的一座，这次换别的（本文化只有一座据点时仍用它） */
    other?: { lat: number; lng: number },
): TournamentClimateRoll {
    const key = (defenderCulture ?? '').toUpperCase();
    // 🔴 [2026-12-22 主人「改吧，每个文化在核心区里随机取地点」] 核心区＝本文化（建筑风格）全部据点；随机取一座据点的真实坐标，
    //    地表、季节、天气都按那里的实地算。本文化一座据点都没有，才退回上表的固定锚点。
    const all = citiesOfCulture(key), rest = other ? all.filter((c) => c.lat !== other.lat || c.lng !== other.lng) : all;
    const homes = rest.length ? rest : all;
    const city = homes.length ? homes[Math.floor(rnd() * homes.length)] : null;
    const fixed = CULTURE_CLIMATE_ANCHOR[key] ?? DEFAULT_CLIMATE_ANCHOR;
    const anchor: CultureClimateAnchor = city ? { lat: city.lat, lng: city.lng, region: `${fixed.region}·${city.name}` } : fixed;
    const calendarSeason = (Math.floor(rnd() * 4) & 3) as CalendarSeason4;

    // 约 35% 概率晴天，65% 概率从该文化气候×当前季节的合法天气池按权重抽取
    let weatherKind: WeatherKind | null = null;
    if (rnd() >= 0.35) {
        const pool = resolveWeatherPoolAt({
            lat: anchor.lat,
            lng: anchor.lng,
            isSea: false,
            calendarSeason,
        });
        const total = pool.reduce((sum, c) => sum + c.weight, 0);
        if (total > 0) {
            let pick = rnd() * total;
            for (const c of pool) {
                pick -= c.weight;
                if (pick <= 0) { weatherKind = c.kind; break; }
            }
            if (!weatherKind) weatherKind = pool[pool.length - 1].kind;
        }
    }

    return {
        lat: anchor.lat,
        lng: anchor.lng,
        region: anchor.region,
        calendarSeason,
        weatherKind,
    };
}

/** 69 种文化键 → public/SUCAI_BUILDING 下实测存在的对应文明奇观目录名 */
export const CULTURE_WONDER_ASSET: Readonly<Record<string, string>> = {
    // 东亚
    CENTRAL:      'ASIA_WONDER_CHINESE',
    WEI:          'ASIA_WONDER_WEI',
    JIANGNAN:     'ASIA_WONDER_WU',
    BASHU:        'ASIA_WONDER_SHU',
    HUGUANG:      'ASIA_WONDER_CHINESE',
    HEXI:         'ASIA_WONDER_CHINESE',
    NORTHEAST:    'ASIA_WONDER_JURCHENS',
    MONGOL:       'ASIA_WONDER_MONGOLS',
    XIANBEI:      'ASIA_WONDER_KHITANS',
    TIBET:        'ASIA_WONDER_CHINESE',
    JAPAN:        'ASIA_WONDER_JAPANESE',
    KOREA:        'ASIA_WONDER_KOREANS',
    // 东南亚与南亚
    MALAY:        'SEAS_WONDER_MALAY',
    BURMESE:      'SEAS_WONDER_BURMESE',
    KHMER:        'SEAS_WONDER_KHMER',
    VIETNAMESE:   'ASIA_WONDER_VIETNAMESE',
    INDIA:        'INDI_WONDER_INDIANS',
    MUGHAL:       'INDI_WONDER_HINDUSTANIS',
    BENGALIS:     'INDI_WONDER_BENGALIS',
    PURU:         'PURU_WONDER_PURU',
    GURJARAS:     'INDI_WONDER_GURJARAS',
    // 中亚与游牧
    CENTRAL_ASIA: 'CEAS_WONDER_TATARS',
    TURKS:        'ORIE_WONDER_TURKS',
    CUMAN:        'CEAS_WONDER_CUMANS',
    HUNS:         'EAST_WONDER_HUNS',
    MAGYAR:       'SLAV_WONDER_MAGYARS',
    // 中东与非洲
    ORIE:         'ORIE_WONDER_SARACENS',
    EGYPT:        'ANCIENT_WONDER_KARNAK',
    BABYLON:      'ANCIENT_WONDER_ISHTAR',
    PERSIAN:      'PERSIAN_WONDER_ACHAEMENIDS',
    SASANIAN:     'ORIE_WONDER_PERSIANS',
    BERBER:       'ORIE_WONDER_BERBERS',
    ETHIOPIANS:   'AFRI_WONDER_ETHIOPIANS',
    AFRICA:       'AFRI_WONDER_MALIANS',
    // 高加索与东欧
    ARMENIANS:    'MEDI_WONDER_ARMENIANS',
    GEORGIANS:    'MEDI_WONDER_GEORGIANS',
    SLAVIC:       'SLAV_WONDER_SLAVS',
    POLES:        'SLAV_WONDER_POLES',
    LITHUANIANS:  'SLAV_WONDER_LITHUANIANS',
    BOHEMIANS:    'SLAV_WONDER_BOHEMIANS',
    BULGARIANS:   'SLAV_WONDER_BULGARIANS',
    THRACIAN:     'THRACIAN_WONDER_THRACIANS',
    VARANGIANS:   'EAST_WONDER_VIKINGS',
    // 地中海与古典欧洲
    ROMA:         'MEDI_WONDER_ITALIANS',
    LATIN:        'MEDI_WONDER_ITALIANS',
    SICILIANS:    'MEDI_WONDER_SICILIANS',
    BYZANTINE:    'MEDI_WONDER_BYZANTINES',
    GREECE:       'GREEK_WONDER_ATHENIANS',
    ATHENIANS:    'GREEK_WONDER_ATHENIANS',
    SPARTANS:     'GREEK_WONDER_SPARTANS',
    MACEDONIAN:   'GREEK_WONDER_MACEDONIANS',
    SPANISH:      'MEDI_WONDER_SPANISH',
    PORTUGUESE:   'MEDI_WONDER_PORTUGUESE',
    // 西欧与北欧
    FRANKS:       'WEST_WONDER_FRANKS',
    BURGUNDIANS:  'WEST_WONDER_BURGUNDIANS',
    WESTERN:      'WEST_WONDER_FRANKS',
    GERMANIC:     'EAST_WONDER_TEUTONS',
    GOTHS:        'EAST_WONDER_GOTHS',
    SAXONS:       'EAST_WONDER_TEUTONS',
    BRITONS:      'WEST_WONDER_BRITONS',
    CELTS:        'WEST_WONDER_CELTS',
    DANES:        'EAST_WONDER_VIKINGS',
    VIKINGS:      'EAST_WONDER_VIKINGS',
    // 美洲
    INCA:         'MESO_WONDER_INCAS',
    MAYANS:       'MESO_WONDER_MAYANS',
    AMERICA:      'MESO_WONDER_AZTECS',
    TUPI:         'ANDE_WONDER_TUPI',
    MUISCA:       'ANDE_WONDER_MUISCA',
    MAPUCHE:      'ANDE_WONDER_MAPUCHE',
};

/**
 * 多城/跨时期大势力的专属奇观优先表（避免多城势力在自动扫描时挑到非本朝主奇观，如唐优先长安凌烟阁、阿拔斯优先萨迈拉螺旋塔）。
 */
export const FACTION_WONDER_OVERRIDE: Readonly<Record<string, string>> = {
    // 东亚各朝代/政权
    tang: 'SCEN_HALL_OF_HEROES',         // 唐：长安凌烟阁
    datang: 'SCEN_HALL_OF_HEROES',
    ming: 'ASIA_WONDER_CHINESE',         // 明：北京天坛
    ming_d: 'ASIA_WONDER_CHINESE',
    qing: 'ASIA_WONDER_CHINESE',         // 清：北京天坛
    daqing: 'ASIA_WONDER_CHINESE',
    wei: 'ASIA_WONDER_WEI',              // 曹魏：洛阳
    caowei: 'ASIA_WONDER_WEI',
    shu: 'ASIA_WONDER_SHU',              // 蜀汉：成都
    shuhan: 'ASIA_WONDER_SHU',
    wu: 'ASIA_WONDER_WU',                // 东吴：江东
    dongwu: 'ASIA_WONDER_WU',
    liao: 'ASIA_WONDER_KHITANS',         // 辽：应州木塔
    qidan: 'ASIA_WONDER_KHITANS',
    jin_jurchen: 'ASIA_WONDER_JURCHENS', // 女真金
    menggu: 'ASIA_WONDER_MONGOLS',       // 蒙古/元：成吉思汗金帐
    menggu_d: 'ASIA_WONDER_MONGOLS',
    yuan: 'ASIA_WONDER_MONGOLS',
    // 罗马 / 拜占庭 / 西欧
    luoma: 'SCEN_COLOSSEUM',             // 罗马：斗兽场
    luoma_diguo: 'SCEN_COLOSSEUM',
    luoma_gongheguo: 'SCEN_COLOSSEUM',
    xiluoma: 'SCEN_COLOSSEUM',
    baizanting: 'MEDI_WONDER_BYZANTINES',
    dongluoma: 'MEDI_WONDER_BYZANTINES',
    falanji: 'SCEN_AACHEN_CATHEDRAL',    // 法兰克帝国：亚琛大教堂
    falanxi: 'WEST_WONDER_FRANKS',       // 法兰西王国：沙特尔主教座堂
    yelusaleng: 'SCEN_DOME_OF_THE_ROCK', // 耶路撒冷：圆顶清真寺
    luosi: 'SLAV_WONDER_SLAVS',          // 罗斯：基日岛木教堂
    baojialiya: 'SLAV_WONDER_BULGARIANS',
    // 中东 / 波斯 / 南亚 / 美洲
    abasi: 'ORIE_WONDER_SARACENS',       // 阿拔斯：萨迈拉螺旋塔
    aqimeinide: 'PERSIAN_WONDER_ACHAEMENIDS', // 阿契美尼德：波斯波利斯
    sashan: 'ORIE_WONDER_PERSIANS',      // 萨珊波斯：泰西封拱门
    anxi: 'ORIE_WONDER_PERSIANS',        // 安息波斯
    osman: 'ORIE_WONDER_TURKS',          // 奥斯曼：塞利米耶清真寺
    kongque: 'SCEN_BUDDHA_STATUE',       // 孔雀王朝：菩提伽耶
    inca: 'MESO_WONDER_INCAS',           // 印加：库斯科太阳神庙
};

let cachedCityWonderByFaction: Map<string, string> | null = null;

function getCityWonderByFaction(): Map<string, string> {
    if (cachedCityWonderByFaction) return cachedCityWonderByFaction;
    const map = new Map<string, string>();
    const skipRe = /_CASTLE_|_SHIPYARD_|WOODEN_FORT/;
    for (const c of CITIES_V2) {
        const fid = c.factionId;
        if (!fid) continue;
        const asset = CITY_WONDER[c.id];
        if (!asset || skipRe.test(asset)) continue;
        const prev = map.get(fid);
        if (!prev || (!prev.includes('_WONDER_') && asset.includes('_WONDER_'))) {
            map.set(fid, asset);
        }
    }
    cachedCityWonderByFaction = map;
    return map;
}

export function resolveCultureWonder(culture: string | null | undefined): string {
    const key = (culture ?? '').toUpperCase();
    return CULTURE_WONDER_ASSET[key] ?? 'ASIA_WONDER_CHINESE';
}

/**
 * 按守方势力（优先）→ 势力名下据点奇观（CITIES_V2 × CITY_WONDER）严格解析专属奇观；
 * 无专属据点奇观的小势力返回 null（绝不强借其他势力的奇观，保持史实一致）。
 */
export function resolveFactionWonder(
    factionId: string | null | undefined,
): string | null {
    const fid = (factionId ?? '').trim();
    if (!fid) return null;
    const override = FACTION_WONDER_OVERRIDE[fid];
    if (override) return override;
    return getCityWonderByFaction().get(fid) ?? null;
}
