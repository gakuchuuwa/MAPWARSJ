/**
 * 文化战船：每个文化圈一种代表战舰，按**史实**定，不为用光素材硬凑。
 *
 * 🔴 [2026-09-01 主人裁决] 定这张表只问一句话：**这个文化历史上开什么船**。
 *    「素材利用率」不是目标 —— 同植被按优势种分配的规矩，允许有依据的素材闲置。
 *    没有航海传统的内陆文化（草原、青藏、西域、中亚）给最简陋的渡河筏，那正是史实。
 *
 * 舰队统一采用该文化的战舰（不混搭），船只数量按兵力分档（见 LegionPhalanxDrawer）。
 * 验收：`npm run naval:ship-audit`（区是否落空 / 素材是否存在 / 谁缺 death 帧）
 *      `npm run naval:sprite-audit`（素材帧数、遮罩、雪碧图宽度是否与 _meta.json 自洽）
 */

export type NavalShipAssetId = string;

/**
 * 各船「侧向（dir2）」帧宽，取自 `public/SUCAI/<船>/_meta.json` 的 `idle.dirs["2"].fw`。
 * 由 `npm run naval:ship-audit` 校验与素材一致，素材换了会报出来。
 * 🔴 [2026-09-18 全面修复] 补上原先没登记的四艘（JUNK 100 / TRADE_COG 132 /
 *    TRANSPORT_SHIP 164 / LEVIATHAN 328，均按各自 `_meta.json` 实测）——
 *    漏登记时 `getNavalShipDrawScale()` 退回基准 0.38，这三艘商船与利维坦在海上会明显偏大/偏小。
 */
const SHIP_SIDE_WIDTH: Record<string, number> = {
    ANT_ELITE_GALLEY: 212,
    ANT_GALLEY: 148,
    ANT_WAR_GALLEY: 196,
    BIREME: 164,
    BOARDING_GALLEY: 128,
    CANNON_GALLEON: 176,
    CANOE: 124,
    CARAVEL: 204,
    CARRACK: 152,
    CATAPULT_GALLEON: 208,
    CATAPULT_SHIP: 268,
    DEMO_RAFT: 112,
    DEMO_SHIP: 144,
    DRAGON_SHIP: 264,
    DROMON: 200,
    ELITE_CANNON_GALLEON: 176,
    ELITE_CARAVEL: 208,
    ELITE_LEMBOS: 160,
    ELITE_LONGBOAT: 144,
    DREKI: 144,
    ELITE_TURTLE_SHIP: 292,
    FAST_FIRE_SHIP: 192,
    FIRE_GALLEY: 156,
    FIRE_SHIP: 188,
    GALLEON: 204,
    GALLEY: 128,
    HEAVY_DEMO_SHIP: 144,
    HEAVY_INCENDIARY_SHIP: 160,
    HEAVY_LEMBOS: 128,
    /** 英雄·地米斯托克利（旗舰）：与小写 `hero_themistocles` 同一套图；侧向船长实测 = TRIREME 同值 176 */
    HERO_THEMISTOCLES: 176,
    HERO_ARTEMISIA: 176,
    HERO_DIONYSUS: 206,
    HERO_AEGINETAN: 201,
    HERO_DREKI: 144,
    HERO_STOERTEBEKER: 144,
    // 2026-10-19 主人令：英雄舰船登记为舰队模型（与所借船型同尺寸）
    HERO_LEIFERIKSON: 144,
    THE_MIDDLEBROOK: 144,
    HERO_VASCODAGAMA: 208,
    HERO_ADMIRALYISUNSHIN: 292,
    SHP_FLAGSHIP: 312,
    HERO_FLAGSHIPOFNEARCHOS: 312,
    HULK: 128,
    INCENDIARY_RAFT: 104,
    INCENDIARY_SHIP: 156,
    JUNK: 100,
    LEMBOS: 100,
    LEVIATHAN: 328,
    LONGBOAT: 128,
    LOU_CHUAN: 260,
    MERCHANT_SHIP: 144,
    MONOREME: 132,
    ONAGER_SHIP: 268,
    THIRISADAI: 320,
    TRADE_COG: 132,
    TRANSPORT_SHIP: 164,
    TRIREME: 176,
    TURTLE_SHIP: 292,
    WAR_GALLEY: 192,
    WAR_HULK: 148,
    WAR_LEMBOS: 120,
};

/** 缩放基准：主人当初按楼船调出来的观感 */
const BASE_SHIP = 'LOU_CHUAN';
// 🔴 [2026-10-13 主人令「船也要和 DE 一致，战略战术全部 1.0」] 原 0.38 取消：船与陆军兵模同一基准（1.0）。
// 🔴 [2026-10-15 主人令「战略地图船显大，改 0.8」] 1.0 → 0.8：所有军团船统一缩 20%，相对比例不变。
const BASE_SCALE = 0.8;
/**
 * 尺寸归一化强度 k ∈ [0,1]：0 = 完全按原始像素（差 3.2 倍），1 = 所有船屏幕一样大。
 * 🔴 [2026-09-01 修「很多船的模型有问题」] 原来 41 种船共用一个 0.38，而侧向帧宽
 *    从 LEMBOS 的 100px 到 THIRISADAI 的 320px 差 3.2 倍 —— 换上新船后有的小得像点、
 *    有的占掉一大片。k=0.7 把差异压到约 1.4 倍：既不再失衡，又保留「独木舟小、巨舰大」
 *    的次序和手感。要更整齐就调大，要更还原原始比例就调小。
 */
// 🔴 [2026-10-13 主人令] 原 0.7（把 41 种船的大小差从 3.2 倍压到 1.4 倍）取消：0 ＝ 完全按 DE 原始像素，不再归一化。
export const SIZE_NORMALIZE_K = 0;

/** 按船型归一化后的绘制缩放：表里没有的船退回基准值。 */
const SHIP_VISUAL_SCALE_OVERRIDE: Record<string, number> = {
    JUNK: 1.45,
    // 🔴 [2026-11-22 主人定] 尼阿库斯旗舰 DE 原图为 312×192 战役巨型物件，按 0.70 缩放至约 218px 侧宽，避免穿模与过大
    SHP_FLAGSHIP: 0.70,
    HERO_FLAGSHIPOFNEARCHOS: 0.70,
};

export function getNavalShipDrawScale(shipId?: string): number {
    const key = shipId?.toUpperCase();
    const mult = (key ? SHIP_VISUAL_SCALE_OVERRIDE[key] : undefined) ?? 1;
    const w = key ? SHIP_SIDE_WIDTH[key] : undefined;
    if (!w) return BASE_SCALE * mult;
    return BASE_SCALE * Math.pow(SHIP_SIDE_WIDTH[BASE_SHIP] / w, SIZE_NORMALIZE_K) * mult;
}

