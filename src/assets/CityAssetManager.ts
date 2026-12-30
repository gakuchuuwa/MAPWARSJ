import { DynamicFlagTextGenerator } from '../utils/DynamicFlagTextGenerator';
import { getFactionFlagTextAt } from '../data/SandboxDisplayNames';
import { getCurrentStageYear } from '../data/generalOnStage';
import { isFactionIdle } from '../data/eraFactionDisplay';
import { CULTURE_TEXT_FLAG, getCultureEmblemFile } from '../data/CultureEmblems';
import { FACTIONS } from '../data/factions';
import { getFactionCultureAt } from '../data/FactionCulture';
import { baseFactionId, paintColorOf } from '../data/AwayColors';
import { FLAG_TEXT_WHITE_STYLE_FACTIONS, FLAG_TEXT_BLACK_STYLE_FACTIONS, HISTORICAL_FACTION_COLORS, FLAG_TEXT_LUM_THRESHOLD } from '../data/HistoricalFactionColors';
import type { FactionManager } from '../world/FactionManager';
import { PerformanceMonitor } from '../debug/PerformanceMonitor';
import { CULTURE_FLAG_COLOR, FLAG_SHAPES, flagShapeOfCulture, flagShapeOfFaction, type FlagShape } from '../data/FlagShapes';
import { getFactionEmblemKey } from '../data/FactionEmblems';
import { toFlagText, wantsCultureSymbol } from '../data/FlagOneChar';
import { isBlankRebelFaction } from '../data/RebelFaction';
import { appendBootPlaceholderFlagRulesByFaction, setCultureFlagStyleRule, setFactionFlagStyleRule } from './FlagStyleInjector';
import { dyeFlagCloth, FLAG_POLE_SRC, NEUTRAL_FLAG_COLOR } from './FlagCloth';
import { notifyFactionFlagReady as dispatchFactionFlagReady } from './factionFlagNotify';
import { gameLog } from '../utils/GameLogger';

/**
 * Manages static assets for cities, specifically Flag generation and processing.
 * Isolates image processing logic from game logic.
 *
 * ── AI / 维护者必读（详版见项目根目录 AGENTS.md 第十节）──
 *
 * 【势力旗】FactionManager + HistoricalFactionColors
 *   每个 factionId 有唯一 hex 势力色，三处共用同一值：
 *     · 势力色 / 领土色块  → getFactionColor()
 *     · 旗帜色             → 布旗底图 × colorHex（FlagCloth）→ `.flag-faction-{id}`
 *     · 军队色             → FactionTintSystem 读同一 hex 染兵种贴图
 *   固定色表优先，其余每局随机；邻邦 assignSpatialColors 避撞色。
 *
 *   旗形按势力文化选五种之一（data/FlagShapes.ts），据点、军团、海战、战场同一张旗面。
 *
 * 【无主据点】`panshu` 不是势力，只是「这里没有势力」的内部标记（2026-11-20 主人令「把叛军删除，不设置叛军势力」
 *   「前550年，所有没有势力的据点，看文化，用文化旗帜」）：旗形、旗色、图案都按本据点的建筑文化，
 *   样式类 `.flag-culture-{文化}`，武将不在场的势力同一口径；名字统一显示「无主」（`FactionManager.getFactionName`）。
 *
 * 【性能】染色逐个做、累计满预算就让步；禁止一次并行染一批势力。
 *
 * 【启动 2026-06】占位旗批量 CSS；视口内优先染色；deferred 全图染色推迟到 dragend。
 */
type ChromaScheduleMode = 'boot' | 'background' | 'onDemand';

