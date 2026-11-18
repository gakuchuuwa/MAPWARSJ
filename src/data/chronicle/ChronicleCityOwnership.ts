/**
 * 据点历年归属表（2026-11-13，AI 导演按史填写；范围：编年史第一段第 1 棒 → 第二段第 18 棒涉及地区）。
 * 编年史推演中，表内据点的归属以本表为准，不再按「在场武将」推算；
 * 编年史各场战斗按史载结果改写的归属（ChronicleDirector.setChronicleCityOwner）优先于同年及更早的表项。
 * 格式：[起始年, 势力]，按年升序。库内无对应势力者不填（如前 550 年的奇里乞亚王国）。
 */
export const CHRONICLE_CITY_OWNERSHIP: Readonly<Record<string, readonly (readonly [number, string])[]>> = {
    // 安善／帕萨尔加德：居鲁士本土；前 330 年亚历山大入波斯波利斯（阿里安 III.18）
    city_bosibolisi: [[-550, 'aqimeinide'], [-330, 'maqidun']],
    // 埃兰苏萨；前 539 年后归波斯（那波尼德编年史、居鲁士圆柱）；前 331 年降亚历山大（阿里安 III.16）
    city_susa: [[-550, 'ailan'], [-539, 'aqimeinide'], [-331, 'maqidun'], [-311, 'sailiugu'], [-140, 'ansxi']],
    // 埃克巴坦那：米底王都，其后由编年史战事改写；前 330 年亚历山大入城（阿里安 III.19）
    city_hamadan: [[-550, 'midi'], [-549, 'aqimeinide'], [-330, 'maqidun'], [-311, 'sailiugu'], [-148, 'ansxi']],
    // 撒狄：吕底亚王都，其后由编年史战事改写；前 334 年守将米特莱尼斯献城（阿里安 I.17）
    city_sifaerde: [[-550, 'ldiya'], [-546, 'aqimeinide'], [-334, 'maqidun'], [-281, 'sailiugu'], [-188, 'pajiama'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo']],
    // 俄庇斯—西帕尔一带、巴比伦：新巴比伦（迦勒底）；前 331 年降亚历山大（阿里安 III.16）；前 312 年塞琉古复入巴比伦，塞琉古纪元始（狄奥多罗斯 XIX.91）
    city_bageda: [[-550, 'jialedi'], [-539, 'aqimeinide'], [-331, 'maqidun'], [-311, 'sailiugu'], [-141, 'ansxi'], [116, 'luoma_diguo'], [117, 'ansxi'], [226, 'sashan'], [637, 'maidina'], [661, 'womaya'], [750, 'abasi'], [1058, 'basasiri_jun'], [1060, 'abasi'], [1258, 'yilihanguo_d']],
    city_babilun: [[-550, 'jialedi'], [-539, 'aqimeinide'], [-331, 'maqidun'], [-312, 'sailiugu'], [-141, 'ansxi']],
    // 加沙（卡迪提斯）：非利士城邦
    city_jiasa: [[-550, 'feilisidin']],
    // 孟菲斯：埃及第二十六王朝
    city_mengfeisi: [[-550, 'aiji'], [-30, 'luoma_diguo'], [395, 'baizanting'], [641, 'maidina'], [661, 'womaya'], [750, 'abasi'], [969, 'fatimids'], [1171, 'ayoubu'], [1250, 'mamuluke'], [1517, 'osman']],
    // 佩鲁西姆：冈比西斯入埃及（希罗多德 III.10–13）；前 404 年阿米尔塔尤斯自立；前 343 年阿尔塔薛西斯三世复取；前 332 年降亚历山大；前 323 年托勒密受埃及
    city_peiluximu: [[-525, 'aqimeinide'], [-404, 'aiji'], [-343, 'aqimeinide'], [-332, 'maqidun'], [-323, 'tuolemi']],
    // 福西亚（据点克拉佐美奈）：伊奥尼亚城邦
    city_kelazuomeinai: [[-550, 'aiaoniya']],
    // 米利都：与居鲁士立约臣服（希罗多德 I.141、I.169）；前 499 年首倡起义（V.35–38）；前 494 年陷落（VI.18–20）；前 479 年米卡列战后伊奥尼亚复叛波斯（IX.104）
    city_miletus: [[-550, 'aiaoniya'], [-546, 'aqimeinide'], [-499, 'aiaoniya'], [-494, 'aqimeinide'], [-479, 'aiaoniya']],
    // 以弗所：克罗伊索斯首攻之城（I.26）；吕底亚亡后归波斯；伊奥尼亚起义；前 494 年复归波斯；前 479 年脱离波斯；前 386 年大王和约归波斯（色诺芬《希腊史》V.1.31）；前 334 年亚历山大至（阿里安 I.17）
    city_yifusuo: [[-550, 'ldiya'], [-546, 'aqimeinide'], [-499, 'aiaoniya'], [-494, 'aqimeinide'], [-479, 'aiaoniya'], [-386, 'aqimeinide'], [-334, 'maqidun']],
    // 纳克索斯：前 490 年达提斯焚其城（VI.96）；萨拉米斯之役倒向希腊（VIII.46）
    city_chimarros: [[-550, 'naxos'], [-490, 'aqimeinide'], [-479, 'naxos']],
    // 特洛阿德：吕底亚疆域，吕底亚亡后归波斯；前 386 年大王和约复归波斯；前 334 年亚历山大渡海（阿里安 I.11–12）
    city_teluoyi: [[-550, 'ldiya'], [-546, 'aqimeinide'], [-386, 'aqimeinide'], [-334, 'maqidun'], [-281, 'sailiugu'], [-188, 'pajiama'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1345, 'osman']],
    // 斯特鲁马河口（后之安菲波利斯）：色雷斯埃多尼人地；前 512 年梅加巴佐斯征服色雷斯（V.1–15）；
    // 前 465 年德拉贝斯库斯之败，雅典殖民尽没（修昔底德 I.100、IV.102）；前 424 年布拉西达斯取城（IV.103–106）；前 357 年腓力二世取城（狄奥多罗斯 XVI.8）
    city_anfeibolisi: [[-550, 'seleisi'], [-512, 'aqimeinide'], [-465, 'seleisi'], [-424, 'lagoniya'], [-357, 'maqidun'], [-168, 'luoma_gongheguo'], [-42, 'antonians'], [-30, 'luoma_diguo'], [395, 'baizanting'], [1204, 'latin_empire'], [1224, 'epirus_despotate'], [1246, 'baizanting'], [1383, 'osman']],
    // 拜占庭：前 512 年后欧塔涅斯取之（希罗多德 V.26）；前 476 年雅典逐帕萨尼亚斯，入提洛同盟（修昔底德 I.95、I.131）；
    // 前 411 年叛投斯巴达（VIII.80）；前 405 年羊河口后吕山德收之（色诺芬《希腊史》II.2.1–2）
    city_junshitandingbao: [[-512, 'aqimeinide'], [-476, 'xila'], [-411, 'lagoniya'], [-405, 'lagoniya'], [-196, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1204, 'latin_empire'], [1261, 'baizanting'], [1453, 'osman']],
    // 雅典：前 480 年薛西斯焚卫城（希罗多德 VIII.53）；前 403 年民主复辟（色诺芬《希腊史》II.4）；前 322 年克兰农战后马其顿驻军穆尼基亚（狄奥多罗斯 XVIII.18）
    // 前 480 年波斯占雅典在温泉关（夏）之后、萨拉米斯（秋）之前（希罗多德 VIII.50–55），整年粒度表达不了，
    // 改由萨拉米斯一场的 city 按史切换（ChronicleDirectorScript evt_0082），本表不再写 [-480, 波斯]
    city_yadian: [[-550, 'xila'], [-403, 'xila'], [-322, 'maqidun'], [-146, 'luoma_gongheguo'], [-88, 'bendou_d'], [-86, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting']],
    // 底比斯：据点内卡尔基斯前 446 年为雅典所平，底比斯本城仍属维奥蒂亚（前 447 科罗尼亚后独立，修昔底德 I.113）；
    // 前 382 年福比达斯袭占卡德米亚（色诺芬《希腊史》V.2.25–31）
    city_thebes: [[-550, 'boootiya'], [-445, 'boootiya'], [-382, 'lagoniya'], [-146, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1205, 'kelite'], [1470, 'osman']],
    // 叙拉古
    city_syracuse: [[-550, 'syracuse']],
    // 曼丁尼亚：前 385 年斯巴达析城为村；前 370 年复建，入阿卡迪亚同盟（色诺芬《希腊史》VI.5.3–6）
    city_mantinea: [[-700, 'mantinea'], [-370, 'arcadia']],
    // 科林斯：据点内埃皮道鲁斯前 419 年遭围（修昔底德 V.53–56），科林斯本城属科林斯
    city_corinth: [[-750, 'corinth'], [-418, 'corinth'], [-146, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1210, 'achaea'], [1395, 'baizanting'], [1458, 'osman']],
    // 奥林索斯：前 479 年波斯将其城予卡尔基季基人（希罗多德 VIII.127）；据点内斯基奥内（前 421）、托罗尼与波提狄亚（前 363）入雅典，
    // 奥林索斯本城仍属卡尔基季基同盟（修昔底德 V.18；狄奥多罗斯 XV.81）
    city_aolinsuosi: [[-479, 'chalkidike'], [-420, 'chalkidike'], [-362, 'chalkidike'], [-348, 'maqidun'], [-168, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1204, 'latin_empire'], [1224, 'epirus_despotate'], [1246, 'baizanting'], [1383, 'osman']],

    // ── 中国 ──
    // 洛阳：周王城；前 256 年秦灭西周（《史记·周本纪》）
    // 据点内韩新城前 294 年为白起所拔，洛阳王城仍属周至前 256 年
    city_luoyang: [[-550, 'zhou'], [-293, 'zhou'], [-256, 'qin'], [-249, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [25, 'han_d'], [189, 'xiliangjun'], [196, 'caowei'], [265, 'dongjin'], [311, 'han_zhao'], [325, 'hou_zhao'], [351, 'dongjin'], [365, 'murong'], [370, 'fushi'], [384, 'dongjin'], [394, 'hou_qin'], [416, 'dongjin'], [420, 'liusong'], [422, 'tuoba'], [430, 'tuoba'], [534, 'yuwen'], [538, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [619, 'wang_zheng'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [755, 'da_yan'], [762, 'tang'], [907, 'hou_liang'], [923, 'shatuo'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1233, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1641, 'dashun'], [1644, 'manzhou_d']],   // GG第1批补
    // 咸阳（据点长安）：秦孝公迁都（《史记·秦本纪》）；前 206 年刘邦入关、还定三秦（《史记·高祖本纪》）
    city_changan: [[-550, 'qin'], [-350, 'qin'], [-206, 'han_d'], [-205, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [25, 'chimei'], [27, 'han_d'], [190, 'xiliangjun'], [198, 'han_d'], [211, 'caowei'], [265, 'dongjin'], [316, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [385, 'murong'], [386, 'hou_qin'], [417, 'dongjin'], [418, 'helian'], [426, 'tuoba'], [428, 'helian'], [430, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'tang'], [756, 'da_yan'], [757, 'tang'], [783, 'da_qin'], [784, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1128, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1231, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    // 新郑：韩灭郑徙都（《史记·韩世家》）；前 230 年秦灭韩
    city_xinzheng: [[-375, 'han'], [-230, 'qin'], [-208, 'han'], [-205, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [25, 'han_d'], [196, 'caowei']],
    // 大梁：魏惠王徙都（《史记·魏世家》）；前 225 年王贲引河灌城
    city_bianliang: [[-361, 'wei'], [-225, 'qin'], [-206, 'han_d'], [9, 'dixiang'], [23, 'han_d'], [190, 'caowei'], [265, 'dongjin'], [319, 'hou_zhao'], [320, 'dongjin'], [322, 'hou_zhao'], [351, 'dongjin'], [365, 'murong'], [370, 'fushi'], [384, 'dongjin'], [394, 'murong'], [416, 'dongjin'], [423, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [621, 'tang'], [883, 'hou_liang'], [923, 'shatuo'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1130, 'dajin'], [1233, 'menggu_d']],
    // 邯郸：赵敬侯徙都（《史记·赵世家》）
    city_handan: [[-550, 'jin'], [-403, 'zhao'], [-386, 'zhao'], [-228, 'qin'], [-209, 'zhao'], [-204, 'han_d'], [9, 'dixiang'], [23, 'wanglang_han'], [24, 'han_d'], [191, 'yuan_shao'], [204, 'caowei'], [220, 'caowei'], [265, 'dongjin'], [312, 'hou_zhao'], [352, 'murong'], [370, 'fushi'], [385, 'murong'], [398, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [617, 'douxia'], [621, 'handong'], [623, 'tang']],
    // 郢
    city_ying: [[-550, 'chuguo'], [-278, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [190, 'jingzhou'], [208, 'caowei'], [209, 'sunwu_d'], [210, 'shu'], [219, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [554, 'hou_liang'], [587, 'sui'], [618, 'liang_shuofang'], [621, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [928, 'yangwu'], [963, 'song'], [1275, 'yuan_d'], [1352, 'xushouhui'], [1364, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    // 临淄：前 284 年乐毅入临淄（《史记·乐毅列传》）；前 279 年田单复齐（《史记·田单列传》）
    city_linzi: [[-550, 'qi'], [-386, 'qi'], [-284, 'yan'], [-279, 'qi'], [-221, 'qin'], [-209, 'qi'], [-203, 'han_d'], [9, 'dixiang'], [23, 'qi_zhangbu'], [29, 'han_d'], [193, 'yuan_shao'], [205, 'caowei'], [265, 'dongjin'], [323, 'hou_zhao'], [350, 'duanqi'], [356, 'murong'], [370, 'fushi'], [384, 'dongjin'], [399, 'murong'], [410, 'dongjin'], [420, 'liusong'], [469, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [621, 'tang'], [889, 'pinglu_wang'], [903, 'hou_liang']],
    // 寿春：楚考烈王徙都（《史记·楚世家》）
    city_shouxian: [[-241, 'chuguo'], [-223, 'qin'], [-206, 'huainan'], [-203, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [193, 'zhongjia'], [200, 'caowei'], [265, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [500, 'tuoba'], [526, 'nan_liang'], [549, 'gaoqi_d'], [573, 'chen'], [579, 'yuwen'], [581, 'sui'], [624, 'tang'], [892, 'yangwu'], [937, 'nantang'], [957, 'hou_zhou']],
    // 蓟
    city_beijing: [[-550, 'yan'], [-226, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [319, 'hou_zhao'], [350, 'murong'], [370, 'fushi'], [385, 'murong'], [399, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [621, 'tang'], [755, 'da_yan'], [763, 'you'], [911, 'jieyan'], [913, 'shatuo'], [936, 'liao_d'], [1122, 'dajin'], [1215, 'menggu_d'], [1271, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],
    // 襄平：燕将秦开却东胡，置辽东郡（《史记·匈奴列传》）
    city_liaoyang: [[-300, 'yan'], [-222, 'qin'], [-209, 'yan'], [-202, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [190, 'gongsun_d'], [238, 'caowei'], [265, 'dongjin'], [319, 'murong'], [370, 'fushi'], [385, 'murong'], [404, 'gaogouli']],
    // 晋阳：赵氏宗邑（《史记·赵世家》晋阳之围）
    city_taiyuan: [[-453, 'zhao'], [-247, 'qin'], [-205, 'han_d'], [206, 'caowei'], [265, 'dongjin'], [316, 'han_zhao'], [319, 'hou_zhao'], [352, 'murong'], [370, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [576, 'yuwen'], [581, 'sui'], [617, 'tang'], [883, 'shatuo'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [979, 'song'], [1126, 'dajin'], [1218, 'menggu_d'], [1260, 'yuan_d'], [1271, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    // 陈：楚顷襄王徙都（《史记·楚世家》）；前 223 年秦灭楚；前 208 年章邯破陈（《史记·陈涉世家》）
    city_huaiyang: [[-278, 'chuguo'], [-223, 'qin'], [-208, 'qin']],
    // 番禺：前 204 年赵佗自立南越（《史记·南越列传》）
    city_panyu: [[-550, 'xiou'], [-214, 'qin'], [-204, 'nanyue'], [-111, 'han_d'], [221, 'sunwu_d'], [226, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [622, 'tang'], [917, 'nanhan'], [971, 'song'], [1278, 'yuan_d'], [1368, 'ming_d'], [1646, 'longwu'], [1650, 'manzhou_d']],   // GG第1批补
    city_aidesa: [[-550, 'jialedi'], [-539, 'aqimeinide'], [-331, 'maqidun'], [-304, 'sailiugu'], [-132, 'aosiruowen'], [116, 'luoma_diguo'], [117, 'aosiruowen'], [214, 'luoma_diguo'], [395, 'baizanting']],
    city_ailiwen: [[-550, 'aqimeinide'], [-66, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [54, 'armenia_arsacid'], [58, 'luoma_diguo'], [63, 'armenia_arsacid'], [114, 'luoma_diguo'], [117, 'armenia_arsacid']],
    city_alepo: [[637, 'maidina'], [661, 'womaya'], [750, 'abasi'], [944, 'hamdanid'], [1086, 'seljuq'], [1128, 'antiaokegongguo'], [1183, 'ayoubu'], [1260, 'mamuluke'], [1516, 'osman']],
    city_amaxiya: [[-550, 'ldiya'], [-546, 'aqimeinide'], [-333, 'maqidun'], [-281, 'bendou_d'], [-63, 'luoma_gongheguo'], [-48, 'bosi_puluosi'], [-47, 'luoma_gongheguo'], [-27, 'luoma_diguo']],
    city_anbulajiya: [[-550, 'corinth'], [-338, 'maqidun'], [-295, 'yipilusi'], [-230, 'aitolia'], [-189, 'luoma_gongheguo'], [-27, 'luoma_diguo']],
    city_anding: [[-114, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [316, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [386, 'hou_qin'], [417, 'helian'], [428, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'xue_qin'], [618, 'tang'], [763, 'tubo'], [764, 'tang'], [887, 'qi_li'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1130, 'dajin'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_ani: [[387, 'sashan'], [885, 'wulaertu'], [1045, 'baizanting'], [1064, 'seljuq']],
    city_anshicheng: [[-108, 'han_d'], [238, 'caowei'], [319, 'murong'], [404, 'gaogouli'], [668, 'tang']],
    city_antiejiya: [[-550, 'jialedi'], [-539, 'aqimeinide'], [-333, 'maqidun'], [-300, 'sailiugu'], [-64, 'luoma_gongheguo'], [-40, 'ansxi'], [-39, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [637, 'maidina'], [661, 'womaya'], [750, 'abasi'], [969, 'baizanting'], [1084, 'luomu'], [1098, 'antioch_principality'], [1268, 'mamuluke']],
    city_antiwali: [[-168, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1185, 'saierweiya'], [1396, 'kelite'], [1479, 'osman']],
    city_anyang: [[-550, 'jin'], [-403, 'wei'], [-236, 'qin'], [-209, 'zhao'], [-204, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [191, 'yuan_shao'], [204, 'caowei'], [265, 'dongjin'], [313, 'han_zhao'], [319, 'hou_zhao'], [350, 'ranwei_d'], [352, 'murong'], [370, 'fushi'], [385, 'murong'], [398, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'douxia'], [621, 'tang'], [755, 'da_yan'], [762, 'tang'], [775, 'tianxiong']],
    city_aoshen: [[-170, 'dayuan']],
    city_chios: [[-546, 'aqimeinide'], [-479, 'xila'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting']],
    // 莱姆诺斯：拉米亚战争后归马其顿势力；前 166 年罗马还给雅典（波利比乌斯 XXX.20）；1456 年奥斯曼取之；1464 年威尼斯；1479 年和约归奥斯曼
    city_lemnos: [[-512, 'aqimeinide'], [-479, 'xila'], [-322, 'maqidun'], [-166, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1456, 'osman'], [1464, 'kelite'], [1479, 'osman']],
    city_kefalonia: [[-189, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting']],
    city_apollonia_illyria: [[-229, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1417, 'osman']],
    city_colossae: [[-546, 'aqimeinide'], [-334, 'maqidun'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting']],
    city_skiathos: [[-479, 'xila'], [-338, 'maqidun'], [-146, 'luoma_gongheguo'], [395, 'baizanting']],
    city_patras: [[-146, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting']],
    city_zakynthos: [[-191, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting']],
    city_kabyle: [[-341, 'maqidun'], [-280, 'seleisi'], [46, 'luoma_diguo'], [395, 'baizanting'], [681, 'baojialiya'], [971, 'baizanting'], [1195, 'baojialiya2'], [1373, 'osman']],
    city_al_arish: [[-305, 'aiji'], [-30, 'luoma_diguo'], [640, 'maidina'], [1250, 'mamuluke']],
    city_magnesia_sipylum: [[-546, 'aqimeinide'], [-334, 'maqidun'], [-190, 'luoma_gongheguo'], [395, 'baizanting']],
    city_kaunos: [[-546, 'aqimeinide'], [-334, 'maqidun'], [-129, 'luoma_gongheguo'], [395, 'baizanting']],
    // 佩林索斯：喀罗尼亚后归马其顿势力；前 196 年罗马令腓力五世撤出佩林索斯（波利比乌斯 XVIII.44）；1204 年拉丁帝国；1235 年尼西亚收复；1361 年前后归奥斯曼
    city_perinthus: [[-513, 'aqimeinide'], [-478, 'xila'], [-338, 'maqidun'], [-196, 'luoma_gongheguo'], [-46, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1204, 'latin_empire'], [1235, 'baizanting'], [1361, 'osman']],
    city_phaselis: [[-546, 'aqimeinide'], [-469, 'xila'], [-334, 'maqidun'], [-77, 'luoma_gongheguo'], [395, 'baizanting']],
    city_ikaria: [[-546, 'aqimeinide'], [-478, 'xila'], [-133, 'luoma_gongheguo'], [395, 'baizanting']],
    city_kythnos: [[-478, 'xila'], [-146, 'luoma_gongheguo'], [395, 'baizanting']],
    // 皮洛斯：前 425 年雅典据之（修昔底德 IV.3–41）；前 409 年斯巴达收复（狄奥多罗斯 XIII.64）；前 369 年伊巴密浓达复建美塞尼亚（狄奥多罗斯 XV.66）；
    // 1423 年威尼斯据纳瓦里诺；1500 年奥斯曼取之；1686 年莫罗西尼复取；1715 年奥斯曼收回；1828 年法军入摩里亚后归希腊
    city_pylos: [[-425, 'xila'], [-409, 'lagoniya'], [-369, 'messenia'], [-146, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1423, 'kelite'], [1500, 'osman'], [1686, 'kelite'], [1715, 'osman'], [1828, 'xilawangguo']],
    city_dion: [[-420, 'maqidun'], [-168, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1204, 'latin_empire'], [1224, 'epirus_despotate'], [1246, 'baizanting'], [1387, 'osman']],
    city_marathus: [[-539, 'aqimeinide'], [-333, 'maqidun'], [-64, 'luoma_gongheguo'], [638, 'maidina'], [1291, 'mamuluke']],
    city_synnada: [[-133, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting']],
    city_arcadiopolis: [[400, 'baizanting'], [813, 'baojialiya'], [814, 'baizanting'], [1363, 'osman']],
    city_amorium: [[-25, 'luoma_diguo'], [395, 'baizanting'], [838, 'abasi'], [840, 'baizanting']],
    city_baalbek: [[-64, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [637, 'maidina'], [1174, 'ayoubu'], [1260, 'mamuluke']],
    city_apamea: [[-300, 'maqidun'], [-64, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [638, 'maidina']],
    city_maras: [[-64, 'luoma_gongheguo'], [395, 'baizanting'], [638, 'maidina'], [962, 'baizanting']],
    city_baja: [[1308, 'mazhaer'], [1526, 'mazhaer'], [1687, 'habusibao']],
    city_contrebia: [[-181, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete'], [1118, 'alagong']],
    city_detmold: [[783, 'falanji'], [1500, 'habusibao']],
    city_autun: [[-15, 'luoma_diguo'], [486, 'falanji']],
    city_wurzburg: [[704, 'falanji'], [1806, 'habusibao']],
    city_lincoln: [[60, 'luoma_diguo'], [877, 'danmai'], [918, 'yinggelan']],
    city_cherbourg: [[933, 'gaolu'], [1418, 'yinggelan'], [1450, 'gaolu']],
    city_amiens: [[-50, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [486, 'falanji']],
    city_catania: [[-729, 'xila'], [-263, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [535, 'baizanting'], [1071, 'xixiliwangguo']],
    city_certima: [[-179, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete'], [1120, 'alagong']],
    city_ocilis: [[-153, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete'], [1124, 'kasidiliya']],
    city_talavera: [[-181, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete'], [712, 'hou_womaya'], [1085, 'kasidiliya']],
    city_sicca: [[-201, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [534, 'baizanting'], [698, 'womaya']],
    city_ruspina: [[-146, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [534, 'baizanting'], [698, 'womaya']],
    city_obulco: [[-206, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete'], [711, 'hou_womaya'], [1236, 'kasidiliya']],
    city_brescia: [[-196, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [568, 'lunbadi'], [774, 'falanji']],
    city_trento: [[-27, 'luoma_diguo'], [568, 'lunbadi'], [774, 'falanji'], [1815, 'habusibao']],
    city_bolzano: [[-15, 'luoma_diguo'], [568, 'lunbadi'], [1363, 'habusibao']],
    city_ilerda: [[-27, 'luoma_diguo']],   // 2026-11-18 凯撒内战据点：战事改写归罗马共和国，前 27 年转帝国
    city_tarraco: [[-27, 'luoma_diguo']],   // 2026-11-18 凯撒内战据点：战事改写归罗马共和国，前 27 年转帝国
    // 迪拉基乌姆：前 48 年法萨卢斯后凯撒收之（凯撒《内战记》III.102）；1205 年威尼斯；1213 年伊庇鲁斯；1272 年安茹阿尔巴尼亚王国；1392 年威尼斯（1467 年主线写成莱什同盟，1468 年斯坎德培死后仍归威尼斯）；1501 年奥斯曼
    city_dyrrachium: [[-47, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1205, 'kelite'], [1213, 'epirus_despotate'], [1272, 'anjou'], [1392, 'kelite'], [1468, 'kelite'], [1501, 'osman']],   // 2026-11-18 凯撒内战据点：战事改写归罗马共和国，前 27 年转帝国
    city_salona: [[-78, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [535, 'baizanting']],
    city_ancona: [[-268, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [552, 'baizanting'], [1532, 'jiaohuangguo']],
    city_bologna: [[-189, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [728, 'lunbadi'], [1506, 'jiaohuangguo']],
    city_piacenza: [[-218, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [568, 'lunbadi'], [774, 'falanji']],
    city_emona: [[14, 'luoma_diguo'], [568, 'lunbadi'], [1335, 'habusibao']],
    city_segusio: [[-15, 'luoma_diguo'], [568, 'lunbadi'], [773, 'falanji']],
    city_havelberg: [[948, 'hansa'], [1500, 'hansa']],
    city_passau: [[100, 'luoma_diguo'], [739, 'falanji'], [1803, 'habusibao']],
    city_lorch: [[190, 'luoma_diguo'], [791, 'falanji'], [1278, 'habusibao']],
    city_girona: [[-79, 'luoma_gongheguo'], [476, 'xigete'], [785, 'falanji'], [1137, 'alagong']],
    city_cheb: [[1061, 'boximiya'], [1322, 'boximiya']],
    city_ribe: [[705, 'danmai']],
    city_ulm: [[854, 'falanji'], [1805, 'habusibao']],
    city_troia: [[1019, 'baizanting'], [1073, 'xixiliwangguo']],
    city_mileto: [[1059, 'xixiliwangguo']],
    city_oslo: [[1040, 'nuowei'], [1397, 'danmai']],
    city_pevensey: [[290, 'luoma_diguo'], [491, 'yinggelan']],
    city_stamford: [[877, 'danmai'], [918, 'yinggelan']],
    city_ipswich: [[620, 'yinggelan']],
    city_carhaix: [[14, 'luoma_diguo'], [500, 'gaolu']],
    city_bergerac: [[1080, 'gaolu'], [1345, 'yinggelan'], [1450, 'gaolu']],
    city_saint_jean_dangely: [[817, 'falanji'], [1351, 'gaolu']],
    city_limoges: [[-10, 'luoma_diguo'], [500, 'falanji']],
    city_avranches: [[-50, 'luoma_gongheguo'], [933, 'gaolu']],
    city_argentan: [[1000, 'gaolu'], [1417, 'yinggelan'], [1449, 'gaolu']],
    city_namur: [[900, 'bulabante'], [1429, 'bogendigongguo'], [1482, 'habusibao']],
    city_lausanne: [[-15, 'luoma_diguo'], [443, 'bogendi_wangguo'], [1536, 'bogendigongguo']],
    city_langres: [[-50, 'luoma_gongheguo'], [486, 'falanji']],
    city_neufchateau: [[1094, 'gaolu']],
    city_cuneo: [[1198, 'safuyi']],
    city_vercelli: [[-101, 'luoma_gongheguo'], [568, 'lunbadi'], [1427, 'safuyi']],
    city_osijek: [[131, 'luoma_diguo'], [1102, 'mazhaer'], [1526, 'mazhaer'], [1687, 'habusibao']],
    city_gyor: [[100, 'luoma_diguo'], [1009, 'mazhaer']],
    city_sopron: [[100, 'luoma_diguo'], [1000, 'mazhaer']],
    city_kormend: [[1244, 'mazhaer']],
    city_szekesfehervar: [[972, 'mazhaer'], [1543, 'mazhaer'], [1688, 'habusibao']],
    city_szigetvar: [[1420, 'mazhaer'], [1566, 'mazhaer'], [1689, 'habusibao']],
    city_sirmium: [[-27, 'luoma_diguo'], [395, 'baizanting'], [1180, 'mazhaer'], [1526, 'mazhaer']],
    city_krusevac: [[1371, 'saierweiya']],
    city_nikopolis: [[629, 'baizanting'], [681, 'baojialiya'], [1396, 'baojialiya']],
    city_drobeta: [[103, 'luoma_diguo'], [1330, 'baojialiya']],
    city_viminacium: [[86, 'luoma_diguo'], [395, 'baizanting']],
    city_madjar: [[1250, 'jinzhang']],
    city_kolomna: [[1177, 'eluosi_diguo']],
    city_bolghar: [[900, 'baojiaer'], [1236, 'jinzhang']],
    city_czerwinsk: [[1155, 'bolan']],
    city_lidzbark: [[1301, 'bolan']],
    city_buzau: [[1431, 'baojialiya']],
    city_barlad: [[1134, 'baojialiya']],
    city_lugoj: [[1334, 'mazhaer'], [1552, 'mazhaer'], [1718, 'habusibao']],
    city_kolomyia: [[1241, 'bolan']],
    city_mikytin_rih: [[1639, 'bolan'], [1648, 'litaowan']],
    city_bila_tserkva: [[1032, 'bolan'], [1362, 'litaowan'], [1569, 'bolan'], [1793, 'eluosi_diguo']],
    city_khmilnyk: [[1362, 'litaowan'], [1569, 'bolan'], [1793, 'eluosi_diguo']],
    city_zbarazh: [[1211, 'bolan'], [1349, 'litaowan'], [1569, 'bolan']],
    city_brody: [[1084, 'bolan'], [1569, 'bolan'], [1772, 'habusibao']],
    city_uralsk: [[1584, 'eluosi_diguo']],
    city_nakhshab: [[-329, 'maqidun'], [875, 'tahirid'], [1370, 'tiemuer']],
    city_semnan: [[-550, 'aqimeinide'], [224, 'sashan'], [643, 'maidina'], [1040, 'seljuq']],
    city_nakhchivan: [[-550, 'aqimeinide'], [252, 'sashan'], [654, 'maidina'], [1136, 'seljuq']],
    city_ahar: [[500, 'sashan'], [642, 'maidina'], [1501, 'sashan']],
    city_barda: [[460, 'sashan'], [645, 'maidina'], [750, 'abasi']],
    city_marand: [[-550, 'aqimeinide'], [224, 'sashan'], [642, 'maidina']],
    city_kangavar: [[-550, 'aqimeinide'], [224, 'sashan'], [642, 'maidina'], [1040, 'seljuq']],
    city_kermanshah: [[390, 'sashan'], [642, 'maidina'], [934, 'buyid'], [1040, 'seljuq']],
    city_gymnias: [[-450, 'aqimeinide'], [400, 'baizanting']],
    city_tulamba: [[-326, 'maqidun'], [1206, 'deli'], [1526, 'mowoer'], [1818, 'xike']],
    city_wasit: [[702, 'womaya'], [750, 'abasi']],
    city_yanze: [[-100, 'shanshan'], [-60, 'han_d']],
    city_zeugma: [[-300, 'maqidun'], [-64, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting']],
    city_taron: [[-190, 'armenia_arsacid'], [387, 'baizanting']],
    city_dongqiemi: [[-100, 'xiongnu'], [-60, 'han_d']],
    city_weixu: [[-100, 'xiongnu'], [-60, 'han_d']],
    city_mardin: [[300, 'luoma_diguo'], [640, 'maidina'], [1101, 'seljuq']],
    city_bezabde: [[300, 'luoma_diguo'], [360, 'sashan'], [640, 'maidina']],
    city_badghis: [[450, 'sashan'], [651, 'maidina'], [821, 'tahirid'], [1370, 'tiemuer']],
    city_taliqan: [[650, 'maidina'], [821, 'tahirid'], [1370, 'tiemuer']],
    city_chaghaniyan: [[400, 'sashan'], [710, 'womaya'], [1370, 'tiemuer']],
    city_changle_hexi: [[-111, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [386, 'hou_liang_lv'], [400, 'yangguan'], [421, 'juqu_d'], [442, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [848, 'guiyi'], [1036, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1372, 'ming_d'], [1646, 'manzhou_d']],   // GG第1批补
    city_chittor: [[1303, 'deli'], [1568, 'mowoer']],
    city_nagapattinam: [[985, 'zhuluo']],
    city_kashan_iran: [[500, 'sashan'], [642, 'maidina'], [1040, 'seljuq']],
    city_hit: [[-539, 'aqimeinide'], [224, 'sashan'], [637, 'maidina'], [750, 'abasi']],
    city_anbar: [[250, 'sashan'], [634, 'maidina'], [750, 'abasi']],
    city_ahlat: [[1071, 'seljuq']],
    city_bathinda: [[1191, 'deli'], [1526, 'mowoer'], [1806, 'xike']],
    city_zarnuq: [[1100, 'kala'], [1200, 'huarazim']],
    city_shamaxi: [[252, 'sashan'], [861, 'abasi'], [1500, 'sashan']],
    city_khudafarin: [[1027, 'seljuq'], [1501, 'sashan']],
    city_khoy: [[400, 'sashan'], [642, 'maidina'], [1501, 'sashan']],
    city_pidie: [[1400, 'yaqi']],
    city_ambala: [[1300, 'deli'], [1526, 'mowoer'], [1809, 'xike']],
    city_jalandhar: [[1206, 'deli'], [1526, 'mowoer'], [1759, 'xike']],
    city_kaliabor: [[1500, 'mowoer']],
    city_lhari: [[1650, 'tubo']],
    city_yangon: [[1057, 'konbaung']],
    city_zhanda: [[1400, 'konbaung']],
    city_tingri: [[1792, 'tubo']],
    city_gyirong: [[700, 'tubo']],
    city_sahiwal: [[1526, 'mowoer'], [1799, 'xike']],
    city_gujranwala: [[1760, 'xike']],
    city_kuozhou: [[581, 'sui'], [619, 'tang'], [763, 'tubo'], [1008, 'gusiluo'], [1104, 'song'], [1131, 'dajin'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1645, 'manzhou_d']],   // GG第1批补
    city_linqing: [[-202, 'han_d'], [618, 'tang'], [960, 'song'], [1368, 'ming_d'], [1644, 'manzhou_d']],
    city_yuxian_sx: [[-403, 'zhao'], [-228, 'qin'], [-205, 'zhao'], [-204, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [191, 'yuan_shao'], [206, 'caowei'], [265, 'dongjin'], [304, 'han_zhao'], [319, 'hou_zhao'], [352, 'murong'], [370, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'tang'], [883, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [979, 'song'], [1126, 'dajin'], [1218, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_xinye: [[-202, 'han_d'], [201, 'shu'], [220, 'caowei'], [265, 'dongjin'], [330, 'hou_zhao'], [332, 'dongjin'], [379, 'fushi'], [384, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [498, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [618, 'tang'], [906, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1131, 'liu_qi'], [1134, 'song'], [1236, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1642, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_fanhe: [[-121, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [386, 'hou_liang_lv'], [397, 'tufa_d'], [401, 'juqu_d'], [439, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [861, 'guiyi'], [960, 'liugubu'], [1032, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1372, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_guizhou_hb: [[-400, 'chuguo'], [-278, 'qin'], [-206, 'chuguo'], [-202, 'han_d'], [9, 'dixiang'], [24, 'chengjia'], [35, 'han_d'], [190, 'jingzhou'], [208, 'caowei'], [209, 'sunwu_d'], [210, 'shu'], [219, 'sunwu_d'], [221, 'shu'], [222, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [554, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'qianshu'], [925, 'hou_tang'], [960, 'song'], [1275, 'yuan_d'], [1368, 'ming_d'], [1645, 'manzhou_d']],   // GG第1批补
    city_sizhou: [[581, 'sui'], [618, 'tang'], [960, 'song'], [1368, 'ming_d']],
    city_haiyuan: [[1099, 'song'], [1131, 'dajin'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_puqi: [[223, 'sunwu_d'], [280, 'dongjin'], [960, 'song'], [1368, 'ming_d']],
    city_pengze: [[-201, 'han_d'], [221, 'sunwu_d'], [317, 'dongjin'], [1368, 'ming_d']],
    city_fangzi: [[-400, 'zhao'], [-228, 'qin'], [-202, 'han_d'], [220, 'caowei']],
    city_qinqiu: [[-600, 'chuguo'], [-223, 'qin'], [-202, 'han_d'], [1368, 'ming_d']],
    city_shuofang: [[-127, 'han_d'], [221, 'xianbei'], [359, 'helian'], [427, 'tuoba'], [524, 'liuzhen'], [528, 'rouran'], [552, 'tujue'], [585, 'sui'], [617, 'liangshidu'], [618, 'tang'], [911, 'shatuo'], [916, 'liao_d'], [1038, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1449, 'dada_ming'], [1510, 'tumed'], [1635, 'manzhou_d']],   // GG第1批补
    city_huling: [[-223, 'qin'], [-202, 'han_d']],
    city_loufan: [[-306, 'zhao'], [-228, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [304, 'han_zhao'], [315, 'daiguo'], [376, 'fushi'], [386, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'tang'], [883, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [979, 'song'], [1126, 'dajin'], [1218, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_juli: [[-300, 'qi'], [-221, 'qin'], [-202, 'han_d'], [1368, 'ming_d']],
    city_jianli: [[222, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [554, 'yuwen'], [587, 'sui'], [618, 'liang_shuofang'], [621, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [960, 'song'], [1275, 'yuan_d'], [1352, 'xushouhui'], [1364, 'ming_d'], [1368, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_daling: [[-400, 'zhao'], [-228, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [304, 'han_zhao'], [319, 'hou_zhao'], [352, 'murong'], [370, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [576, 'yuwen'], [581, 'sui'], [617, 'tang'], [620, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [883, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [979, 'song'], [1126, 'dajin'], [1218, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_tashi: [[-108, 'han_d'], [238, 'caowei'], [1371, 'ming_d']],
    city_sana: [[-202, 'han_d'], [317, 'dongjin'], [960, 'song'], [1368, 'ming_d']],
    city_niuchuan: [[386, 'tuoba'], [534, 'gaoqi_d'], [552, 'tujue'], [584, 'sui'], [617, 'tujue'], [630, 'tang'], [682, 'tujue'], [708, 'tang'], [883, 'shatuo'], [916, 'liao_d'], [1123, 'dajin'], [1212, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1449, 'dada_ming'], [1510, 'tumed'], [1632, 'manzhou_d']],   // GG第1批补
    city_weinan: [[-350, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [316, 'han_zhao'], [329, 'hou_zhao'], [350, 'fushi'], [386, 'hou_qin'], [417, 'dongjin'], [418, 'helian'], [426, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1127, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1231, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_wugudao: [[645, 'tang'], [1368, 'ming_d']],
    city_shicheng_hb: [[-202, 'han_d'], [220, 'caowei'], [1368, 'ming_d']],
    city_duanshi: [[-403, 'wei'], [-240, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [304, 'han_zhao'], [319, 'hou_zhao'], [351, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [576, 'yuwen'], [581, 'sui'], [618, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [843, 'zhao_yi'], [844, 'tang'], [890, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1220, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_liaozhou: [[596, 'sui'], [618, 'tang'], [960, 'song'], [1368, 'ming_d']],
    city_juye: [[-202, 'han_d'], [618, 'tang'], [960, 'song'], [1368, 'ming_d']],
    city_dingyuan: [[-202, 'han_d'], [618, 'tang'], [960, 'song'], [1368, 'ming_d']],
    city_lishui: [[591, 'sui'], [618, 'tang'], [960, 'song'], [1368, 'ming_d']],
    city_baibaocheng: [[1000, 'dangxiang'], [1099, 'song'], [1130, 'dajin'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_binzhou_gx: [[631, 'tang'], [911, 'nanhan'], [971, 'song'], [1277, 'yuan_d'], [1368, 'ming_d'], [1646, 'longwu'], [1651, 'manzhou_d']],   // GG第1批补
    city_shuyang: [[581, 'sui'], [618, 'tang'], [960, 'song'], [1368, 'ming_d']],
    city_shijiudao: [[1161, 'song'], [1368, 'ming_d']],
    city_dongguan: [[757, 'tang'], [971, 'song'], [1368, 'ming_d'], [1647, 'manzhou_d']],
    city_huzhou: [[-248, 'chuguo'], [-223, 'qin'], [618, 'tang'], [960, 'song'], [1368, 'ming_d']],
    city_qinzhan: [[1407, 'ming_d'], [1427, 'yuenan']],
    city_dulan_bulongjir: [[1718, 'manzhou_d']],
    city_batang: [[1253, 'yuan_d'], [1440, 'gar_kham'], [1642, 'khoshut'], [1720, 'manzhou_d']],   // GG第1批补
    city_xiangyin: [[474, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [618, 'tang'], [896, 'machu'], [951, 'wuping'], [960, 'song'], [1276, 'yuan_d'], [1352, 'xushouhui'], [1364, 'ming_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_lujiang: [[-202, 'han_d'], [220, 'caowei'], [618, 'tang'], [960, 'song'], [1368, 'ming_d']],
    city_dewudao: [[660, 'tang'], [1392, 'joseon']],
    city_wutanzili: [[-100, 'xiongnu'], [-60, 'han_d']],
    city_chuyue: [[640, 'tujue'], [657, 'tang']],
    city_yanmianzhou: [[658, 'tang']],
    city_kedah: [[1025, 'zhuluo'], [1280, 'sanfoqi'], [1292, 'suke'], [1351, 'siam'], [1400, 'malacca'], [1821, 'buliedian']],   // GG第1批补
    city_jambi: [[671, 'sanfoqi'], [1377, 'manzheboyi']],   // GG第1批补
    city_liaobinzhou: [[999, 'qidan_tang'], [1114, 'yuan_d']],
    city_balezhuna: [[1203, 'yuan_d'], [1644, 'kaerka']],
    city_changzhou_nm: [[1200, 'yuan_d'], [1368, 'ming_d']],
    city_alimalig_xj: [[1200, 'kala'], [1218, 'yuan_d']],
    city_kangaba: [[1235, 'manding']],
    city_quanning: [[1270, 'yuan_d'], [1388, 'ming_d']],
    city_madiun: [[1350, 'manzheboyi']],   // GG第1批补
    city_shangdu_nm: [[1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],
    city_iida: [[1600, 'tokugawa']],
    city_gogeumdo: [[1598, 'joseon']],
    city_sogok: [[1700, 'kaerka'], [1755, 'manzhou_d']],
    city_rayong: [[1500, 'siam'], [1767, 'thonburi']],   // GG第1批补
    city_chonburi: [[1400, 'siam'], [1767, 'thonburi']],   // GG第1批补
    city_orsk: [[1735, 'eluosi_diguo']],
    city_turgay: [[1771, 'tuerhute'], [1845, 'eluosi_diguo']],
    city_nhatrang: [[1653, 'yuenan']],
    city_phuyen: [[1611, 'yuenan']],
    city_champoton: [[1200, 'mayapan'], [1537, 'xibanya']],
    city_tlaxcala: [[1350, 'aztec'], [1521, 'xibanya']],
    city_piura: [[1470, 'inca'], [1532, 'xibanya']],
    city_ubatuba: [[1554, 'tamoyue'], [1567, 'putaoya']],
    city_angra_dos_reis: [[1502, 'putaoya']],
    city_avignon: [[-121, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete']],
    city_masailiya: [[-49, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete'], [536, 'falanji'], [879, 'puluowangsi']],
    city_ayutthaya: [[1351, 'siam'], [1767, 'thonburi']],   // GG第1批补
    city_bago: [[1287, 'hantawadi'], [1539, 'dongxu'], [1740, 'restored_hanthawaddy'], [1757, 'konbaung']],
    city_baidicheng2: [[280, 'dongjin'], [304, 'chenghan'], [347, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [553, 'yuwen'], [581, 'sui'], [618, 'liang_shuofang'], [621, 'tang'], [907, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [964, 'song'], [1278, 'yuan_d'], [1371, 'ming_d'], [1644, 'daxi_ming'], [1646, 'manzhou_d']],   // GG第1批补
    city_bailangshan: [[-550, 'wuhuan'], [-206, 'xiongnu'], [-119, 'wuhuan'], [207, 'caowei']],
    city_baishawa: [[-180, 'yinduxila'], [60, 'guishuang'], [870, 'shahi'], [1001, 'jiazini'], [1186, 'huluo'], [1206, 'deli'], [1526, 'mowoer'], [1747, 'dulan_d'], [1818, 'barakzai_afghan'], [1823, 'xike']],
    city_bali: [[-52, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [486, 'falanji'], [987, 'gaolu'], [1420, 'yinggelan'], [1436, 'gaolu']],
    city_baoding: [[-222, 'qin'], [-202, 'han_d'], [220, 'caowei'], [386, 'tuoba'], [581, 'sui'], [618, 'tang'], [936, 'hou_jin'], [951, 'hou_zhou'], [960, 'song']],
    city_barcelona: [[-218, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [415, 'xigete'], [714, 'womaya'], [756, 'hou_womaya'], [801, 'falanji']],
    city_beishacheng: [[-108, 'han_d'], [238, 'caowei'], [319, 'murong'], [404, 'gaogouli']],
    city_belgrade: [[-29, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [827, 'baojialiya'], [1018, 'baizanting'], [1284, 'saierweiya'], [1427, 'mazhaer'], [1521, 'osman'], [1688, 'habusibao']],
    city_bengbu: [[-223, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang']],
    city_bieshibali: [[-550, 'chagatai'], [74, 'han_d'], [76, 'chagatai'], [460, 'rouran'], [552, 'tujue'], [640, 'tang']],
    city_binzhou2: [[-550, 'yiqu'], [-272, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [27, 'han_d'], [211, 'caowei'], [265, 'dongjin'], [315, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [385, 'hou_qin'], [417, 'helian'], [427, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [618, 'tang'], [887, 'qi_li'], [914, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1129, 'dajin'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_bordeaux: [[-56, 'luoma_gongheguo'], [-27, 'luoma_diguo']],
    city_budapeisi: [[-9, 'luoma_diguo'], [433, 'xiongren'], [568, 'awaer'], [896, 'mazhaer'], [1541, 'osman']],
    city_bukhara: [[-530, 'aqimeinide'], [-329, 'maqidun'], [-250, 'yinduxila'], [-130, 'sogdian'], [460, 'yada'], [563, 'tujue'], [659, 'sogdian'], [709, 'womaya'], [750, 'abasi'], [875, 'saman'], [999, 'kala'], [1207, 'huarazim'], [1220, 'menggu_d']],
    city_bulage: [[870, 'boximiya'], [1419, 'hussites']],
    city_burhan: [[-550, 'xiongnu'], [217, 'xianbei'], [330, 'rouran'], [552, 'tujue'], [630, 'xueyantuo'], [646, 'tang'], [682, 'tujue'], [744, 'huihu'], [840, 'menggu_d'], [1260, 'helin_hanting'], [1264, 'yuan_d'], [1388, 'dada_ming'], [1500, 'kaerka'], [1691, 'manzhou_d']],   // GG第1批补
    city_calais: [[843, 'gaolu'], [1347, 'yinggelan'], [1558, 'gaolu'], [1652, 'xibanya'], [1658, 'yinggelan']],
    city_changzhou: [[-550, 'wu'], [-473, 'yue'], [-306, 'chuguo'], [-222, 'qin'], [-206, 'chuguo'], [-202, 'han_d'], [-195, 'wu_han'], [-154, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [195, 'sunwu_d']],
    city_chaoyang: [[-300, 'yan'], [-222, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [25, 'wuhuan'], [207, 'caowei'], [265, 'dongjin'], [294, 'murong'], [370, 'fushi'], [384, 'murong'], [407, 'beiyan'], [436, 'tuoba']],
    city_chengdu: [[-550, 'gushu'], [-316, 'qin'], [-206, 'han_d'], [9, 'dixiang'], [24, 'chengjia'], [36, 'han_d'], [214, 'shu'], [263, 'caowei'], [265, 'dongjin'], [280, 'dongjin'], [304, 'chenghan'], [347, 'dongjin'], [373, 'fushi'], [385, 'dongjin'], [405, 'qiaoshu'], [413, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [553, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [965, 'song'], [1275, 'yuan_d'], [1371, 'ming_d'], [1644, 'daxi_ming'], [1646, 'manzhou_d']],   // GG第1批补
    city_chigucheng: [[-176, 'dayueshi'], [-161, 'wusun']],
    city_cordoba: [[-237, 'buni'], [-206, 'luoma_gongheguo'], [-27, 'luoma_diguo']],
    city_cusco: [[1200, 'inca'], [1533, 'xibanya']],
    city_daerban: [[450, 'sashan'], [643, 'maidina'], [661, 'womaya'], [750, 'abasi'], [1067, 'seljuq'], [1239, 'jinzhang']],
    city_dali_city: [[738, 'nanzhao'], [937, 'dali'], [1253, 'yuan_d'], [1382, 'ming_d'], [1646, 'daxi_ming'], [1659, 'manzhou_d']],   // GG第1批补
    city_dasanguan: [[-206, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [351, 'fushi'], [394, 'hou_qin'], [417, 'dongjin'], [418, 'helian'], [430, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'qi_li'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_shu'], [955, 'hou_zhou'], [960, 'song'], [1141, 'dajin'], [1231, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_datong: [[-550, 'baidi'], [-458, 'zhao'], [-222, 'qin'], [-204, 'han_d'], [-201, 'xiongnu'], [-196, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [310, 'daiguo'], [376, 'fushi'], [386, 'tuoba'], [524, 'liuzhen'], [528, 'erzhu'], [532, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [617, 'dingyang'], [620, 'tujue'], [630, 'tang'], [878, 'shatuo'], [923, 'hou_tang'], [936, 'liao_d'], [1122, 'dajin'], [1212, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_dayan: [[-109, 'han_d'], [221, 'shu'], [263, 'caowei'], [265, 'dongjin'], [304, 'chenghan'], [339, 'cuanshi'], [649, 'nanzhao'], [703, 'tubo'], [794, 'nanzhao'], [937, 'dali'], [1253, 'menggu_d'], [1260, 'yuan_d'], [1382, 'ming_d'], [1659, 'manzhou_d']],   // GG第1批补
    city_deerfei: [[-550, 'phokis'], [-346, 'maqidun'], [-279, 'aitolia'], [-191, 'luoma_gongheguo'], [-27, 'luoma_diguo']],
    city_delusitaer: [[29, 'luoma_diguo'], [395, 'baizanting'], [681, 'baojialiya'], [969, 'luosi'], [971, 'baizanting'], [1185, 'baojialiya'], [1388, 'osman']],
    city_diaoyucheng: [[-316, 'qin'], [-202, 'han_d'], [221, 'shu'], [263, 'caowei'], [265, 'dongjin'], [304, 'chenghan'], [347, 'dongjin'], [373, 'fushi'], [385, 'dongjin'], [405, 'qiaoshu'], [413, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [556, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [965, 'song'], [1279, 'yuan_d'], [1371, 'ming_d'], [1644, 'daxi_ming'], [1646, 'manzhou_d']],   // GG第1批补
    city_dibilisi: [[458, 'yibiluliya'], [645, 'maidina'], [736, 'tbilisi_emirate'], [1122, 'gelujiya']],
    city_dingtao: [[-286, 'qin'], [-196, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [192, 'caowei'], [194, 'lvbu'], [195, 'caowei']],
    city_duluohe: [[-550, 'xiongnu'], [217, 'xianbei'], [330, 'rouran'], [487, 'gaoche'], [541, 'rouran'], [552, 'tujue'], [630, 'xueyantuo'], [646, 'tang'], [682, 'tujue'], [744, 'huihu'], [840, 'keerkezi'], [924, 'liao_d'], [1125, 'kereyid'], [1203, 'menggu_d'], [1260, 'helin_hanting'], [1264, 'yuan_d'], [1388, 'dada_ming'], [1500, 'kaerka'], [1691, 'manzhou_d']],   // GG第1批补
    city_dunhuang: [[-111, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [400, 'yangguan'], [421, 'juqu_d'], [442, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [787, 'tubo'], [848, 'guiyi']],
    city_emesa: [[-550, 'aqimeinide'], [-332, 'maqidun'], [-301, 'sailiugu'], [-64, 'emesa'], [72, 'luoma_diguo'], [260, 'paermila'], [272, 'luoma_diguo'], [395, 'baizanting']],
    city_erzurum: [[-550, 'aqimeinide'], [-66, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [54, 'armenia_arsacid'], [58, 'luoma_diguo'], [63, 'armenia_arsacid'], [114, 'luoma_diguo'], [117, 'armenia_arsacid']],
    city_eyangling: [[-550, 'baidi'], [-300, 'zhao'], [-228, 'qin'], [-205, 'xiongnu'], [-127, 'han_d'], [9, 'dixiang'], [29, 'xiongnu'], [40, 'han_d'], [188, 'xiongnu'], [217, 'xianbei'], [315, 'daiguo'], [376, 'fushi'], [386, 'tuoba'], [534, 'gaoqi_d'], [552, 'tujue'], [584, 'sui'], [617, 'tujue'], [630, 'tang'], [911, 'shatuo'], [916, 'liao_d'], [1123, 'dajin'], [1212, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1449, 'dada_ming'], [1510, 'tumed'], [1632, 'manzhou_d']],   // GG第1批补
    city_fanyang: [[-550, 'yan'], [-226, 'qin'], [-209, 'yan'], [-204, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [27, 'zhangfeng_jun'], [28, 'han_d'], [191, 'you'], [199, 'yuan_shao'], [205, 'caowei']],
    city_fengtian: [[-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [316, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [386, 'hou_qin'], [417, 'dongjin'], [418, 'helian'], [430, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [618, 'tang'], [901, 'qi_li'], [915, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1129, 'dajin'], [1231, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_fuchun: [[-111, 'han_d'], [192, 'champa'], [1306, 'dayue'], [1400, 'dayu_ho'], [1407, 'ming_d'], [1427, 'houli'], [1527, 'mac_dynasty'], [1558, 'yuenan'], [1775, 'houli'], [1786, 'xishan'], [1801, 'yuenan']],   // GG第1批补
    city_fuhan: [[-111, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [313, 'qianliang'], [347, 'hou_zhao'], [350, 'qianliang'], [367, 'fushi'], [385, 'qifu_d'], [431, 'xihai_d'], [445, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [762, 'tubo'], [1015, 'gusiluo'], [1073, 'song'], [1131, 'dajin'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_fusicheng: [[313, 'xihai_d'], [609, 'sui'], [616, 'xihai_d'], [663, 'tubo'], [1008, 'gusiluo'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1373, 'ming_d'], [1509, 'dada_ming'], [1636, 'khoshut'], [1724, 'manzhou_d']],   // GG第1批补
    city_fuzhou: [[-550, 'minyue'], [-222, 'qin'], [-202, 'minyue'], [-110, 'han_d']],
    city_ganquanyi: [[-550, 'baima_di'], [-111, 'han_d'], [9, 'dixiang'], [23, 'shuoning'], [35, 'han_d'], [215, 'caowei'], [229, 'shu'], [263, 'caowei'], [265, 'dongjin'], [296, 'qiuchi'], [371, 'fushi'], [385, 'qiuchi'], [443, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [955, 'hou_zhou'], [960, 'song'], [1236, 'menggu_d'], [1260, 'yuan_d'], [1371, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_gaochangcheng: [[-550, 'chagatai'], [74, 'han_d'], [76, 'chagatai'], [91, 'han_d'], [107, 'chagatai'], [120, 'xiongnu'], [123, 'han_d'], [327, 'qianliang'], [442, 'juqu_d'], [460, 'gaochang'], [501, 'gaochang'], [640, 'tang']],
    city_gaoque: [[-550, 'xiongnu'], [-300, 'zhao'], [-215, 'qin'], [-206, 'xiongnu'], [-127, 'han_d'], [221, 'xianbei'], [359, 'helian'], [427, 'tuoba'], [524, 'liuzhen'], [528, 'rouran'], [552, 'tujue'], [581, 'sui'], [617, 'liangshidu'], [628, 'tang'], [911, 'shatuo'], [916, 'liao_d'], [1038, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1388, 'dada_ming'], [1510, 'tumed'], [1635, 'manzhou_d']],   // GG第1批补
    city_geerdiweng: [[-550, 'ldiya'], [-546, 'aqimeinide'], [-333, 'maqidun'], [-281, 'sailiugu'], [-275, 'jialatai'], [-189, 'pajiama']],
    city_geluosite: [[43, 'luoma_diguo'], [577, 'wessex'], [679, 'maixiya'], [927, 'yinggelan']],
    city_gradeci: [[-550, 'yili'], [-35, 'luoma_diguo']],
    city_guanabara: [[1500, 'tamoyue'], [1567, 'putaoya']],
    city_guihua: [[-550, 'linhu'], [-300, 'zhao'], [-228, 'qin'], [-202, 'han_d'], [221, 'xianbei'], [315, 'daiguo'], [376, 'fushi'], [386, 'tuoba'], [534, 'gaoqi_d'], [552, 'tujue'], [584, 'sui'], [617, 'tujue'], [630, 'tang'], [682, 'tujue'], [708, 'tang'], [911, 'shatuo'], [916, 'liao_d'], [1123, 'dajin'], [1212, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1449, 'dada_ming'], [1510, 'tumed'], [1632, 'manzhou_d']],   // GG第1批补
    city_guishancheng: [[-329, 'maqidun'], [-312, 'sailiugu'], [-250, 'bactria'], [-170, 'dayuan']],
    city_guoneicheng: [[-550, 'hui'], [-107, 'han_d'], [3, 'gaogouli']],
    city_gusu: [[-514, 'wu'], [-473, 'yue'], [-306, 'chuguo'], [-222, 'qin'], [-202, 'han_d'], [200, 'sunwu_d'], [280, 'dongjin'], [589, 'sui'], [621, 'tang'], [898, 'wuyue'], [978, 'song'], [1275, 'yuan_d'], [1356, 'zhangshicheng'], [1367, 'ming_d']],
    city_hakone: [[1180, 'genji'], [1336, 'ashikaga'], [1495, 'hojo'], [1590, 'tokugawa']],
    city_hamamatsu: [[1338, 'imagawa'], [1568, 'tokugawa']],
    city_hamhung: [[-108, 'han_d'], [56, 'gaogouli'], [698, 'bohai'], [926, 'dajin'], [1107, 'goryeo'], [1109, 'dajin']],
    city_hamiwei: [[-550, 'xiongnu'], [73, 'han_d'], [77, 'xiongnu'], [89, 'han_d'], [107, 'xiongnu'], [119, 'han_d'], [120, 'xiongnu'], [131, 'han_d'], [151, 'han_d'], [350, 'qianliang'], [456, 'rouran'], [552, 'tujue'], [609, 'sui'], [630, 'tang'], [789, 'tubo'], [850, 'guiyi']],
    city_hangzhou: [[-222, 'qin'], [-202, 'han_d'], [200, 'sunwu_d'], [280, 'dongjin'], [589, 'sui'], [621, 'tang'], [893, 'wuyue'], [978, 'song'], [1120, 'fangla']],
    city_hanzhong: [[-550, 'chuguo'], [-312, 'qin'], [-206, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [26, 'chengjia'], [36, 'han_d'], [191, 'hanning'], [215, 'caowei'], [219, 'shu'], [263, 'caowei'], [265, 'dongjin'], [302, 'chenghan'], [347, 'dongjin'], [373, 'fushi'], [384, 'dongjin'], [405, 'qiaoshu'], [413, 'dongjin'], [420, 'liusong'], [433, 'qiuchi'], [434, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [504, 'tuoba'], [535, 'nan_liang'], [552, 'yuwen'], [581, 'sui'], [618, 'tang'], [902, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [965, 'song'], [1236, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_hetuala: [[668, 'tang'], [698, 'bohai'], [926, 'liao_d'], [1115, 'dajin'], [1233, 'yuan_d'], [1403, 'nikan_wailan'], [1583, 'manzhou_d']],
    city_hongzhou: [[-202, 'han_d'], [200, 'sunwu_d'], [280, 'dongjin'], [589, 'sui'], [622, 'tang'], [906, 'yangwu'], [937, 'nantang'], [975, 'song'], [1275, 'yuan_d'], [1358, 'xushouhui'], [1362, 'ming_d']],
    city_honolulu: [[1400, 'maoyi'], [1795, 'xiaweiyi']],
    city_huixian: [[-111, 'han_d'], [220, 'caowei'], [229, 'shu'], [263, 'caowei'], [265, 'dongjin'], [296, 'qiuchi'], [443, 'tuoba'], [477, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [955, 'hou_zhou'], [960, 'song'], [1236, 'menggu_d'], [1260, 'yuan_d'], [1371, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_hulaoguan: [[-203, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [384, 'dongjin'], [420, 'liusong'], [423, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [617, 'wagang'], [618, 'wang_zheng'], [621, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1233, 'menggu_d'], [1260, 'yuan_d'], [1358, 'hansong'], [1359, 'yuan_d'], [1368, 'ming_d'], [1641, 'dashun'], [1644, 'manzhou_d']],   // GG第1批补
    city_huneiduolala: [[-82, 'daqiya'], [106, 'luoma_diguo']],
    city_huojia: [[-550, 'jin'], [-403, 'wei'], [-240, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [190, 'caowei'], [265, 'dongjin'], [310, 'han_zhao'], [319, 'hou_zhao'], [352, 'murong'], [370, 'fushi'], [385, 'murong']],
    city_jiamachikang: [[633, 'tubo'], [1642, 'khoshut'], [1717, 'zhunge'], [1720, 'manzhou_d']],
    city_jianmenguan: [[-550, 'gushu'], [-316, 'qin'], [-206, 'han_d'], [9, 'dixiang'], [25, 'chengjia'], [36, 'han_d'], [212, 'shu'], [263, 'caowei'], [265, 'dongjin'], [306, 'chenghan'], [347, 'dongjin'], [373, 'fushi'], [385, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [553, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [965, 'song'], [1258, 'menggu_d'], [1260, 'yuan_d'], [1371, 'ming_d'], [1644, 'daxi_ming'], [1646, 'manzhou_d']],   // GG第1批补
    city_jiataji: [[-550, 'buni'], [-146, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [439, 'wangdaer'], [533, 'baizanting'], [698, 'womaya'], [800, 'aguelabu'], [1159, 'muwaxide'], [1229, 'hafsids'], [1534, 'osman'], [1535, 'xibanya']],
    city_jiaxing: [[-222, 'qin'], [-202, 'han_d'], [200, 'sunwu_d'], [280, 'dongjin']],
    city_jicheng: [[-300, 'yan'], [-222, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [207, 'caowei'], [265, 'dongjin'], [294, 'murong'], [370, 'fushi'], [384, 'murong']],
    city_jiemu: [[-550, 'buni'], [-146, 'luoma_gongheguo'], [-27, 'luoma_diguo']],
    city_jingling: [[-550, 'chuguo'], [-278, 'qin'], [-206, 'chuguo'], [-202, 'han_d'], [9, 'dixiang'], [21, 'lvlin'], [23, 'gengshi'], [26, 'han_d'], [190, 'jingzhou'], [208, 'caowei'], [221, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [554, 'yuwen'], [581, 'sui'], [618, 'liang_shuofang'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1275, 'yuan_d'], [1351, 'xushouhui'], [1364, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_jinsuoguan: [[-550, 'yiqu'], [-272, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [211, 'caowei'], [265, 'dongjin'], [315, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [384, 'hou_qin'], [418, 'helian'], [430, 'tuoba'], [445, 'gaiwu_jun'], [446, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'tang'], [907, 'qi_li'], [915, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1129, 'dajin'], [1230, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_jiuquan: [[-121, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [395, 'hou_liang_lv'], [397, 'juqu_d'], [405, 'yangguan'], [420, 'juqu_d'], [441, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [766, 'tubo'], [849, 'guiyi'], [894, 'ganzhou_huihu'], [1028, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1372, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_jiuzi: [[-109, 'han_d'], [195, 'sunwu_d'], [280, 'dongjin'], [589, 'sui'], [620, 'tang'], [937, 'nantang'], [975, 'song'], [1275, 'yuan_d'], [1355, 'ming_d']],
    city_ju: [[-431, 'chuguo'], [-380, 'qi'], [-221, 'qin'], [-209, 'qi'], [-203, 'han_d'], [9, 'dixiang'], [18, 'chimei']],
    city_juyongguan: [[-550, 'yan'], [-226, 'qin'], [-209, 'yan'], [-202, 'han_d'], [-195, 'han_d'], [220, 'caowei'], [386, 'tuoba'], [581, 'sui'], [618, 'tang'], [936, 'liao_d'], [1123, 'dajin'], [1213, 'menggu_d'], [1271, 'yuan_d']],
    city_kaesong: [[-108, 'han_d'], [475, 'gaogouli'], [668, 'tang'], [675, 'xinluo']],
    city_karakorum: [[-550, 'xiongnu'], [217, 'xianbei'], [330, 'rouran'], [552, 'tujue'], [630, 'xueyantuo'], [646, 'tang'], [682, 'tujue'], [744, 'huihu'], [840, 'keerkezi'], [924, 'liao_d'], [1125, 'kereyid'], [1203, 'menggu_d'], [1260, 'helin_hanting'], [1264, 'yuan_d'], [1388, 'dada_ming'], [1500, 'kaerka'], [1691, 'manzhou_d']],   // GG第1批补
    city_kathmandu: [[1200, 'malla'], [1768, 'gurkha']],
    city_kokand: [[-101, 'dayuan'], [555, 'fergana_aleda'], [715, 'fergana_aleda']],
    city_kuaiji: [[-490, 'yue'], [-222, 'qin'], [-202, 'han_d'], [196, 'sunwu_d'], [280, 'dongjin'], [399, 'sunen_jun'], [400, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [590, 'sui']],
    city_kulun: [[-550, 'xiongnu'], [217, 'xianbei'], [330, 'rouran'], [487, 'gaoche'], [520, 'rouran'], [552, 'tujue'], [630, 'xueyantuo'], [646, 'tang'], [682, 'tujue'], [744, 'huihu'], [840, 'keerkezi'], [924, 'liao_d'], [1000, 'kereyid'], [1203, 'menggu_d'], [1260, 'helin_hanting'], [1264, 'yuan_d'], [1388, 'dada_ming'], [1500, 'kaerka'], [1691, 'manzhou_d']],   // GG第1批补
    city_kungang: [[50, 'shache'], [61, 'qiuci']],
    city_kunyang: [[-550, 'chuguo'], [-301, 'han'], [-291, 'wei'], [-230, 'qin'], [-206, 'han'], [-205, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [26, 'han_d'], [196, 'caowei'], [265, 'dongjin'], [311, 'han_zhao'], [319, 'hou_zhao'], [352, 'murong'], [370, 'fushi'], [384, 'dongjin'], [394, 'hou_qin'], [416, 'dongjin'], [420, 'liusong'], [423, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [619, 'wang_zheng'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1127, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1232, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1641, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_kyoto: [[794, 'yamato'], [1336, 'ashikaga'], [1568, 'oda'], [1582, 'toyotomi']],
    city_lansi: [[-57, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [260, 'gallic_empire'], [274, 'luoma_diguo']],
    city_lanzhou: [[-550, 'xianlingqiang'], [-214, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [25, 'shuoning'], [32, 'han_d'], [185, 'liangzhou'], [190, 'xiliangjun'], [199, 'han_d'], [214, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [346, 'hou_zhao'], [350, 'qianliang'], [376, 'fushi'], [385, 'qifu_d'], [400, 'hou_qin'], [409, 'qifu_d'], [430, 'xihai_d'], [439, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'xue_qin'], [618, 'tang'], [763, 'tubo'], [1008, 'gusiluo'], [1041, 'dangxiang'], [1081, 'song'], [1131, 'dajin'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_latajiya: [[-300, 'sailiugu'], [-64, 'luoma_gongheguo'], [395, 'baizanting'], [638, 'maidina'], [970, 'baizanting'], [1108, 'antioch_principality'], [1188, 'ayoubu']],
    city_ledou: [[-121, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [386, 'hou_liang_lv'], [397, 'tufa_d'], [414, 'qifu_d'], [431, 'juqu_d'], [439, 'xihai_d'], [445, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [761, 'tubo'], [960, 'liugubu'], [1008, 'gusiluo'], [1103, 'song'], [1136, 'dangxiang'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_ledu: [[-60, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [386, 'hou_liang_lv'], [398, 'tufa_d'], [414, 'qifu_d'], [431, 'xihai_d'], [450, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [710, 'tubo'], [1008, 'gusiluo'], [1104, 'song'], [1131, 'dajin'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1645, 'manzhou_d']],   // GG第1批补
    city_leweizhai: [[638, 'tubo'], [1253, 'yuan_d'], [1372, 'ming_d'], [1407, 'jinchuan_g'], [1776, 'manzhou_d']],   // GG第1批补
    city_liaocheng: [[-221, 'qin'], [-202, 'han_d'], [220, 'caowei'], [398, 'tuoba'], [581, 'sui'], [618, 'yuwen_xu'], [619, 'douxia'], [621, 'tang'], [960, 'song'], [1127, 'dajin'], [1271, 'yuan_d'], [1368, 'ming_d'], [1399, 'jianwen'], [1402, 'ming_d']],
    city_lier: [[-57, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [486, 'falanji'], [843, 'gaolu'], [1384, 'bogendigongguo'], [1477, 'habusibao'], [1640, 'gaolu']],
    city_linfen: [[-550, 'jin'], [-403, 'han'], [-230, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [202, 'caowei'], [265, 'dongjin'], [309, 'han_zhao'], [319, 'hou_zhao'], [351, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [576, 'yuwen'], [581, 'sui'], [617, 'tang'], [620, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [901, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1218, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_lingju: [[-550, 'xianlingqiang'], [-176, 'xiongnu'], [-121, 'han_d'], [9, 'dixiang'], [23, 'dou_hexi'], [36, 'han_d'], [184, 'liangzhou'], [190, 'xiliangjun'], [199, 'caowei'], [215, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [386, 'hou_liang_lv'], [397, 'tufa_d'], [414, 'qifu_d'], [429, 'juqu_d'], [439, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'xue_qin'], [618, 'tang'], [763, 'tubo'], [861, 'guiyi'], [960, 'liugubu'], [1008, 'gusiluo'], [1038, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1372, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_lingqu: [[-214, 'qin'], [-206, 'nanyue'], [-111, 'han_d'], [221, 'sunwu_d'], [265, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [621, 'tang'], [900, 'machu'], [951, 'nanhan'], [971, 'song'], [1277, 'yuan_d'], [1368, 'ming_d'], [1646, 'longwu'], [1650, 'manzhou_d'], [1652, 'longwu'], [1653, 'manzhou_d']],   // GG第1批补
    city_lingshiguan: [[-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [304, 'han_zhao'], [319, 'hou_zhao'], [351, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [576, 'yuwen'], [581, 'sui'], [617, 'tang'], [890, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [979, 'song'], [1126, 'dajin'], [1218, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_lingzhou: [[-550, 'yiqu'], [-272, 'qin'], [-205, 'xiongnu'], [-127, 'han_d'], [9, 'dixiang'], [24, 'dou_hexi'], [30, 'han_d'], [214, 'caowei'], [265, 'dongjin'], [407, 'helian'], [430, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [618, 'tang'], [914, 'dangxiang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1002, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_linzheng: [[-202, 'han_d'], [220, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [621, 'tang'], [896, 'machu'], [951, 'wuping'], [963, 'song'], [1276, 'yuan_d'], [1364, 'ming_d'], [1647, 'manzhou_d'], [1652, 'longwu'], [1653, 'manzhou_d']],   // GG第1批补
    city_lishi: [[-550, 'baidi'], [-307, 'zhao'], [-228, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [216, 'caowei'], [265, 'dongjin'], [304, 'han_zhao'], [319, 'hou_zhao'], [351, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [576, 'yuwen'], [581, 'sui'], [617, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [883, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [979, 'song'], [1126, 'dajin'], [1218, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_longwan: [[-300, 'yan'], [-222, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [190, 'gongsun_d'], [238, 'caowei'], [265, 'dongjin'], [311, 'gaogouli']],
    city_longxi: [[-272, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [23, 'shuoning'], [34, 'han_d'], [187, 'liangzhou'], [190, 'xiliangjun'], [199, 'han_d'], [214, 'caowei'], [265, 'dongjin'], [317, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [385, 'qifu_d'], [431, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'xue_qin'], [618, 'tang'], [762, 'tubo'], [1008, 'gusiluo'], [1052, 'song'], [1131, 'dajin'], [1235, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_loulan: [[-550, 'shanshan']],
    city_lueyang: [[-550, 'baima_di'], [-316, 'qin'], [-206, 'han_d'], [9, 'dixiang'], [26, 'chengjia'], [35, 'han_d'], [191, 'hanning'], [215, 'caowei'], [219, 'shu'], [263, 'caowei'], [265, 'dongjin'], [296, 'qiuchi'], [371, 'fushi'], [385, 'qiuchi'], [443, 'tuoba'], [535, 'nan_liang'], [553, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [965, 'song'], [1236, 'menggu_d'], [1260, 'yuan_d'], [1371, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_luntai: [[-101, 'han_d']],
    city_luoxie: [[633, 'tubo'], [1247, 'yuan_d'], [1354, 'lang_clan'], [1642, 'khoshut'], [1717, 'oirat_ming'], [1720, 'manzhou_d']],
    city_luxiweng: [[-550, 'seleisi'], [-512, 'aqimeinide'], [-479, 'seleisi'], [-341, 'maqidun'], [-280, 'seleisi'], [-168, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1361, 'osman']],
    city_magedebao: [[-550, 'marcomanni']],
    city_malacca: [[1400, 'malacca'], [1511, 'putaoya'], [1641, 'nidelan'], [1795, 'buliedian']],   // GG第1批补
    city_malisi: [[-326, 'maqidun'], [712, 'womaya'], [1006, 'jiazini'], [1206, 'deli'], [1528, 'mowoer'], [1752, 'dulan_d'], [1818, 'xike']],
    city_mengcheng: [[-223, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [420, 'liusong'], [467, 'tuoba'], [527, 'nan_liang']],
    city_mengmao: [[762, 'nanzhao'], [937, 'dali'], [1254, 'menggu_d'], [1260, 'yuan_d'], [1276, 'yuan_d'], [1340, 'luchuan'], [1441, 'ming_d'], [1659, 'manzhou_d']],   // GG第1批补
    city_merv: [[-530, 'aqimeinide'], [-312, 'sailiugu'], [-115, 'ansxi'], [226, 'sashan'], [651, 'maidina'], [661, 'womaya'], [748, 'abasi'], [821, 'tahirid'], [873, 'xisi'], [900, 'saman'], [999, 'jiazini'], [1037, 'seljuq'], [1194, 'huarazim'], [1221, 'menggu_d'], [1381, 'tiemuer'], [1507, 'an'], [1510, 'safawei_d']],
    city_messina: [[-264, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [535, 'baizanting'], [843, 'aguelabu'], [948, 'kalbids'], [1060, 'xixiliwangguo'], [1061, 'xixiliwangguo']],
    city_mianyang: [[-550, 'gushu'], [-316, 'qin'], [-206, 'han_d'], [9, 'dixiang'], [24, 'chengjia'], [35, 'han_d'], [212, 'shu'], [263, 'caowei'], [265, 'dongjin'], [304, 'chenghan'], [347, 'dongjin'], [373, 'fushi'], [384, 'dongjin'], [405, 'qiaoshu'], [413, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [553, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [965, 'song'], [1258, 'menggu_d'], [1260, 'yuan_d'], [1371, 'ming_d'], [1644, 'daxi_ming'], [1646, 'manzhou_d']],   // GG第1批补
    city_milan: [[-222, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [493, 'donggete'], [569, 'lunbadi'], [774, 'falanji'], [962, 'wende'], [1117, 'lombard_league'], [1162, 'shiwaben'], [1167, 'lombard_league'], [1395, 'milan_duchy'], [1515, 'gaolu'], [1521, 'habusibao']],
    city_mosike: [[1147, 'suzidaer'], [1283, 'eluosi_diguo']],
    city_mulingguan: [[399, 'murong'], [409, 'dongjin'], [420, 'liusong'], [469, 'tuoba']],
    city_nanjing: [[-550, 'wu'], [-473, 'yue'], [-333, 'chuguo'], [-223, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [195, 'sunwu_d'], [280, 'dongjin'], [403, 'huanchu'], [404, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [620, 'tang'], [623, 'fusong'], [624, 'tang'], [902, 'yangwu'], [937, 'nantang'], [975, 'song'], [1275, 'yuan_d'], [1356, 'ming_d'], [1399, 'jianwen'], [1402, 'ming_d'], [1645, 'manzhou_d'], [1853, 'taiping'], [1864, 'manzhou_d']],
    city_nanyang: [[-550, 'chuguo'], [-272, 'qin'], [-206, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [26, 'han_d'], [190, 'zhongjia'], [193, 'jingzhou'], [196, 'xiliangjun'], [199, 'caowei'], [265, 'dongjin'], [320, 'hou_zhao'], [352, 'dongjin'], [370, 'fushi'], [384, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [498, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [906, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1131, 'liu_qi'], [1134, 'song'], [1141, 'dajin'], [1233, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1641, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_nieduo: [[600, 'xiaobolu']],
    city_ningan: [[698, 'bohai'], [926, 'liao_d']],
    city_ningyuan: [[-222, 'qin'], [-202, 'han_d'], [916, 'liao_d'], [1123, 'dajin'], [1215, 'menggu_d'], [1381, 'ming_d']],
    city_nis: [[-29, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [809, 'baojialiya'], [1018, 'baizanting'], [1185, 'saierweiya'], [1386, 'osman']],
    city_nixibisi: [[-550, 'aqimeinide'], [-331, 'maqidun'], [-301, 'sailiugu'], [-129, 'ansxi'], [115, 'luoma_diguo'], [117, 'ansxi'], [195, 'luoma_diguo'], [238, 'sashan'], [243, 'luoma_diguo'], [363, 'sashan']],
    city_numantia: [[-550, 'arevaci'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo']],
    city_osaka: [[645, 'yamato'], [1496, 'kaga_d'], [1580, 'oda'], [1583, 'toyotomi'], [1615, 'tokugawa']],
    city_pelina: [[-550, 'sesali'], [-352, 'maqidun'], [-196, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1393, 'osman']],
    city_pengcheng: [[-202, 'han_d'], [198, 'caowei'], [265, 'dongjin'], [420, 'liusong'], [466, 'tuoba'], [534, 'gaoqi_d'], [575, 'chen'], [577, 'yuwen'], [581, 'sui'], [621, 'tang'], [960, 'song'], [1129, 'dajin'], [1233, 'menggu_d'], [1271, 'yuan_d'], [1351, 'hansong'], [1352, 'yuan_d']],
    city_puyang: [[-242, 'qin'], [-208, 'chuguo'], [-205, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [191, 'caowei'], [194, 'lvbu'], [195, 'caowei'], [265, 'dongjin'], [398, 'tuoba'], [581, 'sui'], [621, 'tang'], [907, 'hou_liang'], [923, 'shatuo'], [936, 'hou_jin'], [951, 'hou_zhou'], [960, 'song']],
    city_pyongyang: [[-194, 'wiman_joseon'], [-108, 'han_d'], [313, 'gaogouli'], [668, 'tang'], [676, 'xinluo'], [918, 'goryeo'], [1392, 'joseon'], [1592, 'toyotomi'], [1593, 'joseon']],
    city_qiaojun: [[-550, 'chen'], [-538, 'chuguo'], [-224, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [24, 'liuyong_liang'], [27, 'han_d'], [196, 'caowei'], [265, 'dongjin'], [311, 'fanya_jun'], [317, 'dongjin'], [322, 'hou_zhao'], [337, 'dongjin'], [364, 'murong'], [370, 'fushi'], [384, 'dongjin']],
    city_qingchi: [[-550, 'qi'], [-284, 'yan'], [-222, 'qin'], [-209, 'zhao'], [-204, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [191, 'yuan_shao'], [205, 'caowei'], [265, 'dongjin'], [398, 'tuoba'], [581, 'sui'], [621, 'tang'], [826, 'henghai'], [829, 'tang'], [885, 'yichang'], [898, 'you']],
    city_qingliuguan: [[-202, 'han_d'], [536, 'nan_liang'], [589, 'sui'], [620, 'tang'], [892, 'yangwu'], [937, 'nantang'], [956, 'hou_zhou']],
    city_qingtang: [[-121, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [386, 'hou_liang_lv'], [397, 'tufa_d'], [414, 'qifu_d'], [431, 'juqu_d'], [439, 'xihai_d'], [450, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [714, 'tubo'], [729, 'tang'], [741, 'tubo'], [749, 'tang'], [960, 'liugubu'], [1008, 'gusiluo'], [1104, 'song'], [1136, 'dangxiang'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_qishan: [[-550, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [27, 'han_d'], [192, 'xiliangjun'], [199, 'han_d'], [211, 'caowei'], [265, 'dongjin'], [296, 'qiwanyian_jun'], [299, 'dongjin'], [316, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [386, 'hou_qin'], [394, 'hou_qin'], [417, 'dongjin'], [418, 'helian'], [430, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'tang'], [887, 'qi_li'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1130, 'dajin'], [1231, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_qucheng: [[-221, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [511, 'nan_liang']],
    city_qufu: [[-249, 'chuguo'], [-223, 'qin'], [-202, 'han_d'], [469, 'tuoba'], [581, 'sui'], [621, 'tang'], [897, 'hou_liang'], [923, 'shatuo'], [936, 'hou_jin'], [947, 'hou_han'], [952, 'hou_zhou']],
    city_qunvcheng: [[606, 'jieri'], [770, 'boluo'], [816, 'gurjara'], [1018, 'jiazini'], [1194, 'huluo'], [1206, 'deli'], [1526, 'mowoer']],
    city_quwo: [[-550, 'jin'], [-403, 'wei'], [-224, 'qin'], [-205, 'han_d'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [304, 'han_zhao'], [318, 'jinzhun_jun'], [319, 'hou_zhao'], [351, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [576, 'yuwen'], [581, 'sui'], [617, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [901, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1218, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_rennes: [[-56, 'luoma_gongheguo'], [851, 'bulietani'], [1341, 'gaolu']],
    city_rhodes: [[-164, 'luoma_gongheguo'], [395, 'baizanting'], [1310, 'maerta_qishi'], [1522, 'osman']],
    city_sabi: [[-18, 'baiji'], [660, 'tang']],
    city_saigede: [[375, 'xiongren'], [454, 'gepids'], [567, 'awaer'], [795, 'falanji']],
    city_salahesi: [[226, 'sashan'], [651, 'maidina'], [821, 'tahirid'], [999, 'jiazini'], [1038, 'seljuq']],
    city_salhu: [[-108, 'han_d'], [339, 'gaogouli'], [667, 'tang']],
    city_salonica: [[-550, 'maqidun'], [-168, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1204, 'latin_empire'], [1224, 'epirus_despotate'], [1246, 'baizanting'], [1383, 'osman']],
    city_shache: [[-550, 'shache'], [61, 'yuchi'], [62, 'shache'], [87, 'shache'], [648, 'tang'], [1006, 'kala'], [1218, 'menggu_d'], [1514, 'yarkand'], [1680, 'oirat_ming'], [1757, 'khoja'], [1759, 'manzhou_d']],
    city_shandan: [[-550, 'dayueshi'], [-176, 'xiongnu'], [-121, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [386, 'hou_liang_lv'], [397, 'juqu_d'], [439, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [766, 'tubo'], [850, 'guiyi'], [894, 'ganzhou_huihu'], [1028, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1372, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_shangdang: [[-550, 'jin'], [-403, 'han'], [-262, 'zhao'], [-260, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [191, 'yuan_shao'], [206, 'caowei'], [265, 'dongjin'], [309, 'han_zhao'], [319, 'hou_zhao'], [352, 'murong'], [370, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'tang'], [843, 'zhao_yi'], [844, 'tang'], [890, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1220, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_shangqiu: [[-286, 'wei'], [-254, 'chuguo'], [-224, 'qin'], [-209, 'zhangchu'], [-208, 'chuguo'], [-202, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [24, 'liuyong_liang'], [26, 'han_d'], [195, 'caowei'], [265, 'dongjin'], [423, 'tuoba'], [581, 'sui'], [621, 'tang'], [757, 'da_yan']],
    city_shangyong: [[-550, 'chuguo'], [-273, 'qin'], [-206, 'han_d'], [9, 'dixiang'], [25, 'chengjia'], [36, 'han_d'], [215, 'caowei'], [219, 'shu'], [220, 'caowei'], [265, 'dongjin'], [330, 'hou_zhao'], [332, 'dongjin'], [373, 'fushi'], [384, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [552, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1275, 'yuan_d'], [1368, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_shanhaiguan: [[-222, 'qin'], [-202, 'han_d'], [581, 'sui'], [618, 'tang'], [923, 'liao_d'], [1123, 'dajin'], [1215, 'menggu_d'], [1381, 'ming_d'], [1644, 'manzhou_d']],
    city_shenglong: [[-550, 'luoyue'], [-207, 'nanyue'], [-111, 'han_d'], [9, 'dixiang'], [29, 'han_d'], [40, 'luoyue'], [42, 'han_d'], [210, 'sunwu_d'], [226, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [548, 'nan_liang'], [602, 'sui'], [622, 'tang'], [930, 'nanhan'], [939, 'daquyue'], [1010, 'dayue'], [1400, 'dayu_ho'], [1407, 'ming_d'], [1427, 'houli'], [1527, 'mac_dynasty'], [1592, 'houli'], [1786, 'xishan'], [1802, 'yuenan']],   // GG第1批补
    city_shule: [[-550, 'shule'], [73, 'qiuci'], [74, 'shule']],
    city_shunchang: [[-221, 'qin'], [-202, 'han_d'], [220, 'caowei'], [581, 'sui'], [621, 'tang'], [960, 'song'], [1141, 'dajin'], [1234, 'menggu_d'], [1271, 'yuan_d'], [1351, 'hansong']],
    city_sofia: [[29, 'luoma_diguo'], [395, 'baizanting'], [809, 'baojialiya'], [1018, 'baizanting'], [1195, 'baojialiya2'], [1382, 'osman']],
    city_songzhou: [[-111, 'han_d'], [221, 'shu'], [263, 'caowei'], [265, 'dongjin'], [304, 'chenghan'], [347, 'xihai_d'], [566, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'qianshu'], [934, 'hou_shu'], [965, 'song'], [1253, 'menggu_d'], [1260, 'yuan_d'], [1379, 'ming_d'], [1646, 'manzhou_d']],   // GG第1批补
    city_suiye: [[552, 'tujue'], [679, 'tang'], [719, 'tujishi'], [739, 'tang']],
    city_tainan: [[1200, 'ketagalan'], [1624, 'nidelan'], [1662, 'ming_zheng']],
    city_talas: [[-160, 'kangju'], [-44, 'xiongnu'], [-36, 'kangju']],
    city_teerier: [[-53, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [260, 'gallic_empire'], [274, 'luoma_diguo'], [275, 'alamanni'], [277, 'luoma_diguo']],
    city_tenochtitlan: [[1325, 'aztec'], [1521, 'xibanya']],
    city_tianjinguan: [[-260, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [304, 'han_zhao'], [319, 'hou_zhao'], [352, 'murong'], [370, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [576, 'yuwen'], [581, 'sui'], [618, 'tang'], [908, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1220, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_tianshui: [[-550, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [23, 'shuoning'], [34, 'han_d'], [187, 'liangzhou'], [189, 'han_d'], [213, 'caowei'], [265, 'dongjin'], [317, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [386, 'hou_qin'], [418, 'helian'], [422, 'qifu_d'], [428, 'helian'], [430, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'xue_qin'], [618, 'tang'], [763, 'tubo'], [849, 'tang'], [902, 'qi_li'], [915, 'qianshu'], [925, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_shu'], [955, 'hou_zhou'], [960, 'song'], [1128, 'dajin'], [1235, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_tongguan: [[-550, 'jin'], [-403, 'wei'], [-332, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [27, 'han_d'], [191, 'xiliangjun'], [199, 'han_d'], [211, 'caowei'], [265, 'dongjin'], [311, 'han_zhao'], [329, 'hou_zhao'], [350, 'fushi'], [386, 'hou_qin'], [417, 'dongjin'], [418, 'helian'], [426, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'tang'], [756, 'da_yan'], [757, 'tang'], [784, 'lihuaiguang_jun'], [785, 'tang'], [880, 'huangwang'], [883, 'tang'], [901, 'hou_liang'], [923, 'shatuo'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [948, 'lishouzhen_jun'], [949, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1127, 'dajin'], [1234, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_tongwancheng: [[413, 'helian'], [427, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'liangshidu'], [628, 'tang'], [881, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1471, 'dada_ming'], [1510, 'tumed'], [1635, 'manzhou_d']],   // GG第1批补
    city_tuodongcheng: [[-550, 'dianguo'], [-109, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [214, 'shu'], [223, 'sou'], [225, 'shu'], [263, 'caowei'], [265, 'dongjin'], [333, 'chenghan'], [339, 'dongjin'], [420, 'cuanshi'], [748, 'nanzhao'], [937, 'dali'], [1254, 'menggu_d'], [1260, 'yuan_d'], [1381, 'ming_d'], [1659, 'manzhou_d']],   // GG第1批补
    city_tuokexun: [[-550, 'chagatai'], [-67, 'han_d'], [9, 'dixiang'], [13, 'xiongnu'], [74, 'chagatai'], [91, 'chagatai'], [120, 'xiongnu'], [124, 'chagatai']],
    city_turkestan: [[552, 'tujue'], [751, 'geluolu'], [999, 'kala'], [1210, 'huarazim'], [1220, 'menggu_d']],
    city_uxmal: [[987, 'yicha'], [1242, 'mayapan'], [1542, 'xibanya']],
    city_venice: [[584, 'baizanting'], [697, 'kelite']],
    city_wancheng: [[-106, 'han_d'], [199, 'sunwu_d'], [589, 'sui'], [621, 'tang'], [960, 'song'], [1275, 'yuan_d'], [1361, 'ming_d'], [1645, 'manzhou_d'], [1853, 'taiping'], [1861, 'manzhou_d']],
    city_weixian2: [[-109, 'han_d'], [225, 'shu'], [263, 'caowei'], [265, 'dongjin'], [303, 'chenghan'], [339, 'cuanshi'], [748, 'nanzhao'], [937, 'dali'], [1253, 'menggu_d'], [1260, 'yuan_d'], [1271, 'yuan_d'], [1381, 'ming_d'], [1646, 'daxi_ming'], [1658, 'manzhou_d']],   // GG第1批补
    city_weiyeena: [[-15, 'luoma_diguo'], [791, 'falanji'], [976, 'bafaliya'], [1278, 'habusibao'], [1485, 'mazhaer'], [1490, 'habusibao']],
    city_woluduocheng: [[-550, 'xiongnu'], [30, 'xiongnu'], [217, 'xianbei'], [330, 'rouran'], [402, 'rouran'], [552, 'tujue'], [630, 'xueyantuo'], [647, 'tang'], [682, 'tujue'], [744, 'huihu'], [840, 'keerkezi'], [924, 'liao_d'], [1125, 'kereyid'], [1203, 'menggu_d'], [1260, 'helin_hanting'], [1264, 'yuan_d'], [1388, 'dada_ming'], [1500, 'kaerka'], [1691, 'manzhou_d']],   // GG第1批补
    city_wuchang: [[-550, 'chuguo'], [-223, 'qin'], [-201, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [190, 'jingzhou'], [208, 'sunwu_d'], [221, 'sunwu_d'], [280, 'dongjin'], [589, 'sui'], [621, 'tang'], [905, 'yangwu'], [937, 'nantang'], [975, 'song'], [1274, 'yuan_d'], [1364, 'ming_d'], [1645, 'manzhou_d']],
    city_wuchuanzhen: [[-127, 'han_d'], [221, 'xianbei'], [315, 'daiguo'], [376, 'fushi'], [386, 'tuoba'], [524, 'liuzhen'], [528, 'rouran'], [552, 'tujue'], [630, 'tang'], [682, 'tujue'], [708, 'tang'], [911, 'shatuo'], [916, 'liao_d'], [1123, 'dajin'], [1204, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1449, 'dada_ming'], [1510, 'tumed'], [1632, 'manzhou_d']],   // GG第1批补
    city_wudingzhou: [[-550, 'jiangqi'], [-386, 'qi'], [-221, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [191, 'yuan_shao'], [205, 'caowei'], [265, 'dongjin'], [321, 'hou_zhao'], [351, 'murong'], [370, 'fushi'], [384, 'murong']],
    city_wuling: [[-550, 'chuguo'], [-277, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [190, 'jingzhou'], [208, 'shu'], [219, 'sunwu_d'], [222, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [621, 'tang'], [898, 'machu'], [951, 'wuping'], [963, 'song'], [1130, 'zhongxiang'], [1135, 'song'], [1275, 'yuan_d'], [1355, 'xushouhui'], [1364, 'ming_d'], [1644, 'dashun'], [1646, 'longwu'], [1650, 'manzhou_d']],   // GG第1批补
    city_wulingshan: [[-550, 'chuguo'], [-277, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [25, 'wuling'], [49, 'han_d'], [190, 'jingzhou'], [208, 'shu'], [219, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [618, 'liang_shuofang'], [621, 'tang'], [898, 'machu'], [951, 'wuping'], [963, 'song'], [1275, 'yuan_d'], [1364, 'ming_d'], [1646, 'longwu'], [1658, 'manzhou_d']],   // GG第1批补
    city_wushengguan: [[-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [504, 'tuoba']],
    city_wuwei: [[-550, 'dayueshi'], [-174, 'xiongnu'], [-121, 'han_d'], [9, 'dixiang'], [23, 'dou_hexi'], [29, 'han_d'], [214, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [385, 'hou_liang_lv'], [386, 'hou_liang_lv'], [403, 'hou_qin'], [406, 'tufa_d'], [412, 'juqu_d'], [439, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [764, 'tubo'], [861, 'guiyi'], [908, 'liugubu'], [1032, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1372, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_wuzhong: [[-300, 'yan'], [-222, 'qin'], [-209, 'yan'], [-202, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [26, 'yan_pengchong'], [29, 'han_d'], [191, 'you'], [199, 'yuan_shao'], [205, 'caowei']],
    city_wuzhousai: [[-550, 'baidi'], [-300, 'zhao'], [-222, 'qin'], [-201, 'xiongnu'], [-196, 'han_d'], [220, 'caowei'], [265, 'xianbei'], [315, 'daiguo'], [376, 'fushi'], [386, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [617, 'dingyang'], [620, 'tang'], [882, 'shatuo'], [923, 'hou_tang'], [936, 'liao_d'], [1123, 'dajin'], [1212, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_xiangyang: [[-550, 'chuguo'], [-278, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [25, 'han_d'], [29, 'han_d'], [190, 'jingzhou'], [208, 'caowei'], [265, 'dongjin'], [379, 'fushi'], [384, 'dongjin'], [385, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [550, 'yuwen'], [581, 'sui'], [621, 'tang'], [906, 'hou_liang'], [923, 'shatuo'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1131, 'liu_qi'], [1134, 'song'], [1236, 'menggu_d'], [1239, 'song'], [1273, 'yuan_d'], [1364, 'ming_d'], [1642, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_xiaoguan: [[-114, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [316, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [386, 'hou_qin'], [407, 'helian'], [430, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [618, 'tang'], [763, 'tubo'], [849, 'tang'], [907, 'qi_li'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1131, 'dajin'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_xiapi: [[-512, 'wu'], [-473, 'yue'], [-333, 'chuguo'], [-223, 'qin'], [-206, 'chuguo'], [-202, 'han_d'], [9, 'dixiang'], [24, 'liuyong_liang'], [29, 'han_d'], [194, 'shu'], [196, 'lvbu'], [198, 'caowei']],
    city_xiayangdu: [[-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [304, 'han_zhao'], [328, 'hou_zhao'], [351, 'fushi'], [386, 'hou_qin'], [396, 'tuoba'], [538, 'yuwen'], [581, 'sui'], [617, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [901, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [948, 'lishouzhen_jun'], [949, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1222, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_xicheng: [[-108, 'han_d'], [313, 'gaogouli'], [668, 'tang'], [918, 'goryeo']],
    city_xingqingfu2: [[-119, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [359, 'helian'], [430, 'tuoba'], [534, 'yuwen'], [564, 'yuwen'], [581, 'sui'], [618, 'tang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1002, 'dangxiang'], [1020, 'dangxiang'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1271, 'yuan_d'], [1370, 'ming_d'], [1592, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_xinhui: [[-111, 'han_d'], [221, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [621, 'tang'], [917, 'nanhan'], [971, 'song'], [1279, 'yuan_d'], [1368, 'ming_d'], [1646, 'longwu'], [1650, 'manzhou_d']],   // GG第1批补
    city_xuanhu: [[-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [420, 'liusong'], [467, 'tuoba'], [508, 'nan_liang'], [509, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [621, 'tang'], [779, 'huaixi'], [817, 'tang'], [907, 'hou_liang'], [923, 'shatuo'], [960, 'song'], [1127, 'dajin'], [1234, 'menggu_d']],
    city_xuchang: [[-202, 'han_d'], [220, 'caowei'], [398, 'tuoba'], [581, 'sui'], [621, 'tang'], [960, 'song'], [1127, 'dajin'], [1140, 'song'], [1141, 'dajin'], [1232, 'menggu_d']],
    city_xucheng: [[-286, 'chuguo'], [-223, 'qin'], [-209, 'zhangchu'], [-206, 'chuguo'], [-202, 'han_d'], [-196, 'han_d'], [220, 'caowei'], [466, 'tuoba'], [581, 'sui'], [621, 'tang'], [960, 'song'], [1129, 'dajin'], [1163, 'dajin']],
    city_yachen: [[12, 'luoma_diguo'], [486, 'falanji'], [962, 'wende'], [980, 'liege'], [1468, 'bogendigongguo'], [1477, 'habusibao']],
    city_yakesa: [[1616, 'suolun'], [1640, 'manzhou_d'], [1665, 'eluosi_diguo'], [1689, 'manzhou_d']],
    city_yalishanda: [[-550, 'aiji'], [-525, 'aqimeinide'], [-331, 'maqidun'], [-323, 'tuolemi'], [-30, 'luoma_diguo'], [270, 'paermila'], [272, 'luoma_diguo'], [395, 'baizanting'], [642, 'maidina'], [661, 'womaya'], [750, 'abasi'], [969, 'fatimids'], [1167, 'fatimids']],
    city_yancheng2: [[-202, 'han_d'], [220, 'caowei'], [581, 'sui'], [621, 'tang'], [786, 'huaixi'], [815, 'tang']],
    city_yangxian: [[-550, 'chuguo'], [-312, 'qin'], [-206, 'han_d'], [9, 'dixiang'], [25, 'chengjia'], [31, 'han_d'], [191, 'hanning'], [215, 'caowei'], [219, 'shu'], [263, 'caowei'], [265, 'dongjin'], [373, 'fushi'], [384, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [504, 'tuoba'], [535, 'nan_liang'], [552, 'yuwen'], [581, 'sui'], [618, 'tang'], [902, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [965, 'song'], [1236, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_yangzhou: [[-486, 'wu'], [-223, 'qin'], [-202, 'han_d'], [220, 'caowei'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [552, 'gaoqi_d'], [574, 'chen'], [579, 'yuwen'], [581, 'sui'], [620, 'tang'], [892, 'yangwu'], [937, 'nantang'], [958, 'hou_zhou'], [960, 'song'], [1276, 'yuan_d'], [1353, 'zhangshicheng'], [1357, 'ming_d'], [1645, 'manzhou_d']],
    city_yanmenguan: [[-300, 'zhao'], [-228, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [310, 'daiguo'], [376, 'fushi'], [386, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [620, 'tang'], [882, 'shatuo'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [979, 'song'], [1126, 'dajin'], [1213, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_yanqi: [[-550, 'yanqi']],
    city_yanran: [[-550, 'xiongnu'], [217, 'xianbei'], [330, 'rouran'], [487, 'gaoche'], [541, 'rouran'], [552, 'tujue'], [630, 'xueyantuo'], [646, 'tang'], [682, 'tujue'], [744, 'huihu'], [840, 'keerkezi'], [924, 'liao_d'], [1125, 'kereyid'], [1203, 'menggu_d'], [1260, 'helin_hanting'], [1264, 'yuan_d'], [1388, 'dada_ming'], [1500, 'kaerka'], [1691, 'manzhou_d']],   // GG第1批补
    city_yelusaleng: [[-550, 'jialedi'], [-539, 'aqimeinide'], [-332, 'maqidun'], [-301, 'tuolemi'], [-200, 'sailiugu'], [-164, 'xibolai'], [-37, 'luoma_gongheguo'], [-27, 'luoma_diguo']],
    city_yiling: [[-550, 'chuguo'], [-278, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [24, 'chengjia'], [35, 'han_d'], [190, 'jingzhou'], [208, 'caowei'], [209, 'sunwu_d'], [210, 'shu'], [219, 'sunwu_d'], [221, 'shu'], [222, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [588, 'sui'], [618, 'liang_shuofang'], [621, 'tang'], [907, 'qianshu'], [925, 'hou_tang'], [963, 'song'], [1275, 'yuan_d'], [1364, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_yinzhou: [[-214, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [304, 'han_zhao'], [319, 'hou_zhao'], [351, 'fushi'], [386, 'hou_qin'], [407, 'helian'], [431, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'liangshidu'], [628, 'tang'], [881, 'dangxiang'], [1069, 'song'], [1082, 'dangxiang'], [1097, 'song'], [1129, 'dajin'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_yisifahan: [[-550, 'aqimeinide'], [226, 'sashan'], [642, 'maidina'], [935, 'buyid'], [1008, 'kakuyids'], [1051, 'seljuq']],
    city_yongqiu: [[-403, 'wei'], [-242, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [23, 'han_d'], [195, 'caowei'], [265, 'dongjin'], [319, 'hou_zhao'], [320, 'dongjin'], [322, 'hou_zhao'], [351, 'dongjin'], [365, 'murong'], [370, 'fushi'], [384, 'dongjin']],
    city_yongzhou: [[-214, 'qin'], [-206, 'nanyue'], [-111, 'han_d'], [9, 'dixiang'], [29, 'han_d'], [210, 'sunwu_d'], [280, 'dongjin'], [318, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [621, 'tang'], [917, 'nanhan'], [971, 'song'], [1052, 'nongzhigao'], [1053, 'song'], [1277, 'yuan_d'], [1368, 'ming_d'], [1646, 'longwu'], [1651, 'manzhou_d']],   // GG第1批补
    city_york: [[71, 'luoma_diguo'], [500, 'subroman_britain'], [604, 'northumbria'], [866, 'weijing_york'], [954, 'yinggelan'], [1069, 'yinggelan']],
    city_yunzhongcheng: [[-300, 'zhao'], [-202, 'han_d'], [220, 'caowei'], [265, 'xianbei'], [315, 'daiguo'], [341, 'helian'], [391, 'tuoba'], [534, 'gaoqi_d'], [552, 'tujue'], [584, 'sui'], [617, 'liangshidu'], [628, 'tang'], [911, 'shatuo'], [916, 'liao_d'], [1123, 'dajin'], [1212, 'menggu_d'], [1260, 'yuan_d'], [1371, 'ming_d'], [1449, 'dada_ming'], [1510, 'tumed'], [1632, 'manzhou_d']],   // GG第1批补
    city_yutian2: [[-550, 'yuchi'], [50, 'shache'], [60, 'yuchi'], [61, 'yuchi']],
    city_zaoyang: [[-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [330, 'hou_zhao'], [332, 'dongjin'], [379, 'fushi'], [384, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [535, 'yuwen'], [581, 'sui'], [621, 'tang'], [906, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1273, 'yuan_d'], [1365, 'ming_d'], [1642, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_zaragoza: [[-550, 'arevaci'], [-179, 'luoma_gongheguo'], [-27, 'luoma_diguo']],
    city_zhangye: [[-550, 'dayueshi'], [-176, 'xiongnu'], [-121, 'han_d'], [-111, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [386, 'hou_liang_lv'], [397, 'juqu_d'], [439, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [766, 'tubo'], [850, 'guiyi'], [894, 'ganzhou_huihu'], [1028, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1372, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_zhaoge: [[-403, 'wei'], [-241, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [191, 'yuan_shao'], [200, 'caowei'], [265, 'dongjin'], [310, 'han_zhao'], [319, 'hou_zhao'], [351, 'dongjin'], [358, 'murong'], [370, 'fushi'], [384, 'dongjin'], [388, 'zhaiwei'], [392, 'murong'], [398, 'tuoba'], [399, 'murong'], [400, 'tuoba'], [416, 'dongjin'], [420, 'liusong'], [422, 'tuoba']],
    city_zhedi: [[-114, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [315, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [386, 'hou_qin'], [417, 'helian'], [430, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'xue_qin'], [618, 'tang'], [902, 'qi_li'], [914, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1129, 'dajin'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_zhending: [[-550, 'baidi'], [-406, 'wei'], [-380, 'zhongshan'], [-296, 'zhao'], [-228, 'qin'], [-209, 'zhao'], [-204, 'han_d'], [-200, 'zhao_han'], [-199, 'han_d'], [220, 'caowei'], [398, 'tuoba'], [581, 'sui'], [621, 'tang'], [756, 'da_yan'], [762, 'chengde'], [922, 'shatuo'], [936, 'hou_jin'], [941, 'chengde'], [942, 'hou_jin']],
    city_zhongshan: [[-202, 'han_d'], [384, 'murong'], [397, 'tuoba'], [581, 'sui'], [621, 'tang'], [879, 'yiwu_jun'], [929, 'shatuo']],
    city_ziwu: [[-206, 'han_d'], [221, 'shu'], [263, 'caowei'], [265, 'dongjin'], [302, 'chenghan'], [347, 'dongjin'], [373, 'fushi'], [384, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [504, 'tuoba'], [525, 'yuwen'], [581, 'sui'], [618, 'tang'], [902, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [965, 'song'], [1236, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_lulong_pass: [[-280, 'yan'], [-222, 'qin'], [-202, 'han_d'], [207, 'caowei'], [350, 'murong'], [581, 'sui'], [618, 'tang']],
    city_shoujiangcheng: [[-104, 'han_d'], [221, 'xianbei'], [330, 'rouran'], [386, 'tuoba'], [524, 'liuzhen'], [528, 'rouran'], [552, 'tujue'], [630, 'tang'], [682, 'tujue'], [708, 'tang'], [744, 'huihu'], [840, 'wujie_huihu'], [916, 'liao_d'], [1124, 'ongut'], [1204, 'menggu_d'], [1260, 'yuan_d'], [1388, 'dada_ming'], [1510, 'tumed'], [1635, 'manzhou_d']],   // GG第1批补
    city_guanglu_pass: [[-102, 'han_d'], [221, 'xianbei'], [359, 'helian'], [386, 'tuoba'], [524, 'liuzhen'], [528, 'rouran'], [552, 'tujue'], [585, 'sui'], [617, 'tujue'], [630, 'tang'], [682, 'tujue'], [708, 'tang'], [911, 'shatuo'], [916, 'liao_d'], [1123, 'dajin'], [1212, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1449, 'dada_ming'], [1510, 'tumed'], [1635, 'manzhou_d']],   // GG第1批补
    city_wusun_beisai: [[90, 'han_d']],
    city_tanggu: [[221, 'shu'], [263, 'caowei'], [265, 'dongjin'], [302, 'chenghan'], [347, 'dongjin'], [373, 'fushi'], [384, 'dongjin'], [405, 'qiaoshu'], [413, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [504, 'tuoba'], [535, 'nan_liang'], [552, 'yuwen'], [581, 'sui'], [618, 'tang'], [902, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [965, 'song'], [1236, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_liugu: [[640, 'tang']],
    city_fankou: [[208, 'sunwu_d'], [280, 'dongjin']],
    city_biliniusi_pass: [[-71, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete']],
    city_brenner_pass: [[-15, 'luoma_diguo']],
    // 2026-11-18 补马其顿、色雷斯、达达尼尔两岸罗马以后各代。马其顿诸城：前 168 年皮德纳后归罗马（李维 XLV.29）；前 42 年腓立比后东方归安东尼（阿庇安《内战史》V.3），前 30 年归屋大维；1204 年塞萨洛尼基王国（拉丁）；1224 年伊庇鲁斯取塞萨洛尼基；1246 年尼西亚收复；1383–1393 年奥斯曼陆续取塞雷斯、塞萨洛尼基、色萨利。色雷斯诸城：1354 年加里波利、1361–1363 年西色雷斯与阿德里安堡一带、1373 年扬博尔、1382 年索非亚归奥斯曼。阿波罗尼亚 1417 年随发罗拉归奥斯曼；莱姆诺斯 1464 年威尼斯、1479 年和约归奥斯曼
    // 普罗夫迪夫（菲利波波利斯）：前 341 年腓力二世取之（狄奥多罗斯 XVI.71）；约前 280 年复归色雷斯人；46 年色雷斯设行省；约 834 年保加利亚取之；971 年约翰一世收复；
    // 1204 年拉丁帝国菲利波波利斯公国；1230 年克洛科特尼察后归保加利亚第二帝国；1246 年尼西亚收复；1344 年拜占庭割让保加利亚；1363 年奥斯曼拉拉·沙辛取之
    city_plovdiv: [[-550, 'seleisi'], [-341, 'maqidun'], [-280, 'seleisi'], [46, 'luoma_diguo'], [395, 'baizanting'], [834, 'baojialiya'], [971, 'baizanting'], [1204, 'latin_empire'], [1230, 'baojialiya2'], [1246, 'baizanting'], [1344, 'baojialiya2'], [1363, 'osman']],
    // 格拉尼库斯、达斯基利翁：前 334 年归亚历山大（阿里安 I.17）；前 281 年库鲁佩迪安后归塞琉古；前 188 年阿帕米亚和约划归帕加马（李维 XXXVIII.39）；前 133 年归罗马；
    // 约 1300 年卡雷西侯国据之、1345 年并入奥斯曼（库内无卡雷西，取 1345）
    city_gelanikusi: [[-546, 'aqimeinide'], [-334, 'maqidun'], [-281, 'sailiugu'], [-188, 'pajiama'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1345, 'osman']],
    city_dasijiliweng: [[-546, 'aqimeinide'], [-334, 'maqidun'], [-281, 'sailiugu'], [-188, 'pajiama'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1345, 'osman']],
    // 萨索斯：前 491 年奉大流士令拆城墙臣服（希罗多德 VI.46–48）；前 478 年入提洛同盟；前 465 年叛、前 463 年降雅典（修昔底德 I.100–101）；前 404 年吕山德取之；
    // 前 375 年入第二次雅典同盟；喀罗尼亚后归马其顿；前 196 年弗拉米尼努斯宣布其自由（波利比乌斯 XVIII.44）；前 42 年后归安东尼；1455 年奥斯曼取之
    city_thasos: [[-550, 'thasos'], [-491, 'aqimeinide'], [-478, 'xila'], [-465, 'thasos'], [-463, 'xila'], [-404, 'lagoniya'], [-375, 'xila'], [-338, 'maqidun'], [-196, 'luoma_gongheguo'], [-42, 'antonians'], [-30, 'luoma_diguo'], [395, 'baizanting'], [1455, 'osman']],
    // 托罗尼：前 424 年布拉西达斯取之（修昔底德 IV.110–116）；前 422 年克里昂收复（V.2–3）；前 404 年归斯巴达；前 363 年提摩太收复；前 348 年腓力二世取卡尔基季基（狄奥多罗斯 XVI.53）
    city_torone: [[-478, 'xila'], [-424, 'lagoniya'], [-422, 'xila'], [-404, 'lagoniya'], [-363, 'xila'], [-348, 'maqidun'], [-168, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1204, 'latin_empire'], [1224, 'epirus_despotate'], [1246, 'baizanting'], [1383, 'osman']],
    // 羊河（色雷斯切索尼斯）：前 353 年雅典遣殖民（狄奥多罗斯 XVI.34）；喀罗尼亚后归马其顿；前 188 年阿帕米亚和约划归帕加马（李维 XXXVIII.39）；1354 年奥斯曼据加里波利
    city_yanghe: [[-478, 'xila'], [-405, 'lagoniya'], [-353, 'xila'], [-338, 'maqidun'], [-281, 'sailiugu'], [-188, 'pajiama'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1354, 'osman']],
    // 普里莱普：前 168 年后随马其顿归罗马；约 850 年鲍里斯一世时并入保加利亚；1018 年巴西尔二世收复；1334 年斯特凡·杜尚取之；1395 年马尔科死于罗维内后并入奥斯曼
    city_prilep: [[-168, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [850, 'baojialiya'], [1018, 'baizanting'], [1334, 'saierweiya'], [1395, 'osman']],
    // 2026-11-18 GG第1批补：原先只有主线战事改写、表里没有的据点（出处见 剧本模式/99_GG任务与交付/GG交付_据点历年归属补全_*）
    city_guikushan: [[1449, 'ming_d'], [1527, 'jingpozu'], [1752, 'konbaung']],
    city_longcheng: [[220, 'caowei'], [265, 'dongjin'], [316, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [386, 'hou_qin'], [418, 'helian'], [430, 'tuoba'], [581, 'sui'], [617, 'xue_qin'], [618, 'tang'], [763, 'tubo'], [849, 'tang'], [902, 'qi_li'], [915, 'qianshu'], [925, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_shu'], [955, 'hou_zhou'], [960, 'song'], [1128, 'dajin'], [1235, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],
    city_baoanjun: [[1129, 'dajin'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],
    city_ningwuguan: [[216, 'caowei'], [265, 'dongjin'], [310, 'daiguo'], [376, 'fushi'], [386, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [617, 'dingyang'], [620, 'tang'], [882, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [979, 'song'], [1126, 'dajin'], [1218, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],
    city_zhiguan: [[-205, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [24, 'han_d'], [189, 'caowei'], [265, 'dongjin'], [310, 'han_zhao'], [319, 'hou_zhao'], [350, 'ranwei_d'], [352, 'murong'], [370, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [576, 'yuwen'], [581, 'sui'], [619, 'wang_zheng'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [755, 'da_yan'], [759, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1221, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],
    city_dingkou: [[1275, 'yuan_d'], [1355, 'xushouhui'], [1364, 'ming_d'], [1644, 'dashun'], [1646, 'longwu'], [1650, 'manzhou_d']],
};