/**
 * 文化圈 → 代表战舰。每条都写清史实依据。
 * 顺序 = 查表顺序，命中即返回。
 * 🔴 [2026-11-08 主人令「霍克船（hulk）…按历史套用给军团」] 原「严禁使用 HULK/CARRACK/GALLEON/WAR_HULK」
 *    一句已删：这四型现均在用（HULK＝城堡日耳曼、CARRACK＝城堡拉丁/西班牙、GALLEON 多区、WAR_HULK＝尼德兰/英格兰）。
 *    模型本身无帆面的船由 `NavalSails.ts` 的 `SAIL_DELTAS_BY_SHIP` 补帆（HULK 补 `boat_4` 一张），不是空壳。
 */
const CULTURE_SHIP: Array<{ ship: string; why: string; regions: string[] }> = [
    // ── 东亚 ────────────────────────────────────────────────
    { ship: 'LOU_CHUAN', why: '中国楼船：高层甲板巨舰，赤壁/襄樊水战主力', regions: ['CENTRAL', 'PRE_QIN', 'NORTH', 'JIANGNAN', 'HEXI', 'SONG', 'BASHU', 'WEI'] },
    { ship: 'DRAGON_SHIP', why: '龙首战船：岭南珠江/南海龙舟形制', regions: ['LINGNAN'] },
    { ship: 'INCENDIARY_SHIP', why: '火攻艨艟：西南内河（澜沧江/怒江）快船', regions: ['DALI'] },
    { ship: 'GALLEY', why: '金人水军小型战船：松花江/黑龙江水系', regions: ['NORTHEAST'] },
    { ship: 'GALLEY', why: '辽东-渤海湾小型战船：辽据辽东半岛，圣宗东征高丽须渡鸭绿江与辽东近海', regions: ['NORTHEAST'] },
    { ship: 'GALLEY', why: '渤海国「日本道」渡海船：靺鞨自图们江出海通日本，三十四次遣日使皆走海路', regions: ['MOHE'] },
    { ship: 'GALLEY', why: '黑龙江水师战船：清初为雅克萨之战在吉林乌拉设船厂，八旗水师沿松花江-黑龙江作战', regions: ['MANCHU'] },
    { ship: 'LOU_CHUAN', why: '金军楼船：完颜亮南侵所用宋式大舰，一一六一年陈家岛海战为李宝火攻所破', regions: ['JURCHEN'] },
    { ship: 'INCENDIARY_SHIP', why: '洱海火攻快船：南诏水军扼洱海，天宝战争两度全歼唐军于洱海之滨', regions: ['NANZHAO'] },
    { ship: 'TURTLE_SHIP', why: 'DE 朝鲜专属龟甲船：李舜臣铁甲冲撞舰（鸣梁/闲山岛海战）', regions: ['JOSEON'] },
    { ship: 'GALLEY', why: '高句丽/高丽水军战船：隋唐东征与高丽抵御倭寇水军战船，鸭绿江、大同江与黄海海岸作战主力', regions: ['KOREA', 'GORYEO'] },
    // DE 没有日本专属战船。安宅船是高舷箱型大舰，先用古代大型桨帆战船顶着（⚠️无 death 帧）
    { ship: 'ANT_WAR_GALLEY', why: '代安宅船：DE 无日本专属船，暂用大型桨帆战船', regions: ['JAPAN'] },

    // ── 南亚 / 东南亚 ───────────────────────────────────────
    { ship: 'THIRISADAI', why: 'DE 南印度专属多桅巨舰：朱罗王朝远征南洋', regions: ['INDIA', 'INDIA_CASTLE', 'PURU', 'BENGALIS', 'GURJARAS', 'DELHI'] },
    { ship: 'FAST_FIRE_SHIP', why: '马六甲海峡快速突击船', regions: ['MALAY', 'SEASIA_ANTIQUITY', 'SRIVIJAYA'] },
    { ship: 'WAR_GALLEY', why: '爪哇 jong 大帆战船：满者伯夷以舰队制海群岛，郑和随员马欢与葡人皆记其船体巨大', regions: ['JAVANESE'] },
    { ship: 'HEAVY_INCENDIARY_SHIP', why: '恒河-布拉马普特拉重型内河战船：莫卧儿孟加拉总督的 nawara 舰队，长期与阿拉干-葡萄牙海盗争河口', regions: ['MUGHAL'] },
    { ship: 'INCENDIARY_SHIP', why: '红河/白藤江火攻船', regions: ['VIETNAMESE', 'KHMER'] },
    { ship: 'HEAVY_INCENDIARY_SHIP', why: '伊洛瓦底江重型内河战船', regions: ['BURMESE'] },

    // ── 地中海古典 ──────────────────────────────────────────
    { ship: 'TRIREME', why: '三列桨座战船：萨拉米斯海战的希腊主力', regions: ['GREEK', 'GREEK_MERCENARY', 'MAGNA_GRAECIA', 'ATHENIANS', 'SPARTANS'] },
    { ship: 'TRIREME', why: '三列桨座主力战舰：迦太基西地中海海上霸权核心主力（第一次布匿战争埃加迪群岛海战形制）', regions: ['CARTHAGE'] },
    { ship: 'TRIREME', why: '三列桨座主力战舰与乌鸦吊桥战船：罗马帝国地中海霸权主力（布匿战争与阿克提姆海战形制，地中海成为帝国“内湖”）', regions: ['LATIN', 'IMPERIAL_ROME', 'ROMA'] },
    { ship: 'TRIREME', why: '三列桨座战船：亚历山大提尔之围与尼阿卡斯印度洋远征舰队主力（爱琴海与东地中海战舰形制）', regions: ['MACEDONIAN'] },
    { ship: 'TRIREME', why: '三列桨座战船：萨拉米斯海战雅典与希伦同盟主力舰队（击溃波斯大舰队之决定性战舰）', regions: ['HELLENIC'] },
    { ship: 'BIREME', why: '双列桨战船：阿契美尼德海军由腓尼基人操舟（萨拉米斯海战大舰队主力）', regions: ['ACHAEMENIDS', 'PERSIAN'] },
    { ship: 'BIREME', why: '两河流域双列桨战船：辛那赫里布与尼布甲尼撒招募腓尼基工匠在幼发拉底河打造的战舰（波斯湾远征主力）', regions: ['BABYLON', 'ASSYRIAN'] },
    { ship: 'BIREME', why: '红海双列桨战船：纳巴泰控制阿卡巴湾艾拉港与红海东岸香料航路，装备双列桨战船巡弋红海北端', regions: ['NABATAEANS'] },
    { ship: 'MONOREME', why: '新王国单列桨帆战船：拉美西斯三世三角洲海战大破海上民族（麦地那哈布浮雕所绘船形）', regions: ['EGYPT'] },
    { ship: 'MONOREME', why: '青铜时代单列桨战船：赫梯苏庇路里乌玛二世征调安纳托利亚/奇里乞亚舰队，在塞浦路斯近海进行人类有文字记载的最早海战', regions: ['HITTITES'] },
    { ship: 'MONOREME', why: '尼罗河单列桨帆战船：努比亚黑法老皮耶北伐全埃及（麦罗埃与纳帕塔尼罗河水军舰队主力）', regions: ['KUSH'] },
    { ship: 'MONOREME', why: '涅达姆单列长船与凯尔特战舟：日耳曼北海与波罗的海沿岸突击战船，古典凯尔特皮舟/单列木长舟', regions: ['GERMANIC', 'CELTS'] },
    { ship: 'HEAVY_LEMBOS', why: '重型伦博斯：哥特/汪达尔渡海劫掠地中海', regions: ['GOTHS', 'VANDALS'] },
    { ship: 'MONOREME', why: '红海他施船队：所罗门与推罗王希兰合建，自以旬迦别出航俄斐（《列王纪上》9:26-28）', regions: ['HEBREWS'] },
    { ship: 'MONOREME', why: '印度河-阿拉伯海单列桨帆船：贵霜控巴巴里孔（Barbaricum）与巴利加扎，经营罗马-印度洋香料航路', regions: ['KUSHAN'] },
    { ship: 'MONOREME', why: '黑海斯基泰单列桨船：斯基泰扼塔奈斯河口与博斯普鲁斯王国合流，希腊船匠在亚速海-黑海北岸为其造桨船', regions: ['SCYTHIANS'] },
    { ship: 'LEMBOS', why: '轻型伦博斯：黑海-多瑙河沿岸快船', regions: ['AMAZONS', 'THRACIAN', 'BULGARIANS', 'SERBIA'] },

    // ── 拜占庭 / 东欧 ───────────────────────────────────────
    { ship: 'DROMON', why: 'DE 拜占庭专属德罗蒙：希腊火战舰', regions: ['EAST', 'BYZANTINE', 'ARMENIANS', 'GEORGIANS'] },
    { ship: 'MONOREME', why: '罗斯独木船队（monoxyla）：第聂伯河下黑海', regions: ['SLAVIC', 'RUS'] },
    { ship: 'MONOREME', why: '伏尔加-里海船队：可萨据伊蒂尔扼伏尔加河口，罗斯人下里海劫掠须经其许可放行', regions: ['KHAZARS'] },
    { ship: 'WAR_GALLEY', why: '桨帆战船队：彼得一世的斯克拉桨帆舰队，一七一四年甘古特海战以桨帆船胜瑞典风帆舰', regions: ['RUSSIAN'] },

    // ── 北欧 / 西欧 / 中欧 / 意大利 ───────────────────────────
    { ship: 'LONGBOAT', why: 'DE 维京专属长船：龙首、可抢滩', regions: ['VIKINGS'] },
    { ship: 'ELITE_LONGBOAT', why: '盖尔长船与大洋战舟（birlinn/currach）：不列颠-爱尔兰海凯尔特传统航海长船，兼顾抢滩与远洋', regions: ['SCOTLAND'] },
    { ship: 'ELITE_CARAVEL', why: '无敌舰队精锐/意大利远洋大帆船：威尼斯/热那亚/西班牙远洋霸权', regions: ['SPANISH', 'ITALIANS', 'CASTILE', 'ARAGON'] },
    { ship: 'CARAVEL', why: '卡拉维尔/西欧风帆战舰：英吉利/北海/大西洋十字纹大风帆主力', regions: ['BRITONS', 'BURGUNDIANS', 'POLES', 'LITHUANIANS', 'PORTUGUESE', 'TEUTONS', 'CRUSADERS', 'HRE'] },
    { ship: 'CARAVEL', why: '法兰西风帆战舰：一三四〇年斯勒伊斯海战的法国舰队，与地中海桨帆分队并立', regions: ['FRENCH'] },
    { ship: 'CARAVEL', why: '波罗的海风帆战舰：瑞典帝国海军（瓦萨号形制），十七世纪波罗的海霸权支柱', regions: ['SWEDISH'] },
    { ship: 'MONOREME', why: '涅达姆式北海长船：盎格鲁-撒克逊渡海入不列颠所用形制（萨顿胡船葬），阿尔弗雷德大王据此建舰队御丹麦人', regions: ['ANGLO_SAXON'] },
    { ship: 'MONOREME', why: '莱茵-塞纳河单列桨长船：法兰克承日耳曼船制，查理曼设海岸防务以御维京', regions: ['FRANKS'] },
    { ship: 'WAR_GALLEY', why: '地中海桨帆战船：诺曼西西里海军', regions: ['SICILIANS'] },
    { ship: 'WAR_GALLEY', why: '亚得里亚-波河桨帆战船：伦巴第王国居意大利内陆，海岸多在拜占庭手中，仅维持近岸与河川战船', regions: ['LOMBARDS'] },

    // ── 中东 / 北非 ─────────────────────────────────────────
    { ship: 'FIRE_GALLEY', why: '黎凡特-红海火攻快船', regions: ['WEST_ASIA', 'WEST_ASIA_ANTIQUITY', 'ETHIOPIANS'] },
    { ship: 'FIRE_SHIP', why: '阿拉伯突击火船：地中海/红海', regions: ['ORIE', 'MAMLUKS'] },
    { ship: 'WAR_GALLEY', why: '巴巴里桨帆战船：马格里布海岸', regions: ['BERBER', 'ALMOHAD'] },
    { ship: 'WAR_GALLEY', why: '波斯湾桨帆战船：萨珊海军', regions: ['SASANIAN'] },
    { ship: 'WAR_GALLEY', why: '波斯湾桨帆战船：萨法维经营阿巴斯港，一六二二年联英夺霍尔木兹逐葡萄牙人', regions: ['SAFAVID'] },
    { ship: 'WAR_GALLEY', why: '黑海-地中海桨帆战船：罗姆苏丹凯考巴德一世建锡诺普与阿拉尼亚两处船厂', regions: ['SELJUQ'] },
    { ship: 'WAR_GALLEY', why: '奥斯曼桨帆舰队：普雷韦扎（1538）与勒班陀（1571）的地中海主力形制', regions: ['OTTOMAN'] },
    { ship: 'CANOE', why: '板缀舟 itaomacip：阿伊努渡北海道-库页岛-千岛列岛的缝合板舟，兼作海兽猎舟', regions: ['AINU'] },
    { ship: 'CANOE', why: '尼日尔河战舟与大湖区水网战船：西非内陆帝国以河船控尼日尔河湾商道（加纳、马里皆恃之），非洲原住民传统水战主力独木战舟', regions: ['GHANA', 'MALI', 'AFRICA'] },

    // ── 美洲 ────────────────────────────────────────────────
    { ship: 'CANOE', why: '武装独木战舟：特斯科科湖水战与玛雅佩滕-乌苏马辛塔河雨林战船（美洲无风帆远洋船形制）', regions: ['AMERICA', 'ANDE', 'MAYANS', 'CHIMU', 'TARASCAN', 'MAPUCHE', 'MUISCA', 'TUPI', 'INCA'] },

    // ── 内陆：没有航海传统，给渡河筏（史实如此，不硬凑战舰）──
    // ⚠️ [2026-09-07 主人裁决] 所有文化区都必须登记船型，一个不许落空 —— 不挨着海的也要有，
    //    因为军团可能一路打到海边。内陆文化给渡河筏正是史实，但不能靠 FALLBACK 兜底。
    // 🔴 [2026-09-18 全面修复] 下面这 6 个区原先**没登记**，而它们又没有对应的军团可挂船
    //    （`CULTURE_LEGION_NAMES` 里查不到），于是真的落回 FALLBACK_SHIP —— 实测：
    //    城堡奇穆/城堡塔拉斯科/古典中亚/古典东南亚/城堡印度/古典西亚 会在海上开出一艘地中海桨帆战船。
    //    按主人 2026-09-07 定死的「所有文化区必须显式登记，不许靠兜底」补登记，
    //    船一律沿用**同母体/同代兄弟区**已定的那一艘（不新造史实说法）。
    //    实测：`npx tsx --import ./tools/sim-preload.mjs scratch/_check_missing_regions.mts` → 现 0 个落兜底。
    { ship: 'DEMO_RAFT', why: '渡河木筏：内陆游牧/高原/绿洲，历史上无海军', regions: ['STEPPE', 'HUNS', 'CUMAN', 'TIBET', 'CENTRAL_ASIA', 'CENTRAL_ASIA_ANTIQUITY', 'MAGYAR', 'BOHEMIANS', 'TURKS', 'ROURAN', 'UIGHUR', 'SOGDIANS', 'HEPHTHALITES', 'PASHTUN', 'KARA_KHITAN', 'TIMURID', 'ILKHANATE', 'MONGOL'] },
    { ship: 'GALLEY', why: '内陆河渡桨船：塞种/乌孙/羌居妫水、热海、湟水诸河谷，以小型桨船控渡口（古典军团一律配战船，不吃木筏）', regions: ['WESTERN', 'WUSUN', 'QIANG'] },
    { ship: 'DEMO_RAFT', why: '黄河羊皮筏：西夏据宁夏平原与河西走廊，渡黄河恃充气羊皮筏（浑脱），无海岸线', regions: ['TANGUT'] },
    { ship: 'DEMO_RAFT', why: '湟水皮筏：羌人居青藏东缘河谷，以皮筏渡湟水/洮河，无航海传统', regions: ['QIANG'] },
    { ship: 'DEMO_RAFT', why: '旁遮普五河渡筏：锡克帝国全境内陆，仅需渡萨特累季/杰赫勒姆等河', regions: ['SIKH'] },
    { ship: 'DEMO_RAFT', why: '阿尔卑斯湖筏：瑞士各州全境内陆，仅琉森湖/日内瓦湖有舟楫之利', regions: ['SWISS'] },

    // 2026-10-26 修复显式登记缺口：逐区记录修复前 getCultureNavalShip(region, null) 的实际返回，
    // 只消除兜底与漏登记，不重新设计海军、不改变任何区现用船型。
    { ship: 'WAR_GALLEY', why: '沿用各区当前实际使用的通用桨帆战船，补显式登记，不改变现用模型', regions: [
        'SLAVIC_FEUDAL', 'SLAVIC_CASTLE', 'SLAVIC_IMPERIAL',
        'GERMANIC_FEUDAL', 'GERMANIC_IMPERIAL', 'LATIN_IMPERIAL', 'LATIN_FEUDAL',
        'WEST_ASIA_CASTLE', 'CELTS_FEUDAL', 'IROQUOIS', 'TAIRONA', 'TEHUELCHE',
        'GOJOSEON', 'JAPAN_ANTIQUITY', 'JAPAN_IMPERIAL',
        'CENTRAL_ASIA_CASTLE', 'CENTRAL_ASIA_IMPERIAL',
        'STEPPE_ANTIQUITY', 'STEPPE_FEUDAL', 'STEPPE_IMPERIAL',
        'AFRICA_ANTIQUITY', 'AFRICA_CASTLE', 'AFRICA_IMPERIAL',
        'PERSIAN_CASTLE', 'SEASIA_FEUDAL', 'SEASIA_CASTLE', 'SEASIA_IMPERIAL',
        'NORTHAM_IMPERIAL', 'SOUTHAM_IMPERIAL', 'ORIE_ANTIQUITY', 'YARLUNG',
        'INDIA_FEUDAL', 'INDIA_IMPERIAL',
    ] },
    { ship: 'DEMO_RAFT', why: '沿用内陆高原与绿洲各区当前实际使用的渡河木筏，补显式登记，不改变现用模型', regions: ['TIBET_CASTLE', 'TIBET_IMPERIAL', 'WESTERN_FEUDAL', 'WESTERN_CASTLE', 'WESTERN_IMPERIAL'] },
    { ship: 'HULK', why: '🔴 [2026-11-08 主人令「霍克船（hulk）…按历史套用给军团」] 城堡日耳曼（北海—波罗的海）＝霍克船（hulk）：12–15 世纪北欧大型单桅帆船，汉萨同盟 14–15 世纪的武装商船／战船主力（吕贝克、汉堡、不来梅），与条顿骑士团国同处此海域；模型无帆面由 NavalSails 补 boat_4 帆。原 2026-11-07「改用柯克船 TRADE_COG、HULK 禁用」旧判据本次作废（柯克船仍归城堡时代易北河军团）', regions: ['GERMANIC_CASTLE'] },
    { ship: 'CARRACK', why: '沿用城堡拉丁当前军团绑定的卡拉克帆船，补显式登记，不改变现用模型', regions: ['LATIN_CASTLE'] },
    { ship: 'ANT_ELITE_GALLEY', why: '沿用古典孟加拉当前军团绑定的高级古典桨帆船，补显式登记，不改变现用模型', regions: ['BENGALIS_ANTIQUITY'] },
    { ship: 'ELITE_CANNON_GALLEON', why: '沿用帝国奥斯曼当前军团绑定的高级炮舰，补显式登记，不改变现用模型', regions: ['OTTOMAN_IMPERIAL'] },
    { ship: 'LOU_CHUAN', why: '沿用帝国大明当前军团绑定的中国楼船，补显式登记，不改变现用模型', regions: ['MING'] },
    { ship: 'DRAGON_SHIP', why: '沿用帝国中原当前军团绑定的龙头战舰，补显式登记，不改变现用模型', regions: ['HUAXIA_IMPERIAL'] },
];

