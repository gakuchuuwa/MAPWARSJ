/**
 * 势力自定义军团方阵数据表 (Faction Legion Compositions)
 * 由独立军团编辑器 (http://localhost:5173/legion-editor.html) 生成与维护。
 *
 * 🔴 [2026-09-14 主人定「谁让你各存了，给我删了」]
 *   本表**只存指针，不存编制**：一条记录只回答「这个势力挂哪支军团」。
 *   编制在三层军团表里，一支军团一份：
 *     一级 16 母体 → `CultureFormations.ts` 的 `BASE_16_TIERS_MAP`
 *     二级 62 文明 → `level2Civ62Legions.ts`
 *     三级 145 自建 → `level3CustomLegions.ts`
 *   原先每家势力还各存一份 `formationMode` + `slots` 的**副本**（460 份，其中 419 份
 *   与军团记录一模一样纯属冗余、19 份已漂移成另一套）——「同一个军团名两种编制」
 *   全是它造成的（隋唐军团 92 家 ↔ 6 家就是实例）。副本已整体删除。
 *   ⚠️ 不许再往这里写 slots/formationMode：要给某个势力特殊编制，
 *      就在三级表里给它建一支有番号名的军团，然后这里挂名字。
 */

import type { NavalFormationMode } from '../types/CultureFormations';

export interface CustomFactionLegion {
    /** 军团名称（前中后三排组成的这支部队的名字，如「瓦兰吉卫队军团」）。
     *  🔴 与「精锐番号」（ExpeditionLegions 的福建水师/北府兵等）不是一回事，别混。 */
    legionName?: string;
    /** 军团种类（编辑器判型）：region 文化军团 / sub 制定军团。
     *  🔴 [2026-09-06 主人铁律] 只有这两种，era「时代军团」已废除，不许再写。 */
    legionType?: 'region' | 'sub';
    /** 水战/航行时的舰队队形；缺省 = 'auto'（按船数自动，旧行为） */
    navalFormation?: NavalFormationMode;
}