export class CityAssetManager {
    // [PUBLIC] CityEditor 等 UI 模块需要在编辑时实时检测某 faction 是否登记了 flag 映射，
    // 因此从 private 改为 public。仅作只读引用，请勿在外部修改其内容。
    public static readonly factionFlagMap: { [key: string]: string } = {
        'barakzai_afghan': '巴宰',   // 巴拉克宰（经典战导入）
        'zand_dynasty': '赞德',   // 赞德（经典战导入）
        'aizu_ashina': '芦名',   // 芦名家（经典战导入）
        'aq_qoyunlu': '白羊',   // 白羊土库曼（经典战导入）
        'bulidi': '布迪',   // 布里迪埃米尔国（经典战导入）
        'tahirid': '塔氏',   // 塔希尔埃米尔国（经典战导入）
        'heruli': '赫鲁',   // 赫鲁利（经典战导入）
        'huanchu': '楚',   // 桓楚（经典战导入）
        'gallic_empire': '高卢',   // 高卢帝国（经典战导入）
        'jingzhou': '刘',   // 荆州（经典战导入）
        'libiya': '利比',   // 利比亚（经典战导入）
        'jiaxite': '加喜',   // 加喜特（经典战导入）
        'sesali': '色萨',
        'awraba': '奥雷',
        'handong': '汉东',   // 2026-10-25 补登记（刘黑闼·汉东王，邯郸）
        'douxia': '夏',   // 2026-10-25 补登记（窦建德·夏）
        'mari_ancient': '马里',   // 2026-10-25 补登记（幼发拉底马里）
        'gepids': '格皮',
        'kalbids': '卡比',
        'jiaohuangguo': '教皇',
        'ghana_diguo': '加纳',
        'yalan': '亚兰',
        'yaqi': '亚齐',
        'zhamolin': '古里',
    //    本表是旧旗号登记表：一势力一条，值＝SANDBOX_DISPLAY_NAMES 的旗号；补齐缺登记/对齐旧值。
    //    🔴 2026-10-26 主人令「中国旗号能用一个字的就用一个字，但是要符合历史」：中国政权改单字国号
    //      （东晋/后晋→晋、南唐→唐、孙吴→吴、刘宋→宋、萧齐/高齐→齐、南梁/后梁→梁、马楚/荆楚→楚…），
    //      同国号允许重旗；本表已与 SandboxDisplayNames 同批对齐。
        'amaniyake': '阿马',
        'antiaokegongguo': '赞吉',
        'aolitai': '奥里',
        'bogendigongguo': '勃公',
        'bogendi_wangguo': '勃王',
        'bulu': '保拉',
        'kaliya': '卡里',
        'kapaduoxiya': '卡帕',
        'malli': '马利',
        'manzheboyi': '满者',
        'qimu': '奇穆',
        'saimien': '塞米',
        'saipulusi': '塞浦',
        'suosuo': '索索',
        'tailuona': '泰罗',
        'taimier': '马拉',
        'talasike': '塔拉',
        'tuotuonake': '托托',
        'tamoyue': '塔莫',
        'teweierqie': '尔切',
        'weiershigongguo': '威尔',
        'yiluokui': '易洛',
        'zhelouqi': '乔汉',
    'putaoya': '葡',   // 2026-10-24 补：葡萄牙（罗安达/莫桑比克等海外据点用）
    'nidelan': '荷兰',  // 2026-10-24 补：尼德兰（开普敦等海外据点用）
    'kilwa': '基尔',
    'mombasa': '蒙巴',
    'mogadishu': '摩加',
    'zuraid': '祖拉',
    'pattani': '北大',

'maqidun': '马其',
        'taino_d': '泰诺',
'gaogouli': '高句',
        'xinluo': '新罗',

        'shu': '汉',
'fushi': '秦',
'heishui': '靺鞨',
        'fuguo': '附',
'yada': '厌抵',
'xianbei': '鲜卑',
'wuhuan': '乌桓',
'sijitai': '斯基',
'lunbadi': '伦巴',
'sanfoqi': '三佛',


        'ashikaga': '室町',
        'yamato': '日本',


        'min': '闽',
        'shang': '商',
        'zhou': '周',
'qi': '齐',
        'jin': '晋',
'wu': '吴',
'yue': '越',
'yong_zhanghan': '雍',
'qin': '秦',
'song': '宋',
        'yan': '燕',
'zhao': '赵',
'wei': '魏',

'caowei': '魏',
'han': '韩',
'han_d': '汉',
'juqu_d': '凉',
'tufa_d': '凉',
'qiuchi': '仇池',
'helian': '夏',
'xiongnu': '匈奴',
'tuoba': '魏',
'yuwen': '周',
'chen': '陈',
'sui': '隋',
        'tang': '唐',
'da_qin': '大秦',   // 🔴 [2026-10-28] 大秦（朱泚）｜与 SandboxDisplayNames 同口径
'bohai': '渤海',
'dangxiang': '夏',   // 与 SandboxDisplayNames 同口径
'menggu_d': '蒙古',
'manzhou_d': '清',
'ming_d': '明',
'jianwen': '明',   // 🔴 [2026-11-09 主人令「建文是明」] 建文＝年号，国号明（铁铉济南之战 1400）
'shunde': '明',   // 🔴 [2026-11-09 主人令] 朱宸濠只改元顺德、国号仍是明（王守仁鄱阳湖之战 1519）
'liao_d': '辽',
'kong_d': '鲁',
'guishuang': '贵霜',
'rouran': '柔然',
        'baiji': '百济',
'tubo': '吐蕃',
'tujue': '突厥',
'dayue': '越',   // 2026-11-09 同步正表
        'ryukyu': '琉球',
        'so': '对马',
        'kakizaki': '松前',
        // ── 2026-06-16 改：旗号「藤原」（§4.4 家族；禁「州」字）──
        'fujiwara': '藤原',
        'gaya': '伽倻',
        'chosokabe': '土佐',
'xingliao': '兴辽',
'gongsun_d': '公孙',
'cen_d': '岑',
        'luoyue': '骆越',
        'ba': '巴',
'wusun': '乌孙',
'dayuan': '大宛',
        'gouding': '句町',
        'baibo': '黄巾',
'xianlingqiang': '先零',
'yelang': '夜郎',
'ailao': '哀牢',
'fuyu': '夫余',
'shule': '疏勒',
        'shache': '莎车',
'qiuci': '龟兹',
'yanqi': '焉耆',
'qifu_d': '秦',
'murong': '燕',   // 2026-11-09 同步正表（慕容燕国号燕）
        'erzhu': '尔朱',

        'ouyue': '瓯越',

        'gaoqi_d': '齐',
        'wuzhou_d': '周',
'xibo_d': '锡伯',
'ranwei_d': '魏',

'sunwu_d': '吴',

'linshihong': '楚',
'xijue': '十箭',

'xueyantuo': '薛延',
'tujishi': '突骑',
        'nanzhao': '南诏',
'xiaobolu': '勃律',

'dali': '大理',
        'luodian': '罗甸',

'goryeo': '高丽',
        // 🔴 [2026-11-09 主人令] 侬智高国号「大南国」→ 旗号「大南」（原写地名「邕」不合规）
        'nongzhigao': '大南',
'fangla': '圣公',

'yang_aner': '红袄',
        'dixiang': '新',

'huarazim': '花剌',
        'pagan': '缅',
        'champa': '占婆',
'dongxia': '大真',
'chagatai': '车师',
'kereyid': '克烈',
        'naiman': '乃蛮',
        'tatar': '塔塔',
'ongut': '汪古',
'xushouhui': '汉',
        'zhangshicheng': '周',   // 2026-11-09 同步正表（大周，「大」是尊称）

        'dengmaoqi': '铲平',
'dada_ming': '鞑靼',
        'oirat_ming': '瓦剌',   // 🔴 [2026-11-09 主人令「统一旗号，一律改为瓦剌」]
'haixi_nvzhen': '海西',
'yeren_nvzhen': '萨哈',
        'jilimi': '吉里',
'luchuan': '麓川',
'xihai_d': '吐谷',
'guiyi': '唐',
        'joseon': '朝鲜',
        'siam': '暹罗',
'chenla': '真腊',
        'dashun': '大顺',
'daxi_ming': '大西',
'chenghan': '大成',
        // 🔴 [2026-11-09 主人令] 隆武（南明，朱聿键）国号仍是「明」，隆武只是年号 → 旗号写国号「明」
        'longwu': '明',
        // 🔴 [2026-11-09 主人令] 鲁监（鲁王朱以海监国）→ 旗号「明」（原「婺」是地名简称，无依据）
        'khoshut': '和硕',
        'yarkand': '叶尔',
'khoja': '和卓',
'jinchuan_g': '金川',
'shuntian': '顺天',   // 🔴 [2026-11-09 主人令] 林爽文无国号、只有年号顺天 → 旗号写「顺天」（旧值「天地」是会社名，错）
        'gurkha': '廓喀',
'xiadun': '竹巴',
        'kazakh': '哈萨',
'kokand': '浩罕',
        'badakhshan': '巴达',
'taiping': '太平',
        'zhangchu': '楚',
        'desheng': '汉',   // 2026-11-09 刘通称汉王（国号汉）
        // 🔴 [2026-11-05 按A执行] 'wuzhou_yijun'（婺州义军）已并入隋国，旗面登记删除
        'hulumusi': '忽鲁',          // 2026-11-03 补登记（旧登记表缺口）
        'bolinixiya': '塔希',
        'latin_empire': '拉丁',
        'anjou': '安茹',
        'pisa': '比萨',
        'chalkidike': '卡基',
        'naxos': '纳克',
        'paeonia': '佩奥',
        'messenia': '美塞',
        'rhodes': '罗得',
        'zhongshan': '中山',
        'linhu': '林胡',
        'chalcis': '卡基',
        'plataea': '普拉',
        'methone': '梅托',
        'arcadia': '阿卡',
        'lycia': '吕基',
        'dolopes': '多洛',
        'thasos': '萨索',
        'corinth': '科林',
        'melos': '米洛',
        'argos': '阿戈',
        'epidaurus': '埃皮',
        'corcyra': '科西',
        'mytilene': '米蒂',
        'jiangnan_yijun': '江南',   // 江南义军
        'jiangqi': '齐',   // 姜齐
        'luoma_gongheguo': '罗马',   // 罗马共和国
        'hasmonean': '哈斯',   // 哈斯蒙尼王国
        'arelat': '勃王',   // 上勃艮第王国
        'hou_womaya': '倭马',   // 后倭马亚
        'ganzhou_huihu': '回鹘',   // 甘州回鹘
        'gaochang_huihu': '回鹘',   // 高昌回鹘
        'guge': '古格',   // 古格
        'xiliao': '辽',   // 西辽
        'beiliao': '辽',   // 北辽
        'dongliao': '辽',   // 东辽
        'baojialiya2': '保',   // 保加利亚第二帝国
        'houli': '越',   // 后黎
        'zhunge': '准噶',   // 准噶尔
        'thonburi': '吞武',   // 吞武里王国
        'kotte': '科特',   // 科特王国
        'gu_aiji': '埃及',   // 埃及新王国
        'aiji_guwangguo': '埃及',   // 埃及古王国
        'buyid': '白益',   // 白益埃米尔国
        'scaliger': '斯卡',   // 斯卡利杰里家族
        'mantinea': '丁尼',
        'phokis': '福基',
        'etruria': '伊特',
        'wuguobu': '五部',
        'balti': '巴尔',
        // 🔴 [2026-11-05 按A执行] 'qingyuan_yijun'（清远义军）已并入大元，旗面登记删除
        'zhenghe_yijun': '头陀',
        'malindi': '林迪',
        'goto': '五岛',
        'omura': '大村',
        'wandan': '万丹',
        'dacheng': '大成',
        'tuoming': '清真',

        'yilou': '挹娄',
        'wuji': '勿吉',

'shiwei': '室韦',



'gaoche': '高车',

'kala': '喀喇',   // 2026-11-09 同步正表（喀喇汗国）
'sogdian': '粟特',
        'geluolu': '葛逻',
        'yuchi': '于阗',
'an': '乌兹',
'shi_clan': '石氏',

'hongirad': '弘吉',
'ladakh': '拉达',
'tsangpa': '藏巴',
'ganden': '甘丹',
'supi': '苏毗',
'khon': '萨迦',
        'lang_clan': '帕竹',
        'ava': '阿瓦',
        'walajiyia': '瓦拉',
'dongxu': '东吁',
        'meitai': '曼尼',
        'hantawadi': '汉达',
        'pyu': '骠',
        'mon': '孟族',
        // 🔴 [2026-11-09 主人令] 明郑旗号改为「明」（与大明同国号同字重旗，靠势力色区分）
        'ming_zheng': '明',
        'xiou': '西瓯',
        'paiwan': '排湾',

        'she_ethnic': '畲',

'wuling': '五溪',


'dajin': '金',
'yuan_d': '元',
        'weili': '尉犁',
        'pishan': '皮山',
        'bandun': '板楯',
        'seljuq': '塞尔',




'tuerhute': '土尔',

'shen': '申',

        'shaodang': '烧当',

        'panyao': '盘瑶',

'golog': '果洛',
        'tumed': '土默',

        // ── 2026-05-28 新增：南部(根城)、萨曼(阿母城)、西域四政权 ──
        'saman': '萨曼',

        // ── 2026-05-28 新增：马蒙、古兹根、傣、泰沅、帕銮、罗斛 ──
        'dai': '傣族',
'taiyuan': '泰沅',
        'luohu': '罗斛',

        // ── 2026-05-28 新增：黑龙江流域民族/家族 ──


        'liren': '俚',

        // ── 2026-05-28 新增：岭、琼波、索伦、图瓦 ──
'gling': '玉树',
'suolun': '达斡',

        // ── 2026-05-28 新增：大隅(赤尾木城)、奄美(赤木名城) ──

        // ── 2026-05-28 新增：康区藏族土司/部落 ──
        // 🔴 [2026-11-04] 'dalung' 已并入甘丹颇章，旗面登记删除
        'gar_kham': '德格',
        'kongsa': '孔萨',

        // ── 2026-05-28 新增：波密(博窝) ──

        // ── 2026-05-28 新增：达擦(八宿宗/康区) ──
        // 🔴 [2026-11-04] 'daca' 已并入甘丹颇章，旗面登记删除

        // ── 2026-05-28 新增：景东(银生城/云南) ──

        // ── 2026-05-28 新增：霍尔(索宗/那曲) ──
        'hor': '霍尔',

        // 🔴 [2026-11-10 主人令「删除这个势力」] 'dong'（囊谦土司）已删，旗面登记删除

        // ── 2026-05-28 新增：白狼(巴塘宗/康区) ──
'bailang': '白狼',

'tiemuer': '帖木',
        'keerkezi': '柯尔',
        'yizhi': '邪马',   // 邪马台
        'duerbote': '杜尔',
        'kaerka': '喀尔',
'huihu': '回鹘',
        // 🔴 [2026-11-01] 甘州回鹘（河西回鹘）：登记表只登记旗号、值＝旗号（与 SANDBOX_DISPLAY_NAMES 一致）
'wuzhumuqin': '乌珠',
'zhadalan': '扎答',
        'zhuerqi': '主儿',
        'yumi': '扜弥',
        'xiye': '西夜',
    'panshu': 'RANDOM',   // 无主据点：灰布旗＋本据点文化图案
        // 🔴 [2026-10-24] 恢复 2026-10-23 归并时被并入占位势力的各家政权（旗面照常染色；起义势力不特殊处理）
        'qiufu': '裘甫',
        'chendiaoyan': '畲汉',
        'yezongliu': '处',
        'qianhui': '回',   // 🔴 [2026-10-28 势力改名「回军→回民」，旗号同步单字「回」]
        'miaomin': '苗',
        'zhongxiang': '楚',
        'yang_bozhou': '播',
        'she': '奢安',
        'tan_d': '土家',
        'wumeng': '越蛮',
        'boren': '都掌',
        'sou': '越嶲',
        'qiong': '邛谷',
        'dongzu': '侗',
        'shengmiao': '生苗',
        'buyi_d': '布依',
        'shuizu': '水',
        'haikou': '倭',
        'liuzhen': '六镇',
'you': '公孙',
        'galangdiba': '波密',
        'cuanshi': '爨',
'dianguo': '滇',
        'danluo': '耽罗',
'iga_d': '伊贺',
        'kaga_d': '加贺',
'date_d': '伊达',
        'otomo_d': '大友',
        'suwa_d': '诹访',
        'hui': '濊族',
        'wure': '兀惹',
        'sunite': '苏尼',
'bailian': '白莲',
'chimei': '赤眉',
'yiwu': '伊吾',

        'weiwuer': '乌第',
        'wensu': '温宿',
        'keerqin': '科尔',
        'xiangxiong': '象雄',
'zhaowu': '昭武',
        'ruoqiang': '婼羌',
        'qiemo': '且末',
        'weitou': '尉头',
        'qiepantuo': '护密',
        'eluoke': '鄂罗',
'ewenki': '鄂温',
'nanyue': '南越',
        'buriat': '布里',
'yanda': '白匈',
'kuman_oleshky': '库曼',
'konbaung': '贡榜',
'tianxiong': '魏博',
'huaixi': '淮',   // 2026-12-29 主人令：旗号改为单字「淮」
'han_xin': '韩',   // 韩王信（前205–前196）
'gengshi': '汉',   // 2026-11-09 刘玄复汉（国号汉）
'shierShijun': '使君',
'xishan': '西山',
'malla': '玛拉',
// 🔴 [2026-11-04 主人令「按历史修复」] 'shangdu'／'wistahm' 两个势力已删（非政权），旗面登记一并删除
'mihran': '米赫',
// 🔴 [2026-11-05 按A执行] 'dongyang'（会稽义军）已并入隋国，旗面登记删除
'xiwasi': '埃雷',
'mengguqieke': '门古',
'sumuroyi': '米沙',
        'yun': '允戎',
        'huangwang': '齐',
'yehe': '叶赫',
'wula': '乌拉',
'bayegu': '拔野',
        'ketagalan': '凯达',
'suke': '素可',
'gaochang': '高昌',
'chuyue': '处月',
        'baidi': '白狄',
        'huite': '辉特',
'zubu': '阻卜',
        'jiashi_d': '迦尸',
        'jiazini': '伽色',
'danmai': '丹麦',
        'xinbuli': '辛布',
'ruidian_si': '瑞典',
'kasidiliya': '卡斯',
'teluoyi': '特洛',
'dulan_d': '杜兰',
'xisi': '萨法',
'huluo': '呼罗',
        'fanyanna': '梵衍',
        'kepantuo': '渴盘',
'yangguan': '凉',
'xiliangjun': '凉',
        // ── 2026-06-19 新增：马尔吉亚纳·乌古斯 ──
        'kumoxi': '奚',
'shanshan': '鄯善',
'wuyue': '吴越',
        'minyue': '闽越',
'funan': '扶南',
'lancang': '澜沧',
'ahaomu': '阿萨',
'elunchunzu': '鄂伦',
'tajikezu': '塔吉',
'jingpozu': '景颇',
'xingwei': '兴威',
        'saerbadaer': '萨尔',
        'yilihanguo_d': '伊利',
        'wulaertu': '亚美',
'wulaertu_guo': '乌图',
'gelujiya': '格',
'bendou': '特拉',
        'bendou_d': '本都',
        'heti': '赫梯',
'fulijiya': '弗里',
        'ldiya': '吕底',
        'pajiama': '帕加',
        'luomu': '罗姆',
        'osman': '奥斯',
'baizanting': '拜占',
'yinduxila': '印希',

'asakaini': '阿西',

'sailiugu': '塞琉',
'womaya': '倭马',
        'xibolai': '以色',
        'aiji': '埃及',
'tuolemi': '托勒',
        'jialedi': '迦勒',
        'paermila': '帕尔',
'abasi': '阿拔',
        'xikesuosi': '喜克',
'yashu': '亚述',
        'midi': '米底',
'aqimeinide': '阿契',
'sashan': '萨珊',
        'ailan': '埃兰',
        'safawei_d': '萨朝',
'sumeier': '乌鲁',
        'ayoubu': '阿尤',
        'mamuluke': '马穆',
        // ── 2026-08-04 新增：奥斯若恩 @ 埃德萨 ──
        'aosiruowen': '若恩',
        'kesa': '可萨',
'aiaoniya': '爱奥',
        'jialatai': '加拉',
        'ansxi': '安息',
        'nabatai': '纳巴',
        'xike': '锡克',
        'deli': '德苏',
        'sur': '苏尔',   // 🔴 [2026-10-28 主人批立] 苏尔王朝（新势力，与 SandboxDisplayNames 同步）
        'mowoer': '莫卧',
        'jieri': '戒日',
'kongque': '孔雀',
        'mojietuo': '摩揭',
        'boluo': '波罗',
        'dedan': '德丹',
        'maidina': '拉希',
        'gulaishi': '古莱',
        'xiemian': '萨维',
        'salai': '诺盖',
        'buni': '迦太',
        'baojian_qishi': '宝剑',
        // ── 2026-08-04 新增：大波兰 @ 波兹南 ──
        // ── 2026-08-04 新增：斯洛博达 @ 哈尔科夫 ──
        // ── 2026-08-04 新增：野地 @ 沃罗涅日 ──
        'luosi': '罗斯',
        'meikelunbao': '文德',
'wende': '萨克',
        'pomeilaniya': '波美',
'mazhaer': '匈',
'mangsite': '芒斯',
        'bosiniya': '波黑',
'shengdian_qishi': '圣殿',
'yelusalengwg': '耶路',
'seleisi': '色雷',
        'maerta_qishi': '圣约',
        'aztec': '阿兹',
'inca': '印加',
        'maya': '玛雅',
        'mapuche': '马普',
        'muisca': '穆伊',
        'tupi': '图皮',
        'xibanya': '西',
'manding': '曼丁',
'ethiopia': '埃塞',
'zhagewei': '扎维',
        'adal': '阿达',
        'malacca': '满剌',
        'medang': '马打',
        'ternate': '特尔',
        'sulu': '苏禄',
        'gurjara': '瞿折',
        'suomunate': '索兰',
        'zhuluo': '朱罗',
        'sengjialuo': '僧伽',
        'pandiya': '潘地',
        'donggete': '东哥',
        'litaowan': '立',
        'bulabante': '班特',
        'kaernute': '卡尔',
        'xiongren': '匈人',
        'awaer': '瓦尔',
    'kushi': '库施',
    'aolisha': '东恒',
    'kanata': '维查',
    'adile': '比贾',   // 2026-11-09 同步正表（比贾普尔城）
    'yilisi': '埃利',
    'nuowei': '挪威',
    'keernuwaye': '康沃',
    'wuer': '乌尔',
    'jienei': '杰内',
    'kaabu': '卡布',
    'kano': '卡诺',
    'zazzau': '扎扎',
    'bornu': '博尔',
    'ayier': '阿伊',
    'banbala': '班巴',
'muwaxide': '穆瓦',
    'yilaka': '伊拉',
    'eluosi_diguo': '俄',
    'gualani': '瓜拉',
        'kelimiya': '热亚',
'kanan': '推罗',
'feilisidin': '非利',
'mallabhum': '末罗',
'vidin_tsardom': '维丁',
'samtskhe': '萨姆',
'tomara_gwalior': '托摩',
'qutb_shahi': '库特',
'minangkabau': '米南',
'tutul_xiu': '休族',
        'saierweiya': '拉什',
        'fulandesi': '阿图',
'tuomengde': '托蒙',
        'bolan': '波兰',
        'jileinaijia': '昔兰',
        'adiyabeina': '亚贝',
        'genji': '源',
        'dasaleiti': '达萨',
        'chamorro': '查莫',
        'dalriada': '达里',
        'dublin': '都林',   // 🔴 [2026-10-28 主人批立] 都柏林王国（新势力，与 SandboxDisplayNames 同步）
        'scotland': '苏',
        'chanka': '昌卡',
        'ouchi': '大内',
        'cueva': '库埃',
        'maynila': '马尼',
        'gujarat': '古苏',
        'arakan': '若开',
        'kosala': '拘萨',
        'kalinga': '羯陵',
        'anga': '鸯伽',
        'shunga': '巽伽',
        'antigonid': '安提',
'hou_han': '汉',
'yuan_shao': '袁',
'hou_jin': '晋',
'hou_zhao': '赵',
'da_yan': '大燕',   // 2026-11-09 同步正表（安禄山国号燕）
'hou_liang': '梁',
'han_zhao': '汉',
'dongjin': '晋',
'nan_liang': '梁',
'hou_qin': '秦',
'yiqu': '义渠',
'hou_zhou': '周',
'lvbu': '吕',
'chengjia': '成家',
'qianshu': '蜀',
'chuguo': '楚',
'xichu': '楚',   // 西楚
'liusong': '宋',
'nanqi': '齐',
'yangwu': '吴',
'nantang': '唐',
'machu': '楚',
'nanhan': '汉',
'nanping': '南平',  // 2026-11-21 南平（荆南）
'dachanghe': '长和',
'taifa_sevilla': '塞维',
'taifa_zaragoza': '萨戈',
'shensheng': '神罗',

'fangguozhen': '浙东',
'liang_shuofang': '梁',   // 2026-11-09 同步正表：萧铣国号梁（势力名「鸣凤」是年号）
'liangshidu': '梁',   // 2026-11-09 同步正表：梁师都国号梁（势力名「永隆」是年号）
'qianliang': '凉',
'liangzhou': '凉',
'dangchang_guo': '宕昌',
'sanada': '真田',
'tokugawa': '德川',
'amago': '尼子',
'shimazu': '岛津',
'mori': '毛利',
'uesugi': '上杉',
'takeda': '武田',
'toyotomi': '丰臣',
'utsunomiya': '宇都',
'nanchou': '南朝',
'nanbu_shi': '南部',
'shoni': '少弐',
'heishi': '平',
'imagawa': '今川',
'oda': '织田',
'hojo': '北条',
'mahan': '马韩',
'yuenan': '越',   // 2026-11-09 同步正表
    // 🔴 [2026-10-25 主人令「旗帜要按势力来，一个势力一个旗帜，不要重复」] 补登记缺旗势力（旗号＝SANDBOX_DISPLAY_NAMES）
        'aboerleiya': '阿尔',
        'aguelabu': '阿格',
        'alagong': '阿拉',
        'aquidan': '阿奎',
        'asikanani': '勃兰',
        'ayinu_ezo': '阿伊',
        'bafaliya': '巴伐',
        'baojiaer': '保加',
        'baojialiya': '保',
        'batawei': '巴塔',
        'boootiya': '底比',
        'bosi_puluosi': '博普',
        'boximiya': '波西',
        'luxitaniya': '卢西',
        'tuoerkete': '托尔',
        'yadian_gongguo': '雅公',
        'mayapan': '玛潘',
        'songhai': '桑海',
        'shahi': '沙希',
        'xisa': '西萨',
        'saadi_sultanate': '萨阿',
        'morea_despotate': '摩里',
        'thessalonica_kingdom': '塞萨',
        'khokhar': '科卡',
        'suiones': '斯维',
        'ante': '安特',
        'suweihui': '苏维',
        'yibiluliya': '伊比',
        'yicha': '伊察',
        'mengjiala': '孟加',
        'yili': '伊里',
        'daqiya': '达契',
        'qiajia': '卡扎',
        'arevaci': '阿雷',
        'epirus_despotate': '伊庇',
        'teotihuacan': '特奥',
        'salakanagara': '萨拉',
        'helvetii': '赫尔',
        'hussites': '胡斯',
        'cherusci': '切鲁',
        'rashtrakuta': '拉什',
        'andean_rebellion': '安起',
        'abkhazia_kingdom': '阿布',
        'mac_dynasty': '莫氏',
        'restored_hanthawaddy': '复汉',
                // 🔴 [2026-11-09 主人令「建州女真和大清势力合并」] 'jianzhou' 旗面登记删除（势力并入 manzhou_d，旗号「清」）
        'bashkir': '巴什',
        'drevlians': '德列',
        'marcomanni': '马科',
        'caledonia': '喀里',
        'goths_migration': '哥特',
        'syracuse': '叙拉',
        'hamdanid': '哈姆',
        'wiman_joseon': '卫',   // 🔴 [2026-11-09 主人令「改成卫」] 旗号不许用人名（原「卫满」＝武将名）
        'gusiluo': '唃厮',
        'old_saxons': '古撒',
        'alamanni': '阿勒',
        'taifa_toledo': '托泰',
        'florence': '佛罗',
        'tuitonga': '汤加',
        'rapanui': '拉帕',
        'later_baekje': '后百',
        'arverni': '阿维',
        'aksum': '阿克',
        'milan_duchy': '米兰',
        'lombard_league': '伦联',
        'cilicia_armenia': '奇里',
        'armenia_arsacid': '亚萨',
        'armenia_artaxiad': '大亚',
        'syunik_bek': '休尼',
        'northumbria': '诺森',
        'wessex': '威塞',
        'subroman_britain': '布立',
        'xinmeiliyan': '辛梅',
        'aixini': '爱西',
        'taluma': '塔鲁',
        'lugii': '卢吉',
        'bulietani': '布列',
        'damolaweiya': '摩拉',
        'daniebo': '斯摩',
        'didi': '佛兰',
        'falanji': '弗兰',
        'xifalanji': '西法',  // 2026-11-21 西法兰克
        'dongfalanji': '东法', // 2026-11-21 东法兰克
        'koln': '科隆',   // 🔴 [2026-10-28 主人批立] 科隆大主教区（新势力，与 SandboxDisplayNames 同步）
        'gaolu': '法',
        'gesake': '哥萨',
        'guanche': '关切',
        'habusibao': '哈布',
        'hamade': '哈马',
        'hansa': '汉萨',
        'vitalien': '粮',
        'gaekwad': '盖',
        'jialixiya': '哈尔',
        'jiatailuoniya': '加泰',
        'jinzhang': '金帐',
        'kelite': '威共',
        'lagoniya': '斯巴',
        'lagusa': '拉古',
        'leangongguo': '莱昂',
        'luoma_diguo': '罗马',   // 🔴 [2026-11-09 主人令「罗马不要用大秦。罗马不是符号吗」] 罗马挂符号旗 EAGLE（军团鹰），旗面不画字 → 旗号恢复「罗马」（11-01「改大秦」那条前提对符号旗不成立，已撤）
        'maixiya': '麦西',
        'moerdaweiya': '摩尔',
        'mulabite': '穆拉',
        'malin': '马林',   // 🔴 [2026-10-28 主人批修] 马林王朝（新势力，与 SandboxDisplayNames 同步）
        'nasier': '格拉',
        'ouka': '梁赞',
        'peilieya_gongguo': '佩列',
        'piketai': '皮克',
        'pufaerci': '普法',
        'puluowangsi': '普罗',
        'pusikefu_gongheguo': '普斯',
        'qiernigeweifu_gongguo': '切尔',
        'ruishi': '瑞士',
        'safuyi': '萨伏',
        'shiwaben': '施瓦',
        'suzidaer': '苏兹',
        'talanduo': '塔兰',
        'teweier_gongguo': '特维',
        'tiaodun_qishi': '条顿',
        'weijing_york': '约维',
        'xideweina': '波洛',
        'xierhe': '锡尔',
        'xigete': '哥特',
        'xila': '雅典',
        'xixiliwangguo': '西西',
        'yidelisi': '伊德',
        'yinggelan': '英',
        'yipilusi': '伊庇',
        'zhayan': '扎亚',
        'wu_han': '吴',   // 汉初吴国（刘濞，前195–前154，都广陵）
        'qi_zhangbu': '齐',   // 张步齐（临淄割据，23–29）
        'wangdaer': '汪达',   // 汪达尔—阿兰王国（439 迦太基–534 拜占庭灭）
        'kesaiya': '科塞',   // 科塞亚部族（扎格罗斯山，前4世纪抗亚历山大）
        'muxikani': '穆西',   // 穆西卡尼部族（印度河下游，前4世纪）
        'houmojietuo': '摩揭',   // 摩揭陀·普那伐摩（7世纪初）
        'sumo': '苏摩',   // 苏摩国（孟加拉 Suhma，前6世纪）
        'gushu': '蜀',   // 蜀国·开明王朝（前4世纪–前316 秦灭）
        'gaoda': '高达',   // 高达王国（设赏迦，约590–626）
        'kelite_amier': '克特',   // 克里特埃米尔国（约824–961）
        'kelimiya_han': '克米',   // 克里米亚汗国（1441–1783）
        'guzigan': '古兹',   // 古兹甘·法里贡王朝（9–11世纪初）
        'bahemani': '巴赫',   // 巴赫曼尼苏丹国（德干，1347–1527）
        'halapengcai': '哈利',   // 哈利奔猜王国（泰北孟族，约750–1292）
        'dongchahatai': '察合',   // 东察合台汗国（蒙兀儿斯坦，1347–1680）
        'buhala': '布哈',   // 布哈拉埃米尔国（曼吉特，1785–1920）
        'biluzhi': '俾路',   // 俾路支·林德部落联盟（1480–1533）
        'bonape': '波纳',   // 波纳佩·绍德勒王朝（南马都尔，约1200–1628）
        'xiaweiyi': '夏威',   // 夏威夷王国（1795–1893）
        'yidali_hre': '比安',   // 意大利王国（神圣罗马，962–1801）
        'dai_chenxi': '代',
        'yan_luwan': '燕',
        'huainan': '淮',   // 2026-12-29 主人令：旗号改为单字「淮」
        'tongma': '铜马',
        'wanglang_han': '汉',
        'liuyong_liang': '梁',
        'yan_pengchong': '燕',
        'shuoning': '朔宁',
        'zhangfeng_jun': '无上',
        'canlang_qiang': '参狼',
        'zhong_qiang': '钟羌',
        'qiedong_qiang': '且冻',
        'baima_di': '白马',
        'zhongjia': '仲家',
        'guanzhong_jun': '关中',
        'hanning': '汉宁',
        'qiwanyian_jun': '氐羌',
        'zhaowang_lun': '赵王',
        'chengdu_ying': '成都',
        'hejian_yong': '河间',
        'jinzhun_jun': '汉',
        'fanya_jun': '谯坞',
        'shilang_jun': '河东',
        'murong_ren': '平郭',
        'duanqi': '齐',
        'fuliu_jun': '秦',
        'hou_liang_lv': '凉',
        'zhaiwei': '魏',
        'sunen_jun': '天师',
        'qiaoshu': '蜀',
        'beiyan': '燕',
        'gaiwu_jun': '天台',
        'xiangzhou_jun': '蜀公',
        'bingzhou_jun': '汉王',
        'yangxuangan_jun': '楚公',
        'wagang': '魏',
        'xue_qin': '秦',
        'yuwen_xu': '许',
        'wang_zheng': '郑',
        'dingyang': '定杨',
        'fusong': '宋',
        'lihuaiguang_jun': '朔方',
        'ziqing': '淄青',
        'chengde': '成德',
        'henghai': '横海',
        'zhao_yi': '昭义',
        'luomen_tubo': '洛门',
        'lulong': '卢龙',
        'jieyan': '燕',
        'yichang': '义昌',
        'pinglu_wang': '平卢',
        'qi_li': '岐',
        'hou_tang': '唐',
        'yiwu_jun': '义武',
        'hou_shu': '蜀',
        'lishouzhen_jun': '秦',
        'wuping': '武平',
        'xingguo_jun': '兴军',
        'liugubu': '六谷',
        'songjiang_jun': '梁山',
        'liu_qi': '齐',
        'helin_hanting': '和林',
        'ogedei': '窝阔',
        'dongdao_zongwang': '东道',
        'shangdu_jun': '上都',
        'hansong': '宋',
        'xuzhou_hongjin': '红巾',
        'dayu_ho': '胡',
        'yongxiebu': '永谢',
        'asai': '浅井',
        'akechi': '明智',
        'bobai_jun': '镇兵',
        'nikan_wailan': '图伦',
        'numidia': '努米',
        'vaccaei': '瓦凯',
        'pompeians': '元老',
        'antonians': '东方',
        'liberators': '共和',
        'atropatene': '阿特',
        'bastarnae': '巴斯',
        'aquitani': '阿基',
        'camunni': '卡穆',
        'cantabri': '坎塔',
        'sicambri': '西坎',
        'raeti': '雷蒂',
        'pannonii': '潘诺',
        'hatra': '哈特',
        'juthungi': '尤图',
        'ricimer_jun': '权臣',
        'alans': '阿兰',
        'soissons': '苏瓦',
        'tirmidh_musa': '怛蜜',
        'bukhara_sogd': '粟布',
        'shuman_guo': '舒曼',
        'fergana_aleda': '拔汗',
        'friuli': '弗留',
        'veleti': '维莱',
        'paulicians': '保罗',
        'malatya': '马蒂',
        'east_anglia': '东盎',
        'fatimids': '绿衣',
        'zirids': '齐里',
        'kakuyids': '卡库',
        'normandy': '诺曼',
        'brionne': '布奥',
        'gwynedd': '圭内',
        'antioch_principality': '安条',
        'nizari': '木剌',
        'jacquerie': '扎克',
        'liege': '列日',
        'lezhe': '莱什',
        'bactria': '大夏',
        'dayueshi': '月氏',
        'kangju': '康居',
        'aitolia': '埃托',
        'achaea': '亚该',
        'emesa': '埃梅',
        'tbilisi_emirate': '第比',
        'hafsids': '哈夫',
        'lorraine': '洛林',
        'nan_xiongnu': '匈奴',
        'shifa_rouran': '示发',
        'maoyi': '茂宜',
    // 中国史段补登：先秦国、卿族及汉末地方军。
    'cai_guo': '蔡',
    'ju_guo': '莒',
    'cao_guo': '曹',
    'qi_guo_chunqiu': '杞',
    'tan_guo': '郯',
    'zheng_guo': '郑',
    'wuzhong': '无终',
    'baiyue': '百越',
    'fan_shi': '范',
    'zhonghang_shi': '中行',
    'gumo': '姑墨',
    'zhenggong_jun': '山君',
    'suling_jun': '铁徒',
    'qinfeng_chu': '楚黎',
    'lufang_han': '汉',
    'dengfeng_jun': '淯阳',
    'dongxian_jun': '海西',
    'pangmeng_jun': '庞',
    'zhangying_jun': '广陵',
    'chenjing_jun': '陈留',
    'zhuda_jun': '居风',
    'buyang_jun': '长零',
    'hulan_jun': '桂阳',
    'xuchang_yijun': '阳明',
    'lianglong_jun': '乌浒',
    'yizhou_mu': '刘',
    'liuyao_jun': '刘',
    'nanzhong_yijun': '南中',
    'jiuzhen_yijun': '九真',
    'jiaozhi_yijun': '吕',
    'pisha': '毗沙',
    'linyi': '林邑',
    'wuge': '吴哥',
    'mosike_gongguo': '莫斯',
    'pulushi': '普鲁',
    'nansong': '宋',
    'putaoya_diguo': '葡',
    'bobang': '波旁',
    'dabuliedian': '英',
    'xishu_meizhou': '西美',
    'xishu_dongyin': '西印',
    'helan_dongyin': '荷印',
    'helan_xiyin': '荷西',
    'yingshu_yindu': '英印',
    'yingshu_meizhou': '英美',
    'fashu_meizhou': '法美',
    'faguo_dongyin': '法印',
    'ruidian_diguo': '瑞典',
    'sakexun': '撒克',
    'jifu_luosi': '基辅',
    'danren': '丹人',
    'danmai_nuowei': '丹挪',
    'kartli_kakheti': '卡特',
    'bolan_gongguo': '波兰',
    'bolan_litaowan': '波立',
    'mazhaer_buluo': '马扎',
    'malta_qishi': '马耳',
    'kasidiliya_boguo': '卡斯',
    'wagadu': '瓦加',
    'yarlung': '雅砻',
    'menggu_wushi': '蒙兀',
    'saxony_electorate': '萨选',
    'litaowan_buzu': '立部',
    'peiteng_yicha': '佩滕',
    'tikal': '蒂卡',
    'gente': '根特',
    'zhanmusi_dang': '詹党',
    'boximiya_banglian': '波邦',
    'dong_xiongyali': '东匈',
    'luomaniya': '罗涅',
    'laqiweiwu': '拉齐',
    'sibolaituo': '斯波',
};