/** 区 → 船的查找表（模块加载时摊平一次） */
const REGION_TO_SHIP = new Map<string, string>();
for (const row of CULTURE_SHIP) {
    for (const r of row.regions) if (!REGION_TO_SHIP.has(r)) REGION_TO_SHIP.set(r, row.ship);
}

import { CITIES_V2 } from '../data/cities_v2';
import { STARTING_CAPITALS } from '../data/StartingCapitals';
import { getCityRegion } from '../systems/RegionSystem';
import { getLegionCompositionByName, CULTURE_LEGION_NAMES } from './CultureFormations';
import { FACTION_COMPOSITIONS } from '../data/FactionCompositions';

const _factionRegionCache = new Map<string, string>();

export function getFactionCultureRegion(factionId: string): string | undefined {
    if (_factionRegionCache.has(factionId)) return _factionRegionCache.get(factionId) || undefined;
    const capId = STARTING_CAPITALS[factionId];
    const city = (capId ? CITIES_V2.find((c) => c.id === capId) : undefined)
        ?? CITIES_V2.find((c) => c.factionId === factionId);
    if (!city) {
        _factionRegionCache.set(factionId, '');
        return undefined;
    }
    const region = city.buildingStyle || city.region || getCityRegion({ latitude: city.lat, longitude: city.lng });
    _factionRegionCache.set(factionId, region);
    return region;
}

