/**
 * 各家军队的器物：号令、令旗、报信的人、阵前声势。解说员只有一位、笔法不变，换的是他嘴里的东西。
 * 🔴 [2026-12-29 主人问「适合其他文化吗」，点头照办：打谁的仗，就用谁家的物件]
 * 依据：
 *   · 罗马靠长号、弯号传令（韦格蒂乌斯卷二），希腊用铜号；普鲁塔克《克拉苏传》记帕提亚人不吹号角，只擂蒙皮大鼓，
 *     罗马人因此闻之丧胆，可知希腊罗马战场上没有战鼓。
 *   · 西欧到十三世纪才从东方学来战鼓，中古仍以号手为主，近代步兵才靠军鼓。
 *   · 拿不准有没有战鼓的，一律当没有，改说号角：号角各地都有，说了不会错。
 * 词库照旧写「战鼓」「令旗」，出口前由 dressWar 换成那一家的；新写的句子不用自己分家。
 * 自检：tools/check-war-customs.mts
 */
import { FACTION_CULTURE } from '../data/FactionCulture';
import { FACTION_ERA } from '../data/FactionEra';

export type Folk = 'huaxia' | 'korea' | 'vietnam' | 'tibet' | 'western' | 'japan' | 'steppe'
    | 'india' | 'indochina' | 'islands' | 'persia' | 'parthia' | 'arab' | 'levant' | 'egypt'
    | 'greek' | 'rome' | 'byzantine' | 'celt' | 'german' | 'norse' | 'knight' | 'europe' | 'rus' | 'caucasus'
    | 'africa' | 'mesoamerica' | 'andes' | 'southcone';
type Era = 'antiquity' | 'feudal' | 'castle' | 'imperial';

/** 一家文化四个时代各归哪一家习俗；写一个的四代相同 */
const FOLK: Readonly<Record<string, Folk | readonly [Folk, Folk, Folk, Folk]>> = {
    CENTRAL: 'huaxia', WEI: 'huaxia', JIANGNAN: 'huaxia', HUGUANG: 'huaxia', BASHU: 'huaxia', HEXI: 'huaxia', NORTHEAST: 'huaxia',
    KOREA: 'korea', VIETNAMESE: 'vietnam', TIBET: 'tibet', WESTERN: 'western', JAPAN: 'japan',
    MONGOL: 'steppe', XIANBEI: 'steppe', HUNS: 'steppe', CUMAN: 'steppe', CENTRAL_ASIA: ['steppe', 'steppe', 'arab', 'arab'],
    INDIA: 'india', MUGHAL: 'india', BENGALIS: 'india', GURJARAS: 'india', PURU: 'india',
    KHMER: 'indochina', BURMESE: 'indochina', MALAY: 'islands',
    PERSIAN: 'persia', SASANIAN: 'persia', ORIE: ['levant', 'arab', 'arab', 'arab'], BERBER: ['levant', 'arab', 'arab', 'arab'],
    EGYPT: 'egypt', BABYLON: 'levant', TURKS: ['levant', 'byzantine', 'arab', 'arab'],
    ATHENIANS: ['greek', 'byzantine', 'knight', 'europe'], SPARTANS: ['greek', 'byzantine', 'byzantine', 'europe'],
    MACEDONIAN: ['greek', 'byzantine', 'knight', 'europe'], GREECE: ['greek', 'byzantine', 'byzantine', 'europe'], THRACIAN: ['greek', 'byzantine', 'byzantine', 'europe'],
    BYZANTINE: ['greek', 'byzantine', 'byzantine', 'europe'], BULGARIANS: ['steppe', 'steppe', 'byzantine', 'europe'],
    ROMA: ['rome', 'knight', 'knight', 'europe'], LATIN: ['rome', 'knight', 'knight', 'europe'], SICILIANS: ['greek', 'arab', 'knight', 'europe'],
    SPANISH: ['celt', 'knight', 'knight', 'europe'], PORTUGUESE: ['celt', 'knight', 'knight', 'europe'],
    CELTS: ['celt', 'celt', 'knight', 'europe'], BRITONS: ['celt', 'knight', 'knight', 'europe'], FRANKS: ['celt', 'knight', 'knight', 'europe'],
    BURGUNDIANS: ['german', 'knight', 'knight', 'europe'], GERMANIC: ['german', 'knight', 'knight', 'europe'], SAXONS: ['german', 'german', 'knight', 'europe'],
    GOTHS: 'german', VIKINGS: ['german', 'norse', 'knight', 'europe'], DANES: ['german', 'norse', 'knight', 'europe'],
    VARANGIANS: ['german', 'norse', 'rus', 'europe'], SLAVIC: ['german', 'rus', 'rus', 'europe'], LITHUANIANS: ['german', 'rus', 'rus', 'europe'],
    POLES: ['german', 'knight', 'knight', 'europe'], BOHEMIANS: ['german', 'knight', 'knight', 'europe'], MAGYAR: ['steppe', 'steppe', 'knight', 'europe'],
    ARMENIANS: 'caucasus', GEORGIANS: 'caucasus',
    AFRICA: 'africa', ETHIOPIANS: 'africa', MAYANS: 'mesoamerica', AMERICA: 'mesoamerica', INCA: 'andes', MUISCA: 'andes', MAPUCHE: 'southcone', TUPI: 'southcone',
};
/** 与本文化别家不同的 */
const FACTION_FOLK: Readonly<Record<string, Folk>> = { ansxi: 'parthia' };
const ERAS: readonly Era[] = ['antiquity', 'feudal', 'castle', 'imperial'];

