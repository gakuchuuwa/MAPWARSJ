/**
 * 编年史主线导入器（2026-11-13）：编年史 json（唯一正文真源）＋ 导演编排表
 *   → src/data/chronicle/ChronicleMainline.generated.ts（禁手改）
 *   → 剧本模式/02_播报文案/战争编年史_主线61章_定稿_*.json（B2 只读审读快照，禁手改）
 *
 * 🔴 2026-11-20 主人拍板 A1·B2·C1：
 *   - 正文只改引擎全库（经 CC 由 GG 增量补丁写入）；废止旧全量交付经 merge-61 回写正文。
 *   - 61 章定稿改由本脚本自动导出，禁止人工手改定稿。
 * 播放顺序与章幕：剧本模式/99_GG任务与交付/主线61章切分表_按史实日期重排_2026-11-16.json
 * 跑法：npx tsx --import ./tools/sim-preload.mjs tools/chronicle/import-mainline.mts
 * 校验失败（事件 / 武将 / 势力不存在）直接退出，不写文件。
 */
import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { CHRONICLE_SCRIPT } from '../../src/data/chronicle/ChronicleDirectorScript';
import type { ChronicleBattleCategory, ChronicleMainlineEvent, ChronicleStrategicAnchor } from '../../src/data/chronicle/ChronicleTypes';
import { findStrategicAnchorPass } from '../../src/data/chronicle/strategicAnchorPass';
import type { WeatherKind } from '../../src/world/environment/weatherCatalog';
import { FACTION_GENERALS } from '../../src/data/FactionGenerals';
import { BATTLEFIELD_CHARACTERS } from '../../src/data/BattlefieldCharacters';
import { FACTIONS } from '../../src/data/factions';
import { isNamelessGeneralName } from '../../src/data/namelessGenerals';
import { CITIES_V2 } from '../../src/data/cities_v2';
import { BATTLEFIELDS } from '../../src/data/Battlefields';
import { CITY_FOUNDED_YEAR } from '../../src/data/cityFoundedYears';
import { CITY_DISPLAY_NAMES } from '../../src/data/cityDisplayNames';
import { CITY_NAME_BY_ERA, cityNameInYear } from '../../src/data/cityNameByEra';
import { NAVAL_BATTLE_PARAMS, isInlandWater } from '../../src/data/NavalBattleParams.generated';
import { roadRegistry } from '../../src/roads/RoadRegistry';
import { LandSeaSystem } from '../../src/world/land-sea';
import { buildChronicleLeg, findPathFromPoint, type ChronicleLeg } from '../../src/events/scriptMarchPath';
import { SeaApproachBuilder } from './sea-approach.mts';
import {
    checkDefendRemoteFromGate,
    checkFlagClaimBriefingGate,
    checkLeadFactionGate,
    checkNavalParamsGate,
    checkSeaApproachNearEmptyCityGate,
    partitionHits,
    type GateHit,
} from './hardGates.mts';

// Node 无海陆掩膜图：关闭掩膜闸，仅影响入路 straightCrossesSea（与 measure-march 同口径）
LandSeaSystem.isSeaAt = () => false;
roadRegistry.initialize(CITIES_V2 as never);

const SRC = '剧本模式/01_事件与故事/战争事件编年史_全二十四卷_前550至1870年_2526场纯史实引擎全库.json';
const OUT = 'src/data/chronicle/ChronicleMainline.generated.ts';
const OPENING_OUT = 'src/data/chronicle/ChronicleOpening.ts';
/** B2 只读审读快照（与 generated 同源，禁手改） */
const SNAPSHOT_OUT = '剧本模式/02_播报文案/战争编年史_主线61章_定稿_2026-11-17.json';
const QUOTA_SRC = '剧本模式/02_播报文案/编年史主线1022场_史实日期表_2026-11-16.json';
/** 默认兜底兵力（未填 troops 时按 30000，双方 1:1 对等）
 *  🔴 [2026-11-18 主人令「改为分三批，兵力上限改为 3 万」] 封顶 3 万（3 批 × 每批 1 万）
 *  🔴 [2026-11-22 主人令「海战，陆战，都统一为 5000-30000」] 海陆统一区间 5000–30000 */
const TROOPS_MIN = 5000;
const TROOPS = 30000;
const SEASON: Record<string, 0 | 1 | 2 | 3> = { 春: 0, 夏: 1, 秋: 2, 冬: 3 };
const SEASON_NAME: Record<number, string> = { 0: '春', 1: '夏', 2: '秋', 3: '冬' };

