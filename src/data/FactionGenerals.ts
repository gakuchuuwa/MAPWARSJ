/**

 * 势力将领：势力史实将领档案（一势力一将领一立绘，AI 也有）。

 *

 * 设计定案（GAME_DIRECTION.md；录入 AGENTS §2.2.0）：

 *   **一切以据点为基准**录入势力/武将；档案绑 factionId 仅为实现索引。

 *   **出场**：将/精随 **据点 cityId**（`getCityAnchoredGeneral`）；旗号随占城。

 *   例：长子→上党→白起；天水→秦→嬴稷（各城独立，禁止因白起反推秦@长子）。

 *   **互斥**——军团已带将则据点守城不得再掷将；城防已掷将则军团不得再带；共用 `City.spawnGeneralUsed`。

 *   番号随城见 ExpeditionLegions.CITY_ELITE_LEGIONS / getLegionEliteLegionName。

 *

 * 载体规则（LegionManager 维护）：

 *   锚点据点范围内，**同一将领**不能同时挂在军团与城防；全局仍守「一势力同时仅一支军团扛将」。

 *

 * 武将技生效：GeneralSkillCombat 门禁只看「军团是否带 generalId 且该 id 有档案」，

 *   不再要求跟随/远征——故 AI 将领同样触发，攻守双方各自结算。

 *

 * ── 添加新将领（三步）────────────────────────────────────────

 *   1. 本表加一行：factionId → { generalId, generalName, portrait }

 *      portrait = 专图预留路径（通常 {政权夹}/{factionId}_{generalId}.png）；无文件时

 *      自动 fallback：政权夹随机 → 文化夹随机（见 AGENTS.md §十三，禁止跨区乱抽）

 *   2. general-skills/profiles.ts 的 GENERAL_PROFILES 加 generalId 的武将技档案（不加则技能不触发）

 *   3. 立绘 PNG → 写入对应素材夹 <code>{generalId}.png</code>（F2 绑定）；F2 可校正位置

 *

 * 红线：一势力一将领；专图文件名全局唯一；fallback 仅限本政权夹与本文化夹。

 */

import { resolveGeneralPortraitPath, registerPortraitPathRuntime } from '../config/portrait_defaults';

import { eventGenerals, eventFactionAt } from './chronicle/EventGenerals';
import { getBattlefieldCharacter } from './BattlefieldCharacters';

import { isGeneralOnStage, getGameMode, getCurrentStageYear, setGeneralFactionStartProvider } from './generalOnStage';
import { FACTION_SPAN } from './FactionLifeYears';
import { getGeneralProfile } from './general-skills/profiles';
import { CITIES_V2 } from './cities_v2';
import { LEVEL_2_CIV_62_LEGIONS } from './level2Civ62Legions';
import { FACTIONS } from './factions';
import { namelessGeneralName } from './namelessGenerals';

export interface FactionGeneral {

    /** 将领 id（须在 GENERAL_PROFILES 有档案，否则武将技不触发） */

    generalId: string;

    /**
     * 🔴 [2026-10-23 主人改机制] **武将挂在哪个据点** ＝ `cityId`。
     * 据点出将一律按 `cityId` 筛（`getCityAnchoredGenerals`），不再按据点的势力取整份名单；
     * 归并势力时只改 `factionId`，`cityId` 不动（挪武将是另一个任务）。
     */

    cityId?: string;

    /** 将领名（军情/日志显示） */

    generalName: string;

    /** 将领立绘路径 */

    portrait: string;

    /**

     * 武将专属精锐番号（2026-10-19 主人定：「一个据点，一个势力，可以多个武将，一个武将一支精锐」）。

     * 同一据点/势力下有多位武将时，每位武将各有专属精锐番号；未填则自动继承该势力精锐表的番号。

     */

    eliteName?: string;

    /** 武将专属精锐档位（0..4 对应 T0..T4；未填则回落到精锐表档位） */

    eliteTier?: 0 | 1 | 2 | 3 | 4;

    /**

     * 武将所属军团名（🔴 [2026-10-19 主人令「一个武将要有一个对应的军团」]）。

     * 军团 = 四时代 × 建筑文化；武将的军团 = 他的时代 × 所在据点的建筑文化。

     * 未填 = 与势力表（FACTION_COMPOSITIONS）挂的军团相同；同一势力里时代不同的武将才在此各写自己的军团。

     */

    legionName?: string;

    /**

     * 🔴 [2026-10-20 主人令「一个据点多个武将，一个武将一个势力，哪个武将登场挂哪个势力的旗帜」]

     * 武将自己的势力（**只用于显示**）：他带兵 / 守城 / 剧本出场时，军团旗、染色、势力名走这个势力；

     * **不改据点归属**（据点仍是原来那个势力）、不改军团编制、不改 AI 归属。

     * 不填 = 跟据点势力（旧行为）。

     */

    factionId?: string;

}

/** factionId → 开局将领。先做秦/白起跑通，其余知名势力逐个补。 */

export const FACTION_GENERALS: Readonly<Record<string, FactionGeneralEntry>> = {
    sumuroyi: [
        { generalId: 'sumuroyi_sumuroy', factionId: 'sumuroyi', cityId: 'city_palapag', generalName: '苏穆罗伊', portrait: '/assets/MALAY/sumuroyi_sumuroy.webp', eliteName: '萨马义勇', eliteTier: 4 },   // 🔴 [2026-11-05 补将] 1649 年萨马岛起义领袖，帕拉帕格起事（生年为估算）；普将
    ],
    xiwasi: [
        { generalId: 'xiwasi_burhandin', factionId: 'xiwasi', cityId: 'city_sivas', generalName: '布尔汉丁', portrait: '/assets/TURKS/xiwasi_burhandin.webp', eliteName: '锡城突骑', eliteTier: 4 },   // 🔴 [2026-11-05 补将] 卡迪布尔汉丁，1381 年起以锡瓦斯称苏丹，镇守并扩张安纳托利亚中部；普将，待核实实名敌帅胜绩
    ],
    mengguqieke: [
        { generalId: 'mengguqieke_bahramshah', factionId: 'mengguqieke', cityId: 'city_erzincan', generalName: '巴赫拉姆沙', portrait: '/assets/TURKS/mengguqieke_bahramshah.webp', eliteName: '埃城突骑', eliteTier: 4 },   // 🔴 [2026-11-05 补将] 门古切克埃尔津詹支君主（约 1155–1225），以埃尔津詹为治所；普将
    ],
    hulumusi: [
        // 阿塔（约1450–1512，Khwaja Ata，忽鲁谟斯首相兼守城总指挥，1507年率军民修筑要塞保卫霍尔木兹海峡）→ 霍尔木兹（ORIE）
        { generalId: 'hulumusi_ata', factionId: 'hulumusi', cityId: 'city_hormuz', generalName: '阿塔', portrait: '/assets/PERSIAN/hulumusi_ata.webp', eliteName: '霍尔木兹弓兵', eliteTier: 4 },
    ],

    bolinixiya: [
        {
            generalId: 'bolinixiya_isokelekel',
            generalName: '伊索克勒克尔',
            factionId: 'bonape',
            cityId: 'city_nanmadol',
            eliteName: '南马都尔海卫',
            eliteTier: 4,
            portrait: '/assets/MALAY/bolinixiya_yisuokelekeer.webp'
        },
        // 波马雷（约1742–1803，波马雷一世，统一大溪地与周边群岛建立波马雷王朝）→ 大溪地（MALAY）
        { generalId: 'bolinixiya_baomalei', factionId: 'bolinixiya', cityId: 'city_tahiti', generalName: '波马雷', portrait: '/assets/MALAY/bolinixiya_baomalei.webp', eliteName: '大溪地武士', eliteTier: 4 },
        // 🔴 [2026-10-25 主人定「B」无文字时代传说人物入将] 霍图·玛图阿：拉帕努伊（复活节岛）口述史载首位最高阿里伊国王；史源转述、传说成分；普将；立绘留空
        // 莫莫（约1100–1170，Tuʻi Tonga Momo，图伊汤加帝国第10代国王，组建远洋双体战舟舰队将汤加海上霸权扩至萨摩亚与斐济）→ 穆阿（MALAY）
        // 卡美哈梅哈（1758–1819，Kamehameha I，夏威夷王国开国国王，率军在努阿努悬崖之战征服瓦胡岛统一夏威夷群岛）→ 火奴鲁鲁（MALAY）
        { generalId: 'bolinixiya_kameihameiha', factionId: 'xiaweiyi', cityId: 'city_lahaina', generalName: '卡美哈梅哈', portrait: '/assets/MALAY/bolinixiya_kameihameiha.webp', eliteName: '夏威夷勇士', eliteTier: 4 },
    ],

    latin_empire: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'falanji_baodewen', factionId: 'latin_empire', cityId: 'city_bruges', generalName: '鲍德温九世', portrait: '/assets/FRANKS/falanji_baodewen.webp', eliteName: '拉丁重装骑', eliteTier: 3 },   // 精锐改名（2026-11-07）：原「耶路撒冷王国军」7 字超长；耶路撒冷王国通制王军，鲍德温九世、居伊、鲍德温四世、鲍德温一世四王共用（T2 上限 4 人，故不为凑一对一另编番号）
        { generalId: 'latin_empire_diaili', factionId: 'latin_empire', cityId: 'city_bruges', generalName: '蒂埃里', portrait: '/assets/FRANKS/latin_empire_diaili.webp', eliteName: '佛兰德骑士', eliteTier: 3 },   // 🔴 [2026-11-01 补将·移将] 1205 秋拉丁军残部约140骑士驻鲁西翁，由佛兰德骑士蒂埃里统领，1206-01-31 出城迎战卡洛扬阵亡（尼基塔斯《历史》）｜鲁西翁＝拜占庭据点，将属法兰克系→按③移将：同文化(FRANKS)最近据点罗得城（513km）
    ],
    anjou: [
        { generalId: 'anjou_luyisanshi', factionId: 'anjou', cityId: 'city_avignon', generalName: '路易三世', portrait: '/assets/FRANKS/anjou_luyisanshi.webp', eliteName: '阿维尼翁骑士', eliteTier: 3 },   // 🔴 [2026-11-01 补将·移将] 1432 安茹的路易三世入居科森扎城堡为治所至 1434 卒（安茹朝编年）｜科森扎＝拉丁据点，将属法兰西安茹→按③移将：同文化(FRANKS)最近据点阿维尼翁（1081km）
    ],
    pisa: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'gen_ugolino', factionId: 'pisa', cityId: 'city_pisa', generalName: '乌戈里诺', portrait: '/assets/LATIN/anuo_wugelinuo.webp', eliteName: '比萨海防弩卫', eliteTier: 4 },
        { generalId: 'pisa_manfuleidi', factionId: 'pisa', cityId: 'city_pisa', generalName: '曼弗雷迪', portrait: '/assets/LATIN/pisa_manfuleidi.webp', eliteName: '比萨弩手', eliteTier: 3 },   // 🔴 [2026-11-01 补将·移将] 1324 卢科奇斯泰尔纳之战：比萨多纳里亚蒂科伯爵曼弗雷迪统比萨军并守卡利亚里堡（Castel di Castro）｜卡利亚里＝西西里据点，将属比萨(拉丁)→按②移回势力起源地同文化据点比萨
    ],
    chalkidike: [
        { generalId: 'chalkidike_lasiteniesi', factionId: 'chalkidike', cityId: 'city_aolinsuosi', generalName: '拉斯特涅斯', portrait: '/assets/GREECE/chalkidike_lasiteniesi.webp', eliteName: '奥林索斯精骑', eliteTier: 4 },   // 🔴 [2026-11-01 补将·新建势力] 前348 腓力二世围奥林索斯，骑兵长官拉斯特涅斯主持城防（德摩斯提尼《伪使节辞》265–267）
        { generalId: 'chalkidike_outikelatesi', factionId: 'chalkidike', cityId: 'city_aolinsuosi', generalName: '欧提克拉特斯', portrait: '/assets/GREECE/chalkidike_outikelatesi.webp', eliteName: '奥林索斯精骑', eliteTier: 4 },   // 🔴 [2026-11-01 补将·新建势力] 同任奥林索斯骑兵长官，前348 守城（同上；狄奥多罗斯 XVI.53）
        { generalId: 'chalkidike_aristeus', factionId: 'chalkidike', cityId: 'city_aolinsuosi', generalName: '阿里斯泰乌斯', portrait: '/assets/GREECE/chalkidike_aristeus.webp', eliteName: '奥林索斯精骑', eliteTier: 4 },   // [2026-11-18 编年史补将] 科林斯援波提狄亚主帅，前432年败于卡利亚斯
        { generalId: 'chalkidike_olynthus_shouling', factionId: 'chalkidike', cityId: 'city_aolinsuosi', generalName: '卡尔基季基同盟武将', portrait: '/assets/GREECE/chalkidike_olynthus_shouling.webp', eliteName: '奥林索斯精骑', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前381年奥林索斯城防统帅；原写「奥林索斯统帅」
        { generalId: 'chalkidike_torone_shouling', factionId: 'chalkidike', cityId: 'city_torone', generalName: '卡尔基季基同盟武将', portrait: '/assets/GREECE/chalkidike_torone_shouling.webp', eliteName: '奥林索斯精骑', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前380年托罗尼守将；原写「托罗尼城防统领」
        { generalId: 'chalkidike_potidaea_shouling', factionId: 'chalkidike', cityId: 'city_aolinsuosi', generalName: '卡尔基季基同盟武将', portrait: '/assets/GREECE/chalkidike_potidaea_shouling.webp', eliteName: '奥林索斯精骑', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前363年卡尔基季基驻防司令；原写「托罗尼守帅」
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「托罗尼与波提狄亚守帅」
    ],
    naxos: [
        { generalId: 'naxos_lgedamisi', factionId: 'naxos', cityId: 'city_chimarros', generalName: '吕格达米斯', portrait: '/assets/GREECE/naxos_lgedamisi.webp', eliteName: '纳克索斯重步', eliteTier: 4 },   // 🔴 [2026-11-01 补将·新建势力] 前546–前524 纳克索斯僭主，筑阿波罗神庙与引水渠、统全岛（希罗多德 I.61–64）
        { generalId: 'naxos_shouling', factionId: 'naxos', cityId: 'city_chimarros', generalName: '纳克索斯武将', portrait: '/assets/GREECE/naxos_shouling.webp', eliteName: '纳克索斯重步', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前499/470年纳克索斯城防统帅；原写「纳克索斯守将」
    ],
    phokis: [
        { generalId: 'phokis_feiluomoluosi', factionId: 'phokis', cityId: 'city_deerfei', generalName: '菲洛墨洛斯', portrait: '/assets/GREECE/phokis_feiluomoluosi.webp', eliteName: '福基斯步兵', eliteTier: 4 },   // 🔴 [2026-11-01 补将·新建势力] 前357 袭取德尔斐、筑垒设防并以神殿财宝募兵，据守至前354 战死（狄奥多罗斯 XVI.23–28）
        { generalId: 'phokis_aonuomakusi', factionId: 'phokis', cityId: 'city_deerfei', generalName: '奥诺马库斯', portrait: '/assets/GREECE/phokis_aonuomakusi.webp', eliteName: '福基斯步兵', eliteTier: 4 },   // 🔴 [2026-11-01 补将·新建势力] 前354 继统福基斯军，仍以德尔斐为治所（狄奥多罗斯 XVI.31–35）
    ],
    etruria: [
        { generalId: 'etruria_porsena', factionId: 'etruria', cityId: 'city_bologna', generalName: '拉尔斯波塞纳', portrait: '/assets/LATIN/etruria_porsena.webp', eliteName: '伊特鲁里亚重步', eliteTier: 4 },   // 古典意大利补将：克卢西乌姆王，约前508年围攻罗马、迫签和约（李维 II.9–14）
        { generalId: 'etruria_tolumnius', factionId: 'etruria', cityId: 'city_pisa', generalName: '托鲁姆尼乌斯', portrait: '/assets/LATIN/etruria_tolumnius.webp', eliteName: '维爱盾矛军', eliteTier: 4 },   // 古典意大利补将：维爱王，前438–前437年联合菲德奈抗击罗马（李维 IV.17–19）
    ],
    wuguobu: [
        { generalId: 'wuguobu_hunchang', factionId: 'wuguobu', cityId: 'city_wuguo', generalName: '浑敞', portrait: '/assets/NORTHEAST/wuguobu_hunchang.webp', eliteName: '五国城戍兵', eliteTier: 4 },   // 🔴 [2026-11-01 补将·新建势力] 越里吉（五国头城）世居酋帅，1037 年为其部所讼（《辽史·营卫志下》五国部条）
    ],
    jienei: [
        { generalId: 'jienei_keyikongboluo', factionId: 'jienei', cityId: 'city_jienei', generalName: '科伊孔博罗', portrait: '/assets/AFRICA/jienei_keyikongboluo.webp', eliteName: '杰内城戍兵', eliteTier: 4 },   // 🔴 [2026-11-01 补将·新建势力] 杰内首位穆斯林王，改建杰内大清真寺（《苏丹史》与口述王统）
    ],
    kaabu: [
        { generalId: 'kaabu_dilamakan', factionId: 'kaabu', cityId: 'city_juffure', generalName: '蒂拉马坎', portrait: '/assets/AFRICA/kaabu_dilamakan.webp', eliteName: '卡布尼安乔武士', eliteTier: 4 },   // Tiramakhan Traore，松迪亚塔部将，西征冈比亚河北岸击杀乔洛夫王、开创卡布（口述史）；尼安乔＝卡布的武士贵族
    ],
    kano: [
        { generalId: 'kano_kanajeji', factionId: 'kano', cityId: 'city_kano', generalName: '卡纳杰吉', portrait: '/assets/AFRICA/kano_kanajeji.webp', eliteName: '卡诺棉甲骑', eliteTier: 4 },   // Kanajeji，约1390—1410年在位，始用棉甲铁盔锁子甲，与扎扎乌战于图伦库（《卡诺编年史》）
    ],
    zazzau: [
        { generalId: 'zazzau_amina', factionId: 'zazzau', cityId: 'city_zaria', generalName: '阿米娜', portrait: '/assets/AFRICA/zazzau_amina.webp', eliteName: '扎扎乌千骑', eliteTier: 4 },   // Amina，扎扎乌女王，通说1576—1610年在位，年代有争议
    ],
    bornu: [
        { generalId: 'bornu_aluma', factionId: 'bornu', cityId: 'city_ngazargamu', generalName: '伊德里斯·阿卢马', portrait: '/assets/AFRICA/bornu_aluma.webp', eliteName: '博尔努披甲骑', eliteTier: 4 },   // Idris Alooma，约1571—1603年在位，东征加涅姆布拉拉人；事迹见其教长伊本·富尔图所记
    ],
    ayier: [
        { generalId: 'ayier_agaba', factionId: 'ayier', cityId: 'city_agadez', generalName: '阿加巴', portrait: '/assets/AFRICA/ayier_agaba.webp', eliteName: '图阿雷格驼骑', eliteTier: 4 },   // Muhammad Agabba，1674年败凯比王、取阿德尔，约1687—1721年为苏丹
    ],
    banbala: [
        { generalId: 'banbala_bidun', factionId: 'banbala', cityId: 'city_segou', generalName: '比顿·库利巴利', portrait: '/assets/AFRICA/banbala_bidun.webp', eliteName: '班巴拉通琼军', eliteTier: 4 },   // Bitòn Coulibaly，1712—1755年在位，击退孔格军，立班巴拉帝国
    ],
    balti: [
        { generalId: 'balti_alixieerhan', factionId: 'balti', cityId: 'city_puticheng', generalName: '阿里谢尔汗', portrait: '/assets/TIBET/balti_alixieerhan.webp', eliteName: '斯卡都山卫', eliteTier: 3 },   // 🔴 [2026-11-01 补将·新建势力] 巴尔蒂斯坦马克彭王朝，都斯卡杜（Kharpocho 堡），屡抗莫卧儿（约1580–1625）
    ],
    // 🔴 [2026-11-05 按A执行] 原「清远义军」势力已删（欧南喜只「僭王号，伪署丞相、招讨」，史无国号），并入大元；武将改挂 yuan_d 组，据点仍是清远。
    zhenghe_yijun: [
        { generalId: 'zhenghe_yijun_huanghua', factionId: 'zhenghe_yijun', cityId: 'city_zhenghe', generalName: '黄华', portrait: '/assets/HUGUANG/zhenghe_yijun_huanghua.webp', eliteName: '畲民义军', eliteTier: 3 },   // 🔴 [2026-11-05 按A执行] 势力名改「头陀军」（史称：号头陀军、又称畲军），精锐随之改「畲民义军」避免与势力同名（番号须 3–6 字，故不取 2 字「畲军」；畲、汉民众纷纷归附，故称畲民义军）；至元二十年（1283）十月于政和再起、复宋祥兴年号，据飞凤山，1284 赤岩寨破自焚（《元史》）
    ],
    cueva: [
    { generalId: 'cueva_panjiyake', factionId: 'cueva', cityId: 'city_comagre', generalName: '潘基亚科', portrait: '/assets/MUISCA/cueva_panjiyake.webp', eliteName: '库埃瓦弓手', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 1513 科马格雷酋长之子，告知巴尔沃亚南方有海
    ],
    desheng: [
        { generalId: 'desheng_liutong', factionId: 'desheng', cityId: 'city_yunyang', generalName: '刘通', portrait: '/assets/HUGUANG/desheng_liutong.webp', eliteName: '荆襄流民', eliteTier: 4 },   // 🔴 [2026-11-01 补将] 明成化荆襄流民起义首领，据郧阳、称汉王、建元德胜（《明朝军事史》郧阳地区农民起义）
    ],
    zhangchu: [
        { generalId: 'zhangchu_chensheng', factionId: 'zhangchu', cityId: 'city_huaiyang', generalName: '陈胜', portrait: '/assets/CENTRAL/zhangchu_chensheng.webp', eliteName: '大泽戍卒', eliteTier: 4 },   // 🔴 [2026-11-01 补将] 陈王都陈（宛丘即陈国故都），张楚政权立于陈（《史记·陈涉世家》）；文化随据点＝CENTRAL
        { generalId: 'zhangchu_zhanghe', factionId: 'zhangchu', cityId: 'city_huaiyang', generalName: '张贺', portrait: '/assets/CENTRAL/zhangchu_zhanghe.webp', eliteName: '大泽戍卒', eliteTier: 4 },   // 张楚将，前209年冬陈胜使出军陈西御章邯，战死（02第7321—7323行）
        { generalId: 'zhangchu_zhouwen', factionId: 'zhangchu', cityId: 'city_huaiyang', generalName: '周文', portrait: '/assets/CENTRAL/zhangchu_zhouwen.webp', eliteName: '大泽戍卒', eliteTier: 4 },   // [2026-11-18 编年史补将] 张楚西征军统帅，前209年戏水败于章邯
    ],
    // ── 2026-10-24 环非洲新将（普将：皆为一隅镇守/城邦之主，无战略级胜绩；立绘留空）──
    kilwa: { generalId: 'kilwa_suleiman', generalName: '苏莱曼哈桑', cityId: 'city_kilwa', portrait: '/assets/ORIE/kilwa_suleiman.webp', eliteName: '基尔卫兵', eliteTier: 4 },
    mombasa: { generalId: 'mombasa_yusuf', generalName: '优素福', cityId: 'city_mombasa', portrait: '/assets/ORIE/mombasa_yusuf.webp', eliteName: '蒙巴卫兵', eliteTier: 4 },
    mogadishu: { generalId: 'mogadishu_abubakr', generalName: '阿布伯克尔', cityId: 'city_mogadishu', portrait: '/assets/ORIE/mogadishu_abubakr.webp', eliteName: '摩加卫兵', eliteTier: 4 },
    aquidan: { generalId: 'aquidan_odo', factionId: 'aquidan', cityId: 'city_bordeaux', generalName: '奥多', portrait: '/assets/FRANKS/aquidan_odo.webp', eliteName: '阿奎丹重骑', eliteTier: 2 },
    malindi: { generalId: 'malindi_bashiri', factionId: 'malindi', cityId: 'city_malindi', generalName: '巴希里', portrait: '/assets/ORIE/malindi_bashiri.webp', eliteName: '马林迪长矛兵', eliteTier: 4 },
    zuraid: { generalId: 'zuraid_yasir', generalName: '亚西尔', cityId: 'city_aden', portrait: '/assets/ORIE/zuraid_yaxierbenbilale.webp', eliteName: '祖拉步兵', eliteTier: 4 },
    pattani: { generalId: 'gen_rajah_hijau', factionId: 'pattani', cityId: 'city_pattani', generalName: '拉者伊祖', portrait: '/assets/MALAY/gen_rajah_hijau.webp', eliteName: '大年御象军', eliteTier: 2 },

    // 🔴 [2026-09-07] 下面 5 位是新建美洲文化区的开局武将。portrait 一律留空 —— 

    //    我（AI）一张图都没看过，绝不凭空编专属立绘路径（曾编过 /assets/IROQUOIS/... 之类根本不存在的夹）。

    //    留空＝走文化池回落（见 resolveGeneralPortraitPath）。等主人放图后再按约定填：

    //    **势力key_中文名拼音.png**（例：恺撒→luoma_diguo_kaisa.png、柯沙玛因→ayinu_ezo_keshamayin.png），

    //    不是英文转写。文件放进该区的物理立绘夹，不许跨区借图。

    ayinu_ezo: [

        { generalId: 'ayinu_hushemoquan', factionId: 'ayinu_ezo', cityId: 'city_katsuyama', generalName: '胡奢魔犬', portrait: '/assets/JAPAN/ayinu_hushemoquan.webp', eliteName: '阿伊努弓手', eliteTier: 4 },

        { generalId: 'beihai_shamusheyun', factionId: 'ayinu_ezo', cityId: 'city_zonggu', generalName: '沙牟奢允', portrait: '/assets/JAPAN/beihai_shamusheyun.webp', eliteName: '虾夷弓兵', eliteTier: 3 },

    ],

    yiluokui: [   // 🔴 [2026-10-26] 三级专用军团（易洛魁战士）
        { generalId: 'gen_hiawatha', cityId: 'city_onondaga', generalName: '海华沙', portrait: '/assets/AMERICA/gen_hiawatha.webp', legionName: '城堡时代易洛魁军团', eliteName: '长屋之盾', eliteTier: 3 }, // 🔴 [2026-11-27 UU27] bf_onondaga→city_onondaga
        // 🔴 [2026-11-09 主人令「每个军团都要有势力和武将」「对不上的可以新建势力」]
        // 约瑟夫·布兰特（1743–1807，莫霍克战酋，美国独立战争中率易洛魁四族随英军作战）｜势力 易洛魁联盟｜据点 奥农多加（AMERICA，联盟会议地）｜普将｜精锐「莫霍克战士」T4｜立绘留空
        { generalId: 'bfe_joseph_brant', factionId: 'yiluokui', cityId: 'city_onondaga', generalName: '约瑟夫布兰特', portrait: '/assets/AMERICA/bfe_joseph_brant.webp', legionName: '城堡时代易洛魁军团', eliteName: '莫霍克战士', eliteTier: 4 }, // 🔴 [2026-11-27 UU27] bf_onondaga→city_onondaga
    ],

    qimu: [
        { generalId: 'gen_minchancaman', cityId: 'city_chanchan', generalName: '明查凯曼', portrait: '/assets/INCA/gen_minchancaman.webp', eliteName: '昌昌城卫', eliteTier: 4 },

        { generalId: 'bfe_taycanamo', factionId: 'qimu', cityId: 'city_chanchan', generalName: '塔卡伊纳莫', portrait: '/assets/INCA/bfe_taycanamo.webp', eliteName: '奇穆矛兵', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 early_chimu 块
    ],
    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 early_chimu 块已并入 qimu

    tuotuonake: [   // [2026-12-26 主人问「搭配的对吗」核史] 奇科马卡特是森波阿拉的托托纳克酋长，不是塔拉斯科人
        { generalId: 'gen_chicomacatl', cityId: 'city_veracruz', generalName: '奇科马卡特', portrait: '/assets/AMERICA/gen_chicomacatl.webp', eliteName: '森波阿拉勇士', eliteTier: 4 },
    ],
    talasike: [

        { generalId: 'gen_tzitzipandaquare', cityId: 'city_tzintzuntzan', generalName: '齐齐潘达夸雷', portrait: '/assets/AMERICA/gen_tzitzipandaquare.webp', eliteName: '铜弓劲卫', eliteTier: 4 },


    ],

    tailuona: { generalId: 'gen_cuchacique', cityId: 'city_teyuna', generalName: '库查西克', portrait: '/assets/MUISCA/gen_cuchacique.webp', eliteName: '泰罗纳山卫', eliteTier: 4 },

    teweierqie: { generalId: 'gen_casimiro_bigua', cityId: 'city_sanjulian', generalName: '比格', portrait: '/assets/MAPUCHE/gen_casimiro_bigua.webp', eliteName: '特维战士', eliteTier: 4 },

    manzheboyi: [
        { generalId: 'gen_gajah_mada', cityId: 'city_teluowulan', generalName: '加查马达', portrait: '/assets/MALAY/gen_gajah_mada.webp', eliteName: '满者伯夷矛兵', eliteTier: 3 },
        { generalId: 'manzheboyi_radenwijaya', factionId: 'manzheboyi', cityId: 'city_teluowulan', generalName: '拉登甲亮', portrait: '/assets/MALAY/manzheboyi_radenwijaya.webp', eliteName: '满者百哈央卫', eliteTier: 3 },
        { generalId: 'manzheboyi_jayanegara', factionId: 'manzheboyi', cityId: 'city_teluowulan', generalName: '贾亚纳加拉', portrait: '/assets/MALAY/manzheboyi_jayanegara.webp', eliteName: '巽他卫队', eliteTier: 4 },
        { generalId: 'manzheboyi_gitarja', factionId: 'manzheboyi', cityId: 'city_teluowulan', generalName: '吉塔尔贾', portrait: '/assets/MALAY/manzheboyi_gitarja.webp', eliteName: '满者百哈央卫', eliteTier: 3 },   // Dyah Gitarja，1331年亲自率军平萨登之乱。
        { generalId: 'manzheboyi_mpu_nala', factionId: 'manzheboyi', cityId: 'city_teluowulan', generalName: '纳拉', portrait: '/assets/MALAY/manzheboyi_mpu_nala.webp', eliteName: '满者伯夷舟师', eliteTier: 3 },   // Mpu Nala，满者伯夷海军将领，受命东征多姆普等地，见印尼海军《Cakrawala》。
    ],

    zhelouqi: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'gurjara_chand', factionId: 'zhelouqi', cityId: 'city_ajiemier', generalName: '昌德菩达一', portrait: '/assets/GURJARAS/gurjara_chand.webp', eliteName: '宫廷文士', eliteTier: 4 },
        { generalId: 'gurjara_sanyogita', factionId: 'zhelouqi', cityId: 'city_ajiemier', generalName: '姗悦姬妲', portrait: '/assets/GURJARAS/gurjara_sanyogita.webp', eliteName: '王后护卫', eliteTier: 4 },
        { generalId: 'zhelouqi_puliteweilajie', factionId: 'zhelouqi', cityId: 'city_ajiemier', generalName: '普里特维拉杰', portrait: '/assets/GURJARAS/zhelouqi_puliteweilajie.webp', eliteName: '阿杰梅尔骑', eliteTier: 2 },   // 🔴 [2026-10-25 按史] 经典战敌将；乔汉王，1192 第二次塔拉因战败被俘；据点阿杰梅尔（INDIA，其都城）；用势力精锐拉其普特骑
    ],

    suosuo: { generalId: 'gen_sumanguru', cityId: 'city_kumubi', generalName: '苏曼古鲁', portrait: '/assets/AFRICA/suosuo_sumangulu.webp', eliteName: '铁匠王卫', eliteTier: 4 },
    ghana_diguo: [
        // 🔴 [2026-11-11 GG第五轮·补二级军团史实武将] 通卡·巴欣（Tunka Bassi，约985–1062，贝克里《道里邦国志》所载加纳帝国君主，驻库姆比萨利赫统军御边）
        { generalId: 'ghana_bassi', factionId: 'ghana_diguo', cityId: 'city_kumubi', generalName: '巴欣', portrait: '/assets/AFRICA/ghana_bassi.webp', eliteName: '瓦加杜矛兵', eliteTier: 4 },
        { generalId: 'ghana_tongka_manin', cityId: 'city_kumubi', generalName: '马宁', portrait: '/assets/AFRICA/ghana_tongka_manin.webp', eliteName: '金城弓卫', eliteTier: 4 },
    ],

    antiaokegongguo: [
        { generalId: 'gen_nur_ad_din', cityId: 'city_latajiya', generalName: '努尔丁', portrait: '/assets/ORIE/antiaokegongguo_nuerding.webp', eliteName: '赞吉古拉姆骑', eliteTier: 2 },
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'emesene_xierkuhe', factionId: 'antiaokegongguo', cityId: 'city_emesa', generalName: '希尔库赫', portrait: '/assets/ORIE/emesene_xierkuhe.webp', eliteName: '霍姆斯重甲骑', eliteTier: 2 },   // 🔴 [2026-11-23 主人令「不要这种特指，用泛称」] 原「阿萨德重装骑」取自希尔库赫本名号 Asad al-Din；改以其受封的霍姆斯（Emesa，即本据点）重甲骑为号
    
        { generalId: 'antiaokegongguo_gen_616', factionId: 'antiaokegongguo', cityId: 'city_niniwei', generalName: '赛义夫丁加齐二世', portrait: '/assets/ORIE/antiaokegongguo_gen_616.webp', eliteName: '赞吉征战锐卒', eliteTier: 4 },
    ],

    saimien: { generalId: 'gen_yodit', cityId: 'city_saimien', generalName: '尤迪特', portrait: '/assets/ETHIOPIANS/gen_yodit.webp', eliteName: '塞米恩卫兵', eliteTier: 4 },

    // 🔴 [2026-10-20 主人令「佩尔狄卡斯挂下埃及不对，修复」] 他是亚历山大部将、帝国摄政，史实政权＝马其顿/亚历山大帝国；

    //    据点佩鲁西姆（他公元前 321/320 年征埃及、死于埃及）不改，只挂马其顿旗（武将自带势力）

    kaliya: [

        { generalId: 'gen_artemisia', cityId: 'city_halikanasu', generalName: '阿尔特米西亚', portrait: '/assets/GREECE/gen_artemisia.webp', eliteName: '卡里亚步兵', eliteTier: 4 },

        // 公元前334年哈利卡纳苏斯战役守帅（罗得岛的门农，波斯西部沿海统帅，阿里安 I.20 记其与卡里亚总督据城死守），立绘按铁律留空、待主人亲自放图分配

        { generalId: 'halikanasu_memnon', factionId: 'aqimeinide', cityId: 'city_halikanasu', generalName: '门农', portrait: '/assets/PERSIAN/halikanasu_memnon.webp', eliteName: '罗德岛弓手', eliteTier: 3 },   // 🔴 [2026-10-28 按史] 门农＝罗德岛人、大流士三世波斯军的都督（前334 格拉尼库斯、334–333 守哈利卡纳苏斯）；原挂卡里亚行省（错，他并非卡里亚政权的人）；据点留哈利卡纳苏斯＝他的守城指挥所

    ],

    adiyabeina: [
    { generalId: 'adiyabeina_yizhatesi', factionId: 'adiyabeina', cityId: 'city_aerbeila', generalName: '伊扎特斯', portrait: '/assets/ORIE/adiyabeina_yizhatesi.webp', eliteName: '阿尔贝拉战团', eliteTier: 3 },   // 🔴 [2026-11-01 空据点补将] 阿迪亚贝纳王，都阿尔贝拉（约瑟夫斯《犹太古史》）
    ],
    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 aertai 块已并入 naiman

    // 🔴 [2026-10-20 主人令「以政权为主，势力的目的是判断该不该打仗：该打的就不合并，不该打的就合并」]

    //    吉尔根汗＝库曼（钦察）汗，库曼尼亚就是库曼人的地（Cumania），与忽炭汗同一政权、不是敌人 → 统一挂库曼

    kuman_oleshky: [
        { generalId: 'kuman_tugorkan', factionId: 'kuman_oleshky', cityId: 'city_oleshky', generalName: '图戈尔坎', portrait: '/assets/CUMAN/kuman_tugorkan.webp', eliteName: '波洛伏齐弓骑', eliteTier: 2 },   // 🔴 [2026-10-25 按史] 经典战敌将；库曼汗，1096 特鲁别日河战死；据点奥列什基（CUMAN）；用势力精锐库曼弓骑
        { generalId: 'kuman_oleshky_boniak', factionId: 'kuman_oleshky', cityId: 'city_oleshky', generalName: '博尼亚克', portrait: '/assets/CUMAN/kuman_oleshky_boniak.webp', eliteName: '波洛伏齐弓骑', eliteTier: 2 },   // 🔴 [2026-12-24 晋级赛补第五将] 1091年与拜占庭合击破佩切涅格

        { generalId: 'gen_kotyan', cityId: 'city_oleshky', generalName: '忽炭汗', portrait: '/assets/CUMAN/gen_kotyan.webp', eliteName: '库曼骑手', eliteTier: 4 },

        // 2026-10-20：克里米亚汗国奠基者哈吉·格莱（1397–1466）→ 黑海北岸库曼（克里米亚鞑靼族源）奥列什基；CUMAN×城堡＝库曼军团

        { generalId: 'gen_haci_giray', factionId: 'kelimiya_han', cityId: 'city_oleshky', generalName: '哈吉格莱', portrait: '/assets/CENTRAL_ASIA/gen_haci_giray.webp', eliteName: '克里米亚骑兵', eliteTier: 4 },
        { generalId: 'kelimiya_han_devlet', factionId: 'kelimiya_han', cityId: 'city_heersongniesi', generalName: '德夫莱特', portrait: '/assets/CENTRAL_ASIA/kelimiya_han_devlet.webp', eliteName: '克里中军精骑', eliteTier: 3 },   // 🔴 [2026-12-24 晋级赛补第五将] 1571年破莫斯科

        // 🔴 [2026-10-20 主人令「这些据点违规了……请删除。据点中有武将的话，请放到相同风格的临近据点」] 原据点 city_cimmericum 已删 → 迁奥列什基（同建筑风格最近），仍挂本政权 cimmerian

        { generalId: 'qincha_baqiman', cityId: 'city_saksin', generalName: '巴奇曼', portrait: '/assets/CUMAN/qincha_baqiman.webp', factionId: 'kuman_oleshky' , eliteName: '钦察部骑', eliteTier: 4 },

        { generalId: 'gen_girgen', cityId: 'city_mierkefu', generalName: '吉尔根汗', portrait: '/assets/CUMAN/gen_girgen.webp', factionId: 'kuman_oleshky' , eliteName: '钦察游骑', eliteTier: 4 },

    ],

    // 巴奇曼＝伏尔加钦察汗；钦察＝库曼（Cuman-Kipchak 同一联盟，汉名钦察／西名库曼），与忽炭汗同一边、不是敌人 → 统一挂库曼

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 feierganna 块已并入 mowoer

    tamoyue: [
        { generalId: 'gen_cunhambebe', cityId: 'city_kabufoliwu', generalName: '昆汉贝贝', portrait: '/assets/TUPI/gen_cunhambebe.webp', eliteName: '塔莫约战士', eliteTier: 3 },
        { generalId: 'tamoyue_gen_742', factionId: 'tamoyue', cityId: 'city_kabufoliwu', generalName: '艾姆比雷', portrait: '/assets/TUPI/tamoyue_gen_742.webp', eliteName: '乌鲁苏米林卫', eliteTier: 4 },
        { generalId: 'tamoyue_guaixara', factionId: 'tamoyue', cityId: 'city_kabufoliwu', generalName: '瓜伊沙拉', portrait: '/assets/TUPI/tamoyue_guaixara.webp', eliteName: '塔莫约战士', eliteTier: 3 },   // Guaixará，卡布弗里乌塔莫约首领，参加瓜纳巴拉湾争夺。
        { generalId: 'tamoyue_pindobucu', factionId: 'tamoyue', cityId: 'city_guanabara', generalName: '平多布苏', portrait: '/assets/TUPI/tamoyue_pindobucu.webp', eliteName: '塔莫约战士', eliteTier: 3 },   // Pindobuçu，1555年率部击退特米米诺人，此后在瓜纳巴拉湾抗击葡军。
        { generalId: 'tamoyue_paranapucu', factionId: 'tamoyue', cityId: 'city_guanabara', generalName: '帕拉纳普苏', portrait: '/assets/TUPI/tamoyue_paranapucu.webp', eliteName: '塔莫约战士', eliteTier: 3 },   // Paranapucu，平多布苏之子，率部固守瓜纳巴拉湾岛寨。
    ],

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 naweierbuta 块已并入 mapuche

    bogendi_wangguo: [
        // 🔴 [2026-10-25 主人令「为某文化某时代立点」] 勃艮第王国（古典）｜贡迪奥克（436–473，451 沙隆之战率勃艮第军与埃提乌斯联军抗阿提拉）；据点 日内瓦＝王国 443–461 年都城；普将；立绘留空；精锐「勃艮第斧兵」T4
        { generalId: 'bogendi_gundioc', factionId: 'bogendi_wangguo', cityId: 'city_geneva', generalName: '贡迪奥克', portrait: '/assets/BURGUNDIANS/bogendi_gundioc.webp', eliteName: '勃艮第长斧卫', eliteTier: 4 },
        // 🔴 [2026-10-25 主人令「存在就建」] 勃艮第王国（封建）｜鲁道夫一世（888–912，上勃艮第王国开国者，888 圣莫里斯加冕）；据点 日内瓦＝上勃艮第王国核心；普将（实胜缺决定性大捷）；立绘留空；精锐「汝拉骑队」T4
    ],
    bogendigongguo: [

        { generalId: 'gen_john_fearless', cityId: 'city_dijon', generalName: '无畏的约翰', portrait: '/assets/BURGUNDIANS/gen_john_fearless.webp', eliteName: '金羊毛卫', eliteTier: 3 },
        { generalId: 'bogendi_chali', cityId: 'city_dijon', generalName: '大胆查理', portrait: '/assets/BURGUNDIANS/bogendi_chali.webp', factionId: 'bogendigongguo', eliteName: '勃艮第骑士', eliteTier: 2 },

        { generalId: 'gen_philip_good', cityId: 'city_lier', generalName: '好人菲利普', portrait: '/assets/BURGUNDIANS/gen_philip_good.webp', factionId: 'bogendigongguo', eliteName: '金羊毛卫', eliteTier: 3 },

        // 🔴 [2026-10-24 险要补将·镇守] 普雷西＝勃艮第公爵无畏约翰重臣，1419 年蒙特罗会谈随侍驻防；普将；精锐「勃艮第卫队」T4
        { generalId: 'montereau_pressy', generalName: '普雷西', factionId: 'bogendigongguo', cityId: 'city_mengteluo', portrait: '/assets/BURGUNDIANS/bogendigongguo_rangdepuleixi.webp', eliteName: '勃艮第卫队', eliteTier: 4 },
        { generalId: 'bogendi_jacqueline', factionId: 'bogendigongguo', cityId: 'city_bruges', generalName: '埃诺的杰奎琳', portrait: '/assets/BURGUNDIANS/bogendi_jacqueline.webp', eliteName: '埃诺卫队', eliteTier: 4 },
    
        { generalId: 'bogendigongguo_gen_683', factionId: 'bogendigongguo', cityId: 'city_dijon', generalName: '雅克德萨伏依', portrait: '/assets/BURGUNDIANS/bogendigongguo_gen_683.webp', eliteName: '勃艮征战锐卒', eliteTier: 4 },
    ],

    amaniyake: [
        { generalId: 'gen_bernard_armagnac', cityId: 'city_oushi', generalName: '贝尔纳七世', portrait: '/assets/FRANKS/gen_bernard_armagnac.webp', eliteName: '白巾义卫', eliteTier: 4 },
    ],

    // 🔴 [2026-10-20 主人令「按历史来，该是什么势力就是什么势力」] 瓦卢瓦勃艮第三家同属一国 → 统一挂勃艮第公国

    weiershigongguo: [

        { generalId: 'gen_llywelyn', cityId: 'city_hawadeng', generalName: '卢埃林', portrait: '/assets/CELTS/gen_llywelyn.webp', eliteName: '哈瓦登长弓手', eliteTier: 4 },
        { generalId: 'gen_dafydd', factionId: 'weiershigongguo', cityId: 'city_hawadeng', generalName: '戴菲德', portrait: '/assets/CELTS/gen_dafydd.webp', eliteName: '哈瓦登长弓手', eliteTier: 4 },

    ],

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 miandian 块已并入 konbaung

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 malai 块已并入 malacca

    taimier: [
        { generalId: 'gen_rajaram', cityId: 'city_jinqi', generalName: '拉贾拉姆', portrait: '/assets/INDIA/taimier_lajialamu.webp', eliteName: '马拉塔步兵', eliteTier: 4 },
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'gen_sadashivrao', factionId: 'taimier', cityId: 'city_mumbai', generalName: '萨达希夫', portrait: '/assets/INDIA/gen_sadashivrao.webp', eliteName: '胡祖拉特骑', eliteTier: 2 },
        { generalId: 'taimier_shivaji', factionId: 'taimier', cityId: 'city_mumbai', generalName: '希瓦吉', portrait: '/assets/INDIA/taimier_shivaji.webp', eliteName: '马瓦利山地步兵', eliteTier: 2 },   // 🔴 [2026-12-30 主人令「把加泰罗尼亚、科林斯、马拉塔、暹罗、马楚的武将也补上」] 1659年普拉塔加德之战，击杀比贾布尔大将阿夫扎尔汗，大破其军；立绘待主人画
        { generalId: 'taimier_bajirao', factionId: 'taimier', cityId: 'city_mumbai', generalName: '巴吉拉奥一世', portrait: '/assets/INDIA/taimier_bajirao.webp', eliteName: '马拉塔轻骑', eliteTier: 2 },   // 🔴 [2026-12-30 主人令「把加泰罗尼亚、科林斯、马拉塔、暹罗、马楚的武将也补上」] 1728年帕尔克德之战，以机动合围海得拉巴尼扎姆，迫其签约；立绘待主人画
        { generalId: 'taimier_mahadaji', factionId: 'taimier', cityId: 'city_mumbai', generalName: '马哈达吉·辛迪亚', portrait: '/assets/INDIA/taimier_mahadaji.webp', eliteName: '辛迪亚新军', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「把加泰罗尼亚、科林斯、马拉塔、暹罗、马楚的武将也补上」] 1779年瓦德冈之战围困英军迫其投降；英军主将实名未核实，从普将；立绘待主人画
    ],

    boootiya: [
        // 🔴 [2026-11-13 编年史第一段补将] 前424 自底比斯出兵，德利乌姆以二十五列纵深阵破雅典军（修昔底德 IV.91–96）
        { generalId: 'boootiya_pagondas', factionId: 'boootiya', cityId: 'city_thebes', generalName: '帕贡达斯', portrait: '/assets/GREECE/boootiya_pagondas.webp', eliteName: '底比斯纵深方阵', eliteTier: 2 },
        { generalId: 'bfe2_theagenes', cityId: 'city_thebes', generalName: '特阿格尼斯', portrait: '/assets/GREECE/bfe2_theagenes.webp', eliteName: '底比斯重步兵', eliteTier: 4 },
        { generalId: 'bfe_callias', cityId: 'city_thebes', generalName: '卡利斯', portrait: '/assets/GREECE/bfe_callias.webp', factionId: 'boootiya', eliteName: '底比斯重步兵', eliteTier: 4 },

        { generalId: 'gen_epaminondas', cityId: 'city_thebes', generalName: '伊巴密浓达', portrait: '/assets/GREECE/gen_epaminondas.webp', eliteName: '底比斯圣队', eliteTier: 0 },

        // 公元前335年底比斯战役守帅（底比斯主将菲尼克斯，见剧本该场 description），立绘按铁律留空、待主人亲自放图分配

        { generalId: 'dibisi_phoinix', cityId: 'city_thebes', generalName: '菲尼克斯', portrait: '/assets/GREECE/dibisi_phoinix.webp', eliteName: '底比斯重步兵', eliteTier: 4 },   // 阿里安《亚历山大远征记》I.7.1–2：前335年发动底比斯反马其顿起义的首领之一（Phoenix）
        // 🔴 [2026-11-12 主人令「9 位缺库主角要补」] 佩洛皮达斯（底比斯将军、圣队统领；前379 光复底比斯，前371 留克特拉，前364 犬头山战死；修昔底德/普鲁塔克《佩洛皮达斯传》）｜势力 维奥蒂亚｜据点 底比斯（GREECE 文化）｜普将（五表待补）｜精锐「底比斯重步兵」T4（圣队番号已挂伊巴密浓达，按重步兵）｜立绘留空
        { generalId: 'boootiya_pelopidas', factionId: 'boootiya', cityId: 'city_thebes', generalName: '佩洛皮达斯', portrait: '/assets/GREECE/boootiya_pelopidas.webp', eliteName: '泰吉拉精锐团', eliteTier: 2 },

        { generalId: 'boootiya_shouling', factionId: 'boootiya', cityId: 'city_thebes', generalName: '底比斯武将', portrait: '/assets/GREECE/boootiya_shouling.webp', eliteName: '底比斯重步兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前457年奥诺菲塔之战维奥蒂亚同盟主帅；原写「维奥蒂亚统帅」
        { generalId: 'boootiya_sparton', factionId: 'boootiya', cityId: 'city_thebes', generalName: '斯帕尔顿', portrait: '/assets/GREECE/boootiya_sparton.webp', eliteName: '底比斯重步兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 前447年科罗尼亚联军传称统帅（正史未明载，按缺证定普将）
        { generalId: 'boootiya_pammenes', factionId: 'boootiya', cityId: 'city_thebes', generalName: '帕梅内斯', portrait: '/assets/GREECE/boootiya_pammenes.webp', eliteName: '底比斯纵深方阵', eliteTier: 2 },   // [2026-11-18 编年史补将] 底比斯统帅，前355/354年霓虹山之战击败福基斯统帅菲洛梅卢斯
        { generalId: 'boootiya_ismenias', factionId: 'boootiya', cityId: 'city_thebes', generalName: '伊斯梅尼亚斯', portrait: '/assets/GREECE/boootiya_ismenias.webp', eliteName: '底比斯重步兵', eliteTier: 4 },   // [2026-11-18 编年史补将/经典战转正] 底比斯民主派执政，前382年卡德米亚政变被执处决
    ],

    kelite: [

        { generalId: 'gen_morosini', cityId: 'city_knossos', generalName: '莫罗西尼', portrait: '/assets/LATIN/kelite_moluoxini.webp', eliteName: '圣马可卫', eliteTier: 4 },

        { generalId: 'gen_dandolo', factionId: 'kelite', cityId: 'city_venice', generalName: '丹多洛', portrait: '/assets/LATIN/yadelaiya_danduoluo.webp', eliteName: '威尼斯桨手', eliteTier: 2 },

        { generalId: 'kejila_shulunbao', factionId: 'kelite', cityId: 'city_kefu', generalName: '舒伦堡', portrait: '/assets/LATIN/kejila_shulunbao.webp', eliteName: '科孚守备方阵', eliteTier: 2 },

    
        { generalId: 'kelite_gen_513', factionId: 'kelite', cityId: 'city_venice', generalName: '帕尔提奇帕齐奥', portrait: '/assets/LATIN/kelite_gen_513.webp', eliteName: '威尼中军精骑', eliteTier: 3 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「安杰洛·帕尔提奇帕齐奥」
        { generalId: 'kelite_gen_677', factionId: 'kelite', cityId: 'city_thebes', generalName: '保罗埃里佐', portrait: '/assets/LATIN/kelite_gen_677.webp', eliteName: '威尼征战锐卒', eliteTier: 4 },
        { generalId: 'kelite_gen_678', factionId: 'kelite', cityId: 'city_antiwali', generalName: '安东尼奥达莱泽', portrait: '/assets/LATIN/kelite_gen_678.webp', eliteName: '威尼中军精骑', eliteTier: 3 },
    ],

    leangongguo: [

        { generalId: 'gen_alfonso_ix', cityId: 'city_salamanca', generalName: '阿方索九世', portrait: '/assets/SPANISH/gen_alfonso_ix.webp', eliteName: '莱昂狮卫', eliteTier: 4 },

        // 🔴 [2026-10-20 经典战规则] 拉米罗二世＝莱昂国王（939 西曼卡斯战役击败阿卜杜·拉赫曼三世）；据点萨拉曼卡（SPANISH 风格）；封建×西班牙＝封建时代摩尔游骑军团；立绘留空

        { generalId: 'gen_ramiro_ii', cityId: 'city_salamanca', generalName: '拉米罗二世', portrait: '/assets/SPANISH/gen_ramiro_ii.webp', eliteName: '莱昂圣战骑', eliteTier: 2 },

    ],

    // 🔴 [2026-11-03 主人令「还是单独算势力吧，没有打过仗的，可以旗号，颜色一致」] 同系政权单独成势力，旗号/颜色随本家

    xixiliwangguo: [

        { generalId: 'gen_frederic_ii', cityId: 'city_palermo', generalName: '腓特烈二世', portrait: '/assets/SICILIANS/gen_frederic_ii.webp', eliteName: '神圣帝国重骑', eliteTier: 2 },

        // 2026-10-20 主人令「有名字的武将都要安置在据点」：诺曼人博希蒙德（塔兰托亲王、安条克亲王）→ 诺曼西西里（巴勒莫），军团随 SICILIANS×城堡＝诺曼军团

        { generalId: 'gen_bohemond', cityId: 'city_palermo', generalName: '博希蒙德', portrait: '/assets/SICILIANS/gen_bohemond.webp', eliteName: '诺曼骑士', eliteTier: 2 },

        { generalId: 'gen_robert_guiscard', factionId: 'xixiliwangguo', cityId: 'city_meierfei', generalName: '罗贝尔吉斯卡尔', portrait: '/assets/SICILIANS/gen_robert_guiscard.webp', eliteName: '诺曼骑士', eliteTier: 2 },
        { generalId: 'hre_manfred', factionId: 'xixiliwangguo', cityId: 'city_meierfei', generalName: '曼弗雷德', portrait: '/assets/SICILIANS/hre_manfred.webp', eliteName: '塔兰托重装骑', eliteTier: 3 },

        { generalId: 'gen_roger_i', factionId: 'xixiliwangguo', cityId: 'city_messina', generalName: '罗杰一世', portrait: '/assets/SICILIANS/gen_roger_i.webp', eliteName: '诺曼骑士', eliteTier: 2 },

        { generalId: 'gen_charles_i_naples', factionId: 'anjou', cityId: 'city_naples', generalName: '卡洛', portrait: '/assets/FRANKS/kanpaniya_kaluo.webp', eliteName: '安茹百合重骑', eliteTier: 2 },

    ],

    yipilusi: { generalId: 'yipilusi_piluoshi', cityId: 'city_anbulajiya', generalName: '皮洛士', portrait: '/assets/GREECE/yipilusi_piluoshi.webp', eliteName: '伊庇方阵', eliteTier: 2 },

    barakzai_afghan: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'bfe_cb_barakzai_afghan_1', factionId: 'barakzai_afghan', cityId: 'city_gaofu', generalName: '阿克巴尔汗', portrait: '/assets/PERSIAN/bfe_cb_barakzai_afghan_1.webp', eliteName: '阿富汗杰赛尔兵', eliteTier: 3 },   // 多斯特·穆罕默德之子；1842 甘达马克截歼埃尔芬斯通所部英印军
    ],
    zand_dynasty: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'bfe_cb_zand_dynasty_1', factionId: 'zand_dynasty', cityId: 'city_yisifahan', generalName: '卢特夫阿里汗', portrait: '/assets/PERSIAN/bfe_cb_zand_dynasty_1.webp', eliteName: '赞德部骑兵', eliteTier: 4 },   // 赞德末主；1792 夜袭阿迦·穆罕默德汗营未竟，1794 克尔曼城破被执
    ],
    aq_qoyunlu: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'bfe_cb_aq_qoyunlu_1', factionId: 'aq_qoyunlu', cityId: 'city_dabulishi', generalName: '乌尊哈桑', portrait: '/assets/SASANIAN/bfe_cb_aq_qoyunlu_1.webp', eliteName: '巴彦杜尔部骑兵', eliteTier: 3 },   // 1467 破杀黑羊王朝贾汉沙，1469 擒帖木儿朝卜撒因，迁都大不里士
    
        { generalId: 'aq_qoyunlu_gen_687', factionId: 'aq_qoyunlu', cityId: 'city_dabulishi', generalName: '阿尔万德', portrait: '/assets/SASANIAN/aq_qoyunlu_gen_687.webp', eliteName: '白羊征战锐卒', eliteTier: 4 },
    ],
    kelite_amier: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'bfe_cb_crete_emirate_1', factionId: 'kelite_amier', cityId: 'city_knossos', generalName: '阿布哈夫斯', portrait: '/assets/ORIE/bfe_cb_crete_emirate_1.webp', eliteName: '安达卢斯水军', eliteTier: 3 },   // 安达卢斯流亡者首领，约 827 年据克里特筑干地亚，败杀拜占庭统帅克拉特罗斯（《狄奥法尼斯续编》）
    ],
    tahirid: [
        { generalId: 'bfe_cb_tahirid_3', factionId: 'tahirid', cityId: 'city_nishabuer', generalName: '穆罕默德塔希尔', portrait: '/assets/SASANIAN/bfe_cb_tahirid_3.webp', eliteName: '尼沙布尔骑兵', eliteTier: 4 },   // 塔希尔王朝末主（862–873 在位），873 雅库布·本·莱斯陷内沙布尔被执（塔巴里）；原「塔希尔」(aliya_muhammad_tahir) 误挂阿拔斯，已并入本条
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「穆罕默德·本·塔希尔」
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'bfe_cb_tahirid_1', factionId: 'tahirid', cityId: 'city_nishabuer', generalName: '塔希尔本侯赛因', portrait: '/assets/SASANIAN/bfe_cb_tahirid_1.webp', eliteName: '呼罗珊精骑', eliteTier: 3 },   // 811 雷伊以寡破阿明大将阿里·本·伊萨（塔巴里），821 受任呼罗珊总督开塔希尔王朝
    ],
    huanchu: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'bfe_cb_huanchu_1', factionId: 'huanchu', cityId: 'city_ying', generalName: '桓玄', portrait: '/assets/JIANGNAN/bfe_cb_huanchu_1.webp', eliteName: '荆州西府兵', eliteTier: 3 },   // 据江陵督荆州，402 东下破司马元显入建康，403 篡晋称楚（《晋书·桓玄传》）
    
        { generalId: 'huanchu_gen_368', factionId: 'huanchu', cityId: 'city_nanjing', generalName: '桓谦', portrait: '/assets/JIANGNAN/huanchu_gen_368.webp', eliteName: '桓楚征战锐卒', eliteTier: 4 },
    ],
    gallic_empire: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'bfe_cb_gallic_empire_1', factionId: 'gallic_empire', cityId: 'city_teerier', generalName: '泰特里库斯一世', portrait: '/assets/ROMA/bfe_cb_gallic_empire_1.webp', eliteName: '莱茵边防军团', eliteTier: 4 },   // 高卢帝国末帝，都特里尔；274 沙隆降奥勒良（《罗马帝王纪·奥勒良传》）
    ],
    zhongshan: [
        { generalId: 'zhongshan_wujiang', factionId: 'zhongshan', cityId: 'city_zhongshan', generalName: '中山国武将', portrait: '/assets/WEI/zhongshan_wujiang.webp', eliteName: '中山车兵', eliteTier: 4 },
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'zhongshan_simazhou', factionId: 'zhongshan', cityId: 'city_zhongshan', generalName: '中山王错', portrait: '/assets/WEI/zhongshan_simazhou.webp', eliteName: '中山车兵', eliteTier: 4 },   // 中山相邦；中山王鼎铭「命相邦赒……伐燕」，约前314 统军伐燕
        { generalId: 'zhongshan_wangshang', factionId: 'zhongshan', cityId: 'city_zhending', generalName: '中山王尚', portrait: '/assets/WEI/zhongshan_wangshang.webp', eliteName: '中山车兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 前296年灵寿灭中山末代国君；🔴 [2026-11-23 主人令] 改套先秦军团（原自动落到古典时代太行军团）
    ],
    corcyra: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'corcyra_meiciades', factionId: 'corcyra', cityId: 'city_kefu', generalName: '梅基阿德斯', portrait: '/assets/GREECE/corcyra_meiciades.webp', eliteName: '科西拉舰队', eliteTier: 3 },   // 前433 叙博塔科西拉舰队三将之首（修昔底德 I.47）
    ],
    argos: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'argos_thrasyllus', factionId: 'argos', cityId: 'city_corinth', generalName: '斯拉叙卢斯', portrait: '/assets/GREECE/argos_thrasyllus.webp', eliteName: '阿尔戈斯千人队', eliteTier: 3 },   // 前418 阿尔戈斯五将之一，与阿基斯二世议和（修昔底德 V.59–60）
    ],
    arcadia: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'arcadia_lycomedes', factionId: 'arcadia', cityId: 'city_mantinea', generalName: '吕科墨德斯', portrait: '/assets/GREECE/arcadia_lycomedes.webp', eliteName: '埃帕里托伊常备军', eliteTier: 3 },   // 曼丁尼亚人，阿卡迪亚同盟创立者，前369 起率阿卡迪亚军转战伯罗奔尼撒（色诺芬《希腊史》VII.1.23–26）
    ],
    plataea: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'plataea_eupompides', factionId: 'plataea', cityId: 'city_thebes', generalName: '欧蓬皮德斯', portrait: '/assets/GREECE/plataea_eupompides.webp', eliteName: '普拉提亚重步兵', eliteTier: 4 },   // 前428 冬率普拉提亚守军半数越围墙突围赴雅典（修昔底德 III.20–24）
    ],
    paeonia: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'paeonia_shouling', factionId: 'paeonia', cityId: 'city_anfeibolisi', generalName: '佩奥尼亚武将', portrait: '/assets/THRACIAN/paeonia_shouling.webp', eliteName: '佩奥尼亚标枪兵', eliteTier: 4 },   // 泛指：史失其名；原写「佩奥尼亚统帅」
    ],
    messenia: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'messenia_shouling', factionId: 'messenia', cityId: 'city_sparta', generalName: '美塞尼亚武将', portrait: '/assets/GREECE/messenia_shouling.webp', eliteName: '美塞尼亚轻盾兵', eliteTier: 4 },   // 泛指：史失其名；原写「美塞尼亚首领」
    ],
    rhodes: [
        { generalId: 'rhodes_theophiliscus', factionId: 'rhodes', cityId: 'city_rhodes', generalName: '提奥菲利斯库斯', portrait: '/assets/GREECE/rhodes_theophiliscus.webp', eliteName: '罗得五列桨水兵', eliteTier: 4 },   // [2026-12-26 主人令补将] 波利比乌斯 XVI：前201年开俄斯海战罗得舰队主将，战胜后伤重而亡；立绘待主人画
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'rhodes_shouling', factionId: 'rhodes', cityId: 'city_rhodes', generalName: '罗得武将', portrait: '/assets/GREECE/rhodes_shouling.webp', eliteName: '罗得投石兵', eliteTier: 3 },   // 泛指：史失其名；原写「罗得执政官」
    ],
    linhu: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'linhu_shouling', factionId: 'linhu', cityId: 'city_meiji', generalName: '林胡武将', portrait: '/assets/XIANBEI/linhu_shouling.webp', eliteName: '林胡骑兵', eliteTier: 4 },   // 泛指：史失其名；原写「林胡王」
    ],
    chalcis: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'chalcis_shouling', factionId: 'chalcis', cityId: 'city_thebes', generalName: '卡尔基斯武将', portrait: '/assets/GREECE/chalcis_shouling.webp', eliteName: '卡尔基斯重步兵', eliteTier: 4 },   // 泛指：史失其名；原写「卡尔基斯首领」
    ],
    methone: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'methone_shouling', factionId: 'methone', cityId: 'city_salonica', generalName: '梅托涅武将', portrait: '/assets/GREECE/methone_shouling.webp', eliteName: '梅托涅重步兵', eliteTier: 4 },   // 泛指：史失其名；原写「梅托涅守将」
    ],
    epidaurus: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'epidaurus_shouling', factionId: 'epidaurus', cityId: 'city_corinth', generalName: '埃皮道鲁斯武将', portrait: '/assets/GREECE/epidaurus_shouling.webp', eliteName: '埃皮道鲁斯重步兵', eliteTier: 4 },   // 泛指：史失其名；原写「埃皮道鲁斯守将」
    ],
    lycia: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'lycia_shouling', factionId: 'lycia', cityId: 'city_xanthos', generalName: '吕基亚武将', portrait: '/assets/GREECE/lycia_shouling.webp', eliteName: '吕基亚弓兵', eliteTier: 4 },   // 泛指：史失其名；原写「克桑托斯守将」
    ],
    dolopes: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'dolopes_shouling', factionId: 'dolopes', cityId: 'city_skyros', generalName: '多洛佩斯武将', portrait: '/assets/GREECE/dolopes_shouling.webp', eliteName: '多洛佩斯海寇', eliteTier: 4 },   // 泛指：史失其名；原写「多洛佩斯首领」
    ],
    thasos: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'thasos_shouling', factionId: 'thasos', cityId: 'city_thasos', generalName: '萨索斯武将', portrait: '/assets/GREECE/thasos_shouling.webp', eliteName: '萨索斯重步兵', eliteTier: 4 },   // 泛指：史失其名；原写「萨索斯守将」
    ],
    melos: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'melos_shouling', factionId: 'melos', cityId: 'city_melos', generalName: '米洛斯武将', portrait: '/assets/GREECE/melos_shouling.webp', eliteName: '米洛斯重步兵', eliteTier: 4 },   // 泛指：史失其名；原写「米洛斯守将」
    ],
    arelat: [   // 🔴 [2026-11-13] 上勃艮第王国
        { generalId: 'bogendi_rudolf_i', factionId: 'arelat', cityId: 'city_geneva', generalName: '鲁道夫一世', portrait: '/assets/BURGUNDIANS/bogendi_rudolf_i.webp', eliteName: '汝拉骑队', eliteTier: 4 },
    ],
    scaliger: [   // 🔴 [2026-11-13] 斯卡利杰里家族
        { generalId: 'gen_cangrande', factionId: 'scaliger', cityId: 'city_verona', generalName: '坎格兰德', portrait: '/assets/LATIN/bohepingyuan_diaoduolike.webp', eliteName: '圣马可卫', eliteTier: 4 },
    ],
    baojialiya2: [   // 🔴 [2026-11-13] 保加利亚第二帝国
        { generalId: 'gen_ivaylo', factionId: 'baojialiya2', cityId: 'city_delusitaer', generalName: '伊瓦伊洛', portrait: '/assets/BULGARIANS/gen_ivaylo.webp', eliteName: '保加精骑', eliteTier: 2 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 bulgaria_second 块
        { generalId: 'jialiboli_kaluoyang', factionId: 'baojialiya2', cityId: 'city_teernuowo', generalName: '卡洛扬', portrait: '/assets/BULGARIANS/jialiboli_kaluoyang.webp', eliteName: '保加精骑', eliteTier: 2 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 bulgaria_second 块
        { generalId: 'baojialiya_konstantin', factionId: 'baojialiya2', cityId: 'city_teernuowo', generalName: '君士坦丁沙皇', portrait: '/assets/BULGARIANS/baojialiya_konstantin.webp', eliteName: '特尔诺沃铁骑', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 bulgaria_second 块
        { generalId: 'baojialiya_mikhail', factionId: 'baojialiya2', cityId: 'city_teernuowo', generalName: '希什曼', portrait: '/assets/BULGARIANS/baojialiya_mikhail.webp', eliteName: '保加利亚骑兵', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 bulgaria_second 块
        { generalId: 'baojialiya_aseni', factionId: 'baojialiya2', cityId: 'city_teernuowo', generalName: '阿森一世', portrait: '/assets/BULGARIANS/baojialiya_aseni.webp', eliteName: '保加精骑', eliteTier: 2 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 bulgaria_second 块
    ],
    luoma_gongheguo: [   // 🔴 [2026-11-13] 罗马共和国
        { generalId: 'luoma_catulus', factionId: 'luoma_gongheguo', cityId: 'city_luoma', generalName: '卡图卢斯', portrait: '/assets/ROMA/luoma_catulus.webp', eliteName: '乌鸦接舷师', eliteTier: 2 },
        { generalId: 'bfe_vetilius', factionId: 'luoma_gongheguo', cityId: 'city_luoma', generalName: '维特里乌斯', portrait: '/assets/ROMA/bfe_vetilius.webp', eliteName: '罗马鹰旗步兵', eliteTier: 4 },
        { generalId: 'bfe_triarius', factionId: 'luoma_gongheguo', cityId: 'city_luoma', generalName: '特里阿里乌斯', portrait: '/assets/ROMA/bfe_triarius.webp', eliteName: '罗马鹰旗步兵', eliteTier: 4 },
        { generalId: 'bfe3_4', factionId: 'luoma_gongheguo', cityId: 'city_luoma', generalName: '拉维利乌斯', portrait: '/assets/ROMA/bfe3_4.webp', eliteName: '罗马鹰旗步兵', eliteTier: 4 },
        { generalId: 'bfe3_51', factionId: 'luoma_gongheguo', cityId: 'city_luoma', generalName: '佩特罗尼乌斯', portrait: '/assets/ROMA/bfe3_51.webp', eliteName: '罗马鹰旗步兵', eliteTier: 4 },
        { generalId: 'bfe_gaius_livius', factionId: 'luoma_gongheguo', cityId: 'city_luoma', generalName: '李维乌斯', portrait: '/assets/ROMA/bfe_gaius_livius.webp', eliteName: '罗马鹰旗步兵', eliteTier: 4 },
        { generalId: 'gen_julius_caesar', factionId: 'luoma_gongheguo', cityId: 'city_luoma', generalName: '恺撒', portrait: '/assets/ROMA/gen_julius_caesar.webp', eliteName: '第十骑士', eliteTier: 0 },   // 精锐改名（2026-11-07）：原「罗马第十骑士军团」8 字超长；史实番号 Legio X Equestris（第十骑士军团），恺撒高卢战争的头号军团，只留号码与特征
        { generalId: 'baolusi', factionId: 'luoma_gongheguo', cityId: 'city_luoma', generalName: '保卢斯', portrait: '/assets/ROMA/baolusi.webp' , eliteName: '罗马骑士', eliteTier: 3},
        { generalId: 'waluo', factionId: 'luoma_gongheguo', cityId: 'city_luoma', generalName: '瓦罗', portrait: '/assets/ROMA/waluo.webp' , eliteName: '同盟骑兵', eliteTier: 4},
        { generalId: 'qiliqiya_pangpei', factionId: 'luoma_gongheguo', cityId: 'city_luoma', generalName: '庞培', portrait: '/assets/ROMA/qiliqiya_pangpei.webp', eliteName: '东方老兵军团', eliteTier: 1 },
        { generalId: 'luoma_gongheguo_marcius', factionId: 'luoma_gongheguo', cityId: 'city_luoma', generalName: '马尔基乌斯', portrait: '/assets/ROMA/luoma_gongheguo_marcius.webp', eliteName: '马其顿战场老兵', eliteTier: 3 },   // 前169年乌斯卡纳对珀尔修斯（李维《罗马史》XLIII）
        { generalId: 'bfe_crassus', factionId: 'luoma_gongheguo', cityId: 'city_luoma', generalName: '克拉苏', portrait: '/assets/ROMA/bfe_crassus.webp', eliteName: '高卢骑兵', eliteTier: 3 },
    
        { generalId: 'luoma_gongheguo_gen_1', factionId: 'luoma_gongheguo', cityId: 'city_yifusuo', generalName: '曼利乌斯武尔索', portrait: '/assets/ROMA/luoma_gongheguo_gen_1.webp', eliteName: '罗马征战锐卒', eliteTier: 4 },
        { generalId: 'luoma_gongheguo_gen_2', factionId: 'luoma_gongheguo', cityId: 'city_luoma', generalName: '埃米利乌斯保卢斯', portrait: '/assets/ROMA/luoma_gongheguo_gen_2.webp', eliteName: '马其顿征伐团', eliteTier: 1 },
        { generalId: 'luoma_gongheguo_gen_3', factionId: 'luoma_gongheguo', cityId: 'city_luoma', generalName: '小西庇阿', portrait: '/assets/ROMA/luoma_gongheguo_gen_3.webp', eliteName: '阿非利加军团', eliteTier: 1 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「西庇阿·埃米利安努斯」
        { generalId: 'luoma_gongheguo_gen_6', factionId: 'luoma_gongheguo', cityId: 'city_antiejiya', generalName: '文蒂迪乌斯', portrait: '/assets/ROMA/luoma_gongheguo_gen_6.webp', eliteName: '帕提亚征伐团', eliteTier: 2 },
        { generalId: 'luoma_gongheguo_gen_51', factionId: 'luoma_gongheguo', cityId: 'city_luoma', generalName: '格拉布里奥', portrait: '/assets/ROMA/luoma_gongheguo_gen_51.webp', eliteName: '罗马征战锐卒', eliteTier: 4 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「阿基利乌斯·格拉布里奥」
        { generalId: 'luoma_gongheguo_gen_52', factionId: 'luoma_gongheguo', cityId: 'city_luoma', generalName: '马库斯加图', portrait: '/assets/ROMA/luoma_gongheguo_gen_52.webp', eliteName: '罗马中军精骑', eliteTier: 3 },
        { generalId: 'bfe_cb_luoma_diguo_5', factionId: 'luoma_gongheguo', cityId: 'city_luoma', generalName: '卢基乌斯西庇阿', portrait: '/assets/ROMA/bfe_cb_luoma_diguo_5.webp', eliteName: '罗马征战锐卒', eliteTier: 4 },
        { generalId: 'luoma_gongheguo_gen_59', factionId: 'luoma_gongheguo', cityId: 'city_zaragoza', generalName: '弗拉库斯', portrait: '/assets/ROMA/luoma_gongheguo_gen_59.webp', eliteName: '罗马中军精骑', eliteTier: 3 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「富尔维乌斯·弗拉库斯」
        { generalId: 'luoma_gongheguo_gen_60', factionId: 'luoma_gongheguo', cityId: 'city_zaragoza', generalName: '提比略格拉古', portrait: '/assets/ROMA/luoma_gongheguo_gen_60.webp', eliteName: '努曼西亚军团', eliteTier: 2 },
        { generalId: 'luoma_gongheguo_gen_63', factionId: 'luoma_gongheguo', cityId: 'city_pelina', generalName: '普布利乌斯克拉苏', portrait: '/assets/ROMA/luoma_gongheguo_gen_63.webp', eliteName: '罗马征战锐卒', eliteTier: 4 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「普布利乌斯·李锡尼·克拉苏」
        { generalId: 'luoma_gongheguo_gen_64', factionId: 'luoma_gongheguo', cityId: 'city_pelina', generalName: '西庇阿纳西卡', portrait: '/assets/ROMA/luoma_gongheguo_gen_64.webp', eliteName: '罗马征战锐卒', eliteTier: 4 },
        { generalId: 'luoma_gongheguo_gen_65', factionId: 'luoma_gongheguo', cityId: 'city_zaragoza', generalName: '诺比利奥尔', portrait: '/assets/ROMA/luoma_gongheguo_gen_65.webp', eliteName: '罗马征战锐卒', eliteTier: 4 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「富尔维乌斯·诺比利奥尔」
        { generalId: 'luoma_gongheguo_gen_67', factionId: 'luoma_gongheguo', cityId: 'city_zaragoza', generalName: '克劳狄马塞卢斯', portrait: '/assets/ROMA/luoma_gongheguo_gen_67.webp', eliteName: '叙拉古围城团', eliteTier: 2 },
        { generalId: 'luoma_gongheguo_gen_68', factionId: 'luoma_gongheguo', cityId: 'city_zaragoza', generalName: '卢基乌斯卢库卢斯', portrait: '/assets/ROMA/luoma_gongheguo_gen_68.webp', eliteName: '罗马征战锐卒', eliteTier: 4 },
        { generalId: 'luoma_gongheguo_gen_101', factionId: 'luoma_gongheguo', cityId: 'city_cordoba', generalName: '阿西尼乌斯波利奥', portrait: '/assets/ROMA/luoma_gongheguo_gen_101.webp', eliteName: '罗马征战锐卒', eliteTier: 4 },
        { generalId: 'luoma_gongheguo_gen_102', factionId: 'luoma_gongheguo', cityId: 'city_luoma', generalName: '奥卢斯希尔提乌斯', portrait: '/assets/ROMA/luoma_gongheguo_gen_102.webp', eliteName: '罗马征战锐卒', eliteTier: 4 },
        { generalId: 'luoma_gongheguo_gen_108', factionId: 'luoma_gongheguo', cityId: 'city_antiejiya', generalName: '德基迪乌斯萨克萨', portrait: '/assets/ROMA/luoma_gongheguo_gen_108.webp', eliteName: '罗马镇军丙营', eliteTier: 4 },
        { generalId: 'luoma_gongheguo_gen_110', factionId: 'luoma_gongheguo', cityId: 'city_antiejiya', generalName: '盖乌斯索西乌斯', portrait: '/assets/ROMA/luoma_gongheguo_gen_110.webp', eliteName: '罗马镇军丙营', eliteTier: 4 },
        { generalId: 'luoma_gongheguo_gen_111', factionId: 'luoma_gongheguo', cityId: 'city_antiejiya', generalName: '大希律王', portrait: '/assets/ROMA/luoma_gongheguo_gen_111.webp', eliteName: '罗马镇军丙营', eliteTier: 4 },
        { generalId: 'luoma_gongheguo_gen_115', factionId: 'luoma_gongheguo', cityId: 'city_banjiaxi', generalName: '加卢斯', portrait: '/assets/ROMA/luoma_gongheguo_gen_115.webp', eliteName: '罗马镇军丙营', eliteTier: 4 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「科尔内利乌斯·加卢斯」
        { generalId: 'luoma_gongheguo_gen_116', factionId: 'luoma_gongheguo', cityId: 'city_salonica', generalName: '马库斯克拉苏', portrait: '/assets/ROMA/luoma_gongheguo_gen_116.webp', eliteName: '奥古斯都军团', eliteTier: 2 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「马库斯·李锡尼·克拉苏」
        { generalId: 'luoma_gongheguo_gen_118', factionId: 'luoma_gongheguo', cityId: 'city_nabone', generalName: '梅萨拉科尔维努斯', portrait: '/assets/ROMA/luoma_gongheguo_gen_118.webp', eliteName: '罗马中军丁营', eliteTier: 3 },
        { generalId: 'luoma_gongheguo_shouling', factionId: 'luoma_gongheguo', cityId: 'city_luoma', generalName: '罗马共和国武将', portrait: '/assets/ROMA/luoma_gongheguo_shouling.webp', eliteName: '罗马卫戍锐卒', eliteTier: 4 },   // 原写「罗马共和国主将」
    ],
    guge: [   // 🔴 [2026-11-13] 古格
        { generalId: 'guge_chizhaxichabade', factionId: 'guge', cityId: 'city_zhaburang2', generalName: '扎西查巴', portrait: '/assets/TIBET/guge_chizhaxichabade.webp', eliteName: '古格骑兵', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 guge 块
    ],
    thonburi: [   // 🔴 [2026-11-13] 吞武里王朝
        { generalId: 'siam_zhengxin', factionId: 'thonburi', cityId: 'city_tunwuli', generalName: '郑信', portrait: '/assets/KHMER/siam_zhengxin.webp', eliteName: '吞武里复国军', eliteTier: 1 },
    ],
    buyid: [   // 🔴 [2026-11-13] 白益王朝
        { generalId: 'ribale_faheerdaolai', factionId: 'buyid', cityId: 'city_leiyi', generalName: '法赫尔道莱', portrait: '/assets/PERSIAN/ribale_faheerdaolai.webp', eliteName: '白益禁军', eliteTier: 4 },
    ],
    beiliao: [
        { generalId: 'beiliao_yelvchun', factionId: 'beiliao', cityId: 'city_beijing', generalName: '耶律淳', portrait: '/assets/WEI/beiliao_yelvchun.webp', eliteName: '燕云精兵', eliteTier: 4 },   // [2026-12-26 主人令补将] 《辽史》本传：1115 年拜都元帅，「募燕、云精兵」；1122 年称帝，「宋人发兵问罪，击败之」；立绘待主人画
    ],
    xiliao: [   // 🔴 [2026-11-13] 西辽
        { generalId: 'xiliao_yelvdashi', factionId: 'xiliao', cityId: 'city_samaerhan', generalName: '耶律大石', portrait: '/assets/WESTERN/xiliao_yelvdashi.webp', eliteName: '西辽虎思铁骑', eliteTier: 1 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 xiliao 块
    ],
    dongliao: [   // 🔴 [2026-11-13] 东辽
        { generalId: 'houliao_yelvliuge', factionId: 'dongliao', cityId: 'city_xianping', generalName: '耶律留哥', portrait: '/assets/XIANBEI/houliao_yelvliuge.webp', eliteName: '东辽义从铁骑', eliteTier: 3 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 houliao 块
    ],
    ganzhou_huihu: [   // 🔴 [2026-11-13] 甘州回鹘
        { generalId: 'ganzhou_huihu_yeluohu', factionId: 'ganzhou_huihu', cityId: 'city_zhangye', generalName: '夜落纥', portrait: '/assets/HEXI/ganzhou_huihu_yeluohu.webp', eliteName: '回鹘铁骑', eliteTier: 3 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 ganzhou_huihu 块
        { generalId: 'yuezhi_xihou', factionId: 'ganzhou_huihu', cityId: 'city_shandan', generalName: '黄头', portrait: '/assets/HEXI/yuezhi_xihou.webp', eliteName: '甘州骑手', eliteTier: 4 },   // 🔴 [2026-11-03 主人点头] 月氏已并入贵霜；黄头＝黄头回鹘部首领（10 世纪河西），改挂甘州回鹘，据点删丹·XIANBEI ｜🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 ganzhou_huihu 块
    
        { generalId: 'ganzhou_huihu_gen_574', factionId: 'ganzhou_huihu', cityId: 'city_zhangye', generalName: '夜落隔通顺', portrait: '/assets/HEXI/ganzhou_huihu_gen_574.webp', eliteName: '甘州征战锐卒', eliteTier: 4 },
    ],
    gaochang_huihu: [   // 🔴 [2026-11-13] 高昌回鹘
        { generalId: 'yiduhu_baershu', factionId: 'gaochang_huihu', cityId: 'city_gaochangcheng', generalName: '巴尔术', portrait: '/assets/WESTERN/yiduhu_baershu.webp', eliteName: '亦都护畏兀骑', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 yiduhu 块
    ],
    houli: [   // 🔴 [2026-11-13] 后黎
        { generalId: 'leloi', factionId: 'houli', cityId: 'city_xidu', generalName: '黎利', portrait: '/assets/VIETNAMESE/leloi.webp', eliteName: '蓝山义军', eliteTier: 1  },   // 按史：黎利 1418 蓝山起义，十年抗明建后黎朝（《明史·安南传》《大越史记全书》）
        { generalId: 'yuenan_lelai', factionId: 'houli', cityId: 'city_xidu', generalName: '黎来', portrait: '/assets/VIETNAMESE/yuenan_lelai.webp', eliteName: '蓝山义军', eliteTier: 1 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 later_le 块
        { generalId: 'yuenan_letrien', factionId: 'houli', cityId: 'city_xidu', generalName: '李篆', portrait: '/assets/VIETNAMESE/yuenan_letrien.webp', eliteName: '后黎蓝山卫兵', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 later_le 块
        { generalId: 'yuenan_luunhanchu', factionId: 'houli', cityId: 'city_shenglong', generalName: '刘仁澍', portrait: '/assets/VIETNAMESE/yuenan_luunhanchu.webp', eliteName: '越南弓手', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 later_le 块
        { generalId: 'gen_dinhle', factionId: 'houli', cityId: 'city_yian', generalName: '丁礼', portrait: '/assets/VIETNAMESE/gen_dinhle.webp', eliteName: '瞿越护卫', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 later_le 块
    ],
    jiangqi: [   // 🔴 [2026-11-13] 姜齐｜🔴 [2026-11-26] 先秦武将一律手写先秦军团（防时代×文化格落到古典华夏）
        { generalId: 'jiangqi_tianbu', factionId: 'jiangqi', cityId: 'city_liaocheng', generalName: '田布', portrait: '/assets/CENTRAL/jiangqi_tianbu.webp', eliteName: '齐国甲士', eliteTier: 4 },
        { generalId: 'jiangqi_wujiang', factionId: 'jiangqi', cityId: 'city_linzi', generalName: '姜齐武将', portrait: '/assets/CENTRAL/jiangqi_wujiang.webp', eliteName: '齐国甲士', eliteTier: 4 },   // 春秋补录
        { generalId: 'bfe_cb_qi_1', factionId: 'jiangqi', cityId: 'city_licheng', generalName: '国书', portrait: '/assets/CENTRAL/bfe_cb_qi_1.webp', eliteName: '齐国甲士', eliteTier: 4 },   // [2026-12-14 事件武将] 战争事件目录 1–13 号：前484 艾陵之战齐主将
        { generalId: 'bfe2_bao_shuya', factionId: 'jiangqi', cityId: 'city_linzi', generalName: '鲍叔牙', portrait: '/assets/CENTRAL/bfe2_bao_shuya.webp', eliteName: '齐国甲士', eliteTier: 4 },
        { generalId: 'qi_simarangju', factionId: 'jiangqi', cityId: 'city_linzi', generalName: '司马穰苴', portrait: '/assets/CENTRAL/qi_simarangju.webp' , eliteName: '齐申明军甲士', eliteTier: 2 },
        { generalId: 'bfe2_qi_qinggong', factionId: 'jiangqi', cityId: 'city_linzi', generalName: '齐顷公', portrait: '/assets/CENTRAL/bfe2_qi_qinggong.webp', eliteName: '临淄技击士', eliteTier: 3 },
        { generalId: 'jiangqi_jiangziya', factionId: 'jiangqi', cityId: 'city_linzi', generalName: '姜子牙', portrait: '/assets/CENTRAL/jiangqi_jiangziya.webp', eliteName: '致师百夫', eliteTier: 3 },   // [2026-12-29 主人令补全武庙七十二将] 《史记·周本纪》牧野「武王使师尚父与百夫致师」；《齐太公世家》封营丘，莱侯来伐、与之争营丘；牧野主帅是武王，从普将；立绘待主人画
        { generalId: 'jiangqi_guanzhong', factionId: 'jiangqi', cityId: 'city_linzi', generalName: '管仲', portrait: '/assets/CENTRAL/jiangqi_guanzhong.webp', eliteName: '齐国三军', eliteTier: 3 },   // [2026-12-29 主人令补全武庙七十二将] 《史记·齐太公世家》「使管仲别将兵遮莒道」；《国语·齐语》作内政而寄军令，立三军；无够格胜绩，普将；立绘待主人画
    ],
    zhunge: [   // 🔴 [2026-11-13] 准噶尔
        { generalId: 'oirat_ming_gaerdan', factionId: 'zhunge', cityId: 'city_kuoyitian', generalName: '噶尔丹', portrait: '/assets/MONGOL/oirat_ming_gaerdan.webp', eliteName: '准噶尔铁骑', eliteTier: 2 },
        { generalId: 'dzungar_galedanceling', factionId: 'zhunge', cityId: 'city_yili', generalName: '噶勒丹策凌', portrait: '/assets/MONGOL/dzungar_galedanceling.webp', eliteName: '准噶尔铁骑', eliteTier: 2 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 dzungar 块
        { generalId: 'bfe_tsering_dondub', factionId: 'zhunge', cityId: 'city_yili', generalName: '策凌敦多布', portrait: '/assets/MONGOL/bfe_tsering_dondub.webp', eliteName: '准噶尔铁骑', eliteTier: 2 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 dzungar 块
        { generalId: 'bfe_xiaoceling', factionId: 'zhunge', cityId: 'city_yili', generalName: '策零敦多布', portrait: '/assets/MONGOL/bfe_xiaoceling.webp', eliteName: '准噶尔铁骑', eliteTier: 2 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 dzungar 块
    
        { generalId: 'zhunge_gen_727', factionId: 'zhunge', cityId: 'city_yili', generalName: '达瓦齐', portrait: '/assets/MONGOL/zhunge_gen_727.webp', eliteName: '准噶征战锐卒', eliteTier: 4 },
    ],
    hou_womaya: [   // 🔴 [2026-11-13] 后倭马亚
        { generalId: 'malwan_ibn_marwan', factionId: 'hou_womaya', cityId: 'city_merida', generalName: '伊本马尔万', portrait: '/assets/ORIE/malwan_ibn_marwan.webp', eliteName: '穆瓦拉德步兵', eliteTier: 4 },   // 🔴 [2026-11-05 补将] 穆瓦拉德首领，868 年据梅里达起事对抗科尔多瓦埃米尔，875 年建巴达霍斯；普将
        { generalId: 'gen_abd_al_rahman_iii', factionId: 'hou_womaya', cityId: 'city_cordoba', generalName: '拉赫曼三世', portrait: '/assets/ORIE/gen_abd_al_rahman_iii.webp', eliteName: '后倭马亚骑', eliteTier: 1 },
    
        { generalId: 'hou_womaya_gen_509', factionId: 'hou_womaya', cityId: 'city_barcelona', generalName: '萨敦鲁艾尼', portrait: '/assets/ORIE/hou_womaya_gen_509.webp', eliteName: '后倭征战锐卒', eliteTier: 4 },
    ],
    hasmonean: [   // 🔴 [2026-11-13] 哈斯蒙尼王朝
        { generalId: 'xibolai_majiabi', factionId: 'hasmonean', cityId: 'city_yelusaleng', generalName: '犹大马加比', portrait: '/assets/ORIE/xibolai_youdamajiabi.webp', eliteName: '犹太勇士', eliteTier: 2 },
        { generalId: 'gen_aristobulus_ii', factionId: 'hasmonean', cityId: 'city_yelusaleng', generalName: '阿里斯托布鲁斯二世', portrait: '/assets/ORIE/gen_aristobulus_ii.webp' , eliteName: '哈斯蒙卫军', eliteTier: 4},
    
        { generalId: 'hasmonean_gen_112', factionId: 'hasmonean', cityId: 'city_yelusaleng', generalName: '安提柯二世', portrait: '/assets/ORIE/hasmonean_gen_112.webp', eliteName: '哈斯征战锐卒', eliteTier: 4 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「安提柯二世·马塔提亚」
    ],
    gu_aiji: [   // 🔴 [2026-11-13] 埃及新王国
        { generalId: 'aiji_lameisisi', factionId: 'gu_aiji', cityId: 'city_mengfeisi', generalName: '拉美西斯', portrait: '/assets/ORIE/aiji_lameisisi.webp', eliteName: '埃及战车兵', eliteTier: 2 },
        { generalId: 'dibisi_tutemosi', cityId: 'city_wasaite', generalName: '图特摩斯三世', portrait: '/assets/ORIE/dibisi_tutemosi.webp', factionId: 'gu_aiji', eliteName: '底比斯金战车', eliteTier: 2 },
        { generalId: 'gu_aiji_ahmose_i', factionId: 'gu_aiji', cityId: 'city_wasaite', generalName: '雅赫摩斯一世', portrait: '/assets/ORIE/gu_aiji_ahmose_i.webp', eliteName: '底比斯舟师', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 埃巴纳之子雅赫摩斯墓志铭：数攻阿瓦里斯而克之，又围沙鲁亨；敌王是否哈慕迪有争议，从普将；立绘待主人画
        { generalId: 'gu_aiji_seti_i', factionId: 'gu_aiji', cityId: 'city_wasaite', generalName: '塞提一世', portrait: '/assets/ORIE/gu_aiji_seti_i.webp', eliteName: '卡迭石远征军', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 卡纳克神庙浮雕：击败沙苏人，从赫梯手中夺取卡迭石；敌帅失载，从普将；立绘待主人画
        { generalId: 'gu_aiji_horemheb', factionId: 'gu_aiji', cityId: 'city_mengfeisi', generalName: '霍伦海布', portrait: '/assets/ORIE/gu_aiji_horemheb.webp', eliteName: '孟菲斯驻军', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 图坦卡蒙、阿伊两朝的全军统帅，后登基为法老；没有具名敌帅的胜仗，从普将；立绘待主人画
    ],
    aiji_guwangguo: [   // 🔴 [2026-11-13] 埃及古王国
        { generalId: 'gen_harkhuf', factionId: 'aiji_guwangguo', cityId: 'city_aswan', generalName: '哈尔库夫', portrait: '/assets/ORIE/gen_harkhuf.webp', eliteName: '麦杰兵', eliteTier: 3 },
    ],
    kotte: [   // 🔴 [2026-11-13] 科特王国
        { generalId: 'sengjialuo_boluojialuoliu', factionId: 'kotte', cityId: 'city_jiale', generalName: '波罗迦罗摩六世', portrait: '/assets/INDIA/sengjialuo_boluojialuoliu.webp', eliteName: '锡兰长弓手', eliteTier: 3 },
    ],
    jiangnan_yijun: [   // 🔴 [2026-11-13] 江南义军（主人定：一个事件两个势力，不再并入隋国）
        { generalId: 'wuzhou_wangwenjin', factionId: 'jiangnan_yijun', cityId: 'city_wuzhou', generalName: '汪文进', portrait: '/assets/JIANGNAN/wuzhou_wangwenjin.webp', eliteName: '婺州义勇军', eliteTier: 4 },   // 开皇十年（590）据婺州反隋、自称天子署置百官；以蔡道人为司空拒守乐安（《资治通鉴》卷一七七）
        { generalId: 'bfe_gao_zhihui', factionId: 'jiangnan_yijun', cityId: 'city_kuaiji', generalName: '高智慧', portrait: '/assets/JIANGNAN/bfe_gao_zhihui.webp', eliteName: '越州义兵', eliteTier: 4 },   // 开皇十年（590）据越州反隋、自称天子署置百官；据浙江东岸营垒，590–591 为来护儿、杨素所破（《隋书·杨素传》）
    ],
    mytilene: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'mytilene_shouling', factionId: 'mytilene', cityId: 'city_mytilene', generalName: '米蒂利尼武将', portrait: '/assets/GREECE/mytilene_shouling.webp', eliteName: '莱斯博斯重步兵', eliteTier: 4 },   // 泛指：史失其名；原写「米蒂利尼守将」
    ],
    mantinea: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'mantinea_shouling', factionId: 'mantinea', cityId: 'city_mantinea', generalName: '曼丁尼亚武将', portrait: '/assets/GREECE/mantinea_shouling.webp', eliteName: '曼丁尼亚重步兵', eliteTier: 4 },   // 泛指：史失其名；原写「曼丁尼亚守将」
    ],
    kesaiya: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'kesaiya_shouling', factionId: 'kesaiya', cityId: 'city_hamadan', generalName: '科塞亚武将', portrait: '/assets/PERSIAN/kesaiya_kashtiliash.webp', eliteName: '科赛亚山地兵', eliteTier: 4 },   // 泛指：史失其名；原写「科赛亚首领」
    ],
    malli: [
        // 🔴 [2026-11-13 主人令「一个事件两个势力，一个势力一个武将，没有名字的就用泛指」] 0 据点势力补将
        { generalId: 'malli_shouling', factionId: 'malli', cityId: 'city_malisi', generalName: '马利武将', portrait: '/assets/PURU/malli_malavapala.webp', eliteName: '摩腊婆强弓兵', eliteTier: 4 },   // 泛指：史失其名；原写「马利人首领」
    ],
    aizu_ashina: [
        // 🔴 [2026-11-13] 改挂本势力（原挂错分组）
        { generalId: 'bfe_ashina_yoshihiro', factionId: 'aizu_ashina', cityId: 'city_tsuruga', generalName: '芦名义广', portrait: '/assets/JAPAN/bfe_ashina_yoshihiro.webp', eliteName: '会津芦名骑武', eliteTier: 4 },
    ],
    jingzhou: [
        // 🔴 [2026-11-13] 改挂本势力（原挂错分组）
        { generalId: 'han_liubiao', factionId: 'jingzhou', cityId: 'city_xiangyang', generalName: '刘表', portrait: '/assets/HUGUANG/han_liubiao.webp', eliteName: '荆州劲卒', eliteTier: 3 },
    
        { generalId: 'bfe_cb_jingzhou_1', factionId: 'jingzhou', cityId: 'city_wuchang', generalName: '黄祖', portrait: '/assets/HUGUANG/bfe_cb_jingzhou_1.webp', eliteName: '荆州征战锐卒', eliteTier: 4 },
    ],
    corinth: [
        // 🔴 [2026-11-13 编年史第一段补将·新建势力] 修昔底德 I.29：琉喀墨海战科林斯舰队三将之一；I.46：叙博塔科林斯五将之首
        { generalId: 'corinth_timanor', factionId: 'corinth', cityId: 'city_corinth', generalName: '提马诺尔', portrait: '/assets/GREECE/corinth_timanor.webp', eliteName: '科林斯重步兵', eliteTier: 4 },
        { generalId: 'corinth_xenocleides', factionId: 'corinth', cityId: 'city_corinth', generalName: '克塞诺克利德斯', portrait: '/assets/GREECE/corinth_xenocleides.webp', eliteName: '科林斯舰队', eliteTier: 3 },
        { generalId: 'corinth_timoleon', factionId: 'corinth', cityId: 'city_corinth', generalName: '提莫莱昂', portrait: '/assets/GREECE/corinth_timoleon.webp', eliteName: '克里米索斯重步兵', eliteTier: 2 },   // 🔴 [2026-12-30 主人令「把加泰罗尼亚、科林斯、马拉塔、暹罗、马楚的武将也补上」] 前339年克里米索斯河之战，以寡击众大破哈斯德鲁拔、哈米尔卡统领的迦太基军；立绘待主人画
        { generalId: 'corinth_periander', factionId: 'corinth', cityId: 'city_corinth', generalName: '佩里安德', portrait: '/assets/GREECE/corinth_periander.webp', eliteName: '僭主卫队', eliteTier: 4 },   // 🔴 [2026-12-30 主人令「把加泰罗尼亚、科林斯、马拉塔、暹罗、马楚的武将也补上」] 科林斯第二代僭主，在位时科林斯富强，曾攻取埃皮达鲁斯；无够格胜仗记载，从普将；立绘待主人画
        { generalId: 'corinth_aristeus', factionId: 'corinth', cityId: 'city_corinth', generalName: '阿里斯特乌斯', portrait: '/assets/GREECE/corinth_aristeus.webp', eliteName: '波提代亚援军', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「把加泰罗尼亚、科林斯、马拉塔、暹罗、马楚的武将也补上」] 修昔底德卷一：前432年率科林斯志愿军援波提代亚，所率一翼击溃雅典军一部，全军仍败；从普将；立绘待主人画
    ],
    lagoniya: [
        // 🔴 [2026-11-13 编年史第一段补将]
        { generalId: 'lagoniya_agesipolis_i', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '阿格西波利斯一世', portrait: '/assets/SPARTANS/lagoniya_agesipolis_i.webp', eliteName: '斯巴达红袍步', eliteTier: 4 },   // 斯巴达王；前380 自斯巴达北上续奥林索斯之役，强攻取托罗尼，同年热病卒于阿菲提斯（色诺芬《希腊史》V.3.8–19）
        { generalId: 'lagoniya_pausanias', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '帕萨尼亚斯', portrait: '/assets/SPARTANS/lagoniya_pausanias.webp', eliteName: '斯巴达王室卫队', eliteTier: 3 },   // 斯巴达摄政，前479普拉提亚统帅（希罗多德 IX）
        { generalId: 'lagoniya_leotychidas', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '列奥提基达斯', portrait: '/assets/SPARTANS/lagoniya_leotychidas.webp', eliteName: '斯巴达王卫队', eliteTier: 2 },   // 斯巴达王；前479 统希腊舰队自提洛出航萨摩斯，米卡列登岸破波斯营（希罗多德 IX.90–106）
        { generalId: 'lagoniya_archidamus_ii', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '阿基达穆斯二世', portrait: '/assets/SPARTANS/lagoniya_archidamus_ii.webp', eliteName: '斯巴达王卫队', eliteTier: 2 },   // 斯巴达王；前464 大地震后黑劳士来攻，鸣号集众守斯巴达（普鲁塔克《客蒙传》16）
        { generalId: 'lagoniya_agis_ii', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '阿基斯二世', portrait: '/assets/SPARTANS/lagoniya_agis_ii.webp', eliteName: '斯巴达王卫队', eliteTier: 2 },   // 斯巴达王；前402 自斯巴达出兵征伊利斯（色诺芬《希腊史》III.2.21–31）
        { generalId: 'lagoniya_callicratidas', factionId: 'lagoniya', cityId: 'city_mytilene', generalName: '卡利克拉提达斯', portrait: '/assets/SPARTANS/lagoniya_callicratidas.webp', eliteName: '伯罗奔尼撒舰队', eliteTier: 3 },   // 斯巴达海军统帅；前406 留兵围米蒂利尼，自米蒂利尼南下迎战阿吉努萨伊，落海阵亡（色诺芬《希腊史》I.6.26–33）
        { generalId: 'lagoniya_phoebidas', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '福比达斯', portrait: '/assets/SPARTANS/lagoniya_phoebidas.webp', eliteName: '斯巴达红袍步', eliteTier: 4 },   // 前382 自斯巴达率军北援，途经底比斯袭占卡德米亚（色诺芬《希腊史》V.2.24–31）
        { generalId: 'lagoniya_archidamus_iii', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '阿基达穆斯三世', portrait: '/assets/SPARTANS/lagoniya_archidamus_iii.webp', eliteName: '斯巴达红袍步', eliteTier: 4 },   // 阿格西劳斯之子；前368 自斯巴达出兵，无泪之战大破阿卡迪亚与阿尔戈斯军，斯巴达无一人死（色诺芬《希腊史》VII.1.28–32）
        { generalId: 'lagoniya_teleutias', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '特琉提亚斯', portrait: '/assets/SPARTANS/lagoniya_teleutias.webp', eliteName: '斯巴达红袍步', eliteTier: 4 },   // 阿格西劳斯之弟；前381 统伯罗奔尼撒联军攻奥林索斯，城下战死（色诺芬《希腊史》V.2.37、V.3.3–6）
        { generalId: 'lagoniya_kelierlidasi', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '克利尔里达斯', portrait: '/assets/SPARTANS/lagoniya_kelierlidasi.webp', eliteName: '斯巴达戍兵', eliteTier: 4 },   // 🔴 [2026-11-01 补将·移将] 前422 任安菲波利斯斯巴达驻军统领（harmost），守城取胜（修昔底德 V.21、V.108）｜安菲波利斯＝雅典据点、将属斯巴达→② 移回民族起源地斯巴达（同文化 SPARTANS）
        { generalId: 'bfe2_pollis', cityId: 'city_sparta', generalName: '波利斯', portrait: '/assets/SPARTANS/bfe2_pollis.webp', eliteName: '斯巴达红袍步', eliteTier: 4 },
        { generalId: 'bfe_cleombrotus', cityId: 'city_sparta', generalName: '克里奥姆布罗图斯', portrait: '/assets/SPARTANS/bfe_cleombrotus.webp', eliteName: '斯巴达红袍步', eliteTier: 4 },
        { generalId: 'gen_leonidas', cityId: 'city_sparta', generalName: '列奥尼达一世', portrait: '/assets/SPARTANS/gen_leonidas.webp', eliteName: '温泉关三百士', eliteTier: 2 },
        { generalId: 'bfe2_cleombrotus_i', cityId: 'city_sparta', generalName: '克勒翁布罗图斯一世', portrait: '/assets/SPARTANS/bfe2_cleombrotus_i.webp', eliteName: '斯巴达红袍步', eliteTier: 4 },

        { generalId: 'gen_brasidas', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '巴西达斯', portrait: '/assets/SPARTANS/gen_brasidas.webp', eliteName: '斯巴达重步', eliteTier: 1 },

        { generalId: 'gen_lysander', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '吕山德', portrait: '/assets/SPARTANS/gen_lysander.webp', eliteName: '斯巴达重步', eliteTier: 1 },
        // 🔴 [2026-11-12 主人令「9 位缺库主角要补」] 阿格西劳斯二世（斯巴达王，前399–前359 在位；前395 小亚细亚远征、前394 科罗尼亚、前371 留克特拉后守国；色诺芬《希腊史》、普鲁塔克《阿格西劳斯传》）｜势力 拉科尼亚｜据点 斯巴达（SPARTANS 文化）｜普将（五表待补）｜精锐「斯巴达王卫队」T2｜立绘留空
        { generalId: 'lagoniya_agesilaus', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '阿格西劳斯二世', portrait: '/assets/SPARTANS/lagoniya_agesilaus.webp', eliteName: '斯巴达王卫队', eliteTier: 2 },

        { generalId: 'lagoniya_nicomedes', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '尼科美德斯', portrait: '/assets/SPARTANS/lagoniya_nicomedes.webp', eliteName: '斯巴达红袍步', eliteTier: 4 },   // [2026-11-18 编年史补将] 斯巴达王室摄政，前457年塔纳格拉统军胜雅典但敌帅史失名
        { generalId: 'lagoniya_gythium_shouling', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '斯巴达武将', portrait: '/assets/SPARTANS/lagoniya_gythium_shouling.webp', eliteName: '斯巴达戍兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前455年吉雄港守将；原写「吉雄军港守将」
        { generalId: 'lagoniya_eurylochus', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '欧律洛库斯', portrait: '/assets/SPARTANS/lagoniya_eurylochus.webp', eliteName: '斯巴达红袍步', eliteTier: 4 },   // [2026-11-18 编年史补将] 斯巴达统帅，前426年奥尔派山谷败死于德摩斯梯尼
        { generalId: 'lagoniya_epitadas', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '埃皮塔达斯', portrait: '/assets/SPARTANS/lagoniya_epitadas.webp', eliteName: '斯巴达戍兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 前425年斯法克特里亚岛斯巴达守军统领，战死
        { generalId: 'lagoniya_scione_shouling', factionId: 'lagoniya', cityId: 'city_aolinsuosi', generalName: '斯巴达武将', portrait: '/assets/SPARTANS/lagoniya_scione_shouling.webp', eliteName: '斯巴达戍兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前421年斯基奥内城守将；原写「斯基奥内守城统领」
        { generalId: 'lagoniya_mindarus', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '明达罗斯', portrait: '/assets/SPARTANS/lagoniya_mindarus.webp', eliteName: '斯巴达戍兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 斯巴达海军提督，前411/410年阿比多斯、库梓库斯战败阵亡
        { generalId: 'lagoniya_helixus', factionId: 'lagoniya', cityId: 'city_junshitandingbao', generalName: '赫利克苏斯', portrait: '/assets/SPARTANS/lagoniya_helixus.webp', eliteName: '斯巴达戍兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 斯巴达驻拜占庭副帅，前408年城破被俘
        { generalId: 'lagoniya_critias', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '克里提亚斯', portrait: '/assets/SPARTANS/lagoniya_critias.webp', eliteName: '拉科尼亚戍兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 雅典三十僭主首领（斯巴达扶植），前403年穆尼基亚阵亡
        { generalId: 'lagoniya_dercylidas', factionId: 'lagoniya', cityId: 'city_teluoyi', generalName: '德基利达斯', portrait: '/assets/SPARTANS/lagoniya_dercylidas.webp', eliteName: '斯巴达远征军', eliteTier: 3 },   // [2026-11-18 编年史补将] 斯巴达驻亚细亚统帅，前399年连克特罗阿德诸城并迫法那巴佐斯议和
        { generalId: 'lagoniya_peisander', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '佩桑德', portrait: '/assets/SPARTANS/lagoniya_peisander.webp', eliteName: '伯罗奔尼撒舰队', eliteTier: 3 },   // [2026-11-21 同号限一档] 原挂 T4；与卡利克拉提达斯 T3 统一。斯巴达海军提督，前394年克尼多斯先冲前队后遭反包围败死（狄奥多罗斯XIV.83；P2）
        { generalId: 'lagoniya_cythera_shouling', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '斯巴达武将', portrait: '/assets/SPARTANS/lagoniya_cythera_shouling.webp', eliteName: '拉科尼亚戍兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前393年基西拉岛斯巴达守将；原写「基西拉岛督帅」
        { generalId: 'lagoniya_lechaeum_shouling', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '斯巴达武将', portrait: '/assets/SPARTANS/lagoniya_lechaeum_shouling.webp', eliteName: '拉科尼亚戍兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前390夏勒卡乌姆被伊菲克拉特斯轻盾兵重创的莫拉营长（一说-391；600中约250阵亡；P2）；原写「勒卡乌姆营团统领」
        { generalId: 'lagoniya_gorgopas', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '戈尔戈帕斯', portrait: '/assets/SPARTANS/lagoniya_gorgopas.webp', eliteName: '拉科尼亚戍兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 斯巴达驻埃吉纳岛提督，前388年中查布里亚斯伏击战死
        { generalId: 'lagoniya_lysanoridas', factionId: 'lagoniya', cityId: 'city_thebes', generalName: '吕萨诺里达斯', portrait: '/assets/SPARTANS/lagoniya_lysanoridas.webp', eliteName: '拉科尼亚戍兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 斯巴达驻卡德米亚守将，前379年弃城撤退
        { generalId: 'lagoniya_gorgoleon', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '戈尔戈莱昂', portrait: '/assets/SPARTANS/lagoniya_gorgoleon.webp', eliteName: '拉科尼亚戍兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 斯巴达军官，前375年泰吉拉之战阵亡于佩洛皮达斯
        { generalId: 'lagoniya_nicolochus', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '尼科洛库斯', portrait: '/assets/SPARTANS/lagoniya_nicolochus.webp', eliteName: '拉科尼亚戍兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 斯巴达海军提督，前374年阿吕齐亚海战败于提摩修斯
        { generalId: 'lagoniya_mnasippus', factionId: 'lagoniya', cityId: 'city_sparta', generalName: '姆纳西普斯', portrait: '/assets/SPARTANS/lagoniya_mnasippus.webp', eliteName: '拉科尼亚戍兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 斯巴达远征科孚岛司令，前372年城下战死
    ],

    maqidun: [
        // 🔴 [2026-11-28 按史] 阿里安 II.4.2：前333 夏亚历山大过南卡帕多细亚，任命萨比克塔斯为总督；登场取前332（年粒度，避免前333 路过提亚纳时已在场挡改旗）
        { generalId: 'kapaduoxiya_sabiktas', factionId: 'maqidun', cityId: 'city_tiyana', generalName: '萨比克塔斯', portrait: '/assets/TURKS/kapaduoxiya_sabiktas.webp', eliteName: '卡帕步兵', eliteTier: 4 },
        // 🔴 [2026-11-13 编年史第二段补将] 卡迪亚人，亚历山大书记官；前322 受封卡帕多细亚总督，前319 安提柯自北来攻，于卡帕多细亚奥尔基尼亚迎战（狄奥多罗斯 XVIII.40），所募卡帕多细亚骑兵见普鲁塔克《欧迈尼斯传》4
        { generalId: 'bfe_cb_maqidun_1', factionId: 'maqidun', cityId: 'city_tiyana', generalName: '欧墨涅斯', portrait: '/assets/MACEDONIAN/bfe_cb_maqidun_1.webp', eliteName: '卡帕多细亚骑兵', eliteTier: 3 },
        // 🔴 [2026-11-13 编年史第一段补将] 方阵营统领；前328 冬驻索格狄亚那，于加拜迎击斯皮塔米尼斯大胜（阿里安 IV.17）
        { generalId: 'maqidun_coenus', factionId: 'maqidun', cityId: 'city_samaerhan', generalName: '科伊诺斯', portrait: '/assets/MACEDONIAN/maqidun_coenus.webp', eliteName: '步战伙友', eliteTier: 3 },
        // 🔴 [2026-10-20 史实] 腓力二世＝马其顿国王，都城佩拉（非奥林索斯战场）；马其顿军团
        { generalId: 'gen_philip_ii', cityId: 'city_salonica', generalName: '腓力二世', portrait: '/assets/MACEDONIAN/gen_philip_ii.webp', eliteName: '马其顿方阵', eliteTier: 1 },
        // 🔴 [2026-10-20 史实] 帕曼纽＝马其顿老将，随王驻佩拉；马其顿军团
        { generalId: 'gen_parmenion', cityId: 'city_salonica', generalName: '帕曼纽', portrait: '/assets/MACEDONIAN/gen_parmenion.webp', eliteName: '银盾兵', eliteTier: 1 },

        { generalId: 'gen_alexander_great', cityId: 'city_salonica', generalName: '亚历山大', portrait: '/assets/MACEDONIAN/gen_alexander_great.webp', eliteName: '伙伴骑兵', eliteTier: 0 },

        // 公元前323年普拉塔纳斯战役守帅（马其顿摄政、欧洲最高统帅安提帕特）。

        // 🔴 [2026-09-19 主人令「全删除」] 该战役事件已删除（武将无据点、事件触发不了）；**人物记录保留**。

        // 立绘按铁律留空走回落、待主人亲自放图分配

        { generalId: 'maqidun_antipater', cityId: 'city_salonica', generalName: '安提帕特', portrait: '/assets/MACEDONIAN/maqidun_antipater.webp', eliteName: '马其顿重步兵', eliteTier: 4 },

        // 公元前321年赫勒斯滂战役反摄政同盟统帅克拉特罗斯，立绘按铁律留空走回落、待主人亲自放图分配

        { generalId: 'maqidun_craterus', cityId: 'city_salonica', generalName: '克拉特罗斯', portrait: '/assets/MACEDONIAN/maqidun_craterus.webp', eliteName: '马其顿方阵', eliteTier: 1 },

        { generalId: 'hesitiya_yiasong', factionId: 'sesali', cityId: 'city_pelina', generalName: '伊阿宋', portrait: '/assets/GREECE/hesitiya_yiasong.webp', eliteName: '色萨利菱阵骑', eliteTier: 2  },   // 按史：伊阿宋为费莱/色萨利僭主，统色萨利骑兵，非马其顿伙伴骑兵（Xenophon《希腊史》VI.1.19）

        { generalId: 'jiduoluoxiya_xibiertiwusi', factionId: 'maqidun', cityId: 'city_pula', generalName: '西比尔提乌斯', portrait: '/assets/MACEDONIAN/jiduoluoxiya_xibiertiwusi.webp', eliteName: '普拉戍卒', eliteTier: 4  },   // 按史：西比尔提乌斯前 316 受安提柯拨归银盾兵（Argyraspides）统辖（Diodorus XIX.48；复用现有银盾兵 T1 同番号）

        { generalId: 'bfe_mendenus', factionId: 'maqidun', cityId: 'city_salonica', generalName: '门德努斯', portrait: '/assets/MACEDONIAN/bfe_mendenus.webp', eliteName: '马其顿重步兵', eliteTier: 4 },
        { generalId: 'bfe_erigius', factionId: 'maqidun', cityId: 'city_salonica', generalName: '埃里吉乌斯', portrait: '/assets/MACEDONIAN/bfe_erigius.webp', eliteName: '希腊同盟精骑', eliteTier: 4 },
        { generalId: 'maqidun_hephaistion', factionId: 'maqidun', cityId: 'city_salonica', generalName: '赫菲斯提昂', portrait: '/assets/MACEDONIAN/maqidun_hephaistion.webp', eliteName: '佩拉伙友骑', eliteTier: 3 },
        { generalId: 'maqidun_nearchos', factionId: 'maqidun', cityId: 'city_salonica', generalName: '尼阿库斯', portrait: '/assets/MACEDONIAN/maqidun_nearchos.webp', eliteName: '马其顿矛兵', eliteTier: 4 },
        { generalId: 'gen_cleitus', cityId: 'city_salonica', generalName: '克雷图斯', portrait: '/assets/MACEDONIAN/gen_cleitus.webp', eliteName: '佩拉伙友骑', eliteTier: 3 },   // 🔴 2026-11-05 马其顿骑兵中队长（阿利安《亚历山大远征记》），原误挂 adiyabeina 键
    
        { generalId: 'maqidun_gen_61', factionId: 'maqidun', cityId: 'city_salonica', generalName: '珀尔修斯', portrait: '/assets/MACEDONIAN/maqidun_gen_61.webp', eliteName: '马其征战锐卒', eliteTier: 4 },
        { generalId: 'maqidun_perdiccas_iii', factionId: 'maqidun', cityId: 'city_salonica', generalName: '佩尔迪卡斯三世', portrait: '/assets/MACEDONIAN/maqidun_perdiccas_iii.webp', eliteName: '马其顿矛兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 马其顿阿吉亚德王，前359年利恩库斯战死于巴尔迪利斯
    ],

    lagusa: { generalId: 'gen_dragan', cityId: 'city_ragusa', generalName: '德拉甘', portrait: '/assets/LATIN/lagusa_delagan.webp', eliteName: '山地守卫', eliteTier: 4 },

    meikelunbao: { generalId: 'gen_henry_borwin', cityId: 'city_rostock', generalName: '博尔温', portrait: '/assets/POLES/meikelunbao_hengliboluo.webp', eliteName: '文德林卫', eliteTier: 4 },

    didi: [
        { generalId: 'gen_willem_juliette', cityId: 'city_bruges', generalName: '威廉一世', portrait: '/assets/BURGUNDIANS/gen_willem_juliette.webp', eliteName: '金马刺卫', eliteTier: 4 },
    ],

    yidelisi: [

        { generalId: 'gen_idris_i', cityId: 'city_feisi', generalName: '伊德里斯', portrait: '/assets/BERBER/yidelisi_yidelisi.webp', eliteName: '摩洛哥骑手', eliteTier: 4 },

        // 🔴 [2026-10-20 经典战规则] 阿布哈桑＝马林苏丹（1340 萨拉多河被卡斯蒂利亚-葡萄牙联军击败）→ 非斯（马林都城，BERBER 风格）；势力挂马格里布（库无马林独立势力，报告）；城堡×柏柏尔＝城堡时代摩尔军团；立绘留空

        { generalId: 'malin_abulhasan', cityId: 'city_feisi', generalName: '阿布哈桑', portrait: '/assets/BERBER/malin_abulhasan.webp', factionId: 'malin', eliteName: '柏柏尔突骑', eliteTier: 1 },   // 🔴 [2026-10-28 主人批修] 阿布哈桑＝马林王朝苏丹（1340 里奥萨拉多、1333 攻直布罗陀）；原挂穆拉比特错（马林≠穆拉比特、晚约 3 个世纪）；据点仍非斯＝其都城；军团＝城堡×摩尔格（与文化同条）；专属精锐「马拉喀什军」T3 照旧

    ],

    baojialiya: [
        // 🔴 [2026-10-25 补B] 拉德科·迪米特里耶夫（1859–1918，保加利亚第 3 集团军统帅；1912 第一次巴尔干战争洛зен格勒、吕莱布尔加兹大胜奥斯曼东色雷斯集团军）｜势力 保加利亚｜据点 普罗夫迪夫（THRACIAN 文化，北色雷斯）｜普将（存疑）｜精锐「保加利亚军」T4｜立绘留空
        // 🔴 [2026-10-25 补B] 彼得德良（？–1041，1040 反拜占庭大起义统帅，据斯科普里席卷马其顿与希腊北部）｜势力 保加利亚｜据点 斯科普里（MACEDONIAN 文化，瓦尔达尔河流域）｜普将（实败）｜精锐「马其顿义军」T4｜立绘留空
        { generalId: 'bfe_peter_delyan', factionId: 'baojialiya', cityId: 'city_skopje', generalName: '彼得德良', portrait: '/assets/BULGARIANS/bfe_peter_delyan.webp', eliteName: '马其顿义军', eliteTier: 4 },
        // 🔴 [2026-10-25 补B] 代尔切夫（1872–1903，马其顿内部革命组织 IMRO 最高军事组织者，以斯科普里—什蒂普为活动大本营）｜势力 保加利亚｜据点 斯科普里（MACEDONIAN 文化）｜普将（存疑）｜精锐「马其顿游击」T4｜立绘留空
        // 🔴 [2026-10-25 补B] 瓦西尔·列夫斯基（1837–1873，保加利亚民族起义领袖）｜势力 保加利亚｜据点 索非亚（BULGARIANS 文化）｜普将｜精锐「保加利亚军」T4｜立绘留空

        // 🔴 [2026-10-20 经典战规则] 希什曼＝保加利亚第二帝国沙皇（1330 维尔布日德战死）→ 特尔诺沃·保加利亚；普将；立绘留空

        { generalId: 'duonaobaojia_tzimiskes', factionId: 'baizanting', cityId: 'city_junshitandingbao', generalName: '齐米斯基', portrait: '/assets/BYZANTINE/duonaobaojia_tzimiskes.webp', eliteName: '拜占庭铁甲', eliteTier: 2 },
        { generalId: 'duonaobaojia_samuel', factionId: 'baojialiya', cityId: 'city_sofia', generalName: '萨穆伊尔', portrait: '/assets/BULGARIANS/duonaobaojia_samuel.webp', eliteName: '保加卫队', eliteTier: 2 },

        { generalId: 'gen_krum', factionId: 'baojialiya', cityId: 'city_sofia', generalName: '克鲁姆', portrait: '/assets/BULGARIANS/gen_krum.webp', eliteName: '保加卫队', eliteTier: 2 },

        // 🔴 [2026-10-25 主人令「全面修复」] 西美昂＝保加利亚第一帝国沙皇（893–927），原误挂色雷斯；归保加利亚
        { generalId: 'gen_simeon_great', cityId: 'city_puleisilafu', generalName: '西美昂', portrait: '/assets/BULGARIANS/gen_simeon_great.webp', eliteName: '保加卫队', eliteTier: 2 },

    
        { generalId: 'baojialiya_gen_515', factionId: 'baojialiya', cityId: 'city_puleisilafu', generalName: '奥莫尔塔格', portrait: '/assets/BULGARIANS/baojialiya_gen_515.webp', eliteName: '保加中军精骑', eliteTier: 3 },
    ],

    bosiniya: [
        { generalId: 'gen_tvrtko', cityId: 'city_sarajevo', generalName: '特夫尔特科', portrait: '/assets/SLAVIC/bosiniya_tefuerteke.webp', eliteName: '巴恩亲卫', eliteTier: 4 },
        { generalId: 'bosiniya_gen_675', factionId: 'bosiniya', cityId: 'city_sarajevo', generalName: '斯特凡托马舍维奇', portrait: '/assets/SLAVIC/bosiniya_gen_675.webp', eliteName: '波斯征战锐卒', eliteTier: 4 },
    ],

    mulabite: [
        // 阿布·贝克尔·本·奥马尔（Abu Bakr ibn Umar，约1020—1087）：穆拉比特王朝埃米尔，统率撒哈拉南路大军经塔加扎盐道南征加纳帝国（按史：《Rawd al-Qirtas》；四闸缺具名名将对阵 → 普将）
        { generalId: 'mulabite_abubakr', factionId: 'mulabite', cityId: 'city_taghaza', generalName: '阿布贝克尔', portrait: '/assets/BERBER/mulabite_abubakr.webp', eliteName: '穆拉骑手', eliteTier: 4 },

        { generalId: 'gen_tashfin', cityId: 'city_malajiashen', generalName: '塔什芬', portrait: '/assets/BERBER/mulabite_tashenfen.webp', eliteName: '兰图纳矛阵', eliteTier: 2 },

        // 🔴 [2026-10-20 经典战规则] 阿里优素福＝穆拉比特埃米尔（1106–1143，1139 奥里基战役败于阿方索·恩里克斯）→ 马拉喀什（BERBER 风格）；封建×柏柏尔＝封建时代柏柏尔军团；立绘留空

        { generalId: 'gen_ali_ibn_yusuf', cityId: 'city_malajiashen', generalName: '阿里优素福', portrait: '/assets/BERBER/gen_ali_ibn_yusuf.webp', eliteName: '兰图纳矛阵', eliteTier: 2 },

        { generalId: 'talike_talike', factionId: 'womaya', cityId: 'city_danjier', generalName: '塔里克', portrait: '/assets/ORIE/talike_talike.webp', eliteName: '直布罗陀突骑', eliteTier: 1 },

    ],

    zhayan: [
        { generalId: 'gen_yaghmurasen', cityId: 'city_teleimusen', generalName: '亚格姆拉森', portrait: '/assets/BERBER/zhayan_yalimoluo.webp', eliteName: '扎扬骑手', eliteTier: 4 },
    ],

    awraba: { generalId: 'gen_kusaila', cityId: 'city_khenchela', factionId: 'awraba', generalName: '库萨伊拉', portrait: '/assets/BERBER/gen_kusaila.webp', eliteName: '奥雷巴突骑', eliteTier: 2 },   // 🔴 [2026-11-08 主人批立] 奥雷巴（Awraba）｜库萨伊拉（670–688 柏柏尔之王；683 塔胡达伏击乌克巴后取凯鲁万为都，688 马姆之战阵亡，法文维基 Koceïla）｜据点 肯切拉（奥雷斯山，其葬地）｜精锐 柏柏尔轻骑 T2

    hamade: { generalId: 'gen_hammad', cityId: 'city_bujiaya', generalName: '哈马德', portrait: '/assets/BERBER/hamade_hamade.webp', eliteName: '哈马骑手', eliteTier: 4 },

    buni: [
        { generalId: 'buni_mathos', factionId: 'libiya', cityId: 'city_jiataji', generalName: '马托斯', portrait: '/assets/BERBER/buni_mathos.webp', eliteName: '利比亚矛兵', eliteTier: 4 },   // 🔴 [2026-10-25 按史] 经典战敌将；雇佣兵战争叛军首领，前238 锯谷被擒处死；库无利比亚叛乱方势力，暂以 buni 迦太基作同势力内战处理；据点迦太基城（BERBER）；用势力精锐努米底亚骑
        { generalId: 'bfe_bomilcar', cityId: 'city_jiataji', generalName: '波米尔卡', portrait: '/assets/BERBER/bfe_bomilcar.webp', eliteName: '迦太基骑手', eliteTier: 4 },

        { generalId: 'gen_hannibal', cityId: 'city_jiataji', generalName: '汉尼拔', portrait: '/assets/BERBER/gen_hannibal.webp', eliteName: '迦太基圣团', eliteTier: 0 },

        // 2026-10-20：汪达尔国王盖萨里克（389–477，439 年取迦太基）→ 迦太基；BERBER×古典＝迦太基军团

        { generalId: 'wangdaer_gaisalike', factionId: 'wangdaer', cityId: 'city_jiataji', generalName: '盖萨里克', portrait: '/assets/GOTHS/wangdaer_gaisalike.webp', eliteName: '汪达尔劫掠骑', eliteTier: 2 },

        { generalId: 'gen_hamilcar', factionId: 'buni', cityId: 'city_jiataji', generalName: '哈米尔卡', portrait: '/assets/BERBER/gen_hamilcar.webp', eliteName: '巴卡努米底骑', eliteTier: 2 },

    
        { generalId: 'buni_gen_70', factionId: 'buni', cityId: 'city_jiataji', generalName: '哈斯德鲁巴', portrait: '/assets/BERBER/buni_gen_70.webp', eliteName: '迦太征战锐卒', eliteTier: 4 },
        { generalId: 'buni_hanno', factionId: 'buni', cityId: 'city_jiataji', generalName: '汉诺', portrait: '/assets/BERBER/buni_hanno.webp', eliteName: '迦太基战象队', eliteTier: 3 },   // 迦太基遣军解乌提卡之围，见波利比乌斯《历史》卷一第73–74节。
    ],

    aguelabu: [
        // 🔴 [2026-11-11 GG第五轮·补空势力史实武将] 易卜拉欣一世·伊本·阿格拉布（756–812，800 年受封伊夫里奇亚埃米尔、定都凯鲁万立朝）
        { generalId: 'aguelabu_ibrahim_i', factionId: 'aguelabu', cityId: 'city_kailuwan', generalName: '易卜拉欣一世', portrait: '/assets/ORIE/aguelabu_ibrahim_i.webp', eliteName: '凯鲁万骑兵', eliteTier: 3 },

        // 🔴 [2026-10-25 补B] 阿齐兹（克里特埃米尔，961 干地亚陷落时在位；克里特埃米尔国出自阿格拉布，据凯鲁万）｜势力 阿格拉布｜据点 凯鲁万（BERBER 文化）｜普将｜精锐「克里特军」T4｜立绘留空
        { generalId: 'bfe_abdulaziz_crete', factionId: 'kelite_amier', cityId: 'city_knossos', generalName: '阿齐兹', portrait: '/assets/ORIE/bfe_abdulaziz_crete.webp', eliteName: '克里特私掠师', eliteTier: 4 },
    ],

    jileinaijia: { generalId: 'gen_magas', cityId: 'city_banjiaxi', generalName: '马加斯', portrait: '/assets/GREECE/gen_magas.webp', eliteName: '昔兰尼步兵', eliteTier: 4 },

    maixiya: { generalId: 'gen_offa_mercia', cityId: 'city_oxford', generalName: '奥法', portrait: '/assets/BRITONS/gen_offa_mercia.webp', eliteName: '麦西亚塞恩', eliteTier: 4 },

    nidelan: [
        { generalId: 'gen_william_silent', cityId: 'city_hague', generalName: '威廉奥兰治', portrait: '/assets/GERMANIC/nidelan_weilian.webp', eliteName: '海上乞丐队', eliteTier: 2 },
        { generalId: 'nidelan_maurits', factionId: 'nidelan', cityId: 'city_hague', generalName: '毛里茨', portrait: '/assets/GERMANIC/nidelan_maurits.webp', eliteName: '拿骚操典步兵', eliteTier: 2 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 1600年纽波特之战统荷军，击败西属尼德兰的阿尔布雷希特大公；以军制改革著称；立绘待主人画
        { generalId: 'nidelan_tromp', factionId: 'nidelan', cityId: 'city_hague', generalName: '特龙普', portrait: '/assets/GERMANIC/nidelan_tromp.webp', eliteName: '唐斯舰队', eliteTier: 2 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 1639年唐斯海战，荷兰舰队统帅，大破西班牙奥肯多舰队；立绘待主人画
        { generalId: 'nidelan_ruyter', factionId: 'nidelan', cityId: 'city_amsterdam', generalName: '鲁伊特', portrait: '/assets/GERMANIC/nidelan_ruyter.webp', eliteName: '七省号舰队', eliteTier: 2 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 1673年特塞尔海战，迎战鲁珀特亲王的英法联合舰队，迫其放弃登陆荷兰；1667年奔袭梅德韦河；立绘待主人画
    ],

    pomeilaniya: [
        { generalId: 'pomeilaniya_bogislaw', cityId: 'city_shiqieqing', generalName: '博吉斯拉夫十世', portrait: '/assets/POLES/pomeilaniya_bojisilafu.webp', eliteName: '波美海卫', eliteTier: 4 },  // 什切青·格里芬王朝公爵,
        { generalId: 'bfe_bogislaw_i', factionId: 'pomeilaniya', cityId: 'city_shiqieqing', generalName: '博吉斯拉夫一世', portrait: '/assets/POLES/bfe_bogislaw_i.webp', eliteName: '格里芬卫队', eliteTier: 4 },
    ],

    talanduo: { generalId: 'talanduo_aqita', cityId: 'city_talanduo', generalName: '阿契塔', portrait: '/assets/GREECE/talanduo_aqita.webp', eliteName: '塔兰托步兵', eliteTier: 4 },

    safuyi: [
        { generalId: 'safuyi_ameidi', cityId: 'city_shangbeili', generalName: '阿梅迪奥', portrait: '/assets/BURGUNDIANS/safuyi_ameidi.webp', eliteName: '白十字卫', eliteTier: 4 },
        { generalId: 'safuyi_daen', factionId: 'safuyi', cityId: 'city_turin', generalName: '道恩', portrait: '/assets/BURGUNDIANS/safuyi_daen.webp', eliteName: '都灵守军', eliteTier: 4 },   // 🔴 [2026-11-05 补将] 1706 年都灵围城守将（奥军将领受萨伏依公爵委任守城），守住至解围；守将例外名将候选，先挂普将档
    ],

    jiatailuoniya: [

        { generalId: 'gen_wifred_hairy', cityId: 'city_barcelona', generalName: '威弗雷德', portrait: '/assets/SPANISH/jiatailuoniya_weifuleide.webp', eliteName: '四杠旗卫', eliteTier: 4 },

        // 🔴 [2026-10-20 经典战规则] 阿布叶海亚＝马略卡摩尔总督（1229 战死）；马略卡城库无据点，取最近同风格据点巴塞罗那（LATIN，加泰罗尼亚）；势力仍写穆瓦希德；立绘留空

        { generalId: 'gen_abu_yahya', cityId: 'city_labate', generalName: '阿布叶海亚', portrait: '/assets/BERBER/gen_abu_yahya.webp', factionId: 'muwaxide', eliteName: '穆瓦骑手', eliteTier: 4 },

        { generalId: 'jiatailuoniya_ramon_iii', factionId: 'jiatailuoniya', cityId: 'city_barcelona', generalName: '拉蒙·贝伦格尔三世', portrait: '/assets/SPANISH/jiatailuoniya_ramon_iii.webp', eliteName: '巴利阿里远征舰队', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「把加泰罗尼亚、科林斯、马拉塔、暹罗、马楚的武将也补上」] 1114至1115年与比萨合攻马略卡、伊维萨；敌方主帅未核实，从普将；立绘待主人画
        { generalId: 'jiatailuoniya_ramon_iv', factionId: 'jiatailuoniya', cityId: 'city_barcelona', generalName: '拉蒙·贝伦格尔四世', portrait: '/assets/SPANISH/jiatailuoniya_ramon_iv.webp', eliteName: '托尔托萨围城军', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「把加泰罗尼亚、科林斯、马拉塔、暹罗、马楚的武将也补上」] 1148年围攻六个月攻取托尔托萨，次年取莱里达；敌方主帅无实名，从普将；立绘待主人画
        { generalId: 'jiatailuoniya_lauria', factionId: 'jiatailuoniya', cityId: 'city_barcelona', generalName: '罗杰·德·劳里亚', portrait: '/assets/SPANISH/jiatailuoniya_lauria.webp', eliteName: '阿拉贡桨帆舰队', eliteTier: 2 },   // 🔴 [2026-12-30 主人令「把加泰罗尼亚、科林斯、马拉塔、暹罗、马楚的武将也补上」] 1284年6月那不勒斯湾海战大破安茹舰队，生擒萨莱诺亲王查理；卡拉布里亚出身，为阿拉贡王室统舰队；立绘待主人画
    ],

    nasier: [

        { generalId: 'gen_muhammad_i', cityId: 'city_granada', generalName: '穆罕默德', portrait: '/assets/ORIE/gen_muhammad_i.webp', eliteName: '纳斯尔步兵', eliteTier: 4 },

        // 🔴 [2026-10-20 经典战规则] 穆罕默德十二世＝格拉纳达末代苏丹（1491 城降）→ 格拉纳达（SPANISH）；城堡时代卡斯蒂利亚军团；立绘留空

        { generalId: 'gen_muhammad_xii', cityId: 'city_granada', generalName: '穆罕默德十二世', portrait: '/assets/ORIE/gen_muhammad_xii.webp', eliteName: '纳斯尔卫队', eliteTier: 3 },

    ],

    seleisi: [

        // （西美昂已按史归保加利亚，见 baojialiya 块）

        // 公元前335年多瑙河渡河战役守帅（多瑙河北岸盖塔人的君主科托罗，名取自剧本该场对手主将队注释与世纪表的既定记载），立绘按铁律留空、待主人亲自放图分配

        { generalId: 'jite_shouling', cityId: 'city_plovdiv', generalName: '科托罗', portrait: '/assets/THRACIAN/jite_shouling.webp', eliteName: '佩尔特斯特', eliteTier: 3 },

        { generalId: 'gen_seuthes_iii', factionId: 'seleisi', cityId: 'city_seuthopolis', generalName: '塞乌特斯三世', portrait: '/assets/THRACIAN/gen_seuthes_iii.webp', eliteName: '奥德里轻盾兵', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 odrysian_late 块
    
        { generalId: 'seleisi_gen_62', factionId: 'seleisi', cityId: 'city_luxiweng', generalName: '科提斯四世', portrait: '/assets/THRACIAN/seleisi_gen_62.webp', eliteName: '色雷征战锐卒', eliteTier: 4 },
        { generalId: 'seleisi_shouling', factionId: 'seleisi', cityId: 'city_plovdiv', generalName: '色雷斯武将', portrait: '/assets/THRACIAN/seleisi_shouling.webp', eliteName: '色雷卫戍锐卒', eliteTier: 4 },   // 原写「色雷斯主将」
        { generalId: 'seleisi_brygi_shouling', factionId: 'seleisi', cityId: 'city_plovdiv', generalName: '色雷斯武将', portrait: '/assets/THRACIAN/seleisi_brygi_shouling.webp', eliteName: '色雷卫戍锐卒', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前492年伏击马尔多尼乌斯之色雷斯山地部族；原写「布里吉部族首领」
        { generalId: 'seleisi_edoni_shouling', factionId: 'seleisi', cityId: 'city_plovdiv', generalName: '色雷斯武将', portrait: '/assets/THRACIAN/seleisi_edoni_shouling.webp', eliteName: '色雷征战锐卒', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前436年安菲波利斯埃多尼部族统领；原写「埃多尼部族首领」
        { generalId: 'seleisi_kersobleptes', factionId: 'seleisi', cityId: 'city_plovdiv', generalName: '凯尔索布莱普特斯', portrait: '/assets/THRACIAN/seleisi_kersobleptes.webp', eliteName: '奥德里轻盾兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 色雷斯奥德里西亚国王，前341年被腓力二世击败废黜
        { generalId: 'seleisi_rhoemetalces_ii', factionId: 'seleisi', cityId: 'city_plovdiv', generalName: '罗伊梅塔尔克斯二世', portrait: '/assets/THRACIAN/seleisi_rhoemetalces_ii.webp', eliteName: '色雷斯城卫', eliteTier: 4 },   // Rhoemetalces II，21年固守菲利波波利斯，见塔西佗《编年史》卷三第38–39节。
    ],

    pufaerci: { generalId: 'gen_ludwig_iv', cityId: 'city_heidelberg', generalName: '路德维希', portrait: '/assets/GERMANIC/pufaerci_ludeweixi.webp', eliteName: '莱茵守卫', eliteTier: 4 },

    wei_guo: [
        { generalId: 'wei_guo_wangsunjia', factionId: 'wei_guo', cityId: 'city_puyang', generalName: '王孙贾', portrait: '/assets/CENTRAL/wei_guo_wangsunjia.webp', eliteName: '帝丘甲士', eliteTier: 4 },   // [2026-12-26 主人令补将] 卫灵公大夫，《论语·宪问》「王孙贾治军旅」；《左传》定公八年（前502）助卫侯拒晋；立绘待主人画
        { generalId: 'wei_guo_sunliangfu', factionId: 'wei_guo', cityId: 'city_puyang', generalName: '孙良夫', portrait: '/assets/CENTRAL/wei_guo_sunliangfu.webp', eliteName: '帝丘甲士', eliteTier: 4 },   // [2026-12-26 主人令补将] 《左传》成公二年（前589）率师侵齐、战于新筑；成公三年会晋郤克伐廧咎如；立绘待主人画
    ],
    gija_joseon: [
        { generalId: 'gija_joseon_jifou', factionId: 'gija_joseon', cityId: 'city_pyongyang', generalName: '箕否', portrait: '/assets/KOREA/gija_joseon_jifou.webp', eliteName: '王险戍卒', eliteTier: 4 },   // [2026-12-26 主人令补将] 《魏略》：秦并天下、筑长城到辽东，朝鲜王否略服属秦、不肯朝会；否死，子准立；立绘待主人画
    ],
    hansa: [
        { generalId: 'hansa_warendorp', factionId: 'hansa', cityId: 'city_lubeck', generalName: '瓦伦多普', portrait: '/assets/SAXONS/hansa_warendorp.webp', eliteName: '吕贝克弩兵', eliteTier: 4 },   // [2026-12-26 主人令补将] 布鲁诺·冯·瓦伦多普，吕贝克市长；1368—1369 年率汉萨军攻丹麦瓦尔德马四世，1369 年卒于斯科讷军中；立绘待主人画
        { generalId: 'hansa_simon_utrecht', factionId: 'hansa', cityId: 'city_hamburg', generalName: '西蒙乌得勒支', portrait: '/assets/SAXONS/hansa_simon_utrecht.webp', eliteName: '汉堡水兵', eliteTier: 4 },   // [2026-12-26 主人令补将] 汉萨船长；1401 年参与擒克劳斯，1432—1433 年率舰队讨弗里斯兰海盗、取埃姆登；立绘待主人画
    ],
    vitalien: [

        { generalId: 'gen_stortebeker', cityId: 'city_weishibi', generalName: '克劳斯', portrait: '/assets/SAXONS/hansa_kelaosi.webp', eliteName: '兄弟会水手', eliteTier: 4 },

    ],
    gaekwad: [
        { generalId: 'gaekwad_damaji', cityId: 'city_patan', generalName: '达马吉', portrait: '/assets/GURJARAS/gaekwad_damaji.webp', eliteName: '盖克瓦德骑兵', eliteTier: 4 },
    ],

    batawei: { generalId: 'gen_civilis', cityId: 'city_hague', generalName: '西维利斯', portrait: '/assets/GERMANIC/batawei_xiweilisi.webp', eliteName: '莱茵巴塔维营', eliteTier: 2 },

    weijing_york: { generalId: 'gen_eric_bloodaxe', cityId: 'city_york', generalName: '埃里克', portrait: '/assets/VIKINGS/gen_eric_bloodaxe.webp', eliteName: '丹麦家卫', eliteTier: 4 },

    puluowangsi: [
        // 🔴 [2026-10-24 主人令] 雷蒙四世＝图卢兹伯爵（首府图卢兹）；势力归法兰西（factionId: gaolu），存于此块仅历史原因。
        //    军团按「势力时代（法兰克=feudal）× 据点文化（FRANKS）」解析，仍是「封建时代法兰克军团」，无需写 legionName。
        { generalId: 'gen_raymond_iv', factionId: 'gaolu', cityId: 'city_toulouse', generalName: '雷蒙四世', portrait: '/assets/FRANKS/gen_raymond_iv.webp', eliteName: '法兰西骑士', eliteTier: 3 },
        // 🔴 [2026-10-24 修复「普罗旺斯 无武将」] 普罗旺斯伯国自己的将：贝朗热（1198–1245，普罗旺斯伯爵 1209–1245，
        //    都艾克斯 Aix）。按史：普罗旺斯伯国是真实政权（势力清理 plan-A 定 keep）；他镇守/治理普罗旺斯 → 势力＝普罗旺斯；
        //    城库无艾克斯，按「同文化的最近据点，远也照取」取普罗旺斯境内 FRANKS 的阿维尼翁（约 70km）。
        //    普将（无战役级大捷，以联姻外交与伯国治理著称）；精锐番号「普罗旺斯骑」T3；立绘留空（AI 不配图）。
        { generalId: 'gen_raymond_berenguer_iv', factionId: 'puluowangsi', cityId: 'city_avignon', generalName: '贝朗热', portrait: '/assets/FRANKS/gen_raymond_berenguer_iv.webp', eliteName: '普罗旺斯骑士', eliteTier: 3 },
    ],

    lunbadi: [

        // 🔴 [2026-10-20 经典战规则] 斯福尔扎＝米兰公爵（1515 马里尼亚诺败于弗朗索瓦一世）→ 米兰（LATIN）；帝国时代意大利雇佣军团；立绘留空

        { generalId: 'lunbadi_alboin', cityId: 'city_milan', generalName: '阿尔博因', portrait: '/assets/LATIN/lunbadi_alboin.webp', eliteName: '伦巴第铁甲骑', eliteTier: 2 },

        // 🔴 [2026-10-20 经典战规则] 提埃波洛＝米兰执政官（1237 科尔特努瓦被腓特烈二世所俘）→ 米兰（LATIN）；城堡×拉丁＝城堡时代意大利城邦军团；立绘留空

        // 🔴 [2026-10-20 经典战规则] 德西德里乌斯＝伦巴第末代国王（773 帕维亚被查理曼围降）→ 米兰·伦巴第；普将；立绘留空

        { generalId: 'lunbadi_desiderius', cityId: 'city_milan', generalName: '德西德里乌斯', portrait: '/assets/LATIN/lunbadi_desiderius.webp', eliteName: '帕维亚铁冠卫', eliteTier: 4 },

    ],

    donggete: [
        { generalId: 'gen_theodoric_great', cityId: 'city_ravenna', generalName: '狄奥多里克', portrait: '/assets/GOTHS/gen_theodoric_great.webp', eliteName: '东哥特铁骑', eliteTier: 1 },
        // 🔴 [2026-10-25 主人定「B」] 贝里格（Berig，Jordanes《哥特史》记 率哥特人自 Scandza 迁出的王；约 1–2 世纪，史源转述、传说成分）｜势力 东哥特（donggete 时代＝古典）｜据点 维斯比（哥特兰）｜普将（无实胜、无对阵）｜精锐「哥特战团」T4｜立绘留空
        // 🔴 [2026-10-20 主人令「遇到问题先看符合历史，下结论再动手」] 经典战回补安置按史实复核：奥多亚克＝意大利王，都拉文纳，493 年在拉文纳被围杀；美因茨与他无关 → 放拉文纳（donggete，风格 GOTHS）；仍挂本政权 rierman
        // 🔴 [2026-10-24 主人口径「据点、武将、势力、精锐、军团都是一个文化」] 武将文化=GOTHS（拉文纳风格）× 时代 antiquity → 古典时代西哥特军团；不再继承法兰克势力编制
        { generalId: 'rierman_odoacer', cityId: 'city_ravenna', factionId: 'heruli', generalName: '奥多亚克', portrait: '/assets/GOTHS/rierman_odoacer.webp', eliteName: '赫鲁利近卫团', eliteTier: 4 },
    ],

    xigete: [

        // 🔴 [2026-10-20 经典战规则] 罗德里克＝西哥特末代国王（711 瓜达莱特战败溺死）→ 托莱多·西哥特；普将；封建×哥特＝封建时代阿斯图里亚斯军团；立绘留空

        { generalId: 'xigete_roderic', cityId: 'city_toledo', generalName: '罗德里克', portrait: '/assets/GOTHS/xigete_roderic.webp' , eliteName: '西哥特亲兵', eliteTier: 4 },   // 🔴 卡斯蒂骑士是 1085 年阿方索六世的，不是 711 年西哥特的兵

        // 🔴 [2026-11-14 按史补] 狄奥多里克二世（西哥特王 453–466，都图卢兹；458 阿尔勒战败向马约里安乞和；462 取纳博讷、尼姆；466 为其弟尤里克所杀）｜势力 西哥特｜据点 图卢兹（王都）｜普将（无四闸全过之胜，存疑列普将）｜精锐「西哥特亲兵」T4｜立绘留空
        { generalId: 'xigete_diaoduolike_ii', factionId: 'xigete', cityId: 'city_toulouse', generalName: '狄奥多里克二世', portrait: '/assets/GOTHS/xigete_diaoduolike_ii.webp', eliteName: '西哥特亲兵', eliteTier: 4 },

        // 🔴 [2026-11-14 按史补] 弗雷德里克（Fredericus，西哥特王子、狄奥多里克二世之弟；463 率主力北渡卢瓦尔攻奥尔良，兵败阵亡）｜势力 西哥特｜据点 图卢兹（出征集合地）｜普将｜精锐「西哥特亲兵」T4｜立绘留空
        { generalId: 'xigete_fuleidelike', factionId: 'xigete', cityId: 'city_toulouse', generalName: '弗雷德里克', portrait: '/assets/GOTHS/xigete_fuleidelike.webp', eliteName: '西哥特亲兵', eliteTier: 4 },

        // 🔴 [2026-10-20 主人令「先定据点建筑风格，再放相同风格的武将」] 叶海亚＝托莱多泰法王（1085 托莱多陷落）→ 托莱多（GOTHS 西哥特风格）；势力仍挂倭马亚（factionId）；军团＝城堡时代伊比利亚军团（GOTHS×城堡）；立绘留空

    ],

    alagong: [

        { generalId: 'gen_james_i_aragon', cityId: 'city_zaragoza', generalName: '海梅', portrait: '/assets/SPANISH/gen_james_i_aragon.webp', eliteName: '阿拉贡骑士', eliteTier: 2 },

        // 🔴 [2026-10-20 主人令「放到离他事发地最近的相同建筑风格文化的据点」] 马尼拉改判 MALAY，西班牙文化的莱加斯皮按规则迁离事发地（马尼拉）最近的 SPANISH 据点＝萨拉戈萨，仍挂本政权 xishudongyin

        { generalId: 'gen_el_cid', factionId: 'kasidiliya', cityId: 'city_valencia', generalName: '熙德', portrait: '/assets/SPANISH/gen_el_cid.webp', eliteName: '巴伦西亚圣骑', eliteTier: 2 },

        { generalId: 'gen_eleanor', factionId: 'aboerleiya', eliteName: '撒丁岛长矛兵', eliteTier: 4, cityId: 'city_oristano', generalName: '埃莱奥诺拉', portrait: '/assets/SICILIANS/gen_eleanor.webp' },

    ],

    xila: [
        // 🔴 [2026-11-13 编年史第一段补将]
        { generalId: 'xila_paches', factionId: 'xila', cityId: 'city_yadian', generalName: '帕凯斯', portrait: '/assets/ATHENIANS/xila_paches.webp', eliteName: '雅典重装步兵', eliteTier: 3 },   // 前428 率千名重步兵自雅典赴莱斯博斯，筑墙围米蒂利尼，前427 受降（修昔底德 III.18、III.27–28）
        { generalId: 'xila_anaxicrates', factionId: 'xila', cityId: 'city_yadian', generalName: '阿纳克西克拉特斯', portrait: '/assets/ATHENIANS/xila_anaxicrates.webp', eliteName: '雅典三层桨手', eliteTier: 3 },   // 前450塞浦路斯萨拉米斯雅典舰队指挥，客蒙病故后接统（修昔底德 I.112）
        { generalId: 'xila_cleomedes', factionId: 'xila', cityId: 'city_yadian', generalName: '克莱奥梅德斯', portrait: '/assets/ATHENIANS/xila_cleomedes.webp', eliteName: '雅典重装步兵', eliteTier: 3 },   // 吕科墨德斯之子；前416 与提西亚斯统军自雅典赴米洛斯，围城陷之（修昔底德 V.84）
        { generalId: 'xila_callias', factionId: 'xila', cityId: 'city_yadian', generalName: '卡利亚斯', portrait: '/assets/ATHENIANS/xila_callias.webp', eliteName: '雅典重装步兵', eliteTier: 3 },   // 卡利亚德斯之子；前432 率二千重步兵自雅典赴波提狄亚，地峡会战胜而阵亡（修昔底德 I.61–63）
        { generalId: 'xila_myronides', factionId: 'xila', cityId: 'city_yadian', generalName: '米隆尼德斯', portrait: '/assets/ATHENIANS/xila_myronides.webp', eliteName: '雅典重装步兵', eliteTier: 3 },   // 前457 塔纳格拉败后六十二日，自雅典出兵奥诺菲塔大破维奥蒂亚人（修昔底德 I.108）
        { generalId: 'xila_tolmides', factionId: 'xila', cityId: 'city_yadian', generalName: '托尔米德斯', portrait: '/assets/ATHENIANS/xila_tolmides.webp', eliteName: '雅典水师', eliteTier: 4 },   // 前455 自雅典绕航伯罗奔尼撒焚吉雄船坞；前447 科罗尼亚战死（修昔底德 I.108、I.113）
        { generalId: 'xila_thrasybulus', factionId: 'xila', cityId: 'city_thebes', generalName: '斯拉叙布卢斯', portrait: '/assets/ATHENIANS/xila_thrasybulus.webp', eliteName: '萨摩斯舰队', eliteTier: 2 },   // 前403 自流亡地底比斯起兵占菲莱、下比雷埃夫斯，穆尼基亚破三十僭主（色诺芬《希腊史》II.4.2–19）
        { generalId: 'xila_iphicrates', factionId: 'xila', cityId: 'city_yadian', generalName: '伊菲克拉特斯', portrait: '/assets/ATHENIANS/xila_iphicrates.webp', eliteName: '雅典轻盾奇兵', eliteTier: 2 },   // 轻盾兵改革者；前391 勒卡乌姆以轻盾兵歼斯巴达营（色诺芬《希腊史》IV.5.11–17）；前372 自雅典航援科孚
        { generalId: 'xila_timotheus', factionId: 'xila', cityId: 'city_yadian', generalName: '提莫修斯', portrait: '/assets/ATHENIANS/xila_timotheus.webp', eliteName: '雅典三列桨舰队', eliteTier: 3 },   // 科农之子；前375 自雅典绕航伯罗奔尼撒，阿吕齐亚胜斯巴达舰队（色诺芬《希腊史》V.4.63–66）；前365 围萨摩斯十月下之
    // 🔴 [2026-11-13 主人授权补开篇武将] 编年史第一段第 3 棒
    { generalId: 'xila_callimachus', factionId: 'xila', cityId: 'city_yadian', generalName: '卡利马科斯', portrait: '/assets/ATHENIANS/xila_callimachus.webp', eliteName: '雅典重装步兵', eliteTier: 3 },   // 雅典军事执政官，前490 马拉松统右翼，战殁（希罗多德 VI.109–114）
    { generalId: 'xila_hagenong', factionId: 'xila', cityId: 'city_anfeibolisi', generalName: '哈格农', portrait: '/assets/ATHENIANS/xila_hagenong.webp', eliteName: '雅典枭卫', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 前437 建安菲波利斯并任建城者（修昔底德 IV.102）
    { generalId: 'xila_nixiyasi', factionId: 'xila', cityId: 'city_tiluo', generalName: '尼西亚斯', portrait: '/assets/ATHENIANS/xila_nixiyasi.webp', eliteName: '雅典枭卫', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 前426 奉命净化提洛岛、主持提洛竞技会
    { generalId: 'xila_feiluokelisi', factionId: 'xila', cityId: 'city_yanghe', generalName: '菲洛克利斯', portrait: '/assets/ATHENIANS/xila_feiluokelisi.webp', eliteName: '雅典水师', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 前405 率雅典舰队泊羊河，被吕山德突袭
        { generalId: 'bfe2_conon', cityId: 'city_yadian', generalName: '科农', portrait: '/assets/ATHENIANS/bfe2_conon.webp', eliteName: '雅典枭卫', eliteTier: 4 },
        { generalId: 'bfe2_cleon', cityId: 'city_yadian', generalName: '克里昂', portrait: '/assets/ATHENIANS/bfe2_cleon.webp', eliteName: '雅典枭卫', eliteTier: 4 },

        { generalId: 'gen_themistocles', cityId: 'city_yadian', generalName: '地米斯托克利', portrait: '/assets/ATHENIANS/gen_themistocles.webp', eliteName: '雅典重步阵', eliteTier: 2 },

        // 🔴 [2026-10-20 经典战规则] 米太亚德＝前490 马拉松之战雅典方主将（史有其人，双身份：据点武将＋达提斯经典战敌将）；立绘留空走回落

        { generalId: 'gen_miltiades', cityId: 'city_yadian', generalName: '米太亚德', portrait: '/assets/ATHENIANS/gen_miltiades.webp' , eliteName: '雅典重步阵', eliteTier: 2 },   // 🔴 马拉松以雅典重装步兵破波斯轻装（城里原配「萨拉米斯舰」是海军）

        // 公元前323年普拉塔纳斯战役统帅（希腊反马其顿联军统帅莱奥斯塞尼斯）。

        // 🔴 [2026-09-19 主人令「全删除」] 该战役事件已删除；**人物记录保留**。

        // 立绘按铁律留空走回落、待主人亲自放图分配

        { generalId: 'xila_leosthenes', cityId: 'city_yadian', generalName: '莱奥斯塞尼斯', portrait: '/assets/ATHENIANS/xila_leosthenes.webp', eliteName: '雅典枭卫', eliteTier: 4 },

        // 公元前322年克兰农战役希腊同盟军总司令（接替阵亡莱奥斯塞尼斯之安提菲洛斯）。

        // 🔴 [2026-09-19 主人令「全删除」] 该战役事件已删除；**人物记录保留**。

        // 立绘按铁律留空走回落、待主人亲自放图分配

        { generalId: 'xila_antiphilus', cityId: 'city_yadian', generalName: '安提菲卢斯', portrait: '/assets/ATHENIANS/xila_antiphilus.webp', eliteName: '雅典枭卫', eliteTier: 4 },

        { generalId: 'gen_aristides', factionId: 'xila', cityId: 'city_yadian', generalName: '阿里斯提德', portrait: '/assets/ATHENIANS/gen_aristides.webp', eliteName: '雅典重步阵', eliteTier: 2 },

        { generalId: 'fujisi_fujiweng', factionId: 'xila', cityId: 'city_yadian', generalName: '福基翁', portrait: '/assets/ATHENIANS/fujisi_fujiweng.webp', eliteName: '雅典枭卫', eliteTier: 4 },

        { generalId: 'gen_chabrias', factionId: 'xila', cityId: 'city_yadian', generalName: '卡布里亚斯', portrait: '/assets/ATHENIANS/gen_chabrias.webp', eliteName: '雅典重步阵', eliteTier: 2 },
        // 🔴 [2026-11-12 主人令「9 位缺库主角要补」] 客蒙（雅典将军，前466 欧里梅敦河口大捷、前450 卒于塞浦路斯；修昔底德 I.98–112、普鲁塔克《客蒙传》）｜势力 雅典｜据点 雅典（ATHENIANS 文化）｜普将（五表待补）｜精锐「雅典水师」T4｜立绘留空
        { generalId: 'xila_cimon', factionId: 'xila', cityId: 'city_yadian', generalName: '客蒙', portrait: '/assets/ATHENIANS/xila_cimon.webp', eliteName: '提洛同盟舰队', eliteTier: 1 },
        // 🔴 [2026-11-27 第30轮 evt_0084] 克桑提普斯（伯里克利之父；前479 米卡列率雅典舰队；希罗多德 IX.90–106；立绘留待主人）
        { generalId: 'xila_xanthippus', factionId: 'xila', cityId: 'city_yadian', generalName: '克桑提普斯', portrait: '/assets/ATHENIANS/xila_xanthippus.webp', eliteName: '雅典三列桨舰队', eliteTier: 3 },   // 伯里克利之父；前479 率雅典舰队自提洛东渡，米卡列登岸督雅典重步兵破波斯营（希罗多德 IX.90–106；普鲁塔克《伯里克利传》3）
        // 🔴 [2026-11-12 主人令「9 位缺库主角要补」] 伯里克利（雅典首席将军，前5世纪中后期主政；前440 萨摩斯战争、伯罗奔尼撒战争初期染疫卒于前429；修昔底德 II.65、普鲁塔克《伯里克利传》）｜势力 雅典｜据点 雅典（ATHENIANS 文化）｜普将（五表待补）｜精锐「雅典水师」T4｜立绘留空
        { generalId: 'xila_pericles', factionId: 'xila', cityId: 'city_yadian', generalName: '伯里克利', portrait: '/assets/ATHENIANS/xila_pericles.webp', eliteName: '比雷埃夫斯水师', eliteTier: 3 },
        // 🔴 [2026-11-12 主人令「9 位缺库主角要补」] 亚西比德（雅典将军，前432 波提狄亚从军、前415 西西里远征、后转投斯巴达/波斯，前404 遇刺；修昔底德 V–VI、普鲁塔克《亚西比德传》）｜势力 雅典｜据点 雅典（ATHENIANS 文化）｜普将（五表待补）｜精锐「雅典骑兵」T3｜立绘留空
        { generalId: 'xila_alcibiades', factionId: 'xila', cityId: 'city_yadian', generalName: '亚西比德', portrait: '/assets/ATHENIANS/xila_alcibiades.webp', eliteName: '赫勒斯滂舰队', eliteTier: 2 },
        // 🔴 [2026-11-12 主人令「9 位缺库主角要补」] 色诺芬（雅典人，前401 库纳克萨后率万人北撤，后随斯巴达阿格西劳斯；《长征记》《希腊史》）｜势力 雅典｜据点 雅典（ATHENIANS 文化）｜普将（五表待补）｜精锐「希腊雇佣兵」T3｜立绘留空
        { generalId: 'xila_xenophon', factionId: 'xila', cityId: 'city_yadian', generalName: '色诺芬', portrait: '/assets/ATHENIANS/xila_xenophon.webp', eliteName: '万人长征兵团', eliteTier: 2 },
        // 🔴 [2026-11-12 主人令「9 位缺库主角要补」] 德摩斯梯尼（雅典将军，非演说家；前425 皮洛斯/斯发克特里亚、前413 西西里远征败亡；修昔底德 IV、VII）｜势力 雅典｜据点 雅典（ATHENIANS 文化）｜普将（五表待补）｜精锐「雅典轻步兵」T3｜立绘留空
        { generalId: 'xila_demosthenes', factionId: 'xila', cityId: 'city_yadian', generalName: '德摩斯梯尼', portrait: '/assets/ATHENIANS/xila_demosthenes.webp', eliteName: '雅典轻盾奇兵', eliteTier: 2 },

        { generalId: 'xila_phormio', factionId: 'xila', cityId: 'city_yadian', generalName: '福尔米奥', portrait: '/assets/ATHENIANS/xila_phormio.webp', eliteName: '雅典三列桨舰队', eliteTier: 3 },   // [2026-11-21 同号限一档] 原挂 T2；与提莫修斯 T3 统一。雅典海军名将，前429年诺帕克都海峡以寡胜众破克涅穆斯
        { generalId: 'xila_hippocrates', factionId: 'xila', cityId: 'city_yadian', generalName: '希波克拉底', portrait: '/assets/ATHENIANS/xila_hippocrates.webp', eliteName: '雅典枭卫', eliteTier: 4 },   // [2026-11-18 编年史补将] 雅典十将军之一（阿利夫龙之子），前424年德利乌姆阵亡
        { generalId: 'xila_thrasyllus', factionId: 'xila', cityId: 'city_yadian', generalName: '色拉绪卢斯', portrait: '/assets/ATHENIANS/xila_thrasyllus.webp', eliteName: '赫勒斯滂舰队', eliteTier: 2 },   // [2026-11-18 编年史补将] 雅典十将军，前411破明达罗斯、前406阿吉努萨伊破卡利克拉提达斯
        { generalId: 'xila_theramenes', factionId: 'xila', cityId: 'city_yadian', generalName: '塞拉梅尼', portrait: '/assets/ATHENIANS/xila_theramenes.webp', eliteName: '雅典水师', eliteTier: 4 },   // [2026-11-18 编年史补将] 雅典政客与全权议和代表，前404年雅典降斯巴达
        { generalId: 'xila_argaeus_ii', factionId: 'xila', cityId: 'city_yadian', generalName: '阿尔盖乌斯', portrait: '/assets/ATHENIANS/xila_argaeus_ii.webp', eliteName: '雅典水师', eliteTier: 4 },   // [2026-11-18 编年史补将] 马其顿争位王子（获雅典曼提亚斯助阵），前359年梅托涅败于腓力二世
    ],

    fulandesi: [

        { generalId: 'gen_robert_ii', factionId: 'didi', cityId: 'city_calais', generalName: '罗贝尔二世', portrait: '/assets/BURGUNDIANS/gen_robert_ii.webp', eliteName: '阿图瓦盾卫', eliteTier: 4 },

        // 🔴 [2026-11-11 GG第五轮·补空势力史实武将] 罗贝尔一世（1216–1250，路易九世之弟，1237 年首封阿图瓦伯爵，第七次十字军前锋统帅）

        { generalId: 'fulandesi_robert_i', factionId: 'fulandesi', cityId: 'city_calais', generalName: '罗贝尔一世', portrait: '/assets/FRANKS/fulandesi_robert_i.webp', eliteName: '阿图瓦骑士', eliteTier: 3 },

    ],

    // 大胆查理＝瓦卢瓦勃艮第末代公爵，同属勃艮第公国 → 挂勃艮第公国（与无畏的约翰、好人菲利普同一国）

    bulabante: { generalId: 'bulabante_yuehanyishi', cityId: 'city_bulusaier', generalName: '约翰一世', portrait: '/assets/BURGUNDIANS/bulabante_yuehanyishi.webp', eliteName: '布拉班特骑士', eliteTier: 2 },

    gaolu: [
        // 🔴 [2026-10-20 经典战规则] 劳多尼耶＝法国胡格诺首领（1565 卡罗琳堡被杀）→ 巴黎（FRANKS）；帝国时代法兰西军团；立绘留空

        { generalId: 'gen_charles_vii', cityId: 'city_bali', generalName: '查理七世', portrait: '/assets/FRANKS/gen_charles_vii.webp', eliteName: '塞纳卫队', eliteTier: 4 },

        // 🔴 [2026-10-20 经典战规则] 路易十一＝法国国王（1465 蒙特莱里与大胆查理交战）→ 巴黎（FRANKS）；城堡时代法兰西骑士军团；立绘留空

        { generalId: 'gen_louis_xi', cityId: 'city_bali', generalName: '路易十一', portrait: '/assets/FRANKS/gen_louis_xi.webp', eliteName: '法兰西宪兵骑', eliteTier: 2 },

        // 🔴 [2026-10-20 经典战规则] 布锡考特＝法国元帅（1415 阿金库尔被俘）→ 巴黎（FRANKS）；城堡时代法兰西骑士军团；立绘留空

        { generalId: 'gen_boucicaut', cityId: 'city_bali', generalName: '布锡考特', portrait: '/assets/FRANKS/gen_boucicaut.webp', eliteName: '法兰西骑士', eliteTier: 3 },

        // 🔴 [2026-10-20 经典战规则] 约翰二世＝法兰西瓦卢瓦王朝国王（1356 普瓦捷被黑太子击败被俘）→ 巴黎·法兰西；普将；封建×法兰克＝封建时代法兰克军团；立绘留空

        { generalId: 'gaolu_john_ii', cityId: 'city_bali', generalName: '约翰二世', portrait: '/assets/FRANKS/gaolu_john_ii.webp', eliteName: '塞纳卫队', eliteTier: 4 },

        { generalId: 'gen_raymond_v', factionId: 'gaolu', cityId: 'city_toulouse', generalName: '雷蒙五世', portrait: '/assets/FRANKS/gen_raymond_v.webp', eliteName: '奥克十字卫', eliteTier: 4 },

        { generalId: 'gen_joanofarc', factionId: 'gaolu', cityId: 'city_chambord', generalName: '贞德', portrait: '/assets/FRANKS/gen_joanofarc.webp', eliteName: '圣女卫队', eliteTier: 2 },

        { generalId: 'gaolu_lahire', factionId: 'gaolu', cityId: 'city_lansi', generalName: '拉海尔', portrait: '/assets/FRANKS/gaolu_lahire.webp', eliteName: '法兰克骑兵', eliteTier: 3 },
        { generalId: 'gaolu_alencon', factionId: 'gaolu', cityId: 'city_lansi', generalName: '阿朗松公爵', portrait: '/assets/FRANKS/gaolu_alencon.webp', eliteName: '法兰克骑兵', eliteTier: 3 },
        { generalId: 'gaolu_bertrand', factionId: 'gaolu', cityId: 'city_bordeaux', generalName: '伯特兰爵士', portrait: '/assets/FRANKS/gaolu_bertrand.webp', eliteName: '法兰克弓手', eliteTier: 4 },
        { generalId: 'gaolu_demetz', factionId: 'gaolu', cityId: 'city_lansi', generalName: '德梅斯爵士', portrait: '/assets/FRANKS/gaolu_demetz.webp', eliteName: '法兰克骑士', eliteTier: 3 },
        { generalId: 'gaolu_josselyne', factionId: 'gaolu', cityId: 'city_lansi', generalName: '盖佐斯尔立', portrait: '/assets/FRANKS/gaolu_josselyne.webp', eliteName: '法兰克侍从', eliteTier: 4 },
        { generalId: 'gaolu_graville', factionId: 'gaolu', cityId: 'city_lansi', generalName: '格拉维尔领主', portrait: '/assets/FRANKS/gaolu_graville.webp', eliteName: '法兰克弓手', eliteTier: 4 },
        { generalId: 'gaolu_richemont', factionId: 'gaolu', cityId: 'city_lansi', generalName: '理察蒙', portrait: '/assets/FRANKS/gaolu_richemont.webp', eliteName: '布列塔尼骑兵', eliteTier: 3 },
        { generalId: 'gaolu_bureau', factionId: 'gaolu', cityId: 'city_bali', generalName: '让彼罗', portrait: '/assets/FRANKS/gaolu_bureau.webp', eliteName: '巴黎王室炮队', eliteTier: 4 },
        { generalId: 'gaolu_lorrain', factionId: 'gaolu', cityId: 'city_bali', generalName: '让德洛兰', portrait: '/assets/FRANKS/gaolu_lorrain.webp', eliteName: '攻城工匠', eliteTier: 4 },
        { generalId: 'gaolu_jeannehachette', factionId: 'gaolu', cityId: 'city_bali', generalName: '让娜阿谢', portrait: '/assets/FRANKS/gaolu_jeannehachette.webp', eliteName: '博韦斧卫', eliteTier: 4 },

        { generalId: 'gen_laudonniere', factionId: 'gaolu', cityId: 'city_bali', generalName: '劳多尼耶', portrait: '/assets/FRANKS/gen_laudonniere.webp', eliteName: '塞纳卫队', eliteTier: 4 },
        { generalId: 'gen_francis_i', factionId: 'gaolu', cityId: 'city_chambord', generalName: '弗朗索瓦', portrait: '/assets/FRANKS/gen_francis_i.webp', eliteName: '法兰西敕令骑', eliteTier: 1 },
    
        { generalId: 'gaolu_gen_628', factionId: 'gaolu', cityId: 'city_damietta', generalName: '路易九世', portrait: '/assets/FRANKS/gaolu_gen_628.webp', eliteName: '法兰镇军丙营', eliteTier: 4 },
        { generalId: 'gaolu_gen_642', factionId: 'gaolu', cityId: 'city_bruges', generalName: '雨果基耶雷', portrait: '/assets/FRANKS/gaolu_gen_642.webp', eliteName: '法兰镇军丙营', eliteTier: 4 },
        { generalId: 'gaolu_gen_646', factionId: 'gaolu', cityId: 'city_toulouse', generalName: '路易德普瓦捷', portrait: '/assets/FRANKS/gaolu_gen_646.webp', eliteName: '法兰镇军丙营', eliteTier: 4 },
        { generalId: 'gaolu_gen_647', factionId: 'gaolu', cityId: 'city_bali', generalName: '腓力六世', portrait: '/assets/FRANKS/gaolu_gen_647.webp', eliteName: '法兰镇军丙营', eliteTier: 4 },
        { generalId: 'gaolu_gen_648', factionId: 'gaolu', cityId: 'city_calais', generalName: '让德维也纳', portrait: '/assets/FRANKS/gaolu_gen_648.webp', eliteName: '法兰中军精骑', eliteTier: 3 },
        { generalId: 'gaolu_gen_649', factionId: 'gaolu', cityId: 'city_bali', generalName: '让德利勒', portrait: '/assets/FRANKS/gaolu_gen_649.webp', eliteName: '法兰镇军丙营', eliteTier: 4 },
        { generalId: 'gaolu_gen_651', factionId: 'gaolu', cityId: 'city_rennes', generalName: '贝特朗杜盖克兰', portrait: '/assets/FRANKS/gaolu_gen_651.webp', eliteName: '黑甲游击骑兵', eliteTier: 2 },
        { generalId: 'gaolu_gen_653', factionId: 'gaolu', cityId: 'city_bali', generalName: '加斯东费比斯', portrait: '/assets/FRANKS/gaolu_gen_653.webp', eliteName: '法兰中军精骑', eliteTier: 3 },
        { generalId: 'gaolu_gen_668', factionId: 'gaolu', cityId: 'city_caen', generalName: '纪尧姆德蒙特纳', portrait: '/assets/FRANKS/gaolu_gen_668.webp', eliteName: '法兰镇军丙营', eliteTier: 4 },
        { generalId: 'gaolu_gen_669', factionId: 'gaolu', cityId: 'city_rouen', generalName: '居伊勒布泰耶', portrait: '/assets/FRANKS/gaolu_gen_669.webp', eliteName: '法兰镇军丙营', eliteTier: 4 },
        { generalId: 'gaolu_gen_691', factionId: 'gaolu', cityId: 'city_turin', generalName: '纪尧姆德古菲耶', portrait: '/assets/FRANKS/gaolu_gen_691.webp', eliteName: '法兰镇军丙营', eliteTier: 4 },
    ],

    kaernute: { generalId: 'gen_kaernute_kotuatousi', cityId: 'city_shatteer', generalName: '科图阿图斯', portrait: '/assets/FRANKS/gen_kaernute_kotuatousi.webp', eliteName: '橡木铁卫', eliteTier: 4 },

    yinggelan: [
        { generalId: 'bfe_harold_godwinson', factionId: 'yinggelan', cityId: 'city_lundun', generalName: '哈罗德二世', portrait: '/assets/BRITONS/bfe_harold_godwinson.webp', eliteName: '撒克逊侍卫斧兵', eliteTier: 2 },
                // 约翰·史密斯（1580–1631，弗吉尼亚殖民地开拓者与詹姆斯敦总督）→ 詹姆斯敦（BRITONS）
                // 亨利·摩根（1635–1688，私掠舰队司令、牙买加副总督）→ 皇家港（BRITONS）
{ generalId: 'yinggelan_yuehanjifade', factionId: 'yinggelan', cityId: 'city_geluosite', generalName: '约翰吉法德', portrait: '/assets/BRITONS/yinggelan_yuehanjifade.webp', eliteName: '边区戍兵', eliteTier: 4 },   // 🔴 [2026-11-01 补将·移将] 1282 任布伊尔斯城堡守将，12-11 出兵伊尔丰桥设伏，卢埃林阵亡（《布鲁特诸王编年史》）｜布伊尔斯＝凯尔特据点、将属英格兰→③ 就近 BRITONS 据点格洛斯特（86km）
        // 🔴 [2026-10-24 主人令] 弗农＝英国海军上将（1741 卡塔赫纳围攻指挥官）；城库无牙买加/皇家港，
        //    按「无合适据点取离战场最近的同风格城」改挂新阿姆斯特丹（SAXONS，3375km；比温彻斯特 8420km 近）；军团不变。
        // 🔴 [2026-10-25 主人令「全面修复」] 弗农＝英国海军上将，原挂新阿姆斯特丹（日耳曼文化）与本人文化不符；
        //    按「无合适据点取离事发地（卡塔赫纳）最近的同风格城」改挂坎佩尔（BRITONS，7769km，最近的同文化城）。

        { generalId: 'gen_henry_v', cityId: 'city_winchester', generalName: '亨利五世', portrait: '/assets/BRITONS/gen_henry_v.webp', eliteName: '英格兰长弓', eliteTier: 1 },

        // 🔴 [2026-10-20 经典战规则] 萨福克伯爵＝1429 奥尔良围城英军指挥（后被俘）→ 温彻斯特（SAXONS）；城堡时代易北河军团；立绘留空

        { generalId: 'gen_suffolk', cityId: 'city_winchester', generalName: '萨福克伯爵', portrait: '/assets/BRITONS/gen_suffolk.webp', eliteName: '英格兰骑士', eliteTier: 3 },

        // 🔴 [2026-10-20 经典战规则] 瓦伦＝英格兰驻苏格兰统帅（1297 斯特灵桥被华莱士击败）→ 伦敦·英格兰；普将；封建×萨克森＝封建时代奥斯特法伦军团；立绘留空

        { generalId: 'yinggelan_warenne', cityId: 'city_lundun', generalName: '瓦伦', portrait: '/assets/BRITONS/yinggelan_warenne.webp', eliteName: '英格兰王卫', eliteTier: 4 },

        { generalId: 'gen_edward_longshanks', factionId: 'yinggelan', cityId: 'city_kanafeng', generalName: '长腿爱德华', portrait: '/assets/BRITONS/gen_edward_longshanks.webp', eliteName: '威尔士长弓', eliteTier: 2 },

        { generalId: 'gen_gilbert', factionId: 'yinggelan', cityId: 'city_geluosite', generalName: '吉尔伯特', portrait: '/assets/BRITONS/gen_gilbert.webp', eliteName: '英格兰王卫', eliteTier: 4 },

        { generalId: 'yinggelan_lionheart', factionId: 'yinggelan', cityId: 'city_lundun', generalName: '狮心王理查', portrait: '/assets/BRITONS/yinggelan_lionheart.webp', eliteName: '狮心卫队', eliteTier: 2 },
        { generalId: 'yinggelan_henryii', factionId: 'yinggelan', cityId: 'city_lundun', generalName: '英格兰亨利二世', portrait: '/assets/BRITONS/yinggelan_henryii.webp', eliteName: '英格兰骑士', eliteTier: 3 },
        { generalId: 'yinggelan_clare', factionId: 'yinggelan', cityId: 'city_kanafeng', generalName: '理查德克莱尔', portrait: '/assets/BRITONS/yinggelan_clare.webp', eliteName: '威尔士弓手', eliteTier: 3 },
        { generalId: 'yinggelan_fastolf', factionId: 'yinggelan', cityId: 'city_lundun', generalName: '约翰法斯托夫', portrait: '/assets/BRITONS/yinggelan_fastolf.webp', eliteName: '东盎弓手', eliteTier: 4 },
        { generalId: 'yinggelan_robinhood', factionId: 'yinggelan', cityId: 'city_norwich', generalName: '罗宾汉', portrait: '/assets/BRITONS/yinggelan_robinhood.webp', eliteName: '绿林弓手', eliteTier: 3 },
        { generalId: 'yinggelan_littlejohn', factionId: 'yinggelan', cityId: 'city_norwich', generalName: '小约翰', portrait: '/assets/BRITONS/yinggelan_littlejohn.webp', eliteName: '绿林棍手', eliteTier: 4 },
        { generalId: 'yinggelan_nottingham', factionId: 'yinggelan', cityId: 'city_norwich', generalName: '英格兰武将', portrait: '/assets/BRITONS/yinggelan_nottingham.webp', eliteName: '郡守卫队', eliteTier: 4 },   // 原写「诺丁安的郡长」
        { generalId: 'yinggelan_friartuck', factionId: 'yinggelan', cityId: 'city_norwich', generalName: '塔克修士', portrait: '/assets/BRITONS/yinggelan_friartuck.webp', eliteName: '修士卫队', eliteTier: 4 },
        { generalId: 'yinggelan_tostig', factionId: 'yinggelan', cityId: 'city_york', generalName: '托斯蒂格', portrait: '/assets/BRITONS/yinggelan_tostig.webp', eliteName: '约克长柄斧卫', eliteTier: 4 },   // 按史：诺森布里亚伯爵（1055–1065），驻地约克；1066 与挪威王哈拉尔三世联军攻约克、战死斯坦福桥（《盎格鲁-撒克逊编年史》）；文化随据点＝BRITONS（英格兰）
        { generalId: 'gen_black_prince', factionId: 'yinggelan', cityId: 'city_lundun', generalName: '黑太子', portrait: '/assets/BRITONS/gen_black_prince.webp', eliteName: '英格兰长弓', eliteTier: 1 },

        { generalId: 'yinggelan_delake', factionId: 'yinggelan', cityId: 'city_plymouth', generalName: '德雷克', portrait: '/assets/BRITONS/yinggelan_delake.webp', eliteName: '金鹿号船队', eliteTier: 2 },
    
        { generalId: 'yinggelan_gen_588', factionId: 'yinggelan', cityId: 'city_geluosite', generalName: '拉尔夫', portrait: '/assets/BRITONS/yinggelan_gen_588.webp', eliteName: '英格征战锐卒', eliteTier: 4 },
        { generalId: 'yinggelan_gen_590', factionId: 'yinggelan', cityId: 'city_york', generalName: '瓦尔塞奥夫', portrait: '/assets/BRITONS/yinggelan_gen_590.webp', eliteName: '英格征战锐卒', eliteTier: 4 },
        { generalId: 'yinggelan_gen_641', factionId: 'yinggelan', cityId: 'city_lundun', generalName: '爱德华三世', portrait: '/assets/BRITONS/yinggelan_gen_641.webp', eliteName: '英格兰长弓兵', eliteTier: 1 },
        { generalId: 'yinggelan_gen_644', factionId: 'yinggelan', cityId: 'city_kanpeier', generalName: '威廉德博亨', portrait: '/assets/BRITONS/yinggelan_gen_644.webp', eliteName: '英格中军精骑', eliteTier: 3 },
        { generalId: 'yinggelan_gen_645', factionId: 'yinggelan', cityId: 'city_bordeaux', generalName: '格罗斯蒙特', portrait: '/assets/BRITONS/yinggelan_gen_645.webp', eliteName: '阿基坦长弓兵', eliteTier: 2 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「亨利·德·格罗斯蒙特」
        { generalId: 'yinggelan_gen_650', factionId: 'yinggelan', cityId: 'city_bordeaux', generalName: '让德格拉伊', portrait: '/assets/BRITONS/yinggelan_gen_650.webp', eliteName: '英格中军精骑', eliteTier: 3 },

        { generalId: 'yinggelan_stephen', factionId: 'yinggelan', cityId: 'city_lundun', generalName: '布洛瓦的斯蒂芬', portrait: '/assets/BRITONS/yinggelan_stephen.webp', eliteName: '英格征战锐卒', eliteTier: 4 },   // 🔴 [2026-12-27 主人令「没有添加的武将，请添加」] 原版单章剧本主角；1141年林肯之战被俘
    ],

    piketai: [
        { generalId: 'gen_onuist_i', cityId: 'city_aidingbao', generalName: '奥恩格斯', portrait: '/assets/CELTS/gen_onuist_i.webp', eliteName: '凯尔特战团', eliteTier: 3 },
        // 🔴 [2026-10-25 主人令「存在就建」] 卡尔加库斯（Calgacus，83/84 蒙斯格劳庇乌斯战役，喀里多尼亚抗罗马联军领袖，塔西佗《阿古利可拉传》）；势力 皮克特；据点 斯昆（皮克特/阿尔巴王都，距喀里多尼亚核心 73km，同文化最近）；普将（战败，实胜闸不过）；精锐「皮克特战团」T4；立绘留空
    ],

    mangsite: { generalId: 'mangsite_bulaienbolu', cityId: 'city_kasheer', generalName: '布赖恩博鲁', portrait: '/assets/CELTS/mangsite_bulaienbolu.webp', eliteName: '达尔卡斯斧卫', eliteTier: 2 },

    tuomengde: { generalId: 'tuomengde_aobulaien', cityId: 'city_limerick', generalName: '奥布赖恩', portrait: '/assets/CELTS/tuomengde_aobulaien.webp', eliteName: '托蒙德重斧卫', eliteTier: 4 },

    bulietani: [

        { generalId: 'gen_alain_i', cityId: 'city_rennes', generalName: '阿兰', portrait: '/assets/CELTS/gen_alain_i.webp', eliteName: '白貂骁卫', eliteTier: 4 },
        { generalId: 'gen_gilles_de_rais', factionId: 'bulietani', cityId: 'city_nantes', generalName: '吉尔德雷斯', portrait: '/assets/CELTS/gen_gilles_de_rais.webp', eliteName: '白貂骁卫', eliteTier: 4 },

    
        { generalId: 'bulietani_gen_643', factionId: 'bulietani', cityId: 'city_rennes', generalName: '查理德布卢瓦', portrait: '/assets/CELTS/bulietani_gen_643.webp', eliteName: '布列征战锐卒', eliteTier: 4 },
    ],

    saierweiya: [

        { generalId: 'gen_stefan_dusan', eliteName: '拉什卡重甲骑', eliteTier: 1, cityId: 'city_skopje', generalName: '斯蒂芬杜尚', portrait: '/assets/SLAVIC/gen_stefan_dusan.webp' },   // 🔴 [2026-11-23 主人令] 原「杜尚重甲骑」把本人名杜尚写进番号（播报会念成「斯蒂芬杜尚亲率杜尚重甲骑」），按核定表回退「拉什卡重甲骑」（塞尔维亚王畿拉什卡）

        // 🔴 [2026-10-20 经典战规则] 武卡辛＝塞尔维亚领主（1371 马里查战役与弟乌格列沙一同战死）→ 普里莱普无据点，取最近同风格据点贝尔格莱德（SLAVIC）；城堡×斯拉夫＝城堡时代博亚尔重骑军团；立绘留空

        { generalId: 'gen_vukasin', eliteName: '普里莱普枪骑', eliteTier: 3, cityId: 'city_prilep', generalName: '武卡辛', portrait: '/assets/SLAVIC/gen_vukasin.webp' }, // 普里莱普领主本部

        { generalId: 'gen_carpini', factionId: 'jiaohuangguo', cityId: 'city_antiwali', generalName: '柏朗嘉宾', portrait: '/assets/ROMA/zeta_bolangjiabin.webp', eliteName: '塞尔维白鹰', eliteTier: 4 },

    ],

    luoma_diguo: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'jiaohuangguo_leoi', factionId: 'luoma_diguo', cityId: 'city_luoma', generalName: '教皇利奥一世', portrait: '/assets/ROMA/jiaohuangguo_leoi.webp', eliteName: '教廷卫队', eliteTier: 4 },
        // 🔴 [2026-11-09 主人令「先确立这些军团该存在吗，然后给存在的军团补武将，没有的话就新建武将」]
        //    斯提利科（约 359–408，西罗马大元帅，驻节米兰；402 波伦提亚、403 维罗纳两败阿拉里克，406 菲埃索莱全歼拉达盖苏斯）｜势力 罗马｜据点 米兰（LATIN）｜名将｜精锐「罗马军团」T1（挂第 2 人，到上限）｜立绘留空
        { generalId: 'bfe_stilicho', factionId: 'luoma_diguo', cityId: 'city_milan', generalName: '斯提利科', portrait: '/assets/ROMA/bfe_stilicho.webp', eliteName: '西方野战骑', eliteTier: 1 },
        // 🔴 [2026-10-25 补B] 维特里乌斯（Vetilius，前 2 世纪罗马将领；前 147 被维里亚图斯伏击杀）｜势力 罗马帝国｜据点 罗马城（ROMA 文化）｜普将（实败）｜精锐「罗马军团兵」T4｜立绘留空
        // 🔴 [2026-11-09 主人令「新建一个武将，尽量符合历史」] 特里阿里乌斯（Gaius Valerius Triarius，卢库卢斯麾下副将；前 67 年泽拉之战被密特里达梯六世击败）｜势力 罗马共和国｜据点 罗马城（ROMA 文化）｜普将（实败）｜精锐「罗马军团兵」T4（挂第 8 人，到上限）｜立绘留空
        { generalId: 'bfe3_63', cityId: 'city_teerier', generalName: '霍尔多尼乌斯', portrait: '/assets/ROMA/bfe3_63.webp', eliteName: '罗马鹰旗步兵', eliteTier: 4 },

        // 2026-10-20 主人令「有名字的武将都要安置在据点」：坎尼战役两位罗马执政官 + 末代名将埃提乌斯 → 罗马城；ROMA×古典＝罗马军团

        { generalId: 'aitiliusi', cityId: 'city_lyon', generalName: '埃提乌斯', portrait: '/assets/ROMA/aitiliusi.webp' , eliteName: '高卢机动骑', eliteTier: 1},

        // 🔴 [2026-10-20 经典战规则] 教皇利奥九世＝1053 奇维塔特之战教皇联军主帅（被诺曼人击败被俘）→ 罗马城·罗马帝国（教皇国无独立势力，挂该城势力，报告）；普将；封建×罗马＝封建时代拉丁姆军团；立绘留空

        { generalId: 'luoma_diguo_leo_ix', factionId: 'jiaohuangguo', cityId: 'city_luoma', generalName: '利奥九世', portrait: '/assets/ROMA/luoma_diguo_leo_ix.webp', eliteName: '圣彼得卫队', eliteTier: 4 },   // 按史：教皇直属「milites beati Petri」，1053 奇维塔泰之战教皇军（普将 T4）,

        // 🔴 [2026-10-20 经典战规则] 西阿格里乌斯＝苏瓦松罗马残部首领（486 苏瓦松之战被克洛维击败）→ 罗马城·罗马帝国；普将；立绘留空

        { generalId: 'luoma_xiageliwusi', factionId: 'soissons', cityId: 'city_soissons', generalName: '西阿格里乌斯', portrait: '/assets/ROMA/luoma_xiageliwusi.webp' , eliteName: '苏瓦松卫戍兵', eliteTier: 4 },   // 🔴 [2026-11-14 主人令] 挂所守之城：原挂巴黎（当时库中无苏瓦松），苏瓦松据点已建 → 改挂 city_soissons（486 苏瓦松之战即在此城就地开战）；486 高卢罗马残部的晚期边军（原配「罗马军团」是帝国早期军团）

        // 🔴 [2026-11-14 按史补] 埃吉迪乌斯（Aegidius，高卢罗马世家；456/7–461 任西罗马「高卢军事统帅」magister militum per Gallias，461 不奉塞维鲁、以罗马名义守卢瓦尔河以北；458 阿尔勒解围、463 奥尔良败西哥特弗雷德里克；卒 464/5）｜势力 罗马帝国｜据点 苏瓦松（其所守之城：格雷戈里《法兰克人史》载其父子先后据苏瓦松）｜名将（四闸全过：亲统、实胜、战区级、敌帅有名）｜精锐「卢瓦尔边军」T2（463 卢瓦尔之战战术大捷，敌王子阵亡）｜立绘留空
        { generalId: 'aijidiusi', factionId: 'luoma_diguo', cityId: 'city_soissons', generalName: '埃吉迪乌斯', portrait: '/assets/ROMA/aijidiusi.webp', eliteName: '卢瓦尔边军', eliteTier: 2 },

        // 🔴 [2026-11-14 按史补] 马约里安（Majorian，西罗马皇帝 457–461，被里西梅尔处死；458 亲征高卢解阿尔勒之围、逼西哥特狄奥多里克二世乞和；460 远征汪达尔失利）｜势力 罗马帝国｜据点 拉文纳（西部宫廷）｜名将｜精锐「帕拉蒂尼营」T3（同号马克森提乌斯 1 人，未越 T3 上限）｜立绘留空
        { generalId: 'mayuelian', factionId: 'luoma_diguo', cityId: 'city_ravenna', generalName: '马约里安', portrait: '/assets/ROMA/mayuelian.webp', eliteName: '帕拉蒂尼营', eliteTier: 3 },

        // 2026-10-20 主人令「触发历史剧本时作为剧本出现，不触发时作为武将」：三位罗马皇帝落罗马城

        { generalId: 'bfe3_77', cityId: 'city_luoma', generalName: '瓦勒良', portrait: '/assets/ROMA/bfe3_77.webp' , eliteName: '帕提卡近卫团', eliteTier: 3},

        { generalId: 'bfe3_79', cityId: 'city_luoma', generalName: '奥勒良', portrait: '/assets/ROMA/bfe3_79.webp' , eliteName: '达马提亚铁骑', eliteTier: 1},

        { generalId: 'bfe3_81', cityId: 'city_luoma', generalName: '马克森提乌斯', portrait: '/assets/ROMA/bfe3_81.webp' , eliteName: '罗马近卫军团', eliteTier: 3},

        // 名将双身份：霍诺留（据点武将＋剧本敌将）

        { generalId: 'bfe3_91', cityId: 'city_luoma', generalName: '霍诺留', portrait: '/assets/ROMA/bfe3_91.webp' , eliteName: '西罗马卫军', eliteTier: 4},

        { generalId: 'gen_clovis_i', factionId: 'falanji', cityId: 'city_bali', generalName: '克洛维', portrait: '/assets/FRANKS/gen_clovis_i.webp', eliteName: '法兰克战团', eliteTier: 1 },

        { generalId: 'gen_constantine_great', factionId: 'luoma_diguo', cityId: 'city_teerier', generalName: '君士坦丁', portrait: '/assets/ROMA/gen_constantine_great.webp', eliteName: '帝国伴随军团', eliteTier: 1 },

        { generalId: 'gen_julian_apostate', factionId: 'luoma_diguo', cityId: 'city_lyon', generalName: '尤里安', portrait: '/assets/ROMA/gen_julian_apostate.webp', eliteName: '帝国伴随军团', eliteTier: 1 },

        { generalId: 'gen_bonifatius', cityId: 'city_xibo', generalName: '博尼法提乌斯', portrait: '/assets/ROMA/wangdaer_bonifatiwusi.webp', factionId: 'luoma_diguo', eliteName: '罗马鹰旗步兵', eliteTier: 4 },

        { generalId: 'disidelusi_disidelusi', factionId: 'luoma_diguo', cityId: 'city_jiemu', generalName: '罗马帝国武将', portrait: '/assets/ROMA/disidelusi_disidelusi.webp', eliteName: '罗马鹰旗步兵', eliteTier: 4 },   // 原写「蒂斯德鲁斯督造」

        { generalId: 'meisuobudamiya_shoujiang', factionId: 'aqimeinide', cityId: 'city_nixibisi', generalName: '萨宾', portrait: '/assets/PERSIAN/meisuobudamiya_shoujiang.webp', eliteName: '尼西比斯矛兵', eliteTier: 4 },

    
        { generalId: 'luoma_diguo_gen_8', factionId: 'luoma_diguo', cityId: 'city_luoma', generalName: '屋大维', portrait: '/assets/ROMA/luoma_diguo_gen_8.webp', eliteName: '罗马中军丙营', eliteTier: 3 },
        { generalId: 'luoma_diguo_gen_9', factionId: 'luoma_diguo', cityId: 'city_luoma', generalName: '阿格里帕', portrait: '/assets/ROMA/luoma_diguo_gen_9.webp', eliteName: '阿克提姆舰队', eliteTier: 1 },
        { generalId: 'luoma_diguo_gen_10', factionId: 'luoma_diguo', cityId: 'city_gradeci', generalName: '提比略', portrait: '/assets/ROMA/luoma_diguo_gen_10.webp', eliteName: '日耳曼远征团', eliteTier: 2 },
        { generalId: 'luoma_diguo_gen_11', factionId: 'luoma_diguo', cityId: 'city_kelong', generalName: '日耳曼尼库斯', portrait: '/assets/ROMA/luoma_diguo_gen_11.webp', eliteName: '莱茵远征军团', eliteTier: 2 },
        { generalId: 'luoma_diguo_gen_12', factionId: 'luoma_diguo', cityId: 'city_antiejiya', generalName: '科尔布罗', portrait: '/assets/ROMA/luoma_diguo_gen_12.webp', eliteName: '叙利亚远征团', eliteTier: 2 },
        { generalId: 'luoma_diguo_gen_13', factionId: 'luoma_diguo', cityId: 'city_luoma', generalName: '图拉真', portrait: '/assets/ROMA/luoma_diguo_gen_13.webp', eliteName: '达契亚远征团', eliteTier: 1 },
        { generalId: 'luoma_diguo_gen_119', factionId: 'luoma_diguo', cityId: 'city_verona', generalName: '西利乌斯涅尔瓦', portrait: '/assets/ROMA/luoma_diguo_gen_119.webp', eliteName: '罗马镇军丁营', eliteTier: 4 },
        { generalId: 'luoma_diguo_gen_121', factionId: 'luoma_diguo', cityId: 'city_teerier', generalName: '马库斯洛利乌斯', portrait: '/assets/ROMA/luoma_diguo_gen_121.webp', eliteName: '罗马镇军丁营', eliteTier: 4 },
        { generalId: 'luoma_diguo_gen_122', factionId: 'luoma_diguo', cityId: 'city_meiyinci', generalName: '德鲁苏斯', portrait: '/assets/ROMA/luoma_diguo_gen_122.webp', eliteName: '易北河军团', eliteTier: 2 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「尼禄·克劳狄·德鲁苏斯」
        { generalId: 'luoma_diguo_gen_123', factionId: 'luoma_diguo', cityId: 'city_kelong', generalName: '马库斯维尼基乌斯', portrait: '/assets/ROMA/luoma_diguo_gen_123.webp', eliteName: '罗马中军丙营', eliteTier: 3 },
        { generalId: 'luoma_diguo_gen_124', factionId: 'luoma_diguo', cityId: 'city_belgrade', generalName: '凯基纳塞维鲁', portrait: '/assets/ROMA/luoma_diguo_gen_124.webp', eliteName: '罗马中军戊营', eliteTier: 3 },
        { generalId: 'luoma_diguo_gen_125', factionId: 'luoma_diguo', cityId: 'city_gradeci', generalName: '梅萨拉梅萨利努斯', portrait: '/assets/ROMA/luoma_diguo_gen_125.webp', eliteName: '罗马镇军丁营', eliteTier: 4 },
        { generalId: 'luoma_diguo_gen_126', factionId: 'luoma_diguo', cityId: 'city_belgrade', generalName: '西尔瓦努斯', portrait: '/assets/ROMA/luoma_diguo_gen_126.webp', eliteName: '罗马镇军丁营', eliteTier: 4 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「普劳提乌斯·西尔瓦努斯」
        { generalId: 'luoma_diguo_gen_127', factionId: 'luoma_diguo', cityId: 'city_kelong', generalName: '瓦鲁斯', portrait: '/assets/ROMA/luoma_diguo_gen_127.webp', eliteName: '罗马镇军丁营', eliteTier: 4 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「昆克蒂利乌斯·瓦鲁斯」
        { generalId: 'luoma_diguo_gen_168', factionId: 'luoma_diguo', cityId: 'city_mazaka', generalName: '凯森尼乌斯派图斯', portrait: '/assets/ROMA/luoma_diguo_gen_168.webp', eliteName: '罗马镇军丁营', eliteTier: 4 },
        { generalId: 'luoma_diguo_gen_187', factionId: 'luoma_diguo', cityId: 'city_antiejiya', generalName: '卢修斯奎图斯', portrait: '/assets/ROMA/luoma_diguo_gen_187.webp', eliteName: '摩尔辅助骑兵', eliteTier: 2 },
        { generalId: 'luoma_diguo_gen_294', factionId: 'luoma_diguo', cityId: 'city_antiejiya', generalName: '泰姆西修斯', portrait: '/assets/ROMA/luoma_diguo_gen_294.webp', eliteName: '禁卫军骑兵团', eliteTier: 2 },
        { generalId: 'luoma_diguo_gen_298', factionId: 'luoma_diguo', cityId: 'city_yadian', generalName: '德克西普斯', portrait: '/assets/ROMA/luoma_diguo_gen_298.webp', eliteName: '罗马镇军丁营', eliteTier: 4 },
        { generalId: 'luoma_diguo_gen_299', factionId: 'luoma_diguo', cityId: 'city_junshitandingbao', generalName: '克莱奥达姆斯', portrait: '/assets/ROMA/luoma_diguo_gen_299.webp', eliteName: '罗马镇军丁营', eliteTier: 4 },
        { generalId: 'luoma_diguo_gen_300', factionId: 'luoma_diguo', cityId: 'city_milan', generalName: '克劳狄二世', portrait: '/assets/ROMA/luoma_diguo_gen_300.webp', eliteName: '纳伊苏斯骑兵', eliteTier: 2 },
        { generalId: 'luoma_diguo_gen_304', factionId: 'luoma_diguo', cityId: 'city_lyon', generalName: '普罗布斯', portrait: '/assets/ROMA/luoma_diguo_gen_304.webp', eliteName: '莱茵重步兵团', eliteTier: 2 },
        { generalId: 'luoma_diguo_gen_349', factionId: 'luoma_diguo', cityId: 'city_nixibisi', generalName: '卢基利亚努斯', portrait: '/assets/ROMA/luoma_diguo_gen_349.webp', eliteName: '罗马镇军戊营', eliteTier: 4 },
        { generalId: 'luoma_diguo_gen_350', factionId: 'luoma_diguo', cityId: 'city_nixibisi', generalName: '乌尔西基努斯', portrait: '/assets/ROMA/luoma_diguo_gen_350.webp', eliteName: '罗马镇军戊营', eliteTier: 4 },
        { generalId: 'luoma_diguo_gen_351', factionId: 'luoma_diguo', cityId: 'city_junshitandingbao', generalName: '里科梅雷斯', portrait: '/assets/ROMA/luoma_diguo_gen_351.webp', eliteName: '罗马镇军戊营', eliteTier: 4 },
        { generalId: 'luoma_diguo_gen_352', factionId: 'luoma_diguo', cityId: 'city_junshitandingbao', generalName: '瓦伦斯', portrait: '/assets/ROMA/luoma_diguo_gen_352.webp', eliteName: '罗马镇军戊营', eliteTier: 4 },
        { generalId: 'luoma_diguo_gen_353', factionId: 'luoma_diguo', cityId: 'city_salonica', generalName: '狄奥多西一世', portrait: '/assets/ROMA/luoma_diguo_gen_353.webp', eliteName: '哥特联邦辅军', eliteTier: 2 },
        { generalId: 'luoma_diguo_shouling', factionId: 'luoma_diguo', cityId: 'city_luoma', generalName: '罗马帝国武将', portrait: '/assets/ROMA/luoma_diguo_shouling.webp', eliteName: '罗马卫戍锐卒营', eliteTier: 4 },   // 原写「辛加拉军团统领」
        { generalId: 'luoma_diguo_shouling_2', factionId: 'luoma_diguo', cityId: 'city_aquileia', generalName: '罗马帝国武将', portrait: '/assets/ROMA/luoma_diguo_shouling_2.webp', eliteName: '罗马卫戍锐卒队', eliteTier: 4 },   // 原写「阿奎莱亚守将」
        { generalId: 'bfe_cb_luoma_diguo_8', factionId: 'luoma_diguo', cityId: 'city_luoma', generalName: '戈尔迪安三世', portrait: '/assets/ROMA/bfe_cb_luoma_diguo_8.webp', eliteName: '罗马镇军丁营', eliteTier: 4 },
    ],

    xiongren: [
        { generalId: 'xiongren_atila', cityId: 'city_saigede', generalName: '阿提拉', portrait: '/assets/HUNS/xiongren_atila.webp', eliteName: '匈人铁骑', eliteTier: 1 },
        { generalId: 'xiongren_bleda', factionId: 'xiongren', cityId: 'city_saigede', generalName: '布莱达', portrait: '/assets/HUNS/xiongren_bleda.webp', eliteName: '匈人骑射', eliteTier: 3 },
    
        { generalId: 'xiongren_gen_395', factionId: 'xiongren', cityId: 'city_saigede', generalName: '埃拉克', portrait: '/assets/HUNS/xiongren_gen_395.webp', eliteName: '匈人征战锐卒', eliteTier: 4 },
        { generalId: 'xiongren_ruga', factionId: 'xiongren', cityId: 'city_saigede', generalName: '鲁加', portrait: '/assets/HUNS/xiongren_ruga.webp', eliteName: '匈人骑射', eliteTier: 3 },   // Ruga，阿提拉之叔，据匈牙利平原威胁东罗马，434年卒。
        { generalId: 'xiongren_octar', factionId: 'xiongren', cityId: 'city_saigede', generalName: '奥克塔尔', portrait: '/assets/HUNS/xiongren_octar.webp', eliteName: '匈人骑射', eliteTier: 3 },   // Octar，鲁加之兄弟，统率西部匈人，征勃艮第人时死，见《剑桥早期内亚史》。
    ],

    putaoya: [
        { generalId: 'putaoya_vasco_da_gama', factionId: 'putaoya', cityId: 'city_lisiben', generalName: '达伽马', portrait: '/assets/PORTUGUESE/putaoya_vasco_da_gama.webp', eliteName: '葡萄牙卫队', eliteTier: 4 },   // 🔴 [2026-12-27 主人令「没有添加的武将，请添加」] 原版英雄；1498年抵印度
        { generalId: 'putaoya_danuowa', factionId: 'putaoya', cityId: 'city_lisiben', generalName: '若昂达诺瓦', portrait: '/assets/PORTUGUESE/putaoya_danuowa.webp', eliteName: '诺瓦船队', eliteTier: 4 }, // 1501 自里斯本出征（圣赫勒拿仅返航路过且建城 1502 晚于登场 1501，果阿 1510 葡占晚于卒年 1509），按出发点挂里斯本
        // 安东尼奥·拉波索·塔瓦雷斯（António Raposo Tavares，1598—1658）：葡萄牙圣保罗旗队（Bandeirantes）统帅，1628年自圣保罗率军远征伊瓜苏/瓜伊拉并横穿南美内陆（按史：巴西旗队史；对手无具名主帅 → 普将）

            // 阿赞布雅（1432–1518，葡萄牙航海指挥官，1482年建立埃尔米纳城堡并任首任总督）→ 埃尔米纳（PORTUGUESE）
                // 若昂·达·诺瓦（约1460–1509，1501 年自里斯本率第三支印度舰队出征，1502 年返航路过发现圣赫勒拿；1509 年已卒早于 1510 葡占果阿）→ 里斯本（PORTUGUESE）

        // 🔴 [2026-10-24 险要补将·镇守] 阿方索＝布拉干萨公爵（若昂一世之子），以布拉干萨城堡为世袭驻守根基；普将；精锐「葡萄牙卫队」T4
        // 🔴 [2026-11-03 主人令「葡印，葡属，葡佛等势力，应该都是葡萄牙一个势力。用一个旗帜。按历史。」]
        //    原葡属印度（果阿）、葡属佛得角（里贝拉）、葡属巴西（萨尔瓦多、圣维森特）三个势力并入葡萄牙；武将的军团、精锐照旧

        { generalId: 'gen_henry_navigator', factionId: 'putaoya', cityId: 'city_lisiben', generalName: '恩里克', portrait: '/assets/PORTUGUESE/gen_henry_navigator.webp', eliteName: '基督骑士团', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 portugal_medieval 块
        { generalId: 'gen_geraldo_sem_pavor', factionId: 'putaoya', cityId: 'city_evora', generalName: '无畏者吉拉尔多', portrait: '/assets/PORTUGUESE/gen_geraldo_sem_pavor.webp', eliteName: '夜袭突击队', eliteTier: 2 },   // 🔴 [2026-11-05 补将] 1165 年夜袭夺埃武拉并镇守（英文维基 Geraldo Geraldes）；先挂普将档 ｜🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 portugal_medieval 块
        { generalId: 'duluo_sangqiao', factionId: 'putaoya', cityId: 'city_boertu', generalName: '桑乔一世', portrait: '/assets/PORTUGUESE/duluo_sangqiao.webp', eliteName: '市镇骑士', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 portugal_medieval 块
        { generalId: 'gen_joao_i', factionId: 'putaoya', cityId: 'city_lisiben', generalName: '若昂一世', portrait: '/assets/PORTUGUESE/gen_joao_i.webp', eliteName: '阿维斯圣乔治', eliteTier: 2 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 portugal_medieval 块
        { generalId: 'putaoya_afonso', generalName: '阿方索', factionId: 'putaoya', cityId: 'city_braganca', portrait: '/assets/PORTUGUESE/putaoya_afangsuo.webp', eliteName: '葡萄牙卫队', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 portugal_medieval 块
        { generalId: 'gen_afonso_henriques', factionId: 'putaoya', eliteName: '奥里基圣骑', eliteTier: 1, cityId: 'city_coimbra', generalName: '阿方索一世', portrait: '/assets/PORTUGUESE/gen_afonso_henriques.webp' },   // 1139 奥利克战役葡萄牙本部 ｜🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 portugal_medieval 块
    ],

    habusibao: [
        { generalId: 'boximiya_wallenstein', factionId: 'habusibao', cityId: 'city_bulage', generalName: '华伦斯坦', portrait: '/assets/GERMANIC/boximiya_wallenstein.webp', eliteName: '波西米重骑', eliteTier: 1 },
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'gen_nikola_zrinski', factionId: 'habusibao', cityId: 'city_gradeci', generalName: '兹林斯基', portrait: '/assets/GERMANIC/gen_nikola_zrinski.webp', eliteName: '锡盖特死士骑', eliteTier: 2 },
        // 🔴 [2026-10-25 补B] 欧根亲王（1663–1736，哈布斯堡名将；1697 曾塔大捷）｜势力 哈布斯堡｜据点 塞格德（HUNS 文化，多瑙河）｜名将｜精锐「帝国胸甲骑」T1｜立绘留空｜经典战待补
        { generalId: 'habusibao_eugene', factionId: 'habusibao', cityId: 'city_weiyeena', generalName: '欧根亲王', portrait: '/assets/GERMANIC/habusibao_eugene.webp', eliteName: '帝国胸甲骑', eliteTier: 1 },
        { generalId: 'gen_maximilian', cityId: 'city_weiyeena', generalName: '马克西米', portrait: '/assets/GERMANIC/habusibao_makeximi.webp', eliteName: '双鹰骁卫', eliteTier: 4 },
        { generalId: 'bfe_frederick_iii', factionId: 'habusibao', cityId: 'city_weiyeena', generalName: '腓特烈三世', portrait: '/assets/GERMANIC/bfe_frederick_iii.webp', eliteName: '帝国骑士', eliteTier: 4 },
    
        { generalId: 'habusibao_gen_41', factionId: 'habusibao', cityId: 'city_weiyeena', generalName: '蒙特库科利', portrait: '/assets/GERMANIC/habusibao_gen_41.webp', eliteName: '帝国胸甲骑兵', eliteTier: 2 },
        { generalId: 'habusibao_gen_690', factionId: 'habusibao', cityId: 'city_milan', generalName: '查理德朗努瓦', portrait: '/assets/GERMANIC/habusibao_gen_690.webp', eliteName: '哈布中军精骑', eliteTier: 3 },
        { generalId: 'habusibao_gen_692', factionId: 'habusibao', cityId: 'city_naples', generalName: '费尔南多达瓦洛斯', portrait: '/assets/GERMANIC/habusibao_gen_692.webp', eliteName: '帕维亚火枪兵', eliteTier: 1 },
        { generalId: 'habusibao_gen_694', factionId: 'habusibao', cityId: 'city_weiyeena', generalName: '萨尔姆', portrait: '/assets/GERMANIC/habusibao_gen_694.webp', eliteName: '维也纳守城团', eliteTier: 2 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「尼古拉斯·冯·萨尔姆」
        { generalId: 'habusibao_gen_697', factionId: 'habusibao', cityId: 'city_weiyeena', generalName: '威廉冯罗根多夫', portrait: '/assets/GERMANIC/habusibao_gen_697.webp', eliteName: '哈布征战锐卒', eliteTier: 4 },
        { generalId: 'habusibao_gen_718', factionId: 'habusibao', cityId: 'city_budapeisi', generalName: '查理五世', portrait: '/assets/GERMANIC/habusibao_gen_718.webp', eliteName: '西班牙大方阵', eliteTier: 1 },
        { generalId: 'habusibao_gen_721', factionId: 'habusibao', cityId: 'city_budapeisi', generalName: '路易威廉', portrait: '/assets/GERMANIC/habusibao_gen_721.webp', eliteName: '巴登帝国步兵', eliteTier: 2 },
    ],

    boximiya: [
        // 🔴 [2026-10-25 补B] 曼斯菲尔德（1580–1626，新教雇佣军统帅；1626 德绍桥败于华伦斯坦）｜势力 波西米亚｜据点 布拉格（BOHEMIANS 文化）｜普将｜精锐「新教雇佣兵」T4｜立绘留空
        // 🔴 [2026-10-25 补A] 华伦斯坦（1583–1634，三十年战争帝国军统帅；1626 德绍桥胜）｜势力 波西米亚｜据点 布拉格（BOHEMIANS 文化）｜名将｜精锐「华伦斯坦军」T1｜立绘留空｜经典战待补
        { generalId: 'gen_swatopluk', cityId: 'city_aoermuci', generalName: '斯瓦托', portrait: '/assets/BOHEMIANS/gen_swatopluk.webp', factionId: 'damolaweiya', eliteName: '摩拉维亚重骑', eliteTier: 2 },

    
        { generalId: 'boximiya_gen_670', factionId: 'boximiya', cityId: 'city_bulage', generalName: '迪维什博雷克', portrait: '/assets/BOHEMIANS/boximiya_gen_670.webp', eliteName: '波西中军精骑', eliteTier: 3 },
        { generalId: 'bohemia_duchy_gen_511', factionId: 'boximiya', cityId: 'city_bulage', generalName: '莱乔', portrait: '/assets/BOHEMIANS/bohemia_duchy_gen_511.webp', eliteName: '波希征战锐卒', eliteTier: 4 },
        { generalId: 'boximiya_otakar_ii', factionId: 'boximiya', cityId: 'city_bulage', generalName: '奥托卡二世', portrait: '/assets/BOHEMIANS/boximiya_otakar_ii.webp', eliteName: '铁金国王重骑', eliteTier: 2 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 1260年克雷森布伦之战，亲统波西米亚军大破匈牙利王贝拉四世，取得施蒂利亚；立绘待主人画
        { generalId: 'boximiya_jiri', factionId: 'boximiya', cityId: 'city_bulage', generalName: '伊日', portrait: '/assets/BOHEMIANS/boximiya_jiri.webp', eliteName: '波杰布拉德军', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 十四岁经历利帕尼之战，1458年当选国王，抗击匈牙利王马加什；决胜战细节未核实，从普将；立绘待主人画
        { generalId: 'boximiya_jan_luxembourg', factionId: 'boximiya', cityId: 'city_bulage', generalName: '卢森堡的约翰', portrait: '/assets/BOHEMIANS/boximiya_jan_luxembourg.webp', eliteName: '卢森堡骑士团', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 1322年米尔多夫之战助路易四世；双目失明后仍在1346年克雷西之战上阵；非主帅，从普将；立绘待主人画
    ],

    mazhaer: [
        // 🔴 [2026-11-11 GG第五轮·补二级军团史实武将] 乌拉斯洛一世（1424–1444，匈牙利国王；1444 年驻跸塞格德缔结《塞格德和约》并集结瓦尔纳十字军出征）
        { generalId: 'mazhaer_ulazlo_i', factionId: 'mazhaer', cityId: 'city_saigede', generalName: '乌拉斯洛一世', portrait: '/assets/MAGYAR/mazhaer_ulazlo_i.webp', eliteName: '塞格德骑兵', eliteTier: 3 },
        // 🔴 [2026-11-11 GG第五轮·补二级军团史实武将] 巴林特·特勒克（Bálint Török，1502–1551，匈牙利南境统帅兼琼格拉德—塞格德领主；1527 年于塞格德近郊击败约万·内纳德军）
    { generalId: 'mazhaer_xiongyatilasiluo', factionId: 'mazhaer', cityId: 'city_huneiduolala', generalName: '匈雅提拉斯洛', portrait: '/assets/MAGYAR/mazhaer_xiongyatilasiluo.webp', eliteName: '胡内多阿拉骑', eliteTier: 4 },   // 🔴 [2026-11-23 主人令] 原「匈雅提家卫骑」把家族姓写进番号，按核定表回退「胡内多阿拉骑」（匈雅提家族世领胡内多阿拉堡，2026-11-01 空据点补将）
        // 🔴 [2026-10-20 主人令「名将剧情要写最知名战役」] 拉约什二世＝匈牙利国王（1526 莫哈奇战死）→ 布达佩斯（MAGYAR）；帝国时代骠骑先锋军团；立绘留空
        { generalId: 'gen_lajos_ii', cityId: 'city_budapeisi', generalName: '拉约什二世', portrait: '/assets/MAGYAR/gen_lajos_ii.webp', eliteName: '布达王室卫', eliteTier: 4 },

        { generalId: 'mazhaer_majiashi', cityId: 'city_budapeisi', generalName: '马加什一世', portrait: '/assets/MAGYAR/mazhaer_majiashi.webp', eliteName: '匈牙利黑军', eliteTier: 2 },   // 🔴 [2026-11-23 主人令] 原「匈牙利黑军团」与基尼日、匈雅提亚诺什的「匈牙利黑军」近乎同号，按核定表统一为「匈牙利黑军」

        // 🔴 [2026-10-20 经典战规则] 贝拉四世＝匈牙利王（1241 赛约河败于拔都，后重建王国）→ 布达佩斯·匈牙利；普将；封建×马扎尔＝封建时代马扎尔军团；立绘留空

        { generalId: 'mazhaer_bela_iv', cityId: 'city_budapeisi', generalName: '贝拉四世', portrait: '/assets/MAGYAR/mazhaer_bela_iv.webp', eliteName: '多瑙轻骠骑', eliteTier: 3 },

        // 🔴 [2026-10-20 经典战规则] 查理一世＝匈牙利安茹王朝国王（1330 波萨达被巴萨拉布击败）→ 布达佩斯·匈牙利；普将；城堡×马扎尔＝城堡时代匈牙利王国军团；立绘留空

        { generalId: 'mazhaer_charles_i', cityId: 'city_budapeisi', generalName: '查理一世', portrait: '/assets/MAGYAR/mazhaer_charles_i.webp', eliteName: '多瑙轻骠骑', eliteTier: 3 },

        // 🔴 [2026-11-09 主人令「先确立这些军团该存在吗，然后给存在的军团补武将，没有的话就新建武将」]
        //    基尼日·帕尔（1432–1494，马加什一世麾下黑军统帅、蒂米什伯爵，镇守匈牙利南境；1479 面包原之战大破奥斯曼）｜势力 匈牙利｜据点 塞格德（HUNS）｜普将｜精锐「匈牙利黑军」T2（挂第 4 人，到上限）｜立绘留空
        { generalId: 'bfe_kinizsi', factionId: 'mazhaer', cityId: 'city_belgrade', generalName: '基尼日', portrait: '/assets/MAGYAR/bfe_kinizsi.webp', eliteName: '匈牙利黑军', eliteTier: 2 },   // 🔴 [2026-11-23 主人令] 原「马加什黑旅」含马加什人名，按核定表回退「匈牙利黑军」

        { generalId: 'xiongyati_yannuoshi', factionId: 'mazhaer', cityId: 'city_belgrade', generalName: '匈雅提亚诺什', portrait: '/assets/MAGYAR/xiongyati_yannuoshi.webp', eliteName: '匈牙利黑军', eliteTier: 2 },   // 🔴 [2026-11-23 主人令] 原「马加什黑旅」含马加什人名，按核定表回退「匈牙利黑军」（马加什一世、基尼日同号）

        { generalId: 'mazhaer_toldi', factionId: 'mazhaer', cityId: 'city_budapeisi', generalName: '米克罗斯陶笛', portrait: '/assets/MAGYAR/mazhaer_toldi.webp', eliteName: '马扎尔骠骑', eliteTier: 3 },

    ],

    falanji: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'gaolu_roland', factionId: 'falanji', cityId: 'city_oushi', generalName: '罗兰', portrait: '/assets/FRANKS/gaolu_roland.webp', eliteName: '法兰克卫队', eliteTier: 3 },
        { generalId: 'gen_ansgar', factionId: 'falanji', cityId: 'city_bremen', generalName: '安斯加尔', portrait: '/assets/FRANKS/gen_ansgar.webp', eliteName: '不莱梅护教卫', eliteTier: 4 },

        { generalId: 'gen_charles_martel', cityId: 'city_kelong', generalName: '查理马特', portrait: '/assets/FRANKS/gen_charles_martel.webp', eliteName: '法兰克重骑', eliteTier: 1 },

        // 🔴 [2026-10-20 经典战规则] 鲍德温一世＝第四次十字军首领、拉丁帝国皇帝（1205 阿德里安堡被卡洛扬击败被俘）→ 科隆·法兰克（拉丁帝国无独立势力，挂法兰克并报告）；名将；立绘留空

        // 🔴 [2026-10-20 主人令「放到离他事发地最近的相同建筑风格文化的据点」「所有武将都这么处理，不要擅自添加据点」] 事发地＝沃林根战役（科隆） → 最近同风格据点科隆

        // 🔴 [2026-10-20 经典战规则] 西格弗里德＝科隆大主教（1288 沃林根战役联军主帅，败于布拉班特公爵约翰一世）→ 科隆；普将；封建×法兰克＝封建时代法兰克军团；立绘留空

        { generalId: 'hre_siegfried', factionId: 'koln', cityId: 'city_kelong', generalName: '西格弗里德', portrait: '/assets/GERMANIC/hre_siegfried.webp', eliteName: '三王亲卫', eliteTier: 4 },   // 🔴 [2026-10-28 主人批立] 西格弗里德＝科隆大主教（1288 沃林根战败）；势力按其历史政权「科隆大主教区」（主人定：武将历史是哪个政权就是哪个势力）；军团仍城堡×法兰西格（与文化同条）

        { generalId: 'gen_otto_great', factionId: 'wende', cityId: 'city_magedebao', generalName: '奥托一世', portrait: '/assets/SAXONS/gen_otto_great.webp', eliteName: '萨克森重骑', eliteTier: 1 },

        { generalId: 'gen_charlemagne', factionId: 'falanji', cityId: 'city_yachen', generalName: '查理曼', portrait: '/assets/FRANKS/gen_charlemagne.webp', eliteName: '加洛林铁骑', eliteTier: 1 },

    
        { generalId: 'falanji_gen_507', factionId: 'falanji', cityId: 'city_verona', generalName: '沃伊诺米尔', portrait: '/assets/FRANKS/falanji_gen_507.webp', eliteName: '法兰中军丙营', eliteTier: 3 },
        { generalId: 'falanji_gen_508', factionId: 'falanji', cityId: 'city_toulouse', generalName: '路易一世', portrait: '/assets/FRANKS/falanji_gen_508.webp', eliteName: '法兰征战锐卒', eliteTier: 4 },
        { generalId: 'falanji_gen_510', factionId: 'falanji', cityId: 'city_yachen', generalName: '小查理', portrait: '/assets/FRANKS/falanji_gen_510.webp', eliteName: '法兰中军丙营', eliteTier: 3 },
        { generalId: 'falanji_gen_512', factionId: 'falanji', cityId: 'city_ravenna', generalName: '丕平', portrait: '/assets/FRANKS/falanji_gen_512.webp', eliteName: '法兰征战锐卒', eliteTier: 4 },
        { generalId: 'falanji_gen_535', factionId: 'falanji', cityId: 'city_bali', generalName: '卡洛曼二世', portrait: '/assets/FRANKS/falanji_gen_535.webp', eliteName: '法兰征战锐卒', eliteTier: 4 },
        { generalId: 'falanji_shouling', factionId: 'falanji', cityId: 'city_kelong', generalName: '埃里克公爵', portrait: '/assets/FRANKS/falanji_shouling.webp', eliteName: '法兰卫戍锐卒', eliteTier: 4 },
        { generalId: 'falanji_shouling_2', factionId: 'falanji', cityId: 'city_kelong', generalName: '小路易', portrait: '/assets/FRANKS/falanji_shouling_2.webp', eliteName: '法兰卫戍锐卒营', eliteTier: 4 },
        { generalId: 'salian_franks_gen_393', factionId: 'falanji', cityId: 'city_lier', generalName: '克洛迪奥', portrait: '/assets/FRANKS/salian_franks_gen_393.webp', eliteName: '萨利征战锐卒', eliteTier: 4 },
        { generalId: 'falanji_robert_i', factionId: 'falanji', cityId: 'city_shatteer', generalName: '纽斯特里亚的罗贝尔', portrait: '/assets/FRANKS/falanji_robert_i.webp', eliteName: '法兰征战锐卒', eliteTier: 4 },   // 🔴 [2026-12-27 主人令「没有添加的武将，请添加」] 原版单章剧本主角；911年沙特尔之战与勃艮第公爵理查同破罗洛，主帅不止他一人
    ],

    shiwaben: [
        { generalId: 'gen_ulrich_augsburg', cityId: 'city_aogesibao', generalName: '乌尔里希', portrait: '/assets/GERMANIC/shiwaben_shengwuerlixi.webp', eliteName: '斯陶芬狮卫', eliteTier: 4 },
        { generalId: 'shiwaben_barbarossa', factionId: 'shiwaben', cityId: 'city_aogesibao', generalName: '腓特烈巴巴罗萨', portrait: '/assets/GERMANIC/shiwaben_barbarossa.webp', eliteName: '施瓦本骑士', eliteTier: 2 },
    ],

    asikanani: [
        { generalId: 'gen_albrecht_bear', cityId: 'city_bolandengbao', generalName: '阿尔布雷', portrait: '/assets/GERMANIC/asikanani_aerbulei.webp', eliteName: '红鹰骁卫', eliteTier: 4 },
        { generalId: 'gen_frederick_i_nuremberg', factionId: 'asikanani', cityId: 'city_niulunbao', generalName: '腓特烈一世', portrait: '/assets/GERMANIC/huohengsuolun_feitelieyishi.webp', eliteName: '红鹰骁卫', eliteTier: 4 },
    
    ],

    xinbuli: [
        // 🔴 [2026-10-25 主人令「存在就建」] 波伊奥里克斯（Boiorix，辛布里王，前 101 韦尔切利战死；辛布里战争）｜势力 辛布里｜据点 耶灵（日德兰中部，辛布里起源最近同文化据点）｜普将（存疑）｜精锐「辛布里战团」T4｜立绘留空
        { generalId: 'xinbuli_boiorix', factionId: 'xinbuli', cityId: 'city_jelling', generalName: '波伊奥里克斯', portrait: '/assets/DANES/xinbuli_boiorix.webp', eliteName: '辛布里战团', eliteTier: 4 },
    ],
    awaer: [
        // 🔴 [2026-10-25 主人令「按区域代表补四时代」] 巴彦（阿瓦尔可汗，562–602，攻西尔米乌姆、626 围君士坦丁堡）｜势力 阿瓦尔｜据点 塞格德（潘诺尼亚，匈人文化城）｜普将（有胜有败，存疑）｜精锐「阿瓦尔骑队」T4｜立绘留空
        { generalId: 'awaer_bayan', factionId: 'awaer', cityId: 'city_saigede', generalName: '巴彦', portrait: '/assets/HUNS/awaer_bayan.webp', eliteName: '阿瓦尔骑队', eliteTier: 4 },
    
        { generalId: 'awaer_shouling', factionId: 'awaer', cityId: 'city_saigede', generalName: '阿瓦尔武将', portrait: '/assets/HUNS/awaer_shouling.webp', eliteName: '阿瓦卫戍锐卒', eliteTier: 4 },   // 原写「阿瓦尔图敦」
    ],
    luxitaniya: [
        // 🔴 [2026-10-25 补A] 维里亚图斯（约前 180–前 139，卢西塔尼亚抗罗马名将；前 147–前 139 伊比利亚战争）｜势力 卢西塔尼亚｜据点 里斯本（PORTUGUESE 文化）｜名将｜精锐「卢西塔标枪」T1｜立绘留空｜经典战待补
        { generalId: 'luxitaniya_viriathus', factionId: 'luxitaniya', cityId: 'city_lisiben', generalName: '维里亚图斯', portrait: '/assets/PORTUGUESE/luxitaniya_viriathus.webp', eliteName: '卢西塔标枪', eliteTier: 2 },
    ],
    tuoerkete: [
        // 🔴 [2026-10-25 补A] 托皮尔岑（约 900–947，托尔特克首领，传说人物非神；图拉 建 托尔特克 国家）｜势力 托尔特克｜据点 特诺奇提特兰（AMERICA 文化）｜普将（④闸敌将无实名）｜精锐「托尔特克矛」T4｜立绘留空
        { generalId: 'tuoerkete_topiltzin', factionId: 'tuoerkete', cityId: 'city_tenochtitlan', generalName: '托皮尔岑', portrait: '/assets/AMERICA/tuoerkete_topiltzin.webp', eliteName: '托尔特克矛卫', eliteTier: 3 },
    ],
    yadian_gongguo: [
        // 🔴 [2026-10-25 补A] 拉罗什（约 1170–1234，雅典公国开国公爵）｜势力 雅典公国｜据点 雅典（ATHENIANS 文化）｜普将（实胜存疑）｜精锐「雅典骑士」T4｜立绘留空
        { generalId: 'yadian_gongguo_otto', factionId: 'yadian_gongguo', cityId: 'city_yadian', generalName: '拉罗什', portrait: '/assets/ATHENIANS/yadian_gongguo_otto.webp', eliteName: '雅典骑士', eliteTier: 4 },
    ],
    mayapan: [
        // 🔴 [2026-10-25 补A] 胡纳克（约 1220–1300，玛雅潘霸主，1283 攻陷奇琴伊察；传说有名字、非神）｜势力 玛雅潘｜据点 乌斯马尔（MAYANS 文化）｜普将（④闸敌将无实名）｜精锐「玛雅潘劲卒」T4｜立绘留空
        { generalId: 'mayapan_hunac_ceel', factionId: 'mayapan', cityId: 'city_uxmal', generalName: '胡纳克', portrait: '/assets/MAYANS/mayapan_hunac_ceel.webp', eliteName: '玛雅潘劲卒', eliteTier: 4 },
    ],
    songhai: [
        // 🔴 [2026-10-25 补B] 桑尼巴鲁（Sonni Baru，桑海末代桑尼；1493 安法奥败于阿斯基亚）｜势力 桑海｜据点 廷巴克图（AFRICA 文化）｜普将｜精锐「桑海王军」T4｜立绘留空
        { generalId: 'bfe_sonni_baru', factionId: 'songhai', cityId: 'city_timbuktu', generalName: '桑尼巴鲁', portrait: '/assets/AFRICA/bfe_sonni_baru.webp', eliteName: '廷巴克图卫兵', eliteTier: 4 },
        // 🔴 [2026-10-25 补A] 阿斯基亚（1443–1538，桑海帝国开创者；1493 篡位、征服马里）｜势力 桑海｜据点 廷巴克图（AFRICA 文化）｜名将｜精锐「桑海骑兵」T1｜立绘留空｜经典战待补
        { generalId: 'songhai_askia_muhammad', factionId: 'songhai', cityId: 'city_timbuktu', generalName: '阿斯基亚', portrait: '/assets/AFRICA/songhai_askia_muhammad.webp', eliteName: '桑海索发骑', eliteTier: 1 },
        { generalId: 'songhai_sonni_ali', factionId: 'songhai', cityId: 'city_gao', generalName: '索尼·阿里', portrait: '/assets/AFRICA/songhai_sonni_ali.webp', eliteName: '桑海披甲骑', eliteTier: 1 },   // Sonni Ali，1464—1492年在位，1468取廷巴克图、1473取杰内城（Wikipedia「Sonni Ali」）
    ],
    shahi: [
        // 🔴 [2026-10-25 补A] 贾亚帕拉（约 940–1002，印度教沙希王；1001 白沙瓦败于伽色尼）｜势力 沙希｜据点 白沙瓦（PURU 文化）｜普将（实胜缺）｜精锐「沙希战象」T4｜立绘留空
        { generalId: 'shahi_jayapala', factionId: 'shahi', cityId: 'city_baishawa', generalName: '贾亚帕拉', portrait: '/assets/PURU/shahi_jayapala.webp', eliteName: '沙希战象', eliteTier: 3 },
    ],
    xisa: [
        // 🔴 [2026-10-25 补A] 查斯塔纳（约 78–130，西萨特拉普王；抗沙卡、护佛法，铭文可考）｜势力 西萨特拉普｜据点 帕坦（GURJARAS 文化）｜普将（实胜不明）｜精锐「萨卡骑兵」T4｜立绘留空
        { generalId: 'xisa_chastana', factionId: 'xisa', cityId: 'city_suomunate', generalName: '查斯塔纳', portrait: '/assets/GURJARAS/xisa_chastana.webp', eliteName: '萨卡骑兵', eliteTier: 4 },
    ],
    ante: [
        // 🔴 [2026-10-25 补B] 博兹（约 350–376，安特首领，376 战哥特王维尼塔里乌斯，有实名）｜势力 安特｜据点 基辅（SLAVIC 文化，第聂伯）｜普将｜精锐「安特战斧」T4｜立绘留空
        { generalId: 'ante_boz', factionId: 'ante', cityId: 'city_peilieyasilafu', generalName: '博兹', portrait: '/assets/SLAVIC/ante_boz.webp', eliteName: '安特战斧', eliteTier: 4 },
    ],
    suweihui: [
        // 🔴 [2026-10-25 补B] 马罗博杜斯（约前 30–公元 37，马科曼尼人国王；前 9 年率部迁入波希米亚盆地，建 7 万步兵＋4000 骑兵的军事王国，罗马视为心腹大患）｜势力 苏维汇｜据点 布拉格（BOHEMIANS 文化，波希米亚盆地）｜普将｜精锐「马科曼尼兵」T4｜立绘留空
        // 🔴 [2026-10-25 补B] 雷基亚尔（5 世纪苏维汇王，与西哥特争伊比利亚，有实名）｜势力 苏维汇｜据点 波尔图（PORTUGUESE 文化，加利西亚）｜普将｜精锐「苏维汇重骑」T4｜立绘留空
        { generalId: 'suweihui_requiarius', factionId: 'suweihui', cityId: 'city_boertu', generalName: '雷基亚尔', portrait: '/assets/PORTUGUESE/suweihui_requiarius.webp', eliteName: '苏维汇重骑', eliteTier: 4 },
    ],
    yibiluliya: [
        // 🔴 [2026-10-25 补B] 法尔纳瓦兹一世（前 3 世纪伊比利亚王，格鲁吉亚史上首个王朝）｜势力 伊比利亚｜据点 第比利斯（GEORGIANS 文化，卡特利）｜普将｜精锐「伊比利亚矛兵」T4｜立绘留空
        { generalId: 'yibiluliya_pharnavaz', factionId: 'yibiluliya', cityId: 'city_dibilisi', generalName: '法尔纳瓦兹一世', portrait: '/assets/GEORGIANS/yibiluliya_pharnavaz.webp', eliteName: '高加索短剑士', eliteTier: 4 },
    ],
    yicha: [
        // 🔴 [2026-10-25 补B] 卡内克（16 世纪伊察王，有实名；佩滕伊察）｜势力 伊察｜据点 蒂卡尔（MAYANS 文化，佩滕）｜普将｜精锐「伊察弓手」T4｜立绘留空
        { generalId: 'yicha_gen_737', factionId: 'yicha', cityId: 'city_chichenitza', generalName: '伊察武将', portrait: '/assets/MAYANS/yicha_gen_737.webp', eliteName: '奇琴伊察卫士', eliteTier: 4 },   // 原写「奇琴伊察城主」
    ],
    mengjiala: [
        // 🔴 [2026-10-25 补B] 沙姆斯丁（伊利亚斯·沙，1342–1358 孟加拉苏丹）｜势力 孟加拉｜据点 戈尔冈（BENGALIS 文化）｜普将｜精锐「孟加拉战象」T4｜立绘留空
        { generalId: 'mengjiala_shamsuddin', factionId: 'mengjiala', cityId: 'city_geergang', generalName: '沙姆斯丁', portrait: '/assets/BENGALIS/mengjiala_shamsuddin.webp', eliteName: '孟加拉弓兵', eliteTier: 4 },
    ],
    yili: [
        // 🔴 [2026-11-13 编年史第一段补将] 伊利里亚王；前360 自达萨雷提方向入上马其顿，杀佩尔狄卡斯三世；前358 年九十败死于腓力二世（狄奥多罗斯 XVI.2、XVI.4；琉善《长寿者》10）
        { generalId: 'yili_bardylis', factionId: 'yili', cityId: 'city_peiliang', generalName: '巴尔迪利斯', portrait: '/assets/THRACIAN/yili_bardylis.webp', eliteName: '伊利里亚方阵', eliteTier: 3 },
        { generalId: 'yili_teuta', factionId: 'yili', cityId: 'city_ragusa', generalName: '图塔', portrait: '/assets/THRACIAN/yili_teuta.webp', eliteName: '伊利里亚矛兵', eliteTier: 4 },   // 🔴 [2026-12-24 晋级赛补第五将] 伊利里亚女王，发兵攻伊庇鲁斯
        // 🔴 [2026-10-25 补B] 巴托（Bato，前 6–9 年 伊利里亚/潘诺尼亚大起义领袖，有实名）｜势力 伊利里亚｜据点 布达佩斯（MAGYAR 文化，潘诺尼亚）｜普将｜精锐「伊利里亚军」T4｜立绘留空
        { generalId: 'yili_bato', factionId: 'yili', cityId: 'city_gradeci', generalName: '巴托', portrait: '/assets/THRACIAN/yili_bato.webp', eliteName: '伊利里亚矛兵', eliteTier: 4 },
        { generalId: 'yili_pleuratus_i', factionId: 'yili', cityId: 'city_peiliang', generalName: '普莱乌拉图斯一世', portrait: '/assets/THRACIAN/yili_pleuratus_i.webp', eliteName: '伊利里亚矛兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 伊利里亚阿尔迪亚伊国王，前345/344年败于腓力二世
        { generalId: 'yili_pleurias', factionId: 'yili', cityId: 'city_peiliang', generalName: '普莱乌里亚斯', portrait: '/assets/THRACIAN/yili_pleurias.webp', eliteName: '伊利里亚矛兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 伊利里亚奥塔里亚泰王，前337年败于腓力二世
    ],
    daqiya: [
        // 🔴 [2026-10-25 补B] 布雷比斯塔（前 82–44 达契亚王，统一达契亚部落）｜势力 达契亚｜据点 索非亚（BULGARIANS 文化，巴尔干）｜普将｜精锐「达契亚弯刀」T4｜立绘留空
        { generalId: 'daqiya_burebista', factionId: 'daqiya', cityId: 'city_sofia', generalName: '布雷比斯塔', portrait: '/assets/THRACIAN/daqiya_burebista.webp', eliteName: '达契亚镰刀手', eliteTier: 4 },
    
        { generalId: 'daqiya_gen_185', factionId: 'daqiya', cityId: 'city_huneiduolala', generalName: '德凯巴鲁斯', portrait: '/assets/THRACIAN/daqiya_gen_185.webp', eliteName: '达契亚弯刀士', eliteTier: 2 },
    ],
    qiajia: [
        // 🔴 [2026-10-25 补B] 阿迦穆罕默德（1742–1797，恺加王朝建立者；1795 克尔察尼西大破格鲁吉亚）｜势力 恺加｜据点 卡曼尼亚（PERSIAN 文化）｜名将｜精锐「恺加骑兵」T1｜立绘留空｜经典战待补
        { generalId: 'bfe_agha_mohammad', factionId: 'qiajia', cityId: 'city_kamanniya', generalName: '阿迦穆罕默德', portrait: '/assets/PERSIAN/bfe_agha_mohammad.webp', eliteName: '卡扎尔铁骑', eliteTier: 1 },
    ],
    arevaci: [
        // 🔴 [2026-10-25 补B] 雷图格诺斯（？–前133，凯尔特伊比利亚阿雷瓦西人统帅；努曼提亚守城抗罗马二十年，前133 城破殉城）｜势力 阿雷瓦西｜据点 努曼提亚（SPANISH 文化，梅塞塔高原）｜普将｜精锐「努曼提亚兵」T4｜立绘留空
        { generalId: 'bfe_rhetogenes', factionId: 'arevaci', cityId: 'city_numantia', generalName: '雷图格诺斯', portrait: '/assets/SPANISH/bfe_rhetogenes.webp', eliteName: '努曼提亚剑士', eliteTier: 4 },
    
        { generalId: 'arevaci_gen_66', factionId: 'arevaci', cityId: 'city_numantia', generalName: '卡鲁斯', portrait: '/assets/SPANISH/arevaci_gen_66.webp', eliteName: '阿雷征战锐卒', eliteTier: 4 },
        { generalId: 'arevaci_shouling', factionId: 'arevaci', cityId: 'city_numantia', generalName: '阿雷瓦西武将', portrait: '/assets/SPANISH/arevaci_shouling.webp', eliteName: '阿雷卫戍锐卒', eliteTier: 4 }, // 前181埃布拉、前180曼利亚努斯山隘、前179孔普莱加三战的凯尔特伊比利亚统帅，李维卷四十、阿庇安《伊比利亚战争》43 均未记名，史失其名。；原写「阿雷瓦西主将」
    ],
    belli: [
        { generalId: 'belli_shouling', factionId: 'belli', cityId: 'city_zaragoza', generalName: '贝利部族武将', portrait: '/assets/BYZANTINE/belli_shouling.webp', eliteName: '贝利卫戍步兵', eliteTier: 4 }, // 内尔托布里加守方首领史失其名。；原写「贝利首领」
    ],
    epirus_despotate: [
        // 🔴 [2026-11-09 主人令「67 个文化×4 个时代，除非此时代没有政权和武将，不然就要补上」]
        //    米海尔一世·科穆宁·杜卡斯（约 1170–1215，1205 年据阿尔塔建伊庇鲁斯专制国，与拉丁人、威尼斯周旋十年）｜势力 伊庇鲁斯专制国（新增）｜据点 安布拉基亚（阿尔塔，GREECE）｜普将｜精锐「伊庇鲁斯骑兵」T3｜立绘留空
        { generalId: 'bfe_michael_epirus', factionId: 'epirus_despotate', cityId: 'city_anbulajiya', generalName: '米海尔一世', portrait: '/assets/GREECE/bfe_michael_epirus.webp', eliteName: '伊庇鲁斯骑兵', eliteTier: 3 },
    ],
    teotihuacan: [
        // 🔴 [2026-11-09 主人令「每个军团都要有势力和武将」「对不上的可以新建势力」]
        // 西亚赫·卡克（4 世纪，特奥蒂瓦坎统帅；378 年率军入蒂卡尔，蒂卡尔王查克·托克·伊查克一世同日身亡，另立新王）｜势力 特奥蒂瓦坎（新增）｜据点 蒂卡尔（MAYANS）｜普将｜精锐「特奥蒂瓦坎武士」T3｜立绘留空
        { generalId: 'bfe_siyaj_kak', factionId: 'teotihuacan', cityId: 'city_tikal', generalName: '西亚赫卡克', portrait: '/assets/AMERICA/bfe_siyaj_kak.webp', eliteName: '特奥蒂瓦坎武士', eliteTier: 3 },
        // 🔴 [2026-11-10 主人令「只要这个时代和文化，历史上有武将的名字，就应该成立这个时代的文化军团」]
        // 掷矛鸮（Atlatl Cauac / Spearthrower Owl，374–439 年在位，玛雅蒂卡尔第 31 号石碑铭文确认的特奥蒂瓦坎统治者，坐镇墨西哥谷地派遣西亚赫卡克远征）｜势力 特奥蒂瓦坎｜据点 特诺奇提特兰（AMERICA）｜普将｜精锐「特奥蒂瓦坎武士」T3
        { generalId: 'bfe_spearthrower_owl', factionId: 'teotihuacan', cityId: 'city_tenochtitlan', generalName: '掷矛鸮', portrait: '/assets/AMERICA/bfe_spearthrower_owl.webp', eliteName: '特奥蒂瓦坎武士', eliteTier: 3 },
    ],
    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 hellas_theme 块已并入 baizanting
    lugii: [
        // 🔴 [2026-11-10 主人令「可以是传说人物，不能是神话人物」]
        // 克拉库斯（Krakus，卡德武贝克《波兰编年史》Chronica Polonorum 载维斯瓦河上游建克拉科夫瓦维尔堡、抗击外敌的传说君王）｜势力 卢吉联盟｜据点 克拉科夫（POLES）｜普将（传说人物）｜精锐「维斯瓦矛兵」T4
        { generalId: 'bfe_krakus', factionId: 'lugii', cityId: 'city_kelakefu', generalName: '克拉库斯', portrait: '/assets/POLES/bfe_krakus.webp', eliteName: '维斯瓦矛兵', eliteTier: 4 },
    
        { generalId: 'lugii_gen_305', factionId: 'lugii', cityId: 'city_lugidunum', generalName: '森诺', portrait: '/assets/POLES/lugii_gen_305.webp', eliteName: '卢吉征战锐卒', eliteTier: 4 },
    ],
    salakanagara: [
        // 🔴 [2026-11-09 主人令「每个军团都要有势力和武将」「对不上的可以新建势力」]
        // 德瓦瓦尔曼一世（传说，约 130–168 在位，萨拉卡那加拉开国之君，据《王统篇》为印度商人入赘当地首领）｜势力 萨拉卡那加拉（新增）｜据点 万丹（MALAY，西爪哇）｜普将（传说人物）｜精锐「巽他古兵」T4｜立绘留空
        { generalId: 'bfe_dewawarman', factionId: 'salakanagara', cityId: 'city_wandan', generalName: '德瓦瓦尔曼', portrait: '/assets/MALAY/bfe_dewawarman.webp', eliteName: '巽他青铜矛兵', eliteTier: 4 },
    ],
    helvetii: [
        // 🔴 [2026-11-09 主人令「每个军团都要有势力和武将」「对不上的可以新建势力」]
        // 迪维科（约前 160–前 58 后，赫尔维蒂提古林尼部首领；前 107 年布尔迪加拉击败罗马执政官卡西乌斯，前 58 年与凯撒议和）｜势力 赫尔维蒂（新增）｜据点 日内瓦（BURGUNDIANS）｜普将｜精锐「赫尔维蒂战士」T4｜立绘留空
        { generalId: 'bfe_divico', factionId: 'helvetii', cityId: 'city_geneva', generalName: '迪维科', portrait: '/assets/FRANKS/bfe_divico.webp', eliteName: '赫尔维蒂战士', eliteTier: 4 },
    ],
    hussites: [
        // 🔴 [2026-11-09 主人令「每个军团都要有势力和武将」「对不上的可以新建势力」]
        // 杨·杰士卡（约 1360–1424，胡斯派统帅；1420 维特科夫山、1422 库特纳霍拉以车阵屡破十字军，终生未尝一败）｜势力 胡斯派（新增）｜据点 布拉格（BOHEMIANS）｜名将｜精锐「胡斯车阵兵」T1｜立绘留空
        { generalId: 'gen_jan_zizka', factionId: 'hussites', cityId: 'city_bulage', generalName: '扬杰式卡', portrait: '/assets/BOHEMIANS/gen_jan_zizka.webp', eliteName: '胡斯战车', eliteTier: 1 },
    
        { generalId: 'hussites_gen_38', factionId: 'hussites', cityId: 'city_bulage', generalName: '大普罗科普', portrait: '/assets/BOHEMIANS/hussites_gen_38.webp', eliteName: '胡斯车垒战团', eliteTier: 1 },
        { generalId: 'hussites_hynek_krusina', factionId: 'hussites', cityId: 'city_bulage', generalName: '希内克克鲁希纳', portrait: '/assets/BOHEMIANS/hussites_hynek_krusina.webp', eliteName: '胡斯中军精骑', eliteTier: 3 },   // Hynek Krušina，1420年维谢赫拉德之战胡斯军指挥，击败西吉斯蒙德援军。
        { generalId: 'hussites_zelivsky', factionId: 'hussites', cityId: 'city_bulage', generalName: '扬热利夫斯基', portrait: '/assets/BOHEMIANS/hussites_zelivsky.webp', eliteName: '布拉格市民军', eliteTier: 4 },   // Jan Želivský，1421年率布拉格军出征莫斯特，见《胡斯时期布拉格军队的组织与部署》。
        { generalId: 'hussites_capek', factionId: 'hussites', cityId: 'city_bulage', generalName: '扬恰佩克', portrait: '/assets/BOHEMIANS/hussites_capek.webp', eliteName: '胡斯中军精骑', eliteTier: 3 },   // Jan Čapek ze Sán，孤儿军将领，1434年利帕尼之战率领骑兵。
    ],
    cherusci: [
        // 🔴 [2026-11-09 主人令「每个军团都要有势力和武将」「对不上的可以新建势力」]
        // 阿米尼乌斯（前 18–21，切鲁西部首领；9 年条顿堡森林全歼瓦鲁斯三个罗马军团）｜势力 切鲁西（新增）｜据点 不伦瑞克（SAXONS，切鲁西故地）｜名将｜精锐「切鲁西战士」T2｜立绘留空
        { generalId: 'bfe_arminius', factionId: 'cherusci', cityId: 'city_bulunruike', generalName: '阿米尼乌斯', portrait: '/assets/GERMANIC/bfe_arminius.webp', eliteName: '切鲁西战士', eliteTier: 2 },
    
        { generalId: 'cherusci_shouling', factionId: 'cherusci', cityId: 'city_bulunruike', generalName: '切鲁西武将', portrait: '/assets/GERMANIC/cherusci_shouling.webp', eliteName: '切鲁卫戍锐卒', eliteTier: 4 },   // 原写「日耳曼沿海首领」
    ],
    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 sweden_medieval 块已并入 ruidian_si
    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 rus_khaganate 块已并入 luosi
    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 byzantium_late 块已并入 baizanting
    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 bulgaria_second 块已并入 baojialiya
    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 portugal_medieval 块已并入 putaoya
    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 denmark_medieval 块已并入 danmai
    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 scotland_stuart 块已并入 scotland
    rashtrakuta: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'kanata_amoghavarsha', factionId: 'rashtrakuta', cityId: 'city_hengbi', generalName: '阿目佉跋沙', portrait: '/assets/INDIA/kanata_amoghavarsha.webp', eliteName: '德干象兵', eliteTier: 3 },
    ],
    andean_rebellion: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'aimala_katali', factionId: 'andean_rebellion', cityId: 'city_diyawanake', generalName: '卡塔里', portrait: '/assets/INCA/aimala_katali.webp', eliteName: '的的喀喀投石', eliteTier: 4 },
    ],
    abkhazia_kingdom: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'keerjisi_bagelate', factionId: 'abkhazia_kingdom', cityId: 'city_kutayixi', generalName: '巴格拉特', portrait: '/assets/GEORGIANS/keerjisi_bagelate.webp', eliteName: '科尔基斯步兵', eliteTier: 4 },
    ],
    haikou: [
        // 🔴 [2026-11-09 主人令「可以继续用海贼倭寇。这种势力统一就行，旗号用倭」] 前期倭寇不再单立势力：阿只拔都并回海贼倭寇（同「倭寇」一股），势力名沿用「海贼倭寇」、旗号「倭」；势力时代按史分段（1350–1499 城堡／1500 起帝国），此人 1380 荒山之战→城堡时代
        { generalId: 'bfe_ajibaldo', factionId: 'haikou', cityId: 'city_tsushima', generalName: '阿只拔都', portrait: '/assets/JAPAN/bfe_ajibaldo.webp', eliteName: '高丽倭寇', eliteTier: 4, legionName: '海贼倭寇军团' },
    
        { generalId: 'haikou_gen_698', factionId: 'haikou', cityId: 'city_zhoushan', generalName: '许栋', portrait: '/assets/CENTRAL/haikou_gen_698.webp', eliteName: '海贼征战锐卒', eliteTier: 4, legionName: '海贼倭寇军团' },
    ],
    mac_dynasty: [
        // 🔴 [2026-11-11 GG第五轮·补空势力史实武将] 莫登庸（1483–1541，越南莫朝开国太祖，1527 年于昇龙受禅立朝）
        { generalId: 'mac_macdengyong', factionId: 'mac_dynasty', cityId: 'city_shenglong', generalName: '莫登庸', portrait: '/assets/VIETNAMESE/mac_macdengyong.webp', eliteName: '莫氏宿卫军', eliteTier: 3 },
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'shuizhen_qudaren', factionId: 'ming_d', cityId: 'city_sanpu', generalName: '区大任', portrait: '/assets/WEI/shuizhen_qudaren.webp', eliteName: '水真步兵', eliteTier: 4 },
    ],
    restored_hanthawaddy: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'gen_binnya_dala', factionId: 'restored_hanthawaddy', cityId: 'city_bago', generalName: '彬尼亚达拉', portrait: '/assets/BURMESE/gen_binnya_dala.webp', eliteName: '汉达象兵', eliteTier: 3 },
    ],
    bashkir: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'gen_karasakal', factionId: 'bashkir', cityId: 'city_kashan', generalName: '卡拉萨卡尔', portrait: '/assets/CENTRAL_ASIA/gen_karasakal.webp', eliteName: '巴什基尔骑兵', eliteTier: 4 },
    ],
    drevlians: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'gen_zhytomyr', factionId: 'drevlians', cityId: 'city_zhytomyr', generalName: '日托米尔', portrait: '/assets/SLAVIC/zhituo_rituomier.webp', eliteName: '日托米尔铁卫', eliteTier: 4 },
    ],
    marcomanni: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'bfe_maroboduus', factionId: 'marcomanni', cityId: 'city_bulage', generalName: '马罗博杜斯', portrait: '/assets/BOHEMIANS/bfe_maroboduus.webp', eliteName: '马科曼尼矛兵', eliteTier: 4 },
    ],
    caledonia: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'piketai_calgacus', factionId: 'caledonia', cityId: 'city_scone', generalName: '卡尔加库斯', portrait: '/assets/CELTS/piketai_calgacus.webp', eliteName: '皮克特战团', eliteTier: 4 },
    ],
    goths_migration: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'donggete_berig', factionId: 'goths_migration', cityId: 'city_weishibi', generalName: '贝里格', portrait: '/assets/GOTHS/donggete_berig.webp', eliteName: '哥特战团', eliteTier: 4 },
        { generalId: 'gen_alaric', factionId: 'goths_migration', cityId: 'city_ravenna', generalName: '亚拉里克', portrait: '/assets/GOTHS/gen_alaric.webp', eliteName: '西哥特铁骑', eliteTier: 1 },
        { generalId: 'gen_ataulf', factionId: 'goths_migration', cityId: 'city_nabone', generalName: '阿陶尔夫', portrait: '/assets/GOTHS/gen_ataulf.webp', eliteName: '哥特战士', eliteTier: 4 },
    
        { generalId: 'goths_migration_gen_21', factionId: 'goths_migration', cityId: 'city_aidiernei', generalName: '弗里蒂根', portrait: '/assets/GOTHS/goths_migration_gen_21.webp', eliteName: '阿德里安堡骑', eliteTier: 1 },
        { generalId: 'goths_migration_gen_297', factionId: 'goths_migration', cityId: 'city_asu', generalName: '诺洛巴图斯', portrait: '/assets/GOTHS/goths_migration_gen_297.webp', eliteName: '哥特征战锐卒', eliteTier: 4 },
        { generalId: 'goths_migration_shouling', factionId: 'goths_migration', cityId: 'city_asu', generalName: '哥特人武将', portrait: '/assets/GOTHS/goths_migration_shouling.webp', eliteName: '哥特卫戍锐卒', eliteTier: 4 },   // 原写「哥特南侵盟主」
    ],
    syracuse: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'gen_city_syracuse', factionId: 'syracuse', cityId: 'city_syracuse', generalName: '阿加索克利', portrait: '/assets/SICILIANS/gen_city_syracuse.webp', eliteName: '西西里重步兵', eliteTier: 4 },
        { generalId: 'syracuse_hermocrates', factionId: 'syracuse', cityId: 'city_syracuse', generalName: '赫尔莫克拉特斯', portrait: '/assets/SICILIANS/syracuse_hermocrates.webp', eliteName: '叙拉古重步', eliteTier: 1 },   // [2026-11-18 编年史补将] 叙拉古首席统帅，前415–413年协同破雅典尼西亚斯与德摩斯梯尼
        { generalId: 'syracuse_gylippus', factionId: 'syracuse', cityId: 'city_syracuse', generalName: '吉利普斯', portrait: '/assets/SICILIANS/syracuse_gylippus.webp', eliteName: '叙拉古重步', eliteTier: 1 },   // [2026-11-18 编年史补将] 斯巴达援叙拉古主帅，前414–413年大破雅典尼西亚斯与德摩斯梯尼
    ],
    hamdanid: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'gen_sayf_al_dawla', factionId: 'hamdanid', cityId: 'city_alepo', generalName: '赛弗道莱', portrait: '/assets/ORIE/gen_sayf_al_dawla.webp' , eliteName: '哈姆丹铁骑', eliteTier: 1},
        { generalId: 'bfe_aulax', factionId: 'hamdanid', cityId: 'city_antiejiya', generalName: '奥拉克斯', portrait: '/assets/ORIE/bfe_aulax.webp', eliteName: '安条克守军', eliteTier: 4 },
    ],
    wiman_joseon: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'bfe3_20', cityId: 'city_pyongyang', generalName: '卫满', portrait: '/assets/KOREA/bfe3_20.webp', factionId: 'wiman_joseon' , eliteName: '浿水塞卒', eliteTier: 4 },
        { generalId: 'bfe3_31', cityId: 'city_pyongyang', generalName: '卫右渠', portrait: '/assets/KOREA/bfe3_31.webp', factionId: 'wiman_joseon' , eliteName: '王险守卒', eliteTier: 4 },
    ],
    gusiluo: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'tubo_muzheng', cityId: 'city_ledu', factionId: 'gusiluo', generalName: '木征', portrait: '/assets/TIBET/tubo_muzheng.webp', eliteName: '唃厮啰蕃部骑', eliteTier: 4 },
    
        { generalId: 'gusiluo_gen_595', factionId: 'gusiluo', cityId: 'city_qingtang', generalName: '抹耳水巴', portrait: '/assets/TIBET/gusiluo_gen_595.webp', eliteName: '唃厮征战锐卒', eliteTier: 4 },
        { generalId: 'gusiluo_gen_599', factionId: 'gusiluo', cityId: 'city_ledou', generalName: '丹波秃令结', portrait: '/assets/TIBET/gusiluo_gen_599.webp', eliteName: '唃厮征战锐卒', eliteTier: 4 },
    ],
    old_saxons: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'old_saxons_hessi', factionId: 'old_saxons', cityId: 'city_eresburg', generalName: '赫西', portrait: '/assets/SAXONS/old_saxons_hessi.webp', eliteName: '撒克逊战团', eliteTier: 4 },   // 🔴 [2026-12-24 晋级赛补第五将] 东法伦人首领，抗查理
        { generalId: 'wende_siegfried', factionId: 'old_saxons', cityId: 'city_aogesibao', generalName: '齐格菲', portrait: '/assets/SAXONS/wende_siegfried.webp', eliteName: '古撒克逊盾卫', eliteTier: 4 },
    
        { generalId: 'old_saxons_gen_505', factionId: 'old_saxons', cityId: 'city_bremen', generalName: '维杜金德', portrait: '/assets/SAXONS/old_saxons_gen_505.webp', eliteName: '古撒中军精骑', eliteTier: 3 },
        { generalId: 'old_saxons_shouling', factionId: 'old_saxons', cityId: 'city_eresburg', generalName: '赫尔曼二', portrait: '/assets/SAXONS/old_saxons_shouling.webp', eliteName: '古撒卫戍锐卒', eliteTier: 4 },
    ],
    alamanni: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'bfe3_86', cityId: 'city_meiyinci', generalName: '克诺多马尔', portrait: '/assets/GERMANIC/bfe3_86.webp', factionId: 'alamanni', eliteName: '阿勒曼尼枪兵', eliteTier: 4 },
    
        { generalId: 'alamanni_shouling', factionId: 'alamanni', cityId: 'city_meiyinci', generalName: '阿勒曼尼武将', portrait: '/assets/GERMANIC/alamanni_shouling.webp', eliteName: '阿勒卫戍锐卒', eliteTier: 4 },   // 原写「阿勒曼尼南侵战帅」
    ],
    taifa_toledo: [
        { generalId: 'womaya_yahya', cityId: 'city_toledo', generalName: '卡迪尔', portrait: '/assets/BERBER/womaya_yahya.webp', factionId: 'taifa_toledo', eliteName: '托莱多泰法卫', eliteTier: 4 },
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
    ],
    florence: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'gen_lorenzo_medici', factionId: 'florence', cityId: 'city_florence', generalName: '洛伦佐', portrait: '/assets/LATIN/tuosikana_luolunzuo.webp', eliteName: '百合弩卫', eliteTier: 4 },
        { generalId: 'florence_hawkwood', factionId: 'florence', cityId: 'city_florence', generalName: '霍克伍德', portrait: '/assets/LATIN/florence_hawkwood.webp', eliteName: '白色佣兵团', eliteTier: 2 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 1387年卡斯塔尼亚罗之战，为帕多瓦统军，大破维罗纳，擒主将乔万尼·奥尔德拉菲；晚年为佛罗伦萨统帅；立绘待主人画
        { generalId: 'florence_ferrucci', factionId: 'florence', cityId: 'city_florence', generalName: '费鲁奇', portrait: '/assets/LATIN/florence_ferrucci.webp', eliteName: '黑带佣兵队', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 1530年突袭收复沃尔泰拉，保卫佛罗伦萨共和国，加维纳纳之战阵亡；收复孤城分量不够，从普将；立绘待主人画
    ],
    tuitonga: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'bolinixiya_momo', factionId: 'tuitonga', cityId: 'city_mua', generalName: '莫莫', portrait: '/assets/MALAY/bolinixiya_momo.webp', eliteName: '汤加战舟武士', eliteTier: 4 },
    ],
    rapanui: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'bolinixiya_huotumatua', factionId: 'rapanui', cityId: 'city_rapanui', generalName: '霍图玛图阿', portrait: '/assets/MALAY/bolinixiya_huotumatua.webp', eliteName: '拉帕努伊矛兵', eliteTier: 4 },
    ],
    later_baekje: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'baiji_shenjian', factionId: 'later_baekje', cityId: 'city_jeonju', generalName: '神剑', portrait: '/assets/KOREA/baiji_shenjian.webp', eliteName: '完山铁甲步卒', eliteTier: 4 },   // 🔴 [2026-10-25 按史] 经典战敌将；甄萱之子，936 一善城破出降；据点全州（KOREA，后百济都城）；用势力精锐百济五方兵
        { generalId: 'zhen_zhenxuan', factionId: 'later_baekje', cityId: 'city_jeonju', generalName: '甄萱', portrait: '/assets/KOREA/zhen_zhenxuan.webp', eliteName: '完山百济死士', eliteTier: 2 },
    ],
    arverni: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'bfe3_46', factionId: 'arverni', cityId: 'city_dijon', generalName: '维钦托利', portrait: '/assets/FRANKS/bfe3_46.webp' , eliteName: '阿维尔尼誓团', eliteTier: 2},
    ],
    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 later_le 块已并入 dayue
    aksum: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'gen_ezana', factionId: 'aksum', cityId: 'city_aksum', generalName: '埃扎纳', portrait: '/assets/ETHIOPIANS/gen_ezana.webp', eliteName: '阿克苏姆卫兵', eliteTier: 4 },
        { generalId: 'ethiopia_abraha', factionId: 'aksum', cityId: 'city_aksum', generalName: '阿布拉哈', portrait: '/assets/ETHIOPIANS/ethiopia_abraha.webp', eliteName: '红海远征象兵', eliteTier: 3 },
        { generalId: 'gen_dagnajan', factionId: 'aksum', cityId: 'city_aksum', generalName: '达格纳詹', portrait: '/assets/ETHIOPIANS/gen_dagnajan.webp', eliteName: '阿克苏姆卫兵', eliteTier: 4 },
    ],
    milan_duchy: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'gen_maximilian_sforza', factionId: 'milan_duchy', cityId: 'city_milan', generalName: '斯福尔扎', portrait: '/assets/LATIN/gen_maximilian_sforza.webp', eliteName: '米兰公爵近卫', eliteTier: 4 },
        { generalId: 'lunbadi_sforza', factionId: 'milan_duchy', cityId: 'city_milan', generalName: '弗朗切斯科斯福尔扎', portrait: '/assets/LATIN/lunbadi_sforza.webp', eliteName: '米兰佣兵团', eliteTier: 2 },
    ],
    lombard_league: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'bfe_albert_lombard', factionId: 'yidali_hre', cityId: 'city_milan', generalName: '比安德拉泰', portrait: '/assets/LATIN/bfe_albert_lombard.webp', eliteName: '伦巴第伯国骑', eliteTier: 4 },
        { generalId: 'gen_pietro_tiepolo', factionId: 'lombard_league', cityId: 'city_milan', generalName: '提埃波洛', portrait: '/assets/LATIN/gen_pietro_tiepolo.webp', eliteName: '米兰同盟车卫', eliteTier: 4 },
    
        { generalId: 'lombard_league_gen_617', factionId: 'lombard_league', cityId: 'city_milan', generalName: '兰德里亚诺', portrait: '/assets/LATIN/lombard_league_gen_617.webp', eliteName: '伦巴中军精骑', eliteTier: 3 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「圭多·达·兰德里亚诺」
        { generalId: 'lombard_league_shouling', factionId: 'lombard_league', cityId: 'city_milan', generalName: '伦巴第联盟武将', portrait: '/assets/LATIN/lombard_league_shouling.webp', eliteName: '伦巴卫戍锐卒', eliteTier: 4 },   // 原写「托尔托纳执政官」
    ],
    cilicia_armenia: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'gen_thoros', factionId: 'cilicia_armenia', cityId: 'city_waka', generalName: '托罗斯二世', portrait: '/assets/ARMENIANS/gen_thoros.webp', eliteName: '瓦卡山岳骑', eliteTier: 2 },
        { generalId: 'wulaertu_mleh', factionId: 'cilicia_armenia', cityId: 'city_waka', generalName: '姆莱', portrait: '/assets/ARMENIANS/wulaertu_mleh.webp', eliteName: '瓦卡山岳骑', eliteTier: 2 },
        { generalId: 'wulaertu_stephan', factionId: 'cilicia_armenia', cityId: 'city_waka', generalName: '斯蒂芬', portrait: '/assets/ARMENIANS/wulaertu_stephan.webp', eliteName: '瓦卡亚美骑兵', eliteTier: 4 },
        { generalId: 'cilicia_armenia_kostandin_i', factionId: 'cilicia_armenia', cityId: 'city_waka', generalName: '科斯坦丁一世', portrait: '/assets/ARMENIANS/cilicia_armenia_kostandin_i.webp', eliteName: '瓦卡亚美骑兵', eliteTier: 4 },   // Kostandin I，约1091年夺取瓦卡，此后以此堡为鲁本家族据点。
        { generalId: 'cilicia_armenia_thoros_i', factionId: 'cilicia_armenia', cityId: 'city_waka', generalName: '托罗斯一世', portrait: '/assets/ARMENIANS/cilicia_armenia_thoros_i.webp', eliteName: '瓦卡山岳骑', eliteTier: 2 },   // Toros I，继承瓦卡据点，出兵平原，占领阿纳扎尔布斯，见Der Nersessian《奇里乞亚亚美尼亚王国》。
    ],
    armenia_arsacid: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'wulaertu_ajishenti', factionId: 'armenia_arsacid', cityId: 'city_ailiwen', generalName: '瓦尔丹', portrait: '/assets/ARMENIANS/wulaertu_ajishenti.webp', eliteName: '埃里温轻骑兵', eliteTier: 4 },
        { generalId: 'armenia_arsacid_mushegh', factionId: 'armenia_arsacid', cityId: 'city_ailiwen', generalName: '穆舍格', portrait: '/assets/ARMENIANS/armenia_arsacid_mushegh.webp', eliteName: '亚美尼亚甲骑', eliteTier: 3 },   // 🔴 [2026-12-24 晋级赛补第五将] 371年济拉夫之战主将
        { generalId: 'armenia_arsacid_vasak', factionId: 'armenia_arsacid', cityId: 'city_ailiwen', generalName: '瓦萨克', portrait: '/assets/ARMENIANS/armenia_arsacid_vasak.webp', eliteName: '亚美尼亚甲骑', eliteTier: 3 },   // 🔴 [2026-12-24 晋级赛补第五将] 军事统帅，屡破波斯军
    
        { generalId: 'armenia_arsacid_gen_166', factionId: 'armenia_arsacid', cityId: 'city_ailiwen', generalName: '提里达特斯一世', portrait: '/assets/ARMENIANS/armenia_arsacid_gen_166.webp', eliteName: '阿萨征战锐卒', eliteTier: 4 },
        { generalId: 'armenia_arsacid_gen_186', factionId: 'armenia_arsacid', cityId: 'city_erzurum', generalName: '帕尔塔马西里斯', portrait: '/assets/ARMENIANS/armenia_arsacid_gen_186.webp', eliteName: '阿萨征战锐卒', eliteTier: 4 },
        { generalId: 'armenia_arsacid_shouling', factionId: 'armenia_arsacid', cityId: 'city_ailiwen', generalName: '阿萨息斯亚美尼亚武将', portrait: '/assets/ARMENIANS/armenia_arsacid_shouling.webp', eliteName: '阿萨卫戍锐卒', eliteTier: 4 },   // 原写「提格拉诺塞塔守将」
    ],
    armenia_artaxiad: [
        { generalId: 'armenia_artaxiad_tigranes2', factionId: 'armenia_artaxiad', cityId: 'city_ailiwen', generalName: '提格兰二世', portrait: '/assets/ARMENIANS/armenia_artaxiad_tigranes2.webp', eliteName: '提格兰铁甲骑兵', eliteTier: 3 },
        { generalId: 'armenia_artaxiad_artaxias', factionId: 'armenia_artaxiad', cityId: 'city_ailiwen', generalName: '阿尔塔什斯一世', portrait: '/assets/ARMENIANS/armenia_artaxiad_artaxias.webp', eliteName: '大亚美尼亚骑射', eliteTier: 4 },
    ],
    syunik_bek: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'wulaertu_davit_bek', factionId: 'syunik_bek', cityId: 'city_ailiwen', generalName: '达维德', portrait: '/assets/ARMENIANS/wulaertu_davit_bek.webp', eliteName: '休尼克火枪手', eliteTier: 4 },
    ],
    northumbria: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'yinggelan_aethelfrith', factionId: 'northumbria', cityId: 'city_york', generalName: '艾特尔弗里思', portrait: '/assets/BRITONS/yinggelan_aethelfrith.webp', eliteName: '诺森卫队', eliteTier: 4 },   // 按史：诺森布里亚王（593–617），并伯尼西亚与德伊勒，居约克（德伊勒核心，《盎格鲁-撒克逊编年史》）；文化随据点＝BRITONS（英格兰）
    
        { generalId: 'northumbria_gen_533', factionId: 'northumbria', cityId: 'city_york', generalName: '奥斯伯特', portrait: '/assets/BRITONS/northumbria_gen_533.webp', eliteName: '诺森征战锐卒', eliteTier: 4 },
    ],
    subroman_britain: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'yinggelan_lancelot', factionId: 'subroman_britain', cityId: 'city_winchester', generalName: '兰斯洛特', portrait: '/assets/CELTS/yinggelan_lancelot.webp', eliteName: '圆桌骑士', eliteTier: 4 },
        { generalId: 'yinggelan_gawain', factionId: 'subroman_britain', cityId: 'city_geluosite', generalName: '高文爵士', portrait: '/assets/CELTS/yinggelan_gawain.webp', eliteName: '圆桌骑士', eliteTier: 4 },
        { generalId: 'yinggelan_tristan', factionId: 'subroman_britain', cityId: 'city_norwich', generalName: '崔士坦爵士', portrait: '/assets/CELTS/yinggelan_tristan.webp', eliteName: '圆桌骑士', eliteTier: 4 },
        { generalId: 'weiershi_arthur', factionId: 'subroman_britain', cityId: 'city_kanafeng', generalName: '亚瑟王', portrait: '/assets/CELTS/weiershi_arthur.webp', eliteName: '不列颠矛兵', eliteTier: 3 },
        { generalId: 'weiershi_mordred', factionId: 'subroman_britain', cityId: 'city_kanafeng', generalName: '莫特列德', portrait: '/assets/BRITONS/weiershi_mordred.webp', eliteName: '叛军矛兵', eliteTier: 4 },
        { generalId: 'weiershi_vortigern', factionId: 'subroman_britain', cityId: 'city_geluosite', generalName: '沃蒂根', portrait: '/assets/CELTS/weiershi_vortigern.webp', eliteName: '不列颠矛兵', eliteTier: 3 },   // 🔴 [2026-12-27 主人令「没有添加的武将，请添加」] 原版单章剧本主角；相传招撒克逊人入岛
    ],
    wessex: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'gen_alfred_great', factionId: 'wessex', cityId: 'city_winchester', generalName: '阿尔弗雷德', portrait: '/assets/BRITONS/gen_alfred_great.webp', eliteName: '韦塞克斯盾墙', eliteTier: 1 },
    ],
    aixini: [
        // 🔴 [2026-11-09 主人令「先确立这些军团该存在吗，然后给存在的军团补武将，没有的话就新建武将」]
        //    布狄卡（？–61，不列颠爱西尼部女王；60–61 年起兵反罗马，焚毁卡姆罗杜努姆、伦迪尼乌姆、维鲁拉米乌姆，最终在惠特灵大道败于苏埃托尼乌斯）｜势力 爱西尼（新增）｜据点 诺里奇（爱西尼故地，BRITONS）｜普将（终败）｜精锐「爱西尼战车」T3｜立绘留空
        { generalId: 'bfe_boudica', factionId: 'aixini', cityId: 'city_norwich', generalName: '布狄卡', portrait: '/assets/BRITONS/bfe_boudica.webp', eliteName: '爱西尼战车', eliteTier: 3 },
    ],
    xinmeiliyan: [
        // 🔴 [2026-11-09 主人令「先确立这些军团该存在吗，然后给存在的军团补武将，没有的话就新建武将」]
        //    图格达梅（Lygdamis／Dugdamme，约前 7 世纪辛梅里安王，横扫吕底亚、焚以弗所阿耳忒弥斯神庙）原错挂在库曼（城堡时代）名下，迁入新增势力「辛梅里安」，回到古典时代
        { generalId: 'bfe_cimmerian_king', factionId: 'xinmeiliyan', cityId: 'city_geerdiweng', generalName: '图格达梅', portrait: '/assets/CUMAN/bfe_cimmerian_king.webp' , eliteName: '辛梅里安弓骑', eliteTier: 4},
    ],
    taluma: [
        // 🔴 [2026-10-25 补B] 普尔纳跋摩（395–434 在位，塔鲁玛迦拉极盛期君主；图古、芝阿鲁腾梵文碑铭记其身披重甲统战象水陆大军、攻破摧毁敌国 21 座设防城）｜势力 塔鲁玛迦拉｜据点 巴达维亚（MALAY 文化，西爪哇）｜普将｜精锐「巽他战象」T4｜立绘留空
        { generalId: 'bfe_purnavarman', factionId: 'taluma', cityId: 'city_batavia', generalName: '普尔纳跋摩', portrait: '/assets/MALAY/bfe_purnavarman.webp', eliteName: '巽他战象', eliteTier: 3 },
    ],
    wende: [
        // 🔴 [2026-10-25 主人令「存在就建」] 亨吉斯特（449 率撒克逊人入不列颠、肯特王；比德《英吉利教会史》《盎格鲁-撒克逊编年史》记载，半史）｜势力 萨克森｜据点 马格德堡（撒克逊核心，同文化据点）｜普将（存疑）｜精锐「撒克逊战团」T4｜立绘留空
        // 🔴 [2026-10-25 主人令「存在就建」] 狮子亨利（Heinrich der Löwe，1129–1195，萨克森+巴伐利亚公爵）｜势力 萨克森｜据点 不伦瑞克（其居城/都城）｜普将（有胜有败、存疑）｜精锐「萨克森骑士」T4｜立绘留空
        { generalId: 'wende_heinrich_loewe', factionId: 'wende', cityId: 'city_bulunruike', generalName: '狮子亨利', portrait: '/assets/SAXONS/wende_heinrich_loewe.webp', eliteName: '萨克森骑士', eliteTier: 4 },
        // 🔴 [2026-10-25 主人令「有知名度高的将领先加」] 萨克森选侯 约翰腓特烈（1503–1554，施马尔卡尔登联盟领袖，1547 米尔贝格被俘）；势力 萨克森；据点 马格德堡（维滕贝格不在城库，取最近同文化据点）；普将；精锐「萨克森卫队」T4；立绘留空

        { generalId: 'gen_gero_margrave', cityId: 'city_magedebao', generalName: '杰罗', portrait: '/assets/SAXONS/gen_gero_margrave.webp', eliteName: '萨克森边卫', eliteTier: 4 },
        { generalId: 'pelianci_hengli2', factionId: 'wende', cityId: 'city_lahexiuyuan', generalName: '亨利二世', portrait: '/assets/SAXONS/pelianci_hengliershi.webp', eliteName: '拉赫伯爵卫', eliteTier: 4 },

    
        { generalId: 'wende_gen_27', factionId: 'wende', cityId: 'city_magedebao', generalName: '亨利一世', portrait: '/assets/SAXONS/wende_gen_27.webp', eliteName: '萨克森铁骑兵', eliteTier: 2 },
    ],

    bafaliya: [

        { generalId: 'gen_tassilo_iii', cityId: 'city_leigensibao', generalName: '塔西洛三世', portrait: '/assets/GERMANIC/bafaliya_taxiluosanshi.webp', eliteName: '蓝白菱旗卫', eliteTier: 4 },

        // 🔴 [2026-10-20 主人令「放到离他事发地最近的相同建筑风格文化的据点」「所有武将都这么处理，不要擅自添加据点」] 事发地＝维特科夫山战役（布拉格） → 最近同风格据点雷根斯堡

        { generalId: 'bfe_sigismund', cityId: 'city_leigensibao', generalName: '西吉斯蒙德', portrait: '/assets/GERMANIC/bfe_sigismund.webp' , eliteName: '雷根斯堡骑', eliteTier: 3},

        // 🔴 [2026-10-20 主人令「遇到问题先看符合历史，下结论再动手」] 经典战回补安置按史实复核：卡洛曼＝东法兰克巴伐利亚王，驻雷根斯堡；科隆不是他的驻地 → 放雷根斯堡（bafaliya，风格 GERMANIC）；仍挂本政权 falanji
        { generalId: 'falanji_kalman', cityId: 'city_leigensibao', factionId: 'falanji', generalName: '卡洛曼', portrait: '/assets/FRANKS/falanji_kalman.webp', eliteName: '法兰克双斧卫', eliteTier: 4 },
    
        { generalId: 'bafaliya_gen_719', factionId: 'bafaliya', cityId: 'city_budapeisi', generalName: '马克西米利安二世', portrait: '/assets/GERMANIC/bafaliya_gen_719.webp', eliteName: '巴伐利亚蓝军', eliteTier: 2 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「马克西米利安二世·埃马努埃尔」
    ],


    ruishi: [
        { generalId: 'gen_winkelried', cityId: 'city_basaier', generalName: '温克尔里德', portrait: '/assets/GERMANIC/ruishi_ciwenli.webp', eliteName: '森帕赫长戟卫', eliteTier: 2 },
        { generalId: 'ruishi_gen_682', factionId: 'ruishi', cityId: 'city_basaier', generalName: '沙尔纳赫塔尔', portrait: '/assets/GERMANIC/ruishi_gen_682.webp', eliteName: '瑞士中军精骑', eliteTier: 3 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「尼古拉斯·冯·沙尔纳赫塔尔」
        { generalId: 'ruishi_gen_684', factionId: 'ruishi', cityId: 'city_basaier', generalName: '汉斯瓦尔德曼', portrait: '/assets/GERMANIC/ruishi_gen_684.webp', eliteName: '瑞士长戟方阵', eliteTier: 1 },
    ],

    // 斯瓦托普卢克＝大摩拉维亚国王（摩拉维亚势力只是同国另一据点）→ 挂大摩拉维亚

    damolaweiya: { generalId: 'gen_mojmir_i', cityId: 'city_aoermuci', generalName: '莫伊米尔', portrait: '/assets/BOHEMIANS/gen_mojmir_i.webp', eliteName: '摩拉维亚矛兵', eliteTier: 4 },

    luosi: [
        { generalId: 'bfe_mstislav_kiev', factionId: 'luosi', cityId: 'city_jifu', generalName: '姆斯季斯拉夫', portrait: '/assets/VARANGIANS/bfe_mstislav_kiev.webp', eliteName: '基辅亲卫重骑', eliteTier: 3 },
        { generalId: 'luosi_dmytro', factionId: 'luosi', cityId: 'city_jifu', generalName: '德米特罗', portrait: '/assets/VARANGIANS/luosi_dmytro.webp', eliteName: '基辅城防军', eliteTier: 3 },   // 1240年基辅守将，城破被俘（《伊帕季耶夫编年史》）
        // 🔴 [2026-11-09 主人令「先确立这些军团该存在吗，然后给存在的军团补武将，没有的话就新建武将」]
        //    格列布·瓦西里科维奇（1237–1278，白湖公国首任王公，罗斯托夫系留里克王公）｜势力 罗斯｜据点 白湖（VARANGIANS）｜普将｜精锐「罗斯扈从」T4｜立绘留空
        { generalId: 'bfe_gleb_beloozero', factionId: 'luosi', cityId: 'city_baihu', generalName: '格列布', portrait: '/assets/VARANGIANS/bfe_gleb_beloozero.webp', eliteName: '罗斯扈从', eliteTier: 4 },
        // 🔴 [2026-10-25 按史] 德米特里·亚历山德罗维奇（1250–1294，涅夫斯基之子，诺夫哥罗德王公 1276–1292）｜势力 罗斯｜据点 诺夫哥罗德（其王公驻地，SLAVIC 文化）｜普将｜精锐「诺夫战团」T4｜立绘留空
        { generalId: 'luosi_dmitry_aleksandrovich', factionId: 'luosi', cityId: 'city_nuofugeerdede', generalName: '德米特里', portrait: '/assets/VARANGIANS/luosi_dmitry_aleksandrovich.webp', eliteName: '诺夫战团', eliteTier: 4 },

        { generalId: 'gen_alexander_nef', factionId: 'luosi', cityId: 'city_nuofugeerdede', generalName: '亚历山大涅夫斯基', portrait: '/assets/VARANGIANS/liulike_niefusiji.webp', eliteName: '楚德湖铁甲骑', eliteTier: 2 },

        { generalId: 'gen_vyacheslav_tartu', factionId: 'luosi', cityId: 'city_youliyefu', generalName: '维切斯拉夫', portrait: '/assets/VARANGIANS/gen_vyacheslav_tartu.webp', eliteName: '罗斯步兵', eliteTier: 4 },


        { generalId: 'luosi_yury', factionId: 'luosi', cityId: 'city_nuofugeerdede', generalName: '尤里博戈柳布斯基', portrait: '/assets/VARANGIANS/luosi_yury.webp', eliteName: '德鲁日纳', eliteTier: 3 },

        { generalId: 'luosi_mstislav_bold', factionId: 'luosi', cityId: 'city_nuofugeerdede', generalName: '勇者姆斯季斯拉夫', portrait: '/assets/SLAVIC/luosi_mstislav_bold.webp', eliteName: '德鲁日纳', eliteTier: 3 },   // 🔴 [2026-12-27 主人令「没有添加的武将，请添加」] 1216年利皮察之战，大破尤里二世、雅罗斯拉夫兄弟，改立弗拉基米尔大公
    ],


    eluosi_diguo: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'kaleiliya_kelimu', factionId: 'eluosi_diguo', cityId: 'city_jiridao', generalName: '克利姆索博列夫', portrait: '/assets/SLAVIC/kaleiliya_kelimusuoboliefu.webp', eliteName: '基日岛边境骑', eliteTier: 4 },
    { generalId: 'eluosi_diguo_pashenkefu', factionId: 'eluosi_diguo', cityId: 'city_shilekahe', generalName: '帕什科夫', portrait: '/assets/SLAVIC/eluosi_diguo_pashenkefu.webp', eliteName: '西伯利亚精骑', eliteTier: 3 },   // 🔴 [2026-11-01 空据点补将] 1654 涅尔琴斯克（石勒喀河）首任军政长官
    { generalId: 'eluosi_diguo_bieketuofu', factionId: 'eluosi_diguo', cityId: 'city_shilekahe', generalName: '别克托夫', portrait: '/assets/SLAVIC/eluosi_diguo_bieketuofu.webp', eliteName: '石勒喀远征队', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 1653 筑涅尔琴斯克堡并任镇守
        // 🔴 [2026-10-25 补B] 阿普拉克辛（1659–1728，沙俄北方战区将领；大北方战争驻拉多加—伊尔门湖防线，1700–1708 屡败瑞典军）｜势力 俄罗斯帝国｜据点 拉多加（VARANGIANS 文化）｜普将｜精锐「北方军团」T4｜立绘留空
        { generalId: 'eluosi_diguo_apraksin', factionId: 'eluosi_diguo', cityId: 'city_ladoga', generalName: '阿普拉克辛', portrait: '/assets/SLAVIC/eluosi_diguo_apraksin.webp', eliteName: '北方军团', eliteTier: 4 },

        { generalId: 'eluosi_diguo_peter', cityId: 'city_shengpidebao', generalName: '彼得大帝', portrait: '/assets/SLAVIC/eluosi_diguo_peter.webp', eliteName: '普列奥布近卫', eliteTier: 1 },
        { generalId: 'gen_grigory_donets', factionId: 'eluosi_diguo', cityId: 'city_haerkefu', generalName: '多涅茨', portrait: '/assets/SLAVIC/siluoboda_duonieci.webp', eliteName: '俄罗斯戟斧卫', eliteTier: 4 },

        { generalId: 'gen_semyon_saburov', factionId: 'eluosi_diguo', cityId: 'city_woluonerizh', generalName: '萨布罗夫', portrait: '/assets/SLAVIC/yedi_sabuluofu.webp', eliteName: '俄罗斯戟斧卫', eliteTier: 4 },

        { generalId: 'don_vorontsov', factionId: 'eluosi_diguo', cityId: 'city_shengpidebao', generalName: '沃隆佐夫', portrait: '/assets/SLAVIC/fuerjia_wolongzuofu_v2.webp', eliteName: '俄罗斯戟斧卫', eliteTier: 4 },

        { generalId: 'nogai_votkhovsky', factionId: 'eluosi_diguo', cityId: 'city_samala', generalName: '沃特霍夫斯基', portrait: '/assets/SLAVIC/nuogai_wotehuofusiji_v2.webp', eliteName: '俄罗斯戟斧卫', eliteTier: 4 },

        { generalId: 'bashkir_nagoy', factionId: 'eluosi_diguo', cityId: 'city_wufa', generalName: '纳吉', portrait: '/assets/SLAVIC/bashekeer_naji_v2.webp', eliteName: '俄罗斯戟斧卫', eliteTier: 4 },

        { generalId: 'gen_sergey_belgorod', factionId: 'eluosi_diguo', cityId: 'city_bieergeleide', generalName: '谢尔盖', portrait: '/assets/SLAVIC/beisilafu_xieergai.webp', eliteName: '俄罗斯戟斧卫', eliteTier: 4 },

        { generalId: 'eguo_zasekin', factionId: 'eluosi_diguo', cityId: 'city_salatuofu', generalName: '扎谢金', portrait: '/assets/SLAVIC/eguo_zasekin.webp', eliteName: '俄罗斯戟斧卫', eliteTier: 4 },

    
        { generalId: 'eluosi_diguo_gen_725', factionId: 'eluosi_diguo', cityId: 'city_yakesa', generalName: '阿列克谢托尔布津', portrait: '/assets/SLAVIC/eluosi_diguo_gen_725.webp', eliteName: '俄罗征战锐卒', eliteTier: 4 },
        { generalId: 'eluosi_diguo_gen_730', factionId: 'eluosi_diguo', cityId: 'city_orenburg', generalName: '尼古拉特劳本贝格', portrait: '/assets/SLAVIC/eluosi_diguo_gen_730.webp', eliteName: '俄罗征战锐卒', eliteTier: 4 },
    ],

    daniebo: [
        { generalId: 'gen_romshlav', cityId: 'city_simolengsike', generalName: '罗姆什拉夫', portrait: '/assets/SLAVIC/daniebo_luomushenlafu.webp', eliteName: '钥城劲卫', eliteTier: 4 },
        { generalId: 'bfe_smolensk_voivode', cityId: 'city_simolengsike', generalName: '格列博维奇', portrait: '/assets/LITHUANIANS/bfe_smolensk_voivode.webp', factionId: 'litaowan', eliteName: '维提斯白马卫', eliteTier: 4 },
    ],

    qiernigeweifu_gongguo: { generalId: 'gen_mstislav', cityId: 'city_qiernigeweifu', generalName: '姆斯蒂', portrait: '/assets/SLAVIC/qiernigeweifu_gongguo_musidi.webp', eliteName: '黑城铁卫', eliteTier: 4 },

    jialixiya: [

        { generalId: 'gen_daniel_galitsky', cityId: 'city_jialiqi', generalName: '丹尼尔', portrait: '/assets/SLAVIC/jialixiya_dannier.webp', eliteName: '加利奇盐城卫', eliteTier: 4 },

    ],

    pusikefu_gongheguo: { generalId: 'gen_daumantas', cityId: 'city_pusikefu', generalName: '道曼塔斯', portrait: '/assets/VARANGIANS/pusikefu_gongheguo_daomantasi.webp', eliteName: '普斯科城卫', eliteTier: 4 },

    ouka: { generalId: 'gen_yuri_ryazan', cityId: 'city_liangzan', generalName: '尤里', portrait: '/assets/SLAVIC/ouka_youli.webp', eliteName: '梁赞勇卫', eliteTier: 4 },

    xideweina: { generalId: 'gen_breslav', cityId: 'city_boluocike', generalName: '布列斯拉夫', portrait: '/assets/SLAVIC/xideweina_buliesilafu.webp', eliteName: '索菲亚亲卫队', eliteTier: 4 },

    jinzhang: [

        { generalId: 'gen_batu', cityId: 'city_saksin', generalName: '拔都', portrait: '/assets/CENTRAL_ASIA/gen_batu.webp', eliteName: '金帐怯薛铁骑', eliteTier: 2 },   // 🔴 [2026-11-23 主人令] 按核定表「拔都、马麦、那海统一改挂金帐怯薛铁骑」落回；原「钦察怯薛铁骑」与另两将不同号
        // 🔴 [2026-11-26 UU 九幕 v3] 拜答儿＝察合台系西征北路军统帅（1241 莱格尼察破亨里克二世）；挂萨莱便于与拔都西征线同势；立绘留空
        { generalId: 'jinzhang_baidaer', factionId: 'jinzhang', cityId: 'city_jifu', generalName: '拜答儿', portrait: '/assets/MONGOL/jinzhang_baidaer.webp', eliteName: '金帐征战锐卒', eliteTier: 4 },   // 挂 evt_1898 出发点基辅（UU 2026-11-26；察合台子随拔都西征代理金帐）

        // 🔴 [2026-10-20 经典战规则] 库特卢格＝金帐王公（1362 蓝水河三王之一，被阿尔吉尔达斯击败）→ 萨莱（CENTRAL_ASIA）；城堡×中部亚洲＝城堡时代察合台军团；立绘留空

        { generalId: 'gen_kutlug_buga', cityId: 'city_salai', generalName: '库特卢格', portrait: '/assets/CENTRAL_ASIA/gen_kutlug_buga.webp', eliteName: '萨莱骑兵', eliteTier: 4 },

        // 🔴 [2026-10-20 经典战规则] 马麦＝金帐权臣（1380 库利科沃被德米特里击败）→ 萨莱（CENTRAL_ASIA）；城堡时代察合台军团；立绘留空

        { generalId: 'gen_mamai', cityId: 'city_salai', generalName: '马麦', portrait: '/assets/CENTRAL_ASIA/gen_mamai.webp', eliteName: '金帐怯薛铁骑', eliteTier: 2 },   // 🔴 [2026-11-23 主人令] 原「拔都怯薛骑」把金帐开国大汗拔都的人名写进番号，按核定表回退「金帐怯薛铁骑」

        { generalId: 'gen_astrakhan_khan', cityId: 'city_salai', generalName: '阿斯特拉', portrait: '/assets/CENTRAL_ASIA/gen_astrakhan_khan.webp', eliteName: '萨莱骑兵', eliteTier: 4 },

        // 🔴 [2026-10-20 经典战规则] 那海＝金帐权臣、实际统治者（1278 德鲁斯塔尔围攻伊瓦伊洛）→ 萨莱·金帐；名将；封建×中亚＝封建时代河中军团；立绘留空

        { generalId: 'jinzhang_nogai', cityId: 'city_salai', generalName: '那海', portrait: '/assets/CENTRAL_ASIA/jinzhang_nogai.webp', eliteName: '金帐怯薛铁骑', eliteTier: 2 },   // 🔴 [2026-11-23 主人令] 原「拔都怯薛骑」把金帐开国大汗拔都的人名写进番号，按核定表回退「金帐怯薛铁骑」（拔都、马麦、那海同号）

        { generalId: 'jinzhang_tokhtamysh', factionId: 'jinzhang', cityId: 'city_salai', generalName: '脱脱迷失汗', portrait: '/assets/CENTRAL_ASIA/jinzhang_tokhtamysh.webp', eliteName: '白帐斡儿朵', eliteTier: 3 },
        { generalId: 'jinzhang_urus', factionId: 'jinzhang', cityId: 'city_salai', generalName: '兀鲁思汗', portrait: '/assets/CENTRAL_ASIA/jinzhang_urus.webp', eliteName: '萨莱骑兵', eliteTier: 4 },
    
        { generalId: 'jinzhang_gen_658', factionId: 'jinzhang', cityId: 'city_salai', generalName: '别吉奇', portrait: '/assets/CENTRAL_ASIA/jinzhang_gen_658.webp', eliteName: '金帐征战锐卒', eliteTier: 4 },
    ],

    baojiaer: [
        // 🔴 [2026-11-11 GG第五轮·补空势力史实武将] 加卜杜拉·切尔比尔（约1165–1225，伏尔加保加尔君主；1223 年萨马拉河湾设伏击败哲别、速不台军）
        { generalId: 'baojiaer_chelbir', factionId: 'baojiaer', cityId: 'city_kashan', generalName: '切尔比尔', portrait: '/assets/CUMAN/baojiaer_chelbir.webp', eliteName: '伏尔加保加骑', eliteTier: 3 },

        { generalId: 'gen_ulugh_muhammad', factionId: 'jinzhang', cityId: 'city_kashan', generalName: '兀鲁黑', portrait: '/assets/CENTRAL_ASIA/gen_ulugh_muhammad.webp', eliteName: '喀山王庭骑兵', eliteTier: 4 },

    ],

    baizanting: [
        // 🔴 [2026-11-11 GG第五轮·补二级军团史实武将] 尼基弗鲁斯·乌拉诺斯（约950–1010，拜占庭西方家内军统帅；997 年督师希腊军区于斯佩尔依奥斯河夜袭大破保加利亚沙皇撒慕尔）
        { generalId: 'baizanting_ouranos', factionId: 'baizanting', cityId: 'city_thebes', generalName: '乌拉诺斯', portrait: '/assets/BYZANTINE/baizanting_ouranos.webp', eliteName: '爱琴军区精骑', eliteTier: 3 },
        // 🔴 [2026-11-09 主人令「先确立这些军团该存在吗，然后给存在的军团补武将，没有的话就新建武将」]
        //    纳尔塞斯（约 478–573，东罗马统帅；552 塔吉那大破托提拉、553 拉克塔里乌斯山灭东哥特、554 卡西利努姆歼法兰克—阿勒曼尼军，此后坐镇罗马治理意大利）｜势力 拜占庭｜据点 罗马（ROMA）｜名将｜精锐「东罗马甲骑」T3｜立绘留空
        { generalId: 'bfe_narses', factionId: 'baizanting', cityId: 'city_luoma', generalName: '纳尔塞斯', portrait: '/assets/BYZANTINE/bfe_narses.webp', eliteName: '拉文纳具装骑', eliteTier: 2 },
    { generalId: 'baizanting_peiteluonasi', factionId: 'baizanting', cityId: 'city_heersongniesi', generalName: '佩特罗纳斯', portrait: '/assets/BYZANTINE/baizanting_peiteluonasi.webp', eliteName: '克里米亚轻骑', eliteTier: 3 },   // 🔴 [2026-11-01 空据点补将] 约833 首任赫尔松军区将军（strategos）
        // 🔴 [2026-10-25 补B] 巴列奥略（1409–1465，摩里亚专制君；君士坦丁十一世之弟，守摩里亚）｜势力 拜占庭｜据点 斯巴达（SPARTANS 文化，摩里亚）｜普将｜精锐「摩里亚守军」T4｜立绘留空
        // 🔴 [2026-10-25 补B] 阿波卡夫（10 世纪末拜占庭摩里亚军区长官；997 年保加利亚沙皇撒慕尔南侵时坐镇斯巴达组织防务）｜势力 拜占庭｜据点 斯巴达（SPARTANS 文化，拉科尼亚）｜普将｜精锐「拉科尼亚守军」T4｜立绘留空
        { generalId: 'bfe_apokaukos', factionId: 'baizanting', cityId: 'city_sparta', generalName: '阿波卡夫', portrait: '/assets/BYZANTINE/bfe_apokaukos.webp', eliteName: '拉科尼亚重步', eliteTier: 4 },
        // 🔴 [2026-10-25 补B] 乔治·马尼亚克（？–1043，拜占庭名将；1038–1040 西西里远征军最高统帅，罗梅塔与特罗伊纳大破阿拉伯军、收复墨西拿与叙拉古等十三城）｜势力 拜占庭｜据点 锡拉库萨（SICILIANS 文化）｜普将（存疑）｜精锐「西西里远征」T4｜立绘留空
        { generalId: 'bfe_maniakes', factionId: 'baizanting', cityId: 'city_syracuse', generalName: '马尼亚克', portrait: '/assets/BYZANTINE/bfe_maniakes.webp', eliteName: '锡拉库萨重骑', eliteTier: 3 },
        // 🔴 [2026-10-25 补B] 阿加利阿诺斯·孔托斯克莱斯（？–727，拜占庭希腊军区统帅；726–727 联合爱琴海水手起义、率舰队北上进攻君士坦丁堡）｜势力 拜占庭｜据点 底比斯（GREECE 文化，希腊军区首府）｜普将（实败）｜精锐「希腊军区兵」T4｜立绘留空
        // 🔴 [2026-10-25 补B] 维塔利安（？–520，东罗马色雷斯联邦军统帅；513–515 三次率色雷斯军进逼君士坦丁堡）｜势力 拜占庭｜据点 普罗夫迪夫（THRACIAN 文化，色雷斯）｜普将（实败）｜精锐「色雷斯军」T4｜立绘留空
        { generalId: 'bfe_vitalian', factionId: 'baizanting', cityId: 'city_plovdiv', generalName: '维塔利安', portrait: '/assets/BYZANTINE/bfe_vitalian.webp', eliteName: '色雷斯哥特骑', eliteTier: 4 },
        // 🔴 [2026-10-25 补B] 阿历克塞·布拉纳斯（？–1187，阿德里安堡将门；1185 莫西诺波利斯全歼诺曼西西里军）｜势力 拜占庭｜据点 普罗夫迪夫（THRACIAN 文化）｜普将｜精锐「色雷斯骑兵」T4｜立绘留空
        // 🔴 [2026-10-25 补B] 尼基弗鲁斯（912–969，拜占庭名将；961 收复克里特、965 奇里乞亚、969 安条克；卡帕多西亚家族）｜势力 拜占庭｜据点 伊科尼乌姆（TURKS 文化，安纳托利亚军区）｜名将｜精锐「拜占庭铁甲」T1｜立绘留空｜经典战待补
        { generalId: 'baizanting_nikephoros_phokas', factionId: 'baizanting', cityId: 'city_yikeniwumu', generalName: '尼基弗鲁斯二世', portrait: '/assets/BYZANTINE/baizanting_nikephoros_phokas.webp', eliteName: '拜占庭铁甲', eliteTier: 2 },
        // 🔴 [2026-10-25 补B] 君士坦丁十一世（1405–1453，摩里亚专制君、末代拜占庭皇帝）｜势力 拜占庭｜据点 斯巴达（SPARTANS 文化，摩里亚）｜普将（实败）｜精锐「摩里亚重甲」T4｜立绘留空
        // 🔴 [2026-10-25 补A] 贝利撒留（505–565，拜占庭名将；达拉 530 胜波斯、533 灭汪达尔、536 收复罗马）｜势力 拜占庭｜据点 罗马城（ROMA 文化，拉丁姆）｜名将｜精锐「拜占庭重骑」T1｜立绘留空｜经典战待补
        { generalId: 'baizanting_belisarius', factionId: 'baizanting', cityId: 'city_junshitandingbao', generalName: '贝利撒留', portrait: '/assets/BYZANTINE/baizanting_belisarius.webp', eliteName: '东罗具装骑', eliteTier: 1 },
        { generalId: 'baizanting_diaofeilusi', factionId: 'baizanting', cityId: 'city_junshitandingbao', generalName: '狄奥斐卢斯', portrait: '/assets/BYZANTINE/baizanting_diaofeilusi.webp', eliteName: '东罗具装骑', eliteTier: 1 },   // 🔴 [2026-10-25 按史] 经典战敌将；拜占庭皇帝 813-842，838 阿莫里乌姆失陷；据点君士坦丁堡（BYZANTINE）；用势力精锐铁甲圣骑

        { generalId: 'gen_basil_ii', cityId: 'city_junshitandingbao', generalName: '巴西尔二世', portrait: '/assets/BYZANTINE/gen_basil_ii.webp', eliteName: '拜占庭铁甲', eliteTier: 2 },

        // 🔴 [2026-10-20 经典战规则] 君士坦丁十一世＝拜占庭末帝（1453 君士坦丁堡陷落战死）→ 君士坦丁堡（BYZANTINE）；城堡时代拜占庭军团；立绘留空

        // 2026-10-20：尼基弗鲁斯（拜占庭皇帝 963–969）→ 君士坦丁堡；BYZANTINE×封建＝拜占庭军区军团

        // 名将双身份：阿内吉斯克鲁斯（据点武将＋剧本敌将）

        { generalId: 'bfe3_92', cityId: 'city_luxiweng', generalName: '阿内吉斯克鲁斯', portrait: '/assets/BYZANTINE/bfe3_92.webp' , eliteName: '拜占庭卫军', eliteTier: 3},

        // 🔴 [2026-10-20 经典战规则] 尼基弗鲁斯一世＝拜占庭皇帝（811 普利斯卡战役战死）→ 君士坦丁堡·拜占庭；名将；立绘留空

        { generalId: 'baizanting_nikephoros_i', cityId: 'city_junshitandingbao', generalName: '尼基弗鲁斯一世', portrait: '/assets/BYZANTINE/baizanting_nikephoros_i.webp', eliteName: '帝国近卫', eliteTier: 4 },

        // 🔴 [2026-10-20 经典战规则] 罗曼努斯一世＝拜占庭海军将领/后为皇帝（917 阿海洛战役拜占庭主帅，大败）→ 君士坦丁堡·拜占庭；名将；立绘留空

        { generalId: 'baizanting_romanosi', cityId: 'city_junshitandingbao', generalName: '罗曼努斯一世', portrait: '/assets/BYZANTINE/baizanting_romanosi.webp', eliteName: '拜占庭铁甲', eliteTier: 2 },

        // 🔴 [2026-10-20 经典战规则] 伊萨克二世·安格洛斯＝拜占庭皇帝（1190 特里亚夫纳被保加利亚阿森一世击败）→ 君士坦丁堡·拜占庭；普将；立绘留空

        // 🔴 [2026-10-20 经典战规则] 阿莱克修斯五世＝拜占庭末帝（1204 君士坦丁堡被十字军攻陷）→ 君士坦丁堡·拜占庭；普将；立绘留空

        { generalId: 'bfe_vahan', factionId: 'baizanting', cityId: 'city_junshitandingbao', generalName: '瓦汉', portrait: '/assets/BYZANTINE/bfe_vahan.webp', eliteName: '东罗马甲骑', eliteTier: 3 },
        { generalId: 'bfe_leo_phokas', factionId: 'baizanting', cityId: 'city_junshitandingbao', generalName: '利奥福卡斯', portrait: '/assets/BYZANTINE/bfe_leo_phokas.webp', eliteName: '帝国近卫', eliteTier: 4 },

        { generalId: 'bfe_agallianos', factionId: 'baizanting', cityId: 'city_yadian', generalName: '阿加利诺斯', portrait: '/assets/BYZANTINE/bfe_agallianos.webp', eliteName: '阿提卡矛兵', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 hellas_theme 块
        { generalId: 'bfe_isaac_komnenos', factionId: 'baizanting', cityId: 'city_junshitandingbao', generalName: '伊萨克', portrait: '/assets/BYZANTINE/bfe_isaac_komnenos.webp', eliteName: '塔格马塔', eliteTier: 3 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 byzantium_late 块
        { generalId: 'baizanting_isaac_ii', factionId: 'baizanting', cityId: 'city_junshitandingbao', generalName: '伊萨克二世', portrait: '/assets/BYZANTINE/baizanting_isaac_ii.webp', eliteName: '塔格马塔', eliteTier: 3 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 byzantium_late 块
        { generalId: 'baizanting_likaliao', factionId: 'baizanting', cityId: 'city_kalisituosi', generalName: '利卡里奥', portrait: '/assets/BYZANTINE/baizanting_likaliao.webp', eliteName: '卡里斯托步兵', eliteTier: 4 },   // 🔴 [2026-11-01 补将·移将] 1276/7 收复卡里斯托斯并据守至 1296，受封优卑亚（J. Miller《The Latins in the Levant》p.302）｜卡里斯托斯＝希腊据点、将属拜占庭→② 移回势力起源地君士坦丁堡（同文化，513km） ｜🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 byzantium_late 块
        { generalId: 'gen_constantine_xi', factionId: 'baizanting', cityId: 'city_junshitandingbao', generalName: '君士坦丁十一世', portrait: '/assets/BYZANTINE/gen_constantine_xi.webp', eliteName: '帝国近卫', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 byzantium_late 块
        { generalId: 'baizanting_thomas', factionId: 'baizanting', cityId: 'city_sparta', generalName: '巴列奥略', portrait: '/assets/BYZANTINE/baizanting_thomas.webp', eliteName: '摩里亚守军', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 byzantium_late 块
        { generalId: 'bfe_alexios_branas', factionId: 'baizanting', cityId: 'city_plovdiv', generalName: '布拉纳斯', portrait: '/assets/BYZANTINE/bfe_alexios_branas.webp', eliteName: '色雷斯骑兵', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 byzantium_late 块
        { generalId: 'bitiniya_diaoduoer', factionId: 'baizanting', cityId: 'city_nixiya', generalName: '狄奥多尔', portrait: '/assets/BYZANTINE/bitiniya_diaoduoer.webp', eliteName: '塔格马塔', eliteTier: 3 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 byzantium_late 块
        { generalId: 'bfe_andronikos_komnenos', factionId: 'baizanting', cityId: 'city_junshitandingbao', generalName: '科穆宁', portrait: '/assets/BYZANTINE/bfe_andronikos_komnenos.webp', eliteName: '塔格马塔', eliteTier: 3 },   // 🔴 [2026-10-25 按史] 经典战敌将；拜占庭将领、后为皇帝（1183-1185）；1152 围马米斯特拉败退；据点君士坦丁堡（BYZANTINE）；用势力精锐铁甲圣骑 ｜🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 byzantium_late 块
        { generalId: 'baizanting_alexios_v', factionId: 'baizanting', cityId: 'city_junshitandingbao', generalName: '阿莱克修斯五世', portrait: '/assets/BYZANTINE/baizanting_alexios_v.webp', eliteName: '塔格马塔', eliteTier: 3 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 byzantium_late 块
    
        { generalId: 'baizanting_gen_36', factionId: 'baizanting', cityId: 'city_junshitandingbao', generalName: '曼努埃尔一世', portrait: '/assets/BYZANTINE/baizanting_gen_36.webp', eliteName: '拜占中军精骑', eliteTier: 3 },
        { generalId: 'baizanting_gen_392', factionId: 'baizanting', cityId: 'city_junshitandingbao', generalName: '阿斯帕尔', portrait: '/assets/BYZANTINE/baizanting_gen_392.webp', eliteName: '拜占征战锐卒', eliteTier: 4 },
        { generalId: 'baizanting_gen_514', factionId: 'baizanting', cityId: 'city_junshitandingbao', generalName: '利奥五世', portrait: '/assets/BYZANTINE/baizanting_gen_514.webp', eliteName: '帝国近卫军团', eliteTier: 2 },
        { generalId: 'baizanting_gen_591', factionId: 'baizanting', cityId: 'city_ani', generalName: '帕库里亚诺斯', portrait: '/assets/BYZANTINE/baizanting_gen_591.webp', eliteName: '拜占中军精骑', eliteTier: 3 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「格雷戈里·帕库里亚诺斯」
        { generalId: 'baizanting_gen_593', factionId: 'baizanting', cityId: 'city_junshitandingbao', generalName: '曼努埃尔科穆宁', portrait: '/assets/BYZANTINE/baizanting_gen_593.webp', eliteName: '拜占征战锐卒', eliteTier: 4 },
        { generalId: 'baizanting_gen_594', factionId: 'baizanting', cityId: 'city_junshitandingbao', generalName: '罗曼努斯四世', portrait: '/assets/BYZANTINE/baizanting_gen_594.webp', eliteName: '拜占征战锐卒', eliteTier: 4 },
        { generalId: 'baizanting_shouling', factionId: 'baizanting', cityId: 'city_junshitandingbao', generalName: '拜占庭武将', portrait: '/assets/BYZANTINE/baizanting_shouling.webp', eliteName: '拜占卫戍锐卒', eliteTier: 4 },   // 原写「雷焦守将」
        { generalId: 'baizanting_alexios_i', factionId: 'baizanting', cityId: 'city_junshitandingbao', generalName: '阿莱克修斯一世', portrait: '/assets/BYZANTINE/baizanting_alexios_i.webp', eliteName: '阿孔托普利骑兵', eliteTier: 3 },   // 🔴 [2026-12-27 主人令「没有添加的武将，请添加」] 1107至1108年围困博希蒙德于底拉西乌姆，逼其签《德沃尔条约》称臣；1091年列瓦尼翁大破佩切涅格人｜《阿莱克修斯传》
    ],

    bosi_puluosi: [

        { generalId: 'bosi_puluosi_liukong', cityId: 'city_pantika', generalName: '琉孔一世', portrait: '/assets/BYZANTINE/bosi_puluosi_liukong.webp', eliteName: '博斯步兵', eliteTier: 4 },
        { generalId: 'gen_aspurgus', factionId: 'bosi_puluosi', cityId: 'city_pantika', generalName: '阿斯普尔', portrait: '/assets/BYZANTINE/gen_aspurgus.webp', eliteName: '博斯步兵', eliteTier: 4 },

    
        { generalId: 'bfe_cb_bendou_d_1', factionId: 'bosi_puluosi', cityId: 'city_amaxiya', generalName: '法尔纳克二世', portrait: '/assets/BYZANTINE/bfe_cb_bendou_d_1.webp', eliteName: '博斯征战锐卒', eliteTier: 4 },
    ],

    kelimiya: [

        { generalId: 'gen_caffa_consul', cityId: 'city_kafa', generalName: '斯夸尔', portrait: '/assets/LATIN/kelimiya_aobeituosikuaer.webp', eliteName: '热那亚弩卫', eliteTier: 4 },
        { generalId: 'gen_andrea_doria', factionId: 'kelimiya', cityId: 'city_genoa', generalName: '安德烈亚多里亚', portrait: '/assets/LATIN/liguliya_andelieya.webp', eliteName: '热那亚桨手', eliteTier: 3 },

        { generalId: 'kelimiya_embriaco', factionId: 'kelimiya', cityId: 'city_genoa', generalName: '古列尔莫', portrait: '/assets/LATIN/kelimiya_embriaco.webp', eliteName: '热那亚弩手', eliteTier: 3 },
    ],

    litaowan: [
    { generalId: 'litaowan_dashenkeweiqi', factionId: 'litaowan', cityId: 'city_cherkasy', generalName: '达什克维奇', portrait: '/assets/LITHUANIANS/litaowan_dashenkeweiqi.webp', eliteName: '切尔卡瑟刀骑', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 16 世纪 10—30 年代切尔卡瑟地方长官
        // 🔴 [2026-10-25 补B] 康斯坦丁·奥斯特罗格斯基（1460–1530，立陶宛名将；1514 奥尔沙大胜莫斯科）｜势力 立陶宛｜据点 维尔纽斯（LITHUANIANS 文化）｜名将｜精锐「立陶宛重骑」T1｜立绘留空｜经典战待补
        { generalId: 'litaowan_ostrogski', factionId: 'litaowan', cityId: 'city_weierniwusi', generalName: '奥斯特罗格斯基', portrait: '/assets/LITHUANIANS/litaowan_ostrogski.webp', eliteName: '立陶宛骠骑', eliteTier: 2 },

        { generalId: 'gen_gediminas', cityId: 'city_weierniwusi', generalName: '格迪米纳斯', portrait: '/assets/LITHUANIANS/gen_gediminas.webp', eliteName: '立陶宛骑兵', eliteTier: 4 },

        // 2026-10-20：雅盖沃（立陶宛大公、波兰国王，约 1351–1434）→ 维尔纽斯；LITHUANIANS×城堡＝立陶宛大公国军团

        { generalId: 'gen_jogaila', cityId: 'city_kelakefu', generalName: '雅盖沃', portrait: '/assets/LITHUANIANS/gen_jogaila.webp' , eliteName: '维尔纽斯铁骑', eliteTier: 1},

        { generalId: 'gen_gastold', factionId: 'litaowan', cityId: 'city_brest', generalName: '加斯托尔德', portrait: '/assets/LITHUANIANS/gen_gastold.webp', eliteName: '立陶宛骑兵', eliteTier: 4 },

        { generalId: 'gen_vytautas_great', factionId: 'litaowan', cityId: 'city_geluodenuo', generalName: '维陶塔斯', portrait: '/assets/LITHUANIANS/gen_vytautas_great.webp', eliteName: '立陶宛骠骑', eliteTier: 2 },

        { generalId: 'gen_algirdas', factionId: 'litaowan', cityId: 'city_weijiebusike', generalName: '阿尔吉尔达斯', portrait: '/assets/LITHUANIANS/gen_algirdas.webp', eliteName: '立陶宛骠骑', eliteTier: 2 },

        { generalId: 'gen_kestutis', factionId: 'litaowan', cityId: 'city_kawunas', generalName: '科斯图提斯', portrait: '/assets/LITHUANIANS/gen_kestutis.webp', eliteName: '立陶宛骠骑', eliteTier: 2 },

    ],

    bolan: [

    { generalId: 'bolan_aoboerqike', factionId: 'bolan', cityId: 'city_liweifu', generalName: '奥波尔奇克', portrait: '/assets/POLES/bolan_aoboerqike.webp', eliteName: '鲁塞尼亚骑兵', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 1372—1378 红鲁塞尼亚总督，驻利沃夫
    { generalId: 'bolan_henryk_ii', factionId: 'bolan', cityId: 'city_poznan', generalName: '亨里克二世', portrait: '/assets/POLES/bolan_henryk_ii.webp', eliteName: '西里西亚骑士', eliteTier: 3 },   // 西里西亚公爵，1241年莱格尼察战死（《波兰编年史》）
        { generalId: 'gen_casimir_iv', factionId: 'bolan', cityId: 'city_kelakefu', generalName: '卡西米尔', portrait: '/assets/POLES/gen_casimir_iv.webp', eliteName: '波兰鹰卫', eliteTier: 4 },

        { generalId: 'gen_przemysl_ii', factionId: 'bolan', cityId: 'city_poznan', generalName: '普热梅斯', portrait: '/assets/POLES/gen_przemysl_ii.webp', eliteName: '波兰鹰卫', eliteTier: 4 },

        { generalId: 'gen_jadwiga', factionId: 'bolan', cityId: 'city_kelakefu', generalName: '雅德维加', portrait: '/assets/POLES/gen_jadwiga.webp', eliteName: '波兰鹰卫', eliteTier: 4 },

        { generalId: 'gen_casimir_great', factionId: 'bolan', cityId: 'city_kelakefu', generalName: '卡齐米日', portrait: '/assets/POLES/gen_casimir_great.webp', eliteName: '波兰鹰卫', eliteTier: 4 },

        { generalId: 'bolan_zawisza', factionId: 'bolan', cityId: 'city_kelakefu', generalName: '黑衣扎维沙', portrait: '/assets/POLES/bolan_zawisza.webp', eliteName: '波兰骠骑', eliteTier: 3 },
        { generalId: 'bolan_maria', factionId: 'bolan', cityId: 'city_kelakefu', generalName: '玛丽亚', portrait: '/assets/POLES/bolan_maria.webp', eliteName: '安茹卫队', eliteTier: 4 },

    
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「马尔钦·卡利诺夫斯基」
        { generalId: 'bolan_gen_696', factionId: 'bolan', cityId: 'city_liweifu', generalName: '扬塔尔诺夫斯基', portrait: '/assets/POLES/bolan_gen_696.webp', eliteName: '奥伯廷翼骑兵', eliteTier: 1 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「费利克斯·卡齐米日·波托茨基」
    ],

    // ── 2026-08-04 新增：普热梅斯二世（波兹南公爵/大波兰公/波兰国王）──

    baojian_qishi: [
        { generalId: 'baojian_herman', factionId: 'baojian_qishi', cityId: 'city_liga', generalName: '赫尔曼', portrait: '/assets/GERMANIC/baojian_herman.webp', eliteName: '里加宝剑骑士', eliteTier: 3 },   // 🔴 [2026-10-25 按史] 经典战敌将；多尔帕特主教 1224-1248，1242 楚德湖之役统条顿/利沃尼亚军；据点里加（GERMANIC）；用势力精锐里加宝剑

        { generalId: 'gen_albert_riga', cityId: 'city_liga', generalName: '布克斯赫夫登', portrait: '/assets/GERMANIC/gen_albert_riga.webp', eliteName: '宝剑团卫', eliteTier: 4 },
        { generalId: 'gen_prettenberg', factionId: 'baojian_qishi', cityId: 'city_talin', generalName: '普雷特贝格', portrait: '/assets/GERMANIC/gen_prettenberg.webp', eliteName: '宝剑团卫', eliteTier: 4 },

    ],

    teweier_gongguo: { generalId: 'gen_mikhail_tver', cityId: 'city_teweier', generalName: '米哈伊尔', portrait: '/assets/SLAVIC/teweier_gongguo_mihayier.webp', eliteName: '特维尔公卫', eliteTier: 4 },

    suzidaer: [

        { generalId: 'gen_dmitry_suzdal', cityId: 'city_xianuofugeerdede', generalName: '康斯坦丁诺', portrait: '/assets/SLAVIC/suzidaer_kangsitandingnuo.webp', eliteName: '白石劲卫', eliteTier: 4 },
        { generalId: 'gen_andrey_bogolyub', factionId: 'suzidaer', cityId: 'city_fulajimier', generalName: '安德烈', portrait: '/assets/SLAVIC/fulajimier_gongguo_andelie.webp', eliteName: '白石劲卫', eliteTier: 4 },
        { generalId: 'suzidaer_yuri_ii', factionId: 'suzidaer', cityId: 'city_fulajimier', generalName: '尤里二世', portrait: '/assets/SLAVIC/suzidaer_yuri_ii.webp', eliteName: '苏兹达尔重骑', eliteTier: 3 },   // 弗拉基米尔苏兹达尔大公，1238年锡季河战死（《拉夫连季编年史》）

    ],

    gesake: [
    { generalId: 'gesake_bulawen', factionId: 'gesake', cityId: 'city_chalijin', generalName: '布拉温', portrait: '/assets/CUMAN/gesake_bulawen.webp', eliteName: '顿河哥萨克', eliteTier: 3 },   // 🔴 [2026-11-01 空据点补将] 1708 顿河哥萨克首领据察里津
        // 🔴 [2026-10-25 补B] 赫梅利尼茨基（1595–1657，哥萨克名将；1648 黄水、科尔逊大胜波兰）｜势力 哥萨克｜据点 谢缅杰尔（CUMAN 文化，钦察草原）｜名将｜精锐「哥萨克骑兵」T1｜立绘留空｜经典战待补
        { generalId: 'gesake_khmelnytsky', factionId: 'gesake', cityId: 'city_zhapoluore', generalName: '赫梅利尼茨基', portrait: '/assets/CUMAN/gesake_khmelnytsky.webp', eliteName: '塞契登记骑', eliteTier: 1 },

        { generalId: 'gen_vyshnevetsky', factionId: 'gesake', cityId: 'city_zhapoluore', generalName: '拜达', portrait: '/assets/CUMAN/qiekase_weishenniao.webp', eliteName: '扎波罗热营卫', eliteTier: 4 },

        { generalId: 'gen_mikhail_tatarinov', factionId: 'gesake', cityId: 'city_weishen', generalName: '塔塔里诺夫', portrait: '/assets/CUMAN/dunhe_tatalinuofu.webp', eliteName: '扎波罗热营卫', eliteTier: 4 },

    
        { generalId: 'gesake_gen_139', factionId: 'gesake', cityId: 'city_cherkasy', generalName: '伊万博贡', portrait: '/assets/CUMAN/gesake_gen_139.webp', eliteName: '哥萨中军精骑', eliteTier: 3 },
    ],

    moerdaweiya: [
        { generalId: 'gen_stephen_great', eliteName: '摩尔达维亚骑', eliteTier: 2, cityId: 'city_suceava', generalName: '斯蒂芬大帝', portrait: '/assets/SLAVIC/moerdaweiya_sidifendadi.webp' },
        { generalId: 'moerdaweiya_ioan', factionId: 'moerdaweiya', cityId: 'city_yaxi', generalName: '约安三世', portrait: '/assets/SLAVIC/moerdaweiya_ioan.webp', eliteName: '摩尔达维亚骑', eliteTier: 2 },   // 🔴 [2026-12-24 晋级赛补第五将] 1574年吉利什泰大胜
    { generalId: 'moerdaweiya_lepushenneiyanu', factionId: 'moerdaweiya', cityId: 'city_yaxi', generalName: '勒普什内亚努', portrait: '/assets/SLAVIC/moerdaweiya_lepushenneiyanu.webp', eliteName: '摩尔多瓦步兵', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 1565 迁都雅西，驻此理政
    { generalId: 'moerdaweiya_lupu', factionId: 'moerdaweiya', cityId: 'city_yaxi', generalName: '卢普', portrait: '/assets/SLAVIC/moerdaweiya_lupu.webp', eliteName: '雅西守备', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 1634—1653 摩尔达维亚大公，以雅西为都
    
        { generalId: 'moerdaweiya_gen_695', factionId: 'moerdaweiya', cityId: 'city_suceava', generalName: '彼得鲁拉雷什', portrait: '/assets/SLAVIC/moerdaweiya_gen_695.webp', eliteName: '摩尔征战锐卒', eliteTier: 4 },
    ],
    walajiyia: [

        { generalId: 'gen_vlad_impaler', cityId: 'city_teergewishite', generalName: '弗拉德三世', portrait: '/assets/SLAVIC/walajiyia_fuladesanshi.webp', eliteName: '瓦拉几亚长枪', eliteTier: 1 },
        { generalId: 'mengtainiya_radu_iii', factionId: 'walajiyia', cityId: 'city_bucharest', generalName: '拉杜三世', portrait: '/assets/SLAVIC/mengtainiya_radu_iii.webp', eliteName: '瓦拉几龙卫', eliteTier: 4 },

        { generalId: 'gen_basarab_i', factionId: 'walajiyia', cityId: 'city_agesi', generalName: '巴萨拉布', portrait: '/assets/SLAVIC/gen_basarab_i.webp', eliteName: '瓦拉几亚长枪', eliteTier: 1 },

    ],

    tiaodun_qishi: [
        { generalId: 'gen_ulrich_jungingen', cityId: 'city_kenisibao', generalName: '容金根', portrait: '/assets/GERMANIC/tiaodun_qishi_wuerlixi.webp', eliteName: '条顿团卫', eliteTier: 4 },
        { generalId: 'bfe_kniprode', factionId: 'tiaodun_qishi', cityId: 'city_kenisibao', generalName: '克尼普罗德', portrait: '/assets/GERMANIC/bfe_kniprode.webp', eliteName: '条顿骑士', eliteTier: 1 },
    ],

    xierhe: [
        { generalId: 'xierhe_saerjue', factionId: 'seljuq', cityId: 'city_qihe', generalName: '塞尔柱', portrait: '/assets/CENTRAL_ASIA/xierhe_saerjue.webp', eliteName: '哲德乌古斯骑', eliteTier: 4 },
        { generalId: 'xianhai_shamalike', factionId: 'xierhe', cityId: 'city_yangjigan', generalName: '沙马利克', portrait: '/assets/CENTRAL_ASIA/xianhai_shamalike.webp', eliteName: '养吉干乌古骑', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 xianhai 块
        { generalId: 'wuhu_dukake', factionId: 'xierhe', cityId: 'city_zhande', generalName: '都卡克', portrait: '/assets/CENTRAL_ASIA/wuhu_dukake.webp', eliteName: '乌护骑兵', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 wuhu 块
    ],

    // ── 2026-08-04 新增：多涅茨（哈尔科夫团上校，抗鞑靼、扩建团境）──

    // ── 2026-08-04 新增：萨布罗夫（沃罗涅日首任督军，主持建堡）──

    peilieya_gongguo: { generalId: 'gen_vladimir_monomakh', cityId: 'city_peilieyasilafu', generalName: '莫诺马赫', portrait: '/assets/SLAVIC/peilieya_gongguo_monuomahe.webp', eliteName: '佩列王公骑', eliteTier: 1 },

    qin: [
        { generalId: 'qin_ganmao', factionId: 'qin', cityId: 'city_hanguguan', generalName: '甘茂', portrait: '/assets/CENTRAL/qin_ganmao.webp', eliteName: '秦关中甲士', eliteTier: 3 },
        { generalId: 'qin_weizhang', factionId: 'qin', cityId: 'city_wuguan', generalName: '魏章', portrait: '/assets/CENTRAL/qin_weizhang_v2.webp', eliteName: '秦丹阳锐甲卒', eliteTier: 2 },
        { generalId: 'qin_wujiang', factionId: 'qin', cityId: 'city_shayuan', generalName: '秦国武将', portrait: '/assets/CENTRAL/qin_wujiang.webp', eliteName: '秦国甲士', eliteTier: 4 },
        { generalId: 'qin_zipu', factionId: 'qin', cityId: 'city_weinan', generalName: '子蒲', portrait: '/assets/CENTRAL/qin_zipu_v2.webp', eliteName: '秦国甲士', eliteTier: 4 },   // 春秋补录
        // 🔴 [2026-11-13 编年史第二段补将] 齐人入秦，庄襄王二年（前248）攻赵定太原，三年河外为魏无忌所败；始皇七年（前240）卒（《史记·秦始皇本纪》《蒙恬列传》）
        { generalId: 'qin_mengao', factionId: 'qin', cityId: 'city_changan', generalName: '蒙骜', portrait: '/assets/CENTRAL/qin_mengao.webp', eliteName: '秦关中甲士', eliteTier: 3 },
        { generalId: 'qin_renxiao', factionId: 'qin', cityId: 'city_panyu', generalName: '任嚣', portrait: '/assets/CENTRAL/qin_renxiao.webp', eliteName: '岭南戍卒', eliteTier: 3 },   // 秦南海尉，前214平岭南主帅（《史记·南越列传》）
        // 🔴 [2026-11-13 编年史第二段补将]
        { generalId: 'qin_jiu', factionId: 'qin', cityId: 'city_changan', generalName: '将军摎', portrait: '/assets/CENTRAL/qin_jiu.webp', eliteName: '秦军甲士', eliteTier: 3 },   // 秦昭王五十一年（前256）将军摎攻西周，西周君献邑三十六（《史记·秦本纪》《周本纪》）
        { generalId: 'qin_teng', factionId: 'qin', cityId: 'city_huojia', generalName: '内史腾', portrait: '/assets/CENTRAL/qin_teng.webp', eliteName: '秦军甲士', eliteTier: 3 },   // 始皇十六年受韩南阳（河内获嘉一带，非宛城），十七年以内史自河北南下攻韩，得韩王安（《史记·秦始皇本纪》《括地志》）
        { generalId: 'qin_wangben', factionId: 'qin', cityId: 'city_changan', generalName: '王贲', portrait: '/assets/CENTRAL/qin_wangben.webp', eliteName: '秦锐士', eliteTier: 1 },   // 王翦之子；始皇二十二年攻魏，引河沟灌大梁（《史记·秦始皇本纪》）
        { generalId: 'qin_huigong', factionId: 'qin', cityId: 'city_changan', generalName: '秦惠公', portrait: '/assets/CENTRAL/qin_huigong_v2.webp', eliteName: '秦关中甲士', eliteTier: 3 },
        { generalId: 'qin_hengyi', factionId: 'qin', cityId: 'city_changan', generalName: '桓齮', portrait: '/assets/CENTRAL/qin_hengyi.webp', eliteName: '咸阳锐甲铁骑', eliteTier: 2 },   // 🔴 [2026-10-25 按史] 经典战敌将；秦将，前233 肥下败走桓齮；据点长安（CENTRAL，秦本部同文化）；用势力精锐铁鹰锐士

        { generalId: 'qin_simacuo', cityId: 'city_changan', generalName: '司马错', portrait: '/assets/CENTRAL/qin_simacuo_v2.webp', eliteName: '少梁灭蜀锐师', eliteTier: 2 },

        // 🔴 [2026-10-20 主人令「放到离他事发地最近的相同建筑风格文化的据点」「所有武将都这么处理，不要擅自添加据点」] 事发地＝助光武夹击隗嚣陇右战 → 最近同风格据点天水

        { generalId: 'bfe_niu_han', factionId: 'donghan', cityId: 'city_tianshui', generalName: '牛邯', portrait: '/assets/CENTRAL/bfe_niu_han.webp' , eliteName: '陇西戍兵', eliteTier: 4},

        { generalId: 'wazhai_zhanghan', factionId: 'qin', cityId: 'city_changan', generalName: '章邯', portrait: '/assets/CENTRAL/wazhai_zhanghan.webp', eliteName: '骊山刑徒', eliteTier: 2 },

        { generalId: 'ruo_wangjian', factionId: 'qin', cityId: 'city_changan', generalName: '王翦', portrait: '/assets/CENTRAL/ruo_wangjian.webp', eliteName: '秦锐士', eliteTier: 1 },

        { generalId: 'yangshao_zhoubo', factionId: 'han_d', cityId: 'city_changan', generalName: '周勃', portrait: '/assets/CENTRAL/yangshao_zhoubo.webp', eliteName: '北军五校', eliteTier: 2 },

        { generalId: 'xin_baiqi', cityId: 'city_changan', generalName: '白起', portrait: '/assets/CENTRAL/xin_baiqi.webp', factionId: 'qin' , eliteName: '铁鹰锐士', eliteTier: 0 },

        { generalId: 'qin_weisili', factionId: 'qin', cityId: 'city_hanguguan', generalName: '尉斯离', portrait: '/assets/CENTRAL/qin_weisili.webp', eliteName: '秦关中甲士', eliteTier: 3 },   // 前284 五国伐齐，秦将尉斯离率军东出会师济西（《史记·乐毅列传》《秦本纪》）

        { generalId: 'shangzhou_shangyang', factionId: 'qin', cityId: 'city_shangluo', generalName: '商鞅', portrait: '/assets/CENTRAL/shangzhou_shangyang.webp', eliteName: '秦国甲士', eliteTier: 4 },

        { generalId: 'baiyang_mengtian', factionId: 'qin', cityId: 'city_fushi', generalName: '蒙恬', portrait: '/assets/CENTRAL/baiyang_mengtian.webp', eliteName: '九原长城铁骑', eliteTier: 2 },   // 🔴 [2026-10-24 主人核定] 蒙恬＝秦上郡守将，长年驻节上郡肤施（统三十万北击匈奴、筑长城直道）→ 迁肤施；军团随中原文化自动取。🔴 [2026-11-02 主人令] 精锐改「长城军」（原「秦北军」T2 与旧精锐表的 T3 打架，本次统一为 T3；旧表 GENERAL_ELITE_LEGIONS 已于 2026-11-07 随远征番号一并删除）

        { generalId: 'chile_hulvjin', factionId: 'gaoqi_d', cityId: 'city_taiyuan', generalName: '斛律金', portrait: '/assets/WEI/chile_hulvjin.webp', eliteName: '高齐骑兵', eliteTier: 4 },

        { generalId: 'qin_wangling', factionId: 'qin', cityId: 'city_changan', generalName: '秦王陵', portrait: '/assets/CENTRAL/qin_wangling.webp', eliteName: '秦国甲士', eliteTier: 4 },   // [2026-11-18 编年史补将] 秦五大夫王陵，前259年围邯郸无功（加秦字防与汉王陵混名）
        { generalId: 'qin_lvbuwei', factionId: 'qin', cityId: 'city_changan', generalName: '吕不韦', portrait: '/assets/CENTRAL/qin_lvbuwei.webp', eliteName: '秦国甲士', eliteTier: 4 },   // [2026-11-18 编年史补将] 秦相邦，前241年五国攻秦至蕞时坐镇咸阳督军
        { generalId: 'qin_chenjun_shoucheng', factionId: 'qin', cityId: 'city_huaiyang', generalName: '秦国武将', portrait: '/assets/CENTRAL/qin_chenjun_shoucheng.webp', eliteName: '秦国甲士', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前209年陈涉克陈时战死之陈守丞；原写「陈郡守丞」
    ],

    yong_zhanghan: [
        { generalId: 'bfe_zhangping', factionId: 'yong_zhanghan', cityId: 'city_changan', generalName: '章平', portrait: '/assets/CENTRAL/bfe_zhangping.webp', eliteName: '好畤守军', eliteTier: 4 }, // 《史记·曹相国世家》载章平军战于好畤南。
    ],

    tang: [
        { generalId: 'tiele_qibiheli', factionId: 'tang', cityId: 'city_wuwei', generalName: '契苾何力', portrait: '/assets/CENTRAL/tiele_qibiheli.webp', eliteName: '契苾铁勒骁骑', eliteTier: 2  },   // 按史：铁勒契苾部酋长，自选骁骑千余夜袭突沦川（《旧唐书·卷一〇九·契苾何力传》）
        { generalId: 'juandu_peixingjian', factionId: 'tang', cityId: 'city_yiluolucheng', generalName: '裴行俭', portrait: '/assets/CENTRAL/juandu_peixingjian.webp', eliteName: '安西都护铁骑', eliteTier: 1 },
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'sai_gaijiayun', factionId: 'tang', cityId: 'city_wosedecheng', generalName: '盖嘉运', portrait: '/assets/CENTRAL/sai_gaijiayun.webp', eliteName: '北庭瀚海铁骑', eliteTier: 2 },
        { generalId: 'bfe_chen_jingxuan', factionId: 'tang', cityId: 'city_chengdu', generalName: '陈敬瑄', portrait: '/assets/CENTRAL/bfe_chen_jingxuan.webp', eliteName: '西川黄头步营', eliteTier: 3 },
    { generalId: 'tang_malin', factionId: 'tang', cityId: 'city_anding', generalName: '马璘', portrait: '/assets/CENTRAL/tang_malin.webp', eliteName: '泾原健儿', eliteTier: 3 },   // 🔴 [2026-11-01 空据点补将] 唐泾原节度使，大历三年移镇泾州，屡破吐蕃
    { generalId: 'tang_duanxiushi', factionId: 'tang', cityId: 'city_anding', generalName: '段秀实', portrait: '/assets/CENTRAL/tang_duanxiushi.webp', eliteName: '泾原健儿', eliteTier: 3 },   // 🔴 [2026-11-01 空据点补将] 唐泾原节度使镇泾州；建中四年泾原兵变以司农卿殉节
    { generalId: 'tang_zhanggongjin', factionId: 'tang', cityId: 'city_shengle', generalName: '张公谨', portrait: '/assets/CENTRAL/tang_zhanggongjin.webp', eliteName: '恶阳岭骁骑', eliteTier: 3 },   // 🔴 [2026-11-01 空据点补将] 定襄道行军副总管，出恶阳岭夜袭定襄
    { generalId: 'tang_luoyi', factionId: 'tang', cityId: 'city_ordos', generalName: '骆怡', portrait: '/assets/CENTRAL/tang_luoyi.webp', eliteName: '宥州六胡戍骑', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 814—816 唐宥州刺史，州治延恩
    { generalId: 'tang_zhaorongguo', factionId: 'tang', cityId: 'city_changze', generalName: '赵荣国', portrait: '/assets/CENTRAL/tang_zhaorongguo.webp', eliteName: '宥州六胡戍骑', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 825 唐宥州刺史，820 后州治长泽
    { generalId: 'tang_baizhizhen', factionId: 'tang', cityId: 'city_guozhou', generalName: '白志贞', portrait: '/assets/CENTRAL/tang_baizhizhen.webp', eliteName: '果州团练戍兵', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 786—787 唐果州刺史，实任到镇
    { generalId: 'tang_changhe', factionId: 'tang', cityId: 'city_zizhou', generalName: '常何', portrait: '/assets/CENTRAL/tang_changhe.webp', eliteName: '玄武门北门卫', eliteTier: 2 },   // 🔴 [2026-11-01 空据点补将] 647—652 唐资州刺史，州治盘石（《常何墓碑》）
    { generalId: 'tang_ligaoqian', factionId: 'tang', cityId: 'city_zizhou', generalName: '李高迁', portrait: '/assets/CENTRAL/tang_ligaoqian.webp', eliteName: '四川枪兵', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 654 前资州刺史，唐初从高祖起兵之将
    { generalId: 'tang_chendaci', factionId: 'tang', cityId: 'city_maozhou', generalName: '陈大慈', portrait: '/assets/CENTRAL/tang_chendaci.webp', eliteName: '茂州强弩羌营', eliteTier: 3 },   // 🔴 [2026-11-01 空据点补将] 702 茂州都督，四战皆捷（《新唐书·吐蕃传》）
    { generalId: 'tang_xianyushuming', factionId: 'tang', cityId: 'city_zizhou_d', generalName: '鲜于叔明', portrait: '/assets/CENTRAL/tang_xianyushuming.webp', eliteName: '梓州东川戍兵', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 768—786 剑南东川节度使，治梓州
    { generalId: 'tang_guyanhui', factionId: 'tang', cityId: 'city_zizhou_d', generalName: '顾彦晖', portrait: '/assets/CENTRAL/tang_guyanhui.webp', eliteName: '东川节度牙卫', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 891—897 东川节度使据梓州抗王建，城破自杀
    { generalId: 'tang_zhangchengjian', factionId: 'tang', cityId: 'city_yandao', generalName: '张丞简', portrait: '/assets/CENTRAL/tang_zhangchengjian.webp', eliteName: '雅州边防枪兵', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 唐雅州刺史，州治严道
    { generalId: 'tang_xiechongben', factionId: 'tang', cityId: 'city_yandao', generalName: '谢崇本', portrait: '/assets/CENTRAL/tang_xiechongben.webp', eliteName: '严道镇戍盾兵', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 唐雅州州将据州
    { generalId: 'tang_tianjun', factionId: 'yangwu', cityId: 'city_wanling', generalName: '田頵', portrait: '/assets/CENTRAL/tang_tianjun.webp', eliteName: '宣州银枪都', eliteTier: 3 },   // 🔴 [2026-11-01 空据点补将] 892—903 宁国军节度使，治宣州
    { generalId: 'tang_qinyan', factionId: 'tang', cityId: 'city_wanling', generalName: '秦彦', portrait: '/assets/CENTRAL/tang_qinyan.webp', eliteName: '宣歙观察枪兵', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 887 宣歙观察使据宣州
        { generalId: 'tang_qikerang', factionId: 'tang', cityId: 'city_tongguan', generalName: '齐克让', portrait: '/assets/CENTRAL/tang_qikerang.webp', eliteName: '兖海泰宁戍兵', eliteTier: 4 },   // 🔴 [2026-10-25 按史] 经典战敌将；泰宁节度使，880 守潼关败走；唐势力精锐玄甲军为李世民专属不可承，给本镇军号泰宁军 T4（史载藩镇名）；据点潼关（CENTRAL）
        { generalId: 'bfe3_57', cityId: 'city_changan', generalName: '樊参', portrait: '/assets/CENTRAL/bfe3_57.webp', factionId: 'gengshi', eliteName: '更始骑兵', eliteTier: 4 },
        { generalId: 'bfe_li_song', cityId: 'city_changan', generalName: '李松', portrait: '/assets/CENTRAL/bfe_li_song.webp', factionId: 'gengshi', eliteName: '更始中军精骑', eliteTier: 3 },
        { generalId: 'bfe3_35', cityId: 'city_changan', generalName: '公孙敖', portrait: '/assets/CENTRAL/bfe3_35.webp', factionId: 'han_d', eliteName: '六郡良家', eliteTier: 3 },
        { generalId: 'bfe3_56', cityId: 'city_changan', generalName: '王寻', portrait: '/assets/CENTRAL/bfe3_56.webp', factionId: 'dixiang', eliteName: '新朝骁骑', eliteTier: 4 },
        { generalId: 'bfe_ma_heluo', cityId: 'city_changan', generalName: '马何罗', portrait: '/assets/CENTRAL/bfe_ma_heluo.webp', factionId: 'han_d', eliteName: '六郡良家', eliteTier: 3 },

        // 🔴 [2026-10-25 主人令「李必怎么成了玄甲军了，按标准修改」] 玄甲军＝李世民亲统的 T0 传奇精锐（虎牢关一战擒双王、奠定唐朝），
        //    只归李世民；写在他自己条目上，不靠势力兜底（否则唐势力其他武将都会继承 T0）。
        { generalId: 'tang_lishimin', cityId: 'city_hulaoguan', generalName: '李世民', portrait: '/assets/CENTRAL/tang_lishimin.webp', eliteName: '玄甲军', eliteTier: 0 },
        // 🔴 [2026-10-20 主人令] 李信＝秦将（前225 攻楚被项燕大破）→ 长安（秦旗，CENTRAL）；古典时代华夏军团；立绘留空
        { generalId: 'gen_li_xin', cityId: 'city_changan', generalName: '李信', portrait: '/assets/CENTRAL/gen_li_xin.webp', factionId: 'qin' , eliteName: '灭燕锐军', eliteTier: 2}, // 前222 与王贲灭燕、代之本部

        // 屠睢（秦将，站长安、挂秦旗）

        { generalId: 'bfe3_14', cityId: 'city_changan', generalName: '屠睢', portrait: '/assets/CENTRAL/bfe3_14.webp', factionId: 'qin', eliteName: '秦军甲士', eliteTier: 3 },   // 🔴 精锐随将：秦将配秦锐士（不配唐玄甲军）

        // 王离（秦将，站长安、挂秦旗）

        // 王龁（秦将，站长安、挂秦旗）

        { generalId: 'bfe3_9', cityId: 'city_changan', generalName: '王龁', portrait: '/assets/CENTRAL/bfe3_9.webp', factionId: 'qin', eliteName: '秦丹阳锐甲卒', eliteTier: 2 },   // 前260 长平前期秦军本部

        // 胡阳（秦将，站长安、挂秦旗）

        { generalId: 'bfe3_7', cityId: 'city_changan', generalName: '胡阳', portrait: '/assets/CENTRAL/bfe3_7.webp', factionId: 'qin', eliteName: '秦军甲士', eliteTier: 3 },   // 🔴 精锐随将：秦将配秦锐士（不配唐玄甲军）

        // 🔴 [2026-10-20 经典战规则] 李宓＝754 唐征南诏主帅（西洱河全军覆没）→ 长安·唐国；普将；立绘留空

        // 🔴 精锐随将：754 年李宓领的是剑南戍兵，不是李世民的玄甲军

        // 🔴 [2026-10-20 经典战规则] 朱泚＝784 据长安僭号的唐叛将（史实内战，双方同属唐国势力）→ 长安·唐国；普将；立绘留空
        // 🔴 [2026-10-28 主人令「一个势力不要开战，要不就分开势力」] 朱泚单立势力「大秦」（783 据长安称帝，国号秦，建元应天；784 改国号汉），
        //    不再挂在唐国下，免得奉天保卫战／收复长安战出现唐打唐。

        { generalId: 'tang_zhuci', cityId: 'city_changan', factionId: 'da_qin', generalName: '朱泚', portrait: '/assets/CENTRAL/tang_zhuci.webp', eliteName: '泾原军', eliteTier: 4 },   // 🔴 [2026-11-23 主人令「不要搞这种特指，又不是什么有名的精锐，用泛称」] 原「泾原姚令言部」把泾原节度使姚令言的人名写进番号，改回泛称「泾原军」（3 字史源名，已登记 ELITE_HISTORIC_NAMES）；再前身「泾原乱兵」是唐史站在朝廷立场的贬称（2026-11-10 主人令）

        // 🔴 [2026-10-20 主人「武将安置错误请修复，例如霍去病」] 霍去病：酒泉只是传说，他没有驻过；骠骑将军驻京师 → 长安（汉国）

        { generalId: 'suzhou_huoqubing', cityId: 'city_changan', generalName: '霍去病', portrait: '/assets/CENTRAL/suzhou_huoqubing.webp', factionId: 'han_d', eliteName: '骠骑铁骑', eliteTier: 1 },

        // 🔴 卫青：朔方是他收复的郡，不是驻地；大将军驻京师 → 长安（汉国）

        { generalId: 'shuofang_weiqing', cityId: 'city_chilechuan', generalName: '卫青', portrait: '/assets/CENTRAL/shuofang_weiqing.webp', factionId: 'han_d', eliteName: '大将军营', eliteTier: 1 },

        // 🔴 [2026-10-20 主人令「遇到问题先看符合历史，下结论再动手」] 经典战回补安置按史实复核：宇文述＝隋左卫大将军，驻隋都大兴（长安）；汉东（随州）只是杨坚封地，与他无涉 → 放长安（tang，风格 CENTRAL）；仍挂本政权 sui
        { generalId: 'sui_yuwenshu', cityId: 'city_changan', factionId: 'sui', generalName: '宇文述', portrait: '/assets/CENTRAL/sui_yuwenshu.webp' , eliteName: '大隋翊卫步兵', eliteTier: 4 },
        // 🔴 [2026-10-20 主人令「遇到问题先看符合历史，下结论再动手」] 经典战回补安置按史实复核：汪乔年＝明陕西总督，总督衙门驻西安（长安）；1642 襄城之败是出潼关救援 → 放长安（tang，风格 CENTRAL）；仍挂本政权 ming_d
        { generalId: 'gen_wang_qiaonian', cityId: 'city_changan', factionId: 'ming_d', generalName: '汪乔年', portrait: '/assets/WEI/gen_wang_qiaonian.webp', eliteName: '腾骧四卫', eliteTier: 4 },

        { generalId: 'tongzhou_liuzhiyuan', cityId: 'city_taiyuan', factionId: 'hou_han', generalName: '刘知远', portrait: '/assets/WEI/tongzhou_liuzhiyuan.webp', eliteName: '太原河东牙骑', eliteTier: 3 },
        { generalId: 'xin_liuchong', cityId: 'city_taiyuan', factionId: 'hou_han', generalName: '刘崇', portrait: '/assets/WEI/xin_liuchong.webp', eliteName: '太原河东牙骑', eliteTier: 3 },
        { generalId: 'bing_liji', factionId: 'tang', cityId: 'city_taiyuan', generalName: '李勣', portrait: '/assets/CENTRAL/bing_liji.webp', eliteName: '通汉破虏骑', eliteTier: 2  },   // 🔴 [2026-11-08 主人令「还有李绩」] 贞观三年（629）李勣为**通汉道行军总管**，自并州出白道破颉利（《旧唐书·卷六七·李勣传》「为通汉道行军总管……大战于白道」）。旧「通漠道」是讹字，史书作「通汉道」，按史改正；T2 与唐军诸道行军（定襄道/神丘道/当弥道/昆丘道）同档
        { generalId: 'shatuo_likeyong', cityId: 'city_guanglu', generalName: '李克用', portrait: '/assets/WEI/shatuo_likeyong.webp', factionId: 'hou_tang', eliteName: '鸦儿军', eliteTier: 1 },   // 按史：李克用所部号鸦儿军，长期为河东主力（《旧五代史·武皇纪》）；李存勖另配其亲军从马直，不把父子两代的本部混作两支。
        { generalId: 'qingyuan_bd_zhoudewei', cityId: 'city_taiyuan', generalName: '周德威', portrait: '/assets/WEI/qingyuan_bd_zhoudewei.webp', factionId: 'hou_tang', eliteName: '白马突骑', eliteTier: 2 },
        { generalId: 'song_wangbing', cityId: 'city_taiyuan', generalName: '王禀', portrait: '/assets/CENTRAL/song_wangbing.webp', factionId: 'song', eliteName: '龙卫骑', eliteTier: 4 },
        { generalId: 'liwang_liguangbi', cityId: 'city_taiyuan', generalName: '李光弼', portrait: '/assets/CENTRAL/liwang_liguangbi.webp', factionId: 'tang', eliteName: '河东军', eliteTier: 1 },

        { generalId: 'zhongshan_yangaoqing', factionId: 'tang', cityId: 'city_zhending', generalName: '颜杲卿', portrait: '/assets/CENTRAL/zhongshan_yangaoqing.webp', eliteName: '常山义兵', eliteTier: 4  },   // 按史：颜杲卿摄常山太守，相与起义兵断贼归路，城陷被执（《旧唐书·卷一八七下·颜杲卿传》）

        { generalId: 'pingyuan_yanzhenqing', factionId: 'tang', cityId: 'city_pingyuan', generalName: '颜真卿', portrait: '/assets/CENTRAL/pingyuan_yanzhenqing.webp', eliteName: '平原劲勇', eliteTier: 3  },   // 按史：颜真卿守平原首唱大顺，河北诸郡义军共推为盟主（《旧唐书·卷一二八·颜真卿传》）

        { generalId: 'loufan_xuerengui', factionId: 'tang', cityId: 'city_fushi', generalName: '薛仁贵', portrait: '/assets/CENTRAL/loufan_xuerengui.webp', eliteName: '天山三箭骑', eliteTier: 2  },   // 🔴 [2026-11-08 主人令「薛仁贵的精锐不对，请按历史修复」] 咸亨元年（670）薛仁贵为**逻娑道行军大总管**率军击吐蕃，大非川之战即本将首战（《旧唐书·卷八三·薛仁贵传》「又以仁贵为逻娑道行军大总管」）。旧「代州铁骑」出自其晚年检校代州都督（682 云州破突厥），是自拟番号、非史载军号；按史改为本将亲统的行军道番号，档位随唐军诸「XX道行军」定 T2（通汉道/神丘道/当弥道/昆丘道同档）

        { generalId: 'weihaiwei_sudingfang', factionId: 'tang', cityId: 'city_wendeng', generalName: '苏定方', portrait: '/assets/CENTRAL/weihaiwei_sudingfang.webp', eliteName: '瀚海破虏骑', eliteTier: 2  },   // 按史：苏定方为神丘道行军大总管伐百济，自城山（文登）济海（《玉海·卷一八一》引《通鉴》）



        // 🔴 [2026-11-09 主人令「用襄国十八骑」] 精锐番号：史称「石勒十八骑」（《晋书·石勒载记》《册府元龟》：
        //    王阳、夔安、支雄等八骑＋郭敖、刘徴、刘宝等十骑，掠苑马贿汲桑而起），原写「十八骑」，
        //    主人定改用「襄国十八骑」——襄国即邢台，后赵都城，也是本将据点；史实骨架不动，只把都城锚进番号。
        { generalId: 'cai_lishuo', factionId: 'hou_zhao', cityId: 'city_xingtai', generalName: '石勒', portrait: '/assets/WEI/cai_lishuo.webp', eliteName: '襄国十八骑', eliteTier: 2 },

        { generalId: 'yuan_cj_d_lishuo', factionId: 'tang', cityId: 'city_xiangyang', generalName: '李愬', portrait: '/assets/CENTRAL/yuan_cj_d_lishuo.webp', eliteName: '六院兵马', eliteTier: 1  },   // 按史：李愬唐随牙队三千号六院兵马，皆山南东道精锐（《通鉴纪事本末》）

        { generalId: 'lingwu_guoziyi', cityId: 'city_binzhou2', generalName: '郭子仪', portrait: '/assets/CENTRAL/lingwu_guoziyi.webp', factionId: 'tang', eliteName: '朔方军', eliteTier: 1 },

        { generalId: 'qianzhou_lisheng', cityId: 'city_changan', generalName: '李晟', portrait: '/assets/CENTRAL/qianzhou_lisheng.webp', factionId: 'tang', eliteName: '神策军', eliteTier: 1 },   // 按史：李晟统神策军收复长安、平朱泚，神策军为长期禁军主力（《旧唐书·李晟传》《新唐书·兵志》）。

        { generalId: 'song2_houjunji', factionId: 'tang', cityId: 'city_songzhou', generalName: '侯君集', portrait: '/assets/CENTRAL/song2_houjunji.webp', eliteName: '交河破城师', eliteTier: 2  },   // 按史：侯君集任当弥道行军大总管救松州，步骑五万击退吐蕃（《资治通鉴·卷一九五》）

        { generalId: 'zuo_d_wufu', factionId: 'ming_d', cityId: 'city_qingxiguan', generalName: '吴复', portrait: '/assets/WEI/zuo_d_wufu.webp', eliteName: '平缅神机弩手', eliteTier: 3 },

        { generalId: 'zangke_xielongyu', factionId: 'tang', cityId: 'city_shengjingguan', generalName: '谢龙羽', portrait: '/assets/CENTRAL/zangke_xielongyu.webp', eliteName: '牂州竹弩卫兵', eliteTier: 4  },   // 按史：牂牁蛮首领，唐授牂州刺史，胜兵数万（《旧唐书·卷一九七·南蛮传》）

        { generalId: 'weizhou_weigao', factionId: 'tang', cityId: 'city_shimenguan', eliteName: '西川神策旅', eliteTier: 1, generalName: '韦皋', portrait: '/assets/CENTRAL/weizhou_weigao.webp' },

        { generalId: 'qiufu_qiufu', factionId: 'qiufu', cityId: 'city_shanxian', generalName: '裘甫', portrait: '/assets/JIANGNAN/qiufu_qiufu.webp', eliteName: '剡中草泽义军', eliteTier: 4 },

        { generalId: 'gumie_liuyu', factionId: 'manzhou_d', cityId: 'city_quzhou', generalName: '李之芳', portrait: '/assets/NORTHEAST/gumie_liuyu.webp', eliteName: '浙江督标', eliteTier: 4  },   // 按史：李之芳任浙江总督，统浙江绿营督标（《清史稿·李之芳传》）

        { generalId: 'chendiaoyan_chendiaoyan', factionId: 'chendiaoyan', cityId: 'city_zhangzhou', generalName: '陈吊眼', portrait: '/assets/HUGUANG/chendiaoyan_chendiaoyan.webp', eliteName: '畲汉义军', eliteTier: 4 },


        { generalId: 'yezongliu_yezongliu', factionId: 'yezongliu', cityId: 'city_chuzhou_zj', generalName: '叶宗留', portrait: '/assets/JIANGNAN/yezongliu_yezongliu.webp', eliteName: '处州矿徒义兵', eliteTier: 4 },


        { generalId: 'chunshen_huangxie', factionId: 'chuguo', cityId: 'city_gusu', generalName: '黄歇', portrait: '/assets/HUGUANG/chunshen_huangxie.webp', eliteName: '春申门客', eliteTier: 4 },

        { generalId: 'leizhou_limao', factionId: 'tang', cityId: 'city_haikang', generalName: '李茂', portrait: '/assets/CENTRAL/leizhou_limao.webp', eliteName: '雷州戍兵', eliteTier: 4  },   // 按史：唐雷州州兵戍守；李茂事迹无载，无专属番号（《新唐书·地理志》雷州条）

        { generalId: 'wang_s_wanghua', factionId: 'tang', cityId: 'city_yixian', generalName: '汪华', portrait: '/assets/CENTRAL/wang_s_wanghua.webp', eliteName: '歙州义军', eliteTier: 4  },   // 按史：汪华据黟歙自保十余年，兼有歙宣杭睦婺饶六州之众（《旧唐书·卷五六·王雄诞传》）

        { generalId: 'jiang_s_huanggai', factionId: 'sunwu_d', cityId: 'city_wuling', generalName: '黄盖', portrait: '/assets/JIANGNAN/jiang_s_huanggai.webp', eliteName: '解烦兵', eliteTier: 4 },

        { generalId: 'chenzhou_d_zhanghao', factionId: 'tang', cityId: 'city_bianliang', generalName: '张镐', portrait: '/assets/CENTRAL/chenzhou_d_zhanghao.webp', eliteName: '汴州节度戍兵', eliteTier: 4  },   // 按史：张镐兼河南节度使，诏以本军镇汴州（《旧唐书·卷一一一·张镐传》）

        { generalId: 'hongzhou_zhuwenzheng', factionId: 'ming_d', cityId: 'city_hongzhou', generalName: '朱文正', portrait: '/assets/WEI/hongzhou_zhuwenzheng.webp', eliteName: '洪都守备', eliteTier: 2 },
        { generalId: 'bfe_zhu_chenhao', cityId: 'city_hongzhou', generalName: '朱宸濠', portrait: '/assets/JIANGNAN/bfe_zhu_chenhao.webp', factionId: 'shunde', eliteName: '宁藩护卫甲士', eliteTier: 4 },

        { generalId: 'heng_hetengjiao', factionId: 'longwu', cityId: 'city_linzheng', generalName: '何腾蛟', portrait: '/assets/HUGUANG/heng_hetengjiao.webp', eliteName: '隆武死士', eliteTier: 4 },


        { generalId: 'liuzhou_shenxiyi', factionId: 'ming_d', cityId: 'city_tanzhong', generalName: '沈希仪', portrait: '/assets/WEI/liuzhou_shenxiyi.webp', eliteName: '柳州藤牌枪兵', eliteTier: 4 },

        { generalId: 'dingxiang_d_lijing', factionId: 'tang', cityId: 'city_piantouguan', generalName: '李靖', portrait: '/assets/CENTRAL/dingxiang_d_lijing.webp', eliteName: '定襄恶阳骑', eliteTier: 1  },   // 🔴 [2026-11-08 主人令「李靖是不是也可以修改？」] 贞观三年（629）李靖为**定襄道行军总管**，诸道皆受其节度；夜袭定襄、阴山邀击擒颉利，灭东突厥（《新唐书·卷九三·李靖传》《资治通鉴·卷一九三》）。旧「定襄骁骑」是兵种式自拟叫法、非史载军号，按本将亲统的行军道改名；T1 战略级（T0 玄甲军归李世民专属，不与他将共用）

        { generalId: 'xingxingxia_guoxiaoke', factionId: 'tang', cityId: 'city_yiluolucheng', generalName: '郭孝恪', portrait: '/assets/CENTRAL/xingxingxia_guoxiaoke.webp', eliteName: '昆丘奇袭骑', eliteTier: 2  },   // 按史：郭孝恪为昆丘道副大总管平龟兹，攻破伊逻卢（《旧唐书·卷八三·郭孝恪传》）

        { generalId: 'heyuan_d_heichichangzhi', factionId: 'tang', cityId: 'city_ledou', generalName: '黑齿常之', portrait: '/assets/CENTRAL/heyuan_d_heichichangzhi.webp', eliteName: '河源军', eliteTier: 1  },   // 按史：黑齿常之拜河源军经略大使，良非川率精骑三千夜袭破吐蕃（《旧唐书·卷一〇九·黑齿常之传》）

        { generalId: 'guazhou_zhangshougui', factionId: 'tang', cityId: 'city_jinchangcheng', generalName: '张守珪', portrait: '/assets/CENTRAL/guazhou_zhangshougui.webp', eliteName: '墨离军', eliteTier: 1  },   // 按史：张守珪为瓜州刺史、墨离军使，城上置酒疑兵破吐蕃（《旧唐书·卷一〇三·张守珪传》）

        { generalId: 'wei2_hunjian', factionId: 'tang', cityId: 'city_fengtian', generalName: '浑瑊', portrait: '/assets/CENTRAL/wei2_hunjian.webp', eliteName: '朔方军', eliteTier: 1  },   // 按史：浑瑊为奉天行营兵马副元帅，奉天守城中流矢格斗不已（《旧唐书·卷一三四·浑瑊传》）

        { generalId: 'pugu_puguhuaien', cityId: 'city_lingzhou', generalName: '仆固怀恩', portrait: '/assets/CENTRAL/pugu_puguhuaien.webp', factionId: 'tang', eliteName: '朔方突骑', eliteTier: 1 },
        { generalId: 'song_peiji', cityId: 'city_dasanguan', generalName: '裴济', portrait: '/assets/CENTRAL/song_peiji.webp', factionId: 'song', eliteName: '龙卫骑', eliteTier: 4 },

        { generalId: 'shanzhou_wangzhongsi', factionId: 'tang', cityId: 'city_lingzhou', generalName: '王忠嗣', portrait: '/assets/CENTRAL/shanzhou_wangzhongsi.webp', eliteName: '陇右骁骑', eliteTier: 1  },   // 按史：王忠嗣为朔方节度使（治灵州），频战青海、积石皆大克捷（《旧唐书·卷一〇三·王忠嗣传》）
        { generalId: 'gaoliang_geshuhan', cityId: 'city_ledou', factionId: 'tang', generalName: '哥舒翰', portrait: '/assets/CENTRAL/gaoliang_geshuhan.webp', eliteName: '陇右骁骑', eliteTier: 1  },   // 按史：哥舒翰久镇河曲、陇右，积石军设伏破吐蕃；恢复旧档专属番号，河源军独归黑齿常之（《旧唐书·哥舒翰传》）

        { generalId: 'jiashi_wangxuance', factionId: 'tang', cityId: 'city_changan', generalName: '王玄策', portrait: '/assets/CENTRAL/jiashi_wangxuance.webp', eliteName: '天竺使团锐旅', eliteTier: 2  },   // 按史：王玄策官右卫率长史（东宫右卫率府，驻长安）（《资治通鉴·卷一九九》）

        { generalId: 'fushi_wangmeng', factionId: 'fushi', cityId: 'city_changan', generalName: '王猛', portrait: '/assets/CENTRAL/fushi_wangmeng.webp', eliteName: '前秦关中精甲', eliteTier: 1 },
        { generalId: 'zhuozhou_anshouzhong', factionId: 'da_yan', cityId: 'city_changan', generalName: '安守忠', portrait: '/assets/WEI/zhuozhou_anshouzhong.webp', eliteName: '同罗骑', eliteTier: 4 },
        // 🔴 [2026-11-05 主人令「颉利可汗归突厥、据点定燕然、删掉挂唐的重复条目」] 本行原挂在 tang 数组下（同人两处、身份字段不一致、其中一处无据点），现删去此条，唯一身份归入 tujue 数组：factionId=tujue、据点燕然山（bf_yanran）
        { generalId: 'beidi_yaochang', eliteName: '关陇铁骑', eliteTier: 2, factionId: 'hou_qin', cityId: 'city_changan', generalName: '姚苌', portrait: '/assets/CENTRAL/beidi_yaochang.webp' },

        // 🔴 [2026-10-24 险要补将·名将] 郭元振＝唐安西大都护、凉州都督；久视元年（700）吐蕃麹莽布支犯凉州，于赤亭大破之、斩获万余（《旧唐书·郭元振传》）；精锐「安西锐士」T3
        { generalId: 'tang_guoyuanzhen', generalName: '郭元振', factionId: 'tang', cityId: 'city_chiting', portrait: '/assets/CENTRAL/tang_guoyuanzhen.webp', eliteName: '安西锐士', eliteTier: 3 },

        { generalId: 'hepan_gaoxianzhi', factionId: 'tang', cityId: 'city_yiluolucheng', generalName: '高仙芝', portrait: '/assets/CENTRAL/hepan_gaoxianzhi.webp', eliteName: '安西都护铁骑', eliteTier: 1 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 hepan 块
        { generalId: 'anxi_guoxin', factionId: 'tang', cityId: 'city_bohuancheng', generalName: '郭昕', portrait: '/assets/CENTRAL/anxi_guoxin.webp', eliteName: '安西锐骑', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 anxi 块
    
        { generalId: 'tang_gen_441', factionId: 'tang', cityId: 'city_taiyuan', generalName: '李渊', portrait: '/assets/CENTRAL/tang_gen_441.webp', eliteName: '太原义师', eliteTier: 2 },
        { generalId: 'tang_gen_445', factionId: 'tang', cityId: 'city_changan', generalName: '李建成', portrait: '/assets/CENTRAL/tang_gen_445.webp', eliteName: '李唐征战锐卒', eliteTier: 4 },
        { generalId: 'tang_gen_447', factionId: 'tang', cityId: 'city_changan', generalName: '柴绍', portrait: '/assets/CENTRAL/tang_gen_447.webp', eliteName: '右骁卫军', eliteTier: 2 },
        { generalId: 'tang_gen_449', factionId: 'tang', cityId: 'city_shengle', generalName: '高侃', portrait: '/assets/CENTRAL/tang_gen_449.webp', eliteName: '安北精骑', eliteTier: 2 },
        { generalId: 'tang_gen_452', factionId: 'tang', cityId: 'city_sabi', generalName: '刘仁轨', portrait: '/assets/CENTRAL/tang_gen_452.webp', eliteName: '熊津水师', eliteTier: 1 },
        { generalId: 'tang_gen_457', factionId: 'tang', cityId: 'city_pyongyang', generalName: '李谨行', portrait: '/assets/CENTRAL/tang_gen_457.webp', eliteName: '李唐中军精骑', eliteTier: 3 },
        { generalId: 'tang_gen_461', factionId: 'tang', cityId: 'city_yiluolucheng', generalName: '韦待价', portrait: '/assets/CENTRAL/tang_gen_461.webp', eliteName: '李唐征战锐卒', eliteTier: 4 },
        { generalId: 'tang_gen_467', factionId: 'tang', cityId: 'city_lingzhou', generalName: '沙吒忠义', portrait: '/assets/CENTRAL/tang_gen_467.webp', eliteName: '李唐征战锐卒', eliteTier: 4 },
        { generalId: 'tang_gen_468', factionId: 'tang', cityId: 'city_lintao', generalName: '王晙', portrait: '/assets/CENTRAL/tang_gen_468_v2.webp', eliteName: '朔方铁骑', eliteTier: 2 },
        { generalId: 'tang_gen_470', factionId: 'tang', cityId: 'city_ledou', generalName: '郭知运', portrait: '/assets/CENTRAL/tang_gen_470.webp', eliteName: '李唐中军精骑', eliteTier: 3 },
        { generalId: 'tang_gen_471', factionId: 'tang', cityId: 'city_zhangye', generalName: '王君㚟', portrait: '/assets/CENTRAL/tang_gen_471.webp', eliteName: '河西骁骑', eliteTier: 2 },
        { generalId: 'tang_gen_477', factionId: 'tang', cityId: 'city_bieshibali', generalName: '郭虔瓘', portrait: '/assets/CENTRAL/tang_gen_477.webp', eliteName: '安西铁骑', eliteTier: 2 },
        { generalId: 'tang_gen_478', factionId: 'tang', cityId: 'city_yiluolucheng', generalName: '张孝嵩', portrait: '/assets/CENTRAL/tang_gen_478.webp', eliteName: '疏勒戍军', eliteTier: 2 },
        { generalId: 'tang_gen_481', factionId: 'tang', cityId: 'city_ledou', generalName: '李祎', portrait: '/assets/CENTRAL/tang_gen_481.webp', eliteName: '信安精骑', eliteTier: 2 },
        { generalId: 'tang_gen_483', factionId: 'tang', cityId: 'city_beijing', generalName: '郭英杰', portrait: '/assets/CENTRAL/tang_gen_483.webp', eliteName: '李唐征战锐卒', eliteTier: 4 },
        { generalId: 'tang_gen_485', factionId: 'tang', cityId: 'city_ledou', generalName: '皇甫惟明', portrait: '/assets/CENTRAL/tang_gen_485.webp', eliteName: '李唐中军丙营', eliteTier: 3 },
        { generalId: 'tang_gen_487', factionId: 'tang', cityId: 'city_fanyang', generalName: '张孝忠', portrait: '/assets/CENTRAL/tang_gen_487.webp', eliteName: '李唐中军丙营', eliteTier: 3 },
        { generalId: 'tang_gen_492', factionId: 'tang', cityId: 'city_yiluolucheng', generalName: '封常清', portrait: '/assets/CENTRAL/tang_gen_492.webp', eliteName: '李唐中军丙营', eliteTier: 3 },
        { generalId: 'tang_gen_495', factionId: 'tang', cityId: 'city_anyang', generalName: '薛雄', portrait: '/assets/CENTRAL/tang_gen_495.webp', eliteName: '李唐征战锐卒', eliteTier: 4 },
        { generalId: 'tang_gen_496', factionId: 'tang', cityId: 'city_shangdang', generalName: '马燧', portrait: '/assets/CENTRAL/tang_gen_496.webp', eliteName: '河东铁骑', eliteTier: 2 },
        { generalId: 'tang_gen_501', factionId: 'tang', cityId: 'city_dunhuang', generalName: '阎朝', portrait: '/assets/CENTRAL/tang_gen_501.webp', eliteName: '李唐中军丙营', eliteTier: 3 },
        { generalId: 'tang_gen_516', factionId: 'tang', cityId: 'city_xuchang', generalName: '李光颜', portrait: '/assets/CENTRAL/tang_gen_516.webp', eliteName: '忠武精骑', eliteTier: 1 },
        { generalId: 'tang_gen_517', factionId: 'tang', cityId: 'city_daming', generalName: '田弘正', portrait: '/assets/CENTRAL/tang_gen_517.webp', eliteName: '李唐中军丁营', eliteTier: 3 },
        { generalId: 'tang_gen_520', factionId: 'tang', cityId: 'city_luze', generalName: '牛元翼', portrait: '/assets/CENTRAL/tang_gen_520.webp', eliteName: '李唐征战锐卒', eliteTier: 4 },
        { generalId: 'tang_gen_521', factionId: 'tang', cityId: 'city_liaocheng', generalName: '李祐', portrait: '/assets/CENTRAL/tang_gen_521.webp', eliteName: '李唐中军丁营', eliteTier: 3 },
        { generalId: 'tang_gen_522', factionId: 'tang', cityId: 'city_datong', generalName: '石雄', portrait: '/assets/CENTRAL/tang_gen_522_v2.webp', eliteName: '振武锐骑', eliteTier: 2 },
        { generalId: 'tang_gen_527', factionId: 'tang', cityId: 'city_binzhou2', generalName: '康季荣', portrait: '/assets/CENTRAL/tang_gen_527.webp', eliteName: '李唐征战锐卒', eliteTier: 4 },
        { generalId: 'tang_gen_528', factionId: 'tang', cityId: 'city_longxi', generalName: '尚延心', portrait: '/assets/CENTRAL/tang_gen_528.webp', eliteName: '李唐征战锐卒', eliteTier: 4 },
        { generalId: 'tang_gen_537', factionId: 'tang', cityId: 'city_changan', generalName: '张濬', portrait: '/assets/CENTRAL/tang_gen_537.webp', eliteName: '李唐征战锐卒', eliteTier: 4 },
        { generalId: 'tang_lixiaogong', factionId: 'tang', cityId: 'city_baidicheng2', generalName: '李孝恭', portrait: '/assets/CENTRAL/tang_lixiaogong.webp', eliteName: '夔州舟师', eliteTier: 2 },   // [2026-12-29 主人令补全武庙七十二将] 《旧唐书·河间王孝恭传》为夔州总管，大造舟楫、教习水战，统水陆军平萧铣；武德七年为行军元帅，以羸兵诱敌，大破冯惠亮、陈正通，平辅公祏；立绘待主人画
        { generalId: 'tang_yuchijingde', factionId: 'tang', cityId: 'city_anding', generalName: '尉迟敬德', portrait: '/assets/CENTRAL/tang_yuchijingde.webp', eliteName: '泾州道行军', eliteTier: 3 },   // [2026-12-29 主人令补全武庙七十二将] 《旧唐书·尉迟敬德传》突厥入寇，授泾州道行军总管，至泾阳轻骑挑战，杀其名将，贼遂败；独当一面仅此一胜，突厥主力仍进至渭桥，余为从征陷阵，普将；立绘待主人画
        { generalId: 'tang_zhangrenyuan', factionId: 'tang', cityId: 'city_lingzhou', generalName: '张仁愿', portrait: '/assets/CENTRAL/tang_zhangrenyuan.webp', eliteName: '受降城戍军', eliteTier: 3 },   // [2026-12-29 主人令补全武庙七十二将] 《旧唐书·张仁愿传》本名仁亶，武庙从本名；代沙吒忠义统朔方军，蹑突厥之后，夜掩大破之；筑三受降城；敌帅与战果失载，普将；立绘待主人画
    ],

    wuzhou_d: [
        { generalId: 'bfe3_76', cityId: 'city_luoyang', generalName: '曹爽', portrait: '/assets/WEI/bfe3_76.webp', factionId: 'caowei', eliteName: '武卫营', eliteTier: 4  },   // 按史：曹爽弟曹训为武卫将军，尽据禁兵（《三国志·卷九·曹爽传》）
        { generalId: 'wuzhou_d_wuzetian', factionId: 'wuzhou_d', cityId: 'city_luoyang', generalName: '武则天', portrait: '/assets/CENTRAL/wuzhou_d_wuzetian.webp', eliteName: '神都千骑羽林', eliteTier: 3 },
        { generalId: 'bfe_prince_chao', cityId: 'city_luoyang', generalName: '王子朝', portrait: '/assets/CENTRAL/bfe_prince_chao.webp', factionId: 'zhou', eliteName: '姬周骑兵', eliteTier: 4 },   // 🔴 [2026-11-26] 姬周先秦
        // 🔴 [2026-10-20 主人令「遇到问题先看符合历史，下结论再动手」] 经典战回补安置按史实复核：元英＝北魏中山王，507 钟离之战时北魏已于 494 年迁都洛阳，大同（平城）已非都城 → 放洛阳（wuzhou_d，风格 CENTRAL）；仍挂本政权 tuoba
        { generalId: 'tuoba_yuanying', cityId: 'city_zhongshan', factionId: 'tuoba', generalName: '元英', portrait: '/assets/WEI/tuoba_yuanying.webp', eliteName: '拓跋魏骑兵', eliteTier: 4 },
        { generalId: 'gen_shi_chaoyi', factionId: 'da_yan', cityId: 'city_luoyang', generalName: '史朝义', portrait: '/assets/WEI/gen_shi_chaoyi.webp' , eliteName: '同罗骑', eliteTier: 4},
        { generalId: 'bfe_likaigu', factionId: 'wuzhou_d', cityId: 'city_luoyang', generalName: '李楷固', portrait: '/assets/CENTRAL/bfe_likaigu.webp', eliteName: '玉钤卫兵', eliteTier: 4 },
    
        { generalId: 'wuzhou_d_gen_25', factionId: 'wuzhou_d', cityId: 'city_luoyang', generalName: '王孝杰', portrait: '/assets/CENTRAL/wuzhou_d_gen_25.webp', eliteName: '清边道军', eliteTier: 2 },
        { generalId: 'wuzhou_d_gen_26', factionId: 'wuzhou_d', cityId: 'city_wuwei', generalName: '唐休璟', portrait: '/assets/CENTRAL/wuzhou_d_gen_26.webp', eliteName: '陇右精骑', eliteTier: 2 },
        { generalId: 'wuzhou_d_gen_463', factionId: 'wuzhou_d', cityId: 'city_lingzhou', generalName: '李多祚', portrait: '/assets/HEXI/wuzhou_d_gen_463.webp', eliteName: '武周中军精骑', eliteTier: 3 },
    ],

    ming_d: [
        { generalId: 'ming_d_wanghuazhen', factionId: 'ming_d', cityId: 'city_guangning', generalName: '王化贞', portrait: '/assets/WEI/ming_d_wanghuazhen.webp', eliteName: '广宁镇标枪兵', eliteTier: 4 },   // 🔴 [2026-11-05 补将] 辽东巡抚驻广宁，天启二年广宁之战主帅，普将（弃城败绩，无够格胜仗）

        { generalId: 'ming_d_zhudi', cityId: 'city_beijing', generalName: '朱棣', portrait: '/assets/WEI/ming_d_zhudi.webp', eliteName: '三千营', eliteTier: 1 },

        // 🔴 [2026-10-20 经典战规则] 王振＝明司礼监太监（1449 土木堡之变统军乱政，死于乱军）→ 北京（WEI）；城堡时代燕云军团；立绘留空

        { generalId: 'gen_wangzhen', cityId: 'city_beijing', generalName: '王振', portrait: '/assets/WEI/gen_wangzhen.webp', eliteName: '腾骧四卫', eliteTier: 4 },

        // 🔴 [2026-10-20 经典战规则] 王通＝明征夷将军（1426 崒泥关洞被黎利击败）→ 北京（WEI）；城堡时代燕云军团；立绘留空

        // 🔴 [2026-10-20 经典战规则] 王骥＝明兵部尚书（三征麓川，1441 潞江）→ 北京（WEI）；城堡时代燕云军团；立绘留空

        { generalId: 'gen_wang_ji', factionId: 'ming_d', cityId: 'city_tengyuecheng', generalName: '王骥', portrait: '/assets/WEI/gen_wang_ji.webp', eliteName: '平麓川神机旅', eliteTier: 2 },

        // 🔴 [2026-10-20 经典战规则] 仇鸾＝明大同总兵（1550 庚戌之变勤王统帅）→ 北京（WEI）；城堡时代燕云军团；立绘留空


        // 🔴 [2026-10-20 经典战规则] 杨镐＝明辽东经略（1619 萨尔浒四路丧师）→ 北京（WEI）；城堡时代燕云军团；立绘留空


        // 🔴 [2026-10-20 经典战规则／2026-10-25 校正] 洪承畴＝明蓟辽总督（1639 起督蓟辽、1640 进驻宁远，1642 松锦被俘降清）
        //    → 宁远城（WEI 河朔，据点已按史改正）；成名 1641 松锦＝17 世纪＝帝国时代，军团走「时代×据点文化」自动＝帝国时代燕晋军团；立绘留空
        { generalId: 'gen_hong_chengchou', factionId: 'ming_d', cityId: 'city_tuhe', generalName: '洪承畴', portrait: '/assets/WEI/gen_hong_chengchou.webp', eliteName: '辽东铁骑', eliteTier: 1 },

        { generalId: 'linhu_mafang', factionId: 'ming_d', cityId: 'city_piantouguan', generalName: '马芳', portrait: '/assets/WEI/linhu_mafang.webp', eliteName: '腾骧四卫', eliteTier: 4 },

        { generalId: 'yi_yuqian', factionId: 'ming_d', cityId: 'city_beijing', generalName: '于谦', portrait: '/assets/WEI/yi_yuqian.webp', eliteName: '神机营', eliteTier: 1 },
        // 🔴 [2026-10-24 主人授权新增] 杨洪（1381–1451）＝明宣府镇总兵，正统年间镇守宣府，土木堡之变后独守宣府城（也先挟英宗至城下，洪闭门不纳）；宣化空缺（完颜承裕迁回会宁府）→ 按史补驻将。立绘留空
        { generalId: 'ming_yanghong', factionId: 'ming_d', cityId: 'city_xuanhua', generalName: '杨洪', portrait: '/assets/WEI/ming_yanghong.webp', eliteName: '宣府镇朔铁骑', eliteTier: 2 },
        // 🔴 [2026-10-24 主人令「执行」] 郭威（904–954）＝后周太祖，后汉末以枢密使领邺都留守（邺都＝安阳），951 澶州兵变受拥立；库里原无此人。立绘留空
        { generalId: 'hou_zhou_guowei', factionId: 'hou_zhou', cityId: 'city_anyang', generalName: '郭威', portrait: '/assets/CENTRAL/hou_zhou_guowei.webp', eliteName: '后周侍卫亲军', eliteTier: 1 },
        // 🔴 [2026-10-24 主人令「执行」] 李继隆（950–1005）＝北宋名将，1004 澶州之战率静塞军守澶州（濮阳＝澶州）；库里原无此人。立绘留空
        { generalId: 'song_lijilong', factionId: 'song', cityId: 'city_puyang', generalName: '李继隆', portrait: '/assets/CENTRAL/song_lijilong.webp', eliteName: '静塞军', eliteTier: 1 },

        { generalId: 'linyu_wusangui', factionId: 'ming_d', cityId: 'city_shanhaiguan', generalName: '吴三桂', portrait: '/assets/WEI/linyu_wusangui.webp', eliteName: '关宁铁骑', eliteTier: 1 },

        { generalId: 'jinzhou_lichengliang', factionId: 'ming_d', cityId: 'city_tuhe', generalName: '李成梁', portrait: '/assets/WEI/jinzhou_lichengliang.webp', eliteName: '辽东铁骑', eliteTier: 1 },

        { generalId: 'shanrong_lanyu', factionId: 'ming_d', cityId: 'city_wuzhong', generalName: '蓝玉', portrait: '/assets/WEI/shanrong_lanyu.webp', eliteName: '京营征虏铁骑', eliteTier: 1 },
        { generalId: 'li_lx_d_liguang', cityId: 'city_wuzhong', generalName: '李广', portrait: '/assets/CENTRAL/li_lx_d_liguang.webp', factionId: 'han_d', eliteName: '六郡良家', eliteTier: 3 },

        { generalId: 'xuan_xuda', factionId: 'ming_d', cityId: 'city_beijing', generalName: '徐达', portrait: '/assets/WEI/xuan_xuda.webp', eliteName: '龙兴淮西铁骑', eliteTier: 1 },

        { generalId: 'yansui_wangwei', factionId: 'ming_d', cityId: 'city_yulin', generalName: '王威', portrait: '/assets/WEI/yansui_wangwei.webp', eliteName: '腾骧四卫', eliteTier: 4 },

        { generalId: 'jinan_tiexuan', factionId: 'jianwen', cityId: 'city_licheng', generalName: '铁铉', portrait: '/assets/JIANGNAN/jinan_tiexuan.webp', eliteName: '济南守御劲卒', eliteTier: 2 },
        { generalId: 'jianwen_xuhuizu', factionId: 'jianwen', cityId: 'city_nanjing', generalName: '徐辉祖', portrait: '/assets/JIANGNAN/jianwen_xuhuizu.webp', eliteName: '齐眉山劲卒', eliteTier: 3 },   // 🔴 [2026-12-24 晋级赛补第五将] 1402年齐眉山败燕军

        { generalId: 'sunqin_sunchuanting', factionId: 'ming_d', cityId: 'city_tongguan', generalName: '孙传庭', portrait: '/assets/WEI/sunqin_sunchuanting.webp', eliteName: '秦督火车锐营', eliteTier: 2 },

        { generalId: 'suzhou_d_shikefa', factionId: 'ming_d', cityId: 'city_huaiyin', generalName: '史可法', portrait: '/assets/WEI/suzhou_d_shikefa.webp', eliteName: '腾骧四卫', eliteTier: 4 },

        { generalId: 'huai_zhuyuanzhang', factionId: 'ming_d', cityId: 'city_nanjing', generalName: '朱元璋', portrait: '/assets/WEI/huai_zhuyuanzhang.webp', eliteName: '龙兴淮西铁骑', eliteTier: 1 },

        { generalId: 'luming_luxiangsheng', factionId: 'ming_d', cityId: 'city_daming', generalName: '卢象升', portrait: '/assets/WEI/luming_luxiangsheng.webp', eliteName: '天雄军', eliteTier: 1 },   // 🔴 [2026-10-28 史实复核] 卢象升长期镇守、治兵、建军之所是大名（崇祯二年至六年知大名府、整饬大名兵备道整整4年，募大名子弟创「天雄军」保卫大名府）；崇祯六年冬抚治郧阳仅数月且一直在外追剿流寇，非其长期镇守据点。精锐为天雄军（T2）。同城合挂：田承嗣（唐魏博）、麴义（袁绍）。

        { generalId: 'yang_bozhou_yangyinglong', factionId: 'yang_bozhou', cityId: 'city_hailongtun', generalName: '杨应龙', portrait: '/assets/BASHU/yang_bozhou_yangyinglong.webp', eliteName: '播州杨弩士', eliteTier: 3 },

        { generalId: 'wumeng_azi', factionId: 'wumeng', cityId: 'city_shimenguan', generalName: '阿资', portrait: '/assets/BASHU/wumeng_azi.webp', eliteName: '越州蛮弩士', eliteTier: 4 },

        { generalId: 'tan_d_qinhou', factionId: 'tan_d', cityId: 'city_cili', generalName: '覃垕', portrait: '/assets/HUGUANG/tan_d_qinhou.webp', eliteName: '土家劲卒', eliteTier: 4 },

        { generalId: 'ran_d_ranshouzhong', factionId: 'ming_d', cityId: 'city_xiushan', generalName: '冉守忠', portrait: '/assets/WEI/ran_d_ranshouzhong.webp', eliteName: '平缅神机弩手', eliteTier: 3 },

        { generalId: 'she_shechongming', factionId: 'she', cityId: 'city_yongning2', generalName: '奢崇明', portrait: '/assets/BASHU/she_shechongming.webp', eliteName: '奢安弩士', eliteTier: 3 },

        { generalId: 'tujia_d_qinliangyu', factionId: 'ming_d', cityId: 'city_shizhu', generalName: '秦良玉', portrait: '/assets/WEI/tujia_d_qinliangyu.webp', eliteName: '白杆兵', eliteTier: 1 },

        { generalId: 'mu_lijiang_muzeng', factionId: 'ming_d', cityId: 'city_dayan', generalName: '木增', portrait: '/assets/WEI/mu_lijiang_muzeng.webp', eliteName: '丽江木氏铁骑', eliteTier: 3 },

        { generalId: 'pingnan_muying', factionId: 'ming_d', cityId: 'city_tuodongcheng', generalName: '沐英', portrait: '/assets/WEI/pingnan_muying.webp', eliteName: '平滇三段铳营', eliteTier: 2 },

        { generalId: 'boren_ada', factionId: 'boren', cityId: 'city_bodao', generalName: '阿大', portrait: '/assets/BASHU/boren_ada.webp', eliteName: '都掌蛮弩士', eliteTier: 3 },

        { generalId: 'hani_d_zhebi', factionId: 'ming_d', cityId: 'city_situo', generalName: '遮比', portrait: '/assets/WEI/hani_d_zhebi.webp', eliteName: '平缅神机弩手', eliteTier: 3 },

        { generalId: 'dayu_wangshouren', factionId: 'ming_d', cityId: 'city_qianzhou', generalName: '王守仁', portrait: '/assets/WEI/dayu_wangshouren.webp', eliteName: '南赣佛郎机营', eliteTier: 2 },
        { generalId: 'dayu_liqianshi', factionId: 'nan_liang', cityId: 'city_qianzhou', generalName: '李迁仕', portrait: '/assets/JIANGNAN/dayu_liqianshi.webp' , eliteName: '高州部曲', eliteTier: 4 },   // 🔴 李迁仕是高州刺史，部曲（原配「南赣标军」是明代的）

        { generalId: 'hu_d_husansheng', factionId: 'ming_d', cityId: 'city_wuwei', generalName: '吴允诚', portrait: '/assets/WEI/hu_d_husansheng.webp', eliteName: '凉州番卫骑手', eliteTier: 4 },

        { generalId: 'fang_guozhen_fangguozhen', factionId: 'ming_d', cityId: 'city_qingyuan_zj', generalName: '卢镗', portrait: '/assets/WEI/fang_guozhen_fangguozhen.webp', eliteName: '浙直抗倭民壮', eliteTier: 4 },


        { generalId: 'xiang_d_xiangdakun', factionId: 'ming_d', cityId: 'city_laifeng', generalName: '覃大旺', portrait: '/assets/WEI/xiang_d_xiangdakun.webp', eliteName: '散毛土司卫兵', eliteTier: 4 },

        { generalId: 'guizhou_lidingguo', factionId: 'longwu', cityId: 'city_zhenyuan', generalName: '李定国', portrait: '/assets/HUGUANG/guizhou_lidingguo.webp', eliteName: '滇黔破阵象军', eliteTier: 1 },

        { generalId: 'chizhou_changyuchun', factionId: 'ming_d', cityId: 'city_datong2', generalName: '常遇春', portrait: '/assets/WEI/chizhou_changyuchun.webp', eliteName: '开平横行骑', eliteTier: 1 },

        { generalId: 'haikou_wangzhi', factionId: 'haikou', cityId: 'city_nagasaki', generalName: '汪直', portrait: '/assets/JAPAN/haikou_wangzhi.webp', eliteName: '嘉靖倭寇', eliteTier: 4, legionName: '海贼倭寇军团' },   // 🔴 [2026-11-05 主人令「要更贴史就移长崎」] 基地在日本平户（今长崎县），库里无平户 → 取最近的同文化据点长崎（原挂对马·原之辻）

        { generalId: 'qi_d_qijiguang', factionId: 'ming_d', cityId: 'city_taizhou_zj', generalName: '戚继光', portrait: '/assets/WEI/qi_d_qijiguang.webp', eliteName: '戚家军', eliteTier: 1 },

        { generalId: 'hao_d_weirui', factionId: 'nan_liang', cityId: 'city_bengbu', generalName: '韦睿', portrait: '/assets/JIANGNAN/hao_d_weirui_v2.webp', eliteName: '江淮水陆锐师', eliteTier: 2 },

        { generalId: 'dongshengwei_wangyue', factionId: 'ming_d', cityId: 'city_yulin', generalName: '王越', portrait: '/assets/WEI/dongshengwei_wangyue.webp', eliteName: '九边夜不收', eliteTier: 3 },

        { generalId: 'zu_d_yuanchonghuan', factionId: 'ming_d', cityId: 'city_ningyuan', generalName: '袁崇焕', portrait: '/assets/WEI/zu_d_yuanchonghuan.webp', eliteName: '关宁铁骑', eliteTier: 1 },

        { generalId: 'gen_feng_sheng', factionId: 'ming_d', cityId: 'city_jiuquan', generalName: '冯胜', portrait: '/assets/WEI/gen_feng_sheng.webp', eliteName: '河西铁骑', eliteTier: 1 },

        { generalId: 'chijin_qiewangshijia', factionId: 'ming_d', cityId: 'city_chijin', generalName: '且旺失加', portrait: '/assets/WEI/chijin_qiewangshijia.webp', eliteName: '凉州番卫骑手', eliteTier: 4 },

        { generalId: 'nuergan_kangwang', factionId: 'ming_d', cityId: 'city_nuergan', generalName: '康旺', portrait: '/assets/WEI/nuergan_kangwang.webp', eliteName: '奴儿干都司骑', eliteTier: 4 },

        { generalId: 'mao_wenlong_maowenlong', factionId: 'ming_d', cityId: 'city_pidao', generalName: '毛文龙', portrait: '/assets/WEI/mao_wenlong_maowenlong.webp', eliteName: '皮岛东江水师', eliteTier: 2 },

        { generalId: 'gen_kangxi', factionId: 'manzhou_d', cityId: 'city_shenyang', generalName: '康熙', portrait: '/assets/NORTHEAST/gen_kangxi.webp', eliteName: '八旗骁骑', eliteTier: 3 },
        { generalId: 'ying_caojingzong', factionId: 'nan_liang', cityId: 'city_bengbu', generalName: '曹景宗', portrait: '/assets/JIANGNAN/ying_caojingzong.webp', eliteName: '江淮水陆锐师', eliteTier: 2 },
        { generalId: 'yuan_d_tuotuo', factionId: 'yuan_d', cityId: 'city_beijing', generalName: '脱脱', portrait: '/assets/XIANBEI/yuan_d_tuotuo.webp', eliteName: '上都虎贲骑手', eliteTier: 4 },
        { generalId: 'dajin_wanyanchengyu', factionId: 'dajin', cityId: 'city_huining', generalName: '完颜承裕', portrait: '/assets/NORTHEAST/dajin_wanyanchengyu.webp', eliteName: '会宁乌林答骑', eliteTier: 4  },   // 🔴 [2026-10-25 按史] 通远军节度使（巩州，今陇西）、陕西兵马都统副使，野狐岭主帅（《金史·宗室传·承裕》）；巩州无据点 → 取最近同文化据点天水（秦州，同属陇右）；精锐与其本部通远军对应
        { generalId: 'dajin_wanyanheda', factionId: 'dajin', cityId: 'city_huining', generalName: '完颜合达', portrait: '/assets/NORTHEAST/dajin_wanyanheda.webp', eliteName: '金廷亲卫铁骑', eliteTier: 2  },   // 按史：完颜合达在卫州以亲卫军三千破蒙古（《金史·完颜合达传》）
        // 🔴 [2026-10-24 险要补将·镇守] 韩青＝明都指挥，1449 年也先攻紫荆关，死守殉国；普将；精锐「紫荆守军」T4
        { generalId: 'zijing_hanqing', generalName: '韩青', factionId: 'ming_d', cityId: 'city_zijingguan', portrait: '/assets/WEI/ming_d_hanqing.webp', eliteName: '紫荆守军', eliteTier: 4 },
        // 🔴 [2026-10-24 险要补将·镇守] 周遇吉＝明山西总兵，1644 年守宁武关抗李自成，城破殉国（局部殉城，未改大局）；普将；精锐「宁武守军」T4
        { generalId: 'ningwu_zhouyuji', generalName: '周遇吉', factionId: 'ming_d', cityId: 'city_ningwuguan', portrait: '/assets/WEI/ming_d_zhouyuji.webp', eliteName: '宁武守军', eliteTier: 4 },
        { generalId: 'ming_shenyourong', factionId: 'ming_d', cityId: 'city_penghu', generalName: '沈有容', portrait: '/assets/WEI/ming_shenyourong.webp', eliteName: '澎湖水师', eliteTier: 4 },   // 🔴 [2026-10-25 新增] 1604 守澎湖、谕退荷兰韦麻郎（镇守/防御战）；普将；据点澎湖 JIANGNAN 文化
        { generalId: 'ming_d_wuweizhong', factionId: 'ming_d', cityId: 'city_hengyu', generalName: '吴惟忠', portrait: '/assets/WEI/ming_d_wuweizhong.webp', eliteName: '横屿水师', eliteTier: 4 },   // 戚家军部将，1562 横屿之战涉海破倭（参战驻守横屿）
        { generalId: 'ming_d_tanlun', factionId: 'ming_d', cityId: 'city_gubeikou', generalName: '谭纶', portrait: '/assets/WEI/ming_d_tanlun.webp', eliteName: '九边夜不收', eliteTier: 3 },   // 明蓟辽总督，与戚继光同修古北口—山海关边墙（镇守古北口）
    
        { generalId: 'ming_d_gen_39', factionId: 'ming_d', cityId: 'city_liaoyang', generalName: '李如松', portrait: '/assets/WEI/ming_d_gen_39.webp', eliteName: '辽东家丁', eliteTier: 1 },
        { generalId: 'ming_d_gen_663', factionId: 'ming_d', cityId: 'city_zhennanguan', generalName: '张辅', portrait: '/assets/WEI/ming_d_gen_663.webp', eliteName: '征夷锐旅', eliteTier: 1 },
        { generalId: 'ming_d_gen_665', factionId: 'ming_d', cityId: 'city_beijing', generalName: '丘福', portrait: '/assets/WEI/ming_d_gen_665.webp', eliteName: '大明征战锐卒', eliteTier: 4 },
        { generalId: 'ming_d_gen_708', factionId: 'ming_d', cityId: 'city_beijing', generalName: '朱由检', portrait: '/assets/WEI/ming_d_gen_708.webp', eliteName: '大明征战锐卒', eliteTier: 4 },
    ],

    shu: [
    { generalId: 'shu_wangsi', factionId: 'shu', cityId: 'city_maozhou', generalName: '王嗣', portrait: '/assets/BASHU/shu_wangsi.webp', eliteName: '汶山安夷戍卒', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 蜀汉汶山太守（《三国志·杨戏传》）
        { generalId: 'shu_haopu', factionId: 'shu', cityId: 'city_yongzhou_hn', generalName: '郝普', portrait: '/assets/BASHU/shu_haopu.webp', eliteName: '零陵郡守戍兵', eliteTier: 4 },   // 🔴 [2026-11-01 补将] 零陵太守，守城不降（《三国战争史》引《三国志·吕蒙传》：惟零陵太守郝普守城不降）；文化随据点＝JIANGNAN
        { generalId: 'shu_masu', factionId: 'shu', cityId: 'city_chengdu', generalName: '马谡', portrait: '/assets/BASHU/shu_masu.webp', eliteName: '蜀汉连弩士', eliteTier: 3 },   // 🔴 [2026-10-25 按史] 经典战敌将；蜀汉参军，228 街亭大败；据点成都（BASHU）；用势力精锐白毦精兵
        { generalId: 'bfe3_83', cityId: 'city_chengdu', generalName: '李势', portrait: '/assets/BASHU/bfe3_83.webp', factionId: 'chenghan', eliteName: '成汉弩士', eliteTier: 3 },
        { generalId: 'bfe3_80', cityId: 'city_chengdu', generalName: '张微', portrait: '/assets/JIANGNAN/bfe3_80.webp', factionId: 'xijin', eliteName: '益州晋连弩营', eliteTier: 3 },
        { generalId: 'bfe3_2', cityId: 'city_chengdu', generalName: '芦子霸王', portrait: '/assets/BASHU/bfe3_2.webp', factionId: 'gushu', eliteName: '开明王朝武士', eliteTier: 3 },
        // 🔴 [2026-10-20 史实] 岳钟琪＝川陕总督，最知名驻扎成都；据点成都（BASHU）；帝国时代四川军团
        { generalId: 'qinghai_yuezhongqi', cityId: 'city_chengdu', generalName: '岳钟琪', portrait: '/assets/NORTHEAST/qinghai_yuezhongqi.webp', factionId: 'manzhou_d', eliteName: '四川绿营', eliteTier: 1  },   // 按史：岳钟琪统四川绿营提标（《清史稿·岳钟琪传》）

        { generalId: 'shu_liubei', cityId: 'city_chengdu', generalName: '刘备', portrait: '/assets/BASHU/shu_liubei.webp', eliteName: '白毦兵', eliteTier: 1 },

        // 名将双身份：诸葛瞻（据点武将＋剧本敌将）

        { generalId: 'mi_mizhu', factionId: 'shu', cityId: 'city_chengdu', generalName: '麋竺', portrait: '/assets/BASHU/mi_mizhu.webp', eliteName: '东海僮客', eliteTier: 4 },

        { generalId: 'yangzhou_wangping', factionId: 'shu', cityId: 'city_hanzhong', generalName: '王平', portrait: '/assets/BASHU/yangzhou_wangping.webp', eliteName: '无当飞军', eliteTier: 1 },

        { generalId: 'guo_jixin', factionId: 'han_d', cityId: 'city_hulaoguan', generalName: '纪信', portrait: '/assets/CENTRAL/guo_jixin.webp', eliteName: '六郡良家', eliteTier: 3 },

        { generalId: 'zi_changhong', factionId: 'zhou', cityId: 'city_luoyang', generalName: '苌弘', portrait: '/assets/CENTRAL/zi_changhong.webp' , eliteName: '姬周骑兵', eliteTier: 4 },

        { generalId: 'fu_zhou_yanyan', factionId: 'shu', cityId: 'city_chongqing', generalName: '严颜', portrait: '/assets/BASHU/fu_zhou_yanyan.webp', eliteName: '蜀汉连弩士', eliteTier: 3 },

        { generalId: 'lizhou_d_liaohua', factionId: 'shu', cityId: 'city_jianmenguan', generalName: '廖化', portrait: '/assets/BASHU/lizhou_d_liaohua.webp', eliteName: '蜀汉连弩士', eliteTier: 3 },
        { generalId: 'qingqiang_jiangwei', factionId: 'shu', cityId: 'city_jianmenguan', generalName: '姜维', portrait: '/assets/BASHU/qingqiang_jiangwei.webp', eliteName: '陇右北伐选锋', eliteTier: 2 },

        { generalId: 'baishui_yanghuai', factionId: 'donghan', cityId: 'city_baishuiguan', generalName: '杨怀', portrait: '/assets/CENTRAL/baishui_yanghuai.webp', eliteName: '白水关益州弩', eliteTier: 3 },

        { generalId: 'langzhou_zhangfei', factionId: 'shu', cityId: 'city_langzhong_gucheng', generalName: '张飞', portrait: '/assets/BASHU/langzhou_zhangfei.webp', eliteName: '阆中虎步精卒', eliteTier: 2 },

        { generalId: 'sou_gaodingyuan', factionId: 'nanzhong_yijun', cityId: 'city_jianchang', generalName: '高定元', portrait: '/assets/BASHU/sou_gaodingyuan.webp', eliteName: '越嶲叟族矛兵', eliteTier: 4 },   // 🔴 [2026-11-01] 精锐名按 BASHU 远征表正名（原占位「巴蜀弩士」）
        { generalId: 'sou_weiqu', factionId: 'sou', cityId: 'city_jianchang', generalName: '隗渠', portrait: '/assets/BASHU/sou_weiqu.webp', eliteName: '越嶲征战锐卒', eliteTier: 4 },   // 🔴 [2026-12-24 晋级赛补第五将] 苏祁邑君之弟，蜀汉时抗张嶷

        { generalId: 'huizhou_zhugeliang', factionId: 'shu', cityId: 'city_hanzhong', generalName: '诸葛亮', portrait: '/assets/BASHU/huizhou_zhugeliang.webp', eliteName: '元戎弩士', eliteTier: 1 },

        { generalId: 'yueyi_zhangyi', factionId: 'shu', cityId: 'city_yuegui', generalName: '张嶷', portrait: '/assets/BASHU/yueyi_zhangyi.webp', eliteName: '越嶲弩士', eliteTier: 3 },

        { generalId: 'nanzhong_mazhong', factionId: 'shu', cityId: 'city_tuodongcheng', generalName: '马忠', portrait: '/assets/BASHU/nanzhong_mazhong.webp', eliteName: '南中藤甲精兵', eliteTier: 3 },

        { generalId: 'jingmen_zhaoyun', factionId: 'shu', cityId: 'city_chengdu', generalName: '赵云', portrait: '/assets/BASHU/jingmen_zhaoyun.webp', eliteName: '长坂血骑', eliteTier: 3 },

        { generalId: 'chen2_zhaofan', factionId: 'shu', cityId: 'city_guiyang', generalName: '赵范', portrait: '/assets/BASHU/chen2_zhaofan.webp', eliteName: '桂阳郡守步兵', eliteTier: 4 },

        { generalId: 'tang_limi', factionId: 'tang', cityId: 'city_chengdu', generalName: '李宓', portrait: '/assets/CENTRAL/tang_limi.webp', eliteName: '剑南锐士', eliteTier: 4 },
        { generalId: 'daxi_ming_zhangxianzhong', factionId: 'daxi_ming', cityId: 'city_chengdu', generalName: '张献忠', portrait: '/assets/BASHU/daxi_ming_zhangxianzhong.webp', eliteName: '大西老营铁骑', eliteTier: 2 },
        { generalId: 'shu_mengda', factionId: 'shu', cityId: 'city_fangling', generalName: '孟达', portrait: '/assets/BASHU/shu_mengda.webp', eliteName: '房陵守军', eliteTier: 4 },   // 蜀汉宜都太守，后屯房陵、上庸置新城郡（镇守房陵）
        { generalId: 'shu_zhangyi', factionId: 'shu', cityId: 'city_fuling', generalName: '张翼', portrait: '/assets/BASHU/shu_zhangyi.webp', eliteName: '涪陵守军', eliteTier: 4 },   // 蜀汉左车骑将军，历守涪陵、犍为等郡（镇守涪陵）
        { generalId: 'shu_hezhi', factionId: 'shu', cityId: 'city_leshan', generalName: '何祗', portrait: '/assets/BASHU/shu_hezhi.webp', eliteName: '犍为武阳戍卒', eliteTier: 4 },   // 蜀汉犍为太守，治南中、越嶲有声（镇守犍为，治所在今乐山）
        { generalId: 'shu_wulan', factionId: 'shu', cityId: 'city_huixian', generalName: '吴兰', portrait: '/assets/BASHU/shu_wulan.webp', eliteName: '武都氐羌骑兵', eliteTier: 4 },   // 蜀汉将，218 下辨之战与曹洪、曹休对垒于武都（镇守武都）
    
        { generalId: 'shu_gen_245', factionId: 'shu', cityId: 'city_jianmenguan', generalName: '庞统', portrait: '/assets/BASHU/shu_gen_245.webp', eliteName: '蜀汉中军精骑', eliteTier: 3 },
        { generalId: 'shu_gen_246', factionId: 'shu', cityId: 'city_jianmenguan', generalName: '黄忠', portrait: '/assets/JIANGNAN/shu_gen_246.webp', eliteName: '定军锐士', eliteTier: 2 },
        { generalId: 'shu_gen_252', factionId: 'shu', cityId: 'city_jianmenguan', generalName: '法正', portrait: '/assets/BASHU/shu_gen_252.webp', eliteName: '蜀汉中军精骑', eliteTier: 3 },
        { generalId: 'shu_gen_255', factionId: 'shu', cityId: 'city_shangyong', generalName: '刘封', portrait: '/assets/BASHU/shu_gen_255.webp', eliteName: '蜀汉征战锐卒', eliteTier: 4 },
        { generalId: 'shu_gen_259', factionId: 'shu', cityId: 'city_baidicheng2', generalName: '冯习', portrait: '/assets/BASHU/shu_gen_259.webp', eliteName: '蜀汉征战锐卒', eliteTier: 4 },
        { generalId: 'shu_gen_260', factionId: 'shu', cityId: 'city_baidicheng2', generalName: '张南', portrait: '/assets/BASHU/shu_gen_260.webp', eliteName: '蜀汉征战锐卒', eliteTier: 4 },
        { generalId: 'shu_gen_266', factionId: 'shu', cityId: 'city_chengdu', generalName: '李恢', portrait: '/assets/BASHU/shu_gen_266.webp', eliteName: '蜀汉征战锐卒', eliteTier: 4 },
        { generalId: 'shu_gen_271', factionId: 'shu', cityId: 'city_hanzhong', generalName: '陈式', portrait: '/assets/BASHU/shu_gen_271.webp', eliteName: '蜀汉征战锐卒', eliteTier: 4 },
        { generalId: 'shu_gen_273', factionId: 'shu', cityId: 'city_hanzhong', generalName: '魏延', portrait: '/assets/BASHU/shu_gen_273.webp', eliteName: '子午突骑', eliteTier: 2 },
        { generalId: 'shu_gen_274', factionId: 'shu', cityId: 'city_chengdu', generalName: '吴壹', portrait: '/assets/BASHU/shu_gen_274.webp', eliteName: '蜀汉征战锐卒', eliteTier: 4 },
        { generalId: 'shu_gen_286', factionId: 'shu', cityId: 'city_chengdu', generalName: '费祎', portrait: '/assets/BASHU/shu_gen_286.webp', eliteName: '蜀汉中军精骑', eliteTier: 3 },
        { generalId: 'shu_gen_291', factionId: 'shu', cityId: 'city_jianmenguan', generalName: '句安', portrait: '/assets/BASHU/shu_gen_291.webp', eliteName: '蜀汉征战锐卒', eliteTier: 4 },
    ],

    // cheng 阳安：岳钟琪已迁赤斤@赤金堡

    pagan: [{ generalId: 'pagan_anulvtuo', cityId: 'city_pagan', generalName: '阿奴律陀', portrait: '/assets/BURMESE/pagan_anulvtuo.webp', eliteName: '蒲甘披甲象军', eliteTier: 2 }, { generalId: 'pagan_narathihapate', factionId: 'pagan', cityId: 'city_pagan', generalName: '那罗梯诃波帝', portrait: '/assets/BURMESE/pagan_narathihapate.webp', eliteName: '蒲甘象军', eliteTier: 3 }],

    qiuci: [
        { generalId: 'qiuci_baiba', cityId: 'city_yiluolucheng', generalName: '白霸', portrait: '/assets/WESTERN/qiuci_baiba.webp', eliteName: '龟兹精兵', eliteTier: 3 },
        { generalId: 'qiuci_gen_191', factionId: 'qiuci', cityId: 'city_yiluolucheng', generalName: '白英', portrait: '/assets/WESTERN/qiuci_gen_191.webp', eliteName: '龟兹征战锐卒', eliteTier: 4 },
        { generalId: 'qiuci_shouling', factionId: 'qiuci', cityId: 'city_yiluolucheng', generalName: '龟兹武将', portrait: '/assets/WESTERN/qiuci_shouling.webp', eliteName: '龟兹卫戍锐卒', eliteTier: 4 },   // 原写「姑墨石城守将」
    ],

    // 🔴 [2026-11-03 主人令「还是单独算势力吧，没有打过仗的，可以旗号，颜色一致」] 同系政权单独成势力，旗号/颜色随本家
    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 guge 块已并入 tubo

    tubo: [

        { generalId: 'tubo_songzanganbu', cityId: 'city_luoxie', generalName: '松赞干布', portrait: '/assets/TIBET/tubo_songzanganbu.webp', eliteName: '吐蕃大纛军', eliteTier: 1 },

        // 🔴 [2026-10-20 经典战规则] 悉诺逻恭禄＝吐蕃名将（727 攻瓜州，被张守珪疑兵击退）→ 逻些·吐蕃；名将；立绘留空

        { generalId: 'tubo_xinuoluo', cityId: 'city_taijinaier', generalName: '悉诺逻恭禄', portrait: '/assets/TIBET/tubo_xinuoluo.webp', eliteName: '尚论铁甲骑', eliteTier: 1 },

        // 🔴 [2026-10-20 经典战规则] 论莽热＝801 维州之战吐蕃主帅（被韦皋围歼）→ 逻些·吐蕃；普将；立绘留空

        { generalId: 'tubo_lunmangre', cityId: 'city_luoxie', generalName: '论莽热', portrait: '/assets/TIBET/tubo_lunmangre.webp', eliteName: '吐蕃骑兵', eliteTier: 4 },


        { generalId: 'jiantang_sangjiejia', factionId: 'ganden', cityId: 'city_luoxie', generalName: '桑杰嘉措', portrait: '/assets/TIBET/jiantang_sangjiejiacuo.webp', eliteName: '甘丹代本骑兵', eliteTier: 4 },

        { generalId: 'gongbu_gongbumangbuzhi', factionId: 'tubo', cityId: 'city_nichi', generalName: '工布莽布支', portrait: '/assets/TIBET/gongbu_gongbumangbuzhi.webp', eliteName: '吐蕃骑兵', eliteTier: 4 },


        { generalId: 'gar_lunqinling', factionId: 'tubo', cityId: 'city_dafeichuan', generalName: '论钦陵', portrait: '/assets/TIBET/gar_lunqinling.webp', eliteName: '吐蕃大纛军', eliteTier: 1 },

    
        { generalId: 'tubo_gen_464', factionId: 'tubo', cityId: 'city_fusicheng', generalName: '勃论赞刃', portrait: '/assets/TIBET/tubo_gen_464.webp', eliteName: '吐蕃征战锐卒', eliteTier: 4 },
        { generalId: 'tubo_gen_466', factionId: 'tubo', cityId: 'city_qingtang', generalName: '麹莽布支', portrait: '/assets/TIBET/tubo_gen_466.webp', eliteName: '吐蕃征战锐卒', eliteTier: 4 },
        { generalId: 'tubo_gen_469', factionId: 'tubo', cityId: 'city_qingtang', generalName: '坌达延', portrait: '/assets/TIBET/tubo_gen_469.webp', eliteName: '吐蕃征战锐卒', eliteTier: 4 },
        { generalId: 'tubo_gen_480', factionId: 'tubo', cityId: 'city_qingtang', generalName: '悉末朗', portrait: '/assets/TIBET/tubo_gen_480.webp', eliteName: '吐蕃征战锐卒', eliteTier: 4 },
        { generalId: 'tubo_gen_486', factionId: 'tubo', cityId: 'city_qingtang', generalName: '铁刃悉诺罗', portrait: '/assets/TIBET/tubo_gen_486.webp', eliteName: '吐蕃征战锐卒', eliteTier: 4 },
        { generalId: 'tubo_gen_493', factionId: 'tubo', cityId: 'city_luoxie', generalName: '尚结息', portrait: '/assets/TIBET/tubo_gen_493.webp', eliteName: '吐蕃征战锐卒', eliteTier: 4 },
        { generalId: 'tubo_gen_494', factionId: 'tubo', cityId: 'city_qingtang', generalName: '尚悉结', portrait: '/assets/TIBET/tubo_gen_494.webp', eliteName: '吐蕃征战锐卒', eliteTier: 4 },
        { generalId: 'tubo_gen_499', factionId: 'tubo', cityId: 'city_qingtang', generalName: '尚结赞', portrait: '/assets/TIBET/tubo_gen_499.webp', eliteName: '吐蕃重甲骑', eliteTier: 2 },
        { generalId: 'tubo_gen_500', factionId: 'tubo', cityId: 'city_wuwei', generalName: '尚绮心儿', portrait: '/assets/TIBET/tubo_gen_500.webp', eliteName: '吐蕃征战锐卒', eliteTier: 4 },
        { generalId: 'tubo_gen_503', factionId: 'tubo', cityId: 'city_dayan', generalName: '乞藏遮遮', portrait: '/assets/TIBET/tubo_gen_503.webp', eliteName: '吐蕃征战锐卒', eliteTier: 4 },
        { generalId: 'tubo_gen_525', factionId: 'tubo', cityId: 'city_ledou', generalName: '尚婢婢', portrait: '/assets/TIBET/tubo_gen_525.webp', eliteName: '吐蕃中军精骑', eliteTier: 3 },
        { generalId: 'tubo_shouling', factionId: 'tubo', cityId: 'city_luoxie', generalName: '吐蕃武将', portrait: '/assets/TIBET/tubo_shouling.webp', eliteName: '吐蕃卫戍锐卒', eliteTier: 4 },   // 原写「九曲守帅」
        { generalId: 'tubo_shouling_2', factionId: 'tubo', cityId: 'city_luoxie', generalName: '吐蕃武将', portrait: '/assets/TIBET/tubo_shouling_2.webp', eliteName: '吐蕃卫戍锐卒营', eliteTier: 4 },   // 原写「吐蕃陇右守将」
    ],

    menggu_d: [
        { generalId: 'bfe_qutlugh_khwaja', factionId: 'menggu_d', cityId: 'city_almaliq', generalName: '忽都鲁火者', portrait: '/assets/MONGOL/bfe_qutlugh_khwaja.webp', eliteName: '弓月骑兵', eliteTier: 4 },   // 🔴 [2026-10-25 按史] 经典战敌将；察合台宗王，1303 攻德里不克；库无察合台汗国势力，以 menggu_d 蒙古代表；据点弓月城/阿力麻里（CENTRAL_ASIA）
        // 🔴 [2026-10-20 经典战规则] 却图汗＝喀尔喀蒙古却图汗（1637 青海湖被固始汗击败处死）；库无喀尔喀却图部势力，借蒙古（报告）；帝国时代喀尔喀军团；立绘留空

        { generalId: 'menggu_d_chengjisihan', factionId: 'menggu_d', cityId: 'city_sangguer', generalName: '成吉思汗', portrait: '/assets/MONGOL/menggu_d_chengjisihan.webp', eliteName: '怯薛军', eliteTier: 0 },

        // 🔴 [2026-10-20 经典战规则] 蒙哥＝蒙古大汗（1259 攻钓鱼城，死于城下）→ 哈拉和林·蒙古；名将；封建×蒙古＝封建时代突厥军团；立绘留空

        { generalId: 'menggu_d_mongke', cityId: 'city_karakorum', generalName: '蒙哥', portrait: '/assets/MONGOL/menggu_d_mongke.webp', eliteName: '哈拉和林骑', eliteTier: 2 },

        { generalId: 'mengwu_hebulehan', factionId: 'menggu_d', cityId: 'city_sangguer', generalName: '合不勒', portrait: '/assets/MONGOL/mengwu_hebulehan.webp', eliteName: '乞颜部游牧骑', eliteTier: 4  },   // 按史：合不勒为蒙古部首位称汗者（12 世纪前期），无怯薛

        { generalId: 'kiyad_yesugai', factionId: 'menggu_d', cityId: 'city_sangguer', generalName: '也速该', portrait: '/assets/MONGOL/kiyad_yesugai.webp', eliteName: '乞颜部游牧骑', eliteTier: 4  },   // 按史：也速该为乞颜部首领、成吉思汗之父，卒时怯薛尚未成立

        { generalId: 'jalair_muhuali', factionId: 'menggu_d', cityId: 'city_kerulen', generalName: '木华黎', portrait: '/assets/MONGOL/jalair_muhuali.webp', eliteName: '探马赤军', eliteTier: 1  },   // 按史：木华黎受命经略中原，所统为探马赤军（《元史·木华黎传》）

        { generalId: 'borjigin_tuolei', factionId: 'menggu_d', cityId: 'city_sangguer', generalName: '拖雷', portrait: '/assets/MONGOL/borjigin_tuolei.webp', eliteName: '雪你惕铁骑', eliteTier: 1 },

        { generalId: 'wuliangha_subutai', factionId: 'menggu_d', cityId: 'city_kulun', generalName: '速不台', portrait: '/assets/MONGOL/wuliangha_subutai.webp', eliteName: '兀良哈骑', eliteTier: 1  },   // 按史：速不台为兀良合（兀良哈）部人，本部部族千户骑兵（《元史·速不台传》）

        { generalId: 'manghuti_weidaer', factionId: 'menggu_d', cityId: 'city_sangguer', generalName: '畏答儿', portrait: '/assets/MONGOL/manghuti_weidaer.webp', eliteName: '忙兀部突骑兵', eliteTier: 4  },   // 按史：畏答儿为忙兀（忙忽惕）部首领，本部部族兵（《元史·畏答儿传》）

        { generalId: 'ogodei_chuoermahan', factionId: 'menggu_d', cityId: 'city_karakorum', generalName: '绰儿马罕', portrait: '/assets/MONGOL/ogodei_chuoermahan.webp', eliteName: '雪你惕铁骑', eliteTier: 1  },   // 按史：绰儿马罕为雪你惕部人，西征统本部落军（《史集》）

        { generalId: 'bfe_youxian', factionId: 'menggu_d', cityId: 'city_xiangyang', generalName: '游显', portrait: '/assets/MONGOL/bfe_youxian.webp', eliteName: '襄阳新附戍兵', eliteTier: 4 },
        { generalId: 'bfe_umar', factionId: 'yuan_d', cityId: 'city_hailing', generalName: '乌马儿', portrait: '/assets/XIANBEI/bfe_umar.webp', eliteName: '元军水师', eliteTier: 3 },   // 🔴 [2026-10-26 按史] 至元十三年（1276）以万户从阿术攻宋、受命守泰州（今江苏泰州＝海陵，江南文化）；原晋兴（邕州）是「无对应城取最近同文化城」兜底，非其驻扎地（《新元史·乌马儿传》）
        { generalId: 'bfe_chagatai', factionId: 'menggu_d', cityId: 'city_almaliq', generalName: '察合台', portrait: '/assets/MONGOL/bfe_chagatai.webp', eliteName: '伊犁千户骑', eliteTier: 2 },

    
        { generalId: 'menggu_d_gen_620', factionId: 'menggu_d', cityId: 'city_xinghe', generalName: '石抹明安', portrait: '/assets/MONGOL/menggu_d_gen_620.webp', eliteName: '蒙古中军精骑', eliteTier: 3 },
        { generalId: 'menggu_d_gen_623', factionId: 'menggu_d', cityId: 'city_zhedi', generalName: '赤老温', portrait: '/assets/MONGOL/menggu_d_gen_623.webp', eliteName: '蒙古征战锐卒', eliteTier: 4 },
        { generalId: 'menggu_d_gen_625', factionId: 'menggu_d', cityId: 'city_zhaoge', generalName: '塔察儿', portrait: '/assets/MONGOL/menggu_d_gen_625.webp', eliteName: '蒙古中军精骑', eliteTier: 3 },
        // ── 2026-11-26 UU 九幕 v3 补将（立绘留空，走 67 文化池）──
        { generalId: 'menggu_d_salita', factionId: 'menggu_d', cityId: 'city_liaoyang', generalName: '撒礼塔', portrait: '/assets/MONGOL/menggu_d_salita.webp', eliteName: '蒙古征战锐卒', eliteTier: 4 },   // 1231 征高丽都元帅；挂 evt_1887 出发点辽阳（UU 2026-11-26）
        { generalId: 'menggu_d_baiju', factionId: 'menggu_d', cityId: 'city_dabulishi', generalName: '拜住', portrait: '/assets/MONGOL/menggu_d_baiju.webp', eliteName: '蒙古中军精骑', eliteTier: 3 },   // 1243 克塞山；驻波斯，挂大不里士
        { generalId: 'menggu_d_wulianghetai', factionId: 'menggu_d', cityId: 'city_tuodongcheng', generalName: '兀良合台', portrait: '/assets/MONGOL/menggu_d_wulianghetai.webp', eliteName: '兀良哈骑', eliteTier: 1 },   // 1258 洮江平厉原；自云南出师
    ],

    bohai: [

        { generalId: 'bohai_dazuorong', cityId: 'city_aodongcheng', generalName: '大祚荣', portrait: '/assets/NORTHEAST/bohai_dazuorong.webp', eliteName: '东牟山靺鞨骑', eliteTier: 2 },

        // 🔴 [2026-10-20 经典战规则] 大諲撰＝渤海末王（926 辽太祖攻灭忽汗城）→ 龙泉府·渤海；普将；立绘留空

        { generalId: 'bohai_dayinzhuan', cityId: 'city_ningan', generalName: '大諲撰', portrait: '/assets/NORTHEAST/bohai_dayinzhuan.webp', eliteName: '渤海骑手', eliteTier: 4 },

        { generalId: 'luzhou_zhangwenxiu', factionId: 'bohai', cityId: 'city_yalu', generalName: '张文休', portrait: '/assets/NORTHEAST/luzhou_zhangwenxiu.webp', eliteName: '渤海骑手', eliteTier: 4 },

    ],

    goryeo: [

        { generalId: 'goryeo_jianghanzan', cityId: 'city_kaesong', generalName: '姜邯赞', portrait: '/assets/KOREA/goryeo_jianghanzan.webp', eliteName: '高丽神骑旅', eliteTier: 2 },
        { generalId: 'woju_yinguan', factionId: 'goryeo', cityId: 'city_hamhung', generalName: '尹瓘', portrait: '/assets/KOREA/woju_yinguan.webp', eliteName: '别武班', eliteTier: 4 },
        { generalId: 'goryeo_piaoxi', factionId: 'goryeo', cityId: 'city_guizhou', generalName: '朴犀', portrait: '/assets/KOREA/goryeo_piaoxi.webp', eliteName: '龟州守军', eliteTier: 3 },   // 高丽龟州守将，1231年拒蒙古围城（《高丽史·朴犀传》）

        { generalId: 'ssangseong_cuiying', factionId: 'goryeo', cityId: 'city_kaesong', generalName: '崔莹', portrait: '/assets/KOREA/ssangseong_cuiying.webp', eliteName: '高丽神骑旅', eliteTier: 2 },

        { generalId: 'ssangseong_lizichun', factionId: 'goryeo', cityId: 'city_cheollyeong', generalName: '李子春', portrait: '/assets/KOREA/ssangseong_lizichun.webp', eliteName: '别武班', eliteTier: 4 },

        { generalId: 'bfe_wanggeon', factionId: 'goryeo', cityId: 'city_kaesong', generalName: '松岳王建', portrait: '/assets/KOREA/bfe_wanggeon.webp', eliteName: '高丽神骑旅', eliteTier: 2 },
    
        { generalId: 'goryeo_gen_571', factionId: 'goryeo', cityId: 'city_pyongyang', generalName: '大道秀', portrait: '/assets/KOREA/goryeo_gen_571.webp', eliteName: '高丽中军精骑', eliteTier: 3 },
        { generalId: 'goryeo_gen_573', factionId: 'goryeo', cityId: 'city_kaesong', generalName: '康兆', portrait: '/assets/KOREA/goryeo_gen_573.webp', eliteName: '高丽征战锐卒', eliteTier: 4 },
    ],

    yamato: [
        { generalId: 'yamato_gen_453', factionId: 'yamato', cityId: 'city_taizaifu', generalName: '阿倍比罗夫', portrait: '/assets/JAPAN/yamato_gen_453.webp', eliteName: '大和征战锐卒', eliteTier: 4 },
        // 701年以后（坂上田村麻吕 758–811）从 yamato 改挂到日本（riben）
        { generalId: 'yamato_sakanouenotamuramaro', factionId: 'yamato', cityId: 'city_kyoto', generalName: '田村麻吕', portrait: '/assets/JAPAN/yamato_sakanouenotamuramaro.webp', eliteName: '坂上征夷师', eliteTier: 2 },
    ],
    ashikaga: [
        { generalId: 'ashikaga_zulizunshi', cityId: 'city_kyoto', generalName: '足利尊氏', portrait: '/assets/JAPAN/ashikaga_zulizunshi.webp', eliteName: '室町奉公众骑', eliteTier: 2 },
        // 🔴 [2026-10-20 经典战规则] 明智光秀＝织田家臣（1582 本能寺之变后山崎败死）；库无明智势力，借室町（京都，报告）；城堡时代幕府军团；立绘留空
    ],

    tiemuer: [
        { generalId: 'tiemuer_tiemuer', cityId: 'city_samaerhan', generalName: '帖木儿', portrait: '/assets/CENTRAL_ASIA/tiemuer_tiemuer.webp', eliteName: '撒马尔罕铁骑', eliteTier: 1 },
        { generalId: 'tiemuer_gen_680', factionId: 'tiemuer', cityId: 'city_helate_city', generalName: '卜撒因', portrait: '/assets/CENTRAL_ASIA/tiemuer_gen_680.webp', eliteName: '帖木征战锐卒', eliteTier: 4 },
    ],

    siam: [
        { generalId: 'siam_nalixuan', cityId: 'city_ayutthaya', generalName: '纳黎萱', portrait: '/assets/KHMER/siam_nalixuan.webp', eliteName: '暹罗御前象阵', eliteTier: 2 },
        { generalId: 'bfe_mahathammaracha', factionId: 'siam', cityId: 'city_ayutthaya', generalName: '玛欣他拉', portrait: '/assets/KHMER/bfe_mahathammaracha.webp', eliteName: '暹罗战象', eliteTier: 3 },
        { generalId: 'siam_uthong', factionId: 'siam', cityId: 'city_ayutthaya', generalName: '乌通王', portrait: '/assets/KHMER/siam_uthong.webp', eliteName: '阿瑜陀耶开国象兵', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「把加泰罗尼亚、科林斯、马拉塔、暹罗、马楚的武将也补上」] 阿瑜陀耶开国之君，1352年围攻吴哥；胜仗细节与敌帅未核实，从普将；立绘待主人画
        { generalId: 'siam_samphraya', factionId: 'siam', cityId: 'city_ayutthaya', generalName: '波隆摩罗阇二世', portrait: '/assets/KHMER/siam_samphraya.webp', eliteName: '吴哥远征军', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「把加泰罗尼亚、科林斯、马拉塔、暹罗、马楚的武将也补上」] 相传1431年攻破吴哥，高棉由此迁都；敌帅失载，从普将；立绘待主人画
        { generalId: 'siam_kosalek', factionId: 'siam', cityId: 'city_ayutthaya', generalName: '科沙勒', portrait: '/assets/KHMER/siam_kosalek.webp', eliteName: '清迈远征军', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「把加泰罗尼亚、科林斯、马拉塔、暹罗、马楚的武将也补上」] 那莱王麾下统兵大臣，1660至1672年领兵，参与缅暹战争；具名战役未核实，从普将；立绘待主人画
    ],

    shang: [

        { generalId: 'shang_fuhao', cityId: 'city_anyang', generalName: '妇好', portrait: '/assets/CENTRAL/shang_fuhao.webp' , eliteName: '殷商三千甲士', eliteTier: 2 },

        { generalId: 'yin_dixin', cityId: 'city_zhaoge', generalName: '子受', portrait: '/assets/CENTRAL/yin_dixin.webp', factionId: 'shang'  , eliteName: '虎贲多射', eliteTier: 2 },

        { generalId: 'bfe3_71', factionId: 'yuan_shao', cityId: 'city_anyang', generalName: '袁绍', portrait: '/assets/WEI/bfe3_71.webp' , eliteName: '大戟士', eliteTier: 2},   // 按史：大戟士为袁绍帐下重甲步兵；界桥先登由麴义亲统，先登营归麴义，不再主将混挂（《后汉书·袁绍传》裴注《英雄记》）。
        { generalId: 'bfe3_88', factionId: 'fushi', cityId: 'city_anyang', generalName: '苻融', portrait: '/assets/CENTRAL/bfe3_88.webp' , eliteName: '前秦卫军', eliteTier: 3},
    ],

    min: { generalId: 'min_wangshenzhi', cityId: 'city_fuzhou', generalName: '王审知', portrait: '/assets/HUGUANG/min_wangshenzhi.webp', eliteName: '控鹤都', eliteTier: 4 },

    // 🔴 [2026-11-03 主人令「历史上称他们是西凉军…就叫西凉军，旗号董。和西凉势力也是分开的」]
    //    董卓、华雄原挂西凉（yangguan＝李暠西凉国，400 年）—— 不是他们的政权；汉末董卓集团史称西凉军，单独成势力
    xiliangjun: [
        { generalId: 'lushui_dongzhuo', factionId: 'xiliangjun', cityId: 'city_luoyang', generalName: '董卓', portrait: '/assets/HEXI/lushui_dongzhuo.webp', eliteName: '飞熊锐军', eliteTier: 3 },
        { generalId: 'bfe3_69', factionId: 'xiliangjun', cityId: 'city_guangchengguan', generalName: '华雄', portrait: '/assets/HEXI/bfe3_69.webp' , eliteName: '飞熊锐军', eliteTier: 3},
    
        { generalId: 'xiliangjun_gen_220', factionId: 'xiliangjun', cityId: 'city_luoyang', generalName: '牛辅', portrait: '/assets/HEXI/xiliangjun_gen_220.webp', eliteName: '西凉征战锐卒', eliteTier: 4 },
        { generalId: 'xiliangjun_gen_221', factionId: 'xiliangjun', cityId: 'city_luoyang', generalName: '徐荣', portrait: '/assets/HEXI/xiliangjun_gen_221.webp', eliteName: '西凉铁骑', eliteTier: 1 },
        { generalId: 'xiliangjun_gen_222', factionId: 'xiliangjun', cityId: 'city_luoyang', generalName: '胡轸', portrait: '/assets/HEXI/xiliangjun_gen_222.webp', eliteName: '西凉征战锐卒', eliteTier: 4 },
        { generalId: 'xiliangjun_gen_223', factionId: 'xiliangjun', cityId: 'city_hanguguan', generalName: '李傕', portrait: '/assets/HEXI/xiliangjun_gen_223.webp', eliteName: '西凉征战锐卒', eliteTier: 4 },
        { generalId: 'xiliangjun_gen_224', factionId: 'xiliangjun', cityId: 'city_hanguguan', generalName: '郭汜', portrait: '/assets/HEXI/xiliangjun_gen_224.webp', eliteName: '西凉征战锐卒', eliteTier: 4 },
        { generalId: 'xiliangjun_gen_225', factionId: 'xiliangjun', cityId: 'city_nanyang', generalName: '贾诩', portrait: '/assets/HEXI/xiliangjun_gen_225.webp', eliteName: '西凉中军精骑', eliteTier: 3 },
        { generalId: 'xiliangjun_gen_229', factionId: 'xiliangjun', cityId: 'city_nanyang', generalName: '张绣', portrait: '/assets/HEXI/xiliangjun_gen_229.webp', eliteName: '西凉征战锐卒', eliteTier: 4 },
    ],

    han_d: [
    { generalId: 'han_d_yiquanguo', factionId: 'han_d', cityId: 'city_haomen', generalName: '义渠安国', portrait: '/assets/CENTRAL/han_d_yiquanguo.webp', eliteName: '浩亹戍骑', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 神爵元年骑都尉将骑三千屯备羌于浩亹
    { generalId: 'han_d_wangji', factionId: 'han_d', cityId: 'city_linqiong', generalName: '王吉', portrait: '/assets/CENTRAL/han_d_wangji.webp', eliteName: '临邛铁官戍卒', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 临邛令（《史记·司马相如列传》）
        { generalId: 'han_d_pengyue', factionId: 'han_d', cityId: 'city_dingtao', generalName: '彭越', portrait: '/assets/CENTRAL/han_d_pengyue.webp', eliteName: '钜野泽游击卒', eliteTier: 4 },   // 🔴 [2026-11-01 补将] 梁王都定陶；据点=定陶（空据点补将）；文化随据点＝CENTRAL
        { generalId: 'han_d_wuyang', factionId: 'han_d', cityId: 'city_chenzhou2', generalName: '吴阳', portrait: '/assets/CENTRAL/han_d_wuyang.webp', eliteName: '沅陵戍卒', eliteTier: 4 },   // 🔴 [2026-11-01 补将] 汉沅陵侯，长沙王吴芮之后，居沅陵（黔中故地）；文化随据点＝JIANGNAN
        { generalId: 'han_d_sunang', factionId: 'han_d', cityId: 'city_xiaoguan', generalName: '孙卬', portrait: '/assets/CENTRAL/han_d_sunang.webp', eliteName: '北地戍卒', eliteTier: 4 },   // 🔴 [2026-11-01 补将] 汉北地都尉，前166 匈奴入萧关力战殉职（《西汉军事史》：突入朝那、萧关…斩杀都尉孙卬）；文化随据点＝CENTRAL

        { generalId: 'han_d_liubang', cityId: 'city_hanzhong', generalName: '刘邦', portrait: '/assets/CENTRAL/han_d_liubang.webp', eliteName: '汉中郎中铁骑', eliteTier: 1 },

        // 名将双身份：李广利（据点武将＋剧本敌将）

        { generalId: 'bfe3_36', cityId: 'city_changan', generalName: '李广利', portrait: '/assets/CENTRAL/bfe3_36.webp', eliteName: '属国胡骑', eliteTier: 3 },   // 🔴 [2026-10-24 主人纠错] 李广利＝汉将（中原/华夏文化），奥什（贰师城）是西域文化，同文化硬约束第一 → 不能放奥什，回长安；出征地只能在同文化前提下才作依据

        { generalId: 'xianyu_hanxin', factionId: 'han_d', cityId: 'city_linzi', generalName: '韩信', portrait: '/assets/CENTRAL/xianyu_hanxin.webp', eliteName: '汉军材官', eliteTier: 1 },

        { generalId: 'huaiyang_zhouyafu', factionId: 'han_d', cityId: 'city_changan', generalName: '周亚夫', portrait: '/assets/CENTRAL/huaiyang_zhouyafu.webp', eliteName: '细柳营', eliteTier: 1 },

        { generalId: 'guide_d_xiaohe', factionId: 'han_d', cityId: 'city_yongcheng', generalName: '萧何', portrait: '/assets/CENTRAL/guide_d_xiaohe.webp', eliteName: '沛县元从', eliteTier: 4 },

        { generalId: 'qiong_rengui', factionId: 'qiong', cityId: 'city_jianchang', generalName: '任贵', portrait: '/assets/BASHU/qiong_rengui.webp', eliteName: '邛谷弩士', eliteTier: 3 },

        { generalId: 'zhuoshi_gaopian', factionId: 'tang', cityId: 'city_tianshui', generalName: '高骈', portrait: '/assets/CENTRAL/zhuoshi_gaopian.webp', eliteName: '静海军破蛮师', eliteTier: 2  },   // 按史：高骈镇西川，发步骑五千追南诏至大渡河（《资治通鉴·卷二五二》）

        { generalId: 'weiming_weiminglinggong', factionId: 'dangxiang', cityId: 'city_jilusai', generalName: '嵬名山', portrait: '/assets/HEXI/weiming_weiminglinggong.webp', eliteName: '擒生军', eliteTier: 4 },

        { generalId: 'shuofang_sujian', cityId: 'city_quyancheng', generalName: '苏建', portrait: '/assets/CENTRAL/shuofang_sujian.webp', factionId: 'han_d', eliteName: '期门骑', eliteTier: 4 },

        { generalId: 'dongsheng_weishang', factionId: 'han_d', cityId: 'city_chilechuan', generalName: '魏尚', portrait: '/assets/CENTRAL/dongsheng_weishang.webp', eliteName: '九原骑兵', eliteTier: 4 },

        { generalId: 'lanzhou_zhaochongguo', factionId: 'han_d', cityId: 'city_lanzhou', generalName: '赵充国', portrait: '/assets/CENTRAL/lanzhou_zhaochongguo.webp', eliteName: '金城破羌屯骑', eliteTier: 2 },
        { generalId: 'xining_yangyingju', cityId: 'city_lanzhou', generalName: '杨应琚', portrait: '/assets/NORTHEAST/xining_yangyingju.webp', factionId: 'manzhou_d', eliteName: '陕甘督标', eliteTier: 4  },   // 按史：杨应琚统陕甘绿营督标（《清史稿·杨应琚传》）

        { generalId: 'xiutu_jinridi', factionId: 'han_d', cityId: 'city_changan', generalName: '金日磾', portrait: '/assets/CENTRAL/xiutu_jinridi.webp', eliteName: '六郡良家', eliteTier: 3 },

        { generalId: 'quli_chentang', factionId: 'han_d', cityId: 'city_luntai', generalName: '陈汤', portrait: '/assets/CENTRAL/quli_chentang.webp', eliteName: '西域破郅支营', eliteTier: 2 },
        { generalId: 'bfe3_45', cityId: 'city_luntai', generalName: '郑吉', portrait: '/assets/CENTRAL/bfe3_45.webp', factionId: 'han_d', eliteName: '期门骑', eliteTier: 4 },

        { generalId: 'guangwu_xinwuxian', factionId: 'han_d', cityId: 'city_lingju', generalName: '辛武贤', portrait: '/assets/CENTRAL/guangwu_xinwuxian.webp', eliteName: '河西破羌铁骑', eliteTier: 1 },

        { generalId: 'ningkou_liling', factionId: 'han_d', cityId: 'city_zhangye', generalName: '李陵', portrait: '/assets/CENTRAL/ningkou_liling.webp', eliteName: '期门骑', eliteTier: 4 },

        { generalId: 'yanzhou_zhongshiheng', factionId: 'song', cityId: 'city_fangqu', generalName: '种世衡', portrait: '/assets/CENTRAL/yanzhou_zhongshiheng.webp', eliteName: '西北种家铁骑', eliteTier: 2 },

        { generalId: 'cangsong_machao', factionId: 'shu', cityId: 'city_chengdu', generalName: '马超', portrait: '/assets/BASHU/cangsong_machao.webp', eliteName: '西凉锦马铁骑', eliteTier: 2 },

        { generalId: 'bfe3_18', factionId: 'zhao', cityId: 'city_jingxingguan', generalName: '陈馀', portrait: '/assets/WEI/bfe3_18.webp', eliteName: '赵边骑', eliteTier: 2 },
        { generalId: 'zhao_pangnuan', factionId: 'zhao', cityId: 'city_handan', generalName: '庞煖', portrait: '/assets/CENTRAL/zhao_pangnuan.webp', eliteName: '赵北边精骑', eliteTier: 3 },   // 赵将，前241率合纵攻秦于蕞（《史记·赵世家》）
        { generalId: 'zhao_gerong', cityId: 'city_hejian', generalName: '葛荣', portrait: '/assets/WEI/zhao_gerong.webp', factionId: 'liuzhen', eliteName: '葛荣义军', eliteTier: 3 },
        { generalId: 'wei_wuqi', factionId: 'wei', cityId: 'city_xiayangdu', generalName: '吴起', portrait: '/assets/WEI/wei_wuqi.webp' , eliteName: '魏武卒', eliteTier: 0 },
        // 🔴 [2026-10-25 险要补将·镇守] 李息＝汉武帝元鼎六年与徐自为营筑阳关、玉门关，屯兵镇守丝路南道；普将；精锐「阳关戍卒」T4
        { generalId: 'yangguan_lixi', generalName: '李息', factionId: 'han_d', cityId: 'city_lintao', portrait: '/assets/CENTRAL/han_d_lixi.webp', eliteName: '阳关戍卒', eliteTier: 4 },
        { generalId: 'han_lubode', factionId: 'han_d', cityId: 'city_juyansai', generalName: '路博德', portrait: '/assets/CENTRAL/han_lubode.webp', eliteName: '居延戍卒', eliteTier: 4 },   // 汉伏波将军：元鼎六年与公孙贺出九原，筑遮虏障、屯守居延边塞（镇守遮虏障）
    
        { generalId: 'han_d_gen_7', factionId: 'han_d', cityId: 'city_luntai', generalName: '甘延寿', portrait: '/assets/CENTRAL/han_d_gen_7.webp', eliteName: '西域义从', eliteTier: 2 },
        { generalId: 'han_d_gen_48', factionId: 'han_d', cityId: 'city_changan', generalName: '柴武', portrait: '/assets/CENTRAL/han_d_gen_48.webp', eliteName: '棘蒲锐士', eliteTier: 2 },
        { generalId: 'han_d_gen_49', factionId: 'han_d', cityId: 'city_changan', generalName: '樊哙', portrait: '/assets/CENTRAL/han_d_gen_49.webp', eliteName: '刘汉中军精骑', eliteTier: 3 },
        { generalId: 'han_d_gen_73', factionId: 'han_d', cityId: 'city_shengle', generalName: '公孙贺', portrait: '/assets/CENTRAL/han_d_gen_73.webp', eliteName: '刘汉征战锐卒', eliteTier: 4 },
        { generalId: 'han_d_gen_74', factionId: 'han_d', cityId: 'city_dunhuang', generalName: '赵破奴', portrait: '/assets/CENTRAL/han_d_gen_74.webp', eliteName: '楼兰轻骑', eliteTier: 2 },
        { generalId: 'han_d_gen_75', factionId: 'han_d', cityId: 'city_hongzhou', generalName: '杨仆', portrait: '/assets/CENTRAL/han_d_gen_75.webp', eliteName: '楼船水师', eliteTier: 2 },
        { generalId: 'han_d_gen_78', factionId: 'han_d', cityId: 'city_kuaiji', generalName: '韩说', portrait: '/assets/CENTRAL/han_d_gen_78.webp', eliteName: '刘汉征战锐卒', eliteTier: 4 },
        { generalId: 'han_d_gen_79', factionId: 'han_d', cityId: 'city_hongzhou', generalName: '王温舒', portrait: '/assets/CENTRAL/han_d_gen_79.webp', eliteName: '刘汉征战锐卒', eliteTier: 4 },
        { generalId: 'han_d_gen_81', factionId: 'han_d', cityId: 'city_liaoyang', generalName: '荀彘', portrait: '/assets/CENTRAL/han_d_gen_81.webp', eliteName: '刘汉征战锐卒', eliteTier: 4 },
        { generalId: 'han_d_gen_82', factionId: 'han_d', cityId: 'city_dunhuang', generalName: '上官桀', portrait: '/assets/CENTRAL/han_d_gen_82.webp', eliteName: '刘汉征战锐卒', eliteTier: 4 },
        { generalId: 'han_d_gen_84', factionId: 'han_d', cityId: 'city_chigucheng', generalName: '常惠', portrait: '/assets/CENTRAL/han_d_gen_84.webp', eliteName: '刘汉中军丙营', eliteTier: 3 },
        { generalId: 'han_d_gen_86', factionId: 'han_d', cityId: 'city_luntai', generalName: '司马熹', portrait: '/assets/CENTRAL/han_d_gen_86.webp', eliteName: '刘汉征战锐卒', eliteTier: 4 },
        { generalId: 'han_d_gen_88', factionId: 'han_d', cityId: 'city_loulan', generalName: '冯奉世', portrait: '/assets/CENTRAL/han_d_gen_88.webp', eliteName: '莎车义从', eliteTier: 2 },
        { generalId: 'han_d_gen_247', factionId: 'yizhou_mu', cityId: 'city_chengdu', generalName: '张任', portrait: '/assets/CENTRAL/han_d_gen_247.webp', eliteName: '刘汉镇军戊营', eliteTier: 4 },
        { generalId: 'han_d_gen_248', factionId: 'yizhou_mu', cityId: 'city_chengdu', generalName: '刘璋', portrait: '/assets/CENTRAL/han_d_gen_248.webp', eliteName: '刘汉镇军戊营', eliteTier: 4 },
        { generalId: 'han_d_zhangliang', factionId: 'han_d', cityId: 'city_qixuzhou', generalName: '张良', portrait: '/assets/CENTRAL/han_d_zhangliang.webp', eliteName: '颍川游兵', eliteTier: 4 },   // [2026-12-29 主人令补全武庙七十二将] 《史记·留侯世家》自薛「与韩王将千余人西略韩地，得数城……往来为游兵颍川」；「未尝特将也」，普将；立绘待主人画
        { generalId: 'han_d_caocan', factionId: 'han_d', cityId: 'city_linzi', generalName: '曹参', portrait: '/assets/CENTRAL/han_d_caocan.webp', eliteName: '齐国车骑军', eliteTier: 3 },   // [2026-12-29 主人令补全武庙七十二将] 《史记·曹相国世家》别与韩信东攻魏将孙遫军东张，大破之，追得魏王豹，尽定魏地五十二城；以齐相国击破陈豨将张春军，又将兵车骑十二万会击黥布；立绘待主人画
    ],
    donghan: [
        { generalId: 'bfe_liu_shang', factionId: 'donghan', cityId: 'city_luoyang', generalName: '刘尚', portrait: '/assets/CENTRAL/bfe_liu_shang.webp', eliteName: '汉军材官骑士', eliteTier: 3 },
    { generalId: 'han_d_gengkui', factionId: 'donghan', cityId: 'city_guyangsai', generalName: '耿夔', portrait: '/assets/CENTRAL/han_d_gengkui.webp', eliteName: '五原度辽突骑', eliteTier: 2 },   // 🔴 [2026-11-01 空据点补将] 东汉五原太守；随窦宪破北匈奴，金微山之战
    { generalId: 'han_d_cuishi', factionId: 'donghan', cityId: 'city_guyangsai', generalName: '崔寔', portrait: '/assets/CENTRAL/han_d_cuishi.webp', eliteName: '五原戍卒', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 桓帝时出为五原太守，整厉士马、严烽候
    { generalId: 'han_d_lianfan', factionId: 'donghan', cityId: 'city_shengle', generalName: '廉范', portrait: '/assets/CENTRAL/han_d_lianfan.webp', eliteName: '云中突骑', eliteTier: 2 },   // 🔴 [2026-11-01 空据点补将] 云中太守，交缚两炬退匈奴（《后汉书》卷31）
    { generalId: 'han_d_jiazong', factionId: 'donghan', cityId: 'city_linrong', generalName: '贾宗', portrait: '/assets/CENTRAL/han_d_jiazong.webp', eliteName: '朔方戍卒', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 章帝建初朔方太守；朔方郡徙治临戎
    { generalId: 'han_d_wangbiao', factionId: 'donghan', cityId: 'city_linrong', generalName: '王彪', portrait: '/assets/CENTRAL/han_d_wangbiao.webp', eliteName: '朔方边骑', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 和帝永元朔方太守，永元十二年行度辽将军
        { generalId: 'jingzhou_gs_huangfusong', factionId: 'donghan', cityId: 'city_hanguguan', generalName: '皇甫嵩', portrait: '/assets/CENTRAL/jingzhou_gs_huangfusong.webp', eliteName: '北军五校', eliteTier: 2 },
        { generalId: 'jibei_wangkuang', factionId: 'donghan', cityId: 'city_boyang', generalName: '王匡', portrait: '/assets/CENTRAL/jibei_wangkuang.webp', eliteName: '六郡良家', eliteTier: 3 },
        { generalId: 'ruzhou_sunjian', factionId: 'sunwu_d', cityId: 'city_changsha', generalName: '孙坚', portrait: '/assets/JIANGNAN/ruzhou_sunjian.webp', eliteName: '长沙破虏锐卒', eliteTier: 2 },
        { generalId: 'xiayang_d_dengyu', factionId: 'donghan', cityId: 'city_luoyang', generalName: '邓禹', portrait: '/assets/CENTRAL/xiayang_d_dengyu.webp', eliteName: '云台关中精骑', eliteTier: 2 },
        { generalId: 'lvlin_gen_129', factionId: 'donghan', cityId: 'city_luoyang', generalName: '马武', portrait: '/assets/HUGUANG/lvlin_gen_129.webp', eliteName: '云台捕虏铁骑', eliteTier: 2 },   // 🔴 [2026-12-29 按史调整] 云台二十八将、捕虏将军；效忠东汉近37年，自绿林军迁归东汉
        { generalId: 'kuai_kuaiyue', factionId: 'donghan', cityId: 'city_xiangyang', generalName: '蒯越', portrait: '/assets/CENTRAL/kuai_kuaiyue.webp', eliteName: '襄阳荆州材官', eliteTier: 4 },
        { generalId: 'lulin_liuxiu', factionId: 'donghan', cityId: 'city_kunyang', generalName: '刘秀', portrait: '/assets/CENTRAL/lulin_liuxiu.webp', eliteName: '舂陵子弟', eliteTier: 1 },   // 精锐改名（2026-11-07）：昆阳之战刘秀率舂陵子弟突围（《后汉书·光武帝纪》），幽州突骑是后来渔阳上谷突骑（耿弇、吴汉所部），此时尚未归他
        { generalId: 'li_s_mayuan', factionId: 'donghan', cityId: 'city_hepu', generalName: '马援', portrait: '/assets/CENTRAL/li_s_mayuan.webp', eliteName: '伏波锐军', eliteTier: 1 },
        { generalId: 'chu_d_lukang', factionId: 'donghan', cityId: 'city_qianshan', generalName: '陆康', portrait: '/assets/CENTRAL/wan_lukang.webp', eliteName: '庐江舒城戍兵', eliteTier: 4 },
        { generalId: 'guangxin_shixie', factionId: 'donghan', cityId: 'city_shenglong', generalName: '士燮', portrait: '/assets/CENTRAL/guangxin_shixie.webp', eliteName: '交州守备', eliteTier: 4 },
        { generalId: 'wuyuan_d_chengui', factionId: 'donghan', cityId: 'city_chilechuan', generalName: '陈龟', portrait: '/assets/CENTRAL/wuyuan_d_chengui.webp', eliteName: '九原骑兵', eliteTier: 4 },
        { generalId: 'jiluo_d_douxian', factionId: 'donghan', cityId: 'city_zuli', generalName: '窦宪', portrait: '/assets/CENTRAL/jiluo_d_douxian.webp', eliteName: '北军五校', eliteTier: 2 },
        { generalId: 'woye_huangfugui', factionId: 'donghan', cityId: 'city_jilusai', generalName: '皇甫规', portrait: '/assets/CENTRAL/woye_huangfugui.webp', eliteName: '期门骑', eliteTier: 4 },
        { generalId: 'ganzhou_dourong', factionId: 'donghan', cityId: 'city_zhangye', generalName: '窦融', portrait: '/assets/CENTRAL/ganzhou_dourong.webp', eliteName: '张掖属国精骑', eliteTier: 4 },
        { generalId: 'xiyuduhu_banchao', factionId: 'donghan', cityId: 'city_shule', generalName: '班超', portrait: '/assets/CENTRAL/xiyuduhu_banchao.webp', eliteName: '定远三十六骑', eliteTier: 2 },
        // 🔴 [2026-10-26 主人令「窦固是汉，是中原，怎么能放西域呢？河西也行呀」→「两人可以放到河西吗？」]
        //    窦固＝汉显亲侯、奉车都尉（扶风平陵人，《后汉书·窦融列传》附传）：屯凉州、永平十六年出酒泉塞、
        //    十七年出敦煌昆仑塞（击车师）——河西是他实打实的屯驻与出征集合地，故归汉国、据点放**敦煌**（河西 HEXI，通西域门户）。
        { generalId: 'pulei_dougu', factionId: 'donghan', cityId: 'city_dunhuang', generalName: '窦固', portrait: '/assets/CENTRAL/pulei_dougu.webp', eliteName: '河西破羌铁骑', eliteTier: 1 },
        // 🔴 [2026-10-26 主人令「耿恭是东汉戊己校尉（汉将）…现在挂车师不对…要改」→「两人可以放到河西吗？」]
        //    耿恭＝东汉戊己校尉（《后汉书·耿恭传》），永平十七年屯车师后部金满城、守疏勒城拒匈奴；建初元年血战突围，
        //    「三月至玉门」（玉门关属敦煌郡，河西）。他屯的汉式屯城（今奇台石城子一带）无独立据点 →
        //    按 §2.1「无合适据点取离事发地最近的相同建筑风格据点」锚**玉门关**（河西 HEXI，比敦煌更近；亦是他生还入关之地）。
        { generalId: 'chagatai_genggong', factionId: 'donghan', cityId: 'city_yumenguan', generalName: '耿恭', portrait: '/assets/CENTRAL/chagatai_genggong.webp', eliteName: '疏勒十三士', eliteTier: 2 },
        // 🔴 [2026-10-24 险要补将·镇守] 王梁＝东汉野王令，与河内太守缪逵「北守天井关」（《后汉书·王梁传》）；普将；精锐「野王戍卒」T4
        { generalId: 'tianjing_wangliang', generalName: '王梁', factionId: 'donghan', cityId: 'city_tianjinguan', portrait: '/assets/CENTRAL/han_d_wangliang.webp', eliteName: '野王戍卒', eliteTier: 4 },
        // 🔴 [2026-10-25 险要补将·镇守] 索班＝东汉西域长史，延光二年领兵出玉门关、镇守伊吾；普将；精锐「伊吾戍卒」T4
        { generalId: 'yumen_suoban', generalName: '索班', factionId: 'donghan', cityId: 'city_yumenguan', portrait: '/assets/CENTRAL/han_d_suoban.webp', eliteName: '伊吾戍卒', eliteTier: 4 },
        { generalId: 'han_yanbaihu', factionId: 'donghan', cityId: 'city_kuaiji', generalName: '严白虎', portrait: '/assets/CENTRAL/han_yanbaihu.webp', eliteName: '江东豪强', eliteTier: 4 },
        { generalId: 'han_yuji', factionId: 'donghan', cityId: 'city_gusu', generalName: '于吉', portrait: '/assets/CENTRAL/han_yuji.webp', eliteName: '符水道众', eliteTier: 4 },
        { generalId: 'han_d_gen_14', factionId: 'donghan', cityId: 'city_gaochangcheng', generalName: '班勇', portrait: '/assets/CENTRAL/han_d_gen_14.webp', eliteName: '西域长史兵', eliteTier: 2 },
        { generalId: 'han_d_gen_15', factionId: 'donghan', cityId: 'city_yunwu', generalName: '马续', portrait: '/assets/CENTRAL/han_d_gen_15.webp', eliteName: '刘汉征战锐卒', eliteTier: 4 },
        { generalId: 'han_d_gen_16', factionId: 'donghan', cityId: 'city_chilechuan', generalName: '张奂', portrait: '/assets/CENTRAL/han_d_gen_16.webp', eliteName: '边郡突骑', eliteTier: 2 },
        { generalId: 'han_d_gen_17', factionId: 'donghan', cityId: 'city_wuwei', generalName: '段颎', portrait: '/assets/CENTRAL/han_d_gen_17.webp', eliteName: '凉州三明骑', eliteTier: 2 },
        { generalId: 'han_d_gen_142', factionId: 'donghan', cityId: 'city_luoyang', generalName: '盖延', portrait: '/assets/CENTRAL/han_d_gen_142.webp', eliteName: '刘汉中军丙营', eliteTier: 3 },
        { generalId: 'han_d_gen_144', factionId: 'donghan', cityId: 'city_luoyang', generalName: '冯异', portrait: '/assets/CENTRAL/han_d_gen_144.webp', eliteName: '大树将营', eliteTier: 2 },
        { generalId: 'han_d_gen_145', factionId: 'donghan', cityId: 'city_luoyang', generalName: '祭遵', portrait: '/assets/CENTRAL/han_d_gen_145.webp', eliteName: '刘汉中军丙营', eliteTier: 3 },
        { generalId: 'han_d_gen_146', factionId: 'donghan', cityId: 'city_juyongguan', generalName: '耿舒', portrait: '/assets/CENTRAL/han_d_gen_146.webp', eliteName: '刘汉征战锐卒', eliteTier: 4 },
        { generalId: 'han_d_gen_150', factionId: 'donghan', cityId: 'city_changan', generalName: '来歙', portrait: '/assets/CENTRAL/han_d_gen_150.webp', eliteName: '关西突骑', eliteTier: 2 },
        { generalId: 'han_d_gen_153', factionId: 'donghan', cityId: 'city_ying', generalName: '岑彭', portrait: '/assets/CENTRAL/han_d_gen_153.webp', eliteName: '横江楼船', eliteTier: 2 },
        { generalId: 'han_d_gen_156', factionId: 'donghan', cityId: 'city_yiling', generalName: '吴汉', portrait: '/assets/CENTRAL/han_d_gen_156.webp', eliteName: '大汉锐骑', eliteTier: 1 },
        { generalId: 'han_d_gen_157', factionId: 'donghan', cityId: 'city_yiling', generalName: '臧宫', portrait: '/assets/CENTRAL/han_d_gen_157.webp', eliteName: '刘汉中军丁营', eliteTier: 3 },
        { generalId: 'han_d_gen_158', factionId: 'donghan', cityId: 'city_datong', generalName: '张堪', portrait: '/assets/CENTRAL/han_d_gen_158.webp', eliteName: '刘汉征战锐卒', eliteTier: 4 },
        { generalId: 'han_d_gen_159', factionId: 'donghan', cityId: 'city_datong', generalName: '杜茂', portrait: '/assets/CENTRAL/han_d_gen_159.webp', eliteName: '刘汉镇军丙营', eliteTier: 4 },
        { generalId: 'han_d_gen_160', factionId: 'donghan', cityId: 'city_hepu', generalName: '刘隆', portrait: '/assets/CENTRAL/han_d_gen_160.webp', eliteName: '刘汉镇军丙营', eliteTier: 4 },
        { generalId: 'han_d_gen_161', factionId: 'donghan', cityId: 'city_wuling', generalName: '马成', portrait: '/assets/CENTRAL/han_d_gen_161.webp', eliteName: '刘汉镇军丙营', eliteTier: 4 },
        { generalId: 'han_d_gen_162', factionId: 'donghan', cityId: 'city_wuling', generalName: '李嵩', portrait: '/assets/CENTRAL/han_d_gen_162.webp', eliteName: '刘汉镇军丙营', eliteTier: 4 },
        { generalId: 'han_d_gen_163', factionId: 'donghan', cityId: 'city_luoyang', generalName: '宗均', portrait: '/assets/CENTRAL/han_d_gen_163.webp', eliteName: '刘汉镇军丙营', eliteTier: 4 },
        { generalId: 'han_d_gen_169', factionId: 'donghan', cityId: 'city_jiuquan', generalName: '耿忠', portrait: '/assets/CENTRAL/han_d_gen_169.webp', eliteName: '刘汉镇军丙营', eliteTier: 4 },
        { generalId: 'han_d_gen_170', factionId: 'donghan', cityId: 'city_jiuquan', generalName: '段彭', portrait: '/assets/CENTRAL/han_d_gen_170.webp', eliteName: '刘汉镇军丙营', eliteTier: 4 },
        { generalId: 'han_d_gen_171', factionId: 'donghan', cityId: 'city_jiuquan', generalName: '范羌', portrait: '/assets/CENTRAL/han_d_gen_171.webp', eliteName: '刘汉镇军丙营', eliteTier: 4 },
        { generalId: 'han_d_gen_172', factionId: 'donghan', cityId: 'city_dunhuang', generalName: '徐干', portrait: '/assets/CENTRAL/han_d_gen_172.webp', eliteName: '刘汉镇军丙营', eliteTier: 4 },
        { generalId: 'han_d_gen_174', factionId: 'donghan', cityId: 'city_guanglu', generalName: '耿秉', portrait: '/assets/CENTRAL/han_d_gen_174.webp', eliteName: '刘汉中军丁营', eliteTier: 3 },
        { generalId: 'han_d_gen_175', factionId: 'donghan', cityId: 'city_juyansai', generalName: '任尚', portrait: '/assets/CENTRAL/han_d_gen_175.webp', eliteName: '刘汉镇军丁营', eliteTier: 4 },
        { generalId: 'han_d_gen_176', factionId: 'donghan', cityId: 'city_juyansai', generalName: '王辅', portrait: '/assets/CENTRAL/han_d_gen_176.webp', eliteName: '刘汉镇军丁营', eliteTier: 4 },
        { generalId: 'han_d_gen_179', factionId: 'donghan', cityId: 'city_chilechuan', generalName: '朱徽', portrait: '/assets/CENTRAL/han_d_gen_179.webp', eliteName: '刘汉镇军丁营', eliteTier: 4 },
        { generalId: 'han_d_gen_181', factionId: 'donghan', cityId: 'city_chilechuan', generalName: '庞奋', portrait: '/assets/CENTRAL/han_d_gen_181.webp', eliteName: '刘汉镇军丁营', eliteTier: 4 },
        { generalId: 'han_d_gen_182', factionId: 'donghan', cityId: 'city_chilechuan', generalName: '冯柱', portrait: '/assets/CENTRAL/han_d_gen_182.webp', eliteName: '刘汉镇军丁营', eliteTier: 4 },
        { generalId: 'han_d_gen_193', factionId: 'donghan', cityId: 'city_dunhuang', generalName: '张朗', portrait: '/assets/CENTRAL/han_d_gen_193.webp', eliteName: '刘汉镇军丁营', eliteTier: 4 },
        { generalId: 'han_d_gen_195', factionId: 'donghan', cityId: 'city_tianshui', generalName: '马贤', portrait: '/assets/CENTRAL/han_d_gen_195.webp', eliteName: '刘汉镇军丁营', eliteTier: 4 },
        { generalId: 'han_d_gen_198', factionId: 'donghan', cityId: 'city_yunwu', generalName: '梁并', portrait: '/assets/CENTRAL/han_d_gen_198.webp', eliteName: '刘汉镇军丁营', eliteTier: 4 },
        { generalId: 'han_d_gen_201', factionId: 'donghan', cityId: 'city_wuzhousai', generalName: '马实', portrait: '/assets/CENTRAL/han_d_gen_201.webp', eliteName: '刘汉镇军丁营', eliteTier: 4 },
        { generalId: 'han_d_gen_202', factionId: 'donghan', cityId: 'city_yunwu', generalName: '赵冲', portrait: '/assets/CENTRAL/han_d_gen_202.webp', eliteName: '刘汉镇军戊营', eliteTier: 4 },
        { generalId: 'han_d_gen_203', factionId: 'donghan', cityId: 'city_shengle', generalName: '王卫', portrait: '/assets/CENTRAL/han_d_gen_203.webp', eliteName: '刘汉镇军戊营', eliteTier: 4 },
        { generalId: 'han_d_gen_205', factionId: 'donghan', cityId: 'city_xiaoguan', generalName: '田晏', portrait: '/assets/CENTRAL/han_d_gen_205.webp', eliteName: '刘汉镇军戊营', eliteTier: 4 },
        { generalId: 'han_d_gen_206', factionId: 'donghan', cityId: 'city_anding', generalName: '夏育', portrait: '/assets/CENTRAL/han_d_gen_206.webp', eliteName: '刘汉镇军戊营', eliteTier: 4 },
        { generalId: 'han_d_gen_207', factionId: 'donghan', cityId: 'city_yanmenguan', generalName: '臧旻', portrait: '/assets/CENTRAL/han_d_gen_207.webp', eliteName: '刘汉镇军戊营', eliteTier: 4 },
        { generalId: 'han_d_gen_212', factionId: 'donghan', cityId: 'city_xinzheng', generalName: '朱儁', portrait: '/assets/CENTRAL/han_d_gen_212.webp', eliteName: '平乱北军', eliteTier: 2 },
        { generalId: 'han_d_gen_214', factionId: 'donghan', cityId: 'city_changan', generalName: '张温', portrait: '/assets/CENTRAL/han_d_gen_214.webp', eliteName: '刘汉镇军戊营', eliteTier: 4 },
        { generalId: 'han_d_gen_219', factionId: 'donghan', cityId: 'city_tianshui', generalName: '傅燮', portrait: '/assets/CENTRAL/han_d_gen_219.webp', eliteName: '刘汉镇军戊营', eliteTier: 4 },
        { generalId: 'han_d_shouling', factionId: 'donghan', cityId: 'city_hanzhong', generalName: '东汉武将', portrait: '/assets/CENTRAL/han_d_shouling.webp', eliteName: '刘汉卫戍锐卒', eliteTier: 4 },   // 原写「北地廉县守城弩手」
        { generalId: 'han_d_kouxun', factionId: 'donghan', cityId: 'city_huojia', generalName: '寇恂', portrait: '/assets/CENTRAL/han_d_kouxun.webp', eliteName: '河内郡兵', eliteTier: 2 },   // [2026-12-29 主人令补全武庙七十二将] 《后汉书·寇恂传》守河内，苏茂、贾强将兵三万余攻温，恂勒军驰出，奔击大破之，斩贾强，生获万余，洛阳震恐；立绘待主人画
        { generalId: 'han_d_jiafu', factionId: 'donghan', cityId: 'city_luoyang', generalName: '贾复', portrait: '/assets/CENTRAL/han_d_jiafu.webp', eliteName: '被羽先登士', eliteTier: 3 },   // [2026-12-29 主人令补全武庙七十二将] 《后汉书·贾复传》射犬「被羽先登，所向皆靡」，又击降郾王尹尊；「希令远征……故复少方面之勋」，普将；立绘待主人画
    ],

    wei: [
        { generalId: 'bfe2_gongzi_ang', cityId: 'city_hedong', generalName: '公子卬', portrait: '/assets/WEI/bfe2_gongzi_ang.webp', eliteName: '魏国甲士', eliteTier: 4 },

        { generalId: 'liangshidu_longjia', factionId: 'wei', cityId: 'city_yinzhou', generalName: '龙贾', portrait: '/assets/WEI/liangshidu_longjia.webp', eliteName: '魏国甲士', eliteTier: 4 },

        { generalId: 'guzhu_tianyu', factionId: 'caowei', cityId: 'city_feiru', generalName: '田豫', portrait: '/assets/WEI/guzhu_tianyu.webp', eliteName: '昌黎乌丸突骑', eliteTier: 2  },   // 按史：田豫持节护乌丸校尉、威震辽西；恢复旧档专属番号，乌桓突骑独归蹋顿（《三国志·田豫传》）


        { generalId: 'bfe_wu_yuanji', cityId: 'city_xuanhu', generalName: '吴元济', portrait: '/assets/CENTRAL/bfe_wu_yuanji.webp', factionId: 'huaixi', eliteName: '淮西骡子骑', eliteTier: 3  },   // 按史：淮西镇兵，铁城全歼高霞寓一路（《资治通鉴·卷二四〇》）

        // 🔴 [2026-11-08 按史改势力] 司马懿：原挂 dongjin（司马晋＝东晋 317–420）→ caowei（曹魏）。卤城 231 年他是魏大将军、宣王，东晋尚未立；精锐本就「魏国中军」、据点洛阳即曹魏都城；两势力同属古典时代 → 军团与编制不变，只换势力名/旗号/势力色。
        { generalId: 'sima_d_simayi', factionId: 'caowei', cityId: 'city_luoyang', generalName: '司马懿', portrait: '/assets/WEI/sima_d_simayi.webp', eliteName: '洛阳中垒铁骑', eliteTier: 1  },   // 按史：司马懿夺洛阳中军兵权、平辽东统中军（《三国志·卷九·曹爽传》）

        { generalId: 'bozhou_d_yujin', factionId: 'caowei', cityId: 'city_xiangyang', generalName: '于禁', portrait: '/assets/WEI/bozhou_d_yujin.webp', eliteName: '泰山青州锐卒', eliteTier: 3  },   // 按史：于禁督七军救樊城，「禁等七军皆没」（《三国志·卷一七·于禁传》）

        { generalId: 'wudu_dengai', factionId: 'caowei', cityId: 'city_ganquanyi', generalName: '邓艾', portrait: '/assets/WEI/wudu_dengai.webp', eliteName: '陇右锐骑', eliteTier: 1  },   // 按史：邓艾自阴平道行无人之地七百余里灭蜀（《三国志·卷二八·邓艾传》）

        { generalId: 'huang_d_sunshuao', factionId: 'caowei', cityId: 'city_huangchuan', generalName: '贾逵', portrait: '/assets/WEI/huang_d_sunshuao.webp', eliteName: '豫州锐士', eliteTier: 4  },   // 按史：贾逵为豫州刺史，石亭多设旗鼓（《三国志·卷一五·贾逵传》）

        { generalId: 'lelang_wangqi', factionId: 'caowei', cityId: 'city_shenyang', generalName: '王颀', portrait: '/assets/WEI/lelang_wangqi.webp', eliteName: '乐浪锐士', eliteTier: 4  },   // 按史：王颀以玄菟太守从毌丘俭征高句丽，据点在乐浪境，取郡兵建制（《三国志·卷二八·毌丘俭传》）

        // 🔴 [2026-10-25 主人令「张郃、王经、强端（三国魏）、王衍（西晋）、项梁（秦末楚），请修复」]
        //    与战国魏／春秋晋／战国楚同名的势力编制指针是三级「先秦军团」，这三家后世武将不跟先秦指针，
        //    按格位（势力时代 × 据点文化）手写古典军团 —— 与曹操／曹爽／司马懿／于禁／邓艾同口径。
        { generalId: 'bfe_zhanghe', factionId: 'caowei', cityId: 'city_anyang', generalName: '张郃', portrait: '/assets/WEI/bfe_zhanghe.webp', eliteName: '河北突骑', eliteTier: 1 },
        { generalId: 'bfe_wangjing', factionId: 'caowei', cityId: 'city_lintao', generalName: '王经', portrait: '/assets/WEI/bfe_wangjing.webp', eliteName: '雍州戍兵', eliteTier: 4 },
        { generalId: 'wei_xuchu', factionId: 'caowei', cityId: 'city_qiaojun', generalName: '许褚', portrait: '/assets/WEI/wei_xuchu.webp', eliteName: '虎卫铁军', eliteTier: 3 },   // 谯国谯人，汉末率宗族数千家坚壁于谯，后为曹操宿卫（镇守谯县）
        { generalId: 'wei_yuanyi_shoujiang', factionId: 'wei', cityId: 'city_zhiguan', generalName: '魏国武将', portrait: '/assets/WEI/wei_yuanyi_shoujiang.webp', eliteName: '魏国甲士', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前292年河东垣邑守将；原写「魏垣邑守将」
        { generalId: 'wei_mangmao', factionId: 'wei', cityId: 'city_bianliang', generalName: '芒卯', portrait: '/assets/WEI/wei_mangmao.webp', eliteName: '魏国甲士', eliteTier: 4 },   // [2026-11-18 编年史补将] 魏将，前273年华阳之战为白起所破
        { generalId: 'wei_wangjia', factionId: 'wei', cityId: 'city_bianliang', generalName: '魏王假', portrait: '/assets/WEI/wei_wangjia.webp', eliteName: '魏国甲士', eliteTier: 4 },   // [2026-11-18 编年史补将] 魏国末代国君，前225年大梁破出降
        { generalId: 'qin_gongsunyan', factionId: 'wei', cityId: 'city_bianliang', generalName: '公孙衍', portrait: '/assets/CENTRAL/qin_gongsunyan.webp', eliteName: '魏国甲士', eliteTier: 4 },
        { generalId: 'wei_leyang', factionId: 'wei', cityId: 'city_hedong', generalName: '乐羊', portrait: '/assets/WEI/wei_leyang.webp', eliteName: '魏军锐卒', eliteTier: 2 },
        { generalId: 'wei_jiu_weijiu', factionId: 'wei', cityId: 'city_bianliang', generalName: '魏咎', portrait: '/assets/WEI/wei_jiu_weijiu.webp', eliteName: '魏国甲士', eliteTier: 4 },   // 魏王咎：前208年临济坚城自守，举城投降自焚
    ],

    manzhou_d: [
        { generalId: 'jianzhou_nvzhen_limanzhu', factionId: 'manzhou_d', cityId: 'city_tongjiajiang', generalName: '李满住', portrait: '/assets/NORTHEAST/jianzhou_nvzhen_limanzhu.webp', eliteName: '建州卫兵', eliteTier: 4  },   // 🔴 [2026-11-09 主人令「建州女真和大清势力合并」] 原势力 jianzhou 并入大清；按史：李满住为建州卫首领，八旗未建（《明史·朝鲜传》《清史稿·太祖纪》追述）
        { generalId: 'manzhou_nuerhachi', factionId: 'manzhou_d', cityId: 'city_salhu', generalName: '努尔哈赤', portrait: '/assets/NORTHEAST/manzhou_nuerhachi.webp', eliteName: '白甲兵', eliteTier: 0 },
        { generalId: 'houjin_eyidu', factionId: 'manzhou_d', cityId: 'city_hetuala', generalName: '额亦都', portrait: '/assets/NORTHEAST/houjin_eyidu.webp', eliteName: '八旗骁骑', eliteTier: 3 },   // 🔴 [2026-12-24 晋级赛补第五将] 随努尔哈赤起兵，屡破强敌
        { generalId: 'hezhe_shaerhuda', factionId: 'manzhou_d', cityId: 'city_ningan', generalName: '沙尔虎达', portrait: '/assets/NORTHEAST/hezhe_shaerhuda.webp', eliteName: '八旗骁骑', eliteTier: 3 },
        { generalId: 'bfe_wanggao', factionId: 'manzhou_d', cityId: 'city_hetuala', generalName: '王杲', portrait: '/assets/NORTHEAST/bfe_wanggao.webp', eliteName: '建州骑兵', eliteTier: 4 },
    { generalId: 'manzhou_d_sabusu', factionId: 'manzhou_d', cityId: 'city_bukui', generalName: '萨布素', portrait: '/assets/NORTHEAST/manzhou_d_sabusu.webp', eliteName: '黑龙江戍兵', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 黑龙江将军 1683—1703，1699 移驻齐齐哈尔
    { generalId: 'manzhou_d_dongtianbi', factionId: 'manzhou_d', cityId: 'city_songzhou', generalName: '董天弼', portrait: '/assets/NORTHEAST/manzhou_d_dongtianbi.webp', eliteName: '松潘绿营枪兵', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 乾隆三十八年屯美诺，自美诺驰底木达战死（《清史稿》329）
        // 🔴 [2026-10-20 经典战规则] 明瑞＝清云贵总督（1768 新街之战败于缅军，自尽）→ 沈阳（NORTHEAST）；帝国时代八旗军团；立绘留空
        // 🔴 [2026-10-20 经典战规则] 傅尔丹＝清靖边将军（1731 和通泊败于噶尔丹策零）→ 沈阳（NORTHEAST）；帝国时代八旗军团；立绘留空
        // 🔴 [2026-10-20 经典战规则] 康熙帝＝清圣祖（1690 乌兰布通亲征噶尔丹）→ 沈阳（NORTHEAST）；帝国时代八旗军团；立绘留空

        { generalId: 'manzhou_d_duoergun', cityId: 'city_shenyang', generalName: '多尔衮', portrait: '/assets/NORTHEAST/manzhou_d_duoergun.webp', eliteName: '八旗铁骑', eliteTier: 1 },

        // 🔴 [2026-10-20 经典战规则] 尼堪＝清敬谨亲王（1652 衡阳被李定国击毙）→ 沈阳（NORTHEAST）；城堡时代满洲军团；立绘留空

        { generalId: 'gen_nikan', cityId: 'city_shenyang', generalName: '尼堪', portrait: '/assets/NORTHEAST/gen_nikan.webp', eliteName: '八旗骁骑', eliteTier: 3 },


        { generalId: 'mingzheng_jianzandechang', factionId: 'manzhou_d', cityId: 'city_dajianlu', generalName: '坚赞德昌', portrait: '/assets/NORTHEAST/mingzheng_jianzandechang.webp', eliteName: '明正土司骑兵', eliteTier: 4  },   // 按史：坚参德昌为清 明正土司（乾隆十年袭职），统土兵（《清史稿·卷五一二·土司传》）；时代随大清＝帝国，军团自动取帝国时代四川军团

        { generalId: 'wazu_banhongwang', factionId: 'manzhou_d', cityId: 'city_cangyuan', generalName: '胡玉山', portrait: '/assets/NORTHEAST/wazu_banhongwang.webp', eliteName: '班洪土司弩兵', eliteTier: 4  },   // 按史：胡玉山为班洪佤族土司，统部落土兵

        { generalId: 'qianzhong_wubayue', factionId: 'miaomin', cityId: 'city_pinglong', generalName: '吴八月', portrait: '/assets/HUGUANG/qianzhong_wubayue.webp', eliteName: '苗疆守备', eliteTier: 4 },

        { generalId: 'wenling_shilang', factionId: 'manzhou_d', cityId: 'city_qingjingsi', generalName: '施琅', portrait: '/assets/NORTHEAST/wenling_shilang.webp', eliteName: '福建水师', eliteTier: 1  },   // 按史：施琅统福建水师，澎湖一战平台（《清史稿·施琅传》）

        { generalId: 'merkit_boyan', factionId: 'yuan_d', cityId: 'city_karakorum', generalName: '伯颜', portrait: '/assets/XIANBEI/merkit_boyan.webp', eliteName: '大元拔都儿骑', eliteTier: 1 },

        { generalId: 'wuli_d_celeng', factionId: 'manzhou_d', cityId: 'city_karakorum', generalName: '策棱', portrait: '/assets/MONGOL/wuli_d_celeng.webp', eliteName: '超勇亲王骑', eliteTier: 1  },   // 按史：策棱（喀尔喀赛音诺颜部亲王）光显寺大捷破准噶尔（《清史稿·策棱传》）

        { generalId: 'xingan_hailancha', factionId: 'manzhou_d', cityId: 'city_shenyang', generalName: '海兰察', portrait: '/assets/NORTHEAST/xingan_hailancha.webp', eliteName: '索伦劲旅', eliteTier: 1 },

        { generalId: 'aisin_d_huangtaiji', factionId: 'manzhou_d', cityId: 'city_hetuala', generalName: '皇太极', portrait: '/assets/NORTHEAST/aisin_d_huangtaiji.webp', eliteName: '巴牙喇护营', eliteTier: 1 },

        { generalId: 'nanai_zhahaluo', factionId: 'manzhou_d', cityId: 'city_valen', generalName: '扎哈罗', portrait: '/assets/NORTHEAST/nanai_zhahaluo.webp', eliteName: '赫哲桦舟弓手', eliteTier: 4  },   // 按史：扎哈罗为那乃（赫哲）部族首领，统部落猎兵

        { generalId: 'jilin_fujun', factionId: 'manzhou_d', cityId: 'city_longtanshancheng', generalName: '富俊', portrait: '/assets/NORTHEAST/jilin_fujun.webp', eliteName: '前锋营', eliteTier: 4 },   // 🔴 [2026-10-25 按史] 吉林将军驻吉林乌拉（今吉林市）；宽城屯只是辖区非驻地 → 据点改龙潭山（吉林市，同文化 NORTHEAST）

        { generalId: 'dongping_langtan', factionId: 'manzhou_d', cityId: 'city_yeren_base', generalName: '郎坦', portrait: '/assets/NORTHEAST/dongping_langtan.webp', eliteName: '前锋营', eliteTier: 4 },

        { generalId: 'maomingan_suoetu', factionId: 'manzhou_d', cityId: 'city_shenyang', generalName: '索额图', portrait: '/assets/NORTHEAST/maomingan_suoetu.webp', eliteName: '前锋营', eliteTier: 4 },

        { generalId: 'weiyuan_d_niangengyao', factionId: 'manzhou_d', cityId: 'city_lanzhou', generalName: '年羹尧', portrait: '/assets/NORTHEAST/weiyuan_d_niangengyao.webp', eliteName: '川陕绿营', eliteTier: 1  },   // 精锐改名（2026-11-07）：原「四川绿营」与注释不符；年羹尧平青海统川陕绿营督标（《清史稿·年羹尧传》），与岳钟琪的四川绿营提标同属川陕绿营一军移驻皋兰与清将杨应琚同城（青唐城专归秃发南凉）

        { generalId: 'bfe_fuquan', factionId: 'manzhou_d', cityId: 'city_shenyang', generalName: '福全', portrait: '/assets/NORTHEAST/bfe_fuquan.webp', eliteName: '八旗骁骑', eliteTier: 3 },
        { generalId: 'bfe_zengguoquan', factionId: 'manzhou_d', cityId: 'city_changsha', generalName: '曾国荃', portrait: '/assets/NORTHEAST/bfe_zengguoquan.webp', eliteName: '湘军吉字营', eliteTier: 1 },
        { generalId: 'adao_d_mafushou', factionId: 'manzhou_d', cityId: 'city_kungang', generalName: '马福寿', portrait: '/assets/NORTHEAST/adao_d_mafushou.webp', eliteName: '昆岗军台营', eliteTier: 4 },   // [2026-10-31 键名订正：adao_d → manzhou_d]
    
        { generalId: 'manzhou_d_gen_709', factionId: 'manzhou_d', cityId: 'city_bianliang', generalName: '多铎', portrait: '/assets/NORTHEAST/manzhou_d_duoduo.webp', eliteName: '正白旗骑', eliteTier: 1 },   // 立绘入库（2026-11-26）：占位名 → 势力+武将 manzhou_d_duoduo.png
        { generalId: 'manzhou_d_gen_710', factionId: 'manzhou_d', cityId: 'city_lingqu', generalName: '孔有德', portrait: '/assets/NORTHEAST/manzhou_d_kongyoude.webp', eliteName: '大清征战锐卒', eliteTier: 4 },   // 立绘入库（2026-11-26）：manzhou_d_kongyoude.png
        { generalId: 'manzhou_d_gen_726', factionId: 'manzhou_d', cityId: 'city_guihua', generalName: '费扬古', portrait: '/assets/NORTHEAST/manzhou_d_feiyanggu.webp', eliteName: '昭莫多军', eliteTier: 1 },   // 立绘入库（2026-11-26）：manzhou_d_feiyanggu.png
        { generalId: 'manzhou_d_gen_733', factionId: 'manzhou_d', cityId: 'city_wuchang', generalName: '常大淳', portrait: '/assets/NORTHEAST/manzhou_d_changdachun.webp', eliteName: '大清征战锐卒', eliteTier: 4 },   // 立绘入库（2026-11-26）：manzhou_d_changdachun.png
        { generalId: 'manzhou_d_gen_735', factionId: 'manzhou_d', cityId: 'city_chaisang', generalName: '李续宾', portrait: '/assets/NORTHEAST/manzhou_d_lixubin.webp', eliteName: '大清中军精骑', eliteTier: 3 },   // 立绘入库（2026-11-26）：manzhou_d_lixubin.png
    ],

    xinluo: [
        { generalId: 'xinluo_jinyuxin', cityId: 'city_jincheng_silla', generalName: '金庾信', portrait: '/assets/KOREA/xinluo_jinyuxin.webp', eliteName: '花郎骑', eliteTier: 1 },
        { generalId: 'xinluo_yisifu', factionId: 'xinluo', cityId: 'city_jincheng_silla', generalName: '异斯夫', portrait: '/assets/KOREA/xinluo_yisifu.webp', eliteName: '于山征伐军', eliteTier: 3 },   // 🔴 [2026-12-24 晋级赛补第五将] 512年服于山国、562年灭大伽倻
        { generalId: 'xinluo_gen_456', factionId: 'xinluo', cityId: 'city_jincheng_silla', generalName: '晓川', portrait: '/assets/KOREA/xinluo_gen_456.webp', eliteName: '新罗征战锐卒', eliteTier: 4 },
        { generalId: 'xinluo_gen_458', factionId: 'xinluo', cityId: 'city_jincheng_silla', generalName: '文训', portrait: '/assets/KOREA/xinluo_gen_458.webp', eliteName: '新罗征战锐卒', eliteTier: 4 },
        { generalId: 'xinluo_gen_459', factionId: 'xinluo', cityId: 'city_sabi', generalName: '施得', portrait: '/assets/KOREA/xinluo_gen_459.webp', eliteName: '新罗中军精骑', eliteTier: 3 },
    ],

    seljuq: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'gen_toghtekin', factionId: 'bulidi', cityId: 'city_damasikusi', generalName: '图格特金', portrait: '/assets/ORIE/gen_toghtekin.webp' , eliteName: '布里迪突厥骑', eliteTier: 3}, // 大马士革阿塔贝格本部，非萨迈拉古拉姆
        { generalId: 'sailiugu_yaghi', factionId: 'seljuq', cityId: 'city_antiejiya', generalName: '雅吉西扬', portrait: '/assets/CENTRAL_ASIA/sailiugu_yaghi.webp', eliteName: '安条克突厥卫', eliteTier: 4 },
        { generalId: 'seljuq_sangjiaer', cityId: 'city_merv', generalName: '桑贾尔', portrait: '/assets/CENTRAL_ASIA/seljuq_sangjiaer.webp', eliteName: '呼罗珊古拉姆', eliteTier: 1 },
        // 🔴 [2026-10-20 主人令「遇到问题先看符合历史，下结论再动手」] 经典战回补安置按史实复核：穆斯林＝呼罗珊总督，驻木鹿（梅尔夫）；724 年渴水日之战是呼罗珊军，不是大马士革 → 放木鹿（seljuq，风格 SASANIAN）；仍挂本政权 womaya
        { generalId: 'womaya_muslim', cityId: 'city_merv', factionId: 'womaya', generalName: '穆斯林基拉比', portrait: '/assets/ORIE/womaya_muslim.webp', eliteName: '倭马亚骑手', eliteTier: 4 },

        { generalId: 'muer_mujier', factionId: 'seljuq', cityId: 'city_malulude', generalName: '穆吉尔', portrait: '/assets/CENTRAL_ASIA/muer_mujier.webp', eliteName: '加齐战士', eliteTier: 4 },

        { generalId: 'baha_gaiwamu', factionId: 'bahemani', cityId: 'city_bidar', generalName: '盖瓦姆', portrait: '/assets/MUGHAL/baha_gaiwamu.webp', eliteName: '巴赫曼尼卫队', eliteTier: 4 },

        { generalId: 'hali_gedaerzi', factionId: 'ansxi', cityId: 'city_salahesi', generalName: '戈达尔兹', portrait: '/assets/SASANIAN/hali_gedaerzi.webp', eliteName: '萨拉赫斯步兵', eliteTier: 4 },

        { generalId: 'kumisi_aerpu', factionId: 'seljuq', cityId: 'city_damugan', generalName: '阿尔普', portrait: '/assets/CENTRAL_ASIA/kumisi_aerpu.webp', eliteName: '加齐战士', eliteTier: 4 },

        { generalId: 'keerman_xierzhan_shoujiang', factionId: 'aqimeinide', cityId: 'city_xierzhan', generalName: '霍斯劳', portrait: '/assets/PERSIAN/keerman_huosilao.webp', eliteName: '波斯柳条盾兵', eliteTier: 4 },

        { generalId: 'golpayegan_yicheng', factionId: 'aqimeinide', cityId: 'city_helate_city', generalName: '尼扎姆', portrait: '/assets/PERSIAN/golpayegan_yicheng.webp', eliteName: '波斯柳条盾兵', eliteTier: 4 },

        { generalId: 'wugu_d_tugelile', factionId: 'seljuq', cityId: 'city_zhande', generalName: '图格里勒', portrait: '/assets/CENTRAL_ASIA/wugu_d_tugelile.webp', eliteName: '乌古斯突骑旅', eliteTier: 2 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 wugu_d 块
        { generalId: 'mangshi_mangshiwang', factionId: 'seljuq', cityId: 'city_mangshilake', generalName: '恰格里', portrait: '/assets/CENTRAL_ASIA/mangshi_mangewang.webp', eliteName: '土库曼骑兵', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 mangshi 块
    
        { generalId: 'seljuq_gen_592', factionId: 'seljuq', cityId: 'city_tushpa', generalName: '埃尔巴桑', portrait: '/assets/CENTRAL_ASIA/seljuq_gen_592.webp', eliteName: '塞尔征战锐卒', eliteTier: 4 },
        { generalId: 'yinaer_jun_gen_584', factionId: 'seljuq', cityId: 'city_hamadan', generalName: '易卜拉欣伊纳尔', portrait: '/assets/TURKS/yinaer_jun_gen_584.webp', eliteName: '哈马征战锐卒', eliteTier: 4 },
    ],

    chenla: [
        // 🔴 [2026-10-25 补A] 拔婆跋摩一世（约 550–600，真腊开国王；碑铭可考）｜势力 真腊｜据点 三菩（KHMER 文化）｜普将（④闸敌将无实名）｜精锐「真腊战象」T4｜立绘留空
        { generalId: 'chenla_bhavavarman', factionId: 'chenla', cityId: 'city_sanpu', generalName: '拔婆跋摩一世', portrait: '/assets/KHMER/chenla_bhavavarman.webp', eliteName: '真腊战象', eliteTier: 3 },
    ],

    // ── 日本区 2026-06-18 ──

    date_d: { generalId: 'date_d_yidazhengzong', cityId: 'city_xiantai', generalName: '伊达政宗', portrait: '/assets/JAPAN/date_d_yidazhengzong.webp', eliteName: '伊达骑马铁炮', eliteTier: 2 },

    chosokabe: { generalId: 'chosokabe_changzongwobuyuanqin', cityId: 'city_okafu', generalName: '长宗我部', portrait: '/assets/JAPAN/chosokabe_changzongwobuyuanqin.webp', eliteName: '一领具足', eliteTier: 1 },

    otomo_d: [
        { generalId: 'otomo_d_lihuadaoxue', cityId: 'city_taizaifu', generalName: '立花道雪', portrait: '/assets/JAPAN/otomo_d_lihuadaoxue.webp', eliteName: '立花雷神铁炮', eliteTier: 3 },
        { generalId: 'otomo_sorin', factionId: 'otomo_d', cityId: 'city_funei', generalName: '大友宗麟', portrait: '/assets/JAPAN/otomo_sorin.webp', eliteName: '大友国崩炮众', eliteTier: 3 },   // 🔴 [2026-10-25 新增] 大友义镇/宗麟，丰后府内馆为本据（居住/镇守）；普将
    ],

    kaga_d: { generalId: 'kaga_d_xiajianlailian', cityId: 'city_jianghu', generalName: '下间赖廉', portrait: '/assets/JAPAN/kaga_d_xiajianlailian.webp', eliteName: '一向一揆铁炮', eliteTier: 4 },

    iga_d: { generalId: 'iga_d_baididanbo', cityId: 'city_nabari', generalName: '百地丹波', portrait: '/assets/JAPAN/iga_d_baididanbo.webp', eliteName: '伊贺众', eliteTier: 3 },

    suwa_d: { generalId: 'suwa_d_zoufanglaizhong', cityId: 'city_gaodao', generalName: '诹访赖重', portrait: '/assets/JAPAN/suwa_d_zoufanglaizhong.webp', eliteName: '诹访足轻', eliteTier: 4 },

    // 🔴 [2026-09-19 主人令「武将和精锐和据点必须契合：最好是此处据点的守将、为此处做出贡献的、

    //    在此处镇守或当官、执行过任务也行；不要出生地在此没有贡献的人（如常山赵云）」]

    //    **镰仓的守将 = 源赖朝**（`gen_minamoto_yoritomo`）：

    //    1180 年于镰仓起兵、设**镰仓幕府**，此后坐镇镰仓施政，是整个源平合战的**总指挥**

    //    （义经、范赖都是他派出去的军势）。镰仓因他而成天下之中 —— 契合。

    //    ⚠️ 源赖朝立绘**留空** → 走政权夹 → 文化池回落；等主人放图后按约定填。

    // 🔴 [2026-09-19 主人质问「换武将和势力的时候，直接替换不就行了？为什么现在还多了一个武将」]

    //    **已直接替换**：源义经整个挪到 `genji_iyo`（松山，伊予守守地），

    //    此处原先为他「寄存记录」的那第二条已删除 —— 同一个武将不再挂两个势力键。

    //    镰仓 = 源赖朝一人，与全库「一势力 = 一据点 = 一武将」一致。

    genji: [
        { generalId: 'gen_minamoto_yoritomo', cityId: 'city_kamakura', generalName: '源赖朝', portrait: '/assets/JAPAN/genji_yuanlaichao.webp', eliteName: '镰仓坂东精骑', eliteTier: 1 },
        { generalId: 'fujiwara_yuanyijing', factionId: 'genji', cityId: 'city_kyoto', generalName: '源义经', portrait: '/assets/JAPAN/fujiwara_yuanyijing.webp', eliteName: '源氏一谷奇骑', eliteTier: 2 },
        { generalId: 'genji_yoshinaka', factionId: 'genji', cityId: 'city_ueda', generalName: '木曾义仲', portrait: '/assets/JAPAN/genji_yoshinaka.webp', eliteName: '木曾骑马众', eliteTier: 3 },   // 🔴 [2026-12-27 主人令「没有添加的武将，请添加」] 1183年俱利伽罗峠之战，大破平维盛，进入京都｜《平家物语》《玉叶》
    ],

    // 🔴 [2026-09-19 主人令「行就换」] 松山（伊予国）的守将 = **源义经**（伊予守，伊予国即其守地）。

    //    与 genji（镰仓挂源赖朝）分开一个键：一势力一城，才能各挂各的守将。


    // 🔴 [2026-09-19 主人令「先给奥州更换武将。新建一个」] 奥州藤原氏（陆奥·平泉）的当主。

    //    ⚠️ 立绘一律留空 → 走「本政权夹 → 本文化夹」回落（见 AGENTS.md §十三）。

    //    等主人放图后按约定填：**势力key_中文名拼音.png**（例 fujiwara_xiuheng.png）。

    fujiwara: { generalId: 'fujiwara_xiuheng', cityId: 'city_yanaginogosho', generalName: '藤原秀衡', portrait: '/assets/JAPAN/fujiwara_tengyuanxiuheng.webp', eliteName: '奥州骑射兵', eliteTier: 4 },

    kakizaki: { generalId: 'kakizaki_liqiqingguang', cityId: 'city_katsuyama', generalName: '蛎崎庆广', portrait: '/assets/JAPAN/kakizaki_liqiqingguang.webp', eliteName: '松前足轻', eliteTier: 4 },

    so: { generalId: 'so_zongyizhi', cityId: 'city_tsushima', generalName: '宗义智', portrait: '/assets/JAPAN/so_zongyizhi.webp', eliteName: '对马足轻', eliteTier: 4 },
    goto: { generalId: 'goto_xuanya', cityId: 'city_goto', generalName: '五岛玄雅', portrait: '/assets/JAPAN/goto_xuanya.webp', eliteName: '五岛水师船众', eliteTier: 4 },
    omura: { generalId: 'omura_sumitada', cityId: 'city_nagasaki', generalName: '大村纯忠', portrait: '/assets/JAPAN/omura_sumitada.webp', eliteName: '大村南蛮铁炮', eliteTier: 3 },

// ── 朝鲜区 2026-06-18 ──

    joseon: [

    { generalId: 'joseon_shenla', factionId: 'joseon', cityId: 'city_guoyuancheng', generalName: '申砬', portrait: '/assets/KOREA/joseon_shenla.webp', eliteName: '朝鲜边骑', eliteTier: 3 },   // 🔴 [2026-11-01 空据点补将] 1592 三道巡边使，忠州弹琴台阻击小西行长
    { generalId: 'joseon_liyi', factionId: 'joseon', cityId: 'city_shangzhou', generalName: '李镒', portrait: '/assets/KOREA/joseon_liyi.webp', eliteName: '训炼院神机手', eliteTier: 3 },   // 🔴 [2026-11-01 空据点补将] 1592 庆尚道巡边使守尚州
    { generalId: 'joseon_jinxie', factionId: 'joseon', cityId: 'city_shangzhou', generalName: '金澥', portrait: '/assets/KOREA/joseon_jinxie.webp', eliteName: '尚州勤王义兵', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 尚州牧使（守土长官），尚州之战守方
        { generalId: 'joseon_lichenggui', cityId: 'city_hanseong', generalName: '李成桂', portrait: '/assets/KOREA/joseon_lichenggui.webp', eliteName: '三别抄', eliteTier: 1 },
        { generalId: 'jingcheng_d_yuyouzhao', factionId: 'joseon', cityId: 'city_longer', generalName: '鱼有沼', portrait: '/assets/KOREA/jingcheng_d_yuyouzhao.webp', eliteName: '朝鲜角弓手', eliteTier: 3 },

        { generalId: 'chungju_d_quanli', factionId: 'joseon', cityId: 'city_hanseong', generalName: '权栗', portrait: '/assets/KOREA/chungju_d_quanli.webp', eliteName: '幸州火车锐营', eliteTier: 2 },

        { generalId: 'sambyeol_lishunchen', factionId: 'joseon', cityId: 'city_jindo', generalName: '李舜臣', portrait: '/assets/KOREA/sambyeol_lishunchen.webp', eliteName: '龟船水师', eliteTier: 1 },

        { generalId: 'sheng_d_liyiqi', factionId: 'joseon', cityId: 'city_suncheon_k', generalName: '李亿祺', portrait: '/assets/KOREA/sheng_d_liyiqi.webp', eliteName: '顺天板屋船师', eliteTier: 4 },

        { generalId: 'sabeol_jinshimin', eliteName: '晋州玄字铳营', eliteTier: 2, factionId: 'joseon', cityId: 'city_jinju', generalName: '金时敏', portrait: '/assets/KOREA/sabeol_jinshimin.webp' },

    ],

    gaogouli: [
        { generalId: 'gaogouli_yangwanchun', factionId: 'gaogouli', cityId: 'city_anshicheng', generalName: '杨万春', portrait: '/assets/KOREA/gaogouli_yangwanchun.webp', eliteName: '安市守军', eliteTier: 2 },   // 🔴 [2026-11-05 补将] 安市城主，645 年守城击退唐太宗（《旧唐书·东夷传》），守将例外名将候选；技能待另行设计，先挂普将档

        { generalId: 'gaogouli_yizhiwende', cityId: 'city_pyongyang', generalName: '乙支文德', portrait: '/assets/KOREA/gaogouli_yizhiwende.webp', eliteName: '平壤玄甲铁骑', eliteTier: 1 },

        // 名将双身份：卫满（据点武将＋剧本敌将）

        // 名将双身份：卫右渠（据点武将＋剧本敌将）

        // 🔴 [2026-10-25 主人令「程名振史实该放营州（营州都督兼东夷都护），朝阳改为河朔文化」] 据点 长安→朝阳（唐营州，治柳城）；文化随据点＝河朔，军团按「封建×河朔」自动取，不再手写中原军团
        { generalId: 'jilizhou_chengmingzhen', factionId: 'tang', cityId: 'city_chaoyang', generalName: '程名振', portrait: '/assets/CENTRAL/jilizhou_chengmingzhen.webp', eliteName: '洺州夜袭骁骑', eliteTier: 2  },   // 按史：程名振任营州都督兼东夷都护，镇营州（柳城＝朝阳，《旧唐书·卷八三·程务挺传附》）；🔴 [2026-11-07 主人令「武将应在符合历史的据点，跟着据点改文化」] 原 2026-10-31 为凑高句丽文化把他塞进乌骨城（高句丽城，非其驻地），按新令回营州；文化随据点＝漠南 XIANBEI，营州铁骑本为胡汉混编边骑，与漠南军团相合

        { generalId: 'xuantu_yuangaisuwen', factionId: 'gaogouli', cityId: 'city_pyongyang', generalName: '渊盖苏文', portrait: '/assets/KOREA/xuantu_yuangaisuwen.webp', eliteName: '莫离支铁甲骑', eliteTier: 3 },

        { generalId: 'huimo_gaoyanshou', factionId: 'gaogouli', cityId: 'city_wugucheng', generalName: '高延寿', portrait: '/assets/KOREA/huimo_gaoyanshou.webp', eliteName: '高句丽步骑兵', eliteTier: 4 },

        { generalId: 'gaogouli_liuli', factionId: 'gaogouli', cityId: 'city_tongjiajiang', generalName: '琉璃明王', portrait: '/assets/KOREA/gaogouli_liuli.webp', eliteName: '国内城戍卒', eliteTier: 4 },   // 🔴 [2026-10-25 新增] 类利，高句丽第二代王；公元 3 年迁都国内城（居住/镇守）；普将
    
        { generalId: 'gaogouli_gen_284', factionId: 'gaogouli', cityId: 'city_guoneicheng', generalName: '高忧位居', portrait: '/assets/KOREA/gaogouli_gen_284.webp', eliteName: '高句征战锐卒', eliteTier: 4 },
        { generalId: 'gaogouli_gen_287', factionId: 'gaogouli', cityId: 'city_guoneicheng', generalName: '密友', portrait: '/assets/KOREA/gaogouli_gen_287.webp', eliteName: '高句征战锐卒', eliteTier: 4 },
        { generalId: 'gaogouli_gen_437', factionId: 'gaogouli', cityId: 'city_pyongyang', generalName: '高元', portrait: '/assets/KOREA/gaogouli_gen_437.webp', eliteName: '高句中军精骑', eliteTier: 3 },
        { generalId: 'gaogouli_gen_454', factionId: 'gaogouli', cityId: 'city_salhu', generalName: '师夫仇', portrait: '/assets/KOREA/gaogouli_gen_454.webp', eliteName: '高句征战锐卒', eliteTier: 4 },
        { generalId: 'gaogouli_gen_455', factionId: 'gaogouli', cityId: 'city_pyongyang', generalName: '泉男建', portrait: '/assets/KOREA/gaogouli_gen_455.webp', eliteName: '高句征战锐卒', eliteTier: 4 },
        { generalId: 'gaogouli_shouling', factionId: 'gaogouli', cityId: 'city_pyongyang', generalName: '高句丽武将', portrait: '/assets/KOREA/gaogouli_shouling.webp', eliteName: '高句卫戍锐卒', eliteTier: 4 },   // 原写「辽东城守将」
        { generalId: 'bfe_cb_gaogouli_1', factionId: 'gaogouli', cityId: 'city_guoneicheng', generalName: '高钊', portrait: '/assets/KOREA/bfe_cb_gaogouli_1.webp', eliteName: '高句征战锐卒', eliteTier: 4 },
    ],

    baiji: [

        { generalId: 'baiji_jiebo', cityId: 'city_sabi', generalName: '阶伯', portrait: '/assets/KOREA/baiji_jiebo.webp', eliteName: '百济锐士', eliteTier: 4 },
        { generalId: 'naju_d_wangjian_wangye', factionId: 'goryeo', cityId: 'city_geumseong', generalName: '王礏', portrait: '/assets/KOREA/naju_d_wangjian_wangye.webp', eliteName: '罗州水师锐卒', eliteTier: 4 },

    ],

    danluo: { generalId: 'danluo_jintongjing', cityId: 'city_xingzhuting', generalName: '金通精', portrait: '/assets/KOREA/danluo_jintongjing.webp', eliteName: '耽罗骁骑', eliteTier: 4 },

    gaya: { generalId: 'gaya_jinshoulu', cityId: 'city_gimhae', generalName: '金首露', portrait: '/assets/KOREA/gaya_jinshoulu.webp', eliteName: '伽倻铁骑', eliteTier: 4 },

    ewenki: { generalId: 'ewenki_gentemuer', cityId: 'city_nibuchu', generalName: '根特木尔', portrait: '/assets/NORTHEAST/ewenki_gentemuer.webp', eliteName: '鄂温克骑手', eliteTier: 4 },

    haixi_nvzhen: [
        { generalId: 'haixi_nvzhen_baiyindali', cityId: 'city_huifa', generalName: '拜音达里', portrait: '/assets/NORTHEAST/haixi_nvzhen_baiyindali.webp', eliteName: '海西骑手', eliteTier: 4 },
    ],

    yehe: { generalId: 'yehe_jintaiji', cityId: 'city_bamiancheng', generalName: '金台吉', portrait: '/assets/NORTHEAST/yehe_jintaiji.webp', eliteName: '叶赫骑手', eliteTier: 4 },

    guishuang: [

        { generalId: 'guishuang_qiujiuque', cityId: 'city_lanshi', generalName: '丘就却', portrait: '/assets/CENTRAL_ASIA/guishuang_qiujiuque.webp', eliteName: '贵霜骑兵', eliteTier: 4 },
        { generalId: 'jibin_jianisejia', factionId: 'guishuang', cityId: 'city_baishawa', generalName: '迦腻色迦', portrait: '/assets/CENTRAL_ASIA/jibin_jianisejia.webp', eliteName: '贵霜大月氏骑', eliteTier: 2 },

        { generalId: 'aornos_aphrikes', factionId: 'asakaini', cityId: 'city_aonuosiyan', generalName: '阿夫里凯斯', portrait: '/assets/PURU/aornos_aphrikes.webp', eliteName: '奥诺斯岩战团', eliteTier: 4 },

        { generalId: 'najie_minande', factionId: 'yinduxila', cityId: 'city_dinggucheng', generalName: '米南德', portrait: '/assets/MACEDONIAN/najie_minande.webp', eliteName: '奢羯罗铁象军', eliteTier: 2 },

        { generalId: 'guishuang_yangaozhen', factionId: 'guishuang', cityId: 'city_baishawa', generalName: '阎膏珍', portrait: '/assets/CENTRAL_ASIA/guishuang_yangaozhen.webp', eliteName: '天竺监领军', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 《后汉书·西域传》「子阎膏珍代为王。复灭天竺，置将一人监领之。月氏自此之后，最为富盛」；敌帅失载，从普将；生卒推定；立绘待主人画
    ],

    // 述律平＝辽太祖皇后（契丹国号前后同一政权）→ 与耶律倍统一挂大辽

    hui: [

        { generalId: 'hui_bunaihou', cityId: 'city_heseluo', generalName: '不耐', portrait: '/assets/KOREA/hui_bunaihou.webp', eliteName: '濊族弓兵', eliteTier: 4 },
        { generalId: 'donghui_nanlv', factionId: 'hui', cityId: 'city_deokwon', generalName: '南闾', portrait: '/assets/KOREA/donghui_nanlv.webp', eliteName: '濊族弓兵', eliteTier: 4 },

    ],

// ── 东北区 2026-06-18 ──

    fuyu: { generalId: 'fuyu_weichoutai', cityId: 'city_fuyu', generalName: '尉仇台', portrait: '/assets/NORTHEAST/fuyu_weichoutai.webp', eliteName: '夫余骑手', eliteTier: 4 },

    dajin: [
        { generalId: 'dajin_wanyaneke', factionId: 'dajin', cityId: 'city_huining', generalName: '完颜讹可', portrait: '/assets/NORTHEAST/dajin_wanyaneke.webp', eliteName: '拐子马', eliteTier: 3 },   // 🔴 [2026-10-25 按史] 经典战敌将；金将，1217-1219 攻枣阳不克；据点会宁府（NORTHEAST）；用势力精锐合扎猛安
        { generalId: 'dajin_wanyan_zhongde', factionId: 'dajin', cityId: 'city_huining', generalName: '完颜仲德', portrait: '/assets/NORTHEAST/dajin_wanyan_zhongde.webp', eliteName: '拐子马', eliteTier: 3 },   // 🔴 [2026-10-25 按史] 经典战敌将；金尚书右丞、蔡州守将，1234 城破死节；🔴 蔡州＝悬瓠（汝南/汝阳，今河南汝南）同一城，唐—金称蔡州、南北朝称悬瓠，城库只立 city_xuanhu（CENTRAL），不另建蔡州点 → 据点 city_xuanhu；用势力精锐合扎猛安（金初建制，金末已废，暂按 lead 口径用势力精锐）

        { generalId: 'dajin_wanyanaguda', cityId: 'city_huining', generalName: '完颜阿骨打', portrait: '/assets/NORTHEAST/dajin_wanyanaguda.webp', eliteName: '合扎猛安', eliteTier: 0 },

        // 🔴 [2026-10-20 经典战规则] 完颜承裕＝金军野狐岭主帅（1211 被成吉思汗大败）→ 会宁府·大金；普将；封建×东北＝封建时代渤海军团；立绘留空

        // 🔴 [2026-10-20 经典战规则] 完颜合达＝金军三峰山主帅（1232 被拖雷击灭）→ 会宁府·大金；普将；封建时代渤海军团；立绘留空

        { generalId: 'xiqin_wanyanchenheshang', factionId: 'dajin', cityId: 'city_huining', generalName: '完颜陈和尚', portrait: '/assets/NORTHEAST/xiqin_wanyanchenheshang.webp', eliteName: '忠孝军', eliteTier: 1  },   // 按史：忠孝军大昌原四百破八千，属特定战役战术尖刀，建制短、不作长期战略主力，依 v3 定 T2（《金史·兵志》《完颜陈和尚传》）。

        { generalId: 'yizhou_wanyanloushi', factionId: 'dajin', cityId: 'city_fuyu', generalName: '完颜娄室', portrait: '/assets/NORTHEAST/yizhou_wanyanloushi.webp', eliteName: '七水部铁骑', eliteTier: 1  },   // 按史：完颜娄室出完颜部，统七水诸部骑兵，追擒天祚帝、富平破宋五路；不以军政通制「猛安谋克」冒充其专属番号（《金史·完颜娄室传》）。

        { generalId: 'jurchen_wanyanzongbi', factionId: 'dajin', cityId: 'city_huining', generalName: '完颜宗弼', portrait: '/assets/NORTHEAST/jurchen_wanyanzongbi.webp', eliteName: '铁浮图', eliteTier: 1  },   // 按史：完颜宗弼统重甲骑兵铁浮图、拐子马两翼（《金史·完颜宗弼传》；郾城、顺昌硬战）

        { generalId: 'mohe_wanyanzonghan', factionId: 'dajin', cityId: 'city_huining', generalName: '完颜宗翰', portrait: '/assets/NORTHEAST/mohe_wanyanzonghan.webp', eliteName: '女真铁骑', eliteTier: 1 },

    
        { generalId: 'dajin_gen_602', factionId: 'dajin', cityId: 'city_huining', generalName: '乌雅束', portrait: '/assets/NORTHEAST/dajin_gen_602.webp', eliteName: '大金中军精骑', eliteTier: 3 },   // 立绘入库（2026-11-26）：dajin_wuyashu.png
        { generalId: 'dajin_gen_607', factionId: 'dajin', cityId: 'city_changan', generalName: '完颜杲', portrait: '/assets/NORTHEAST/dajin_gen_607.webp', eliteName: '辽东猛安', eliteTier: 2 },   // 立绘入库（2026-11-26）：dajin_wanyangao.png
        { generalId: 'dajin_gen_612', factionId: 'dajin', cityId: 'city_wendeng', generalName: '完颜郑家奴', portrait: '/assets/NORTHEAST/dajin_gen_612.webp', eliteName: '大金征战锐卒', eliteTier: 4 },   // 立绘入库（2026-11-26）：dajin_wanyanzhengjianu.png
        { generalId: 'dajin_gen_613', factionId: 'dajin', cityId: 'city_shouxian', generalName: '完颜亮', portrait: '/assets/NORTHEAST/dajin_gen_613.webp', eliteName: '大金征战锐卒', eliteTier: 4 },   // 立绘入库（2026-11-26）：dajin_wanyanliang.png
        { generalId: 'dajin_gen_614', factionId: 'dajin', cityId: 'city_qufu', generalName: '张安国', portrait: '/assets/NORTHEAST/dajin_zhanganguo.webp', eliteName: '大金征战锐卒', eliteTier: 4 },   // 立绘入库（2026-11-26）：dajin_zhanganguo.png
        { generalId: 'dajin_gen_615', factionId: 'dajin', cityId: 'city_bianliang', generalName: '纥石烈志宁', portrait: '/assets/NORTHEAST/dajin_gen_615.webp', eliteName: '山东猛安', eliteTier: 2 },   // 立绘入库（2026-11-26）：dajin_heshiliezhining.png
        { generalId: 'dajin_gen_621', factionId: 'dajin', cityId: 'city_beijing', generalName: '完颜承晖', portrait: '/assets/NORTHEAST/dajin_gen_621.webp', eliteName: '大金征战锐卒', eliteTier: 4 },   // 立绘入库（2026-11-26）：dajin_wanyanchenghui.png
        { generalId: 'dajin_gen_624', factionId: 'dajin', cityId: 'city_bianliang', generalName: '崔立', portrait: '/assets/NORTHEAST/dajin_cuili.webp', eliteName: '大金征战锐卒', eliteTier: 4 },   // 立绘入库（2026-11-26）：dajin_cuili.png
        // 🔴 [2026-11-15 按史补齐城堡时代燕云军团] 武仙（约1180–1234，《金史·卷一一八·武仙传》：1220年封恒山公、开府真定统河北九府州，金末河北九公之首）
        { generalId: 'hengshan_wuxian', factionId: 'dajin', cityId: 'city_zhending', generalName: '武仙', portrait: '/assets/WEI/hengshan_wuxian.webp', eliteName: '恒山公府锐卒', eliteTier: 3 },
    ],

    xianbei: [
        { generalId: 'xianbei_tuobamao', factionId: 'xianbei', cityId: 'city_gaxian', generalName: '拓跋毛', portrait: '/assets/XIANBEI/xianbei_tuobamao.webp', eliteName: '鲜卑骑手', eliteTier: 4 },
        { generalId: 'xianbei_ruoluobaneng', factionId: 'xianbei', cityId: 'city_xinghe', generalName: '若罗拔能', portrait: '/assets/XIANBEI/xianbei_ruoluobaneng.webp', eliteName: '河西鲜卑重骑', eliteTier: 3 },
    
        { generalId: 'xianbei_gen_178', factionId: 'xianbei', cityId: 'city_chilechuan', generalName: '苏拔廆', portrait: '/assets/XIANBEI/xianbei_gen_178.webp', eliteName: '鲜卑征战锐卒', eliteTier: 4 },
        { generalId: 'xianbei_gen_208', factionId: 'xianbei', cityId: 'city_xinghe', generalName: '檀石槐', portrait: '/assets/XIANBEI/xianbei_gen_208.webp', eliteName: '鲜卑控弦', eliteTier: 1 },
        { generalId: 'xianbei_gen_217', factionId: 'xianbei', cityId: 'city_datong', generalName: '和连', portrait: '/assets/XIANBEI/xianbei_gen_217.webp', eliteName: '鲜卑征战锐卒', eliteTier: 4 },
        { generalId: 'xianbei_gen_288', factionId: 'xianbei', cityId: 'city_fuhan', generalName: '治无戴', portrait: '/assets/XIANBEI/xianbei_gen_288.webp', eliteName: '鲜卑征战锐卒', eliteTier: 4 },
        { generalId: 'xianbei_gen_307', factionId: 'xianbei', cityId: 'city_wuwei', generalName: '秃发树机能', portrait: '/assets/XIANBEI/xianbei_gen_307.webp', eliteName: '凉州鲜卑骑', eliteTier: 2 },
        { generalId: 'xianbei_gen_312', factionId: 'xianbei', cityId: 'city_yunwu', generalName: '侯弹勃', portrait: '/assets/XIANBEI/xianbei_gen_312.webp', eliteName: '鲜卑征战锐卒', eliteTier: 4 },
        { generalId: 'xianbei_gen_313', factionId: 'xianbei', cityId: 'city_wuwei', generalName: '没骨能', portrait: '/assets/XIANBEI/xianbei_gen_313.webp', eliteName: '鲜卑征战锐卒', eliteTier: 4 },
        { generalId: 'xianbei_gen_345', factionId: 'xianbei', cityId: 'city_feiru', generalName: '段兰', portrait: '/assets/XIANBEI/xianbei_gen_345.webp', eliteName: '鲜卑征战锐卒', eliteTier: 4 },
        { generalId: 'xianbei_shouling', factionId: 'xianbei', cityId: 'city_gaxian', generalName: '鲜卑武将', portrait: '/assets/XIANBEI/xianbei_shouling.webp', eliteName: '鲜卑卫戍锐卒', eliteTier: 4 },   // 原写「鲜卑南下统帅」
    ],

    suolun: [

    { generalId: 'suolun_mabudai', factionId: 'suolun', cityId: 'city_bukui', generalName: '玛布岱', portrait: '/assets/NORTHEAST/suolun_mabudai.webp', eliteName: '卜奎戍兵', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 康熙三十年主持筑齐齐哈尔（卜奎）城
    { generalId: 'suolun_guiguda', factionId: 'suolun', cityId: 'city_yeren_base', generalName: '桂古达尔', portrait: '/assets/NORTHEAST/suolun_guiguda.webp', eliteName: '达斡尔骑手', eliteTier: 4 },   // 🔴 [2026-12-24 晋级赛补第五将] 1651年守城抗哈巴罗夫
        { generalId: 'suolun_bomuboguoer', cityId: 'city_yakesa', generalName: '博穆博果尔', portrait: '/assets/NORTHEAST/suolun_bomuboguoer.webp', eliteName: '达斡尔骑手', eliteTier: 4 },
        { generalId: 'dawoer_baerdaqi', factionId: 'suolun', cityId: 'city_yeren_base', generalName: '巴尔达齐', portrait: '/assets/NORTHEAST/dawoer_baerdaqi.webp', eliteName: '达斡尔骑手', eliteTier: 4 },

        { generalId: 'aola_menglielun', factionId: 'suolun', cityId: 'city_yakesa', generalName: '孟烈伦', portrait: '/assets/NORTHEAST/aola_menglielun.webp', eliteName: '达斡尔骑手', eliteTier: 4 },

    ],

    dongxia: [

        { generalId: 'dongxia_puxianwannu', cityId: 'city_xupin', generalName: '蒲鲜万奴', portrait: '/assets/NORTHEAST/dongxia_puxianwannu.webp', eliteName: '东夏骑手', eliteTier: 4 },
        { generalId: 'dazhen_wanyantiege', factionId: 'dajin', cityId: 'city_shuangchengzi', generalName: '完颜铁哥', portrait: '/assets/NORTHEAST/dazhen_wanyantiege.webp', eliteName: '恤品路女真骑', eliteTier: 4 },

    ],

    wula: { generalId: 'wula_buzhantai', cityId: 'city_wushecheng', generalName: '布占泰', portrait: '/assets/NORTHEAST/wula_buzhantai.webp', eliteName: '乌拉骑手', eliteTier: 4 },

    dada_ming: [
        { generalId: 'bfe_alutai', factionId: 'dada_ming', cityId: 'city_chilechuan', generalName: '阿鲁台', portrait: '/assets/XIANBEI/bfe_alutai.webp', eliteName: '阿苏特重甲骑', eliteTier: 3 },

        { generalId: 'dada_ming_dayanhan', cityId: 'city_chilechuan', generalName: '巴图蒙克', portrait: '/assets/XIANBEI/dada_ming_dayanhan.webp', eliteName: '察哈尔六万户', eliteTier: 2 },

        // 🔴 [2026-10-20 经典战规则] 癿加思兰＝鞑靼太师（1473 红盐池被王越夜袭）→ 河套（XIANBEI）；城堡时代漠南蒙古军团；立绘留空

        { generalId: 'gen_beg_arslan', cityId: 'city_chilechuan', generalName: '癿加思兰', portrait: '/assets/XIANBEI/gen_beg_arslan.webp', eliteName: '河套铁骑', eliteTier: 2 },   // 🔴 [2026-11-23 主人令「不要特指，用泛称」] 原「满都鲁铁骑」把蒙古大汗满都鲁的人名写进番号；《明史·卷三二七·鞑靼传》癿加思兰以鞑靼太师拥众入据河套（成化九年王越红盐池夜袭破其帐），据点即河套，改取驻地泛称「河套铁骑」

    
        { generalId: 'dada_ming_gen_132', factionId: 'dada_ming', cityId: 'city_kerulen', generalName: '满都海哈屯', portrait: '/assets/XIANBEI/dada_ming_gen_132.webp', eliteName: '察哈尔骑兵', eliteTier: 2 },
        { generalId: 'dada_ming_gen_666', factionId: 'dada_ming', cityId: 'city_kerulen', generalName: '本雅失里', portrait: '/assets/XIANBEI/dada_ming_gen_666.webp', eliteName: '鞑靼征战锐卒', eliteTier: 4 },
    ],

    keerqin: { generalId: 'keerqin_aoba', cityId: 'city_daerhan', generalName: '奥巴', portrait: '/assets/XIANBEI/keerqin_aoba.webp', eliteName: '科尔沁骑手', eliteTier: 4 },

    wure: { generalId: 'wure_wuzhaodu', cityId: 'city_niman', generalName: '乌昭度', portrait: '/assets/NORTHEAST/wure_wuzhaodu.webp', eliteName: '兀惹骑手', eliteTier: 4 },

    heishui: [
        { generalId: 'heishui_nishuli', cityId: 'city_lahasusu', generalName: '倪属利稽', portrait: '/assets/NORTHEAST/heishui_nishuli.webp', eliteName: '靺鞨骑手', eliteTier: 4 },
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'sushen_tudiji', factionId: 'heishui', cityId: 'city_fuyu', generalName: '突地稽', portrait: '/assets/NORTHEAST/sushen_tudiji.webp', eliteName: '肃慎骑手', eliteTier: 4 },
    ],

    yeren_nvzhen: { generalId: 'yeren_nvzhen_boke', cityId: 'city_yeren_base', generalName: '博克', portrait: '/assets/NORTHEAST/yeren_nvzhen_boke.webp', eliteName: '萨哈连骑手', eliteTier: 4 },

    wuji: { generalId: 'wuji_yilizhi', cityId: 'city_boduo', generalName: '乙力支', portrait: '/assets/NORTHEAST/wuji_yilizhi.webp', eliteName: '勿吉骑手', eliteTier: 4 },

    // 🔴 [2026-10-20 主人令「东丹/契丹同属辽，必须合并」] 耶律倍＝辽太子、东丹国王（东丹是辽属国）→ 统一挂大辽

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 kuye 块已并入 jilimi

    // 🔴 [2026-10-25 修] 突地稽＝粟末靺鞨，隋末率部内附、唐置营州（朝阳）安置（史实居住地，据点不动）。
    //    朝阳 2026-10-25 已按主人令改 WEI 河朔 → 他的军团应走「封建 × 河朔＝封建时代河朔军团」自动解；
    //    原来手写的「封建时代漠南军团」是漠南 XIANBEI 那一格的军团，与据点文化不符（文化同一链审计报错），已删掉。

    yilou: { generalId: 'yilou_naoya', cityId: 'city_fenglin', generalName: '恼犽', portrait: '/assets/NORTHEAST/yilou_naoya.webp', eliteName: '挹娄骑手', eliteTier: 4 },

    jilimi: [

        { generalId: 'jilimi_takuna', cityId: 'city_nanghar', generalName: '塔库纳', portrait: '/assets/NORTHEAST/jilimi_takuna.webp', eliteName: '吉里骑手', eliteTier: 4 },
        { generalId: 'jilimi_yaerqi', factionId: 'jilimi', cityId: 'city_baizhu', generalName: '雅尔齐', portrait: '/assets/NORTHEAST/jilimi_yaerqi.webp', eliteName: '库页骑手', eliteTier: 4 },   // 🔴 [2026-12-24 晋级赛补第五将] 乾隆朝库页陶姓姓长，无战功记载
        { generalId: 'nifuhe_baerhudai', factionId: 'jilimi', cityId: 'city_pennuli', generalName: '巴尔虎代', portrait: '/assets/NORTHEAST/nifuhe_baerhudai.webp', eliteName: '吉里骑手', eliteTier: 4 },

        { generalId: 'kuye_kuye_qichayi', factionId: 'jilimi', cityId: 'city_baizhu', generalName: '齐查伊', portrait: '/assets/NORTHEAST/kuye_kuye_qichayi.webp', eliteName: '库页骑手', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 kuye 块
        { generalId: 'feiyaka_cemutehe', factionId: 'jilimi', cityId: 'city_qiji', generalName: '策穆特赫', portrait: '/assets/NORTHEAST/feiyaka_cemutehe.webp', eliteName: '费雅喀骑手', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 feiyaka 块
    ],

    eluoke: { generalId: 'eluoke_amuhaer', cityId: 'city_nuotuoluo', generalName: '阿穆哈尔', portrait: '/assets/NORTHEAST/eluoke_amuhaer.webp', eliteName: '鄂罗克骑手', eliteTier: 4 },

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 feiyaka 块已并入 jilimi

        // ── 草原关隘 ──

    yuwen: [

        { generalId: 'yuwen_yuwentai', cityId: 'city_wuchuanzhen', generalName: '宇文泰', portrait: '/assets/CENTRAL/yuwen_yuwentai.webp', eliteName: '武川关陇铁骑', eliteTier: 1 },

        // 🔴 [2026-10-20 经典战规则] 宇文宪＝北周名将（570 攻轵关败于斛律光）→ 武川镇·宇文；名将；立绘留空

        { generalId: 'yuwen_yuwenxian', cityId: 'city_wuchuanzhen', generalName: '宇文宪', portrait: '/assets/CENTRAL/yuwen_yuwenxian.webp', eliteName: '武川关陇铁骑', eliteTier: 1 },

        { generalId: 'long2_weixiaokuan', factionId: 'yuwen', cityId: 'city_longzhou', generalName: '韦孝宽', portrait: '/assets/CENTRAL/long2_weixiaokuan.webp', eliteName: '玉壁百战锐师', eliteTier: 2 },

    
        { generalId: 'yuwen_gen_24', factionId: 'yuwen', cityId: 'city_changan', generalName: '宇文邕', portrait: '/assets/CENTRAL/yuwen_gen_24.webp', eliteName: '北周羽林', eliteTier: 1 },
        { generalId: 'yuwen_gen_419', factionId: 'yuwen', cityId: 'city_changan', generalName: '于谨', portrait: '/assets/XIANBEI/yuwen_gen_419.webp', eliteName: '江陵劲旅', eliteTier: 2 },
        { generalId: 'yuwen_gen_426', factionId: 'yuwen', cityId: 'city_luoyang', generalName: '王轨', portrait: '/assets/CENTRAL/yuwen_gen_426.webp', eliteName: '吕梁水师', eliteTier: 2 },
    ],

// ── 草原区 2026-06-18 ──

    // 🔴 [2026-11-03 主人令「还是单独算势力吧，没有打过仗的，可以旗号，颜色一致」] 同系政权单独成势力，旗号/颜色随本家
    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 xiliao 块已并入 liao_d

    // 🔴 [2026-11-03 主人令「还是单独算势力吧，没有打过仗的，可以旗号，颜色一致」] 同系政权单独成势力，旗号/颜色随本家
    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 houliao 块已并入 liao_d

    liao_d: [
        { generalId: 'bfe_xiaotalin', factionId: 'liao_d', cityId: 'city_linhuang', generalName: '萧挞凛', portrait: '/assets/XIANBEI/bfe_xiaotalin.webp', eliteName: '契丹铁林骁骑', eliteTier: 2 },

    { generalId: 'liao_d_yelniehu', factionId: 'liao_d', cityId: 'city_jilishan', generalName: '耶律聂呼', portrait: '/assets/XIANBEI/liao_d_yelniehu.webp', eliteName: '懿州戍兵', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 天辅元年蒺藜山御金之辽将（《金史》译写）
        { generalId: 'liao_d_yelvabaoji', cityId: 'city_linhuang', generalName: '耶律阿保机', portrait: '/assets/XIANBEI/liao_d_yelvabaoji.webp', eliteName: '契丹腹心骑', eliteTier: 1 },

        // 🔴 [2026-10-20 经典战规则] 萧排押＝辽将（1019 龟州之战主帅，被姜邯赞大破）→ 临潢府·大辽；普将；立绘留空

        // 🔴 [2026-10-20 经典战规则] 萧咄李＝辽驸马侍中（980 雁门关之战被杨业阵斩）→ 临潢府·大辽；普将；立绘留空

        { generalId: 'liao_d_xiaoduli', cityId: 'city_linhuang', generalName: '萧咄李', portrait: '/assets/XIANBEI/liao_d_xiaoduli.webp', eliteName: '皮室军', eliteTier: 4 },

        // 🔴 [2026-10-20 经典战规则] 韩德威＝辽将（995 子河汊之战被折御卿击败）→ 临潢府·大辽；普将；立绘留空

        // 🔴 [2026-10-20 经典战规则] 天祚帝＝辽末帝耶律延禧（1115 护步达冈亲征被完颜阿骨打大败）→ 临潢府·大辽；普将；立绘留空

        { generalId: 'liao_d_tianzuodi', cityId: 'city_linhuang', generalName: '天祚帝', portrait: '/assets/XIANBEI/liao_d_tianzuodi.webp', eliteName: '皮室军', eliteTier: 4 },

        { generalId: 'qidan_shulvping', cityId: 'city_linhuang', generalName: '述律平', portrait: '/assets/XIANBEI/qidan_shulvping.webp', factionId: 'liao_d', eliteName: '皮室军', eliteTier: 4 },

        { generalId: 'yel_yelvxiuge', factionId: 'liao_d', cityId: 'city_jiangsheng', generalName: '耶律休哥', portrait: '/assets/XIANBEI/yel_yelvxiuge.webp', eliteName: '契丹腹心骑', eliteTier: 1 },

        { generalId: 'dongdan_yelvbei', cityId: 'city_linhuang', generalName: '耶律倍', portrait: '/assets/XIANBEI/dongdan_yelvbei.webp', factionId: 'liao_d', eliteName: '皮室军', eliteTier: 4 },

        // （奥斯曼＝西喀喇汗末王，已移入 kala（喀喇汗国）块，见该势力条目）

    
        { generalId: 'liao_d_gen_28', factionId: 'liao_d', cityId: 'city_linhuang', generalName: '耶律德光', portrait: '/assets/XIANBEI/liao_d_gen_28.webp', eliteName: '皮室精骑', eliteTier: 1 },
        { generalId: 'liao_d_gen_31', factionId: 'liao_d', cityId: 'city_linhuang', generalName: '耶律隆绪', portrait: '/assets/XIANBEI/liao_d_gen_31.webp', eliteName: '南院铁骑', eliteTier: 2 },
        { generalId: 'liao_d_gen_546', factionId: 'liao_d', cityId: 'city_linhuang', generalName: '秃馁', portrait: '/assets/XIANBEI/liao_d_gen_546.webp', eliteName: '大辽征战锐卒', eliteTier: 4 },
        { generalId: 'liao_d_gen_570', factionId: 'liao_d', cityId: 'city_liaoyang', generalName: '萧逊宁', portrait: '/assets/XIANBEI/liao_d_gen_570.webp', eliteName: '大辽中军精骑', eliteTier: 3 },
        { generalId: 'liao_d_gen_577', factionId: 'liao_d', cityId: 'city_datong', generalName: '耶律宗真', portrait: '/assets/XIANBEI/liao_d_gen_577.webp', eliteName: '大辽征战锐卒', eliteTier: 4 },
        { generalId: 'liao_d_gen_578', factionId: 'liao_d', cityId: 'city_datong', generalName: '萧惠', portrait: '/assets/XIANBEI/liao_d_gen_578.webp', eliteName: '大辽征战锐卒', eliteTier: 4 },
        { generalId: 'liao_d_gen_603', factionId: 'liao_d', cityId: 'city_fuyu', generalName: '萧嗣先', portrait: '/assets/XIANBEI/liao_d_gen_603.webp', eliteName: '大辽征战锐卒', eliteTier: 4 },
        { generalId: 'bfe_cb_liao_d_1', factionId: 'liao_d', cityId: 'city_linhuang', generalName: '萧绰', portrait: '/assets/XIANBEI/bfe_cb_liao_d_1.webp', eliteName: '大辽皮室军', eliteTier: 1 },
        { generalId: 'qidan_tang_gen_465', factionId: 'liao_d', cityId: 'city_chaoyang', generalName: '孙万荣', portrait: '/assets/XIANBEI/qidan_tang_gen_465.webp', eliteName: '松漠契丹骑', eliteTier: 2 },
        { generalId: 'qidan_tang_gen_482', factionId: 'liao_d', cityId: 'city_lulong_pass', generalName: '可突于', portrait: '/assets/XIANBEI/qidan_tang_gen_482.webp', eliteName: '契丹中军精骑', eliteTier: 3 },
        { generalId: 'qidan_tang_gen_484', factionId: 'liao_d', cityId: 'city_youbeiping', generalName: '泥礼', portrait: '/assets/XIANBEI/qidan_tang_gen_484.webp', eliteName: '契丹征战锐卒', eliteTier: 4 },
    ],

    kumoxi: [

        { generalId: 'kumoxi_ahuihui', cityId: 'city_raoleshui', generalName: '阿会毁', portrait: '/assets/XIANBEI/kumoxi_ahuihui.webp', eliteName: '库莫奚骑手', eliteTier: 4 },
        { generalId: 'kumo_xiwanghuilibao', factionId: 'kumoxi', cityId: 'city_youbeiping', generalName: '回离保', portrait: '/assets/XIANBEI/kumo_xiwanghuilibao.webp', eliteName: '库莫奚骑手', eliteTier: 4 },

    ],

    geluolu: { generalId: 'geluolu_chisipijia', cityId: 'city_almaliq', generalName: '炽俟毗伽', portrait: '/assets/CENTRAL_ASIA/geluolu_chisipijia.webp', eliteName: '葛逻禄骑兵', eliteTier: 4 },

    tumed: { generalId: 'tumed_andahan', cityId: 'city_guihua', generalName: '俺答', portrait: '/assets/XIANBEI/tumed_andahan.webp', eliteName: '土默特顺义骑', eliteTier: 2 },

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 xiajiasi 块已并入 keerkezi

    xiongnu: [
        { generalId: 'dingling_weilu', factionId: 'xiongnu', cityId: 'city_xiaoyenisei', generalName: '卫律', portrait: '/assets/MONGOL/dingling_weilu.webp', eliteName: '匈奴骑手', eliteTier: 4 },
        { generalId: 'xiongnu_wujiang', factionId: 'xiongnu', cityId: 'city_shoujiangcheng', generalName: '匈奴武将', portrait: '/assets/MONGOL/xiongnu_wujiang.webp', eliteName: '匈奴骑手', eliteTier: 4 },   // 通用无名主将，史书未载匈奴将名的事件共用
        { generalId: 'xiongnu_hunxiewang', factionId: 'xiongnu', cityId: 'city_toumancheng', generalName: '浑邪王', portrait: '/assets/MONGOL/xiongnu_hunxiewang.webp', eliteName: '匈奴骑手', eliteTier: 4 },   // 🔴 [2026-10-25 按史] 经典战敌将；匈奴浑邪王，前121 河西败后降汉；据点姑臧（HEXI，浑邪王驻牧地）；王号即其名（本名未传，沿用项目口径）；用势力精锐鸣镝精骑
        { generalId: 'xiongnu_yizhixie', factionId: 'xiongnu', cityId: 'city_toumancheng', generalName: '伊稚斜单于', portrait: '/assets/MONGOL/xiongnu_yizhixie.webp', eliteName: '匈奴骑手', eliteTier: 4 },   // 🔴 [2026-10-25 按史] 经典战敌将；匈奴单于前126-前114，前119 漠北战败；据点头曼城（XIANBEI）；用势力精锐鸣镝精骑

        { generalId: 'xiongnu_maodun', cityId: 'city_toumancheng', generalName: '冒顿', portrait: '/assets/MONGOL/xiongnu_maodun.webp', eliteName: '单于王庭控弦', eliteTier: 1 },

        // 名将双身份：老上单于（据点武将＋剧本敌将）

        { generalId: 'bfe3_24', cityId: 'city_toumancheng', generalName: '老上单于', portrait: '/assets/MONGOL/bfe3_24.webp' , eliteName: '匈奴控弦', eliteTier: 3},

        // 名将双身份：儿单于（据点武将＋剧本敌将）

        { generalId: 'bfe3_34', cityId: 'city_toumancheng', generalName: '儿单于', portrait: '/assets/MONGOL/bfe3_34.webp' , eliteName: '匈奴控弦', eliteTier: 3},

        // 名将双身份：且鞮侯单于（据点武将＋剧本敌将）

        { generalId: 'bfe3_38', cityId: 'city_toumancheng', generalName: '且鞮侯单于', portrait: '/assets/MONGOL/bfe3_38.webp' , eliteName: '浚稽山骑', eliteTier: 1}, // 前99 浚稽山围击李陵本部

        // 名将双身份：北单于（据点武将＋剧本敌将）

        { generalId: 'bfe3_64', cityId: 'city_toumancheng', generalName: '北单于', portrait: '/assets/MONGOL/bfe3_64.webp' , eliteName: '北匈奴胡骑兵', eliteTier: 3},

        // 名将双身份：白羊王（据点武将＋剧本敌将）

        // 名将双身份：呼韩邪单于（据点武将＋剧本敌将）

        { generalId: 'chenli_d_zuoxianwang', factionId: 'xushouhui', cityId: 'city_wuchang', generalName: '张必先', portrait: '/assets/HUGUANG/chenli_d_zuoxianwang.webp', eliteName: '天完红巾', eliteTier: 4 },   // 🔴 [2026-10-28 按史明示] 张必先＝陈友谅太尉、陈理托孤重臣——天完（陈友谅一系）与陈汉按「前后相承并成一家」并挂；精锐「武昌卫军」T4

        { generalId: 'bfe_touman', factionId: 'xiongnu', cityId: 'city_toumancheng', generalName: '头曼', portrait: '/assets/MONGOL/bfe_touman.webp', eliteName: '匈奴控弦', eliteTier: 3 },
        // 🔴 [2026-11-03 主人令「同一个政权只许一个势力」] 原势力 huyan 并入：同一政权（延续/汗族）并成一个势力
        { generalId: 'huyan_peicen', factionId: 'xiongnu', cityId: 'city_naomaohu', generalName: '呼衍蒲奴', portrait: '/assets/MONGOL/huyan_peicen.webp', eliteName: '淖毛骑兵', eliteTier: 4 },
        { generalId: 'bfe_huyan_wang', factionId: 'xiongnu', cityId: 'city_toumancheng', generalName: '呼衍王', portrait: '/assets/MONGOL/bfe_huyan_wang.webp', eliteName: '北匈奴胡骑兵', eliteTier: 3 },
    
        { generalId: 'xiongnu_gen_42', factionId: 'han_xin', cityId: 'city_canhe', generalName: '韩王信', portrait: '/assets/MONGOL/xiongnu_gen_42.webp', eliteName: '匈奴征战锐卒', eliteTier: 4 },
        { generalId: 'xiongnu_gen_83', factionId: 'xiongnu', cityId: 'city_karakorum', generalName: '狐鹿姑单于', portrait: '/assets/MONGOL/xiongnu_gen_83.webp', eliteName: '单于庭骑', eliteTier: 2 },
        { generalId: 'xiongnu_gen_177', factionId: 'xiongnu', cityId: 'city_balikun', generalName: '於除鞬', portrait: '/assets/MONGOL/xiongnu_gen_177.webp', eliteName: '匈奴征战锐卒', eliteTier: 4 },
        { generalId: 'xiongnu_gen_180', factionId: 'xiongnu', cityId: 'city_meiji', generalName: '逢侯', portrait: '/assets/MONGOL/xiongnu_gen_180.webp', eliteName: '匈奴征战锐卒', eliteTier: 4 },
        { generalId: 'xiongnu_gen_183', factionId: 'xiongnu', cityId: 'city_guyangsai', generalName: '乌居战', portrait: '/assets/MONGOL/xiongnu_gen_183.webp', eliteName: '匈奴征战锐卒', eliteTier: 4 },
        { generalId: 'xiongnu_gen_192', factionId: 'xiongnu', cityId: 'city_bieshibali', generalName: '伊蠡王', portrait: '/assets/MONGOL/xiongnu_gen_192.webp', eliteName: '匈奴征战锐卒', eliteTier: 4 },
        { generalId: 'xiongnu_gen_199', factionId: 'xiongnu', cityId: 'city_lishi', generalName: '吾斯', portrait: '/assets/MONGOL/xiongnu_gen_199.webp', eliteName: '匈奴征战锐卒', eliteTier: 4 },
        { generalId: 'xiongnu_gen_200', factionId: 'xiongnu', cityId: 'city_lishi', generalName: '车纽', portrait: '/assets/MONGOL/xiongnu_gen_200.webp', eliteName: '匈奴征战锐卒', eliteTier: 4 },
        { generalId: 'xiongnu_gen_204', factionId: 'xiongnu', cityId: 'city_meiji', generalName: '左薁鞬台耆', portrait: '/assets/MONGOL/xiongnu_gen_204.webp', eliteName: '匈奴征战锐卒', eliteTier: 4 },
        { generalId: 'xiongnu_shouling', factionId: 'xiongnu', cityId: 'city_toumancheng', generalName: '匈奴武将', portrait: '/assets/MONGOL/xiongnu_shouling.webp', eliteName: '匈奴卫戍锐卒', eliteTier: 4 },   // 原写「匈奴祭天王庭守将」
        { generalId: 'xiongnu_shouling_2', factionId: 'xiongnu', cityId: 'city_toumancheng', generalName: '匈奴武将', portrait: '/assets/MONGOL/xiongnu_shouling_2.webp', eliteName: '匈奴卫戍锐卒营', eliteTier: 4 },   // 原写「匈奴右谷蠡王」
        { generalId: 'xiongnu_shouling_3', factionId: 'xiongnu', cityId: 'city_toumancheng', generalName: '匈奴武将', portrait: '/assets/MONGOL/xiongnu_shouling_3.webp', eliteName: '匈奴卫戍锐卒队', eliteTier: 4 },   // 原写「匈奴入塞骑将」
        { generalId: 'xiongnu_shouling_4', factionId: 'xiongnu', cityId: 'city_toumancheng', generalName: '匈奴武将', portrait: '/assets/MONGOL/xiongnu_shouling_4.webp', eliteName: '匈奴卫戍锐卒军', eliteTier: 4 },   // 原写「北匈奴左鹿蠡王」
        { generalId: 'xiongnu_shouling_5', factionId: 'xiongnu', cityId: 'city_toumancheng', generalName: '匈奴武将', portrait: '/assets/MONGOL/xiongnu_shouling_5.webp', eliteName: '匈奴卫戍锐卒卫', eliteTier: 4 },   // 原写「呼衍王二」
        { generalId: 'xiongnu_early_chanyu', factionId: 'xiongnu', cityId: 'city_toumancheng', generalName: '匈奴武将', portrait: '/assets/MONGOL/xiongnu_early_chanyu.webp', eliteName: '匈奴骑手', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前244年雁门对阵李牧之早期匈奴单于；原写「匈奴单于」
        { generalId: 'yudan_taizi', factionId: 'xiongnu', cityId: 'city_karakorum', generalName: '于单', portrait: '/assets/MONGOL/yudan_taizi.webp', eliteName: '单于卫戍锐卒', eliteTier: 4 },
    ],

    murong: [

        { generalId: 'murong_murongke', factionId: 'murong', cityId: 'city_anyang', generalName: '慕容恪', portrait: '/assets/XIANBEI/murong_murongke.webp', eliteName: '慕容铁骑', eliteTier: 2 },   // 🔴 [2026-11-07 按史] 前燕都邺（357 迁邺），慕容恪以太原王、太宰辅幼主慕容暐居邺（《晋书·慕容恪载记》）；邺归安阳 → 中原 CENTRAL，军团随据点
        { generalId: 'dingzhou_d_murongchui', factionId: 'murong', cityId: 'city_zhongshan', generalName: '慕容垂', portrait: '/assets/XIANBEI/dingzhou_d_murongchui.webp', eliteName: '慕容铁骑', eliteTier: 2 },   // 🔴 [2026-11-07 按史] 后燕 386 定都中山、慕容垂称帝于此（《晋书·慕容垂载记》）；中山 WEI 河朔，军团随据点（汉化后的河朔军制）

        { generalId: 'xiongding_murongyong', factionId: 'murong', cityId: 'city_shangdang', generalName: '慕容永', portrait: '/assets/XIANBEI/xiongding_murongyong.webp', eliteName: '慕容燕骑手', eliteTier: 4 },   // 🔴 [2026-11-07 按史] 西燕 386–394 都长子，慕容永称帝于长子（《魏书·徒何慕容永传》）；长子＝上党 → CENTRAL，军团随据点

        { generalId: 'yingzhou_ying_d_muronghuang', factionId: 'murong', cityId: 'city_jicheng', generalName: '慕容皝', portrait: '/assets/XIANBEI/yingzhou_ying_d_muronghuang.webp', eliteName: '慕容铁骑', eliteTier: 2 },

        { generalId: 'bfe3_87', factionId: 'murong', cityId: 'city_anyang', generalName: '慕容评', portrait: '/assets/XIANBEI/bfe3_87.webp', eliteName: '慕容燕骑手', eliteTier: 4 },   // 🔴 [2026-11-07 按史] 前燕太傅慕容评居邺、370 潞川之败自邺出奔（《晋书·慕容暐载记》）；邺归安阳 → CENTRAL
        { generalId: 'bfe3_90', factionId: 'murong', cityId: 'city_linzi', generalName: '慕容超', portrait: '/assets/XIANBEI/bfe3_90.webp', eliteName: '慕容燕骑手', eliteTier: 4 },   // 🔴 [2026-11-07 按史] 南燕都广固（青州），慕容超 405–410 在位守广固；广固未单立城 → 锚最近据点临淄（同为青州齐地，约 40km）→ CENTRAL，军团随据点
        { generalId: 'bfe_murongbao', factionId: 'murong', cityId: 'city_zhongshan', generalName: '慕容宝', portrait: '/assets/XIANBEI/bfe_murongbao.webp', eliteName: '中山铁骑', eliteTier: 3 },   // 🔴 [2026-11-07 按史] 后燕太子、396 即位于中山（《晋书·慕容宝载记》）；中山 WEI 河朔，军团随据点
    
        { generalId: 'murong_gen_360', factionId: 'murong', cityId: 'city_tongguan', generalName: '慕容冲', portrait: '/assets/XIANBEI/murong_gen_360.webp', eliteName: '慕容征战锐卒', eliteTier: 4 },
        { generalId: 'murong_gen_365', factionId: 'murong', cityId: 'city_taiyuan', generalName: '慕容农', portrait: '/assets/XIANBEI/murong_gen_365.webp', eliteName: '慕容征战锐卒', eliteTier: 4 },
    ],

    wuhuan: [
        { generalId: 'wuhuan_tadun', cityId: 'city_chaoyang', generalName: '蹋顿', portrait: '/assets/XIANBEI/wuhuan_tadun.webp', eliteName: '乌桓突骑', eliteTier: 4 },
        { generalId: 'wuhuan_qiuliju', factionId: 'wuhuan', cityId: 'city_chaoyang', generalName: '丘力居', portrait: '/assets/XIANBEI/wuhuan_qiuliju.webp', eliteName: '辽西乌桓骑', eliteTier: 4 },
        { generalId: 'wuhuan_louban', factionId: 'wuhuan', cityId: 'city_chaoyang', generalName: '楼班', portrait: '/assets/XIANBEI/wuhuan_louban.webp', eliteName: '辽西乌桓骑', eliteTier: 4 },
        { generalId: 'wuhuan_shouling', factionId: 'wuhuan', cityId: 'city_youbeiping', generalName: '乌桓武将', portrait: '/assets/XIANBEI/wuhuan_shouling.webp', eliteName: '乌桓卫戍锐卒', eliteTier: 4 },   // 原写「白山乌桓豪帅」
    ],   // 🔴 [2026-10-28 主人批迁] 蹋顿＝三郡乌桓大人，王庭柳城（今朝阳）：镇守/居住都算（史实三条依据）；白狼山＝207 败亡战场非驻地。文化随据点（朝阳＝河朔 WEI）

    yuan_d: [
        { generalId: 'yuan_shidielibisi', factionId: 'yuan_d', cityId: 'city_xingzhuting', generalName: '石迭里必思', portrait: '/assets/XIANBEI/yuan_shidielibisi.webp', eliteName: '耽罗牧场骑兵', eliteTier: 4 },   // 🔴 [2026-10-25 按史] 耽罗（济州）牧胡首领，1374 明月浦为高丽崔莹所斩（《高丽史·卷一一三·崔莹传》）
        { generalId: 'yuan_nahachu', factionId: 'yuan_d', cityId: 'city_yingchang', generalName: '纳哈出', portrait: '/assets/XIANBEI/yuan_nahachu.webp', eliteName: '上都虎贲骑手', eliteTier: 4 },   // 🔴 [2026-10-25 按史] 经典战敌将；元辽东太尉，1387 金山降明；据点应昌（XIANBEI）；用势力精锐秃鲁花军

        // 🔴 [2026-11-07 按史] 忽必烈的亲军＝世祖自建的侍卫亲军（中统初立武卫军，至元元年改侍卫亲军、置都指挥使，八年分左、右、中三卫，十六年增前、后二卫）；
        //    《元史·兵志二·宿卫》「中统三年…共领武卫军事…至元元年，改武卫为侍卫亲军」「至元十六年，以侍卫亲军创置前后二卫」，《元史·百官志》右卫条「中统三年，初置武卫」。
        //    原「蒙古突骑」是泛称（2026-11-04 复核 C 类），且与蒙哥、伯颜、扩廓帖木儿共号；档位比照禁军「羽林军」T2。
        { generalId: 'yuan_d_hubilie', cityId: 'city_shangdu', generalName: '忽必烈', portrait: '/assets/XIANBEI/yuan_d_hubilie.webp', eliteName: '大元宿卫亲军', eliteTier: 1 },
        { generalId: 'qingyuan_yijun_ounanxi', factionId: 'yuan_d', cityId: 'city_qingyuan', generalName: '欧南喜', portrait: '/assets/XIANBEI/qingyuan_yijun_ounanxi.webp', eliteName: '清远盐徒义军', eliteTier: 3 },   // 🔴 [2026-11-05 按A执行] 至元二十年（1283）九月广东盐户起事，二十一年于清远「僭王号，伪署丞相、招讨」，史无国号，故并入大元（同势力史实内战）；据点仍是清远

        // 🔴 [2026-10-20 经典战规则] 倒剌沙＝元上都派权臣（1328 两都之战被燕帖木儿击败）→ 上都·元朝；普将；立绘留空

        { generalId: 'yuan_d_daulashah', factionId: 'shangdu_jun', cityId: 'city_shangdu', generalName: '倒剌沙', portrait: '/assets/XIANBEI/yuan_d_daulashah.webp', eliteName: '上都虎贲骑手', eliteTier: 4 },   // 🔴 [2026-11-04 主人令「按历史修复」] 上都朝廷不是独立政权（元朝内战一方），势力并入大元，武将随本家；据点上都本来就是大元的城

        // 🔴 [2026-10-20 经典战规则] 脱脱＝元末丞相（1354 率大军围高邮，被张士诚击退）→ 上都·元朝；普将；立绘留空

        // 🔴 [2026-10-20 经典战规则] 蛮子海牙＝元将（1355 采石矶被常遇春击败）→ 姑孰·江南；文化随据点＝JIANGNAN；普将；立绘留空

        { generalId: 'gen_zhang_rou', factionId: 'yuan_d', cityId: 'city_baoding', generalName: '张柔', portrait: '/assets/XIANBEI/gen_zhang_rou.webp', eliteName: '保定破蔡劲旅', eliteTier: 2 },

        { generalId: 'da_yuan_kuokuotiemuer', factionId: 'yuan_d', cityId: 'city_karakorum', generalName: '扩廓帖木儿', portrait: '/assets/XIANBEI/da_yuan_kuokuotiemuer.webp', eliteName: '蒙古突骑', eliteTier: 2 },
        { generalId: 'gen_toghus_temur', factionId: 'yuan_d', cityId: 'city_yingchang', generalName: '脱古思帖木儿', portrait: '/assets/XIANBEI/gen_toghus_temur.webp', eliteName: '上都虎贲骑手', eliteTier: 4 },

        { generalId: 'chahar_yantiemuer', factionId: 'yuan_d', cityId: 'city_xinghe', generalName: '燕帖木儿', portrait: '/assets/XIANBEI/chahar_yantiemuer.webp', eliteName: '钦察亲军骑', eliteTier: 2 },
        { generalId: 'bfe3_74', cityId: 'city_xinghe', generalName: '轲比能', portrait: '/assets/XIANBEI/bfe3_74.webp', factionId: 'xianbei' , eliteName: '鲜卑弓骑', eliteTier: 4 },

    
        { generalId: 'yuan_d_gen_37', factionId: 'yuan_d', cityId: 'city_karakorum', generalName: '海山', portrait: '/assets/XIANBEI/yuan_d_gen_37.webp', eliteName: '蒙古漠北骑', eliteTier: 2 },
        { generalId: 'yuan_d_gen_636', factionId: 'yuan_d', cityId: 'city_bianliang', generalName: '阿里海牙', portrait: '/assets/XIANBEI/yuan_d_gen_636.webp', eliteName: '襄阳炮兵', eliteTier: 1 },
        { generalId: 'yuan_d_gen_637', factionId: 'yuan_d', cityId: 'city_yangzhou', generalName: '阿术', portrait: '/assets/XIANBEI/yuan_d_gen_637.webp', eliteName: '江汉铁骑', eliteTier: 1 },
        { generalId: 'yuan_d_gen_638', factionId: 'yuan_d', cityId: 'city_panyu', generalName: '张弘范', portrait: '/assets/XIANBEI/yuan_d_gen_638.webp', eliteName: '崖山元水师', eliteTier: 1 },
        { generalId: 'yuan_d_gen_655', factionId: 'yuan_d', cityId: 'city_beijing', generalName: '赫厮', portrait: '/assets/XIANBEI/yuan_d_gen_655.webp', eliteName: '大元征战锐卒', eliteTier: 4 },
        { generalId: 'yuan_d_gen_657', factionId: 'yuan_d', cityId: 'city_beijing', generalName: '妥懽贴睦尔', portrait: '/assets/XIANBEI/yuan_d_gen_657.webp', eliteName: '大元征战锐卒', eliteTier: 4 },
        { generalId: 'yuan_d_gen_660', factionId: 'yuan_d', cityId: 'city_tuodongcheng', generalName: '达里麻', portrait: '/assets/XIANBEI/yuan_d_gen_660.webp', eliteName: '大元征战锐卒', eliteTier: 4 },
        { generalId: 'yuan_d_gen_738', factionId: 'yuan_d', cityId: 'city_qingjingsi', generalName: '史弼', portrait: '/assets/MONGOL/yuan_d_gen_738.webp', eliteName: '征爪哇水师', eliteTier: 4 },
        // 🔴 [2026-11-26 UU 九幕 v3] 忽都＝大理路蒙古万户（1277 牙嵩延破象）；挂老官屯（距牙嵩延 47km）
        { generalId: 'yuan_d_hudu', factionId: 'yuan_d', cityId: 'city_dali_city', generalName: '忽都', portrait: '/assets/MONGOL/yuan_d_hudu.webp', eliteName: '大元征战锐卒', eliteTier: 4 },   // 挂 evt_1939 出发点大理羊苴咩（UU 2026-11-26）
        // 🔴 [2026-11-26 UU] 忻都＝弘安之役东路军元帅（《元史》卷一二／日本外史）；挂合浦出海点金海；作 evt_1943 对手
        { generalId: 'yuan_d_xindu', factionId: 'yuan_d', cityId: 'city_gimhae', generalName: '忻都', portrait: '/assets/MONGOL/yuan_d_xindu.webp', eliteName: '大元征战锐卒', eliteTier: 4 },
    ],

    shaodang: [

        { generalId: 'shaodang_mitang', cityId: 'city_maqu', generalName: '迷唐', portrait: '/assets/TIBET/shaodang_mitang.webp', eliteName: '烧当骑兵', eliteTier: 4 },

        // 🔴 [2026-10-20 主人令「这些据点违规了……请删除。据点中有武将的话，请放到相同风格的临近据点」] 原据点 city_qiangyi 已删 → 迁玛曲（同建筑风格最近），仍挂本政权 qiangfang

    
        { generalId: 'shaodang_gen_197', factionId: 'shaodang', cityId: 'city_ledu', generalName: '那离', portrait: '/assets/TIBET/shaodang_gen_197.webp', eliteName: '烧当征战锐卒', eliteTier: 4 },
        { generalId: 'shaodang_shouling', factionId: 'shaodang', cityId: 'city_maqu', generalName: '烧当武将', portrait: '/assets/TIBET/shaodang_shouling.webp', eliteName: '烧当卫戍锐卒', eliteTier: 4 },   // 原写「狐奴归附复叛豪帅」
    ],

    xueyantuo: [
        { generalId: 'xueyantuo_yinan', cityId: 'city_karakorum', generalName: '夷男', portrait: '/assets/MONGOL/xueyantuo_yinan.webp', eliteName: '铁山薛延陀骑', eliteTier: 2 }, // 🔴 [2026-11-27 UU27] bf_yanran_stone→city_karakorum
        { generalId: 'xueyantuo_gen_448', factionId: 'xueyantuo', cityId: 'city_karakorum', generalName: '拔灼', portrait: '/assets/MONGOL/xueyantuo_gen_448.webp', eliteName: '薛延征战锐卒', eliteTier: 4 },
    ],

    // 骨力裴罗＝回纥（后改称回鹘）汗国开国可汗，回纥/回鹘/博尔巴任回鹘是同一汗国 → 统一挂回鹘

    kereyid: [

        { generalId: 'kereyid_wanghan', cityId: 'city_karakorum', generalName: '脱斡霖', portrait: '/assets/MONGOL/kereyid_wanghan.webp', eliteName: '克烈骑手', eliteTier: 4 },
        { generalId: 'kelie_zhaheganbu', factionId: 'kereyid', cityId: 'city_douweihunhe', generalName: '札合敢不', portrait: '/assets/MONGOL/kelie_zhaheganbu.webp', eliteName: '克烈骑手', eliteTier: 4 },

    ],

    naiman: [
        { generalId: 'naiman_taiyanghan', cityId: 'city_fuhai', generalName: '塔阳', portrait: '/assets/MONGOL/naiman_taiyanghan.webp', eliteName: '乃蛮骑兵', eliteTier: 4 },
        { generalId: 'gen_kuchlug', factionId: 'naiman', cityId: 'city_yeerdishi', generalName: '屈出律', portrait: '/assets/MONGOL/gen_kuchlug.webp', eliteName: '阿尔泰骑兵', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 aertai 块
    ],

    tatar: { generalId: 'tatar_mieguzhen', cityId: 'city_tatar', generalName: '蔑古真', portrait: '/assets/MONGOL/tatar_mieguzhen.webp', eliteName: '塔塔尔骑手', eliteTier: 4 },

    gaoche: [

        { generalId: 'gaoche_afuzhiluo', cityId: 'city_duluohe', generalName: '阿伏至罗', portrait: '/assets/MONGOL/gaoche_afuzhiluo.webp', eliteName: '高车骑兵', eliteTier: 3 },


    
        { generalId: 'gaoche_shouling', factionId: 'gaoche', cityId: 'city_duluohe', generalName: '高车武将', portrait: '/assets/MONGOL/gaoche_shouling.webp', eliteName: '高车卫戍锐卒', eliteTier: 4 },   // 原写「高车袁纥部大人」
    ],

    tujue: [
        { generalId: 'tujue_abo_dagan', factionId: 'tujue', cityId: 'city_hangai', generalName: '阿波达干', portrait: '/assets/MONGOL/tujue_abo_dagan.webp', eliteName: '附离骑', eliteTier: 4 },   // 🔴 [2026-10-25 按史] 经典战敌将；东突厥左厢十一部首领；「阿波达干」疑为名+官号，史书仅此一称；据点头曼城（XIANBEI）；用势力精锐附离亲卫

        { generalId: 'tujue_ashinatumen', cityId: 'city_hangai', generalName: '阿史那土门', portrait: '/assets/MONGOL/tujue_ashinatumen.webp', eliteName: '突厥铁骑', eliteTier: 1 },

        // 🔴 [2026-10-20 经典战规则] 颉利可汗＝东突厥末代大可汗（630 阴山之战被李靖夜袭），于都斤山·突厥；普将；立绘留空

        // 🔴 [2026-10-20 经典战规则] 乌苏米施可汗＝后突厥末代可汗（744 被回纥骨力裴罗击灭）→ 于都斤山·突厥；普将；立绘留空

        { generalId: 'tujue_wusumishi', cityId: 'city_hangai', generalName: '乌苏米施可汗', portrait: '/assets/MONGOL/tujue_wusumishi.webp', eliteName: '附离骑', eliteTier: 4 },

        { generalId: 'pugu_ashinaguduolu', factionId: 'tujue', cityId: 'city_heishacheng', generalName: '骨咄禄', portrait: '/assets/MONGOL/pugu_ashinaguduolu.webp', eliteName: '突厥铁骑', eliteTier: 1 },

        { generalId: 'heisha_d_houlihu', factionId: 'xiongnu', cityId: 'city_karakorum', generalName: '呴犁湖', portrait: '/assets/MONGOL/heisha_d_houlihu.webp', eliteName: '匈奴骑手', eliteTier: 4 },

        { generalId: 'bfe_ashina_duzhi', factionId: 'xijue', cityId: 'city_suiye', generalName: '阿史那都支', portrait: '/assets/CENTRAL_ASIA/bfe_ashina_duzhi.webp', eliteName: '十姓铁骑', eliteTier: 4 },
        // 🔴 [2026-11-03 主人令「同一个政权只许一个势力」] 原势力 ashina 并入：同一政权（延续/汗族）并成一个势力
        { generalId: 'ashina_ashinayandou', factionId: 'tujue', cityId: 'city_fuhai', generalName: '阿史那燕都', portrait: '/assets/MONGOL/ashina_ashinayandou.webp', eliteName: '突厥骑兵', eliteTier: 4 },
        // 🔴 [2026-11-03 主人令「同一个政权只许一个势力」] 原势力 ashide 并入：同一政权（延续/汗族）并成一个势力
        { generalId: 'ashide_ashidejieli', factionId: 'tujue', cityId: 'city_heishacheng', generalName: '阿史德颉利', portrait: '/assets/MONGOL/ashide_ashidejieli.webp', eliteName: '附离骑', eliteTier: 4 },
        // 🔴 [2026-11-05 主人令「颉利可汗归突厥、据点定燕然、删掉挂唐的重复条目」] 唯一身份：东突厥颉利可汗，据燕然山（bf_yanran，MONGOL 文化）；此前同一人还挂在 tang 数组下、且本条缺据点，今合并为一条
        { generalId: 'tujue_xielikehan', factionId: 'tujue', cityId: 'city_karakorum', generalName: '颉利可汗', portrait: '/assets/MONGOL/tujue_xielikehan.webp', eliteName: '附离骑', eliteTier: 4 },
    
        { generalId: 'tujue_gen_23', factionId: 'tujue', cityId: 'city_talas', generalName: '室点密', portrait: '/assets/MONGOL/tujue_gen_23.webp', eliteName: '西突厥铁骑', eliteTier: 1 },
        { generalId: 'tujue_gen_428', factionId: 'tujue', cityId: 'city_karakorum', generalName: '阿史那摄图', portrait: '/assets/MONGOL/tujue_gen_428.webp', eliteName: '突厥征战锐卒', eliteTier: 4 },
        { generalId: 'tujue_gen_432', factionId: 'tujue', cityId: 'city_talas', generalName: '阿史那玷厥', portrait: '/assets/MONGOL/tujue_gen_432.webp', eliteName: '达头设精骑', eliteTier: 2 },
        { generalId: 'tujue_gen_438', factionId: 'tujue', cityId: 'city_karakorum', generalName: '阿史那咄吉世', portrait: '/assets/MONGOL/tujue_gen_438.webp', eliteName: '东突厥控弦', eliteTier: 2 },
        { generalId: 'tujue_gen_450', factionId: 'tujue', cityId: 'city_fuhai', generalName: '阿史那斛勃', portrait: '/assets/MONGOL/tujue_gen_450.webp', eliteName: '突厥征战锐卒', eliteTier: 4 },
        { generalId: 'tujue_gen_460', factionId: 'tujue', cityId: 'city_guihua', generalName: '阿史那泥熟匐', portrait: '/assets/MONGOL/tujue_gen_460.webp', eliteName: '突厥征战锐卒', eliteTier: 4 },
        { generalId: 'tujue_gen_462', factionId: 'tujue', cityId: 'city_heishacheng', generalName: '默啜', portrait: '/assets/MONGOL/tujue_gen_462.webp', eliteName: '默啜精骑', eliteTier: 2 },
        { generalId: 'tujue_gen_476', factionId: 'tujue', cityId: 'city_hangai', generalName: '同俄特勤', portrait: '/assets/MONGOL/tujue_gen_476.webp', eliteName: '突厥征战锐卒', eliteTier: 4 },
    ],

    hongirad: { generalId: 'hongirad_dexuechan', cityId: 'city_erguna', generalName: '德薛禅', portrait: '/assets/MONGOL/hongirad_dexuechan.webp', eliteName: '弘吉剌骑手', eliteTier: 4 },

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 choros 块已并入 oirat_ming


    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 cheshihou 块已并入 shanshan

    kaerka: [
        { generalId: 'gen_chogtu_khan', factionId: 'kaerka', cityId: 'city_karakorum', generalName: '却图汗', portrait: '/assets/MONGOL/gen_chogtu_khan.webp', eliteName: '蒙古重骑', eliteTier: 4  },   // 按史：却图汗为喀尔喀蒙古部首领（1637 青海湖败亡），与 1204 怯薛无涉；复用喀尔喀重骑 T4 同番号

        { generalId: 'kaerka_abadaihan', cityId: 'city_duluohe', generalName: '阿巴岱', portrait: '/assets/MONGOL/kaerka_abadaihan.webp', eliteName: '喀尔喀骑手', eliteTier: 4 },
        { generalId: 'tushetu_tuxietuhan', factionId: 'kaerka', cityId: 'city_kulun', generalName: '衮布', portrait: '/assets/MONGOL/tushetu_tuxietuhan.webp', eliteName: '喀尔喀骑手', eliteTier: 4 },

        { generalId: 'zhasaketu_zhasakesubadi', factionId: 'kaerka', cityId: 'city_temermen', generalName: '素巴第', portrait: '/assets/MONGOL/zhasaketu_zhasakesubadi.webp', eliteName: '喀尔喀骑手', eliteTier: 4 },

        { generalId: 'tumengken_tumengken', factionId: 'kaerka', cityId: 'city_baidalik', generalName: '图蒙肯', portrait: '/assets/MONGOL/tumengken_tumengken.webp', eliteName: '喀尔喀骑手', eliteTier: 4 },

        { generalId: 'tuva_qinggunzabu', factionId: 'kaerka', cityId: 'city_teshuolankalun', generalName: '青滚杂卜', portrait: '/assets/MONGOL/tuva_qinggunzabu.webp', eliteName: '喀尔喀骑手', eliteTier: 4 },

        { generalId: 'chechen_chechenhanshuolei', factionId: 'kaerka', cityId: 'city_bayantumen', generalName: '硕垒', portrait: '/assets/MONGOL/chechen_chechenhanshuolei.webp', eliteName: '喀尔喀骑手', eliteTier: 4 },

        { generalId: 'nuoyan_d_sanyinnuoyan', eliteName: '喀尔喀重骑', eliteTier: 4, factionId: 'kaerka', cityId: 'city_hangai', generalName: '三音诺颜', portrait: '/assets/MONGOL/nuoyan_d_sanyinnuoyan.webp' },

    ],

    ongut: { generalId: 'ongut_alawusi', cityId: 'city_jingzhou', generalName: '阿剌兀思', portrait: '/assets/XIANBEI/ongut_alawusi.webp', eliteName: '汪古骑手', eliteTier: 4 },

    rouran: [
        { generalId: 'rouran_doulun', factionId: 'rouran', cityId: 'city_yanran_stone', generalName: '豆仑可汗', portrait: '/assets/MONGOL/rouran_doulun.webp', eliteName: '柔然汗庭铁骑', eliteTier: 3 },

        { generalId: 'rouran_shelun', cityId: 'city_yanran_stone', generalName: '社仑', portrait: '/assets/MONGOL/rouran_shelun.webp', eliteName: '柔然汗庭铁骑', eliteTier: 3 },

        // 🔴 [2026-10-20 经典战规则] 阿那瓌＝柔然末代可汗（552 被突厥土门击败自杀）→ 赛尔乌苏·柔然；普将；立绘留空

        //    军团按「武将时代×据点文化」：MONGOL×封建＝封建时代突厥军团

        { generalId: 'rouran_anagui', cityId: 'city_yanran_stone', generalName: '阿那瓌', portrait: '/assets/MONGOL/rouran_anagui.webp', eliteName: '柔然骑手', eliteTier: 4 },

        { generalId: 'yujiulu_yujiulv', factionId: 'rouran', cityId: 'city_ruoshui', generalName: '郁久闾大檀', portrait: '/assets/XIANBEI/yujiulu_yujiulv.webp', eliteName: '柔然骑手', eliteTier: 4 },

    
        { generalId: 'rouran_gen_390', factionId: 'rouran', cityId: 'city_hanhai', generalName: '郁久闾吐贺真', portrait: '/assets/MONGOL/rouran_gen_390.webp', eliteName: '柔然征战锐卒', eliteTier: 4 },
    ],

    // 🔴 [2026-10-26 主人令「车师势力本该挂车师王（如车师后王姑句，库内缺，属新增武将＝③档）…要改」]
    //    姑句＝车师后王（《汉书·卷96下·西域传》：元始中，车师后王姑句以道当为拄置、亡降匈奴），王治务涂谷＝务涂城；
    //    四闸：亲统决断无载／史载实胜无／格局分量小国之王／对阵有名无 → 普将。立绘留空。
    chagatai: [
        { generalId: 'chagatai_gouju', factionId: 'chagatai', cityId: 'city_bieshibali', generalName: '姑句', portrait: '/assets/WESTERN/chagatai_gouju.webp', eliteName: '车师锐骑', eliteTier: 4 },
        { generalId: 'chagatai_chexie', factionId: 'chagatai', cityId: 'city_gaochangcheng', generalName: '车歇', portrait: '/assets/WESTERN/chagatai_chexie.webp', eliteName: '车师前部劲卒', eliteTier: 4 },   // 🔴 [2026-12-24 晋级赛补第五将] 车伊洛之子，留守抗沮渠安周
        { generalId: 'chagatai_cheyiluo', factionId: 'chagatai', cityId: 'city_gaochangcheng', generalName: '车伊洛', portrait: '/assets/WESTERN/chagatai_cheyiluo.webp', eliteName: '车师前部劲卒', eliteTier: 4 },   // 🔴 [2026-12-24 晋级赛补第五将] 车师前部王，破沮渠无讳、焉耆东关七城
        { generalId: 'chagatai_gen_87', factionId: 'chagatai', cityId: 'city_tuokexun', generalName: '乌贵', portrait: '/assets/WESTERN/chagatai_gen_87.webp', eliteName: '车师征战锐卒', eliteTier: 4 },
        { generalId: 'chagatai_gen_190', factionId: 'chagatai', cityId: 'city_bieshibali', generalName: '军就', portrait: '/assets/WESTERN/chagatai_gen_190.webp', eliteName: '车师征战锐卒', eliteTier: 4 },
        { generalId: 'chagatai_shouling', factionId: 'chagatai', cityId: 'city_bieshibali', generalName: '车师武将', portrait: '/assets/WESTERN/chagatai_shouling.webp', eliteName: '车师卫戍锐卒', eliteTier: 4 },   // 原写「车师主将」
    ],

    // 🔴 [2026-11-01 主人令「河西不足最低线 10，请处理」·按史补]
    //    甘州回鹘（河西回鹘）可汗夜落纥，据甘州（张掖，HEXI 河西文化）；894–1036 立国，屡拒西夏，1036 亡于李元昊。
    //    普将（四闸：区域政权、史载实胜不细，存疑列普将）；精锐「回鹘铁骑」T3（风土之兵，控丝路咽喉）；立绘留空。
    // 🔴 [2026-11-03 主人令「还是单独算势力吧，没有打过仗的，可以旗号，颜色一致」] 同系政权单独成势力，旗号/颜色随本家
    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 ganzhou_huihu 块已并入 huihu

    huihu: [

        { generalId: 'huihu_dunmohedagan', cityId: 'city_karakorum', generalName: '顿莫贺达干', portrait: '/assets/MONGOL/huihu_dunmohedagan.webp', eliteName: '回鹘骑手', eliteTier: 4 },

        // 🔴 [2026-10-20 经典战规则] 㕎馺可汗＝回鹘汗国末代可汗（840 被黠戛斯攻灭）→ 青岭牙帐·回鹘；普将；立绘留空

        { generalId: 'huihu_wusa', cityId: 'city_karakorum', generalName: '㕎馺可汗', portrait: '/assets/MONGOL/huihu_wusa.webp', eliteName: '回鹘骑手', eliteTier: 4 },

        { generalId: 'porbazhyn_mouyu', cityId: 'city_woluduobali', generalName: '牟羽可汗', portrait: '/assets/MONGOL/porbazhyn_mouyu.webp', factionId: 'huihu', eliteName: '瀚海回鹘骑', eliteTier: 2 },   // 博尔巴任专属；骨力裴罗只留卜古罕城

        { generalId: 'huige_gulipeiluo', cityId: 'city_woluduobali', generalName: '骨力裴罗', portrait: '/assets/MONGOL/huige_gulipeiluo.webp', factionId: 'huihu', eliteName: '瀚海回鹘骑', eliteTier: 2 },

        { generalId: 'yaoluoge_yaoluogepusa', factionId: 'huihu', cityId: 'city_suoling', generalName: '药罗葛菩萨', portrait: '/assets/MONGOL/yaoluoge_yaoluogepusa.webp', eliteName: '瀚海回鹘骑', eliteTier: 2 },

    
        { generalId: 'huihu_gen_451', factionId: 'huihu', cityId: 'city_karakorum', generalName: '比粟毒', portrait: '/assets/MONGOL/huihu_gen_451.webp', eliteName: '回鹘征战锐卒', eliteTier: 4 },
        { generalId: 'huihu_gen_488', factionId: 'huihu', cityId: 'city_xinghe', generalName: '阿布思', portrait: '/assets/MONGOL/huihu_gen_488.webp', eliteName: '回鹘征战锐卒', eliteTier: 4 },
        { generalId: 'wujie_huihu_gen_523', factionId: 'huihu', cityId: 'city_guihua', generalName: '药罗葛乌介', portrait: '/assets/TURKS/wujie_huihu_gen_523.webp', eliteName: '南迁征战锐卒', eliteTier: 4 },
    ],

    // 🔴 [2026-10-26] 蒲类(pulei)势力不再挂武将：窦固是汉将（汉国），已归回汉国·洛阳，
    //    见 han_d 名单（附依据）。蒲类国（巴里坤）本身在位国王史无实名，不拟名、不设武将；
    //    巴里坤保留 cities_v2 原主 pulei。

    xibo_d: { generalId: 'xibo_d_tubote', cityId: 'city_yili', generalName: '图伯特', portrait: '/assets/NORTHEAST/xibo_d_tubote.webp', eliteName: '锡伯骑兵', eliteTier: 4 },

    zhadalan: { generalId: 'zhadalan_zhamuhe', eliteName: '十三翼', eliteTier: 3, cityId: 'city_sangguer', generalName: '札木合', portrait: '/assets/MONGOL/zhadalan_zhamuhe.webp' }, // 🔴 [2026-11-27 UU28] BB：bf_onon→乌利洪

    zhuerqi: { generalId: 'zhuerqi_sachabieqi', cityId: 'city_sangguer', generalName: '撒察别乞', portrait: '/assets/MONGOL/zhuerqi_sachabieqi.webp', eliteName: '主儿乞骑手', eliteTier: 4 },

    bayegu: { generalId: 'bayegu_qulishi', cityId: 'city_baidalik', generalName: '屈利失', portrait: '/assets/MONGOL/bayegu_qulishi.webp', eliteName: '拔野古骑手', eliteTier: 4 }, // 🔴 [2026-11-27 UU28] BB：bf_jiluoshan→拜达里克

    zubu: [
        { generalId: 'zubu_mogusi', cityId: 'city_hangai', generalName: '磨古斯', portrait: '/assets/MONGOL/zubu_mogusi.webp', eliteName: '阻卜骑手', eliteTier: 4 },
        { generalId: 'zubu_shouling', factionId: 'zubu', cityId: 'city_hangai', generalName: '阻卜武将', portrait: '/assets/MONGOL/zubu_shouling.webp', eliteName: '阻卜卫戍锐卒', eliteTier: 4 },   // 原写「阻卜鞑靼首领」
    ],

    wuzhumuqin: { generalId: 'wuzhumuqin_duoerji', cityId: 'city_wuliyasitai', generalName: '多尔济', portrait: '/assets/XIANBEI/wuzhumuqin_duoerji.webp', eliteName: '乌珠骑手', eliteTier: 4 },

    baidi: { generalId: 'baidi_baidizi', cityId: 'city_zhending', generalName: '白狄子', portrait: '/assets/XIANBEI/baidi_baidizi.webp', eliteName: '白狄骑手', eliteTier: 4 },

    shiwei: { generalId: 'shiwei_saihou', cityId: 'city_julunbo', generalName: '塞呴', portrait: '/assets/MONGOL/shiwei_saihou.webp', eliteName: '室韦骑手', eliteTier: 4 },

    sunite: { generalId: 'sunite_sousai', cityId: 'city_saihantala', generalName: '叟塞', portrait: '/assets/XIANBEI/sunite_sousai.webp', eliteName: '苏尼特骑手', eliteTier: 4 },

        // ── 西域关隘 ──

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 hepan 块已并入 kepantuo

    yiwu: { generalId: 'yiwu_hanshen', cityId: 'city_hamiwei', generalName: '罕慎', portrait: '/assets/WESTERN/yiwu_hanshen.webp', eliteName: '伊吾骁骑', eliteTier: 4 },

    kepantuo: { generalId: 'kepantuo_dulimi', cityId: 'city_gongzhubao', generalName: '阇梨密', portrait: '/assets/WESTERN/kepantuo_dulimi.webp', eliteName: '渴盘陀弓兵', eliteTier: 4 },

    huite: { generalId: 'huite_amuersana', cityId: 'city_jinshan', generalName: '阿睦尔撒纳', portrait: '/assets/MONGOL/huite_amuersana.webp', eliteName: '辉特骑兵', eliteTier: 4 },

    tuoming: { generalId: 'tuoming_tuomin', cityId: 'city_wutucheng', generalName: '妥明', portrait: '/assets/WESTERN/tuoming_tuomin.webp', eliteName: '清真义勇', eliteTier: 4 },

    chuyue: { generalId: 'chuyue_shatuonasu', cityId: 'city_dushancheng', generalName: '沙陀那速', portrait: '/assets/CENTRAL_ASIA/chuyue_shatuonasu.webp', eliteName: '处月骑兵', eliteTier: 4 },

    keerkezi: [
        { generalId: 'keerkezi_manasi', cityId: 'city_yierkeshentan', generalName: '玛纳斯', portrait: '/assets/MONGOL/keerkezi_manasi.webp', eliteName: '柯尔骑兵', eliteTier: 4 },
        { generalId: 'xiajiasi_are', factionId: 'keerkezi', cityId: 'city_wubusabo', generalName: '阿热', portrait: '/assets/MONGOL/xiajiasi_are.webp', eliteName: '黠戛斯铁甲骑', eliteTier: 2 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 xiajiasi 块
    ],


    yangguan: { generalId: 'yangguan_lihao', cityId: 'city_dunhuang', generalName: '李暠', portrait: '/assets/HEXI/yangguan_lihao.webp', eliteName: '西凉骑手', eliteTier: 4 },

    // 三陇沙·白龙 宁缺毋滥

// ── 西域区 2026-06-18 ──

    shache: [
        { generalId: 'shache_xian_suoche_shachexian', cityId: 'city_shache', generalName: '莎车贤', portrait: '/assets/WESTERN/shache_shachexian.webp', eliteName: '莎车锐骑', eliteTier: 4 },
        { generalId: 'shache_gen_89', factionId: 'shache', cityId: 'city_shache', generalName: '呼屠征', portrait: '/assets/WESTERN/shache_gen_89.webp', eliteName: '莎车征战锐卒', eliteTier: 4 },
        { generalId: 'shache_shouling', factionId: 'shache', cityId: 'city_shache', generalName: '莎车武将', portrait: '/assets/WESTERN/shache_shouling.webp', eliteName: '莎车卫戍锐卒', eliteTier: 4 },   // 原写「莎车国王」
    ],

    shule: [
        { generalId: 'bfe_shulezhong', factionId: 'shule', cityId: 'city_shule', generalName: '榆勒', portrait: '/assets/WESTERN/bfe_shulezhong.webp', eliteName: '盘橐守军', eliteTier: 4 },
    
        { generalId: 'shule_gen_173', factionId: 'shule', cityId: 'city_shule', generalName: '番辰', portrait: '/assets/WESTERN/shule_gen_173.webp', eliteName: '疏勒征战锐卒', eliteTier: 4 },
    ],

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 dzungar 块已并入 oirat_ming

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 anxi 块已并入 tang

    yanqi: [
        { generalId: 'yanqi_longtuqizhi', cityId: 'city_yanqi', generalName: '龙突骑支', eliteName: '焉耆胡骑', eliteTier: 4, portrait: '/assets/WESTERN/yanqi_longtuqizhi.webp' },
        { generalId: 'bfe_cb_yanqi_1', factionId: 'yanqi', cityId: 'city_yanqi', generalName: '元孟', portrait: '/assets/WESTERN/bfe_cb_yanqi_1.webp', eliteName: '焉耆征战锐卒', eliteTier: 4 },
    ],

    tuerhute: { generalId: 'tuerhute_wobaxi', cityId: 'city_yingsuochuan', generalName: '渥巴锡', portrait: '/assets/MONGOL/tuerhute_wobaxi.webp', eliteName: '土尔骑兵', eliteTier: 4 },

    yarkand: { generalId: 'yarkand_abudulatifu', cityId: 'city_yinai', generalName: '拉提夫', portrait: '/assets/WESTERN/yarkand_abudulatifu.webp', eliteName: '叶尔羌汗庭骑', eliteTier: 4 },

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 yiduhu 块已并入 huihu
    // 🔴 [2026-10-20 主人令] 麴文泰＝高昌国王（麴氏本家），从「亦都护」键移回麴氏键
    gaochang: [
        { generalId: 'yiduhu_quwentai', cityId: 'city_gaochangcheng', generalName: '麴文泰', portrait: '/assets/WESTERN/yiduhu_quwentai.webp' , eliteName: '高昌戍兵', eliteTier: 4 },   // 🔴 640 高昌麴氏的戍兵（原配「西州回鹘」是 840 年后）
        { generalId: 'bfe_quzhisheng', factionId: 'gaochang', cityId: 'city_gaochangcheng', generalName: '麴智盛', portrait: '/assets/WESTERN/bfe_quzhisheng.webp', eliteName: '高昌守军', eliteTier: 4 },
    ],

    yuchi: [
        { generalId: 'bfe_guangde', cityId: 'city_yutian2', generalName: '广德', portrait: '/assets/WESTERN/bfe_guangde.webp', factionId: 'yuchi', eliteName: '尉迟铁骑', eliteTier: 3 },

        { generalId: 'keliya_fuduxin', factionId: 'yuchi', cityId: 'city_yutian2', generalName: '伏阇信', portrait: '/assets/WESTERN/keliya_fuduxin.webp', eliteName: '尉迟铁骑', eliteTier: 3 },

        { generalId: 'yuchi_xiumoba', factionId: 'yuchi', cityId: 'city_yutian2', generalName: '休莫霸', portrait: '/assets/WESTERN/yuchi_xiumoba.webp', eliteName: '尉迟铁骑', eliteTier: 3 },   // 东汉永平年间起兵反莎车，广德之叔，见《后汉书·西域传·于阗》。
    ],

    // 🔴 [2026-11-07 主人令「建立一个喀喇汗国」] 喀喇汗国（840–1212）各家可汗按史归本势力：
    //    ① 萨图克·布格拉汗（?-955）＝喀喇汗国开国可汗，据点盘橐（疏勒，东支中心）｜普将｜精锐喀喇汗骑兵 T4
    //    ② 奥斯曼（?-1212）＝西喀喇汗末王，据点撒马尔罕（西支都城，1212 为花剌子模摩诃末所灭）｜普将｜同号精锐
    kala: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'shule_aersilan', factionId: 'kala', cityId: 'city_shule', generalName: '阿尔斯兰', portrait: '/assets/CENTRAL_ASIA/shule_aersilan.webp', eliteName: '疏勒锐士', eliteTier: 4 },
        { generalId: 'kala_satuke', cityId: 'city_shule', generalName: '萨图克', portrait: '/assets/CENTRAL_ASIA/kala_satuke.webp', eliteName: '喀喇汗骑兵', eliteTier: 4 },
        { generalId: 'xiliao_uthman', cityId: 'city_samaerhan', generalName: '奥斯曼', portrait: '/assets/CENTRAL_ASIA/xiliao_uthman.webp', eliteName: '喀喇汗骑兵', eliteTier: 4 },
    ],

    an: { generalId: 'an_xibanni', cityId: 'city_bukhara', generalName: '昔班尼', portrait: '/assets/CENTRAL_ASIA/an_xibanni.webp', eliteName: '布哈拉弓骑旅', eliteTier: 1 },

    saman: { generalId: 'saman_yisimayi', cityId: 'city_bukhara', generalName: '伊斯玛仪', portrait: '/assets/CENTRAL_ASIA/saman_yisimayi.webp', eliteName: '布哈拉加齐骑', eliteTier: 2 },

    wusun: [
        { generalId: 'wusun_liejiaomi', cityId: 'city_chigucheng', generalName: '猎骄靡', portrait: '/assets/WESTERN/wusun_liejiaomi.webp', eliteName: '乌孙骑兵', eliteTier: 4 },
        { generalId: 'wusun_gen_85', factionId: 'wusun', cityId: 'city_chigucheng', generalName: '翁归靡', portrait: '/assets/WESTERN/wusun_gen_85.webp', eliteName: '乌孙控弦骑', eliteTier: 2 },
    ],

    tujishi: [
        { generalId: 'tujishi_sulukehan', factionId: 'tujishi', cityId: 'city_talas', generalName: '苏禄', portrait: '/assets/CENTRAL_ASIA/tujishi_sulu.webp', eliteName: '突骑施黑姓骑', eliteTier: 2 },
        { generalId: 'tujishi_tuhuoxian', factionId: 'tujishi', cityId: 'city_suiye', generalName: '吐火仙', portrait: '/assets/CENTRAL_ASIA/tujishi_tuhuoxian.webp', eliteName: '突骑施骑兵', eliteTier: 4 },   // 🔴 [2026-11-11 按史补将] 苏禄之子，738 苏禄被杀后立为可汗，739 碎叶为盖嘉运所擒（《旧唐书·突厥传》）；生年推定；经典战当场敌将，普将，立绘留空
    ],

    jiazini: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'maikelan_punong', factionId: 'jiazini', cityId: 'city_teerbate', generalName: '普农', portrait: '/assets/CENTRAL_ASIA/maikelan_punong.webp', eliteName: '莫克兰长矛兵', eliteTier: 4 },

        { generalId: 'jiazini_mahamaode', cityId: 'city_jiaseni', generalName: '马哈茂德', portrait: '/assets/CENTRAL_ASIA/jiazini_mahamaode.webp', eliteName: '哥疾宁铁骑', eliteTier: 1 },

        // 🔴 [2026-10-20 经典战规则] 马斯乌德＝伽色尼苏丹（1040 丹丹纳坎被塞尔柱大败）→ 哥疾宁·伽色尼；名将；立绘留空

        { generalId: 'jiazini_masud', cityId: 'city_jiaseni', generalName: '马斯乌德', portrait: '/assets/CENTRAL_ASIA/jiazini_masud.webp', eliteName: '哥疾宁铁骑', eliteTier: 1 },

        // 🔴 [2026-10-20 经典战规则] 呼斯劳＝伽色尼末王（1175 赫拉特被古尔王朝击灭）→ 哥疾宁·伽色尼；普将；立绘留空

        { generalId: 'jiazini_khusrau_malik', cityId: 'city_jiaseni', generalName: '呼斯劳', portrait: '/assets/CENTRAL_ASIA/jiazini_khusrau_malik.webp', eliteName: '伽色尼步兵', eliteTier: 4 },

        { generalId: 'guzgan_abuhalisi', factionId: 'guzigan', cityId: 'city_fariyab', generalName: '阿布哈里斯', portrait: '/assets/SASANIAN/guzgan_abuhalisi.webp', eliteName: '古兹甘步兵', eliteTier: 4 },

        { generalId: 'bfe_arslan_shah', factionId: 'jiazini', cityId: 'city_jiaseni', generalName: '阿尔斯兰沙', portrait: '/assets/CENTRAL_ASIA/bfe_arslan_shah.webp', eliteName: '伽色尼象兵', eliteTier: 3 },
    
        { generalId: 'jiazini_gen_580', factionId: 'jiazini', cityId: 'city_nishabuer', generalName: '苏巴希', portrait: '/assets/CENTRAL_ASIA/jiazini_gen_580.webp', eliteName: '伽色征战锐卒', eliteTier: 4 },
    ],

    danmai: [
        // 🔴 [2026-10-25 主人令「存在就建」] 克里斯蒂安四世（1577–1648，丹麦-挪威国王）｜势力 丹麦｜据点 哥本哈根（丹麦首都）｜普将（卡尔马战争胜、三十年战争败，存疑）｜精锐「丹麦火枪兵」T4｜立绘留空

        // 🔴 [2026-10-20 经典战规则] 古思伦＝丹麦维京军首领（878 埃丁顿战败、后受洗）→ 哥本哈根·丹麦；名将；立绘留空


        { generalId: 'danmai_abusalong', factionId: 'danmai', cityId: 'city_gebenhagen', generalName: '阿布萨隆', portrait: '/assets/DANES/danmai_abusalong.webp', eliteName: '丹麦十字舰队', eliteTier: 2 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 denmark_medieval 块
    
        { generalId: 'danmai_gen_589', factionId: 'danmai', cityId: 'city_gebenhagen', generalName: '斯韦恩二世', portrait: '/assets/DANES/danmai_gen_589.webp', eliteName: '丹麦征战锐卒', eliteTier: 4 },
        { generalId: 'danmai_valdemar_i', factionId: 'danmai', cityId: 'city_gebenhagen', generalName: '瓦尔德马一世', portrait: '/assets/DANES/danmai_valdemar_i.webp', eliteName: '日德兰骑士军', eliteTier: 2 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 1157年格拉瑟荒原之战，击败斯韦恩三世，结束丹麦内战，独掌王位；立绘待主人画
        { generalId: 'danmai_valdemar_ii', factionId: 'danmai', cityId: 'city_ribe', generalName: '瓦尔德马二世', portrait: '/assets/DANES/danmai_valdemar_ii.webp', eliteName: '丹麦十字旗军', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 1219年林达尼瑟之战胜爱沙尼亚人，相传丹麦国旗由此战从天而降；敌帅失载，从普将；立绘待主人画
        { generalId: 'danmai_margrete_i', factionId: 'danmai', cityId: 'city_gebenhagen', generalName: '玛格丽特一世', portrait: '/assets/DANES/danmai_margrete_i.webp', eliteName: '卡尔马联盟军', eliteTier: 4 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 1389年法尔雪平之战，其军击败瑞典王阿尔布雷希特；创立卡尔马联盟；未亲临指挥，从普将；立绘待主人画
    ],

    ruidian_si: [
        // 🔴 [2026-10-20 经典战规则] 查理十二＝瑞典国王（1709 波尔塔瓦败于彼得一世）→ 斯德哥尔摩（GERMANIC）；帝国时代德意志佣兵军团；立绘留空

        { generalId: 'gen_charles_ix', factionId: 'ruidian_si', cityId: 'city_sidedegelmo', generalName: '卡尔九世', portrait: '/assets/VIKINGS/gen_charles_ix.webp', eliteName: '瑞典三冠卫', eliteTier: 4 },

        { generalId: 'gen_olaf_skotkonung', factionId: 'ruidian_si', cityId: 'city_wupusala', generalName: '奥拉夫', portrait: '/assets/VIKINGS/gen_olaf_skotkonung.webp', eliteName: '瑞典三冠卫', eliteTier: 4 },

        { generalId: 'ruidian_si_biergeyaer', factionId: 'ruidian_si', cityId: 'city_sidedegelmo', generalName: '比尔格雅尔', portrait: '/assets/VIKINGS/ruidian_si_biergeyaer.webp', eliteName: '瑞典三冠卫', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 sweden_medieval 块
    
        { generalId: 'ruidian_bjorn', factionId: 'ruidian_si', cityId: 'city_wupusala', generalName: '比约恩', portrait: '/assets/VIKINGS/ruidian_bjorn.webp', eliteName: '瑞典征战锐卒', eliteTier: 4 },   // 🔴 [2026-12-27 主人令「没有添加的武将，请添加」] 原版单章剧本主角；859年起入地中海劫掠
    ],

    kasidiliya: [
        // 🔴 [2026-11-09 主人令「先确立这些军团该存在吗，然后给存在的军团补武将，没有的话就新建武将」]
        //    阿方索六世是莱昂—卡斯蒂利亚国王（1085 攻取托莱多），原无 factionId 落进西哥特块被判成封建；改挂卡斯蒂利亚＝城堡时代，托莱多 GOTHS → 城堡时代伊比利亚军团
        { generalId: 'gen_alfonso_vi', factionId: 'kasidiliya', cityId: 'city_toledo', generalName: '阿方索六世', portrait: '/assets/SPANISH/gen_alfonso_vi.webp', eliteName: '托莱多皇家骑', eliteTier: 2 },

        { generalId: 'kasidiliya_afangsuoshiyi', cityId: 'city_madeli', generalName: '阿方索十一', portrait: '/assets/SPANISH/kasidiliya_afangsuoshiyi.webp', eliteName: '卡斯蒂圣战骑', eliteTier: 2 },

        // 🔴 [2026-10-20 经典战规则] 胡安一世＝卡斯蒂利亚国王（1385 阿勒朱巴洛塔败于若昂一世）→ 马德里（SPANISH）；城堡×西班牙＝城堡时代卡斯蒂利亚军团；立绘留空

        { generalId: 'gen_juan_i_castile', cityId: 'city_madeli', generalName: '胡安一世', portrait: '/assets/SPANISH/gen_juan_i_castile.webp', eliteName: '卡斯蒂王家骑', eliteTier: 3 },

        // 🔴 [2026-10-20 经典战规则] 阿方索八世＝卡斯蒂利亚王（1195 阿拉科斯败于穆瓦希德，1212 托洛萨大胜）→ 马德里·卡斯蒂利亚；名将；封建×西班牙＝封建时代摩尔游骑军团；立绘留空

        { generalId: 'kasidiliya_afangsuoba', cityId: 'city_madeli', generalName: '阿方索八世', portrait: '/assets/SPANISH/kasidiliya_afangsuoba.webp', eliteName: '卡斯蒂王家骑', eliteTier: 3 },

        { generalId: 'gen_fernando_iii', factionId: 'kasidiliya', cityId: 'city_seville', generalName: '费尔南多', portrait: '/assets/SPANISH/gen_fernando_iii.webp', eliteName: '卡斯蒂圣战骑', eliteTier: 2 },

        { generalId: 'gen_ferdinand_ii', factionId: 'kasidiliya', cityId: 'city_la_mota', generalName: '斐迪南二世', portrait: '/assets/SPANISH/trastamara_feidinanershi.webp', eliteName: '双王圣战骑士', eliteTier: 1 },
        // 🔴 [2026-10-24 中城补将·镇守] 贝拉尔德＝西班牙炮兵上尉，1808-05-02 马德里起义中死守蒙莱昂炮兵营、战死（《五月二日》）；马德里（SPANISH）、势力西班牙；帝国×西班牙＝帝国时代西班牙方阵军团；普将（守土殉城，无胜绩）；立绘留空
        { generalId: 'xibanya_beilaerde', generalName: '贝拉尔德', factionId: 'xibanya', cityId: 'city_madeli', portrait: '/assets/SPANISH/kasidiliya_peideluobeilaerde.webp', eliteName: '蒙莱昂弩兵', eliteTier: 3 },

        { generalId: 'kasidiliya_sancho', factionId: 'kasidiliya', cityId: 'city_madeli', generalName: '桑丘国王', portrait: '/assets/SPANISH/kasidiliya_sancho.webp', eliteName: '布尔戈斯枪骑', eliteTier: 3 },

    ],

    teluoyi: [

        { generalId: 'teluoyi_maniya', factionId: 'aqimeinide', cityId: 'city_teluoyi', generalName: '马尼亚', portrait: '/assets/PERSIAN/teluoyi_maniya.webp', eliteName: '达达尼亚步兵', eliteTier: 4 },

        { generalId: 'teluoyi_heketuoer', cityId: 'city_teluoyi', generalName: '赫克托耳', portrait: '/assets/TURKS/teluoyi_heketuoer.webp', eliteName: '特洛伊步兵', eliteTier: 4 },

    ],

    xijue: [

        { generalId: 'xijue_ganyanshou', factionId: 'xiongnu', cityId: 'city_toumancheng', generalName: '郅支', portrait: '/assets/MONGOL/xijue_ganyanshou.webp', eliteName: '匈奴骑手', eliteTier: 4 },

        // 🔴 [2026-10-20 经典战规则] 阿史那匐念＝西突厥十姓可汗（680 被裴行俭计擒于碎叶川）→ 碎叶·十箭；普将；封建×中亚＝封建时代河中军团；立绘留空

        { generalId: 'xijue_ashina_funian', factionId: 'tujue', cityId: 'city_zhizhicheng', generalName: '阿史那匐念', portrait: '/assets/MONGOL/xijue_ashina_funian.webp' , eliteName: '十箭铁骑', eliteTier: 3 },   // 🔴 康居精骑是郅支时代的西匈奴兵，不是 680 年西突厥十姓的兵

        { generalId: 'duolu_ashinahelu', factionId: 'xijue', cityId: 'city_beiluocheng', generalName: '阿史那贺鲁', portrait: '/assets/CENTRAL_ASIA/duolu_ashinahelu.webp', eliteName: '咄陆骑兵', eliteTier: 4 },
    ],

    // 养吉干·咸海 / 真珠河·乌护 宁缺毋滥

// ── 中亚区 2026-06-18 ──

    huarazim: [
        { generalId: 'mamon_mameng', factionId: 'huarazim', cityId: 'city_urgench', generalName: '马蒙', portrait: '/assets/CENTRAL_ASIA/mamon_mameng.webp', eliteName: '花剌骑兵', eliteTier: 4 },
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'zhaowu_timuermieli', factionId: 'huarazim', cityId: 'city_huzhan', generalName: '帖木儿灭里', portrait: '/assets/CENTRAL_ASIA/zhaowu_timuermieli.webp', eliteName: '昭武骑兵', eliteTier: 4 },

        { generalId: 'huarazim_mohemo', cityId: 'city_urgench', generalName: '摩诃末', portrait: '/assets/CENTRAL_ASIA/huarazim_mohemo.webp', eliteName: '康里禁卫骑', eliteTier: 1 },

        // 🔴 [2026-10-20 经典战规则] 扎兰丁＝花剌子模末代沙阿（1231 被绰儿马罕击灭）→ 玉龙杰赤·花剌子模；名将；封建×中亚＝封建时代河中军团；立绘留空

        { generalId: 'huarazim_jalal', cityId: 'city_fanyanna', generalName: '扎兰丁', portrait: '/assets/CENTRAL_ASIA/huarazim_jalal.webp', eliteName: '康里禁卫骑', eliteTier: 1 },
        // 🔴 [2026-11-02 主人令] 马蒙＝玉龙杰赤的花剌子模沙（马蒙·伊本·穆罕默德，卒 997，995 灭卡特的阿夫里格王朝）；当时国号就是「花剌子模」，「马蒙王朝」是后人叫法 → 并入花剌子模势力（同势力不打架）；保留原军团与精锐

        { generalId: 'anushidgin_yile', factionId: 'huarazim', cityId: 'city_khiva', generalName: '伊勒', portrait: '/assets/CENTRAL_ASIA/anushidgin_yile.webp', eliteName: '阿姆河岸骑兵', eliteTier: 4 },   // 🔴 [2026-11-23 主人令] 原「伊勒骑兵」与武将名伊勒完全同形，按核定表回退「阿姆河岸骑兵」（花剌子模阿姆河绿洲）；再前身见 2026-11-11 同族同祖合并令
        { generalId: 'dayuzi_yinalechihei', factionId: 'huarazim', cityId: 'city_sailan', generalName: '亦纳勒赤黑', portrait: '/assets/CENTRAL_ASIA/dayuzi_yinalechihei.webp', eliteName: '玉兹游骑', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 dayuzi 块
    ],

    kazakh: { generalId: 'kazakh_hasimu', cityId: 'city_turkestan', generalName: '哈斯木', portrait: '/assets/CENTRAL_ASIA/kazakh_hasimu.webp', eliteName: '乌勒套哈萨骑', eliteTier: 2 },

    // 公元前327年索格狄亚那岩守帅（Rock of Ariamazes 的岩堡首领；英文维基信息框 commander2 = Arimazes）；

    //    立绘按铁律留空走保底图，等主人亲自放图

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 suogediyana 块已并入 sogdian

    sogdian: [

        { generalId: 'sogdian_dewasitiqi', factionId: 'zhaowu', cityId: 'city_varaksha', generalName: '德瓦什提奇', portrait: '/assets/CENTRAL_ASIA/sogdian_dewasitiqi.webp', eliteName: '瓦拉骑兵', eliteTier: 4 },

        // 公元前328年索格底亚那岩山守帅（当地大贵族起义领袖奥克夏特斯），立绘按铁律留空走回落、待主人亲自放图分配

        { generalId: 'sogdian_aokexiate', cityId: 'city_suogediyanayan', generalName: '奥克夏特斯', portrait: '/assets/CENTRAL_ASIA/sogdian_aokexiate.webp', eliteName: '瓦拉骑兵', eliteTier: 4 },

        { generalId: 'suogediyana_arimazes', factionId: 'sogdian', cityId: 'city_suogediyanayan', generalName: '阿里马泽斯', portrait: '/assets/CENTRAL_ASIA/suogediyana_alimazeshi.webp', eliteName: '索格骑兵', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 suogediyana 块
        { generalId: 'julushi_catanes', factionId: 'sogdian', cityId: 'city_julushicheng', generalName: '卡塔涅斯', portrait: '/assets/CENTRAL_ASIA/julushi_kataniesi.webp', eliteName: '居鲁士骑兵', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 julushi 块
        { generalId: 'sute_spitamenes', factionId: 'sogdian', cityId: 'city_nuotaka', generalName: '斯皮塔米尼斯', portrait: '/assets/CENTRAL_ASIA/sute_sipitaminisi.webp', eliteName: '粟特骑兵', eliteTier: 3 },   // 诺塔卡守将（史料：在诺塔卡把贝苏斯交给托勒密，阿里安 IV.1） ｜🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 sute 块
    ],

    yanda: { generalId: 'yanda_touluoman', cityId: 'city_huoguocheng', generalName: '头罗曼', portrait: '/assets/CENTRAL_ASIA/yanda_touluoman.webp', eliteName: '阿尔洪骑兵', eliteTier: 4 },

    yada: [
        { generalId: 'yada_ahexiong', cityId: 'city_lanshi', generalName: '阿赫雄', portrait: '/assets/CENTRAL_ASIA/yada_ahexiong.webp', eliteName: '嚈哒滑国铁骑', eliteTier: 2 },
        { generalId: 'yada_gen_421', factionId: 'yada', cityId: 'city_bukhara', generalName: '加特法尔', portrait: '/assets/CENTRAL_ASIA/yada_gen_421.webp', eliteName: '嚈哒征战锐卒', eliteTier: 4 },
    ],

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 anushidgin 块已并入 huarazim

    dayuan: { generalId: 'dayuan_wugua', cityId: 'city_guishancheng', generalName: '毋寡', portrait: '/assets/WESTERN/dayuan_wugua.webp', eliteName: '大宛铁骑', eliteTier: 4 },

    kokand: { generalId: 'kokand_alimukuli', cityId: 'city_kokand', generalName: '阿里木库力', portrait: '/assets/CENTRAL_ASIA/kokand_alimukuli.webp', eliteName: '霍罕骑兵', eliteTier: 4 },

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 dayuzi 块已并入 kazakh

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 wugu_d 块已并入 seljuq

    shi_clan: { generalId: 'shi_clan_moheduotutun', cityId: 'city_tashkent', generalName: '莫贺咄吐屯', portrait: '/assets/CENTRAL_ASIA/shi_clan_moheduotutun.webp', eliteName: '柘羯军', eliteTier: 4 },

    khoja: [
        { generalId: 'khoja_apakehezhuo', cityId: 'city_shule', generalName: '阿帕克和卓', portrait: '/assets/WESTERN/khoja_apakehezhuo.webp', eliteName: '和卓骑兵', eliteTier: 4 },
        { generalId: 'khoja_gen_728', factionId: 'khoja', cityId: 'city_shache', generalName: '霍集占', portrait: '/assets/WESTERN/khoja_gen_728.webp', eliteName: '和卓征战锐卒', eliteTier: 4 },
    ],

    fanyanna: { generalId: 'fanyanna_xieer', cityId: 'city_fanyanna', generalName: '谢尔', portrait: '/assets/CENTRAL_ASIA/fanyanna_xieer.webp', eliteName: '梵衍那骑兵', eliteTier: 4 },

    zhaowu: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'kangju_chebishi', factionId: 'zhaowu', cityId: 'city_kanka', generalName: '车鼻施', portrait: '/assets/CENTRAL_ASIA/kangju_chebishi.webp', eliteName: '康居游骑', eliteTier: 4 },

        { generalId: 'jie_sijinti', factionId: 'zhaowu', cityId: 'city_jieshuangna', generalName: '斯谨提', portrait: '/assets/CENTRAL_ASIA/jie_sijinti.webp', eliteName: '羯族骑兵', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 jie 块
    ],

    qiepantuo: [

        { generalId: 'qiepantuo_luozhentan', cityId: 'city_humicheng', generalName: '罗真檀', portrait: '/assets/WESTERN/qiepantuo_luozhentan.webp', eliteName: '护密骑兵', eliteTier: 4 },
        { generalId: 'humi_zhentan', factionId: 'qiepantuo', cityId: 'city_hunduduo', generalName: '真檀', portrait: '/assets/WESTERN/humi_zhentan.webp', eliteName: '护密骑兵', eliteTier: 4 },

    ],

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 jie 块已并入 hou_zhao

    // ── 中国将·西域 2026-06-18 ──

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 loulan 块已并入 shanshan

    // 克里雅/赤斤/西宁/卡伦/果洛 宁缺毋滥

// ── 青藏区 2026-06-18 ──

    gurkha: [

        { generalId: 'gurkha_baduersaye', cityId: 'city_kathmandu', generalName: '巴都尔萨野', portrait: '/assets/TIBET/gurkha_badouersaye.webp', eliteName: '廓尔喀弯刀卫', eliteTier: 3 },

        // 🔴 [2026-10-20 主人令「这些据点违规了……请删除。据点中有武将的话，请放到相同风格的临近据点」] 原据点 city_bhaktapur 已删 → 迁加德满都（同建筑风格最近），仍挂本政权 malla

        { generalId: 'bfe_jaya_prakash', factionId: 'malla', cityId: 'city_kathmandu', generalName: '普拉卡什', portrait: '/assets/TIBET/bfe_jaya_prakash.webp' , eliteName: '加德满都王卫', eliteTier: 4},

    ],

    khon: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'dalung_sangjiwen', factionId: 'khon', cityId: 'city_riwoche', generalName: '桑吉温', portrait: '/assets/TIBET/dalung_sangjiwen.webp', eliteName: '类乌骑兵', eliteTier: 4 },
        { generalId: 'khon_basiba', cityId: 'city_sajia', generalName: '八思巴', portrait: '/assets/TIBET/khon_basiba.webp', eliteName: '萨迦昆骑兵', eliteTier: 4 },
        { generalId: 'khon_wangzun', factionId: 'khon', cityId: 'city_sajia', generalName: '本钦旺尊', portrait: '/assets/TIBET/khon_wangzun.webp', eliteName: '萨迦昆骑兵', eliteTier: 4 },   // 🔴 [2026-10-25 按史] 经典战敌将；萨迦政权末代本钦，1354 被擒；「本钦」为官号、旺尊是其名；据点萨迦（库内同城）；用势力精锐萨迦法王军
    ],

    xiadun: { generalId: 'xiadun_xiazhongawanglangjie', cityId: 'city_tingbu', generalName: '阿旺朗杰', portrait: '/assets/TIBET/xiadun_awanglangjie.webp', eliteName: '夏顿骑兵', eliteTier: 4 },

    tufa_d: { generalId: 'tufa_d_tufanutan', cityId: 'city_qingtang', generalName: '秃发傉檀', portrait: '/assets/XIANBEI/tufa_d_tufanutan.webp', eliteName: '秃发凉骑手', eliteTier: 4 }, // 按史：南凉曾都西平（青唐城），专归秃发鲜卑（漠南 XIANBEI）

    qifu_d: [
        { generalId: 'qifu_d_qifuchipan', cityId: 'city_fuhan', generalName: '乞伏炽磐', portrait: '/assets/XIANBEI/qifu_d_qifuchipan.webp', eliteName: '西秦铁骑', eliteTier: 3 },
        // 🔴 [2026-10-30 按史分城] 枹罕专归乞伏鲜卑（XIANBEI）；吐蕃木征移驻河湟青藏据点浇河（city_ledu，TIBET），先零羌靡忘移驻允吾（city_yunwu，TIBET）
        { generalId: 'bfe3_44', factionId: 'xianlingqiang', cityId: 'city_yunwu', generalName: '靡忘', portrait: '/assets/HEXI/bfe3_44.webp', eliteName: '先零羌骑', eliteTier: 4 },
        { generalId: 'qifu_d_guoren', factionId: 'qifu_d', cityId: 'city_lanzhou', generalName: '乞伏国仁', portrait: '/assets/XIANBEI/qifu_d_guoren.webp', eliteName: '陇西鲜卑部骑', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 《晋书·乞伏国仁载记》385年自称大单于，筑勇士城；渴浑川大败没奕于、金熙，斩级三千；胜仗分量偏小，从普将；立绘待主人画
        { generalId: 'qifu_d_qiangui', factionId: 'qifu_d', cityId: 'city_lanzhou', generalName: '乞伏乾归', portrait: '/assets/XIANBEI/qifu_d_qiangui.webp', eliteName: '金城甲骑', eliteTier: 2 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 《晋书·乞伏国仁载记》吕宝来攻，乾归断其归路，「躬贯甲胄，连战败之，宝及将士投河死者万余人」；立绘待主人画
        { generalId: 'qifu_d_tanda', factionId: 'qifu_d', cityId: 'city_fuhan', generalName: '乞伏昙达', portrait: '/assets/XIANBEI/qifu_d_tanda.webp', eliteName: '枹罕骑兵', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 《晋书·乞伏国仁载记》率骑一万伐上邽，进据蒲水，大败姚艾；后为左丞相；只夺边地，从普将；立绘待主人画
    ],

    jinchuan_g: [
        { generalId: 'jinchuan_g_shaluoben', cityId: 'city_leweizhai', generalName: '莎罗奔', portrait: '/assets/TIBET/jinchuan_g_shaluoben.webp', eliteName: '金川骑兵', eliteTier: 4 },
        { generalId: 'bfe_sonom', cityId: 'city_leweizhai', generalName: '索诺木', portrait: '/assets/TIBET/bfe_sonom.webp', eliteName: '金川骑兵', eliteTier: 4 },

        { generalId: 'agui', factionId: 'manzhou_d', cityId: 'city_shenyang', generalName: '阿桂', portrait: '/assets/NORTHEAST/agui.webp', eliteName: '健锐营', eliteTier: 1 },   // 立绘回退（2026-11-26）：新图 manzhou_d_agui.png 与多尔衮同图，仍用旧 agui.png

    ],

    xiangxiong: [

        { generalId: 'xiangxiong_limixia_x', cityId: 'city_qionglong', generalName: '李迷夏', portrait: '/assets/TIBET/xiangxiong_limixia.webp', eliteName: '象雄骑兵', eliteTier: 4 },
        { generalId: 'yangtong_chisongdezan', factionId: 'tubo', cityId: 'city_luoxie', generalName: '赤松德赞', portrait: '/assets/TIBET/yangtong_chisongdezan.webp', eliteName: '尚论铁甲骑', eliteTier: 1 },

    ],

    ladakh: [
        { generalId: 'ladakh_dedannanjie', factionId: 'ladakh', cityId: 'city_rituzong', generalName: '德丹南杰', portrait: '/assets/TIBET/ladakh_dedannanjie.webp', eliteName: '拉达克高原骑兵', eliteTier: 4 },

        { generalId: 'ladakh_senggelangjie', cityId: 'city_leh', generalName: '僧格朗杰', portrait: '/assets/TIBET/ladakh_senggelangjie.webp', eliteName: '玛域骑兵', eliteTier: 4 },
        { generalId: 'nanjie_nanjiewangqiu', factionId: 'ladakh', cityId: 'city_rituzong', generalName: '南杰旺秋', portrait: '/assets/TIBET/nanjie_nanjiewangqiu.webp', eliteName: '玛域骑兵', eliteTier: 4 },

    ],

    khoshut: [
        { generalId: 'khoshut_lhasang', factionId: 'khoshut', cityId: 'city_luoxie', generalName: '拉藏', portrait: '/assets/MONGOL/khoshut_lhasang.webp', eliteName: '和硕特骑兵', eliteTier: 4 },   // 🔴 [2026-10-25 按史] 经典战敌将；和硕特末代汗，1717 拉萨城破败死；名字只留本名（去「汗」头衔，同「固始汗」用本名先例）；据点逻些（TIBET）
        { generalId: 'khoshut_gushihan', cityId: 'city_fusicheng', generalName: '图鲁拜琥', portrait: '/assets/MONGOL/khoshut_gushihan.webp', eliteName: '固始汗护教骑', eliteTier: 2 },
        { generalId: 'khoshut_ochirtu', factionId: 'khoshut', cityId: 'city_yili', generalName: '鄂齐尔图', portrait: '/assets/MONGOL/khoshut_ochirtu.webp', eliteName: '和硕特骑兵', eliteTier: 4 },   // 🔴 [2026-12-24 晋级赛补第五将] 和硕特车臣汗，与噶尔丹交战
        // 🔴 [2026-10-20 经典战规则] 罗卜藏丹津＝和硕特首领（1723 反清，1724 郭密败走）→ 当雄（khoshut 首城，TIBET）；帝国时代卫藏军团；立绘留空
        { generalId: 'gen_lobsang_danjin', cityId: 'city_dangxiong', generalName: '罗卜藏丹津', portrait: '/assets/MONGOL/gen_lobsang_danjin.webp', eliteName: '青海和硕特骑', eliteTier: 3 },

        { generalId: 'dulan_dashibatuer', factionId: 'khoshut', cityId: 'city_taijinaier', generalName: '达什巴图尔', portrait: '/assets/MONGOL/dulan_dashibatuer.webp', eliteName: '和硕特骑兵', eliteTier: 4 },

    ],


    xianlingqiang: [
        { generalId: 'bfe3_43', cityId: 'city_yunwu', generalName: '杨玉', portrait: '/assets/HEXI/bfe3_43.webp', eliteName: '先零羌骑', eliteTier: 4 },
        { generalId: 'xianlian_qiang_shouling', factionId: 'xianlingqiang', cityId: 'city_lintao', generalName: '先零羌武将', portrait: '/assets/TIBET/xianlian_qiang_shouling.webp', eliteName: '先零卫戍锐卒', eliteTier: 4 },   // 原写「当煎大豪」
    ],

    lang_clan: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'bailan_pabala', factionId: 'lang_clan', cityId: 'city_kangyanchuan', generalName: '帕巴拉', portrait: '/assets/TIBET/bailan_pabala.webp', eliteName: '察木多帕竹骑', eliteTier: 4 },
        { generalId: 'ganden_zongkaba', factionId: 'lang_clan', cityId: 'city_luoxie', generalName: '宗喀巴', portrait: '/assets/TIBET/ganden_zongkaba.webp', eliteName: '前藏帕竹卫骑', eliteTier: 4 },

        { generalId: 'lang_clan_jiangqujianzan', cityId: 'city_pibo', generalName: '绛曲坚赞', portrait: '/assets/TIBET/lang_clan_jiangqujianzan.webp', eliteName: '帕竹骑兵', eliteTier: 3 },
        { generalId: 'niang_suonanjiabo', factionId: 'lang_clan', cityId: 'city_juemuzong', generalName: '索南加波', portrait: '/assets/TIBET/niang_suonanjiabo.webp', eliteName: '帕竹朗骑兵', eliteTier: 4 },

        { generalId: 'pazhu_redangunsangpa', factionId: 'lang_clan', cityId: 'city_jiangzi', generalName: '热丹衮桑帕', portrait: '/assets/TIBET/pazhu_redangunsangpa.webp', eliteName: '帕竹朗骑兵', eliteTier: 4 },

    ],

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 khyungpo 块已并入 tubo

    gar_kham: { generalId: 'gar_kham_dengbazeren', cityId: 'city_derge', generalName: '登巴泽仁', portrait: '/assets/TIBET/gar_kham_dengbazeren.webp', eliteName: '德格骑兵', eliteTier: 4 },

    supi: [

        { generalId: 'nvguo_mojie', factionId: 'supi', cityId: 'city_mapangyongcuo', generalName: '末羯', portrait: '/assets/TIBET/nvguo_mojie.webp', eliteName: '苏毗骑兵', eliteTier: 4 },

    ],

    tsangpa: [
        { generalId: 'tsangpa_pengcuonanjie', cityId: 'city_sangzhuzi', generalName: '彭措南杰', portrait: '/assets/TIBET/tsangpa_pengcuonanjie.webp', eliteName: '藏巴汗骑兵', eliteTier: 4 },
        { generalId: 'karmapa_queyingduoji', factionId: 'tsangpa', cityId: 'city_chubusi', generalName: '却英多吉', portrait: '/assets/TIBET/karmapa_queyingduoji.webp', eliteName: '噶玛骑兵', eliteTier: 4 },
    ],

    galangdiba: { generalId: 'galangdiba_wangqindundui', cityId: 'city_galangzong', generalName: '旺钦顿堆', portrait: '/assets/TIBET/galangdiba_wangqindundui.webp', eliteName: '波密骑兵', eliteTier: 4 },

    fuguo: { generalId: 'fuguo_yizeng', cityId: 'city_mangkangzong', generalName: '宜缯', portrait: '/assets/TIBET/fuguo_yizeng.webp', eliteName: '康区骑手', eliteTier: 4 },

    bailang: { generalId: 'bailang_tangzeng', cityId: 'city_adunzi', generalName: '唐缯', portrait: '/assets/TIBET/bailang_tangzeng.webp', eliteName: '白狼骑兵', eliteTier: 4 },

    xiaobolu: [

        { generalId: 'xiaobolu_meijinmang', cityId: 'city_nieduo', generalName: '没谨忙', portrait: '/assets/TIBET/xiaobolu_meijinmang.webp', eliteName: '勃律骑兵', eliteTier: 4 },
        { generalId: 'nandou_sushili', factionId: 'xiaobolu', cityId: 'city_nieduo', generalName: '苏失利', portrait: '/assets/TIBET/nandou_sushili.webp', eliteName: '勃律骑兵', eliteTier: 4 },

    
        { generalId: 'xiaobolu_shouling', factionId: 'xiaobolu', cityId: 'city_puticheng', generalName: '勃律武将', portrait: '/assets/TIBET/xiaobolu_shouling.webp', eliteName: '勃律卫戍锐卒', eliteTier: 4 },   // 原写「大勃律王」
    ],

    kongsa: { generalId: 'kongsa_kongsayiduo', cityId: 'city_ganzi', generalName: '孔萨益多', portrait: '/assets/TIBET/kongsa_kongsayiduo.webp', eliteName: '孔萨骑兵', eliteTier: 4 }, // 甘孜

    gling: { generalId: 'gling_lingesar', cityId: 'city_jiegu', generalName: '格萨尔', portrait: '/assets/TIBET/gling_gesaer.webp', eliteName: '玉树骑兵', eliteTier: 4 },

    // 🔴 [2026-11-04 主人令「寺院土司势力：割据且有史称才独立」] 原「八宿寺(daca)」不是割据政权：八宿宗是甘丹颇章（西藏地方政府）辖下的宗，由达擦（功德林）活佛任宗本，属寺院领主而非独立势力 → 势力已并入甘丹颇章(ganden)，武将达到擦济咙改挂 ganden（条目已移入 ganden 数组）

    luohu: { generalId: 'luohu_ganmuding', cityId: 'city_khorat', generalName: '敢木丁', portrait: '/assets/KHMER/luohu_ganmuding.webp', eliteName: '罗斛步兵', eliteTier: 4 }, // 呵叻城·罗斛国王

    ailao: { generalId: 'ailao_leilao', cityId: 'city_baoshan', generalName: '类牢', portrait: '/assets/BASHU/ailao_leilao.webp', eliteName: '哀牢弩士', eliteTier: 3 }, // 永昌·哀牢反叛

  // ── 滇缅区 2026-06-18 ──

    dali: [

    { generalId: 'dali_gaoliangcheng', factionId: 'dali', cityId: 'city_weichu', generalName: '高量成', portrait: '/assets/BASHU/dali_gaoliangcheng.webp', eliteName: '威楚部曲', eliteTier: 3 },   // 🔴 [2026-11-01 空据点补将] 高氏封地威楚，住德江城，1150 退居威楚府
    { generalId: 'dali_gaozhisheng', factionId: 'dali', cityId: 'city_weichu', generalName: '高智升', portrait: '/assets/BASHU/dali_gaozhisheng.webp', eliteName: '大理甲士', eliteTier: 3 },   // 🔴 [2026-12-24 晋级赛补第五将] 1063年讨灭杨允贤
        { generalId: 'dali_duansiping', cityId: 'city_dali_city', generalName: '段思平', portrait: '/assets/BASHU/dali_duansiping.webp', eliteName: '大理甲士', eliteTier: 3 },
        { generalId: 'baiman_gaoshengtai', factionId: 'dali', cityId: 'city_dali_city', generalName: '高升泰', portrait: '/assets/BASHU/baiman_gaoshengtai.webp', eliteName: '大理甲士', eliteTier: 3 },

    
        { generalId: 'dali_gen_633', factionId: 'dali', cityId: 'city_dali_city', generalName: '高泰祥', portrait: '/assets/BASHU/dali_gen_633.webp', eliteName: '大理中军精骑', eliteTier: 3 },
    ],

    dongxu: [
        { generalId: 'hantawadi_mangyinglong', factionId: 'dongxu', cityId: 'city_bago', generalName: '莽应龙', portrait: '/assets/BURMESE/hantawadi_mangyinglong.webp', eliteName: '东吁披甲象军', eliteTier: 1 },
        { generalId: 'dongxu_mangruiti', cityId: 'city_dongxu_old', generalName: '莽瑞体', portrait: '/assets/BURMESE/dongxu_mangruiti.webp', eliteName: '东吁金伞象师', eliteTier: 2 },
        // 🔴 [2026-10-20 经典战规则] 莽应里＝东吁王（1593 廓沙拉败于纳黎萱）→ 凯图玛蒂（BURMESE）；帝国时代缅甸军团；立绘留空
        { generalId: 'gen_nanda_bayin', cityId: 'city_bago', generalName: '莽应里', portrait: '/assets/BURMESE/gen_nanda_bayin.webp', eliteName: '东吁金伞象师', eliteTier: 2 },
        { generalId: 'bfe_mingyiswa', factionId: 'dongxu', cityId: 'city_bago', generalName: '明耶苏瓦', portrait: '/assets/BURMESE/bfe_mingyiswa.webp', eliteName: '勃固象兵', eliteTier: 3 },
        { generalId: 'dongxu_mingyi_nyo', factionId: 'dongxu', cityId: 'city_dongxu_old', generalName: '明吉瑜', portrait: '/assets/BURMESE/dongxu_mingyi_nyo.webp', eliteName: '东吁金伞象师', eliteTier: 2 },   // Mingyi Nyo，东吁奠基者，1510年建凯图玛蒂，拒守阿瓦进攻。
    ],

    meitai: { generalId: 'meitai_hagenba', cityId: 'city_kangla', generalName: '哈根巴', portrait: '/assets/BURMESE/meitai_hagenba.webp', eliteName: '曼尼普尔骑兵', eliteTier: 4 },  // 康格拉·曼尼普尔国王

    dianguo: [

        { generalId: 'dianguo_zhuangqiao', cityId: 'city_tuodongcheng', generalName: '庄蹻', portrait: '/assets/BASHU/dianguo_zhuangqiao.webp', eliteName: '滇池弩士', eliteTier: 4 },

        // 🔴 [2026-10-20 主人令「放到离他事发地最近的相同建筑风格文化的据点」「所有武将都这么处理，不要擅自添加据点」] 事发地＝远征平滇称王之役 → 最近同风格据点滇池

        { generalId: 'bfe_dian_chief', cityId: 'city_tuodongcheng', generalName: '苴兰', portrait: '/assets/BASHU/bfe_dian_chief.webp' , eliteName: '靡莫部铜戈卒', eliteTier: 4},

        { generalId: 'gen_mingrui', factionId: 'manzhou_d', cityId: 'city_shenyang', generalName: '明瑞', portrait: '/assets/NORTHEAST/gen_mingrui.webp', eliteName: '八旗护军骁骑', eliteTier: 4 },
    ],

    konbaung: [
        { generalId: 'konbaung_yongjiya', cityId: 'city_shwebo', generalName: '雍笈牙', portrait: '/assets/BURMESE/konbaung_yongjiya.webp', eliteName: '瑞波贡榜枪卫', eliteTier: 2 },
        { generalId: 'gen_maha_thiha_thura', factionId: 'konbaung', cityId: 'city_ava', generalName: '摩诃悉都', portrait: '/assets/BURMESE/gen_maha_thiha_thura.webp', eliteName: '贡榜御林旅', eliteTier: 2 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 miandian 块
    
        { generalId: 'konbaung_gen_729', factionId: 'konbaung', cityId: 'city_ayutthaya', generalName: '苏基', portrait: '/assets/BURMESE/konbaung_gen_729.webp', eliteName: '贡榜征战锐卒', eliteTier: 4 },
    ],

    hantawadi: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'halapeng_yiba', factionId: 'halapengcai', cityId: 'city_thaton', generalName: '伊巴', portrait: '/assets/BURMESE/halapeng_yiba.webp', eliteName: '哈利奔猜象兵', eliteTier: 3 },   // 🔴 [2026-10-25 按史] 哈剌彭（南奔）末王，孟族；1296 为兰纳孟莱所灭
        { generalId: 'gen_razadarit', factionId: 'hantawadi', cityId: 'city_bago', generalName: '罗娑陀利', portrait: '/assets/BURMESE/gen_razadarit.webp', eliteName: '勃固孟族象师', eliteTier: 2 },
        // 🔴 [2026-10-20 经典战规则] 彬尼亚达拉＝汉达瓦底末王（1757 勃固被雍籍牙攻灭）→ 勃固（BURMESE）；帝国时代缅甸军团；立绘留空
        { generalId: 'bfe_takayutpi', factionId: 'hantawadi', cityId: 'city_bago', generalName: '多迦逾毕', portrait: '/assets/BURMESE/bfe_takayutpi.webp', eliteName: '勃固守军', eliteTier: 4 },
    ],

    nanzhao: [

        { generalId: 'nanzhao_geluofeng', cityId: 'city_mengshe', generalName: '阁罗凤', portrait: '/assets/BASHU/nanzhao_geluofeng.webp', eliteName: '罗苴子', eliteTier: 1 },

        // 🔴 [2026-10-20 经典战规则] 段酋迁＝南诏将（866 守交趾被高骈击破）→ 蒙舍城·南诏；普将；立绘留空

        { generalId: 'nanzhao_duanqiuxian', cityId: 'city_mengshe', generalName: '段酋迁', portrait: '/assets/BASHU/nanzhao_duanqiuxian.webp', eliteName: '南诏弩士', eliteTier: 3 },

        { generalId: 'jingdong_taohong', factionId: 'ming_d', cityId: 'city_yinsheng', generalName: '陶洪', portrait: '/assets/WEI/jingdong_taohong.webp', eliteName: '平缅神机弩手', eliteTier: 3 },

        { generalId: 'kunming_yi_lucheng', factionId: 'donghan', cityId: 'city_huichuan', generalName: '卤承', portrait: '/assets/CENTRAL/kunming_yi_lucheng.webp', eliteName: '白水关益州弩', eliteTier: 3 },

    
        { generalId: 'nanzhao_gen_502', factionId: 'nanzhao', cityId: 'city_dali_city', generalName: '异牟寻', portrait: '/assets/BASHU/nanzhao_gen_502.webp', eliteName: '南诏逻苴子', eliteTier: 1 },
    ],

    dai: { generalId: 'dai_daoyingmeng', cityId: 'city_mengle', generalName: '刀应勐', portrait: '/assets/BURMESE/dai_daoyingmeng.webp', eliteName: '傣族象兵', eliteTier: 3 },

    taiyuan: { generalId: 'taiyuan_menglai', cityId: 'city_chingkham', generalName: '孟莱', portrait: '/assets/KHMER/taiyuan_menglai.webp', eliteName: '兰纳象兵', eliteTier: 3 },

    suke: { generalId: 'suke_langanheng', cityId: 'city_shuanghe', generalName: '兰甘亨', portrait: '/assets/KHMER/suke_langanheng.webp', eliteName: '素可泰步兵', eliteTier: 4 },

    luchuan: [

        { generalId: 'luchuan_sirenfa', cityId: 'city_mengmao', generalName: '思任发', portrait: '/assets/BURMESE/luchuan_sirenfa.webp', eliteName: '麓川象兵', eliteTier: 3 },

        // 🔴 [2026-10-20 经典战规则] 思伦发＝麓川土司（1388 定远之战被沐英击败）→ 勐卯（BURMESE）；城堡时代阿瓦军团；立绘留空

        { generalId: 'gen_si_lunfa', cityId: 'city_mengmao', generalName: '思伦发', portrait: '/assets/BURMESE/gen_si_lunfa.webp', eliteName: '勐卯象兵', eliteTier: 3 },

    
        { generalId: 'luchuan_gen_671', factionId: 'luchuan', cityId: 'city_mengmao', generalName: '思陆发', portrait: '/assets/BURMESE/luchuan_gen_671.webp', eliteName: '麓川征战锐卒', eliteTier: 4 },
    ],

    cuanshi: [

        { generalId: 'cuanshi_cuanlongyan', cityId: 'city_weixian2', generalName: '爨龙颜', portrait: '/assets/BASHU/cuanshi_cuanlongyan.webp', eliteName: '爨族弩士', eliteTier: 3 },
        { generalId: 'cuanshi_acha', factionId: 'cuanshi', cityId: 'city_weixian2', generalName: '阿姹', portrait: '/assets/BASHU/cuanshi_acha.webp', eliteName: '爨族弩士', eliteTier: 3 },   // 🔴 [2026-12-24 晋级赛补第五将] 爨归王妻，走父部乞兵为夫报仇（新唐书作阿乇）
        { generalId: 'wuman_gaipin', factionId: 'cuanshi', cityId: 'city_wumeng', generalName: '盖聘', portrait: '/assets/BASHU/wuman_gaipin.webp', eliteName: '爨族弩士', eliteTier: 3 },

        { generalId: 'dian_cuanchongdao', factionId: 'cuanshi', cityId: 'city_tonghai', generalName: '爨崇道', portrait: '/assets/BASHU/dian_cuanchongdao.webp', eliteName: '爨族弩士', eliteTier: 3 },

        { generalId: 'xinggu_cuanxi', factionId: 'cuanshi', cityId: 'city_tuodongcheng', generalName: '爨习', portrait: '/assets/BASHU/xinggu_cuanxi.webp', eliteName: '爨族弩士', eliteTier: 3 },

    ],

    champa: [

        { generalId: 'champa_zhipenge', cityId: 'city_myson', generalName: '制蓬峨', portrait: '/assets/KHMER/champa_zhipenge.webp', eliteName: '占城破越象师', eliteTier: 2 },   // 精锐拆分（2026-11-07）：原与真腊阇耶跋摩共用「高棉战象」，占婆（占族）与真腊（高棉族）不同民族，不许共用同一番号

        // 🔴 [2026-10-20 经典战规则] 阇耶因陀罗跋摩四世＝占婆王（1181 洞里萨湖水战败于阇耶跋摩七世）→ 美山·占婆；普将；封建×高棉＝封建时代高棉军团；立绘留空

        { generalId: 'champa_jaya_indravarman_iv', cityId: 'city_myson', generalName: '阇耶因陀罗跋摩四世', portrait: '/assets/KHMER/champa_jaya_indravarman_iv.webp', eliteName: '占婆步兵', eliteTier: 4 },


        { generalId: 'zhancheng_zhimin', cityId: 'city_dupan', generalName: '制旻', portrait: '/assets/KHMER/zhancheng_zhimin.webp', factionId: 'champa' , eliteName: '占婆国水师', eliteTier: 3 },

    ],

    // 莽应龙已移给 dongxu

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 basha_d 块已并入 lancang

    ketagalan: { generalId: 'ketagalan_huangqingyun', cityId: 'city_mengjia', generalName: '黄青云', portrait: '/assets/MALAY/ketagalan_huangqingyun.webp', eliteName: '艋舺凯达弓手', eliteTier: 4 }, // 艋舺·凯达格兰

  // ── 岭南/越南/台湾区 2026-06-18 ──

    ryukyu: [

        { generalId: 'ryukyu_shangbazhi', cityId: 'city_shuri', generalName: '尚巴志', portrait: '/assets/JAPAN/ryukyu_shangbazhi.webp', eliteName: '首里中山按司', eliteTier: 4 },
        { generalId: 'anmei_yuwandaqin', factionId: 'ryukyu', cityId: 'city_akakinagusuku', generalName: '与湾大亲', portrait: '/assets/JAPAN/anmei_yuwandaqin.webp', eliteName: '奄美大亲兵', eliteTier: 4 },

        { generalId: 'gonggu_gonggudaozhu', factionId: 'ryukyu', cityId: 'city_gugudao', generalName: '麻利芝', portrait: '/assets/JAPAN/gonggu_gonggudaozhu.webp', eliteName: '宫古岛刀盾手', eliteTier: 4 },

    ],

    dengmaoqi: { generalId: 'dengmaoqi_dengmaoqi', cityId: 'city_shaxian', generalName: '邓茂七', portrait: '/assets/HUGUANG/dengmaoqi_dengmaoqi.webp', eliteName: '铲平义兵', eliteTier: 4 },

    longwu: [
        { generalId: 'longwu_huangdaozhou', cityId: 'city_jianning', generalName: '黄道周', portrait: '/assets/HUGUANG/longwu_huangdaozhou.webp', eliteName: '隆武死士', eliteTier: 4 },
        { generalId: 'bfe3_75', cityId: 'city_weixian2', generalName: '刘胄', portrait: '/assets/BASHU/bfe3_75.webp', factionId: 'sou', eliteName: '越嶲夷毒弩手', eliteTier: 4 },

        { generalId: 'geng_gengjingzhong', factionId: 'manzhou_d', cityId: 'city_fuzhou', generalName: '耿精忠', portrait: '/assets/NORTHEAST/geng_gengjingzhong.webp', eliteName: '靖南藩王銃手', eliteTier: 3  },   // 按史：耿精忠袭靖南王，藩下汉军藩兵（《清史稿·耿精忠传》）

        // 🔴 [2026-10-24 险要补将·镇守] 郑彩＝南明隆武朝守仙霞关，1646 年清军入闽时驻守；普将；精锐「郑氏水师」T3
        { generalId: 'xianxia_zhengcai', generalName: '郑彩', factionId: 'longwu', cityId: 'city_xianxia', portrait: '/assets/HUGUANG/longwu_zhengcai.webp', eliteName: '郑氏水师', eliteTier: 3 },
        // 🔴 [2026-10-25 险要补将·镇守] 焦琏＝南明桂林守将，古严关为桂林北门户，属其防御战区；普将；精锐「桂林守军」T4
        { generalId: 'guyan_jiaolian', generalName: '焦琏', factionId: 'longwu', cityId: 'city_guyanguan', portrait: '/assets/HUGUANG/longwu_jiaolian.webp', eliteName: '桂林守军', eliteTier: 4 },
        { generalId: 'longwu_zhengzhilong', factionId: 'longwu', cityId: 'city_yanping', generalName: '郑芝龙', portrait: '/assets/HUGUANG/longwu_zhengzhilong.webp', eliteName: '郑家水师', eliteTier: 3 },   // 南明隆武朝太师、平国公，隆武行在驻延平，郑氏水师据此（居住）
        { factionId: 'longwu', generalId: 'lujian_zhanghuangyan', cityId: 'city_qingyuan_zj', generalName: '张煌言', portrait: '/assets/WEI/lujian_zhanghuangyan.webp', eliteName: '浙东张氏水师', eliteTier: 4 },
    ],

    paiwan: { generalId: 'paiwan_alugu', cityId: 'city_mudan', generalName: '阿禄古', portrait: '/assets/MALAY/paiwan_alugu.webp', eliteName: '排湾勇士', eliteTier: 4 },

    ming_zheng: [
        { generalId: 'ming_zheng_zhengchenggong', cityId: 'city_tainan', generalName: '郑成功', portrait: '/assets/JIANGNAN/ming_zheng_zhengchenggong.webp', eliteName: '铁人军', eliteTier: 1 },
        // 🔴 [2026-10-20 经典战规则] 刘国轩＝明郑澎湖守将（1683 澎湖海战败于施琅）→ 承天（JIANGNAN）；帝国时代两江军团；立绘留空
        { generalId: 'gen_liu_guoxuan', cityId: 'city_tainan', generalName: '刘国轩', portrait: '/assets/JIANGNAN/gen_liu_guoxuan.webp', eliteName: '明郑水师', eliteTier: 3 },
    ],

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 zhuang_d 块已并入 cen_d

    nanyue: [

        { generalId: 'nanyue_zhaotuo', cityId: 'city_longchuan', generalName: '赵佗', portrait: '/assets/HUGUANG/nanyue_zhaotuo.webp', eliteName: '番禺南越水师', eliteTier: 2 },
        { generalId: 'shixing_houandou', factionId: 'chen', cityId: 'city_hengpuguan', generalName: '侯安都', portrait: '/assets/JIANGNAN/shixing_houandou.webp', eliteName: '建康台城锐师', eliteTier: 1 },

        { generalId: 'paiyao_huangguasi', factionId: 'panyao', cityId: 'city_yangshanguan', generalName: '黄瓜四', portrait: '/assets/HUGUANG/paiyao_huangguasi.webp', eliteName: '盘瑶劲卒', eliteTier: 4 },

    
        { generalId: 'nanyue_gen_76', factionId: 'nanyue', cityId: 'city_panyu', generalName: '吕嘉', portrait: '/assets/HUGUANG/nanyue_gen_76.webp', eliteName: '南越征战锐卒', eliteTier: 4 },
        { generalId: 'nanyue_gen_77', factionId: 'nanyue', cityId: 'city_panyu', generalName: '赵建德', portrait: '/assets/HUGUANG/nanyue_gen_77.webp', eliteName: '南越征战锐卒', eliteTier: 4 },
    ],

    // 制旻＝占城（占婆）国王，「占城」是占婆的汉名 → 统一挂占婆

    baiyue: [
        { generalId: 'bfe3_16', factionId: 'baiyue', cityId: 'city_panyu', generalName: '桀骏', portrait: '/assets/HUGUANG/bfe3_16.webp', eliteName: '越人夜袭锐卒', eliteTier: 4 },   // [2026-12-26 主人令] 改挂百越：《淮南子·人间训》西呕君译吁宋死后，越人「相置桀骏以为将，而夜攻秦人，大破之」
        { generalId: 'xiou_qushuai', factionId: 'baiyue', cityId: 'city_panyu', generalName: '百越武将', portrait: '/assets/HUGUANG/xiou_qushuai.webp', eliteName: '百越劲卒', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前214年岭南百越部族首领；原写「百越渠帅」
    ],
    zheng_guo: [
        { generalId: 'zheng_guo_handa', factionId: 'zheng_guo', cityId: 'city_xinzheng', generalName: '罕达', portrait: '/assets/CENTRAL/zheng_guo_handa.webp', eliteName: '郑国徒兵', eliteTier: 4 },   // [2026-12-26 主人令补将] 《左传》：定公十五年败宋师于老丘，哀公二年与赵鞅战于铁，哀公十三年取宋师于喦；立绘待主人画
    ],
    xiou: [
        { generalId: 'xiou_yixusong', cityId: 'city_bushan', generalName: '译吁宋', portrait: '/assets/HUGUANG/xiou_yixusong.webp', eliteName: '西瓯劲卒', eliteTier: 4 },
    ],

    gouding: { generalId: 'gouding_wubo', cityId: 'city_guangnan', generalName: '毋波', portrait: '/assets/BASHU/gouding_wubo.webp', eliteName: '句町弩士', eliteTier: 3 },

    chen: [
        { generalId: 'chen_chenbaxian', cityId: 'city_nanjing', generalName: '陈霸先', portrait: '/assets/JIANGNAN/chen_chenbaxian.webp', eliteName: '建康台城锐师', eliteTier: 1 },
        { generalId: 'chen_gen_422', factionId: 'chen', cityId: 'city_nanjing', generalName: '吴明彻', portrait: '/assets/JIANGNAN/chen_gen_422.webp', eliteName: '南陈北伐军', eliteTier: 2 },
        { generalId: 'chen_gen_423', factionId: 'chen', cityId: 'city_nanjing', generalName: '樊毅', portrait: '/assets/JIANGNAN/chen_gen_423.webp', eliteName: '陈国征战锐卒', eliteTier: 4 },
        { generalId: 'chen_gen_427', factionId: 'chen', cityId: 'city_nanjing', generalName: '淳于量', portrait: '/assets/JIANGNAN/chen_gen_427.webp', eliteName: '陈国征战锐卒', eliteTier: 4 },
        { generalId: 'chen_gen_431', factionId: 'chen', cityId: 'city_nanjing', generalName: '萧摩诃', portrait: '/assets/JIANGNAN/chen_gen_431.webp', eliteName: '宿卫铁骑', eliteTier: 2 },
    ],

    luodian: [

        { generalId: 'luodian_shexiang', cityId: 'city_dafang', generalName: '奢香', portrait: '/assets/BASHU/luodian_shexiang.webp', eliteName: '罗甸弩士', eliteTier: 4 },
        { generalId: 'shuixi_anbangyan', factionId: 'luodian', cityId: 'city_bijie', generalName: '安邦彦', portrait: '/assets/BASHU/shuixi_anbangyan.webp', eliteName: '罗甸弩士', eliteTier: 4 },

    ],

    taiping: [

        { generalId: 'taiping_shidakai', cityId: 'city_jintian', generalName: '石达开', portrait: '/assets/JIANGNAN/taiping_shidakai.webp', eliteName: '太平天朝精兵', eliteTier: 2 },
        { generalId: 'jingjiang_qushisi', factionId: 'longwu', cityId: 'city_lingqu', generalName: '瞿式耜', portrait: '/assets/HUGUANG/jingjiang_qushisi.webp', eliteName: '隆武死士', eliteTier: 4 },

        { generalId: 'taiping_yangxiuqing', factionId: 'taiping', cityId: 'city_yongan', generalName: '杨秀清', portrait: '/assets/JIANGNAN/taiping_yangxiuqing.webp', eliteName: '天京东王亲卫', eliteTier: 3 },   // 1851 永安建制封东王、掌军政（居住永安）
    
        { generalId: 'taiping_gen_734', factionId: 'taiping', cityId: 'city_wancheng', generalName: '陈玉成', portrait: '/assets/JIANGNAN/taiping_gen_734.webp', eliteName: '英王童子军', eliteTier: 2 },
        { generalId: 'taiping_gen_736', factionId: 'taiping', cityId: 'city_wancheng', generalName: '叶芸来', portrait: '/assets/JIANGNAN/taiping_gen_736.webp', eliteName: '太平中军精骑', eliteTier: 3 },
    ],

    luoyue: { generalId: 'luoyue_zhengce', cityId: 'city_shenglong', generalName: '征侧', portrait: '/assets/VIETNAMESE/luoyue_zhengce.webp', eliteName: '麊泠骆越女卫', eliteTier: 4 },

    dacheng: { generalId: 'dacheng_chenkai', cityId: 'city_jintian', generalName: '陈开', portrait: '/assets/HUGUANG/dacheng_chenkai.webp', eliteName: '大成义兵', eliteTier: 4 },

    dayue: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'yuenan_buibi', factionId: 'dayue', cityId: 'city_hoalu', generalName: '裴备', portrait: '/assets/VIETNAMESE/yuenan_buibi.webp', eliteName: '华闾天策卫兵', eliteTier: 4 },
        { generalId: 'dayue_chenjiong', factionId: 'dayue', cityId: 'city_shenglong', generalName: '陈煚', portrait: '/assets/VIETNAMESE/dayue_chenjiong.webp', eliteName: '升龙禁卫', eliteTier: 3 },   // 大越陈太宗，1258年蒙古入升龙（《大越史记全书》）
        { generalId: 'bfe_tran_duc_tong', factionId: 'dayue', cityId: 'city_shenglong', generalName: '陈睿宗', portrait: '/assets/VIETNAMESE/bfe_tran_duc_tong.webp', eliteName: '大越圣翊禁军', eliteTier: 3 },

        { generalId: 'dayue_chenguojun', cityId: 'city_shenglong', generalName: '陈国峻', portrait: '/assets/VIETNAMESE/dayue_chenguojun.webp', eliteName: '陈朝象兵', eliteTier: 1 },
        { generalId: 'dayue_chenqingyu', factionId: 'dayue', cityId: 'city_yuntun', generalName: '陈庆余', portrait: '/assets/VIETNAMESE/dayue_chenqingyu.webp', eliteName: '云屯截粮水师', eliteTier: 2 },

        { generalId: 'gen_wang_tong', factionId: 'ming_d', cityId: 'city_beijing', generalName: '王通', portrait: '/assets/WEI/gen_wang_tong.webp', eliteName: '腾骧四卫', eliteTier: 4 },
        { generalId: 'bfe_su_ding', cityId: 'city_shenglong', generalName: '苏定', portrait: '/assets/CENTRAL/bfe_su_ding.webp', factionId: 'donghan', eliteName: '交趾汉廷卫兵', eliteTier: 4 },

        { generalId: 'jing_dingbuling', eliteName: '丁朝禁卫', eliteTier: 4, factionId: 'dayue', cityId: 'city_hoalu', generalName: '丁部领', portrait: '/assets/VIETNAMESE/jing_dingbuling.webp' },   // 按史：丁朝宫廷禁卫为常规宿卫建制，缺独立战略大捷记录，依 v3 定 T4（《大越史记全书·丁纪》）。
        { generalId: 'bfe_ngo_nhat_khanh', factionId: 'shierShijun', cityId: 'city_shenglong', generalName: '吴日庆', portrait: '/assets/VIETNAMESE/bfe_ngo_nhat_khanh.webp' , eliteName: '交趾义勇军', eliteTier: 4},

    ],

    liren: [

        { generalId: 'liren_funanshe', cityId: 'city_yazhou', generalName: '符南蛇', portrait: '/assets/HUGUANG/liren_funanshe.webp', eliteName: '珠崖俚人盾兵', eliteTier: 4 },
        { generalId: 'xian_d_xianfuren', factionId: 'liren', cityId: 'city_gaoliang', generalName: '冼英', portrait: '/assets/HUGUANG/xian_d_xianfuren.webp', eliteName: '高凉谯国义兵', eliteTier: 2 },

    ],

    // 🔴 [2026-10-25] 原注「guangnanguo → 洞海城改为 panjun」已作废：panjun 占位势力按主人令删除，
    //    洞海城及各家起义首领均归各自真实政权（越南／乾会／侗族…）。

    yelang: [

        { generalId: 'yelang_duotong', cityId: 'city_puding', generalName: '多同', portrait: '/assets/BASHU/yelang_duotong.webp', eliteName: '夜郎弩士', eliteTier: 3 },
        { generalId: 'miao_amishi', factionId: 'luodian', cityId: 'city_hezhang', generalName: '阿迷氏', portrait: '/assets/BASHU/miao_amishi.webp', eliteName: '罗甸弩士', eliteTier: 4 },

        { generalId: 'miao_qing_yangwanzhe', factionId: 'yuan_d', cityId: 'city_hangzhou', generalName: '杨完者', portrait: '/assets/XIANBEI/miao_qing_yangwanzhe.webp', eliteName: '江浙苗军枪兵', eliteTier: 4 },
        { generalId: 'bfe3_50', cityId: 'city_qielancheng', generalName: '头兰', portrait: '/assets/BASHU/bfe3_50.webp', factionId: 'yelang', eliteName: '夜郎弩士', eliteTier: 3 },

    ],

      // ── 巴蜀关隘 2026-06-19 ──

    chenghan: [

        { generalId: 'chenghan_lite', cityId: 'city_mianzhuguan', generalName: '李特', portrait: '/assets/BASHU/chenghan_lite.webp', eliteName: '巴氐义从', eliteTier: 3 },
        { generalId: 'chenghan_lixiong', factionId: 'chenghan', cityId: 'city_chengdu', generalName: '李雄', portrait: '/assets/BASHU/chenghan_lixiong.webp', eliteName: '巴氐义从', eliteTier: 3 },   // 🔴 [2026-12-24 晋级赛补第五将] 304年逐罗尚取成都
        { generalId: 'liao_houhongyuan', factionId: 'chenghan', cityId: 'city_jiangyang', generalName: '侯弘远', portrait: '/assets/BASHU/liao_houhongyuan.webp', eliteName: '成汉弩士', eliteTier: 3 },

        { generalId: 'qingyi_fanchangsheng', factionId: 'chenghan', cityId: 'city_chengdu', generalName: '范长生', portrait: '/assets/BASHU/qingyi_fanchangsheng.webp', eliteName: '青城道众', eliteTier: 4 },

    ],

    // 勒乌围·金川 / 乌蒙山·乌蛮 宁缺毋滥

// ── 巴蜀区 2026-06-18 ──

    daxi_ming: [
        { generalId: 'bfe3_78', factionId: 'shu', cityId: 'city_mianyang', generalName: '诸葛瞻', portrait: '/assets/BASHU/bfe3_78.webp' , eliteName: '绵竹忠烈羽林', eliteTier: 3},
    ],

    fushi: [
        { generalId: 'bfe_fu_rui', factionId: 'fushi', cityId: 'city_changan', generalName: '苻叡', portrait: '/assets/CENTRAL/bfe_fu_rui.webp', eliteName: '前秦关中甲骑', eliteTier: 3 },

        // 名将双身份：苻融（据点武将＋剧本敌将）

        // 🔴 [2026-10-20 主人令「遇到问题先看符合历史，下结论再动手」] 经典战回补安置按史实复核：张浚＝南宋川陕宣抚处置使，1130 富平战后驻兴州（今略阳）；开封从未是他的驻地 → 放略阳（fushi，风格 BASHU）；仍挂本政权 song
    
        { generalId: 'fushi_gen_356', factionId: 'fushi', cityId: 'city_changan', generalName: '苟苌', portrait: '/assets/CENTRAL/fushi_gen_356.webp', eliteName: '苻秦征战锐卒', eliteTier: 4 },
        { generalId: 'fushi_gen_361', factionId: 'fushi', cityId: 'city_changan', generalName: '苻坚', portrait: '/assets/CENTRAL/fushi_gen_361.webp', eliteName: '苻秦中军精骑', eliteTier: 3 },
        { generalId: 'fushi_shouling', factionId: 'fushi', cityId: 'city_lueyang', generalName: '杨安二', portrait: '/assets/CENTRAL/fushi_shouling.webp', eliteName: '苻秦卫戍锐卒', eliteTier: 4 },
        { generalId: 'bfe_cb_fushi_2', factionId: 'fushi', cityId: 'city_anyang', generalName: '苻丕', portrait: '/assets/CENTRAL/bfe_cb_fushi_2.webp', eliteName: '苻秦征战锐卒', eliteTier: 4 },
        { generalId: 'bfe_cb_fushi_4', factionId: 'fushi', cityId: 'city_binzhou2', generalName: '苻登', portrait: '/assets/CENTRAL/bfe_cb_fushi_4.webp', eliteName: '苻秦征战锐卒', eliteTier: 4 },
    ],

    ba: { generalId: 'ba_bamanzi', cityId: 'city_chongqing', generalName: '巴蔓子', portrait: '/assets/BASHU/ba_bamanzi.webp', eliteName: '巴弩锐士', eliteTier: 3 },

    qiuchi: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）

        { generalId: 'qiuchi_yangnandang', cityId: 'city_qiuchi', generalName: '杨难当', portrait: '/assets/BASHU/qiuchi_yangnandang.webp', eliteName: '仇池弩士', eliteTier: 3 },
        // 🔴 [2026-10-25 主人令] 三国魏非先秦武将：不跟「先秦军团」指针，按格位（阴平 BASHU × 古典）取巴蜀军团
        { generalId: 'dangzhou_qiangduan', factionId: 'caowei', cityId: 'city_dangchang', generalName: '强端', portrait: '/assets/WEI/dangzhou_qiangduan.webp', eliteName: '阴平氐族弩兵', eliteTier: 4  },   // 按史：阴平氐强端斩吴兰传其首（《三国志·卷一·武帝纪》）

    ],

    bandun: [

        { generalId: 'bandun_fanmu', cityId: 'city_langzhong_gucheng', generalName: '范目', portrait: '/assets/BASHU/bandun_fanmu.webp', eliteName: '板楯弩士', eliteTier: 3 },
        { generalId: 'cong_puhu', factionId: 'bandun', cityId: 'city_dangqu', generalName: '朴胡', portrait: '/assets/BASHU/cong_puhu.webp', eliteName: '板楯弩士', eliteTier: 3 },

    ],

    // 🔴 [2026-10-20 主人定「藏羌一家」] 梁弥定＝宕昌羌王，羌与藏同源，挂青藏文化的封建时代吐蕃军团可以（迭部风格已按史实改青藏）

  // ── 河西区 2026-06-18 ──

    dashun: { generalId: 'dashun_lizicheng', cityId: 'city_changan', generalName: '李自成', portrait: '/assets/CENTRAL/dashun_lizicheng.webp', eliteName: '大顺老营铁骑', eliteTier: 2 },

    guiyi: [

        { generalId: 'guiyi_caoyijin', cityId: 'city_dunhuang', generalName: '曹议金', portrait: '/assets/HEXI/guiyi_caoyijin.webp', eliteName: '归义骑手', eliteTier: 4 },
        { generalId: 'shazhou_zhangyichao', factionId: 'guiyi', cityId: 'city_dunhuang', generalName: '张议潮', portrait: '/assets/HEXI/shazhou_zhangyichao.webp', eliteName: '归义军', eliteTier: 1 },

    ],

    helian: [
        { generalId: 'helian_helianbobo', cityId: 'city_tongwancheng', generalName: '赫连勃勃', portrait: '/assets/XIANBEI/helian_helianbobo.webp', eliteName: '统万百炼铁骑', eliteTier: 2 },
        { generalId: 'helian_gen_364', factionId: 'helian', cityId: 'city_meiji', generalName: '刘卫辰', portrait: '/assets/XIANBEI/helian_gen_364.webp', eliteName: '赫连征战锐卒', eliteTier: 4 },
        { generalId: 'helian_gen_379', factionId: 'helian', cityId: 'city_tongwancheng', generalName: '赫连昌', portrait: '/assets/XIANBEI/helian_gen_379.webp', eliteName: '赫连征战锐卒', eliteTier: 4 },
    ],

    // 🔴 [2026-10-20 主人「武将安置错误请修复」] 原条目把西汉光禄勋「徐自为」错当匈奴浑邪部守将；前121 河西之战的对手是浑邪王，王号即其名（本名未传）→ 改名浑邪王，立绘留空（原图是徐自为的，不配给他）

    dangxiang: [

        { generalId: 'dangxiang_liyuanhao', cityId: 'city_xingqingfu2', generalName: '李元昊', portrait: '/assets/HEXI/dangxiang_liyuanhao.webp', eliteName: '铁鹞子', eliteTier: 0 },
        { generalId: 'yeli_yeliwangrong', factionId: 'dangxiang', cityId: 'city_xingqingfu2', generalName: '野利旺荣', portrait: '/assets/HEXI/yeli_yeliwangrong.webp', eliteName: '六班直', eliteTier: 2 },

        { generalId: 'yingli_jilasiyi', factionId: 'dangxiang', cityId: 'city_mingsha', generalName: '籍辣思义', portrait: '/assets/HEXI/yingli_jilasiyi.webp', eliteName: '擒生军', eliteTier: 4 },

        { generalId: 'xiazhou_lijiqian', cityId: 'city_tongwancheng', generalName: '李继迁', portrait: '/assets/HEXI/xiazhou_lijiqian.webp', factionId: 'dangxiang', eliteName: '六班直', eliteTier: 2 },   // 按史：李继迁生于银州无定河畔（今陕西靖边境，库里靖边堡），由此起兵抗宋建夏（《宋史·夏国传》）；回乐专归唐朔方军，不与唐将混居,

    
        { generalId: 'dangxiang_gen_579', factionId: 'dangxiang', cityId: 'city_xingqingfu2', generalName: '没藏讹庞', portrait: '/assets/HEXI/dangxiang_gen_579.webp', eliteName: '大夏中军精骑', eliteTier: 3 },
        { generalId: 'dangxiang_gen_596', factionId: 'dangxiang', cityId: 'city_xingqingfu2', generalName: '梁太后', portrait: '/assets/HEXI/dangxiang_gen_596.webp', eliteName: '西夏擒生军', eliteTier: 2 },
        { generalId: 'dangxiang_gen_597', factionId: 'dangxiang', cityId: 'city_xingqingfu2', generalName: '梁乙逋', portrait: '/assets/HEXI/dangxiang_gen_597.webp', eliteName: '大夏中军精骑', eliteTier: 3 },
        { generalId: 'dangxiang_gen_601', factionId: 'dangxiang', cityId: 'city_xingqingfu2', generalName: '李察哥', portrait: '/assets/HEXI/dangxiang_gen_601.webp', eliteName: '铁鹞子骑', eliteTier: 1 },
        { generalId: 'dangxiang_gen_622', factionId: 'dangxiang', cityId: 'city_xingqingfu2', generalName: '李睍', portrait: '/assets/HEXI/dangxiang_gen_622.webp', eliteName: '大夏征战锐卒', eliteTier: 4 },
        { generalId: 'dangxiang_yebeima', factionId: 'dangxiang', cityId: 'city_xingqingfu2', generalName: '叶悖麻', portrait: '/assets/HEXI/dangxiang_yebeima.webp', eliteName: '铁鹞子骑', eliteTier: 1 },   // [2026-12-30 主人令新建党项夏名将] 1082年永乐城之战都统军，破城斩徐禧｜《续资治通鉴长编》卷345「叶悖麻、酿讹埋实主永乐之事」、《宋史·刘昌祚传》「杀其统军叶悖麻、咩吪埋二人，盖始谋攻永乐者」；立绘待主人画
    ],

    // 🔴 [2026-10-20 抽查] 仆固怀恩：唐朔方节度使（原挂灵州藩镇势力）→ 势力=唐国；据点回乐（灵州/灵武）✓；精锐 朔方军 T1

    juqu_d: [
        { generalId: 'juqu_d_juqumengxun', cityId: 'city_biaoshi', generalName: '沮渠蒙逊', portrait: '/assets/HEXI/juqu_d_juqumengxun.webp', eliteName: '北凉卢水胡骑', eliteTier: 3 },
        { generalId: 'juqu_d_gen_385', factionId: 'juqu_d', cityId: 'city_wuwei', generalName: '沮渠牧犍', portrait: '/assets/HEXI/juqu_d_gen_385.webp', eliteName: '沮渠征战锐卒', eliteTier: 4 },
        { generalId: 'juqu_d_gen_387', factionId: 'juqu_d', cityId: 'city_jiuquan', generalName: '沮渠天周', portrait: '/assets/HEXI/juqu_d_gen_387.webp', eliteName: '沮渠征战锐卒', eliteTier: 4 },
    ],

// ── 中原区 2026-06-18 ──

    tianxiong: [
        { generalId: 'tianxiong_tianchengsi', cityId: 'city_daming', generalName: '田承嗣', portrait: '/assets/WEI/tianxiong_tianchengsi.webp', eliteName: '魏博骑兵', eliteTier: 4 },
        { generalId: 'tianxiong_gen_497', factionId: 'tianxiong', cityId: 'city_daming', generalName: '田悦', portrait: '/assets/WEI/tianxiong_gen_497.webp', eliteName: '魏博征战锐卒', eliteTier: 4 },
    ],

    ranwei_d: [
        { generalId: 'ranwei_d_ranmin', cityId: 'city_anyang', generalName: '冉闵', portrait: '/assets/WEI/ranwei_d_ranmin.webp', eliteName: '乞活军', eliteTier: 1 },
        { generalId: 'bfe_ren_guang', eliteName: '信都郡材官', eliteTier: 3, cityId: 'city_xindu', generalName: '任光', portrait: '/assets/CENTRAL/bfe_ren_guang.webp', factionId: 'donghan' },
    ],

    jin: [
        { generalId: 'jin_xianzhen', cityId: 'city_quwo', generalName: '先轸', portrait: '/assets/WEI/jin_xianzhen.webp' , eliteName: '晋三锐军', eliteTier: 1 },
        { generalId: 'jin_xike', factionId: 'jin', cityId: 'city_quwo', generalName: '郤克', portrait: '/assets/WEI/jin_xike.webp', eliteName: '郤氏戎车', eliteTier: 3 },   // 🔴 [2026-12-24 晋级赛补第五将] 前589年鞌之战统晋军大破齐军
        { generalId: 'bfe2_xun_linfu', cityId: 'city_quwo', generalName: '荀林父', portrait: '/assets/WEI/bfe2_xun_linfu.webp', eliteName: '晋中行氏车徒', eliteTier: 3 },
        // 🔴 [2026-12-10 世界推演原子] evt_0002 栾盈之乱：栾盈挂曲沃（栾氏封邑）；士匄挂曲沃（绛并曲沃≤50km）
        { generalId: 'jin_luan_ying', factionId: 'jin', cityId: 'city_quwo', generalName: '栾盈', portrait: '/assets/WEI/jin_luan_ying.webp', eliteName: '曲沃甲士', eliteTier: 4 },
        { generalId: 'jin_shi_gai', factionId: 'jin', cityId: 'city_quwo', generalName: '士匄', portrait: '/assets/WEI/jin_shi_gai.webp', eliteName: '晋中军徒', eliteTier: 3 },

        { generalId: 'yangshe_yangshezhi', factionId: 'jin', cityId: 'city_tongdi', generalName: '羊舌职', portrait: '/assets/WEI/yangshe_yangshezhi.webp' , eliteName: '晋国甲士', eliteTier: 4 },

        // 🔴 [2026-10-25 主人令] 西晋（与春秋晋同势力）非先秦武将：不跟「先秦军团」指针，按格位取古典军团

    ],

    chimei: { generalId: 'chimei_fanchong', cityId: 'city_ju', generalName: '樊崇', portrait: '/assets/CENTRAL/chimei_fanchong.webp', eliteName: '赤眉骑兵', eliteTier: 4 },

    song_guo: [
        { generalId: 'song_guo_songwangyan', factionId: 'song_guo', cityId: 'city_shangqiu', generalName: '宋王偃', portrait: '/assets/CENTRAL/song_guo_songwangyan.webp', eliteName: '宋国甲士', eliteTier: 4 },
    ],
    qi: [   // 🔴 [2026-11-26] 田齐先秦武将一律手写先秦军团（势力指针本已是先秦；张步/公孙五楼/太史慈非先秦，不写）
        { generalId: 'qi_hannie', factionId: 'qi', cityId: 'city_liaocheng', generalName: '韩聂', portrait: '/assets/CENTRAL/qi_hannie.webp', eliteName: '齐国甲士', eliteTier: 4 },
        { generalId: 'qi_wujiang', factionId: 'qi', cityId: 'city_linqing', generalName: '田齐武将', portrait: '/assets/CENTRAL/qi_wujiang.webp', eliteName: '齐国甲士', eliteTier: 4 },
        { generalId: 'qi_kuangzhang', factionId: 'qi', cityId: 'city_linqing', generalName: '匡章', portrait: '/assets/CENTRAL/qi_kuangzhang.webp', eliteName: '齐技击', eliteTier: 2 },
        { generalId: 'qi_shenfu', factionId: 'qi', cityId: 'city_qixuzhou', generalName: '申缚', portrait: '/assets/CENTRAL/qi_shenfu.webp', eliteName: '齐国甲士', eliteTier: 4 },
        { generalId: 'qi_tianji', factionId: 'qi', cityId: 'city_linzi', generalName: '田忌', portrait: '/assets/CENTRAL/qi_tianji.webp', eliteName: '齐技击', eliteTier: 2 },   // 🔴 [2026-10-25 按史] 经典战敌将；齐主将，前341 马陵之战；据点临淄（CENTRAL）；库已有孙膑为军师，敌将取主帅田忌（敌方主帅口径更硬）；用势力精锐齐之技击
        { generalId: 'bfe3_58', factionId: 'qi_zhangbu', cityId: 'city_linzi', generalName: '张步', portrait: '/assets/CENTRAL/bfe3_58.webp', eliteName: '齐地部曲', eliteTier: 4 },

        { generalId: 'jiaodong_tiandan', factionId: 'qi', cityId: 'city_jimo', generalName: '田单', portrait: '/assets/CENTRAL/jiaodong_tiandan.webp', eliteName: '火牛锐阵', eliteTier: 2 },

        { generalId: 'dongxian_sunbin', factionId: 'qi', cityId: 'city_linzi', generalName: '孙膑', portrait: '/assets/CENTRAL/dongxian_sunbin.webp', eliteName: '齐技击', eliteTier: 2 },

        { generalId: 'mushi_muchong', factionId: 'murong', cityId: 'city_linzi', generalName: '公孙五楼', portrait: '/assets/XIANBEI/mushi_muchong.webp', eliteName: '慕容燕骑兵', eliteTier: 4 },

        { generalId: 'tongma_taishici', factionId: 'sunwu_d', cityId: 'city_hongzhou', generalName: '太史慈', portrait: '/assets/JIANGNAN/tongma_taishici.webp', eliteName: '东莱神亭骁骑', eliteTier: 3 },

        { generalId: 'bfe_chuzi', factionId: 'qi', cityId: 'city_linzi', generalName: '触子', portrait: '/assets/CENTRAL/bfe_chuzi.webp', eliteName: '齐国甲士', eliteTier: 4 },
        { generalId: 'qi_luzhonglian', factionId: 'qi', cityId: 'city_liaocheng', generalName: '鲁仲连', portrait: '/assets/CENTRAL/qi_luzhonglian.webp', eliteName: '聊城守军', eliteTier: 4 },   // 燕将据聊城不下，他作书射入城中劝降，聊城复归于齐（居聊城）
        { generalId: 'qi_wangjian', factionId: 'qi', cityId: 'city_linzi', generalName: '齐王建', portrait: '/assets/CENTRAL/qi_wangjian.webp', eliteName: '齐国甲士', eliteTier: 4 },   // [2026-11-18 编年史补将] 齐国末代国君，前221年降秦
    ],

    baibo: [
        { generalId: 'baibo_guotai', cityId: 'city_linfen', generalName: '郭太', portrait: '/assets/WEI/baibo_guotai.webp', eliteName: '黄巾骑兵', eliteTier: 4 },
        { generalId: 'baibo_zhangjue', factionId: 'baibo', cityId: 'city_liyang', generalName: '张角', portrait: '/assets/WEI/baibo_zhangjue.webp', eliteName: '黄巾力士', eliteTier: 3 },
    
        { generalId: 'baibo_gen_209', factionId: 'baibo', cityId: 'city_xinzheng', generalName: '波才', portrait: '/assets/WEI/baibo_gen_209.webp', eliteName: '黄巾征战锐卒', eliteTier: 4 },
        { generalId: 'baibo_gen_211', factionId: 'baibo', cityId: 'city_liyang', generalName: '张宝', portrait: '/assets/WEI/baibo_gen_211.webp', eliteName: '黄巾征战锐卒', eliteTier: 4 },
        { generalId: 'baibo_gen_213', factionId: 'baibo', cityId: 'city_nanyang', generalName: '韩忠', portrait: '/assets/WEI/baibo_gen_213.webp', eliteName: '黄巾征战锐卒', eliteTier: 4 },
        { generalId: 'baibo_shouling', factionId: 'baibo', cityId: 'city_quwo', generalName: '黄巾武将', portrait: '/assets/WEI/baibo_shouling.webp', eliteName: '黄巾卫戍锐卒', eliteTier: 4 },   // 原写「青州黄巾渠帅」
        { generalId: 'bfe_cb_baibo_1', factionId: 'baibo', cityId: 'city_liyang', generalName: '张梁', portrait: '/assets/WEI/bfe_cb_baibo_1.webp', eliteName: '黄巾征战锐卒', eliteTier: 4 },
    ],

    // 周泰（东吴宿卫；原 wuwu_d，吕蒙迁濡须口后改挂莱国据点）

    dixiang: [
        { generalId: 'dixiang_wangmang', cityId: 'city_changan', generalName: '王莽', portrait: '/assets/CENTRAL/dixiang_wangmang.webp', eliteName: '新室禁军', eliteTier: 4 },
        { generalId: 'dixiang_gen_130', factionId: 'dixiang', cityId: 'city_changan', generalName: '廉丹', portrait: '/assets/CENTRAL/dixiang_gen_130.webp', eliteName: '新国征战锐卒', eliteTier: 4 },
        { generalId: 'dixiang_gen_131', factionId: 'dixiang', cityId: 'city_luoyang', generalName: '王邑', portrait: '/assets/CENTRAL/dixiang_gen_131.webp', eliteName: '新室虎牙营', eliteTier: 3 },
        { generalId: 'dixiang_shouling', factionId: 'dixiang', cityId: 'city_nanyang', generalName: '新莽武将', portrait: '/assets/CENTRAL/dixiang_shouling.webp', eliteName: '新国卫戍锐卒', eliteTier: 4 },   // 原写「青徐郡县讨捕军」
    ],

    zhou: [

        { generalId: 'zhou_jifu', cityId: 'city_qishan', generalName: '吉甫', portrait: '/assets/CENTRAL/zhou_jifu.webp' , eliteName: '姬周骑兵', eliteTier: 4 },

        { generalId: 'zhou_jifa', cityId: 'city_qishan', generalName: '姬发', portrait: '/assets/CENTRAL/zhou_jifa.webp' , eliteName: '虎贲三千', eliteTier: 1 },

        { generalId: 'zhou_xizhouwengong', factionId: 'zhou', cityId: 'city_luoyang', generalName: '西周文公', portrait: '/assets/CENTRAL/zhou_xizhouwengong.webp', eliteName: '姬周骑兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 前256年西周国末代国君｜🔴 [2026-11-26] 先秦
        { generalId: 'zhou_dongzhoujun', factionId: 'zhou', cityId: 'city_hulaoguan', generalName: '东周君', portrait: '/assets/CENTRAL/zhou_dongzhoujun.webp', eliteName: '姬周骑兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 前249年东周国末代国君｜🔴 [2026-11-26] 先秦
    ],

    yun: { generalId: 'yun_wuli', cityId: 'city_lushi', generalName: '吾离', portrait: '/assets/HEXI/yun_wuli.webp' , eliteName: '允戎骑兵', eliteTier: 4 },

    han: [
        { generalId: 'bfe_cb_wei_1', factionId: 'han', cityId: 'city_zhiguan', generalName: '公孙喜', portrait: '/assets/WEI/bfe_cb_wei_1.webp', eliteName: '韩国甲士', eliteTier: 4 },
        { generalId: 'han_hanju', factionId: 'han', cityId: 'city_xinzheng', generalName: '韩举', portrait: '/assets/WEI/han_hanju.webp', eliteName: '韩国甲士', eliteTier: 4 },   // 🔴 [2026-12-24 晋级赛补第五将] 韩将，前325年领兵与齐魏交战
        { generalId: 'han_wujiang', factionId: 'han', cityId: 'city_mianchi', generalName: '韩国武将', portrait: '/assets/CENTRAL/han_wujiang.webp', eliteName: '韩国甲士', eliteTier: 4 },
        { generalId: 'han_baoyuan', cityId: 'city_xinzheng', generalName: '暴鸢', portrait: '/assets/CENTRAL/han_baoyuan.webp', eliteName: '韩国劲弩', eliteTier: 4 },
        { generalId: 'han_fengting', factionId: 'han', cityId: 'city_shangdang', generalName: '冯亭', portrait: '/assets/CENTRAL/han_fengting.webp', eliteName: '上党守军', eliteTier: 4 },   // 韩上党郡守：前262 秦取野王、上党道绝，他以郡献赵，引发长平之战（镇守上党）
        { generalId: 'han_xincheng_shoujiang', factionId: 'han', cityId: 'city_luoyang', generalName: '韩国武将', portrait: '/assets/CENTRAL/han_xincheng_shoujiang.webp', eliteName: '上党守军', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前294年伊洛新城守将；原写「韩新城守将」
        { generalId: 'han_nanyang_shoujiang', factionId: 'han', cityId: 'city_xinzheng', generalName: '韩国武将', portrait: '/assets/CENTRAL/han_nanyang_shoujiang.webp', eliteName: '上党守军', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前263年太行南阳守将；原写「韩南阳守将」
        { generalId: 'han_wangan', factionId: 'han', cityId: 'city_xinzheng', generalName: '韩王安', portrait: '/assets/CENTRAL/han_wangan.webp', eliteName: '上党守军', eliteTier: 4 },   // [2026-11-18 编年史补将] 韩国末代国君，前230年国灭被俘
    ],

    bailian: { generalId: 'bailian_wangconger', cityId: 'city_junzhou', generalName: '王聪儿', portrait: '/assets/HUGUANG/bailian_wangconger.webp', eliteName: '白莲义兵', eliteTier: 4 },

    shen: [

        { generalId: 'shen_shenbo', cityId: 'city_nanyang', generalName: '申伯', portrait: '/assets/CENTRAL/shen_shenbo.webp' , eliteName: '申国甲士', eliteTier: 4 },

        // 🔴 [2026-10-20 主人令「放到离他事发地最近的相同建筑风格文化的据点」「所有武将都这么处理，不要擅自添加据点」] 事发地＝宣王南征谢邑封国战 → 最近同风格据点安康

    ],

    // 商鞅：姬姓公孙氏，本名卫鞅/公孙鞅，封于商（商於）后历代通称商鞅

    // 🔴 [2026-10-20 抽查] 郭子仪：唐中央名将（原挂新平藩镇势力）→ 势力=唐国；据点新平（邠州，他镇邠多年）✓；精锐 朔方军 T1

    // ── 北方关隘 2026-06-19 ──

    you: [

        { generalId: 'you_gengyan', factionId: 'donghan', cityId: 'city_juyongguan', generalName: '耿弇', portrait: '/assets/CENTRAL/you_gengyan.webp', eliteName: '幽州突骑', eliteTier: 1 },
        { generalId: 'hejian_gongsunzan', factionId: 'you', cityId: 'city_beijing', generalName: '公孙瓒', portrait: '/assets/WEI/hejian_gongsunzan.webp', eliteName: '白马义从', eliteTier: 2 }, // 文安·河间郡公孙瓒白马义从,
        { generalId: 'bfe3_68', factionId: 'you', cityId: 'city_beijing', generalName: '严纲', portrait: '/assets/WEI/bfe3_68.webp', eliteName: '右北平边塞骑', eliteTier: 4 },


    ],

    // ── 北方区 2026-06-18 ──

    gongsun_d: [
        { generalId: 'gongsun_d_gongsundu', cityId: 'city_liaoyang', generalName: '公孙度', portrait: '/assets/WEI/gongsun_d_gongsundu.webp', eliteName: '襄平骑兵', eliteTier: 4 },
        { generalId: 'gongsun_d_gongsunkang', factionId: 'gongsun_d', cityId: 'city_liaoyang', generalName: '公孙康', portrait: '/assets/JIANGNAN/gongsun_d_gongsunkang.webp', eliteName: '辽东襄平劲旅', eliteTier: 3 },   // 🔴 [2026-12-24 晋级赛补第五将] 建安年间出兵破高句丽
        { generalId: 'gen_yang_hao', factionId: 'ming_d', cityId: 'city_liaoyang', generalName: '杨镐', portrait: '/assets/WEI/gen_yang_hao.webp', eliteName: '明军铁骑', eliteTier: 3 },
        { generalId: 'liao_d_xiaopaiya', factionId: 'liao_d', cityId: 'city_linhuang', generalName: '萧排押', portrait: '/assets/XIANBEI/liao_d_xiaopaiya.webp', eliteName: '皮室军', eliteTier: 4 },
    
        { generalId: 'gongsun_d_gen_277', factionId: 'gongsun_d', cityId: 'city_liaoyang', generalName: '卑衍', portrait: '/assets/WEI/gongsun_d_gen_277.webp', eliteName: '辽东征战锐卒', eliteTier: 4 },
        { generalId: 'gongsun_d_gen_280', factionId: 'gongsun_d', cityId: 'city_liaoyang', generalName: '杨祚', portrait: '/assets/WEI/gongsun_d_gen_280.webp', eliteName: '辽东征战锐卒', eliteTier: 4 },
        { generalId: 'bfe_cb_gongsun_d_1', factionId: 'gongsun_d', cityId: 'city_liaoyang', generalName: '公孙渊', portrait: '/assets/WEI/bfe_cb_gongsun_d_1.webp', eliteName: '辽东征战锐卒', eliteTier: 4 },
    ],

    tuoba: [
        { generalId: 'tuoba_weijingxin', factionId: 'tuoba', cityId: 'city_tancheng', generalName: '韦敬欣', portrait: '/assets/WEI/tuoba_weijingxin.webp', eliteName: '东海戍兵', eliteTier: 4 },   // 🔴 [2026-11-01 补将] 北魏东海太守，以司吾城拒守（《南北朝战争史》：魏东海太守韦敬欣以司吾城…）；东海郡治郯城；文化随据点＝CENTRAL

        { generalId: 'tuoba_tuobagui', cityId: 'city_shengle', generalName: '拓跋珪', portrait: '/assets/WEI/tuoba_tuobagui.webp', eliteName: '代北八部铁骑', eliteTier: 1 },

        { generalId: 'gen_qiu_luan', factionId: 'ming_d', cityId: 'city_datong', generalName: '仇鸾', portrait: '/assets/WEI/gen_qiu_luan.webp', eliteName: '腾骧四卫', eliteTier: 4 },
        { generalId: 'liao_d_handewei', factionId: 'liao_d', cityId: 'city_datong', generalName: '韩德威', portrait: '/assets/XIANBEI/liao_d_handewei.webp', eliteName: '大辽骑兵', eliteTier: 4 },
        { generalId: 'bfe_yangyu', factionId: 'tuoba', cityId: 'city_luoyang', generalName: '杨昱', portrait: '/assets/WEI/bfe_yangyu.webp', eliteName: '荥阳戍卒', eliteTier: 4 },
    
        { generalId: 'tuoba_gen_22', factionId: 'tuoba', cityId: 'city_datong', generalName: '拓跋焘', portrait: '/assets/WEI/tuoba_gen_22.webp', eliteName: '拓跋铁骑', eliteTier: 1 },
        { generalId: 'tuoba_gen_376', factionId: 'tuoba', cityId: 'city_anyang', generalName: '奚斤', portrait: '/assets/WEI/tuoba_gen_376.webp', eliteName: '魏军羽林', eliteTier: 2 },
        { generalId: 'tuoba_gen_380', factionId: 'tuoba', cityId: 'city_changan', generalName: '安颉', portrait: '/assets/WEI/tuoba_gen_380.webp', eliteName: '河洛铁骑', eliteTier: 2 },
        { generalId: 'tuoba_gen_383', factionId: 'tuoba', cityId: 'city_datong', generalName: '古弼', portrait: '/assets/WEI/tuoba_gen_383.webp', eliteName: '拓跋中军精骑', eliteTier: 3 },
        { generalId: 'tuoba_gen_386', factionId: 'tuoba', cityId: 'city_wuwei', generalName: '拓跋洁', portrait: '/assets/WEI/tuoba_gen_386.webp', eliteName: '拓跋征战锐卒', eliteTier: 4 },
        { generalId: 'tuoba_gen_389', factionId: 'tuoba', cityId: 'city_changan', generalName: '拓跋纥', portrait: '/assets/WEI/tuoba_gen_389.webp', eliteName: '拓跋征战锐卒', eliteTier: 4 },
        { generalId: 'tuoba_gen_403', factionId: 'tuoba', cityId: 'city_luoyang', generalName: '奚康生', portrait: '/assets/WEI/tuoba_gen_403.webp', eliteName: '拓跋中军精骑', eliteTier: 3 },
        { generalId: 'tuoba_gen_406', factionId: 'tuoba', cityId: 'city_pengcheng', generalName: '卢昶', portrait: '/assets/WEI/tuoba_gen_406.webp', eliteName: '拓跋征战锐卒', eliteTier: 4 },
        { generalId: 'tuoba_gen_407', factionId: 'tuoba', cityId: 'city_luoyang', generalName: '崔亮', portrait: '/assets/WEI/tuoba_gen_407.webp', eliteName: '拓跋征战锐卒', eliteTier: 4 },
        { generalId: 'tuoba_gen_410', factionId: 'tuoba', cityId: 'city_shengle', generalName: '崔暹', portrait: '/assets/WEI/tuoba_gen_410.webp', eliteName: '拓跋征战锐卒', eliteTier: 4 },
        { generalId: 'tuoba_gen_411', factionId: 'tuoba', cityId: 'city_zhongshan', generalName: '元融', portrait: '/assets/WEI/tuoba_gen_411.webp', eliteName: '拓跋征战锐卒', eliteTier: 4 },
        { generalId: 'tuoba_gen_412', factionId: 'tuoba', cityId: 'city_luoyang', generalName: '元昭', portrait: '/assets/WEI/tuoba_gen_412.webp', eliteName: '拓跋征战锐卒', eliteTier: 4 },
        { generalId: 'tuoba_gen_413', factionId: 'tuoba', cityId: 'city_longcheng', generalName: '侯莫陈悦', portrait: '/assets/WEI/tuoba_gen_413.webp', eliteName: '拓跋征战锐卒', eliteTier: 4 },
        { generalId: 'bfe_cb_tuoba_1', factionId: 'tuoba', cityId: 'city_zhaoge', generalName: '叔孙建', portrait: '/assets/WEI/bfe_cb_tuoba_1.webp', eliteName: '北魏南征骑', eliteTier: 2 },
        { generalId: 'yunzhong_tuobaliwei', factionId: 'tuoba', cityId: 'city_shengle', generalName: '拓跋力微', portrait: '/assets/XIANBEI/yunzhong_tuobaliwei.webp', eliteName: '拓跋魏骑手', eliteTier: 4 },
        { generalId: 'donghu_tuiyin', factionId: 'tuoba', cityId: 'city_bayanwula', generalName: '推寅', portrait: '/assets/XIANBEI/donghu_tuiyin.webp', eliteName: '拓跋魏骑手', eliteTier: 4 },
    ],

    gaoqi_d: [

        { generalId: 'gaoqi_d_gaohuan', cityId: 'city_taiyuan', generalName: '高欢', portrait: '/assets/WEI/gaoqi_d_gaohuan.webp', eliteName: '怀朔六镇铁骑', eliteTier: 1 },

        // 🔴 [2026-10-20 经典战规则] 萧轨＝北齐将、556 白下之战主帅（被陈霸先击败被俘）→ 蓨城·北齐；普将；立绘留空

        { generalId: 'gaoqi_d_xiaogui', cityId: 'city_anyang', generalName: '萧轨', portrait: '/assets/WEI/gaoqi_d_xiaogui.webp', eliteName: '高齐骑兵', eliteTier: 4 },

        { generalId: 'jiyuan_huluguang', factionId: 'gaoqi_d', cityId: 'city_taiyuan', generalName: '斛律光', portrait: '/assets/WEI/jiyuan_huluguang.webp', eliteName: '百保鲜卑', eliteTier: 2 },

    
        { generalId: 'gaoqi_d_gen_414', factionId: 'gaoqi_d', cityId: 'city_anyang', generalName: '窦泰', portrait: '/assets/WEI/gaoqi_d_gen_414.webp', eliteName: '高齐征战锐卒', eliteTier: 4 },
        { generalId: 'gaoqi_d_gen_415', factionId: 'gaoqi_d', cityId: 'city_anyang', generalName: '慕容绍宗', portrait: '/assets/WEI/gaoqi_d_gen_415.webp', eliteName: '高齐百保骑', eliteTier: 1 },
        { generalId: 'gaoqi_d_gen_424', factionId: 'gaoqi_d', cityId: 'city_taiyuan', generalName: '高纬', portrait: '/assets/WEI/gaoqi_d_gen_424.webp', eliteName: '高齐征战锐卒', eliteTier: 4 },
        { generalId: 'gaoqi_d_gen_425', factionId: 'gaoqi_d', cityId: 'city_anyang', generalName: '高延宗', portrait: '/assets/WEI/gaoqi_d_gen_425.webp', eliteName: '高齐中军精骑', eliteTier: 3 },
        { generalId: 'gaoqi_d_shouling', factionId: 'gaoqi_d', cityId: 'city_jingzhou2', generalName: '高齐武将', portrait: '/assets/WEI/gaoqi_d_shouling.webp', eliteName: '高齐卫戍锐卒', eliteTier: 4 },   // 原写「广陵北齐牙城守将」
    ],

    erzhu: [

        { generalId: 'erzhu_erzhurong', cityId: 'city_xiurongchuan', generalName: '尔朱荣', portrait: '/assets/WEI/erzhu_erzhurong.webp', eliteName: '秀容契胡', eliteTier: 0 },   // 精锐改名（2026-11-07）：原「尔朱荣契胡亲军」8 字超长且带人名（播报会念成「尔朱荣亲率尔朱荣契胡亲军」）；尔朱荣据秀容川（即本据点）、部众为契胡，故取「秀容契胡」

        // 🔴 [2026-10-20 经典战规则] 尔朱兆＝尔朱氏首领（532 韩陵山之战败于高欢）→ 秀容川·尔朱；普将；立绘留空

        { generalId: 'erzhu_erzhuzhao', cityId: 'city_xiurongchuan', generalName: '尔朱兆', portrait: '/assets/WEI/erzhu_erzhuzhao.webp', eliteName: '尔朱骑兵', eliteTier: 4 },

    ],

    yan: [
        { generalId: 'yan_wujiang', factionId: 'yan', cityId: 'city_beijing', generalName: '燕国武将', portrait: '/assets/WEI/yan_wujiang.webp', eliteName: '燕国锐士', eliteTier: 4 },
        { generalId: 'yan_leyi', cityId: 'city_beijing', generalName: '乐毅', portrait: '/assets/WEI/yan_leyi.webp', eliteName: '昌国下齐锐师', eliteTier: 1 },
        { generalId: 'bfe_qijie', factionId: 'yan', cityId: 'city_fanyang', generalName: '骑劫', portrait: '/assets/WEI/bfe_qijie.webp', eliteName: '燕国锐士', eliteTier: 4 },
        { generalId: 'bfe_lifu', factionId: 'yan', cityId: 'city_fanyang', generalName: '栗腹', portrait: '/assets/WEI/bfe_lifu.webp', eliteName: '燕甲锐士', eliteTier: 4 },
        { generalId: 'yan_taizidan', factionId: 'yan', cityId: 'city_beijing', generalName: '燕太子丹', portrait: '/assets/WEI/yan_taizidan.webp', eliteName: '燕甲锐士', eliteTier: 4 },   // [2026-11-18 编年史补将] 前226年易水抗秦败走衍水
        { generalId: 'yan_wangxi', factionId: 'yan', cityId: 'city_liaoyang', generalName: '燕王喜', portrait: '/assets/WEI/yan_wangxi.webp', eliteName: '燕甲锐士', eliteTier: 4 },   // [2026-11-18 编年史补将] 燕国末代国君，前222年襄平被俘
    ],

    zhao: [
        { generalId: 'bfe_dou_jiande', cityId: 'city_handan', generalName: '窦建德', portrait: '/assets/WEI/bfe_dou_jiande.webp', factionId: 'douxia', eliteName: '乐寿山东义军', eliteTier: 3 },   // 🔴 [2026-10-25] 补精锐：夏军为河北州郡戍兵（T4 存在之兵）
        { generalId: 'handong_liuheita', factionId: 'handong', cityId: 'city_handan', generalName: '刘黑闼', portrait: '/assets/WEI/handong_liuheita.webp', eliteName: '汉东守备', eliteTier: 4 },   // 2026-10-25 按史补：汉东王，622 洺水败于李世民，623 被俘杀

        { generalId: 'zhao_lianpo', cityId: 'city_handan', generalName: '廉颇', portrait: '/assets/WEI/zhao_lianpo.webp', eliteName: '赵边骑', eliteTier: 2 },

        // 🔴 [2026-10-20 经典战规则] 葛荣＝六镇起义河北首领（528 滏口被尔朱荣所擒），称齐帝；据点邯郸（河北）；军团＝盗贼团伙（三级）；立绘留空

        { generalId: 'lingqiu_zhaowuling', factionId: 'zhao', cityId: 'city_handan', generalName: '赵雍', portrait: '/assets/WEI/lingqiu_zhaowuling.webp', eliteName: '赵边骑', eliteTier: 2 },

        { generalId: 'wuzhou_limu', factionId: 'zhao', cityId: 'city_wuzhousai', generalName: '李牧', portrait: '/assets/CENTRAL/wuzhou_limu.webp', eliteName: '百金之士', eliteTier: 1 },

        { generalId: 'liguo_zhaoshe', factionId: 'zhao', cityId: 'city_handan', generalName: '赵奢', portrait: '/assets/WEI/liguo_zhaoshe.webp', eliteName: '赵边骑', eliteTier: 2 },

        { generalId: 'zhanger', factionId: 'zhao', cityId: 'city_liyang', generalName: '张耳', portrait: '/assets/WEI/zhanger.webp', eliteName: '丛台绝剑', eliteTier: 2 },   // 🔴 [2026-10-25 新增] 前207 守巨鹿数月（项羽救赵解围）；赵相→常山王；普将；据点巨鹿 WEI 文化
        { generalId: 'zhao_zhaokuo', factionId: 'zhao', cityId: 'city_handan', generalName: '赵括', portrait: '/assets/WEI/zhao_zhaokuo.webp', eliteName: '赵军锐士', eliteTier: 4 },   // 🔴 [2026-11-11 按史补将] 长平之战赵军主将，代廉颇出战，为白起所围，中箭而死（《史记·白起王翦列传》）；经典战当场敌将，普将，立绘留空
        { generalId: 'zhao_zhaosheng', factionId: 'zhao', cityId: 'city_handan', generalName: '赵胜', portrait: '/assets/WEI/zhao_zhaosheng.webp', eliteName: '赵军锐士', eliteTier: 4 },   // 平原君赵胜，前258—前257邯郸守城，率敢死士与魏楚援军夹击秦军（02第5389—5394行）
        { generalId: 'zhao_jiayan', factionId: 'zhao', cityId: 'city_handan', generalName: '贾偃', portrait: '/assets/WEI/zhao_jiayan.webp', eliteName: '赵军锐士', eliteTier: 4 },   // [2026-11-18 编年史补将] 赵将，前273年华阳之战败于白起沉卒河中
        { generalId: 'zhao_taiyuan_shoujiang', factionId: 'zhao', cityId: 'city_taiyuan', generalName: '赵国武将', portrait: '/assets/WEI/zhao_taiyuan_shoujiang.webp', eliteName: '赵军锐士', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前248年蒙骜攻赵晋阳守将；原写「赵太原守将」
        { generalId: 'zhao_zhangshui_shoujiang', factionId: 'zhao', cityId: 'city_anyang', generalName: '赵国武将', portrait: '/assets/WEI/zhao_zhangshui_shoujiang.webp', eliteName: '赵军锐士', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前236年邺与阏与守将；原写「赵漳水守将」
        { generalId: 'zhao_huzhe', factionId: 'zhao', cityId: 'city_handan', generalName: '扈辄', portrait: '/assets/WEI/zhao_huzhe.webp', eliteName: '赵军锐士', eliteTier: 4 },   // [2026-11-18 编年史补将/经典战转正] 赵将，前234年平阳之战败死于桓齮
        { generalId: 'zhao_zhaocong', factionId: 'zhao', cityId: 'city_handan', generalName: '赵葱', portrait: '/assets/WEI/zhao_zhaocong.webp', eliteName: '赵军锐士', eliteTier: 4 },   // [2026-11-18 编年史补将/经典战转正] 赵代李牧为主将，前228年战死
        { generalId: 'zhao_shi_kongqing', factionId: 'zhao', cityId: 'city_linqiu', generalName: '孔青', portrait: '/assets/WEI/zhao_shi_kongqing.webp', eliteName: '赵军锐士', eliteTier: 4 },
        { generalId: 'zhao_shi_zhaoxiangzi', factionId: 'zhao', cityId: 'city_taiyuan', generalName: '赵襄子', portrait: '/assets/WEI/zhao_shi_zhaoxiangzi.webp', eliteName: '晋阳守军', eliteTier: 2 },
    ],

    yang_aner: [
        // 🔴 [2026-11-09 主人令「哪些势力不是历史上公认的政权或者民族，或者没有武将名字，就删除」] 杨安＝杨安儿（红袄军首领，1214 称帝改元天顺，据登州），早先误判成 4 世纪仇池人挪走，改回
        { generalId: 'yang_aner_yangan', factionId: 'yang_aner', cityId: 'city_dengzhou', generalName: '杨安', portrait: '/assets/CENTRAL/yang_aner_yangan.webp', eliteName: '天顺骑兵', eliteTier: 4 },
    ],

    wuling: [

        { generalId: 'wuling_xiangdancheng', cityId: 'city_chenzhou2', generalName: '相单程', portrait: '/assets/HUGUANG/wuling_xiangdancheng.webp', eliteName: '五溪竹弩蛮卫', eliteTier: 3 },
        { generalId: 'wuxi_shamoke', factionId: 'wuling', cityId: 'city_bamian', generalName: '沙摩柯', portrait: '/assets/HUGUANG/wuxi_shamoke.webp', eliteName: '五溪锐卒', eliteTier: 4 },

    ],

// ── 江南区 2026-06-18 ──

    fangla: { generalId: 'fangla_fangla', cityId: 'city_qingxi', generalName: '方腊', portrait: '/assets/JIANGNAN/fangla_fangla.webp', eliteName: '帮源洞圣公卫', eliteTier: 4 },

    ouyue: { generalId: 'ouyue_zouyao', cityId: 'city_wenzhou', generalName: '驺摇', portrait: '/assets/JIANGNAN/ouyue_zouyao.webp', eliteName: '永嘉东瓯矛兵', eliteTier: 4 },

    sunwu_d: [
        { generalId: 'jiujiang_zhouyu', factionId: 'sunwu_d', cityId: 'city_chaisang', generalName: '周瑜', portrait: '/assets/JIANGNAN/jiujiang_zhouyu.webp', eliteName: '江东艨艟水师', eliteTier: 1 },
        { generalId: 'wuwu_d_lvmeng', factionId: 'sunwu_d', cityId: 'city_jingkou', generalName: '吕蒙', portrait: '/assets/JIANGNAN/wuwu_d_lvmeng.webp', eliteName: '白衣渡江锐师', eliteTier: 2 },
        { generalId: 'shanyue_sunce', factionId: 'sunwu_d', cityId: 'city_kuaiji', generalName: '孙策', portrait: '/assets/JIANGNAN/shanyue_sunce.webp', eliteName: '丹阳兵', eliteTier: 1 },
        { generalId: 'chu_sunfu', factionId: 'sunwu_d', cityId: 'city_luling', generalName: '孙辅', portrait: '/assets/JIANGNAN/chu_sunfu.webp', eliteName: '庐陵平南部曲', eliteTier: 4 },   // 🔴 [2026-11-01 补将] 据点=庐陵（空据点补将）；文化随据点＝JIANGNAN；史据见 docs
        { generalId: 'wu_taohuang', factionId: 'sunwu_d', cityId: 'city_cangwu', generalName: '陶璜', portrait: '/assets/JIANGNAN/wu_taohuang.webp', eliteName: '交州劲卒', eliteTier: 4 },   // 🔴 [2026-11-01 补将] 苍梧太守、后交州牧（《晋朝战争史》：苍梧太守丹阳陶璜等自荆州道逾岭以入交广）；文化随据点＝JIANGNAN

        { generalId: 'sunwu_d_sunquan', factionId: 'sunwu_d', cityId: 'city_wuchang', generalName: '孙权', portrait: '/assets/JIANGNAN/sunwu_d_sunquan.webp', eliteName: '解烦兵', eliteTier: 4 },

        // 🔴 [2026-10-20 经典战规则] 陈友谅＝陈汉皇帝（1363 鄱阳湖战死，此前围洪都）→ 武昌（JIANGNAN）；天完起义余部，按动乱番号铁律挂盗贼团伙；立绘留空

        { generalId: 'gen_chen_youliang', cityId: 'city_wuchang', generalName: '陈友谅', portrait: '/assets/HUGUANG/gen_chen_youliang.webp', factionId: 'xushouhui', eliteName: '天完混江水师', eliteTier: 2 },   // 🔴 [2026-10-28 按史明示] 陈友谅＝徐寿辉（天完）部将夺位、国号汉——前后相承、彼此不打，按 AGENTS「并成一家」（同例：北汉并进后汉）故挂「天完」势力（库内无独立陈汉，属并入设计非漏建）

        { generalId: 'zhongxiang_ganning', cityId: 'city_yiling', generalName: '甘宁', portrait: '/assets/JIANGNAN/zhongxiang_ganning.webp', factionId: 'sunwu_d', eliteName: '锦帆贼', eliteTier: 2 },   // 按史：甘宁以百骑夜劫曹营、皖城先登，具明确战术高光，依 v3 定 T2（《三国志·吴书·甘宁传》）。
        { generalId: 'yidou_luxun', factionId: 'sunwu_d', cityId: 'city_yiling', generalName: '陆逊', portrait: '/assets/JIANGNAN/yidou_luxun.webp', eliteName: '江东艨艟水师', eliteTier: 1 },
        { generalId: 'yidou_qixin', factionId: 'chen', cityId: 'city_yiling', generalName: '戚昕', portrait: '/assets/JIANGNAN/yidou_qixin.webp' , eliteName: '南陈水师', eliteTier: 4 },   // 🔴 戚昕是南陈狼尾滩水军守将（原配「夷陵奇兵」是三国陆逊的）



        { generalId: 'yue_d_lusu', factionId: 'sunwu_d', cityId: 'city_baling', generalName: '鲁肃', portrait: '/assets/JIANGNAN/yue_d_lusu.webp', eliteName: '解烦兵', eliteTier: 4 },

        { generalId: 'jinling_tandaoji', factionId: 'liusong', cityId: 'city_chaisang', generalName: '檀道济', portrait: '/assets/JIANGNAN/jinling_tandaoji.webp', eliteName: '京口北伐锐师', eliteTier: 2 },
    
        { generalId: 'sunwu_d_gen_243', factionId: 'sunwu_d', cityId: 'city_gusu', generalName: '凌统', portrait: '/assets/JIANGNAN/sunwu_d_gen_243.webp', eliteName: '孙吴征战锐卒', eliteTier: 4 },
        { generalId: 'sunwu_d_gen_244', factionId: 'sunwu_d', cityId: 'city_chaisang', generalName: '程普', portrait: '/assets/JIANGNAN/sunwu_d_gen_244.webp', eliteName: '孙吴中军精骑', eliteTier: 3 },
        { generalId: 'sunwu_d_gen_256', factionId: 'sunwu_d', cityId: 'city_ying', generalName: '朱然', portrait: '/assets/JIANGNAN/sunwu_d_gen_256.webp', eliteName: '江东宿卫', eliteTier: 2 },
        { generalId: 'sunwu_d_gen_257', factionId: 'sunwu_d', cityId: 'city_ying', generalName: '潘璋', portrait: '/assets/JIANGNAN/sunwu_d_gen_257.webp', eliteName: '孙吴征战锐卒', eliteTier: 4 },
        { generalId: 'sunwu_d_gen_258', factionId: 'sunwu_d', cityId: 'city_nanjing', generalName: '徐盛', portrait: '/assets/JIANGNAN/sunwu_d_gen_258.webp', eliteName: '孙吴征战锐卒', eliteTier: 4 },
        { generalId: 'sunwu_d_gen_263', factionId: 'sunwu_d', cityId: 'city_wuchang', generalName: '诸葛瑾', portrait: '/assets/JIANGNAN/sunwu_d_gen_263.webp', eliteName: '孙吴征战锐卒', eliteTier: 4 },
        { generalId: 'sunwu_d_gen_265', factionId: 'sunwu_d', cityId: 'city_nanjing', generalName: '吕范', portrait: '/assets/JIANGNAN/sunwu_d_gen_265.webp', eliteName: '孙吴征战锐卒', eliteTier: 4 },
        { generalId: 'sunwu_d_gen_270', factionId: 'sunwu_d', cityId: 'city_wuchang', generalName: '全琮', portrait: '/assets/JIANGNAN/sunwu_d_gen_270.webp', eliteName: '孙吴征战锐卒', eliteTier: 4 },
        { generalId: 'sunwu_d_gen_281', factionId: 'sunwu_d', cityId: 'city_wuchang', generalName: '步骘', portrait: '/assets/JIANGNAN/sunwu_d_gen_281.webp', eliteName: '孙吴征战锐卒', eliteTier: 4 },
        { generalId: 'sunwu_d_gen_317', factionId: 'sunwu_d', cityId: 'city_nanjing', generalName: '孙皓', portrait: '/assets/JIANGNAN/sunwu_d_gen_317.webp', eliteName: '孙吴征战锐卒', eliteTier: 4 },
        { generalId: 'sunwu_d_gen_318', factionId: 'sunwu_d', cityId: 'city_nanjing', generalName: '张悌', portrait: '/assets/JIANGNAN/sunwu_d_gen_318.webp', eliteName: '孙吴征战锐卒', eliteTier: 4 },
        { generalId: 'sunwu_d_gen_319', factionId: 'sunwu_d', cityId: 'city_nanjing', generalName: '沈莹', portrait: '/assets/JIANGNAN/sunwu_d_gen_319.webp', eliteName: '孙吴镇军丙营', eliteTier: 4 },
        { generalId: 'bfe_cb_sunwu_d_1', factionId: 'sunwu_d', cityId: 'city_jiuzi', generalName: '朱桓', portrait: '/assets/JIANGNAN/bfe_cb_sunwu_d_1.webp', eliteName: '东吴锐骑', eliteTier: 2 },
        { generalId: 'sunwu_d_lukang', factionId: 'sunwu_d', cityId: 'city_yiling', generalName: '陆抗', portrait: '/assets/JIANGNAN/sunwu_d_lukang.webp', eliteName: '乐乡都督军', eliteTier: 2 },   // [2026-12-29 主人令补全武庙七十二将] 《三国志·陆抗传》凤皇元年西陵督步阐叛降晋，抗筑严围，内以围阐、外以御寇，破晋将杨肇，克西陵；立绘待主人画
    ],

    yue: [
        { generalId: 'yue_wuqiang', factionId: 'yue', cityId: 'city_gusu', generalName: '无强', portrait: '/assets/JIANGNAN/yue_wuqiang.webp', eliteName: '越国甲士', eliteTier: 4 },
        { generalId: 'yue_goujian', cityId: 'city_kuaiji', generalName: '勾践', portrait: '/assets/JIANGNAN/yue_goujian.webp' , eliteName: '越王君子营', eliteTier: 1 },
        { generalId: 'yue_fanli', factionId: 'yue', cityId: 'city_kuaiji', generalName: '范蠡', portrait: '/assets/JIANGNAN/yue_fanli.webp', eliteName: '越国习流水师', eliteTier: 3 },   // [2026-12-29 主人令补全武庙七十二将] 《国语·吴语》「命范蠡、舌庸率师沿海溯淮以绝吴路」；《史记·越王勾践世家》发习流二千、称上将军；与舌庸同领，战果归属不明，从普将；立绘待主人画
    ],

    xushouhui: { generalId: 'xushouhui_zhaopusheng', cityId: 'city_qichun', generalName: '赵普胜', portrait: '/assets/HUGUANG/xushouhui_zhaopusheng.webp', eliteName: '天完红巾', eliteTier: 4 },

    sui: [

        { generalId: 'sui_yangjian', cityId: 'city_suizhou', generalName: '杨坚', portrait: '/assets/CENTRAL/sui_yangjian.webp', eliteName: '大兴十二卫兵', eliteTier: 4 },

        { generalId: 'pinghai_laihuer', factionId: 'sui', cityId: 'city_piaoyujin', generalName: '来护儿', portrait: '/assets/JIANGNAN/pinghai_laihuer.webp', eliteName: '大隋平海水师', eliteTier: 2 },

        { generalId: 'hongnong_jun_yangsu', factionId: 'sui', cityId: 'city_changan', generalName: '杨素', portrait: '/assets/CENTRAL/hongnong_jun_yangsu.webp', eliteName: '大隋龙骧铁骑', eliteTier: 1 },

        { generalId: 'huo_songlaosheng', factionId: 'sui', cityId: 'city_lingshiguan', generalName: '宋老生', portrait: '/assets/CENTRAL/huo_songlaosheng.webp', eliteName: '隋朝骁骑', eliteTier: 4 },

    
        { generalId: 'sui_gen_429', factionId: 'sui', cityId: 'city_yangzhou', generalName: '贺若弼', portrait: '/assets/CENTRAL/sui_gen_429.webp', eliteName: '京口水师', eliteTier: 1 },
        { generalId: 'sui_gen_430', factionId: 'sui', cityId: 'city_yangzhou', generalName: '韩擒虎', portrait: '/assets/JIANGNAN/sui_gen_430.webp', eliteName: '采石精骑', eliteTier: 1 },
        { generalId: 'sui_gen_433', factionId: 'sui', cityId: 'city_shengle', generalName: '史万岁', portrait: '/assets/CENTRAL/sui_gen_433.webp', eliteName: '隋北征铁骑', eliteTier: 1 },
        { generalId: 'sui_gen_435', factionId: 'sui', cityId: 'city_fanyang', generalName: '杨广', portrait: '/assets/CENTRAL/sui_gen_435.webp', eliteName: '隋国征战锐卒', eliteTier: 4 },
        { generalId: 'sui_gen_440', factionId: 'sui', cityId: 'city_luoyang', generalName: '刘长恭', portrait: '/assets/CENTRAL/sui_gen_440.webp', eliteName: '隋国征战锐卒', eliteTier: 4 },
    ],

    zhangshicheng: { generalId: 'zhangshicheng_zhangshicheng', cityId: 'city_yangzhou', generalName: '张士诚', portrait: '/assets/JIANGNAN/zhangshicheng_zhangshicheng.webp', eliteName: '张吴亲卫', eliteTier: 3 },

    xu_guo: [
        { generalId: 'xu_guo_zhangyu', factionId: 'xu_guo', cityId: 'city_sizhou', generalName: '章禹', portrait: '/assets/CENTRAL/xu_guo_zhangyu.webp', eliteName: '徐国甲士', eliteTier: 4 },   // [2026-12-14 事件武将] 战争事件目录 1–13 号：前512 吴灭徐之战徐君
    ],

    wu: [
        { generalId: 'wu_xucheng', factionId: 'wu', cityId: 'city_gusu', generalName: '徐承', portrait: '/assets/JIANGNAN/wu_xucheng.webp', eliteName: '姑苏楼船水师', eliteTier: 2 },   // 春秋补录
        { generalId: 'wu_fugai', factionId: 'wu', cityId: 'city_shouxian', generalName: '夫概', portrait: '/assets/JIANGNAN/wu_fugai.webp', eliteName: '吴国甲士', eliteTier: 4 },   // 春秋补录
        { generalId: 'wu_wuwangliao', factionId: 'wu', cityId: 'city_qingliuguan', generalName: '吴王僚', portrait: '/assets/JIANGNAN/wu_wuwangliao.webp', eliteName: '吴王中军', eliteTier: 4 },   // [2026-12-14 事件武将] 战争事件目录 1–13 号：前519 鸡父之战吴主将
        { generalId: 'bfe_cb_wu_1', factionId: 'wu', cityId: 'city_jiuzi', generalName: '阖闾', portrait: '/assets/CENTRAL/bfe_cb_wu_1.webp', eliteName: '吴国锐士', eliteTier: 1 },   // [2026-12-14 事件武将] 战争事件目录 1–13 号：长岸、吴灭徐、柏举、清发水、槜李吴主将
        { generalId: 'wu_taiziyou', factionId: 'wu', cityId: 'city_gusu', generalName: '太子友', portrait: '/assets/JIANGNAN/wu_taiziyou.webp', eliteName: '吴国甲士', eliteTier: 4 },   // 前482年留守吴都，沿用吴国甲士
        { generalId: 'wu_wujiang', factionId: 'wu', cityId: 'city_gusu', generalName: '吴国武将', portrait: '/assets/JIANGNAN/wu_wujiang.webp', eliteName: '吴国甲士', eliteTier: 4 },   // [2026-12-14 事件武将] 战争事件目录 1–13 号：吴国无名主将通用（舒鸠、鹊岸、房钟）
        { generalId: 'qing_shi_qingfeng', factionId: 'wu', cityId: 'city_yangzhou', generalName: '庆封', portrait: '/assets/JIANGNAN/qing_shi_qingfeng.webp', eliteName: '齐国甲士', eliteTier: 4 },   // [2026-12-14 事件武将] 战争事件目录 1–13 号：前538 朱方之战守将（齐亡臣，吴封朱方）

        { generalId: 'wu_sunwu', cityId: 'city_gusu', generalName: '孙武', portrait: '/assets/JIANGNAN/wu_sunwu.webp' , eliteName: '吴国锐士', eliteTier: 1 },

        // 🔴 [2026-10-20 经典战规则] 夫差＝前478 笠泽之战吴方君主（孙武前478已隐退，不能当敌将）；立绘留空走回落

        { generalId: 'wu_fuchai', factionId: 'wu', cityId: 'city_gusu', generalName: '夫差', portrait: '/assets/JIANGNAN/wu_fuchai.webp' , eliteName: '姑苏楼船水师', eliteTier: 2 },

        // 2026-10-20 主人令：名将双身份（据点武将＋剧本敌将）

        // 名将双身份：刘繇（据点武将＋剧本敌将）

    ],

    huangwang: { generalId: 'huangwang_huangchao', cityId: 'city_changan', generalName: '黄巢', portrait: '/assets/CENTRAL/huangwang_huangchao.webp', eliteName: '冲天锐军', eliteTier: 3 },


    linshihong: { generalId: 'linshihong_linshihong', cityId: 'city_raozhou', generalName: '林士弘', portrait: '/assets/JIANGNAN/linshihong_linshihong.webp', eliteName: '鄱阳干越义兵', eliteTier: 4 },

    // ting 已迁 wenzhou，王潮（闽国）归福建系

    shuntian: { generalId: 'shuntian_linshuangwen', cityId: 'city_changhua_tw', generalName: '林爽文', portrait: '/assets/JIANGNAN/shuntian_linshuangwen.webp', eliteName: '彰化顺天义兵', eliteTier: 4 },

    she_ethnic: { generalId: 'she_ethnic_leiwanxing', cityId: 'city_zhangzhou', generalName: '雷万兴', portrait: '/assets/JIANGNAN/she_ethnic_leiwanxing.webp', eliteName: '敕木山畲弩手', eliteTier: 4 },

    kong_d: [
        { generalId: 'kong_d_caogui', cityId: 'city_qufu', generalName: '曹刿', portrait: '/assets/CENTRAL/kong_d_caogui.webp' , eliteName: '长勺鲁军甲士', eliteTier: 2 },
        { generalId: 'kong_d_ranqiu', factionId: 'kong_d', cityId: 'city_qufu', generalName: '冉求', portrait: '/assets/CENTRAL/kong_d_ranqiu.webp', eliteName: '武城徒卒', eliteTier: 3 },   // 🔴 [2026-12-27 主人令「没有添加的武将，请添加」] 前484年郊之战，帅左师以矛冲阵，齐军夜遁，敌帅国书｜《左传·哀公十一年》「冉有用矛於齊師，故能入其軍」
    ],

    cen_d: [
        { generalId: 'cen_d_cenmeng', cityId: 'city_tianyang', generalName: '岑猛', portrait: '/assets/HUGUANG/cen_d_cenmeng.webp', eliteName: '田州岑氏狼卒', eliteTier: 4 },
        { generalId: 'cen_d_cenyunhan', factionId: 'cen_d', cityId: 'city_cen', generalName: '岑云汉', portrait: '/assets/HUGUANG/cen_d_cenyunhan.webp', eliteName: '泗城凌云盾兵', eliteTier: 4 },   // 泗城州岑氏土司（治所凌云），世守右江（镇守）

        { generalId: 'zhuang_d_washifuren', factionId: 'cen_d', cityId: 'city_tianyang', generalName: '瓦氏', portrait: '/assets/HUGUANG/zhuang_d_washifuren.webp', eliteName: '壮族锐士', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 zhuang_d 块
    ],

    panyao: { generalId: 'panyao_pandaxiao', cityId: 'city_hezhou', generalName: '盘大孝', portrait: '/assets/HUGUANG/panyao_pandaxiao.webp', eliteName: '盘瑶劲卒', eliteTier: 4 },

    golog: { generalId: 'golog_wandezhaxi', cityId: 'city_niubiziliang', generalName: '完德扎西', portrait: '/assets/TIBET/golog_wandezhaxi.webp', eliteName: '果洛骑兵', eliteTier: 4 },

    buriat: { generalId: 'buriat_tumenjiergale', cityId: 'city_chita', generalName: '吉尔嘎勒', portrait: '/assets/MONGOL/buriat_tumenjiergale.webp', eliteName: '布里骑手', eliteTier: 4 },

    oirat_ming: [

        { generalId: 'wala_yexian', cityId: 'city_wubusabo', generalName: '也先', portrait: '/assets/MONGOL/wala_yexian.webp', eliteName: '卫拉特铁骑', eliteTier: 1 },
        { generalId: 'oirat_ming_boyan', factionId: 'oirat_ming', cityId: 'city_wubusabo', generalName: '伯颜帖木儿', portrait: '/assets/MONGOL/oirat_ming_boyan.webp', eliteName: '卫拉特骑兵', eliteTier: 3 },   // 🔴 [2026-12-24 晋级赛补第五将] 也先之弟，1449年从征

        // 🔴 [2026-11-08 主人令「可以建立武将。建马哈木」] 瓦剌（卫拉特）绰罗斯部首领、明封顺宁王；
        //    据点＝科布多（瓦剌本部，MONGOL 漠北草原文化，与也先／噶尔丹同一条文化链）；
        //    精锐＝「瓦剌骑兵」T1 与也先共用（同族同部，档位 1–2 人合规）；立绘留空，走势力／文化池回落。
        //    定级＝普将（四闸：亲统✓、格局✓、对阵有名✓，但「史载实胜」只破阿鲁台一路且记载不一，存疑列普将）。
        { generalId: 'wala_mahamu', cityId: 'city_wubusabo', generalName: '马哈木', portrait: '/assets/MONGOL/wala_mahamu.webp', eliteName: '绰罗斯重甲骑', eliteTier: 3 },

        { generalId: 'gen_furdan', factionId: 'manzhou_d', cityId: 'city_kobdo', generalName: '傅尔丹', portrait: '/assets/NORTHEAST/gen_furdan.webp', eliteName: '八旗骁骑', eliteTier: 3 },

        { generalId: 'choros_tuohuan', factionId: 'oirat_ming', cityId: 'city_wubusabo', generalName: '脱欢', portrait: '/assets/MONGOL/choros_tuohuan.webp', eliteName: '卫拉特骑兵', eliteTier: 3 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 choros 块
    
        { generalId: 'oirat_ming_gen_686', factionId: 'oirat_ming', cityId: 'city_wubusabo', generalName: '克舍', portrait: '/assets/MONGOL/oirat_ming_gen_686.webp', eliteName: '卫拉征战锐卒', eliteTier: 4 },
    ],

    yizhi: { generalId: 'yizhi_beigou', cityId: 'city_yuanzhishi', generalName: '难升米', portrait: '/assets/JAPAN/yizhi_beigou.webp', eliteName: '邪马台弓兵', eliteTier: 4 },

    shanshan: [
        { generalId: 'shanshan_weituqi', cityId: 'city_loulan', generalName: '尉屠耆', portrait: '/assets/WESTERN/shanshan_weituqi.webp', eliteName: '鄯善游骑', eliteTier: 4 },
        { generalId: 'cheshihou_angui', factionId: 'shanshan', cityId: 'city_loulan', generalName: '安归', portrait: '/assets/WESTERN/cheshihou_angui.webp', eliteName: '楼兰弓手', eliteTier: 3 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 cheshihou 块
    
        { generalId: 'shanshan_shouling', factionId: 'shanshan', cityId: 'city_loulan', generalName: '鄯善武将', portrait: '/assets/WESTERN/shanshan_shouling.webp', eliteName: '鄯善卫戍锐卒', eliteTier: 4 },   // 原写「楼兰王」
    ],

    ava: { generalId: 'ava_minye_kyawswa', cityId: 'city_ava', generalName: '明耶觉苏瓦', portrait: '/assets/BURMESE/ava_minye_kyawswa.webp', eliteName: '阿瓦战象', eliteTier: 3 },

    mon: [

        { generalId: 'mon_monuhe', cityId: 'city_thaton', generalName: '摩奴诃', portrait: '/assets/BURMESE/mon_monuhe.webp', eliteName: '直通象兵', eliteTier: 3 },

        // 🔴 [2026-10-20 经典战规则] 罗娑陀利＝勃固孟王（1385–1421，1415 阿瓦攻达拉）→ 直通（BURMESE）；城堡时代阿瓦军团；立绘留空

    ],

    ganden: [

        { generalId: 'gaxa_zhashi', factionId: 'ganden', cityId: 'city_yadong', generalName: '扎什端珠布', portrait: '/assets/TIBET/gaxa_zhashenduanzhubu.webp', eliteName: '甘丹代本骑兵', eliteTier: 4 },

        { generalId: 'monpa_meire', factionId: 'ganden', cityId: 'city_cuona', generalName: '洛珠嘉措', portrait: '/assets/TIBET/monpa_luozhujiacuo.webp', eliteName: '甘丹代本骑兵', eliteTier: 4 },

        { generalId: 'lopi_abo', factionId: 'ganden', cityId: 'city_metuo', generalName: '阿波', portrait: '/assets/TIBET/lopi_abo.webp', eliteName: '甘丹代本骑兵', eliteTier: 4 },

        { generalId: 'gandenpozhang_dibasangjiejiacuo', factionId: 'ganden', cityId: 'city_luoxie', generalName: '桑结嘉措', portrait: '/assets/TIBET/gandenpozhang_dibasangjiejiacuo.webp', eliteName: '第巴逻些宿卫', eliteTier: 4 },

        { generalId: 'kangba_suonuomugunbu', factionId: 'ganden', cityId: 'city_litangzong', generalName: '索诺木衮布', portrait: '/assets/TIBET/kangba_suonuomugunbu.webp', eliteName: '康巴骁骑', eliteTier: 3 },

        { generalId: 'gongtang_gongtangcang', factionId: 'ganden', cityId: 'city_jimai', generalName: '贡唐仓', portrait: '/assets/TIBET/gongtang_gongtangcang.webp', eliteName: '甘丹代本骑兵', eliteTier: 4 },
        // 🔴 [2026-11-04 主人令「寺院土司势力：割据且有史称才独立」] 由原「八宿寺(daca)」「达隆(dalung)」并入：两处都只是甘丹颇章辖下的宗（宗本由寺院活佛兼领），不是割据政权
        { generalId: 'daca_dacajilong', factionId: 'ganden', cityId: 'city_basu', generalName: '达擦济咙', portrait: '/assets/TIBET/daca_dacajilong.webp', eliteName: '甘丹代本骑兵', eliteTier: 4 },

        { generalId: 'ali_gandancaiwang', factionId: 'ganden', cityId: 'city_gadake', generalName: '甘丹才旺', portrait: '/assets/TIBET/ali_gandancaiwang.webp', eliteName: '阿里远征铁骑', eliteTier: 3 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 guge 块
    ],

    // 🔴 [2026-11-04 主人令「寺院土司势力：割据且有史称才独立」] 原「达隆(dalung)」条目实为类乌齐寺（达隆噶举支系）桑吉温，类乌齐宗亦为甘丹颇章辖下宗、寺院领主 → 并入甘丹颇章(ganden)，武将改挂 ganden（条目已移入 ganden 数组）

    // 🔴 [2026-11-10 主人令「删除这个势力」] 势力「囊谦土司(dong)」已整体删除（无武将、无精锐番号）；原 dong: { generalId: 'dong_nangqianjiabo', generalName: '囊谦' } 已于 2026-11-09 按「没名字的武将删除」删掉——「囊谦」是囊谦王（Nangchen Gyalpo）的称号，不是本名

    hor: { generalId: 'hor_chisang', cityId: 'city_suozong', generalName: '赤桑', portrait: '/assets/TIBET/hor_chisang.webp', eliteName: '霍尔骑兵', eliteTier: 4 },

    // 🔴 [2026-11-01 补缺格·古典缅甸] 骠族＝骠国；室利差罗一城两将（同文化 BURMESE、同据点）
    //    摩罗惹＝《新唐书·骠国传》802 年骠王（封建，保留旧条目在前，不改开局取将顺序）；
    //    杜达巴翁＝《琉璃宫史》传说的室利差罗建城之王（伐毗湿奴城之战约 4 世纪 → 古典），立绘留空
    pyu: [
        { generalId: 'pyu_moluo', cityId: 'city_srikshetra', generalName: '摩罗惹', portrait: '/assets/BURMESE/pyu_moluo.webp', eliteName: '骠族象兵', eliteTier: 3 },
        { generalId: 'pyu_duttabaung', cityId: 'city_srikshetra', generalName: '杜达巴翁', portrait: '/assets/BURMESE/pyu_duttabaung.webp', eliteName: '骠国战象', eliteTier: 3 },
    ],

    nongzhigao: [

        { generalId: 'nongzhigao_huangshimi', cityId: 'city_yongzhou', generalName: '黄师宓', portrait: '/assets/HUGUANG/nongzhigao_huangshimi.webp', eliteName: '南天弩兵', eliteTier: 4 },
        { generalId: 'nong2_nongzhigao', factionId: 'nongzhigao', cityId: 'city_guangyuan', generalName: '侬智高', portrait: '/assets/HUGUANG/nong2_nongzhigao.webp', eliteName: '侬军战象', eliteTier: 3 },

        { generalId: 'monong_anong', factionId: 'nongzhigao', cityId: 'city_guangyuan', generalName: '阿侬', portrait: '/assets/HUGUANG/monong_anong.webp', eliteName: '南天护卫', eliteTier: 4 },

    ],

    weitou: { generalId: 'weitou_douti', cityId: 'city_weitoucheng', generalName: '兜题', portrait: '/assets/WESTERN/weitou_douti.webp', eliteName: '尉头游骑', eliteTier: 4 },

    yumi: { generalId: 'yumi_anguo', cityId: 'city_yumi', generalName: '成国', portrait: '/assets/WESTERN/yumi_anguo.webp', eliteName: '扜弥锐骑', eliteTier: 4 },

    qiemo: { generalId: 'qiemo_anmoshenpan', cityId: 'city_qiemo', generalName: '安末深盘', portrait: '/assets/WESTERN/qiemo_anmoshenpan.webp', eliteName: '且末游骑', eliteTier: 4 },

    pishan: { generalId: 'pishan_daihu', cityId: 'city_pishan', generalName: '代胡', portrait: '/assets/WESTERN/pishan_daihu.webp', eliteName: '皮山锐骑', eliteTier: 4 },

    ruoqiang: { generalId: 'ruoqiang_quhulai', cityId: 'city_ruoqiang', generalName: '去胡来', portrait: '/assets/WESTERN/ruoqiang_quhulai.webp', eliteName: '婼羌锐骑', eliteTier: 4 },

    weili: { generalId: 'weili_weilifan', cityId: 'city_weili', generalName: '尉犁泛', portrait: '/assets/WESTERN/weili_weilifan.webp', eliteName: '尉犁锐骑', eliteTier: 4 },

    wensu: { generalId: 'wensu_guyi', cityId: 'city_yiluolucheng', generalName: '姑翼', portrait: '/assets/WESTERN/wensu_guyi.webp', eliteName: '温宿骁骑', eliteTier: 4 },

    duerbote: [

        { generalId: 'duerbote_duerbote_taiji', cityId: 'city_buergenjuntai', generalName: '博贝', portrait: '/assets/MONGOL/duerbote_duerbote_taiji.webp', eliteName: '杜尔骑手', eliteTier: 4 },
        { generalId: 'wulianghai_chelingwubashen', factionId: 'duerbote', cityId: 'city_buergenjuntai', generalName: '车凌乌巴什', portrait: '/assets/MONGOL/wulianghai_chelingwubashen.webp', eliteName: '杜尔骑手', eliteTier: 4 },

    ],

    xiye: { generalId: 'xiye_zihe', cityId: 'city_xiye', generalName: '子合', portrait: '/assets/WESTERN/xiye_zihe.webp', eliteName: '西夜游骑', eliteTier: 4 },

    xingliao: { generalId: 'xingliao_dayanlin', cityId: 'city_longwan', generalName: '大延琳', portrait: '/assets/NORTHEAST/xingliao_dayanlin.webp', eliteName: '兴辽步骑兵', eliteTier: 4 },

    xihai_d: [

        { generalId: 'xihai_d_fulianchou', cityId: 'city_ledu', generalName: '伏连筹', portrait: '/assets/TIBET/xihai_d_fulianchou.webp', eliteName: '吐谷浑骑手', eliteTier: 4 },
        { generalId: 'xihai_d_shuluogan', factionId: 'xihai_d', cityId: 'city_ledu', generalName: '树洛干', portrait: '/assets/TIBET/xihai_d_shuluogan.webp', eliteName: '吐谷浑骑手', eliteTier: 4 },   // 🔴 [2026-12-24 晋级赛补第五将] 吐谷浑首领，屡与西秦交战
        { generalId: 'xihai_d_fuyun', cityId: 'city_fusicheng', generalName: '伏允', eliteName: '吐谷浑精骑', eliteTier: 3, portrait: '/assets/TIBET/xihai_d_fuyun.webp' },   // 🔴 [2026-10-25 按史] 吐谷浑可汗，635 年突沦川牙帐被契苾何力袭破（《旧唐书·卷一〇九》）；作契苾何力经典战敌将（双身份）
        { generalId: 'tuyu_d_kualv', factionId: 'xihai_d', cityId: 'city_fusicheng', generalName: '夸吕', portrait: '/assets/TIBET/tuyu_d_kualv.webp', eliteName: '吐谷浑骑手', eliteTier: 4 },

        { generalId: 'dafeichuan_nuohebo', factionId: 'xihai_d', cityId: 'city_fusicheng', generalName: '诺曷钵', portrait: '/assets/TIBET/dafeichuan_nuohebo.webp', eliteName: '吐谷浑骑手', eliteTier: 4 },

    ],

    buhala: [
        { generalId: 'kawusi_haidaer', factionId: 'buhala', cityId: 'city_jizhake', generalName: '海达尔', portrait: '/assets/CENTRAL_ASIA/kawusi_haidaer.webp', eliteName: '布哈拉骑兵', eliteTier: 4 },
    ],

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 xianhai 块已并入 xierhe

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 wuhu 块已并入 xierhe

    badakhshan: { generalId: 'badakhshan_yaerbeige', cityId: 'city_fayzabad', generalName: '雅尔贝格', portrait: '/assets/CENTRAL_ASIA/badakhshan_yaerbeige.webp', eliteName: '达克骑兵', eliteTier: 4 },

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 bailong 块已并入 dongjin

    weiwuer: { generalId: 'weiwuer_yusubu', cityId: 'city_yuergun', generalName: '玉素布', portrait: '/assets/WESTERN/weiwuer_yusubu.webp', eliteName: '维吾尔骑兵', eliteTier: 4 },

    // 🔴 [2026-10-20 主人令「不能让同势力的人乱打，不能白起打王龁」] 白起是秦将 → 出场挂秦（历史模式出城即归秦）

    dulan_d: [
        { generalId: 'dulan_azimuhan', factionId: 'dulan_d', cityId: 'city_baishawa', generalName: '阿扎姆汗', portrait: '/assets/PERSIAN/dulan_azimuhan.webp', eliteName: '普什图弯刀卫', eliteTier: 4 },   // 🔴 [2026-10-25 按史] 经典战敌将；杜兰尼王子，1823 瑙谢拉败死；据点白沙瓦（PURU）为当时基地；用势力精锐普什图骑
        { generalId: 'dulan_muzaffarkhan', factionId: 'dulan_d', cityId: 'city_malisi', generalName: '穆扎法尔汗', portrait: '/assets/PERSIAN/dulan_muzaffarkhan.webp', eliteName: '普什图弯刀卫', eliteTier: 4 },   // 🔴 [2026-10-25 按史] 经典战敌将；木尔坦阿富汗总督，1818 城破战死；据点木尔坦（PURU）；用势力精锐普什图骑

        { generalId: 'dulan_d_aihamaide', cityId: 'city_kandaha', generalName: '艾哈迈德', portrait: '/assets/PERSIAN/dulan_d_aihamaide.webp', eliteName: '崩巴尔奇铁骑', eliteTier: 1 },
        { generalId: 'kuida_chakar', factionId: 'biluzhi', cityId: 'city_kuida', generalName: '恰卡尔', portrait: '/assets/PERSIAN/kuida_chakar.webp', eliteName: '林德部落战士', eliteTier: 4 },

    ],

    xisi: [


        // 2026-10-20：萨法尔王朝创建者雅库布·伊本·莱斯（840–879）→ 锡斯坦（博斯特）；PERSIAN×封建＝德莱木军团

        { generalId: 'xisi_yakubusafaer', cityId: 'city_bosite', generalName: '雅库布', portrait: '/assets/PERSIAN/xisi_yakubusafaer.webp' , eliteName: '锡斯坦锐士', eliteTier: 2},

        // 🔴 [2026-10-20 经典战规则] 阿姆尔＝萨法尔王朝第二任埃米尔（900 巴尔赫被萨曼伊斯玛仪生擒）→ 博斯特·锡斯坦；名将；立绘留空

        { generalId: 'xisi_amr', cityId: 'city_bosite', generalName: '阿姆尔', portrait: '/assets/PERSIAN/xisi_amr.webp', eliteName: '锡斯坦锐士', eliteTier: 2 },

    ],

    huluo: [
        { generalId: 'huluo_jiyasiding', cityId: 'city_helate', generalName: '吉亚斯丁', portrait: '/assets/PERSIAN/huluo_jiyasiding.webp', eliteName: '古尔骑兵', eliteTier: 3 },
        { generalId: 'bfe_muhammad_ghur', factionId: 'huluo', cityId: 'city_jiaseni', generalName: '穆罕默德古尔', portrait: '/assets/PERSIAN/bfe_muhammad_ghur.webp', eliteName: '古尔王室铁骑', eliteTier: 1 },
    ],

    // 🔴 [2026-10-20 抽查] 李晟：唐中央名将（原挂乾州藩镇势力）→ 势力=唐国；据点奉天（平叛驻地）✓；精锐 神策军 T2

    wuyue: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'qian_songjingyang', factionId: 'song', cityId: 'city_juzhou', generalName: '宋景阳', portrait: '/assets/CENTRAL/qian_songjingyang.webp', eliteName: '黔州思州弩手', eliteTier: 3 },

    { generalId: 'wuyue_caogui', factionId: 'wuyue', cityId: 'city_jiaxing', generalName: '曹圭', portrait: '/assets/JIANGNAN/wuyue_caogui.webp', eliteName: '嘉兴八都戍兵', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 吴越嘉兴都将，乾宁间固守拒淮人
    { generalId: 'wuyue_caoxin', factionId: 'wuyue', cityId: 'city_jiaxing', generalName: '曹信', portrait: '/assets/JIANGNAN/wuyue_caoxin.webp', eliteName: '嘉兴义勇军', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 唐末移守嘉兴
        { generalId: 'wuyue_qianliu', cityId: 'city_hangzhou', generalName: '钱镠', portrait: '/assets/JIANGNAN/wuyue_qianliu.webp', eliteName: '吴越强弩水师', eliteTier: 2 },
        { generalId: 'qian_d_yudayou', factionId: 'ming_d', cityId: 'city_qingyuan_zj', generalName: '俞大猷', portrait: '/assets/WEI/qian_d_yudayou.webp', eliteName: '俞家军', eliteTier: 1 },
        { generalId: 'bfe_xu_hai', cityId: 'city_jiaxing', generalName: '徐海', portrait: '/assets/JAPAN/bfe_xu_hai.webp', factionId: 'haikou', eliteName: '柘林野太刀众', eliteTier: 3, legionName: '海贼倭寇军团' },   // 🔴 [2026-11-05 主人令「徐海移嘉兴（柘林/乍浦最近），精锐换成与据点同文化的倭兵」] 徐海据柘林、乍浦（今上海奉贤—平湖），与陈东同据柘林；原挂萨摩·鹿儿岛城＋「日本足轻」不合史，现移嘉兴（JIANGNAN）并沿用既有番号「陈东倭兵」T4（不新造番号）
        { generalId: 'haikou_maohaifeng', factionId: 'haikou', cityId: 'city_qingyuan_zj', generalName: '毛海峰', portrait: '/assets/JAPAN/haikou_maohaifeng.webp', eliteName: '岑港倭銃刀手', eliteTier: 4, legionName: '海贼倭寇军团' },   // 按史：王直养子王滶（毛海峰）1558 据舟山岑港抗官军（《明史纪事本末》卷五五、《倭变事略》）；T4 存在之兵（守港败亡，建制可考、无独立大捷/特色兵种）,   // 2026-10-25 按史补：王直养子王滶（本名毛海峰），1558 守舟山岑港，为俞大猷、戚继光所破（《倭变事略》）

    ],

    song: [
    { generalId: 'song_xielin', factionId: 'song', cityId: 'city_yuanzhou', generalName: '谢麟', portrait: '/assets/CENTRAL/song_xielin.webp', eliteName: '沅州教阅厢卒', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 章惇荐为沅州守，首任知州（《沅州府志》27）
    { generalId: 'song_zhangjianhou', factionId: 'song', cityId: 'city_yuanzhou', generalName: '张建侯', portrait: '/assets/CENTRAL/song_zhangjianhou.webp', eliteName: '芷江洞丁弩兵', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 政和四年沅州守，救镇江寨被执遇害
        // 🔴 [2026-10-25 按史修] 陈东（1500–1556）＝明嘉靖倭寇首领（徐海部），盘踞柘林（松江府华亭县，今上海奉贤）、攻乍浦与桐乡；
        //    原挂开封（中原）与史不符（开封是宋都，不是他的据点）。柘林属松江府 → 取同文化（江南）最近据点「上海」。
        //    精锐按「精锐可重复」逐将是具体番号（据点文化＝江南，对应）：陈东＝「陈东倭兵」，毛海峰＝「岑港倭兵」。
        { generalId: 'bfe_chen_dong', factionId: 'haikou', cityId: 'city_shanghai', generalName: '陈东', portrait: '/assets/JAPAN/bfe_chen_dong.webp', eliteName: '柘林野太刀众', eliteTier: 3, legionName: '海贼倭寇军团' },   // 按史：嘉靖大倭寇头目陈东部（与徐海、叶麻同伙，1556 被徐海缚献胡宗宪处死，《明史·胡宗宪传》/《倭变事略》）；T4 存在之兵（确有其部，无可考战术大捷/兵种特色）,

        { generalId: 'song_zhaokuangyin', cityId: 'city_bianliang', generalName: '赵匡胤', portrait: '/assets/CENTRAL/song_zhaokuangyin.webp', eliteName: '殿前捧日骑', eliteTier: 1 },

        // 🔴 [2026-10-20 经典战规则] 赵光义＝宋太宗（979 高梁河之战亲征，被耶律休哥大败）→ 开封·宋国；名将；立绘留空

        { generalId: 'song_zhaoguangyi', cityId: 'city_bianliang', generalName: '赵光义', portrait: '/assets/CENTRAL/song_zhaoguangyi.webp', eliteName: '禁军铁骑', eliteTier: 3 },

        // 🔴 [2026-10-20 经典战规则] 任福＝北宋好水川之战主帅（1041 中伏战死）→ 萧关（好水川一带）·宋国；普将；立绘留空

        { generalId: 'song_renfu', factionId: 'song', cityId: 'city_xingqing', generalName: '任福', portrait: '/assets/CENTRAL/song_renfu.webp', eliteName: '合水骑兵', eliteTier: 4 },

        { generalId: 'changshan_yangyanzhao', factionId: 'song', cityId: 'city_daomaguan', generalName: '杨延昭', portrait: '/assets/CENTRAL/changshan_yangyanzhao.webp', eliteName: '遂城六郎铁骑', eliteTier: 2 },   // 精锐改名（2026-11-07）：原「杨家将枪兵」既像兵种名、又是杨业一门的统称，不专属延昭；「倒马」＝据点倒马关，史载延昭守此一线、辽人惮之（《宋史·杨延昭传》），「寒锋」应北地戍边；4 字合 3–6 字规范，与 ExpeditionLegions 的旧档名一致（原先条目把它盖掉了）


        { generalId: 'zhe_d_zheyuqing', factionId: 'song', cityId: 'city_fuzhou_fugu', generalName: '折御卿', portrait: '/assets/CENTRAL/zhe_d_zheyuqing.webp', eliteName: '府州折家铁骑', eliteTier: 2 },

        { generalId: 'heng1_yangye', factionId: 'song', cityId: 'city_yanmenguan', generalName: '杨业', portrait: '/assets/CENTRAL/heng1_yangye.webp', eliteName: '代州杨家骑', eliteTier: 2 },


        { generalId: 'liang_d_zhangxun', factionId: 'tang', cityId: 'city_shangqiu', generalName: '张巡', portrait: '/assets/CENTRAL/liang_d_zhangxun.webp', eliteName: '睢阳死士', eliteTier: 2  },   // 按史：张巡守睢阳经年，屏蔽江淮；守兵＋所募义兵，史无专名（《旧唐书·卷一八七下·张巡传》）
        { generalId: 'liang_d_wangjingren', factionId: 'hou_liang', cityId: 'city_shangqiu', generalName: '王景仁', portrait: '/assets/CENTRAL/liang_d_wangjingren.webp', eliteName: '厅子都', eliteTier: 4 },

        { generalId: 'wang_d_liuyu', eliteName: '却月阵兵', eliteTier: 2, factionId: 'liusong', cityId: 'city_nanjing', generalName: '刘裕', portrait: '/assets/JIANGNAN/wang_d_liuyu.webp' },


        { generalId: 'didao_wangshao', factionId: 'song', cityId: 'city_lintao', generalName: '王韶', portrait: '/assets/CENTRAL/didao_wangshao.webp', eliteName: '熙河开边锐师', eliteTier: 2 },





        { generalId: 'zhai_han_diqing', factionId: 'song', cityId: 'city_fushi', generalName: '狄青', portrait: '/assets/CENTRAL/zhai_han_diqing.webp', eliteName: '昆仑关铜面骑', eliteTier: 2 },

        { generalId: 'huizhou_yaosi', factionId: 'song', cityId: 'city_zuli', generalName: '姚兕', portrait: '/assets/CENTRAL/huizhou_yaosi.webp', eliteName: '龙卫骑', eliteTier: 4 },

        // 🔴 [2026-10-25 主人令「把岳飞的军团制定为三级军团，岳家军，记住不要动我的三级军团」]
        //    岳飞单挂「岳家军」（2026-12-30 主人令改为四级自定义军团）（编制、阵型、父级、战船一概不动）；其余三级军团同样一律不动。

        { generalId: 'huan_zhongshidao', factionId: 'song', cityId: 'city_fangqu', generalName: '种师道', portrait: '/assets/CENTRAL/huan_zhongshidao.webp', eliteName: '西北种家铁骑', eliteTier: 2 },

        { generalId: 'mengcheng_d_gaoqiong', factionId: 'song', cityId: 'city_bianliang', generalName: '高琼', portrait: '/assets/CENTRAL/mengcheng_d_gaoqiong.webp', eliteName: '龙卫骑', eliteTier: 4 },


        { generalId: 'tian_sizhou_tianyougong', factionId: 'song', cityId: 'city_zhenyuan', generalName: '田祐恭', portrait: '/assets/CENTRAL/tian_sizhou_tianyougong.webp', eliteName: '黔州思州弩手', eliteTier: 3 },


        { generalId: 'zhongxiang_zhongxiang', factionId: 'zhongxiang', cityId: 'city_wuling', generalName: '钟相', portrait: '/assets/HUGUANG/zhongxiang_zhongxiang.webp', eliteName: '鼎州劲卒', eliteTier: 4 },




        { generalId: 'duanzhou_d_caojin', factionId: 'song', cityId: 'city_zhaoqing', generalName: '曹觐', portrait: '/assets/CENTRAL/duanzhou_d_caojin.webp', eliteName: '岭南勤王步兵', eliteTier: 4 },

        { generalId: 'quanzhou_liucongxiao', factionId: 'nantang', cityId: 'city_qingjingsi', generalName: '留从效', portrait: '/assets/JIANGNAN/quanzhou_liucongxiao.webp', eliteName: '南唐锐士', eliteTier: 3 },


        { generalId: 'ouyang_ouyangwei', factionId: 'chen', cityId: 'city_panyu', generalName: '欧阳頠', portrait: '/assets/JIANGNAN/ouyang_ouyangwei.webp', eliteName: '广州都督戍兵', eliteTier: 4 },



        { generalId: 'fu2_zhoudi', factionId: 'chen', cityId: 'city_linchuan', generalName: '周迪', portrait: '/assets/JIANGNAN/fu2_zhoudi.webp', eliteName: '陈郡锐士', eliteTier: 4 },

        { generalId: 'bfe3_17', cityId: 'city_fushi', generalName: '王离', portrait: '/assets/CENTRAL/bfe3_17.webp', factionId: 'qin', eliteName: '上郡长城戍兵', eliteTier: 4 },
        { generalId: 'bfe2_pang_juan', factionId: 'wei', cityId: 'city_bianliang', generalName: '庞涓', portrait: '/assets/WEI/bfe2_pang_juan.webp', eliteName: '大梁苍头锐士', eliteTier: 2 },
        { generalId: 'caoren', factionId: 'caowei', cityId: 'city_nanyang', generalName: '曹仁', portrait: '/assets/CENTRAL/caoren.webp', eliteName: '征南铁骑', eliteTier: 1  },   // 按史：曹仁为魏征南将军驻宛城、守樊城拒关羽，「仁人马数千守城」沉白马盟誓（《三国志·卷九·曹仁传》）
        { generalId: 'shang_weiwuji', factionId: 'wei', cityId: 'city_bianliang', generalName: '魏无忌', portrait: '/assets/WEI/shang_weiwuji.webp', eliteName: '信陵破秦选锋', eliteTier: 2 },
        // 🔴 [2026-10-24 险要补将·镇守] 张濡＝南宋独松关守将，德祐元年（1275）元军破关被执（《独松关之战》）；普将；精锐「独松戍卒」T4
        // 🔴 [2026-10-25 险要补将·镇守] 董先＝岳飞部将，绍兴年间屯守义阳三关（武胜关为三关之一）；普将；精锐「义阳戍卒」T4
        { generalId: 'bfe_chengong', factionId: 'song', cityId: 'city_yongzhou', generalName: '陈珙', portrait: '/assets/CENTRAL/bfe_chengong.webp', eliteName: '邕州戍卒', eliteTier: 4 },
        { generalId: 'bfe_liuping', factionId: 'song', cityId: 'city_changan', generalName: '刘平', portrait: '/assets/CENTRAL/bfe_liuping.webp', eliteName: '关中禁军', eliteTier: 4 },
    
        { generalId: 'song_gen_32', factionId: 'song', cityId: 'city_fangqu', generalName: '高遵裕', portrait: '/assets/CENTRAL/song_gen_32.webp', eliteName: '赵宋征战锐卒', eliteTier: 4 },
        { generalId: 'song_gen_33', factionId: 'song', cityId: 'city_fuhan', generalName: '王厚', portrait: '/assets/CENTRAL/song_gen_33.webp', eliteName: '熙河劲旅', eliteTier: 2 },
        { generalId: 'song_gen_556', factionId: 'song', cityId: 'city_bianliang', generalName: '慕容延钊', portrait: '/assets/CENTRAL/song_gen_556.webp', eliteName: '大宋禁军', eliteTier: 2 },
        { generalId: 'song_gen_558', factionId: 'song', cityId: 'city_ying', generalName: '刘光义', portrait: '/assets/CENTRAL/song_gen_558.webp', eliteName: '赵宋中军精骑', eliteTier: 3 },
        { generalId: 'song_gen_560', factionId: 'song', cityId: 'city_changan', generalName: '王全斌', portrait: '/assets/CENTRAL/song_gen_560.webp', eliteName: '征蜀劲旅', eliteTier: 2 },
        { generalId: 'song_gen_562', factionId: 'song', cityId: 'city_chengdu', generalName: '曹彬', portrait: '/assets/CENTRAL/song_gen_562.webp', eliteName: '江南行营军', eliteTier: 1 },
        { generalId: 'song_gen_564', factionId: 'song', cityId: 'city_lingqu', generalName: '潘美', portrait: '/assets/CENTRAL/song_gen_564.webp', eliteName: '北伐禁军', eliteTier: 2 },
        { generalId: 'song_gen_569', factionId: 'song', cityId: 'city_tongwancheng', generalName: '尹宪', portrait: '/assets/CENTRAL/song_gen_569.webp', eliteName: '赵宋征战锐卒', eliteTier: 4 },
        { generalId: 'song_gen_575', factionId: 'song', cityId: 'city_xiaoguan', generalName: '葛怀敏', portrait: '/assets/CENTRAL/song_gen_575.webp', eliteName: '赵宋征战锐卒', eliteTier: 4 },
        { generalId: 'song_gen_576', factionId: 'song', cityId: 'city_xiaoguan', generalName: '景泰', portrait: '/assets/CENTRAL/song_gen_576.webp', eliteName: '赵宋中军丙营', eliteTier: 3 },
        { generalId: 'song_gen_598', factionId: 'song', cityId: 'city_fushi', generalName: '徐禧', portrait: '/assets/CENTRAL/song_gen_598.webp', eliteName: '赵宋征战锐卒', eliteTier: 4 },
        { generalId: 'song_gen_600', factionId: 'song', cityId: 'city_qingtang', generalName: '刘法', portrait: '/assets/CENTRAL/song_gen_600.webp', eliteName: '赵宋中军丙营', eliteTier: 3 },
        { generalId: 'song_gen_604', factionId: 'song', cityId: 'city_hangzhou', generalName: '蔡遵', portrait: '/assets/CENTRAL/song_gen_604.webp', eliteName: '赵宋征战锐卒', eliteTier: 4 },
        { generalId: 'song_gen_605', factionId: 'song', cityId: 'city_qucheng', generalName: '张叔夜', portrait: '/assets/CENTRAL/song_gen_605.webp', eliteName: '赵宋中军丙营', eliteTier: 3 },
    ],

    minyue: [
        { generalId: 'minyue_wuzhu', cityId: 'city_chongan', generalName: '无诸', portrait: '/assets/HUGUANG/minyue_wuzhu.webp', eliteName: '闽越锐士', eliteTier: 4 },
        { generalId: 'bfe3_22', cityId: 'city_chongan', generalName: '驺郢', portrait: '/assets/HUGUANG/bfe3_22.webp', eliteName: '闽越锐士', eliteTier: 4 },
    
        { generalId: 'minyue_gen_80', factionId: 'minyue', cityId: 'city_fuzhou', generalName: '驺余善', portrait: '/assets/HUGUANG/minyue_gen_80.webp', eliteName: '闽越征战锐卒', eliteTier: 4 },
    ],

    funan: { generalId: 'funan_fanman', cityId: 'city_piyetuo', generalName: '范蔓', portrait: '/assets/KHMER/funan_fanman.webp', eliteName: '扶南步兵', eliteTier: 4 },

    lancang: [
        { generalId: 'lancang_faang', cityId: 'city_angkor', generalName: '法昂', portrait: '/assets/KHMER/lancang_faang.webp', eliteName: '澜沧步兵', eliteTier: 4 },
        { generalId: 'basha_d_daogengmeng', factionId: 'lancang', cityId: 'city_shangding', generalName: '刀更孟', portrait: '/assets/KHMER/basha_d_daogengmeng.webp', eliteName: '巴沙步兵', eliteTier: 4 },   // 上丁·巴沙象兵 ｜🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 basha_d 块
        { generalId: 'liaozu_saitatila', factionId: 'lancang', cityId: 'city_wanxiang', generalName: '赛塔提腊', portrait: '/assets/KHMER/liaozu_saitatila.webp', eliteName: '寮族步兵', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 liaozu 块
    ],

    ahaomu: { generalId: 'ahaomu_laqite', cityId: 'city_geergang', generalName: '拉其特', portrait: '/assets/BENGALIS/ahaomu_laqite.webp', eliteName: '阿豪姆水师', eliteTier: 2 },   // 精锐拆分（2026-11-07）：原与波罗王朝三名将共用「孟加拉战象」，但阿豪姆（阿萨姆傣族政权）与波罗（孟加拉人）不同民族，不许共用同一番号；阿豪姆军以象兵著称（拉其特·博尔普坎 1671 萨莱加特之战）

    elunchunzu: { generalId: 'elunchunzu_gaishan', cityId: 'city_huma', generalName: '盖山', portrait: '/assets/NORTHEAST/elunchunzu_gaishan.webp', eliteName: '鄂伦春骑手', eliteTier: 4 },

    tajikezu: { generalId: 'tajikezu_kuerban', cityId: 'city_huoluoge', generalName: '库尔班', portrait: '/assets/CENTRAL_ASIA/tajikezu_kuerban.webp', eliteName: '塔吉克步兵', eliteTier: 4 },

    jingpozu: { generalId: 'jingpozu_zaodan', cityId: 'city_mizhina', generalName: '早丹', portrait: '/assets/BURMESE/jingpozu_zaodan.webp', eliteName: '景颇象兵', eliteTier: 3 },

    // 🔴 [2026-10-20 主人令「大夏/夏州本来就该合并，这是一家，一个政权，必须合并」]

    //    李继迁＝党项李氏夏州政权首领（李元昊祖父辈），与李元昊的大夏（西夏）是同一政权的前后两段

    //    → 挂大夏（dangxiang）旗；据点（靖边堡）归属不动，在场时城归大夏，退场后还原

    xingwei: { generalId: 'xingwei_hanba', cityId: 'city_mubang', generalName: '罕拔', portrait: '/assets/BURMESE/xingwei_hanba.webp', eliteName: '兴威象兵', eliteTier: 3 },

    saerbadaer: { generalId: 'saerbadaer_lazhake', cityId: 'city_baihage', generalName: '拉扎克', portrait: '/assets/SASANIAN/saerbadaer_lazhake.webp', eliteName: '萨尔步兵', eliteTier: 4 },

    yilihanguo_d: [

        { generalId: 'yilihanguo_d_hezan', cityId: 'city_dabulishi', generalName: '合赞', portrait: '/assets/SASANIAN/yilihanguo_d_hezan.webp', eliteName: '大不里士重骑', eliteTier: 2 },
        { generalId: 'yisatisi_yisatisi', factionId: 'yilihanguo_d', cityId: 'city_yazide', generalName: '伊萨提斯', portrait: '/assets/SASANIAN/yisatisi_yisatisi.webp' , eliteName: '亚兹德轻骑兵', eliteTier: 4},

        { generalId: 'asaibaijiang_xuliewu', factionId: 'yilihanguo_d', cityId: 'city_malagai', generalName: '旭烈兀', portrait: '/assets/MONGOL/asaibaijiang_xuliewu.webp', eliteName: '伊利汗西征骑', eliteTier: 1 },
        { generalId: 'yilihanguo_d_chupan', factionId: 'yilihanguo_d', cityId: 'city_dabulishi', generalName: '出班', portrait: '/assets/SASANIAN/yilihanguo_d_chupan.webp', eliteName: '大不里士重骑', eliteTier: 2 },   // 🔴 [2026-12-24 晋级赛补第五将] 伊利汗国大将，屡破来犯之敌

    ],

    wulaertu: [
        // 🔴 [2026-10-25 补B] 达维德（17 世纪休尼克起义领袖，有实名）｜势力 亚美尼亚｜据点 埃里温（ARMENIANS 文化）｜普将｜精锐「休尼克山兵」T4｜立绘留空
        { generalId: 'wulaertu_ashot3', cityId: 'city_ani', generalName: '阿硕特三世', portrait: '/assets/ARMENIANS/wulaertu_ashot3.webp', eliteName: '纳哈拉尔铁骑', eliteTier: 3 },

    ],

    wulaertu_guo: [
        { generalId: 'wulaertu_guo_saerdu', cityId: 'city_tushpa', generalName: '萨尔杜里', portrait: '/assets/ARMENIANS/wulaertu_guo_saerdu.webp', eliteName: '乌拉锐兵', eliteTier: 4 },
        { generalId: 'bfe_rusa_i', factionId: 'wulaertu_guo', cityId: 'city_tushpa', generalName: '鲁萨一世', portrait: '/assets/ARMENIANS/bfe_rusa_i.webp', eliteName: '图什帕卫队', eliteTier: 4 },
    ],

    gelujiya: [

{ generalId: 'gelujiya_tamaer', cityId: 'city_dibilisi', generalName: '塔玛尔', portrait: '/assets/GEORGIANS/gelujiya_tamaer.webp', eliteName: '格鲁吉亚骑兵', eliteTier: 4 },
        // 🔴 [2026-10-25 补B] 埃雷克莱二世（1720–1798，格鲁吉亚王、名将；抗波斯/奥斯曼）｜势力 格鲁吉亚｜据点 第比利斯（GEORGIANS 文化）｜名将｜精锐「格鲁吉亚近卫」T1｜立绘留空｜经典战待补
        { generalId: 'gelujiya_ivane', factionId: 'gelujiya', cityId: 'city_dibilisi', generalName: '伊万', portrait: '/assets/GEORGIANS/gelujiya_ivane.webp', eliteName: '第比利斯重骑', eliteTier: 3 },
        { generalId: 'gelujiya_zakare', factionId: 'gelujiya', cityId: 'city_dibilisi', generalName: '扎卡雷', portrait: '/assets/GEORGIANS/gelujiya_zakare.webp', eliteName: '格鲁吉亚骑兵', eliteTier: 4 },
        { generalId: 'gelujiya_giorgi_iv', factionId: 'gelujiya', cityId: 'city_dibilisi', generalName: '吉奥尔吉四世', portrait: '/assets/GEORGIANS/gelujiya_giorgi_iv.webp', eliteName: '第比利斯重骑', eliteTier: 3 },   // Giorgi IV Lasha，1220年率格鲁吉亚军抵抗哲别、速不台。
    ],

    bendou: { generalId: 'bendou_alikesai', cityId: 'city_telabuzong', generalName: '阿历克塞', portrait: '/assets/BYZANTINE/bendou_alikesai.webp', eliteName: '特拉布宗弓兵', eliteTier: 4 },

    saipulusi: { generalId: 'saipulusi_juyi', cityId: 'city_nikexiya', generalName: '居伊', portrait: '/assets/FRANKS/saipulusi_juyi.webp', eliteName: '塞浦路斯骑士', eliteTier: 3 },

    bendou_d: [

        { generalId: 'bendou_d_mitelidati', cityId: 'city_amaxiya', generalName: '密特里达梯', portrait: '/assets/GREECE/bendou_d_mitelidati.webp', eliteName: '本都镰刀战车', eliteTier: 2 },
        { generalId: 'yamaxun_faernake', factionId: 'bendou_d', cityId: 'city_themiskyra', generalName: '法尔纳克', portrait: '/assets/GREECE/yamaxun_faernake.webp', eliteName: '本都步兵', eliteTier: 4 },

    ],

    heti: [

        { generalId: 'heti_muwatali', cityId: 'city_hatusha', generalName: '穆瓦塔利', portrait: '/assets/TURKS/heti_muwatali.webp', eliteName: '赫梯战车', eliteTier: 1 },

    ],

    fulijiya: { generalId: 'fulijiya_maidasi', cityId: 'city_geerdiweng', generalName: '迈达斯', portrait: '/assets/TURKS/fulijiya_maidasi.webp', eliteName: '弗里吉步兵', eliteTier: 4 },

    ldiya: [
        { generalId: 'ldiya_keluoyisi', cityId: 'city_sifaerde', generalName: '克罗伊索斯', portrait: '/assets/TURKS/ldiya_keluoyisi.webp', eliteName: '吕底亚骑兵', eliteTier: 3 },
        // 🔴 [2026-11-13 补开篇武将] 吕底亚人，受居鲁士托管撒狄府库；前546 离撒狄赴海岸募兵反叛、回师围撒狄，马扎雷斯至即溃逃库麦（希罗多德 I.153–161）
        { generalId: 'ldiya_pactyes', cityId: 'city_sifaerde', generalName: '帕克提亚斯', portrait: '/assets/TURKS/ldiya_pactyes.webp', eliteName: '吕底亚骑兵', eliteTier: 3 },
    ],

    pajiama: [
        { generalId: 'pajiama_oumainisi', cityId: 'city_peierjiameng', generalName: '欧迈尼斯一世', portrait: '/assets/GREECE/pajiama_oumainisi.webp', eliteName: '帕加马骑兵', eliteTier: 3 },
        { generalId: 'pajiama_gen_55', factionId: 'pajiama', cityId: 'city_peierjiameng', generalName: '欧迈尼斯二世', portrait: '/assets/GREECE/pajiama_gen_55.webp', eliteName: '帕加中军精骑', eliteTier: 3 },
        { generalId: 'pajiama_gen_56', factionId: 'pajiama', cityId: 'city_peierjiameng', generalName: '阿塔罗斯二世', portrait: '/assets/GREECE/pajiama_gen_56.webp', eliteName: '帕加征战锐卒', eliteTier: 4 },
    ],

    luomu: [
        { generalId: 'luomu_jilijie', cityId: 'city_yikeniwumu', generalName: '基利杰', portrait: '/assets/TURKS/luomu_jilijie.webp', eliteName: '罗姆骑兵', eliteTier: 3 },
        { generalId: 'luomu_suleiman', factionId: 'luomu', cityId: 'city_yikeniwumu', generalName: '苏莱曼沙', portrait: '/assets/TURKS/luomu_suleiman.webp', eliteName: '罗姆古拉姆近卫', eliteTier: 3 },   // 🔴 [2026-12-24 晋级赛补第五将] 建罗姆苏丹国，1084年取安条克
        { generalId: 'luomu_kayqubad', factionId: 'luomu', cityId: 'city_yikeniwumu', generalName: '凯库巴德', portrait: '/assets/TURKS/luomu_kayqubad.webp', eliteName: '罗姆古拉姆近卫', eliteTier: 3 },   // 🔴 [2026-12-24 晋级赛补第五将] 取阿拉亚、1230年破花剌子模
        { generalId: 'luomu_gen_618', factionId: 'luomu', cityId: 'city_yikeniwumu', generalName: '阿尔斯兰二世', portrait: '/assets/TURKS/luomu_gen_618.webp', eliteName: '罗姆突骑', eliteTier: 2 },
        { generalId: 'luomu_kaykhusraw', factionId: 'luomu', cityId: 'city_erzincan', generalName: '凯霍斯鲁二世', portrait: '/assets/TURKS/luomu_kaykhusraw.webp', eliteName: '罗姆苏丹亲卫', eliteTier: 3 },   // 罗姆苏丹，1243年克塞山败于蒙古（志费尼《世界征服者史》）
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「基利杰·阿尔斯兰二世」
        { generalId: 'luomu_shouling', factionId: 'luomu', cityId: 'city_yikeniwumu', generalName: '罗姆武将', portrait: '/assets/TURKS/luomu_shouling.webp', eliteName: '罗姆卫戍锐卒', eliteTier: 4 },   // 原写「罗姆主将」
    ],

    osman: [
        // 🔴 [2026-11-11 GG第五轮·补二级军团史实武将] 皮亚莱帕夏（1515–1578，奥斯曼卡普丹帕夏兼维齐尔；常驻君士坦丁堡统领帝国海军，1560 年杰尔巴岛大破基督教联军）
        { generalId: 'osman_piyale_pasha', factionId: 'osman', cityId: 'city_junshitandingbao', generalName: '皮亚莱帕夏', portrait: '/assets/TURKS/osman_piyale_pasha.webp', eliteName: '帝国海兵队', eliteTier: 3 },
        { generalId: 'osman_muhtar_pasha', factionId: 'osman', cityId: 'city_erzurum', generalName: '穆赫塔尔帕夏', portrait: '/assets/TURKS/osman_muhtar_pasha.webp', eliteName: '埃城守军', eliteTier: 4 },   // 🔴 [2026-11-05 补将] 1877–78 俄土战争奥斯曼安纳托利亚军统帅，退守埃尔祖鲁姆；普将，待核实阿拉贾达格战役胜绩
        // 🔴 [2026-11-09 主人令「先确立这些军团该存在吗，然后给存在的军团补武将，没有的话就新建武将」]
        //    艾哈迈德·贾扎尔帕夏（约 1720–1804，奥斯曼西顿—阿卡总督；1772 年受命守贝鲁特，1799 阿卡守城击退拿破仑）｜势力 奥斯曼｜据点 贝鲁特（ORIE）｜普将｜精锐「奥斯曼精兵」T4｜立绘留空
        { generalId: 'bfe_jezzar', factionId: 'osman', cityId: 'city_beirut', generalName: '贾扎尔', portrait: '/assets/TURKS/bfe_jezzar.webp', eliteName: '奥斯曼精兵', eliteTier: 4 },
        // 🔴 [2026-10-25 补B] 穆斯塔法二世（1664–1703，奥斯曼苏丹；1697 曾塔惨败）｜势力 奥斯曼｜据点 埃迪尔内（TURKS 文化）｜普将（实败）｜精锐「近卫军」T4｜立绘留空
        { generalId: 'bfe_mustafa_ii', factionId: 'osman', cityId: 'city_aidiernei', generalName: '穆斯塔法二世', portrait: '/assets/TURKS/bfe_mustafa_ii.webp', eliteName: '御前近卫', eliteTier: 4 },
        { generalId: 'bfe_sinan_pasha', factionId: 'osman', cityId: 'city_aidiernei', generalName: '锡南帕夏', portrait: '/assets/TURKS/bfe_sinan_pasha.webp', eliteName: '土耳其征服者', eliteTier: 4 },   // 🔴 [2026-10-25 按史] 经典战敌将；奥斯曼大维齐尔，1605 苏菲安败后身死；据点埃迪尔内（TURKS）；用势力精锐苏丹亲兵
        { generalId: 'osman_kapadan', factionId: 'osman', cityId: 'city_buersa', generalName: '卡尼姆穆罕默德', portrait: '/assets/TURKS/osman_kapadan.webp', eliteName: '阿肯哲轻骑', eliteTier: 2 },   // 🔴 [2026-10-25 按史] 经典战敌将；奥斯曼舰队统帅 Canım Hoca Mehmed Pasha，1716 围科孚败退；1715 再取摩里亚有功，四闸可过判名将；据点布尔萨（TURKS）；用势力精锐苏丹亲兵
        // 🔴 [2026-10-20 经典战规则] 卡拉穆斯塔法帕夏＝奥斯曼大维齐尔（1683 维也纳战败被处死）→ 布尔萨（TURKS）；帝国时代土耳其军团；立绘留空
        { generalId: 'gen_kara_mustafa', cityId: 'city_buersa', generalName: '卡拉穆斯塔法', portrait: '/assets/TURKS/gen_kara_mustafa.webp', eliteName: '布尔萨重骑', eliteTier: 3 },
        // 🔴 [2026-10-20 经典战规则] 拉拉·穆斯塔法帕夏＝奥斯曼统帅（1565 马耳他大围攻）→ 布尔萨（TURKS）；帝国时代土耳其军团；立绘留空
        { generalId: 'gen_mustafa_pasha', cityId: 'city_buersa', generalName: '穆斯塔法帕夏', portrait: '/assets/TURKS/gen_mustafa_pasha.webp', eliteName: '苏丹西帕希', eliteTier: 1 },
        // 🔴 [2026-10-20 经典战规则] 苏莱曼大帝＝奥斯曼苏丹（1566 锡盖特堡军营中病逝）→ 布尔萨（TURKS）；帝国时代土耳其军团；立绘留空
        { generalId: 'gen_suleiman', cityId: 'city_aidiernei', generalName: '苏莱曼', portrait: '/assets/TURKS/gen_suleiman.webp', legionName: '帝国时代苏丹亲兵军团', eliteName: '苏丹火枪旅', eliteTier: 1 },

        { generalId: 'osman_mehmed_ii', cityId: 'city_aidiernei', generalName: '穆罕默德二世', portrait: '/assets/TURKS/osman_mehmed_ii.webp' , eliteName: '耶尼切里', eliteTier: 0 },

        // 🔴 [2026-10-20 经典战规则] 巴耶济德一世＝奥斯曼苏丹（1402 安卡拉被帖木儿击败俘死）→ 布尔萨（TURKS）；城堡时代加齐突骑军团；立绘留空

        { generalId: 'gen_bayezid_i', cityId: 'city_buersa', generalName: '巴耶济德一世', portrait: '/assets/TURKS/gen_bayezid_i.webp', eliteName: '雷霆西帕希', eliteTier: 2 },

        { generalId: 'gen_mehmed_giray', factionId: 'osman', cityId: 'city_akeman', generalName: '迈赫迈德', portrait: '/assets/TURKS/gen_mehmed_giray.webp', eliteName: '鞑靼骑兵', eliteTier: 3 },

        { generalId: 'gen_osman_i', factionId: 'osman', cityId: 'city_seyute', generalName: '奥斯曼一世', portrait: '/assets/TURKS/gen_osman_i.webp', eliteName: '土耳其征服者', eliteTier: 4 },

        { generalId: 'lumiliya_lalashahin', factionId: 'osman', cityId: 'city_aidiernei', generalName: '拉拉沙欣', portrait: '/assets/TURKS/lumiliya_lalashahin.webp', eliteName: '阿肯哲轻骑', eliteTier: 2 },

        { generalId: 'gen_barbarossa', factionId: 'osman', cityId: 'city_aerjier', generalName: '巴巴罗萨', portrait: '/assets/TURKS/babali_babaluosa.webp', eliteName: '巴巴里舰队', eliteTier: 2 },

        { generalId: 'gen_dragut', factionId: 'osman', cityId: 'city_deliboli', generalName: '德拉古特', portrait: '/assets/TURKS/telibolisi_delagute.webp', eliteName: '巴巴里舰队', eliteTier: 2 },

        { generalId: 'bfe_suleiman_pasha', factionId: 'osman', cityId: 'city_aidiernei', generalName: '苏莱曼帕夏', portrait: '/assets/TURKS/bfe_suleiman_pasha.webp', eliteName: '埃迪尔内骑兵', eliteTier: 4 },
        { generalId: 'osman_selim', factionId: 'osman', cityId: 'city_buersa', generalName: '冷酷者塞利姆', portrait: '/assets/TURKS/osman_selim.webp', eliteName: '苏丹火枪旅', eliteTier: 1 },
        { generalId: 'bfe_kehaya_mustafa', factionId: 'osman', cityId: 'city_aidiernei', generalName: '穆斯塔法', portrait: '/assets/TURKS/bfe_kehaya_mustafa.webp', eliteName: '奥斯曼精兵', eliteTier: 4 },   // [2026-10-31 键名订正：osman_morae → osman]
    
        { generalId: 'osman_gen_672', factionId: 'osman', cityId: 'city_baba_vida', generalName: '梅齐德贝伊', portrait: '/assets/TURKS/osman_gen_672.webp', eliteName: '奥斯征战锐卒', eliteTier: 4 },
        { generalId: 'osman_gen_673', factionId: 'osman', cityId: 'city_sofia', generalName: '卡西姆帕夏', portrait: '/assets/TURKS/osman_gen_673.webp', eliteName: '奥斯征战锐卒', eliteTier: 4 },
        { generalId: 'osman_gen_674', factionId: 'osman', cityId: 'city_aidiernei', generalName: '穆拉德二世', portrait: '/assets/TURKS/osman_gen_674.webp', eliteName: '奥斯曼近卫', eliteTier: 1 },
        { generalId: 'osman_gen_679', factionId: 'osman', cityId: 'city_belgrade', generalName: '阿里贝伊', portrait: '/assets/TURKS/osman_gen_679.webp', eliteName: '奥斯征战锐卒', eliteTier: 4 },
        { generalId: 'osman_gen_713', factionId: 'osman', cityId: 'city_budapeisi', generalName: '科普律吕艾哈迈德', portrait: '/assets/TURKS/osman_gen_713.webp', eliteName: '威尼斯围城', eliteTier: 2 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「科普律吕·法齐尔·艾哈迈德帕夏」
        { generalId: 'osman_gen_714', factionId: 'osman', cityId: 'city_khotyn', generalName: '侯赛因帕夏', portrait: '/assets/TURKS/osman_gen_714.webp', eliteName: '奥斯征战锐卒', eliteTier: 4 },
        { generalId: 'osman_gen_717', factionId: 'osman', cityId: 'city_belgrade', generalName: '萨里苏莱曼帕夏', portrait: '/assets/TURKS/osman_gen_717.webp', eliteName: '奥斯征战锐卒', eliteTier: 4 },
        { generalId: 'osman_gen_720', factionId: 'osman', cityId: 'city_belgrade', generalName: '易卜拉欣帕夏', portrait: '/assets/TURKS/osman_gen_720.webp', eliteName: '奥斯征战锐卒', eliteTier: 4 },
        { generalId: 'osman_gen_722', factionId: 'osman', cityId: 'city_belgrade', generalName: '科普律吕穆斯塔法', portrait: '/assets/TURKS/osman_gen_722.webp', eliteName: '塞克班火枪营', eliteTier: 2 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「科普律吕·法齐尔·穆斯塔法帕夏」；[2026-12-28 改精锐番号：原「维也纳远征」含特指据点且不符史实，改 17 世纪各地帕夏大量招募的火枪雇佣兵「塞克班火枪营」（Sekban，不是常备军）T2]
    ],

    sailiugu: [
        { generalId: 'bfe3_23', cityId: 'city_antiejiya', generalName: '塞隆', portrait: '/assets/MACEDONIAN/bfe3_23.webp', eliteName: '安条克长矛兵', eliteTier: 4 },
        // 🔴 [2026-10-20 主人令] 塞琉古一世＝塞琉古帝国开国君主（前301 伊普苏斯破安提柯）→ 安提俄基亚（ORIE）；古典时代近东军团；立绘留空
        { generalId: 'gen_seleucus_i', cityId: 'city_antiejiya', generalName: '塞琉古', portrait: '/assets/MACEDONIAN/gen_seleucus_i.webp' , eliteName: '安条克银盾兵', eliteTier: 1},

        { generalId: 'sailiugu_antiaoke', cityId: 'city_antiejiya', generalName: '安条克', portrait: '/assets/MACEDONIAN/sailiugu_antiaoke.webp', eliteName: '塞琉古铁甲骑', eliteTier: 2 },

        // 名将双身份：安条克一世（据点武将＋剧本敌将）

        { generalId: 'bfe3_6', cityId: 'city_antiejiya', generalName: '安条克一世', portrait: '/assets/MACEDONIAN/bfe3_6.webp' , eliteName: '叙利亚战象', eliteTier: 3},

        // 🔴 [2026-10-20 经典战规则] 雅吉西扬＝安条克城守将（1098 十字军围城时被杀）→ 安提俄基亚·塞尔柱；普将；封建×ORIE＝封建时代哈里发军团；立绘留空

        { generalId: 'bfe_andragoras', factionId: 'sailiugu', cityId: 'city_nisa', generalName: '安德拉戈拉斯', portrait: '/assets/MACEDONIAN/bfe_andragoras.webp', eliteName: '尼萨铁骑', eliteTier: 3 },
    
        { generalId: 'sailiugu_gen_71', factionId: 'sailiugu', cityId: 'city_hamadan', generalName: '克莱奥梅尼', portrait: '/assets/MACEDONIAN/sailiugu_gen_71.webp', eliteName: '塞琉征战锐卒', eliteTier: 4 },
        { generalId: 'sailiugu_gen_72', factionId: 'sailiugu', cityId: 'city_antiejiya', generalName: '德米特里二世', portrait: '/assets/MACEDONIAN/sailiugu_gen_72.webp', eliteName: '塞琉征战锐卒', eliteTier: 4 },
        { generalId: 'sailiugu_shouling', factionId: 'sailiugu', cityId: 'city_antiejiya', generalName: '塞琉古帝国武将', portrait: '/assets/MACEDONIAN/sailiugu_shouling.webp', eliteName: '塞琉卫戍锐卒', eliteTier: 4 },   // 原写「塞琉古帝国主将」
    ],

    womaya: [
        { generalId: 'gen_uqba', factionId: 'womaya', cityId: 'city_kailuwan', generalName: '乌克巴', portrait: '/assets/ORIE/aguelabu_aokeba.webp', eliteName: '凯鲁万圣战骑', eliteTier: 2 },   // 🔴 [2026-11-08 主人令「必须符合历史」] 乌克巴·本·纳菲＝倭马亚王朝的伊夫里奇亚总督（622–683，塔胡达阵亡），不是 9 世纪的阿格拉布；据点仍凯鲁万（他 670 年所建，文化随据点 BERBER），军团＝封建×柏柏尔（womaya 时代 feudal）
        { generalId: 'womaya_hubayra', factionId: 'womaya', cityId: 'city_damasikusi', generalName: '胡拜拉', portrait: '/assets/ORIE/womaya_hubayra.webp', eliteName: '叙利亚重装骑兵', eliteTier: 3 },
        { generalId: 'bfe2_rezin', cityId: 'city_damasikusi', generalName: '利汛', portrait: '/assets/ORIE/bfe2_rezin.webp', factionId: 'yalan', eliteName: '亚兰战车', eliteTier: 3 },   // 按史：亚兰-大马士革王国以战车兵著称（前 853 卡卡之战、前 732 亚兰亡于亚述）；普将 T4,

        { generalId: 'womaya_muaweiye', cityId: 'city_damasikusi', generalName: '穆阿维叶', portrait: '/assets/ORIE/womaya_muaweiye.webp', eliteName: '叙利亚骑兵', eliteTier: 3 },

        // 🔴 [2026-10-20 主人令「把剩下4位缺的敌将新建为据点武将」] 经典战敌将·名将双身份（立绘留空，走回落）

        { generalId: 'womaya_abdrahman', cityId: 'city_cordoba', factionId: 'womaya', generalName: '拉赫曼', portrait: '/assets/ORIE/womaya_abdrahman.webp', eliteName: '安达卢斯骑兵', eliteTier: 1 },   // 🔴 [2026-11-13 按史] 732 图尔之战率安达卢斯阿拉伯—柏柏尔骑兵，早于后倭马亚（756），不用「后倭马亚骑」

        { generalId: 'alabo_qiyade', factionId: 'womaya', cityId: 'city_bashila', generalName: '齐亚德', portrait: '/assets/ORIE/alabo_qiyade.webp', eliteName: '巴士拉沙姆卫', eliteTier: 4 },

        { generalId: 'womaya_musa', factionId: 'womaya', cityId: 'city_damasikusi', generalName: '穆萨伊本奴萨尔', portrait: '/assets/ORIE/womaya_musa.webp', eliteName: '凯鲁万阿拉伯', eliteTier: 3 },
    
        { generalId: 'womaya_gen_472', factionId: 'womaya', cityId: 'city_merv', generalName: '奥斯曼马苏德', portrait: '/assets/ORIE/womaya_gen_472.webp', eliteName: '倭马征战锐卒', eliteTier: 4 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「奥斯曼·伊本·马苏德」
        { generalId: 'womaya_gen_474', factionId: 'womaya', cityId: 'city_merv', generalName: '屈底波', portrait: '/assets/ORIE/womaya_gen_474.webp', eliteName: '呼罗珊锐骑', eliteTier: 1 },
        { generalId: 'womaya_gen_489', factionId: 'womaya', cityId: 'city_merv', generalName: '朱奈德', portrait: '/assets/ORIE/womaya_gen_489.webp', eliteName: '倭马征战锐卒', eliteTier: 4 },
        { generalId: 'womaya_gen_490', factionId: 'womaya', cityId: 'city_lanshi', generalName: '阿萨德', portrait: '/assets/ORIE/womaya_gen_490.webp', eliteName: '河中远征骑', eliteTier: 2 },
    ],

    xibolai: [

        { generalId: 'xibolai_dawei', cityId: 'city_yelusaleng', generalName: '大卫', portrait: '/assets/ORIE/xibolai_dawei.webp', eliteName: '犹太勇士', eliteTier: 2 },

        // 2026-10-20 主人令「有名字的武将也可以安置据点」：名将双身份（据点武将＋剧本敌将）

        { generalId: 'bfe3_1', cityId: 'city_yelusaleng', generalName: '西底家', portrait: '/assets/ORIE/bfe3_1.webp' , eliteName: '犹大守军', eliteTier: 4},

        // 🔴 [2026-10-20 主人令「人物该是谁就是谁」] 哈斯蒙尼王朝的阿里斯托布鲁斯二世（前65年阿雷塔斯围耶路撒冷的守方）

    ],

    yelusalengwg: [
        { generalId: 'gaolu_reynald', factionId: 'yelusalengwg', cityId: 'city_ake', generalName: '沙蒂永的雷纳德', portrait: '/assets/FRANKS/gaolu_reynald.webp', eliteName: '外约旦骑士', eliteTier: 3 },   // 🔴 [2026-11-13 重复错挂修复] 耶路撒冷王国外约旦领主（卡拉克），1187 哈丁之战随军自塞佛里斯（近阿卡）出发

        { generalId: 'gen_baodewen_iv', cityId: 'city_ake', generalName: '鲍德温四世', portrait: '/assets/FRANKS/gen_baodewen_iv.webp', eliteName: '圣城十字骑', eliteTier: 2 },

        // 2026-10-20：鲍德温一世（1058–1118，埃德萨伯爵、耶路撒冷国王）→ 耶路撒冷王国（阿卡）；FRANKS×城堡＝法兰西骑士军团

        { generalId: 'aosiruowen_baodewen', cityId: 'city_ake', generalName: '鲍德温一世', portrait: '/assets/FRANKS/aosiruowen_baodewen.webp', eliteName: '圣城十字骑', eliteTier: 2 },

        // 🔴 [2026-10-20 经典战规则] 阿马尔里克＝耶路撒冷王（1167 巴班之战十字军主帅）→ 阿卡·耶路撒冷王国；普将；封建×法兰克＝封建时代法兰克军团；立绘留空

        { generalId: 'yelusalengwg_amalric', cityId: 'city_ake', generalName: '阿马尔里克', portrait: '/assets/FRANKS/yelusalengwg_amalric.webp', eliteName: '圣墓骑士', eliteTier: 4 },

    
        { generalId: 'yelusalengwg_gen_627', factionId: 'yelusalengwg', cityId: 'city_ake', generalName: '瓦尔特四世', portrait: '/assets/FRANKS/yelusalengwg_gen_627.webp', eliteName: '耶路征战锐卒', eliteTier: 4 },
        { generalId: 'yelusalengwg_shouling', factionId: 'yelusalengwg', cityId: 'city_ake', generalName: '耶路撒冷王国武将', portrait: '/assets/FRANKS/yelusalengwg_shouling.webp', eliteName: '耶路卫戍锐卒', eliteTier: 4 },   // 原写「耶路撒冷王国主将」
    ],

    shengdian_qishi: { generalId: 'shengdian_qishi_demolai', cityId: 'city_kolossi', generalName: '莫莱', portrait: '/assets/FRANKS/shengdian_qishi_demolai.webp', eliteName: '圣殿骑士', eliteTier: 2 },

    maerta_qishi: [

        { generalId: 'gen_villaret', factionId: 'maerta_qishi', cityId: 'city_rhodes', generalName: '维拉雷', portrait: '/assets/LATIN/gen_villaret.webp', eliteName: '黑袍锐卫', eliteTier: 4 },

    
        { generalId: 'maerta_qishi_gen_693', factionId: 'maerta_qishi', cityId: 'city_rhodes', generalName: '菲利普德维利耶', portrait: '/assets/LATIN/maerta_qishi_gen_693.webp', eliteName: '圣约中军精骑', eliteTier: 3 },
    ],

    aiji: [

        { generalId: 'aiji_neiketaneibu', cityId: 'city_peiluximu', generalName: '内克塔内布', portrait: '/assets/ORIE/aiji_neiketaneibu.webp', eliteName: '埃及战车兵', eliteTier: 2 },

        // 🔴 [2026-10-20 经典战剧情] 普萨美提克三世＝前525 佩鲁西姆之战埃及末代法老（被冈比西斯击败）→ 孟菲斯·埃及；普将；立绘留空

        { generalId: 'aiji_psamtik_iii', cityId: 'city_mengfeisi', generalName: '普萨美提克三世', portrait: '/assets/ORIE/aiji_psamtik_iii.webp' , eliteName: '孟菲斯雇佣卫', eliteTier: 4 },   // 🔴 26 王朝法老军含希腊雇佣兵（原配「麦查伊军」是新王国前的努比亚兵）

        { generalId: 'ameng_jisi', factionId: 'aiji', cityId: 'city_xiwa', generalName: '阿曼阿托', portrait: '/assets/ORIE/ameng_jisi.webp', eliteName: '埃及步兵', eliteTier: 4 },

        { generalId: 'baihaliye_djedkhonsu', factionId: 'aiji', cityId: 'city_baihaliye', generalName: '杰德孔苏', portrait: '/assets/ORIE/baihaliye_djedkhonsu.webp', eliteName: '埃及步兵', eliteTier: 4 },

        { generalId: 'dibisi_tahaerka', cityId: 'city_mengfeisi', generalName: '塔哈尔卡', portrait: '/assets/ORIE/dibisi_tahaerka.webp', factionId: 'aiji', eliteName: '埃及战车兵', eliteTier: 2 },

        { generalId: 'gen_perdiccas', cityId: 'city_salonica', generalName: '佩尔狄卡斯', portrait: '/assets/MACEDONIAN/gen_perdiccas.webp', factionId: 'maqidun' , eliteName: '步战伙友', eliteTier: 3 },

    ],

    tuolemi: [
        { generalId: 'tuolemi_tuolemi', cityId: 'city_yalishanda', generalName: '托勒密一世', portrait: '/assets/MACEDONIAN/tuolemi_tuolemi.webp', eliteName: '托勒密王家军', eliteTier: 2 },
        { generalId: 'bfe3_19', cityId: 'city_yalishanda', generalName: '斯科帕斯', portrait: '/assets/MACEDONIAN/bfe3_19.webp', eliteName: '托勒密屯田矛兵', eliteTier: 4 },

        { generalId: 'beileinisi_tuolemiershi', factionId: 'tuolemi', cityId: 'city_yalishanda', generalName: '托勒密二世', portrait: '/assets/MACEDONIAN/beileinisi_tuolemiershi.webp', eliteName: '托勒密屯田矛兵', eliteTier: 4 },

        { generalId: 'maermajika_paraetos', factionId: 'maqidun', cityId: 'city_matelugang', generalName: '帕拉伊托斯', portrait: '/assets/MACEDONIAN/maermajika_paraetos.webp', eliteName: '马特鲁港戍兵', eliteTier: 4 },

    
        { generalId: 'tuolemi_gen_92', factionId: 'tuolemi', cityId: 'city_yalishanda', generalName: '托勒密十三世', portrait: '/assets/MACEDONIAN/tuolemi_gen_92.webp', eliteName: '托勒征战锐卒', eliteTier: 4 },
        { generalId: 'tuolemi_gen_93', factionId: 'tuolemi', cityId: 'city_yalishanda', generalName: '阿基拉斯', portrait: '/assets/MACEDONIAN/tuolemi_gen_93.webp', eliteName: '托勒征战锐卒', eliteTier: 4 },
        { generalId: 'tuolemi_gen_94', factionId: 'tuolemi', cityId: 'city_yalishanda', generalName: '克娄巴特拉七世', portrait: '/assets/MACEDONIAN/tuolemi_gen_94.webp', eliteName: '托勒征战锐卒', eliteTier: 4 },
    ],

    jialedi: [
        { generalId: 'bfe2_yahdun_lim', cityId: 'city_anate', generalName: '亚赫敦林', portrait: '/assets/ORIE/bfe2_yahdun_lim.webp', factionId: 'mari_ancient', eliteName: '马里戍卒', eliteTier: 4 },   // 🔴 [2026-10-25] 补精锐：马里城邦戍兵（T4 存在之兵）
        { generalId: 'bfe2_nidintu_bel', cityId: 'city_babilun', generalName: '尼丁图贝尔', portrait: '/assets/ORIE/bfe2_nidintu_bel.webp', eliteName: '迦勒底步兵', eliteTier: 4 },
        { generalId: 'bfe2_enlil_nadin_ahi', factionId: 'jiaxite', cityId: 'city_babilun', generalName: '恩利尔纳丁', portrait: '/assets/ORIE/bfe2_enlil_nadin_ahi.webp', eliteName: '加喜特步兵', eliteTier: 4 },
        { generalId: 'jialedi_nibujianisa', cityId: 'city_wuluke', generalName: '尼布甲尼撒', portrait: '/assets/ORIE/jialedi_nibujianisa.webp', eliteName: '新巴比伦战车', eliteTier: 2 },
        { generalId: 'bfe2_nabonidus', cityId: 'city_babilun', generalName: '那波尼德', portrait: '/assets/ORIE/bfe2_nabonidus.webp', eliteName: '迦勒底步兵', eliteTier: 4 },
    ],

    paermila: [
        { generalId: 'paermila_zhinuobiya', cityId: 'city_tademoer', generalName: '芝诺比娅', portrait: '/assets/ORIE/paermila_zhinuobiya.webp', eliteName: '帕尔米拉弓骑', eliteTier: 3 },
        { generalId: 'paermila_gen_296', factionId: 'paermila', cityId: 'city_tademoer', generalName: '奥登纳图斯', portrait: '/assets/ORIE/paermila_gen_296.webp', eliteName: '帕尔米拉骑', eliteTier: 1 },
        { generalId: 'paermila_gen_301', factionId: 'paermila', cityId: 'city_tademoer', generalName: '扎拜', portrait: '/assets/ORIE/paermila_gen_301.webp', eliteName: '塔德莫尔骑', eliteTier: 2 },
        { generalId: 'paermila_gen_302', factionId: 'paermila', cityId: 'city_tademoer', generalName: '阿普萨尤斯', portrait: '/assets/ORIE/paermila_gen_302.webp', eliteName: '帕尔征战锐卒', eliteTier: 4 },
        { generalId: 'paermila_gen_303', factionId: 'paermila', cityId: 'city_yalishanda', generalName: '菲尔穆斯', portrait: '/assets/ORIE/paermila_gen_303.webp', eliteName: '帕尔征战锐卒', eliteTier: 4 },
    ],

    abasi: [

        { generalId: 'abasi_mansuer', cityId: 'city_bageda', generalName: '曼苏尔', portrait: '/assets/ORIE/abasi_mansuer.webp', eliteName: '阿拔斯黑卫', eliteTier: 2 },

        // 🔴 [2026-10-20 经典战规则] 穆斯塔西姆＝阿拔斯末代哈里发（1258 巴格达被旭烈兀攻陷）→ 巴格达·阿拔斯；普将；立绘留空

        { generalId: 'abasi_mustasim', cityId: 'city_bageda', generalName: '穆斯塔西姆', portrait: '/assets/ORIE/abasi_mustasim.webp', eliteName: '阿布纳', eliteTier: 2 },

        // 🔴 [2026-10-20 经典战规则] 穆瓦法克＝阿拔斯摄政、876 代尔阿库勒之战击败萨法尔军主帅 → 巴格达·阿拔斯；名将；立绘留空

        { generalId: 'abasi_muwafake', cityId: 'city_bageda', generalName: '穆瓦法克', portrait: '/assets/ORIE/abasi_muwafake.webp', eliteName: '阿拔斯黑卫', eliteTier: 2 },

        { generalId: 'samaila_muataisuimu', factionId: 'abasi', cityId: 'city_samaila', generalName: '穆阿台绥姆', portrait: '/assets/ORIE/samaila_muataisuimu.webp', eliteName: '萨迈拉突骑', eliteTier: 2 },

        { generalId: 'youfaladi_yehaiya', factionId: 'abasi', cityId: 'city_anate', generalName: '巴尔马克', portrait: '/assets/ORIE/youfaladi_yehaiya.webp', eliteName: '阿布纳', eliteTier: 2 },

        { generalId: 'bfe_abdullah_ali', factionId: 'abasi', cityId: 'city_damasikusi', generalName: '阿卜杜拉', portrait: '/assets/ORIE/bfe_abdullah_ali.webp', eliteName: '大扎卜黑衣卫', eliteTier: 3 }, // 754 尼西比斯叛乱所部
        { generalId: 'abasi_imam', factionId: 'abasi', cityId: 'city_bageda', generalName: '伊玛目', portrait: '/assets/ORIE/abasi_imam.webp', eliteName: '巴格达卫兵', eliteTier: 4 },
    
        { generalId: 'abasi_gen_491', factionId: 'abasi', cityId: 'city_samaerhan', generalName: '齐亚德萨利赫', portrait: '/assets/ORIE/abasi_gen_491.webp', eliteName: '怛罗斯黑衣', eliteTier: 1 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「齐亚德·伊本·萨利赫」
        { generalId: 'abasi_gen_583', factionId: 'abasi', cityId: 'city_bageda', generalName: '伊本穆斯利马', portrait: '/assets/ORIE/abasi_gen_583.webp', eliteName: '阿拔征战锐卒', eliteTier: 4 },
    ],

    xikesuosi: [

        { generalId: 'xikesuosi_samutike', factionId: 'aiji', cityId: 'city_mengfeisi', generalName: '萨姆提克', portrait: '/assets/ORIE/xikesuosi_samutike.webp', eliteName: '埃及步兵', eliteTier: 4 },

        { generalId: 'xikesuosi_salidi', cityId: 'city_awalisi', generalName: '萨利蒂', portrait: '/assets/ORIE/xikesuosi_salidi.webp', eliteName: '喜克步兵', eliteTier: 4 },

    ],

    yashu: [
        { generalId: 'bfe2_sin_shar_ishkun', cityId: 'city_niniwei', generalName: '伊什昆', portrait: '/assets/ORIE/bfe2_sin_shar_ishkun.webp', eliteName: '亚述步兵', eliteTier: 4 },
        { generalId: 'bfe2_shalmaneser_iii', cityId: 'city_niniwei', generalName: '沙尔马那塞尔三世', portrait: '/assets/ORIE/bfe2_shalmaneser_iii.webp', eliteName: '亚述步兵', eliteTier: 4 },
        { generalId: 'yashu_saergong', cityId: 'city_niniwei', generalName: '萨尔贡', portrait: '/assets/ORIE/yashu_saergong.webp', eliteName: '亚述战车兵', eliteTier: 2 },
        { generalId: 'bfe2_esarhaddon', cityId: 'city_tuile', generalName: '以撒哈顿', portrait: '/assets/ORIE/bfe2_esarhaddon.webp', eliteName: '亚述战车兵', eliteTier: 2 },

        { generalId: 'guyashu_tigelate', factionId: 'yashu', cityId: 'city_yashucheng', generalName: '提格拉特', portrait: '/assets/ORIE/guyashu_tigelate.webp', eliteName: '亚述战车兵', eliteTier: 2 },
        { generalId: 'guyashu_shamushi', factionId: 'yashu', cityId: 'city_yashucheng', generalName: '沙姆希阿达', portrait: '/assets/ORIE/guyashu_shamushi.webp', eliteName: '亚述战车兵', eliteTier: 2 },

    ],

    mamuluke: [   // 精锐改名（2026-11-07）：原「巴赫里马穆鲁克」7 字超长；拜巴尔斯出自 Bahriyya（河洲马穆鲁克）系，留音译、去长通称
        { generalId: 'mamuluke_baibaisi', cityId: 'city_damasikusi', generalName: '拜巴尔斯', portrait: '/assets/ORIE/mamuluke_baibaisi.webp', eliteName: '巴赫里近卫骑', eliteTier: 0 },
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'maidina_kuerdi', factionId: 'mamuluke', cityId: 'city_jida', generalName: '库尔迪', portrait: '/assets/ORIE/maidina_kuerdi.webp', eliteName: '吉达红海卫兵', eliteTier: 4 },
    
        { generalId: 'mamuluke_gen_630', factionId: 'mamuluke', cityId: 'city_mengfeisi', generalName: '伊兹丁艾伊巴克', portrait: '/assets/ORIE/mamuluke_gen_630.webp', eliteName: '马穆中军精骑', eliteTier: 3 },
        { generalId: 'mamuluke_gen_688', factionId: 'mamuluke', cityId: 'city_alepo', generalName: '坎苏古里', portrait: '/assets/ORIE/mamuluke_gen_688.webp', eliteName: '马穆征战锐卒', eliteTier: 4 },
        { generalId: 'mamuluke_gen_689', factionId: 'mamuluke', cityId: 'city_mengfeisi', generalName: '图曼贝伊二世', portrait: '/assets/ORIE/mamuluke_gen_689.webp', eliteName: '马穆征战锐卒', eliteTier: 4 },
    ],

    midi: [
        // 🔴 [2026-11-13 主人授权补开篇武将] 编年史第一段第 1—3 棒
        { generalId: 'midi_astyages', factionId: 'midi', cityId: 'city_hamadan', generalName: '阿斯提阿格斯', portrait: '/assets/PERSIAN/midi_astyages.webp', eliteName: '米底步兵', eliteTier: 4 },   // 米底末王，前550 自埃克巴坦那亲征居鲁士，帕萨尔加德兵败被擒（那波尼德编年史；希罗多德 I.127–128）
        { generalId: 'midi_cyaxares', factionId: 'midi', cityId: 'city_hamadan', generalName: '基亚克萨雷斯', portrait: '/assets/PERSIAN/midi_cyaxares.webp', eliteName: '米底王室矛兵', eliteTier: 3 },   // 🔴 [2026-12-24 晋级赛补第五将] 前612年攻陷尼尼微
        { generalId: 'midi_gaumata', factionId: 'midi', cityId: 'city_hamadan', generalName: '高墨达', portrait: '/assets/PERSIAN/midi_gaumata.webp', eliteName: '米底步兵', eliteTier: 4 },   // 米底祭司（玛哥斯），前522 冒称巴尔迪亚篡位，据米底锡卡亚乌瓦提什堡被大流士所诛（贝希斯敦铭文 §11–13）
        { generalId: 'midi_phraortes', factionId: 'midi', cityId: 'city_hamadan', generalName: '弗拉奥尔特斯', portrait: '/assets/PERSIAN/midi_phraortes.webp', eliteName: '米底步兵', eliteTier: 4 },   // 自称基亚克萨雷斯后裔起兵复米底，前521 昆杜鲁什败于大流士，于埃克巴坦那受刑（贝希斯敦铭文 §24–32）

        { generalId: 'midi_daiaokaisi', cityId: 'city_hamadan', generalName: '戴奥凯斯', portrait: '/assets/PERSIAN/midi_daiaokaisi.webp', eliteName: '米底步兵', eliteTier: 4 },

        // 🔴 [2026-10-20] 原「科塞亚」无城战役势力已删；守将卡什提利亚什改挂米底，精锐仍用「科塞亚山兵」T4

    ],

    // 🔴 [2026-09-12 主人「什么玩意，看历史啊」] 阿契美尼德的武将改正为 **大流士三世**：

    //    ① 史实：亚历山大东征（前334–330）时期在位的大王就是大流士三世，伊苏斯/高加米拉的主帅都是他；

    //    ② 项目自己的数据早就是这么认的 —— `GeneralCenturies` 里 `'daliushi_iii': -4, // 大流士 · aqimeinide · 波斯波利斯`；

    //       原先那条 `aqimeinide_daliushi` 世纪是 **-6（＝大流士一世）**，挂到伊苏斯上就是错人 ✗。

    //    ⚠️ 立绘这一行是**恢复我此前误删的原绑定**（删 boluosi 时连带删掉的 `daliushi_iii` 档案里就是这张图），

    //       不是我新分配立绘；要换图直接改这一行。

    // 🔴 [2026-09-12 主人「据点：波斯波利斯（29.93,52.89）· 阿契美尼德 · 旗号阿契 · 精锐长生军 T2

    //    —— **武将是大流士一世**，你怎么给我搞没了」]

    //    **数组第一个 = 该势力守将 = 显示在据点上的那位** → 必须是 **大流士一世**（波斯波利斯的营建者，原配置）✓

    //    大流士三世放第二位：他**不在据点上显示**，只供**剧本调用**（伊苏斯/高加米拉主帅 =

    //    `defenderGeneralId: 'daliushi_iii'` ✓）—— 这正是主人取消「一势力一将」的用意 ✓。

    aqimeinide: [
        // 🔴 [2026-11-13 主人授权补开篇武将] 编年史第一段第 1—3 棒
        { generalId: 'aqimeinide_mazares', factionId: 'aqimeinide', cityId: 'city_sifaerde', generalName: '马扎雷斯', portrait: '/assets/PERSIAN/aqimeinide_mazares.webp', eliteName: '波斯骑兵', eliteTier: 3 },   // 米底人，居鲁士部将；前546 自撒狄出兵平帕克提亚斯之乱，攻破普里埃内，旋病卒（希罗多德 I.156–161）
        { generalId: 'aqimeinide_gobryas', factionId: 'aqimeinide', cityId: 'city_bageda', generalName: '戈布里亚斯', portrait: '/assets/PERSIAN/aqimeinide_gobryas.webp', eliteName: '波斯骑兵', eliteTier: 3 },   // 古提乌姆总督乌格巴鲁，前539 俄庇斯战后率军入巴比伦，同年卒（那波尼德编年史 III.15–22）
        { generalId: 'aqimeinide_megabazus', factionId: 'aqimeinide', cityId: 'city_teluoyi', generalName: '梅加巴佐斯', portrait: '/assets/PERSIAN/aqimeinide_megabazus.webp', eliteName: '赫勒斯滂铁骑', eliteTier: 3 },   // 大流士自塞斯托斯渡赫勒斯滂东归后留其统军，前512 征服佩林索斯、色雷斯与佩奥尼亚（希罗多德 IV.143–144、V.1–15）
        { generalId: 'aqimeinide_artaphernes_younger', factionId: 'aqimeinide', cityId: 'city_adana', generalName: '小阿尔塔弗涅斯', portrait: '/assets/PERSIAN/aqimeinide_artaphernes_younger.webp', eliteName: '波斯骑兵', eliteTier: 3 },   // 撒狄总督阿尔塔弗涅斯之子，前490 与达提斯共统远征军，自奇里乞亚阿勒伊昂平原集结出征，马拉松战败（希罗多德 VI.94–95、VI.119）
        { generalId: 'aqimeinide_megabates', factionId: 'aqimeinide', cityId: 'city_miletus', generalName: '梅加巴特斯', portrait: '/assets/PERSIAN/aqimeinide_megabates.webp', eliteName: '腓尼基舟师', eliteTier: 3 },   // 前499 统波斯舰队自米利都出征纳克索斯，围城四月无功（希罗多德 V.32–34）
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'zhalange_barsaentes', factionId: 'aqimeinide', cityId: 'city_zhalange', generalName: '巴尔塞恩特斯', portrait: '/assets/PERSIAN/zhalange_baersaientesi.webp', eliteName: '锡斯坦步兵', eliteTier: 4 },

        { generalId: 'aqimeinide_aerxitesi', factionId: 'aqimeinide', cityId: 'city_dasijiliweng', generalName: '阿尔西特斯', portrait: '/assets/PERSIAN/aqimeinide_aerxitesi.webp', eliteName: '赫勒斯滂铁骑', eliteTier: 3 },   // 🔴 [2026-11-01 补将·移将] 前334 赫勒斯滂弗里吉亚总督，格拉尼库斯河迎击亚历山大兵败（阿里安 I.12–16）｜格拉尼库斯＝希腊据点、将属波斯→② 移回其总督治所达斯基利翁（同文化 PERSIAN，69km）
        { generalId: 'aqimeinide_daliushi', cityId: 'city_bosibolisi', generalName: '大流士一世', portrait: '/assets/PERSIAN/aqimeinide_daliushi.webp', eliteName: '长生军', eliteTier: 1 },

        { generalId: 'daliushi_iii', cityId: 'city_bosibolisi', generalName: '大流士三世', portrait: '/assets/PERSIAN/daliushi_iii.webp', eliteName: '波斯骑兵', eliteTier: 3 },

        // 公元前330年波斯门战役守帅，立绘按铁律留空走回落、待主人亲自放图分配

        { generalId: 'aqimeinide_aertabazanuosi', cityId: 'city_bosibolisi', generalName: '阿里奥巴赞斯', portrait: '/assets/PERSIAN/aqimeinide_aertabazanuosi.webp', eliteName: '波斯柳条盾兵', eliteTier: 4 },

        { generalId: 'gen_artaphernes', factionId: 'aqimeinide', cityId: 'city_sifaerde', generalName: '阿尔塔弗涅斯', portrait: '/assets/PERSIAN/gen_artaphernes.webp', eliteName: '波斯跨海锐师', eliteTier: 2 },   // 🔴 [2026-11-13 按史] 撒狄总督（希罗多德 V.25），出发据点撒狄
        { generalId: 'bfe2_pharnabazus', factionId: 'aqimeinide', cityId: 'city_kelazuomeinai', generalName: '法那巴佐斯', portrait: '/assets/PERSIAN/bfe2_pharnabazus.webp', eliteName: '波斯柳条盾兵', eliteTier: 4 },

        { generalId: 'mixiya_arsames', factionId: 'aqimeinide', cityId: 'city_dasijiliweng', generalName: '阿萨米斯', portrait: '/assets/PERSIAN/mixiya_arsames.webp', eliteName: '达斯步兵', eliteTier: 4 },
        { generalId: 'bfe3_48', factionId: 'xiongnu', cityId: 'city_guanglu', generalName: '呼韩邪单于', portrait: '/assets/MONGOL/bfe3_48.webp' , eliteName: '匈奴控弦', eliteTier: 3},

        { generalId: 'gen_datis', factionId: 'aqimeinide', cityId: 'city_adana', generalName: '达提斯', portrait: '/assets/PERSIAN/gen_datis.webp', eliteName: '波斯跨海锐师', eliteTier: 2 },   // 🔴 [2026-11-13 按史] 前490 自奇里乞亚阿勒伊昂平原出征（希罗多德 VI.95），出发据点阿达纳

        { generalId: 'panfeiliya_apollonios', factionId: 'sailiugu', cityId: 'city_peierge', generalName: '阿波罗尼奥斯', portrait: '/assets/MACEDONIAN/panfeiliya_apollonios.webp', eliteName: '潘菲利亚盾兵', eliteTier: 4 },

        { generalId: 'aliya_satibazanishi', factionId: 'aqimeinide', cityId: 'city_helate_city', generalName: '萨提巴扎尼斯', portrait: '/assets/PERSIAN/aliya_satibazanishi.webp', eliteName: '波斯骑兵', eliteTier: 3 },   // 赫拉特守将（立绘留空）

        { generalId: 'hekaniya_artabazos', factionId: 'aqimeinide', cityId: 'city_zilakata', generalName: '阿尔塔巴佐斯', portrait: '/assets/PERSIAN/hekaniya_aertabazuosi.webp', eliteName: '波斯骑兵', eliteTier: 3 },

        { generalId: 'xiaofulijiya_aerxitis', factionId: 'aqimeinide', cityId: 'city_dasijiliweng', generalName: '阿尔西提斯', portrait: '/assets/PERSIAN/xiaofulijiya_aerxitis.webp', eliteName: '达斯步兵', eliteTier: 4 },

        { generalId: 'eerbulushi_beisusi', factionId: 'aqimeinide', cityId: 'city_bosibolisi', generalName: '贝苏斯', portrait: '/assets/PERSIAN/eerbulushi_beisusi.webp', eliteName: '巴克特里亚骑', eliteTier: 4 },

        { generalId: 'kamanniya_zongdu', factionId: 'aqimeinide', cityId: 'city_kamanniya', generalName: '阿斯普兰斯', portrait: '/assets/PERSIAN/kamanniyaxingsheng_asipulansi.webp', eliteName: '波斯柳条盾兵', eliteTier: 4 },

        { generalId: 'xuliya_shoujiang', factionId: 'aqimeinide', cityId: 'city_tapusakusi', generalName: '马泽乌斯', portrait: '/assets/PERSIAN/xuliya_shoujiang.webp', eliteName: '波斯骑兵', eliteTier: 3 },

        { generalId: 'bfe_achaemenes', factionId: 'aqimeinide', cityId: 'city_latajiya', generalName: '阿凯门尼斯', portrait: '/assets/PERSIAN/bfe_achaemenes.webp', eliteName: '腓尼基舟师', eliteTier: 3 },
        // 🔴 [2026-11-12 主人令「9 位缺库主角要补」] 哈尔帕古斯（米底/波斯宿将，前550 帕萨尔加德阵前倒戈助居鲁士，前546–前540 平定伊奥尼亚与吕基亚；希罗多德《历史》I.108–130、I.162–177）｜势力 阿契美尼德｜据点 苏萨（PERSIAN 文化；撒狄总督任所在外，按波斯本城锚定）｜普将（五表待补）｜精锐「长生军」T2｜立绘留空
        { generalId: 'aqimeinide_harpagus', factionId: 'aqimeinide', cityId: 'city_sifaerde', generalName: '哈尔帕古斯', portrait: '/assets/PERSIAN/aqimeinide_harpagus.webp', eliteName: '撒狄破阵驼骑', eliteTier: 2 },   // 🔴 [2026-11-13 按史] 马扎雷斯卒后于撒狄接掌兵权征伊奥尼亚（希罗多德 I.162），出发据点撒狄
        { generalId: 'aqimeinide_tigranes', factionId: 'aqimeinide', cityId: 'city_bosibolisi', generalName: '提格拉涅斯', portrait: '/assets/PERSIAN/aqimeinide_tigranes.webp', eliteName: '波斯柳条盾兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 阿契美尼德贵族，前479年米卡列之战主帅阵亡
        { generalId: 'aqimeinide_byzantium_shouling', factionId: 'aqimeinide', cityId: 'city_junshitandingbao', generalName: '阿契美尼德武将', portrait: '/assets/PERSIAN/aqimeinide_byzantium_shouling.webp', eliteName: '米利都卫戍兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前478年波斯驻拜占庭守将；原写「波斯拜占庭守将」
        { generalId: 'aqimeinide_boges', factionId: 'aqimeinide', cityId: 'city_anfeibolisi', generalName: '博格斯', portrait: '/assets/PERSIAN/aqimeinide_boges.webp', eliteName: '埃兰骑手', eliteTier: 4 },   // [2026-11-18 编年史补将] 波斯驻埃伊翁守将，前476年绝粮自焚殉城
        { generalId: 'aqimeinide_tithraustes', factionId: 'aqimeinide', cityId: 'city_bosibolisi', generalName: '提托劳斯特斯', portrait: '/assets/PERSIAN/aqimeinide_tithraustes.webp', eliteName: '波斯骑兵', eliteTier: 3 },   // [2026-11-18 编年史补将] 波斯欧律墨冬水陆主帅，前466年败于客蒙
        { generalId: 'aqimeinide_artabazus', factionId: 'aqimeinide', cityId: 'city_bosibolisi', generalName: '阿尔塔巴左斯', portrait: '/assets/PERSIAN/aqimeinide_artabazus.webp', eliteName: '波斯王室枪骑', eliteTier: 3 },   // [2026-11-18 编年史补将] 波斯贵族统帅，前479年普拉提亚撤退、前450年塞浦路斯战败
        { generalId: 'aqimeinide_artaxerxes_ii', factionId: 'aqimeinide', cityId: 'city_bosibolisi', generalName: '阿尔塔薛西斯二世', portrait: '/assets/PERSIAN/aqimeinide_artaxerxes_ii.webp', eliteName: '波斯金矛王师', eliteTier: 1 },   // [2026-11-18 编年史补将] 阿契美尼德波斯国王，前401年库纳克萨亲临一线破杀小居鲁士
        { generalId: 'aqimeinide_orontes', factionId: 'aqimeinide', cityId: 'city_bosibolisi', generalName: '奥龙特斯', portrait: '/assets/PERSIAN/aqimeinide_orontes.webp', eliteName: '亚美尼亚骑兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 波斯亚美尼亚总督，前400年未能阻截万人长征团
        { generalId: 'aqimeinide_kyprothemis', factionId: 'aqimeinide', cityId: 'city_miletus', generalName: '库普罗忒弥斯', portrait: '/assets/PERSIAN/aqimeinide_kyprothemis.webp', eliteName: '米利都卫戍兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 波斯委任萨摩斯守帅，前365年被雅典提摩修斯攻克
    ],

    sardis_satrapy: [
        { generalId: 'aqimeinide_cyrus_younger', factionId: 'sardis_satrapy', cityId: 'city_sifaerde', generalName: '小居鲁士', portrait: '/assets/GREECE/aqimeinide_cyrus_younger.webp', eliteName: '波斯王室枪骑', eliteTier: 3 },   // [2026-11-22 编年史补将] 阿契美尼德王子、吕底亚总督，前401年自撒狄起兵募希腊雇佣军争位，库纳克萨战死（色诺芬《长征记》I.1–8）
    ],

    sashan: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'yisatisi_falukezhade', factionId: 'sashan', cityId: 'city_yazide', generalName: '法鲁克扎德', portrait: '/assets/SASANIAN/yisatisi_falukezhade.webp', eliteName: '伊利步兵', eliteTier: 4 },
        // 🔴 [2026-10-25 补B] 佩罗泽斯（Perozes，萨珊将领；530 达拉之战战死）｜势力 萨珊｜据点 呼勒万（SASANIAN 文化）｜普将（实败）｜精锐「萨珊铁甲」T4｜立绘留空
        { generalId: 'bfe_perozes', factionId: 'sashan', cityId: 'city_hulewan', generalName: '佩罗泽斯', portrait: '/assets/SASANIAN/bfe_perozes.webp', eliteName: '波斯王卫', eliteTier: 4 },

        { generalId: 'sashan_aerdaxier', cityId: 'city_feiluzhabade', generalName: '阿尔达希尔', portrait: '/assets/SASANIAN/sashan_aerdaxier.webp', eliteName: '萨珊铁甲', eliteTier: 2 },  // 菲鲁扎巴德·萨珊建立者

        // 🔴 [2026-10-20 经典战规则] 卑路斯一世＝萨珊王（459–484，484 赫拉特之战被嚈哒击败身死）→ 菲鲁扎巴德·萨珊；普将；立绘留空

        { generalId: 'sashan_beilusi', cityId: 'city_feiluzhabade', generalName: '卑路斯一世', portrait: '/assets/SASANIAN/sashan_beilusi.webp', eliteName: '波斯具装骑', eliteTier: 3 },

        // 🔴 [2026-10-20 经典战规则] 霍斯劳二世＝萨珊末代雄主（590 借兵复国、596 平巴赫拉姆叛乱、628 被杀），菲鲁扎巴德·萨珊；

        //    名将（借兵复国、收复失地、屡破拜占庭）；军团按「封建×SASANIAN」＝封建时代霍拉桑军团；立绘留空

        { generalId: 'sashan_khosrow_ii', cityId: 'city_hulewan', generalName: '霍斯劳二世', portrait: '/assets/SASANIAN/sashan_khosrow_ii.webp', eliteName: '萨珊重骑', eliteTier: 1 },

        // 🔴 [2026-10-20 经典战剧情] 巴赫拉姆六世＝萨珊叛将、僭位之王（590 击败霍斯劳占泰西封，591 布拉拉通之战被杀）→ 菲鲁扎巴德·萨珊；名将；立绘留空

        { generalId: 'sashan_bahram_vi', factionId: 'mihran', cityId: 'city_leiyi', generalName: '巴赫拉姆六世', portrait: '/assets/SASANIAN/sashan_bahram_vi.webp', eliteName: '米赫兰具装骑', eliteTier: 1 },

        { generalId: 'aba_shapuer', factionId: 'sashan', cityId: 'city_dabulishi', generalName: '沙普尔', portrait: '/assets/SASANIAN/aba_shapuer.webp', eliteName: '萨珊铁甲', eliteTier: 2 },

        { generalId: 'maer_d_bahelamuchubin', factionId: 'sashan', cityId: 'city_pengdi', generalName: '楚宾', portrait: '/assets/SASANIAN/maer_d_bahelamuchubin.webp', eliteName: '萨珊帕亚甘', eliteTier: 3 },

        { generalId: 'shahelude_weisitamu', factionId: 'sashan', cityId: 'city_bistam', generalName: '维斯塔姆', portrait: '/assets/SASANIAN/shahelude_weisitamu.webp', eliteName: '萨珊铁甲', eliteTier: 2 },

        { generalId: 'zhageluosi_guanjiang', factionId: 'aqimeinide', cityId: 'city_hulewan', generalName: '巴赫拉姆', portrait: '/assets/PERSIAN/zhageluosi_guanjiang.webp', eliteName: '呼勒万卫兵', eliteTier: 4 },

        { generalId: 'sashan_khosrow', factionId: 'sashan', cityId: 'city_nishabuer', generalName: '霍斯劳一世', portrait: '/assets/SASANIAN/sashan_khosrow.webp', eliteName: '阿努希尔骑', eliteTier: 1 },
        { generalId: 'sashan_shah', factionId: 'sashan', cityId: 'city_feiluzhabade', generalName: '萨珊武将', portrait: '/assets/SASANIAN/sashan_shah.webp', eliteName: '波斯王卫', eliteTier: 4 },   // 原写「沙阿王」
    
        { generalId: 'bfe_cb_sashan_2', factionId: 'sashan', cityId: 'city_babilun', generalName: '沙普尔二世', portrait: '/assets/SASANIAN/bfe_cb_sashan_2.webp', eliteName: '萨珊重甲骑', eliteTier: 1 },
    ],

    safawei_d: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'xierwan_farukusha', factionId: 'safawei_d', cityId: 'city_baku', generalName: '法鲁克沙', portrait: '/assets/SASANIAN/xierwan_farukusha.webp', eliteName: '希尔万步兵', eliteTier: 4 },

        { generalId: 'safawei_d_abasi', cityId: 'city_yisifahan', generalName: '阿拔斯', portrait: '/assets/SASANIAN/safawei_d_abasi.webp', eliteName: '红头锐军', eliteTier: 1 },
        { generalId: 'safawei_d_imamquli', factionId: 'safawei_d', cityId: 'city_bosibolisi', generalName: '伊玛目库里', portrait: '/assets/SASANIAN/safawei_d_imamquli.webp', eliteName: '法尔斯火枪兵', eliteTier: 3 },   // 🔴 [2026-12-24 晋级赛补第五将] 1622年收复霍尔木兹
        { generalId: 'yilihanguo_yisimeier', factionId: 'safawei_d', cityId: 'city_dabulishi', generalName: '伊斯玛仪一世', portrait: '/assets/SASANIAN/yilihanguo_yisimeier.webp', eliteName: '红头锐军', eliteTier: 1 },   // 按史订正（2026-10-25）：即萨法维沙阿伊斯梅尔一世（1487–1524），原条生卒 1305–1335 与「城堡时代伊儿军团」皆误，已删手写军团走势力时代×据点文化,
        { generalId: 'yilihanguo_kitbuqa', factionId: 'yilihanguo_d', cityId: 'city_zanzhan', generalName: '怯的不花', portrait: '/assets/SASANIAN/yilihanguo_kitbuqa.webp', eliteName: '蒙古精骑', eliteTier: 2 },   // 🔴 [2026-10-28 按史] 怯的不花是旭烈兀伊利汗国的先锋统帅；原挂萨法维（1487 年才建，晚 200 多年，错）。军团同合赞/旭烈兀＝城堡时代伊儿军团

        { generalId: 'safawei_d_tahmasp', factionId: 'safawei_d', cityId: 'city_jiaziwen', generalName: '塔赫马斯普', portrait: '/assets/SASANIAN/safawei_d_tahmasp.webp', eliteName: '加兹温近卫', eliteTier: 2 },   // 萨法维沙阿（1524–1576），1548 迁都加兹温，屡破奥斯曼与乌兹别克（镇守加兹温）
    ],

    sumeier: [

        { generalId: 'sumeier_nabopalasa', factionId: 'jialedi', cityId: 'city_babilun', generalName: '那波帕拉萨', portrait: '/assets/ORIE/sumeier_nabopalasa.webp', eliteName: '迦勒底重战车', eliteTier: 2 },

        { generalId: 'sumeier_zhajixi', cityId: 'city_wuluke', generalName: '扎吉西', portrait: '/assets/ORIE/sumeier_zhajixi.webp', eliteName: '乌鲁克步兵', eliteTier: 4 },

    ],

    ayoubu: [
        // 穆阿扎姆·图兰沙（Al-Mu'azzam Turan-Shah，约1130—1180）：萨拉丁长兄，1173—1174年统军远征也门，攻取萨那与亚丁、开创阿尤布也门支系（按史：伊本·阿西尔《全史》；地方割据战 → 普将）
        { generalId: 'ayoubu_turanshah', factionId: 'ayoubu', cityId: 'city_sanaa', generalName: '图兰沙', portrait: '/assets/ORIE/ayoubu_turanshah.webp', eliteName: '阿尤布步兵', eliteTier: 4 },

        { generalId: 'ayoubu_salaheding', cityId: 'city_damasikusi', generalName: '萨拉丁', portrait: '/assets/ORIE/ayoubu_salaheding.webp', eliteName: '萨拉希亚', eliteTier: 0 },

        // 🔴 [2026-10-20 主人令「把剩下4位缺的敌将新建为据点武将」] 经典战敌将·名将双身份（立绘留空，走回落）

        { generalId: 'ayoubu_lulu', factionId: 'ayoubu', cityId: 'city_suez', generalName: '鲁鲁', portrait: '/assets/ORIE/ayoubu_lulu.webp', eliteName: '埃及红海舟师', eliteTier: 2 }, // 阿尤布埃及红海舰队提督，1183 年自苏伊士（库尔祖姆）出师破红海十字军，按出发点挂苏伊士

    
        { generalId: 'ayoubu_gen_619', factionId: 'ayoubu', cityId: 'city_emesa', generalName: '穆罕默德塔基丁', portrait: '/assets/ORIE/ayoubu_gen_619.webp', eliteName: '阿尤中军精骑', eliteTier: 3 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「穆罕默德·伊本·塔基丁」
        { generalId: 'ayoubu_gen_629', factionId: 'ayoubu', cityId: 'city_damasikusi', generalName: '纳西尔优素福', portrait: '/assets/ORIE/ayoubu_gen_629.webp', eliteName: '阿尤征战锐卒', eliteTier: 4 },
    ],

    // ── 2026-08-04 新增：鲍德温（埃德萨伯国首任伯爵，后为耶路撒冷国王）──

    aosiruowen: { generalId: 'gen_abgar', cityId: 'city_aidesa', generalName: '阿布加尔', portrait: '/assets/ORIE/aosiruowen_abujiaer.webp', eliteName: '奥斯步兵', eliteTier: 4 },

    // 2026-07-27 补：打耳班/以弗所/安卡拉/亚述城 + 苏萨补将

    ailan: [
        { generalId: 'bfe2_mardonius', factionId: 'aqimeinide', cityId: 'city_susa', generalName: '马尔多尼乌斯', portrait: '/assets/PERSIAN/bfe2_mardonius.webp', eliteName: '波斯柳条盾兵', eliteTier: 4 },
        { generalId: 'bfe2_xerxes_i', factionId: 'aqimeinide', cityId: 'city_susa', generalName: '薛西斯一世', portrait: '/assets/PERSIAN/bfe2_xerxes_i.webp', eliteName: '波斯王室枪骑', eliteTier: 3 },

        // 🔴 [2026-10-20 主人令「势力＝武将所在政权」] 居鲁士二世是阿契美尼德帝国建立者（苏萨只是他的都城据点，城归埃兰不动）

        //    → 势力挂「阿契美尼德(aqimeinide)」，不挂埃兰

        // 🔴 [2026-11-13 主人令「武将按事件出发点挂」] 前550年自安善/帕萨尔加德起兵（均在波斯波利斯据点50km内），苏萨前539年后才归波斯
        { generalId: 'ailan_julushi', cityId: 'city_bosibolisi', generalName: '居鲁士二世', portrait: '/assets/PERSIAN/ailan_julushiershi.webp', factionId: 'aqimeinide' , eliteName: '波斯金矛王师', eliteTier: 1 }, // 阿契美尼德开国征服军本部

        // 🔴 [2026-10-20 经典战规则] 冈比西斯二世＝前524 波斯远征锡瓦时的波斯大王（大流士前522才即位）；据点苏萨、势力阿契美尼德；立绘留空

        { generalId: 'gen_cambyses', cityId: 'city_susa', generalName: '冈比西斯二世', portrait: '/assets/PERSIAN/gen_cambyses.webp', factionId: 'aqimeinide' , eliteName: '长生军', eliteTier: 1 }, // 前525 培琉喜阿姆胜埃及、完成征服之本部

        { generalId: 'ailan_shuteluke', cityId: 'city_susa', generalName: '纳克昆特', portrait: '/assets/PERSIAN/ailan_shuteluke.webp', eliteName: '埃兰战车', eliteTier: 3 },

        // 🔴 [2026-10-20] 原「乌克西亚」无城战役势力已删；首领马达泰斯改挂埃兰，精锐仍用「乌克西亚弓」T3

        { generalId: 'wukexiya_madates', factionId: 'aqimeinide', cityId: 'city_susa', generalName: '马达泰斯', portrait: '/assets/PERSIAN/wukexiya_madates.webp', eliteName: '乌克西亚弓手', eliteTier: 3 },

        { generalId: 'lulisitan_shoujiang', factionId: 'aqimeinide', cityId: 'city_yilamu', generalName: '舒特鲁克', portrait: '/assets/PERSIAN/lulisitan_shoujiang.webp', eliteName: '埃兰骑手', eliteTier: 4 },

    ],

    kesa: [
        { generalId: 'kesa_bulan', cityId: 'city_xiemianjieer', generalName: '布兰', portrait: '/assets/CUMAN/kesa_bulan.webp', eliteName: '可萨步兵', eliteTier: 4 },
        { generalId: 'yidier_yidiewang', factionId: 'kesa', cityId: 'city_yidier', generalName: '约瑟夫', portrait: '/assets/CUMAN/yidier_yidiewang.webp', eliteName: '伊蒂尔骑手', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 yidier 块
    ],

    aiaoniya: [
        // 🔴 [2026-11-13 主人授权补开篇武将] 编年史第一段第 3 棒（伊奥尼亚起义）
        { generalId: 'aiaoniya_charopinus', factionId: 'aiaoniya', cityId: 'city_miletus', generalName: '卡罗皮努斯', portrait: '/assets/GREECE/aiaoniya_charopinus.webp', eliteName: '爱奥尼步兵', eliteTier: 4 },   // 阿里斯塔哥拉斯之弟，前498 统米利都军自以弗所上溯奇袭撒狄（希罗多德 V.99–102）
        { generalId: 'aiaoniya_hermophantus', factionId: 'aiaoniya', cityId: 'city_miletus', generalName: '赫尔蒙凡图斯', portrait: '/assets/GREECE/aiaoniya_hermophantus.webp', eliteName: '爱奥尼步兵', eliteTier: 4 },   // 🔴 [2026-12-24 晋级赛补第五将] 前498年领米利都军远征萨迪斯（希罗多德）
        { generalId: 'aiaoniya_dionysius', factionId: 'aiaoniya', cityId: 'city_kelazuomeinai', generalName: '狄奥尼修斯', portrait: '/assets/GREECE/aiaoniya_dionysius.webp', eliteName: '爱奥尼步兵', eliteTier: 4 },   // 福西亚人，前494 统伊奥尼亚联合舰队操练于拉德岛（希罗多德 VI.11–17）

        { generalId: 'aiaoniya_alisita', cityId: 'city_yifusuo', generalName: '阿里斯塔哥拉斯', portrait: '/assets/GREECE/aiaoniya_alisita.webp', eliteName: '爱奥尼步兵', eliteTier: 4 },
        { generalId: 'yiaoniya_hegesistratus', factionId: 'aqimeinide', cityId: 'city_miletus', generalName: '赫格西斯特', portrait: '/assets/PERSIAN/yiaoniya_hegesistratus.webp', eliteName: '米利都卫戍兵', eliteTier: 4 },

        { generalId: 'aiaoniya_phocaea_shouling', factionId: 'aiaoniya', cityId: 'city_kelazuomeinai', generalName: '爱奥尼亚武将', portrait: '/assets/GREECE/aiaoniya_phocaea_shouling.webp', eliteName: '爱奥尼步兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前545年福西亚执政守将；原写「福西亚公民军统领」
        { generalId: 'aiaoniya_miletus_shouling', factionId: 'aiaoniya', cityId: 'city_miletus', generalName: '爱奥尼亚武将', portrait: '/assets/GREECE/aiaoniya_miletus_shouling.webp', eliteName: '爱奥尼步兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前494年米利都围城战守将；原写「米利都公民军统领」
        { generalId: 'aiaoniya_melissus', factionId: 'aiaoniya', cityId: 'city_yifusuo', generalName: '梅利苏斯', portrait: '/assets/GREECE/aiaoniya_melissus.webp', eliteName: '萨摩斯舰阵', eliteTier: 2 },   // [2026-11-18 编年史补将] 萨摩斯哲学家兼水军统帅，前441/440年海战击败雅典伯里克利
    ],

    // 公元前334年米利都围城战守将（波斯驻米利都守军统领，中文维基百科「米利都圍城戰」作赫格西斯特拉塔斯），立绘按铁律留空、待主人亲自放图分配

    jialatai: [
        { generalId: 'jialatai_deaota', cityId: 'city_ankala', generalName: '德奥塔鲁斯', portrait: '/assets/FRANKS/jialatai_deaota.webp', eliteName: '加拉太步兵', eliteTier: 4 },
        { generalId: 'jialatai_gen_57', factionId: 'jialatai', cityId: 'city_geerdiweng', generalName: '高洛托斯', portrait: '/assets/FRANKS/jialatai_gen_57.webp', eliteName: '加拉征战锐卒', eliteTier: 4 },
        { generalId: 'jialatai_gen_58', factionId: 'jialatai', cityId: 'city_geerdiweng', generalName: '埃波索格纳图斯', portrait: '/assets/FRANKS/jialatai_gen_58.webp', eliteName: '加拉征战锐卒', eliteTier: 4 },
    ],

    ansxi: [
        { generalId: 'bfe_meherdates', cityId: 'city_nisa', generalName: '梅哈尔达特', portrait: '/assets/SASANIAN/bfe_meherdates.webp', eliteName: '安息骑兵', eliteTier: 4 },

        { generalId: 'ansxi_aershake', cityId: 'city_nisa', generalName: '阿尔沙克', portrait: '/assets/SASANIAN/ansxi_aershake.webp', eliteName: '帕提亚铁骑', eliteTier: 2 },

        // 名将双身份：阿尔达班四世（据点武将＋剧本敌将）

        { generalId: 'bfe3_73', cityId: 'city_nisa', generalName: '阿尔达班四世', portrait: '/assets/SASANIAN/bfe3_73.webp' , eliteName: '安息铁骑', eliteTier: 3},

        // 🔴 [2026-10-24 主人令] 苏伦留法拉：家族领地为「推断」（House of Suren 可能在 Sakastan/阿拉霍西亚—德兰吉亚之间有地并治锡斯坦），
        //    苏伦本人无常驻可考；详见 city_fala 的 note。
        { generalId: 'delan_sulun', factionId: 'ansxi', cityId: 'city_hamadan', generalName: '苏伦', portrait: '/assets/SASANIAN/delan_sulun.webp', eliteName: '帕提亚铁骑', eliteTier: 2 },

        { generalId: 'kalan_suhela', factionId: 'sashan', cityId: 'city_feiluzhabade', generalName: '苏赫拉', portrait: '/assets/SASANIAN/kalan_suhela.webp', eliteName: '卡伦波斯矛兵', eliteTier: 4 },

    
        { generalId: 'ansxi_gen_4', factionId: 'ansxi', cityId: 'city_nisa', generalName: '米特拉达梯一世', portrait: '/assets/SASANIAN/ansxi_gen_4.webp', eliteName: '安息弓骑兵', eliteTier: 1 },
        { generalId: 'ansxi_gen_106', factionId: 'ansxi', cityId: 'city_bageda', generalName: '帕科鲁斯一世', portrait: '/assets/SASANIAN/ansxi_gen_106.webp', eliteName: '安息中军精骑', eliteTier: 3 },
        { generalId: 'ansxi_gen_107', factionId: 'ansxi', cityId: 'city_bageda', generalName: '昆图斯拉比埃努斯', portrait: '/assets/SASANIAN/ansxi_gen_107.webp', eliteName: '安息征战锐卒', eliteTier: 4 },
        { generalId: 'ansxi_gen_109', factionId: 'ansxi', cityId: 'city_antiejiya', generalName: '法尔纳帕特斯', portrait: '/assets/SASANIAN/ansxi_gen_109.webp', eliteName: '安息征战锐卒', eliteTier: 4 },
        { generalId: 'ansxi_gen_113', factionId: 'ansxi', cityId: 'city_hamadan', generalName: '弗拉特斯四世', portrait: '/assets/SASANIAN/ansxi_gen_113.webp', eliteName: '安息中军精骑', eliteTier: 3 },
        { generalId: 'ansxi_gen_167', factionId: 'ansxi', cityId: 'city_nixibisi', generalName: '沃洛吉斯一世', portrait: '/assets/SASANIAN/ansxi_gen_167.webp', eliteName: '安息中军精骑', eliteTier: 3 },
        { generalId: 'ansxi_gen_188', factionId: 'ansxi', cityId: 'city_bageda', generalName: '奥斯罗埃斯一世', portrait: '/assets/SASANIAN/ansxi_gen_188.webp', eliteName: '安息征战锐卒', eliteTier: 4 },
    ],

    nabatai: { generalId: 'nabatai_aleitasi', cityId: 'city_peitra', generalName: '阿雷塔斯', portrait: '/assets/ORIE/nabatai_aleitasi.webp', eliteName: '纳巴泰骆驼骑', eliteTier: 3 },

    xike: [

        { generalId: 'xike_lanjite', cityId: 'city_laheer', generalName: '兰季特辛格', portrait: '/assets/PURU/xike_lanjite.webp', eliteName: '阿卡利狂骑', eliteTier: 2 },
        { generalId: 'pangzha_halixinge', factionId: 'xike', cityId: 'city_atuoke', generalName: '哈里辛格', portrait: '/assets/PURU/pangzha_halixinge.webp', eliteName: '阿卡利狂骑', eliteTier: 2 },

    
        { generalId: 'xike_gen_732', factionId: 'xike', cityId: 'city_laheer', generalName: '阿塔里瓦拉', portrait: '/assets/PURU/xike_gen_732.webp', eliteName: '锡克中军精骑', eliteTier: 3 },
        { generalId: 'xike_lal_singh', factionId: 'xike', cityId: 'city_laheer', generalName: '拉尔辛格', portrait: '/assets/PURU/xike_lal_singh.webp', eliteName: '拉合尔步兵', eliteTier: 4 },   // Lal Singh，1845年率拉合尔军渡萨特莱杰河，于穆德基迎战英军。
        { generalId: 'xike_tej_singh', factionId: 'xike', cityId: 'city_laheer', generalName: '特吉辛格', portrait: '/assets/PURU/xike_tej_singh.webp', eliteName: '拉合尔步兵', eliteTier: 4 },   // Tej Singh，1845年锡克军统帅，进军费罗兹普尔，见英国国家陆军博物馆《第一次锡克战争》。
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「沙姆·辛格·阿塔里瓦拉」
    ],

    deli: [
        // 🔴 [2026-10-20 经典战规则] 萨达希夫·拉奥·巴乌＝马拉塔统帅（1761 第三次帕尼帕特战死）；库无马拉塔势力，借德里（报告）；帝国时代莫卧儿军团；立绘留空
        // 🔴 [2026-10-20 经典战规则] 赫穆＝苏尔王朝将领（1556 第二次帕尼帕特战败被杀）
        // 🔴 [2026-10-28 主人批立] 苏尔王朝立独立势力（主人定：武将历史是哪个政权就是哪个势力）；据点仍德里＝他驻防的都城；军团＝帝国×莫卧儿格（手写）
        { generalId: 'gen_hemu', factionId: 'sur', cityId: 'city_deli', generalName: '赫穆', portrait: '/assets/MUGHAL/gen_hemu.webp', eliteName: '苏尔破阵象军', eliteTier: 2 },

        { generalId: 'deli_alawuding', cityId: 'city_deli', generalName: '阿拉乌丁', portrait: '/assets/MUGHAL/deli_alawuding.webp', eliteName: '卡尔吉精骑', eliteTier: 2 },

        // 🔴 [2026-10-20 经典战规则] 洛迪＝德里苏丹（1526 第一次帕尼帕特战死）→ 德里（MUGHAL）；帝国时代莫卧儿军团；立绘留空

        { generalId: 'gen_ibrahim_lodi', cityId: 'city_deli', generalName: '易卜拉欣洛迪', portrait: '/assets/MUGHAL/gen_ibrahim_lodi.webp', eliteName: '洛迪王室骑', eliteTier: 3 },

        { generalId: 'xindu_bahelamuhan', factionId: 'mowoer', cityId: 'city_laheer', generalName: '巴赫拉姆汗', portrait: '/assets/MUGHAL/xindu_bahelamuhan.webp', eliteName: '拉合尔重骑', eliteTier: 1 },   // 🔴 [2026-10-28 按史] 巴赫拉姆汗是阿克巴的莫卧儿摄政（1556 保殿山之役）；原挂德里苏丹国（1526 年已亡，错）

        { generalId: 'muertan_naxierding', factionId: 'deli', cityId: 'city_wuqi', generalName: '纳西尔丁', portrait: '/assets/MUGHAL/muertan_naxierding.webp', eliteName: '木尔坦铁骑', eliteTier: 2 },

    ],

    mowoer: [
        { generalId: 'mowoer_ramsingh', factionId: 'mowoer', cityId: 'city_agela', generalName: '拉姆辛格', portrait: '/assets/MUGHAL/mowoer_ramsingh.webp', eliteName: '拉杰普特重骑', eliteTier: 3 },
        { generalId: 'zhamolin_trimumpala', factionId: 'zhamolin', cityId: 'city_cochin', generalName: '特里穆帕拉', portrait: '/assets/INDIA/zhamolin_trimumpala.webp', eliteName: '柯枝弓兵', eliteTier: 4 },   // 柯枝王 Trimumpara Raja，1498 达伽马到访、1503–1504 柯枝保卫战抗扎莫林
        { generalId: 'mowoer_mukelabuhan', factionId: 'mowoer', cityId: 'city_surat', generalName: '穆卡拉布汗', portrait: '/assets/MUGHAL/mowoer_mukelabuhan.webp', eliteName: '古吉拉特骑兵', eliteTier: 4 },   // 1610 年代苏拉特莫卧儿总督，1615 接待托马斯·罗使团

    { generalId: 'mowoer_sadatehan', factionId: 'mowoer', cityId: 'city_ayuta', generalName: '萨达特汗', portrait: '/assets/MUGHAL/mowoer_sadatehan.webp', eliteName: '阿瓦德骑兵', eliteTier: 3 },   // 🔴 [2026-11-01 空据点补将] 1722 莫卧儿任阿瓦德苏巴达尔，驻阿逾陀
        { generalId: 'mowoer_akeba', cityId: 'city_agela', generalName: '阿克巴', portrait: '/assets/MUGHAL/mowoer_akeba.webp', eliteName: '曼萨卜达尔', eliteTier: 1 },
        { generalId: 'babuer_babuer', factionId: 'mowoer', cityId: 'city_gaofu', generalName: '巴布尔', portrait: '/assets/MUGHAL/babuer_babuer.webp', eliteName: '曼萨卜达尔', eliteTier: 1 },

        { generalId: 'gen_qutlugh', factionId: 'dongchahatai', cityId: 'city_ahexikesi', generalName: '忽都鲁', portrait: '/assets/WESTERN/gen_qutlugh.webp', eliteName: '察合台骑兵', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 feierganna 块
        { generalId: 'feierganna_qutlugh', factionId: 'mowoer', cityId: 'city_ahexikesi', generalName: '忽都鲁妮佳尔', portrait: '/assets/MUGHAL/feierganna_qutlugh.webp', eliteName: '草原弓骑', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 feierganna 块
    ],

    jieri: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'kongque_aluonashun', factionId: 'jieri', cityId: 'city_qunvcheng', generalName: '阿罗那顺', portrait: '/assets/MUGHAL/kongque_aluonashun.webp', eliteName: '中天竺象兵', eliteTier: 3 },   // 🔴 648 年中天竺的象兵（原配「孔雀战象」是前 3 世纪孔雀王朝的）
        { generalId: 'jieri_jieriwang', cityId: 'city_qunvcheng', generalName: '哈尔沙', portrait: '/assets/MUGHAL/jieri_jieriwang.webp', eliteName: '曲女城铁象军', eliteTier: 2 },
    ],

    kongque: [
        { generalId: 'bfe2_dhanananda', factionId: 'mojietuo', cityId: 'city_huashicheng', generalName: '达那难陀', portrait: '/assets/MUGHAL/bfe2_dhanananda.webp', eliteName: '摩揭陀战象兵', eliteTier: 3 },

        { generalId: 'kongque_zhantuoluo', cityId: 'city_huashicheng', generalName: '旃陀罗笈多', portrait: '/assets/MUGHAL/kongque_zhantuoluo.webp', eliteName: '摩揭陀铁象军', eliteTier: 1 },

        // 🔴 [2026-10-20 经典战规则] 阿罗那顺＝中天竺篡位王（648 被王玄策借兵擒获）→ 华氏城·孔雀（中天竺无独立势力，挂该城势力）；普将；封建×普鲁＝封建时代沙希军团；立绘留空

        { generalId: 'jiaye_punafamo', factionId: 'houmojietuo', cityId: 'city_putijiaye', generalName: '普那伐摩', portrait: '/assets/MUGHAL/jiaye_punafamo.webp', eliteName: '摩揭陀象兵', eliteTier: 4 },

        { generalId: 'muxikani_muxikanuosi', factionId: 'muxikani', cityId: 'city_aluoer', generalName: '穆西卡诺斯', portrait: '/assets/PURU/muxikani_muxikanuosi.webp', eliteName: '穆西卡尼战团', eliteTier: 4 },

        { generalId: 'kongque_bindusara', factionId: 'kongque', cityId: 'city_huashicheng', generalName: '宾头娑罗', portrait: '/assets/MUGHAL/kongque_bindusara.webp', eliteName: '孔雀战象军', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 旃陀罗笈多之子、阿育王之父，约前297年继位，保有并可能南扩孔雀帝国；战事记载不可靠，从普将；立绘待主人画
        { generalId: 'kongque_ashoka', factionId: 'kongque', cityId: 'city_huashicheng', generalName: '阿育王', portrait: '/assets/MUGHAL/kongque_ashoka.webp', eliteName: '羯陵伽远征军', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 约前260年征服羯陵伽，见阿育王第十三号大摩崖法敕；敌王失载，从普将；立绘待主人画
    ],

    mojietuo: { generalId: 'mojietuo_pinbisuoluo', cityId: 'city_wangshecheng', generalName: '频毗娑罗', portrait: '/assets/MUGHAL/mojietuo_pinbisuoluo.webp', eliteName: '摩揭陀战象兵', eliteTier: 3 },

    // 2026-09-12 主人三条规矩：军团要有武将・武将要有所属据点势力。

    // 古典时代孟加拉（2026-10-16 名册名【古典时代高陀军团】）需要一位古典孟加拉武将 = 毗阇耶（大史记其自孟加拉僧伽补罗出海、

    // 征服楞伽建僧伽罗王朝，约公元前543年，古典）。**数组第一位＝守将，仍是达磨波罗**（绝不挤掉）。

    // 立绘留空＝走文化池回落，由主人放图。

    boluo: [

        { generalId: 'boluo_damoboluo', cityId: 'city_gaodacheng', generalName: '达磨波罗', portrait: '/assets/BENGALIS/boluo_damoboluo.webp', eliteName: '波罗恒河象军', eliteTier: 2 },

        // 🔴 [2026-10-20 主人令「遇到问题先看符合历史，下结论再动手」] 经典战回补安置按史实复核：设赏迦＝高达（孟加拉）国王、戒日王死敌，根据地孟加拉，不是戒日王都曲女城 → 放高达城（boluo，风格 BENGALIS）；仍挂本政权 jieri
        { generalId: 'gen_shashanka', cityId: 'city_gaodacheng', generalName: '设赏迦', portrait: '/assets/BENGALIS/gen_shashanka.webp', factionId: 'gaoda', eliteName: '金耳铁甲象师', eliteTier: 2 },

        { generalId: 'varendra_devapala', factionId: 'boluo', cityId: 'city_gaodacheng', generalName: '提婆波罗', portrait: '/assets/BENGALIS/varendra_devapala.webp', eliteName: '波罗恒河象军', eliteTier: 2 },
        { generalId: 'boluo_gopala', factionId: 'boluo', cityId: 'city_gaodacheng', generalName: '瞿波罗', portrait: '/assets/BENGALIS/boluo_gopala.webp', eliteName: '波罗恒河象军', eliteTier: 2 },   // Gopāla，八世纪中叶平定孟加拉割据，被拥立为波罗君主，见《孟加拉百科全书》。
        { generalId: 'boluo_mahipala_ii', factionId: 'boluo', cityId: 'city_gaodacheng', generalName: '摩醯波罗二世', portrait: '/assets/BENGALIS/boluo_mahipala_ii.webp', eliteName: '波罗步兵', eliteTier: 4 },   // Mahīpāla II，率军抵御伐连陀罗叛乱，战死，年代从《孟加拉百科全书》。
        { generalId: 'boluo_ramapala', factionId: 'boluo', cityId: 'city_gaodacheng', generalName: '罗摩波罗', portrait: '/assets/BENGALIS/boluo_ramapala.webp', eliteName: '波罗恒河象军', eliteTier: 2 },   // Rāmapāla，联合封臣，亲率军队击败毗摩，收复伐连陀罗。

    ],

    jiashi_d: { generalId: 'jiashi_jiashiwang_d', cityId: 'city_walanaxi', generalName: '梵摩达', portrait: '/assets/MUGHAL/jiashi_jiashiwang_d.webp', eliteName: '迦尸锐士', eliteTier: 4 },

    zhuluo: [

        { generalId: 'zhuluo_lajialajia', cityId: 'city_tanjiawuer', generalName: '拉贾拉贾一世', portrait: '/assets/INDIA/zhuluo_lajialajiayishi.webp', eliteName: '朱罗三手象军', eliteTier: 1 },

        // 2026-10-20：朱罗帝国拉金德拉一世（1014–1044 在位，远征南洋）→ 坦贾武尔；INDIA×封建＝朱罗军团

        { generalId: 'zhuluo_lajindela', cityId: 'city_tanjiawuer', generalName: '拉金德拉一世', portrait: '/assets/INDIA/zhuluo_lajindela.webp', eliteName: '朱罗三手象军', eliteTier: 1 },

        { generalId: 'bfe3_25', factionId: 'zhuluo', cityId: 'city_tanjiawuer', generalName: '埃拉拉', portrait: '/assets/INDIA/bfe3_25.webp', eliteName: '朱罗步兵', eliteTier: 4 },
    ],

    pandiya: { generalId: 'pandiya_jiatawaerman', cityId: 'city_madula', generalName: '贾塔瓦尔曼', portrait: '/assets/INDIA/pandiya_jiatawaerman.webp', eliteName: '潘地亚步兵', eliteTier: 4 },

    dedan: { generalId: 'dedan_dedanwang', cityId: 'city_taima', generalName: '卡比里尔', portrait: '/assets/ORIE/dedan_dedanwang.webp', eliteName: '德丹步兵', eliteTier: 4 },

    maidina: [

        { generalId: 'maidina_halide', cityId: 'city_damasikusi', generalName: '哈立德', portrait: '/assets/ORIE/maidina_halide.webp', eliteName: '麦地那铁骑', eliteTier: 0 },   // 精锐改名（2026-11-07）：原「哈立德机动卫队」7 字超长、带人名与编制词「卫队」；据点麦地那，故取「麦地那铁骑」

        // 🔴 [2026-10-20 经典战规则] 阿里＝第四任正统哈里发（656 骆驼之战胜、657 隋芬之战对穆阿维叶）→ 麦地那·拉希顿；名将；封建×ORIE＝封建时代哈里发军团；立绘留空

        { generalId: 'maidina_ali', cityId: 'city_maidina', generalName: '阿里', portrait: '/assets/ORIE/maidina_ali.webp', eliteName: '圣门卫队', eliteTier: 3 },

    ],

    gulaishi: { generalId: 'gulaishi_aibu', cityId: 'city_maijia', generalName: '艾布苏富扬', portrait: '/assets/ORIE/gulaishi_aibu.webp', eliteName: '古莱步兵', eliteTier: 4 },

    xiemian: { generalId: 'xiemian_xiemianwang', cityId: 'city_daerban', generalName: '齐贝尔', portrait: '/assets/CUMAN/xiemian_xiemianwang.webp', eliteName: '萨维尔骑手', eliteTier: 4 },

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 yidier 块已并入 kesa

    salai: [

        { generalId: 'salai_salaiwang', cityId: 'city_salaichuke', generalName: '埃迪古', portrait: '/assets/CENTRAL_ASIA/salai_salaiwang.webp', eliteName: '诺盖汗庭骑兵', eliteTier: 4 },

        { generalId: 'gen_onas_khan', cityId: 'city_salaichuke', generalName: '欧拿斯', portrait: '/assets/CENTRAL_ASIA/gen_onas_khan.webp', eliteName: '诺盖汗庭骑兵', eliteTier: 4 },

    ],

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 mangshi 块已并入 seljuq

    aztec: [
        { generalId: 'gen_cuauhtemoc', cityId: 'city_tenochtitlan', generalName: '库奥特莫克', portrait: '/assets/AMERICA/aztec_kuaotemoke.webp', eliteName: '阿兹鹰卫', eliteTier: 4 },
        { generalId: 'aztec_itzcoatl', factionId: 'aztec', cityId: 'city_tenochtitlan', generalName: '伊兹科阿图', portrait: '/assets/AMERICA/aztec_itzcoatl.webp', eliteName: '墨西加战士', eliteTier: 4 },
        { generalId: 'aztec_gen_740', factionId: 'aztec', cityId: 'city_tenochtitlan', generalName: '马特拉钦卡', portrait: '/assets/AMERICA/aztec_gen_740.webp', eliteName: '阿兹特克禁军', eliteTier: 4 },
        { generalId: 'aztec_ahuitzotl', factionId: 'aztec', cityId: 'city_tenochtitlan', generalName: '阿维特索特', portrait: '/assets/AMERICA/aztec_ahuitzotl.webp', eliteName: '墨西加战士', eliteTier: 4 },   // Ahuítzotl，1486年即位，自特诺奇提特兰多次出征，见《Aztec Warfare》。
        { generalId: 'aztec_cuitlahuac', factionId: 'aztec', cityId: 'city_tenochtitlan', generalName: '奎特拉瓦克', portrait: '/assets/AMERICA/aztec_cuitlahuac.webp', eliteName: '阿兹特克虎卫', eliteTier: 3 },   // Cuitláhuac，1520年统领特诺奇提特兰抵抗军，西军在悲痛之夜撤离。
        { generalId: 'aztec_moctezuma_ii', factionId: 'aztec', cityId: 'city_tenochtitlan', generalName: '蒙特祖玛二世', portrait: '/assets/AMERICA/aztec_moctezuma_ii.webp', eliteName: '墨西加战士', eliteTier: 4 },   // 🔴 [2026-12-27 主人令「没有添加的武将，请添加」] 原版战役主角；远征瓦哈卡诸城，敌帅无具名
    ],

    inca: [
        // 阿波·卡马克（Apo Camac，约1435—1495）：印加帝国南征先锋统帅，奉图帕克·印加·尤潘基之命率军穿越阿塔卡马沙漠经略智利（按史：萨米恩托《印加史》；四闸缺具名对手 → 普将）
        { generalId: 'inca_apocamac', factionId: 'inca', cityId: 'city_atacama', generalName: '阿波卡马克', portrait: '/assets/INCA/inca_apocamac.webp', eliteName: '印加太阳卫', eliteTier: 4 },
        { generalId: 'gen_atoc', factionId: 'inca', cityId: 'city_tumebamba', generalName: '阿托克', portrait: '/assets/INCA/gen_atoc.webp', eliteName: '卡尼亚里卫', eliteTier: 3 },

        { generalId: 'gen_topa_inca', cityId: 'city_cusco', generalName: '图帕克', portrait: '/assets/INCA/gen_topa_inca.webp', eliteName: '库斯科太阳卫', eliteTier: 2 },

        // 🔴 [2026-10-20 经典战规则] 阿塔瓦尔帕＝印加末帝（1532 卡哈马卡被皮萨罗俘杀）→ 库斯科（INCA）；帝国时代塔万廷军团；立绘留空

        { generalId: 'gen_atahualpa', eliteName: '基多印加金卫', eliteTier: 3, cityId: 'city_quito', generalName: '阿塔瓦尔帕', portrait: '/assets/INCA/gen_atahualpa.webp' }, // 1532 卡哈马卡所部

        { generalId: 'gen_pachacuti', factionId: 'inca', cityId: 'city_cusco', generalName: '帕查库特克', portrait: '/assets/INCA/gen_pachacuti.webp', eliteName: '库斯科太阳卫', eliteTier: 2 },

        { generalId: 'inca_huayna', factionId: 'inca', cityId: 'city_cusco', generalName: '瓦伊纳卡帕克', portrait: '/assets/INCA/inca_huayna.webp', eliteName: '印加卫队', eliteTier: 4 },
    ],

    maya: [
        { generalId: 'gen_uaxaclajuun', factionId: 'maya', cityId: 'city_copan', generalName: '十八兔', portrait: '/assets/MAYANS/gen_uaxaclajuun.webp', eliteName: '科潘武士', eliteTier: 3 },
        // 🔴 [2026-10-25 补B] 西亚赫卡克（Siya(j) K'ak'，378–402 活跃，玛雅古典期早期最高军事统帅 Kaloomte'；蒂卡尔第 31 号石碑载 378-01-16 攻克蒂卡尔、击杀美洲虎爪一世，并征服瓦夏克吞等）｜势力 玛雅｜据点 蒂卡尔（MAYANS 文化，佩滕）｜普将（存疑）｜精锐「蒂卡尔军」T4｜立绘留空
        { generalId: 'gen_pakal', cityId: 'city_palenque', generalName: '帕卡尔', portrait: '/assets/MAYANS/gen_pakal.webp', eliteName: '帕伦克矛兵', eliteTier: 4 },
        // 🔴 [2026-11-15 按史补齐古典时代佩滕军团] 查克·托克·伊查克（Chak Tok Ich'aak I，蒂卡尔王朝第14任君主，约360–378在位，见蒂卡尔第39、31号石碑，378年1月率军抗击西亚赫卡克战死于蒂卡尔）
        { generalId: 'maya_kan_bahlam_ii', factionId: 'maya', cityId: 'city_palenque', generalName: '坎巴兰二世', portrait: '/assets/MAYANS/maya_kan_bahlam_ii.webp', eliteName: '帕伦克矛兵', eliteTier: 4 },   // K’inich Kan Bahlam II，687年帕伦克攻托尼纳，见《The Rulers of Palenque》。
        { generalId: 'maya_balaj_chan_kawiil', factionId: 'maya', cityId: 'city_tikal', generalName: '巴拉吉坎卡维尔', portrait: '/assets/MAYANS/maya_balaj_chan_kawiil.webp', eliteName: '玛雅战士', eliteTier: 3 },   // 🔴 [2026-12-27 主人令「没有添加的武将，请添加」] 原版单章剧本主角；679年败蒂卡尔王努恩乌霍尔查克，是否亲自指挥不明
    ],

    mapuche: [

        { generalId: 'gen_lautaro', cityId: 'city_tucapel', generalName: '劳塔罗', portrait: '/assets/MAPUCHE/gen_lautaro.webp', legionName: '帝国时代安第斯游击军团', eliteName: '图卡佩尔骑', eliteTier: 2 },
        { generalId: 'gen_guacolda', factionId: 'mapuche', cityId: 'city_bideluoa', generalName: '瓜科尔达', portrait: '/assets/MAPUCHE/gen_guacolda.webp', eliteName: '马普切战士', eliteTier: 4 },

        { generalId: 'gen_galvarino', factionId: 'mapuche', cityId: 'city_kelipuli', generalName: '加尔瓦里诺', portrait: '/assets/MAPUCHE/gen_galvarino.webp' , legionName: '帝国时代安第斯游击军团', eliteName: '纳韦战士', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 naweierbuta 块
        { generalId: 'mapuche_caupolican', factionId: 'mapuche', cityId: 'city_tucapel', generalName: '考波利坎', portrait: '/assets/MAPUCHE/mapuche_caupolican.webp', eliteName: '马普切战士', eliteTier: 4 },   // Caupolicán，马普切托基，参加图卡佩尔抗西战争；早期统帅分工有异说。
        { generalId: 'mapuche_pelantaro', factionId: 'mapuche', cityId: 'city_kelipuli', generalName: '佩兰塔罗', portrait: '/assets/MAPUCHE/mapuche_pelantaro.webp', eliteName: '普伦战士', eliteTier: 3 },   // Pelantaro，普伦一带的马普切将领，1598年库拉拉瓦伏击杀死西班牙总督。
    ],

    muisca: [

        { generalId: 'gen_saguamanchica', cityId: 'city_bacata', generalName: '萨瓜曼奇卡', portrait: '/assets/MUISCA/gen_saguamanchica.webp', eliteName: '巴卡塔格查武士', eliteTier: 3 },
        { generalId: 'gen_pacanchiq', factionId: 'muisca', cityId: 'city_hongsa', generalName: '帕坎奇克', portrait: '/assets/MUISCA/gen_pacanchiq.webp', eliteName: '穆伊斯卡矛兵', eliteTier: 4 },
        { generalId: 'muisca_nemequene', factionId: 'muisca', cityId: 'city_bacata', generalName: '内梅克内', portrait: '/assets/MUISCA/muisca_nemequene.webp', eliteName: '穆伊斯卡矛兵', eliteTier: 4 },   // Nemequene，巴卡塔首领，进攻洪萨时负伤而死，见哥伦比亚共和国银行百科。
        { generalId: 'muisca_tisquesusa', factionId: 'muisca', cityId: 'city_bacata', generalName: '蒂斯克苏萨', portrait: '/assets/MUISCA/muisca_tisquesusa.webp', eliteName: '穆伊斯卡矛兵', eliteTier: 4 },   // Tisquesusa，继承巴卡塔君位，抵抗西班牙征服，卒年从哥伦比亚共和国银行百科。
        { generalId: 'muisca_sagipa', factionId: 'muisca', cityId: 'city_bacata', generalName: '萨吉帕', portrait: '/assets/MUISCA/muisca_sagipa.webp', eliteName: '穆伊斯卡矛兵', eliteTier: 4 },   // Sagipa，历任内梅克内、蒂斯克苏萨的将领，率巴卡塔军对阵洪萨，后继位。

    ],

    tupi: [

        { generalId: 'gen_arariboia', cityId: 'city_guanabara', generalName: '阿拉里博亚', portrait: '/assets/TUPI/gen_arariboia.webp', eliteName: '图皮战士', eliteTier: 3 },

        // 2026-10-20：图皮尼金酋长蒂巴里萨（16 世纪，巴西）→ 图皮（瓜纳巴拉）；TUPI×帝国＝塔莫约军团

        { generalId: 'gen_tibirica', cityId: 'city_guanabara', generalName: '蒂巴里萨', portrait: '/assets/TUPI/gen_tibirica.webp', legionName: '帝国时代图皮军团', eliteName: '图皮战士', eliteTier: 3 },

    ],

    xibanya: [
        // 🔴 [2026-11-09 主人令「67 个文化×4 个时代，除非此时代没有政权和武将，不然就要补上」]
        //    加西拉索·德·拉·维加（1501–1536，托莱多人，查理五世麾下军人兼诗人；1535 突尼斯之役负伤，1536 攻勒米城堡阵亡）｜势力 西班牙｜据点 托莱多（GOTHS）｜普将｜精锐「托莱多剑士」T4｜立绘留空
        { generalId: 'bfe_garcilaso', factionId: 'xibanya', cityId: 'city_toledo', generalName: '加西拉索', portrait: '/assets/SPANISH/bfe_garcilaso.webp', eliteName: '托莱多剑士', eliteTier: 4 },
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'gen_ignacio_loyola', factionId: 'xibanya', cityId: 'city_pamplona', generalName: '罗耀拉', portrait: '/assets/SPANISH/gen_ignacio_loyola.webp', eliteName: '堡垒守军', eliteTier: 4 },   // 🔴 [2026-11-05 补将] 1521 年潘普洛纳城堡守军军官，守城负伤；普将（城破）
        { generalId: 'xibanya_menacho', factionId: 'xibanya', cityId: 'city_badajoz', generalName: '梅纳乔', portrait: '/assets/SPANISH/xibanya_menacho.webp', eliteName: '西班牙守军', eliteTier: 4 },   // 🔴 [2026-11-05 补将] 1811 年巴达霍斯守将，守城战死；普将（城未守住）
        // 🔴 [2026-10-25 主人令「有知名度高的将领先加」] 阿尔瓦公爵（1507–1582，西属尼德兰总督 1567–1573，驻布鲁塞尔）；势力 西班牙；据点 布鲁塞尔（BURGUNDIANS，西属尼德兰总督府）；名将；精锐「尼德兰枪兵」T2；立绘留空
        { generalId: 'xibanya_aerwa', factionId: 'xibanya', cityId: 'city_bulusaier', generalName: '阿尔瓦公爵', portrait: '/assets/SPANISH/xibanya_aerwa.webp', eliteName: '佛兰德方阵', eliteTier: 2 },   // 🔴 [2026-10-25] 西班牙势力指针＝三级海外军团（西班牙征服），欧洲本土须手写二级军团长：布鲁塞尔＝BURGUNDIANS×帝国
        { generalId: 'gen_medinaceli', cityId: 'city_palermo', generalName: '梅迪纳科利', portrait: '/assets/SPANISH/gen_medinaceli.webp', eliteName: '西班牙剑卫', eliteTier: 4 },   // 1557–1564 年西西里总督，1560 年自西西里出兵杰尔巴岛
        { generalId: 'xibanya_gen_711', factionId: 'xibanya', cityId: 'city_bulusaier', generalName: '路易二世德波旁', portrait: '/assets/SPANISH/xibanya_gen_711.webp', eliteName: '孔代精骑兵', eliteTier: 1 },
        { generalId: 'xibanya_gen_712', factionId: 'xibanya', cityId: 'city_bruges', generalName: '胡安何塞', portrait: '/assets/SPANISH/xibanya_gen_712.webp', eliteName: '西班征战锐卒', eliteTier: 4 },
        { generalId: 'xibanya_don_juan', factionId: 'xibanya', cityId: 'city_madeli', generalName: '唐胡安', portrait: '/assets/SPANISH/xibanya_don_juan.webp', eliteName: '西班牙方阵', eliteTier: 2 },   // 🔴 [2026-12-27 主人令「没有添加的武将，请添加」] 1571年勒班陀海战，统联合舰队大破奥斯曼主将阿里帕夏
    ],

    manding: [
        { generalId: 'manding_mahmud_iii', factionId: 'manding', cityId: 'city_niani', generalName: '马哈茂德三世', portrait: '/assets/AFRICA/manding_mahmud_iii.webp', eliteName: '曼丁哥毒箭弓兵', eliteTier: 4 },
        { generalId: 'gen_sundjata', eliteName: '曼丁哥索发骑', eliteTier: 1, cityId: 'city_niani', generalName: '松迪亚塔', portrait: '/assets/AFRICA/manding_songdiyata.webp' },
        // 🔴 [2026-10-24 中城补将·镇守] 法尔巴·穆萨＝马里帝国廷巴克图太守（1353 年伊本·白图泰到廷巴克图时见到的守臣，见《伊本·白图泰游记》、英文维基 History of Timbuktu）；「法尔巴」为马里官称，按规矩只留本名「穆萨」；守土之臣、无胜绩 → 普将；城堡×非洲＝城堡时代马里军团；立绘留空
        { generalId: 'manding_musa', generalName: '穆萨', cityId: 'city_timbuktu', portrait: '/assets/AFRICA/manding_musa.webp', eliteName: '法拉里卫队', eliteTier: 4 },
        { generalId: 'manding_sakura', factionId: 'manding', cityId: 'city_niani', generalName: '萨库拉', portrait: '/assets/AFRICA/manding_sakura.webp', eliteName: '曼丁哥索发骑', eliteTier: 1 },   // Sakura，松迪亚塔部将，掌权后征服加奥，见联合国教科文组织《非洲通史》第四卷。
        { generalId: 'manding_mahmud_iv', factionId: 'manding', cityId: 'city_niani', generalName: '马哈茂德四世', portrait: '/assets/AFRICA/manding_mahmud_iv.webp', eliteName: '曼丁哥毒箭弓兵', eliteTier: 4 },   // 尼亚尼的曼萨马马杜，1599年亲率马里军征杰内，见Levtzion《古代加纳与马里》。
    ],

    // 🔴 [2026-10-24 中城补将] 明彬＝阿拉干王（1531—1554）；妙乌（BURMESE）守城：1535 逐退葡萄牙火枪队、1547 开闸水淹东吁围军，筑石墙深壕、创孟加拉湾水师；帝国×缅甸＝帝国时代缅甸军团；名将；立绘留空
    arakan: [
        { generalId: 'arakan_mingbin', generalName: '明彬', cityId: 'city_miaowu', portrait: '/assets/BURMESE/arakan_mingbin.webp', eliteName: '阿拉干水师', eliteTier: 2 },
    ],

    ethiopia: [
        { generalId: 'ethiopia_lebnadengel', factionId: 'ethiopia', cityId: 'city_fasil_fort', generalName: '登格尔', portrait: '/assets/ETHIOPIANS/ethiopia_lebnadengel.webp', eliteName: '示巴卫队', eliteTier: 3 },   // 🔴 [2026-10-25 按史] 经典战敌将；埃塞俄比亚皇帝，1529 申布拉库雷败于阿达尔军；据点法西尔堡（ETHIOPIANS）；用势力精锐弯刀勇士

        { generalId: 'gen_fasilides', factionId: 'ethiopia', cityId: 'city_fasil_fort', generalName: '法西里德', portrait: '/assets/ETHIOPIANS/gen_fasilides.webp', eliteName: '埃塞卫兵', eliteTier: 4 },

        { generalId: 'ethiopia_yekuno', factionId: 'ethiopia', cityId: 'city_aksum', generalName: '耶库诺阿姆拉克', portrait: '/assets/ETHIOPIANS/ethiopia_yekuno.webp', eliteName: '示巴卫队', eliteTier: 3 },
        { generalId: 'ethiopia_eleni', factionId: 'ethiopia', cityId: 'city_aksum', generalName: '埃莱妮', portrait: '/assets/ETHIOPIANS/ethiopia_eleni.webp', eliteName: '埃塞卫兵', eliteTier: 4 },
        { generalId: 'ethiopia_iyasu_i', factionId: 'ethiopia', cityId: 'city_fasil_fort', generalName: '伊亚苏一世', portrait: '/assets/ETHIOPIANS/ethiopia_iyasu_i.webp', eliteName: '埃塞卫兵', eliteTier: 4 },   // Iyasu I，驻贡德尔，亲征埃纳雷亚等地，见《非洲基督教传记辞典》。
    ],

    zhagewei: [
        { generalId: 'zhagewei_gebulei', cityId: 'city_lalibeila', generalName: '拉利贝拉', portrait: '/assets/ETHIOPIANS/zhagewei_gebulei.webp', eliteName: '扎格维卫兵', eliteTier: 4 },
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'gen_gidajan', factionId: 'zhagewei', cityId: 'city_lalibeila', generalName: '吉达扬', portrait: '/assets/ETHIOPIANS/gen_gidajan.webp', eliteName: '拉利贝拉卫兵', eliteTier: 4 },
    ],

    adal: { generalId: 'adal_ghazi', generalName: '格拉尼', cityId: 'city_zeila', portrait: '/assets/ORIE/adal_ghazi.webp', eliteName: '阿达尔火枪卫', eliteTier: 2 },

    malacca: [
        { generalId: 'gen_parameswara', cityId: 'city_danmaxi', generalName: '拜里米苏拉', portrait: '/assets/MALAY/gen_parameswara.webp', eliteName: '满剌加克力卫', eliteTier: 4 },
        { generalId: 'gen_sang_nila_utama', factionId: 'malacca', cityId: 'city_danmaxi', generalName: '桑尼拉乌他马', portrait: '/assets/MALAY/gen_sang_nila_utama.webp', eliteName: '马来刀盾兵', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 malai 块
        { generalId: 'malacca_gen_739', factionId: 'malacca', cityId: 'city_malacca', generalName: '马哈茂德沙', portrait: '/assets/MALAY/malacca_gen_739.webp', eliteName: '满剌加卫军', eliteTier: 4 },
    ],

    sanfoqi: [

        { generalId: 'sanfoqi_dapunta', cityId: 'city_sanfoqi', generalName: '达本陀', portrait: '/assets/MALAY/sanfoqi_dapunta.webp', eliteName: '巨港海战舟师', eliteTier: 4 },

        // 🔴 [2026-10-20 主人令「把剩下4位缺的敌将新建为据点武将」] 经典战敌将·名将双身份（立绘留空，走回落）

        { generalId: 'gen_sangrama_vijayottungavarman', cityId: 'city_sanfoqi', generalName: '桑格拉玛', portrait: '/assets/MALAY/gen_sangrama_vijayottungavarman.webp' , eliteName: '三佛齐海王师', eliteTier: 3},

    ],

    medang: { generalId: 'gen_panangkaran', cityId: 'city_kalasan', generalName: '帕南卡兰', portrait: '/assets/MALAY/gen_panangkaran.webp', eliteName: '马打蓝长矛兵', eliteTier: 4 },

    ternate: { generalId: 'ternate_babula', cityId: 'city_deernate', generalName: '巴布拉', portrait: '/assets/MALAY/ternate_babula.webp', eliteName: '德那地战舟师', eliteTier: 4 },

    sulu: [

        { generalId: 'sulu_paduka', cityId: 'city_huoluo', generalName: '巴杜卡', portrait: '/assets/MALAY/sulu_paduka.webp', eliteName: '苏禄巴隆刀手', eliteTier: 4 },

    ],

    // 🔴 [2026-10-20 主人令「先确定马尼拉什么建筑风格，再确定据点放什么相同风格的武将」] 马尼拉改判 MALAY ⇒ 挂马来文化的拉者苏莱曼三世（事发地＝马尼拉），仍挂本政权 maynila

    maynila: { generalId: 'bfe_rajah_sulayman', cityId: 'city_manila', generalName: '拉者苏莱曼三世', portrait: '/assets/MALAY/bfe_rajah_sulayman.webp' , eliteName: '马尼拉战团', eliteTier: 4},

    gurjara: [

        { generalId: 'gen_mihirabhoja', cityId: 'city_qunvcheng', generalName: '迷企罗波阇', portrait: '/assets/GURJARAS/gen_mihirabhoja.webp', eliteName: '瞿折罗骑兵', eliteTier: 4 },

        // 🔴 [2026-10-20 经典战规则] 瓦萨拉贾＝瞿折罗-普腊蒂哈腊王（790 争曲女城，曾破波罗军）→ 帕坦·瞿折罗；名将；立绘留空

        { generalId: 'gurjara_vatsaraja', cityId: 'city_patan', generalName: '瓦萨拉贾', portrait: '/assets/GURJARAS/gurjara_vatsaraja.webp', eliteName: '曲女御象军', eliteTier: 1 },

        // 🔴 [2026-10-20 经典战规则] 那加巴塔二世＝瞿折罗王（820 大破波罗军）→ 帕坦·瞿折罗；名将；立绘留空

        { generalId: 'gurjara_nagabhata_ii', cityId: 'city_qunvcheng', generalName: '那加巴塔二世', portrait: '/assets/GURJARAS/gurjara_nagabhata_ii.webp', eliteName: '曲女御象军', eliteTier: 1 },
        { generalId: 'gurjara_mahendrapala_i', factionId: 'gurjara', cityId: 'city_qunvcheng', generalName: '摩醯因陀罗波罗一世', portrait: '/assets/GURJARAS/gurjara_mahendrapala_i.webp', eliteName: '瞿折罗骑兵', eliteTier: 4 },   // Mahendrapāla I，曲女城国王，统治扩至摩揭陀，见其在南比哈尔的敕铭。
        { generalId: 'gurjara_rajyapala', factionId: 'gurjara', cityId: 'city_qunvcheng', generalName: '罗阇耶波罗', portrait: '/assets/GURJARAS/gurjara_rajyapala.webp', eliteName: '瞿折罗骑兵', eliteTier: 4 },   // Rājyapāla，1018年马哈茂德攻曲女城时弃守。

        // 🔴 [2026-10-20 主人令「遇到问题先看符合历史，下结论再动手」] 经典战回补安置按史实复核：毗摩一世＝索兰基（Chaulukya）王，都阿尼尔瓦达＝今帕坦；索姆纳特只是 1026 年被劫之地 → 放帕坦（gurjara，风格 GURJARAS）；仍挂本政权 suomunate
        { generalId: 'suomunate_bhima_i', cityId: 'city_patan', factionId: 'suomunate', generalName: '毗摩一世', portrait: '/assets/GURJARAS/suomunate_bhima_i.webp', eliteName: '索兰基骑兵', eliteTier: 4 },

        { generalId: 'chatigangren_wumeide', factionId: 'mowoer', cityId: 'city_jidagang', generalName: '乌梅德汗', portrait: '/assets/MUGHAL/chatigangren_wumeide.webp', eliteName: '吉大港弯刀卫', eliteTier: 4 },

    ],

    suomunate: [

        { generalId: 'suomunate_kumalapala', cityId: 'city_suomunate', generalName: '库马拉帕拉', portrait: '/assets/GURJARAS/suomunate_kumalapala.webp', eliteName: '索兰基骑兵', eliteTier: 4 },

    ],

    sengjialuo: [
        // 🔴 [2026-11-09 主人令「对不上的可以新建势力」「势力对照年代，要用年份长的，知名度高的」] 从原势力挪入（武将本人年代落在原势力存续期之外）
        { generalId: 'boluo_vijaya', factionId: 'sengjialuo', cityId: 'city_anulade', generalName: '毗阇耶', portrait: '/assets/INDIA/boluo_vijaya.webp', eliteName: '波罗锐士', eliteTier: 4 },

        { generalId: 'sengjialuo_dutugamo', cityId: 'city_anulade', generalName: '杜图伽摩尼', portrait: '/assets/INDIA/sengjialuo_dutugamo.webp', eliteName: '楞伽王家象军', eliteTier: 2 },

        // 🔴 [2026-10-20 经典战规则] 摩哂陀五世＝僧伽罗王（993 朱罗攻陷阿努拉德普拉，被俘）→ 阿努拉德·僧伽罗；普将；封建×普鲁＝封建时代沙希军团；立绘留空

        { generalId: 'sengjialuo_mahinda_v', cityId: 'city_anulade', generalName: '摩哂陀五世', portrait: '/assets/INDIA/sengjialuo_mahinda_v.webp', eliteName: '僧伽罗步兵', eliteTier: 4 },
        { generalId: 'sengjialuo_valagamba', factionId: 'sengjialuo', cityId: 'city_anulade', generalName: '瓦拉甘巴', portrait: '/assets/INDIA/sengjialuo_valagamba.webp', eliteName: '楞伽王家象军', eliteTier: 2 },   // Vaṭṭagāmaṇi Abhaya，前103年都城失守，流亡后率军击败达提迦复国，取《大史》传统年序。
        { generalId: 'sengjialuo_sena_i', factionId: 'sengjialuo', cityId: 'city_anulade', generalName: '犀那一世', portrait: '/assets/INDIA/sengjialuo_sena_i.webp', eliteName: '僧伽罗步兵', eliteTier: 4 },   // Sena I，833–853年在位，潘地亚入侵时守阿努拉德。

    ],

    // 🔴 [2026-10-18 主人令] 建筑风格定武将：韦拉克鲁斯 SPANISH→西班牙将、哈瓦那 SPANISH→西班牙将、圣维森特 PORTUGUESE→葡萄牙将；新武将 portrait 留空，走文化池回落。

    taino_d: [

        // 🔴 [2026-10-20 主人令「武将文化一定要符合建筑风格」] 哈土依＝泰诺人反抗领袖（1478–1512，古巴）→ 亚拉（TUPI 原住民风格）；文化 TUPI×帝国＝帝国时代塔莫约军团；立绘留空

        { generalId: 'gen_hatuey', cityId: 'city_yala', generalName: '哈土依', portrait: '/assets/TUPI/gen_hatuey.webp', eliteName: '泰诺战士', eliteTier: 4 },

    ],

    guanche: { generalId: 'gen_bentejui', cityId: 'city_telde', generalName: '本特胡伊', portrait: '/assets/BERBER/gen_bentejui.webp', eliteName: '关切投石锐手', eliteTier: 3 },

    // 🔴 [2026-10-13 主人令「添加一个据点，关岛」] 阿加尼亚·查莫罗：1671 年反抗西班牙的查莫罗领袖（英文维基 Hurao 条目）

    chamorro: { generalId: 'gen_hurao', cityId: 'city_hagatna', generalName: '胡劳', portrait: '/assets/MALAY/gen_hurao.webp', eliteName: '查莫罗投石手', eliteTier: 4 },


    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 liaozu 块已并入 lancang

    kushi: [
        { generalId: 'kushi_amanilunnasi', generalName: '阿玛尼伦纳斯', cityId: 'city_mailuoe', portrait: '/assets/ETHIOPIANS/kushi_amanilunnasi.webp', eliteName: '库施卫兵', eliteTier: 4 },
        { generalId: 'kushi_border_shouling', factionId: 'kushi', cityId: 'city_mailuoe', generalName: '库施武将', portrait: '/assets/ETHIOPIANS/kushi_border_shouling.webp', eliteName: '库施卫兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前524年抵御冈比西斯二世之库施守将；原写「库施边帅」
    ],

    aolisha: { generalId: 'aolisha_anatabamo', cityId: 'city_puli', generalName: '阿纳塔跋摩', portrait: '/assets/INDIA/aolisha_anatabamo.webp', eliteName: '东恒伽步兵', eliteTier: 4 },

    kanata: [
        { generalId: 'kanata_lamalaya', cityId: 'city_hengbi', generalName: '拉玛拉亚', portrait: '/assets/INDIA/kanata_lamalaya.webp', eliteName: '维查步兵', eliteTier: 4 },
        { generalId: 'kanata_krishnadevaraya', factionId: 'kanata', cityId: 'city_hengbi', generalName: '克里希纳德瓦拉亚', portrait: '/assets/INDIA/kanata_krishnadevaraya.webp', eliteName: '赖久尔攻城军', eliteTier: 2 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 1520年赖久尔之战，击败比贾布尔苏丹伊斯梅尔·阿迪勒沙，夺取赖久尔城；此前攻取乌达耶吉里等地；立绘待主人画
        { generalId: 'kanata_bukka_i', factionId: 'kanata', cityId: 'city_hengbi', generalName: '布卡一世', portrait: '/assets/INDIA/kanata_bukka_i.webp', eliteName: '桑伽马步兵', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 与兄哈里哈拉共建国；1371年灭马杜赖苏丹国，疆土南抵拉梅斯沃勒姆；敌帅未核实，从普将；立绘待主人画
        { generalId: 'kanata_devaraya_ii', factionId: 'kanata', cityId: 'city_hengbi', generalName: '提婆罗耶二世', portrait: '/assets/INDIA/kanata_devaraya_ii.webp', eliteName: '维查弓骑军', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 1423至1446年在位，在贡达维杜等地与奥里萨多次交战；敌方主将与战果未核实，从普将；立绘待主人画
    ],

    adile: [
        { generalId: 'adile_adilesha', cityId: 'city_bijiabuer', generalName: '阿迪勒沙', portrait: '/assets/MUGHAL/adile_adilesha.webp', eliteName: '比贾步兵', eliteTier: 4 },
        { generalId: 'bfe_rasul_khan', cityId: 'city_bijiabuer', generalName: '拉苏尔汗', portrait: '/assets/MUGHAL/bfe_rasul_khan.webp', eliteName: '比贾步兵', eliteTier: 4 },
    ],

    yilisi: [

        { generalId: 'yilisi_yifeituosi', cityId: 'city_aolinpiya', generalName: '伊菲托斯', portrait: '/assets/GREECE/yilisi_yifeituosi.webp', eliteName: '埃利斯步兵', eliteTier: 4 },

        // 🔴 [2026-10-20 主人令「这些据点违规了……请删除。据点中有武将的话，请放到相同风格的临近据点」] 原据点 city_pisatis 已删 → 迁奥林匹亚（同建筑风格最近），仍挂本政权 pisa

        { generalId: 'bfe_pisa_king', cityId: 'city_aolinpiya', generalName: '潘塔琉斯', portrait: '/assets/GREECE/bfe_pisa_king.webp' , eliteName: '皮萨骑兵', eliteTier: 4},

        { generalId: 'yilisi_thrasydaeus', factionId: 'yilisi', cityId: 'city_aolinpiya', generalName: '色拉绪代乌斯', portrait: '/assets/GREECE/yilisi_thrasydaeus.webp', eliteName: '埃利斯步兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 伊利斯民主派领袖，前402年败于斯巴达阿基斯二世
    ],

    nuowei: [
        { generalId: 'nuowei_halaer', cityId: 'city_beiergen', generalName: '哈拉尔', portrait: '/assets/VIKINGS/nuowei_halaer.webp', eliteName: '博尔护卫', eliteTier: 3 },
        { generalId: 'nuowei_hardrada', factionId: 'nuowei', cityId: 'city_boergong', generalName: '哈拉尔哈德拉达', portrait: '/assets/VIKINGS/nuowei_hardrada.webp', eliteName: '瓦兰吉斧卫', eliteTier: 2 },
        { generalId: 'nuowei_erikred', factionId: 'nuowei', cityId: 'city_boergong', generalName: '红胡子艾里克', portrait: '/assets/VIKINGS/nuowei_erikred.webp', eliteName: '冰岛殖民队', eliteTier: 4 },
        { generalId: 'nuowei_hrolf', factionId: 'nuowei', cityId: 'city_boergong', generalName: '罗夫', portrait: '/assets/VIKINGS/nuowei_hrolf.webp', eliteName: '诺曼突袭队', eliteTier: 3 },
        { generalId: 'nuowei_ulf', factionId: 'nuowei', cityId: 'city_boergong', generalName: '乌尔夫', portrait: '/assets/VIKINGS/nuowei_ulf.webp', eliteName: '近卫斧兵', eliteTier: 4 },
        { generalId: 'nuowei_halldor', factionId: 'nuowei', cityId: 'city_boergong', generalName: '哈尔多尔', portrait: '/assets/VIKINGS/nuowei_halldor.webp', eliteName: '近卫斧兵', eliteTier: 4 },
        { generalId: 'nuowei_kalf', factionId: 'nuowei', cityId: 'city_boergong', generalName: '卡尔夫', portrait: '/assets/VIKINGS/nuowei_kalf.webp', eliteName: '挪威赫德卫', eliteTier: 4 },
        { generalId: 'nuowei_finn', factionId: 'nuowei', cityId: 'city_boergong', generalName: '芬恩', portrait: '/assets/VIKINGS/nuowei_finn.webp', eliteName: '挪威赫德卫', eliteTier: 4 },
        { generalId: 'nuowei_einar', factionId: 'nuowei', cityId: 'city_boergong', generalName: '神射手埃纳尔', portrait: '/assets/VIKINGS/nuowei_einar.webp', eliteName: '维京弓手', eliteTier: 3 },
        { generalId: 'nuowei_karlsefni', factionId: 'nuowei', cityId: 'city_boergong', generalName: '卡尔塞夫尼', portrait: '/assets/VIKINGS/nuowei_karlsefni.webp', eliteName: '冰岛殖民队', eliteTier: 4 },   // 🔴 [2026-12-27 主人令「没有添加的武将，请添加」] 原版单章剧本主角；文兰殖民首领
        { generalId: 'nuowei_leif', factionId: 'nuowei', cityId: 'city_boergong', generalName: '莱夫埃里克松', portrait: '/assets/VIKINGS/nuowei_leif.webp', eliteName: '冰岛殖民队', eliteTier: 4 },   // 🔴 [2026-12-27 主人令「没有添加的武将，请添加」] 原版英雄；约1000年抵北美
    ],

    keernuwaye: { generalId: 'keernuwaye_geladelong', cityId: 'city_kanpeier', generalName: '格拉德隆', portrait: '/assets/CELTS/keernuwaye_geladelong.webp', eliteName: '山鸦锐卫', eliteTier: 4 },

    wuer: [

        { generalId: 'wuer_boshasha', factionId: 'jialedi', cityId: 'city_wuer', generalName: '伯沙撒', portrait: '/assets/ORIE/wuer_boshasha.webp', eliteName: '迦勒底步兵', eliteTier: 4 },

        { generalId: 'wuer_wuernamu', cityId: 'city_wuer', generalName: '乌尔纳姆', portrait: '/assets/ORIE/wuer_wuernamu.webp', eliteName: '新苏步兵', eliteTier: 4 },

    ],

    muwaxide: [
        { generalId: 'muwaxide_yakubu', cityId: 'city_labate', generalName: '雅库布曼苏尔', portrait: '/assets/BERBER/muwaxide_yakubu.webp', eliteName: '一神论圣骑', eliteTier: 2 },
        { generalId: 'muwaxide_axatafu', factionId: 'muwaxide', cityId: 'city_labate', generalName: '阿夏塔夫', portrait: '/assets/BERBER/muwaxide_axatafu.webp', eliteName: '穆瓦骑手', eliteTier: 4 },   // 🔴 [2026-10-25 按史] 塞维利亚守王，穆瓦希德宗室之子，1248 城破降卡斯蒂利亚（西语编年史 Axataf, hijo del príncipe almohade Abu Alí）
    ],

    yilaka: { generalId: 'yilaka_tundama', cityId: 'city_suojiamosuo', generalName: '通达马', portrait: '/assets/MUISCA/yilaka_tundama.webp', eliteName: '伊拉卡矛兵', eliteTier: 4 },


    // 🔴 [2026-10-24 按史] 尼古拉斯＝Nicolás Ñeenguirú，Concepción（伊比蒂拉库阿，今阿根廷 Concepción de la Sierra）
    //    耶稣会传教区大酋长、1641 姆博罗雷守方统帅（生卒无载，活动可考 1639–1641）。游戏无 Concepción 据点，
    //    按「离事发地最近的同文化据点」取伊瓜苏（TUPI，约 231 km）——伊瓜苏不是他镇守过的城。
    gualani: { generalId: 'gualani_nicolas', cityId: 'city_yiguasu', generalName: '尼古拉斯', portrait: '/assets/TUPI/gualani_nicolas.webp', eliteName: '瓜拉尼丛林弓', eliteTier: 3 },

    bulu: { generalId: 'gen_bolusi', cityId: 'city_meng', generalName: '波鲁斯', portrait: '/assets/PURU/gen_bolusi.webp', eliteName: '保拉瓦战象兵', eliteTier: 3 },

    // 🔴 推罗·阿泽米尔库斯（Azemilcus，推罗末代国王，公元前332年守岛城）。显示名限 ≤5 字 → 「阿泽米尔」。

    //    portrait 留空 = 走文化池回落（见本文件既有约定），**立绘由主人放图后填，AI 不指定**。

    kanan: { generalId: 'kanan_azemier', cityId: 'city_tuile', generalName: '阿泽米尔', portrait: '/assets/ORIE/kanan_azemier.webp', eliteName: '推罗步兵', eliteTier: 4 },

    // 🔴 加沙·巴提斯（Batis，史载波斯任命的加沙守将，围城中力竭被俘遭处决）。portrait 留空＝走文化池回落，立绘由主人放图

    feilisidin: [
        { generalId: 'feilisidin_batisi', factionId: 'aqimeinide', cityId: 'city_jiasa', generalName: '巴提斯', portrait: '/assets/PERSIAN/feilisidin_batisi.webp', eliteName: '加沙要塞守军', eliteTier: 4 },
        { generalId: 'bfe_achish', cityId: 'city_jiasa', generalName: '亚吉', portrait: '/assets/ORIE/bfe_achish.webp', eliteName: '非利士步兵', eliteTier: 4 },
        { generalId: 'feilisidin_geliya', factionId: 'feilisidin', cityId: 'city_jiasa', generalName: '歌利亚', portrait: '/assets/ORIE/feilisidin_geliya.webp', eliteName: '非利士枪兵', eliteTier: 3 },   // 2026-10-25 按史补：非利士迦特猛将，大卫以拉谷之战对手
        { generalId: 'feilisidin_gaza_shouling', factionId: 'feilisidin', cityId: 'city_jiasa', generalName: '非利士武将', portrait: '/assets/ORIE/feilisidin_gaza_shouling.webp', eliteName: '非利士步兵', eliteTier: 4 },   // [2026-11-18 编年史补将] 泛指：前526年加沙守将；原写「加沙卫戍统领」
    ],

    mallabhum: { generalId: 'gen_bir_hambir', cityId: 'city_bishnupur', generalName: '比尔汉比尔', portrait: '/assets/BENGALIS/gen_bir_hambir.webp', eliteName: '末罗步兵', eliteTier: 4 },

    vidin_tsardom: { generalId: 'gen_ivan_sratsimir', cityId: 'city_baba_vida', generalName: '伊凡斯拉齐', portrait: '/assets/BULGARIANS/gen_ivan_sratsimir.webp', eliteName: '维丁步兵', eliteTier: 4 },

    samtskhe: { generalId: 'gen_sargis_jaqeli', cityId: 'city_akhaltsikhe', generalName: '萨尔吉斯', portrait: '/assets/GEORGIANS/gen_sargis_jaqeli.webp', eliteName: '萨姆茨赫骑兵', eliteTier: 4 },

    tomara_gwalior: { generalId: 'gen_man_singh_tomar', cityId: 'city_gwalior_fort', generalName: '曼辛格', portrait: '/assets/MUGHAL/gen_man_singh_tomar.webp', eliteName: '托摩罗步兵', eliteTier: 4 },

    qutb_shahi: { generalId: 'gen_ibrahim_qutb', cityId: 'city_golconda', generalName: '易卜拉欣', portrait: '/assets/MUGHAL/gen_ibrahim_qutb.webp', eliteName: '戈尔步兵', eliteTier: 4 },

    minangkabau: { generalId: 'gen_adityawarman', cityId: 'city_pagaruyung', generalName: '阿迪蒂亚', portrait: '/assets/MALAY/gen_adityawarman.webp', eliteName: '米南加保矛兵', eliteTier: 4 },

    tutul_xiu: { generalId: 'gen_chan_chak', cityId: 'city_uxmal', generalName: '查克王', portrait: '/assets/MAYANS/gen_chan_chak.webp', eliteName: '休族战士', eliteTier: 4 },

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 odrysian_late 块已并入 seleisi

    // ⚠️ [2026-09-11] 卡洛扬**立绘待主人提供**：立绘归主人专属，AI 依铁律不得新增/分配/代配，

    //    故此处 portrait 留空串（`resolveGeneralPortraitPath('')` 有兜底，不会崩）。请主人补图后回填路径。

    sijitai: [
        // 🔴 [2026-11-13 主人授权补开篇武将] 编年史第一段第 3 棒
        { generalId: 'sijitai_idanthyrsus', factionId: 'sijitai', cityId: 'city_asu', generalName: '伊达尔苏斯', portrait: '/assets/CUMAN/sijitai_idanthyrsus.webp', eliteName: '斯基泰骑兵', eliteTier: 3 },   // 斯基泰王，前513 坚壁清野、诱敌深入，迫大流士退过多瑙河（希罗多德 IV.120–142）
        { generalId: 'sijitai_scopasis', factionId: 'sijitai', cityId: 'city_asu', generalName: '斯科帕西斯', portrait: '/assets/CUMAN/sijitai_scopasis.webp', eliteName: '斯基泰骑兵', eliteTier: 3 },   // 🔴 [2026-12-24 晋级赛补第五将] 前513年抗大流士时分领一军

        { generalId: 'sijitai_ateas', cityId: 'city_asu', generalName: '阿泰阿斯', portrait: '/assets/CUMAN/sijitai_ateas.webp', eliteName: '斯基泰骑兵', eliteTier: 3 },

        // 公元前329年锡尔河战役斯基泰骑兵领袖，立绘按铁律留空走回落、待主人亲自放图分配

        { generalId: 'sijitai_satraces', cityId: 'city_asu', generalName: '萨特拉克斯', portrait: '/assets/CUMAN/sijitai_satraces.webp', eliteName: '斯基泰步兵', eliteTier: 4 },
        // 🔴 [2026-11-12 主人令「9 位缺库主角要补」] 托米丽司（马萨革泰女王，前530 击败并杀居鲁士二世；希罗多德《历史》I.205–214）｜势力 斯基泰（马萨革泰按同族塞种并入斯基泰）｜据点 养吉干（锡尔河/药杀水入咸海处，STEPPE·CENTRAL_ASIA 文化，马萨革泰故地；城原主花剌子模，历史模式随在场将归斯基泰）｜普将（五表待补）｜精锐「马萨革泰骑射」T2｜立绘留空
        { generalId: 'sijitai_tomyris', factionId: 'sijitai', cityId: 'city_yangjigan', generalName: '托米丽司', portrait: '/assets/CUMAN/sijitai_tomyris.webp', eliteName: '马萨革泰骑射', eliteTier: 2 },

    ],

    // 🔴 [2026-10-20 主人令「按历史来，该是什么势力就是什么势力」] 博尼法提乌斯＝西罗马阿非利加守将；

    //    西罗马是罗马帝国西半（395 分治），同属罗马 → 挂罗马帝国（与埃提乌斯、霍诺留同国）

    // 公元前327年马萨加战役守帅（阿萨西尼亚女王克莱奥菲斯），立绘按铁律留空走回落、待主人亲自放图分配

    asakaini: { generalId: 'aswaka_cleophis', cityId: 'city_masaga', generalName: '克莱奥菲斯', portrait: '/assets/PURU/aswaka_cleophis.webp', eliteName: '阿萨西尼亚战团', eliteTier: 4 },

    // 公元前326年奥诺斯岩围城战守帅（史料未载守将姓名 → 按「地名＋首领」记，与马利首领、科塞亚首领同一记法）；

    //    立绘按铁律留空走保底图，等主人亲自放图

    // 公元前329年居鲁士城围攻守帅（史料未载守将姓名 → 按「地名＋首领」记，与马利首领、奥诺斯首领同一记法）；

    //    立绘按铁律留空走保底图，等主人亲自放图

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 julushi 块已并入 sogdian

    // 公元前325年马里斯战役守帅（马利/摩罗婆同盟首领），立绘按铁律留空走回落、待主人亲自放图分配

    // 🔴 [2026-10-20 主人令「每个武将都要给安置据点」] 原「科塞亚」「乌克西亚」两个无城战役势力已删：

    //    卡什提利亚什 → 米底（哈马丹）、马达泰斯 → 埃兰（苏萨），条目在各自城势力下（带 eliteName 保住原精锐番号）。

    // 🔴 [2026-09-25 主人批准新建佩利昂] 公元前335年佩利昂围城战守帅（伊利里亚王克莱图斯，巴尔迪利斯之子；

    //    英文维基 Siege of Pelium 信息框 commander2 = Kleitos, Glaukias），立绘按铁律留空走回落、待主人亲自放图分配

    dasaleiti: { generalId: 'dasaleiti_kleitos', cityId: 'city_peiliang', generalName: '克莱图斯', portrait: '/assets/THRACIAN/dasaleiti_kleitos.webp', eliteName: '达萨雷特步兵', eliteTier: 4 },

    // 🔴 [2026-11-28 按史] 阿里阿拉特一世治北卡帕多细亚，治所马扎卡一带（斯特拉波 XII；Iranica「Cappadocia」）；南卡帕／提亚纳前333 亚历山大路过任命萨比克塔斯，不挂本势
    kapaduoxiya: { generalId: 'heti_alialate', cityId: 'city_mazaka', generalName: '阿里阿拉特', portrait: '/assets/TURKS/heti_alialate.webp', eliteName: '马扎卡长枪兵', eliteTier: 4 },

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 sute 块已并入 sogdian

    aolitai: { generalId: 'aolitai_shouling', cityId: 'city_lanbaqiya', generalName: '拉托尼斯', portrait: '/assets/PURU/aolitai_shouling.webp', eliteName: '奥里泰弓兵', eliteTier: 4 },   // 兰巴基亚（奥里泰人首领）

    // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 shiyuzu 块已并入 （删除）

    // 🔴 [2026-09-19 主人令「都给我删了」] `kapaduoxiya`（卡帕多细亚）与其主帅欧迈尼斯的记录已删除 ——

    //    该势力是前321「赫勒斯滂战役」的产物，而那一仗已被主人令全删，势力成了没有任何战役在用的孤儿。,

    // ── 🔴 [2026-10-20 主人令「看武将，以武将来定义势力」] 起义占位经典战改挂真实政权：敌将落为本势力据点武将（立绘留空） ──

    dalriada: [

        { generalId: 'bfe_dalriada_king', cityId: 'city_dunadd', generalName: '费尔古斯', portrait: '/assets/CELTS/bfe_dalriada_king.webp' , eliteName: '盖尔战团', eliteTier: 4},
        { generalId: 'gen_domhnall', factionId: 'dalriada', cityId: 'city_dublin', generalName: '多姆纳尔', portrait: '/assets/CELTS/gen_domhnall.webp', eliteName: '达尔里阿战团', eliteTier: 4 },
        { generalId: 'gaer_sigtrygg', factionId: 'dublin', cityId: 'city_dublin', generalName: '西格特里格', portrait: '/assets/VIKINGS/gaer_sigtrygg.webp', eliteName: '都柏林双斧卫', eliteTier: 4 },   // 🔴 [2026-10-28 主人批立] 西格特里格＝都柏林北欧王（1014 克朗塔夫守方）；势力按其历史政权「都柏林王国」（主人定：武将历史是哪个政权就是哪个势力）；共青团多姆纳尔仍留达尔里阿达

    ],

    scotland: [
        // 🔴 [2026-10-25 主人令「存在就建」] 邓迪子爵 格雷厄姆（Bonnie Dundee，1648–1689，詹姆斯党高地起义领袖，1689 基利克兰基以少胜多、本人阵亡）｜势力 苏格兰｜据点 因弗内斯（高地起兵/集结）｜名将｜精锐「高地战团」T2｜立绘留空
        // 🔴 [2026-10-25] 麦凯（1640–1692，苏格兰政府军司令；基利克兰基 1689 为邓迪之敌；史实内战、同属苏格兰势力）｜据点 爱丁堡（政府军基地）｜普将｜精锐「龙骑兵团」T4｜立绘留空

        { generalId: 'gen_john_comyn', cityId: 'city_scone', generalName: '科明', portrait: '/assets/CELTS/gen_john_comyn.webp' , eliteName: '苏格兰枪兵', eliteTier: 4},
        { generalId: 'gen_william_wallace', factionId: 'scotland', cityId: 'city_carlisle', generalName: '威廉华莱士', portrait: '/assets/CELTS/gen_william_wallace.webp', eliteName: '苏格兰长矛', eliteTier: 2 },
        { generalId: 'scotland_douglas', factionId: 'scotland', cityId: 'city_aidingbao', generalName: '道格拉斯', portrait: '/assets/CELTS/scotland_douglas.webp', eliteName: '苏格兰长矛', eliteTier: 2 },   // 🔴 [2026-12-24 晋级赛补第五将] 班诺克本将领，屡破英军

        { generalId: 'scotland_hughmackay', factionId: 'scotland', cityId: 'city_aidingbao', generalName: '麦凯', portrait: '/assets/CELTS/scotland_hughmackay.webp', eliteName: '龙骑兵团', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 scotland_stuart 块
    ],

    chanka: { generalId: 'bfe_chanca_chief', cityId: 'city_andahuaylas', generalName: '阿斯塔瓦兰卡', portrait: '/assets/INCA/bfe_chanca_chief.webp' , eliteName: '昌卡战团', eliteTier: 4},

    ouchi: { generalId: 'bfe_sue_harutaka', cityId: 'city_yamaguchi', generalName: '陶晴贤', portrait: '/assets/JAPAN/bfe_sue_harutaka.webp' , eliteName: '周防大内水师', eliteTier: 3},

    gujarat: [
        { generalId: 'bfe_muzaffar_shah', cityId: 'city_ahmedabad', generalName: '穆扎法尔三世', portrait: '/assets/GURJARAS/bfe_muzaffar_shah.webp' , eliteName: '古吉拉特重骑', eliteTier: 3},
        { generalId: 'gujarat_mahmud_begada', factionId: 'gujarat', cityId: 'city_ahmedabad', generalName: '马茂德贝格达', portrait: '/assets/GURJARAS/gujarat_mahmud_begada.webp', eliteName: '巴瓦加德围城军', eliteTier: 2 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 1482至1484年亲征，围攻二十个月，攻克贾亚辛哈据守的巴瓦加德与尚庞；立绘待主人画
        { generalId: 'gujarat_bahadur_shah', factionId: 'gujarat', cityId: 'city_ahmedabad', generalName: '巴哈杜尔沙', portrait: '/assets/GURJARAS/gujarat_bahadur_shah.webp', eliteName: '古吉拉特炮队', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 1531年攻取曼杜，兼并马尔瓦苏丹国；后败于莫卧儿胡马雍；胜仗细节未逐条核实，从普将；立绘待主人画
        { generalId: 'gujarat_malik_ayaz', factionId: 'gujarat', cityId: 'city_suomunate', generalName: '马利克阿亚兹', portrait: '/assets/GURJARAS/gujarat_malik_ayaz.webp', eliteName: '第乌战船队', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 第乌总督；1508年焦尔海战与埃及侯赛因合力大破葡萄牙洛伦索；与埃及军同领，从普将；立绘待主人画
    ],

    wandan: { generalId: 'wandan_ageng', cityId: 'city_wandan', generalName: '阿贡', portrait: '/assets/MALAY/wandan_ageng.webp', eliteName: '万丹克力士卫', eliteTier: 4 },
    yaqi: { generalId: 'yaqi_yisikanda', factionId: 'yaqi', cityId: 'city_yaqi', generalName: '伊斯坎达尔', portrait: '/assets/MALAY/yaqi_yisikanda.webp', eliteName: '亚齐御象军', eliteTier: 3 },

    kosala: { generalId: 'bfe_prasenajit', cityId: 'city_sheweicheng', generalName: '波斯匿', portrait: '/assets/MUGHAL/bfe_prasenajit.webp' , eliteName: '拘萨罗象兵', eliteTier: 3},

    kalinga: { generalId: 'bfe_kalinga_king', cityId: 'city_danta', generalName: '婆摩', portrait: '/assets/INDIA/bfe_kalinga_king.webp' , eliteName: '羯陵伽象兵', eliteTier: 3},

    anga: { generalId: 'bfe_anga_king', cityId: 'city_zhanbo', generalName: '达摩婆罗', portrait: '/assets/MUGHAL/bfe_anga_king.webp' , eliteName: '鸯伽弓手', eliteTier: 4},

    shunga: [
    { generalId: 'shunga_danatipo', factionId: 'shunga', cityId: 'city_ayuta', generalName: '达那提婆', portrait: '/assets/MUGHAL/shunga_danatipo.webp', eliteName: '憍萨罗戍兵', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 阿逾陀达那提婆碑铭：憍萨罗之主、治阿逾陀
        { generalId: 'bfe_pushyamitra', cityId: 'city_huashicheng', generalName: '普沙密多罗', portrait: '/assets/MUGHAL/bfe_pushyamitra.webp' , eliteName: '巽伽卫军', eliteTier: 3},
        { generalId: 'bfe3_27', cityId: 'city_huashicheng', generalName: '婆苏密多罗', portrait: '/assets/MUGHAL/bfe3_27.webp', eliteName: '巽伽战象兵', eliteTier: 3 },

        { generalId: 'sumo_sumowang', factionId: 'sumo', cityId: 'city_danmoledi', generalName: '苏摩', portrait: '/assets/BENGALIS/sumo_sumowang.webp', eliteName: '苏摩国象兵', eliteTier: 3 },

    ],

    antigonid: [
        // 🔴 [2026-11-28 按史] 阿里安 I.29：亚历山大取凯莱奈后留安提柯为弗里吉亚总督；登场取前332（年粒度，避免前333 路过时已在场挡改旗）
        { generalId: 'bfe_antigonus', cityId: 'city_kailaina', generalName: '安提柯一世', portrait: '/assets/MACEDONIAN/bfe_antigonus.webp' , eliteName: '独眼伙友骑', eliteTier: 2 },
        // 🔴 [2026-11-13 编年史第二段补将] 安提柯一世之子，随父居弗里吉亚治所凯莱奈；前312 加沙败于托勒密，前306 塞浦路斯萨拉米斯海战大胜，前305 围罗得得「攻城者」之号（狄奥多罗斯 XIX.80–84、XX.49–52、XX.81–99）；与父同部伙友骑
        { generalId: 'antigonid_demetrius', factionId: 'antigonid', cityId: 'city_kailaina', generalName: '德米特里一世', portrait: '/assets/MACEDONIAN/antigonid_demetrius.webp', eliteName: '独眼伙友骑', eliteTier: 2 },
    ],

    // 🔴 [2026-10-20 主人批准] 驻地型新增：保定（张柔）/嘉峪关（冯胜）/常德（钟相）/延恩（苏建）/格拉尼库斯（阿萨米斯）/沙陀（朱邪赤心）
    hou_han: [
    
        { generalId: 'hou_han_gen_552', factionId: 'hou_han', cityId: 'city_bianliang', generalName: '刘承祐', portrait: '/assets/WEI/hou_han_gen_552.webp', eliteName: '后汉征战锐卒', eliteTier: 4 },
        { generalId: 'hou_han_gen_553', factionId: 'hou_han', cityId: 'city_qufu', generalName: '慕容彦超', portrait: '/assets/WEI/hou_han_gen_553.webp', eliteName: '后汉征战锐卒', eliteTier: 4 },
        { generalId: 'hou_han_gen_568', factionId: 'hou_han', cityId: 'city_taiyuan', generalName: '刘继元', portrait: '/assets/WEI/hou_han_gen_568.webp', eliteName: '后汉征战锐卒', eliteTier: 4 },
    ],
    yuan_shao: [
        { generalId: 'qu_d_quyi', factionId: 'yuan_shao', cityId: 'city_daming', generalName: '麴义', portrait: '/assets/WEI/qu_d_quyi.webp', eliteName: '先登营', eliteTier: 2 },

    
        { generalId: 'yuan_shao_gen_232', factionId: 'yuan_shao', cityId: 'city_zhaoge', generalName: '文丑', portrait: '/assets/WEI/yuan_shao_gen_232.webp', eliteName: '冀州征战锐卒', eliteTier: 4 },
        { generalId: 'yuan_shao_gen_233', factionId: 'yuan_shao', cityId: 'city_zhaoge', generalName: '淳于琼', portrait: '/assets/WEI/yuan_shao_gen_233.webp', eliteName: '冀州征战锐卒', eliteTier: 4 },
        { generalId: 'yuan_shao_gen_238', factionId: 'yuan_shao', cityId: 'city_anyang', generalName: '审配', portrait: '/assets/WEI/yuan_shao_gen_238.webp', eliteName: '冀州征战锐卒', eliteTier: 4 },
        { generalId: 'yuan_shao_gen_239', factionId: 'yuan_shao', cityId: 'city_anyang', generalName: '袁尚', portrait: '/assets/WEI/yuan_shao_gen_239.webp', eliteName: '冀州征战锐卒', eliteTier: 4 },
        { generalId: 'yuan_shao_gen_241', factionId: 'yuan_shao', cityId: 'city_qingchi', generalName: '袁谭', portrait: '/assets/WEI/yuan_shao_gen_241.webp', eliteName: '冀州征战锐卒', eliteTier: 4 },
        { generalId: 'yuan_shao_gen_242', factionId: 'yuan_shao', cityId: 'city_shangdang', generalName: '高干', portrait: '/assets/WEI/yuan_shao_gen_242.webp', eliteName: '冀州征战锐卒', eliteTier: 4 },
        { generalId: 'bfe_cb_yuan_shao_1', factionId: 'yuan_shao', cityId: 'city_zhaoge', generalName: '颜良', portrait: '/assets/WEI/bfe_cb_yuan_shao_1.webp', eliteName: '冀州征战锐卒', eliteTier: 4 },
    ],
    hou_jin: [
        { generalId: 'dai_d_shijingtang', factionId: 'hou_jin', cityId: 'city_taiyuan', generalName: '石敬瑭', portrait: '/assets/WEI/dai_d_shijingtang.webp', eliteName: '晋阳河东铁骑', eliteTier: 4 },

    
        { generalId: 'hou_jin_gen_29', factionId: 'hou_jin', cityId: 'city_bianliang', generalName: '符彦卿', portrait: '/assets/WEI/hou_jin_gen_29.webp', eliteName: '阳城铁骑兵', eliteTier: 1 },
        { generalId: 'hou_jin_huangfuyu', factionId: 'hou_jin', cityId: 'city_bianliang', generalName: '皇甫遇', portrait: '/assets/WEI/hou_jin_huangfuyu.webp', eliteName: '阳城铁骑兵', eliteTier: 1 },   // 🔴 [2026-12-24 晋级赛补第五将] 945年阳城之战破契丹
        { generalId: 'hou_jin_gen_549', factionId: 'hou_jin', cityId: 'city_bianliang', generalName: '杜重威', portrait: '/assets/WEI/hou_jin_gen_549.webp', eliteName: '石晋征战锐卒', eliteTier: 4 },
        { generalId: 'hou_jin_gen_551', factionId: 'hou_jin', cityId: 'city_bianliang', generalName: '石重贵', portrait: '/assets/WEI/hou_jin_gen_551.webp', eliteName: '石晋征战锐卒', eliteTier: 4 },
    ],
    hou_zhao: [
        { generalId: 'bfe3_85', factionId: 'hou_zhao', cityId: 'city_xingtai', generalName: '石琨', portrait: '/assets/WEI/bfe3_85.webp', eliteName: '襄国后赵游骑', eliteTier: 4 },
        { generalId: 'shizhao_d_shihu', factionId: 'hou_zhao', cityId: 'city_xingtai', generalName: '石虎', portrait: '/assets/WEI/shizhao_d_shihu.webp', eliteName: '后赵铁骑', eliteTier: 2 },

        { generalId: 'bfe_zhanghedu', factionId: 'hou_zhao', cityId: 'city_xingtai', generalName: '张贺度', portrait: '/assets/WEI/bfe_zhanghedu.webp', eliteName: '襄国甲骑', eliteTier: 3 },
        { generalId: 'bfe_taobao', factionId: 'hou_zhao', cityId: 'city_xingtai', generalName: '桃豹', portrait: '/assets/WEI/bfe_taobao.webp', eliteName: '后赵突骑', eliteTier: 3 },
    
        { generalId: 'hou_zhao_gen_341', factionId: 'hou_zhao', cityId: 'city_zhaoge', generalName: '石聪', portrait: '/assets/XIANBEI/hou_zhao_gen_341.webp', eliteName: '石赵征战锐卒', eliteTier: 4 },
    ],
    da_yan: [
        { generalId: 'dayan_cuiqianyou', factionId: 'da_yan', cityId: 'city_luoyang', generalName: '崔乾祐', portrait: '/assets/WEI/dayan_cuiqianyou.webp', eliteName: '曳落河', eliteTier: 2 },   // 🔴 [2026-10-25 按史] 经典战敌将；安禄山旧将，756 灵宝西原设伏破唐军；据点洛阳（CENTRAL，大燕国都）；用势力精锐曳落河
        { generalId: 'bfe_yin_ziqi', factionId: 'da_yan', cityId: 'city_fanyang', generalName: '尹子奇', portrait: '/assets/WEI/bfe_yin_ziqi.webp', eliteName: '同罗骑', eliteTier: 4 },
        { generalId: 'zhuozhou_anlushan', factionId: 'da_yan', cityId: 'city_fanyang', generalName: '安禄山', portrait: '/assets/WEI/zhuozhou_anlushan.webp', eliteName: '范阳铁骑', eliteTier: 1 },
        { generalId: 'zhuozhou_shisiming', factionId: 'da_yan', cityId: 'city_fanyang', generalName: '史思明', portrait: '/assets/WEI/zhuozhou_shisiming.webp', eliteName: '范阳铁骑', eliteTier: 1 },

    ],
    hou_liang: [
    { generalId: 'hou_liang_liuzhijun', factionId: 'hou_liang', cityId: 'city_shayuan', generalName: '刘知俊', portrait: '/assets/CENTRAL/hou_liang_liuzhijun.webp', eliteName: '同华节度牙卫', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 同州匡国军节度使 904—907、忠武军 907—909
        { generalId: 'dizhou_wangyanzhang', factionId: 'hou_liang', cityId: 'city_qufu', generalName: '王彦章', portrait: '/assets/CENTRAL/dizhou_wangyanzhang.webp', eliteName: '厅子都', eliteTier: 4 },


        { generalId: 'dang_d_zhuwen', factionId: 'hou_liang', cityId: 'city_bianliang', generalName: '朱温', portrait: '/assets/CENTRAL/dang_d_zhuwen.webp', eliteName: '宣武军', eliteTier: 3 },
        { generalId: 'dang_d_pangshigu', factionId: 'hou_liang', cityId: 'city_bianliang', generalName: '庞师古', portrait: '/assets/CENTRAL/dang_d_pangshigu.webp', eliteName: '厅子都', eliteTier: 4 },
        { generalId: 'liang_d_zhuyouning', factionId: 'hou_liang', cityId: 'city_bianliang', generalName: '朱友宁', eliteName: '汴梁宣武牙卫', eliteTier: 4, portrait: '/assets/CENTRAL/liang_d_zhuyouning.webp' },   // 🔴 [2026-10-26 按史] 朱温从子、领所部宗兵守汴州，无厅子都专属依据；厅子都归朱温（《旧五代史·宗室传》）

    
        { generalId: 'hou_liang_gen_540', factionId: 'hou_liang', cityId: 'city_bianliang', generalName: '氏叔琮', portrait: '/assets/CENTRAL/hou_liang_gen_540.webp', eliteName: '朱梁中军精骑', eliteTier: 3 },
        { generalId: 'hou_liang_gen_541', factionId: 'hou_liang', cityId: 'city_bianliang', generalName: '康怀贞', portrait: '/assets/CENTRAL/hou_liang_gen_541.webp', eliteName: '朱梁征战锐卒', eliteTier: 4 },
        { generalId: 'hou_liang_gen_543', factionId: 'hou_liang', cityId: 'city_zhaoge', generalName: '刘鄩', portrait: '/assets/CENTRAL/hou_liang_gen_543.webp', eliteName: '朱梁中军精骑', eliteTier: 3 },
        { generalId: 'hou_liang_gen_544', factionId: 'hou_liang', cityId: 'city_bianliang', generalName: '贺瓌', portrait: '/assets/CENTRAL/hou_liang_gen_544.webp', eliteName: '朱梁征战锐卒', eliteTier: 4 },
    ],
    han_zhao: [
        { generalId: 'shizhou_liucong', factionId: 'han_zhao', cityId: 'city_linfen', generalName: '刘聪', portrait: '/assets/WEI/shizhou_liucong.webp', eliteName: '平阳匈奴铁骑', eliteTier: 2 },   // 🔴 [2026-11-05 主人令「算了，还是移回来吧，如果是河朔军团就合理了」] 移回临汾：临汾已改河朔文化（WEI），刘聪随据点取古典时代太行军团（＝河朔军团），此前显示「中原军团」是因为临汾当时是 CENTRAL
        { generalId: 'han_zhao_huyanyan', factionId: 'han_zhao', cityId: 'city_linfen', generalName: '呼延晏', portrait: '/assets/WEI/han_zhao_huyanyan.webp', eliteName: '平阳匈奴铁骑', eliteTier: 2 },   // 🔴 [2026-12-24 晋级赛补第五将] 311年连胜晋军破洛阳


        { generalId: 'yao_liuyuan', factionId: 'han_zhao', cityId: 'city_linfen', generalName: '刘渊', portrait: '/assets/WEI/yao_liuyuan.webp', eliteName: '汉赵骑兵', eliteTier: 4 },

        { generalId: 'han_zhao_liuyao', factionId: 'han_zhao', cityId: 'city_lishi', generalName: '刘曜', portrait: '/assets/WEI/han_zhao_liuyao.webp', eliteName: '平阳赤节骑', eliteTier: 1 },   // 刘渊族子，304 年随起兵于离石，后为前赵皇帝（居住离石）
    
        { generalId: 'han_zhao_gen_343', factionId: 'han_zhao', cityId: 'city_tianshui', generalName: '刘胤', portrait: '/assets/WEI/han_zhao_gen_343.webp', eliteName: '汉赵征战锐卒', eliteTier: 4 },
    ],
    xijin: [
        { generalId: 'bfe_wangyan', factionId: 'xijin', cityId: 'city_luoyang', generalName: '王衍', portrait: '/assets/JIANGNAN/bfe_wangyan.webp', eliteName: '晋廷禁军', eliteTier: 4 },
        { generalId: 'dongjin_simachi', factionId: 'xijin', cityId: 'city_luoyang', generalName: '司马炽', portrait: '/assets/JIANGNAN/dongjin_simachi.webp', eliteName: '洛阳宿卫', eliteTier: 4 },   // 🔴 [2026-11-11 按史补将] 晋怀帝，311 永嘉之乱洛阳城破为刘聪、刘曜所俘，313 遇害平阳（《晋书·孝怀帝纪》）；经典战当场敌将，普将，立绘留空
        { generalId: 'bailong_suomai', factionId: 'xijin', cityId: 'city_sanlongsha', generalName: '索劢', portrait: '/assets/JIANGNAN/bailong_suomai.webp', eliteName: '白龙步兵', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 bailong 块
        { generalId: 'dongjin_gen_19', factionId: 'xijin', cityId: 'city_luoyang', generalName: '马隆', portrait: '/assets/JIANGNAN/dongjin_gen_19.webp', eliteName: '凉州偏箱军', eliteTier: 1 },
        { generalId: 'dongjin_gen_308', factionId: 'xijin', cityId: 'city_changan', generalName: '胡烈', portrait: '/assets/JIANGNAN/dongjin_gen_308.webp', eliteName: '司马征战锐卒', eliteTier: 4 },
        { generalId: 'dongjin_gen_309', factionId: 'xijin', cityId: 'city_wuwei', generalName: '苏愉', portrait: '/assets/JIANGNAN/dongjin_gen_309.webp', eliteName: '司马征战锐卒', eliteTier: 4 },
        { generalId: 'dongjin_gen_310', factionId: 'xijin', cityId: 'city_changan', generalName: '司马骏', portrait: '/assets/JIANGNAN/dongjin_gen_310.webp', eliteName: '司马征战锐卒', eliteTier: 4 },
        { generalId: 'dongjin_gen_311', factionId: 'xijin', cityId: 'city_wuwei', generalName: '文鸯', portrait: '/assets/JIANGNAN/dongjin_gen_311.webp', eliteName: '司马中军精骑', eliteTier: 3 },
        { generalId: 'dongjin_gen_314', factionId: 'xijin', cityId: 'city_xiangyang', generalName: '杜预', portrait: '/assets/JIANGNAN/dongjin_gen_314.webp', eliteName: '荆州水师', eliteTier: 1 },
        { generalId: 'dongjin_gen_315', factionId: 'xijin', cityId: 'city_chengdu', generalName: '王濬', portrait: '/assets/JIANGNAN/dongjin_gen_315.webp', eliteName: '楼船破吴军', eliteTier: 1 },
        { generalId: 'dongjin_gen_316', factionId: 'xijin', cityId: 'city_shouxian', generalName: '王浑', portrait: '/assets/JIANGNAN/dongjin_gen_316.webp', eliteName: '司马征战锐卒', eliteTier: 4 },
        { generalId: 'dongjin_gen_321', factionId: 'xijin', cityId: 'city_changan', generalName: '周处', portrait: '/assets/JIANGNAN/dongjin_gen_321.webp', eliteName: '司马征战锐卒', eliteTier: 4 },
        { generalId: 'dongjin_gen_322', factionId: 'xijin', cityId: 'city_changan', generalName: '卢播', portrait: '/assets/JIANGNAN/dongjin_gen_322.webp', eliteName: '司马征战锐卒', eliteTier: 4 },
        { generalId: 'dongjin_gen_323', factionId: 'xijin', cityId: 'city_changan', generalName: '解系', portrait: '/assets/JIANGNAN/dongjin_gen_323.webp', eliteName: '司马征战锐卒', eliteTier: 4 },
        { generalId: 'dongjin_gen_324', factionId: 'xijin', cityId: 'city_luoyang', generalName: '孟观', portrait: '/assets/JIANGNAN/dongjin_gen_324.webp', eliteName: '关中宿卫骑', eliteTier: 2 },
        { generalId: 'dongjin_gen_325', factionId: 'xijin', cityId: 'city_anyang', generalName: '司马颖', portrait: '/assets/JIANGNAN/dongjin_gen_325.webp', eliteName: '司马征战锐卒', eliteTier: 4 },
        { generalId: 'dongjin_gen_328', factionId: 'xijin', cityId: 'city_luoyang', generalName: '司马乂', portrait: '/assets/JIANGNAN/dongjin_gen_328.webp', eliteName: '司马中军精骑', eliteTier: 3 },
        { generalId: 'dongjin_gen_331', factionId: 'xijin', cityId: 'city_taiyuan', generalName: '司马腾', portrait: '/assets/JIANGNAN/dongjin_gen_331.webp', eliteName: '司马镇军丙营', eliteTier: 4 },
        { generalId: 'dongjin_gen_332', factionId: 'xijin', cityId: 'city_luoyang', generalName: '祁弘', portrait: '/assets/JIANGNAN/dongjin_gen_332.webp', eliteName: '司马镇军丙营', eliteTier: 4 },
        { generalId: 'dongjin_gen_335', factionId: 'xijin', cityId: 'city_changan', generalName: '曲允', portrait: '/assets/JIANGNAN/dongjin_gen_335.webp', eliteName: '司马镇军丙营', eliteTier: 4 },
        { generalId: 'bfe_cb_dongjin_2', factionId: 'xijin', cityId: 'city_luoyang', generalName: '司马越', portrait: '/assets/JIANGNAN/bfe_cb_dongjin_2.webp', eliteName: '司马征战锐卒', eliteTier: 4 },
        { generalId: 'bfe_cb_dongjin_4', factionId: 'xijin', cityId: 'city_changan', generalName: '司马邺', portrait: '/assets/JIANGNAN/bfe_cb_dongjin_4.webp', eliteName: '司马镇军丙营', eliteTier: 4 },
        { generalId: 'xijin_yanghu', factionId: 'xijin', cityId: 'city_xiangyang', generalName: '羊祜', portrait: '/assets/JIANGNAN/xijin_yanghu.webp', eliteName: '襄阳屯田军', eliteTier: 3 },   // [2026-12-29 主人令补全武庙七十二将] 《晋书·羊祜传》都督荆州诸军事，垦田八百余顷，季年有十年之积；西陵之役无功，无胜可锚，普将；立绘待主人画
    ],
    dongjin: [
        { generalId: 'zhong_xiexuan', factionId: 'dongjin', cityId: 'city_shouxian', generalName: '谢玄', portrait: '/assets/JIANGNAN/zhong_xiexuan.webp', eliteName: '北府兵', eliteTier: 0 },


        { generalId: 'yuzhou_zuti', factionId: 'dongjin', cityId: 'city_yongqiu', generalName: '祖逖', portrait: '/assets/JIANGNAN/yuzhou_zuti.webp', eliteName: '谯郡北伐义从', eliteTier: 2 },


        { generalId: 'danyang_huanwen', factionId: 'dongjin', cityId: 'city_jiuzi', generalName: '桓温', portrait: '/assets/JIANGNAN/danyang_huanwen.webp', eliteName: '荆江北伐锐师', eliteTier: 2 },


        { generalId: 'bfe3_13', factionId: 'chuguo', cityId: 'city_shouxian', generalName: '项燕', portrait: '/assets/HUGUANG/bfe3_13.webp', eliteName: '楚甲锐士', eliteTier: 1},
        { generalId: 'chuguo_fuchu', factionId: 'chuguo', cityId: 'city_shouxian', generalName: '楚王负刍', portrait: '/assets/HUGUANG/chuguo_fuchu.webp', eliteName: '楚国亲卫', eliteTier: 4 },   // [2026-11-26 编年史补将] 楚末代国君，前223年寿春破被俘（《史记·楚世家》《六国年表》）
        { generalId: 'yuan_d_manzihaiya', factionId: 'yuan_d', cityId: 'city_shangdu', generalName: '蛮子海牙', portrait: '/assets/XIANBEI/yuan_d_manzihaiya.webp', eliteName: '上都虎贲骑手', eliteTier: 4 },



















        { generalId: 'dongjin_gen_334', factionId: 'dongjin', cityId: 'city_huojia', generalName: '裴整', portrait: '/assets/JIANGNAN/dongjin_gen_334.webp', eliteName: '司马镇军丙营', eliteTier: 4 },

        { generalId: 'dongjin_gen_339', factionId: 'dongjin', cityId: 'city_wudingzhou', generalName: '段匹磾', portrait: '/assets/JIANGNAN/dongjin_gen_339.webp', eliteName: '司马镇军丙营', eliteTier: 4 },
        { generalId: 'dongjin_gen_342', factionId: 'dongjin', cityId: 'city_yongqiu', generalName: '韩潜', portrait: '/assets/JIANGNAN/dongjin_gen_342.webp', eliteName: '司马镇军丙营', eliteTier: 4 },
        { generalId: 'dongjin_gen_355', factionId: 'dongjin', cityId: 'city_chengdu', generalName: '周仲孙', portrait: '/assets/JIANGNAN/dongjin_gen_355.webp', eliteName: '司马镇军丙营', eliteTier: 4 },
        { generalId: 'dongjin_gen_359', factionId: 'dongjin', cityId: 'city_xiangyang', generalName: '朱序', portrait: '/assets/JIANGNAN/dongjin_gen_359.webp', eliteName: '司马中军精骑', eliteTier: 3 },
        { generalId: 'dongjin_gen_367', factionId: 'dongjin', cityId: 'city_kuaiji', generalName: '王凝之', portrait: '/assets/JIANGNAN/dongjin_gen_367.webp', eliteName: '司马镇军丁营', eliteTier: 4 },
        { generalId: 'dongjin_gen_370', factionId: 'dongjin', cityId: 'city_ying', generalName: '刘毅', portrait: '/assets/JIANGNAN/dongjin_gen_370.webp', eliteName: '司马镇军丁营', eliteTier: 4 },
        { generalId: 'dongjin_gen_371', factionId: 'dongjin', cityId: 'city_ying', generalName: '朱龄石', portrait: '/assets/JIANGNAN/dongjin_gen_371.webp', eliteName: '益州水陆军', eliteTier: 2 },
        { generalId: 'dongjin_gen_373', factionId: 'dongjin', cityId: 'city_ying', generalName: '司马休之', portrait: '/assets/JIANGNAN/dongjin_gen_373.webp', eliteName: '司马镇军丁营', eliteTier: 4 },
        { generalId: 'dongjin_gen_375', factionId: 'dongjin', cityId: 'city_changan', generalName: '傅弘之', portrait: '/assets/JIANGNAN/dongjin_gen_375.webp', eliteName: '司马镇军丁营', eliteTier: 4 },


        { generalId: 'bfe_cb_dongjin_5', factionId: 'dongjin', cityId: 'city_linzi', generalName: '曹嶷', portrait: '/assets/JIANGNAN/bfe_cb_dongjin_5.webp', eliteName: '司马镇军丙营', eliteTier: 4 },
        { generalId: 'dongjin_taokan', factionId: 'dongjin', cityId: 'city_wuchang', generalName: '陶侃', portrait: '/assets/JIANGNAN/dongjin_taokan.webp', eliteName: '武昌战舰军', eliteTier: 2 },   // [2026-12-29 主人令补全武庙七十二将] 《晋书·陶侃传》以武昌太守、荆州刺史破杜弢，平湘州；咸和三年为盟主会石头讨苏峻，督护部将阵斩峻；立绘待主人画
    ],
    nan_liang: [
        { generalId: 'bfe_wang_lin', factionId: 'nan_liang', cityId: 'city_nanjing', generalName: '王琳', portrait: '/assets/JIANGNAN/bfe_wang_lin.webp', eliteName: '湘州艨艟水师', eliteTier: 3 },
        { generalId: 'xiao_d_xiaoyan', factionId: 'nan_liang', cityId: 'city_xiangyang', generalName: '萧衍', portrait: '/assets/JIANGNAN/xiao_d_xiaoyan.webp', eliteName: '雍州汉水锐师', eliteTier: 2 },


        { generalId: 'zhengzhou_chenqingzhi', factionId: 'nan_liang', cityId: 'city_nanjing', generalName: '陈庆之', portrait: '/assets/HEXI/zhengzhou_chenqingzhi.webp', eliteName: '白袍军', eliteTier: 1 },

    
        { generalId: 'nan_liang_gen_402', factionId: 'nan_liang', cityId: 'city_wushengguan', generalName: '蔡道恭', portrait: '/assets/JIANGNAN/nan_liang_gen_402.webp', eliteName: '萧梁中军精骑', eliteTier: 3 },
        { generalId: 'nan_liang_gen_404', factionId: 'nan_liang', cityId: 'city_xuanhu', generalName: '白早生', portrait: '/assets/JIANGNAN/nan_liang_gen_404.webp', eliteName: '萧梁征战锐卒', eliteTier: 4 },
        { generalId: 'nan_liang_gen_405', factionId: 'nan_liang', cityId: 'city_huaiyin', generalName: '马仙琕', portrait: '/assets/JIANGNAN/nan_liang_gen_405.webp', eliteName: '萧梁北伐军', eliteTier: 2 },
        { generalId: 'nan_liang_gen_408', factionId: 'nan_liang', cityId: 'city_bengbu', generalName: '赵祖悦', portrait: '/assets/JIANGNAN/nan_liang_gen_408.webp', eliteName: '萧梁征战锐卒', eliteTier: 4 },
        { generalId: 'nan_liang_gen_416', factionId: 'nan_liang', cityId: 'city_nanjing', generalName: '萧渊明', portrait: '/assets/JIANGNAN/nan_liang_gen_416.webp', eliteName: '萧梁征战锐卒', eliteTier: 4 },
        { generalId: 'nan_liang_gen_418', factionId: 'nan_liang', cityId: 'city_chengdu', generalName: '萧撝', portrait: '/assets/JIANGNAN/nan_liang_gen_418.webp', eliteName: '萧梁征战锐卒', eliteTier: 4 },
        { generalId: 'nan_liang_gen_420', factionId: 'nan_liang', cityId: 'city_ying', generalName: '萧绎', portrait: '/assets/JIANGNAN/nan_liang_gen_420.webp', eliteName: '萧梁征战锐卒', eliteTier: 4 },
        { generalId: 'nan_liang_wangsengbian', factionId: 'nan_liang', cityId: 'city_baling', generalName: '王僧辩', portrait: '/assets/JIANGNAN/nan_liang_wangsengbian.webp', eliteName: '巴陵诸军', eliteTier: 2 },   // [2026-12-29 主人令补全武庙七十二将] 《梁书·王僧辩传》大宝二年据巴陵拒侯景，水陆来攻皆不克；率巴陵诸军沿流讨景，生擒宋子仙；与陈霸先会师白茅洲，石头城北破景；立绘待主人画
    ],
    hou_qin: [
        { generalId: 'bfe_yao_shao', factionId: 'hou_qin', cityId: 'city_changan', generalName: '姚绍', portrait: '/assets/CENTRAL/bfe_yao_shao.webp', eliteName: '后秦关陇铁骑', eliteTier: 2 },

        { generalId: 'xianlingqiang_dianling', factionId: 'xianlingqiang', cityId: 'city_lingzhou', generalName: '滇零', portrait: '/assets/HEXI/xianlingqiang_dianling.webp', eliteName: '先零羌骑', eliteTier: 4 },
    
        { generalId: 'bfe_cb_hou_qin_1', factionId: 'hou_qin', cityId: 'city_luoyang', generalName: '姚洸', portrait: '/assets/CENTRAL/bfe_cb_hou_qin_1.webp', eliteName: '姚秦征战锐卒', eliteTier: 4 },
    ],
    yiqu: [
        { generalId: 'quanrong_yiquhai', factionId: 'yiqu', cityId: 'city_weirong', generalName: '义渠骇', portrait: '/assets/HEXI/quanrong_yiquhai.webp', eliteName: '义渠骑兵', eliteTier: 4 },

    ],
    hou_zhou: [
        { generalId: 'chanzhou_chairong', factionId: 'hou_zhou', cityId: 'city_puyang', generalName: '柴荣', portrait: '/assets/CENTRAL/chanzhou_chairong.webp', eliteName: '殿前诸班', eliteTier: 1 },

    ],
    lvbu: [
        { generalId: 'pizhou_lvbu', factionId: 'lvbu', cityId: 'city_xiapi', generalName: '吕布', portrait: '/assets/CENTRAL/pizhou_lvbu.webp', eliteName: '陷阵营', eliteTier: 2 },

    
        { generalId: 'lvbu_gen_228', factionId: 'lvbu', cityId: 'city_puyang', generalName: '陈宫', portrait: '/assets/WEI/lvbu_gen_228.webp', eliteName: '徐州征战锐卒', eliteTier: 4 },
    ],
    chengjia: [
        { generalId: 'kui_gongsunshu', eliteName: '白帝舟师', eliteTier: 3, factionId: 'chengjia', cityId: 'city_baidicheng2', generalName: '公孙述', portrait: '/assets/BASHU/kui_gongsunshu.webp' },

    
        { generalId: 'chengjia_gen_154', factionId: 'chengjia', cityId: 'city_chengdu', generalName: '任满', portrait: '/assets/BASHU/chengjia_gen_154.webp', eliteName: '成家征战锐卒', eliteTier: 4 },
        { generalId: 'chengjia_gen_155', factionId: 'chengjia', cityId: 'city_chengdu', generalName: '田戎', portrait: '/assets/BASHU/chengjia_gen_155.webp', eliteName: '成家征战锐卒', eliteTier: 4 },
    ],
    qianshu: [
    { generalId: 'qianshu_wangzongshou', factionId: 'qianshu', cityId: 'city_guozhou', generalName: '王宗寿', portrait: '/assets/BASHU/qianshu_wangzongshou.webp', eliteName: '果州武定牙卫', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 前蜀王建族子，乾宁初果州刺史
        { generalId: 'zizhou_wangjian', eliteName: '前蜀禁军', eliteTier: 3, factionId: 'qianshu', cityId: 'city_chengdu', generalName: '王建', portrait: '/assets/BASHU/zizhou_wangjian.webp' },

    ],
    xichu: [   // 2026-12-26 CC 按史单立西楚
        { generalId: 'xichu_xiangyu', factionId: 'xichu', cityId: 'city_pengcheng', generalName: '项羽', portrait: '/assets/HUGUANG/xichu_xiangyu.webp', eliteName: '江东子弟', eliteTier: 1 },   // [2026-10-31 主人令「项羽是楚」] 并入楚国
        { generalId: 'chuguo_longju', factionId: 'xichu', cityId: 'city_shouxian', generalName: '龙且', portrait: '/assets/WEI/chuguo_longju.webp', eliteName: '西楚骁骑', eliteTier: 2 },   // [2026-11-18 编年史补将/经典战转正] 西楚大司马，随项梁东阿破章邯、击破英布，前204年潍水战死
        { generalId: 'chuguo_caojiu', factionId: 'xichu', cityId: 'city_hulaoguan', generalName: '曹咎', portrait: '/assets/HUGUANG/chuguo_caojiu.webp', eliteName: '楚国亲卫', eliteTier: 4 },   // [2026-11-18 编年史补将] 西楚海春侯，前203年守成皋汜水败亡
    ],
    chuguo: [
        { generalId: 'chuguo_chuhuaiwangxionghuai', factionId: 'chuguo', cityId: 'city_yunyang', generalName: '熊槐', portrait: '/assets/HUGUANG/chuguo_chuhuaiwangxionghuai.webp', eliteName: '楚国亲卫', eliteTier: 4 },
        { generalId: 'chuguo_tangmei', factionId: 'chuguo', cityId: 'city_nanyang', generalName: '唐昧', portrait: '/assets/HUGUANG/chuguo_tangmei.webp', eliteName: '楚射锐士', eliteTier: 3 },
        { generalId: 'chuguo_wujiang', factionId: 'chuguo', cityId: 'city_junzhou', generalName: '楚国武将', portrait: '/assets/HUGUANG/chuguo_wujiang.webp', eliteName: '楚军甲士', eliteTier: 4 },
        { generalId: 'chuguo_qugai', factionId: 'chuguo', cityId: 'city_junzhou', generalName: '屈匄', portrait: '/assets/HUGUANG/chuguo_qugai.webp', eliteName: '楚射锐士', eliteTier: 3 },
        { generalId: 'chuguo_chuweiwang', factionId: 'chuguo', cityId: 'city_qiaojun', generalName: '楚威王', portrait: '/assets/HUGUANG/chuguo_chuweiwang.webp', eliteName: '楚射锐士', eliteTier: 3 },
        { generalId: 'chuguo_qujian', factionId: 'chuguo', cityId: 'city_hefei', generalName: '屈建', portrait: '/assets/HUGUANG/chuguo_qujian.webp', eliteName: '楚射锐士', eliteTier: 3 },   // [2026-12-14 事件武将] 战争事件目录 1–13 号：前548 舒鸠之战楚将
        { generalId: 'chuguo_qushen', factionId: 'chuguo', cityId: 'city_dingyuan', generalName: '屈申', portrait: '/assets/HUGUANG/chuguo_qushen.webp', eliteName: '楚射锐士', eliteTier: 3 },   // [2026-12-14 事件武将] 战争事件目录 1–13 号：前538 朱方之战楚将
        { generalId: 'chuguo_yuanqijiang', factionId: 'chuguo', cityId: 'city_jingkou', generalName: '薳启疆', portrait: '/assets/HUGUANG/chuguo_yuanqijiang.webp', eliteName: '楚射锐士', eliteTier: 3 },   // [2026-12-14 事件武将] 战争事件目录 1–13 号：前537 鹊岸之战楚将
        { generalId: 'chuguo_yuanba', factionId: 'chuguo', cityId: 'city_shouxian', generalName: '薳罢', portrait: '/assets/HUGUANG/chuguo_yuanba.webp', eliteName: '楚国亲卫', eliteTier: 4 },   // [2026-12-14 事件武将] 战争事件目录 1–13 号：前536 房钟之战楚将
        { generalId: 'chuguo_yanggai', factionId: 'chuguo', cityId: 'city_jingkou', generalName: '阳匄', portrait: '/assets/HUGUANG/chuguo_yanggai.webp', eliteName: '楚国亲卫', eliteTier: 4 },   // [2026-12-14 事件武将] 战争事件目录 1–13 号：前525 长岸之战楚将
        { generalId: 'chuguo_yuanyue', factionId: 'chuguo', cityId: 'city_huangchuan', generalName: '薳越', portrait: '/assets/HUGUANG/chuguo_yuanyue.webp', eliteName: '楚国亲卫', eliteTier: 4 },   // [2026-12-14 事件武将] 战争事件目录 1–13 号：前519 鸡父之战楚将
        { generalId: 'chuguo_yuanyan', factionId: 'chuguo', cityId: 'city_fankou', generalName: '薳延', portrait: '/assets/HUGUANG/chuguo_yuanyan.webp', eliteName: '楚国亲卫', eliteTier: 4 },   // [2026-12-14 事件武将] 战争事件目录 1–13 号：前506 清发水之战楚将
        { generalId: 'yong_lujili', factionId: 'chuguo', cityId: 'city_shangyong', generalName: '庐戢黎', portrait: '/assets/HUGUANG/yong_lujili.webp' , eliteName: '申息之师', eliteTier: 2 },


        { generalId: 'chu_guanyu', factionId: 'shu', cityId: 'city_ying', generalName: '关羽', portrait: '/assets/BASHU/chu_guanyu.webp', eliteName: '荆州破虏水师', eliteTier: 1 },   // 🔴 [2026-10-28 按史] 关羽为刘备董督荆州事，治所江陵（长期镇守）；当阳＝被擒之地（不算据点据）。江陵＝HUGUANG，军团同那格「古典时代荆楚军团」


        { generalId: 'ruochu_doulian', factionId: 'chuguo', cityId: 'city_jingling', generalName: '鬬廉', portrait: '/assets/HUGUANG/ruochu_doulian.webp' , eliteName: '申息之师', eliteTier: 2 },


        { generalId: 'mi_chu_xionglv', factionId: 'chuguo', cityId: 'city_ying', generalName: '熊旅', portrait: '/assets/CENTRAL/mi_chu_xionglv.webp' , eliteName: '左广右广', eliteTier: 1 },


        { generalId: 'bfe2_zi_chang', factionId: 'chuguo', cityId: 'city_ying', generalName: '囊瓦', portrait: '/assets/HUGUANG/bfe2_zi_chang.webp', eliteName: '申息之师', eliteTier: 2 },
        { generalId: 'bfe2_ziyu', factionId: 'chuguo', cityId: 'city_ying', generalName: '子玉', portrait: '/assets/HUGUANG/bfe2_ziyu.webp', eliteName: '申息之师', eliteTier: 2 },

        // 🔴 [2026-10-25 主人令] 秦末楚（与战国楚同势力）非先秦武将：不跟「先秦军团」指针，按格位取古典军团
        { generalId: 'bfe_xiangliang', factionId: 'chuguo', cityId: 'city_pengcheng', generalName: '项梁', portrait: '/assets/HUGUANG/bfe_xiangliang.webp', eliteName: '吴中子弟', eliteTier: 3 },
        { generalId: 'chuguo_yangyouji', factionId: 'chuguo', cityId: 'city_yunmeng', generalName: '养由基', portrait: '/assets/HUGUANG/chuguo_yangyouji.webp', eliteName: '楚射锐士', eliteTier: 3 },   // 楚共王时大夫、神射手，「百步穿杨」；前575 鄢陵之战射晋将吕锜（居楚地云梦）
        { generalId: 'chuguo_doubobi', factionId: 'chuguo', cityId: 'city_shicheng', generalName: '斗伯比', portrait: '/assets/HUGUANG/chuguo_doubobi.webp', eliteName: '郊郢守军', eliteTier: 4 },   // 楚武王时令尹，佐楚开拓汉东；郊郢为楚别都（镇守）
        { generalId: 'chuguo_pandang', factionId: 'chuguo', cityId: 'city_yunmeng', generalName: '潘党', portrait: '/assets/HUGUANG/chuguo_pandang.webp', eliteName: '楚国亲卫', eliteTier: 4 },   // 楚大夫，前575 鄢陵之战与养由基同率楚军射士（居楚地）
        { generalId: 'chuguo_qingxiangwang', factionId: 'chuguo', cityId: 'city_ying', generalName: '楚顷襄王', portrait: '/assets/HUGUANG/chuguo_qingxiangwang.webp', eliteName: '楚国亲卫', eliteTier: 4 },   // [2026-11-18 编年史补将/经典战转正] 楚顷襄王熊横，前278年郢都失守东迁陈城
    ],
    liusong: [
        { generalId: 'liusong_tanshao', factionId: 'liusong', cityId: 'city_langya', generalName: '檀韶', portrait: '/assets/JIANGNAN/liusong_tanshao.webp', eliteName: '北府旧部', eliteTier: 3 },   // 🔴 [2026-11-01 补将] 刘宋琅邪太守（《晋朝战争史》：檀韶为琅邪太守，以抚新收）；文化随据点＝CENTRAL
        { generalId: 'gen_li_xiucheng', cityId: 'city_nanjing', generalName: '李秀成', portrait: '/assets/JIANGNAN/gen_li_xiucheng.webp', factionId: 'taiping', eliteName: '太平天朝精兵', eliteTier: 2 },
        { generalId: 'nanqi_xiaobaojuan', factionId: 'nanqi', cityId: 'city_nanjing', generalName: '萧宝卷', portrait: '/assets/JIANGNAN/nanqi_xiaobaojuan.webp' , eliteName: '建康台城宿卫', eliteTier: 4 },   // 🔴 南齐禁军「台军」（原配「量沙军」是刘宋檀道济的）

    
        { generalId: 'liusong_gen_377', factionId: 'liusong', cityId: 'city_zhaoge', generalName: '王景度', portrait: '/assets/JIANGNAN/liusong_gen_377.webp', eliteName: '刘宋征战锐卒', eliteTier: 4 },
        { generalId: 'liusong_gen_378', factionId: 'liusong', cityId: 'city_hulaoguan', generalName: '毛德祖', portrait: '/assets/JIANGNAN/liusong_gen_378.webp', eliteName: '刘宋中军精骑', eliteTier: 3 },
        { generalId: 'liusong_gen_381', factionId: 'liusong', cityId: 'city_luoyang', generalName: '到彦之', portrait: '/assets/JIANGNAN/liusong_gen_381.webp', eliteName: '刘宋征战锐卒', eliteTier: 4 },
        { generalId: 'liusong_gen_391', factionId: 'liusong', cityId: 'city_nanjing', generalName: '王玄谟', portrait: '/assets/JIANGNAN/liusong_gen_391.webp', eliteName: '刘宋征战锐卒', eliteTier: 4 },
        { generalId: 'liusong_wangzhene', factionId: 'liusong', cityId: 'city_pengcheng', generalName: '王镇恶', portrait: '/assets/JIANGNAN/liusong_wangzhene.webp', eliteName: '蒙冲小舰军', eliteTier: 2 },   // [2026-12-29 主人令补全武庙七十二将] 《宋书·王镇恶传》义熙十三年率水军自河入渭，至渭桥弃舟登岸，身先士卒，姚泓数万众奔溃，即陷长安；前有袭江陵破刘毅；立绘待主人画
    ],
    nanqi: [
        { generalId: 'nanqi_xiaodaocheng', factionId: 'nanqi', cityId: 'city_huaiyin', generalName: '萧道成', portrait: '/assets/JIANGNAN/nanqi_xiaodaocheng.webp', eliteName: '淮阴镇军', eliteTier: 3 },   // [2026-12-26 主人令补将] 《南齐书·高帝纪》：元嘉四年生，持节都督北讨前锋诸军事、镇淮阴，479年代宋建齐；立绘待主人画

        { generalId: 'nanqi_yuanchongzu', factionId: 'nanqi', cityId: 'city_shouxian', generalName: '垣崇祖', portrait: '/assets/JIANGNAN/nanqi_yuanchongzu.webp', eliteName: '肥水堰兵', eliteTier: 2 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 《南齐书·垣崇祖传》建元二年北魏郁豆眷、刘昶号二十万攻寿春，崇祖堰肥水、决堰冲敌，守住寿春；立绘待主人画
        { generalId: 'nanqi_zhoupanlong', factionId: 'nanqi', cityId: 'city_huaiyin', generalName: '周盘龙', portrait: '/assets/JIANGNAN/nanqi_zhoupanlong.webp', eliteName: '奋槊精骑', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 《南齐书·周盘龙传》助垣崇祖守寿春，在西泽奋击；父子两骑冲阵，名播北国；敌帅失载，从普将；立绘待主人画
        { generalId: 'nanqi_chenxianda', factionId: 'nanqi', cityId: 'city_xiangyang', generalName: '陈显达', portrait: '/assets/JIANGNAN/nanqi_chenxianda.webp', eliteName: '平北将军营', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 《南齐书·陈显达传》杜姥宅大破叛军，左眼中箭；永元元年督军四万围马圈城四十日；敌帅失载，从普将；立绘待主人画
    ],
    yangwu: [
        { generalId: 'lu_zhangliao', factionId: 'caowei', cityId: 'city_hefei', generalName: '张辽', portrait: '/assets/WEI/lu_zhangliao.webp', eliteName: '逍遥精骑', eliteTier: 1  },   // 按史：张辽屯合肥，夜募敢从之士八百破孙权十万（《三国志·卷一七·张辽传》）


        { generalId: 'bfe_sun_ru', cityId: 'city_yangzhou', generalName: '孙儒', portrait: '/assets/CENTRAL/bfe_sun_ru.webp', factionId: 'tang', eliteName: '淮南铁军', eliteTier: 3  },   // 按史：孙儒据扬州自称淮南节度使，统淮南镇兵（《资治通鉴》卷二五七、二五八）
        { generalId: 'yang_zhou_yangxingmi', factionId: 'yangwu', cityId: 'city_yangzhou', generalName: '杨行密', portrait: '/assets/JIANGNAN/yang_zhou_yangxingmi.webp', eliteName: '淮南黑云剑都', eliteTier: 1 },
        { generalId: 'kalun_dexinga', cityId: 'city_shenyang', generalName: '德兴阿', portrait: '/assets/NORTHEAST/kalun_dexinga.webp', factionId: 'manzhou_d', eliteName: '前锋营', eliteTier: 4 },

        { generalId: 'bfe3_28', factionId: 'wu_han', cityId: 'city_yangzhou', generalName: '刘濞', portrait: '/assets/JIANGNAN/bfe3_28.webp' , eliteName: '吴楚步卒', eliteTier: 3},
        { generalId: 'bfe3_70', cityId: 'city_changzhou', generalName: '刘繇', portrait: '/assets/CENTRAL/bfe3_70.webp', factionId: 'liuyao_jun' , eliteName: '曲阿牧部曲', eliteTier: 4 },
        { generalId: 'yin_yuejin', factionId: 'caowei', cityId: 'city_hefei', generalName: '乐进', portrait: '/assets/WEI/yin_yuejin.webp', eliteName: '逍遥精骑', eliteTier: 1 },
        { generalId: 'yangwu_lishenfu', factionId: 'yangwu', cityId: 'city_yangzhou', generalName: '李神福', portrait: '/assets/JIANGNAN/yangwu_lishenfu.webp', eliteName: '淮南舟师', eliteTier: 2 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 《资治通鉴》卷262青山设伏「大破之，斩首五千级，生擒全武」；卷264吉阳矶火攻大败王檀、汪建；立绘待主人画
        { generalId: 'yangwu_zhouben', factionId: 'yangwu', cityId: 'city_yangzhou', generalName: '周本', portrait: '/assets/JIANGNAN/yangwu_zhouben.webp', eliteName: '西南行营军', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 《资治通鉴》卷267象牙潭隔溪布阵，乘其半渡纵击，大溃之，擒危全讽，尽取江西诸州；立绘待主人画
        { generalId: 'yangwu_xuwen', factionId: 'yangwu', cityId: 'city_yangzhou', generalName: '徐温', portrait: '/assets/JIANGNAN/yangwu_xuwen.webp', eliteName: '镇海军牙兵', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 《资治通鉴》卷270无锡之战带病督军，趁旱纵火，大败钱传瓘，斩首万级，此后吴与吴越息兵二十余年；立绘待主人画
    ],
    nantang: [


        { generalId: 'li_bian', factionId: 'nantang', cityId: 'city_hailing', generalName: '李昪', portrait: '/assets/JIANGNAN/li_bian.webp', eliteName: '南唐龙翔宿卫', eliteTier: 4 },


        { generalId: 'chuzhou_d_huangfuhui', factionId: 'nantang', cityId: 'city_qingliuguan', generalName: '皇甫晖', portrait: '/assets/JIANGNAN/chuzhou_d_huangfuhui.webp', eliteName: '南唐龙翔宿卫', eliteTier: 4 },

        { generalId: 'bfe_liurenshan', factionId: 'nantang', cityId: 'city_shouxian', generalName: '刘仁赡', portrait: '/assets/JIANGNAN/bfe_liurenshan.webp', eliteName: '寿州守军', eliteTier: 4 },
    
        { generalId: 'nantang_gen_554', factionId: 'nantang', cityId: 'city_huaiyin', generalName: '张彦卿', portrait: '/assets/JIANGNAN/nantang_gen_554.webp', eliteName: '南唐中军精骑', eliteTier: 3 },
        { generalId: 'nantang_gen_566', factionId: 'nantang', cityId: 'city_nanjing', generalName: '郑彦华', portrait: '/assets/JIANGNAN/nantang_gen_566.webp', eliteName: '南唐征战锐卒', eliteTier: 4 },
        { generalId: 'nantang_gen_567', factionId: 'nantang', cityId: 'city_nanjing', generalName: '李煜', portrait: '/assets/JIANGNAN/nantang_gen_567.webp', eliteName: '南唐征战锐卒', eliteTier: 4 },
    ],
    machu: [
        { generalId: 'gen_zengguofan', cityId: 'city_changsha', generalName: '曾国藩', portrait: '/assets/NORTHEAST/gen_zengguofan.webp', factionId: 'manzhou_d', eliteName: '湘军水陆师', eliteTier: 1  },   // 按史：曾国藩创湘军，平太平天国（《清史稿·曾国藩传》）


        { generalId: 'shaozhou_d_mayin', eliteName: '马楚银枪都', eliteTier: 2, factionId: 'machu', cityId: 'city_shaozhou', generalName: '马殷', portrait: '/assets/HUGUANG/shaozhou_d_mayin.webp' },

        { generalId: 'machu_xudexun', factionId: 'machu', cityId: 'city_changsha', generalName: '许德勋', portrait: '/assets/HUGUANG/machu_xudexun.webp', eliteName: '岳州战舰军', eliteTier: 2 },   // 🔴 [2026-12-30 主人令「把加泰罗尼亚、科林斯、马拉塔、暹罗、马楚的武将也补上」] 《资治通鉴》卷276 道人矶之战，前后夹击大破吴军，擒苗璘、王彦章；立绘待主人画
        { generalId: 'machu_qinyanhui', factionId: 'machu', cityId: 'city_changsha', generalName: '秦彦晖', portrait: '/assets/HUGUANG/machu_qinyanhui.webp', eliteName: '潭州步军', eliteTier: 2 },   // 🔴 [2026-12-30 主人令「把加泰罗尼亚、科林斯、马拉塔、暹罗、马楚的武将也补上」] 《资治通鉴》浏阳口之战拒淮南刘存，料其求和有诈，急击大破之，刘存、陈知新战死；立绘待主人画
        { generalId: 'machu_liqiong', factionId: 'machu', cityId: 'city_changsha', generalName: '李琼', portrait: '/assets/HUGUANG/machu_liqiong.webp', eliteName: '静江军', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「把加泰罗尼亚、科林斯、马拉塔、暹罗、马楚的武将也补上」] 《资治通鉴》卷262 以轻兵夜袭秦城擒王建武，进围桂州，刘士政出降；对手为一隅之主，从普将；立绘待主人画
    ],
    nanhan: [
        { generalId: 'yingzhou_liuyan', eliteName: '岭南巨象锐军', eliteTier: 3, factionId: 'nanhan', cityId: 'city_panyu', generalName: '刘龑', portrait: '/assets/HUGUANG/yingzhou_liuyan.webp' },


        { generalId: 'guangzhou_liuyin', factionId: 'nanhan', cityId: 'city_panyu', generalName: '刘隐', portrait: '/assets/HUGUANG/guangzhou_liuyin.webp', eliteName: '南汉骁骑', eliteTier: 4 },

    
        { generalId: 'nanhan_gen_565', factionId: 'nanhan', cityId: 'city_panyu', generalName: '郭崇岳', portrait: '/assets/HUGUANG/nanhan_gen_565.webp', eliteName: '南汉征战锐卒', eliteTier: 4 },
    ],
    fangguozhen: [
        { generalId: 'wenzhou_zhangcong', eliteName: '庆元海船师', eliteTier: 3, factionId: 'fangguozhen', cityId: 'city_wenzhou', generalName: '方国珍', portrait: '/assets/JIANGNAN/wenzhou_fangguozhen.webp' },

    ],
    liang_shuofang: [
        { generalId: 'gen_xiao_xian', factionId: 'liang_shuofang', cityId: 'city_ying', generalName: '萧铣', portrait: '/assets/HUGUANG/gen_xiao_xian.webp', eliteName: '八万御营', eliteTier: 2 },   // 鸣凤（萧铣，国号梁，都江陵，617–621；据《旧唐书·萧铣传》）
        { generalId: 'kang_liangshidou', factionId: 'liangshidu', cityId: 'city_tongwancheng', generalName: '梁师都', portrait: '/assets/XIANBEI/kang_liangshidou.webp', eliteName: '永隆骑手', eliteTier: 4 },   // 🔴 [2026-11-04 主人令「按历史修复」] 梁师都（国号梁、年号永隆、据朔方统万城，617–628）从「大梁」拆出单立一家（liangshidu）；依据《旧唐书·梁师都传》

    ],
    qianliang: [
        { generalId: 'liangzhou_zhanggui', eliteName: '凉州大马', eliteTier: 3, factionId: 'qianliang', cityId: 'city_wuwei', generalName: '张轨', portrait: '/assets/HEXI/liangzhou_zhanggui.webp' },   // 按史：「凉州大马，横行天下」是凉州骑兵的知名风土称号，非张轨专属战略主力番号，依 v3 定 T3（《晋书·张轨传》）。

        { generalId: 'loulan_suojie', factionId: 'qianliang', cityId: 'city_jingjue', generalName: '索劼', portrait: '/assets/HEXI/loulan_suojie.webp', eliteName: '楼兰锐骑', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 loulan 块
    
        { generalId: 'qianliang_gen_357', factionId: 'qianliang', cityId: 'city_wuwei', generalName: '张天锡', portrait: '/assets/HEXI/qianliang_gen_357.webp', eliteName: '前凉征战锐卒', eliteTier: 4 },
    ],
    // 🔴 [2026-10-26 主人令] 汉末凉州之乱（中平元年起兵、188 围陈仓）是**独立政权**，与「前凉」（张轨 301 开国）分开：
    //    王国为该军叛首，据姑臧（凉州治所）。依据《后汉书·董卓列传》《资治通鉴·汉纪》，皇甫嵩 188 年破其于陈仓。
    liangzhou: [
        { generalId: 'bfe3_67', factionId: 'liangzhou', cityId: 'city_wuwei', generalName: '王国', portrait: '/assets/HEXI/bfe3_67.webp', eliteName: '凉州羌骑', eliteTier: 4 },
    
        { generalId: 'liangzhou_gen_215', factionId: 'liangzhou', cityId: 'city_lanzhou', generalName: '北宫伯玉', portrait: '/assets/HEXI/liangzhou_gen_215.webp', eliteName: '凉州征战锐卒', eliteTier: 4 },
        { generalId: 'liangzhou_gen_218', factionId: 'liangzhou', cityId: 'city_lintao', generalName: '马腾', portrait: '/assets/HEXI/liangzhou_gen_218.webp', eliteName: '凉州征战锐卒', eliteTier: 4 },
    ],
    dangchang_guo: [
        { generalId: 'dangchang_liangmiding', factionId: 'dangchang_guo', cityId: 'city_dangchang', generalName: '梁弥定', portrait: '/assets/WEI/dangchang_liangmiding.webp', eliteName: '宕昌骑兵', eliteTier: 4 },

    ],
    sanada: [
        { generalId: 'sanada_d_zhentianxingcun', eliteName: '赤备众', eliteTier: 2, factionId: 'sanada', cityId: 'city_ueda', generalName: '真田幸村', portrait: '/assets/JAPAN/sanada_d_zhentianxingcun.webp' },

    ],
    tokugawa: [
        { generalId: 'edo_dechuanjiakang', eliteName: '三河旗本众', eliteTier: 1, factionId: 'tokugawa', cityId: 'city_edo', generalName: '德川家康', portrait: '/assets/JAPAN/edo_dechuanjiakang.webp' },   // 按史：旗本武士为德川氏长期直属主力，但不是单独改写版图的传奇部队，依 v3 定 T1，不抬 T0。


        { generalId: 'totomi_jiujingzhongci', factionId: 'tokugawa', cityId: 'city_hamamatsu', generalName: '酒井忠次', portrait: '/assets/JAPAN/totomi_jiujingzhongci.webp', eliteName: '三河武士', eliteTier: 3 },

        { generalId: 'tokugawa_honda_tadakatsu', factionId: 'tokugawa', cityId: 'city_hamamatsu', generalName: '本多忠胜', portrait: '/assets/JAPAN/tokugawa_honda_tadakatsu.webp', eliteName: '蜻蛉切枪队', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 德川四天王之一，一言坂殿后；没有独自统军的决胜战，从普将；立绘待主人画
        { generalId: 'tokugawa_ii_naomasa', factionId: 'tokugawa', cityId: 'city_hamamatsu', generalName: '井伊直政', portrait: '/assets/JAPAN/tokugawa_ii_naomasa.webp', eliteName: '井伊赤备众', eliteTier: 2 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 德川四天王之一，长久手之战率赤备为先锋，关原之战抢先开战；均从征，从普将；立绘待主人画
        { generalId: 'tokugawa_sakakibara', factionId: 'tokugawa', cityId: 'city_hamamatsu', generalName: '榊原康政', portrait: '/assets/JAPAN/tokugawa_sakakibara.webp', eliteName: '榊原先手众', eliteTier: 3 },   // 🔴 [2026-12-30 主人令「武将少的话，可以新建」] 德川四天王之一，1584年与大须贺康高突袭三好秀次军，大破之；两将同领，从普将；立绘待主人画
    ],
    amago: [
        { generalId: 'izumo_shanzhonglujie', factionId: 'amago', cityId: 'city_izumo', generalName: '山中鹿介', portrait: '/assets/JAPAN/izumo_shanzhonglujie.webp', eliteName: '尼子新宫十勇', eliteTier: 3 },

    ],
    shimazu: [
        { generalId: 'satsuma_daojinjiajiu', factionId: 'shimazu', cityId: 'city_satsuma', generalName: '岛津家久', portrait: '/assets/JAPAN/satsuma_daojinjiajiu.webp', eliteName: '岛津钓野伏众', eliteTier: 2 },


        { generalId: 'osumi_ganfujianxu', factionId: 'shimazu', cityId: 'city_akaogicheng', generalName: '肝付兼续', portrait: '/assets/JAPAN/osumi_ganfujianxu.webp', eliteName: '肝付足轻', eliteTier: 4 },

    
        { generalId: 'shimazu_gen_707', factionId: 'shimazu', cityId: 'city_satsuma', generalName: '岛津义弘', portrait: '/assets/JAPAN/shimazu_gen_707.webp', eliteName: '萨摩鬼岛津', eliteTier: 1 },
    ],
    mori: [
        { generalId: 'aki_maoliyuanjiu', factionId: 'mori', cityId: 'city_yoshida', generalName: '毛利元就', portrait: '/assets/JAPAN/aki_maoliyuanjiu.webp', eliteName: '安芸毛利水师', eliteTier: 2 },


        { generalId: 'iyo_d_cunshangwuji', eliteName: '能岛村上水师', eliteTier: 2, factionId: 'mori', cityId: 'city_noshima', generalName: '村上武吉', portrait: '/assets/JAPAN/iyo_d_cunshangwuji.webp' },   // 按史：能岛村上水军由村上武吉亲统，严岛等役为主力（《毛利家文书》）。


        { generalId: 'jibei2_qingshuizongzhi', factionId: 'mori', cityId: 'city_guizhicheng', generalName: '清水宗治', portrait: '/assets/JAPAN/jibei2_qingshuizongzhi.webp', eliteName: '毛利足轻', eliteTier: 4 },

    ],
    uesugi: [
        { generalId: 'echigo_shangshanqianxin', factionId: 'uesugi', cityId: 'city_kasugayama', generalName: '上杉谦信', portrait: '/assets/JAPAN/echigo_shangshanqianxin.webp', eliteName: '越后车悬骑', eliteTier: 2 },
        { generalId: 'uesugi_chaoding', factionId: 'uesugi', cityId: 'city_edo', generalName: '上杉朝定', portrait: '/assets/JAPAN/uesugi_chaoding.webp', eliteName: '扇谷备队', eliteTier: 4 },   // 🔴 [2026-11-11 按史补将] 扇谷上杉家末代当主，1546 河越夜战为北条氏康所败战死；经典战当场敌将，普将，立绘留空

    ],
    takeda: [
        { generalId: 'kai_wutianxinxuan', factionId: 'takeda', cityId: 'city_tsutsujigasaki', generalName: '武田信玄', portrait: '/assets/JAPAN/kai_wutianxinxuan.webp', eliteName: '武田赤备', eliteTier: 2 },

    
        { generalId: 'takeda_gen_700', factionId: 'takeda', cityId: 'city_tsutsujigasaki', generalName: '武田胜赖', portrait: '/assets/JAPAN/takeda_gen_700.webp', eliteName: '武田征战锐卒', eliteTier: 4 },
    ],
    toyotomi: [
        { generalId: 'toyotomi_horiuchiujiyoshi', factionId: 'toyotomi', cityId: 'city_kushimoto', generalName: '堀内氏善', portrait: '/assets/JAPAN/toyotomi_horiuchiujiyoshi.webp', eliteName: '纪伊熊野水师', eliteTier: 3 },   // 🔴 [2026-11-05 补将] 熊野水军领袖、新宫城主，归丰臣秀吉，镇守纪伊南端海域（生卒年为主人令「编写大概」的估算）；普将
        { generalId: 'toyotomi_asai_chacha', factionId: 'toyotomi', cityId: 'city_osaka', generalName: '浅井茶茶', portrait: '/assets/JAPAN/toyotomi_asai_chacha.webp', eliteName: '大坂浪人众', eliteTier: 4 }, // 🔴 [2026-11-05 主人令「丰臣家浅井茶茶，文化日本。请添加」] 补齐势力/据点/精锐：大坂城实际主政者（淀殿），1583–1615 居大坂城，主持 1615 大坂之阵守城；据点大阪（buildingStyle JAPAN）→ 文化 JAPAN；精锐「大坂浪人众」＝大坂之阵丰臣方以浪人众为守城骨干（《大坂之阵》诸书）
        { generalId: 'hashiba_fengchenxiuji', eliteName: '黄母衣众', eliteTier: 1, factionId: 'toyotomi', cityId: 'city_himeji', generalName: '丰臣秀吉', portrait: '/assets/JAPAN/hashiba_fengchenxiuji.webp' },   // 按史：黄母衣众为秀吉马廻近卫与使番，具鲜明文化辨识度，但非独立战略野战主力，依 v3 定 T3。
        { generalId: 'gen_ishida_mitsunari', factionId: 'toyotomi', cityId: 'city_kyoto', generalName: '石田三成', portrait: '/assets/JAPAN/gen_ishida_mitsunari.webp', eliteName: '佐和山众', eliteTier: 3 },


        { generalId: 'aizu_pushengshixiang', factionId: 'toyotomi', cityId: 'city_tsuruga', generalName: '蒲生氏乡', portrait: '/assets/JAPAN/aizu_pushengshixiang.webp', eliteName: '蒲生黑母衣众', eliteTier: 3 },


        { generalId: 'mino_dagujiji', factionId: 'toyotomi', cityId: 'city_fuwa', generalName: '大谷吉继', portrait: '/assets/JAPAN/mino_dagujiji.webp', eliteName: '敦贺白头精兵', eliteTier: 3 },

        { generalId: 'bfe_ukita_hideie', factionId: 'toyotomi', cityId: 'city_guizhicheng', generalName: '宇喜多秀家', portrait: '/assets/JAPAN/bfe_ukita_hideie.webp', eliteName: '备前武士', eliteTier: 3 },
        { generalId: 'bfe_todo_takakage', factionId: 'toyotomi', cityId: 'city_songshan', generalName: '藤堂高虎', portrait: '/assets/JAPAN/bfe_todo_takakage.webp', eliteName: '藤堂安宅水师', eliteTier: 4 },
        { generalId: 'bfe_sogo_kazumasa', factionId: 'toyotomi', cityId: 'city_kyoto', generalName: '十河存保', portrait: '/assets/JAPAN/bfe_sogo_kazumasa.webp', eliteName: '阿波三好足轻', eliteTier: 4 },
    
        { generalId: 'toyotomi_gen_704', factionId: 'toyotomi', cityId: 'city_gimhae', generalName: '胁坂安治', portrait: '/assets/JAPAN/toyotomi_gen_704.webp', eliteName: '丰臣征战锐卒', eliteTier: 4 },
        { generalId: 'toyotomi_gen_706', factionId: 'toyotomi', cityId: 'city_pyongyang', generalName: '小西行长', portrait: '/assets/JAPAN/toyotomi_gen_706.webp', eliteName: '丰臣中军精骑', eliteTier: 3 },
    ],
    utsunomiya: [
        { generalId: 'shimotsuke_yudougongguanggang', factionId: 'utsunomiya', cityId: 'city_utsunomiya', generalName: '宇都宫广纲', portrait: '/assets/JAPAN/shimotsuke_yudougongguanggang.webp', eliteName: '宇都宫足轻', eliteTier: 4 },

    ],
    nanchou: [
        { generalId: 'higo_d_juchiwuguang', factionId: 'nanchou', cityId: 'city_xiongben', generalName: '菊池武光', portrait: '/assets/JAPAN/higo_d_juchiwuguang.webp', eliteName: '菊池党', eliteTier: 3 },


        { generalId: 'yamato_nanmuzhengcheng', eliteName: '千早众', eliteTier: 2, factionId: 'nanchou', cityId: 'city_asuka', generalName: '楠木正成', portrait: '/assets/JAPAN/yamato_nanmuzhengcheng.webp' },   // 按史：楠木正成据千早城抗镰仓军，恢复旧档专属番号；楠木党不再与菊池武光混挂（《太平记》）

        { generalId: 'nanchou_kitabatake', factionId: 'nanchou', cityId: 'city_kyoto', generalName: '北畠显家', portrait: '/assets/JAPAN/nanchou_kitabatake.webp', eliteName: '南朝武士', eliteTier: 3 },
    ],
    nanbu_shi: [
        { generalId: 'nanbu_nanbuqingzheng', factionId: 'nanbu_shi', cityId: 'city_genjo', generalName: '南部晴政', portrait: '/assets/JAPAN/nanbu_nanbuqingzheng.webp', eliteName: '南部足轻', eliteTier: 4 },

    ],
    shoni: [
        { generalId: 'bfe_shoni_yorihisa', factionId: 'shoni', cityId: 'city_taizaifu', generalName: '少弐赖尚', portrait: '/assets/JAPAN/bfe_shoni_yorihisa.webp', eliteName: '筑前守护武士团', eliteTier: 3 },
        { generalId: 'zhuqian_shaoerzineng', factionId: 'shoni', cityId: 'city_taizaifu', generalName: '少贰资能', portrait: '/assets/JAPAN/zhuqian_shaoerzineng.webp', eliteName: '镰仓御家人', eliteTier: 4 },

    ],
    heishi: [
        { generalId: 'taira_pingzhisheng', factionId: 'heishi', cityId: 'city_chijianguan', generalName: '平知盛', portrait: '/assets/JAPAN/taira_pingzhisheng.webp', eliteName: '平家武者', eliteTier: 4 },
        { generalId: 'taira_pingzongsheng', factionId: 'heishi', cityId: 'city_chijianguan', generalName: '平宗盛', portrait: '/assets/JAPAN/taira_pingzongsheng.webp', eliteName: '平家武者', eliteTier: 4 },

    ],
    imagawa: [
        { generalId: 'jinchuan_jinchuanyiyuan', eliteName: '远州寄进', eliteTier: 2, factionId: 'imagawa', cityId: 'city_junfucheng', generalName: '今川义元', portrait: '/assets/JAPAN/jinchuan_jinchuanyiyuan.webp' },

    ],
    oda: [
        { generalId: 'oda_kukiyoshitaka', factionId: 'oda', cityId: 'city_toba', generalName: '九鬼嘉隆', portrait: '/assets/JAPAN/oda_kukiyoshitaka.webp', eliteName: '九鬼铁甲船', eliteTier: 2 },   // 🔴 [2026-11-05 补将] 志摩鸟羽城主，织田水军大将，木津川口铁甲船破毛利水军（1578）；先挂普将档
        { generalId: 'owari_zhitianxinchang', factionId: 'oda', cityId: 'city_atsuta', generalName: '织田信长', portrait: '/assets/JAPAN/owari_zhitianxinchang.webp', eliteName: '织田马廻众', eliteTier: 1 },   // 🔴 [2026-11-05 主人令「织田信长没有 cityId、没有文化，请修复」] 补势力/据点/精锐：织田家当主，据点取尾张宫宿（热田，city_atsuta，首战桶狭间即此城）；文化随据点＝JAPAN；精锐「织田马廻众」与势力远征精锐表 oda 同号同档（T1），即信长的母衣众·马廻亲卫（《信长公记》）
        { generalId: 'oda_takigawa', factionId: 'oda', cityId: 'city_atsuta', generalName: '泷川一益', portrait: '/assets/JAPAN/oda_takigawa.webp', eliteName: '织田中军精骑', eliteTier: 3 },   // 🔴 [2026-12-24 晋级赛补第五将] 织田方面军大将

        { generalId: 'bfe_oda_nobuhide', factionId: 'oda', cityId: 'city_atsuta', generalName: '织田信秀', portrait: '/assets/JAPAN/bfe_oda_nobuhide.webp', eliteName: '织田足轻', eliteTier: 4 },
    
        { generalId: 'oda_gen_701', factionId: 'oda', cityId: 'city_kitanosho', generalName: '柴田胜家', portrait: '/assets/JAPAN/oda_gen_701.webp', eliteName: '织田中军精骑', eliteTier: 3 },
    ],
    hojo: [
        { generalId: 'hojo_shimizuyasuhide', factionId: 'hojo', cityId: 'city_shimoda', generalName: '清水康英', portrait: '/assets/JAPAN/hojo_shimizuyasuhide.webp', eliteName: '伊豆安宅水师', eliteTier: 4 },   // 🔴 [2026-11-05 补将] 北条家伊豆水军大将，1590 年守下田城抗丰臣水军（生卒年为主人令「编写大概」的估算）；普将
        { generalId: 'sagami_beitiaoshikang', factionId: 'hojo', cityId: 'city_hakone', generalName: '北条氏康', portrait: '/assets/JAPAN/sagami_beitiaoshikang.webp', eliteName: '风魔党', eliteTier: 3 },

    
        { generalId: 'hojo_gen_702', factionId: 'hojo', cityId: 'city_hakone', generalName: '北条氏政', portrait: '/assets/JAPAN/hojo_gen_702.webp', eliteName: '北条征战锐卒', eliteTier: 4 },
    ],
    mahan: [
        { generalId: 'chen3_jizhun', factionId: 'mahan', cityId: 'city_pyongyang', generalName: '箕准', portrait: '/assets/KOREA/chen3_jizhun.webp', eliteName: '弁韩步卒', eliteTier: 4 },

    ],
    yuenan: [
        { generalId: 'yuenan_ruanguangzuan', factionId: 'xishan', cityId: 'city_fuchun', generalName: '阮光缵', portrait: '/assets/VIETNAMESE/yuenan_ruanguangzuan.webp', eliteName: '西山护卫', eliteTier: 4 },   // 🔴 [2026-10-25 按史] 经典战敌将；西山朝末帝 1783-1802；史实内战双方同属越南，按规则不新建势力；据点华闾（VIETNAMESE）；用势力精锐游击铳象
        { generalId: 'nguyen_guangnan_ruanfuying', factionId: 'yuenan', cityId: 'city_fuchun', generalName: '阮福映', portrait: '/assets/VIETNAMESE/nguyen_guangnan_ruanfuying.webp', eliteName: '嘉定神机新军', eliteTier: 2 },   // 按史：富春为阮福映都城与亲军驻地，禁卫具政权与宫廷特色，不以泛称「游击铳象」抬作 T1（《大南实录》）。


        { generalId: 'guangping_ruanwenzhang', factionId: 'yuenan', cityId: 'city_donghai', generalName: '阮文张', portrait: '/assets/VIETNAMESE/guangping_ruanwenzhang.webp', eliteName: '洞海阮氏卫兵', eliteTier: 4 },

    ],
    qianhui: [
        { generalId: 'qianhui_baiyanhu', factionId: 'qianhui', cityId: 'city_xingqing', generalName: '白彦虎', portrait: '/assets/HEXI/qianhui_baiyanhu.webp', eliteName: '回民骑兵', eliteTier: 4 },
    ],
    dongzu: [
        { generalId: 'dongzu_wumian', factionId: 'dongzu', cityId: 'city_leigong', generalName: '吴勉', portrait: '/assets/BASHU/dongzu_wumian.webp', eliteName: '侗族弩士', eliteTier: 3 },
    ],
    shengmiao: [
        { generalId: 'shengmiao_baoli', factionId: 'shengmiao', cityId: 'city_jiading', generalName: '包利', portrait: '/assets/BASHU/shengmiao_baoli.webp', eliteName: '生苗弩士', eliteTier: 3 },
    ],
    buyi_d: [
        { generalId: 'buyi_d_weichaoyuan', factionId: 'buyi_d', cityId: 'city_luobo', generalName: '韦朝元', portrait: '/assets/BASHU/buyi_d_weichaoyuan.webp', eliteName: '布依弩士', eliteTier: 3 },
    ],
    shuizu: [
        { generalId: 'shuizu_panxinjian', factionId: 'shuizu', cityId: 'city_sandou', generalName: '潘新简', portrait: '/assets/BASHU/shuizu_panxinjian.webp', eliteName: '水族弩士', eliteTier: 3 },
    ],
    miaomin: [
        { generalId: 'miaomin_shiliudeng', factionId: 'miaomin', cityId: 'city_pinglong', generalName: '石柳邓', portrait: '/assets/HUGUANG/miaomin_shiliudeng.webp', eliteName: '苗疆守备', eliteTier: 4 },
    ],
    gepids: [
        { generalId: 'gepids_cunimund', factionId: 'gepids', cityId: 'city_belgrade', generalName: '库尼蒙德', portrait: '/assets/GOTHS/gepids_cunimund.webp', eliteName: '革皮德骑手', eliteTier: 4 },   // 🔴 [2026-10-25 按史] 革皮德末王，567 为伦巴第阿尔博因与阿瓦尔所败身死（Paul the Deacon《伦巴第史》I.27）
    
        { generalId: 'gepids_gen_394', factionId: 'gepids', cityId: 'city_marisia', generalName: '阿尔达里克', portrait: '/assets/GOTHS/gepids_gen_394.webp', eliteName: '格皮德锐骑', eliteTier: 2 },
    ],
    kalbids: [
        { generalId: 'kalbids_ibnhawwas', factionId: 'kalbids', cityId: 'city_palermo', generalName: '哈瓦斯', portrait: '/assets/SICILIANS/kalbids_ibnhawwas.webp', eliteName: '卡尔比德禁卫', eliteTier: 4 },   // 🔴 [2026-10-25 按史] 卡尔比德西西里埃米尔（巴勒莫），1063 切拉米为罗杰一世所败（Malaterra《西西里史》II.33）
    ],
    jiaohuangguo: [
        // 🔴 [2026-11-11 GG第五轮·补二级军团史实武将] 吉尔·德·阿尔沃诺斯（1310–1367，枢机主教兼教皇国军务总督；1353–1367 统军削平罗马及教皇国割据并颁《埃吉迪奥宪章》）
        { generalId: 'jiaohuangguo_albornoz', factionId: 'jiaohuangguo', cityId: 'city_luoma', generalName: '阿尔沃诺斯', portrait: '/assets/ROMA/jiaohuangguo_albornoz.webp', eliteName: '教廷卫戍兵', eliteTier: 3 },
        // 🔴 [2026-11-15 按史补齐帝国时代意大利军团] 马尔坎托尼奥·科隆纳（Marcantonio II Colonna，1535–1584，教皇国舰队总司令，1571年自罗马/奇维塔韦基亚出航统率教皇旗舰参战勒班陀海战大捷）
        { generalId: 'jiaohuangguo_colonna', factionId: 'jiaohuangguo', cityId: 'city_luoma', generalName: '科隆纳', portrait: '/assets/ROMA/jiaohuangguo_colonna.webp', eliteName: '教皇旗舰卫队', eliteTier: 3 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「马尔坎托尼奥·科隆纳」
    ],     yinduxila: [
        { generalId: 'shiyuzu_aolaqiuzhang', factionId: 'yinduxila', cityId: 'city_aola', generalName: '阿波罗多洛斯', portrait: '/assets/MACEDONIAN/shiyuzu_aolaqiuzhang.webp', eliteName: '食鱼族标枪兵', eliteTier: 4 },   // 奥拉（格德罗西亚边缘防区希腊裔长官） ｜🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 shiyuzu 块
    ],
    achaea: [
        { generalId: 'achaea_aratus', factionId: 'achaea', cityId: 'city_corinth', generalName: '阿拉托斯', portrait: '/assets/GREECE/achaea_aratus.webp', eliteName: '科林斯卫城锐士', eliteTier: 4 },   // [2026-12-26 主人令补将] 普鲁塔克《阿拉托斯传》：前243年率四百人夜袭夺取科林斯卫城，十七任同盟将军；立绘待主人画
        { generalId: 'achaea_philopoemen', factionId: 'achaea', cityId: 'city_mantinea', generalName: '菲洛波门', portrait: '/assets/GREECE/achaea_philopoemen.webp', eliteName: '亚该亚精骑', eliteTier: 3 },   // [2026-12-26 主人令补将] 普鲁塔克《菲洛波门传》：整顿同盟骑兵，前207年曼丁尼亚阵斩斯巴达僭主马卡尼达斯；立绘待主人画
        { generalId: 'achaea_shouling', factionId: 'achaea', cityId: 'city_corinth', generalName: '亚该亚同盟武将', portrait: '/assets/GREECE/achaea_shouling.webp', eliteName: '亚该卫戍锐卒', eliteTier: 4 },   // 原写「亚该亚将军」
    ],
    aitolia: [
        { generalId: 'aitolia_dorimachus', factionId: 'aitolia', cityId: 'city_deerfei', generalName: '多里马科斯', portrait: '/assets/GREECE/aitolia_dorimachus.webp', eliteName: '埃托利亚轻盾兵', eliteTier: 4 },   // [2026-12-26 主人令补将] 波利比乌斯 IV：前220年与斯科帕斯破阿拉托斯于卡菲埃，前219年任将军焚多多纳；立绘待主人画
        { generalId: 'aitolia_shouling', factionId: 'aitolia', cityId: 'city_deerfei', generalName: '埃托利亚同盟武将', portrait: '/assets/GREECE/aitolia_shouling.webp', eliteName: '埃托卫戍锐卒', eliteTier: 4 },   // 原写「埃托利亚将军」
    ],
    akechi: [
        { generalId: 'gen_akechi_mitsuhide', factionId: 'akechi', cityId: 'city_kyoto', generalName: '明智光秀', portrait: '/assets/JAPAN/gen_akechi_mitsuhide.webp', eliteName: '明智长枪足轻', eliteTier: 3 },
    ],
    alans: [
        { generalId: 'alans_gen_401', factionId: 'alans', cityId: 'city_clavenna', generalName: '贝奥尔戈尔', portrait: '/assets/HUNS/alans_gen_401.webp', eliteName: '阿兰征战锐卒', eliteTier: 4 },
    ],
    antioch_principality: [
        { generalId: 'antioch_principality_gen_632', factionId: 'antioch_principality', cityId: 'city_antiejiya', generalName: '西蒙曼塞尔', portrait: '/assets/FRANKS/antioch_principality_gen_632.webp', eliteName: '安条征战锐卒', eliteTier: 4 },
        { generalId: 'antioch_principality_shouling', factionId: 'antioch_principality', cityId: 'city_antiejiya', generalName: '安条克公国武将', portrait: '/assets/FRANKS/antioch_principality_shouling.webp', eliteName: '安条卫戍锐卒', eliteTier: 4 },   // 原写「老底嘉守备长官」
    ],
    antonians: [
        { generalId: 'antonians_gen_5', factionId: 'antonians', cityId: 'city_luoma', generalName: '马克安东尼', portrait: '/assets/ROMA/antonians_gen_5.webp', eliteName: '罗马东方军', eliteTier: 2 },
        { generalId: 'antonians_gen_105', factionId: 'antonians', cityId: 'city_perusia', generalName: '安东尼乌斯', portrait: '/assets/ROMA/antonians_gen_105.webp', eliteName: '安东征战锐卒', eliteTier: 4 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「卢基乌斯·安东尼乌斯」
    ],
    aquitani: [
        { generalId: 'aquitani_shouling', factionId: 'aquitani', cityId: 'city_bordeaux', generalName: '阿基坦诸部武将', portrait: '/assets/CELTS/aquitani_shouling.webp', eliteName: '阿基卫戍锐卒', eliteTier: 4 },   // 原写「阿基坦诸部盟主」
    ],
    asai: [
        { generalId: 'asai_gen_699', factionId: 'asai', cityId: 'city_fuwa', generalName: '浅井长政', portrait: '/assets/JAPAN/asai_gen_699.webp', eliteName: '浅井中军精骑', eliteTier: 3 },
    ],
    atropatene: [
        { generalId: 'atropatene_gen_114', factionId: 'atropatene', cityId: 'city_phraaspa', generalName: '阿尔塔瓦斯德斯一世', portrait: '/assets/PERSIAN/atropatene_gen_114.webp', eliteName: '阿特征战锐卒', eliteTier: 4 },
    ],
    bactria: [
        { generalId: 'bactria_euthydemus', factionId: 'bactria', cityId: 'city_lanshi', generalName: '欧西德莫斯', portrait: '/assets/MACEDONIAN/bactria_euthydemus.webp', eliteName: '巴克特拉精骑', eliteTier: 3 },   // [2026-12-26 主人令补将] 波利比乌斯 X.49、XI.34：以骑兵一万守阿里乌斯河，又坚守巴克特拉，安条克三世终与之议和；立绘待主人画
        { generalId: 'bactria_shouling', factionId: 'bactria', cityId: 'city_lanshi', generalName: '巴克特里亚武将', portrait: '/assets/MACEDONIAN/bactria_shouling.webp', eliteName: '巴克卫戍锐卒', eliteTier: 4 },   // 原写「巴克特里亚将军」
    ],
    baima_di: [
        { generalId: 'baima_di_shouling', factionId: 'baima_di', cityId: 'city_ganquanyi', generalName: '白马氐武将', portrait: '/assets/TIBET/baima_di_shouling.webp', eliteName: '白马卫戍锐卒', eliteTier: 4 },   // 原写「白马氐帅」
    ],
    bastarnae: [
        { generalId: 'bastarnae_gen_117', factionId: 'bastarnae', cityId: 'city_baba_vida', generalName: '德尔多', portrait: '/assets/GOTHS/bastarnae_gen_117.webp', eliteName: '巴斯征战锐卒', eliteTier: 4 },
    ],
    beiyan: [
        { generalId: 'beiyan_gen_384', factionId: 'beiyan', cityId: 'city_chaoyang', generalName: '冯弘', portrait: '/assets/XIANBEI/beiyan_gen_384.webp', eliteName: '北燕征战锐卒', eliteTier: 4 },
    ],
    bingzhou_jun: [
        { generalId: 'bingzhou_jun_gen_434', factionId: 'bingzhou_jun', cityId: 'city_taiyuan', generalName: '杨谅', portrait: '/assets/CENTRAL/bingzhou_jun_gen_434.webp', eliteName: '并州征战锐卒', eliteTier: 4 },
    ],
    bobai_jun: [
        { generalId: 'bobai_jun_gen_705', factionId: 'bobai_jun', cityId: 'city_xingqingfu2', generalName: '哱拜', portrait: '/assets/MONGOL/bobai_jun_gen_705.webp', eliteName: '宁夏征战锐卒', eliteTier: 4 },
    ],
    brionne: [
        { generalId: 'brionne_gen_586', factionId: 'brionne', cityId: 'city_caen', generalName: '居伊德勃艮第', portrait: '/assets/FRANKS/brionne_gen_586.webp', eliteName: '布里征战锐卒', eliteTier: 4 },
    ],
    bukhara_sogd: [
        { generalId: 'bukhara_sogd_gen_475', factionId: 'bukhara_sogd', cityId: 'city_bukhara', generalName: '瓦尔丹胡达', portrait: '/assets/CENTRAL_ASIA/bukhara_sogd_gen_475.webp', eliteName: '布哈征战锐卒', eliteTier: 4 },
    ],
    camunni: [
        { generalId: 'camunni_shouling', factionId: 'camunni', cityId: 'city_milan', generalName: '卡穆尼部武将', portrait: '/assets/CELTS/camunni_shouling.webp', eliteName: '卡穆卫戍锐卒', eliteTier: 4 },   // 原写「阿尔卑斯族长」
    ],
    canlang_qiang: [
        { generalId: 'canlang_qiang_shouling', factionId: 'canlang_qiang', cityId: 'city_ganquanyi', generalName: '参狼羌武将', portrait: '/assets/TIBET/canlang_qiang_shouling.webp', eliteName: '参狼卫戍锐卒', eliteTier: 4 },   // 原写「参狼羌豪帅」
    ],
    cantabri: [
        { generalId: 'cantabri_shouling', factionId: 'cantabri', cityId: 'city_vellica', generalName: '坎塔布里部武将', portrait: '/assets/CELTS/cantabri_shouling.webp', eliteName: '坎塔卫戍锐卒', eliteTier: 4 },   // 原写「坎塔布里亚战酋」
    ],
    caowei: [
        { generalId: 'cao_d_caocao', factionId: 'caowei', cityId: 'city_xuchang', generalName: '曹操', portrait: '/assets/WEI/cao_d_caocao.webp', eliteName: '虎豹骑', eliteTier: 1  },   // 按史：曹操亲军虎豹骑，「纯所督虎豹骑，皆天下骁锐」（《三国志·卷九·曹纯传》裴注《魏书》）
        { generalId: 'caowei_gen_18', factionId: 'caowei', cityId: 'city_liaoyang', generalName: '毌丘俭', portrait: '/assets/WEI/caowei_gen_18.webp', eliteName: '幽州征东骑', eliteTier: 2 },
        { generalId: 'caowei_gen_227', factionId: 'caowei', cityId: 'city_nanyang', generalName: '典韦', portrait: '/assets/WEI/caowei_gen_227.webp', eliteName: '曹魏征战锐卒', eliteTier: 4 },
        { generalId: 'caowei_gen_234', factionId: 'caowei', cityId: 'city_xuchang', generalName: '徐晃', portrait: '/assets/WEI/caowei_gen_234.webp', eliteName: '虎步锐骑', eliteTier: 1 },
        { generalId: 'caowei_gen_235', factionId: 'caowei', cityId: 'city_xuchang', generalName: '程昱', portrait: '/assets/WEI/caowei_gen_235.webp', eliteName: '曹魏征战锐卒', eliteTier: 4 },
        { generalId: 'caowei_gen_237', factionId: 'caowei', cityId: 'city_hefei', generalName: '李典', portrait: '/assets/WEI/caowei_gen_237.webp', eliteName: '曹魏征战锐卒', eliteTier: 4 },
        { generalId: 'caowei_gen_240', factionId: 'caowei', cityId: 'city_anyang', generalName: '曹纯', portrait: '/assets/WEI/caowei_gen_240.webp', eliteName: '曹魏中军精骑', eliteTier: 3 },
        { generalId: 'caowei_gen_249', factionId: 'caowei', cityId: 'city_changan', generalName: '夏侯渊', portrait: '/assets/CENTRAL/caowei_gen_249.webp', eliteName: '雍凉轻骑兵', eliteTier: 1 },
        { generalId: 'caowei_gen_253', factionId: 'caowei', cityId: 'city_xiangyang', generalName: '庞德', portrait: '/assets/WEI/caowei_gen_253.webp', eliteName: '曹魏征战锐卒', eliteTier: 4 },
        { generalId: 'caowei_gen_254', factionId: 'caowei', cityId: 'city_xiangyang', generalName: '夏侯尚', portrait: '/assets/CENTRAL/caowei_gen_254.webp', eliteName: '曹魏征战锐卒', eliteTier: 4 },
        { generalId: 'caowei_gen_261', factionId: 'caowei', cityId: 'city_luoyang', generalName: '曹真', portrait: '/assets/CENTRAL/caowei_gen_261.webp', eliteName: '关中守备军', eliteTier: 2 },
        { generalId: 'caowei_gen_269', factionId: 'caowei', cityId: 'city_xiangyang', generalName: '文聘', portrait: '/assets/WEI/caowei_gen_269.webp', eliteName: '曹魏中军精骑', eliteTier: 3 },
        { generalId: 'caowei_gen_272', factionId: 'caowei', cityId: 'city_tianshui', generalName: '郭淮', portrait: '/assets/WEI/caowei_gen_272.webp', eliteName: '陇右精锐军', eliteTier: 2 },
        { generalId: 'caowei_gen_275', factionId: 'caowei', cityId: 'city_tianshui', generalName: '费曜', portrait: '/assets/WEI/caowei_gen_275.webp', eliteName: '曹魏征战锐卒', eliteTier: 4 },
        { generalId: 'caowei_gen_278', factionId: 'caowei', cityId: 'city_luoyang', generalName: '牛金', portrait: '/assets/WEI/caowei_gen_278.webp', eliteName: '曹魏征战锐卒', eliteTier: 4 },
        { generalId: 'caowei_gen_279', factionId: 'caowei', cityId: 'city_luoyang', generalName: '胡遵', portrait: '/assets/WEI/caowei_gen_279.webp', eliteName: '曹魏镇军丙营', eliteTier: 4 },
        { generalId: 'caowei_gen_282', factionId: 'caowei', cityId: 'city_shouxian', generalName: '王凌', portrait: '/assets/WEI/caowei_gen_282.webp', eliteName: '曹魏镇军丙营', eliteTier: 4 },
        { generalId: 'caowei_gen_283', factionId: 'caowei', cityId: 'city_xiangyang', generalName: '胡质', portrait: '/assets/WEI/caowei_gen_283.webp', eliteName: '曹魏镇军丙营', eliteTier: 4 },
        { generalId: 'caowei_gen_285', factionId: 'caowei', cityId: 'city_changan', generalName: '夏侯玄', portrait: '/assets/CENTRAL/caowei_gen_285.webp', eliteName: '曹魏镇军丙营', eliteTier: 4 },
        { generalId: 'caowei_gen_289', factionId: 'caowei', cityId: 'city_tianshui', generalName: '夏侯霸', portrait: '/assets/CENTRAL/caowei_gen_289.webp', eliteName: '曹魏镇军丙营', eliteTier: 4 },
        { generalId: 'caowei_gen_290', factionId: 'caowei', cityId: 'city_tianshui', generalName: '陈泰', portrait: '/assets/WEI/caowei_gen_290.webp', eliteName: '洮西突击骑', eliteTier: 2 },
        { generalId: 'caowei_shouling', factionId: 'caowei', cityId: 'city_liaoyang', generalName: '曹魏武将', portrait: '/assets/WEI/caowei_shouling.webp', eliteName: '曹魏卫戍锐卒', eliteTier: 4 },   // 原写「西安平守将」
        { generalId: 'bfe_cb_caowei_1', factionId: 'caowei', cityId: 'city_xuchang', generalName: '夏侯惇', portrait: '/assets/WEI/bfe_cb_caowei_1.webp', eliteName: '曹魏征战锐卒', eliteTier: 4 },
        { generalId: 'bfe_cb_caowei_3', factionId: 'caowei', cityId: 'city_shouxian', generalName: '曹休', portrait: '/assets/WEI/bfe_cb_caowei_3.webp', eliteName: '曹魏征战锐卒', eliteTier: 4 },
    ],
    chengde: [
        { generalId: 'chengde_gen_519', factionId: 'chengde', cityId: 'city_zhending', generalName: '王庭凑', portrait: '/assets/WEI/chengde_gen_519.webp', eliteName: '成德征战锐卒', eliteTier: 4 },
        { generalId: 'chengde_gen_550', factionId: 'chengde', cityId: 'city_zhending', generalName: '安重荣', portrait: '/assets/WEI/chengde_gen_550.webp', eliteName: '成德征战锐卒', eliteTier: 4 },
    ],
    chengdu_ying: [
        { generalId: 'chengdu_ying_gen_327', factionId: 'chengdu_ying', cityId: 'city_anyang', generalName: '陆机', portrait: '/assets/CENTRAL/chengdu_ying_gen_327.webp', eliteName: '颖征战锐卒', eliteTier: 4 },
        { generalId: 'chengdu_ying_gen_330', factionId: 'chengdu_ying', cityId: 'city_anyang', generalName: '石超', portrait: '/assets/CENTRAL/chengdu_ying_gen_330.webp', eliteName: '颖征战锐卒', eliteTier: 4 },
    ],
    dai_chenxi: [
        { generalId: 'dai_chenxi_gen_44', factionId: 'dai_chenxi', cityId: 'city_zhending', generalName: '王黄', portrait: '/assets/WEI/dai_chenxi_gen_44.webp', eliteName: '代藩征战锐卒', eliteTier: 4 },
        { generalId: 'dai_chenxi_gen_46', factionId: 'dai_chenxi', cityId: 'city_daixian', generalName: '陈豨', portrait: '/assets/WEI/dai_chenxi_gen_46.webp', eliteName: '代藩征战锐卒', eliteTier: 4 },
        { generalId: 'dai_chenxi_gen_47', factionId: 'dai_chenxi', cityId: 'city_handan', generalName: '侯敞', portrait: '/assets/WEI/dai_chenxi_gen_47.webp', eliteName: '代藩征战锐卒', eliteTier: 4 },
    ],
    dayu_ho: [
        { generalId: 'dayu_ho_gen_664', factionId: 'dayu_ho', cityId: 'city_shenglong', generalName: '胡汉苍', portrait: '/assets/VIETNAMESE/dayu_ho_gen_664.webp', eliteName: '大虞征战锐卒', eliteTier: 4 },
    ],
    dayueshi: [
        { generalId: 'dayueshi_shouling', factionId: 'dayueshi', cityId: 'city_lanshi', generalName: '大月氏武将', portrait: '/assets/CENTRAL_ASIA/dayueshi_shouling.webp', eliteName: '大月卫戍锐卒', eliteTier: 4 },   // 原写「月氏翕侯」
    ],
    dingyang: [
        { generalId: 'dingyang_gen_444', factionId: 'dingyang', cityId: 'city_taiyuan', generalName: '宋金刚', portrait: '/assets/CENTRAL/dingyang_gen_444.webp', eliteName: '定杨征战锐卒', eliteTier: 4 },
    ],
    dongdao_zongwang: [
        { generalId: 'dongdao_zongwang_gen_639', factionId: 'dongdao_zongwang', cityId: 'city_saerdulu', generalName: '乃颜', portrait: '/assets/MONGOL/dongdao_zongwang_gen_639.webp', eliteName: '辽东镇军丙营', eliteTier: 4 },
    ],
    duanqi: [
        { generalId: 'bfe_cb_xianbei_2', factionId: 'duanqi', cityId: 'city_linzi', generalName: '段龛', portrait: '/assets/XIANBEI/bfe_cb_xianbei_2.webp', eliteName: '段齐征战锐卒', eliteTier: 4 },
    ],
    east_anglia: [
        { generalId: 'east_anglia_gen_532', factionId: 'east_anglia', cityId: 'city_norwich', generalName: '埃德蒙', portrait: '/assets/BRITONS/east_anglia_gen_532.webp', eliteName: '东盎征战锐卒', eliteTier: 4 },
    ],
    emesa: [
        { generalId: 'emesa_shouling', factionId: 'emesa', cityId: 'city_emesa', generalName: '埃梅萨王国武将', portrait: '/assets/ORIE/emesa_shouling.webp', eliteName: '埃梅卫戍锐卒', eliteTier: 4 },   // 原写「埃梅萨祭司王」
    ],
    fanya_jun: [
        { generalId: 'fanya_jun_gen_337', factionId: 'fanya_jun', cityId: 'city_qiaojun', generalName: '樊雅', portrait: '/assets/CENTRAL/fanya_jun_gen_337.webp', eliteName: '谯城征战锐卒', eliteTier: 4 },
    ],
    fatimids: [
        { generalId: 'fatimids_shouling', factionId: 'fatimids', cityId: 'city_mengfeisi', generalName: '法蒂玛武将', portrait: '/assets/ORIE/fatimids_shouling.webp', eliteName: '法蒂卫戍锐卒', eliteTier: 4 },   // 原写「法蒂玛统帅」
        { generalId: 'basasiri_jun_gen_582', factionId: 'fatimids', cityId: 'city_rahba', generalName: '巴萨西里', portrait: '/assets/TURKS/basasiri_jun_gen_582.webp', eliteName: '巴格征战锐卒', eliteTier: 4 },
    ],
    fergana_aleda: [
        { generalId: 'fergana_aleda_gen_479', factionId: 'fergana_aleda', cityId: 'city_kokand', generalName: '阿了达', portrait: '/assets/CENTRAL_ASIA/fergana_aleda_gen_479.webp', eliteName: '拔汗征战锐卒', eliteTier: 4 },
    ],
    friuli: [
        { generalId: 'friuli_gen_504', factionId: 'friuli', cityId: 'city_venice', generalName: '罗德高德', portrait: '/assets/LATIN/friuli_gen_504.webp', eliteName: '弗留征战锐卒', eliteTier: 4 },
    ],
    fuliu_jun: [
        { generalId: 'fuliu_jun_gen_354', factionId: 'fuliu_jun', cityId: 'city_tongguan', generalName: '苻柳', portrait: '/assets/CENTRAL/fuliu_jun_gen_354.webp', eliteName: '蒲坂征战锐卒', eliteTier: 4 },
    ],
    fusong: [
        { generalId: 'fusong_gen_446', factionId: 'fusong', cityId: 'city_nanjing', generalName: '辅公祏', portrait: '/assets/JIANGNAN/fusong_gen_446.webp', eliteName: '辅宋征战锐卒', eliteTier: 4 },
    ],
    gaiwu_jun: [
        { generalId: 'gaiwu_jun_gen_388', factionId: 'gaiwu_jun', cityId: 'city_jinsuoguan', generalName: '盖吴', portrait: '/assets/XIANBEI/gaiwu_jun_gen_388.webp', eliteName: '杏城征战锐卒', eliteTier: 4 },
    ],
    gengshi: [
        { generalId: 'gengshi_gen_141', factionId: 'gengshi', cityId: 'city_luoyang', generalName: '朱鲔', portrait: '/assets/CENTRAL/gengshi_gen_141.webp', eliteName: '更始征战锐卒', eliteTier: 4 },
        { generalId: 'lvlin_gen_128', factionId: 'gengshi', cityId: 'city_jingling', generalName: '王凤', portrait: '/assets/HUGUANG/lvlin_gen_128.webp', eliteName: '绿林征战锐卒', eliteTier: 4 },
        { generalId: 'lvlin_wangkuang', factionId: 'gengshi', cityId: 'city_dangyang', generalName: '王匡', portrait: '/assets/CENTRAL/lvlin_wangkuang.webp', eliteName: '绿林新市锐卒', eliteTier: 3 },   // 🔴 [2026-12-29 按史补入] 绿林起义最高首领、新市兵领袖、更始定国上公
        { generalId: 'gengshi_liuyan', factionId: 'gengshi', cityId: 'city_xinye', generalName: '刘縯', portrait: '/assets/CENTRAL/gengshi_liuyan.webp', eliteName: '舂陵柱天部曲', eliteTier: 3 },   // 🔴 [2026-12-27 主人令「没有添加的武将，请添加」] 23年沘水之战，大破甄阜、梁丘赐｜《后汉书·齐武王縯传》
    ],
    guanzhong_jun: [
        { generalId: 'guanzhong_jun_gen_216', factionId: 'guanzhong_jun', cityId: 'city_lanzhou', generalName: '韩遂', portrait: '/assets/HEXI/guanzhong_jun_gen_216.webp', eliteName: '关中征战锐卒', eliteTier: 4 },
    ],
    gwynedd: [
        { generalId: 'gwynedd_gen_587', factionId: 'gwynedd', cityId: 'city_kanafeng', generalName: '格鲁菲德', portrait: '/assets/CELTS/gwynedd_gen_587.webp', eliteName: '圭内德长弓', eliteTier: 2 },
    ],
    hafsids: [
        { generalId: 'hafsids_abuzakariya', factionId: 'hafsids', cityId: 'city_jiataji', generalName: '阿布·扎卡里亚', portrait: '/assets/BERBER/hafsids_abuzakariya.webp', eliteName: '欣塔塔部骑兵', eliteTier: 3 },   // [2026-12-26 主人令补将] 哈夫斯王朝创建者，1229年于突尼斯自立，同年进兵君士坦丁、贝贾亚；立绘待主人画
        { generalId: 'hafsids_shouling', factionId: 'hafsids', cityId: 'city_jiataji', generalName: '哈夫斯苏丹国武将', portrait: '/assets/BERBER/hafsids_shouling.webp', eliteName: '哈夫卫戍锐卒', eliteTier: 4 },   // 原写「突尼斯统帅」
    ],
    hanning: [
        { generalId: 'hanning_gen_250', factionId: 'hanning', cityId: 'city_hanzhong', generalName: '张鲁', portrait: '/assets/BASHU/hanning_gen_250.webp', eliteName: '汉宁征战锐卒', eliteTier: 4 },
        { generalId: 'hanning_gen_251', factionId: 'hanning', cityId: 'city_lueyang', generalName: '张卫', portrait: '/assets/BASHU/hanning_gen_251.webp', eliteName: '汉宁征战锐卒', eliteTier: 4 },
    ],
    hansong: [
        { generalId: 'hansong_gen_654', factionId: 'hansong', cityId: 'city_shunchang', generalName: '刘福通', portrait: '/assets/JIANGNAN/hansong_gen_654.webp', eliteName: '韩宋中军精骑', eliteTier: 3 },
    ],
    hatra: [
        { generalId: 'hatra_gen_189', factionId: 'hatra', cityId: 'city_yashucheng', generalName: '萨纳特鲁克一世', portrait: '/assets/ORIE/hatra_gen_189.webp', eliteName: '哈特征战锐卒', eliteTier: 4 },
        { generalId: 'hatra_gen_293', factionId: 'hatra', cityId: 'city_hatra', generalName: '萨纳特鲁克二世', portrait: '/assets/ORIE/hatra_gen_293.webp', eliteName: '哈特征战锐卒', eliteTier: 4 },
    ],
    hejian_yong: [
        { generalId: 'hejian_yong_gen_333', factionId: 'hejian_yong', cityId: 'city_changan', generalName: '司马颙', portrait: '/assets/JIANGNAN/hejian_yong_gen_333.webp', eliteName: '颙征战锐卒', eliteTier: 4 },
    ],
    helin_hanting: [
        { generalId: 'helin_hanting_gen_635', factionId: 'helin_hanting', cityId: 'city_karakorum', generalName: '阿里不哥', portrait: '/assets/MONGOL/helin_hanting_gen_635.webp', eliteName: '和林征战锐卒', eliteTier: 4 },
    ],
    henghai: [
        { generalId: 'tang_litongjie', factionId: 'henghai', cityId: 'city_qingchi', generalName: '李同捷', portrait: '/assets/WEI/tang_litongjie.webp', eliteName: '沧州横海牙卫', eliteTier: 4 },
    ],
    hou_liang_lv: [
        { generalId: 'hou_liang_lv_lvguang', factionId: 'hou_liang_lv', cityId: 'city_wuwei', generalName: '吕光', portrait: '/assets/HEXI/hou_liang_lv_lvguang.webp', eliteName: '西征龟兹铁骑', eliteTier: 3 },   // [2026-12-26 主人令补将] 《晋书·吕光载记》：率总兵七万、铁骑五千讨西域；隆安三年（399）死，年六十三；立绘待主人画
        { generalId: 'hou_liang_lv_shouling', factionId: 'hou_liang_lv', cityId: 'city_wuwei', generalName: '后凉武将', portrait: '/assets/TIBET/hou_liang_lv_shouling.webp', eliteName: '后凉卫戍锐卒', eliteTier: 4 },   // 原写「姑臧守将」
    ],
    hou_shu: [
        { generalId: 'hou_shu_gen_559', factionId: 'hou_shu', cityId: 'city_baidicheng2', generalName: '高彦俦', portrait: '/assets/BASHU/hou_shu_gen_559.webp', eliteName: '后蜀中军精骑', eliteTier: 3 },
        { generalId: 'hou_shu_gen_561', factionId: 'hou_shu', cityId: 'city_chengdu', generalName: '王昭远', portrait: '/assets/BASHU/hou_shu_gen_561.webp', eliteName: '后蜀征战锐卒', eliteTier: 4 },
    ],
    hou_tang: [
        // 🔴 [2026-10-24] 朱邪势力并入沙陀后，把原势力精锐番号「朱邪部兵」T3 落到本人条目（他 820 年生，早于李克用「鸦儿军」，不该借沙陀势力精锐）
        { generalId: 'zhuxie_zhuxiechixin', factionId: 'hou_tang', cityId: 'city_guanglu', generalName: '朱邪赤心', portrait: '/assets/WEI/zhuxie_zhuxiechixin.webp', eliteName: '沙陀朱邪铁骑', eliteTier: 3 },

        { generalId: 'yingzhou_d2_licunxu', factionId: 'hou_tang', cityId: 'city_zhangguojuncheng', generalName: '李存勖', portrait: '/assets/WEI/yingzhou_d2_licunxu.webp', eliteName: '从马直', eliteTier: 1 },

    
        { generalId: 'shatuo_gen_542', factionId: 'hou_tang', cityId: 'city_zhending', generalName: '李存审', portrait: '/assets/WEI/shatuo_gen_542.webp', eliteName: '晋阳鸦儿军', eliteTier: 1 },
        { generalId: 'hou_tang_gen_545', factionId: 'hou_tang', cityId: 'city_zhending', generalName: '王晏球', portrait: '/assets/XIANBEI/hou_tang_gen_545.webp', eliteName: '天雄铁骑兵', eliteTier: 2 },
        { generalId: 'hou_tang_gen_548', factionId: 'hou_tang', cityId: 'city_luoyang', generalName: '张敬达', portrait: '/assets/XIANBEI/hou_tang_gen_548.webp', eliteName: '后唐征战锐卒', eliteTier: 4 },
    ],
    huainan: [
        { generalId: 'liu_yingbu', factionId: 'huainan', cityId: 'city_liuxian', generalName: '英布', portrait: '/assets/JIANGNAN/liu_yingbu.webp', eliteName: '九江当阳死士', eliteTier: 2 },
    ],
    jacquerie: [
        { generalId: 'jacquerie_gen_652', factionId: 'jacquerie', cityId: 'city_beauvais', generalName: '纪尧姆卡尔', portrait: '/assets/FRANKS/jacquerie_gen_652.webp', eliteName: '扎克征战锐卒', eliteTier: 4 },
    ],
    jianwen: [
        { generalId: 'jianwen_gen_661', factionId: 'jianwen', cityId: 'city_licheng', generalName: '盛庸', portrait: '/assets/JIANGNAN/jianwen_gen_661.webp', eliteName: '东昌火器军', eliteTier: 2 },
        { generalId: 'jianwen_gen_662', factionId: 'jianwen', cityId: 'city_xucheng', generalName: '平安', portrait: '/assets/JIANGNAN/jianwen_gen_662.webp', eliteName: '白沟河精骑', eliteTier: 2 },
        { generalId: 'gen_li_jinglong', factionId: 'jianwen', cityId: 'city_nanjing', generalName: '李景隆', portrait: '/assets/JIANGNAN/gen_li_jinglong.webp', eliteName: '金陵公府卫兵', eliteTier: 4 },
    ],
    jieyan: [
        { generalId: 'cangzhou_liurengong', factionId: 'jieyan', cityId: 'city_beijing', generalName: '刘仁恭', portrait: '/assets/CENTRAL/cangzhou_liurengong.webp', eliteName: '卢龙节度骑兵', eliteTier: 4 },
        { generalId: 'jieyan_shouling', factionId: 'jieyan', cityId: 'city_beijing', generalName: '刘燕武将', portrait: '/assets/WEI/jieyan_shouling.webp', eliteName: '桀燕卫戍锐卒', eliteTier: 4 },   // 原写「幽州牙将」
    ],
    jinzhun_jun: [
        { generalId: 'jinzhun_jun_gen_338', factionId: 'jinzhun_jun', cityId: 'city_linfen', generalName: '靳明', portrait: '/assets/CENTRAL/jinzhun_jun_gen_338.webp', eliteName: '平阳征战锐卒', eliteTier: 4 },
    ],
    juthungi: [
        { generalId: 'juthungi_shouling', factionId: 'juthungi', cityId: 'city_aogesibao', generalName: '尤图恩吉部武将', portrait: '/assets/GERMANIC/juthungi_shouling.webp', eliteName: '尤图卫戍锐卒', eliteTier: 4 },   // 原写「尤图恩吉战帅」
    ],
    kakuyids: [
        { generalId: 'kakuyids_gen_581', factionId: 'kakuyids', cityId: 'city_yisifahan', generalName: '法拉穆尔兹', portrait: '/assets/PERSIAN/kakuyids_gen_581.webp', eliteName: '卡库征战锐卒', eliteTier: 4 },
    ],
    kangju: [
        { generalId: 'kangju_shouling', factionId: 'kangju', cityId: 'city_tashkent', generalName: '康居国武将', portrait: '/assets/CENTRAL_ASIA/kangju_shouling.webp', eliteName: '康居卫戍锐卒', eliteTier: 4 },   // 原写「康居副王」
    ],
    kelimiya_han: [
        { generalId: 'kelimiya_han_gen_134', factionId: 'kelimiya_han', cityId: 'city_zhapoluore', generalName: '图盖贝伊', portrait: '/assets/CENTRAL_ASIA/kelimiya_han_gen_134.webp', eliteName: '克里中军精骑', eliteTier: 3 },
        { generalId: 'kelimiya_han_gen_137', factionId: 'kelimiya_han', cityId: 'city_zhapoluore', generalName: '伊斯兰三世格来', portrait: '/assets/CENTRAL_ASIA/kelimiya_han_gen_137.webp', eliteName: '克里征战锐卒', eliteTier: 4 },
        { generalId: 'kelimiya_han_gen_723', factionId: 'kelimiya_han', cityId: 'city_heersongniesi', generalName: '卡普兰一世格来', portrait: '/assets/CENTRAL_ASIA/kelimiya_han_gen_723.webp', eliteName: '克里征战锐卒', eliteTier: 4 },
    ],
    lezhe: [
        { generalId: 'lezhe_gen_676', factionId: 'lezhe', cityId: 'city_dyrrachium', generalName: '斯坎德培', portrait: '/assets/GREECE/lezhe_gen_676.webp', eliteName: '阿尔巴轻骑', eliteTier: 1 },
    ],
    liberators: [
        { generalId: 'liberators_gen_103', factionId: 'liberators', cityId: 'city_sifaerde', generalName: '马库斯布鲁图斯', portrait: '/assets/ROMA/liberators_gen_103.webp', eliteName: '共和征战锐卒', eliteTier: 4 },
        { generalId: 'liberators_gen_104', factionId: 'liberators', cityId: 'city_sifaerde', generalName: '盖乌斯卡西乌斯', portrait: '/assets/ROMA/liberators_gen_104.webp', eliteName: '共和流亡骑', eliteTier: 2 },
    ],
    liege: [
        { generalId: 'liege_gen_667', factionId: 'liege', cityId: 'city_yachen', generalName: '蒂埃里德佩尔韦', portrait: '/assets/BURGUNDIANS/liege_gen_667.webp', eliteName: '列日征战锐卒', eliteTier: 4 },
        { generalId: 'liege_gen_681', factionId: 'liege', cityId: 'city_yachen', generalName: '扬德维尔德', portrait: '/assets/BURGUNDIANS/liege_gen_681.webp', eliteName: '列日征战锐卒', eliteTier: 4 },
    ],
    lihuaiguang_jun: [
        { generalId: 'lihuaiguang_jun_gen_498', factionId: 'lihuaiguang_jun', cityId: 'city_tongguan', generalName: '李怀光', portrait: '/assets/CENTRAL/lihuaiguang_jun_gen_498.webp', eliteName: '朔方征战锐卒', eliteTier: 4 },
    ],
    lishouzhen_jun: [
        { generalId: 'houhan_lishouzhen', factionId: 'lishouzhen_jun', cityId: 'city_tongguan', generalName: '李守贞', portrait: '/assets/WEI/houhan_lishouzhen.webp', eliteName: '河中护国牙骑', eliteTier: 4 },   // [2026-12-26 主人令] 改挂河中军：948年据河中叛后汉，949年郭威平之；据点潼关（距河中 35km）
        { generalId: 'lishouzhen_jun_shouling', factionId: 'lishouzhen_jun', cityId: 'city_tongguan', generalName: '河中军武将', portrait: '/assets/CENTRAL/lishouzhen_jun_shouling.webp', eliteName: '河中卫戍锐卒', eliteTier: 4 },   // 原写「河中守将」
    ],
    liu_qi: [
        { generalId: 'liu_qi_gen_608', factionId: 'liu_qi', cityId: 'city_xiangyang', generalName: '李成', portrait: '/assets/CENTRAL/liu_qi_gen_608.webp', eliteName: '刘齐征战锐卒', eliteTier: 4 },
    ],
    liugubu: [
        { generalId: 'liugubu_gen_572', factionId: 'liugubu', cityId: 'city_wuwei', generalName: '潘罗支', portrait: '/assets/TIBET/liugubu_gen_572.webp', eliteName: '六谷部铁骑', eliteTier: 2 },
    ],
    liuyong_liang: [
        { generalId: 'liuyong_liang_gen_143', factionId: 'liuyong_liang', cityId: 'city_shangqiu', generalName: '刘永', portrait: '/assets/CENTRAL/liuyong_liang_gen_143.webp', eliteName: '睢阳征战锐卒', eliteTier: 4 },
    ],
    liuzhen: [
        { generalId: 'liuzhen_gen_409', factionId: 'liuzhen', cityId: 'city_guyangsai', generalName: '破六韩拔陵', portrait: '/assets/WEI/liuzhen_gen_409.webp', eliteName: '六镇破军骑', eliteTier: 2 },
    ],
    lorraine: [
        { generalId: 'lorraine_gen_685', factionId: 'lorraine', cityId: 'city_sitelasibao', generalName: '勒内二世', portrait: '/assets/FRANKS/lorraine_gen_685.webp', eliteName: '南锡重装骑', eliteTier: 2 },
    ],
    lulong: [
        { generalId: 'lulong_gen_538', factionId: 'lulong', cityId: 'city_beijing', generalName: '李匡筹', portrait: '/assets/WEI/lulong_gen_538.webp', eliteName: '卢龙征战锐卒', eliteTier: 4 },
    ],
    luomen_tubo: [
        { generalId: 'luomen_tubo_gen_526', factionId: 'luomen_tubo', cityId: 'city_dunhuang', generalName: '热颊', portrait: '/assets/TIBET/luomen_tubo_gen_526.webp', eliteName: '洛门征战锐卒', eliteTier: 4 },
        { generalId: 'duomi_lunkongre', factionId: 'luomen_tubo', cityId: 'city_ledu', generalName: '论恐热', portrait: '/assets/TIBET/duomi_lunkongre.webp', eliteName: '洛门川蕃骑', eliteTier: 4 },
    ],
    malatya: [
        { generalId: 'malatya_gen_530', factionId: 'malatya', cityId: 'city_melitene', generalName: '乌马尔阿克塔', portrait: '/assets/ORIE/malatya_gen_530.webp', eliteName: '马拉中军精骑', eliteTier: 3 },
    ],
    murong_ren: [
        { generalId: 'murong_ren_gen_346', factionId: 'murong_ren', cityId: 'city_liaoyang', generalName: '慕容仁', portrait: '/assets/XIANBEI/murong_ren_gen_346.webp', eliteName: '平郭征战锐卒', eliteTier: 4 },
    ],
    nan_xiongnu: [
        { generalId: 'nan_xiongnu_gen_164', factionId: 'nan_xiongnu', cityId: 'city_chilechuan', generalName: '单于比', portrait: '/assets/MONGOL/nan_xiongnu_gen_164.webp', eliteName: '南匈征战锐卒', eliteTier: 4 },
        { generalId: 'nan_xiongnu_gen_165', factionId: 'nan_xiongnu', cityId: 'city_chilechuan', generalName: '左贤王莫', portrait: '/assets/MONGOL/nan_xiongnu_gen_165.webp', eliteName: '南匈征战锐卒', eliteTier: 4 },
        { generalId: 'nan_xiongnu_gen_184', factionId: 'nan_xiongnu', cityId: 'city_meiji', generalName: '单于檀', portrait: '/assets/MONGOL/nan_xiongnu_gen_184.webp', eliteName: '南匈征战锐卒', eliteTier: 4 },
    ],
    nikan_wailan: [
        { generalId: 'haixi_nvzhen_gen_703', factionId: 'nikan_wailan', cityId: 'city_hetuala', generalName: '尼堪外兰', portrait: '/assets/NORTHEAST/haixi_nvzhen_gen_703.webp', eliteName: '海西征战锐卒', eliteTier: 4 },   // 立绘入库（2026-11-26）：haixi_nvzhen_nikanwailan.png
    ],
    nizari: [
        { generalId: 'nizari_gen_631', factionId: 'nizari', cityId: 'city_alamut', generalName: '鲁克赖丁库尔沙', portrait: '/assets/PERSIAN/nizari_gen_631.webp', eliteName: '木剌征战锐卒', eliteTier: 4 },
    ],
    normandy: [
        { generalId: 'gaolu_conqueror', factionId: 'normandy', cityId: 'city_calais', generalName: '征服者威廉', portrait: '/assets/FRANKS/gaolu_conqueror.webp', eliteName: '诺曼底重装骑', eliteTier: 1 },
    ],
    numidia: [
        { generalId: 'numidia_gen_69', factionId: 'numidia', cityId: 'city_xibo', generalName: '马西尼萨', portrait: '/assets/BERBER/numidia_gen_69.webp', eliteName: '努米底亚骑', eliteTier: 1 },
        { generalId: 'numidia_gen_97', factionId: 'numidia', cityId: 'city_xibo', generalName: '尤巴一世', portrait: '/assets/BERBER/numidia_gen_97.webp', eliteName: '努米征战锐卒', eliteTier: 4 },
    ],
    ogedei: [
        { generalId: 'ogedei_gen_640', factionId: 'ogedei', cityId: 'city_almaliq', generalName: '海都', portrait: '/assets/MONGOL/ogedei_gen_640.webp', eliteName: '窝阔台精骑', eliteTier: 1 },
    ],
    pannonii: [
        { generalId: 'pannonii_shouling', factionId: 'pannonii', cityId: 'city_belgrade', generalName: '潘诺尼亚诸部武将', portrait: '/assets/MACEDONIAN/pannonii_shouling.webp', eliteName: '潘诺卫戍锐卒', eliteTier: 4 },   // 原写「潘诺尼亚部族战酋」
    ],
    paulicians: [
        { generalId: 'paulicians_gen_529', factionId: 'paulicians', cityId: 'city_tephrike', generalName: '卡尔贝阿斯', portrait: '/assets/ARMENIANS/paulicians_gen_529.webp', eliteName: '特夫里克骑', eliteTier: 2 },
    ],
    pinglu_wang: [
        { generalId: 'lai_wangshifan', factionId: 'pinglu_wang', cityId: 'city_linzi', generalName: '王师范', portrait: '/assets/CENTRAL/lai_wangshifan.webp', eliteName: '青州平卢戍兵', eliteTier: 4  },   // 按史：平卢节度使、权淄青留后，镇青州；据点用临淄（青州属县，代青州）（《资治通鉴·卷二六四》）
        { generalId: 'pinglu_wang_shouling', factionId: 'pinglu_wang', cityId: 'city_linzi', generalName: '平卢军武将', portrait: '/assets/CENTRAL/pinglu_wang_shouling.webp', eliteName: '青州卫戍锐卒', eliteTier: 4 },   // 原写「青州牙将」
    ],
    pompeians: [
        { generalId: 'pompeians_gen_90', factionId: 'pompeians', cityId: 'city_zaragoza', generalName: '阿弗拉尼乌斯', portrait: '/assets/ROMA/pompeians_gen_90.webp', eliteName: '庞培征战锐卒', eliteTier: 4 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「卢基乌斯·阿弗拉尼乌斯」
        { generalId: 'pompeians_gen_91', factionId: 'pompeians', cityId: 'city_zaragoza', generalName: '马库斯佩特雷乌斯', portrait: '/assets/ROMA/pompeians_gen_91.webp', eliteName: '庞培征战锐卒', eliteTier: 4 },
        { generalId: 'pompeians_gen_96', factionId: 'pompeians', cityId: 'city_jiataji', generalName: '梅特卢斯西庇阿', portrait: '/assets/ROMA/pompeians_gen_96.webp', eliteName: '庞培征战锐卒', eliteTier: 4 },
        { generalId: 'pompeians_gen_98', factionId: 'pompeians', cityId: 'city_cordoba', generalName: '小格奈乌斯庞培', portrait: '/assets/ROMA/pompeians_gen_98.webp', eliteName: '庞培征战锐卒', eliteTier: 4 },
        { generalId: 'pompeians_gen_99', factionId: 'pompeians', cityId: 'city_cordoba', generalName: '提图斯拉比埃努斯', portrait: '/assets/ROMA/pompeians_gen_99.webp', eliteName: '高卢老兵骑', eliteTier: 2 },
        { generalId: 'pompeians_gen_100', factionId: 'pompeians', cityId: 'city_cordoba', generalName: '塞克斯图斯庞培', portrait: '/assets/ROMA/pompeians_gen_100.webp', eliteName: '西西里舰队', eliteTier: 2 },
    ],
    qi_li: [
        { generalId: 'yaozhou_limaozhen', factionId: 'qi_li', cityId: 'city_qishan', generalName: '李茂贞', portrait: '/assets/CENTRAL/yaozhou_limaozhen.webp', eliteName: '凤翔军', eliteTier: 3  },   // 按史：据凤翔开岐王府，所统为凤翔镇兵；据点用岐山（凤翔府属县，代凤翔）（《资治通鉴·卷二五六》）
        { generalId: 'qi_li_shouling', factionId: 'qi_li', cityId: 'city_qishan', generalName: '岐国武将', portrait: '/assets/CENTRAL/qi_li_shouling.webp', eliteName: '岐国卫戍锐卒', eliteTier: 4 },   // 原写「凤翔牙将」
    ],
    qiaoshu: [
        { generalId: 'qiaoshu_gen_372', factionId: 'qiaoshu', cityId: 'city_chengdu', generalName: '谯纵', portrait: '/assets/BASHU/qiaoshu_gen_372.webp', eliteName: '谯蜀征战锐卒', eliteTier: 4 },
    ],
    qiedong_qiang: [
        { generalId: 'qiedong_qiang_shouling', factionId: 'qiedong_qiang', cityId: 'city_anding', generalName: '且冻羌武将', portrait: '/assets/TIBET/qiedong_qiang_shouling.webp', eliteName: '且冻卫戍锐卒', eliteTier: 4 },   // 原写「且冻羌豪帅」
    ],
    qiwanyian_jun: [
        { generalId: 'qiwanyian_jun_gen_320', factionId: 'qiwanyian_jun', cityId: 'city_qishan', generalName: '齐万年', portrait: '/assets/TIBET/qiwanyian_jun_gen_320.webp', eliteName: '关中镇军丙营', eliteTier: 4 },
    ],
    raeti: [
        { generalId: 'raeti_shouling', factionId: 'raeti', cityId: 'city_clavenna', generalName: '雷蒂亚诸部武将', portrait: '/assets/CELTS/raeti_shouling.webp', eliteName: '雷蒂卫戍锐卒', eliteTier: 4 },   // 原写「雷蒂亚部族统领」
    ],
    ricimer_jun: [
        { generalId: 'ricimer_jun_gen_398', factionId: 'ricimer_jun', cityId: 'city_milan', generalName: '里西默尔', portrait: '/assets/ROMA/ricimer_jun_gen_398.webp', eliteName: '西罗马禁卫', eliteTier: 2 },
    ],
    shangdu_jun: [
        { generalId: 'shangdu_wangchan', factionId: 'shangdu_jun', cityId: 'city_shangdu', generalName: '王禅', portrait: '/assets/XIANBEI/shangdu_wangchan.webp', eliteName: '上都卫戍锐卒', eliteTier: 4 },
    ],
    shifa_rouran: [
        { generalId: 'shifa_rouran_shouling', factionId: 'shifa_rouran', cityId: 'city_karakorum', generalName: '漠北示发部武将', portrait: '/assets/MONGOL/shifa_rouran_shouling.webp', eliteName: '漠北卫戍锐卒', eliteTier: 4 },   // 原写「示发余党」
    ],
    shilang_jun: [
        { generalId: 'shilang_jun_gen_344', factionId: 'shilang_jun', cityId: 'city_luoyang', generalName: '石朗', portrait: '/assets/XIANBEI/shilang_jun_gen_344.webp', eliteName: '河东征战锐卒', eliteTier: 4 },
    ],
    shuman_guo: [
        { generalId: 'shuman_guo_shouling', factionId: 'shuman_guo', cityId: 'city_shuman', generalName: '舒曼国武将', portrait: '/assets/CENTRAL_ASIA/shuman_guo_shouling.webp', eliteName: '舒曼卫戍锐卒', eliteTier: 4 },   // 原写「舒曼王」
    ],
    shuoning: [
        { generalId: 'shuoning_gen_148', factionId: 'shuoning', cityId: 'city_tianshui', generalName: '隗嚣', portrait: '/assets/CENTRAL/shuoning_gen_148.webp', eliteName: '天水隗氏部曲', eliteTier: 3 },
        { generalId: 'shuoning_gaojun', factionId: 'shuoning', cityId: 'city_xiaoguan', generalName: '高峻', portrait: '/assets/CENTRAL/shuoning_gaojun.webp', eliteName: '朔宁征战锐卒', eliteTier: 4 },   // 🔴 [2026-12-24 晋级赛补第五将] 隗嚣部将，拥兵据高平，耿弇围之一年不拔
        { generalId: 'shuoning_gen_149', factionId: 'shuoning', cityId: 'city_tianshui', generalName: '行巡', portrait: '/assets/CENTRAL/shuoning_gen_149.webp', eliteName: '朔宁征战锐卒', eliteTier: 4 },
        { generalId: 'shuoning_gen_151', factionId: 'shuoning', cityId: 'city_longxi', generalName: '隗纯', portrait: '/assets/CENTRAL/shuoning_gen_151.webp', eliteName: '朔宁征战锐卒', eliteTier: 4 },
        { generalId: 'shuoning_gen_152', factionId: 'shuoning', cityId: 'city_longxi', generalName: '王元', portrait: '/assets/CENTRAL/shuoning_gen_152.webp', eliteName: '朔宁征战锐卒', eliteTier: 4 },
    ],
    sicambri: [
        { generalId: 'sicambri_gen_120', factionId: 'sicambri', cityId: 'city_kelong', generalName: '梅洛', portrait: '/assets/GERMANIC/sicambri_gen_120.webp', eliteName: '西坎征战锐卒', eliteTier: 4 },
    ],
    soissons: [
        { generalId: 'soissons_shouling', factionId: 'soissons', cityId: 'city_soissons', generalName: '苏瓦松领武将', portrait: '/assets/ROMA/soissons_shouling.webp', eliteName: '苏瓦卫戍锐卒', eliteTier: 4 },   // 原写「苏瓦松统帅」
    ],
    songjiang_jun: [
        { generalId: 'songjiang_jun_gen_606', factionId: 'songjiang_jun', cityId: 'city_dongping', generalName: '宋江', portrait: '/assets/CENTRAL/songjiang_jun_gen_606.webp', eliteName: '梁山征战锐卒', eliteTier: 4 },
    ],
    sou: [
        { generalId: 'sou_gen_268', factionId: 'nanzhong_yijun', cityId: 'city_chengdu', generalName: '朱褒', portrait: '/assets/BASHU/sou_gen_268.webp', eliteName: '越嶲征战锐卒', eliteTier: 4 },
        { generalId: 'bfe_cb_dianguo_1', factionId: 'nanzhong_yijun', cityId: 'city_tuodongcheng', generalName: '孟获', portrait: '/assets/BURMESE/bfe_cb_dianguo_1.webp', eliteName: '越嶲征战锐卒', eliteTier: 4 },
    ],
    sunen_jun: [
        { generalId: 'sunen_jun_gen_366', factionId: 'sunen_jun', cityId: 'city_zhoushan', generalName: '孙恩', portrait: '/assets/JIANGNAN/sunen_jun_gen_366.webp', eliteName: '五斗征战锐卒', eliteTier: 4 },
        { generalId: 'sunen_jun_gen_369', factionId: 'sunen_jun', cityId: 'city_panyu', generalName: '卢循', portrait: '/assets/JIANGNAN/sunen_jun_gen_369.webp', eliteName: '五斗征战锐卒', eliteTier: 4 },
    ],
    tbilisi_emirate: [
        { generalId: 'tbilisi_emirate_shouling', factionId: 'tbilisi_emirate', cityId: 'city_dibilisi', generalName: '第比利斯武将', portrait: '/assets/ORIE/tbilisi_emirate_shouling.webp', eliteName: '第比卫戍锐卒', eliteTier: 4 },   // 原写「第比利斯埃米尔」
    ],
    tirmidh_musa: [
        { generalId: 'tirmidh_musa_gen_473', factionId: 'tirmidh_musa', cityId: 'city_tamid', generalName: '穆萨阿卜杜拉', portrait: '/assets/PERSIAN/tirmidh_musa_gen_473.webp', eliteName: '怛蜜征战锐卒', eliteTier: 4 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「穆萨·伊本·阿卜杜拉」
    ],
    tongma: [
        { generalId: 'tongma_shouling', factionId: 'tongma', cityId: 'city_zhending', generalName: '铜马义军武将', portrait: '/assets/WEI/tongma_shouling.webp', eliteName: '铜马卫戍锐卒', eliteTier: 4 },   // 原写「铜马诸部渠帅」
    ],
    vaccaei: [
        { generalId: 'vaccaei_shouling', factionId: 'vaccaei', cityId: 'city_salamanca', generalName: '瓦凯伊部武将', portrait: '/assets/CELTS/vaccaei_shouling.webp', eliteName: '瓦凯卫戍锐卒', eliteTier: 4 },   // 原写「瓦凯伊长老」
    ],
    wangdaer: [
        { generalId: 'vandali_tribes_gen_306', factionId: 'wangdaer', cityId: 'city_aogesibao', generalName: '伊吉卢斯', portrait: '/assets/GOTHS/vandali_tribes_gen_306.webp', eliteName: '汪达征战锐卒', eliteTier: 4 },
    ],
    veleti: [
        { generalId: 'veleti_gen_506', factionId: 'veleti', cityId: 'city_wolgast', generalName: '德拉戈维特', portrait: '/assets/SLAVIC/veleti_gen_506.webp', eliteName: '维莱征战锐卒', eliteTier: 4 },
    ],
    wagang: [
        { generalId: 'wagang_gen_439', factionId: 'wagang', cityId: 'city_puyang', generalName: '李密', portrait: '/assets/CENTRAL/wagang_gen_439.webp', eliteName: '瓦岗蒲山营', eliteTier: 1 },
    ],
    wang_zheng: [
        { generalId: 'wang_zheng_wangshichong', factionId: 'wang_zheng', cityId: 'city_luoyang', generalName: '王世充', portrait: '/assets/CENTRAL/wang_zheng_wangshichong.webp', eliteName: '江淮劲卒', eliteTier: 3 },   // [2026-12-26 主人令补将] 《隋书·王充传》：由江都郡丞起家，募江淮间人平乱；《旧唐书》本传：619年称郑帝，621年降唐被杀；立绘待主人画
        { generalId: 'wang_zheng_shouling', factionId: 'wang_zheng', cityId: 'city_luoyang', generalName: '王郑武将', portrait: '/assets/CENTRAL/wang_zheng_shouling.webp', eliteName: '王郑卫戍锐卒', eliteTier: 4 },   // 原写「洛阳守将」
    ],
    wanglang_han: [
        { generalId: 'bfe_cb_zhao_3', factionId: 'wanglang_han', cityId: 'city_handan', generalName: '王郎', portrait: '/assets/WEI/bfe_cb_zhao_3.webp', eliteName: '赵汉征战锐卒', eliteTier: 4 },
    ],
    wuping: [
        { generalId: 'wuping_gen_557', factionId: 'wuping', cityId: 'city_wuling', generalName: '周保权', portrait: '/assets/HUGUANG/wuping_gen_557.webp', eliteName: '武平征战锐卒', eliteTier: 4 },
    ],
    xiangzhou_jun: [
        { generalId: 'xiangzhou_jun_gen_417', factionId: 'xiangzhou_jun', cityId: 'city_changan', generalName: '尉迟迥', portrait: '/assets/WEI/xiangzhou_jun_gen_417.webp', eliteName: '相州起兵军', eliteTier: 2 },
    ],
    xingguo_jun: [
        { generalId: 'xingguo_jun_gen_563', factionId: 'xingguo_jun', cityId: 'city_guankou', generalName: '全师雄', portrait: '/assets/BASHU/xingguo_jun_gen_563.webp', eliteName: '蜀地征战锐卒', eliteTier: 4 },
    ],
    xue_qin: [
        { generalId: 'xue_qin_gen_442', factionId: 'xue_qin', cityId: 'city_zhedi', generalName: '薛仁杲', portrait: '/assets/CENTRAL/xue_qin_gen_442.webp', eliteName: '薛秦征战锐卒', eliteTier: 4 },
    ],
    xuzhou_hongjin: [
        { generalId: 'xuzhou_hongjin_gen_656', factionId: 'xuzhou_hongjin', cityId: 'city_pengcheng', generalName: '芝麻李', portrait: '/assets/CENTRAL/xuzhou_hongjin_gen_656.webp', eliteName: '徐州镇军丙营', eliteTier: 4 },
    ],
    yan_luwan: [
        { generalId: 'yan_luwan_gen_50', factionId: 'yan_luwan', cityId: 'city_juyongguan', generalName: '卢绾', portrait: '/assets/WEI/yan_luwan_gen_50.webp', eliteName: '汉燕征战锐卒', eliteTier: 4 },
    ],
    yan_pengchong: [
        { generalId: 'yan_pengchong_gen_147', factionId: 'yan_pengchong', cityId: 'city_gubeikou', generalName: '彭宠', portrait: '/assets/WEI/yan_pengchong_gen_147.webp', eliteName: '渔阳征战锐卒', eliteTier: 4 },
    ],
    yangxuangan_jun: [
        { generalId: 'yangxuangan_jun_gen_436', factionId: 'yangxuangan_jun', cityId: 'city_zhaoge', generalName: '杨玄感', portrait: '/assets/CENTRAL/yangxuangan_jun_gen_436.webp', eliteName: '黎阳征战锐卒', eliteTier: 4 },
    ],
    yichang: [
        { generalId: 'yichang_gen_539', factionId: 'yichang', cityId: 'city_qingchi', generalName: '卢彦威', portrait: '/assets/WEI/yichang_gen_539.webp', eliteName: '义昌征战锐卒', eliteTier: 4 },
    ],
    yiwu_jun: [
        { generalId: 'yiwu_jun_gen_547', factionId: 'yiwu_jun', cityId: 'city_zhongshan', generalName: '王都', portrait: '/assets/WEI/yiwu_jun_gen_547.webp', eliteName: '义武征战锐卒', eliteTier: 4 },
    ],
    yongxiebu: [
        { generalId: 'yongxiebu_gen_133', factionId: 'yongxiebu', cityId: 'city_yingchang', generalName: '亦思马因', portrait: '/assets/XIANBEI/yongxiebu_gen_133.webp', eliteName: '永谢征战锐卒', eliteTier: 4 },
        { generalId: 'bfe_yibula', factionId: 'yongxiebu', cityId: 'city_guihua', generalName: '亦不剌', portrait: '/assets/XIANBEI/bfe_yibula.webp', eliteName: '永谢布万户骑', eliteTier: 3 },
    ],
    yuwen_xu: [
        { generalId: 'yuwen_xu_gen_443', factionId: 'yuwen_xu', cityId: 'city_liaocheng', generalName: '宇文化及', portrait: '/assets/CENTRAL/yuwen_xu_gen_443.webp', eliteName: '宇文征战锐卒', eliteTier: 4 },
    ],
    zhaiwei: [
        { generalId: 'zhaiwei_gen_363', factionId: 'zhaiwei', cityId: 'city_zhaoge', generalName: '翟钊', portrait: '/assets/CENTRAL/zhaiwei_gen_363.webp', eliteName: '翟魏征战锐卒', eliteTier: 4 },
    ],
    zhangfeng_jun: [
        { generalId: 'zhangfeng_jun_zhangfeng', factionId: 'zhangfeng_jun', cityId: 'city_fanyang', generalName: '张丰', portrait: '/assets/WEI/zhangfeng_jun_zhangfeng.webp', eliteName: '涿郡突骑', eliteTier: 4 },   // [2026-12-26 主人令补将] 《后汉书·祭遵传》：涿郡太守，举兵自称无上大将军，与彭宠连兵，次年为祭遵所破；立绘待主人画
        { generalId: 'zhangfeng_jun_shouling', factionId: 'zhangfeng_jun', cityId: 'city_fanyang', generalName: '涿郡军武将', portrait: '/assets/WEI/zhangfeng_jun_shouling.webp', eliteName: '涿郡卫戍锐卒', eliteTier: 4 },   // 原写「涿郡守将」
    ],
    han_xin: [
        { generalId: 'zhao_han_gen_43', factionId: 'han_xin', cityId: 'city_zhending', generalName: '赵利', portrait: '/assets/WEI/zhao_han_gen_43.webp', eliteName: '赵藩征战锐卒', eliteTier: 4 },
        { generalId: 'zhao_han_gen_45', factionId: 'han_xin', cityId: 'city_zhending', generalName: '曼丘臣', portrait: '/assets/WEI/zhao_han_gen_45.webp', eliteName: '赵藩征战锐卒', eliteTier: 4 },
    ],
    zhao_yi: [
        { generalId: 'zhao_yi_gen_524', factionId: 'zhao_yi', cityId: 'city_shangdang', generalName: '刘稹', portrait: '/assets/WEI/zhao_yi_gen_524.webp', eliteName: '昭义征战锐卒', eliteTier: 4 },
        { generalId: 'zhao_yi_gen_555', factionId: 'zhao_yi', cityId: 'city_shangdang', generalName: '李筠', portrait: '/assets/WEI/zhao_yi_gen_555.webp', eliteName: '昭义征战锐卒', eliteTier: 4 },
    ],
    zhaowang_lun: [
        { generalId: 'zhaowang_lun_gen_326', factionId: 'zhaowang_lun', cityId: 'city_luoyang', generalName: '孙会', portrait: '/assets/CENTRAL/zhaowang_lun_gen_326.webp', eliteName: '赵王征战锐卒', eliteTier: 4 },
    ],
    zhong_qiang: [
        { generalId: 'zhong_qiang_gen_196', factionId: 'zhong_qiang', cityId: 'city_lintao', generalName: '良封', portrait: '/assets/TIBET/zhong_qiang_gen_196.webp', eliteName: '钟羌征战锐卒', eliteTier: 4 },
    ],
    zhongjia: [
        { generalId: 'zhongjia_gen_226', factionId: 'zhongjia', cityId: 'city_nanyang', generalName: '袁术', portrait: '/assets/WEI/zhongjia_gen_226.webp', eliteName: '仲家征战锐卒', eliteTier: 4 },
    ],
    zhongxiang: [
        { generalId: 'zhongxiang_gen_609', factionId: 'zhongxiang', cityId: 'city_dingkou', generalName: '杨幺', portrait: '/assets/HUGUANG/zhongxiang_gen_609.webp', eliteName: '鼎州征战锐卒', eliteTier: 4 },
    ],
    ziqing: [
        { generalId: 'ziqing_gen_518', factionId: 'ziqing', cityId: 'city_dongping', generalName: '李师道', portrait: '/assets/CENTRAL/ziqing_gen_518.webp', eliteName: '淄青征战锐卒', eliteTier: 4 },
    ],
    zirids: [
        { generalId: 'zirids_gen_585', factionId: 'zirids', cityId: 'city_palermo', generalName: '阿尤布齐里', portrait: '/assets/BERBER/zirids_gen_585.webp', eliteName: '齐里征战锐卒', eliteTier: 4 },
    ],
    maoyi: [
        { generalId: 'maoyi_gen_743', factionId: 'maoyi', cityId: 'city_honolulu', generalName: '卡拉尼库普莱', portrait: '/assets/MALAY/maoyi_gen_743.webp', eliteName: '茂宜长矛卫士', eliteTier: 4 },
    ],
    saadi_sultanate: [
        // 🔴 [2026-11-15 按史补齐帝国时代巴巴里军团] 艾哈迈德·曼苏尔（Ahmad al-Mansur，1549–1603，萨阿德苏丹国苏丹，1578年三王之战大败葡军即位、定都马拉喀什，1591年遣火枪军南征灭桑海）
        { generalId: 'saadi_ahmad_mansur', factionId: 'saadi_sultanate', cityId: 'city_malajiashen', generalName: '艾哈迈德曼苏尔', portrait: '/assets/BERBER/saadi_ahmad_mansur.webp', eliteName: '萨阿德火枪卫队', eliteTier: 2 },
    ],
    morea_despotate: [
        // 🔴 [2026-11-15 按史补齐城堡时代摩里亚军团] 曼努埃尔·坎塔库泽努斯（Manuel Kantakouzenos，约1326–1380，首任摩里亚专制君主，1349–1380坐镇米斯特拉斯/斯巴达平定地方叛乱并屡挫突厥劫掠舰队）
        { generalId: 'morea_kantakouzenos', factionId: 'morea_despotate', cityId: 'city_sparta', generalName: '坎塔库泽努斯', portrait: '/assets/SPARTANS/morea_kantakouzenos.webp', eliteName: '摩里亚重甲骑兵', eliteTier: 3 },
  // ⇦ [2026-11-23 主人令「人名超过 9 字简化」] 原名「曼努埃尔·坎塔库泽努斯」
    ],
    thessalonica_kingdom: [
        // 🔴 [2026-11-15 按史补齐城堡时代瓦尔达尔军团] 博尼法乔一世（Boniface I of Montferrat，约1150–1207，第四次十字军统帅、塞萨洛尼基王国开国国王，1204年建都塞萨洛尼基经略马其顿与色雷斯）
        { generalId: 'thessalonica_boniface_i', factionId: 'thessalonica_kingdom', cityId: 'city_salonica', generalName: '博尼法乔一世', portrait: '/assets/MACEDONIAN/thessalonica_boniface_i.webp', eliteName: '蒙费拉托十字骑', eliteTier: 3 },
    ],
    khokhar: [
        // 🔴 [2026-11-15 按史补齐城堡时代五河军团] 贾斯拉特（Jasrat Khokhar，约1385–1442，北旁遮普科卡尔部首领，1420年坦纳之战大破克什米尔苏丹阿里沙并多次围攻拉合尔、西尔欣德抗击德里赛义德政权）
        { generalId: 'khokhar_jasrat', factionId: 'khokhar', cityId: 'city_atuoke', generalName: '贾斯拉特', portrait: '/assets/PURU/khokhar_jasrat.webp', eliteName: '科卡尔山地铁骑', eliteTier: 3 },
    ],
    sesali: [
        { generalId: 'sesali_alexander_pherae', factionId: 'sesali', cityId: 'city_pelina', generalName: '费莱的亚历山大', portrait: '/assets/GREECE/sesali_alexander_pherae.webp', eliteName: '色萨利菱阵骑', eliteTier: 2 },   // [2026-11-18 编年史补将] 色萨利费莱僭主，前368年曾亲统破俘底比斯名将佩洛皮达斯
    ],
    suiones: [
        // 🔴 [2026-12-27 主人令「补上翁根特奥，立绘我来画」] 瑞典王 Ongenþeow：《贝奥武夫》载其在乌鸦林斩高特王海特辛，旋为高特人埃奥弗所杀，约 515 年；学界多认作《英格林加萨迦》的埃吉尔王。半传说人物。立绘画好放这个路径即生效
        { generalId: 'suiones_ongentheow', factionId: 'suiones', cityId: 'city_wupusala', generalName: '翁根特奥', portrait: '/assets/VIKINGS/suiones_ongentheow.webp', eliteName: '乌普萨拉盾卫', eliteTier: 4 },
        // 🔴 [2026-11-15 按史补齐古典时代北欧日耳曼军团] 斯维阿王（史源转述、史失其名：据塔西佗《日耳曼尼亚志》第44章载公元1世纪统辖斯维阿部舰队与常备军械之君主，按规则取史载泛指）
        { generalId: 'suiones_king', factionId: 'suiones', cityId: 'city_wupusala', generalName: '斯维阿部武将', portrait: '/assets/VIKINGS/suiones_king.webp', eliteName: '乌普萨拉盾卫', eliteTier: 4 },   // 原写「斯维阿王」
    ],

    // ── 2026-11-21 第5幕补政权配套武将 ──
    // 这 7 家（西法兰克／东法兰克／神圣罗马／南平／大长和／塞维利亚泰法／萨拉戈萨泰法）2026-11-21 才入册，
    // 编辑器报「没有据点（正规势力不得为 0 据点）＋无武将＋无精锐」同一根因：只登了势力五文件，没配武将。
    // 按 AGENTS 二.1「一个势力至少一个武将、全库武将必有据点」补 1 将／家，据点＝各自治权都城或王城；
    // 立绘取各文化闲置池（__闲置__）复制为专图，不改原图。
    xifalanji: [
        // 厄德（约857–898）：巴黎伯爵，「强者罗贝尔」之子；885–886 年以巴黎守将拒维京人围城（《圣日耳曼德佩编年史》），888 年被西法兰克贵族推为国王。
        // 据点取巴黎：他就是巴黎伯爵、巴黎的守将，城与人强相关；本库 STARTING_CAPITALS 亦登记西法兰克首府＝巴黎。
        // 🔴 不挂开国之主秃头查理：他王廷流动于拉昂／贡比涅（库内无据点），与巴黎无守城、无任职关系，按「武将须与据点相关」不合。
        { generalId: 'xifalanji_odo', factionId: 'xifalanji', cityId: 'city_bali', generalName: '厄德', portrait: '/assets/FRANKS/xifalanji_odo.webp', eliteName: '法兰克卫队', eliteTier: 3 },
    ],
    dongfalanji: [
        // 日耳曼人路易（806–876）：843 年得东法兰克，870 年《梅尔森条约》取洛林，876 年 8 月卒于法兰克福；同年 10 月安德纳赫败秃头查理的是其子路易三世，不是他本人（Wikipedia「Louis the German」「Battle of Andernach (876)」）。
        // 据点取雷根斯堡（city_leigensibao）：路易自 826 年起为巴伐利亚公爵、以东法兰克王廷常驻雷根斯堡，《贝蒂尼亚编年史》屡记其在该城颁令；
        // 亚琛 843 年属中法兰克洛泰尔一系、870 年方入东法兰克，不是他的驻地，故不挂亚琛。
        { generalId: 'dongfalanji_louis_ii', factionId: 'dongfalanji', cityId: 'city_leigensibao', generalName: '日耳曼人路易', portrait: '/assets/GERMANIC/dongfalanji_louis_ii.webp', eliteName: '巴伐中军精骑', eliteTier: 3 },
    ],
    shensheng: [
        // 亨利四世（1050–1106）：1054 年亚琛加冕德意志国王，1077 年卡诺莎悔罪，1106 年卒于列日（Wikipedia「Henry IV, Holy Roman Emperor」）。
        // 据点取亚琛（city_yachen）：史载其 1054 年在此加冕，且为本库 STARTING_CAPITALS 登记的神罗早期加冕城；美因茨是大主教驻地、非其本人驻地，不取。
        { generalId: 'shensheng_henry_iv', factionId: 'shensheng', cityId: 'city_yachen', generalName: '亨利四世', portrait: '/assets/FRANKS/shensheng_henry_iv.webp', eliteName: '萨克森重骑', eliteTier: 1 },
    ],
    nanping: [
        // 高季兴（858–929）：开平元年（907）为荆南节度使据江陵，924 年封南平王（《新五代史·南平世家》）
        { generalId: 'nanping_gao_jixing', factionId: 'nanping', cityId: 'city_ying', generalName: '高季兴', portrait: '/assets/JIANGNAN/nanping_gao_jixing.webp', eliteName: '荆州劲卒', eliteTier: 3 },
    ],
    dachanghe: [
        // 郑买嗣（861–909）：天复二年（902）灭蒙氏建大长和，都羊苴咩（《新五代史·南诏蛮》《南诏野史》）
        { generalId: 'dachanghe_zheng_maisi', factionId: 'dachanghe', cityId: 'city_dali_city', generalName: '郑买嗣', portrait: '/assets/BASHU/dachanghe_zheng_maisi.webp', eliteName: '南诏中军精骑', eliteTier: 3 },
    ],
    taifa_sevilla: [
        // 阿巴德一世（约984–1042）：1023 年据塞维利亚自立，开阿巴德王朝（泰法立国之主），1042 年卒（Wikipedia「Abbad I of Seville」）。
        // 🔴 改挂开国之主、不挂末代穆耳台米德（1040–1095）：势力 1091 年已亡于穆拉比特，末代王却活到 1095，
        //    挂他会在 1091–1095 这四年把「塞维利亚泰法」在历史模式里复活，不合史。
        { generalId: 'taifa_sevilla_abbad_i', factionId: 'taifa_sevilla', cityId: 'city_seville', generalName: '阿巴德一世', portrait: '/assets/SPANISH/taifa_sevilla_abbad_i.webp', eliteName: '安达卢斯骑兵', eliteTier: 1 },
    ],
    taifa_zaragoza: [
        // 穆塔曼（约1039–1085）：图吉布王朝萨拉戈萨泰法国王（1081–1085），数学家，与阿拉贡桑乔一世对峙；1085 年卒（Wikipedia「Al-Mu'taman ibn Hud」）
        { generalId: 'taifa_zaragoza_mutaman', factionId: 'taifa_zaragoza', cityId: 'city_zaragoza', generalName: '穆塔曼', portrait: '/assets/SPANISH/taifa_zaragoza_mutaman.webp', eliteName: '柏柏尔突骑', eliteTier: 1 },
    ],
    pisha: [
        { generalId: 'yuchi_weichiyao', factionId: 'pisha', cityId: 'city_yutian2', generalName: '尉迟曜', portrait: '/assets/WESTERN/yuchi_weichiyao.webp', eliteName: '尉迟铁骑', eliteTier: 3 },
        { generalId: 'pisha_weichisheng', factionId: 'pisha', cityId: 'city_yutian2', generalName: '尉迟胜', portrait: '/assets/WESTERN/pisha_weichisheng.webp', eliteName: '毗沙劲骑', eliteTier: 4 },
    ],
    linyi: [
        { generalId: 'champa_fanwen', factionId: 'linyi', cityId: 'city_xianglin', generalName: '范文', portrait: '/assets/KHMER/champa_fanwen.webp', eliteName: '林邑重甲象兵', eliteTier: 3 },   // 🔴 [2026-12-24 晋级赛补第五将] 347年攻取日南
        { generalId: 'linyi_fanyangmai', factionId: 'linyi', cityId: 'city_xianglin', generalName: '范阳迈', portrait: '/assets/KHMER/linyi_fanyangmai.webp', eliteName: '林邑重甲象兵', eliteTier: 3 },
    ],
    wuge: [
        { generalId: 'chenla_duyebamo', factionId: 'wuge', cityId: 'city_angkor', generalName: '阇耶跋摩', portrait: '/assets/KHMER/chenla_duyebamo.webp', eliteName: '吴哥四面象军', eliteTier: 2 },
        { generalId: 'chenla_suryavarman', factionId: 'wuge', cityId: 'city_angkor', generalName: '苏耶跋摩一世', portrait: '/assets/KHMER/chenla_suryavarman.webp', eliteName: '真腊金饰象兵', eliteTier: 3 },
        { generalId: 'chenla_jayaviravarman', factionId: 'wuge', cityId: 'city_angkor', generalName: '阇耶毗罗跋摩', portrait: '/assets/KHMER/chenla_jayaviravarman.webp', eliteName: '真腊步兵', eliteTier: 4 },
        { generalId: 'chenla_udayaditya', factionId: 'wuge', cityId: 'city_angkor', generalName: '乌达雅迭耶跋摩一世', portrait: '/assets/KHMER/chenla_udayaditya.webp', eliteName: '高棉卫队', eliteTier: 4 },
    ],
    mosike_gongguo: [
        { generalId: 'bfe_chelyadnin', factionId: 'mosike_gongguo', cityId: 'city_mosike', generalName: '切利亚德宁', portrait: '/assets/SLAVIC/bfe_chelyadnin.webp', eliteName: '莫斯科贵人骑', eliteTier: 4 },
        { generalId: 'gen_dmitry_donskoy', factionId: 'mosike_gongguo', cityId: 'city_mosike', generalName: '顿斯科伊', portrait: '/assets/SLAVIC/mosike_gongguo_dunsikeyi.webp', eliteName: '莫斯科卫队', eliteTier: 1 },
        { generalId: 'gen_vasili_iii', factionId: 'mosike_gongguo', cityId: 'city_mosike', generalName: '瓦西里三世', portrait: '/assets/SLAVIC/gen_vasili_iii.webp', eliteName: '莫斯科卫队', eliteTier: 1 },
        { generalId: 'gen_vladimir_andreyevich', factionId: 'mosike_gongguo', cityId: 'city_xieerpuhuofu', generalName: '勇者弗拉基', portrait: '/assets/SLAVIC/xieerpuhuofu_gongguo_yongzhefulaji.webp', eliteName: '顿河伏击骑', eliteTier: 2 },
        { generalId: 'eluosi_diguo_gen_659', factionId: 'mosike_gongguo', cityId: 'city_mosike', generalName: '奥斯泰伊', portrait: '/assets/SLAVIC/eluosi_diguo_gen_659.webp', eliteName: '俄罗征战锐卒', eliteTier: 4 },
    ],
    pulushi: [
        { generalId: 'asikanani_gen_715', factionId: 'pulushi', cityId: 'city_magedebao', generalName: '腓特烈威廉', portrait: '/assets/GERMANIC/asikanani_gen_715.webp', eliteName: '勃兰登堡精骑', eliteTier: 1 },
    ],
    nansong: [
        { generalId: 'song_zhangjun', cityId: 'city_lueyang', factionId: 'nansong', generalName: '张浚', portrait: '/assets/CENTRAL/song_zhangjun.webp', eliteName: '川陕宣抚弩手', eliteTier: 3 },
        { generalId: 'kejia_wentianxiang', factionId: 'nansong', cityId: 'city_tingzhou', generalName: '黄凤', portrait: '/assets/CENTRAL/kejia_wentianxiang.webp', eliteName: '岭南勤王步兵', eliteTier: 4 },
        { generalId: 'chaozhou_d_mafa', factionId: 'nansong', cityId: 'city_haiyang', generalName: '马发', portrait: '/assets/CENTRAL/chaozhou_d_mafa.webp', eliteName: '岭南勤王步兵', eliteTier: 4 },
        { generalId: 'shaozhou_zhangzhensun', factionId: 'nansong', cityId: 'city_panyu', generalName: '张镇孙', portrait: '/assets/CENTRAL/shaozhou_zhangzhensun.webp', eliteName: '岭南勤王步兵', eliteTier: 4 },
        { generalId: 'xinjiang_maji', factionId: 'nansong', cityId: 'city_lingqu', generalName: '马塈', portrait: '/assets/CENTRAL/xinjiang_maji.webp', eliteName: '岭南勤王步兵', eliteTier: 4 },
    { generalId: 'song_weisheng', factionId: 'nansong', cityId: 'city_qucheng', generalName: '魏胜', portrait: '/assets/CENTRAL/song_weisheng.webp', eliteName: '忠义巡社', eliteTier: 3 },   // 🔴 [2026-11-01 空据点补将] 绍兴三十一年取海州、权知州事守之；后战死淮阳
        { generalId: 'wangyan_wangyan', factionId: 'nansong', cityId: 'city_jinzhou_shanxi', generalName: '王彦', portrait: '/assets/CENTRAL/wangyan_wangyan.webp', eliteName: '龙卫骑', eliteTier: 4 },
        { generalId: 'xiangzhou_lvwenhuan', factionId: 'nansong', cityId: 'city_xiangyang', generalName: '吕文焕', portrait: '/assets/CENTRAL/xiangzhou_lvwenhuan.webp', eliteName: '襄阳安抚守军', eliteTier: 4 },
        { generalId: 'yingzhou_d_liuqi', factionId: 'nansong', cityId: 'city_shunchang', generalName: '刘锜', portrait: '/assets/CENTRAL/yingzhou_d_liuqi.webp', eliteName: '八字军', eliteTier: 1 },
        { generalId: 'fengzhou_wujie', factionId: 'nansong', cityId: 'city_dasanguan', generalName: '吴玠', portrait: '/assets/CENTRAL/fengzhou_wujie.webp', eliteName: '秦凤神臂弓营', eliteTier: 1 },
        { generalId: 'sizhou_hanshizhong', factionId: 'nansong', cityId: 'city_huaiyin', generalName: '韩世忠', portrait: '/assets/CENTRAL/sizhou_hanshizhong.webp', eliteName: '韩家军', eliteTier: 1 },
        { generalId: 'zaoyang_d_menggong', factionId: 'nansong', cityId: 'city_zaoyang', generalName: '孟珙', portrait: '/assets/CENTRAL/zaoyang_d_menggong.webp', eliteName: '忠顺军', eliteTier: 1 },
        { generalId: 'qing_quduan', factionId: 'nansong', cityId: 'city_xingqing', generalName: '曲端', portrait: '/assets/CENTRAL/qing_quduan.webp', eliteName: '合水骑兵', eliteTier: 4 },
        { generalId: 'yanchuan_d_yuefei', factionId: 'nansong', cityId: 'city_wuchang', generalName: '岳飞', portrait: '/assets/CENTRAL/yanchuan_d_yuefei.webp' , legionName: '岳家军', eliteName: '背嵬军', eliteTier: 0 },   // 🔴 [2026-10-28 按史] 岳飞久镇鄂州（武昌）＝岳家军根基（1134 定襄阳后帅府所在）；郾城＝1140 经典战战场非驻地。军团仍三级「岳家军」（三级军团不动）
        { generalId: 'hezhou_wangjian', factionId: 'nansong', cityId: 'city_diaoyucheng', generalName: '王坚', portrait: '/assets/CENTRAL/hezhou_wangjian.webp', eliteName: '钓鱼城弩兵', eliteTier: 2 },
        { generalId: 'wanzhou_shangguankui', factionId: 'nansong', cityId: 'city_nanpu', generalName: '上官夔', portrait: '/assets/CENTRAL/wanzhou_shangguankui.webp', eliteName: '夔州万州弩手', eliteTier: 3 },
        { generalId: 'shenshi_wentianxiang', factionId: 'nansong', cityId: 'city_hangzhou', generalName: '文天祥', portrait: '/assets/CENTRAL/shenshi_wentianxiang.webp', eliteName: '庐陵勤王义军', eliteTier: 3 },
        { generalId: 'yiyang_d_mengzongzheng', factionId: 'nansong', cityId: 'city_zaoyang', generalName: '孟宗政', portrait: '/assets/CENTRAL/yiyang_d_mengzongzheng.webp', eliteName: '忠顺军', eliteTier: 1 },
        { generalId: 'luoping_zhangshijie', factionId: 'nansong', cityId: 'city_panyu', generalName: '张世杰', portrait: '/assets/CENTRAL/luoping_zhangshijie.webp', eliteName: '厓山勤王水师', eliteTier: 3 },
        { generalId: 'daozhou_yangzaixing', factionId: 'nansong', cityId: 'city_yancheng2', generalName: '杨再兴', portrait: '/assets/CENTRAL/daozhou_yangzaixing.webp', eliteName: '郾城岳家突骑', eliteTier: 2 },
        { generalId: 'wan_liuyuan', factionId: 'nansong', cityId: 'city_wancheng', generalName: '刘源', portrait: '/assets/CENTRAL/wan_liuyuan.webp', eliteName: '厢军步卒', eliteTier: 4 },
        { generalId: 'xie_xiefangde', factionId: 'nansong', cityId: 'city_yiyang', generalName: '谢枋得', portrait: '/assets/CENTRAL/xie_xiefangde.webp', eliteName: '厢军步卒', eliteTier: 4 },
        { generalId: 'dusong_zhangru', generalName: '张濡', factionId: 'nansong', cityId: 'city_dusong', portrait: '/assets/CENTRAL/song_zhangru.webp', eliteName: '独松戍卒', eliteTier: 4 },
        { generalId: 'wusheng_dongxian', generalName: '董先', factionId: 'nansong', cityId: 'city_wushengguan', portrait: '/assets/CENTRAL/song_dongxian.webp', eliteName: '义阳戍卒', eliteTier: 4 },
        { generalId: 'song_bizaiyu', factionId: 'nansong', cityId: 'city_zhongli', generalName: '毕再遇', portrait: '/assets/CENTRAL/song_bizaiyu.webp', eliteName: '敢死选锋', eliteTier: 2 },   // 南宋开禧北伐第一勇将，1206–1207 守盱眙、六合连破金军（镇守盱眙）
        { generalId: 'song_lixianzhong', factionId: 'nansong', cityId: 'city_xucheng', generalName: '李显忠', portrait: '/assets/CENTRAL/song_lixianzhong.webp', eliteName: '淮西锐军', eliteTier: 2 },   // 南宋 1163 符离之战宋军主将（统兵于此）
        { generalId: 'song_gen_34', factionId: 'nansong', cityId: 'city_huixian', generalName: '吴璘', portrait: '/assets/CENTRAL/song_gen_34.webp', eliteName: '川陕叠阵军', eliteTier: 1 },
        { generalId: 'song_gen_35', factionId: 'nansong', cityId: 'city_jiuzi', generalName: '虞允文', portrait: '/assets/CENTRAL/song_gen_35.webp', eliteName: '采石水师', eliteTier: 1 },
        { generalId: 'song_gen_610', factionId: 'nansong', cityId: 'city_xuchang', generalName: '岳云', portrait: '/assets/CENTRAL/song_gen_610.webp', eliteName: '赵宋中军丙营', eliteTier: 3 },
        { generalId: 'song_gen_611', factionId: 'nansong', cityId: 'city_gusu', generalName: '李宝', portrait: '/assets/CENTRAL/song_gen_611.webp', eliteName: '唐岛水师', eliteTier: 1 },
        { generalId: 'song_gen_626', factionId: 'nansong', cityId: 'city_huaiyin', generalName: '赵葵', portrait: '/assets/CENTRAL/song_gen_626.webp', eliteName: '赵宋征战锐卒', eliteTier: 4 },
        { generalId: 'song_gen_634', factionId: 'nansong', cityId: 'city_wuchang', generalName: '贾似道', portrait: '/assets/CENTRAL/song_gen_634.webp', eliteName: '赵宋征战锐卒', eliteTier: 4 },
        { generalId: 'tingzhou_d_chenmin', factionId: 'nansong', cityId: 'city_ruijin', generalName: '陈敏', portrait: '/assets/CENTRAL/tingzhou_d_chenmin.webp', eliteName: '厢军步卒', eliteTier: 4 },
        { generalId: 'changshaguo_xinqiji', factionId: 'nansong', cityId: 'city_changsha', generalName: '辛弃疾', portrait: '/assets/CENTRAL/changshaguo_xinqiji.webp', eliteName: '潭州飞虎亲军', eliteTier: 2 },
    ],
    putaoya_diguo: [
        { generalId: 'putaoya_meineisaisi', factionId: 'putaoya_diguo', cityId: 'city_xiuta', generalName: '梅内塞斯', portrait: '/assets/PORTUGUESE/putaoya_meineisaisi.webp', eliteName: '圣胡利安骑士', eliteTier: 3 },   // 🔴 [2026-11-01 空据点补将] 1415 首任休达守将，1419 率守军解围 ｜🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 portugal_medieval 块
        { generalId: 'gen_noli', factionId: 'putaoya_diguo', cityId: 'city_ribeira', generalName: '诺利', portrait: '/assets/PORTUGUESE/gen_noli.webp', eliteName: '里贝拉守军', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 portugal_medieval 块
        { generalId: 'putaoya_azanbuya', factionId: 'putaoya_diguo', cityId: 'city_elmina', generalName: '阿赞布雅', portrait: '/assets/PORTUGUESE/putaoya_azanbuya.webp', eliteName: '圣若热堡守军', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 portugal_medieval 块
        { generalId: 'putaoya_duarte_coelho', factionId: 'putaoya_diguo', cityId: 'city_olinda', generalName: '杜阿尔特科埃略', portrait: '/assets/PORTUGUESE/putaoya_duarte_coelho.webp', eliteName: '伯南布哥銃队', eliteTier: 4 },   // 🔴 [2026-11-05 补将] 伯南布哥世袭领主，1537 年建奥林达并镇守至卒；普将
        { factionId: 'putaoya_diguo', generalId: 'gen_cipriano_figueiredo', cityId: 'city_angra', generalName: '西普里亚诺', portrait: '/assets/PORTUGUESE/gen_cipriano_figueiredo.webp' , legionName: '帝国时代葡萄牙风琴军团', eliteName: '特塞拉剑盾兵', eliteTier: 4 },
        { generalId: 'putaoya_raposo', factionId: 'putaoya_diguo', cityId: 'city_saopaulo', generalName: '拉波索', portrait: '/assets/PORTUGUESE/putaoya_raposo.webp', eliteName: '班代兰特', eliteTier: 4 },
        { generalId: 'putaoya_suosa', factionId: 'putaoya_diguo', cityId: 'city_aomen', generalName: '索萨', portrait: '/assets/PORTUGUESE/putaoya_suosa.webp', eliteName: '澳门守备', eliteTier: 4 },   // 1554 与广东海道副使汪柏达成协议、1557 葡人入居澳门
        { generalId: 'putaoya_almeida', factionId: 'putaoya_diguo', cityId: 'city_kelunpo', generalName: '阿尔梅达', portrait: '/assets/PORTUGUESE/putaoya_almeida.webp', eliteName: '锡兰守备', eliteTier: 3 },   // 洛伦索·德·阿尔梅达 1505 登陆锡兰、建商站，1518 科伦坡要塞
        { generalId: 'mozambique_ataide', generalName: '阿泰德', cityId: 'city_mozambique', factionId: 'putaoya_diguo', eliteName: '莫桑比克卫兵', eliteTier: 4, portrait: '/assets/PORTUGUESE/putaoya_ataide.webp' },
        { generalId: 'luanda_novais', generalName: '诺瓦伊斯', cityId: 'city_luanda', factionId: 'putaoya_diguo', eliteName: '黑战铁军', eliteTier: 4, portrait: '/assets/PORTUGUESE/putaoya_nuowayisi.webp' },
        { generalId: 'puxiangyindu_albukeerke', factionId: 'putaoya_diguo', cityId: 'city_guoa', generalName: '阿尔布克尔克', portrait: '/assets/PORTUGUESE/puxiangyindu_albukeerke.webp', legionName: '帝国时代葡萄牙风琴军团', eliteName: '果阿远征方阵', eliteTier: 2 },
        { generalId: 'gen_martim_afonso', factionId: 'putaoya_diguo', cityId: 'city_saovicente', generalName: '马丁阿方索', portrait: '/assets/PORTUGUESE/tupinijin_madingafangsuo.webp', legionName: '帝国时代葡萄牙风琴军团', eliteName: '殖民远征队', eliteTier: 4 },
        { generalId: 'gen_tome_sousa', factionId: 'putaoya_diguo', cityId: 'city_salvador', generalName: '托梅', portrait: '/assets/PORTUGUESE/gen_tome_sousa.webp', eliteName: '萨尔瓦多守军', eliteTier: 4 },
    ],
    bobang: [
        { generalId: 'gaolu_wulixi', factionId: 'bobang', cityId: 'city_sitelasibao', generalName: '乌里希', portrait: '/assets/FRANKS/gaolu_wulixi.webp', eliteName: '阿尔萨斯戟卫', eliteTier: 3 },   // 🔴 [2026-11-01 补将·移将] 1870 斯特拉斯堡围城战法军守将，自 8 月守至 9 月 28 日城陷｜斯特拉斯堡＝日耳曼据点、将属法兰西→② 移回势力起源地巴黎（同文化 FRANKS） ｜🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 france_modern 块
        { generalId: 'gaolu_tuweinuo', factionId: 'bobang', cityId: 'city_bayonne', generalName: '图韦诺', portrait: '/assets/FRANKS/gaolu_tuweinuo.webp', eliteName: '要塞守军', eliteTier: 4 },   // 🔴 [2026-11-05 补将] 1814 年巴约讷要塞总督，坚守至战争结束；普将，待核实战役胜绩（法兰西势力按势力时代归城堡档） ｜🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 france_modern 块
        { generalId: 'gaolu_gen_40', factionId: 'bobang', cityId: 'city_bali', generalName: '蒂雷纳', portrait: '/assets/FRANKS/gaolu_gen_40.webp', eliteName: '法兰西胸甲骑', eliteTier: 1 },
    ],
    dabuliedian: [
        { generalId: 'gen_vernon', factionId: 'dabuliedian', cityId: 'city_ipswich', generalName: '弗农', portrait: '/assets/BRITONS/gen_vernon.webp', eliteName: '英格兰骑士', eliteTier: 3 },   // 伊普斯维奇选出的下院议员，宅邸在城外纳克顿
    ],
    xishu_meizhou: [   // 2026-12-29 主人令：本土与海外分家
        { generalId: 'xibanya_hurtado_mendoza', factionId: 'xishu_meizhou', cityId: 'city_concepcion', generalName: '赫塔多门多萨', portrait: '/assets/SPANISH/xibanya_hurtado_mendoza.webp', eliteName: '智利远征枪手', eliteTier: 3, legionName: '帝国时代西班牙征服军团' },   // 🔴 [2026-11-05 补将] 智利总督，1557 年重建康塞普西翁并败劳塔罗余部（阿劳科战争）；普将
        { generalId: 'xibanya_alvarado', factionId: 'xishu_meizhou', cityId: 'city_tenochtitlan', generalName: '阿尔瓦拉多', portrait: '/assets/SPANISH/xibanya_alvarado.webp', eliteName: '新西班牙铁骑', eliteTier: 3, legionName: '帝国时代西班牙征服军团' },   // 🔴 [2026-11-05 补将] 危地马拉总督，雷亚尔港造船备远征舰队（1540）；普将（待核实实名敌帅胜绩）
        { generalId: 'xibanya_sarmiento', factionId: 'xishu_meizhou', cityId: 'city_felipe', generalName: '萨米恩托', portrait: '/assets/SPANISH/xibanya_sarmiento.webp', eliteName: '殖民守军', eliteTier: 4, legionName: '帝国时代西班牙征服军团' },   // 🔴 [2026-11-05 补将] 1584 年率殖民者在麦哲伦海峡建菲利普王城并任总督；普将（殖民地饿毙）
        // 弗朗西斯科·埃尔南德斯·德·科尔多瓦（Francisco Hernández de Córdoba，约1475—1526）：西班牙征服者，1524年率军开拓尼加拉瓜地峡、建格拉纳达与莱昂城并驻防（按史：奥维耶多《西印第安通史》；无大战役大捷 → 普将）
        { generalId: 'xibanya_cordoba', factionId: 'xishu_meizhou', cityId: 'city_nicaragua', generalName: '科尔多瓦', portrait: '/assets/SPANISH/xibanya_cordoba.webp', eliteName: '西班牙剑卫', eliteTier: 4, legionName: '帝国时代西班牙征服军团' },
        // 胡安·胡弗雷（Juan Jufré，1516—1578）：西班牙征服者、库约省总督，1562年翻越安第斯山重建并镇守门多萨城（按史：智利与库约殖民档案；无独立野战大捷 → 普将）
        { generalId: 'xibanya_jufre', factionId: 'xishu_meizhou', cityId: 'city_mendoza', generalName: '胡弗雷', portrait: '/assets/SPANISH/xibanya_jufre.webp', eliteName: '西班牙剑卫', eliteTier: 4, legionName: '帝国时代西班牙征服军团' },
        { generalId: 'xibanya_pisaluo', factionId: 'xishu_meizhou', cityId: 'city_tumbes', generalName: '皮萨罗', portrait: '/assets/SPANISH/xibanya_pisaluo.webp' , eliteName: '秘鲁远征重骑', eliteTier: 2, legionName: '帝国时代西班牙征服军团' },
        { generalId: 'gen_valdivia', factionId: 'xishu_meizhou', cityId: 'city_valparaiso', generalName: '瓦尔迪维亚', portrait: '/assets/SPANISH/gen_valdivia.webp', eliteName: '新西班牙铁骑', eliteTier: 3, legionName: '帝国时代西班牙征服军团' },
        // 加赖（胡安·德·加赖，1528–1583，拉普拉塔副总督，1580年重建布宜诺斯艾利斯定居点）→ 布宜诺斯艾利斯（SPANISH）
        { generalId: 'xibanya_jialai', factionId: 'xishu_meizhou', cityId: 'city_buenosaires', generalName: '加赖', portrait: '/assets/SPANISH/xibanya_jialai.webp', eliteName: '西班牙剑卫', eliteTier: 4, legionName: '帝国时代西班牙征服军团' },
        { generalId: 'xibanya_orellana', factionId: 'xishu_meizhou', cityId: 'city_guayaquil', generalName: '弗朗西斯科', portrait: '/assets/SPANISH/xibanya_orellana.webp', eliteName: '亚马逊剑盾手', eliteTier: 3, legionName: '帝国时代西班牙征服军团' },
        { generalId: 'xibanya_gen_741', factionId: 'xishu_meizhou', cityId: 'city_katachena', generalName: '马尔多纳多', portrait: '/assets/SPANISH/xibanya_gen_741.webp', eliteName: '新格拉纳达军', eliteTier: 4, legionName: '帝国时代西班牙征服军团' },
        { generalId: 'xibanya_gonzalo', factionId: 'xishu_meizhou', cityId: 'city_lima', generalName: '贡萨洛', portrait: '/assets/SPANISH/xibanya_gonzalo.webp', eliteName: '新西班牙铁骑', eliteTier: 3, legionName: '帝国时代西班牙征服军团' },
        { generalId: 'gen_velazquez', factionId: 'xishu_meizhou', cityId: 'city_havana', generalName: '贝拉斯克斯', portrait: '/assets/SPANISH/taino_beilasikesi.webp' , eliteName: '西班牙剑卫', eliteTier: 4, legionName: '帝国时代西班牙征服军团' },
        { generalId: 'foluolida_meinendeshi', factionId: 'xishu_meizhou', cityId: 'city_shengaogusiding', generalName: '梅嫩德斯', portrait: '/assets/SPANISH/foluolida_meinendeshi.webp' , eliteName: '西班牙方阵', eliteTier: 2, legionName: '帝国时代西班牙征服军团' },
        { generalId: 'xiyindu_batuoluome', factionId: 'xishu_meizhou', cityId: 'city_shengduomingge', generalName: '巴托洛梅', portrait: '/assets/SPANISH/xiyindu_batuoluome.webp', eliteName: '西班牙剑卫', eliteTier: 4, legionName: '帝国时代西班牙征服军团' },
        { generalId: 'gen_cortes', factionId: 'xishu_meizhou', cityId: 'city_havana', generalName: '科尔特斯', portrait: '/assets/SPANISH/tuotuonake_keertesi.webp' , eliteName: '新西班牙剑盾', eliteTier: 2, legionName: '帝国时代西班牙征服军团' },
        { generalId: 'xingelana_dawila', factionId: 'xishu_meizhou', cityId: 'city_banama', generalName: '达维拉', portrait: '/assets/SPANISH/xingelana_dawila.webp' , eliteName: '地峡铁卫', eliteTier: 4, legionName: '帝国时代西班牙征服军团' },
        { generalId: 'jialebi_brasilesuo', factionId: 'xishu_meizhou', cityId: 'city_katachena', generalName: '布拉斯莱索', portrait: '/assets/SPANISH/jialebi_brasilesuo.webp', eliteName: '卡塔赫纳海卫', eliteTier: 2, legionName: '帝国时代西班牙征服军团' },
        { generalId: 'xingelana_beierweierde', factionId: 'xishu_meizhou', cityId: 'city_portobelo', generalName: '贝尔韦尔德', portrait: '/assets/SPANISH/xingelana_beierweierde.webp', eliteName: '金港铁卫', eliteTier: 4, legionName: '帝国时代西班牙征服军团' },
    ],
    xishu_dongyin: [   // 2026-12-29 主人令：本土与海外分家
        // 🔴 [2026-11-04 主人令「武将文化必须史定、不许从据点反抄」＋「同人一个身份」] 莱加斯皮＝米格尔·洛佩斯·德·莱加斯皮（西班牙巴斯克，1502–1572）。原在此另挂一条普将条目并被贴成 MALAY（跟着宿务的 buildingStyle 走）。宿务是马来式高脚屋／木栅堡据点，据点文化 MALAY 本身没错，不许为迁就武将改据点文化；西班牙人按史判 SPANISH，故唯一身份并入塞维利亚的 xishudongyin_lijiasipi（SPANISH／名将／西班牙方阵 T2，1565 宿务建城、1571 马尼拉建城事迹照旧）。宿务按 2026-11-02「知名据点可以无镇守将」留空，不再配将。
        { generalId: 'xishudongyin_lijiasipi', factionId: 'xishu_dongyin', cityId: 'city_cebu', generalName: '莱加斯皮', portrait: '/assets/SPANISH/xishudongyin_lijiasipi.webp', eliteName: '西班牙方阵', eliteTier: 2 },
        { generalId: 'gen_urdaneta', factionId: 'xishu_dongyin', cityId: 'city_cebu', generalName: '乌尔达内塔', portrait: '/assets/SPANISH/gen_urdaneta.webp', eliteName: '西班牙剑卫', eliteTier: 4 },
    ],
    helan_dongyin: [   // 2026-12-29 主人令：本土与海外分家
        { generalId: 'capetown_riebeeck', generalName: '里贝克', cityId: 'city_cape_town', factionId: 'helan_dongyin', eliteName: '好望堡守军', eliteTier: 4, portrait: '/assets/GERMANIC/nidelan_yangfanlibeike.webp' },
        { generalId: 'voc_coen', factionId: 'helan_dongyin', cityId: 'city_batavia', generalName: '科恩', portrait: '/assets/GERMANIC/voc_coen.webp', eliteName: '荷兰守备', eliteTier: 3 },   // 1619 年营建巴达维亚，1621 年征服班达群岛
        { generalId: 'bfe_coyett', factionId: 'helan_dongyin', cityId: 'city_tainan', generalName: '揆一', portrait: '/assets/GERMANIC/bfe_coyett.webp' , eliteName: '荷兰守备', eliteTier: 3},
        { generalId: 'voc_speult', factionId: 'helan_dongyin', cityId: 'city_ambon', generalName: '斯佩尔特', portrait: '/assets/GERMANIC/voc_speult.webp', eliteName: '荷兰守备', eliteTier: 3 },   // 安汶总督 1618–1625，1623 年安汶事件
    ],
    helan_xiyin: [   // 2026-12-29 主人令：本土与海外分家
        { generalId: 'gen_stuyvesant', factionId: 'helan_xiyin', cityId: 'city_newamsterdam', generalName: '斯泰弗森特', portrait: '/assets/GERMANIC/gen_stuyvesant.webp', eliteName: '新阿姆戍兵', eliteTier: 4 },
    ],
    yingshu_yindu: [   // 2026-12-29 主人令：本土与海外分家
        { generalId: 'yinggelan_dai', factionId: 'yingshu_yindu', cityId: 'city_madras', generalName: '弗朗西斯戴', portrait: '/assets/BRITONS/yinggelan_dai.webp', eliteName: '西帕依銃营', eliteTier: 3 },   // 弗朗西斯·戴 1639 建圣乔治堡（马德拉斯管区） ｜🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 england_modern 块
        { generalId: 'yinggelan_angjier', factionId: 'yingshu_yindu', cityId: 'city_mumbai', generalName: '昂吉尔', portrait: '/assets/BRITONS/yinggelan_angjier.webp', eliteName: '西帕依銃营', eliteTier: 3 },   // 杰拉德·昂吉尔 1668 孟买首任总督 ｜🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 england_modern 块
        { generalId: 'yinggelan_chanuoke', factionId: 'yingshu_yindu', cityId: 'city_kolkata', generalName: '查诺克', portrait: '/assets/BRITONS/yinggelan_chanuoke.webp', eliteName: '西帕依銃营', eliteTier: 3 },   // 乔布·查诺克 1690 建加尔各答（孟加拉管区） ｜🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 england_modern 块
        { generalId: 'buliedian_gen_731', factionId: 'yingshu_yindu', cityId: 'city_firozpur', generalName: '休高夫', portrait: '/assets/BRITONS/buliedian_gen_731.webp', eliteName: '高地红衫军', eliteTier: 1 },
    ],
    yingshu_meizhou: [   // 2026-12-29 主人令：本土与海外分家
        { generalId: 'yinggelan_somers', factionId: 'yingshu_meizhou', cityId: 'city_bermuda', generalName: '萨默斯', portrait: '/assets/BRITONS/yinggelan_samosi.webp', eliteName: '边区戍兵', eliteTier: 4 },
        { generalId: 'yinggelan_henlimogen', factionId: 'yingshu_meizhou', cityId: 'city_portroyal', generalName: '亨利摩根', portrait: '/assets/BRITONS/yinggelan_henlimogen.webp', eliteName: '牙买加私掠', eliteTier: 2 },
        { generalId: 'yinggelan_yuehansimisi', factionId: 'yingshu_meizhou', cityId: 'city_jamestown', generalName: '约翰史密斯', portrait: '/assets/BRITONS/yinggelan_yuehansimisi.webp', eliteName: '边区戍兵', eliteTier: 4 },
    ],
    fashu_meizhou: [   // 2026-12-29 主人令：本土与海外分家
        { generalId: 'gen_champlain', factionId: 'fashu_meizhou', cityId: 'city_quebec', generalName: '尚普兰', portrait: '/assets/FRANKS/gen_champlain.webp', eliteName: '圣劳伦火枪卫', eliteTier: 4 },
        { generalId: 'gaolu_dipaerkai', factionId: 'fashu_meizhou', cityId: 'city_martinique', generalName: '迪帕尔凯', portrait: '/assets/FRANKS/gaolu_dipaerkai.webp', eliteName: '法兰西守备', eliteTier: 4 },   // 1635 设防马提尼克、首任总督（1606–1658） ｜🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 france_modern 块
    ],
    faguo_dongyin: [   // 2026-12-29 主人令：本土与海外分家
        { generalId: 'gaolu_labuerdonei', factionId: 'faguo_dongyin', cityId: 'city_mauritius', generalName: '拉布尔多内', portrait: '/assets/FRANKS/gaolu_labuerdonei.webp', eliteName: '毛里求斯舰队', eliteTier: 3 },   // 1735–1746 法兰西岛（毛里求斯）总督，1746 年自毛里求斯率舰队出征马德拉斯（按出发点挂毛里求斯，禁挂攻占敌城马德拉斯）
    ],
    ruidian_diguo: [
        { generalId: 'ruidian_gustav', factionId: 'ruidian_diguo', cityId: 'city_sidedegelmo', generalName: '古斯塔夫二世', portrait: '/assets/VIKINGS/ruidian_gustav.webp', eliteName: '哈卡佩里塔', eliteTier: 1 },
    { generalId: 'ruidian_si_mona', factionId: 'ruidian_diguo', cityId: 'city_gothenburg', generalName: '默纳', portrait: '/assets/VIKINGS/ruidian_si_mona.webp', eliteName: '哥德堡卫队', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 1717 哥德堡—布胡斯郡总督，统城防
    { generalId: 'ruidian_si_lili', factionId: 'ruidian_diguo', cityId: 'city_gothenburg', generalName: '利利', portrait: '/assets/VIKINGS/ruidian_si_lili.webp', eliteName: '艾尔夫堡长枪', eliteTier: 3 },   // 🔴 [2026-11-01 空据点补将] 1719 率 360 人守新艾尔夫堡
        { generalId: 'gen_charles_xii', factionId: 'ruidian_diguo', cityId: 'city_sidedegelmo', generalName: '查理十二', portrait: '/assets/VIKINGS/gen_charles_xii.webp', eliteName: '卡罗琳蓝旅', eliteTier: 1 },
        { generalId: 'ruidian_si_gen_716', factionId: 'ruidian_diguo', cityId: 'city_shiqieqing', generalName: '沃尔德马弗兰格尔', portrait: '/assets/VIKINGS/ruidian_si_gen_716.webp', eliteName: '瑞典征战锐卒', eliteTier: 4 },
    ],
    sakexun: [
        { generalId: 'wende_hengist', factionId: 'sakexun', cityId: 'city_jelling', generalName: '亨吉斯特', portrait: '/assets/SAXONS/wende_hengist.webp', eliteName: '撒克逊战团', eliteTier: 4 },
    ],
    jifu_luosi: [
    { generalId: 'luosi_siweinieerde', factionId: 'jifu_luosi', cityId: 'city_jifu', generalName: '斯维涅尔德', portrait: '/assets/VARANGIANS/luosi_siweinieerde.webp', eliteName: '德鲁日纳', eliteTier: 3 },   // 🔴 [2026-11-01 空据点补将] 971 多罗斯托隆守将（《列奥执事官史》）｜🔴 [2026-11-07 修错 id] 据点原写 city_kiev，城库里基辅的 id 是 city_jifu（基辅罗斯都城），查无此城→他在游戏里出不了场；改回 city_jifu
        { generalId: 'luosi_svyatopolk', factionId: 'jifu_luosi', cityId: 'city_jifu', generalName: '斯维亚托波尔克', portrait: '/assets/VARANGIANS/luosi_svyatopolk.webp', eliteName: '罗斯扈从', eliteTier: 4 },   // 🔴 [2026-10-25 按史] 经典战敌将；基辅大公约980-1019，1019 阿尔塔河败死；据点基辅（SLAVIC）；用势力精锐瓦兰吉卫队
        { generalId: 'gen_yaroslav', factionId: 'jifu_luosi', cityId: 'city_jifu', generalName: '雅罗斯拉夫', portrait: '/assets/VARANGIANS/luosi_yaluosilafu.webp', eliteName: '诺夫瓦良格卫', eliteTier: 2 },
        { generalId: 'xiadunhe_sviatoslav', factionId: 'jifu_luosi', cityId: 'city_jifu', generalName: '斯维亚托斯拉夫', portrait: '/assets/VARANGIANS/xiadunhe_siweiyatuosilafu.webp', eliteName: '基辅远征亲卫', eliteTier: 2 },
        { generalId: 'gen_rurik', factionId: 'jifu_luosi', cityId: 'city_ladoga', generalName: '留里克', portrait: '/assets/VARANGIANS/gen_rurik.webp', eliteName: '瓦良格长斧卫', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 rus_khaganate 块
        { generalId: 'gen_sineus', factionId: 'jifu_luosi', cityId: 'city_baihu', generalName: '西涅乌斯', portrait: '/assets/VARANGIANS/gen_sineus.webp', eliteName: '瓦良格长斧卫', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 rus_khaganate 块
    ],
    danren: [
        { generalId: 'danmai_guthrum', factionId: 'danren', eliteName: '东盎锐军', eliteTier: 3, cityId: 'city_norwich', generalName: '古思伦', portrait: '/assets/DANES/danmai_guthrum.webp' }, // 统治东盎格利亚的丹麦军本部
        { generalId: 'danmai_harald', factionId: 'danren', cityId: 'city_jelling', generalName: '蓝牙哈拉尔', portrait: '/assets/DANES/danmai_harald.webp', eliteName: '耶灵亲兵', eliteTier: 4 },
        { generalId: 'danmai_godfred', factionId: 'danren', cityId: 'city_hedeby', generalName: '戈德弗雷德', portrait: '/assets/DANES/danmai_godfred.webp', eliteName: '海瑟比卫队', eliteTier: 4 },
        { generalId: 'danmai_gen_531', factionId: 'danren', cityId: 'city_hedeby', generalName: '伊瓦尔', portrait: '/assets/DANES/danmai_gen_531.webp', eliteName: '维京异教军', eliteTier: 1 },
        { generalId: 'danmai_gen_534', factionId: 'danren', cityId: 'city_oxford', generalName: '巴格塞格', portrait: '/assets/DANES/danmai_gen_534.webp', eliteName: '丹麦征战锐卒', eliteTier: 4 },
        { generalId: 'danmai_gen_536', factionId: 'danren', cityId: 'city_bruges', generalName: '加拉蒙', portrait: '/assets/DANES/danmai_gen_536.webp', eliteName: '丹麦征战锐卒', eliteTier: 4 },
        { generalId: 'danmai_ragnar', factionId: 'danren', cityId: 'city_hedeby', generalName: '拉格纳', portrait: '/assets/DANES/danmai_ragnar.webp', eliteName: '丹麦征战锐卒', eliteTier: 4 },   // 🔴 [2026-12-27 主人令「没有添加的武将，请添加」] 原版单章剧本主角；845年围巴黎，事迹多出自传说
    ],
    danmai_nuowei: [
        { generalId: 'danmai_christian_iv', factionId: 'danmai_nuowei', cityId: 'city_gebenhagen', generalName: '克里斯蒂安四世', portrait: '/assets/DANES/danmai_christian_iv.webp', eliteName: '丹麦长枪兵', eliteTier: 4 },
    ],
    kartli_kakheti: [
        { generalId: 'gelujiya_erekle_ii', factionId: 'kartli_kakheti', cityId: 'city_dibilisi', generalName: '埃雷克莱二世', portrait: '/assets/GEORGIANS/gelujiya_erekle_ii.webp', eliteName: '高加索卫队', eliteTier: 2 },
    ],
    bolan_gongguo: [
        { generalId: 'gen_boleslaw_brave', factionId: 'bolan_gongguo', cityId: 'city_poznan', generalName: '勇者波列', portrait: '/assets/POLES/gen_boleslaw_brave.webp', eliteName: '皮亚斯特铁骑', eliteTier: 2 },
    ],
    bolan_litaowan: [
    { generalId: 'bolan_laishenqinsiji', factionId: 'bolan_litaowan', cityId: 'city_gdansk', generalName: '莱什琴斯基', portrait: '/assets/POLES/bolan_laishenqinsiji.webp', eliteName: '格但斯克弩兵', eliteTier: 4 },   // 🔴 [2026-11-01 空据点补将] 1734 居但斯克主持城防
        { generalId: 'bolan_suobiesiji', factionId: 'bolan_litaowan', cityId: 'city_huasha', generalName: '索别斯基', portrait: '/assets/POLES/bolan_suobiesiji.webp', eliteName: '翼骑兵', eliteTier: 1 },
        { generalId: 'bfe_potocki', factionId: 'bolan_litaowan', cityId: 'city_kelakefu', generalName: '波托茨基', portrait: '/assets/POLES/bfe_potocki.webp', eliteName: '波兰翼骑', eliteTier: 4 },
        { generalId: 'bolan_gen_135', factionId: 'bolan_litaowan', cityId: 'city_liweifu', generalName: '尼古拉波托茨基', portrait: '/assets/POLES/bolan_gen_135.webp', eliteName: '波兰征战锐卒', eliteTier: 4 },
        { generalId: 'bolan_gen_136', factionId: 'bolan_litaowan', cityId: 'city_liweifu', generalName: '卡利诺夫斯基', portrait: '/assets/POLES/bolan_gen_136.webp', eliteName: '波兰征战锐卒', eliteTier: 4 },
        { generalId: 'bolan_gen_138', factionId: 'bolan_litaowan', cityId: 'city_huasha', generalName: '扬二世卡齐米日', portrait: '/assets/POLES/bolan_gen_138.webp', eliteName: '波兰贵族骑兵', eliteTier: 2 },
        { generalId: 'bolan_gen_724', factionId: 'bolan_litaowan', cityId: 'city_liweifu', generalName: '费利克斯波托茨基', portrait: '/assets/POLES/bolan_gen_724.webp', eliteName: '波兰中军精骑', eliteTier: 3 },
    ],
    mazhaer_buluo: [
        { generalId: 'shaiyue_aerpade', factionId: 'mazhaer_buluo', cityId: 'city_eger', generalName: '阿尔帕德', portrait: '/assets/MAGYAR/shaiyue_aerpade.webp', eliteName: '马扎尔游骑', eliteTier: 3 },
        { generalId: 'bfe_bulcsu', factionId: 'mazhaer_buluo', cityId: 'city_budapeisi', generalName: '布尔丘', portrait: '/assets/MAGYAR/bfe_bulcsu.webp', eliteName: '马扎尔骑射', eliteTier: 3 },
    ],
    malta_qishi: [
        { generalId: 'maerta_qishi_walaite', factionId: 'malta_qishi', cityId: 'city_malta', generalName: '瓦莱特', portrait: '/assets/LATIN/maerta_qishi_walaite.webp', eliteName: '医院骑士', eliteTier: 1 },
    ],
    kasidiliya_boguo: [
        { generalId: 'gen_fernan_gonzalez', factionId: 'kasidiliya_boguo', cityId: 'city_burgos', generalName: '费尔南冈萨雷斯', portrait: '/assets/SPANISH/gen_fernan_gonzalez.webp', eliteName: '伯国骑士', eliteTier: 4 },   // 🔴 [2026-11-05 补将] 卡斯蒂利亚伯爵，以布尔戈斯为都，统一伯国并摆脱莱昂（10 世纪）；普将，待核实实名敌帅胜绩 ｜🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 castile_county 块
    ],
    wagadu: [
        { generalId: 'bfe_dinga_cisse', factionId: 'wagadu', cityId: 'city_kumubi', generalName: '丁加西塞', portrait: '/assets/AFRICA/bfe_dinga_cisse.webp', eliteName: '瓦加杜矛兵', eliteTier: 4 },
    ],
    yarlung: [
        { generalId: 'faqiang_niechizanpu', factionId: 'yarlung', cityId: 'city_pibo', generalName: '聂赤', portrait: '/assets/TIBET/faqiang_niechizanpu.webp', eliteName: '吐蕃骑兵', eliteTier: 4 },
        { generalId: 'spurgyal_dariniansai', factionId: 'yarlung', cityId: 'city_pibo', generalName: '达日年塞', portrait: '/assets/TIBET/spurgyal_dariniansai.webp', eliteName: '吐蕃骑兵', eliteTier: 4 },
        { generalId: 'khyungpo_qiongbobangse', factionId: 'yarlung', cityId: 'city_qiongbu', generalName: '琼波邦色', portrait: '/assets/TIBET/khyungpo_qiongbobangse.webp', eliteName: '琼波骑兵', eliteTier: 4 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 khyungpo 块
    ],
    menggu_wushi: [
        { generalId: 'bulat_beiduanchaer', factionId: 'menggu_wushi', cityId: 'city_sangguer', generalName: '孛端察儿', portrait: '/assets/MONGOL/bulat_beiduanchaer.webp', eliteName: '乞颜部游牧骑', eliteTier: 4  },   // 按史：孛端察儿为成吉思汗十世祖（约 10 世纪），怯薛 1204 年才建 ｜🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 mongol_ancient 块
    ],
    saxony_electorate: [
        { generalId: 'wende_johnfriedrich', factionId: 'saxony_electorate', cityId: 'city_magedebao', generalName: '约翰腓特烈', portrait: '/assets/SAXONS/wende_johnfriedrich.webp', eliteName: '萨克森卫队', eliteTier: 4 },
    ],
    litaowan_buzu: [
        { generalId: 'bfe_netimeras', factionId: 'litaowan_buzu', cityId: 'city_weierniwusi', generalName: '内蒂梅尔', portrait: '/assets/LITHUANIANS/bfe_netimeras.webp', eliteName: '波罗的战斧卫', eliteTier: 4 },
    ],
    peiteng_yicha: [
        { generalId: 'yicha_canek', factionId: 'peiteng_yicha', cityId: 'city_tikal', generalName: '卡内克', portrait: '/assets/MAYANS/yicha_canek.webp', eliteName: '伊察弓手', eliteTier: 4 },
    ],
    tikal: [
        { generalId: 'maya_chak_tok_ichaak', factionId: 'tikal', cityId: 'city_tikal', generalName: '查克托克伊查克', portrait: '/assets/MAYANS/maya_chak_tok_ichaak.webp', eliteName: '蒂卡尔黑曜卫士', eliteTier: 4 },
        { generalId: 'gen_jasawchan', factionId: 'tikal', cityId: 'city_tikal', generalName: '亚斯纳昌', portrait: '/assets/MAYANS/gen_jasawchan.webp', eliteName: '玛雅战士', eliteTier: 3 },
    ],
    gente: [
        { generalId: 'didi_ryhove', factionId: 'gente', cityId: 'city_bruges', generalName: '里霍夫', portrait: '/assets/BURGUNDIANS/didi_ryhove.webp', eliteName: '根特民军', eliteTier: 4 },   // [2026-12-26 主人令补将] 弗朗索瓦·范·里霍夫（1531–1585）：1577 年夺权建根特共和国，1578 年挫败西班牙人偷袭布鲁日；立绘待主人画
    ],
    zhanmusi_dang: [
        { generalId: 'scotland_johngraham', factionId: 'zhanmusi_dang', cityId: 'city_yinfeineisi', generalName: '格雷厄姆', portrait: '/assets/CELTS/scotland_johngraham.webp', eliteName: '高地战团', eliteTier: 2 },   // 🔴 [2026-11-11 主人令「同族同祖就合并」GG第五轮] 原 scotland_stuart 块
    ],
    boximiya_banglian: [
        { generalId: 'bfe_mansfeld', factionId: 'boximiya_banglian', cityId: 'city_bulage', generalName: '曼斯菲尔德', portrait: '/assets/BOHEMIANS/bfe_mansfeld.webp', eliteName: '布拉格火枪团', eliteTier: 4 },
    ],
    dong_xiongyali: [
        { generalId: 'mazhaer_balint_torok', factionId: 'dong_xiongyali', cityId: 'city_saigede', generalName: '特勒克', portrait: '/assets/MAGYAR/mazhaer_balint_torok.webp', eliteName: '蒂萨河轻骑', eliteTier: 3 },
    ],
    luomaniya: [
        { generalId: 'jiaohuangguo_cesare', factionId: 'luomaniya', cityId: 'city_luoma', generalName: '切萨雷', portrait: '/assets/ROMA/jiaohuangguo_cesare.webp', eliteName: '教廷卫戍兵', eliteTier: 3 },   // 🔴 [2026-12-24 晋级赛补第五将] 教廷军统帅，连下罗马涅诸城
    ],
    laqiweiwu: [
        // 立陶宛大统领；1649 年洛耶夫败哥萨克，1655 年订凯代尼艾之约（Wikipedia「Janusz Radziwiłł」）。立绘待主人画，未画前程序按同文化立绘代用
        { generalId: 'laqiweiwu_yanushi', factionId: 'laqiweiwu', cityId: 'city_kawunas', generalName: '雅努什拉齐维乌', portrait: '/assets/LITHUANIANS/laqiweiwu_yanushi.webp', eliteName: '大公国骠骑', eliteTier: 4 },
    ],
    zhi_shi: [
        { generalId: 'jin_zhiyao', factionId: 'zhi_shi', cityId: 'city_yuxian_sx', generalName: '知瑶', portrait: '/assets/WEI/jin_zhiyao.webp', eliteName: '晋国甲士', eliteTier: 4 },
    ],
    sibolaituo: [
        // 斯波莱托公爵；889 年特雷比亚河胜贝伦加尔，891 年加冕为帝（Wikipedia「Guy III of Spoleto」）。立绘待主人画，未画前程序按同文化立绘代用
        { generalId: 'sibolaituo_guido', factionId: 'sibolaituo', cityId: 'city_perusia', generalName: '圭多三世', portrait: '/assets/ROMA/sibolaituo_guido.webp', eliteName: '翁布里亚枪骑', eliteTier: 4 },
    ],
};

// 事件补录只追加，不改手工武将。缺势力的档案只供按 ID 查询，不进入城市抽将。
for (const entry of eventGenerals) {
    const { generalId, generalName, cityId, factionId } = entry;
    const table = FACTION_GENERALS as Record<string, FactionGeneralEntry>;
    const key = factionId ?? '';
    const block = table[key];
    const portrait = entry.battlefield ? getBattlefieldCharacter(generalId)?.portrait ?? '' : entry.portrait ?? '';
    const general: FactionGeneral = { generalId, generalName, cityId, factionId, portrait, eliteName: entry.eliteName, eliteTier: entry.eliteTier ?? 4 };
    table[key] = [...(block ? (Array.isArray(block) ? block : [block]) : []), general];
}


/** 🔴 [2026-09-12 主人「**一势力一将，这个规则取消**」]

 *  势力可以挂**多个将**：本表现在允许值是「单个将」或「将的数组」两种写法（老数据一字不用改）。

 *  · 取「该势力的守将」= 优先取当前在场（登场～退场）的将，无在场或乱斗则取数组**第一个**（`getFactionGeneral`）；

 *  · 取全部 = `getFactionGenerals`；

 *  · `generalId → 档案` 的反查（F2 立绘 / 名牌）照样一份索引里全找得到。

 */

export type FactionGeneralEntry = FactionGeneral | readonly FactionGeneral[];

/** 把某势力的条目归一成数组（单值也变成长度 1 的数组） */

/**

 * 取某势力的全部武将（已解析阶段姓名与立绘路径，且名将排在普将之前，保持各自内部先后次序）。

 * 🔴 [2026-10-19 主人定：「一个据点，一个势力，可以多个武将，一个武将一支精锐」]

 */

// 🔴 [2026-10-23 主人令] 「某势力有哪些武将」按**武将自己的 factionId** 算（没写 factionId 的算他名单所在势力）；
//    名将优先、同一 generalId 只算一次。归并后并进唐名单的刘知远算后汉的将，新建后汉也能查到自己的将。
let _factionGeneralIndex: Map<string, CityGeneralRef[]> | null = null;

function buildFactionGeneralIndex(): Map<string, CityGeneralRef[]> {
    const map = new Map<string, CityGeneralRef[]>();
    for (const [blockFactionId, entry] of Object.entries(FACTION_GENERALS as Record<string, FactionGeneralEntry>)) {
        const list: FactionGeneral[] = Array.isArray(entry) ? [...entry] : [entry as FactionGeneral];
        for (const general of list) {
            const fid = general.factionId ?? blockFactionId;
            const arr = map.get(fid) ?? [];
            if (!arr.some((r) => r.general.generalId === general.generalId)) arr.push({ general, blockFactionId });
            map.set(fid, arr);
        }
    }
    return map;
}

function resolveGeneralRefs(refs: CityGeneralRef[]): FactionGeneral[] {
    const resolved = refs.map((r, idx) => {
        const g = r.general;
        const portrait = _generalPortraitOverrides[g.generalId] ?? g.portrait;
        const isFamous = getGeneralProfile(g.generalId)?.tier === 'famous';
        return {
            item: {
                ...g,
                factionId: g.factionId ?? r.blockFactionId,
                generalName: stageGeneralName(g.generalId, g.generalName, g.factionId ?? r.blockFactionId, g.cityId, g.legionName),
                portrait: resolveGeneralPortraitPath(portrait, { factionId: r.blockFactionId, generalId: g.generalId, cityId: g.cityId }) },
            isFamous,
            idx };
    });
    resolved.sort((a, b) => (a.isFamous !== b.isFamous ? (a.isFamous ? -1 : 1) : a.idx - b.idx));
    return resolved.map((r) => r.item);
}

/** 该势力的全部武将（按武将自己的 factionId；同一 generalId 只算一次）。归并后势力与名单块不必一一对应。 */
export function getFactionGenerals(factionId: string): FactionGeneral[] {
    if (!factionId) return [];
    if (!_factionGeneralIndex) _factionGeneralIndex = buildFactionGeneralIndex();
    return (_factionGeneralIndex.get(factionId) ?? []).map((r) => ({ ...r.general, factionId: r.general.factionId ?? r.blockFactionId }));
}

/** 该势力的全部武将（已解析阶段姓名/立绘，名将排前） */
export function getFactionGeneralsResolved(factionId: string): FactionGeneral[] {
    if (!factionId) return [];
    if (!_factionGeneralIndex) _factionGeneralIndex = buildFactionGeneralIndex();
    return resolveGeneralRefs(_factionGeneralIndex.get(factionId) ?? []);
}

/** 取某势力的开局名将（多个将时优先取当前在场且未被 excludeGeneralIds 占用的名将，否则取在场首将或数组第一个）；未配置返回 null */

export function getFactionGeneral(

    factionId: string,

    excludeGeneralIds?: ReadonlySet<string>,

): FactionGeneral | null {

    const resolved = getFactionGeneralsResolved(factionId);

    if (!resolved.length) return null;

    if (excludeGeneralIds && excludeGeneralIds.size > 0) {

        const availableOnStage = resolved.find(

            (g) => isGeneralOnStage(g.generalId) && !excludeGeneralIds.has(g.generalId),

        );

        if (availableOnStage) return availableOnStage;

    }

    return resolved.find((g) => isGeneralOnStage(g.generalId)) ?? resolved[0] ?? null;

}

const _STAGE_AGE_ORDER = ['antiquity', 'feudal', 'castle', 'imperial'] as const;
let _cityBuildingStyleIndex: Map<string, string> | null = null;
function getCityBuildingStyleForStage(cityId?: string | null): string | null {
    if (!cityId) return null;
    try {
        const rt = typeof window !== 'undefined' ? (window as any).game?.cityManager?.getCity?.(cityId) : null;
        if (rt?.buildingStyle) return String(rt.buildingStyle);
    } catch {
        // ignore
    }
    if (!_cityBuildingStyleIndex) {
        _cityBuildingStyleIndex = new Map();
        for (const c of CITIES_V2) {
            if (c.buildingStyle) _cityBuildingStyleIndex.set(c.id, String(c.buildingStyle));
        }
    }
    return _cityBuildingStyleIndex.get(cityId) ?? null;
}

function resolveStageEraLegionByStyle(year: number, buildingStyle: string | null): string | null {
    if (!buildingStyle) return null;
    const targetAge = year < 476 ? 'antiquity' : year < 1050 ? 'feudal' : year < 1500 ? 'castle' : 'imperial';
    const candidates = LEVEL_2_CIV_62_LEGIONS.filter((l) => String(l.buildingStyle) === buildingStyle);
    if (candidates.length === 0) return null;
    const exact = candidates.find((l) => l.age === targetAge);
    if (exact) return exact.name;
    const targetIdx = _STAGE_AGE_ORDER.indexOf(targetAge);
    let best = candidates[0];
    let bestDist = Math.abs(_STAGE_AGE_ORDER.indexOf(best.age) - targetIdx);
    for (let i = 1; i < candidates.length; i++) {
        const d = Math.abs(_STAGE_AGE_ORDER.indexOf(candidates[i].age) - targetIdx);
        if (d < bestDist) {
            best = candidates[i];
            bestDist = d;
        }
    }
    return best.name;
}

/**
 * 🔴 [2026-11-10 主人令「据点武将未登场或已退场时：守将名显示为，军团名字+『将军』，例如，封建时代法兰克军团，显示为法兰克将军，城堡时代中华军团，显示为中华将军。」]
 * 把军团名（如「封建时代法兰克军团」「城堡时代中华军团」）去掉四时代前缀与「军团」后缀，拼上「将军」。
 */
export function formatLegionGeneralName(legionName: string | null | undefined): string {
    if (!legionName) return '将军';
    const core = legionName
        .trim()
        .replace(/^(?:古典时代|封建时代|城堡时代|帝国时代)/, '')
        .replace(/军团$/, '')
        .trim();
    return core ? `${core}将军` : '将军';
}

/**
 * 🔴 [2026-11-11 主人令「精锐也得统一下，也按军团的名字吧」→ 同日改定「荆楚军改为荆楚驻军」]
 * 据点武将未登场/已退场（守城无在场武将）时，精锐栏显示「军团名去时代前缀与『军团』后缀 ＋『驻军』」：
 * 「古典时代荆楚军团」→「荆楚驻军」。取代 2026-10-21「XX据点驻军」（按据点名）口径。
 */
export function formatLegionEliteName(legionName: string | null | undefined): string {
    const general = formatLegionGeneralName(legionName);
    const core = general.replace(/将军$/, '');
    return core ? `${core}驻军` : '驻军';
}

const _FACTION_NAME_BY_ID = new Map(FACTIONS.map((f) => [f.id, f.name]));

function stageGeneralName(
    generalId: string,
    name: string,
    factionId?: string | null,
    _cityId?: string | null,
    _fallbackLegionName?: string | null,
): string {
    if (isGeneralOnStage(generalId)) return name;
    const fid = factionId ? (generalFactionInYear(generalId, factionId) ?? factionId) : null;
    const factionName = fid ? _FACTION_NAME_BY_ID.get(fid) : null;
    return factionName ? namelessGeneralName(factionName) : '武将';
}

/** 武将所属军团名：武将自己写了就用它，否则用势力表挂的军团。🔴 [2026-10-19 主人令「一个武将要有一个对应的军团」] */

export function getGeneralOwnLegionName(generalId: string | null | undefined): string | null {

    if (!generalId) return null;

    for (const entry of Object.values(FACTION_GENERALS as Record<string, FactionGeneralEntry>)) {

        const list = Array.isArray(entry) ? entry : [entry as FactionGeneral];

        const hit = list.find((g) => g.generalId === generalId);

        if (hit) return hit.legionName ?? null;

    }

    return null;

}

/** 按 generalId 查势力表条目（F2 绑立绘 / 名牌显示） */

const _generalPortraitOverrides: Record<string, string> = {
    wuhuan_rongzhugui: '/assets/XIANBEI/wuhuan_rongzhugui.webp',
    wuhuan_wuzhiju: '/assets/XIANBEI/wuhuan_wuzhiju.webp',
};

/** F2 绑定后热更新（写盘完成前即时生效；HMR 后以 FactionGenerals.ts 为准） */

export function setGeneralPortraitOverride(generalId: string, portraitPath: string): void {

    _generalPortraitOverrides[generalId] = portraitPath;
    if (portraitPath) {
        registerPortraitPathRuntime(portraitPath, generalId);
    }

}

/**

 * `generalId → { factionId, 档案 }` 反向索引（惰性建一次）。

 *

 * 🔴 [2026-09-05 修「玩家移动时战略画面卡」] 改前这个函数是

 * `for (const [factionId, general] of Object.entries(FACTION_GENERALS))` ——

 * **每次调用都把 800+ 条的对象摊成一个全新数组再线性扫**。

 * 而它在 `GlobalUnitRenderer.renderInfo` 里是**每帧每个单位**调一次（画军团名牌要查将领名），

 * 一屏二十支军团就是每秒上千次 × 800 次遍历 + 上千个临时数组，CPU Profile 实测占 2.3%，

 * 且制造的垃圾直接推高 GC 频率。

 * 语义保持不变：同一 generalId 挂在多个势力下时仍取**第一个**（与原 for 循环一致）。

 */

let _generalIdIndex: Map<string, { factionId: string; general: FactionGeneral }> | null = null;

function getGeneralIdIndex(): Map<string, { factionId: string; general: FactionGeneral }> {

    if (_generalIdIndex) return _generalIdIndex;

    const index = new Map<string, { factionId: string; general: FactionGeneral }>();

    for (const [factionId, entry] of Object.entries(FACTION_GENERALS)) {

        // 🔴 [2026-09-12 一势力一将取消] 条目可能是数组 → 逐个登记；同一 generalId 仍取**第一个**（语义不变）

        const list = Array.isArray(entry) ? entry : [entry as FactionGeneral];

        for (const general of list) {

            // 🔴 [2026-10-25] 条目自写的 factionId 优先于所在名单块的键（原实现只记块键，阿布·哈桑被答成「伊德里斯」）
            if (!index.has(general.generalId)) index.set(general.generalId, { factionId: general.factionId ?? factionId, general });

        }

    }

    _generalIdIndex = index;

    return index;

}

/** 按 generalId 查武将原始条目与所属势力（供「一个武将一支精锐」查询武将专属精锐配置） */

export function getRawGeneralByGeneralId(

    generalId: string | null | undefined,

): { factionId: string; general: FactionGeneral } | null {

    if (!generalId) return null;

    return getGeneralIdIndex().get(generalId) ?? null;

}

// ─────────────────────────────────────────────────────────────────────────────
// 🔴 [2026-10-23 主人改机制] 武将按 `cityId` 挂据点：cityId → 武将列表 索引。
//    据点出将一律按 cityId 筛，不再按「据点的势力」取整份名单（一个势力多据点不再互相串名单）。
//    归并势力时只改 factionId，cityId 不动。
// ─────────────────────────────────────────────────────────────────────────────
interface CityGeneralRef {
    general: FactionGeneral;
    blockFactionId: string;
}

let _cityGeneralIndex: Map<string, CityGeneralRef[]> | null = null;

function buildCityGeneralIndex(): Map<string, CityGeneralRef[]> {
    const map = new Map<string, CityGeneralRef[]>();
    for (const [blockFactionId, entry] of Object.entries(FACTION_GENERALS as Record<string, FactionGeneralEntry>)) {
        const list: FactionGeneral[] = Array.isArray(entry) ? [...entry] : [entry as FactionGeneral];
        for (const general of list) {
            const cityId = general.cityId;
            if (!cityId || !blockFactionId) continue;
            const arr = map.get(cityId) ?? [];
            arr.push({ general, blockFactionId });
            map.set(cityId, arr);
        }
    }
    return map;
}

/**
 * 🔴 [2026-12-28 主人令「一个势力会被安排到一个据点……此局以及所有武将就和它绑定」] 乱斗整局绑定：
 *   每家势力和全部武将绑定一座据点；归本家时可出征也可守城，被别家占领后只替占领方守城（getCityGuards 才查得到），不能出征，除非在此复国。
 *   名单由 meleeRandomOwners 注入；不在乱斗时为 null，照旧按武将自己的 cityId 筛。
 */
let _meleeCityGeneralsProvider: ((cityId: string) => readonly string[]) | null = null;
let _meleeStationProvider: ((generalId: string) => string | null) | null = null;
let _meleeGuardsProvider: ((cityId: string) => readonly string[]) | null = null;
export function setMeleeCityGeneralsProvider(
    fn: ((cityId: string) => readonly string[]) | null,
    stationOf: ((generalId: string) => string | null) | null,
    guardsOf: ((cityId: string) => readonly string[]) | null,
): void {
    _meleeGuardsProvider = guardsOf;
    _meleeCityGeneralsProvider = fn;
    _meleeStationProvider = stationOf;
}

/** 武将是不是跟着势力走（乱斗开着） */
export function isMeleeStationing(): boolean {
    return !!_meleeCityGeneralsProvider && getGameMode() === 'melee';
}

/** 武将驻在哪座据点：乱斗看现在的驻地，其余模式看他自己挂的据点 */
export function getGeneralStationCityId(generalId: string): string | null {
    if (isMeleeStationing()) return _meleeStationProvider?.(generalId) ?? null;
    return getRawGeneralByGeneralId(generalId)?.general.cityId ?? null;
}

/** 这座据点现在驻着哪些武将；乱斗里默认只算能领兵的，guards＝连只守城的降将也算 */
function cityGeneralRefs(cityId: string, guards = false): CityGeneralRef[] {
    const melee = getGameMode() === 'melee' ? (guards ? _meleeGuardsProvider : _meleeCityGeneralsProvider) : null;
    if (melee) {
        const refs: CityGeneralRef[] = [];
        for (const id of melee(cityId)) {
            const r = getRawGeneralByGeneralId(id);
            if (r) refs.push({ general: r.general, blockFactionId: r.factionId });
        }
        return refs;
    }
    if (!_cityGeneralIndex) _cityGeneralIndex = buildCityGeneralIndex();
    return _cityGeneralIndex.get(cityId) ?? [];
}

/**
 * 据点默认归属势力（由挂在该据点的当家武将自动决定，不再依赖 cities_v2 手写 factionId）：
 *   · 有武将的据点：取第一位名将（无名将则取第一位武将）所属的政权 `factionId`；
 *   · 无武将的据点：一律归 `panshu`（叛军，无字旗、不出兵）。
 */
export function getDefaultCityFactionId(cityId: string | null | undefined): string {
    if (!cityId) return 'panshu';
    if (!_cityGeneralIndex) _cityGeneralIndex = buildCityGeneralIndex();
    const refs = _cityGeneralIndex.get(cityId);
    if (!refs || refs.length === 0) {
        // 🔴 [2026-11-11 主人令「历史模式统一不弄叛军，全部为守将」]
        // 无挂载武将的据点回退到据点史实势力（cities_v2），不再落入 panshu
        const city = CITIES_V2.find((c) => c.id === cityId);
        return city?.factionId || 'panshu';
    }
    const famousHit = refs.find((r) => getGeneralProfile(r.general.generalId)?.tier === 'famous');
    const picked = famousHit ?? refs[0];
    return picked.general.factionId ?? picked.blockFactionId;
}

/** 该据点的武将（原始条目，未解析阶段姓名/立绘） */
export function getCityGeneralsRaw(cityId: string | null | undefined): FactionGeneral[] {
    if (!cityId) return [];
    return cityGeneralRefs(cityId).map((r) => ({ ...r.general, factionId: r.general.factionId ?? r.blockFactionId }));
}

/** 该据点的全部武将（已解析阶段姓名/立绘；乱斗下城主自家的排前，名将排前） */
export function getCityGeneralsResolved(cityId: string | null | undefined, guards = false): FactionGeneral[] {
    if (!cityId) return [];
    const refs = cityGeneralRefs(cityId, guards);
    const owner = getGameMode() === 'melee' ? (_cityOwnerProvider?.(cityId) ?? null) : null;
    const resolved = refs.map((r, idx) => {
        const g = r.general;
        const factionId = g.factionId ?? r.blockFactionId;
        const portrait = _generalPortraitOverrides[g.generalId] ?? g.portrait;
        const isFamous = getGeneralProfile(g.generalId)?.tier === 'famous';
        const isOwnerMatch = !!owner && factionId === owner;
        return {
            item: {
                ...g,
                factionId,
                generalName: stageGeneralName(g.generalId, g.generalName, factionId, g.cityId, g.legionName),
                portrait: resolveGeneralPortraitPath(portrait, { factionId: r.blockFactionId, generalId: g.generalId, cityId: g.cityId }) },
            isOwnerMatch,
            isFamous,
            idx };
    });
    resolved.sort((a, b) =>
        (a.isOwnerMatch !== b.isOwnerMatch ? (a.isOwnerMatch ? -1 : 1)
            : (a.isFamous !== b.isFamous ? (a.isFamous ? -1 : 1) : a.idx - b.idx)),
    );
    return resolved.map((r) => r.item);
}

/** 该据点的「守将」（在场优先，其次名将/首位）；未配置返回 null */
export function getCityGeneral(
    cityId: string | null | undefined,
    excludeGeneralIds?: ReadonlySet<string>,
): FactionGeneral | null {
    const resolved = getCityGeneralsResolved(cityId);
    if (!resolved.length) return null;
    if (excludeGeneralIds && excludeGeneralIds.size > 0) {
        const availableOnStage = resolved.find((g) => isGeneralOnStage(g.generalId) && !excludeGeneralIds.has(g.generalId));
        if (availableOnStage) return availableOnStage;
    }
    return resolved.find((g) => isGeneralOnStage(g.generalId)) ?? resolved[0] ?? null;
}

/** 据点现在归谁（运行时由 GameApp 注入；离线脚本不注入＝不按城主挑） */
let _cityOwnerProvider: ((cityId: string) => string | null) | null = null;
export function setCityOwnerProvider(fn: (cityId: string) => string | null): void { _cityOwnerProvider = fn; }

/** HMR 热更新 FACTION_GENERALS 后重建 cityId 索引 */
export function invalidateCityGeneralIndex(): void { _cityGeneralIndex = null; }

/** 建国分界只改变历史年份中的旗号，武将编号与原有立绘保持稳定。 */
function generalFactionInYear(generalId: string, fallback: string | null | undefined): string | null {
    const year = getCurrentStageYear();
    const faction = eventFactionAt(generalId, year) ?? fallback ?? null;
    if (year == null) return faction;
    // 2026-12-26 主人令：军阀也算势力，曹魏、孙吴、蜀汉从起兵算起
    if (faction === 'sunwu_d' && year < 195) return year === 194 && generalId === 'shanyue_sunce' ? 'zhongjia' : 'donghan';
    if ((faction === 'caowei' && year < 192) || (faction === 'shu' && year < 194)) return 'donghan';
    // 箕准前195年以前是朝鲜王，为卫满所逐后才南走马韩
    if (generalId === 'chen3_jizhun' && year <= -195) return 'gija_joseon';
    // 项羽、龙且、曹咎前206年西楚建号以前是楚将
    if (faction === 'xichu' && year < -206) return 'chuguo';
    if ((faction === 'xijin' || faction === 'dongjin') && year < 317) {
        return year < 265 ? 'caowei' : 'xijin';
    }
    return faction;
}

/** 远征模式把 16 家正统王朝并成华夏（由 meleeRandomOwners 注入）；武将自己的本朝仍查 getGeneralOwnFactionId */
let _factionMerge: ((factionId: string) => string) | null = null;
export function setFactionMerge(fn: ((factionId: string) => string) | null): void { _factionMerge = fn; }

export function getFactionIdOfGeneral(generalId: string | null | undefined): string | null {

    if (!generalId) return null;

    const hit = getGeneralIdIndex().get(generalId);

    if (hit) {
        const own = generalFactionInYear(generalId, hit.general.factionId ?? hit.factionId);
        return own && _factionMerge ? _factionMerge(own) : own;
    }

    // 战场人物（窦建德 / 平知盛式的"只在场战上出现"的人）也有势力归属，同样答得出来

    return generalFactionInYear(generalId, getBattlefieldCharacter(generalId)?.factionId);

}

/**

 * 🔴 [2026-10-20 主人令「一个武将一个势力，哪个武将登场挂哪个势力的旗帜」]

 * 武将**自己的势力**：条目写了 `factionId` 用它，没写就是他所在名单的势力；据点被占也不变。只有查无此人才返回 null。

 * 🔴 [2026-10-20 主人令「历史模式，出城的军团是真归秦了，但长安这座城本身仍属唐国」]

 *    历史模式下它也是出城军团的**真实势力**（敌我、占城归属都按它，见 `Army.generalId`）；

 *    据点归属仍用 `getFactionIdOfGeneral`（取据点势力），据点本身不变。

 */

export function getGeneralOwnFactionId(generalId: string | null | undefined): string | null {

    if (!generalId) return null;

    const hit = getGeneralIdIndex().get(generalId);
    return generalFactionInYear(generalId, hit?.general.factionId ?? hit?.factionId);

}

export function getGeneralRecordByGeneralId(

    generalId: string,

    options?: { region?: import('../systems/RegionSystem').RegionType },

): FactionGeneral | null {

    const hit = getGeneralIdIndex().get(generalId);

    if (!hit) {

        // 🔴 [2026-09-19 主人定] 兜底：**战场人物**（窦建德 / 王世充 / 保卢斯 / 瓦罗 / 埃提乌斯…）。

        //    主人原话「缺少的人物，做成战场人物。人物和战场点绑定。」

        //    它们不在 `FACTION_GENERALS` 里（塞进去会被城池掷将掷到，那是"东边打完西边又打"），

        //    但战场要用它们当主帅：`spawnBattlefieldSide` 与 13 战术模式都走本函数拿将领名与立绘，

        //    不兜这一下，人物就"有 id 没名字"。

        //    立绘照旧走 resolveGeneralPortraitPath（战场人物的 portrait 通常留空 → 势力池/文化池回落）。

        const bfChar = getBattlefieldCharacter(generalId);

        if (!bfChar) return null;

        const dedicated = _generalPortraitOverrides[generalId] ?? bfChar.portrait ?? '';

        return {

            generalId: bfChar.generalId,

            // 🔴 [2026-10-20 主人令「姬发的剧本敌对武将错误」] 战场人物不在生卒年表里，isGeneralOnStage 对他们恒为 false，

            //    被一律念成「将军」；战场人物只在那一仗出场，名字始终显示真名，不走在场闸。

            generalName: bfChar.generalName,
            factionId: bfChar.factionId,

            portrait: resolveGeneralPortraitPath(dedicated, {

                factionId: bfChar.factionId,

                region: options?.region,

                generalId }) };

    }

    // 立绘 override 每次现取：它可以在运行时被改（setGeneralPortraitOverride），不能进索引

    const dedicated = _generalPortraitOverrides[generalId] ?? hit.general.portrait;

    return {

        ...hit.general,
        factionId: generalFactionInYear(generalId, hit.general.factionId ?? hit.factionId) ?? undefined,

        generalName: stageGeneralName(generalId, hit.general.generalName, hit.general.factionId ?? hit.factionId, hit.general.cityId, hit.general.legionName),

        portrait: resolveGeneralPortraitPath(dedicated, {

            factionId: hit.factionId,

            region: options?.region,

            generalId,
            cityId: hit.general.cityId }) };

}

    /**
 * 🔴 [2026-11-11 主人令「武将登场时势力还没成立，这不可能」]
 * 历史模式出场年 = max(登场年, 势力起始年)；由 FACTION_SPAN 注入 generalOnStage（该文件不反向依赖本文件）。
 * 挂错势力的武将（起止年与本人完全错开）窗口为空 → 不出场，由数据侧改正后再出场。
 */
setGeneralFactionStartProvider((generalId) => {
    const fid = getGeneralOwnFactionId(generalId) ?? getFactionIdOfGeneral(generalId);
    const span = fid ? FACTION_SPAN[fid] : undefined;
    return span && Number.isFinite(span.start) ? span.start : null;
});

// @ts-ignore

if (import.meta.hot) {

// @ts-ignore

    import.meta.hot.accept((newModule: any) => {

        if (!newModule?.FACTION_GENERALS) return;

        const target = FACTION_GENERALS as Record<string, FactionGeneral>;

        for (const key of Object.keys(target)) delete (target as any)[key];

        Object.assign(target, newModule.FACTION_GENERALS);

        _generalIdIndex = null;   // 表变了，反向索引作废，下次查询重建
        invalidateCityGeneralIndex(); // 表变了，cityId 索引同样作废
        _factionGeneralIndex = null; // 势力索引同样作废

        console.log(`[HMR] FactionGenerals → ${Object.keys(newModule.FACTION_GENERALS).length} 条武将已热更新`);

    });

}



