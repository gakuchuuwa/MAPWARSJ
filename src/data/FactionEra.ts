/**
 * 势力时代表：势力 → 四时代之一。
 *
 * 🔴 口径（主人令，只此一份）：
 *   · 「一个势力一个军团」（2026-12-29）：一家势力只有一个时代、一种文化，全家同一支军团；这张表一家只能填一个值。
 *   · 「时代只对应势力。和武将无关」（2026-12-24）：武将本人哪年不影响时代，不为武将年代另建势力。
 *   · 存续很长、前后都有公认名字的，按改朝换代的史实年份拆成两家（于阗与毗沙、林邑与占婆、北宋与南宋）；
 *     从头到尾一个名字的不拆，取存续年数最长的那个时代，或最出名的那一段（行尾注明）。
 *   · 战国前立国的诸侯用先秦军团，见 FactionEraSubtags.ts。
 *
 * 四时代年段：古典＝起始–476｜封建＝476–1050｜城堡＝1050–1500｜帝国＝1500–1900。存续起止见 FactionLifeYears.ts。
 * 新增势力必须同批在本表登记；panshu（无主据点）不挂时代。
 * 自检：tools/check-one-faction-one-legion.mts
 */
import { GENERAL_ERA, type GeneralEra } from './GeneralEra';
import { FACTION_GENERALS } from './FactionGenerals';
import { BATTLEFIELD_CHARACTERS } from './BattlefieldCharacters';
import { GENERAL_FIRST_BATTLES } from './GeneralFirstBattles';
import { getGeneralDebutYear } from './GeneralLifeYears';
import { getFactionCultureAt } from './FactionCulture';
import { setGeneralFactionCultureProvider } from './GeneralCulture';

