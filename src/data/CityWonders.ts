import { getWonderGateYear, isWonderFounded } from './wonderFoundedYears';
import { CITIES_V2 } from './cities_v2';
import { WONDER_COORD } from './WonderCoords';

/** 据点挂靠的 DE 奇观（战略坐标与战术城墙内外分别判定）。
 *  映射以建筑和据点的实际关联为先，不为追求素材零闲置而强行错配。
 *     `npx tsx tools/audit-wonder-coverage.mts` 校验。
 *  2026-08-24 全部 42 条按历史逐条核查后定稿 40 条（撤 6 / 加 4）：
 *    - 撤：长安(天坛应北京)、邯郸(魏都应洛阳)、伊斯法罕(萨法维晚，波斯无泰西封撤)、
 *          萨莱(金帐蒙古系≠库曼)、阿尔及尔(柏柏尔奇观=凯鲁万大清真寺)、米兰(凯尔特核心=爱尔兰都柏林)
 *    - 加：北京(天坛)、洛阳(曹魏都)、凯鲁万(柏柏尔)、都柏林(凯尔特/盖尔)
 *  来源: DE resources/_common/drs/graphics b_*_wonder_*_x1.sld，提取到 public/SUCAI_BUILDING/。
 *  🔴 key = 守方据点 cityId（Scene13War init.defenderCityId），value = SUCAI_BUILDING 素材目录名，
 *     经 BUILDING: 前缀加载 preview.png 单帧（纯视觉地标，无碰撞）。
 *
 *  🔴 2026-08-28 三条防误改血训（主人定）：
 *    1. 匈人「凯旋门废墟」是独立虚构奇观表现，不等于罗马的君士坦丁凯旋门；必须留在塞格德，不得移到罗马。
 *    2. 希腊底比斯「斯芬克斯雕像」是俄狄浦斯神话对象，不等于埃及吉萨狮身人面像；不得改名、改挂孟菲斯或搬到吉萨。
 *    3. 蒙古「成吉思汗巨型金帐」是移动大帐，必须跟随成吉思汗所属据点哈拉和林；不得擅自钉在阿瓦尔嘎等推测地点。
 *    总则：不确定的奇观身份、坐标或挂靠不得猜测、不得按外形强认现实建筑；先保留现状并查证，证据不足不改。 */