export function folkOf(factionId: string | null | undefined): Folk | null {
    if (!factionId) return null;
    if (FACTION_FOLK[factionId]) return FACTION_FOLK[factionId];
    const row = FOLK[FACTION_CULTURE[factionId] ?? ''];
    if (!row) return null;
    return typeof row === 'string' ? row : row[Math.max(0, ERAS.indexOf(FACTION_ERA[factionId] as Era))];
}

interface Custom {
    /** 战场上擂不擂鼓、吹不吹号 */
    drum: boolean;
    horn?: false;
    /** 用令旗、鸣金、大纛 */
    sign?: true;
    gong?: true;
    dao?: true;
    /** 挥令旗的替换说法，不填就是「一声令下」 */
    order?: string;
    /** 顶替「掠阵小校」 */
    runner?: string;
    /** 出阵、进兵时的声势，放在句首 */
    cries: readonly string[];
}
export const CUSTOMS: Readonly<Record<Folk, Custom>> = {
    huaxia: { drum: true, sign: true, gong: true, dao: true, cries: ['金鼓大作', '三通鼓罢'] },
    korea: { drum: true, sign: true, gong: true, cries: ['鼓角大作', '战鼓连擂'] },
    vietnam: { drum: true, sign: true, gong: true, cries: ['铜鼓咚咚', '锣鼓大作'] },
    tibet: { drum: true, sign: true, dao: true, cries: ['鼓角大作', '号角长鸣'] },
    western: { drum: true, sign: true, dao: true, cries: ['鼓角大作', '驼铃马嘶，鼓声骤起'] },
    japan: { drum: true, cries: ['战鼓连擂', '鼓声骤起'] },
    steppe: { drum: true, sign: true, dao: true, runner: '传令游骑', cries: ['牛角长鸣', '号角呜咽，战马齐嘶'] },
    india: { drum: true, runner: '传令兵', cries: ['螺号长鸣，战鼓齐擂', '法螺声起'] },
    indochina: { drum: true, runner: '传令兵', cries: ['锣鼓喧天', '螺号长吹，锣鼓齐鸣'] },
    islands: { drum: true, runner: '传令兵', cries: ['海螺长鸣', '海螺声起，战鼓咚咚'] },
    persia: { drum: true, runner: '传令骑兵', cries: ['铜号大鼓，一时齐作', '大鼓隆隆'] },
    parthia: { drum: true, horn: false, runner: '传令骑兵', cries: ['皮鼓隆隆，铜铃乱响', '大鼓隆隆，好似闷雷'] },
    arab: { drum: true, runner: '传令骑兵', cries: ['鼓号齐作', '铜鼓隆隆，长号高鸣'] },
    levant: { drum: false, runner: '传令兵', cries: ['号角长鸣', '号声四起'] },
    egypt: { drum: true, runner: '传令兵', cries: ['铜号长鸣，战鼓咚咚', '铜号高鸣'] },
    greek: { drum: false, runner: '传令兵', cries: ['铜号一响，战歌齐唱', '铜号高鸣'] },
    rome: { drum: false, runner: '百夫长', cries: ['铜号长鸣，军旗前指', '长号弯号，一时齐鸣'] },
    byzantine: { drum: false, runner: '传令兵', cries: ['铜号长鸣', '号声四起，军旗前指'] },
    celt: { drum: false, runner: '传令的亲兵', cries: ['兽头长号，呜呜作响', '号角长鸣，吼声四起'] },
    german: { drum: false, runner: '传令的亲兵', cries: ['战吼低沉而起，越滚越响', '号角长鸣'] },
    norse: { drum: false, runner: '传令的亲兵', cries: ['牛角长鸣，盾牌相叩', '牛角长鸣'] },
    knight: { drum: false, runner: '观阵的传令官', cries: ['号手齐鸣，战旗前指', '铜号高鸣'] },
    europe: { drum: true, runner: '传令官', cries: ['军鼓急敲', '军号嘹亮，军鼓急敲'] },
    rus: { drum: true, runner: '传令的亲兵', cries: ['铜号长鸣', '号鼓齐作'] },
    caucasus: { drum: false, runner: '传令兵', cries: ['铜号长鸣', '号角长鸣'] },
    africa: { drum: true, runner: '传令兵', cries: ['木鼓咚咚', '长号高鸣，大鼓隆隆'] },
    mesoamerica: { drum: true, runner: '飞脚信使', cries: ['海螺长鸣，木鼓咚咚', '海螺长鸣'] },
    andes: { drum: true, runner: '飞脚信使', cries: ['海螺长鸣，战鼓咚咚', '海螺长鸣'] },
    southcone: { drum: false, runner: '飞脚信使', cries: ['号角尖鸣，四野回响', '号角长鸣'] },
};
/** 战国以后的日本：军配挥令、使番传话、法螺阵太鼓 */
const SENGOKU: Custom = { drum: true, order: '军配一挥', runner: '使番', cries: ['法螺声起', '法螺长鸣，阵太鼓响'] };
const NONE: Custom = { drum: false, runner: '传令兵', cries: ['号角长鸣'] };