    // [DYNAMIC REFACTOR] Removed factionFlagTextMap to dynamically generate all texts
    private static readonly factionFlagTextMap: { [key: string]: string } = {};

    // Cache for processed images (Blob URLs / Data URLs)
    private static processedFlagCache: Map<string, string> = new Map();
    /**
     * 🔴 [2026-10-24] 旗号文字按**据点建筑文化**取时代名后的变体登记（factionId → 该势力生成过的文字缓存键）。
     * 原实现一个势力只有一个文字变体（`dynamic_text_${factionId}_w|b`），现在同一势力不同建筑文化的据点
     * 各有一套（`dynamic_text_${factionId}@${buildingStyle}_w|b`）；换时代/换色失效时要连同这些一起清。
     */
    private static flagTextVariantKeys: Map<string, Set<string>> = new Map();
    /** 旗帜中心区域平均亮度缓存 (0-255). 用于黑/白字自适应选择. */
    private static flagLumCache: Map<string, number> = new Map();

    private static computeLumFromHex(hex: string): number {
        const rgb = this.hexToRgb(hex);
        if (!rgb) return 160;
        return 0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b;
    }

    /** 优先读缓存；否则从固定色或 FactionManager 推算（开局即可用）. */
    private static resolveFlagLum(factionId: string): number {
        const cached = this.flagLumCache.get(factionId);
        if (cached !== undefined) return cached;

        const lum = this.computeLumFromHex(this.resolveFactionDisplayColor(factionId));
        this.flagLumCache.set(factionId, lum);
        return lum;
    }