// 🔴 [2026-11-24 CC定稿单] 播报文案门禁：每屏 89–144 字（含标点）、禁词与禁止符号、兵力/阿拉伯数字检查
//    已定稿并落库的场次加入 BROADCAST_GATE_EVENTS 即永久硬阻断；未改写旧章暂不阻断。
//    亦支持独立预检 GG 交付 JSON：--gate-file=<path>（不写任何产物），或 --gate-all 全库扫描。
const BROADCAST_MIN_LEN = 89;
const BROADCAST_MAX_LEN = 144;
const BROADCAST_BANNED_WORDS = [
    '王朝', '古城', '古都', '旧都', '严阵以待', '鹿死谁手', '大帝', '镜头', '老王', '新王', '旧王', '新主', '新君', '新帅', '旧将', '暮年君王', '年轻国王',
    // 🔴 [2026-11-24 CC定稿] 剧本工序单一口径：严禁关系称谓，一律直呼本名或当时官爵
    '父王', '先王', '兄长', '大王', '王弟', '长子', '幼子',
    // 🔴 [2026-11-25 主人令] 播报只写当下：禁用跨时代/后世视角称呼（当下真实存在的绰号/别名可用）
    '今称', '后世称', '即后世', '汉人称', '史称', '古称', '旧称', '故称', '末代', '末帝', '后主',
    // 🔴 [2026-11-26 主人定] 战术末句禁元评论／悬念套话，多写地形与战况
    '是此战看点', '此战看点', '成为此战关键', '此战关键', '最大变数', '成败全看', '胜负全看', '全看这',
    '还能撑多久', '能守几时', '能撑几时', '撑到几时', '守到几时', '还能抵挡多久', '还能撑过几月', '还能在饥饿',
] as const;
const BROADCAST_TROOP_NUM_RE = /[一二两三四五六七八九十数几余近约逾满百万千]+[百千万][余多来]?[名个艘匹辆乘]?(?:大军|精兵|步兵|骑兵|步骑|重步兵|轻步兵|重骑|轻骑|精骑|铁骑|战舰|战船|舰船|楼船|艨艟|水师|舰队|联军|援军|叛军|义军|守军|敌军|军士|士兵|士卒|甲士|兵马|人马|将士|之众|之师|众|人|军)/g;
/** 🔴 [2026-11-26 BB提／CC核] 战术语义：瞄准敌方主将／督战 */
const BROADCAST_AIM_GENERAL_RE = /(专瞄|瞄准|射向|直取|专射).{0,24}(主将|督战)/;
/** 🔴 [2026-11-26 BB提／CC核] 战术语义：趋势预告 */
const BROADCAST_TREND_SPOILER_RE = /(渐显危急|势将不支|岌岌可危|难以为继|大势已去|难以支撑)/;
const BROADCAST_GATE_EVENTS: ReadonlySet<string> = new Set([
    // 第一幕第 1 章（14 场，2026-11-24 v4 定稿）
    'evt_0001', 'evt_0005', 'evt_0006', 'evt_0008', 'evt_0009', 'evt_0013', 'evt_0014',
    'evt_0021', 'evt_0026', 'evt_0031', 'evt_0032', 'evt_0058', 'evt_0066',
    // 🔴 [2026-11-29 DD 补场] evt_0041 斯特鲁马河战役（前512）入第一幕第1章，纳入永久硬阻断
    'evt_0041',
    // 第一幕第 2 章（13 场，2026-11-24 v3 定稿）
    'evt_0072', 'evt_0081', 'evt_0082', 'evt_0083', 'evt_0084', 'evt_0085', 'evt_0087',
    'evt_0094', 'evt_0097', 'evt_0102', 'evt_0109', 'evt_0112', 'evt_0118',
    // 第一幕第 3 章（9 场，2026-11-24 v2 定稿）
    'evt_0128', 'evt_0131', 'evt_0134', 'evt_0137', 'evt_0142', 'evt_0145', 'evt_0148',
    'evt_0152', 'evt_0153',
    // 第一幕第 4 章（14 场，2026-11-24 v4 定稿）
    'evt_0157', 'evt_0158', 'evt_0165', 'evt_0168', 'evt_0180', 'evt_0183', 'evt_0187',
    // 🔴 [2026-11-29 DD 补场] evt_0176 卡德米亚战役（前382）入第一幕第3章，纳入永久硬阻断
    'evt_0176',
    'evt_0196', 'evt_0200', 'evt_0204', 'evt_0206', 'evt_0210', 'evt_0212', 'evt_0216', 'evt_0219', 'evt_0220', 'evt_0223',
    // 第一幕第 5 章（12 场，2026-11-24 v2 定稿）
    'evt_0224', 'evt_0225', 'evt_0226', 'evt_0227', 'evt_0228', 'evt_0229', 'evt_0231',
    'evt_0232', 'evt_0233', 'evt_0234', 'evt_0235', 'evt_0236',
    // 第一幕第 6 章（15 场，2026-11-24 v3 定稿）
    'evt_0262', 'evt_0266', 'evt_0270', 'evt_0273', 'evt_0274', 'evt_0282', 'evt_0290',
    'evt_0295', 'evt_0299', 'evt_0304', 'evt_0308', 'evt_0311', 'evt_0312', 'evt_0319',
    'evt_0320',
    // 第一幕第 7 章（15 场，2026-11-24 v2 定稿）
    'evt_0321', 'evt_0324', 'evt_0328', 'evt_0333', 'evt_0335', 'evt_0336', 'evt_0338',
    'evt_0340', 'evt_0342', 'evt_0343', 'evt_0344', 'evt_0345', 'evt_0346', 'evt_0348',
    'evt_0349',
    // 第一幕第 8 章（20 场，2026-11-24 v2 定稿）—— 第一幕共 112 场全部锁定
    'evt_0352', 'evt_0357', 'evt_0359', 'evt_0365', 'evt_0366', 'evt_0367', 'evt_0368',
    'evt_0371', 'evt_0372', 'evt_0373', 'evt_0374', 'evt_0375', 'evt_0377', 'evt_0378',
    'evt_0380', 'evt_0381', 'evt_0384', 'evt_0385', 'evt_0386', 'evt_0387',
    // 第二幕第 9 章（16 场，2026-11-25 定稿）
    'evt_0392', 'evt_0393', 'evt_0394', 'evt_0395', 'evt_0402', 'evt_0403', 'evt_0404',
    'evt_0411', 'evt_0413', 'evt_0414', 'evt_0431', 'evt_0432', 'evt_0433', 'evt_0434',
    'evt_0436', 'evt_0437',
    // 第二幕第 10 章（18 场，2026-11-25 定稿）
    'evt_0438', 'evt_0443', 'evt_0444', 'evt_0456', 'evt_0457', 'evt_0458', 'evt_0459',
    'evt_0461', 'evt_0462', 'evt_0464', 'evt_0465', 'evt_0466', 'evt_0467', 'evt_0468',
    'evt_0476', 'evt_0477', 'evt_0479', 'evt_0480',
    // 第二幕第 11 章（17 场，2026-11-25 定稿）
    'evt_0484', 'evt_0487', 'evt_0490', 'evt_0491', 'evt_0493', 'evt_0500', 'evt_0520',
    'evt_0524', 'evt_0526', 'evt_0530', 'evt_0538', 'evt_0543', 'evt_0544', 'evt_0545',
    'evt_0546', 'evt_0547', 'evt_0548',
    // 第二幕第 12 章（18 场，2026-11-25 定稿）
    'evt_0549', 'evt_0550', 'evt_0551', 'evt_0552', 'evt_0553', 'evt_0554', 'evt_0555',
    'evt_0556', 'evt_0557', 'evt_0558', 'evt_0560', 'evt_0565', 'evt_0566', 'evt_0567',
    'evt_0568', 'evt_0576', 'evt_0575', 'evt_0579',
    // 第二幕第 13 章（18 场，2026-11-25 定稿）—— 第二幕共 87 场全部锁定（累计 199 场）
    'evt_0580', 'evt_0582', 'evt_0583', 'evt_0584', 'evt_0586', 'evt_0592', 'evt_0596',
    'evt_0597', 'evt_0599', 'evt_0600', 'evt_0606', 'evt_0610', 'evt_0613', 'evt_0614',
    'evt_0615', 'evt_0616', 'evt_0617', 'evt_0619',

    // GG 播报导入 20261126073325.（剧本模式/99_GG任务与交付/GG交付_第3幕战略播报_80场_v2_2026-11-26.json）
    'evt_0620',
    'evt_0621',
    'evt_0622',
    'evt_0623',
    'evt_0624',
    'evt_0625',
    'evt_0627',
    'evt_0629',
    'evt_0630',
    'evt_0631',
    'evt_0634',
    'evt_0641',
    'evt_0643',
    'evt_0644',
    'evt_0646',
    'evt_0672',
    'evt_0675',
    'evt_0678',
    'evt_0679',
    'evt_0689',
    'evt_0696',
    'evt_0697',
    'evt_0722',
    'evt_0726',
    'evt_0727',
    'evt_0728',
    'evt_0730',
    'evt_0744',
    'evt_0746',
    'evt_0747',
    'evt_0748',
    'evt_0749',
    'evt_0761',
    'evt_0770',
    'evt_0771',
    'evt_0785',
    'evt_0786',
    'evt_0788',
    'evt_0792',
    'evt_0793',
    'evt_0794',
    'evt_0795',
    'evt_0796',
    'evt_0797',
    'evt_0799',
    'evt_0800',
    'evt_0804',
    'evt_0806',
    'evt_0807',
    'evt_0809',
    'evt_0810',
    'evt_0811',
    'evt_0814',
    'evt_0815',
    'evt_0816',
    'evt_0817',
    'evt_0818',
    'evt_0819',
    'evt_0820',
    'evt_0821',
    'evt_0822',
    'evt_0826',
    'evt_0831',
    'evt_0834',
    'evt_0836',
    'evt_0837',
    'evt_0839',
    'evt_0842',
    'evt_0843',
    'evt_0844',
    'evt_0845',
    'evt_0846',
    'evt_0848',
    'evt_0850',
    'evt_0856',
    'evt_0858',
    'evt_0859',
    'evt_0860',
    'evt_0861',
    'evt_0863',


    // GG 播报导入 20261126074553.（剧本模式/99_GG任务与交付/GG交付_第4幕战略播报_78场_2026-11-26.json）
    'evt_0875',
    'evt_0876',
    'evt_0882',
    'evt_0893',
    'evt_0907',
    'evt_0909',
    'evt_0911',
    'evt_0914',
    'evt_0916',
    'evt_0917',
    'evt_0919',
    'evt_0924',
    'evt_0930',
    'evt_0931',
    'evt_0932',
    'evt_0933',
    'evt_0934',
    'evt_0940',
    'evt_0943',
    'evt_0982',
    'evt_0984',
    'evt_0985',
    'evt_0988',
    'evt_0991',
    'evt_0994',
    'evt_0998',
    'evt_1000',
    'evt_1004',
    'evt_1006',
    'evt_1007',
    'evt_1010',
    'evt_1011',
    'evt_1012',
    'evt_1014',
    'evt_1025',
    'evt_1027',
    'evt_1028',
    'evt_1029',
    'evt_1031',
    'evt_1034',
    'evt_1038',
    'evt_1039',
    'evt_1044',
    'evt_1045',
    'evt_1046',
    'evt_1047',
    'evt_1052',
    'evt_1058',
    'evt_1062',
    'evt_1071',
    'evt_1081',
    'evt_1103',
    'evt_1104',
    'evt_1128',
    'evt_1130',
    'evt_1135',
    'evt_1143',
    'evt_1144',
    'evt_1145',
    'evt_1146',
    'evt_1147',
    'evt_1148',
    'evt_1157',
    'evt_1164',
    'evt_1167',
    'evt_1168',
    'evt_1177',
    'evt_1184',
    'evt_1187',
    'evt_1193',
    'evt_1194',
    'evt_1196',
    'evt_1197',
    'evt_1199',
    'evt_1200',
    'evt_1201',
    'evt_1202',
    'evt_1203',

    // UU第11轮 GATE_EVENTS 2026-11-26
    'evt_1206',
    'evt_1211',
    'evt_1212',
    'evt_1223',
    'evt_1227',
    'evt_1232',
    'evt_1235',
    'evt_1240',
    'evt_1241',
    'evt_1243',
    'evt_1244',
    'evt_1245',
    'evt_1246',
    'evt_1247',
    'evt_1248',
    'evt_1249',
    'evt_1250',
    'evt_1251',
    'evt_1252',
    'evt_1256',
    'evt_1273',
    'evt_1275',
    'evt_1293',
    'evt_1294',
    'evt_1298',
    'evt_1299',
    'evt_1301',
    'evt_1303',
    'evt_1306',
    'evt_1311',
    'evt_1314',
    'evt_1315',
    'evt_1331',
    'evt_1342',
    'evt_1343',
    'evt_1347',
    'evt_1348',
    'evt_1352',
    'evt_1358',
    'evt_1360',
    'evt_1362',
    'evt_1363',
    'evt_1369',
    'evt_1370',
    'evt_1371',
    'evt_1377',
    'evt_1379',
    'evt_1383',
    'evt_1390',
    'evt_1391',
    'evt_1392',
    'evt_1393',
    'evt_1394',
    'evt_1396',
    'evt_1399',
    'evt_1404',
    'evt_1411',
    'evt_1413',
    'evt_1416',
    'evt_1418',
    'evt_1421',
    'evt_1422',
    'evt_1423',
    'evt_1424',
    'evt_1425',
    'evt_1431',
    'evt_0632',
    'evt_0674',
    'evt_0681',
    'evt_0694',
    'evt_0739',
    'evt_0745',
    'evt_0757',
    'evt_0760',
    'evt_0762',
    'evt_0769',
    'evt_0778',
    'evt_0781',
    'evt_0789',
    'evt_0790',
    'evt_0801',
    'evt_0812',
    'evt_0823',
    'evt_0825',
    'evt_0827',
    'evt_0832',
    'evt_0840',
    'evt_0841',
    'evt_0855',
    'evt_0883',
    'evt_0888',
    'evt_0889',
    'evt_0923',
    'evt_0925',
    'evt_0929',
    'evt_0935',
    'evt_0937',
    'evt_0944',
    'evt_0948',
    'evt_0949',
    'evt_0951',
    'evt_0953',
    'evt_0957',
    'evt_0967',
    'evt_0970',
    'evt_0999',
    'evt_1005',
    'evt_1016',
    'evt_1040',
    'evt_1043',
    'evt_1066',
    'evt_1073',
    'evt_1076',
    'evt_1123',
    'evt_1125',
    'evt_1153',
    'evt_1156',
    'evt_1213',
    'evt_1236',
    'evt_1258',
    'evt_1263',
    'evt_1267',
    'evt_1288',
    'evt_1291',
    'evt_1309',
    'evt_1326',
    'evt_1327',
    'evt_1330',
    'evt_1333',
    'evt_1367',
    'evt_1402',

    // GG 播报导入 20261126084248.（剧本模式/99_GG任务与交付/GG交付_第6幕战略播报_123场_2026-11-26.json）
    'evt_1453',
    'evt_1455',
    'evt_1457',
    'evt_1460',
    'evt_1467',
    'evt_1477',
    'evt_1480',
    'evt_1481',
    'evt_1485',
    'evt_1486',
    'evt_1487',
    'evt_1494',
    'evt_1498',
    'evt_1518',
    'evt_1521',
    'evt_1522',
    'evt_1523',
    'evt_1529',
    'evt_1533',
    'evt_1536',
    'evt_1540',
    'evt_1542',
    'evt_1545',
    'evt_1548',
    'evt_1549',
    'evt_1551',
    'evt_1553',
    'evt_1556',
    'evt_1561',
    'evt_1563',
    'evt_1566',
    'evt_1568',
    'evt_1569',
    'evt_1576',
    'evt_1583',
    'evt_1585',
    'evt_1586',
    'evt_1587',
    'evt_1590',
    'evt_1591',
    'evt_1593',
    'evt_1595',
    'evt_1597',
    'evt_1598',
    'evt_1599',
    'evt_1601',
    'evt_1604',
    'evt_1605',
    'evt_1606',
    'evt_1608',
    'evt_1613',
    'evt_1617',
    'evt_1618',
    'evt_1622',
    'evt_1623',
    'evt_1624',
    'evt_1628',
    'evt_1630',
    'evt_1631',
    'evt_1632',
    'evt_1637',
    'evt_1639',
    'evt_1643',
    'evt_1646',
    'evt_1647',
    'evt_1648',
    'evt_1654',
    'evt_1662',
    'evt_1663',
    'evt_1672',
    'evt_1683',
    'evt_1684',
    'evt_1686',
    'evt_1687',
    'evt_1688',
    'evt_1690',
    'evt_1693',
    'evt_1700',
    'evt_1703',
    'evt_1707',
    'evt_1708',
    'evt_1710',
    'evt_1716',
    'evt_1717',
    'evt_1718',
    'evt_1719',
    'evt_1720',
    'evt_1721',
    'evt_1728',
    'evt_1730',
    'evt_1752',
    'evt_1756',
    'evt_1764',
    'evt_1765',
    'evt_1769',
    'evt_1770',
    'evt_1771',
    'evt_1775',
    'evt_1776',
    'evt_1777',
    'evt_1780',
    'evt_1781',
    'evt_1782',
    'evt_1784',
    'evt_1785',
    'evt_1786',
    'evt_1787',
    'evt_1792',
    'evt_1793',
    'evt_1794',
    'evt_1814',
    'evt_1815',
    'evt_1816',
    'evt_1817',
    'evt_1829',
    'evt_1830',
    'evt_1831',
    'evt_1832',
    'evt_1834',
    'evt_1837',
    'evt_1843',
    'evt_1844',
    'evt_1848',

    // GG 播报导入 20261126090710.（剧本模式/99_GG任务与交付/GG交付_分屏战略播报_15场_v2_2026-11-26.json）
    'evt_0885',
    'evt_0886',
    'evt_1070',
    'evt_1173',
    'evt_1237',
    'evt_1280',
    'evt_1380',
    'evt_1888',
    'evt_2079',
    'evt_2213',
    'evt_2273',
    'evt_2338',
    'evt_2408',
    'evt_2431',
    'evt_2440',

    // GG 播报导入 20261126091543.（剧本模式/99_GG任务与交付/GG交付_剩余战略播报_2026-11-26.json）
    'evt_0637',
    'evt_0645',
    'evt_0682',
    'evt_0687',
    'evt_0691',
    'evt_0699',
    'evt_0787',
    'evt_0791',
    'evt_0808',
    'evt_0920',
    'evt_1001',
    'evt_1019',
    'evt_1024',
    'evt_1032',
    'evt_1033',
    'evt_1079',
    'evt_1082',
    'evt_1139',
    'evt_1151',
    'evt_1176',
    'evt_1222',
    'evt_1307',
    'evt_1322',
    'evt_1349',
    'evt_1381',
    'evt_1385',
    'evt_1479',
    'evt_1537',
    'evt_1541',
    'evt_1552',
    'evt_1558',
    'evt_1709',
    'evt_1713',
    'evt_1821',
    'evt_1833',
    'evt_1847',
    'evt_1859',
    'evt_1878',
    'evt_1897',
    'evt_1898',
    'evt_1899',
    'evt_1902',
    'evt_1937',
    'evt_1943',
    'evt_2149',
    // UU15：evt_2150 旧战术含「大帝」卡门禁，未改文案，暂不进 GATE
    'evt_2151',
    'evt_2271',
    'evt_2348',
    'evt_2443',
    'evt_2471',

    // GG 播报导入 20261126093034.（剧本模式/99_GG任务与交付/_tmp_年代名修订36场_除两场_UU16.json）
    'evt_1941',
    'evt_2034',

    // GG 播报导入 20261126111424.（剧本模式/99_GG任务与交付/_tmp_UU17_第7幕战略53场_入库包.json）
    'evt_1852',
    'evt_1857',
    'evt_1867',
    'evt_1871',
    'evt_1873',
    'evt_1875',
    'evt_1876',
    'evt_1879',
    'evt_1881',
    'evt_1882',
    'evt_1883',
    'evt_1884',
    'evt_1887',
    'evt_1889',
    'evt_1890',
    'evt_1891',
    'evt_1894',
    'evt_1895',
    'evt_1901',
    'evt_1908',
    'evt_1910',
    'evt_1915',
    'evt_1916',
    'evt_1917',
    'evt_1918',
    'evt_1919',
    'evt_1922',
    'evt_1934',
    'evt_1936',
    'evt_1939',
    'evt_1949',
    'evt_1964',
    'evt_1991',
    'evt_2016',
    'evt_2017',
    'evt_2019',
    'evt_2020',
    'evt_2025',
    'evt_2028',
    'evt_2029',
    'evt_2033',
    'evt_2035',

    // GG 播报导入 20261126115501.（剧本模式/99_GG任务与交付/_tmp_UU18_入库包_act8加格登山.json）
    'evt_2039',
    'evt_2048',
    'evt_2056',
    'evt_2068',
    'evt_2069',
    'evt_2070',
    'evt_2071',
    'evt_2077',
    'evt_2080',
    'evt_2085',
    'evt_2093',
    'evt_2112',
    'evt_2121',
    'evt_2122',
    'evt_2123',
    'evt_2127',
    'evt_2131',
    'evt_2133',
    'evt_2137',
    'evt_2138',
    'evt_2140',
    'evt_2141',
    'evt_2143',
    'evt_2144',
    'evt_2145',
    'evt_2147',
    'evt_2150',
    'evt_2152',
    'evt_2153',
    'evt_2154',
    'evt_2175',
    'evt_2184',
    'evt_2188',
    'evt_2189',
    'evt_2190',
    'evt_2191',
    'evt_2196',
    'evt_2198',
    'evt_2199',
    'evt_2201',
    'evt_2204',
    'evt_2206',
    'evt_2210',
    'evt_2216',

    // GG 播报导入 20261126121146.（剧本模式/99_GG任务与交付/_tmp_UU19_第9幕战略32场_入库包.json）
    'evt_2278',
    'evt_2281',
    'evt_2296',
    'evt_2300',
    'evt_2307',
    'evt_2310',
    'evt_2322',
    'evt_2325',
    'evt_2326',
    'evt_2327',
    'evt_2329',
    'evt_2337',
    'evt_2372',
    'evt_2376',
    'evt_2382',
    'evt_2410',
    'evt_2412',
    'evt_2413',
    'evt_2437',
    'evt_2444',
    'evt_2446',
    'evt_2451',
    'evt_2456',
    'evt_2459',
    'evt_2487',
    'evt_2491',
    'evt_2499',
    'evt_2502',
    'evt_2505',
    'evt_2509',
    'evt_2513',
    'evt_2517',

    // GG 播报导入 20261126133046.（剧本模式/99_GG任务与交付/UU入库包_第22轮_27加3加挂点_2026-11-26.json）
    'evt_0693',
    'evt_0852',
    'evt_0894',
    'evt_1055',
    'evt_1067',
    'evt_1269',
    'evt_1276',
    'evt_1373',
    'evt_1376',
    'evt_1387',
    'evt_1403',
    'evt_2223',
    'evt_2230',
    'evt_2231',
    'evt_2236',
    'evt_2238',
    'evt_2240',
    'evt_2248',
    'evt_2251',
    'evt_2253',
    'evt_2255',
    'evt_2261',
    'evt_2262',
    'evt_2263',
    'evt_2269',
    'evt_2272',
    'evt_2277',
    'evt_2448',

    // GG 播报导入 20261126133410.（剧本模式/99_GG任务与交付/UU入库包_第22轮_GG7场_2026-11-26.json）
    'evt_2237',
    'evt_2260',
    'evt_0881',
    'evt_2406',
    'evt_1564',
]);