export const CITY_WONDER: Record<string, string> = {
    'city_ailiwen': 'MEDI_WONDER_ARMENIANS',  // 埃里温（亚美尼亚；古都阿尼项目无，保留）
    'city_angkor': 'SEAS_WONDER_KHMER',  // 吴哥（高棉吴哥窟）
    'city_shatteer': 'WEST_WONDER_FRANKS',  // 沙特尔（卡尔努特，沙特尔圣母主教座堂）
    'city_beijing': 'ASIA_WONDER_CHINESE',  // 北京（明清，天坛）
    'city_changan': 'SCEN_HALL_OF_HEROES',  // 长安（唐，凌烟阁二十四功臣画像阁）
    'city_bosibolisi': 'PERSIAN_WONDER_ACHAEMENIDS',  // 波斯波利斯（阿契美尼德）
    'city_huneiduolala': 'SLAV_WONDER_MAGYARS',  // 胡内多阿拉（马扎尔，科文城堡）
    'city_bulage': 'SLAV_WONDER_BOHEMIANS',  // 布拉格（波西米亚）
    'city_chengdu': 'ASIA_WONDER_SHU',  // 成都（巴蜀）
    'city_samaila': 'ORIE_WONDER_SARACENS',  // 萨迈拉（阿拔斯第二都，螺旋塔）
    'city_deli': 'INDI_WONDER_HINDUSTANIS',  // 德里（德里苏丹国）
    'city_dibilisi': 'MEDI_WONDER_GEORGIANS',  // 第比利斯（格鲁吉亚）
    'city_bulusaier': 'WEST_WONDER_BURGUNDIANS',  // 布鲁塞尔（布拉班特公国，市政厅）
    'city_kasheer': 'WEST_WONDER_CELTS',  // 卡舍尔（芒斯特王国传统首都，卡舍尔之石）
    'city_ravenna': 'EAST_WONDER_GOTHS',  // 拉文纳（东哥特都城，狄奥多里克陵墓所在地）
    'city_tanjiawuer': 'INDI_WONDER_INDIANS',  // 坦贾武尔（布里哈迪斯瓦拉神庙所在地）
    'city_jiridao': 'SLAV_WONDER_SLAVS',  // 基日岛（卡累利阿，波戈斯特木教堂）
    'city_junshitandingbao': 'MEDI_WONDER_BYZANTINES',  // 君士坦丁堡（拜占庭）
    'city_jincheng_silla': 'ASIA_WONDER_KOREANS',  // 金城（庆州，皇龙寺九层木塔所在地）
    'city_labate': 'ORIE_WONDER_BERBERS',  // 拉巴特（穆瓦希德·哈桑塔）
    'city_karakorum': 'ASIA_WONDER_MONGOLS',  // 🔴移动大帐随成吉思汗据点；禁止另设阿瓦尔嘎固定坐标
    'city_samaerhan': 'CEAS_WONDER_TATARS',  // 撒马尔罕（乌鲁格别克天文台所在地）
    'city_kelakefu': 'SLAV_WONDER_POLES',  // 克拉科夫（波兰）
    'city_lahexiuyuan': 'EAST_WONDER_TEUTONS',
    'city_kyoto': 'ASIA_WONDER_JAPANESE',  // 京都（日本）
    'city_zhangguojuncheng': 'ASIA_WONDER_KHITANS',  // 彰国军城（应州，佛宫寺释迦塔所在地）
    'city_lisiben': 'MEDI_WONDER_PORTUGUESE',  // 里斯本（葡萄牙）
    'city_luoyang': 'ASIA_WONDER_WEI',  // 洛阳（河朔）
    'city_shanghai': 'ASIA_WONDER_WU',  // 上海（静安寺所在地）
    'city_pagan': 'SEAS_WONDER_BURMESE',  // 蒲甘（缅甸）
    'city_palermo': 'MEDI_WONDER_SICILIANS',  // 巴勒莫（西西里）
    'city_shenglong': 'ASIA_WONDER_VIETNAMESE',  // 昇龙（大越治所；越南）
    'city_sparta': 'GREEK_WONDER_SPARTANS',  // 斯巴达
    'city_puleisilafu': 'SLAV_WONDER_BULGARIANS',  // 普雷斯拉夫（第一保加利亚帝国·圆形金教堂）
    'city_seville': 'MEDI_WONDER_SPANISH',  // 塞维利亚（黄金塔所在地）
    // 🔴 [2026-10-05 主人令「把君士坦丁凯旋门废墟这个特殊建筑删除，位置也不对」]
    //    此处原有 `'city_saigede': 'EAST_WONDER_HUNS'`（塞格德·匈人「君士坦丁凯旋门废墟」）—— **已删**。
    //    它本来就是**虚构**表现（素材是罗马残破拱门，却挂在匈牙利平原的塞格德），这就是主人说的「位置也不对」。
    //    素材目录 `public/SUCAI_BUILDING/EAST_WONDER_HUNS/` 未删（仓库规矩：AI 不动用户素材文件），只是不再挂给任何据点。
    'city_luoma': 'SCEN_COLOSSEUM',  // 罗马城（罗马斗兽场·弗拉维圆形剧场）
    'city_genoa': 'MEDI_WONDER_ITALIANS',  // 热那亚（意大利·圣洛伦佐大教堂）
    'city_weierniwusi': 'SLAV_WONDER_LITHUANIANS',  // 维尔纽斯（立陶宛）
    'city_yadian': 'GREEK_WONDER_ATHENIANS',  // 雅典
    'city_yachen': 'SCEN_AACHEN_CATHEDRAL',  // 亚琛（亚琛大教堂）
    'city_yelusaleng': 'SCEN_DOME_OF_THE_ROCK',  // 耶路撒冷（圆顶清真寺）
    'city_aidiernei': 'ORIE_WONDER_TURKS',  // 埃迪尔内（奥斯曼·塞利米耶清真寺）
    // [2026-08-24 新增 10 城 + 孟加拉挂已有高达城]
    'city_tenochtitlan': 'MESO_WONDER_AZTECS',  // 特诺奇提特兰（阿兹特克）
    'city_cusco': 'MESO_WONDER_INCAS',  // 库斯科（印加）
    'city_tikal': 'MESO_WONDER_MAYANS',  // 蒂卡尔（玛雅）
    'city_tucapel': 'ANDE_WONDER_MAPUCHE',  // 图卡佩尔（马普切）
    'city_suojiamosuo': 'ANDE_WONDER_MUISCA',  // 索加莫索（穆伊斯卡·太阳神庙）
    'city_yiguasu': 'ANDE_WONDER_TUPI',  // 伊瓜苏（图皮—瓜拉尼·伊瓜苏瀑布）
    'city_timbuktu': 'SCEN_SANKORE_MADRASAH',  // 廷巴克图（桑科雷经学院）
    'city_lalibeila': 'AFRI_WONDER_ETHIOPIANS',  // 拉利贝拉（贝特·阿曼努埃尔岩石教堂）
    'city_kalasan': 'SEAS_WONDER_MALAY',  // 卡拉桑（爪哇日惹·马打蓝/赛伦德拉）
    'city_suomunate': 'INDI_WONDER_GURJARAS',  // 索姆纳特（印度教十二光辉林伽之首）
    'city_suomapuli': 'INDI_WONDER_BENGALIS',  // 索玛普利（孟加拉·索马普拉大寺）
    // ── [2026-08-26 主人「不要闲置，能安置的都按事实安置上」] 补齐最后 7 座 ──
    'city_salonica': 'GREEK_WONDER_MACEDONIANS',  // 佩拉（据点 factionId 为 maqidun 马其顿）
    'city_plovdiv': 'THRACIAN_WONDER_THRACIANS',  // 普罗夫迪夫（菲利普波利斯；据点 factionId 正是 seleisi 色雷斯）
    // 🔴 波斯奇迹 = 泰西封的萨珊拱门 Taq Kasra，项目无泰西封。
    //    2026-08-24 曾配伊斯法罕又撤掉（萨法维时代太晚），**别再配回伊斯法罕**。
    //    菲鲁扎巴德是萨珊**开国都城**（阿尔达希尔建），阿尔达希尔宫的圆顶拱券与 Taq Kasra 同源，
    //    且据点 factionId 就是 sashan —— 这才是本朝本都。
    'city_bageda': 'ORIE_WONDER_PERSIANS',  // 巴格达（现有据点中距泰西封最近，且同属两河核心区）
    // 🔴 2026-08-24 曾配萨莱又撤掉（金帐汗国是蒙古系，不是库曼），**别再配回萨莱**。
    //    萨拉托夫的 factionId 就是 qincha（钦察=库曼），伏尔加草原正是库曼本部。
    'city_saerkeer': 'CEAS_WONDER_CUMANS',  // 萨尔克尔（可萨·顿河白色堡垒）
    // SCEN_ 版与 WEST_/SLAV_ 版是**不同建筑**（preview.png md5 与体积均不同，已核），
    // 所以同一文明的两版各配一城，不算重复。
    'city_winchester': 'SCEN_WONDER_BRITONS',  // 温彻斯特（韦塞克斯/盎撒英格兰旧都；伦敦已配 WEST 版）
    'city_nuofugeerdede': 'SCEN_WONDER_SLAVS',  // 诺夫哥罗德（罗斯北方中心；基辅已配 SLAV 版）
    // PURU 的**奇迹**是南亚圆顶塔神庙（柱廊+环水，看过 preview.png），与 PURU 城堡那张西欧石堡
    // 完全两种风格 —— 这个前缀的素材是混杂的，别按前缀想当然。坦贾武尔是朱罗王朝
    // 布里哈迪希瓦拉神庙所在地，形制与图高度吻合。
    'city_patan': 'PURU_WONDER_PURU',  // 帕坦（现有据点中距莫德拉最近，同属古吉拉特）
    // ── [2026-08-28] 奇观周边补据点挂靠（21座，原野外奇观全部转城内奇观）──
    'city_shuanghe': 'SCEN_PAGODA_D',  // 素可泰（玛哈泰寺）
    'city_helate': 'MINARET_OF_JAM',  // 菲鲁兹库赫（杰姆宣礼塔）
    'city_wanxiang': 'SCEN_PAGODA_C',  // 万象（塔銮）
    'city_mailuoe': 'SCEN_CUSHITE_PYRAMIDS',  // 麦罗埃（黑金字塔）
    'city_diyawanake': 'SCEN_ANDEAN_RUINS',  // 蒂亚瓦纳科（太阳门）
    'city_puli': 'SCEN_REKHADEUL_TEMPLE',  // 普里（贾格纳特神庙）
    'city_hengbi': 'SCEN_INDIAN_RUINS',  // 亨比（神庙群）
    'city_bijiabuer': 'GOL_GUMBAZ',  // 比贾布尔（戈尔贡巴兹）
    'city_shengaogusiding': 'WOODEN_FORT',  // 圣奥古斯丁（木堡）
    'city_deerfei': 'SCEN_ARCHAIC_THOLOS',  // 德尔斐（神谕万神殿）
    'city_boergong': 'EAST_WONDER_VIKINGS',  // 博尔贡（木板教堂）
    'city_kanpeier': 'QUIMPER_CATHEDRAL',  // 坎佩尔（大教堂）
    'city_waerna': 'THRACIAN_SHIPYARD_AGE2',  // 瓦尔纳（古港）
    'city_jiemu': 'AMPHITHEATRE',  // 杰姆（圆形剧场）
    'city_yazide': 'SCEN_FIRE_SHRINE',  // 亚兹德（拜火坛）
    'city_wuer': 'SCEN_ANCIENT_RUINS',  // 乌尔城（塔庙）
    'city_sangqi': 'SANCHI_STUPA',  // 桑奇（大佛塔）
    'city_putijiaye': 'SCEN_BUDDHA_STATUE',  // 菩提伽耶（成道像）
    'city_jienei': 'AFRI_WONDER_MALIANS',  // 杰内城（大清真寺）
    'city_agesi': 'POENARI_CASTLE',  // 库尔泰亚（波耶纳里城堡）
    // 🔴 [2026-10-03 主人令「战术模式中要显示城堡和特殊建筑，而且不是随机显示，是必须显示。
    //    所以如果两个样式是重复的就删除特殊建筑」] 险要（pass）一律**城堡居中**，
    //    下面这 14 座的主奇观**本身就是居中那一座城堡**（asset 完全相同）→ 一城里两座一样的城堡，
    //    **主奇观已删**（城堡仍由正中那一格画 → 必须显示）：
    //      巴巴维达 BULG_CASTLE_AGE3｜法西尔堡 ETHI_CASTLE_AGE3｜香波堡 FRAN_CASTLE_AGE3
    //      阿哈尔齐赫 GEOR_CASTLE_AGE3｜瓜廖尔堡 GURJ_CASTLE_AGE3｜马丘比丘 INCA_CASTLE_AGE3
    //      戈尔康达 INDI_CASTLE_AGE3｜乌斯马尔 MAYA_CASTLE_AGE3｜巴姆 PERS_CASTLE_AGE3
    //      本津堡 POLE_CASTLE_AGE3｜布拉干萨 PORT_CASTLE_AGE3｜拉莫塔堡 SPAN_CASTLE_AGE3
    //      塞乌托波利 THRACIANS_CASTLE_AGE3｜希马鲁塔 MACEDONIAN_CASTLE_AGE3
    //    ⚠️ 保留不删的两条（**样式不重复** —— 小城不画居中城堡，这两条主奇观就是城里唯一的那座城堡）：
    //      city_bishnupur BENG_CASTLE_AGE3｜city_pagaruyung MALA_CASTLE_AGE3
    //    🔴 [2026-10-03 主人令「**所有小城不能有城堡**，但是如果有著名的城堡建筑，可以视为特殊建筑」]
    //      ⇒ 小城一律不画居中城堡（`TerritorySystem` 两处判据已按本令排除小城；**日本建筑风格的小城**自
    //        2026-10-13 主人令起例外、城心摆城堡），小城的城堡从此全部由「**特殊建筑（城内奇观）**」承担 —— 下面这些条目正是那个身份。
    //    判据与逐条清单见 `scratch/_audit_wonder_castle_dup.mts`。
    'city_bishnupur': 'BENG_CASTLE_AGE3',
    'city_pagaruyung': 'MALA_CASTLE_AGE3',
    // 🔴 [2026-10-03 主人令「样式相同的城堡，就把特殊建筑删除」] 此处原有两条主奇观：
    //    'city_huashicheng': 'PURU_CASTLE_AGE3_BOTHUP'（华氏城）
    //    'city_wangshecheng': 'PURU_CASTLE_AGE3_DEFENSEUP'（王舍城）
    //    它们与该城**九建筑里的居中城堡是同一个 asset**（asset 完全相同）→ 同一座城里两座一样的城堡，两条主奇观已删；
    //    城堡并未消失 —— 仍由城池正中那一格（`centerCastle`）画。
};