export const FACTION_COMPOSITIONS: Record<string, CustomFactionLegion> = {
// 🔴 [2026-11-09 主人令「建议没问题就改」] 补齐「缺编制」77 家：这些势力此前在表里没有条目（运行时会回落到
//    「势力时代 × 据点文化」自动格，打仗不受影响；缺的只是这条登记指针——面板/编辑器军团名、征兵取军团名、
//    军团被删后的重指向会落空）。下面每条 legionName＝该势力主将的自动格军团（与带将部队实战同源），
//    legionType＝region（文化军团）；本类型不含兵种，slots 仍由军团定义给，改文化/时代后自动跟着变。
"barakzai_afghan": {
    legionName: "帝国时代法尔斯军团",
    legionType: "region",
},   // barakzai_afghan｜主将 阿克巴尔汗
"zand_dynasty": {
    legionName: "帝国时代法尔斯军团",
    legionType: "region",
},   // zand_dynasty｜主将 卢特夫阿里汗
"aizu_ashina": {
    legionName: "城堡时代幕府军团",
    legionType: "region",
},   // aizu_ashina｜主将 芦名义广
"aq_qoyunlu": {
    legionName: "城堡时代阿塞拜疆军团",
    legionType: "region",
},   // aq_qoyunlu｜主将 乌尊哈桑
"bulidi": {
    legionName: "城堡时代撒拉森军团",
    legionType: "region",
},   // bulidi｜主将 图格特金
"tahirid": {
    legionName: "封建时代霍拉桑军团",
    legionType: "region",
},   // tahirid｜主将 穆罕默德·本·塔希尔
"heruli": {
    legionName: "封建时代阿斯图里亚斯军团",
    legionType: "region",
},   // heruli｜主将 奥多亚克
"huanchu": {
    legionName: "古典时代吴越军团",
    legionType: "region",
},   // huanchu｜主将 桓玄
"gallic_empire": {
    legionName: "古典时代罗马军团",
    legionType: "region",
},   // gallic_empire｜主将 泰特里库斯一世
"jingzhou": {
    legionName: "古典时代荆楚军团",
    legionType: "region",
},   // jingzhou｜主将 刘表
"hulumusi": {
    legionName: "城堡时代法尔斯军团",
    legionType: "region",
},   // 忽鲁谟斯｜主将 阿塔
"bolinixiya": {
    legionName: "帝国时代海峡军团",
    legionType: "region",
},   // 波利尼西亚｜主将 伊索克勒克尔
"latin_empire": {
    legionName: "城堡时代法兰西骑士军团",
    legionType: "region",
},   // 拉丁帝国｜主将 鲍德温九世
"anjou": {
    legionName: "城堡时代法兰西骑士军团",
    legionType: "region",
},   // 安茹｜主将 路易三世
"pisa": {
    legionName: "城堡时代意大利雇兵军团",
    legionType: "region",
},   // 比萨共和国｜主将 乌戈里诺
"chalkidike": {
    legionName: "古典时代赫拉斯军团",
    legionType: "region",
},   // 卡尔基季基同盟｜主将 拉斯特涅斯
"naxos": {
    legionName: "古典时代赫拉斯军团",
    legionType: "region",
},   // 纳克索斯｜主将 吕格达米斯
"paeonia": {
    legionName: "古典时代色雷斯军团",
    legionType: "region",
},   // 佩奥尼亚｜无名将
"messenia": {
    legionName: "古典时代赫拉斯军团",
    legionType: "region",
},   // 美塞尼亚｜无名将
"rhodes": {
    legionName: "古典时代赫拉斯军团",
    legionType: "region",
},   // 罗得｜无名将
    "zhongshan": {
        legionName: "先秦军团",
        legionType: "sub",
    },   // 中山｜无名将
"linhu": {
    legionName: "古典时代漠南游牧军团",
    legionType: "region",
},   // 林胡｜无名将
"chalcis": {
    legionName: "古典时代赫拉斯军团",
    legionType: "region",
},   // 卡尔基斯｜无名将
"plataea": {
    legionName: "古典时代赫拉斯军团",
    legionType: "region",
},   // 普拉提亚｜无名将
"methone": {
    legionName: "古典时代赫拉斯军团",
    legionType: "region",
},   // 梅托涅｜无名将
"macedon_royal": {
    legionName: "古典时代马其顿军团",
    legionType: "region",
},   // 马其顿王军｜主将 欧迈尼斯
"arcadia": {
    legionName: "古典时代赫拉斯军团",
    legionType: "region",
},   // 阿卡迪亚同盟｜无名将
"lycia": {
    legionName: "古典时代安纳托利亚军团",
    legionType: "region",
},   // 吕基亚｜无名将
"dolopes": {
    legionName: "古典时代赫拉斯军团",
    legionType: "region",
},   // 多洛佩斯｜无名将
"thasos": {
    legionName: "古典时代赫拉斯军团",
    legionType: "region",
},   // 萨索斯｜无名将
"corinth": {
    legionName: "古典时代赫拉斯军团",
    legionType: "region",
},   // 科林斯｜主将 提马诺尔、克塞诺克利德斯
"melos": {
    legionName: "古典时代赫拉斯军团",
    legionType: "region",
},   // 米洛斯｜无名将
"argos": {
    legionName: "古典时代赫拉斯军团",
    legionType: "region",
},   // 阿尔戈斯｜无名将
"epidaurus": {
    legionName: "古典时代赫拉斯军团",
    legionType: "region",
},   // 埃皮道鲁斯｜无名将
"corcyra": {
    legionName: "古典时代赫拉斯军团",
    legionType: "region",
},   // 科西拉｜无名将
"mytilene": {
    legionName: "古典时代赫拉斯军团",
    legionType: "region",
},   // 米蒂利尼｜无名将
"jiangqi": {
    legionName: "先秦军团",
    legionType: "sub",
},   // 姜齐｜🔴 [2026-11-26] 与田齐同指三级先秦军团（原错指古典时代华夏军团）
"luoma_gongheguo": {
    legionName: "古典时代罗马军团",
    legionType: "region",
},   // 罗马共和国
"hasmonean": {
    legionName: "古典时代近东军团",
    legionType: "region",
},   // 哈斯蒙尼
"arelat": {
    legionName: "封建时代勃艮第军团",
    legionType: "region",
},   // 阿尔勒王国
"hou_womaya": {
    legionName: "封建时代哈里发军团",
    legionType: "region",
},   // 后倭马亚
"ganzhou_huihu": {
    legionName: "封建时代河西军团",
    legionType: "region",
},   // 甘州回鹘
"gaochang_huihu": {
    legionName: "城堡时代蒙兀儿军团",
    legionType: "region",
},   // 高昌回鹘
"guge": {
    legionName: "城堡时代萨迦军团",
    legionType: "region",
},   // 古格
"xiliao": {
    legionName: "城堡时代蒙兀儿军团",
    legionType: "region",
},   // 西辽
"dongliao": {
    legionName: "城堡时代漠南蒙古军团",
    legionType: "region",
},   // 东辽
"daiguo": {
    legionName: "古典时代漠南游牧军团",
    legionType: "region",
},   // 代国
"baojialiya2": {
    legionName: "城堡时代默西亚军团",
    legionType: "region",
},   // 保加利亚第二帝国
"houli": {
    legionName: "帝国时代安南军团",
    legionType: "region",
},   // 后黎
"zhunge": {
    legionName: "帝国时代蒙古军团",
    legionType: "region",
},   // 准噶尔
"thonburi": {
    legionName: "帝国时代湄公军团",
    legionType: "region",
},   // 吞武里王国
"zao_zhuluo": {
    legionName: "古典时代泰米尔军团",
    legionType: "region",
},   // 早期朱罗
"kotte": {
    legionName: "帝国时代科罗曼德尔军团",
    legionType: "region",
},   // 科特王国
"gu_aiji": {
    legionName: "古典时代近东军团",
    legionType: "region",
},   // 古埃及
"aiji_guwangguo": {
    legionName: "古典时代近东军团",
    legionType: "region",
},   // 埃及古王国
"houjin": {
    legionName: "帝国时代八旗军团",
    legionType: "region",
},   // 后金
"buyid": {
    legionName: "封建时代德莱木军团",
    legionType: "region",
},   // 白益王朝
"scaliger": {
    legionName: "城堡时代意大利雇兵军团",
    legionType: "region",
},   // 斯卡拉家族
"jiangnan_yijun": {
    legionName: "封建时代江淮军团",
    legionType: "region",
},   // 江南义军
"mantinea": {
    legionName: "古典时代赫拉斯军团",
    legionType: "region",
},   // 曼丁尼亚｜无名将
"phokis": {
    legionName: "古典时代赫拉斯军团",
    legionType: "region",
},   // 福基斯｜主将 菲洛墨洛斯
"etruria": {
    legionName: "古典时代意大利亚军团",
    legionType: "region",
},   // 伊特鲁里亚｜主将 拉尔斯波塞纳
"wuguobu": {
    legionName: "封建时代渤海军团",
    legionType: "region",
},   // 五国部｜主将 浑敞
"balti": {
    legionName: "帝国时代卫藏军团",
    legionType: "region",
},   // 巴尔蒂｜主将 阿里谢尔汗
"zhenghe_yijun": {
    legionName: "城堡时代湘楚军团",
    legionType: "region",
},   // 头陀军｜主将 黄华
"desheng": {
    legionName: "城堡时代湘楚军团",
    legionType: "region",
},   // 德胜｜主将 刘通
"zhangchu": {
    legionName: "古典时代华夏军团",
    legionType: "region",
},   // 张楚｜主将 陈胜
"wei_jiu": {
    legionName: "先秦军团",
    legionType: "sub",
},   // 魏王咎｜主将 魏咎
"epirus_despotate": {
    legionName: "城堡时代伊庇鲁斯军团",
    legionType: "region",
},   // 伊庇鲁斯专制国｜主将 米海尔一世
"teotihuacan": {
    legionName: "古典时代佩滕军团",
    legionType: "region",
},   // 特奥蒂瓦坎｜主将 西亚赫卡克
"salakanagara": {
    legionName: "古典时代巽他军团",
    legionType: "region",
},   // 萨拉卡那加拉｜主将 德瓦瓦尔曼
"helvetii": {
    legionName: "古典时代萨波迪亚军团",
    legionType: "region",
},   // 赫尔维蒂｜主将 迪维科
"hussites": {
    legionName: "城堡时代胡斯军团",
    legionType: "region",
},   // 胡斯派｜主将 杰士卡
"cherusci": {
    legionName: "古典时代撒克逊军团",
    legionType: "region",
},   // 切鲁西｜主将 阿米尼乌斯
"rashtrakuta": {
    legionName: "封建时代卡韦里军团",
    legionType: "region",
},   // 拉什特拉库塔｜主将 阿目佉跋沙
"andean_rebellion": {
    legionName: "帝国时代塔万廷军团",
    legionType: "region",
},   // 安第斯起义军｜主将 卡塔里
"abkhazia_kingdom": {
    legionName: "封建时代巴格拉特铁骑军团",
    legionType: "region",
},   // 阿布哈兹王国｜主将 巴格拉特
"mac_dynasty": {
    legionName: "帝国时代安南军团",
    legionType: "region",
},   // 莫朝｜主将 区大任
"restored_hanthawaddy": {
    legionName: "帝国时代缅甸军团",
    legionType: "region",
},   // 复兴汉达瓦底｜主将 彬尼亚达拉
"bashkir": {
    legionName: "帝国时代突厥斯坦军团",
    legionType: "region",
},   // 巴什基尔｜主将 卡拉萨卡尔
"drevlians": {
    legionName: "封建时代基辅罗斯军团",
    legionType: "region",
},   // 德列夫利安人｜主将 日托米尔
"marcomanni": {
    legionName: "古典时代马科曼尼军团",
    legionType: "region",
},   // 马科曼尼｜主将 马罗博杜斯
"serbia_revolution": {
    legionName: "帝国时代骠骑先锋军团",
    legionType: "region",
},   // 塞尔维亚革命｜主将 辛格利奇
"caledonia": {
    legionName: "古典时代皮克特军团",
    legionType: "region",
},   // 喀里多尼亚｜主将 卡尔加库斯
"goths_migration": {
    legionName: "古典时代北欧日耳曼军团",
    legionType: "region",
},   // 哥特人｜主将 贝里格
"syracuse": {
    legionName: "古典时代叙拉古军团",
    legionType: "region",
},   // 叙拉古｜主将 阿加索克利
"hamdanid": {
    legionName: "封建时代哈里发军团",
    legionType: "region",
},   // 哈姆丹王朝｜主将 赛弗道莱
"wiman_joseon": {
    legionName: "古典时代高句丽军团",
    legionType: "region",
},   // 卫满朝鲜｜主将 卫满
"gusiluo": {
    legionName: "城堡时代萨迦军团",
    legionType: "region",
},   // 唃厮啰｜主将 木征
"old_saxons": {
    legionName: "封建时代奥斯特法伦军团",
    legionType: "region",
},   // 古撒克逊｜主将 亨吉斯特
"alamanni": {
    legionName: "古典时代日耳曼尼亚军团",
    legionType: "region",
},   // 阿勒曼尼｜主将 克诺多马尔
"taifa_toledo": {
    legionName: "城堡时代摩尔军团",
    legionType: "region",
},   // 托莱多泰法｜主将 卡迪尔
"florence": {
    legionName: "城堡时代意大利雇兵军团",
    legionType: "region",
},   // 佛罗伦萨共和国｜主将 洛伦佐
"tuitonga": {
    legionName: "城堡时代爪哇军团",
    legionType: "region",
},   // 汤加帝国｜主将 莫莫
"rapanui": {
    legionName: "城堡时代爪哇军团",
    legionType: "region",
},   // 拉帕努伊｜主将 霍图玛图阿
"later_baekje": {
    legionName: "封建时代新罗军团",
    legionType: "region",
},   // 后百济｜主将 神剑
"arverni": {
    legionName: "古典时代高卢军团",
    legionType: "region",
},   // 阿维尔尼｜主将 维钦托利
"imro": {
    legionName: "帝国时代里拉军团",
    legionType: "region",
},   // 内马其顿革命组织｜主将 代尔切夫
"bulgaria_third": {
    legionName: "帝国时代里拉军团",
    legionType: "region",
},   // 保加利亚公国｜主将 列夫斯基
"aksum": {
    legionName: "封建时代阿比西尼亚军团",
    legionType: "region",
},   // 阿克苏姆｜主将 埃扎纳
"milan_duchy": {
    legionName: "帝国时代意大利皇家军团",
    legionType: "region",
},   // 米兰公国｜主将 斯福尔扎
"lombard_league": {
    legionName: "城堡时代意大利雇兵军团",
    legionType: "region",
},   // 伦巴第联盟｜主将 比安德拉泰
"cilicia_armenia": {
    legionName: "城堡时代奇里乞亚军团",
    legionType: "region",
},   // 奇里乞亚亚美尼亚｜主将 托罗斯二世
"armenia_arsacid": {
    legionName: "古典时代大亚美尼亚军团",
    legionType: "region",
},   // 阿萨息斯亚美尼亚｜主将 瓦尔丹
"syunik_bek": {
    legionName: "帝国时代亚美尼亚军团",
    legionType: "region",
},   // 休尼克｜主将 达维德
"northumbria": {
    legionName: "封建时代盎格鲁撒克逊军团",
    legionType: "region",
},   // 诺森布里亚｜主将 艾特尔弗里思
"wessex": {
    legionName: "封建时代盎格鲁撒克逊军团",
    legionType: "region",
},   // 威塞克斯｜主将 阿尔弗雷德
"subroman_britain": {
    legionName: "封建时代盎格鲁撒克逊军团",
    legionType: "region",
},   // 后罗马不列颠｜主将 兰斯洛特
"xinmeiliyan": {
    legionName: "古典时代黑海军团",
    legionType: "region",
},   // 辛梅里安｜主将 图格达梅
"aixini": {
    legionName: "古典时代布立吞军团",
    legionType: "region",
},   // 爱西尼｜主将 布狄卡
"yinduxila": {
    legionName: "古典时代旁遮普军团",
    legionType: "region",
},   // 印度希腊王国｜主将 米南德
"asakaini": {
    legionName: "古典时代旁遮普军团",
    legionType: "region",
},   // 阿萨凯尼｜主将 阿夫里凯斯
    // 🔴 [2026-10-25 主人令「全面修复」] 势力编制指针按「该势力主将的实际军团（势力时代 × 据点文化）」对齐；
    //    跨多文化的势力一个指针表达不了全部，以主将为准。该指针只作「该格没有军团」时的兜底，不给带将部队用。
    //    · 第一批（旧 STARTING_CAPITALS 首府过时）：色雷斯/苻秦/乌桓/肃慎/骆越/冉魏/杜尔伯特/瞿折罗/荷东印/巽伽/后梁/汉赵。
    //    · 第二批（印度据点文化按 §五.2 归位后同步）：孔雀帝国/摩揭陀/迦尸/拘萨罗/鸯伽/巽伽→古典孔雀，
    //      戒日/瞿折罗→封建戒日，乔汉→城堡古吉拉特，锡克→帝国旁遮普，僧伽罗→古典泰米尔，奥里泰/食鱼族→古典贵霜。
    // 🔴 [2026-10-24] 恢复被并进旧占位势力 panjun 的各家政权（该占位势力已于 2026-10-25 按主人令删除；
    //    动乱番号＝三级「盗贼团伙」（原名「起义军」）；其余沿用原时代军团）
    // 🔴 [2026-10-25 主人令「加一个最知名的就可以了」] 大和（大和朝廷·封建时代）｜主将坂上田村麻吕（京都 JAPAN × 封建）＝封建时代平安军团
    "riben": {
        legionName: "封建时代平安军团",
        legionType: "region",
    },
    "yamato": {
        legionName: "封建时代平安军团",
        legionType: "region",
    },
    "omura": {
        legionName: "帝国时代武家军团",
        legionType: "region",
    },
    "goto": {
        legionName: "帝国时代武家军团",
        legionType: "region",
    },
    "qiufu": {
        legionName: "封建时代江淮军团",
        legionType: "sub",
    },
    "chendiaoyan": {
        legionName: "城堡时代湘楚军团",
        legionType: "sub",
    },
    "yezongliu": {
        legionName: "城堡时代江南军团",
        legionType: "sub",
    },
    "qianhui": {
        legionName: "帝国时代中国军团",
        legionType: "sub",
    },
    "miaomin": {
        legionName: "帝国时代湖广军团",
        legionType: "sub",
    },
    "zhongxiang": {
        legionName: "城堡时代湘楚军团",
        legionType: "sub",
    },
    "yang_bozhou": {
        legionName: "城堡时代川峡军团",
        legionType: "sub",
    },
    "she": {
        legionName: "帝国时代四川军团",
        legionType: "sub",
    },
    "tan_d": {
        legionName: "城堡时代川峡军团",
        legionType: "sub",
    },
    "wumeng": {
        legionName: "城堡时代川峡军团",
        legionType: "sub",
    },
    "boren": {
        legionName: "城堡时代川峡军团",
        legionType: "sub",
    },
    "sou": {
        legionName: "古典时代巴蜀军团",
        legionType: "sub",
    },
    "qiong": {
        legionName: "古典时代巴蜀军团",
        legionType: "sub",
    },
    "dongzu": {
        legionName: "城堡时代川峡军团",
        legionType: "sub",
    },
    "shengmiao": {
        legionName: "帝国时代四川军团",
        legionType: "region",
    },
    "buyi_d": {
        legionName: "帝国时代四川军团",
        legionType: "region",
    },
    "shuizu": {
        legionName: "帝国时代四川军团",
        legionType: "region",
    },
    "haikou": {
        // 🔴 [2026-11-05 主人令「海贼倭寇军团是个军团」] 势力指针指向三级军团「海贼倭寇军团」（全部 5 名倭寇武将已手写挂该番号）
        legionName: "海贼倭寇军团",
        legionType: "sub",
    },
    "liuzhen": {
        legionName: "封建时代河朔军团",
        legionType: "sub",
    },
    "kilwa": {
        legionName: "城堡时代埃塞俄比亚军团",
        legionType: "sub",
    },
    "mombasa": {
        legionName: "帝国时代阿姆哈拉军团",
        legionType: "sub",
    },
    "mogadishu": {
        legionName: "城堡时代埃塞俄比亚军团",
        legionType: "sub",
    },
    "zuraid": {
        legionName: "城堡时代撒拉森军团",
        legionType: "sub",
    },
    "pattani": {
        legionName: "帝国时代海峡军团",
        legionType: "sub",
    },

    // 🔴 [2026-10-25 主人令「删除起义势力，哪有历史上哪有这个势力呀」] 原「起义（panjun）占位势力」条目已删除；
    //    起义首领各自是独立势力（太平天国/大顺/大西…），军团照旧挂三级「盗贼团伙」。
    "dashun": {
        legionName: "帝国时代中国军团",
        legionType: "sub",
    },
    "taiping": {
        legionName: "帝国时代湖广军团",
        legionType: "sub",
    },
    // 🔴 [2026-10-18 主人令「先两个」] 三级军团首次套用（口径：军团建筑文化 = 武将据点的建筑风格，且武将为帝国时代）：
    //   亚速尔·西普里亚诺（帝国时代，据点安格拉 city_angra｜PORTUGUESE）→ 帝国时代葡萄牙风琴军团
    //   纳韦尔布塔·加尔瓦里诺（帝国时代，据点科利普利 city_kelipuli｜MAPUCHE）→ 帝国时代安第斯游击军团
    "genji_iyo": {
        legionName: "城堡时代幕府军团",
        legionType: "sub",
    },
    "teluoyi": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "yun": {
        legionName: "先秦军团",
        legionType: "sub",
    },
    "xingwei": {
        legionName: "城堡时代伊洛瓦底军团",
        legionType: "sub",
    },
    "kelite": {
    // 🔴 [2026-10-25 主人令「军团＝势力时代×据点文化」] 势力时代段按主将成名年＝城堡 → 意大利城邦军团
        legionName: "城堡时代意大利雇兵军团",
        legionType: "sub",
    },
    "sailiugu": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "iga_d": {
        legionName: "帝国时代武家军团",
        legionType: "sub",
    },
    "sanfoqi": {
        legionName: "封建时代三佛齐军团",
        legionType: "sub",
    },
    "lunbadi": {
        legionName: "封建时代伦巴第军团",
        legionType: "sub",
    },
    "suosuo": {
        legionName: "城堡时代马里军团",
        legionType: "sub",
    },
    "yipilusi": {
        legionName: "古典时代赫拉斯军团",
        legionType: "sub",
    },
    "kushi": {
        legionName: "古典时代提格雷军团",
        legionType: "sub",
    },
    "didi": {
        legionName: "城堡时代尼德兰军团",
        legionType: "sub",
    },
    "wu": {
        legionName: "先秦军团",
        legionType: "sub",
    },
    "yong_zhanghan": {
        legionName: "古典时代华夏军团",
        legionType: "region",
    },
    "qin": {
        legionName: "古典时代华夏军团",
        legionType: "region",
    },
    "nanyue": {
        legionName: "古典时代吴越军团",
        legionType: "region",
    },
    "han_d": {
        legionName: "古典时代华夏军团",
        legionType: "region",
    },
    "you": {
        legionName: "古典时代太行军团",
        legionType: "region",
    },
    "shu": {
        legionName: "古典时代巴蜀军团",
        legionType: "sub",
    },
    "ranwei_d": {
        legionName: "古典时代太行军团",
        legionType: "region",
    },
    "maqidun": {
        legionName: "古典时代马其顿军团",
        legionType: "sub",
    },
    "dianguo": {
        legionName: "古典时代巴蜀军团",
    },
    // 🔴 [2026-10-25 主人令] 大明（1368–1644）＝帝国时代（FACTION_ERA `ming_d` 全段帝国）｜首府北京 WEI 河朔
    //    → 帝国时代燕晋军团（京营/神机营/三眼铳）。原挂「城堡时代燕云军团」比势力时代早一档。
    "ming_d": {
        legionName: "帝国时代燕晋军团",
        legionType: "sub",
    },
    // 顺德（宁王朱宸濠 1519；据点豫章 江南）＝帝国时代两江军团
    "shunde": {
        legionName: "帝国时代两江军团",
        legionType: "sub",
    },
    // 建文（靖难中的建文朝廷 1399–1402；据点历下 河朔）＝帝国时代燕晋军团
    "jianwen": {
        legionName: "城堡时代江南军团",
        legionType: "sub",
    },
    // 🔴 [2026-10-25 主人令] 格皮德（5–6 世纪＝封建段）｜首府布达佩斯＝马扎尔 MAGYAR 建筑（2026-10-24 按史定）
    //    → 封建时代马扎尔军团。原无条目、回落文化区默认「城堡时代匈牙利王国军团」，比势力时代晚一档。
    "gepids": {
        legionName: "封建时代马扎尔军团",
        legionType: "sub",
    },
    // 🔴 [2026-10-25 主人令] 匈牙利｜拉约什二世 1526 莫哈奇＝帝国段（FACTION_ERA `mazhaer` 1526 起帝国）｜布达佩斯 MAGYAR
    //    → 帝国时代骠骑先锋军团（骠骑＝胡萨尔轻骑）。原挂「城堡时代匈牙利王国军团」早一档。
    "mazhaer": {
        legionName: "城堡时代匈牙利王国军团",
        legionType: "sub",
    },
    "bolan": {
        legionName: "城堡时代波兰王国军团",
        legionType: "sub",
    },
    "baojialiya": {
        legionName: "封建时代保加利亚军团",
        legionType: "sub",
    },
    "moerdaweiya": {
        legionName: "城堡时代博亚尔军团",
        legionType: "sub",
    },
    "walajiyia": {
        legionName: "城堡时代博亚尔军团",
        legionType: "sub",
    },
    "vidin_tsardom": {
        legionName: "城堡时代默西亚军团",
        legionType: "sub",
    },
    "damolaweiya": {
        legionName: "封建时代波希米亚军团",
        legionType: "sub",
    },
    "luosi": {
        legionName: "封建时代瓦良格军团",
        legionType: "sub",
    },
    "qiernigeweifu_gongguo": {
        legionName: "城堡时代博亚尔军团",
        legionType: "sub",
    },
    "xideweina": {
        legionName: "城堡时代博亚尔军团",
        legionType: "sub",
    },
    "fangla": {
        legionName: "城堡时代江南军团",
        legionType: "sub",
    },
    "batawei": {
        legionName: "古典时代日耳曼尼亚军团",
        legionType: "sub",
    },
    "xianlingqiang": {
        legionName: "古典时代发羌军团",
        legionType: "sub",
    },
    "shaodang": {
        legionName: "古典时代发羌军团",
        legionType: "sub",
    },
    "xibo_d": {
        legionName: "帝国时代突厥斯坦军团",
        legionType: "sub",
    },
    "oirat_ming": {
        legionName: "帝国时代蒙古军团",
        legionType: "sub",
    },
    "kazakh": {
        legionName: "帝国时代突厥斯坦军团",
        legionType: "sub",
    },
    "tuoming": {
        legionName: "帝国时代叶尔羌军团",
        legionType: "sub",
    },
    "tuerhute": {
        legionName: "帝国时代突厥斯坦军团",
        legionType: "sub",
    },
    "tumed": {
        legionName: "帝国时代察哈尔军团",
        legionType: "sub",
    },
    "kaerka": {
        legionName: "帝国时代蒙古军团",
        legionType: "sub",
    },
    "wuzhumuqin": {
        legionName: "帝国时代察哈尔军团",
        legionType: "sub",
    },
    "sunite": {
        legionName: "帝国时代察哈尔军团",
        legionType: "sub",
    },
    "buriat": {
        legionName: "帝国时代蒙古军团",
        legionType: "sub",
    },
    "huite": {
        legionName: "帝国时代突厥斯坦军团",
        legionType: "sub",
    },
    "juqu_d": {
        legionName: "古典时代漠南游牧军团",
        legionType: "sub",
    },
    "helian": {
        legionName: "古典时代漠南游牧军团",
        legionType: "sub",
    },
    "xueyantuo": {
        legionName: "封建时代突厥军团",
        legionType: "sub",
    },
    "shiwei": {
        legionName: "封建时代突厥军团",
        legionType: "sub",
    },
    "gaoche": {
        legionName: "封建时代突厥军团",
        legionType: "sub",
    },
    "bayegu": {
        legionName: "封建时代突厥军团",
        legionType: "sub",
    },
    "xierhe": {
        legionName: "封建时代图兰军团",
        legionType: "sub",
    },
    "xiongnu": {
        legionName: "古典时代漠南游牧军团",
        legionType: "sub",
    },
    "xijue": {
        legionName: "封建时代图兰军团",
        legionType: "sub",
    },
    "baidi": {
        legionName: "古典时代漠南游牧军团",
        legionType: "sub",
    },
    "yada": {
        legionName: "封建时代图兰军团",
        legionType: "sub",
    },
    "saman": {
        legionName: "封建时代图兰军团",
        legionType: "sub",
    },
    "keerkezi": {
        legionName: "封建时代图兰军团",
        legionType: "sub",
    },
    "qiepantuo": {
        legionName: "封建时代图兰军团",
        legionType: "sub",
    },
    "jiatailuoniya": {
        legionName: "封建时代伦巴第军团",
        legionType: "sub",
    },
    "fuguo": {
        legionName: "封建时代吐蕃军团",
        legionType: "region",
    },
    "tufa_d": {
        legionName: "古典时代漠南游牧军团",
        legionType: "region",
    },
    // 🔴 [2026-10-25 主人令] 大夏·西夏（982–1227）＝城堡时代（FACTION_ERA `dangxiang` 全段城堡）｜首府兴庆府 HEXI 河西
    //    → 城堡时代大夏军团（铁鹞子冷锻重甲/山讹）。原挂「封建时代河西军团」早一档。
    "dangxiang": {
        legionName: "城堡时代大夏军团",
        legionType: "sub",
    },
    "tubo": {
        legionName: "封建时代吐蕃军团",
        legionType: "region",
    },
    "qifu_d": {
        legionName: "古典时代漠南游牧军团",
        legionType: "sub",
    },
    "xiaobolu": {
        legionName: "封建时代吐蕃军团",
        legionType: "region",
    },
    "xihai_d": {
        legionName: "封建时代漠南军团",
        legionType: "region",
    },
    "supi": {
        legionName: "封建时代吐蕃军团",
        legionType: "region",
    },
    "bailang": {
        legionName: "封建时代吐蕃军团",
        legionType: "region",
    },
    "xiangxiong": {
        legionName: "封建时代吐蕃军团",
        legionType: "region",
    },
    "khoshut": {
        legionName: "帝国时代卫藏军团",
        legionType: "region",
    },
    "jinchuan_g": {
        legionName: "帝国时代卫藏军团",
        legionType: "region",
    },
    "gurkha": {
        legionName: "帝国时代卫藏军团",
        legionType: "region",
    },
    "xiadun": {
        legionName: "帝国时代卫藏军团",
        legionType: "region",
    },
    "ladakh": {
        legionName: "帝国时代卫藏军团",
        legionType: "region",
    },
    "tsangpa": {
        legionName: "帝国时代卫藏军团",
        legionType: "region",
    },
    "karmapa": {
        legionName: "帝国时代卫藏军团",
        legionType: "region",
    },
    "golog": {
        legionName: "帝国时代卫藏军团",
        legionType: "region",
    },
    "gar_kham": {
        legionName: "帝国时代卫藏军团",
        legionType: "region",
    },
    "kongsa": {
        legionName: "帝国时代卫藏军团",
        legionType: "region",
    },
    "hor": {
        legionName: "帝国时代卫藏军团",
        legionType: "region",
    },
    "galangdiba": {
        legionName: "帝国时代卫藏军团",
        legionType: "region",
    },
    "longwu": {
        legionName: "帝国时代两江军团",
        legionType: "region",
    },
    "lujian": {
        legionName: "帝国时代两江军团",
        legionType: "region",
    },
    "ming_zheng": {
        legionName: "帝国时代两江军团",
        legionType: "region",
    },
    "bailian": {
        legionName: "帝国时代湖广军团",
        legionType: "sub",
    },
    "manzhou_d": {
        legionName: "帝国时代八旗军团",
        legionType: "region",
    },
    "haixi_nvzhen": {
        legionName: "帝国时代八旗军团",
        legionType: "region",
    },
    "yeren_nvzhen": {
        legionName: "帝国时代八旗军团",
        legionType: "region",
    },
    "suolun": {
        legionName: "帝国时代八旗军团",
        legionType: "region",
    },
    "keerqin": {
        legionName: "帝国时代察哈尔军团",
        legionType: "region",
    },
    "eluoke": {
        legionName: "帝国时代八旗军团",
        legionType: "region",
    },
    "ewenki": {
        legionName: "帝国时代八旗军团",
        legionType: "region",
    },
    "yehe": {
        legionName: "帝国时代八旗军团",
        legionType: "region",
    },
    "wula": {
        legionName: "帝国时代八旗军团",
        legionType: "region",
    },
    "elunchunzu": {
        legionName: "帝国时代八旗军团",
        legionType: "region",
    },
    "minyue": {
        legionName: "古典时代吴越军团",
    },
    "ouyue": {
        legionName: "古典时代吴越军团",
    },
    "shang": {
        legionName: "先秦军团",
    },
    "qi": {
        legionName: "先秦军团",
    },
    "kong_d": {
        legionName: "先秦军团",
    },
    "zhou": {
        legionName: "先秦军团",
    },
    "shen": {
        legionName: "先秦军团",
        legionType: "sub",
    },
    "jin": {
        legionName: "先秦军团",
    },
    "yue": {
        legionName: "先秦军团",
    },
    "zhao": {
        legionName: "古典时代华夏军团",
    },
    "wei": {
        legionName: "先秦军团",
        legionType: "sub",
    },
    "caowei": {
        legionName: "古典时代华夏军团",
        legionType: "sub",
    },
    "yan": {
        legionName: "古典时代太行军团",
    },
    "han": {
        legionName: "古典时代华夏军团",
    },
    "nanzhao": {
        legionName: "封建时代剑南军团",
        legionType: "sub",
    },
    "dali": {
        legionName: "城堡时代川峡军团",
        legionType: "sub",
    },
    "yelusalengwg": {
        legionName: "城堡时代法兰西骑士军团",
        legionType: "sub",
    },
    "shengdian_qishi": {
        legionName: "城堡时代法兰西骑士军团",
        legionType: "sub",
    },
    "saipulusi": {
        legionName: "城堡时代法兰西骑士军团",
        legionType: "sub",
    },
    "aosiruowen": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "antiaokegongguo": {
        legionName: "城堡时代撒拉森军团",
        legionType: "sub",
    },
    "baojian_qishi": {
        legionName: "城堡时代条顿骑士军团",
        legionType: "sub",
    },
    "tiaodun_qishi": {
        legionName: "城堡时代条顿骑士军团",
        legionType: "sub",
    },
    "litaowan": {
        legionName: "城堡时代立陶宛大公国军团",
        legionType: "sub",
    },
    "yashu": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "adiyabeina": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "tuoba": {
        legionName: "古典时代太行军团",
        legionType: "sub",
    },
    "xila": {
        legionName: "古典时代雅典军团",
        legionType: "sub",
    },
    "lagoniya": {
        legionName: "古典时代斯巴达军团",
        legionType: "sub",
    },
    "boootiya": {
        legionName: "古典时代赫拉斯军团",
        legionType: "sub",
    },
    "talanduo": {
        legionName: "古典时代赫拉斯军团",
        legionType: "sub",
    },
    "baizanting": {
        legionName: "封建时代罗曼尼亚军团",
        legionType: "sub",
    },
    "ayoubu": {
        legionName: "城堡时代撒拉森军团",
        legionType: "sub",
    },
    "mamuluke": {
        legionName: "城堡时代撒拉森军团",
        legionType: "region",
    },
    "guanche": {
    // 🔴 [2026-10-25 主人令「军团＝势力时代×据点文化」] 柏柏尔文化城堡档＝摩尔军团
        legionName: "城堡时代摩尔军团",
        legionType: "sub",
    },
    "zhagewei": {
        legionName: "城堡时代埃塞俄比亚军团",
        legionType: "sub",
    },
    "inca": {
        legionName: "城堡时代印加军团",
        legionType: "sub",
    },
    "tang": {
        legionName: "封建时代中原军团",
        legionType: "sub",
    },
    "da_qin": {   // 🔴 [2026-10-28 主人令「一个势力不要开战，要不就分开势力」] 大秦（朱泚）｜主将朱泚（长安 CENTRAL × 封建）＝封建时代中原军团
        legionName: "封建时代中原军团",
        legionType: "sub",
    },
    "jinzhang": {
        legionName: "城堡时代河中军团",
        legionType: "sub",
    },
    "baojiaer": {
        legionName: "城堡时代河中军团",
        legionType: "sub",
    },
    "kelimiya": {
    // 🔴 [2026-10-25 主人令「军团＝势力时代×据点文化」] 主将＝帝国段 → 意大利雇佣军团
        legionName: "城堡时代意大利雇兵军团",
        legionType: "sub",
    },
    "menggu_d": {
        legionName: "城堡时代蒙古军团",
        legionType: "sub",
    },
    "kereyid": {
        legionName: "城堡时代蒙古军团",
        legionType: "sub",
    },
    "naiman": {
        legionName: "城堡时代河中军团",
        legionType: "sub",
    },
    "tatar": {
        legionName: "城堡时代蒙古军团",
        legionType: "sub",
    },
    "ongut": {
        legionName: "城堡时代漠南蒙古军团",
        legionType: "sub",
    },
    "dada_ming": {
        legionName: "帝国时代察哈尔军团",
        legionType: "sub",
    },
    "yuan_d": {
        legionName: "城堡时代漠南蒙古军团",
        legionType: "sub",
    },
    "hongirad": {
        legionName: "城堡时代蒙古军团",
        legionType: "sub",
    },
    "zhadalan": {
        legionName: "城堡时代蒙古军团",
        legionType: "sub",
    },
    "zhuerqi": {
        legionName: "城堡时代蒙古军团",
        legionType: "sub",
    },
    "zubu": {
        legionName: "封建时代突厥军团",
        legionType: "sub",
    },
    "salai": {
        legionName: "城堡时代河中军团",
        legionType: "sub",
    },
    // 🔴 [2026-10-25 主人令] 库曼｜主将图戈尔坎落势力古典段（FACTION_ERA `kuman_oleshky` 1200 前＝古典）｜首府奥列什基 CUMAN
    //    → 古典时代萨尔马提亚军团（库曼文化古典档＝萨尔马提亚—阿兰草原重骑）。原挂「城堡时代库曼军团」晚一档。
    "kuman_oleshky": {
        legionName: "城堡时代库曼军团",
        legionType: "sub",
    },
    "tuolemi": {
        // 🔴 [2026-11-10] 亚历山大城按史改 MACEDONIAN 后，主将托勒密一世的军团＝古典 × 马其顿；指针按其实际军团对齐（只用于该势力无将守城兜底）
        legionName: "古典时代马其顿军团",
        legionType: "sub",
    },
    "siam": {
        legionName: "帝国时代湄公军团",
        legionType: "sub",
    },
    "xushouhui": {
        legionName: "城堡时代湘楚军团",
        legionType: "sub",
    },
    "sunwu_d": {
        legionName: "古典时代吴越军团",
        legionType: "sub",
    },
    "kongque": {
        legionName: "古典时代摩揭陀军团",
        legionType: "sub",
    },
    "tiemuer": {
        legionName: "城堡时代河中军团",
        legionType: "sub",
    },
    "mojietuo": {
        legionName: "古典时代摩揭陀军团",
        legionType: "sub",
    },
    "jialatai": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    // 🔴 [2026-10-18 主人令「放宽」] 换挂帝国时代苏丹亲兵军团（穆罕默德二世·布尔萨 TURKS；武将为城堡时代，已放宽）
    "osman": {
        legionName: "帝国时代苏丹亲兵军团",
        legionType: "sub",
    },
    "kesa": {
        legionName: "封建时代德莱木军团",
        legionType: "region",
    },
    // 🔴 [2026-10-25 主人令] 萨维尔（5–8 世纪＝封建段）｜首府谢缅杰尔 CUMAN → 封建时代可萨军团（可萨汗国草原）
    //    原挂「封建时代河中军团」是河中（CENTRAL_ASIA）文化，文化错。
    "xiemian": {
        legionName: "封建时代可萨军团",
        legionType: "sub",
    },
    // 🔴 [2026-10-25 主人令] 伊蒂尔汗国＝可萨（7–10 世纪＝封建段）｜首府伊蒂尔 CUMAN → 封建时代可萨军团。
    //    原挂「封建时代河中军团」文化错。
    "aqimeinide": {
        legionName: "古典时代法尔斯军团",
        legionType: "sub",
    },
    "sardis_satrapy": {
        legionName: "古典时代法尔斯军团",
        legionType: "sub",
    },
    "kanan": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "feilisidin": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "xianbei": {
        legionName: "古典时代肃慎军团",
        legionType: "region",
    },
    "wuhuan": {
        legionName: "古典时代漠南游牧军团",
        legionType: "region",
    },
    "fuyu": {
        legionName: "古典时代肃慎军团",
        legionType: "region",
    },
    "murong": {
        legionName: "古典时代漠南游牧军团",
        legionType: "region",
    },
    "yilou": {
        legionName: "古典时代肃慎军团",
        legionType: "region",
    },
    "liao_d": {
        legionName: "封建时代漠南军团",
        legionType: "sub",
    },
    "kumoxi": {
        legionName: "封建时代漠南军团",
        legionType: "sub",
    },
    "jiashi_d": {
        legionName: "古典时代摩揭陀军团",
        legionType: "sub",
    },
    "funan": {
        legionName: "古典时代扶南军团",
        legionType: "sub",
    },
    "aztec": {
        legionName: "城堡时代阿兹特克军团",
        legionType: "sub",
    },
    "bogendigongguo": {
        legionName: "城堡时代尼德兰军团",
        legionType: "sub",
    },
    "bogendi_wangguo": {
        legionName: "古典时代萨波迪亚军团",
        legionType: "region",
    },
    "aquidan": {
        legionName: "封建时代法兰克军团",
        legionType: "sub",
    },
    "yinggelan": {
    // 🔴 [2026-10-25 主人令「军团＝势力时代×据点文化」] 首府温彻斯特改不列颠文化（BRITONS）；帝国段 → 帝国时代不列颠军团
        legionName: "城堡时代英格兰军团",
        legionType: "sub",
    },
    "tuomengde": {
        legionName: "城堡时代盖尔军团",
        legionType: "sub",
    },
    "weiershigongguo": {
        legionName: "城堡时代盖尔军团",
        legionType: "sub",
    },
    "wuzhou_d": {
        legionName: "封建时代中原军团",
        legionType: "sub",
    },
    "kaernute": {
        legionName: "古典时代高卢军团",
        legionType: "sub",
    },
    "boluo": {
        legionName: "封建时代文迦军团",
        legionType: "sub",
    },
    "luoma_diguo": {
        legionName: "古典时代罗马军团",
        legionType: "sub",
    },
    "seleisi": {
        legionName: "古典时代色雷斯军团",
        legionType: "sub",
    },
    "gaolu": {
        legionName: "城堡时代法兰西骑士军团",
        legionType: "sub",
    },
    "falanji": {
        legionName: "封建时代法兰克军团",
        legionType: "sub",
    },
    // 🔴 [2026-10-28 主人批立] 科隆大主教区（新势力）：指针＝主将西格弗里德的实际军团（城堡×法兰西格；仅作无该格时兜底）
    "koln": {
        legionName: "城堡时代法兰西骑士军团",
        legionType: "sub",
    },
    "xigete": {
        legionName: "封建时代阿斯图里亚斯军团",
        legionType: "sub",
    },
    "donggete": {
        legionName: "封建时代阿斯图里亚斯军团",
        legionType: "sub",
    },
    "sashan": {
        legionName: "古典时代波斯军团",
        legionType: "sub",
    },
    "xinbuli": {
        legionName: "古典时代日德兰军团",
        legionType: "region",
    },
    "danmai": {
        legionName: "封建时代丹人军团",
        legionType: "sub",
    },
    "nuowei": {
        legionName: "封建时代维京军团",
        legionType: "sub",
    },
    // 🔴 [2026-10-05 主人令「去找合适的套用上」] 三支新二级军团的势力：
    //    撒克逊 → 麦西亚（奥法）、盎格鲁（阿尔弗雷德，见上）；丹麦 → 丹麦（见上）；瓦良格 → 瑞典（瓦良格卫队主要出自瑞典人）
    "maixiya": {
    // 🔴 [2026-10-25 主人令「军团＝势力时代×据点文化」] 首府牛津改不列颠文化（BRITONS）→ 封建档＝盎格鲁撒克逊军团
        legionName: "封建时代盎格鲁撒克逊军团",
        legionType: "sub",
    },
    "ruidian_si": {
    // 🔴 [2026-10-25 主人令「军团＝势力时代×据点文化」] 首府斯德哥尔摩改北欧文化（VIKINGS）；帝国段 → 达拉纳长矛军团
        legionName: "帝国时代达拉纳长矛军团",
        legionType: "sub",
    },
    "awaer": {
        legionName: "封建时代潘诺尼亚军团",
        legionType: "region",
    },
    "xiongren": {
        legionName: "古典时代匈人军团",
        legionType: "sub",
    },
    "ethiopia": {
    // 🔴 [2026-10-25 主人令「军团＝势力时代×据点文化」] 城堡段 × 埃塞俄比亚文化＝埃塞俄比亚军团
        legionName: "城堡时代埃塞俄比亚军团",
        legionType: "sub",
    },
    "yidelisi": {
        legionName: "封建时代柏柏尔军团",
        legionType: "sub",
    },
    "mulabite": {
        legionName: "城堡时代摩尔军团",
        legionType: "sub",
    },
    "awraba": {
        legionName: "封建时代柏柏尔军团",
        legionType: "sub",
    },
    // 🔴 [2026-10-28 主人批修] 马林王朝（新势力）：指针＝主将阿布·哈桑的实际军团（城堡×摩尔格；仅作无该格时兜底）
    "malin": {
        legionName: "城堡时代摩尔军团",
        legionType: "sub",
    },
    "chenla": {
        legionName: "封建时代高棉军团",
        legionType: "sub",
    },
    "gurjara": {
        legionName: "封建时代古贾拉铁骑军团",
        legionType: "sub",
    },
    // 🔴 [2026-10-25 主人令] 亚美尼亚｜托罗斯二世（1145–1169，奇里乞亚亚美尼亚）落城堡段（FACTION_ERA `wulaertu` 1140 起城堡）
    //    ｜首府埃里温 ARMENIANS → 城堡时代奇里乞亚军团（亚美尼亚文化的城堡档＝奇里乞亚王国）。
    //    原挂「古典时代大亚美尼亚军团」早两档。
    "wulaertu": {
        legionName: "封建时代巴格拉图尼军团",
        legionType: "sub",
    },
    "ashikaga": {
        legionName: "城堡时代幕府军团",
        legionType: "sub",
    },
    "womaya": {
        legionName: "封建时代哈里发军团",
        legionType: "sub",
    },
    "maya": {
        legionName: "封建时代尤卡坦军团",
        legionType: "sub",
    },
    "goryeo": {
    // 🔴 [2026-10-25 主人令「军团＝势力时代×据点文化」] 高丽（918–1392）＝城堡时代高丽军团
        legionName: "城堡时代高丽军团",
        legionType: "sub",
    },
    "joseon": {
        legionName: "帝国时代朝鲜军团",
        legionType: "sub",
    },
    "deli": {
        legionName: "城堡时代德里军团",
        legionType: "sub",
    },
    // 🔴 [2026-10-28 主人批立] 苏尔王朝（新势力）：指针＝主将赫穆的实际军团（帝国×莫卧儿格；仅作无该格时兜底）
    "sur": {
        legionName: "帝国时代印度斯坦军团",
        legionType: "sub",
    },
    "mowoer": {
        legionName: "帝国时代印度斯坦军团",
        legionType: "sub",
    },
    "manding": {
        legionName: "城堡时代马里军团",
        legionType: "sub",
    },
    "jienei": {
        legionName: "城堡时代马里军团",
        legionType: "sub",
    },
    "ghana_diguo": {
        // 🔴 [2026-10-25 主人令「加纳有据点无开局武将，新增加纳帝国势力＋武将，要文化相同」] 库姆比萨利赫（AFRICA）→ 封建时代加纳军团
        legionName: "封建时代加纳军团",
        legionType: "sub",
    },
    "malacca": {
        legionName: "城堡时代爪哇军团",
        legionType: "sub",
    },
    "pagan": {
        legionName: "城堡时代伊洛瓦底军团",
        legionType: "sub",
    },
    "dayue": {
        legionName: "城堡时代红河军团",
        legionType: "sub",
    },
    "xixiliwangguo": {
        legionName: "城堡时代诺曼军团",
        legionType: "sub",
    },
    "liangxixili": {
        legionName: "帝国时代西西里军团",
        legionType: "region",
    },
    // 🔴 [2026-10-24 主人授权新增] 撒丁阿尔博雷亚判官国：同文化（SICILIANS）× 城堡时代
    "aboerleiya": {
        legionName: "城堡时代诺曼军团",
        legionType: "sub",
    },
    "kalbids": {
        legionName: "封建时代埃米尔军团",
        legionType: "region",
    },
    "taluma": {
        legionName: "封建时代三佛齐军团",
        legionType: "region",
    },
    "arevaci": {
        legionName: "古典时代凯尔特伊比利亚军团",
        legionType: "region",
    },
    "belli": {
        legionName: "古典时代凯尔特伊比利亚军团",
        legionType: "region",
    },
    "qiajia": {
        legionName: "帝国时代法尔斯军团",
        legionType: "region",
    },
    "yili": {
        legionName: "古典时代色雷斯军团",
        legionType: "region",
    },
    "daqiya": {
        legionName: "古典时代色雷斯军团",
        legionType: "region",
    },
    "ante": {
        legionName: "古典时代安特军团",
        legionType: "region",
    },
    "suweihui": {
        legionName: "封建时代苏维汇铁骑军团",
        legionType: "region",
    },
    "yibiluliya": {
        legionName: "古典时代高加索伊比利亚军团",
        legionType: "region",
    },
    "yicha": {
        legionName: "帝国时代玛雅军团",
        legionType: "region",
    },
    "mengjiala": {
        legionName: "城堡时代孟加拉军团",
        legionType: "region",
    },
    "xisa": {
        legionName: "古典时代萨卡军团",
        legionType: "region",
    },
    "xilawangguo": {
        legionName: "帝国时代希腊轻骑军团",
        legionType: "region",
    },
    "mani_beylik": {
        legionName: "帝国时代曼尼军团",
        legionType: "region",
    },
    "filiki_eteria": {
        legionName: "帝国时代希腊国民军团",
        legionType: "region",
    },
    "saadi_sultanate": {
        legionName: "帝国时代巴巴里军团",
        legionType: "region",
    },
    "belgian_states": {
        legionName: "帝国时代弗兰德斯军团",
        legionType: "region",
    },
    "morea_despotate": {
        legionName: "城堡时代摩里亚军团",
        legionType: "region",
    },
    "thessalonica_kingdom": {
        legionName: "城堡时代瓦尔达尔军团",
        legionType: "region",
    },
    "hengshan_fu": {
        legionName: "城堡时代燕云军团",
        legionType: "region",
    },
    "khokhar": {
        legionName: "城堡时代五河军团",
        legionType: "region",
    },
    "suiones": {
        legionName: "古典时代北欧日耳曼军团",
        legionType: "region",
    },
    "yadian_gongguo": {
        legionName: "城堡时代雅典公国军团",
        legionType: "region",
    },
    "mayapan": {
        legionName: "城堡时代玛雅潘军团",
        legionType: "region",
    },
    "songhai": {
        legionName: "帝国时代桑海军团",
        legionType: "region",
    },
    "shahi": {
        legionName: "封建时代犍陀罗军团",
        legionType: "region",
    },
    "luxitaniya": {
        legionName: "古典时代卢西塔尼亚军团",
        legionType: "region",
    },
    "tuoerkete": {
        legionName: "封建时代托尔特克军团",
        legionType: "region",
    },
    "yidali_wangguo": {
        legionName: "帝国时代意大利军团",
        legionType: "region",
    },
    "boximiya": {
        legionName: "帝国时代波希米亚雇佣军团",
        legionType: "sub",
    },
    "zhuluo": {
        legionName: "城堡时代德干军团",
        legionType: "sub",
    },
    "pandiya": {
        legionName: "城堡时代德干军团",
        legionType: "sub",
    },
    "gelujiya": {
        legionName: "城堡时代格鲁吉亚军团",
        legionType: "sub",
    },
    "dajin": {
        legionName: "城堡时代女真军团",
        legionType: "sub",
    },
    "muisca": {
        legionName: "城堡时代穆伊斯卡军团",
        legionType: "sub",
    },
    "tupi": {
        legionName: "帝国时代塔莫约军团",
        legionType: "sub",
    },
    // 🔴 [2026-10-25 主人令] 卡斯蒂利亚｜莱加斯皮 1565 落帝国段（FACTION_ERA `kasidiliya` 1491 起帝国）｜首府马德里 SPANISH
    //    → 帝国时代西班牙方阵军团（特西奥方阵）。原挂「城堡时代卡斯蒂利亚军团」早一档。
    "kasidiliya": {
        legionName: "城堡时代卡斯蒂利亚军团",
        legionType: "sub",
    },
    // 🔴 [2026-10-18 主人令「放宽」] 换挂帝国时代西班牙征服军团（皮萨罗·利马 INCA；军团建筑文化仍 SPANISH，已放宽）
    "xibanya": {
        legionName: "帝国时代西班牙征服军团",
        legionType: "sub",
    },
    "alagong": {
        legionName: "城堡时代卡斯蒂利亚军团",
        legionType: "sub",
    },
    "putaoya": {
        legionName: "城堡时代葡萄牙王国军团",
        legionType: "sub",
    },
    "mapuche": {
        legionName: "帝国时代阿劳卡尼亚军团",
        legionType: "sub",
    },
    // 🔴 [2026-10-25 主人令] 宋（960–1279）＝城堡时代（FACTION_ERA `song` 全段城堡，北宋南宋同一支宋军）｜首府开封 CENTRAL 中原
    //    → 城堡时代中华军团（神臂弓/步人甲/斩马刀）。原挂「封建时代中原军团」早一档。
    "song": {
        legionName: "城堡时代中华军团",
        legionType: "sub",
    },
    "wusun": {
        legionName: "古典时代粟特军团",
        legionType: "sub",
    },
    "kanata": {
        legionName: "城堡时代德干军团",
        legionType: "sub",
    },
    "bulu": {
        legionName: "古典时代旁遮普军团",
        legionType: "sub",
    },
    "abasi": {
        legionName: "封建时代哈里发军团",
        legionType: "sub",
    },
    "buni": {
        legionName: "古典时代迦太基军团",
        legionType: "sub",
    },
    "bendou": {
        legionName: "城堡时代拜占庭军团",
        legionType: "sub",
    },
    "ansxi": {
        legionName: "古典时代粟特军团",
        legionType: "sub",
    },
    "champa": {
        legionName: "城堡时代吴哥军团",
        legionType: "sub",
    },
    "qimu": {
        legionName: "城堡时代印加军团",
        legionType: "sub",
    },
    "talasike": {
        legionName: "城堡时代阿兹特克军团",
        legionType: "sub",
    },
    "adal": {
        legionName: "城堡时代撒拉森军团",
        legionType: "sub",
    },
    "tianxiong": {
        legionName: "封建时代中原军团",
        legionType: "sub",
    },
    "huaixi": {
        legionName: "封建时代中原军团",
        legionType: "sub",
    },
    "gengshi": {
        legionName: "古典时代华夏军团",
        legionType: "sub",
    },
    "shierShijun": {
        legionName: "封建时代瞿越军团",
        legionType: "sub",
    },
    "xishan": {
        legionName: "帝国时代安南军团",
        legionType: "sub",
    },
    "malla": {
        legionName: "帝国时代卫藏军团",
        legionType: "sub",
    },
    "mihran": {
        legionName: "封建时代霍拉桑军团",
        legionType: "sub",
    },
    // 🔴 [2026-11-05 按A执行] "dongyang"（会稽义军）已并入隋国，编制指针删除（隋国军团按势力时代×据点文化自动判定）
    "xiwasi": {
        legionName: "城堡时代鲁姆塞尔柱军团",
        legionType: "sub",
    },
    "mengguqieke": {
        legionName: "城堡时代鲁姆塞尔柱军团",
        legionType: "sub",
    },
    "sumuroyi": {
        legionName: "帝国时代海峡军团",
        legionType: "sub",
    },
    "qiuchi": {
        legionName: "古典时代巴蜀军团",
        legionType: "sub",
    },
    "daxi_ming": {
        legionName: "帝国时代四川军团",
        legionType: "sub",
    },
    "luohu": {
        legionName: "城堡时代吴哥军团",
        legionType: "sub",
    },
    "zhangshicheng": {
        legionName: "城堡时代江南军团",
        legionType: "sub",
    },
    "dengmaoqi": {
        legionName: "城堡时代湘楚军团",
        legionType: "sub",
    },
    "shuntian": {
        legionName: "帝国时代两江军团",
        legionType: "sub",
    },
    "dacheng": {
        legionName: "帝国时代两江军团",
        legionType: "sub",
    },
    "ketagalan": {
        legionName: "帝国时代两江军团",
        legionType: "sub",
    },
    "erzhu": {
        legionName: "封建时代河朔军团",
        legionType: "sub",
    },
    "gaoqi_d": {
        legionName: "封建时代河朔军团",
        legionType: "sub",
    },
    "guiyi": {
        legionName: "封建时代河西军团",
        legionType: "sub",
    },
    "yangguan": {
        legionName: "古典时代凉州军团",
        legionType: "sub",
    },
    "xiliangjun": {
        legionName: "古典时代华夏军团",
        legionType: "sub",
    },
    "xinluo": {
        legionName: "封建时代新罗军团",
        legionType: "sub",
    },
    // ── 21 位边疆/非宋城堡时代势力军团精准安置（2026-09-18 主人定）──
    "suke": {
        legionName: "城堡时代吴哥军团",
        legionType: "sub",
    },
    "lancang": {
        legionName: "帝国时代湄公军团",
        legionType: "sub",
    },
    "taiyuan": {
        legionName: "城堡时代爪哇军团",
        legionType: "sub",
    },
    "ryukyu": {
        legionName: "城堡时代幕府军团",
        legionType: "sub",
    },
    "nongzhigao": {
        legionName: "封建时代荆湘军团",
        legionType: "sub",
    },
    "meitai": {
        legionName: "帝国时代恒河军团",
        legionType: "sub",
    },
    "luchuan": {
        legionName: "城堡时代伊洛瓦底军团",
        legionType: "sub",
    },
    "dai": {
        legionName: "城堡时代伊洛瓦底军团",
        legionType: "sub",
    },
    "luodian": {
        legionName: "城堡时代川峡军团",
        legionType: "sub",
    },
    "panyao": {
    // 🔴 [2026-10-26 主人令新增湖广] 主将实际为城堡段 × 湖广文化＝湘楚军团
        legionName: "城堡时代湘楚军团",
        legionType: "sub",
    },
    // 🔴 [2026-10-05 主人令「该是什么就是什么」] 这 4 家原先没登记军团、走文化区保底挂错了，按时代＋族归位：
    "shatuo": {            // 光禄城·李克用（沙陀，唐末，封建）
        legionName: "封建时代漠南军团",
        legionType: "sub",
    },
    "yuwen": {             // 武川镇·宇文泰（鲜卑，封建）
        legionName: "封建时代漠南军团",
        legionType: "sub",
    },
    // 🔴 [2026-10-07 主人令「符合历史就行」] 原未登记回落一级母体的 10 家势力改套二级/三级军团
    "xisi": {
        legionName: "封建时代德莱木军团",
        legionType: "sub",
    },
    "huluo": {
        legionName: "城堡时代法尔斯军团",
        legionType: "sub",
    },
    "saerbadaer": {
        legionName: "城堡时代法尔斯军团",
        legionType: "sub",
    },
    "bendou_d": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "fulijiya": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "ldiya": {
        legionName: "古典时代赫拉斯军团",
        legionType: "sub",
    },
    "kapaduoxiya": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "tailuona": {
        legionName: "城堡时代穆伊斯卡军团",
        legionType: "sub",
    },
    "teweierqie": {
        legionName: "帝国时代阿劳卡尼亚军团",
        legionType: "sub",
    },
    // 🔴 [2026-10-18 按史] 美洲欧洲殖民城按其建城者/驻将挂欧洲军团，不再挂特诺奇/塔莫约等土著军团。
    //    新阿姆斯特丹（荷兰）无 DUTCH 三级军团，按建城者低地日耳曼落 SAXONS 帝国时代萨克森军团。
    //    魁北克（新法兰西）无帝国时代法国殖民军团，按 FRANKS 帝国时代落重装骑兵军团。
    //    圣多明各 1496 属城堡时代；西班牙城堡时代落圣地亚哥骑士团。
    "manzheboyi": {
        legionName: "城堡时代爪哇军团",
        legionType: "sub",
    },
    "zhelouqi": {
        legionName: "封建时代古贾拉铁骑军团",
        legionType: "sub",
    },
    "kaliya": {
        legionName: "古典时代赫拉斯军团",
        legionType: "sub",
    },
    "tamoyue": {
        legionName: "帝国时代塔莫约军团",
        legionType: "sub",
    },
    "amaniyake": {
        legionName: "城堡时代法兰西骑士军团",
        legionType: "sub",
    },
    "taimier": {
        legionName: "帝国时代科罗曼德尔军团",
        legionType: "sub",
    },
    // 🔴 [2026-10-25 主人令] 莱昂｜拉米罗二世（931–951）落封建段（FACTION_ERA `leangongguo` 1191 前＝封建）｜首府萨拉曼卡 SPANISH
    //    → 封建时代摩尔游骑军团（封建档伊比利亚＝赫内特轻骑）。原挂「城堡时代卡斯蒂利亚军团」晚一档。
    "leangongguo": {
        legionName: "城堡时代卡斯蒂利亚军团",
        legionType: "sub",
    },
    "lagusa": {
        legionName: "城堡时代博亚尔军团",
        legionType: "sub",
    },
    "meikelunbao": {
        legionName: "城堡时代条顿骑士军团",
        legionType: "sub",
    },
    "bosiniya": {
        legionName: "城堡时代博亚尔军团",
        legionType: "sub",
    },
    "zhayan": {
        legionName: "城堡时代摩尔军团",
        legionType: "sub",
    },
    "jileinaijia": {
        legionName: "古典时代赫拉斯军团",
        legionType: "sub",
    },
    "nidelan": {
        legionName: "帝国时代普鲁士帝国军团",
        legionType: "sub",
    },
    "pomeilaniya": {
        legionName: "城堡时代条顿骑士军团",
        legionType: "sub",
    },
    "nasier": {
        legionName: "城堡时代撒拉森军团",
        legionType: "sub",
    },
    "pufaerci": {
        legionName: "城堡时代条顿骑士军团",
        legionType: "sub",
    },
    "hansa": {
        legionName: "帝国时代萨克森军团",
        legionType: "sub",
    },
    "weijing_york": {
        // 🔴 [2026-11-07 按史] 约克建筑文化＝BRITONS（罗马石城墙→盎格鲁-撒克逊→中世纪英格兰；维京约维克仅木构遗迹），
        //    主将埃里克血斧（封建）实际军团＝封建 × BRITONS，指针对齐
        legionName: "封建时代盎格鲁撒克逊军团",
        legionType: "sub",
    },
    "puluowangsi": {
        legionName: "城堡时代法兰西骑士军团",
        legionType: "sub",
    },
    "fulandesi": {
        legionName: "城堡时代法兰西骑士军团",
        legionType: "sub",
    },
    "bulabante": {
        legionName: "城堡时代尼德兰军团",
        legionType: "sub",
    },
    "piketai": {
        legionName: "封建时代爱尔兰军团",
        legionType: "sub",
    },
    "mangsite": {
        legionName: "封建时代爱尔兰军团",
        legionType: "sub",
    },
    "bulietani": {
        legionName: "城堡时代英格兰军团",
        legionType: "sub",
    },
    // 🔴 [2026-10-25 主人令·连锁修正] 塞尔维亚｜杜尚（1331–1355，都斯科普里）＝城堡段｜首府 **斯科普里**（1346 加冕地）SLAVIC
    //    → 城堡时代博亚尔重骑军团（原有正确值，本次保留）。曾误按旧首府登记 city_belgrade（MAGYAR，1456 匈牙利守城那段建筑）
    //    被判成「城堡时代匈牙利王国军团」；已按史把 STARTING_CAPITALS 的首府寄存器改成斯科普里（贝尔格莱德仍属塞尔维亚）。
    "saierweiya": {
        legionName: "城堡时代瓦尔达尔军团",
        legionType: "sub",
    },
    "habusibao": {
        legionName: "帝国时代普鲁士帝国军团",
        legionType: "sub",
    },
    "shiwaben": {
        legionName: "城堡时代条顿骑士军团",
        legionType: "sub",
    },
    "asikanani": {
        legionName: "城堡时代条顿骑士军团",
        legionType: "sub",
    },
    "wende": {
    // 🔴 [2026-10-25 主人令「军团＝势力时代×据点文化」] 首府马格德堡改萨克森文化（SAXONS）→ 封建档＝封建时代奥斯特法伦军团
        legionName: "封建时代奥斯特法伦军团",
        legionType: "sub",
    },
    "bafaliya": {
        legionName: "封建时代东法兰克军团",
        legionType: "sub",
    },
    "ruishi": {
        legionName: "城堡时代条顿骑士军团",
        legionType: "sub",
    },
    "eluosi_diguo": {
        legionName: "帝国时代俄罗斯军团",
        legionType: "sub",
    },
    "daniebo": {
        legionName: "城堡时代博亚尔军团",
        legionType: "sub",
    },
    "jialixiya": {
        legionName: "城堡时代博亚尔军团",
        legionType: "sub",
    },
    "pusikefu_gongheguo": {
        legionName: "城堡时代博亚尔军团",
        legionType: "sub",
    },
    "ouka": {
        legionName: "城堡时代博亚尔军团",
        legionType: "sub",
    },
    "bosi_puluosi": {
        legionName: "古典时代赫拉斯军团",
        legionType: "sub",
    },
    "teweier_gongguo": {
        legionName: "城堡时代博亚尔军团",
        legionType: "sub",
    },
    "suzidaer": {
        legionName: "城堡时代博亚尔军团",
        legionType: "sub",
    },
    "gesake": {
        legionName: "帝国时代俄罗斯军团",
        legionType: "sub",
    },
    "peilieya_gongguo": {
        legionName: "城堡时代博亚尔军团",
        legionType: "sub",
    },
    "min": {
        legionName: "封建时代江淮军团",
        legionType: "sub",
    },
    "seljuq": {
        legionName: "城堡时代阿塞拜疆军团",
        legionType: "sub",
    },
    "date_d": {
        legionName: "帝国时代武家军团",
        legionType: "sub",
    },
    "chosokabe": {
        legionName: "帝国时代武家军团",
        legionType: "sub",
    },
    "otomo_d": {
        legionName: "城堡时代幕府军团",
        legionType: "sub",
    },
    "kaga_d": {
        legionName: "帝国时代武家军团",
        legionType: "sub",
    },
    "suwa_d": {
        legionName: "城堡时代幕府军团",
        legionType: "sub",
    },
    "kakizaki": {
        legionName: "帝国时代武家军团",
        legionType: "sub",
    },
    "so": {
        legionName: "帝国时代武家军团",
        legionType: "sub",
    },
    "gaya": {
        legionName: "古典时代高句丽军团",
        legionType: "sub",
    },
    "guishuang": {
        legionName: "古典时代粟特军团",
        legionType: "sub",
    },
    "hui": {
        legionName: "古典时代高句丽军团",
        legionType: "sub",
    },
    "wuji": {
        legionName: "封建时代渤海军团",
        legionType: "sub",
    },
    "geluolu": {
        legionName: "封建时代图兰军团",
        legionType: "sub",
    },
    "tujue": {
        legionName: "封建时代突厥军团",
        legionType: "sub",
    },
    "duolu": {
        legionName: "封建时代图兰军团",
        legionType: "sub",
    },
    "rouran": {
        legionName: "古典时代匈奴军团",
        legionType: "sub",
    },
    "huihu": {
        legionName: "封建时代突厥军团",
        legionType: "sub",
    },
    // 🔴 [2026-11-01 按史] 甘州回鹘＝封建时代 × 河西文化（据点张掖 buildingStyle HEXI）→ 封建时代河西军团
    "chuyue": {
        legionName: "封建时代图兰军团",
        legionType: "sub",
    },
    "an": {
        legionName: "帝国时代突厥斯坦军团",
        legionType: "sub",
    },
    "jiazini": {
        legionName: "城堡时代法尔斯军团",
        legionType: "sub",
    },
    "huarazim": {
        legionName: "城堡时代河中军团",
        legionType: "sub",
    },
    "sogdian": {
        legionName: "封建时代图兰军团",
        legionType: "sub",
    },
    "yanda": {
        legionName: "封建时代图兰军团",
        legionType: "sub",
    },
    "fanyanna": {
        legionName: "封建时代图兰军团",
        legionType: "sub",
    },
    "ailao": {
        legionName: "古典时代巴蜀军团",
        legionType: "sub",
    },
    "dongxu": {
        legionName: "帝国时代缅甸军团",
        legionType: "sub",
    },
    "konbaung": {
        legionName: "帝国时代缅甸军团",
        legionType: "sub",
    },
    "hantawadi": {
        legionName: "城堡时代伊洛瓦底军团",
        legionType: "sub",
    },
    "cuanshi": {
        legionName: "封建时代剑南军团",
        legionType: "sub",
    },
    "paiwan": {
        legionName: "帝国时代海峡军团",
        legionType: "sub",
    },
    "yelang": {
        legionName: "古典时代巴蜀军团",
        legionType: "sub",
    },
    "chenghan": {
        legionName: "古典时代巴蜀军团",
        legionType: "sub",
    },
    "fushi": {
        legionName: "古典时代巴蜀军团",
        legionType: "sub",
    },
    "ba": {
        legionName: "古典时代巴蜀军团",
        legionType: "sub",
    },
    "bandun": {
        legionName: "古典时代巴蜀军团",
        legionType: "sub",
    },
    "dixiang": {
        legionName: "古典时代华夏军团",
        legionType: "region",
    },
    "gongsun_d": {
        legionName: "古典时代太行军团",
        legionType: "sub",
    },
    "yang_aner": {
        legionName: "城堡时代中华军团",
        legionType: "sub",
    },
    "wuling": {
        legionName: "古典时代吴越军团",
        legionType: "sub",
    },
    "sui": {
        legionName: "封建时代江淮军团",
        legionType: "sub",
    },
    "huangwang": {
        legionName: "封建时代中原军团",
        legionType: "sub",
    },
    "linshihong": {
        legionName: "封建时代江淮军团",
        legionType: "sub",
    },
    "she_ethnic": {
        legionName: "封建时代江淮军团",
        legionType: "sub",
    },
    "yizhi": {
        legionName: "古典时代大和军团",
        legionType: "sub",
    },
    "pyu": {
        legionName: "封建时代伊洛瓦底军团",
        legionType: "sub",
    },
    "badakhshan": {
        legionName: "帝国时代突厥斯坦军团",
        legionType: "sub",
    },
    "dulan_d": {
        legionName: "帝国时代法尔斯军团",
        legionType: "sub",
    },
    "wuyue": {
        legionName: "封建时代江淮军团",
        legionType: "sub",
    },
    "ahaomu": {
        legionName: "帝国时代恒河军团",
        legionType: "sub",
    },
    "yilihanguo_d": {
        legionName: "城堡时代阿塞拜疆军团",
        legionType: "sub",
    },
    "wulaertu_guo": {
        legionName: "古典时代大亚美尼亚军团",
        legionType: "sub",
    },
    "heti": {
        legionName: "古典时代安纳托利亚军团",
        legionType: "sub",
    },
    "pajiama": {
        legionName: "古典时代赫拉斯军团",
        legionType: "sub",
    },
    "luomu": {
        legionName: "城堡时代鲁姆塞尔柱军团",
        legionType: "sub",
    },
    "xibolai": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "maerta_qishi": {
        legionName: "城堡时代意大利雇兵军团",
        legionType: "sub",
    },
    "aiji": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "jialedi": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "paermila": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "xikesuosi": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "safawei_d": {
        legionName: "帝国时代法尔斯军团",
        legionType: "sub",
    },
    "sumeier": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "ailan": {
        legionName: "古典时代法尔斯军团",
        legionType: "sub",
    },
    "aiaoniya": {
        legionName: "古典时代赫拉斯军团",
        legionType: "sub",
    },
    "nabatai": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "xike": {
        legionName: "帝国时代旁遮普军团",
        legionType: "sub",
    },
    "jieri": {
        legionName: "封建时代多阿布军团",
        legionType: "sub",
    },
    "dedan": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "maidina": {
        legionName: "封建时代哈里发军团",
        legionType: "sub",
    },
    "gulaishi": {
        legionName: "封建时代哈里发军团",
        legionType: "sub",
    },
    "medang": {
        legionName: "封建时代三佛齐军团",
        legionType: "sub",
    },
    "ternate": {
        legionName: "帝国时代海峡军团",
        legionType: "sub",
    },
    "suomunate": {
    // 🔴 [2026-10-25 主人令「军团＝势力时代×据点文化」] 瞿折罗文化封建档＝古贾拉铁骑军团
        legionName: "城堡时代古吉拉特军团",
        legionType: "sub",
    },
    "taino_d": {
        legionName: "帝国时代塔莫约军团",
        legionType: "sub",
    },
    "chamorro": {
        legionName: "帝国时代海峡军团",
        legionType: "sub",
    },
    "aolisha": {
        legionName: "城堡时代德干军团",
        legionType: "sub",
    },
    "adile": {
        legionName: "帝国时代科罗曼德尔军团",
        legionType: "sub",
    },
    "yilisi": {
        legionName: "古典时代赫拉斯军团",
        legionType: "sub",
    },
    "wuer": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "muwaxide": {
        legionName: "城堡时代摩尔军团",
        legionType: "sub",
    },
    "yilaka": {
        legionName: "帝国时代格查武士军团",
        legionType: "sub",
    },
    //    卡塔赫纳 1741 是西班牙近代方阵守城，不取征服者军团。
    "gualani": {
        legionName: "帝国时代塔莫约军团",
        legionType: "sub",
    },
    "mallabhum": {
        legionName: "帝国时代恒河军团",
        legionType: "sub",
    },
    "samtskhe": {
        legionName: "城堡时代格鲁吉亚军团",
        legionType: "sub",
    },
    "qutb_shahi": {
        legionName: "帝国时代科罗曼德尔军团",
        legionType: "sub",
    },
    "tutul_xiu": {
        legionName: "封建时代尤卡坦军团",
        legionType: "sub",
    },
    "ayinu_ezo": {
        legionName: "城堡时代幕府军团",
        legionType: "sub",
    },
    "keernuwaye": {
        legionName: "封建时代盎格鲁撒克逊军团",
        legionType: "sub",
    },
    "aolitai": {
        legionName: "古典时代旁遮普军团",
        legionType: "sub",
    },
    "lugii": {
        legionName: "古典时代卢吉军团",
        legionType: "sub",
    },

    "chen": {
        legionName: "封建时代江淮军团",
        legionType: "region",
    },




    "xiou": {
        legionName: "古典时代吴越军团",
        legionType: "region",
    },
    "gouding": {
        legionName: "古典时代巴蜀军团",
        legionType: "region",
    },
    "luoyue": {
        legionName: "古典时代荆楚军团",
        legionType: "region",
    },
    "cen_d": {
        legionName: "帝国时代两江军团",
        legionType: "region",
    },
    "liren": {
    // 🔴 [2026-10-25 主人令「军团＝势力时代×据点文化」] 封建段 × 江南文化＝江淮军团
        legionName: "封建时代江淮军团",
        legionType: "region",
    },
    "jingpozu": {
        legionName: "帝国时代缅甸军团",
        legionType: "region",
    },
    "yiluokui": {
        legionName: "城堡时代阿兹特克军团",
        legionType: "region",
    },
    "saimien": {
        legionName: "封建时代阿比西尼亚军团",
        legionType: "region",
    },
    "hamade": {
        legionName: "城堡时代摩尔军团",
        legionType: "region",
    },
    "aguelabu": {
        legionName: "封建时代柏柏尔军团",
        legionType: "region",
    },
    "safuyi": {
        legionName: "城堡时代意大利雇兵军团",
        legionType: "region",
    },
    "qiuci": {
        legionName: "古典时代西域军团",
        legionType: "region",
    },
    "bohai": {
        legionName: "封建时代渤海军团",
        legionType: "region",
    },
    "genji": {
        legionName: "城堡时代幕府军团",
        legionType: "region",
    },
    "fujiwara": {
        legionName: "城堡时代幕府军团",
        legionType: "region",
    },
    "gaogouli": {
        legionName: "封建时代新罗军团",
        legionType: "region",
    },
    "baiji": {
        legionName: "封建时代新罗军团",
        legionType: "region",
    },
    "danluo": {
        legionName: "城堡时代高丽军团",
        legionType: "region",
    },
    "dongxia": {
        legionName: "城堡时代女真军团",
        legionType: "region",
    },
    "wure": {
        legionName: "封建时代渤海军团",
        legionType: "region",
    },
    "heishui": {
        legionName: "封建时代渤海军团",
        legionType: "region",
    },
    "jilimi": {
        legionName: "城堡时代女真军团",
        legionType: "region",
    },
    "chagatai": {
        legionName: "古典时代西域军团",
        legionType: "region",
    },
    "yiwu": {
        legionName: "城堡时代蒙兀儿军团",
        legionType: "region",
    },
    "kepantuo": {
        legionName: "封建时代安西军团",
        legionType: "region",
    },
    "shache": {
        legionName: "古典时代西域军团",
        legionType: "region",
    },
    "shule": {
        legionName: "封建时代安西军团",
        legionType: "region",
    },
    "yanqi": {
        legionName: "封建时代安西军团",
        legionType: "region",
    },
    "gaochang": {
        legionName: "封建时代安西军团",
        legionType: "region",
    },
    "yarkand": {
        legionName: "帝国时代叶尔羌军团",
        legionType: "region",
    },
    "yuchi": {
        legionName: "封建时代安西军团",
        legionType: "region",
    },
    "kala": {
        legionName: "封建时代安西军团",
        legionType: "region",
    },
    "tujishi": {
        legionName: "封建时代安西军团",
        legionType: "region",
    },
    "dayuan": {
        legionName: "古典时代西域军团",
        legionType: "region",
    },
    "kokand": {
        legionName: "帝国时代叶尔羌军团",
        legionType: "region",
    },
    "shi_clan": {
        legionName: "封建时代安西军团",
        legionType: "region",
    },
    "khoja": {
        legionName: "帝国时代叶尔羌军团",
        legionType: "region",
    },
    "zhaowu": {
        legionName: "封建时代图兰军团",
        legionType: "region",
    },
    "khon": {
        legionName: "城堡时代萨迦军团",
        legionType: "region",
    },
    "lang_clan": {
        legionName: "城堡时代萨迦军团",
        legionType: "region",
    },
    "gling": {
        legionName: "城堡时代萨迦军团",
        legionType: "region",
    },
    "chimei": {
        legionName: "古典时代华夏军团",
        legionType: "sub",
    },
    "baibo": {
        legionName: "古典时代华夏军团",
        legionType: "sub",
    },
    "shanshan": {
        legionName: "古典时代西域军团",
        legionType: "region",
    },
    "ava": {
        legionName: "城堡时代伊洛瓦底军团",
        legionType: "region",
    },
    "mon": {
        legionName: "封建时代伊洛瓦底军团",
        legionType: "region",
    },
    "ganden": {
        legionName: "帝国时代卫藏军团",
        legionType: "region",
    },
    // 🔴 [2026-11-10 主人令「删除这个势力」] "dong"（囊谦土司）已删，编制指针删除

    "weitou": {
        legionName: "古典时代西域军团",
        legionType: "region",
    },
    "yumi": {
        legionName: "古典时代西域军团",
        legionType: "region",
    },
    "qiemo": {
        legionName: "古典时代西域军团",
        legionType: "region",
    },
    "pishan": {
        legionName: "古典时代西域军团",
        legionType: "region",
    },
    "ruoqiang": {
        legionName: "古典时代西域军团",
        legionType: "region",
    },
    "weili": {
        legionName: "古典时代西域军团",
        legionType: "region",
    },
    "wensu": {
        legionName: "古典时代西域军团",
        legionType: "region",
    },
    "duerbote": {
        legionName: "帝国时代叶尔羌军团",
        legionType: "region",
    },
    "xiye": {
        legionName: "古典时代西域军团",
        legionType: "region",
    },
    "xingliao": {
        legionName: "封建时代新罗军团",
        legionType: "region",
    },
    "weiwuer": {
        legionName: "帝国时代叶尔羌军团",
        legionType: "region",
    },
    "tajikezu": {
        legionName: "帝国时代叶尔羌军团",
        legionType: "region",
    },
    "midi": {
        legionName: "古典时代法尔斯军团",
        legionType: "region",
    },
    "sulu": {
        legionName: "城堡时代爪哇军团",
        legionType: "region",
    },
    "yaqi": {
        legionName: "帝国时代海峡军团",
        legionType: "region",
    },
    "malindi": {
        legionName: "城堡时代埃塞俄比亚军团",
        legionType: "region",
    },
    "zhamolin": {
        legionName: "帝国时代科罗曼德尔军团",
        legionType: "region",
    },
    "sengjialuo": {
        legionName: "封建时代卡韦里军团",
        legionType: "region",
    },
    "tomara_gwalior": {
        legionName: "城堡时代德里军团",
        legionType: "region",
    },
    "minangkabau": {
        legionName: "城堡时代爪哇军团",
        legionType: "region",
    },
    "sijitai": {
        legionName: "古典时代西域军团",
        legionType: "region",
    },
    "aswaka": {
        legionName: "古典时代旁遮普军团",
        legionType: "region",
    },
    "malli": {
        legionName: "古典时代旁遮普军团",
        legionType: "region",
    },
    "dasaleiti": {
        legionName: "古典时代色雷斯军团",
        legionType: "region",
    },
    "dalriada": {
        legionName: "封建时代爱尔兰军团",
        legionType: "sub",
    },
    // 🔴 [2026-10-28 主人批立] 都柏林王国（新势力）：指针＝主将西格特里格的实际军团（封建×凯尔特格；仅作无该格时兜底）
    "dublin": {
        legionName: "封建时代爱尔兰军团",
        legionType: "sub",
    },
    "scotland": {
        legionName: "城堡时代盖尔军团",
        legionType: "sub",
    },
    "chanka": {
        legionName: "城堡时代印加军团",
        legionType: "sub",
    },
    "ouchi": {
        legionName: "城堡时代幕府军团",
        legionType: "sub",
    },
    "cueva": {
        legionName: "帝国时代格查武士军团",
        legionType: "sub",
    },
    "maynila": {
        legionName: "帝国时代海峡军团",
        legionType: "sub",
    },
    "gujarat": {
        legionName: "城堡时代古吉拉特军团",
        legionType: "sub",
    },
    "arakan": {
        legionName: "帝国时代缅甸军团",
        legionType: "sub",
    },
    "wandan": {
        legionName: "帝国时代海峡军团",
        legionType: "region",
    },
    "kosala": {
        legionName: "古典时代摩揭陀军团",
        legionType: "sub",
    },
    "kalinga": {
        legionName: "古典时代泰米尔军团",
        legionType: "sub",
    },
    "anga": {
        legionName: "古典时代摩揭陀军团",
        legionType: "sub",
    },
    "shunga": {
        legionName: "古典时代摩揭陀军团",
        legionType: "sub",
    },
    "antigonid": {
        legionName: "古典时代马其顿军团",
        legionType: "sub",
    },
    "hou_han": {
    // 🔴 [2026-10-25 主人令「军团＝势力时代×据点文化」] 首府建筑=河朔文化，封建档＝河朔军团
        legionName: "封建时代河朔军团",
        legionType: "sub",
    },
    "yuan_shao": {
        legionName: "古典时代华夏军团",
        legionType: "sub",
    },
    "hou_jin": {
        legionName: "封建时代河朔军团",
        legionType: "sub",
    },
    "hou_zhao": {
        legionName: "古典时代太行军团",
        legionType: "sub",
    },
    "da_yan": {
        legionName: "封建时代河朔军团",
        legionType: "sub",
    },
    "hou_liang": {
    // 🔴 [2026-10-25 主人令「全面修复」] 后梁都开封/商丘（中原文化），原指针误跟过时首府「乐安（河朔）」写河朔军团；按武将实驻中原 → 封建档＝中原军团
        legionName: "封建时代河朔军团",
        legionType: "sub",
    },
    "han_zhao": {
        legionName: "古典时代太行军团",
        legionType: "sub",
    },
    "dongjin": {
        legionName: "古典时代吴越军团",
        legionType: "sub",
    },
    "nan_liang": {
        legionName: "封建时代江淮军团",
        legionType: "sub",
    },
    "hou_qin": {
        legionName: "古典时代华夏军团",
        legionType: "sub",
    },
    "yiqu": {
        legionName: "古典时代华夏军团",
        legionType: "sub",
    },
    "hou_zhou": {
        legionName: "封建时代中原军团",
        legionType: "sub",
    },
    "lvbu": {
        legionName: "古典时代华夏军团",
        legionType: "sub",
    },
    "chengjia": {
        legionName: "古典时代巴蜀军团",
        legionType: "sub",
    },
    "qianshu": {
        legionName: "封建时代剑南军团",
        legionType: "sub",
    },
    "chuguo": {
        legionName: "先秦军团",
        legionType: "sub",
    },
    "liusong": {
        legionName: "古典时代吴越军团",
        legionType: "sub",
    },
    "nanqi": {
        legionName: "封建时代江淮军团",
        legionType: "sub",
    },
    "yangwu": {
        legionName: "封建时代江淮军团",
        legionType: "sub",
    },
    "nantang": {
        legionName: "封建时代江淮军团",
        legionType: "sub",
    },
    "machu": {
        legionName: "封建时代荆湘军团",
        legionType: "sub",
    },
    "nanhan": {
        legionName: "封建时代江淮军团",
        legionType: "sub",
    },
    "fangguozhen": {
        legionName: "城堡时代江南军团",
        legionType: "sub",
    },
    "liang_shuofang": {
        // 🔴 [2026-11-04 按历史修复] 势力改为「鸣凤」（萧铣，都江陵/HUGUANG），指针按主将军团（封建×荆湘）对齐
        legionName: "封建时代荆湘军团",
        legionType: "sub",
    },
    "liangshidu": {
        // 🔴 [2026-11-04 按历史修复] 永隆（梁师都，据朔方统万城/XIANBEI），指针按主将军团（封建×漠南）对齐
        legionName: "封建时代漠南军团",
        legionType: "sub",
    },
    "qianliang": {
        legionName: "古典时代凉州军团",
        legionType: "sub",
    },
    "liangzhou": {
        legionName: "古典时代凉州军团",
        legionType: "sub",
    },
    "dangchang_guo": {
        legionName: "封建时代吐蕃军团",
        legionType: "sub",
    },
    "sanada": {
        legionName: "帝国时代武家军团",
        legionType: "sub",
    },
    "tokugawa": {
        legionName: "帝国时代武家军团",
        legionType: "sub",
    },
    "amago": {
        legionName: "帝国时代武家军团",
        legionType: "sub",
    },
    "shimazu": {
        legionName: "帝国时代武家军团",
        legionType: "sub",
    },
    "mori": {
        legionName: "帝国时代武家军团",
        legionType: "sub",
    },
    "uesugi": {
        legionName: "帝国时代武家军团",
        legionType: "sub",
    },
    "takeda": {
        legionName: "帝国时代武家军团",
        legionType: "sub",
    },
    "toyotomi": {
        legionName: "帝国时代武家军团",
        legionType: "sub",
    },
    "utsunomiya": {
        legionName: "城堡时代幕府军团",
        legionType: "sub",
    },
    "nanchou": {
        legionName: "城堡时代幕府军团",
        legionType: "sub",
    },
    "nanbu_shi": {
        legionName: "帝国时代武家军团",
        legionType: "sub",
    },
    "shoni": {
        legionName: "城堡时代幕府军团",
        legionType: "sub",
    },
    "heishi": {
        legionName: "城堡时代幕府军团",
        legionType: "sub",
    },
    "imagawa": {
        legionName: "城堡时代幕府军团",
        legionType: "sub",
    },
    "oda": {
        legionName: "帝国时代武家军团",
        legionType: "sub",
    },
    "hojo": {
        legionName: "帝国时代武家军团",
        legionType: "sub",
    },
    "mahan": {
        legionName: "古典时代高句丽军团",
        legionType: "sub",
    },
    "daquyue": {
        legionName: "封建时代瞿越军团",
        legionType: "sub",
    },
    "yuenan": {
        legionName: "帝国时代安南军团",
        legionType: "sub",
    },
    "douxia": {
        legionName: "封建时代中原军团",
        legionType: "sub",
    },
    "mari_ancient": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "handong": {
        legionName: "封建时代中原军团",
        legionType: "sub",
    },
    "sesali": {
        legionName: "古典时代赫拉斯军团",
        legionType: "sub",
    },
    "jiaohuangguo": {
        legionName: "城堡时代罗马教廷军团",
        legionType: "sub",
    },
    "yalan": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    // 🔴 [2026-11-11 GG第五轮] 新建政权的军团兜底（按主将「势力时代 × 据点文化」实际军团名对齐）
    "jiaxite": {
        legionName: "古典时代近东军团",
        legionType: "sub",
    },
    "wu_han": {
        legionName: "古典时代吴越军团",
        legionType: "sub",
    },
    "qi_zhangbu": {
        legionName: "古典时代华夏军团",
        legionType: "sub",
    },
    "wangdaer": {
        legionName: "封建时代柏柏尔军团",
        legionType: "sub",
    },
    "kesaiya": {
        legionName: "古典时代法尔斯军团",
        legionType: "sub",
    },
    "muxikani": {
        legionName: "古典时代旁遮普军团",
        legionType: "sub",
    },
    "houmojietuo": {
        legionName: "封建时代多阿布军团",
        legionType: "sub",
    },
    "sumo": {
        legionName: "古典时代高陀军团",
        legionType: "sub",
    },
    "gushu": {
        legionName: "古典时代巴蜀军团",
        legionType: "sub",
    },
    "gaoda": {
        legionName: "封建时代文迦军团",
        legionType: "sub",
    },
    "kelite_amier": {
        legionName: "封建时代柏柏尔军团",
        legionType: "sub",
    },
    "kelimiya_han": {
        legionName: "帝国时代哥萨克军团",
        legionType: "sub",
    },
    "guzigan": {
        legionName: "封建时代德莱木军团",
        legionType: "sub",
    },
    "bahemani": {
        legionName: "城堡时代法尔斯军团",
        legionType: "sub",
    },
    "halapengcai": {
        legionName: "城堡时代伊洛瓦底军团",
        legionType: "sub",
    },
    "dongchahatai": {
        legionName: "帝国时代叶尔羌军团",
        legionType: "sub",
    },
    "buhala": {
        legionName: "帝国时代突厥斯坦军团",
        legionType: "sub",
    },
    "biluzhi": {
        legionName: "帝国时代法尔斯军团",
        legionType: "sub",
    },
    "bonape": {
        legionName: "城堡时代爪哇军团",
        legionType: "sub",
    },
    "xiaweiyi": {
        legionName: "帝国时代海峡军团",
        legionType: "sub",
    },
    "yidali_hre": {
        legionName: "城堡时代意大利雇兵军团",
        legionType: "sub",
    },
    "libiya": {
        legionName: "古典时代迦太基军团",
        legionType: "sub",
    },
    "buliedian": { legionName: "帝国时代大不列颠军团", legionType: "region" },
    "zhao_han": { legionName: "古典时代太行军团", legionType: "region" },
    "dai_chenxi": { legionName: "古典时代太行军团", legionType: "region" },
    "yan_luwan": { legionName: "古典时代太行军团", legionType: "region" },
    "huainan": { legionName: "古典时代吴越军团", legionType: "region" },
    "lvlin": { legionName: "古典时代荆楚军团", legionType: "region" },
    "tongma": { legionName: "古典时代太行军团", legionType: "region" },
    "wanglang_han": { legionName: "古典时代太行军团", legionType: "region" },
    "liuyong_liang": { legionName: "古典时代华夏军团", legionType: "region" },
    "yan_pengchong": { legionName: "古典时代太行军团", legionType: "region" },
    "shuoning": { legionName: "古典时代华夏军团", legionType: "region" },
    "zhangfeng_jun": { legionName: "古典时代太行军团", legionType: "region" },
    "dou_hexi": { legionName: "古典时代华夏军团", legionType: "region" },
    "canlang_qiang": { legionName: "古典时代发羌军团", legionType: "region" },
    "zhong_qiang": { legionName: "古典时代发羌军团", legionType: "region" },
    "qiedong_qiang": { legionName: "古典时代发羌军团", legionType: "region" },
    "xianlian_qiang": { legionName: "古典时代发羌军团", legionType: "region" },
    "baima_di": { legionName: "古典时代发羌军团", legionType: "region" },
    "zhongjia": { legionName: "古典时代华夏军团", legionType: "region" },
    "guanzhong_jun": { legionName: "古典时代太行军团", legionType: "region" },
    "hanning": { legionName: "古典时代巴蜀军团", legionType: "region" },
    "qiwanyian_jun": { legionName: "古典时代发羌军团", legionType: "region" },
    "zhaowang_lun": { legionName: "古典时代华夏军团", legionType: "region" },
    "chengdu_ying": { legionName: "古典时代华夏军团", legionType: "region" },
    "hejian_yong": { legionName: "古典时代华夏军团", legionType: "region" },
    "jinzhun_jun": { legionName: "古典时代华夏军团", legionType: "region" },
    "fanya_jun": { legionName: "古典时代华夏军团", legionType: "region" },
    "shilang_jun": { legionName: "古典时代漠南游牧军团", legionType: "region" },
    "murong_ren": { legionName: "古典时代漠南游牧军团", legionType: "region" },
    "duanqi": { legionName: "古典时代漠南游牧军团", legionType: "region" },
    "fuliu_jun": { legionName: "古典时代发羌军团", legionType: "region" },
    "hou_liang_lv": { legionName: "古典时代发羌军团", legionType: "region" },
    "zhaiwei": { legionName: "古典时代华夏军团", legionType: "region" },
    "sunen_jun": { legionName: "古典时代吴越军团", legionType: "region" },
    "qiaoshu": { legionName: "古典时代巴蜀军团", legionType: "region" },
    "beiyan": { legionName: "古典时代漠南游牧军团", legionType: "region" },
    "gaiwu_jun": { legionName: "古典时代漠南游牧军团", legionType: "region" },
    "xiangzhou_jun": { legionName: "封建时代漠南军团", legionType: "region" },
    "bingzhou_jun": { legionName: "封建时代中原军团", legionType: "region" },
    "yangxuangan_jun": { legionName: "封建时代中原军团", legionType: "region" },
    "wagang": { legionName: "封建时代中原军团", legionType: "region" },
    "xue_qin": { legionName: "封建时代中原军团", legionType: "region" },
    "yuwen_xu": { legionName: "封建时代中原军团", legionType: "region" },
    "wang_zheng": { legionName: "封建时代中原军团", legionType: "region" },
    "dingyang": { legionName: "封建时代中原军团", legionType: "region" },
    "fusong": { legionName: "封建时代江淮军团", legionType: "region" },
    "qidan_tang": { legionName: "封建时代漠南军团", legionType: "region" },
    "lihuaiguang_jun": { legionName: "封建时代中原军团", legionType: "region" },
    "ziqing": { legionName: "封建时代中原军团", legionType: "region" },
    "chengde": { legionName: "封建时代河朔军团", legionType: "region" },
    "henghai": { legionName: "封建时代河朔军团", legionType: "region" },
    "zhao_yi": { legionName: "封建时代河朔军团", legionType: "region" },
    "wujie_huihu": { legionName: "封建时代卡帕多细亚铁甲军团", legionType: "region" },
    "luomen_tubo": { legionName: "封建时代吐蕃军团", legionType: "region" },
    "lulong": { legionName: "封建时代河朔军团", legionType: "region" },
    "jieyan": { legionName: "封建时代河朔军团", legionType: "region" },
    "yichang": { legionName: "封建时代河朔军团", legionType: "region" },
    "pinglu_wang": { legionName: "封建时代中原军团", legionType: "region" },
    "qi_li": { legionName: "封建时代中原军团", legionType: "region" },
    "hou_tang": { legionName: "封建时代漠南军团", legionType: "region" },
    "yiwu_jun": { legionName: "封建时代河朔军团", legionType: "region" },
    "hou_shu": { legionName: "封建时代剑南军团", legionType: "region" },
    "lishouzhen_jun": { legionName: "封建时代中原军团", legionType: "region" },
    "wuping": { legionName: "封建时代荆湘军团", legionType: "region" },
    "xingguo_jun": { legionName: "封建时代剑南军团", legionType: "region" },
    "liugubu": { legionName: "封建时代吐蕃军团", legionType: "region" },
    "songjiang_jun": { legionName: "城堡时代中华军团", legionType: "region" },
    "liu_qi": { legionName: "城堡时代中华军团", legionType: "region" },
    "helin_hanting": { legionName: "城堡时代蒙古军团", legionType: "region" },
    "ogedei": { legionName: "城堡时代蒙古军团", legionType: "region" },
    "dongdao_zongwang": { legionName: "城堡时代蒙古军团", legionType: "region" },
    "shangdu_jun": { legionName: "城堡时代漠南蒙古军团", legionType: "region" },
    "hansong": { legionName: "城堡时代中华军团", legionType: "region" },
    "xuzhou_hongjin": { legionName: "城堡时代中华军团", legionType: "region" },
    "dayu_ho": { legionName: "城堡时代红河军团", legionType: "region" },
    "yongxiebu": { legionName: "帝国时代察哈尔军团", legionType: "region" },
    "asai": { legionName: "帝国时代武家军团", legionType: "region" },
    "akechi": { legionName: "帝国时代武家军团", legionType: "region" },
    "bobai_jun": { legionName: "帝国时代蒙古军团", legionType: "region" },
    "nikan_wailan": { legionName: "帝国时代八旗军团", legionType: "region" },
    "numidia": { legionName: "古典时代迦太基军团", legionType: "region" },
    "vaccaei": { legionName: "古典时代皮克特军团", legionType: "region" },
    "pompeians": { legionName: "古典时代罗马军团", legionType: "region" },
    "antonians": { legionName: "古典时代罗马军团", legionType: "region" },
    "liberators": { legionName: "古典时代罗马军团", legionType: "region" },
    "atropatene": { legionName: "古典时代法尔斯军团", legionType: "region" },
    "bastarnae": { legionName: "古典时代哥特军团", legionType: "region" },
    "aquitani": { legionName: "古典时代皮克特军团", legionType: "region" },
    "camunni": { legionName: "古典时代皮克特军团", legionType: "region" },
    "cantabri": { legionName: "古典时代皮克特军团", legionType: "region" },
    "sicambri": { legionName: "古典时代日耳曼尼亚军团", legionType: "region" },
    "raeti": { legionName: "古典时代皮克特军团", legionType: "region" },
    "pannonii": { legionName: "古典时代马其顿军团", legionType: "region" },
    "hatra": { legionName: "古典时代近东军团", legionType: "region" },
    "juthungi": { legionName: "古典时代日耳曼尼亚军团", legionType: "region" },
    "vandali_tribes": { legionName: "古典时代哥特军团", legionType: "region" },
    "salian_franks": { legionName: "古典时代高卢军团", legionType: "region" },
    "ricimer_jun": { legionName: "古典时代罗马军团", legionType: "region" },
    "alans": { legionName: "古典时代匈人军团", legionType: "region" },
    "soissons": { legionName: "古典时代罗马军团", legionType: "region" },
    "tirmidh_musa": { legionName: "封建时代德莱木军团", legionType: "region" },
    "bukhara_sogd": { legionName: "封建时代图兰军团", legionType: "region" },
    "shuman_guo": { legionName: "封建时代图兰军团", legionType: "region" },
    "fergana_aleda": { legionName: "封建时代图兰军团", legionType: "region" },
    "friuli": { legionName: "封建时代伦巴第军团", legionType: "region" },
    "veleti": { legionName: "封建时代基辅罗斯军团", legionType: "region" },
    "bohemia_duchy": { legionName: "封建时代波希米亚军团", legionType: "region" },
    "paulicians": { legionName: "封建时代巴格拉图尼军团", legionType: "region" },
    "malatya": { legionName: "封建时代哈里发军团", legionType: "region" },
    "east_anglia": { legionName: "封建时代盎格鲁撒克逊军团", legionType: "region" },
    "fatimids": { legionName: "封建时代哈里发军团", legionType: "region" },
    "zirids": { legionName: "城堡时代摩尔军团", legionType: "region" },
    "kakuyids": { legionName: "城堡时代法尔斯军团", legionType: "region" },
    "basasiri_jun": { legionName: "城堡时代鲁姆塞尔柱军团", legionType: "region" },
    "yinaer_jun": { legionName: "城堡时代鲁姆塞尔柱军团", legionType: "region" },
    "normandy": { legionName: "城堡时代法兰西骑士军团", legionType: "region" },
    "brionne": { legionName: "封建时代法兰克军团", legionType: "region" },
    "gwynedd": { legionName: "封建时代爱尔兰军团", legionType: "region" },
    "antioch_principality": { legionName: "城堡时代法兰西骑士军团", legionType: "region" },
    "nizari": { legionName: "城堡时代法尔斯军团", legionType: "region" },
    "jacquerie": { legionName: "城堡时代法兰西骑士军团", legionType: "region" },
    "liege": { legionName: "城堡时代尼德兰军团", legionType: "region" },
    "lezhe": { legionName: "城堡时代伊庇鲁斯军团", legionType: "region" },
    "bactria": { legionName: "古典时代马其顿军团", legionType: "region" },
    "dayueshi": { legionName: "古典时代粟特军团", legionType: "region" },
    "kangju": { legionName: "古典时代粟特军团", legionType: "region" },
    "aitolia": { legionName: "古典时代赫拉斯军团", legionType: "region" },
    "achaea": { legionName: "古典时代赫拉斯军团", legionType: "region" },
    "emesa": { legionName: "古典时代近东军团", legionType: "region" },
    "tbilisi_emirate": { legionName: "封建时代哈里发军团", legionType: "region" },
    "hafsids": { legionName: "城堡时代摩尔军团", legionType: "region" },
    "lorraine": { legionName: "城堡时代法兰西骑士军团", legionType: "region" },
    "nan_xiongnu": { legionName: "古典时代漠南游牧军团", legionType: "region" },
    "yudan_xiongnu": { legionName: "古典时代匈奴军团", legionType: "region" },
    "shifa_rouran": { legionName: "封建时代突厥军团", legionType: "region" },
    "maoyi": { legionName: "帝国时代海峡军团", legionType: "region" },
    "xifalanji": { legionName: "封建时代法兰克军团", legionType: "region" },
    "dongfalanji": { legionName: "封建时代法兰克军团", legionType: "region" },
    "jiangdong": { legionName: "古典时代吴越军团", legionType: "region" },
    "xijin": { legionName: "古典时代吴越军团", legionType: "region" },
    "franks_tribes": { legionName: "古典时代高卢军团", legionType: "region" },
    "burgundian_tribes": { legionName: "古典时代萨波迪亚军团", legionType: "region" },
    "nanzhong_yijun": { legionName: "古典时代巴蜀军团", legionType: "region" },
    "jiuzhen_yijun": { legionName: "古典时代交趾军团", legionType: "region" },
    "jiaozhi_yijun": { legionName: "古典时代交趾军团", legionType: "region" },
    "nanping": { legionName: "封建时代荆湘军团", legionType: "region" },
    "dachanghe": { legionName: "封建时代剑南军团", legionType: "region" },
    "taifa_sevilla": { legionName: "城堡时代摩尔军团", legionType: "region" },
    "taifa_zaragoza": { legionName: "城堡时代摩尔军团", legionType: "region" },
    "shensheng": { legionName: "城堡时代条顿骑士军团", legionType: "region" },
    "cai_guo": { legionName: "古典时代华夏军团", legionType: "region" },
    "ju_guo": { legionName: "古典时代华夏军团", legionType: "region" },
    "xu_guo": { legionName: "古典时代华夏军团", legionType: "region" },
    "wei_guo": { legionName: "古典时代华夏军团", legionType: "region" },
    "song_guo": { legionName: "古典时代华夏军团", legionType: "region" },
    "zheng_guo": { legionName: "古典时代华夏军团", legionType: "region" },
    "cao_guo": { legionName: "古典时代华夏军团", legionType: "region" },
    "qi_guo_chunqiu": { legionName: "古典时代华夏军团", legionType: "region" },
    "tan_guo": { legionName: "古典时代华夏军团", legionType: "region" },
    "dali_rong": { legionName: "古典时代华夏军团", legionType: "region" },
    "vitalien": { legionName: "城堡时代易北河军团", legionType: "region" },
    "gaekwad": { legionName: "帝国时代古吉拉特军团", legionType: "region" },
    "chen_nan": { legionName: "封建时代江淮军团", legionType: "region" },
    "zhou_wang": { legionName: "古典时代华夏军团", legionType: "region" },
    "luan_shi": { legionName: "古典时代华夏军团", legionType: "region" },
    "hua_shi": { legionName: "古典时代华夏军团", legionType: "region" },
    "yang_hu": { legionName: "古典时代华夏军团", legionType: "region" },
    "fei_yi": { legionName: "古典时代华夏军团", legionType: "region" },
    "fan_shi": { legionName: "古典时代太行军团", legionType: "region" },
    "zhonghang_shi": { legionName: "古典时代太行军团", legionType: "region" },
    "wei_shi": { legionName: "古典时代太行军团", legionType: "region" },
    "zhao_shi": { legionName: "古典时代华夏军团", legionType: "region" },
    "zhi_shi": { legionName: "古典时代华夏军团", legionType: "region" },
    "wuzhong": { legionName: "古典时代太行军团", legionType: "region" },
    "dongzhou_guo": { legionName: "古典时代华夏军团", legionType: "region" },
    "dai_zhaojia": { legionName: "古典时代太行军团", legionType: "region" },
    "dai_chenyu": { legionName: "古典时代太行军团", legionType: "region" },
    "xiwei": { legionName: "古典时代太行军团", legionType: "region" },
    "baiyue": { legionName: "古典时代荆楚军团", legionType: "region" },
    "chen_gui": { legionName: "古典时代华夏军团", legionType: "region" },
    "gija_joseon": { legionName: "古典时代高句丽军团", legionType: "region" },
    "han_xin": { legionName: "古典时代华夏军团", legionType: "region" },
    "zhao_liusui": { legionName: "古典时代太行军团", legionType: "region" },
    "zhenggong_jun": { legionName: "古典时代巴蜀军团", legionType: "region" },
    "suling_jun": { legionName: "古典时代华夏军团", legionType: "region" },
    "dengfeng_jun": { legionName: "古典时代华夏军团", legionType: "region" },
    "qinfeng_chu": { legionName: "古典时代荆楚军团", legionType: "region" },
    "pangmeng_jun": { legionName: "古典时代华夏军团", legionType: "region" },
    "dongxian_jun": { legionName: "古典时代华夏军团", legionType: "region" },
    "lufang_han": { legionName: "古典时代太行军团", legionType: "region" },
    "kunming_yi": { legionName: "古典时代巴蜀军团", legionType: "region" },
    "gumo": { legionName: "古典时代西域军团", legionType: "region" },
    "lizhong_man": { legionName: "古典时代巴蜀军团", legionType: "region" },
    "zhangying_jun": { legionName: "古典时代吴越军团", legionType: "region" },
    "chenjing_jun": { legionName: "古典时代华夏军团", legionType: "region" },
    "zhuda_jun": { legionName: "古典时代交趾军团", legionType: "region" },
    "buyang_jun": { legionName: "古典时代荆楚军团", legionType: "region" },
    "hulan_jun": { legionName: "古典时代荆楚军团", legionType: "region" },
    "xuchang_yijun": { legionName: "古典时代吴越军团", legionType: "region" },
    "yizhou_yi": { legionName: "古典时代巴蜀军团", legionType: "region" },
    "lianglong_jun": { legionName: "古典时代交趾军团", legionType: "region" },
    "liuyao_jun": { legionName: "古典时代吴越军团", legionType: "region" },
    "liubei_jun": { legionName: "古典时代荆楚军团", legionType: "region" },
    "yizhou_mu": { legionName: "古典时代巴蜀军团", legionType: "region" },
};

