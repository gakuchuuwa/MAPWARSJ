/**
 * 编年史导演编排表（单一真源）：出场、随行主将、出发地、途经与走法全写在本文件（原独立段表已废除）。
 *
 * 只写「编排」：哪场进主线、跟谁（随行主将）、打仗还是叙事、对手是谁。
 * 事件名、年份、坐标、两段播报一律取自编年史 json（唯一真源），由
 * `tools/chronicle/import-mainline.mts` 合成为 `ChronicleMainline.generated.ts`，本表不重复。
 *
 * 当前范围：九幕体制（方案 B，当前 51 章 824 场，前 550—1864；第 1–2 幕已锁库，第 3–9 幕逐幕精修）。
 * 依据：第 1—3 棒 `docs/02-design/systems/编年史开篇-第一段第1至3棒-细节清单-2026-11-13.md`；
 * 第 4 棒起按 GG《主线大纲_审定版_2026-11-13》棒次，逐场按史定案（出处写在每行注释）。
 * 主线战斗场：玩家去该场出发据点找随行主将（路上念战略播报）→ 随军行军（有史载途经地按站走）→ 战场进战术模式（念战术播报）。
 * 同一主将连战：军团自上一战场续行；换主将：战后离队去下一场出发据点。
 * 临淄受降为叙事场（不开战、照样行军）；据点代表方圆 50km，被攻城落在某据点 50km 内即按该据点打；同据点同场战争只留最知名一场（注「不收」）；
 * 距现有据点均超过 50km 的注「待定」（须新建据点）。
 */

export interface ChronicleScriptRouteLeg {
    mode: 'land' | 'sea';
    /** 途经停靠节点名或 ID（由 import-mainline 按路网节点解析） */
    hops?: string[];
}

export interface ChronicleScriptWaypoint {
    name: string;
    lat: number;
    lng: number;
    leg?: ChronicleScriptRouteLeg;
}

export interface ChronicleScriptEntry {
    /** 编年史 json 的事件 ID */
    eventId: string;
    /** 棒号（第 1—3 棒为旧版接力链；第 4 棒起同 GG 大纲棒号，如 '6A'） */
    baton: number | string;
    /** 随行主将：玩家这一场跟谁 */
    leadGeneralId: string;
    /**
     * 🔴 [2026-11-27 R2.3] 战役级随行势力覆盖（易帜名将）：不填＝档案 `factionId`。
     * 填写则本场旗号／色／名／沿途改旗／敌我／军团编制（时代×新势力文化）全跟该势力。
     * 同将中途易帜禁用 `fromPrevField`，续行军团原地换装不断开（R3.1）。
     */
    leadFactionId?: string;
    /** battle：开战术战；narrative：不开战，但照样行军（沿 route 开到 occupyAfter 据点，按锚点念屏，抵达念完改旗） */
    kind: 'battle' | 'narrative';
    /** 主将在这一战站哪边 */
    role?: 'attacker' | 'defender';
    /** 对手势力 */
    enemyFactionId?: string;
    /** 对手武将（史失其名则不填，显示「军团名＋将军」） */
    enemyGeneralId?: string;
    /** 史载胜方（按史，不按游戏胜负） */
    winner?: 'attacker' | 'defender' | 'draw';
    /** 🔴 [2026-12-01 主人令「温泉关改为平局。如果温泉关斯巴达是败方，失败的就太快了」] 战术模式按平局打（六计效果不倾斜）；史载胜方、兵力、播报照旧 */
    tacticalDraw?: true;
    /** 受这一战影响的据点：开战前归史实守方、战后归史载结果（攻城战的被攻城必填） */
    city?: { cityId: string; before: string; after: string };
    /** 出发据点：玩家到此与随行主将会合、军团自此起兵（不填＝主将所挂据点）；同一主将连战时军团自上一战场续行，不用此项 */
    from?: string;
    /** 战后班师／离队去向据点：换人后旧军团朝此开拔（不填则默认回出发据点） */
    departTo?: string;
    /**
     * 🔴 [2026-11-28 主人令「战斗结束后，军团应该继续行军，占领埃及，再消失」] 战后进占：
     * 本场打完，玩家仍随军，军团免战沿路开到该据点，抵达后按史改归 after，再推进主线（换人则照旧原地渐隐）。
     */
    occupyAfter?: { cityId: string; after: string };
    /**
     * 🔴 [2026-12-02 主人「刘邦抵达咸阳，秦亡了的话，改用文化旗」] 这一场收场即该势力灭亡：
     * 此后不论历年表还写着它，它的据点一律归文化（同「势力没了就归文化」，只是灭亡时刻按场次、不按整年）。
     */
    factionEndsAfter?: string;
    /** 守方援军：主将从城外赶来救被围之城（史载回救/驰援），不套「就地守城」，照 from 与 route 行军 */
    relief?: true;
    /** 史载行军途经地（按先后，不含出发据点与战场本身）；每站须有史料出处（写在注释） */
    route?: ChronicleScriptWaypoint[];
    /** 最后一站到战场的走法（默认陆路寻路；有停靠点或海路时显式写出） */
    finalLeg?: ChronicleScriptRouteLeg;
    /** 史载胜方兵力（原始史实数字，导入时海陆统一保底 5000、封顶 30000；不填则默认 30000）。未填 loserTroops 时双方都按它 1:1 */
    troops?: number;
    /**
     * 史载败方兵力（原始史实数字，导入时海陆统一保底 5000、封顶 30000）。
     * 🔴 [2026-11-18 / 11-22 主人定] 填了就按：胜方史实兵力 > 败方 → 双方各按史实后夹在 5000–30000（温泉关 波斯 3 万 对 希腊 7 千）；
     *    胜方 ≤ 败方（以少胜多／相等）→ 双方都取胜方兵力后夹在 5000–30000（桶狭间 史实 3 千 → 双方保底 5 千）。
     * 平局场不套此规则，仍按 troops 1:1。
     */
    loserTroops?: number;
    /**
     * 🔴 [2026-11-26] 换将也从上一个战场出发：true＝即使主将不同，新军团仍自上一场战场起兵；
     * 旧军团照旧原地渐隐。同将连战绝不断开；中间回朝／换向／海转陆靠途经点，永不标断开。
     */
    fromPrevField?: true;
    /**
     * 🔴 [2026-12-10 主人定] 战略层战争时长（季数）。有史载则填；缺省由运行时按 1 季处理。
     */
    warDurationSeasons?: number;
}

type Win = 'attacker' | 'defender' | 'draw';
/** 打：随行主将、站边、对手势力、史载胜方；其余（对手武将 / 据点 / 途经）放 more */
const B = (eventId: string, baton: string, leadGeneralId: string, role: 'attacker' | 'defender', enemyFactionId: string, winner: Win,
    more: Partial<ChronicleScriptEntry> = {}): ChronicleScriptEntry => ({ eventId, baton, leadGeneralId, kind: 'battle', role, enemyFactionId, winner, ...more });
const at = (cityId: string, before: string, after: string) => ({ cityId, before, after });
const p = (name: string, lat: number, lng: number, leg?: ChronicleScriptRouteLeg): ChronicleScriptWaypoint =>
    leg ? { name, lat, lng, leg } : { name, lat, lng };
const land = (...hops: string[]): ChronicleScriptRouteLeg => ({ mode: 'land', ...(hops.length ? { hops } : {}) });
const sea = (...hops: string[]): ChronicleScriptRouteLeg => ({ mode: 'sea', ...(hops.length ? { hops } : {}) });

export const CHRONICLE_SCRIPT: readonly ChronicleScriptEntry[] = [
    // ── 第 1 棒 · 居鲁士开国 ──
    B('evt_0001', '1', 'ailan_julushi', 'defender', 'midi', 'defender', { enemyGeneralId: 'midi_astyages', from: 'city_bosibolisi', troops: 10000, route: [p('波斯波利斯', 29.93, 52.89, land())] }),
    // 2026-11-26 UU：帕萨尔加德无专名，挂 50km 内 city_bosibolisi（年代名表前550＝帕萨尔加德）
    B('evt_0005', '1', 'ailan_julushi', 'defender', 'ldiya', 'draw', { enemyGeneralId: 'ldiya_keluoyisi', from: 'city_bosibolisi', troops: 20000, route: [p('哈马丹', 34.8, 48.51, land())], finalLeg: land() }), // 🔴 [2026-11-27 UU26] BB远程途经
    B('evt_0006', '1', 'ailan_julushi', 'attacker', 'ldiya', 'attacker', { enemyGeneralId: 'ldiya_keluoyisi', from: 'city_hatusha', city: at('city_sifaerde', 'ldiya', 'aqimeinide'), troops: 30000, route: [p('安卡拉', 39.9289, 32.8547, land()), p('戈尔迪乌姆', 39.65, 31.98, land())], finalLeg: land('阿莫里乌姆') }),
    B('evt_0008', '1', 'aqimeinide_harpagus', 'attacker', 'aiaoniya', 'attacker', { enemyGeneralId: 'aiaoniya_phocaea_shouling', from: 'city_sifaerde', city: at('city_kelazuomeinai', 'aiaoniya', 'aqimeinide'), troops: 6000, finalLeg: land() }), // 🔴 [2026-11-27 DD] 50km 归并：福西亚挂克拉佐美奈
    B('evt_0009', '1', 'aqimeinide_harpagus', 'attacker', 'lycia', 'attacker', { enemyGeneralId: 'lycia_shouling', from: 'city_kelazuomeinai', city: at('city_xanthos', 'lycia', 'aqimeinide'), troops: 5000, route: [p('以弗所', 37.94, 27.34, land()), p('哈利卡纳苏斯', 37.03, 27.43, land()), p('考诺斯', 36.83, 28.62, land())], finalLeg: land() }),
    B('evt_0013', '1', 'ailan_julushi', 'attacker', 'jialedi', 'attacker', { enemyGeneralId: 'bfe2_nabonidus', from: 'city_hamadan', city: at('city_bageda', 'jialedi', 'aqimeinide'), troops: 20000, occupyAfter: { cityId: 'city_babilun', after: 'aqimeinide' }, finalLeg: land() }), // 🔴 [2026-11-27 DD] 删 via=target 巴格达（R5.2）
    // 2026-11-24 CC裁定：雷伊、图斯此前只挂在「达姆甘」「赫拉特」这两站的经过点上，写进正式途经点（巴比伦→哈马丹→雷伊→达姆甘→图斯→赫拉特→蓝氏城→撒马尔罕）
    // 2026-11-26 BB续行72：史无明文挂巴比伦
    // 2026-11-26 BB续行72：史无明文 · 巴比伦
    B('evt_0021', '1', 'ailan_julushi', 'attacker', 'sijitai', 'defender', { enemyGeneralId: 'sijitai_tomyris', from: 'city_babilun', city: at('city_huzhan', 'sogdian', 'sogdian'), troops: 20000, route: [p('哈马丹', 34.8, 48.51, land('巴格达', '呼勒万', '克尔曼沙赫', '坎加瓦尔')), p('雷伊', 35.6, 51.44, land()), p('赫拉特', 34.34, 62.19, land()), p('蓝氏城', 36.71248, 67.08252, land())], finalLeg: land('吉扎克', '居鲁士城') }), // 🔴 [2026-11-27 UU30] 忽毡 at 本场不改旗
    // ── 第 2 棒 · 冈比西斯征埃及 ──
    // 2026-11-24 CC裁定：希特此前只挂在「大马士革」这一站的经过点上，写进正式途经点（苏萨→巴比伦→希特→大马士革→阿卡→加沙）
    B('evt_0026', '2', 'gen_cambyses', 'attacker', 'aiji', 'attacker', { enemyGeneralId: 'aiji_psamtik_iii', from: 'city_susa', city: at('city_peiluximu', 'aiji', 'aqimeinide'), troops: 20000, route: [p('巴比伦', 32.5425, 44.4211, land('巴格达')), p('塔德莫尔', 34.55, 38.27, land()), p('加沙', 31.5017, 34.4668, land('卡昆'))], finalLeg: land('阿里什', '佩鲁西姆'), occupyAfter: { cityId: 'city_mengfeisi', after: 'aqimeinide' } }), // 🔴 [2026-11-27 UU30] 目标佩鲁西姆，finalLeg 止于佩鲁西姆｜🔴 [2026-11-28 主人令] 战后进占孟菲斯（希罗多德 III.13：围破孟菲斯、生擒普萨美提克三世）
    // ── 第 3 棒 · 大流士 ──
    B('evt_0031', '3', 'aqimeinide_daliushi', 'attacker', 'jialedi', 'attacker', { enemyGeneralId: 'bfe2_nidintu_bel', from: 'city_hamadan', city: at('city_babilun', 'jialedi', 'aqimeinide'), troops: 20000, route: [p('呼勒万', 34.35, 45.9, land())], finalLeg: land() }),
    B('evt_0032', '3', 'aqimeinide_daliushi', 'attacker', 'midi', 'attacker', { enemyGeneralId: 'midi_phraortes', from: 'city_babilun', city: at('city_hamadan', 'aqimeinide', 'aqimeinide'), troops: 20000, route: [p('呼勒万', 34.35, 45.9, land('巴格达'))], finalLeg: land() }),
    // 🔴 [2026-11-29 DD 补场] 前512 斯特鲁马河：大流士坐镇撒狄发书令，信使渡赫勒斯滂传令；梅加巴佐斯前513 已留驻欧洲一侧，故自佩林索斯西进（原挂达斯基利翁在亚洲侧，错）；战场在斯特鲁马河下游内陆河畔（距安菲波利斯 40km，独立战场 bf_sitelumahe）
    B('evt_0041', '3', 'aqimeinide_megabazus', 'attacker', 'paeonia', 'attacker', { enemyGeneralId: 'paeonia_shouling', from: 'city_perinthus', troops: 5000, finalLeg: land() }),
    B('evt_0058', '3', 'gen_artaphernes', 'defender', 'aiaoniya', 'defender', { enemyGeneralId: 'aiaoniya_charopinus', from: 'city_sifaerde', city: at('city_sifaerde', 'aqimeinide', 'aqimeinide'), troops: 10000 }),
    // 2026-11-26 主人定：同战场只留一场——留拉德海战，去米利都围城；战后米利都归波斯并入本场
    // 2026-11-26 BB续行72：拉德→萨第斯
    B('evt_0066', '3', 'gen_artaphernes', 'attacker', 'aiaoniya', 'attacker', { enemyGeneralId: 'aiaoniya_dionysius', from: 'city_sifaerde', city: at('city_miletus', 'aiaoniya', 'aqimeinide'), troops: 30000, route: [p('克拉佐美奈', 38.36, 26.77, land())], finalLeg: sea('克拉佐美奈') }), // 🔴 [2026-11-27 DD/AA] 萨第斯→克拉佐美奈陆→拉德海；Hdt V.123 前役攻克港；禁 via 米利都/以弗所
    // 马加尔索斯代理奇里乞亚出海港，米利都代理萨摩斯一带。卡里斯托斯接最后的抢滩段，终点为马拉松平原。
    B('evt_0072', '3', 'gen_datis', 'attacker', 'xila', 'defender', { enemyGeneralId: 'gen_miltiades', from: 'city_magarsos', troops: 10500, route: [p('米利都', 37.5303, 27.2783, sea())], finalLeg: sea('卡里斯托斯') }),
    // ── 第 4 棒 · 薛西斯入侵 ──
    // from＝撒狄（斯法尔德）：希罗多德 VII.37 薛西斯自撒狄进兵；段表勿再盖成斯巴达（那是列奥尼达路线）
    B('evt_0081', '4', 'bfe2_xerxes_i', 'attacker', 'lagoniya', 'attacker', { enemyGeneralId: 'gen_leonidas', from: 'city_sifaerde', troops: 30000, loserTroops: 7000, tacticalDraw: true, route: [p('羊河', 40.332, 26.6, land())], finalLeg: land() }),
    // ↑ 兵力：波斯军今人估计 7 万以上（封顶记 3 万）；希腊联军希罗多德 VII.202–203 列伯罗奔尼撒约 3,100 人＋中希腊诸邦，今人合计约 7,000
    // 温泉关破后波斯入雅典焚卫城（希罗多德 VIII.50–55），萨拉米斯开战时雅典在波斯手里；战后薛西斯退兵，雅典人回城（VIII.97–117、IX.3）
    B('evt_0082', '4', 'bfe2_xerxes_i', 'attacker', 'xila', 'defender', { enemyGeneralId: 'gen_themistocles', from: 'city_yadian', city: at('city_yadian', 'aqimeinide', 'xila'), troops: 30000, route: [p('雅典', 37.98, 23.72, land())], finalLeg: sea() }), // 🔴 [2026-11-27 UU30] AA纠偏：保留雅典 at；加经雅典陆路
    // 2026-11-26 BB/CC：希罗多德卷九 马多尼乌斯自维奥蒂亚出；底比斯附波斯，作盟友
    B('evt_0083', '4', 'bfe2_mardonius', 'attacker', 'lagoniya', 'defender', { enemyGeneralId: 'lagoniya_pausanias', from: 'city_thebes', troops: 30000, finalLeg: land() }),
    B('evt_0084', '4', 'xila_xanthippus', 'attacker', 'aqimeinide', 'attacker', { city: at('city_miletus', 'aqimeinide', 'aiaoniya'), enemyGeneralId: 'aqimeinide_tigranes', from: 'city_yadian', troops: 20000, loserTroops: 12500, route: [p('提洛', 37.39, 25.27, sea())], finalLeg: sea() }), // 2026-12-18 CC：补战后当场换旗
    B('evt_0085', '4', 'gen_aristides', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'aqimeinide_byzantium_shouling', from: 'city_yadian', city: at('city_junshitandingbao', 'aqimeinide', 'lagoniya'), troops: 15000, route: [p('莱姆诺斯', 39.88, 25.06, sea('卡里斯托斯', '斯库罗斯', '莱姆诺斯')), p('羊河', 40.332, 26.6, sea('特洛伊', '羊河'))], finalLeg: sea('佩林索斯', '君士坦丁堡') }),
    // ── 第 5 棒 · 客蒙与提洛同盟 ──
    B('evt_0087', '5', 'xila_cimon', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'aqimeinide_boges', from: 'city_yadian', city: at('city_anfeibolisi', 'aqimeinide', 'xila'), troops: 7000, route: [p('斯库罗斯', 38.904, 24.563, sea()), p('斯基亚索斯', 39.16, 23.49, sea())], finalLeg: sea('安菲波利斯') }),
    // 2026-11-26 BB续行72：欧律墨冬→雅典
    B('evt_0094', '5', 'xila_cimon', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'aqimeinide_tithraustes', from: 'city_yadian', troops: 30000, route: [p('法塞利斯', 36.52, 30.55, sea('罗得城', '考诺斯', '法塞利斯'))], finalLeg: sea() }), // 🔴 [2026-11-29 DD] 同将续行：埃伊翁战后回雅典整军再东出，补雅典途经点
    B('evt_0097', '5', 'xila_cimon', 'attacker', 'thasos', 'attacker', { enemyGeneralId: 'thasos_shouling', from: 'city_yadian', city: at('city_thasos', 'thasos', 'xila'), troops: 10000, route: [p('斯库罗斯', 38.904, 24.563, sea()), p('莱姆诺斯', 39.88, 25.06, sea())], finalLeg: sea('萨索斯') }), // 待查史书出发地
    // ── 第 6A 棒 · 伯里克利 ──
    B('evt_0102', '6A', 'xila_pericles', 'attacker', 'lagoniya', 'defender', { enemyGeneralId: 'lagoniya_nicomedes', from: 'city_yadian', city: at('city_thebes', 'boootiya', 'boootiya'), troops: 11500, finalLeg: land() }), // 🔴 [2026-11-27 DD] 25km 并点：塔纳格拉并底比斯；target=底比斯
    B('evt_0109', '6A', 'xila_anaxicrates', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'aqimeinide_artabazus', from: 'city_yadian', city: at('city_famagusta', 'aqimeinide', 'aqimeinide'), troops: 28000, route: [p('提洛', 37.39, 25.27, sea('卡里斯托斯', '基斯诺斯', '提洛')), p('罗得城', 36.44, 28.22, sea('希马鲁塔', '罗得城')), p('法塞利斯', 36.52, 30.55, sea())], finalLeg: sea('法马古斯塔') }), // 🔴 [2026-11-27 UU30] 法马古斯塔 at 本场不改旗
    // 🔴 [2026-11-27 UU27] 主人拍板 50km 内不新建：优卑亚战场挂底比斯（29km）；不建卡尔基斯
    B('evt_0112', '6A', 'xila_pericles', 'attacker', 'chalcis', 'attacker', { enemyGeneralId: 'chalcis_shouling', from: 'city_yadian', city: at('city_thebes', 'chalcis', 'xila'), troops: 5000, finalLeg: sea() }), // 🔴 [2026-11-27 DD] 50km 归并：卡尔基斯挂底比斯；抢渡海峡走海路
    // 2026-11-26 BB：修昔底德卷一 雅典发四十舰攻萨摩斯 → 自雅典
    // 🔴 [2026-11-27 UU27] BB：经提洛→米利都海路；主人拍板不新建萨摩斯，挂米利都
    B('evt_0118', '6A', 'xila_pericles', 'attacker', 'aiaoniya', 'attacker', { enemyGeneralId: 'aiaoniya_melissus', from: 'city_yadian', city: at('city_miletus', 'aiaoniya', 'xila'), troops: 18000, route: [p('提洛', 37.39, 25.27, sea())], finalLeg: sea() }), // 🔴 [2026-11-27 DD] 50km 归并：萨摩斯挂米利都；米利都为 at 目标城，不作 via
    // ── 第 6B 棒 · 伯罗奔尼撒战争前夜 ──
    B('evt_0128', '6B', 'lagoniya_archidamus_ii', 'attacker', 'plataea', 'attacker', { enemyGeneralId: 'plataea_eupompides', from: 'city_sparta', city: at('city_thebes', 'plataea', 'plataea'), troops: 5000, loserTroops: 1000, route: [p('科林斯', 37.906, 22.88, land())], finalLeg: land() }), // 🔴 [2026-11-27 DD] 50km 归并：普拉提亚挂底比斯；at.after=守方，-427 年表接管（丙）
    // ── 第 7A 棒 · 克里昂与尼西亚斯 ──
    // 兵力：雅典 3000 攻，岛上斯巴达守军修昔底德记约 420 人（阵亡 128、被俘 292）→ 败方 420（保底 1000）
    B('evt_0131', '7A', 'lagoniya_epitadas', 'defender', 'xila', 'attacker', { enemyGeneralId: 'xila_demosthenes', from: 'city_sparta', city: at('city_pylos', 'xila', 'xila'), troops: 11000, loserTroops: 1000, finalLeg: land() }),
    B('evt_0134', '7A', 'gen_brasidas', 'defender', 'xila', 'defender', { enemyGeneralId: 'bfe2_cleon', from: 'city_anfeibolisi', troops: 2500, loserTroops: 2000, finalLeg: land() }),
    B('evt_0137', '7A', 'lagoniya_agis_ii', 'attacker', 'argos', 'attacker', { enemyGeneralId: 'argos_thrasyllus', from: 'city_sparta', city: at('city_mantinea', 'mantinea', 'lagoniya'), troops: 9200, finalLeg: land() }), // 🔴 [2026-11-27 UU30] 加曼丁尼亚 at；删重复 via
    // 2026-11-26 BB/CC：修昔底德卷七 雅典舰自港内营地出战 → 接上一场 fromPrevField
    B('evt_0142', '7A', 'syracuse_gylippus', 'defender', 'xila', 'defender', { enemyGeneralId: 'xila_nixiyasi', from: 'city_syracuse', troops: 15200, loserTroops: 22000, finalLeg: sea() }), // 🔴 [2026-11-27 UU30] 还原叙拉古本体；删 leadFaction／塔兰托／易帜
    // ── 第 7B 棒 · 亚西比德与吕山德 ──
    B('evt_0145', '7B', 'lagoniya_mindarus', 'defender', 'xila', 'attacker', { enemyGeneralId: 'xila_alcibiades', from: 'city_miletus', troops: 17200, loserTroops: 12000, finalLeg: sea() }),
    // 2026-11-27 MM/AA：赫利克苏斯＝麦加拉人·拜占庭守军留守指挥，城内守城（非自米利都海开）
    B('evt_0148', '7B', 'lagoniya_helixus', 'defender', 'xila', 'attacker', { enemyGeneralId: 'xila_alcibiades', from: 'city_junshitandingbao', city: at('city_junshitandingbao', 'lagoniya', 'xila'), troops: 5000 }),
    B('evt_0152', '7B', 'gen_lysander', 'attacker', 'xila', 'attacker', { enemyGeneralId: 'xila_feiluokelisi', from: 'city_yifusuo', troops: 30000, route: [p('希俄斯', 38.37, 26.14, sea('希俄斯')), p('羊河', 40.332, 26.6, sea('米蒂利尼', '特洛伊', '羊河'))], finalLeg: sea() }),
    B('evt_0153', '7B', 'gen_lysander', 'attacker', 'xila', 'attacker', { enemyGeneralId: 'xila_theramenes', from: 'city_yanghe', city: at('city_yadian', 'xila', 'lagoniya'), troops: 30000, finalLeg: sea('雅典') }), // 🔴 [2026-11-27 UU C03] P1：删无明文弓背三站；库无萨摩斯点，直达雅典
    // ── 第 8A 棒 · 色诺芬与万人军（evt_0157/0158 已移出主线进支线池，源 JSON 保留不删）──
    // ── 第 8B 棒 · 科林斯战争（改跟斯巴达吃败仗）──
    // 🔴 [2026-11-27 UU C03] P0：佩桑德 vs 法那巴佐斯；from 哈利卡纳苏斯代理克尼多斯；role=defender／winner=attacker；85 舰 vs 90 余舰折算；P2：佩桑德先冲前队后遭反包围
    B('evt_0165', '8B', 'lagoniya_peisander', 'defender', 'aqimeinide', 'attacker', { enemyGeneralId: 'bfe2_pharnabazus', from: 'city_halikanasu', troops: 9000, loserTroops: 8500, finalLeg: sea() }),
    // 🔴 [2026-11-27 UU C03] P0：勒卡乌姆营团统领 vs 伊菲克拉特斯；from 科林斯代理勒卡乌姆；不加 at；600 莫拉夹取保底
    B('evt_0168', '8B', 'lagoniya_lechaeum_shouling', 'defender', 'xila', 'attacker', { enemyGeneralId: 'xila_iphicrates', from: 'city_corinth', troops: 2000, loserTroops: 600, finalLeg: land() }),
    // ── 第 8C 棒 · 斯巴达背信夺卡德米亚（2026-11-29 DD 补场）──
    // 前382：福比达斯自斯巴达北援奥林索斯前线，经科林斯地峡；底比斯亲斯巴达派列昂提亚德斯内应邀其入城。
    // from 取科林斯，承接 evt_0168 勒卡乌姆停驻点；城战前归底比斯，战后归斯巴达驻军（卫城被占至前379）。
    B('evt_0176', '8C', 'lagoniya_phoebidas', 'attacker', 'boootiya', 'attacker', { enemyGeneralId: 'boootiya_ismenias', from: 'city_corinth', city: at('city_thebes', 'boootiya', 'lagoniya'), troops: 5000, loserTroops: 5000, finalLeg: land() }),
    // ── 第 9 棒 · 底比斯霸权 ──
    // 🔴 [2026-11-27 UU C03] P1：义军量级（十二义士＋起义民众）；import 仍按 5000 保底夹取；P2：列昂提亚德斯事起即死非卫城守将
    B('evt_0180', '9', 'boootiya_pelopidas', 'attacker', 'lagoniya', 'attacker', { enemyGeneralId: 'lagoniya_lysanoridas', from: 'city_yadian', city: at('city_thebes', 'lagoniya', 'boootiya'), troops: 1500, loserTroops: 1500, finalLeg: land() }),
    // 🔴 [2026-11-27 UU C03] P1：圣队 300＋骑兵；import 仍按 5000 保底夹取
    B('evt_0183', '9', 'boootiya_pelopidas', 'attacker', 'lagoniya', 'attacker', { enemyGeneralId: 'lagoniya_gorgoleon', from: 'city_thebes', troops: 400, finalLeg: land() }),
    B('evt_0187', '9', 'gen_epaminondas', 'defender', 'lagoniya', 'defender', { enemyGeneralId: 'bfe2_cleombrotus_i', from: 'city_thebes', troops: 7700, finalLeg: land() }),
    // 🔴 [2026-11-27 UU C03] P0：删途经雅典；野战场挂曼丁尼亚（源 JSON 关联据点已改正）
    B('evt_0196', '9', 'gen_epaminondas', 'attacker', 'lagoniya', 'attacker', { enemyGeneralId: 'lagoniya_agesilaus', from: 'city_thebes', troops: 27500, loserTroops: 22000, route: [p('科林斯', 37.906, 22.88, land())], finalLeg: land() }),
    // ── 第 10 棒 · 腓力二世 ──
    B('evt_0200', '10', 'gen_philip_ii', 'attacker', 'yili', 'attacker', { enemyGeneralId: 'yili_bardylis', from: 'city_salonica', troops: 10600, loserTroops: 10500, route: [p('佩利昂', 40.7306, 20.8625, land())] }),
    // 🔴 [2026-11-27 UU C03] P0：at 改挂迪翁（10.7km）；佩拉归属不动；源坐标改梅托涅
    B('evt_0204', '10', 'gen_philip_ii', 'attacker', 'methone', 'attacker', { enemyGeneralId: 'methone_shouling', from: 'city_salonica', city: at('city_dion', 'methone', 'maqidun'), troops: 9000, finalLeg: land() }),
    // 🔴 [2026-11-27 UU C03] P1：from 佩拉，保留迪翁
    B('evt_0206', '10', 'gen_philip_ii', 'attacker', 'phokis', 'attacker', { enemyGeneralId: 'phokis_aonuomakusi', from: 'city_salonica', troops: 23000, loserTroops: 20500, route: [p('迪翁', 40.17, 22.49, land())], finalLeg: land() }),
    // 🔴 [2026-11-27 UU C03] P1：删与 from 重复的途经佩拉；P2：拉斯特涅斯＝内应非守城统帅
    B('evt_0210', '10', 'gen_philip_ii', 'attacker', 'chalkidike', 'attacker', { enemyGeneralId: 'chalkidike_lasiteniesi', from: 'city_salonica', city: at('city_aolinsuosi', 'chalkidike', 'maqidun'), troops: 18000, finalLeg: land() }), // 2026-11-29 DD 撤回：无军团回佩拉的行军记载，不擅自加途经点
    // 🔴 [2026-11-29 DD 补场] 腓力二世巴尔干三连：阿尔迪亚伊、色雷斯、多瑙河（同将亲征，续行）
    B('evt_0212', '10', 'gen_philip_ii', 'attacker', 'yili', 'attacker', { enemyGeneralId: 'yili_pleuratus_i', from: 'city_salonica', troops: 20000, route: [p('佩拉', 40.76, 22.5192, land())], loserTroops: 10000, finalLeg: land() }),
    B('evt_0216', '10', 'gen_philip_ii', 'attacker', 'seleisi', 'attacker', { enemyGeneralId: 'seleisi_kersobleptes', from: 'city_salonica', troops: 30000, route: [p('佩拉', 40.76, 22.5192, land())], loserTroops: 15000, finalLeg: land() }),
    B('evt_0219', '10', 'gen_philip_ii', 'attacker', 'sijitai', 'attacker', { enemyGeneralId: 'sijitai_ateas', from: 'city_perinthus', troops: 30000, route: [p('佩林索斯', 40.98, 27.96, land())], loserTroops: 15000, finalLeg: land() }),
    B('evt_0220', '10', 'gen_philip_ii', 'attacker', 'boootiya', 'attacker', { enemyGeneralId: 'bfe2_theagenes', from: 'city_salonica', troops: 30000, route: [p('佩拉', 40.76, 22.5192, land()), p('迪翁', 40.17, 22.49, land()), p('佩利纳', 39.57, 21.93, land())] }), // 待查史书出发地
    // ── 第 11 棒 · 亚历山大 ──
    B('evt_0223', '11A', 'gen_alexander_great', 'attacker', 'boootiya', 'attacker', { enemyGeneralId: 'dibisi_phoinix', from: 'city_peiliang', city: at('city_thebes', 'boootiya', 'maqidun'), troops: 30000, loserTroops: 15000, route: [p('佩利纳', 39.57, 21.93, land())], finalLeg: land() }),
    B('evt_0224', '11B', 'gen_alexander_great', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'aqimeinide_aerxitesi', from: 'city_thebes', troops: 18100, route: [p('安菲波利斯', 40.82, 23.85, land('迪翁', '佩拉')), p('羊河', 40.332, 26.6, land())], finalLeg: land() }),
    B('evt_0225', '11B', 'gen_alexander_great', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'halikanasu_memnon', from: 'city_yanghe', city: at('city_halikanasu', 'aqimeinide', 'maqidun'), troops: 20000, route: [p('斯法尔德', 38.48, 28.03, land()), p('以弗所', 37.94, 27.34, land('马格尼西亚')), p('米利都', 37.5303, 27.2783, land())], finalLeg: land() }),
    B('evt_0226', '11B', 'gen_alexander_great', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'daliushi_iii', from: 'city_halikanasu', troops: 30000, route: [p('克桑托斯', 36.356, 29.318, land('考诺斯')), p('法塞利斯', 36.52, 30.55), p('阿斯彭杜斯', 36.9389, 31.1722, land('法塞利斯')), p('凯莱奈', 38.06, 30.16), p('戈尔迪乌姆', 39.65, 31.98, land('凯莱奈', '辛纳达', '阿莫里乌姆')), p('安卡拉', 39.9289, 32.8547, land())], finalLeg: land() }),
    B('evt_0227', '11B', 'gen_alexander_great', 'attacker', 'kanan', 'attacker', { enemyGeneralId: 'kanan_azemier', from: 'city_adana', city: at('city_tuile', 'kanan', 'maqidun'), troops: 20000, route: [p('马拉托斯', 34.84, 35.9, land())], finalLeg: land() }),
    B('evt_0228', '11B', 'gen_alexander_great', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'feilisidin_batisi', from: 'city_tuile', city: at('city_jiasa', 'aqimeinide', 'maqidun'), troops: 30000, loserTroops: 15000, route: [p('阿卡', 32.92139, 35.06889, land())], finalLeg: land() }),
    B('evt_0229', '11B', 'gen_alexander_great', 'attacker', 'aqimeinide', 'attacker', {
        enemyGeneralId: 'daliushi_iii', from: 'city_jiasa', troops: 30000,
        route: [
            p('佩鲁西姆', 31.04, 32.55, land()),
            p('孟菲斯', 29.85, 31.25, land()),
            p('亚历山大', 31.1975, 29.8925, land()),
            p('孟菲斯', 29.85, 31.25, land()),
            p('佩鲁西姆', 31.04, 32.55, land()),
            p('推罗', 33.2709, 35.1962, land('卡昆', '阿卡')),
            p('塔普萨库斯', 35.91, 38.53, land('巴勒贝克', '埃梅萨', '阿勒颇')),
        ],
        finalLeg: land(),
    }),
    B('evt_0231', '11C', 'gen_alexander_great', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'aqimeinide_aertabazanuosi', from: 'city_niniwei', troops: 17000, loserTroops: 1350, route: [p('巴比伦', 32.5425, 44.4211, land()), p('苏萨', 32.1906, 48.2578, land())], finalLeg: land() }), // 2026-11-22：波斯门于 bf_bosimen 隘口野战，不绑 146km 外波斯波利斯作攻城；战后波斯波利斯归马其顿记入 extra
    // 阿里安 III.18–30：波斯门战后续行，先经波斯波利斯；由阿里亚南下，再翻越兴都库什。
    B('evt_0232', '11C', 'gen_alexander_great', 'attacker', 'sijitai', 'attacker', {
        enemyGeneralId: 'sijitai_satraces', from: 'city_bosibolisi', troops: 6000, fromPrevField: true,
        route: [
            p('波斯波利斯', 29.93, 52.89, land()),
            p('哈马丹', 34.8, 48.51, land()),
            p('雷伊', 35.6, 51.44, land()),
            p('里海门', 35.25, 52.34, land()),
            p('兹拉卡塔', 36.84, 54.43, land()),
            p('图斯', 36.45, 59.57, land()),
            p('赫拉特', 34.34, 62.19, land('泰巴德')),
            p('法拉', 32.37, 62.11, land()),
            p('坎大哈', 31.6289, 65.7372, land()),
            p('喀布尔', 34.55, 69.2, land()), // 兴都库什南麓亚历山大城一带的现有代理据点
            p('德拉普萨卡', 36.7286, 68.8681, land()),
            p('蓝氏城', 36.71248, 67.08252, land()),
            p('撒马尔罕', 39.6525, 66.9714, land()),
        ],
        finalLeg: land('吉扎克', '居鲁士城'),
    }),
    // 2026-11-26 BB 规矩8：史无明文；最近本方已显＝布哈拉
    B('evt_0233', '11C', 'maqidun_coenus', 'defender', 'sogdian', 'defender', { enemyGeneralId: 'sute_spitamenes', from: 'city_bukhara', troops: 5000, route: [p('羯霜那', 40.124284, 65.341187, land())], finalLeg: land() }),
    B('evt_0234', '11C', 'gen_alexander_great', 'attacker', 'sogdian', 'attacker', { enemyGeneralId: 'suogediyana_arimazes', from: 'city_nuotaka', city: at('city_suogediyanayan', 'sogdian', 'maqidun'), troops: 1000, finalLeg: land() }),
    B('evt_0235', '11D', 'gen_alexander_great', 'attacker', 'bulu', 'attacker', { enemyGeneralId: 'gen_bolusi', from: 'city_suogediyanayan', troops: 30000, route: [p('蓝氏城', 36.71248, 67.08252, land('怛蜜')), p('喀布尔', 34.55, 69.2, land('德拉普萨卡')), p('白沙瓦', 34.01, 71.52, land('难揭')), p('阿托克', 33.7666, 72.3608, land())] }),
    B('evt_0236', '11D', 'gen_alexander_great', 'attacker', 'malli', 'attacker', { enemyGeneralId: 'malli_shouling', from: 'city_atuoke', city: at('city_malisi', 'malli', 'maqidun'), troops: 15000, route: [p('图兰巴', 30.53, 72.24, land('古杰兰瓦拉', '拉合尔', '萨希瓦尔'))], finalLeg: land() }),
    // ── 第 12B 棒 · 继业者 ──
    // ── 第 13A 棒 · 塞琉古与托勒密 ──
    // ── 第 14 棒 · 赵武灵王 ──
    B('evt_0262', '14', 'lingqiu_zhaowuling', 'attacker', 'zhongshan', 'attacker', { enemyGeneralId: 'zhongshan_simazhou', from: 'city_handan', city: at('city_daomaguan', 'zhongshan', 'zhao'), troops: 30000, route: [p('邢台', 37.07, 114.5), p('真定', 38.130241, 114.590149)], finalLeg: land() }),
    // 2026-11-26 BB续行72：云中→邯郸
    B('evt_0266', '14', 'lingqiu_zhaowuling', 'attacker', 'linhu', 'attacker', { enemyGeneralId: 'linhu_shouling', from: 'city_handan', troops: 20000, route: [p('飞狐', 39.3487, 114.6986), p('大同', 40.08, 113.3, land()), p('盛乐', 40.38, 111.82)], finalLeg: land('盛乐') }), // 待查史书出发地
    // 2026-11-26 BB续行72：灵寿→邯郸
    B('evt_0270', '14', 'lingqiu_zhaowuling', 'attacker', 'zhongshan', 'attacker', { enemyGeneralId: 'zhongshan_wangshang', from: 'city_handan', city: at('city_zhending', 'zhongshan', 'zhao'), troops: 20000, route: [p('大同', 40.08, 113.3), p('雁门关', 39.19, 112.87), p('晋阳', 37.87, 112.55), p('井陉关', 38.02, 114, land())], finalLeg: land() }), // 待查史书出发地
    // ── 第 15A 棒 · 白起 ──
    B('evt_0273', '15A', 'xin_baiqi', 'attacker', 'han', 'attacker', { enemyGeneralId: 'han_baoyuan', from: 'city_changan', troops: 30000, route: [p('函谷关', 34.615131, 110.915222, land())], finalLeg: land() }),
    B('evt_0274', '15A', 'xin_baiqi', 'attacker', 'wei', 'attacker', { enemyGeneralId: 'wei_yuanyi_shoujiang', from: 'city_luoyang', city: at('city_zhiguan', 'wei', 'wei'), troops: 20000, finalLeg: land() }),
    // 咸阳段指定走安邑路网节点，确保顺路判定合并路标后，折线仍实际经过安邑。
    B('evt_0290', '15A', 'xin_baiqi', 'attacker', 'chuguo', 'attacker', { enemyGeneralId: 'chuguo_qingxiangwang', from: 'city_changan', city: at('city_ying', 'chuguo', 'qin'), troops: 30000, route: [p('安邑', 35.15, 111.0), p('咸阳', 34.27, 108.93, land('安邑')), p('宛城', 32.955682, 112.516479), p('襄阳', 32.01, 112.12, land('宛城', '新野'))], finalLeg: land('郊郢', '当阳') }),
    // 2026-11-26 BB续行72：华阳→宛
    B('evt_0295', '15A', 'xin_baiqi', 'attacker', 'wei', 'attacker', { enemyGeneralId: 'wei_mangmao', from: 'city_changan', troops: 30000, route: [p('襄阳', 32.01, 112.12), p('宛城', 32.955682, 112.516479, land()), p('许昌', 34.02, 113.85)], finalLeg: land() }), // 待查史书出发地
    // 🔴 [2026-11-28] from 邯郸→曲沃：随行秦将胡阳，前269曲沃已属秦；邯郸为赵奢侧出发地不可挂秦军
    B('evt_0299', '15A', 'bfe3_7', 'attacker', 'zhao', 'defender', { city: at('city_eyu', 'zhao', 'zhao'), enemyGeneralId: 'liguo_zhaoshe', from: 'city_quwo', troops: 20000, finalLeg: land() }),
    B('evt_0304', '15A', 'xin_baiqi', 'attacker', 'han', 'attacker', { city: at('city_tianjinguan', 'han', 'qin'), enemyGeneralId: 'han_nanyang_shoujiang', from: 'city_changan', troops: 20000, route: [p('函谷关', 34.615131, 110.915222, land('渭南', '潼关')), p('洛阳', 34.62, 112.45)], finalLeg: land() }),
    // 2026-11-26 UU：野王无专名，挂 50km 内最近天井关（≈20 km）
    B('evt_0308', '15A', 'xin_baiqi', 'attacker', 'zhao', 'attacker', { enemyGeneralId: 'zhao_zhaokuo', from: 'city_tianjinguan', troops: 30000  }),
    B('evt_0311', '15A', 'bfe3_9', 'defender', 'wei', 'attacker', { enemyGeneralId: 'shang_weiwuji', from: 'city_shangdang', troops: 30000, finalLeg: land() }), // 2026-11-26：白起王翦列传，王龁自上党一线转围邯郸｜2026-11-28 主人：撤安阳——上党东出邯郸走壶关—武安一线（武安在邯郸 50km 内，不另挂途经）
    // ── 第 15B 棒 · 蒙骜、桓齮、李牧 ──
    B('evt_0312', '15B', 'qin_jiu', 'attacker', 'zhou', 'attacker', { enemyGeneralId: 'zhou_xizhouwengong', from: 'city_changan', city: at('city_luoyang', 'zhou', 'qin'), troops: 10000, route: [p('函谷关', 34.615131, 110.915222, land('渭南', '潼关'))], finalLeg: land('渑池') }),
    B('evt_0319', '15B', 'qin_lvbuwei', 'attacker', 'zhou', 'attacker', { enemyGeneralId: 'zhou_dongzhoujun', from: 'city_changan', city: at('city_hulaoguan', 'zhou', 'qin'), troops: 10000, route: [p('函谷关', 34.615131, 110.915222, land('渭南', '潼关'))], finalLeg: land() }),
    B('evt_0320', '15B', 'qin_mengao', 'attacker', 'zhao', 'attacker', { enemyGeneralId: 'zhao_taiyuan_shoujiang', from: 'city_hulaoguan', city: at('city_taiyuan', 'zhao', 'qin'), troops: 20000, route: [p('天井关', 35.27, 112.93, land()), p('长子', 36.148974, 113.008118, land())], finalLeg: land('铜鞮') }),
    B('evt_0321', '15B', 'qin_mengao', 'defender', 'wei', 'attacker', { enemyGeneralId: 'shang_weiwuji', from: 'city_taiyuan', troops: 20000, route: [p('修武', 35.26, 113.66, land())], finalLeg: land() }), // 2026-11-28 主人：前247 蒙骜攻魏高都、汲后战于河外；河内取修武（city_huojia，前247 显示「修武」，汲在其 50km 内），朝歌撤
    // 🔴 [2026-11-28 UU813] evt_0324 雁门移出主线进支线池（源 JSON 保留）
    B('evt_0328', '15B', 'qin_lvbuwei', 'defender', 'zhao', 'defender', { city: at('city_weinan', 'qin', 'qin'), enemyGeneralId: 'zhao_pangnuan', from: 'city_weinan', troops: 20000 }), // 蕞城取临潼新丰一带代表点，距渭南约 22.4 km，归并为秦守城。
    B('evt_0333', '15B', 'ruo_wangjian', 'attacker', 'zhao', 'attacker', { enemyGeneralId: 'zhao_zhangshui_shoujiang', from: 'city_shangdang', city: at('city_anyang', 'zhao', 'qin'), troops: 20000, route: [p('阏与', 36.487, 113.381, land())], finalLeg: land() }), // 2026-11-28 主人：前236 秦军自长子（上党）出，经阏与，取邺城（《史记·秦始皇本纪》十一年 王翦攻阏与、橑阳；桓齮、杨端和取邺）
    B('evt_0335', '15B', 'qin_hengyi', 'attacker', 'zhao', 'attacker', { enemyGeneralId: 'zhao_huzhe', from: 'city_zhaoge', troops: 30000, finalLeg: land() }),
    // 🔴 [2026-11-27 UU27] BB：删晋阳北绕，临汾→井陉关
    B('evt_0336', '15B', 'qin_hengyi', 'defender', 'zhao', 'attacker', { enemyGeneralId: 'wuzhou_limu', from: 'city_anyang', troops: 20000, route: [p('邯郸', 36.61, 114.49, land()), p('邢台', 37.07, 114.5, land())], finalLeg: land() }), // 2026-11-28 主人：前233 桓齮自平阳（安阳）北上，走邯郸—邢台一线，李牧迎击于宜安、肥（《史记·廉颇蔺相如列传》）；原 from 临汾、途经井陉关错
    // ── 第 16 棒 · 秦灭六国 ──
    B('evt_0338', '16', 'qin_teng', 'attacker', 'han', 'attacker', { enemyGeneralId: 'han_wangan', from: 'city_huojia', city: at('city_xinzheng', 'han', 'qin'), troops: 30000, finalLeg: land() }),   // 🔴 [2026-11-26] 韩南阳＝河内获嘉一带，自河北南下渡河攻新郑；非宛城北上
    B('evt_0340', '16', 'ruo_wangjian', 'attacker', 'zhao', 'attacker', { enemyGeneralId: 'zhao_zhaocong', from: 'city_taiyuan', city: at('city_handan', 'zhao', 'qin'), troops: 30000, route: [p('井陉关', 38.02, 114, land()), p('真定', 38.130241, 114.590149, land())], finalLeg: land() }), // 2026-11-28 主人：前228 自太原（晋阳，太原郡治）东下井陉，攻东阳；正文「自太原东下险道」即此。原 from 肤施、途经临汾/晋阳绕关中，撤。｜2026-12-02 主人：加真定（井陉出山后经真定南下东阳）。
    // 2026-11-26 BB续行72：易水→中山
    // 2026-11-26 BB续行72：易水接东阳／中山
    B('evt_0342', '16', 'ruo_wangjian', 'attacker', 'yan', 'attacker', { enemyGeneralId: 'yan_taizidan', from: 'city_handan', city: at('city_beijing', 'yan', 'qin'), troops: 30000, route: [p('邯郸', 36.61, 114.49, land()), p('邢台', 37.07, 114.5), p('真定', 38.130241, 114.590149), p('中山', 38.4708, 115.0626, land())], finalLeg: land() }), // 自东阳续行，终点为易水独立战场 bf_yishui（燕下都武阳一带，39.346/115.534）。｜2026-12-02 主人：先在邯郸停一下再北上（第一途径点邯郸）；原代表点系易水源头，东移 5km 独立建场；打完后北京（蓟）归秦（史载前226拔蓟，此处挂本场战后）。
    B('evt_0343', '16', 'qin_wangben', 'attacker', 'wei', 'attacker', { enemyGeneralId: 'wei_wangjia', from: 'city_xinzheng', city: at('city_bianliang', 'wei', 'qin'), troops: 30000, finalLeg: land() }), // 2026-11-28 主人：前225 王贲自新郑（颍川韩故地）攻魏都大梁，不设途经
    B('evt_0344', '16', 'gen_li_xin', 'defender', 'chuguo', 'attacker', { enemyGeneralId: 'bfe3_13', from: 'city_xinzheng', troops: 20000, finalLeg: land() }), // 2026-11-28 主人：前225 李信自新郑（颍川）南征攻楚，不设途经
    B('evt_0345', '16', 'ruo_wangjian', 'attacker', 'chuguo', 'attacker', { city: at('city_xucheng', 'chuguo', 'qin'), enemyGeneralId: 'bfe3_13', from: 'city_xinzheng', troops: 30000, finalLeg: land() }), // 2026-11-28 主人：前224 王翦自新郑（颍川）南伐楚，原 长安—武关—宛城 一线撤｜2026-12-18 CC：补战后当场换旗
    B('evt_0346', '16', 'ruo_wangjian', 'attacker', 'chuguo', 'attacker', { enemyGeneralId: 'chuguo_fuchu', from: 'city_pengcheng', city: at('city_shouxian', 'chuguo', 'qin'), troops: 30000, finalLeg: land() }), // 依《白起王翦列传》《资治通鉴》顺序：前224蕲南项燕战死，前223俘负刍；由上一战场续行至寿春。
    B('evt_0348', '16', 'qin_wangben', 'attacker', 'yan', 'attacker', { enemyGeneralId: 'yan_wangxi', from: 'city_beijing', city: at('city_liaoyang', 'yan', 'qin'), troops: 20000, route: [p('无终', 39.95, 117.4, land()), p('卢龙塞', 40.42, 118.35, land()), p('白狼山', 41.4, 119.64, land()), p('柳城', 41.57, 120.45, land())], finalLeg: land() }), // 2026-11-26：与曹操征乌桓同走卢龙塞北道，禁山海关—宁远傍海道
    { eventId: 'evt_0349', baton: '16', leadGeneralId: 'qin_wangben', kind: 'narrative', from: 'city_liaoyang', route: [p('柳城', 41.57, 120.45, land()), p('白狼山', 41.4, 119.64, land()), p('卢龙塞', 40.42, 118.35, land()), p('无终', 39.95, 117.4, land()), p('蓟', 39.9, 116.41, land()), p('范阳', 39.48, 115.98, land()), p('平原城', 37.16, 116.43, land())], finalLeg: land(), occupyAfter: { cityId: 'city_linzi', after: 'qin' } }, // 2026-12-02 主人：叙事场也必须行军——自襄平走 柳城→白狼山→卢龙塞→无终→蓟→范阳→平原城→临淄（约1376km；途经站用前221年据点名，原「朝阳」改柳城，原「乐成」站撤——该据点前202年才建，范阳到平原城的路本就经过它）；2屏＝开拔（襄平）＋蓟；无战术模式，不写战术播报；抵临淄念完即改旗归秦（战后进占同一套），再推进主线。
    // ── 第 17 棒 · 北击匈奴、南平百越 ──
    B('evt_0352', '17', 'bfe3_14', 'defender', 'xiou', 'attacker', { enemyGeneralId: 'bfe3_16', from: 'city_ying', troops: 20000, route: [p('长沙', 28.19, 112.97, land('湘阴')), p('古严关', 25.68, 110.62)], finalLeg: land('古严关') }),
    B('evt_0357', '17', 'baiyang_mengtian', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'bfe_touman', from: 'city_fushi', troops: 30000, route: [p('九原', 40.591029, 110.044556, land())], finalLeg: land() }), // 2026-11-26：上郡北上河南地／九原趋高阙，禁兴庆府—克夷门宁夏绕路；1屏开拔
    // 🔴 [2026-11-27 UU27] BB：删苍梧／肇庆西绕，龙川沿东江直下番禺
    B('evt_0365', '17', 'qin_chenjun_shoucheng', 'defender', 'zhangchu', 'attacker', { enemyGeneralId: 'zhangchu_chensheng', from: 'city_huaiyang', city: at('city_huaiyang', 'qin', 'zhangchu'), troops: 30000 }),
    // ── 第 18 棒 · 楚汉 ──
    B('evt_0366', '18', 'wazhai_zhanghan', 'defender', 'zhangchu', 'defender', { enemyGeneralId: 'zhangchu_zhouwen', from: 'city_changan', troops: 30000, finalLeg: land() }), // 《史记·陈涉世家》：周文至戏，章邯领骊山徒迎战；秦军自咸阳侧出发，开战点取新丰东侧戏水一带。
    B('evt_0367', '18', 'wazhai_zhanghan', 'attacker', 'chuguo', 'attacker', { enemyGeneralId: 'bfe_xiangliang', from: 'city_changan', troops: 30000, route: [p('函谷关', 34.615131, 110.915222, land('渭南', '潼关')), p('洛阳', 34.62, 112.45), p('开封', 34.8, 114.31, land('洛阳', '虎牢关'))], finalLeg: land() }),
    B('evt_0368', '18', 'wazhai_zhanghan', 'defender', 'chuguo', 'attacker', { enemyGeneralId: 'xichu_xiangyu', from: 'city_dingtao', troops: 30000, finalLeg: land() }), // 2026-11-28 主人：前207 巨鹿之战改跟章邯（自定陶续行北上巨鹿），原王离自肤施出井陉撤
    { eventId: 'evt_0368a', baton: '18', leadGeneralId: 'han_d_liubang', kind: 'narrative', from: 'city_nanyang', route: [p('武关', 33.6, 110.62, land())], finalLeg: land(), occupyAfter: { cityId: 'city_changan', after: 'panshu' }, factionEndsAfter: 'qin' }, // 2026-12-02 主人：新增「刘邦入咸阳」（前206 冬，叙事场，无战），宛城（南阳）→武关→咸阳；抵咸阳念完，秦亡，咸阳与秦余下据点一律改文化旗（2026-12-02 主人「刘邦抵达咸阳，秦亡了的话，改用文化旗」；刘邦封府库后还军霸上，未据咸阳）；单屏播报。
    B('evt_0371', '18', 'han_d_liubang', 'attacker', 'yong_zhanghan', 'attacker', { city: at('city_dasanguan', 'yong_zhanghan', 'han_d'), enemyGeneralId: 'wazhai_zhanghan', from: 'city_changan', troops: 30000, route: [p('傥谷', 33.82, 107.68, land()), p('南郑', 33.07, 107.02, land()), p('河池', 33.8, 106.06, land())], finalLeg: land() }), // 《史记·高祖本纪》记章邯在陈仓迎击汉军；野战落渭水河谷，大散关代理陈仓一带后续归汉。2026-12-02：同将自咸阳续行，先经南郑（就国汉中，《高祖本纪》「从杜南入蚀中」），再出故道；否则咸阳直奔略阳会先过陈仓再折回。
    B('evt_0372', '18', 'han_d_liubang', 'defender', 'chuguo', 'attacker', { enemyGeneralId: 'xichu_xiangyu', from: 'city_changan', troops: 30000, route: [p('洛阳', 34.62, 112.45, land()), p('开封', 34.8, 114.31, land())], finalLeg: land() }),
    B('evt_0373', '18', 'xianyu_hanxin', 'attacker', 'zhao', 'attacker', { city: at('city_jingxingguan', 'zhao', 'han_d'), enemyGeneralId: 'bfe3_18', from: 'city_xiayangdu', troops: 30000, route: [p('晋阳', 37.87, 112.55, land())], finalLeg: land() }), // 2026-11-28 主人：前205 韩信自夏阳（龙门渡）渡河，经晋阳东出井陉；原 from 阏与、途经邯郸/邢台 撤
    B('evt_0374', '18', 'xianyu_hanxin', 'attacker', 'chuguo', 'attacker', { enemyGeneralId: 'chuguo_longju', from: 'city_jingxingguan', troops: 30000, route: [p('平原城', 37.16, 116.43, land('大名', '聊城')), p('历下', 36.67, 117, land()), p('临淄', 36.88, 118.43, land('巨里'))], finalLeg: land('大岘关') }),
    B('evt_0375', '18', 'han_d_liubang', 'attacker', 'chuguo', 'attacker', { city: at('city_hulaoguan', 'chuguo', 'han_d'), enemyGeneralId: 'chuguo_caojiu', from: 'city_zhaoge', troops: 20000, finalLeg: land() }),
    B('evt_0377', '18', 'han_d_liubang', 'attacker', 'chuguo', 'attacker', { enemyGeneralId: 'xichu_xiangyu', from: 'city_hulaoguan', troops: 30000, route: [p('宛丘', 33.63, 114.7, land('开封', '雍丘')), p('谯县', 33.88, 115.77, land())], finalLeg: land() }), // 2026-11-28 主人：垓下改跟刘邦（自 0375 成皋汜水续行东进），原跟韩信撤；指挥仍韩信，刘邦后军督战。2026-12-03：《项羽本纪》「追项王至阳夏南…至固陵」，再南下陈（宛丘）东趋垓下；原途经氶城、彭城是韩信自齐南下的路，且先过彭城东北再折回
    B('evt_0378', '18', 'xiongnu_gen_42', 'defender', 'xiongnu', 'attacker', { leadFactionId: 'han_d', enemyGeneralId: 'xiongnu_maodun', from: 'city_ningwuguan', city: at('city_ningwuguan', 'han_d', 'xiongnu'), troops: 20000 }), // 易帜：宁武关代理距约 34 km 的马邑一带，战后易旗对应韩王信以城降匈奴。
    B('evt_0380', '18', 'han_d_liubang', 'defender', 'xiongnu', 'draw', { enemyGeneralId: 'xiongnu_maodun', from: 'city_luoyang', troops: 20000, route: [p('铜鞮', 36.7741, 112.6675, land()), p('晋阳', 37.87, 112.55, land()), p('雁门关', 39.19, 112.87, land('秀容川'))], finalLeg: land('彰国军城') }), // 2026-11-28 主人：前200 白登出发地不是长安——汉都仍在洛阳（《前汉纪》七年冬十月「上自征太原匈奴」，白登还后「见萧何治宫室于长安甚盛，乃迁都长安」），from 改洛阳
    // ── 第 19 棒 ──
    B('evt_0381', '19', 'han_d_liubang', 'attacker', 'zhao_han', 'attacker', { enemyGeneralId: 'zhao_han_gen_43', from: 'city_datong', city: at('city_zhending', 'zhao_han', 'han_d'), troops: 20000, route: [p('雁门关', 39.19, 112.87, land('彰国军城')), p('晋阳', 37.87, 112.55, land('秀容川')), p('井陉关', 38.02, 114, land())], finalLeg: land() }),
    // 2026-11-26：前199东垣与前197曲逆是两次出兵；刘邦自长安另出 → 另场出兵（现靠途经点续行）
    B('evt_0384', '19', 'han_d_liubang', 'attacker', 'dai_chenxi', 'attacker', { enemyGeneralId: 'dai_chenxi_gen_44', from: 'city_handan', troops: 20000, finalLeg: land() }), // 汉高帝十一年冬，游戏排前197年冬。跟随刘邦督师的汉军，郭蒙与齐将出击。战场沿用 bf_quyi。
    B('evt_0385', '19', 'han_d_gen_48', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_gen_42', from: 'city_taiyuan', city: at('city_canhe', 'xiongnu', 'han_d'), troops: 18000, route: [p('雁门关', 39.19, 112.87, land('秀容川'))] }), // 2026-11-28 主人：前196 柴武击韩王信于参合——史未记出发地，长安 971km 太远，改自太原（晋阳，周勃定代的后方基地），途经只留雁门关
    B('evt_0386', '19', 'han_d_liubang', 'attacker', 'huainan', 'attacker', { enemyGeneralId: 'liu_yingbu', from: 'city_luoyang', troops: 20000, route: [p('商丘', 34.41, 115.66, land('虎牢关', '开封', '雍丘'))], finalLeg: land('永城') }), // 2026-11-28 主人：前196 蕲西之战出发地太远——改自洛阳（东都、东征集兵地；史只记「上自往击布」，未记出发城），撤函谷关/洛阳两站 符离覆盖会甄代表点（约 22.8 km），沿用历年归属，野战不改符离旗。
    B('evt_0387', '19', 'yangshao_zhoubo', 'attacker', 'yan_luwan', 'attacker', { enemyGeneralId: 'yan_luwan_gen_50', from: 'city_luoyang', city: at('city_juyongguan', 'yan_luwan', 'han_d'), troops: 20000, finalLeg: land() }), // 2026-11-28 主人：前195 上兰之战——北京 53km 太近、播报念不完；改自洛阳（周勃东出必经大站，约 800km，够念完一屏）
    // ── 第 20 棒 ──
    B('evt_0392', '20', 'luoma_gongheguo_gen_51', 'attacker', 'sailiugu', 'attacker', { city: at('city_deerfei', 'sailiugu', 'luoma_gongheguo'), enemyGeneralId: 'sailiugu_antiaoke', from: 'city_brundisium', troops: 27500, loserTroops: 13100, route: [p('阿波罗尼亚', 40.72, 19.47, sea())], finalLeg: land() }), // 2026-11-28 主人：前191 温泉关出发地改布林迪西（罗马本势力港口，距战场约711km≥500，且正文本就写「自布林迪西东渡」）；撤罗马→布林迪西陆路601km
    B('evt_0393', '20', 'bfe_cb_luoma_diguo_5', 'attacker', 'sailiugu', 'attacker', { enemyGeneralId: 'sailiugu_antiaoke', from: 'city_luoma', city: at('city_sifaerde', 'sailiugu', 'pajiama'), troops: 30000, route: [p('布林迪西', 40.63, 17.94, land()), p('阿波罗尼亚', 40.72, 19.47, sea()), p('安菲波利斯', 40.82, 23.85, land()), p('羊河', 40.332, 26.6, land()), p('佩尔加蒙', 39.12, 27.18, sea())], finalLeg: land() }),
    // ── 第 21A 棒 ──
    B('evt_0394', '21A', 'luoma_gongheguo_gen_1', 'attacker', 'jialatai', 'attacker', { enemyGeneralId: 'jialatai_gen_57', from: 'city_yifusuo', city: at('city_geerdiweng', 'jialatai', 'pajiama'), troops: 30000, route: [p('凯莱奈', 38.06, 30.16, land('科洛赛')), p('辛纳达', 38.54, 30.55, land())], finalLeg: land('阿莫里乌姆') }),
    B('evt_0395', '21A', 'luoma_gongheguo_gen_1', 'defender', 'seleisi', 'draw', { city: at('city_luxiweng', 'luoma_gongheguo', 'luoma_gongheguo'), enemyGeneralId: 'seleisi_shouling', from: 'city_geerdiweng', troops: 10000, route: [p('斯法尔德', 38.48, 28.03), p('羊河', 40.332, 26.6, land('科洛赛', '斯法尔德'))], finalLeg: land() }), // 2026-11-21：引擎已改野战→isSiege 自假；纠回越界：role 保持 defender、city 鲁西翁保留（勿再改 role／摘 city）。遭伏＝守方；李维双方俱损→winner=draw
    B('evt_0402', '21A', 'luoma_gongheguo_gen_59', 'defender', 'arevaci', 'defender', { enemyGeneralId: 'arevaci_shouling', from: 'city_tarraco', city: at('city_toledo', 'luoma_gongheguo', 'luoma_gongheguo'), troops: 20000, route: [p('伊莱尔达', 41.62, 0.62, land())], finalLeg: land() }),
    B('evt_0403', '21A', 'luoma_gongheguo_gen_59', 'defender', 'arevaci', 'defender', { city: at('city_zaragoza', 'luoma_gongheguo', 'luoma_gongheguo'), enemyGeneralId: 'arevaci_shouling', from: 'city_toledo', troops: 16000, route: [p('奥基利斯', 41.13, -2.43, land())], finalLeg: land() }), // 2026-11-21：引擎已改野战→isSiege 自假；纠回越界：role 保持 defender、city 萨拉戈萨保留。穿隘遭伏＝守方；反冲击溃伏兵→winner=defender
    B('evt_0404', '21A', 'luoma_gongheguo_gen_60', 'attacker', 'arevaci', 'attacker', { enemyGeneralId: 'arevaci_shouling', from: 'city_tarraco', city: at('city_numantia', 'arevaci', 'arevaci'), troops: 18000, route: [p('孔特雷比亚', 41.0316, -1.2795, land()), p('克尔蒂马', 41.35, -1.8, land())], finalLeg: land() }),
    B('evt_0411', '21A', 'luoma_gongheguo_gen_63', 'defender', 'maqidun', 'attacker', { enemyGeneralId: 'maqidun_gen_61', from: 'city_dyrrachium', troops: 8000, route: [p('阿波罗尼亚', 40.72, 19.47, land())], finalLeg: land() }),
    B('evt_0413', '21A', 'luoma_gongheguo_marcius', 'defender', 'maqidun', 'attacker', { enemyGeneralId: 'maqidun_gen_61', from: 'city_uscana', city: at('city_uscana', 'luoma_gongheguo', 'maqidun'), troops: 12500, loserTroops: 4500 }),
    // 2026-11-27 DD/AA：布林迪西→阿波罗尼亚为亚得里亚海渡，禁 land 绕巴尔干（同 evt_0392 口径）
    B('evt_0414', '21A', 'luoma_gongheguo_gen_2', 'attacker', 'maqidun', 'attacker', { enemyGeneralId: 'maqidun_gen_61', from: 'city_luoma', city: at('city_salonica', 'maqidun', 'luoma_gongheguo'), troops: 30000, route: [p('布林迪西', 40.63, 17.94, land()), p('阿波罗尼亚', 40.72, 19.47, sea())], finalLeg: land() }),
    // ── 第 21B 棒 ──
    B('evt_0431', '21B', 'luoma_gongheguo_gen_65', 'defender', 'arevaci', 'attacker', { enemyGeneralId: 'arevaci_gen_66', from: 'city_luoma', troops: 25000, finalLeg: land() }),
    // 🔴 [2026-11-27 UU27] BB：目标改挂奥基利斯；战场点校回 41.17,-2.43（JSON）
    B('evt_0432', '21B', 'luoma_gongheguo_gen_67', 'attacker', 'belli', 'draw', { enemyGeneralId: 'belli_shouling', from: 'city_luoma', city: at('city_zaragoza', 'belli', 'belli'), troops: 18000, route: [p('奥基利斯', 41.17, -2.43)], finalLeg: land() }),
    // 2026-11-26 UU第9轮：拉莫塔堡前151年尚未建，改挂50km外最近已有城萨拉曼卡（BB：西班牙一线）
    // 🔴 [2026-11-27 UU27] BB／主人：新建 city_intercatia（>50km 真攻城）
    B('evt_0433', '21B', 'luoma_gongheguo_gen_3', 'attacker', 'vaccaei', 'draw', { enemyGeneralId: 'vaccaei_shouling', from: 'city_cordoba', city: at('city_intercatia', 'vaccaei', 'vaccaei'), troops: 20000, route: [p('托莱多', 39.86, -4.02, land('奥布尔科'))], finalLeg: land() }),
    // 🔴 [2026-11-28 UU813] evt_0434 奥罗斯科帕移出主线进支线池（源 JSON 保留）
    B('evt_0437', '21B', 'bfe_vetilius', 'defender', 'luxitaniya', 'attacker', { enemyGeneralId: 'luxitaniya_viriathus', from: 'city_seville', troops: 10000, route: [p('塞维利亚', 37.38, -5.98, land())], finalLeg: land() }),
    // 🔴 [2026-11-27 UU27] BB：起点改巴勒莫→利利拜乌姆海路至迦太基（删希波）
    B('evt_0438', '21B', 'luoma_gongheguo_gen_3', 'attacker', 'buni', 'attacker', { enemyGeneralId: 'buni_gen_70', from: 'city_palermo', city: at('city_jiataji', 'buni', 'luoma_gongheguo'), troops: 30000, route: [p('利利拜乌姆', 37.8, 12.43, sea())], finalLeg: sea('迦太基') }),
    // ── 第 22 棒 ──
    // 🔴 [2026-11-28 UU813] evt_0436/0443/0444 安息三场移出主线进支线池（源 JSON 保留）
    // ── 第 23 棒 ──
    B('evt_0456', '23', 'shuofang_weiqing', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling', from: 'city_juyongguan', troops: 10000, route: [p('宣化', 40.609, 115.052), p('集宁', 41.03, 113.1)], finalLeg: land('集宁', '赛汉塔拉', '赛音山达', '卜古罕城', '库伦', '都尉溷河') }),
    B('evt_0457', '23', 'shuofang_weiqing', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling', from: 'city_wuzhousai', troops: 30000, finalLeg: land() }), // UU24：事件点北移后删回头 via 大同
    // 🔴 [2026-11-28 UU813] 卫青 0458→0461 同将续行；0458 途经九原／朔方保留（本场史载）
    B('evt_0458', '23', 'shuofang_weiqing', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling', from: 'city_wuzhousai', city: at('city_gaoque', 'xiongnu', 'han_d'), troops: 30000, route: [p('九原', 40.591029, 110.044556), p('朔方', 40.75, 108.65)], finalLeg: land() }),
    // 🔴 [2026-11-28 UU813] evt_0459 单于王庭移出主线进支线池（源 JSON 保留）
    // 2026-11-26 BB：史记卫将军骠骑列传「出高阙」；高阙属汉塞，只改归属／from
    // 🔴 [2026-11-28 UU813] 删途经「朔方」（from=高阙 保留）；同将续行自 0458
    B('evt_0461', '23', 'shuofang_weiqing', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling', from: 'city_gaoque', troops: 30000, finalLeg: land() }),
    B('evt_0462', '23', 'shuofang_weiqing', 'attacker', 'xiongnu', 'draw', { enemyGeneralId: 'xiongnu_yizhixie', from: 'city_gaoque', troops: 20000, route: [p('朔方', 40.75, 108.65), p('九原', 40.591029, 110.044556)] }),
    // 两远核定 2026-11-21：出陇西＝狄道（陇西郡治），非长安；去陇城（偏东）以免回头
    B('evt_0464', '23', 'suzhou_huoqubing', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling', from: 'city_lintao', city: at('city_shandan', 'xiongnu', 'han_d'), troops: 10000, route: [p('姑臧', 37.93, 102.64, land('赤乌堡'))], finalLeg: land('番禾') }),
    B('evt_0465', '23', 'suzhou_huoqubing', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_hunxiewang', from: 'city_shandan', city: at('city_zhangye', 'xiongnu', 'han_d'), troops: 30000, finalLeg: land() }),
    B('evt_0466', '23', 'li_lx_d_liguang', 'defender', 'xiongnu', 'draw', { city: at('city_youbeiping', 'han_d', 'han_d'), enemyGeneralId: 'xiongnu_yizhixie', from: 'city_youbeiping', troops: 20000 }), // UU22／BB：就地守右北平（平刚）
    B('evt_0467', '23', 'shuofang_weiqing', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_yizhixie', from: 'city_shengle', city: at('bf_woluduocheng', 'xiongnu', 'han_d'), troops: 30000, route: [p('盛乐', 40.38, 111.82, land()), p('浚稽山', 45.2, 100.8, land())], finalLeg: land('都尉溷河') }), // 🔴 [2026-11-27 UU26] BB：归化城1572→改挂盛乐
    B('evt_0468', '23', 'suzhou_huoqubing', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling', from: 'city_daixian', troops: 30000, route: [p('宣化', 40.609, 115.052, land())], finalLeg: land() }),
    // ── 第 24A 棒 ──
    B('evt_0476', '24A', 'han_lubode', 'attacker', 'nanyue', 'attacker', { enemyGeneralId: 'nanyue_gen_76', from: 'city_guiyang', city: at('city_panyu', 'nanyue', 'han_d'), troops: 30000, route: [p('湟溪关', 24.16, 113.38, land()), p('清远', 23.68, 113.06, land())], finalLeg: land() }),
    B('evt_0477', '24A', 'han_d_gen_78', 'attacker', 'minyue', 'attacker', { enemyGeneralId: 'minyue_gen_80', from: 'city_kuaiji', city: at('city_fuzhou', 'minyue', 'han_d'), troops: 20000, route: [p('临海', 28.66, 121.42), p('永嘉', 28, 120.7, land('白峤', '临海'))], finalLeg: sea('冶城') }),
    B('evt_0480', '24A', 'han_d_gen_81', 'attacker', 'wiman_joseon', 'attacker', { enemyGeneralId: 'bfe3_31', from: 'city_liaoyang', city: at('city_pyongyang', 'wiman_joseon', 'han_d'), troops: 30000, route: [p('乌骨城', 40.7685, 123.9395)], finalLeg: land() }),
    // ── 第 24B 棒 ──
    B('evt_0479', '24B', 'han_d_gen_74', 'attacker', 'shanshan', 'attacker', { enemyGeneralId: 'shanshan_shouling', from: 'city_dunhuang', city: at('city_loulan', 'shanshan', 'shanshan'), troops: 1000, route: [p('玉门关', 40.35, 93.86, land()), p('盐泽', 40.5, 91.2, land('三陇沙'))], finalLeg: land() }),
    B('evt_0484', '24B', 'bfe3_36', 'attacker', 'dayuan', 'defender', { enemyGeneralId: 'dayuan_wugua', from: 'city_dunhuang', city: at('city_aoshen', 'dayuan', 'dayuan'), troops: 4000, route: [p('玉门关', 40.35, 93.86, land()), p('延城', 41.72, 82.93, land()), p('盘橐', 39.485, 76.0007, land('它乾城', '伊逻卢', '玉尔滚', '拨换城', '阿合奇', '握瑟德', '涓笃'))], finalLeg: land('损中', '斯姆哈纳', '休循') }), // 🔴 [2026-11-27 UU26] BB换候选：延城（city_yiluolucheng）
    // 2026-11-26 BB续行72：贵山城→敦煌
    B('evt_0487', '24B', 'bfe3_36', 'attacker', 'dayuan', 'attacker', { enemyGeneralId: 'dayuan_wugua', from: 'city_dunhuang', city: at('city_guishancheng', 'dayuan', 'dayuan'), troops: 30000, finalLeg: land() }), // 待查史书出发地
    // 2026-11-26 BB续行72：天山破围→酒泉（嘉峪关代理）
    B('evt_0490', '24B', 'bfe3_36', 'attacker', 'xiongnu', 'draw', { enemyGeneralId: 'bfe3_38', from: 'city_jiuquan', troops: 20000, route: [p('盘橐', 39.485, 76.0007, land()), p('敦煌', 40.14, 94.66, land()), p('嘉峪关', 39.7822, 98.3414, land()), p('玉门关', 40.35, 93.86, land()), p('哈密卫', 42.8, 93.5, land())], finalLeg: land() }), // 🔴 [2026-11-27] 删长安回朝折返与巴里坤过冲
    B('evt_0491', '24B', 'ningkou_liling', 'defender', 'xiongnu', 'attacker', { enemyGeneralId: 'bfe3_38', from: 'city_juyansai', troops: 30000, loserTroops: 5000, route: [p('弱水畔', 42.457925, 101.186829, land())], finalLeg: land() }),
    B('evt_0493', '24B', 'bfe3_36', 'attacker', 'xiongnu', 'draw', { enemyGeneralId: 'bfe3_38', from: 'city_chilechuan', troops: 20000, route: [p('高阙塞', 41.195202, 107.166138, land('鸡鹿塞')), p('涿邪山', 43.58829, 104.661255, land()), p('浚稽山', 45.2, 100.8, land('燕然勒石'))], finalLeg: land() }),
    // 2026-11-26 BB续行72：燕然→五原（九原）
    B('evt_0500', '24B', 'bfe3_36', 'defender', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_gen_83', from: 'city_chilechuan', troops: 30000, route: [p('汪吉河', 46.600064, 104.570618, land())], finalLeg: land() }), // 待查史书出发地
    // ── 第 25 棒 ──
    // 2026-11-26 UU第9轮：前71 无迪化，途经改处月（迪化一带 50km 内已有点）
    B('evt_0520', '25', 'han_d_gen_84', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling_2', from: 'city_chigucheng', troops: 30000, route: [p('乌贪訾离', 44.15, 86.85, land())], finalLeg: land('迪化城', '处月', '务涂城', '乌孙北塞', '布尔根') }), // 🔴 [2026-11-27 UU26] BB换候选：乌贪訾离
    B('evt_0524', '25', 'bfe3_45', 'attacker', 'chagatai', 'attacker', { enemyGeneralId: 'chagatai_gen_87', from: 'city_luntai', city: at('city_tuokexun', 'chagatai', 'han_d'), troops: 11500, route: [p('库尔勒', 41.33, 86.26, land()), p('危须', 42.26, 87.28)], finalLeg: land('危须') }),
    B('evt_0526', '25', 'han_d_gen_88', 'attacker', 'shache', 'attacker', { enemyGeneralId: 'shache_gen_89', from: 'city_ruoqiang', city: at('city_shache', 'shache', 'shache'), troops: 15000, route: [p('精绝', 37.06, 82.69), p('于阗', 37.1, 79.92, land('精绝', '阿赫雅尔'))], finalLeg: land('固玛', '叶城') }),
    B('evt_0530', '25', 'lanzhou_zhaochongguo', 'attacker', 'xianlingqiang', 'attacker', { enemyGeneralId: 'bfe3_43', from: 'city_changan', city: at('city_lanzhou', 'xianlingqiang', 'han_d'), troops: 10000, route: [p('陇城', 35.03, 105.91), p('天水', 34.58, 105.73, land('岐山', '汧源', '陇城')), p('狄道', 35.37, 103.86, land('襄武'))], finalLeg: land() }),
    // ── 第 26 棒 ──
    B('evt_0538', '26', 'bfe_crassus', 'attacker', 'ansxi', 'defender', { enemyGeneralId: 'delan_sulun', from: 'city_antiejiya', city: at('city_aidesa', 'luoma_diguo', 'ansxi'), troops: 10000, route: [p('泽乌格马', 37.06, 37.87)], finalLeg: land() }),
    // ── 第 27A 棒 ──
    B('evt_0543', '27A', 'gen_julius_caesar', 'attacker', 'pompeians', 'attacker', { enemyGeneralId: 'pompeians_gen_90', from: 'city_genoa', city: at('city_zaragoza', 'luoma_diguo', 'luoma_diguo'), troops: 30000, route: [p('马西利亚', 43.3, 5.37, land()), p('纳博讷', 43.18, 3, sea('纳博讷')), p('比利牛斯隘', 42.46, 2.86, land())], finalLeg: land('赫罗纳', '巴塞罗那') }),
    B('evt_0544', '27A', 'gen_julius_caesar', 'attacker', 'pompeians', 'defender', { enemyGeneralId: 'pompeians_gen_90', from: 'city_ilerda', city: at('city_antiwali', 'pompeians', 'pompeians'), troops: 30000, loserTroops: 28000, route: [p('马西利亚', 43.3, 5.37, land('赫罗纳', '比利牛斯隘', '纳博讷')), p('罗马', 41.9, 12.49, land('热那亚', '比萨')), p('布林迪西', 40.63, 17.94, land('那不勒斯', '梅尔菲', '塔兰托')), p('阿波罗尼亚', 40.72, 19.47, sea('阿波罗尼亚'))], finalLeg: land() }), // 待查史书出发地
    B('evt_0545', '27A', 'gen_julius_caesar', 'attacker', 'pompeians', 'attacker', { enemyGeneralId: 'pompeians_gen_90', from: 'city_dyrrachium', troops: 23000, route: [p('阿波罗尼亚', 40.72, 19.47, land()), p('佩利纳', 39.57, 21.93, land('佩利昂'))], finalLeg: land() }),
    B('evt_0546', '27A', 'gen_julius_caesar', 'defender', 'tuolemi', 'defender', { enemyGeneralId: 'tuolemi_gen_92', from: 'city_pelina', city: at('city_yalishanda', 'tuolemi', 'tuolemi'), troops: 21000 }), // 🔴 [2026-11-27 UU28] BB：城本属托勒密，凯撒助克利奥帕特拉
    B('evt_0547', '27A', 'gen_julius_caesar', 'defender', 'bosi_puluosi', 'defender', { enemyGeneralId: 'bfe_cb_bendou_d_1', from: 'city_yalishanda', city: at('city_amaxiya', 'bosi_puluosi', 'luoma_diguo'), troops: 17500, route: [p('安提俄基亚', 36.2, 36.16, sea('推罗', '贝鲁特', '安提俄基亚')), p('阿达纳', 37, 35.3213, land()), p('凯撒利亚马扎卡', 38.72, 35.48, land('提亚纳'))], finalLeg: land('锡瓦斯') }),
    // 2026-11-26 BB续行72：塔普苏斯→乌提卡代理迦太基（≈32km）
    B('evt_0548', '27A', 'gen_julius_caesar', 'attacker', 'pompeians', 'attacker', { enemyGeneralId: 'pompeians_gen_96', from: 'city_jiataji', city: at('city_jiemu', 'luoma_diguo', 'luoma_diguo'), troops: 30000, route: [p('佩尔加蒙', 39.12, 27.18, land()), p('罗马', 41.9, 12.49, land()), p('锡拉库萨', 37.07, 15.28, land())] }), // 🔴 [2026-11-27 UU26] BB远程途经
    B('evt_0549', '27A', 'gen_julius_caesar', 'attacker', 'pompeians', 'attacker', { enemyGeneralId: 'pompeians_gen_98', from: 'city_jiemu', city: at('city_cordoba', 'luoma_diguo', 'luoma_diguo'), troops: 30000, route: [p('塔拉科', 41.12, 1.25, sea('巴塞罗那', '塔拉科'))], finalLeg: land('科尔多瓦') }),
    B('evt_0550', '27A', 'luoma_gongheguo_gen_101', 'defender', 'pompeians', 'attacker', { enemyGeneralId: 'pompeians_gen_100', from: 'city_cordoba', city: at('city_cordoba', 'luoma_diguo', 'luoma_diguo'), troops: 9000, finalLeg: land() }),
    B('evt_0551', '27A', 'luoma_diguo_gen_8', 'attacker', 'antonians', 'attacker', { leadFactionId: 'luoma_gongheguo', enemyGeneralId: 'antonians_gen_5', from: 'city_luoma', city: at('city_bologna', 'luoma_gongheguo', 'luoma_gongheguo'), troops: 20000, route: [p('佩鲁西亚', 43.112, 12.389)] }), // 🔴 [2026-11-28 UU813] 易帜共和；at 改挂博诺尼亚（≤50km）
    // 2026-11-26 BB归属：城ID配错→腓立比代理安菲波利斯
    // 2026-11-27 UU：补阿波罗尼亚海渡（布林迪西→渡亚得里亚→安菲波利斯），与 BB「渡亚得里亚」及 evt_0393 同口径
    B('evt_0552', '27A', 'luoma_diguo_gen_8', 'attacker', 'liberators', 'attacker', { leadFactionId: 'luoma_gongheguo', enemyGeneralId: 'liberators_gen_103', from: 'city_luoma', troops: 30000, route: [p('布林迪西', 40.63, 17.94, land()), p('阿波罗尼亚', 40.72, 19.47, sea()), p('安菲波利斯', 40.82, 23.85, land())], finalLeg: land() }), // 易帜
    B('evt_0553', '27A', 'luoma_diguo_gen_8', 'attacker', 'antonians', 'attacker', { leadFactionId: 'luoma_gongheguo', enemyGeneralId: 'antonians_gen_105', from: 'city_luoma', city: at('city_perusia', 'antonians', 'luoma_gongheguo'), troops: 30000 }), // 易帜
    // ── 第 27B 棒 ──
    B('evt_0554', '27B', 'luoma_gongheguo_gen_108', 'defender', 'ansxi', 'attacker', { enemyGeneralId: 'ansxi_gen_106', from: 'city_antiejiya', city: at('city_antiejiya', 'luoma_diguo', 'ansxi'), troops: 14000, route: [p('阿帕梅亚', 35.42, 36.4, land())], finalLeg: land() }),
    B('evt_0555', '27B', 'luoma_gongheguo_gen_6', 'defender', 'ansxi', 'defender', { enemyGeneralId: 'ansxi_gen_109', from: 'city_antiejiya', city: at('city_adana', 'luoma_gongheguo', 'luoma_gongheguo'), troops: 12000, finalLeg: land() }),
    B('evt_0556', '27B', 'luoma_gongheguo_gen_6', 'defender', 'ansxi', 'defender', { enemyGeneralId: 'ansxi_gen_106', from: 'city_adana', troops: 20000, route: [p('安提俄基亚', 36.2, 36.16, land())], finalLeg: land() }),
    B('evt_0557', '27B', 'luoma_gongheguo_gen_110', 'attacker', 'hasmonean', 'attacker', { enemyGeneralId: 'hasmonean_gen_112', from: 'city_antiejiya', city: at('city_yelusaleng', 'xibolai', 'luoma_diguo'), troops: 21000, route: [p('推罗', 33.2709, 35.1962, sea('贝鲁特', '推罗')), p('阿卡', 32.92139, 35.06889)], finalLeg: land() }),
    B('evt_0558', '27B', 'antonians_gen_5', 'attacker', 'atropatene', 'defender', { leadFactionId: 'luoma_gongheguo', enemyGeneralId: 'atropatene_gen_114', from: 'city_antiejiya', city: at('city_phraaspa', 'atropatene', 'atropatene'), troops: 24000, route: [p('亚美尼亚高原', 38, 41.9, land())], finalLeg: land() }), // 易帜
    // ── 第 28 棒 ──
    B('evt_0560', '28', 'quli_chentang', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xijue_ganyanshou', from: 'city_luntai', city: at('city_talas', 'xiongnu', 'kangju'), troops: 30000, loserTroops: 13000, route: [p('赤谷城', 42.153304, 77.585449, land('弓月城')), p('碎叶', 42.8, 75.2667, land())], finalLeg: land('郅支城') }),
    // ── 第 29A 棒 ──
    B('evt_0565', '29A', 'luoma_diguo_gen_8', 'attacker', 'antonians', 'attacker', { leadFactionId: 'luoma_gongheguo', enemyGeneralId: 'antonians_gen_5', from: 'city_brundisium', city: at('city_anbulajiya', 'luoma_gongheguo', 'luoma_gongheguo'), troops: 20000, route: [p('科孚', 39.62, 19.92, sea('科孚'))], finalLeg: sea() }), // 🔴 [2026-11-28 UU813] 易帜共和；at 战前战后均共和
    B('evt_0566', '29A', 'luoma_diguo_gen_8', 'attacker', 'antonians', 'attacker', { leadFactionId: 'luoma_gongheguo', enemyGeneralId: 'antonians_gen_5', from: 'city_anbulajiya', city: at('city_yalishanda', 'tuolemi', 'luoma_gongheguo'), troops: 30000, route: [p('罗得城', 36.44, 28.22, sea('哈利卡纳苏斯', '罗得城')), p('加沙', 31.5017, 34.4668), p('佩鲁西姆', 31.04, 32.55, land('卡昆', '加沙', '阿里什'))], finalLeg: land('阿瓦里斯', '曼苏拉') }), // 🔴 [2026-11-28 UU813] 易帜共和；after=共和（年表 -27 始帝国）
    B('evt_0567', '29A', 'luoma_gongheguo_gen_116', 'attacker', 'bastarnae', 'attacker', { enemyGeneralId: 'bastarnae_gen_117', from: 'city_salonica', troops: 20000, route: [p('索非亚', 42.7, 23.32, land()), p('巴巴维达', 43.993056, 22.886667)], finalLeg: land('巴巴维达') }),
    B('evt_0568', '29A', 'luoma_gongheguo_gen_118', 'attacker', 'aquitani', 'attacker', { enemyGeneralId: 'aquitani_shouling', from: 'city_nabone', city: at('city_bordeaux', 'aquitani', 'luoma_diguo'), troops: 14000, route: [p('图卢兹', 43.6, 1.44, land()), p('欧什', 43.65, 0.58)], finalLeg: land('欧什') }),
    B('evt_0575', '29A', 'luoma_diguo_gen_119', 'attacker', 'camunni', 'attacker', { enemyGeneralId: 'camunni_shouling', from: 'city_verona', troops: 9000, route: [p('布里克西亚', 45.54, 10.22, land())], finalLeg: land() }),
    B('evt_0576', '29A', 'luoma_diguo_gen_9', 'attacker', 'cantabri', 'attacker', { enemyGeneralId: 'cantabri_shouling', from: 'city_bordeaux', city: at('city_vellica', 'cantabri', 'luoma_diguo'), troops: 20000, route: [p('巴约讷', 43.49, -1.47), p('潘普洛纳', 42.82, -1.64, land('巴约讷')), p('布尔戈斯', 42.34, -3.7, land())], finalLeg: land() }),
    B('evt_0579', '29A', 'luoma_diguo_gen_121', 'defender', 'sicambri', 'attacker', { enemyGeneralId: 'sicambri_gen_120', from: 'city_teerier', troops: 10000, route: [p('拉赫修院', 50.402359, 7.252187)], finalLeg: land('拉赫修院') }),
    B('evt_0580', '29A', 'luoma_diguo_gen_122', 'attacker', 'raeti', 'attacker', { city: at('city_aogesibao', 'raeti', 'luoma_diguo'), enemyGeneralId: 'raeti_shouling', from: 'city_verona', troops: 20000, route: [p('布里克西亚', 45.54, 10.22, land()), p('克拉文纳', 46.32, 9.4, land())], finalLeg: land() }),
    B('evt_0582', '29A', 'luoma_diguo_gen_9', 'attacker', 'pannonii', 'attacker', { enemyGeneralId: 'pannonii_shouling', from: 'city_gradeci', troops: 18000, route: [p('格拉代茨', 45.81, 15.97, land())] }),
    // ── 第 29B 棒 ──
    // 🔴 [2026-11-27 UU27] BB：删阿姆斯特丹（13 世纪城），海路直出埃姆斯河口
    B('evt_0583', '29B', 'luoma_diguo_gen_122', 'attacker', 'cherusci', 'attacker', { enemyGeneralId: 'cherusci_shouling', from: 'city_vetera', troops: 15000, loserTroops: 10000, finalLeg: sea('阿姆斯特丹') }),
    // 2026-11-26 UU第9轮：不莱梅／埃雷斯堡／代特莫尔德当年未建，from 改维特拉；途经改科隆（BB：莱茵线）
    // 🔴 [2026-11-27 AA] 删伪途经科隆；海转陆：上一海战水面→海牙(city_hague 登陆港)→维特拉→阿尔巴洛
    B('evt_0584', '29B', 'luoma_diguo_gen_122', 'attacker', 'cherusci', 'attacker', { city: at('city_kelong', 'cherusci', 'luoma_diguo'), enemyGeneralId: 'cherusci_shouling', from: 'city_vetera', troops: 30000, loserTroops: 15000, route: [p('海牙', 52.07, 4.3, sea('海牙')), p('维特拉', 51.65, 6.45, land())], finalLeg: land() }),
    // 2026-11-26 BB续行72：易北河→莫贡提亚库姆／美因茨；UU第9轮：马格德堡／埃雷斯堡当年未建，战场城改科隆
    B('evt_0586', '29B', 'luoma_diguo_gen_122', 'attacker', 'marcomanni', 'attacker', { enemyGeneralId: 'bfe_maroboduus', from: 'city_meiyinci', city: at('city_kelong', 'marcomanni', 'luoma_diguo'), troops: 30000, route: [p('埃雷斯堡', 51.46, 8.85, land()), p('不伦瑞克', 52.27, 10.52, land())], finalLeg: land() }),
    B('evt_0592', '29B', 'luoma_diguo_gen_123', 'attacker', 'cherusci', 'attacker', { enemyGeneralId: 'cherusci_shouling', from: 'city_vetera', troops: 20000, route: [p('科隆', 50.93, 6.95)] }),
    B('evt_0596', '29B', 'luoma_diguo_gen_124', 'defender', 'yili', 'defender', { enemyGeneralId: 'yili_bato', from: 'city_sirmium', city: at('city_sirmium', 'luoma_diguo', 'luoma_diguo'), troops: 20000 }),
    B('evt_0597', '29B', 'luoma_diguo_gen_124', 'defender', 'yili', 'defender', { enemyGeneralId: 'yili_bato', from: 'city_belgrade', troops: 30000, loserTroops: 20000, route: [p('西尔米乌姆', 44.97, 19.61, land())], finalLeg: land() }),
    B('evt_0599', '29B', 'luoma_diguo_gen_10', 'attacker', 'yili', 'attacker', { enemyGeneralId: 'yili_bato', from: 'city_gradeci', city: at('city_sarajevo', 'yili', 'luoma_diguo'), troops: 20000, route: [p('萨拉热窝', 43.85, 18.41, land()), p('拉古萨', 42.65, 18.09, land()), p('萨洛纳', 43.54, 16.48, land())] }),
    B('evt_0600', '29B', 'luoma_diguo_gen_127', 'defender', 'cherusci', 'attacker', { enemyGeneralId: 'bfe_arminius', from: 'city_vetera', troops: 24000, finalLeg: land() }),
    B('evt_0606', '29B', 'luoma_diguo_gen_11', 'attacker', 'cherusci', 'attacker', { enemyGeneralId: 'bfe_arminius', from: 'city_vetera', troops: 30000, finalLeg: land() }),
    // ── 第 30 棒 ──
    // 🔴 [2026-11-28 UU813] evt_0610 莒县／evt_0614 成昌移出主线进支线池（源 JSON 保留）；保留 0613 绿林启下
    B('evt_0613', '30', 'lvlin_gen_128', 'attacker', 'dixiang', 'attacker', { enemyGeneralId: 'dixiang_shouling', from: 'city_dangyang', city: at('city_jingling', 'dixiang', 'lvlin'), troops: 7500, route: [p('郊郢', 31.16, 112.58, land())], finalLeg: land() }),
    B('evt_0615', '30', 'lulin_liuxiu', 'attacker', 'dixiang', 'attacker', { enemyGeneralId: 'bfe3_56', from: 'city_yancheng2', city: at('city_kunyang', 'gengshi', 'gengshi'), troops: 18500, finalLeg: land() }),
    // ── 第 31A 棒 ──
    B('evt_0616', '31A', 'lulin_liuxiu', 'attacker', 'wanglang_han', 'attacker', { enemyGeneralId: 'bfe_cb_zhao_3', from: 'city_kunyang', city: at('city_handan', 'wanglang_han', 'han_d'), troops: 20000, route: [p('洛阳', 34.62, 112.45, land('广成关')), p('安阳', 36.1, 114.39, land('朝歌'))], finalLeg: land() }),
    B('evt_0617', '31A', 'lulin_liuxiu', 'attacker', 'tongma', 'attacker', { city: at('city_daming', 'tongma', 'gengshi'), enemyGeneralId: 'tongma_shouling', from: 'city_handan', troops: 20000, finalLeg: land() }), // 2026-12-18 CC：补战后当场换旗
    B('evt_0619', '31A', 'lulin_liuxiu', 'attacker', 'gengshi', 'attacker', { enemyGeneralId: 'gengshi_gen_141', from: 'city_daming', city: at('city_luoyang', 'gengshi', 'han_d'), troops: 20000, route: [p('安阳', 36.1, 114.39, land()), p('虎牢关', 34.81, 113.17)], finalLeg: land('虎牢关') }),
    B('evt_0620', '31A', 'han_d_gen_142', 'attacker', 'liuyong_liang', 'attacker', { enemyGeneralId: 'liuyong_liang_gen_143', from: 'city_luoyang', city: at('city_shangqiu', 'liuyong_liang', 'han_d'), troops: 20000, route: [p('虎牢关', 34.81, 113.17, land()), p('开封', 34.8, 114.31), p('雍丘', 34.55, 114.78, land('开封'))], finalLeg: land() }),
    B('evt_0621', '31A', 'xiayang_d_dengyu', 'defender', 'chimei', 'attacker', { enemyGeneralId: 'chimei_fanchong', from: 'city_luoyang', troops: 30000, route: [p('渑池', 34.76, 111.76, land())], finalLeg: land() }),
    B('evt_0622', '31A', 'han_d_gen_144', 'attacker', 'chimei', 'attacker', { city: at('city_mianchi', 'chimei', 'han_d'), enemyGeneralId: 'chimei_fanchong', from: 'city_hanguguan', troops: 30000, finalLeg: land() }),
    B('evt_0623', '31A', 'han_d_gen_145', 'attacker', 'yan_pengchong', 'attacker', { enemyGeneralId: 'yan_pengchong_gen_147', from: 'city_luoyang', city: at('city_fanyang', 'zhangfeng_jun', 'han_d'), troops: 20000, route: [p('邯郸', 36.61, 114.49), p('信都', 37.55, 115.57, land('邯郸', '邢台', '巨鹿')), p('北京', 39.9, 116.41, land('蓨城', '乐成', '保定', '范阳'))], finalLeg: land() }),
    B('evt_0624', '31A', 'you_gengyan', 'attacker', 'qi_zhangbu', 'attacker', { enemyGeneralId: 'bfe3_58', from: 'city_luoyang', city: at('city_linzi', 'qi_zhangbu', 'han_d'), troops: 30000, route: [p('定陶', 35.200716, 115.471802), p('历下', 36.67, 117, land('虎牢关', '开封', '定陶', '巨野', '曲阜', '奉高'))], finalLeg: land() }),
    B('evt_0625', '31A', 'han_d_gen_144', 'attacker', 'shuoning', 'attacker', { enemyGeneralId: 'shuoning_gen_148', from: 'city_changan', city: at('city_binzhou2', 'shuoning', 'shuoning'), troops: 20000, route: [p('奉天', 34.53, 108.24, land())], finalLeg: land() }), // 🔴 [2026-11-27 UU28] BB：隗嚣守陇坻不克，城未易主；UU12 奉天途经撤
    B('evt_0627', '31A', 'han_d_gen_150', 'attacker', 'shuoning', 'attacker', { enemyGeneralId: 'shuoning_gen_148', from: 'city_changan', city: at('city_longcheng', 'shuoning', 'han_d'), troops: 2000, route: [p('岐山', 34.506539, 107.487488), p('汧源', 34.89, 106.86, land('岐山'))], finalLeg: land() }),
    B('evt_0629', '31A', 'you_gengyan', 'attacker', 'shuoning', 'attacker', { enemyGeneralId: 'shuoning_gen_151', from: 'city_changan', city: at('city_longxi', 'shuoning', 'han_d'), troops: 20000, route: [p('安定', 35.327451, 107.358398, land('奉天', '新平')), p('陇城', 35.03, 105.91, land())] }),
    B('evt_0630', '31A', 'han_d_gen_153', 'attacker', 'chengjia', 'attacker', { enemyGeneralId: 'chengjia_gen_154', from: 'city_ying', city: at('city_yiling', 'chengjia', 'han_d'), troops: 30000, finalLeg: land() }),
    B('evt_0631', '31A', 'han_d_gen_156', 'attacker', 'chengjia', 'attacker', { enemyGeneralId: 'kui_gongsunshu', from: 'city_yiling', city: at('city_chengdu', 'chengjia', 'han_d'), troops: 30000, route: [p('白帝城', 31.043, 109.57, land('归州')), p('涪陵', 29.7, 107.39), p('重庆', 29.56, 106.58, land('南浦', '涪陵'))], finalLeg: land() }),
    // ── 第 31B 棒 ──
    B('evt_0632', '31B', 'li_s_mayuan', 'attacker', 'canlang_qiang', 'attacker', { enemyGeneralId: 'canlang_qiang_shouling', from: 'city_lintao', city: at('city_ganquanyi', 'canlang_qiang', 'han_d'), troops: 4000, route: [p('襄武', 35.032229, 104.587097), p('天水', 34.58, 105.73), p('上禄', 33.86, 105.3, land('襄武', '天水'))], finalLeg: land() }),
    B('evt_0634', '31B', 'han_d_gen_158', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling_3', from: 'city_datong', troops: 10000, route: [p('大同', 40.08, 113.3, land())] }),
    B('evt_0637', '31B', 'li_s_mayuan', 'attacker', 'luoyue', 'attacker', { enemyGeneralId: 'luoyue_zhengce', from: 'city_hepu', city: at('city_shenglong', 'luoyue', 'han_d'), troops: 20000, route: [p('云屯', 20.86, 106.68, sea('云屯'))], finalLeg: land() }), // UU12 BB第3幕：撤云屯（1149才有）；龙编库无，昇龙战场暂留
    B('evt_0641', '31B', 'li_s_mayuan', 'attacker', 'wuhuan', 'attacker', { enemyGeneralId: 'wuhuan_shouling', from: 'city_luoyang', troops: 3000, route: [p('晋阳', 37.87, 112.55, land('天井关', '长子', '铜鞮')), p('雁门关', 39.19, 112.87, land())] }), // 2026-11-26：44 秋回洛，45 自洛阳另起兵 → 断开交趾浪泊续行
    B('evt_0643', '31B', 'bfe_liu_shang', 'defender', 'wuling', 'attacker', { enemyGeneralId: 'wuling_xiangdancheng', from: 'city_ying', troops: 10000, route: [p('常德', 29.03, 111.69, land())], finalLeg: land() }),
    B('evt_0644', '31B', 'han_d_gen_162', 'defender', 'wuling', 'defender', { enemyGeneralId: 'wuling_xiangdancheng', from: 'city_wuling', city: at('city_wuling', 'han_d', 'han_d'), troops: 10000 }),
    // 2026-11-26 BB归属：城ID配错→漠南武川
    B('evt_0645', '31B', 'nan_xiongnu_gen_164', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'huyan_peicen', from: 'city_loufan', troops: 10000, route: [p('朔方', 40.75, 108.65), p('头曼城', 41.302589, 108.50647, land('朔方')), p('光禄城', 41.9, 108.2)], finalLeg: land('光禄城') }), // UU16：美稷库无→离美稷最近且49年归东汉已显示=楼烦(91.2km)
    B('evt_0646', '31B', 'li_s_mayuan', 'attacker', 'wuling', 'attacker', { enemyGeneralId: 'wuling_xiangdancheng', from: 'city_luoyang', city: at('bf_wulingshan', 'wuling', 'han_d'), troops: 30000, route: [p('宛城', 32.955682, 112.516479, land('广成关', '昆阳')), p('襄阳', 32.01, 112.12, land('新野')), p('江陵', 30.35, 112.18), p('常德', 29.03, 111.69, land('郊郢', '当阳', '江陵'))], finalLeg: land('慈利') }),
    // ── 第 32B 棒 ──
    // ── 第 33A 棒 ──
    B('evt_0672', '33A', 'pulei_dougu', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'bfe_huyan_wang', from: 'city_jiuquan', city: at('city_balikun', 'xiongnu', 'han_d'), troops: 12000, route: [p('晋昌', 40.5346, 95.820007, land('赤金堡', '常乐')), p('哈密卫', 42.8, 93.5, land('五峰燧'))], finalLeg: land() }),
    // 2026-11-26 BB：后汉书窦固传「出酒泉塞」；酒泉与嘉峪关是同一据点 city_jiuquan（年代名：前121 酒泉、602 肃州、1372 嘉峪关）
    B('evt_0674', '33A', 'xiyuduhu_banchao', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling_3', from: 'city_jiuquan', city: at('city_loulan', 'shanshan', 'shanshan'), troops: 1000, route: [p('盐泽', 40.5, 91.2, land('玉门关', '三陇沙'))], finalLeg: land() }),
    B('evt_0675', '33A', 'xiyuduhu_banchao', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling_3', from: 'city_loulan', city: at('city_yutian2', 'yuchi', 'yuchi'), troops: 2000, route: [p('精绝', 37.06, 82.69, land())], finalLeg: land('阿赫雅尔') }),
    B('evt_0678', '33A', 'chagatai_genggong', 'defender', 'xiongnu', 'defender', { enemyGeneralId: 'xiongnu_shouling_4', from: 'city_bieshibali', city: at('city_bieshibali', 'han_d', 'han_d'), troops: 1000 }),
    B('evt_0679', '33A', 'han_d_gen_170', 'attacker', 'chagatai', 'attacker', { enemyGeneralId: 'chagatai_shouling', from: 'city_jiuquan', city: at('city_tuokexun', 'shanshan', 'shanshan'), troops: 7000, route: [p('高昌', 42.8533, 89.53, land('赤亭关', '柳谷'))], finalLeg: land() }),
    B('evt_0681', '33A', 'xiyuduhu_banchao', 'attacker', 'qiuci', 'attacker', { enemyGeneralId: 'qiuci_shouling', from: 'city_shule', city: at('city_kungang', 'qiuci', 'qiuci'), troops: 10000, route: [p('拨换城', 41.17, 80.25)], finalLeg: land('阿合奇', '拨换城') }),
    // 2026-11-26 BB续行72：番辰→盘橐
    B('evt_0682', '33A', 'xiyuduhu_banchao', 'attacker', 'shule', 'attacker', { enemyGeneralId: 'shule_gen_173', from: 'city_shule', city: at('city_shule', 'shule', 'shule'), troops: 1000, route: [p('拨换城', 41.17, 80.25)], finalLeg: land('涓笃') }), // 待查史书出发地
    B('evt_0687', '33A', 'xiyuduhu_banchao', 'attacker', 'shule', 'attacker', { enemyGeneralId: 'bfe_shulezhong', from: 'city_shule', city: at('city_sunzhong', 'shule', 'shule'), troops: 2000, finalLeg: land() }), // 待查史书出发地
    B('evt_0689', '33A', 'xiyuduhu_banchao', 'attacker', 'shache', 'attacker', { enemyGeneralId: 'shache_shouling', from: 'city_sunzhong', city: at('city_shache', 'shache', 'shache'), troops: 25000, route: [p('盘橐', 39.485, 76.0007)], finalLeg: land() }),
    // ── 第 33B 棒 ──
    B('evt_0691', '33B', 'jiluo_d_douxian', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'bfe3_64', from: 'city_chilechuan', troops: 10000, route: [p('涿邪山', 43.58829, 104.661255, land())], finalLeg: land('瀚海') }),
    B('evt_0693', '33B', 'han_d_gengkui', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'bfe3_64', from: 'city_juyansai', troops: 1000, route: [p('巴里坤', 43.6, 93, land('肩水金关', '嘉峪关', '赤金堡', '常乐', '晋昌', '五峰燧', '哈密卫'))], finalLeg: land('额尔齐斯') }),
    // 2026-11-26 BB 规矩8：史无明文；建议伊吾 → 哈密卫
    B('evt_0694', '33B', 'han_d_gen_175', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_gen_177', from: 'city_hamiwei', troops: 1000, route: [p('巴里坤', 43.6, 93, land())], finalLeg: land() }),
    B('evt_0696', '33B', 'han_d_gen_179', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_gen_180', from: 'city_chilechuan', troops: 8000, route: [p('光禄城', 41.9, 108.2, land())], finalLeg: land('瀚海') }),
    B('evt_0697', '33B', 'han_d_gen_181', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_gen_183', from: 'city_chilechuan', troops: 8000, finalLeg: land() }),
    B('evt_0699', '33B', 'nan_xiongnu_gen_184', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_gen_180', from: 'city_meiji', troops: 10000, route: [p('盛乐', 40.38, 111.82, land()), p('君子津', 40.2732, 111.1404, land()), p('九原', 40.591029, 110.044556, land())], finalLeg: land() }),
    // ── 第 34A 棒 ──
    // ── 第 34B 棒 ──
    // ── 第 35A 棒 ──
    B('evt_0722', '35A', 'yumen_suoban', 'defender', 'chagatai', 'attacker', { enemyGeneralId: 'chagatai_gen_190', from: 'city_hamiwei', city: at('city_hamiwei', 'han_d', 'xiongnu'), troops: 5000 }),
    B('evt_0726', '35A', 'han_d_gen_14', 'attacker', 'xiongnu', 'attacker', { city: at('city_yiluolucheng', 'xiongnu', 'han_d'), enemyGeneralId: 'xiongnu_gen_192', from: 'city_dunhuang', troops: 10500, route: [p('玉门关', 40.35, 93.86, land()), p('盐泽', 40.5, 91.2), p('扜泥城', 40.5158, 89.92, land('三陇沙', '盐泽')), p('轮台', 41.77, 84.25, land())], finalLeg: land('它乾城') }),
    B('evt_0727', '35A', 'han_d_gen_14', 'attacker', 'chagatai', 'attacker', { enemyGeneralId: 'chagatai_gen_190', from: 'city_yiluolucheng', city: at('city_bieshibali', 'shanshan', 'shanshan'), troops: 6000, route: [p('轮台', 41.77, 84.25), p('高昌', 42.8533, 89.53)], finalLeg: land('处月') }),
    B('evt_0728', '35A', 'han_d_gen_14', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling_5', from: 'city_bieshibali', troops: 10000, route: [p('东且弥', 43.85, 90.8, land())], finalLeg: land() }),
    B('evt_0730', '35A', 'han_d_gen_14', 'attacker', 'yanqi', 'attacker', { enemyGeneralId: 'bfe_cb_yanqi_1', from: 'city_balikun', city: at('city_yanqi', 'yanqi', 'yanqi'), troops: 30000, route: [p('高昌', 42.8533, 89.53, land('哈密卫', '赤亭关', '柳谷'))], finalLeg: land() }),
    // ── 第 35B 棒 ──
    B('evt_0739', '35B', 'han_d_gen_15', 'attacker', 'zhong_qiang', 'attacker', { enemyGeneralId: 'zhong_qiang_gen_196', from: 'city_yunwu', troops: 10000, route: [p('皋兰', 36.062422, 103.765869, land()), p('枹罕', 35.6, 103.21, land())], finalLeg: land() }),
    B('evt_0744', '35B', 'han_d_gen_195', 'defender', 'shaodang', 'attacker', { enemyGeneralId: 'shaodang_gen_197', from: 'city_lingju', city: at('city_lingju', 'han_d', 'han_d'), troops: 3000 }),
    B('evt_0745', '35B', 'han_d_gen_15', 'attacker', 'shaodang', 'attacker', { enemyGeneralId: 'shaodang_gen_197', from: 'city_yunwu', troops: 10000, finalLeg: land() }),
    B('evt_0746', '35B', 'han_d_gen_15', 'defender', 'xiongnu', 'defender', { enemyGeneralId: 'xiongnu_gen_199', city: at('city_meiji', 'han_d', 'han_d'), from: 'city_meiji', troops: 20000, loserTroops: 7500 }),
    B('evt_0747', '35B', 'han_d_gen_195', 'defender', 'qiedong_qiang', 'attacker', { city: at('city_binzhou2', 'han_d', 'qiedong_qiang'), enemyGeneralId: 'qiedong_qiang_shouling', from: 'city_tianshui', troops: 20000, route: [p('萧关', 35.657289, 106.32019, land()), p('安定', 35.327451, 107.358398, land())] }),
    B('evt_0748', '35B', 'han_d_gen_201', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_gen_199', from: 'city_wuzhousai', troops: 10000, route: [p('君子津', 40.2732, 111.1404), p('宁武关', 39.05, 112.24, land())] }),
    B('evt_0749', '35B', 'han_d_gen_202', 'attacker', 'shaodang', 'defender', { city: at('city_tianshui', 'shaodang', 'shaodang'), enemyGeneralId: 'shaodang_shouling', from: 'city_yunwu', troops: 1500, route: [p('萧关', 35.657289, 106.32019, land()), p('陇城', 35.03, 105.91, land())] }),
    B('evt_0757', '35B', 'han_d_gen_16', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_gen_204', from: 'city_fushi', troops: 1000, route: [p('恶阳岭', 39.91, 111.65, land())] }),
    // 2026-11-26 BB续行72：美稷荒原→离石
    B('evt_0760', '35B', 'han_d_gen_16', 'attacker', 'xianbei', 'attacker', { enemyGeneralId: 'xianbei_shouling', from: 'city_lishi', troops: 10000, route: [p('善无', 39.998214, 112.420349, land())], finalLeg: land() }), // 待查史书出发地
    B('evt_0761', '35B', 'han_d_gen_17', 'attacker', 'shaodang', 'attacker', { city: at('city_fuhan', 'shaodang', 'han_d'), enemyGeneralId: 'shaodang_shouling', from: 'city_yunwu', troops: 12000, route: [p('皋兰', 36.062422, 103.765869, land())] }),
    B('evt_0762', '35B', 'han_d_gen_17', 'attacker', 'shaodang', 'attacker', { city: at('city_fuhan', 'shaodang', 'han_d'), enemyGeneralId: 'shaodang_shouling', from: 'city_fuhan', troops: 12000, finalLeg: land() }),
    // 2026-11-26 BB续行72：鸾鸟→允吾
    B('evt_0769', '35B', 'han_d_gen_17', 'attacker', 'xianlian_qiang', 'attacker', { enemyGeneralId: 'xianlian_qiang_shouling', from: 'city_yunwu', troops: 10000, route: [p('皋兰', 36.062422, 103.765869), p('令居', 36.73, 103.26, land('皋兰')), p('赤乌堡', 37.477, 102.8815, land())], finalLeg: land() }), // 待查史书出发地
    B('evt_0770', '35B', 'han_d_gen_17', 'attacker', 'xianlian_qiang', 'attacker', { city: at('city_xiaoguan', 'xianlian_qiang', 'han_d'), enemyGeneralId: 'xianlian_qiang_shouling', from: 'city_wuwei', troops: 10000, route: [p('祖厉', 36.56, 104.68, land('赤乌堡', '媪围')), p('威戎', 35.585841, 105.512695, land()), p('萧关', 35.657289, 106.32019, land())], finalLeg: land() }),
    B('evt_0771', '35B', 'han_d_gen_17', 'attacker', 'xianlian_qiang', 'attacker', { city: at('city_xiaoguan', 'xianlian_qiang', 'han_d'), enemyGeneralId: 'xianlian_qiang_shouling', from: 'city_xiaoguan', troops: 11000, route: [p('萧关', 35.657289, 106.32019, land())] }),
    // ── 第 35C 棒 ──
    B('evt_0778', '35C', 'han_d_gen_206', 'defender', 'xianbei', 'defender', { enemyGeneralId: 'xianbei_gen_208', from: 'city_anding', troops: 8000, route: [p('萧关', 35.657289, 106.32019)], finalLeg: land('朐衍') }),
    // 2026-11-26 BB续行72：弹汗山→高柳代理参合（≈35km）
    B('evt_0781', '35C', 'han_d_gen_206', 'defender', 'xianbei', 'attacker', { enemyGeneralId: 'xianbei_gen_208', from: 'city_canhe', troops: 30000, route: [p('盛乐', 40.38, 111.82), p('大同', 40.08, 113.3, land('盛乐', '善无'))], finalLeg: land('集宁') }), // 待查史书出发地
    B('evt_0785', '35C', 'jingzhou_gs_huangfusong', 'attacker', 'baibo', 'attacker', { enemyGeneralId: 'baibo_zhangjue', from: 'city_luoyang', city: at('city_xinzheng', 'baibo', 'han_d'), troops: 30000, route: [p('许昌', 34.02, 113.85, land())] }),
    B('evt_0786', '35C', 'han_d_gen_212', 'attacker', 'baibo', 'attacker', { enemyGeneralId: 'baibo_gen_213', from: 'city_xinzheng', city: at('city_nanyang', 'baibo', 'han_d'), troops: 18000, route: [p('许昌', 34.02, 113.85, land()), p('郾城', 33.58, 114.03, land()), p('广成关', 34.139089, 112.887268, land()), p('昆阳', 33.22, 113.22, land())], finalLeg: land() }),
    B('evt_0787', '35C', 'lushui_dongzhuo', 'attacker', 'liangzhou', 'attacker', { enemyGeneralId: 'liangzhou_gen_215', from: 'city_changan', troops: 30000, route: [p('奉天', 34.53, 108.24, land())] }),
    B('evt_0788', '35C', 'han_d_shouling', 'defender', 'xianbei', 'defender', { enemyGeneralId: 'xianbei_gen_217', from: 'city_lingzhou', city: at('city_lingzhou', 'han_d', 'han_d'), troops: 1000 }),
    B('evt_0789', '35C', 'han_d_gen_219', 'defender', 'liangzhou', 'attacker', { enemyGeneralId: 'bfe3_67', from: 'city_tianshui', city: at('city_tianshui', 'han_d', 'liangzhou'), troops: 30000 }),
    // 2026-11-26 BB续行72：陈仓→冀县代理天水（≈40km）
    B('evt_0790', '35C', 'jingzhou_gs_huangfusong', 'defender', 'liangzhou', 'defender', { enemyGeneralId: 'bfe3_67', from: 'city_changan', city: at('city_qishan', 'han_d', 'han_d'), troops: 30000 }),
    // 🔴 [2026-11-27 UU27] BB 终裁：白波谷 35.78,111.41；from=曲沃；清空河南绕路
    B('evt_0791', '35C', 'xiliangjun_gen_220', 'defender', 'baibo', 'attacker', { leadFactionId: 'han_d', enemyGeneralId: 'baibo_guotai', from: 'city_hanguguan', troops: 30000, finalLeg: land() }), // 易帜
    B('evt_0792', '35C', 'cao_d_caocao', 'defender', 'xiliangjun', 'attacker', { enemyGeneralId: 'xiliangjun_gen_221', from: 'city_bianliang', troops: 20000, loserTroops: 5000 }),
    // ── 第 36A 棒 ──
    B('evt_0793', '36A', 'ruzhou_sunjian', 'attacker', 'xiliangjun', 'attacker', { enemyGeneralId: 'xiliangjun_gen_222', from: 'city_nanyang', troops: 10000, finalLeg: land() }), // 2026-12-18 CC：孙坚档案势本就是 han_d，不必 leadFactionId
    B('evt_0794', '36A', 'bfe3_71', 'attacker', 'you', 'attacker', { enemyGeneralId: 'hejian_gongsunzan', from: 'city_anyang', troops: 30000, finalLeg: land() }),
    B('evt_0795', '36A', 'pizhou_lvbu', 'defender', 'xiliangjun', 'attacker', { leadFactionId: 'han_d', enemyGeneralId: 'xiliangjun_gen_223', from: 'city_changan', city: at('city_changan', 'lvbu', 'xiliangjun'), troops: 30000 }), // 易帜
    B('evt_0796', '36A', 'cao_d_caocao', 'attacker', 'baibo', 'attacker', { enemyGeneralId: 'baibo_shouling', from: 'city_puyang', troops: 20000, route: [p('聊城', 36.4322, 115.9552)] }),
    B('evt_0797', '36A', 'cao_d_caocao', 'attacker', 'zhongjia', 'attacker', { enemyGeneralId: 'zhongjia_gen_226', from: 'city_dongping', troops: 20000, route: [p('聊城', 36.4322, 115.9552, land()), p('定陶', 35.200716, 115.471802, land())] }),
    B('evt_0799', '36A', 'cao_d_caocao', 'attacker', 'lvbu', 'draw', { enemyGeneralId: 'pizhou_lvbu', from: 'city_bianliang', city: at('city_puyang', 'lvbu', 'lvbu'), troops: 20000, finalLeg: land('朝歌') }),
    B('evt_0800', '36A', 'cao_d_caocao', 'attacker', 'lvbu', 'attacker', { enemyGeneralId: 'pizhou_lvbu', from: 'city_puyang', city: at('city_dingtao', 'lvbu', 'caowei'), troops: 1000, route: [p('定陶', 35.200716, 115.471802, land())] }),
    // evt_0801 曲阿之战：第29轮撤入支线池（全库 JSON 保留）
    B('evt_0804', '36A', 'cao_d_caocao', 'defender', 'xiliangjun', 'attacker', { enemyGeneralId: 'xiliangjun_gen_229', from: 'city_nanyang', troops: 8000  }), // 🔴 [2026-11-27 UU28] 宛城淯水大营夜袭，改野战
    B('evt_0806', '36A', 'cao_d_caocao', 'attacker', 'lvbu', 'attacker', { enemyGeneralId: 'pizhou_lvbu', from: 'city_nanyang', city: at('city_xiapi', 'lvbu', 'caowei'), troops: 20000, route: [p('宛丘', 33.63, 114.7), p('彭城', 34.27, 117.18, land('永城'))], finalLeg: land() }),
    B('evt_0807', '36A', 'bfe3_71', 'attacker', 'you', 'attacker', { enemyGeneralId: 'hejian_gongsunzan', from: 'city_anyang', city: at('city_fanyang', 'you', 'yuan_shao'), troops: 30000, route: [p('信都', 37.55, 115.57, land())], finalLeg: land() }),
    // 2026-11-26 BB归属：城ID配错→沙羡武昌
    B('evt_0808', '36A', 'shanyue_sunce', 'attacker', 'jingzhou', 'attacker', { enemyGeneralId: 'bfe_cb_jingzhou_1', from: 'city_chaisang', troops: 20000, route: [p('彭泽', 29.9, 116.55), p('柴桑', 29.6802, 115.9964, land('皖口', '彭泽')), p('武昌', 30.53, 114.32, land())] }),
    B('evt_0809', '36A', 'cao_d_caocao', 'defender', 'yuan_shao', 'defender', { enemyGeneralId: 'bfe_cb_yuan_shao_1', from: 'city_bianliang', troops: 5000, route: [p('朝歌', 35.6, 114.18, land()), p('濮阳', 35.7621, 115.0291, land())] }),
    B('evt_0810', '36A', 'cao_d_caocao', 'attacker', 'yuan_shao', 'attacker', { enemyGeneralId: 'bfe3_71', from: 'city_xuchang', troops: 30000, route: [p('开封', 34.8, 114.31, land())] }),
    // ── 第 36B 棒 ──
    B('evt_0811', '36B', 'cao_d_caocao', 'attacker', 'yuan_shao', 'attacker', { enemyGeneralId: 'bfe3_71', from: 'city_xuchang', troops: 20000, route: [p('新郑', 34.4, 113.74), p('开封', 34.8, 114.31, land('新郑')), p('朝歌', 35.6, 114.18), p('濮阳', 35.7621, 115.0291, land('朝歌'))], finalLeg: land() }),
    B('evt_0812', '36B', 'bozhou_d_yujin', 'defender', 'shu', 'attacker', { enemyGeneralId: 'shu_liubei', from: 'city_xuchang', troops: 6000 }),
    B('evt_0814', '36B', 'cao_d_caocao', 'attacker', 'yuan_shao', 'attacker', { enemyGeneralId: 'yuan_shao_gen_238', from: 'city_bianliang', city: at('city_anyang', 'yuan_shao', 'caowei'), troops: 20000, route: [p('朝歌', 35.6, 114.18, land())] }),
    B('evt_0815', '36B', 'cao_d_caocao', 'attacker', 'yuan_shao', 'attacker', { enemyGeneralId: 'yuan_shao_gen_241', from: 'city_anyang', city: at('city_qingchi', 'yuan_shao', 'caowei'), troops: 20000, route: [p('平原城', 37.16, 116.43, land())] }),
    B('evt_0816', '36B', 'cao_d_caocao', 'attacker', 'yuan_shao', 'attacker', { enemyGeneralId: 'yuan_shao_gen_242', from: 'city_qingchi', city: at('city_shangdang', 'yuan_shao', 'caowei'), troops: 20000, route: [p('安阳', 36.1, 114.39, land('蓨城', '平原城', '聊城', '大名')), p('邯郸', 36.61, 114.49, land())] }),
    B('evt_0817', '36B', 'cao_d_caocao', 'attacker', 'wuhuan', 'attacker', { enemyGeneralId: 'wuhuan_tadun', from: 'city_shangdang', city: at('bf_bailangshan', 'wuhuan', 'caowei'), troops: 8000, route: [p('安阳', 36.1, 114.39, land()), p('无终', 39.95, 117.4, land()), p('卢龙塞', 40.42, 118.35, land())] }),
    B('evt_0818', '36B', 'jiujiang_zhouyu', 'attacker', 'jingzhou', 'attacker', { enemyGeneralId: 'bfe_cb_jingzhou_1', from: 'city_chaisang', city: at('city_wuchang', 'jingzhou', 'sunwu_d'), troops: 25000, route: [p('樊口', 30.4, 114.88)], finalLeg: land('蕲春', '樊口') }), // 2026-11-21：from 姑苏→柴桑（水师出发港；去姑孰防东折回头）
    B('evt_0819', '36B', 'cao_d_caocao', 'attacker', 'shu', 'attacker', { enemyGeneralId: 'shu_liubei', from: 'city_xiangyang', troops: 5000, route: [p('郊郢', 31.16, 112.58)], finalLeg: land('郊郢') }),
    B('evt_0820', '36B', 'cao_d_caocao', 'defender', 'sunwu_d', 'attacker', { enemyGeneralId: 'jiujiang_zhouyu', from: 'city_dangyang', troops: 30000, route: [p('江陵', 30.35, 112.18, land())], finalLeg: land() }),
    B('evt_0821', '36B', 'caoren', 'defender', 'sunwu_d', 'attacker', { enemyGeneralId: 'jiujiang_zhouyu', from: 'city_ying', city: at('city_ying', 'caowei', 'sunwu_d'), troops: 30000 }),
    // ── 第 36C 棒 ──
    B('evt_0822', '36C', 'cao_d_caocao', 'attacker', 'shu', 'attacker', { enemyGeneralId: 'cangsong_machao', from: 'city_xuchang', city: at('city_tongguan', 'xiliangjun', 'caowei'), troops: 30000, route: [p('洛阳', 34.62, 112.45, land()), p('渑池', 34.76, 111.76, land()), p('函谷关', 34.615131, 110.915222, land())], finalLeg: land() }),
    B('evt_0823', '36C', 'shu_liubei', 'attacker', 'han_d', 'attacker', { enemyGeneralId: 'baishui_yanghuai', from: 'city_baishuiguan', city: at('city_mianyang', 'han_d', 'shu'), troops: 30000, finalLeg: land() }), // UU12 BB第3幕：剑门唐置；葭萌库无→白水关
    B('evt_0825', '36C', 'shu_liubei', 'attacker', 'han_d', 'attacker', { enemyGeneralId: 'han_d_gen_248', from: 'city_mianyang', city: at('city_chengdu', 'han_d', 'shu'), troops: 30000, route: [p('涪城', 31.482545, 104.718933)], finalLeg: land() }), // 待查史书出发地
    B('evt_0826', '36C', 'cao_d_caocao', 'attacker', 'hanning', 'attacker', { enemyGeneralId: 'hanning_gen_250', from: 'city_changan', city: at('city_lueyang', 'hanning', 'caowei'), troops: 30000, route: [p('大散关', 34.28, 106.95, land()), p('河池', 33.8, 106.06, land())] }),
    B('evt_0827', '36C', 'lu_zhangliao', 'defender', 'sunwu_d', 'defender', { enemyGeneralId: 'wuwu_d_lvmeng', from: 'city_hefei', troops: 7000, finalLeg: land() }),
    B('evt_0831', '36C', 'bfe_zhanghe', 'defender', 'shu', 'attacker', { enemyGeneralId: 'shu_liubei', from: 'city_hanzhong', city: at('city_hanzhong', 'caowei', 'shu'), troops: 20000, route: [p('南郑', 33.07, 107.02, land())] }),
    // 2026-11-26 BB/CC：三国志曹仁传「仁屯樊」；襄樊双城挂襄阳（樊城一带），守城就地豁免
    B('evt_0832', '36C', 'caoren', 'defender', 'shu', 'attacker', { enemyGeneralId: 'chu_guanyu', from: 'city_xiangyang', troops: 30000, route: [p('当阳', 30.82, 111.79, land())], finalLeg: land('郊郢') }),
    B('evt_0834', '36C', 'caowei_gen_254', 'attacker', 'shu', 'attacker', { enemyGeneralId: 'shu_gen_255', from: 'city_nanyang', city: at('city_shangyong', 'shu', 'caowei'), troops: 10000, route: [p('房陵', 32.043007, 110.692749, land()), p('竹山', 32.349768, 109.885254, land())] }),
    // ── 第 37A 棒 ──
    B('evt_0836', '37A', 'yidou_luxun', 'attacker', 'shu', 'attacker', { enemyGeneralId: 'shu_liubei', from: 'city_ying', city: at('city_yiling', 'shu', 'sunwu_d'), troops: 30000, finalLeg: land() }),
    B('evt_0837', '37A', 'caowei_gen_261', 'attacker', 'sunwu_d', 'defender', { enemyGeneralId: 'sunwu_d_gen_256', from: 'city_luoyang', city: at('city_ying', 'sunwu_d', 'sunwu_d'), troops: 30000, route: [p('宛城', 32.955682, 112.516479, land()), p('襄阳', 32.01, 112.12, land())], finalLeg: land() }),
    B('evt_0839', '37A', 'huizhou_zhugeliang', 'attacker', 'sou', 'attacker', { enemyGeneralId: 'sou_gaodingyuan', from: 'city_chengdu', city: at('city_tuodongcheng', 'sou', 'shu'), troops: 20000, route: [p('严道', 30.000133, 102.972107)] }),
    B('evt_0840', '37A', 'sima_d_simayi', 'defender', 'sunwu_d', 'defender', { enemyGeneralId: 'sunwu_d_gen_263', relief: true, from: 'city_luoyang', city: at('city_wuchang', 'sunwu_d', 'sunwu_d'), troops: 20000, route: [p('广成关', 34.139089, 112.887268), p('昆阳', 33.22, 113.22), p('宛城', 32.955682, 112.516479, land('广成关', '昆阳')), p('新野', 32.52, 112.36)], finalLeg: land('新野') }),
    B('evt_0841', '37A', 'sima_d_simayi', 'attacker', 'shu', 'attacker', { enemyGeneralId: 'shu_mengda', from: 'city_nanyang', city: at('city_shangyong', 'shu', 'caowei'), troops: 15000, route: [p('武当', 32.5417, 111.5133, land()), p('郧阳', 32.8127, 110.8122, land())] }), // 待查史书出发地
    B('evt_0842', '37A', 'bfe_zhanghe', 'attacker', 'shu', 'attacker', { enemyGeneralId: 'jingmen_zhaoyun', from: 'city_changan', city: at('city_longcheng', 'shu', 'caowei'), troops: 30000, route: [p('岐山', 34.506539, 107.487488, land()), p('汧源', 34.89, 106.86, land())], finalLeg: land() }),
    // 🔴 [2026-11-27 UU27] BB：删柴桑／皖口（吴军内线）；弋阳→潜山
    B('evt_0843', '37A', 'huang_d_sunshuao', 'defender', 'sunwu_d', 'attacker', { enemyGeneralId: 'yidou_luxun', from: 'city_huangchuan', troops: 30000, route: [p('潜山', 30.616642, 116.485291, land())] }),
    B('evt_0844', '37A', 'caowei_gen_272', 'defender', 'shu', 'attacker', { enemyGeneralId: 'huizhou_zhugeliang', from: 'city_changan', city: at('city_ganquanyi', 'caowei', 'shu'), troops: 20000, route: [p('略阳', 33.33, 106.15, land()), p('上禄', 33.86, 105.3, land())], finalLeg: land() }),
    B('evt_0845', '37A', 'caowei_gen_272', 'defender', 'shu', 'attacker', { enemyGeneralId: 'shu_gen_273', from: 'city_changan', troops: 15000, route: [p('略阳', 33.33, 106.15, land()), p('武都', 33.4293, 105.1419, land()), p('上禄', 33.86, 105.3), p('天水', 34.58, 105.73, land('上禄'))], finalLeg: land() }),
    B('evt_0846', '37A', 'sima_d_simayi', 'defender', 'shu', 'attacker', { enemyGeneralId: 'huizhou_zhugeliang', from: 'city_changan', city: at('city_tianshui', 'caowei', 'caowei'), troops: 20000, route: [p('略阳', 33.33, 106.15, land()), p('武都', 33.4293, 105.1419, land()), p('上禄', 33.86, 105.3, land())] }),
    B('evt_0848', '37A', 'guzhu_tianyu', 'defender', 'xianbei', 'defender', { enemyGeneralId: 'bfe3_74', from: 'city_macheng', city: at('city_macheng', 'caowei', 'caowei'), troops: 5000 }),
    // ── 第 37B 棒 ──
    B('evt_0850', '37B', 'caowei_gen_18', 'defender', 'gongsun_d', 'attacker', { enemyGeneralId: 'bfe_cb_gongsun_d_1', from: 'city_beijing', troops: 20000, route: [p('无终', 39.95, 117.4, land()), p('徒河', 41.12, 121.14, land('山海关', '宁远城'))] }),
    B('evt_0852', '37B', 'sima_d_simayi', 'attacker', 'gongsun_d', 'attacker', { enemyGeneralId: 'bfe_cb_gongsun_d_1', from: 'city_luoyang', city: at('city_liaoyang', 'gongsun_d', 'caowei'), troops: 30000, route: [p('安阳', 36.1, 114.39, land('虎牢关', '获嘉', '朝歌')), p('邯郸', 36.61, 114.49), p('北京', 39.9, 116.41, land('邯郸', '邢台', '房子', '真定', '中山', '保定', '范阳')), p('无终', 39.95, 117.4), p('徒河', 41.12, 121.14)], finalLeg: land('山海关', '宁远城', '徒河', '安市城') }),
    B('evt_0855', '37B', 'sima_d_simayi', 'defender', 'sunwu_d', 'defender', { enemyGeneralId: 'sunwu_d_gen_270', from: 'city_luoyang', city: at('city_xiangyang', 'caowei', 'caowei'), troops: 20000, route: [p('宛城', 32.955682, 112.516479, land()), p('新野', 32.52, 112.36, land())], finalLeg: land() }),   // 2026-11-17 主人令「挪到樊城」：司马懿亲救的是樊城（晋书·宣帝纪：经宛、邓），芍陂是王凌那一路 // 待查史书出发地
    B('evt_0856', '37B', 'caowei_shouling', 'defender', 'gaogouli', 'attacker', { enemyGeneralId: 'gaogouli_gen_284', from: 'city_longwan', city: at('city_longwan', 'caowei', 'caowei'), troops: 6000 }),
    B('evt_0858', '37B', 'bfe3_76', 'attacker', 'shu', 'defender', { enemyGeneralId: 'yangzhou_wangping', from: 'city_changan', city: at('bf_yangxian', 'shu', 'shu'), troops: 30000, route: [p('傥谷', 33.82, 107.68, land())], finalLeg: land() }),
    B('evt_0859', '37B', 'caowei_gen_18', 'attacker', 'gaogouli', 'attacker', { city: at('city_tongjiajiang', 'gaogouli', 'caowei'), enemyGeneralId: 'gaogouli_gen_284', from: 'city_liaoyang', troops: 10000, route: [p('沈阳', 41.80203, 123.43689, land())], finalLeg: land('赫图阿拉') }),
    B('evt_0860', '37B', 'caowei_gen_18', 'attacker', 'gaogouli', 'attacker', { enemyGeneralId: 'gaogouli_gen_284', from: 'city_tongjiajiang', city: at('city_guoneicheng', 'gaogouli', 'gaogouli'), troops: 10000, finalLeg: land() }),
    B('evt_0861', '37B', 'caowei_gen_272', 'defender', 'shu', 'attacker', { enemyGeneralId: 'qingqiang_jiangwei', from: 'city_changan', troops: 10000, route: [p('天水', 34.58, 105.73, land('汧源', '陇城')), p('狄道', 35.37, 103.86, land('襄武'))], finalLeg: land() }),
    // 2026-11-26：郭淮本军未动、只添副将邓艾 → 自上一战场（洮西）出发
    B('evt_0863', '37B', 'wudu_dengai', 'attacker', 'shu', 'attacker', { enemyGeneralId: 'qingqiang_jiangwei', from: 'city_tianshui', city: at('city_longxi', 'shu', 'caowei'), troops: 20000, fromPrevField: true, route: [p('襄武', 35.032229, 104.587097, land())] }),
    // ── 第 38 棒 ──
    B('evt_0875', '38', 'bfe3_77', 'defender', 'sashan', 'attacker', { enemyGeneralId: 'aba_shapuer', from: 'city_antiejiya', city: at('city_aidesa', 'luoma_diguo', 'luoma_diguo'), troops: 20000, finalLeg: land() }),
    B('evt_0876', '38', 'paermila_gen_296', 'attacker', 'sashan', 'attacker', { enemyGeneralId: 'aba_shapuer', from: 'city_tademoer', troops: 12000 }), // 2026-12-18 CC：奥登纳图斯领帕尔米拉本国军，挂帕尔米拉旗
    // ── 第 39A 棒 ──
    B('evt_0881', '39A', 'luoma_diguo_gen_298', 'defender', 'goths_migration', 'attacker', { enemyGeneralId: 'goths_migration_gen_297', from: 'city_yadian', city: at('city_yadian', 'luoma_diguo', 'luoma_diguo'), troops: 2000 }),
    B('evt_0882', '39A', 'bfe3_79', 'attacker', 'alamanni', 'attacker', { enemyGeneralId: 'alamanni_shouling', from: 'city_milan', troops: 20000, route: [p('布里克西亚', 45.54, 10.22, land())] }),
    B('evt_0883', '39A', 'bfe3_79', 'attacker', 'goths_migration', 'attacker', { enemyGeneralId: 'goths_migration_shouling', from: 'city_verona', troops: 20000, route: [p('阿奎莱亚', 45.77, 13.37, land('威尼斯')), p('西尔米乌姆', 44.97, 19.61, land('埃莫纳', '格拉代茨', '锡盖特瓦尔', '奥西耶克')), p('贝尔格莱德', 44.78, 20.45)], finalLeg: land('贝尔格莱德', '克鲁舍瓦茨') }),
    // 2026-11-26 BB续行72：史无明文挂罗马
    // 2026-11-26 BB续行72：史无明文 · 罗马
    // 2026-11-26 UU第10轮：奥勒良自多瑙称帝南下，出发点改西尔米乌姆（原罗马→贝尔格莱德回头）
    B('evt_0885', '39A', 'bfe3_79', 'attacker', 'juthungi', 'attacker', { enemyGeneralId: 'juthungi_shouling', from: 'city_sirmium', troops: 20000, route: [p('阿奎莱亚', 45.77, 13.37, land('克鲁舍瓦茨', '萨拉热窝', '格拉代茨', '埃莫纳')), p('拉文纳', 44.41, 12.2), p('米兰', 45.46, 9.19, land())] }),
    // ── 第 39B 棒 ──
    // 2026-11-26 UU第10轮：法诺后东征，出发点改西尔米乌姆（原安条克却途经西尔米乌姆＝回头）
    // 🔴 [2026-11-27 UU27] 清拜占庭站西巴尔干串路 hops；末段保留阿帕梅亚
    B('evt_0886', '39B', 'bfe3_79', 'attacker', 'paermila', 'attacker', { enemyGeneralId: 'paermila_gen_301', from: 'city_sirmium', city: at('city_emesa', 'paermila', 'luoma_diguo'), troops: 30000, route: [p('罗马', 41.9, 12.49, land()), p('萨洛纳', 43.54, 16.48, land()), p('斯科普里', 41.99, 21.43, land()), p('特洛伊', 39.9575, 26.2389, land()), p('拜占庭', 41.01, 28.97, land())], finalLeg: land('安提俄基亚', '阿帕梅亚') }),
    B('evt_0888', '39B', 'bfe3_79', 'attacker', 'paermila', 'attacker', { enemyGeneralId: 'paermila_gen_302', from: 'city_emesa', city: at('city_yalishanda', 'paermila', 'luoma_diguo'), troops: 20000, route: [p('大马士革', 33.5131, 36.3094, land()), p('加沙', 31.5017, 34.4668, land('阿卡', '卡昆')), p('佩鲁西姆', 31.04, 32.55, land('阿里什'))], finalLeg: land('阿瓦里斯', '曼苏拉') }),
    // ── 第 39C 棒 ──
    // 2026-11-26 BB续行72：史无明文 · 罗马
    B('evt_0889', '39C', 'bfe3_79', 'attacker', 'gallic_empire', 'attacker', { enemyGeneralId: 'bfe_cb_gallic_empire_1', from: 'city_luoma', city: at('city_lansi', 'gallic_empire', 'luoma_diguo'), troops: 30000, route: [p('特洛伊', 39.9575, 26.2389, land()), p('安菲波利斯', 40.82, 23.85, land()), p('萨洛纳', 43.54, 16.48, land()), p('维罗纳', 45.43, 10.99, land())], finalLeg: land('朗格勒', '讷沙托', '南锡') }), // 🔴 [2026-11-27 UU26] BB远程途经
    // ── 第 40A 棒 ──
    B('evt_0893', '40A', 'dongjin_gen_19', 'attacker', 'xianbei', 'attacker', { enemyGeneralId: 'xianbei_gen_307', from: 'city_luoyang', city: at('city_wuwei', 'xianbei', 'dongjin'), troops: 3500, route: [p('潼关', 34.54, 110.29), p('长安', 34.27, 108.93, land('渑池', '函谷关', '潼关', '渭南')), p('安定', 35.327451, 107.358398), p('皋兰', 36.062422, 103.765869, land('奉天', '新平', '安定', '萧关', '威戎', '祖厉'))], finalLeg: land('令居', '赤乌堡') }),
    B('evt_0894', '40A', 'dongjin_gen_314', 'attacker', 'sunwu_d', 'attacker', { enemyGeneralId: 'sunwu_d_gen_317', from: 'city_chengdu', city: at('city_nanjing', 'sunwu_d', 'dongjin'), troops: 30000, route: [p('白帝城', 31.043, 109.57, land('梓州', '钓鱼城', '重庆', '涪陵', '南浦')), p('夷陵', 30.7, 111.28), p('江陵', 30.35, 112.18, land('归州', '夷陵')), p('武昌', 30.53, 114.32, land('监利', '巴陵')), p('姑孰', 31.55, 118.47)], finalLeg: land('樊口', '蕲春', '潜山', '庐江', '濡须口', '姑孰') }),
    B('evt_0907', '40A', 'dongjin_gen_321', 'defender', 'qiwanyian_jun', 'attacker', { city: at('city_binzhou2', 'dongjin', 'qiwanyian_jun'), enemyGeneralId: 'qiwanyian_jun_gen_320', from: 'city_changan', troops: 30000, loserTroops: 5000, route: [p('奉天', 34.53, 108.24, land())], finalLeg: land() }),
    B('evt_0909', '40A', 'dongjin_gen_324', 'attacker', 'qiwanyian_jun', 'attacker', { enemyGeneralId: 'qiwanyian_jun_gen_320', from: 'city_luoyang', city: at('city_qishan', 'qiwanyian_jun', 'dongjin'), troops: 20000, route: [p('潼关', 34.54, 110.29), p('长安', 34.27, 108.93, land('潼关', '渭南'))] }),
    B('evt_0911', '40A', 'dongjin_gen_325', 'attacker', 'zhaowang_lun', 'attacker', { enemyGeneralId: 'zhaowang_lun_gen_326', from: 'city_anyang', troops: 30000, route: [p('朝歌', 35.6, 114.18, land()), p('获嘉', 35.26, 113.66, land())] }),
    B('evt_0914', '40A', 'dongjin_gen_328', 'defender', 'chengdu_ying', 'defender', { enemyGeneralId: 'chengdu_ying_gen_327', from: 'city_luoyang', city: at('city_luoyang', 'dongjin', 'dongjin'), troops: 20000, finalLeg: land() }),
    B('evt_0916', '40A', 'bfe_cb_dongjin_2', 'attacker', 'chengdu_ying', 'defender', { enemyGeneralId: 'chengdu_ying_gen_330', from: 'city_luoyang', troops: 30000, route: [p('虎牢关', 34.81, 113.17), p('获嘉', 35.26, 113.66), p('朝歌', 35.6, 114.18, land('虎牢关', '获嘉'))] }),
    B('evt_0917', '40A', 'dongjin_gen_331', 'attacker', 'han_zhao', 'defender', { enemyGeneralId: 'yao_liuyuan', from: 'city_taiyuan', city: at('city_lishi', 'han_zhao', 'han_zhao'), troops: 30000, finalLeg: land() }),
    B('evt_0919', '40A', 'dongjin_gen_332', 'attacker', 'hejian_yong', 'attacker', { enemyGeneralId: 'hejian_yong_gen_333', from: 'city_luoyang', city: at('city_changan', 'hejian_yong', 'dongjin'), troops: 20000, route: [p('渑池', 34.76, 111.76), p('函谷关', 34.615131, 110.915222, land('渑池')), p('潼关', 34.54, 110.29), p('渭南', 34.5, 109.51)], finalLeg: land('潼关', '渭南') }), // 🔴 [2026-11-27 UU28] BB：河间王据长安，东海王越迎驾
    // ── 第 40B 棒 ──
    // 2026-11-26 BB 规矩8：史无明文；307 年无后赵本方已显据点 → 报缺，暂不改 from
    B('evt_0920', '40B', 'dongjin_gen_331', 'defender', 'hou_zhao', 'attacker', { enemyGeneralId: 'cai_lishuo', from: 'city_anyang', city: at('city_anyang', 'dongjin', 'dongjin'), troops: 20000 }),
    // 2026-11-26 BB续行72：史无明文挂襄国
    // 2026-11-26 BB续行72：史无明文 · 襄国
    B('evt_0923', '40B', 'dongjin_gen_334', 'defender', 'hou_zhao', 'attacker', { enemyGeneralId: 'cai_lishuo', from: 'city_huojia', city: at('city_huojia', 'dongjin', 'han_zhao'), troops: 20000 }),
    B('evt_0924', '40B', 'bfe_wangyan', 'defender', 'hou_zhao', 'attacker', { enemyGeneralId: 'cai_lishuo', from: 'city_luoyang', troops: 20000, route: [p('开封', 34.8, 114.31, land()), p('雍丘', 34.55, 114.78), p('商丘', 34.41, 115.66)] }),
    B('evt_0925', '40B', 'dongjin_simachi', 'defender', 'han_zhao', 'attacker', { enemyGeneralId: 'han_zhao_liuyao', from: 'city_luoyang', city: at('city_luoyang', 'dongjin', 'han_zhao'), troops: 27000 }),
    // 2026-11-26 BB续行72：史无明文挂长安
    // 2026-11-26 BB续行72：史无明文 · 长安
    B('evt_0929', '40B', 'dongjin_gen_335', 'defender', 'han_zhao', 'attacker', { enemyGeneralId: 'han_zhao_liuyao', from: 'city_changan', city: at('city_jinsuoguan', 'dongjin', 'han_zhao'), troops: 18000 }),
    B('evt_0930', '40B', 'bfe_cb_dongjin_4', 'defender', 'han_zhao', 'attacker', { enemyGeneralId: 'han_zhao_liuyao', from: 'city_changan', city: at('city_changan', 'dongjin', 'han_zhao'), troops: 20000 }),
    B('evt_0931', '40B', 'yuzhou_zuti', 'attacker', 'fanya_jun', 'attacker', { enemyGeneralId: 'fanya_jun_gen_337', from: 'city_huaiyin', city: at('city_qiaojun', 'fanya_jun', 'dongjin'), troops: 2500, route: [p('彭城', 34.27, 117.18, land()), p('符离', 33.65, 116.97)], finalLeg: land('符离', '蒙城') }),
    B('evt_0932', '40B', 'han_zhao_liuyao', 'attacker', 'jinzhun_jun', 'attacker', { enemyGeneralId: 'jinzhun_jun_gen_338', from: 'city_changan', city: at('city_linfen', 'jinzhun_jun', 'han_zhao'), troops: 30000, route: [p('渭南', 34.5, 109.51), p('潼关', 34.54, 110.29, land('渭南')), p('安邑', 35.15, 111), p('曲沃', 35.631, 111.474, land('安邑'))], finalLeg: land() }),
    // ── 第 40C 棒 ──
    B('evt_0933', '40C', 'yuzhou_zuti', 'attacker', 'hou_zhao', 'defender', { enemyGeneralId: 'shizhao_d_shihu', from: 'city_qiaojun', city: at('city_bianliang', 'hou_zhao', 'hou_zhao'), troops: 30000, finalLeg: land() }),
    B('evt_0934', '40C', 'yuzhou_zuti', 'attacker', 'hou_zhao', 'attacker', { enemyGeneralId: 'bfe_taobao', from: 'city_qiaojun', city: at('city_yongqiu', 'hou_zhao', 'dongjin'), troops: 5000, route: [p('开封', 34.8, 114.31, land())], finalLeg: land() }),
    B('evt_0935', '40C', 'dongjin_gen_339', 'defender', 'hou_zhao', 'attacker', { enemyGeneralId: 'shizhao_d_shihu', from: 'city_wudingzhou', city: at('city_wudingzhou', 'dongjin', 'hou_zhao'), troops: 20000 }),
    // 2026-11-26 BB续行72：史无明文 · 襄国
    B('evt_0937', '40C', 'bfe_cb_dongjin_5', 'defender', 'hou_zhao', 'attacker', { enemyGeneralId: 'shizhao_d_shihu', from: 'city_linzi', city: at('city_linzi', 'dongjin', 'hou_zhao'), troops: 30000 }),
    B('evt_0940', '40C', 'dongjin_gen_342', 'defender', 'hou_zhao', 'defender', { enemyGeneralId: 'hou_zhao_gen_341', from: 'city_shouxian', city: at('city_shouxian', 'dongjin', 'dongjin'), troops: 5000 }),
    B('evt_0943', '40C', 'cai_lishuo', 'attacker', 'han_zhao', 'attacker', { enemyGeneralId: 'han_zhao_liuyao', from: 'city_xingtai', city: at('city_luoyang', 'han_zhao', 'hou_zhao'), troops: 30000, route: [p('安阳', 36.1, 114.39, land('邯郸')), p('虎牢关', 34.81, 113.17, land())], finalLeg: land() }), // 🔴 [2026-11-27 UU28] BB：前赵刘曜守，石勒擒之
    B('evt_0944', '40C', 'shizhao_d_shihu', 'attacker', 'han_zhao', 'attacker', { enemyGeneralId: 'han_zhao_gen_343', from: 'city_xingtai', city: at('city_tianshui', 'han_zhao', 'hou_zhao'), troops: 20000, route: [p('安阳', 36.1, 114.39), p('洛阳', 34.62, 112.45, land('邯郸', '安阳', '朝歌', '获嘉', '虎牢关')), p('潼关', 34.54, 110.29, land('渑池', '函谷关')), p('长安', 34.27, 108.93, land('渭南')), p('陇城', 35.03, 105.91)], finalLeg: land('陇城') }),
    // 2026-11-26 BB续行72：史无明文挂邺
    // 2026-11-26 BB续行72：史无明文 · 邺
    B('evt_0948', '40C', 'shizhao_d_shihu', 'attacker', 'shilang_jun', 'attacker', { enemyGeneralId: 'shilang_jun_gen_344', from: 'city_anyang', city: at('city_luoyang', 'shilang_jun', 'hou_zhao'), troops: 30000, route: [p('长安', 34.27, 108.93, land('陇城', '汧源', '岐山')), p('潼关', 34.54, 110.29)], finalLeg: land('渑池') }), // 🔴 [2026-11-27 UU28] BB：石朗据洛叛，石勒平之
    // ── 第 41 棒 ──
    B('evt_0949', '41', 'yingzhou_ying_d_muronghuang', 'defender', 'xianbei', 'defender', { enemyGeneralId: 'xianbei_gen_345', from: 'city_chaoyang', city: at('city_chaoyang', 'murong', 'murong'), troops: 15000 }),
    B('evt_0951', '41', 'yingzhou_ying_d_muronghuang', 'attacker', 'murong_ren', 'attacker', { enemyGeneralId: 'murong_ren_gen_346', from: 'city_jicheng', city: at('city_pingguo', 'murong_ren', 'murong'), troops: 6000, route: [p('徒河', 41.12, 121.14, land()), p('安市城', 40.8, 122.75, land())], finalLeg: land() }), // 🔴 [2026-11-27 UU28] BB：慕容仁据平郭，慕容皝讨平
    B('evt_0953', '41', 'yingzhou_ying_d_muronghuang', 'defender', 'hou_zhao', 'defender', { enemyGeneralId: 'shizhao_d_shihu', city: at('city_jicheng', 'murong', 'murong'), troops: 10000  }), // 待查史书出发地
    // 2026-11-26 BB续行72：丸都→棘城
    B('evt_0957', '41', 'yingzhou_ying_d_muronghuang', 'attacker', 'gaogouli', 'attacker', { enemyGeneralId: 'bfe_cb_gaogouli_1', from: 'city_jicheng', city: at('city_guoneicheng', 'gaogouli', 'gaogouli'), troops: 30000, route: [p('棘城', 41.58, 121.055), p('襄平', 41.27, 123.17, land('棘城', '徒河', '安市城'))], finalLeg: land() }), // 待查史书出发地
    B('evt_0967', '41', 'murong_murongke', 'attacker', 'ranwei_d', 'attacker', { city: at('city_zhongshan', 'ranwei_d', 'murong'), enemyGeneralId: 'ranwei_d_ranmin', from: 'city_beijing', troops: 20000, route: [p('保定', 38.87, 115.48)] }), // 2026-12-18 CC：补战后当场换旗
    // 2026-11-26 BB续行72：广固→蓟
    B('evt_0970', '41', 'murong_murongke', 'attacker', 'duanqi', 'attacker', { enemyGeneralId: 'bfe_cb_xianbei_2', from: 'city_beijing', city: at('city_linzi', 'duanqi', 'murong'), troops: 20000, route: [p('邯郸', 36.61, 114.49), p('聊城', 36.4322, 115.9552, land()), p('历下', 36.67, 117, land('平原城'))] }), // 待查史书出发地
    // ── 第 42A 棒 ──
    // ── 第 42B 棒 ──
    // ── 第 42C 棒 ──
    B('evt_0982', '42C', 'fushi_wangmeng', 'attacker', 'fuliu_jun', 'attacker', { enemyGeneralId: 'fuliu_jun_gen_354', from: 'city_changan', city: at('city_tongguan', 'fuliu_jun', 'fushi'), troops: 20000, route: [p('潼关', 34.54, 110.29, land('渭南'))] }), // 🔴 [2026-11-27 UU28] BB：苻柳等叛据蒲坂，前秦讨平
    B('evt_0984', '42C', 'danyang_huanwen', 'attacker', 'murong', 'defender', { enemyGeneralId: 'dingzhou_d_murongchui', from: 'city_jiuzi', troops: 30000, route: [p('朝歌', 35.6, 114.18, land())] }),
    // 2026-11-27 AA代DD：删前场桓温残留途经「朝歌」（消 detourOver2x）
    B('evt_0985', '42C', 'fushi_wangmeng', 'attacker', 'murong', 'attacker', { enemyGeneralId: 'bfe3_87', from: 'city_changan', city: at('city_shangdang', 'murong', 'fushi'), troops: 30000, finalLeg: land() }),
    B('evt_0988', '42C', 'dongjin_gen_355', 'defender', 'fushi', 'attacker', { enemyGeneralId: 'fushi_shouling', from: 'city_jianmenguan', city: at('city_jianmenguan', 'dongjin', 'fushi'), troops: 30000, loserTroops: 5000, finalLeg: land() }),
    B('evt_0991', '42C', 'fushi_gen_356', 'attacker', 'qianliang', 'attacker', { enemyGeneralId: 'qianliang_gen_357', from: 'city_changan', city: at('city_wuwei', 'qianliang', 'fushi'), troops: 30000, route: [p('天水', 34.58, 105.73, land('岐山', '汧源', '陇城')), p('狄道', 35.37, 103.86), p('枹罕', 35.6, 103.21, land('襄武', '狄道')), p('皋兰', 36.062422, 103.765869)], finalLeg: land() }),
    B('evt_0994', '42C', 'dongjin_gen_359', 'defender', 'fushi', 'attacker', { enemyGeneralId: 'bfe_cb_fushi_2', from: 'city_xiangyang', city: at('city_xiangyang', 'dongjin', 'fushi'), troops: 30000 }),
    B('evt_0998', '42C', 'zhong_xiexuan', 'defender', 'fushi', 'defender', { enemyGeneralId: 'bfe3_88', from: 'city_yangzhou', city: at('city_shouxian', 'fushi', 'dongjin'), troops: 30000, route: [p('淮安', 33.5, 119.13, land())], finalLeg: land() }),
    B('evt_0999', '42C', 'dingzhou_d_murongchui', 'attacker', 'fushi', 'attacker', { enemyGeneralId: 'bfe_cb_fushi_2', from: 'city_bianliang', city: at('city_anyang', 'fushi', 'murong'), troops: 30000, route: [p('朝歌', 35.6, 114.18, land())], finalLeg: land() }),
    B('evt_1000', '42C', 'murong_gen_360', 'attacker', 'fushi', 'attacker', { enemyGeneralId: 'fushi_gen_361', from: 'city_tongguan', city: at('city_changan', 'fushi', 'murong'), troops: 20000, finalLeg: land('渭南') }),
    B('evt_1001', '42C', 'xiongding_murongyong', 'attacker', 'fushi', 'attacker', { city: at('city_linfen', 'fushi', 'murong'), enemyGeneralId: 'bfe_cb_fushi_2', from: 'city_tongguan', troops: 20000, route: [p('安邑', 35.15, 111, land()), p('曲沃', 35.631, 111.474)], finalLeg: land('曲沃') }), // 2026-12-18 CC：补战后当场换旗
    B('evt_1004', '42C', 'beidi_yaochang', 'attacker', 'fushi', 'attacker', { enemyGeneralId: 'bfe_cb_fushi_4', from: 'city_changan', troops: 30000, route: [p('新平', 35.03, 108.08, land())] }),
    B('evt_1007', '42C', 'dingzhou_d_murongchui', 'attacker', 'zhaiwei', 'attacker', { enemyGeneralId: 'zhaiwei_gen_363', from: 'city_zhongshan', city: at('city_zhaoge', 'zhaiwei', 'murong'), troops: 20000, route: [p('邯郸', 36.61, 114.49, land('房子', '邢台')), p('安阳', 36.1, 114.39, land())] }),
    B('evt_1010', '42C', 'tuoba_tuobagui', 'attacker', 'murong', 'attacker', { enemyGeneralId: 'bfe_murongbao', from: 'city_chilechuan', troops: 20000, route: [p('盛乐', 40.38, 111.82, land())], finalLeg: land() }),
    // ── 第 43 棒 ──
    B('evt_1005', '43', 'tuoba_tuobagui', 'attacker', 'gaoche', 'attacker', { enemyGeneralId: 'gaoche_shouling', from: 'city_shengle', troops: 20000, route: [p('君子津', 40.2732, 111.1404, land()), p('九原', 40.591029, 110.044556), p('河套', 40.442769, 109.333191, land('九原')), p('延恩', 39.620517, 108.852539)] }),
    B('evt_1006', '43', 'tuoba_tuobagui', 'attacker', 'helian', 'attacker', { enemyGeneralId: 'helian_gen_364', from: 'city_changze', city: at('bf_yunzhongcheng', 'helian', 'tuoba'), troops: 5500, route: [p('延恩', 39.620517, 108.852539), p('九原', 40.591029, 110.044556), p('归化城', 40.84, 111.68, land('延恩', '河套', '九原'))], finalLeg: land() }),
    B('evt_1011', '43', 'tuoba_tuobagui', 'attacker', 'murong', 'attacker', { enemyGeneralId: 'murong_gen_365', from: 'city_shengle', city: at('city_taiyuan', 'murong', 'tuoba'), troops: 30000, route: [p('大同', 40.08, 113.3, land('善无')), p('雁门关', 39.19, 112.87, land('彰国军城'))], finalLeg: land() }),
    B('evt_1012', '43', 'tuoba_tuobagui', 'defender', 'murong', 'defender', { enemyGeneralId: 'bfe_murongbao', from: 'city_taiyuan', troops: 20000, route: [p('盂县', 38.09, 113.41, land()), p('井陉关', 38.02, 114, land())], finalLeg: land() }),
    // ── 第 44 棒 ──
    B('evt_1014', '44', 'dongjin_gen_367', 'defender', 'sunen_jun', 'attacker', { enemyGeneralId: 'sunen_jun_gen_366', from: 'city_kuaiji', city: at('city_kuaiji', 'dongjin', 'sunen_jun'), troops: 30000 }),
    B('evt_1016', '44', 'wang_d_liuyu', 'defender', 'sunen_jun', 'defender', { enemyGeneralId: 'sunen_jun_gen_366', from: 'city_yangzhou', city: at('city_jiaxing', 'dongjin', 'dongjin'), troops: 1500, route: [p('姑苏', 31.3, 120.62, land('延陵')), p('嘉兴', 30.75, 120.76, land())] }),
    // 2026-11-26 BB续行72：覆舟山→京口代理广陵（≈22km）
    B('evt_1019', '44', 'wang_d_liuyu', 'attacker', 'huanchu', 'attacker', { enemyGeneralId: 'huanchu_gen_368', from: 'city_yangzhou', city: at('city_nanjing', 'huanchu', 'dongjin'), troops: 2700, route: [p('姑苏', 31.3, 120.62), p('延陵', 31.78, 119.97), p('广陵', 32.393, 119.42, land('姑苏', '延陵'))], finalLeg: land() }), // 待查史书出发地
    // 2026-11-26 BB续行72：临朐→建康／金陵
    B('evt_1024', '44', 'wang_d_liuyu', 'attacker', 'murong', 'attacker', { enemyGeneralId: 'bfe3_90', from: 'city_nanjing', city: at('city_mulingguan', 'murong', 'dongjin'), troops: 20000, route: [p('广陵', 32.393, 119.42, land()), p('淮安', 33.5, 119.13), p('下邳', 33.888642, 117.877808, land('三阿', '淮安')), p('琅琊', 35.077231, 118.363953)] }), // 待查史书出发地
    B('evt_1025', '44', 'wang_d_liuyu', 'attacker', 'murong', 'attacker', { enemyGeneralId: 'bfe3_90', from: 'city_mulingguan', city: at('city_linzi', 'murong', 'dongjin'), troops: 20000, route: [p('临淄', 36.88, 118.43, land())] }),
    B('evt_1027', '44', 'wang_d_liuyu', 'attacker', 'sunen_jun', 'attacker', { enemyGeneralId: 'sunen_jun_gen_369', from: 'city_linzi', troops: 20000, route: [p('大岘关', 36.275259, 118.660583), p('淮安', 33.5, 119.13), p('广陵', 32.393, 119.42), p('金陵', 32.05, 118.77), p('姑孰', 31.55, 118.47, land('大岘关', '莒城', '琅琊', '郯城', '沭阳', '淮安', '三阿', '广陵', '金陵')), p('柴桑', 29.6802, 115.9964, land('彭泽'))] }),
    B('evt_1028', '44', 'wang_d_liuyu', 'attacker', 'dongjin', 'attacker', { enemyGeneralId: 'dongjin_gen_370', from: 'city_chaisang', city: at('city_ying', 'dongjin', 'dongjin'), troops: 20000, route: [p('武昌', 30.53, 114.32, land('蕲春', '樊口')), p('巴陵', 29.35, 113.13, land())], finalLeg: land('监利') }),
    B('evt_1029', '44', 'dongjin_gen_371', 'attacker', 'qiaoshu', 'attacker', { enemyGeneralId: 'qiaoshu_gen_372', from: 'city_ying', city: at('city_chengdu', 'qiaoshu', 'dongjin'), troops: 20000, loserTroops: 10000, route: [p('夷陵', 30.7, 111.28), p('白帝城', 31.043, 109.57, land('夷陵', '归州')), p('涪陵', 29.7, 107.39), p('重庆', 29.56, 106.58)], finalLeg: land() }),
    B('evt_1031', '44', 'wang_d_liuyu', 'attacker', 'dongjin', 'attacker', { enemyGeneralId: 'dongjin_gen_373', from: 'city_nanjing', city: at('city_ying', 'dongjin', 'dongjin'), troops: 20000, route: [p('巴陵', 29.35, 113.13)], finalLeg: land() }),
    B('evt_1032', '44', 'jinling_tandaoji', 'attacker', 'hou_qin', 'attacker', { enemyGeneralId: 'bfe_cb_hou_qin_1', from: 'city_pengcheng', city: at('city_luoyang', 'hou_qin', 'dongjin'), troops: 20000, route: [p('商丘', 34.41, 115.66), p('许昌', 34.02, 113.85, land('郾城')), p('虎牢关', 34.81, 113.17, land('新郑'))], finalLeg: land() }),
    B('evt_1033', '44', 'wang_d_liuyu', 'attacker', 'hou_qin', 'attacker', { enemyGeneralId: 'bfe_yao_shao', from: 'city_luoyang', city: at('city_tongguan', 'hou_qin', 'dongjin'), troops: 20000, route: [p('渑池', 34.76, 111.76, land()), p('函谷关', 34.615131, 110.915222, land())], finalLeg: land() }),
    B('evt_1034', '44', 'dongjin_gen_375', 'defender', 'helian', 'attacker', { enemyGeneralId: 'helian_helianbobo', from: 'city_changan', city: at('city_changan', 'dongjin', 'helian'), troops: 20000 }),
    B('evt_1038', '44', 'tuoba_gen_376', 'attacker', 'liusong', 'attacker', { enemyGeneralId: 'liusong_gen_377', from: 'city_anyang', city: at('city_zhaoge', 'liusong', 'tuoba'), troops: 20000, route: [p('朝歌', 35.6, 114.18, land())] }),
    B('evt_1039', '44', 'tuoba_gen_376', 'attacker', 'liusong', 'attacker', { enemyGeneralId: 'liusong_gen_378', from: 'city_zhaoge', city: at('city_hulaoguan', 'liusong', 'tuoba'), troops: 20000, finalLeg: land() }),
    // ── 第 45 棒 ──
    B('evt_1040', '45', 'tuoba_gen_22', 'defender', 'rouran', 'defender', { enemyGeneralId: 'yujiulu_yujiulv', from: 'city_datong', troops: 20000, route: [p('善无', 39.998214, 112.420349, land())] }),
    // 2026-11-26 BB续行72：统万→平城／大同
    B('evt_1043', '45', 'tuoba_gen_22', 'attacker', 'helian', 'attacker', { enemyGeneralId: 'helian_gen_379', from: 'city_datong', city: at('city_tongwancheng', 'helian', 'tuoba'), troops: 30000, route: [p('君子津', 40.2732, 111.1404, land()), p('增山', 39.810643, 109.959412), p('榆林', 38.3567, 109.7644, land('增山'))], finalLeg: land() }), // 待查史书出发地
    B('evt_1044', '45', 'tuoba_gen_380', 'attacker', 'helian', 'attacker', { enemyGeneralId: 'helian_gen_379', from: 'city_changan', city: at('city_anding', 'helian', 'tuoba'), troops: 20000, route: [p('奉天', 34.53, 108.24, land()), p('新平', 35.03, 108.08, land())], finalLeg: land() }),
    B('evt_1045', '45', 'tuoba_gen_22', 'attacker', 'rouran', 'attacker', { enemyGeneralId: 'yujiulu_yujiulv', from: 'city_datong', troops: 20000, route: [p('归化城', 40.84, 111.68), p('武川镇', 41.2661, 111.1322, land('归化城')), p('浚稽山', 45.2, 100.8, land())], finalLeg: land('都尉溷河') }),
    B('evt_1046', '45', 'tuoba_gen_380', 'attacker', 'liusong', 'attacker', { enemyGeneralId: 'liusong_gen_381', from: 'city_anyang', city: at('city_luoyang', 'liusong', 'tuoba'), troops: 20000, route: [p('朝歌', 35.6, 114.18), p('获嘉', 35.26, 113.66, land('朝歌')), p('虎牢关', 34.81, 113.17)], finalLeg: land('虎牢关') }),
    B('evt_1047', '45', 'bfe_cb_tuoba_1', 'attacker', 'liusong', 'attacker', { enemyGeneralId: 'jinling_tandaoji', from: 'city_zhaoge', troops: 20000, route: [p('安阳', 36.1, 114.39), p('大名', 36.5138, 115.3043), p('聊城', 36.4322, 115.9552, land('安阳', '大名')), p('平原城', 37.16, 116.43, land())], finalLeg: land() }),
    B('evt_1052', '45', 'tuoba_gen_383', 'attacker', 'beiyan', 'attacker', { enemyGeneralId: 'beiyan_gen_384', from: 'city_datong', city: at('city_chaoyang', 'beiyan', 'tuoba'), troops: 10000, route: [p('居庸关', 40.28, 116.06, land('马城', '宣化')), p('北京', 39.9, 116.41), p('白狼山', 41.4, 119.64, land('马盂山'))], finalLeg: land() }),
    B('evt_1055', '45', 'tuoba_gen_22', 'attacker', 'juqu_d', 'attacker', { enemyGeneralId: 'juqu_d_gen_385', from: 'city_datong', city: at('city_wuwei', 'juqu_d', 'tuoba'), troops: 30000, route: [p('盛乐', 40.38, 111.82), p('统万城', 38.024286, 109.14917, land('增山', '榆林')), p('回乐', 37.998341, 106.295471, land('长泽', '克夷门', '兴庆府'))], finalLeg: land('鸣沙', '媪围', '赤乌堡') }),
    B('evt_1058', '45', 'tuoba_gen_386', 'attacker', 'juqu_d', 'attacker', { enemyGeneralId: 'juqu_d_gen_387', from: 'city_wuwei', city: at('city_jiuquan', 'juqu_d', 'tuoba'), troops: 20000, route: [p('张掖', 38.93, 100.45, land('删丹'))] }),
    B('evt_1062', '45', 'tuoba_gen_389', 'defender', 'gaiwu_jun', 'attacker', { enemyGeneralId: 'gaiwu_jun_gen_388', from: 'city_jinsuoguan', city: at('city_jinsuoguan', 'tuoba', 'gaiwu_jun'), troops: 30000 }),
    B('evt_1066', '45', 'tuoba_gen_22', 'attacker', 'rouran', 'attacker', { enemyGeneralId: 'rouran_gen_390', from: 'city_datong', troops: 20000, route: [p('盛乐', 40.38, 111.82), p('武川镇', 41.2661, 111.1322, land('盛乐', '归化城')), p('光禄城', 41.9, 108.2)], finalLeg: land('光禄城') }),
    // 2026-11-26 BB续行72：滑台→平城／大同
    B('evt_1067', '45', 'tuoba_gen_22', 'defender', 'liusong', 'defender', { enemyGeneralId: 'liusong_gen_391', from: 'city_datong', city: at('city_zhaoge', 'tuoba', 'tuoba'), relief: true, troops: 30000, route: [p('大同', 40.08, 113.3, land('光禄城', '头曼城', '朔方', '九原', '君子津', '盛乐', '善无')), p('晋阳', 37.87, 112.55, land())], finalLeg: land('彰国军城', '雁门关', '秀容川', '晋阳', '铜鞮', '长子', '获嘉') }), // 🔴 [2026-11-27 UU26] BB远程＋挂点朝歌
    // ── 第 46 棒 ──
    B('evt_1070', '46', 'aitiliusi', 'defender', 'xiongren', 'defender', { enemyGeneralId: 'xiongren_atila', from: 'city_lyon', troops: 30000, finalLeg: land() }),
    B('evt_1071', '46', 'luoma_diguo_shouling_2', 'defender', 'xiongren', 'attacker', { enemyGeneralId: 'xiongren_atila', from: 'city_aquileia', city: at('city_aquileia', 'luoma_diguo', 'luoma_diguo'), troops: 20000 }),
    // 2026-11-26 BB 规矩8：史无明文；潘诺尼亚本方一侧 → 西尔米乌姆
    B('evt_1073', '46', 'gepids_gen_394', 'attacker', 'xiongren', 'attacker', { city: at('city_sirmium', 'xiongren', 'gepids'), enemyGeneralId: 'xiongren_gen_395', from: 'city_marisia', troops: 20000, finalLeg: land() }), // 2026-12-18 CC：补战后当场换旗
    B('evt_1076', '46', 'mayuelian', 'attacker', 'xigete', 'attacker', { enemyGeneralId: 'xigete_diaoduolike_ii', from: 'city_ravenna', city: at('city_avignon', 'luoma_diguo', 'luoma_diguo'), troops: 20000, loserTroops: 12500, route: [p('米兰', 45.46, 9.19, land('博诺尼亚', '普拉森提亚')), p('热那亚', 44.4, 8.94, land('托尔托纳')), p('马西利亚', 43.3, 5.37, land())], finalLeg: land() }),
    // 2026-11-26 BB续行72：史无明文挂拉韦纳
    // 2026-11-26 BB续行72：史无明文 · 拉韦纳
    B('evt_1079', '46', 'mayuelian', 'defender', 'ricimer_jun', 'attacker', { enemyGeneralId: 'ricimer_jun_gen_398', from: 'city_ravenna', troops: 2000, route: [p('马西利亚', 43.3, 5.37), p('热那亚', 44.4, 8.94, land('马西利亚'))], finalLeg: land() }), // 待查史书出发地
    B('evt_1081', '46', 'aijidiusi', 'defender', 'xigete', 'defender', { enemyGeneralId: 'xigete_fuleidelike', from: 'city_soissons', troops: 10000, route: [p('巴黎', 48.85, 2.35, land())], finalLeg: land() }),
    // 2026-11-26 BB归属：城ID配错→贝尔加莫近布里克西亚
    B('evt_1082', '46', 'ricimer_jun_gen_398', 'defender', 'alans', 'defender', { enemyGeneralId: 'alans_gen_401', from: 'city_brescia', troops: 10000, route: [p('布里克西亚', 45.54, 10.22, land())] }),
    // ── 第 47A 棒 ──
    B('evt_1103', '47A', 'yada_ahexiong', 'defender', 'sashan', 'defender', { enemyGeneralId: 'sashan_beilusi', from: 'city_lanshi', troops: 20000, route: [p('巴德吉斯', 35.15, 63.15, land())], finalLeg: land() }),
    B('evt_1104', '47A', 'kalan_suhela', 'defender', 'yada', 'defender', { enemyGeneralId: 'yada_ahexiong', from: 'city_bageda', troops: 30000, route: [p('巴德吉斯', 35.15, 63.15, land())], finalLeg: land('马尔夫鲁德', '彭迪') }),
    // ── 第 48 棒 ──
    B('evt_1123', '48', 'tuoba_yuanying', 'attacker', 'nan_liang', 'attacker', { enemyGeneralId: 'nan_liang_gen_402', from: 'city_luoyang', city: at('city_wushengguan', 'nan_liang', 'tuoba'), troops: 20000, route: [p('悬瓠', 33.01, 114.36, land())], finalLeg: land() }),
    // 2026-11-26 BB续行72：史无明文挂悬瓠
    // 2026-11-26 BB续行72：史无明文 · 悬瓠
    B('evt_1125', '48', 'tuoba_yuanying', 'attacker', 'nan_liang', 'defender', { enemyGeneralId: 'hao_d_weirui', from: 'city_xuanhu', city: at('city_bengbu', 'nan_liang', 'nan_liang'), troops: 30000, route: [p('悬瓠', 33.01, 114.36)], finalLeg: land() }), // 待查史书出发地
    B('evt_1128', '48', 'tuoba_gen_403', 'attacker', 'nan_liang', 'attacker', { enemyGeneralId: 'nan_liang_gen_404', from: 'city_luoyang', city: at('city_xuanhu', 'nan_liang', 'tuoba'), troops: 15000, finalLeg: land() }),
    B('evt_1130', '48', 'tuoba_gen_406', 'attacker', 'nan_liang', 'defender', { enemyGeneralId: 'nan_liang_gen_405', from: 'city_pengcheng', city: at('city_qucheng', 'nan_liang', 'nan_liang'), troops: 30000, loserTroops: 13000, finalLeg: land() }),
    B('evt_1135', '48', 'tuoba_gen_407', 'attacker', 'nan_liang', 'attacker', { enemyGeneralId: 'nan_liang_gen_408', from: 'city_luoyang', city: at('city_shouxian', 'nan_liang', 'tuoba'), troops: 20000, route: [p('悬瓠', 33.01, 114.36, land())], finalLeg: land() }),
    B('evt_1139', '48', 'rouran_anagui', 'defender', 'shifa_rouran', 'defender', { enemyGeneralId: 'shifa_rouran_shouling', from: 'city_guyangsai', troops: 15000, finalLeg: land() }),
    B('evt_1143', '48', 'liuzhen_gen_409', 'attacker', 'tuoba', 'attacker', { enemyGeneralId: 'tuoba_gen_410', from: 'city_guyangsai', city: at('city_wuchuanzhen', 'tuoba', 'liuzhen'), troops: 20000, finalLeg: land() }),
    B('evt_1144', '48', 'rouran_anagui', 'attacker', 'liuzhen', 'attacker', { enemyGeneralId: 'liuzhen_gen_409', from: 'city_wuchuanzhen', troops: 30000, finalLeg: land() }),
    B('evt_1145', '48', 'zhao_gerong', 'attacker', 'tuoba', 'attacker', { city: at('city_zhongshan', 'tuoba', 'liuzhen'), enemyGeneralId: 'tuoba_gen_411', from: 'city_hejian', troops: 20000, finalLeg: land() }), // 2026-12-18 CC：补战后当场换旗
    B('evt_1146', '48', 'zhengzhou_chenqingzhi', 'attacker', 'tuoba', 'attacker', { enemyGeneralId: 'tuoba_gen_412', from: 'city_nanjing', city: at('city_mengcheng', 'tuoba', 'nan_liang'), troops: 5000, route: [p('清流关', 32.28, 118.25, land()), p('定远', 32.53, 117.68), p('钟离', 32.92, 117.38, land('定远'))], finalLeg: land() }),
    B('evt_1147', '48', 'erzhu_erzhurong', 'attacker', 'liuzhen', 'attacker', { city: at('city_handan', 'liuzhen', 'erzhu'), enemyGeneralId: 'zhao_gerong', from: 'city_xiurongchuan', troops: 7000, route: [p('晋阳', 37.87, 112.55, land()), p('铜鞮', 36.7741, 112.6675), p('长子', 36.148974, 113.008118, land('铜鞮')), p('阏与', 36.487, 113.381)], finalLeg: land('阏与') }),
    B('evt_1148', '48', 'zhengzhou_chenqingzhi', 'attacker', 'tuoba', 'attacker', { enemyGeneralId: 'bfe_yangyu', from: 'city_xucheng', city: at('city_hulaoguan', 'tuoba', 'nan_liang'), troops: 7000, route: [p('商丘', 34.41, 115.66, land('永城')), p('开封', 34.8, 114.31)], finalLeg: land('开封') }), // 2026-11-21：铚县间距不过 → 就近代理符离（city_xucheng）
    B('evt_1151', '48', 'gaoqi_d_gaohuan', 'defender', 'erzhu', 'defender', { enemyGeneralId: 'erzhu_erzhuzhao', from: 'city_xindu', troops: 30000, route: [p('巨鹿', 37.22, 115.04), p('邢台', 37.07, 114.5, land('巨鹿')), p('邯郸', 36.61, 114.49)], finalLeg: land('邯郸') }),
    // ── 第 49 棒 ──
    B('evt_1153', '49', 'yuwen_yuwentai', 'attacker', 'tuoba', 'attacker', { enemyGeneralId: 'tuoba_gen_413', from: 'city_anding', city: at('city_longcheng', 'tuoba', 'yuwen'), troops: 20000, route: [p('萧关', 35.657289, 106.32019, land())] }),
    // 2026-11-26 BB续行72：史无明文 · 长安
    B('evt_1156', '49', 'yuwen_yuwentai', 'defender', 'gaoqi_d', 'defender', { city: at('city_tongguan', 'yuwen', 'yuwen'), enemyGeneralId: 'gaoqi_d_gen_414', from: 'city_changan', troops: 6000, route: [p('汧源', 34.89, 106.86), p('岐山', 34.506539, 107.487488), p('长安', 34.27, 108.93), p('渭南', 34.5, 109.51, land('汧源', '岐山', '长安'))], finalLeg: land() }), // 待查史书出发地
    B('evt_1157', '49', 'yuwen_yuwentai', 'defender', 'gaoqi_d', 'defender', { enemyGeneralId: 'gaoqi_d_gaohuan', from: 'city_tongguan', troops: 8500, route: [p('渭南', 34.5, 109.51, land())], finalLeg: land() }),
    B('evt_1164', '49', 'yuwen_yuwentai', 'attacker', 'gaoqi_d', 'defender', { enemyGeneralId: 'gaoqi_d_gaohuan', from: 'city_changan', city: at('city_luoyang', 'gaoqi_d', 'gaoqi_d'), troops: 30000, route: [p('潼关', 34.54, 110.29, land())], finalLeg: land() }),
    // 🔴 [2026-11-27 UU27] BB：删安邑南绕
    B('evt_1167', '49', 'long2_weixiaokuan', 'defender', 'gaoqi_d', 'defender', { enemyGeneralId: 'gaoqi_d_gaohuan', from: 'city_xiayangdu', city: at('city_xiayangdu', 'yuwen', 'yuwen'), troops: 7000 }),
    B('evt_1168', '49', 'gaoqi_d_gen_415', 'attacker', 'nan_liang', 'attacker', { enemyGeneralId: 'nan_liang_gen_416', from: 'city_anyang', troops: 30000, route: [p('朝歌', 35.6, 114.18, land()), p('聊城', 36.4322, 115.9552), p('曲阜', 35.6, 116.98, land('聊城', '东平')), p('氶城', 34.798005, 117.647095)], finalLeg: land('氶城') }),
    // 2026-11-26 BB 规矩8：史无明文；金山南麓最近本方 → 牛川
    // 🔴 [2026-11-27 UU27] BB：from 怀朔镇；集宁→兴和城；删于都斤山／归化城（1572）
    B('evt_1173', '49', 'tujue_ashinatumen', 'attacker', 'rouran', 'attacker', { enemyGeneralId: 'rouran_anagui', from: 'city_guyangsai', troops: 20000, route: [p('集宁', 41.03, 113.1, land()), p('兴和城', 41.15, 114.7, land())], finalLeg: land() }),
    B('evt_1176', '49', 'xiangzhou_jun_gen_417', 'attacker', 'nan_liang', 'attacker', { enemyGeneralId: 'nan_liang_gen_418', from: 'city_changan', city: at('city_chengdu', 'nan_liang', 'yuwen'), troops: 12000, route: [p('大散关', 34.28, 106.95, land('岐山')), p('南郑', 33.07, 107.02, land('河池', '略阳')), p('剑门关', 32.28, 105.53, land()), p('涪城', 31.482545, 104.718933, land())], finalLeg: land('鹿头关') }),
    B('evt_1177', '49', 'yuwen_gen_419', 'attacker', 'nan_liang', 'attacker', { enemyGeneralId: 'nan_liang_gen_420', from: 'city_changan', city: at('city_ying', 'nan_liang', 'hou_liang'), troops: 30000, route: [p('武关', 33.6, 110.62, land('商邑')), p('襄阳', 32.01, 112.12, land('宛城', '新野')), p('当阳', 30.82, 111.79)], finalLeg: land('郊郢', '当阳') }),
    B('evt_1184', '49', 'long2_weixiaokuan', 'attacker', 'gaoqi_d', 'draw', { enemyGeneralId: 'jiyuan_huluguang', from: 'city_changan', city: at('city_xiayangdu', 'yuwen', 'yuwen'), troops: 16000, route: [p('渭南', 34.5, 109.51), p('潼关', 34.54, 110.29, land('渭南')), p('安邑', 35.15, 111, land())] }),
    // ── 第 50A 棒 ──
    // ── 第 50B 棒 ──
    B('evt_1187', '50B', 'yuwen_yuwenxian', 'attacker', 'gaoqi_d', 'defender', { enemyGeneralId: 'jiyuan_huluguang', from: 'city_changan', city: at('city_luoyang', 'gaoqi_d', 'gaoqi_d'), relief: true, troops: 30000, route: [p('潼关', 34.54, 110.29, land('渭南')), p('函谷关', 34.615131, 110.915222, land())], finalLeg: land('渑池') }),
    // 🔴 [2026-11-27 UU27] 主人拍板：role→defender；标题「汾北筑城争夺战」（JSON）
    B('evt_1193', '50B', 'long2_weixiaokuan', 'defender', 'gaoqi_d', 'attacker', { enemyGeneralId: 'jiyuan_huluguang', from: 'city_xiayangdu', city: at('city_quwo', 'gaoqi_d', 'gaoqi_d'), relief: true, troops: 30000, loserTroops: 10000, finalLeg: land() }),
    B('evt_1194', '50B', 'yuwen_yuwenxian', 'attacker', 'gaoqi_d', 'defender', { enemyGeneralId: 'jiyuan_huluguang', from: 'city_changan', troops: 30000, route: [p('潼关', 34.54, 110.29, land('渭南')), p('函谷关', 34.615131, 110.915222, land())], finalLeg: land('渑池') }),
    B('evt_1196', '50B', 'chen_gen_422', 'attacker', 'nan_liang', 'attacker', { enemyGeneralId: 'bfe_wang_lin', from: 'city_nanjing', city: at('city_shouxian', 'gaoqi_d', 'chen'), troops: 30000, finalLeg: land('清流关', '定远', '钟离') }),
    B('evt_1197', '50B', 'chen_gen_423', 'attacker', 'gaoqi_d', 'attacker', { enemyGeneralId: 'gaoqi_d_shouling', from: 'city_nanjing', city: at('city_yangzhou', 'gaoqi_d', 'chen'), troops: 20000, finalLeg: land() }),
    B('evt_1199', '50B', 'yuwen_gen_24', 'attacker', 'gaoqi_d', 'attacker', { enemyGeneralId: 'gaoqi_d_gen_424', from: 'city_changan', city: at('city_linfen', 'gaoqi_d', 'yuwen'), troops: 30000, route: [p('同州', 35.0032, 109.9319, land()), p('龙门', 35.602, 110.452, land()), p('曲沃', 35.631, 111.474, land())], finalLeg: land() }),
    B('evt_1200', '50B', 'yuwen_gen_24', 'attacker', 'gaoqi_d', 'attacker', { enemyGeneralId: 'gaoqi_d_gen_425', from: 'city_linfen', city: at('city_anyang', 'gaoqi_d', 'yuwen'), troops: 20000, route: [p('白波谷', 35.78, 111.41), p('长子', 36.148974, 113.008118, land('白波谷')), p('获嘉', 35.26, 113.66, land()), p('朝歌', 35.6, 114.18, land())], finalLeg: land() }),
    B('evt_1201', '50B', 'yuwen_gen_426', 'attacker', 'chen', 'attacker', { enemyGeneralId: 'chen_gen_422', from: 'city_luoyang', city: at('city_pengcheng', 'yuwen', 'yuwen'), troops: 20000, route: [p('虎牢关', 34.81, 113.17, land()), p('开封', 34.8, 114.31), p('雍丘', 34.55, 114.78), p('商丘', 34.41, 115.66, land('开封', '雍丘')), p('永城', 33.93, 116.37)], finalLeg: land('永城') }),
    B('evt_1202', '50B', 'long2_weixiaokuan', 'attacker', 'chen', 'attacker', { enemyGeneralId: 'chen_gen_427', from: 'city_luoyang', city: at('city_shouxian', 'chen', 'yuwen'), troops: 20000, route: [p('许昌', 34.02, 113.85, land()), p('郾城', 33.58, 114.03), p('悬瓠', 33.01, 114.36, land('郾城')), p('新蔡', 32.75, 114.98), p('顺昌', 32.9, 115.81)], finalLeg: land('新蔡', '顺昌') }),
    B('evt_1203', '50B', 'long2_weixiaokuan', 'attacker', 'xiangzhou_jun', 'attacker', { enemyGeneralId: 'xiangzhou_jun_gen_417', from: 'city_shouxian', city: at('city_anyang', 'yuwen', 'yuwen'), troops: 20000, route: [p('商丘', 34.41, 115.66), p('开封', 34.8, 114.31, land('商丘', '雍丘')), p('朝歌', 35.6, 114.18, land())], finalLeg: land() }),
    B('evt_1206', '50B', 'sui_yangjian', 'attacker', 'tujue', 'attacker', { enemyGeneralId: 'tujue_gen_428', from: 'city_taiyuan', troops: 5000, route: [p('盛乐', 40.38, 111.82, land('偏头关', '恶阳岭')), p('归化城', 40.84, 111.68)], finalLeg: land('归化城') }),
    B('evt_1211', '50B', 'hongnong_jun_yangsu', 'attacker', 'chen', 'attacker', { enemyGeneralId: 'yidou_qixin', from: 'city_baidicheng2', city: at('city_yiling', 'chen', 'sui'), troops: 8000, route: [p('归州', 30.98, 110.75, land())], finalLeg: land() }),
    B('evt_1212', '50B', 'sui_gen_429', 'attacker', 'chen', 'attacker', { enemyGeneralId: 'chen_gen_431', from: 'city_yangzhou', city: at('city_nanjing', 'chen', 'sui'), troops: 28000, finalLeg: land() }),
    B('evt_1213', '50B', 'hongnong_jun_yangsu', 'attacker', 'jiangnan_yijun', 'attacker', { enemyGeneralId: 'bfe_gao_zhihui', from: 'city_nanjing', city: at('city_kuaiji', 'jiangnan_yijun', 'sui'), troops: 20000, route: [p('广陵', 32.393, 119.42, land()), p('姑苏', 31.3, 120.62, land('延陵')), p('杭州', 30.25, 120.16, land('嘉兴'))], finalLeg: land() }),
    // ── 第 51 棒 ──
    // 2026-11-26 BB续行72：灵州→回乐
    B('evt_1222', '51', 'hongnong_jun_yangsu', 'defender', 'tujue', 'defender', { enemyGeneralId: 'tujue_gen_432', from: 'city_lingzhou', troops: 20000, route: [p('洛阳', 34.62, 112.45, land()), p('灵州', 37.998341, 106.295471, land())], finalLeg: land('静塞') }), // 🔴 [2026-11-27 UU26] BB远程途经
    B('evt_1223', '51', 'sui_gen_433', 'defender', 'tujue', 'defender', { enemyGeneralId: 'tujue_gen_432', from: 'city_taiyuan', troops: 20000, route: [p('雁门关', 39.19, 112.87, land('秀容川')), p('大同', 40.08, 113.3)], finalLeg: land('彰国军城', '大同', '善无') }),
    B('evt_1227', '51', 'hongnong_jun_yangsu', 'attacker', 'bingzhou_jun', 'attacker', { enemyGeneralId: 'bingzhou_jun_gen_434', from: 'city_changan', city: at('city_taiyuan', 'sui', 'sui'), troops: 30000, route: [p('潼关', 34.54, 110.29, land('渭南')), p('安邑', 35.15, 111), p('临汾', 36.088, 111.516724), p('灵石关', 36.844462, 111.796875, land('临汾'))], finalLeg: land('大陵') }),
    B('evt_1232', '51', 'sui_yuwenshu', 'attacker', 'xihai_d', 'attacker', { enemyGeneralId: 'xihai_d_fuyun', from: 'city_wuwei', city: at('city_fusicheng', 'xihai_d', 'sui'), troops: 20000, route: [p('青唐城', 36.644182, 101.738892, land())], finalLeg: land() }),
    B('evt_1235', '51', 'sui_gen_435', 'attacker', 'gaogouli', 'defender', { enemyGeneralId: 'gaogouli_shouling', from: 'city_fanyang', city: at('city_liaoyang', 'gaogouli', 'gaogouli'), troops: 20000, route: [p('北京', 39.9, 116.41), p('无终', 39.95, 117.4), p('徒河', 41.12, 121.14, land('宁远城'))], finalLeg: land('安市城') }),
    // 2026-11-26 BB/CC：隋书宇文述传 攻平壤不下还渡萨水 → 换将 fromPrevField
    B('evt_1236', '51', 'sui_yuwenshu', 'attacker', 'gaogouli', 'defender', { enemyGeneralId: 'gaogouli_yizhiwende', from: 'city_liaoyang', troops: 20000 , fromPrevField: true, finalLeg: land() }),
    B('evt_1237', '51', 'sui_yuwenshu', 'defender', 'yangxuangan_jun', 'defender', { enemyGeneralId: 'yangxuangan_jun_gen_436', relief: true, from: 'city_liaoyang', city: at('city_luoyang', 'sui', 'sui'), troops: 30000, route: [p('徒河', 41.12, 121.14), p('北京', 39.9, 116.41), p('安阳', 36.1, 114.39, land('保定', '中山', '真定', '房子', '邢台', '邯郸')), p('虎牢关', 34.81, 113.17)], finalLeg: land('朝歌', '获嘉', '虎牢关') }),
    // 2026-11-26 UU第12轮：东莱库无；规矩§8 挂最近已显示本方据点即墨（97km；蓬莱684建城）
    B('evt_1240', '51', 'pinghai_laihuer', 'attacker', 'gaogouli', 'attacker', { enemyGeneralId: 'gaogouli_gen_437', from: 'city_jimo', city: at('city_beishacheng', 'gaogouli', 'gaogouli'), troops: 20000, route: [p('乌骨岛', 38.35, 120.9, sea('乌骨岛')), p('卑沙城', 39.444692, 121.959229, sea('卑沙城'))] }),
    B('evt_1241', '51', 'sui_gen_435', 'defender', 'tujue', 'defender', { enemyGeneralId: 'tujue_gen_438', from: 'city_yanmenguan', city: at('city_yanmenguan', 'sui', 'sui'), troops: 17000 }),
    // ── 第 52 棒 ──
    // 🔴 [2026-11-27 UU27] BB：删新郑绕行，洛阳直东至兴洛仓
    B('evt_1243', '52', 'sui_gen_440', 'defender', 'wagang', 'attacker', { enemyGeneralId: 'wagang_gen_439', from: 'city_luoyang', city: at('city_hulaoguan', 'sui', 'wagang'), relief: true, troops: 7000, finalLeg: land() }),
    B('evt_1244', '52', 'tang_gen_441', 'attacker', 'sui', 'attacker', { enemyGeneralId: 'huo_songlaosheng', from: 'city_taiyuan', city: at('city_lingshiguan', 'sui', 'tang'), troops: 25000, route: [p('灵石关', 36.844462, 111.796875, land('大陵'))] }),
    B('evt_1245', '52', 'tang_lishimin', 'attacker', 'xue_qin', 'attacker', { enemyGeneralId: 'xue_qin_gen_442', from: 'city_changan', city: at('city_zhedi', 'xue_qin', 'tang'), troops: 30000, route: [p('奉天', 34.53, 108.24, land())] }),
    B('evt_1246', '52', 'bfe_dou_jiande', 'attacker', 'yuwen_xu', 'attacker', { enemyGeneralId: 'yuwen_xu_gen_443', from: 'city_handan', city: at('city_liaocheng', 'yuwen_xu', 'douxia'), troops: 20000, finalLeg: land() }),
    B('evt_1247', '52', 'tang_lishimin', 'attacker', 'dingyang', 'attacker', { enemyGeneralId: 'dingyang_gen_444', from: 'city_changan', troops: 30000, route: [p('同州', 35.0032, 109.9319, land()), p('龙门', 35.602, 110.452, land())] }),
    B('evt_1248', '52', 'tang_lishimin', 'attacker', 'douxia', 'attacker', { enemyGeneralId: 'bfe_dou_jiande', from: 'city_quwo', city: at('city_hulaoguan', 'tang', 'tang'), troops: 6750, route: [p('潼关', 34.54, 110.29, land()), p('洛阳', 34.62, 112.45, land('渑池'))], finalLeg: land() }),
    B('evt_1249', '52', 'dingxiang_d_lijing', 'attacker', 'liang_shuofang', 'attacker', { enemyGeneralId: 'gen_xiao_xian', from: 'city_baidicheng2', city: at('city_ying', 'liang_shuofang', 'tang'), troops: 20000, route: [p('归州', 30.98, 110.75), p('夷陵', 30.7, 111.28, land('归州'))], finalLeg: land() }),
    B('evt_1250', '52', 'tang_lishimin', 'attacker', 'handong', 'attacker', { city: at('city_handan', 'handong', 'tang'), enemyGeneralId: 'handong_liuheita', from: 'city_luoyang', troops: 20000, route: [p('虎牢关', 34.81, 113.17), p('安阳', 36.1, 114.39, land()), p('邯郸', 36.61, 114.49, land())] }), // 2026-12-18 CC：补战后当场换旗
    B('evt_1251', '52', 'tang_gen_445', 'attacker', 'handong', 'attacker', { enemyGeneralId: 'handong_liuheita', from: 'city_changan', troops: 20000, route: [p('潼关', 34.54, 110.29, land('渭南')), p('洛阳', 34.62, 112.45), p('安阳', 36.1, 114.39, land('朝歌')), p('大名', 36.5138, 115.3043, land())] }),
    B('evt_1252', '52', 'dingxiang_d_lijing', 'attacker', 'fusong', 'attacker', { enemyGeneralId: 'fusong_gen_446', from: 'city_chaisang', city: at('city_nanjing', 'fusong', 'tang'), troops: 20000, route: [p('彭泽', 29.9, 116.55), p('皖口', 30.51, 117.04, land('彭泽')), p('大通', 30.8188, 117.7762, land()), p('姑孰', 31.55, 118.47, land())], finalLeg: land() }),
    B('evt_1256', '52', 'tang_gen_447', 'attacker', 'liangshidu', 'attacker', { enemyGeneralId: 'kang_liangshidou', from: 'city_changan', city: at('city_tongwancheng', 'liangshidu', 'tang'), troops: 20000, route: [p('安定', 35.327451, 107.358398), p('肤施', 36.59, 109.48, land('保安军'))], finalLeg: land('靖边堡') }),
    // ── 第 53 棒 ──
    B('evt_1258', '53', 'dingxiang_d_lijing', 'attacker', 'tujue', 'attacker', { enemyGeneralId: 'tujue_xielikehan', from: 'city_ningwuguan', troops: 10000, route: [p('偏头关', 39.43, 111.5, land())], finalLeg: land() }),
    // 2026-11-26 BB续行72：突沦川→鄯州／乐都
    B('evt_1263', '53', 'dingxiang_d_lijing', 'attacker', 'xihai_d', 'attacker', { enemyGeneralId: 'xihai_d_fuyun', from: 'city_ledou', city: at('city_fusicheng', 'xihai_d', 'xihai_d'), troops: 1000, route: [p('青唐城', 36.644182, 101.738892, land('盛乐', '君子津', '增山', '延恩', '长泽', '克夷门', '兴庆府', '回乐', '鸣沙', '媪围', '祖厉', '皋兰', '允吾', '乐都')), p('大非川', 36.1379, 100.7611, land())], finalLeg: land() }), // 待查史书出发地
    B('evt_1267', '53', 'song2_houjunji', 'defender', 'tubo', 'defender', { enemyGeneralId: 'tubo_songzanganbu', from: 'city_songzhou', city: at('city_songzhou', 'tang', 'tang'), troops: 30000 }),
    B('evt_1269', '53', 'song2_houjunji', 'attacker', 'gaochang', 'attacker', { enemyGeneralId: 'bfe_quzhisheng', from: 'city_changan', city: at('city_gaochangcheng', 'gaochang', 'tang'), troops: 30000, route: [p('姑臧', 37.93, 102.64, land()), p('敦煌', 40.14, 94.66, land()), p('玉门关', 40.35, 93.86, land()), p('晋昌', 40.5346, 95.820007, land())], finalLeg: land() }), // 🔴 [2026-11-27 UU26] BB远程＋挂点姑臧
    B('evt_1273', '53', 'xingxingxia_guoxiaoke', 'attacker', 'yanqi', 'attacker', { enemyGeneralId: 'yanqi_longtuqizhi', from: 'city_gaochangcheng', city: at('city_yanqi', 'yanqi', 'yanqi'), troops: 3000, route: [p('托克逊', 42.79, 88.65, land()), p('危须', 42.26, 87.28)], finalLeg: land('危须') }),
    B('evt_1275', '53', 'tang_lishimin', 'attacker', 'gaogouli', 'defender', { enemyGeneralId: 'gaogouli_yangwanchun', from: 'city_liaoyang', city: at('city_anshicheng', 'gaogouli', 'gaogouli'), troops: 5000, finalLeg: land() }),
    B('evt_1276', '53', 'bing_liji', 'attacker', 'xueyantuo', 'attacker', { enemyGeneralId: 'xueyantuo_gen_448', from: 'city_shengle', troops: 20000, route: [p('归化城', 40.84, 111.68), p('武川镇', 41.2661, 111.1322, land('归化城')), p('浚稽山', 45.2, 100.8)], finalLeg: land('都尉溷河', '青岭牙帐') }),
    // ── 第 54A 棒 ──
    // 2026-11-26 UU：庭州无专名，挂务涂城≈32.8 km
    B('evt_1280', '54A', 'tang_gen_449', 'attacker', 'tujue', 'attacker', { enemyGeneralId: 'tujue_gen_450', from: 'city_changan', troops: 8000, route: [p('九原', 40.591029, 110.044556, land()), p('于都斤山', 47.602542, 101.230774, land())], finalLeg: land('特尔浑', '乌城', '扎布汗', '科布多', '索果克') }), // 🔴 [2026-11-27 UU26] BB：删科布多；归化→盛乐
    B('evt_1288', '54A', 'weihaiwei_sudingfang', 'attacker', 'duolu', 'attacker', { enemyGeneralId: 'duolu_ashinahelu', from: 'city_bieshibali', troops: 10000, route: [p('迪化城', 43.735353, 87.574768), p('阿力麻里', 44.1916, 80.7017)], finalLeg: land('阿力麻里') }),
    B('evt_1293', '54A', 'loufan_xuerengui', 'attacker', 'huihu', 'attacker', { enemyGeneralId: 'huihu_gen_451', from: 'city_bieshibali', troops: 20000, route: [p('处月', 44.2, 87.95), p('迪化城', 43.735353, 87.574768, land('处月')), p('达坂城', 43.339165, 88.258667, land()), p('托克逊', 42.79, 88.65, land())] }),
        B('evt_1301', '54A', 'loufan_xuerengui', 'defender', 'tubo', 'attacker', { enemyGeneralId: 'gar_lunqinling', from: 'city_ledou', troops: 30000, route: [p('青唐城', 36.644182, 101.738892, land())] }),
    // ── 第 54B 棒 ──
    // 2026-11-26 BB续行72：成山＝文登一带，现挂文登保留
    B('evt_1291', '54B', 'weihaiwei_sudingfang', 'attacker', 'baiji', 'attacker', { enemyGeneralId: 'baiji_jiebo', from: 'city_wendeng', city: at('city_sabi', 'baiji', 'tang'), troops: 30000, route: [p('长安', 34.27, 108.93, land()), p('洛阳', 34.62, 112.45, land()), p('文登', 37.2, 122.05, land()), p('德物岛', 37.05, 126.1, sea('开城', '德物岛'))], finalLeg: sea('泗沘') }), // 🔴 [2026-11-27 UU26] BB回朝段
    B('evt_1294', '54B', 'tang_gen_452', 'attacker', 'yamato', 'attacker', { enemyGeneralId: 'yamato_gen_453', from: 'city_sabi', troops: 13000, route: [p('泗沘', 36.255354, 126.949768, land())], finalLeg: sea() }),
    B('evt_1298', '54B', 'bing_liji', 'attacker', 'gaogouli', 'attacker', { enemyGeneralId: 'gaogouli_gen_454', from: 'city_chaoyang', city: at('city_salhu', 'gaogouli', 'tang'), troops: 30000, route: [p('徒河', 41.12, 121.14), p('襄平', 41.27, 123.17, land('棘城', '徒河', '安市城')), p('沈阳', 41.80203, 123.43689)], finalLeg: land('沈阳') }),
    B('evt_1299', '54B', 'bing_liji', 'attacker', 'gaogouli', 'attacker', { enemyGeneralId: 'gaogouli_gen_455', from: 'city_salhu', city: at('city_pyongyang', 'gaogouli', 'tang'), troops: 30000, route: [p('襄平', 41.27, 123.17), p('乌骨城', 40.7685, 123.9395), p('龙湾', 40.1967, 124.5306, land('沈阳', '襄平', '乌骨城'))], finalLeg: land() }),
    B('evt_1303', '54B', 'tang_gen_449', 'attacker', 'xinluo', 'attacker', { enemyGeneralId: 'xinluo_gen_456', from: 'city_liaoyang', troops: 30000, route: [p('乌骨城', 40.7685, 123.9395), p('龙湾', 40.1967, 124.5306, land('乌骨城'))] }),
    B('evt_1306', '54B', 'tang_gen_457', 'attacker', 'xinluo', 'defender', { enemyGeneralId: 'xinluo_gen_458', from: 'city_pyongyang', city: at('city_kaesong', 'xinluo', 'xinluo'), troops: 30000, route: [p('开城', 37.97, 126.55, land('瀑池'))] }),
    // 2026-11-26 BB 规矩8：建议熊津；库无熊津，最近本方>390km → 报缺，暂不改 from
    B('evt_1307', '54B', 'loufan_xuerengui', 'attacker', 'xinluo', 'defender', { enemyGeneralId: 'xinluo_gen_459', from: 'city_sabi', troops: 10000, finalLeg: sea() }),
    // ── 第 55 棒 ──
    // 2026-11-26 BB 规矩8：史无明文；鄯州＝乐都
    B('evt_1309', '55', 'heyuan_d_heichichangzhi', 'defender', 'tubo', 'attacker', { enemyGeneralId: 'gar_lunqinling', from: 'city_ledou', troops: 20000, finalLeg: land() }),
    B('evt_1311', '55', 'juandu_peixingjian', 'attacker', 'tujue', 'attacker', { enemyGeneralId: 'tujue_gen_460', from: 'city_datong', troops: 30000, route: [p('善无', 39.998214, 112.420349, land()), p('盛乐', 40.38, 111.82, land())], finalLeg: land() }),
    B('evt_1314', '55', 'juandu_peixingjian', 'attacker', 'tujue', 'attacker', { enemyGeneralId: 'xijue_ashina_funian', from: 'city_shengle', troops: 20000 }), // UU25／AA／DD：681年改挂盛乐（23.8km）
    B('evt_1315', '55', 'loufan_xuerengui', 'attacker', 'tujue', 'attacker', { enemyGeneralId: 'pugu_ashinaguduolu', from: 'city_taiyuan', troops: 12000, route: [p('秀容川', 38.42, 112.73, land()), p('雁门关', 39.19, 112.87, land())], finalLeg: land() }),
    B('evt_1322', '55', 'tang_gen_461', 'defender', 'tubo', 'attacker', { enemyGeneralId: 'gar_lunqinling', from: 'city_yiluolucheng', troops: 20000, route: [p('固尔札', 43.901854, 81.315308, land()), p('弓月城', 43.979013, 79.648132, land())], finalLeg: land() }),
    // ── 第 56A 棒 ──
    B('evt_1326', '56A', 'wuzhou_d_gen_463', 'defender', 'tujue', 'defender', { enemyGeneralId: 'tujue_gen_462', from: 'city_changan', troops: 15000, route: [p('奉天', 34.53, 108.24), p('新平', 35.03, 108.08), p('安定', 35.327451, 107.358398, land('奉天', '新平')), p('萧关', 35.657289, 106.32019, land()), p('静塞', 37.448637, 106.6745)], finalLeg: land('静塞') }),
    // 两远核定 2026-11-21：武威道总管自姑臧出师，非洛阳；去长安／天水以免自河西东折回头
    B('evt_1327', '56A', 'wuzhou_d_gen_25', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_gen_464', from: 'city_wuwei', troops: 20000, route: [p('皋兰', 36.062422, 103.765869), p('青唐城', 36.644182, 101.738892)], finalLeg: land('青唐城') }),
    // 2026-11-26 BB续行72：东硖石谷→幽州／北京
    B('evt_1330', '56A', 'wuzhou_d_gen_25', 'defender', 'qidan_tang', 'attacker', { city: at('city_feiru', 'wuzhou_d', 'qidan_tang'), enemyGeneralId: 'qidan_tang_gen_465', from: 'city_beijing', troops: 20000, route: [p('洛阳', 34.62, 112.45, land()), p('范阳', 39.48, 115.98, land())], finalLeg: land() }), // 🔴 [2026-11-27 UU26] BB远程途经
    B('evt_1331', '56A', 'bfe_likaigu', 'defender', 'bohai', 'attacker', { city: at('city_chaoyang', 'wuzhou_d', 'bohai'), enemyGeneralId: 'bohai_dazuorong', from: 'city_chaoyang', troops: 20000 }),
    B('evt_1333', '56A', 'wuzhou_d_gen_26', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_gen_466', from: 'city_wuwei', troops: 3000, finalLeg: land() }),
        B('evt_1348', '56A', 'tang_gen_468', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_gen_469', from: 'city_lintao', troops: 20000, route: [p('襄武', 35.032229, 104.587097, land())] }),
    B('evt_1352', '56A', 'tang_gen_470', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_shouling', from: 'city_ledou', troops: 20000, route: [p('枹罕', 35.6, 103.21, land()), p('廓州', 36.05, 101.88, land()), p('浇河', 35.7264, 101.2061, land())] }),
    B('evt_1360', '56A', 'tang_gen_471', 'attacker', 'tubo', 'attacker', { city: at('bf_dadoubagu', 'tubo', 'tang'), enemyGeneralId: 'tubo_xinuoluo', from: 'city_zhangye', troops: 10000, route: [p('删丹', 38.78, 101.08, land())] }),
    // ── 第 56B 棒 ──
        B('evt_1342', '56B', 'womaya_gen_474', 'attacker', 'bukhara_sogd', 'attacker', { enemyGeneralId: 'bukhara_sogd_gen_475', from: 'city_merv', city: at('city_bukhara', 'bukhara_sogd', 'womaya'), troops: 20000, route: [p('阿母城', 39.0833, 63.5786, land())], finalLeg: land() }), // 🔴 [2026-11-27 UU28] BB：布哈拉本地王→倭马亚
    B('evt_1343', '56B', 'womaya_gen_474', 'attacker', 'shuman_guo', 'attacker', { enemyGeneralId: 'shuman_guo_shouling', from: 'city_bukhara', city: at('city_shuman', 'shuman_guo', 'womaya'), troops: 12000, route: [p('撒马尔罕', 39.6525, 66.9714, land()), p('怛蜜', 37.22, 67.28, land())], finalLeg: land() }),
    B('evt_1347', '56B', 'tang_gen_477', 'defender', 'tujue', 'defender', { enemyGeneralId: 'tujue_gen_476', from: 'city_bieshibali', city: at('city_bieshibali', 'tang', 'tang'), troops: 5000 }),
    B('evt_1349', '56B', 'tang_gen_478', 'attacker', 'fergana_aleda', 'attacker', { enemyGeneralId: 'fergana_aleda_gen_479', from: 'city_yiluolucheng', city: at('city_kokand', 'fergana_aleda', 'fergana_aleda'), troops: 10000, route: [p('拨换城', 41.17, 80.25, land('玉尔滚')), p('盘橐', 39.485, 76.0007, land('阿合奇', '握瑟德', '涓笃')), p('奥什', 40.53, 72.79, land('损中', '斯姆哈纳', '休循'))], finalLeg: land() }),
    B('evt_1358', '56B', 'womaya_muslim', 'defender', 'tujishi', 'attacker', { enemyGeneralId: 'tujishi_sulukehan', from: 'city_merv', city: at('city_huzhan', 'womaya', 'tujishi'), troops: 20000, route: [p('布哈拉', 39.7667, 64.4333, land())], finalLeg: land() }),
    // ── 第 57A 棒 ──
    B('evt_1362', '57A', 'guazhou_zhangshougui', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_gen_480', from: 'city_jinchangcheng', troops: 10000, route: [p('常乐', 40.25, 96.35, land())] }),
    B('evt_1363', '57A', 'tang_gen_481', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_shouling', from: 'city_ledou', city: at('city_qingtang', 'tubo', 'tang'), troops: 20000, route: [p('青唐城', 36.644182, 101.738892, land())] }),
    B('evt_1367', '57A', 'tang_gen_483', 'defender', 'qidan_tang', 'attacker', { enemyGeneralId: 'qidan_tang_gen_482', from: 'city_beijing', troops: 10000, finalLeg: land() }),
        B('evt_1376', '57A', 'shanzhou_wangzhongsi', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_shouling', from: 'city_datong', troops: 20000, route: [p('盛乐', 40.38, 111.82), p('回乐', 37.998341, 106.295471, land('善无', '盛乐', '君子津', '增山', '延恩', '长泽', '克夷门', '兴庆府')), p('青唐城', 36.644182, 101.738892)], finalLeg: land('青唐城') }),
    B('evt_1377', '57A', 'tang_gen_485', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_shouling', from: 'city_ledou', city: at('city_ledu', 'tubo', 'tang'), troops: 20000, route: [p('廓州', 36.05, 101.88, land())] }),
    B('evt_1379', '57A', 'shanzhou_wangzhongsi', 'attacker', 'tujue', 'attacker', { enemyGeneralId: 'tujue_abo_dagan', from: 'city_lingzhou', troops: 20000, route: [p('朔方', 40.75, 108.65, land('兴庆府', '克夷门', '临戎')), p('武川镇', 41.2661, 111.1322, land())], finalLeg: land() }),
    B('evt_1380', '57A', 'shanzhou_wangzhongsi', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_shouling', from: 'city_guanglu', troops: 20000, route: [p('朔方', 40.75, 108.65), p('回乐', 37.998341, 106.295471), p('枹罕', 35.6, 103.21), p('廓州', 36.05, 101.88, land('头曼城', '朔方', '临戎', '克夷门', '兴庆府', '回乐', '鸣沙', '媪围', '祖厉', '皋兰', '枹罕'))] }),
    B('evt_1383', '57A', 'gaoliang_geshuhan', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_gen_486', from: 'city_ledou', city: at('city_qingtang', 'tubo', 'tang'), troops: 30000, loserTroops: 1000, route: [p('青唐城', 36.644182, 101.738892, land())] }),
        // ── 第 57B 棒 ──
    // 2026-11-27 MM/AA：北庭守城抗苏禄（删碎叶→庭州远途）
    B('evt_1369', '57B', 'sai_gaijiayun', 'defender', 'tujishi', 'defender', { enemyGeneralId: 'tujishi_sulukehan', from: 'city_bieshibali', city: at('city_bieshibali', 'tang', 'tang'), troops: 12000 }),
    B('evt_1370', '57B', 'sai_gaijiayun', 'attacker', 'tujishi', 'attacker', { enemyGeneralId: 'tujishi_sulukehan', from: 'city_bieshibali', troops: 15000, route: [p('迪化城', 43.735353, 87.574768, land('处月')), p('固尔札', 43.901854, 81.315308, land('乌贪訾离', '独山营', '孛罗营', '阿力麻里'))], finalLeg: land('弓月城') }),
    B('evt_1371', '57B', 'womaya_gen_490', 'attacker', 'tujishi', 'attacker', { enemyGeneralId: 'tujishi_sulukehan', from: 'city_merv', city: at('city_fariyab', 'tujishi', 'womaya'), troops: 7000, loserTroops: 4000, route: [p('蓝氏城', 36.71248, 67.08252, land())], finalLeg: land() }),
    B('evt_1373', '57B', 'sai_gaijiayun', 'attacker', 'tujishi', 'attacker', { enemyGeneralId: 'tujishi_tuhuoxian', from: 'city_bieshibali', city: at('city_suiye', 'tujishi', 'tang'), troops: 20000, route: [p('阿力麻里', 44.1916, 80.7017), p('弓月城', 43.979013, 79.648132), p('赤谷城', 42.153304, 77.585449, land('弓月城'))], finalLeg: land() }),
    B('evt_1381', '57B', 'hepan_gaoxianzhi', 'attacker', 'xiaobolu', 'attacker', { enemyGeneralId: 'nandou_sushili', from: 'city_yiluolucheng', city: at('city_lianyun', 'xiaobolu', 'tang'), troops: 10000, loserTroops: 9500, route: [p('拨换城', 41.17, 80.25), p('盘橐', 39.485, 76.0007, land('玉尔滚', '拨换城', '阿合奇', '握瑟德', '涓笃')), p('石头城', 37.7725, 75.2264, land())], finalLeg: land() }),
    B('evt_1385', '57B', 'hepan_gaoxianzhi', 'attacker', 'abasi', 'defender', { enemyGeneralId: 'abasi_gen_491', from: 'city_yiluolucheng', troops: 30000, route: [p('拨换城', 41.17, 80.25), p('奥什', 40.53, 72.79, land('休循')), p('贵山城', 41.290174, 71.666565, land())], finalLeg: land() }), // 2026-11-21：from 连云堡→伊逻卢（时间序上一场＝1383哥舒翰石堡城＝换将首场；连云堡＝747小勃律终点残留）
    B('evt_1387', '57B', 'tang_gen_492', 'attacker', 'xiaobolu', 'attacker', { enemyGeneralId: 'xiaobolu_shouling', from: 'city_yiluolucheng', city: at('city_nieduo', 'xiaobolu', 'xiaobolu'), troops: 10000, route: [p('于阗', 37.1, 79.92, land('大乌什', '昆岗', '麻扎塔格')), p('盘橐', 39.485, 76.0007, land('渠莎', '英吉沙尔')), p('石头城', 37.7725, 75.2264, land())], finalLeg: land() }),
    // ── 第 58 棒 ──
    B('evt_1390', '58', 'zhongshan_yangaoqing', 'defender', 'da_yan', 'attacker', { enemyGeneralId: 'zhuozhou_shisiming', from: 'city_zhending', city: at('city_zhending', 'tang', 'da_yan'), troops: 20000 }),
    B('evt_1391', '58', 'gaoliang_geshuhan', 'defender', 'da_yan', 'attacker', { enemyGeneralId: 'dayan_cuiqianyou', from: 'city_tongguan', city: at('city_tongguan', 'tang', 'da_yan'), troops: 7000, route: [p('渑池', 34.76, 111.76, land()), p('函谷关', 34.615131, 110.915222, land())] }),
    B('evt_1392', '58', 'liwang_liguangbi', 'defender', 'da_yan', 'defender', { enemyGeneralId: 'zhuozhou_shisiming', from: 'city_taiyuan', city: at('city_taiyuan', 'tang', 'tang'), troops: 9000 }),
    B('evt_1393', '58', 'lingwu_guoziyi', 'attacker', 'da_yan', 'attacker', { enemyGeneralId: 'zhuozhou_anshouzhong', from: 'city_qishan', city: at('city_changan', 'da_yan', 'tang'), troops: 30000, route: [p('奉天', 34.53, 108.24, land())], finalLeg: land() }),
    // 兵力：旧唐书张巡、许远以六千八百守军死守睢阳 → 攻方 20000，败方 6800
    B('evt_1394', '58', 'liang_d_zhangxun', 'defender', 'da_yan', 'attacker', { enemyGeneralId: 'bfe_yin_ziqi', from: 'city_shangqiu', city: at('city_shangqiu', 'tang', 'da_yan'), troops: 30000, loserTroops: 9800 }),
    B('evt_1396', '58', 'lingwu_guoziyi', 'defender', 'da_yan', 'attacker', { enemyGeneralId: 'zhuozhou_shisiming', from: 'city_zhaoge', city: at('city_anyang', 'da_yan', 'da_yan'), troops: 30000, finalLeg: land() }), // 2026-11-26：旧唐书郭子仪「自杏园渡河，围卫州」→朝歌＝卫州一带；途经杏园渡
    B('evt_1399', '58', 'pugu_puguhuaien', 'attacker', 'da_yan', 'attacker', { enemyGeneralId: 'gen_shi_chaoyi', from: 'city_shanxian', city: at('city_luoyang', 'da_yan', 'tang'), troops: 30000, route: [p('渑池', 34.76, 111.76, land())], finalLeg: land() }),
    // ── 第 59 棒 ──
    B('evt_1402', '59', 'lingwu_guoziyi', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_gen_493', from: 'city_changan', troops: 10000, route: [p('长安', 34.27, 108.93, land())] }),
    // 2026-11-26 BB续行72：灵州围城接泾阳
    B('evt_1403', '59', 'lingwu_guoziyi', 'defender', 'tubo', 'defender', { enemyGeneralId: 'tubo_gen_494', relief: true, from: 'city_lingzhou', city: at('city_lingzhou', 'tang', 'tang'), troops: 20000, route: [p('安定', 35.327451, 107.358398, land()), p('萧关', 35.657289, 106.32019)], finalLeg: land('萧关', '静塞') }), // UU22／BB：就地守回乐；断开
    B('evt_1404', '59', 'tang_malin', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_gen_494', from: 'city_anding', troops: 20000, route: [p('真宁', 35.5, 107.94, land())], finalLeg: land() }),
    B('evt_1411', '59', 'tang_gen_495', 'defender', 'tianxiong', 'attacker', { enemyGeneralId: 'tianxiong_tianchengsi', from: 'city_anyang', city: at('city_anyang', 'tang', 'tianxiong'), troops: 20000 }),
    B('evt_1413', '59', 'lingwu_guoziyi', 'defender', 'tubo', 'defender', { enemyGeneralId: 'yangtong_chisongdezan', from: 'city_binzhou2', troops: 15000, route: [p('真宁', 35.5, 107.94, land())] }),
    B('evt_1416', '59', 'tang_xianyushuming', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'yangtong_chisongdezan', from: 'city_zizhou_d', troops: 9000, route: [p('涪城', 31.482545, 104.718933, land()), p('鹿头关', 31.32549, 104.172363), p('成都', 30.57, 104.07, land('鹿头关')), p('灌口', 30.99, 103.62, land())], finalLeg: land() }),
    B('evt_1418', '59', 'tang_gen_496', 'attacker', 'tianxiong', 'attacker', { enemyGeneralId: 'tianxiong_gen_497', from: 'city_shangdang', city: at('city_handan', 'tang', 'tang'), troops: 30000, finalLeg: land('阏与') }),
    B('evt_1421', '59', 'wei2_hunjian', 'defender', 'da_qin', 'defender', { enemyGeneralId: 'tang_zhuci', from: 'city_fengtian', city: at('city_fengtian', 'tang', 'tang'), troops: 30000 }),
    B('evt_1422', '59', 'qianzhou_lisheng', 'attacker', 'da_qin', 'attacker', { enemyGeneralId: 'tang_zhuci', from: 'city_shayuan', city: at('city_changan', 'da_qin', 'tang'), troops: 20000, loserTroops: 10000, finalLeg: land() }),
    B('evt_1423', '59', 'wei2_hunjian', 'attacker', 'lihuaiguang_jun', 'attacker', { enemyGeneralId: 'lihuaiguang_jun_gen_498', from: 'city_fengtian', city: at('city_tongguan', 'lihuaiguang_jun', 'tang'), troops: 30000 }), // 2026-11-26：旧唐书浑瑊传镇奉天出讨；清晋阳旧途经
    B('evt_1424', '59', 'qianzhou_lisheng', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_gen_499', from: 'city_qishan', troops: 3000, route: [p('岐山', 34.506539, 107.487488, land())] }),
    B('evt_1425', '59', 'tang_gen_501', 'defender', 'tubo', 'attacker', { enemyGeneralId: 'tubo_gen_500', from: 'city_dunhuang', city: at('city_dunhuang', 'tang', 'tubo'), troops: 20000 }),
    B('evt_1431', '59', 'nanzhao_gen_502', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_gen_503', from: 'city_dali_city', city: at('city_dayan', 'tubo', 'nanzhao'), troops: 30000, route: [p('大研', 26.87, 100.22, land())] }),
    // ── 第 60A 棒 ──
    // ── 第 60B 棒 ──
    // ── 第 60C 棒 ──
    // ── 第 61A 棒 ──
    B('evt_1453', '61A', 'tang_gen_516', 'attacker', 'huaixi', 'attacker', { enemyGeneralId: 'bfe_wu_yuanji', from: 'city_xuchang', city: at('city_yancheng2', 'huaixi', 'tang'), troops: 20000, finalLeg: land() }),
    B('evt_1455', '61A', 'yuan_cj_d_lishuo', 'attacker', 'huaixi', 'attacker', { enemyGeneralId: 'bfe_wu_yuanji', from: 'city_nanyang', city: at('city_xuanhu', 'huaixi', 'tang'), troops: 9000, route: [p('新野', 32.52, 112.36, land()), p('宛城', 32.955682, 112.516479, land())], finalLeg: land() }), // 2026-11-26：李愬唐邓节度使自唐州袭蔡；库无唐州，取唐邓一带最近宛城；清襄阳旧途经
    B('evt_1457', '61A', 'tang_gen_517', 'attacker', 'ziqing', 'attacker', { enemyGeneralId: 'ziqing_gen_518', from: 'city_daming', city: at('city_dongping', 'ziqing', 'tang'), troops: 20000, route: [p('聊城', 36.4322, 115.9552, land())], finalLeg: land() }),
    B('evt_1460', '61A', 'tang_gen_520', 'defender', 'chengde', 'attacker', { enemyGeneralId: 'chengde_gen_519', from: 'city_luze', city: at('city_luze', 'tang', 'chengde'), troops: 20000 }),
    B('evt_1467', '61A', 'tang_gen_521', 'attacker', 'henghai', 'attacker', { enemyGeneralId: 'tang_litongjie', from: 'city_liaocheng', city: at('city_qingchi', 'henghai', 'tang'), troops: 30000, route: [p('平原城', 37.16, 116.43), p('蓨城', 37.68, 116.27, land('平原城'))], finalLeg: land() }),
    B('evt_1477', '61A', 'xiajiasi_are', 'attacker', 'huihu', 'attacker', { enemyGeneralId: 'huihu_wusa', from: 'city_wubusabo', city: at('city_karakorum', 'huihu', 'keerkezi'), troops: 30000, route: [p('博尔巴任', 49.664324, 95.767822, land()), p('唐努', 49.419915, 98.432007, land()), p('薛灵哥', 49.437762, 101.428528, land()), p('娑陵', 49.364493, 102.840271, land()), p('青岭牙帐', 47.698601, 102.631531, land())] }),
    B('evt_1480', '61A', 'tang_gen_522', 'attacker', 'wujie_huihu', 'attacker', { enemyGeneralId: 'wujie_huihu_gen_523', from: 'city_datong', troops: 3000, route: [p('善无', 39.998214, 112.420349), p('盛乐', 40.38, 111.82, land('善无')), p('归化城', 40.84, 111.68, land()), p('牛川', 40.95, 112.4, land())] }),
    B('evt_1481', '61A', 'tang_gen_522', 'attacker', 'zhao_yi', 'attacker', { enemyGeneralId: 'zhao_yi_gen_524', from: 'city_shengle', city: at('city_shangdang', 'zhao_yi', 'tang'), troops: 7000, route: [p('晋阳', 37.87, 112.55, land('大同', '恶阳岭', '偏头关', '宁武关')), p('临汾', 36.088, 111.516724, land('大陵', '灵石关'))], finalLeg: land() }), // UU25b／AA：844改挂盛乐
    // ── 第 61B 棒 ──
    B('evt_1479', '61B', 'tubo_gen_525', 'defender', 'luomen_tubo', 'defender', { enemyGeneralId: 'duomi_lunkongre', from: 'city_qingtang', troops: 30000, finalLeg: land() }),
    B('evt_1485', '61B', 'shazhou_zhangyichao', 'attacker', 'luomen_tubo', 'attacker', { enemyGeneralId: 'luomen_tubo_gen_526', from: 'city_dunhuang', city: at('city_dunhuang', 'tubo', 'guiyi'), troops: 8000, finalLeg: land() }),
    B('evt_1486', '61B', 'tang_gen_527', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_shouling_2', from: 'city_binzhou2', city: at('city_xiaoguan', 'tubo', 'tang'), troops: 20000, route: [p('安定', 35.327451, 107.358398, land())], finalLeg: land() }),
    B('evt_1487', '61B', 'shazhou_zhangyichao', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_shouling_2', from: 'city_dunhuang', city: at('city_hamiwei', 'tubo', 'guiyi'), troops: 8000, route: [p('晋昌', 40.5346, 95.820007, land()), p('五峰燧', 41.611382, 95.267944, land())], finalLeg: land() }),
    B('evt_1494', '61B', 'tang_gen_528', 'defender', 'luomen_tubo', 'defender', { enemyGeneralId: 'duomi_lunkongre', from: 'city_anding', troops: 6000, route: [p('萧关', 35.657289, 106.32019, land()), p('汧源', 34.89, 106.86, land()), p('陇城', 35.03, 105.91), p('天水', 34.58, 105.73, land('陇城'))], finalLeg: land() }),
    B('evt_1498', '61B', 'shazhou_zhangyichao', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_shouling_2', from: 'city_dunhuang', city: at('city_wuwei', 'tubo', 'guiyi'), troops: 7000, route: [p('晋昌', 40.5346, 95.820007), p('张掖', 38.93, 100.45, land())], finalLeg: land() }),
    // ── 第 62A 棒 ──
    // ── 第 62B 棒 ──
    // ── 第 63A 棒 ──
    B('evt_1518', '63A', 'tang_qikerang', 'defender', 'huangwang', 'attacker', { enemyGeneralId: 'huangwang_huangchao', from: 'city_tongguan', city: at('city_tongguan', 'tang', 'huangwang'), troops: 30000, loserTroops: 12800 }),
    B('evt_1521', '63A', 'shatuo_likeyong', 'attacker', 'huangwang', 'attacker', { enemyGeneralId: 'huangwang_huangchao', from: 'city_taiyuan', troops: 30000, route: [p('曲沃', 35.631, 111.474, land()), p('潼关', 34.54, 110.29, land()), p('同州', 35.0032, 109.9319, land())], finalLeg: land() }),
    B('evt_1522', '63A', 'shatuo_likeyong', 'attacker', 'huangwang', 'attacker', { enemyGeneralId: 'huangwang_huangchao', from: 'city_changan', troops: 30000, route: [p('潼关', 34.54, 110.29, land('渭南')), p('洛阳', 34.62, 112.45, land('函谷关', '渑池')), p('许昌', 34.02, 113.85, land()), p('开封', 34.8, 114.31, land('新郑'))] }),
    B('evt_1523', '63A', 'shatuo_likeyong', 'defender', 'hou_liang', 'defender', { enemyGeneralId: 'dang_d_zhuwen', from: 'city_bianliang', city: at('city_bianliang', 'hou_liang', 'hou_liang'), troops: 1000 }),
    // 2026-11-26 BB续行72：阴地关→太原
    B('evt_1529', '63A', 'shatuo_likeyong', 'attacker', 'tang', 'attacker', { enemyGeneralId: 'tang_gen_537', from: 'city_taiyuan', city: at('city_lingshiguan', 'tang', 'shatuo'), troops: 8000, finalLeg: land('虎牢关', '洛阳', '轵关', '曲沃', '临汾') }), // 待查史书出发地
    // 2026-11-26 BB续行72：幽州→太原
    B('evt_1533', '63A', 'shatuo_likeyong', 'attacker', 'lulong', 'attacker', { enemyGeneralId: 'lulong_gen_538', from: 'city_taiyuan', city: at('city_beijing', 'you', 'you'), troops: 20000, route: [p('晋阳', 37.87, 112.55), p('雁门关', 39.19, 112.87, land('大陵', '晋阳', '秀容川')), p('飞狐', 39.3487, 114.6986, land('平型关')), p('范阳', 39.48, 115.98, land('紫荆关'))], finalLeg: land() }), // 待查史书出发地
    B('evt_1536', '63A', 'yang_zhou_yangxingmi', 'attacker', 'hou_liang', 'attacker', { enemyGeneralId: 'dang_d_pangshigu', from: 'city_yangzhou', troops: 30000, route: [p('淮安', 33.5, 119.13, land())], finalLeg: land() }),
    B('evt_1537', '63A', 'cangzhou_liurengong', 'attacker', 'yichang', 'attacker', { enemyGeneralId: 'yichang_gen_539', from: 'city_beijing', city: at('city_qingchi', 'yichang', 'you'), troops: 20000, finalLeg: land() }),
    B('evt_1540', '63A', 'shatuo_likeyong', 'defender', 'hou_liang', 'defender', { enemyGeneralId: 'hou_liang_gen_540', from: 'city_taiyuan', city: at('city_taiyuan', 'shatuo', 'shatuo'), troops: 20000 }),
    // 2026-11-26 BB：通鉴卷二六三 全忠自河中趋凤翔；库无河中／永济据点 → 报缺，暂不改 from
    // 2026-11-26 UU：河中无专名，挂潼关≈39.5 km
    B('evt_1541', '63A', 'dang_d_zhuwen', 'attacker', 'tang', 'attacker', { enemyGeneralId: 'yaozhou_limaozhen', from: 'city_tongguan', city: at('city_qishan', 'qi_li', 'qi_li'), troops: 30000, route: [p('奉天', 34.53, 108.24, land())], finalLeg: land() }),
    B('evt_1542', '63A', 'dang_d_zhuwen', 'attacker', 'tang', 'attacker', { enemyGeneralId: 'lai_wangshifan', from: 'city_qishan', city: at('city_linzi', 'pinglu_wang', 'hou_liang'), troops: 30000, route: [p('长安', 34.27, 108.93), p('洛阳', 34.62, 112.45), p('开封', 34.8, 114.31), p('历下', 36.67, 117, land('奉高'))], finalLeg: land('巨里') }),
    // ── 第 63B 棒 ──
    // 2026-11-26 BB续行72：沧州→汴州
    B('evt_1545', '63B', 'cangzhou_liurengong', 'defender', 'hou_liang', 'defender', { enemyGeneralId: 'dang_d_zhuwen', from: 'city_beijing', city: at('city_qingchi', 'you', 'you'), troops: 30000, finalLeg: land() }),
    B('evt_1548', '63B', 'yingzhou_d2_licunxu', 'attacker', 'hou_liang', 'attacker', { enemyGeneralId: 'hou_liang_gen_541', from: 'city_taiyuan', troops: 20000, route: [p('铜鞮', 36.7741, 112.6675, land())], finalLeg: land() }),
    B('evt_1549', '63B', 'hou_liang_liuzhijun', 'attacker', 'tang', 'attacker', { enemyGeneralId: 'yaozhou_limaozhen', from: 'city_shayuan', troops: 20000, route: [p('金锁关', 35.19, 109.11, land()), p('真宁', 35.5, 107.94, land())], finalLeg: land() }),
    B('evt_1551', '63B', 'yingzhou_d2_licunxu', 'attacker', 'hou_liang', 'attacker', { enemyGeneralId: 'liang_d_wangjingren', from: 'city_taiyuan', troops: 20000, route: [p('井陉关', 38.02, 114, land()), p('真定', 38.130241, 114.590149), p('房子', 37.65, 114.43, land())] }),
    // 🔴 [2026-11-27 UU27] BB：房子→真定→信都（删朝歌／大名河南绕）
    B('evt_1552', '63B', 'shatuo_gen_542', 'attacker', 'hou_liang', 'attacker', { enemyGeneralId: 'dang_d_zhuwen', from: 'city_fangzi', troops: 1000, route: [p('真定', 38.130241, 114.590149, land()), p('信都', 37.55, 115.57, land())], finalLeg: land() }),
    B('evt_1553', '63B', 'yingzhou_d2_licunxu', 'attacker', 'tang', 'attacker', { enemyGeneralId: 'cangzhou_liurengong', from: 'city_taiyuan', city: at('city_beijing', 'jieyan', 'shatuo'), troops: 30000, route: [p('雁门关', 39.19, 112.87), p('飞狐', 39.3487, 114.6986, land('秀容川', '雁门关', '平型关')), p('范阳', 39.48, 115.98, land())], finalLeg: land() }),
    // 2026-11-26 BB续行72：故元城→太原
    B('evt_1556', '63B', 'yingzhou_d2_licunxu', 'attacker', 'hou_liang', 'attacker', { enemyGeneralId: 'hou_liang_gen_543', from: 'city_taiyuan', troops: 20000, route: [p('中山', 38.4708, 115.0626, land('范阳', '保定')), p('真定', 38.130241, 114.590149), p('邯郸', 36.61, 114.49)] }), // 待查史书出发地
    // 2026-11-26 BB续行72：魏州＝大名，现挂保留
    B('evt_1558', '63B', 'yingzhou_d2_licunxu', 'attacker', 'hou_liang', 'attacker', { enemyGeneralId: 'hou_liang_gen_544', from: 'city_daming', troops: 30000, route: [p('聊城', 36.4322, 115.9552, land())], finalLeg: land() }), // 待查史书出发地
    // 2026-11-26 BB续行72：望都→镇州／真定
    B('evt_1561', '63B', 'yingzhou_d2_licunxu', 'attacker', 'liao_d', 'attacker', { enemyGeneralId: 'liao_d_yelvabaoji', from: 'city_zhending', troops: 5000, route: [p('大名', 36.5138, 115.3043, land()), p('邯郸', 36.61, 114.49), p('真定', 38.130241, 114.590149, land('邯郸', '邢台', '房子'))], finalLeg: land() }), // 待查史书出发地
    // 🔴 [2026-11-27 UU27] 主人拍板：中都＝太原，改挂 city_taiyuan
    B('evt_1563', '63B', 'yingzhou_d2_licunxu', 'attacker', 'hou_liang', 'attacker', { enemyGeneralId: 'dizhou_wangyanzhang', from: 'city_zhongshan', city: at('city_dongping', 'hou_liang', 'shatuo'), troops: 20000, route: [p('真定', 38.130241, 114.590149), p('大名', 36.5138, 115.3043, land('真定', '房子', '邢台', '邯郸'))], finalLeg: land() }),
    // ── 第 64 棒 ──
    B('evt_1564', '64', 'liao_d_yelvabaoji', 'attacker', 'zubu', 'attacker', { enemyGeneralId: 'zubu_shouling', from: 'city_linhuang', troops: 20000, route: [p('应昌', 43.385052, 116.82312, land('饶乐水')), p('武川镇', 41.2661, 111.1322, land('净州塞')), p('卜古罕城', 47.8, 107.5, land())] }), // 🔴 [2026-11-27 UU26] BB：库伦1639→卜古罕城
    B('evt_1566', '64', 'liao_d_yelvabaoji', 'attacker', 'bohai', 'attacker', { enemyGeneralId: 'bohai_dayinzhuan', from: 'city_linhuang', city: at('city_ningan', 'bohai', 'liao_d'), troops: 20000, route: [p('临潢府', 43.96, 119.38, land()), p('黄龙府', 44.4278, 125.1758, land('撒儿都鲁', '达尔罕', '八面关', '宽城屯'))], finalLeg: land('敖东城') }), // 🔴 [2026-11-27 UU26] BB远程途经
    B('evt_1568', '64', 'hou_tang_gen_545', 'attacker', 'liao_d', 'attacker', { enemyGeneralId: 'liao_d_gen_546', from: 'city_zhongshan', troops: 20000 }),
    B('evt_1569', '64', 'hou_tang_gen_545', 'attacker', 'yiwu_jun', 'attacker', { enemyGeneralId: 'yiwu_jun_gen_547', from: 'city_zhending', city: at('city_zhongshan', 'yiwu_jun', 'shatuo'), troops: 20000, finalLeg: land() }),
    // ── 第 65A 棒 ──
    // ── 第 65B 棒 ──
    B('evt_1576', '65B', 'dai_d_shijingtang', 'attacker', 'hou_tang', 'attacker', { enemyGeneralId: 'hou_tang_gen_548', from: 'city_taiyuan', city: at('city_taiyuan', 'hou_jin', 'hou_jin'), troops: 30000, finalLeg: land() }),
    B('evt_1583', '65B', 'hou_jin_gen_549', 'attacker', 'chengde', 'attacker', { enemyGeneralId: 'chengde_gen_550', from: 'city_bianliang', city: at('city_zhending', 'chengde', 'hou_jin'), troops: 20000, route: [p('朝歌', 35.6, 114.18, land()), p('大名', 36.5138, 115.3043, land()), p('巨鹿', 37.22, 115.04, land())], finalLeg: land() }),
    B('evt_1585', '65B', 'hou_jin_gen_551', 'defender', 'liao_d', 'defender', { enemyGeneralId: 'liao_d_gen_28', from: 'city_bianliang', troops: 20000, finalLeg: land() }),
    B('evt_1586', '65B', 'hou_jin_gen_29', 'defender', 'liao_d', 'defender', { enemyGeneralId: 'liao_d_gen_28', from: 'city_bianliang', troops: 20000 }),
    B('evt_1587', '65B', 'hou_jin_gen_549', 'defender', 'liao_d', 'attacker', { enemyGeneralId: 'liao_d_gen_28', from: 'city_bianliang', troops: 20000, finalLeg: land() }),
    // ── 第 66 棒 ──
    // 2026-11-26 BB：旧五代史周太祖纪 威自邺率军至河中
    B('evt_1590', '66', 'hou_zhou_guowei', 'attacker', 'hou_han', 'attacker', { enemyGeneralId: 'houhan_lishouzhen', from: 'city_anyang', city: at('city_tongguan', 'lishouzhen_jun', 'hou_han'), troops: 20000, route: [p('洛阳', 34.62, 112.45, land('虎牢关')), p('函谷关', 34.615131, 110.915222, land('渑池'))] }),
    B('evt_1591', '66', 'hou_zhou_guowei', 'attacker', 'hou_han', 'attacker', { enemyGeneralId: 'hou_han_gen_552', from: 'city_tongguan', troops: 20000, route: [p('洛阳', 34.62, 112.45, land('函谷关', '渑池')), p('虎牢关', 34.81, 113.17)], finalLeg: land() }),
    // 2026-11-26 BB续行72：汴州＝开封，现挂保留
    B('evt_1593', '66', 'hou_zhou_guowei', 'attacker', 'hou_han', 'attacker', { enemyGeneralId: 'hou_han_gen_553', from: 'city_bianliang', city: at('city_qufu', 'hou_han', 'hou_zhou'), troops: 20000, route: [p('定陶', 35.200716, 115.471802, land()), p('巨野', 35.39, 116.09, land())], finalLeg: land() }), // 待查史书出发地
    B('evt_1595', '66', 'chanzhou_chairong', 'defender', 'hou_han', 'defender', { enemyGeneralId: 'xin_liuchong', from: 'city_bianliang', troops: 20000, route: [p('虎牢关', 34.81, 113.17), p('天井关', 35.27, 112.93, land())] }),
    B('evt_1597', '66', 'song_zhaokuangyin', 'attacker', 'nantang', 'attacker', { enemyGeneralId: 'chuzhou_d_huangfuhui', from: 'city_shouxian', city: at('city_qingliuguan', 'nantang', 'hou_zhou'), troops: 3000, route: [p('钟离', 32.92, 117.38), p('定远', 32.53, 117.68, land('钟离'))], finalLeg: land() }),
    B('evt_1598', '66', 'chanzhou_chairong', 'attacker', 'nantang', 'attacker', { enemyGeneralId: 'bfe_liurenshan', from: 'city_bianliang', city: at('city_shouxian', 'nantang', 'hou_zhou'), troops: 20000, route: [p('雍丘', 34.55, 114.78), p('宛丘', 33.63, 114.7, land('雍丘')), p('寝丘', 33.25, 115.05), p('顺昌', 32.9, 115.81, land('寝丘'))], finalLeg: land() }),
    B('evt_1599', '66', 'chanzhou_chairong', 'attacker', 'nantang', 'attacker', { enemyGeneralId: 'nantang_gen_554', from: 'city_shouxian', city: at('city_yangzhou', 'nantang', 'hou_zhou'), troops: 20000, route: [p('钟离', 32.92, 117.38, land()), p('盱眙', 33.011, 118.497, land()), p('三阿', 33.05, 119.17, land())] }),
    B('evt_1601', '66', 'song_zhaokuangyin', 'attacker', 'zhao_yi', 'attacker', { enemyGeneralId: 'zhao_yi_gen_555', from: 'city_bianliang', city: at('city_tianjinguan', 'zhao_yi', 'song'), troops: 20000, route: [p('虎牢关', 34.81, 113.17, land()), p('获嘉', 35.26, 113.66, land())] }),
    B('evt_1604', '66', 'song_gen_556', 'attacker', 'wuping', 'attacker', { enemyGeneralId: 'wuping_gen_557', from: 'city_bianliang', city: at('city_wuling', 'machu', 'song'), troops: 20000, route: [p('许昌', 34.02, 113.85), p('襄阳', 32.01, 112.12, land('新郑', '许昌', '郾城', '悬瓠', '宛城', '新野')), p('江陵', 30.35, 112.18, land('郊郢', '当阳'))], finalLeg: land() }),
    B('evt_1605', '66', 'song_gen_558', 'attacker', 'hou_shu', 'attacker', { enemyGeneralId: 'hou_shu_gen_559', from: 'city_ying', city: at('city_baidicheng2', 'hou_shu', 'song'), troops: 20000, route: [p('夷陵', 30.7, 111.28, land()), p('归州', 30.98, 110.75, land())], finalLeg: land() }),
    B('evt_1606', '66', 'song_gen_560', 'attacker', 'hou_shu', 'attacker', { enemyGeneralId: 'hou_shu_gen_561', from: 'city_changan', city: at('city_jianmenguan', 'hou_shu', 'song'), troops: 30000, loserTroops: 25000, route: [p('大散关', 34.28, 106.95), p('南郑', 33.07, 107.02, land())], finalLeg: land() }),
    B('evt_1608', '66', 'song_gen_562', 'attacker', 'xingguo_jun', 'attacker', { enemyGeneralId: 'xingguo_jun_gen_563', from: 'city_jianmenguan', troops: 20000, route: [p('涪城', 31.482545, 104.718933, land()), p('鹿头关', 31.32549, 104.172363)], finalLeg: land('鹿头关') }),
    // ── 第 66B 棒 ──
    // ── 第 67 棒 ──
    B('evt_1613', '67', 'song_gen_564', 'attacker', 'nanhan', 'attacker', { enemyGeneralId: 'nanhan_gen_565', from: 'city_lingqu', city: at('city_panyu', 'nanhan', 'song'), troops: 20000, route: [p('临贺', 24.4, 111.55, land()), p('湟溪关', 24.16, 113.38, land()), p('清远', 23.68, 113.06, land())], finalLeg: land() }),
    B('evt_1617', '67', 'song_gen_562', 'attacker', 'nantang', 'attacker', { enemyGeneralId: 'nantang_gen_566', from: 'city_ying', troops: 30000, loserTroops: 20000, route: [p('武昌', 30.53, 114.32, land('监利', '巴陵')), p('柴桑', 29.6802, 115.9964, land('樊口', '蕲春')), p('皖口', 30.51, 117.04)], finalLeg: land() }),
    B('evt_1618', '67', 'song_gen_562', 'attacker', 'nantang', 'attacker', { enemyGeneralId: 'nantang_gen_567', from: 'city_jiuzi', city: at('city_nanjing', 'nantang', 'song'), troops: 30000, finalLeg: land() }),
    B('evt_1622', '67', 'song_zhaoguangyi', 'attacker', 'hou_han', 'attacker', { enemyGeneralId: 'hou_han_gen_568', from: 'city_bianliang', city: at('city_taiyuan', 'hou_han', 'song'), troops: 20000, route: [p('天井关', 35.27, 112.93, land('朝歌', '获嘉')), p('长子', 36.148974, 113.008118, land())], finalLeg: land('铜鞮') }),
    B('evt_1623', '67', 'song_zhaoguangyi', 'attacker', 'liao_d', 'defender', { enemyGeneralId: 'yel_yelvxiuge', from: 'city_taiyuan', city: at('city_beijing', 'liao_d', 'liao_d'), troops: 30000, route: [p('井陉关', 38.02, 114), p('真定', 38.130241, 114.590149, land('井陉关')), p('保定', 38.87, 115.48, land('中山'))], finalLeg: land() }),
    B('evt_1624', '67', 'heng1_yangye', 'defender', 'liao_d', 'defender', { enemyGeneralId: 'liao_d_xiaoduli', from: 'city_yanmenguan', city: at('city_yanmenguan', 'song', 'song'), troops: 5000, finalLeg: land() }),
    // 2026-11-26 BB：宋史夏国传 尹宪与曹光实自夏州袭破地斤泽
    B('evt_1628', '67', 'song_gen_569', 'attacker', 'dangxiang', 'attacker', { enemyGeneralId: 'xiazhou_lijiqian', from: 'city_tongwancheng', troops: 3000, route: [p('保安军', 36.82, 108.77, land()), p('靖边堡', 37.5685, 108.8608, land())] }),
    B('evt_1630', '67', 'song_gen_562', 'attacker', 'liao_d', 'defender', { enemyGeneralId: 'yel_yelvxiuge', from: 'city_baoding', troops: 20000, route: [p('范阳', 39.48, 115.98, land())] }),
    B('evt_1631', '67', 'heng1_yangye', 'defender', 'liao_d', 'attacker', { enemyGeneralId: 'bfe_xiaotalin', from: 'city_yanmenguan', troops: 30000, route: [p('宁武关', 39.05, 112.24, land('秀容川', '晋阳'))] }),
    B('evt_1632', '67', 'song_lijilong', 'defender', 'liao_d', 'defender', { enemyGeneralId: 'yel_yelvxiuge', from: 'city_zhongshan', troops: 20000, finalLeg: land() }),
    // ── 第 68 棒 ──
    B('evt_1637', '68', 'goryeo_gen_571', 'defender', 'liao_d', 'defender', { enemyGeneralId: 'liao_d_gen_570', from: 'city_xicheng', city: at('city_xicheng', 'goryeo', 'goryeo'), troops: 8000 }),
    B('evt_1639', '68', 'zhe_d_zheyuqing', 'defender', 'liao_d', 'defender', { city: at('city_fuzhou_fugu', 'song', 'song'), enemyGeneralId: 'liao_d_handewei', from: 'city_fuzhou_fugu', troops: 20000, route: [p('恶阳岭', 39.91, 111.65, land('善无')), p('偏头关', 39.43, 111.5, land())], finalLeg: land() }),
    B('evt_1643', '68', 'changshan_yangyanzhao', 'defender', 'liao_d', 'defender', { enemyGeneralId: 'bfe_cb_liao_d_1', from: 'city_baoding', city: at('city_baoding', 'song', 'song'), troops: 3000 }),
    B('evt_1646', '68', 'song_peiji', 'defender', 'dangxiang', 'attacker', { enemyGeneralId: 'xiazhou_lijiqian', from: 'city_lingzhou', city: at('city_lingzhou', 'song', 'dangxiang'), troops: 30000 }),
    B('evt_1647', '68', 'liugubu_gen_572', 'defender', 'dangxiang', 'defender', { enemyGeneralId: 'xiazhou_lijiqian', from: 'city_wuwei', city: at('city_wuwei', 'liugubu', 'liugubu'), troops: 30000, finalLeg: land() }),
    B('evt_1648', '68', 'song_lijilong', 'defender', 'liao_d', 'defender', { enemyGeneralId: 'bfe_xiaotalin', from: 'city_puyang', city: at('city_puyang', 'song', 'song'), troops: 20000, finalLeg: land() }),
    B('evt_1654', '68', 'liao_d_gen_31', 'attacker', 'goryeo', 'attacker', { enemyGeneralId: 'goryeo_gen_573', from: 'city_liaoyang', troops: 30000, route: [p('乌骨城', 40.7685, 123.9395), p('龙湾', 40.1967, 124.5306, land('乌骨城'))] }),
    B('evt_1662', '68', 'goryeo_jianghanzan', 'defender', 'liao_d', 'defender', { enemyGeneralId: 'liao_d_xiaopaiya', from: 'city_kaesong', city: at('city_longwan', 'goryeo', 'goryeo'), troops: 12000, route: [p('乌骨城', 40.7685, 123.9395, land())], finalLeg: land() }),
    // 2026-11-26 BB/CC：辽史圣宗纪 班师至龟州遇伏；同将接上一场
    B('evt_1663', '68', 'goryeo_jianghanzan', 'defender', 'liao_d', 'defender', { enemyGeneralId: 'liao_d_xiaopaiya', from: 'city_kaesong', city: at('city_guizhou', 'goryeo', 'goryeo'), troops: 30000, finalLeg: land() }),
    // ── 第 68B 棒 ──
    // ── 第 68 棒（续） ──
    B('evt_1672', '68', 'dangxiang_liyuanhao', 'attacker', 'ganzhou_huihu', 'attacker', { enemyGeneralId: 'ganzhou_huihu_gen_574', from: 'city_xingqingfu2', city: at('city_zhangye', 'ganzhou_huihu', 'dangxiang'), troops: 20000, finalLeg: land() }),
    // ── 第 69 棒 ──
    B('evt_1683', '69', 'zhai_han_diqing', 'defender', 'dangxiang', 'defender', { enemyGeneralId: 'dangxiang_liyuanhao', from: 'city_baoanjun', city: at('city_baoanjun', 'song', 'song'), troops: 5000 }),
    B('evt_1684', '69', 'bfe_liuping', 'defender', 'dangxiang', 'attacker', { enemyGeneralId: 'dangxiang_liyuanhao', from: 'city_fushi', troops: 30000, loserTroops: 10000 }),
    B('evt_1686', '69', 'song_renfu', 'defender', 'dangxiang', 'attacker', { enemyGeneralId: 'dangxiang_liyuanhao', from: 'city_xingqing', troops: 30000, loserTroops: 18000 }),
    B('evt_1687', '69', 'song_gen_575', 'defender', 'dangxiang', 'attacker', { enemyGeneralId: 'dangxiang_liyuanhao', from: 'city_xiaoguan', troops: 30000, loserTroops: 10000, finalLeg: land() }),
    B('evt_1688', '69', 'song_gen_576', 'defender', 'dangxiang', 'defender', { enemyGeneralId: 'dangxiang_liyuanhao', from: 'city_xiaoguan', city: at('city_xiaoguan', 'song', 'song'), troops: 5000 }),
    // 2026-11-26 BB 规矩8：史无明文；最近本方 → 延恩
    // 2026-11-26 BB续行72：河曲→兴庆府
    B('evt_1690', '69', 'dangxiang_liyuanhao', 'defender', 'liao_d', 'defender', { enemyGeneralId: 'liao_d_gen_577', from: 'city_xingqingfu2', troops: 20000, route: [p('统万城', 38.024286, 109.14917, land('静塞', '朐衍', '长泽')), p('榆林', 38.3567, 109.7644, land())] }),
    // ── 第 70 棒 ──
    // 邕州→晋兴；昆仑关战场在宾州 50km 内→挂宾州；两 cityId，两场都留
    // ── 第 71A 棒 ──
    // ── 第 71B 棒 ──
    B('evt_1700', '71B', 'gen_robert_guiscard', 'attacker', 'jiaohuangguo', 'attacker', { enemyGeneralId: 'luoma_diguo_leo_ix', from: 'city_meierfei', troops: 3500, route: [p('特罗亚', 41.3769, 15.4636, land())], finalLeg: land() }),
    B('evt_1707', '71B', 'gen_robert_guiscard', 'attacker', 'baizanting', 'attacker', { enemyGeneralId: 'baizanting_shouling', from: 'city_meierfei', city: at('city_messina', 'baizanting', 'xixiliwangguo'), troops: 5000, route: [p('科森扎', 39.3, 16.25, land()), p('米莱托', 38.61, 16.06, land())], finalLeg: land() }),
    // 2026-11-26：马拉特拉书二·十 罗杰与兄同驻雷焦夜渡；雷焦＝上一场战场，fromPrevField，不新建据点
    B('evt_1708', '71B', 'gen_roger_i', 'attacker', 'kalbids', 'attacker', { enemyGeneralId: 'kalbids_ibnhawwas', from: 'city_meierfei', city: at('city_messina', 'kalbids', 'xixiliwangguo'), troops: 1000, fromPrevField: true, finalLeg: land() }),
    B('evt_1710', '71B', 'gen_roger_i', 'defender', 'zirids', 'defender', { enemyGeneralId: 'zirids_gen_585', from: 'city_messina', troops: 1000, route: [p('卡塔纳', 37.5, 15.09, land())], finalLeg: land() }),
    // ── 第 71C 棒 ──
    B('evt_1693', '71C', 'gaolu_conqueror', 'attacker', 'brionne', 'attacker', { enemyGeneralId: 'brionne_gen_586', from: 'city_rouen', troops: 10000, route: [p('阿夫勒尔', 49.51, 0.2)] }),
    B('evt_1703', '71C', 'gwynedd_gen_587', 'attacker', 'yinggelan', 'attacker', { enemyGeneralId: 'yinggelan_gen_588', from: 'city_buyiersi', city: at('city_geluosite', 'yinggelan', 'yinggelan'), troops: 4000, route: [p('格洛斯特', 51.86, -2.24, land())] }),
    // evt_1709 尼萨河海战：第29轮撤入支线池（全库 JSON 保留）
    B('evt_1713', '71C', 'gaolu_conqueror', 'attacker', 'yinggelan', 'attacker', { enemyGeneralId: 'bfe_harold_godwinson', from: 'city_saint_valery', troops: 9500, loserTroops: 9000, route: [p('佩文西', 50.82, 0.28, sea('佩文西'))] }),
    B('evt_1716', '71C', 'gaolu_conqueror', 'attacker', 'yinggelan', 'attacker', { enemyGeneralId: 'yinggelan_gen_590', from: 'city_lundun', city: at('city_york', 'yinggelan', 'yinggelan'), troops: 10000, route: [p('斯坦福', 52.65, -0.48, land()), p('林肯', 53.23, -0.54, land())], finalLeg: land() }), // 🔴 [2026-11-27 UU28] BB：诺曼驻军守约克，年末威廉收复
    // ── 第 72A 棒 ──
    // 2026-11-26 BB 规矩8：史无明文；最近本方 → 尼西比斯
    B('evt_1717', '72A', 'seljuq_gen_592', 'attacker', 'baizanting', 'attacker', { enemyGeneralId: 'baizanting_gen_593', from: 'city_nixibisi', troops: 8000, route: [p('阿赫拉特', 38.75, 42.49, land()), p('埃尔津詹', 39.75, 39.49, land('兰德亚'))], finalLeg: land() }),
    B('evt_1718', '72A', 'kumisi_aerpu', 'defender', 'baizanting', 'defender', { enemyGeneralId: 'baizanting_gen_594', from: 'city_alepo', troops: 25000, route: [p('埃德萨', 37.15, 38.7825, land('泽乌格马')), p('阿米达', 37.91, 40.23, land()), p('阿赫拉特', 38.75, 42.49, land('塔龙'))], finalLeg: land() }),
    // ── 第 72B 棒 ──
    B('evt_1719', '72B', 'didao_wangshao', 'attacker', 'gusiluo', 'attacker', { enemyGeneralId: 'gusiluo_gen_595', from: 'city_qishan', troops: 10000, route: [p('汧源', 34.89, 106.86), p('陇城', 35.03, 105.91), p('天水', 34.58, 105.73, land('汧源', '陇城'))], finalLeg: land() }),
    B('evt_1720', '72B', 'didao_wangshao', 'attacker', 'gusiluo', 'attacker', { enemyGeneralId: 'tubo_muzheng', from: 'city_longxi', city: at('city_fuhan', 'gusiluo', 'song'), troops: 15000, route: [p('狄道', 35.37, 103.86, land())], finalLeg: land() }),
    B('evt_1721', '72B', 'didao_wangshao', 'defender', 'gusiluo', 'defender', { enemyGeneralId: 'tubo_muzheng', from: 'city_fuhan', troops: 20000, route: [p('狄道', 35.37, 103.86, land())] }),
    // ── 第 73A 棒 ──
    B('evt_1728', '73A', 'song_gen_32', 'attacker', 'dangxiang', 'defender', { enemyGeneralId: 'dangxiang_gen_596', from: 'city_fangqu', city: at('city_lingzhou', 'dangxiang', 'dangxiang'), troops: 20000, route: [p('静塞', 37.448637, 106.6745, land())], finalLeg: land() }),
    B('evt_1730', '73A', 'song_gen_598', 'defender', 'dangxiang', 'attacker', { enemyGeneralId: 'dangxiang_gen_597', from: 'city_yongle', city: at('city_yongle', 'song', 'dangxiang'), troops: 30000 }),
    B('evt_1752', '73A', 'song_gen_33', 'attacker', 'gusiluo', 'attacker', { enemyGeneralId: 'gusiluo_gen_599', from: 'city_fuhan', city: at('city_ledou', 'gusiluo', 'song'), troops: 30000, route: [p('皋兰', 36.062422, 103.765869, land()), p('允吾', 36.301845, 102.897949, land())], finalLeg: land() }),
    B('evt_1769', '73A', 'song_gen_600', 'attacker', 'dangxiang', 'defender', { enemyGeneralId: 'dangxiang_gen_601', from: 'city_lintao', troops: 10000 }),
    // ── 第 73B 棒 ──
    B('evt_1756', '73B', 'woju_yinguan', 'attacker', 'dajin', 'attacker', { enemyGeneralId: 'dajin_gen_602', from: 'city_kaesong', city: at('city_hamhung', 'dajin', 'goryeo'), troops: 30000, finalLeg: land() }),
    B('evt_1764', '73B', 'dajin_wanyanaguda', 'attacker', 'liao_d', 'attacker', { enemyGeneralId: 'liao_d_gen_603', from: 'city_huining', troops: 1200, route: [p('辽宾州', 44.85, 125.75)], finalLeg: land('辽宾州') }),
    B('evt_1765', '73B', 'dajin_wanyanaguda', 'attacker', 'liao_d', 'attacker', { enemyGeneralId: 'liao_d_tianzuodi', from: 'city_boduo', troops: 20000, route: [p('辽宾州', 44.85, 125.75, land())], finalLeg: land() }),
    // ── 第 74 棒 ──
    B('evt_1770', '74', 'song_gen_604', 'defender', 'fangla', 'attacker', { enemyGeneralId: 'fangla_fangla', from: 'city_hangzhou', city: at('city_hangzhou', 'song', 'fangla'), troops: 30000 }),
    B('evt_1771', '74', 'song_gen_605', 'attacker', 'songjiang_jun', 'attacker', { enemyGeneralId: 'songjiang_jun_gen_606', from: 'city_huaiyin', troops: 1000, route: [p('沭阳', 34.12, 118.79, land()), p('郯城', 34.549568, 118.317261, land())], finalLeg: land() }),
    B('evt_1775', '74', 'yizhou_wanyanloushi', 'attacker', 'liao_d', 'attacker', { enemyGeneralId: 'liao_d_tianzuodi', from: 'city_datong', troops: 20000, finalLeg: land() }),
    B('evt_1776', '74', 'song_wangbing', 'defender', 'dajin', 'attacker', { enemyGeneralId: 'mohe_wanyanzonghan', from: 'city_taiyuan', city: at('city_taiyuan', 'song', 'dajin'), troops: 30000 }),
    B('evt_1777', '74', 'song_gen_605', 'defender', 'dajin', 'attacker', { enemyGeneralId: 'mohe_wanyanzonghan', from: 'city_nanyang', city: at('city_bianliang', 'song', 'dajin'), troops: 30000, route: [p('长子', 36.148974, 113.008118, land('铜鞮')), p('天井关', 35.27, 112.93, land()), p('虎牢关', 34.81, 113.17, land('获嘉'))], finalLeg: land() }),
    // ── 第 75 棒 ──
    // 2026-11-26 BB：宋史韩世忠传 兀术自临安北趋建康，世忠邀击黄天荡
    B('evt_1780', '75', 'sizhou_hanshizhong', 'attacker', 'dajin', 'draw', { enemyGeneralId: 'jurchen_wanyanzongbi', from: 'city_yangzhou', troops: 20000 }),
    B('evt_1781', '75', 'song_zhangjun', 'defender', 'dajin', 'attacker', { enemyGeneralId: 'yizhou_wanyanloushi', from: 'city_hanzhong', troops: 30000, route: [p('奉天', 34.53, 108.24, land()), p('渭南', 34.5, 109.51, land())] }),
    B('evt_1782', '75', 'fengzhou_wujie', 'defender', 'dajin', 'defender', { enemyGeneralId: 'jurchen_wanyanzongbi', from: 'city_dasanguan', city: at('city_dasanguan', 'song', 'song'), troops: 3000, route: [p('大散关', 34.28, 106.95, land())] }),
    B('evt_1784', '75', 'fengzhou_wujie', 'defender', 'dajin', 'attacker', { enemyGeneralId: 'dajin_gen_607', from: 'city_huixian', city: at('bf_ziwu', 'song', 'song'), troops: 30000, route: [p('子午谷', 33.31223, 108.124695, land('略阳', '南郑', '兴势山'))] }),
    B('evt_1785', '75', 'fengzhou_wujie', 'defender', 'dajin', 'defender', { enemyGeneralId: 'jurchen_wanyanzongbi', from: 'city_huixian', city: at('city_huixian', 'song', 'song'), troops: 10000  }),
    B('evt_1786', '75', 'yanchuan_d_yuefei', 'attacker', 'liu_qi', 'attacker', { enemyGeneralId: 'liu_qi_gen_608', from: 'city_wuchang', city: at('city_xiangyang', 'liu_qi', 'song'), troops: 30000, route: [p('竟陵', 30.662, 113.166, land()), p('郊郢', 31.16, 112.58, land())], finalLeg: land() }),
    B('evt_1787', '75', 'yanchuan_d_yuefei', 'attacker', 'zhongxiang', 'attacker', { enemyGeneralId: 'zhongxiang_gen_609', from: 'city_xiangyang', city: at('city_dingkou', 'zhongxiang', 'song'), troops: 30000, route: [p('随州', 31.71, 113.36), p('武昌', 30.53, 114.32), p('巴陵', 29.35, 113.13, land())], finalLeg: land() }),
    B('evt_1792', '75', 'yingzhou_d_liuqi', 'defender', 'dajin', 'defender', { enemyGeneralId: 'jurchen_wanyanzongbi', from: 'city_shunchang', city: at('city_shunchang', 'song', 'song'), troops: 17500 }),
    B('evt_1793', '75', 'yanchuan_d_yuefei', 'defender', 'dajin', 'defender', { enemyGeneralId: 'jurchen_wanyanzongbi', from: 'city_wuchang', troops: 30000, loserTroops: 15000, route: [p('武胜关', 31.83, 114.01, land()), p('悬瓠', 33.01, 114.36, land())], finalLeg: land() }),
    B('evt_1794', '75', 'song_gen_610', 'defender', 'dajin', 'defender', { enemyGeneralId: 'jurchen_wanyanzongbi', from: 'city_yancheng2', city: at('city_xuchang', 'song', 'song'), troops: 20000, finalLeg: land() }),
    // ── 第 76 棒 ──
    B('evt_1814', '76', 'song_gen_611', 'attacker', 'dajin', 'attacker', { enemyGeneralId: 'dajin_gen_612', from: 'city_gusu', troops: 3000, route: [p('石臼岛', 35.42, 119.55, land())], finalLeg: sea() }),
    B('evt_1815', '76', 'song_gen_35', 'defender', 'dajin', 'defender', { enemyGeneralId: 'dajin_gen_613', from: 'city_nanjing', troops: 18000, finalLeg: land() }),
    // 2026-11-26 BB 规矩8：史无明文；济南一带本方最近 → 石臼岛（历城当年非宋）
    B('evt_1816', '76', 'changshaguo_xinqiji', 'attacker', 'dajin', 'attacker', { enemyGeneralId: 'dajin_gen_614', from: 'city_shijiudao', troops: 1000, route: [p('奉高', 36.15, 117.05, land()), p('曲阜', 35.6, 116.98, land())] }),
    B('evt_1817', '76', 'song_lixianzhong', 'defender', 'dajin', 'attacker', { enemyGeneralId: 'dajin_gen_615', from: 'city_shouxian', city: at('city_xucheng', 'song', 'dajin'), troops: 30000, route: [p('钟离', 32.92, 117.38, land())], finalLeg: land() }),
    // ── 第 77 棒 ──
    B('evt_1821', '77', 'ayoubu_salaheding', 'defender', 'yelusalengwg', 'draw', { enemyGeneralId: 'yelusalengwg_amalric', from: 'city_yalishanda', city: at('city_yalishanda', 'fatimids', 'fatimids'), troops: 10000 }),
    // 2026-11-26 BB续行72：史无明文挂大马士革
    // 2026-11-26 BB续行72：史无明文 · 大马士革
    B('evt_1829', '77', 'ayoubu_salaheding', 'defender', 'antiaokegongguo', 'defender', { enemyGeneralId: 'antiaokegongguo_gen_616', from: 'city_damasikusi', troops: 10000, route: [p('加沙', 31.5017, 34.4668), p('大马士革', 33.5131, 36.3094), p('埃梅萨', 34.73, 36.71, land())], finalLeg: land() }), // 待查史书出发地
    B('evt_1830', '77B', 'lombard_league_gen_617', 'defender', 'asikanani', 'defender', { enemyGeneralId: 'gen_frederick_i_nuremberg', from: 'city_milan', troops: 30000, finalLeg: land() }),
    // ── 第 78A 棒 ──
    // ── 第 78B 棒 ──
    B('evt_1831', '78B', 'luomu_gen_618', 'defender', 'baizanting', 'defender', { enemyGeneralId: 'baizanting_gen_36', from: 'city_yikeniwumu', city: at('city_kailaina', 'luomu', 'luomu'), troops: 20000 }),
    // ── 第 79 棒 ──
    B('evt_1832', '79', 'ayoubu_salaheding', 'attacker', 'yelusalengwg', 'defender', { enemyGeneralId: 'gen_baodewen_iv', from: 'city_mengfeisi', troops: 4500, route: [p('阿里什', 31.13, 33.8), p('加沙', 31.5017, 34.4668, land('佩鲁西姆', '阿里什'))], finalLeg: land() }),
    B('evt_1833', '79', 'ayoubu_gen_619', 'defender', 'yelusalengwg', 'defender', { enemyGeneralId: 'yelusalengwg_shouling', from: 'city_emesa', troops: 6000, finalLeg: land() }),
    B('evt_1834', '79', 'ayoubu_salaheding', 'attacker', 'yelusalengwg', 'attacker', { enemyGeneralId: 'gen_baodewen_iv', from: 'city_damasikusi', troops: 6000, route: [p('贝鲁特', 33.89, 35.5, land())] }),
    // 2026-11-26 BB：巴哈丁萨拉丁传 1182 自大马士革南下
    B('evt_1837', '79', 'ayoubu_salaheding', 'attacker', 'yelusalengwg', 'defender', { enemyGeneralId: 'gen_baodewen_iv', from: 'city_damasikusi', troops: 10000, route: [p('阿卡', 32.92139, 35.06889, land())], finalLeg: land() }),
    // 2026-11-26 BB续行72：哈丁→大马士革
    B('evt_1843', '79', 'ayoubu_salaheding', 'attacker', 'saipulusi', 'attacker', { enemyGeneralId: 'saipulusi_juyi', from: 'city_damasikusi', troops: 30000, loserTroops: 19000, finalLeg: land() }), // 待查史书出发地
    B('evt_1844', '79', 'ayoubu_salaheding', 'attacker', 'antioch_principality', 'attacker', { enemyGeneralId: 'antioch_principality_shouling', from: 'city_ake', city: at('city_latajiya', 'antioch_principality', 'ayoubu'), troops: 15000, route: [p('推罗', 33.2709, 35.1962), p('埃梅萨', 34.73, 36.71, land('推罗', '巴勒贝克'))], finalLeg: land() }),
    B('evt_1847', '79', 'ayoubu_salaheding', 'attacker', 'yinggelan', 'defender', { enemyGeneralId: 'yinggelan_lionheart', from: 'city_ake', troops: 11200  }),
    // ── 第 79B 棒 ──
    B('evt_1848', '79B', 'bfe_muhammad_ghur', 'attacker', 'zhelouqi', 'attacker', { enemyGeneralId: 'zhelouqi_puliteweilajie', from: 'city_jiaseni', troops: 30000, route: [p('喀布尔', 34.55, 69.2), p('白沙瓦', 34.01, 71.52, land('喀布尔', '难揭')), p('拉合尔', 31.55, 74.35, land('阿托克', '古杰兰瓦拉')), p('巴廷达', 30.2263, 74.6305, land('费罗兹普尔'))], finalLeg: land('安巴拉') }),
    // ── 第 80 棒 ──
    B('evt_1852', '80', 'menggu_d_chengjisihan', 'attacker', 'tatar', 'attacker', { enemyGeneralId: 'tatar_mieguzhen', from: 'city_kerulen', troops: 12000, route: [p('巴勒渚纳', 48.85, 114.6)], finalLeg: land() }), // UU24／DD：巴拉斯城 1196 显示
    // 2026-11-26 BB 规矩8：史无明文；最近本方 → 乌利洪
    B('evt_1857', '80', 'menggu_d_chengjisihan', 'attacker', 'zhadalan', 'attacker', { enemyGeneralId: 'zhadalan_zhamuhe', from: 'city_wulihong', troops: 20000, route: [p('捕鱼儿海', 48.061537, 117.78717, land()), p('俱轮泊', 49.251593, 118.262329, land())] }),
    B('evt_1859', '80', 'menggu_d_chengjisihan', 'attacker', 'kereyid', 'attacker', { enemyGeneralId: 'kereyid_wanghan', from: 'city_kerulen', troops: 5000, route: [p('捕鱼儿海', 48.061537, 117.78717, land()), p('巴彦图门', 48.053, 114.538, land()), p('温都尔汗', 47.262466, 110.717468, land('巴拉斯城'))], finalLeg: land('曲雕阿兰') }),
    // ── 第 81A 棒 ──
    B('evt_1867', '81A', 'menggu_d_chengjisihan', 'attacker', 'dajin', 'attacker', { city: at('city_xinghe', 'dajin', 'menggu_d'), enemyGeneralId: 'dajin_wanyanchengyu', from: 'city_kerulen', troops: 30000, route: [p('应昌', 43.385052, 116.82312, land('曲雕阿兰', '温都尔汗', '乌里雅斯太', '巴彦乌拉')), p('昌州', 41.65, 115.25, land('上都')), p('兴和城', 41.15, 114.7, land())] }),
    B('evt_1871', '81A', 'menggu_d_gen_620', 'attacker', 'dajin', 'attacker', { enemyGeneralId: 'dajin_gen_621', from: 'city_xinghe', city: at('city_beijing', 'dajin', 'menggu_d'), troops: 20000, route: [p('宣化', 40.609, 115.052, land()), p('居庸关', 40.28, 116.06, land())], finalLeg: land() }),
    // ── 第 81B 棒 ──
    // 🔴 [2026-11-27 UU27] 改挂 city_sailan（坐标校 42.85,68.30）
    B('evt_1875', '81B', 'bfe_chagatai', 'attacker', 'huarazim', 'attacker', { enemyGeneralId: 'dayuzi_yinalechihei', from: 'city_emil', city: at('city_sailan', 'huarazim', 'menggu_d'), troops: 30000, loserTroops: 10000, route: [p('阿力麻里', 44.1916, 80.7017, land()), p('八剌沙衮', 42.8, 75.2667, land())] }),
    // 2026-11-26：《史集》成吉思汗自讹答剌城下分兵西进；讹答剌＝上一场战场 → fromPrevField；途经只留札儿努黑
    B('evt_1876', '81B', 'menggu_d_chengjisihan', 'attacker', 'huarazim', 'attacker', { enemyGeneralId: 'huarazim_mohemo', from: 'city_turkestan', city: at('city_bukhara', 'huarazim', 'menggu_d'), troops: 30000, loserTroops: 11000, fromPrevField: true, route: [p('札儿努黑', 40.65, 65.55, land('讹答剌', '柘折城', '康卡', '吉扎克'))], finalLeg: land() }),
    B('evt_1878', '81B', 'wuliangha_subutai', 'attacker', 'gelujiya', 'attacker', { enemyGeneralId: 'gelujiya_ivane', from: 'city_dabulishi', troops: 30000, route: [p('巴尔达', 40.38, 47.12, land('胡达费林')), p('第比利斯', 41.72, 44.79, land())] }),
    B('evt_1879', '81B', 'wuliangha_subutai', 'attacker', 'luosi', 'attacker', { enemyGeneralId: 'bfe_mstislav_kiev', from: 'city_dibilisi', troops: 24000, route: [p('马贾尔', 44.8, 44.15, land()), p('塔纳伊斯', 47.23, 39.7, land())], finalLeg: land() }),
    B('evt_1881', '81B', 'huarazim_jalal', 'attacker', 'gelujiya', 'attacker', { city: at('city_ailiwen', 'gelujiya', 'huarazim'), enemyGeneralId: 'gelujiya_ivane', from: 'city_dabulishi', troops: 30000, loserTroops: 18500, route: [p('纳希切万', 39.21, 45.41, land()), p('埃里温', 40.18, 44.51, land())] }), // 2026-12-18 CC：补战后当场换旗
    // ── 第 81C 棒 ──
    B('evt_1882', '81C', 'menggu_d_chengjisihan', 'attacker', 'dangxiang', 'attacker', { enemyGeneralId: 'weiming_weiminglinggong', from: 'city_zhangye', city: at('city_lingzhou', 'dangxiang', 'menggu_d'), troops: 20000, route: [p('姑臧', 37.93, 102.64, land('删丹', '番禾')), p('鸣沙', 37.51, 105.18, land('赤乌堡', '媪围'))], finalLeg: land() }),
    B('evt_1883', '81C', 'menggu_d_chengjisihan', 'attacker', 'dangxiang', 'attacker', { enemyGeneralId: 'dangxiang_gen_622', from: 'city_lingzhou', city: at('city_xingqingfu2', 'dangxiang', 'menggu_d'), troops: 20000, finalLeg: land() }),
    B('evt_1884', '81C', 'menggu_d_gen_623', 'defender', 'dajin', 'attacker', { enemyGeneralId: 'xiqin_wanyanchenheshang', from: 'city_zhedi', troops: 1000, finalLeg: land() }),
    B('evt_1887', '81C', 'menggu_d_salita', 'attacker', 'goryeo', 'defender', { enemyGeneralId: 'goryeo_piaoxi', from: 'city_liaoyang', city: at('city_guizhou', 'goryeo', 'goryeo'), troops: 5000, route: [p('龙湾', 40.1967, 124.5306)] }),
    // ── 第 82 棒 ──
    B('evt_1873', '82', 'yiyang_d_mengzongzheng', 'defender', 'dajin', 'defender', { enemyGeneralId: 'dajin_wanyaneke', from: 'city_zaoyang', city: at('city_zaoyang', 'song', 'song'), troops: 8000 }),
    // 2026-11-26 BB归属：城ID配错→钧州代理新郑
    B('evt_1888', '82', 'borjigin_tuolei', 'attacker', 'dajin', 'attacker', { enemyGeneralId: 'dajin_wanyanheda', from: 'city_hanzhong', city: at('city_xuchang', 'dajin', 'menggu_d'), troops: 30000, route: [p('兴势山', 33.352, 107.582, land()), p('安康', 32.68, 109.02, land('子午谷')), p('宛城', 32.955682, 112.516479, land())] }),
    B('evt_1889', '82', 'wuliangha_subutai', 'attacker', 'dajin', 'attacker', { enemyGeneralId: 'dajin_gen_624', from: 'city_xuchang', city: at('city_bianliang', 'dajin', 'menggu_d'), troops: 30000, route: [p('新郑', 34.4, 113.74, land())], finalLeg: land() }),
    B('evt_1890', '82', 'zaoyang_d_menggong', 'attacker', 'dajin', 'attacker', { enemyGeneralId: 'dajin_wanyan_zhongde', from: 'city_xiangyang', city: at('city_xuanhu', 'dajin', 'menggu_d'), troops: 30000, route: [p('新野', 32.52, 112.36), p('宛城', 32.955682, 112.516479, land('新野'))], finalLeg: land() }),
    // 2026-11-27 阶段四：双屏第 2 锚点「集宁」
    B('evt_1891', '82', 'menggu_d_gen_625', 'attacker', 'song', 'attacker', { enemyGeneralId: 'song_gen_626', from: 'city_karakorum', city: at('city_luoyang', 'menggu_d', 'menggu_d'), troops: 20000, route: [p('集宁', 41.03, 113.1, land()), p('获嘉', 35.26, 113.66, land())], finalLeg: land('虎牢关') }),
    B('evt_1894', '82D', 'gen_batu', 'attacker', 'ouka', 'attacker', { enemyGeneralId: 'gen_yuri_ryazan', from: 'city_bolghar', city: at('city_liangzan', 'ouka', 'jinzhang'), troops: 30000, loserTroops: 5000 }), // UU24／DD：删 1237 无城的沃罗涅日
    B('evt_1895', '82D', 'gen_batu', 'attacker', 'suzidaer', 'attacker', { enemyGeneralId: 'suzidaer_yuri_ii', from: 'city_liangzan', troops: 15000, loserTroops: 10000, route: [p('弗拉基米尔', 56.13, 40.4)] }),
    // 2026-11-26：途经改挂库内已连路的切尔尼戈夫据点坐标（原 51.5,31.3 为裸坐标）
    B('evt_1897', '82D', 'gen_batu', 'attacker', 'luosi', 'attacker', { enemyGeneralId: 'luosi_dmytro', from: 'city_oleshky', city: at('city_jifu', 'luosi', 'jinzhang'), troops: 30000, loserTroops: 5000, route: [p('切尔尼戈夫', 51.49, 31.28)] }),
    // 2026-11-26：桑多梅日只是坐标点未入网；改挂离其最近且已连路的克拉科夫（146km）
    // 2026-11-26 BB归属：城ID配错→莱格尼察
    B('evt_1898', '82D', 'jinzhang_baidaer', 'attacker', 'bolan', 'attacker', { enemyGeneralId: 'bolan_henryk_ii', from: 'city_jialiqi', troops: 10000, loserTroops: 8000, route: [p('克拉科夫', 50.06, 19.94)] }),
    // 2026-11-26 BB归属：城ID配错→莫希近布达佩斯
    // 🔴 [2026-11-27 主人拍板] 韦雷茨凯山口 50km 内无城 → 直接删该途经点（不放宽加利奇 133km）
    B('evt_1899', '82D', 'gen_batu', 'attacker', 'mazhaer', 'attacker', { enemyGeneralId: 'mazhaer_bela_iv', from: 'city_budapeisi', troops: 30000 }),
    B('evt_1901', '82D', 'menggu_d_baiju', 'attacker', 'luomu', 'attacker', { enemyGeneralId: 'luomu_kaykhusraw', from: 'city_dabulishi', troops: 30000, route: [p('埃尔祖鲁姆', 39.91, 41.28)] }),
    // ── 第 82B 棒 ──
    // ── 第 82C 棒 ──
    // ── 第 83 棒 ──
    B('evt_1902', '83', 'mamuluke_baibaisi', 'attacker', 'yelusalengwg', 'attacker', { enemyGeneralId: 'yelusalengwg_gen_627', from: 'city_mengfeisi', troops: 11500, loserTroops: 11000, route: [p('阿瓦里斯', 30.79, 31.83, land()), p('佩鲁西姆', 31.04, 32.55), p('阿里什', 31.13, 33.8, land('佩鲁西姆'))], finalLeg: land() }),
    B('evt_1908', '83', 'mamuluke_baibaisi', 'defender', 'gaolu', 'defender', { from: 'city_mansoura', enemyGeneralId: 'gaolu_gen_628', city: at('city_mansoura', 'mamuluke', 'mamuluke'), troops: 11500   }),
    B('evt_1910', '83', 'mamuluke_gen_630', 'defender', 'ayoubu', 'defender', { enemyGeneralId: 'ayoubu_gen_629', from: 'city_mengfeisi', troops: 8000, route: [p('阿瓦里斯', 30.79, 31.83, land())] }),
    B('evt_1915', '83', 'asaibaijiang_xuliewu', 'attacker', 'nizari', 'attacker', { enemyGeneralId: 'nizari_gen_631', from: 'city_nishabuer', city: at('city_alamut', 'nizari', 'yilihanguo_d'), troops: 20000, route: [p('达姆甘', 36.17, 54.35, land('白哈格', '比斯塔姆')), p('雷伊', 35.6, 51.44, land('里海门')), p('加兹温', 36.27, 50)], finalLeg: land() }),
    // 2026-11-26：洮江只是坐标点；改挂离其最近且已连路的思陀（约 139km）
    B('evt_1916', '83B', 'menggu_d_wulianghetai', 'attacker', 'dayue', 'attacker', { enemyGeneralId: 'dayue_chenjiong', from: 'city_tuodongcheng', city: at('city_shenglong', 'dayue', 'dayue'), troops: 20000, route: [p('思陀', 23.2243, 102.8485)] }),
    B('evt_1917', '83', 'asaibaijiang_xuliewu', 'attacker', 'abasi', 'attacker', { enemyGeneralId: 'abasi_mustasim', from: 'city_hamadan', city: at('city_bageda', 'abasi', 'yilihanguo_d'), troops: 30000, route: [p('坎加瓦尔', 34.5, 47.96, land()), p('克尔曼沙赫', 34.31, 47.07, land()), p('呼勒万', 34.35, 45.9, land())], finalLeg: land() }),
    // 兵力：马穆鲁克 18000 攻，蒙古怯的不花留守军团史载约 1 万至 2 万（取中值 15000）→ 败方 15000
    // ── 第 84 棒 ──
    B('evt_1918', '84', 'menggu_d_mongke', 'attacker', 'song', 'defender', { enemyGeneralId: 'hezhou_wangjian', from: 'city_xiaoguan', city: at('city_diaoyucheng', 'song', 'song'), troops: 25000, route: [p('南郑', 33.07, 107.02, land())], finalLeg: land() }),
    B('evt_1919', '84', 'yuan_d_hubilie', 'attacker', 'song', 'defender', { leadFactionId: 'menggu_d', enemyGeneralId: 'song_gen_634', from: 'city_shangdu', city: at('city_wuchang', 'song', 'song'), troops: 30000 }), // 易帜
    B('evt_1922', '84', 'yuan_d_hubilie', 'attacker', 'helin_hanting', 'attacker', { enemyGeneralId: 'helin_hanting_gen_635', from: 'city_shangdu', troops: 20000, route: [p('应昌', 43.385052, 116.82312, land())], finalLeg: land() }),
    B('evt_1934', '84', 'yuan_d_gen_636', 'attacker', 'song', 'attacker', { enemyGeneralId: 'xiangzhou_lvwenhuan', from: 'city_bianliang', city: at('city_xiangyang', 'song', 'yuan_d'), troops: 30000, loserTroops: 8000, route: [p('许昌', 34.02, 113.85, land('新郑')), p('宛城', 32.955682, 112.516479, land('郾城', '悬瓠')), p('新野', 32.52, 112.36, land())], finalLeg: land() }),
    B('evt_1936', '84', 'merkit_boyan', 'attacker', 'song', 'attacker', { city: at('city_datong2', 'song', 'yuan_d'), enemyGeneralId: 'song_gen_634', from: 'city_wuchang', troops: 30000, route: [p('柴桑', 29.6802, 115.9964, land('蕲春')), p('皖口', 30.51, 117.04, land('彭泽'))], finalLeg: land() }), // 2026-12-18 CC：补战后当场换旗
    // 2026-11-26 BB：元史阿术传 自瓜洲济江战焦山；库无瓜洲据点 → 报缺，暂不改 from
    // 2026-11-26 UU第12轮：京口离广陵23km，方圆50km内挂广陵 city_yangzhou（不新建）
    B('evt_1937', '84', 'yuan_d_gen_637', 'attacker', 'song', 'attacker', { enemyGeneralId: 'luoping_zhangshijie', from: 'city_yangzhou', troops: 30000, route: [p('广陵', 32.393, 119.42, land())] }),
    B('evt_1939', '84C', 'yuan_d_hudu', 'attacker', 'pagan', 'attacker', { enemyGeneralId: 'pagan_narathihapate', from: 'city_dali_city', troops: 5000, route: [p('永昌', 25.11, 99.16), p('腾越城', 25.02, 98.48)] }),
    B('evt_1941', '84', 'yuan_d_gen_638', 'attacker', 'song', 'attacker', { enemyGeneralId: 'luoping_zhangshijie', from: 'city_panyu', city: at('bf_xinhui', 'song', 'yuan_d'), troops: 20000, route: [p('番禺', 23.12, 113.26, land())], finalLeg: sea() }),
    B('evt_1943', '84C', 'yuan_d_xindu', 'attacker', 'shoni', 'defender', { enemyGeneralId: 'zhuqian_shaoerzineng', from: 'city_gimhae', troops: 30000, finalLeg: sea() }),
    B('evt_1949', '84', 'yuan_d_hubilie', 'attacker', 'dongdao_zongwang', 'attacker', { enemyGeneralId: 'dongdao_zongwang_gen_639', from: 'city_shangdu', troops: 20000, route: [p('应昌', 43.385052, 116.82312, land()), p('临潢府', 43.96, 119.38, land())], finalLeg: land() }),
    // ── 第 84B 棒 ──
        // ── 第 85 棒 ──
    B('evt_1964', '85', 'yuan_d_gen_37', 'defender', 'ogedei', 'defender', { enemyGeneralId: 'ogedei_gen_640', from: 'city_karakorum', troops: 30000 }), // UU24／DD：库伦 1639 不显示→哈拉和林
    B('evt_1991', '85', 'chahar_yantiemuer', 'defender', 'shangdu_jun', 'defender', { enemyGeneralId: 'shangdu_wangchan', from: 'city_juyongguan', city: at('city_juyongguan', 'yuan_d', 'yuan_d'), troops: 30000 }),
    // ── 第 86 棒 ──
    // ── 第 87 棒 ──
    B('evt_2016', '87', 'yuan_d_gen_655', 'defender', 'hansong', 'attacker', { enemyGeneralId: 'hansong_gen_654', from: 'city_shunchang', city: at('city_shunchang', 'yuan_d', 'hansong'), troops: 3000 }),
    B('evt_2017', '87', 'yuan_d_tuotuo', 'attacker', 'xuzhou_hongjin', 'attacker', { enemyGeneralId: 'xuzhou_hongjin_gen_656', from: 'city_beijing', city: at('city_pengcheng', 'xuzhou_hongjin', 'yuan_d'), troops: 30000, route: [p('保定', 38.87, 115.48), p('聊城', 36.4322, 115.9552, land('蓨城', '平原城')), p('曲阜', 35.6, 116.98, land('东平'))], finalLeg: land('氶城') }), // 🔴 [2026-11-27 UU28] BB：守方徐州红巾，元脱脱平之
    B('evt_2019', '87', 'yuan_d_tuotuo', 'attacker', 'zhangshicheng', 'defender', { enemyGeneralId: 'zhangshicheng_zhangshicheng', from: 'city_beijing', city: at('city_yangzhou', 'zhangshicheng', 'zhangshicheng'), troops: 30000, route: [p('郯城', 34.549568, 118.317261, land('氶城')), p('淮安', 33.5, 119.13, land('沭阳')), p('三阿', 33.05, 119.17, land())] }),
    B('evt_2020', '87', 'chizhou_changyuchun', 'attacker', 'yuan_d', 'attacker', { enemyGeneralId: 'yuan_d_manzihaiya', from: 'city_qingliuguan', city: at('city_jiuzi', 'yuan_d', 'ming_d'), troops: 30000, route: [p('金陵', 32.05, 118.77, land())], finalLeg: land() }),
    B('evt_2025', '87', 'huai_zhuyuanzhang', 'defender', 'xushouhui', 'defender', { enemyGeneralId: 'gen_chen_youliang', from: 'city_nanjing', city: at('city_nanjing', 'ming_d', 'ming_d'), troops: 20000, finalLeg: land() }),
    B('evt_2028', '87', 'hongzhou_zhuwenzheng', 'defender', 'xushouhui', 'defender', { enemyGeneralId: 'gen_chen_youliang', from: 'city_hongzhou', city: at('city_hongzhou', 'ming_d', 'ming_d'), troops: 30000 }),
    B('evt_2029', '87', 'huai_zhuyuanzhang', 'attacker', 'xushouhui', 'attacker', { enemyGeneralId: 'gen_chen_youliang', from: 'city_nanjing', troops: 30000, route: [p('姑孰', 31.55, 118.47, land()), p('皖口', 30.51, 117.04, land('大通')), p('彭泽', 29.9, 116.55, land())], finalLeg: land() }),
    B('evt_2033', '87', 'xuan_xuda', 'attacker', 'zhangshicheng', 'attacker', { enemyGeneralId: 'zhangshicheng_zhangshicheng', from: 'city_nanjing', city: at('city_gusu', 'zhangshicheng', 'ming_d'), troops: 30000, route: [p('溧水', 31.65, 119.02), p('湖州', 30.89, 120.09, land('溧水'))], finalLeg: land() }),
    B('evt_2034', '87', 'xuan_xuda', 'attacker', 'yuan_d', 'attacker', { enemyGeneralId: 'yuan_d_gen_657', from: 'city_nanjing', city: at('city_beijing', 'yuan_d', 'ming_d'), troops: 30000, route: [p('朝歌', 35.6, 114.18, land('延陵', '溧水', '金陵', '清流关', '定远', '钟离', '符离', '永城', '商丘', '雍丘', '开封')), p('临清', 36.84, 115.7, land('安阳', '大名')), p('蓨城', 37.68, 116.27, land('平原城')), p('乐成', 38.18, 116.12, land())], finalLeg: land('保定', '范阳') }),
    B('evt_2035', '87', 'chizhou_changyuchun', 'attacker', 'yuan_d', 'attacker', { enemyGeneralId: 'da_yuan_kuokuotiemuer', from: 'city_beijing', city: at('city_taiyuan', 'yuan_d', 'ming_d'), troops: 20000, route: [p('真定', 38.130241, 114.590149), p('井陉关', 38.02, 114)], finalLeg: land() }),
    // ── 第 88 棒 ──
    B('evt_2039', '88', 'xuan_xuda', 'attacker', 'yuan_d', 'defender', { enemyGeneralId: 'da_yuan_kuokuotiemuer', from: 'city_beijing', troops: 20000, route: [p('雁门关', 39.19, 112.87)], finalLeg: land() }),
    // ── 第 89 棒 ──
    // ── 第 90 棒 ──
    B('evt_2048', '90', 'pingnan_muying', 'attacker', 'yuan_d', 'attacker', { enemyGeneralId: 'yuan_d_gen_660', from: 'city_nanjing', city: at('city_weixian2', 'yuan_d', 'ming_d'), troops: 30000, route: [p('柴桑', 29.6802, 115.9964), p('常德', 29.03, 111.69, land('姑孰', '大通', '皖口', '彭泽', '柴桑', '蒲圻', '巴陵', '鼎口寨')), p('沅陵', 28.227028, 110.291748, land()), p('普定', 26.25, 105.93, land()), p('胜境关', 25.651438, 104.350891)], finalLeg: land('胜境关') }),
    B('evt_2056', '90', 'shanrong_lanyu', 'attacker', 'yuan_d', 'attacker', { enemyGeneralId: 'gen_toghus_temur', from: 'city_beijing', troops: 30000, route: [p('古北口', 40.69, 117.16, land()), p('全宁', 42.95, 118.95, land('降圣')), p('应昌', 43.385052, 116.82312, land('饶乐水'))] }),
    B('evt_2068', '90', 'ming_d_zhudi', 'attacker', 'jianwen', 'attacker', { enemyGeneralId: 'gen_li_jinglong', from: 'city_beijing', troops: 30000, route: [p('范阳', 39.48, 115.98, land())] }),
    B('evt_2069', '90', 'ming_d_zhudi', 'attacker', 'jianwen', 'defender', { enemyGeneralId: 'jianwen_gen_661', from: 'city_beijing', city: at('city_liaocheng', 'jianwen', 'jianwen'), troops: 20000, route: [p('保定', 38.87, 115.48), p('临清', 36.84, 115.7, land('平原城'))], finalLeg: land() }),
    B('evt_2070', '90', 'ming_d_zhudi', 'attacker', 'jianwen', 'attacker', { enemyGeneralId: 'jianwen_gen_662', from: 'city_liaocheng', troops: 20000, route: [p('彭城', 34.27, 117.18, land('巨野', '胡陵'))], finalLeg: land() }),
    B('evt_2071', '90', 'ming_d_zhudi', 'attacker', 'jianwen', 'attacker', { enemyGeneralId: 'gen_li_jinglong', from: 'city_xiapi', city: at('city_nanjing', 'jianwen', 'ming_d'), troops: 20000, route: [p('淮安', 33.5, 119.13), p('广陵', 32.393, 119.42, land('淮安', '三阿'))], finalLeg: land() }),
    // ── 第 91A 棒 ──
    B('evt_2077', '91A', 'ming_d_gen_663', 'attacker', 'dayu_ho', 'attacker', { enemyGeneralId: 'dayu_ho_gen_664', from: 'city_zhennanguan', city: at('city_shenglong', 'dayu_ho', 'ming_d'), troops: 30000, route: [p('芹站', 21.55, 106.35, land())], finalLeg: land() }),
    B('evt_2079', '91A', 'ming_d_gen_665', 'attacker', 'dada_ming', 'defender', { enemyGeneralId: 'dada_ming_gen_666', from: 'city_beijing', troops: 20000, route: [p('上都', 42.275283, 115.760193, land())], finalLeg: land() }),
    B('evt_2080', '91A', 'ming_d_zhudi', 'attacker', 'dada_ming', 'attacker', { enemyGeneralId: 'dada_ming_gen_666', from: 'city_beijing', troops: 30000, route: [p('居庸关', 40.28, 116.06)], finalLeg: land() }),
    B('evt_2085', '91A', 'ming_d_zhudi', 'attacker', 'oirat_ming', 'attacker', { enemyGeneralId: 'wala_mahamu', from: 'city_beijing', troops: 30000, route: [p('不儿罕山', 48.5, 109, land())], finalLeg: land('狼居胥山') }),
    B('evt_2093', '91A', 'ming_d_zhudi', 'attacker', 'dada_ming', 'attacker', { enemyGeneralId: 'bfe_alutai', from: 'city_beijing', troops: 20000, route: [p('巴拉斯城', 47.969654, 113.005371, land('狼居胥山', '曲雕阿兰', '温都尔汗')), p('巴彦图门', 48.053, 114.538, land()), p('俱轮泊', 49.251593, 118.262329, land('捕鱼儿海'))] }),
    // ── 第 91B 棒 ──
    // ── 第 92 棒 ──
    // ── 第 92B 棒 ──
    // ── 第 93A 棒 ──
    B('evt_2112', '93A', 'gen_wang_ji', 'attacker', 'luchuan', 'attacker', { enemyGeneralId: 'luchuan_sirenfa', from: 'city_tuodongcheng', city: at('city_mengmao', 'luchuan', 'ming_d'), troops: 30000, route: [p('羊苴咩', 25.6983, 100.1488, land()), p('永昌', 25.11, 99.16, land()), p('腾越城', 25.02, 98.48, land())], finalLeg: land('盏达') }),
    B('evt_2121', '93A', 'gen_wang_ji', 'attacker', 'luchuan', 'attacker', { enemyGeneralId: 'luchuan_gen_671', from: 'city_tuodongcheng', city: at('city_guikushan', 'luchuan', 'ming_d'), troops: 30000, route: [p('腾越城', 25.02, 98.48, land('盏达')), p('密支那', 25.38, 97.4, land())], finalLeg: land() }),
    B('evt_2122', '93A', 'gen_wangzhen', 'defender', 'oirat_ming', 'attacker', { enemyGeneralId: 'wala_yexian', from: 'city_beijing', troops: 20000 }),
    B('evt_2123', '93A', 'yi_yuqian', 'defender', 'oirat_ming', 'defender', { enemyGeneralId: 'wala_yexian', from: 'city_beijing', city: at('city_beijing', 'ming_d', 'ming_d'), troops: 30000 }),
    // ── 第 93B 棒 ──
    B('evt_2127', '93B', 'osman_mehmed_ii', 'attacker', 'baizanting', 'attacker', { enemyGeneralId: 'gen_constantine_xi', from: 'city_aidiernei', city: at('city_junshitandingbao', 'baizanting', 'osman'), troops: 30000, loserTroops: 7500, route: [p('阿卡迪奥波利斯', 41.4, 27.35, land()), p('佩林索斯', 40.98, 27.96, land())], finalLeg: land() }),
    B('evt_2131', '93B', 'osman_mehmed_ii', 'attacker', 'mazhaer', 'defender', { enemyGeneralId: 'xiongyati_yannuoshi', from: 'city_aidiernei', city: at('city_belgrade', 'mazhaer', 'mazhaer'), troops: 30000, route: [p('埃迪尔内', 41.6781, 26.5591, land('阿卡迪奥波利斯')), p('索非亚', 42.7, 23.32, land('普罗夫迪夫')), p('克鲁舍瓦茨', 43.58, 21.33, land('尼什'))], finalLeg: land() }),
    B('evt_2133', '93B', 'osman_mehmed_ii', 'attacker', 'baizanting', 'attacker', { enemyGeneralId: 'baizanting_thomas', from: 'city_aidiernei', city: at('city_corinth', 'baizanting', 'osman'), troops: 30000, loserTroops: 6000, route: [p('佩拉', 40.76, 22.5192, land('普罗夫迪夫', '安菲波利斯')), p('佩利纳', 39.57, 21.93, land('迪翁'))], finalLeg: land('德尔斐', 'city_thebes', '雅典') }),
    B('evt_2137', '93B', 'osman_mehmed_ii', 'defender', 'walajiyia', 'attacker', { enemyGeneralId: 'gen_vlad_impaler', from: 'city_junshitandingbao', troops: 8500, route: [p('雅典', 37.98, 23.72, land()), p('羊河', 40.332, 26.6, sea('卡里斯托斯', '斯库罗斯', '莱姆诺斯', '特洛伊', '羊河')), p('埃迪尔内', 41.6781, 26.5591, land('鲁西翁')), p('尼科波利斯', 43.7, 24.9, land('普罗夫迪夫', '索非亚'))], finalLeg: land('布加勒斯特') }),
    B('evt_2138', '93B', 'osman_mehmed_ii', 'attacker', 'bosiniya', 'attacker', { enemyGeneralId: 'bosiniya_gen_675', from: 'city_aidiernei', city: at('city_kljuc', 'bosiniya', 'osman'), troops: 25000, route: [p('斯科普里', 41.99, 21.43, land('巴巴维达', '尼什')), p('安提瓦里', 42.1, 19.1, land()), p('拉古萨', 42.65, 18.09, land())], finalLeg: land() }),
    B('evt_2141', '93B', 'osman_mehmed_ii', 'attacker', 'lezhe', 'defender', { enemyGeneralId: 'lezhe_gen_676', from: 'city_aidiernei', city: at('city_dyrrachium', 'lezhe', 'lezhe'), troops: 17800, finalLeg: land() }),
    B('evt_2145', '93B', 'osman_mehmed_ii', 'attacker', 'kelite', 'attacker', { enemyGeneralId: 'kelite_gen_677', from: 'city_junshitandingbao', city: at('city_thebes', 'kelite', 'osman'), troops: 30000, route: [p('羊河', 40.332, 26.6), p('莱姆诺斯', 39.88, 25.06, sea('羊河', '特洛伊', '莱姆诺斯'))] }),
    B('evt_2150', '93B', 'bfe_suleiman_pasha', 'attacker', 'moerdaweiya', 'defender', { enemyGeneralId: 'gen_stephen_great', from: 'city_aidiernei', troops: 30000, finalLeg: land() }),
    B('evt_2153', '93B', 'osman_mehmed_ii', 'attacker', 'kelite', 'attacker', { enemyGeneralId: 'kelite_gen_678', from: 'city_junshitandingbao', city: at('city_antiwali', 'kelite', 'osman'), troops: 30000, loserTroops: 1600, route: [p('埃迪尔内', 41.6781, 26.5591, land('阿卡迪奥波利斯')), p('索非亚', 42.7, 23.32), p('斯科普里', 41.99, 21.43, land('普罗夫迪夫', '索非亚'))] }),
    // 2026-11-26 BB 规矩8：史无明文；最近本方 → 维米纳基乌姆
    B('evt_2154', '93B', 'osman_gen_679', 'attacker', 'mazhaer', 'defender', { enemyGeneralId: 'bfe_kinizsi', from: 'city_huneiduolala', troops: 13500 }), // UU24／BB：1479 改挂胡内多阿拉；段表清空西向回折
    // ── 第 94A 棒 ──
    B('evt_2144', '94A', 'bfe_cb_aq_qoyunlu_1', 'attacker', 'tiemuer', 'attacker', { enemyGeneralId: 'tiemuer_gen_680', from: 'city_dabulishi', troops: 20000, route: [p('纳希切万', 39.21, 45.41), p('巴尔达', 40.38, 47.12)], finalLeg: land() }),
    // ── 第 94B 棒 ──
    B('evt_2140', '94B', 'gen_louis_xi', 'attacker', 'bogendigongguo', 'draw', { enemyGeneralId: 'bogendi_chali', from: 'city_bali', troops: 16000 }),
    // 2026-11-26 BB归属：城ID配错→列日近亚琛
    B('evt_2143', '94B', 'bogendi_chali', 'attacker', 'liege', 'attacker', { enemyGeneralId: 'liege_gen_681', from: 'city_yachen', city: at('city_yachen', 'liege', 'bogendigongguo'), troops: 26000, route: [p('苏瓦松', 49.38, 3.32)] }),
    B('evt_2147', '94B', 'gaolu_jeannehachette', 'defender', 'bogendigongguo', 'defender', { enemyGeneralId: 'bogendi_chali', from: 'city_beauvais', city: at('city_beauvais', 'gaolu', 'gaolu'), troops: 5000 }),
    // 2026-11-26 BB归属：城ID配错→埃里库尔
    B('evt_2149', '94B', 'ruishi_gen_682', 'attacker', 'bogendigongguo', 'attacker', { enemyGeneralId: 'bogendigongguo_gen_683', from: 'city_hericourt', city: at('city_hericourt', 'bogendigongguo', 'ruishi'), troops: 18000, loserTroops: 12000, finalLeg: land() }),
    // 2026-11-27 MM/AA：瓦尔德曼＝苏黎世执政；库内无苏黎世专名，挂最近本方巴塞尔（≈75 km）作苏黎世方面代理出发
    B('evt_2151', '94B', 'ruishi_gen_684', 'attacker', 'bogendigongguo', 'attacker', { enemyGeneralId: 'bogendi_chali', from: 'city_basaier', troops: 25000, loserTroops: 16000, finalLeg: land() }),
    B('evt_2152', '94B', 'lorraine_gen_685', 'attacker', 'bogendigongguo', 'attacker', { enemyGeneralId: 'bogendi_chali', from: 'city_nancy', city: at('city_nancy', 'lorraine', 'lorraine'), troops: 20800, loserTroops: 5000, finalLeg: land() }),
    // ── 第 95 棒 ──
    // ── 第 96 棒 ──
    B('evt_2175', '96', 'yilihanguo_yisimeier', 'attacker', 'aq_qoyunlu', 'attacker', { enemyGeneralId: 'aq_qoyunlu_gen_687', from: 'city_erzurum', troops: 7000, route: [p('阿尼', 40.507, 43.572, land()), p('埃里温', 40.18, 44.51, land())], finalLeg: land() }),
    B('evt_2184', '96', 'yilihanguo_yisimeier', 'attacker', 'an', 'attacker', { enemyGeneralId: 'an_xibanni', from: 'city_dabulishi', city: at('city_merv', 'an', 'safawei_d'), troops: 17000, route: [p('加兹温', 36.27, 50, land()), p('尼沙布尔', 36.2133, 58.7958, land())], finalLeg: land() }), // 🔴 [2026-11-27 UU26] BB远程途经
    // 2026-11-27 UU：安纳托利亚东进；阶段四双屏第 2 锚点「阿马西亚」
    B('evt_2188', '96', 'osman_selim', 'attacker', 'safawei_d', 'attacker', { enemyGeneralId: 'yilihanguo_yisimeier', from: 'city_aidiernei', troops: 30000, route: [p('阿马西亚', 40.65, 35.83, land()), p('埃尔津詹', 39.75, 39.49, land()), p('埃尔祖鲁姆', 39.9, 41.27, land())], finalLeg: land() }),
    // ── 第 97 棒 ──
    B('evt_2190', '97', 'osman_selim', 'attacker', 'mamuluke', 'attacker', { enemyGeneralId: 'mamuluke_gen_688', from: 'city_junshitandingbao', city: at('city_alepo', 'mamuluke', 'osman'), troops: 30000, loserTroops: 25000, route: [p('安卡拉', 39.9289, 32.8547, land()), p('凯撒利亚马扎卡', 38.72, 35.48, land()), p('马拉什', 37.58, 36.93, land())] }),
    B('evt_2191', '97', 'osman_selim', 'attacker', 'mamuluke', 'attacker', { enemyGeneralId: 'mamuluke_gen_689', from: 'city_alepo', city: at('city_mengfeisi', 'mamuluke', 'osman'), troops: 20000, route: [p('大马士革', 33.5131, 36.3094), p('耶路撒冷', 31.77, 35.21, land('埃梅萨', '大马士革')), p('加沙', 31.5017, 34.4668, land()), p('阿里什', 31.13, 33.8, land())] }),
    // ── 第 97B 棒 ──
    // ── 第 98 棒 ──
    // 2026-11-26 BB归属：城ID配错→米兰公国
    B('evt_2189', '98', 'gen_francis_i', 'attacker', 'milan_duchy', 'attacker', { enemyGeneralId: 'gen_maximilian_sforza', from: 'city_lyon', city: at('city_milan', 'milan_duchy', 'gaolu'), troops: 30000, loserTroops: 22200, route: [p('尚贝里', 45.57, 5.92, land()), p('都灵', 45.07, 7.69, land('塞古西奥'))] }),
    B('evt_2198', '98', 'habusibao_gen_690', 'attacker', 'gaolu', 'attacker', { enemyGeneralId: 'gaolu_gen_691', from: 'city_milan', troops: 18000, route: [p('韦尔切利', 45.32, 8.42, land())] }),
    B('evt_2199', '98', 'habusibao_gen_692', 'attacker', 'gaolu', 'attacker', { enemyGeneralId: 'gen_francis_i', from: 'city_milan', city: at('city_milan', 'habusibao', 'habusibao'), troops: 28300, loserTroops: 26200, route: [p('塞古西奥', 45.14, 7.05, land('尚贝里')), p('都灵', 45.07, 7.69, land()), p('韦尔切利', 45.32, 8.42, land()), p('米兰', 45.46, 9.19, land())] }),
    // ── 第 98B 棒 ──
    // ── 第 98C 棒 ──
    // ── 第 98D 棒 ──
    // ── 第 99 棒 ──
    B('evt_2196', '99', 'gen_suleiman', 'attacker', 'maerta_qishi', 'attacker', { enemyGeneralId: 'maerta_qishi_gen_693', from: 'city_junshitandingbao', city: at('city_rhodes', 'maerta_qishi', 'osman'), troops: 30000, loserTroops: 6703, route: [p('羊河', 40.332, 26.6, sea('羊河')), p('希俄斯', 38.37, 26.14, sea('特洛伊', '米蒂利尼', '希俄斯')), p('哈利卡纳苏斯', 37.03, 27.43)], finalLeg: sea('克拉佐美奈', '哈利卡纳苏斯', '罗得城') }),
    B('evt_2201', '99', 'gen_suleiman', 'attacker', 'mazhaer', 'attacker', { enemyGeneralId: 'gen_lajos_ii', from: 'city_junshitandingbao', troops: 30000, loserTroops: 27500, route: [p('埃迪尔内', 41.6781, 26.5591, land('鲁西翁')), p('索非亚', 42.7, 23.32), p('尼什', 43.32, 21.9), p('贝尔格莱德', 44.78, 20.45, land('普罗夫迪夫', '索非亚', '尼什', '克鲁舍瓦茨'))], finalLeg: land() }),
    B('evt_2204', '99', 'gen_suleiman', 'attacker', 'habusibao', 'defender', { enemyGeneralId: 'habusibao_gen_694', from: 'city_junshitandingbao', city: at('city_weiyeena', 'habusibao', 'habusibao'), troops: 19000, route: [p('布达佩斯', 47.49, 19.04, land()), p('杰尔', 47.68, 17.63, land())], finalLeg: land('肖普朗') }),
    B('evt_2206', '99', 'bolan_gen_696', 'defender', 'moerdaweiya', 'defender', { enemyGeneralId: 'moerdaweiya_gen_695', from: 'city_liweifu', troops: 5651, route: [p('霍京', 48.52, 26.5, land()), p('科洛梅亚', 48.53, 25.04, land())], finalLeg: land() }),
    B('evt_2210', '99', 'gen_barbarossa', 'defender', 'kelimiya', 'attacker', { enemyGeneralId: 'gen_andrea_doria', from: 'city_kailuwan', city: at('city_jiataji', 'osman', 'xibanya'), troops: 30000 }),
    // troops=胜方兵力（奥斯曼 2 万）、loserTroops=败方（神圣同盟 6 万）；随行多里亚是攻方但本场败 → import 后 my=6 万。勿对调成 6万/2万
    B('evt_2213', '99', 'gen_barbarossa', 'defender', 'kelimiya', 'defender', { enemyGeneralId: 'gen_andrea_doria', from: 'city_junshitandingbao', troops: 20000, loserTroops: 60000, finalLeg: sea() }),
    B('evt_2216', '99', 'gen_suleiman', 'attacker', 'habusibao', 'attacker', { enemyGeneralId: 'habusibao_gen_697', from: 'city_junshitandingbao', city: at('city_budapeisi', 'habusibao', 'osman'), troops: 20000, route: [p('索非亚', 42.7, 23.32, land('普罗夫迪夫')), p('贝尔格莱德', 44.78, 20.45, land('尼什', '克鲁舍瓦茨')), p('巴亚', 46.18, 18.95, land('西尔米乌姆', '奥西耶克'))], finalLeg: land() }), // 🔴 [2026-11-27 UU28] BB：布达属哈布斯堡，奥斯曼攻取
    // ── 第 99B 棒 ──
    // ── 第 99C 棒 ──
    // ── 第 99D 棒 ──
    // ── 第 100 棒 ──
    B('evt_2223', '100', 'fang_guozhen_fangguozhen', 'attacker', 'haikou', 'attacker', { enemyGeneralId: 'haikou_gen_698', from: 'city_qingyuan_zj', troops: 2000, route: [p('舟山', 30.02, 122.11, land())], finalLeg: sea() }),
    B('evt_2230', '100', 'qian_d_yudayou', 'attacker', 'haikou', 'attacker', { enemyGeneralId: 'bfe_xu_hai', from: 'city_qingyuan_zj', troops: 20000, loserTroops: 4000, route: [p('杭州', 30.25, 120.16)] }),
    B('evt_2237', '100', 'qi_d_qijiguang', 'attacker', 'haikou', 'attacker', { enemyGeneralId: 'haikou_shouling', from: 'city_qingyuan_zj', troops: 3000, loserTroops: 1500, route: [p('临海', 28.66, 121.42, land())] }),
    B('evt_2240', '100', 'qi_d_qijiguang', 'attacker', 'haikou', 'attacker', { enemyGeneralId: 'haikou_shouling', from: 'city_taizhou_zj', city: at('city_pinghaiwei', 'haikou', 'ming_d'), troops: 30000, loserTroops: 8000, route: [p('永嘉', 28, 120.7, land()), p('冶城', 26.07, 119.3, land())], finalLeg: land() }),
    // ── 第 101 棒 ──
    // evt_2231 严岛之战：第29轮撤入支线池（全库 JSON 保留）
    B('evt_2236', '101', 'owari_zhitianxinchang', 'attacker', 'imagawa', 'attacker', { enemyGeneralId: 'jinchuan_jinchuanyiyuan', from: 'city_atsuta', troops: 3000, finalLeg: land() }),
    // evt_2238 川中岛之战：第29轮撤入支线池（全库 JSON 保留）
    B('evt_2248', '101', 'owari_zhitianxinchang', 'attacker', 'asai', 'attacker', { enemyGeneralId: 'asai_gen_699', from: 'city_kyoto', troops: 30000, loserTroops: 19500, finalLeg: land() }),
    B('evt_2251', '101', 'edo_dechuanjiakang', 'defender', 'takeda', 'attacker', { enemyGeneralId: 'kai_wutianxinxuan', from: 'city_hamamatsu', city: at('city_hamamatsu', 'tokugawa', 'tokugawa'), troops: 30000, loserTroops: 12500, finalLeg: land() }),
    B('evt_2253', '101', 'owari_zhitianxinchang', 'defender', 'takeda', 'defender', { enemyGeneralId: 'takeda_gen_700', from: 'city_fuwa', troops: 30000, loserTroops: 15000 }),
    B('evt_2255', '101', 'oda_gen_701', 'defender', 'uesugi', 'attacker', { enemyGeneralId: 'echigo_shangshanqianxin', from: 'city_kitanosho', troops: 30000, finalLeg: land() }),
    // 2026-11-26 BB：信长公记 自丹波龟山城还攻本能寺；库无丹波龟山 → 报缺，暂不改 from（禁硬挂京都出京都）
    // 2026-11-26 UU：丹波龟山无专名；京都＝战场，挂大阪≈36.2 km
    B('evt_2260', '101', 'owari_zhitianxinchang', 'defender', 'akechi', 'attacker', { enemyGeneralId: 'gen_akechi_mitsuhide', from: 'city_kyoto', city: at('city_kyoto', 'oda', 'akechi'), troops: 13000, loserTroops: 1100 }),
    B('evt_2261', '101', 'hashiba_fengchenxiuji', 'attacker', 'akechi', 'attacker', { enemyGeneralId: 'gen_akechi_mitsuhide', from: 'city_guizhicheng', city: at('city_kyoto', 'oda', 'toyotomi'), troops: 30000, loserTroops: 13000, finalLeg: land() }),
    B('evt_2263', '101', 'hashiba_fengchenxiuji', 'attacker', 'tokugawa', 'defender', { enemyGeneralId: 'edo_dechuanjiakang', from: 'city_osaka', troops: 30000, finalLeg: land('不破关') }),
    B('evt_2269', '101', 'hashiba_fengchenxiuji', 'attacker', 'hojo', 'attacker', { enemyGeneralId: 'hojo_gen_702', from: 'city_kyoto', city: at('city_hakone', 'hojo', 'tokugawa'), troops: 30000, route: [p('骏府', 34.97, 138.38, land('浜松城')), p('箱根关', 35.1861, 138.9999, land())] }),
    // ── 第 102 棒 ──
    B('evt_2262', '102', 'manzhou_nuerhachi', 'attacker', 'nikan_wailan', 'attacker', { enemyGeneralId: 'haixi_nvzhen_gen_703', from: 'city_hetuala', city: at('city_hetuala', 'nikan_wailan', 'manzhou_d'), troops: 1000, route: [p('赫图阿拉', 41.715981, 125.032654, land())] }),
    // 2026-11-26 BB：惩毖录 胁坂自釜山出港；库无釜山据点（金海≈20km 但 BB 要改离金海）→ 报缺，暂不改 from
    B('evt_2271', '102', 'toyotomi_gen_704', 'defender', 'joseon', 'attacker', { enemyGeneralId: 'sambyeol_lishunchen', from: 'city_gimhae', troops: 7000, finalLeg: sea() }),
    B('evt_2272', '102', 'ming_d_gen_39', 'attacker', 'bobai_jun', 'attacker', { enemyGeneralId: 'bobai_jun_gen_705', from: 'city_liaoyang', city: at('city_xingqingfu2', 'bobai_jun', 'ming_d'), troops: 30000, route: [p('统万城', 38.024286, 109.14917, land()), p('回乐', 37.998341, 106.295471, land())], finalLeg: land() }),
    // 2026-11-26 BB续行72：平壤→辽东义州／龙湾
    B('evt_2273', '102', 'ming_d_gen_39', 'attacker', 'toyotomi', 'attacker', { enemyGeneralId: 'toyotomi_gen_706', from: 'city_longwan', city: at('city_pyongyang', 'toyotomi', 'joseon'), troops: 30000, loserTroops: 22500, route: [p('北京', 39.9, 116.41, land()), p('辽阳', 41.27, 123.17, land())], finalLeg: land() }), // 🔴 [2026-11-27 UU26] BB远程途经
    B('evt_2277', '102', 'sambyeol_lishunchen', 'defender', 'toyotomi', 'defender', { enemyGeneralId: 'bfe_todo_takakage', from: 'city_suncheon_k', troops: 1800, route: [p('完山', 35.75, 127.14, land()), p('锦城', 35.015, 126.71, land()), p('鸣梁', 34.487, 126.263, land())], finalLeg: sea() }),
    B('evt_2278', '102', 'sambyeol_lishunchen', 'attacker', 'shimazu', 'attacker', { enemyGeneralId: 'shimazu_gen_707', from: 'city_gogeumdo', troops: 20000, finalLeg: sea() }), // 2026-12-18 CC：李舜臣领朝鲜水师，挂朝鲜旗
    // ── 第 103 棒 ──
    B('evt_2281', '103', 'edo_dechuanjiakang', 'attacker', 'toyotomi', 'attacker', { enemyGeneralId: 'gen_ishida_mitsunari', from: 'city_edo', troops: 30000, route: [p('骏府', 34.97, 138.38, land()), p('浜松城', 34.71, 137.73), p('宫宿', 35.12, 136.95, land('浜松城'))], finalLeg: land() }),
    B('evt_2296', '103', 'edo_dechuanjiakang', 'attacker', 'sanada', 'attacker', { enemyGeneralId: 'sanada_d_zhentianxingcun', from: 'city_junfucheng', city: at('city_osaka', 'toyotomi', 'tokugawa'), troops: 30000, finalLeg: land() }),
    // ── 第 104 棒 ──
    B('evt_2300', '104', 'gen_yang_hao', 'attacker', 'houjin', 'defender', { enemyGeneralId: 'manzhou_nuerhachi', from: 'city_liaoyang', troops: 30000, route: [p('沈阳', 41.80203, 123.43689)] }),
    B('evt_2307', '104', 'zu_d_yuanchonghuan', 'defender', 'houjin', 'defender', { enemyGeneralId: 'manzhou_nuerhachi', from: 'city_ningyuan', city: at('city_ningyuan', 'ming_d', 'ming_d'), troops: 20000 }),
    // ── 第 105 棒 ──
    B('evt_2310', '105', 'zu_d_yuanchonghuan', 'defender', 'manzhou_d', 'defender', { enemyGeneralId: 'aisin_d_huangtaiji', from: 'city_ningyuan', city: at('city_beijing', 'ming_d', 'ming_d'), relief: true, troops: 9000, route: [p('白狼山', 41.4, 119.64, land('广宁', '棘城', '朝阳')), p('卢龙塞', 40.42, 118.35, land('马盂山')), p('无终', 39.95, 117.4, land())], finalLeg: land() }),
    // 🔴 [2026-11-27 UU27] BB：宁远→徒河（锦州）；删山海关回折
    B('evt_2322', '105', 'gen_hong_chengchou', 'defender', 'manzhou_d', 'attacker', { enemyGeneralId: 'aisin_d_huangtaiji', from: 'city_ningyuan', troops: 30000, route: [p('徒河', 41.12, 121.14, land())], finalLeg: land() }),
    B('evt_2325', '105', 'sunqin_sunchuanting', 'defender', 'dashun', 'attacker', { enemyGeneralId: 'dashun_lizicheng', from: 'city_changan', city: at('city_tongguan', 'ming_d', 'dashun'), troops: 30000, finalLeg: land() }),
    B('evt_2326', '105', 'ming_d_gen_708', 'defender', 'dashun', 'attacker', { enemyGeneralId: 'dashun_lizicheng', from: 'city_beijing', city: at('city_beijing', 'ming_d', 'manzhou_d'), troops: 30000 }),
    B('evt_2327', '105', 'manzhou_d_duoergun', 'defender', 'dashun', 'defender', { enemyGeneralId: 'dashun_lizicheng', from: 'city_shenyang', city: at('city_shanhaiguan', 'manzhou_d', 'manzhou_d'), troops: 30000, route: [p('广宁', 41.6, 121.8)], finalLeg: land() }),
    B('evt_2329', '105', 'manzhou_d_gen_709', 'attacker', 'ming_d', 'attacker', { enemyGeneralId: 'suzhou_d_shikefa', from: 'city_bianliang', city: at('city_yangzhou', 'ming_d', 'manzhou_d'), troops: 25000, loserTroops: 10000, route: [p('商丘', 34.41, 115.66, land('雍丘')), p('符离', 33.65, 116.97, land('永城')), p('盱眙', 33.011, 118.497, land('钟离'))], finalLeg: land() }),
    B('evt_2337', '105', 'manzhou_d_gen_710', 'defender', 'longwu', 'attacker', { enemyGeneralId: 'guizhou_lidingguo', from: 'city_lingqu', city: at('city_lingqu', 'manzhou_d', 'longwu'), troops: 30000 }),
    B('evt_2338', '105', 'gen_nikan', 'attacker', 'longwu', 'defender', { enemyGeneralId: 'guizhou_lidingguo', from: 'city_changsha', troops: 30000, finalLeg: land() }),
    // 兵力：郑成功 20000 攻，荷兰揆一守军史载约 2000 人（含爪哇等增援）→ 败方 2000
    B('evt_2348', '105', 'ming_zheng_zhengchenggong', 'attacker', 'nidelan', 'attacker', { enemyGeneralId: 'bfe_coyett', from: 'city_zhangzhou', city: at('city_tainan', 'nidelan', 'ming_zheng'), troops: 25000, loserTroops: 1745, route: [p('澎湖', 23.5, 119.5, sea('澎湖'))], finalLeg: sea('承天') }),
    // ── 第 106 棒 ──
    // ── 第 107 棒 ──
    // ── 第 108 棒 ──
    // ── 第 108B 棒 ──
    // ── 第 109 棒 ──
    B('evt_2372', '109', 'manzhou_d_sabusu', 'attacker', 'eluosi_diguo', 'attacker', { enemyGeneralId: 'eluosi_diguo_gen_725', from: 'city_bukui', city: at('city_yakesa', 'eluosi_diguo', 'manzhou_d'), troops: 2100, loserTroops: 1000, route: [p('莫尔根', 49.176, 125.228, land()), p('瑷珲', 50.25, 127.5, land()), p('呼玛', 51.72, 126.65, land())], finalLeg: land() }),
    B('evt_2376', '109', 'bfe_fuquan', 'attacker', 'zhunge', 'attacker', { enemyGeneralId: 'oirat_ming_gaerdan', from: 'city_beijing', troops: 30000, loserTroops: 20000, route: [p('古北口', 40.69, 117.16, land()), p('马盂山', 41.01735, 118.699036, land())], finalLeg: land() }),
    B('evt_2382', '109', 'manzhou_d_gen_726', 'attacker', 'zhunge', 'attacker', { enemyGeneralId: 'oirat_ming_gaerdan', from: 'city_guihua', troops: 14000, route: [p('武川镇', 41.2661, 111.1322, land()), p('库伦', 47.92, 106.84, land())], finalLeg: land() }),
    // ── 第 110 棒 ──
    B('evt_2406', '110', 'bfe_tsering_dondub', 'attacker', 'khoshut', 'attacker', { enemyGeneralId: 'khoshut_lhasang', from: 'city_yili', city: at('city_luoxie', 'khoshut', 'oirat_ming'), troops: 6000, route: [p('拨换城', 41.17, 80.25, land()), p('于阗', 37.1, 79.92, land('昆岗', '麻扎塔格')), p('萨迦', 29.101759, 87.665405), p('江孜', 28.92, 89.59)], finalLeg: land() }),
    B('evt_2408', '110', 'qinghai_yuezhongqi', 'attacker', 'zhunge', 'attacker', { enemyGeneralId: 'bfe_tsering_dondub', from: 'city_dajianlu', city: at('city_jiamachikang', 'zhunge', 'manzhou_d'), troops: 27500, loserTroops: 3000, route: [p('理塘宗', 30, 100.27, land()), p('巴塘', 30, 99.1, land()), p('八宿宗', 30.185461, 97.283936, land()), p('逻些', 29.65, 91.1, land())], finalLeg: land() }),
    B('evt_2410', '110', 'qinghai_yuezhongqi', 'attacker', 'khoshut', 'attacker', { enemyGeneralId: 'gen_lobsang_danjin', from: 'city_qingtang', troops: 5000, route: [p('伏俟城', 36.76089, 99.742126, land()), p('布隆吉尔', 36.95, 98.1, land())], finalLeg: land() }),
    // ── 第 111 棒 ──
    B('evt_2412', '111', 'gen_furdan', 'defender', 'zhunge', 'attacker', { enemyGeneralId: 'dzungar_galedanceling', from: 'city_kobdo', troops: 25000, loserTroops: 10500, route: [p('索果克', 48.35, 89.65, land())], finalLeg: land() }),
    B('evt_2413', '111', 'wuli_d_celeng', 'defender', 'zhunge', 'defender', { enemyGeneralId: 'bfe_xiaoceling', from: 'city_zhabuhanjuntai', troops: 20000, route: [p('乌城', 47.74, 96.84), p('哈拉和林', 47.137441, 103.035278, land('青岭牙帐'))] }),
    // ── 第 112 棒 ──
    // 2026-11-26 BB 规矩8：建议额尔齐斯；当年无辉特本方已显据点 → 报缺，暂不改 from
    // 2026-11-26 UU：额尔齐斯／格登山无专名，挂也迷里≈32.9 km
    // 🔴 [2026-11-27 UU27] 清孛罗营站北疆东绕 hops
    // 2026-11-27 阶段四：双屏第 2 锚点「福海」（额尔齐斯河畔）
    B('evt_2431', '112', 'huite_amuersana', 'attacker', 'zhunge', 'attacker', { leadFactionId: 'manzhou_d', enemyGeneralId: 'zhunge_gen_727', from: 'city_wuliyasutai', troops: 1000, route: [p('科布多', 48.01, 91.64, land()), p('福海', 47.03645, 87.352295, land())], finalLeg: land() }), // 易帜
    B('evt_2437', '112', 'agui', 'attacker', 'khoja', 'attacker', { enemyGeneralId: 'khoja_gen_728', from: 'city_kungang', city: at('city_shache', 'khoja', 'manzhou_d'), troops: 7600, route: [p('拨换城', 41.17, 80.25, land()), p('阿合奇', 40.3, 79.05), p('握瑟德', 39.77, 78.56, land('阿合奇'))], finalLeg: land() }),
    // 2026-11-26 BB归属：城ID配错→帕尼帕特近德里
    // 2026-11-26 UU第10轮：阿卜杜里自阿富汗入印，出发点改坎大哈（原德里→喀布尔回头）
    B('evt_2440', '112B', 'dulan_d_aihamaide', 'attacker', 'taimier', 'attacker', { enemyGeneralId: 'gen_sadashivrao', from: 'city_kandaha', troops: 30000, route: [p('喀布尔', 34.55, 69.2, land('哥疾宁')), p('白沙瓦', 34.01, 71.52, land('难揭')), p('拉合尔', 31.55, 74.35, land('阿托克', '古杰兰瓦拉'))], finalLeg: land('贾兰达尔', '安巴拉') }),
    // ── 第 112B 棒 ──
    // ── 第 113 棒 ──
    B('evt_2443', '113', 'siam_zhengxin', 'attacker', 'konbaung', 'attacker', { enemyGeneralId: 'konbaung_gen_729', from: 'city_chanthaburi', city: at('city_ayutthaya', 'konbaung', 'thonburi'), troops: 5000, loserTroops: 3000, route: [p('罗勇', 12.68, 101.28, land()), p('春武里', 13.36, 100.98, land())], finalLeg: land() }),
    // 🔴 [2026-11-27 UU27] BB：删勐卯（清军入缅线），阿瓦→木邦
    B('evt_2444', '113', 'gen_mingrui', 'defender', 'konbaung', 'attacker', { enemyGeneralId: 'gen_maha_thiha_thura', from: 'city_baoshan', troops: 12000, route: [p('木邦', 23.32, 97.98, land())], finalLeg: land() }),
    B('evt_2446', '113', 'agui', 'attacker', 'konbaung', 'draw', { enemyGeneralId: 'gen_maha_thiha_thura', from: 'city_baoshan', city: at('city_kaungton', 'konbaung', 'konbaung'), troops: 20000, finalLeg: land('勐卯') }),
    // ── 第 114A 棒 ──
    // 2026-11-26 BB：清史稿土尔扈特部 自伏尔加河下游东归；from 察里津不动，归属改土尔扈特
    B('evt_2448', '114A', 'tuerhute_wobaxi', 'attacker', 'eluosi_diguo', 'attacker', { enemyGeneralId: 'eluosi_diguo_gen_730', from: 'city_chalijin', troops: 10000, loserTroops: 3600, route: [p('乌拉尔斯克', 51.23, 51.37, land('萨拉托夫')), p('奥伦堡', 51.77, 55.1), p('图尔盖', 49.63, 63.5, land())], finalLeg: land() }),
    // ── 第 114B 棒 ──
    B('evt_2451', '114B', 'agui', 'attacker', 'jinchuan_g', 'attacker', { enemyGeneralId: 'bfe_sonom', from: 'city_chengdu', city: at('city_leweizhai', 'jinchuan_g', 'manzhou_d'), troops: 30000, loserTroops: 2000, route: [p('美诺寨', 31, 102.4, land())] }),
    B('evt_2456', '114B', 'xingan_hailancha', 'defender', 'shuntian', 'defender', { enemyGeneralId: 'shuntian_linshuangwen', from: 'city_qingjingsi', city: at('city_zhuluo', 'manzhou_d', 'manzhou_d'), relief: true, troops: 14000, route: [p('承天', 22.99, 120.2, sea('澎湖', '承天'))], finalLeg: land() }),
    B('evt_2459', '114B', 'xingan_hailancha', 'attacker', 'gurkha', 'attacker', { enemyGeneralId: 'gurkha_baduersaye', from: 'city_zhangzhou', city: at('city_kathmandu', 'gurkha', 'gurkha'), troops: 6000, route: [p('漳州', 24.51, 117.65, land()), p('北京', 39.9, 116.41, land()), p('成都', 30.57, 104.07, land()), p('打箭炉', 30.05, 101.96, land('临邛', '严道')), p('理塘宗', 30, 100.27, land()), p('巴塘', 30, 99.1, land()), p('八宿宗', 30.185461, 97.283936, land('芒康宗')), p('逻些', 29.65, 91.1, land('噶朗宗', '觉木宗', '太昭', '甲玛赤康'))] }), // 🔴 [2026-11-27 UU26] BB/AA：海兰察川藏道
    // ── 第 115A 棒 ──
    // ── 第 115B 棒 ──
    B('evt_2471', '115B', 'nguyen_guangnan_ruanfuying', 'attacker', 'xishan', 'attacker', { enemyGeneralId: 'yuenan_ruanguangzuan', from: 'city_giadinh', city: at('city_fuchun', 'xishan', 'yuenan'), troops: 20000, route: [p('芽庄', 12.24, 109.19, land())], finalLeg: sea() }),
    // ── 第 116 棒 ──
    B('evt_2487', '116', 'xike_lanjite', 'attacker', 'dulan_d', 'attacker', { enemyGeneralId: 'dulan_muzaffarkhan', from: 'city_laheer', city: at('city_malisi', 'dulan_d', 'xike'), troops: 20000, route: [p('萨希瓦尔', 30.67, 73.11, land()), p('图兰巴', 30.53, 72.24, land())], finalLeg: land() }),
    B('evt_2491', '116', 'pangzha_halixinge', 'attacker', 'dulan_d', 'attacker', { enemyGeneralId: 'dulan_azimuhan', from: 'city_laheer', city: at('city_baishawa', 'barakzai_afghan', 'xike'), troops: 22500, route: [p('古杰兰瓦拉', 32.16, 74.19, land()), p('蒙格', 32.64744, 73.50914, land()), p('阿托克', 33.7666, 72.3608, land())] }),
    B('evt_2499', '116', 'xike_gen_732', 'defender', 'buliedian', 'attacker', { enemyGeneralId: 'buliedian_gen_731', from: 'city_laheer', troops: 20000, route: [p('费罗兹普尔', 30.93, 74.61, land())] }),
    // ── 第 117 棒 ──
    B('evt_2502', '117', 'manzhou_d_gen_733', 'defender', 'taiping', 'attacker', { enemyGeneralId: 'taiping_yangxiuqing', from: 'city_wuchang', city: at('city_wuchang', 'manzhou_d', 'taiping'), troops: 30000, loserTroops: 10000 }),
    B('evt_2505', '117', 'gen_zengguofan', 'defender', 'taiping', 'attacker', { enemyGeneralId: 'taiping_shidakai', from: 'city_linzheng', troops: 30000, loserTroops: 25000, route: [p('柴桑', 29.6802, 115.9964, land())], finalLeg: land() }),
    B('evt_2509', '117', 'manzhou_d_gen_735', 'defender', 'taiping', 'attacker', { enemyGeneralId: 'taiping_gen_734', from: 'city_chaisang', troops: 30000, loserTroops: 6000 }),
    B('evt_2513', '117', 'bfe_zengguoquan', 'attacker', 'taiping', 'attacker', { enemyGeneralId: 'taiping_gen_736', from: 'city_wancheng', city: at('city_wancheng', 'taiping', 'manzhou_d'), troops: 30000 }),
    B('evt_2517', '117', 'bfe_zengguoquan', 'attacker', 'taiping', 'attacker', { enemyGeneralId: 'gen_li_xiucheng', from: 'city_nanjing', city: at('city_nanjing', 'taiping', 'manzhou_d'), troops: 30000, loserTroops: 10000 }),
];
