/** 只作领地、不作首都的据点：史上归过这家，表里和武将驻地都没列到的 */
export const MELEE_FACTION_LANDS: Readonly<Record<string, readonly string[]>> = {
    xila: ['city_skyros', 'city_thasos', 'city_melos'], // 雅典：斯库罗斯、萨索斯、米洛斯
    luoma_diguo: ['city_vellica'], // 罗马帝国：韦利卡，奥古斯都征坎塔布里
};

/**
 * 本国在乱斗里不分到的海外据点。🔴 [2026-12-29 主人令「本土的和海外的分开……其他势力也是」]
 * 史上由本国直辖过，所以历年归属表照写；乱斗开局不看年份，不排除就会又把海外的城分给本土。
 */
export const MELEE_HOMELAND_SKIPS: Readonly<Record<string, readonly string[]>> = {
    dabuliedian: ['city_mauritius', 'city_kelunpo', 'city_jiale', 'city_cape_town', 'city_sainthelena'],
    bobang: ['city_mauritius', 'city_giadinh'],
    nidelan: ['city_elmina'],
    xibanya: ['city_xiuta'],
};

/**
 * 乱斗登场据点候选：每家势力史上的首都、起家地、据守过的地方。每局先回关系最近的一档（国都或起家地），都被别家占了才去其余的，见 events/meleeSeating.ts。
 * 一家势力有多座相关据点；只有孤岛、荒漠一类附近没有别的相关据点的才只列一座。
 * 🔴 [2026-12-28 主人「应该是一个势力有多个相关据点」] 只有一座的会把那座城占死，别家永远轮不到。
 * 数字＝与据点的关系：3 起家地或国都，2 据守过，1 邻近。
 * 依据与出处见 docs/02-design/乱斗模式方案-2026-12-27.md。表里没有的势力，用它武将的老家。
 */