// [2026-10-26 主人令新增湖广] 势力编制指针按主将的势力时代 × 五省新据点文化对齐；未迁主将的势力不动。
const HUGUANG_FACTION_LEGIONS: Readonly<Record<string, string>> = {
    nanyue: '古典时代荆楚军团',
    longwu: '帝国时代湖广军团',
    minyue: '古典时代荆楚军团',
    sunwu_d: '古典时代荆楚军团',
    dacheng: '帝国时代湖广军团',
    nongzhigao: '封建时代荆湘军团',
    panyao: '城堡时代湘楚军团',
    min: '封建时代荆湘军团',
    wuling: '古典时代荆楚军团',
    sui: '封建时代荆湘军团',
    chen: '封建时代荆湘军团',
    xiou: '古典时代荆楚军团',
    cen_d: '帝国时代湖广军团',
    zhuang_d: '帝国时代湖广军团',
    machu: '封建时代荆湘军团',
    nanhan: '封建时代荆湘军团',
    tan_d: '城堡时代湘楚军团',
    nan_liang: '封建时代荆湘军团',
};
for (const [factionId, legionName] of Object.entries(HUGUANG_FACTION_LEGIONS)) {
    if (FACTION_COMPOSITIONS[factionId]) FACTION_COMPOSITIONS[factionId].legionName = legionName;
}