    /**
     * 旗号汉字用白字还是黑字（AGENTS.md §10.2.1）。
     * true  → 白字 + 黑边（深旗，lum < FLAG_TEXT_LUM_THRESHOLD）
     * false → 黑字 + 白边（浅旗，lum ≥ FLAG_TEXT_LUM_THRESHOLD）
     */
    private static resolveFlagTextIsDark(factionId: string): boolean {
        if (FLAG_TEXT_BLACK_STYLE_FACTIONS.has(factionId)) {
            return false;
        }
        if (FLAG_TEXT_WHITE_STYLE_FACTIONS.has(factionId)) {
            return true;
        }
        return this.resolveFlagLum(factionId) < FLAG_TEXT_LUM_THRESHOLD;
    }

    public static invalidateFlagTextCache(factionId: string): void {
        this.processedFlagCache.delete(`dynamic_text_${factionId}`);
        this.processedFlagCache.delete(`dynamic_text_${factionId}_w`);
        this.processedFlagCache.delete(`dynamic_text_${factionId}_b`);
        // 🔴 [2026-10-24] 据点级时代名变体（同一势力不同建筑风格各一套）一并清掉
        const variants = this.flagTextVariantKeys.get(factionId);
        if (variants) {
            for (const key of variants) this.processedFlagCache.delete(key);
            this.flagTextVariantKeys.delete(factionId);
        }
    }
    private static flagsLoaded = false;
    private static loadingPromise: Promise<void> | null = null;
    private static flagProcessingPromises = new Map<string, Promise<void>>();
    private static factionFlagReadyCallbacks = new Map<string, Set<() => void>>();
    /** 领土重绘进行中时，后台旗号批次让出主线程 */
    private static territoryWorkActive = false;
    private static chromaScheduleMode: ChromaScheduleMode = 'boot';
    private static bootCityList: Array<{ lat: number; lng: number; factionId: string }> = [];
    private static deferredFactionQueue: string[] = [];
    private static onDemandFactionQueue: string[] = [];
    private static backgroundDrainActive = false;
    private static backgroundDrainPromise: Promise<void> | null = null;
    private static backgroundDrainResolve: (() => void) | null = null;
    private static lastMapInteractionAt = 0;
    private static readonly MAP_INTERACTION_PAUSE_MS = 3000;
    /** 首次拖图前不处理 deferred 队列（仅视口 onDemand + 占位旗） */
    private static deferredDrainUnlocked = false;
    /** 镜头跟随军团：该势力旗号插队到 onDemand 队列最前 */
    private static followPriorityFactionId: string | null = null;
    /** 是不是无主据点（数据语义 RebelFaction.ts ＋ `factionFlagMap` 登记 'RANDOM'）：不染势力色，不写字，只贴文化图案 */
    public static isBlankRebelFlagFaction(factionId: string | null | undefined): boolean {
        if (!factionId) return false;
        return isBlankRebelFaction(factionId) || this.factionFlagMap[factionId] === 'RANDOM';
    }

    /**
     * 🔴 [2026-11-20 主人令「把叛军删除，不设置叛军势力」「前550年，所有没有势力的据点，看文化，用文化旗帜」]
     *
     * 没有势力的据点（`panshu` 只剩「无主」这一层内部标记，FACTIONS 里已无「叛军」这一势力）
     * 一律走**文化旗帜兜底** —— 不挂势力色的中立旗面 ＋ 该据点建筑文化的文化符号
     * （文案层见 `resolveFlagTextSpec`，旗面 CSS 见 `ensureCultureFallbackFlagCss`）。
     */
    public static isCultureFallbackFlag(factionId: string | null | undefined): boolean {
        return this.isBlankRebelFlagFaction(factionId);
    }

    /** 据点旗面的样式类：势力旗；无主据点、武将不在场的势力再叠一个本据点文化的文化旗 */
    public static cityFlagClass(factionId: string, buildingStyle?: string): string {
        const own = `flag-faction-${factionId}`;
        if (!this.isBlankRebelFlagFaction(factionId) && !isFactionIdle(factionId)) return own;
        const culture = buildingStyle ?? getFactionCultureAt(factionId, undefined);
        if (!culture) return own;
        this.requestCultureFlag(culture);
        return `${own} flag-culture-${culture}`;
    }

    /** 文化旗（文化旗形 × 文化旗色），用到才染，每种文化只染一次 */
    private static readonly cultureFlags = new Map<string, string>();
    private static requestCultureFlag(culture: string): void {
        if (this.cultureFlags.has(culture)) return;
        this.cultureFlags.set(culture, '');
        void dyeFlagCloth(flagShapeOfCulture(culture), CULTURE_FLAG_COLOR[culture] ?? NEUTRAL_FLAG_COLOR).then((url) => {
            this.cultureFlags.set(culture, url);
            setCultureFlagStyleRule(culture, url);
        }, (e) => {
            this.cultureFlags.delete(culture);
            console.error(`[CityAssetManager] 文化旗没染出来：${culture}`, e);
        });
    }

    /** 文化图案（透明底）：深旗用白边、浅旗用黑边 */
    private static cultureEmblemPath(file: string, culture: string | undefined): string {
        const dark = this.computeLumFromHex(CULTURE_FLAG_COLOR[culture ?? ''] ?? NEUTRAL_FLAG_COLOR) < FLAG_TEXT_LUM_THRESHOLD;
        return `/culture-emblems/faction/${file}_${dark ? 'w' : 'b'}.png`;
    }