/** 兜底：区未登记时用通用桨帆战船（不是楼船 —— 别让欧洲势力默认开中国船） */
const FALLBACK_SHIP = 'WAR_GALLEY';

/**
 * 势力级船型覆盖（2026-09-01 修「舰队模型错」）：文化区映射会误伤同区其他势力
 * （如 LATIN 区另有法兰克/意大利城邦、AMERICA 区另有美洲原住民），这里按省份精确指定，
 * 优先级最高，不动文化区表。素材都已提取（16 向齐全），改映射即生效。
 */
const FACTION_NAVAL_SHIP_OVERRIDE: Record<string, NavalShipAssetId> = {
    luoma_diguo: 'WAR_GALLEY',     // 罗马帝国：地中海桨帆战船
    naxos_ancient: 'TRIREME',      // 纳克索斯：希腊三列桨
    maqidun: 'WAR_LEMBOS',         // 马其顿·佩拉：腓力五世大批装备伦博斯突击舰，与伊利里亚同制
    kejila: 'ELITE_LEMBOS',        // 科孚：亚得里亚-伊利里亚海域精锐伦博斯快船
    jialebi: 'ELITE_CARAVEL',      // 卡塔赫纳：西班牙珍宝船队要塞，应西班牙精锐卡拉维尔
    xiyindu: 'ELITE_CARAVEL',      // 西印度·圣多明各：哥伦布殖民总督要塞，应西班牙精锐卡拉维尔
    xingelana: 'ELITE_CARAVEL',    // 新格拉纳达·巴拿马：卡斯蒂利亚殖民总督要塞，应西班牙精锐卡拉维尔
    baiyiya: 'CARAVEL',            // 巴西·萨尔瓦多：葡属巴西都督府，军团「索萨远征队」= 葡王室远征队，应葡萄牙卡拉维尔
    yinggelan: 'CARAVEL',          // 英格兰·亨利五世：英格兰正规风帆战舰
    kanpaniya: 'WAR_GALLEY',       // 那不勒斯·安茹：地中海桨帆战船
    osman: 'WAR_GALLEY',           // 奥斯曼·穆罕默德二世：15世纪地中海桨帆舰队
};