export const MELEE_FACTION_SEATS: Readonly<Record<string, ReadonlyArray<readonly [cityId: string, bond: 1 | 2 | 3]>>> = {
    sumuroyi: [['city_palapag', 3], ['city_cebu', 2]], // 米沙鄢人：帕拉帕格、宿务
    xiwasi: [['city_sivas', 3], ['city_mazaka', 3], ['city_amaxiya', 2], ['city_erzincan', 2]], // 埃雷特纳：锡瓦斯、凯撒利亚马扎卡、阿马西亚、埃尔津詹
    mengguqieke: [['city_erzincan', 3], ['city_tephrike', 2]], // 门古切克：埃尔津詹、特夫里克
    hulumusi: [['city_hormuz', 3], ['city_kamanniya', 1]], // 忽鲁谟斯：霍尔木兹、卡曼尼亚
    bonape: [['city_nanmadol', 3]], // 波纳佩：南马都尔
    bolinixiya: [['city_tahiti', 3]], // 塔希提：大溪地
    xiaweiyi: [['city_lahaina', 3], ['city_honolulu', 3]], // 夏威夷王国：拉海纳、火奴鲁鲁
    latin_empire: [['city_junshitandingbao', 3], ['city_arcadiopolis', 2], ['city_perinthus', 3]], // 拉丁帝国：君士坦丁堡、阿卡迪奥波利斯、佩林索斯；佩林索斯归拉丁帝国
    anjou: [['city_naples', 3], ['city_masailiya', 2]], // 安茹：那不勒斯、马西利亚
    pisa: [['city_pisa', 3], ['city_cagliari', 2]], // 比萨共和国：比萨、卡利亚里
    chalkidike: [['city_aolinsuosi', 3]], // 卡尔基季基同盟：奥林索斯
    naxos: [['city_chimarros', 3], ['city_tiluo', 2]], // 纳克索斯：希马鲁塔、提洛
    phokis: [['city_deerfei', 3]], // 福基斯：德尔斐
    etruria: [['city_bologna', 2], ['city_perusia', 3]], // 伊特鲁里亚：博诺尼亚、佩鲁西亚
    wuguobu: [['city_wuguo', 3], ['city_pennuli', 2], ['city_lahasusu', 1]], // 五国部：五国城、盆奴里、拉哈苏苏
    jienei: [['city_jienei', 3]], // 杰内：杰内城
    kaabu: [['city_juffure', 3]], // 卡布：朱富雷（冈比亚河口，近处没有别的相关据点）
    kano: [['city_kano', 3]], // 卡诺王国：卡诺
    zazzau: [['city_zaria', 3]], // 扎扎乌：扎里亚
    bornu: [['city_ngazargamu', 3]], // 博尔努：恩加扎加穆
    ayier: [['city_agadez', 3]], // 阿伊尔：阿加德兹
    banbala: [['city_segou', 3]], // 班巴拉：塞古
    balti: [['city_puticheng', 3], ['city_nieduo', 2], ['city_kajier', 2], ['city_leh', 2]], // 巴尔蒂：菩提营、孽多、喀吉尔、列城
    zhenghe_yijun: [['city_zhenghe', 3], ['city_jianning', 2], ['city_chongan', 2]], // 头陀军：政和、建宁、崇安
    cueva: [['city_comagre', 3], ['city_banama', 2]], // 库埃瓦：科马格雷、巴拿马
    desheng: [['city_yunyang', 3], ['city_fangling', 3]], // 荆襄义军：郧阳、房陵
    zhangchu: [['city_xucheng', 3], ['city_huaiyang', 2]], // 张楚：符离、宛丘
    kilwa: [['city_kilwa', 3]], // 基尔瓦苏丹国：基尔瓦
    mombasa: [['city_mombasa', 3], ['city_malindi', 1]], // 蒙巴萨苏丹国：蒙巴萨、马林迪
    mogadishu: [['city_mogadishu', 3]], // 摩加迪沙：摩加迪沙
    aquidan: [['city_bordeaux', 3], ['city_bergerac', 2], ['city_limoges', 2], ['city_saint_jean_dangely', 2], ['city_oushi', 2]], // 阿奎丹：波尔多、贝热拉克、利摩日、圣让当热利、欧什
    malindi: [['city_malindi', 3], ['city_mombasa', 2]], // 马林迪苏丹国：马林迪、蒙巴萨
    zuraid: [['city_aden', 3]], // 祖拉伊德：亚丁
    pattani: [['city_pattani', 3], ['city_kedah', 1]], // 北大年：北大年、吉打
    ayinu_ezo: [['city_moyoro', 3]], // 阿伊努：莫约罗
    yiluokui: [['city_onondaga', 3], ['city_newamsterdam', 1]], // 易洛魁联盟：奥农多加、新阿姆斯特丹
    qimu: [['city_chanchan', 3], ['city_piura', 2], ['city_tumbes', 2], ['city_lima', 2]], // 奇穆：昌昌、皮乌拉、通贝斯、利马
    tuotuonake: [['city_veracruz', 3]], // 托托纳克：韦拉克鲁斯
    talasike: [['city_tzintzuntzan', 3]], // 塔拉斯科：钦聪灿
    tailuona: [['city_teyuna', 3]], // 泰罗纳：特尤纳
    teweierqie: [['city_sanjulian', 3], ['city_felipe', 2]], // 特维尔切：圣胡利安港、菲利普王城
    manzheboyi: [['city_teluowulan', 3]], // 满者伯夷：特罗武兰
    zhelouqi: [['city_ajiemier', 3], ['city_deli', 2], ['city_bathinda', 2]], // 乔汉：阿杰梅尔、德里、巴廷达
    suosuo: [['city_kangaba', 2], ['city_kumubi', 2], ['city_niani', 1]], // 索索：康加巴、库姆比萨利赫、尼亚尼（苏曼古鲁征服曼丁诸部）
    ghana_diguo: [['city_kumubi', 3], ['city_kangaba', 1]], // 加纳帝国：库姆比萨利赫、康加巴（曼丁地方十二世纪前统属加纳）
    antiaokegongguo: [['city_niniwei', 3], ['city_alepo', 3], ['city_latajiya', 1], ['city_singara', 2]], // 赞吉：尼尼微、阿勒颇、拉塔基亚、辛加拉
    saimien: [['city_saimien', 3], ['city_fasil_fort', 2]], // 塞米恩：塞米恩、法西尔堡
    kaliya: [['city_halikanasu', 3], ['city_kaunos', 2], ['city_rhodes', 2]], // 卡里亚：哈利卡纳苏斯、考诺斯、罗得城
    aqimeinide: [['city_bosibolisi', 3], ['city_susa', 3], ['city_hamadan', 3], ['city_babilun', 3]], // 阿契美尼德：波斯波利斯、苏萨、哈马丹、巴比伦
    adiyabeina: [['city_aerbeila', 3], ['city_niniwei', 2], ['city_yashucheng', 2], ['city_bezabde', 1]], // 阿迪亚贝纳：阿尔贝拉、尼尼微、亚述城、贝扎布德
    kuman_oleshky: [['city_oleshky', 3], ['city_saksin', 2]], // 库曼：奥列什基、萨克辛
    kelimiya_han: [['city_heersongniesi', 3], ['city_oleshky', 1]], // 克里米亚汗国：赫尔松涅斯、奥列什基
    tamoyue: [['city_kabufoliwu', 2], ['city_guanabara', 2]], // 塔莫约：卡布弗里乌、瓜纳巴拉
    bogendi_wangguo: [['city_geneva', 3]], // 勃艮第王国：日内瓦
    bogendigongguo: [['city_dijon', 3], ['city_bruges', 2], ['city_bulusaier', 2], ['city_lier', 2], ['city_mengteluo', 2]], // 勃艮第公国：第戎、布鲁日、布鲁塞尔、里尔、蒙特罗
    amaniyake: [['city_oushi', 3]], // 阿马尼亚克：欧什
    weiershigongguo: [['city_buyiersi', 3]], // 威尔士公国：布伊尔斯
    taimier: [['city_mumbai', 2], ['city_jinqi', 2]], // 马拉塔：孟买、金奇
    boootiya: [['city_thebes', 3], ['city_deerfei', 2]], // 底比斯：底比斯、德尔斐
    kelite: [['city_venice', 3], ['city_knossos', 2]], // 威尼斯共和国：威尼斯、干地亚要塞
    leangongguo: [['city_salamanca', 2], ['city_la_mota', 2], ['city_intercatia', 2], ['city_merida', 2]], // 莱昂：萨拉曼卡、拉莫塔堡、因泰尔卡蒂亚、梅里达
    xixiliwangguo: [['city_meierfei', 3], ['city_messina', 2], ['city_palermo', 3]], // 西西里：梅尔菲、梅西纳、巴勒莫
    yipilusi: [['city_anbulajiya', 3], ['city_kefu', 2], ['city_talanduo', 2], ['city_pelina', 1]], // 伊庇鲁斯：安布拉基亚、科孚、塔兰托、佩利纳
    barakzai_afghan: [['city_gaofu', 3], ['city_dinggucheng', 2], ['city_jiaseni', 2], ['city_kandaha', 3], ['city_baishawa', 2]], // 巴拉克宰：喀布尔、难揭、哥疾宁、坎大哈、白沙瓦
    zand_dynasty: [['city_kangavar', 2], ['city_yisifahan', 3], ['city_bosibolisi', 3], ['city_bashila', 2]], // 赞德：坎加瓦尔、伊斯法罕、波斯波利斯、巴士拉
    aq_qoyunlu: [['city_amida', 3], ['city_dabulishi', 3]], // 白羊土库曼：阿米达、大不里士
    kelite_amier: [['city_knossos', 3]], // 克里特：干地亚要塞
    tahirid: [['city_nishabuer', 3], ['city_merv', 3], ['city_helate_city', 2], ['city_tusi', 1]], // 塔希尔：尼沙布尔、木鹿、赫拉特、图斯
    huanchu: [['city_jiuzi', 3], ['city_ying', 3]], // 桓楚：姑孰、江陵
    gallic_empire: [['city_teerier', 3], ['city_kelong', 3], ['city_meiyinci', 2]], // 高卢帝国：特里尔、科隆、美因茨
    zhongshan: [['city_zhongshan', 3], ['city_zhending', 2]], // 中山国：中山、真定
    corcyra: [['city_kefu', 3], ['city_dyrrachium', 3], ['city_apollonia_illyria', 2]], // 科西拉：科孚、迪拉基乌姆、阿波罗尼亚
    argos: [['city_mantinea', 2], ['city_corinth', 2], ['city_lemnos', 1]], // 阿尔戈斯：曼丁尼亚、科林斯、莱姆诺斯
    arcadia: [['city_aolinpiya', 2], ['city_mantinea', 3], ['city_zakynthos', 1]], // 阿卡迪亚同盟：奥林匹亚、曼丁尼亚、扎金索斯
    plataea: [['city_torone', 2], ['city_thebes', 2]], // 普拉提亚：托罗尼、底比斯
    paeonia: [['city_skopje', 2], ['city_uscana', 1], ['city_anfeibolisi', 1]], // 佩奥尼亚：斯科普里、乌斯卡纳、安菲波利斯
    messenia: [['city_pylos', 3]], // 美塞尼亚：皮洛斯
    rhodes: [['city_rhodes', 3], ['city_kaunos', 2], ['city_xanthos', 2], ['city_phaselis', 3]], // 罗得：罗得城、考诺斯、克桑托斯、法塞利斯
    linhu: [['city_meiji', 3], ['city_dongshengzhou', 2], ['city_piantouguan', 2]], // 林胡：美稷、增山、偏头关
    chalcis: [['city_kalisituosi', 2], ['city_skiathos', 1], ['city_thebes', 1]], // 卡尔基斯：卡里斯托斯、斯基亚索斯、底比斯
    methone: [['city_dion', 3]], // 梅托涅：迪翁
    epidaurus: [['city_corinth', 2], ['city_kythnos', 1]], // 埃皮道鲁斯：科林斯、基斯诺斯
    lycia: [['city_xanthos', 3]], // 吕基亚：克桑托斯
    dolopes: [['city_skyros', 3]], // 多洛佩斯：斯库罗斯
    thasos: [['city_thasos', 3]], // 萨索斯：萨索斯
    melos: [['city_melos', 3]], // 米洛斯：米洛斯
    arelat: [['city_lausanne', 3], ['city_geneva', 2]], // 上勃艮第王国：洛桑、日内瓦
    scaliger: [['city_verona', 3], ['city_brescia', 2], ['city_trento', 1]], // 斯卡利杰里：维罗纳、布里克西亚、特里登图姆
    baojialiya2: [['city_teernuowo', 3]], // 保加利亚第二帝国：特尔诺沃
    luoma_gongheguo: [['city_luoma', 3]], // 罗马共和国：罗马
    guge: [['city_zhaburang2', 3], ['city_qionglong', 2], ['city_gadake', 2], ['city_rituzong', 2], ['city_mapangyongcuo', 1]], // 古格：札布让、穹窿银、噶大克、日土宗、玛旁雍错
    thonburi: [['city_tunwuli', 3], ['city_rayong', 3], ['city_chanthaburi', 3], ['city_chonburi', 2]], // 吞武里王国：吞武里、罗勇、尖竹汶、春武里
    buyid: [['city_leiyi', 3], ['city_yisifahan', 2], ['city_feiluzhabade', 2]], // 白益埃米尔国：雷伊、伊斯法罕、菲鲁扎巴德
    beiliao: [['city_beijing', 3], ['city_juyongguan', 2], ['city_gubeikou', 1], ['city_xuanhua', 3], ['city_zijingguan', 1]], // 北辽：北京、居庸关、古北口、宣化、紫荆关；宣化即归化州
    xiliao: [['city_suiye', 3]], // 西辽：碎叶
    dongliao: [['city_xianping', 3], ['city_liaoyang', 3], ['city_shenyang', 1], ['city_wugucheng', 1]], // 东辽：咸平、襄平、沈阳、乌骨城
    ganzhou_huihu: [['city_zhangye', 3], ['city_jianshuijinguan', 1]], // 甘州回鹘：张掖、肩水金关
    gaochang_huihu: [['city_gaochangcheng', 3], ['city_bieshibali', 3], ['city_yanqi', 2], ['city_yiluolucheng', 2], ['city_hamiwei', 1]], // 高昌回鹘：高昌、务涂城、员渠城、伊逻卢、哈密卫
    houli: [['city_xidu', 3], ['city_shenglong', 3], ['city_yian', 2], ['city_qinzhan', 2]], // 后黎：蓝山、昇龙、义安、芹站
    jiangqi: [['city_linzi', 3]], // 姜齐：临淄
    zhunge: [['city_dzungar_basin', 3], ['city_yili', 3], ['city_kobdo', 3]], // 准噶尔：和博克、固尔札、科布多
    hou_womaya: [['city_cordoba', 3]], // 后倭马亚：科尔多瓦
    hasmonean: [['city_yelusaleng', 3], ['city_jiasa', 2]], // 哈斯蒙尼王国：耶路撒冷、加沙
    gu_aiji: [['city_wasaite', 3]], // 埃及新王国：瓦塞特
    aiji_guwangguo: [['city_mengfeisi', 3], ['city_aswan', 2]], // 埃及古王国：孟菲斯、阿斯旺
    kotte: [['city_jiale', 3], ['city_kelunpo', 3]], // 科特王国：加勒、科伦坡
    jiangnan_yijun: [['city_wuzhou', 3]], // 江南义军：金华
    mytilene: [['city_mytilene', 3]], // 米蒂利尼：米蒂利尼
    mantinea: [['city_mantinea', 3]], // 曼丁尼亚：曼丁尼亚
    kesaiya: [['city_kermanshah', 2], ['city_kangavar', 2]], // 科塞亚：克尔曼沙赫、坎加瓦尔
    malli: [['city_malisi', 3]], // 马利：马里斯
    aizu_ashina: [['city_tsuruga', 3]], // 芦名家：鹤之城
    jingzhou: [['city_xiangyang', 3], ['city_ying', 2]], // 荆州军：襄阳、江陵
    corinth: [['city_corinth', 3], ['city_kefu', 2], ['city_anbulajiya', 2]], // 科林斯：科林斯、科孚、安布拉基亚
    lagoniya: [['city_sparta', 3]], // 斯巴达：斯巴达
    maqidun: [['city_dion', 2], ['city_salonica', 3], ['city_anfeibolisi', 2]], // 马其顿：迪翁、佩拉、安菲波利斯
    sesali: [['city_pelina', 3], ['city_deerfei', 2]], // 色萨利：佩利纳、德尔斐
    lagusa: [['city_salona', 3], ['city_ragusa', 2], ['city_kljuc', 1]], // 达尔马提亚：萨洛纳、拉古萨、克柳奇
    meikelunbao: [['city_rostock', 3]], // 文德：罗斯托克
    didi: [['city_bruges', 3], ['city_lier', 3], ['city_calais', 2], ['city_amiens', 3]], // 佛兰德：布鲁日、里尔、加莱、亚眠；亚眠曾归佛兰德伯爵
    yidelisi: [['city_feisi', 3], ['city_danjier', 2], ['city_teleimusen', 2]], // 摩洛哥：非斯、丹吉尔、特莱姆森
    malin: [['city_feisi', 3], ['city_danjier', 2]], // 马林苏丹国：非斯、丹吉尔
    baojialiya: [['city_puleisilafu', 3], ['city_sofia', 2], ['city_skopje', 2]], // 多瑙保加利亚：普雷斯拉夫、索非亚、斯科普里
    baizanting: [['city_junshitandingbao', 3], ['city_nixiya', 3]], // 拜占庭：君士坦丁堡、尼凯亚
    bosiniya: [['city_sarajevo', 3], ['city_kljuc', 2]], // 波斯尼亚：萨拉热窝、克柳奇
    mulabite: [['city_malajiashen', 3], ['city_taghaza', 2]], // 穆拉比特：马拉喀什、塔加扎
    womaya: [['city_damasikusi', 3], ['city_aidesa', 3], ['city_wasit', 2]], // 倭马亚：大马士革、埃德萨、瓦西特
    zhayan: [['city_teleimusen', 3], ['city_aerjier', 2]], // 扎亚尼德：特莱姆森、阿尔及尔
    awraba: [['city_khenchela', 3], ['city_kailuwan', 2], ['city_cirta', 1]], // 奥雷巴：肯切拉、凯鲁万、奇尔塔
    hamade: [['city_bujiaya', 3], ['city_cirta', 2], ['city_aerjier', 2]], // 哈马德苏丹国：布佳亚、奇尔塔、阿尔及尔
    libiya: [['city_deliboli', 3]], // 利比亚：的黎波里
    buni: [['city_jiataji', 3], ['city_jiadisi', 2]], // 迦太基：迦太基、加的斯
    wangdaer: [['city_xibo', 3], ['city_jiataji', 3]], // 汪达尔：希波、迦太基
    aguelabu: [['city_kailuwan', 3], ['city_lilybaeum', 2]], // 阿格拉布：凯鲁万、利利拜乌姆
    jileinaijia: [['city_banjiaxi', 3]], // 昔兰尼：班加西
    maixiya: [['city_oxford', 3], ['city_lundun', 2], ['city_lincoln', 2], ['city_stamford', 2], ['city_geluosite', 2]], // 麦西亚：牛津、伦敦、林肯、斯坦福、格洛斯特
    nidelan: [['city_hague', 3], ['city_amsterdam', 3]], // 荷兰：海牙、阿姆斯特丹
    pomeilaniya: [['city_shiqieqing', 3], ['city_wolgast', 3]], // 波美拉尼亚：什切青、沃尔加斯特
    talanduo: [['city_talanduo', 3], ['city_brundisium', 1]], // 塔兰托：塔兰托、布林迪西
    safuyi: [['city_shangbeili', 3], ['city_turin', 3]], // 萨伏伊：尚贝里、都灵
    jiatailuoniya: [['city_barcelona', 3], ['city_biliniusi_pass', 2]], // 加泰罗尼亚：巴塞罗那、比利牛斯隘
    muwaxide: [['city_labate', 3], ['city_malajiashen', 3], ['city_seville', 3], ['city_feisi', 2], ['city_xiuta', 2]], // 穆瓦希德：拉巴特、马拉喀什、塞维利亚、非斯、休达
    nasier: [['city_granada', 3], ['city_obulco', 2], ['city_xiuta', 2]], // 格拉纳达：格拉纳达、奥布尔科、休达
    seleisi: [['city_seuthopolis', 3], ['city_plovdiv', 2], ['city_kabyle', 2]], // 色雷斯：塞乌托波利、普罗夫迪夫、卡比莱
    pufaerci: [['city_heidelberg', 3]], // 普法尔茨：海德堡
    wei_guo: [['city_zhaoge', 3], ['city_puyang', 3]], // 卫国：朝歌、濮阳
    gija_joseon: [['city_pyongyang', 3], ['city_longwan', 3], ['city_liaoyang', 1]], // 箕氏朝鲜：平壤、龙湾、襄平
    hansa: [['city_lubeck', 3], ['city_hamburg', 2]], // 汉萨：吕贝克、汉堡
    vitalien: [['city_weishibi', 3], ['city_rostock', 3], ['city_sidedegelmo', 2]], // 粮食兄弟会：维斯比、罗斯托克、斯德哥尔摩
    gaekwad: [['city_surat', 2], ['city_patan', 3]], // 盖克瓦德：苏拉特、帕坦
    batawei: [['city_vetera', 2], ['city_hague', 1]], // 巴塔维：维特拉、海牙
    weijing_york: [['city_york', 3], ['city_lincoln', 2], ['city_stamford', 2], ['city_dublin', 2]], // 约维克：约克、林肯、斯坦福、都柏林
    gaolu: [['city_bali', 3], ['city_lansi', 3], ['city_chambord', 2]], // 法兰西：巴黎、兰斯、香波堡
    puluowangsi: [['city_avignon', 3], ['city_masailiya', 2]], // 普罗旺斯：阿维尼翁、马西利亚
    lunbadi: [['city_milan', 2], ['city_trento', 2], ['city_tortona', 1], ['city_brescia', 2]], // 伦巴第：米兰、特里登图姆、托尔托纳、布里克西亚
    donggete: [['city_ravenna', 3]], // 东哥特：拉文纳
    heruli: [['city_lorch', 1], ['city_ravenna', 3]], // 赫鲁利：洛尔希、拉文纳
    xigete: [['city_toulouse', 3], ['city_toledo', 3]], // 西哥特：图卢兹、托莱多
    alagong: [['city_ilerda', 2], ['city_zaragoza', 3], ['city_pamplona', 1], ['city_valencia', 2]], // 阿拉贡：伊莱尔达、萨拉戈萨、潘普洛纳、巴伦西亚
    kasidiliya: [['city_burgos', 3], ['city_toledo', 3], ['city_seville', 3], ['city_la_mota', 2]], // 卡斯蒂利亚：布尔戈斯、托莱多、塞维利亚（阿方索十世、佩德罗一世的王宫所在）、拉莫塔堡
    aboerleiya: [['city_oristano', 3], ['city_cagliari', 1]], // 阿尔博雷亚：奥里斯塔诺、卡利亚里
    xila: [['city_yadian', 3]], // 雅典：雅典
    fulandesi: [['city_calais', 3], ['city_lier', 1]], // 阿图瓦：加莱、里尔
    bulabante: [['city_bulusaier', 3]], // 布拉班特：布鲁塞尔
    kaernute: [['city_shatteer', 3], ['city_chambord', 2]], // 卡尔努特：沙特尔、香波堡
    yinggelan: [['city_winchester', 3], ['city_lundun', 3]], // 英格兰：温彻斯特、伦敦
    piketai: [['city_yinfeineisi', 3], ['city_aidingbao', 1], ['city_scone', 3]], // 皮克特：因弗内斯、爱丁堡、斯昆；斯昆是皮克特王城
    mangsite: [['city_kasheer', 3], ['city_limerick', 2]], // 芒斯特：卡舍尔、利默里克
    tuomengde: [['city_limerick', 3], ['city_kasheer', 2]], // 托蒙德：利默里克、卡舍尔
    bulietani: [['city_rennes', 3], ['city_nantes', 3]], // 布列塔尼：雷恩、南特
    saierweiya: [['city_krusevac', 3], ['city_skopje', 3], ['city_prilep', 1]], // 塞尔维亚：克鲁舍瓦茨、斯科普里、普里莱普
    jiaohuangguo: [['city_luoma', 3], ['city_avignon', 3], ['city_ancona', 2]], // 教皇国：罗马、阿维尼翁、安科纳
    luoma_diguo: [['city_luoma', 3], ['city_lyon', 2], ['city_milan', 3], ['city_teerier', 3], ['city_sirmium', 3], ['city_junshitandingbao', 3], ['city_ravenna', 3]], // 罗马帝国：罗马、里昂、米兰、特里尔、西尔米乌姆、君士坦丁堡、拉文纳
    soissons: [['city_soissons', 3], ['city_lansi', 2], ['city_bali', 2], ['city_beauvais', 1], ['city_amiens', 1]], // 苏瓦松领：苏瓦松、兰斯、巴黎、博韦、亚眠
    falanji: [['city_lier', 3], ['city_soissons', 3], ['city_bali', 3], ['city_yachen', 3], ['city_kelong', 2]], // 法兰克：里尔、苏瓦松、巴黎、亚琛、科隆
    xiongren: [['city_saigede', 3], ['city_budapeisi', 2], ['city_belgrade', 2], ['city_sirmium', 2], ['city_viminacium', 2]], // 匈人：塞格德、布达佩斯、贝尔格莱德、西尔米乌姆、维米纳基乌姆
    putaoya: [['city_boertu', 3], ['city_coimbra', 3], ['city_lisiben', 3]], // 葡萄牙：波尔图、科英布拉、里斯本
    habusibao: [['city_basaier', 3], ['city_weiyeena', 3], ['city_bulage', 3]], // 哈布斯堡：巴塞尔、维也纳、布拉格
    boximiya: [['city_bulage', 3], ['city_aoermuci', 2], ['city_canburg', 2]], // 波西米亚：布拉格、奥尔穆茨、卡努尔格
    damolaweiya: [['city_aoermuci', 2], ['city_buernuo', 2], ['city_bedzin', 1]], // 摩拉维亚：奥尔穆茨、布尔诺、本津堡
    mazhaer: [['city_eger', 3], ['city_szekesfehervar', 3], ['city_budapeisi', 3]], // 匈牙利：维雷茨基、白堡、布达佩斯
    koln: [['city_kelong', 3], ['city_eresburg', 2], ['city_yachen', 1], ['city_lahexiuyuan', 1]], // 科隆大主教区：科隆、埃雷斯堡、亚琛、拉赫修院
    wende: [['city_magedebao', 3], ['city_bulunruike', 3]], // 萨克森：马格德堡、不伦瑞克
    shiwaben: [['city_ulm', 2], ['city_aogesibao', 2], ['city_brenner_pass', 1]], // 施瓦本：乌尔姆、奥格斯堡、布雷诺隘
    asikanani: [['city_bolandengbao', 3]], // 勃兰登堡：勃兰登堡
    xinbuli: [['city_ribe', 2], ['city_jelling', 2]], // 辛布里：里伯、耶灵
    awaer: [['city_gyor', 2], ['city_saigede', 2]], // 阿瓦尔：杰尔、塞格德
    luxitaniya: [['city_evora', 2], ['city_lisiben', 1]], // 卢西塔尼亚：埃武拉、里斯本
    tuoerkete: [['city_tenochtitlan', 2], ['city_tlaxcala', 2]], // 托尔特克：特诺奇提特兰、特拉斯卡拉；特拉斯卡拉旁即乔卢拉
    yadian_gongguo: [['city_yadian', 3], ['city_thebes', 3], ['city_deerfei', 2], ['city_kalisituosi', 2]], // 雅典公国：雅典、底比斯、德尔斐、卡里斯托斯（1317 年法德里克联姻得之，1366 年售予威尼斯）
    mayapan: [['city_champoton', 1], ['city_uxmal', 2], ['city_chichenitza', 1]], // 玛雅潘：钱波通、乌斯马尔、奇琴伊察
    songhai: [['city_gao', 3], ['city_timbuktu', 2], ['city_jienei', 2], ['city_taghaza', 2]], // 桑海：国都加奥、廷巴克图、杰内城、塔加扎（十六世纪初阿斯基亚取盐矿）
    shahi: [['city_atuoke', 3], ['city_baishawa', 2], ['city_gaofu', 3]], // 沙希：阿托克、白沙瓦、喀布尔
    xisa: [['city_suomunate', 2], ['city_surat', 2], ['city_sangqi', 2]], // 西萨特拉普：索姆纳特、苏拉特、桑奇
    ante: [['city_bila_tserkva', 2], ['city_peilieyasilafu', 2]], // 安特：白采尔科维、佩列斯拉夫
    suweihui: [['city_boertu', 3], ['city_braganca', 2], ['city_coimbra', 2], ['city_lisiben', 2], ['city_merida', 3]], // 苏维汇：波尔图、布拉干萨、科英布拉、里斯本、梅里达
    yibiluliya: [['city_dibilisi', 3], ['city_akhaltsikhe', 2]], // 伊比利亚：第比利斯、阿哈尔齐赫
    yicha: [['city_chichenitza', 3], ['city_uxmal', 2]], // 伊察：奇琴伊察、乌斯马尔
    mengjiala: [['city_gaodacheng', 3], ['city_jidagang', 2]], // 孟加拉：高达城、吉大港
    yili: [['city_peiliang', 2], ['city_antiwali', 3], ['city_ragusa', 2]], // 伊利里亚：佩利昂、安提瓦里、拉古萨
    daqiya: [['city_huneiduolala', 3]], // 达契亚：胡内多阿拉
    qiajia: [['city_zilakata', 3], ['city_kamanniya', 1], ['city_bam_citadel', 2], ['city_leiyi', 3]], // 卡扎尔：兹拉卡塔、卡曼尼亚、巴姆、雷伊
    arevaci: [['city_numantia', 3], ['city_ocilis', 1], ['city_certima', 1]], // 阿雷瓦西：努曼提亚、奥基利斯、克尔蒂马
    belli: [['city_contrebia', 3], ['city_certima', 2]], // 贝利部族：孔特雷比亚、克尔蒂马
    epirus_despotate: [['city_anbulajiya', 3], ['city_kefalonia', 2], ['city_kefu', 1], ['city_apollonia_illyria', 3]], // 伊庇鲁斯专制国：安布拉基亚、凯法利尼亚、科孚、阿波罗尼亚；阿波罗尼亚旁即发罗拉
    teotihuacan: [['city_tlaxcala', 2], ['city_tenochtitlan', 2], ['city_tikal', 2], ['city_copan', 2]], // 特奥蒂瓦坎：特拉斯卡拉、特诺奇提特兰、蒂卡尔、科潘；科潘王朝出自特奥蒂瓦坎一系
    lugii: [['city_lugidunum', 2], ['city_kelakefu', 1], ['city_bedzin', 1]], // 卢吉联盟：卢吉杜努姆、克拉科夫、本津堡
    salakanagara: [['city_wandan', 3], ['city_batavia', 2]], // 萨拉卡那加拉：万丹、巴达维亚
    helvetii: [['city_geneva', 2], ['city_autun', 2], ['city_lausanne', 2]], // 赫尔维蒂：日内瓦、奥古斯托杜努姆、洛桑
    hussites: [['city_bulage', 3], ['city_tabor', 3]], // 胡斯派：布拉格、塔博尔
    cherusci: [['city_detmold', 3], ['city_bulunruike', 2]], // 切鲁西：代特莫尔德、不伦瑞克
    rashtrakuta: [['city_surat', 2], ['city_bidar', 2], ['city_hengbi', 1], ['city_guoa', 1]], // 拉什特拉库塔：苏拉特、比达尔、亨比、果阿
    andean_rebellion: [['city_diyawanake', 3], ['city_cusco', 1]], // 安第斯起义军：蒂亚瓦纳科、库斯科
    abkhazia_kingdom: [['city_kutayixi', 3], ['city_gymnias', 1]], // 阿布哈兹王国：库塔伊西、金姆尼亚斯
    haikou: [['city_zhoushan', 3], ['city_shanghai', 1], ['city_goto', 3]], // 海贼倭寇：舟山、上海、五岛
    mac_dynasty: [['city_guangyuan', 3], ['city_shenglong', 3], ['city_zhennanguan', 2]], // 莫氏：广源、昇龙、镇南关
    ming_d: [['city_bengbu', 3], ['city_nanjing', 3], ['city_beijing', 3]], // 朱明：钟离、金陵、北京
    restored_hanthawaddy: [['city_bago', 3], ['city_yangon', 2]], // 复兴汉达瓦底：勃固、大光
    bashkir: [['city_wufa', 3]], // 巴什基尔：乌法
    drevlians: [['city_zhytomyr', 3]], // 德列夫利安人：日托米尔
    marcomanni: [['city_cheb', 1], ['city_canburg', 1], ['city_bulage', 2]], // 马科曼尼：埃格尔、卡努尔格、布拉格
    caledonia: [['city_scone', 2], ['city_yinfeineisi', 2]], // 喀里多尼亚：斯昆、因弗内斯
    goths_migration: [['city_gdansk', 3], ['city_weishibi', 2], ['city_asu', 1], ['city_aidiernei', 2]], // 哥特人：格但斯克、维斯比、塔纳伊斯、埃迪尔内
    syracuse: [['city_syracuse', 3], ['city_catania', 2], ['city_messina', 2]], // 叙拉古：锡拉库萨、卡塔纳、梅西纳
    hamdanid: [['city_alepo', 3]], // 哈姆丹：阿勒颇
    wiman_joseon: [['city_xicheng', 3], ['city_pyongyang', 2], ['city_pidao', 1]], // 卫满朝鲜：息谷、平壤、皮岛
    gusiluo: [['city_ledou', 3], ['city_qingtang', 3]], // 唃厮啰：乐都、青唐城
    old_saxons: [['city_eresburg', 3], ['city_detmold', 2], ['city_bremen', 2]], // 古撒克逊：埃雷斯堡、代特莫尔德、不莱梅
    alamanni: [['city_meiyinci', 3], ['city_sitelasibao', 2], ['city_heidelberg', 2], ['city_aogesibao', 2], ['city_basaier', 2], ['city_brenner_pass', 1]], // 阿勒曼尼：美因茨、斯特拉斯堡、海德堡、奥格斯堡、巴塞尔、布雷诺隘
    taifa_toledo: [['city_toledo', 3], ['city_madeli', 2], ['city_talavera', 2], ['city_cordoba', 2]], // 托莱多泰法：托莱多、马德里、塔拉韦拉、科尔多瓦
    florence: [['city_florence', 3], ['city_pisa', 2]], // 佛罗伦萨：佛罗伦萨、比萨
    tuitonga: [['city_mua', 3]], // 汤加帝国：穆阿
    rapanui: [['city_rapanui', 3]], // 拉帕努伊：复活节岛
    later_baekje: [['city_jeonju', 3], ['city_geumseong', 3], ['city_suncheon_k', 2], ['city_sabi', 1]], // 后百济：完山、锦城、顺天、泗沘
    arverni: [['city_autun', 2], ['city_dijon', 2], ['city_limoges', 1]], // 阿维尔尼：奥古斯托杜努姆、第戎、利摩日
    aksum: [['city_aksum', 3], ['city_debuleidamo', 2], ['city_saimien', 2], ['city_sanaa', 2]], // 阿克苏姆王国：阿克苏姆、德布雷达莫、塞米恩、萨那
    milan_duchy: [['city_milan', 3], ['city_brescia', 2], ['city_piacenza', 2], ['city_tortona', 3], ['city_genoa', 2]], // 米兰公国：米兰、布里克西亚、普拉森提亚、托尔托纳、热那亚
    yidali_hre: [['city_vercelli', 3]], // 比安德拉泰：韦尔切利
    lombard_league: [['city_tortona', 2], ['city_milan', 3], ['city_brescia', 3]], // 伦巴第联盟：托尔托纳、米兰、布里克西亚；布里克西亚是同盟创始城市
    cilicia_armenia: [['city_waka', 3], ['city_adana', 2]], // 奇里乞亚亚美尼亚：瓦卡、阿达纳
    armenia_arsacid: [['city_ailiwen', 3], ['city_rhandeia', 2], ['city_taron', 2]], // 阿萨息斯亚美尼亚：埃里温、兰德亚、塔龙
    armenia_artaxiad: [['city_tigranocerta', 3], ['city_ailiwen', 3]], // 亚美尼亚王国：提格拉诺塞塔、埃里温
    syunik_bek: [['city_nakhchivan', 2], ['city_ailiwen', 1]], // 休尼克：纳希切万、埃里温
    northumbria: [['city_york', 2], ['city_carlisle', 2], ['city_aidingbao', 2]], // 诺森布里亚：约克、卡莱尔、爱丁堡
    subroman_britain: [['city_geluosite', 2], ['city_kanafeng', 2], ['city_plymouth', 2]], // 布立吞：格洛斯特、卡那封、普利茅斯
    wessex: [['city_winchester', 3], ['city_oxford', 2], ['city_lundun', 2], ['city_geluosite', 1]], // 威塞克斯：温彻斯特、牛津、伦敦、格洛斯特
    aixini: [['city_norwich', 3], ['city_ipswich', 1]], // 爱西尼：诺里奇、伊普斯维奇
    xinmeiliyan: [['city_geerdiweng', 2], ['city_oleshky', 2]], // 辛梅里亚：戈尔迪乌姆、奥列什基
    taluma: [['city_batavia', 3], ['city_wandan', 2]], // 塔鲁玛迦拉：巴达维亚、万丹
    bafaliya: [['city_leigensibao', 3], ['city_passau', 1]], // 巴伐利亚：雷根斯堡、帕绍
    ruishi: [['city_basaier', 3], ['city_lausanne', 2], ['city_hericourt', 2], ['city_geneva', 1]], // 瑞士：巴塞尔、洛桑、埃里库尔、日内瓦
    luosi: [['city_nuofugeerdede', 3], ['city_jifu', 3], ['city_ladoga', 2]], // 罗斯：诺夫哥罗德、基辅、拉多加
    eluosi_diguo: [['city_shengpidebao', 3], ['city_mosike', 3]], // 俄罗斯：圣彼得堡、莫斯科
    daniebo: [['city_simolengsike', 3], ['city_weijiebusike', 2]], // 斯摩棱斯克：斯摩棱斯克、维捷布斯克
    litaowan: [['city_weierniwusi', 3], ['city_kawunas', 2], ['city_geluodenuo', 2]], // 立陶宛：维尔纽斯、卡乌纳斯、格罗德诺
    qiernigeweifu_gongguo: [['city_qiernigeweifu', 3], ['city_jifu', 2], ['city_peilieyasilafu', 1]], // 切尔尼戈夫：切尔尼戈夫、基辅、佩列斯拉夫
    jialixiya: [['city_jialiqi', 3]], // 加利西亚：加利奇
    pusikefu_gongheguo: [['city_pusikefu', 3], ['city_nuofugeerdede', 1]], // 普斯科夫：普斯科夫、诺夫哥罗德
    ouka: [['city_liangzan', 3], ['city_kolomna', 3], ['city_woluonerizh', 1]], // 梁赞：梁赞、科洛姆纳、沃罗涅日
    xideweina: [['city_boluocike', 3], ['city_weijiebusike', 2]], // 波洛茨克：波洛茨克、维捷布斯克
    jinzhang: [['city_salai', 3], ['city_bolghar', 2]], // 金帐汗国：萨莱、保加尔
    baojiaer: [['city_bolghar', 3]], // 伏尔加保加利亚：保加尔
    bosi_puluosi: [['city_pantika', 3]], // 博斯普鲁斯：潘提卡彭
    kelimiya: [['city_genoa', 3]], // 热那亚共和国：热那亚
    bolan: [['city_kelakefu', 3], ['city_poznan', 3], ['city_liweifu', 2]], // 波兰：克拉科夫、波兹南、利沃夫
    baojian_qishi: [['city_liga', 3]], // 宝剑骑士团：里加
    teweier_gongguo: [['city_teweier', 3], ['city_fulajimier', 2], ['city_mosike', 1]], // 特维尔：特维尔、弗拉基米尔、莫斯科
    suzidaer: [['city_fulajimier', 3], ['city_xianuofugeerdede', 2]], // 苏兹达尔：弗拉基米尔、下诺城
    gesake: [['city_zhapoluore', 3], ['city_cherkasy', 3], ['city_weishen', 2], ['city_saerkeer', 1]], // 哥萨克：塞契、切尔卡瑟、维申斯卡亚、萨尔克尔
    moerdaweiya: [['city_suceava', 3], ['city_yaxi', 3], ['city_khotyn', 2]], // 摩尔达维亚：苏恰瓦、雅西、霍京
    walajiyia: [['city_agesi', 3], ['city_teergewishite', 3], ['city_bucharest', 3]], // 瓦拉几亚：库尔泰亚、特尔戈维、布加勒斯特
    tiaodun_qishi: [['city_kenisibao', 3], ['city_gdansk', 2], ['city_lidzbark', 2], ['city_ake', 1]], // 条顿骑士团：柯尼斯堡、格但斯克、利兹巴克、阿卡
    seljuq: [['city_zhande', 3], ['city_nishabuer', 3], ['city_leiyi', 3], ['city_yisifahan', 3], ['city_merv', 3]], // 塞尔柱帝国：毡的、尼沙布尔、雷伊、伊斯法罕、木鹿
    xierhe: [['city_yangjigan', 3]], // 乌古斯叶护国：养吉干
    peilieya_gongguo: [['city_peilieyasilafu', 3], ['city_jifu', 2], ['city_cherkasy', 1]], // 佩列亚斯拉夫：佩列斯拉夫、基辅、切尔卡瑟
    qin: [['city_tianshui', 3], ['city_longzhou', 3], ['city_qishan', 3], ['city_weinan', 2], ['city_changan', 3]], // 秦国：天水、汧源、岐山、渭南、长安
    han_d: [['city_huling', 3], ['city_hanzhong', 3], ['city_changan', 3]], // 西汉：胡陵、南郑、长安
    donghan: [['city_zaoyang', 3], ['city_luoyang', 3], ['city_nanyang', 3]], // 东汉：枣阳、洛阳、宛城（光武帝乡，号南都）
    gaoqi_d: [['city_jingzhou2', 3], ['city_taiyuan', 3], ['city_anyang', 3]], // 高齐：蓨城、晋阳、安阳
    song: [['city_bianliang', 3], ['city_shangqiu', 3], ['city_luoyang', 2]], // 北宋：开封、商丘、洛阳
    yong_zhanghan: [['city_fengtian', 2], ['city_changan', 2], ['city_dasanguan', 2], ['city_wuguan', 1], ['city_tanggu', 1]], // 雍国：奉天、长安、大散关、武关、傥谷
    tang: [['city_taiyuan', 3], ['city_changan', 3], ['city_luoyang', 3], ['city_lingzhou', 2]], // 李唐：晋阳、长安、洛阳、回乐
    yangwu: [['city_hefei', 3], ['city_yangzhou', 3], ['city_jingkou', 2]], // 杨吴：合肥、广陵、濡须口
    gengshi: [['city_dangyang', 3], ['city_jingling', 2], ['city_nanyang', 3], ['city_changan', 3]], // 绿林军：当阳、竟陵、宛城、长安
    dixiang: [['city_xinye', 3], ['city_changan', 3], ['city_yancheng2', 3]], // 新莽：新野、长安、郾城；新野是新都侯国，郾城即益封的召陵
    da_qin: [['city_changan', 3], ['city_fengtian', 3]], // 大秦：长安、奉天
    sui: [['city_suizhou', 3], ['city_changan', 3], ['city_luoyang', 3], ['city_yangzhou', 3]], // 杨隋：随州、长安、洛阳、广陵（炀帝江都宫）
    hou_han: [['city_taiyuan', 3], ['city_bianliang', 3], ['city_luoyang', 3], ['city_lingshiguan', 2], ['city_loufan', 2], ['city_liaozhou', 2], ['city_piantouguan', 1]], // 沙陀汉：晋阳、开封、洛阳（后汉西京）、灵石关、楼烦、辽州、偏头关
    hou_tang: [['city_zhangguojuncheng', 3], ['city_taiyuan', 3], ['city_daming', 3], ['city_luoyang', 3]], // 沙陀唐：彰国军城、晋阳、大名、洛阳
    hou_zhao: [['city_xingtai', 3], ['city_anyang', 3]], // 石赵：邢台、安阳
    qiufu: [['city_shanxian', 3], ['city_ninghai', 2], ['city_taizhou_zj', 2]], // 剡县义军：剡城、白峤、临海
    manzhou_d: [['city_hetuala', 3], ['city_liaoyang', 3], ['city_shenyang', 3], ['city_beijing', 3]], // 满清：赫图阿拉、襄平、沈阳、北京
    chendiaoyan: [['city_zhangzhou', 3], ['city_haiyang', 1]], // 漳州义军：厦门、海阳
    yezongliu: [['city_chuzhou_zj', 3], ['city_zhenghe', 2], ['city_wuzhou', 1]], // 处州义军：丽水、政和、金华
    chuguo: [['city_guizhou_hb', 3], ['city_ying', 3], ['city_huaiyang', 3], ['city_shouxian', 3]], // 楚国：归州、江陵、宛丘、寿春
    sunwu_d: [['city_gusu', 3], ['city_kuaiji', 3], ['city_wuchang', 3], ['city_nanjing', 3]], // 孙吴：姑苏、会稽、武昌、金陵
    shunde: [['city_hongzhou', 3], ['city_chaisang', 2], ['city_raozhou', 1]], // 宁王军：豫章、柴桑、鄱阳
    longwu: [['city_nanjing', 3], ['city_fuzhou', 3], ['city_zhaoqing', 3], ['city_kuaiji', 3]], // 南明：金陵、冶城、肇庆、会稽
    fushi: [['city_longcheng', 3], ['city_zhaoge', 3], ['city_changan', 3]], // 苻秦：陇城、朝歌、长安
    da_yan: [['city_fanyang', 3], ['city_beijing', 3], ['city_luoyang', 3], ['city_anyang', 3]], // 大燕：范阳、北京、洛阳、安阳
    hou_qin: [['city_binzhou2', 3], ['city_weirong', 1], ['city_tianshui', 2], ['city_anding', 3], ['city_changan', 3], ['city_xiaoguan', 2]], // 姚秦：新平、威戎、天水、安定、长安、萧关
    caowei: [['city_qiaojun', 3], ['city_xuchang', 3], ['city_anyang', 3], ['city_luoyang', 3]], // 曹魏：谯县、许昌、安阳、洛阳
    wuzhou_d: [['city_daling', 3], ['city_luoyang', 3]], // 武周：大陵、洛阳
    zhou: [['city_binzhou2', 3], ['city_qishan', 3], ['city_changan', 3], ['city_luoyang', 3]], // 姬周：新平、岐山、长安、洛阳
    tuoba: [['city_shengle', 3], ['city_datong', 3], ['city_luoyang', 3]], // 拓跋魏：盛乐、大同、洛阳
    hou_zhou: [['city_puyang', 3], ['city_daming', 3], ['city_bianliang', 3]], // 郭周：濮阳、大名、开封
    jianwen: [['city_nanjing', 3], ['city_licheng', 3]], // 建文：金陵、历下
    yang_bozhou: [['city_hailongtun', 3], ['city_piandaoshui', 2], ['city_qielancheng', 1]], // 播州杨氏：海龙屯、偏刀水、且兰
    wumeng: [['city_weixian2', 3], ['city_luoxiong', 2], ['city_shengjingguan', 1], ['city_shimenguan', 1]], // 越州蛮：曲靖、罗雄、胜境关、石门关
    tan_d: [['city_cili', 3], ['city_laifeng', 3]], // 土家：慈利、散毛关
    she: [['city_yongning2', 3], ['city_dafang', 3], ['city_bijie', 2], ['city_juzhou', 2], ['city_chongqing', 2]], // 奢安：叙永、大方城、毕节、顺元、重庆
    boren: [['city_bodao', 3], ['city_yongning2', 1], ['city_jiangyang', 1]], // 都掌蛮：珙县、叙永、江阳
    nan_liang: [['city_xiangyang', 3], ['city_nanjing', 3], ['city_ying', 3]], // 萧梁：襄阳、金陵、江陵
    yuan_d: [['city_shangdu', 3], ['city_beijing', 3], ['city_yingchang', 3], ['city_karakorum', 3]], // 蒙元：上都、北京、应昌、哈拉和林
    dajin: [['city_huining', 3], ['city_beijing', 3], ['city_bianliang', 3]], // 女真金：会宁府、北京、开封
    shu: [['city_chengdu', 3], ['city_hanzhong', 3], ['city_ying', 3], ['city_baidicheng2', 2]], // 蜀汉：成都、南郑、江陵（刘备入蜀前的根基；不列它，成都被占时蜀汉只能去挤西汉的南郑）、白帝城
    chenghan: [['city_mianzhuguan', 3], ['city_chengdu', 3]], // 成汉：鹿头关、成都
    xijin: [['city_huojia', 3], ['city_luoyang', 3], ['city_changan', 3]], // 西晋：获嘉、洛阳、长安
    gushu: [['city_chengdu', 3], ['city_mianzhuguan', 2], ['city_maozhou', 2], ['city_guankou', 2], ['city_leshan', 3]], // 蜀国：成都、鹿头关、汶山城、灌口、乐山；乐山是蜀王开明故治
    nanzhong_yijun: [['city_tuodongcheng', 3], ['city_weixian2', 2], ['city_qielancheng', 2]], // 南中：滇池、曲靖、且兰
    sou: [['city_yuegui', 3], ['city_jianchang', 3]], // 越嶲夷：越嶲、邛都
    daxi_ming: [['city_chengdu', 3], ['city_guozhou', 3], ['city_chongqing', 1], ['city_mianyang', 1], ['city_diaoyucheng', 1]], // 大西：成都、南充、重庆、涪城、钓鱼城
    pagan: [['city_pagan', 3], ['city_ava', 2], ['city_srikshetra', 2], ['city_bago', 2]], // 蒲甘：蒲甘、因瓦、室利差罗、勃固
    qiuci: [['city_yiluolucheng', 3], ['city_taqian', 3], ['city_luntai', 2], ['city_bohuancheng', 2]], // 龟兹：伊逻卢、它乾城、轮台、拨换城
    tubo: [['city_luoxie', 3], ['city_pibo', 3]], // 吐蕃：逻些、匹播
    ganden: [['city_luoxie', 3], ['city_jiangzi', 2], ['city_jiamachikang', 3]], // 甘丹颇章：逻些、江孜、甲玛赤康；甲玛赤康即甘丹寺一带
    menggu_d: [['city_sangguer', 3], ['city_qudiaoalan', 3], ['city_karakorum', 3]], // 蒙古：温都尔汗、曲雕阿兰、哈拉和林
    bohai: [['city_aodongcheng', 3], ['city_ningan', 2]], // 渤海：敖东城、龙泉府
    goryeo: [['city_kaesong', 3], ['city_pyongyang', 2], ['city_hanseong', 2]], // 高丽：开城、平壤、汉城
    yamato: [['city_kyoto', 3]], // 日本：京都
    ashikaga: [['city_himeji', 3], ['city_guizhicheng', 2]], // 室町：姬路城、备中高松城
    tiemuer: [['city_nuotaka', 3], ['city_samaerhan', 3]], // 帖木儿帝国：诺塔卡、撒马尔罕
    siam: [['city_ayutthaya', 3]], // 暹罗：阿瑜陀耶
    shang: [['city_anyang', 3], ['city_zhaoge', 2]], // 殷商：安阳、朝歌
    yuan_shao: [['city_qingchi', 3], ['city_anyang', 3], ['city_xindu', 2]], // 冀州军：清池、安阳、信都
    min: [['city_fuzhou', 3], ['city_jianning', 3], ['city_qingjingsi', 2], ['city_yanping', 2], ['city_pinghaiwei', 2]], // 闽国：冶城、建宁、刺桐、延平、平海卫
    xiliangjun: [['city_lintao', 3], ['city_luoyang', 3], ['city_changan', 3], ['city_hanguguan', 2]], // 西凉军：狄道、洛阳、长安、函谷关
    qiong: [['city_jianchang', 3], ['city_yuegui', 2], ['city_huichuan', 2], ['city_qingxiguan', 1]], // 邛谷：邛都、越嶲、会川、清溪关
    dangxiang: [['city_tongwancheng', 3], ['city_lingzhou', 3], ['city_xingqingfu2', 3]], // 党项夏：统万城、回乐、兴庆府
    zhao: [['city_taiyuan', 3], ['city_zhaoge', 2], ['city_handan', 3]], // 赵国：晋阳、朝歌、邯郸
    liuzhen: [['city_guyangsai', 3], ['city_hejian', 2], ['city_guanglu_pass', 1]], // 六镇：怀朔镇、乐成、高台梁
    wei: [['city_hedong', 3], ['city_bianliang', 3]], // 魏国：安邑、开封
    yizhou_mu: [['city_mianzhuguan', 3], ['city_chengdu', 3], ['city_mianyang', 2], ['city_linqiong', 2], ['city_leshan', 1]], // 益州军：鹿头关、成都、涪城、临邛、乐山
    huaixi: [['city_xuanhu', 3], ['city_bianliang', 2], ['city_xuchang', 2], ['city_yancheng2', 2], ['city_huangchuan', 2], ['city_chenjun', 1], ['city_wushengguan', 2]], // 淮西：悬瓠、开封、许昌、郾城、弋阳、新蔡、武胜关
    miaomin: [['city_pinglong', 3], ['city_chenzhou2', 1]], // 苗民：平陇、沅陵
    xinluo: [['city_jincheng_silla', 3]], // 新罗：金城
    bulidi: [['city_damasikusi', 3], ['city_baalbek', 3]], // 布里迪：大马士革、巴勒贝克
    bahemani: [['city_bidar', 3], ['city_golconda', 2], ['city_bijiabuer', 2], ['city_guoa', 2]], // 巴赫曼尼：比达尔、戈尔康达、比贾布尔、果阿
    ansxi: [['city_nisa', 3], ['city_damugan', 3], ['city_hamadan', 3], ['city_bageda', 3]], // 安息帝国：尼萨、达姆甘、哈马丹、巴格达
    chenla: [['city_sanpu', 3], ['city_angkor', 1]], // 真腊：三菩、吴哥
    date_d: [['city_xiantai', 3], ['city_tsuruga', 2], ['city_yanaginogosho', 1]], // 伊达家：青叶馆、鹤之城、柳之御所
    chosokabe: [['city_okafu', 3], ['city_songshan', 2]], // 土佐：冈丰城、松山
    otomo_d: [['city_funei', 3]], // 大友家：府内
    kaga_d: [['city_jianghu', 3], ['city_osaka', 3], ['city_kitanosho', 2]], // 一向宗：金泽、大阪、北之庄城
    iga_d: [['city_nabari', 3]], // 伊贺：名张
    suwa_d: [['city_gaodao', 3]], // 诹访家：高岛
    genji: [['city_kamakura', 3]], // 源氏：镰仓
    fujiwara: [['city_yanaginogosho', 3], ['city_xiantai', 2], ['city_genjo', 1]], // 奥州：柳之御所、青叶馆、根城
    kakizaki: [['city_katsuyama', 3], ['city_bailao', 1]], // 松前：胜山馆、白老
    so: [['city_tsushima', 3], ['city_taizaifu', 2], ['city_yuanzhishi', 2]], // 对马：金石馆、太宰府、原之辻
    goto: [['city_goto', 3]], // 五岛：五岛
    omura: [['city_nagasaki', 3]], // 大村：长崎
    joseon: [['city_hamhung', 3], ['city_kaesong', 3], ['city_hanseong', 3]], // 朝鲜：咸兴、开城、汉城
    gaogouli: [['city_tongjiajiang', 3], ['city_guoneicheng', 3], ['city_pyongyang', 3]], // 高句丽：浑江、国内城、平壤
    baiji: [['city_hanseong', 3], ['city_sabi', 3]], // 百济：汉城、泗沘
    danluo: [['city_xingzhuting', 3]], // 耽罗：星主厅
    gaya: [['city_gimhae', 3], ['city_jinju', 2]], // 伽倻：金海、晋州
    ewenki: [['city_nibuchu', 3], ['city_shilekahe', 2]], // 鄂温克：尼布楚、石勒喀堡
    haixi_nvzhen: [['city_huifa', 3], ['city_bamiancheng', 3], ['city_longtanshancheng', 2]], // 海西女真：辉发、八面关、龙潭山
    yehe: [['city_bamiancheng', 3], ['city_xianping', 2], ['city_huifa', 1]], // 叶赫：八面关、咸平、辉发
    guishuang: [['city_baishawa', 3], ['city_lanshi', 3]], // 贵霜：白沙瓦、蓝氏城
    asakaini: [['city_masaga', 3]], // 阿萨西尼亚：马萨加
    yinduxila: [['city_dinggucheng', 3]], // 印度希腊王国：难揭
    hui: [['city_heseluo', 3], ['city_cheollyeong', 2]], // 濊族：何瑟罗、铁岭关
    fuyu: [['city_fuyu', 3], ['city_longtanshancheng', 3]], // 夫余：黄龙府、龙潭山
    xianbei: [['city_gaxian', 3], ['city_xinghe', 3], ['city_shangdu_nm', 2]], // 鲜卑：嘎仙洞、兴和城、商都
    suolun: [['city_yakesa', 3], ['city_yeren_base', 2], ['city_bukui', 2]], // 达斡尔：雅克萨、瑷珲、卜奎
    dongxia: [['city_xupin', 3], ['city_xianping', 2], ['city_shuangchengzi', 2], ['city_aodongcheng', 1]], // 东夏：珲春、咸平、双城子、敖东城
    wula: [['city_wushecheng', 3], ['city_longtanshancheng', 3]], // 乌拉：乌舍寨、龙潭山
    dada_ming: [['city_kerulen', 2], ['city_chilechuan', 2], ['city_karakorum', 2], ['city_shoujiangcheng', 1]], // 鞑靼：巴拉斯城、九原、哈拉和林、受降城
    keerqin: [['city_daerhan', 3], ['city_bukui', 2], ['city_chifeng', 2]], // 科尔沁：达尔罕、卜奎、木叶山
    wure: [['city_niman', 3], ['city_wuguo', 1]], // 兀惹：尼满、五国城
    heishui: [['city_lahasusu', 3]], // 靺鞨：拉哈苏苏
    yeren_nvzhen: [['city_yeren_base', 3], ['city_huma', 2]], // 萨哈连：瑷珲、呼玛
    wuji: [['city_boduo', 3], ['city_fuyu', 2], ['city_huining', 2], ['city_longtanshancheng', 1]], // 勿吉：伯都、黄龙府、会宁府、龙潭山
    yilou: [['city_fenglin', 3], ['city_ningan', 2], ['city_lahasusu', 2], ['city_pennuli', 1]], // 挹娄：凤林寨、龙泉府、拉哈苏苏、盆奴里
    jilimi: [['city_nanghar', 3], ['city_baizhu', 2]], // 吉里迷：囊哈儿、白主
    eluoke: [['city_nuotuoluo', 3], ['city_qiji', 2]], // 鄂罗克：诺托罗、普禄
    yuwen: [['city_wuchuanzhen', 3], ['city_changan', 3], ['city_shayuan', 3]], // 宇文周：武川镇、长安、同州（宇文泰幕府所在，原名华州）
    liao_d: [['city_chifeng', 3], ['city_linhuang', 3], ['city_youbeiping', 2], ['city_liaoyang', 2], ['city_beijing', 2]], // 契丹辽：木叶山、临潢府、右北平、襄平、北京
    kumoxi: [['city_raoleshui', 3]], // 库莫奚：饶乐水
    geluolu: [['city_almaliq', 2], ['city_beiluocheng', 1], ['city_tacheng', 1]], // 葛逻禄：弓月城、孛罗营、塔城
    tumed: [['city_guihua', 3], ['city_shengle', 2], ['city_jingzhou', 1]], // 土默特：归化城、盛乐、净州塞
    xiongnu: [['city_toumancheng', 3], ['city_karakorum', 2]], // 匈奴：头曼城、哈拉和林
    xushouhui: [['city_qichun', 3], ['city_fankou', 2], ['city_chaisang', 3], ['city_wuchang', 3]], // 陈汉：蕲春、樊口、柴桑、武昌
    han_xin: [['city_canhe', 3], ['city_datong', 1]], // 西汉韩国：参合、大同
    murong: [['city_jicheng', 3], ['city_chaoyang', 3], ['city_anyang', 3], ['city_zhongshan', 3]], // 慕容燕：棘城、朝阳、安阳、中山
    wuhuan: [['city_chaoyang', 3], ['city_youbeiping', 2], ['city_ningyuan', 1]], // 乌桓：朝阳、右北平、宁远城
    shangdu_jun: [['city_shangdu', 3], ['city_xinghe', 2], ['city_changzhou_nm', 3]], // 上都军：上都、兴和城、昌州
    shaodang: [['city_kuozhou', 3], ['city_maqu', 2], ['city_ledu', 1]], // 烧当：廓州、玛曲、浇河
    xueyantuo: [['city_douweihunhe', 3], ['city_karakorum', 2], ['city_yanran_stone', 1]], // 薛延陀：都尉溷河、哈拉和林、燕然勒石
    kereyid: [['city_kulun', 3], ['city_douweihunhe', 3], ['city_karakorum', 1]], // 克烈：库伦、都尉溷河、哈拉和林
    naiman: [['city_fuhai', 3]], // 乃蛮：福海
    tatar: [['city_tatar', 3], ['city_erguna', 3], ['city_julunbo', 2]], // 塔塔尔：额布都格、捕鱼儿海、俱轮泊
    gaoche: [['city_naomaohu', 2], ['city_duluohe', 2]], // 高车：淖毛湖、推河堡
    tujue: [['city_fuhai', 3], ['city_hangai', 3], ['city_heishacheng', 3]], // 突厥：福海、杭爱山、黑沙牙帐
    xijue: [['city_zhizhicheng', 3], ['city_suiye', 3]], // 西突厥：郅支城、碎叶
    hongirad: [['city_erguna', 3], ['city_yingchang', 3], ['city_quanning', 2], ['city_julunbo', 2]], // 弘吉剌：捕鱼儿海、应昌、全宁、俱轮泊
    kaerka: [['city_kulun', 3], ['city_wuliyasutai', 3], ['city_bayantumen', 3]], // 喀尔喀：库伦、乌城、巴彦图门
    ongut: [['city_jingzhou', 3], ['city_jining', 2], ['city_guihua', 2], ['city_wuchuanzhen', 1]], // 汪古：净州塞、集宁、归化城、武川镇
    rouran: [['city_ruoshui', 3], ['city_yanran_stone', 2], ['city_hanhai', 2], ['city_juyansai', 1]], // 柔然：弱水畔、燕然勒石、瀚海、遮虏障
    chagatai: [['city_bieshibali', 3], ['city_gaochangcheng', 3]], // 车师：务涂城、高昌
    huihu: [['city_suoling', 3], ['city_karakorum', 3], ['city_woluduobali', 2]], // 回鹘：娑陵、哈拉和林、卜古罕城
    xibo_d: [['city_shenyang', 1], ['city_kuanchengzi', 2]], // 锡伯：沈阳、宽城屯
    zhadalan: [['city_kuoyitian', 3]], // 扎答兰：阔亦田
    zhuerqi: [['city_sangguer', 3], ['city_qudiaoalan', 2]], // 主儿乞：温都尔汗、曲雕阿兰
    bayegu: [['city_woluduobali', 2], ['city_wulihong', 2], ['city_baidalik', 1]], // 拔野古：卜古罕城、乌利洪、拜达里克
    zubu: [['city_teerhunjuntai', 3]], // 阻卜：特尔浑
    wuzhumuqin: [['city_wuliyasitai', 3], ['city_bayanwula', 3]], // 乌珠穆沁：乌里雅斯太、巴彦乌拉
    baidi: [['city_yinzhou', 3], ['city_zhending', 2], ['city_fushi', 3], ['city_baoanjun', 1]], // 白狄：绥德、真定、肤施、保安军
    shiwei: [['city_julunbo', 3], ['city_gaxian', 2], ['city_geerbiqi', 1]], // 室韦：俱轮泊、嘎仙洞、格尔必齐
    sunite: [['city_saihantala', 3], ['city_shangdu_nm', 1]], // 苏尼特：赛汉塔拉、商都
    yiwu: [['city_hamiwei', 3], ['city_balikun', 2]], // 伊吾：哈密卫、巴里坤
    kepantuo: [['city_gongzhubao', 3]], // 渴盘陀：公主堡
    huite: [['city_jinshan', 3], ['city_kobdo', 2], ['city_fuhai', 1], ['city_wusun_beisai', 1]], // 辉特：额尔齐斯、科布多、福海、乌孙北塞
    tuoming: [['city_wutucheng', 3], ['city_dabancheng', 2]], // 清真：迪化城、达坂城
    chuyue: [['city_chuyue', 3], ['city_dushancheng', 2]], // 处月部：处月、独山营
    keerkezi: [['city_wubusabo', 3], ['city_teshuolankalun', 3], ['city_yierkeshentan', 2]], // 柯尔克孜：乌布萨泊、唐努、斯姆哈纳
    yangguan: [['city_dunhuang', 3], ['city_jiuquan', 3], ['city_yangguan', 2], ['city_xingxingxia', 1], ['city_chijin', 1]], // 西凉：敦煌、嘉峪关、阳关、五峰燧、赤金堡
    shache: [['city_shache', 3], ['city_shule', 2], ['city_yutian2', 2], ['city_pishan', 2], ['city_xiye', 2]], // 莎车：渠莎、盘橐、于阗、固玛、叶城
    shule: [['city_shule', 3]], // 疏勒：盘橐
    yanqi: [['city_yanqi', 3], ['city_weili', 2], ['city_weixu', 2]], // 焉耆：员渠城、库尔勒、危须
    tuerhute: [['city_yingsuochuan', 3]], // 土尔扈特：鹰娑川
    yarkand: [['city_yinai', 3], ['city_shache', 3], ['city_shule', 2], ['city_yiluolucheng', 2], ['city_gaochangcheng', 2]], // 叶尔羌：英吉沙尔、渠莎、盘橐、伊逻卢、高昌
    gaochang: [['city_gaochangcheng', 3], ['city_chiting', 2], ['city_liugu', 2]], // 麴氏高昌：高昌、赤亭关、柳谷
    yuchi: [['city_yutian2', 3]], // 于阗：于阗
    kala: [['city_talas', 3], ['city_suiye', 3], ['city_shule', 3], ['city_aoshen', 2]], // 喀喇汗国：怛罗斯、碎叶、盘橐、奥什
    an: [['city_zhande', 2], ['city_samaerhan', 2], ['city_bukhara', 2]], // 乌兹别克：毡的、撒马尔罕、布哈拉
    saman: [['city_bukhara', 3], ['city_samaerhan', 3], ['city_amucheng', 1]], // 萨曼：布哈拉、撒马尔罕、阿母城
    wusun: [['city_chigucheng', 3], ['city_almaliq', 2], ['city_yili', 2], ['city_suiye', 1]], // 乌孙：赤谷城、弓月城、固尔札、碎叶
    tujishi: [['city_suiye', 3], ['city_talas', 3]], // 突骑施：碎叶、怛罗斯
    jiazini: [['city_jiaseni', 3], ['city_laheer', 3]], // 伽色尼：哥疾宁、拉合尔
    guzigan: [['city_fariyab', 3], ['city_taliqan', 2], ['city_malulude', 1]], // 古兹甘：法里亚布、塔里干、马尔夫鲁德
    danmai: [['city_gebenhagen', 3], ['city_ribe', 2], ['city_jelling', 2]], // 丹麦：哥本哈根、里伯、耶灵
    ruidian_si: [['city_wupusala', 3], ['city_sidedegelmo', 3]], // 瑞典：乌普萨拉、斯德哥尔摩
    xibanya: [['city_toledo', 3], ['city_madeli', 3], ['city_seville', 2]], // 西班牙：托莱多、马德里、塞维利亚
    teluoyi: [['city_teluoyi', 3], ['city_gelanikusi', 1], ['city_yanghe', 1]], // 特洛伊：特洛伊、格拉尼库斯、羊河
    huarazim: [['city_urgench', 3], ['city_samaerhan', 3]], // 花剌子模：玉龙杰赤、撒马尔罕
    kazakh: [['city_turkestan', 3]], // 哈萨克：亚西
    sogdian: [['city_samaerhan', 3], ['city_varaksha', 2], ['city_suogediyanayan', 2]], // 粟特：撒马尔罕、瓦拉赫沙、索格狄亚那岩
    yanda: [['city_huoguocheng', 3], ['city_gaofu', 2], ['city_baishawa', 2]], // 阿尔洪匈人：德拉普萨卡、喀布尔、白沙瓦
    yada: [['city_badghis', 2], ['city_xiwanjin', 2]], // 嚈哒：巴德吉斯、悉万斤
    dayuan: [['city_guishancheng', 3], ['city_aoshen', 2], ['city_ahexikesi', 2], ['city_kokand', 1]], // 大宛：贵山城、奥什、阿赫西克特、浩罕
    kokand: [['city_kokand', 3], ['city_tashkent', 2], ['city_aoshen', 2], ['city_ahexikesi', 2], ['city_huzhan', 2]], // 浩罕汗国：浩罕、柘折城、奥什、阿赫西克特、忽毡
    shi_clan: [['city_tashkent', 3], ['city_kanka', 3]], // 石氏：柘折城、康卡
    khoja: [['city_paixiucheng', 2], ['city_shule', 3], ['city_xiuxun', 1]], // 和卓：涓笃、盘橐、休循
    fanyanna: [['city_fanyanna', 3]], // 梵衍那：巴米扬
    zhaowu: [['city_samaerhan', 3], ['city_huzhan', 1], ['city_jieshuangna', 2]], // 昭武：撒马尔罕、忽毡、羯霜那
    qiepantuo: [['city_humicheng', 3]], // 护密：护密
    gurkha: [['city_kathmandu', 3], ['city_gyirong', 2]], // 廓尔喀：加德满都、济咙
    malla: [['city_kathmandu', 3]], // 马拉王国：加德满都
    khon: [['city_sajia', 3]], // 萨迦：萨迦
    xiadun: [['city_tingbu', 3], ['city_yadong', 1]], // 不丹：廷布、卓木
    tufa_d: [['city_qingtang', 3], ['city_ledou', 3]], // 南凉：青唐城、乐都
    qifu_d: [['city_fuhan', 3], ['city_lanzhou', 3], ['city_lintao', 2], ['city_ledou', 2], ['city_longxi', 2]], // 西秦：枹罕、皋兰、狄道、乐都、襄武
    xianlingqiang: [['city_yunwu', 3], ['city_lingzhou', 3]], // 先零羌：允吾、回乐
    jinchuan_g: [['city_leweizhai', 3]], // 金川：勒乌围
    xiangxiong: [['city_qionglong', 3]], // 象雄：穹窿银
    ladakh: [['city_leh', 3]], // 拉达克王国：列城
    khoshut: [['city_fusicheng', 3], ['city_dangxiong', 3]], // 和硕特：伏俟城、当雄
    lang_clan: [['city_pibo', 3], ['city_sangzhuzi', 2]], // 帕木竹巴：匹播、桑珠孜
    gar_kham: [['city_derge', 3], ['city_ganzi', 1], ['city_kangyanchuan', 1]], // 德格土司：德格、甘孜、察木多
    supi: [['city_payangyi', 2], ['city_mapangyongcuo', 2]], // 苏毗：帕羊驿、玛旁雍错
    tsangpa: [['city_sangzhuzi', 3]], // 藏巴汗：桑珠孜
    galangdiba: [['city_galangzong', 3], ['city_metuo', 2], ['city_juemuzong', 1]], // 波密土司：噶朗宗、墨脱、觉木宗
    fuguo: [['city_mangkangzong', 3], ['city_batang', 1], ['city_ganzi', 1]], // 附国：芒康宗、巴塘、甘孜
    bailang: [['city_adunzi', 3], ['city_batang', 3], ['city_litangzong', 2]], // 白狼：阿墩子、巴塘、理塘宗
    xiaobolu: [['city_nieduo', 3], ['city_puticheng', 3], ['city_lianyun', 2]], // 勃律：孽多、菩提营、连云堡
    kongsa: [['city_ganzi', 3]], // 孔萨土司：甘孜
    gling: [['city_jiegu', 3]], // 玉树二十五族：结古宗
    luohu: [['city_khorat', 3], ['city_ayutthaya', 2]], // 罗斛：呵叻城、阿瑜陀耶
    ailao: [['city_baoshan', 3], ['city_tengyuecheng', 2], ['city_zhanda', 2], ['city_mengshe', 1]], // 哀牢：永昌、腾越城、盏达、蒙舍城
    dali: [['city_tonghai', 3], ['city_dali_city', 3], ['city_weichu', 2]], // 大理：通海城、羊苴咩、威楚
    dongxu: [['city_dongxu_old', 3], ['city_bago', 3], ['city_ava', 3]], // 东吁：凯图玛蒂、勃固、因瓦
    meitai: [['city_kangla', 3]], // 曼尼普尔：康格拉
    dianguo: [['city_tuodongcheng', 3], ['city_tonghai', 2], ['city_weixian2', 2], ['city_weichu', 1]], // 滇国：滇池、通海城、曲靖、威楚
    konbaung: [['city_shwebo', 3]], // 贡榜：瑞波
    halapengcai: [['city_chingkham', 2], ['city_santaguan', 1], ['city_thaton', 1]], // 哈利奔猜王国：清坎寨、三塔关、直通
    hantawadi: [['city_bago', 3], ['city_thaton', 3], ['city_yangon', 2]], // 汉达瓦底：勃固、直通、大光
    nanzhao: [['city_mengshe', 3]], // 南诏：蒙舍城
    dai: [['city_mengle', 3], ['city_yinsheng', 1]], // 傣族：勐泐城、银生城
    taiyuan: [['city_chingkham', 3], ['city_mengle', 2], ['city_langbolabang', 1]], // 泰沅：清坎寨、勐泐城、琅勃拉邦
    suke: [['city_shuanghe', 3], ['city_thaton', 2], ['city_ayutthaya', 1]], // 素可泰：素可泰、直通、阿瑜陀耶
    luchuan: [['city_mengmao', 3]], // 麓川：勐卯
    cuanshi: [['city_weixian2', 3], ['city_tuodongcheng', 2]], // 爨族：曲靖、滇池
    champa: [['city_dupan', 3], ['city_myson', 3], ['city_xianglin', 2]], // 占婆：阇槃、美山、象林
    ketagalan: [['city_mengjia', 3]], // 凯达格兰：艋舺
    ryukyu: [['city_shuri', 3]], // 琉球：首里
    dengmaoqi: [['city_shaxian', 3], ['city_yanping', 2], ['city_jianning', 2], ['city_tingzhou', 1]], // 铲平军：沙戍堡、延平、建宁、黄连
    paiwan: [['city_mudan', 3]], // 排湾：牡丹社
    ming_zheng: [['city_tainan', 3], ['city_zhangzhou', 3], ['city_penghu', 2], ['city_zhuluo', 2]], // 明郑：承天、厦门、澎湖、诸罗
    nanyue: [['city_longchuan', 3], ['city_panyu', 3], ['city_hengpuguan', 2], ['city_huangxiguan', 2]], // 南越：龙川、番禺、横浦关、湟溪关
    chen: [['city_qujiang', 3], ['city_huzhou', 3], ['city_nanjing', 3]], // 南陈：韶关、湖州、金陵
    panyao: [['city_hezhou', 3], ['city_mailingguan', 1]], // 盘瑶：临贺、麦岭关
    baiyue: [['city_panyu', 3], ['city_cangwu', 2], ['city_bushan', 2], ['city_fuzhou', 2]], // 百越：番禺、苍梧、布山、冶城
    zheng_guo: [['city_xinzheng', 3], ['city_weinan', 3], ['city_hulaoguan', 2], ['city_xuchang', 1]], // 郑国：新郑、渭南、虎牢关、许昌
    xiou: [['city_bushan', 3], ['city_cangwu', 2], ['city_hezhou', 2], ['city_tanzhong', 1], ['city_guyanguan', 2]], // 西瓯：布山、苍梧、临贺、潭中、古严关
    gouding: [['city_guangnan', 3], ['city_wanwen', 2], ['city_tianyang', 2]], // 句町：广南、宛温、田阳
    luodian: [['city_dafang', 3]], // 罗甸：大方城
    taiping: [['city_jintian', 3], ['city_yongan', 3], ['city_nanjing', 3]], // 太平天国：金田村、永安、金陵
    luoyue: [['city_huashan', 3], ['city_shenglong', 3], ['city_zhennanguan', 1]], // 骆越：花山、昇龙、镇南关
    dacheng: [['city_tanzhong', 2], ['city_zhaoqing', 2], ['city_yongan', 1]], // 大成：潭中、肇庆、永安
    dayue: [['city_hoalu', 3], ['city_shenglong', 3], ['city_yuntun', 2], ['city_qinzhan', 2]], // 大越：华闾、昇龙、云屯、芹站
    shierShijun: [['city_hoalu', 1]], // 十二使君：华闾
    liren: [['city_gaoliang', 3], ['city_yazhou', 2]], // 俚族：高凉、珠崖
    yelang: [['city_puding', 3]], // 夜郎：普定
    ba: [['city_chongqing', 3], ['city_fuling', 3], ['city_dangqu', 2], ['city_guozhou', 2], ['city_yiling', 1], ['city_diaoyucheng', 2]], // 巴国：重庆、涪陵、宕渠、南充、夷陵、钓鱼城
    qiuchi: [['city_qiuchi', 3], ['city_baishuiguan', 1]], // 仇池：上禄、白水关
    bandun: [['city_dangqu', 3], ['city_hanchang', 3]], // 板楯：宕渠、汉昌
    dashun: [['city_shangluo', 3], ['city_xiangyang', 3], ['city_changan', 3]], // 大顺：商邑、襄阳、长安
    guiyi: [['city_dunhuang', 3], ['city_jinchangcheng', 2], ['city_yumenguan', 2], ['city_xingxingxia', 1], ['city_chijin', 1]], // 归义军：敦煌、晋昌、玉门关、五峰燧、赤金堡
    helian: [['city_tongwancheng', 3], ['city_jingbianbao', 2]], // 胡夏：统万城、靖边堡
    juqu_d: [['city_biaoshi', 3], ['city_chijin', 1], ['city_jianshuijinguan', 1], ['city_zhangye', 3], ['city_wuwei', 3]], // 北凉：表氏、赤金堡、肩水金关、张掖、姑臧
    tianxiong: [['city_daming', 3], ['city_anyang', 2], ['city_liaocheng', 2], ['city_puyang', 2], ['city_linqing', 2]], // 魏博：大名、安阳、聊城、濮阳、临清
    ranwei_d: [['city_anyang', 3], ['city_puyang', 2], ['city_daming', 2], ['city_liyang', 1], ['city_linqing', 2], ['city_liaozhou', 1], ['city_tongdi', 1], ['city_yuxian_sx', 1], ['city_duanshi', 1]], // 冉魏：安阳、濮阳、大名、巨鹿、临清、辽州、铜鞮、盂县、端氏
    jin: [['city_quwo', 3]], // 晋国：曲沃
    chimei: [['city_ju', 3], ['city_boyang', 3]], // 赤眉：莒城、奉高
    song_guo: [['city_shangqiu', 3], ['city_pengcheng', 3], ['city_dingtao', 2], ['city_yucheng', 2]], // 宋国：商丘、彭城、定陶、虞城
    qi: [['city_linzi', 3], ['city_jimo', 3]], // 田齐：临淄、即墨
    qi_zhangbu: [['city_juli', 3], ['city_linzi', 2]], // 张齐：巨里、临淄
    baibo: [['city_liyang', 3], ['city_xinzheng', 2], ['city_nanyang', 2]], // 黄巾：巨鹿、新郑、宛城
    yun: [['city_lushi', 3], ['city_dunhuang', 3]], // 允戎：陆浑关、敦煌
    han: [['city_xiayangdu', 3], ['city_linfen', 3], ['city_xinzheng', 3]], // 韩国：龙门、临汾、新郑
    bailian: [['city_xiangyang', 1], ['city_zaoyang', 2], ['city_yunyang', 2], ['city_junzhou', 1]], // 白莲：襄阳、枣阳、郧阳、武当
    shen: [['city_nanyang', 3], ['city_jinzhou_shanxi', 1], ['city_kunyang', 2], ['city_zaoyang', 3]], // 申国：宛城、安康、昆阳、枣阳；枣阳即申伯封谢一带
    you: [['city_beijing', 3], ['city_wenan', 3], ['city_juyongguan', 2]], // 幽州军：北京、文安、居庸关；文安即易京一带
    gongsun_d: [['city_liaoyang', 3], ['city_pyongyang', 2], ['city_tashi', 2], ['city_dengzhou', 2], ['city_anshicheng', 1], ['city_beishacheng', 1], ['city_ningyuan', 1]], // 公孙氏：襄平、平壤、沓氏、蓬莱、安市城、卑沙城、宁远城
    erzhu: [['city_xiurongchuan', 3], ['city_taiyuan', 3], ['city_yanmenguan', 1], ['city_luoyang', 2]], // 尔朱契胡：秀容川、晋阳、雁门关、洛阳
    yan: [['city_beijing', 3], ['city_baoding', 3], ['city_zijingguan', 2]], // 燕国：北京（蓟）、保定（燕下都武阳一带）、紫荆关。范阳留给大燕
    douxia: [['city_hejian', 3], ['city_pingyuan', 3]], // 窦夏：乐成、平原城
    handong: [['city_pingyuan', 3], ['city_handan', 2]], // 汉东：平原城、邯郸
    yang_aner: [['city_dengzhou', 3], ['city_linzi', 2], ['city_jimo', 2], ['city_wendeng', 2]], // 红袄军：蓬莱、临淄、即墨、文登
    wuling: [['city_chenzhou2', 3]], // 五溪：沅陵
    fangla: [['city_qingxi', 3], ['city_hangzhou', 2], ['city_yixian', 2], ['city_quzhou', 2], ['city_wuzhou', 2], ['city_chuzhou_zj', 2]], // 睦州义军：帮源洞、杭州、黟寨、信安、金华、丽水
    ouyue: [['city_wenzhou', 3]], // 瓯越：永嘉
    liusong: [['city_changzhou', 3], ['city_pengcheng', 2], ['city_nanjing', 3]], // 刘宋：延陵、彭城、金陵
    yue: [['city_kuaiji', 3]], // 越国：会稽
    zhangshicheng: [['city_sana', 3], ['city_hailing', 3]], // 张周：三阿、海陵
    xu_guo: [['city_sizhou', 3], ['city_xiapi', 2]], // 徐国：泗州、下邳
    wu: [['city_gusu', 3], ['city_changzhou', 2]], // 吴国：姑苏、延陵
    huangwang: [['city_xianxia', 3]], // 大齐：仙霞关
    linshihong: [['city_raozhou', 3], ['city_hongzhou', 3], ['city_qianzhou', 3], ['city_linchuan', 2], ['city_chaisang', 2], ['city_luling', 2]], // 林楚：鄱阳、豫章、南康、临川、柴桑、庐陵
    shuntian: [['city_changhua_tw', 3], ['city_zhuluo', 2]], // 顺天军：彰化、诸罗
    she_ethnic: [['city_chimushan', 3]], // 畲族：敕木山
    kong_d: [['city_qufu', 3]], // 鲁国：曲阜
    cen_d: [['city_cen', 3], ['city_tianyang', 3]], // 岑氏：凌云、田阳
    golog: [['city_huashixia', 3], ['city_buerhanbuda', 3], ['city_maqu', 1]], // 果洛：花石峡、白海堡、玛曲
    buriat: [['city_chita', 3], ['city_xiaoyenisei', 3], ['city_wulihong', 2], ['city_shilekahe', 1]], // 布里亚特：赤塔、贝加尔、乌利洪、石勒喀堡
    oirat_ming: [['city_kobdo', 3], ['city_wubusabo', 3]], // 卫拉特：科布多、乌布萨泊
    yizhi: [['city_yuanzhishi', 2], ['city_taizaifu', 2], ['city_xiongben', 1]], // 邪马台：原之辻、太宰府、熊本
    shanshan: [['city_loulan', 3]], // 鄯善：扜泥城
    ava: [['city_ava', 3], ['city_shwebo', 2], ['city_pagan', 2], ['city_srikshetra', 2]], // 阿瓦王国：因瓦、瑞波、蒲甘、室利差罗
    mon: [['city_thaton', 3], ['city_bago', 2], ['city_yangon', 1]], // 孟族：直通、勃固、大光
    hor: [['city_suozong', 3], ['city_qiongbu', 2], ['city_heizong', 2], ['city_riwoche', 1]], // 霍尔三十九族：索宗、丁青宗、黑河宗、类乌齐
    pyu: [['city_srikshetra', 3], ['city_shwebo', 3], ['city_ava', 1]], // 骠族：室利差罗、瑞波、因瓦
    nongzhigao: [['city_guangyuan', 3], ['city_yongzhou', 3]], // 大南国：广源、晋兴
    weitou: [['city_weitoucheng', 3]], // 尉头：阿合奇
    yumi: [['city_yumi', 3], ['city_jingjue', 1], ['city_yutian2', 1]], // 扜弥：阿赫雅尔、精绝、于阗
    qiemo: [['city_qiemo', 3], ['city_ruoqiang', 1]], // 且末：播仙、卡克里克
    pishan: [['city_pishan', 3], ['city_xiye', 1]], // 皮山：固玛、叶城
    ruoqiang: [['city_ruoqiang', 3], ['city_gasikou', 2], ['city_sapi', 2]], // 婼羌：卡克里克、噶斯口、萨毗营
    weili: [['city_weili', 3], ['city_yanqi', 1], ['city_weixu', 1]], // 尉犁：库尔勒、员渠城、危须
    wensu: [['city_dawushenkate', 3]], // 温宿：大乌什
    duerbote: [['city_wubusabo', 3], ['city_buergenjuntai', 2], ['city_jinshan', 2], ['city_wusun_beisai', 1]], // 杜尔伯特：乌布萨泊、布尔根、额尔齐斯、乌孙北塞
    xiye: [['city_xiye', 3], ['city_hepancheng', 1]], // 西夜：叶城、石头城
    xingliao: [['city_longwan', 3], ['city_liaoyang', 3], ['city_shenyang', 1], ['city_wugucheng', 1]], // 兴辽：龙湾、襄平、沈阳、乌骨城
    xihai_d: [['city_fuhan', 3], ['city_ledu', 2], ['city_fusicheng', 3]], // 吐谷浑：枹罕、浇河、伏俟城
    buhala: [['city_bukhara', 3], ['city_jizhake', 2]], // 布哈拉埃米尔国：布哈拉、吉扎克
    badakhshan: [['city_fayzabad', 3], ['city_humicheng', 2], ['city_huoluoge', 2], ['city_huoguocheng', 2]], // 巴达克山：法扎巴德、护密、霍罗格、德拉普萨卡
    weiwuer: [['city_yuergun', 3], ['city_gaochangcheng', 2], ['city_yiluolucheng', 1]], // 维吾尔：玉尔滚、高昌、伊逻卢
    dulan_d: [['city_kandaha', 3]], // 杜兰尼：坎大哈
    biluzhi: [['city_kuida', 3], ['city_lanbaqiya', 2]], // 俾路支：奎达、兰巴基亚
    xisi: [['city_zhalange', 3], ['city_bosite', 2], ['city_bam_citadel', 2]], // 萨法尔：扎兰格、博斯特、巴姆
    huluo: [['city_helate', 3]], // 古尔：菲鲁兹库赫
    wuyue: [['city_hangzhou', 3], ['city_dusong', 1]], // 吴越：杭州、独松关
    hou_liang: [['city_yongcheng', 3], ['city_bianliang', 3], ['city_luoyang', 3], ['city_shayuan', 2]], // 朱梁：永城、开封、洛阳、同州
    zhongxiang: [['city_dingkou', 3], ['city_wuling', 3]], // 鼎州义军：鼎口寨、常德
    nantang: [['city_nanjing', 3], ['city_yangzhou', 2], ['city_hongzhou', 3], ['city_qingliuguan', 2]], // 南唐：金陵、广陵、豫章、清流关
    minyue: [['city_chongan', 3], ['city_pinghaiwei', 1]], // 闽越：崇安、平海卫
    funan: [['city_piyetuo', 3], ['city_giadinh', 2], ['city_sanpu', 1]], // 扶南：毗耶陀、嘉定、三菩
    lancang: [['city_langbolabang', 3]], // 澜沧：琅勃拉邦
    ahaomu: [['city_geergang', 3], ['city_kaliabor', 2]], // 阿豪姆：戈尔冈、卡利亚博尔
    elunchunzu: [['city_huma', 3], ['city_yeren_base', 2], ['city_gaxian', 2], ['city_moergen', 1]], // 鄂伦春：呼玛、瑷珲、嘎仙洞、莫尔根
    tajikezu: [['city_huoluoge', 3], ['city_humicheng', 2], ['city_hepancheng', 2], ['city_fayzabad', 1]], // 塔吉克：霍罗格、护密、石头城、法扎巴德
    jingpozu: [['city_mizhina', 3], ['city_guikushan', 2], ['city_zhanda', 2], ['city_mengmao', 1]], // 景颇：密支那、鬼哭山、盏达、勐卯
    xingwei: [['city_mubang', 3], ['city_mengmao', 2], ['city_kaungton', 1]], // 兴威：木邦、勐卯、老官屯
    saerbadaer: [['city_baihage', 3], ['city_nishabuer', 2], ['city_tusi', 2], ['city_damugan', 2]], // 萨尔巴达尔：白哈格、尼沙布尔、图斯、达姆甘
    yilihanguo_d: [['city_malagai', 3], ['city_dabulishi', 3], ['city_zanzhan', 3]], // 伊利汗国：马拉盖、大不里士、赞詹
    wulaertu: [['city_ani', 3]], // 亚美尼亚：阿尼
    wulaertu_guo: [['city_tushpa', 3], ['city_ailiwen', 3], ['city_ahlat', 2], ['city_khoy', 2]], // 乌拉尔图：图什帕、埃里温、阿赫拉特、霍伊
    gelujiya: [['city_kutayixi', 3], ['city_dibilisi', 3]], // 格鲁吉亚：库塔伊西、第比利斯
    bendou: [['city_telabuzong', 3], ['city_themiskyra', 2], ['city_gymnias', 1]], // 特拉布宗：特拉布宗、忒弥斯基拉、金姆尼亚斯
    saipulusi: [['city_nikexiya', 3]], // 塞浦路斯：尼科西亚
    bendou_d: [['city_amaxiya', 3]], // 本都：阿马西亚
    heti: [['city_hatusha', 3]], // 赫梯：哈图沙
    fulijiya: [['city_geerdiweng', 3], ['city_ankala', 2], ['city_kailaina', 2], ['city_synnada', 2], ['city_amorium', 2]], // 弗里吉亚：戈尔迪乌姆、安卡拉、凯莱奈、辛纳达、阿莫里乌姆
    ldiya: [['city_sifaerde', 3]], // 吕底亚：斯法尔德
    pajiama: [['city_peierjiameng', 3], ['city_yifusuo', 2], ['city_sifaerde', 2], ['city_magnesia_sipylum', 2], ['city_colossae', 1]], // 帕加马：佩尔加蒙、以弗所、斯法尔德、马格尼西亚、科洛赛
    luomu: [['city_nixiya', 3], ['city_yikeniwumu', 3]], // 罗姆：尼凯亚、伊科尼乌姆
    osman: [['city_seyute', 3], ['city_buersa', 3], ['city_aidiernei', 3], ['city_junshitandingbao', 3]], // 奥斯曼：瑟于特、布尔萨、埃迪尔内、君士坦丁堡
    sailiugu: [['city_babilun', 3], ['city_bageda', 3], ['city_antiejiya', 3], ['city_apamea', 2]], // 塞琉古帝国：巴比伦、巴格达、安提俄基亚、阿帕梅亚
    yalan: [['city_damasikusi', 3], ['city_resaina', 3]], // 亚兰：大马士革、雷萨伊纳
    xibolai: [['city_qaqun', 3], ['city_yelusaleng', 3]], // 以色列：卡昆、耶路撒冷
    yelusalengwg: [['city_yelusaleng', 3], ['city_tuile', 3], ['city_ake', 3]], // 耶路撒冷王国：耶路撒冷、推罗、阿卡
    shengdian_qishi: [['city_kolossi', 3], ['city_yelusaleng', 1], ['city_ake', 1], ['city_jiasa', 2]], // 圣殿骑士团：科洛西、耶路撒冷、阿卡、加沙
    maerta_qishi: [['city_rhodes', 3], ['city_ake', 2], ['city_halikanasu', 2]], // 圣约翰：罗得城、阿卡、哈利卡纳苏斯
    aiji: [['city_wasaite', 2], ['city_mansoura', 3], ['city_mengfeisi', 3], ['city_peiluximu', 2]], // 埃及：瓦塞特、曼苏拉、孟菲斯、佩鲁西姆
    tuolemi: [['city_mengfeisi', 3], ['city_yalishanda', 3]], // 托勒密：孟菲斯、亚历山大
    mari_ancient: [['city_rahba', 3], ['city_anate', 2]], // 马里王国：拉赫巴、阿纳特
    jialedi: [['city_babilun', 3], ['city_taima', 2]], // 迦勒底：巴比伦、泰马
    jiaxite: [['city_babilun', 3], ['city_anbar', 2]], // 加喜特：巴比伦、安巴尔
    paermila: [['city_tademoer', 3], ['city_yalishanda', 2]], // 帕尔米拉：塔德莫尔、亚历山大
    abasi: [['city_merv', 3], ['city_bageda', 3], ['city_samaila', 3]], // 阿拔斯：木鹿、巴格达、萨迈拉
    xikesuosi: [['city_awalisi', 3], ['city_mengfeisi', 2], ['city_jiasa', 2]], // 喜克索斯：阿瓦里斯、孟菲斯、加沙
    yashu: [['city_yashucheng', 3], ['city_niniwei', 3], ['city_aidesa', 2]], // 亚述：亚述城、尼尼微、埃德萨
    mamuluke: [['city_mansoura', 3], ['city_mengfeisi', 3], ['city_damasikusi', 2]], // 马穆鲁克：曼苏拉、孟菲斯、大马士革
    midi: [['city_hamadan', 3], ['city_leiyi', 2], ['city_phraaspa', 2], ['city_kangavar', 3]], // 米底：哈马丹、雷伊、普拉斯帕、坎加瓦尔
    sardis_satrapy: [['city_sifaerde', 3], ['city_colossae', 3], ['city_magnesia_sipylum', 2]], // 吕底亚总督军：斯法尔德、科洛赛、马格尼西亚
    sashan: [['city_feiluzhabade', 3], ['city_bosibolisi', 3], ['city_bageda', 3]], // 萨珊：菲鲁扎巴德、波斯波利斯、巴格达
    mihran: [['city_leiyi', 3], ['city_barda', 2], ['city_semnan', 1], ['city_lihaimen', 1]], // 米赫兰：雷伊、巴尔达、塞姆南、里海门
    safawei_d: [['city_dabulishi', 3], ['city_jiaziwen', 3], ['city_yisifahan', 3], ['city_baku', 2]], // 萨法维：大不里士、加兹温、伊斯法罕、巴库
    sumeier: [['city_wuluke', 3], ['city_wuer', 2]], // 乌鲁克：乌鲁克、乌尔城
    ayoubu: [['city_mengfeisi', 3], ['city_damasikusi', 3], ['city_alepo', 2]], // 阿尤布：孟菲斯、大马士革、阿勒颇
    aosiruowen: [['city_aidesa', 3], ['city_resaina', 1], ['city_zeugma', 1]], // 奥斯若恩：埃德萨、雷萨伊纳、泽乌格马
    ailan: [['city_susa', 3]], // 埃兰：苏萨
    kesa: [['city_yidier', 3], ['city_xiemianjieer', 3], ['city_daerban', 1], ['city_saerkeer', 3]], // 可萨：伊蒂尔、谢缅杰尔、打耳班、萨尔克尔
    aiaoniya: [['city_miletus', 3], ['city_yifusuo', 3], ['city_kelazuomeinai', 2], ['city_chios', 2]], // 爱奥尼亚：米利都、以弗所、克拉佐美奈、希俄斯
    jialatai: [['city_ankala', 3]], // 加拉太：安卡拉
    nabatai: [['city_peitra', 3], ['city_damasikusi', 2], ['city_taima', 2], ['city_jiasa', 1]], // 纳巴泰王国：佩特拉、大马士革、泰马、加沙
    xike: [['city_gujranwala', 3], ['city_laheer', 3]], // 锡克帝国：古杰兰瓦拉、拉合尔
    sur: [['city_deli', 3], ['city_walanaxi', 2], ['city_ayuta', 2], ['city_ambala', 1]], // 苏尔帝国：德里、瓦拉纳西、阿逾陀、安巴拉
    deli: [['city_deli', 3], ['city_bathinda', 1]], // 德里苏丹国：德里、巴廷达
    mowoer: [['city_gaofu', 3], ['city_agela', 3], ['city_deli', 3], ['city_laheer', 3]], // 莫卧儿帝国：喀布尔、阿格拉、德里、拉合尔
    zhamolin: [['city_guli', 3]], // 卡利卡特：古里
    dongchahatai: [['city_alimalig_xj', 3], ['city_ahexikesi', 1]], // 东察合台汗国：阿力麻里、阿赫西克特
    jieri: [['city_ambala', 3], ['city_qunvcheng', 3]], // 戒日帝国：安巴拉、曲女城
    mojietuo: [['city_wangshecheng', 3]], // 摩揭陀王国：王舍城
    kongque: [['city_huashicheng', 3]], // 孔雀帝国：华氏城
    houmojietuo: [['city_putijiaye', 3], ['city_wangshecheng', 3], ['city_huashicheng', 3], ['city_zhanbo', 2]], // 摩揭陀国：菩提伽耶、王舍城、华氏城、瞻波
    muxikani: [['city_aluoer', 3]], // 穆西卡尼：阿罗尔
    boluo: [['city_gaodacheng', 3], ['city_suomapuli', 2], ['city_huashicheng', 2]], // 波罗帝国：高达城、索玛普利、华氏城
    gaoda: [['city_gaodacheng', 3], ['city_putijiaye', 2], ['city_bishnupur', 2], ['city_suomapuli', 1]], // 高达王国：高达城、菩提伽耶、比什努普尔、索玛普利
    jiashi_d: [['city_walanaxi', 3]], // 迦尸国：瓦拉纳西
    zhuluo: [['city_tanjiawuer', 3]], // 朱罗：坦贾武尔
    pandiya: [['city_madula', 3], ['city_tanjiawuer', 2], ['city_quilon', 2], ['city_anulade', 2], ['city_jinqi', 1]], // 潘地亚：马杜赖、坦贾武尔、小葛兰、阿努拉德、金奇
    dedan: [['city_taima', 3], ['city_maidina', 1]], // 德丹王国：泰马、麦地那
    maidina: [['city_maidina', 3]], // 正统哈里发国：麦地那
    gulaishi: [['city_maijia', 3], ['city_maidina', 2], ['city_jida', 2]], // 古莱什部落：麦加、麦地那、吉达
    xiemian: [['city_xiemianjieer', 2], ['city_madjar', 1]], // 萨维尔：谢缅杰尔、马贾尔
    salai: [['city_salaichuke', 3], ['city_yidier', 2], ['city_uralsk', 2], ['city_salai', 2]], // 诺盖汗国：萨莱楚克、伊蒂尔、乌拉尔斯克、萨莱
    aztec: [['city_tenochtitlan', 3], ['city_veracruz', 2], ['city_acapulco', 2]], // 阿兹特克：特诺奇提特兰、韦拉克鲁斯、阿卡普尔科
    inca: [['city_cusco', 3], ['city_quito', 3], ['city_tumebamba', 3]], // 印加：库斯科、基多、托梅班巴
    maya: [['city_palenque', 3], ['city_copan', 3]], // 玛雅：帕伦克、科潘
    mapuche: [['city_tucapel', 3], ['city_kelipuli', 2]], // 马普切：图卡佩尔、科利普利
    muisca: [['city_bacata', 3], ['city_hongsa', 3]], // 穆伊斯卡：巴卡塔、洪萨
    tupi: [['city_guanabara', 3], ['city_kabufoliwu', 2], ['city_angra_dos_reis', 2], ['city_ubatuba', 2], ['city_saopaulo', 2], ['city_salvador', 2]], // 图皮：瓜纳巴拉、卡布弗里乌、安格拉杜斯雷斯、乌巴图巴、圣保罗、萨尔瓦多
    manding: [['city_kangaba', 3], ['city_niani', 3], ['city_timbuktu', 2]], // 马里：康加巴、尼亚尼、廷巴克图
    arakan: [['city_miaowu', 3], ['city_jidagang', 2], ['city_bago', 2]], // 阿拉干：妙乌、吉大港、勃固
    ethiopia: [['city_debuleilibanuosi', 2], ['city_aksum', 3], ['city_fasil_fort', 3]], // 埃塞俄比亚：德布雷利巴诺斯、阿克苏姆、法西尔堡
    zhagewei: [['city_lalibeila', 3], ['city_aksum', 2]], // 扎格维：拉利贝拉、阿克苏姆
    adal: [['city_zeila', 3], ['city_lalibeila', 2], ['city_debuleilibanuosi', 2]], // 阿达尔：塞拉、拉利贝拉、德布雷利巴诺斯
    malacca: [['city_malacca', 3]], // 满剌加：马六甲
    sanfoqi: [['city_jambi', 3], ['city_sanfoqi', 3]], // 三佛齐：占卑、巨港
    medang: [['city_kalasan', 3], ['city_madiun', 3], ['city_teluowulan', 2]], // 马打蓝：卡拉桑、马迪乌恩、特罗武兰
    ternate: [['city_deernate', 3], ['city_ambon', 2]], // 特尔纳特：德尔纳特、安汶
    sulu: [['city_huoluo', 3]], // 苏禄苏丹国：霍洛
    maynila: [['city_manila', 3]], // 马尼拉土邦：马尼拉
    gurjara: [['city_qunvcheng', 3], ['city_patan', 1]], // 瞿折罗：曲女城、帕坦
    suomunate: [['city_patan', 3]], // 索兰基：帕坦
    sengjialuo: [['city_anulade', 3]], // 僧伽罗：阿努拉德
    taino_d: [['city_yala', 3], ['city_portroyal', 2], ['city_havana', 2]], // 泰诺：亚拉、皇家港、哈瓦那
    guanche: [['city_telde', 3]], // 关切人：特尔德
    chamorro: [['city_hagatna', 3]], // 查莫罗：阿加尼亚
    kushi: [['city_mailuoe', 3], ['city_mengfeisi', 3]], // 库施：麦罗埃、孟菲斯
    aolisha: [['city_puli', 3], ['city_danta', 3]], // 东恒伽：普里、丹塔普拉
    kanata: [['city_hengbi', 3], ['city_jinqi', 2], ['city_madras', 2], ['city_guoa', 2]], // 维查耶纳伽尔：亨比、金奇、马德拉斯、果阿
    adile: [['city_bijiabuer', 3], ['city_guoa', 2], ['city_bidar', 2], ['city_jinqi', 2]], // 比贾普尔：比贾布尔、果阿、比达尔、金奇
    yilisi: [['city_aolinpiya', 3], ['city_zakynthos', 1]], // 埃利斯：奥林匹亚、扎金索斯
    nuowei: [['city_boergong', 2], ['city_beiergen', 2], ['city_oslo', 3]], // 挪威：博尔贡、卑尔根、奥斯陆
    keernuwaye: [['city_kanpeier', 1], ['city_carhaix', 1], ['city_rennes', 1]], // 康沃尔：坎佩尔、卡赖、雷恩
    wuer: [['city_wuer', 3], ['city_wuluke', 3], ['city_susa', 2], ['city_babilun', 2], ['city_wasit', 1]], // 新苏美尔帝国：乌尔城、乌鲁克、苏萨、巴比伦、瓦西特
    yilaka: [['city_suojiamosuo', 3]], // 伊拉卡：索加莫索
    gualani: [['city_yiguasu', 3], ['city_buenosaires', 1]], // 瓜拉尼：伊瓜苏、布宜诺斯艾利斯
    bulu: [['city_meng', 3], ['city_gujranwala', 2], ['city_laheer', 1]], // 保拉瓦：蒙格、古杰兰瓦拉、拉合尔
    kanan: [['city_tuile', 3], ['city_ake', 2], ['city_beirut', 1]], // 推罗：推罗、阿卡、贝鲁特
    feilisidin: [['city_jiasa', 3], ['city_qaqun', 2], ['city_al_arish', 1]], // 非利士：加沙、卡昆、阿里什
    mallabhum: [['city_bishnupur', 3], ['city_danmoledi', 1]], // 末罗王国：比什努普尔、耽摩栗底
    vidin_tsardom: [['city_baba_vida', 3], ['city_drobeta', 1], ['city_sofia', 1]], // 维丁国：巴巴维达、德罗贝塔、索非亚
    samtskhe: [['city_akhaltsikhe', 3], ['city_erzurum', 1]], // 萨姆茨赫：阿哈尔齐赫、埃尔祖鲁姆
    tomara_gwalior: [['city_gwalior_fort', 3], ['city_agela', 1]], // 托摩罗：瓜廖尔堡、阿格拉
    qutb_shahi: [['city_golconda', 3], ['city_madras', 2], ['city_danta', 2], ['city_jinqi', 1]], // 戈尔康达：戈尔康达、马德拉斯、丹塔普拉、金奇
    minangkabau: [['city_pagaruyung', 3], ['city_jambi', 2], ['city_malacca', 1]], // 米南加保：帕加鲁荣、占卑、马六甲
    tutul_xiu: [['city_uxmal', 3], ['city_chichenitza', 1]], // 休族：乌斯马尔、奇琴伊察
    sijitai: [['city_asu', 2], ['city_oleshky', 2], ['city_heersongniesi', 2]], // 斯基泰：塔纳伊斯、奥列什基、赫尔松涅斯
    dasaleiti: [['city_peiliang', 3], ['city_uscana', 2], ['city_prilep', 1]], // 达萨雷提：佩利昂、乌斯卡纳、普里莱普
    kapaduoxiya: [['city_mazaka', 3]], // 卡帕多细亚：凯撒利亚马扎卡
    aolitai: [['city_lanbaqiya', 3], ['city_aola', 2]], // 奥里泰：兰巴基亚、奥拉
    dalriada: [['city_dunadd', 3]], // 达尔里阿达：邓纳德
    dublin: [['city_dublin', 3], ['city_york', 3]], // 都柏林王国：都柏林、约克
    scotland: [['city_scone', 3], ['city_aidingbao', 3]], // 苏格兰：斯昆、爱丁堡
    chanka: [['city_andahuaylas', 3], ['city_cusco', 1]], // 昌卡：安达瓦伊拉斯、库斯科
    ouchi: [['city_yamaguchi', 3], ['city_chijianguan', 2], ['city_taizaifu', 2], ['city_kyoto', 2]], // 大内：山口、赤间关、太宰府、京都
    gujarat: [['city_ahmedabad', 3], ['city_patan', 3], ['city_suomunate', 2], ['city_surat', 2], ['city_chittor', 2]], // 古吉拉特：艾哈迈达巴德、帕坦、索姆纳特、苏拉特、奇托尔
    wandan: [['city_wandan', 3], ['city_sanfoqi', 1], ['city_pidie', 1]], // 万丹：万丹、巨港、佩迪尔
    yaqi: [['city_yaqi', 3]], // 亚齐苏丹国：亚齐
    kosala: [['city_sheweicheng', 3], ['city_ayuta', 3], ['city_walanaxi', 2]], // 拘萨罗：舍卫城、阿逾陀、瓦拉纳西
    kalinga: [['city_danta', 3], ['city_puli', 2]], // 羯陵伽：丹塔普拉、普里
    anga: [['city_zhanbo', 3]], // 鸯伽：瞻波
    shunga: [['city_sangqi', 3], ['city_ayuta', 2], ['city_huashicheng', 3]], // 巽伽：桑奇、阿逾陀、华氏城
    sumo: [['city_danmoledi', 3], ['city_kolkata', 1]], // 苏摩国：耽摩栗底、加尔各答
    antigonid: [['city_kailaina', 3], ['city_salonica', 3], ['city_antiejiya', 2], ['city_corinth', 2]], // 安提柯：凯莱奈、佩拉、安提俄基亚、科林斯
    hou_jin: [['city_taiyuan', 3], ['city_luoyang', 3], ['city_bianliang', 3], ['city_yanmenguan', 2], ['city_zhangguojuncheng', 2], ['city_daming', 3]], // 沙陀晋：晋阳、洛阳、开封、雁门关、彰国军城、大名；大名是后晋邺都
    han_zhao: [['city_lishi', 3], ['city_linfen', 3], ['city_changan', 3]], // 汉赵：离石、临汾、长安
    dongjin: [['city_langya', 3], ['city_nanjing', 3], ['city_ying', 2]], // 东晋：琅琊、金陵、江陵
    yiqu: [['city_xingqing', 3], ['city_weirong', 1], ['city_fangqu', 3], ['city_xiaoguan', 1]], // 义渠：合水、威戎、方渠、萧关
    lvbu: [['city_xiapi', 3], ['city_tancheng', 2]], // 徐州军：下邳、郯城
    chengjia: [['city_baidicheng2', 3]], // 成家：白帝城
    qianshu: [['city_langzhong_gucheng', 3], ['city_chengdu', 3]], // 前蜀：隆城、成都
    xichu: [['city_pengcheng', 3], ['city_gusu', 2]], // 西楚：彭城、姑苏
    nanqi: [['city_huaiyin', 3]], // 萧齐：淮安
    wu_han: [['city_yangzhou', 3], ['city_hailing', 2], ['city_changzhou', 2], ['city_zhongli', 1]], // 刘吴：广陵、海陵、延陵、盱眙
    liuyao_jun: [['city_changzhou', 3], ['city_pengze', 2]], // 扬州军：延陵、彭泽
    machu: [['city_changsha', 3], ['city_guyanguan', 2]], // 马楚：长沙、古严关
    nanhan: [['city_panyu', 3], ['city_cangwu', 3], ['city_huangxiguan', 1]], // 南汉：番禺、苍梧、湟溪关
    fangguozhen: [['city_taizhou_zj', 3], ['city_qingyuan_zj', 2]], // 浙东：临海、宁波
    liang_shuofang: [['city_xiangyin', 3], ['city_baling', 3], ['city_ying', 3]], // 江陵梁：湘阴、巴陵、江陵
    liangshidu: [['city_tongwancheng', 3], ['city_changze', 2], ['city_jingbianbao', 2]], // 朔方梁：统万城、长泽、靖边堡
    qianliang: [['city_wuwei', 3]], // 前凉：姑臧
    liangzhou: [['city_lanzhou', 3], ['city_lintao', 2], ['city_lingju', 2]], // 凉州军：皋兰、狄道、令居
    dangchang_guo: [['city_diezhou', 3]], // 宕昌：迭部
    sanada: [['city_ueda', 3], ['city_osaka', 2]], // 真田家：上田城、大阪
    tokugawa: [['city_hamamatsu', 3], ['city_edo', 3]], // 德川家：浜松城、江户城
    amago: [['city_izumo', 3], ['city_himeji', 1], ['city_guizhicheng', 1]], // 尼子：月山富田、姬路城、备中高松城
    shimazu: [['city_satsuma', 3]], // 岛津家：鹿儿岛城
    mori: [['city_yoshida', 3]], // 毛利家：吉田郡山
    uesugi: [['city_kasugayama', 3]], // 上杉家：春日山
    takeda: [['city_tsutsujigasaki', 3], ['city_gaodao', 2], ['city_iida', 2], ['city_ueda', 2], ['city_junfucheng', 2]], // 武田家：躑躅崎馆、高岛、饭田、上田城、骏府
    toyotomi: [['city_atsuta', 3], ['city_himeji', 3], ['city_osaka', 3], ['city_kyoto', 2]], // 丰臣家：宫宿、姬路城、大阪、京都
    utsunomiya: [['city_utsunomiya', 3]], // 宇都宫家：宇都宫城
    nanchou: [['city_asuka', 3]], // 日本南朝：千早城
    nanbu_shi: [['city_genjo', 3], ['city_yanaginogosho', 2]], // 南部家：根城、柳之御所
    shoni: [['city_taizaifu', 3], ['city_yuanzhishi', 2], ['city_tsushima', 2]], // 少弐：太宰府、原之辻、金石馆
    heishi: [['city_toba', 3], ['city_chijianguan', 1]], // 平氏：鸟羽、赤间关
    imagawa: [['city_junfucheng', 3], ['city_hamamatsu', 2]], // 今川家：骏府、浜松城
    oda: [['city_atsuta', 3], ['city_fuwa', 2], ['city_kyoto', 2]], // 织田家：宫宿、不破关、京都
    hojo: [['city_hakone', 3]], // 北条家：箱根关
    mahan: [['city_yuezhi', 3]], // 马韩：大木岳
    xishan: [['city_fuchun', 3], ['city_phuyen', 2]], // 西山：富春、富安
    yuenan: [['city_fuchun', 3], ['city_giadinh', 3], ['city_donghai', 2]], // 越南：富春、嘉定、洞海城
    qianhui: [['city_xingqing', 3], ['city_lingzhou', 3]], // 回民：合水、回乐
    dongzu: [['city_leigong', 3], ['city_yuanzhou', 2], ['city_zhenyuan', 1]], // 侗族：雷公山、芷江、㵲溪
    shengmiao: [['city_jiading', 3], ['city_leigong', 3]], // 生苗：甲定、雷公山
    buyi_d: [['city_luobo', 3], ['city_puding', 2], ['city_sandou', 1]], // 布依：罗博、普定、三都
    shuizu: [['city_sandou', 3]], // 水族：三都
    gepids: [['city_marisia', 2], ['city_sirmium', 3]], // 格皮德：马里西亚、西尔米乌姆
    kalbids: [['city_palermo', 3], ['city_lilybaeum', 3], ['city_malta', 2]], // 卡尔比德：巴勒莫、利利拜乌姆、马耳他
    achaea: [['city_patras', 3], ['city_corinth', 2]], // 亚该亚同盟：帕特雷、科林斯
    aitolia: [['city_patras', 1], ['city_deerfei', 2], ['city_kefalonia', 2], ['city_apollonia_illyria', 1]], // 埃托利亚同盟：帕特雷、德尔斐、凯法利尼亚、阿波罗尼亚
    akechi: [['city_kitanosho', 1], ['city_kyoto', 2]], // 明智家：北之庄城、京都
    alans: [['city_madjar', 3]], // 阿兰部：马贾尔
    antioch_principality: [['city_antiejiya', 3], ['city_latajiya', 2], ['city_apamea', 2], ['city_magarsos', 2]], // 安条克公国：安提俄基亚、拉塔基亚、阿帕梅亚、马加尔索斯
    antonians: [['city_perusia', 2], ['city_yalishanda', 1]], // 安东尼军团：佩鲁西亚、亚历山大
    aquitani: [['city_bergerac', 2], ['city_oushi', 2], ['city_bordeaux', 2]], // 阿基坦诸部：贝热拉克、欧什、波尔多
    asai: [['city_fuwa', 3]], // 浅井家：不破关
    atropatene: [['city_phraaspa', 3], ['city_malagai', 2]], // 阿特罗帕特尼：普拉斯帕、马拉盖
    bactria: [['city_lanshi', 3], ['city_tamid', 2], ['city_suogediyanayan', 2], ['city_gaofu', 2]], // 巴克特里亚：蓝氏城、怛蜜、索格狄亚那岩、喀布尔
    baima_di: [['city_ganquanyi', 3], ['city_dangchang', 2]], // 白马氐：武都、阴平
    bastarnae: [['city_barlad', 2], ['city_baba_vida', 1]], // 巴斯塔奈部：伯尔拉德、巴巴维达
    beiyan: [['city_chaoyang', 3], ['city_jicheng', 2], ['city_youbeiping', 1], ['city_tuhe', 1], ['city_shanhaiguan', 1], ['city_ningyuan', 1]], // 北燕：朝阳、棘城、右北平、徒河、山海关、宁远城
    bingzhou_jun: [['city_daling', 3], ['city_yanmenguan', 1], ['city_taiyuan', 3], ['city_tongdi', 2], ['city_loufan', 2]], // 并州军：大陵、雁门关、晋阳、铜鞮、楼烦
    bobai_jun: [['city_xingqingfu2', 3], ['city_lingzhou', 2], ['city_keyimen', 1]], // 宁夏军：兴庆府、回乐、克夷门
    brionne: [['city_caen', 3], ['city_rouen', 1], ['city_harfleur', 1]], // 布里奥讷伯国：卡昂、鲁昂、阿夫勒尔
    bukhara_sogd: [['city_bukhara', 3], ['city_varaksha', 3], ['city_samaerhan', 2], ['city_nakhshab', 2]], // 布哈拉国：布哈拉、瓦拉赫沙、撒马尔罕、纳赫沙布
    camunni: [['city_brescia', 3]], // 卡穆尼部：布里克西亚
    canlang_qiang: [['city_ganquanyi', 3], ['city_dangchang', 2], ['city_diezhou', 1]], // 参狼羌：武都、阴平、迭部
    cantabri: [['city_vellica', 3]], // 坎塔布里部：韦利卡
    chengde: [['city_zhending', 3], ['city_fangzi', 2], ['city_xindu', 2], ['city_luze', 2]], // 成德军：真定、房子、信都、陆泽
    chengdu_ying: [['city_zhaoge', 3], ['city_zhiguan', 2], ['city_anyang', 3], ['city_tianjinguan', 2], ['city_linqing', 1], ['city_duanshi', 1]], // 成都王军：朝歌、轵关、安阳、天井关、临清、端氏
    dai_chenxi: [['city_daixian', 3], ['city_feihu', 2], ['city_pingxingguan', 1]], // 西汉代国：灵仙、飞狐、平型关
    dayu_ho: [['city_xidu', 3], ['city_yian', 1], ['city_shenglong', 2]], // 胡朝：蓝山、义安、昇龙
    dayueshi: [['city_jinchangcheng', 3], ['city_lanshi', 3]], // 大月氏：晋昌、蓝氏城
    dingyang: [['city_ningwuguan', 3], ['city_yanmenguan', 3], ['city_wuzhousai', 2], ['city_piantouguan', 1], ['city_pingxingguan', 1]], // 定杨：宁武关、雁门关、善无、偏头关、平型关
    dongdao_zongwang: [['city_saerdulu', 3], ['city_erguna', 2], ['city_daerhan', 1], ['city_linhuang', 1]], // 东道诸王：撒儿都鲁、捕鱼儿海、达尔罕、临潢府
    duanqi: [['city_mulingguan', 2]], // 段齐：大岘关
    east_anglia: [['city_ipswich', 3], ['city_norwich', 2]], // 东盎格利亚：伊普斯维奇、诺里奇
    emesa: [['city_emesa', 3]], // 埃梅萨王国：埃梅萨
    fanya_jun: [['city_qiaojun', 3], ['city_shangqiu', 1]], // 谯城军：谯县、商丘
    fatimids: [['city_mengfeisi', 3], ['city_kailuwan', 3]], // 法蒂玛：孟菲斯、凯鲁万
    fergana_aleda: [['city_ahexikesi', 3]], // 拔汗那国：阿赫西克特
    friuli: [['city_aquileia', 3]], // 弗留利公国：阿奎莱亚
    fuliu_jun: [['city_tongguan', 3], ['city_hanguguan', 1]], // 蒲坂军：潼关、函谷关
    fusong: [['city_lishui', 2], ['city_jiuzi', 3], ['city_jingkou', 1]], // 辅宋：溧水、姑孰、濡须口
    gaiwu_jun: [['city_jinsuoguan', 3], ['city_shayuan', 1], ['city_binzhou2', 1]], // 杏城义军：金锁关、同州、新平
    guanzhong_jun: [['city_lanzhou', 3], ['city_longxi', 2], ['city_tongguan', 2]], // 关中联军：皋兰、襄武、潼关
    gwynedd: [['city_kanafeng', 3], ['city_hawadeng', 2], ['city_buyiersi', 2]], // 圭内斯王国：卡那封、哈瓦登、布伊尔斯
    hafsids: [['city_jiataji', 3], ['city_cirta', 2], ['city_ruspina', 1]], // 哈夫斯苏丹国：迦太基、奇尔塔、鲁斯皮纳
    hanning: [['city_lueyang', 3], ['city_hanzhong', 3], ['city_baishuiguan', 1]], // 汉宁：略阳、南郑、白水关
    hansong: [['city_shunchang', 3], ['city_qiaojun', 3], ['city_bianliang', 3], ['city_shouxian', 3]], // 韩宋：顺昌、谯县、开封、寿春
    hatra: [['city_hatra', 3], ['city_singara', 1]], // 哈特拉王国：哈特拉、辛加拉
    hejian_yong: [['city_weinan', 3], ['city_hejian', 3], ['city_changan', 2]], // 河间王军：渭南、乐成、长安
    helin_hanting: [['city_karakorum', 3], ['city_hangai', 2], ['city_yanran_stone', 1]], // 和林汗庭：哈拉和林、杭爱山、燕然勒石
    henghai: [['city_qingchi', 3], ['city_pingyuan', 2], ['city_jingzhou2', 1]], // 横海军：清池、平原城、蓨城
    hou_liang_lv: [['city_wuwei', 3], ['city_fanhe', 2]], // 后凉：姑臧、番禾
    hou_shu: [['city_chengdu', 3], ['city_zizhou_d', 2], ['city_jianmenguan', 1], ['city_linqiong', 2], ['city_leshan', 2], ['city_qingxiguan', 1], ['city_nanpu', 3]], // 后蜀：成都、梓州、剑门关、临邛、乐山、清溪关、南浦；南浦属夔州宁江军，高彦俦、王昭远都镇过
    huainan: [['city_liuxian', 3], ['city_shouxian', 3], ['city_hefei', 2], ['city_lujiang', 2]], // 淮南国：六安、寿春、合肥、庐江
    jacquerie: [['city_beauvais', 3], ['city_soissons', 2], ['city_amiens', 1], ['city_bali', 1]], // 扎克雷义军：博韦、苏瓦松、亚眠、巴黎
    jieyan: [['city_beijing', 3], ['city_hejian', 3], ['city_qingchi', 2], ['city_juyongguan', 1], ['city_piaoyujin', 2], ['city_shicheng_hb', 1]], // 刘燕：北京、乐成、清池、居庸关、漂渝津、石城
    jinzhun_jun: [['city_linfen', 3], ['city_quwo', 1]], // 平阳汉军：临汾、曲沃
    juthungi: [['city_aogesibao', 2], ['city_niulunbao', 1]], // 尤图恩吉部：奥格斯堡、纽伦堡
    kakuyids: [['city_yisifahan', 3], ['city_kashan_iran', 1]], // 卡库伊德：伊斯法罕、卡尚
    kangju: [['city_shymkent', 2], ['city_sailan', 2], ['city_tashkent', 2]], // 康居国：赛兰、讹答剌、柘折城
    lezhe: [['city_antiwali', 2], ['city_dyrrachium', 2]], // 莱什同盟：安提瓦里、迪拉基乌姆
    liberators: [['city_anfeibolisi', 3]], // 罗马共和派：安菲波利斯
    liege: [['city_namur', 2], ['city_yachen', 2]], // 列日公社：那慕尔、亚琛
    lihuaiguang_jun: [['city_tongguan', 3], ['city_shayuan', 2], ['city_fushi', 2], ['city_yongle', 1], ['city_jingbianbao', 1], ['city_baoanjun', 1]], // 朔方军：潼关、同州、肤施、永乐城、靖边堡、保安军
    lishouzhen_jun: [['city_tongguan', 3], ['city_xiayangdu', 1], ['city_hedong', 2]], // 河中军：潼关、龙门、安邑
    liu_qi: [['city_licheng', 3], ['city_daming', 3], ['city_dongping', 2]], // 刘齐：历下、大名、东平
    liugubu: [['city_wuwei', 3], ['city_chiwubao', 2], ['city_fanhe', 2]], // 西凉六谷部：姑臧、赤乌堡、番禾
    liuyong_liang: [['city_yucheng', 3], ['city_shangqiu', 3]], // 睢阳梁国：虞城、商丘
    lorraine: [['city_nancy', 3]], // 洛林公国：南锡
    lulong: [['city_feiru', 3], ['city_lulong_pass', 2], ['city_beijing', 2], ['city_shanhaiguan', 1]], // 卢龙军：肥如、卢龙塞、北京、山海关
    luomen_tubo: [['city_longxi', 3], ['city_tianshui', 2]], // 洛门吐蕃军：襄武、天水
    malatya: [['city_melitene', 3], ['city_tephrike', 1]], // 马拉蒂亚：马拉蒂亚、特夫里克
    murong_ren: [['city_pingguo', 3], ['city_beishacheng', 1]], // 平郭军：平郭、卑沙城
    nan_xiongnu: [['city_meiji', 3], ['city_lishi', 3]], // 南匈奴：美稷、离石
    nikan_wailan: [['city_salhu', 3]], // 图伦尼堪部：萨尔浒
    nizari: [['city_alamut', 3], ['city_damugan', 2], ['city_semnan', 1]], // 木剌夷国：阿剌模忒、达姆甘、塞姆南
    normandy: [['city_rouen', 3]], // 诺曼底公国：鲁昂
    numidia: [['city_cirta', 3], ['city_xibo', 2]], // 努米底亚王国：奇尔塔、希波
    ogedei: [['city_emil', 3], ['city_tacheng', 2]], // 窝阔台汗国：也迷里、塔城
    pannonii: [['city_sirmium', 2], ['city_osijek', 1], ['city_belgrade', 2]], // 潘诺尼亚诸部：西尔米乌姆、奥西耶克、贝尔格莱德
    paulicians: [['city_tephrike', 3], ['city_melitene', 2]], // 保罗派公社：特夫里克、马拉蒂亚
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
    tirmidh_musa: [['city_tamid', 3], ['city_chaghaniyan', 1]], // 怛蜜军：怛蜜、恰加尼扬
    tongma: [['city_luze', 3]], // 铜马义军：陆泽
    vaccaei: [['city_intercatia', 3], ['city_salamanca', 2]], // 瓦凯伊部：因泰尔卡蒂亚、萨拉曼卡
    veleti: [['city_wolgast', 3], ['city_havelberg', 2], ['city_bolandengbao', 2]], // 维莱蒂联盟：沃尔加斯特、哈弗尔贝格、勃兰登堡
    wagang: [['city_hulaoguan', 3], ['city_puyang', 3], ['city_zhaoge', 2]], // 瓦岗军：虎牢关、濮阳、朝歌
    wang_zheng: [['city_luoyang', 3], ['city_hulaoguan', 2]], // 王郑：洛阳、虎牢关
    wanglang_han: [['city_handan', 3], ['city_fangzi', 2], ['city_liyang', 2], ['city_xindu', 3]], // 赵汉：邯郸、房子、巨鹿、信都；信都曾归王郎
    wuping: [['city_wuling', 3], ['city_changsha', 3], ['city_baling', 2], ['city_chenzhou2', 2]], // 武平军：常德、长沙、巴陵、沅陵
    xiangzhou_jun: [['city_anyang', 3], ['city_linqing', 2], ['city_duanshi', 1], ['city_liaozhou', 1]], // 相州军：安阳、临清、端氏、辽州
    xingguo_jun: [['city_guankou', 3], ['city_mianyang', 2], ['city_mianzhuguan', 2], ['city_chengdu', 1]], // 兴国军：灌口、涪城、鹿头关、成都
    xue_qin: [['city_zhedi', 2], ['city_lanzhou', 3], ['city_tianshui', 2]], // 薛秦：真宁、皋兰、天水
    xuzhou_hongjin: [['city_pengcheng', 3], ['city_huling', 2], ['city_qixuzhou', 1]], // 徐州红巾军：彭城、胡陵、薛城
    yan_luwan: [['city_juyongguan', 2], ['city_beijing', 3], ['city_wuzhong', 3]], // 汉燕：居庸关、北京、无终；无终属卢绾燕国
    yan_pengchong: [['city_gubeikou', 3], ['city_beijing', 2], ['city_wuzhong', 1]], // 渔阳军：古北口、北京、无终
    yangxuangan_jun: [['city_zhaoge', 3], ['city_huojia', 2], ['city_linqing', 2], ['city_tianjinguan', 1], ['city_duanshi', 1]], // 黎阳军：朝歌、获嘉、临清、天井关、端氏
    yichang: [['city_qingchi', 3], ['city_pingyuan', 2], ['city_wenan', 1], ['city_piaoyujin', 2], ['city_qingshiguan', 1]], // 义昌军：清池、平原城、文安、漂渝津、青石关
    yiwu_jun: [['city_zhongshan', 3], ['city_zijingguan', 2], ['city_baoding', 1], ['city_daomaguan', 2]], // 义武军：中山、紫荆关、保定、倒马关
    yongxiebu: [['city_changzhou_nm', 2], ['city_xinghe', 2], ['city_yingchang', 2], ['city_guihua', 1]], // 永谢布部：昌州、兴和城、应昌、归化城
    yuwen_xu: [['city_liaocheng', 3], ['city_daming', 3], ['city_yangzhou', 2]], // 宇文许：聊城、大名、广陵
    zhaiwei: [['city_mianchi', 3], ['city_zhaoge', 2]], // 翟魏：渑池、朝歌
    zhangfeng_jun: [['city_fanyang', 3], ['city_feihu', 1], ['city_piaoyujin', 1]], // 涿郡军：范阳、飞狐、漂渝津
    zhao_yi: [['city_shangdang', 3], ['city_anyang', 2], ['city_xingtai', 2], ['city_handan', 2]], // 昭义军：长子、安阳、邢台、邯郸
    zhaowang_lun: [['city_zhiguan', 3], ['city_fangzi', 3]], // 赵王军：轵关、房子
    zhong_qiang: [['city_lintao', 2], ['city_maqu', 2]], // 钟羌：狄道、玛曲
    zhongjia: [['city_shouxian', 3]], // 仲家：寿春
    ziqing: [['city_dongping', 3], ['city_linzi', 2], ['city_qingshiguan', 2], ['city_boyang', 2]], // 淄青军：东平、临淄、青石关、奉高
    zirids: [['city_aerjier', 3], ['city_kailuwan', 3]], // 齐里埃米尔国：阿尔及尔、凯鲁万
    maoyi: [['city_honolulu', 3], ['city_lahaina', 3]], // 茂宜王国：火奴鲁鲁、拉海纳
    saadi_sultanate: [['city_malajiashen', 3], ['city_feisi', 2], ['city_timbuktu', 2]], // 萨阿德苏丹国：马拉喀什、非斯、廷巴克图
    morea_despotate: [['city_sparta', 3], ['city_patras', 2], ['city_corinth', 2], ['city_pylos', 2]], // 摩里亚专制国：斯巴达（米斯特拉斯在其旁）、帕特雷（1429 年得）、科林斯（1395 年得）、皮洛斯（1423 年得）
    thessalonica_kingdom: [['city_salonica', 2], ['city_aolinsuosi', 1], ['city_dion', 1], ['city_skiathos', 1]], // 塞萨洛尼基：佩拉、奥林索斯、迪翁、斯基亚索斯
    khokhar: [['city_gujranwala', 2], ['city_atuoke', 1]], // 科卡尔部：古杰兰瓦拉、阿托克
    suiones: [['city_wupusala', 3], ['city_sidedegelmo', 1]], // 斯维阿部：乌普萨拉、斯德哥尔摩
    xifalanji: [['city_lansi', 3], ['city_bali', 3], ['city_mengteluo', 1]], // 西法兰克：兰斯、巴黎、蒙特罗；兰斯是加冕地，旁有晚期王城拉昂
    dongfalanji: [['city_leigensibao', 3], ['city_wurzburg', 1], ['city_passau', 2]], // 东法兰克：雷根斯堡、维尔茨堡、帕绍
    shensheng: [['city_yachen', 3], ['city_magedebao', 3]], // 神圣罗马：亚琛、马格德堡
    nanping: [['city_ying', 3], ['city_yiling', 2], ['city_guizhou_hb', 2]], // 南平：江陵、夷陵、归州
    dachanghe: [['city_dali_city', 3], ['city_tuodongcheng', 2], ['city_mengshe', 2], ['city_baoshan', 2], ['city_weichu', 3]], // 大长和：羊苴咩、滇池、蒙舍城、永昌、威楚；威楚承南诏旧城
    taifa_sevilla: [['city_seville', 3], ['city_cordoba', 2], ['city_jiadisi', 3]], // 塞维利亚泰法：塞维利亚、科尔多瓦、加的斯
    taifa_zaragoza: [['city_zaragoza', 3], ['city_ilerda', 2], ['city_certima', 2], ['city_tarraco', 1]], // 萨拉戈萨泰法：萨拉戈萨、伊莱尔达、克尔蒂马、塔拉科
    cai_guo: [['city_chenjun', 3], ['city_xuanhu', 2]], // 蔡国：新蔡、悬瓠
    cao_guo: [['city_dingtao', 3], ['city_juye', 1]], // 曹国：定陶、巨野
    buyang_jun: [['city_yongzhou_hn', 3], ['city_changsha', 3]], // 长沙零陵义军：泉陵、长沙
    chen_gui: [['city_huaiyang', 3], ['city_qinqiu', 1]], // 妫陈：宛丘、寝丘
    chenjing_jun: [['city_yongqiu', 3], ['city_bianliang', 2]], // 陈留义军：雍丘、开封
    dai_chenyu: [['city_daixian', 3], ['city_eyu', 2]], // 西楚代国：灵仙、阏与
    dali_rong: [['city_shayuan', 3]], // 大荔戎：同州
    dengfeng_jun: [['city_xinye', 3], ['city_nanyang', 1], ['city_kunyang', 2]], // 淯阳军：新野、宛城、昆阳；昆阳即叶县，盟军董訢兵至此
    zhi_shi: [['city_yuxian_sx', 3], ['city_hedong', 1]], // 智氏：盂县、安邑
    dongxian_jun: [['city_tancheng', 3], ['city_ju', 1]], // 东海军：郯城、莒城
    fan_shi: [['city_linqiu', 3], ['city_zhaoge', 3]], // 范氏：廪丘、朝歌
    hulan_jun: [['city_guiyang', 3], ['city_qujiang', 1], ['city_yangshanguan', 1]], // 桂阳义军：桂阳、韶关、阳山关
    gumo: [['city_bohuancheng', 3]], // 姑墨：拨换城
    lianglong_jun: [['city_hepu', 3], ['city_bushan', 1]], // 交趾义军：海门、布山
    zhangying_jun: [['city_hailing', 3], ['city_sana', 2]], // 广陵义军：海陵、三阿
    jiaozhi_yijun: [['city_shenglong', 3], ['city_qinzhan', 1], ['city_hoabinh', 1]], // 交趾军：昇龙、芹站、和平
    jiuzhen_yijun: [['city_xidu', 3], ['city_hoalu', 2], ['city_yian', 2], ['city_hoabinh', 1]], // 九真义军：蓝山、华闾、义安、和平
    zhuda_jun: [['city_xidu', 3], ['city_yian', 2]], // 居风义军：蓝山、义安
    ju_guo: [['city_ju', 3], ['city_jiaoxi', 3]], // 莒国：莒城、黔陬
    xuchang_yijun: [['city_qingyuan_zj', 3], ['city_kuaiji', 2]], // 会稽义军：宁波、会稽
    lizhong_man: [['city_cili', 3], ['city_wuling', 1]], // 澧中蛮：慈利、常德
    lufang_han: [['city_chilechuan', 3], ['city_linrong', 2], ['city_gaoque', 1], ['city_jilusai', 1]], // 卢芳汉：九原、临戎、高阙塞、鸡鹿塞
    pangmeng_jun: [['city_dongping', 3], ['city_pengcheng', 1], ['city_qixuzhou', 2], ['city_boyang', 1]], // 东平军：东平、彭城、薛城、奉高
    qi_guo_chunqiu: [['city_weifang', 3], ['city_yongqiu', 3], ['city_ju', 1]], // 杞国：潍坊、雍丘、莒城
    qinfeng_chu: [['city_xiangyang', 3], ['city_shicheng', 2]], // 楚黎：襄阳、郊郢
    suling_jun: [['city_juye', 3], ['city_huling', 1], ['city_dingtao', 1]], // 山阳铁官徒：巨野、胡陵、定陶
    tan_guo: [['city_tancheng', 3], ['city_langya', 1]], // 郯国：郯城、琅琊
    wuzhong: [['city_wuzhong', 3]], // 无终：无终
    yizhou_yi: [['city_tuodongcheng', 3], ['city_weichu', 2], ['city_tonghai', 2]], // 益州诸夷：滇池、威楚、通海城
    zhao_liusui: [['city_handan', 3], ['city_zhending', 2], ['city_jingxingguan', 3], ['city_fangzi', 2]], // 西汉赵国：邯郸、真定、井陉关、房子；刘遂发兵屯西界
    zhenggong_jun: [['city_mianzhuguan', 3], ['city_zizhou_d', 2]], // 广汉山君义军：鹿头关、梓州
    zhonghang_shi: [['city_zhaoge', 3], ['city_fangzi', 2], ['city_luze', 2], ['city_liaozhou', 2], ['city_linqing', 1]], // 中行氏：朝歌、房子、陆泽、辽州、临清
    pisha: [['city_mazhatage', 3], ['city_yutian2', 3]], // 毗沙
    linyi: [['city_xianglin', 3], ['city_myson', 2]], // 林邑
    wuge: [['city_angkor', 3], ['city_sanpu', 2]], // 吴哥
    mosike_gongguo: [['city_mosike', 3], ['city_kolomna', 2], ['city_xieerpuhuofu', 2]], // 莫斯科大公国
    pulushi: [['city_kenisibao', 3], ['city_magedebao', 2], ['city_bolandengbao', 2]], // 普鲁士
    nansong: [['city_hangzhou', 3], ['city_huaiyin', 2], ['city_xiangyang', 2]], // 南宋
    putaoya_diguo: [['city_guoa', 3], ['city_salvador', 3], ['city_aomen', 2], ['city_mozambique', 2]], // 葡萄牙帝国
    bobang: [['city_bali', 3], ['city_lansi', 2], ['city_sitelasibao', 3]], // 波旁：巴黎、兰斯、斯特拉斯堡；斯特拉斯堡 1681 年并入
    dabuliedian: [['city_lundun', 3], ['city_aidingbao', 2], ['city_plymouth', 3]], // 大不列颠：伦敦、爱丁堡、普利茅斯；普利茅斯是皇家海军军港
    xishu_meizhou: [['city_lima', 3], ['city_havana', 3], ['city_tenochtitlan', 2], ['city_shengduomingge', 2], ['city_katachena', 2]], // 西属美洲
    xishu_dongyin: [['city_cebu', 3], ['city_manila', 2]], // 西属东印度
    helan_dongyin: [['city_batavia', 3], ['city_ambon', 2], ['city_cape_town', 2], ['city_tainan', 2]], // 荷兰东印度公司
    helan_xiyin: [['city_newamsterdam', 3], ['city_elmina', 2], ['city_olinda', 1]], // 荷兰西印度公司
    yingshu_yindu: [['city_kolkata', 3], ['city_mumbai', 3], ['city_madras', 3]], // 英属印度
    yingshu_meizhou: [['city_jamestown', 3], ['city_portroyal', 2], ['city_bermuda', 2]], // 英属美洲
    fashu_meizhou: [['city_quebec', 3], ['city_martinique', 2]], // 法属美洲
    faguo_dongyin: [['city_mauritius', 3]], // 法国东印度公司
    ruidian_diguo: [['city_sidedegelmo', 3], ['city_gothenburg', 3], ['city_liga', 2]], // 瑞典帝国
    sakexun: [['city_hamburg', 3], ['city_bremen', 2]], // 撒克逊
    jifu_luosi: [['city_jifu', 3], ['city_ladoga', 3], ['city_nuofugeerdede', 3]], // 基辅罗斯
    danren: [['city_jelling', 3], ['city_hedeby', 3], ['city_ribe', 2]], // 丹人
    danmai_nuowei: [['city_gebenhagen', 3], ['city_oslo', 3], ['city_beiergen', 2]], // 丹麦挪威
    kartli_kakheti: [['city_dibilisi', 3]], // 卡特利卡赫季
    bolan_gongguo: [['city_poznan', 3], ['city_lugidunum', 2]], // 波兰公国
    bolan_litaowan: [['city_huasha', 3], ['city_liweifu', 2], ['city_kelakefu', 2]], // 波兰立陶宛
    mazhaer_buluo: [['city_eger', 3], ['city_szekesfehervar', 3]], // 马扎尔
    malta_qishi: [['city_malta', 3], ['city_deliboli', 1]], // 马耳他骑士团
    kasidiliya_boguo: [['city_burgos', 3]], // 卡斯蒂利亚伯国
    wagadu: [['city_kumubi', 3], ['city_jienei', 1]], // 瓦加杜：库姆比萨利赫、杰内城（传说丁加先居杰内）
    yarlung: [['city_pibo', 3], ['city_nichi', 2]], // 雅砻
    menggu_wushi: [['city_sangguer', 3], ['city_qudiaoalan', 2]], // 蒙兀室韦
    saxony_electorate: [['city_magedebao', 3], ['city_lugidunum', 1]], // 萨克森选侯国
    litaowan_buzu: [['city_kawunas', 3], ['city_weierniwusi', 3], ['city_geluodenuo', 3]], // 立陶宛部族：卡乌纳斯、维尔纽斯、格罗德诺；格罗德诺在部族南境
    peiteng_yicha: [['city_tikal', 3]], // 佩滕伊察
    tikal: [['city_tikal', 3]], // 蒂卡尔
    gente: [['city_bruges', 3], ['city_bulusaier', 1]], // 根特共和国
    zhanmusi_dang: [['city_yinfeineisi', 3], ['city_carlisle', 3]], // 詹姆斯党：因弗内斯、卡莱尔；卡莱尔 1745 年攻取并留军驻守
    boximiya_banglian: [['city_bulage', 3], ['city_cheb', 2], ['city_aoermuci', 2]], // 波西米亚邦联
    dong_xiongyali: [['city_budapeisi', 3], ['city_lugoj', 3], ['city_saigede', 2]], // 东匈牙利王国
    luomaniya: [['city_ravenna', 3], ['city_bologna', 2]], // 罗马涅公国
    laqiweiwu: [['city_kawunas', 3], ['city_weierniwusi', 2]], // 拉齐维乌
    sibolaituo: [['city_perusia', 3], ['city_ancona', 3]], // 斯波莱托公国
};