export const FACTION_ERA: Readonly<Record<string, GeneralEra>> = {
    // [2026-12-22] 补登漏掉的势力：存续期都在 476 年以前（FactionLifeYears）
    'baiyue': 'antiquity',
    'buyang_jun': 'antiquity',
    'cai_guo': 'antiquity',
    'cao_guo': 'antiquity',
    'chen_gui': 'antiquity',
    'chenjing_jun': 'antiquity',
    'dai_chenyu': 'antiquity',
    'dali_rong': 'antiquity',
    'dengfeng_jun': 'antiquity',
    'dongxian_jun': 'antiquity',   // 东海军
    'fan_shi': 'antiquity',
    'gumo': 'antiquity',
    'hulan_jun': 'antiquity',
    'ju_guo': 'antiquity',
    'lianglong_jun': 'antiquity',
    'lizhong_man': 'antiquity',
    'lufang_han': 'antiquity',
    'pangmeng_jun': 'antiquity',
    'qi_guo_chunqiu': 'antiquity',
    'qinfeng_chu': 'antiquity',
    'song_guo': 'antiquity',
    'suling_jun': 'antiquity',
    'tan_guo': 'antiquity',
    'wuzhong': 'antiquity',
    'xuchang_yijun': 'antiquity',
    'yizhou_yi': 'antiquity',
    'zhangying_jun': 'antiquity',
    'zhao_liusui': 'antiquity',
    'zheng_guo': 'antiquity',
    'zhenggong_jun': 'antiquity',
    'zhonghang_shi': 'antiquity',
    'zhuda_jun': 'antiquity',
    'barakzai_afghan': 'imperial',   // 巴拉克宰
    'zand_dynasty': 'imperial',   // 赞德
    'aizu_ashina': 'castle',   // 芦名家
    'aq_qoyunlu': 'castle',   // 白羊土库曼
    'bulidi': 'castle',   // 布里迪埃米尔国
    'tahirid': 'feudal',   // 塔希尔埃米尔国
    'heruli': 'feudal',   // 赫鲁利
    'huanchu': 'antiquity',   // 桓楚
    'gallic_empire': 'antiquity',   // 高卢帝国
    'jingzhou': 'antiquity',   // 荆州
    'libiya': 'antiquity',   // 利比亚
    'jiaxite': 'antiquity',   // 加喜特
    // ══════ 一、手裁：整段一个时代 / 长命政权按史分年段 ══════
    'jiaohuangguo': 'castle',   // 教皇国
    'yalan': 'antiquity',   // 亚兰
    // 🔴 [2026-10-25 补齐·主人令「每个势力都要有时代」] 这三家只有据点、没有武将，此前漏登记：
    'jienei': 'castle',   // 杰内
    'kaabu': 'castle',   // 卡布（1235—1867，前期为马里行省，与马里同档）
    'kano': 'castle',   // 卡诺王国（999—1807）
    'zazzau': 'imperial',   // 扎扎乌（1390—1808）
    'bornu': 'imperial',   // 博尔努（1387—1893）
    'ayier': 'imperial',   // 阿伊尔（1405—1900）
    'banbala': 'imperial',   // 班巴拉（1712—1861）
    'ghana_diguo': 'feudal',   // 加纳帝国
    'cueva': 'imperial',   // 库埃瓦
    'song': 'castle',   // 宋国
    'shunde': 'imperial',   // 宁王军
    'jianwen': 'castle',   // 建文
    'ming_d': 'imperial',   // 朱明
    'dangxiang': 'castle',   // 党项夏
    'goryeo': 'castle',   // 高丽
    'liao_d': 'feudal',   // 契丹辽
    'manzhou_d': 'imperial',   // 满清
    'xixiliwangguo': 'castle',   // 西西里
    'abasi': 'feudal',   // 阿拔斯哈里发国
    'womaya': 'feudal',   // 倭马亚
    'sashan': 'antiquity',   // 萨珊
    'baizanting': 'feudal',   // 拜占庭
    'luoma_diguo': 'antiquity',   // 罗马帝国
    'aqimeinide': 'antiquity',   // 阿契美尼德
    'sardis_satrapy': 'antiquity',   // 吕底亚总督军
    'seljuq': 'castle',   // 塞尔柱
    'luosi': 'castle',   // 罗斯
    'osman': 'imperial',   // 奥斯曼
    'bolan': 'castle',   // 波兰
    'mazhaer': 'castle',   // 匈牙利
    'yinggelan': 'castle',   // 英格兰
    'falanji': 'feudal',   // 法兰克
    'gaolu': 'castle',   // 法兰西
    'menggu_d': 'castle',   // 蒙古
    'wu_han': 'antiquity',   // 汉初吴国
    'qi_zhangbu': 'antiquity',   // 张步齐
    'wangdaer': 'antiquity',   // 汪达尔—阿兰王国
    'kesaiya': 'antiquity',   // 科塞亚部族
    'muxikani': 'antiquity',   // 穆西卡尼部族
    'houmojietuo': 'feudal',   // 摩揭陀·普那伐摩
    'sumo': 'antiquity',   // 苏摩国
    'gushu': 'antiquity',   // 蜀国·开明王朝
    'gaoda': 'feudal',   // 高达王国
    'kelite_amier': 'feudal',   // 克里特埃米尔国
    'kelimiya_han': 'imperial',   // 克里米亚汗国
    'guzigan': 'feudal',   // 古兹甘·法里贡王朝
    'bahemani': 'castle',   // 巴赫曼尼苏丹国
    'halapengcai': 'castle',   // 哈利奔猜王国：最长一段是封建，按最出名的一段取
    'dongchahatai': 'imperial',   // 东察合台汗国
    'buhala': 'imperial',   // 布哈拉埃米尔国
    'biluzhi': 'imperial',   // 俾路支·林德部落联盟
    'bonape': 'castle',   // 波纳佩·绍德勒王朝
    'xiaweiyi': 'imperial',   // 夏威夷王国
    'yidali_hre': 'castle',   // 意大利王国
    // ══════ 二、单时代势力（整段一个时代）══════
    'kilwa': 'castle',   // 基尔瓦苏丹国
    'mogadishu': 'castle',   // 摩加迪沙苏丹国
    'malindi': 'castle',   // 马林迪苏丹国
    'hulumusi': 'castle',   // 忽鲁谟斯
    'zuraid': 'castle',   // 祖拉伊德
    'aboerleiya': 'castle',   // 阿尔博雷亚
    'adal': 'castle',   // 阿达尔
    'adile': 'imperial',   // 阿迪勒
    'adiyabeina': 'antiquity',   // 阿迪亚贝纳
    'aguelabu': 'feudal',   // 阿格拉布
    'ahaomu': 'imperial',   // 阿豪姆
    'aiaoniya': 'antiquity',   // 爱奥尼亚
    'aiji': 'antiquity',   // 埃及
    'ailan': 'antiquity',   // 埃兰
    'ailao': 'antiquity',   // 哀牢
    'alagong': 'castle',   // 阿拉贡
    'amago': 'imperial',   // 尼子
    'amaniyake': 'castle',   // 阿马尼亚克
    'an': 'imperial',   // 乌兹别克
    'anga': 'antiquity',   // 鸯伽
    'ansxi': 'antiquity',   // 安息帝国
    'antiaokegongguo': 'castle',   // 赞吉王朝
    'antigonid': 'antiquity',   // 安提柯
    'aolisha': 'castle',   // 东恒伽
    'aolitai': 'antiquity',   // 奥里泰
    'aosiruowen': 'antiquity',   // 奥斯若恩
    'aquidan': 'feudal',   // 阿奎丹
    'arakan': 'imperial',   // 阿拉干
    'ashikaga': 'castle',   // 室町
    'yamato': 'feudal',   // 大和
    'asikanani': 'castle',   // 勃兰登堡藩侯国
    'ava': 'castle',   // 阿瓦王国
    'aztec': 'castle',   // 阿兹特克
    'ba': 'antiquity',   // 巴国
    'badakhshan': 'imperial',   // 巴达克山
    'baibo': 'antiquity',   // 黄巾
    'baidi': 'antiquity',   // 白狄
    'baiji': 'feudal',   // 百济：最长一段是古典，按最出名的一段取
    'bailang': 'antiquity',   // 白狼
    'bailian': 'imperial',   // 白莲
    'bandun': 'antiquity',   // 板楯
    'batawei': 'antiquity',   // 巴塔维
    'bayegu': 'feudal',   // 拔野古
    'bendou': 'castle',   // 特拉布宗
    'bendou_d': 'antiquity',   // 本都
    'bogendigongguo': 'castle',   // 勃艮第公国
    'bogendi_wangguo': 'antiquity',   // 勃艮第王国
    'bohai': 'feudal',   // 渤海
    'boootiya': 'antiquity',   // 底比斯
    'boren': 'castle',   // 都掌蛮
    'bosi_puluosi': 'antiquity',   // 博斯普鲁斯
    'bosiniya': 'castle',   // 波斯尼亚
    'boximiya': 'castle',   // 波西米亚
    'bulabante': 'castle',   // 布拉班特
    'bulu': 'antiquity',   // 波鲁斯
    'buni': 'antiquity',   // 迦太基
    'buriat': 'imperial',   // 布里亚特
    'buyi_d': 'imperial',   // 布依
    'cen_d': 'imperial',   // 岑氏
    'chagatai': 'antiquity',   // 车师
    'chamorro': 'imperial',   // 查莫罗：最长一段是城堡，按最出名的一段取
    'chanka': 'castle',   // 昌卡
    'chen': 'feudal',   // 南陈
    'chendiaoyan': 'castle',   // 陈吊
    'chenghan': 'antiquity',   // 成汉
    'chengjia': 'antiquity',   // 成家
    'chenla': 'feudal',   // 真腊
    'luxitaniya': 'antiquity',   // 卢西塔尼亚
    'tuoerkete': 'feudal',   // 托尔特克
    'yadian_gongguo': 'castle',   // 雅典公国
    'mayapan': 'castle',   // 玛雅潘联盟
    'songhai': 'imperial',   // 桑海帝国
    'shahi': 'feudal',   // 印度教沙希
    'xisa': 'antiquity',   // 西萨特拉普
    'saadi_sultanate': 'imperial',   // 萨阿德苏丹国
    'morea_despotate': 'castle',   // 摩里亚专制国
    'thessalonica_kingdom': 'castle',   // 塞萨洛尼基王国
    'khokhar': 'castle',   // 科卡尔部
    'suiones': 'antiquity',   // 斯维阿部
    'ante': 'antiquity',   // 安特
    'suweihui': 'feudal',   // 苏维汇
    'yibiluliya': 'antiquity',   // 伊比利亚王国
    'yicha': 'castle',   // 伊察
    'mengjiala': 'castle',   // 孟加拉苏丹国
    'yili': 'antiquity',   // 伊利里亚
    'daqiya': 'antiquity',   // 达契亚
    'qiajia': 'imperial',   // 恺加王朝
    'arevaci': 'antiquity',   // 阿雷瓦西
    'belli': 'antiquity',   // 贝利部族
    'epirus_despotate': 'castle',   // 伊庇鲁斯专制国
    'teotihuacan': 'antiquity',   // 特奥蒂瓦坎
    'salakanagara': 'antiquity',   // 萨拉卡那加拉
    'helvetii': 'antiquity',   // 赫尔维蒂人
    'hussites': 'castle',   // 胡斯派
    'cherusci': 'antiquity',   // 切鲁西部落
    'rashtrakuta': 'feudal',   // 拉什特拉库塔王朝
    'andean_rebellion': 'imperial',   // 1780 年安第斯大起义
    'abkhazia_kingdom': 'feudal',   // 阿布哈兹王国
    'mac_dynasty': 'imperial',   // 莫氏
    'restored_hanthawaddy': 'imperial',   // 复兴汉达瓦底
    'bashkir': 'imperial',   // 巴什基尔起义
    'drevlians': 'feudal',   // 德列夫利安人
    'marcomanni': 'antiquity',   // 马科曼尼
    'caledonia': 'antiquity',   // 喀里多尼亚部族
    'goths_migration': 'antiquity',   // 迁徙期哥特人
    'syracuse': 'antiquity',   // 叙拉古
    'hamdanid': 'feudal',   // 哈姆丹埃米尔国
    'wiman_joseon': 'antiquity',   // 卫满朝鲜
    'gusiluo': 'castle',   // 唃厮啰政权
    'old_saxons': 'feudal',   // 古撒克逊
    'alamanni': 'antiquity',   // 阿勒曼尼部落联盟
    'taifa_toledo': 'castle',   // 托莱多泰法王国
    'florence': 'castle',   // 佛罗伦萨共和国
    'tuitonga': 'castle',   // 汤加帝国
    'rapanui': 'feudal',   // 拉帕努伊：最长一段是城堡，按最出名的一段取
    'later_baekje': 'feudal',   // 后百济
    'arverni': 'antiquity',   // 阿维尔尼
    'aksum': 'feudal',   // 阿克苏姆
    'milan_duchy': 'imperial',   // 米兰公国
    'lombard_league': 'castle',   // 伦巴第联盟
    'cilicia_armenia': 'castle',   // 奇里乞亚亚美尼亚
    'armenia_arsacid': 'antiquity',   // 阿萨息斯王朝亚美尼亚
    'armenia_artaxiad': 'antiquity',   // 亚美尼亚王国
    'syunik_bek': 'imperial',   // 休尼克亚美尼亚起义
    'northumbria': 'feudal',   // 诺森布里亚王国
    'wessex': 'feudal',   // 威塞克斯王国
    'subroman_britain': 'feudal',   // 后罗马时代的布立吞诸王国
    'xinmeiliyan': 'antiquity',   // 辛梅里亚
    'aixini': 'antiquity',   // 爱西尼
    'taluma': 'feudal',   // 塔鲁玛迦拉
    'chimei': 'antiquity',   // 赤眉
    'zhangchu': 'antiquity',   // 张楚
    'desheng': 'castle',   // 荆襄义军
    // 🔴 [2026-11-05 按A执行] 'wuzhou_yijun'（婺州义军）已并入隋国，时代随本家
    'chosokabe': 'imperial',   // 土佐
    'chuguo': 'antiquity',   // 楚国
    'xichu': 'antiquity',   // 西楚
    'chuyue': 'feudal',   // 处月
    // 🔴 [2026-11-04] 'daca'（八宿寺）已并入甘丹颇章，时代随本家
    'dacheng': 'imperial',   // 大成
    'dada_ming': 'imperial',   // 鞑靼
    'dai': 'castle',   // 傣族：最长一段是帝国，按最出名的一段取
    'dajin': 'castle',   // 女真金
    'dalriada': 'feudal',   // 达尔里阿达
    // 🔴 [2026-11-04] 'dalung'（类乌齐宗）已并入甘丹颇章，时代随本家
    'damolaweiya': 'feudal',   // 大摩拉维亚
    'dangchang_guo': 'feudal',   // 宕昌
    'daniebo': 'castle',   // 斯摩公国
    'danluo': 'castle',   // 耽罗：最长一段是封建，按最出名的一段取
    'dasaleiti': 'antiquity',   // 达萨雷提
    'dashun': 'imperial',   // 大顺
    'date_d': 'imperial',   // 仙台
    'daxi_ming': 'imperial',   // 大西
    'dayuan': 'antiquity',   // 大宛
    'dayue': 'castle',   // 大越
    'dedan': 'antiquity',   // 德丹王国
    'dengmaoqi': 'castle',   // 铲平军
    'dianguo': 'antiquity',   // 滇国
    'didi': 'castle',   // 佛兰德
    'dixiang': 'antiquity',   // 新莽
    // 🔴 [2026-11-10 主人令「删除这个势力」] 'dong'（囊谦土司）已删，时代登记删除
    'donggete': 'feudal',   // 东哥特
    'xijin': 'antiquity',
    'nanzhong_yijun': 'antiquity',
    'jiuzhen_yijun': 'antiquity',
    'jiaozhi_yijun': 'antiquity',
    'dongjin': 'antiquity',   // 东晋
    'dongxia': 'castle',   // 东夏
    'dongxu': 'imperial',   // 东吁
    'dongzu': 'castle',   // 侗族
    'duerbote': 'imperial',   // 杜尔伯特
    'elunchunzu': 'imperial',   // 鄂伦春
    'eluoke': 'imperial',   // 鄂罗克
    'eluosi_diguo': 'imperial',   // 俄罗斯
    'erzhu': 'feudal',   // 尔朱
    'ewenki': 'imperial',   // 鄂温克
    'fangguozhen': 'castle',   // 方国珍
    'fangla': 'castle',   // 睦州义军
    'fanyanna': 'feudal',   // 梵衍那
    'feilisidin': 'antiquity',   // 非利士
    'fuguo': 'feudal',   // 附国
    'fujiwara': 'castle',   // 奥州
    'fulandesi': 'castle',   // 阿图瓦
    'fulijiya': 'antiquity',   // 弗里吉亚
    'funan': 'antiquity',   // 扶南
    'fushi': 'antiquity',   // 苻秦
    'fuyu': 'antiquity',   // 夫余
    'galangdiba': 'imperial',   // 波密
    'gaochang': 'feudal',   // 麴氏
    'gaoche': 'feudal',   // 高车国
    'gaogouli': 'antiquity',   // 高句丽
    'gaoqi_d': 'feudal',   // 北齐
    'gar_kham': 'imperial',   // 德司
    'gaya': 'antiquity',   // 伽倻
    'gelujiya': 'castle',   // 格鲁吉亚
    'geluolu': 'feudal',   // 葛逻禄
    'genji': 'castle',   // 源氏
    'gesake': 'imperial',   // 哥萨克
    'gling': 'castle',   // 玉树二十五族
    'golog': 'imperial',   // 果洛
    'gongsun_d': 'antiquity',   // 辽东
    'gouding': 'antiquity',   // 句町
    'gualani': 'imperial',   // 瓜拉尼
    'guanche': 'castle',   // 关切人：最长一段是古典，按最出名的一段取
    'guishuang': 'antiquity',   // 贵霜
    'guiyi': 'feudal',   // 归义军
    'gujarat': 'castle',   // 古吉拉特苏丹国
    'gulaishi': 'feudal',   // 古莱什部落
    'gurkha': 'imperial',   // 廓尔喀
    'habusibao': 'imperial',   // 哈布斯堡
    'haikou': 'castle',   // 海贼倭寇
    'haixi_nvzhen': 'imperial',   // 海西女真
    'hamade': 'castle',   // 哈马德王朝
    'han': 'antiquity',   // 韩国
    'han_d': 'antiquity',   // 西汉
    'donghan': 'antiquity',   // 东汉
    'handong': 'feudal',   // 汉东
    'douxia': 'feudal',   // 窦夏
    'mari_ancient': 'antiquity',   // 幼发拉底马里
    'han_zhao': 'antiquity',   // 汉赵
    'hantawadi': 'castle',   // 汉达瓦底
    'heishi': 'castle',   // 平氏
    'heishui': 'feudal',   // 靺鞨
    'helian': 'antiquity',   // 赫连
    'heti': 'antiquity',   // 赫梯
    'hojo': 'imperial',   // 北条
    'hongirad': 'castle',   // 弘吉剌
    'hor': 'imperial',   // 霍尔
    'hou_han': 'feudal',   // 后汉
    'hou_jin': 'feudal',   // 后晋
    'hou_liang': 'feudal',   // 后梁
    'hou_qin': 'antiquity',   // 后秦
    'hou_zhao': 'antiquity',   // 后赵
    'hou_zhou': 'feudal',   // 后周
    'huangwang': 'feudal',   // 黄王
    'huarazim': 'castle',   // 花剌子模
    'hui': 'antiquity',   // 濊族
    'huihu': 'feudal',   // 回鹘
    // 🔴 [2026-11-05 按史修复] 甘州回鹘史实起年为 894（唐昭宗乾宁元年据甘州立国），但 FACTION_ERA 的时代段**首段一律从 -9999 起**（全库口径，无年武将/无首战年者靠首段落段），故此处记 -9999；历史起讫年仍由 FactionLifeYears 记 894–1036
    // 🔴 [2026-11-01 按史] 甘州回鹘｜894 年（唐昭宗乾宁元年）据甘州立国—1036 年为西夏所灭，全段封建
    'huite': 'imperial',   // 辉特
    'huluo': 'castle',   // 古尔
    'iga_d': 'imperial',   // 伊贺
    'imagawa': 'castle',   // 今川家
    'jialatai': 'antiquity',   // 加拉太
    'jialedi': 'antiquity',   // 迦勒底
    'jiashi_d': 'antiquity',   // 迦尸国
    'jiatailuoniya': 'feudal',   // 加泰罗尼亚：最长一段是城堡，按最出名的一段取
    'jieri': 'feudal',   // 戒日帝国
    'jileinaijia': 'antiquity',   // 昔兰尼
    'jin': 'antiquity',   // 晋国
    'jinchuan_g': 'imperial',   // 金川
    'jingpozu': 'imperial',   // 景颇
    'jinzhang': 'castle',   // 金帐汗国
    'juqu_d': 'antiquity',   // 沮渠
    'kaerka': 'imperial',   // 喀尔喀
    'kaernute': 'antiquity',   // 卡尔努特
    'kaga_d': 'imperial',   // 一向宗
    'kakizaki': 'imperial',   // 松前
    'kala': 'feudal',   // 喀喇汗
    'kalinga': 'antiquity',   // 羯陵伽
    'kaliya': 'antiquity',   // 卡里亚
    'kanan': 'antiquity',   // 推罗
    'kanata': 'castle',   // 维查耶纳伽尔
    'kapaduoxiya': 'antiquity',   // 卡帕多细亚
    'kazakh': 'imperial',   // 哈萨克
    'keerkezi': 'feudal',   // 柯尔克孜
    'keernuwaye': 'feudal',   // 康沃尔
    'keerqin': 'imperial',   // 科尔沁
    'kepantuo': 'feudal',   // 渴盘陀：最长一段是古典，按最出名的一段取
    'kereyid': 'castle',   // 克烈
    'kesa': 'feudal',   // 可萨
    'ketagalan': 'imperial',   // 凯达格兰
    'khoja': 'imperial',   // 和卓
    'khon': 'castle',   // 萨迦
    'khoshut': 'imperial',   // 和硕特
    'kokand': 'imperial',   // 浩罕汗国
    'konbaung': 'imperial',   // 贡榜
    'kong_d': 'antiquity',   // 鲁国
    'kongsa': 'imperial',   // 孔萨
    'kosala': 'antiquity',   // 拘萨罗
    'kushi': 'antiquity',   // 库施
    'ladakh': 'imperial',   // 拉达克王国：最长一段是城堡，按最出名的一段取
    'lagoniya': 'antiquity',   // 斯巴达
    'lagusa': 'castle',   // 达尔马提亚
    'lancang': 'imperial',   // 澜沧
    'lang_clan': 'castle',   // 帕木竹巴
    'ldiya': 'antiquity',   // 吕底亚
    'liang_shuofang': 'feudal',   // 江陵梁
    'liangshidu': 'feudal',   // 朔方梁
    'linshihong': 'feudal',   // 干越
    'liusong': 'antiquity',   // 刘宋
    'liuzhen': 'feudal',   // 六镇
    'longwu': 'imperial',   // 南明
    'luchuan': 'castle',   // 麓川
    'luohu': 'castle',   // 罗斛：最长一段是封建，按最出名的一段取
    'luomu': 'castle',   // 罗姆
    'luoyue': 'antiquity',   // 骆越
    'lvbu': 'antiquity',   // 徐州
    'machu': 'feudal',   // 马楚
    'mahan': 'antiquity',   // 马韩
    'maidina': 'feudal',   // 正统哈里发国
    'maixiya': 'feudal',   // 麦西亚
    'malacca': 'castle',   // 满剌加
    'mallabhum': 'imperial',   // 末罗王国：最长一段是城堡，按最出名的一段取
    'malli': 'antiquity',   // 马利
    'mamuluke': 'castle',   // 马穆鲁克
    'manding': 'castle',   // 马里
    'mangsite': 'feudal',   // 芒斯特：最长一段是古典，按最出名的一段取
    'manzheboyi': 'castle',   // 满者伯夷
    'mapuche': 'imperial',   // 马普切
    'maqidun': 'antiquity',
    'sesali': 'antiquity',   // 色萨利
    'maya': 'feudal',   // 玛雅
    'maynila': 'imperial',   // 马尼拉土邦
    'medang': 'feudal',   // 马打蓝
    'meikelunbao': 'castle',   // 文德
    'meitai': 'imperial',   // 曼尼普尔
    'miaomin': 'imperial',   // 苗民
    'midi': 'antiquity',   // 米底
    'min': 'feudal',   // 闽国
    'minangkabau': 'castle',   // 米南加保：最长一段是帝国，按最出名的一段取
    'ming_zheng': 'imperial',   // 明郑
    'minyue': 'antiquity',   // 闽越
    'moerdaweiya': 'imperial',   // 摩尔达维亚
    'mojietuo': 'antiquity',   // 摩揭陀王国
    'mombasa': 'imperial',   // 蒙巴萨苏丹国
    'mon': 'feudal',   // 孟族
    'mori': 'imperial',   // 毛利
    'mowoer': 'imperial',   // 莫卧儿帝国
    'murong': 'antiquity',   // 慕容
    'muwaxide': 'castle',   // 穆瓦希德
    'nabatai': 'antiquity',   // 纳巴泰王国
    'naiman': 'castle',   // 乃蛮
    'nan_liang': 'feudal',   // 南梁
    'nanbu_shi': 'imperial',   // 南部家
    'nanchou': 'castle',   // 南朝
    'nanhan': 'feudal',   // 南汉
    'nanqi': 'feudal',   // 南齐
    'nantang': 'feudal',   // 南唐
    'nanyue': 'antiquity',   // 南越
    'nanzhao': 'feudal',   // 南诏
    'dachanghe': 'feudal',   // 大长和
    'taifa_sevilla': 'castle',   // 塞维利亚泰法
    'taifa_zaragoza': 'castle',   // 萨拉戈萨泰法
    // 神圣罗马：存续≥500年按年段切；登记单写「帝国」指晚期主称，不全盘单写帝国
    'shensheng': 'castle',
    'nanping': 'feudal',   // 南平
    'xifalanji': 'feudal',   // 西法兰克
    'dongfalanji': 'feudal',   // 东法兰克
    'nasier': 'castle',   // 格拉纳达
    'nidelan': 'imperial',   // 荷兰
    'nongzhigao': 'feudal',   // 大南国
    'nuowei': 'feudal',   // 挪威
    'oda': 'imperial',   // 织田
    'ongut': 'castle',   // 汪古
    'otomo_d': 'castle',   // 大友
    'ouchi': 'castle',   // 大内
    'ouka': 'castle',   // 奥卡
    'ouyue': 'antiquity',   // 瓯越
    'paermila': 'antiquity',   // 帕尔米拉
    'pagan': 'castle',   // 缅国
    'paiwan': 'imperial',   // 排湾
    'pajiama': 'antiquity',   // 帕加马
    'pandiya': 'castle',   // 潘地亚：最长一段是古典，按最出名的一段取
    'peilieya_gongguo': 'castle',   // 佩列公国
    'piketai': 'feudal',   // 皮克特
    'pishan': 'antiquity',   // 皮山
    'pomeilaniya': 'castle',   // 波美拉尼亚
    'pufaerci': 'castle',   // 普法尔茨
    'puluowangsi': 'castle',   // 普罗旺斯
    'pusikefu_gongheguo': 'castle',   // 伟利卡亚
    'pyu': 'antiquity',   // 骠族
    'qi': 'antiquity',   // 齐国
    'qianhui': 'imperial',   // 回军
    'qianliang': 'antiquity',   // 前凉
    'qianshu': 'feudal',   // 前蜀
    'qiemo': 'antiquity',   // 且末
    'qiepantuo': 'feudal',   // 护密
    'qiernigeweifu_gongguo': 'castle',   // 杰斯纳
    'qifu_d': 'antiquity',   // 乞伏
    'qimu': 'feudal',   // 奇穆：最长一段是城堡，按最出名的一段取
    'yong_zhanghan': 'antiquity',   // 雍国
    'qin': 'antiquity',   // 秦国
    'qiong': 'antiquity',   // 邛谷
    'qiuchi': 'antiquity',   // 仇池
    'qiuci': 'antiquity',   // 龟兹
    'qiufu': 'feudal',   // 剡县义军
    'qutb_shahi': 'imperial',   // 库特布朝
    'ranwei_d': 'antiquity',   // 冉魏
    'ruishi': 'castle',   // 瑞士：最长一段是帝国，按最出名的一段取
    'ruoqiang': 'antiquity',   // 婼羌
    'saerbadaer': 'castle',   // 萨尔巴达尔
    'safuyi': 'castle',   // 萨伏伊
    'saierweiya': 'castle',   // 塞尔维亚
    'saimien': 'feudal',   // 塞米恩
    'saipulusi': 'castle',   // 塞浦路斯
    'saman': 'feudal',   // 萨曼
    'samtskhe': 'castle',   // 萨姆茨赫
    'sanada': 'imperial',   // 真田
    'sanfoqi': 'feudal',   // 三佛齐
    'scotland': 'castle',   // 苏格兰
    'shache': 'antiquity',   // 莎车
    'shang': 'antiquity',   // 商国
    'shanshan': 'antiquity',   // 鄯善
    'shaodang': 'antiquity',   // 烧当
    'she': 'imperial',   // 奢安
    'she_ethnic': 'feudal',   // 畲族：最长一段是城堡，按最出名的一段取
    'shen': 'antiquity',   // 申国
    'shengdian_qishi': 'castle',   // 圣殿骑士团
    'shengmiao': 'imperial',   // 生苗
    'shi_clan': 'feudal',   // 石氏
    'shimazu': 'imperial',   // 岛津家
    'shiwaben': 'castle',   // 施瓦本
    'shiwei': 'feudal',   // 室韦
    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 'shiyuzu' 已删（删除）
    'shoni': 'castle',   // 少弐
    'shu': 'antiquity',   // 蜀国
    'shuizu': 'imperial',   // 水族
    'shunga': 'antiquity',   // 巽伽
    'shuntian': 'imperial',   // 天地会
    'siam': 'imperial',   // 暹罗
    'sijitai': 'antiquity',   // 斯基泰
    'so': 'imperial',   // 对马
    'goto': 'imperial',   // 五岛
    'omura': 'imperial',   // 大村
    'sou': 'antiquity',   // 越嶲夷
    'sui': 'feudal',   // 杨隋
    'suke': 'castle',   // 素可泰
    'sulu': 'castle',   // 苏禄苏丹国：最长一段是帝国，按最出名的一段取
    'sumeier': 'antiquity',   // 乌鲁克
    'sunite': 'imperial',   // 苏尼特
    'sunwu_d': 'antiquity',   // 孙吴
    'suolun': 'imperial',   // 达斡尔
    'suosuo': 'castle',   // 索索
    'supi': 'feudal',   // 苏毗
    'suwa_d': 'castle',   // 诹访
    'suzidaer': 'castle',   // 苏兹达尔
    'tailuona': 'castle',   // 泰罗纳
    'taimier': 'imperial',   // 马拉塔
    'taino_d': 'imperial',   // 泰诺
    'taiping': 'imperial',   // 太平天国
    'taiyuan': 'castle',   // 泰沅
    'tajikezu': 'imperial',   // 塔吉克：最长一段是城堡，按最出名的一段取
    'takeda': 'imperial',   // 武田
    'talanduo': 'antiquity',   // 塔兰托
    'tamoyue': 'imperial',   // 塔莫约
    'tan_d': 'castle',   // 土家
    'tang': 'feudal',   // 唐国
    'tatar': 'castle',   // 塔塔尔
    'teluoyi': 'antiquity',   // 特洛伊
    'ternate': 'imperial',   // 特尔纳特
    'teweier_gongguo': 'castle',   // 特维公国
    'teweierqie': 'imperial',   // 特维尔切
    'tianxiong': 'feudal',   // 魏博
    'huaixi': 'feudal',   // 淮西镇
    'gengshi': 'antiquity',   // 更始
    'shierShijun': 'feudal',   // 十二使君
    'xishan': 'imperial',   // 西山
    'malla': 'imperial',   // 加德满都
    // 🔴 [2026-11-04 主人令「按历史修复」] 'shangdu'（上都）与 'wistahm'（维斯塔姆）两个势力已删，并入大元／萨珊，时代随本家
    'mihran': 'feudal',   // 米赫兰
    // 🔴 [2026-11-05 按A执行] 'dongyang'（会稽义军）已并入隋国，时代随本家
    'xiwasi': 'castle',   // 埃雷特纳
    'mengguqieke': 'castle',   // 门古切克
    'sumuroyi': 'imperial',   // 米沙鄢人
    'tiaodun_qishi': 'castle',   // 条顿骑士团
    'tiemuer': 'castle',   // 图兰
    'tokugawa': 'imperial',   // 德川
    'tomara_gwalior': 'castle',   // 托摩罗
    'toyotomi': 'imperial',   // 丰臣
    'tsangpa': 'imperial',   // 藏巴汗
    'tuerhute': 'imperial',   // 土尔扈特
    'tufa_d': 'antiquity',   // 秃发
    'tujishi': 'feudal',   // 突骑施
    'tujue': 'feudal',   // 突厥
    'tumed': 'imperial',   // 土默特
    'tuoba': 'antiquity',   // 拓跋魏
    'tuolemi': 'antiquity',   // 托勒密
    'tuomengde': 'castle',   // 托蒙德
    'tuoming': 'imperial',   // 清真
    'tupi': 'imperial',   // 图皮
    'tutul_xiu': 'feudal',   // 休族：最长一段是城堡，按最出名的一段取
    'uesugi': 'imperial',   // 上杉
    'utsunomiya': 'castle',   // 宇都宫
    'vidin_tsardom': 'castle',   // 维丁国
    'wandan': 'imperial',   // 万丹
    'bolinixiya': 'imperial',   // 塔希提
    'yaqi': 'imperial',   // 亚齐苏丹国
    'zhamolin': 'castle',   // 卡利卡特
    'walajiyia': 'castle',   // 瓦拉几亚：最长一段是帝国，按最出名的一段取
    'wei': 'antiquity',   // 魏国
    'caowei': 'antiquity',   // 曹魏
    'weiershigongguo': 'castle',   // 威尔士公国
    'weijing_york': 'feudal',   // 约维克
    'weili': 'antiquity',   // 尉犁
    'weitou': 'antiquity',   // 尉头
    'weiwuer': 'imperial',   // 维吾尔
    'wensu': 'antiquity',   // 温宿
    'wu': 'antiquity',   // 吴国
    'wuer': 'antiquity',   // 乌尔第三王朝
    'wuhuan': 'antiquity',   // 乌桓
    'wuji': 'feudal',   // 勿吉
    'wula': 'imperial',   // 乌拉
    'wulaertu_guo': 'antiquity',   // 乌拉尔图
    'wuling': 'antiquity',   // 五溪
    'wumeng': 'castle',   // 越州蛮
    'wure': 'feudal',   // 兀惹
    'wusun': 'antiquity',   // 乌孙
    'wuyue': 'feudal',   // 吴越
    'wuzhou_d': 'feudal',   // 武周
    'wuzhumuqin': 'imperial',   // 乌珠穆沁
    'xiadun': 'imperial',   // 竹巴噶举
    'xianbei': 'antiquity',   // 鲜卑
    'xiangxiong': 'feudal',   // 象雄：最长一段是古典，按最出名的一段取
    'xianlingqiang': 'antiquity',   // 先零
    'xiaobolu': 'feudal',   // 勃律
    'xibanya': 'imperial',   // 西班牙
    'xibo_d': 'imperial',   // 锡伯
    'xibolai': 'antiquity',   // 以色列
    'xideweina': 'castle',   // 波洛公国
    'xiemian': 'feudal',   // 萨维尔
    'xierhe': 'feudal',   // 锡尔河
    'xihai_d': 'feudal',   // 吐谷浑
    'xike': 'imperial',   // 锡克帝国
    'xikesuosi': 'antiquity',   // 喜克索斯
    'xila': 'antiquity',   // 雅典
    'xingliao': 'feudal',   // 兴辽
    'xingwei': 'castle',   // 兴威：最长一段是帝国，按最出名的一段取
    'xinluo': 'feudal',   // 新罗：最长一段是古典，按最出名的一段取
    'xiongnu': 'antiquity',   // 匈奴
    'xiongren': 'antiquity',   // 匈人
    'awaer': 'feudal',   // 阿瓦尔汗国
    'xiou': 'antiquity',   // 西瓯
    'xiye': 'antiquity',   // 西夜
    'xueyantuo': 'feudal',   // 薛延陀
    'xushouhui': 'castle',   // 陈汉
    'yada': 'feudal',   // 嚈哒
    'yan': 'antiquity',   // 燕国
    'yanda': 'feudal',   // 阿尔洪匈人
    'yang_aner': 'castle',   // 红袄军
    'yang_bozhou': 'castle',   // 播州杨氏
    'yangguan': 'antiquity',   // 西凉
    'xiliangjun': 'antiquity',   // 西凉军
    'liangzhou': 'antiquity',   // 凉州
    'yangwu': 'feudal',   // 杨吴
    'yanqi': 'antiquity',   // 焉耆
    'yarkand': 'imperial',   // 叶尔羌
    'yashu': 'antiquity',   // 亚述
    'yehe': 'imperial',   // 叶赫
    'yelang': 'antiquity',   // 夜郎
    'yelusalengwg': 'castle',   // 耶路撒冷王国
    'yeren_nvzhen': 'imperial',   // 萨哈连
    'yezongliu': 'castle',   // 处州
    'yidelisi': 'feudal',   // 伊德里斯王朝
    'yilaka': 'imperial',   // 伊拉卡
    'yilisi': 'antiquity',   // 埃利斯
    'yilou': 'antiquity',   // 挹娄
    'yiluokui': 'castle',   // 易洛魁联盟
    'yipilusi': 'antiquity',   // 伊庇鲁斯
    'yiqu': 'antiquity',   // 义渠
    'yiwu': 'castle',   // 伊吾
    'yizhi': 'antiquity',   // 邪马台
    'yuan_d': 'castle',   // 蒙元
    'yuan_shao': 'antiquity',   // 袁绍
    'yuenan': 'imperial',   // 越南
    'yumi': 'antiquity',   // 扜弥
    'yun': 'antiquity',   // 允戎
    'yuwen': 'feudal',   // 宇文
    'zhadalan': 'castle',   // 扎答兰
    'zhagewei': 'castle',   // 扎格维
    'zhangshicheng': 'castle',   // 张周
    'zhaowu': 'feudal',   // 昭武
    'zhayan': 'castle',   // 扎亚尼德
    'zhelouqi': 'feudal',   // 乔汉
    'zhongxiang': 'castle',   // 鼎州
    'zhou': 'antiquity',   // 周国
    'zhuerqi': 'castle',   // 主儿乞
    'zubu': 'feudal',   // 阻卜
    // ══════ 三、多时代势力（未手裁：按现存名将成名年推定，不改变现有武将）══════
    'ayinu_ezo': 'imperial',   // 阿伊努
    'ayoubu': 'castle',   // 阿尤布
    'bafaliya': 'feudal',   // 巴伐利亚
    'baojiaer': 'castle',   // 伏尔加保加利亚
    'baojialiya': 'feudal',   // 保加利亚
    'baojian_qishi': 'castle',   // 宝剑骑士团
    'boluo': 'feudal',   // 波罗帝国
    'bulietani': 'castle',   // 布列塔尼
    'champa': 'castle',   // 占婆
    'cuanshi': 'antiquity',   // 爨族
    'da_yan': 'feudal',   // 大燕
    'dali': 'castle',   // 大理
    'da_qin': 'feudal',
    'danmai': 'castle',   // 丹麦
    'xinbuli': 'antiquity',   // 辛布里
    'deli': 'castle',   // 德里苏丹国
    'sur': 'imperial',
    'koln': 'castle',   // 科隆大主教区
    'dublin': 'feudal',
    'dulan_d': 'imperial',   // 杜兰尼
    'ethiopia': 'imperial',   // 埃塞俄比亚
    'ganden': 'imperial',   // 甘丹
    'gurjara': 'feudal',   // 瞿折罗
    'hansa': 'imperial',   // 汉萨
    'inca': 'castle',   // 印加
    'jialixiya': 'castle',   // 哈尔公国
    'jiazini': 'castle',   // 伽色尼
    'jilimi': 'imperial',   // 吉里迷
    'joseon': 'imperial',   // 朝鲜
    'kasidiliya': 'castle',   // 卡斯蒂利亚
    'kelimiya': 'castle',   // 热那亚共和国
    'kelite': 'castle',   // 威尼斯共和国
    'kongque': 'antiquity',   // 孔雀帝国
    'kuman_oleshky': 'castle',   // 库曼
    'kumoxi': 'feudal',   // 库莫奚
    'leangongguo': 'castle',   // 莱昂
    'liren': 'feudal',   // 俚族
    'litaowan': 'castle',   // 立陶宛
    'lunbadi': 'feudal',   // 伦巴第
    'gepids': 'feudal',   // 格皮德
    'kalbids': 'feudal',   // 卡尔比德
    'luodian': 'castle',   // 罗甸
    'maerta_qishi': 'castle',   // 圣约翰
    'muisca': 'castle',   // 穆伊斯卡
    'mulabite': 'castle',
    'awraba': 'feudal',   // 奥雷巴
    'malin': 'castle',
    'oirat_ming': 'imperial',   // 卫拉特
    'panyao': 'imperial',   // 盘瑶
    'putaoya': 'castle',   // 葡萄牙
    'rouran': 'antiquity',   // 柔然
    'ruidian_si': 'castle',   // 瑞典
    'ryukyu': 'castle',   // 琉球：最长一段是帝国，按最出名的一段取
    'safawei_d': 'imperial',   // 萨法维
    'yinduxila': 'antiquity',   // 印度希腊王国

    'asakaini': 'antiquity',   // 阿萨西尼亚

    'sailiugu': 'antiquity',   // 塞琉古
    'salai': 'castle',   // 诺盖汗国
    'seleisi': 'antiquity',   // 色雷斯
    'sengjialuo': 'antiquity',   // 僧伽罗
    'shule': 'antiquity',   // 疏勒
    'sogdian': 'antiquity',   // 粟特
    'suomunate': 'castle',   // 索兰基
    'talasike': 'castle',   // 塔拉斯科
    'tuotuonake': 'imperial',   // 托托纳克
    'tubo': 'feudal',   // 吐蕃
    'wende': 'castle',   // 萨克森
    'wulaertu': 'feudal',   // 亚美尼亚
    'xigete': 'feudal',   // 西哥特
    'xijue': 'feudal',   // 西突厥
    'xisi': 'feudal',   // 萨法尔王朝
    'yilihanguo_d': 'castle',   // 伊利汗国
    'you': 'antiquity',   // 幽州
    'yuchi': 'antiquity',   // 于阗
    'yue': 'antiquity',   // 越国
    'zhao': 'antiquity',   // 赵国
    'zhuluo': 'castle',   // 朱罗
    'pattani': 'imperial',   // 北大年
    'chalkidike': 'antiquity',   // 卡尔基季基同盟
    'naxos': 'antiquity',   // 纳克索斯
    'paeonia': 'antiquity',   // 佩奥尼亚
    'messenia': 'antiquity',   // 美塞尼亚
    'rhodes': 'antiquity',   // 罗得
    'zhongshan': 'antiquity',   // 中山
    'linhu': 'antiquity',   // 林胡
    'chalcis': 'antiquity',   // 卡尔基斯
    'plataea': 'antiquity',   // 普拉提亚
    'methone': 'antiquity',   // 梅托涅
    'arcadia': 'antiquity',   // 阿卡迪亚同盟
    'lycia': 'antiquity',   // 吕基亚
    'dolopes': 'antiquity',   // 多洛佩斯
    'thasos': 'antiquity',   // 萨索斯
    'corinth': 'antiquity',   // 科林斯
    'melos': 'antiquity',   // 米洛斯
    'argos': 'antiquity',   // 阿尔戈斯
    'epidaurus': 'antiquity',   // 埃皮道鲁斯
    'corcyra': 'antiquity',   // 科西拉
    'mytilene': 'antiquity',   // 米蒂利尼
    'jiangnan_yijun': 'feudal',   // 江南义军
    'jiangqi': 'antiquity',   // 姜齐
    'luoma_gongheguo': 'antiquity',   // 罗马共和国
    'hasmonean': 'antiquity',   // 哈斯蒙尼王国
    'arelat': 'feudal',   // 上勃艮第王国
    'hou_womaya': 'feudal',   // 后倭马亚
    'ganzhou_huihu': 'feudal',   // 甘州回鹘
    'gaochang_huihu': 'castle',   // 高昌回鹘
    'guge': 'castle',   // 古格
    'xiliao': 'castle',   // 西辽
    'beiliao': 'castle',   // 北辽
    'dongliao': 'castle',   // 东辽
    'baojialiya2': 'castle',   // 保加利亚第二帝国
    'houli': 'imperial',   // 后黎
    'zhunge': 'imperial',   // 准噶尔
    'thonburi': 'imperial',   // 吞武里王国
    'kotte': 'imperial',   // 科特王国
    'gu_aiji': 'antiquity',   // 埃及新王国
    'aiji_guwangguo': 'antiquity',   // 埃及古王国
    'buyid': 'feudal',   // 白益埃米尔国
    'scaliger': 'castle',   // 斯卡利杰里家族
    'mantinea': 'antiquity',   // 曼丁尼亚
    'phokis': 'antiquity',   // 福基斯
    'etruria': 'antiquity',
    'xu_guo': 'antiquity',   // 徐国
    'wei_guo': 'antiquity',   // 卫国
    'vitalien': 'castle',   // 粮食兄弟会
    'gaekwad': 'imperial',   // 盖克瓦德
    'zhi_shi': 'antiquity',   // 智氏
    'gija_joseon': 'antiquity',   // 箕氏朝鲜
    'han_xin': 'antiquity',   // 韩王信国
    'liuyao_jun': 'antiquity',   // 扬州军
    'yizhou_mu': 'antiquity',   // 益州
    'wuguobu': 'feudal',   // 五国部
    'balti': 'imperial',   // 巴尔蒂
    // 🔴 [2026-11-05 按A执行] 'qingyuan_yijun'（清远义军）已并入大元，时代随本家
    'zhenghe_yijun': 'castle',   // 头陀军
    'latin_empire': 'castle',   // 拉丁帝国
    'anjou': 'castle',   // 安茹
    'pisa': 'castle',   // 比萨共和国
    // ── 2026-11-10 主人令补齐时代文化军团对应政权 ──
    'lugii': 'antiquity',   // 卢吉联盟
    'dai_chenxi': 'antiquity',
    'yan_luwan': 'antiquity',
    'huainan': 'antiquity',
    'tongma': 'antiquity',
    'wanglang_han': 'antiquity',
    'liuyong_liang': 'antiquity',
    'yan_pengchong': 'antiquity',
    'shuoning': 'antiquity',
    'zhangfeng_jun': 'antiquity',
    'canlang_qiang': 'antiquity',
    'zhong_qiang': 'antiquity',
    'qiedong_qiang': 'antiquity',
    'baima_di': 'antiquity',
    'zhongjia': 'antiquity',
    'guanzhong_jun': 'antiquity',
    'hanning': 'antiquity',
    'qiwanyian_jun': 'antiquity',
    'zhaowang_lun': 'antiquity',
    'chengdu_ying': 'antiquity',
    'hejian_yong': 'antiquity',
    'jinzhun_jun': 'antiquity',
    'fanya_jun': 'antiquity',
    'shilang_jun': 'antiquity',
    'murong_ren': 'antiquity',
    'duanqi': 'antiquity',
    'fuliu_jun': 'antiquity',
    'hou_liang_lv': 'antiquity',
    'zhaiwei': 'antiquity',
    'sunen_jun': 'antiquity',
    'qiaoshu': 'antiquity',
    'beiyan': 'antiquity',
    'gaiwu_jun': 'antiquity',
    'xiangzhou_jun': 'feudal',
    'bingzhou_jun': 'feudal',
    'yangxuangan_jun': 'feudal',
    'wagang': 'feudal',
    'xue_qin': 'feudal',
    'yuwen_xu': 'feudal',
    'wang_zheng': 'feudal',
    'dingyang': 'feudal',
    'fusong': 'feudal',
    'lihuaiguang_jun': 'feudal',
    'ziqing': 'feudal',
    'chengde': 'feudal',
    'henghai': 'feudal',
    'zhao_yi': 'feudal',
    'luomen_tubo': 'feudal',
    'lulong': 'feudal',
    'jieyan': 'feudal',
    'yichang': 'feudal',
    'pinglu_wang': 'feudal',
    'qi_li': 'feudal',
    'hou_tang': 'feudal',
    'yiwu_jun': 'feudal',
    'hou_shu': 'feudal',
    'lishouzhen_jun': 'feudal',
    'wuping': 'feudal',
    'xingguo_jun': 'feudal',
    'liugubu': 'feudal',
    'songjiang_jun': 'castle',
    'liu_qi': 'castle',
    'helin_hanting': 'castle',
    'ogedei': 'castle',
    'dongdao_zongwang': 'castle',
    'shangdu_jun': 'castle',
    'hansong': 'castle',
    'xuzhou_hongjin': 'castle',
    'dayu_ho': 'castle',
    'yongxiebu': 'imperial',   // 永谢布部
    'asai': 'imperial',
    'akechi': 'imperial',
    'bobai_jun': 'imperial',
    'nikan_wailan': 'imperial',
    'numidia': 'antiquity',
    'vaccaei': 'antiquity',
    'pompeians': 'antiquity',
    'antonians': 'antiquity',
    'liberators': 'antiquity',
    'atropatene': 'antiquity',
    'bastarnae': 'antiquity',
    'aquitani': 'antiquity',
    'camunni': 'antiquity',
    'cantabri': 'antiquity',
    'sicambri': 'antiquity',
    'raeti': 'antiquity',
    'pannonii': 'antiquity',
    'hatra': 'antiquity',
    'juthungi': 'antiquity',
    'ricimer_jun': 'antiquity',
    'alans': 'antiquity',
    'soissons': 'antiquity',
    'tirmidh_musa': 'feudal',
    'bukhara_sogd': 'feudal',
    'shuman_guo': 'feudal',
    'fergana_aleda': 'feudal',
    'friuli': 'feudal',
    'veleti': 'feudal',
    'paulicians': 'feudal',
    'malatya': 'feudal',
    'east_anglia': 'feudal',
    'fatimids': 'feudal',
    'zirids': 'castle',
    'kakuyids': 'castle',
    'normandy': 'castle',
    'brionne': 'feudal',   // 布里奥讷伯国
    'gwynedd': 'feudal',
    'antioch_principality': 'castle',
    'nizari': 'castle',
    'jacquerie': 'castle',
    'liege': 'castle',
    'lezhe': 'castle',
    'bactria': 'antiquity',
    'dayueshi': 'antiquity',
    'kangju': 'antiquity',
    'aitolia': 'antiquity',
    'achaea': 'antiquity',
    'emesa': 'antiquity',
    'tbilisi_emirate': 'feudal',
    'hafsids': 'castle',
    'lorraine': 'castle',
    'nan_xiongnu': 'antiquity',
    'shifa_rouran': 'feudal',
    'maoyi': 'imperial',
    'pisha': 'feudal',
    'linyi': 'antiquity',
    'wuge': 'castle',
    'mosike_gongguo': 'castle',
    'pulushi': 'imperial',
    'nansong': 'castle',
    'putaoya_diguo': 'imperial',
    'bobang': 'imperial',
    'dabuliedian': 'imperial',
    'xishu_meizhou': 'imperial',
    'xishu_dongyin': 'imperial',
    'helan_dongyin': 'imperial',
    'helan_xiyin': 'imperial',
    'yingshu_yindu': 'imperial',
    'yingshu_meizhou': 'imperial',
    'fashu_meizhou': 'imperial',
    'faguo_dongyin': 'imperial',
    'ruidian_diguo': 'imperial',
    'sakexun': 'antiquity',
    'jifu_luosi': 'feudal',
    'danren': 'feudal',
    'danmai_nuowei': 'imperial',
    'kartli_kakheti': 'imperial',
    'bolan_gongguo': 'feudal',
    'bolan_litaowan': 'imperial',
    'mazhaer_buluo': 'feudal',
    'malta_qishi': 'imperial',
    'kasidiliya_boguo': 'feudal',
    'wagadu': 'antiquity',
    'yarlung': 'antiquity',
    'menggu_wushi': 'feudal',
    'saxony_electorate': 'imperial',
    'litaowan_buzu': 'feudal',
    'peiteng_yicha': 'imperial',
    'tikal': 'antiquity',
    'gente': 'imperial',
    'zhanmusi_dang': 'imperial',
    'boximiya_banglian': 'imperial',
    'dong_xiongyali': 'imperial',
    'luomaniya': 'imperial',
    'laqiweiwu': 'imperial',   // 拉齐维乌
    'sibolaituo': 'feudal',   // 斯波莱托公国
};