/**
 * 附加城内奇观：据点 → 多座附加地标（CITY_WONDER 主奇观之外的第二、第三座奇观）。
 * [2026-08-28 主人定「所有奇观统称城内奇观，不再有野外奇观」]
 *   把原 33 座「野外奇观」就近挂靠到据点：10 座有据点的直接挂、2 座（严岛/巨石阵）就近归入，
 *   其余 21 座新建据点后挂靠。全部有据点归属，不再独立漂浮。
 */
export interface ExtraWonder {
    /** SUCAI_BUILDING 素材目录名 */
    asset: string;
    /** 显示名 */
    name: string;
    /** 描述（真实所在地） */
    description: string;
    /** 类型（决定底座样式）：ANCIENT_WONDER/HOLY_SITE/HERITAGE_FORT/SACRED_PAGODA */
    category?: 'HOLY_SITE' | 'ANCIENT_WONDER' | 'HERITAGE_FORT' | 'SACRED_PAGODA';
    /** 真实坐标（缺省回退据点坐标） */
    lat?: number;
    lng?: number;
}

export const CITY_WONDER_EXTRA: Record<string, ExtraWonder[]> = {
    // ── [2026-08-29] 银山塔林：实为北京昌平（延寿镇银山）辽金墓塔群，原被错挂会宁府(金上京)，
    //    就近归入北京（主奇观天坛之外的第二座城内奇观）──
    'city_beijing': [
        { asset: 'ASIA_WONDER_JURCHENS', name: '银山塔林', category: 'ANCIENT_WONDER', lat: 40.31799, lng: 116.32907, description: '北京昌平延寿镇银山山谷的辽金佛寺墓塔群、原法华禅寺遗址，现存金代密檐砖塔七座。' },
    ],
    // ── [2026-08-28] 原野外奇观就近挂靠据点（10 座有据点的 + 严岛/巨石阵就近归入）──
    'city_mengfeisi': [
        { asset: 'GREAT_PYRAMID', name: '吉萨大金字塔', category: 'ANCIENT_WONDER', lat: 29.97917, lng: 31.13417, description: '古埃及第四王朝胡夫法老修建的吉萨大金字塔，古代世界七大奇迹之首。' },
    ],
    'city_thebes': [
        // 🔴希腊底比斯神话对象≠埃及吉萨狮身人面像；禁止改名、改坐标或改挂孟菲斯。
        { asset: 'SCEN_SPHINX', name: '斯芬克斯雕像', category: 'ANCIENT_WONDER', lat: 38.323, lng: 23.318, description: '古希腊底比斯城外峭壁蹲踞的带翼斯芬克斯雕像，俄狄浦斯解谜之地。' },
    ],
    'city_taizhou_zj': [
        { asset: 'SCEN_CHINESE_RUINS', name: '天台山国清寺', category: 'ANCIENT_WONDER', lat: 29.17314, lng: 121.04259, description: '浙江台州天台山麓佛教天台宗祖庭国清寺及隋代古塔，隋开皇十八年智顗大师开创，山腰密林与古道连通老寺遗迹。' },
    ],
    'city_kenisibao': [
        { asset: 'PAGAN_SHRINE', name: '罗姆瓦圣殿', category: 'HOLY_SITE', lat: 54.60, lng: 21.85, description: '波罗的海（立陶宛、普鲁士、拉脱维亚）诸部共同的最高异教圣所：中心是一株神圣永恒橡树（Rikojoto），树下供奉雷神佩尔库纳斯（Perkūnas），由最高祭司（Krivis）日夜守护那不灭圣火。' },
    ],
    'city_kolossi': [
        { asset: 'SCEN_CASTLE_RUINS', name: '科洛西要塞', category: 'HERITAGE_FORT', lat: 34.66527, lng: 32.93396, description: '十字军东征时期圣殿骑士团与医院骑士团在塞浦路斯的海防重堡基地。' },
    ],
    'city_hangzhou': [
        { asset: 'SCEN_PAGODA_A', name: '六和塔', category: 'SACRED_PAGODA', lat: 30.19825, lng: 120.12658, description: '五代吴越国王钱俶为镇江潮而建于钱塘江畔月轮山麓（约970年），现存十三层楼阁式砖木塔，杭州钱塘江地标。' },
    ],
    'city_bago': [
        { asset: 'SCEN_PAGODA_B', name: '勃固瑞摩都佛塔', category: 'SACRED_PAGODA', lat: 17.33687, lng: 96.49695, description: '缅甸孟族勃固古都的瑞摩都金塔，传说藏有佛陀发丝的圣塔。' },
    ],
    'city_ayutthaya': [
        { asset: 'SCEN_PAGODA_E', name: '大城柴瓦塔纳兰寺', category: 'SACRED_PAGODA', lat: 14.343, lng: 100.54182, description: '泰国阿瑜陀耶王朝巴萨通王兴建的柴瓦塔纳兰寺，高棉风格塔群。' },
    ],
    'city_naples': [
        { asset: 'SCEN_ROMAN_RUINS', name: '庞贝古城遗迹', category: 'ANCIENT_WONDER', lat: 40.75, lng: 14.48611, description: '公元79年维苏威火山喷发掩埋的罗马滨海城市，完整保存的古罗马遗迹。' },
    ],
    'city_yoshida': [
        { asset: 'SCEN_TORII_GATE', name: '严岛水上鸟居', category: 'HOLY_SITE', lat: 34.2973, lng: 132.31814, description: '日本安艺国严岛神社建在潮间带海中的朱红色大鸟居，人神相通的海上圣境。' },
    ],
    'city_winchester': [
        { asset: 'SCEN_STONEHENGE', name: '巨石阵', category: 'ANCIENT_WONDER', lat: 51.17887, lng: -1.82616, description: '公元前3000年索尔兹伯里平原环形巨石阵，不列颠古代德鲁伊与天文观测圣地。' },
        { asset: 'WEST_WONDER_BRITONS', name: '奇切斯特大教堂', category: 'ANCIENT_WONDER', lat: 50.8363, lng: -0.7808, description: '西萨塞克斯郡奇切斯特的哥特式主教座堂，建于1075年，英格兰南部千年教堂。' },
    ],
    'city_adana': [
        { asset: 'ARME_CASTLE_AGE3', name: '蛇堡', category: 'HERITAGE_FORT', lat: 37.01444, lng: 35.74778, description: '奇里乞亚亚美尼亚王国控制阿达纳平原的蛇堡，亦称莱翁克拉。' },
    ],
    'city_yadian': [
        { asset: 'GREEK_SHIPYARD_AGE2', name: '比雷埃夫斯军港', category: 'HERITAGE_FORT', lat: 37.93603, lng: 23.64881, description: '地米斯托克利为雅典修建的军港，古希腊最大海军基地与三层桨战船母港。' },
        // 🔴 [2026-10-03 主人令「样式相同的城堡，就把特殊建筑删除」] 此处原有「雅典卫城」（ATHENIANS_CASTLE_AGE3）——
        //    与雅典九建筑里的居中城堡同一 asset（卫城距城仅 1.0km）→ 已删；城堡仍在（居中那一格）。
    ],
    'city_malajiashen': [
        // 🔴 [2026-10-03 主人令「样式相同的城堡，就把特殊建筑删除」] 此处原有「马拉喀什城堡」（BERB_CASTLE_AGE3）——
        //    与马拉喀什九建筑里的居中城堡同一 asset（距城 1.7km）→ 已删；城堡仍在（居中那一格）。
        { asset: 'AFRI_CASTLE_AGE3', name: '穆拉比特堡', category: 'HERITAGE_FORT', lat: 31.632, lng: -7.986, description: 'DE 西非城堡为穆拉比特建筑、泥堡与清真寺元素的复合设计，归其王都马拉喀什。' },
    ],
    // 🔴 [2026-10-03 主人令「样式相同的城堡，就把特殊建筑删除」]
    //    `city_bulage` 原挂「卡尔施泰因堡」（BOHE_CASTLE_AGE3，距布拉格 22.6km）：与该城居中城堡同一 asset → 已删。
    //    它是**别处的真实城堡**（查理四世所建），若主人要保留这条地标，恢复即可（但攻城战里仍会出现同款城堡两座）。
    'city_bulusaier': [
        { asset: 'BURG_CASTLE_AGE3', name: '贝尔瑟尔堡', category: 'HERITAGE_FORT', lat: 50.7657, lng: 4.2999, description: '布拉班特境内保存完整的中世纪环形城堡。' },
    ],
    // 🔴 [2026-10-03 主人令「**所有小城不能有城堡**，但是如果有著名的城堡建筑，可以视为特殊建筑」]
    //    因瓦王城（BURM_CASTLE_AGE3）与苏萨王城（PERSIAN_CASTLE_AGE3）同理**保留**：
    //    这两座小城不画居中城堡（战略/战术都不画）→ 这条特殊建筑就是城里唯一的那座城堡。
    'city_ava': [
        { asset: 'BURM_CASTLE_AGE3', name: '因瓦王城', category: 'HERITAGE_FORT', lat: 21.85778, lng: 95.985, description: '缅甸因瓦城墙、宫门与佛塔群的复合城堡表现。' },
    ],
    // 🔴 [2026-11-01 主人报「重复了」（截图：胡内多阿拉城里「科文城堡」金标牌挂了两次）]
    //    `city_huneiduolala` 的主奇观 SLAV_WONDER_MAGYARS **本身就是科文城堡**（马扎尔文明奇观，1446 年），
    //    这里原有第二条附加奇观 `EAST_CASTLE_AGE3`「科文城堡」（东欧旧式城堡原型，坐标与城完全相同 45.749/22.888，相距 0.0km）
    //    → 同一座科文城堡在一座城里挂了两份（战略地图两块金标牌上下叠在一起、战术攻城摆两座）＝**真重复**，**该条已删**。
    //    城堡没有消失：仍由主奇观 SLAV_WONDER_MAGYARS 画；该素材目录未删（它同时是罗斯／条顿／日耳曼的通用城堡）。
    //    体检脚本 `scratch/_audit_wonder_name_dup_20261101.mts`（同城同名 0 处）。
    'city_heersongniesi': [
        { asset: 'GOTH_CASTLE_AGE3', name: '曼古普堡', category: 'HERITAGE_FORT', lat: 44.59444, lng: 33.80778, description: '克里米亚哥特人的山城曼古普及其城门。' },
    ],
    // 🔴 [2026-10-03 主人令「样式相同的城堡，就把特殊建筑删除」] `city_deli` 原挂「德里古堡」（HIND_CASTLE_AGE3，
    //    距城 1.4km）：与该城居中城堡同一 asset → 已删；城堡仍在（居中那一格），主奇观 INDI_WONDER_HINDUSTANIS 未动。
    'city_weierniwusi': [
        { asset: 'LITH_CASTLE_AGE3', name: '维尔纽斯城堡', category: 'HERITAGE_FORT', lat: 54.6867, lng: 25.2907, description: '维尔纽斯上城堡与格迪米纳斯塔所在设防高地。' },
    ],
    // 🔴 [2026-10-03 主人令「样式相同的城堡，就把特殊建筑删除」] `city_tenochtitlan` 原挂「大神庙堡区」（MESO_CASTLE_AGE3，
    //    距城 0.6km）：与该城居中城堡同一 asset → 已删；城堡仍在（居中那一格）。
    'city_susa': [
        { asset: 'PERSIAN_CASTLE_AGE3', name: '苏萨王城', category: 'HERITAGE_FORT', lat: 32.19056, lng: 48.25778, description: '阿契美尼德苏萨王城；编年史波斯堡垒采用波斯宫殿复合形制。' },
    ],
    // 🔴 [2026-10-03 主人令「样式相同的城堡，就把特殊建筑删除」] `city_angkor` 原挂「吴哥城堡」（SEAS_CASTLE_AGE3，
    //    距城 0.5km）：与该城居中城堡同一 asset → 已删；城堡仍在（居中那一格），主奇观 SEAS_WONDER_KHMER 未动。
    // 🔴 [2026-10-03 主人令「**所有小城不能有城堡**，但是如果有著名的城堡建筑，可以视为特殊建筑」]
    // 斯巴达堡垒和维尔纽斯城堡仍是各自小城的唯一城堡。
    'city_sparta': [
        { asset: 'SPARTANS_CASTLE_AGE3', name: '斯巴达堡垒', category: 'HERITAGE_FORT', lat: 37.067, lng: 22.383, description: '斯巴达与米斯特拉斯一带的拉科尼亚设防据点；素材为编年史斯巴达堡垒。' },
    ],
    'city_fuchun': [
        { asset: 'VIET_CASTLE_AGE3', name: '顺化皇城', category: 'HERITAGE_FORT', lat: 16.46972, lng: 107.57778, description: '富春顺化皇城及午门建筑群。' },
    ],
    // 🔴 [2026-10-03 主人令「战术模式中要显示城堡和特殊建筑，而且不是随机显示，是必须显示。
    //    所以如果两个样式是重复的就删除特殊建筑」] `city_gothenburg` 原挂「博胡斯堡」（VIKI_CASTLE_AGE3，
    //    距城 18.1km）—— 哥德堡是**险要**，战术里城堡居中、与该地标同一 asset → 已删（城堡仍由正中那一格画）。
    'city_lundun': [
        { asset: 'WEST_CASTLE_AGE3', name: '罗切斯特堡', category: 'HERITAGE_FORT', lat: 51.38999, lng: 0.50148, description: '英格兰肯特郡罗切斯特城堡，DE 西欧旧式城堡原型。' },
    ],
    // 🔴 [2026-10-03 主人令「样式相同的城堡，就把特殊建筑删除」] `city_bacata` 原挂「穆伊斯卡寨」（MUIS_CASTLE_AGE3，
    //    距城 0.2km）：与该城居中城堡同一 asset → 已删；城堡仍在（居中那一格）。
    //    同批：`city_syracuse` 原挂「乌尔西诺堡」（SICI_CASTLE_AGE3，腓特烈二世在卡塔尼亚所建，距锡拉库萨 50.7km）
    //    —— asset 与该城居中城堡相同 → 一并删除。⚠️ 它本是**别处的真实城堡**，若要恢复这条地标，说一声即可。

    // 古代奇观复原图按遗址独立定位，确址未定的建筑用相关区域示意。
    'city_yifusuo': [
        { asset: 'ANCIENT_WONDER_ARTEMIS', name: '以弗所阿尔忒弥斯神庙', category: 'ANCIENT_WONDER', lat: 37.94973, lng: 27.36397, description: '以弗所城外的阿尔忒弥斯圣所。大理石神庙四周环绕双重柱廊，公元前 356 年遭火灾后在原址重建。' },
    ],
    'city_aolinpiya': [
        { asset: 'ANCIENT_WONDER_ZEUS', name: '奥林匹亚宙斯神像', category: 'ANCIENT_WONDER', lat: 37.6378, lng: 21.6300, description: '菲狄亚斯为奥林匹亚宙斯神庙制作的黄金象牙坐像。宙斯右手托胜利女神，左手执鹰首权杖。' },
    ],
    'city_halikanasu': [
        { asset: 'ANCIENT_WONDER_MAUSOLEUM', name: '摩索拉斯陵墓', category: 'ANCIENT_WONDER', lat: 37.03783, lng: 27.42408, description: '卡里亚统治者摩索拉斯在哈利卡纳苏斯的陵墓。高台上环列石柱，阶梯形墓顶托起四马战车。' },
    ],
    'city_rhodes': [
        // 巨像原址未定，取罗得城曼德拉基港东侧。
        { asset: 'ANCIENT_WONDER_RHODES', name: '罗得岛太阳神巨像', category: 'ANCIENT_WONDER', lat: 36.4513, lng: 28.2278, description: '罗得人为纪念守城胜利而铸造的赫利俄斯青铜巨像，后毁于地震。立像的位置与姿势未定，图中举手远眺为推想。' },
    ],
    'city_yalishanda': [
        // 古图书馆位置未定，取布鲁基翁王宫区近今馆一带。
        { asset: 'ANCIENT_WONDER_ALEXANDRIA_LIBRARY', name: '亚历山大图书馆', category: 'ANCIENT_WONDER', lat: 31.209, lng: 29.909, description: '托勒密时期亚历山大王宫区的藏书与研究中心，以收藏纸草书卷闻名。馆舍原貌失传，图中庭院与藏卷厅据学园柱廊的记载推想复原。' },
    ],
    'city_babilun': [
        // 按巴比伦南宫一带示意，花园确址未定。
        { asset: 'ANCIENT_WONDER_HANGING_GARDENS', name: '巴比伦空中花园', category: 'ANCIENT_WONDER', lat: 32.5422, lng: 44.4208, description: '相传尼布甲尼撒二世在巴比伦筑起层层高台，引水浇灌花木。花园是否存在及其确址尚无定论，图中的三层拱廊、枣椰与水渠为想象复原。' },
    ],
    'city_wasaite': [
        { asset: 'ANCIENT_WONDER_KARNAK', name: '卡尔纳克大柱厅', category: 'ANCIENT_WONDER', lat: 25.71858, lng: 32.65792, description: '瓦塞特的卡尔纳克阿蒙神庙内，134 根砂岩柱支撑大柱厅屋顶。中道的十二根巨柱托起高窗，日光从石格间洒入。' },
    ],
    'city_peitra': [
        { asset: 'ANCIENT_WONDER_KHAZNEH', name: '佩特拉宝库', category: 'ANCIENT_WONDER', lat: 30.32208, lng: 35.45154, description: '纳巴泰人在佩特拉峡谷出口的玫瑰色砂岩崖壁上凿出两层立面。宝库之名源自藏金传说，建筑可能是王室陵墓。' },
    ],
    'city_changan': [
        { asset: 'ANCIENT_WONDER_WEIYANG', name: '未央宫前殿', category: 'ANCIENT_WONDER', lat: 34.3044, lng: 108.8572, description: '萧何主持营建的汉长安城未央宫正殿，是皇帝举行大朝会的地方。高台遗址尚存，殿宇按汉代木构形制推想复原。' },
    ],
    'city_hatusha': [
        { asset: 'ANCIENT_WONDER_HATTUSA', name: '哈图沙狮子门', category: 'ANCIENT_WONDER', lat: 40.0101, lng: 34.61, description: '赫梯都城哈图沙上城西南的城门。两头石狮从巨石门框上探出头与前爪，守卫入城通道。' },
    ],
    'city_aksum': [
        { asset: 'ANCIENT_WONDER_AKSUM', name: '阿克苏姆石碑群', category: 'ANCIENT_WONDER', lat: 14.13222, lng: 38.71972, description: '阿克苏姆北部墓地的独石纪念碑。匠人在石面上刻出门扉、横梁与层层窗格，仿照当地多层建筑的外观。' },
    ],
    'city_anulade': [
        { asset: 'ANCIENT_WONDER_JETAVANA', name: '祇陀林大塔', category: 'SACRED_PAGODA', lat: 8.35162, lng: 80.40365, description: '僧伽罗国王摩诃斯那在阿努拉德营建的佛塔。巨大的砖砌覆钵外敷灰泥，方座上高耸的塔刹按盛时形制复原。' },
    ],
    // 特奥蒂瓦坎在墨西哥谷地东北，距本据点约 42 公里，沿用据点的区域归属并按遗址定位。
    'city_tenochtitlan': [
        { asset: 'ANCIENT_WONDER_TEOTIHUACAN', name: '特奥蒂瓦坎太阳金字塔', category: 'ANCIENT_WONDER', lat: 19.6925, lng: -98.8438, description: '特奥蒂瓦坎亡灵大道东侧的巨型祭祀建筑，早于阿兹特克人建立特诺奇提特兰。四层斜坡台身正面设宽阶，塔顶小庙为推想复原。' },
    ],
    'city_niniwei': [
        { asset: 'ANCIENT_WONDER_NINEVEH', name: '尼尼微西南宫', category: 'ANCIENT_WONDER', lat: 36.35756, lng: 43.15223, description: '亚述国王辛那赫里布在尼尼微营建的王宫，自称无与伦比之宫。人首翼牛守在门旁，宫内石板浮雕记录国王的远征。' },
    ],
};

