import { ALL_BRANCHES_MAP } from '../systems/CultureHierarchy';
/**
 * 🔴 [2026-11-10 主人令] 历史模式「文化徽章」——67 文化各一面文化旗。
 *
 * 口径：
 *   · 图案走 `public/culture-emblems/faction/{file}_{w|b}.png`（4×6 格、单格 128×160、透明底；深旗用 w、浅旗用 b），旗形和旗色在 `FlagShapes.ts`。
 *   · 与 `FACTION_EMBLEM`（势力专属纹章）分开登记：只在历史模式「该势力此刻无在场武将」、汉字区外没有专属纹章、或汉字区内 3 字以上非单字国号时显示。
 */

/** 67 个文化键 → 图案文件名（不含 `_w.png` / `_b.png`） */
export const CULTURE_EMBLEM: Readonly<Record<string, string>> = {
    // ── 东亚 / 内亚 ──────────────────────────────────────────────
    CENTRAL: 'chinese',          // 中原：华夏青铜九鼎（朱砂赤红旗）
    WEI: 'wei',                  // 河朔：汉魏朱缨金盔（燕云深靛旗）
    JIANGNAN: 'wu',              // 江南：吴越名剑碧浪（青瓷湖蓝旗）
    BASHU: 'shu',                // 巴蜀：金沙太阳神鸟（蜀锦绛紫旗）
    HUGUANG: 'huguang',          // 湖广：楚漆流云朱凤（楚漆玄黑旗）
    VIETNAMESE: 'vietnamese',    // 越南：东山铜鼓金阳雒鸟（红河翠绿旗）
    HEXI: 'hexi',                // 河西：武威铜奔马（敦煌赭褐旗）
    NORTHEAST: 'jurchens',       // 🔴 [2026-11-13 主人令] 东北（白山黑水）：白山海东青（黑水玄黑旗，万鹰之神）
    XIANBEI: 'khitans',          // 🔴 [2026-11-13 主人令] 漠南（契丹/鲜卑）：大辽金冠展翅飞凤（大辽墨青旗）
    MONGOL: 'mongols',           // 🔴 [2026-11-13 主人令] 漠北蒙古：黄金索永布（长生天苍蓝旗）
    CENTRAL_ASIA: 'tatars',      // 🔴 [2026-11-13 主人令] 中亚：帖木儿品字三金环（撒马尔罕松石天青旗）
    KOREA: 'koreans',            // 🔴 [2026-11-13 主人令] 朝鲜：三色三太极（素白神旗，红蓝黄天地人）
    JAPAN: 'japanese',           // 🔴 [2026-11-13 主人令] 日本：十六瓣金菊纹（胜色深绀蓝旗）
    // ── 南亚 / 东南亚 ─────────────────────────────────────────────
    INDIA: 'dravidians',         // 🔴 [2026-11-13 主人令] 南印/达罗毗荼：象牙白朱罗腾跃神虎（藏红花金橘旗）
    MUGHAL: 'indians',           // 🔴 [2026-11-13 主人令] 北印/印度斯坦：恒河神狮旭日金轮（深翡翠祖母绿旗）
    BENGALIS: 'bengalis',       // 🔴 [2026-11-13 主人令] 孟加拉：波罗双鹿金法轮国玺（孟加拉深靛蓝旗）
    GURJARAS: 'gurjaras',       // 🔴 [2026-11-13 主人令] 古吉拉特/瞿折罗：莫德拉太阳神轮天马（索姆纳特圣白旗）
    PURU: 'puru',                // 🔴 [2026-11-13 主人令] 旁遮普/普鲁：普鲁斯重甲战象（印度河帝王蓝旗）
    KHMER: 'khmer',              // 🔴 [2026-11-13 主人令] 高棉/湄公河：巴戎微笑圣面微右倾（高棉暗莲茜赤旗）
    MALAY: 'malay',              // 🔴 [2026-11-13 主人令] 马来/南洋群岛：满者伯夷纯金八芒太阳花（南洋深海青蓝旗）
    BURMESE: 'burmese',          // 🔴 [2026-11-13 主人令] 缅甸/伊洛瓦底：贡榜开屏纯金孔雀（贡榜圣白旗）
    // ── 西亚 / 中亚伊斯兰 ─────────────────────────────────────────
    PERSIAN: 'achaemenids',      // 🔴 [2026-11-13 主人令] 波斯/伊朗西部：纯金卡瓦神鹰金星战纛（萨珊泰尔紫红旗）
    SASANIAN: 'persians',        // 🔴 [2026-11-13 主人令] 伊朗东部/呼罗珊（阿契美尼德）：纯金法拉瓦哈万王之翼（玄铁黑旗）
    ORIE: 'saracens',            // 🔴 [2026-11-13 主人令] 近东/萨拉森：祖勒菲卡尔双刃神剑新月（萨拉森正统翠绿旗）
    TURKS: 'turks',              // 🔴 [2026-11-13 主人令] 安纳托利亚：科尼亚金双头神鹰（塞尔柱深钴青旗）
    ARMENIANS: 'armenians',      // 🔴 [2026-11-13 主人令] 亚美尼亚：巴格拉提德神狮十字架（深石榴茜红旗）
    GEORGIANS: 'georgians',      // 🔴 [2026-11-13 主人令] 格鲁吉亚：玻尔尼西五十字（雪峰素白旗，偏右微调）
    BYZANTINE: 'byzantines',     // 🔴 [2026-11-13 主人令] 拜占庭：巴列奥略纯金四B帝国十字（生于紫室深紫红旗）
    // ── 欧洲 ─────────────────────────────────────────────────────
    ROMA: 'romans',              // 🔴 [2026-11-13 主人令] 罗马（拉丁姆）：罗马神鹰闪电月桂冠（军团猩红旗）
    LATIN: 'italians',           // 🔴 [2026-11-13 主人令] 意大利半岛城邦：纯金圣马可飞天翼狮（亚得里亚海权深绀蓝旗）
    SICILIANS: 'sicilians',      // 🔴 [2026-11-13 主人令] 西西里：纯金三曲腿麦穗神轮Trinacria（埃特纳火山玄铁黑旗）
    FRANKS: 'franks',            // 🔴 [2026-11-13 主人令] 法兰克：三金鸢尾花（卡佩皇家深绀蓝旗）
    BRITONS: 'britons',          // 🔴 [2026-11-13 主人令] 不列颠：三金狮巡行金跃（金雀花猩红旗）
    CELTS: 'celts',              // 🔴 [2026-11-13 主人令] 凯尔特：金竖琴与三曲结（翡翠岛祖母绿旗）
    GERMANIC: 'teutons',         // 🔴 [2026-11-13 主人令] 条顿/日耳曼：大教长黑金花头十字（条顿素白旗）
    SAXONS: 'saxons',            // 🔴 [2026-11-13 主人令] 萨克森：象牙素白跃马金蹄（深绯红旗）
    VIKINGS: 'vikings',          // 🔴 [2026-11-13 主人令] 维京：展翅奥丁神鸦与卢恩战轮（奥丁深血红旗）
    DANES: 'danes',              // 🔴 [2026-11-13 主人令] 丹麦：三戴冠金狮与水百合红心（北海深绀蓝旗）
    VARANGIANS: 'varangians',    // 🔴 [2026-11-13 主人令] 瓦良格：纯金龙首战船与交错金战斧（极北寒洋深深海青旗）
    SLAVIC: 'slavs',             // 🔴 [2026-11-13 主人令] 斯拉夫：弗拉基米尔留里克神圣金三叉戟（基辅罗斯深绛红旗）
    POLES: 'poles',              // 🔴 [2026-11-13 主人令] 波兰：皮雅斯特戴冠白鹰与纯金利爪（正统深绯红旗）
    LITHUANIANS: 'lithuanians',  // 🔴 [2026-11-13 主人令] 立陶宛：格迪米纳斯神柱金塔（大公深赤绯红旗）
    BOHEMIANS: 'bohemians',      // 🔴 [2026-11-13 主人令] 波希米亚：双尾白银立狮戴金冠（查理四世玄铁黑旗）
    BURGUNDIANS: 'burgundians',  // 🔴 [2026-11-13 主人令] 勃艮第：纯金锯齿圣安德鲁十字与金羊毛火石（瓦卢瓦玄铁黑旗）
    BULGARIANS: 'bulgarians',    // 🔴 [2026-11-13 主人令] 保加利亚：西蒙大帝戴冠金立狮（特尔诺沃深山墨绿旗）
    MAGYAR: 'magyars',           // 🔴 [2026-11-13 主人令] 马扎尔：圣史蒂芬宗主教双横金十字架与纯金王冠台座（潘诺尼亚祖母绿旗，剔除绿山彻底防撞）
    HUNS: 'huns',                // 🔴 [2026-11-13 主人令] 匈人/蒂萨河草原：纯金阿提拉战雕图鲁尔（阿提拉深绯红旗）
    CUMAN: 'cumans',             // 🔴 [2026-11-13 主人令] 库曼/钦察草原：库曼铁面甲战盔（麦秆金黄旗）
    GOTHS: 'goths',              // 🔴 [2026-11-13 主人令] 哥特：狄奥多里克纯金宝石飞鹰带扣神饰（拉文纳深海青蓝旗）
    SPANISH: 'spanish',          // 🔴 [2026-11-13 主人令] 西班牙：鲜血猩红勃艮第锯齿红十字（大方阵素白旗）
    PORTUGUESE: 'portuguese',    // 🔴 [2026-11-13 主人令] 葡萄牙：大航海五蓝盾与浑天仪（深海青蓝旗）
    // ── 希腊城邦（各自一级文化，非三级 GREECE）──────────────────────
    ATHENIANS: 'athenians',      // 🔴 [2026-11-13 主人令] 雅典（阿提卡）：雅典娜猫头鹰与橄榄枝（萨拉米斯海权深绀蓝旗）
    SPARTANS: 'spartans',        // 🔴 [2026-11-13 主人令] 斯巴达（拉科尼亚）：纯金青铜圆盾大写Λ（战袍猩红旗）
    MACEDONIAN: 'macedonians',   // 🔴 [2026-11-13 主人令] 马其顿：纯金十六芒维吉纳太阳（皇家帝王深紫红旗）
    THRACIAN: 'thracians',       // 🔴 [2026-11-13 主人令] 色雷斯：佩尔塔新月神盾与西卡战刀（铁血深赭红旗）
    // ── 北非 / 撒哈拉以南 ─────────────────────────────────────────
    BERBER: 'berber',            // 🔴 [2026-11-13 主人令] 柏柏尔：纯矢量自由人Yaz神符与八角吉星（马格里布地中海青蓝旗）
    ETHIOPIANS: 'ethiopians',    // 🔴 [2026-11-13 主人令] 埃塞俄比亚：纯矢量犹大之狮戴冠持圣杖（所罗门王朝皇家深绛红旗）
    AFRICA: 'malians',           // 🔴 [2026-11-13 主人令] 马里：纯矢量萨赫勒几何神盾与交错战矛（黄金帝国玄铁黑旗）
    // ── 美洲 ─────────────────────────────────────────────────────
    AMERICA: 'aztecs',           // 🔴 [2026-11-13 主人令] 阿兹特克：纯金仙人掌神鹰衔蛇（特诺奇提特兰战神玄铁黑旗）
    MAYANS: 'mayans',            // 🔴 [2026-11-13 主人令] 玛雅：羽蛇神库库尔坎与太阳纪年日轮（玛雅天青靛蓝旗）
    INCA: 'inca',                // 🔴 [2026-11-13 主人令] 印加：因蒂太阳神神圣放射金面具（库斯科王家帝王紫红旗）
    MUISCA: 'muisca',            // 🔴 [2026-11-13 主人令] 穆伊斯卡：黄金国祭司高冠金人神像（瓜塔维塔圣湖碧绿旗）
    MAPUCHE: 'mapuche',          // 🔴 [2026-11-13 主人令] 马普切：八角战神星Guñelve与金神鼓（阿劳卡尼亚深海青蓝旗）
    TUPI: 'tupi',                // 🔴 [2026-11-13 主人令] 图皮：图皮战士金羽战冠与战弓（亚马逊素白帆旗）
    // ── 其余三级/区域文化（自绘同风格符号）─────────────────────────
    TIBET: 'tibet',              // 🔴 [2026-11-13 主人令] 青藏：八辐金宝轮（金日轮，藏绛红旗）
    WESTERN: 'western',          // 🔴 [2026-11-13 主人令] 西域：丝路双峰金驼（绿洲翡翠碧绿旗）
    GREECE: 'greece',            // 🔴 [2026-11-13 主人令] 希腊（爱琴海）：科林斯重步兵战盔（爱琴海翡翠天青旗）
};

