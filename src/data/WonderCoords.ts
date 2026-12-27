/**
 * 主奇观的遗址或建筑群坐标，顺序同 CITY_WONDER。附加奇观直接在 CITY_WONDER_EXTRA 登记。
 * 据点只管归属与显隐。移动金帐、未能定位的建筑和泛指文化地标沿用据点位置。
 * 成吉思汗大帐随哈拉和林。希腊底比斯的斯芬克斯与吉萨狮身人面像分别处理。
 */
export const WONDER_COORD: Record<string, { lat: number; lng: number; place: string }> = {
    'MEDI_WONDER_ARMENIANS': { lat: 40.16184, lng: 44.2911, place: '瓦加尔沙帕特' }, // 埃奇米阿津主教座堂
    'SEAS_WONDER_KHMER': { lat: 13.4125, lng: 103.86667, place: '吴哥' }, // 吴哥窟中央大殿
    'WEST_WONDER_FRANKS': { lat: 48.4478, lng: 1.4878, place: '沙特尔' }, // 沙特尔圣母主教座堂
    'ASIA_WONDER_CHINESE': { lat: 39.88225, lng: 116.40662, place: '北京' }, // 天坛祈年殿
    'PERSIAN_WONDER_ACHAEMENIDS': { lat: 29.93516, lng: 52.8896, place: '波斯波利斯' }, // 阿帕达纳宫
    'SLAV_WONDER_MAGYARS': { lat: 45.74917, lng: 22.88833, place: '胡内多阿拉' }, // 科文城堡
    'SLAV_WONDER_BOHEMIANS': { lat: 50.0872, lng: 14.4278, place: '布拉格' }, // 布拉格火药塔
    'ASIA_WONDER_SHU': { lat: 30.64831, lng: 104.04703, place: '成都' }, // 成都武侯祠
    'ORIE_WONDER_SARACENS': { lat: 34.20717, lng: 43.88029, place: '萨迈拉' }, // 萨迈拉大清真寺螺旋塔
    'INDI_WONDER_HINDUSTANIS': { lat: 28.59328, lng: 77.25069, place: '德里' }, // 胡马雍陵
    'MEDI_WONDER_GEORGIANS': { lat: 41.84227, lng: 44.72099, place: '姆茨赫塔' }, // 生命之柱大教堂
    'WEST_WONDER_BURGUNDIANS': { lat: 50.84639, lng: 4.35167, place: '布鲁塞尔' }, // 布鲁塞尔市政厅
    'WEST_WONDER_CELTS': { lat: 52.52, lng: -7.89, place: '卡舍尔' }, // 卡舍尔之石
    'EAST_WONDER_GOTHS': { lat: 44.425, lng: 12.20917, place: '拉文纳' }, // 狄奥多里克陵墓
    'INDI_WONDER_INDIANS': { lat: 10.78278, lng: 79.13167, place: '坦贾武尔' }, // 布里哈迪斯瓦拉神庙
    'SLAV_WONDER_SLAVS': { lat: 62.06667, lng: 35.225, place: '基日岛' }, // 基日岛波戈斯特木教堂
    'MEDI_WONDER_BYZANTINES': { lat: 41.00833, lng: 28.98, place: '君士坦丁堡' }, // 圣索菲亚大教堂
    'ASIA_WONDER_KOREANS': { lat: 35.83703, lng: 129.23268, place: '庆州' }, // 皇龙寺九层木塔
    'ORIE_WONDER_BERBERS': { lat: 34.02416, lng: -6.82283, place: '拉巴特' }, // 哈桑塔
    'CEAS_WONDER_TATARS': { lat: 39.67506, lng: 67.00534, place: '撒马尔罕' }, // 乌鲁格别克天文台
    'SLAV_WONDER_POLES': { lat: 50.0546, lng: 19.9354, place: '克拉科夫' }, // 瓦维尔主教座堂
    'EAST_WONDER_TEUTONS': { lat: 50.40222, lng: 7.25222, place: '拉赫修院' }, // 玛丽亚拉赫修道院
    'ASIA_WONDER_JAPANESE': { lat: 34.68917, lng: 135.83972, place: '奈良' }, // 东大寺大佛殿
    'ASIA_WONDER_KHITANS': { lat: 39.56527, lng: 113.18199, place: '应县' }, // 佛宫寺释迦塔
    'MEDI_WONDER_PORTUGUESE': { lat: 38.69167, lng: -9.21611, place: '里斯本' }, // 贝伦塔
    'ASIA_WONDER_WEI': { lat: 34.50167, lng: 113.01583, place: '登封' }, // 嵩岳寺塔
    'ASIA_WONDER_WU': { lat: 31.22541, lng: 121.44073, place: '上海' }, // 静安寺
    'SEAS_WONDER_BURMESE': { lat: 21.19528, lng: 94.89389, place: '蒲甘' }, // 瑞西贡佛塔
    'MEDI_WONDER_SICILIANS': { lat: 38.08186, lng: 13.29207, place: '蒙雷阿莱' }, // 蒙雷阿莱主教座堂
    'ASIA_WONDER_VIETNAMESE': { lat: 21.06103, lng: 106.02225, place: '北宁' }, // 笔塔寺
    'GREEK_WONDER_SPARTANS': { lat: 37.08275, lng: 22.43523, place: '斯巴达' }, // 阿尔忒弥斯神庙（斯巴达奥耳提亚圣所）
    'SLAV_WONDER_BULGARIANS': { lat: 43.1423, lng: 26.81295, place: '普雷斯拉夫' }, // 普雷斯拉夫圆顶金教堂
    'MEDI_WONDER_SPANISH': { lat: 37.38244, lng: -5.99647, place: '塞维利亚' }, // 塞维利亚黄金塔
    'SCEN_COLOSSEUM': { lat: 41.89018, lng: 12.4924, place: '罗马' }, // 罗马斗兽场
    'MEDI_WONDER_ITALIANS': { lat: 44.40748, lng: 8.93162, place: '热那亚' }, // 热那亚圣洛伦佐大教堂
    'SLAV_WONDER_LITHUANIANS': { lat: 54.6525, lng: 24.93306, place: '特拉凯' }, // 特拉凯城堡
    'GREEK_WONDER_ATHENIANS': { lat: 37.9715, lng: 23.7266, place: '雅典' }, // 帕特农神庙
    'SCEN_AACHEN_CATHEDRAL': { lat: 50.77475, lng: 6.08392, place: '亚琛' }, // 亚琛大教堂
    'SCEN_DOME_OF_THE_ROCK': { lat: 31.778, lng: 35.2354, place: '耶路撒冷' }, // 圆顶清真寺
    'ORIE_WONDER_TURKS': { lat: 41.67806, lng: 26.55944, place: '埃迪尔内' }, // 塞利米耶清真寺
    'MESO_WONDER_AZTECS': { lat: 19.4333, lng: -99.13278, place: '特诺奇提特兰' }, // 特诺奇蒂特兰大神庙
    'MESO_WONDER_INCAS': { lat: -13.16308, lng: -72.54568, place: '马丘比丘' }, // 马丘比丘拴日石
    'MESO_WONDER_MAYANS': { lat: 17.22194, lng: -89.62278, place: '蒂卡尔' }, // 蒂卡尔一号金字塔
    'ANDE_WONDER_MUISCA': { lat: 5.70919, lng: -72.92365, place: '索加莫索' }, // 苏加穆西太阳神殿（复原地所在遗址区）
    'ANDE_WONDER_TUPI': { lat: -25.6939, lng: -54.4365, place: '伊瓜苏瀑布' }, // 伊瓜苏瀑布长屋（瀑布群示意）
    'SCEN_SANKORE_MADRASAH': { lat: 16.77589, lng: -3.00564, place: '廷巴克图' }, // 桑科雷清真学堂
    'AFRI_WONDER_ETHIOPIANS': { lat: 12.03182, lng: 39.04556, place: '拉利贝拉' }, // 阿曼努尔岩石教堂
    'SEAS_WONDER_MALAY': { lat: -7.76737, lng: 110.47256, place: '卡拉桑' }, // 卡拉桑神庙
    'INDI_WONDER_GURJARAS': { lat: 20.88803, lng: 70.40139, place: '索姆纳特' }, // 索姆纳特神庙
    'INDI_WONDER_BENGALIS': { lat: 25.03111, lng: 88.97694, place: '索玛普利' }, // 索马普拉大寺
    'GREEK_WONDER_MACEDONIANS': { lat: 40.48752, lng: 22.31919, place: '韦尔吉纳' }, // 韦尔吉纳王陵
    'THRACIAN_WONDER_THRACIANS': { lat: 43.74496, lng: 26.7663, place: '斯韦什塔里' }, // 斯韦什塔里色雷斯古墓
    'ORIE_WONDER_PERSIANS': { lat: 33.09361, lng: 44.58083, place: '泰西封' }, // 泰西封巨拱
    'CEAS_WONDER_CUMANS': { lat: 47.705, lng: 42.27306, place: '萨尔克尔' }, // 萨尔克尔要塞
    'SCEN_WONDER_BRITONS': { lat: 51.06056, lng: -1.31306, place: '温彻斯特' }, // 温彻斯特大教堂
    'PURU_WONDER_PURU': { lat: 23.58381, lng: 72.13269, place: '莫德拉' }, // 莫德拉太阳神庙
    'SCEN_PAGODA_D': { lat: 17.0173, lng: 99.7048, place: '素可泰' }, // 素可泰玛哈泰寺
    'MINARET_OF_JAM': { lat: 34.39656, lng: 64.51606, place: '菲鲁兹库赫' }, // 杰姆宣礼塔
    'SCEN_PAGODA_C': { lat: 17.97617, lng: 102.63425, place: '万象' }, // 万象塔銮
    'SCEN_CUSHITE_PYRAMIDS': { lat: 16.9375, lng: 33.74861, place: '麦罗埃' }, // 麦罗埃黑金字塔
    'SCEN_ANDEAN_RUINS': { lat: -16.5544, lng: -68.6741, place: '蒂亚瓦纳科' }, // 蒂亚瓦纳科太阳门遗迹
    'SCEN_REKHADEUL_TEMPLE': { lat: 19.80472, lng: 85.81833, place: '普里' }, // 普里贾格纳特神庙
    'SCEN_INDIAN_RUINS': { lat: 15.33444, lng: 76.46222, place: '亨比' }, // 亨比巨石神庙群遗迹
    'GOL_GUMBAZ': { lat: 16.83003, lng: 75.7361, place: '比贾布尔' }, // 戈尔贡巴兹圆顶陵
    'WOODEN_FORT': { lat: 29.9073, lng: -81.3161, place: '圣奥古斯丁' }, // 圣奥古斯丁木制堡垒（1565 年聚落遗址范围，堡址未定）
    'SCEN_ARCHAIC_THOLOS': { lat: 38.48016, lng: 22.5079, place: '德尔斐' }, // 德尔斐神谕万神殿
    'EAST_WONDER_VIKINGS': { lat: 61.0472, lng: 7.8122, place: '博尔贡' }, // 博尔贡木板教堂
    'QUIMPER_CATHEDRAL': { lat: 47.9956, lng: -4.10217, place: '坎佩尔' }, // 坎佩尔圣科朗坦大教堂
    'AMPHITHEATRE': { lat: 35.29639, lng: 10.70694, place: '杰姆' }, // 杰姆古罗马圆形剧场
    'SCEN_ANCIENT_RUINS': { lat: 30.96278, lng: 46.10306, place: '乌尔城' }, // 乌尔大塔庙古遗迹
    'SANCHI_STUPA': { lat: 23.47922, lng: 77.73968, place: '桑奇' }, // 桑奇大佛塔
    'SCEN_BUDDHA_STATUE': { lat: 24.696, lng: 84.9913, place: '菩提伽耶' }, // 菩提伽耶大觉寺成道像
    'AFRI_WONDER_MALIANS': { lat: 13.90528, lng: -4.55556, place: '杰内城' }, // 杰内大清真寺
    'POENARI_CASTLE': { lat: 45.35386, lng: 24.63522, place: '阿雷富' }, // 德古拉波耶纳里城堡
    'BENG_CASTLE_AGE3': { lat: 23.07431, lng: 87.32627, place: '比什努普尔' }, // 比什努普尔古堡门
    'MALA_CASTLE_AGE3': { lat: -0.47131, lng: 100.62145, place: '帕加鲁荣' }, // 帕加鲁荣王宫（宫殿复建区）
};