/**
 * 该据点是否有特殊建筑（城内奇观 CITY_WONDER 或附加城内奇观 CITY_WONDER_EXTRA）。
 * 🔴 [2026-09-17 主人定] 「名城」判定 = **有特殊建筑**才算名城，其他一律不是。
 *    取代原「文化中心（region center）」判定。
 */
export function hasCityWonder(cityId: string): boolean {
    return cityId in CITY_WONDER || cityId in CITY_WONDER_EXTRA;
}

/** 战术画面挂靠的史址例外。null 表示项目缺少同址据点，保留战略坐标。 */
const TACTICAL_WONDER_SITES: Partial<Record<string, string | null>> = {
    MESO_WONDER_INCAS: 'city_machu_picchu', // 马丘比丘拴日石
    ASIA_WONDER_JAPANESE: null, // 奈良东大寺，不在京都（UNESCO 870）
    SLAV_WONDER_LITHUANIANS: null, // 特拉凯湖堡，不在维尔纽斯
    WEST_WONDER_BRITONS: null, // 奇切斯特大教堂，不在温彻斯特
    WEST_CASTLE_AGE3: null, // 罗切斯特堡，不在伦敦
};

const tacticalWonderSites = new Map<string, Array<{ asset: string; lat?: number; lng?: number }>>();
const registeredWonderSites = [
    ...Object.entries(CITY_WONDER).map(([cityId, asset]) => ({ cityId, asset, ...WONDER_COORD[asset] })),
    ...Object.entries(CITY_WONDER_EXTRA).flatMap(([cityId, wonders]) => wonders.map(({ asset, lat, lng }) => ({ cityId, asset, lat, lng }))),
];
/** 战术随机装饰排除表。撤下的凯旋门和圣坛仍在装饰候选池中，继续排除，避免异地出现。 */
export const CITY_WONDER_ASSETS: ReadonlySet<string> = new Set([
    ...registeredWonderSites.map(({ asset }) => asset),
    'ARCH_OF_CONSTANTINE', 'SCEN_HERO_SHRINE',
]);
const cityById = new Map(CITIES_V2.map((city) => [city.id, city]));
for (const { cityId, asset, lat, lng } of registeredWonderSites) {
    const site = TACTICAL_WONDER_SITES[asset];
    if (site === null) continue;
    const owner = cityById.get(site ?? cityId);
    if (!owner) continue;
    if (lat != null && lng != null) {
        const rad = Math.PI / 180;
        const deltaLng = ((lng - owner.lng + 540) % 360) - 180;
        const distance = 6371 * 2 * Math.asin(Math.sqrt(
            Math.sin((lat - owner.lat) * rad / 2) ** 2
            + Math.cos(lat * rad) * Math.cos(owner.lat * rad) * Math.sin(deltaLng * rad / 2) ** 2,
        ));
        if (distance > 50) continue; // 据点所代表的历史区域之外，不能借近似建筑风格挂靠。
    }
    const list = tacticalWonderSites.get(owner.id) ?? [];
    if (!list.some((item) => item.asset === asset)) list.push({ asset, lat, lng });
    tacticalWonderSites.set(owner.id, list);
}

/** 战术奇观仅作城外景观，建成年份照旧。 */
export function tacticalCityWonders(cityId: string, year: number | null = getWonderGateYear()) {
    return (tacticalWonderSites.get(cityId) ?? []).filter(({ asset }) => isWonderFounded(asset, year));
}