/** 获取军团绑定的专属海军模型（🔴 2026-09-16 主人定「海军兵模和军团绑在一起」） */
export function getLegionNavalShip(legionName?: string | null): NavalShipAssetId | null {
    if (!legionName) return null;
    const comp = getLegionCompositionByName(legionName);
    return comp?.shipId ?? null;
}

export function getCultureNavalShip(
    region?: string | null,
    factionId?: string | null,
    legionName?: string | null,
): NavalShipAssetId {
    // 🔴 [2026-09-16 主人定「海军兵模和军团绑在一起」]
    // 1. 最高优先级：军团自身绑定的海军模型
    if (legionName) {
        const legionShip = getLegionNavalShip(legionName);
        if (legionShip) return legionShip;
    }
    // 2. 势力挂靠的军团所绑定的海军模型
    if (factionId) {
        const customLegionName = FACTION_COMPOSITIONS[factionId]?.legionName;
        if (customLegionName) {
            const legionShip = getLegionNavalShip(customLegionName);
            if (legionShip) return legionShip;
        }
        if (FACTION_NAVAL_SHIP_OVERRIDE[factionId]) return FACTION_NAVAL_SHIP_OVERRIDE[factionId];
    }
    // 3. 文化母体军团绑定的海军模型
    const resolvedRegion = region ?? (factionId ? getFactionCultureRegion(factionId) : null);
    if (resolvedRegion) {
        const defaultLegion = (CULTURE_LEGION_NAMES as Record<string, string>)[resolvedRegion];
        if (defaultLegion) {
            const defShip = getLegionNavalShip(defaultLegion);
            if (defShip) return defShip;
        }
        const upper = resolvedRegion.toUpperCase();
        if (REGION_TO_SHIP.has(upper)) return REGION_TO_SHIP.get(upper)!;
    }
    return FALLBACK_SHIP;
}

/** 供验收脚本读的分配明细（区 → 船 + 史实依据） */
export function listCultureNavalShips(): Array<{ ship: string; why: string; regions: string[] }> {
    return CULTURE_SHIP;
}

export function getNavalShipAssetId(
    _troops: number,
    region?: string | null,
    factionId?: string | null,
    legionName?: string | null,
): NavalShipAssetId {
    return getCultureNavalShip(region, factionId, legionName);
}

/**
 * 战船 AssetID 对应官方标准中文名
 *
 * 🔴 [2026-09-18 主人「全面修复」] 本表必须与兵种表 `DE_UNITS_CATALOG`（`src/legion-editor/main.ts`）
 *    **逐条同名**：同一艘船在「兵种鉴赏 / 选船弹窗 / 军团编辑·舰队卡片」读的是**兵种表名**，
 *    在「海军编排面板 / 玩家 HUD ⚓ / 势力卡片舰队徽标 / 一键复制」读的是**本表名** ——
 *    两处不一致就是同一艘船挂着两个名字。项目自己的改名接口 `/api/rename-unit`（vite.config.ts）
 *    改兵种名时也是「兵种表 + WarTypes.ts + 本表」三处同改，本表即按此约定**以兵种表名为准**对齐。
 *    本次修复：14 条两表不一致的对齐到兵种表名（如 火炮战舰→炮舰、大型大帆船→盖伦帆船、
 *    重型爆破船→爆破舰），并补上原先漏登的两艘（ELITE_TURTLE_SHIP / LEVIATHAN）——
 *    漏登时 `getNavalShipChineseName()` 会把 **素材 ID 原样**吐给玩家（HUD 显示「LEVIATHAN」）。
 *    ⚠️ ONAGER_SHIP 例外取「中型投石舰」而非兵种表旧名：DE 本体官方简中是**中型**投石船
 *    （Onager＝中型投石车；本项目陆地兵种 `onager` 也自叫「欧洲中型投石车高级」），
 *    「重型」是错的档次，兵种表那条已同步改正。
 *    实测：`node scratch/_audit_naval_chain.cjs`（46 条船 × 5 张表）—— 现在 0 条不一致。
 */