/**
 * 仅锁战术（战略仍待 BB 核／未导）。战术专锁场次：战略字数／锚点不按门禁硬阻断。
 * 2026-11-26：第 3 幕战术 v2 114 场。
 */
const BROADCAST_GATE_TACTICAL_ONLY: ReadonlySet<string> = new Set([
    // GG 播报导入 20261126070624.（剧本模式/99_GG任务与交付/GG交付_第3幕战术播报_v2_2026-11-26.json）
    'evt_0620', 'evt_0621', 'evt_0622', 'evt_0623', 'evt_0624', 'evt_0625', 'evt_0627',
    'evt_0629', 'evt_0630', 'evt_0631', 'evt_0632', 'evt_0634', 'evt_0637', 'evt_0641',
    'evt_0643', 'evt_0644', 'evt_0645', 'evt_0646', 'evt_0672', 'evt_0674', 'evt_0675',
    'evt_0678', 'evt_0679', 'evt_0681', 'evt_0682', 'evt_0687', 'evt_0689', 'evt_0691',
    'evt_0693', 'evt_0694', 'evt_0696', 'evt_0697', 'evt_0699', 'evt_0722', 'evt_0726',
    'evt_0727', 'evt_0728', 'evt_0730', 'evt_0739', 'evt_0744', 'evt_0745', 'evt_0746',
    'evt_0747', 'evt_0748', 'evt_0749', 'evt_0757', 'evt_0760', 'evt_0761', 'evt_0762',
    'evt_0769', 'evt_0770', 'evt_0771', 'evt_0778', 'evt_0781', 'evt_0785', 'evt_0786',
    'evt_0787', 'evt_0788', 'evt_0789', 'evt_0790', 'evt_0791', 'evt_0792', 'evt_0793',
    'evt_0794', 'evt_0795', 'evt_0796', 'evt_0797', 'evt_0799', 'evt_0800', 'evt_0801',
    'evt_0804', 'evt_0806', 'evt_0807', 'evt_0808', 'evt_0809', 'evt_0810', 'evt_0811',
    'evt_0812', 'evt_0814', 'evt_0815', 'evt_0816', 'evt_0817', 'evt_0818', 'evt_0819',
    'evt_0820', 'evt_0821', 'evt_0822', 'evt_0823', 'evt_0825', 'evt_0826', 'evt_0827',
    'evt_0831', 'evt_0832', 'evt_0834', 'evt_0836', 'evt_0837', 'evt_0839', 'evt_0840',
    'evt_0841', 'evt_0842', 'evt_0843', 'evt_0844', 'evt_0845', 'evt_0846', 'evt_0848',
    'evt_0850', 'evt_0852', 'evt_0855', 'evt_0856', 'evt_0858', 'evt_0859', 'evt_0860',
    'evt_0861', 'evt_0863',

    // GG 播报导入 20261126073338.（第4幕战术125 · 仅战术；v2覆盖12场战术，evt_1167仅战略跳过）
    'evt_0875',
    'evt_0876',
    'evt_0881',
    'evt_0882',
    'evt_0883',
    'evt_0885',
    'evt_0886',
    'evt_0888',
    'evt_0889',
    'evt_0893',
    'evt_0894',
    'evt_0907',
    'evt_0909',
    'evt_0911',
    'evt_0914',
    'evt_0916',
    'evt_0917',
    'evt_0919',
    'evt_0920',
    'evt_0923',
    'evt_0924',
    'evt_0925',
    'evt_0929',
    'evt_0930',
    'evt_0931',
    'evt_0932',
    'evt_0933',
    'evt_0934',
    'evt_0935',
    'evt_0937',
    'evt_0940',
    'evt_0943',
    'evt_0944',
    'evt_0948',
    'evt_0949',
    'evt_0951',
    'evt_0953',
    'evt_0957',
    'evt_0967',
    'evt_0970',
    'evt_0982',
    'evt_0984',
    'evt_0985',
    'evt_0988',
    'evt_0991',
    'evt_0994',
    'evt_0998',
    'evt_0999',
    'evt_1000',
    'evt_1001',
    'evt_1004',
    'evt_1005',
    'evt_1006',
    'evt_1007',
    'evt_1010',
    'evt_1011',
    'evt_1012',
    'evt_1014',
    'evt_1016',
    'evt_1019',
    'evt_1024',
    'evt_1025',
    'evt_1027',
    'evt_1028',
    'evt_1029',
    'evt_1031',
    'evt_1032',
    'evt_1033',
    'evt_1034',
    'evt_1038',
    'evt_1039',
    'evt_1040',
    'evt_1043',
    'evt_1044',
    'evt_1045',
    'evt_1046',
    'evt_1047',
    'evt_1052',
    'evt_1055',
    'evt_1058',
    'evt_1062',
    'evt_1066',
    'evt_1067',
    'evt_1070',
    'evt_1071',
    'evt_1073',
    'evt_1076',
    'evt_1079',
    'evt_1081',
    'evt_1082',
    'evt_1103',
    'evt_1104',
    'evt_1123',
    'evt_1125',
    'evt_1128',
    'evt_1130',
    'evt_1135',
    'evt_1139',
    'evt_1143',
    'evt_1144',
    'evt_1145',
    'evt_1146',
    'evt_1147',
    'evt_1148',
    'evt_1151',
    'evt_1153',
    'evt_1156',
    'evt_1157',
    'evt_1164',
    'evt_1167',
    'evt_1168',
    'evt_1173',
    'evt_1176',
    'evt_1177',
    'evt_1184',
    'evt_1187',
    'evt_1193',
    'evt_1194',
    'evt_1196',
    'evt_1197',
    'evt_1199',
    'evt_1200',
    'evt_1201',
    'evt_1202',
    'evt_1203',

    // GG 播报导入 20261126082417.（scratch/uu_r11_merged/act5_tac.json） · 仅战术
    'evt_1212',
    'evt_1213',
    'evt_1222',
    'evt_1223',
    'evt_1227',
    'evt_1236',
    'evt_1240',
    'evt_1246',
    'evt_1247',
    'evt_1249',
    'evt_1251',
    'evt_1252',
    'evt_1256',
    'evt_1258',
    'evt_1263',
    'evt_1273',
    'evt_1276',
    'evt_1280',
    'evt_1288',
    'evt_1291',
    'evt_1293',
    'evt_1301',
    'evt_1303',
    'evt_1309',
    'evt_1311',
    'evt_1315',
    'evt_1322',
    'evt_1333',
    'evt_1342',
    'evt_1343',
    'evt_1347',
    'evt_1348',
    'evt_1349',
    'evt_1352',
    'evt_1360',
    'evt_1362',
    'evt_1370',
    'evt_1371',
    'evt_1373',
    'evt_1376',
    'evt_1377',
    'evt_1379',
    'evt_1380',
    'evt_1381',
    'evt_1383',
    'evt_1385',
    'evt_1392',
    'evt_1393',
    'evt_1402',
    'evt_1403',
    'evt_1404',
    'evt_1413',
    'evt_1418',
    'evt_1421',
    'evt_1422',
    'evt_1431',

    // GG 播报导入 20261126082422.（scratch/uu_r11_merged/act6_tac.json） · 仅战术
    'evt_1457',
    'evt_1477',
    'evt_1479',
    'evt_1486',
    'evt_1494',
    'evt_1522',
    'evt_1529',
    'evt_1533',
    'evt_1536',
    'evt_1542',
    'evt_1549',
    'evt_1553',
    'evt_1556',
    'evt_1558',
    'evt_1561',
    'evt_1563',
    'evt_1566',
    'evt_1568',
    'evt_1569',
    'evt_1576',
    'evt_1583',
    'evt_1587',
    'evt_1591',
    'evt_1595',
    'evt_1604',
    'evt_1608',
    'evt_1613',
    'evt_1618',
    'evt_1622',
    'evt_1624',
    'evt_1630',
    'evt_1631',
    'evt_1639',
    'evt_1654',
    'evt_1672',
    'evt_1693',
    'evt_1703',
    'evt_1710',
    'evt_1713',
    'evt_1717',
    'evt_1720',
    'evt_1721',
    'evt_1728',
    'evt_1730',
    'evt_1770',
    'evt_1775',
    'evt_1787',
    'evt_1792',
    'evt_1794',
    'evt_1814',
    'evt_1815',
    'evt_1833',
    'evt_1834',
    'evt_1843',
    'evt_1844',
    'evt_1848',

    // UU第11轮 TACTICAL_ONLY 2026-11-26
    'evt_1852',
    'evt_1857',
    'evt_1867',
    'evt_1871',
    'evt_1873',
    'evt_1875',
    'evt_1876',
    'evt_1878',
    'evt_1879',
    'evt_1881',
    'evt_1883',
    'evt_1890',
    'evt_1891',
    'evt_1894',
    'evt_1895',
    'evt_1897',
    'evt_1898',
    'evt_1899',
    'evt_1901',
    'evt_1902',
    'evt_1908',
    'evt_1915',
    'evt_1917',
    'evt_1939',
    'evt_1943',
    'evt_1949',
    'evt_2016',
    'evt_2025',
    'evt_2028',
    'evt_2033',

    // GG 播报导入 20261126123251.（剧本模式/99_GG任务与交付/_tmp_UU20_战术53.json） · 仅战术
    'evt_2048',
    'evt_2056',
    'evt_2069',
    'evt_2070',
    'evt_2079',
    'evt_2093',
    'evt_2122',
    'evt_2127',
    'evt_2138',
    'evt_2140',
    'evt_2141',
    'evt_2144',
    'evt_2145',
    'evt_2149',
    'evt_2152',
    'evt_2175',
    'evt_2184',
    'evt_2188',
    'evt_2190',
    'evt_2191',
    'evt_2199',
    'evt_2213',
    'evt_2223',
    'evt_2236',
    'evt_2238',
    'evt_2240',
    'evt_2253',
    'evt_2255',
    'evt_2261',
    'evt_2263',
    'evt_2269',
    'evt_2271',
    'evt_2278',
    'evt_2296',
    'evt_2300',
    'evt_2322',
    'evt_2325',
    'evt_2327',
    'evt_2329',
    'evt_2337',
    'evt_2338',
    'evt_2376',
    'evt_2382',
    'evt_2410',
    'evt_2412',
    'evt_2413',
    'evt_2437',
    'evt_2440',
    'evt_2443',
    'evt_2451',
    'evt_2487',
    'evt_2491',
    'evt_2517',
]);

