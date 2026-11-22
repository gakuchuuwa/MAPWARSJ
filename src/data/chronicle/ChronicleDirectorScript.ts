/**
 * 编年史导演编排表（2026-11-13，AI 导演定稿；主人授权「剧本由 AI 安排」）。
 *
 * 只写「编排」：哪场进主线、跟谁（随行主将）、打仗还是叙事、对手是谁。
 * 事件名、年份、坐标、两段播报一律取自编年史 json（唯一真源），由
 * `tools/chronicle/import-mainline.mts` 合成为 `ChronicleMainline.generated.ts`，本表不重复。
 *
 * 当前范围：全卷 16 段、184 棒、1,022 场（前 550—1864，67 / 67 文化全覆盖）。
 * 依据：第 1—3 棒 `docs/02-design/systems/编年史开篇-第一段第1至3棒-细节清单-2026-11-13.md`；
 * 第 4 棒起按 GG《主线大纲_审定版_2026-11-13》棒次，逐场按史定案（出处写在每行注释）。
 * 主线每场都开战：玩家去该场出发据点找随行主将（路上念战略播报）→ 随军行军（有史载途经地按站走）→ 战场进战术模式（念战术播报）。
 * 同一主将连战：军团自上一战场续行；换主将：战后离队去下一场出发据点。
 * 史无两军交战的不收；据点代表方圆 50km，被攻城落在某据点 50km 内即按该据点打；同据点同场战争只留最知名一场（注「不收」）；
 * 距现有据点均超过 50km 的注「待定」（须新建据点）。
 */

export interface ChronicleScriptEntry {
    /** 编年史 json 的事件 ID */
    eventId: string;
    /** 棒号（第 1—3 棒为旧版接力链；第 4 棒起同 GG 大纲棒号，如 '6A'） */
    baton: number | string;
    /** 随行主将：玩家这一场跟谁 */
    leadGeneralId: string;
    /** battle：开战术战；narrative：只播报不开战 */
    kind: 'battle' | 'narrative';
    /** 主将在这一战站哪边 */
    role?: 'attacker' | 'defender';
    /** 对手势力 */
    enemyFactionId?: string;
    /** 对手武将（史失其名则不填，显示「军团名＋将军」） */
    enemyGeneralId?: string;
    /** 史载胜方（按史，不按游戏胜负） */
    winner?: 'attacker' | 'defender' | 'draw';
    /** 受这一战影响的据点：开战前归史实守方、战后归史载结果（攻城战的被攻城必填） */
    city?: { cityId: string; before: string; after: string };
    /** 出发据点：玩家到此与随行主将会合、军团自此起兵（不填＝主将所挂据点）；同一主将连战时军团自上一战场续行，不用此项 */
    from?: string;
    /** 守方援军：主将从城外赶来救被围之城（史载回救/驰援），不套「就地守城」，照 from 与 route 行军 */
    relief?: true;
    /** 史载行军途经地（按先后，不含出发据点与战场本身）；每站须有史料出处（写在注释） */
    route?: { name: string; lat: number; lng: number }[];
    /** 史载胜方兵力（原始史实数字，导入时海陆统一保底 5000、封顶 30000；不填则默认 30000）。未填 loserTroops 时双方都按它 1:1 */
    troops?: number;
    /**
     * 史载败方兵力（原始史实数字，导入时海陆统一保底 5000、封顶 30000）。
     * 🔴 [2026-11-18 / 11-22 主人定] 填了就按：胜方史实兵力 > 败方 → 双方各按史实后夹在 5000–30000（温泉关 波斯 3 万 对 希腊 7 千）；
     *    胜方 ≤ 败方（以少胜多／相等）→ 双方都取胜方兵力后夹在 5000–30000（桶狭间 史实 3 千 → 双方保底 5 千）。
     * 平局场不套此规则，仍按 troops 1:1。
     */
    loserTroops?: number;
}

type Win = 'attacker' | 'defender' | 'draw';
/** 打：随行主将、站边、对手势力、史载胜方；其余（对手武将 / 据点 / 途经）放 more */
const B = (eventId: string, baton: string, leadGeneralId: string, role: 'attacker' | 'defender', enemyFactionId: string, winner: Win,
    more: Partial<ChronicleScriptEntry> = {}): ChronicleScriptEntry => ({ eventId, baton, leadGeneralId, kind: 'battle', role, enemyFactionId, winner, ...more });
const at = (cityId: string, before: string, after: string) => ({ cityId, before, after });
const p = (name: string, lat: number, lng: number) => ({ name, lat, lng });

export const CHRONICLE_SCRIPT: readonly ChronicleScriptEntry[] = [
    // ── 第 1 棒 · 居鲁士开国 ──
    B('evt_0001', '1', 'ailan_julushi', 'defender', 'midi', 'defender', { enemyGeneralId: 'midi_astyages', from: 'city_bosibolisi', troops: 10000 }),
    B('evt_0005', '1', 'ailan_julushi', 'defender', 'ldiya', 'draw', { enemyGeneralId: 'ldiya_keluoyisi', from: 'city_bosibolisi', route: [p('阿尔贝拉', 36.19, 44.01)], troops: 20000 }),
    B('evt_0006', '1', 'ailan_julushi', 'attacker', 'ldiya', 'attacker', { enemyGeneralId: 'ldiya_keluoyisi', from: 'city_hatusha', city: at('city_sifaerde', 'ldiya', 'aqimeinide'), route: [p('安卡拉', 39.9289, 32.8547), p('戈尔迪乌姆', 39.65, 31.98)], troops: 30000 }),
    B('evt_0007', '1', 'aqimeinide_mazares', 'attacker', 'ldiya', 'attacker', { enemyGeneralId: 'ldiya_pactyes', from: 'city_geerdiweng', city: at('city_sifaerde', 'ldiya', 'aqimeinide'), route: [p('凯莱奈', 38.06, 30.16), p('科洛赛', 37.79, 29.26)], troops: 5000 }),
    B('evt_0008', '1', 'aqimeinide_harpagus', 'attacker', 'aiaoniya', 'attacker', { enemyGeneralId: 'aiaoniya_phocaea_shouling', from: 'city_sifaerde', city: at('city_kelazuomeinai', 'aiaoniya', 'aqimeinide'), route: [p('马格尼西亚', 38.61, 27.43)], troops: 6000 }),
    B('evt_0009', '1', 'aqimeinide_harpagus', 'attacker', 'lycia', 'attacker', { enemyGeneralId: 'lycia_shouling', from: 'city_kelazuomeinai', city: at('city_xanthos', 'lycia', 'aqimeinide'), route: [p('以弗所', 37.94, 27.34), p('哈利卡纳苏斯', 37.03, 27.43), p('考诺斯', 36.83, 28.62)], troops: 5000 }),
    B('evt_0013', '1', 'ailan_julushi', 'attacker', 'jialedi', 'attacker', { enemyGeneralId: 'bfe2_nabonidus', from: 'city_susa', city: at('city_bageda', 'jialedi', 'aqimeinide'), route: [], troops: 20000 }),
    B('evt_0014', '1', 'ailan_julushi', 'attacker', 'jialedi', 'attacker', { enemyGeneralId: 'wuer_boshasha', from: 'city_bageda', city: at('city_babilun', 'jialedi', 'aqimeinide'), troops: 20000 }),
    B('evt_0021', '1', 'ailan_julushi', 'attacker', 'sijitai', 'defender', { enemyGeneralId: 'sijitai_tomyris', from: 'city_babilun', route: [], troops: 20000 }),
    // ── 第 2 棒 · 冈比西斯征埃及 ──
    B('evt_0025', '2', 'gen_cambyses', 'attacker', 'feilisidin', 'attacker', { enemyGeneralId: 'feilisidin_gaza_shouling', from: 'city_susa', city: at('city_jiasa', 'feilisidin', 'aqimeinide'), route: [p('巴比伦', 32.5425, 44.4211), p('大马士革', 33.5131, 36.3094), p('阿卡', 32.92139, 35.06889)], troops: 10000 }),
    B('evt_0026', '2', 'gen_cambyses', 'attacker', 'aiji', 'attacker', { enemyGeneralId: 'aiji_psamtik_iii', from: 'city_jiasa', city: at('city_mengfeisi', 'aiji', 'aqimeinide'), troops: 20000 }),
    B('evt_0028', '2', 'gen_cambyses', 'attacker', 'kushi', 'defender', { enemyGeneralId: 'kushi_border_shouling', from: 'city_mengfeisi', route: [p('瓦塞特', 25.7, 32.64)], troops: 10000 }),
    // ── 第 3 棒 · 大流士 ──
    B('evt_0031', '3', 'aqimeinide_daliushi', 'attacker', 'jialedi', 'attacker', { enemyGeneralId: 'bfe2_nidintu_bel', from: 'city_hamadan', city: at('city_babilun', 'jialedi', 'aqimeinide'), route: [p('呼勒万', 34.35, 45.9)], troops: 20000 }),
    B('evt_0032', '3', 'aqimeinide_daliushi', 'attacker', 'midi', 'attacker', { enemyGeneralId: 'midi_phraortes', from: 'city_babilun', city: at('city_hamadan', 'midi', 'aqimeinide'), route: [p('呼勒万', 34.35, 45.9)], troops: 20000 }),
    B('evt_0041', '3', 'aqimeinide_megabazus', 'attacker', 'paeonia', 'attacker', { enemyGeneralId: 'paeonia_shouling', from: 'city_junshitandingbao', route: [p('佩林索斯', 40.98, 27.96)], troops: 30000 }),
    B('evt_0056', '3', 'aqimeinide_megabates', 'attacker', 'naxos', 'defender', { enemyGeneralId: 'naxos_shouling', from: 'city_miletus', city: at('city_chimarros', 'naxos', 'naxos'), route: [p('希俄斯', 38.37, 26.14)], troops: 8000 }),
    B('evt_0058', '3', 'gen_artaphernes', 'defender', 'aiaoniya', 'defender', { enemyGeneralId: 'aiaoniya_charopinus', from: 'city_sifaerde', city: at('city_sifaerde', 'aqimeinide', 'aqimeinide'), troops: 10000 }),
    B('evt_0059', '3', 'gen_artaphernes', 'attacker', 'aiaoniya', 'attacker', { enemyGeneralId: 'aiaoniya_charopinus', from: 'city_sifaerde', troops: 12000 }),
    B('evt_0066', '3', 'gen_artaphernes', 'attacker', 'aiaoniya', 'attacker', { enemyGeneralId: 'aiaoniya_dionysius', from: 'city_yifusuo', route: [], troops: 20000 }),
    B('evt_0067', '3', 'gen_artaphernes', 'attacker', 'aiaoniya', 'attacker', { enemyGeneralId: 'aiaoniya_miletus_shouling', from: 'city_miletus', city: at('city_miletus', 'aiaoniya', 'aqimeinide'), troops: 20000 }),
    // 换将首场 from＝奇里乞亚整军地阿达纳（非主将据点苏萨）；距上场米利都≈714km，≥半屏500km
    B('evt_0070', '3', 'bfe2_mardonius', 'attacker', 'seleisi', 'attacker', { enemyGeneralId: 'seleisi_brygi_shouling', from: 'city_adana', route: [p('羊河', 40.332, 26.6), p('萨索斯', 40.779, 24.711)], troops: 15000 }),
    B('evt_0072', '3', 'gen_datis', 'attacker', 'xila', 'defender', { enemyGeneralId: 'gen_miltiades', from: 'city_adana', route: [p('希马鲁塔', 36.965, 25.53), p('提洛', 37.39, 25.27), p('卡里斯托斯', 38.01, 24.42)], troops: 10500 }),
    // ── 第 4 棒 · 薛西斯入侵 ──
    // from＝撒狄（斯法尔德）：希罗多德 VII.37 薛西斯自撒狄进兵；段表勿再盖成斯巴达（那是列奥尼达路线）
    B('evt_0081', '4', 'bfe2_xerxes_i', 'attacker', 'lagoniya', 'attacker', { city: at('city_deerfei', 'lagoniya', 'aqimeinide'), enemyGeneralId: 'gen_leonidas', from: 'city_sifaerde', route: [p('羊河', 40.332, 26.6)], troops: 30000, loserTroops: 7000 }),
    // ↑ 兵力：波斯军今人估计 7 万以上（封顶记 3 万）；希腊联军希罗多德 VII.202–203 列伯罗奔尼撒约 3,100 人＋中希腊诸邦，今人合计约 7,000
    // 温泉关破后波斯入雅典焚卫城（希罗多德 VIII.50–55），萨拉米斯开战时雅典在波斯手里；战后薛西斯退兵，雅典人回城（VIII.97–117、IX.3）
    B('evt_0082', '4', 'bfe2_xerxes_i', 'attacker', 'xila', 'defender', { enemyGeneralId: 'gen_themistocles', from: 'city_yadian', city: at('city_yadian', 'aqimeinide', 'xila'), troops: 20000 }),
    B('evt_0083', '4', 'gen_aristides', 'defender', 'aqimeinide', 'defender', { enemyGeneralId: 'bfe2_mardonius', from: 'city_yadian', troops: 30000 }),
    B('evt_0084', '4', 'lagoniya_leotychidas', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'aqimeinide_tigranes', from: 'city_tiluo', route: [p('伊卡里亚', 37.6, 26.15)], troops: 20000, loserTroops: 12500 }),
    B('evt_0085', '4', 'gen_aristides', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'aqimeinide_byzantium_shouling', from: 'city_yadian', city: at('city_junshitandingbao', 'aqimeinide', 'lagoniya'), route: [p('莱姆诺斯', 39.88, 25.06), p('羊河', 40.332, 26.6)], troops: 15000 }),
    // ── 第 5 棒 · 客蒙与提洛同盟 ──
    B('evt_0087', '5', 'xila_cimon', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'aqimeinide_boges', from: 'city_yadian', city: at('city_anfeibolisi', 'aqimeinide', 'xila'), route: [p('斯库罗斯', 38.904, 24.563), p('斯基亚索斯', 39.16, 23.49)], troops: 7000 }),
    B('evt_0088', '5', 'xila_cimon', 'attacker', 'dolopes', 'attacker', { enemyGeneralId: 'dolopes_shouling', from: 'city_anfeibolisi', city: at('city_skyros', 'dolopes', 'xila'), route: [p('莱姆诺斯', 39.88, 25.06)], troops: 5000 }),
    B('evt_0092', '5', 'xila_cimon', 'attacker', 'naxos', 'attacker', { enemyGeneralId: 'naxos_shouling', from: 'city_skyros', city: at('city_chimarros', 'naxos', 'xila'), route: [p('提洛', 37.39, 25.27)], troops: 9000 }),
    B('evt_0094', '5', 'xila_cimon', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'aqimeinide_tithraustes', from: 'city_chimarros', route: [p('法塞利斯', 36.52, 30.55)], troops: 20000 }),
    B('evt_0095', '5', 'xila_cimon', 'attacker', 'thasos', 'attacker', { enemyGeneralId: 'thasos_shouling', from: 'city_peierge', route: [p('罗得城', 36.44, 28.22)], troops: 20000, loserTroops: 14000 }),
    B('evt_0096', '5', 'lagoniya_archidamus_ii', 'defender', 'messenia', 'defender', { enemyGeneralId: 'messenia_shouling', from: 'city_sparta', city: at('city_sparta', 'lagoniya', 'lagoniya'), troops: 10000 }),
    B('evt_0097', '5', 'xila_cimon', 'attacker', 'thasos', 'attacker', { enemyGeneralId: 'thasos_shouling', from: 'city_yadian', city: at('city_thasos', 'thasos', 'xila'), route: [p('斯库罗斯', 38.904, 24.563), p('莱姆诺斯', 39.88, 25.06)], troops: 10000 }),
    // ── 第 6A 棒 · 伯里克利 ──
    B('evt_0102', '6A', 'xila_pericles', 'attacker', 'lagoniya', 'defender', { enemyGeneralId: 'lagoniya_nicomedes', from: 'city_yadian', troops: 11500 }),
    B('evt_0103', '6A', 'xila_myronides', 'attacker', 'boootiya', 'attacker', { enemyGeneralId: 'boootiya_shouling', from: 'city_yadian', route: [], troops: 11000 }),
    B('evt_0105', '6A', 'xila_tolmides', 'attacker', 'lagoniya', 'attacker', { enemyGeneralId: 'lagoniya_gythium_shouling', from: 'city_yadian', route: [p('米洛斯', 36.725, 24.423)], troops: 4000 }),
    B('evt_0109', '6A', 'xila_cimon', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'aqimeinide_artabazus', from: 'city_yadian', route: [p('提洛', 37.39, 25.27), p('罗得城', 36.44, 28.22), p('法塞利斯', 36.52, 30.55)], troops: 20000 }),
    B('evt_0111', '6A', 'xila_tolmides', 'defender', 'boootiya', 'attacker', { enemyGeneralId: 'boootiya_sparton', from: 'city_yadian', route: [], troops: 3500 }),
    B('evt_0112', '6A', 'xila_pericles', 'attacker', 'chalcis', 'attacker', { enemyGeneralId: 'chalcis_shouling', from: 'city_yadian', city: at('city_thebes', 'chalcis', 'xila'), troops: 5000 }),
    B('evt_0117', '6A', 'xila_pericles', 'attacker', 'aiaoniya', 'attacker', { enemyGeneralId: 'aiaoniya_melissus', from: 'city_yadian', route: [p('提洛', 37.39, 25.27), p('伊卡里亚', 37.6, 26.15)], troops: 8800 }),
    B('evt_0118', '6A', 'xila_pericles', 'attacker', 'aiaoniya', 'attacker', { enemyGeneralId: 'aiaoniya_melissus', from: 'city_miletus', city: at('city_miletus', 'aiaoniya', 'xila'), troops: 18000 }),
    // ── 第 6B 棒 · 伯罗奔尼撒战争前夜 ──
    B('evt_0121', '6B', 'xila_hagenong', 'attacker', 'seleisi', 'attacker', { enemyGeneralId: 'seleisi_edoni_shouling', from: 'city_anfeibolisi', city: at('city_anfeibolisi', 'seleisi', 'xila'), troops: 5000 }),
    B('evt_0122', '6B', 'corcyra_meiciades', 'defender', 'corinth', 'defender', { enemyGeneralId: 'corinth_timanor', from: 'city_kefu', troops: 16000, loserTroops: 15000 }),
    B('evt_0123', '6B', 'corcyra_meiciades', 'defender', 'corinth', 'attacker', { enemyGeneralId: 'corinth_xenocleides', from: 'city_kefu', troops: 20000 }),
    B('evt_0124', '6B', 'xila_callias', 'attacker', 'chalkidike', 'attacker', { enemyGeneralId: 'chalkidike_aristeus', from: 'city_yadian', route: [p('斯库罗斯', 38.904, 24.563), p('斯基亚索斯', 39.16, 23.49)], troops: 3600, loserTroops: 2200 }),
    B('evt_0126', '6B', 'xila_phormio', 'defender', 'lagoniya', 'defender', { enemyGeneralId: 'gen_brasidas', from: 'city_yadian', troops: 4000 }),
    B('evt_0127', '6B', 'xila_paches', 'attacker', 'mytilene', 'attacker', { enemyGeneralId: 'mytilene_shouling', from: 'city_yadian', city: at('city_mytilene', 'mytilene', 'xila'), route: [p('希俄斯', 38.37, 26.14)], troops: 1000 }),
    B('evt_0128', '6B', 'lagoniya_archidamus_ii', 'attacker', 'plataea', 'attacker', { enemyGeneralId: 'plataea_eupompides', from: 'city_sparta', city: at('city_thebes', 'plataea', 'boootiya'), route: [p('科林斯', 37.906, 22.88)], troops: 5000, loserTroops: 1000 }),
    // 兵力：修昔底德 3.107 明载伯罗奔尼撒联军战线更长（攻方人多）；雅典以伏击胜 → 以少胜多，双方取胜方
    B('evt_0129', '6B', 'lagoniya_eurylochus', 'attacker', 'xila', 'defender', { enemyGeneralId: 'xila_demosthenes', from: 'city_deerfei', route: [p('诺帕克都', 38.39, 21.83), p('普罗希翁', 38.52, 21.25)], troops: 5000, loserTroops: 10000 }),
    // ── 第 7A 棒 · 克里昂与尼西亚斯 ──
    // 胜方守军 4200 > 败方攻军 1000 → 各按史实（与海战表 att/def 一致）；勿写成单边 1000 导致 1:1
    B('evt_0130', '7A', 'xila_demosthenes', 'defender', 'lagoniya', 'defender', { enemyGeneralId: 'gen_brasidas', from: 'city_anbulajiya', route: [p('扎金索斯', 37.78, 20.9)], troops: 4200, loserTroops: 1000 }),
    // 兵力：雅典 3000 攻，岛上斯巴达守军修昔底德记约 420 人（阵亡 128、被俘 292）→ 败方 420（保底 1000）
    B('evt_0131', '7A', 'bfe2_cleon', 'attacker', 'lagoniya', 'attacker', { enemyGeneralId: 'lagoniya_epitadas', from: 'city_yadian', route: [p('扎金索斯', 37.78, 20.9)], troops: 11000, loserTroops: 1000 }),
    B('evt_0132', '7A', 'xila_hippocrates', 'defender', 'boootiya', 'attacker', { enemyGeneralId: 'boootiya_pagondas', from: 'city_yadian', troops: 18500, loserTroops: 18000 }),
    B('evt_0134', '7A', 'gen_brasidas', 'defender', 'xila', 'defender', { enemyGeneralId: 'bfe2_cleon', from: 'city_anfeibolisi', troops: 2500, loserTroops: 2000 }),
    B('evt_0135', '7A', 'xila_nixiyasi', 'attacker', 'lagoniya', 'attacker', { enemyGeneralId: 'lagoniya_scione_shouling', from: 'city_yadian', city: at('city_aolinsuosi', 'lagoniya', 'xila'), route: [p('斯库罗斯', 38.904, 24.563), p('斯基亚索斯', 39.16, 23.49)], troops: 4500 }),
    B('evt_0136', '7A', 'xila_alcibiades', 'attacker', 'epidaurus', 'defender', { enemyGeneralId: 'epidaurus_shouling', from: 'city_yadian', city: at('city_corinth', 'epidaurus', 'epidaurus'), troops: 6000 }),
    B('evt_0137', '7A', 'lagoniya_agis_ii', 'attacker', 'argos', 'attacker', { enemyGeneralId: 'argos_thrasyllus', from: 'city_sparta', route: [], troops: 9200 }),
    B('evt_0139', '7A', 'xila_cleomedes', 'attacker', 'melos', 'attacker', { enemyGeneralId: 'melos_shouling', from: 'city_yadian', city: at('city_melos', 'melos', 'xila'), route: [p('基斯诺斯', 37.39, 24.42)], troops: 3420 }),
    B('evt_0140', '7A', 'xila_nixiyasi', 'attacker', 'syracuse', 'attacker', { enemyGeneralId: 'syracuse_hermocrates', from: 'city_yadian', route: [p('科孚', 39.62, 19.92), p('卡塔纳', 37.5, 15.09)], troops: 6430 }),
    B('evt_0141', '7A', 'xila_nixiyasi', 'attacker', 'syracuse', 'defender', { enemyGeneralId: 'syracuse_gylippus', from: 'city_syracuse', city: at('city_syracuse', 'syracuse', 'syracuse'), troops: 9700, loserTroops: 7110 }),
    B('evt_0142', '7A', 'syracuse_gylippus', 'defender', 'xila', 'defender', { enemyGeneralId: 'xila_nixiyasi', from: 'city_syracuse', troops: 15200, loserTroops: 22000 }),
    // ── 第 7B 棒 · 亚西比德与吕山德 ──
    B('evt_0144', '7B', 'xila_alcibiades', 'attacker', 'lagoniya', 'attacker', { enemyGeneralId: 'lagoniya_mindarus', from: 'city_miletus', route: [p('希俄斯', 38.37, 26.14), p('米蒂利尼', 39.11, 26.555)], troops: 18400 }),
    B('evt_0145', '7B', 'xila_alcibiades', 'attacker', 'lagoniya', 'attacker', { enemyGeneralId: 'lagoniya_mindarus', from: 'city_yanghe', route: [], troops: 17200, loserTroops: 12000 }),
    B('evt_0148', '7B', 'xila_alcibiades', 'attacker', 'lagoniya', 'attacker', { enemyGeneralId: 'lagoniya_helixus', from: 'city_dasijiliweng', city: at('city_junshitandingbao', 'lagoniya', 'xila'), route: [], troops: 5000 }),
    B('evt_0150', '7B', 'xila_thrasyllus', 'attacker', 'lagoniya', 'attacker', { enemyGeneralId: 'lagoniya_callicratidas', from: 'city_yadian', route: [p('萨摩斯', 37.75, 26.98)], troops: 20000 }),
    B('evt_0152', '7B', 'xila_feiluokelisi', 'defender', 'lagoniya', 'attacker', { enemyGeneralId: 'gen_lysander', from: 'city_yanghe', troops: 20000 }),
    B('evt_0153', '7B', 'gen_lysander', 'attacker', 'xila', 'attacker', { enemyGeneralId: 'xila_theramenes', from: 'city_yanghe', city: at('city_yadian', 'xila', 'lagoniya'), route: [p('米蒂利尼', 39.11, 26.555)], troops: 30000 }),
    B('evt_0155', '7B', 'lagoniya_critias', 'defender', 'xila', 'attacker', { enemyGeneralId: 'xila_thrasybulus', from: 'city_yadian', troops: 1000 }),
    B('evt_0156', '7B', 'lagoniya_agis_ii', 'attacker', 'yilisi', 'attacker', { enemyGeneralId: 'yilisi_thrasydaeus', from: 'city_sparta', route: [p('曼丁尼亚', 37.617, 22.395)], troops: 4000 }),
    // ── 第 8A 棒 · 色诺芬与万人军 ──
    // 兵力：本场对手建模为希腊万人军（enemyFactionId=xila／色诺芬），按《长征记》I.7.10 重装 10,400＋轻装约 2,500＝12,900；
    // 小居鲁士的波斯叛军不属「希腊」势力，不并入（原 25,700 是「小居鲁士全军」口径，与本场对手势力对不上）。
    B('evt_0157', '8A', 'aqimeinide_artaxerxes_ii', 'defender', 'xila', 'defender', { enemyGeneralId: 'xila_xenophon', from: 'city_bosibolisi', route: [p('苏萨', 32.1906, 48.2578)], troops: 30000, loserTroops: 12900 }),
    // 关隘战：json 战斗类型为「关隘战」，不写被攻之城 → 按野战／隘口战打。
    // 特拉布宗当时是锡诺普的希腊殖民城、非波斯属地，色诺芬抵该城为受接济、未攻城（《长征记》IV.8）；
    // 截击实际发生在肯特里特斯河北岸关隘（《长征记》IV.3），故本场不写 at()。
    B('evt_0158', '8A', 'aqimeinide_orontes', 'defender', 'xila', 'attacker', { enemyGeneralId: 'xila_xenophon', from: 'city_tushpa', route: [p('肯特里特斯河渡口', 37.93, 41.88)], troops: 8600 }),
    B('evt_0159', '8A', 'lagoniya_dercylidas', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'bfe2_pharnabazus', from: 'city_yifusuo', city: at('city_teluoyi', 'aqimeinide', 'lagoniya'), route: [p('佩尔加蒙', 39.12, 27.18)], troops: 8000 }),
    // ── 第 8B 棒 · 科林斯战争 ──
    B('evt_0164', '8B', 'gen_lysander', 'attacker', 'boootiya', 'defender', { enemyGeneralId: 'boootiya_ismenias', from: 'city_deerfei', city: at('city_thebes', 'boootiya', 'boootiya'), troops: 7000 }),
    B('evt_0165', '8B', 'bfe2_conon', 'attacker', 'lagoniya', 'attacker', { enemyGeneralId: 'lagoniya_peisander', from: 'city_rhodes', troops: 18000, loserTroops: 17000 }),
    B('evt_0166', '8B', 'bfe2_conon', 'attacker', 'lagoniya', 'attacker', { enemyGeneralId: 'lagoniya_cythera_shouling', from: 'city_halikanasu', route: [p('米洛斯', 36.725, 24.423)], troops: 16000 }),
    B('evt_0168', '8B', 'xila_iphicrates', 'attacker', 'lagoniya', 'attacker', { enemyGeneralId: 'lagoniya_lechaeum_shouling', from: 'city_yadian', troops: 1500 }),
    B('evt_0171', '8B', 'gen_chabrias', 'attacker', 'lagoniya', 'attacker', { enemyGeneralId: 'lagoniya_gorgopas', from: 'city_yadian', troops: 1000 }),
    B('evt_0174', '8B', 'lagoniya_agesipolis_i', 'attacker', 'mantinea', 'attacker', { enemyGeneralId: 'mantinea_shouling', from: 'city_sparta', city: at('city_mantinea', 'mantinea', 'lagoniya'), troops: 9000 }),
    // ── 第 9 棒 · 底比斯霸权 ──
    B('evt_0176', '9', 'lagoniya_phoebidas', 'attacker', 'boootiya', 'attacker', { enemyGeneralId: 'boootiya_ismenias', from: 'city_sparta', city: at('city_thebes', 'boootiya', 'lagoniya'), route: [p('曼丁尼亚', 37.617, 22.395), p('科林斯', 37.906, 22.88)], troops: 2000 }),
    B('evt_0177', '9', 'lagoniya_teleutias', 'attacker', 'chalkidike', 'defender', { enemyGeneralId: 'chalkidike_olynthus_shouling', from: 'city_sparta', route: [p('科林斯', 37.906, 22.88), p('底比斯', 38.32, 23.31), p('佩利纳', 39.57, 21.93), p('佩拉', 40.76, 22.5192)], troops: 8000 }),
    B('evt_0179', '9', 'lagoniya_agesipolis_i', 'attacker', 'chalkidike', 'attacker', { enemyGeneralId: 'chalkidike_torone_shouling', from: 'city_sparta', city: at('city_torone', 'chalkidike', 'lagoniya'), route: [p('科林斯', 37.906, 22.88), p('佩利纳', 39.57, 21.93), p('佩拉', 40.76, 22.5192), p('奥林索斯', 40.29, 23.35)], troops: 7000 }),
    B('evt_0180', '9', 'lagoniya_lysanoridas', 'defender', 'boootiya', 'attacker', { enemyGeneralId: 'boootiya_pelopidas', from: 'city_thebes', city: at('city_thebes', 'lagoniya', 'boootiya'), troops: 12000, loserTroops: 1500 }),
    B('evt_0182', '9', 'gen_chabrias', 'defender', 'lagoniya', 'defender', { enemyGeneralId: 'bfe2_pollis', from: 'city_yadian', route: [p('基斯诺斯', 37.39, 24.42), p('提洛', 37.39, 25.27)], troops: 16600, loserTroops: 13000 }),
    B('evt_0183', '9', 'boootiya_pelopidas', 'attacker', 'lagoniya', 'attacker', { enemyGeneralId: 'lagoniya_gorgoleon', from: 'city_thebes', troops: 1000 }),
    B('evt_0184', '9', 'xila_timotheus', 'defender', 'lagoniya', 'defender', { enemyGeneralId: 'lagoniya_nicolochus', from: 'city_yadian', route: [p('科孚', 39.62, 19.92)], troops: 12000, loserTroops: 11000 }),
    B('evt_0186', '9', 'xila_iphicrates', 'attacker', 'lagoniya', 'attacker', { enemyGeneralId: 'lagoniya_mnasippus', from: 'city_yadian', route: [p('凯法利尼亚', 38.25, 20.65)], troops: 14000 }),
    B('evt_0187', '9', 'gen_epaminondas', 'defender', 'lagoniya', 'defender', { enemyGeneralId: 'bfe2_cleombrotus_i', from: 'city_thebes', troops: 7700 }),
    B('evt_0190', '9', 'lagoniya_archidamus_iii', 'attacker', 'arcadia', 'attacker', { enemyGeneralId: 'arcadia_lycomedes', from: 'city_sparta', troops: 8000 }),
    B('evt_0192', '9', 'xila_timotheus', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'aqimeinide_kyprothemis', from: 'city_yadian', city: at('city_miletus', 'aqimeinide', 'xila'), route: [p('希俄斯', 38.37, 26.14)], troops: 8000 }),
    B('evt_0194', '9', 'boootiya_pelopidas', 'attacker', 'sesali', 'attacker', { enemyGeneralId: 'sesali_alexander_pherae', from: 'city_thebes', route: [p('德尔斐', 38.482, 22.501)], troops: 9250 }),
    B('evt_0195', '9', 'xila_timotheus', 'attacker', 'chalkidike', 'attacker', { enemyGeneralId: 'chalkidike_potidaea_shouling', from: 'city_yadian', city: at('city_aolinsuosi', 'chalkidike', 'xila'), route: [p('斯库罗斯', 38.904, 24.563), p('斯基亚索斯', 39.16, 23.49)], troops: 7000 }),
    B('evt_0196', '9', 'gen_epaminondas', 'attacker', 'lagoniya', 'attacker', { enemyGeneralId: 'lagoniya_agesilaus', from: 'city_thebes', route: [p('雅典', 37.98, 23.72), p('科林斯', 37.906, 22.88)], troops: 27500, loserTroops: 22000 }),
    // ── 第 10 棒 · 腓力二世 ──
    B('evt_0198', '10', 'yili_bardylis', 'attacker', 'maqidun', 'attacker', { enemyGeneralId: 'maqidun_perdiccas_iii', from: 'city_peiliang', troops: 12000 }),
    B('evt_0199', '10', 'gen_philip_ii', 'defender', 'xila', 'defender', { enemyGeneralId: 'xila_argaeus_ii', from: 'city_salonica', troops: 4000 }),
    B('evt_0200', '10', 'gen_philip_ii', 'attacker', 'yili', 'attacker', { enemyGeneralId: 'yili_bardylis', from: 'city_salonica', route: [p('佩利昂', 40.7306, 20.8625)], troops: 10600, loserTroops: 10500 }),
    B('evt_0203', '10', 'boootiya_pammenes', 'attacker', 'phokis', 'attacker', { enemyGeneralId: 'phokis_feiluomoluosi', from: 'city_thebes', troops: 13000, loserTroops: 11500 }),
    B('evt_0204', '10', 'gen_philip_ii', 'attacker', 'methone', 'attacker', { enemyGeneralId: 'methone_shouling', from: 'city_salonica', city: at('city_salonica', 'methone', 'maqidun'), troops: 9000 }),
    B('evt_0206', '10', 'gen_philip_ii', 'attacker', 'phokis', 'attacker', { enemyGeneralId: 'phokis_aonuomakusi', from: 'city_salonica', route: [p('迪翁', 40.17, 22.49)], troops: 23000, loserTroops: 20500 }),
    B('evt_0209', '10', 'gen_philip_ii', 'attacker', 'chalkidike', 'attacker', { enemyGeneralId: 'chalkidike_outikelatesi', from: 'city_pelina', city: at('city_anfeibolisi', 'chalkidike', 'maqidun'), route: [p('迪翁', 40.17, 22.49), p('佩拉', 40.76, 22.5192)], troops: 9000 }),
    B('evt_0210', '10', 'gen_philip_ii', 'attacker', 'chalkidike', 'attacker', { enemyGeneralId: 'chalkidike_lasiteniesi', from: 'city_anfeibolisi', city: at('city_aolinsuosi', 'chalkidike', 'maqidun'), troops: 18000 }),
    B('evt_0212', '10', 'gen_philip_ii', 'attacker', 'yili', 'attacker', { enemyGeneralId: 'yili_pleuratus_i', from: 'city_aolinsuosi', route: [p('佩拉', 40.76, 22.5192), p('佩利昂', 40.7306, 20.8625)], troops: 15000 }),
    B('evt_0216', '10', 'gen_philip_ii', 'attacker', 'seleisi', 'attacker', { enemyGeneralId: 'seleisi_kersobleptes', from: 'city_dyrrachium', route: [p('佩拉', 40.76, 22.5192), p('安菲波利斯', 40.82, 23.85)], troops: 20000 }),
    B('evt_0219', '10', 'gen_philip_ii', 'attacker', 'sijitai', 'attacker', { enemyGeneralId: 'sijitai_ateas', from: 'city_plovdiv', route: [p('卡比莱', 42.55, 26.48), p('瓦尔纳', 43.214, 27.915)], troops: 20000 }),
    B('evt_0220', '10', 'gen_philip_ii', 'attacker', 'boootiya', 'attacker', { enemyGeneralId: 'bfe2_theagenes', from: 'city_delusitaer', route: [p('安菲波利斯', 40.82, 23.85), p('佩拉', 40.76, 22.5192), p('迪翁', 40.17, 22.49), p('佩利纳', 39.57, 21.93)], troops: 30000 }),
    B('evt_0221', '10', 'gen_philip_ii', 'attacker', 'yili', 'attacker', { enemyGeneralId: 'yili_pleurias', from: 'city_deerfei', route: [p('佩利纳', 39.57, 21.93), p('佩拉', 40.76, 22.5192), p('佩利昂', 40.7306, 20.8625)], troops: 15000 }),
    // ── 第 11 棒 · 亚历山大 ──
    B('evt_0222', '10', 'gen_parmenion', 'defender', 'aqimeinide', 'attacker', { enemyGeneralId: 'halikanasu_memnon', from: 'city_teluoyi', route: [p('佩尔加蒙', 39.12, 27.18)], troops: 4000 }),
    B('evt_0223', '11A', 'gen_alexander_great', 'attacker', 'boootiya', 'attacker', { enemyGeneralId: 'dibisi_phoinix', from: 'city_peiliang', city: at('city_thebes', 'boootiya', 'maqidun'), route: [p('佩利纳', 39.57, 21.93)], troops: 30000, loserTroops: 15000 }),
    B('evt_0224', '11B', 'gen_alexander_great', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'aqimeinide_aerxitesi', from: 'city_thebes', route: [p('安菲波利斯', 40.82, 23.85), p('羊河', 40.332, 26.6)], troops: 18100 }),
    B('evt_0225', '11B', 'gen_alexander_great', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'halikanasu_memnon', from: 'city_gelanikusi', city: at('city_halikanasu', 'aqimeinide', 'maqidun'), route: [p('斯法尔德', 38.48, 28.03), p('以弗所', 37.94, 27.34), p('米利都', 37.5303, 27.2783)], troops: 20000 }),
    B('evt_0226', '11B', 'gen_alexander_great', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'daliushi_iii', from: 'city_halikanasu', route: [p('克桑托斯', 36.356, 29.318), p('法塞利斯', 36.52, 30.55), p('阿斯彭杜斯', 36.9389, 31.1722), p('凯莱奈', 38.06, 30.16), p('戈尔迪乌姆', 39.65, 31.98), p('安卡拉', 39.9289, 32.8547)], troops: 30000 }),
    B('evt_0227', '11B', 'gen_alexander_great', 'attacker', 'kanan', 'attacker', { enemyGeneralId: 'kanan_azemier', from: 'city_antiejiya', city: at('city_tuile', 'kanan', 'maqidun'), route: [p('马拉托斯', 34.84, 35.9)], troops: 20000 }),
    B('evt_0228', '11B', 'gen_alexander_great', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'feilisidin_batisi', from: 'city_tuile', city: at('city_jiasa', 'aqimeinide', 'maqidun'), route: [p('阿卡', 32.92139, 35.06889)], troops: 30000, loserTroops: 15000 }),
    B('evt_0229', '11B', 'gen_alexander_great', 'attacker', 'aqimeinide', 'attacker', { enemyGeneralId: 'daliushi_iii', from: 'city_jiasa', route: [p('推罗', 33.2709, 35.1962), p('塔普萨库斯', 35.91, 38.53)], troops: 30000 }),
    B('evt_0231', '11C', 'gen_alexander_great', 'attacker', 'aqimeinide', 'attacker', { city: at('city_bosibolisi', 'aqimeinide', 'maqidun'), enemyGeneralId: 'aqimeinide_aertabazanuosi', from: 'city_susa', route: [p('乌克西亚山隘', 32.0457, 48.8506)], troops: 17000, loserTroops: 1350 }), // 2026-11-21：from 尼尼微→苏萨（苏萨之后连战续行，去尼尼微旧档）
    B('evt_0232', '11C', 'gen_alexander_great', 'attacker', 'sijitai', 'attacker', { enemyGeneralId: 'sijitai_satraces', from: 'city_bosibolisi', route: [p('里海门', 35.25, 52.34), p('赫拉特', 34.34, 62.19), p('蓝氏城', 36.71248, 67.08252), p('撒马尔罕', 39.6525, 66.9714)], troops: 6000 }),
    B('evt_0233', '11C', 'maqidun_coenus', 'defender', 'sogdian', 'defender', { enemyGeneralId: 'sute_spitamenes', from: 'city_samaerhan', route: [p('羯霜那', 40.124284, 65.341187)], troops: 5000 }),
    B('evt_0234', '11C', 'gen_alexander_great', 'attacker', 'sogdian', 'attacker', { enemyGeneralId: 'suogediyana_arimazes', from: 'city_nuotaka', city: at('city_suogediyanayan', 'sogdian', 'maqidun'), troops: 1000 }),
    B('evt_0235', '11D', 'gen_alexander_great', 'attacker', 'bulu', 'attacker', { enemyGeneralId: 'gen_bolusi', from: 'city_suogediyanayan', route: [p('蓝氏城', 36.71248, 67.08252), p('喀布尔', 34.55, 69.2), p('白沙瓦', 34.01, 71.52), p('阿托克', 33.7666, 72.3608)], troops: 30000 }),
    B('evt_0236', '11D', 'gen_alexander_great', 'attacker', 'malli', 'attacker', { enemyGeneralId: 'malli_shouling', from: 'city_meng', city: at('city_malisi', 'malli', 'maqidun'), route: [p('图兰巴', 30.53, 72.24)], troops: 15000 }),
    B('evt_0237', '11E', 'gen_alexander_great', 'attacker', 'kesaiya', 'attacker', { enemyGeneralId: 'kesaiya_shouling', from: 'city_malisi', route: [p('帕塔拉', 25.39, 68.36), p('普拉', 27.2025, 60.6858), p('卡曼尼亚', 28.67, 57.74), p('波斯波利斯', 29.93, 52.89), p('苏萨', 32.1906, 48.2578)], troops: 10000 }),
    // ── 第 12A 棒 · 拉米亚战争 ──
    B('evt_0238', '12A', 'maqidun_antipater', 'defender', 'xila', 'defender', { enemyGeneralId: 'xila_leosthenes', from: 'city_deerfei', city: at('city_deerfei', 'maqidun', 'maqidun'), troops: 13600 }),
    B('evt_0239', '12A', 'maqidun_antipater', 'attacker', 'xila', 'attacker', { enemyGeneralId: 'xila_antiphilus', from: 'city_deerfei', route: [p('佩利纳', 39.57, 21.93)], troops: 30000, loserTroops: 28500 }),
    // ── 第 12B 棒 · 继业者 ──
    B('evt_0240', '12B', 'maqidun_craterus', 'attacker', 'macedon_royal', 'defender', { enemyGeneralId: 'bfe_cb_maqidun_1', from: 'city_salonica', route: [p('安菲波利斯', 40.82, 23.85), p('特洛伊', 39.9575, 26.2389)], troops: 25000, loserTroops: 22000 }),
    B('evt_0242', '12B', 'tuolemi_tuolemi', 'defender', 'maqidun', 'defender', { enemyGeneralId: 'gen_perdiccas', from: 'city_yalishanda', city: at('city_peiluximu', 'tuolemi', 'tuolemi'), route: [], relief: true, troops: 20000 }),
    B('evt_0243', '12B', 'bfe_antigonus', 'attacker', 'macedon_royal', 'attacker', { enemyGeneralId: 'bfe_cb_maqidun_1', from: 'city_kailaina', route: [p('伊科尼乌姆', 37.8744, 32.4931), p('凯撒利亚马扎卡', 38.72, 35.48)], troops: 12000 }),
    B('evt_0246', '12B', 'bfe_antigonus', 'attacker', 'macedon_royal', 'draw', { enemyGeneralId: 'bfe_cb_maqidun_1', from: 'city_mazaka', route: [p('尼西比斯', 37.07, 41.22), p('尼尼微', 36.36, 43.15), p('苏萨', 32.1906, 48.2578)], troops: 20000 }),
    B('evt_0248', '12B', 'bfe_antigonus', 'attacker', 'macedon_royal', 'attacker', { enemyGeneralId: 'bfe_cb_maqidun_1', from: 'city_yisifahan', troops: 30000 }),
    // ── 第 13A 棒 · 塞琉古与托勒密 ──
    B('evt_0253', '13A', 'antigonid_demetrius', 'defender', 'tuolemi', 'attacker', { enemyGeneralId: 'tuolemi_tuolemi', from: 'city_damasikusi', route: [p('推罗', 33.2709, 35.1962), p('阿卡', 32.92139, 35.06889)], troops: 22000, loserTroops: 17000 }),
    B('evt_0256', '13A', 'gen_seleucus_i', 'attacker', 'antigonid', 'attacker', { enemyGeneralId: 'bfe_antigonus', from: 'city_babilun', troops: 25000 }),
    B('evt_0259', '13A', 'antigonid_demetrius', 'attacker', 'tuolemi', 'attacker', { enemyGeneralId: 'tuolemi_tuolemi', from: 'city_adana', route: [p('卡尔帕西亚', 35.6, 34.38)], troops: 20000 }),
    B('evt_0260', '13A', 'antigonid_demetrius', 'attacker', 'rhodes', 'defender', { enemyGeneralId: 'rhodes_shouling', from: 'city_halikanasu', city: at('city_rhodes', 'rhodes', 'rhodes'), troops: 7000 }),
    B('evt_0261', '13B', 'kongque_zhantuoluo', 'defender', 'sailiugu', 'defender', { enemyGeneralId: 'gen_seleucus_i', from: 'city_huashicheng', route: [p('瓦拉纳西', 25.32, 83.01), p('旁遮普平原', 30.2, 73.5)], troops: 20000 }),
    // ── 第 14 棒 · 赵武灵王 ──
    B('evt_0262', '14', 'lingqiu_zhaowuling', 'attacker', 'zhongshan', 'attacker', { enemyGeneralId: 'zhongshan_simazhou', from: 'city_handan', city: at('city_daomaguan', 'zhongshan', 'zhao'), route: [p('邢台', 37.07, 114.5), p('真定', 38.130241, 114.590149)], troops: 30000 }),
    B('evt_0266', '14', 'lingqiu_zhaowuling', 'attacker', 'linhu', 'attacker', { enemyGeneralId: 'linhu_shouling', from: 'city_daomaguan', route: [p('飞狐', 39.3487, 114.6986), p('大同', 40.08, 113.3), p('盛乐', 40.38, 111.82)], troops: 20000 }),
    B('evt_0270', '14', 'lingqiu_zhaowuling', 'attacker', 'zhongshan', 'attacker', { enemyGeneralId: 'zhongshan_wangshang', from: 'city_yunzhongcheng', city: at('city_zhending', 'zhongshan', 'zhao'), route: [p('大同', 40.08, 113.3), p('雁门关', 39.19, 112.87), p('晋阳', 37.87, 112.55), p('井陉关', 38.02, 114)], troops: 20000 }),
    // ── 第 15A 棒 · 白起 ──
    B('evt_0272', '15A', 'xin_baiqi', 'attacker', 'han', 'attacker', { enemyGeneralId: 'han_xincheng_shoujiang', from: 'city_changan', city: at('city_luoyang', 'han', 'qin'), route: [p('函谷关', 34.615131, 110.915222)], troops: 18000 }),
    B('evt_0273', '15A', 'xin_baiqi', 'attacker', 'han', 'attacker', { enemyGeneralId: 'han_baoyuan', from: 'city_luoyang', troops: 30000 }),
    B('evt_0274', '15A', 'xin_baiqi', 'attacker', 'wei', 'attacker', { enemyGeneralId: 'wei_yuanyi_shoujiang', from: 'city_luoyang', city: at('city_zhiguan', 'wei', 'qin'), troops: 20000 }),
    B('evt_0282', '15A', 'yan_leyi', 'attacker', 'qi', 'attacker', { enemyGeneralId: 'bfe_chuzi', from: 'city_beijing', route: [p('保定', 38.87, 115.48), p('平原城', 37.16, 116.43), p('临清', 36.84, 115.7)], troops: 30000 }),
    B('evt_0290', '15A', 'xin_baiqi', 'attacker', 'chuguo', 'attacker', { enemyGeneralId: 'chuguo_qingxiangwang', from: 'city_changan', city: at('city_ying', 'chuguo', 'qin'), route: [p('武关', 33.6, 110.62), p('宛城', 32.955682, 112.516479), p('襄阳', 32.01, 112.12)], troops: 30000 }),
    B('evt_0295', '15A', 'xin_baiqi', 'attacker', 'wei', 'attacker', { enemyGeneralId: 'wei_mangmao', from: 'city_ying', route: [p('襄阳', 32.01, 112.12), p('宛城', 32.955682, 112.516479), p('许昌', 34.02, 113.85)], troops: 30000 }),
    B('evt_0299', '15A', 'bfe3_7', 'attacker', 'zhao', 'defender', { enemyGeneralId: 'liguo_zhaoshe', from: 'city_changan', route: [], troops: 20000 }), // 2026-11-21：本场按秦军视角随胡阳（秦将，attacker）；赵奢为对手，其「自邯郸卷甲而趋、两日一夜至阏与」见播报。不改 lead＝兵力无确数，勿据播报视角反推主将。
    B('evt_0304', '15A', 'xin_baiqi', 'attacker', 'han', 'attacker', { city: at('city_tianjinguan', 'han', 'qin'), enemyGeneralId: 'han_nanyang_shoujiang', from: 'city_changan', route: [p('函谷关', 34.615131, 110.915222), p('洛阳', 34.62, 112.45), p('天井关', 35.27, 112.93)], troops: 20000 }),
    B('evt_0308', '15A', 'xin_baiqi', 'attacker', 'zhao', 'attacker', { enemyGeneralId: 'zhao_zhaokuo', from: 'city_tianjinguan', route: [p('长子', 36.148974, 113.008118)], troops: 30000 }),
    B('evt_0309', '15A', 'qin_wangling', 'attacker', 'zhao', 'defender', { enemyGeneralId: 'zhao_lianpo', from: 'city_changan', city: at('city_handan', 'zhao', 'zhao'), route: [p('函谷关', 34.615131, 110.915222), p('朝歌', 35.6, 114.18)], troops: 20000 }),
    B('evt_0311', '15A', 'shang_weiwuji', 'attacker', 'qin', 'attacker', { enemyGeneralId: 'bfe3_9', from: 'city_bianliang', route: [p('安阳', 36.1, 114.39)], troops: 30000 }),
    // ── 第 15B 棒 · 蒙骜、桓齮、李牧 ──
    B('evt_0312', '15B', 'qin_jiu', 'attacker', 'zhou', 'attacker', { enemyGeneralId: 'zhou_xizhouwengong', from: 'city_changan', city: at('city_luoyang', 'zhou', 'qin'), route: [p('函谷关', 34.615131, 110.915222)], troops: 10000 }),
    B('evt_0319', '15B', 'qin_mengao', 'attacker', 'zhou', 'attacker', { enemyGeneralId: 'zhou_dongzhoujun', from: 'city_changan', city: at('city_hulaoguan', 'zhou', 'qin'), route: [p('函谷关', 34.615131, 110.915222), p('洛阳', 34.62, 112.45)], troops: 10000 }),
    B('evt_0320', '15B', 'qin_mengao', 'attacker', 'zhao', 'attacker', { enemyGeneralId: 'zhao_taiyuan_shoujiang', from: 'city_hulaoguan', city: at('city_taiyuan', 'zhao', 'qin'), route: [p('天井关', 35.27, 112.93), p('长子', 36.148974, 113.008118)], troops: 20000 }),
    B('evt_0321', '15B', 'qin_mengao', 'defender', 'wei', 'attacker', { enemyGeneralId: 'shang_weiwuji', from: 'city_changan', route: [], troops: 20000 }),
    B('evt_0324', '15B', 'wuzhou_limu', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_early_chanyu', from: 'city_wuzhousai', troops: 30000 }),
    B('evt_0328', '15B', 'qin_lvbuwei', 'defender', 'chuguo', 'defender', { city: at('city_changan', 'qin', 'qin'), enemyGeneralId: 'chunshen_huangxie', from: 'city_changan', troops: 20000 }),
    B('evt_0333', '15B', 'qin_hengyi', 'attacker', 'zhao', 'attacker', { enemyGeneralId: 'zhao_zhangshui_shoujiang', from: 'city_changan', city: at('city_anyang', 'zhao', 'qin'), route: [p('函谷关', 34.615131, 110.915222), p('洛阳', 34.62, 112.45), p('朝歌', 35.6, 114.18)], troops: 20000 }),
    B('evt_0335', '15B', 'qin_hengyi', 'attacker', 'zhao', 'attacker', { enemyGeneralId: 'zhao_huzhe', from: 'city_anyang', troops: 30000 }),
    B('evt_0336', '15B', 'qin_hengyi', 'defender', 'zhao', 'attacker', { enemyGeneralId: 'wuzhou_limu', from: 'city_zhaoge', troops: 20000 }),
    B('evt_0337', '15B', 'wuzhou_limu', 'defender', 'qin', 'defender', { enemyGeneralId: 'qin_hengyi', from: 'city_zhending', troops: 30000 }),
    // ── 第 16 棒 · 秦灭六国 ──
    B('evt_0338', '16', 'qin_teng', 'attacker', 'han', 'attacker', { enemyGeneralId: 'han_wangan', from: 'city_luoyang', city: at('city_xinzheng', 'han', 'qin'), route: [p('许昌', 34.02, 113.85)], troops: 30000 }),
    B('evt_0340', '16', 'ruo_wangjian', 'attacker', 'zhao', 'attacker', { enemyGeneralId: 'zhao_zhaocong', from: 'city_changan', city: at('city_handan', 'zhao', 'qin'), route: [p('临汾', 36.088, 111.516724), p('晋阳', 37.87, 112.55), p('井陉关', 38.02, 114)], troops: 30000 }),
    B('evt_0342', '16', 'ruo_wangjian', 'attacker', 'yan', 'attacker', { enemyGeneralId: 'yan_taizidan', from: 'city_handan', city: at('city_beijing', 'yan', 'qin'), route: [p('邢台', 37.07, 114.5), p('真定', 38.130241, 114.590149), p('中山', 38.4708, 115.0626), p('范阳', 39.48, 115.98)], troops: 30000 }),
    B('evt_0343', '16', 'qin_wangben', 'attacker', 'wei', 'attacker', { enemyGeneralId: 'wei_wangjia', from: 'city_changan', city: at('city_bianliang', 'wei', 'qin'), route: [p('函谷关', 34.615131, 110.915222), p('洛阳', 34.62, 112.45), p('虎牢关', 34.81, 113.17)], troops: 30000 }),
    B('evt_0344', '16', 'gen_li_xin', 'defender', 'chuguo', 'attacker', { enemyGeneralId: 'bfe3_13', from: 'city_changan', route: [p('武关', 33.6, 110.62), p('宛城', 32.955682, 112.516479), p('寝丘', 33.25, 115.05)], troops: 20000 }),
    B('evt_0345', '16', 'ruo_wangjian', 'attacker', 'chuguo', 'attacker', { enemyGeneralId: 'bfe3_13', from: 'city_changan', route: [p('武关', 33.6, 110.62), p('宛城', 32.955682, 112.516479), p('宛丘', 33.63, 114.7)], troops: 30000 }),
    B('evt_0346', '16', 'ruo_wangjian', 'attacker', 'chuguo', 'attacker', { enemyGeneralId: 'bfe3_13', from: 'city_xucheng', city: at('city_shouxian', 'chuguo', 'qin'), route: [p('蒙城', 33.27, 116.56)], troops: 30000 }),
    B('evt_0348', '16', 'qin_wangben', 'attacker', 'yan', 'attacker', { enemyGeneralId: 'yan_wangxi', from: 'city_beijing', city: at('city_liaoyang', 'yan', 'qin'), route: [p('无终', 39.95, 117.4), p('徒河', 41.12, 121.14)], troops: 20000 }),
    B('evt_0349', '16', 'qin_wangben', 'attacker', 'qi', 'attacker', { enemyGeneralId: 'qi_wangjian', from: 'city_liaoyang', city: at('city_linzi', 'qi', 'qin'), route: [p('无终', 39.95, 117.4), p('清池', 38.3, 116.83)], troops: 30000 }),
    // ── 第 17 棒 · 北击匈奴、南平百越 ──
    B('evt_0352', '17', 'bfe3_14', 'defender', 'xiou', 'attacker', { enemyGeneralId: 'bfe3_16', from: 'city_ying', route: [p('长沙', 28.19, 112.97), p('古严关', 25.68, 110.62)], troops: 20000 }),
    B('evt_0357', '17', 'baiyang_mengtian', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'bfe_touman', from: 'city_fushi', route: [p('朔方', 40.75, 108.65)], troops: 30000 }),
    B('evt_0359', '17', 'nanyue_zhaotuo', 'attacker', 'xiou', 'attacker', { enemyGeneralId: 'xiou_qushuai', from: 'city_lingqu', city: at('city_panyu', 'xiou', 'qin'), route: [p('苍梧', 23.47, 111.31)], troops: 30000 }),
    B('evt_0365', '17', 'zhangchu_chensheng', 'attacker', 'qin', 'attacker', { enemyGeneralId: 'qin_chenjun_shoucheng', from: 'city_xucheng', city: at('city_huaiyang', 'qin', 'zhangchu'), route: [p('谯县', 33.88, 115.77)], troops: 30000 }),
    // ── 第 18 棒 · 楚汉 ──
    B('evt_0366', '18', 'zhangchu_zhouwen', 'attacker', 'qin', 'defender', { enemyGeneralId: 'wazhai_zhanghan', from: 'city_huaiyang', route: [p('函谷关', 34.615131, 110.915222)], troops: 30000 }),
    B('evt_0367', '18', 'wazhai_zhanghan', 'attacker', 'chuguo', 'attacker', { enemyGeneralId: 'bfe_xiangliang', from: 'city_changan', route: [p('函谷关', 34.615131, 110.915222), p('洛阳', 34.62, 112.45), p('开封', 34.8, 114.31)], troops: 30000 }),
    B('evt_0368', '18', 'bfe3_17', 'defender', 'chuguo', 'attacker', { enemyGeneralId: 'xichu_xiangyu', from: 'city_fushi', route: [p('晋阳', 37.87, 112.55), p('井陉关', 38.02, 114)], troops: 30000 }),
    B('evt_0371', '18', 'han_d_liubang', 'attacker', 'qin', 'attacker', { city: at('city_dasanguan', 'qin', 'han_d'), enemyGeneralId: 'wazhai_zhanghan', from: 'city_hanzhong', route: [p('略阳', 33.33, 106.15), p('河池', 33.8, 106.06)], troops: 30000 }),
    B('evt_0372', '18', 'han_d_liubang', 'defender', 'chuguo', 'attacker', { enemyGeneralId: 'xichu_xiangyu', from: 'city_luoyang', route: [p('开封', 34.8, 114.31)], troops: 30000 }),
    B('evt_0373', '18', 'xianyu_hanxin', 'attacker', 'zhao', 'attacker', { city: at('city_jingxingguan', 'zhao', 'han_d'), enemyGeneralId: 'bfe3_18', from: 'city_eyu', route: [], troops: 30000 }),
    B('evt_0374', '18', 'xianyu_hanxin', 'attacker', 'chuguo', 'attacker', { enemyGeneralId: 'chuguo_longju', from: 'city_jingxingguan', route: [p('平原城', 37.16, 116.43), p('历下', 36.67, 117), p('临淄', 36.88, 118.43)], troops: 30000 }),
    B('evt_0375', '18', 'han_d_liubang', 'attacker', 'chuguo', 'attacker', { city: at('city_hulaoguan', 'chuguo', 'han_d'), enemyGeneralId: 'chuguo_caojiu', from: 'city_huojia', route: [], troops: 20000 }),
    B('evt_0377', '18', 'xianyu_hanxin', 'attacker', 'chuguo', 'attacker', { enemyGeneralId: 'xichu_xiangyu', from: 'city_linzi', route: [p('彭城', 34.27, 117.18)], troops: 30000 }),
    B('evt_0378', '18', 'xiongnu_gen_42', 'defender', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_maodun', from: 'city_ningwuguan', city: at('city_ningwuguan', 'han_d', 'xiongnu'), troops: 20000 }),
    B('evt_0380', '18', 'xiongnu_maodun', 'attacker', 'han_d', 'draw', { enemyGeneralId: 'han_d_liubang', from: 'city_toumancheng', route: [p('盛乐', 40.38, 111.82)], troops: 20000 }),
    // ── 第 19 棒 ──
    B('evt_0381', '19', 'han_d_liubang', 'attacker', 'zhao_han', 'attacker', { enemyGeneralId: 'zhao_han_gen_43', from: 'city_datong', city: at('city_zhending', 'zhao_han', 'han_d'), route: [p('雁门关', 39.19, 112.87), p('晋阳', 37.87, 112.55), p('井陉关', 38.02, 114)], troops: 20000 }),
    B('evt_0384', '19', 'han_d_liubang', 'attacker', 'dai_chenxi', 'attacker', { enemyGeneralId: 'dai_chenxi_gen_46', from: 'city_zhending', city: at('city_handan', 'han_d', 'han_d'), route: [], troops: 20000 }),
    B('evt_0385', '19', 'yangshao_zhoubo', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_gen_42', from: 'city_changan', city: at('city_canhe', 'xiongnu', 'han_d'), route: [p('晋阳', 37.87, 112.55), p('雁门关', 39.19, 112.87)], troops: 18000 }),
    B('evt_0386', '19', 'han_d_liubang', 'attacker', 'huainan', 'attacker', { enemyGeneralId: 'liu_yingbu', from: 'city_changan', city: at('city_xucheng', 'huainan', 'han_d'), route: [p('函谷关', 34.615131, 110.915222), p('洛阳', 34.62, 112.45), p('商丘', 34.41, 115.66)], troops: 20000 }),
    B('evt_0387', '19', 'yangshao_zhoubo', 'attacker', 'yan_luwan', 'attacker', { enemyGeneralId: 'yan_luwan_gen_50', from: 'city_changan', city: at('city_juyongguan', 'yan_luwan', 'han_d'), route: [p('函谷关', 34.615131, 110.915222), p('洛阳', 34.62, 112.45), p('邯郸', 36.61, 114.49), p('北京', 39.9, 116.41)], troops: 20000 }),
    // ── 第 20 棒 ──
    B('evt_0392', '20', 'luoma_gongheguo_gen_51', 'attacker', 'sailiugu', 'attacker', { city: at('city_deerfei', 'sailiugu', 'luoma_gongheguo'), enemyGeneralId: 'sailiugu_antiaoke', from: 'city_luoma', route: [p('布林迪西', 40.63, 17.94), p('阿波罗尼亚', 40.72, 19.47)], troops: 27500, loserTroops: 13100 }),
    B('evt_0393', '20', 'bfe_cb_luoma_diguo_5', 'attacker', 'sailiugu', 'attacker', { enemyGeneralId: 'sailiugu_antiaoke', from: 'city_luoma', city: at('city_sifaerde', 'sailiugu', 'pajiama'), route: [p('安菲波利斯', 40.82, 23.85), p('羊河', 40.332, 26.6), p('佩尔加蒙', 39.12, 27.18)], troops: 30000 }),
    // ── 第 21A 棒 ──
    B('evt_0394', '21A', 'luoma_gongheguo_gen_1', 'attacker', 'jialatai', 'attacker', { enemyGeneralId: 'jialatai_gen_57', from: 'city_yifusuo', city: at('city_geerdiweng', 'jialatai', 'pajiama'), route: [p('凯莱奈', 38.06, 30.16), p('辛纳达', 38.54, 30.55)], troops: 30000 }),
    B('evt_0395', '21A', 'luoma_gongheguo_gen_1', 'defender', 'seleisi', 'draw', { city: at('city_luxiweng', 'luoma_gongheguo', 'luoma_gongheguo'), enemyGeneralId: 'seleisi_shouling', from: 'city_geerdiweng', route: [p('斯法尔德', 38.48, 28.03), p('羊河', 40.332, 26.6)], troops: 10000 }), // 2026-11-21：引擎已改野战→isSiege 自假；纠回越界：role 保持 defender、city 鲁西翁保留（勿再改 role／摘 city）。遭伏＝守方；李维双方俱损→winner=draw
    B('evt_0402', '21A', 'luoma_gongheguo_gen_59', 'defender', 'arevaci', 'defender', { enemyGeneralId: 'arevaci_shouling', from: 'city_tarraco', city: at('city_toledo', 'luoma_diguo', 'luoma_diguo'), route: [p('伊莱尔达', 41.62, 0.62), p('孔特雷比亚', 41.0316, -1.2795)], troops: 20000 }),
    B('evt_0403', '21A', 'luoma_gongheguo_gen_59', 'defender', 'arevaci', 'defender', { city: at('city_zaragoza', 'luoma_gongheguo', 'luoma_gongheguo'), enemyGeneralId: 'arevaci_shouling', from: 'city_toledo', route: [p('马德里', 40.41, -3.7), p('奥基利斯', 41.13, -2.43)], troops: 16000 }), // 2026-11-21：引擎已改野战→isSiege 自假；纠回越界：role 保持 defender、city 萨拉戈萨保留。穿隘遭伏＝守方；反冲击溃伏兵→winner=defender
    B('evt_0404', '21A', 'luoma_gongheguo_shouling', 'attacker', 'arevaci', 'attacker', { enemyGeneralId: 'arevaci_shouling', from: 'city_tarraco', city: at('city_numantia', 'arevaci', 'luoma_diguo'), route: [p('孔特雷比亚', 41.0316, -1.2795), p('克尔蒂马', 41.35, -1.8)], troops: 18000 }),
    B('evt_0411', '21A', 'luoma_gongheguo_gen_63', 'defender', 'maqidun', 'attacker', { enemyGeneralId: 'maqidun_gen_61', from: 'city_dyrrachium', route: [p('阿波罗尼亚', 40.72, 19.47)], troops: 8000 }),
    B('evt_0413', '21A', 'maqidun_gen_61', 'attacker', 'luoma_gongheguo', 'attacker', { enemyGeneralId: 'luoma_gongheguo_shouling', from: 'city_salonica', city: at('city_prilep', 'luoma_diguo', 'maqidun'), route: [p('普里莱普', 41.35, 21.55)], troops: 12500, loserTroops: 4500 }),
    B('evt_0414', '21A', 'maqidun_gen_61', 'defender', 'luoma_gongheguo', 'attacker', { enemyGeneralId: 'luoma_gongheguo_gen_64', from: 'city_salonica', city: at('city_salonica', 'maqidun', 'luoma_diguo'), troops: 30000 }),
    // ── 第 21B 棒 ──
    B('evt_0431', '21B', 'arevaci_gen_66', 'attacker', 'luoma_gongheguo', 'attacker', { enemyGeneralId: 'luoma_gongheguo_gen_65', from: 'city_numantia', city: at('city_numantia', 'arevaci', 'arevaci'), troops: 25000 }),
    B('evt_0432', '21B', 'arevaci_shouling', 'defender', 'luoma_gongheguo', 'attacker', { enemyGeneralId: 'luoma_gongheguo_gen_67', from: 'city_ocilis', city: at('city_zaragoza', 'arevaci', 'luoma_diguo'), troops: 18000 }),
    B('evt_0433', '21B', 'luoma_gongheguo_gen_3', 'attacker', 'vaccaei', 'draw', { enemyGeneralId: 'vaccaei_shouling', from: 'city_cordoba', city: at('city_la_mota', 'vaccaei', 'vaccaei'), route: [p('托莱多', 39.86, -4.02)], troops: 20000 }),
    B('evt_0434', '21B', 'numidia_gen_69', 'attacker', 'buni', 'attacker', { enemyGeneralId: 'buni_gen_70', from: 'city_cirta', route: [p('锡卡', 36.18, 8.71)], troops: 20000 }),
    B('evt_0437', '21B', 'luxitaniya_viriathus', 'attacker', 'luoma_gongheguo', 'attacker', { city: at('city_lisiben', 'luoma_gongheguo', 'luxitaniya'), enemyGeneralId: 'bfe_vetilius', from: 'city_lisiben', route: [p('埃武拉', 38.57, -7.91), p('塞维利亚', 37.38, -5.98)], troops: 10000 }),
    B('evt_0438', '21B', 'luoma_gongheguo_gen_3', 'attacker', 'buni', 'attacker', { enemyGeneralId: 'buni_gen_70', from: 'city_xibo', city: at('city_jiataji', 'buni', 'luoma_diguo'), route: [], troops: 30000 }), // 2026-11-21：乌提卡间距不过 → 就近史地代理希波（不可用迦太基＝目标本身）
    // ── 第 22 棒 ──
    B('evt_0436', '22', 'ansxi_gen_4', 'attacker', 'sailiugu', 'attacker', { enemyGeneralId: 'sailiugu_gen_71', from: 'city_nisa', city: at('city_hamadan', 'sailiugu', 'ansxi'), route: [p('达姆甘', 36.17, 54.35), p('里海门', 35.25, 52.34), p('雷伊', 35.6, 51.44)], troops: 20000 }),
    B('evt_0443', '22', 'ansxi_gen_4', 'attacker', 'sailiugu', 'attacker', { enemyGeneralId: 'sailiugu_shouling', from: 'city_hamadan', city: at('city_babilun', 'sailiugu', 'ansxi'), route: [p('呼勒万', 34.35, 45.9)], troops: 20000 }),
    B('evt_0444', '22', 'ansxi_gen_4', 'defender', 'sailiugu', 'defender', { enemyGeneralId: 'sailiugu_gen_72', from: 'city_babilun', city: at('city_susa', 'sailiugu', 'ansxi'), route: [p('瓦西特', 32.008, 45.9947)], troops: 20000 }),
    // ── 第 23 棒 ──
    B('evt_0456', '23', 'shuofang_weiqing', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling', from: 'city_juyongguan', route: [p('宣化', 40.609, 115.052), p('集宁', 41.03, 113.1)], troops: 10000 }),
    B('evt_0457', '23', 'shuofang_weiqing', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling', from: 'city_woluduocheng', route: [p('大同', 40.08, 113.3)], troops: 30000 }),
    B('evt_0458', '23', 'shuofang_weiqing', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling', from: 'city_wuzhousai', city: at('city_gaoque', 'xiongnu', 'han_d'), route: [p('九原', 40.591029, 110.044556), p('朔方', 40.75, 108.65)], troops: 30000 }),
    B('evt_0459', '23', 'xiongnu_yizhixie', 'attacker', 'yudan_xiongnu', 'attacker', { enemyGeneralId: 'yudan_taizi', from: 'city_toumancheng', city: at('city_karakorum', 'xiongnu', 'xiongnu'), route: [p('光禄城', 41.9, 108.2), p('涿邪山', 43.58829, 104.661255)], troops: 20000 }),
    B('evt_0461', '23', 'shuofang_weiqing', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling', from: 'city_chilechuan', route: [p('朔方', 40.75, 108.65)], troops: 30000 }),
    B('evt_0462', '23', 'shuofang_weiqing', 'attacker', 'xiongnu', 'draw', { enemyGeneralId: 'xiongnu_yizhixie', from: 'city_gaoque', route: [p('朔方', 40.75, 108.65), p('九原', 40.591029, 110.044556)], troops: 20000 }),
    // 两远核定 2026-11-21：出陇西＝狄道（陇西郡治），非长安；去陇城（偏东）以免回头
    B('evt_0464', '23', 'suzhou_huoqubing', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling', from: 'city_lintao', city: at('city_shandan', 'xiongnu', 'han_d'), route: [p('皋兰', 36.062422, 103.765869), p('姑臧', 37.93, 102.64)], troops: 10000 }),
    B('evt_0465', '23', 'suzhou_huoqubing', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_hunxiewang', from: 'city_shandan', city: at('city_zhangye', 'xiongnu', 'han_d'), troops: 30000 }),
    B('evt_0466', '23', 'li_lx_d_liguang', 'defender', 'xiongnu', 'draw', { city: at('city_bailangshan', 'han_d', 'han_d'), enemyGeneralId: 'xiongnu_yizhixie', from: 'city_wuzhong', route: [p('卢龙塞', 40.42, 118.35), p('马盂山', 41.01735, 118.699036)], troops: 20000 }),
    B('evt_0467', '23', 'shuofang_weiqing', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_yizhixie', from: 'city_shengle', city: at('city_woluduocheng', 'xiongnu', 'han_d'), route: [p('归化城', 40.84, 111.68), p('浚稽山', 45.767504, 106.284485)], troops: 30000 }),
    B('evt_0468', '23', 'suzhou_huoqubing', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling', from: 'city_daixian', route: [p('宣化', 40.609, 115.052), p('狼居胥山', 47.687578, 108.528442)], troops: 30000 }),
    // ── 第 24A 棒 ──
    B('evt_0476', '24A', 'han_lubode', 'attacker', 'nanyue', 'attacker', { enemyGeneralId: 'nanyue_gen_76', from: 'city_guiyang', city: at('city_panyu', 'nanyue', 'han_d'), route: [p('湟溪关', 24.16, 113.38), p('清远', 23.68, 113.06)], troops: 30000 }),
    B('evt_0477', '24A', 'han_d_gen_78', 'attacker', 'minyue', 'attacker', { enemyGeneralId: 'minyue_gen_80', from: 'city_kuaiji', city: at('city_fuzhou', 'minyue', 'han_d'), route: [p('临海', 28.66, 121.42), p('永嘉', 28, 120.7)], troops: 20000 }),
    B('evt_0480', '24A', 'han_d_gen_81', 'attacker', 'wiman_joseon', 'attacker', { enemyGeneralId: 'bfe3_31', from: 'city_liaoyang', city: at('city_pyongyang', 'wiman_joseon', 'han_d'), route: [p('乌骨城', 40.7685, 123.9395)], troops: 30000 }),
    // ── 第 24B 棒 ──
    B('evt_0479', '24B', 'han_d_gen_74', 'attacker', 'shanshan', 'attacker', { enemyGeneralId: 'shanshan_shouling', from: 'city_dunhuang', city: at('city_loulan', 'shanshan', 'shanshan'), route: [p('玉门关', 40.35, 93.86), p('盐泽', 40.5, 91.2)], troops: 1000 }),
    B('evt_0484', '24B', 'bfe3_36', 'attacker', 'dayuan', 'defender', { enemyGeneralId: 'dayuan_wugua', from: 'city_dunhuang', city: at('city_aoshen', 'dayuan', 'dayuan'), route: [p('玉门关', 40.35, 93.86), p('盐泽', 40.5, 91.2), p('扜泥城', 40.5158, 89.92), p('轮台', 41.77, 84.25), p('盘橐', 39.485, 76.0007)], troops: 4000 }),
    B('evt_0487', '24B', 'bfe3_36', 'attacker', 'dayuan', 'attacker', { enemyGeneralId: 'dayuan_wugua', from: 'city_aoshen', city: at('city_guishancheng', 'dayuan', 'dayuan'), troops: 30000 }),
    B('evt_0490', '24B', 'bfe3_36', 'attacker', 'xiongnu', 'draw', { enemyGeneralId: 'bfe3_38', from: 'city_guishancheng', route: [p('盘橐', 39.485, 76.0007), p('轮台', 41.77, 84.25), p('高昌', 42.8533, 89.53)], troops: 20000 }),
    B('evt_0491', '24B', 'ningkou_liling', 'defender', 'xiongnu', 'attacker', { enemyGeneralId: 'bfe3_38', from: 'city_juyansai', route: [p('弱水畔', 42.457925, 101.186829)], troops: 30000, loserTroops: 5000 }),
    B('evt_0493', '24B', 'bfe3_36', 'attacker', 'xiongnu', 'draw', { enemyGeneralId: 'bfe3_38', from: 'city_linrong', route: [p('高阙塞', 41.195202, 107.166138), p('涿邪山', 43.58829, 104.661255), p('浚稽山', 45.767504, 106.284485)], troops: 20000 }),
    B('evt_0500', '24B', 'bfe3_36', 'defender', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_gen_83', from: 'city_kulun', route: [p('汪吉河', 46.600064, 104.570618)], troops: 30000 }),
    // ── 第 25 棒 ──
    B('evt_0520', '25', 'han_d_gen_84', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling_2', from: 'city_chigucheng', route: [p('固尔札', 43.901854, 81.315308), p('迪化城', 43.735353, 87.574768)], troops: 30000 }),
    B('evt_0524', '25', 'bfe3_45', 'attacker', 'chagatai', 'attacker', { enemyGeneralId: 'chagatai_gen_87', from: 'city_luntai', city: at('city_tuokexun', 'chagatai', 'han_d'), route: [p('库尔勒', 41.33, 86.26), p('危须', 42.26, 87.28)], troops: 11500 }),
    B('evt_0526', '25', 'han_d_gen_88', 'attacker', 'shache', 'attacker', { enemyGeneralId: 'shache_gen_89', from: 'city_ruoqiang', city: at('city_shache', 'shache', 'shache'), route: [p('精绝', 37.06, 82.69), p('于阗', 37.1, 79.92)], troops: 15000 }),
    B('evt_0530', '25', 'lanzhou_zhaochongguo', 'attacker', 'xianlingqiang', 'attacker', { enemyGeneralId: 'bfe3_43', from: 'city_changan', city: at('city_lanzhou', 'xianlingqiang', 'han_d'), route: [p('陇城', 35.03, 105.91), p('天水', 34.58, 105.73), p('狄道', 35.37, 103.86)], troops: 10000 }),
    // ── 第 26 棒 ──
    B('evt_0538', '26', 'delan_sulun', 'defender', 'luoma_gongheguo', 'defender', { enemyGeneralId: 'bfe_crassus', from: 'city_bageda', city: at('city_aidesa', 'luoma_diguo', 'ansxi'), route: [p('辛加拉', 36.32, 41.86), p('尼西比斯', 37.07, 41.22)], troops: 10000 }),
    // ── 第 27A 棒 ──
    B('evt_0543', '27A', 'gen_julius_caesar', 'attacker', 'pompeians', 'attacker', { enemyGeneralId: 'pompeians_gen_90', from: 'city_genoa', city: at('city_zaragoza', 'luoma_diguo', 'luoma_diguo'), route: [p('马西利亚', 43.3, 5.37), p('纳博讷', 43.18, 3), p('比利牛斯隘', 42.46, 2.86)], troops: 30000 }),
    B('evt_0544', '27A', 'gen_julius_caesar', 'attacker', 'pompeians', 'defender', { enemyGeneralId: 'pompeians_gen_90', from: 'city_ilerda', city: at('city_antiwali', 'luoma_diguo', 'luoma_diguo'), route: [p('马西利亚', 43.3, 5.37), p('罗马', 41.9, 12.49), p('布林迪西', 40.63, 17.94), p('阿波罗尼亚', 40.72, 19.47)], troops: 30000, loserTroops: 28000 }),
    B('evt_0545', '27A', 'gen_julius_caesar', 'attacker', 'pompeians', 'attacker', { enemyGeneralId: 'pompeians_gen_90', from: 'city_dyrrachium', route: [p('阿波罗尼亚', 40.72, 19.47), p('佩利纳', 39.57, 21.93)], troops: 23000 }),
    B('evt_0546', '27A', 'gen_julius_caesar', 'defender', 'tuolemi', 'defender', { enemyGeneralId: 'tuolemi_gen_92', from: 'city_pelina', city: at('city_yalishanda', 'tuolemi', 'tuolemi'), route: [p('以弗所', 37.94, 27.34), p('罗得城', 36.44, 28.22)], troops: 21000 }),
    B('evt_0547', '27A', 'gen_julius_caesar', 'defender', 'bosi_puluosi', 'defender', { enemyGeneralId: 'bfe_cb_bendou_d_1', from: 'city_yalishanda', city: at('city_amaxiya', 'bosi_puluosi', 'luoma_diguo'), route: [p('安提俄基亚', 36.2, 36.16), p('阿达纳', 37, 35.3213), p('凯撒利亚马扎卡', 38.72, 35.48)], troops: 17500 }),
    B('evt_0548', '27A', 'gen_julius_caesar', 'attacker', 'pompeians', 'attacker', { enemyGeneralId: 'pompeians_gen_96', from: 'city_amaxiya', city: at('city_jiemu', 'luoma_diguo', 'luoma_diguo'), route: [p('罗马', 41.9, 12.49), p('利利拜乌姆', 37.8, 12.43), p('鲁斯皮纳', 35.76, 10.82)], troops: 30000 }),
    B('evt_0549', '27A', 'gen_julius_caesar', 'attacker', 'pompeians', 'attacker', { enemyGeneralId: 'pompeians_gen_98', from: 'city_jiemu', city: at('city_cordoba', 'luoma_diguo', 'luoma_diguo'), route: [p('塔拉科', 41.12, 1.25), p('科尔多瓦', 37.88, -4.77)], troops: 30000 }),
    B('evt_0550', '27A', 'luoma_gongheguo_gen_101', 'defender', 'pompeians', 'attacker', { enemyGeneralId: 'pompeians_gen_100', from: 'city_cordoba', city: at('city_cordoba', 'luoma_diguo', 'luoma_diguo'), troops: 9000 }),
    B('evt_0551', '27A', 'luoma_diguo_gen_8', 'attacker', 'antonians', 'attacker', { enemyGeneralId: 'antonians_gen_5', from: 'city_luoma', city: at('city_verona', 'luoma_diguo', 'luoma_diguo'), route: [p('佩鲁西亚', 43.11, 12.39), p('博诺尼亚', 44.49, 11.34)], troops: 20000 }),
    B('evt_0552', '27A', 'antonians_gen_5', 'attacker', 'liberators', 'attacker', { enemyGeneralId: 'liberators_gen_103', from: 'city_verona', route: [p('布林迪西', 40.63, 17.94), p('迪拉基乌姆', 41.32, 19.46), p('安菲波利斯', 40.82, 23.85)], troops: 30000 }),
    B('evt_0553', '27A', 'antonians_gen_105', 'defender', 'luoma_diguo', 'attacker', { enemyGeneralId: 'luoma_diguo_gen_8', from: 'city_perusia', city: at('city_perusia', 'luoma_diguo', 'luoma_diguo'), troops: 30000 }),
    // ── 第 27B 棒 ──
    B('evt_0554', '27B', 'ansxi_gen_106', 'attacker', 'luoma_gongheguo', 'attacker', { enemyGeneralId: 'luoma_gongheguo_gen_108', from: 'city_bageda', city: at('city_antiejiya', 'luoma_diguo', 'ansxi'), route: [p('尼西比斯', 37.07, 41.22), p('阿勒颇', 36.2, 37.16)], troops: 14000 }),
    B('evt_0555', '27B', 'ansxi_gen_109', 'attacker', 'luoma_gongheguo', 'defender', { city: at('city_adana', 'luoma_gongheguo', 'luoma_gongheguo'), enemyGeneralId: 'luoma_gongheguo_gen_6', from: 'city_antiejiya', route: [p('阿达纳', 37, 35.3213)], troops: 12000 }),
    B('evt_0556', '27B', 'luoma_gongheguo_gen_6', 'defender', 'ansxi', 'defender', { enemyGeneralId: 'ansxi_gen_106', from: 'city_adana', route: [p('安提俄基亚', 36.2, 36.16), p('阿勒颇', 36.2, 37.16)], troops: 20000 }),
    B('evt_0557', '27B', 'luoma_gongheguo_gen_110', 'attacker', 'hasmonean', 'attacker', { enemyGeneralId: 'hasmonean_gen_112', from: 'city_antiejiya', city: at('city_yelusaleng', 'xibolai', 'luoma_diguo'), route: [p('推罗', 33.2709, 35.1962), p('阿卡', 32.92139, 35.06889)], troops: 21000 }),
    B('evt_0558', '27B', 'ansxi_gen_113', 'defender', 'antonians', 'defender', { enemyGeneralId: 'antonians_gen_5', from: 'city_hamadan', relief: true, troops: 24000 }),
    // ── 第 28 棒 ──
    B('evt_0560', '28', 'quli_chentang', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xijue_ganyanshou', from: 'city_luntai', city: at('city_talas', 'xiongnu', 'kangju'), route: [p('赤谷城', 42.153304, 77.585449), p('碎叶', 42.8, 75.2667)], troops: 30000, loserTroops: 13000 }),
    // ── 第 29A 棒 ──
    B('evt_0565', '29A', 'luoma_diguo_gen_8', 'attacker', 'antonians', 'attacker', { enemyGeneralId: 'antonians_gen_5', from: 'city_brundisium', city: at('city_anbulajiya', 'tuolemi', 'luoma_diguo'), route: [p('科孚', 39.62, 19.92)], troops: 20000 }),
    B('evt_0566', '29A', 'luoma_diguo_gen_8', 'attacker', 'antonians', 'attacker', { enemyGeneralId: 'antonians_gen_5', from: 'city_anbulajiya', city: at('city_yalishanda', 'tuolemi', 'luoma_diguo'), route: [p('罗得城', 36.44, 28.22), p('加沙', 31.5017, 34.4668), p('佩鲁西姆', 31.04, 32.55)], troops: 30000 }),
    B('evt_0567', '29A', 'luoma_gongheguo_gen_116', 'attacker', 'bastarnae', 'attacker', { enemyGeneralId: 'bastarnae_gen_117', from: 'city_salonica', route: [p('索非亚', 42.7, 23.32), p('巴巴维达', 43.993056, 22.886667)], troops: 20000 }),
    B('evt_0568', '29A', 'luoma_gongheguo_gen_118', 'attacker', 'aquitani', 'attacker', { enemyGeneralId: 'aquitani_shouling', from: 'city_nabone', city: at('city_bordeaux', 'aquitani', 'luoma_diguo'), route: [p('图卢兹', 43.6, 1.44), p('欧什', 43.65, 0.58)], troops: 14000 }),
    B('evt_0575', '29A', 'luoma_diguo_gen_119', 'attacker', 'camunni', 'attacker', { enemyGeneralId: 'camunni_shouling', from: 'city_verona', route: [p('布里克西亚', 45.54, 10.22)], troops: 9000 }),
    B('evt_0576', '29A', 'luoma_diguo_gen_9', 'attacker', 'cantabri', 'attacker', { enemyGeneralId: 'cantabri_shouling', from: 'city_bordeaux', city: at('city_vellica', 'cantabri', 'luoma_diguo'), route: [p('巴约讷', 43.49, -1.47), p('潘普洛纳', 42.82, -1.64), p('布尔戈斯', 42.34, -3.7)], troops: 20000 }),
    B('evt_0579', '29A', 'luoma_diguo_gen_121', 'defender', 'sicambri', 'attacker', { enemyGeneralId: 'sicambri_gen_120', from: 'city_teerier', route: [p('拉赫修院', 50.402359, 7.252187)], troops: 10000 }),
    B('evt_0580', '29A', 'luoma_diguo_gen_122', 'attacker', 'raeti', 'attacker', { city: at('city_aogesibao', 'raeti', 'luoma_diguo'), enemyGeneralId: 'raeti_shouling', from: 'city_verona', route: [p('布里克西亚', 45.54, 10.22), p('克拉文纳', 46.32, 9.4)], troops: 20000 }),
    B('evt_0582', '29A', 'luoma_diguo_gen_9', 'attacker', 'pannonii', 'attacker', { enemyGeneralId: 'pannonii_shouling', from: 'city_gradeci', troops: 18000 }),
    // ── 第 29B 棒 ──
    B('evt_0583', '29B', 'luoma_diguo_gen_122', 'attacker', 'cherusci', 'attacker', { enemyGeneralId: 'cherusci_shouling', from: 'city_vetera', route: [], troops: 15000, loserTroops: 10000 }),
    B('evt_0584', '29B', 'luoma_diguo_gen_122', 'attacker', 'cherusci', 'attacker', { city: at('city_kelong', 'cherusci', 'luoma_diguo'), enemyGeneralId: 'cherusci_shouling', from: 'city_bremen', route: [p('代特莫尔德', 51.93, 8.88), p('埃雷斯堡', 51.46, 8.85)], troops: 30000, loserTroops: 15000 }),
    B('evt_0586', '29B', 'luoma_diguo_gen_122', 'attacker', 'marcomanni', 'attacker', { enemyGeneralId: 'bfe_maroboduus', from: 'city_vetera', city: at('city_magedebao', 'marcomanni', 'luoma_diguo'), route: [p('埃雷斯堡', 51.46, 8.85)], troops: 30000 }),
    B('evt_0592', '29B', 'luoma_diguo_gen_123', 'attacker', 'cherusci', 'attacker', { enemyGeneralId: 'cherusci_shouling', from: 'city_vetera', route: [p('埃雷斯堡', 51.46, 8.85), p('代特莫尔德', 51.93, 8.88)], troops: 20000 }),
    B('evt_0596', '29B', 'luoma_diguo_gen_124', 'defender', 'yili', 'defender', { enemyGeneralId: 'yili_bato', from: 'city_belgrade', city: at('city_belgrade', 'luoma_diguo', 'luoma_diguo'), troops: 20000 }),
    B('evt_0597', '29B', 'luoma_diguo_gen_124', 'defender', 'yili', 'defender', { enemyGeneralId: 'yili_bato', from: 'city_belgrade', route: [p('西尔米乌姆', 44.97, 19.61)], troops: 30000, loserTroops: 20000 }),
    B('evt_0599', '29B', 'luoma_diguo_gen_10', 'attacker', 'yili', 'attacker', { enemyGeneralId: 'yili_bato', from: 'city_gradeci', city: at('city_sarajevo', 'yili', 'luoma_diguo'), route: [p('萨洛纳', 43.54, 16.48)], troops: 20000 }),
    B('evt_0600', '29B', 'luoma_diguo_gen_127', 'defender', 'cherusci', 'attacker', { enemyGeneralId: 'bfe_arminius', from: 'city_vetera', route: [p('埃雷斯堡', 51.46, 8.85), p('代特莫尔德', 51.93, 8.88)], troops: 24000 }),
    B('evt_0606', '29B', 'luoma_diguo_gen_11', 'attacker', 'cherusci', 'attacker', { enemyGeneralId: 'bfe_arminius', from: 'city_vetera', route: [], troops: 30000 }),
    // ── 第 30 棒 ──
    B('evt_0610', '30', 'chimei_fanchong', 'attacker', 'dixiang', 'attacker', { enemyGeneralId: 'dixiang_shouling', from: 'city_ju', city: at('city_ju', 'dixiang', 'chimei'), troops: 10000 }),
    B('evt_0613', '30', 'lvlin_gen_128', 'attacker', 'dixiang', 'attacker', { enemyGeneralId: 'dixiang_shouling', from: 'city_dangyang', city: at('city_jingling', 'dixiang', 'lvlin'), route: [p('郊郢', 31.16, 112.58)], troops: 7500 }),
    B('evt_0614', '30', 'chimei_fanchong', 'attacker', 'dixiang', 'attacker', { enemyGeneralId: 'dixiang_gen_130', from: 'city_ju', city: at('city_boyang', 'dixiang', 'chimei'), troops: 30000 }),
    B('evt_0615', '30', 'lulin_liuxiu', 'attacker', 'dixiang', 'attacker', { enemyGeneralId: 'bfe3_56', from: 'city_yancheng2', city: at('city_kunyang', 'gengshi', 'gengshi'), troops: 18500 }),
    // ── 第 31A 棒 ──
    B('evt_0616', '31A', 'lulin_liuxiu', 'attacker', 'wanglang_han', 'attacker', { enemyGeneralId: 'bfe_cb_zhao_3', from: 'city_kunyang', city: at('city_handan', 'wanglang_han', 'han_d'), route: [p('洛阳', 34.62, 112.45), p('安阳', 36.1, 114.39)], troops: 20000 }),
    B('evt_0617', '31A', 'lulin_liuxiu', 'attacker', 'tongma', 'attacker', { enemyGeneralId: 'tongma_shouling', from: 'city_handan', route: [], troops: 20000 }),
    B('evt_0619', '31A', 'lulin_liuxiu', 'attacker', 'gengshi', 'attacker', { enemyGeneralId: 'gengshi_gen_141', from: 'city_daming', city: at('city_luoyang', 'gengshi', 'han_d'), route: [p('安阳', 36.1, 114.39), p('虎牢关', 34.81, 113.17)], troops: 20000 }),
    B('evt_0620', '31A', 'han_d_gen_142', 'attacker', 'liuyong_liang', 'attacker', { enemyGeneralId: 'liuyong_liang_gen_143', from: 'city_luoyang', city: at('city_shangqiu', 'liuyong_liang', 'han_d'), route: [p('虎牢关', 34.81, 113.17), p('开封', 34.8, 114.31), p('雍丘', 34.55, 114.78)], troops: 20000 }),
    B('evt_0621', '31A', 'xiayang_d_dengyu', 'defender', 'chimei', 'attacker', { enemyGeneralId: 'chimei_fanchong', from: 'city_luoyang', route: [p('渑池', 34.76, 111.76)], troops: 30000 }),
    B('evt_0622', '31A', 'han_d_gen_144', 'attacker', 'chimei', 'attacker', { city: at('city_mianchi', 'chimei', 'han_d'), enemyGeneralId: 'chimei_fanchong', from: 'city_hanguguan', troops: 30000 }),
    B('evt_0623', '31A', 'han_d_gen_145', 'attacker', 'yan_pengchong', 'attacker', { enemyGeneralId: 'yan_pengchong_gen_147', from: 'city_luoyang', city: at('city_fanyang', 'zhangfeng_jun', 'han_d'), route: [p('邯郸', 36.61, 114.49), p('信都', 37.55, 115.57), p('北京', 39.9, 116.41)], troops: 20000 }),
    B('evt_0624', '31A', 'you_gengyan', 'attacker', 'qi_zhangbu', 'attacker', { enemyGeneralId: 'bfe3_58', from: 'city_luoyang', city: at('city_linzi', 'qi_zhangbu', 'han_d'), route: [p('定陶', 35.200716, 115.471802), p('历下', 36.67, 117)], troops: 30000 }),
    B('evt_0625', '31A', 'han_d_gen_144', 'attacker', 'shuoning', 'attacker', { enemyGeneralId: 'shuoning_gen_148', from: 'city_changan', city: at('city_binzhou2', 'han_d', 'han_d'), route: [p('奉天', 34.53, 108.24)], troops: 20000 }),
    B('evt_0627', '31A', 'han_d_gen_150', 'attacker', 'shuoning', 'attacker', { enemyGeneralId: 'shuoning_gen_148', from: 'city_changan', city: at('city_longcheng', 'shuoning', 'han_d'), route: [p('岐山', 34.506539, 107.487488), p('汧源', 34.89, 106.86)], troops: 2000 }),
    B('evt_0629', '31A', 'you_gengyan', 'attacker', 'shuoning', 'attacker', { enemyGeneralId: 'shuoning_gen_151', from: 'city_changan', city: at('city_longxi', 'shuoning', 'han_d'), route: [p('安定', 35.327451, 107.358398), p('陇城', 35.03, 105.91)], troops: 20000 }),
    B('evt_0630', '31A', 'han_d_gen_153', 'attacker', 'chengjia', 'attacker', { enemyGeneralId: 'chengjia_gen_154', from: 'city_ying', city: at('city_yiling', 'chengjia', 'han_d'), troops: 30000 }),
    B('evt_0631', '31A', 'han_d_gen_156', 'attacker', 'chengjia', 'attacker', { enemyGeneralId: 'kui_gongsunshu', from: 'city_yiling', city: at('city_chengdu', 'chengjia', 'han_d'), route: [p('白帝城', 31.043, 109.57), p('涪陵', 29.7, 107.39), p('重庆', 29.56, 106.58)], troops: 30000 }),
    // ── 第 31B 棒 ──
    B('evt_0632', '31B', 'li_s_mayuan', 'attacker', 'canlang_qiang', 'attacker', { enemyGeneralId: 'canlang_qiang_shouling', from: 'city_lintao', city: at('city_ganquanyi', 'canlang_qiang', 'han_d'), route: [p('襄武', 35.032229, 104.587097), p('天水', 34.58, 105.73), p('上禄', 33.86, 105.3)], troops: 4000 }),
    B('evt_0634', '31B', 'han_d_gen_158', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling_3', from: 'city_datong', troops: 10000 }),
    B('evt_0637', '31B', 'li_s_mayuan', 'attacker', 'luoyue', 'attacker', { enemyGeneralId: 'luoyue_zhengce', from: 'city_hepu', city: at('city_shenglong', 'luoyue', 'han_d'), route: [p('云屯', 20.86, 106.68)], troops: 20000 }),
    B('evt_0641', '31B', 'li_s_mayuan', 'attacker', 'wuhuan', 'attacker', { enemyGeneralId: 'wuhuan_shouling', from: 'city_luoyang', route: [p('晋阳', 37.87, 112.55), p('雁门关', 39.19, 112.87)], troops: 3000 }),
    B('evt_0643', '31B', 'bfe_liu_shang', 'defender', 'wuling', 'attacker', { enemyGeneralId: 'wuling_xiangdancheng', from: 'city_ying', route: [p('常德', 29.03, 111.69)], troops: 10000 }),
    B('evt_0644', '31B', 'han_d_gen_162', 'defender', 'wuling', 'defender', { enemyGeneralId: 'wuling_xiangdancheng', from: 'city_wuling', city: at('city_wuling', 'han_d', 'han_d'), troops: 10000 }),
    B('evt_0645', '31B', 'nan_xiongnu_gen_164', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'huyan_peicen', from: 'city_chilechuan', route: [p('朔方', 40.75, 108.65), p('头曼城', 41.302589, 108.50647), p('光禄城', 41.9, 108.2)], troops: 10000 }),
    B('evt_0646', '31B', 'li_s_mayuan', 'attacker', 'wuling', 'attacker', { enemyGeneralId: 'wuling_xiangdancheng', from: 'city_luoyang', city: at('city_wulingshan', 'wuling', 'han_d'), route: [p('宛城', 32.955682, 112.516479), p('襄阳', 32.01, 112.12), p('江陵', 30.35, 112.18), p('常德', 29.03, 111.69)], troops: 30000 }),
    // ── 第 32B 棒 ──
    B('evt_0655', '32B', 'luoma_diguo_gen_12', 'attacker', 'armenia_arsacid', 'attacker', { enemyGeneralId: 'armenia_arsacid_gen_166', from: 'city_erzurum', city: at('city_ailiwen', 'armenia_arsacid', 'luoma_diguo'), route: [p('阿尼', 40.507, 43.572)], troops: 30000 }),
    B('evt_0657', '32B', 'luoma_diguo_gen_12', 'attacker', 'armenia_arsacid', 'attacker', { enemyGeneralId: 'armenia_arsacid_shouling', from: 'city_ailiwen', city: at('city_tigranocerta', 'armenia_arsacid', 'luoma_diguo'), route: [p('塔龙', 38.73, 41.5)], troops: 30000 }),
    B('evt_0660', '32B', 'luoma_diguo_gen_168', 'defender', 'ansxi', 'attacker', { enemyGeneralId: 'ansxi_gen_167', from: 'city_rhandeia', city: at('city_rhandeia', 'luoma_diguo', 'armenia_arsacid'), troops: 15000 }),
    // ── 第 33A 棒 ──
    B('evt_0672', '33A', 'pulei_dougu', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'bfe_huyan_wang', from: 'city_jiuquan', city: at('city_balikun', 'xiongnu', 'han_d'), route: [], troops: 12000 }),
    B('evt_0674', '33A', 'xiyuduhu_banchao', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling_3', from: 'city_balikun', city: at('city_loulan', 'shanshan', 'shanshan'), route: [p('盐泽', 40.5, 91.2)], troops: 1000 }),
    B('evt_0675', '33A', 'xiyuduhu_banchao', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling_3', from: 'city_loulan', city: at('city_yutian2', 'yuchi', 'yuchi'), route: [p('精绝', 37.06, 82.69)], troops: 2000 }),
    B('evt_0678', '33A', 'chagatai_genggong', 'defender', 'xiongnu', 'defender', { enemyGeneralId: 'xiongnu_shouling_4', from: 'city_bieshibali', city: at('city_bieshibali', 'han_d', 'han_d'), troops: 1000 }),
    B('evt_0679', '33A', 'han_d_gen_170', 'attacker', 'chagatai', 'attacker', { enemyGeneralId: 'chagatai_shouling', from: 'city_jiuquan', city: at('city_tuokexun', 'chagatai', 'chagatai'), route: [p('高昌', 42.8533, 89.53)], troops: 7000 }),
    B('evt_0681', '33A', 'xiyuduhu_banchao', 'attacker', 'qiuci', 'attacker', { enemyGeneralId: 'qiuci_shouling', from: 'city_shule', city: at('city_kungang', 'qiuci', 'qiuci'), route: [p('拨换城', 41.17, 80.25)], troops: 10000 }),
    B('evt_0682', '33A', 'xiyuduhu_banchao', 'attacker', 'shule', 'attacker', { enemyGeneralId: 'shule_gen_173', from: 'city_kungang', city: at('city_shule', 'shule', 'shule'), route: [p('拨换城', 41.17, 80.25)], troops: 1000 }),
    B('evt_0687', '33A', 'xiyuduhu_banchao', 'attacker', 'shule', 'attacker', { enemyGeneralId: 'bfe_shulezhong', from: 'city_shule', city: at('city_sunzhong', 'shule', 'shule'), troops: 2000 }),
    B('evt_0689', '33A', 'xiyuduhu_banchao', 'attacker', 'shache', 'attacker', { enemyGeneralId: 'shache_shouling', from: 'city_sunzhong', city: at('city_shache', 'shache', 'shache'), route: [p('盘橐', 39.485, 76.0007), p('英吉沙尔', 38.929502, 76.225891)], troops: 25000 }),
    // ── 第 33B 棒 ──
    B('evt_0691', '33B', 'jiluo_d_douxian', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'bfe3_64', from: 'city_guanglu', route: [p('涿邪山', 43.58829, 104.661255)], troops: 10000 }),
    B('evt_0693', '33B', 'han_d_gengkui', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'bfe3_64', from: 'city_juyansai', route: [p('巴里坤', 43.6, 93)], troops: 1000 }),
    B('evt_0694', '33B', 'han_d_gen_175', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_gen_177', from: 'city_juyansai', route: [p('巴里坤', 43.6, 93)], troops: 1000 }),
    B('evt_0696', '33B', 'han_d_gen_179', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_gen_180', from: 'city_chilechuan', route: [p('光禄城', 41.9, 108.2)], troops: 8000 }),
    B('evt_0697', '33B', 'han_d_gen_181', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_gen_183', from: 'city_chilechuan', troops: 8000 }),
    B('evt_0699', '33B', 'nan_xiongnu_gen_184', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_gen_180', from: 'city_eyangling', route: [p('盛乐', 40.38, 111.82), p('君子津', 40.2732, 111.1404), p('九原', 40.591029, 110.044556), p('固阳塞', 41.1, 110.08)], troops: 10000 }),
    // ── 第 34A 棒 ──
    B('evt_0707', '34A', 'luoma_diguo_gen_13', 'attacker', 'daqiya', 'attacker', { enemyGeneralId: 'daqiya_gen_185', from: 'city_luoma', city: at('city_huneiduolala', 'daqiya', 'luoma_diguo'), route: [p('贝尔格莱德', 44.78, 20.45), p('德罗贝塔', 44.62, 22.67)], troops: 30000, loserTroops: 19400 }),
    // ── 第 34B 棒 ──
    B('evt_0715', '34B', 'luoma_diguo_gen_13', 'attacker', 'armenia_arsacid', 'attacker', { enemyGeneralId: 'armenia_arsacid_gen_186', from: 'city_huneiduolala', city: at('city_erzurum', 'armenia_arsacid', 'luoma_diguo'), route: [p('安提俄基亚', 36.2, 36.16), p('埃尔津詹', 39.75, 39.49)], troops: 15000 }),
    B('evt_0717', '34B', 'luoma_diguo_gen_13', 'attacker', 'ansxi', 'attacker', { enemyGeneralId: 'ansxi_gen_188', from: 'city_erzurum', city: at('city_bageda', 'ansxi', 'luoma_diguo'), route: [p('尼西比斯', 37.07, 41.22), p('尼尼微', 36.36, 43.15), p('巴比伦', 32.5425, 44.4211)], troops: 20000 }),
    B('evt_0719', '34B', 'luoma_diguo_gen_13', 'attacker', 'hatra', 'defender', { enemyGeneralId: 'hatra_gen_189', from: 'city_bageda', city: at('city_hatra', 'hatra', 'hatra'), route: [p('萨迈拉', 34.206, 43.88), p('亚述城', 35.46, 43.26)], troops: 20000 }),
    // ── 第 35A 棒 ──
    B('evt_0722', '35A', 'chagatai_gen_190', 'attacker', 'han_d', 'attacker', { enemyGeneralId: 'yumen_suoban', from: 'city_bieshibali', city: at('city_hamiwei', 'han_d', 'xiongnu'), route: [p('蒲类海', 43.67, 92.81)], troops: 5000 }),
    B('evt_0726', '35A', 'han_d_gen_14', 'attacker', 'xiongnu', 'attacker', { city: at('city_yiluolucheng', 'xiongnu', 'han_d'), enemyGeneralId: 'xiongnu_gen_192', from: 'city_dunhuang', route: [p('玉门关', 40.35, 93.86), p('盐泽', 40.5, 91.2), p('扜泥城', 40.5158, 89.92), p('轮台', 41.77, 84.25)], troops: 10500 }),
    B('evt_0727', '35A', 'han_d_gen_14', 'attacker', 'chagatai', 'attacker', { enemyGeneralId: 'chagatai_gen_190', from: 'city_yiluolucheng', city: at('city_bieshibali', 'chagatai', 'chagatai'), route: [p('轮台', 41.77, 84.25), p('高昌', 42.8533, 89.53)], troops: 6000 }),
    B('evt_0728', '35A', 'han_d_gen_14', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_shouling_5', from: 'city_bieshibali', route: [p('东且弥', 43.85, 90.8)], troops: 10000 }),
    B('evt_0730', '35A', 'han_d_gen_14', 'attacker', 'yanqi', 'attacker', { enemyGeneralId: 'bfe_cb_yanqi_1', from: 'city_balikun', city: at('city_yanqi', 'yanqi', 'yanqi'), route: [p('高昌', 42.8533, 89.53)], troops: 30000 }),
    // ── 第 35B 棒 ──
    B('evt_0739', '35B', 'han_d_gen_15', 'attacker', 'zhong_qiang', 'attacker', { enemyGeneralId: 'zhong_qiang_gen_196', from: 'city_yunwu', route: [p('皋兰', 36.062422, 103.765869), p('枹罕', 35.6, 103.21)], troops: 10000 }),
    B('evt_0744', '35B', 'han_d_gen_195', 'defender', 'shaodang', 'attacker', { enemyGeneralId: 'shaodang_gen_197', from: 'city_lingju', city: at('city_lingju', 'han_d', 'han_d'), troops: 3000 }),
    B('evt_0745', '35B', 'han_d_gen_15', 'attacker', 'shaodang', 'attacker', { enemyGeneralId: 'shaodang_gen_197', from: 'city_yunwu', troops: 10000 }),
    B('evt_0746', '35B', 'han_d_gen_15', 'defender', 'xiongnu', 'defender', { enemyGeneralId: 'xiongnu_gen_199', city: at('city_eyangling', 'han_d', 'han_d'), troops: 20000, loserTroops: 7500 }),
    B('evt_0747', '35B', 'han_d_gen_195', 'defender', 'qiedong_qiang', 'attacker', { city: at('city_binzhou2', 'han_d', 'qiedong_qiang'), enemyGeneralId: 'qiedong_qiang_shouling', from: 'city_tianshui', route: [p('萧关', 35.657289, 106.32019), p('安定', 35.327451, 107.358398)], troops: 20000 }),
    B('evt_0748', '35B', 'han_d_gen_201', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_gen_199', from: 'city_eyangling', route: [p('偏头关', 39.43, 111.5), p('宁武关', 39.05, 112.24)], troops: 10000 }),
    B('evt_0749', '35B', 'han_d_gen_202', 'attacker', 'shaodang', 'defender', { city: at('city_tianshui', 'shaodang', 'shaodang'), enemyGeneralId: 'shaodang_shouling', from: 'city_yunwu', route: [p('萧关', 35.657289, 106.32019), p('陇城', 35.03, 105.91)], troops: 1500 }),
    B('evt_0757', '35B', 'han_d_gen_16', 'attacker', 'xiongnu', 'attacker', { enemyGeneralId: 'xiongnu_gen_204', from: 'city_fushi', route: [p('恶阳岭', 39.91, 111.65)], troops: 1000 }),
    B('evt_0760', '35B', 'han_d_gen_16', 'attacker', 'xianbei', 'attacker', { enemyGeneralId: 'xianbei_shouling', from: 'city_eyangling', route: [p('善无', 39.998214, 112.420349)], troops: 10000 }),
    B('evt_0761', '35B', 'han_d_gen_17', 'attacker', 'shaodang', 'attacker', { city: at('city_fuhan', 'shaodang', 'han_d'), enemyGeneralId: 'shaodang_shouling', from: 'city_yunwu', route: [p('皋兰', 36.062422, 103.765869)], troops: 12000 }),
    B('evt_0762', '35B', 'han_d_gen_17', 'attacker', 'shaodang', 'attacker', { city: at('city_fuhan', 'shaodang', 'han_d'), enemyGeneralId: 'shaodang_shouling', from: 'city_fuhan', troops: 12000 }),
    B('evt_0769', '35B', 'han_d_gen_17', 'attacker', 'xianlian_qiang', 'attacker', { enemyGeneralId: 'xianlian_qiang_shouling', from: 'city_fuhan', route: [p('皋兰', 36.062422, 103.765869), p('令居', 36.73, 103.26), p('赤乌堡', 37.477, 102.8815)], troops: 10000 }),
    B('evt_0770', '35B', 'han_d_gen_17', 'attacker', 'xianlian_qiang', 'attacker', { city: at('city_xiaoguan', 'xianlian_qiang', 'han_d'), enemyGeneralId: 'xianlian_qiang_shouling', from: 'city_wuwei', route: [p('萧关', 35.657289, 106.32019)], troops: 10000 }),
    B('evt_0771', '35B', 'han_d_gen_17', 'attacker', 'xianlian_qiang', 'attacker', { city: at('city_xiaoguan', 'xianlian_qiang', 'han_d'), enemyGeneralId: 'xianlian_qiang_shouling', from: 'city_xiaoguan', troops: 11000 }),
    // ── 第 35C 棒 ──
    B('evt_0778', '35C', 'han_d_gen_206', 'defender', 'xianbei', 'defender', { enemyGeneralId: 'xianbei_gen_208', from: 'city_anding', route: [p('萧关', 35.657289, 106.32019)], troops: 8000 }),
    B('evt_0781', '35C', 'han_d_gen_206', 'defender', 'xianbei', 'attacker', { enemyGeneralId: 'xianbei_gen_208', from: 'city_changze', route: [p('盛乐', 40.38, 111.82), p('大同', 40.08, 113.3)], troops: 30000 }),
    B('evt_0785', '35C', 'jingzhou_gs_huangfusong', 'attacker', 'baibo', 'attacker', { enemyGeneralId: 'baibo_zhangjue', from: 'city_luoyang', city: at('city_xinzheng', 'baibo', 'han_d'), route: [p('许昌', 34.02, 113.85)], troops: 30000 }),
    B('evt_0786', '35C', 'han_d_gen_212', 'attacker', 'baibo', 'attacker', { enemyGeneralId: 'baibo_gen_213', from: 'city_xinzheng', city: at('city_nanyang', 'baibo', 'han_d'), route: [p('许昌', 34.02, 113.85), p('郾城', 33.58, 114.03), p('广成关', 34.139089, 112.887268), p('昆阳', 33.22, 113.22)], troops: 18000 }),
    B('evt_0787', '35C', 'lushui_dongzhuo', 'attacker', 'liangzhou', 'attacker', { enemyGeneralId: 'liangzhou_gen_215', from: 'city_changan', route: [], troops: 30000 }),
    B('evt_0788', '35C', 'xianbei_gen_217', 'attacker', 'han_d', 'defender', { enemyGeneralId: 'han_d_shouling', from: 'city_danhanshan', city: at('city_lingzhou', 'han_d', 'han_d'), route: [p('盛乐', 40.38, 111.82)], troops: 1000 }),
    B('evt_0789', '35C', 'bfe3_67', 'attacker', 'han_d', 'attacker', { enemyGeneralId: 'han_d_gen_219', from: 'city_lintao', city: at('city_tianshui', 'han_d', 'liangzhou'), route: [p('襄武', 35.032229, 104.587097)], troops: 30000 }),
    B('evt_0790', '35C', 'bfe3_67', 'defender', 'han_d', 'attacker', { enemyGeneralId: 'jingzhou_gs_huangfusong', from: 'city_tianshui', city: at('city_qishan', 'han_d', 'han_d'), troops: 30000 }),
    B('evt_0791', '35C', 'baibo_guotai', 'attacker', 'xiliangjun', 'attacker', { enemyGeneralId: 'xiliangjun_gen_220', from: 'city_baibogu', troops: 30000 }),
    B('evt_0792', '35C', 'xiliangjun_gen_221', 'attacker', 'caowei', 'attacker', { enemyGeneralId: 'cao_d_caocao', from: 'city_luoyang', route: [], troops: 20000, loserTroops: 5000 }),
    // ── 第 36A 棒 ──
    B('evt_0793', '36A', 'xiliangjun_gen_222', 'defender', 'sunwu_d', 'attacker', { enemyGeneralId: 'ruzhou_sunjian', from: 'city_luoyang', route: [], troops: 10000 }),
    B('evt_0794', '36A', 'bfe3_71', 'attacker', 'you', 'attacker', { enemyGeneralId: 'hejian_gongsunzan', from: 'city_anyang', troops: 30000 }),
    B('evt_0795', '36A', 'xiliangjun_gen_223', 'attacker', 'lvbu', 'attacker', { enemyGeneralId: 'pizhou_lvbu', from: 'city_hanguguan', city: at('city_changan', 'han_d', 'xiliangjun'), route: [p('潼关', 34.54, 110.29), p('渭南', 34.5, 109.51)], troops: 30000 }),
    B('evt_0796', '36A', 'cao_d_caocao', 'attacker', 'baibo', 'attacker', { enemyGeneralId: 'baibo_shouling', from: 'city_puyang', route: [p('聊城', 36.4322, 115.9552)], troops: 20000 }),
    B('evt_0797', '36A', 'cao_d_caocao', 'attacker', 'zhongjia', 'attacker', { enemyGeneralId: 'zhongjia_gen_226', from: 'city_dongping', route: [p('聊城', 36.4322, 115.9552), p('定陶', 35.200716, 115.471802)], troops: 20000 }),
    B('evt_0799', '36A', 'cao_d_caocao', 'attacker', 'lvbu', 'draw', { enemyGeneralId: 'pizhou_lvbu', from: 'city_bianliang', city: at('city_puyang', 'lvbu', 'lvbu'), troops: 20000 }),
    B('evt_0800', '36A', 'cao_d_caocao', 'attacker', 'lvbu', 'attacker', { enemyGeneralId: 'pizhou_lvbu', from: 'city_puyang', city: at('city_dingtao', 'lvbu', 'caowei'), troops: 1000 }),
    B('evt_0801', '36A', 'shanyue_sunce', 'attacker', 'han_d', 'attacker', { enemyGeneralId: 'bfe3_70', from: 'city_shouxian', city: at('city_changzhou', 'han_d', 'sunwu_d'), route: [p('濡须口', 31.58, 117.92), p('姑孰', 31.55, 118.47)], troops: 5500 }),
    B('evt_0804', '36A', 'xiliangjun_gen_229', 'attacker', 'caowei', 'attacker', { enemyGeneralId: 'cao_d_caocao', from: 'city_nanyang', city: at('city_nanyang', 'caowei', 'xiliangjun'), troops: 8000 }),
    B('evt_0806', '36A', 'cao_d_caocao', 'attacker', 'lvbu', 'attacker', { enemyGeneralId: 'pizhou_lvbu', from: 'city_nanyang', city: at('city_xiapi', 'lvbu', 'caowei'), route: [p('宛丘', 33.63, 114.7), p('彭城', 34.27, 117.18)], troops: 20000 }),
    B('evt_0807', '36A', 'bfe3_71', 'attacker', 'you', 'attacker', { enemyGeneralId: 'hejian_gongsunzan', from: 'city_anyang', city: at('city_fanyang', 'you', 'yuan_shao'), route: [p('信都', 37.55, 115.57)], troops: 30000 }),
    B('evt_0808', '36A', 'shanyue_sunce', 'attacker', 'jingzhou', 'attacker', { enemyGeneralId: 'bfe_cb_jingzhou_1', from: 'city_qianshan', route: [p('彭泽', 29.9, 116.55), p('柴桑', 29.6802, 115.9964), p('武昌', 30.53, 114.32)], troops: 20000 }),
    B('evt_0809', '36A', 'cao_d_caocao', 'defender', 'yuan_shao', 'defender', { enemyGeneralId: 'bfe_cb_yuan_shao_1', from: 'city_bianliang', route: [p('朝歌', 35.6, 114.18), p('濮阳', 35.7621, 115.0291)], troops: 5000 }),
    B('evt_0810', '36A', 'cao_d_caocao', 'attacker', 'yuan_shao', 'attacker', { enemyGeneralId: 'bfe3_71', from: 'city_xuchang', troops: 30000 }),
    // ── 第 36B 棒 ──
    B('evt_0811', '36B', 'cao_d_caocao', 'attacker', 'yuan_shao', 'attacker', { enemyGeneralId: 'bfe3_71', from: 'city_xuchang', route: [p('新郑', 34.4, 113.74), p('开封', 34.8, 114.31), p('朝歌', 35.6, 114.18), p('濮阳', 35.7621, 115.0291)], troops: 20000 }),
    B('evt_0812', '36B', 'bozhou_d_yujin', 'defender', 'shu', 'attacker', { enemyGeneralId: 'shu_liubei', from: 'city_xuchang', route: [p('叶县', 33.62, 113.35)], troops: 6000 }),
    B('evt_0814', '36B', 'cao_d_caocao', 'attacker', 'yuan_shao', 'attacker', { enemyGeneralId: 'yuan_shao_gen_238', from: 'city_bianliang', city: at('city_anyang', 'yuan_shao', 'caowei'), route: [p('朝歌', 35.6, 114.18)], troops: 20000 }),
    B('evt_0815', '36B', 'cao_d_caocao', 'attacker', 'yuan_shao', 'attacker', { enemyGeneralId: 'yuan_shao_gen_241', from: 'city_anyang', city: at('city_qingchi', 'yuan_shao', 'caowei'), route: [p('平原城', 37.16, 116.43), p('清池', 38.3, 116.83)], troops: 20000 }),
    B('evt_0816', '36B', 'cao_d_caocao', 'attacker', 'yuan_shao', 'attacker', { enemyGeneralId: 'yuan_shao_gen_242', from: 'city_qingchi', city: at('city_shangdang', 'yuan_shao', 'caowei'), route: [p('安阳', 36.1, 114.39), p('邯郸', 36.61, 114.49), p('长子', 36.148974, 113.008118)], troops: 20000 }),
    B('evt_0817', '36B', 'cao_d_caocao', 'attacker', 'wuhuan', 'attacker', { enemyGeneralId: 'wuhuan_tadun', from: 'city_shangdang', city: at('city_bailangshan', 'wuhuan', 'caowei'), route: [p('安阳', 36.1, 114.39), p('无终', 39.95, 117.4), p('卢龙塞', 40.42, 118.35)], troops: 8000 }),
    B('evt_0818', '36B', 'jiujiang_zhouyu', 'attacker', 'jingzhou', 'attacker', { enemyGeneralId: 'bfe_cb_jingzhou_1', from: 'city_chaisang', city: at('city_wuchang', 'jingzhou', 'sunwu_d'), route: [p('樊口', 30.4, 114.88)], troops: 25000 }), // 2026-11-21：from 姑苏→柴桑（水师出发港；去姑孰防东折回头）
    B('evt_0819', '36B', 'cao_d_caocao', 'attacker', 'shu', 'attacker', { enemyGeneralId: 'shu_liubei', from: 'city_xiangyang', route: [p('郊郢', 31.16, 112.58)], troops: 5000 }),
    B('evt_0820', '36B', 'cao_d_caocao', 'defender', 'sunwu_d', 'attacker', { enemyGeneralId: 'jiujiang_zhouyu', from: 'city_dangyang', route: [p('江陵', 30.35, 112.18)], troops: 30000 }),
    B('evt_0821', '36B', 'jiujiang_zhouyu', 'attacker', 'caowei', 'attacker', { enemyGeneralId: 'caoren', from: 'city_wuchang', city: at('city_ying', 'caowei', 'sunwu_d'), route: [p('巴陵', 29.35, 113.13)], troops: 30000 }),
    // ── 第 36C 棒 ──
    B('evt_0822', '36C', 'cao_d_caocao', 'attacker', 'shu', 'attacker', { enemyGeneralId: 'cangsong_machao', from: 'city_xuchang', city: at('city_tongguan', 'xiliangjun', 'caowei'), route: [p('洛阳', 34.62, 112.45), p('渑池', 34.76, 111.76), p('函谷关', 34.615131, 110.915222)], troops: 30000 }),
    B('evt_0823', '36C', 'shu_liubei', 'attacker', 'han_d', 'attacker', { enemyGeneralId: 'baishui_yanghuai', from: 'city_jianmenguan', city: at('city_mianyang', 'han_d', 'shu'), troops: 30000 }),
    B('evt_0825', '36C', 'shu_liubei', 'attacker', 'han_d', 'attacker', { enemyGeneralId: 'han_d_gen_248', from: 'city_mianyang', city: at('city_chengdu', 'han_d', 'shu'), route: [p('鹿头关', 31.32549, 104.172363)], troops: 30000 }),
    B('evt_0826', '36C', 'cao_d_caocao', 'attacker', 'hanning', 'attacker', { enemyGeneralId: 'hanning_gen_250', from: 'city_changan', city: at('city_lueyang', 'hanning', 'caowei'), route: [p('大散关', 34.28, 106.95), p('河池', 33.8, 106.06)], troops: 30000 }),
    B('evt_0827', '36C', 'lu_zhangliao', 'defender', 'sunwu_d', 'defender', { enemyGeneralId: 'wuwu_d_lvmeng', from: 'city_hefei', troops: 7000 }),
    B('evt_0831', '36C', 'bfe_zhanghe', 'defender', 'shu', 'attacker', { enemyGeneralId: 'shu_liubei', from: 'city_hanzhong', city: at('city_hanzhong', 'caowei', 'shu'), troops: 20000 }),
    B('evt_0832', '36C', 'chu_guanyu', 'attacker', 'caowei', 'attacker', { enemyGeneralId: 'caoren', from: 'city_ying', route: [p('当阳', 30.82, 111.79), p('郊郢', 31.16, 112.58)], troops: 30000 }),
    B('evt_0834', '36C', 'shu_gen_255', 'defender', 'caowei', 'attacker', { enemyGeneralId: 'caowei_gen_254', from: 'city_shangyong', city: at('city_shangyong', 'shu', 'caowei'), troops: 10000 }),
    // ── 第 37A 棒 ──
    B('evt_0836', '37A', 'yidou_luxun', 'attacker', 'shu', 'attacker', { enemyGeneralId: 'shu_liubei', from: 'city_ying', city: at('city_yiling', 'shu', 'sunwu_d'), troops: 30000 }),
    B('evt_0837', '37A', 'sunwu_d_gen_256', 'defender', 'caowei', 'defender', { enemyGeneralId: 'caoren', from: 'city_ying', city: at('city_ying', 'sunwu_d', 'sunwu_d'), troops: 30000 }),
    B('evt_0839', '37A', 'huizhou_zhugeliang', 'attacker', 'sou', 'attacker', { enemyGeneralId: 'sou_gaodingyuan', from: 'city_chengdu', city: at('city_tuodongcheng', 'sou', 'shu'), route: [p('严道', 30.000133, 102.972107), p('曲靖', 25.49, 103.79)], troops: 20000 }),
    B('evt_0840', '37A', 'sima_d_simayi', 'defender', 'sunwu_d', 'defender', { enemyGeneralId: 'sunwu_d_gen_263', relief: true, from: 'city_luoyang', route: [p('广成关', 34.139089, 112.887268), p('昆阳', 33.22, 113.22), p('宛城', 32.955682, 112.516479), p('新野', 32.52, 112.36)], city: at('city_wuchang', 'sunwu_d', 'sunwu_d'), troops: 20000 }),
    B('evt_0841', '37A', 'sima_d_simayi', 'attacker', 'shu', 'attacker', { enemyGeneralId: 'shu_mengda', from: 'city_nanyang', city: at('city_shangyong', 'shu', 'caowei'), route: [p('武当', 32.5417, 111.5133), p('郧阳', 32.8127, 110.8122)], troops: 15000 }),
    B('evt_0842', '37A', 'bfe_zhanghe', 'attacker', 'shu', 'attacker', { enemyGeneralId: 'jingmen_zhaoyun', from: 'city_changan', city: at('city_longcheng', 'shu', 'caowei'), route: [p('岐山', 34.506539, 107.487488), p('汧源', 34.89, 106.86)], troops: 30000 }),
    B('evt_0843', '37A', 'huang_d_sunshuao', 'defender', 'sunwu_d', 'attacker', { enemyGeneralId: 'yidou_luxun', from: 'city_huangchuan', troops: 30000 }),
    B('evt_0844', '37A', 'huizhou_zhugeliang', 'attacker', 'caowei', 'attacker', { enemyGeneralId: 'caowei_gen_272', from: 'city_hanzhong', city: at('city_ganquanyi', 'caowei', 'shu'), route: [p('略阳', 33.33, 106.15), p('上禄', 33.86, 105.3)], troops: 20000 }),
    B('evt_0845', '37A', 'shu_gen_273', 'attacker', 'caowei', 'attacker', { enemyGeneralId: 'caowei_gen_272', from: 'city_hanzhong', route: [p('略阳', 33.33, 106.15), p('武都', 33.4293, 105.1419), p('上禄', 33.86, 105.3), p('天水', 34.58, 105.73)], troops: 15000 }),
    B('evt_0846', '37A', 'huizhou_zhugeliang', 'attacker', 'caowei', 'attacker', { enemyGeneralId: 'sima_d_simayi', from: 'city_hanzhong', city: at('city_tianshui', 'caowei', 'caowei'), route: [p('略阳', 33.33, 106.15), p('武都', 33.4293, 105.1419), p('上禄', 33.86, 105.3)], troops: 20000 }),
    B('evt_0848', '37A', 'guzhu_tianyu', 'defender', 'xianbei', 'defender', { enemyGeneralId: 'bfe3_74', from: 'city_macheng', city: at('city_macheng', 'caowei', 'caowei'), troops: 5000 }),
    // ── 第 37B 棒 ──
    B('evt_0850', '37B', 'caowei_gen_18', 'defender', 'gongsun_d', 'attacker', { enemyGeneralId: 'bfe_cb_gongsun_d_1', from: 'city_beijing', route: [p('无终', 39.95, 117.4), p('徒河', 41.12, 121.14)], troops: 20000 }),
    B('evt_0852', '37B', 'sima_d_simayi', 'attacker', 'gongsun_d', 'attacker', { enemyGeneralId: 'bfe_cb_gongsun_d_1', from: 'city_luoyang', city: at('city_liaoyang', 'gongsun_d', 'caowei'), route: [p('安阳', 36.1, 114.39), p('邯郸', 36.61, 114.49), p('北京', 39.9, 116.41), p('无终', 39.95, 117.4), p('徒河', 41.12, 121.14)], troops: 30000 }),
    B('evt_0855', '37B', 'sima_d_simayi', 'defender', 'sunwu_d', 'defender', { enemyGeneralId: 'sunwu_d_gen_270', from: 'city_luoyang', city: at('city_xiangyang', 'caowei', 'caowei'), route: [p('宛城', 32.955682, 112.516479), p('新野', 32.52, 112.36)], troops: 20000 }),   // 2026-11-17 主人令「挪到樊城」：司马懿亲救的是樊城（晋书·宣帝纪：经宛、邓），芍陂是王凌那一路
    B('evt_0856', '37B', 'gaogouli_gen_284', 'attacker', 'caowei', 'attacker', { enemyGeneralId: 'caowei_shouling', from: 'city_guoneicheng', city: at('city_longwan', 'caowei', 'caowei'), troops: 6000 }),
    B('evt_0858', '37B', 'yangzhou_wangping', 'defender', 'caowei', 'defender', { enemyGeneralId: 'bfe3_76', from: 'city_yangxian', city: at('city_yangxian', 'shu', 'shu'), troops: 30000 }),
    B('evt_0859', '37B', 'caowei_gen_18', 'attacker', 'gaogouli', 'attacker', { city: at('city_tongjiajiang', 'gaogouli', 'caowei'), enemyGeneralId: 'gaogouli_gen_284', from: 'city_liaoyang', route: [p('沈阳', 41.80203, 123.43689)], troops: 10000 }),
    B('evt_0860', '37B', 'caowei_gen_18', 'attacker', 'gaogouli', 'attacker', { enemyGeneralId: 'gaogouli_gen_284', from: 'city_tongjiajiang', city: at('city_guoneicheng', 'gaogouli', 'gaogouli'), troops: 10000 }),
    B('evt_0861', '37B', 'caowei_gen_272', 'defender', 'shu', 'attacker', { enemyGeneralId: 'qingqiang_jiangwei', from: 'city_changan', route: [p('天水', 34.58, 105.73), p('狄道', 35.37, 103.86)], troops: 10000 }),
    B('evt_0863', '37B', 'wudu_dengai', 'attacker', 'shu', 'attacker', { enemyGeneralId: 'qingqiang_jiangwei', from: 'city_tianshui', city: at('city_longxi', 'shu', 'caowei'), troops: 20000 }),
    // ── 第 38 棒 ──
    B('evt_0854', '38', 'aba_shapuer', 'attacker', 'hatra', 'attacker', { enemyGeneralId: 'hatra_gen_293', from: 'city_bageda', city: at('city_hatra', 'hatra', 'sashan'), route: [p('萨迈拉', 34.206, 43.88), p('亚述城', 35.46, 43.26)], troops: 20000 }),
    B('evt_0857', '38', 'luoma_diguo_gen_294', 'attacker', 'sashan', 'attacker', { enemyGeneralId: 'aba_shapuer', from: 'city_antiejiya', city: at('city_resaina', 'sashan', 'luoma_diguo'), route: [p('埃德萨', 37.15, 38.7825)], troops: 20000 }),
    B('evt_0875', '38', 'aba_shapuer', 'attacker', 'luoma_diguo', 'attacker', { enemyGeneralId: 'bfe3_77', from: 'city_resaina', city: at('city_aidesa', 'luoma_diguo', 'luoma_diguo'), troops: 20000 }),
    B('evt_0876', '38', 'aba_shapuer', 'defender', 'paermila', 'attacker', { enemyGeneralId: 'paermila_gen_296', from: 'city_aidesa', troops: 12000 }),
    // ── 第 39A 棒 ──
    B('evt_0881', '39A', 'goths_migration_gen_297', 'attacker', 'luoma_diguo', 'attacker', { enemyGeneralId: 'luoma_diguo_gen_298', from: 'city_asu', city: at('city_yadian', 'luoma_diguo', 'luoma_diguo'), route: [p('君士坦丁堡', 41.01, 28.97), p('羊河', 40.332, 26.6)], troops: 2000 }),
    B('evt_0882', '39A', 'bfe3_79', 'attacker', 'alamanni', 'attacker', { enemyGeneralId: 'alamanni_shouling', from: 'city_milan', route: [p('布里克西亚', 45.54, 10.22)], troops: 20000 }),
    B('evt_0883', '39A', 'bfe3_79', 'attacker', 'goths_migration', 'attacker', { enemyGeneralId: 'goths_migration_shouling', from: 'city_verona', route: [p('阿奎莱亚', 45.77, 13.37), p('西尔米乌姆', 44.97, 19.61), p('贝尔格莱德', 44.78, 20.45)], troops: 20000 }),
    B('evt_0885', '39A', 'bfe3_79', 'attacker', 'juthungi', 'attacker', { enemyGeneralId: 'juthungi_shouling', from: 'city_nis', route: [p('贝尔格莱德', 44.78, 20.45), p('阿奎莱亚', 45.77, 13.37), p('拉文纳', 44.41, 12.2)], troops: 20000 }),
    // ── 第 39B 棒 ──
    B('evt_0886', '39B', 'bfe3_79', 'attacker', 'paermila', 'attacker', { enemyGeneralId: 'paermila_gen_301', from: 'city_milan', city: at('city_emesa', 'paermila', 'luoma_diguo'), route: [p('西尔米乌姆', 44.97, 19.61), p('君士坦丁堡', 41.01, 28.97), p('安卡拉', 39.9289, 32.8547), p('提亚纳', 37.848, 34.611), p('安提俄基亚', 36.2, 36.16)], troops: 30000 }),
    B('evt_0888', '39B', 'bfe3_79', 'attacker', 'paermila', 'attacker', { enemyGeneralId: 'paermila_gen_302', from: 'city_emesa', city: at('city_yalishanda', 'paermila', 'luoma_diguo'), route: [p('大马士革', 33.5131, 36.3094), p('加沙', 31.5017, 34.4668), p('佩鲁西姆', 31.04, 32.55)], troops: 20000 }),
    // ── 第 39C 棒 ──
    B('evt_0889', '39C', 'bfe3_79', 'attacker', 'gallic_empire', 'attacker', { enemyGeneralId: 'bfe_cb_gallic_empire_1', from: 'city_yalishanda', city: at('city_lansi', 'gallic_empire', 'luoma_diguo'), route: [p('罗马', 41.9, 12.49), p('米兰', 45.46, 9.19)], troops: 30000 }),
    B('evt_0891', '39C', 'luoma_diguo_gen_304', 'attacker', 'lugii', 'attacker', { enemyGeneralId: 'lugii_gen_305', from: 'city_lyon', city: at('city_teerier', 'alamanni', 'luoma_diguo'), route: [p('第戎', 47.32, 5.04), p('埃里库尔', 47.58, 6.76), p('南锡', 48.68, 6.19)], troops: 20000 }),
    B('evt_0892', '39C', 'luoma_diguo_gen_304', 'attacker', 'vandali_tribes', 'attacker', { enemyGeneralId: 'vandali_tribes_gen_306', from: 'city_teerier', route: [p('海德堡', 49.4, 8.68), p('纽伦堡', 49.45, 11.07)], troops: 20000 }),
    // ── 第 40A 棒 ──
    B('evt_0884', '40A', 'xianbei_gen_307', 'attacker', 'dongjin', 'attacker', { enemyGeneralId: 'dongjin_gen_308', from: 'city_wuwei', route: [p('祖厉', 36.56, 104.68)], troops: 20000 }),
    B('evt_0890', '40A', 'dongjin_gen_310', 'attacker', 'xianbei', 'attacker', { enemyGeneralId: 'xianbei_gen_307', from: 'city_changan', route: [p('天水', 34.58, 105.73), p('狄道', 35.37, 103.86), p('皋兰', 36.062422, 103.765869)], troops: 15000 }),
    B('evt_0893', '40A', 'dongjin_gen_19', 'attacker', 'xianbei', 'attacker', { enemyGeneralId: 'xianbei_gen_307', from: 'city_luoyang', city: at('city_wuwei', 'xianbei', 'dongjin'), route: [p('潼关', 34.54, 110.29), p('长安', 34.27, 108.93), p('安定', 35.327451, 107.358398), p('皋兰', 36.062422, 103.765869)], troops: 3500 }),
    B('evt_0894', '40A', 'dongjin_gen_314', 'attacker', 'sunwu_d', 'attacker', { enemyGeneralId: 'sunwu_d_gen_317', from: 'city_chengdu', city: at('city_nanjing', 'sunwu_d', 'dongjin'), route: [p('白帝城', 31.043, 109.57), p('夷陵', 30.7, 111.28), p('江陵', 30.35, 112.18), p('武昌', 30.53, 114.32), p('姑孰', 31.55, 118.47)], troops: 30000 }),
    B('evt_0907', '40A', 'dongjin_gen_321', 'defender', 'qiwanyian_jun', 'attacker', { city: at('city_binzhou2', 'dongjin', 'qiwanyian_jun'), enemyGeneralId: 'qiwanyian_jun_gen_320', from: 'city_changan', route: [p('奉天', 34.53, 108.24)], troops: 30000, loserTroops: 5000 }),
    B('evt_0909', '40A', 'dongjin_gen_324', 'attacker', 'qiwanyian_jun', 'attacker', { enemyGeneralId: 'qiwanyian_jun_gen_320', from: 'city_luoyang', city: at('city_qishan', 'qiwanyian_jun', 'dongjin'), route: [p('潼关', 34.54, 110.29), p('长安', 34.27, 108.93)], troops: 20000 }),
    B('evt_0911', '40A', 'dongjin_gen_325', 'attacker', 'zhaowang_lun', 'attacker', { enemyGeneralId: 'zhaowang_lun_gen_326', from: 'city_anyang', route: [p('朝歌', 35.6, 114.18), p('获嘉', 35.26, 113.66)], troops: 30000 }),
    B('evt_0914', '40A', 'dongjin_gen_328', 'defender', 'chengdu_ying', 'defender', { enemyGeneralId: 'chengdu_ying_gen_327', from: 'city_luoyang', city: at('city_luoyang', 'dongjin', 'dongjin'), troops: 20000 }),
    B('evt_0916', '40A', 'bfe_cb_dongjin_2', 'attacker', 'chengdu_ying', 'defender', { enemyGeneralId: 'chengdu_ying_gen_330', from: 'city_luoyang', route: [p('虎牢关', 34.81, 113.17), p('获嘉', 35.26, 113.66), p('朝歌', 35.6, 114.18)], troops: 30000 }),
    B('evt_0917', '40A', 'yao_liuyuan', 'defender', 'dongjin', 'defender', { enemyGeneralId: 'dongjin_gen_331', from: 'city_lishi', city: at('city_lishi', 'han_zhao', 'han_zhao'), troops: 30000 }),
    B('evt_0919', '40A', 'dongjin_gen_332', 'attacker', 'hejian_yong', 'attacker', { enemyGeneralId: 'hejian_yong_gen_333', from: 'city_luoyang', city: at('city_changan', 'dongjin', 'dongjin'), route: [p('渑池', 34.76, 111.76), p('函谷关', 34.615131, 110.915222), p('潼关', 34.54, 110.29), p('渭南', 34.5, 109.51)], troops: 20000 }),
    // ── 第 40B 棒 ──
    B('evt_0920', '40B', 'dongjin_gen_331', 'defender', 'hou_zhao', 'attacker', { enemyGeneralId: 'cai_lishuo', from: 'city_anyang', city: at('city_anyang', 'dongjin', 'dongjin'), troops: 20000 }),
    B('evt_0923', '40B', 'cai_lishuo', 'attacker', 'dongjin', 'attacker', { enemyGeneralId: 'dongjin_gen_334', from: 'city_anyang', city: at('city_huojia', 'dongjin', 'han_zhao'), route: [p('朝歌', 35.6, 114.18), p('获嘉', 35.26, 113.66)], troops: 20000 }),
    B('evt_0924', '40B', 'cai_lishuo', 'attacker', 'dongjin', 'attacker', { enemyGeneralId: 'bfe_wangyan', from: 'city_hulaoguan', route: [p('开封', 34.8, 114.31), p('雍丘', 34.55, 114.78), p('商丘', 34.41, 115.66)], troops: 20000 }),
    B('evt_0925', '40B', 'han_zhao_liuyao', 'attacker', 'dongjin', 'attacker', { enemyGeneralId: 'dongjin_simachi', from: 'city_linfen', city: at('city_luoyang', 'dongjin', 'han_zhao'), route: [p('潼关', 34.54, 110.29), p('函谷关', 34.615131, 110.915222)], troops: 27000 }),
    B('evt_0929', '40B', 'han_zhao_liuyao', 'attacker', 'dongjin', 'attacker', { enemyGeneralId: 'dongjin_gen_335', from: 'city_luoyang', city: at('city_jinsuoguan', 'dongjin', 'han_zhao'), route: [p('潼关', 34.54, 110.29), p('长安', 34.27, 108.93)], troops: 18000 }),
    B('evt_0930', '40B', 'han_zhao_liuyao', 'attacker', 'dongjin', 'attacker', { enemyGeneralId: 'bfe_cb_dongjin_4', from: 'city_jinsuoguan', city: at('city_changan', 'dongjin', 'han_zhao'), troops: 20000 }),
    B('evt_0931', '40B', 'yuzhou_zuti', 'attacker', 'fanya_jun', 'attacker', { enemyGeneralId: 'fanya_jun_gen_337', from: 'city_huaiyin', city: at('city_qiaojun', 'fanya_jun', 'dongjin'), route: [p('彭城', 34.27, 117.18), p('符离', 33.65, 116.97)], troops: 2500 }),
    B('evt_0932', '40B', 'han_zhao_liuyao', 'attacker', 'jinzhun_jun', 'attacker', { enemyGeneralId: 'jinzhun_jun_gen_338', from: 'city_changan', city: at('city_linfen', 'jinzhun_jun', 'han_zhao'), route: [p('渭南', 34.5, 109.51), p('潼关', 34.54, 110.29), p('安邑', 35.15, 111), p('曲沃', 35.631, 111.474)], troops: 30000 }),
    // ── 第 40C 棒 ──
    B('evt_0933', '40C', 'shizhao_d_shihu', 'defender', 'dongjin', 'defender', { enemyGeneralId: 'yuzhou_zuti', from: 'city_xingtai', city: at('city_bianliang', 'hou_zhao', 'hou_zhao'), route: [p('邯郸', 36.61, 114.49), p('安阳', 36.1, 114.39), p('朝歌', 35.6, 114.18)], troops: 30000 }),
    B('evt_0934', '40C', 'bfe_taobao', 'defender', 'dongjin', 'attacker', { enemyGeneralId: 'yuzhou_zuti', from: 'city_yongqiu', city: at('city_yongqiu', 'hou_zhao', 'dongjin'), troops: 5000 }),
    B('evt_0935', '40C', 'shizhao_d_shihu', 'attacker', 'dongjin', 'attacker', { enemyGeneralId: 'dongjin_gen_339', from: 'city_xingtai', city: at('city_wudingzhou', 'dongjin', 'hou_zhao'), route: [p('巨鹿', 37.22, 115.04), p('信都', 37.55, 115.57), p('蓨城', 37.68, 116.27), p('平原城', 37.16, 116.43)], troops: 20000 }),
    B('evt_0937', '40C', 'shizhao_d_shihu', 'attacker', 'dongjin', 'attacker', { enemyGeneralId: 'bfe_cb_dongjin_5', from: 'city_wudingzhou', city: at('city_linzi', 'dongjin', 'hou_zhao'), troops: 30000 }),
    B('evt_0940', '40C', 'hou_zhao_gen_341', 'attacker', 'dongjin', 'defender', { enemyGeneralId: 'dongjin_gen_342', from: 'city_zhaoge', city: at('city_shouxian', 'dongjin', 'dongjin'), route: [p('开封', 34.8, 114.31), p('商丘', 34.41, 115.66), p('谯县', 33.88, 115.77)], troops: 5000 }),
    B('evt_0943', '40C', 'cai_lishuo', 'attacker', 'han_zhao', 'attacker', { enemyGeneralId: 'han_zhao_liuyao', from: 'city_xingtai', city: at('city_luoyang', 'hou_zhao', 'hou_zhao'), route: [p('安阳', 36.1, 114.39), p('虎牢关', 34.81, 113.17)], troops: 30000 }),
    B('evt_0944', '40C', 'shizhao_d_shihu', 'attacker', 'han_zhao', 'attacker', { enemyGeneralId: 'han_zhao_gen_343', from: 'city_xingtai', city: at('city_tianshui', 'han_zhao', 'hou_zhao'), route: [p('安阳', 36.1, 114.39), p('洛阳', 34.62, 112.45), p('潼关', 34.54, 110.29), p('长安', 34.27, 108.93), p('陇城', 35.03, 105.91)], troops: 20000 }),
    B('evt_0948', '40C', 'shizhao_d_shihu', 'attacker', 'shilang_jun', 'attacker', { enemyGeneralId: 'shilang_jun_gen_344', from: 'city_tianshui', city: at('city_luoyang', 'hou_zhao', 'hou_zhao'), route: [p('长安', 34.27, 108.93), p('潼关', 34.54, 110.29)], troops: 30000 }),
    // ── 第 41 棒 ──
    B('evt_0949', '41', 'yingzhou_ying_d_muronghuang', 'defender', 'xianbei', 'defender', { enemyGeneralId: 'xianbei_gen_345', from: 'city_chaoyang', city: at('city_chaoyang', 'murong', 'murong'), troops: 15000 }),
    B('evt_0951', '41', 'yingzhou_ying_d_muronghuang', 'attacker', 'murong_ren', 'attacker', { enemyGeneralId: 'murong_ren_gen_346', from: 'city_jicheng', city: at('city_pingguo', 'murong', 'murong'), route: [p('徒河', 41.12, 121.14), p('安市城', 40.8, 122.75)], troops: 6000 }),
    B('evt_0953', '41', 'yingzhou_ying_d_muronghuang', 'defender', 'hou_zhao', 'defender', { enemyGeneralId: 'shizhao_d_shihu', city: at('city_jicheng', 'murong', 'murong'), troops: 10000 }),
    B('evt_0957', '41', 'yingzhou_ying_d_muronghuang', 'attacker', 'gaogouli', 'attacker', { enemyGeneralId: 'bfe_cb_gaogouli_1', from: 'city_chaoyang', city: at('city_guoneicheng', 'gaogouli', 'gaogouli'), route: [p('棘城', 41.58, 121.055), p('襄平', 41.27, 123.17)], troops: 30000 }),
    B('evt_0967', '41', 'murong_murongke', 'attacker', 'ranwei_d', 'attacker', { enemyGeneralId: 'ranwei_d_ranmin', from: 'city_beijing', route: [p('保定', 38.87, 115.48)], troops: 20000 }),
    B('evt_0970', '41', 'murong_murongke', 'attacker', 'duanqi', 'attacker', { enemyGeneralId: 'bfe_cb_xianbei_2', from: 'city_zhongshan', city: at('city_linzi', 'duanqi', 'duanqi'), route: [p('邯郸', 36.61, 114.49), p('聊城', 36.4322, 115.9552), p('历下', 36.67, 117), p('临淄', 36.88, 118.43)], troops: 20000 }),
    // ── 第 42A 棒 ──
    B('evt_0965', '42A', 'luoma_diguo_gen_349', 'defender', 'sashan', 'defender', { enemyGeneralId: 'bfe_cb_sashan_2', from: 'city_nixibisi', city: at('city_nixibisi', 'luoma_diguo', 'luoma_diguo'), troops: 20000 }),
    B('evt_0974', '42A', 'bfe_cb_sashan_2', 'attacker', 'luoma_diguo', 'attacker', { enemyGeneralId: 'luoma_diguo_gen_350', from: 'city_nixibisi', city: at('city_amida', 'luoma_diguo', 'sashan'), route: [p('马尔丁', 37.31, 40.74)], troops: 30000, loserTroops: 5300 }),
    B('evt_0975', '42A', 'bfe_cb_sashan_2', 'attacker', 'luoma_diguo', 'attacker', { enemyGeneralId: 'luoma_diguo_shouling', from: 'city_amida', city: at('city_singara', 'luoma_diguo', 'sashan'), route: [p('马尔丁', 37.31, 40.74), p('贝扎布德', 37.33, 42.19), p('尼尼微', 36.36, 43.15)], troops: 20000 }),
    B('evt_0978', '42A', 'bfe_cb_sashan_2', 'defender', 'luoma_diguo', 'defender', { enemyGeneralId: 'gen_julian_apostate', from: 'city_singara', route: [p('尼尼微', 36.36, 43.15), p('亚述城', 35.46, 43.26)], troops: 20000 }),
    // ── 第 42B 棒 ──
    B('evt_0992', '42B', 'luoma_diguo_gen_351', 'attacker', 'goths_migration', 'draw', { enemyGeneralId: 'goths_migration_gen_21', from: 'city_junshitandingbao', route: [p('阿德里安堡', 41.68, 26.56), p('马尔基亚诺波利斯', 43.22, 27.58)], troops: 12000 }),
    B('evt_0993', '42B', 'luoma_diguo_gen_352', 'attacker', 'goths_migration', 'defender', { enemyGeneralId: 'goths_migration_gen_21', from: 'city_junshitandingbao', troops: 16000 }),
    B('evt_0995', '42B', 'goths_migration_gen_21', 'attacker', 'luoma_diguo', 'attacker', { enemyGeneralId: 'luoma_diguo_gen_353', from: 'city_aidiernei', route: [p('普罗夫迪夫', 42.14, 24.74), p('安菲波利斯', 40.82, 23.85)], troops: 10000 }),
    // ── 第 42C 棒 ──
    B('evt_0982', '42C', 'fushi_wangmeng', 'attacker', 'fuliu_jun', 'attacker', { enemyGeneralId: 'fuliu_jun_gen_354', from: 'city_changan', city: at('city_tongguan', 'fushi', 'fushi'), troops: 20000 }),
    B('evt_0984', '42C', 'dingzhou_d_murongchui', 'defender', 'dongjin', 'defender', { enemyGeneralId: 'danyang_huanwen', from: 'city_anyang', route: [], troops: 30000 }),
    B('evt_0985', '42C', 'bfe3_87', 'defender', 'fushi', 'attacker', { enemyGeneralId: 'fushi_wangmeng', from: 'city_anyang', city: at('city_shangdang', 'murong', 'fushi'), troops: 30000 }),
    B('evt_0988', '42C', 'dongjin_gen_355', 'defender', 'fushi', 'attacker', { enemyGeneralId: 'fushi_shouling', from: 'city_jianmenguan', city: at('city_jianmenguan', 'dongjin', 'fushi'), troops: 30000, loserTroops: 5000 }),
    B('evt_0991', '42C', 'fushi_gen_356', 'attacker', 'qianliang', 'attacker', { enemyGeneralId: 'qianliang_gen_357', from: 'city_changan', city: at('city_wuwei', 'qianliang', 'fushi'), route: [p('天水', 34.58, 105.73), p('狄道', 35.37, 103.86), p('枹罕', 35.6, 103.21), p('皋兰', 36.062422, 103.765869)], troops: 30000 }),
    B('evt_0994', '42C', 'bfe_cb_fushi_2', 'attacker', 'dongjin', 'attacker', { enemyGeneralId: 'dongjin_gen_359', from: 'city_luoyang', city: at('city_xiangyang', 'dongjin', 'fushi'), route: [p('广成关', 34.139089, 112.887268), p('昆阳', 33.22, 113.22), p('宛城', 32.955682, 112.516479), p('新野', 32.52, 112.36)], troops: 30000 }),
    B('evt_0998', '42C', 'zhong_xiexuan', 'defender', 'fushi', 'defender', { enemyGeneralId: 'bfe3_88', from: 'city_yangzhou', city: at('city_shouxian', 'fushi', 'dongjin'), route: [p('三阿', 33.05, 119.17), p('盱眙', 33.011, 118.497), p('钟离', 32.92, 117.38)], troops: 30000 }),
    B('evt_0999', '42C', 'dingzhou_d_murongchui', 'attacker', 'fushi', 'attacker', { enemyGeneralId: 'bfe_cb_fushi_2', from: 'city_bianliang', city: at('city_anyang', 'fushi', 'fushi'), route: [p('朝歌', 35.6, 114.18)], troops: 30000 }),
    B('evt_1000', '42C', 'murong_gen_360', 'attacker', 'fushi', 'attacker', { enemyGeneralId: 'fushi_gen_361', from: 'city_tongguan', city: at('city_changan', 'fushi', 'murong'), troops: 20000 }),
    B('evt_1001', '42C', 'xiongding_murongyong', 'attacker', 'fushi', 'attacker', { enemyGeneralId: 'bfe_cb_fushi_2', from: 'city_tongguan', route: [p('安邑', 35.15, 111), p('曲沃', 35.631, 111.474)], troops: 20000 }),
    B('evt_1004', '42C', 'beidi_yaochang', 'attacker', 'fushi', 'attacker', { enemyGeneralId: 'bfe_cb_fushi_4', from: 'city_changan', troops: 30000 }),
    B('evt_1007', '42C', 'dingzhou_d_murongchui', 'attacker', 'zhaiwei', 'attacker', { enemyGeneralId: 'zhaiwei_gen_363', from: 'city_zhongshan', city: at('city_zhaoge', 'zhaiwei', 'murong'), route: [p('邯郸', 36.61, 114.49), p('安阳', 36.1, 114.39), p('朝歌', 35.6, 114.18)], troops: 20000 }),
    B('evt_1010', '42C', 'bfe_murongbao', 'defender', 'tuoba', 'attacker', { enemyGeneralId: 'tuoba_tuobagui', from: 'city_zhongshan', route: [p('井陉关', 38.02, 114), p('晋阳', 37.87, 112.55), p('雁门关', 39.19, 112.87), p('大同', 40.08, 113.3)], troops: 20000 }),
    // ── 第 43 棒 ──
    B('evt_1005', '43', 'tuoba_tuobagui', 'attacker', 'gaoche', 'attacker', { enemyGeneralId: 'gaoche_shouling', from: 'city_shengle', route: [p('君子津', 40.2732, 111.1404), p('九原', 40.591029, 110.044556), p('河套', 40.442769, 109.333191), p('延恩', 39.620517, 108.852539)], troops: 20000 }),
    B('evt_1006', '43', 'tuoba_tuobagui', 'attacker', 'helian', 'attacker', { enemyGeneralId: 'helian_gen_364', from: 'city_changze', city: at('city_yunzhongcheng', 'helian', 'tuoba'), route: [p('延恩', 39.620517, 108.852539), p('河套', 40.442769, 109.333191), p('九原', 40.591029, 110.044556), p('归化城', 40.84, 111.68)], troops: 5500 }),
    B('evt_1011', '43', 'tuoba_tuobagui', 'attacker', 'murong', 'attacker', { enemyGeneralId: 'murong_gen_365', from: 'city_shengle', city: at('city_taiyuan', 'murong', 'tuoba'), route: [p('大同', 40.08, 113.3), p('雁门关', 39.19, 112.87)], troops: 30000 }),
    B('evt_1012', '43', 'tuoba_tuobagui', 'defender', 'murong', 'defender', { enemyGeneralId: 'bfe_murongbao', from: 'city_taiyuan', route: [p('盂县', 38.09, 113.41), p('井陉关', 38.02, 114)], troops: 20000 }),
    // ── 第 44 棒 ──
    B('evt_1014', '44', 'sunen_jun_gen_366', 'attacker', 'dongjin', 'attacker', { enemyGeneralId: 'dongjin_gen_367', from: 'city_zhoushan', city: at('city_kuaiji', 'dongjin', 'sunen_jun'), route: [p('宁波', 29.87, 121.54)], troops: 30000 }),
    B('evt_1016', '44', 'sunen_jun_gen_366', 'attacker', 'liusong', 'defender', { enemyGeneralId: 'wang_d_liuyu', from: 'city_zhoushan', city: at('city_jiaxing', 'dongjin', 'dongjin'), troops: 1500 }),
    B('evt_1019', '44', 'wang_d_liuyu', 'attacker', 'huanchu', 'attacker', { enemyGeneralId: 'huanchu_gen_368', from: 'city_jiaxing', city: at('city_nanjing', 'huanchu', 'dongjin'), route: [p('姑苏', 31.3, 120.62), p('延陵', 31.78, 119.97), p('广陵', 32.393, 119.42)], troops: 2700 }),
    B('evt_1024', '44', 'wang_d_liuyu', 'attacker', 'murong', 'attacker', { enemyGeneralId: 'bfe3_90', from: 'city_nanjing', city: at('city_mulingguan', 'murong', 'dongjin'), route: [p('广陵', 32.393, 119.42), p('淮安', 33.5, 119.13), p('下邳', 33.888642, 117.877808), p('琅琊', 35.077231, 118.363953), p('大岘关', 36.275259, 118.660583)], troops: 20000 }),
    B('evt_1025', '44', 'wang_d_liuyu', 'attacker', 'murong', 'attacker', { enemyGeneralId: 'bfe3_90', from: 'city_mulingguan', city: at('city_linzi', 'murong', 'dongjin'), troops: 20000 }),
    B('evt_1027', '44', 'wang_d_liuyu', 'attacker', 'sunen_jun', 'attacker', { enemyGeneralId: 'sunen_jun_gen_369', from: 'city_linzi', route: [p('大岘关', 36.275259, 118.660583), p('淮安', 33.5, 119.13), p('广陵', 32.393, 119.42), p('金陵', 32.05, 118.77), p('姑孰', 31.55, 118.47), p('柴桑', 29.6802, 115.9964)], troops: 20000 }),
    B('evt_1028', '44', 'wang_d_liuyu', 'attacker', 'dongjin', 'attacker', { enemyGeneralId: 'dongjin_gen_370', from: 'city_chaisang', city: at('city_ying', 'dongjin', 'dongjin'), route: [p('武昌', 30.53, 114.32), p('巴陵', 29.35, 113.13)], troops: 20000 }),
    B('evt_1029', '44', 'dongjin_gen_371', 'attacker', 'qiaoshu', 'attacker', { enemyGeneralId: 'qiaoshu_gen_372', from: 'city_ying', city: at('city_chengdu', 'qiaoshu', 'dongjin'), route: [p('夷陵', 30.7, 111.28), p('白帝城', 31.043, 109.57), p('涪陵', 29.7, 107.39), p('重庆', 29.56, 106.58)], troops: 20000, loserTroops: 10000 }),
    B('evt_1031', '44', 'dongjin_gen_373', 'defender', 'liusong', 'attacker', { enemyGeneralId: 'wang_d_liuyu', from: 'city_ying', city: at('city_ying', 'dongjin', 'dongjin'), troops: 20000 }),
    B('evt_1032', '44', 'jinling_tandaoji', 'attacker', 'hou_qin', 'attacker', { enemyGeneralId: 'bfe_cb_hou_qin_1', from: 'city_pengcheng', city: at('city_luoyang', 'hou_qin', 'dongjin'), route: [p('商丘', 34.41, 115.66), p('许昌', 34.02, 113.85), p('虎牢关', 34.81, 113.17)], troops: 20000 }),
    B('evt_1033', '44', 'wang_d_liuyu', 'attacker', 'hou_qin', 'attacker', { enemyGeneralId: 'bfe_yao_shao', from: 'city_luoyang', city: at('city_tongguan', 'hou_qin', 'dongjin'), route: [p('渑池', 34.76, 111.76), p('函谷关', 34.615131, 110.915222)], troops: 20000 }),
    B('evt_1034', '44', 'helian_helianbobo', 'attacker', 'dongjin', 'attacker', { enemyGeneralId: 'dongjin_gen_375', from: 'city_tongwancheng', city: at('city_changan', 'dongjin', 'helian'), route: [p('杏城', 35.53, 109.18)], troops: 20000 }),
    B('evt_1038', '44', 'tuoba_gen_376', 'attacker', 'liusong', 'attacker', { enemyGeneralId: 'liusong_gen_377', from: 'city_anyang', city: at('city_zhaoge', 'liusong', 'tuoba'), troops: 20000 }),
    B('evt_1039', '44', 'tuoba_gen_376', 'attacker', 'liusong', 'attacker', { enemyGeneralId: 'liusong_gen_378', from: 'city_zhaoge', city: at('city_hulaoguan', 'liusong', 'tuoba'), troops: 20000 }),
    // ── 第 45 棒 ──
    B('evt_1040', '45', 'tuoba_gen_22', 'defender', 'rouran', 'defender', { enemyGeneralId: 'yujiulu_yujiulv', from: 'city_datong', route: [p('善无', 39.998214, 112.420349)], troops: 20000 }),
    B('evt_1043', '45', 'tuoba_gen_22', 'attacker', 'helian', 'attacker', { enemyGeneralId: 'helian_gen_379', from: 'city_shengle', city: at('city_tongwancheng', 'helian', 'tuoba'), route: [p('君子津', 40.2732, 111.1404), p('增山', 39.810643, 109.959412), p('榆林', 38.3567, 109.7644)], troops: 30000 }),
    B('evt_1044', '45', 'tuoba_gen_380', 'attacker', 'helian', 'attacker', { enemyGeneralId: 'helian_gen_379', from: 'city_changan', city: at('city_anding', 'helian', 'tuoba'), route: [p('奉天', 34.53, 108.24), p('新平', 35.03, 108.08)], troops: 20000 }),
    B('evt_1045', '45', 'tuoba_gen_22', 'attacker', 'rouran', 'attacker', { enemyGeneralId: 'yujiulu_yujiulv', from: 'city_datong', route: [p('归化城', 40.84, 111.68), p('武川镇', 41.2661, 111.1322), p('浚稽山', 45.767504, 106.284485)], troops: 20000 }),
    B('evt_1046', '45', 'tuoba_gen_380', 'attacker', 'liusong', 'attacker', { enemyGeneralId: 'liusong_gen_381', from: 'city_anyang', city: at('city_luoyang', 'liusong', 'tuoba'), route: [p('朝歌', 35.6, 114.18), p('获嘉', 35.26, 113.66), p('虎牢关', 34.81, 113.17)], troops: 20000 }),
    B('evt_1047', '45', 'bfe_cb_tuoba_1', 'attacker', 'liusong', 'attacker', { enemyGeneralId: 'jinling_tandaoji', from: 'city_zhaoge', route: [p('安阳', 36.1, 114.39), p('大名', 36.5138, 115.3043), p('聊城', 36.4322, 115.9552), p('平原城', 37.16, 116.43)], troops: 20000 }),
    B('evt_1052', '45', 'tuoba_gen_383', 'attacker', 'beiyan', 'attacker', { enemyGeneralId: 'beiyan_gen_384', from: 'city_datong', city: at('city_chaoyang', 'beiyan', 'tuoba'), route: [p('居庸关', 40.28, 116.06), p('北京', 39.9, 116.41), p('白狼山', 41.4, 119.64)], troops: 10000 }),
    B('evt_1055', '45', 'tuoba_gen_22', 'attacker', 'juqu_d', 'attacker', { enemyGeneralId: 'juqu_d_gen_385', from: 'city_datong', city: at('city_wuwei', 'juqu_d', 'tuoba'), route: [p('盛乐', 40.38, 111.82), p('统万城', 38.024286, 109.14917), p('回乐', 37.998341, 106.295471)], troops: 30000 }),
    B('evt_1058', '45', 'tuoba_gen_386', 'attacker', 'juqu_d', 'attacker', { enemyGeneralId: 'juqu_d_gen_387', from: 'city_wuwei', city: at('city_jiuquan', 'juqu_d', 'tuoba'), route: [p('张掖', 38.93, 100.45)], troops: 20000 }),
    B('evt_1062', '45', 'gaiwu_jun_gen_388', 'attacker', 'tuoba', 'attacker', { enemyGeneralId: 'tuoba_gen_389', from: 'city_jinsuoguan', city: at('city_jinsuoguan', 'tuoba', 'gaiwu_jun'), troops: 30000 }),
    B('evt_1066', '45', 'tuoba_gen_22', 'attacker', 'rouran', 'attacker', { enemyGeneralId: 'rouran_gen_390', from: 'city_datong', route: [p('盛乐', 40.38, 111.82), p('武川镇', 41.2661, 111.1322), p('光禄城', 41.9, 108.2)], troops: 20000 }),
    B('evt_1067', '45', 'tuoba_gen_22', 'attacker', 'liusong', 'attacker', { enemyGeneralId: 'liusong_gen_391', from: 'city_luhun', city: at('city_nanjing', 'liusong', 'liusong'), route: [p('大同', 40.08, 113.3), p('晋阳', 37.87, 112.55), p('朝歌', 35.6, 114.18), p('彭城', 34.27, 117.18), p('盱眙', 33.011, 118.497), p('广陵', 32.393, 119.42)], troops: 30000 }),
    // ── 第 46 棒 ──
    B('evt_1060', '46', 'xiongren_atila', 'attacker', 'baizanting', 'attacker', { enemyGeneralId: 'baizanting_gen_392', from: 'city_saigede', city: at('city_nis', 'baizanting', 'baizanting'), route: [p('贝尔格莱德', 44.78, 20.45), p('克鲁舍瓦茨', 43.58, 21.33)], troops: 20000 }),
    B('evt_1064', '46', 'xiongren_atila', 'attacker', 'baizanting', 'attacker', { enemyGeneralId: 'bfe3_92', from: 'city_nis', route: [p('巴巴维达', 43.993056, 22.886667)], troops: 30000 }),
    B('evt_1065', '46', 'aitiliusi', 'attacker', 'salian_franks', 'attacker', { enemyGeneralId: 'salian_franks_gen_393', from: 'city_lyon', route: [p('奥古斯托杜努姆', 46.95, 4.3), p('巴黎', 48.85, 2.35)], troops: 6000 }),
    B('evt_1070', '46', 'aitiliusi', 'defender', 'xiongren', 'defender', { enemyGeneralId: 'xiongren_atila', from: 'city_lier', route: [p('亚眠', 49.89, 2.3)], troops: 30000 }),
    B('evt_1071', '46', 'xiongren_atila', 'attacker', 'luoma_diguo', 'attacker', { enemyGeneralId: 'luoma_diguo_shouling_2', from: 'city_saigede', city: at('city_aquileia', 'luoma_diguo', 'luoma_diguo'), route: [p('奥西耶克', 45.56, 18.7), p('锡盖特瓦尔', 45.9835, 17.5776), p('格拉代茨', 45.81, 15.97), p('埃莫纳', 46.05, 14.5)], troops: 20000 }),
    B('evt_1073', '46', 'xiongren_gen_395', 'defender', 'gepids', 'attacker', { enemyGeneralId: 'gepids_gen_394', from: 'city_saigede', route: [p('贝尔格莱德', 44.78, 20.45)], troops: 20000 }),
    B('evt_1076', '46', 'mayuelian', 'attacker', 'xigete', 'attacker', { enemyGeneralId: 'xigete_diaoduolike_ii', from: 'city_ravenna', city: at('city_avignon', 'luoma_diguo', 'luoma_diguo'), route: [p('米兰', 45.46, 9.19), p('热那亚', 44.4, 8.94), p('马西利亚', 43.3, 5.37)], troops: 20000, loserTroops: 12500 }),
    B('evt_1079', '46', 'mayuelian', 'defender', 'ricimer_jun', 'attacker', { enemyGeneralId: 'ricimer_jun_gen_398', from: 'city_avignon', route: [p('马西利亚', 43.3, 5.37), p('热那亚', 44.4, 8.94)], troops: 2000 }),
    B('evt_1081', '46', 'aijidiusi', 'defender', 'xigete', 'defender', { enemyGeneralId: 'xigete_fuleidelike', from: 'city_soissons', route: [p('巴黎', 48.85, 2.35)], troops: 10000 }),
    B('evt_1082', '46', 'ricimer_jun_gen_398', 'defender', 'alans', 'defender', { enemyGeneralId: 'alans_gen_401', from: 'city_milan', troops: 10000 }),
    // ── 第 47A 棒 ──
    B('evt_1103', '47A', 'yada_ahexiong', 'defender', 'sashan', 'defender', { enemyGeneralId: 'sashan_beilusi', from: 'city_xiwanjin', route: [p('木鹿', 37.61641, 62.234802)], troops: 20000 }),
    B('evt_1104', '47A', 'yada_ahexiong', 'attacker', 'sashan', 'defender', { enemyGeneralId: 'kalan_suhela', from: 'city_helate_city', route: [p('巴德吉斯', 35.15, 63.15), p('马尔夫鲁德', 35.58, 63.32), p('彭迪', 36, 62.7)], troops: 30000 }),
    // ── 第 48 棒 ──
    B('evt_1123', '48', 'tuoba_yuanying', 'attacker', 'nan_liang', 'attacker', { enemyGeneralId: 'nan_liang_gen_402', from: 'city_luoyang', city: at('city_wushengguan', 'nan_liang', 'tuoba'), route: [p('悬瓠', 33.01, 114.36)], troops: 20000 }),
    B('evt_1125', '48', 'tuoba_yuanying', 'attacker', 'nan_liang', 'defender', { enemyGeneralId: 'hao_d_weirui', from: 'city_luoyang', city: at('city_bengbu', 'nan_liang', 'nan_liang'), route: [p('悬瓠', 33.01, 114.36)], troops: 30000 }),
    B('evt_1128', '48', 'tuoba_gen_403', 'attacker', 'nan_liang', 'attacker', { enemyGeneralId: 'nan_liang_gen_404', from: 'city_luoyang', city: at('city_xuanhu', 'nan_liang', 'tuoba'), troops: 15000 }),
    B('evt_1130', '48', 'tuoba_gen_406', 'defender', 'nan_liang', 'attacker', { enemyGeneralId: 'nan_liang_gen_405', from: 'city_pengcheng', city: at('city_qucheng', 'tuoba', 'nan_liang'), relief: true, troops: 30000, loserTroops: 13000 }),
    B('evt_1135', '48', 'tuoba_gen_407', 'attacker', 'nan_liang', 'attacker', { enemyGeneralId: 'nan_liang_gen_408', from: 'city_luoyang', city: at('city_shouxian', 'nan_liang', 'tuoba'), route: [p('悬瓠', 33.01, 114.36)], troops: 20000 }),
    B('evt_1139', '48', 'rouran_anagui', 'defender', 'shifa_rouran', 'defender', { enemyGeneralId: 'shifa_rouran_shouling', from: 'city_guyangsai', troops: 15000 }),
    B('evt_1143', '48', 'liuzhen_gen_409', 'attacker', 'tuoba', 'attacker', { enemyGeneralId: 'tuoba_gen_410', from: 'city_guyangsai', city: at('city_wuchuanzhen', 'tuoba', 'liuzhen'), troops: 20000 }),
    B('evt_1144', '48', 'liuzhen_gen_409', 'defender', 'rouran', 'attacker', { enemyGeneralId: 'rouran_anagui', from: 'city_guyangsai', troops: 30000 }),
    B('evt_1145', '48', 'zhao_gerong', 'attacker', 'tuoba', 'attacker', { enemyGeneralId: 'tuoba_gen_411', from: 'city_hejian', troops: 20000 }),
    B('evt_1146', '48', 'zhengzhou_chenqingzhi', 'attacker', 'tuoba', 'attacker', { enemyGeneralId: 'tuoba_gen_412', from: 'city_nanjing', city: at('city_mengcheng', 'tuoba', 'nan_liang'), route: [p('清流关', 32.28, 118.25), p('定远', 32.53, 117.68), p('钟离', 32.92, 117.38)], troops: 5000 }),
    B('evt_1147', '48', 'erzhu_erzhurong', 'attacker', 'liuzhen', 'attacker', { city: at('city_handan', 'liuzhen', 'erzhu'), enemyGeneralId: 'zhao_gerong', from: 'city_xiurongchuan', route: [p('晋阳', 37.87, 112.55), p('铜鞮', 36.7741, 112.6675), p('长子', 36.148974, 113.008118), p('阏与', 36.487, 113.381)], troops: 7000 }),
    B('evt_1148', '48', 'zhengzhou_chenqingzhi', 'attacker', 'tuoba', 'attacker', { enemyGeneralId: 'bfe_yangyu', from: 'city_xucheng', city: at('city_hulaoguan', 'tuoba', 'tuoba'), route: [p('商丘', 34.41, 115.66), p('开封', 34.8, 114.31)], troops: 7000 }), // 2026-11-21：铚县间距不过 → 就近代理符离（city_xucheng）
    B('evt_1151', '48', 'gaoqi_d_gaohuan', 'defender', 'erzhu', 'defender', { enemyGeneralId: 'erzhu_erzhuzhao', from: 'city_xindu', route: [p('巨鹿', 37.22, 115.04), p('邢台', 37.07, 114.5), p('邯郸', 36.61, 114.49)], troops: 30000 }),
    // ── 第 49 棒 ──
    B('evt_1153', '49', 'yuwen_yuwentai', 'attacker', 'tuoba', 'attacker', { enemyGeneralId: 'tuoba_gen_413', from: 'city_anding', city: at('city_longcheng', 'tuoba', 'yuwen'), route: [p('萧关', 35.657289, 106.32019), p('陇城', 35.03, 105.91)], troops: 20000 }),
    B('evt_1156', '49', 'yuwen_yuwentai', 'defender', 'gaoqi_d', 'defender', { city: at('city_tongguan', 'yuwen', 'yuwen'), enemyGeneralId: 'gaoqi_d_gen_414', from: 'city_longcheng', route: [p('汧源', 34.89, 106.86), p('岐山', 34.506539, 107.487488), p('长安', 34.27, 108.93), p('渭南', 34.5, 109.51)], troops: 6000 }),
    B('evt_1157', '49', 'yuwen_yuwentai', 'defender', 'gaoqi_d', 'defender', { enemyGeneralId: 'gaoqi_d_gaohuan', from: 'city_tongguan', troops: 8500 }),
    B('evt_1164', '49', 'yuwen_yuwentai', 'attacker', 'gaoqi_d', 'defender', { enemyGeneralId: 'gaoqi_d_gaohuan', from: 'city_shayuan', city: at('city_luoyang', 'gaoqi_d', 'gaoqi_d'), route: [p('渭南', 34.5, 109.51), p('潼关', 34.54, 110.29), p('函谷关', 34.615131, 110.915222), p('渑池', 34.76, 111.76)], troops: 30000 }),
    B('evt_1167', '49', 'long2_weixiaokuan', 'defender', 'gaoqi_d', 'defender', { enemyGeneralId: 'gaoqi_d_gaohuan', from: 'city_xiayangdu', city: at('city_xiayangdu', 'yuwen', 'yuwen'), troops: 7000 }),
    B('evt_1168', '49', 'gaoqi_d_gen_415', 'attacker', 'nan_liang', 'attacker', { enemyGeneralId: 'nan_liang_gen_416', from: 'city_anyang', route: [p('朝歌', 35.6, 114.18), p('聊城', 36.4322, 115.9552), p('曲阜', 35.6, 116.98), p('氶城', 34.798005, 117.647095)], troops: 30000 }),
    B('evt_1173', '49', 'tujue_ashinatumen', 'attacker', 'rouran', 'attacker', { enemyGeneralId: 'rouran_anagui', from: 'city_naiman', route: [p('于都斤山', 47.602542, 101.230774), p('归化城', 40.84, 111.68), p('集宁', 41.03, 113.1)], troops: 20000 }),
    B('evt_1176', '49', 'xiangzhou_jun_gen_417', 'attacker', 'nan_liang', 'attacker', { enemyGeneralId: 'nan_liang_gen_418', from: 'city_changan', city: at('city_chengdu', 'nan_liang', 'yuwen'), route: [p('大散关', 34.28, 106.95), p('南郑', 33.07, 107.02), p('剑门关', 32.28, 105.53), p('涪城', 31.482545, 104.718933)], troops: 12000 }),
    B('evt_1177', '49', 'yuwen_gen_419', 'attacker', 'nan_liang', 'attacker', { enemyGeneralId: 'nan_liang_gen_420', from: 'city_changan', city: at('city_ying', 'nan_liang', 'hou_liang'), route: [p('武关', 33.6, 110.62), p('襄阳', 32.01, 112.12), p('当阳', 30.82, 111.79)], troops: 30000 }),
    B('evt_1184', '49', 'long2_weixiaokuan', 'attacker', 'gaoqi_d', 'draw', { enemyGeneralId: 'jiyuan_huluguang', from: 'city_changan', city: at('city_xiayangdu', 'yuwen', 'yuwen'), route: [p('渭南', 34.5, 109.51), p('潼关', 34.54, 110.29), p('安邑', 35.15, 111)], troops: 16000 }),
    // ── 第 50A 棒 ──
    B('evt_1186', '50A', 'sashan_khosrow', 'attacker', 'yada', 'attacker', { enemyGeneralId: 'yada_gen_421', from: 'city_nishabuer', city: at('city_bukhara', 'yada', 'tujue'), route: [p('木鹿', 37.61641, 62.234802), p('阿母城', 39.0833, 63.5786)], troops: 20000 }),
    // ── 第 50B 棒 ──
    B('evt_1187', '50B', 'jiyuan_huluguang', 'defender', 'yuwen', 'defender', { enemyGeneralId: 'yuwen_yuwenxian', from: 'city_anyang', city: at('city_luoyang', 'gaoqi_d', 'gaoqi_d'), route: [p('河阳', 34.89, 112.69)], relief: true, troops: 30000 }),
    B('evt_1193', '50B', 'jiyuan_huluguang', 'defender', 'yuwen', 'defender', { enemyGeneralId: 'long2_weixiaokuan', from: 'city_linfen', city: at('city_quwo', 'gaoqi_d', 'gaoqi_d'), relief: true, troops: 30000, loserTroops: 10000 }),
    B('evt_1194', '50B', 'jiyuan_huluguang', 'defender', 'yuwen', 'defender', { enemyGeneralId: 'yuwen_yuwenxian', from: 'city_linfen', route: [p('河阳', 34.89, 112.69)], troops: 30000 }),
    B('evt_1196', '50B', 'chen_gen_422', 'attacker', 'nan_liang', 'attacker', { enemyGeneralId: 'bfe_wang_lin', from: 'city_nanjing', city: at('city_shouxian', 'gaoqi_d', 'chen'), troops: 30000 }),
    B('evt_1197', '50B', 'chen_gen_423', 'attacker', 'gaoqi_d', 'attacker', { enemyGeneralId: 'gaoqi_d_shouling', from: 'city_nanjing', city: at('city_yangzhou', 'gaoqi_d', 'chen'), troops: 20000 }),
    B('evt_1199', '50B', 'yuwen_gen_24', 'attacker', 'gaoqi_d', 'attacker', { enemyGeneralId: 'gaoqi_d_gen_424', from: 'city_changan', city: at('city_linfen', 'gaoqi_d', 'yuwen'), route: [p('长宁', 35.0032, 109.9319), p('龙门', 35.602, 110.452), p('曲沃', 35.631, 111.474)], troops: 30000 }),
    B('evt_1200', '50B', 'yuwen_gen_24', 'attacker', 'gaoqi_d', 'attacker', { enemyGeneralId: 'gaoqi_d_gen_425', from: 'city_linfen', city: at('city_anyang', 'gaoqi_d', 'yuwen'), route: [p('白波谷', 36.135621, 112.206116), p('长子', 36.148974, 113.008118), p('获嘉', 35.26, 113.66), p('朝歌', 35.6, 114.18)], troops: 20000 }),
    B('evt_1201', '50B', 'yuwen_gen_426', 'attacker', 'chen', 'attacker', { enemyGeneralId: 'chen_gen_422', from: 'city_luoyang', city: at('city_pengcheng', 'yuwen', 'yuwen'), route: [p('虎牢关', 34.81, 113.17), p('开封', 34.8, 114.31), p('雍丘', 34.55, 114.78), p('商丘', 34.41, 115.66), p('永城', 33.93, 116.37)], troops: 20000 }),
    B('evt_1202', '50B', 'long2_weixiaokuan', 'attacker', 'chen', 'attacker', { enemyGeneralId: 'chen_gen_427', from: 'city_luoyang', city: at('city_shouxian', 'chen', 'yuwen'), route: [p('许昌', 34.02, 113.85), p('郾城', 33.58, 114.03), p('悬瓠', 33.01, 114.36), p('新蔡', 32.75, 114.98), p('顺昌', 32.9, 115.81)], troops: 20000 }),
    B('evt_1203', '50B', 'long2_weixiaokuan', 'attacker', 'xiangzhou_jun', 'attacker', { enemyGeneralId: 'xiangzhou_jun_gen_417', from: 'city_shouxian', city: at('city_anyang', 'yuwen', 'yuwen'), route: [p('商丘', 34.41, 115.66), p('开封', 34.8, 114.31), p('朝歌', 35.6, 114.18)], troops: 20000 }),
    B('evt_1206', '50B', 'sui_yangjian', 'attacker', 'tujue', 'attacker', { enemyGeneralId: 'tujue_gen_428', from: 'city_taiyuan', route: [p('盛乐', 40.38, 111.82), p('归化城', 40.84, 111.68)], troops: 5000 }),
    B('evt_1211', '50B', 'hongnong_jun_yangsu', 'attacker', 'chen', 'attacker', { enemyGeneralId: 'yidou_qixin', from: 'city_baidicheng2', city: at('city_yiling', 'chen', 'sui'), route: [p('归州', 30.98, 110.75)], troops: 8000 }),
    B('evt_1212', '50B', 'sui_gen_429', 'attacker', 'chen', 'attacker', { enemyGeneralId: 'chen_gen_431', from: 'city_yangzhou', city: at('city_nanjing', 'chen', 'sui'), troops: 28000 }),
    B('evt_1213', '50B', 'hongnong_jun_yangsu', 'attacker', 'jiangnan_yijun', 'attacker', { enemyGeneralId: 'bfe_gao_zhihui', from: 'city_nanjing', city: at('city_kuaiji', 'jiangnan_yijun', 'sui'), route: [p('广陵', 32.393, 119.42), p('姑苏', 31.3, 120.62), p('杭州', 30.25, 120.16)], troops: 20000 }),
    // ── 第 51 棒 ──
    B('evt_1222', '51', 'hongnong_jun_yangsu', 'defender', 'tujue', 'defender', { enemyGeneralId: 'tujue_gen_432', from: 'city_changan', route: [p('安定', 35.327451, 107.358398), p('萧关', 35.657289, 106.32019)], troops: 20000 }),
    B('evt_1223', '51', 'sui_gen_433', 'defender', 'tujue', 'defender', { enemyGeneralId: 'tujue_gen_432', from: 'city_taiyuan', route: [p('雁门关', 39.19, 112.87), p('大同', 40.08, 113.3)], troops: 20000 }),
    B('evt_1227', '51', 'hongnong_jun_yangsu', 'attacker', 'bingzhou_jun', 'attacker', { enemyGeneralId: 'bingzhou_jun_gen_434', from: 'city_changan', city: at('city_taiyuan', 'sui', 'sui'), route: [p('潼关', 34.54, 110.29), p('安邑', 35.15, 111), p('临汾', 36.088, 111.516724), p('灵石关', 36.844462, 111.796875)], troops: 30000 }),
    B('evt_1232', '51', 'sui_yuwenshu', 'attacker', 'xihai_d', 'attacker', { enemyGeneralId: 'xihai_d_fuyun', from: 'city_wuwei', city: at('city_fusicheng', 'xihai_d', 'sui'), route: [p('青唐城', 36.644182, 101.738892)], troops: 20000 }),
    B('evt_1235', '51', 'sui_gen_435', 'attacker', 'gaogouli', 'defender', { enemyGeneralId: 'gaogouli_shouling', from: 'city_fanyang', city: at('city_liaoyang', 'gaogouli', 'gaogouli'), route: [p('北京', 39.9, 116.41), p('无终', 39.95, 117.4), p('徒河', 41.12, 121.14)], troops: 20000 }),
    B('evt_1236', '51', 'gaogouli_yizhiwende', 'defender', 'sui', 'defender', { enemyGeneralId: 'sui_yuwenshu', from: 'city_pyongyang', troops: 20000 }),
    B('evt_1237', '51', 'sui_yuwenshu', 'defender', 'yangxuangan_jun', 'defender', { enemyGeneralId: 'yangxuangan_jun_gen_436', relief: true, from: 'city_liaoyang', route: [p('徒河', 41.12, 121.14), p('北京', 39.9, 116.41), p('安阳', 36.1, 114.39), p('虎牢关', 34.81, 113.17)], city: at('city_luoyang', 'sui', 'sui'), troops: 30000 }),
    B('evt_1240', '51', 'pinghai_laihuer', 'attacker', 'gaogouli', 'attacker', { enemyGeneralId: 'gaogouli_gen_437', from: 'city_dengzhou', city: at('city_beishacheng', 'gaogouli', 'gaogouli'), route: [], troops: 20000 }),
    B('evt_1241', '51', 'sui_gen_435', 'defender', 'tujue', 'defender', { enemyGeneralId: 'tujue_gen_438', from: 'city_yanmenguan', city: at('city_yanmenguan', 'sui', 'sui'), troops: 17000 }),
    // ── 第 52 棒 ──
    B('evt_1243', '52', 'sui_gen_440', 'defender', 'wagang', 'attacker', { enemyGeneralId: 'wagang_gen_439', from: 'city_luoyang', city: at('city_hulaoguan', 'sui', 'wagang'), relief: true, troops: 7000 }),
    B('evt_1244', '52', 'tang_gen_441', 'attacker', 'sui', 'attacker', { enemyGeneralId: 'huo_songlaosheng', from: 'city_taiyuan', city: at('city_lingshiguan', 'sui', 'tang'), troops: 25000 }),
    B('evt_1245', '52', 'tang_lishimin', 'attacker', 'xue_qin', 'attacker', { enemyGeneralId: 'xue_qin_gen_442', from: 'city_changan', city: at('city_zhedi', 'xue_qin', 'tang'), route: [p('奉天', 34.53, 108.24)], troops: 30000 }),
    B('evt_1246', '52', 'bfe_dou_jiande', 'attacker', 'yuwen_xu', 'attacker', { enemyGeneralId: 'yuwen_xu_gen_443', from: 'city_handan', city: at('city_liaocheng', 'yuwen_xu', 'douxia'), troops: 20000 }),
    B('evt_1247', '52', 'tang_lishimin', 'attacker', 'dingyang', 'attacker', { enemyGeneralId: 'dingyang_gen_444', from: 'city_changan', route: [p('长宁', 35.0032, 109.9319), p('龙门', 35.602, 110.452)], troops: 30000 }),
    B('evt_1248', '52', 'tang_lishimin', 'attacker', 'douxia', 'attacker', { enemyGeneralId: 'bfe_dou_jiande', from: 'city_quwo', city: at('city_hulaoguan', 'tang', 'tang'), route: [p('潼关', 34.54, 110.29), p('洛阳', 34.62, 112.45)], troops: 6750 }),
    B('evt_1249', '52', 'dingxiang_d_lijing', 'attacker', 'liang_shuofang', 'attacker', { enemyGeneralId: 'gen_xiao_xian', from: 'city_baidicheng2', city: at('city_ying', 'liang_shuofang', 'tang'), route: [p('归州', 30.98, 110.75), p('夷陵', 30.7, 111.28)], troops: 20000 }),
    B('evt_1250', '52', 'tang_lishimin', 'attacker', 'handong', 'attacker', { enemyGeneralId: 'handong_liuheita', from: 'city_luoyang', route: [p('虎牢关', 34.81, 113.17), p('安阳', 36.1, 114.39), p('邯郸', 36.61, 114.49)], troops: 20000 }),
    B('evt_1251', '52', 'tang_gen_445', 'attacker', 'handong', 'attacker', { enemyGeneralId: 'handong_liuheita', from: 'city_changan', route: [p('潼关', 34.54, 110.29), p('洛阳', 34.62, 112.45), p('安阳', 36.1, 114.39), p('大名', 36.5138, 115.3043)], troops: 20000 }),
    B('evt_1252', '52', 'dingxiang_d_lijing', 'attacker', 'fusong', 'attacker', { enemyGeneralId: 'fusong_gen_446', from: 'city_chaisang', city: at('city_nanjing', 'fusong', 'tang'), route: [p('彭泽', 29.9, 116.55), p('皖口', 30.51, 117.04), p('大通', 30.8188, 117.7762), p('姑孰', 31.55, 118.47)], troops: 20000 }),
    B('evt_1256', '52', 'tang_gen_447', 'attacker', 'liangshidu', 'attacker', { enemyGeneralId: 'kang_liangshidou', from: 'city_changan', city: at('city_tongwancheng', 'liangshidu', 'tang'), route: [p('安定', 35.327451, 107.358398), p('肤施', 36.59, 109.48)], troops: 20000 }),
    // ── 第 53 棒 ──
    B('evt_1258', '53', 'dingxiang_d_lijing', 'attacker', 'tujue', 'attacker', { enemyGeneralId: 'tujue_xielikehan', from: 'city_taiyuan', route: [p('宁武关', 39.05, 112.24), p('偏头关', 39.43, 111.5)], troops: 10000 }),
    B('evt_1263', '53', 'dingxiang_d_lijing', 'attacker', 'xihai_d', 'attacker', { enemyGeneralId: 'xihai_d_fuyun', from: 'city_eyangling', city: at('city_fusicheng', 'xihai_d', 'xihai_d'), route: [p('盛乐', 40.38, 111.82), p('皋兰', 36.062422, 103.765869), p('青唐城', 36.644182, 101.738892), p('大非川', 36.1379, 100.7611)], troops: 1000 }),
    B('evt_1267', '53', 'song2_houjunji', 'defender', 'tubo', 'defender', { enemyGeneralId: 'tubo_songzanganbu', from: 'city_songzhou', city: at('city_songzhou', 'tang', 'tang'), troops: 30000 }),
    B('evt_1269', '53', 'song2_houjunji', 'attacker', 'gaochang', 'attacker', { enemyGeneralId: 'bfe_quzhisheng', from: 'city_changan', city: at('city_gaochangcheng', 'gaochang', 'tang'), route: [p('姑臧', 37.93, 102.64), p('张掖', 38.93, 100.45)], troops: 30000 }),
    B('evt_1273', '53', 'xingxingxia_guoxiaoke', 'attacker', 'yanqi', 'attacker', { enemyGeneralId: 'yanqi_longtuqizhi', from: 'city_gaochangcheng', city: at('city_yanqi', 'yanqi', 'yanqi'), route: [p('托克逊', 42.79, 88.65), p('危须', 42.26, 87.28)], troops: 3000 }),
    B('evt_1275', '53', 'tang_lishimin', 'attacker', 'gaogouli', 'defender', { enemyGeneralId: 'gaogouli_yangwanchun', from: 'city_liaoyang', city: at('city_anshicheng', 'gaogouli', 'gaogouli'), troops: 5000 }),
    B('evt_1276', '53', 'bing_liji', 'attacker', 'xueyantuo', 'attacker', { enemyGeneralId: 'xueyantuo_gen_448', from: 'city_shengle', route: [p('归化城', 40.84, 111.68), p('武川镇', 41.2661, 111.1322), p('浚稽山', 45.767504, 106.284485)], troops: 20000 }),
    // ── 第 54A 棒 ──
    B('evt_1280', '54A', 'tang_gen_449', 'attacker', 'tujue', 'attacker', { enemyGeneralId: 'tujue_gen_450', from: 'city_shengle', route: [p('归化城', 40.84, 111.68), p('于都斤山', 47.602542, 101.230774), p('科布多', 48.01, 91.64)], troops: 8000 }),
    B('evt_1288', '54A', 'weihaiwei_sudingfang', 'attacker', 'duolu', 'attacker', { enemyGeneralId: 'duolu_ashinahelu', from: 'city_bieshibali', route: [p('迪化城', 43.735353, 87.574768), p('阿力麻里', 44.1916, 80.7017)], troops: 10000 }),
    B('evt_1293', '54A', 'loufan_xuerengui', 'attacker', 'huihu', 'attacker', { enemyGeneralId: 'huihu_gen_451', from: 'city_bieshibali', route: [p('处月', 44.2, 87.95), p('迪化城', 43.735353, 87.574768), p('达坂城', 43.339165, 88.258667), p('托克逊', 42.79, 88.65)], troops: 20000 }),
    B('evt_1296', '54A', 'keliya_fuduxin', 'defender', 'tubo', 'defender', { enemyGeneralId: 'gar_lunqinling', from: 'city_yutian2', city: at('city_yutian2', 'yuchi', 'yuchi'), troops: 8000 }),
    B('evt_1301', '54A', 'loufan_xuerengui', 'defender', 'tubo', 'attacker', { enemyGeneralId: 'gar_lunqinling', from: 'city_ledou', route: [p('青唐城', 36.644182, 101.738892)], troops: 30000 }),
    // ── 第 54B 棒 ──
    B('evt_1291', '54B', 'weihaiwei_sudingfang', 'attacker', 'baiji', 'attacker', { enemyGeneralId: 'baiji_jiebo', from: 'city_wendeng', city: at('city_sabi', 'baiji', 'tang'), route: [p('德物岛', 37.05, 126.1)], troops: 30000 }),
    B('evt_1294', '54B', 'tang_gen_452', 'attacker', 'yamato', 'attacker', { enemyGeneralId: 'yamato_gen_453', from: 'city_sabi', troops: 13000 }),
    B('evt_1298', '54B', 'bing_liji', 'attacker', 'gaogouli', 'attacker', { enemyGeneralId: 'gaogouli_gen_454', from: 'city_chaoyang', city: at('city_salhu', 'gaogouli', 'tang'), route: [p('徒河', 41.12, 121.14), p('襄平', 41.27, 123.17), p('沈阳', 41.80203, 123.43689)], troops: 30000 }),
    B('evt_1299', '54B', 'bing_liji', 'attacker', 'gaogouli', 'attacker', { enemyGeneralId: 'gaogouli_gen_455', from: 'city_salhu', city: at('city_pyongyang', 'gaogouli', 'tang'), route: [p('襄平', 41.27, 123.17), p('乌骨城', 40.7685, 123.9395), p('龙湾', 40.1967, 124.5306)], troops: 30000 }),
    B('evt_1303', '54B', 'tang_gen_449', 'attacker', 'xinluo', 'attacker', { enemyGeneralId: 'xinluo_gen_456', from: 'city_liaoyang', route: [p('乌骨城', 40.7685, 123.9395), p('龙湾', 40.1967, 124.5306)], troops: 30000 }),
    B('evt_1306', '54B', 'tang_gen_457', 'attacker', 'xinluo', 'defender', { enemyGeneralId: 'xinluo_gen_458', from: 'city_pyongyang', city: at('city_kaesong', 'xinluo', 'xinluo'), troops: 30000 }),
    B('evt_1307', '54B', 'xinluo_gen_459', 'defender', 'tang', 'defender', { enemyGeneralId: 'loufan_xuerengui', from: 'city_sabi', troops: 10000 }),
    // ── 第 55 棒 ──
    B('evt_1309', '55', 'gar_lunqinling', 'attacker', 'tang', 'attacker', { enemyGeneralId: 'heyuan_d_heichichangzhi', from: 'city_dafeichuan', troops: 20000 }),
    B('evt_1311', '55', 'juandu_peixingjian', 'attacker', 'tujue', 'attacker', { enemyGeneralId: 'tujue_gen_460', from: 'city_datong', route: [p('善无', 39.998214, 112.420349), p('盛乐', 40.38, 111.82)], troops: 30000 }),
    B('evt_1314', '55', 'juandu_peixingjian', 'attacker', 'tujue', 'attacker', { enemyGeneralId: 'xijue_ashina_funian', from: 'city_guihua', troops: 20000 }),
    B('evt_1315', '55', 'loufan_xuerengui', 'attacker', 'tujue', 'attacker', { enemyGeneralId: 'pugu_ashinaguduolu', from: 'city_taiyuan', route: [p('秀容川', 38.42, 112.73), p('雁门关', 39.19, 112.87)], troops: 12000 }),
    B('evt_1322', '55', 'tang_gen_461', 'defender', 'tubo', 'attacker', { enemyGeneralId: 'gar_lunqinling', from: 'city_yiluolucheng', route: [p('固尔札', 43.901854, 81.315308), p('弓月城', 43.979013, 79.648132)], troops: 20000 }),
    // ── 第 56A 棒 ──
    B('evt_1326', '56A', 'wuzhou_d_gen_463', 'defender', 'tujue', 'defender', { enemyGeneralId: 'tujue_gen_462', from: 'city_changan', route: [p('奉天', 34.53, 108.24), p('新平', 35.03, 108.08), p('安定', 35.327451, 107.358398), p('萧关', 35.657289, 106.32019), p('静塞', 37.448637, 106.6745)], troops: 15000 }),
    // 两远核定 2026-11-21：武威道总管自姑臧出师，非洛阳；去长安／天水以免自河西东折回头
    B('evt_1327', '56A', 'wuzhou_d_gen_25', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_gen_464', from: 'city_wuwei', route: [p('皋兰', 36.062422, 103.765869), p('青唐城', 36.644182, 101.738892)], troops: 20000 }),
    B('evt_1330', '56A', 'wuzhou_d_gen_25', 'defender', 'qidan_tang', 'attacker', { city: at('city_feiru', 'wuzhou_d', 'qidan_tang'), enemyGeneralId: 'qidan_tang_gen_465', from: 'city_beijing', route: [p('无终', 39.95, 117.4), p('石城', 39.65, 118.18)], troops: 20000 }),
    B('evt_1331', '56A', 'bohai_dazuorong', 'attacker', 'wuzhou_d', 'attacker', { city: at('city_chaoyang', 'wuzhou_d', 'bohai'), enemyGeneralId: 'bfe_likaigu', from: 'city_chaoyang', route: [p('辽水渡口', 41.3, 122.9)], troops: 20000 }),
    B('evt_1333', '56A', 'wuzhou_d_gen_26', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_gen_466', from: 'city_wuwei', troops: 3000 }),
    B('evt_1339', '56A', 'tujue_gen_462', 'attacker', 'tang', 'attacker', { enemyGeneralId: 'tang_gen_467', from: 'city_saiyinsanda', route: [p('单于都护府', 40.38, 111.82)], troops: 20000 }),
    B('evt_1348', '56A', 'tang_gen_468', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_gen_469', from: 'city_lintao', troops: 20000 }),
    B('evt_1352', '56A', 'tang_gen_470', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_shouling', from: 'city_ledou', route: [p('枹罕', 35.6, 103.21), p('廓州', 36.05, 101.88), p('浇河', 35.7264, 101.2061)], troops: 20000 }),
    B('evt_1360', '56A', 'tang_gen_471', 'attacker', 'tubo', 'attacker', { city: at('city_dadoubagu', 'tubo', 'tang'), enemyGeneralId: 'tubo_xinuoluo', from: 'city_zhangye', route: [p('删丹', 38.78, 101.08)], troops: 10000 }),
    // ── 第 56B 棒 ──
    B('evt_1337', '56B', 'womaya_gen_472', 'attacker', 'tirmidh_musa', 'attacker', { enemyGeneralId: 'tirmidh_musa_gen_473', from: 'city_merv', city: at('city_tamid', 'tirmidh_musa', 'womaya'), route: [p('蓝氏城', 36.71248, 67.08252)], troops: 15000 }),
    B('evt_1342', '56B', 'womaya_gen_474', 'attacker', 'bukhara_sogd', 'attacker', { enemyGeneralId: 'bukhara_sogd_gen_475', from: 'city_merv', city: at('city_bukhara', 'sogdian', 'womaya'), route: [p('阿母城', 39.0833, 63.5786)], troops: 20000 }),
    B('evt_1343', '56B', 'womaya_gen_474', 'attacker', 'shuman_guo', 'attacker', { enemyGeneralId: 'shuman_guo_shouling', from: 'city_bukhara', city: at('city_shuman', 'shuman_guo', 'womaya'), route: [p('撒马尔罕', 39.6525, 66.9714), p('怛蜜', 37.22, 67.28)], troops: 12000 }),
    B('evt_1347', '56B', 'tang_gen_477', 'defender', 'tujue', 'defender', { enemyGeneralId: 'tujue_gen_476', from: 'city_bieshibali', city: at('city_bieshibali', 'tang', 'tang'), troops: 5000 }),
    B('evt_1349', '56B', 'tang_gen_478', 'attacker', 'fergana_aleda', 'attacker', { enemyGeneralId: 'fergana_aleda_gen_479', from: 'city_yiluolucheng', city: at('city_kokand', 'fergana_aleda', 'fergana_aleda'), route: [p('拨换城', 41.17, 80.25), p('盘橐', 39.485, 76.0007), p('奥什', 40.53, 72.79)], troops: 10000 }),
    B('evt_1358', '56B', 'tujishi_sulukehan', 'attacker', 'womaya', 'attacker', { enemyGeneralId: 'womaya_muslim', from: 'city_suiye', route: [p('怛罗斯', 42.885995, 71.347961), p('柘折城', 41.3, 69.3)], troops: 20000 }),
    // ── 第 57A 棒 ──
    B('evt_1362', '57A', 'guazhou_zhangshougui', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_gen_480', from: 'city_jinchangcheng', route: [p('常乐', 40.25, 96.35)], troops: 10000 }),
    B('evt_1363', '57A', 'tang_gen_481', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_shouling', from: 'city_ledou', city: at('city_qingtang', 'tubo', 'tang'), troops: 20000 }),
    B('evt_1367', '57A', 'qidan_tang_gen_482', 'attacker', 'tang', 'attacker', { enemyGeneralId: 'tang_gen_483', from: 'city_songmo', troops: 10000 }),
    B('evt_1372', '57A', 'shanzhou_wangzhongsi', 'attacker', 'qidan_tang', 'attacker', { enemyGeneralId: 'qidan_tang_gen_484', from: 'city_yanmenguan', route: [], troops: 20000 }),
    B('evt_1376', '57A', 'shanzhou_wangzhongsi', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_shouling', from: 'city_datong', route: [p('盛乐', 40.38, 111.82), p('回乐', 37.998341, 106.295471), p('青唐城', 36.644182, 101.738892)], troops: 20000 }),
    B('evt_1377', '57A', 'tang_gen_485', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_shouling', from: 'city_ledou', city: at('city_ledu', 'tubo', 'tubo'), route: [p('廓州', 36.05, 101.88), p('浇河', 35.7264, 101.2061)], troops: 20000 }),
    B('evt_1379', '57A', 'shanzhou_wangzhongsi', 'attacker', 'tujue', 'attacker', { enemyGeneralId: 'tujue_abo_dagan', from: 'city_lingzhou', route: [p('朔方', 40.75, 108.65), p('武川镇', 41.2661, 111.1322)], troops: 20000 }),
    B('evt_1380', '57A', 'shanzhou_wangzhongsi', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_shouling', from: 'city_guanglu', route: [p('朔方', 40.75, 108.65), p('回乐', 37.998341, 106.295471), p('枹罕', 35.6, 103.21), p('廓州', 36.05, 101.88)], troops: 20000 }),
    B('evt_1383', '57A', 'gaoliang_geshuhan', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_gen_486', from: 'city_ledou', city: at('city_qingtang', 'tubo', 'tang'), troops: 30000, loserTroops: 1000 }),
    B('evt_1386', '57A', 'tang_gen_487', 'attacker', 'huihu', 'attacker', { enemyGeneralId: 'huihu_gen_488', from: 'city_fanyang', route: [p('北京', 39.9, 116.41), p('居庸关', 40.28, 116.06), p('宣化', 40.609, 115.052)], troops: 12000 }),
    // ── 第 57B 棒 ──
    B('evt_1365', '57B', 'tujishi_sulukehan', 'attacker', 'womaya', 'attacker', { city: at('city_nuotaka', 'womaya', 'tujishi'), enemyGeneralId: 'womaya_gen_489', from: 'city_talas', route: [p('石国', 41.31, 69.28)], troops: 20000 }),
    B('evt_1369', '57B', 'sai_gaijiayun', 'defender', 'tujishi', 'defender', { enemyGeneralId: 'tujishi_sulukehan', from: 'city_bieshibali', city: at('city_bieshibali', 'tang', 'tang'), troops: 12000 }),
    B('evt_1370', '57B', 'sai_gaijiayun', 'attacker', 'tujishi', 'attacker', { enemyGeneralId: 'tujishi_sulukehan', from: 'city_bieshibali', route: [p('阿力麻里', 44.1916, 80.7017), p('弓月城', 43.979013, 79.648132)], troops: 15000 }),
    B('evt_1371', '57B', 'womaya_gen_490', 'attacker', 'tujishi', 'attacker', { enemyGeneralId: 'tujishi_sulukehan', from: 'city_lanshi', route: [p('悉万斤', 36.66, 65.75)], troops: 7000, loserTroops: 4000 }),
    B('evt_1373', '57B', 'sai_gaijiayun', 'attacker', 'tujishi', 'attacker', { enemyGeneralId: 'tujishi_tuhuoxian', from: 'city_bieshibali', city: at('city_suiye', 'tujishi', 'tang'), route: [p('阿力麻里', 44.1916, 80.7017), p('弓月城', 43.979013, 79.648132), p('赤谷城', 42.153304, 77.585449)], troops: 20000 }),
    B('evt_1381', '57B', 'hepan_gaoxianzhi', 'attacker', 'xiaobolu', 'attacker', { enemyGeneralId: 'nandou_sushili', from: 'city_yiluolucheng', city: at('city_lianyun', 'xiaobolu', 'tang'), route: [p('拨换城', 41.17, 80.25), p('盘橐', 39.485, 76.0007), p('石头城', 37.7725, 75.2264)], troops: 10000, loserTroops: 9500 }),
    B('evt_1385', '57B', 'hepan_gaoxianzhi', 'attacker', 'abasi', 'defender', { enemyGeneralId: 'abasi_gen_491', from: 'city_yiluolucheng', route: [p('拨换城', 41.17, 80.25), p('奥什', 40.53, 72.79), p('贵山城', 41.290174, 71.666565)], troops: 30000 }), // 2026-11-21：from 连云堡→伊逻卢（时间序上一场＝1383哥舒翰石堡城＝换将首场；连云堡＝747小勃律终点残留）
    B('evt_1387', '57B', 'tang_gen_492', 'attacker', 'xiaobolu', 'attacker', { enemyGeneralId: 'xiaobolu_shouling', from: 'city_yiluolucheng', city: at('city_nieduo', 'xiaobolu', 'xiaobolu'), route: [p('于阗', 37.1, 79.92), p('盘橐', 39.485, 76.0007), p('石头城', 37.7725, 75.2264)], troops: 10000 }),
    // ── 第 58 棒 ──
    B('evt_1390', '58', 'zhongshan_yangaoqing', 'defender', 'da_yan', 'attacker', { enemyGeneralId: 'zhuozhou_shisiming', from: 'city_zhending', city: at('city_zhending', 'tang', 'da_yan'), troops: 20000 }),
    B('evt_1391', '58', 'dayan_cuiqianyou', 'attacker', 'tang', 'attacker', { enemyGeneralId: 'gaoliang_geshuhan', from: 'city_luoyang', city: at('city_tongguan', 'tang', 'da_yan'), route: [p('渑池', 34.76, 111.76)], troops: 7000 }),
    B('evt_1392', '58', 'zhuozhou_shisiming', 'attacker', 'tang', 'defender', { enemyGeneralId: 'liwang_liguangbi', from: 'city_fanyang', city: at('city_taiyuan', 'tang', 'tang'), route: [p('常山', 38.14, 114.57), p('井陉关', 38.02, 114)], troops: 9000 }),
    B('evt_1393', '58', 'lingwu_guoziyi', 'attacker', 'da_yan', 'attacker', { enemyGeneralId: 'zhuozhou_anshouzhong', from: 'city_qishan', city: at('city_changan', 'da_yan', 'tang'), route: [p('奉天', 34.53, 108.24)], troops: 30000 }),
    // 兵力：旧唐书张巡、许远以六千八百守军死守睢阳 → 攻方 20000，败方 6800
    B('evt_1394', '58', 'liang_d_zhangxun', 'defender', 'da_yan', 'attacker', { enemyGeneralId: 'bfe_yin_ziqi', from: 'city_shangqiu', city: at('city_shangqiu', 'tang', 'da_yan'), troops: 30000, loserTroops: 9800 }),
    B('evt_1396', '58', 'zhuozhou_shisiming', 'attacker', 'tang', 'attacker', { enemyGeneralId: 'lingwu_guoziyi', from: 'city_fanyang', city: at('city_anyang', 'da_yan', 'da_yan'), route: [p('魏州', 36.51, 115.3)], troops: 30000 }),
    B('evt_1399', '58', 'gen_shi_chaoyi', 'defender', 'tang', 'attacker', { enemyGeneralId: 'pugu_puguhuaien', from: 'city_luoyang', city: at('city_luoyang', 'da_yan', 'tang'), troops: 30000 }),
    // ── 第 59 棒 ──
    B('evt_1402', '59', 'lingwu_guoziyi', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_gen_493', from: 'city_changan', troops: 10000 }),
    B('evt_1403', '59', 'lingwu_guoziyi', 'defender', 'tubo', 'defender', { enemyGeneralId: 'tubo_gen_494', relief: true, from: 'city_fengtian', route: [p('安定', 35.327451, 107.358398), p('萧关', 35.657289, 106.32019)], city: at('city_lingzhou', 'tang', 'tang'), troops: 20000 }),
    B('evt_1404', '59', 'tang_malin', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_gen_494', from: 'city_anding', route: [p('真宁', 35.5, 107.94)], troops: 20000 }),
    B('evt_1411', '59', 'tianxiong_tianchengsi', 'attacker', 'tang', 'attacker', { enemyGeneralId: 'tang_gen_495', from: 'city_daming', city: at('city_anyang', 'tang', 'tianxiong'), troops: 20000 }),
    B('evt_1413', '59', 'lingwu_guoziyi', 'defender', 'tubo', 'defender', { enemyGeneralId: 'yangtong_chisongdezan', from: 'city_binzhou2', route: [p('真宁', 35.5, 107.94)], troops: 15000 }),
    B('evt_1416', '59', 'tang_xianyushuming', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'yangtong_chisongdezan', from: 'city_zizhou_d', route: [p('涪城', 31.482545, 104.718933), p('鹿头关', 31.32549, 104.172363), p('成都', 30.57, 104.07), p('灌口', 30.99, 103.62)], troops: 9000 }),
    B('evt_1418', '59', 'tang_gen_496', 'attacker', 'tianxiong', 'attacker', { enemyGeneralId: 'tianxiong_gen_497', from: 'city_shangdang', city: at('city_handan', 'tang', 'tang'), troops: 30000 }),
    B('evt_1421', '59', 'wei2_hunjian', 'defender', 'da_qin', 'defender', { enemyGeneralId: 'tang_zhuci', from: 'city_fengtian', city: at('city_fengtian', 'tang', 'tang'), troops: 30000 }),
    B('evt_1422', '59', 'qianzhou_lisheng', 'attacker', 'da_qin', 'attacker', { enemyGeneralId: 'tang_zhuci', from: 'city_shayuan', city: at('city_changan', 'da_qin', 'tang'), troops: 20000, loserTroops: 10000 }),
    B('evt_1423', '59', 'wei2_hunjian', 'attacker', 'lihuaiguang_jun', 'attacker', { enemyGeneralId: 'lihuaiguang_jun_gen_498', from: 'city_taiyuan', city: at('city_tongguan', 'lihuaiguang_jun', 'tang'), route: [p('灵石关', 36.844462, 111.796875), p('临汾', 36.088, 111.516724), p('曲沃', 35.631, 111.474)], troops: 30000 }),
    B('evt_1424', '59', 'qianzhou_lisheng', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_gen_499', from: 'city_qishan', troops: 3000 }),
    B('evt_1425', '59', 'tang_gen_501', 'defender', 'tubo', 'attacker', { enemyGeneralId: 'tubo_gen_500', from: 'city_dunhuang', city: at('city_dunhuang', 'tang', 'tubo'), troops: 20000 }),
    B('evt_1431', '59', 'nanzhao_gen_502', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_gen_503', from: 'city_dali_city', city: at('city_dayan', 'tubo', 'nanzhao'), troops: 30000 }),
    // ── 第 60A 棒 ──
    B('evt_1408', '60A', 'gen_charlemagne', 'attacker', 'old_saxons', 'attacker', { enemyGeneralId: 'old_saxons_shouling', from: 'city_meiyinci', city: at('city_eresburg', 'old_saxons', 'falanji'), troops: 15000 }),
    B('evt_1410', '60A', 'gen_charlemagne', 'attacker', 'lunbadi', 'attacker', { enemyGeneralId: 'lunbadi_desiderius', from: 'city_eresburg', city: at('city_milan', 'lunbadi', 'falanji'), route: [p('日内瓦', 46.2044, 6.1432), p('塞古西奥', 45.14, 7.05), p('都灵', 45.07, 7.69)], troops: 25000, loserTroops: 6250 }),
    B('evt_1412', '60A', 'gen_charlemagne', 'attacker', 'friuli', 'attacker', { enemyGeneralId: 'friuli_gen_504', from: 'city_milan', route: [p('布里克西亚', 45.54, 10.22), p('维罗纳', 45.43, 10.99)], troops: 10000 }),
    B('evt_1420', '60A', 'gen_charlemagne', 'attacker', 'old_saxons', 'attacker', { enemyGeneralId: 'old_saxons_gen_505', from: 'city_venice', route: [p('维罗纳', 45.43, 10.99), p('布雷诺隘', 47, 11.51), p('雷根斯堡', 49.01, 12.09), p('美因茨', 50, 8.27), p('埃雷斯堡', 51.46, 8.85)], troops: 20000 }),
    B('evt_1426', '60A', 'gen_charlemagne', 'attacker', 'veleti', 'attacker', { enemyGeneralId: 'veleti_gen_506', from: 'city_bremen', city: at('city_wolgast', 'meikelunbao', 'meikelunbao'), route: [p('马格德堡', 52.13, 11.61), p('哈弗尔贝格', 52.82, 12.07)], troops: 20000 }),
    B('evt_1428', '60A', 'gen_charlemagne', 'attacker', 'awaer', 'attacker', { enemyGeneralId: 'awaer_shouling', from: 'city_wolgast', city: at('city_kamba', 'awaer', 'falanji'), route: [p('马格德堡', 52.13, 11.61), p('帕绍', 48.57, 13.46), p('洛尔希', 48.22, 14.48)], troops: 30000 }),
    B('evt_1432', '60A', 'falanji_shouling', 'attacker', 'awaer', 'attacker', { enemyGeneralId: 'awaer_shouling', from: 'city_verona', city: at('city_saigede', 'awaer', 'falanji'), route: [p('阿奎莱亚', 45.77, 13.37), p('埃莫纳', 46.05, 14.5), p('塞格德', 46.25, 20.15)], troops: 8000 }),
    B('evt_1437', '60A', 'falanji_gen_508', 'attacker', 'hou_womaya', 'attacker', { enemyGeneralId: 'hou_womaya_gen_509', from: 'city_toulouse', city: at('city_barcelona', 'hou_womaya', 'hou_womaya'), route: [p('纳博讷', 43.18, 3), p('比利牛斯隘', 42.46, 2.86), p('赫罗纳', 41.98, 2.82)], troops: 20000 }),
    B('evt_1441', '60A', 'falanji_gen_510', 'attacker', 'bohemia_duchy', 'attacker', { enemyGeneralId: 'bohemia_duchy_gen_511', from: 'city_yachen', city: at('city_canburg', 'boximiya', 'boximiya'), route: [p('美因茨', 50, 8.27), p('纽伦堡', 49.45, 11.07), p('布拉格', 50.07, 14.43)], troops: 30000 }),
    B('evt_1447', '60A', 'kelite_gen_513', 'defender', 'falanji', 'defender', { enemyGeneralId: 'falanji_gen_512', from: 'city_venice', city: at('city_venice', 'kelite', 'kelite'), troops: 6000 }),
    // ── 第 60B 棒 ──
    B('evt_1446', '60B', 'gen_krum', 'attacker', 'baizanting', 'attacker', { enemyGeneralId: 'baizanting_nikephoros_i', from: 'city_puleisilafu', city: at('city_sofia', 'baizanting', 'baojialiya'), troops: 20000 }),
    B('evt_1449', '60B', 'gen_krum', 'attacker', 'baizanting', 'attacker', { city: at('city_puleisilafu', 'baizanting', 'baojialiya'), enemyGeneralId: 'baizanting_nikephoros_i', from: 'city_puleisilafu', troops: 18500 }),
    B('evt_1452', '60B', 'baojialiya_gen_515', 'defender', 'baizanting', 'attacker', { enemyGeneralId: 'baizanting_gen_514', from: 'city_puleisilafu', route: [p('亚德里安堡', 41.68, 26.56)], troops: 15000 }),
    // ── 第 60C 棒 ──
    B('evt_1454', '60C', 'gurjara_nagabhata_ii', 'attacker', 'boluo', 'attacker', { enemyGeneralId: 'varendra_devapala', from: 'city_patan', city: at('city_qunvcheng', 'boluo', 'gurjara'), route: [p('奇托尔', 24.89, 74.63), p('阿格拉', 27.18, 78.02)], troops: 20000 }),
    // ── 第 61A 棒 ──
    B('evt_1453', '61A', 'tang_gen_516', 'attacker', 'huaixi', 'attacker', { enemyGeneralId: 'bfe_wu_yuanji', from: 'city_xuchang', city: at('city_yancheng2', 'huaixi', 'tang'), troops: 20000 }),
    B('evt_1455', '61A', 'yuan_cj_d_lishuo', 'attacker', 'huaixi', 'attacker', { enemyGeneralId: 'bfe_wu_yuanji', from: 'city_xiangyang', city: at('city_xuanhu', 'huaixi', 'tang'), route: [p('新野', 32.52, 112.36), p('宛城', 32.955682, 112.516479)], troops: 9000 }),
    B('evt_1457', '61A', 'tang_gen_517', 'attacker', 'ziqing', 'attacker', { enemyGeneralId: 'ziqing_gen_518', from: 'city_daming', city: at('city_dongping', 'ziqing', 'tang'), route: [p('聊城', 36.4322, 115.9552)], troops: 20000 }),
    B('evt_1460', '61A', 'tang_gen_520', 'defender', 'chengde', 'attacker', { enemyGeneralId: 'chengde_gen_519', from: 'city_luze', city: at('city_luze', 'tang', 'chengde'), troops: 20000 }),
    B('evt_1467', '61A', 'tang_gen_521', 'attacker', 'henghai', 'attacker', { enemyGeneralId: 'tang_litongjie', from: 'city_liaocheng', city: at('city_qingchi', 'henghai', 'tang'), route: [p('平原城', 37.16, 116.43), p('蓨城', 37.68, 116.27)], troops: 30000 }),
    B('evt_1477', '61A', 'xiajiasi_are', 'attacker', 'huihu', 'attacker', { enemyGeneralId: 'huihu_wusa', from: 'city_wubusabo', city: at('city_woluduocheng', 'huihu', 'keerkezi'), route: [p('青岭牙帐', 47.698601, 102.631531)], troops: 30000 }),
    B('evt_1480', '61A', 'tang_gen_522', 'attacker', 'wujie_huihu', 'attacker', { enemyGeneralId: 'wujie_huihu_gen_523', from: 'city_datong', route: [p('善无', 39.998214, 112.420349), p('盛乐', 40.38, 111.82), p('归化城', 40.84, 111.68), p('牛川', 40.95, 112.4)], troops: 3000 }),
    B('evt_1481', '61A', 'tang_gen_522', 'attacker', 'zhao_yi', 'attacker', { enemyGeneralId: 'zhao_yi_gen_524', from: 'city_guihua', city: at('city_shangdang', 'zhao_yi', 'tang'), route: [p('晋阳', 37.87, 112.55), p('临汾', 36.088, 111.516724)], troops: 7000 }),
    // ── 第 61B 棒 ──
    B('evt_1479', '61B', 'tubo_gen_525', 'defender', 'luomen_tubo', 'defender', { enemyGeneralId: 'duomi_lunkongre', from: 'city_qingtang', troops: 30000 }),
    B('evt_1485', '61B', 'shazhou_zhangyichao', 'attacker', 'luomen_tubo', 'attacker', { enemyGeneralId: 'luomen_tubo_gen_526', from: 'city_dunhuang', city: at('city_dunhuang', 'tubo', 'guiyi'), troops: 8000 }),
    B('evt_1486', '61B', 'tang_gen_527', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_shouling_2', from: 'city_binzhou2', city: at('city_xiaoguan', 'tubo', 'tang'), route: [p('安定', 35.327451, 107.358398)], troops: 20000 }),
    B('evt_1487', '61B', 'shazhou_zhangyichao', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_shouling_2', from: 'city_dunhuang', city: at('city_hamiwei', 'tubo', 'guiyi'), route: [p('晋昌', 40.5346, 95.820007), p('五峰燧', 41.611382, 95.267944)], troops: 8000 }),
    B('evt_1494', '61B', 'tang_gen_528', 'defender', 'luomen_tubo', 'defender', { enemyGeneralId: 'duomi_lunkongre', from: 'city_anding', route: [p('萧关', 35.657289, 106.32019), p('汧源', 34.89, 106.86), p('陇城', 35.03, 105.91), p('天水', 34.58, 105.73)], troops: 6000 }),
    B('evt_1498', '61B', 'shazhou_zhangyichao', 'attacker', 'tubo', 'attacker', { enemyGeneralId: 'tubo_shouling_2', from: 'city_dunhuang', city: at('city_wuwei', 'tubo', 'guiyi'), route: [p('晋昌', 40.5346, 95.820007), p('张掖', 38.93, 100.45)], troops: 7000 }),
    // ── 第 62A 棒 ──
    B('evt_1492', '62A', 'baizanting_peiteluonasi', 'attacker', 'paulicians', 'attacker', { enemyGeneralId: 'paulicians_gen_529', from: 'city_yifusuo', city: at('city_tephrike', 'paulicians', 'paulicians'), route: [p('斯法尔德', 38.48, 28.03), p('伊科尼乌姆', 37.8744, 32.4931), p('锡瓦斯', 39.75, 37.02)], troops: 20000 }),
    B('evt_1500', '62A', 'baizanting_peiteluonasi', 'attacker', 'malatya', 'attacker', { enemyGeneralId: 'malatya_gen_530', from: 'city_tephrike', route: [p('锡瓦斯', 39.75, 37.02)], troops: 30000, loserTroops: 17500 }),
    // ── 第 62B 棒 ──
    B('evt_1501', '62B', 'danmai_gen_531', 'attacker', 'east_anglia', 'attacker', { enemyGeneralId: 'east_anglia_gen_532', from: 'city_gebenhagen', route: [p('里伯', 55.33, 8.76), p('海牙', 52.07, 4.3), p('伊普斯维奇', 52.06, 1.16)], troops: 2500 }),
    B('evt_1504', '62B', 'danmai_gen_531', 'attacker', 'northumbria', 'attacker', { enemyGeneralId: 'northumbria_gen_533', from: 'city_norwich', city: at('city_york', 'weijing_york', 'weijing_york'), route: [p('斯坦福', 52.65, -0.48), p('林肯', 53.23, -0.54)], troops: 6000 }),
    B('evt_1508', '62B', 'danmai_gen_534', 'defender', 'wessex', 'attacker', { enemyGeneralId: 'gen_alfred_great', from: 'city_oxford', troops: 5000 }),
    B('evt_1516', '62B', 'gen_alfred_great', 'attacker', 'danmai', 'attacker', { enemyGeneralId: 'danmai_guthrum', from: 'city_winchester', troops: 4000 }),
    B('evt_1519', '62B', 'falanji_shouling_2', 'attacker', 'danmai', 'attacker', { enemyGeneralId: 'danmai_gen_536', from: 'city_bali', route: [p('亚眠', 49.89, 2.3)], troops: 10000 }),
    // ── 第 63A 棒 ──
    B('evt_1518', '63A', 'huangwang_huangchao', 'attacker', 'tang', 'attacker', { enemyGeneralId: 'tang_qikerang', from: 'city_luoyang', city: at('city_tongguan', 'tang', 'huangwang'), route: [p('渑池', 34.76, 111.76), p('函谷关', 34.615131, 110.915222)], troops: 30000, loserTroops: 12800 }),
    B('evt_1521', '63A', 'shatuo_likeyong', 'attacker', 'huangwang', 'attacker', { enemyGeneralId: 'huangwang_huangchao', from: 'city_taiyuan', route: [p('曲沃', 35.631, 111.474), p('潼关', 34.54, 110.29), p('长宁', 35.0032, 109.9319)], troops: 30000 }),
    B('evt_1522', '63A', 'shatuo_likeyong', 'attacker', 'huangwang', 'attacker', { enemyGeneralId: 'huangwang_huangchao', from: 'city_changan', route: [p('潼关', 34.54, 110.29), p('洛阳', 34.62, 112.45), p('许昌', 34.02, 113.85), p('开封', 34.8, 114.31)], troops: 30000 }),
    B('evt_1523', '63A', 'shatuo_likeyong', 'defender', 'hou_liang', 'defender', { enemyGeneralId: 'dang_d_zhuwen', from: 'city_bianliang', city: at('city_bianliang', 'hou_liang', 'hou_liang'), troops: 1000 }),
    B('evt_1529', '63A', 'shatuo_likeyong', 'attacker', 'tang', 'attacker', { enemyGeneralId: 'tang_gen_537', from: 'city_bianliang', city: at('city_lingshiguan', 'tang', 'shatuo'), troops: 8000 }),
    B('evt_1533', '63A', 'shatuo_likeyong', 'attacker', 'lulong', 'attacker', { enemyGeneralId: 'lulong_gen_538', from: 'city_lingshiguan', city: at('city_beijing', 'you', 'you'), route: [p('晋阳', 37.87, 112.55), p('雁门关', 39.19, 112.87), p('飞狐', 39.3487, 114.6986), p('范阳', 39.48, 115.98)], troops: 20000 }),
    B('evt_1536', '63A', 'yang_zhou_yangxingmi', 'attacker', 'hou_liang', 'attacker', { enemyGeneralId: 'dang_d_pangshigu', from: 'city_yangzhou', troops: 30000 }),
    B('evt_1537', '63A', 'cangzhou_liurengong', 'attacker', 'yichang', 'attacker', { enemyGeneralId: 'yichang_gen_539', from: 'city_beijing', city: at('city_qingchi', 'yichang', 'you'), troops: 20000 }),
    B('evt_1540', '63A', 'shatuo_likeyong', 'defender', 'hou_liang', 'defender', { enemyGeneralId: 'hou_liang_gen_540', from: 'city_taiyuan', city: at('city_taiyuan', 'shatuo', 'shatuo'), troops: 20000 }),
    B('evt_1541', '63A', 'dang_d_zhuwen', 'attacker', 'tang', 'attacker', { enemyGeneralId: 'yaozhou_limaozhen', from: 'city_changan', city: at('city_qishan', 'qi_li', 'qi_li'), route: [p('奉天', 34.53, 108.24)], troops: 30000 }),
    B('evt_1542', '63A', 'dang_d_zhuwen', 'attacker', 'tang', 'attacker', { enemyGeneralId: 'lai_wangshifan', from: 'city_qishan', city: at('city_linzi', 'pinglu_wang', 'hou_liang'), route: [p('长安', 34.27, 108.93), p('洛阳', 34.62, 112.45), p('开封', 34.8, 114.31), p('历下', 36.67, 117)], troops: 30000 }),
    // ── 第 63B 棒 ──
    B('evt_1545', '63B', 'dang_d_zhuwen', 'attacker', 'tang', 'defender', { enemyGeneralId: 'cangzhou_liurengong', from: 'city_linzi', city: at('city_qingchi', 'you', 'you'), route: [p('乐安', 37.501018, 117.518005)], troops: 30000 }),
    B('evt_1548', '63B', 'yingzhou_d2_licunxu', 'attacker', 'hou_liang', 'attacker', { enemyGeneralId: 'hou_liang_gen_541', from: 'city_taiyuan', city: at('city_shangdang', 'shatuo', 'shatuo'), route: [p('铜鞮', 36.7741, 112.6675)], troops: 20000 }),
    B('evt_1549', '63B', 'hou_liang_liuzhijun', 'attacker', 'tang', 'attacker', { enemyGeneralId: 'yaozhou_limaozhen', from: 'city_shayuan', route: [p('金锁关', 35.19, 109.11), p('真宁', 35.5, 107.94)], troops: 20000 }),
    B('evt_1551', '63B', 'liang_d_wangjingren', 'defender', 'shatuo', 'attacker', { enemyGeneralId: 'yingzhou_d2_licunxu', from: 'city_bianliang', route: [p('魏州', 36.51, 115.3)], troops: 20000 }),
    B('evt_1552', '63B', 'shatuo_gen_542', 'attacker', 'hou_liang', 'attacker', { enemyGeneralId: 'dang_d_zhuwen', from: 'city_zhending', troops: 1000 }),
    B('evt_1553', '63B', 'yingzhou_d2_licunxu', 'attacker', 'tang', 'attacker', { enemyGeneralId: 'cangzhou_liurengong', from: 'city_taiyuan', city: at('city_beijing', 'jieyan', 'shatuo'), route: [p('雁门关', 39.19, 112.87), p('飞狐', 39.3487, 114.6986), p('范阳', 39.48, 115.98)], troops: 30000 }),
    B('evt_1556', '63B', 'yingzhou_d2_licunxu', 'attacker', 'hou_liang', 'attacker', { enemyGeneralId: 'hou_liang_gen_543', from: 'city_beijing', route: [p('中山', 38.4708, 115.0626), p('真定', 38.130241, 114.590149), p('邯郸', 36.61, 114.49)], troops: 20000 }),
    B('evt_1558', '63B', 'yingzhou_d2_licunxu', 'attacker', 'hou_liang', 'attacker', { enemyGeneralId: 'hou_liang_gen_544', from: 'city_daming', route: [p('聊城', 36.4322, 115.9552)], troops: 30000 }),
    B('evt_1561', '63B', 'yingzhou_d2_licunxu', 'attacker', 'liao_d', 'attacker', { enemyGeneralId: 'liao_d_yelvabaoji', from: 'city_puyang', route: [p('大名', 36.5138, 115.3043), p('邯郸', 36.61, 114.49), p('真定', 38.130241, 114.590149)], troops: 5000 }),
    B('evt_1563', '63B', 'yingzhou_d2_licunxu', 'attacker', 'hou_liang', 'attacker', { enemyGeneralId: 'dizhou_wangyanzhang', from: 'city_zhongshan', city: at('city_qufu', 'hou_liang', 'shatuo'), route: [p('真定', 38.130241, 114.590149), p('大名', 36.5138, 115.3043), p('东平', 35.92, 116.3)], troops: 20000 }),
    // ── 第 64 棒 ──
    B('evt_1564', '64', 'liao_d_yelvabaoji', 'attacker', 'zubu', 'attacker', { enemyGeneralId: 'zubu_shouling', from: 'city_linhuang', route: [p('应昌', 43.385052, 116.82312), p('武川镇', 41.2661, 111.1322), p('库伦', 47.92, 106.84)], troops: 20000 }),
    B('evt_1566', '64', 'liao_d_yelvabaoji', 'attacker', 'bohai', 'attacker', { enemyGeneralId: 'bohai_dayinzhuan', from: 'city_linhuang', city: at('city_ningan', 'bohai', 'liao_d'), route: [p('黄龙府', 44.4278, 125.1758)], troops: 20000 }),
    B('evt_1568', '64', 'liao_d_gen_546', 'defender', 'hou_tang', 'attacker', { enemyGeneralId: 'hou_tang_gen_545', from: 'city_linhuang', route: [p('古北口', 40.69, 117.16), p('北京', 39.9, 116.41), p('倒马关', 38.861098, 114.768677)], troops: 20000 }),
    B('evt_1569', '64', 'hou_tang_gen_545', 'attacker', 'yiwu_jun', 'attacker', { enemyGeneralId: 'yiwu_jun_gen_547', from: 'city_zhending', city: at('city_zhongshan', 'yiwu_jun', 'shatuo'), troops: 20000 }),
    // ── 第 65A 棒 ──
    B('evt_1573', '65A', 'wende_gen_27', 'attacker', 'mazhaer', 'attacker', { enemyGeneralId: 'bfe_bulcsu', from: 'city_magedebao', troops: 15000 }),
    B('evt_1596', '65A', 'gen_otto_great', 'defender', 'mazhaer', 'defender', { enemyGeneralId: 'bfe_bulcsu', from: 'city_magedebao', route: [p('维尔茨堡', 49.79, 9.95), p('纽伦堡', 49.45, 11.07)], troops: 8000 }),
    // ── 第 65B 棒 ──
    B('evt_1576', '65B', 'dai_d_shijingtang', 'attacker', 'hou_tang', 'attacker', { enemyGeneralId: 'hou_tang_gen_548', from: 'city_taiyuan', city: at('city_taiyuan', 'hou_jin', 'hou_jin'), troops: 30000 }),
    B('evt_1583', '65B', 'hou_jin_gen_549', 'attacker', 'chengde', 'attacker', { enemyGeneralId: 'chengde_gen_550', from: 'city_bianliang', city: at('city_zhending', 'chengde', 'hou_jin'), route: [p('朝歌', 35.6, 114.18), p('大名', 36.5138, 115.3043), p('巨鹿', 37.22, 115.04)], troops: 20000 }),
    B('evt_1585', '65B', 'hou_jin_gen_551', 'defender', 'liao_d', 'defender', { enemyGeneralId: 'liao_d_gen_28', from: 'city_bianliang', troops: 20000 }),
    B('evt_1586', '65B', 'hou_jin_gen_29', 'defender', 'liao_d', 'defender', { enemyGeneralId: 'liao_d_gen_28', from: 'city_bianliang', route: [p('澶州', 35.76, 115.03), p('定州', 38.51, 114.99)], troops: 20000 }),
    B('evt_1587', '65B', 'hou_jin_gen_549', 'defender', 'liao_d', 'attacker', { enemyGeneralId: 'liao_d_gen_28', from: 'city_bianliang', route: [p('澶州', 35.76, 115.03)], troops: 20000 }),
    // ── 第 66 棒 ──
    B('evt_1590', '66', 'hou_zhou_guowei', 'attacker', 'hou_han', 'attacker', { enemyGeneralId: 'houhan_lishouzhen', from: 'city_bianliang', city: at('city_tongguan', 'lishouzhen_jun', 'hou_han'), route: [p('洛阳', 34.62, 112.45), p('函谷关', 34.615131, 110.915222), p('潼关', 34.54, 110.29)], troops: 20000 }),
    B('evt_1591', '66', 'hou_zhou_guowei', 'attacker', 'hou_han', 'attacker', { enemyGeneralId: 'hou_han_gen_552', from: 'city_tongguan', route: [p('洛阳', 34.62, 112.45), p('虎牢关', 34.81, 113.17)], troops: 20000 }),
    B('evt_1593', '66', 'hou_zhou_guowei', 'attacker', 'hou_han', 'attacker', { enemyGeneralId: 'hou_han_gen_553', from: 'city_bianliang', city: at('city_qufu', 'hou_han', 'hou_zhou'), route: [p('定陶', 35.200716, 115.471802), p('巨野', 35.39, 116.09)], troops: 20000 }),
    B('evt_1595', '66', 'chanzhou_chairong', 'defender', 'hou_han', 'defender', { enemyGeneralId: 'xin_liuchong', from: 'city_bianliang', route: [p('虎牢关', 34.81, 113.17), p('天井关', 35.27, 112.93)], troops: 20000 }),
    B('evt_1597', '66', 'song_zhaokuangyin', 'attacker', 'nantang', 'attacker', { enemyGeneralId: 'chuzhou_d_huangfuhui', from: 'city_shouxian', city: at('city_qingliuguan', 'nantang', 'hou_zhou'), route: [p('钟离', 32.92, 117.38), p('定远', 32.53, 117.68)], troops: 3000 }),
    B('evt_1598', '66', 'chanzhou_chairong', 'attacker', 'nantang', 'attacker', { enemyGeneralId: 'bfe_liurenshan', from: 'city_bianliang', city: at('city_shouxian', 'nantang', 'hou_zhou'), route: [p('雍丘', 34.55, 114.78), p('宛丘', 33.63, 114.7), p('寝丘', 33.25, 115.05), p('顺昌', 32.9, 115.81)], troops: 20000 }),
    B('evt_1599', '66', 'chanzhou_chairong', 'attacker', 'nantang', 'attacker', { enemyGeneralId: 'nantang_gen_554', from: 'city_shouxian', city: at('city_yangzhou', 'nantang', 'hou_zhou'), route: [p('钟离', 32.92, 117.38), p('盱眙', 33.011, 118.497), p('三阿', 33.05, 119.17)], troops: 20000 }),
    B('evt_1601', '66', 'song_zhaokuangyin', 'attacker', 'zhao_yi', 'attacker', { enemyGeneralId: 'zhao_yi_gen_555', from: 'city_bianliang', city: at('city_tianjinguan', 'zhao_yi', 'song'), route: [p('虎牢关', 34.81, 113.17), p('获嘉', 35.26, 113.66)], troops: 20000 }),
    B('evt_1604', '66', 'song_gen_556', 'attacker', 'wuping', 'attacker', { enemyGeneralId: 'wuping_gen_557', from: 'city_bianliang', city: at('city_wuling', 'machu', 'song'), route: [p('许昌', 34.02, 113.85), p('襄阳', 32.01, 112.12), p('江陵', 30.35, 112.18)], troops: 20000 }),
    B('evt_1605', '66', 'song_gen_558', 'attacker', 'hou_shu', 'attacker', { enemyGeneralId: 'hou_shu_gen_559', from: 'city_ying', city: at('city_baidicheng2', 'hou_shu', 'song'), route: [p('夷陵', 30.7, 111.28), p('归州', 30.98, 110.75)], troops: 20000 }),
    B('evt_1606', '66', 'song_gen_560', 'attacker', 'hou_shu', 'attacker', { enemyGeneralId: 'hou_shu_gen_561', from: 'city_changan', city: at('city_jianmenguan', 'hou_shu', 'song'), route: [p('大散关', 34.28, 106.95), p('南郑', 33.07, 107.02)], troops: 30000, loserTroops: 25000 }),
    B('evt_1608', '66', 'song_gen_562', 'attacker', 'xingguo_jun', 'attacker', { enemyGeneralId: 'xingguo_jun_gen_563', from: 'city_jianmenguan', city: at('city_chengdu', 'song', 'song'), route: [p('涪城', 31.482545, 104.718933), p('鹿头关', 31.32549, 104.172363)], troops: 20000 }),
    // ── 第 66B 棒 ──
    B('evt_1614', '66B', 'duonaobaojia_tzimiskes', 'attacker', 'luosi', 'attacker', { enemyGeneralId: 'xiadunhe_sviatoslav', from: 'city_junshitandingbao', city: at('city_delusitaer', 'luosi', 'baizanting'), route: [p('埃迪尔内', 41.6781, 26.5591), p('普雷斯拉夫', 43.142315, 26.813148)], troops: 29000 }),
    // ── 第 67 棒 ──
    B('evt_1613', '67', 'song_gen_564', 'attacker', 'nanhan', 'attacker', { enemyGeneralId: 'nanhan_gen_565', from: 'city_lingqu', city: at('city_panyu', 'nanhan', 'song'), route: [p('临贺', 24.4, 111.55), p('湟溪关', 24.16, 113.38), p('清远', 23.68, 113.06)], troops: 20000 }),
    B('evt_1617', '67', 'song_gen_562', 'attacker', 'nantang', 'attacker', { enemyGeneralId: 'nantang_gen_566', from: 'city_ying', route: [p('武昌', 30.53, 114.32), p('柴桑', 29.6802, 115.9964), p('皖口', 30.51, 117.04)], troops: 30000, loserTroops: 20000 }),
    B('evt_1618', '67', 'song_gen_562', 'attacker', 'nantang', 'attacker', { enemyGeneralId: 'nantang_gen_567', from: 'city_jiuzi', city: at('city_nanjing', 'nantang', 'song'), route: [], troops: 30000 }),
    B('evt_1622', '67', 'song_zhaoguangyi', 'attacker', 'hou_han', 'attacker', { enemyGeneralId: 'hou_han_gen_568', from: 'city_bianliang', city: at('city_taiyuan', 'hou_han', 'song'), route: [p('天井关', 35.27, 112.93), p('长子', 36.148974, 113.008118)], troops: 20000 }),
    B('evt_1623', '67', 'song_zhaoguangyi', 'attacker', 'liao_d', 'defender', { enemyGeneralId: 'yel_yelvxiuge', from: 'city_taiyuan', city: at('city_beijing', 'liao_d', 'liao_d'), route: [p('井陉关', 38.02, 114), p('真定', 38.130241, 114.590149), p('保定', 38.87, 115.48)], troops: 30000 }),
    B('evt_1624', '67', 'heng1_yangye', 'defender', 'liao_d', 'defender', { enemyGeneralId: 'liao_d_xiaoduli', from: 'city_yanmenguan', city: at('city_yanmenguan', 'song', 'song'), troops: 5000 }),
    B('evt_1628', '67', 'song_gen_569', 'attacker', 'dangxiang', 'attacker', { enemyGeneralId: 'xiazhou_lijiqian', from: 'city_fushi', route: [p('保安军', 36.82, 108.77), p('靖边堡', 37.5685, 108.8608)], troops: 3000 }),
    B('evt_1630', '67', 'song_gen_562', 'attacker', 'liao_d', 'defender', { enemyGeneralId: 'yel_yelvxiuge', from: 'city_baoding', route: [], troops: 20000 }),
    B('evt_1631', '67', 'bfe_xiaotalin', 'attacker', 'song', 'attacker', { city: at('city_ningwuguan', 'song', 'liao_d'), enemyGeneralId: 'heng1_yangye', from: 'city_datong', troops: 30000 }),
    B('evt_1632', '67', 'yel_yelvxiuge', 'attacker', 'song', 'defender', { enemyGeneralId: 'song_lijilong', from: 'city_beijing', troops: 20000 }),
    // ── 第 68 棒 ──
    B('evt_1637', '68', 'goryeo_gen_571', 'defender', 'liao_d', 'defender', { enemyGeneralId: 'liao_d_gen_570', from: 'city_xicheng', city: at('city_xicheng', 'goryeo', 'goryeo'), troops: 8000 }),
    B('evt_1639', '68', 'zhe_d_zheyuqing', 'defender', 'liao_d', 'defender', { city: at('city_fuzhou_fugu', 'song', 'song'), enemyGeneralId: 'liao_d_handewei', from: 'city_fuzhou_fugu', troops: 20000 }),
    B('evt_1643', '68', 'changshan_yangyanzhao', 'defender', 'liao_d', 'defender', { enemyGeneralId: 'bfe_cb_liao_d_1', from: 'city_baoding', city: at('city_baoding', 'song', 'song'), troops: 3000 }),
    B('evt_1646', '68', 'song_peiji', 'defender', 'dangxiang', 'attacker', { enemyGeneralId: 'xiazhou_lijiqian', from: 'city_lingzhou', city: at('city_lingzhou', 'song', 'dangxiang'), troops: 30000 }),
    B('evt_1647', '68', 'liugubu_gen_572', 'defender', 'dangxiang', 'defender', { enemyGeneralId: 'xiazhou_lijiqian', from: 'city_qingtang', city: at('city_wuwei', 'liugubu', 'liugubu'), route: [p('浩门', 37.464, 101.4258)], troops: 30000 }),
    B('evt_1648', '68', 'song_lijilong', 'defender', 'liao_d', 'defender', { enemyGeneralId: 'bfe_xiaotalin', from: 'city_puyang', city: at('city_puyang', 'song', 'song'), troops: 20000 }),
    B('evt_1654', '68', 'liao_d_gen_31', 'attacker', 'goryeo', 'attacker', { enemyGeneralId: 'goryeo_gen_573', from: 'city_liaoyang', route: [p('乌骨城', 40.7685, 123.9395), p('龙湾', 40.1967, 124.5306)], troops: 30000 }),
    B('evt_1662', '68', 'liao_d_xiaopaiya', 'attacker', 'goryeo', 'defender', { city: at('city_longwan', 'goryeo', 'goryeo'), enemyGeneralId: 'goryeo_jianghanzan', from: 'city_liaoyang', route: [p('乌骨城', 40.7685, 123.9395)], troops: 12000 }),
    B('evt_1663', '68', 'goryeo_jianghanzan', 'defender', 'liao_d', 'defender', { enemyGeneralId: 'liao_d_xiaopaiya', from: 'city_kaesong', route: [p('西京', 39.02, 125.76)], troops: 30000 }),
    // ── 第 68B 棒 ──
    B('evt_1669', '68B', 'zhuluo_lajindela', 'attacker', 'sanfoqi', 'attacker', { enemyGeneralId: 'gen_sangrama_vijayottungavarman', from: 'city_tanjiawuer', route: [p('纳加帕蒂南', 10.77, 79.84), p('吉打', 5.71, 100.43), p('马六甲', 2.19, 102.25)], troops: 12000 }),
    // ── 第 68 棒（续） ──
    B('evt_1672', '68', 'dangxiang_liyuanhao', 'attacker', 'ganzhou_huihu', 'attacker', { enemyGeneralId: 'ganzhou_huihu_gen_574', from: 'city_xingqingfu2', city: at('city_zhangye', 'ganzhou_huihu', 'dangxiang'), route: [p('凉州', 37.93, 102.64)], troops: 20000 }),
    // ── 第 69 棒 ──
    B('evt_1683', '69', 'zhai_han_diqing', 'defender', 'dangxiang', 'defender', { enemyGeneralId: 'dangxiang_liyuanhao', from: 'city_fushi', city: at('city_baoanjun', 'song', 'song'), relief: true, troops: 5000 }),
    B('evt_1684', '69', 'bfe_liuping', 'defender', 'dangxiang', 'attacker', { enemyGeneralId: 'dangxiang_liyuanhao', from: 'city_fushi', troops: 30000, loserTroops: 10000 }),
    B('evt_1686', '69', 'yeli_yeliwangrong', 'attacker', 'song', 'attacker', { enemyGeneralId: 'song_renfu', from: 'city_keyimen', route: [p('静塞', 37.448637, 106.6745), p('海原', 36.45, 105.75)], troops: 30000, loserTroops: 18000 }),
    B('evt_1687', '69', 'dangxiang_liyuanhao', 'attacker', 'song', 'attacker', { enemyGeneralId: 'song_gen_575', from: 'city_xingqingfu2', route: [p('静塞', 37.448637, 106.6745), p('海原', 36.45, 105.75)], troops: 30000, loserTroops: 10000 }),
    B('evt_1688', '69', 'dangxiang_liyuanhao', 'attacker', 'song', 'defender', { city: at('city_xiaoguan', 'song', 'song'), enemyGeneralId: 'song_gen_576', from: 'city_xiaoguan', troops: 5000 }),
    B('evt_1690', '69', 'dangxiang_liyuanhao', 'defender', 'liao_d', 'defender', { enemyGeneralId: 'liao_d_gen_577', from: 'city_xiaoguan', route: [p('统万城', 38.024286, 109.14917), p('榆林', 38.3567, 109.7644)], troops: 20000 }),
    B('evt_1695', '69', 'liao_d_gen_578', 'attacker', 'dangxiang', 'attacker', { enemyGeneralId: 'dangxiang_gen_579', from: 'city_datong', route: [p('丰州', 40.84, 111.68)], troops: 20000 }),
    // ── 第 70 棒 ──
    // 邕州→晋兴；昆仑关战场在宾州 50km 内→挂宾州；两 cityId，两场都留
    B('evt_1698', '70', 'nong2_nongzhigao', 'attacker', 'song', 'attacker', { enemyGeneralId: 'bfe_chengong', from: 'city_guangyuan', city: at('city_yongzhou', 'song', 'nongzhigao'), troops: 5000 }),
    B('evt_1699', '70', 'nong2_nongzhigao', 'defender', 'song', 'attacker', { enemyGeneralId: 'zhai_han_diqing', from: 'city_yongzhou', city: at('city_binzhou_gx', 'nongzhigao', 'song'), troops: 30000 }),
    // ── 第 71A 棒 ──
    B('evt_1682', '71A', 'wugu_d_tugelile', 'attacker', 'jiazini', 'attacker', { enemyGeneralId: 'jiazini_gen_580', from: 'city_nishabuer', city: at('city_salahesi', 'jiazini', 'seljuq'), route: [p('图斯', 36.45, 59.57)], troops: 13500 }),
    B('evt_1685', '71A', 'wugu_d_tugelile', 'attacker', 'jiazini', 'attacker', { enemyGeneralId: 'jiazini_masud', from: 'city_salahesi', troops: 16000 }),
    B('evt_1696', '71A', 'wugu_d_tugelile', 'attacker', 'kakuyids', 'attacker', { enemyGeneralId: 'kakuyids_gen_581', from: 'city_merv', city: at('city_yisifahan', 'kakuyids', 'kakuyids'), route: [p('尼沙布尔', 36.2133, 58.7958), p('达姆甘', 36.17, 54.35), p('雷伊', 35.6, 51.44)], troops: 20000 }),
    B('evt_1705', '71A', 'basasiri_jun_gen_582', 'attacker', 'abasi', 'attacker', { enemyGeneralId: 'abasi_gen_583', from: 'city_rahba', city: at('city_bageda', 'abasi', 'basasiri_jun'), route: [p('阿纳特', 34.47, 41.96), p('希特', 33.64, 42.83), p('安巴尔', 33.36, 43.72)], troops: 1000 }),
    B('evt_1706', '71A', 'kumisi_aerpu', 'attacker', 'yinaer_jun', 'attacker', { enemyGeneralId: 'yinaer_jun_gen_584', from: 'city_nishabuer', route: [p('达姆甘', 36.17, 54.35), p('里海门', 35.25, 52.34)], troops: 20000 }),
    // ── 第 71B 棒 ──
    B('evt_1700', '71B', 'gen_robert_guiscard', 'attacker', 'jiaohuangguo', 'attacker', { enemyGeneralId: 'luoma_diguo_leo_ix', from: 'city_meierfei', route: [p('特罗亚', 41.3769, 15.4636)], troops: 3500 }),
    B('evt_1707', '71B', 'gen_robert_guiscard', 'attacker', 'baizanting', 'attacker', { enemyGeneralId: 'baizanting_shouling', from: 'city_meierfei', city: at('city_messina', 'baizanting', 'xixiliwangguo'), route: [p('科森扎', 39.3, 16.25), p('米莱托', 38.61, 16.06)], troops: 5000 }),
    B('evt_1708', '71B', 'gen_roger_i', 'attacker', 'kalbids', 'attacker', { enemyGeneralId: 'kalbids_ibnhawwas', from: 'city_meierfei', city: at('city_messina', 'kalbids', 'xixiliwangguo'), route: [], troops: 1000 }),
    B('evt_1710', '71B', 'gen_roger_i', 'defender', 'zirids', 'defender', { enemyGeneralId: 'zirids_gen_585', from: 'city_messina', route: [p('卡塔纳', 37.5, 15.09)], troops: 1000 }),
    // ── 第 71C 棒 ──
    B('evt_1693', '71C', 'gaolu_conqueror', 'attacker', 'brionne', 'attacker', { enemyGeneralId: 'brionne_gen_586', from: 'city_rouen', route: [p('阿夫勒尔', 49.51, 0.2)], troops: 10000 }),
    B('evt_1703', '71C', 'gwynedd_gen_587', 'attacker', 'yinggelan', 'attacker', { enemyGeneralId: 'yinggelan_gen_588', from: 'city_buyiersi', city: at('city_geluosite', 'yinggelan', 'yinggelan'), troops: 4000 }),
    B('evt_1709', '71C', 'nuowei_hardrada', 'attacker', 'danmai', 'attacker', { enemyGeneralId: 'danmai_gen_589', from: 'city_boergong', route: [p('奥斯陆', 59.91, 10.75), p('哥德堡', 57.7, 11.97)], troops: 12000 }),
    B('evt_1713', '71C', 'gaolu_conqueror', 'attacker', 'yinggelan', 'attacker', { enemyGeneralId: 'bfe_harold_godwinson', from: 'city_saint_valery', route: [p('佩文西', 50.82, 0.28)], troops: 9500, loserTroops: 9000 }),
    B('evt_1716', '71C', 'gaolu_conqueror', 'attacker', 'yinggelan', 'attacker', { enemyGeneralId: 'yinggelan_gen_590', from: 'city_lundun', city: at('city_york', 'northumbria', 'yinggelan'), route: [p('斯坦福', 52.65, -0.48), p('林肯', 53.23, -0.54)], troops: 10000 }),
    // ── 第 72A 棒 ──
    B('evt_1711', '72A', 'kumisi_aerpu', 'attacker', 'baizanting', 'attacker', { enemyGeneralId: 'baizanting_shouling', from: 'city_leiyi', city: at('city_ani', 'baizanting', 'seljuq'), route: [p('加兹温', 36.27, 50), p('大不里士', 38.08, 46.29), p('纳希切万', 39.21, 45.41)], troops: 20000 }),
    B('evt_1717', '72A', 'seljuq_gen_592', 'attacker', 'baizanting', 'attacker', { enemyGeneralId: 'baizanting_gen_593', from: 'city_tushpa', route: [p('阿赫拉特', 38.75, 42.49), p('埃尔津詹', 39.75, 39.49)], troops: 8000 }),
    B('evt_1718', '72A', 'kumisi_aerpu', 'defender', 'baizanting', 'defender', { enemyGeneralId: 'baizanting_gen_594', from: 'city_alepo', route: [p('埃德萨', 37.15, 38.7825), p('阿米达', 37.91, 40.23), p('阿赫拉特', 38.75, 42.49)], troops: 25000 }),
    // ── 第 72B 棒 ──
    B('evt_1719', '72B', 'didao_wangshao', 'attacker', 'gusiluo', 'attacker', { enemyGeneralId: 'gusiluo_gen_595', from: 'city_qishan', route: [p('汧源', 34.89, 106.86), p('陇城', 35.03, 105.91), p('天水', 34.58, 105.73)], troops: 10000 }),
    B('evt_1720', '72B', 'didao_wangshao', 'attacker', 'gusiluo', 'attacker', { enemyGeneralId: 'tubo_muzheng', from: 'city_longxi', city: at('city_fuhan', 'gusiluo', 'song'), route: [p('狄道', 35.37, 103.86)], troops: 15000 }),
    B('evt_1721', '72B', 'didao_wangshao', 'defender', 'gusiluo', 'defender', { enemyGeneralId: 'tubo_muzheng', from: 'city_fuhan', troops: 20000 }),
    // ── 第 73A 棒 ──
    B('evt_1728', '73A', 'song_gen_32', 'attacker', 'dangxiang', 'defender', { enemyGeneralId: 'dangxiang_gen_596', from: 'city_fangqu', city: at('city_lingzhou', 'dangxiang', 'dangxiang'), route: [p('静塞', 37.448637, 106.6745)], troops: 20000 }),
    B('evt_1730', '73A', 'dangxiang_gen_597', 'attacker', 'song', 'attacker', { enemyGeneralId: 'song_gen_598', from: 'city_xingqingfu2', city: at('city_yinzhou', 'song', 'dangxiang'), route: [p('夏州', 38.02, 109.15)], troops: 30000 }),
    B('evt_1752', '73A', 'song_gen_33', 'attacker', 'gusiluo', 'attacker', { enemyGeneralId: 'gusiluo_gen_599', from: 'city_fuhan', city: at('city_ledou', 'gusiluo', 'song'), route: [p('皋兰', 36.062422, 103.765869), p('允吾', 36.301845, 102.897949)], troops: 30000 }),
    B('evt_1769', '73A', 'dangxiang_gen_601', 'defender', 'song', 'defender', { enemyGeneralId: 'song_gen_600', from: 'city_xingqingfu2', route: [p('凉州', 37.93, 102.64)], troops: 10000 }),
    // ── 第 73B 棒 ──
    B('evt_1756', '73B', 'woju_yinguan', 'attacker', 'dajin', 'attacker', { enemyGeneralId: 'dajin_gen_602', from: 'city_kaesong', city: at('city_hamhung', 'dajin', 'goryeo'), route: [p('定州关', 39.55, 127.38)], troops: 30000 }),
    B('evt_1764', '73B', 'dajin_wanyanaguda', 'attacker', 'liao_d', 'attacker', { enemyGeneralId: 'liao_d_gen_603', from: 'city_huining', route: [p('辽宾州', 44.85, 125.75)], troops: 1200 }),
    B('evt_1765', '73B', 'dajin_wanyanaguda', 'attacker', 'liao_d', 'attacker', { enemyGeneralId: 'liao_d_tianzuodi', from: 'city_boduo', route: [p('辽宾州', 44.85, 125.75)], troops: 20000 }),
    // ── 第 74 棒 ──
    B('evt_1770', '74', 'fangla_fangla', 'attacker', 'song', 'attacker', { enemyGeneralId: 'song_gen_604', from: 'city_qingxi', city: at('city_hangzhou', 'song', 'fangla'), troops: 30000 }),
    B('evt_1771', '74', 'song_gen_605', 'attacker', 'songjiang_jun', 'attacker', { enemyGeneralId: 'songjiang_jun_gen_606', from: 'city_huaiyin', route: [p('沭阳', 34.12, 118.79), p('郯城', 34.549568, 118.317261)], troops: 1000 }),
    B('evt_1775', '74', 'yizhou_wanyanloushi', 'attacker', 'liao_d', 'attacker', { enemyGeneralId: 'liao_d_tianzuodi', from: 'city_datong', route: [], troops: 20000 }),
    B('evt_1776', '74', 'mohe_wanyanzonghan', 'attacker', 'song', 'attacker', { enemyGeneralId: 'song_wangbing', from: 'city_datong', city: at('city_taiyuan', 'song', 'dajin'), route: [p('彰国军城', 39.5761, 113.1894), p('雁门关', 39.19, 112.87), p('秀容川', 38.42, 112.73)], troops: 30000 }),
    B('evt_1777', '74', 'mohe_wanyanzonghan', 'attacker', 'song', 'attacker', { enemyGeneralId: 'song_gen_605', from: 'city_taiyuan', city: at('city_bianliang', 'song', 'song'), route: [p('长子', 36.148974, 113.008118), p('天井关', 35.27, 112.93), p('虎牢关', 34.81, 113.17)], troops: 30000 }),
    // ── 第 75 棒 ──
    B('evt_1780', '75', 'jurchen_wanyanzongbi', 'defender', 'song', 'draw', { enemyGeneralId: 'sizhou_hanshizhong', from: 'city_nanjing', troops: 20000 }),
    B('evt_1781', '75', 'yizhou_wanyanloushi', 'attacker', 'song', 'attacker', { enemyGeneralId: 'song_zhangjun', from: 'city_changan', troops: 30000 }),
    B('evt_1782', '75', 'jurchen_wanyanzongbi', 'attacker', 'song', 'defender', { enemyGeneralId: 'fengzhou_wujie', from: 'city_changan', city: at('city_dasanguan', 'song', 'song'), route: [], troops: 3000 }),
    B('evt_1784', '75', 'dajin_gen_607', 'attacker', 'song', 'attacker', { enemyGeneralId: 'fengzhou_wujie', from: 'city_changan', city: at('city_ziwu', 'song', 'song'), route: [p('金州', 32.68, 109.03)], troops: 30000 }),
    B('evt_1785', '75', 'jurchen_wanyanzongbi', 'attacker', 'song', 'defender', { enemyGeneralId: 'fengzhou_wujie', from: 'city_changan', city: at('city_huixian', 'song', 'song'), route: [p('凤翔', 34.51, 107.49)], troops: 10000 }),
    B('evt_1786', '75', 'yanchuan_d_yuefei', 'attacker', 'liu_qi', 'attacker', { enemyGeneralId: 'liu_qi_gen_608', from: 'city_wuchang', city: at('city_xiangyang', 'liu_qi', 'song'), route: [p('竟陵', 30.662, 113.166), p('郊郢', 31.16, 112.58)], troops: 30000 }),
    B('evt_1787', '75', 'yanchuan_d_yuefei', 'attacker', 'zhongxiang', 'attacker', { enemyGeneralId: 'zhongxiang_gen_609', from: 'city_xiangyang', city: at('city_dingkou', 'zhongxiang', 'song'), route: [p('随州', 31.71, 113.36), p('武昌', 30.53, 114.32), p('巴陵', 29.35, 113.13)], troops: 30000 }),
    B('evt_1792', '75', 'yingzhou_d_liuqi', 'defender', 'dajin', 'defender', { enemyGeneralId: 'jurchen_wanyanzongbi', from: 'city_shunchang', city: at('city_shunchang', 'song', 'song'), troops: 17500 }),
    B('evt_1793', '75', 'yanchuan_d_yuefei', 'defender', 'dajin', 'defender', { enemyGeneralId: 'jurchen_wanyanzongbi', from: 'city_wuchang', route: [p('武胜关', 31.83, 114.01), p('悬瓠', 33.01, 114.36)], troops: 30000, loserTroops: 15000 }),
    B('evt_1794', '75', 'song_gen_610', 'defender', 'dajin', 'defender', { enemyGeneralId: 'jurchen_wanyanzongbi', from: 'city_yancheng2', city: at('city_xuchang', 'song', 'song'), troops: 20000 }),
    // ── 第 76 棒 ──
    B('evt_1814', '76', 'song_gen_611', 'attacker', 'dajin', 'attacker', { enemyGeneralId: 'dajin_gen_612', from: 'city_gusu', route: [p('石臼岛', 35.42, 119.55)], troops: 3000 }),
    B('evt_1815', '76', 'song_gen_35', 'defender', 'dajin', 'defender', { enemyGeneralId: 'dajin_gen_613', from: 'city_nanjing', troops: 18000 }),
    B('evt_1816', '76', 'changshaguo_xinqiji', 'attacker', 'dajin', 'attacker', { enemyGeneralId: 'dajin_gen_614', from: 'city_licheng', route: [p('奉高', 36.15, 117.05), p('曲阜', 35.6, 116.98)], troops: 1000 }),
    B('evt_1817', '76', 'song_lixianzhong', 'defender', 'dajin', 'attacker', { enemyGeneralId: 'dajin_gen_615', from: 'city_shouxian', city: at('city_xucheng', 'song', 'dajin'), route: [p('钟离', 32.92, 117.38)], troops: 30000 }),
    // ── 第 77 棒 ──
    B('evt_1821', '77', 'yelusalengwg_amalric', 'attacker', 'ayoubu', 'draw', { enemyGeneralId: 'ayoubu_salaheding', from: 'city_yelusaleng', city: at('city_yalishanda', 'antiaokegongguo', 'fatimids'), route: [p('加沙', 31.5017, 34.4668), p('开罗', 30.04, 31.24)], troops: 10000 }),
    B('evt_1829', '77', 'ayoubu_salaheding', 'defender', 'antiaokegongguo', 'defender', { enemyGeneralId: 'antiaokegongguo_gen_616', from: 'city_yalishanda', route: [p('加沙', 31.5017, 34.4668), p('大马士革', 33.5131, 36.3094), p('埃梅萨', 34.73, 36.71)], troops: 10000 }),
    // ── 第 78A 棒 ──
    B('evt_1808', '78A', 'shiwaben_barbarossa', 'attacker', 'lombard_league', 'attacker', { enemyGeneralId: 'lombard_league_shouling', from: 'city_aogesibao', city: at('city_tortona', 'lombard_league', 'shiwaben'), route: [p('布雷诺隘', 47, 11.51), p('维罗纳', 45.43, 10.99), p('米兰', 45.46, 9.19)], troops: 6300 }),
    B('evt_1812', '78A', 'shiwaben_barbarossa', 'attacker', 'lombard_league', 'attacker', { enemyGeneralId: 'lombard_league_shouling', from: 'city_tortona', city: at('city_milan', 'lombard_league', 'lombard_league'), troops: 15000 }),
    B('evt_1830', '78A', 'lombard_league_gen_617', 'defender', 'shiwaben', 'defender', { enemyGeneralId: 'shiwaben_barbarossa', from: 'city_milan', troops: 13500, loserTroops: 3000 }),
    // ── 第 78B 棒 ──
    B('evt_1831', '78B', 'baizanting_gen_36', 'attacker', 'luomu', 'defender', { city: at('city_kailaina', 'luomu', 'luomu'), enemyGeneralId: 'luomu_shouling', from: 'city_junshitandingbao', route: [p('尼凯亚', 40.43, 29.72), p('辛纳达', 38.54, 30.55)], troops: 20000 }),
    // ── 第 79 棒 ──
    B('evt_1832', '79', 'gen_baodewen_iv', 'defender', 'ayoubu', 'defender', { enemyGeneralId: 'ayoubu_salaheding', from: 'city_yelusaleng', route: [p('阿什凯隆', 31.67, 34.55)], troops: 4500 }),
    B('evt_1833', '79', 'ayoubu_gen_619', 'defender', 'yelusalengwg', 'defender', { enemyGeneralId: 'yelusalengwg_shouling', from: 'city_emesa', troops: 6000 }),
    B('evt_1834', '79', 'ayoubu_salaheding', 'attacker', 'yelusalengwg', 'attacker', { enemyGeneralId: 'gen_baodewen_iv', from: 'city_damasikusi', route: [p('贝鲁特', 33.89, 35.5)], troops: 6000 }),
    B('evt_1837', '79', 'ayoubu_salaheding', 'attacker', 'yelusalengwg', 'defender', { enemyGeneralId: 'gen_baodewen_iv', from: 'city_tuile', route: [p('阿卡', 32.92139, 35.06889)], troops: 10000 }),
    B('evt_1843', '79', 'ayoubu_salaheding', 'attacker', 'saipulusi', 'attacker', { enemyGeneralId: 'saipulusi_juyi', from: 'city_qaqun', troops: 30000, loserTroops: 19000 }),
    B('evt_1844', '79', 'ayoubu_salaheding', 'attacker', 'antioch_principality', 'attacker', { enemyGeneralId: 'antioch_principality_shouling', from: 'city_ake', city: at('city_latajiya', 'antioch_principality', 'ayoubu'), route: [p('推罗', 33.2709, 35.1962), p('埃梅萨', 34.73, 36.71)], troops: 15000 }),
    B('evt_1847', '79', 'yinggelan_lionheart', 'defender', 'ayoubu', 'defender', { enemyGeneralId: 'ayoubu_salaheding', from: 'city_ake', route: [p('凯撒利亚', 32.5, 34.89)], troops: 11200 }),
    // ── 第 79B 棒 ──
    B('evt_1848', '79B', 'bfe_muhammad_ghur', 'attacker', 'zhelouqi', 'attacker', { enemyGeneralId: 'zhelouqi_puliteweilajie', from: 'city_jiaseni', route: [p('喀布尔', 34.55, 69.2), p('白沙瓦', 34.01, 71.52), p('拉合尔', 31.55, 74.35), p('巴廷达', 30.2263, 74.6305)], troops: 30000 }),
    // ── 第 80 棒 ──
    B('evt_1846', '80', 'zhadalan_zhamuhe', 'attacker', 'menggu_d', 'attacker', { enemyGeneralId: 'menggu_d_chengjisihan', from: 'city_onon', troops: 30000 }),
    B('evt_1852', '80', 'menggu_d_chengjisihan', 'attacker', 'tatar', 'attacker', { enemyGeneralId: 'tatar_mieguzhen', from: 'city_guyanshan', route: [p('巴勒渚纳', 48.85, 114.6)], troops: 12000 }),
    B('evt_1857', '80', 'menggu_d_chengjisihan', 'attacker', 'zhadalan', 'attacker', { enemyGeneralId: 'zhadalan_zhamuhe', from: 'city_bayantumen', route: [p('捕鱼儿海', 48.061537, 117.78717), p('俱轮泊', 49.251593, 118.262329)], troops: 20000 }),
    B('evt_1859', '80', 'menggu_d_chengjisihan', 'attacker', 'kereyid', 'attacker', { enemyGeneralId: 'kereyid_wanghan', from: 'city_julunbo', route: [p('曲雕阿兰', 47.146753, 109.204102)], troops: 5000 }),
    // ── 第 81A 棒 ──
    B('evt_1867', '81A', 'menggu_d_chengjisihan', 'attacker', 'dajin', 'attacker', { city: at('city_xinghe', 'dajin', 'menggu_d'), enemyGeneralId: 'dajin_wanyanchengyu', from: 'city_langjuxu', route: [p('曲雕阿兰', 47.146753, 109.204102), p('应昌', 43.385052, 116.82312), p('昌州', 41.65, 115.25)], troops: 30000 }),
    B('evt_1871', '81A', 'menggu_d_gen_620', 'attacker', 'dajin', 'attacker', { enemyGeneralId: 'dajin_gen_621', from: 'city_xinghe', city: at('city_beijing', 'dajin', 'menggu_d'), route: [p('宣化', 40.609, 115.052), p('居庸关', 40.28, 116.06)], troops: 20000 }),
    // ── 第 81B 棒 ──
    B('evt_1875', '81B', 'bfe_chagatai', 'attacker', 'huarazim', 'attacker', { enemyGeneralId: 'dayuzi_yinalechihei', from: 'city_kobdo', city: at('city_turkestan', 'huarazim', 'huarazim'), route: [p('阿力麻里', 44.1916, 80.7017), p('碎叶', 42.8, 75.2667)], troops: 30000, loserTroops: 10000 }),
    B('evt_1876', '81B', 'menggu_d_chengjisihan', 'attacker', 'huarazim', 'attacker', { enemyGeneralId: 'huarazim_mohemo', from: 'city_turkestan', city: at('city_bukhara', 'huarazim', 'menggu_d'), route: [p('讹答剌', 42.2863, 69.5709), p('札儿努黑', 40.65, 65.55)], troops: 30000, loserTroops: 11000 }),
    B('evt_1878', '81B', 'wuliangha_subutai', 'attacker', 'gelujiya', 'attacker', { enemyGeneralId: 'gelujiya_ivane', from: 'city_dabulishi', route: [p('巴尔达', 40.38, 47.12), p('第比利斯', 41.72, 44.79)], troops: 30000 }),
    B('evt_1879', '81B', 'wuliangha_subutai', 'attacker', 'luosi', 'attacker', { enemyGeneralId: 'bfe_mstislav_kiev', from: 'city_dibilisi', route: [p('马贾尔', 44.8, 44.15), p('塔纳伊斯', 47.23, 39.7)], troops: 24000 }),
    B('evt_1881', '81B', 'huarazim_jalal', 'attacker', 'gelujiya', 'attacker', { enemyGeneralId: 'gelujiya_ivane', from: 'city_dabulishi', route: [p('纳希切万', 39.21, 45.41), p('埃里温', 40.18, 44.51)], troops: 30000, loserTroops: 18500 }),
    // ── 第 81C 棒 ──
    B('evt_1882', '81C', 'menggu_d_chengjisihan', 'attacker', 'dangxiang', 'attacker', { enemyGeneralId: 'weiming_weiminglinggong', from: 'city_zhangye', city: at('city_lingzhou', 'dangxiang', 'menggu_d'), route: [p('姑臧', 37.93, 102.64), p('鸣沙', 37.51, 105.18)], troops: 20000 }),
    B('evt_1883', '81C', 'menggu_d_chengjisihan', 'attacker', 'dangxiang', 'attacker', { enemyGeneralId: 'dangxiang_gen_622', from: 'city_lingzhou', city: at('city_xingqingfu2', 'dangxiang', 'menggu_d'), troops: 20000 }),
    B('evt_1884', '81C', 'menggu_d_gen_623', 'defender', 'dajin', 'attacker', { enemyGeneralId: 'xiqin_wanyanchenheshang', from: 'city_zhedi', troops: 1000 }),
    // ── 第 82 棒 ──
    B('evt_1873', '82', 'yiyang_d_mengzongzheng', 'defender', 'dajin', 'defender', { enemyGeneralId: 'dajin_wanyaneke', from: 'city_zaoyang', city: at('city_zaoyang', 'song', 'song'), troops: 8000 }),
    B('evt_1888', '82', 'borjigin_tuolei', 'attacker', 'dajin', 'attacker', { enemyGeneralId: 'dajin_wanyanheda', from: 'city_hanzhong', city: at('city_xuchang', 'dajin', 'menggu_d'), route: [p('兴势山', 33.352, 107.582), p('安康', 32.68, 109.02), p('宛城', 32.955682, 112.516479), p('许昌', 34.02, 113.85)], troops: 30000 }),
    B('evt_1889', '82', 'wuliangha_subutai', 'attacker', 'dajin', 'attacker', { enemyGeneralId: 'dajin_gen_624', from: 'city_xuchang', city: at('city_bianliang', 'dajin', 'menggu_d'), route: [p('新郑', 34.4, 113.74)], troops: 30000 }),
    B('evt_1890', '82', 'zaoyang_d_menggong', 'attacker', 'dajin', 'attacker', { enemyGeneralId: 'dajin_wanyan_zhongde', from: 'city_xiangyang', city: at('city_xuanhu', 'dajin', 'menggu_d'), route: [p('新野', 32.52, 112.36), p('宛城', 32.955682, 112.516479)], troops: 30000 }),
    B('evt_1891', '82', 'song_gen_626', 'defender', 'menggu_d', 'attacker', { enemyGeneralId: 'menggu_d_gen_625', from: 'city_bianliang', city: at('city_luoyang', 'menggu_d', 'menggu_d'), troops: 20000 }),
    B('evt_1896', '82', 'zaoyang_d_menggong', 'attacker', 'menggu_d', 'attacker', { enemyGeneralId: 'bfe_youxian', from: 'city_wuchang', city: at('city_xiangyang', 'menggu_d', 'song'), route: [p('竟陵', 30.662, 113.166), p('郊郢', 31.16, 112.58)], troops: 20000 }),
    // ── 第 82B 棒 ──
    B('evt_1892', '82B', 'gen_sundjata', 'attacker', 'suosuo', 'attacker', { enemyGeneralId: 'gen_sumanguru', from: 'city_niani', route: [p('康加巴', 11.93, -8.41)], troops: 10000 }),
    // ── 第 82C 棒 ──
    B('evt_2534', '82C', 'mayapan_hunac_ceel', 'attacker', 'yicha', 'attacker', { enemyGeneralId: 'yicha_gen_737', from: 'city_palenque', city: at('city_chichenitza', 'yicha', 'mayapan'), route: [p('钱波通', 19.35, -90.72)], troops: 5000 }),
    // ── 第 83 棒 ──
    B('evt_1902', '83', 'mamuluke_baibaisi', 'attacker', 'yelusalengwg', 'attacker', { enemyGeneralId: 'yelusalengwg_gen_627', from: 'city_mengfeisi', route: [p('阿瓦里斯', 30.79, 31.83), p('佩鲁西姆', 31.04, 32.55), p('阿里什', 31.13, 33.8)], troops: 11500, loserTroops: 11000 }),
    B('evt_1908', '83', 'mamuluke_baibaisi', 'defender', 'gaolu', 'defender', { enemyGeneralId: 'gaolu_gen_628', city: at('city_mansoura', 'mamuluke', 'mamuluke'), troops: 11500 }),
    B('evt_1910', '83', 'mamuluke_gen_630', 'defender', 'ayoubu', 'defender', { enemyGeneralId: 'ayoubu_gen_629', from: 'city_mengfeisi', route: [], troops: 8000 }),
    B('evt_1915', '83', 'asaibaijiang_xuliewu', 'attacker', 'nizari', 'attacker', { enemyGeneralId: 'nizari_gen_631', from: 'city_nishabuer', city: at('city_alamut', 'nizari', 'yilihanguo_d'), route: [p('达姆甘', 36.17, 54.35), p('雷伊', 35.6, 51.44), p('加兹温', 36.27, 50)], troops: 20000 }),
    B('evt_1917', '83', 'asaibaijiang_xuliewu', 'attacker', 'abasi', 'attacker', { enemyGeneralId: 'abasi_mustasim', from: 'city_alamut', city: at('city_bageda', 'abasi', 'yilihanguo_d'), route: [p('克尔曼沙赫', 34.31, 47.07), p('呼勒万', 34.35, 45.9)], troops: 30000 }),
    // 兵力：马穆鲁克 18000 攻，蒙古怯的不花留守军团史载约 1 万至 2 万（取中值 15000）→ 败方 15000
    B('evt_1920', '83', 'mamuluke_baibaisi', 'attacker', 'yilihanguo_d', 'attacker', { enemyGeneralId: 'yilihanguo_kitbuqa', from: 'city_mengfeisi', route: [p('阿里什', 31.13, 33.8), p('加沙', 31.5017, 34.4668), p('阿卡', 32.92139, 35.06889)], troops: 17500, loserTroops: 15000 }),
    B('evt_1923', '83', 'asaibaijiang_xuliewu', 'attacker', 'jinzhang', 'attacker', { enemyGeneralId: 'jinzhang_nogai', from: 'city_malagai', city: at('city_daerban', 'jinzhang', 'jinzhang'), route: [p('大不里士', 38.08, 46.29), p('沙马基', 40.63, 48.64)], troops: 30000 }),
    B('evt_1929', '83', 'mamuluke_baibaisi', 'attacker', 'antioch_principality', 'attacker', { enemyGeneralId: 'antioch_principality_gen_632', from: 'city_damasikusi', city: at('city_antiejiya', 'antioch_principality', 'mamuluke'), route: [p('埃梅萨', 34.73, 36.71), p('阿帕梅亚', 35.42, 36.4)], troops: 15000, loserTroops: 7500 }),
    B('evt_1932', '83', 'mamuluke_baibaisi', 'defender', 'yinggelan', 'draw', { enemyGeneralId: 'gen_edward_longshanks', from: 'city_antiejiya', route: [p('贝鲁特', 33.89, 35.5), p('推罗', 33.2709, 35.1962), p('阿卡', 32.92139, 35.06889)], troops: 8000 }),
    // ── 第 84 棒 ──
    B('evt_1912', '84', 'yuan_d_hubilie', 'attacker', 'dali', 'attacker', { enemyGeneralId: 'dali_gen_633', from: 'city_lintao', city: at('city_dali_city', 'dali', 'yuan_d'), route: [p('迭部', 33.975273, 103.482971), p('越嶲', 28.422864, 102.680969), p('会川', 26.6545, 102.2454)], troops: 30000 }),
    B('evt_1918', '84', 'hezhou_wangjian', 'defender', 'menggu_d', 'defender', { enemyGeneralId: 'menggu_d_mongke', from: 'city_diaoyucheng', city: at('city_diaoyucheng', 'song', 'song'), troops: 25000 }),
    B('evt_1919', '84', 'song_gen_634', 'defender', 'yuan_d', 'defender', { enemyGeneralId: 'yuan_d_hubilie', from: 'city_wuchang', city: at('city_wuchang', 'song', 'song'), troops: 30000 }),
    B('evt_1922', '84', 'yuan_d_hubilie', 'attacker', 'helin_hanting', 'attacker', { enemyGeneralId: 'helin_hanting_gen_635', from: 'city_shangdu', route: [p('应昌', 43.385052, 116.82312)], troops: 20000 }),
    B('evt_1934', '84', 'yuan_d_gen_636', 'attacker', 'song', 'attacker', { enemyGeneralId: 'xiangzhou_lvwenhuan', from: 'city_bianliang', city: at('city_xiangyang', 'song', 'yuan_d'), route: [p('许昌', 34.02, 113.85), p('宛城', 32.955682, 112.516479), p('新野', 32.52, 112.36)], troops: 30000, loserTroops: 8000 }),
    B('evt_1936', '84', 'merkit_boyan', 'attacker', 'song', 'attacker', { enemyGeneralId: 'song_gen_634', from: 'city_wuchang', route: [p('柴桑', 29.6802, 115.9964), p('皖口', 30.51, 117.04)], troops: 30000 }),
    B('evt_1937', '84', 'yuan_d_gen_637', 'attacker', 'song', 'attacker', { enemyGeneralId: 'luoping_zhangshijie', from: 'city_yangzhou', troops: 30000 }),
    B('evt_1941', '84', 'yuan_d_gen_638', 'attacker', 'song', 'attacker', { enemyGeneralId: 'luoping_zhangshijie', from: 'city_panyu', city: at('city_xinhui', 'song', 'yuan_d'), route: [p('番禺', 23.12, 113.26)], troops: 20000 }),
    B('evt_1949', '84', 'yuan_d_hubilie', 'attacker', 'dongdao_zongwang', 'attacker', { enemyGeneralId: 'dongdao_zongwang_gen_639', from: 'city_shangdu', route: [p('应昌', 43.385052, 116.82312), p('临潢府', 43.96, 119.38)], troops: 20000 }),
    // ── 第 84B 棒 ──
    B('evt_1956', '84B', 'yuan_d_gen_738', 'defender', 'manzheboyi', 'attacker', { enemyGeneralId: 'manzheboyi_radenwijaya', from: 'city_qingjingsi', route: [p('占城', 13.78, 109.22), p('杜板', -6.89, 112.06)], troops: 20000 }),
    // ── 第 85 棒 ──
    B('evt_1964', '85', 'yuan_d_gen_37', 'defender', 'ogedei', 'defender', { enemyGeneralId: 'ogedei_gen_640', from: 'city_kulun', route: [p('哈拉和林', 47.137441, 103.035278)], troops: 30000 }),
    B('evt_1991', '85', 'chahar_yantiemuer', 'defender', 'shangdu_jun', 'defender', { enemyGeneralId: 'shangdu_wangchan', from: 'city_juyongguan', city: at('city_juyongguan', 'yuan_d', 'yuan_d'), troops: 30000 }),
    // ── 第 86 棒 ──
    B('evt_2005', '86', 'yinggelan_gen_641', 'attacker', 'gaolu', 'attacker', { enemyGeneralId: 'gaolu_gen_642', from: 'city_lundun', route: [p('伊普斯维奇', 52.06, 1.16)], troops: 15000 }),
    B('evt_2007', '86', 'yinggelan_gen_644', 'defender', 'bulietani', 'defender', { enemyGeneralId: 'bulietani_gen_643', from: 'city_kanpeier', route: [p('卡赖', 48.28, -3.57)], troops: 4000 }),
    B('evt_2010', '86', 'yinggelan_gen_645', 'attacker', 'gaolu', 'attacker', { enemyGeneralId: 'gaolu_gen_646', from: 'city_bordeaux', route: [p('贝热拉克', 44.85, 0.48)], troops: 1200 }),
    B('evt_2011', '86', 'gen_black_prince', 'defender', 'gaolu', 'defender', { enemyGeneralId: 'gaolu_gen_647', from: 'city_winchester', route: [p('瑟堡', 49.64, -1.62), p('卡昂', 49.19, -0.36), p('鲁昂', 49.44, 1.1), p('圣瓦莱里', 50.19, 1.63)], troops: 11000 }),
    B('evt_2012', '86', 'yinggelan_gen_641', 'attacker', 'gaolu', 'attacker', { enemyGeneralId: 'gaolu_gen_648', from: 'city_winchester', city: at('city_calais', 'gaolu', 'yinggelan'), route: [p('佩文西', 50.82, 0.28)], troops: 18500 }),
    B('evt_2014', '86', 'yinggelan_gen_650', 'defender', 'gaolu', 'defender', { enemyGeneralId: 'gaolu_gen_649', from: 'city_bordeaux', route: [], troops: 1000 }),
    B('evt_2021', '86', 'gen_black_prince', 'defender', 'gaolu', 'defender', { enemyGeneralId: 'gaolu_john_ii', from: 'city_bordeaux', route: [p('贝热拉克', 44.85, 0.48), p('利摩日', 45.83, 1.26)], troops: 6000 }),
    B('evt_2022', '86', 'yinggelan_gen_645', 'attacker', 'gaolu', 'defender', { enemyGeneralId: 'gaolu_gen_651', from: 'city_winchester', city: at('city_rennes', 'gaolu', 'gaolu'), route: [p('伦敦', 51.5, -0.12), p('佩文西', 50.82, 0.28), p('瑟堡', 49.64, -1.62), p('阿夫朗什', 48.69, -1.36)], troops: 5000 }),
    B('evt_2023', '86', 'gaolu_gen_653', 'defender', 'jacquerie', 'defender', { enemyGeneralId: 'jacquerie_gen_652', from: 'city_bali', city: at('city_bali', 'gaolu', 'gaolu'), relief: true, troops: 1000 }),
    // ── 第 87 棒 ──
    B('evt_2016', '87', 'hansong_gen_654', 'attacker', 'yuan_d', 'attacker', { enemyGeneralId: 'yuan_d_gen_655', from: 'city_shunchang', city: at('city_shunchang', 'yuan_d', 'hansong'), troops: 3000 }),
    B('evt_2017', '87', 'yuan_d_tuotuo', 'attacker', 'xuzhou_hongjin', 'attacker', { enemyGeneralId: 'xuzhou_hongjin_gen_656', from: 'city_beijing', city: at('city_pengcheng', 'hansong', 'yuan_d'), route: [p('保定', 38.87, 115.48), p('聊城', 36.4322, 115.9552), p('曲阜', 35.6, 116.98)], troops: 30000 }),
    B('evt_2019', '87', 'yuan_d_tuotuo', 'attacker', 'zhangshicheng', 'defender', { enemyGeneralId: 'zhangshicheng_zhangshicheng', from: 'city_pengcheng', city: at('city_yangzhou', 'zhangshicheng', 'zhangshicheng'), route: [p('淮安', 33.5, 119.13)], troops: 30000 }),
    B('evt_2020', '87', 'chizhou_changyuchun', 'attacker', 'yuan_d', 'attacker', { enemyGeneralId: 'yuan_d_manzihaiya', from: 'city_qingliuguan', city: at('city_jiuzi', 'yuan_d', 'ming_d'), route: [p('金陵', 32.05, 118.77)], troops: 30000 }),
    B('evt_2025', '87', 'huai_zhuyuanzhang', 'defender', 'xushouhui', 'defender', { enemyGeneralId: 'gen_chen_youliang', from: 'city_nanjing', city: at('city_nanjing', 'ming_d', 'ming_d'), troops: 20000 }),
    B('evt_2028', '87', 'hongzhou_zhuwenzheng', 'defender', 'xushouhui', 'defender', { enemyGeneralId: 'gen_chen_youliang', from: 'city_hongzhou', city: at('city_hongzhou', 'ming_d', 'ming_d'), troops: 30000 }),
    B('evt_2029', '87', 'huai_zhuyuanzhang', 'attacker', 'xushouhui', 'attacker', { enemyGeneralId: 'gen_chen_youliang', from: 'city_nanjing', route: [p('姑孰', 31.55, 118.47), p('皖口', 30.51, 117.04), p('彭泽', 29.9, 116.55)], troops: 30000 }),
    B('evt_2033', '87', 'xuan_xuda', 'attacker', 'zhangshicheng', 'attacker', { enemyGeneralId: 'zhangshicheng_zhangshicheng', from: 'city_nanjing', city: at('city_gusu', 'zhangshicheng', 'ming_d'), route: [p('溧水', 31.65, 119.02), p('湖州', 30.89, 120.09)], troops: 30000 }),
    B('evt_2034', '87', 'xuan_xuda', 'attacker', 'yuan_d', 'attacker', { enemyGeneralId: 'yuan_d_gen_657', from: 'city_gusu', city: at('city_beijing', 'yuan_d', 'ming_d'), route: [p('金陵', 32.05, 118.77), p('开封', 34.8, 114.31), p('安阳', 36.1, 114.39), p('大名', 36.5138, 115.3043), p('临清', 36.84, 115.7), p('保定', 38.87, 115.48)], troops: 30000 }),
    B('evt_2035', '87', 'chizhou_changyuchun', 'attacker', 'yuan_d', 'attacker', { enemyGeneralId: 'da_yuan_kuokuotiemuer', from: 'city_beijing', city: at('city_taiyuan', 'yuan_d', 'ming_d'), route: [p('真定', 38.130241, 114.590149), p('井陉关', 38.02, 114)], troops: 20000 }),
    // ── 第 88 棒 ──
    B('evt_2039', '88', 'xuan_xuda', 'attacker', 'yuan_d', 'defender', { enemyGeneralId: 'da_yuan_kuokuotiemuer', from: 'city_beijing', route: [p('雁门关', 39.19, 112.87)], troops: 20000 }),
    // ── 第 89 棒 ──
    B('evt_2045', '89', 'gen_dmitry_donskoy', 'attacker', 'jinzhang', 'attacker', { enemyGeneralId: 'jinzhang_gen_658', from: 'city_mosike', route: [p('科洛姆纳', 55.09, 38.78)], troops: 5000 }),
    B('evt_2047', '89', 'gen_dmitry_donskoy', 'attacker', 'jinzhang', 'attacker', { enemyGeneralId: 'gen_mamai', from: 'city_liangzan', route: [], troops: 17500 }),
    B('evt_2049', '89', 'jinzhang_tokhtamysh', 'attacker', 'eluosi_diguo', 'attacker', { enemyGeneralId: 'eluosi_diguo_gen_659', from: 'city_salai', city: at('city_mosike', 'eluosi_diguo', 'eluosi_diguo'), route: [p('喀山', 55.79, 49.11), p('下诺城', 56.32, 44), p('弗拉基米尔', 56.12, 40.4)], troops: 20000 }),
    // ── 第 90 棒 ──
    B('evt_2048', '90', 'pingnan_muying', 'attacker', 'yuan_d', 'attacker', { enemyGeneralId: 'yuan_d_gen_660', from: 'city_nanjing', city: at('city_weixian2', 'yuan_d', 'ming_d'), route: [p('柴桑', 29.6802, 115.9964), p('常德', 29.03, 111.69), p('沅陵', 28.227028, 110.291748), p('普定', 26.25, 105.93), p('胜境关', 25.651438, 104.350891)], troops: 30000 }),
    B('evt_2056', '90', 'shanrong_lanyu', 'attacker', 'yuan_d', 'attacker', { enemyGeneralId: 'gen_toghus_temur', from: 'city_beijing', route: [p('古北口', 40.69, 117.16), p('全宁', 42.95, 118.95), p('应昌', 43.385052, 116.82312)], troops: 30000 }),
    B('evt_2068', '90', 'ming_d_zhudi', 'attacker', 'jianwen', 'attacker', { enemyGeneralId: 'gen_li_jinglong', from: 'city_beijing', route: [], troops: 30000 }),
    B('evt_2069', '90', 'ming_d_zhudi', 'attacker', 'jianwen', 'defender', { enemyGeneralId: 'jianwen_gen_661', from: 'city_beijing', city: at('city_liaocheng', 'jianwen', 'jianwen'), route: [p('保定', 38.87, 115.48), p('临清', 36.84, 115.7)], troops: 20000 }),
    B('evt_2070', '90', 'ming_d_zhudi', 'attacker', 'jianwen', 'attacker', { enemyGeneralId: 'jianwen_gen_662', from: 'city_liaocheng', route: [p('彭城', 34.27, 117.18)], troops: 20000 }),
    B('evt_2071', '90', 'ming_d_zhudi', 'attacker', 'jianwen', 'attacker', { enemyGeneralId: 'gen_li_jinglong', from: 'city_xiapi', city: at('city_nanjing', 'jianwen', 'ming_d'), route: [p('淮安', 33.5, 119.13), p('广陵', 32.393, 119.42)], troops: 20000 }),
    // ── 第 91A 棒 ──
    B('evt_2077', '91A', 'ming_d_gen_663', 'attacker', 'dayu_ho', 'attacker', { enemyGeneralId: 'dayu_ho_gen_664', from: 'city_zhennanguan', city: at('city_shenglong', 'dayu_ho', 'ming_d'), route: [p('芹站', 21.55, 106.35)], troops: 30000 }),
    B('evt_2079', '91A', 'dada_ming_gen_666', 'defender', 'ming_d', 'defender', { enemyGeneralId: 'ming_d_gen_665', from: 'city_kerulen', troops: 20000 }),
    B('evt_2080', '91A', 'dada_ming_gen_666', 'defender', 'ming_d', 'attacker', { enemyGeneralId: 'ming_d_zhudi', from: 'city_kerulen', troops: 30000 }),
    B('evt_2085', '91A', 'ming_d_zhudi', 'attacker', 'oirat_ming', 'attacker', { enemyGeneralId: 'wala_mahamu', from: 'city_guyanshan', route: [p('不儿罕山', 48.5, 109), p('狼居胥山', 47.687578, 108.528442)], troops: 30000 }),
    B('evt_2093', '91A', 'ming_d_zhudi', 'attacker', 'dada_ming', 'attacker', { enemyGeneralId: 'bfe_alutai', from: 'city_woluduobali', route: [p('曲雕阿兰', 47.146753, 109.204102), p('捕鱼儿海', 48.061537, 117.78717)], troops: 20000 }),
    // ── 第 91B 棒 ──
    B('evt_2078', '91B', 'gen_john_fearless', 'attacker', 'liege', 'attacker', { enemyGeneralId: 'liege_gen_667', from: 'city_lier', route: [p('布鲁塞尔', 50.8465, 4.3518)], troops: 5750 }),
    B('evt_2081', '91B', 'gen_jogaila', 'attacker', 'tiaodun_qishi', 'attacker', { enemyGeneralId: 'gen_ulrich_jungingen', from: 'city_huasha', route: [p('切尔温斯克', 52.39, 20.31), p('利兹巴克', 53.26, 19.82)], troops: 27500, loserTroops: 19000 }),
    B('evt_2086', '91B', 'gen_henry_v', 'attacker', 'gaolu', 'attacker', { enemyGeneralId: 'gen_boucicaut', from: 'city_harfleur', route: [p('鲁昂', 49.44, 1.1), p('圣瓦莱里', 50.19, 1.63)], troops: 7050 }),
    B('evt_2088', '91B', 'gen_henry_v', 'attacker', 'gaolu', 'attacker', { enemyGeneralId: 'gaolu_gen_668', from: 'city_saint_valery', city: at('city_caen', 'gaolu', 'yinggelan'), route: [p('阿夫勒尔', 49.51, 0.2)], troops: 12000 }),
    B('evt_2089', '91B', 'gen_henry_v', 'attacker', 'gaolu', 'attacker', { enemyGeneralId: 'gaolu_gen_669', from: 'city_caen', city: at('city_rouen', 'gaolu', 'yinggelan'), route: [p('阿夫勒尔', 49.51, 0.2)], troops: 10000, loserTroops: 4000 }),
    // ── 第 92 棒 ──
    B('evt_2091', '92', 'gen_jan_zizka', 'defender', 'bafaliya', 'defender', { enemyGeneralId: 'bfe_sigismund', from: 'city_bulage', city: at('city_bulage', 'hussites', 'hussites'), troops: 1000 }),
    B('evt_2092', '92', 'gen_jan_zizka', 'defender', 'bafaliya', 'defender', { enemyGeneralId: 'bfe_sigismund', from: 'city_bulage', troops: 15000 }),
    B('evt_2105', '92', 'boximiya_gen_670', 'attacker', 'hussites', 'attacker', { enemyGeneralId: 'hussites_gen_38', from: 'city_bulage', troops: 14300, loserTroops: 10700 }),
    // ── 第 92B 棒 ──
    B('evt_2109', '92B', 'gen_pachacuti', 'defender', 'chanka', 'defender', { enemyGeneralId: 'bfe_chanca_chief', from: 'city_cusco', city: at('city_cusco', 'inca', 'inca'), troops: 30000 }),
    // ── 第 93A 棒 ──
    B('evt_2112', '93A', 'gen_wang_ji', 'attacker', 'luchuan', 'attacker', { enemyGeneralId: 'luchuan_sirenfa', from: 'city_tuodongcheng', city: at('city_mengmao', 'luchuan', 'ming_d'), route: [p('羊苴咩', 25.6983, 100.1488), p('永昌', 25.11, 99.16), p('腾越城', 25.02, 98.48)], troops: 30000 }),
    B('evt_2121', '93A', 'gen_wang_ji', 'attacker', 'luchuan', 'attacker', { enemyGeneralId: 'luchuan_gen_671', from: 'city_mengmao', city: at('city_guikushan', 'luchuan', 'luchuan'), route: [p('盏达', 24.7, 97.92), p('腾越城', 25.02, 98.48), p('密支那', 25.38, 97.4)], troops: 30000 }),
    B('evt_2122', '93A', 'gen_wangzhen', 'defender', 'oirat_ming', 'attacker', { enemyGeneralId: 'wala_yexian', from: 'city_beijing', route: [p('宣府', 40.61, 115.05)], troops: 20000 }),
    B('evt_2123', '93A', 'yi_yuqian', 'defender', 'oirat_ming', 'defender', { enemyGeneralId: 'wala_yexian', from: 'city_beijing', city: at('city_beijing', 'ming_d', 'ming_d'), troops: 30000 }),
    // ── 第 93B 棒 ──
    B('evt_2113', '93B', 'xiongyati_yannuoshi', 'defender', 'osman', 'defender', { city: at('city_huneiduolala', 'mazhaer', 'mazhaer'), enemyGeneralId: 'osman_gen_672', from: 'city_huneiduolala', troops: 12000 }),
    B('evt_2114', '93B', 'xiongyati_yannuoshi', 'attacker', 'osman', 'attacker', { enemyGeneralId: 'osman_gen_673', from: 'city_huneiduolala', city: at('city_nis', 'osman', 'osman'), route: [p('贝尔格莱德', 44.78, 20.45), p('克鲁舍瓦茨', 43.58, 21.33)], troops: 12000 }),
    B('evt_2116', '93B', 'xiongyati_yannuoshi', 'attacker', 'osman', 'defender', { enemyGeneralId: 'osman_gen_674', from: 'city_nis', route: [p('尼科波利斯', 43.7, 24.9), p('德鲁斯塔尔', 44.12, 27.26)], troops: 30000, loserTroops: 20000 }),
    B('evt_2120', '93B', 'osman_gen_674', 'defender', 'mazhaer', 'defender', { enemyGeneralId: 'xiongyati_yannuoshi', from: 'city_aidiernei', route: [p('索非亚', 42.7, 23.32)], troops: 30000 }),
    B('evt_2127', '93B', 'osman_mehmed_ii', 'attacker', 'baizanting', 'attacker', { enemyGeneralId: 'gen_constantine_xi', from: 'city_aidiernei', city: at('city_junshitandingbao', 'baizanting', 'osman'), route: [p('阿卡迪奥波利斯', 41.4, 27.35), p('佩林索斯', 40.98, 27.96)], troops: 30000, loserTroops: 7500 }),
    B('evt_2131', '93B', 'osman_mehmed_ii', 'attacker', 'mazhaer', 'defender', { enemyGeneralId: 'xiongyati_yannuoshi', from: 'city_junshitandingbao', city: at('city_belgrade', 'mazhaer', 'mazhaer'), route: [p('埃迪尔内', 41.6781, 26.5591), p('普罗夫迪夫', 42.14, 24.74), p('索非亚', 42.7, 23.32), p('尼什', 43.32, 21.9)], troops: 30000 }),
    B('evt_2133', '93B', 'osman_mehmed_ii', 'attacker', 'baizanting', 'attacker', { enemyGeneralId: 'baizanting_thomas', from: 'city_aidiernei', city: at('city_corinth', 'baizanting', 'osman'), route: [p('普罗夫迪夫', 42.14, 24.74), p('佩拉', 40.76, 22.5192), p('底比斯', 38.32, 23.31)], troops: 30000, loserTroops: 6000 }),
    B('evt_2137', '93B', 'osman_mehmed_ii', 'defender', 'walajiyia', 'attacker', { enemyGeneralId: 'gen_vlad_impaler', from: 'city_corinth', route: [p('埃迪尔内', 41.6781, 26.5591), p('普罗夫迪夫', 42.14, 24.74), p('索非亚', 42.7, 23.32), p('尼科波利斯', 43.7, 24.9)], troops: 8500 }),
    B('evt_2138', '93B', 'osman_mehmed_ii', 'attacker', 'bosiniya', 'attacker', { enemyGeneralId: 'bosiniya_gen_675', from: 'city_teergewishite', city: at('city_kljuc', 'bosiniya', 'osman'), route: [p('尼什', 43.32, 21.9), p('斯科普里', 41.99, 21.43)], troops: 25000 }),
    B('evt_2141', '93B', 'lezhe_gen_676', 'defender', 'osman', 'defender', { enemyGeneralId: 'osman_mehmed_ii', from: 'city_dyrrachium', city: at('city_dyrrachium', 'lezhe', 'lezhe'), relief: true, troops: 17800 }),
    B('evt_2145', '93B', 'osman_mehmed_ii', 'attacker', 'kelite', 'attacker', { enemyGeneralId: 'kelite_gen_677', from: 'city_junshitandingbao', city: at('city_thebes', 'kelite', 'osman'), route: [p('羊河', 40.332, 26.6), p('莱姆诺斯', 39.88, 25.06)], troops: 30000 }),
    B('evt_2150', '93B', 'gen_stephen_great', 'defender', 'osman', 'defender', { enemyGeneralId: 'bfe_suleiman_pasha', from: 'city_suceava', troops: 30000 }),
    B('evt_2153', '93B', 'osman_mehmed_ii', 'attacker', 'kelite', 'attacker', { enemyGeneralId: 'kelite_gen_678', from: 'city_junshitandingbao', city: at('city_antiwali', 'kelite', 'osman'), route: [p('埃迪尔内', 41.6781, 26.5591), p('索非亚', 42.7, 23.32), p('斯科普里', 41.99, 21.43)], troops: 30000, loserTroops: 1600 }),
    B('evt_2154', '93B', 'osman_gen_679', 'attacker', 'mazhaer', 'defender', { enemyGeneralId: 'bfe_kinizsi', from: 'city_belgrade', route: [p('马里西亚', 46.18, 21.31), p('卢戈日', 45.69, 21.9), p('胡内多阿拉', 45.749, 22.888)], troops: 13500 }),
    // ── 第 94A 棒 ──
    B('evt_2144', '94A', 'bfe_cb_aq_qoyunlu_1', 'attacker', 'tiemuer', 'attacker', { enemyGeneralId: 'tiemuer_gen_680', from: 'city_dabulishi', route: [p('纳希切万', 39.21, 45.41), p('巴尔达', 40.38, 47.12)], troops: 20000 }),
    // ── 第 94B 棒 ──
    B('evt_2140', '94B', 'bogendi_chali', 'attacker', 'gaolu', 'draw', { enemyGeneralId: 'gen_louis_xi', from: 'city_lier', route: [p('亚眠', 49.89, 2.3), p('巴黎', 48.85, 2.35)], troops: 16000 }),
    B('evt_2143', '94B', 'bogendi_chali', 'attacker', 'liege', 'attacker', { enemyGeneralId: 'liege_gen_681', from: 'city_bali', city: at('city_yachen', 'liege', 'bogendigongguo'), route: [p('苏瓦松', 49.38, 3.32), p('布鲁塞尔', 50.8465, 4.3518), p('那慕尔', 50.47, 4.87)], troops: 26000 }),
    B('evt_2147', '94B', 'gaolu_jeannehachette', 'defender', 'bogendigongguo', 'defender', { enemyGeneralId: 'bogendi_chali', from: 'city_beauvais', city: at('city_beauvais', 'gaolu', 'gaolu'), troops: 5000 }),
    B('evt_2149', '94B', 'ruishi_gen_682', 'attacker', 'bogendigongguo', 'attacker', { enemyGeneralId: 'bogendigongguo_gen_683', from: 'city_basaier', city: at('city_hericourt', 'bogendigongguo', 'ruishi'), route: [p('波朗特吕', 47.42, 7.08)], troops: 18000, loserTroops: 12000 }),
    B('evt_2151', '94B', 'ruishi_gen_684', 'attacker', 'bogendigongguo', 'attacker', { enemyGeneralId: 'bogendi_chali', from: 'city_basaier', route: [p('伯尔尼', 46.95, 7.45)], troops: 25000, loserTroops: 16000 }),
    B('evt_2152', '94B', 'lorraine_gen_685', 'attacker', 'bogendigongguo', 'attacker', { enemyGeneralId: 'bogendi_chali', from: 'city_sitelasibao', city: at('city_nancy', 'lorraine', 'lorraine'), troops: 20800, loserTroops: 5000 }),
    // ── 第 95 棒 ──
    B('evt_2148', '95', 'dongshengwei_wangyue', 'attacker', 'dada_ming', 'attacker', { enemyGeneralId: 'gen_beg_arslan', from: 'city_yulin', troops: 9200 }),
    B('evt_2527', '95', 'dada_ming_gen_132', 'attacker', 'yongxiebu', 'attacker', { enemyGeneralId: 'yongxiebu_gen_133', from: 'city_kerulen', route: [p('捕鱼儿海', 48.061537, 117.78717)], troops: 15000 }),
    B('evt_2528', '95', 'dada_ming_dayanhan', 'attacker', 'oirat_ming', 'attacker', { enemyGeneralId: 'oirat_ming_gen_686', from: 'city_kerulen', route: [p('曲雕阿兰', 47.146753, 109.204102), p('库伦', 47.92, 106.84)], troops: 18000 }),
    B('evt_2529', '95', 'dada_ming_dayanhan', 'attacker', 'yongxiebu', 'attacker', { enemyGeneralId: 'bfe_yibula', from: 'city_karakorum', route: [p('库伦', 47.92, 106.84), p('归化城', 40.84, 111.68), p('九原', 40.591029, 110.044556)], troops: 30000 }),
    // ── 第 96 棒 ──
    B('evt_2175', '96', 'yilihanguo_yisimeier', 'attacker', 'aq_qoyunlu', 'attacker', { enemyGeneralId: 'aq_qoyunlu_gen_687', from: 'city_erzurum', route: [p('阿尼', 40.507, 43.572), p('埃里温', 40.18, 44.51)], troops: 7000 }),
    B('evt_2184', '96', 'yilihanguo_yisimeier', 'attacker', 'an', 'attacker', { enemyGeneralId: 'an_xibanni', from: 'city_nishabuer', city: at('city_merv', 'an', 'safawei_d'), route: [p('图斯', 36.45, 59.57), p('萨拉赫斯', 36.5449, 61.1577)], troops: 17000 }),
    B('evt_2188', '96', 'osman_selim', 'attacker', 'safawei_d', 'attacker', { enemyGeneralId: 'yilihanguo_yisimeier', from: 'city_junshitandingbao', route: [p('锡瓦斯', 39.75, 37.02), p('埃尔津詹', 39.75, 39.49)], troops: 30000 }),
    // ── 第 97 棒 ──
    B('evt_2190', '97', 'osman_selim', 'attacker', 'mamuluke', 'attacker', { enemyGeneralId: 'mamuluke_gen_688', from: 'city_junshitandingbao', city: at('city_alepo', 'mamuluke', 'osman'), route: [p('安卡拉', 39.9289, 32.8547), p('凯撒利亚马扎卡', 38.72, 35.48), p('马拉什', 37.58, 36.93)], troops: 30000, loserTroops: 25000 }),
    B('evt_2191', '97', 'osman_selim', 'attacker', 'mamuluke', 'attacker', { enemyGeneralId: 'mamuluke_gen_689', from: 'city_alepo', city: at('city_mengfeisi', 'mamuluke', 'osman'), route: [p('大马士革', 33.5131, 36.3094), p('耶路撒冷', 31.77, 35.21), p('加沙', 31.5017, 34.4668), p('阿里什', 31.13, 33.8)], troops: 20000 }),
    // ── 第 97B 棒 ──
    B('evt_2185', '97B', 'puxiangyindu_albukeerke', 'attacker', 'malacca', 'attacker', { enemyGeneralId: 'malacca_gen_739', from: 'city_guoa', city: at('city_malacca', 'malacca', 'putaoya'), route: [p('柯枝', 9.97, 76.24), p('科伦坡', 6.9271, 79.8612), p('佩迪尔', 5.38, 95.96)], troops: 2300 }),
    // ── 第 98 棒 ──
    B('evt_2189', '98', 'gen_francis_i', 'attacker', 'milan_duchy', 'attacker', { enemyGeneralId: 'gen_maximilian_sforza', from: 'city_lyon', city: at('city_milan', 'milan_duchy', 'gaolu'), route: [p('尚贝里', 45.57, 5.92), p('都灵', 45.07, 7.69), p('米兰', 45.46, 9.19)], troops: 30000, loserTroops: 22200 }),
    B('evt_2198', '98', 'habusibao_gen_690', 'attacker', 'gaolu', 'attacker', { enemyGeneralId: 'gaolu_gen_691', from: 'city_milan', troops: 18000 }),
    B('evt_2199', '98', 'habusibao_gen_692', 'attacker', 'gaolu', 'attacker', { enemyGeneralId: 'gen_francis_i', from: 'city_milan', city: at('city_milan', 'habusibao', 'habusibao'), troops: 28300, loserTroops: 26200 }),
    // ── 第 98B 棒 ──
    B('evt_2194', '98B', 'gen_cortes', 'defender', 'aztec', 'defender', { enemyGeneralId: 'aztec_gen_740', from: 'city_tenochtitlan', troops: 1400 }),
    B('evt_2195', '98B', 'gen_cortes', 'attacker', 'aztec', 'attacker', { enemyGeneralId: 'gen_cuauhtemoc', from: 'city_veracruz', route: [p('特拉斯卡拉', 19.32, -98.24)], city: at('city_tenochtitlan', 'aztec', 'xibanya'), troops: 30000 }),
    // ── 第 98C 棒 ──
    B('evt_2207', '98C', 'xibanya_pisaluo', 'attacker', 'inca', 'attacker', { enemyGeneralId: 'gen_atahualpa', from: 'city_tumbes', route: [p('皮乌拉', -5.19, -80.63)], troops: 1000 }),
    // ── 第 98D 棒 ──
    B('evt_2535', '98D', 'xibanya_gen_741', 'attacker', 'yilaka', 'attacker', { enemyGeneralId: 'yilaka_tundama', from: 'city_hongsa', troops: 2100 }),
    // ── 第 99 棒 ──
    B('evt_2196', '99', 'gen_suleiman', 'attacker', 'maerta_qishi', 'attacker', { enemyGeneralId: 'maerta_qishi_gen_693', from: 'city_junshitandingbao', city: at('city_rhodes', 'maerta_qishi', 'osman'), route: [p('羊河', 40.332, 26.6), p('希俄斯', 38.37, 26.14), p('哈利卡纳苏斯', 37.03, 27.43)], troops: 30000, loserTroops: 6703 }),
    B('evt_2201', '99', 'gen_suleiman', 'attacker', 'mazhaer', 'attacker', { enemyGeneralId: 'gen_lajos_ii', from: 'city_rhodes', route: [p('埃迪尔内', 41.6781, 26.5591), p('索非亚', 42.7, 23.32), p('尼什', 43.32, 21.9), p('贝尔格莱德', 44.78, 20.45), p('奥西耶克', 45.56, 18.7)], troops: 30000, loserTroops: 27500 }),
    B('evt_2204', '99', 'gen_suleiman', 'attacker', 'habusibao', 'defender', { enemyGeneralId: 'habusibao_gen_694', from: 'city_saigede', city: at('city_weiyeena', 'habusibao', 'habusibao'), route: [p('布达佩斯', 47.49, 19.04), p('杰尔', 47.68, 17.63)], troops: 19000 }),
    B('evt_2206', '99', 'bolan_gen_696', 'defender', 'moerdaweiya', 'defender', { enemyGeneralId: 'moerdaweiya_gen_695', from: 'city_liweifu', troops: 5651 }),
    B('evt_2210', '99', 'gen_andrea_doria', 'attacker', 'osman', 'attacker', { enemyGeneralId: 'gen_barbarossa', from: 'city_genoa', city: at('city_jiataji', 'osman', 'xibanya'), route: [p('巴勒莫', 38.11, 13.36)], troops: 30000 }),
    // troops=胜方兵力（奥斯曼 2 万）、loserTroops=败方（神圣同盟 6 万）；随行多里亚是攻方但本场败 → import 后 my=6 万。勿对调成 6万/2万
    B('evt_2213', '99', 'gen_andrea_doria', 'attacker', 'osman', 'defender', { enemyGeneralId: 'gen_barbarossa', from: 'city_genoa', route: [p('梅西纳', 38.19, 15.55), p('科孚', 39.62, 19.92)], troops: 20000, loserTroops: 60000 }),
    B('evt_2216', '99', 'gen_suleiman', 'attacker', 'habusibao', 'attacker', { enemyGeneralId: 'habusibao_gen_697', from: 'city_aidiernei', city: at('city_budapeisi', 'mazhaer', 'osman'), route: [p('普罗夫迪夫', 42.14, 24.74), p('索非亚', 42.7, 23.32), p('尼什', 43.32, 21.9), p('贝尔格莱德', 44.78, 20.45), p('奥西耶克', 45.56, 18.7)], troops: 20000 }),
    // ── 第 99B 棒 ──
    B('evt_2200', '99B', 'babuer_babuer', 'attacker', 'deli', 'attacker', { enemyGeneralId: 'gen_ibrahim_lodi', from: 'city_gaofu', route: [p('白沙瓦', 34.01, 71.52), p('阿托克', 33.7666, 72.3608), p('拉合尔', 31.55, 74.35), p('安巴拉', 30.38, 76.78)], troops: 12000 }),
    B('evt_2232', '99B', 'xindu_bahelamuhan', 'attacker', 'sur', 'attacker', { enemyGeneralId: 'gen_hemu', from: 'city_laheer', route: [p('贾兰达尔', 31.33, 75.58), p('安巴拉', 30.38, 76.78)], troops: 10000 }),
    // ── 第 99C 棒 ──
    B('evt_2228', '99C', 'gen_lautaro', 'attacker', 'xibanya', 'attacker', { enemyGeneralId: 'gen_valdivia', from: 'city_kelipuli', route: [], troops: 10000, loserTroops: 3555 }),
    // ── 第 99D 棒 ──
    B('evt_2536', '99D', 'gen_arariboia', 'attacker', 'tamoyue', 'attacker', { enemyGeneralId: 'tamoyue_gen_742', from: 'city_saovicente', city: at('city_guanabara', 'tamoyue', 'putaoya'), route: [p('乌巴图巴', -23.43, -45.07)], troops: 1000 }),
    // ── 第 100 棒 ──
    B('evt_2223', '100', 'fang_guozhen_fangguozhen', 'attacker', 'haikou', 'attacker', { enemyGeneralId: 'haikou_gen_698', from: 'city_qingyuan_zj', troops: 2000 }),
    B('evt_2230', '100', 'qian_d_yudayou', 'attacker', 'haikou', 'attacker', { enemyGeneralId: 'bfe_xu_hai', from: 'city_qingyuan_zj', route: [p('杭州', 30.25, 120.16), p('嘉兴', 30.75, 120.76)], troops: 20000, loserTroops: 4000 }),
    B('evt_2237', '100', 'qi_d_qijiguang', 'attacker', 'haikou', 'attacker', { enemyGeneralId: 'haikou_shouling', from: 'city_qingyuan_zj', route: [p('临海', 28.66, 121.42)], troops: 3000, loserTroops: 1500 }),
    B('evt_2240', '100', 'qi_d_qijiguang', 'attacker', 'haikou', 'attacker', { enemyGeneralId: 'haikou_shouling', from: 'city_taizhou_zj', city: at('city_pinghaiwei', 'haikou', 'ming_d'), route: [p('永嘉', 28, 120.7), p('冶城', 26.07, 119.3)], troops: 30000, loserTroops: 8000 }),
    // ── 第 101 棒 ──
    B('evt_2231', '101', 'aki_maoliyuanjiu', 'attacker', 'ouchi', 'attacker', { enemyGeneralId: 'bfe_sue_harutaka', from: 'city_yoshida', troops: 7000 }),
    B('evt_2236', '101', 'owari_zhitianxinchang', 'attacker', 'imagawa', 'attacker', { enemyGeneralId: 'jinchuan_jinchuanyiyuan', from: 'city_atsuta', troops: 3000 }),
    B('evt_2238', '101', 'echigo_shangshanqianxin', 'attacker', 'takeda', 'draw', { enemyGeneralId: 'kai_wutianxinxuan', from: 'city_kasugayama', troops: 16000 }),
    B('evt_2248', '101', 'owari_zhitianxinchang', 'attacker', 'asai', 'attacker', { enemyGeneralId: 'asai_gen_699', from: 'city_kyoto', route: [], troops: 30000, loserTroops: 19500 }),
    B('evt_2251', '101', 'kai_wutianxinxuan', 'attacker', 'tokugawa', 'attacker', { enemyGeneralId: 'edo_dechuanjiakang', from: 'city_tsutsujigasaki', city: at('city_hamamatsu', 'tokugawa', 'tokugawa'), route: [p('高岛', 36.0138, 137.9662), p('饭田', 35.51, 137.82)], troops: 30000, loserTroops: 12500 }),
    B('evt_2253', '101', 'takeda_gen_700', 'attacker', 'oda', 'defender', { enemyGeneralId: 'owari_zhitianxinchang', from: 'city_tsutsujigasaki', route: [p('饭田', 35.51, 137.82)], troops: 30000, loserTroops: 15000 }),
    B('evt_2255', '101', 'echigo_shangshanqianxin', 'attacker', 'oda', 'attacker', { enemyGeneralId: 'oda_gen_701', from: 'city_kasugayama', route: [p('七尾城', 37.01, 136.98)], troops: 30000 }),
    B('evt_2260', '101', 'gen_akechi_mitsuhide', 'attacker', 'oda', 'attacker', { enemyGeneralId: 'owari_zhitianxinchang', from: 'city_kyoto', city: at('city_kyoto', 'oda', 'akechi'), troops: 13000, loserTroops: 1100 }),
    B('evt_2261', '101', 'gen_akechi_mitsuhide', 'defender', 'toyotomi', 'attacker', { enemyGeneralId: 'hashiba_fengchenxiuji', from: 'city_kyoto', city: at('city_kyoto', 'oda', 'toyotomi'), troops: 30000, loserTroops: 13000 }),
    B('evt_2263', '101', 'edo_dechuanjiakang', 'defender', 'toyotomi', 'defender', { enemyGeneralId: 'hashiba_fengchenxiuji', from: 'city_hamamatsu', troops: 30000 }),
    B('evt_2269', '101', 'hashiba_fengchenxiuji', 'attacker', 'hojo', 'attacker', { enemyGeneralId: 'hojo_gen_702', from: 'city_atsuta', city: at('city_hakone', 'hojo', 'tokugawa'), route: [p('浜松城', 34.71, 137.73), p('骏府', 34.97, 138.38)], troops: 30000 }),
    // ── 第 102 棒 ──
    B('evt_2262', '102', 'manzhou_nuerhachi', 'attacker', 'nikan_wailan', 'attacker', { enemyGeneralId: 'haixi_nvzhen_gen_703', from: 'city_hetuala', city: at('city_hetuala', 'nikan_wailan', 'manzhou_d'), troops: 1000 }),
    B('evt_2271', '102', 'toyotomi_gen_704', 'defender', 'joseon', 'attacker', { enemyGeneralId: 'sambyeol_lishunchen', from: 'city_gimhae', troops: 7000 }),
    B('evt_2272', '102', 'ming_d_gen_39', 'attacker', 'bobai_jun', 'attacker', { enemyGeneralId: 'bobai_jun_gen_705', from: 'city_yulin', city: at('city_xingqingfu2', 'bobai_jun', 'ming_d'), route: [p('统万城', 38.024286, 109.14917), p('回乐', 37.998341, 106.295471)], troops: 30000 }),
    B('evt_2273', '102', 'ming_d_gen_39', 'attacker', 'toyotomi', 'attacker', { enemyGeneralId: 'toyotomi_gen_706', from: 'city_xingqingfu2', city: at('city_pyongyang', 'toyotomi', 'joseon'), route: [p('北京', 39.9, 116.41), p('山海关', 40, 119.8), p('宁远城', 40.618, 120.72), p('龙湾', 40.1967, 124.5306)], troops: 30000, loserTroops: 22500 }),
    B('evt_2277', '102', 'sambyeol_lishunchen', 'defender', 'toyotomi', 'defender', { enemyGeneralId: 'bfe_todo_takakage', from: 'city_suncheon_k', route: [], troops: 1800 }),
    B('evt_2278', '102', 'sambyeol_lishunchen', 'attacker', 'shimazu', 'attacker', { enemyGeneralId: 'shimazu_gen_707', from: 'city_jindo', route: [p('古今岛', 34.42, 126.85), p('顺天', 34.9652, 127.4991)], troops: 20000 }),
    // ── 第 103 棒 ──
    B('evt_2281', '103', 'edo_dechuanjiakang', 'attacker', 'toyotomi', 'attacker', { enemyGeneralId: 'gen_ishida_mitsunari', from: 'city_edo', route: [p('骏府', 34.97, 138.38), p('浜松城', 34.71, 137.73), p('宫宿', 35.12, 136.95)], troops: 30000 }),
    B('evt_2296', '103', 'edo_dechuanjiakang', 'attacker', 'sanada', 'attacker', { enemyGeneralId: 'sanada_d_zhentianxingcun', from: 'city_kyoto', city: at('city_osaka', 'toyotomi', 'tokugawa'), troops: 30000 }),
    // ── 第 104 棒 ──
    B('evt_2300', '104', 'manzhou_nuerhachi', 'defender', 'ming_d', 'defender', { enemyGeneralId: 'gen_yang_hao', from: 'city_hetuala', troops: 30000 }),
    B('evt_2307', '104', 'manzhou_nuerhachi', 'attacker', 'ming_d', 'defender', { enemyGeneralId: 'zu_d_yuanchonghuan', from: 'city_shenyang', city: at('city_ningyuan', 'ming_d', 'ming_d'), route: [p('广宁', 41.6, 121.8), p('棘城', 41.58, 121.055), p('徒河', 41.12, 121.14)], troops: 20000 }),
    // ── 第 105 棒 ──
    B('evt_2310', '105', 'zu_d_yuanchonghuan', 'defender', 'manzhou_d', 'defender', { enemyGeneralId: 'aisin_d_huangtaiji', from: 'city_ningyuan', city: at('city_beijing', 'ming_d', 'ming_d'), route: [p('山海关', 40, 119.8), p('蓟州', 40.05, 117.4)], relief: true, troops: 9000 }),
    B('evt_2322', '105', 'gen_hong_chengchou', 'defender', 'manzhou_d', 'attacker', { enemyGeneralId: 'aisin_d_huangtaiji', from: 'city_ningyuan', troops: 30000 }),
    B('evt_2325', '105', 'dashun_lizicheng', 'attacker', 'ming_d', 'attacker', { enemyGeneralId: 'sunqin_sunchuanting', from: 'city_nanyang', city: at('city_tongguan', 'ming_d', 'dashun'), route: [p('洛阳', 34.62, 112.45), p('函谷关', 34.615131, 110.915222)], troops: 30000 }),
    B('evt_2326', '105', 'dashun_lizicheng', 'attacker', 'ming_d', 'attacker', { enemyGeneralId: 'ming_d_gen_708', from: 'city_tongguan', city: at('city_beijing', 'ming_d', 'manzhou_d'), route: [p('临汾', 36.088, 111.516724), p('晋阳', 37.87, 112.55), p('雁门关', 39.19, 112.87), p('大同', 40.08, 113.3), p('宣化', 40.609, 115.052), p('居庸关', 40.28, 116.06)], troops: 30000 }),
    B('evt_2327', '105', 'dashun_lizicheng', 'attacker', 'manzhou_d', 'defender', { enemyGeneralId: 'manzhou_d_duoergun', from: 'city_beijing', city: at('city_shanhaiguan', 'manzhou_d', 'manzhou_d'), route: [p('无终', 39.95, 117.4), p('肥如', 39.89, 118.89)], troops: 30000 }),
    B('evt_2329', '105', 'manzhou_d_gen_709', 'attacker', 'ming_d', 'attacker', { enemyGeneralId: 'suzhou_d_shikefa', from: 'city_bianliang', city: at('city_yangzhou', 'ming_d', 'manzhou_d'), route: [p('商丘', 34.41, 115.66), p('符离', 33.65, 116.97), p('盱眙', 33.011, 118.497)], troops: 25000, loserTroops: 10000 }),
    B('evt_2337', '105', 'guizhou_lidingguo', 'attacker', 'manzhou_d', 'attacker', { enemyGeneralId: 'manzhou_d_gen_710', from: 'city_zhenyuan', city: at('city_lingqu', 'manzhou_d', 'longwu'), route: [p('宝庆', 27.24, 111.47)], troops: 30000 }),
    B('evt_2338', '105', 'guizhou_lidingguo', 'defender', 'manzhou_d', 'defender', { enemyGeneralId: 'gen_nikan', from: 'city_lingqu', city: at('city_linzheng', 'longwu', 'longwu'), troops: 30000 }),
    // 兵力：郑成功 20000 攻，荷兰揆一守军史载约 2000 人（含爪哇等增援）→ 败方 2000
    B('evt_2348', '105', 'ming_zheng_zhengchenggong', 'attacker', 'nidelan', 'attacker', { enemyGeneralId: 'bfe_coyett', from: 'city_zhangzhou', city: at('city_tainan', 'nidelan', 'ming_zheng'), route: [p('澎湖', 23.5, 119.5)], troops: 25000, loserTroops: 1745 }),
    // ── 第 106 棒 ──
    B('evt_2530', '106', 'gesake_khmelnytsky', 'attacker', 'bolan', 'attacker', { enemyGeneralId: 'bfe_potocki', from: 'city_zhapoluore', route: [], troops: 8500, loserTroops: 4250 }),
    B('evt_2531', '106', 'gesake_khmelnytsky', 'attacker', 'bolan', 'attacker', { enemyGeneralId: 'bolan_gen_135', from: 'city_zhapoluore', route: [], troops: 20500, loserTroops: 12000 }),
    B('evt_2532', '106', 'gesake_khmelnytsky', 'attacker', 'bolan', 'attacker', { enemyGeneralId: 'bolan_gen_138', from: 'city_cherkasy', route: [p('白采尔科维', 49.8, 30.11), p('兹巴拉日', 49.67, 25.78)], troops: 30000 }),
    B('evt_2533', '106', 'gesake_khmelnytsky', 'defender', 'bolan', 'attacker', { enemyGeneralId: 'bolan_gen_138', from: 'city_jialiqi', route: [p('布罗德', 50.08, 25.15)], troops: 30000 }),
    // ── 第 107 棒 ──
    B('evt_2350', '107', 'habusibao_gen_41', 'defender', 'osman', 'defender', { enemyGeneralId: 'osman_gen_713', from: 'city_weiyeena', route: [p('肖普朗', 47.68, 16.59), p('克尔门德', 47.01, 16.6)], troops: 27000 }),
    // ── 第 108 棒 ──
    B('evt_2359', '108', 'bolan_suobiesiji', 'attacker', 'osman', 'attacker', { enemyGeneralId: 'osman_gen_714', from: 'city_liweifu', city: at('city_khotyn', 'osman', 'bolan'), route: [p('加利奇', 49.12, 24.72)], troops: 29526 }),
    B('evt_2369', '108', 'bolan_suobiesiji', 'attacker', 'osman', 'attacker', { enemyGeneralId: 'gen_kara_mustafa', from: 'city_khotyn', city: at('city_weiyeena', 'habusibao', 'habusibao'), route: [p('奥尔穆茨', 49.59, 17.25), p('坎普堡', 48.4, 15.7)], troops: 30000 }),
    B('evt_2373', '108', 'habusibao_gen_718', 'defender', 'osman', 'defender', { enemyGeneralId: 'osman_gen_717', from: 'city_budapeisi', route: [p('巴亚', 46.18, 18.95)], troops: 30000 }),
    B('evt_2374', '108', 'bafaliya_gen_719', 'attacker', 'osman', 'attacker', { enemyGeneralId: 'osman_gen_720', from: 'city_budapeisi', city: at('city_belgrade', 'osman', 'habusibao'), route: [p('巴亚', 46.18, 18.95), p('奥西耶克', 45.56, 18.7), p('西尔米乌姆', 44.97, 19.61)], troops: 30000, loserTroops: 27500 }),
    B('evt_2377', '108', 'habusibao_gen_721', 'attacker', 'osman', 'attacker', { enemyGeneralId: 'osman_gen_722', from: 'city_budapeisi', route: [p('巴亚', 46.18, 18.95), p('奥西耶克', 45.56, 18.7), p('西尔米乌姆', 44.97, 19.61)], troops: 26500 }),
    B('evt_2383', '108', 'habusibao_eugene', 'attacker', 'osman', 'attacker', { enemyGeneralId: 'bfe_mustafa_ii', from: 'city_budapeisi', route: [p('巴亚', 46.18, 18.95)], troops: 30000 }),
    B('evt_2384', '108', 'bolan_gen_724', 'defender', 'kelimiya_han', 'defender', { enemyGeneralId: 'kelimiya_han_gen_723', from: 'city_liweifu', route: [], troops: 6000 }),
    // ── 第 108B 棒 ──
    B('evt_2357', '108B', 'ahaomu_laqite', 'defender', 'mowoer', 'defender', { enemyGeneralId: 'mowoer_ramsingh', from: 'city_geergang', route: [p('卡利亚博尔', 26.54, 92.93)], troops: 30000 }),
    // ── 第 109 棒 ──
    B('evt_2372', '109', 'manzhou_d_sabusu', 'attacker', 'eluosi_diguo', 'attacker', { enemyGeneralId: 'eluosi_diguo_gen_725', from: 'city_bukui', city: at('city_yakesa', 'eluosi_diguo', 'eluosi_diguo'), route: [p('莫尔根', 49.176, 125.228), p('瑷珲', 50.25, 127.5), p('呼玛', 51.72, 126.65)], troops: 2100, loserTroops: 1000 }),
    B('evt_2376', '109', 'bfe_fuquan', 'attacker', 'zhunge', 'attacker', { enemyGeneralId: 'oirat_ming_gaerdan', from: 'city_beijing', route: [p('古北口', 40.69, 117.16), p('马盂山', 41.01735, 118.699036)], troops: 30000, loserTroops: 20000 }),
    B('evt_2382', '109', 'manzhou_d_gen_726', 'attacker', 'zhunge', 'attacker', { enemyGeneralId: 'oirat_ming_gaerdan', from: 'city_guihua', route: [p('武川镇', 41.2661, 111.1322), p('库伦', 47.92, 106.84)], troops: 14000 }),
    // ── 第 110 棒 ──
    B('evt_2406', '110', 'bfe_tsering_dondub', 'attacker', 'khoshut', 'attacker', { enemyGeneralId: 'khoshut_lhasang', from: 'city_yili', city: at('city_luoxie', 'khoshut', 'oirat_ming'), route: [p('拨换城', 41.17, 80.25), p('于阗', 37.1, 79.92), p('萨迦', 29.101759, 87.665405), p('江孜', 28.92, 89.59)], troops: 6000 }),
    B('evt_2408', '110', 'bfe_tsering_dondub', 'defender', 'manzhou_d', 'attacker', { enemyGeneralId: 'qinghai_yuezhongqi', from: 'city_luoxie', city: at('city_jiamachikang', 'zhunge', 'manzhou_d'), troops: 27500, loserTroops: 3000 }),
    B('evt_2410', '110', 'qinghai_yuezhongqi', 'attacker', 'khoshut', 'attacker', { enemyGeneralId: 'gen_lobsang_danjin', from: 'city_qingtang', route: [p('伏俟城', 36.76089, 99.742126), p('台吉乃尔', 36.4266, 94.896)], troops: 5000 }),
    // ── 第 111 棒 ──
    B('evt_2412', '111', 'gen_furdan', 'defender', 'zhunge', 'attacker', { enemyGeneralId: 'dzungar_galedanceling', from: 'city_kobdo', route: [p('索果克', 48.35, 89.65)], troops: 25000, loserTroops: 10500 }),
    B('evt_2413', '111', 'wuli_d_celeng', 'defender', 'zhunge', 'defender', { enemyGeneralId: 'bfe_xiaoceling', from: 'city_zhabuhanjuntai', route: [p('乌城', 47.74, 96.84), p('哈拉和林', 47.137441, 103.035278)], troops: 20000 }),
    // ── 第 112 棒 ──
    B('evt_2431', '112', 'huite_amuersana', 'attacker', 'zhunge', 'attacker', { enemyGeneralId: 'zhunge_gen_727', from: 'city_kobdo', route: [p('布尔根', 46.09, 91.53), p('迪化城', 43.735353, 87.574768), p('固尔札', 43.901854, 81.315308)], troops: 1000 }),
    B('evt_2437', '112', 'agui', 'attacker', 'khoja', 'attacker', { enemyGeneralId: 'khoja_gen_728', from: 'city_kungang', city: at('city_shache', 'khoja', 'manzhou_d'), route: [p('拨换城', 41.17, 80.25), p('阿合奇', 40.3, 79.05), p('握瑟德', 39.77, 78.56)], troops: 7600 }),
    // ── 第 112B 棒 ──
    B('evt_2440', '112B', 'dulan_d_aihamaide', 'attacker', 'taimier', 'attacker', { enemyGeneralId: 'gen_sadashivrao', from: 'city_kandaha', route: [p('喀布尔', 34.55, 69.2), p('白沙瓦', 34.01, 71.52), p('阿托克', 33.7666, 72.3608), p('拉合尔', 31.55, 74.35), p('安巴拉', 30.38, 76.78)], troops: 30000 }),
    // ── 第 113 棒 ──
    B('evt_2433', '113', 'konbaung_yongjiya', 'attacker', 'restored_hanthawaddy', 'attacker', { enemyGeneralId: 'gen_binnya_dala', from: 'city_shwebo', city: at('city_bago', 'restored_hanthawaddy', 'konbaung'), route: [p('因瓦', 21.85, 96.0667), p('蒲甘', 21.207449, 94.894409), p('室利差罗', 18.8333, 95.25)], troops: 30000, loserTroops: 20000 }),
    B('evt_2443', '113', 'siam_zhengxin', 'attacker', 'konbaung', 'attacker', { enemyGeneralId: 'konbaung_gen_729', from: 'city_chanthaburi', city: at('city_ayutthaya', 'konbaung', 'thonburi'), route: [p('罗勇', 12.68, 101.28), p('春武里', 13.36, 100.98)], troops: 5000, loserTroops: 3000 }),
    B('evt_2444', '113', 'gen_maha_thiha_thura', 'attacker', 'manzhou_d', 'attacker', { enemyGeneralId: 'gen_mingrui', from: 'city_ava', troops: 12000 }),
    B('evt_2446', '113', 'gen_maha_thiha_thura', 'defender', 'manzhou_d', 'draw', { enemyGeneralId: 'agui', from: 'city_ava', city: at('city_kaungton', 'konbaung', 'konbaung'), relief: true, troops: 20000 }),
    // ── 第 114A 棒 ──
    B('evt_2448', '114A', 'tuerhute_wobaxi', 'attacker', 'eluosi_diguo', 'attacker', { enemyGeneralId: 'eluosi_diguo_gen_730', from: 'city_chalijin', route: [p('乌拉尔斯克', 51.23, 51.37), p('奥伦堡', 51.77, 55.1), p('图尔盖', 49.63, 63.5)], troops: 10000, loserTroops: 3600 }),
    // ── 第 114B 棒 ──
    B('evt_2451', '114B', 'agui', 'attacker', 'jinchuan_g', 'attacker', { enemyGeneralId: 'bfe_sonom', from: 'city_chengdu', city: at('city_leweizhai', 'jinchuan_g', 'manzhou_d'), route: [p('美诺寨', 31, 102.4), p('勒乌围', 31.812147, 101.931152)], troops: 30000, loserTroops: 2000 }),
    B('evt_2456', '114B', 'xingan_hailancha', 'attacker', 'shuntian', 'attacker', { enemyGeneralId: 'shuntian_linshuangwen', from: 'city_qingjingsi', city: at('city_zhuluo', 'manzhou_d', 'manzhou_d'), route: [p('承天', 22.99, 120.2)], troops: 14000 }),
    B('evt_2459', '114B', 'xingan_hailancha', 'attacker', 'gurkha', 'attacker', { enemyGeneralId: 'gurkha_baduersaye', from: 'city_chengdu', city: at('city_kathmandu', 'gurkha', 'gurkha'), route: [p('打箭炉', 30.05, 101.96), p('理塘宗', 30, 100.27), p('巴塘', 30, 99.1), p('逻些', 29.65, 91.1), p('桑珠孜', 29.303155, 88.862915), p('定日', 28.66, 87.12)], troops: 6000 }),
    // ── 第 115A 棒 ──
    B('evt_2464', '115A', 'bfe_agha_mohammad', 'attacker', 'gelujiya', 'attacker', { enemyGeneralId: 'gelujiya_erekle_ii', from: 'city_leiyi', city: at('city_dibilisi', 'gelujiya', 'qiajia'), route: [p('大不里士', 38.08, 46.29)], troops: 30000, loserTroops: 5000 }),
    // ── 第 115B 棒 ──
    B('evt_2463', '115B', 'bolinixiya_kameihameiha', 'attacker', 'maoyi', 'attacker', { enemyGeneralId: 'maoyi_gen_743', from: 'city_lahaina', city: at('city_honolulu', 'maoyi', 'xiaweiyi'), troops: 13000, loserTroops: 8500 }),
    B('evt_2471', '115B', 'nguyen_guangnan_ruanfuying', 'attacker', 'xishan', 'attacker', { enemyGeneralId: 'yuenan_ruanguangzuan', from: 'city_giadinh', city: at('city_fuchun', 'xishan', 'yuenan'), route: [p('芽庄', 12.24, 109.19)], troops: 20000 }),
    // ── 第 116 棒 ──
    B('evt_2487', '116', 'xike_lanjite', 'attacker', 'dulan_d', 'attacker', { enemyGeneralId: 'dulan_muzaffarkhan', from: 'city_laheer', city: at('city_malisi', 'dulan_d', 'xike'), route: [p('萨希瓦尔', 30.67, 73.11), p('图兰巴', 30.53, 72.24)], troops: 20000 }),
    B('evt_2491', '116', 'pangzha_halixinge', 'attacker', 'dulan_d', 'attacker', { enemyGeneralId: 'dulan_azimuhan', from: 'city_laheer', city: at('city_baishawa', 'barakzai_afghan', 'xike'), route: [p('古杰兰瓦拉', 32.16, 74.19), p('蒙格', 32.64744, 73.50914), p('阿托克', 33.7666, 72.3608)], troops: 22500 }),
    B('evt_2499', '116', 'xike_gen_732', 'defender', 'buliedian', 'attacker', { enemyGeneralId: 'buliedian_gen_731', from: 'city_laheer', route: [p('费罗兹普尔', 30.93, 74.61)], troops: 20000 }),
    // ── 第 117 棒 ──
    B('evt_2502', '117', 'taiping_yangxiuqing', 'attacker', 'manzhou_d', 'attacker', { enemyGeneralId: 'manzhou_d_gen_733', from: 'city_changsha', city: at('city_wuchang', 'manzhou_d', 'taiping'), route: [p('湘阴', 28.69, 112.88), p('巴陵', 29.35, 113.13), p('蒲圻', 29.72, 113.88)], troops: 30000, loserTroops: 10000 }),
    B('evt_2505', '117', 'taiping_shidakai', 'attacker', 'manzhou_d', 'attacker', { enemyGeneralId: 'gen_zengguofan', from: 'city_wancheng', route: [p('彭泽', 29.9, 116.55)], troops: 30000, loserTroops: 25000 }),
    B('evt_2509', '117', 'taiping_gen_734', 'attacker', 'manzhou_d', 'attacker', { enemyGeneralId: 'manzhou_d_gen_735', from: 'city_wancheng', route: [p('大通', 30.8188, 117.7762), p('庐江', 31.26, 117.29)], troops: 30000, loserTroops: 6000 }),
    B('evt_2513', '117', 'taiping_gen_736', 'defender', 'manzhou_d', 'attacker', { enemyGeneralId: 'bfe_zengguoquan', from: 'city_wancheng', city: at('city_wancheng', 'taiping', 'manzhou_d'), troops: 30000 }),
    B('evt_2517', '117', 'bfe_zengguoquan', 'attacker', 'taiping', 'attacker', { enemyGeneralId: 'gen_li_xiucheng', from: 'city_wancheng', city: at('city_nanjing', 'taiping', 'manzhou_d'), route: [p('大通', 30.8188, 117.7762), p('姑孰', 31.55, 118.47)], troops: 30000, loserTroops: 10000 }),
];