export const NAVAL_SHIP_CHINESE_NAMES: Record<string, string> = {
    LOU_CHUAN: '中国楼船',
    DRAGON_SHIP: '龙头战舰',
    INCENDIARY_SHIP: '燃烧战船',
    GALLEY: '桨帆船',
    TURTLE_SHIP: '龟船',
    ELITE_TURTLE_SHIP: '龟船高级',
    ANT_WAR_GALLEY: '古典大战舰',
    THIRISADAI: '孟加拉楼船',
    FAST_FIRE_SHIP: '快速喷火船',
    WAR_GALLEY: '大战舰',
    HEAVY_INCENDIARY_SHIP: '重型燃烧战船',
    TRIREME: '三列桨座战船',
    /** 旗舰：与小写 `hero_themistocles` 同名（兵种表名），马其顿军团的舰队模型 */
    HERO_THEMISTOCLES: '英雄 地米斯托克利 雅典',
    HERO_ARTEMISIA: '英雄 阿尔特米西亚 阿契美尼德',
    HERO_DIONYSUS: '英雄 狄奥尼索斯 希腊',
    HERO_AEGINETAN: '英雄 波利克里托斯 希腊',
    BIREME: '双列桨座战船',
    MONOREME: '单列桨座战船',
    HEAVY_LEMBOS: '希腊重型伦博斯重装',
    LEMBOS: '希腊轻型伦博斯',
    DROMON: '德罗蒙战舰',
    LONGBOAT: '维京长船',
    ELITE_LONGBOAT: '维京长船高级',
    DREKI: '英雄·龙船',
    HERO_DREKI: '英雄 龙船 维京',
    HERO_STOERTEBEKER: '英雄 斯托尔特贝克 条顿',
    // 2026-10-19 主人令：英雄舰船登记为舰队模型
    HERO_LEIFERIKSON: '英雄 莱夫 埃里克松 维京',
    THE_MIDDLEBROOK: '米德尔布鲁克',
    HERO_VASCODAGAMA: '英雄 瓦斯科 达 伽马 葡萄牙',
    HERO_ADMIRALYISUNSHIN: '英雄 李舜臣将军 高丽',
    SHP_FLAGSHIP: '英雄 尼阿库斯旗舰 马其顿',
    HERO_FLAGSHIPOFNEARCHOS: '英雄 尼阿库斯旗舰 马其顿',
    BOARDING_GALLEY: '欧洲接舷战船特殊',
    ELITE_CARAVEL: '卡拉维尔帆船高级',
    CARAVEL: '卡拉维尔帆船',
    FIRE_GALLEY: '喷火桨帆船',
    FIRE_SHIP: '喷火船',
    CANOE: '美洲独木舟特殊',
    DEMO_RAFT: '爆破木筏',
    ANT_GALLEY: '古典桨帆船',
    ANT_ELITE_GALLEY: '古典桨帆船高级',
    CARRACK: '克拉克帆船',
    CANNON_GALLEON: '炮舰',
    ELITE_CANNON_GALLEON: '炮舰高级',
    CATAPULT_GALLEON: '投石盖伦船',
    CATAPULT_SHIP: '投石舰',
    DEMO_SHIP: '爆破舰',
    HEAVY_DEMO_SHIP: '重型爆破舰',
    INCENDIARY_RAFT: '燃烧木筏',
    MERCHANT_SHIP: '商船',
    JUNK: '中式帆船',
    TRADE_COG: '柯克货船',
    TRANSPORT_SHIP: '运输船',
    ONAGER_SHIP: '中型投石舰',
    WAR_HULK: '霍克船高级',
    HULK: '霍克船',
    WAR_LEMBOS: '希腊战型伦博斯高级',
    ELITE_LEMBOS: '希腊旗舰伦博斯重装',
    GALLEON: '盖伦帆船',
    LEVIATHAN: '利维坦',
};

/** 获取战船标准中文名 */
export function getNavalShipChineseName(shipId?: string | null): string {
    if (!shipId) return '战舰';
    return NAVAL_SHIP_CHINESE_NAMES[shipId.toUpperCase()] ?? shipId;
}

/**
 * ═══ 战船武器：先照史实，再照 DE 本体 ═══════════════════════════════
 *
 * 🔴 [2026-09-02 主人裁决] 判据只有两条，顺序不能反：**首先符合历史**，然后参考 DE 怎么做。
 *
 * 每条都注明依据。DE 依据取自本体单位说明原文
 * （`resources/en/strings/key-value/key-value-strings-utf8.txt`，2026-09-02 实读），
 * 不是转述、不是记忆。DE 本体里**唯一**被标 "Gunpowder" 的战船是加农炮舰，
 * 也**只有**它有炮口焰素材（`MUZZLE_CANNONGALLEON`，16 向）。
 *
 * ⚠️ 已作废的写法（2026-09-02 撤销，勿再写回来）：曾有一张 `isNavalCannonCapable`
 *    的布尔清单，把楼船和德罗蒙判成「重炮」—— 汉代楼船没有火炮，拜占庭德罗蒙用的是
 *    希腊火虹吸喷管也不是炮；那张表里还有 8 项船号在本作根本取不到（CARRACK/GALLEON
 *    等，本文件开头明令严禁使用）。
 */
export type NavalWeapon =
    /** 火炮：炮口焰 + 炮声 + 炮弹落水水花 */
    | 'cannon'
    /** 希腊火 / 喷火：火焰弹，无炮声 */
    | 'greekfire'
    /** 投石/抛石重器：石弹 + 落水水花，无炮声 */
    | 'trebuchet'
    /** 弓弩箭雨：所有战船的基础火力（甲板上永远有弓手） */
    | 'arrow'
    /** 标枪：古典地中海撞角船甲板近距投掷（史实增强；DE 船载几乎不用） */
    | 'javelin'
    /** 撞角冲撞 / 接舷 / 自爆：近战，不产生投射物 */
    | 'ram';

/**
 * 甲板「箭」层的画面弹种（史实优先，DE 抛射物作参考）。
 * 🔴 [2026-11-19] 火箭不是默认；仅日后有明确史地/科技依据再开 `fire`。
 */
export type NavalArrowVisual = 'arrow' | 'bolt' | 'fire';

/** DE 加莱/大战舰/孟加拉楼船主弹 = Light/Heavy Ballista → 弩箭 */
const DECK_BOLT_SHIPS = new Set<string>([
    'GALLEY',
    'WAR_GALLEY',
    'THIRISADAI',
]);

/**
 * 取甲板箭层抛射物外观。炮舰/楼船/长船等默认普通箭；加莱系跟 DE 用弩箭。
 */
export function getNavalArrowVisual(shipAssetId?: string | null): NavalArrowVisual {
    if (shipAssetId && DECK_BOLT_SHIPS.has(shipAssetId)) return 'bolt';
    return 'arrow';
}