    public static setTerritoryWorkActive(active: boolean): void {
        CityAssetManager.territoryWorkActive = active;
    }

    public static isTerritoryWorkActive(): boolean {
        return CityAssetManager.territoryWorkActive;
    }

    /** GameApp 启动时注册，供视口内势力按需染色 */
    public static registerFlagCities(
        cities: Array<{ lat: number; lng: number; factionId: string; region?: string }>,
    ): void {
        this.bootCityList = cities.map((c) => ({
            lat: c.lat,
            lng: c.lng,
            factionId: c.factionId,
        }));
    }

    /**
     * 镜头选中跟随军团时调用：该军团所属势力旗号优先染色（西秦「兰」/皋兰等）。
     * factionId 为 null 时清除跟随优先。
     */
    public static prioritizeFollowedFaction(factionId: string | null): void {
        this.followPriorityFactionId = factionId;
        if (factionId && this.needsFactionTint(factionId)) {
            this.deferredFactionQueue = this.deferredFactionQueue.filter((id) => id !== factionId);
            this.bumpOnDemandFactionToFront(factionId);
        }
        this.scheduleBackgroundDrain();
    }

    /** 地图拖动/缩放时调用，暂停后台批量并优先染视口内势力 */
    public static notifyMapInteraction(): void {
        this.lastMapInteractionAt = performance.now();
        this.enqueueFactionsInMapView();
        this.scheduleBackgroundDrain();
    }

    /**
     * 🔴 [2026-10-26 主人报「这么多这种问题，请修复」]
     * 大量据点旗长期停在「已抠绿、未染色」的中性占位：旗布是透明的，画面上只剩旗杆和旗号文字，
     * 看上去就是「旗帜没有色」。
     *
     * 视口批量（`notifyMapInteraction`）依赖 moveend 节流 + 开局快照，容易漏；这里给**据点渲染**加一道兜底：
     * 任何被画出来的据点，只要它所属势力的旗号还没染色，就立即插队染色（幂等：队列去重、已染色直接返回）。
     */
    public static requestFactionFlagTint(factionId: string | null | undefined): void {
        if (!factionId) return;
        if (!this.needsFactionTint(factionId)) return;
        void this.ensureFactionFlag(factionId);
    }

    /** 用户首次拖图：解锁全图 deferred 旗号染色 */
    public static unlockDeferredFlagDrain(): void {
        if (this.deferredDrainUnlocked) return;
        this.deferredDrainUnlocked = true;
        gameLog(
            'startup',
            `🚩 [CityAssetManager] 用户已拖图，开始后台染 deferred 旗号（${this.deferredFactionQueue.length} 个待处理）`,
        );
        this.scheduleBackgroundDrain();
    }

    /** 地图就绪：视口内势力先抠绿+染色（含固定色），再后台处理其余 */
    public static async onBootMapReady(): Promise<void> {
        // [PERF 2026-07-20] 启动不再 await 视口旗批量染色。
        // 全屏视口可含 24+ 势力：串行逐面 fetch/染色与地图渲染长任务(399 个/78 秒)互相排队,
        // 实测把启动拖到 89 秒——而真实像素工作只有 2.4 秒,其余全是等。
        // enqueueFactionsInMapView 已把同一批势力塞进 onDemand 队列,scheduleBackgroundDrain
        // 优先消化视口旗(不受地图移动暂停影响)：旗先显示占位、随后逐面上色,启动即刻放行。
        // 小视口(1 面旗)本来就 3.5 秒,不受影响;大视口从 89 秒回到 ~10 秒。
        this.enqueueFactionsInMapView();
        this.scheduleBackgroundDrain();
    }

    /** 启动前：势力入 deferred 队列，不 chroma、不 drain（等地图/拖图） */
    public static prepareDeferredFlagQueue(allFactions: string[]): void {
        for (const id of allFactions) this.enqueueDeferredFaction(id);
        this.loadingPromise = Promise.resolve();
        gameLog(
            'startup',
            `🚩 [CityAssetManager] 旗号 deferred=${this.deferredFactionQueue.length}（视口按需 + 首次拖图后后台）`,
        );
    }

    /**
     * 🔴 [PERF 2026-10-26 主人令「战略地图卡」] 视口内势力收集：**不得逐帧分配**。
     *
     * 为什么改：`GameAppMapListeners` 把 `notifyMapInteraction` 挂在 Leaflet 的 `move` 上，
     *    而 `move` 在**跟拍/拖动/缩放的每一帧**都触发。原实现每次调用：
     *      `getCities()`（拷贝 1082 条）→ `.filter()` → `.map()`（新造 1082 个 `{lat,lng,factionId}`）
     *      → 再对每座城 `bounds.contains([lat, lng])`（每座城新造 1 个数组 + 1 个 LatLng）。
     *    一次 ≈ 4000+ 个临时对象、约 150~250KB；跟拍 60fps 就是 **9~15MB/s 的纯垃圾**。
     *    2026-10-26 分配采样实测：`collectFactionIdsInMapView` 占 287MB/25s，配套 major GC 约 295MB/次、
     *    单次停顿 780ms（掉帧现场里各子系统计时合计只有 17ms → 停顿发生在帧与帧之间，即 GC）。
     *
     * 改法：直接按下标遍历实时城池，用**数值边界**判定（复刻 Leaflet `LatLngBounds.contains` 的跨 180° 语义），
     *    全程不 new 对象、不 new 数组；`getCities()` 那份拷贝（1082 条引用 ≈ 8.6KB）由调用方 4Hz 节流吸收。
     *    收集口径不变：仍用 CityManager 的**当前城归属**（不用开局快照），拿不到实时城池时才退回启动快照。
     */
    private static collectFactionIdsInMapView(): string[] {
        const map = (window as any).game?.map?.getLeafletMap?.() as
            | {
                getBounds: () => {
                    getSouth: () => number;
                    getNorth: () => number;
                    getWest: () => number;
                    getEast: () => number;
                };
            }
            | undefined;
        if (!map) return [];
        const bounds = map.getBounds();
        const south = bounds.getSouth();
        const north = bounds.getNorth();
        const west = bounds.getWest();
        const east = bounds.getEast();
        const crossesAntimeridian = west > east;
        const cm = (window as any).game?.cityManager as
            | { getCities?: () => Array<{ latitude?: number; longitude?: number; factionId?: string }> }
            | undefined;
        const liveCities = cm?.getCities?.() ?? [];
        const found = new Set<string>();
        const ids: string[] = [];
        const inLngRange = (lng: number): boolean =>
            crossesAntimeridian ? lng >= west || lng <= east : lng >= west && lng <= east;
        for (let i = 0; i < liveCities.length; i += 1) {
            const city = liveCities[i];
            const lat = city?.latitude;
            const lng = city?.longitude;
            const factionId = city?.factionId;
            if (typeof lat !== 'number' || typeof lng !== 'number' || !factionId) continue;
            if (lat < south || lat > north) continue;
            if (!inLngRange(lng)) continue;
            if (found.has(factionId)) continue;
            found.add(factionId);
            ids.push(factionId);
        }
        if (liveCities.length > 0) return ids;
        // 拿不到实时城池（编辑器 / 开局早期）→ 退回启动快照
        for (let i = 0; i < this.bootCityList.length; i += 1) {
            const city = this.bootCityList[i];
            if (city.lat < south || city.lat > north) continue;
            if (!inLngRange(city.lng)) continue;
            if (found.has(city.factionId)) continue;
            found.add(city.factionId);
            ids.push(city.factionId);
        }
        return ids;
    }

    // [2026-07-20 删] preloadViewportFactionFlags：曾在启动时 await 批量染视口旗,
    // 是 89 秒慢启动主因;视口旗现走 enqueueFactionsInMapView → onDemand 队列后台上色。

    private static shouldPauseBackgroundDrain(): boolean {
        if (document.hidden) return false;
        const game = (window as any).game;
        const ts = game?.timeSystem;
        if (!ts || typeof ts.isGamePaused !== 'function') return false;
        if (ts.isGamePaused()) return false;
        return this.mapInteractionPauseRemainingMs() > 0;
    }

    private static mapInteractionPauseRemainingMs(): number {
        if (this.lastMapInteractionAt <= 0) return 0;
        return Math.max(0, this.MAP_INTERACTION_PAUSE_MS - (performance.now() - this.lastMapInteractionAt));
    }

    private static needsFactionTint(factionId: string): boolean {
        // 无主据点不染势力色
        if (!factionId || this.isBlankRebelFlagFaction(factionId)) return false;
        return (
            !this.processedFlagCache.has(factionId) ||
            this.placeholderFactionIds.has(factionId)
        );
    }

    private static enqueueDeferredFaction(factionId: string): void {
        if (!this.needsFactionTint(factionId)) return;
        if (
            this.deferredFactionQueue.includes(factionId) ||
            this.onDemandFactionQueue.includes(factionId)
        ) {
            return;
        }
        this.deferredFactionQueue.push(factionId);
    }

    private static bumpOnDemandFactionToFront(factionId: string): void {
        this.onDemandFactionQueue = this.onDemandFactionQueue.filter((id) => id !== factionId);
        this.onDemandFactionQueue.unshift(factionId);
    }

    private static enqueueOnDemandFaction(factionId: string): void {
        if (!this.needsFactionTint(factionId)) return;
        this.deferredFactionQueue = this.deferredFactionQueue.filter((id) => id !== factionId);
        if (factionId === this.followPriorityFactionId) {
            this.bumpOnDemandFactionToFront(factionId);
        } else if (!this.onDemandFactionQueue.includes(factionId)) {
            this.onDemandFactionQueue.push(factionId);
        }
        this.scheduleBackgroundDrain();
    }

    /**
     * 🔴 [PERF 2026-10-26] 视口扫描节流到 **4Hz**。
     *
     * `notifyMapInteraction` 挂在 Leaflet 的 `move` 上（跟拍时每帧一次），而染色队列本身幂等、
     * 后台染色是异步的 —— 每帧扫 1082 座城纯属重复劳动。这里只节流「视口扫描」；
     * `lastMapInteractionAt`（后台批量暂停时长）仍在 `notifyMapInteraction` 里逐帧刷新，语义不变。
     * 尾扫兜底：被节流时补一个定时器，镜头停下后 250ms 内必定再扫一次最终视口，不会漏势力。
     */
    private static readonly VIEWPORT_SCAN_MIN_INTERVAL_MS = 250;
    private static lastViewportScanAt = 0;
    private static viewportScanTimer: ReturnType<typeof setTimeout> | null = null;

    private static enqueueFactionsInMapView(): void {
        const wait = this.VIEWPORT_SCAN_MIN_INTERVAL_MS - (performance.now() - this.lastViewportScanAt);
        if (wait > 0) {
            if (this.viewportScanTimer === null) {
                this.viewportScanTimer = setTimeout(() => {
                    this.viewportScanTimer = null;
                    this.enqueueFactionsInMapViewNow();
                }, wait);
            }
            return;
        }
        this.enqueueFactionsInMapViewNow();
    }

    private static enqueueFactionsInMapViewNow(): void {
        this.lastViewportScanAt = performance.now();
        for (const factionId of this.collectFactionIdsInMapView()) {
            this.enqueueOnDemandFaction(factionId);
        }
    }

    private static dequeueNextBackgroundFaction(): { id: string; mode: ChromaScheduleMode } | null {
        const followId = this.followPriorityFactionId;
        if (followId && this.needsFactionTint(followId)) {
            return { id: followId, mode: 'onDemand' };
        }
        const onDemand = this.onDemandFactionQueue.shift();
        if (onDemand) return { id: onDemand, mode: 'onDemand' };
        while (this.deferredFactionQueue.length > 0) {
            const id = this.deferredFactionQueue.shift()!;
            if (this.needsFactionTint(id)) return { id, mode: 'background' };
        }
        return null;
    }