export function customOf(factionId: string | null | undefined): Custom {
    const folk = folkOf(factionId);
    if (folk === 'japan' && (FACTION_ERA[factionId!] === 'castle' || FACTION_ERA[factionId!] === 'imperial')) return SENGOKU;
    return folk ? CUSTOMS[folk] : NONE;
}
const ALL_CRIES = [...Object.values(CUSTOMS), SENGOKU, NONE].flatMap(c => c.cries);

/** 旗鼓相当、一鼓作气是成语，不动 */
const NO_DRUM: readonly (readonly [RegExp, string])[] = [
    [/(?:战鼓|鼓角|金鼓)齐鸣/g, '号角齐鸣'], [/如雷战鼓/g, '震耳号角'], [/战鼓却已敲响/g, '号角却已吹响'], [/鼓声越擂越急/g, '号角越吹越急'],
    [/鼓点一声/g, '号角一声'], [/鼓声(?=歇处)/g, '角声'], [/鼓不鸣/g, '角不鸣'], [/戍鼓敲/g, '角声飘'], [/各收旗鼓/g, '各收兵马'], [/战鼓声/g, '号角声'],
    [/鼓声(?=疾响|再起|未歇|震天|一起|一响)/g, '号角'], [/鼓声/g, '号角声'], [/战鼓|鼓角|金鼓|戍鼓/g, '号角'], [/(?<=[中头营])鼓响/g, '号响'],
];
const NO_HORN: readonly (readonly [RegExp, string])[] = [[/鼓角|号角/g, '战鼓']];
const NO_GONG: readonly (readonly [RegExp, string])[] = [[/鸣金收队/g, '收兵整队'], [/鸣金/g, '收兵']];
const swap = (s: string, list: readonly (readonly [RegExp, string])[]): string => list.reduce((t, [a, b]) => t.replace(a, b), s);

/** 一方：势力，和句子里会怎么称呼它（势力名、武将名） */
export interface WarSide { factionId: string | null; names: readonly string[] }

/** 出口前把器物换成那一家的。句子只提到一方就按那一方，提到两方或没点名就要两方都合适；报信的人算头一方的 */
export function dressWar(text: string, sides: readonly WarSide[]): string {
    const known = sides.filter(s => s.factionId);
    if (!known.length || !/鼓|号角|令旗|鸣金|大纛|小校/.test(text)) return text;
    const named = known.filter(s => s.names.some(n => n && text.includes(n)));
    const on = (named.length ? named : known).map(s => customOf(s.factionId));
    // 句首是哪一家自己的声势，原样留着
    const cry = ALL_CRIES.find(c => text.startsWith(c + '，')) ?? '';
    let s = text.slice(cry.length);
    if (on.some(c => !c.drum)) s = swap(s, NO_DRUM);
    else if (on.some(c => c.horn === false)) s = swap(s, NO_HORN);
    if (on.some(c => !c.gong)) s = swap(s, NO_GONG);
    if (on.some(c => !c.dao)) s = s.replace(/大纛/g, '战旗');
    if (on.some(c => !c.sign)) s = s.replace(/令旗又动/g, '号令又下').replace(/令旗一[摆展]/g, on.length === 1 && on[0].order || '一声令下');
    const runner = customOf(known[0].factionId).runner;
    if (runner) s = s.replace(/掠阵小校/g, runner);
    return cry + s;
}