/** 武将的代表年份（史料解说、旗号用，不影响时代）：经典战年（最知名那一战）→ 登场年（生年+20，不晚于卒年） */
export function getGeneralEraYear(generalId: string | null | undefined): number | null {
    if (!generalId) return null;
    const fb = GENERAL_FIRST_BATTLES[generalId];
    if (fb && typeof fb.battleYear === 'number' && Number.isFinite(fb.battleYear)) return fb.battleYear;
    return getGeneralDebutYear(generalId);
}

/**
 * generalId → 势力（**以条目自写的 `factionId` 为准，没有才用所在名单块的键**）。
 * ⚠️ 不走 `getFactionIdOfGeneral`：那个索引只记名单块的键，忽略条目里的 `factionId` 覆盖
 *    （2026-10-25 实测：阿布·哈桑被答成「伊德里斯」、莱加斯皮被答成「阿拉贡」），判时代会判错势力。
 */
const GENERAL_FACTION: Readonly<Map<string, string>> = (() => {
    const m = new Map<string, string>();
    const pending: Array<[string, string]> = [];
    for (const [blockFid, entry] of Object.entries(FACTION_GENERALS)) {
        const list = Array.isArray(entry) ? entry : [entry];
        for (const g of list) {
            if (!g?.generalId) continue;
            const own = (g as { factionId?: string }).factionId;
            if (own) { if (!m.has(g.generalId)) m.set(g.generalId, own); }
            else pending.push([g.generalId, blockFid]);
        }
    }
    for (const [gid, fid] of pending) if (!m.has(gid)) m.set(gid, fid);
    for (const b of Object.values(BATTLEFIELD_CHARACTERS)) {
        if (b?.generalId && b.factionId && !m.has(b.generalId)) m.set(b.generalId, b.factionId);
    }
    return m;
})();

/** 武将本家（战时被俘、易帜都不变） */
export const homeFactionOf = (generalId: string | null | undefined): string | undefined => generalId ? GENERAL_FACTION.get(generalId) : undefined;

// 🔴 [2026-11-13 主人定] 武将文化＝势力文化
setGeneralFactionCultureProvider((gid) => {
    const fid = GENERAL_FACTION.get(gid);
    return fid ? getFactionCultureAt(fid) : undefined;
});

/** 武将的时代＝他本家势力的时代；势力没登记的才用 GeneralEra 原值 */
export function getGeneralEra(generalId: string | null | undefined, factionIdHint?: string | null): GeneralEra | undefined {
    if (!generalId) return undefined;
    const fid = GENERAL_FACTION.get(generalId) ?? factionIdHint;
    return (fid ? FACTION_ERA[fid] : undefined) ?? GENERAL_ERA[generalId];
}
