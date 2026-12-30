/**
 * 🔴 [2026-11-03 主人定] 一字旗号规则 —— 所有模式（乱斗 / 剧本 / 历史模式）同一口径。
 *
 * 主人原话：
 *   「把势力XX族的旗号改为前一个字，例如傣族，旗号一个字傣」
 *   「XX州，XX国，XX族的这种，反是可以用一个字就代表势力的才可以用一字旗号」
 *   「还有XX氏，XX家等等」「所有模式的势力都一样的呀」
 *   「我觉得西方尽量不要用单字，用符号更好。」
 *
 * 口径：旗上要画的名字是「一个字＋通称」（州/国/族/氏/家/部/人/朝）两字时，下面三条都满足才缩成那一个字：
 *   ① 不是西方势力（西方＝欧洲/西亚/北非/非洲/美洲的据点文化，见 WESTERN_STYLES）——西方用符号旗；
 *   ② 那一个字单独就能代表这个势力（不能代表的登记在 NO_ONE_CHAR，例：土家→「土」看不出是谁）；
 *   ③ 那一个字没被别的势力当一字旗号用（撞了就照旧两字，例：匈人≠匈牙利的「匈」）。
 * 不满足就照旧取前两字。同一家可共用一字的（源氏＝源），直接在 SANDBOX_DISPLAY_NAMES 写一字，不走这里。
 */
import { SANDBOX_DISPLAY_NAMES } from './SandboxDisplayNames';
import { CITIES_V2 } from './cities_v2';
import { getFactionCultureAt } from './FactionCulture';

/** 可去掉的通称结尾 */
const ONE_CHAR_SUFFIXES = new Set(['州', '国', '族', '氏', '家', '部', '人', '朝']);

/** ② 单字代表不了势力的两字名（照旧写两字） */
const NO_ONE_CHAR = new Set(['土家', '五部', '南部', '南朝', '萨朝', '中国', '濊族', '成家', '仲家', '左部']);

/** 史上通行的单字国号、姓氏军号：几家同用也照样缩成这一个字 */
const HISTORICAL_SINGLE_CHAR_FLAGS: ReadonlySet<string> = new Set([
    '夏', '商', '周', '秦', '汉', '魏', '蜀', '吴', '晋', '隋', '唐', '宋',
    '齐', '梁', '陈', '辽', '金', '元', '明', '清', '燕', '赵', '韩', '楚', '凉', '越',
    '鲁', '巴', '滇', '成', '代', '郑', '许',
    '倭', '卫', '董', '奚', '播',
]);

/**
 * 🔴 [2026-12-24 主人「除了汉字区，其他都用图案」「第一标准是符合历史」]
 * 只有自己用汉字立号书写的政权、义军才在旗上写字，其余一律图案旗（专属纹章优先，没有就用本文化符号）。
 * 写不写字只看用不用汉字，与势力全名几个字无关（旗面本来就只取 1–2 字）。
 * 先按势力文化给默认值，再按史实逐家例外。
 */
const HANZI_STYLES: ReadonlySet<string> = new Set([
    'CENTRAL', 'WEI', 'JIANGNAN', 'BASHU', 'HUGUANG', 'HEXI', 'XIANBEI', 'NORTHEAST', 'VIETNAMESE', 'KOREA', 'JAPAN',
]);

/** 默认区外、实际用汉字：西辽（契丹政权） */
const HANZI_EXCEPTIONS: ReadonlySet<string> = new Set(['xiliao']);

/** 默认区内、实际不用汉字：无文字的部族，或用本族文字的政权 */
const NON_HANZI_EXCEPTIONS: ReadonlySet<string> = new Set([
    'wuzhong', // 中原
    'gouding', 'yelang', 'ailao', 'luodian', 'she', 'bandun', 'qiong', 'dongzu', 'shengmiao', 'buyi_d', 'shuizu', 'dianguo', 'gushu', // 巴蜀
    'xiou', 'wuling', 'panyao', 'liren', 'miaomin', 'tan_d', 'baiyue', // 湖广
    'she_ethnic', // 江南
    'xianlingqiang', 'yiqu', // 河西
    'xianbei', 'wuhuan', 'ongut', 'dada_ming', 'kumoxi', 'nan_xiongnu', // 漠南
    'heishui', 'fuyu', 'xibo_d', 'haixi_nvzhen', 'jilimi', 'yilou', 'wuji', 'wure', 'yehe', 'wula', // 东北
    'hui', 'mahan', // 朝鲜
    'luoyue', 'lianglong_jun', // 越南
    'ganzhou_huihu', // 回鹘文
    'wuguobu', 'suolun', 'eluoke', 'ewenki', 'elunchunzu', 'yeren_nvzhen', 'nikan_wailan', // 东北诸部
    'tumed', 'wuzhumuqin', 'sunite', 'keerqin', 'yongxiebu', // 蒙古诸部
    'yizhi', // 邪马台：《隋书·倭国传》「无文字，唯刻木结绳」
]);