/**
 * 船号 → 除箭之外的武器。箭是所有船的基础层，不写进表里。
 * 表里没有的船 = 只有箭（兜底 WAR_GALLEY 正是这一类）。
 */
const SHIP_EXTRA_WEAPONS: Record<string, { weapons: NavalWeapon[]; why: string }> = {
    // ── 火炮 ────────────────────────────────────────────────
    CANNON_GALLEON: { weapons: ['cannon'], why: 'DE 原文 "Siege Gunpowder Warship"：本体唯一标火药的战船' },
    ELITE_CANNON_GALLEON: { weapons: ['cannon'], why: '同上（精锐级）' },
    CARAVEL: { weapons: ['cannon'], why: '史实 15-16 世纪卡拉维尔/大帆船装舷炮；DE 原文 "ranged pass through attack"' },
    ELITE_CARAVEL: { weapons: ['cannon'], why: '同上（精锐级）' },
    TURTLE_SHIP: { weapons: ['cannon'], why: '史实 1592 李舜臣龟船装天/地/玄/黄字铳筒；DE 原文 "Siege Warship"（DE 弹种是火箭车，本作按史实用炮）' },
    ELITE_TURTLE_SHIP: { weapons: ['cannon'], why: '同上（精锐级）' },

    // ── 希腊火 / 喷火 ────────────────────────────────────────
    DROMON: { weapons: ['greekfire'], why: '史实拜占庭德罗蒙用希腊火虹吸喷管（不是炮）；DE 原文 "long range blast attack"' },
    FIRE_GALLEY: { weapons: ['greekfire'], why: 'DE 原文 "spews fire at close range"' },
    FIRE_SHIP: { weapons: ['greekfire'], why: 'DE 原文 "spews fire at close range"' },
    FAST_FIRE_SHIP: { weapons: ['greekfire'], why: 'DE 原文 "spews fire at close range"' },
    DRAGON_SHIP: { weapons: ['greekfire'], why: 'DE 原文 "Chinese unique Warship that spews fire at close range"' },

    // ── 投石重器 ────────────────────────────────────────────
    LOU_CHUAN: { weapons: ['trebuchet'], why: 'DE 原文 "fires arrows at units and uses a long range trebuchet weapon against buildings"：汉代楼船是箭 + 牵引抛石机，没有火炮' },
    CATAPULT_GALLEON: { weapons: ['trebuchet'], why: 'DE 原文 "Anti-building Siege Warship with long range"' },
    CATAPULT_SHIP: { weapons: ['trebuchet'], why: '同抛石舰一类' },
    ONAGER_SHIP: { weapons: ['trebuchet'], why: 'DE 原文 "Siege Warship with ranged blast attack"' },

    // ── 撞角 / 接舷 / 自爆（近战；古典地中海另加甲板标枪）──────────
    TRIREME: { weapons: ['javelin', 'ram'], why: 'DE 近战撞角；史实甲板投矛/标枪' },
    /** 马其顿军团旗舰：与 TRIREME 同型（同一套 16 向图）→ 同样靠撞角 */
    HERO_ARTEMISIA: { weapons: ['javelin', 'ram'], why: '古典旗舰：撞角 + 甲板标枪' },
    HERO_THEMISTOCLES: { weapons: ['javelin', 'ram'], why: '古典三列桨：撞角 + 甲板标枪' },
    HERO_DIONYSUS: { weapons: ['javelin', 'ram'], why: '古典三列桨：撞角 + 甲板标枪' },
    HERO_AEGINETAN: { weapons: ['javelin', 'ram'], why: '古典三列桨：撞角 + 甲板标枪' },
    DREKI: { weapons: ['ram'], why: '维京英雄龙船：接舷冲撞与弓箭齐发（不用标枪）' },
    HERO_DREKI: { weapons: ['ram'], why: '维京英雄龙船：接舷冲撞与弓箭齐发' },
    HERO_LEIFERIKSON: { weapons: ['ram'], why: '维京英雄龙船：与 DREKI 同型，接舷冲撞与弓箭齐发' },
    THE_MIDDLEBROOK: { weapons: ['ram'], why: '维京英雄龙船：与 DREKI 同型，接舷冲撞与弓箭齐发' },
    HERO_STOERTEBEKER: { weapons: ['ram'], why: '海盗斯托尔特贝克旗舰：沿用重型爆破舰，接舷与爆破' },
    // 2026-10-19 主人令：英雄舰船登记为舰队模型（武器照所借船型）
    HERO_VASCODAGAMA: { weapons: ['cannon'], why: '与 ELITE_CARAVEL 同型（卡拉维尔帆船高级 16 向图）：远洋火炮帆船' },
    HERO_ADMIRALYISUNSHIN: { weapons: ['cannon'], why: '与 ELITE_TURTLE_SHIP 同型（龟船高级 16 向图）：龟船火炮' },
    SHP_FLAGSHIP: { weapons: ['javelin', 'ram'], why: '古典马其顿巨型旗舰：撞角 + 甲板标枪' },
    HERO_FLAGSHIPOFNEARCHOS: { weapons: ['javelin', 'ram'], why: '古典马其顿巨型旗舰：撞角 + 甲板标枪' },
    BOARDING_GALLEY: { weapons: ['javelin', 'ram'], why: '接舷战船：乌鸦吊桥 + 甲板标枪' },
    BIREME: { weapons: ['javelin', 'ram'], why: '双列桨：撞角 + 甲板标枪' },
    MONOREME: { weapons: ['javelin', 'ram'], why: '单列桨：撞角 + 甲板标枪' },
    // 古典（antiquity）桨帆船：古代桨帆战船靠撞角冲撞，与三列桨同类
    ANT_GALLEY: { weapons: ['javelin', 'ram'], why: '古典桨帆船：撞角 + 甲板标枪' },
    ANT_WAR_GALLEY: { weapons: ['javelin', 'ram'], why: '古典大战舰：撞角 + 甲板标枪' },
    ANT_ELITE_GALLEY: { weapons: ['javelin', 'ram'], why: '古典桨帆船高级：撞角 + 甲板标枪' },
    LEMBOS: { weapons: ['ram'], why: 'DE 原文 "Light scouting Warship with weak melee attack"' },
    WAR_LEMBOS: { weapons: ['ram'], why: '同上' },
    HEAVY_LEMBOS: { weapons: ['ram'], why: '同上' },
    ELITE_LEMBOS: { weapons: ['ram'], why: '同上' },
    HULK: { weapons: ['ram'], why: 'DE 原文 "close range melee attack"' },
    WAR_HULK: { weapons: ['ram'], why: '同上' },
    CARRACK: { weapons: ['ram'], why: '同上' },
    DEMO_RAFT: { weapons: ['ram'], why: 'DE 原文 "armed with explosives that self-destructs"：渡河筏，没有远程重器' },
    DEMO_SHIP: { weapons: ['ram'], why: '同上' },
    HEAVY_DEMO_SHIP: { weapons: ['ram'], why: '同上' },
    INCENDIARY_RAFT: { weapons: ['ram', 'greekfire'], why: 'DE 原文 "Burning Demolition Warship that self-destructs"：火攻船，带火' },
    INCENDIARY_SHIP: { weapons: ['ram', 'greekfire'], why: '同上' },
    HEAVY_INCENDIARY_SHIP: { weapons: ['ram', 'greekfire'], why: '同上' },
};

