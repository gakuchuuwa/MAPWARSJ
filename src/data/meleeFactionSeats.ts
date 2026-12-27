/**
 * 乱斗登场据点候选：每家势力史上的首都、起家地。每局按权重抽一座，见 events/meleeSeating.ts。
 * 数字＝与据点的关系：3 起家地或国都，2 据守过，1 邻近。
 * 依据与出处见 docs/02-design/乱斗模式方案-2026-12-27.md。表里没有的势力，用它武将的老家。
 */
export const MELEE_FACTION_SEATS: Readonly<Record<string, ReadonlyArray<readonly [cityId: string, bond: 1 | 2 | 3]>>> = {
    sumuroyi: [['city_palapag', 3]], // 米沙鄢人：帕拉帕格
    xiwasi: [['city_sivas', 3]], // 埃雷特纳：锡瓦斯
    mengguqieke: [['city_erzincan', 3]], // 门古切克：埃尔津詹
    hulumusi: [['city_hormuz', 3]], // 忽鲁谟斯：霍尔木兹
    bonape: [['city_nanmadol', 3]], // 波纳佩：南马都尔
    bolinixiya: [['city_tahiti', 3]], // 塔希提：大溪地
    xiaweiyi: [['city_lahaina', 3]], // 夏威夷王国：拉海纳
    latin_empire: [['city_junshitandingbao', 3], ['city_arcadiopolis', 2], ['city_perinthus', 1]], // 拉丁帝国：君士坦丁堡、阿卡迪奥波利斯、佩林索斯
    anjou: [['city_naples', 3]], // 安茹：那不勒斯
    pisa: [['city_pisa', 3]], // 比萨共和国：比萨
    chalkidike: [['city_aolinsuosi', 3]], // 卡尔基季基同盟：奥林索斯
    naxos: [['city_chimarros', 3]], // 纳克索斯：希马鲁塔
    phokis: [['city_deerfei', 3]], // 福基斯：德尔斐
    etruria: [['city_bologna', 2], ['city_perusia', 3]], // 伊特鲁里亚：博诺尼亚、佩鲁西亚
    wuguobu: [['city_wuguo', 3]], // 五国部：五国城
    jienei: [['city_jienei', 3]], // 杰内：杰内城
    balti: [['city_puticheng', 3]], // 巴尔蒂：菩提营
    zhenghe_yijun: [['city_zhenghe', 3]], // 头陀军：政和
    cueva: [['city_comagre', 3]], // 库埃瓦：科马格雷
    desheng: [['city_yunyang', 3], ['city_fangling', 3]], // 荆襄义军：郧阳、房陵
    zhangchu: [['city_xucheng', 3], ['city_huaiyang', 2]], // 张楚：符离、宛丘
    kilwa: [['city_kilwa', 3]], // 基尔瓦苏丹国：基尔瓦
    mombasa: [['city_mombasa', 3]], // 蒙巴萨苏丹国：蒙巴萨
    mogadishu: [['city_mogadishu', 3]], // 摩加迪沙：摩加迪沙
    aquidan: [['city_bordeaux', 3]], // 阿奎丹：波尔多
    malindi: [['city_malindi', 3]], // 马林迪苏丹国：马林迪
    zuraid: [['city_aden', 3]], // 祖拉伊德：亚丁
    pattani: [['city_pattani', 3]], // 北大年：北大年
    ayinu_ezo: [['city_moyoro', 3]], // 阿伊努：莫约罗
    yiluokui: [['city_onondaga', 3]], // 易洛魁联盟：奥农多加
    qimu: [['city_chanchan', 3]], // 奇穆：昌昌
    tuotuonake: [['city_veracruz', 3]], // 托托纳克：韦拉克鲁斯
    talasike: [['city_tzintzuntzan', 3]], // 塔拉斯科：钦聪灿
    tailuona: [['city_teyuna', 3]], // 泰罗纳：特尤纳
    teweierqie: [['city_sanjulian', 3]], // 特维尔切：圣胡利安港
    manzheboyi: [['city_teluowulan', 3]], // 满者伯夷：特罗武兰
    zhelouqi: [['city_ajiemier', 3]], // 乔汉：阿杰梅尔
    suosuo: [['city_kangaba', 2], ['city_kumubi', 2]], // 索索：康加巴、库姆比萨利赫
    ghana_diguo: [['city_kumubi', 3]], // 加纳帝国：库姆比萨利赫
    antiaokegongguo: [['city_niniwei', 3], ['city_alepo', 3], ['city_latajiya', 1]], // 赞吉：尼尼微、阿勒颇、拉塔基亚
    saimien: [['city_saimien', 3]], // 塞米恩：塞米恩
    kaliya: [['city_halikanasu', 3]], // 卡里亚：哈利卡纳苏斯
    aqimeinide: [['city_bosibolisi', 3], ['city_susa', 3], ['city_hamadan', 3], ['city_babilun', 3]], // 阿契美尼德：波斯波利斯、苏萨、哈马丹、巴比伦
    adiyabeina: [['city_aerbeila', 3]], // 阿迪亚贝纳：阿尔贝拉
    kuman_oleshky: [['city_oleshky', 3], ['city_saksin', 2]], // 库曼：奥列什基、萨克辛
    kelimiya_han: [['city_heersongniesi', 3], ['city_oleshky', 1]], // 克里米亚汗国：赫尔松涅斯、奥列什基
    tamoyue: [['city_kabufoliwu', 2], ['city_guanabara', 2]], // 塔莫约：卡布弗里乌、瓜纳巴拉
    bogendi_wangguo: [['city_geneva', 3]], // 勃艮第王国：日内瓦
    bogendigongguo: [['city_dijon', 3], ['city_bruges', 2], ['city_bulusaier', 2], ['city_lier', 2]], // 勃艮第公国：第戎、布鲁日、布鲁塞尔、里尔
    amaniyake: [['city_oushi', 3]], // 阿马尼亚克：欧什
    weiershigongguo: [['city_buyiersi', 3]], // 威尔士公国：布伊尔斯
    taimier: [['city_mumbai', 2], ['city_jinqi', 2]], // 马拉塔：孟买、金奇
    boootiya: [['city_thebes', 3]], // 底比斯：底比斯
    kelite: [['city_venice', 3], ['city_knossos', 2]], // 威尼斯共和国：威尼斯、干地亚要塞
    leangongguo: [['city_salamanca', 2]], // 莱昂：萨拉曼卡
    xixiliwangguo: [['city_meierfei', 3], ['city_messina', 2], ['city_palermo', 3]], // 西西里：梅尔菲、梅西纳、巴勒莫
    yipilusi: [['city_anbulajiya', 3]], // 伊庇鲁斯：安布拉基亚
    barakzai_afghan: [['city_gaofu', 3]], // 巴拉克宰：喀布尔
    zand_dynasty: [['city_kangavar', 2], ['city_yisifahan', 3], ['city_bosibolisi', 2]], // 赞德：坎加瓦尔、伊斯法罕、波斯波利斯
    aq_qoyunlu: [['city_amida', 3], ['city_dabulishi', 3]], // 白羊土库曼：阿米达、大不里士
    kelite_amier: [['city_knossos', 3]], // 克里特：干地亚要塞
    tahirid: [['city_nishabuer', 3]], // 塔希尔：尼沙布尔
    huanchu: [['city_jiuzi', 3], ['city_ying', 3]], // 桓楚：姑孰、江陵
    gallic_empire: [['city_teerier', 3]], // 高卢帝国：特里尔
    zhongshan: [['city_zhongshan', 3], ['city_zhending', 2]], // 中山国：中山、真定
    corcyra: [['city_kefu', 3]], // 科西拉：科孚
    argos: [['city_mantinea', 2], ['city_corinth', 2], ['city_lemnos', 1]], // 阿尔戈斯：曼丁尼亚、科林斯、莱姆诺斯
    arcadia: [['city_aolinpiya', 2], ['city_mantinea', 3], ['city_zakynthos', 1]], // 阿卡迪亚同盟：奥林匹亚、曼丁尼亚、扎金索斯
    plataea: [['city_torone', 2], ['city_thebes', 2]], // 普拉提亚：托罗尼、底比斯
    paeonia: [['city_skopje', 2], ['city_uscana', 1], ['city_anfeibolisi', 1]], // 佩奥尼亚：斯科普里、乌斯卡纳、安菲波利斯
    messenia: [['city_pylos', 3]], // 美塞尼亚：皮洛斯
    rhodes: [['city_rhodes', 3]], // 罗得：罗得城
    linhu: [['city_meiji', 3], ['city_dongshengzhou', 2], ['city_piantouguan', 2]], // 林胡：美稷、增山、偏头关
    chalcis: [['city_kalisituosi', 2], ['city_skiathos', 1], ['city_thebes', 1]], // 卡尔基斯：卡里斯托斯、斯基亚索斯、底比斯
    methone: [['city_dion', 3]], // 梅托涅：迪翁
    epidaurus: [['city_corinth', 2], ['city_kythnos', 1]], // 埃皮道鲁斯：科林斯、基斯诺斯
    lycia: [['city_xanthos', 3]], // 吕基亚：克桑托斯
    dolopes: [['city_skyros', 3]], // 多洛佩斯：斯库罗斯
    thasos: [['city_thasos', 3]], // 萨索斯：萨索斯
    melos: [['city_melos', 3]], // 米洛斯：米洛斯
    arelat: [['city_lausanne', 3], ['city_geneva', 2]], // 上勃艮第王国：洛桑、日内瓦
    scaliger: [['city_verona', 3]], // 斯卡利杰里：维罗纳
    baojialiya2: [['city_teernuowo', 3]], // 保加利亚第二帝国：特尔诺沃
    luoma_gongheguo: [['city_luoma', 3]], // 罗马共和国：罗马
    guge: [['city_zhaburang2', 3]], // 古格：札布让
    thonburi: [['city_tunwuli', 3]], // 吞武里王国：吞武里
    buyid: [['city_leiyi', 3], ['city_yisifahan', 2], ['city_feiluzhabade', 2]], // 白益埃米尔国：雷伊、伊斯法罕、菲鲁扎巴德
    beiliao: [['city_beijing', 3], ['city_juyongguan', 2], ['city_gubeikou', 1], ['city_xuanhua', 2], ['city_zijingguan', 1]], // 北辽：北京、居庸关、古北口、宣化、紫荆关
    xiliao: [['city_suiye', 3]], // 西辽：碎叶
    dongliao: [['city_xianping', 3]], // 东辽：咸平
    ganzhou_huihu: [['city_zhangye', 3]], // 甘州回鹘：张掖
    gaochang_huihu: [['city_gaochangcheng', 3]], // 高昌回鹘：高昌
    houli: [['city_xidu', 3], ['city_shenglong', 3]], // 后黎：蓝山、昇龙
    jiangqi: [['city_linzi', 3]], // 姜齐：临淄
    zhunge: [['city_dzungar_basin', 3], ['city_yili', 3], ['city_kobdo', 3]], // 准噶尔：和博克、固尔札、科布多
    hou_womaya: [['city_cordoba', 3]], // 后倭马亚：科尔多瓦
    hasmonean: [['city_yelusaleng', 3]], // 哈斯蒙尼王国：耶路撒冷
    gu_aiji: [['city_wasaite', 3]], // 埃及新王国：瓦塞特
    aiji_guwangguo: [['city_mengfeisi', 3], ['city_aswan', 2]], // 埃及古王国：孟菲斯、阿斯旺
    kotte: [['city_jiale', 3]], // 科特王国：加勒
    jiangnan_yijun: [['city_wuzhou', 3]], // 江南义军：金华
    mytilene: [['city_mytilene', 3]], // 米蒂利尼：米蒂利尼
    mantinea: [['city_mantinea', 3]], // 曼丁尼亚：曼丁尼亚
    kesaiya: [['city_kermanshah', 2], ['city_kangavar', 2]], // 科塞亚：克尔曼沙赫、坎加瓦尔
    malli: [['city_malisi', 3]], // 马利：马里斯
    aizu_ashina: [['city_tsuruga', 3]], // 芦名家：鹤之城
    jingzhou: [['city_xiangyang', 3], ['city_ying', 2]], // 荆州军：襄阳、江陵
    corinth: [['city_corinth', 3]], // 科林斯：科林斯
    lagoniya: [['city_sparta', 3]], // 斯巴达：斯巴达
    maqidun: [['city_dion', 2], ['city_salonica', 3], ['city_anfeibolisi', 2]], // 马其顿：迪翁、佩拉、安菲波利斯
    sesali: [['city_pelina', 3]], // 色萨利：佩利纳
    lagusa: [['city_salona', 3], ['city_ragusa', 2]], // 达尔马提亚：萨洛纳、拉古萨
    meikelunbao: [['city_rostock', 3]], // 文德：罗斯托克
    didi: [['city_bruges', 3]], // 佛兰德：布鲁日
    yidelisi: [['city_feisi', 3]], // 摩洛哥：非斯
    malin: [['city_feisi', 3], ['city_danjier', 2]], // 马林苏丹国：非斯、丹吉尔
    baojialiya: [['city_puleisilafu', 3], ['city_sofia', 2], ['city_skopje', 2]], // 多瑙保加利亚：普雷斯拉夫、索非亚、斯科普里
    baizanting: [['city_junshitandingbao', 3], ['city_nixiya', 3]], // 拜占庭：君士坦丁堡、尼凯亚
    bosiniya: [['city_sarajevo', 3]], // 波斯尼亚：萨拉热窝
    mulabite: [['city_malajiashen', 3], ['city_taghaza', 2]], // 穆拉比特：马拉喀什、塔加扎
    womaya: [['city_damasikusi', 3], ['city_aidesa', 3], ['city_wasit', 2]], // 倭马亚：大马士革、埃德萨、瓦西特
    zhayan: [['city_teleimusen', 3]], // 扎亚尼德：特莱姆森
    awraba: [['city_khenchela', 3]], // 奥雷巴：肯切拉
    hamade: [['city_bujiaya', 3]], // 哈马德苏丹国：布佳亚
    libiya: [['city_deliboli', 3]], // 利比亚：的黎波里
    buni: [['city_jiataji', 3], ['city_jiadisi', 2]], // 迦太基：迦太基、加的斯
    wangdaer: [['city_xibo', 3], ['city_jiataji', 3]], // 汪达尔：希波、迦太基
    aguelabu: [['city_kailuwan', 3], ['city_lilybaeum', 2]], // 阿格拉布：凯鲁万、利利拜乌姆
    jileinaijia: [['city_banjiaxi', 3]], // 昔兰尼：班加西
    maixiya: [['city_oxford', 3]], // 麦西亚：牛津
    nidelan: [['city_hague', 3], ['city_amsterdam', 3]], // 荷兰：海牙、阿姆斯特丹
    pomeilaniya: [['city_shiqieqing', 3]], // 波美拉尼亚：什切青
    talanduo: [['city_talanduo', 3]], // 塔兰托：塔兰托
    safuyi: [['city_shangbeili', 3]], // 萨伏伊：尚贝里
    jiatailuoniya: [['city_barcelona', 3]], // 加泰罗尼亚：巴塞罗那
    muwaxide: [['city_labate', 3]], // 穆瓦希德：拉巴特
    nasier: [['city_granada', 3]], // 格拉纳达：格拉纳达
    seleisi: [['city_seuthopolis', 3], ['city_plovdiv', 2], ['city_kabyle', 2]], // 色雷斯：塞乌托波利、普罗夫迪夫、卡比莱
    pufaerci: [['city_heidelberg', 3]], // 普法尔茨：海德堡
    wei_guo: [['city_zhaoge', 3], ['city_puyang', 3]], // 卫国：朝歌、濮阳
    gija_joseon: [['city_pyongyang', 3]], // 箕氏朝鲜：平壤
    hansa: [['city_lubeck', 3], ['city_hamburg', 2]], // 汉萨：吕贝克、汉堡
    vitalien: [['city_weishibi', 3]], // 粮食兄弟会：维斯比
    gaekwad: [['city_surat', 2], ['city_patan', 3]], // 盖克瓦德：苏拉特、帕坦
    batawei: [['city_vetera', 2], ['city_hague', 1]], // 巴塔维：维特拉、海牙
    weijing_york: [['city_york', 3]], // 约维克：约克
    gaolu: [['city_bali', 3], ['city_lansi', 3], ['city_chambord', 2]], // 法兰西：巴黎、兰斯、香波堡
    puluowangsi: [['city_avignon', 3]], // 普罗旺斯：阿维尼翁
    lunbadi: [['city_milan', 2], ['city_trento', 2], ['city_tortona', 1], ['city_brescia', 2]], // 伦巴第：米兰、特里登图姆、托尔托纳、布里克西亚
    donggete: [['city_ravenna', 3]], // 东哥特：拉文纳
    heruli: [['city_lorch', 1], ['city_ravenna', 3]], // 赫鲁利：洛尔希、拉文纳
    xigete: [['city_toulouse', 3], ['city_toledo', 3]], // 西哥特：图卢兹、托莱多
    alagong: [['city_ilerda', 2], ['city_zaragoza', 3], ['city_pamplona', 1]], // 阿拉贡：伊莱尔达、萨拉戈萨、潘普洛纳
    kasidiliya: [['city_burgos', 3], ['city_toledo', 3], ['city_seville', 2], ['city_la_mota', 2]], // 卡斯蒂利亚：布尔戈斯、托莱多、塞维利亚、拉莫塔堡
    aboerleiya: [['city_oristano', 3]], // 阿尔博雷亚：奥里斯塔诺
    xila: [['city_yadian', 3]], // 雅典：雅典
    fulandesi: [['city_calais', 3]], // 阿图瓦：加莱
    bulabante: [['city_bulusaier', 3]], // 布拉班特：布鲁塞尔
    kaernute: [['city_shatteer', 3]], // 卡尔努特：沙特尔
    yinggelan: [['city_winchester', 3], ['city_lundun', 3]], // 英格兰：温彻斯特、伦敦
    piketai: [['city_yinfeineisi', 3], ['city_aidingbao', 1]], // 皮克特：因弗内斯、爱丁堡
    mangsite: [['city_kasheer', 3]], // 芒斯特：卡舍尔
    tuomengde: [['city_limerick', 3]], // 托蒙德：利默里克
    bulietani: [['city_rennes', 3]], // 布列塔尼：雷恩
    saierweiya: [['city_krusevac', 3], ['city_skopje', 3], ['city_prilep', 1]], // 塞尔维亚：克鲁舍瓦茨、斯科普里、普里莱普
    jiaohuangguo: [['city_luoma', 3], ['city_avignon', 3], ['city_ancona', 2]], // 教皇国：罗马、阿维尼翁、安科纳
    luoma_diguo: [['city_luoma', 3], ['city_lyon', 2], ['city_milan', 3], ['city_teerier', 3], ['city_sirmium', 3], ['city_junshitandingbao', 3], ['city_ravenna', 3]], // 罗马帝国：罗马、里昂、米兰、特里尔、西尔米乌姆、君士坦丁堡、拉文纳
    soissons: [['city_soissons', 3]], // 苏瓦松领：苏瓦松
    falanji: [['city_lier', 3], ['city_soissons', 3], ['city_bali', 3], ['city_yachen', 3], ['city_kelong', 2]], // 法兰克：里尔、苏瓦松、巴黎、亚琛、科隆
    xiongren: [['city_saigede', 3]], // 匈人：塞格德
    putaoya: [['city_boertu', 3], ['city_coimbra', 3], ['city_lisiben', 3]], // 葡萄牙：波尔图、科英布拉、里斯本
    habusibao: [['city_basaier', 3], ['city_weiyeena', 3], ['city_bulage', 3]], // 哈布斯堡：巴塞尔、维也纳、布拉格
    boximiya: [['city_bulage', 3]], // 波西米亚：布拉格
    damolaweiya: [['city_aoermuci', 2], ['city_buernuo', 2]], // 摩拉维亚：奥尔穆茨、布尔诺
    mazhaer: [['city_eger', 3], ['city_szekesfehervar', 3], ['city_budapeisi', 3]], // 匈牙利：维雷茨基、白堡、布达佩斯
    koln: [['city_kelong', 3]], // 科隆大主教区：科隆
    wende: [['city_magedebao', 3], ['city_bulunruike', 2]], // 萨克森：马格德堡、不伦瑞克
    shiwaben: [['city_ulm', 2], ['city_aogesibao', 2]], // 施瓦本：乌尔姆、奥格斯堡
    asikanani: [['city_bolandengbao', 3]], // 勃兰登堡：勃兰登堡
    xinbuli: [['city_ribe', 2], ['city_jelling', 2]], // 辛布里：里伯、耶灵
    awaer: [['city_gyor', 2], ['city_saigede', 2]], // 阿瓦尔：杰尔、塞格德
    luxitaniya: [['city_evora', 2], ['city_lisiben', 1]], // 卢西塔尼亚：埃武拉、里斯本
    tuoerkete: [['city_tenochtitlan', 2], ['city_tlaxcala', 1]], // 托尔特克：特诺奇提特兰、特拉斯卡拉
    yadian_gongguo: [['city_yadian', 3], ['city_thebes', 2], ['city_tiluo', 1]], // 雅典公国：雅典、底比斯、提洛
    mayapan: [['city_champoton', 1], ['city_uxmal', 2], ['city_chichenitza', 1]], // 玛雅潘：钱波通、乌斯马尔、奇琴伊察
    songhai: [['city_timbuktu', 2]], // 桑海：廷巴克图
    shahi: [['city_atuoke', 3], ['city_baishawa', 2], ['city_gaofu', 2]], // 沙希：阿托克、白沙瓦、喀布尔
    xisa: [['city_suomunate', 2]], // 西萨特拉普：索姆纳特
    ante: [['city_bila_tserkva', 2], ['city_peilieyasilafu', 2]], // 安特：白采尔科维、佩列斯拉夫
    suweihui: [['city_boertu', 3]], // 苏维汇：波尔图
    yibiluliya: [['city_dibilisi', 3]], // 伊比利亚：第比利斯
    yicha: [['city_chichenitza', 3]], // 伊察：奇琴伊察
    mengjiala: [['city_gaodacheng', 3], ['city_jidagang', 2]], // 孟加拉：高达城、吉大港
    yili: [['city_peiliang', 2], ['city_antiwali', 3], ['city_ragusa', 2]], // 伊利里亚：佩利昂、安提瓦里、拉古萨
    daqiya: [['city_huneiduolala', 3]], // 达契亚：胡内多阿拉
    qiajia: [['city_zilakata', 3], ['city_kamanniya', 1]], // 卡扎尔：兹拉卡塔、卡曼尼亚
    arevaci: [['city_numantia', 3]], // 阿雷瓦西：努曼提亚
    belli: [['city_contrebia', 3], ['city_certima', 2]], // 贝利部族：孔特雷比亚、克尔蒂马
    epirus_despotate: [['city_anbulajiya', 3], ['city_kefalonia', 2], ['city_kefu', 1]], // 伊庇鲁斯专制国：安布拉基亚、凯法利尼亚、科孚
    teotihuacan: [['city_tlaxcala', 2], ['city_tenochtitlan', 2], ['city_tikal', 2]], // 特奥蒂瓦坎：特拉斯卡拉、特诺奇提特兰、蒂卡尔
    lugii: [['city_lugidunum', 2], ['city_kelakefu', 1]], // 卢吉联盟：卢吉杜努姆、克拉科夫
    salakanagara: [['city_wandan', 3], ['city_batavia', 2]], // 萨拉卡那加拉：万丹、巴达维亚
    helvetii: [['city_geneva', 2], ['city_autun', 2], ['city_lausanne', 2]], // 赫尔维蒂：日内瓦、奥古斯托杜努姆、洛桑
    hussites: [['city_bulage', 3], ['city_tabor', 3]], // 胡斯派：布拉格、塔博尔
    cherusci: [['city_detmold', 3], ['city_bulunruike', 2]], // 切鲁西：代特莫尔德、不伦瑞克
    rashtrakuta: [['city_surat', 2], ['city_bidar', 2], ['city_hengbi', 1], ['city_guoa', 1]], // 拉什特拉库塔：苏拉特、比达尔、亨比、果阿
    andean_rebellion: [['city_diyawanake', 3]], // 安第斯起义军：蒂亚瓦纳科
    abkhazia_kingdom: [['city_kutayixi', 3], ['city_gymnias', 1]], // 阿布哈兹王国：库塔伊西、金姆尼亚斯
    haikou: [['city_zhoushan', 3], ['city_shanghai', 3], ['city_goto', 3]], // 海贼倭寇：舟山、上海、五岛
    mac_dynasty: [['city_guangyuan', 3], ['city_shenglong', 3]], // 莫氏：广源、昇龙
    ming_d: [['city_bengbu', 3], ['city_nanjing', 3], ['city_beijing', 3]], // 朱明：钟离、金陵、北京
    restored_hanthawaddy: [['city_bago', 3], ['city_yangon', 2]], // 复兴汉达瓦底：勃固、大光
    bashkir: [['city_wufa', 3]], // 巴什基尔：乌法
    drevlians: [['city_zhytomyr', 3]], // 德列夫利安人：日托米尔
    marcomanni: [['city_cheb', 1], ['city_canburg', 1], ['city_bulage', 2]], // 马科曼尼：埃格尔、卡努尔格、布拉格
    caledonia: [['city_scone', 2], ['city_yinfeineisi', 2]], // 喀里多尼亚：斯昆、因弗内斯
    goths_migration: [['city_gdansk', 3], ['city_weishibi', 2], ['city_asu', 1], ['city_aidiernei', 2]], // 哥特人：格但斯克、维斯比、塔纳伊斯、埃迪尔内
    syracuse: [['city_syracuse', 3]], // 叙拉古：锡拉库萨
    hamdanid: [['city_alepo', 3]], // 哈姆丹：阿勒颇
    wiman_joseon: [['city_xicheng', 3], ['city_pyongyang', 2]], // 卫满朝鲜：息谷、平壤
    gusiluo: [['city_ledou', 3], ['city_qingtang', 3]], // 唃厮啰：乐都、青唐城
    old_saxons: [['city_eresburg', 3], ['city_detmold', 2], ['city_bremen', 2]], // 古撒克逊：埃雷斯堡、代特莫尔德、不莱梅
    alamanni: [['city_meiyinci', 3]], // 阿勒曼尼：美因茨
    taifa_toledo: [['city_toledo', 3]], // 托莱多泰法：托莱多
    florence: [['city_florence', 3]], // 佛罗伦萨：佛罗伦萨
    tuitonga: [['city_mua', 3]], // 汤加帝国：穆阿
    rapanui: [['city_rapanui', 3]], // 拉帕努伊：复活节岛
    later_baekje: [['city_jeonju', 3]], // 后百济：完山
    arverni: [['city_autun', 2], ['city_dijon', 2], ['city_limoges', 1]], // 阿维尔尼：奥古斯托杜努姆、第戎、利摩日
    aksum: [['city_aksum', 3]], // 阿克苏姆王国：阿克苏姆
    milan_duchy: [['city_milan', 3]], // 米兰公国：米兰
    yidali_hre: [['city_vercelli', 3]], // 比安德拉泰：韦尔切利
    lombard_league: [['city_tortona', 2], ['city_milan', 3], ['city_brescia', 2]], // 伦巴第联盟：托尔托纳、米兰、布里克西亚
    cilicia_armenia: [['city_waka', 3], ['city_adana', 2]], // 奇里乞亚亚美尼亚：瓦卡、阿达纳
    armenia_arsacid: [['city_ailiwen', 3], ['city_rhandeia', 2], ['city_taron', 2]], // 阿萨息斯亚美尼亚：埃里温、兰德亚、塔龙
    armenia_artaxiad: [['city_tigranocerta', 3], ['city_ailiwen', 2]], // 亚美尼亚王国：提格拉诺塞塔、埃里温
    syunik_bek: [['city_nakhchivan', 2], ['city_ailiwen', 1]], // 休尼克：纳希切万、埃里温
    northumbria: [['city_york', 2], ['city_carlisle', 2], ['city_aidingbao', 2]], // 诺森布里亚：约克、卡莱尔、爱丁堡
    subroman_britain: [['city_geluosite', 2], ['city_kanafeng', 2], ['city_plymouth', 2]], // 布立吞：格洛斯特、卡那封、普利茅斯
    wessex: [['city_winchester', 3]], // 威塞克斯：温彻斯特
    aixini: [['city_norwich', 3]], // 爱西尼：诺里奇
    xinmeiliyan: [['city_geerdiweng', 2], ['city_oleshky', 2]], // 辛梅里亚：戈尔迪乌姆、奥列什基
    taluma: [['city_batavia', 3]], // 塔鲁玛迦拉：巴达维亚
    bafaliya: [['city_leigensibao', 3], ['city_passau', 1]], // 巴伐利亚：雷根斯堡、帕绍
    ruishi: [['city_basaier', 3]], // 瑞士：巴塞尔
    luosi: [['city_ladoga', 3], ['city_nuofugeerdede', 3], ['city_jifu', 3]], // 罗斯：拉多加、诺夫哥罗德、基辅
    eluosi_diguo: [['city_mosike', 3], ['city_shengpidebao', 3]], // 俄罗斯：莫斯科、圣彼得堡
    daniebo: [['city_simolengsike', 3]], // 斯摩棱斯克：斯摩棱斯克
    litaowan: [['city_weierniwusi', 3], ['city_kawunas', 2], ['city_geluodenuo', 2]], // 立陶宛：维尔纽斯、卡乌纳斯、格罗德诺
    qiernigeweifu_gongguo: [['city_qiernigeweifu', 3]], // 切尔尼戈夫：切尔尼戈夫
    jialixiya: [['city_jialiqi', 3]], // 加利西亚：加利奇
    pusikefu_gongheguo: [['city_pusikefu', 3]], // 普斯科夫：普斯科夫
    ouka: [['city_liangzan', 3]], // 梁赞：梁赞
    xideweina: [['city_boluocike', 3]], // 波洛茨克：波洛茨克
    jinzhang: [['city_salai', 3], ['city_bolghar', 2]], // 金帐汗国：萨莱、保加尔
    baojiaer: [['city_bolghar', 3]], // 伏尔加保加利亚：保加尔
    bosi_puluosi: [['city_pantika', 3]], // 博斯普鲁斯：潘提卡彭
    kelimiya: [['city_genoa', 3]], // 热那亚共和国：热那亚
    bolan: [['city_poznan', 3], ['city_kelakefu', 3], ['city_huasha', 3]], // 波兰：波兹南、克拉科夫、华沙
    baojian_qishi: [['city_liga', 3]], // 宝剑骑士团：里加
    teweier_gongguo: [['city_teweier', 3]], // 特维尔：特维尔
    suzidaer: [['city_fulajimier', 3], ['city_xianuofugeerdede', 2]], // 苏兹达尔：弗拉基米尔、下诺城
    gesake: [['city_zhapoluore', 3], ['city_cherkasy', 3], ['city_weishen', 2]], // 哥萨克：塞契、切尔卡瑟、维申斯卡亚
    moerdaweiya: [['city_suceava', 3], ['city_yaxi', 3]], // 摩尔达维亚：苏恰瓦、雅西
    walajiyia: [['city_agesi', 3], ['city_teergewishite', 3]], // 瓦拉几亚：库尔泰亚、特尔戈维
    tiaodun_qishi: [['city_kenisibao', 3]], // 条顿骑士团：柯尼斯堡
    seljuq: [['city_zhande', 3], ['city_nishabuer', 3], ['city_leiyi', 3], ['city_yisifahan', 3], ['city_merv', 3]], // 塞尔柱帝国：毡的、尼沙布尔、雷伊、伊斯法罕、木鹿
    xierhe: [['city_yangjigan', 3]], // 乌古斯叶护国：养吉干
    peilieya_gongguo: [['city_peilieyasilafu', 3]], // 佩列亚斯拉夫：佩列斯拉夫
    qin: [['city_tianshui', 3], ['city_longzhou', 3], ['city_qishan', 3], ['city_weinan', 2], ['city_changan', 3]], // 秦国：天水、汧源、岐山、渭南、长安
    han_d: [['city_huling', 3], ['city_hanzhong', 3], ['city_changan', 3], ['city_zaoyang', 3], ['city_luoyang', 3]], // 刘汉：胡陵、南郑、长安、枣阳、洛阳
    gaoqi_d: [['city_jingzhou2', 3], ['city_taiyuan', 3], ['city_anyang', 3]], // 高齐：蓨城、晋阳、安阳
    song: [['city_bianliang', 3], ['city_shangqiu', 3], ['city_hangzhou', 3], ['city_luoyang', 2]], // 赵宋：开封、商丘、杭州、洛阳
    yong_zhanghan: [['city_fengtian', 2], ['city_changan', 2], ['city_dasanguan', 2], ['city_wuguan', 1], ['city_tanggu', 1]], // 雍国：奉天、长安、大散关、武关、傥谷
    tang: [['city_taiyuan', 3], ['city_changan', 3], ['city_luoyang', 3], ['city_lingzhou', 2]], // 李唐：晋阳、长安、洛阳、回乐
    yangwu: [['city_hefei', 3], ['city_yangzhou', 2]], // 杨吴：合肥、广陵
    gengshi: [['city_dangyang', 3], ['city_jingling', 2], ['city_nanyang', 3], ['city_changan', 2]], // 绿林军：当阳、竟陵、宛城、长安
    dixiang: [['city_xinye', 3], ['city_changan', 3]], // 新莽：新野、长安
    da_qin: [['city_changan', 3], ['city_fengtian', 3]], // 大秦：长安、奉天
    sui: [['city_suizhou', 3], ['city_changan', 3], ['city_luoyang', 3], ['city_yangzhou', 2]], // 杨隋：随州、长安、洛阳、广陵
    hou_han: [['city_taiyuan', 3], ['city_bianliang', 3], ['city_lingshiguan', 2], ['city_loufan', 2], ['city_liaozhou', 2]], // 沙陀汉：晋阳、开封、灵石关、楼烦、辽州
    hou_tang: [['city_zhangguojuncheng', 3], ['city_taiyuan', 3], ['city_daming', 3], ['city_luoyang', 3]], // 沙陀唐：彰国军城、晋阳、大名、洛阳
    hou_zhao: [['city_xingtai', 3], ['city_anyang', 3]], // 石赵：邢台、安阳
    qiufu: [['city_shanxian', 3]], // 剡县义军：剡城
    manzhou_d: [['city_hetuala', 3], ['city_liaoyang', 3], ['city_shenyang', 3], ['city_beijing', 3]], // 满清：赫图阿拉、襄平、沈阳、北京
    chendiaoyan: [['city_zhangzhou', 3]], // 漳州义军：厦门
    yezongliu: [['city_chuzhou_zj', 3]], // 处州义军：丽水
    chuguo: [['city_guizhou_hb', 3], ['city_ying', 3], ['city_huaiyang', 3], ['city_shouxian', 3]], // 楚国：归州、江陵、宛丘、寿春
    sunwu_d: [['city_gusu', 3], ['city_kuaiji', 3], ['city_wuchang', 3], ['city_nanjing', 3]], // 孙吴：姑苏、会稽、武昌、金陵
    shunde: [['city_hongzhou', 3]], // 宁王军：豫章
    longwu: [['city_nanjing', 3], ['city_fuzhou', 3], ['city_zhaoqing', 3], ['city_kuaiji', 3]], // 南明：金陵、冶城、肇庆、会稽
    fushi: [['city_longcheng', 3], ['city_zhaoge', 3], ['city_changan', 3]], // 苻秦：陇城、朝歌、长安
    da_yan: [['city_fanyang', 3], ['city_beijing', 3], ['city_luoyang', 3], ['city_anyang', 2]], // 大燕：范阳、北京、洛阳、安阳
    hou_qin: [['city_binzhou2', 3], ['city_weirong', 1], ['city_tianshui', 2], ['city_anding', 3], ['city_changan', 2]], // 姚秦：新平、威戎、天水、安定、长安
    caowei: [['city_qiaojun', 3], ['city_xuchang', 3], ['city_anyang', 3], ['city_luoyang', 3]], // 曹魏：谯县、许昌、安阳、洛阳
    wuzhou_d: [['city_daling', 3], ['city_luoyang', 3]], // 武周：大陵、洛阳
    zhou: [['city_binzhou2', 3], ['city_qishan', 3], ['city_changan', 3], ['city_luoyang', 3]], // 姬周：新平、岐山、长安、洛阳
    tuoba: [['city_shengle', 3], ['city_datong', 3], ['city_luoyang', 3]], // 拓跋魏：盛乐、大同、洛阳
    hou_zhou: [['city_puyang', 3], ['city_daming', 3], ['city_bianliang', 2]], // 郭周：濮阳、大名、开封
    jianwen: [['city_nanjing', 3], ['city_licheng', 3]], // 建文：金陵、历下
    yang_bozhou: [['city_hailongtun', 3]], // 播州杨氏：海龙屯
    wumeng: [['city_weixian2', 3], ['city_luoxiong', 2], ['city_shengjingguan', 1], ['city_shimenguan', 1]], // 越州蛮：曲靖、罗雄、胜境关、石门关
    tan_d: [['city_cili', 3], ['city_laifeng', 3]], // 土家：慈利、散毛关
    she: [['city_yongning2', 3]], // 奢安：叙永
    boren: [['city_bodao', 3]], // 都掌蛮：珙县
    nan_liang: [['city_xiangyang', 3], ['city_nanjing', 3], ['city_ying', 3]], // 萧梁：襄阳、金陵、江陵
    yuan_d: [['city_shangdu', 3], ['city_beijing', 3], ['city_yingchang', 3], ['city_karakorum', 3]], // 蒙元：上都、北京、应昌、哈拉和林
    dajin: [['city_huining', 3], ['city_beijing', 3], ['city_bianliang', 3]], // 女真金：会宁府、北京、开封
    shu: [['city_chengdu', 3], ['city_hanzhong', 3], ['city_ying', 2], ['city_baidicheng2', 2]], // 蜀汉：成都、南郑、江陵、白帝城
    chenghan: [['city_mianzhuguan', 3], ['city_chengdu', 3]], // 成汉：鹿头关、成都
    xijin: [['city_huojia', 3], ['city_luoyang', 3], ['city_changan', 3]], // 西晋：获嘉、洛阳、长安
    gushu: [['city_chengdu', 3], ['city_mianzhuguan', 2], ['city_maozhou', 2], ['city_guankou', 2]], // 蜀国：成都、鹿头关、汶山城、灌口
    nanzhong_yijun: [['city_tuodongcheng', 3], ['city_weixian2', 2], ['city_qielancheng', 2]], // 南中：滇池、曲靖、且兰
    sou: [['city_yuegui', 3], ['city_jianchang', 3]], // 越嶲夷：越嶲、邛都
    daxi_ming: [['city_chengdu', 3], ['city_guozhou', 3], ['city_chongqing', 1], ['city_mianyang', 1]], // 大西：成都、南充、重庆、涪城
    pagan: [['city_pagan', 3]], // 蒲甘：蒲甘
    qiuci: [['city_yiluolucheng', 3]], // 龟兹：伊逻卢
    tubo: [['city_pibo', 3], ['city_luoxie', 3]], // 吐蕃：匹播、逻些
    ganden: [['city_luoxie', 3], ['city_jiangzi', 2]], // 甘丹颇章：逻些、江孜
    menggu_d: [['city_sangguer', 3], ['city_qudiaoalan', 3], ['city_karakorum', 3]], // 蒙古：温都尔汗、曲雕阿兰、哈拉和林
    bohai: [['city_aodongcheng', 3], ['city_ningan', 2]], // 渤海：敖东城、龙泉府
    goryeo: [['city_kaesong', 3], ['city_pyongyang', 2], ['city_hanseong', 2]], // 高丽：开城、平壤、汉城
    yamato: [['city_kyoto', 3]], // 日本：京都
    ashikaga: [['city_himeji', 3], ['city_guizhicheng', 2]], // 室町：姬路城、备中高松城
    tiemuer: [['city_nuotaka', 3], ['city_samaerhan', 3]], // 帖木儿帝国：诺塔卡、撒马尔罕
    siam: [['city_ayutthaya', 3]], // 暹罗：阿瑜陀耶
    shang: [['city_anyang', 3], ['city_zhaoge', 2]], // 殷商：安阳、朝歌
    yuan_shao: [['city_qingchi', 3], ['city_anyang', 3], ['city_xindu', 2]], // 冀州军：清池、安阳、信都
    min: [['city_fuzhou', 3]], // 闽国：冶城
    xiliangjun: [['city_lintao', 3], ['city_luoyang', 3], ['city_changan', 3], ['city_hanguguan', 2]], // 西凉军：狄道、洛阳、长安、函谷关
    qiong: [['city_jianchang', 3]], // 邛谷：邛都
    dangxiang: [['city_tongwancheng', 3], ['city_lingzhou', 3], ['city_xingqingfu2', 3]], // 党项夏：统万城、回乐、兴庆府
    zhao: [['city_taiyuan', 3], ['city_zhaoge', 2], ['city_handan', 3]], // 赵国：晋阳、朝歌、邯郸
    liuzhen: [['city_guyangsai', 3], ['city_hejian', 2]], // 六镇：怀朔镇、乐成
    wei: [['city_hedong', 3], ['city_bianliang', 3]], // 魏国：安邑、开封
    yizhou_mu: [['city_mianzhuguan', 3], ['city_chengdu', 3], ['city_mianyang', 2], ['city_linqiong', 2], ['city_leshan', 1]], // 益州军：鹿头关、成都、涪城、临邛、乐山
    huaixi: [['city_xuanhu', 3]], // 淮西：悬瓠
    miaomin: [['city_pinglong', 3]], // 苗民：平陇
    xinluo: [['city_jincheng_silla', 3]], // 新罗：金城
    bulidi: [['city_damasikusi', 3], ['city_baalbek', 2]], // 布里迪：大马士革、巴勒贝克
    bahemani: [['city_bidar', 3]], // 巴赫曼尼：比达尔
    ansxi: [['city_nisa', 3], ['city_damugan', 3], ['city_hamadan', 3], ['city_bageda', 3]], // 安息帝国：尼萨、达姆甘、哈马丹、巴格达
    chenla: [['city_sanpu', 2], ['city_angkor', 3]], // 真腊：三菩、吴哥
    date_d: [['city_xiantai', 3]], // 伊达家：青叶馆
    chosokabe: [['city_okafu', 3]], // 土佐：冈丰城
    otomo_d: [['city_funei', 3]], // 大友家：府内
    kaga_d: [['city_jianghu', 3]], // 一向宗：金泽
    iga_d: [['city_nabari', 3]], // 伊贺：名张
    suwa_d: [['city_gaodao', 3]], // 诹访家：高岛
    genji: [['city_kamakura', 3]], // 源氏：镰仓
    fujiwara: [['city_yanaginogosho', 3]], // 奥州：柳之御所
    kakizaki: [['city_katsuyama', 3]], // 松前：胜山馆
    so: [['city_tsushima', 3]], // 对马：金石馆
    goto: [['city_goto', 3]], // 五岛：五岛
    omura: [['city_nagasaki', 3]], // 大村：长崎
    joseon: [['city_hamhung', 3], ['city_kaesong', 3], ['city_hanseong', 3]], // 朝鲜：咸兴、开城、汉城
    gaogouli: [['city_tongjiajiang', 3], ['city_guoneicheng', 3], ['city_pyongyang', 3]], // 高句丽：浑江、国内城、平壤
    baiji: [['city_hanseong', 3], ['city_sabi', 2]], // 百济：汉城、泗沘
    danluo: [['city_xingzhuting', 3]], // 耽罗：星主厅
    gaya: [['city_gimhae', 3]], // 伽倻：金海
    ewenki: [['city_nibuchu', 3]], // 鄂温克：尼布楚
    haixi_nvzhen: [['city_huifa', 3]], // 海西女真：辉发
    yehe: [['city_bamiancheng', 3]], // 叶赫：八面关
    guishuang: [['city_baishawa', 3], ['city_lanshi', 3]], // 贵霜：白沙瓦、蓝氏城
    asakaini: [['city_masaga', 3]], // 阿萨西尼亚：马萨加
    yinduxila: [['city_dinggucheng', 3]], // 印度希腊王国：难揭
    hui: [['city_heseluo', 3]], // 濊族：何瑟罗
    fuyu: [['city_fuyu', 3]], // 夫余：黄龙府
    xianbei: [['city_gaxian', 3], ['city_xinghe', 3], ['city_shangdu_nm', 2]], // 鲜卑：嘎仙洞、兴和城、商都
    suolun: [['city_yakesa', 3], ['city_yeren_base', 2], ['city_bukui', 2]], // 达斡尔：雅克萨、瑷珲、卜奎
    dongxia: [['city_xupin', 3]], // 东夏：珲春
    wula: [['city_wushecheng', 3]], // 乌拉：乌舍寨
    dada_ming: [['city_kerulen', 2], ['city_chilechuan', 2], ['city_karakorum', 2]], // 鞑靼：巴拉斯城、九原、哈拉和林
    keerqin: [['city_daerhan', 3]], // 科尔沁：达尔罕
    wure: [['city_niman', 3]], // 兀惹：尼满
    heishui: [['city_lahasusu', 3]], // 靺鞨：拉哈苏苏
    yeren_nvzhen: [['city_yeren_base', 3]], // 萨哈连：瑷珲
    wuji: [['city_boduo', 3]], // 勿吉：伯都
    yilou: [['city_fenglin', 3]], // 挹娄：凤林寨
    jilimi: [['city_nanghar', 3], ['city_baizhu', 2]], // 吉里迷：囊哈儿、白主
    eluoke: [['city_nuotuoluo', 3]], // 鄂罗克：诺托罗
    yuwen: [['city_wuchuanzhen', 3], ['city_changan', 3]], // 宇文周：武川镇、长安
    liao_d: [['city_chifeng', 3], ['city_linhuang', 3], ['city_youbeiping', 2], ['city_liaoyang', 2], ['city_beijing', 2]], // 契丹辽：木叶山、临潢府、右北平、襄平、北京
    kumoxi: [['city_raoleshui', 3]], // 库莫奚：饶乐水
    geluolu: [['city_almaliq', 2], ['city_beiluocheng', 1], ['city_tacheng', 1]], // 葛逻禄：弓月城、孛罗营、塔城
    tumed: [['city_guihua', 3]], // 土默特：归化城
    xiongnu: [['city_toumancheng', 3], ['city_karakorum', 2]], // 匈奴：头曼城、哈拉和林
    xushouhui: [['city_qichun', 3]], // 陈汉：蕲春
    han_xin: [['city_canhe', 3], ['city_datong', 1]], // 西汉韩国：参合、大同
    murong: [['city_jicheng', 3], ['city_chaoyang', 3], ['city_anyang', 3], ['city_zhongshan', 3]], // 慕容燕：棘城、朝阳、安阳、中山
    wuhuan: [['city_chaoyang', 3], ['city_youbeiping', 2]], // 乌桓：朝阳、右北平
    shangdu_jun: [['city_shangdu', 3], ['city_xinghe', 2], ['city_changzhou_nm', 1]], // 上都军：上都、兴和城、昌州
    shaodang: [['city_kuozhou', 3], ['city_maqu', 2], ['city_ledu', 1]], // 烧当：廓州、玛曲、浇河
    xueyantuo: [['city_douweihunhe', 3], ['city_karakorum', 2], ['city_yanran_stone', 1]], // 薛延陀：都尉溷河、哈拉和林、燕然勒石
    kereyid: [['city_kulun', 3], ['city_douweihunhe', 3], ['city_karakorum', 1]], // 克烈：库伦、都尉溷河、哈拉和林
    naiman: [['city_fuhai', 3]], // 乃蛮：福海
    tatar: [['city_tatar', 3]], // 塔塔尔：额布都格
    gaoche: [['city_naomaohu', 2], ['city_duluohe', 2]], // 高车：淖毛湖、推河堡
    tujue: [['city_fuhai', 3], ['city_hangai', 3], ['city_heishacheng', 3]], // 突厥：福海、杭爱山、黑沙牙帐
    xijue: [['city_zhizhicheng', 3], ['city_suiye', 3]], // 西突厥：郅支城、碎叶
    hongirad: [['city_erguna', 3]], // 弘吉剌：捕鱼儿海
    kaerka: [['city_kulun', 3], ['city_wuliyasutai', 3], ['city_bayantumen', 3]], // 喀尔喀：库伦、乌城、巴彦图门
    ongut: [['city_jingzhou', 3]], // 汪古：净州塞
    rouran: [['city_ruoshui', 3], ['city_yanran_stone', 2], ['city_hanhai', 2]], // 柔然：弱水畔、燕然勒石、瀚海
    chagatai: [['city_bieshibali', 3], ['city_gaochangcheng', 3]], // 车师：务涂城、高昌
    huihu: [['city_suoling', 3], ['city_karakorum', 3], ['city_woluduobali', 2]], // 回鹘：娑陵、哈拉和林、卜古罕城
    xibo_d: [['city_shenyang', 3], ['city_kuanchengzi', 2]], // 锡伯：沈阳、宽城屯
    zhadalan: [['city_kuoyitian', 3]], // 扎答兰：阔亦田
    zhuerqi: [['city_sangguer', 3], ['city_qudiaoalan', 2]], // 主儿乞：温都尔汗、曲雕阿兰
    bayegu: [['city_woluduobali', 2], ['city_wulihong', 2], ['city_baidalik', 1]], // 拔野古：卜古罕城、乌利洪、拜达里克
    zubu: [['city_teerhunjuntai', 3]], // 阻卜：特尔浑
    wuzhumuqin: [['city_wuliyasitai', 3]], // 乌珠穆沁：乌里雅斯太
    baidi: [['city_yinzhou', 3], ['city_zhending', 2], ['city_fushi', 3]], // 白狄：绥德、真定、肤施
    shiwei: [['city_julunbo', 3]], // 室韦：俱轮泊
    sunite: [['city_saihantala', 3]], // 苏尼特：赛汉塔拉
    yiwu: [['city_hamiwei', 3]], // 伊吾：哈密卫
    kepantuo: [['city_gongzhubao', 3]], // 渴盘陀：公主堡
    huite: [['city_jinshan', 3]], // 辉特：额尔齐斯
    tuoming: [['city_wutucheng', 3], ['city_dabancheng', 2]], // 清真：迪化城、达坂城
    chuyue: [['city_chuyue', 3], ['city_dushancheng', 2]], // 处月部：处月、独山营
    keerkezi: [['city_wubusabo', 3], ['city_teshuolankalun', 3], ['city_yierkeshentan', 2]], // 柯尔克孜：乌布萨泊、唐努、斯姆哈纳
    yangguan: [['city_dunhuang', 3], ['city_jiuquan', 3], ['city_yangguan', 2]], // 西凉：敦煌、嘉峪关、阳关
    shache: [['city_shache', 3]], // 莎车：渠莎
    shule: [['city_shule', 3]], // 疏勒：盘橐
    yanqi: [['city_yanqi', 3]], // 焉耆：员渠城
    tuerhute: [['city_yingsuochuan', 3]], // 土尔扈特：鹰娑川
    yarkand: [['city_yinai', 3]], // 叶尔羌：英吉沙尔
    gaochang: [['city_gaochangcheng', 3], ['city_chiting', 2]], // 麴氏高昌：高昌、赤亭关
    yuchi: [['city_yutian2', 3]], // 于阗：于阗
    kala: [['city_talas', 3], ['city_suiye', 3], ['city_shule', 2], ['city_aoshen', 2]], // 喀喇汗国：怛罗斯、碎叶、盘橐、奥什
    an: [['city_zhande', 2], ['city_samaerhan', 2], ['city_bukhara', 2]], // 乌兹别克：毡的、撒马尔罕、布哈拉
    saman: [['city_bukhara', 3], ['city_samaerhan', 3], ['city_amucheng', 1]], // 萨曼：布哈拉、撒马尔罕、阿母城
    wusun: [['city_chigucheng', 3]], // 乌孙：赤谷城
    tujishi: [['city_suiye', 3], ['city_talas', 3]], // 突骑施：碎叶、怛罗斯
    jiazini: [['city_jiaseni', 3], ['city_laheer', 3]], // 伽色尼：哥疾宁、拉合尔
    guzigan: [['city_fariyab', 3]], // 古兹甘：法里亚布
    danmai: [['city_jelling', 3], ['city_ribe', 2], ['city_hedeby', 2], ['city_gebenhagen', 3]], // 丹麦：耶灵、里伯、海瑟比、哥本哈根
    ruidian_si: [['city_wupusala', 3], ['city_sidedegelmo', 3]], // 瑞典：乌普萨拉、斯德哥尔摩
    xibanya: [['city_toledo', 3], ['city_madeli', 3], ['city_seville', 2]], // 西班牙：托莱多、马德里、塞维利亚
    teluoyi: [['city_teluoyi', 3]], // 特洛伊：特洛伊
    huarazim: [['city_urgench', 3], ['city_samaerhan', 3]], // 花剌子模：玉龙杰赤、撒马尔罕
    kazakh: [['city_turkestan', 3]], // 哈萨克：亚西
    sogdian: [['city_samaerhan', 3], ['city_varaksha', 2], ['city_suogediyanayan', 2]], // 粟特：撒马尔罕、瓦拉赫沙、索格狄亚那岩
    yanda: [['city_huoguocheng', 3]], // 阿尔洪匈人：德拉普萨卡
    yada: [['city_badghis', 2], ['city_xiwanjin', 2]], // 嚈哒：巴德吉斯、悉万斤
    dayuan: [['city_guishancheng', 3]], // 大宛：贵山城
    kokand: [['city_kokand', 3]], // 浩罕汗国：浩罕
    shi_clan: [['city_tashkent', 3]], // 石氏：柘折城
    khoja: [['city_paixiucheng', 2], ['city_shule', 3], ['city_xiuxun', 1]], // 和卓：涓笃、盘橐、休循
    fanyanna: [['city_fanyanna', 3]], // 梵衍那：巴米扬
    zhaowu: [['city_samaerhan', 3], ['city_huzhan', 1], ['city_jieshuangna', 2]], // 昭武：撒马尔罕、忽毡、羯霜那
    qiepantuo: [['city_humicheng', 3]], // 护密：护密
    gurkha: [['city_kathmandu', 3], ['city_gyirong', 2]], // 廓尔喀：加德满都、济咙
    malla: [['city_kathmandu', 3]], // 马拉王国：加德满都
    khon: [['city_sajia', 3]], // 萨迦：萨迦
    xiadun: [['city_tingbu', 3]], // 不丹：廷布
    tufa_d: [['city_qingtang', 3], ['city_ledou', 3]], // 南凉：青唐城、乐都
    qifu_d: [['city_fuhan', 3]], // 西秦：枹罕
    xianlingqiang: [['city_yunwu', 3], ['city_lingzhou', 3]], // 先零羌：允吾、回乐
    jinchuan_g: [['city_leweizhai', 3]], // 金川：勒乌围
    xiangxiong: [['city_qionglong', 3]], // 象雄：穹窿银
    ladakh: [['city_leh', 3]], // 拉达克王国：列城
    khoshut: [['city_fusicheng', 3], ['city_dangxiong', 3]], // 和硕特：伏俟城、当雄
    lang_clan: [['city_pibo', 3], ['city_sangzhuzi', 2]], // 帕木竹巴：匹播、桑珠孜
    gar_kham: [['city_derge', 3]], // 德格土司：德格
    supi: [['city_payangyi', 2], ['city_mapangyongcuo', 2]], // 苏毗：帕羊驿、玛旁雍错
    tsangpa: [['city_sangzhuzi', 3]], // 藏巴汗：桑珠孜
    galangdiba: [['city_galangzong', 3]], // 波密土司：噶朗宗
    fuguo: [['city_mangkangzong', 3]], // 附国：芒康宗
    bailang: [['city_adunzi', 3]], // 白狼：阿墩子
    xiaobolu: [['city_nieduo', 3], ['city_puticheng', 3]], // 勃律：孽多、菩提营
    kongsa: [['city_ganzi', 3]], // 孔萨土司：甘孜
    gling: [['city_jiegu', 3]], // 玉树二十五族：结古宗
    luohu: [['city_khorat', 3]], // 罗斛：呵叻城
    ailao: [['city_baoshan', 3]], // 哀牢：永昌
    dali: [['city_tonghai', 3], ['city_dali_city', 3], ['city_weichu', 2]], // 大理：通海城、羊苴咩、威楚
    dongxu: [['city_dongxu_old', 3], ['city_bago', 3], ['city_ava', 3]], // 东吁：凯图玛蒂、勃固、因瓦
    meitai: [['city_kangla', 3]], // 曼尼普尔：康格拉
    dianguo: [['city_tuodongcheng', 3]], // 滇国：滇池
    konbaung: [['city_shwebo', 3]], // 贡榜：瑞波
    halapengcai: [['city_chingkham', 2], ['city_santaguan', 1], ['city_thaton', 1]], // 哈利奔猜王国：清坎寨、三塔关、直通
    hantawadi: [['city_bago', 3], ['city_thaton', 3], ['city_yangon', 2]], // 汉达瓦底：勃固、直通、大光
    nanzhao: [['city_mengshe', 3]], // 南诏：蒙舍城
    dai: [['city_mengle', 3]], // 傣族：勐泐城
    taiyuan: [['city_chingkham', 3]], // 泰沅：清坎寨
    suke: [['city_shuanghe', 3]], // 素可泰：素可泰
    luchuan: [['city_mengmao', 3]], // 麓川：勐卯
    cuanshi: [['city_weixian2', 3], ['city_tuodongcheng', 2]], // 爨族：曲靖、滇池
    champa: [['city_myson', 3], ['city_xianglin', 3], ['city_dupan', 3]], // 占婆：美山、象林、阇槃
    ketagalan: [['city_mengjia', 3]], // 凯达格兰：艋舺
    ryukyu: [['city_shuri', 3]], // 琉球：首里
    dengmaoqi: [['city_shaxian', 3]], // 铲平军：沙戍堡
    paiwan: [['city_mudan', 3]], // 排湾：牡丹社
    ming_zheng: [['city_tainan', 3]], // 明郑：承天
    nanyue: [['city_longchuan', 3], ['city_panyu', 3]], // 南越：龙川、番禺
    chen: [['city_qujiang', 3], ['city_huzhou', 3], ['city_nanjing', 3]], // 南陈：韶关、湖州、金陵
    panyao: [['city_hezhou', 3]], // 盘瑶：临贺
    baiyue: [['city_panyu', 3]], // 百越：番禺
    zheng_guo: [['city_xinzheng', 3]], // 郑国：新郑
    xiou: [['city_bushan', 3]], // 西瓯：布山
    gouding: [['city_guangnan', 3]], // 句町：广南
    luodian: [['city_dafang', 3]], // 罗甸：大方城
    taiping: [['city_jintian', 3], ['city_yongan', 3], ['city_nanjing', 3]], // 太平天国：金田村、永安、金陵
    luoyue: [['city_huashan', 3], ['city_shenglong', 3]], // 骆越：花山、昇龙
    dacheng: [['city_tanzhong', 2], ['city_zhaoqing', 2], ['city_yongan', 1]], // 大成：潭中、肇庆、永安
    dayue: [['city_hoalu', 3], ['city_shenglong', 3]], // 大越：华闾、昇龙
    shierShijun: [['city_hoalu', 3]], // 十二使君：华闾
    liren: [['city_gaoliang', 3], ['city_yazhou', 2]], // 俚族：高凉、珠崖
    yelang: [['city_puding', 3]], // 夜郎：普定
    ba: [['city_chongqing', 3]], // 巴国：重庆
    qiuchi: [['city_qiuchi', 3]], // 仇池：上禄
    bandun: [['city_dangqu', 3], ['city_hanchang', 3]], // 板楯：宕渠、汉昌
    dashun: [['city_shangluo', 3], ['city_xiangyang', 3], ['city_changan', 3]], // 大顺：商邑、襄阳、长安
    guiyi: [['city_dunhuang', 3], ['city_jinchangcheng', 2], ['city_yumenguan', 2]], // 归义军：敦煌、晋昌、玉门关
    helian: [['city_tongwancheng', 3]], // 胡夏：统万城
    juqu_d: [['city_biaoshi', 3]], // 北凉：表氏
    tianxiong: [['city_daming', 3]], // 魏博：大名
    ranwei_d: [['city_anyang', 3], ['city_puyang', 2], ['city_daming', 2], ['city_liyang', 1], ['city_linqing', 2], ['city_liaozhou', 1], ['city_tongdi', 1], ['city_yuxian_sx', 1], ['city_duanshi', 1]], // 冉魏：安阳、濮阳、大名、巨鹿、临清、辽州、铜鞮、盂县、端氏
    jin: [['city_quwo', 3]], // 晋国：曲沃
    chimei: [['city_ju', 3], ['city_boyang', 3]], // 赤眉：莒城、奉高
    song_guo: [['city_shangqiu', 3]], // 宋国：商丘
    qi: [['city_linzi', 3], ['city_jimo', 3]], // 田齐：临淄、即墨
    qi_zhangbu: [['city_juli', 3], ['city_linzi', 2]], // 张齐：巨里、临淄
    baibo: [['city_liyang', 3], ['city_xinzheng', 2], ['city_nanyang', 2]], // 黄巾：巨鹿、新郑、宛城
    yun: [['city_lushi', 3]], // 允戎：陆浑关
    han: [['city_xiayangdu', 3], ['city_linfen', 3], ['city_xinzheng', 3]], // 韩国：龙门、临汾、新郑
    bailian: [['city_xiangyang', 3], ['city_zaoyang', 2], ['city_yunyang', 2], ['city_junzhou', 1]], // 白莲：襄阳、枣阳、郧阳、武当
    shen: [['city_nanyang', 3], ['city_jinzhou_shanxi', 1], ['city_kunyang', 2]], // 申国：宛城、安康、昆阳
    you: [['city_beijing', 3], ['city_wenan', 2], ['city_juyongguan', 2]], // 幽州军：北京、文安、居庸关
    gongsun_d: [['city_liaoyang', 3]], // 公孙氏：襄平
    erzhu: [['city_xiurongchuan', 3]], // 尔朱契胡：秀容川
    yan: [['city_beijing', 3], ['city_zijingguan', 2]], // 燕国：北京、紫荆关
    douxia: [['city_hejian', 3], ['city_pingyuan', 3]], // 窦夏：乐成、平原城
    handong: [['city_pingyuan', 3], ['city_handan', 2]], // 汉东：平原城、邯郸
    yang_aner: [['city_dengzhou', 3]], // 红袄军：蓬莱
    wuling: [['city_chenzhou2', 3]], // 五溪：沅陵
    fangla: [['city_qingxi', 3]], // 睦州义军：帮源洞
    ouyue: [['city_wenzhou', 3]], // 瓯越：永嘉
    liusong: [['city_changzhou', 3], ['city_pengcheng', 2], ['city_nanjing', 3]], // 刘宋：延陵、彭城、金陵
    yue: [['city_kuaiji', 3]], // 越国：会稽
    zhangshicheng: [['city_sana', 3], ['city_hailing', 3]], // 张周：三阿、海陵
    xu_guo: [['city_sizhou', 3]], // 徐国：泗州
    wu: [['city_gusu', 3], ['city_changzhou', 2]], // 吴国：姑苏、延陵
    huangwang: [['city_xianxia', 3]], // 大齐：仙霞关
    linshihong: [['city_raozhou', 3]], // 林楚：鄱阳
    shuntian: [['city_changhua_tw', 3]], // 顺天军：彰化
    she_ethnic: [['city_chimushan', 3]], // 畲族：敕木山
    kong_d: [['city_qufu', 3]], // 鲁国：曲阜
    cen_d: [['city_cen', 3], ['city_tianyang', 3]], // 岑氏：凌云、田阳
    golog: [['city_huashixia', 3], ['city_buerhanbuda', 3], ['city_maqu', 1]], // 果洛：花石峡、白海堡、玛曲
    buriat: [['city_chita', 3]], // 布里亚特：赤塔
    oirat_ming: [['city_kobdo', 3], ['city_wubusabo', 3]], // 卫拉特：科布多、乌布萨泊
    yizhi: [['city_yuanzhishi', 2]], // 邪马台：原之辻
    shanshan: [['city_loulan', 3]], // 鄯善：扜泥城
    ava: [['city_ava', 3]], // 阿瓦王国：因瓦
    mon: [['city_thaton', 3], ['city_bago', 2], ['city_yangon', 1]], // 孟族：直通、勃固、大光
    hor: [['city_suozong', 3]], // 霍尔三十九族：索宗
    pyu: [['city_srikshetra', 3]], // 骠族：室利差罗
    nongzhigao: [['city_guangyuan', 3], ['city_yongzhou', 3]], // 大南国：广源、晋兴
    weitou: [['city_weitoucheng', 3]], // 尉头：阿合奇
    yumi: [['city_yumi', 3]], // 扜弥：阿赫雅尔
    qiemo: [['city_qiemo', 3]], // 且末：播仙
    pishan: [['city_pishan', 3]], // 皮山：固玛
    ruoqiang: [['city_ruoqiang', 3]], // 婼羌：卡克里克
    weili: [['city_weili', 3]], // 尉犁：库尔勒
    wensu: [['city_dawushenkate', 3]], // 温宿：大乌什
    duerbote: [['city_wubusabo', 3], ['city_buergenjuntai', 2], ['city_jinshan', 2]], // 杜尔伯特：乌布萨泊、布尔根、额尔齐斯
    xiye: [['city_xiye', 3]], // 西夜：叶城
    xingliao: [['city_longwan', 3]], // 兴辽：龙湾
    xihai_d: [['city_fuhan', 3], ['city_ledu', 2], ['city_fusicheng', 3]], // 吐谷浑：枹罕、浇河、伏俟城
    buhala: [['city_bukhara', 3], ['city_jizhake', 2]], // 布哈拉埃米尔国：布哈拉、吉扎克
    badakhshan: [['city_fayzabad', 3]], // 巴达克山：法扎巴德
    weiwuer: [['city_yuergun', 3]], // 维吾尔：玉尔滚
    dulan_d: [['city_kandaha', 3]], // 杜兰尼：坎大哈
    biluzhi: [['city_kuida', 3]], // 俾路支：奎达
    xisi: [['city_zhalange', 3], ['city_bosite', 2]], // 萨法尔：扎兰格、博斯特
    huluo: [['city_helate', 3]], // 古尔：菲鲁兹库赫
    wuyue: [['city_hangzhou', 3]], // 吴越：杭州
    hou_liang: [['city_yongcheng', 3], ['city_bianliang', 3], ['city_luoyang', 3], ['city_shayuan', 2]], // 朱梁：永城、开封、洛阳、同州
    zhongxiang: [['city_dingkou', 3], ['city_wuling', 3]], // 鼎州义军：鼎口寨、常德
    nantang: [['city_nanjing', 3], ['city_yangzhou', 2], ['city_hongzhou', 3]], // 南唐：金陵、广陵、豫章
    minyue: [['city_chongan', 3]], // 闽越：崇安
    funan: [['city_piyetuo', 3]], // 扶南：毗耶陀
    lancang: [['city_langbolabang', 3]], // 澜沧：琅勃拉邦
    ahaomu: [['city_geergang', 3]], // 阿豪姆：戈尔冈
    elunchunzu: [['city_huma', 3]], // 鄂伦春：呼玛
    tajikezu: [['city_huoluoge', 3]], // 塔吉克：霍罗格
    jingpozu: [['city_mizhina', 3]], // 景颇：密支那
    xingwei: [['city_mubang', 3]], // 兴威：木邦
    saerbadaer: [['city_baihage', 3]], // 萨尔巴达尔：白哈格
    yilihanguo_d: [['city_malagai', 3], ['city_dabulishi', 3], ['city_zanzhan', 3]], // 伊利汗国：马拉盖、大不里士、赞詹
    wulaertu: [['city_ani', 3]], // 亚美尼亚：阿尼
    wulaertu_guo: [['city_tushpa', 3]], // 乌拉尔图：图什帕
    gelujiya: [['city_kutayixi', 3], ['city_dibilisi', 3]], // 格鲁吉亚：库塔伊西、第比利斯
    bendou: [['city_telabuzong', 3]], // 特拉布宗：特拉布宗
    saipulusi: [['city_nikexiya', 3]], // 塞浦路斯：尼科西亚
    bendou_d: [['city_amaxiya', 3]], // 本都：阿马西亚
    heti: [['city_hatusha', 3]], // 赫梯：哈图沙
    fulijiya: [['city_geerdiweng', 3]], // 弗里吉亚：戈尔迪乌姆
    ldiya: [['city_sifaerde', 3]], // 吕底亚：斯法尔德
    pajiama: [['city_peierjiameng', 3]], // 帕加马：佩尔加蒙
    luomu: [['city_nixiya', 3], ['city_yikeniwumu', 3]], // 罗姆：尼凯亚、伊科尼乌姆
    osman: [['city_seyute', 3], ['city_buersa', 3], ['city_aidiernei', 3], ['city_junshitandingbao', 3]], // 奥斯曼：瑟于特、布尔萨、埃迪尔内、君士坦丁堡
    sailiugu: [['city_babilun', 3], ['city_bageda', 3], ['city_antiejiya', 3], ['city_apamea', 2]], // 塞琉古帝国：巴比伦、巴格达、安提俄基亚、阿帕梅亚
    yalan: [['city_damasikusi', 3], ['city_resaina', 3]], // 亚兰：大马士革、雷萨伊纳
    xibolai: [['city_qaqun', 3], ['city_yelusaleng', 3]], // 以色列：卡昆、耶路撒冷
    yelusalengwg: [['city_yelusaleng', 3], ['city_tuile', 3], ['city_ake', 3]], // 耶路撒冷王国：耶路撒冷、推罗、阿卡
    shengdian_qishi: [['city_kolossi', 3]], // 圣殿骑士团：科洛西
    maerta_qishi: [['city_malta', 3]], // 圣约翰：马耳他
    aiji: [['city_wasaite', 2], ['city_mansoura', 3], ['city_mengfeisi', 3], ['city_peiluximu', 2]], // 埃及：瓦塞特、曼苏拉、孟菲斯、佩鲁西姆
    tuolemi: [['city_mengfeisi', 3], ['city_yalishanda', 3]], // 托勒密：孟菲斯、亚历山大
    mari_ancient: [['city_rahba', 3], ['city_anate', 2]], // 马里王国：拉赫巴、阿纳特
    jialedi: [['city_babilun', 3], ['city_taima', 2]], // 迦勒底：巴比伦、泰马
    jiaxite: [['city_babilun', 3], ['city_anbar', 2]], // 加喜特：巴比伦、安巴尔
    paermila: [['city_tademoer', 3], ['city_yalishanda', 2]], // 帕尔米拉：塔德莫尔、亚历山大
    abasi: [['city_merv', 3], ['city_bageda', 3], ['city_samaila', 3]], // 阿拔斯：木鹿、巴格达、萨迈拉
    xikesuosi: [['city_awalisi', 3]], // 喜克索斯：阿瓦里斯
    yashu: [['city_yashucheng', 3], ['city_niniwei', 3], ['city_aidesa', 2]], // 亚述：亚述城、尼尼微、埃德萨
    mamuluke: [['city_mansoura', 3], ['city_mengfeisi', 3], ['city_damasikusi', 2]], // 马穆鲁克：曼苏拉、孟菲斯、大马士革
    midi: [['city_hamadan', 3]], // 米底：哈马丹
    sardis_satrapy: [['city_sifaerde', 3], ['city_colossae', 3], ['city_magnesia_sipylum', 2]], // 吕底亚总督军：斯法尔德、科洛赛、马格尼西亚
    sashan: [['city_feiluzhabade', 3], ['city_bosibolisi', 3], ['city_bageda', 3]], // 萨珊：菲鲁扎巴德、波斯波利斯、巴格达
    mihran: [['city_leiyi', 3]], // 米赫兰：雷伊
    safawei_d: [['city_dabulishi', 3], ['city_jiaziwen', 3], ['city_yisifahan', 3]], // 萨法维：大不里士、加兹温、伊斯法罕
    sumeier: [['city_wuluke', 3]], // 乌鲁克：乌鲁克
    ayoubu: [['city_mengfeisi', 3], ['city_damasikusi', 3], ['city_alepo', 2]], // 阿尤布：孟菲斯、大马士革、阿勒颇
    aosiruowen: [['city_aidesa', 3]], // 奥斯若恩：埃德萨
    ailan: [['city_susa', 3]], // 埃兰：苏萨
    kesa: [['city_yidier', 3], ['city_xiemianjieer', 3], ['city_daerban', 1]], // 可萨：伊蒂尔、谢缅杰尔、打耳班
    aiaoniya: [['city_miletus', 3], ['city_yifusuo', 3], ['city_kelazuomeinai', 2], ['city_chios', 2]], // 爱奥尼亚：米利都、以弗所、克拉佐美奈、希俄斯
    jialatai: [['city_ankala', 3]], // 加拉太：安卡拉
    nabatai: [['city_peitra', 3]], // 纳巴泰王国：佩特拉
    xike: [['city_gujranwala', 3], ['city_laheer', 3]], // 锡克帝国：古杰兰瓦拉、拉合尔
    sur: [['city_deli', 3], ['city_walanaxi', 2], ['city_ayuta', 2], ['city_ambala', 1]], // 苏尔帝国：德里、瓦拉纳西、阿逾陀、安巴拉
    deli: [['city_deli', 3], ['city_bathinda', 1]], // 德里苏丹国：德里、巴廷达
    mowoer: [['city_gaofu', 3], ['city_agela', 3], ['city_deli', 3], ['city_laheer', 3]], // 莫卧儿帝国：喀布尔、阿格拉、德里、拉合尔
    zhamolin: [['city_guli', 3]], // 卡利卡特：古里
    dongchahatai: [['city_alimalig_xj', 3], ['city_ahexikesi', 1]], // 东察合台汗国：阿力麻里、阿赫西克特
    jieri: [['city_ambala', 3], ['city_qunvcheng', 3]], // 戒日帝国：安巴拉、曲女城
    mojietuo: [['city_wangshecheng', 3]], // 摩揭陀王国：王舍城
    kongque: [['city_huashicheng', 3]], // 孔雀帝国：华氏城
    houmojietuo: [['city_putijiaye', 3]], // 摩揭陀国：菩提伽耶
    muxikani: [['city_aluoer', 3]], // 穆西卡尼：阿罗尔
    boluo: [['city_gaodacheng', 3], ['city_suomapuli', 2], ['city_huashicheng', 2]], // 波罗帝国：高达城、索玛普利、华氏城
    gaoda: [['city_gaodacheng', 3]], // 高达王国：高达城
    jiashi_d: [['city_walanaxi', 3]], // 迦尸国：瓦拉纳西
    zhuluo: [['city_tanjiawuer', 3]], // 朱罗：坦贾武尔
    pandiya: [['city_madula', 3]], // 潘地亚：马杜赖
    dedan: [['city_taima', 3]], // 德丹王国：泰马
    maidina: [['city_maidina', 3]], // 正统哈里发国：麦地那
    gulaishi: [['city_maijia', 3]], // 古莱什部落：麦加
    xiemian: [['city_xiemianjieer', 2], ['city_madjar', 1]], // 萨维尔：谢缅杰尔、马贾尔
    salai: [['city_salaichuke', 3]], // 诺盖汗国：萨莱楚克
    aztec: [['city_tenochtitlan', 3]], // 阿兹特克：特诺奇提特兰
    inca: [['city_cusco', 3], ['city_quito', 3], ['city_tumebamba', 3]], // 印加：库斯科、基多、托梅班巴
    maya: [['city_tikal', 3], ['city_palenque', 3], ['city_copan', 3]], // 玛雅：蒂卡尔、帕伦克、科潘
    mapuche: [['city_tucapel', 3], ['city_kelipuli', 2]], // 马普切：图卡佩尔、科利普利
    muisca: [['city_bacata', 3], ['city_hongsa', 3]], // 穆伊斯卡：巴卡塔、洪萨
    tupi: [['city_guanabara', 3]], // 图皮：瓜纳巴拉
    manding: [['city_kangaba', 3], ['city_niani', 3], ['city_timbuktu', 2]], // 马里：康加巴、尼亚尼、廷巴克图
    arakan: [['city_miaowu', 3]], // 阿拉干：妙乌
    ethiopia: [['city_debuleilibanuosi', 2], ['city_aksum', 3], ['city_fasil_fort', 3]], // 埃塞俄比亚：德布雷利巴诺斯、阿克苏姆、法西尔堡
    zhagewei: [['city_lalibeila', 3]], // 扎格维：拉利贝拉
    adal: [['city_zeila', 3]], // 阿达尔：塞拉
    malacca: [['city_malacca', 3]], // 满剌加：马六甲
    sanfoqi: [['city_jambi', 3], ['city_sanfoqi', 3]], // 三佛齐：占卑、巨港
    medang: [['city_kalasan', 3]], // 马打蓝：卡拉桑
    ternate: [['city_deernate', 3]], // 特尔纳特：德尔纳特
    sulu: [['city_huoluo', 3]], // 苏禄苏丹国：霍洛
    maynila: [['city_manila', 3]], // 马尼拉土邦：马尼拉
    gurjara: [['city_qunvcheng', 3], ['city_patan', 1]], // 瞿折罗：曲女城、帕坦
    suomunate: [['city_patan', 3]], // 索兰基：帕坦
    sengjialuo: [['city_anulade', 3]], // 僧伽罗：阿努拉德
    taino_d: [['city_yala', 3]], // 泰诺：亚拉
    guanche: [['city_telde', 3]], // 关切人：特尔德
    chamorro: [['city_hagatna', 3]], // 查莫罗：阿加尼亚
    kushi: [['city_mailuoe', 3]], // 库施：麦罗埃
    aolisha: [['city_puli', 3]], // 东恒伽：普里
    kanata: [['city_hengbi', 3]], // 维查耶纳伽尔：亨比
    adile: [['city_bijiabuer', 3]], // 比贾普尔：比贾布尔
    yilisi: [['city_aolinpiya', 3], ['city_zakynthos', 1]], // 埃利斯：奥林匹亚、扎金索斯
    nuowei: [['city_boergong', 2], ['city_beiergen', 2], ['city_oslo', 3]], // 挪威：博尔贡、卑尔根、奥斯陆
    keernuwaye: [['city_kanpeier', 3]], // 康沃尔：坎佩尔
    wuer: [['city_wuer', 3]], // 新苏美尔帝国：乌尔城
    yilaka: [['city_suojiamosuo', 3]], // 伊拉卡：索加莫索
    gualani: [['city_yiguasu', 3]], // 瓜拉尼：伊瓜苏
    bulu: [['city_meng', 3]], // 保拉瓦：蒙格
    kanan: [['city_tuile', 3]], // 推罗：推罗
    feilisidin: [['city_jiasa', 3]], // 非利士：加沙
    mallabhum: [['city_bishnupur', 3]], // 末罗王国：比什努普尔
    vidin_tsardom: [['city_baba_vida', 3]], // 维丁国：巴巴维达
    samtskhe: [['city_akhaltsikhe', 3]], // 萨姆茨赫：阿哈尔齐赫
    tomara_gwalior: [['city_gwalior_fort', 3]], // 托摩罗：瓜廖尔堡
    qutb_shahi: [['city_golconda', 3]], // 戈尔康达：戈尔康达
    minangkabau: [['city_pagaruyung', 3]], // 米南加保：帕加鲁荣
    tutul_xiu: [['city_uxmal', 3]], // 休族：乌斯马尔
    sijitai: [['city_asu', 2], ['city_oleshky', 2], ['city_heersongniesi', 2]], // 斯基泰：塔纳伊斯、奥列什基、赫尔松涅斯
    dasaleiti: [['city_peiliang', 3]], // 达萨雷提：佩利昂
    kapaduoxiya: [['city_mazaka', 3]], // 卡帕多细亚：凯撒利亚马扎卡
    aolitai: [['city_lanbaqiya', 3]], // 奥里泰：兰巴基亚
    dalriada: [['city_dunadd', 3]], // 达尔里阿达：邓纳德
    dublin: [['city_dublin', 3]], // 都柏林王国：都柏林
    scotland: [['city_scone', 3], ['city_aidingbao', 3]], // 苏格兰：斯昆、爱丁堡
    chanka: [['city_andahuaylas', 3]], // 昌卡：安达瓦伊拉斯
    ouchi: [['city_yamaguchi', 3]], // 大内：山口
    gujarat: [['city_ahmedabad', 3]], // 古吉拉特：艾哈迈达巴德
    wandan: [['city_wandan', 3], ['city_sanfoqi', 1], ['city_pidie', 1]], // 万丹：万丹、巨港、佩迪尔
    yaqi: [['city_yaqi', 3]], // 亚齐苏丹国：亚齐
    kosala: [['city_sheweicheng', 3]], // 拘萨罗：舍卫城
    kalinga: [['city_danta', 3]], // 羯陵伽：丹塔普拉
    anga: [['city_zhanbo', 3]], // 鸯伽：瞻波
    shunga: [['city_sangqi', 3], ['city_ayuta', 2], ['city_huashicheng', 2]], // 巽伽：桑奇、阿逾陀、华氏城
    sumo: [['city_danmoledi', 3]], // 苏摩国：耽摩栗底
    antigonid: [['city_kailaina', 3]], // 安提柯：凯莱奈
    hou_jin: [['city_taiyuan', 3], ['city_luoyang', 2], ['city_bianliang', 3], ['city_yanmenguan', 2], ['city_zhangguojuncheng', 2]], // 沙陀晋：晋阳、洛阳、开封、雁门关、彰国军城
    han_zhao: [['city_lishi', 3], ['city_linfen', 3], ['city_changan', 3]], // 汉赵：离石、临汾、长安
    dongjin: [['city_langya', 3], ['city_nanjing', 3], ['city_ying', 2]], // 东晋：琅琊、金陵、江陵
    yiqu: [['city_xingqing', 3], ['city_weirong', 1], ['city_fangqu', 3]], // 义渠：合水、威戎、方渠
    lvbu: [['city_xiapi', 3], ['city_tancheng', 2]], // 徐州军：下邳、郯城
    chengjia: [['city_baidicheng2', 3]], // 成家：白帝城
    qianshu: [['city_langzhong_gucheng', 3], ['city_chengdu', 3]], // 前蜀：隆城、成都
    xichu: [['city_pengcheng', 3], ['city_gusu', 2]], // 西楚：彭城、姑苏
    nanqi: [['city_huaiyin', 3]], // 萧齐：淮安
    wu_han: [['city_yangzhou', 3]], // 刘吴：广陵
    liuyao_jun: [['city_changzhou', 3], ['city_pengze', 2]], // 扬州军：延陵、彭泽
    machu: [['city_changsha', 3]], // 马楚：长沙
    nanhan: [['city_panyu', 3], ['city_cangwu', 3]], // 南汉：番禺、苍梧
    fangguozhen: [['city_taizhou_zj', 3], ['city_qingyuan_zj', 2]], // 浙东：临海、宁波
    liang_shuofang: [['city_xiangyin', 3], ['city_baling', 3], ['city_ying', 2]], // 江陵梁：湘阴、巴陵、江陵
    liangshidu: [['city_tongwancheng', 3], ['city_changze', 2]], // 朔方梁：统万城、长泽
    qianliang: [['city_wuwei', 3]], // 前凉：姑臧
    liangzhou: [['city_lanzhou', 3], ['city_lintao', 2], ['city_lingju', 2]], // 凉州军：皋兰、狄道、令居
    dangchang_guo: [['city_diezhou', 3]], // 宕昌：迭部
    sanada: [['city_ueda', 3]], // 真田家：上田城
    tokugawa: [['city_hamamatsu', 3], ['city_edo', 2]], // 德川家：浜松城、江户城
    amago: [['city_izumo', 3]], // 尼子：月山富田
    shimazu: [['city_satsuma', 3]], // 岛津家：鹿儿岛城
    mori: [['city_yoshida', 3]], // 毛利家：吉田郡山
    uesugi: [['city_kasugayama', 3]], // 上杉家：春日山
    takeda: [['city_tsutsujigasaki', 3]], // 武田家：躑躅崎馆
    toyotomi: [['city_atsuta', 3], ['city_himeji', 3], ['city_osaka', 3], ['city_kyoto', 2]], // 丰臣家：宫宿、姬路城、大阪、京都
    utsunomiya: [['city_utsunomiya', 3]], // 宇都宫家：宇都宫城
    nanchou: [['city_asuka', 3]], // 日本南朝：千早城
    nanbu_shi: [['city_genjo', 3]], // 南部家：根城
    shoni: [['city_taizaifu', 3]], // 少弐：太宰府
    heishi: [['city_toba', 3], ['city_chijianguan', 1]], // 平氏：鸟羽、赤间关
    imagawa: [['city_junfucheng', 3]], // 今川家：骏府
    oda: [['city_atsuta', 3], ['city_fuwa', 2], ['city_kyoto', 2]], // 织田家：宫宿、不破关、京都
    hojo: [['city_hakone', 3]], // 北条家：箱根关
    mahan: [['city_yuezhi', 3]], // 马韩：大木岳
    xishan: [['city_fuchun', 3], ['city_phuyen', 2]], // 西山：富春、富安
    yuenan: [['city_fuchun', 3], ['city_giadinh', 3], ['city_donghai', 2]], // 越南：富春、嘉定、洞海城
    qianhui: [['city_xingqing', 3], ['city_lingzhou', 3]], // 回民：合水、回乐
    dongzu: [['city_leigong', 3]], // 侗族：雷公山
    shengmiao: [['city_jiading', 3]], // 生苗：甲定
    buyi_d: [['city_luobo', 3]], // 布依：罗博
    shuizu: [['city_sandou', 3]], // 水族：三都
    gepids: [['city_marisia', 2], ['city_sirmium', 3]], // 格皮德：马里西亚、西尔米乌姆
    kalbids: [['city_palermo', 3]], // 卡尔比德：巴勒莫
    achaea: [['city_patras', 3], ['city_corinth', 2]], // 亚该亚同盟：帕特雷、科林斯
    aitolia: [['city_patras', 1], ['city_deerfei', 2], ['city_kefalonia', 2], ['city_apollonia_illyria', 1]], // 埃托利亚同盟：帕特雷、德尔斐、凯法利尼亚、阿波罗尼亚
    akechi: [['city_kitanosho', 3], ['city_kyoto', 2]], // 明智家：北之庄城、京都
    alans: [['city_madjar', 3]], // 阿兰部：马贾尔
    antioch_principality: [['city_antiejiya', 3]], // 安条克公国：安提俄基亚
    antonians: [['city_perusia', 2], ['city_yalishanda', 3]], // 安东尼军团：佩鲁西亚、亚历山大
    aquitani: [['city_bergerac', 2], ['city_oushi', 2], ['city_bordeaux', 2]], // 阿基坦诸部：贝热拉克、欧什、波尔多
    asai: [['city_fuwa', 3]], // 浅井家：不破关
    atropatene: [['city_phraaspa', 3], ['city_malagai', 2]], // 阿特罗帕特尼：普拉斯帕、马拉盖
    bactria: [['city_lanshi', 3]], // 巴克特里亚：蓝氏城
    baima_di: [['city_ganquanyi', 3], ['city_dangchang', 2]], // 白马氐：武都、阴平
    bastarnae: [['city_barlad', 2], ['city_baba_vida', 1]], // 巴斯塔奈部：伯尔拉德、巴巴维达
    beiyan: [['city_chaoyang', 3]], // 北燕：朝阳
    bingzhou_jun: [['city_daling', 3], ['city_yanmenguan', 1], ['city_taiyuan', 3], ['city_tongdi', 2], ['city_loufan', 2]], // 并州军：大陵、雁门关、晋阳、铜鞮、楼烦
    bobai_jun: [['city_xingqingfu2', 3], ['city_lingzhou', 2]], // 宁夏军：兴庆府、回乐
    brionne: [['city_caen', 3]], // 布里奥讷伯国：卡昂
    bukhara_sogd: [['city_bukhara', 3]], // 布哈拉国：布哈拉
    camunni: [['city_brescia', 3]], // 卡穆尼部：布里克西亚
    canlang_qiang: [['city_ganquanyi', 3], ['city_dangchang', 2], ['city_diezhou', 1]], // 参狼羌：武都、阴平、迭部
    cantabri: [['city_vellica', 3]], // 坎塔布里部：韦利卡
    chengde: [['city_zhending', 3]], // 成德军：真定
    chengdu_ying: [['city_zhaoge', 3], ['city_zhiguan', 2], ['city_anyang', 3], ['city_tianjinguan', 2], ['city_linqing', 1], ['city_duanshi', 1]], // 成都王军：朝歌、轵关、安阳、天井关、临清、端氏
    dai_chenxi: [['city_daixian', 3], ['city_feihu', 2]], // 西汉代国：灵仙、飞狐
    dayu_ho: [['city_xidu', 3], ['city_yian', 1], ['city_shenglong', 2]], // 胡朝：蓝山、义安、昇龙
    dayueshi: [['city_jinchangcheng', 3], ['city_lanshi', 3]], // 大月氏：晋昌、蓝氏城
    dingyang: [['city_ningwuguan', 3], ['city_yanmenguan', 3], ['city_wuzhousai', 2]], // 定杨：宁武关、雁门关、善无
    dongdao_zongwang: [['city_saerdulu', 3]], // 东道诸王：撒儿都鲁
    duanqi: [['city_mulingguan', 2]], // 段齐：大岘关
    east_anglia: [['city_ipswich', 3], ['city_norwich', 2]], // 东盎格利亚：伊普斯维奇、诺里奇
    emesa: [['city_emesa', 3]], // 埃梅萨王国：埃梅萨
    fanya_jun: [['city_qiaojun', 3]], // 谯城军：谯县
    fatimids: [['city_mengfeisi', 3], ['city_kailuwan', 3]], // 法蒂玛：孟菲斯、凯鲁万
    fergana_aleda: [['city_ahexikesi', 3]], // 拔汗那国：阿赫西克特
    friuli: [['city_aquileia', 3]], // 弗留利公国：阿奎莱亚
    fuliu_jun: [['city_tongguan', 3], ['city_hanguguan', 1]], // 蒲坂军：潼关、函谷关
    fusong: [['city_lishui', 2], ['city_jiuzi', 3]], // 辅宋：溧水、姑孰
    gaiwu_jun: [['city_jinsuoguan', 3]], // 杏城义军：金锁关
    guanzhong_jun: [['city_lanzhou', 3], ['city_longxi', 2], ['city_tongguan', 2]], // 关中联军：皋兰、襄武、潼关
    gwynedd: [['city_kanafeng', 3]], // 圭内斯王国：卡那封
    hafsids: [['city_jiataji', 3], ['city_cirta', 2], ['city_ruspina', 1]], // 哈夫斯苏丹国：迦太基、奇尔塔、鲁斯皮纳
    hanning: [['city_lueyang', 3], ['city_hanzhong', 3]], // 汉宁：略阳、南郑
    hansong: [['city_shunchang', 3]], // 韩宋：顺昌
    hatra: [['city_hatra', 3]], // 哈特拉王国：哈特拉
    hejian_yong: [['city_weinan', 3], ['city_hejian', 3], ['city_changan', 2]], // 河间王军：渭南、乐成、长安
    helin_hanting: [['city_karakorum', 3]], // 和林汗庭：哈拉和林
    henghai: [['city_qingchi', 3], ['city_pingyuan', 2], ['city_jingzhou2', 1]], // 横海军：清池、平原城、蓨城
    hou_liang_lv: [['city_wuwei', 3], ['city_fanhe', 2]], // 后凉：姑臧、番禾
    hou_shu: [['city_chengdu', 3], ['city_zizhou_d', 2], ['city_jianmenguan', 1], ['city_linqiong', 2], ['city_leshan', 2]], // 后蜀：成都、梓州、剑门关、临邛、乐山
    huainan: [['city_liuxian', 3]], // 淮南国：六安
    jacquerie: [['city_beauvais', 3]], // 扎克雷义军：博韦
    jieyan: [['city_beijing', 3], ['city_hejian', 3], ['city_qingchi', 2], ['city_juyongguan', 1], ['city_piaoyujin', 2], ['city_shicheng_hb', 1]], // 刘燕：北京、乐成、清池、居庸关、漂渝津、石城
    jinzhun_jun: [['city_linfen', 3]], // 平阳汉军：临汾
    juthungi: [['city_aogesibao', 2], ['city_niulunbao', 1]], // 尤图恩吉部：奥格斯堡、纽伦堡
    kakuyids: [['city_yisifahan', 3], ['city_kashan_iran', 1]], // 卡库伊德：伊斯法罕、卡尚
    kangju: [['city_shymkent', 2], ['city_sailan', 2], ['city_tashkent', 2]], // 康居国：赛兰、讹答剌、柘折城
    lezhe: [['city_antiwali', 2], ['city_dyrrachium', 2]], // 莱什同盟：安提瓦里、迪拉基乌姆
    liberators: [['city_anfeibolisi', 3]], // 共和派：安菲波利斯
    liege: [['city_namur', 2], ['city_yachen', 2]], // 列日公社：那慕尔、亚琛
    lihuaiguang_jun: [['city_tongguan', 3], ['city_shayuan', 2], ['city_fushi', 2], ['city_yongle', 1]], // 朔方军：潼关、同州、肤施、永乐城
    lishouzhen_jun: [['city_tongguan', 3], ['city_xiayangdu', 1], ['city_hedong', 2]], // 河中军：潼关、龙门、安邑
    liu_qi: [['city_licheng', 3], ['city_daming', 3], ['city_dongping', 2]], // 刘齐：历下、大名、东平
    liugubu: [['city_wuwei', 3], ['city_chiwubao', 2], ['city_fanhe', 2]], // 西凉六谷部：姑臧、赤乌堡、番禾
    liuyong_liang: [['city_yucheng', 3], ['city_shangqiu', 3]], // 睢阳梁国：虞城、商丘
    lorraine: [['city_nancy', 3]], // 洛林公国：南锡
    lulong: [['city_feiru', 3], ['city_lulong_pass', 2], ['city_beijing', 2]], // 卢龙军：肥如、卢龙塞、北京
    luomen_tubo: [['city_longxi', 3], ['city_tianshui', 2]], // 洛门吐蕃军：襄武、天水
    malatya: [['city_melitene', 3]], // 马拉蒂亚：马拉蒂亚
    murong_ren: [['city_pingguo', 3]], // 平郭军：平郭
    nan_xiongnu: [['city_meiji', 3], ['city_lishi', 3]], // 南匈奴：美稷、离石
    nikan_wailan: [['city_salhu', 3]], // 图伦尼堪部：萨尔浒
    nizari: [['city_alamut', 3]], // 木剌夷国：阿剌模忒
    normandy: [['city_rouen', 3]], // 诺曼底公国：鲁昂
    numidia: [['city_cirta', 3], ['city_xibo', 2]], // 努米底亚王国：奇尔塔、希波
    ogedei: [['city_emil', 3], ['city_tacheng', 2]], // 窝阔台汗国：也迷里、塔城
    pannonii: [['city_sirmium', 2], ['city_osijek', 1], ['city_belgrade', 2]], // 潘诺尼亚诸部：西尔米乌姆、奥西耶克、贝尔格莱德
    paulicians: [['city_tephrike', 3]], // 保罗派公社：特夫里克
    pinglu_wang: [['city_wudingzhou', 3], ['city_mulingguan', 1]], // 平卢军：乐安、大岘关
    pompeians: [['city_brundisium', 2], ['city_dyrrachium', 3], ['city_ruspina', 2], ['city_cordoba', 2]], // 庞培军团：布林迪西、迪拉基乌姆、鲁斯皮纳、科尔多瓦
    qi_li: [['city_qishan', 3], ['city_longzhou', 2], ['city_dasanguan', 2]], // 岐国：岐山、汧源、大散关
    qiaoshu: [['city_mianyang', 3], ['city_chengdu', 3]], // 谯蜀：涪城、成都
    qiedong_qiang: [['city_xiaoguan', 2], ['city_anding', 2]], // 且冻羌：萧关、安定
    qiwanyian_jun: [['city_fengtian', 3], ['city_qishan', 2], ['city_longzhou', 1]], // 关中氐羌军：奉天、岐山、汧源
    raeti: [['city_clavenna', 3], ['city_brenner_pass', 2]], // 雷蒂亚诸部：克拉文纳、布雷诺隘
    ricimer_jun: [['city_piacenza', 3], ['city_milan', 2]], // 米兰军：普拉森提亚、米兰
    shifa_rouran: [['city_hanhai', 2], ['city_karakorum', 2]], // 漠北示发部：瀚海、哈拉和林
    shilang_jun: [['city_luoyang', 3], ['city_lushi', 1], ['city_guangchengguan', 2]], // 洛阳军：洛阳、陆浑关、广成关
    shuman_guo: [['city_shuman', 3]], // 舒曼国：舒曼
    shuoning: [['city_tianshui', 3], ['city_longcheng', 3]], // 朔宁：天水、陇城
    sicambri: [['city_vetera', 2], ['city_kelong', 1]], // 西坎布里部：维特拉、科隆
    songjiang_jun: [['city_dongping', 3], ['city_juye', 3]], // 梁山义军：东平、巨野
    sunen_jun: [['city_zhoushan', 3], ['city_taizhou_zj', 2]], // 五斗米道军：舟山、临海
    tbilisi_emirate: [['city_dibilisi', 3], ['city_barda', 1]], // 第比利斯：第比利斯、巴尔达
    tirmidh_musa: [['city_tamid', 3]], // 怛蜜军：怛蜜
    tongma: [['city_luze', 3]], // 铜马义军：陆泽
    vaccaei: [['city_intercatia', 3], ['city_salamanca', 2]], // 瓦凯伊部：因泰尔卡蒂亚、萨拉曼卡
    veleti: [['city_wolgast', 3]], // 维莱蒂联盟：沃尔加斯特
    wagang: [['city_hulaoguan', 3], ['city_puyang', 3], ['city_zhaoge', 2]], // 瓦岗军：虎牢关、濮阳、朝歌
    wang_zheng: [['city_luoyang', 3], ['city_hulaoguan', 2]], // 王郑：洛阳、虎牢关
    wanglang_han: [['city_handan', 3], ['city_fangzi', 2], ['city_liyang', 2]], // 赵汉：邯郸、房子、巨鹿
    wuping: [['city_wuling', 3]], // 武平军：常德
    xiangzhou_jun: [['city_anyang', 3], ['city_linqing', 2], ['city_duanshi', 1], ['city_liaozhou', 1]], // 相州军：安阳、临清、端氏、辽州
    xingguo_jun: [['city_guankou', 3]], // 兴国军：灌口
    xue_qin: [['city_zhedi', 2], ['city_lanzhou', 3], ['city_tianshui', 2]], // 薛秦：真宁、皋兰、天水
    xuzhou_hongjin: [['city_pengcheng', 3], ['city_huling', 2], ['city_qixuzhou', 1]], // 徐州红巾军：彭城、胡陵、薛城
    yan_luwan: [['city_juyongguan', 2], ['city_beijing', 3]], // 汉燕：居庸关、北京
    yan_pengchong: [['city_gubeikou', 3]], // 渔阳军：古北口
    yangxuangan_jun: [['city_zhaoge', 3], ['city_huojia', 2], ['city_linqing', 2], ['city_tianjinguan', 1], ['city_duanshi', 1]], // 黎阳军：朝歌、获嘉、临清、天井关、端氏
    yichang: [['city_qingchi', 3], ['city_pingyuan', 2], ['city_wenan', 1], ['city_piaoyujin', 2], ['city_qingshiguan', 1]], // 义昌军：清池、平原城、文安、漂渝津、青石关
    yiwu_jun: [['city_zhongshan', 3], ['city_zijingguan', 2], ['city_baoding', 1], ['city_daomaguan', 2]], // 义武军：中山、紫荆关、保定、倒马关
    yongxiebu: [['city_changzhou_nm', 2], ['city_xinghe', 2], ['city_yingchang', 2], ['city_guihua', 1]], // 永谢布部：昌州、兴和城、应昌、归化城
    yuwen_xu: [['city_liaocheng', 3], ['city_daming', 3], ['city_yangzhou', 2]], // 宇文许：聊城、大名、广陵
    zhaiwei: [['city_mianchi', 3], ['city_zhaoge', 2]], // 翟魏：渑池、朝歌
    zhangfeng_jun: [['city_fanyang', 3], ['city_feihu', 1], ['city_piaoyujin', 1]], // 涿郡军：范阳、飞狐、漂渝津
    zhao_yi: [['city_shangdang', 3]], // 昭义军：长子
    zhaowang_lun: [['city_zhiguan', 3], ['city_fangzi', 3]], // 赵王军：轵关、房子
    zhong_qiang: [['city_lintao', 2], ['city_maqu', 2]], // 钟羌：狄道、玛曲
    zhongjia: [['city_shouxian', 3]], // 仲家：寿春
    ziqing: [['city_dongping', 3], ['city_linzi', 2], ['city_qingshiguan', 2], ['city_boyang', 2]], // 淄青军：东平、临淄、青石关、奉高
    zirids: [['city_aerjier', 3], ['city_kailuwan', 3]], // 齐里埃米尔国：阿尔及尔、凯鲁万
    maoyi: [['city_honolulu', 3]], // 茂宜王国：火奴鲁鲁
    saadi_sultanate: [['city_malajiashen', 3]], // 萨阿德苏丹国：马拉喀什
    morea_despotate: [['city_sparta', 3], ['city_patras', 2], ['city_pylos', 1], ['city_ikaria', 1]], // 摩里亚专制国：斯巴达、帕特雷、皮洛斯、伊卡里亚
    thessalonica_kingdom: [['city_salonica', 2], ['city_aolinsuosi', 1], ['city_dion', 1], ['city_skiathos', 1]], // 塞萨洛尼基：佩拉、奥林索斯、迪翁、斯基亚索斯
    khokhar: [['city_gujranwala', 2], ['city_atuoke', 1]], // 科卡尔部：古杰兰瓦拉、阿托克
    suiones: [['city_wupusala', 3]], // 斯维阿部：乌普萨拉
    xifalanji: [['city_lansi', 2], ['city_bali', 3]], // 西法兰克：兰斯、巴黎
    dongfalanji: [['city_leigensibao', 3], ['city_wurzburg', 1], ['city_passau', 2]], // 东法兰克：雷根斯堡、维尔茨堡、帕绍
    shensheng: [['city_yachen', 3], ['city_magedebao', 3]], // 神圣罗马：亚琛、马格德堡
    nanping: [['city_ying', 3], ['city_yiling', 2], ['city_guizhou_hb', 2]], // 南平：江陵、夷陵、归州
    dachanghe: [['city_dali_city', 3]], // 大长和：羊苴咩
    taifa_sevilla: [['city_seville', 3]], // 塞维利亚泰法：塞维利亚
    taifa_zaragoza: [['city_zaragoza', 3]], // 萨拉戈萨泰法：萨拉戈萨
    cai_guo: [['city_chenjun', 3], ['city_xuanhu', 2]], // 蔡国：新蔡、悬瓠
    cao_guo: [['city_dingtao', 3]], // 曹国：定陶
    buyang_jun: [['city_yongzhou_hn', 3], ['city_changsha', 3]], // 长沙零陵义军：泉陵、长沙
    chen_gui: [['city_huaiyang', 3]], // 妫陈：宛丘
    chenjing_jun: [['city_yongqiu', 3]], // 陈留义军：雍丘
    dai_chenyu: [['city_daixian', 3], ['city_eyu', 2]], // 西楚代国：灵仙、阏与
    dali_rong: [['city_shayuan', 3]], // 大荔戎：同州
    dengfeng_jun: [['city_xinye', 3], ['city_nanyang', 3]], // 淯阳军：新野、宛城
    fan_shi: [['city_linqiu', 3], ['city_zhaoge', 3]], // 范氏：廪丘、朝歌
    hulan_jun: [['city_guiyang', 3]], // 桂阳义军：桂阳
    gumo: [['city_bohuancheng', 3]], // 姑墨：拨换城
    lianglong_jun: [['city_hepu', 3]], // 交趾义军：海门
    zhangying_jun: [['city_hailing', 3], ['city_sana', 2]], // 广陵义军：海陵、三阿
    jiaozhi_yijun: [['city_shenglong', 3], ['city_qinzhan', 1], ['city_hoabinh', 1]], // 交趾军：昇龙、芹站、和平
    jiuzhen_yijun: [['city_xidu', 3], ['city_hoalu', 2], ['city_yian', 2], ['city_hoabinh', 1]], // 九真义军：蓝山、华闾、义安、和平
    zhuda_jun: [['city_xidu', 3], ['city_yian', 2]], // 居风义军：蓝山、义安
    ju_guo: [['city_ju', 3], ['city_jiaoxi', 3]], // 莒国：莒城、黔陬
    xuchang_yijun: [['city_qingyuan_zj', 3], ['city_kuaiji', 2]], // 会稽义军：宁波、会稽
    lizhong_man: [['city_cili', 3], ['city_wuling', 1]], // 澧中蛮：慈利、常德
    lufang_han: [['city_chilechuan', 3], ['city_linrong', 2]], // 卢芳汉：九原、临戎
    pangmeng_jun: [['city_dongping', 3], ['city_pengcheng', 1], ['city_qixuzhou', 2], ['city_boyang', 1]], // 东平军：东平、彭城、薛城、奉高
    qi_guo_chunqiu: [['city_weifang', 3]], // 杞国：潍坊
    qinfeng_chu: [['city_xiangyang', 3], ['city_shicheng', 2]], // 楚黎：襄阳、郊郢
    suling_jun: [['city_juye', 3]], // 山阳铁官徒：巨野
    tan_guo: [['city_tancheng', 3]], // 郯国：郯城
    wuzhong: [['city_wuzhong', 3]], // 无终：无终
    yizhou_yi: [['city_tuodongcheng', 3], ['city_weichu', 2], ['city_tonghai', 2]], // 益州诸夷：滇池、威楚、通海城
    zhao_liusui: [['city_handan', 3], ['city_zhending', 2], ['city_jingxingguan', 2], ['city_fangzi', 2]], // 西汉赵国：邯郸、真定、井陉关、房子
    zhenggong_jun: [['city_mianzhuguan', 3], ['city_zizhou_d', 2]], // 广汉山君义军：鹿头关、梓州
    zhonghang_shi: [['city_zhaoge', 3], ['city_fangzi', 2], ['city_luze', 2], ['city_liaozhou', 2], ['city_linqing', 1]], // 中行氏：朝歌、房子、陆泽、辽州、临清
};