/** 没有专属纹章的在场势力，是否改贴文化符号 */
export function wantsCultureSymbol(factionId: string, culture: string | undefined): boolean {
    if (NON_HANZI_EXCEPTIONS.has(factionId) || EXONYM_SYMBOL_FLAG_FACTIONS.has(factionId)) return true;
    return !!culture && !HANZI_STYLES.has(culture) && !HANZI_EXCEPTIONS.has(factionId);
}

/**
 * 🔴 [2026-12-13 主人「哪有自己举旗写夷的」] 名字是中原对他族称呼（夷/蛮/戎/狄）的势力：不写汉字，一律走文化符号旗。
 * 乃蛮、满者伯夷、夏威夷、木剌夷是音译，不在此列。
 */
export const EXONYM_SYMBOL_FLAG_FACTIONS: ReadonlySet<string> = new Set([
    'yun', 'baidi', 'dali_rong', 'wumeng', 'boren', 'sou', 'lizhong_man', 'yizhou_yi',
]);

/** ① 西方据点文化：欧洲、西亚、北非、撒哈拉以南非洲、美洲 */
const WESTERN_STYLES = new Set([
    'ORIE', 'EGYPT', 'BABYLON', 'PERSIAN', 'SASANIAN', 'TURKS', 'ARMENIANS', 'GEORGIANS',
    'SLAVIC', 'GERMANIC', 'FRANKS', 'GREECE', 'ATHENIANS', 'SPARTANS', 'MACEDONIAN', 'THRACIAN',
    'SPANISH', 'PORTUGUESE', 'LATIN', 'ROMA', 'BYZANTINE', 'SICILIANS', 'BRITONS', 'CELTS',
    'POLES', 'LITHUANIANS', 'BOHEMIANS', 'MAGYAR', 'BULGARIANS', 'CUMAN', 'BURGUNDIANS',
    'VIKINGS', 'DANES', 'VARANGIANS', 'SAXONS', 'GOTHS', 'HUNS',
    'BERBER', 'ETHIOPIANS', 'AFRICA',
    'INCA', 'MAYANS', 'MUISCA', 'MAPUCHE', 'TUPI', 'AMERICA',
]);

/** 势力 → 势力文化（FactionCulture 优先，无则取首座据点的建筑文化） */
let factionStyle: Map<string, string> | null = null;
function styleOfFaction(factionId: string): string | undefined {
    const fc = getFactionCultureAt(factionId, undefined);
    if (fc) return fc;
    if (!factionStyle) {
        factionStyle = new Map();
        for (const city of CITIES_V2) {
            if (city.buildingStyle && !factionStyle.has(city.factionId)) factionStyle.set(city.factionId, city.buildingStyle);
        }
    }
    return factionStyle.get(factionId);
}

/** ③ 一字旗号 → 用它的势力 */
let oneCharOwners: Map<string, string[]> | null = null;
function oneCharTakenByOther(ch: string, factionId: string): boolean {
    if (!oneCharOwners) {
        oneCharOwners = new Map();
        for (const [id, text] of Object.entries(SANDBOX_DISPLAY_NAMES)) {
            if (Array.from(text).length !== 1) continue;
            const owners = oneCharOwners.get(text) ?? [];
            owners.push(id);
            oneCharOwners.set(text, owners);
        }
    }
    return (oneCharOwners.get(ch) ?? []).some((id) => id !== factionId);
}

/** 旗上实际写的字：1–2 字（AGENTS.md：旗面 1–2 汉字），「一个字＋通称」按上面三条决定要不要缩成一字 */
export function toFlagText(text: string, factionId: string, buildingStyle?: string): string {
    // 名字里万一带括注，旗上不写
    const chars = Array.from(text.replace(/[（(].*$/, ''));
    if (chars.length === 2 && ONE_CHAR_SUFFIXES.has(chars[1]) && !NO_ONE_CHAR.has(text)) {
        const style = buildingStyle ?? styleOfFaction(factionId);
        if (!(style && WESTERN_STYLES.has(style)) && (HISTORICAL_SINGLE_CHAR_FLAGS.has(chars[0]) || !oneCharTakenByOther(chars[0], factionId))) return chars[0];
    }
    return chars.slice(0, 2).join('');
}