/**
 * 势力级武器覆盖：同一船号在不同年代不是同一回事，用势力精确修。优先级高于船表。
 */
const FACTION_NAVAL_WEAPON_OVERRIDE: Record<string, NavalWeapon[]> = {
    // 奥斯曼·穆罕默德二世（15 世纪）：加莱船首已架重炮，1453 年封锁博斯普鲁斯即用舰炮。
    // 船型仍是 WAR_GALLEY（史实就是加莱），但通用加莱的「只有箭」在这个年代不成立。
    osman: ['arrow', 'cannon'],
};

/**
 * 取一艘船的全部武器。箭是基础层，永远包含 —— 甲板上永远有弓手，
 * 纯自爆船也一样（否则内陆势力的海战会一声不响，本作是观赏向直播）。
 */
export function getNavalWeapons(shipAssetId?: string | null, factionId?: string | null): NavalWeapon[] {
    if (factionId && FACTION_NAVAL_WEAPON_OVERRIDE[factionId]) {
        return FACTION_NAVAL_WEAPON_OVERRIDE[factionId];
    }
    const extra = shipAssetId ? SHIP_EXTRA_WEAPONS[shipAssetId]?.weapons : undefined;
    return extra ? ['arrow', ...extra] : ['arrow'];
}

/** 供验收脚本读的武器分配明细（船号 → 武器 + 依据） */
export function listNavalShipWeapons(): Record<string, { weapons: NavalWeapon[]; why: string }> {
    return SHIP_EXTRA_WEAPONS;
}

/** 按船型侧向像素长度折算质量/吨位系数（192px WAR_GALLEY = 1.0，范围 0.45..2.6） */
export function getNavalShipMass(shipId?: string | null): number {
    const px = (shipId && SHIP_SIDE_WIDTH[shipId]) || 192;
    return Math.max(0.45, Math.min(2.6, Math.pow(px / 192, 1.5)));
}

/** AoE2 DE 原版战船属性（HP 与航速），未单列者取 WAR_GALLEY 基准 (135 / 1.43) */
const DE_SHIP_STATS: Record<string, { hp: number; speed: number }> = {
    GALLEY: { hp: 120, speed: 1.43 },
    WAR_GALLEY: { hp: 135, speed: 1.43 },
    GALLEON: { hp: 165, speed: 1.43 },
    ANT_GALLEY: { hp: 120, speed: 1.43 },
    ANT_WAR_GALLEY: { hp: 135, speed: 1.43 },
    ANT_ELITE_GALLEY: { hp: 165, speed: 1.43 },
    FIRE_GALLEY: { hp: 100, speed: 1.30 },
    FIRE_SHIP: { hp: 120, speed: 1.35 },
    FAST_FIRE_SHIP: { hp: 140, speed: 1.43 },
    CANNON_GALLEON: { hp: 120, speed: 1.10 },
    ELITE_CANNON_GALLEON: { hp: 150, speed: 1.10 },
    CATAPULT_GALLEON: { hp: 160, speed: 1.15 },
    CATAPULT_SHIP: { hp: 160, speed: 1.15 },
    ONAGER_SHIP: { hp: 160, speed: 1.15 },
    DROMON: { hp: 150, speed: 1.20 },
    LOU_CHUAN: { hp: 240, speed: 1.05 },
    THIRISADAI: { hp: 250, speed: 1.20 },
    TURTLE_SHIP: { hp: 200, speed: 0.90 },
    ELITE_TURTLE_SHIP: { hp: 300, speed: 0.90 },
    HERO_ADMIRALYISUNSHIN: { hp: 300, speed: 0.90 },
    CARAVEL: { hp: 130, speed: 1.43 },
    ELITE_CARAVEL: { hp: 150, speed: 1.43 },
    HERO_VASCODAGAMA: { hp: 150, speed: 1.43 },
    LONGBOAT: { hp: 130, speed: 1.54 },
    ELITE_LONGBOAT: { hp: 160, speed: 1.54 },
    DREKI: { hp: 145, speed: 1.54 },
    HERO_DREKI: { hp: 160, speed: 1.54 },
    HERO_LEIFERIKSON: { hp: 160, speed: 1.54 },
    THE_MIDDLEBROOK: { hp: 160, speed: 1.54 },
    DRAGON_SHIP: { hp: 150, speed: 1.40 },
    TRIREME: { hp: 145, speed: 1.45 },
    HERO_THEMISTOCLES: { hp: 145, speed: 1.45 },
    HERO_ARTEMISIA: { hp: 145, speed: 1.45 },
    HERO_DIONYSUS: { hp: 145, speed: 1.45 },
    HERO_AEGINETAN: { hp: 145, speed: 1.45 },
    BIREME: { hp: 125, speed: 1.43 },
    MONOREME: { hp: 110, speed: 1.35 },
    BOARDING_GALLEY: { hp: 115, speed: 1.35 },
    LEMBOS: { hp: 100, speed: 1.55 },
    WAR_LEMBOS: { hp: 115, speed: 1.55 },
    HEAVY_LEMBOS: { hp: 130, speed: 1.55 },
    ELITE_LEMBOS: { hp: 145, speed: 1.55 },
    HULK: { hp: 160, speed: 1.15 },
    WAR_HULK: { hp: 200, speed: 1.15 },
    CARRACK: { hp: 180, speed: 1.20 },
    SHP_FLAGSHIP: { hp: 280, speed: 1.25 },
    HERO_FLAGSHIPOFNEARCHOS: { hp: 280, speed: 1.25 },
    DEMO_RAFT: { hp: 65, speed: 1.55 },
    DEMO_SHIP: { hp: 80, speed: 1.60 },
    HEAVY_DEMO_SHIP: { hp: 95, speed: 1.60 },
    HERO_STOERTEBEKER: { hp: 130, speed: 1.50 },
    INCENDIARY_RAFT: { hp: 65, speed: 1.55 },
    INCENDIARY_SHIP: { hp: 80, speed: 1.60 },
    HEAVY_INCENDIARY_SHIP: { hp: 95, speed: 1.60 },
    JUNK: { hp: 100, speed: 1.35 },
    CANOE: { hp: 95, speed: 1.40 },
    MERCHANT_SHIP: { hp: 110, speed: 1.25 },
    TRADE_COG: { hp: 110, speed: 1.25 },
    TRANSPORT_SHIP: { hp: 120, speed: 1.30 },
};

export function getNavalDeStats(shipId?: string | null): { hp: number; speed: number } {
    return (shipId ? DE_SHIP_STATS[shipId] : undefined) ?? { hp: 135, speed: 1.43 };
}