/** UU20：国号—建立年（只取 BB交付_爵号与国号补扫_2026-11-26.md 写明条目） */
const GUOHAO_FOUNDED: ReadonlyArray<{ name: string; year: number }> = [
    { name: '大唐', year: 618 },
    { name: '大宋', year: 960 },
    { name: '大金', year: 1115 },
    { name: '大辽', year: 916 },
    { name: '大夏', year: 1038 },
    { name: '节度使', year: 711 },
    { name: '太平天国', year: 1851 },
    { name: '大西', year: 1644 },
];

function checkGuohaoYear(label: string, text: string, eventYear: number | undefined): string[] {
    if (eventYear == null || Number.isNaN(eventYear)) return [];
    const issues: string[] = [];
    for (const { name, year } of GUOHAO_FOUNDED) {
        if (eventYear >= year) continue;
        let from = 0;
        while (from < text.length) {
            const i = text.indexOf(name, from);
            if (i < 0) break;
            // BB：evt_1055「曾为大夏」指旧国都，不算当朝国号
            if (text.slice(Math.max(0, i - 2), i) === '曾为') {
                from = i + name.length;
                continue;
            }
            issues.push(`${label} 于事件年 ${eventYear} 出现未建国号「${name}」（建立年 ${year}）`);
            from = i + name.length;
        }
    }
    return issues;
}

function checkBroadcastScreen(label: string, text: string, eventYear?: number): string[] {
    const issues: string[] = [];
    const s = text.trim();
    const len = s.length;
    if (len < BROADCAST_MIN_LEN || len > BROADCAST_MAX_LEN) {
        issues.push(`${label} 字数越界（${len} 字，须 ${BROADCAST_MIN_LEN}–${BROADCAST_MAX_LEN} 字含标点）`);
    }
    const arabic = s.match(/\d+/g);
    if (arabic) issues.push(`${label} 含阿拉伯数字：${arabic.join('、')}`);
    const punct = s.match(/[()（）；]/g);
    if (punct) issues.push(`${label} 含禁止符号：${[...new Set(punct)].join('')}`);
    // 🔴 [2026-12-02 主人令] 单字国名不许用顿号并列（念着别扭），写势力全名如「魏国、赵国」；「」原话不查
    const oneCharStates = s.replace(/「[^」]*」/g, '').match(/[秦楚齐燕赵魏韩宋卫鲁郑陈蔡吴越晋周汉代](?:、[秦楚齐燕赵魏韩宋卫鲁郑陈蔡吴越晋周汉代])+/g);
    if (oneCharStates) issues.push(`${label} 单字国名用顿号并列：${oneCharStates.join('；')}（写势力全名，如「魏国、赵国」）`);
    for (const w of BROADCAST_BANNED_WORDS) {
        if (s.includes(w)) issues.push(`${label} 含禁词「${w}」`);
    }
    // 先识别「其他、他处」等完整词，只拦人称用法。
    const pronouns = s.match(/其他|他处(?!置|理|罚)|他日(?!夜)|他乡|他国|他邦|他方|他地|他人(?!马)|他族|他途|[他她](?:们|的|所|俩)?/g)?.filter((word) => /^[他她](?:们|的|所|俩)?$/.test(word));
    if (pronouns?.length) issues.push(`${label} 含独立人称代词「${[...new Set(pronouns)].join("、")}」`);
    const troopNums = s.match(BROADCAST_TROOP_NUM_RE);
    if (troopNums) issues.push(`${label} 含兵力数字：${troopNums.join('、')}`);
    if (label.includes('战术')) {
        const aim = s.match(BROADCAST_AIM_GENERAL_RE);
        if (aim) issues.push(`${label} 含瞄准敌方主将描写「${aim[0]}」（剧透）`);
        const trend = s.match(BROADCAST_TREND_SPOILER_RE);
        if (trend) issues.push(`${label} 含趋势预告「${trend[1]}」（剧透）`);
    }
    issues.push(...checkGuohaoYear(label, s, eventYear));
    return issues;
}

const cliArgs = process.argv.slice(2);
const gateAll = cliArgs.includes('--gate-all');
const gateFiles = cliArgs.filter((a) => a.startsWith('--gate-file=')).map((a) => a.slice('--gate-file='.length));
if (gateFiles.length) {
    const fileIssues: string[] = [];
    let totalScreens = 0;
    for (const gf of gateFiles) {
        const doc = JSON.parse(readFileSync(gf, 'utf-8')) as Record<string, unknown>;
        if (typeof doc['开篇词'] === 'string') {
            totalScreens++;
            fileIssues.push(...checkBroadcastScreen(`${gf} 开篇词`, doc['开篇词']));
        }
        const items: Array<{ id: string; strategic: string[]; tactical: string; year?: number }> = [];
        const rawList = Array.isArray(doc) ? doc : Array.isArray(doc.events) ? doc.events : Array.isArray(doc['场次']) ? doc['场次'] : null;
        if (rawList) {
            for (const r of rawList as Record<string, unknown>[]) {
                const id = String(r.eventId ?? r.id ?? r['事件ID'] ?? '?');
                const st = r['战略播报'] ?? r.strategic;
                const strategic = Array.isArray(st) ? st.map(String) : typeof st === 'string' ? st.split(/\n{2,}/).filter(Boolean) : [];
                const tc = r['战术播报'] ?? r.tactical;
                const tactical = Array.isArray(tc) ? tc.map(String).join('\n') : typeof tc === 'string' ? tc : '';
                const yearRaw = r['年份year'] ?? r['年份'] ?? r.year;
                const year = yearRaw !== undefined ? Number(yearRaw) : undefined;
                items.push({ id, strategic, tactical, year });
            }
        } else {
            const eventMap = doc.events && typeof doc.events === 'object' && !Array.isArray(doc.events)
                ? (doc.events as Record<string, unknown>)
                : doc;
            for (const [k, v] of Object.entries(eventMap)) {
                if (!/^evt_\d+/.test(k) || !v || typeof v !== 'object') continue;
                const r = v as Record<string, unknown>;
                const st = r['战略播报'] ?? r.strategic;
                const strategic = Array.isArray(st) ? st.map(String) : typeof st === 'string' ? st.split(/\n{2,}/).filter(Boolean) : [];
                const tc = r['战术播报'] ?? r.tactical;
                const tactical = Array.isArray(tc) ? tc.map(String).join('\n') : typeof tc === 'string' ? tc : '';
                const yearRaw = r['年份year'] ?? r['年份'] ?? r.year;
                const year = yearRaw !== undefined ? Number(yearRaw) : undefined;
                items.push({ id: k, strategic, tactical, year });
            }
        }
        for (const it of items) {
            it.strategic.forEach((seg, i) => {
                totalScreens++;
                fileIssues.push(...checkBroadcastScreen(`${it.id} 战略第${i + 1}屏`, seg, it.year));
            });
            if (it.tactical.trim()) {
                totalScreens++;
                fileIssues.push(...checkBroadcastScreen(`${it.id} 战术`, it.tactical, it.year));
            }
        }
    }
    if (fileIssues.length) {
        console.error(`播报文案门禁未通过（共扫描 ${totalScreens} 屏，发现 ${fileIssues.length} 处）：\n` + fileIssues.map((x) => '  ' + x).join('\n'));
        process.exit(1);
    }
    console.log(`播报文案门禁通过：共扫描 ${totalScreens} 屏，0 越界 / 0 禁词 / 0 禁止符号 / 0 兵力数字`);
    process.exit(0);
}

