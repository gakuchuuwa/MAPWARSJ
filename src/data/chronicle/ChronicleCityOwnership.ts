/**
 * 据点历年归属表（2026-11-13，AI 导演按史填写；范围：编年史第一段第 1 棒 → 第二段第 18 棒涉及地区）。
 * 编年史推演中，表内据点的归属以本表为准，不再按「在场武将」推算；
 * 编年史各场战斗按史载结果改写的归属（ChronicleDirector.setChronicleCityOwner）优先于同年及更早的表项。
 * 格式：[起始年, 势力]，按年升序。库内无对应势力者不填（如前 550 年的奇里乞亚王国）。
 */
export const CHRONICLE_CITY_OWNERSHIP: Readonly<Record<string, readonly (readonly [number, string])[]>> = {
    // 安善／帕萨尔加德：居鲁士本土；前 330 年亚历山大入波斯波利斯（阿里安 III.18）
    city_bosibolisi: [[-550, 'aqimeinide'], [-330, 'maqidun'], [-312, 'sailiugu'], [-140, 'ansxi'], [205, 'sashan'], [649, 'maidina'], [661, 'womaya'], [750, 'abasi'], [869, 'xisi'], [934, 'buyid'], [1062, 'seljuq'], [1224, 'huarazim'], [1231, 'menggu_d'], [1256, 'yilihanguo_d'], [1387, 'tiemuer'], [1469, 'aq_qoyunlu'], [1503, 'safawei_d'], [1751, 'zand_dynasty'], [1794, 'qiajia']],   // GG第4批补
    // 埃兰苏萨；前 539 年后归波斯（那波尼德编年史、居鲁士圆柱）；前 331 年降亚历山大（阿里安 III.16）
    city_susa: [[-550, 'ailan'], [-539, 'aqimeinide'], [-331, 'maqidun'], [-311, 'sailiugu'], [-140, 'ansxi'], [224, 'sashan'], [642, 'maidina'], [661, 'womaya'], [750, 'abasi'], [945, 'buyid'], [1055, 'seljuq'], [1195, 'abasi'], [1258, 'yilihanguo_d'], [1393, 'tiemuer'], [1469, 'aq_qoyunlu'], [1508, 'safawei_d'], [1751, 'zand_dynasty'], [1794, 'qiajia']],   // GG第4批补
    // 埃克巴坦那：米底王都，其后由编年史战事改写；前 330 年亚历山大入城（阿里安 III.19）
    city_hamadan: [[-550, 'midi'], [-549, 'aqimeinide'], [-330, 'maqidun'], [-311, 'sailiugu'], [-148, 'ansxi'], [224, 'sashan'], [642, 'maidina'], [661, 'womaya'], [750, 'abasi'], [935, 'buyid'], [1023, 'kakuyids'], [1042, 'seljuq'], [1194, 'huarazim'], [1231, 'menggu_d'], [1256, 'yilihanguo_d'], [1387, 'tiemuer'], [1469, 'aq_qoyunlu'], [1503, 'safawei_d'], [1751, 'zand_dynasty'], [1794, 'qiajia']],   // GG第4批补
    // 撒狄：吕底亚王都，其后由编年史战事改写；前 334 年守将米特莱尼斯献城（阿里安 I.17）
    city_sifaerde: [[-550, 'ldiya'], [-546, 'aqimeinide'], [-334, 'maqidun'], [-281, 'sailiugu'], [-188, 'pajiama'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1410, 'osman']],   // GG第4批补
    // 俄庇斯—西帕尔一带、巴比伦：新巴比伦（迦勒底）；前 331 年降亚历山大（阿里安 III.16）；前 312 年塞琉古复入巴比伦，塞琉古纪元始（狄奥多罗斯 XIX.91）
    city_bageda: [[-550, 'jialedi'], [-539, 'aqimeinide'], [-331, 'maqidun'], [-311, 'sailiugu'], [-141, 'ansxi'], [116, 'luoma_diguo'], [117, 'ansxi'], [226, 'sashan'], [637, 'maidina'], [661, 'womaya'], [750, 'abasi'], [1058, 'basasiri_jun'], [1060, 'abasi'], [1258, 'yilihanguo_d'], [1393, 'tiemuer'], [1469, 'aq_qoyunlu'], [1508, 'safawei_d'], [1534, 'osman']],   // GG第4批补
    city_babilun: [[-550, 'jialedi'], [-539, 'aqimeinide'], [-331, 'maqidun'], [-312, 'sailiugu'], [-141, 'ansxi'], [224, 'sashan'], [637, 'maidina'], [661, 'womaya'], [750, 'abasi'], [945, 'buyid'], [1055, 'seljuq'], [1194, 'abasi'], [1258, 'yilihanguo_d'], [1393, 'tiemuer'], [1469, 'aq_qoyunlu'], [1508, 'safawei_d'], [1534, 'osman']],   // GG第4批补
    // 加沙（卡迪提斯）：非利士城邦
    city_jiasa: [[-550, 'feilisidin'], [-301, 'tuolemi'], [-198, 'sailiugu'], [-96, 'hasmonean'], [-63, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [637, 'maidina'], [661, 'womaya'], [750, 'abasi'], [970, 'fatimids'], [1100, 'yelusalengwg'], [1187, 'ayoubu'], [1260, 'mamuluke'], [1516, 'osman']],   // GG第4批补
    // 孟菲斯：埃及第二十六王朝
    city_mengfeisi: [[-550, 'aiji'], [-332, 'maqidun'], [-323, 'tuolemi'], [-30, 'luoma_diguo'], [395, 'baizanting'], [641, 'maidina'], [661, 'womaya'], [750, 'abasi'], [969, 'fatimids'], [1171, 'ayoubu'], [1250, 'mamuluke'], [1517, 'osman']],   // GG第4批补
    // 佩鲁西姆：冈比西斯入埃及（希罗多德 III.10–13）；前 404 年阿米尔塔尤斯自立；前 343 年阿尔塔薛西斯三世复取；前 332 年降亚历山大；前 323 年托勒密受埃及
    city_peiluximu: [[-550, 'aiji'], [-525, 'aqimeinide'], [-404, 'aiji'], [-343, 'aqimeinide'], [-332, 'maqidun'], [-323, 'tuolemi'], [-30, 'luoma_diguo'], [395, 'baizanting'], [640, 'maidina'], [661, 'womaya'], [750, 'abasi'], [969, 'fatimids'], [1171, 'ayoubu'], [1250, 'mamuluke'], [1517, 'osman']], // GG第4批补｜GG开局全量补
    // 福西亚（据点克拉佐美奈）：伊奥尼亚城邦
    city_kelazuomeinai: [[-550, 'aiaoniya'], [-334, 'maqidun'], [-301, 'seleisi'], [-281, 'sailiugu'], [-188, 'pajiama'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1425, 'osman']],   // GG第4批补
    // 米利都：与居鲁士立约臣服（希罗多德 I.141、I.169）；前 499 年首倡起义（V.35–38）；前 494 年陷落（VI.18–20）；前 479 年米卡列战后伊奥尼亚复叛波斯（IX.104）
    city_miletus: [[-550, 'aiaoniya'], [-546, 'aqimeinide'], [-499, 'aiaoniya'], [-494, 'aqimeinide'], [-479, 'aiaoniya'], [-334, 'maqidun'], [-313, 'antigonid'], [-281, 'sailiugu'], [-188, 'pajiama'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1424, 'osman']],   // GG第4批补
    // 以弗所：克罗伊索斯首攻之城（I.26）；吕底亚亡后归波斯；伊奥尼亚起义；前 494 年复归波斯；前 479 年脱离波斯；前 386 年大王和约归波斯（色诺芬《希腊史》V.1.31）；前 334 年亚历山大至（阿里安 I.17）
    city_yifusuo: [[-550, 'ldiya'], [-546, 'aqimeinide'], [-499, 'aiaoniya'], [-494, 'aqimeinide'], [-479, 'aiaoniya'], [-438, 'xila'], [-412, 'lagoniya'], [-386, 'aqimeinide'], [-334, 'maqidun'], [-188, 'pajiama'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1425, 'osman']],   // GG第4批补
    // 纳克索斯：前 490 年达提斯焚其城（VI.96）；萨拉米斯之役倒向希腊（VIII.46）
    city_chimarros: [[-550, 'naxos'], [-490, 'aqimeinide'], [-479, 'naxos'], [-322, 'maqidun'], [-314, 'antigonid'], [-286, 'tuolemi'], [-200, 'rhodes'], [-146, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1207, 'kelite'], [1537, 'osman'], [1821, 'xilawangguo']],   // GG第4批补
    // 特洛阿德：吕底亚疆域，吕底亚亡后归波斯；前 386 年大王和约复归波斯；前 334 年亚历山大渡海（阿里安 I.11–12）
    city_teluoyi: [[-550, 'ldiya'], [-546, 'aqimeinide'], [-386, 'aqimeinide'], [-334, 'maqidun'], [-281, 'sailiugu'], [-188, 'pajiama'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1345, 'osman']],
    // 斯特鲁马河口（后之安菲波利斯）：色雷斯埃多尼人地；前 512 年梅加巴佐斯征服色雷斯（V.1–15）；
    // 前 465 年德拉贝斯库斯之败，雅典殖民尽没（修昔底德 I.100、IV.102）；前 424 年布拉西达斯取城（IV.103–106）；前 357 年腓力二世取城（狄奥多罗斯 XVI.8）
    city_anfeibolisi: [[-550, 'panshu'], [-512, 'aqimeinide'], [-465, 'seleisi'], [-424, 'lagoniya'], [-357, 'maqidun'], [-168, 'luoma_gongheguo'], [-42, 'antonians'], [-30, 'luoma_diguo'], [395, 'baizanting'], [1204, 'latin_empire'], [1224, 'epirus_despotate'], [1246, 'baizanting'], [1383, 'osman']],   // GG开局全量补
    // 拜占庭：前 512 年后欧塔涅斯取之（希罗多德 V.26）；前 476 年雅典逐帕萨尼亚斯，入提洛同盟（修昔底德 I.95、I.131）；
    // 前 411 年叛投斯巴达（VIII.80）；前 405 年羊河口后吕山德收之（色诺芬《希腊史》II.2.1–2）
    city_junshitandingbao: [[-550, 'panshu'], [-512, 'aqimeinide'], [-476, 'xila'], [-411, 'lagoniya'], [-405, 'lagoniya'], [-196, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1204, 'latin_empire'], [1261, 'baizanting'], [1453, 'osman']],   // GG开局全量补
    // 雅典：前 480 年薛西斯焚卫城（希罗多德 VIII.53）；前 403 年民主复辟（色诺芬《希腊史》II.4）；前 322 年克兰农战后马其顿驻军穆尼基亚（狄奥多罗斯 XVIII.18）
    // 前 480 年波斯占雅典在温泉关（夏）之后、萨拉米斯（秋）之前（希罗多德 VIII.50–55），整年粒度表达不了，
    // 改由萨拉米斯一场的 city 按史切换（ChronicleDirectorScript evt_0082），本表不再写 [-480, 波斯]
    city_yadian: [[-550, 'xila'], [-403, 'xila'], [-322, 'maqidun'], [-167, 'luoma_gongheguo'], [-146, 'luoma_gongheguo'], [-88, 'bendou_d'], [-86, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1205, 'yadian_gongguo'], [1456, 'osman'], [1821, 'xilawangguo']],   // GG第5批补｜1205 雅典公国（2026-11-18 主人核）
    // 底比斯：据点内卡尔基斯前 446 年为雅典所平，底比斯本城仍属维奥蒂亚（前 447 科罗尼亚后独立，修昔底德 I.113）；
    // 前 382 年福比达斯袭占卡德米亚（色诺芬《希腊史》V.2.25–31）
    city_thebes: [[-550, 'boootiya'], [-445, 'boootiya'], [-382, 'lagoniya'], [-167, 'luoma_gongheguo'], [-146, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1205, 'kelite'], [1470, 'osman']],   // GG第5批补
    // 叙拉古
    city_syracuse: [[-550, 'syracuse'], [-212, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'heruli'], [493, 'donggete'], [535, 'baizanting'], [878, 'aguelabu'], [909, 'fatimids'], [948, 'kalbids'], [1086, 'xixiliwangguo'], [1282, 'alagong'], [1479, 'xibanya'], [1713, 'safuyi'], [1720, 'habusibao'], [1735, 'panshu'], [1816, 'liangxixili'], [1860, 'yidali_wangguo']], // GG第5批补｜2026-11-18 无色段 panshu
    // 曼丁尼亚：前 385 年斯巴达析城为村；前 370 年复建，入阿卡迪亚同盟（色诺芬《希腊史》VI.5.3–6）
    city_mantinea: [[-700, 'mantinea'], [-550, 'mantinea'], [-370, 'arcadia'], [-234, 'achaea'], [-146, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1460, 'osman'], [1821, 'xilawangguo']], // GG第5批补｜GG开局全量补
    // 科林斯：据点内埃皮道鲁斯前 419 年遭围（修昔底德 V.53–56），科林斯本城属科林斯
    city_corinth: [[-750, 'corinth'], [-550, 'corinth'], [-418, 'corinth'], [-146, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1210, 'latin_empire'], [1267, 'anjou'], [1395, 'baizanting'], [1458, 'osman']], // GG第5批补｜GG开局全量补
    // 奥林索斯：前 479 年波斯将其城予卡尔基季基人（希罗多德 VIII.127）；据点内斯基奥内（前 421）、托罗尼与波提狄亚（前 363）入雅典，
    // 奥林索斯本城仍属卡尔基季基同盟（修昔底德 V.18；狄奥多罗斯 XV.81）
    city_aolinsuosi: [[-550, 'panshu'], [-479, 'chalkidike'], [-420, 'chalkidike'], [-362, 'chalkidike'], [-348, 'maqidun'], [-168, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1204, 'latin_empire'], [1224, 'epirus_despotate'], [1246, 'baizanting'], [1383, 'osman']],   // GG开局全量补

    // ── 中国 ──
    // 洛阳：周王城；前 256 年秦灭西周（《史记·周本纪》）
    // 据点内韩新城前 294 年为白起所拔，洛阳王城仍属周至前 256 年
    city_luoyang: [[-550, 'zhou'], [-293, 'zhou'], [-256, 'qin'], [-249, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [25, 'han_d'], [189, 'xiliangjun'], [196, 'caowei'], [265, 'dongjin'], [311, 'han_zhao'], [325, 'hou_zhao'], [351, 'dongjin'], [365, 'murong'], [370, 'fushi'], [384, 'dongjin'], [394, 'hou_qin'], [416, 'dongjin'], [420, 'liusong'], [422, 'tuoba'], [430, 'tuoba'], [534, 'yuwen'], [538, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [619, 'wang_zheng'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [755, 'da_yan'], [762, 'tang'], [907, 'hou_liang'], [923, 'shatuo'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1233, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1641, 'dashun'], [1644, 'manzhou_d']],   // GG第1批补
    // 咸阳（据点长安）：秦孝公迁都（《史记·秦本纪》）；前 206 年刘邦入关、还定三秦（《史记·高祖本纪》）
    city_changan: [[-550, 'qin'], [-350, 'qin'], [-206, 'han_d'], [-205, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [25, 'chimei'], [27, 'han_d'], [190, 'xiliangjun'], [198, 'han_d'], [211, 'caowei'], [265, 'dongjin'], [316, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [385, 'murong'], [386, 'hou_qin'], [417, 'dongjin'], [418, 'helian'], [426, 'tuoba'], [428, 'helian'], [430, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'tang'], [756, 'da_yan'], [757, 'tang'], [783, 'da_qin'], [784, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1128, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1231, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    // 新郑：韩灭郑徙都（《史记·韩世家》）；前 230 年秦灭韩
    city_xinzheng: [[-550, 'zhou'], [-375, 'han'], [-230, 'qin'], [-208, 'han'], [-205, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [25, 'han_d'], [196, 'caowei'], [265, 'dongjin'], [311, 'han_zhao'], [319, 'hou_zhao'], [351, 'dongjin'], [365, 'murong'], [370, 'fushi'], [384, 'dongjin'], [394, 'hou_qin'], [416, 'dongjin'], [420, 'liusong'], [423, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [617, 'wagang'], [619, 'wang_zheng'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1232, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    // 大梁：魏惠王徙都（《史记·魏世家》）；前 225 年王贲引河灌城
    city_bianliang: [[-550, 'zhou'], [-361, 'wei'], [-225, 'qin'], [-206, 'han_d'], [9, 'dixiang'], [23, 'han_d'], [190, 'caowei'], [265, 'dongjin'], [319, 'hou_zhao'], [320, 'dongjin'], [322, 'hou_zhao'], [351, 'dongjin'], [365, 'murong'], [370, 'fushi'], [384, 'dongjin'], [394, 'murong'], [399, 'hou_qin'], [416, 'dongjin'], [423, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [621, 'tang'], [883, 'hou_liang'], [923, 'shatuo'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1130, 'dajin'], [1233, 'menggu_d'], [1260, 'yuan_d'], [1358, 'hansong'], [1359, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    // 邯郸：赵敬侯徙都（《史记·赵世家》）
    city_handan: [[-550, 'jin'], [-403, 'zhao'], [-386, 'zhao'], [-228, 'qin'], [-209, 'zhao'], [-204, 'han_d'], [9, 'dixiang'], [23, 'wanglang_han'], [24, 'han_d'], [191, 'yuan_shao'], [204, 'caowei'], [220, 'caowei'], [265, 'dongjin'], [312, 'hou_zhao'], [352, 'murong'], [370, 'fushi'], [385, 'murong'], [398, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [617, 'douxia'], [621, 'handong'], [623, 'tang'], [907, 'hou_liang'], [915, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1213, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第2批补
    // 郢
    city_ying: [[-550, 'chuguo'], [-278, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [190, 'jingzhou'], [208, 'caowei'], [209, 'sunwu_d'], [210, 'shu'], [219, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [554, 'hou_liang'], [587, 'sui'], [618, 'liang_shuofang'], [621, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [928, 'yangwu'], [963, 'song'], [1275, 'yuan_d'], [1352, 'xushouhui'], [1364, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    // 临淄：前 284 年乐毅入临淄（《史记·乐毅列传》）；前 279 年田单复齐（《史记·田单列传》）
    city_linzi: [[-550, 'jiangqi'], [-386, 'qi'], [-284, 'yan'], [-279, 'qi'], [-221, 'qin'], [-209, 'qi'], [-203, 'han_d'], [9, 'dixiang'], [23, 'qi_zhangbu'], [29, 'han_d'], [193, 'yuan_shao'], [205, 'caowei'], [265, 'dongjin'], [323, 'hou_zhao'], [350, 'duanqi'], [356, 'murong'], [370, 'fushi'], [384, 'dongjin'], [399, 'murong'], [410, 'dongjin'], [420, 'liusong'], [469, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [621, 'tang'], [889, 'pinglu_wang'], [903, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1128, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1213, 'menggu_d'], [1260, 'yuan_d'], [1367, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    // 寿春：楚考烈王徙都（《史记·楚世家》）
    city_shouxian: [[-550, 'chuguo'], [-241, 'chuguo'], [-223, 'qin'], [-206, 'huainan'], [-203, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [193, 'zhongjia'], [200, 'caowei'], [265, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [500, 'tuoba'], [526, 'nan_liang'], [549, 'gaoqi_d'], [573, 'chen'], [579, 'yuwen'], [581, 'sui'], [619, 'tang'], [623, 'fusong'], [624, 'tang'], [892, 'yangwu'], [937, 'nantang'], [957, 'hou_zhou'], [960, 'song'], [1275, 'yuan_d'], [1351, 'hansong'], [1366, 'ming_d'], [1645, 'manzhou_d']], // GG第2批补｜GG开局全量补
    // 蓟
    city_beijing: [[-550, 'yan'], [-226, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [319, 'hou_zhao'], [350, 'murong'], [370, 'fushi'], [385, 'murong'], [399, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [619, 'tang'], [621, 'tang'], [755, 'da_yan'], [763, 'lulong'], [911, 'jieyan'], [913, 'shatuo'], [923, 'hou_tang'], [936, 'liao_d'], [1122, 'dajin'], [1215, 'menggu_d'], [1260, 'yuan_d'], [1271, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第2批补
    // 襄平：燕将秦开却东胡，置辽东郡（《史记·匈奴列传》）
    city_liaoyang: [[-550, 'panshu'], [-300, 'yan'], [-222, 'qin'], [-209, 'yan'], [-202, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [190, 'gongsun_d'], [238, 'caowei'], [265, 'dongjin'], [319, 'murong'], [370, 'fushi'], [385, 'murong'], [404, 'gaogouli'], [668, 'tang'], [818, 'bohai'], [919, 'liao_d'], [1116, 'dajin'], [1215, 'dongliao'], [1216, 'menggu_d'], [1260, 'yuan_d'], [1371, 'ming_d'], [1621, 'houjin'], [1636, 'manzhou_d']], // GG第2批补｜GG开局全量补
    // 晋阳：赵氏宗邑（《史记·赵世家》晋阳之围）
    city_taiyuan: [[-550, 'jin'], [-453, 'zhao'], [-247, 'qin'], [-205, 'han_d'], [206, 'caowei'], [265, 'dongjin'], [316, 'han_zhao'], [319, 'hou_zhao'], [352, 'murong'], [370, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [576, 'yuwen'], [581, 'sui'], [617, 'tang'], [883, 'shatuo'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [979, 'song'], [1126, 'dajin'], [1218, 'menggu_d'], [1260, 'yuan_d'], [1271, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第1批补｜GG开局全量补
    // 陈：楚顷襄王徙都（《史记·楚世家》）；前 223 年秦灭楚；前 208 年章邯破陈（《史记·陈涉世家》）
    city_huaiyang: [[-550, 'zhou'], [-278, 'chuguo'], [-223, 'qin'], [-208, 'qin'], [-206, 'chuguo'], [-202, 'han_d'], [9, 'dixiang'], [24, 'liuyong_liang'], [26, 'han_d'], [196, 'caowei'], [265, 'dongjin'], [311, 'han_zhao'], [319, 'hou_zhao'], [351, 'dongjin'], [365, 'murong'], [370, 'fushi'], [384, 'dongjin'], [420, 'liusong'], [467, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'wagang'], [619, 'wang_zheng'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1127, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1232, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    // 番禺：前 204 年赵佗自立南越（《史记·南越列传》）
    city_panyu: [[-550, 'panshu'], [-214, 'qin'], [-204, 'nanyue'], [-111, 'han_d'], [221, 'sunwu_d'], [226, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [622, 'tang'], [917, 'nanhan'], [971, 'song'], [1278, 'yuan_d'], [1368, 'ming_d'], [1646, 'longwu'], [1650, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_aidesa: [[-550, 'jialedi'], [-539, 'aqimeinide'], [-331, 'maqidun'], [-304, 'sailiugu'], [-132, 'aosiruowen'], [116, 'luoma_diguo'], [117, 'aosiruowen'], [214, 'luoma_diguo'], [395, 'baizanting'], [1404, 'aq_qoyunlu'], [1507, 'safawei_d'], [1516, 'osman']],   // GG第4批补
    city_ailiwen: [[-550, 'midi'], [-200, 'sailiugu'], [-66, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [54, 'armenia_arsacid'], [58, 'luoma_diguo'], [63, 'armenia_arsacid'], [114, 'luoma_diguo'], [117, 'armenia_arsacid'], [428, 'sashan'], [645, 'maidina'], [661, 'womaya'], [750, 'abasi'], [885, 'wulaertu'], [1045, 'baizanting'], [1064, 'seljuq'], [1201, 'gelujiya'], [1236, 'menggu_d'], [1256, 'yilihanguo_d'], [1386, 'tiemuer'], [1467, 'aq_qoyunlu'], [1501, 'safawei_d'], [1796, 'qiajia'], [1827, 'eluosi_diguo']], // GG第4批补｜GG开局全量补
    city_alepo: [[-550, 'jialedi'], [637, 'maidina'], [661, 'womaya'], [750, 'abasi'], [944, 'hamdanid'], [1015, 'fatimids'], [1086, 'seljuq'], [1128, 'antiaokegongguo'], [1183, 'ayoubu'], [1260, 'mamuluke'], [1516, 'osman']], // GG第4批补｜GG开局全量补
    city_amaxiya: [[-550, 'midi'], [-546, 'aqimeinide'], [-333, 'maqidun'], [-281, 'bendou_d'], [-63, 'luoma_gongheguo'], [-48, 'bosi_puluosi'], [-47, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1393, 'osman']], // GG第4批补｜GG开局全量补
    city_anbulajiya: [[-550, 'corinth'], [-338, 'maqidun'], [-295, 'yipilusi'], [-230, 'aitolia'], [-189, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1449, 'osman']],   // GG第5批补
    city_anding: [[-550, 'yiqu'], [-114, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [316, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [386, 'hou_qin'], [417, 'helian'], [428, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'xue_qin'], [618, 'tang'], [763, 'tubo'], [764, 'tang'], [887, 'qi_li'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1130, 'dajin'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_ani: [[-550, 'midi'], [387, 'sashan'], [645, 'maidina'], [661, 'womaya'], [750, 'abasi'], [885, 'wulaertu'], [1045, 'baizanting'], [1064, 'seljuq'], [1199, 'gelujiya'], [1236, 'menggu_d'], [1256, 'yilihanguo_d'], [1386, 'tiemuer'], [1467, 'aq_qoyunlu'], [1501, 'safawei_d'], [1534, 'osman']], // GG第4批补｜GG开局全量补
    city_anshicheng: [[-550, 'panshu'], [-108, 'han_d'], [190, 'gongsun_d'], [238, 'caowei'], [265, 'dongjin'], [319, 'murong'], [404, 'gaogouli'], [668, 'tang'], [818, 'bohai'], [926, 'liao_d'], [1116, 'dajin'], [1216, 'menggu_d'], [1260, 'yuan_d'], [1371, 'ming_d'], [1621, 'houjin'], [1636, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_antiejiya: [[-550, 'jialedi'], [-539, 'aqimeinide'], [-333, 'maqidun'], [-300, 'sailiugu'], [-64, 'luoma_gongheguo'], [-40, 'ansxi'], [-39, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [637, 'maidina'], [661, 'womaya'], [750, 'abasi'], [969, 'baizanting'], [1084, 'luomu'], [1098, 'antioch_principality'], [1268, 'mamuluke'], [1516, 'osman']],   // GG第4批补
    city_antiwali: [[-550, 'panshu'], [-168, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1185, 'saierweiya'], [1396, 'kelite'], [1479, 'osman'], [1571, 'osman']], // GG第5批补｜GG开局全量补
    city_anyang: [[-550, 'jin'], [-403, 'wei'], [-236, 'qin'], [-209, 'zhao'], [-204, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [191, 'yuan_shao'], [204, 'caowei'], [265, 'dongjin'], [313, 'han_zhao'], [319, 'hou_zhao'], [350, 'ranwei_d'], [352, 'murong'], [370, 'fushi'], [385, 'murong'], [398, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'douxia'], [621, 'tang'], [755, 'da_yan'], [762, 'tang'], [775, 'tianxiong'], [915, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1220, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第2批补
    city_aoshen: [[-550, 'panshu'], [-170, 'dayuan'], [460, 'yada'], [500, 'fergana_aleda'], [756, 'geluolu'], [819, 'saman'], [992, 'kala'], [1141, 'xiliao'], [1210, 'huarazim'], [1218, 'menggu_d'], [1269, 'ogedei'], [1347, 'dongchahatai'], [1370, 'tiemuer'], [1504, 'an'], [1599, 'kazakh'], [1630, 'khoja'], [1709, 'kokand']], // GG第3批补｜GG开局全量补
    city_chios: [[-550, 'aiaoniya'], [-546, 'aqimeinide'], [-479, 'xila'], [-332, 'maqidun'], [-314, 'antigonid'], [-301, 'seleisi'], [-281, 'sailiugu'], [-188, 'pajiama'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1346, 'kelimiya'], [1566, 'osman']], // GG第4批补｜GG开局全量补
    // 莱姆诺斯：拉米亚战争后归马其顿势力；前 166 年罗马还给雅典（波利比乌斯 XXX.20）；1456 年奥斯曼取之；1464 年威尼斯；1479 年和约归奥斯曼
    city_lemnos: [[-550, 'panshu'], [-512, 'aqimeinide'], [-479, 'xila'], [-322, 'maqidun'], [-166, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1456, 'osman'], [1464, 'kelite'], [1479, 'osman']],   // GG开局全量补
    city_kefalonia: [[-550, 'panshu'], [-189, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1357, 'epirus_despotate'], [1479, 'osman'], [1500, 'kelite'], [1797, 'gaolu'], [1800, 'panshu'], [1809, 'buliedian'], [1864, 'xilawangguo']], // GG第5批补｜1809 英属（2026-11-18 主人核）｜2026-11-18 无色段 panshu｜GG开局全量补
    city_apollonia_illyria: [[-550, 'panshu'], [-229, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1417, 'osman']],   // GG开局全量补
    city_colossae: [[-550, 'ldiya'], [-546, 'aqimeinide'], [-334, 'maqidun'], [-188, 'pajiama'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1429, 'osman']], // GG第4批补｜GG开局全量补
    city_skiathos: [[-550, 'panshu'], [-479, 'xila'], [-338, 'maqidun'], [-167, 'luoma_gongheguo'], [-146, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1207, 'kelite'], [1538, 'osman'], [1821, 'xilawangguo']], // GG第5批补｜GG开局全量补
    city_patras: [[-550, 'panshu'], [-146, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1458, 'osman'], [1821, 'xilawangguo']], // GG第5批补｜GG开局全量补
    city_zakynthos: [[-550, 'panshu'], [-191, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1357, 'epirus_despotate'], [1479, 'osman'], [1484, 'kelite'], [1797, 'gaolu'], [1800, 'panshu'], [1809, 'buliedian'], [1864, 'xilawangguo']], // GG第5批补｜1809 英属（2026-11-18 主人核）｜2026-11-18 无色段 panshu｜GG开局全量补
    city_kabyle: [[-550, 'panshu'], [-341, 'maqidun'], [-280, 'seleisi'], [46, 'luoma_diguo'], [395, 'baizanting'], [681, 'baojialiya'], [971, 'baizanting'], [1195, 'baojialiya2'], [1373, 'osman']],   // GG开局全量补
    city_al_arish: [[-550, 'aiji'], [-332, 'maqidun'], [-305, 'tuolemi'], [-30, 'luoma_diguo'], [395, 'baizanting'], [640, 'maidina'], [661, 'womaya'], [750, 'abasi'], [969, 'fatimids'], [1171, 'ayoubu'], [1250, 'mamuluke'], [1517, 'osman']], // GG第4批补｜GG开局全量补
    city_magnesia_sipylum: [[-550, 'ldiya'], [-546, 'aqimeinide'], [-334, 'maqidun'], [-190, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1410, 'osman']], // GG第4批补｜GG开局全量补
    city_kaunos: [[-550, 'lycia'], [-546, 'aqimeinide'], [-334, 'maqidun'], [-197, 'rhodes'], [-129, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1424, 'osman']], // GG第4批补｜GG开局全量补
    // 佩林索斯：喀罗尼亚后归马其顿势力；前 196 年罗马令腓力五世撤出佩林索斯（波利比乌斯 XVIII.44）；1204 年拉丁帝国；1235 年尼西亚收复；1361 年前后归奥斯曼
    city_perinthus: [[-550, 'panshu'], [-513, 'aqimeinide'], [-478, 'xila'], [-338, 'maqidun'], [-196, 'luoma_gongheguo'], [-46, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1204, 'latin_empire'], [1235, 'baizanting'], [1361, 'osman']],   // GG开局全量补
    city_phaselis: [[-550, 'lycia'], [-546, 'aqimeinide'], [-469, 'xila'], [-334, 'maqidun'], [-167, 'lycia'], [-77, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1423, 'osman']], // GG第4批补｜GG开局全量补
    city_ikaria: [[-550, 'aiaoniya'], [-546, 'aqimeinide'], [-478, 'xila'], [-332, 'maqidun'], [-314, 'antigonid'], [-281, 'tuolemi'], [-188, 'pajiama'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1346, 'kelimiya'], [1481, 'maerta_qishi'], [1522, 'osman']], // GG第4批补｜GG开局全量补
    city_kythnos: [[-550, 'panshu'], [-478, 'xila'], [-322, 'maqidun'], [-314, 'antigonid'], [-286, 'tuolemi'], [-200, 'rhodes'], [-146, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1207, 'kelite'], [1537, 'osman'], [1821, 'xilawangguo']], // GG第5批补｜GG开局全量补
    // 皮洛斯：前 425 年雅典据之（修昔底德 IV.3–41）；前 409 年斯巴达收复（狄奥多罗斯 XIII.64）；前 369 年伊巴密浓达复建美塞尼亚（狄奥多罗斯 XV.66）；
    // 1423 年威尼斯据纳瓦里诺；1500 年奥斯曼取之；1686 年莫罗西尼复取；1715 年奥斯曼收回；1828 年法军入摩里亚后归希腊
    city_pylos: [[-550, 'lagoniya'], [-425, 'xila'], [-409, 'lagoniya'], [-369, 'messenia'], [-146, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1423, 'kelite'], [1500, 'osman'], [1686, 'kelite'], [1715, 'osman'], [1828, 'xilawangguo']],   // GG开局全量补
    city_dion: [[-550, 'maqidun'], [-420, 'maqidun'], [-168, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1204, 'latin_empire'], [1224, 'epirus_despotate'], [1246, 'baizanting'], [1387, 'osman']],   // GG开局全量补
    city_marathus: [[-550, 'kanan'], [-539, 'aqimeinide'], [-333, 'maqidun'], [-301, 'sailiugu'], [-64, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [638, 'maidina'], [661, 'womaya'], [750, 'abasi'], [975, 'baizanting'], [1152, 'shengdian_qishi'], [1291, 'mamuluke'], [1516, 'osman']], // GG第4批补｜GG开局全量补
    city_synnada: [[-550, 'ldiya'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1429, 'osman']], // GG第4批补｜GG开局全量补
    city_arcadiopolis: [[-550, 'panshu'], [400, 'baizanting'], [813, 'baojialiya'], [814, 'baizanting'], [1363, 'osman']],   // GG开局全量补
    city_amorium: [[-550, 'ldiya'], [-25, 'luoma_diguo'], [395, 'baizanting'], [838, 'abasi'], [840, 'baizanting'], [1429, 'osman']], // GG第4批补｜GG开局全量补
    city_baalbek: [[-550, 'jialedi'], [-64, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [637, 'maidina'], [661, 'womaya'], [750, 'abasi'], [970, 'fatimids'], [1076, 'seljuq'], [1104, 'bulidi'], [1139, 'antiaokegongguo'], [1174, 'ayoubu'], [1260, 'mamuluke'], [1516, 'osman']], // GG第4批补｜GG开局全量补
    city_apamea: [[-550, 'jialedi'], [-300, 'sailiugu'], [-221, 'sailiugu'], [-64, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [638, 'maidina'], [661, 'womaya'], [750, 'abasi'], [944, 'hamdanid'], [1004, 'fatimids'], [1086, 'seljuq'], [1106, 'antioch_principality'], [1149, 'antiaokegongguo'], [1176, 'ayoubu'], [1260, 'mamuluke'], [1516, 'osman']], // GG第4批补｜GG开局全量补
    city_maras: [[-550, 'jialedi'], [-64, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [638, 'maidina'], [661, 'womaya'], [750, 'abasi'], [944, 'hamdanid'], [962, 'baizanting'], [1298, 'mamuluke'], [1515, 'osman']], // GG第4批补｜GG开局全量补
    city_baja: [[-550, 'panshu'], [1308, 'mazhaer'], [1526, 'mazhaer'], [1687, 'habusibao']], // GG第5批补｜GG开局全量补
    city_contrebia: [[-550, 'panshu'], [-181, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete'], [714, 'womaya'], [756, 'hou_womaya'], [1110, 'mulabite'], [1118, 'alagong'], [1479, 'xibanya']], // GG第5批补｜GG开局全量补
    city_detmold: [[-550, 'panshu'], [783, 'falanji'], [889, 'wende'], [1500, 'habusibao'], [1805, 'panshu']], // GG第5批补｜2026-11-18 无色段 panshu｜GG开局全量补
    city_autun: [[-550, 'panshu'], [-15, 'luoma_diguo'], [457, 'bogendi_wangguo'], [486, 'falanji'], [987, 'gaolu'], [1032, 'bogendigongguo'], [1477, 'gaolu']], // GG第5批补｜GG开局全量补
    city_wurzburg: [[-550, 'panshu'], [704, 'falanji'], [919, 'wende'], [1803, 'bafaliya']], // GG第5批补｜GG开局全量补
    city_lincoln: [[-550, 'panshu'], [60, 'luoma_diguo'], [477, 'subroman_britain'], [585, 'northumbria'], [679, 'maixiya'], [866, 'weijing_york'], [877, 'danmai'], [918, 'wessex'], [927, 'yinggelan'], [1707, 'buliedian']], // GG第5批补｜GG开局全量补
    city_cherbourg: [[-550, 'panshu'], [933, 'gaolu'], [1418, 'yinggelan'], [1450, 'gaolu']],   // GG开局全量补
    city_amiens: [[-550, 'panshu'], [-50, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [457, 'soissons'], [486, 'falanji'], [987, 'gaolu']], // GG第5批补｜GG开局全量补
    city_catania: [[-700, 'chalcis'], [-550, 'panshu'], [-338, 'syracuse'], [-263, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'heruli'], [493, 'donggete'], [535, 'baizanting'], [1071, 'xixiliwangguo'], [1282, 'alagong'], [1479, 'xibanya'], [1713, 'safuyi'], [1720, 'habusibao'], [1735, 'panshu'], [1816, 'liangxixili'], [1860, 'yidali_wangguo']], // GG第5批补｜2026-11-18 无色段 panshu｜GG开局全量补
    city_certima: [[-550, 'panshu'], [-179, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete'], [714, 'womaya'], [756, 'hou_womaya'], [1110, 'mulabite'], [1120, 'alagong'], [1479, 'xibanya']], // GG第5批补｜GG开局全量补
    city_ocilis: [[-550, 'panshu'], [-153, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete'], [712, 'womaya'], [756, 'hou_womaya'], [1031, 'taifa_toledo'], [1086, 'mulabite'], [1124, 'kasidiliya'], [1479, 'xibanya']], // GG第5批补｜GG开局全量补
    city_talavera: [[-550, 'panshu'], [-181, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete'], [712, 'womaya'], [756, 'hou_womaya'], [1031, 'taifa_toledo'], [1085, 'kasidiliya'], [1479, 'xibanya']], // GG第5批补｜GG开局全量补
    city_sicca: [[-550, 'buni'], [-201, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [439, 'wangdaer'], [534, 'baizanting'], [698, 'womaya'], [761, 'abasi'], [800, 'aguelabu'], [909, 'fatimids'], [972, 'zirids'], [1159, 'muwaxide'], [1229, 'hafsids'], [1574, 'osman']], // GG第4批补｜GG开局全量补
    city_ruspina: [[-550, 'buni'], [-146, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [439, 'wangdaer'], [534, 'baizanting'], [698, 'womaya'], [761, 'abasi'], [800, 'aguelabu'], [909, 'fatimids'], [972, 'zirids'], [1148, 'xixiliwangguo'], [1160, 'muwaxide'], [1229, 'hafsids'], [1574, 'osman']], // GG第4批补｜GG开局全量补
    city_obulco: [[-550, 'panshu'], [-206, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete'], [711, 'womaya'], [756, 'hou_womaya'], [1091, 'mulabite'], [1148, 'muwaxide'], [1236, 'kasidiliya'], [1479, 'xibanya']], // GG第5批补｜GG开局全量补
    city_brescia: [[-550, 'panshu'], [-196, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'heruli'], [493, 'donggete'], [553, 'baizanting'], [568, 'lunbadi'], [774, 'falanji'], [962, 'wende'], [1167, 'lombard_league'], [1395, 'milan_duchy'], [1426, 'kelite'], [1797, 'gaolu'], [1815, 'habusibao'], [1859, 'yidali_wangguo']], // GG第5批补｜GG开局全量补
    city_trento: [[-550, 'panshu'], [-27, 'luoma_diguo'], [476, 'heruli'], [493, 'donggete'], [553, 'baizanting'], [568, 'lunbadi'], [774, 'falanji'], [952, 'bafaliya'], [1363, 'habusibao'], [1805, 'bafaliya'], [1810, 'gaolu'], [1814, 'habusibao']], // GG第5批补｜1815→1814（2026-11-18 主人核）｜GG开局全量补
    city_bolzano: [[-550, 'panshu'], [-15, 'luoma_diguo'], [476, 'heruli'], [493, 'donggete'], [553, 'baizanting'], [568, 'lunbadi'], [774, 'falanji'], [952, 'bafaliya'], [1363, 'habusibao'], [1805, 'bafaliya'], [1810, 'gaolu'], [1814, 'habusibao']], // GG第5批补｜GG开局全量补
    city_ilerda: [[-550, 'panshu'], [-27, 'luoma_diguo'], [476, 'xigete'], [714, 'womaya'], [756, 'hou_womaya'], [1110, 'mulabite'], [1149, 'alagong'], [1479, 'xibanya']], // 2026-11-18 凯撒内战据点：战事改写归罗马共和国，前 27 年转帝国｜GG第5批补｜GG开局全量补
    city_tarraco: [[-550, 'panshu'], [-27, 'luoma_diguo'], [476, 'xigete'], [714, 'womaya'], [756, 'hou_womaya'], [1031, 'jiatailuoniya'], [1137, 'alagong'], [1479, 'xibanya']], // 2026-11-18 凯撒内战据点：战事改写归罗马共和国，前 27 年转帝国｜GG第5批补｜GG开局全量补
    // 迪拉基乌姆：前 48 年法萨卢斯后凯撒收之（凯撒《内战记》III.102）；1205 年威尼斯；1213 年伊庇鲁斯；1272 年安茹阿尔巴尼亚王国；1392 年威尼斯（1467 年主线写成莱什同盟，1468 年斯坎德培死后仍归威尼斯）；1501 年奥斯曼
    city_dyrrachium: [[-550, 'panshu'], [-47, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1205, 'kelite'], [1213, 'epirus_despotate'], [1272, 'anjou'], [1392, 'kelite'], [1468, 'kelite'], [1501, 'osman']], // 2026-11-18 凯撒内战据点：战事改写归罗马共和国，前 27 年转帝国｜GG开局全量补
    city_salona: [[-550, 'panshu'], [-78, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [480, 'heruli'], [493, 'donggete'], [535, 'baizanting'], [1420, 'kelite'], [1797, 'habusibao'], [1806, 'gaolu'], [1814, 'habusibao']], // GG第5批补｜GG开局全量补
    city_ancona: [[-550, 'panshu'], [-268, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'heruli'], [493, 'donggete'], [552, 'baizanting'], [774, 'jiaohuangguo'], [1532, 'jiaohuangguo']], // GG第5批补｜GG开局全量补
    city_bologna: [[-550, 'panshu'], [-189, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'heruli'], [493, 'donggete'], [553, 'baizanting'], [728, 'lunbadi'], [774, 'falanji'], [962, 'wende'], [1167, 'lombard_league'], [1278, 'jiaohuangguo'], [1506, 'jiaohuangguo']], // GG第5批补｜GG开局全量补
    city_piacenza: [[-550, 'panshu'], [-218, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'heruli'], [493, 'donggete'], [553, 'baizanting'], [568, 'lunbadi'], [774, 'falanji'], [962, 'wende'], [1167, 'lombard_league'], [1395, 'milan_duchy'], [1512, 'jiaohuangguo'], [1545, 'panshu'], [1859, 'yidali_wangguo']], // GG第5批补｜2026-11-18 无色段 panshu｜GG开局全量补
    city_emona: [[-550, 'panshu'], [14, 'luoma_diguo'], [476, 'heruli'], [493, 'donggete'], [553, 'baizanting'], [568, 'lunbadi'], [774, 'falanji'], [952, 'bafaliya'], [1270, 'boximiya'], [1276, 'habusibao'], [1335, 'habusibao'], [1809, 'gaolu'], [1814, 'habusibao']], // GG第5批补｜GG开局全量补
    city_segusio: [[-550, 'panshu'], [-15, 'luoma_diguo'], [476, 'heruli'], [493, 'donggete'], [553, 'baizanting'], [568, 'lunbadi'], [773, 'falanji'], [1046, 'safuyi'], [1860, 'yidali_wangguo']], // GG第5批补｜GG开局全量补
    city_havelberg: [[-550, 'panshu'], [948, 'hansa'], [1500, 'hansa']],   // GG开局全量补
    city_passau: [[-550, 'panshu'], [100, 'luoma_diguo'], [476, 'heruli'], [493, 'donggete'], [555, 'bafaliya'], [739, 'falanji'], [889, 'bafaliya'], [1803, 'habusibao'], [1805, 'bafaliya']], // GG第5批补｜GG开局全量补
    city_lorch: [[-550, 'panshu'], [190, 'luoma_diguo'], [476, 'heruli'], [555, 'bafaliya'], [791, 'falanji'], [889, 'bafaliya'], [1251, 'boximiya'], [1278, 'habusibao']], // GG第5批补｜GG开局全量补
    city_girona: [[-550, 'panshu'], [-79, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete'], [714, 'womaya'], [756, 'hou_womaya'], [785, 'falanji'], [878, 'jiatailuoniya'], [1137, 'alagong'], [1479, 'xibanya']], // GG第5批补｜GG开局全量补
    city_cheb: [[-550, 'panshu'], [1061, 'boximiya'], [1322, 'boximiya']],   // GG开局全量补
    city_ribe: [[-550, 'panshu'], [705, 'danmai']],   // GG开局全量补
    city_ulm: [[-550, 'panshu'], [854, 'falanji'], [909, 'shiwaben'], [1273, 'habusibao'], [1803, 'bafaliya']], // GG第5批补｜GG开局全量补
    city_troia: [[-550, 'panshu'], [1019, 'baizanting'], [1073, 'xixiliwangguo'], [1266, 'anjou'], [1442, 'alagong'], [1504, 'xibanya'], [1707, 'habusibao'], [1734, 'panshu'], [1806, 'gaolu'], [1815, 'panshu'], [1816, 'liangxixili'], [1860, 'yidali_wangguo']], // GG第5批补｜2026-11-18 无色段 panshu｜GG开局全量补
    city_mileto: [[-550, 'panshu'], [1059, 'xixiliwangguo'], [1266, 'anjou'], [1442, 'alagong'], [1504, 'xibanya'], [1707, 'habusibao'], [1734, 'panshu'], [1806, 'gaolu'], [1815, 'panshu'], [1816, 'liangxixili'], [1860, 'yidali_wangguo']], // GG第5批补｜2026-11-18 无色段 panshu｜GG开局全量补
    city_oslo: [[-550, 'panshu'], [1040, 'nuowei'], [1319, 'ruidian_si'], [1397, 'danmai']], // GG第5批补｜GG开局全量补
    city_pevensey: [[-550, 'panshu'], [290, 'luoma_diguo'], [477, 'subroman_britain'], [491, 'yinggelan'], [685, 'wessex'], [927, 'yinggelan'], [1707, 'buliedian']], // GG第5批补｜GG开局全量补
    city_stamford: [[-550, 'panshu'], [877, 'danmai'], [918, 'wessex'], [927, 'yinggelan'], [1707, 'buliedian']], // GG第5批补｜GG开局全量补
    city_ipswich: [[-550, 'panshu'], [620, 'east_anglia'], [917, 'wessex'], [927, 'yinggelan'], [1707, 'buliedian']], // GG第5批补｜GG开局全量补
    city_carhaix: [[-550, 'panshu'], [14, 'luoma_diguo'], [477, 'keernuwaye'], [500, 'falanji'], [851, 'bulietani'], [1532, 'gaolu']], // GG第5批补｜GG开局全量补
    city_bergerac: [[-550, 'panshu'], [1080, 'gaolu'], [1345, 'yinggelan'], [1450, 'gaolu']],   // GG开局全量补
    city_saint_jean_dangely: [[-550, 'panshu'], [817, 'falanji'], [888, 'aquidan'], [1351, 'gaolu']], // GG第5批补｜GG开局全量补
    city_limoges: [[-550, 'panshu'], [-10, 'luoma_diguo'], [476, 'xigete'], [500, 'falanji'], [602, 'aquidan'], [1371, 'gaolu']], // GG第5批补｜GG开局全量补
    city_avranches: [[-550, 'panshu'], [-50, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [457, 'soissons'], [486, 'falanji'], [867, 'bulietani'], [933, 'normandy'], [1204, 'gaolu']], // GG第5批补｜GG开局全量补
    city_argentan: [[-550, 'panshu'], [1000, 'gaolu'], [1417, 'yinggelan'], [1449, 'gaolu']],   // GG开局全量补
    city_namur: [[-550, 'panshu'], [900, 'bulabante'], [959, 'lorraine'], [1183, 'bulabante'], [1429, 'bogendigongguo'], [1482, 'habusibao'], [1795, 'gaolu'], [1815, 'panshu']], // GG第5批补｜2026-11-18 无色段 panshu｜GG开局全量补
    city_lausanne: [[-550, 'panshu'], [-15, 'luoma_diguo'], [443, 'bogendi_wangguo'], [534, 'falanji'], [888, 'arelat'], [1032, 'wende'], [1260, 'safuyi'], [1536, 'ruishi']], // GG第5批补｜GG开局全量补
    city_langres: [[-550, 'panshu'], [-50, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [457, 'bogendi_wangguo'], [486, 'falanji'], [987, 'gaolu']], // GG第5批补｜GG开局全量补
    city_neufchateau: [[-550, 'panshu'], [1094, 'gaolu']],   // GG开局全量补
    city_cuneo: [[-550, 'panshu'], [1198, 'safuyi']],   // GG开局全量补
    city_vercelli: [[-550, 'panshu'], [-101, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'heruli'], [493, 'donggete'], [553, 'baizanting'], [568, 'lunbadi'], [774, 'falanji'], [962, 'wende'], [1167, 'lombard_league'], [1395, 'milan_duchy'], [1427, 'safuyi']], // GG第5批补｜GG开局全量补
    city_osijek: [[-550, 'panshu'], [131, 'luoma_diguo'], [473, 'gepids'], [488, 'donggete'], [536, 'gepids'], [567, 'awaer'], [796, 'falanji'], [827, 'baojialiya'], [896, 'mazhaer'], [1102, 'mazhaer'], [1526, 'mazhaer'], [1687, 'habusibao']], // GG第5批补｜GG开局全量补
    city_gyor: [[-550, 'panshu'], [100, 'luoma_diguo'], [476, 'donggete'], [526, 'lunbadi'], [568, 'awaer'], [791, 'falanji'], [889, 'damolaweiya'], [900, 'mazhaer'], [1009, 'mazhaer']], // GG第5批补｜GG开局全量补
    city_sopron: [[-550, 'panshu'], [100, 'luoma_diguo'], [476, 'donggete'], [526, 'lunbadi'], [568, 'awaer'], [796, 'falanji'], [889, 'bafaliya'], [900, 'mazhaer'], [1000, 'mazhaer']], // GG第5批补｜GG开局全量补
    city_kormend: [[-550, 'panshu'], [1244, 'mazhaer']],   // GG开局全量补
    city_szekesfehervar: [[-550, 'panshu'], [972, 'mazhaer'], [1543, 'mazhaer'], [1688, 'habusibao']], // GG第5批补｜GG开局全量补
    city_szigetvar: [[-550, 'panshu'], [1420, 'mazhaer'], [1566, 'mazhaer'], [1689, 'habusibao']], // GG第5批补｜GG开局全量补
    city_sirmium: [[-550, 'panshu'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1180, 'mazhaer'], [1526, 'mazhaer']],   // GG开局全量补
    city_krusevac: [[-550, 'panshu'], [1371, 'saierweiya'], [1455, 'osman']], // GG第5批补｜GG开局全量补
    city_nikopolis: [[-550, 'panshu'], [629, 'baizanting'], [681, 'baojialiya'], [1018, 'baizanting'], [1185, 'baojialiya2'], [1396, 'osman']], // GG第5批补｜GG开局全量补
    city_drobeta: [[-550, 'panshu'], [103, 'luoma_diguo'], [473, 'gepids'], [567, 'awaer'], [681, 'baojialiya'], [1018, 'baizanting'], [1233, 'mazhaer'], [1330, 'walajiyia']], // GG第5批补｜GG开局全量补
    city_viminacium: [[-550, 'panshu'], [86, 'luoma_diguo'], [395, 'baizanting'], [1459, 'osman']], // GG第5批补｜GG开局全量补
    city_madjar: [[-550, 'sijitai'], [1250, 'jinzhang'], [1502, 'salai'], [1634, 'tuerhute'], [1771, 'eluosi_diguo']], // GG第4批补｜GG开局全量补
    city_kolomna: [[-550, 'panshu'], [1177, 'eluosi_diguo']],   // GG开局全量补
    city_bolghar: [[-550, 'panshu'], [900, 'baojiaer'], [1236, 'jinzhang'], [1552, 'eluosi_diguo']], // GG第4批补｜GG开局全量补
    city_czerwinsk: [[-550, 'panshu'], [1155, 'bolan'], [1815, 'eluosi_diguo']], // GG第5批补｜GG开局全量补
    city_lidzbark: [[-550, 'panshu'], [1301, 'bolan']], // GG第5批补｜GG开局全量补
    city_buzau: [[-550, 'panshu'], [1091, 'kuman_oleshky'], [1241, 'jinzhang'], [1290, 'walajiyia'], [1431, 'walajiyia']], // GG第4批补｜GG开局全量补
    city_barlad: [[-550, 'panshu'], [1091, 'kuman_oleshky'], [1134, 'jialixiya'], [1160, 'kuman_oleshky'], [1241, 'jinzhang'], [1359, 'moerdaweiya']], // GG第4批补｜GG开局全量补
    city_lugoj: [[-550, 'panshu'], [1334, 'mazhaer'], [1552, 'mazhaer'], [1718, 'habusibao']], // GG第5批补｜GG开局全量补
    city_kolomyia: [[-550, 'panshu'], [1241, 'bolan'], [1772, 'habusibao']], // GG第4批补｜GG开局全量补
    city_mikytin_rih: [[-550, 'sijitai'], [1639, 'bolan'], [1648, 'gesake'], [1775, 'eluosi_diguo']], // GG第4批补｜GG开局全量补
    city_bila_tserkva: [[-550, 'sijitai'], [1032, 'bolan'], [1362, 'litaowan'], [1569, 'bolan'], [1793, 'eluosi_diguo']],   // GG开局全量补
    city_khmilnyk: [[-550, 'panshu'], [1362, 'litaowan'], [1569, 'bolan'], [1793, 'eluosi_diguo']],   // GG开局全量补
    city_zbarazh: [[-550, 'panshu'], [1211, 'bolan'], [1349, 'litaowan'], [1569, 'bolan'], [1772, 'habusibao'], [1809, 'eluosi_diguo'], [1815, 'habusibao']], // GG第4批补｜GG开局全量补
    city_brody: [[-550, 'panshu'], [1084, 'bolan'], [1569, 'bolan'], [1772, 'habusibao']], // GG第4批补｜GG开局全量补
    city_uralsk: [[-550, 'panshu'], [1584, 'eluosi_diguo']],   // GG开局全量补
    city_nakhshab: [[-550, 'sogdian'], [-329, 'maqidun'], [-312, 'sailiugu'], [-250, 'bactria'], [-130, 'sogdian'], [710, 'womaya'], [750, 'abasi'], [875, 'saman'], [999, 'kala'], [1207, 'huarazim'], [1220, 'menggu_d'], [1269, 'ogedei'], [1360, 'tiemuer'], [1370, 'tiemuer'], [1500, 'an'], [1785, 'buhala']], // GG第3批补｜GG开局全量补
    city_semnan: [[-550, 'midi'], [-329, 'maqidun'], [-312, 'sailiugu'], [-171, 'ansxi'], [224, 'sashan'], [643, 'maidina'], [661, 'womaya'], [750, 'abasi'], [821, 'tahirid'], [873, 'xisi'], [900, 'saman'], [940, 'buyid'], [1040, 'seljuq'], [1194, 'huarazim'], [1231, 'menggu_d'], [1256, 'yilihanguo_d'], [1337, 'saerbadaer'], [1381, 'tiemuer'], [1469, 'aq_qoyunlu'], [1503, 'safawei_d'], [1759, 'zand_dynasty'], [1785, 'qiajia']], // GG第4批补｜GG开局全量补
    city_nakhchivan: [[-550, 'midi'], [-200, 'sailiugu'], [12, 'armenia_arsacid'], [252, 'sashan'], [654, 'maidina'], [661, 'womaya'], [750, 'abasi'], [885, 'wulaertu'], [1054, 'seljuq'], [1136, 'seljuq'], [1225, 'huarazim'], [1231, 'menggu_d'], [1256, 'yilihanguo_d'], [1386, 'tiemuer'], [1467, 'aq_qoyunlu'], [1501, 'safawei_d'], [1796, 'qiajia'], [1827, 'eluosi_diguo']], // GG第4批补｜GG开局全量补
    city_ahar: [[-550, 'midi'], [500, 'sashan'], [642, 'maidina'], [661, 'womaya'], [750, 'abasi'], [1054, 'seljuq'], [1225, 'huarazim'], [1231, 'menggu_d'], [1256, 'yilihanguo_d'], [1386, 'tiemuer'], [1467, 'aq_qoyunlu'], [1501, 'safawei_d'], [1763, 'zand_dynasty'], [1791, 'qiajia']], // GG第4批补｜GG开局全量补
    city_barda: [[-550, 'panshu'], [460, 'sashan'], [645, 'maidina'], [661, 'womaya'], [750, 'abasi'], [1256, 'yilihanguo_d'], [1386, 'tiemuer'], [1467, 'aq_qoyunlu'], [1501, 'safawei_d'], [1795, 'qiajia'], [1805, 'eluosi_diguo']], // GG第4批补｜GG开局全量补
    city_marand: [[-550, 'midi'], [-329, 'maqidun'], [-323, 'atropatene'], [224, 'sashan'], [642, 'maidina'], [661, 'womaya'], [750, 'abasi'], [1054, 'seljuq'], [1225, 'huarazim'], [1231, 'menggu_d'], [1256, 'yilihanguo_d'], [1386, 'tiemuer'], [1467, 'aq_qoyunlu'], [1501, 'safawei_d'], [1763, 'zand_dynasty'], [1791, 'qiajia']], // GG第4批补｜GG开局全量补
    city_kangavar: [[-550, 'midi'], [-329, 'maqidun'], [-311, 'sailiugu'], [-148, 'ansxi'], [224, 'sashan'], [642, 'maidina'], [661, 'womaya'], [750, 'abasi'], [935, 'buyid'], [1023, 'kakuyids'], [1040, 'seljuq'], [1194, 'huarazim'], [1231, 'menggu_d'], [1256, 'yilihanguo_d'], [1393, 'tiemuer'], [1469, 'aq_qoyunlu'], [1503, 'safawei_d'], [1751, 'zand_dynasty'], [1794, 'qiajia']], // GG第4批补｜GG开局全量补
    city_kermanshah: [[-550, 'midi'], [390, 'sashan'], [642, 'maidina'], [661, 'womaya'], [750, 'abasi'], [934, 'buyid'], [1040, 'seljuq'], [1194, 'huarazim'], [1231, 'menggu_d'], [1256, 'yilihanguo_d'], [1393, 'tiemuer'], [1469, 'aq_qoyunlu'], [1503, 'safawei_d'], [1751, 'zand_dynasty'], [1794, 'qiajia']], // GG第4批补｜GG开局全量补
    city_gymnias: [[-550, 'midi'], [-450, 'aqimeinide'], [-329, 'maqidun'], [-281, 'bendou_d'], [-66, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [12, 'armenia_arsacid'], [400, 'baizanting'], [1404, 'aq_qoyunlu'], [1501, 'safawei_d'], [1514, 'osman']], // GG第4批补｜GG开局全量补
    city_tulamba: [[-550, 'malli'], [-326, 'maqidun'], [-322, 'kongque'], [-180, 'yinduxila'], [60, 'guishuang'], [460, 'yanda'], [712, 'womaya'], [750, 'abasi'], [850, 'shahi'], [1006, 'jiazini'], [1186, 'huluo'], [1206, 'deli'], [1526, 'mowoer'], [1818, 'xike'], [1849, 'buliedian']], // GG第3批补｜GG开局全量补
    city_wasit: [[-550, 'jialedi'], [702, 'womaya'], [750, 'abasi'], [1258, 'yilihanguo_d'], [1393, 'tiemuer'], [1469, 'aq_qoyunlu'], [1508, 'safawei_d'], [1534, 'osman']], // GG第4批补｜GG开局全量补
    city_yanze: [[-550, 'panshu'], [-100, 'shanshan'], [-60, 'han_d'], [220, 'shanshan'], [445, 'tuoba'], [490, 'xihai_d'], [609, 'sui'], [618, 'xihai_d'], [635, 'tang'], [787, 'tubo'], [850, 'guiyi'], [1036, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1347, 'dongchahatai'], [1514, 'yarkand'], [1680, 'zhunge'], [1758, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_zeugma: [[-550, 'jialedi'], [-300, 'sailiugu'], [-222, 'sailiugu'], [-64, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1260, 'mamuluke'], [1516, 'osman']], // GG第4批补｜GG开局全量补
    city_taron: [[-550, 'midi'], [387, 'luoma_diguo'], [395, 'baizanting'], [1404, 'aq_qoyunlu'], [1501, 'safawei_d'], [1514, 'osman']], // GG第4批补｜GG开局全量补
    city_dongqiemi: [[-550, 'panshu'], [-100, 'xiongnu'], [-60, 'han_d'], [220, 'chagatai'], [450, 'rouran'], [552, 'tujue'], [640, 'tang'], [790, 'huihu'], [866, 'gaochang_huihu'], [1130, 'xiliao'], [1209, 'menggu_d'], [1260, 'yuan_d'], [1347, 'dongchahatai'], [1418, 'oirat_ming'], [1635, 'zhunge'], [1755, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_weixu: [[-550, 'panshu'], [-100, 'xiongnu'], [-60, 'han_d'], [220, 'yanqi'], [648, 'tang'], [790, 'tubo'], [866, 'gaochang_huihu'], [1130, 'xiliao'], [1209, 'menggu_d'], [1269, 'ogedei'], [1347, 'dongchahatai'], [1514, 'yarkand'], [1680, 'zhunge'], [1757, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_mardin: [[-550, 'jialedi'], [300, 'luoma_diguo'], [395, 'baizanting'], [640, 'maidina'], [661, 'womaya'], [750, 'abasi'], [1085, 'seljuq'], [1101, 'seljuq'], [1185, 'ayoubu'], [1260, 'yilihanguo_d'], [1432, 'aq_qoyunlu'], [1507, 'safawei_d'], [1517, 'osman']], // GG第4批补｜GG开局全量补
    city_bezabde: [[-550, 'midi'], [300, 'luoma_diguo'], [360, 'sashan'], [640, 'maidina'], [661, 'womaya'], [750, 'abasi'], [1085, 'seljuq'], [1127, 'antiaokegongguo'], [1258, 'yilihanguo_d'], [1394, 'tiemuer'], [1469, 'aq_qoyunlu'], [1507, 'safawei_d'], [1515, 'osman']], // GG第4批补｜GG开局全量补
    city_badghis: [[-550, 'panshu'], [450, 'sashan'], [651, 'maidina'], [661, 'womaya'], [748, 'abasi'], [821, 'tahirid'], [873, 'xisi'], [900, 'saman'], [999, 'jiazini'], [1038, 'seljuq'], [1175, 'huluo'], [1206, 'huarazim'], [1221, 'menggu_d'], [1256, 'yilihanguo_d'], [1370, 'tiemuer'], [1507, 'an'], [1510, 'safawei_d'], [1747, 'dulan_d'], [1823, 'barakzai_afghan']], // GG第3批补｜GG开局全量补
    city_taliqan: [[-550, 'panshu'], [650, 'maidina'], [661, 'womaya'], [748, 'abasi'], [800, 'guzigan'], [821, 'tahirid'], [873, 'xisi'], [890, 'guzigan'], [1010, 'jiazini'], [1040, 'seljuq'], [1173, 'huluo'], [1206, 'huarazim'], [1221, 'menggu_d'], [1256, 'yilihanguo_d'], [1370, 'tiemuer'], [1507, 'an'], [1750, 'dulan_d'], [1823, 'barakzai_afghan']], // GG第3批补｜GG开局全量补
    city_chaghaniyan: [[-550, 'sogdian'], [400, 'sashan'], [651, 'shuman_guo'], [710, 'womaya'], [750, 'abasi'], [821, 'tahirid'], [873, 'saman'], [999, 'kala'], [1040, 'seljuq'], [1165, 'xiliao'], [1207, 'huarazim'], [1220, 'menggu_d'], [1269, 'ogedei'], [1360, 'tiemuer'], [1370, 'tiemuer'], [1504, 'an'], [1785, 'buhala']], // GG第3批补｜GG开局全量补
    city_changle_hexi: [[-550, 'panshu'], [-111, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [386, 'hou_liang_lv'], [400, 'yangguan'], [421, 'juqu_d'], [442, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [848, 'guiyi'], [1036, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1372, 'ming_d'], [1514, 'dongchahatai'], [1646, 'manzhou_d']], // GG第1批补｜1514 东察合台/吐鲁番（2026-11-18 主人核）｜GG开局全量补
    city_chittor: [[-550, 'panshu'], [1303, 'deli'], [1535, 'gujarat'], [1568, 'mowoer'], [1818, 'buliedian']], // GG第3批补｜GG开局全量补
    city_nagapattinam: [[-550, 'panshu'], [985, 'zhuluo'], [1279, 'pandiya'], [1370, 'kanata'], [1532, 'putaoya'], [1658, 'nidelan'], [1781, 'buliedian']], // GG第3批补｜GG开局全量补
    city_kashan_iran: [[-550, 'midi'], [500, 'sashan'], [642, 'maidina'], [661, 'womaya'], [750, 'abasi'], [935, 'buyid'], [1008, 'kakuyids'], [1040, 'seljuq'], [1194, 'huarazim'], [1231, 'menggu_d'], [1256, 'yilihanguo_d'], [1387, 'tiemuer'], [1469, 'aq_qoyunlu'], [1503, 'safawei_d'], [1751, 'zand_dynasty'], [1794, 'qiajia']], // GG第4批补｜GG开局全量补
    city_hit: [[-550, 'jialedi'], [-539, 'aqimeinide'], [-329, 'maqidun'], [-312, 'sailiugu'], [-141, 'ansxi'], [224, 'sashan'], [637, 'maidina'], [661, 'womaya'], [750, 'abasi'], [1258, 'yilihanguo_d'], [1393, 'tiemuer'], [1469, 'aq_qoyunlu'], [1508, 'safawei_d'], [1534, 'osman']], // GG第4批补｜GG开局全量补
    city_anbar: [[-550, 'jialedi'], [250, 'sashan'], [634, 'maidina'], [661, 'womaya'], [750, 'abasi'], [1258, 'yilihanguo_d'], [1393, 'tiemuer'], [1469, 'aq_qoyunlu'], [1508, 'safawei_d'], [1534, 'osman']], // GG第4批补｜GG开局全量补
    city_ahlat: [[-550, 'midi'], [1071, 'seljuq'], [1207, 'ayoubu'], [1230, 'luomu'], [1243, 'menggu_d'], [1256, 'yilihanguo_d'], [1387, 'tiemuer'], [1467, 'aq_qoyunlu'], [1501, 'safawei_d'], [1514, 'osman']], // GG第4批补｜GG开局全量补
    city_bathinda: [[-550, 'panshu'], [1191, 'deli'], [1192, 'deli'], [1526, 'mowoer'], [1806, 'xike'], [1849, 'buliedian']], // GG第3批补｜GG开局全量补
    city_zarnuq: [[-550, 'sogdian'], [1100, 'kala'], [1200, 'huarazim'], [1220, 'menggu_d'], [1269, 'ogedei'], [1360, 'tiemuer'], [1500, 'an'], [1598, 'kazakh'], [1785, 'buhala']], // GG第3批补｜GG开局全量补
    city_shamaxi: [[-550, 'panshu'], [252, 'sashan'], [645, 'maidina'], [661, 'womaya'], [750, 'abasi'], [861, 'abasi'], [1258, 'yilihanguo_d'], [1386, 'tiemuer'], [1500, 'sashan'], [1501, 'safawei_d'], [1795, 'qiajia'], [1805, 'eluosi_diguo']], // GG第4批补｜GG开局全量补
    city_khudafarin: [[-550, 'midi'], [645, 'maidina'], [661, 'womaya'], [750, 'abasi'], [1027, 'seljuq'], [1225, 'huarazim'], [1231, 'menggu_d'], [1256, 'yilihanguo_d'], [1386, 'tiemuer'], [1467, 'aq_qoyunlu'], [1501, 'safawei_d'], [1795, 'qiajia'], [1805, 'eluosi_diguo']], // GG第4批补｜GG开局全量补
    city_khoy: [[-550, 'midi'], [400, 'sashan'], [642, 'maidina'], [661, 'womaya'], [750, 'abasi'], [1054, 'seljuq'], [1225, 'huarazim'], [1231, 'menggu_d'], [1256, 'yilihanguo_d'], [1386, 'tiemuer'], [1467, 'aq_qoyunlu'], [1501, 'safawei_d'], [1763, 'zand_dynasty'], [1791, 'qiajia']], // GG第4批补｜GG开局全量补
    city_pidie: [[-550, 'panshu'], [1400, 'yaqi']],   // GG开局全量补
    city_ambala: [[-550, 'panshu'], [1300, 'deli'], [1526, 'mowoer'], [1809, 'xike'], [1849, 'buliedian']], // GG第3批补｜GG开局全量补
    city_jalandhar: [[-550, 'panshu'], [1206, 'deli'], [1526, 'mowoer'], [1759, 'dulan_d'], [1799, 'xike'], [1846, 'buliedian']], // GG第3批补｜GG开局全量补
    city_kaliabor: [[-550, 'panshu'], [1500, 'mowoer'], [1532, 'ahaomu'], [1821, 'konbaung'], [1826, 'buliedian']], // GG第3批补｜GG开局全量补
    city_lhari: [[-550, 'panshu'], [1244, 'khon'], [1260, 'yuan_d'], [1354, 'lang_clan'], [1618, 'tsangpa'], [1642, 'khoshut'], [1650, 'ganden'], [1717, 'zhunge'], [1720, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_yangon: [[-550, 'panshu'], [1057, 'konbaung']],   // GG开局全量补
    city_zhanda: [[-550, 'panshu'], [1400, 'konbaung']],   // GG开局全量补
    city_tingri: [[-550, 'panshu'], [910, 'guge'], [1247, 'khon'], [1260, 'yuan_d'], [1354, 'lang_clan'], [1565, 'tsangpa'], [1642, 'khoshut'], [1717, 'zhunge'], [1720, 'manzhou_d'], [1792, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_gyirong: [[-550, 'panshu'], [700, 'tubo'], [910, 'guge'], [1247, 'khon'], [1260, 'yuan_d'], [1354, 'lang_clan'], [1618, 'tsangpa'], [1642, 'khoshut'], [1717, 'zhunge'], [1720, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_sahiwal: [[-550, 'panshu'], [1526, 'mowoer'], [1799, 'xike'], [1849, 'buliedian']], // GG第3批补｜GG开局全量补
    city_gujranwala: [[-550, 'panshu'], [1760, 'dulan_d'], [1799, 'xike'], [1849, 'buliedian']], // GG第3批补｜GG开局全量补
    city_kuozhou: [[-550, 'panshu'], [581, 'sui'], [619, 'tang'], [763, 'tubo'], [1008, 'gusiluo'], [1104, 'song'], [1131, 'dajin'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_linqing: [[-550, 'jiangqi'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [313, 'hou_zhao'], [350, 'ranwei_d'], [352, 'murong'], [370, 'fushi'], [385, 'murong'], [398, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [617, 'douxia'], [618, 'tang'], [763, 'tianxiong'], [915, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1214, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_yuxian_sx: [[-550, 'baidi'], [-403, 'zhao'], [-228, 'qin'], [-205, 'zhao'], [-204, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [191, 'yuan_shao'], [206, 'caowei'], [265, 'dongjin'], [304, 'han_zhao'], [319, 'hou_zhao'], [352, 'murong'], [370, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'tang'], [883, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [979, 'song'], [1126, 'dajin'], [1218, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_xinye: [[-550, 'chuguo'], [-202, 'han_d'], [201, 'shu'], [220, 'caowei'], [265, 'dongjin'], [330, 'hou_zhao'], [332, 'dongjin'], [379, 'fushi'], [384, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [498, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [618, 'tang'], [906, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1131, 'liu_qi'], [1134, 'song'], [1236, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1642, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_fanhe: [[-550, 'panshu'], [-121, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [386, 'hou_liang_lv'], [397, 'tufa_d'], [401, 'juqu_d'], [439, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [861, 'guiyi'], [960, 'liugubu'], [1032, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1372, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_guizhou_hb: [[-550, 'chuguo'], [-400, 'chuguo'], [-278, 'qin'], [-206, 'chuguo'], [-202, 'han_d'], [9, 'dixiang'], [24, 'chengjia'], [35, 'han_d'], [190, 'jingzhou'], [208, 'caowei'], [209, 'sunwu_d'], [210, 'shu'], [219, 'sunwu_d'], [221, 'shu'], [222, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [554, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'qianshu'], [925, 'hou_tang'], [960, 'song'], [1275, 'yuan_d'], [1368, 'ming_d'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_sizhou: [[-550, 'panshu'], [581, 'sui'], [618, 'tang'], [892, 'yangwu'], [937, 'nantang'], [958, 'hou_zhou'], [960, 'song'], [1275, 'yuan_d'], [1355, 'hansong'], [1366, 'ming_d'], [1368, 'ming_d'], [1645, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_haiyuan: [[-550, 'yiqu'], [1099, 'song'], [1131, 'dajin'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1644, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_puqi: [[-550, 'chuguo'], [223, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [618, 'liang_shuofang'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [905, 'yangwu'], [937, 'nantang'], [960, 'song'], [1274, 'yuan_d'], [1352, 'xushouhui'], [1364, 'ming_d'], [1368, 'ming_d'], [1645, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_pengze: [[-550, 'chuguo'], [-201, 'han_d'], [221, 'sunwu_d'], [280, 'dongjin'], [317, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [616, 'linshihong'], [622, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [906, 'yangwu'], [937, 'nantang'], [975, 'song'], [1275, 'yuan_d'], [1352, 'xushouhui'], [1361, 'ming_d'], [1368, 'ming_d'], [1645, 'manzhou_d'], [1853, 'taiping'], [1858, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_fangzi: [[-550, 'jin'], [-400, 'zhao'], [-228, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [312, 'hou_zhao'], [350, 'ranwei_d'], [352, 'murong'], [370, 'fushi'], [385, 'murong'], [398, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [617, 'douxia'], [621, 'handong'], [623, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [755, 'da_yan'], [762, 'chengde'], [922, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1220, 'hengshan_fu'], [1225, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_qinqiu: [[-600, 'chuguo'], [-550, 'chuguo'], [-223, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [319, 'hou_zhao'], [351, 'dongjin'], [370, 'fushi'], [384, 'dongjin'], [420, 'liusong'], [467, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [619, 'wang_zheng'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1127, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1234, 'menggu_d'], [1260, 'yuan_d'], [1351, 'hansong'], [1352, 'yuan_d'], [1368, 'ming_d'], [1645, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_shuofang: [[-550, 'panshu'], [-127, 'han_d'], [221, 'xianbei'], [359, 'helian'], [427, 'tuoba'], [524, 'liuzhen'], [528, 'rouran'], [552, 'tujue'], [585, 'sui'], [617, 'liangshidu'], [618, 'tang'], [911, 'shatuo'], [916, 'liao_d'], [1038, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1449, 'dada_ming'], [1510, 'tumed'], [1635, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_huling: [[-550, 'kong_d'], [-223, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [319, 'hou_zhao'], [351, 'dongjin'], [365, 'murong'], [370, 'fushi'], [384, 'dongjin'], [394, 'murong'], [410, 'dongjin'], [420, 'liusong'], [466, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [619, 'douxia'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [897, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1128, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1215, 'menggu_d'], [1260, 'yuan_d'], [1367, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_loufan: [[-550, 'baidi'], [-306, 'zhao'], [-228, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [304, 'han_zhao'], [315, 'daiguo'], [376, 'fushi'], [386, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'tang'], [883, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [979, 'song'], [1126, 'dajin'], [1218, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_juli: [[-550, 'jiangqi'], [-300, 'qi'], [-221, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [323, 'hou_zhao'], [350, 'duanqi'], [356, 'murong'], [370, 'fushi'], [384, 'dongjin'], [399, 'murong'], [410, 'dongjin'], [420, 'liusong'], [469, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [619, 'douxia'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [765, 'ziqing'], [819, 'tang'], [903, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1128, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1213, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_jianli: [[-550, 'chuguo'], [222, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [554, 'yuwen'], [587, 'sui'], [618, 'liang_shuofang'], [621, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [960, 'song'], [1275, 'yuan_d'], [1352, 'xushouhui'], [1364, 'ming_d'], [1368, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_daling: [[-550, 'jin'], [-400, 'zhao'], [-228, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [304, 'han_zhao'], [319, 'hou_zhao'], [352, 'murong'], [370, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [576, 'yuwen'], [581, 'sui'], [617, 'tang'], [620, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [883, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [979, 'song'], [1126, 'dajin'], [1218, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_tashi: [[-550, 'panshu'], [-108, 'han_d'], [190, 'gongsun_d'], [238, 'caowei'], [265, 'dongjin'], [319, 'murong'], [370, 'fushi'], [385, 'murong'], [404, 'gaogouli'], [668, 'tang'], [818, 'bohai'], [926, 'liao_d'], [1116, 'dajin'], [1216, 'menggu_d'], [1260, 'yuan_d'], [1371, 'ming_d'], [1621, 'houjin'], [1636, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_sana: [[-550, 'wu'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [317, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [549, 'gaoqi_d'], [573, 'chen'], [579, 'yuwen'], [581, 'sui'], [619, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [892, 'yangwu'], [937, 'nantang'], [958, 'hou_zhou'], [960, 'song'], [1276, 'yuan_d'], [1353, 'zhangshicheng'], [1366, 'ming_d'], [1368, 'ming_d'], [1645, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_niuchuan: [[-550, 'panshu'], [386, 'tuoba'], [534, 'gaoqi_d'], [552, 'tujue'], [584, 'sui'], [617, 'tujue'], [630, 'tang'], [682, 'tujue'], [708, 'tang'], [883, 'shatuo'], [916, 'liao_d'], [1123, 'dajin'], [1212, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1449, 'dada_ming'], [1510, 'tumed'], [1632, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_weinan: [[-550, 'qin'], [-350, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [316, 'han_zhao'], [329, 'hou_zhao'], [350, 'fushi'], [386, 'hou_qin'], [417, 'dongjin'], [418, 'helian'], [426, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1127, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1231, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_wugudao: [[-550, 'jiangqi'], [645, 'tang'], [903, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1128, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1214, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_shicheng_hb: [[-550, 'yan'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [319, 'hou_zhao'], [338, 'murong'], [370, 'fushi'], [385, 'murong'], [407, 'beiyan'], [436, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [619, 'douxia'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [755, 'da_yan'], [763, 'lulong'], [911, 'jieyan'], [913, 'shatuo'], [923, 'liao_d'], [1123, 'dajin'], [1215, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_duanshi: [[-550, 'jin'], [-403, 'wei'], [-240, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [304, 'han_zhao'], [319, 'hou_zhao'], [351, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [576, 'yuwen'], [581, 'sui'], [618, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [843, 'zhao_yi'], [844, 'tang'], [890, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1220, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_liaozhou: [[-550, 'jin'], [596, 'sui'], [618, 'tang'], [890, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [960, 'song'], [1126, 'dajin'], [1220, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_juye: [[-550, 'kong_d'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [319, 'hou_zhao'], [351, 'dongjin'], [365, 'murong'], [370, 'fushi'], [384, 'dongjin'], [394, 'murong'], [410, 'dongjin'], [420, 'liusong'], [467, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1127, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1215, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_dingyuan: [[-550, 'chuguo'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [549, 'gaoqi_d'], [573, 'chen'], [579, 'yuwen'], [581, 'sui'], [618, 'tang'], [892, 'yangwu'], [937, 'nantang'], [957, 'hou_zhou'], [960, 'song'], [1276, 'yuan_d'], [1355, 'ming_d'], [1368, 'ming_d'], [1645, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_lishui: [[-550, 'wu'], [591, 'sui'], [618, 'tang'], [892, 'yangwu'], [937, 'nantang'], [960, 'song'], [1275, 'yuan_d'], [1356, 'ming_d'], [1368, 'ming_d'], [1645, 'manzhou_d'], [1853, 'taiping'], [1864, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_baibaocheng: [[-550, 'yiqu'], [1000, 'dangxiang'], [1099, 'song'], [1130, 'dajin'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_binzhou_gx: [[-550, 'panshu'], [631, 'tang'], [911, 'nanhan'], [971, 'song'], [1277, 'yuan_d'], [1368, 'ming_d'], [1646, 'longwu'], [1651, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_shuyang: [[-550, 'panshu'], [581, 'sui'], [618, 'tang'], [892, 'yangwu'], [937, 'nantang'], [958, 'hou_zhou'], [960, 'song'], [1275, 'yuan_d'], [1356, 'zhangshicheng'], [1366, 'ming_d'], [1368, 'ming_d'], [1645, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_shijiudao: [[-550, 'zhou'], [1161, 'song'], [1184, 'dajin'], [1215, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_dongguan: [[-550, 'panshu'], [757, 'tang'], [907, 'nanhan'], [971, 'song'], [1277, 'yuan_d'], [1368, 'ming_d'], [1647, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_huzhou: [[-550, 'wu'], [-248, 'chuguo'], [-223, 'qin'], [-206, 'chuguo'], [-202, 'han_d'], [-195, 'wu_han'], [-154, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [25, 'han_d'], [196, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [618, 'tang'], [897, 'wuyue'], [960, 'song'], [1276, 'yuan_d'], [1356, 'zhangshicheng'], [1366, 'ming_d'], [1368, 'ming_d'], [1645, 'manzhou_d'], [1862, 'taiping'], [1864, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_qinzhan: [[-550, 'panshu'], [1407, 'ming_d'], [1427, 'yuenan']],   // GG开局全量补
    city_dulan_bulongjir: [[-550, 'panshu'], [1718, 'manzhou_d']],   // GG开局全量补
    city_batang: [[-550, 'panshu'], [1253, 'yuan_d'], [1440, 'gar_kham'], [1642, 'khoshut'], [1720, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_xiangyin: [[-550, 'chuguo'], [474, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [618, 'tang'], [896, 'machu'], [951, 'wuping'], [960, 'song'], [1276, 'yuan_d'], [1352, 'xushouhui'], [1364, 'ming_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_lujiang: [[-550, 'chuguo'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [552, 'gaoqi_d'], [573, 'chen'], [579, 'yuwen'], [581, 'sui'], [618, 'tang'], [892, 'yangwu'], [937, 'nantang'], [958, 'hou_zhou'], [960, 'song'], [1276, 'yuan_d'], [1352, 'xushouhui'], [1357, 'yuan_d'], [1364, 'ming_d'], [1368, 'ming_d'], [1645, 'manzhou_d'], [1853, 'taiping'], [1862, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_dewudao: [[-550, 'panshu'], [660, 'tang'], [676, 'xinluo'], [918, 'goryeo'], [1392, 'joseon']], // GG第2批补｜GG开局全量补
    city_wutanzili: [[-550, 'panshu'], [-100, 'xiongnu'], [-60, 'han_d'], [220, 'chagatai'], [450, 'rouran'], [552, 'tujue'], [640, 'tang'], [790, 'huihu'], [866, 'gaochang_huihu'], [1130, 'xiliao'], [1209, 'menggu_d'], [1260, 'yuan_d'], [1347, 'dongchahatai'], [1418, 'oirat_ming'], [1635, 'zhunge'], [1755, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_chuyue: [[-550, 'panshu'], [640, 'tujue'], [657, 'tang'], [790, 'huihu'], [866, 'gaochang_huihu'], [1130, 'xiliao'], [1209, 'menggu_d'], [1260, 'yuan_d'], [1347, 'dongchahatai'], [1418, 'oirat_ming'], [1635, 'zhunge'], [1755, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_yanmianzhou: [[-550, 'panshu'], [658, 'tang'], [704, 'tujishi'], [766, 'geluolu'], [840, 'kala'], [1124, 'xiliao'], [1211, 'menggu_d'], [1225, 'ogedei'], [1347, 'dongchahatai'], [1418, 'oirat_ming'], [1635, 'zhunge'], [1755, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_kedah: [[-550, 'panshu'], [1025, 'zhuluo'], [1280, 'sanfoqi'], [1292, 'suke'], [1351, 'siam'], [1400, 'malacca'], [1821, 'buliedian']], // GG第1批补｜GG开局全量补
    city_jambi: [[-550, 'panshu'], [671, 'sanfoqi'], [1377, 'manzheboyi']], // GG第1批补｜GG开局全量补
    city_liaobinzhou: [[-550, 'hui'], [698, 'bohai'], [926, 'liao_d'], [1115, 'dajin'], [1214, 'dongliao'], [1233, 'menggu_d'], [1260, 'yuan_d'], [1389, 'ming_d'], [1406, 'haixi_nvzhen'], [1561, 'wula'], [1613, 'houjin'], [1636, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_balezhuna: [[-550, 'panshu'], [1203, 'menggu_d'], [1388, 'dada_ming'], [1555, 'kaerka'], [1644, 'kaerka'], [1691, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_changzhou_nm: [[-550, 'panshu'], [1200, 'dajin'], [1368, 'ming_d'], [1634, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_alimalig_xj: [[-550, 'sijitai'], [1124, 'xiliao'], [1200, 'kala'], [1211, 'menggu_d'], [1218, 'menggu_d'], [1269, 'ogedei'], [1347, 'dongchahatai'], [1635, 'zhunge'], [1755, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_kangaba: [[-550, 'panshu'], [1235, 'manding']], // GG第4批补｜GG开局全量补
    city_quanning: [[-550, 'panshu'], [1270, 'yuan_d'], [1388, 'ming_d'], [1449, 'dada_ming'], [1634, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_madiun: [[-550, 'panshu'], [1350, 'manzheboyi']], // GG第1批补｜GG开局全量补
    city_shangdu_nm: [[-550, 'panshu'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG开局全量补
    city_iida: [[-550, 'panshu'], [1600, 'tokugawa']],   // GG开局全量补
    city_gogeumdo: [[-550, 'panshu'], [1598, 'joseon']],   // GG开局全量补
    city_sogok: [[-550, 'panshu'], [1700, 'kaerka'], [1755, 'manzhou_d']],   // GG开局全量补
    city_rayong: [[-550, 'panshu'], [1500, 'siam'], [1767, 'thonburi']], // GG第1批补｜GG开局全量补
    city_chonburi: [[-550, 'panshu'], [1400, 'siam'], [1767, 'thonburi']], // GG第1批补｜GG开局全量补
    city_orsk: [[-550, 'panshu'], [1735, 'eluosi_diguo']],   // GG开局全量补
    city_turgay: [[-550, 'sijitai'], [1771, 'tuerhute'], [1772, 'kazakh'], [1845, 'eluosi_diguo']], // GG第3批补｜GG开局全量补
    city_nhatrang: [[-550, 'panshu'], [1653, 'yuenan']],   // GG开局全量补
    city_phuyen: [[-550, 'panshu'], [1611, 'yuenan']],   // GG开局全量补
    city_champoton: [[-550, 'panshu'], [1200, 'mayapan'], [1537, 'xibanya']], // GG第5批补｜GG开局全量补
    city_tlaxcala: [[-550, 'panshu'], [1350, 'aztec'], [1521, 'xibanya']],   // GG开局全量补
    city_piura: [[-550, 'panshu'], [1470, 'inca'], [1532, 'xibanya']],   // GG开局全量补
    city_ubatuba: [[-550, 'panshu'], [1554, 'tamoyue'], [1567, 'putaoya']],   // GG开局全量补
    city_angra_dos_reis: [[-550, 'panshu'], [1502, 'putaoya']],   // GG开局全量补
    city_avignon: [[-550, 'panshu'], [-121, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete'], [536, 'falanji'], [933, 'arelat'], [972, 'puluowangsi'], [1309, 'jiaohuangguo'], [1791, 'gaolu']], // GG第5批补｜GG开局全量补
    city_masailiya: [[-550, 'panshu'], [-49, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete'], [536, 'falanji'], [879, 'puluowangsi'], [933, 'arelat'], [972, 'puluowangsi'], [1481, 'gaolu']], // GG第5批补｜GG开局全量补
    city_ayutthaya: [[-550, 'panshu'], [1351, 'siam'], [1767, 'thonburi']], // GG第1批补｜GG开局全量补
    city_bago: [[-550, 'panshu'], [1287, 'hantawadi'], [1539, 'dongxu'], [1740, 'restored_hanthawaddy'], [1757, 'konbaung']],   // GG开局全量补
    city_baidicheng2: [[-550, 'ba'], [280, 'dongjin'], [304, 'chenghan'], [347, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [553, 'yuwen'], [581, 'sui'], [618, 'liang_shuofang'], [621, 'tang'], [907, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [964, 'song'], [1278, 'yuan_d'], [1371, 'ming_d'], [1644, 'daxi_ming'], [1646, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_bailangshan: [[-550, 'panshu'], [-206, 'xiongnu'], [-119, 'wuhuan'], [207, 'caowei'], [265, 'dongjin'], [294, 'murong'], [370, 'fushi'], [384, 'murong'], [407, 'beiyan'], [436, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'tang'], [696, 'qidan_tang'], [717, 'tang'], [761, 'qidan_tang'], [882, 'liao_d'], [1122, 'dajin'], [1214, 'menggu_d'], [1260, 'yuan_d'], [1387, 'ming_d'], [1449, 'dada_ming'], [1550, 'tumed'], [1628, 'houjin'], [1636, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_baishawa: [[-550, 'panshu'], [-180, 'yinduxila'], [60, 'guishuang'], [376, 'sashan'], [460, 'yanda'], [822, 'shahi'], [870, 'shahi'], [1001, 'jiazini'], [1186, 'huluo'], [1206, 'deli'], [1526, 'mowoer'], [1747, 'dulan_d'], [1818, 'xike'], [1823, 'xike'], [1849, 'buliedian']], // GG第3批补｜GG开局全量补
    city_bali: [[-550, 'panshu'], [-52, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [457, 'soissons'], [486, 'falanji'], [987, 'gaolu'], [1420, 'yinggelan'], [1436, 'gaolu']], // GG第5批补｜GG开局全量补
    city_baoding: [[-550, 'yan'], [-222, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [314, 'hou_zhao'], [350, 'ranwei_d'], [352, 'murong'], [370, 'fushi'], [384, 'murong'], [386, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'tang'], [879, 'yiwu_jun'], [923, 'hou_tang'], [936, 'hou_jin'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1213, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_barcelona: [[-550, 'panshu'], [-218, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [415, 'luoma_diguo'], [472, 'xigete'], [714, 'womaya'], [756, 'hou_womaya'], [801, 'falanji'], [878, 'jiatailuoniya'], [1137, 'alagong'], [1479, 'xibanya']], // GG第5批补｜GG开局全量补
    city_beishacheng: [[-550, 'panshu'], [-108, 'han_d'], [190, 'gongsun_d'], [238, 'caowei'], [265, 'dongjin'], [319, 'murong'], [404, 'gaogouli'], [668, 'tang'], [818, 'bohai'], [926, 'liao_d'], [1116, 'dajin'], [1216, 'menggu_d'], [1260, 'yuan_d'], [1371, 'ming_d'], [1621, 'houjin'], [1636, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_belgrade: [[-550, 'panshu'], [-29, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [827, 'baojialiya'], [1018, 'baizanting'], [1284, 'saierweiya'], [1427, 'mazhaer'], [1521, 'osman'], [1688, 'habusibao'], [1739, 'osman']], // GG第5批补｜GG开局全量补
    city_bengbu: [[-550, 'panshu'], [-223, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [549, 'gaoqi_d'], [573, 'chen'], [579, 'yuwen'], [581, 'sui'], [619, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [892, 'yangwu'], [937, 'nantang'], [957, 'hou_zhou'], [960, 'song'], [1276, 'yuan_d'], [1352, 'hansong'], [1366, 'ming_d'], [1645, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_bieshibali: [[-550, 'panshu'], [74, 'han_d'], [76, 'chagatai'], [450, 'rouran'], [460, 'rouran'], [552, 'tujue'], [640, 'tang'], [790, 'tubo'], [791, 'huihu'], [866, 'gaochang_huihu'], [1130, 'xiliao'], [1209, 'menggu_d'], [1260, 'yuan_d'], [1347, 'dongchahatai'], [1418, 'oirat_ming'], [1635, 'zhunge'], [1755, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_binzhou2: [[-550, 'yiqu'], [-272, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [27, 'han_d'], [211, 'caowei'], [265, 'dongjin'], [315, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [385, 'hou_qin'], [417, 'helian'], [427, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [618, 'tang'], [887, 'qi_li'], [914, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1129, 'dajin'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_bordeaux: [[-550, 'panshu'], [-56, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete'], [507, 'falanji'], [602, 'aquidan'], [1453, 'gaolu']], // GG第5批补｜GG开局全量补
    city_budapeisi: [[-550, 'panshu'], [-9, 'luoma_diguo'], [433, 'xiongren'], [470, 'donggete'], [526, 'lunbadi'], [568, 'awaer'], [823, 'falanji'], [827, 'baojialiya'], [896, 'mazhaer'], [1541, 'osman']], // GG第5批补｜GG开局全量补
    city_bukhara: [[-550, 'sogdian'], [-530, 'aqimeinide'], [-329, 'maqidun'], [-250, 'bactria'], [-130, 'sogdian'], [460, 'yada'], [563, 'tujue'], [659, 'sogdian'], [709, 'womaya'], [750, 'abasi'], [875, 'saman'], [999, 'kala'], [1207, 'huarazim'], [1220, 'menggu_d'], [1269, 'ogedei'], [1360, 'tiemuer'], [1500, 'an'], [1785, 'buhala']], // GG第3批补｜GG开局全量补
    city_bulage: [[-550, 'panshu'], [870, 'bohemia_duchy'], [1198, 'boximiya'], [1419, 'hussites'], [1435, 'boximiya'], [1526, 'habusibao']], // GG第5批补｜GG开局全量补
    city_burhan: [[-550, 'panshu'], [217, 'xianbei'], [330, 'rouran'], [552, 'tujue'], [630, 'xueyantuo'], [646, 'tang'], [682, 'tujue'], [744, 'huihu'], [840, 'menggu_d'], [1260, 'helin_hanting'], [1264, 'yuan_d'], [1388, 'dada_ming'], [1500, 'kaerka'], [1691, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_calais: [[-550, 'panshu'], [843, 'falanji'], [862, 'didi'], [1347, 'yinggelan'], [1558, 'gaolu'], [1652, 'xibanya'], [1658, 'yinggelan'], [1662, 'gaolu']], // GG第5批补｜GG开局全量补
    city_changzhou: [[-550, 'wu'], [-473, 'yue'], [-306, 'chuguo'], [-222, 'qin'], [-206, 'chuguo'], [-202, 'han_d'], [-195, 'wu_han'], [-154, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [195, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [620, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [892, 'yangwu'], [937, 'nantang'], [975, 'song'], [1275, 'yuan_d'], [1356, 'zhangshicheng'], [1357, 'ming_d'], [1645, 'manzhou_d'], [1860, 'taiping'], [1864, 'manzhou_d']],   // GG第2批补
    city_chaoyang: [[-550, 'panshu'], [-300, 'yan'], [-222, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [25, 'wuhuan'], [207, 'caowei'], [265, 'dongjin'], [294, 'murong'], [370, 'fushi'], [384, 'murong'], [407, 'beiyan'], [436, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'tang'], [696, 'qidan_tang'], [717, 'tang'], [755, 'da_yan'], [761, 'qidan_tang'], [882, 'liao_d'], [1122, 'dajin'], [1214, 'menggu_d'], [1260, 'yuan_d'], [1387, 'ming_d'], [1449, 'dada_ming'], [1550, 'tumed'], [1629, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_chengdu: [[-550, 'panshu'], [-316, 'qin'], [-206, 'han_d'], [9, 'dixiang'], [24, 'chengjia'], [36, 'han_d'], [214, 'shu'], [263, 'caowei'], [265, 'dongjin'], [280, 'dongjin'], [304, 'chenghan'], [347, 'dongjin'], [373, 'fushi'], [385, 'dongjin'], [405, 'qiaoshu'], [413, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [553, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [965, 'song'], [1275, 'yuan_d'], [1371, 'ming_d'], [1644, 'daxi_ming'], [1646, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_chigucheng: [[-550, 'sijitai'], [-176, 'dayueshi'], [-161, 'wusun'], [438, 'rouran'], [552, 'tujue'], [657, 'tang'], [704, 'tujishi'], [766, 'geluolu'], [840, 'kala'], [1134, 'xiliao'], [1218, 'menggu_d'], [1269, 'ogedei'], [1347, 'dongchahatai'], [1680, 'zhunge'], [1755, 'manzhou_d'], [1855, 'eluosi_diguo']], // GG第3批补｜GG开局全量补
    city_cordoba: [[-550, 'panshu'], [-237, 'buni'], [-206, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete'], [711, 'womaya'], [756, 'hou_womaya'], [1091, 'mulabite'], [1148, 'muwaxide'], [1236, 'kasidiliya'], [1479, 'xibanya']], // GG第5批补｜GG开局全量补
    city_cusco: [[-550, 'panshu'], [1200, 'inca'], [1533, 'xibanya']],   // GG开局全量补
    city_daerban: [[-550, 'panshu'], [450, 'sashan'], [643, 'maidina'], [661, 'womaya'], [750, 'abasi'], [1067, 'seljuq'], [1239, 'jinzhang'], [1509, 'safawei_d'], [1806, 'eluosi_diguo']], // GG第4批补｜GG开局全量补
    city_dali_city: [[-550, 'panshu'], [738, 'nanzhao'], [937, 'dali'], [1253, 'yuan_d'], [1382, 'ming_d'], [1646, 'daxi_ming'], [1659, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_dasanguan: [[-550, 'qin'], [-206, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [351, 'fushi'], [394, 'hou_qin'], [417, 'dongjin'], [418, 'helian'], [430, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'qi_li'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_shu'], [955, 'hou_zhou'], [960, 'song'], [1141, 'dajin'], [1231, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_datong: [[-550, 'baidi'], [-458, 'zhao'], [-222, 'qin'], [-204, 'han_d'], [-201, 'xiongnu'], [-196, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [310, 'daiguo'], [376, 'fushi'], [386, 'tuoba'], [524, 'liuzhen'], [528, 'erzhu'], [532, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [617, 'dingyang'], [620, 'tujue'], [630, 'tang'], [878, 'shatuo'], [923, 'hou_tang'], [936, 'liao_d'], [1122, 'dajin'], [1212, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_dayan: [[-550, 'panshu'], [-109, 'han_d'], [221, 'shu'], [263, 'caowei'], [265, 'dongjin'], [304, 'chenghan'], [339, 'cuanshi'], [649, 'nanzhao'], [703, 'tubo'], [794, 'nanzhao'], [937, 'dali'], [1253, 'menggu_d'], [1260, 'yuan_d'], [1382, 'ming_d'], [1659, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_deerfei: [[-550, 'panshu'], [-346, 'maqidun'], [-279, 'aitolia'], [-191, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1458, 'osman'], [1821, 'xilawangguo']], // GG第5批补｜GG开局全量补
    city_delusitaer: [[-550, 'panshu'], [29, 'luoma_diguo'], [395, 'baizanting'], [681, 'baojialiya'], [969, 'luosi'], [971, 'baizanting'], [1185, 'baojialiya2'], [1388, 'osman']], // GG第4批补｜GG开局全量补
    city_diaoyucheng: [[-550, 'ba'], [-316, 'qin'], [-202, 'han_d'], [221, 'shu'], [263, 'caowei'], [265, 'dongjin'], [304, 'chenghan'], [347, 'dongjin'], [373, 'fushi'], [385, 'dongjin'], [405, 'qiaoshu'], [413, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [556, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [965, 'song'], [1279, 'yuan_d'], [1371, 'ming_d'], [1644, 'daxi_ming'], [1646, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_dibilisi: [[-550, 'panshu'], [458, 'yibiluliya'], [580, 'sashan'], [645, 'maidina'], [661, 'womaya'], [736, 'tbilisi_emirate'], [1122, 'gelujiya'], [1801, 'eluosi_diguo']], // GG第4批补｜GG开局全量补
    city_dingtao: [[-550, 'zhou'], [-286, 'qin'], [-208, 'chuguo'], [-202, 'han_d'], [-196, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [192, 'caowei'], [194, 'lvbu'], [195, 'caowei'], [265, 'dongjin'], [319, 'hou_zhao'], [351, 'dongjin'], [365, 'murong'], [370, 'fushi'], [384, 'dongjin'], [394, 'murong'], [399, 'hou_qin'], [416, 'dongjin'], [420, 'liusong'], [423, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [617, 'wagang'], [619, 'wang_zheng'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1127, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1215, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_duluohe: [[-550, 'panshu'], [217, 'xianbei'], [330, 'rouran'], [487, 'gaoche'], [541, 'rouran'], [552, 'tujue'], [630, 'xueyantuo'], [646, 'tang'], [682, 'tujue'], [744, 'huihu'], [840, 'keerkezi'], [924, 'liao_d'], [1125, 'kereyid'], [1203, 'menggu_d'], [1260, 'helin_hanting'], [1264, 'yuan_d'], [1388, 'dada_ming'], [1500, 'kaerka'], [1691, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_dunhuang: [[-550, 'panshu'], [-111, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [386, 'hou_liang_lv'], [400, 'yangguan'], [421, 'juqu_d'], [442, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [787, 'tubo'], [848, 'guiyi'], [1036, 'dangxiang'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1372, 'ming_d'], [1514, 'dongchahatai'], [1646, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_emesa: [[-550, 'jialedi'], [-332, 'maqidun'], [-301, 'sailiugu'], [-64, 'emesa'], [72, 'luoma_diguo'], [260, 'paermila'], [272, 'luoma_diguo'], [395, 'baizanting'], [1260, 'mamuluke'], [1516, 'osman']], // GG第4批补｜GG开局全量补
    city_erzurum: [[-550, 'midi'], [-200, 'sailiugu'], [-66, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [54, 'armenia_arsacid'], [58, 'luoma_diguo'], [63, 'armenia_arsacid'], [114, 'luoma_diguo'], [117, 'armenia_arsacid'], [395, 'baizanting'], [1404, 'aq_qoyunlu'], [1501, 'safawei_d'], [1514, 'osman']], // GG第4批补｜GG开局全量补
    city_eyangling: [[-550, 'baidi'], [-300, 'zhao'], [-228, 'qin'], [-205, 'xiongnu'], [-127, 'han_d'], [9, 'dixiang'], [29, 'xiongnu'], [40, 'han_d'], [188, 'xiongnu'], [217, 'xianbei'], [315, 'daiguo'], [376, 'fushi'], [386, 'tuoba'], [534, 'gaoqi_d'], [552, 'tujue'], [584, 'sui'], [617, 'tujue'], [630, 'tang'], [911, 'shatuo'], [916, 'liao_d'], [1123, 'dajin'], [1212, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1449, 'dada_ming'], [1510, 'tumed'], [1632, 'manzhou_d']],   // GG第1批补
    city_fanyang: [[-550, 'yan'], [-226, 'qin'], [-209, 'yan'], [-204, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [27, 'zhangfeng_jun'], [28, 'han_d'], [191, 'you'], [199, 'yuan_shao'], [205, 'caowei'], [265, 'dongjin'], [319, 'hou_zhao'], [350, 'murong'], [370, 'fushi'], [385, 'murong'], [399, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'douxia'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [755, 'da_yan'], [763, 'lulong'], [911, 'jieyan'], [913, 'shatuo'], [923, 'hou_tang'], [936, 'liao_d'], [1122, 'dajin'], [1213, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第2批补
    city_fengtian: [[-550, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [316, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [386, 'hou_qin'], [417, 'dongjin'], [418, 'helian'], [430, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [618, 'tang'], [901, 'qi_li'], [915, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1129, 'dajin'], [1231, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_fuchun: [[-550, 'panshu'], [-111, 'han_d'], [192, 'champa'], [1306, 'dayue'], [1400, 'dayu_ho'], [1407, 'ming_d'], [1427, 'houli'], [1527, 'mac_dynasty'], [1558, 'yuenan'], [1775, 'houli'], [1786, 'xishan'], [1801, 'yuenan']], // GG第1批补｜GG开局全量补
    city_fuhan: [[-550, 'panshu'], [-111, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [313, 'qianliang'], [347, 'hou_zhao'], [350, 'qianliang'], [367, 'fushi'], [385, 'qifu_d'], [431, 'xihai_d'], [445, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [762, 'tubo'], [1015, 'gusiluo'], [1073, 'song'], [1131, 'dajin'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_fusicheng: [[-550, 'panshu'], [313, 'xihai_d'], [609, 'sui'], [616, 'xihai_d'], [663, 'tubo'], [1008, 'gusiluo'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1373, 'ming_d'], [1509, 'dada_ming'], [1636, 'khoshut'], [1724, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_fuzhou: [[-550, 'panshu'], [-222, 'qin'], [-202, 'minyue'], [-110, 'han_d'], [196, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [618, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [893, 'min'], [946, 'wuyue'], [978, 'song'], [1276, 'yuan_d'], [1368, 'ming_d'], [1645, 'longwu'], [1646, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_ganquanyi: [[-550, 'panshu'], [-111, 'han_d'], [9, 'dixiang'], [23, 'shuoning'], [35, 'han_d'], [215, 'caowei'], [229, 'shu'], [263, 'caowei'], [265, 'dongjin'], [296, 'qiuchi'], [371, 'fushi'], [385, 'qiuchi'], [443, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [955, 'hou_zhou'], [960, 'song'], [1236, 'menggu_d'], [1260, 'yuan_d'], [1371, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_gaochangcheng: [[-550, 'panshu'], [74, 'han_d'], [76, 'chagatai'], [91, 'han_d'], [107, 'chagatai'], [120, 'xiongnu'], [123, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [327, 'qianliang'], [376, 'fushi'], [386, 'hou_liang_lv'], [400, 'yangguan'], [421, 'juqu_d'], [442, 'juqu_d'], [460, 'rouran'], [501, 'gaochang'], [640, 'tang'], [791, 'tubo'], [803, 'huihu'], [866, 'gaochang_huihu'], [1130, 'xiliao'], [1209, 'menggu_d'], [1260, 'yuan_d'], [1347, 'dongchahatai'], [1680, 'zhunge'], [1755, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_gaoque: [[-550, 'panshu'], [-300, 'zhao'], [-215, 'qin'], [-206, 'xiongnu'], [-127, 'han_d'], [221, 'xianbei'], [359, 'helian'], [427, 'tuoba'], [524, 'liuzhen'], [528, 'rouran'], [552, 'tujue'], [581, 'sui'], [617, 'liangshidu'], [628, 'tang'], [911, 'shatuo'], [916, 'liao_d'], [1038, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1388, 'dada_ming'], [1510, 'tumed'], [1635, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_geerdiweng: [[-550, 'ldiya'], [-546, 'aqimeinide'], [-333, 'maqidun'], [-281, 'sailiugu'], [-275, 'jialatai'], [-189, 'pajiama'], [-166, 'jialatai'], [-25, 'luoma_diguo'], [395, 'baizanting'], [1354, 'osman']],   // GG第4批补
    city_geluosite: [[-550, 'panshu'], [43, 'luoma_diguo'], [477, 'subroman_britain'], [577, 'wessex'], [679, 'maixiya'], [918, 'wessex'], [927, 'yinggelan'], [1707, 'buliedian']], // GG第5批补｜GG开局全量补
    city_gradeci: [[-550, 'panshu'], [-35, 'luoma_diguo'], [476, 'heruli'], [493, 'donggete'], [548, 'lunbadi'], [568, 'awaer'], [796, 'falanji'], [1094, 'mazhaer']], // GG第5批补｜GG开局全量补
    city_guanabara: [[-550, 'panshu'], [1500, 'tamoyue'], [1567, 'putaoya']],   // GG开局全量补
    city_guihua: [[-550, 'panshu'], [-300, 'zhao'], [-228, 'qin'], [-202, 'han_d'], [221, 'xianbei'], [315, 'daiguo'], [376, 'fushi'], [386, 'tuoba'], [534, 'gaoqi_d'], [552, 'tujue'], [584, 'sui'], [617, 'tujue'], [630, 'tang'], [682, 'tujue'], [708, 'tang'], [911, 'shatuo'], [916, 'liao_d'], [1123, 'dajin'], [1212, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1449, 'dada_ming'], [1510, 'tumed'], [1632, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_guishancheng: [[-550, 'panshu'], [-329, 'maqidun'], [-312, 'sailiugu'], [-250, 'bactria'], [-170, 'dayuan'], [460, 'yada'], [500, 'fergana_aleda'], [756, 'geluolu'], [819, 'saman'], [992, 'kala'], [1141, 'xiliao'], [1210, 'huarazim'], [1218, 'menggu_d'], [1269, 'ogedei'], [1360, 'tiemuer'], [1504, 'an'], [1599, 'kazakh'], [1630, 'khoja'], [1709, 'kokand']], // GG第3批补｜GG开局全量补
    city_guoneicheng: [[-550, 'hui'], [-107, 'han_d'], [3, 'gaogouli'], [668, 'tang'], [713, 'bohai'], [926, 'liao_d'], [1115, 'dajin'], [1233, 'menggu_d'], [1260, 'yuan_d'], [1371, 'ming_d'], [1591, 'houjin'], [1636, 'manzhou_d']],   // GG第2批补
    city_gusu: [[-550, 'wu'], [-514, 'wu'], [-473, 'yue'], [-306, 'chuguo'], [-222, 'qin'], [-202, 'han_d'], [200, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [621, 'tang'], [898, 'wuyue'], [978, 'song'], [1275, 'yuan_d'], [1356, 'zhangshicheng'], [1367, 'ming_d'], [1645, 'manzhou_d'], [1860, 'taiping'], [1863, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_hakone: [[-550, 'panshu'], [1180, 'genji'], [1336, 'ashikaga'], [1495, 'hojo'], [1590, 'tokugawa']],   // GG开局全量补
    city_hamamatsu: [[-550, 'panshu'], [1338, 'imagawa'], [1568, 'tokugawa']],   // GG开局全量补
    city_hamhung: [[-550, 'hui'], [-108, 'han_d'], [56, 'gaogouli'], [668, 'tang'], [698, 'bohai'], [1107, 'goryeo'], [1109, 'dajin'], [1215, 'dongxia'], [1233, 'menggu_d'], [1260, 'yuan_d'], [1356, 'goryeo'], [1392, 'joseon']], // GG第2批补｜GG开局全量补
    city_hamiwei: [[-550, 'panshu'], [73, 'han_d'], [77, 'xiongnu'], [89, 'han_d'], [107, 'xiongnu'], [119, 'han_d'], [120, 'xiongnu'], [131, 'han_d'], [151, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [350, 'qianliang'], [376, 'fushi'], [386, 'hou_liang_lv'], [400, 'yangguan'], [421, 'juqu_d'], [423, 'rouran'], [456, 'rouran'], [552, 'tujue'], [609, 'sui'], [619, 'gaochang'], [630, 'tang'], [789, 'tubo'], [850, 'guiyi'], [1036, 'gaochang_huihu'], [1130, 'xiliao'], [1209, 'menggu_d'], [1260, 'yuan_d'], [1388, 'dongchahatai'], [1404, 'yiwu'], [1513, 'dongchahatai'], [1680, 'zhunge'], [1697, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_hangzhou: [[-550, 'yue'], [-222, 'qin'], [-202, 'han_d'], [200, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [621, 'tang'], [893, 'wuyue'], [978, 'song'], [1120, 'fangla'], [1121, 'song'], [1276, 'yuan_d'], [1359, 'zhangshicheng'], [1366, 'ming_d'], [1645, 'manzhou_d'], [1861, 'taiping'], [1864, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_hanzhong: [[-550, 'panshu'], [-312, 'qin'], [-206, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [26, 'chengjia'], [36, 'han_d'], [191, 'hanning'], [215, 'caowei'], [219, 'shu'], [263, 'caowei'], [265, 'dongjin'], [302, 'chenghan'], [347, 'dongjin'], [373, 'fushi'], [384, 'dongjin'], [405, 'qiaoshu'], [413, 'dongjin'], [420, 'liusong'], [433, 'qiuchi'], [434, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [504, 'tuoba'], [535, 'nan_liang'], [552, 'yuwen'], [581, 'sui'], [618, 'tang'], [902, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [965, 'song'], [1236, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_hetuala: [[-550, 'hui'], [668, 'tang'], [698, 'bohai'], [926, 'liao_d'], [1115, 'dajin'], [1233, 'menggu_d'], [1387, 'ming_d'], [1403, 'houjin'], [1583, 'houjin']], // GG第2批补｜GG开局全量补
    city_hongzhou: [[-550, 'panshu'], [-202, 'han_d'], [200, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [622, 'tang'], [906, 'yangwu'], [937, 'nantang'], [975, 'song'], [1275, 'yuan_d'], [1358, 'xushouhui'], [1362, 'ming_d'], [1645, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_honolulu: [[-550, 'panshu'], [1400, 'maoyi'], [1795, 'xiaweiyi']],   // GG开局全量补
    city_huixian: [[-550, 'panshu'], [-111, 'han_d'], [220, 'caowei'], [229, 'shu'], [263, 'caowei'], [265, 'dongjin'], [296, 'qiuchi'], [443, 'tuoba'], [477, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [955, 'hou_zhou'], [960, 'song'], [1236, 'menggu_d'], [1260, 'yuan_d'], [1371, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_hulaoguan: [[-550, 'zhou'], [-203, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [384, 'dongjin'], [420, 'liusong'], [423, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [617, 'wagang'], [618, 'wang_zheng'], [621, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1233, 'menggu_d'], [1260, 'yuan_d'], [1358, 'hansong'], [1359, 'yuan_d'], [1368, 'ming_d'], [1641, 'dashun'], [1644, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_huneiduolala: [[-550, 'panshu'], [-82, 'daqiya'], [106, 'luoma_diguo'], [473, 'gepids'], [567, 'awaer'], [803, 'baojialiya'], [1003, 'mazhaer']], // GG第5批补｜GG开局全量补
    city_huojia: [[-550, 'jin'], [-403, 'wei'], [-240, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [190, 'caowei'], [265, 'dongjin'], [310, 'han_zhao'], [319, 'hou_zhao'], [352, 'murong'], [370, 'fushi'], [385, 'murong'], [398, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [619, 'wang_zheng'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [755, 'da_yan'], [759, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1232, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第2批补
    city_jiamachikang: [[-550, 'panshu'], [633, 'tubo'], [1244, 'khon'], [1260, 'yuan_d'], [1354, 'lang_clan'], [1618, 'tsangpa'], [1642, 'khoshut'], [1717, 'zhunge'], [1720, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_jianmenguan: [[-550, 'panshu'], [-316, 'qin'], [-206, 'han_d'], [9, 'dixiang'], [25, 'chengjia'], [36, 'han_d'], [212, 'shu'], [263, 'caowei'], [265, 'dongjin'], [306, 'chenghan'], [347, 'dongjin'], [373, 'fushi'], [385, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [553, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [965, 'song'], [1258, 'menggu_d'], [1260, 'yuan_d'], [1371, 'ming_d'], [1644, 'daxi_ming'], [1646, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_jiataji: [[-550, 'buni'], [-146, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [439, 'wangdaer'], [533, 'baizanting'], [698, 'womaya'], [761, 'abasi'], [800, 'aguelabu'], [909, 'fatimids'], [972, 'zirids'], [1159, 'muwaxide'], [1229, 'hafsids'], [1534, 'osman'], [1535, 'xibanya'], [1574, 'osman']],   // GG第4批补
    city_jiaxing: [[-550, 'wu'], [-222, 'qin'], [-202, 'han_d'], [200, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [889, 'wuyue'], [978, 'song'], [1276, 'yuan_d'], [1356, 'zhangshicheng'], [1366, 'ming_d'], [1645, 'manzhou_d'], [1860, 'taiping'], [1864, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_jicheng: [[-550, 'panshu'], [-300, 'yan'], [-222, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [207, 'caowei'], [265, 'dongjin'], [294, 'murong'], [370, 'fushi'], [384, 'murong'], [407, 'beiyan'], [436, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'tang'], [696, 'qidan_tang'], [717, 'tang'], [761, 'qidan_tang'], [882, 'liao_d'], [1116, 'dajin'], [1215, 'menggu_d'], [1260, 'yuan_d'], [1387, 'ming_d'], [1622, 'houjin'], [1636, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_jiemu: [[-550, 'buni'], [-146, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [439, 'wangdaer'], [533, 'baizanting'], [698, 'womaya'], [761, 'abasi'], [800, 'aguelabu'], [909, 'fatimids'], [972, 'zirids'], [1148, 'xixiliwangguo'], [1160, 'muwaxide'], [1229, 'hafsids'], [1574, 'osman']],   // GG第4批补
    city_jingling: [[-550, 'chuguo'], [-278, 'qin'], [-206, 'chuguo'], [-202, 'han_d'], [9, 'dixiang'], [21, 'lvlin'], [23, 'gengshi'], [26, 'han_d'], [190, 'jingzhou'], [208, 'caowei'], [221, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [554, 'yuwen'], [581, 'sui'], [618, 'liang_shuofang'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1275, 'yuan_d'], [1351, 'xushouhui'], [1364, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_jinsuoguan: [[-550, 'yiqu'], [-272, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [211, 'caowei'], [265, 'dongjin'], [315, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [384, 'hou_qin'], [418, 'helian'], [430, 'tuoba'], [445, 'gaiwu_jun'], [446, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'tang'], [907, 'qi_li'], [915, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1129, 'dajin'], [1230, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_jiuquan: [[-550, 'panshu'], [-121, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [395, 'hou_liang_lv'], [397, 'juqu_d'], [405, 'yangguan'], [420, 'juqu_d'], [441, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [766, 'tubo'], [849, 'guiyi'], [894, 'ganzhou_huihu'], [1028, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1372, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_jiuzi: [[-550, 'wu'], [-109, 'han_d'], [195, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [620, 'tang'], [892, 'yangwu'], [937, 'nantang'], [975, 'song'], [1275, 'yuan_d'], [1355, 'ming_d'], [1645, 'manzhou_d'], [1853, 'taiping'], [1862, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_ju: [[-550, 'zhou'], [-431, 'chuguo'], [-380, 'qi'], [-221, 'qin'], [-209, 'qi'], [-203, 'han_d'], [9, 'dixiang'], [18, 'chimei'], [27, 'qi_zhangbu'], [29, 'han_d'], [198, 'caowei'], [265, 'dongjin'], [323, 'hou_zhao'], [350, 'duanqi'], [356, 'murong'], [370, 'fushi'], [384, 'dongjin'], [399, 'murong'], [410, 'dongjin'], [420, 'liusong'], [468, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [619, 'douxia'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [765, 'ziqing'], [819, 'tang'], [889, 'pinglu_wang'], [903, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1128, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1215, 'menggu_d'], [1260, 'yuan_d'], [1367, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_juyongguan: [[-550, 'yan'], [-226, 'qin'], [-209, 'yan'], [-202, 'han_d'], [-195, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [319, 'hou_zhao'], [350, 'murong'], [370, 'fushi'], [385, 'murong'], [386, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'tang'], [913, 'shatuo'], [923, 'hou_tang'], [936, 'liao_d'], [1123, 'dajin'], [1213, 'menggu_d'], [1260, 'yuan_d'], [1271, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第2批补
    city_kaesong: [[-550, 'panshu'], [-108, 'han_d'], [190, 'gongsun_d'], [238, 'caowei'], [265, 'dongjin'], [314, 'baiji'], [475, 'gaogouli'], [668, 'tang'], [675, 'xinluo'], [901, 'goryeo'], [1392, 'joseon']], // GG第2批补｜GG开局全量补
    city_karakorum: [[-550, 'panshu'], [217, 'xianbei'], [330, 'rouran'], [552, 'tujue'], [630, 'xueyantuo'], [646, 'tang'], [682, 'tujue'], [744, 'huihu'], [840, 'keerkezi'], [924, 'liao_d'], [1125, 'kereyid'], [1203, 'menggu_d'], [1260, 'helin_hanting'], [1264, 'yuan_d'], [1388, 'dada_ming'], [1500, 'kaerka'], [1691, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_kathmandu: [[-550, 'panshu'], [1200, 'malla'], [1768, 'gurkha']],   // GG开局全量补
    city_kokand: [[-550, 'panshu'], [-101, 'dayuan'], [460, 'yada'], [500, 'fergana_aleda'], [555, 'fergana_aleda'], [715, 'fergana_aleda'], [756, 'geluolu'], [819, 'saman'], [992, 'kala'], [1141, 'xiliao'], [1210, 'huarazim'], [1218, 'menggu_d'], [1269, 'ogedei'], [1360, 'tiemuer'], [1504, 'an'], [1599, 'kazakh'], [1630, 'khoja'], [1709, 'kokand']], // GG第3批补｜GG开局全量补
    city_kuaiji: [[-550, 'yue'], [-490, 'yue'], [-306, 'chuguo'], [-222, 'qin'], [-202, 'han_d'], [196, 'sunwu_d'], [280, 'dongjin'], [399, 'sunen_jun'], [400, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [590, 'sui'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [896, 'wuyue'], [978, 'song'], [1276, 'yuan_d'], [1356, 'zhangshicheng'], [1366, 'ming_d'], [1645, 'lujian'], [1646, 'manzhou_d'], [1861, 'taiping'], [1863, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_kulun: [[-550, 'panshu'], [217, 'xianbei'], [330, 'rouran'], [487, 'gaoche'], [520, 'rouran'], [552, 'tujue'], [630, 'xueyantuo'], [646, 'tang'], [682, 'tujue'], [744, 'huihu'], [840, 'keerkezi'], [924, 'liao_d'], [1000, 'kereyid'], [1203, 'menggu_d'], [1260, 'helin_hanting'], [1264, 'yuan_d'], [1388, 'dada_ming'], [1500, 'kaerka'], [1691, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_kungang: [[-550, 'panshu'], [50, 'shache'], [61, 'qiuci'], [648, 'tang'], [790, 'tubo'], [866, 'gaochang_huihu'], [1000, 'kala'], [1134, 'xiliao'], [1218, 'menggu_d'], [1269, 'ogedei'], [1347, 'dongchahatai'], [1514, 'yarkand'], [1680, 'zhunge'], [1755, 'khoja'], [1758, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_kunyang: [[-550, 'chuguo'], [-301, 'han'], [-291, 'wei'], [-230, 'qin'], [-206, 'han'], [-205, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [26, 'han_d'], [196, 'caowei'], [265, 'dongjin'], [311, 'han_zhao'], [319, 'hou_zhao'], [352, 'murong'], [370, 'fushi'], [384, 'dongjin'], [394, 'hou_qin'], [416, 'dongjin'], [420, 'liusong'], [423, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [619, 'wang_zheng'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1127, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1232, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1641, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_kyoto: [[-550, 'panshu'], [794, 'yamato'], [1185, 'genji'], [1333, 'nanchou'], [1336, 'ashikaga'], [1568, 'oda'], [1582, 'toyotomi'], [1615, 'tokugawa']], // GG第2批补｜GG开局全量补
    city_lansi: [[-550, 'panshu'], [-57, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [260, 'gallic_empire'], [274, 'luoma_diguo'], [457, 'soissons'], [486, 'falanji'], [987, 'gaolu']], // GG第5批补｜GG开局全量补
    city_lanzhou: [[-550, 'panshu'], [-214, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [25, 'shuoning'], [32, 'han_d'], [185, 'liangzhou'], [190, 'xiliangjun'], [199, 'han_d'], [214, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [346, 'hou_zhao'], [350, 'qianliang'], [376, 'fushi'], [385, 'qifu_d'], [400, 'hou_qin'], [409, 'qifu_d'], [430, 'xihai_d'], [439, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'xue_qin'], [618, 'tang'], [763, 'tubo'], [1008, 'gusiluo'], [1041, 'dangxiang'], [1081, 'song'], [1131, 'dajin'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_latajiya: [[-550, 'jialedi'], [-300, 'sailiugu'], [-64, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [638, 'maidina'], [661, 'womaya'], [750, 'abasi'], [944, 'hamdanid'], [970, 'baizanting'], [1108, 'antioch_principality'], [1188, 'ayoubu'], [1260, 'antioch_principality'], [1268, 'mamuluke'], [1516, 'osman']], // GG第4批补｜GG开局全量补
    city_ledou: [[-550, 'panshu'], [-121, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [386, 'hou_liang_lv'], [397, 'tufa_d'], [414, 'qifu_d'], [431, 'juqu_d'], [439, 'xihai_d'], [445, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [761, 'tubo'], [960, 'liugubu'], [1008, 'gusiluo'], [1103, 'song'], [1136, 'dangxiang'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_ledu: [[-550, 'panshu'], [-60, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [386, 'hou_liang_lv'], [398, 'tufa_d'], [414, 'qifu_d'], [431, 'xihai_d'], [450, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [710, 'tubo'], [1008, 'gusiluo'], [1104, 'song'], [1131, 'dajin'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_leweizhai: [[-550, 'panshu'], [638, 'tubo'], [1253, 'yuan_d'], [1372, 'ming_d'], [1407, 'jinchuan_g'], [1776, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_liaocheng: [[-550, 'jiangqi'], [-221, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [313, 'hou_zhao'], [350, 'ranwei_d'], [352, 'murong'], [370, 'fushi'], [385, 'murong'], [398, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'yuwen_xu'], [619, 'douxia'], [621, 'tang'], [763, 'tianxiong'], [915, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1127, 'dajin'], [1214, 'menggu_d'], [1260, 'yuan_d'], [1271, 'yuan_d'], [1368, 'ming_d'], [1399, 'jianwen'], [1402, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_lier: [[-550, 'panshu'], [-57, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [457, 'soissons'], [486, 'falanji'], [843, 'falanji'], [862, 'didi'], [1384, 'bogendigongguo'], [1477, 'habusibao'], [1640, 'gaolu']], // GG第5批补｜GG开局全量补
    city_linfen: [[-550, 'jin'], [-403, 'han'], [-230, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [202, 'caowei'], [265, 'dongjin'], [309, 'han_zhao'], [319, 'hou_zhao'], [351, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [576, 'yuwen'], [581, 'sui'], [617, 'tang'], [620, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [901, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1218, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_lingju: [[-550, 'panshu'], [-176, 'xiongnu'], [-121, 'han_d'], [9, 'dixiang'], [23, 'dou_hexi'], [36, 'han_d'], [184, 'liangzhou'], [190, 'xiliangjun'], [199, 'caowei'], [215, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [386, 'hou_liang_lv'], [397, 'tufa_d'], [414, 'qifu_d'], [429, 'juqu_d'], [439, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'xue_qin'], [618, 'tang'], [763, 'tubo'], [861, 'guiyi'], [960, 'liugubu'], [1008, 'gusiluo'], [1038, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1372, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_lingqu: [[-550, 'panshu'], [-214, 'qin'], [-206, 'nanyue'], [-111, 'han_d'], [221, 'sunwu_d'], [265, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [621, 'tang'], [900, 'machu'], [951, 'nanhan'], [971, 'song'], [1277, 'yuan_d'], [1368, 'ming_d'], [1646, 'longwu'], [1650, 'manzhou_d'], [1652, 'longwu'], [1653, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_lingshiguan: [[-550, 'jin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [304, 'han_zhao'], [319, 'hou_zhao'], [351, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [576, 'yuwen'], [581, 'sui'], [617, 'tang'], [890, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [979, 'song'], [1126, 'dajin'], [1218, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_lingzhou: [[-550, 'yiqu'], [-272, 'qin'], [-205, 'xiongnu'], [-127, 'han_d'], [9, 'dixiang'], [24, 'dou_hexi'], [30, 'han_d'], [214, 'caowei'], [265, 'dongjin'], [407, 'helian'], [430, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [618, 'tang'], [914, 'dangxiang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1002, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_linzheng: [[-550, 'panshu'], [-202, 'han_d'], [220, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [621, 'tang'], [896, 'machu'], [951, 'wuping'], [963, 'song'], [1276, 'yuan_d'], [1364, 'ming_d'], [1647, 'manzhou_d'], [1652, 'longwu'], [1653, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_lishi: [[-550, 'baidi'], [-307, 'zhao'], [-228, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [216, 'caowei'], [265, 'dongjin'], [304, 'han_zhao'], [319, 'hou_zhao'], [351, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [576, 'yuwen'], [581, 'sui'], [617, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [883, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [979, 'song'], [1126, 'dajin'], [1218, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_longwan: [[-550, 'panshu'], [-300, 'yan'], [-222, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [190, 'gongsun_d'], [238, 'caowei'], [265, 'dongjin'], [311, 'gaogouli'], [668, 'tang'], [756, 'bohai'], [926, 'liao_d'], [1117, 'dajin'], [1216, 'dongxia'], [1233, 'menggu_d'], [1260, 'yuan_d'], [1371, 'ming_d'], [1621, 'houjin'], [1636, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_longxi: [[-550, 'qin'], [-272, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [23, 'shuoning'], [34, 'han_d'], [187, 'liangzhou'], [190, 'xiliangjun'], [199, 'han_d'], [214, 'caowei'], [265, 'dongjin'], [317, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [385, 'qifu_d'], [431, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'xue_qin'], [618, 'tang'], [762, 'tubo'], [1008, 'gusiluo'], [1052, 'song'], [1131, 'dajin'], [1235, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_loulan: [[-550, 'panshu'], [445, 'tuoba'], [490, 'xihai_d'], [609, 'sui'], [618, 'xihai_d'], [635, 'tang'], [787, 'tubo'], [850, 'guiyi'], [1036, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1347, 'dongchahatai'], [1514, 'yarkand'], [1680, 'zhunge'], [1758, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_lueyang: [[-550, 'panshu'], [-316, 'qin'], [-206, 'han_d'], [9, 'dixiang'], [26, 'chengjia'], [35, 'han_d'], [191, 'hanning'], [215, 'caowei'], [219, 'shu'], [263, 'caowei'], [265, 'dongjin'], [296, 'qiuchi'], [371, 'fushi'], [385, 'qiuchi'], [443, 'tuoba'], [535, 'nan_liang'], [553, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [965, 'song'], [1236, 'menggu_d'], [1260, 'yuan_d'], [1371, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_luntai: [[-550, 'panshu'], [-101, 'han_d'], [220, 'qiuci'], [648, 'tang'], [790, 'tubo'], [866, 'gaochang_huihu'], [1130, 'xiliao'], [1209, 'menggu_d'], [1269, 'ogedei'], [1347, 'dongchahatai'], [1514, 'yarkand'], [1680, 'zhunge'], [1758, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_luoxie: [[-550, 'panshu'], [633, 'tubo'], [1244, 'khon'], [1247, 'menggu_d'], [1260, 'yuan_d'], [1354, 'lang_clan'], [1618, 'tsangpa'], [1642, 'khoshut'], [1717, 'zhunge'], [1720, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_luxiweng: [[-550, 'panshu'], [-512, 'aqimeinide'], [-479, 'seleisi'], [-341, 'maqidun'], [-280, 'seleisi'], [-168, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1361, 'osman']],   // GG开局全量补
    city_magedebao: [[-550, 'panshu'], [477, 'old_saxons'], [805, 'falanji'], [889, 'wende'], [1680, 'asikanani']], // GG第5批补｜GG开局全量补
    city_malacca: [[-550, 'panshu'], [1400, 'malacca'], [1511, 'putaoya'], [1641, 'nidelan'], [1795, 'buliedian']], // GG第1批补｜GG开局全量补
    city_malisi: [[-550, 'malli'], [-326, 'maqidun'], [-322, 'kongque'], [-180, 'yinduxila'], [60, 'guishuang'], [240, 'sashan'], [460, 'yanda'], [712, 'womaya'], [750, 'abasi'], [1006, 'jiazini'], [1186, 'huluo'], [1206, 'deli'], [1528, 'mowoer'], [1752, 'dulan_d'], [1818, 'xike'], [1849, 'buliedian']], // GG第3批补｜GG开局全量补
    city_mengcheng: [[-550, 'zhou'], [-223, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [420, 'liusong'], [467, 'tuoba'], [527, 'nan_liang'], [548, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [619, 'wang_zheng'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1129, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1234, 'menggu_d'], [1260, 'yuan_d'], [1351, 'hansong'], [1366, 'ming_d'], [1645, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_mengmao: [[-550, 'panshu'], [762, 'nanzhao'], [937, 'dali'], [1254, 'menggu_d'], [1260, 'yuan_d'], [1276, 'yuan_d'], [1340, 'luchuan'], [1441, 'ming_d'], [1659, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_merv: [[-550, 'panshu'], [-530, 'aqimeinide'], [-329, 'maqidun'], [-321, 'sailiugu'], [-312, 'sailiugu'], [-115, 'ansxi'], [226, 'sashan'], [651, 'maidina'], [661, 'womaya'], [748, 'abasi'], [821, 'tahirid'], [873, 'xisi'], [900, 'saman'], [999, 'jiazini'], [1037, 'seljuq'], [1194, 'huarazim'], [1221, 'menggu_d'], [1256, 'yilihanguo_d'], [1381, 'tiemuer'], [1507, 'an'], [1510, 'safawei_d'], [1785, 'buhala']], // GG第3批补｜GG开局全量补
    city_messina: [[-550, 'panshu'], [-264, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'heruli'], [493, 'donggete'], [535, 'baizanting'], [843, 'aguelabu'], [909, 'fatimids'], [948, 'kalbids'], [1060, 'xixiliwangguo'], [1061, 'xixiliwangguo'], [1282, 'alagong'], [1479, 'xibanya'], [1713, 'safuyi'], [1720, 'habusibao'], [1735, 'panshu'], [1816, 'liangxixili'], [1860, 'yidali_wangguo']], // GG第5批补｜2026-11-18 无色段 panshu｜GG开局全量补
    city_mianyang: [[-550, 'panshu'], [-316, 'qin'], [-206, 'han_d'], [9, 'dixiang'], [24, 'chengjia'], [35, 'han_d'], [212, 'shu'], [263, 'caowei'], [265, 'dongjin'], [304, 'chenghan'], [347, 'dongjin'], [373, 'fushi'], [384, 'dongjin'], [405, 'qiaoshu'], [413, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [553, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [965, 'song'], [1258, 'menggu_d'], [1260, 'yuan_d'], [1371, 'ming_d'], [1644, 'daxi_ming'], [1646, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_milan: [[-550, 'panshu'], [-222, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'heruli'], [493, 'donggete'], [553, 'baizanting'], [569, 'lunbadi'], [774, 'falanji'], [962, 'wende'], [1155, 'lombard_league'], [1162, 'shiwaben'], [1167, 'lombard_league'], [1395, 'milan_duchy'], [1515, 'gaolu'], [1521, 'habusibao'], [1805, 'gaolu'], [1815, 'habusibao'], [1859, 'yidali_wangguo']], // GG第5批补｜GG开局全量补
    city_mosike: [[-550, 'panshu'], [1147, 'suzidaer'], [1283, 'eluosi_diguo']],   // GG开局全量补
    city_mulingguan: [[-550, 'jiangqi'], [-203, 'han_d'], [9, 'dixiang'], [23, 'qi_zhangbu'], [29, 'han_d'], [193, 'yuan_shao'], [205, 'caowei'], [265, 'dongjin'], [323, 'hou_zhao'], [350, 'duanqi'], [356, 'murong'], [370, 'fushi'], [384, 'dongjin'], [399, 'murong'], [409, 'dongjin'], [420, 'liusong'], [469, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [619, 'douxia'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [765, 'ziqing'], [819, 'tang'], [889, 'pinglu_wang'], [903, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1128, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1213, 'menggu_d'], [1260, 'yuan_d'], [1367, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_nanjing: [[-550, 'wu'], [-473, 'yue'], [-333, 'chuguo'], [-223, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [195, 'sunwu_d'], [280, 'dongjin'], [403, 'huanchu'], [404, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [620, 'tang'], [623, 'fusong'], [624, 'tang'], [902, 'yangwu'], [937, 'nantang'], [975, 'song'], [1275, 'yuan_d'], [1356, 'ming_d'], [1399, 'jianwen'], [1402, 'ming_d'], [1645, 'manzhou_d'], [1853, 'taiping'], [1864, 'manzhou_d']],
    city_nanyang: [[-550, 'chuguo'], [-272, 'qin'], [-206, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [26, 'han_d'], [190, 'zhongjia'], [193, 'jingzhou'], [196, 'xiliangjun'], [199, 'caowei'], [265, 'dongjin'], [320, 'hou_zhao'], [352, 'dongjin'], [370, 'fushi'], [384, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [498, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [906, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1131, 'liu_qi'], [1134, 'song'], [1141, 'dajin'], [1233, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1641, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_nieduo: [[-550, 'panshu'], [600, 'tujue'], [700, 'xiaobolu'], [754, 'tang'], [756, 'tubo'], [1190, 'balti'], [1840, 'xike'], [1846, 'buliedian']], // GG第3批补｜GG开局全量补
    city_ningan: [[-550, 'panshu'], [698, 'bohai'], [926, 'liao_d'], [1115, 'dajin'], [1216, 'dongxia'], [1233, 'menggu_d'], [1260, 'yuan_d'], [1389, 'ming_d'], [1607, 'houjin'], [1636, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_ningyuan: [[-550, 'panshu'], [-222, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [294, 'murong'], [370, 'fushi'], [384, 'murong'], [407, 'beiyan'], [436, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'tang'], [763, 'lulong'], [911, 'jieyan'], [913, 'shatuo'], [916, 'liao_d'], [1123, 'dajin'], [1215, 'menggu_d'], [1260, 'yuan_d'], [1371, 'ming_d'], [1381, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_nis: [[-550, 'panshu'], [-29, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [809, 'baojialiya'], [1018, 'baizanting'], [1185, 'saierweiya'], [1386, 'osman']],   // GG开局全量补
    city_nixibisi: [[-550, 'jialedi'], [-331, 'maqidun'], [-301, 'sailiugu'], [-129, 'ansxi'], [115, 'luoma_diguo'], [117, 'ansxi'], [195, 'luoma_diguo'], [238, 'sashan'], [243, 'luoma_diguo'], [363, 'sashan'], [640, 'maidina'], [661, 'womaya'], [750, 'abasi'], [1085, 'seljuq'], [1127, 'antiaokegongguo'], [1198, 'ayoubu'], [1260, 'yilihanguo_d'], [1404, 'aq_qoyunlu'], [1507, 'safawei_d'], [1516, 'osman']], // GG第4批补｜GG开局全量补
    city_numantia: [[-550, 'panshu'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete'], [714, 'womaya'], [756, 'hou_womaya'], [1086, 'mulabite'], [1119, 'alagong'], [1135, 'kasidiliya'], [1479, 'xibanya']], // GG第5批补｜GG开局全量补
    city_osaka: [[-550, 'panshu'], [645, 'yamato'], [1185, 'genji'], [1333, 'ashikaga'], [1496, 'kaga_d'], [1580, 'oda'], [1583, 'toyotomi'], [1615, 'tokugawa']], // GG第2批补｜GG开局全量补
    city_pelina: [[-550, 'panshu'], [-352, 'maqidun'], [-196, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1393, 'osman']],   // GG开局全量补
    city_pengcheng: [[-550, 'zhou'], [-202, 'han_d'], [198, 'caowei'], [265, 'dongjin'], [420, 'liusong'], [466, 'tuoba'], [534, 'gaoqi_d'], [575, 'chen'], [577, 'yuwen'], [581, 'sui'], [621, 'tang'], [898, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1129, 'dajin'], [1233, 'menggu_d'], [1260, 'yuan_d'], [1271, 'yuan_d'], [1351, 'hansong'], [1352, 'yuan_d'], [1366, 'ming_d'], [1645, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_puyang: [[-550, 'zhou'], [-242, 'qin'], [-208, 'chuguo'], [-205, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [191, 'caowei'], [194, 'lvbu'], [195, 'caowei'], [265, 'dongjin'], [398, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [621, 'tang'], [907, 'hou_liang'], [923, 'shatuo'], [924, 'hou_tang'], [936, 'hou_jin'], [951, 'hou_zhou'], [960, 'song'], [1127, 'dajin'], [1215, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_pyongyang: [[-550, 'panshu'], [-194, 'wiman_joseon'], [-108, 'han_d'], [190, 'gongsun_d'], [238, 'caowei'], [265, 'dongjin'], [313, 'gaogouli'], [668, 'tang'], [676, 'xinluo'], [918, 'goryeo'], [1392, 'joseon'], [1592, 'toyotomi'], [1593, 'joseon']], // GG第2批补｜GG开局全量补
    city_qiaojun: [[-550, 'zhou'], [-538, 'chuguo'], [-224, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [24, 'liuyong_liang'], [27, 'han_d'], [196, 'caowei'], [265, 'dongjin'], [317, 'dongjin'], [322, 'hou_zhao'], [337, 'dongjin'], [364, 'murong'], [370, 'fushi'], [384, 'dongjin'], [420, 'liusong'], [466, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [619, 'wang_zheng'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1127, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1232, 'menggu_d'], [1260, 'yuan_d'], [1355, 'hansong'], [1358, 'yuan_d'], [1366, 'ming_d'], [1645, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_qingchi: [[-550, 'jiangqi'], [-284, 'yan'], [-222, 'qin'], [-209, 'zhao'], [-204, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [191, 'yuan_shao'], [205, 'caowei'], [265, 'dongjin'], [314, 'hou_zhao'], [350, 'duanqi'], [356, 'murong'], [370, 'fushi'], [384, 'murong'], [398, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'douxia'], [621, 'tang'], [826, 'henghai'], [829, 'tang'], [885, 'yichang'], [898, 'lulong'], [912, 'jieyan'], [913, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1214, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_qingliuguan: [[-550, 'wu'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [536, 'nan_liang'], [552, 'gaoqi_d'], [573, 'chen'], [579, 'yuwen'], [581, 'sui'], [589, 'sui'], [620, 'tang'], [892, 'yangwu'], [937, 'nantang'], [956, 'hou_zhou'], [960, 'song'], [1275, 'yuan_d'], [1355, 'ming_d'], [1645, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_qingtang: [[-550, 'panshu'], [-121, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [386, 'hou_liang_lv'], [397, 'tufa_d'], [414, 'qifu_d'], [431, 'juqu_d'], [439, 'xihai_d'], [450, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [714, 'tubo'], [729, 'tang'], [741, 'tubo'], [749, 'tang'], [960, 'liugubu'], [1008, 'gusiluo'], [1104, 'song'], [1136, 'dangxiang'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_qishan: [[-550, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [27, 'han_d'], [192, 'xiliangjun'], [199, 'han_d'], [211, 'caowei'], [265, 'dongjin'], [296, 'qiwanyian_jun'], [299, 'dongjin'], [316, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [386, 'hou_qin'], [394, 'hou_qin'], [417, 'dongjin'], [418, 'helian'], [430, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'tang'], [887, 'qi_li'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1130, 'dajin'], [1231, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_qucheng: [[-550, 'zhou'], [-221, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [511, 'nan_liang'], [549, 'gaoqi_d'], [573, 'chen'], [578, 'yuwen'], [581, 'sui'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [892, 'yangwu'], [937, 'nantang'], [958, 'hou_zhou'], [960, 'song'], [1275, 'yuan_d'], [1356, 'zhangshicheng'], [1366, 'ming_d'], [1645, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_qufu: [[-550, 'kong_d'], [-249, 'chuguo'], [-223, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [319, 'hou_zhao'], [351, 'dongjin'], [365, 'murong'], [370, 'fushi'], [384, 'dongjin'], [399, 'murong'], [410, 'dongjin'], [420, 'liusong'], [469, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [621, 'tang'], [897, 'hou_liang'], [923, 'shatuo'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [952, 'hou_zhou'], [960, 'song'], [1128, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1214, 'menggu_d'], [1260, 'yuan_d'], [1367, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_qunvcheng: [[-550, 'panshu'], [606, 'jieri'], [770, 'boluo'], [816, 'gurjara'], [1018, 'jiazini'], [1194, 'huluo'], [1206, 'deli'], [1526, 'mowoer'], [1801, 'buliedian']], // GG第3批补｜GG开局全量补
    city_quwo: [[-550, 'jin'], [-403, 'wei'], [-224, 'qin'], [-205, 'han_d'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [304, 'han_zhao'], [318, 'jinzhun_jun'], [319, 'hou_zhao'], [351, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [576, 'yuwen'], [581, 'sui'], [617, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [901, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1218, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_rennes: [[-550, 'panshu'], [-56, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [477, 'subroman_britain'], [509, 'falanji'], [851, 'bulietani'], [1341, 'gaolu']], // GG第5批补｜GG开局全量补
    city_rhodes: [[-550, 'panshu'], [-164, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1310, 'maerta_qishi'], [1522, 'osman']], // GG第4批补｜GG开局全量补
    city_sabi: [[-550, 'panshu'], [-18, 'baiji'], [660, 'tang'], [671, 'xinluo'], [900, 'later_baekje'], [936, 'goryeo'], [1392, 'joseon']], // GG第2批补｜GG开局全量补
    city_saigede: [[-550, 'panshu'], [375, 'xiongren'], [454, 'gepids'], [567, 'awaer'], [795, 'falanji'], [803, 'baojialiya'], [896, 'mazhaer']], // GG第5批补｜GG开局全量补
    city_salahesi: [[-550, 'panshu'], [226, 'sashan'], [651, 'maidina'], [661, 'womaya'], [748, 'abasi'], [821, 'tahirid'], [873, 'xisi'], [900, 'saman'], [999, 'jiazini'], [1038, 'seljuq'], [1194, 'huarazim'], [1221, 'menggu_d'], [1256, 'yilihanguo_d'], [1381, 'tiemuer'], [1507, 'an'], [1510, 'safawei_d']], // GG第3批补｜GG开局全量补
    city_salhu: [[-550, 'panshu'], [-108, 'han_d'], [190, 'gongsun_d'], [238, 'caowei'], [265, 'dongjin'], [319, 'murong'], [339, 'gaogouli'], [667, 'tang'], [818, 'bohai'], [926, 'liao_d'], [1116, 'dajin'], [1216, 'menggu_d'], [1260, 'yuan_d'], [1387, 'ming_d'], [1619, 'houjin'], [1636, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_salonica: [[-550, 'maqidun'], [-168, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1204, 'latin_empire'], [1224, 'epirus_despotate'], [1246, 'baizanting'], [1383, 'osman']],
    city_shache: [[-550, 'panshu'], [61, 'yuchi'], [62, 'shache'], [87, 'shache'], [88, 'yuchi'], [560, 'tujue'], [648, 'tang'], [790, 'tubo'], [851, 'yuchi'], [1006, 'kala'], [1134, 'xiliao'], [1218, 'menggu_d'], [1269, 'ogedei'], [1347, 'dongchahatai'], [1514, 'yarkand'], [1680, 'zhunge'], [1757, 'khoja'], [1759, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_shandan: [[-550, 'panshu'], [-176, 'xiongnu'], [-121, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [386, 'hou_liang_lv'], [397, 'juqu_d'], [439, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [766, 'tubo'], [850, 'guiyi'], [894, 'ganzhou_huihu'], [1028, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1372, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_shangdang: [[-550, 'jin'], [-403, 'han'], [-262, 'zhao'], [-260, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [191, 'yuan_shao'], [206, 'caowei'], [265, 'dongjin'], [309, 'han_zhao'], [319, 'hou_zhao'], [352, 'murong'], [370, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'tang'], [843, 'zhao_yi'], [844, 'tang'], [890, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1220, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_shangqiu: [[-550, 'zhou'], [-286, 'wei'], [-254, 'chuguo'], [-224, 'qin'], [-209, 'zhangchu'], [-208, 'chuguo'], [-202, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [24, 'liuyong_liang'], [26, 'han_d'], [195, 'caowei'], [265, 'dongjin'], [423, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [621, 'tang'], [757, 'da_yan'], [759, 'tang'], [899, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1127, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1233, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_shangyong: [[-550, 'chuguo'], [-273, 'qin'], [-206, 'han_d'], [9, 'dixiang'], [25, 'chengjia'], [36, 'han_d'], [215, 'caowei'], [219, 'shu'], [220, 'caowei'], [265, 'dongjin'], [330, 'hou_zhao'], [332, 'dongjin'], [373, 'fushi'], [384, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [552, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1275, 'yuan_d'], [1368, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_shanhaiguan: [[-550, 'yan'], [-222, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [319, 'hou_zhao'], [338, 'murong'], [370, 'fushi'], [385, 'murong'], [407, 'beiyan'], [436, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'tang'], [763, 'lulong'], [911, 'jieyan'], [913, 'shatuo'], [923, 'liao_d'], [1123, 'dajin'], [1215, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1381, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_shenglong: [[-550, 'panshu'], [-207, 'nanyue'], [-111, 'han_d'], [9, 'dixiang'], [29, 'han_d'], [40, 'luoyue'], [42, 'han_d'], [210, 'sunwu_d'], [226, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [548, 'nan_liang'], [602, 'sui'], [622, 'tang'], [930, 'nanhan'], [939, 'daquyue'], [1010, 'dayue'], [1400, 'dayu_ho'], [1407, 'ming_d'], [1427, 'houli'], [1527, 'mac_dynasty'], [1592, 'houli'], [1786, 'xishan'], [1802, 'yuenan']], // GG第1批补｜GG开局全量补
    city_shule: [[-550, 'panshu'], [73, 'qiuci'], [74, 'shule'], [648, 'tang'], [790, 'tubo'], [840, 'kala'], [1134, 'xiliao'], [1218, 'menggu_d'], [1269, 'ogedei'], [1347, 'dongchahatai'], [1514, 'yarkand'], [1680, 'zhunge'], [1755, 'khoja'], [1759, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_shunchang: [[-550, 'zhou'], [-221, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [319, 'hou_zhao'], [351, 'dongjin'], [370, 'fushi'], [384, 'dongjin'], [420, 'liusong'], [467, 'tuoba'], [527, 'nan_liang'], [549, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [621, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1141, 'dajin'], [1234, 'menggu_d'], [1260, 'yuan_d'], [1271, 'yuan_d'], [1351, 'hansong'], [1366, 'ming_d'], [1645, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_sofia: [[-550, 'panshu'], [29, 'luoma_diguo'], [395, 'baizanting'], [809, 'baojialiya'], [1018, 'baizanting'], [1195, 'baojialiya2'], [1382, 'osman']],   // GG开局全量补
    city_songzhou: [[-550, 'panshu'], [-111, 'han_d'], [221, 'shu'], [263, 'caowei'], [265, 'dongjin'], [304, 'chenghan'], [347, 'xihai_d'], [566, 'yuwen'], [581, 'sui'], [618, 'tang'], [907, 'qianshu'], [934, 'hou_shu'], [965, 'song'], [1253, 'menggu_d'], [1260, 'yuan_d'], [1379, 'ming_d'], [1646, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_suiye: [[-550, 'sijitai'], [552, 'tujue'], [679, 'tang'], [719, 'tujishi'], [739, 'tang'], [766, 'geluolu'], [840, 'kala'], [1134, 'xiliao'], [1218, 'menggu_d'], [1269, 'ogedei'], [1347, 'dongchahatai'], [1465, 'kazakh'], [1680, 'zhunge'], [1755, 'manzhou_d'], [1825, 'kokand'], [1862, 'eluosi_diguo']], // GG第3批补｜GG开局全量补
    city_tainan: [[-550, 'panshu'], [1624, 'nidelan'], [1662, 'ming_zheng'], [1683, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_talas: [[-550, 'sijitai'], [-160, 'kangju'], [-44, 'xiongnu'], [-36, 'kangju'], [450, 'yada'], [552, 'tujue'], [657, 'tang'], [704, 'tujishi'], [766, 'geluolu'], [840, 'kala'], [1134, 'xiliao'], [1218, 'menggu_d'], [1269, 'ogedei'], [1347, 'dongchahatai'], [1465, 'kazakh'], [1826, 'kokand'], [1864, 'eluosi_diguo']], // GG第3批补｜GG开局全量补
    city_teerier: [[-550, 'panshu'], [-53, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [260, 'gallic_empire'], [274, 'luoma_diguo'], [275, 'alamanni'], [277, 'luoma_diguo'], [481, 'falanji'], [925, 'wende'], [1794, 'gaolu'], [1815, 'panshu']], // GG第5批补｜2026-11-18 无色段 panshu｜GG开局全量补
    city_tenochtitlan: [[-550, 'panshu'], [1325, 'aztec'], [1521, 'xibanya']],   // GG开局全量补
    city_tianjinguan: [[-550, 'jin'], [-260, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [304, 'han_zhao'], [319, 'hou_zhao'], [352, 'murong'], [370, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [576, 'yuwen'], [581, 'sui'], [618, 'tang'], [908, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1220, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_tianshui: [[-550, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [23, 'shuoning'], [34, 'han_d'], [187, 'liangzhou'], [189, 'han_d'], [213, 'caowei'], [265, 'dongjin'], [317, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [386, 'hou_qin'], [418, 'helian'], [422, 'qifu_d'], [428, 'helian'], [430, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'xue_qin'], [618, 'tang'], [763, 'tubo'], [849, 'tang'], [902, 'qi_li'], [915, 'qianshu'], [925, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_shu'], [955, 'hou_zhou'], [960, 'song'], [1128, 'dajin'], [1235, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_tongguan: [[-550, 'jin'], [-403, 'wei'], [-332, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [27, 'han_d'], [191, 'xiliangjun'], [199, 'han_d'], [211, 'caowei'], [265, 'dongjin'], [311, 'han_zhao'], [329, 'hou_zhao'], [350, 'fushi'], [386, 'hou_qin'], [417, 'dongjin'], [418, 'helian'], [426, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'tang'], [756, 'da_yan'], [757, 'tang'], [784, 'lihuaiguang_jun'], [785, 'tang'], [880, 'huangwang'], [883, 'tang'], [901, 'hou_liang'], [923, 'shatuo'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [948, 'lishouzhen_jun'], [949, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1127, 'dajin'], [1234, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_tongwancheng: [[-550, 'panshu'], [413, 'helian'], [427, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'liangshidu'], [628, 'tang'], [881, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1471, 'dada_ming'], [1510, 'tumed'], [1635, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_tuodongcheng: [[-550, 'panshu'], [-109, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [214, 'shu'], [223, 'sou'], [225, 'shu'], [263, 'caowei'], [265, 'dongjin'], [333, 'chenghan'], [339, 'dongjin'], [420, 'cuanshi'], [748, 'nanzhao'], [937, 'dali'], [1254, 'menggu_d'], [1260, 'yuan_d'], [1381, 'ming_d'], [1659, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_tuokexun: [[-550, 'panshu'], [-67, 'han_d'], [9, 'dixiang'], [13, 'xiongnu'], [74, 'chagatai'], [91, 'chagatai'], [120, 'xiongnu'], [124, 'chagatai'], [450, 'rouran'], [501, 'gaochang'], [640, 'tang'], [791, 'tubo'], [803, 'huihu'], [866, 'gaochang_huihu'], [1130, 'xiliao'], [1209, 'menggu_d'], [1260, 'yuan_d'], [1347, 'dongchahatai'], [1514, 'yarkand'], [1680, 'zhunge'], [1756, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_turkestan: [[-550, 'sijitai'], [552, 'tujue'], [745, 'tujishi'], [751, 'geluolu'], [840, 'kala'], [999, 'kala'], [1210, 'huarazim'], [1220, 'menggu_d'], [1260, 'jinzhang'], [1379, 'tiemuer'], [1500, 'an'], [1598, 'kazakh'], [1814, 'kokand'], [1864, 'eluosi_diguo']], // GG第3批补｜GG开局全量补
    city_uxmal: [[-550, 'panshu'], [987, 'yicha'], [1242, 'mayapan'], [1441, 'tutul_xiu'], [1542, 'xibanya']], // GG第5批补｜GG开局全量补
    city_venice: [[-550, 'panshu'], [584, 'baizanting'], [697, 'kelite'], [1798, 'habusibao'], [1805, 'gaolu'], [1815, 'habusibao']], // GG第5批补｜GG开局全量补
    city_wancheng: [[-550, 'chuguo'], [-106, 'han_d'], [199, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [555, 'gaoqi_d'], [573, 'chen'], [579, 'yuwen'], [581, 'sui'], [589, 'sui'], [621, 'tang'], [902, 'yangwu'], [937, 'nantang'], [958, 'hou_zhou'], [960, 'song'], [1275, 'yuan_d'], [1361, 'ming_d'], [1645, 'manzhou_d'], [1853, 'taiping'], [1861, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_weixian2: [[-550, 'panshu'], [-109, 'han_d'], [225, 'shu'], [263, 'caowei'], [265, 'dongjin'], [303, 'chenghan'], [339, 'cuanshi'], [748, 'nanzhao'], [937, 'dali'], [1253, 'menggu_d'], [1260, 'yuan_d'], [1271, 'yuan_d'], [1381, 'ming_d'], [1646, 'daxi_ming'], [1658, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_weiyeena: [[-550, 'panshu'], [-15, 'luoma_diguo'], [476, 'heruli'], [508, 'lunbadi'], [568, 'awaer'], [791, 'falanji'], [889, 'damolaweiya'], [907, 'mazhaer'], [976, 'bafaliya'], [1278, 'habusibao'], [1485, 'mazhaer'], [1490, 'habusibao']], // GG第5批补｜GG开局全量补
    city_woluduocheng: [[-550, 'panshu'], [30, 'xiongnu'], [217, 'xianbei'], [330, 'rouran'], [402, 'rouran'], [552, 'tujue'], [630, 'xueyantuo'], [647, 'tang'], [682, 'tujue'], [744, 'huihu'], [840, 'keerkezi'], [924, 'liao_d'], [1125, 'kereyid'], [1203, 'menggu_d'], [1260, 'helin_hanting'], [1264, 'yuan_d'], [1388, 'dada_ming'], [1500, 'kaerka'], [1691, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_wuchang: [[-550, 'chuguo'], [-223, 'qin'], [-201, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [190, 'jingzhou'], [208, 'sunwu_d'], [221, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [621, 'tang'], [905, 'yangwu'], [937, 'nantang'], [975, 'song'], [1274, 'yuan_d'], [1364, 'ming_d'], [1645, 'manzhou_d']],   // GG第2批补
    city_wuchuanzhen: [[-550, 'panshu'], [-127, 'han_d'], [221, 'xianbei'], [315, 'daiguo'], [376, 'fushi'], [386, 'tuoba'], [524, 'liuzhen'], [528, 'rouran'], [552, 'tujue'], [630, 'tang'], [682, 'tujue'], [708, 'tang'], [911, 'shatuo'], [916, 'liao_d'], [1123, 'dajin'], [1204, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1449, 'dada_ming'], [1510, 'tumed'], [1632, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_wudingzhou: [[-550, 'jiangqi'], [-386, 'qi'], [-221, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [191, 'yuan_shao'], [205, 'caowei'], [265, 'dongjin'], [321, 'hou_zhao'], [351, 'murong'], [370, 'fushi'], [384, 'murong'], [398, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'douxia'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [755, 'da_yan'], [763, 'tang'], [765, 'ziqing'], [785, 'henghai'], [829, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1127, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1215, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第2批补
    city_wuling: [[-550, 'chuguo'], [-277, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [25, 'han_d'], [190, 'jingzhou'], [208, 'shu'], [219, 'sunwu_d'], [222, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [621, 'tang'], [898, 'machu'], [951, 'wuping'], [963, 'song'], [1130, 'zhongxiang'], [1135, 'song'], [1275, 'yuan_d'], [1355, 'xushouhui'], [1364, 'ming_d'], [1644, 'dashun'], [1646, 'longwu'], [1650, 'manzhou_d']],   // GG第1批补
    city_wulingshan: [[-550, 'chuguo'], [-277, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [25, 'wuling'], [49, 'han_d'], [190, 'jingzhou'], [208, 'shu'], [219, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [618, 'liang_shuofang'], [621, 'tang'], [898, 'machu'], [951, 'wuping'], [963, 'song'], [1275, 'yuan_d'], [1364, 'ming_d'], [1646, 'longwu'], [1658, 'manzhou_d']],   // GG第1批补
    city_wushengguan: [[-550, 'chuguo'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [504, 'tuoba'], [534, 'gaoqi_d'], [573, 'chen'], [579, 'yuwen'], [581, 'sui'], [618, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [786, 'huaixi'], [817, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1275, 'yuan_d'], [1368, 'ming_d'], [1645, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_wuwei: [[-550, 'panshu'], [-174, 'xiongnu'], [-121, 'han_d'], [9, 'dixiang'], [23, 'dou_hexi'], [29, 'han_d'], [214, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [385, 'hou_liang_lv'], [386, 'hou_liang_lv'], [403, 'hou_qin'], [406, 'tufa_d'], [412, 'juqu_d'], [439, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [764, 'tubo'], [861, 'guiyi'], [908, 'liugubu'], [1032, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1372, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_wuzhong: [[-550, 'panshu'], [-300, 'yan'], [-222, 'qin'], [-209, 'yan'], [-202, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [26, 'yan_pengchong'], [29, 'han_d'], [191, 'you'], [199, 'yuan_shao'], [205, 'caowei'], [265, 'dongjin'], [319, 'hou_zhao'], [350, 'murong'], [370, 'fushi'], [385, 'murong'], [399, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [619, 'douxia'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [755, 'da_yan'], [763, 'lulong'], [911, 'jieyan'], [913, 'shatuo'], [923, 'hou_tang'], [936, 'liao_d'], [1122, 'dajin'], [1215, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_wuzhousai: [[-550, 'baidi'], [-300, 'zhao'], [-222, 'qin'], [-201, 'xiongnu'], [-196, 'han_d'], [220, 'caowei'], [265, 'xianbei'], [315, 'daiguo'], [376, 'fushi'], [386, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [617, 'dingyang'], [620, 'tang'], [882, 'shatuo'], [923, 'hou_tang'], [936, 'liao_d'], [1123, 'dajin'], [1212, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1644, 'manzhou_d']],   // GG第1批补
    city_xiangyang: [[-550, 'chuguo'], [-278, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [25, 'han_d'], [29, 'han_d'], [190, 'jingzhou'], [208, 'caowei'], [265, 'dongjin'], [379, 'fushi'], [384, 'dongjin'], [385, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [550, 'yuwen'], [581, 'sui'], [621, 'tang'], [906, 'hou_liang'], [923, 'shatuo'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1131, 'liu_qi'], [1134, 'song'], [1236, 'menggu_d'], [1239, 'song'], [1273, 'yuan_d'], [1364, 'ming_d'], [1642, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_xiaoguan: [[-550, 'yiqu'], [-114, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [316, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [386, 'hou_qin'], [407, 'helian'], [430, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [618, 'tang'], [763, 'tubo'], [849, 'tang'], [907, 'qi_li'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1131, 'dajin'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_xiapi: [[-550, 'panshu'], [-512, 'wu'], [-473, 'yue'], [-333, 'chuguo'], [-223, 'qin'], [-206, 'chuguo'], [-202, 'han_d'], [9, 'dixiang'], [24, 'liuyong_liang'], [29, 'han_d'], [194, 'shu'], [196, 'lvbu'], [198, 'caowei'], [265, 'dongjin'], [323, 'hou_zhao'], [351, 'dongjin'], [370, 'fushi'], [384, 'dongjin'], [420, 'liusong'], [466, 'tuoba'], [525, 'nan_liang'], [549, 'gaoqi_d'], [575, 'chen'], [578, 'yuwen'], [581, 'sui'], [619, 'douxia'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [898, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1129, 'dajin'], [1233, 'menggu_d'], [1260, 'yuan_d'], [1366, 'ming_d'], [1645, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_xiayangdu: [[-550, 'jin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [304, 'han_zhao'], [328, 'hou_zhao'], [351, 'fushi'], [386, 'hou_qin'], [396, 'tuoba'], [538, 'yuwen'], [581, 'sui'], [617, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [901, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [948, 'lishouzhen_jun'], [949, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1222, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_xicheng: [[-550, 'panshu'], [-108, 'han_d'], [190, 'gongsun_d'], [238, 'caowei'], [265, 'dongjin'], [313, 'gaogouli'], [668, 'tang'], [918, 'goryeo'], [1392, 'joseon']], // GG第2批补｜GG开局全量补
    city_xingqingfu2: [[-550, 'panshu'], [-119, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [359, 'helian'], [430, 'tuoba'], [534, 'yuwen'], [564, 'yuwen'], [581, 'sui'], [618, 'tang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1002, 'dangxiang'], [1020, 'dangxiang'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1271, 'yuan_d'], [1370, 'ming_d'], [1592, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_xinhui: [[-550, 'panshu'], [-111, 'han_d'], [221, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [621, 'tang'], [917, 'nanhan'], [971, 'song'], [1279, 'yuan_d'], [1368, 'ming_d'], [1646, 'longwu'], [1650, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_xuanhu: [[-550, 'zhou'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [420, 'liusong'], [467, 'tuoba'], [508, 'nan_liang'], [509, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [621, 'tang'], [817, 'tang'], [907, 'hou_liang'], [923, 'shatuo'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1127, 'dajin'], [1234, 'menggu_d'], [1260, 'yuan_d'], [1351, 'hansong'], [1352, 'yuan_d'], [1368, 'ming_d'], [1642, 'dashun'], [1645, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_xuchang: [[-550, 'zhou'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [311, 'han_zhao'], [319, 'hou_zhao'], [351, 'dongjin'], [365, 'murong'], [370, 'fushi'], [384, 'dongjin'], [385, 'murong'], [398, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [621, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1127, 'dajin'], [1140, 'song'], [1141, 'dajin'], [1232, 'menggu_d'], [1260, 'yuan_d'], [1358, 'hansong'], [1359, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_xucheng: [[-550, 'zhou'], [-286, 'chuguo'], [-223, 'qin'], [-209, 'zhangchu'], [-206, 'chuguo'], [-202, 'han_d'], [-196, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [319, 'hou_zhao'], [351, 'dongjin'], [370, 'fushi'], [384, 'dongjin'], [420, 'liusong'], [466, 'tuoba'], [534, 'gaoqi_d'], [575, 'chen'], [578, 'yuwen'], [581, 'sui'], [621, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1129, 'dajin'], [1163, 'dajin'], [1233, 'menggu_d'], [1260, 'yuan_d'], [1351, 'hansong'], [1353, 'yuan_d'], [1366, 'ming_d'], [1645, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_yachen: [[-550, 'panshu'], [12, 'luoma_diguo'], [481, 'falanji'], [486, 'falanji'], [919, 'wende'], [962, 'wende'], [985, 'liege'], [1468, 'bogendigongguo'], [1477, 'habusibao'], [1794, 'gaolu'], [1815, 'panshu']], // GG第5批补｜2026-11-18 无色段 panshu｜GG开局全量补
    city_yakesa: [[-550, 'panshu'], [1616, 'suolun'], [1640, 'manzhou_d'], [1665, 'eluosi_diguo'], [1689, 'manzhou_d']],   // GG开局全量补
    city_yalishanda: [[-550, 'aiji'], [-525, 'aqimeinide'], [-331, 'maqidun'], [-323, 'tuolemi'], [-30, 'luoma_diguo'], [270, 'paermila'], [272, 'luoma_diguo'], [395, 'baizanting'], [642, 'maidina'], [661, 'womaya'], [750, 'abasi'], [969, 'fatimids'], [1167, 'fatimids'], [1171, 'ayoubu'], [1250, 'mamuluke'], [1517, 'osman']],   // GG第4批补
    city_yancheng2: [[-550, 'zhou'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [311, 'han_zhao'], [319, 'hou_zhao'], [351, 'dongjin'], [365, 'murong'], [370, 'fushi'], [384, 'dongjin'], [394, 'murong'], [399, 'hou_qin'], [416, 'dongjin'], [420, 'liusong'], [423, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [621, 'tang'], [786, 'huaixi'], [815, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1127, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1232, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_yangxian: [[-550, 'chuguo'], [-312, 'qin'], [-206, 'han_d'], [9, 'dixiang'], [25, 'chengjia'], [31, 'han_d'], [191, 'hanning'], [215, 'caowei'], [219, 'shu'], [263, 'caowei'], [265, 'dongjin'], [373, 'fushi'], [384, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [504, 'tuoba'], [535, 'nan_liang'], [552, 'yuwen'], [581, 'sui'], [618, 'tang'], [902, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [965, 'song'], [1236, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_yangzhou: [[-550, 'wu'], [-486, 'wu'], [-473, 'yue'], [-306, 'chuguo'], [-223, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [552, 'gaoqi_d'], [574, 'chen'], [579, 'yuwen'], [581, 'sui'], [620, 'tang'], [892, 'yangwu'], [937, 'nantang'], [958, 'hou_zhou'], [960, 'song'], [1276, 'yuan_d'], [1353, 'zhangshicheng'], [1357, 'ming_d'], [1645, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_yanmenguan: [[-550, 'baidi'], [-300, 'zhao'], [-228, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [310, 'daiguo'], [376, 'fushi'], [386, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [620, 'tang'], [882, 'shatuo'], [924, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [979, 'song'], [1126, 'dajin'], [1213, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_yanqi: [[-550, 'panshu'], [648, 'tang'], [790, 'tubo'], [866, 'gaochang_huihu'], [1130, 'xiliao'], [1209, 'menggu_d'], [1269, 'ogedei'], [1347, 'dongchahatai'], [1514, 'yarkand'], [1680, 'zhunge'], [1757, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_yanran: [[-550, 'panshu'], [217, 'xianbei'], [330, 'rouran'], [487, 'gaoche'], [541, 'rouran'], [552, 'tujue'], [630, 'xueyantuo'], [646, 'tang'], [682, 'tujue'], [744, 'huihu'], [840, 'keerkezi'], [924, 'liao_d'], [1125, 'kereyid'], [1203, 'menggu_d'], [1260, 'helin_hanting'], [1264, 'yuan_d'], [1388, 'dada_ming'], [1500, 'kaerka'], [1691, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_yelusaleng: [[-586, 'jialedi'], [-550, 'jialedi'], [-539, 'aqimeinide'], [-332, 'maqidun'], [-301, 'tuolemi'], [-200, 'sailiugu'], [-164, 'hasmonean'], [-37, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [637, 'maidina'], [661, 'womaya'], [750, 'abasi'], [970, 'fatimids'], [1073, 'seljuq'], [1098, 'fatimids'], [1099, 'yelusalengwg'], [1187, 'ayoubu'], [1260, 'mamuluke'], [1516, 'osman']],   // GG第4批补
    city_yiling: [[-550, 'chuguo'], [-278, 'qin'], [-202, 'han_d'], [9, 'dixiang'], [24, 'chengjia'], [35, 'han_d'], [190, 'jingzhou'], [208, 'caowei'], [209, 'sunwu_d'], [210, 'shu'], [219, 'sunwu_d'], [221, 'shu'], [222, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [588, 'sui'], [618, 'liang_shuofang'], [621, 'tang'], [907, 'qianshu'], [925, 'hou_tang'], [963, 'song'], [1275, 'yuan_d'], [1364, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']],   // GG第1批补
    city_yinzhou: [[-550, 'baidi'], [-214, 'qin'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [304, 'han_zhao'], [319, 'hou_zhao'], [351, 'fushi'], [386, 'hou_qin'], [407, 'helian'], [431, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'liangshidu'], [628, 'tang'], [881, 'dangxiang'], [1069, 'song'], [1082, 'dangxiang'], [1097, 'song'], [1129, 'dajin'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_yisifahan: [[-550, 'midi'], [-329, 'maqidun'], [-312, 'sailiugu'], [-148, 'ansxi'], [224, 'sashan'], [226, 'sashan'], [642, 'maidina'], [661, 'womaya'], [750, 'abasi'], [935, 'buyid'], [1008, 'kakuyids'], [1051, 'seljuq'], [1194, 'huarazim'], [1231, 'menggu_d'], [1256, 'yilihanguo_d'], [1387, 'tiemuer'], [1469, 'aq_qoyunlu'], [1503, 'safawei_d'], [1751, 'zand_dynasty'], [1794, 'qiajia']], // GG第4批补｜GG开局全量补
    city_yongqiu: [[-550, 'zhou'], [-403, 'wei'], [-242, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [23, 'han_d'], [195, 'caowei'], [265, 'dongjin'], [319, 'hou_zhao'], [320, 'dongjin'], [322, 'hou_zhao'], [351, 'dongjin'], [365, 'murong'], [370, 'fushi'], [384, 'dongjin'], [420, 'liusong'], [423, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [617, 'wagang'], [619, 'wang_zheng'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [883, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1127, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1233, 'menggu_d'], [1260, 'yuan_d'], [1358, 'hansong'], [1359, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_yongzhou: [[-550, 'panshu'], [-214, 'qin'], [-206, 'nanyue'], [-111, 'han_d'], [9, 'dixiang'], [29, 'han_d'], [210, 'sunwu_d'], [280, 'dongjin'], [318, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [621, 'tang'], [917, 'nanhan'], [971, 'song'], [1052, 'nongzhigao'], [1053, 'song'], [1277, 'yuan_d'], [1368, 'ming_d'], [1646, 'longwu'], [1651, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_york: [[-550, 'panshu'], [71, 'luoma_diguo'], [477, 'subroman_britain'], [500, 'subroman_britain'], [604, 'northumbria'], [866, 'weijing_york'], [954, 'yinggelan'], [1069, 'yinggelan'], [1707, 'buliedian']], // GG第5批补｜GG开局全量补
    city_yunzhongcheng: [[-550, 'panshu'], [-300, 'zhao'], [-202, 'han_d'], [220, 'caowei'], [265, 'xianbei'], [315, 'daiguo'], [341, 'helian'], [391, 'tuoba'], [534, 'gaoqi_d'], [552, 'tujue'], [584, 'sui'], [617, 'liangshidu'], [628, 'tang'], [911, 'shatuo'], [916, 'liao_d'], [1123, 'dajin'], [1212, 'menggu_d'], [1260, 'yuan_d'], [1371, 'ming_d'], [1449, 'dada_ming'], [1510, 'tumed'], [1632, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_yutian2: [[-550, 'panshu'], [50, 'shache'], [60, 'yuchi'], [61, 'yuchi'], [1006, 'kala'], [1134, 'xiliao'], [1218, 'menggu_d'], [1260, 'yuan_d'], [1288, 'ogedei'], [1347, 'dongchahatai'], [1514, 'yarkand'], [1680, 'zhunge'], [1755, 'khoja'], [1759, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_zaoyang: [[-550, 'chuguo'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [330, 'hou_zhao'], [332, 'dongjin'], [379, 'fushi'], [384, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [535, 'yuwen'], [581, 'sui'], [621, 'tang'], [906, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1273, 'yuan_d'], [1365, 'ming_d'], [1642, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_zaragoza: [[-550, 'panshu'], [-179, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete'], [714, 'womaya'], [756, 'hou_womaya'], [1110, 'mulabite'], [1118, 'alagong'], [1479, 'xibanya']], // GG第5批补｜GG开局全量补
    city_zhangye: [[-550, 'panshu'], [-176, 'xiongnu'], [-121, 'han_d'], [-111, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [301, 'qianliang'], [376, 'fushi'], [386, 'hou_liang_lv'], [397, 'juqu_d'], [439, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [619, 'tang'], [766, 'tubo'], [850, 'guiyi'], [894, 'ganzhou_huihu'], [1028, 'dangxiang'], [1226, 'menggu_d'], [1260, 'yuan_d'], [1372, 'ming_d'], [1644, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_zhaoge: [[-550, 'jin'], [-403, 'wei'], [-241, 'qin'], [-205, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [191, 'yuan_shao'], [200, 'caowei'], [265, 'dongjin'], [310, 'han_zhao'], [319, 'hou_zhao'], [351, 'dongjin'], [358, 'murong'], [370, 'fushi'], [384, 'dongjin'], [388, 'zhaiwei'], [392, 'murong'], [398, 'tuoba'], [399, 'murong'], [400, 'tuoba'], [416, 'dongjin'], [420, 'liusong'], [422, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [617, 'wagang'], [619, 'douxia'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [755, 'da_yan'], [763, 'tianxiong'], [915, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1232, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_zhedi: [[-550, 'yiqu'], [-114, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [315, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [386, 'hou_qin'], [417, 'helian'], [430, 'tuoba'], [534, 'yuwen'], [581, 'sui'], [617, 'xue_qin'], [618, 'tang'], [902, 'qi_li'], [914, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1129, 'dajin'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_zhending: [[-550, 'baidi'], [-406, 'wei'], [-380, 'zhongshan'], [-296, 'zhao'], [-228, 'qin'], [-209, 'zhao'], [-204, 'han_d'], [-200, 'zhao_han'], [-199, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [312, 'hou_zhao'], [350, 'ranwei_d'], [352, 'murong'], [370, 'fushi'], [385, 'murong'], [398, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [621, 'tang'], [756, 'da_yan'], [762, 'chengde'], [922, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [941, 'chengde'], [942, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1213, 'menggu_d'], [1220, 'hengshan_fu'], [1225, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG第2批补
    city_zhongshan: [[-550, 'baidi'], [-202, 'han_d'], [220, 'caowei'], [265, 'dongjin'], [314, 'hou_zhao'], [350, 'ranwei_d'], [352, 'murong'], [370, 'fushi'], [384, 'murong'], [397, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [621, 'tang'], [879, 'yiwu_jun'], [929, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1213, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_ziwu: [[-550, 'qin'], [-206, 'han_d'], [221, 'shu'], [263, 'caowei'], [265, 'dongjin'], [302, 'chenghan'], [347, 'dongjin'], [373, 'fushi'], [384, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [504, 'tuoba'], [525, 'yuwen'], [581, 'sui'], [618, 'tang'], [902, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [965, 'song'], [1236, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_lulong_pass: [[-550, 'yan'], [-280, 'yan'], [-222, 'qin'], [-202, 'han_d'], [207, 'caowei'], [265, 'dongjin'], [319, 'hou_zhao'], [338, 'murong'], [350, 'murong'], [407, 'beiyan'], [436, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'tang'], [763, 'lulong'], [911, 'jieyan'], [913, 'shatuo'], [923, 'liao_d'], [1123, 'dajin'], [1215, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_shoujiangcheng: [[-550, 'panshu'], [-104, 'han_d'], [221, 'xianbei'], [330, 'rouran'], [386, 'tuoba'], [524, 'liuzhen'], [528, 'rouran'], [552, 'tujue'], [630, 'tang'], [682, 'tujue'], [708, 'tang'], [744, 'huihu'], [840, 'wujie_huihu'], [916, 'liao_d'], [1124, 'ongut'], [1204, 'menggu_d'], [1260, 'yuan_d'], [1388, 'dada_ming'], [1510, 'tumed'], [1635, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_guanglu_pass: [[-550, 'panshu'], [-102, 'han_d'], [221, 'xianbei'], [359, 'helian'], [386, 'tuoba'], [524, 'liuzhen'], [528, 'rouran'], [552, 'tujue'], [585, 'sui'], [617, 'tujue'], [630, 'tang'], [682, 'tujue'], [708, 'tang'], [911, 'shatuo'], [916, 'liao_d'], [1123, 'dajin'], [1212, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1449, 'dada_ming'], [1510, 'tumed'], [1635, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_wusun_beisai: [[-550, 'panshu'], [90, 'han_d'], [220, 'xianbei'], [402, 'rouran'], [490, 'gaoche'], [541, 'rouran'], [552, 'tujue'], [630, 'xueyantuo'], [646, 'tang'], [682, 'tujue'], [745, 'huihu'], [840, 'keerkezi'], [1100, 'naiman'], [1204, 'menggu_d'], [1225, 'ogedei'], [1306, 'yuan_d'], [1388, 'oirat_ming'], [1635, 'zhunge'], [1755, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_tanggu: [[-550, 'qin'], [221, 'shu'], [263, 'caowei'], [265, 'dongjin'], [302, 'chenghan'], [347, 'dongjin'], [373, 'fushi'], [384, 'dongjin'], [405, 'qiaoshu'], [413, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [504, 'tuoba'], [535, 'nan_liang'], [552, 'yuwen'], [581, 'sui'], [618, 'tang'], [902, 'qianshu'], [925, 'hou_tang'], [934, 'hou_shu'], [965, 'song'], [1236, 'menggu_d'], [1260, 'yuan_d'], [1370, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']], // GG第1批补｜GG开局全量补
    city_liugu: [[-550, 'panshu'], [640, 'tang'], [791, 'tubo'], [803, 'huihu'], [866, 'gaochang_huihu'], [1130, 'xiliao'], [1209, 'menggu_d'], [1260, 'yuan_d'], [1347, 'dongchahatai'], [1680, 'zhunge'], [1755, 'manzhou_d']], // GG第3批补｜GG开局全量补
    city_fankou: [[-550, 'chuguo'], [208, 'sunwu_d'], [280, 'dongjin'], [420, 'liusong'], [479, 'nanqi'], [502, 'nan_liang'], [557, 'chen'], [589, 'sui'], [618, 'liang_shuofang'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [905, 'yangwu'], [937, 'nantang'], [975, 'song'], [1274, 'yuan_d'], [1352, 'xushouhui'], [1364, 'ming_d'], [1645, 'manzhou_d'], [1853, 'taiping'], [1856, 'manzhou_d']], // GG第2批补｜GG开局全量补
    city_biliniusi_pass: [[-550, 'panshu'], [-71, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete'], [719, 'womaya'], [759, 'falanji'], [878, 'jiatailuoniya'], [1172, 'alagong'], [1479, 'xibanya'], [1659, 'gaolu']], // GG第5批补｜GG开局全量补
    city_brenner_pass: [[-550, 'panshu'], [-15, 'luoma_diguo'], [476, 'heruli'], [493, 'donggete'], [555, 'bafaliya'], [1363, 'habusibao'], [1805, 'bafaliya'], [1814, 'habusibao']], // GG第5批补｜GG开局全量补
    // 2026-11-18 补马其顿、色雷斯、达达尼尔两岸罗马以后各代。马其顿诸城：前 168 年皮德纳后归罗马（李维 XLV.29）；前 42 年腓立比后东方归安东尼（阿庇安《内战史》V.3），前 30 年归屋大维；1204 年塞萨洛尼基王国（拉丁）；1224 年伊庇鲁斯取塞萨洛尼基；1246 年尼西亚收复；1383–1393 年奥斯曼陆续取塞雷斯、塞萨洛尼基、色萨利。色雷斯诸城：1354 年加里波利、1361–1363 年西色雷斯与阿德里安堡一带、1373 年扬博尔、1382 年索非亚归奥斯曼。阿波罗尼亚 1417 年随发罗拉归奥斯曼；莱姆诺斯 1464 年威尼斯、1479 年和约归奥斯曼
    // 普罗夫迪夫（菲利波波利斯）：前 341 年腓力二世取之（狄奥多罗斯 XVI.71）；约前 280 年复归色雷斯人；46 年色雷斯设行省；约 834 年保加利亚取之；971 年约翰一世收复；
    // 1204 年拉丁帝国菲利波波利斯公国；1230 年克洛科特尼察后归保加利亚第二帝国；1246 年尼西亚收复；1344 年拜占庭割让保加利亚；1363 年奥斯曼拉拉·沙辛取之
    city_plovdiv: [[-550, 'panshu'], [-341, 'maqidun'], [-280, 'seleisi'], [46, 'luoma_diguo'], [395, 'baizanting'], [834, 'baojialiya'], [971, 'baizanting'], [1204, 'latin_empire'], [1230, 'baojialiya2'], [1246, 'baizanting'], [1344, 'baojialiya2'], [1363, 'osman']],   // GG开局全量补
    // 格拉尼库斯、达斯基利翁：前 334 年归亚历山大（阿里安 I.17）；前 281 年库鲁佩迪安后归塞琉古；前 188 年阿帕米亚和约划归帕加马（李维 XXXVIII.39）；前 133 年归罗马；
    // 约 1300 年卡雷西侯国据之、1345 年并入奥斯曼（库内无卡雷西，取 1345）
    city_gelanikusi: [[-550, 'ldiya'], [-546, 'aqimeinide'], [-334, 'maqidun'], [-281, 'sailiugu'], [-188, 'pajiama'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1345, 'osman']],   // GG开局全量补
    city_dasijiliweng: [[-550, 'ldiya'], [-546, 'aqimeinide'], [-334, 'maqidun'], [-281, 'sailiugu'], [-188, 'pajiama'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1345, 'osman']],   // GG开局全量补
    // 萨索斯：前 491 年奉大流士令拆城墙臣服（希罗多德 VI.46–48）；前 478 年入提洛同盟；前 465 年叛、前 463 年降雅典（修昔底德 I.100–101）；前 404 年吕山德取之；
    // 前 375 年入第二次雅典同盟；喀罗尼亚后归马其顿；前 196 年弗拉米尼努斯宣布其自由（波利比乌斯 XVIII.44）；前 42 年后归安东尼；1455 年奥斯曼取之
    city_thasos: [[-550, 'thasos'], [-491, 'aqimeinide'], [-478, 'xila'], [-465, 'thasos'], [-463, 'xila'], [-404, 'lagoniya'], [-375, 'xila'], [-338, 'maqidun'], [-196, 'luoma_gongheguo'], [-42, 'antonians'], [-30, 'luoma_diguo'], [395, 'baizanting'], [1455, 'osman']],
    // 托罗尼：前 424 年布拉西达斯取之（修昔底德 IV.110–116）；前 422 年克里昂收复（V.2–3）；前 404 年归斯巴达；前 363 年提摩太收复；前 348 年腓力二世取卡尔基季基（狄奥多罗斯 XVI.53）
    city_torone: [[-550, 'panshu'], [-478, 'xila'], [-424, 'lagoniya'], [-422, 'xila'], [-404, 'lagoniya'], [-363, 'xila'], [-348, 'maqidun'], [-168, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1204, 'latin_empire'], [1224, 'epirus_despotate'], [1246, 'baizanting'], [1383, 'osman']],   // GG开局全量补
    // 羊河（色雷斯切索尼斯）：前 353 年雅典遣殖民（狄奥多罗斯 XVI.34）；喀罗尼亚后归马其顿；前 188 年阿帕米亚和约划归帕加马（李维 XXXVIII.39）；1354 年奥斯曼据加里波利
    city_yanghe: [[-550, 'panshu'], [-478, 'xila'], [-405, 'lagoniya'], [-353, 'xila'], [-338, 'maqidun'], [-281, 'sailiugu'], [-188, 'pajiama'], [-133, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1354, 'osman']],   // GG开局全量补
    // 普里莱普：前 168 年后随马其顿归罗马；约 850 年鲍里斯一世时并入保加利亚；1018 年巴西尔二世收复；1334 年斯特凡·杜尚取之；1395 年马尔科死于罗维内后并入奥斯曼
    city_prilep: [[-550, 'paeonia'], [-168, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [850, 'baojialiya'], [1018, 'baizanting'], [1334, 'saierweiya'], [1395, 'osman']],   // GG开局全量补
    // 2026-11-18 GG第1批补：原先只有主线战事改写、表里没有的据点（出处见 剧本模式/99_GG任务与交付/GG交付_据点历年归属补全_*）
    city_guikushan: [[-550, 'panshu'], [1449, 'ming_d'], [1527, 'jingpozu'], [1752, 'konbaung']],   // GG开局全量补
    city_longcheng: [[-550, 'qin'], [220, 'caowei'], [265, 'dongjin'], [316, 'han_zhao'], [329, 'hou_zhao'], [351, 'fushi'], [386, 'hou_qin'], [418, 'helian'], [430, 'tuoba'], [581, 'sui'], [617, 'xue_qin'], [618, 'tang'], [763, 'tubo'], [849, 'tang'], [902, 'qi_li'], [915, 'qianshu'], [925, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_shu'], [955, 'hou_zhou'], [960, 'song'], [1128, 'dajin'], [1235, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG开局全量补
    city_baoanjun: [[-550, 'baidi'], [1129, 'dajin'], [1227, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1643, 'dashun'], [1645, 'manzhou_d']],   // GG开局全量补
    city_ningwuguan: [[-550, 'baidi'], [216, 'caowei'], [265, 'dongjin'], [310, 'daiguo'], [376, 'fushi'], [386, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [617, 'dingyang'], [620, 'tang'], [882, 'shatuo'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [979, 'song'], [1126, 'dajin'], [1218, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG开局全量补
    city_zhiguan: [[-550, 'jin'], [-205, 'han_d'], [9, 'dixiang'], [23, 'gengshi'], [24, 'han_d'], [189, 'caowei'], [265, 'dongjin'], [310, 'han_zhao'], [319, 'hou_zhao'], [350, 'ranwei_d'], [352, 'murong'], [370, 'fushi'], [386, 'murong'], [396, 'tuoba'], [534, 'gaoqi_d'], [576, 'yuwen'], [581, 'sui'], [619, 'wang_zheng'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [755, 'da_yan'], [759, 'tang'], [907, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1221, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG开局全量补
    city_dingkou: [[-550, 'chuguo'], [1275, 'yuan_d'], [1355, 'xushouhui'], [1364, 'ming_d'], [1644, 'dashun'], [1646, 'longwu'], [1650, 'manzhou_d']],   // GG开局全量补
    // 2026-11-18 GG第2批补：原先只有主线战事改写、表里没有的据点（出处见 剧本模式/99_GG任务与交付/GG交付_据点历年归属补全_*）
    city_canhe: [[-550, 'baidi'], [220, 'xianbei'], [315, 'daiguo'], [376, 'fushi'], [386, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [617, 'tujue'], [630, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [882, 'shatuo'], [923, 'hou_tang'], [936, 'liao_d'], [1122, 'dajin'], [1212, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1510, 'tumed'], [1632, 'manzhou_d']],   // GG开局全量补
    city_macheng: [[-550, 'baidi'], [265, 'dongjin'], [315, 'daiguo'], [376, 'fushi'], [386, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [763, 'lulong'], [890, 'shatuo'], [923, 'hou_tang'], [936, 'liao_d'], [1122, 'dajin'], [1212, 'menggu_d'], [1260, 'yuan_d'], [1369, 'ming_d'], [1644, 'manzhou_d']],   // GG开局全量补
    city_daomaguan: [[-550, 'baidi'], [-204, 'han_d'], [9, 'dixiang'], [24, 'han_d'], [191, 'yuan_shao'], [205, 'caowei'], [265, 'dongjin'], [314, 'hou_zhao'], [350, 'ranwei_d'], [352, 'murong'], [370, 'fushi'], [384, 'murong'], [397, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [618, 'douxia'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [879, 'yiwu_jun'], [929, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1213, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG开局全量补
    city_luze: [[-550, 'baidi'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1126, 'dajin'], [1213, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG开局全量补
    city_dongping: [[-550, 'kong_d'], [897, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1127, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1220, 'menggu_d'], [1260, 'yuan_d'], [1368, 'ming_d'], [1644, 'manzhou_d']],   // GG开局全量补
    city_boyang: [[-550, 'kong_d'], [28, 'han_d'], [192, 'caowei'], [265, 'dongjin'], [321, 'hou_zhao'], [350, 'duanqi'], [356, 'murong'], [370, 'fushi'], [384, 'dongjin'], [399, 'murong'], [410, 'dongjin'], [420, 'liusong'], [468, 'tuoba'], [534, 'gaoqi_d'], [577, 'yuwen'], [581, 'sui'], [619, 'douxia'], [621, 'tang'], [690, 'wuzhou_d'], [705, 'tang'], [765, 'ziqing'], [819, 'tang'], [897, 'hou_liang'], [923, 'hou_tang'], [936, 'hou_jin'], [947, 'hou_han'], [951, 'hou_zhou'], [960, 'song'], [1128, 'dajin'], [1130, 'liu_qi'], [1137, 'dajin'], [1214, 'menggu_d'], [1260, 'yuan_d'], [1367, 'ming_d'], [1644, 'manzhou_d']],   // GG开局全量补
    city_pinghaiwei: [[-550, 'panshu'], [1645, 'longwu'], [1646, 'manzhou_d']],   // GG开局全量补
    city_zhoushan: [[-550, 'yue'], [1646, 'lujian'], [1651, 'manzhou_d']],   // GG开局全量补
    city_pingguo: [[-550, 'panshu'], [404, 'gaogouli'], [668, 'tang'], [818, 'bohai'], [926, 'liao_d'], [1116, 'dajin'], [1216, 'menggu_d'], [1260, 'yuan_d'], [1371, 'ming_d'], [1621, 'houjin'], [1636, 'manzhou_d']],   // GG开局全量补
    // 2026-11-18 GG第3批补：原先只有主线战事改写、表里没有的据点（出处见 剧本模式/99_GG任务与交付/GG交付_据点历年归属补全_*）
    city_suogediyanayan: [[-550, 'sogdian'], [-312, 'sailiugu'], [-250, 'bactria'], [-130, 'dayueshi'], [50, 'guishuang'], [240, 'sashan'], [460, 'yada'], [563, 'tujue'], [704, 'womaya'], [750, 'abasi'], [821, 'tahirid'], [873, 'saman'], [999, 'kala'], [1207, 'huarazim'], [1220, 'menggu_d'], [1269, 'ogedei'], [1360, 'tiemuer'], [1501, 'an'], [1785, 'buhala']],   // GG开局全量补
    city_tamid: [[-550, 'panshu'], [750, 'abasi'], [821, 'tahirid'], [873, 'saman'], [999, 'jiazini'], [1040, 'seljuq'], [1165, 'xiliao'], [1206, 'huarazim'], [1220, 'menggu_d'], [1269, 'ogedei'], [1360, 'tiemuer'], [1504, 'an'], [1785, 'buhala']],   // GG开局全量补
    city_shuman: [[-550, 'sogdian'], [750, 'abasi'], [821, 'tahirid'], [873, 'saman'], [999, 'kala'], [1040, 'seljuq'], [1165, 'xiliao'], [1207, 'huarazim'], [1220, 'menggu_d'], [1269, 'ogedei'], [1360, 'tiemuer'], [1504, 'an'], [1785, 'buhala']],   // GG开局全量补
    city_lianyun: [[-550, 'panshu'], [750, 'xiaobolu'], [754, 'tubo'], [1190, 'balti'], [1527, 'yarkand'], [1600, 'badakhshan'], [1759, 'manzhou_d']],   // GG开局全量补
    city_sunzhong: [[-550, 'panshu'], [648, 'tang'], [790, 'tubo'], [840, 'kala'], [1134, 'xiliao'], [1218, 'menggu_d'], [1269, 'ogedei'], [1347, 'dongchahatai'], [1514, 'yarkand'], [1680, 'zhunge'], [1755, 'khoja'], [1759, 'manzhou_d']],   // GG开局全量补
    // 2026-11-18 GG第4批补：原先只有主线战事改写、表里没有的据点（出处见 剧本模式/99_GG任务与交付/GG交付_据点历年归属补全_*）
    city_melos: [[-550, 'melos'], [-322, 'maqidun'], [-314, 'antigonid'], [-286, 'tuolemi'], [-200, 'rhodes'], [-146, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1207, 'kelite'], [1537, 'osman'], [1821, 'xilawangguo']],   // GG开局全量补
    city_khotyn: [[-550, 'panshu'], [1715, 'osman'], [1812, 'eluosi_diguo']],   // GG开局全量补
    city_mytilene: [[-550, 'mytilene'], [-322, 'mytilene'], [-167, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1355, 'kelimiya'], [1462, 'osman']],   // GG开局全量补
    city_halikanasu: [[-550, 'ldiya'], [-280, 'tuolemi'], [-197, 'sailiugu'], [-188, 'rhodes'], [-129, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1402, 'maerta_qishi'], [1523, 'osman']],   // GG开局全量补
    city_xanthos: [[-550, 'lycia'], [-334, 'maqidun'], [-309, 'tuolemi'], [-197, 'sailiugu'], [-188, 'rhodes'], [-167, 'lycia'], [43, 'luoma_diguo'], [395, 'baizanting'], [1424, 'osman']],   // GG开局全量补
    city_mansoura: [[-550, 'aiji'], [1517, 'osman']],   // GG开局全量补
    city_tuile: [[-550, 'kanan'], [-301, 'tuolemi'], [-198, 'sailiugu'], [-64, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [640, 'maidina'], [661, 'womaya'], [750, 'abasi'], [970, 'fatimids'], [1124, 'yelusalengwg'], [1291, 'mamuluke'], [1516, 'osman']],   // GG开局全量补
    city_tephrike: [[-550, 'midi'], [878, 'baizanting'], [1071, 'mengguqieke'], [1277, 'yilihanguo_d'], [1335, 'xiwasi'], [1398, 'mamuluke'], [1516, 'osman']],   // GG开局全量补
    city_rhandeia: [[-550, 'midi'], [395, 'baizanting'], [1404, 'aq_qoyunlu'], [1507, 'safawei_d'], [1516, 'osman']],   // GG开局全量补
    city_resaina: [[-550, 'jialedi'], [395, 'baizanting'], [640, 'maidina'], [661, 'womaya'], [750, 'abasi'], [1086, 'seljuq'], [1129, 'antiaokegongguo'], [1185, 'ayoubu'], [1260, 'yilihanguo_d'], [1394, 'tiemuer'], [1404, 'aq_qoyunlu'], [1507, 'safawei_d'], [1516, 'osman']],   // GG开局全量补
    city_amida: [[-550, 'midi'], [639, 'maidina'], [661, 'womaya'], [750, 'abasi'], [1085, 'seljuq'], [1183, 'ayoubu'], [1260, 'yilihanguo_d'], [1401, 'aq_qoyunlu'], [1507, 'safawei_d'], [1515, 'osman']],   // GG开局全量补
    city_tigranocerta: [[-550, 'midi'], [395, 'baizanting'], [1085, 'seljuq'], [1185, 'ayoubu'], [1260, 'yilihanguo_d'], [1404, 'aq_qoyunlu'], [1507, 'safawei_d'], [1515, 'osman']],   // GG开局全量补
    city_singara: [[-550, 'jialedi'], [640, 'maidina'], [661, 'womaya'], [750, 'abasi'], [1086, 'seljuq'], [1127, 'antiaokegongguo'], [1220, 'ayoubu'], [1260, 'yilihanguo_d'], [1394, 'tiemuer'], [1469, 'aq_qoyunlu'], [1508, 'safawei_d'], [1516, 'osman']],   // GG开局全量补
    city_hatra: [[-550, 'jialedi'], [641, 'maidina'], [661, 'womaya'], [750, 'abasi'], [1096, 'seljuq'], [1127, 'antiaokegongguo'], [1258, 'yilihanguo_d'], [1393, 'tiemuer'], [1469, 'aq_qoyunlu'], [1508, 'safawei_d'], [1516, 'osman']],   // GG开局全量补
    city_malagai: [[-550, 'midi'], [224, 'sashan'], [642, 'maidina'], [661, 'womaya'], [750, 'abasi'], [1054, 'seljuq'], [1225, 'huarazim'], [1231, 'menggu_d'], [1256, 'yilihanguo_d'], [1386, 'tiemuer'], [1467, 'aq_qoyunlu'], [1501, 'safawei_d'], [1763, 'zand_dynasty'], [1791, 'qiajia']],   // GG开局全量补
    city_alamut: [[-550, 'midi'], [1393, 'tiemuer'], [1469, 'aq_qoyunlu'], [1503, 'safawei_d'], [1751, 'zand_dynasty'], [1785, 'qiajia']],   // GG开局全量补
    // 2026-11-18 GG第5批补：原先只有主线战事改写、表里没有的据点（出处见 剧本模式/99_GG任务与交付/GG交付_据点历年归属补全_*）
    city_chichenitza: [[-550, 'panshu'], [1542, 'xibanya']],   // GG开局全量补
    city_la_mota: [[-550, 'panshu'], [-29, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [476, 'xigete'], [712, 'womaya'], [939, 'leangongguo'], [1072, 'kasidiliya'], [1479, 'xibanya']],   // GG开局全量补
    city_vellica: [[-550, 'panshu'], [476, 'xigete'], [714, 'womaya'], [910, 'leangongguo'], [931, 'kasidiliya'], [1479, 'xibanya']],   // GG开局全量补
    city_toledo: [[-550, 'panshu'], [-27, 'luoma_diguo'], [476, 'xigete'], [711, 'womaya'], [756, 'hou_womaya'], [1018, 'taifa_toledo'], [1085, 'kasidiliya'], [1479, 'xibanya']],   // GG开局全量补
    city_caen: [[-550, 'panshu'], [1450, 'gaolu']],   // GG开局全量补
    city_rouen: [[-550, 'panshu'], [1449, 'gaolu']],   // GG开局全量补
    city_nancy: [[-550, 'panshu'], [1766, 'gaolu']],   // GG开局全量补
    city_hericourt: [[-550, 'panshu'], [1678, 'gaolu']],   // GG开局全量补
    city_eresburg: [[-550, 'panshu'], [889, 'wende'], [1180, 'koln']],   // GG开局全量补
    city_tortona: [[-550, 'panshu'], [1395, 'milan_duchy'], [1535, 'habusibao'], [1738, 'safuyi'], [1860, 'yidali_wangguo']],   // GG开局全量补
    city_perusia: [[-550, 'panshu'], [476, 'heruli'], [493, 'donggete'], [552, 'baizanting'], [756, 'jiaohuangguo']],   // GG开局全量补
    city_aquileia: [[-550, 'panshu'], [476, 'heruli'], [493, 'donggete'], [553, 'baizanting'], [568, 'friuli'], [776, 'falanji'], [952, 'bafaliya'], [1420, 'kelite'], [1509, 'habusibao']],   // GG开局全量补
    city_wolgast: [[-550, 'panshu'], [1121, 'pomeilaniya'], [1637, 'ruidian_si'], [1815, 'panshu']], // 2026-11-18 无色段 panshu｜GG开局全量补
    city_kamba: [[-550, 'panshu'], [889, 'damolaweiya'], [907, 'mazhaer'], [955, 'bafaliya'], [1251, 'boximiya'], [1276, 'habusibao']],   // GG开局全量补
    city_sparta: [[-550, 'lagoniya'], [-192, 'achaea'], [-146, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1460, 'osman'], [1821, 'xilawangguo']],   // GG开局全量补
    city_skyros: [[-550, 'dolopes'], [-322, 'maqidun'], [-196, 'luoma_gongheguo'], [-27, 'luoma_diguo'], [395, 'baizanting'], [1207, 'kelite'], [1538, 'osman'], [1821, 'xilawangguo']],   // GG开局全量补
    // 2026-11-20 GG开局全量补：全库补充开局（公元前550年）史实归属
    city_jiadisi: [[-550, 'buni']],   // GG开局全量补
    city_xiuta: [[-550, 'buni']],   // GG开局全量补
    city_xibo: [[-550, 'buni']],   // GG开局全量补
    city_deliboli: [[-550, 'buni']],   // GG开局全量补
    city_malta: [[-550, 'buni']],   // GG开局全量补
    city_banjiaxi: [[-550, 'jileinaijia']],   // GG开局全量补
    city_knossos: [[-550, 'panshu']],   // GG开局全量补
    city_tiluo: [[-550, 'panshu']],   // GG开局全量补
    city_xiwa: [[-550, 'aiji']],   // GG开局全量补
    city_peierjiameng: [[-550, 'ldiya']],   // GG开局全量补
    city_matelugang: [[-550, 'aiji']],   // GG开局全量补
    city_baihaliye: [[-550, 'aiji']],   // GG开局全量补
    city_peierge: [[-550, 'ldiya']],   // GG开局全量补
    city_awalisi: [[-550, 'aiji']],   // GG开局全量补
    city_yikeniwumu: [[-550, 'ldiya']],   // GG开局全量补
    city_suez: [[-550, 'aiji']],   // GG开局全量补
    city_wasaite: [[-550, 'aiji']],   // GG开局全量补
    city_ankala: [[-550, 'ldiya']],   // GG开局全量补
    city_aswan: [[-550, 'aiji']],   // GG开局全量补
    city_nikexiya: [[-550, 'aiji']],   // GG开局全量补
    city_mailuoe: [[-550, 'kushi']],   // GG开局全量补
    city_hatusha: [[-550, 'midi']],   // GG开局全量补
    city_tiyana: [[-550, 'midi']],   // GG开局全量补
    city_ake: [[-550, 'kanan']],   // GG开局全量补
    city_adana: [[-550, 'panshu']],   // GG开局全量补
    city_beirut: [[-550, 'kanan']],   // GG开局全量补
    city_damasikusi: [[-550, 'jialedi']],   // GG开局全量补
    city_pantika: [[-550, 'panshu']],   // GG开局全量补
    city_tademoer: [[-550, 'jialedi']],   // GG开局全量补
    city_taima: [[-550, 'jialedi']],   // GG开局全量补
    city_tapusakusi: [[-550, 'jialedi']],   // GG开局全量补
    city_maidina: [[-550, 'jialedi']],   // GG开局全量补
    city_telabuzong: [[-550, 'panshu']],   // GG开局全量补
    city_niniwei: [[-550, 'jialedi']],   // GG开局全量补
    city_yashucheng: [[-550, 'jialedi']],   // GG开局全量补
    city_tushpa: [[-550, 'midi']],   // GG开局全量补
    city_aerbeila: [[-550, 'jialedi']],   // GG开局全量补
    city_aden: [[-550, 'panshu']],   // GG开局全量补
    city_wuluke: [[-550, 'jialedi']],   // GG开局全量补
    city_hulewan: [[-550, 'midi']],   // GG开局全量补
    city_wuer: [[-550, 'jialedi']],   // GG开局全量补
    city_yilamu: [[-550, 'ailan']],   // GG开局全量补
    city_baku: [[-550, 'panshu']],   // GG开局全量补
    city_guerpayegan: [[-550, 'midi']],   // GG开局全量补
    city_leiyi: [[-550, 'midi']],   // GG开局全量补
    city_lihaimen: [[-550, 'midi']],   // GG开局全量补
    city_damugan: [[-550, 'midi']],   // GG开局全量补
    city_zilakata: [[-550, 'midi']],   // GG开局全量补
    city_xierzhan: [[-550, 'aqimeinide']],   // GG开局全量补
    city_baihage: [[-550, 'midi']],   // GG开局全量补
    city_kamanniya: [[-550, 'aqimeinide']],   // GG开局全量补
    city_tusi: [[-550, 'midi']],   // GG开局全量补
    city_telde: [[-550, 'guanche']],   // GG开局全量补
    city_niani: [[-550, 'panshu']],   // GG开局全量补
    city_malajiashen: [[-550, 'panshu']],   // GG开局全量补
    city_kumubi: [[-550, 'panshu']],   // GG开局全量补
    city_labate: [[-550, 'panshu']],   // GG开局全量补
    city_danjier: [[-550, 'buni']],   // GG开局全量补
    city_feisi: [[-550, 'panshu']],   // GG开局全量补
    city_taghaza: [[-550, 'panshu']],   // GG开局全量补
    city_jienei: [[-550, 'panshu']],   // GG开局全量补
    city_timbuktu: [[-550, 'panshu']],   // GG开局全量补
    city_elmina: [[-550, 'panshu']],   // GG开局全量补
    city_teleimusen: [[-550, 'panshu']],   // GG开局全量补
    city_aerjier: [[-550, 'buni']],   // GG开局全量补
    city_bujiaya: [[-550, 'buni']],   // GG开局全量补
    city_cirta: [[-550, 'panshu']],   // GG开局全量补
    city_khenchela: [[-550, 'panshu']],   // GG开局全量补
    city_kailuwan: [[-550, 'buni']],   // GG开局全量补
    city_weierniwusi: [[-550, 'panshu']],   // GG开局全量补
    city_seuthopolis: [[-550, 'panshu']],   // GG开局全量补
    city_teergewishite: [[-550, 'panshu']],   // GG开局全量补
    city_teernuowo: [[-550, 'panshu']],   // GG开局全量补
    city_bucharest: [[-550, 'panshu']],   // GG开局全量补
    city_suceava: [[-550, 'panshu']],   // GG开局全量补
    city_aidiernei: [[-550, 'panshu']],   // GG开局全量补
    city_youliyefu: [[-550, 'panshu']],   // GG开局全量补
    city_puleisilafu: [[-550, 'panshu']],   // GG开局全量补
    city_mierkefu: [[-550, 'panshu']],   // GG开局全量补
    city_yaxi: [[-550, 'panshu']],   // GG开局全量补
    city_waerna: [[-550, 'panshu']],   // GG开局全量补
    city_pusikefu: [[-550, 'panshu']],   // GG开局全量补
    city_zhytomyr: [[-550, 'panshu']],   // GG开局全量补
    city_boluocike: [[-550, 'panshu']],   // GG开局全量补
    city_buersa: [[-550, 'ldiya']],   // GG开局全量补
    city_nixiya: [[-550, 'ldiya']],   // GG开局全量补
    city_kailaina: [[-550, 'ldiya']],   // GG开局全量补
    city_seyute: [[-550, 'ldiya']],   // GG开局全量补
    city_weijiebusike: [[-550, 'panshu']],   // GG开局全量补
    city_shengpidebao: [[-550, 'panshu']],   // GG开局全量补
    city_akeman: [[-550, 'sijitai']],   // GG开局全量补
    city_jifu: [[-550, 'panshu']],   // GG开局全量补
    city_nuofugeerdede: [[-550, 'panshu']],   // GG开局全量补
    city_qiernigeweifu: [[-550, 'panshu']],   // GG开局全量补
    city_peilieyasilafu: [[-550, 'panshu']],   // GG开局全量补
    city_damietta: [[-550, 'aiji']],   // GG开局全量补
    city_simolengsike: [[-550, 'panshu']],   // GG开局全量补
    city_cherkasy: [[-550, 'sijitai']],   // GG开局全量补
    city_ladoga: [[-550, 'panshu']],   // GG开局全量补
    city_oleshky: [[-550, 'sijitai']],   // GG开局全量补
    city_kolossi: [[-550, 'aiji']],   // GG开局全量补
    city_heersongniesi: [[-550, 'panshu']],   // GG开局全量补
    city_famagusta: [[-550, 'aiji']],   // GG开局全量补
    city_qaqun: [[-550, 'jialedi']],   // GG开局全量补
    city_zhapoluore: [[-550, 'sijitai']],   // GG开局全量补
    city_jiridao: [[-550, 'panshu']],   // GG开局全量补
    city_kafa: [[-550, 'panshu']],   // GG开局全量补
    city_peitra: [[-550, 'jialedi']],   // GG开局全量补
    city_mazaka: [[-550, 'midi']],   // GG开局全量补
    city_beileinisi: [[-550, 'aiji']],   // GG开局全量补
    city_teweier: [[-550, 'panshu']],   // GG开局全量补
    city_waka: [[-550, 'panshu']],   // GG开局全量补
    city_haerkefu: [[-550, 'sijitai']],   // GG开局全量补
    city_bieergeleide: [[-550, 'sijitai']],   // GG开局全量补
    city_themiskyra: [[-550, 'midi']],   // GG开局全量补
    city_sivas: [[-550, 'midi']],   // GG开局全量补
    city_xieerpuhuofu: [[-550, 'panshu']],   // GG开局全量补
    city_fasil_fort: [[-550, 'panshu']],   // GG开局全量补
    city_baihu: [[-550, 'panshu']],   // GG开局全量补
    city_saimien: [[-550, 'panshu']],   // GG开局全量补
    city_melitene: [[-550, 'midi']],   // GG开局全量补
    city_aksum: [[-550, 'panshu']],   // GG开局全量补
    city_debuleilibanuosi: [[-550, 'panshu']],   // GG开局全量补
    city_lalibeila: [[-550, 'panshu']],   // GG开局全量补
    city_jida: [[-550, 'panshu']],   // GG开局全量补
    city_woluonerizh: [[-550, 'panshu']],   // GG开局全量补
    city_debuleidamo: [[-550, 'panshu']],   // GG开局全量补
    city_erzincan: [[-550, 'midi']],   // GG开局全量补
    city_asu: [[-550, 'sijitai']],   // GG开局全量补
    city_liangzan: [[-550, 'panshu']],   // GG开局全量补
    city_maijia: [[-550, 'panshu']],   // GG开局全量补
    city_fulajimier: [[-550, 'panshu']],   // GG开局全量补
    city_rahba: [[-550, 'jialedi']],   // GG开局全量补
    city_weishen: [[-550, 'panshu']],   // GG开局全量补
    city_anate: [[-550, 'jialedi']],   // GG开局全量补
    city_saerkeer: [[-550, 'panshu']],   // GG开局全量补
    city_kutayixi: [[-550, 'panshu']],   // GG开局全量补
    city_akhaltsikhe: [[-550, 'panshu']],   // GG开局全量补
    city_zeila: [[-550, 'panshu']],   // GG开局全量补
    city_samaila: [[-550, 'jialedi']],   // GG开局全量补
    city_xianuofugeerdede: [[-550, 'panshu']],   // GG开局全量补
    city_barawa: [[-550, 'panshu']],   // GG开局全量补
    city_sanaa: [[-550, 'panshu']],   // GG开局全量补
    city_chalijin: [[-550, 'panshu']],   // GG开局全量补
    city_mogadishu: [[-550, 'panshu']],   // GG开局全量补
    city_salatuofu: [[-550, 'panshu']],   // GG开局全量补
    city_dabulishi: [[-550, 'midi']],   // GG开局全量补
    city_salai: [[-550, 'panshu']],   // GG开局全量补
    city_xiemianjieer: [[-550, 'panshu']],   // GG开局全量补
    city_bashila: [[-550, 'jialedi']],   // GG开局全量补
    city_saksin: [[-550, 'panshu']],   // GG开局全量补
    city_yidier: [[-550, 'panshu']],   // GG开局全量补
    city_zanzhan: [[-550, 'midi']],   // GG开局全量补
    city_kashan: [[-550, 'panshu']],   // GG开局全量补
    city_jiaziwen: [[-550, 'midi']],   // GG开局全量补
    city_samala: [[-550, 'panshu']],   // GG开局全量补
    city_salaichuke: [[-550, 'panshu']],   // GG开局全量补
    city_mangshilake: [[-550, 'panshu']],   // GG开局全量补
    city_feiluzhabade: [[-550, 'aqimeinide']],   // GG开局全量补
    city_yazide: [[-550, 'aqimeinide']],   // GG开局全量补
    city_bistam: [[-550, 'midi']],   // GG开局全量补
    city_orenburg: [[-550, 'panshu']],   // GG开局全量补
    city_wufa: [[-550, 'panshu']],   // GG开局全量补
    city_hormuz: [[-550, 'aqimeinide']],   // GG开局全量补
    city_nisa: [[-550, 'midi']],   // GG开局全量补
    city_bam_citadel: [[-550, 'aqimeinide']],   // GG开局全量补
    city_nishabuer: [[-550, 'midi']],   // GG开局全量补
    city_urgench: [[-550, 'panshu']],   // GG开局全量补
    city_lisiben: [[-550, 'panshu']],   // GG开局全量补
    city_seville: [[-550, 'panshu']],   // GG开局全量补
    city_granada: [[-550, 'panshu']],   // GG开局全量补
    city_nabone: [[-550, 'panshu']],   // GG开局全量补
    city_cagliari: [[-550, 'buni']],   // GG开局全量补
    city_luoma: [[-550, 'panshu']],   // GG开局全量补
    city_palermo: [[-550, 'buni']],   // GG开局全量补
    city_naples: [[-550, 'panshu']],   // GG开局全量补
    city_talanduo: [[-550, 'talanduo']],   // GG开局全量补
    city_kefu: [[-550, 'corcyra']],   // GG开局全量补
    city_aolinpiya: [[-550, 'yilisi']],   // GG开局全量补
    city_kalisituosi: [[-550, 'panshu']],   // GG开局全量补
    city_angra: [[-550, 'panshu']],   // GG开局全量补
    city_ribeira: [[-550, 'panshu']],   // GG开局全量补
    city_limerick: [[-550, 'panshu']],   // GG开局全量补
    city_boertu: [[-550, 'panshu']],   // GG开局全量补
    city_coimbra: [[-550, 'panshu']],   // GG开局全量补
    city_evora: [[-550, 'panshu']],   // GG开局全量补
    city_kasheer: [[-550, 'panshu']],   // GG开局全量补
    city_badajoz: [[-550, 'panshu']],   // GG开局全量补
    city_braganca: [[-550, 'panshu']],   // GG开局全量补
    city_merida: [[-550, 'panshu']],   // GG开局全量补
    city_dublin: [[-550, 'panshu']],   // GG开局全量补
    city_salamanca: [[-550, 'panshu']],   // GG开局全量补
    city_dunadd: [[-550, 'panshu']],   // GG开局全量补
    city_kanafeng: [[-550, 'panshu']],   // GG开局全量补
    city_yinfeineisi: [[-550, 'panshu']],   // GG开局全量补
    city_plymouth: [[-550, 'panshu']],   // GG开局全量补
    city_kanpeier: [[-550, 'panshu']],   // GG开局全量补
    city_madeli: [[-550, 'panshu']],   // GG开局全量补
    city_burgos: [[-550, 'panshu']],   // GG开局全量补
    city_scone: [[-550, 'panshu']],   // GG开局全量补
    city_buyiersi: [[-550, 'panshu']],   // GG开局全量补
    city_aidingbao: [[-550, 'panshu']],   // GG开局全量补
    city_hawadeng: [[-550, 'panshu']],   // GG开局全量补
    city_carlisle: [[-550, 'panshu']],   // GG开局全量补
    city_pamplona: [[-550, 'panshu']],   // GG开局全量补
    city_nantes: [[-550, 'panshu']],   // GG开局全量补
    city_bayonne: [[-550, 'panshu']],   // GG开局全量补
    city_winchester: [[-550, 'panshu']],   // GG开局全量补
    city_oxford: [[-550, 'panshu']],   // GG开局全量补
    city_valencia: [[-550, 'panshu']],   // GG开局全量补
    city_lundun: [[-550, 'panshu']],   // GG开局全量补
    city_harfleur: [[-550, 'panshu']],   // GG开局全量补
    city_oushi: [[-550, 'panshu']],   // GG开局全量补
    city_norwich: [[-550, 'panshu']],   // GG开局全量补
    city_toulouse: [[-550, 'panshu']],   // GG开局全量补
    city_shatteer: [[-550, 'panshu']],   // GG开局全量补
    city_chambord: [[-550, 'panshu']],   // GG开局全量补
    city_saint_valery: [[-550, 'panshu']],   // GG开局全量补
    city_beauvais: [[-550, 'panshu']],   // GG开局全量补
    city_palma: [[-550, 'panshu']],   // GG开局全量补
    city_mengteluo: [[-550, 'panshu']],   // GG开局全量补
    city_bruges: [[-550, 'panshu']],   // GG开局全量补
    city_soissons: [[-550, 'panshu']],   // GG开局全量补
    city_hague: [[-550, 'panshu']],   // GG开局全量补
    city_bulusaier: [[-550, 'panshu']],   // GG开局全量补
    city_lyon: [[-550, 'panshu']],   // GG开局全量补
    city_amsterdam: [[-550, 'panshu']],   // GG开局全量补
    city_dijon: [[-550, 'panshu']],   // GG开局全量补
    city_beiergen: [[-550, 'panshu']],   // GG开局全量补
    city_shangbeili: [[-550, 'panshu']],   // GG开局全量补
    city_geneva: [[-550, 'panshu']],   // GG开局全量补
    city_vetera: [[-550, 'panshu']],   // GG开局全量补
    city_kelong: [[-550, 'panshu']],   // GG开局全量补
    city_lahexiuyuan: [[-550, 'panshu']],   // GG开局全量补
    city_basaier: [[-550, 'panshu']],   // GG开局全量补
    city_turin: [[-550, 'panshu']],   // GG开局全量补
    city_sitelasibao: [[-550, 'panshu']],   // GG开局全量补
    city_boergong: [[-550, 'panshu']],   // GG开局全量补
    city_meiyinci: [[-550, 'panshu']],   // GG开局全量补
    city_oristano: [[-550, 'buni']],   // GG开局全量补
    city_heidelberg: [[-550, 'panshu']],   // GG开局全量补
    city_bremen: [[-550, 'panshu']],   // GG开局全量补
    city_genoa: [[-550, 'panshu']],   // GG开局全量补
    city_clavenna: [[-550, 'panshu']],   // GG开局全量补
    city_jelling: [[-550, 'panshu']],   // GG开局全量补
    city_hedeby: [[-550, 'panshu']],   // GG开局全量补
    city_hamburg: [[-550, 'panshu']],   // GG开局全量补
    city_pisa: [[-550, 'panshu']],   // GG开局全量补
    city_bulunruike: [[-550, 'panshu']],   // GG开局全量补
    city_lubeck: [[-550, 'panshu']],   // GG开局全量补
    city_aogesibao: [[-550, 'panshu']],   // GG开局全量补
    city_verona: [[-550, 'panshu']],   // GG开局全量补
    city_niulunbao: [[-550, 'panshu']],   // GG开局全量补
    city_florence: [[-550, 'panshu']],   // GG开局全量补
    city_gothenburg: [[-550, 'panshu']],   // GG开局全量补
    city_leigensibao: [[-550, 'panshu']],   // GG开局全量补
    city_rostock: [[-550, 'panshu']],   // GG开局全量补
    city_ravenna: [[-550, 'panshu']],   // GG开局全量补
    city_lilybaeum: [[-550, 'buni']],   // GG开局全量补
    city_bolandengbao: [[-550, 'panshu']],   // GG开局全量补
    city_gebenhagen: [[-550, 'panshu']],   // GG开局全量补
    city_canburg: [[-550, 'panshu']],   // GG开局全量补
    city_shiqieqing: [[-550, 'panshu']],   // GG开局全量补
    city_tabor: [[-550, 'panshu']],   // GG开局全量补
    city_meierfei: [[-550, 'panshu']],   // GG开局全量补
    city_lugidunum: [[-550, 'panshu']],   // GG开局全量补
    city_kesenza: [[-550, 'panshu']],   // GG开局全量补
    city_buernuo: [[-550, 'panshu']],   // GG开局全量补
    city_kljuc: [[-550, 'panshu']],   // GG开局全量补
    city_poznan: [[-550, 'panshu']],   // GG开局全量补
    city_aoermuci: [[-550, 'panshu']],   // GG开局全量补
    city_wupusala: [[-550, 'panshu']],   // GG开局全量补
    city_brundisium: [[-550, 'panshu']],   // GG开局全量补
    city_sidedegelmo: [[-550, 'panshu']],   // GG开局全量补
    city_ragusa: [[-550, 'panshu']],   // GG开局全量补
    city_weishibi: [[-550, 'panshu']],   // GG开局全量补
    city_sarajevo: [[-550, 'panshu']],   // GG开局全量补
    city_gdansk: [[-550, 'panshu']],   // GG开局全量补
    city_bedzin: [[-550, 'panshu']],   // GG开局全量补
    city_kelakefu: [[-550, 'panshu']],   // GG开局全量补
    city_kenisibao: [[-550, 'panshu']],   // GG开局全量补
    city_peiliang: [[-550, 'panshu']],   // GG开局全量补
    city_huasha: [[-550, 'panshu']],   // GG开局全量补
    city_marisia: [[-550, 'panshu']],   // GG开局全量补
    city_skopje: [[-550, 'paeonia']],   // GG开局全量补
    city_baba_vida: [[-550, 'panshu']],   // GG开局全量补
    city_eger: [[-550, 'panshu']],   // GG开局全量补
    city_brest: [[-550, 'panshu']],   // GG开局全量补
    city_geluodenuo: [[-550, 'panshu']],   // GG开局全量补
    city_kawunas: [[-550, 'panshu']],   // GG开局全量补
    city_liweifu: [[-550, 'panshu']],   // GG开局全量补
    city_liga: [[-550, 'panshu']],   // GG开局全量补
    city_agesi: [[-550, 'panshu']],   // GG开局全量补
    city_jialiqi: [[-550, 'panshu']],   // GG开局全量补
    city_talin: [[-550, 'panshu']],   // GG开局全量补
    city_pula: [[-550, 'panshu']],   // GG开局全量补
    city_taibade: [[-550, 'panshu']],   // GG开局全量补
    city_zhalange: [[-550, 'panshu']],   // GG开局全量补
    city_helate_city: [[-550, 'panshu']],   // GG开局全量补
    city_bosite: [[-550, 'panshu']],   // GG开局全量补
    city_jieshuangna: [[-550, 'sogdian']],   // GG开局全量补
    city_lanbaqiya: [[-550, 'aolitai']],   // GG开局全量补
    city_nuotaka: [[-550, 'sogdian']],   // GG开局全量补
    city_samaerhan: [[-550, 'sogdian']],   // GG开局全量补
    city_kuida: [[-550, 'panshu']],   // GG开局全量补
    city_lanshi: [[-550, 'panshu']],   // GG开局全量补
    city_patala: [[-550, 'panshu']],   // GG开局全量补
    city_jiaseni: [[-550, 'panshu']],   // GG开局全量补
    city_huoguocheng: [[-550, 'panshu']],   // GG开局全量补
    city_gaofu: [[-550, 'panshu']],   // GG开局全量补
    city_masaga: [[-550, 'asakaini']],   // GG开局全量补
    city_walanaxi: [[-550, 'jiashi_d']],   // GG开局全量补
    city_wangshecheng: [[-550, 'panshu']],   // GG开局全量补
    city_khiva: [[-550, 'panshu']],   // GG开局全量补
    city_yangjigan: [[-550, 'sijitai']],   // GG开局全量补
    city_fala: [[-550, 'panshu']],   // GG开局全量补
    city_dargan: [[-550, 'panshu']],   // GG开局全量补
    city_pengdi: [[-550, 'panshu']],   // GG开局全量补
    city_teerbate: [[-550, 'panshu']],   // GG开局全量补
    city_varaksha: [[-550, 'sogdian']],   // GG开局全量补
    city_malulude: [[-550, 'panshu']],   // GG开局全量补
    city_amucheng: [[-550, 'sogdian']],   // GG开局全量补
    city_qihe: [[-550, 'sijitai']],   // GG开局全量补
    city_helate: [[-550, 'panshu']],   // GG开局全量补
    city_fariyab: [[-550, 'panshu']],   // GG开局全量补
    city_zhande: [[-550, 'sijitai']],   // GG开局全量补
    city_aola: [[-550, 'aolitai']],   // GG开局全量补
    city_kandaha: [[-550, 'panshu']],   // GG开局全量补
    city_xiwanjin: [[-550, 'panshu']],   // GG开局全量补
    city_kalaqi: [[-550, 'panshu']],   // GG开局全量补
    city_jizhake: [[-550, 'sogdian']],   // GG开局全量补
    city_zhenzhuhe: [[-550, 'sijitai']],   // GG开局全量补
    city_fanyanna: [[-550, 'panshu']],   // GG开局全量补
    city_kanka: [[-550, 'sijitai']],   // GG开局全量补
    city_aluoer: [[-550, 'panshu']],   // GG开局全量补
    city_julushicheng: [[-550, 'sogdian']],   // GG开局全量补
    city_tashkent: [[-550, 'sijitai']],   // GG开局全量补
    city_sailan: [[-550, 'sijitai']],   // GG开局全量补
    city_huzhan: [[-550, 'sogdian']],   // GG开局全量补
    city_suomunate: [[-550, 'panshu']],   // GG开局全量补
    city_dinggucheng: [[-550, 'aswaka']],   // GG开局全量补
    city_fayzabad: [[-550, 'panshu']],   // GG开局全量补
    city_wuqi: [[-550, 'panshu']],   // GG开局全量补
    city_ahexikesi: [[-550, 'panshu']],   // GG开局全量补
    city_huoluoge: [[-550, 'panshu']],   // GG开局全量补
    city_humicheng: [[-550, 'panshu']],   // GG开局全量补
    city_patan: [[-550, 'panshu']],   // GG开局全量补
    city_atuoke: [[-550, 'panshu']],   // GG开局全量补
    city_ahmedabad: [[-550, 'panshu']],   // GG开局全量补
    city_hunduduo: [[-550, 'panshu']],   // GG开局全量补
    city_zhizhicheng: [[-550, 'sijitai']],   // GG开局全量补
    city_surat: [[-550, 'panshu']],   // GG开局全量补
    city_mumbai: [[-550, 'panshu']],   // GG开局全量补
    city_aonuosiyan: [[-550, 'asakaini']],   // GG开局全量补
    city_xiuxun: [[-550, 'panshu']],   // GG开局全量补
    city_meng: [[-550, 'panshu']],   // GG开局全量补
    city_yierkeshentan: [[-550, 'panshu']],   // GG开局全量补
    city_guoa: [[-550, 'panshu']],   // GG开局全量补
    city_laheer: [[-550, 'panshu']],   // GG开局全量补
    city_firozpur: [[-550, 'panshu']],   // GG开局全量补
    city_ajiemier: [[-550, 'panshu']],   // GG开局全量补
    city_hepancheng: [[-550, 'panshu']],   // GG开局全量补
    city_gongzhubao: [[-550, 'panshu']],   // GG开局全量补
    city_puticheng: [[-550, 'panshu']],   // GG开局全量补
    city_bijiabuer: [[-550, 'panshu']],   // GG开局全量补
    city_guli: [[-550, 'panshu']],   // GG开局全量补
    city_kajier: [[-550, 'panshu']],   // GG开局全量补
    city_yinai: [[-550, 'panshu']],   // GG开局全量补
    city_cochin: [[-550, 'panshu']],   // GG开局全量补
    city_hengbi: [[-550, 'panshu']],   // GG开局全量补
    city_quilon: [[-550, 'panshu']],   // GG开局全量补
    city_paixiucheng: [[-550, 'panshu']],   // GG开局全量补
    city_deli: [[-550, 'panshu']],   // GG开局全量补
    city_xiye: [[-550, 'panshu']],   // GG开局全量补
    city_bidar: [[-550, 'panshu']],   // GG开局全量补
    city_leh: [[-550, 'panshu']],   // GG开局全量补
    city_sangqi: [[-550, 'panshu']],   // GG开局全量补
    city_agela: [[-550, 'panshu']],   // GG开局全量补
    city_madula: [[-550, 'panshu']],   // GG开局全量补
    city_gwalior_fort: [[-550, 'panshu']],   // GG开局全量补
    city_pishan: [[-550, 'panshu']],   // GG开局全量补
    city_golconda: [[-550, 'panshu']],   // GG开局全量补
    city_wosedecheng: [[-550, 'panshu']],   // GG开局全量补
    city_weitoucheng: [[-550, 'panshu']],   // GG开局全量补
    city_tanjiawuer: [[-550, 'panshu']],   // GG开局全量补
    city_dashicheng: [[-550, 'panshu']],   // GG开局全量补
    city_jinqi: [[-550, 'panshu']],   // GG开局全量补
    city_almaliq: [[-550, 'sijitai']],   // GG开局全量补
    city_rituzong: [[-550, 'panshu']],   // GG开局全量补
    city_zhaburang2: [[-550, 'panshu']],   // GG开局全量补
    city_kelunpo: [[-550, 'panshu']],   // GG开局全量补
    city_gadake: [[-550, 'panshu']],   // GG开局全量补
    city_jiale: [[-550, 'panshu']],   // GG开局全量补
    city_bohuancheng: [[-550, 'panshu']],   // GG开局全量补
    city_madras: [[-550, 'panshu']],   // GG开局全量补
    city_longmucuo: [[-550, 'panshu']],   // GG开局全量补
    city_anulade: [[-550, 'panshu']],   // GG开局全量补
    city_qionglong: [[-550, 'panshu']],   // GG开局全量补
    city_mazhatage: [[-550, 'panshu']],   // GG开局全量补
    city_keliyashankou: [[-550, 'panshu']],   // GG开局全量补
    city_yuergun: [[-550, 'panshu']],   // GG开局全量补
    city_yili: [[-550, 'sijitai']],   // GG开局全量补
    city_mapangyongcuo: [[-550, 'panshu']],   // GG开局全量补
    city_yumi: [[-550, 'panshu']],   // GG开局全量补
    city_sheweicheng: [[-550, 'kosala']],   // GG开局全量补
    city_beiluocheng: [[-550, 'sijitai']],   // GG开局全量补
    city_ayuta: [[-550, 'kosala']],   // GG开局全量补
    city_jingjue: [[-550, 'panshu']],   // GG开局全量补
    city_dawushenkate: [[-550, 'panshu']],   // GG开局全量补
    city_yiluolucheng: [[-550, 'panshu']],   // GG开局全量补
    city_tacheng: [[-550, 'sijitai']],   // GG开局全量补
    city_payangyi: [[-550, 'panshu']],   // GG开局全量补
    city_taqian: [[-550, 'panshu']],   // GG开局全量补
    city_emil: [[-550, 'sijitai']],   // GG开局全量补
    city_yingsuochuan: [[-550, 'sijitai']],   // GG开局全量补
    city_danta: [[-550, 'kalinga']],   // GG开局全量补
    city_zhadunzong: [[-550, 'panshu']],   // GG开局全量补
    city_dushancheng: [[-550, 'sijitai']],   // GG开局全量补
    city_putijiaye: [[-550, 'panshu']],   // GG开局全量补
    city_huashicheng: [[-550, 'panshu']],   // GG开局全量补
    city_saga: [[-550, 'panshu']],   // GG开局全量补
    city_qiemo: [[-550, 'panshu']],   // GG开局全量补
    city_yeerdishi: [[-550, 'panshu']],   // GG开局全量补
    city_dzungar_basin: [[-550, 'panshu']],   // GG开局全量补
    city_puli: [[-550, 'kalinga']],   // GG开局全量补
    city_weili: [[-550, 'panshu']],   // GG开局全量补
    city_zhanbo: [[-550, 'anga']],   // GG开局全量补
    city_bishnupur: [[-550, 'sumo']],   // GG开局全量补
    city_fuhai: [[-550, 'panshu']],   // GG开局全量补
    city_wutucheng: [[-550, 'panshu']],   // GG开局全量补
    city_sajia: [[-550, 'panshu']],   // GG开局全量补
    city_danmoledi: [[-550, 'sumo']],   // GG开局全量补
    city_gaodacheng: [[-550, 'panshu']],   // GG开局全量补
    city_dabancheng: [[-550, 'panshu']],   // GG开局全量补
    city_naiman: [[-550, 'panshu']],   // GG开局全量补
    city_kolkata: [[-550, 'sumo']],   // GG开局全量补
    city_sangzhuzi: [[-550, 'panshu']],   // GG开局全量补
    city_sapi: [[-550, 'panshu']],   // GG开局全量补
    city_ruoqiang: [[-550, 'panshu']],   // GG开局全量补
    city_suomapuli: [[-550, 'panshu']],   // GG开局全量补
    city_gasikou: [[-550, 'panshu']],   // GG开局全量补
    city_yadong: [[-550, 'panshu']],   // GG开局全量补
    city_jiangzi: [[-550, 'panshu']],   // GG开局全量补
    city_jinshan: [[-550, 'panshu']],   // GG开局全量补
    city_tingbu: [[-550, 'panshu']],   // GG开局全量补
    city_gasinaoer: [[-550, 'panshu']],   // GG开局全量补
    city_chubusi: [[-550, 'panshu']],   // GG开局全量补
    city_jimai: [[-550, 'panshu']],   // GG开局全量补
    city_dangxiong: [[-550, 'panshu']],   // GG开局全量补
    city_chiting: [[-550, 'panshu']],   // GG开局全量补
    city_buergenjuntai: [[-550, 'panshu']],   // GG开局全量补
    city_kobdo: [[-550, 'panshu']],   // GG开局全量补
    city_niubiziliang: [[-550, 'panshu']],   // GG开局全量补
    city_pibo: [[-550, 'panshu']],   // GG开局全量补
    city_jidagang: [[-550, 'panshu']],   // GG开局全量补
    city_cuona: [[-550, 'panshu']],   // GG开局全量补
    city_heizong: [[-550, 'panshu']],   // GG开局全量补
    city_wubusabo: [[-550, 'panshu']],   // GG开局全量补
    city_sanlongsha: [[-550, 'panshu']],   // GG开局全量补
    city_balikun: [[-550, 'panshu']],   // GG开局全量补
    city_miaowu: [[-550, 'panshu']],   // GG开局全量补
    city_nichi: [[-550, 'panshu']],   // GG开局全量补
    city_nikoba: [[-550, 'panshu']],   // GG开局全量补
    city_suozong: [[-550, 'panshu']],   // GG开局全量补
    city_yumenguan: [[-550, 'panshu']],   // GG开局全量补
    city_kangla: [[-550, 'panshu']],   // GG开局全量补
    city_yangguan: [[-550, 'panshu']],   // GG开局全量补
    city_zhabuhanjuntai: [[-550, 'panshu']],   // GG开局全量补
    city_juemuzong: [[-550, 'panshu']],   // GG开局全量补
    city_mahaitai: [[-550, 'panshu']],   // GG开局全量补
    city_naomaohu: [[-550, 'panshu']],   // GG开局全量补
    city_geergang: [[-550, 'panshu']],   // GG开局全量补
    city_pagan: [[-550, 'panshu']],   // GG开局全量补
    city_taijinaier: [[-550, 'panshu']],   // GG开局全量补
    city_lushi: [[-550, 'yun']],   // GG开局全量补
    city_tongdi: [[-550, 'jin']],   // GG开局全量补
    city_suizhou: [[-550, 'zhou']],   // GG开局全量补
    city_yunmeng: [[-550, 'chuguo']],   // GG开局全量补
    city_xingtai: [[-550, 'jin']],   // GG开局全量补
    city_yucheng: [[-550, 'zhou']],   // GG开局全量补
    city_licheng: [[-550, 'jiangqi']],   // GG开局全量补
    city_tancheng: [[-550, 'zhou']],   // GG开局全量补
    city_huichuan: [[-550, 'panshu']],   // GG开局全量补
    city_jianchang: [[-550, 'panshu']],   // GG开局全量补
    city_meinuozhai: [[-550, 'panshu']],   // GG开局全量补
    city_qingxiguan: [[-550, 'panshu']],   // GG开局全量补
    city_yuegui: [[-550, 'panshu']],   // GG开局全量补
    city_tonghai: [[-550, 'panshu']],   // GG开局全量补
    city_situo: [[-550, 'panshu']],   // GG开局全量补
    city_chiwubao: [[-550, 'panshu']],   // GG开局全量补
    city_yunwu: [[-550, 'panshu']],   // GG开局全量补
    city_yandao: [[-550, 'panshu']],   // GG开局全量补
    city_panzhou: [[-550, 'panshu']],   // GG开局全量补
    city_xuecheng: [[-550, 'panshu']],   // GG开局全量补
    city_linqiong: [[-550, 'panshu']],   // GG开局全量补
    city_diezhou: [[-550, 'panshu']],   // GG开局全量补
    city_guankou: [[-550, 'panshu']],   // GG开局全量补
    city_leshan: [[-550, 'panshu']],   // GG开局全量补
    city_lintao: [[-550, 'panshu']],   // GG开局全量补
    city_maozhou: [[-550, 'panshu']],   // GG开局全量补
    city_wumeng: [[-550, 'panshu']],   // GG开局全量补
    city_aowei: [[-550, 'panshu']],   // GG开局全量补
    city_mianzhuguan: [[-550, 'panshu']],   // GG开局全量补
    city_luoxiong: [[-550, 'panshu']],   // GG开局全量补
    city_shimenguan: [[-550, 'panshu']],   // GG开局全量补
    city_shengjingguan: [[-550, 'panshu']],   // GG开局全量补
    city_dangchang: [[-550, 'panshu']],   // GG开局全量补
    city_bodao: [[-550, 'panshu']],   // GG开局全量补
    city_zuli: [[-550, 'panshu']],   // GG开局全量补
    city_hezhang: [[-550, 'panshu']],   // GG开局全量补
    city_zizhou: [[-550, 'panshu']],   // GG开局全量补
    city_wanwen: [[-550, 'panshu']],   // GG开局全量补
    city_zizhou_d: [[-550, 'panshu']],   // GG开局全量补
    city_mingsha: [[-550, 'panshu']],   // GG开局全量补
    city_bijie: [[-550, 'panshu']],   // GG开局全量补
    city_qiuchi: [[-550, 'panshu']],   // GG开局全量补
    city_guangnan: [[-550, 'panshu']],   // GG开局全量补
    city_jiangyang: [[-550, 'panshu']],   // GG开局全量补
    city_yongning2: [[-550, 'panshu']],   // GG开局全量补
    city_baishuiguan: [[-550, 'panshu']],   // GG开局全量补
    city_weirong: [[-550, 'yiqu']],   // GG开局全量补
    city_dafang: [[-550, 'panshu']],   // GG开局全量补
    city_puding: [[-550, 'panshu']],   // GG开局全量补
    city_langzhong_gucheng: [[-550, 'ba']],   // GG开局全量补
    city_guozhou: [[-550, 'ba']],   // GG开局全量补
    city_jilusai: [[-550, 'panshu']],   // GG开局全量补
    city_guangyuan: [[-550, 'panshu']],   // GG开局全量补
    city_chongqing: [[-550, 'ba']],   // GG开局全量补
    city_cen: [[-550, 'panshu']],   // GG开局全量补
    city_tianyang: [[-550, 'panshu']],   // GG开局全量补
    city_jingsai: [[-550, 'yiqu']],   // GG开局全量补
    city_juzhou: [[-550, 'panshu']],   // GG开局全量补
    city_luobo: [[-550, 'panshu']],   // GG开局全量补
    city_hanchang: [[-550, 'ba']],   // GG开局全量补
    city_keyimen: [[-550, 'panshu']],   // GG开局全量补
    city_longzhou: [[-550, 'qin']],   // GG开局全量补
    city_hailongtun: [[-550, 'panshu']],   // GG开局全量补
    city_dangqu: [[-550, 'ba']],   // GG开局全量补
    city_linrong: [[-550, 'panshu']],   // GG开局全量补
    city_fangqu: [[-550, 'yiqu']],   // GG开局全量补
    city_fuling: [[-550, 'ba']],   // GG开局全量补
    city_quyancheng: [[-550, 'yiqu']],   // GG开局全量补
    city_huashan: [[-550, 'panshu']],   // GG开局全量补
    city_jiading: [[-550, 'panshu']],   // GG开局全量补
    city_piandaoshui: [[-550, 'panshu']],   // GG开局全量补
    city_xingqing: [[-550, 'yiqu']],   // GG开局全量补
    city_sandou: [[-550, 'panshu']],   // GG开局全量补
    city_qielancheng: [[-550, 'panshu']],   // GG开局全量补
    city_changze: [[-550, 'panshu']],   // GG开局全量补
    city_leigong: [[-550, 'panshu']],   // GG开局全量补
    city_shizhu: [[-550, 'ba']],   // GG开局全量补
    city_guanglu: [[-550, 'panshu']],   // GG开局全量补
    city_nanpu: [[-550, 'ba']],   // GG开局全量补
    city_zhenyuan: [[-550, 'panshu']],   // GG开局全量补
    city_toumancheng: [[-550, 'panshu']],   // GG开局全量补
    city_ordos: [[-550, 'panshu']],   // GG开局全量补
    city_jingbianbao: [[-550, 'baidi']],   // GG开局全量补
    city_jinzhou_shanxi: [[-550, 'chuguo']],   // GG开局全量补
    city_xiushan: [[-550, 'panshu']],   // GG开局全量补
    city_bamian: [[-550, 'panshu']],   // GG开局全量补
    city_hetao: [[-550, 'panshu']],   // GG开局全量补
    city_laifeng: [[-550, 'ba']],   // GG开局全量补
    city_tanzhong: [[-550, 'panshu']],   // GG开局全量补
    city_fushi: [[-550, 'baidi']],   // GG开局全量补
    city_bushan: [[-550, 'panshu']],   // GG开局全量补
    city_pinglong: [[-550, 'panshu']],   // GG开局全量补
    city_yulin: [[-550, 'baidi']],   // GG开局全量补
    city_yuanzhou: [[-550, 'panshu']],   // GG开局全量补
    city_shayuan: [[-550, 'panshu']],   // GG开局全量补
    city_shangluo: [[-550, 'chuguo']],   // GG开局全量补
    city_dongshengzhou: [[-550, 'panshu']],   // GG开局全量补
    city_chilechuan: [[-550, 'panshu']],   // GG开局全量补
    city_guyangsai: [[-550, 'panshu']],   // GG开局全量补
    city_jintian: [[-550, 'panshu']],   // GG开局全量补
    city_chenzhou2: [[-550, 'chuguo']],   // GG开局全量补
    city_wuguan: [[-550, 'chuguo']],   // GG开局全量补
    city_guyanguan: [[-550, 'panshu']],   // GG开局全量补
    city_yongan: [[-550, 'panshu']],   // GG开局全量补
    city_fangling: [[-550, 'chuguo']],   // GG开局全量补
    city_yunyang: [[-550, 'chuguo']],   // GG开局全量补
    city_hanguguan: [[-550, 'jin']],   // GG开局全量补
    city_hedong: [[-550, 'jin']],   // GG开局全量补
    city_fuzhou_fugu: [[-550, 'baidi']],   // GG开局全量补
    city_cili: [[-550, 'chuguo']],   // GG开局全量补
    city_mailingguan: [[-550, 'panshu']],   // GG开局全量补
    city_cangwu: [[-550, 'panshu']],   // GG开局全量补
    city_shaozhou: [[-550, 'panshu']],   // GG开局全量补
    city_piantouguan: [[-550, 'baidi']],   // GG开局全量补
    city_junzhou: [[-550, 'chuguo']],   // GG开局全量补
    city_hezhou: [[-550, 'panshu']],   // GG开局全量补
    city_yongzhou_hn: [[-550, 'panshu']],   // GG开局全量补
    city_jingzhou: [[-550, 'panshu']],   // GG开局全量补
    city_mianchi: [[-550, 'zhou']],   // GG开局全量补
    city_dangyang: [[-550, 'chuguo']],   // GG开局全量补
    city_shengle: [[-550, 'panshu']],   // GG开局全量补
    city_baibogu: [[-550, 'jin']],   // GG开局全量补
    city_zhaoqing: [[-550, 'panshu']],   // GG开局全量补
    city_shicheng: [[-550, 'chuguo']],   // GG开局全量补
    city_yangshanguan: [[-550, 'panshu']],   // GG开局全量补
    city_xiurongchuan: [[-550, 'baidi']],   // GG开局全量补
    city_guangchengguan: [[-550, 'zhou']],   // GG开局全量补
    city_changsha: [[-550, 'chuguo']],   // GG开局全量补
    city_guiyang: [[-550, 'panshu']],   // GG开局全量补
    city_qingyuan: [[-550, 'panshu']],   // GG开局全量补
    city_jining: [[-550, 'panshu']],   // GG开局全量补
    city_baling: [[-550, 'chuguo']],   // GG开局全量补
    city_zhangguojuncheng: [[-550, 'baidi']],   // GG开局全量补
    city_huangxiguan: [[-550, 'panshu']],   // GG开局全量补
    city_eyu: [[-550, 'jin']],   // GG开局全量补
    city_aomen: [[-550, 'panshu']],   // GG开局全量补
    city_qujiang: [[-550, 'panshu']],   // GG开局全量补
    city_pingxingguan: [[-550, 'baidi']],   // GG开局全量补
    city_jingxingguan: [[-550, 'jin']],   // GG开局全量补
    city_danhanshan: [[-550, 'panshu']],   // GG开局全量补
    city_hengpuguan: [[-550, 'panshu']],   // GG开局全量补
    city_daixian: [[-550, 'baidi']],   // GG开局全量补
    city_feihu: [[-550, 'baidi']],   // GG开局全量补
    city_xinghe: [[-550, 'panshu']],   // GG开局全量补
    city_qianzhou: [[-550, 'panshu']],   // GG开局全量补
    city_chenjun: [[-550, 'zhou']],   // GG开局全量补
    city_luling: [[-550, 'panshu']],   // GG开局全量补
    city_liyang: [[-550, 'jin']],   // GG开局全量补
    city_huangchuan: [[-550, 'chuguo']],   // GG开局全量补
    city_xuanhua: [[-550, 'baidi']],   // GG开局全量补
    city_longchuan: [[-550, 'panshu']],   // GG开局全量补
    city_zijingguan: [[-550, 'baidi']],   // GG开局全量补
    city_daming: [[-550, 'zhou']],   // GG开局全量补
    city_qichun: [[-550, 'chuguo']],   // GG开局全量补
    city_xindu: [[-550, 'jin']],   // GG开局全量补
    city_chaisang: [[-550, 'chuguo']],   // GG开局全量补
    city_ruijin: [[-550, 'panshu']],   // GG开局全量补
    city_hejian: [[-550, 'yan']],   // GG开局全量补
    city_jingzhou2: [[-550, 'jiangqi']],   // GG开局全量补
    city_linchuan: [[-550, 'panshu']],   // GG开局全量补
    city_yongcheng: [[-550, 'zhou']],   // GG开局全量补
    city_pingyuan: [[-550, 'jiangqi']],   // GG开局全量补
    city_wenan: [[-550, 'yan']],   // GG开局全量补
    city_qianshan: [[-550, 'chuguo']],   // GG开局全量补
    city_liuxian: [[-550, 'chuguo']],   // GG开局全量补
    city_haiyang: [[-550, 'panshu']],   // GG开局全量补
    city_tingzhou: [[-550, 'panshu']],   // GG开局全量补
    city_raozhou: [[-550, 'panshu']],   // GG开局全量补
    city_gubeikou: [[-550, 'yan']],   // GG开局全量补
    city_hefei: [[-550, 'chuguo']],   // GG开局全量补
    city_yiyang: [[-550, 'panshu']],   // GG开局全量补
    city_piaoyujin: [[-550, 'yan']],   // GG开局全量补
    city_lanling: [[-550, 'zhou']],   // GG开局全量补
    city_zhangzhou: [[-550, 'panshu']],   // GG开局全量补
    city_qingshiguan: [[-550, 'jiangqi']],   // GG开局全量补
    city_datong2: [[-550, 'wu']],   // GG开局全量补
    city_shaxian: [[-550, 'panshu']],   // GG开局全量补
    city_jingkou: [[-550, 'wu']],   // GG开局全量补
    city_yixian: [[-550, 'panshu']],   // GG开局全量补
    city_chongan: [[-550, 'panshu']],   // GG开局全量补
    city_yanping: [[-550, 'panshu']],   // GG开局全量补
    city_jianning: [[-550, 'panshu']],   // GG开局全量补
    city_langya: [[-550, 'zhou']],   // GG开局全量补
    city_zhongli: [[-550, 'wu']],   // GG开局全量补
    city_xianxia: [[-550, 'panshu']],   // GG开局全量补
    city_qingjingsi: [[-550, 'panshu']],   // GG开局全量补
    city_songmo: [[-550, 'panshu']],   // GG开局全量补
    city_wanling: [[-550, 'wu']],   // GG开局全量补
    city_zhenghe: [[-550, 'panshu']],   // GG开局全量补
    city_quzhou: [[-550, 'yue']],   // GG开局全量补
    city_feiru: [[-550, 'yan']],   // GG开局全量补
    city_qingxi: [[-550, 'yue']],   // GG开局全量补
    city_huaiyin: [[-550, 'panshu']],   // GG开局全量补
    city_penghu: [[-550, 'panshu']],   // GG开局全量补
    city_chimushan: [[-550, 'panshu']],   // GG开局全量补
    city_wuzhou: [[-550, 'yue']],   // GG开局全量补
    city_dusong: [[-550, 'wu']],   // GG开局全量补
    city_hengyu: [[-550, 'panshu']],   // GG开局全量补
    city_chuzhou_zj: [[-550, 'panshu']],   // GG开局全量补
    city_jiaoxi: [[-550, 'jiangqi']],   // GG开局全量补
    city_hailing: [[-550, 'wu']],   // GG开局全量补
    city_jimo: [[-550, 'jiangqi']],   // GG开局全量补
    city_zhuluo: [[-550, 'panshu']],   // GG开局全量补
    city_changhua_tw: [[-550, 'panshu']],   // GG开局全量补
    city_wenzhou: [[-550, 'panshu']],   // GG开局全量补
    city_dengzhou: [[-550, 'jiangqi']],   // GG开局全量补
    city_shanxian: [[-550, 'yue']],   // GG开局全量补
    city_mudan: [[-550, 'panshu']],   // GG开局全量补
    city_tuhe: [[-550, 'panshu']],   // GG开局全量补
    city_ninghai: [[-550, 'yue']],   // GG开局全量补
    city_taizhou_zj: [[-550, 'panshu']],   // GG开局全量补
    city_shanghai: [[-550, 'wu']],   // GG开局全量补
    city_mengjia: [[-550, 'panshu']],   // GG开局全量补
    city_qingyuan_zj: [[-550, 'yue']],   // GG开局全量补
    city_guangning: [[-550, 'panshu']],   // GG开局全量补
    city_wendeng: [[-550, 'jiangqi']],   // GG开局全量补
    city_metuo: [[-550, 'panshu']],   // GG开局全量补
    city_srikshetra: [[-550, 'panshu']],   // GG开局全量补
    city_xingxingxia: [[-550, 'panshu']],   // GG开局全量补
    city_yaqi: [[-550, 'panshu']],   // GG开局全量补
    city_qiongbu: [[-550, 'panshu']],   // GG开局全量补
    city_shwebo: [[-550, 'panshu']],   // GG开局全量补
    city_porbazhyn: [[-550, 'panshu']],   // GG开局全量补
    city_galangzong: [[-550, 'panshu']],   // GG开局全量补
    city_jinchangcheng: [[-550, 'panshu']],   // GG开局全量补
    city_ava: [[-550, 'panshu']],   // GG开局全量补
    city_dongxu_old: [[-550, 'panshu']],   // GG开局全量补
    city_nangqian: [[-550, 'panshu']],   // GG开局全量补
    city_riwoche: [[-550, 'panshu']],   // GG开局全量补
    city_heishacheng: [[-550, 'panshu']],   // GG开局全量补
    city_wuliyasutai: [[-550, 'panshu']],   // GG开局全量补
    city_jiegu: [[-550, 'panshu']],   // GG开局全量补
    city_kangyanchuan: [[-550, 'panshu']],   // GG开局全量补
    city_kaungton: [[-550, 'panshu']],   // GG开局全量补
    city_basu: [[-550, 'panshu']],   // GG开局全量补
    city_mizhina: [[-550, 'panshu']],   // GG开局全量补
    city_chijin: [[-550, 'panshu']],   // GG开局全量补
    city_thaton: [[-550, 'panshu']],   // GG开局全量补
    city_temermen: [[-550, 'panshu']],   // GG开局全量补
    city_mubang: [[-550, 'panshu']],   // GG开局全量补
    city_buerhanbuda: [[-550, 'panshu']],   // GG开局全量补
    city_santaguan: [[-550, 'panshu']],   // GG开局全量补
    city_teshuolankalun: [[-550, 'panshu']],   // GG开局全量补
    city_tengyuecheng: [[-550, 'panshu']],   // GG开局全量补
    city_mangkangzong: [[-550, 'panshu']],   // GG开局全量补
    city_adunzi: [[-550, 'panshu']],   // GG开局全量补
    city_huashixia: [[-550, 'panshu']],   // GG开局全量补
    city_jiluoshan: [[-550, 'panshu']],   // GG开局全量补
    city_baidalik: [[-550, 'panshu']],   // GG开局全量补
    city_baoshan: [[-550, 'panshu']],   // GG开局全量补
    city_derge: [[-550, 'panshu']],   // GG开局全量补
    city_cangyuan: [[-550, 'panshu']],   // GG开局全量补
    city_jianshuijinguan: [[-550, 'panshu']],   // GG开局全量补
    city_teerhunjuntai: [[-550, 'panshu']],   // GG开局全量补
    city_mufu: [[-550, 'panshu']],   // GG开局全量补
    city_shuanghe: [[-550, 'panshu']],   // GG开局全量补
    city_biaoshi: [[-550, 'panshu']],   // GG开局全量补
    city_ganzi: [[-550, 'panshu']],   // GG开局全量补
    city_litangzong: [[-550, 'panshu']],   // GG开局全量补
    city_chingkham: [[-550, 'panshu']],   // GG开局全量补
    city_mengshe: [[-550, 'panshu']],   // GG开局全量补
    city_tunwuli: [[-550, 'panshu']],   // GG开局全量补
    city_pagaruyung: [[-550, 'panshu']],   // GG开局全量补
    city_dafeichuan: [[-550, 'panshu']],   // GG开局全量补
    city_mengle: [[-550, 'panshu']],   // GG开局全量补
    city_dadoubagu: [[-550, 'panshu']],   // GG开局全量补
    city_yinsheng: [[-550, 'panshu']],   // GG开局全量补
    city_hangai: [[-550, 'panshu']],   // GG开局全量补
    city_juyansai: [[-550, 'panshu']],   // GG开局全量补
    city_ruoshui: [[-550, 'panshu']],   // GG开局全量补
    city_otuken: [[-550, 'panshu']],   // GG开局全量补
    city_pattani: [[-550, 'panshu']],   // GG开局全量补
    city_haomen: [[-550, 'panshu']],   // GG开局全量补
    city_saiyinshanda: [[-550, 'panshu']],   // GG开局全量补
    city_maqu: [[-550, 'panshu']],   // GG开局全量补
    city_weichu: [[-550, 'panshu']],   // GG开局全量补
    city_dajianlu: [[-550, 'panshu']],   // GG开局全量补
    city_khorat: [[-550, 'panshu']],   // GG开局全量补
    city_chanthaburi: [[-550, 'panshu']],   // GG开局全量补
    city_langbolabang: [[-550, 'panshu']],   // GG开局全量补
    city_wanxiang: [[-550, 'panshu']],   // GG开局全量补
    city_suoling: [[-550, 'panshu']],   // GG开局全量补
    city_hanhai: [[-550, 'panshu']],   // GG开局全量补
    city_danmaxi: [[-550, 'panshu']],   // GG开局全量补
    city_angkor: [[-550, 'panshu']],   // GG开局全量补
    city_douweihunhe: [[-550, 'panshu']],   // GG开局全量补
    city_kereyid: [[-550, 'panshu']],   // GG开局全量补
    city_luhun: [[-550, 'panshu']],   // GG开局全量补
    city_yanran_stone: [[-550, 'panshu']],   // GG开局全量补
    city_sanfoqi: [[-550, 'panshu']],   // GG开局全量补
    city_piyetuo: [[-550, 'panshu']],   // GG开局全量补
    city_hoabinh: [[-550, 'panshu']],   // GG开局全量补
    city_yian: [[-550, 'panshu']],   // GG开局全量补
    city_xidu: [[-550, 'panshu']],   // GG开局全量补
    city_hoalu: [[-550, 'panshu']],   // GG开局全量补
    city_sanpu: [[-550, 'panshu']],   // GG开局全量补
    city_shangding: [[-550, 'panshu']],   // GG开局全量补
    city_wandan: [[-550, 'panshu']],   // GG开局全量补
    city_merkit: [[-550, 'panshu']],   // GG开局全量补
    city_junjishan: [[-550, 'panshu']],   // GG开局全量补
    city_donghai: [[-550, 'panshu']],   // GG开局全量补
    city_kunlundao: [[-550, 'panshu']],   // GG开局全量补
    city_yuntun: [[-550, 'panshu']],   // GG开局全量补
    city_giadinh: [[-550, 'panshu']],   // GG开局全量补
    city_zhennanguan: [[-550, 'panshu']],   // GG开局全量补
    city_saierwusu: [[-550, 'panshu']],   // GG开局全量补
    city_batavia: [[-550, 'panshu']],   // GG开局全量补
    city_woluduobali: [[-550, 'panshu']],   // GG开局全量补
    city_xiaoyenisei: [[-550, 'panshu']],   // GG开局全量补
    city_bangdun: [[-550, 'panshu']],   // GG开局全量补
    city_xianglin: [[-550, 'panshu']],   // GG开局全量补
    city_myson: [[-550, 'panshu']],   // GG开局全量补
    city_langjuxu: [[-550, 'panshu']],   // GG开局全量补
    city_yazhou: [[-550, 'panshu']],   // GG开局全量补
    city_dupan: [[-550, 'panshu']],   // GG开局全量补
    city_qudiaoalan: [[-550, 'panshu']],   // GG开局全量补
    city_hepu: [[-550, 'panshu']],   // GG开局全量补
    city_haikang: [[-550, 'panshu']],   // GG开局全量补
    city_saiyinsanda: [[-550, 'panshu']],   // GG开局全量补
    city_kalasan: [[-550, 'panshu']],   // GG开局全量补
    city_guyanshan: [[-550, 'panshu']],   // GG开局全量补
    city_sangguer: [[-550, 'panshu']],   // GG开局全量补
    city_gaoliang: [[-550, 'panshu']],   // GG开局全量补
    city_onon: [[-550, 'panshu']],   // GG开局全量补
    city_teluowulan: [[-550, 'panshu']],   // GG开局全量补
    city_wulihong: [[-550, 'panshu']],   // GG开局全量补
    city_saihantala: [[-550, 'panshu']],   // GG开局全量补
    city_kerulen: [[-550, 'panshu']],   // GG开局全量补
    city_chita: [[-550, 'panshu']],   // GG开局全量补
    city_bayantumen: [[-550, 'panshu']],   // GG开局全量补
    city_kuoyitian: [[-550, 'panshu']],   // GG开局全量补
    city_shangdu: [[-550, 'panshu']],   // GG开局全量补
    city_shilekahe: [[-550, 'panshu']],   // GG开局全量补
    city_nibuchu: [[-550, 'panshu']],   // GG开局全量补
    city_yingchang: [[-550, 'panshu']],   // GG开局全量补
    city_wuliyasitai: [[-550, 'panshu']],   // GG开局全量补
    city_bayanwula: [[-550, 'panshu']],   // GG开局全量补
    city_tatar: [[-550, 'panshu']],   // GG开局全量补
    city_erguna: [[-550, 'panshu']],   // GG开局全量补
    city_julunbo: [[-550, 'panshu']],   // GG开局全量补
    city_raoleshui: [[-550, 'panshu']],   // GG开局全量补
    city_halagaitu2: [[-550, 'panshu']],   // GG开局全量补
    city_linhuang: [[-550, 'panshu']],   // GG开局全量补
    city_jiangsheng: [[-550, 'panshu']],   // GG开局全量补
    city_saerdulu: [[-550, 'panshu']],   // GG开局全量补
    city_gaxian: [[-550, 'panshu']],   // GG开局全量补
    city_chifeng: [[-550, 'panshu']],   // GG开局全量补
    city_manila: [[-550, 'panshu']],   // GG开局全量补
    city_huoluo: [[-550, 'panshu']],   // GG开局全量补
    city_geerbiqi: [[-550, 'panshu']],   // GG开局全量补
    city_jilishan: [[-550, 'panshu']],   // GG开局全量补
    city_daerhan: [[-550, 'panshu']],   // GG开局全量补
    city_shenyang: [[-550, 'panshu']],   // GG开局全量补
    city_diaoyudao: [[-550, 'panshu']],   // GG开局全量补
    city_bukui: [[-550, 'panshu']],   // GG开局全量补
    city_cebu: [[-550, 'panshu']],   // GG开局全量补
    city_wugucheng: [[-550, 'panshu']],   // GG开局全量补
    city_xianping: [[-550, 'panshu']],   // GG开局全量补
    city_bamiancheng: [[-550, 'panshu']],   // GG开局全量补
    city_boduo: [[-550, 'hui']],   // GG开局全量补
    city_pidao: [[-550, 'panshu']],   // GG开局全量补
    city_palapag: [[-550, 'panshu']],   // GG开局全量补
    city_fuyu: [[-550, 'hui']],   // GG开局全量补
    city_moergen: [[-550, 'panshu']],   // GG开局全量补
    city_gugudao: [[-550, 'panshu']],   // GG开局全量补
    city_kuanchengzi: [[-550, 'hui']],   // GG开局全量补
    city_tongjiajiang: [[-550, 'hui']],   // GG开局全量补
    city_haeju: [[-550, 'panshu']],   // GG开局全量补
    city_huifa: [[-550, 'hui']],   // GG开局全量补
    city_jindo: [[-550, 'panshu']],   // GG开局全量补
    city_xingzhuting: [[-550, 'panshu']],   // GG开局全量补
    city_longtanshancheng: [[-550, 'hui']],   // GG开局全量补
    city_huma: [[-550, 'panshu']],   // GG开局全量补
    city_geumseong: [[-550, 'panshu']],   // GG开局全量补
    city_yalu: [[-550, 'hui']],   // GG开局全量补
    city_huining: [[-550, 'panshu']],   // GG开局全量补
    city_hanseong: [[-550, 'panshu']],   // GG开局全量补
    city_yuezhi: [[-550, 'panshu']],   // GG开局全量补
    city_jeonju: [[-550, 'panshu']],   // GG开局全量补
    city_deokwon: [[-550, 'hui']],   // GG开局全量补
    city_deernate: [[-550, 'panshu']],   // GG开局全量补
    city_cheollyeong: [[-550, 'hui']],   // GG开局全量补
    city_suncheon_k: [[-550, 'panshu']],   // GG开局全量补
    city_yeren_base: [[-550, 'panshu']],   // GG开局全量补
    city_shuri: [[-550, 'panshu']],   // GG开局全量补
    city_guoyuancheng: [[-550, 'panshu']],   // GG开局全量补
    city_jinju: [[-550, 'panshu']],   // GG开局全量补
    city_shangzhou: [[-550, 'panshu']],   // GG开局全量补
    city_wushecheng: [[-550, 'panshu']],   // GG开局全量补
    city_ambon: [[-550, 'panshu']],   // GG开局全量补
    city_aodongcheng: [[-550, 'panshu']],   // GG开局全量补
    city_goto: [[-550, 'panshu']],   // GG开局全量补
    city_gimhae: [[-550, 'panshu']],   // GG开局全量补
    city_heseluo: [[-550, 'hui']],   // GG开局全量补
    city_jincheng_silla: [[-550, 'panshu']],   // GG开局全量补
    city_tsushima: [[-550, 'panshu']],   // GG开局全量补
    city_longer: [[-550, 'hui']],   // GG开局全量补
    city_wuguo: [[-550, 'panshu']],   // GG开局全量补
    city_akakinagusuku: [[-550, 'panshu']],   // GG开局全量补
    city_yuanzhishi: [[-550, 'panshu']],   // GG开局全量补
    city_xupin: [[-550, 'hui']],   // GG开局全量补
    city_nagasaki: [[-550, 'panshu']],   // GG开局全量补
    city_banda: [[-550, 'panshu']],   // GG开局全量补
    city_wuyun: [[-550, 'panshu']],   // GG开局全量补
    city_taizaifu: [[-550, 'panshu']],   // GG开局全量补
    city_satsuma: [[-550, 'panshu']],   // GG开局全量补
    city_xiongben: [[-550, 'panshu']],   // GG开局全量补
    city_chijianguan: [[-550, 'panshu']],   // GG开局全量补
    city_pennuli: [[-550, 'panshu']],   // GG开局全量补
    city_akaogicheng: [[-550, 'panshu']],   // GG开局全量补
    city_dongkang: [[-550, 'panshu']],   // GG开局全量补
    city_yamaguchi: [[-550, 'panshu']],   // GG开局全量补
    city_funei: [[-550, 'panshu']],   // GG开局全量补
    city_niman: [[-550, 'panshu']],   // GG开局全量补
    city_fenglin: [[-550, 'panshu']],   // GG开局全量补
    city_lahasusu: [[-550, 'panshu']],   // GG开局全量补
    city_yoshida: [[-550, 'panshu']],   // GG开局全量补
    city_songshan: [[-550, 'panshu']],   // GG开局全量补
    city_noshima: [[-550, 'panshu']],   // GG开局全量补
    city_izumo: [[-550, 'panshu']],   // GG开局全量补
    city_okafu: [[-550, 'panshu']],   // GG开局全量补
    city_guizhicheng: [[-550, 'panshu']],   // GG开局全量补
    city_xierka: [[-550, 'panshu']],   // GG开局全量补
    city_himeji: [[-550, 'panshu']],   // GG开局全量补
    city_boli2: [[-550, 'panshu']],   // GG开局全量补
    city_asuka: [[-550, 'panshu']],   // GG开局全量补
    city_kushimoto: [[-550, 'panshu']],   // GG开局全量补
    city_nabari: [[-550, 'panshu']],   // GG开局全量补
    city_kitanosho: [[-550, 'panshu']],   // GG开局全量补
    city_fuwa: [[-550, 'panshu']],   // GG开局全量补
    city_jianghu: [[-550, 'panshu']],   // GG开局全量补
    city_toba: [[-550, 'panshu']],   // GG开局全量补
    city_atsuta: [[-550, 'panshu']],   // GG开局全量补
    city_valen: [[-550, 'panshu']],   // GG开局全量补
    city_gaodao: [[-550, 'panshu']],   // GG开局全量补
    city_kasugayama: [[-550, 'panshu']],   // GG开局全量补
    city_ueda: [[-550, 'panshu']],   // GG开局全量补
    city_junfucheng: [[-550, 'panshu']],   // GG开局全量补
    city_tsutsujigasaki: [[-550, 'panshu']],   // GG开局全量补
    city_shimoda: [[-550, 'panshu']],   // GG开局全量补
    city_kamakura: [[-550, 'panshu']],   // GG开局全量补
    city_nuergan: [[-550, 'panshu']],   // GG开局全量补
    city_edo: [[-550, 'panshu']],   // GG开局全量补
    city_utsunomiya: [[-550, 'panshu']],   // GG开局全量补
    city_tsuruga: [[-550, 'panshu']],   // GG开局全量补
    city_qiji: [[-550, 'panshu']],   // GG开局全量补
    city_katsuyama: [[-550, 'panshu']],   // GG开局全量补
    city_xiantai: [[-550, 'panshu']],   // GG开局全量补
    city_yanaginogosho: [[-550, 'panshu']],   // GG开局全量补
    city_bailao: [[-550, 'panshu']],   // GG开局全量补
    city_genjo: [[-550, 'panshu']],   // GG开局全量补
    city_zonggu: [[-550, 'panshu']],   // GG开局全量补
    city_nanghar: [[-550, 'panshu']],   // GG开局全量补
    city_baizhu: [[-550, 'panshu']],   // GG开局全量补
    city_nuotuoluo: [[-550, 'panshu']],   // GG开局全量补
    city_moyoro: [[-550, 'panshu']],   // GG开局全量补
    city_hagatna: [[-550, 'panshu']],   // GG开局全量补
    city_nanmadol: [[-550, 'panshu']],   // GG开局全量补
    city_mua: [[-550, 'panshu']],   // GG开局全量补
    city_lahaina: [[-550, 'panshu']],   // GG开局全量补
    city_tahiti: [[-550, 'panshu']],   // GG开局全量补
    city_rapanui: [[-550, 'panshu']],   // GG开局全量补
    city_tzintzuntzan: [[-550, 'panshu']],   // GG开局全量补
    city_acapulco: [[-550, 'panshu']],   // GG开局全量补
    city_veracruz: [[-550, 'panshu']],   // GG开局全量补
    city_palenque: [[-550, 'panshu']],   // GG开局全量补
    city_tikal: [[-550, 'panshu']],   // GG开局全量补
    city_copan: [[-550, 'panshu']],   // GG开局全量补
    city_realejo: [[-550, 'panshu']],   // GG开局全量补
    city_nicaragua: [[-550, 'panshu']],   // GG开局全量补
    city_havana: [[-550, 'panshu']],   // GG开局全量补
    city_shengaogusiding: [[-550, 'panshu']],   // GG开局全量补
    city_tumbes: [[-550, 'panshu']],   // GG开局全量补
    city_guayaquil: [[-550, 'panshu']],   // GG开局全量补
    city_portobelo: [[-550, 'panshu']],   // GG开局全量补
    city_banama: [[-550, 'panshu']],   // GG开局全量补
    city_chanchan: [[-550, 'panshu']],   // GG开局全量补
    city_tumebamba: [[-550, 'panshu']],   // GG开局全量补
    city_quito: [[-550, 'panshu']],   // GG开局全量补
    city_comagre: [[-550, 'panshu']],   // GG开局全量补
    city_lima: [[-550, 'panshu']],   // GG开局全量补
    city_yala: [[-550, 'panshu']],   // GG开局全量补
    city_portroyal: [[-550, 'panshu']],   // GG开局全量补
    city_jamestown: [[-550, 'panshu']],   // GG开局全量补
    city_onondaga: [[-550, 'panshu']],   // GG开局全量补
    city_katachena: [[-550, 'panshu']],   // GG开局全量补
    city_bacata: [[-550, 'panshu']],   // GG开局全量补
    city_newamsterdam: [[-550, 'panshu']],   // GG开局全量补
    city_teyuna: [[-550, 'panshu']],   // GG开局全量补
    city_tucapel: [[-550, 'panshu']],   // GG开局全量补
    city_andahuaylas: [[-550, 'panshu']],   // GG开局全量补
    city_hongsa: [[-550, 'panshu']],   // GG开局全量补
    city_valdivia: [[-550, 'panshu']],   // GG开局全量补
    city_concepcion: [[-550, 'panshu']],   // GG开局全量补
    city_suojiamosuo: [[-550, 'panshu']],   // GG开局全量补
    city_machu_picchu: [[-550, 'panshu']],   // GG开局全量补
    city_kelipuli: [[-550, 'panshu']],   // GG开局全量补
    city_valparaiso: [[-550, 'panshu']],   // GG开局全量补
    city_bideluoa: [[-550, 'panshu']],   // GG开局全量补
    city_quebec: [[-550, 'panshu']],   // GG开局全量补
    city_felipe: [[-550, 'panshu']],   // GG开局全量补
    city_arica: [[-550, 'panshu']],   // GG开局全量补
    city_shengduomingge: [[-550, 'panshu']],   // GG开局全量补
    city_mendoza: [[-550, 'panshu']],   // GG开局全量补
    city_diyawanake: [[-550, 'panshu']],   // GG开局全量补
    city_atacama: [[-550, 'panshu']],   // GG开局全量补
    city_sanjulian: [[-550, 'panshu']],   // GG开局全量补
    city_bermuda: [[-550, 'panshu']],   // GG开局全量补
    city_martinique: [[-550, 'panshu']],   // GG开局全量补
    city_buenosaires: [[-550, 'panshu']],   // GG开局全量补
    city_yiguasu: [[-550, 'panshu']],   // GG开局全量补
    city_saopaulo: [[-550, 'panshu']],   // GG开局全量补
    city_saovicente: [[-550, 'panshu']],   // GG开局全量补
    city_kabufoliwu: [[-550, 'panshu']],   // GG开局全量补
    city_salvador: [[-550, 'panshu']],   // GG开局全量补
    city_olinda: [[-550, 'panshu']],   // GG开局全量补
    city_sainthelena: [[-550, 'panshu']],   // GG开局全量补
    city_luanda: [[-550, 'panshu']],   // GG开局全量补
    city_cape_town: [[-550, 'panshu']],   // GG开局全量补
    city_sofala: [[-550, 'panshu']],   // GG开局全量补
    city_kilwa: [[-550, 'panshu']],   // GG开局全量补
    city_mombasa: [[-550, 'panshu']],   // GG开局全量补
    city_malindi: [[-550, 'panshu']],   // GG开局全量补
    city_mozambique: [[-550, 'panshu']],   // GG开局全量补
    city_mauritius: [[-550, 'panshu']],   // GG开局全量补
};