/** 7 个原汉字圈文化已全部升级为文化符号并合入 `CULTURE_EMBLEM`，保留空表以兼容调用方 */
export const CULTURE_TEXT_FLAG: Readonly<Record<string, string>> = {};

/** 待补画清单（已全部就绪） */
export const CULTURE_EMBLEM_PENDING: readonly string[] = [];

/** 该文化的符号文件名（无 → null，走单字旗兜底） */
/**
 * 晋级赛「文化队」的队号（武将不足五人的势力合在本文化名下出战）。它不是势力实体，只在取队名、队色、旗面时识别；
 * 军团仍按将领本人的势力取。
 */
export const CULTURE_TEAM_PREFIX = 'culture_';

export function cultureOfTeamId(factionId: string | null | undefined): string | null {
    return factionId?.startsWith(CULTURE_TEAM_PREFIX) ? factionId.slice(CULTURE_TEAM_PREFIX.length) : null;
}

export function cultureTeamName(factionId: string | null | undefined): string | null {
    const culture = cultureOfTeamId(factionId);
    return culture && (ALL_BRANCHES_MAP[culture]?.label ?? culture).replace(/^[^\p{Script=Han}]+/u, '').split('（')[0];
}

/** 色相按黄金角错开、深浅分三档，相邻文化颜色拉得开 */
export function cultureTeamColor(factionId: string): string {
    const i = Math.max(0, Object.keys(CULTURE_EMBLEM).indexOf(cultureOfTeamId(factionId) ?? ''));
    const h = (i * 137.508) % 360, s = 0.55, l = [0.34, 0.46, 0.58][i % 3];
    const channel = (n: number) => {
        const k = (n + h / 30) % 12;
        return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
    };
    return `#${channel(0)}${channel(8)}${channel(4)}`;
}

export function getCultureEmblemFile(buildingStyle: string | null | undefined): string | null {
    if (!buildingStyle) return null;
    return CULTURE_EMBLEM[buildingStyle] ?? null;
}

/** 该文化符号雪碧图的完整路径（`4×6` 帧，单帧 `128×160`） */
export function getCultureEmblemPath(buildingStyle: string | null | undefined): string | null {
    const file = getCultureEmblemFile(buildingStyle);
    return file ? `/culture-emblems/sprite/${file}.png` : null;
}