const rawMaster = JSON.parse(readFileSync(SRC, 'utf-8')) as {
    开卷导语?: string;
    收官播报?: string;
    events: Record<string, string>[];
};
const prologue = typeof rawMaster['开卷导语'] === 'string' ? rawMaster['开卷导语'].trim() : '';
const epilogue = typeof rawMaster['收官播报'] === 'string' ? rawMaster['收官播报'].trim() : '';
const events = new Map(rawMaster.events.map((e) => [e['事件ID'], e]));
const generals = new Map<string, string>();
const errors: string[] = [];
const hardGateWarns: string[] = [];  // 第30轮硬门禁 WARN 账本
{
    const normName = (s: string) => (s ?? '').replace(/[\s·・\-—–_'’"“”()（）\[\]【】]/g, '');
    const seenNames = new Map<string, string>();
    const nameById = new Map<string, string>();
    // 2026-12-18 CC：史上确有的同名异人（核过原依据），不算重名
    const HOMONYMS = new Set([
        'bfe_liu_shang|han_d_liushang',       // 刘尚：建武武威将军（卒于47）与永元征西将军（97）
        'dixiang_wangkuang|jibei_wangkuang',  // 王匡：新莽太师、绿林首领、东汉末河内太守，三人
        'jibei_wangkuang|lvlin_wangkuang',
        'dixiang_wangkuang|lvlin_wangkuang',
    ]);
    const isHomonym = (a: string, b: string) => HOMONYMS.has([a, b].sort().join('|'));
    for (const [fk, e] of Object.entries(FACTION_GENERALS)) {
        for (const g of (Array.isArray(e) ? e : [e]) as { generalId: string; generalName?: string; cityId: string }[]) {
            if (generals.has(g.generalId)) errors.push(`武将 ID 重复：${g.generalId}`);
            generals.set(g.generalId, g.cityId);
            nameById.set(g.generalId, g.generalName ?? '');
            const nn = normName(g.generalName ?? '');
            // 没有名字的武将同势力都叫「势力＋武将」，不算重名
            if (nn && !isNamelessGeneralName(nn)) {
                const prev = seenNames.get(nn);
                if (prev && prev !== g.generalId && !isHomonym(prev, g.generalId)) errors.push(`人物重名：「${g.generalName}」(${g.generalId}@${fk}) 与 ${prev}`);
                else seenNames.set(nn, `${g.generalId}`);
            }
        }
    }
    for (const c of Object.values(BATTLEFIELD_CHARACTERS)) {
        // 同一人物沿用经典战 ID（import-event-generals 的 battleIds）不算重复，只报 ID 相同而名字不同
        if (generals.has(c.generalId) && normName(nameById.get(c.generalId) ?? '') !== normName(c.generalName ?? '')) errors.push(`战场人物与据点武将 ID 重复：${c.generalId}（${c.generalName}）`);
        const nn = normName(c.generalName ?? '');
        if (nn) {
            const prev = seenNames.get(nn);
            if (prev && prev !== c.generalId) errors.push(`战场人物与据点武将重名：「${c.generalName}」(${c.generalId}@${c.factionId}) 与 ${prev}`);
            else seenNames.set(nn, `${c.generalId}`);
        }
    }
}
const factionName = new Map(FACTIONS.map((f) => [f.id, f.name]));
// UU16：from／city／挂点可写 bf_*（战场点也是库内节点）
const realCityIds = new Set<string>(CITIES_V2.map((c) => c.id));
const cityIds = new Set<string>([
    ...CITIES_V2.map((c) => c.id),
    ...BATTLEFIELDS.map((b) => b.id),
]);
type CityLike = { id: string; name: string; lat: number; lng: number; type?: string };
const cityById = new Map<string, CityLike>([
    ...CITIES_V2.map((c) => [c.id, c] as [string, CityLike]),
    ...BATTLEFIELDS.map((b) => [b.id, { id: b.id, name: b.name, lat: b.lat, lng: b.lng }] as [string, CityLike]),
]);
/** 据点名 → 据点：库名与地图显示名两种写法都认（口径同 PlayerQuestSystem.scriptSegmentStarts） */
const cityByName = new Map<string, CityLike>();
for (const c of CITIES_V2) cityByName.set(c.name, c);
for (const b of BATTLEFIELDS) {
    if (!cityByName.has(b.name)) cityByName.set(b.name, { id: b.id, name: b.name, lat: b.lat, lng: b.lng });
}
for (const row of CITY_DISPLAY_NAMES) {
    const c = cityById.get(row.cityId);
    if (!c) continue;
    cityByName.set(row.dbName, c);
    cityByName.set(row.displayName, c);
}
// 🔴 [2026-11-26 UU24／AA] 年代名专名也认作挂点名（如碎叶→八剌沙衮），否则「开拔；八剌沙衮」过不了门禁
for (const [cid, segs] of Object.entries(CITY_NAME_BY_ERA)) {
    const c = cityById.get(cid);
    if (!c) continue;
    for (const [, nm] of segs) {
        if (nm && !cityByName.has(nm)) cityByName.set(nm, c);
    }
}
/** Haversine km（攻守城距战场等几何闸；挂屏间距门禁用路网实测，见 roadPathKm） */
const havKm = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
    const to = (d: number) => (d * Math.PI) / 180;
    const dLat = to(b.lat - a.lat), dLng = to(b.lng - a.lng);
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(to(a.lat)) * Math.cos(to(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(s));
};
/** 与 scriptMarchPath.lenDeg 同口径（度）→ ×111 = km；挂屏单一口径 §二「路网实测」 */
const pathLenKm = (path: readonly { lat: number; lng: number }[]): number => {
    let s = 0;
    for (let i = 1; i < path.length; i++) {
        const cos = Math.cos((path[i]!.lat * Math.PI) / 180);
        s += Math.hypot(path[i]!.lat - path[i - 1]!.lat, (path[i]!.lng - path[i - 1]!.lng) * cos);
    }
    return s * 111;
};
const appendLegPath = (
    out: Array<{ lat: number; lng: number }>,
    from: { lat: number; lng: number },
    to: { lat: number; lng: number },
    leg?: ChronicleLeg,
): boolean => {
    let path: Array<{ lat: number; lng: number }> | null = null;
    try {
        if (leg) path = buildChronicleLeg(from, to, leg);
        if (!path || path.length < 2) path = findPathFromPoint(from, to);
    } catch {
        path = null;
    }
    if (!path || path.length < 2) return false;
    if (out.length === 0) out.push(path[0]!);
    for (let i = 1; i < path.length; i++) out.push(path[i]!);
    return true;
};
/**
 * 🔴 [2026-11-28] 挂屏间距按行军折线路网实测（战略播报据点挂屏-单一口径 §一.5／§二）
 * 返回各播报点指定经过次序的累计 km，末项追加战场累计。
 */
const marchCumKmAtAnchors = (
    anchors: readonly ChronicleStrategicAnchor[],
    battle: Pick<NonNullable<ChronicleMainlineEvent['battle']>, 'routeVia' | 'routeFinalLeg'>,
    field: { lat: number; lng: number },
): number[] | null => {
    const path: Array<{ lat: number; lng: number }> = [];
    let cur = { lat: anchors[0]!.lat, lng: anchors[0]!.lng };
    path.push(cur);
    for (const v of battle.routeVia ?? []) {
        const to = { lat: v.lat, lng: v.lng };
        if (!appendLegPath(path, cur, to, v.leg as ChronicleLeg | undefined)) return null;
        cur = to;
    }
    if (!appendLegPath(path, cur, field, battle.routeFinalLeg as ChronicleLeg | undefined)) return null;
    const cum: number[] = [0];
    for (let i = 1; i < path.length; i++) {
        const cos = Math.cos((path[i]!.lat * Math.PI) / 180);
        const seg = Math.hypot(path[i]!.lat - path[i - 1]!.lat, (path[i]!.lng - path[i - 1]!.lng) * cos) * 111;
        cum.push(cum[i - 1]! + seg);
    }
    // 过点才播约 16 km；首次进入该半径即记累计里程
    const REACH_DEG = 16 / 111;
    const firstReachKm = (lat: number, lng: number): number | null => {
        for (let i = 0; i < path.length; i++) {
            if (Math.hypot(path[i]!.lat - lat, path[i]!.lng - lng) <= REACH_DEG) return cum[i]!;
        }
        return null;
    };
    const out: number[] = [];
    for (const a of anchors) {
        const index = a.passage === undefined ? undefined : findStrategicAnchorPass(
            path.map((point) => havKm(point, a)),
            a.passage,
        );
        const k = index === undefined ? firstReachKm(a.lat, a.lng) : cum[index];
        if (k == null) return null;
        out.push(k);
    }
    out.push(cum[cum.length - 1]!); // 战场终点
    return out;
};
const resolveScriptLeg = (
    eid: string,
    leg: { mode: 'land' | 'sea'; hops?: string[] } | undefined,
    errors: string[],
    year?: number,
) => {
    if (!leg) return undefined;
    const hops: Array<{ id: string; name: string; lat: number; lng: number }> = [];
    for (const token of leg.hops ?? []) {
        const c = cityById.get(token) ?? cityByName.get(token);
        if (!c) {
            errors.push(`${eid} 路线跳点「${token}」不在库`);
            continue;
        }
        hops.push({ id: c.id, name: (year !== undefined && cityNameInYear(c.id, year)) || c.name, lat: c.lat, lng: c.lng });   // 跳点名同站名，取当年年代名
    }
    return { mode: leg.mode, hops };
};
const anchorYearWarnings: string[] = [];
const fieldAnchorIgnored: string[] = [];

// 播放顺序与章幕：按 61 章按史实日期重排切分表（2026-11-17 起）；编排细节（路线、出发点、胜方等）仍取导演编排表
const SPLIT = '剧本模式/99_GG任务与交付/主线61章切分表_按史实日期重排_2026-11-16.json';
const split = JSON.parse(readFileSync(SPLIT, 'utf-8')) as {
    幕: Record<string, string>;
    order: string[];
    chapters: { 章: number; 幕: number; 标题: string; 场数?: number; 起年?: number; 止年?: number; events: string[] }[];
};
const scriptById = new Map(CHRONICLE_SCRIPT.map((s) => [s.eventId, s]));
for (const id of split.order) if (!scriptById.has(id)) errors.push(`${id} 在切分表里但不在导演编排表`);
for (const id of scriptById.keys()) if (!split.order.includes(id)) errors.push(`${id} 在导演编排表里但不在切分表`);
const chapterById = new Map<string, ChronicleMainlineEvent['chapter']>();
let lastAct = 0;
for (const c of split.chapters) {
    c.events.forEach((id, k) => chapterById.set(id, {
        no: c.章, title: c.标题, act: c.幕, actTitle: split.幕[String(c.幕)] ?? '',
        first: k === 0, actFirst: k === 0 && c.幕 !== lastAct,
    }));
    lastAct = c.幕;
}
const orderedScript = split.order.map((id) => scriptById.get(id)).filter((s): s is NonNullable<typeof s> => !!s);

// 🔴 [2026-11-18] 战后据点修正（GG/AA 史料核查 → CC 定案）：after＝改原有被攻城的战后归属；extra＝战后另外易手的据点
type CityFix = { cityId?: string; before?: string; after?: string; extra?: { cityId: string; after: string }[] };
const cityFixes = new Map<string, CityFix>();
for (const f of readdirSync('tools/chronicle').filter((n) => /^fix-gg-tactical-city-\d+[a-z]?\.json$/.test(n)).sort()) {
    const j = JSON.parse(readFileSync(`tools/chronicle/${f}`, 'utf-8')) as { city?: Record<string, CityFix> };
    for (const [id, fx] of Object.entries(j.city ?? {})) cityFixes.set(id, fx);
}

// 史实战场天气与夜战标注（GG 交付表，存在即合入，未交付时静默跳过）
const VALID_WEATHERS = new Set<WeatherKind>([
    'SEA_STORM', 'MONSOON_SQUALL', 'DRIZZLE_MIST', 'SEA_FOG',
    'SNOW', 'BLIZZARD', 'SANDSTORM', 'GALE', 'FREEZE', 'HEATWAVE',
]);
type WeatherTag = { weather?: WeatherKind | null; isNight?: boolean };
const weatherTags = new Map<string, WeatherTag>();
const WEATHER_TAG_PATH = '剧本模式/99_GG任务与交付/主线1022场_战场天气与夜战标注.json';
if (existsSync(WEATHER_TAG_PATH)) {
    const raw = JSON.parse(readFileSync(WEATHER_TAG_PATH, 'utf-8')) as
        | { events?: Record<string, WeatherTag> | Array<WeatherTag & { eventId?: string; id?: string }> }
        | Array<WeatherTag & { eventId?: string; id?: string }>;
    const list = Array.isArray(raw) ? raw : Array.isArray(raw.events) ? raw.events : null;
    if (list) {
        for (const item of list) {
            const id = item.eventId ?? item.id;
            if (!id) continue;
            if (item.weather && !VALID_WEATHERS.has(item.weather)) errors.push(`${id} 非法天气枚举：${item.weather}`);
            weatherTags.set(id, { weather: item.weather ?? null, isNight: item.isNight === true });
        }
    } else if (raw && !Array.isArray(raw) && raw.events && typeof raw.events === 'object') {
        for (const [id, item] of Object.entries(raw.events)) {
            if (item.weather && !VALID_WEATHERS.has(item.weather)) errors.push(`${id} 非法天气枚举：${item.weather}`);
            weatherTags.set(id, { weather: item.weather ?? null, isNight: item.isNight === true });
        }
    }
}

const seaApproachBuilder = await SeaApproachBuilder.create();

const out: ChronicleMainlineEvent[] = [];
for (const s of orderedScript) {
    const e = events.get(s.eventId);
    if (!e) { errors.push(`${s.eventId} 不在编年史 json`); continue; }
    if (!generals.has(s.leadGeneralId)) errors.push(`${s.eventId} 随行主将 ${s.leadGeneralId} 不在库`);
    const year = Number(e['年份year']);
    const lat = Number(e['纬度lat']);
    const lng = Number(e['经度lng']);
    const wtag = weatherTags.get(s.eventId);
    // 🔴 [2026-11-27 定稿 R3.1] restart / yearGapRestart 永久废除；残留即报错
    if ((s as { restart?: unknown }).restart) {
        errors.push(`${s.eventId} 导演表残留 restart（已废除，同将续行靠途经点，禁止断开）`);
    }
    const ev: ChronicleMainlineEvent = {
        id: s.eventId,
        baton: s.baton,
        year,
        season: SEASON[e['季节']] ?? 0,
        title: e['事件名称'],
        kind: s.kind,
        place: { name: e['战场地点'], lat, lng },
        leadGeneralId: s.leadGeneralId,
        ...(s.leadFactionId ? { leadFactionId: s.leadFactionId } : {}),
        strategic: (e['战略播报'] ?? '').split(/\r?\n/).map((p) => p.trim()).filter(Boolean),
        tactical: [e['战术播报']].filter(Boolean),
        ...(Array.isArray(e['转场播报'])
            ? (() => {
                const arr = e['转场播报'].map((s: unknown) => String(s ?? '').trim()).filter(Boolean);
                return arr.length ? { bridge: arr } : {};
            })()
            : typeof e['转场播报'] === 'string' && e['转场播报'].trim()
                ? { bridge: e['转场播报'].split(/\r?\n+/).map((s: string) => s.trim()).filter(Boolean) }
                : {}),
        source: e['一手史料出处'],
        ...(chapterById.get(s.eventId) ? { chapter: chapterById.get(s.eventId) } : {}),
        ...(wtag?.weather ? { weatherKind: wtag.weather } : {}),
        ...(wtag?.isNight ? { isNightBattle: true } : {}),
        ...(s.fromPrevField ? { fromPrevField: true as const } : {}),
        ...(typeof s.warDurationSeasons === 'number' && s.warDurationSeasons > 0
            ? { warDurationSeasons: Math.floor(s.warDurationSeasons) }
            : {}),
    };
    // 🔴 [2026-11-27 R2.3] leadFactionId：须在库；同将易帜禁止 fromPrevField
    // 🔴 [2026-11-27 第30轮] 闸1：废 //易帜 注释通行证 → leadFactionRegistry 强制登记
    const hardHits: GateHit[] = [];
    if (s.leadFactionId) {
        if (!factionName.has(s.leadFactionId)) errors.push(`${s.eventId} leadFactionId ${s.leadFactionId} 不在库`);
        if (s.fromPrevField) errors.push(`${s.eventId} 同将易帜（leadFactionId）禁止 fromPrevField，须原地换装续行`);
        hardHits.push(...checkLeadFactionGate({
            eventId: s.eventId,
            leadFactionId: s.leadFactionId,
            leadGeneralId: s.leadGeneralId,
            chapterNo: chapterById.get(s.eventId)?.no,
        }));
    }
    if (s.kind !== 'battle' && s.kind !== 'narrative') errors.push(`${s.eventId} kind 非法：${String(s.kind)}`);
    const scriptRouteVia = s.route?.length
        ? s.route.map((w) => ({
            // 站名取当年年代名（2026-12-03 主人「嘉峪关和酒泉是一个地方」：前99 途经站曾显示嘉峪关）
            name: (cityByName.get(w.name) && cityNameInYear(cityByName.get(w.name)!.id, year)) || w.name,
            lat: w.lat,
            lng: w.lng,
            ...(w.leg ? { leg: resolveScriptLeg(s.eventId, w.leg, errors, year) } : {}),
        }))
        : undefined;
    // 🔴 [2026-12-02 主人「所有叙事事件必须有行军」] 叙事场：出发据点＋途经＋抵达进占，运行时沿路开到 place、念完改旗再推进
    if (s.kind === 'narrative') {
        const from = s.from ?? generals.get(s.leadGeneralId);
        if (!from || !cityIds.has(from)) errors.push(`${s.eventId} 叙事场出发据点 ${from} 不在库`);
        if (!s.occupyAfter) errors.push(`${s.eventId} 叙事场必须行军：缺抵达进占据点 occupyAfter`);
        else {
            if (!realCityIds.has(s.occupyAfter.cityId)) errors.push(`${s.eventId} 叙事场抵达据点 ${s.occupyAfter.cityId} 不是真实据点`);
            if (!factionName.has(s.occupyAfter.after) && s.occupyAfter.after !== 'panshu') errors.push(`${s.eventId} 叙事场抵达归属势力 ${s.occupyAfter.after} 不在库`);
        }
        if (from) ev.chronicleFrom = from;
        if (scriptRouteVia) ev.routeVia = scriptRouteVia;
        if (s.finalLeg) ev.routeFinalLeg = resolveScriptLeg(s.eventId, s.finalLeg, errors, year);
        if (s.occupyAfter) ev.chronicleOccupyAfter = s.occupyAfter;
    }
    if (s.factionEndsAfter) {
        if (!factionName.has(s.factionEndsAfter)) errors.push(`${s.eventId} 收场灭亡势力 ${s.factionEndsAfter} 不在库`);
        ev.factionEndsAfter = s.factionEndsAfter;
    }
    if (s.kind === 'battle') {
        // 🔴 [2026-11-25 主人令] 每个事件都在主库 JSON 明确标注「战役属性」（野战 / 攻城 / 守城 / 海战），
        //    以此为唯一真源决定 isSiege / isNaval / battleCategory，彻底废除「关隘战 && s.city」机械判攻城。
        const rawCat = e['战役属性'] as ChronicleBattleCategory | undefined;
        const VALID_CATS = new Set<ChronicleBattleCategory>(['野战', '攻城', '守城', '海战']);
        if (!rawCat || !VALID_CATS.has(rawCat)) errors.push(`${s.eventId} 缺或非法战役属性：${String(rawCat)}`);
        const battleCategory: ChronicleBattleCategory = (rawCat && VALID_CATS.has(rawCat)) ? rawCat : '野战';
        const isSiege = battleCategory === '攻城' || battleCategory === '守城';
        // 🔴 [2026-11-18] 战后据点修正（GG 史料核查 → CC 定案）：cityId＝换成离战场更近的据点；before/after＝改开战前/战后归属；extra＝战后另外易手
        const fx = cityFixes.get(s.eventId);
        if ((fx?.cityId || fx?.after || fx?.before) && !s.city) errors.push(`${s.eventId} 战后据点修正改 cityId/before/after，但这一场没有被攻城`);
        const city = s.city && (fx?.cityId || fx?.after || fx?.before)
            ? { ...s.city, ...(fx.cityId ? { cityId: fx.cityId } : {}), ...(fx.before ? { before: fx.before } : {}), ...(fx.after ? { after: fx.after } : {}) }
            : s.city;
        // 主人定：跟守方武将守城 → 直接从被守的据点出发（就地守城，不行军）
        // 🔴 [2026-11-27 UU27] 驰援守城（relief）必须保留 from／route，禁止吞掉行军
        const defendsCity = isSiege && s.role === 'defender' && city && !s.relief;
        // 单一真源：出发据点与行军路线全取自编排表（ChronicleDirectorScript.ts）
        let from = defendsCity ? city!.cityId : (s.from ?? generals.get(s.leadGeneralId));
        if (!from || !cityIds.has(from)) errors.push(`${s.eventId} 出发据点 ${from} 不在库`);
        if (s.departTo && !cityIds.has(s.departTo)) errors.push(`${s.eventId} 离队去向据点 ${s.departTo} 不在库`);
        if (s.occupyAfter && !realCityIds.has(s.occupyAfter.cityId)) errors.push(`${s.eventId} 战后进占据点 ${s.occupyAfter.cityId} 不是真实据点`);
        if (s.occupyAfter && !factionName.has(s.occupyAfter.after)) errors.push(`${s.eventId} 战后进占归属势力 ${s.occupyAfter.after} 不在库`);
        if (!s.enemyFactionId || !factionName.has(s.enemyFactionId)) errors.push(`${s.eventId} 对手势力 ${s.enemyFactionId} 不在库`);
        if (s.enemyGeneralId && !generals.has(s.enemyGeneralId)) errors.push(`${s.eventId} 对手武将 ${s.enemyGeneralId} 不在库`);
        if (!s.winner) errors.push(`${s.eventId} 缺史载胜方`);
        if (e['胜方阵营'] && s.winner && e['胜方阵营'] !== s.winner) errors.push(`${s.eventId} 胜方阵营不一致：脚本=${s.winner} vs json=${e['胜方阵营']}`);
        if (isSiege && !s.city) errors.push(`${s.eventId} 攻城战缺被攻据点`);
        if (isSiege && city && !realCityIds.has(city.cityId)) {
            errors.push(`${s.eventId} 攻城/守城目标 ${city.cityId} 不是真实据点（严禁落 bf_* 战场点）`);
        }
        const extra = fx?.extra ?? [];
        for (const c of [city?.cityId, ...extra.map((x) => x.cityId)]) if (c && !cityIds.has(c)) errors.push(`${s.eventId} 据点 ${c} 不在库`);
        for (const f of [city?.before, city?.after, ...extra.map((x) => x.after)]) if (f && !factionName.has(f)) errors.push(`${s.eventId} 归属势力 ${f} 不在库`);
        if (city && extra.some((x) => x.cityId === city.cityId)) errors.push(`${s.eventId} 另外易手的据点和被攻城重复`);
        // 🔴 [2026-11-22 主人令「海战，陆战，都统一为 5000-30000」] 兵力：海战、陆战统一保底 5000、封顶 3 万；
        //    胜方史实兵力 > 败方 → 各按史实后夹取（温泉关：波斯 3 万 对 希腊 7 千）；
        //    胜方 ≤ 败方（以少胜多／相等）→ 双方都取胜方兵力后夹取（桶狭间：史实 3 千 → 双方保底 5 千）。
        const clampTroops = (n: number) => Math.min(TROOPS, Math.max(TROOPS_MIN, Math.round(n)));
        const winnerTroopsRaw = s.troops ?? 10000; // 🔴 [2026-12-11 主人令「推算不出按1万算」]
        const winnerTroops = clampTroops(winnerTroopsRaw);
        let loserTroops = winnerTroops;
        if (s.loserTroops != null && s.winner && s.winner !== 'draw') {
            loserTroops = winnerTroopsRaw > s.loserTroops ? clampTroops(s.loserTroops) : winnerTroops;
        }
        const leadWins = s.winner === (s.role ?? 'attacker');
        const myTroops = s.winner === 'draw' ? winnerTroops : (leadWins ? winnerTroops : loserTroops);
        const enemyTroops = s.winner === 'draw' ? winnerTroops : (leadWins ? loserTroops : winnerTroops);
        const role = s.role ?? 'attacker';
        ev.battleCategory = battleCategory;
        ev.winner = s.winner;
        if (s.tacticalDraw) ev.tacticalDraw = true;
        ev.battle = {
            generalId: s.leadGeneralId,
            battleId: `chron:${s.eventId}`,
            battleName: e['事件名称'],
            battleYear: year,
            battleType: isSiege ? 'siege' : 'field',
            battleCategory,
            role,
            targetName: e['战场地点'],
            ...(isSiege && city ? { targetCityId: city.cityId } : {}),
            ...(city ? { chronicleCity: city } : {}),
            ...(extra.length ? { chronicleCitiesAfter: extra } : {}),
            // 就地守城不行军：守方守城时途经点一律不写；路线与走法全取自编排表单一真源
            ...(!defendsCity && scriptRouteVia ? { routeVia: scriptRouteVia } : {}),
            ...(!defendsCity && s.finalLeg
                ? { routeFinalLeg: resolveScriptLeg(s.eventId, s.finalLeg, errors, year) }
                : {}),
            chronicleFrom: from,
            ...(s.departTo ? { chronicleDepartTo: s.departTo } : {}),
            ...(s.occupyAfter ? { chronicleOccupyAfter: s.occupyAfter } : {}),
            ...(s.leadFactionId ? { leadFactionId: s.leadFactionId } : {}),
            targetLat: lat,
            targetLng: lng,
            myTroops,
            enemyFactionId: s.enemyFactionId ?? '',
            enemyFactionName: factionName.get(s.enemyFactionId ?? '') ?? '',
            ...(s.enemyGeneralId ? { enemyGeneralId: s.enemyGeneralId } : {}),
            enemyTroops,
            ...(wtag?.weather ? { weatherKind: wtag.weather } : {}),
            ...(wtag?.isNight ? { isNightBattle: true } : {}),
            introLines: [],
        };
    }
    // 🔴 [2026-11-25 主人令] 海战唯一口径以事件「战役属性 === '海战'」为准（与水陆像素无关）；此处仅为外海／近海／海峡／河口场次挂接 NavalBattleParams 的水面坐标与纯水进场折线。
    //    2026-12-25：大江／大湖水战（14 场）沿陆路走到江边，战场坐标取参数表里的江心、湖面，不生成海洋 seaApproach。
    const naval = ev.battleCategory === '海战' ? NAVAL_BATTLE_PARAMS.find((p) => p.eventId === s.eventId) : undefined;
    if (naval && ev.battle && isInlandWater(naval)) {
        ev.battle.targetLat = naval.waterLat;
        ev.battle.targetLng = naval.waterLng;
        ev.place = { ...ev.place, lat: naval.waterLat, lng: naval.waterLng };
    } else if (naval && ev.battle && ev.battle.battleType === 'field') {
        ev.battle.targetLat = naval.waterLat;
        ev.battle.targetLng = naval.waterLng;
        ev.place = { ...ev.place, lat: naval.waterLat, lng: naval.waterLng };
        const f = ev.battle.routeFinalLeg;
        const hops = f?.mode === 'sea' ? f.hops : [];
        const lastHopId = hops.length ? hops[hops.length - 1].id : undefined;
        const fromCityObj = ev.battle.chronicleFrom ? cityById.get(ev.battle.chronicleFrom) : undefined;
        const fromPortHint = lastHopId ?? (fromCityObj?.isPort ? fromCityObj.id : undefined);
        const seaApproach = seaApproachBuilder.build({ lat: naval.waterLat, lng: naval.waterLng }, fromPortHint);
        if (!seaApproach) errors.push(`${s.eventId} ${ev.title} 无法生成纯水海战进场折线`);
        ev.battle.routeFinalLeg = { mode: 'sea', hops, ...(seaApproach ? { seaApproach } : {}) };
    } else if (
        // 🔴 [2026-11-22 主人定方案 A] 跨海抢滩登陆的滨海陆地战场（如马拉松之战）：
        //    不污染正式港口海路网（VectorSeaRouteData 仅连 isPort 港口），在导表期生成从海路直抵滩头的纯水登陆折线（landing: true），
        //    避免运行时 nearestPortId 误绕至对岸港口（雅典）导致战略绕路、战术攻守方位翻转。
        // 🔴 [2026-11-27 第30轮] 仅 evt_0072／evt_0084 抢滩 landing；evt_0118 已回攻城，不走 landing
        (s.eventId === 'evt_0072' || s.eventId === 'evt_0084')
        && ev.battle
        && ev.battle.battleType === 'field'
        && ev.battle.routeFinalLeg?.mode === 'sea'
    ) {
        const f = ev.battle.routeFinalLeg;
        const hops = f.hops ?? [];
        const lastHopId = hops.length ? hops[hops.length - 1].id : undefined;
        const lastViaName = ev.battle.routeVia?.at(-1)?.name;
        const lastViaCity = lastViaName ? cityByName.get(lastViaName) : undefined;
        const fromCityObj = ev.battle.chronicleFrom ? cityById.get(ev.battle.chronicleFrom) : undefined;
        const fromPortHint = lastHopId
            ?? (lastViaCity?.isPort ? lastViaCity.id : undefined)
            ?? (fromCityObj?.isPort ? fromCityObj.id : undefined);
        const preferEdge = s.eventId === 'evt_0084'
            ? (['city_tiluo', 'city_miletus'] as const)
            : undefined;
        const seaApproach = seaApproachBuilder.build(
            { lat: ev.battle.targetLat, lng: ev.battle.targetLng },
            fromPortHint,
            preferEdge,
        );
        if (!seaApproach) errors.push(`${s.eventId} ${ev.title} 无法生成纯水抢滩登陆折线`);
        ev.battle.routeFinalLeg = {
            mode: 'sea',
            hops,
            ...(seaApproach ? { seaApproach: { ...seaApproach, landing: true } } : {}),
        };
    }
    // 🔴 [2026-11-27 UU26] R5.2 站名硬报错：routeVia 每一站必须解析到库内 city_*／bf_*（含年代名）
    const evRouteVia = ev.battle?.routeVia ?? ev.routeVia;
    const evFromId = ev.battle?.chronicleFrom ?? ev.chronicleFrom;
    if (evRouteVia?.length) {
        for (const v of evRouteVia) {
            if (!v?.name) continue;
            if (!cityByName.has(v.name)) {
                errors.push(`${s.eventId} R5.2 途经站「${v.name}」不在库`);
            }
        }
    }
    // 🔴 [2026-11-27 UU27] 门禁②③④（用 ev.battle，本段在 kind 块外）
    {
        const fromId = evFromId;
        const cat = (ev.battleCategory ?? ev.battle?.battleCategory ?? e['战役属性']) as string | undefined;
        const siege = cat === '攻城' || cat === '守城';
        const targetId = ev.battle?.targetCityId ?? ev.battle?.chronicleCity?.cityId;
        const fieldLat = ev.battle?.targetLat ?? ev.place?.lat;
        const fieldLng = ev.battle?.targetLng ?? ev.place?.lng;
        const checkFounded = (label: string, cid: string | undefined) => {
            if (!cid) return;
            const c = cityById.get(cid);
            if (!c || c.type === 'pass') return;
            const fy = CITY_FOUNDED_YEAR[cid];
            if (typeof fy === 'number' && fy > year) {
                errors.push(`${s.eventId} ${label}「${c.name}」(${cid}) 建城年 ${fy} 晚于事件年 ${year}`);
            }
        };
        // 出发据点硬闸；途经站／leg.hops 建城年存量未清 → 本轮仅 warn（硬闸会整库红，待 BB 逐条清）
        checkFounded('出发据点', fromId);
        for (const v of evRouteVia ?? []) {
            const c = cityByName.get(v.name);
            if (!c || c.type === 'pass') continue;
            const fy = CITY_FOUNDED_YEAR[c.id];
            if (typeof fy === 'number' && fy > year) {
                console.warn(`⚠ ${s.eventId} 途经「${v.name}」(${c.id}) 建城年 ${fy} 晚于事件年 ${year}`);
            }
        }
        const title = String(e['事件名称'] ?? ev.title ?? '');
        if (/围城|攻城|破城|陷落/.test(title) && cat === '野战') {
            errors.push(`${s.eventId} 标题「${title}」暗示攻守城，但战役属性为野战`);
        }
        if (/会战/.test(title) && (cat === '攻城' || cat === '守城')) {
            errors.push(`${s.eventId} 标题「${title}」暗示野战会战，但战役属性为${cat}`);
        }
        if (/海战/.test(title) && cat && cat !== '海战') {
            errors.push(`${s.eventId} 标题「${title}」暗示海战，但战役属性为${cat}`);
        }
        if (siege && targetId) {
            const tc = cityById.get(targetId);
            if (tc && Number.isFinite(fieldLat) && Number.isFinite(fieldLng)) {
                const d = havKm(tc, { lat: fieldLat!, lng: fieldLng! });
                if (d > 50) {
                    errors.push(`${s.eventId} 攻守城目标「${tc.name}」距战场 ${d.toFixed(1)} km > 50`);
                }
            }
        }
    }
    // 🔴 [2026-11-26 定案] 战略播报挂屏 · docs/02-design/systems/战略播报据点挂屏-单一口径-2026-11-26.md
    //    只许：开拔 ＋ 真实途经据点名；禁止战场、禁止等距；相邻>700km 且距战场>500km；建城年≤事件年（R7.4 跳过 pass）；未填＝单屏
    const anchorRaw = typeof e['战略锚点'] === 'string' ? e['战略锚点'].trim() : '';
    if (anchorRaw) {
        const tokens = anchorRaw.split(/[;；]/).map((t) => t.trim()).filter(Boolean);
        const banned = tokens.filter((t) => t === '战场' || t === '等距');
        if (banned.length) {
            // 战场／等距＝旧口径脏数据：不生成 strategicAnchors
            // 🔴 第一幕（年≤前195）已按 2026-11-26 定案清完 → 硬报错；后幕未清完仅登记，避免堵导入
            const msg = `${s.eventId} ${ev.title} 战略锚点含禁词「${[...new Set(banned)].join('、')}」（原：${anchorRaw}）`;
            fieldAnchorIgnored.push(msg);
            const act1Cleared = year <= -195;
            if (gateAll || (act1Cleared && BROADCAST_GATE_EVENTS.has(s.eventId))) errors.push(msg);
        } else {
        const resolved: ChronicleStrategicAnchor[] = [];
        for (const t of tokens) {
            if (t === '开拔') {
                const c = evFromId ? cityById.get(evFromId) : undefined;
                if (!c) { errors.push(`${s.eventId} 战略锚点「开拔」查不到出发据点`); continue; }
                // 🔴 [2026-11-27 R6.1] 同将续行／fromPrevField：开拔坐标用上一战场实起，不用过期 from 城（间距门槛对齐实测）
                const prevEv = out.length ? out[out.length - 1] : undefined;
                const continuesPreviousMarch = prevEv
                    && (prevEv.leadGeneralId === s.leadGeneralId || s.fromPrevField);
                const occupation = continuesPreviousMarch ? prevEv.battle?.chronicleOccupyAfter : undefined;
                const occupiedCity = occupation ? cityById.get(occupation.cityId) : undefined;
                const chainStart = occupiedCity ?? (continuesPreviousMarch ? prevEv.place : undefined);
                resolved.push({
                    kind: 'depart',
                    // 名字跟坐标走：续行从上一战场开拔就叫上一战场；据点名同挂点一样取当年年代名（2026-12-03：前129 居庸塞曾显示成居庸关）
                    name: (occupiedCity ? cityNameInYear(occupiedCity.id, year) || occupiedCity.name : undefined)
                        ?? (continuesPreviousMarch ? prevEv.place?.name : undefined) ?? (cityNameInYear(c.id, year) || c.name),
                    lat: chainStart?.lat ?? c.lat,
                    lng: chainStart?.lng ?? c.lng,
                });
            } else {
                const passageMatch = /^(.+)@([1-9]\d*)$/.exec(t);
                const cityName = passageMatch?.[1] ?? t;
                const passage = passageMatch ? Number(passageMatch[2]) : undefined;
                const c = cityByName.get(cityName);
                if (!c) { errors.push(`${s.eventId} 战略锚点据点「${t}」不在库`); continue; }
                // 建城年闸：挂点城不得晚于事件年；R7.4 跳过 pass 险要关隘类
                // 🔴 [2026-11-27 UU26] R7.4 建城年硬检查已开闸（全场硬报错，不再软警告）
                const foundedYear = CITY_FOUNDED_YEAR[c.id];
                if (c.type !== 'pass' && typeof foundedYear === 'number' && foundedYear > year) {
                    errors.push(`${s.eventId} 战略锚点「${t}」(${c.id}) 建城年 ${foundedYear} 晚于事件年 ${year}`);
                }
                // 挂点显示优先用锚点原文／当年年代名（AA：八剌沙衮对齐）
                const eraNm = cityNameInYear(c.id, year);
                resolved.push({ kind: 'city', name: eraNm || cityName, lat: c.lat, lng: c.lng, ...(passage === undefined ? {} : { passage }) });
            }
        }
        if (resolved.length !== ev.strategic.length) {
            errors.push(`${s.eventId} 战略锚点 ${resolved.length} 个 ≠ 战略播报 ${ev.strategic.length} 屏`);
        } else if (resolved[0].kind !== 'depart') {
            errors.push(`${s.eventId} 战略锚点首项必须是「开拔」`);
        } else {
            // 🔴 [2026-11-27 UU27／2026-11-28] 门禁①：多屏挂点相邻 >700 km、末挂点距战场 >500 km
            //    按挂屏单一口径 §一.5／§二：路网实测不达标直接挡导入；寻路失败时的直线值只作诊断。
            const routeSrc = ev.battle ?? (ev.kind === 'narrative' ? ev : undefined);
            if (resolved.length >= 2 && routeSrc && Number.isFinite(lat) && Number.isFinite(lng)) {
                const field = { lat, lng };
                const cum = marchCumKmAtAnchors(resolved, routeSrc, field);
                if (!cum && resolved.some((anchor) => anchor.passage !== undefined)) {
                    errors.push(`${s.eventId} 无法在行军路线定位指定经过次序的播报点`);
                } else if (!cum || cum.length !== resolved.length + 1) {
                    // 寻路失败才回退直线，并标明口径，避免再把弧线行军误报成不过线
                    for (let i = 1; i < resolved.length; i++) {
                        const a = resolved[i - 1]!, b = resolved[i]!;
                        const km = havKm(a, b);
                        if (km <= 700) {
                            const msg = `${s.eventId} 挂点「${a.name}→${b.name}」路网寻路失败，直线 ${km.toFixed(0)} km，无法确认路网间距 > 700`;
                            if (gateAll) errors.push(msg); else console.warn(`⚠ ${msg}`);
                        }
                    }
                    const last = resolved[resolved.length - 1]!;
                    const fieldKm = havKm(last, field);
                    if (fieldKm <= 500) {
                        const msg = `${s.eventId} 末挂点「${last.name}」路网寻路失败，直线距战场 ${fieldKm.toFixed(0)} km，无法确认路网距离 > 500`;
                        if (gateAll) errors.push(msg); else console.warn(`⚠ ${msg}`);
                    }
                } else {
                    for (let i = 1; i < resolved.length; i++) {
                        const a = resolved[i - 1]!, b = resolved[i]!;
                        const km = cum[i]! - cum[i - 1]!;
                        if (km <= 700) {
                            const msg = `${s.eventId} 挂点「${a.name}→${b.name}」路网间距 ${km.toFixed(0)} km，须 > 700`;
                            errors.push(msg);
                        }
                    }
                    const last = resolved[resolved.length - 1]!;
                    const fieldKm = cum[cum.length - 1]! - cum[resolved.length - 1]!;
                    if (fieldKm <= 500) {
                        const msg = `${s.eventId} 末挂点「${last.name}」路网距战场 ${fieldKm.toFixed(0)} km，须 > 500`;
                        errors.push(msg);
                    }
                }
            }
            ev.strategicAnchors = resolved;
        }
        }
    }
    if (gateAll || BROADCAST_GATE_EVENTS.has(s.eventId)) {
        ev.strategic.forEach((seg, i) => errors.push(...checkBroadcastScreen(`${s.eventId} 战略第${i + 1}屏`, seg, year)));
    }
    if (gateAll || BROADCAST_GATE_EVENTS.has(s.eventId) || BROADCAST_GATE_TACTICAL_ONLY.has(s.eventId)) {
        ev.tactical.forEach((seg, i) => errors.push(...checkBroadcastScreen(`${s.eventId} 战术${ev.tactical.length > 1 ? `第${i + 1}屏` : ''}`, seg, year)));
    }
    // [2026-11-27 第30轮] 闸2／4／5
    hardHits.push(...checkFlagClaimBriefingGate({
        eventId: s.eventId,
        leadFactionId: s.leadFactionId,
        leadGeneralId: s.leadGeneralId,
        strategic: ev.strategic,
        tactical: ev.tactical,
        chapterNo: chapterById.get(s.eventId)?.no,
    }));
    hardHits.push(...checkDefendRemoteFromGate({
        eventId: s.eventId,
        role: s.role,
        relief: s.relief,
        from: ev.battle?.chronicleFrom,
        targetCityId: ev.battle?.chronicleCity?.cityId ?? ev.battle?.targetCityId,
        battleCategory: ev.battleCategory,
    }));
    hardHits.push(...checkNavalParamsGate({
        eventId: s.eventId,
        battleCategory: ev.battleCategory,
    }));
    hardHits.push(...checkSeaApproachNearEmptyCityGate({
        eventId: s.eventId,
        year,
        seaApproach: ev.battle?.routeFinalLeg && 'seaApproach' in ev.battle.routeFinalLeg
            ? (ev.battle.routeFinalLeg as { seaApproach?: { coords?: Array<{ lat: number; lng: number }> } }).seaApproach
            : undefined,
        skipCityIds: ev.battle?.chronicleCity?.cityId ? [ev.battle.chronicleCity.cityId] : undefined,
    }));
    {
        const part = partitionHits(hardHits);
        errors.push(...part.errors);
        for (const w of part.warns) hardGateWarns.push(w);
    }

    out.push(ev);
}
// 🔴 2026-11-16 主人令：编年史必须严格按历史先后，不许倒叙——年份倒退一律算导入错误
for (let k = 1; k < out.length; k++) {
    const a = out[k - 1], b = out[k];
    if (b.year < a.year) errors.push(`时序倒退：${a.id} ${a.title}（${a.year}）→ ${b.id} ${b.title}（${b.year}）`);
}
if (out.length && epilogue) out[out.length - 1].tactical.push(epilogue);
if (anchorYearWarnings.length) {
    console.warn(
        `⚠ 未定稿旧章战略锚点建城年晚于事件年（共 ${anchorYearWarnings.length} 处，待逐章重选）：\n`
        + anchorYearWarnings.slice(0, 10).map((x) => '  ' + x).join('\n')
        + (anchorYearWarnings.length > 10 ? `\n  ... 其余 ${anchorYearWarnings.length - 10} 处略` : ''),
    );
}
if (fieldAnchorIgnored.length) {
    console.warn(`ℹ 含「战场」占位已视作不挂点（共 ${fieldAnchorIgnored.length} 场）`);
}
if (hardGateWarns.length) {
    console.warn(`⚠ 第30轮硬门禁 WARN（共 ${hardGateWarns.length} 处，未封章存量）：\n` + hardGateWarns.slice(0, 30).map((x) => '  ' + x).join('\n') + (hardGateWarns.length > 30 ? `\n  ... 其余 ${hardGateWarns.length - 30} 处略` : ''));
}
if (errors.length) {
    console.error('导入失败：\n' + errors.map((x) => '  ' + x).join('\n'));
    process.exit(1);
}
if (prologue) {
    const openingSrc = readFileSync(OPENING_OUT, 'utf-8');
    const nextOpening = openingSrc.replace(
        /(export const CHRONICLE_OPENING_PROLOGUE =\s*)'[^']*';/,
        `$1${JSON.stringify(prologue).replace(/^"|"$/g, "'")};`,
    );
    if (nextOpening !== openingSrc) {
        try {
            writeFileSync(OPENING_OUT, nextOpening, 'utf-8');
        } catch (error) {
            throw new Error(`无法写入 ${OPENING_OUT}（可能被编辑器占用）。请关闭占用该文件的程序后重试：${String(error)}`);
        }
    }
}
const header = `/* 自动生成，勿手改：tools/chronicle/import-mainline.mts ← 编年史 json ＋ ChronicleDirectorScript.ts */\n`
    + `import type { ChronicleMainlineEvent } from './ChronicleTypes';\n\n`
    + `export const CHRONICLE_MAINLINE: readonly ChronicleMainlineEvent[] = `;
const tmpOut = `${OUT}.tmp`;
writeFileSync(tmpOut, header + JSON.stringify(out, null, 4) + ';\n', 'utf-8');
renameSync(tmpOut, OUT);
console.log(`已生成 ${OUT}：${out.length} 场（单段战略 ${out.filter((x) => x.strategic.length === 1).length}、双段战略 ${out.filter((x) => x.strategic.length === 2).length}）`);

// ── B2：61 章定稿只读快照（与全库同文；末场收官仍单独在顶栏，不并进战术正文）──
const quotaRows = existsSync(QUOTA_SRC)
    ? (JSON.parse(readFileSync(QUOTA_SRC, 'utf-8')) as { id: string; 公历决战日?: string }[])
    : [];
const quotaById = new Map(quotaRows.map((r) => [r.id, r]));
const today = new Date();
const ymd = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
const snapshot = {
    说明: `主线 ${out.length} 场 · 纯九幕 ${split.chapters.length} 章审读快照（第 1 幕 8 章、第 2 幕 5 章已定稿锁库；第 3–9 幕已按九幕方案 B 切入，待逐幕精修播报与按需微调；自动生成，勿手改）。正文真源＝引擎全库；本文件由 tools/chronicle/import-mainline.mts 导出，与 ChronicleMainline.generated.ts 同源。禁止手改；改播报只改全库后重跑 import。`,
    日期: ymd,
    生成器: 'tools/chronicle/import-mainline.mts',
    禁手改: true,
    幕: split.幕,
    章: split.chapters.map((c) => ({
        章: c.章,
        幕: c.幕,
        标题: c.标题,
        场数: c.events.length,
        起年: c.起年,
        止年: c.止年,
    })),
    全书收官播报: epilogue || undefined,
    events: out.map((ev, k) => {
        const raw = events.get(ev.id);
        const ch = ev.chapter;
        const q = quotaById.get(ev.id);
        return {
            新序号: k + 1,
            id: ev.id,
            章: ch?.no,
            章名: ch?.title,
            幕: ch?.act,
            幕名: ch?.actTitle,
            公历决战日: q?.公历决战日 ?? '',
            年份: ev.year,
            季节: SEASON_NAME[ev.season] ?? raw?.['季节'] ?? '',
            战役属性: ev.battleCategory ?? '野战',
            战略播报: [...ev.strategic],
            ...(ev.strategicAnchors?.length
                ? {
                    战略锚点: ev.strategicAnchors.map((a) => (a.kind === 'city' ? `${a.name ?? '?'}${a.passage === undefined ? '' : `@${a.passage}`}` : a.kind === 'depart' ? '开拔' : a.kind === 'field' ? '战场' : '等距')),
                }
                : {}),
            // 战术正文取全库原文；收官播报只在顶栏，不塞进末场战术（避免审读稿与全库「战术」字段表象差）
            战术播报: raw?.['战术播报'] ?? ev.tactical[0] ?? '',
        };
    }),
};
const snapTmp = `${SNAPSHOT_OUT}.tmp`;
writeFileSync(snapTmp, JSON.stringify(snapshot, null, 2) + '\n', 'utf-8');
renameSync(snapTmp, SNAPSHOT_OUT);
console.log(`已生成只读审读快照 ${SNAPSHOT_OUT}：${snapshot.events.length} 场（禁手改）`);

// ── UU14／BB 提／CC 核：两项软检查（只报告、不阻断）─────────────────────────
{
    const viaRe = /(途经|经过|取道)([\u4e00-\u9fff]{1,8})|(?<![途经已曾经不未])经([\u4e00-\u9fff]{2,8})/g;
    const softVia: string[] = [];
    const softEra: string[] = [];
    // 年代名 → [{cityId, fromYear}]（仅收录出现在 CITY_NAME_BY_ERA 的专名）
    const eraNameIndex = new Map<string, Array<{ cityId: string; fromYear: number }>>();
    for (const [cid, segs] of Object.entries(CITY_NAME_BY_ERA)) {
        for (const [fromYear, name] of segs) {
            if (!eraNameIndex.has(name)) eraNameIndex.set(name, []);
            eraNameIndex.get(name)!.push({ cityId: cid, fromYear });
        }
    }
    // 按字长降序，避免短名误伤
    const eraNames = [...eraNameIndex.keys()].sort((a, b) => b.length - a.length);
    for (const ev of out) {
        // 定稿 R6.1：单屏允许 1 处关键途经地；≥2 处才软提示
        if (ev.strategic.length === 1) {
            const seg = ev.strategic[0] ?? '';
            viaRe.lastIndex = 0;
            const found: string[] = [];
            let m: RegExpExecArray | null;
            while ((m = viaRe.exec(seg))) {
                const hit = m[0];
                if (/^经(济|常|过|历|年|受|得|手|略|营|典|纶|费|度|验|管|由|纬|纶)/.test(hit)) continue;
                found.push(hit);
            }
            if (found.length >= 2) softVia.push(`${ev.id} 1屏途经表述 ${found.length} 处：${found.join('、')}`);
        }
        const year = ev.year;
        const blob = [...ev.strategic, ...ev.tactical].join('\n');
        // UU16／BB：只报「年代名表里有、但该年尚未启用或已弃用」的专名；表外名不报。
        // 任一城该年仍用此名 → 不算错（州郡县通称与当年分段重合时也不报）。
        for (const name of eraNames) {
            if (!blob.includes(name)) continue;
            const owners = eraNameIndex.get(name)!;
            const activeSomewhere = owners.some(({ cityId }) => cityNameInYear(cityId, year) === name);
            if (activeSomewhere) continue;
            softEra.push(`${ev.id} 年${year} 文用「${name}」→年代名表该年未启用或已弃用`);
        }
    }
    const softPath = '剧本模式/99_GG任务与交付/UU交付_播报软检查_经途经与年代名_2026-11-26.json';
    const previous = existsSync(softPath) ? JSON.parse(readFileSync(softPath, 'utf8')) as { softVia?: string[]; softEra?: string[] } : null;
    const unchanged = Array.isArray(previous?.softVia)
        && Array.isArray(previous?.softEra)
        && JSON.stringify(previous.softVia) === JSON.stringify(softVia)
        && JSON.stringify(previous.softEra) === JSON.stringify(softEra);
    if (!unchanged) {
        try {
            writeFileSync(softPath, JSON.stringify({ generatedAt: new Date().toISOString(), softVia, softEra }, null, 2) + '\n', 'utf8');
        } catch (error) {
            throw new Error(`无法写入 ${softPath}（可能被编辑器占用）。请关闭占用该文件的程序后重试：${String(error)}`);
        }
    }
    console.warn(`ℹ 软检查（不拦）：1屏经/途经/经过/取道 ${softVia.length} 处；年代名不合年 ${softEra.length} 处 → ${softPath}`);
}