    private static scheduleBackgroundDrain(): void {
        if (this.backgroundDrainActive) return;
        this.backgroundDrainActive = true;
        const step = () => {
            // 战术画面不使用战略地图旗面，保留队列，退场后继续补载。
            if (this.isTacticalSceneActive()) { setTimeout(step, 250); return; }
            const next = this.dequeueNextBackgroundFaction();
            if (!next) {
                this.backgroundDrainActive = false;
                this.flagsLoaded = true;
                this.backgroundDrainResolve?.();
                this.backgroundDrainResolve = null;
                this.backgroundDrainPromise = null;
                gameLog('startup', '🚩 [CityAssetManager] Background flag drain complete');
                return;
            }
            if (next.mode === 'background' && !this.deferredDrainUnlocked) {
                this.deferredFactionQueue.unshift(next.id);
                this.backgroundDrainActive = false;
                return;
            }
            // 地图移动期间只暂停全图扫尾（background），视口 onDemand 不暂停——
            // 镜头跟随军团时持续触发 move → pauseMs 永远 > 0，若也暂停 onDemand 则视口陌生势力旗帜永远刷不到。
            if (next.mode === 'background') {
                const pauseMs = this.mapInteractionPauseRemainingMs();
                if (pauseMs > 0) {
                    this.deferredFactionQueue.unshift(next.id);
                    setTimeout(step, Math.min(pauseMs + 50, this.MAP_INTERACTION_PAUSE_MS));
                    return;
                }
            }
            if (next.mode === 'background' && this.shouldPauseBackgroundDrain()) {
                this.deferredFactionQueue.unshift(next.id);
                setTimeout(step, this.MAP_INTERACTION_PAUSE_MS);
                return;
            }
            this.chromaScheduleMode = next.mode;
            const t0 = performance.now();
            const metricKey =
                next.mode === 'onDemand' ? 'flagLoadOnDemand' : 'flagLoadBg';
            void this.processStandardFaction(next.id)
                .catch((e) => console.error('[CityAssetManager] background flag', e))
                .finally(() => {
                    PerformanceMonitor.getInstance().noteAsyncWork(
                        metricKey,
                        performance.now() - t0,
                    );
                    CityAssetManager.scheduleChromaWorkStep(step);
                });
        };
        CityAssetManager.scheduleChromaWorkStep(step);
    }

    /**
     * [PERF 2026-07-19] 不受后台标签页节流的让步。
     * setTimeout/rIC 在后台或失焦窗口被 Chrome 钳到 ≥1 秒一次；MessageChannel 不受该限制。
     */
    private static macroYield(): Promise<void> {
        return new Promise((resolve) => {
            const ch = new MessageChannel();
            ch.port1.onmessage = () => {
                ch.port1.close();
                ch.port2.close();
                resolve();
            };
            ch.port2.postMessage(0);
        });
    }

    private static lastYieldAt = 0;
    /** 让步预算：累计工作满这么久才让一次（单面旗染色实测 ~7ms） */
    private static readonly YIELD_BUDGET_MS = 24;

    /**
     * [PERF 2026-07-19] 改为「按时间预算让步」。
     * 旧版每染一面旗就 setTimeout(0) 让步一次，后台标签页被钳成 1 秒/面 →
     * 视口 70 面旗吃掉 70 秒启动（实际像素工作仅 ~7ms/面）。
     * 现在只在累计工作超预算时才让步，且走 MessageChannel 不吃节流。
     */
    private static yieldSchedulingSlice(preferIdle: boolean): Promise<void> {
        if (document.hidden) return Promise.resolve();
        const now = performance.now();
        if (now - CityAssetManager.lastYieldAt < CityAssetManager.YIELD_BUDGET_MS) {
            return Promise.resolve();
        }
        CityAssetManager.lastYieldAt = now;
        if (preferIdle && CityAssetManager.territoryWorkActive) {
            return CityAssetManager.yieldIdle(100);
        }
        if (preferIdle && typeof requestIdleCallback !== 'undefined') {
            return new Promise((resolve) => {
                requestIdleCallback(() => resolve(), { timeout: 80 });
            });
        }
        return CityAssetManager.macroYield();
    }

    private static yieldIdle(timeoutMs: number): Promise<void> {
        if (typeof requestIdleCallback !== 'undefined') {
            return new Promise((resolve) => {
                requestIdleCallback(() => resolve(), { timeout: timeoutMs });
            });
        }
        return new Promise((resolve) => setTimeout(resolve, 16));
    }

    /** 洛阳 zoom=9 开局中心（地图未就绪时 fallback 矩形，优先用 Leaflet getBounds） */
    private static readonly BOOT_MAP_CENTER = { lat: 34.62, lng: 112.45 };
    private static readonly BOOT_VIEW_RADIUS_LAT = 1.35;
    private static readonly BOOT_VIEW_RADIUS_LNG = 1.62;

    /** 灰布旗，五种旗形各一面：还没染好色的势力先用它 */
    private static readonly neutralFlags = new Map<FlagShape, string>();
    private static neutralFlagsPromise: Promise<void> | null = null;
    /** 仍为占位旗的势力；后台染色完成后从此集合移除 */
    private static readonly placeholderFactionIds = new Set<string>();
    private static boundFactionManager: FactionManager | null = null;

    /** GameApp 在 assignSpatialColors 之后调用，供旗号染色读固定色/随机色 */
    public static bindFactionManager(fm: FactionManager): void {
        this.boundFactionManager = fm;
    }

    /** 固定色（HistoricalFactionColors）优先，再读 FactionManager */
    private static resolveFactionDisplayColor(factionId: string): string {
        const fixed = paintColorOf(factionId) ?? HISTORICAL_FACTION_COLORS[factionId];
        if (fixed) return fixed;
        const fm =
            this.boundFactionManager ??
            ((window as any).game?.factionManager as FactionManager | undefined);
        return fm?.getFactionColor(factionId) ?? '#999999';
    }

    private static ensureNeutralFlags(): Promise<void> {
        this.neutralFlagsPromise ??= Promise.all(
            FLAG_SHAPES.map(async (shape) => { this.neutralFlags.set(shape, await dyeFlagCloth(shape, NEUTRAL_FLAG_COLOR)); }),
        ).then(() => undefined, (e) => {
            this.neutralFlagsPromise = null;
            throw e;
        });
        return this.neutralFlagsPromise;
    }

    /** 该势力旗形的灰布旗；还没画好时为空串 */
    private static neutralFlagOf(factionId: string): string {
        return this.neutralFlags.get(flagShapeOfFaction(factionId)) ?? '';
    }

    /** 写入 `.flag-faction-${factionId}`；武将不在场时据点另叠文化旗（见 cityFlagClass），这里始终是势力本色 */
    private static applyFactionFlagCssRule(factionId: string): void {
        const url = this.processedFlagCache.get(factionId);
        if (url) setFactionFlagStyleRule(factionId, url);
    }

    /** 历史模式武将登场/退场或切模式时：清文字缓存，重新在场的把势力色补上（据点换旗类由 patchFactionFlagTexts 做） */
    public static syncFactionIdleState(factionId: string): void {
        this.invalidateFlagTextCache(factionId);
        if (!factionId || this.isBlankRebelFlagFaction(factionId) || isFactionIdle(factionId)) return;
        if (this.processedFlagCache.has(factionId) && !this.placeholderFactionIds.has(factionId)) {
            setFactionFlagStyleRule(factionId, this.processedFlagCache.get(factionId)!);
        } else {
            this.applyFactionFlagCssRule(factionId);
            this.requestFactionFlagTint(factionId);
        }
    }

    /** 地图初始化前先画好五种旗形的灰布旗，启动占位时再按势力应用。 */
    public static async prepareBootPlaceholderFlags(): Promise<void> {
        (window as any).__flagPerf = this.flagPerf;
        // 底图取不到也要让游戏进得去，只是旗面画不出来
        await this.ensureNeutralFlags().catch((e) => console.error('[CityAssetManager] 灰布旗没画出来', e));
    }

    /** 按势力应用占位旗，后台再染势力色。 */
    public static async seedBootPlaceholderFlags(
        factionIds: string[],
        assetsReady = this.prepareBootPlaceholderFlags(),
    ): Promise<void> {
        const unique = [...new Set(factionIds)];
        await assetsReady;

        const placeholderByFaction = new Map<string, string>();
        for (const factionId of unique) {
            // 无主据点用文化旗，见 cityFlagClass
            if (this.isBlankRebelFlagFaction(factionId)) continue;
            const flag = this.neutralFlagOf(factionId);
            this.processedFlagCache.set(factionId, flag);
            this.placeholderFactionIds.add(factionId);
            placeholderByFaction.set(factionId, flag);
        }
        appendBootPlaceholderFlagRulesByFaction(placeholderByFaction);
    }

    /** 等待全部势力旗就绪；启动主链不走这里，见 prepareDeferredFlagQueue */
    public static async preloadFlags(neededFactions?: string[]): Promise<void> {
        if (this.flagsLoaded) return;
        if (this.loadingPromise) {
            await this.loadingPromise;
            return;
        }
        this.loadingPromise = this._preloadFlagBatch(
            neededFactions ?? Object.keys(this.factionFlagMap),
            { label: 'full' }
        )
            .then(() => {
                this.flagsLoaded = true;
            });
        try {
            await this.loadingPromise;
        } finally {
            this.loadingPromise = null;
        }
    }

    /** [诊断 2026-07-17] 旗帜管线耗时分解（图片加载/像素工作/让步等待），finishBoot 随 boot-timing 上报 */
    public static readonly flagPerf = { sliceMs: 0, flags: 0 };

    /**
     * 染色调度：只用 idle/setTimeout，禁止 rAF（与 GameApp / 画布共用 rAF 会「半秒一停」）。
     */
    private static scheduleChromaWorkStep(cb: () => void): void {
        if (document.hidden) {
            setTimeout(cb, 0);
            return;
        }
        const mode = this.chromaScheduleMode;
        // 占城触发的 onDemand / boot 旗帜尽快处理（不硬等，用空闲调度）；
        // background 全图扫尾降到 120ms，避免长时间灰旗（原 450ms 导致全图刷新数分钟）
        const timeout =
            mode === 'background' ? 120 : mode === 'onDemand' ? 32 : 32;
        if (typeof requestIdleCallback !== 'undefined') {
            requestIdleCallback(cb, { timeout });
            return;
        }
        setTimeout(cb, mode === 'background' ? 16 : 0);
    }

    private static async processStandardFaction(factionId: string): Promise<void> {
        if (this.processedFlagCache.has(factionId) && !this.placeholderFactionIds.has(factionId)) {
            this.applyFactionFlagCssRule(factionId);
            this.notifyFactionFlagReady(factionId);
            return;
        }
        try {
            const colorHex = this.resolveFactionDisplayColor(factionId);
            const t0 = performance.now();
            const dataUrl = await dyeFlagCloth(flagShapeOfFaction(factionId), colorHex);
            this.flagPerf.sliceMs += performance.now() - t0;
            this.flagPerf.flags++;
            this.processedFlagCache.set(factionId, dataUrl);
            this.placeholderFactionIds.delete(factionId);
            const rgb = this.hexToRgb(colorHex);
            if (rgb) {
                const lum = this.computeLumFromHex(colorHex);
                this.flagLumCache.set(factionId, lum);
            }
            this.invalidateFlagTextCache(factionId);
            this.applyFactionFlagCssRule(factionId);
            this.notifyFactionFlagReady(factionId);
        } catch (e) {
            console.error(`Failed to process flag for faction: ${factionId}`, e);
            this.processedFlagCache.set(factionId, this.neutralFlagOf(factionId));
            this.applyFactionFlagCssRule(factionId);
            this.notifyFactionFlagReady(factionId);
        }
    }

    /** 势力旗号染色完成（或已缓存）时回调；占城后轻量 patch 用 */
    public static whenFactionFlagReady(factionId: string, cb: () => void): void {
        // 无主据点不染色，没有「染色完成」这一步
        if (!factionId || this.isBlankRebelFlagFaction(factionId)) return;
        if (this.processedFlagCache.has(factionId) && !this.placeholderFactionIds.has(factionId)) {
            cb();
            return;
        }
        let listeners = this.factionFlagReadyCallbacks.get(factionId);
        if (!listeners) {
            listeners = new Set();
            this.factionFlagReadyCallbacks.set(factionId, listeners);
        }
        listeners.add(cb);
    }

    private static notifyFactionFlagReady(factionId: string): void {
        dispatchFactionFlagReady(factionId, this.factionFlagReadyCallbacks);
        this.refreshMapFlagTextForFaction(factionId);
    }

    /** 旗号染色完成后刷新视口内该势力据点的字色 overlay */
    private static refreshMapFlagTextForFaction(factionId: string): void {
        const ts = (window as any).game?.cityManager?.getTerritorySystem?.();
        ts?.patchFactionFlagText?.(factionId);
    }

