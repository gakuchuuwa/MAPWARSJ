import { baseFactionId } from './AwayColors';
import { getFactionCultureAt } from './FactionCulture';

/**
 * 旗形只看势力的文化（2026-12-25 主人「旗帜要替换掉吗」「旗帜没有变」）。据点、军团、海战、战场同一口径。
 *   liu     身后拖旒的长旗：中原各地、河西、东北、朝鲜、越南（《周礼·司常》旗制以旒数分等级）
 *   three   三条长尾：草原、西域、中亚、青藏（突厥 tuğ 以尾数表等级）
 *   swallow 燕尾：欧洲、高加索（贝叶挂毯的诺曼旗、gonfalon）
 *   point   收尖：西亚、波斯、北非、印度、东南亚（奥斯曼 sancak、印度三角 pataka）
 *   square  方旗：希腊、罗马（vexillum）、日本、撒哈拉以南、美洲
 */
export type FlagShape = 'liu' | 'three' | 'swallow' | 'point' | 'square';
export const FLAG_SHAPES: readonly FlagShape[] = ['liu', 'three', 'swallow', 'point', 'square'];

const CULTURES_BY_SHAPE: Record<Exclude<FlagShape, 'liu'>, readonly string[]> = {
    three: ['XIANBEI', 'MONGOL', 'MOBEI_MONGOL', 'YURT', 'WESTERN', 'CENTRAL_ASIA', 'TIBET', 'HUNS', 'CUMAN'],
    swallow: [
        'BRITONS', 'CELTS', 'FRANKS', 'BURGUNDIANS', 'GERMANIC', 'SAXONS', 'GOTHS', 'DANES', 'VIKINGS', 'VARANGIANS',
        'POLES', 'BOHEMIANS', 'LITHUANIANS', 'SLAVIC', 'BULGARIANS', 'MAGYAR', 'LATIN', 'SICILIANS', 'SPANISH', 'PORTUGUESE',
        'BYZANTINE', 'ARMENIANS', 'GEORGIANS',
    ],
    point: [
        'ORIE', 'EGYPT', 'BABYLON', 'PERSIAN', 'SASANIAN', 'TURKS', 'BERBER', 'INDIA', 'GURJARAS', 'PURU', 'MUGHAL', 'BENGALIS', 'BURMESE', 'KHMER', 'MALAY',
    ],
    square: [
        'GREECE', 'ATHENIANS', 'SPARTANS', 'MACEDONIAN', 'THRACIAN', 'ROMA', 'JAPAN', 'AFRICA', 'ETHIOPIANS',
        'MAYANS', 'AMERICA', 'INCA', 'MUISCA', 'MAPUCHE', 'TUPI',
    ],
};
const SHAPE_OF_CULTURE = new Map<string, FlagShape>(
    Object.entries(CULTURES_BY_SHAPE).flatMap(([shape, list]) => list.map((c) => [c, shape as FlagShape] as const)),
);

export function flagShapeOfCulture(culture: string | null | undefined): FlagShape {
    return (culture && SHAPE_OF_CULTURE.get(culture)) || 'liu';
}

export function flagShapeOfFaction(factionId: string): FlagShape {
    return flagShapeOfCulture(getFactionCultureAt(baseFactionId(factionId), undefined));
}

/** 文化旗色（2026-11-13 主人逐个定了 67 面，2026-12-27 加埃及、巴比伦）：无主据点、武将不在场的势力，旗布用本据点文化的旗色 */
export const CULTURE_FLAG_COLOR: Readonly<Record<string, string>> = {
    CENTRAL: '#DE271A', WEI: '#293C5E', JIANGNAN: '#186B8A', BASHU: '#701F57', HUGUANG: '#251F21', VIETNAMESE: '#186B41',
    HEXI: '#A85C21', NORTHEAST: '#25272C', XIANBEI: '#2C433F', MONGOL: '#30578A', CENTRAL_ASIA: '#1A98AA', KOREA: '#EBEBE2',
    JAPAN: '#182C50', INDIA: '#EB6320', MUGHAL: '#15653C', BENGALIS: '#1A3763', GURJARAS: '#EBEBE2', PURU: '#1A417C',
    KHMER: '#821C29', MALAY: '#154363', BURMESE: '#EBEBE2', PERSIAN: '#821C4C', SASANIAN: '#25272C', ORIE: '#156530', EGYPT: '#B5772A', BABYLON: '#1B3F8F',
    TURKS: '#184370', ARMENIANS: '#A51F29', GEORGIANS: '#EBEBE2', BYZANTINE: '#7E1536', ROMA: '#AA1C2C', LATIN: '#153765',
    SICILIANS: '#25272C', FRANKS: '#153063', BRITONS: '#A81825', CELTS: '#186537', GERMANIC: '#EBEBE2', SAXONS: '#A01A27',
    VIKINGS: '#9C1825', DANES: '#183C65', VARANGIANS: '#15375E', SLAVIC: '#98182C', POLES: '#A81A29', LITHUANIANS: '#A31827',
    BOHEMIANS: '#25272C', BURGUNDIANS: '#25272C', BULGARIANS: '#185E35', MAGYAR: '#186537', HUNS: '#9E1A25', CUMAN: '#E0A525',
    GOTHS: '#183F65', SPANISH: '#EBEBE2', PORTUGUESE: '#153457', ATHENIANS: '#183F70', SPARTANS: '#B71A27', MACEDONIAN: '#72153C',
    THRACIAN: '#9E271C', BERBER: '#1C2E50', ETHIOPIANS: '#981829', AFRICA: '#25272C', AMERICA: '#25272C', MAYANS: '#1A4C7A',
    INCA: '#811540', MUISCA: '#186540', MAPUCHE: '#153763', TUPI: '#EBEBE2', TIBET: '#A52529', WESTERN: '#186B3C',
    GREECE: '#216B97',
};