    private static async _preloadFlagBatch(
        factionIds: string[],
        opts: { label?: string; scheduleMode?: ChromaScheduleMode } = {},
    ): Promise<void> {
        const label = opts.label ?? 'batch';
        const unique = [...new Set(factionIds)];
        if (unique.length === 0) return;

        gameLog('startup', `🚩 [CityAssetManager] Preloading flags [${label}]: ${unique.length} factions`);

        const startTime = performance.now();
        const isBackground = label === 'background';
        const prevMode = this.chromaScheduleMode;
        this.chromaScheduleMode = opts.scheduleMode ?? (isBackground ? 'background' : 'boot');
        const processFaction = async (factionId: string): Promise<void> => {
            if (this.isBlankRebelFlagFaction(factionId)) return;
            await this.processStandardFaction(factionId);
        };

        // 染色 + 编码必须逐个做并让步，并行会占死主线程（F12 都打不开）
        for (let i = 0; i < unique.length; i++) {
            await processFaction(unique[i]);
            await CityAssetManager.yieldSchedulingSlice(isBackground);
        }

        this.chromaScheduleMode = prevMode;
        const duration = performance.now() - startTime;
        const metricKey =
            label === 'priority' || label === 'full' ? 'flagLoadBoot' : 'flagLoadBg';
        PerformanceMonitor.getInstance().noteAsyncWork(metricKey, duration);
        gameLog(
            'startup',
            `🚩 [CityAssetManager] [${label}] done in ${duration.toFixed(0)}ms (${unique.length} factions)`,
        );
    }

    /** 确保势力旗号 CSS 已就绪（占城等新 faction 时按需补载，绝不阻塞主线程） */
    public static async ensureFactionFlag(factionId: string): Promise<void> {
        if (!factionId || this.isBlankRebelFlagFaction(factionId)) return;

        // 如果已经处理完染色（且不是占位），直接应用并返回
        if (this.processedFlagCache.has(factionId) && !this.placeholderFactionIds.has(factionId)) {
            this.applyFactionFlagCssRule(factionId);
            this.getProcessedFlagText(factionId);
            this.notifyFactionFlagReady(factionId);
            return;
        }

        // 没处理完或者是占位：
        // 1. 如果连占位图都没有，先用灰布旗顶上
        if (!this.processedFlagCache.has(factionId)) {
            await this.ensureNeutralFlags();
            this.processedFlagCache.set(factionId, this.neutralFlagOf(factionId));
            this.placeholderFactionIds.add(factionId);
            this.applyFactionFlagCssRule(factionId);
            this.getProcessedFlagText(factionId);
        }

        // 2. 如果后台已经有这个势力的染色任务在排队或执行，直接返回即可，避免重复发起
        if (this.flagProcessingPromises.has(factionId)) {
            return;
        }

        this.enqueueOnDemandFaction(factionId);
        const promise = new Promise<void>((resolve) => {
            const check = () => {
                if (!this.needsFactionTint(factionId)) {
                    this.flagProcessingPromises.delete(factionId);
                    resolve();
                    return;
                }
                setTimeout(check, 80);
            };
            setTimeout(check, 80);
        });
        this.flagProcessingPromises.set(factionId, promise);
    }

    /** 马上染好这面旗，不排队：后台队列在战场画面里是停着的，撞色临时换的反差色等不到它 */
    public static async dyeFactionFlagNow(factionId: string): Promise<void> {
        await this.ensureNeutralFlags();
        await this.processStandardFaction(factionId);
    }

    private static hexToRgb(hex: string) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : null;
    }

    private static readonly standardFlags = new Map<string, string>();
    /** 主将队将旗（竖幡，四帧一行）的地址：旗色、旗形与本势力的旗同一口径。还没染好时为空串，先不画 */
    public static getStandardFlag(factionId: string): string {
        const useCulture = this.isBlankRebelFlagFaction(factionId) || isFactionIdle(factionId);
        const culture = useCulture ? getFactionCultureAt(factionId, undefined) : null;
        const shape = useCulture ? flagShapeOfCulture(culture) : flagShapeOfFaction(factionId);
        const hex = useCulture ? (culture && CULTURE_FLAG_COLOR[culture]) || NEUTRAL_FLAG_COLOR : this.resolveFactionDisplayColor(factionId);
        const key = shape + hex, url = this.standardFlags.get(key);
        if (url !== undefined) return url;
        this.standardFlags.set(key, '');
        dyeFlagCloth(`std_${shape}`, hex).then((done) => { this.standardFlags.set(key, done); }, (e) => {
            console.error(`将旗没画出来：${factionId}`, e);
            setTimeout(() => this.standardFlags.delete(key), 3000);   // 过几秒再试
        });
        return '';
    }

    /**
     * 势力旗面地址（四帧一行）；军团、海战、战场的画布旗用。
     */
    public static getProcessedFlag(factionId: string): string {
        // 武将不在场的势力用本文化的文化旗；都还没画好时返回空串，画旗的一方先不画
        if (this.isBlankRebelFlagFaction(factionId) || isFactionIdle(factionId)) {
            const culture = getFactionCultureAt(factionId, undefined);
            if (culture) this.requestCultureFlag(culture);
            return (culture && this.cultureFlags.get(culture)) || this.neutralFlagOf(factionId);
        }
        return this.processedFlagCache.get(factionId) ?? this.neutralFlagOf(factionId);
    }

    /**
     * 🔴 [2026-09-05 修「玩家移动时战略画面卡」] 旗号文字生成的**分帧预算**。
     *
     * 症状与归因：CPU Profile 实测（玩家移动 12 秒）`toDataURL` 占 **20% CPU**，
     * 100% 来自 `DynamicFlagTextGenerator.generate` ← `getProcessedFlagText` ← `renderSingleCity`。
     * 它**有缓存**、每个势力只生成一次，但全局 800+ 势力，镜头扫过没去过的地区时会**集中**触发几十次，
     * 每次是一张 512×960 的 PNG 编码 —— 集中在少数几帧里就是肉眼可见的卡顿尖峰。
     *
     * 为什么不用另外两条更省事的路（都试算过，都不安全）：
     *   · **降超采样**：旗面一格屏幕尺寸 32×40 ×1.4 ×1.2 ≈ 54×67 CSS px，2× DPR 需要 107×134 物理像素，
     *     而一格源图正好 128×160（`renderScale=4`）—— **刚好够，没有余量**，降到 3 倍就在高分屏发糊。
     *   · **砍雪碧图行数**：据点旗只用第 4 行，但 `LegionFlagDrawer.drawFlag` 按朝向取 6 行都要用，砍了军团旗就没字。
     *
     * 保留像素与字号，所有缺失旗号统一排队：空闲时绘字，异步编码，完成后再处理下一张。
     * 生成期间 isFlagTextPending 保持为 true，调用方保留已有文字，完成后就地补齐。
     */
    private static flagTextQueue = new Set<string>();
    private static flagTextDrainScheduled = false;

    /**
     * 🔴 [2026-10-24] 排队键＝势力＋据点建筑文化：同一势力分处中原/江南/河朔的据点各有各的时代名，
     * 文字要分别生成（不传建筑文化＝势力级旧口径，军团旗等非据点场景用）。
     */
    private static flagTextQueueKey(factionId: string, buildingStyle?: string): string {
        return buildingStyle ? `${factionId}\u0000${buildingStyle}` : factionId;
    }

    private static parseFlagTextQueueKey(key: string): { factionId: string; buildingStyle?: string } {
        const sep = key.indexOf('\u0000');
        if (sep < 0) return { factionId: key };
        return { factionId: key.slice(0, sep), buildingStyle: key.slice(sep + 1) };
    }

    private static isTacticalSceneActive(): boolean {
        const game = (window as any).game;
        return game?.battleScene?.isActive?.() === true || game?.scene13War?.isActive?.() === true;
    }

    /** 这个势力（可指定据点建筑文化）的旗号文字是不是「排队中」（而不是「本来就没有」）——调用方据此决定要不要抹掉已有文字 */
    public static isFlagTextPending(factionId: string, buildingStyle?: string): boolean {
        return this.flagTextQueue.has(this.flagTextQueueKey(factionId, buildingStyle));
    }

    /**
     * 一轮生成旗号文字的毫秒预算（单张实测 5.2ms，所以是「至少一张、超预算就停」）。
     * 页面可见：8ms，跟着 rAF 走，一帧一两张，不影响帧率。
     * 页面隐藏：浏览器把定时器节流到 1s/轮，此时没有掉帧风险，放大预算免得切回来一片空白旗。
     */
    private static readonly FLAG_TEXT_BUDGET_VISIBLE_MS = 8;
    private static readonly FLAG_TEXT_BUDGET_HIDDEN_MS = 50;
    /** 浏览器给了空闲余量时的一轮预算（见 scheduleFlagTextDrain 的三档分量） */
    private static readonly FLAG_TEXT_BUDGET_IDLE_MS = 30;
    /** 追赶期（有新旗入队后 1.5s）每轮预算：小步连跑，尽快把玩家眼前那批字补齐 */
    private static readonly FLAG_TEXT_BUDGET_BURST_MS = 12;
    /** 追赶期截止时刻（有新势力入队就顺延） */
    private static flagTextBurstUntil = 0;

    /**
     * 🔴 [2026-09-11 主人报「玩家抵达新区域后旗上的字刷新很慢，过去了也不显示」]
     *   根因（实测）：这条排水沟**绑死在 rAF 上** —— 每帧只跑一轮 8ms 预算，
     *   而单张旗号文字实测 6.54ms（画布 512×960，绘制仅 0.19ms、PNG 编码 0.37ms），
     *   于是**一帧最多出 1 张**，吞吐 = 帧率：60fps 约 90 张/秒还行，一旦掉到 10~20fps
     *   就变成 10~20 张/秒（headless 实测 ~1.1 张/秒），而一次视口同步能带进 40~60 面新旗
     *   → 玩家都走过去了字还没出来。
     *   改法：**页面可见时改用 requestIdleCallback**（`timeout` 保底，忙时也一定轮得到），
     *   空闲帧里按 `timeRemaining()` 连续出图（一帧可出好几张），游戏忙时自动让路 ——
     *   吞吐跟着「浏览器有没有空」走，而不是跟着帧率走。rAF 只作没有 idle 能力时的兜底。
     */
    private static scheduleFlagTextDrain(): void {
        if (this.flagTextDrainScheduled) return;
        this.flagTextDrainScheduled = true;
        // 🔴 [2026-09-11 主人「刷新快点」] 追赶期：一旦有**新势力**入队（= 玩家视口里出现了新旗子），
        //   接下来 1.5s 内不等帧、用 setTimeout(0) 小步连跑，把这一批字尽快出完；
        //   追平或超时后自动回到 idle 模式（不再抢帧）。
        const bursting = performance.now() < this.flagTextBurstUntil;
        const run = (idle?: { timeRemaining?: () => number; didTimeout?: boolean }): void => {
            this.flagTextDrainScheduled = false;
            if (this.isTacticalSceneActive()) {
                if (this.flagTextQueue.size > 0) this.scheduleFlagTextDrain();
                return;
            }
            const hidden = document.hidden;
            // 🔴 [2026-09-11] 预算分三档：页面隐藏 50ms（有 1s 节流，不抢帧）；
            //   浏览器真给空闲余量 30ms；追赶期 12ms（有活干就别等帧）；其余 8ms（安分守己，不碰帧率）。
            const idleSlack = !!idle && !idle.didTimeout;
            const budget = hidden
                ? this.FLAG_TEXT_BUDGET_HIDDEN_MS
                : (bursting ? this.FLAG_TEXT_BUDGET_BURST_MS
                    : (idleSlack ? this.FLAG_TEXT_BUDGET_IDLE_MS : this.FLAG_TEXT_BUDGET_VISIBLE_MS));
            const hardDeadline = performance.now() + budget;
            /** 空闲回调里：既守 8ms 预算，也守浏览器给的空闲余量（余量不足 2ms 就让路） */
            const canContinue = (): boolean => {
                if (performance.now() >= hardDeadline) return false;
                if (idle?.timeRemaining && idle.timeRemaining() < 2) return false;
                return true;
            };
            const generated: string[] = [];
            do {
                const next = this.flagTextQueue.values().next();
                if (next.done) break;
                const queueKey = next.value;
                this.flagTextQueue.delete(queueKey);
                const { factionId, buildingStyle } = this.parseFlagTextQueueKey(queueKey);
                try {
                    this.buildFlagTextSync(factionId, buildingStyle);
                    generated.push(factionId);
                } catch (error) {
                    console.warn('[CityAssetManager] 旗号文字生成失败:', queueKey, error);
                }
            } while (canContinue());
            // 🔴 [2026-10-20] 一轮生成的那几张**一次扫完**再 patch：历史模式换时代时一次会有上千家排队，
            //   逐家 patch 各扫一遍全图太贵（等价结果，不改变 patch 时机）。
            if (generated.length > 0) {
                (window as unknown as {
                    game?: { cityManager?: { getTerritorySystem?(): { patchFactionFlagTexts?(ids: ReadonlySet<string>): void } } };
                }).game?.cityManager?.getTerritorySystem?.()?.patchFactionFlagTexts?.(new Set(generated));
            }
            if (this.flagTextQueue.size > 0) this.scheduleFlagTextDrain();
        };
        // 🔴 [2026-09-10 主人报「旗帜上的字有的不显示」] 根因：**一轮只出一张**。
        //    原实现每轮 await generateAsync（toBlob + FileReader），一轮只生成一个势力，
        //    1000+ 势力就得排 1000+ 轮；只要一轮的间隔被拉长，绝大多数旗到死都没轮到。
        //    实测（后台标签）一轮恒定 1010ms —— 那是浏览器把定时器/任务节流到 1s 的结果，
        //    同一页面同步 toDataURL 只要 5~9ms，可见慢的是「一轮一张 + 等异步任务」这个结构。
        //    改成同步编码 + 每轮 8ms 预算连续出图：一轮能出一两张，前台 60fps ≈ 60~100 张/秒。
        //    ⚠️ 调度必须两条腿：页面可见走 idle（有空就连出、忙了自动停），页面隐藏时 idle 不触发，
        //       必须回落 setTimeout，否则切走标签页后队列彻底停摆，切回来才动。
        if (document.hidden) {
            setTimeout(run, 0);
        } else if (bursting && this.flagTextQueue.size > 0) {
            // 追赶期：不等帧，尽快把这一批新旗子的字出完（每轮 12ms，跑完或超时自动退回 idle）
            setTimeout(run, 0);
        } else if (typeof (window as any).requestIdleCallback === 'function') {
            (window as any).requestIdleCallback(run, { timeout: 250 });
        } else {
            requestAnimationFrame(() => run());
        }
    }

    /** 登记某势力的文字变体键（换时代/变色失效时一并清） */
    private static registerFlagTextVariant(factionId: string, variantKey: string): void {
        let keys = this.flagTextVariantKeys.get(factionId);
        if (!keys) {
            keys = new Set();
            this.flagTextVariantKeys.set(factionId, keys);
        }
        keys.add(variantKey);
    }

    private static factionNameMap: Map<string, string> | null = null;
    private static getFactionFullName(factionId: string): string {
        if (!this.factionNameMap) {
            this.factionNameMap = new Map();
            for (const f of FACTIONS) {
                this.factionNameMap.set(f.id, f.name);
            }
        }
        return this.factionNameMap.get(factionId) ?? (window as any).game?.factionManager?.getFactionName(factionId) ?? factionId;
    }

    /** 旗号文字的渲染参数（文字内容 + 配色 + 缓存键），生成与查缓存共用一份，避免两处算歪 */
    private static resolveFlagTextSpec(
        shownId: string,
        buildingStyle?: string,
        flagYear = getCurrentStageYear(),
    ): { factionId: string; variantKey: string; text: string; fill: string; stroke: string; emblemPath?: string } {
        const factionId = baseFactionId(shownId);   // 换了反差色的，字和图案仍是本势力的，只有黑白字跟着旗色走
        if (this.isBlankRebelFlagFaction(factionId)) {
            // 🔴 [2026-11-20 主人「历史模式没有叛军」「前550年，所有没有势力的据点，看文化，用文化旗帜」]
            //   历史模式无主据点：旗面不挂势力色，贴**本据点建筑文化**的文化符号（口径同 idle 势力）
            if (this.isCultureFallbackFlag(factionId)) {
                const culture = buildingStyle ?? getFactionCultureAt(factionId, undefined);
                const cultureEmblem = culture ? getCultureEmblemFile(culture) : undefined;
                if (cultureEmblem) {
                    return {
                        factionId,
                        variantKey: `culture_emblem_fallback_${factionId}_${cultureEmblem}`,
                        text: '',
                        fill: '',
                        stroke: '',
                        emblemPath: this.cultureEmblemPath(cultureEmblem, culture),
                    };
                }
                const cultureChar = culture ? CULTURE_TEXT_FLAG[culture] : undefined;
                if (cultureChar) {
                    return {
                        factionId,
                        variantKey: `culture_text_fallback_${factionId}_${culture}`,
                        text: cultureChar,
                        fill: '#f8f8f4',
                        stroke: 'rgba(0,0,0,0.95)',
                    };
                }
            }
            return { factionId, variantKey: `blank_${factionId}`, text: '', fill: '', stroke: '' };
        }
        // 🔴 [2026-11-13 主人令「当然要显示势力本名，一切按历史」] 旗面文字一律用势力本名的旗号，不再用时代泛称；
        //   历史模式该势力无在场武将（idle）：旗面不挂势力色，60 文化贴文化符号旗，7 汉字圈文化写文化单字（华/魏/吴/蜀/荆/越/凉）。
        const idle = isFactionIdle(shownId);
        if (idle) {
            const idleStyle = buildingStyle ?? getFactionCultureAt(factionId, undefined);
            const cultureEmblem = getCultureEmblemFile(idleStyle);
            if (cultureEmblem) {
                return {
                    factionId,
                    variantKey: `culture_emblem_idle_${factionId}_${cultureEmblem}`,
                    text: '',
                    fill: '',
                    stroke: '',
                    emblemPath: this.cultureEmblemPath(cultureEmblem, idleStyle),
                };
            }
            const cultureChar = idleStyle ? CULTURE_TEXT_FLAG[idleStyle] : undefined;
            if (cultureChar) {
                return {
                    factionId,
                    variantKey: `culture_text_idle_${factionId}_${idleStyle}`,
                    text: cultureChar,
                    fill: '#f8f8f4',
                    stroke: 'rgba(0,0,0,0.95)',
                };
            }
        }

        // 🔴 [2026-10-24] 登记了纹章图案的在场势力不画汉字，直接贴烘焙好的 4×6 透明底纹章雪碧图
        const emblemKey = idle ? null : getFactionEmblemKey(factionId);
        if (emblemKey) {
            const useWhiteEmblem = this.resolveFlagTextIsDark(shownId);
            return {
                factionId,
                variantKey: `emblem_${factionId}_${useWhiteEmblem ? 'w' : 'b'}`,
                text: '',
                fill: '',
                stroke: '',
                emblemPath: `/emblem-flags/${emblemKey}_${useWhiteEmblem ? 'w' : 'b'}.png`,
            };
        }

        const registeredFlag = getFactionFlagTextAt(factionId, flagYear);
        let textToRender = registeredFlag || factionId;
        if (!registeredFlag) {
            const factionManager = (window as any).game?.factionManager as FactionManager | undefined;
            const factionName = factionManager?.getFactionName(factionId);
            if (factionName && factionName !== '未知势力') textToRender = factionName;
        }

        // 旗号仅显示前两字（AGENTS.md：旗面 1–2 汉字）；「X州/X国/X族/X氏…」能否缩成一字见 FlagOneChar.ts
        if (textToRender && textToRender !== 'RANDOM') {
            textToRender = toFlagText(textToRender, factionId, buildingStyle);
        }

        // 🔴 势力旗帜规则（口径见 FlagOneChar.wantsCultureSymbol）：汉字区外一律图案；汉字区内两字以内写字，三字以上贴文化符号。
        //   符号为透明底 `/culture-emblems/faction/{key}_{w|b}.png`，保留各势力独立旗色。
        const fullName = this.getFactionFullName(factionId);
        const flagCulture = getFactionCultureAt(factionId, undefined) ?? buildingStyle;
        if (!idle && wantsCultureSymbol(factionId, fullName, textToRender, flagCulture)) {
            const culture = flagCulture;
            const cultureEmblem = getCultureEmblemFile(culture);
            if (cultureEmblem) {
                const useWhiteSym = this.resolveFlagTextIsDark(shownId);
                return {
                    factionId,
                    variantKey: `culture_emblem_active_${factionId}_${cultureEmblem}_${useWhiteSym ? 'w' : 'b'}`,
                    text: '',
                    fill: '',
                    stroke: '',
                    emblemPath: `/culture-emblems/faction/${cultureEmblem}_${useWhiteSym ? 'w' : 'b'}.png`,
                };
            }
        }

        // §10.2.1：浅旗黑字白边，深旗白字黑边（历史模式 idle 兜底中立灰旗固定白字黑边）
        const useWhiteText = idle ? true : this.resolveFlagTextIsDark(shownId);
        const styleSuffix = buildingStyle ? `@${buildingStyle}` : '';
        return {
            factionId,
            variantKey: `dynamic_text_${factionId}${styleSuffix}_${textToRender}_${idle ? 'idle' : (useWhiteText ? 'w' : 'b')}`,
            text: textToRender,
            fill: useWhiteText ? '#f8f8f4' : '#111111',
            stroke: useWhiteText ? 'rgba(0,0,0,0.95)' : 'rgba(255,255,255,0.95)',
        };
    }

    /** 真正生成并入缓存（同步编码，供队列按帧预算调用） */
    private static buildFlagTextSync(factionId: string, buildingStyle?: string): string | null {
        if (!factionId) return null;
        const spec = this.resolveFlagTextSpec(factionId, buildingStyle);
        const cached = this.processedFlagCache.get(spec.variantKey);
        if (cached) return cached;
        const textImgUrl = spec.emblemPath ?? DynamicFlagTextGenerator.generate(spec.text, spec.fill, spec.stroke);
        this.processedFlagCache.set(spec.variantKey, textImgUrl);
        this.registerFlagTextVariant(spec.factionId, spec.variantKey);
        return textImgUrl;
    }

    /**
     * [DYNAMIC REFACTOR] Dynamically render flag text using DynamicFlagTextGenerator
     *
     * 返回 null 有**两种**含义，调用方必须分清（见 isFlagTextPending）：
     *   · 势力 id 为空（无名势力）→ 该抹掉已有文字
     *   · 本帧生成预算用完、已排队 → **保留**已有文字，等补齐，别抹（抹了会闪）
     */
    public static getProcessedFlagText(factionId: string, buildingStyle?: string): string | null {
        if (!factionId) return null;

        const spec = this.resolveFlagTextSpec(factionId, buildingStyle);
        const cached = this.processedFlagCache.get(spec.variantKey);
        if (cached) return cached;

        // 图案旗号是现成 PNG 路径，不走 canvas 队列（无生成成本）
        if (spec.emblemPath) {
            this.processedFlagCache.set(spec.variantKey, spec.emblemPath);
            this.registerFlagTextVariant(spec.factionId, spec.variantKey);
            return spec.emblemPath;
        }

        // 绘制与旗面加载回调只入队；不在调用栈中同步编码 PNG。
        // 🔴 [2026-09-11 主人「刷新快点」] **插到队首**：刚被请求的势力 = 玩家此刻视口里新出现的旗，
        //   必须排在旧积压（已离开视口的区域）前面，否则要等前面积压全部清完才轮得到它。
        const queueKey = this.flagTextQueueKey(factionId, buildingStyle);
        if (this.flagTextQueue.has(queueKey)) this.flagTextQueue.delete(queueKey);
        this.flagTextQueue = new Set([queueKey, ...this.flagTextQueue]);
        this.flagTextBurstUntil = performance.now() + 1500;   // 有新旗子 → 开追赶期
        this.scheduleFlagTextDrain();
        return null;
    }

    /**
     * 🔴 [2026-09-10 主人报「军团旗字看不见」] 军团旗（行军中的军团，数量少）不能排队等：
     *    排队按插入顺序清、1087 个据点旗排在前面，军团旗要等十几秒才轮得到。
     *    军团旗改走这里——同步编码、立即返回并写缓存（据点旗排队命中缓存即可，不重复生成）。
     */
    public static getProcessedFlagTextSync(factionId: string, buildingStyle?: string, flagYear?: number): string | null {
        if (!factionId) return null;
        const spec = this.resolveFlagTextSpec(factionId, buildingStyle, flagYear);
        const cached = this.processedFlagCache.get(spec.variantKey);
        if (cached) return cached;
        if (spec.emblemPath) {
            this.processedFlagCache.set(spec.variantKey, spec.emblemPath);
            this.registerFlagTextVariant(spec.factionId, spec.variantKey);
            return spec.emblemPath;
        }
        const url = DynamicFlagTextGenerator.generate(spec.text, spec.fill, spec.stroke);
        this.processedFlagCache.set(spec.variantKey, url);
        this.registerFlagTextVariant(spec.factionId, spec.variantKey);
        return url;
    }

    /**
     * Get special flag text variant.
     */
    public static getSpecialFlagText(key: string): string | null {
        // [COMPATIBILITY] Return a dynamically rendered variant based on key, or null
        const cacheKey = `special_dynamic_text_${key}`;
        if (this.processedFlagCache.has(cacheKey)) {
            return this.processedFlagCache.get(cacheKey)!;
        }

        let word = '汉';
        if (key === 'zhonghua_variant') word = '魏'; // Legacy variant swap support

        const textImgUrl = DynamicFlagTextGenerator.generate(word);
        this.processedFlagCache.set(cacheKey, textImgUrl);
        return textImgUrl;
    }

    /**
     * Get processed pole image.
     */
    public static getProcessedPole(): string {
        return FLAG_POLE_SRC;
    }
}
