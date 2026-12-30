/**
 * 据点分时代城级表（2026-11-25 全时段五阶段定稿）：
 *   `cities_v2.ts` 的 `type` 仍代表该据点在乱斗/编辑器的峰值城级；
 *   本表记录城级随历史年份（前 550—1870）的兴衰演变，供历史模式与剧本模式按年份动态套用。
 *
 * 口径：每项为按 `fromYear` 升序排列的 `[fromYear, type]` 段列表（建城前不显示由 `CITY_FOUNDED_YEAR` 控制）。
 *   门槛：≥50 万大城 / ≥10 万中城 / ≥1 万或石砖墙小城 / 其余城寨；险要只分显隐不入本表。
 *   范围：据点代表方圆 50 km 区域，区内按最高一档城镇定级；同区（≤50 km）内后起主城未另立独立据点的，其人口计入本据点；若该城镇在库内已有独立据点，不重复计其人口，改按本址或区内其余城镇定级（跨址承续须注明城名与距离，≤50 km）。
 *   - 第一批 33 座大城：2026-11-25 GG 全时段交付、BB 机检通过、复核落库。
 *   - 全库 179 座大城（33）＋中城（146）：2026-11-25 全部定稿收官（0 暂存段）。
 *   - 全库 864 座城（33 大城＋146 中城＋685 小城）／1697 段：2026-11-25 第三批 I（641–685）收官定稿，0 暂存段。
 *   - 收官口径对账（不动 cities_v2.ts 乱斗峰值）：
 *     · 7 座底表大城在 1870 前未实破 50 万、数组最高为 medium_city：迦太基、那不勒斯、科尔多瓦、成都、京都、大阪、艾哈迈达巴德；
 *     · 4 座底表中城历史上实破 50 万、数组含 big_city 段：大同（398–493）、临淄（前140–24）、冶城/福州（1850–1870）、武昌（1840–1852、1870）。
 *     · 小城含 medium_city 段（截至第三批 I 收官，共 9 条）：塔德莫尔（200–272）、新郑（前375–前231）、佩尔加蒙（100–261）、佩拉/塞萨洛尼基（1100–1429）、戈尔康达（1620–1870，区内海得拉巴）、宫宿（1850–1870，区内名古屋）、因瓦（1857–1870，区内曼德勒）、柯尼斯堡（1864–1870）、里加（1867–1870）。
 *     · 小城 1870 前压线未破 10 万台账（定小城）：博洛尼亚（1870城区9–10万，1901破10.21万）、特里尔（4世纪5–8万）、斯特拉斯堡（1871年8.5万）、阿夫勒尔/勒阿弗尔（1872年8.6万）、基辅（1865年7.13万，1874破12.75万）、马格德堡（1871年8.44万）、不莱梅（1871年8.28万）、亚琛（1871年7.4万）、淡马锡/新加坡（1871年9.71万）、科伦坡（1871年9.58万）、海牙（1869年9.01万）、利沃夫（1869年8.7万）、仰光（1872年9.87万）、萨拉托夫（1870年8.64万，1878破10.15万）、瓦尔帕莱索（约6万）、路易港/毛里求斯（1861年约7万）、哈尔科夫（约6万）、魁北克（1871年5.97万）、承天/台南（约4–5万）、嘉定/西贡—堤岸（约4–5万）。
 *     · 50 km 防重计落实（第三批 H／I 收官复核，2026-11-25）：宫宿 1850 起按区内名古屋（未立点，1850 约 11.6 万、1873 普查 12.52 万）升 medium_city；戈尔康达 1620 起按区内海得拉巴（未立点，17 世纪初逾 10 万）升 medium_city；阿力麻里保留 1762 段（宁远城/固尔札相距 58.7 km、独立代表区），惠远城（南侧 28 km）人口归阿力麻里、固尔札只计本址城区，两批互不重复；因瓦 1857 中城（曼德勒未立点）维持。
 *     · 小城底表但全时段为城寨（2 条，乱斗峰值属近现代）：钱波通、宽城屯（哈图沙 1750 起由南侧 27 km 约兹加特承续升小城）。
 *     · 库内坐标错位待核台账（不动底表，供另案核查）：city_sailan（讹答剌实指赛蓝）、city_woluduobali（卜古罕城坐标偏东近库伦）、city_saksin（萨克辛坐标偏北）、city_thaton（直通坐标实指毛淡棉）。
 */
import type { CityType } from '../types/core';

export const CITY_TYPE_BY_ERA: Record<string, Array<[fromYear: number, type: CityType]>> = {
    // ---- 第一批：全库 33 座大城全时段五阶段（2026-11-25 定稿） ----
    // 2026-11-26 BB第2幕：前5世纪西地中海第一大港，估40万 → 大城（斯特拉波卷十七）
    city_jiataji: [[-550, 'big_city'], [-300, 'big_city'], [-146, 'stockade'], [-29, 'small_city'], [100, 'medium_city'], [550, 'small_city'], [1250, 'medium_city']],
    city_naples: [[-550, 'small_city'], [1480, 'medium_city']], // 那不勒斯（2026-11-25 全时段五阶段定稿）
    city_cordoba: [[-169, 'small_city'], [770, 'medium_city'], [1031, 'small_city']], // 科尔多瓦（2026-11-25 全时段五阶段定稿）
    city_lundun: [[47, 'stockade'], [80, 'small_city'], [450, 'stockade'], [750, 'small_city'], [1570, 'medium_city'], [1690, 'big_city']], // 伦敦（2026-11-25 全时段五阶段定稿）
    city_bali: [[-250, 'stockade'], [280, 'small_city'], [1190, 'medium_city'], [1690, 'big_city']], // 巴黎（2026-11-25 全时段五阶段定稿）
    city_luoma: [[-550, 'small_city'], [-300, 'medium_city'], [-50, 'big_city'], [450, 'medium_city'], [540, 'small_city'], [1595, 'medium_city']], // 罗马（2026-11-25 全时段五阶段定稿）
    city_weiyeena: [[-15, 'stockade'], [90, 'small_city'], [1695, 'medium_city'], [1845, 'big_city']], // 维也纳（2026-11-25 全时段五阶段定稿）
    city_shengpidebao: [[1703, 'stockade'], [1706, 'small_city'], [1745, 'medium_city'], [1850, 'big_city']], // 圣彼得堡（2026-11-25 全时段五阶段定稿）
    city_changan: [[-550, 'small_city'], [-350, 'medium_city'], [25, 'small_city'], [351, 'medium_city'], [583, 'big_city'], [881, 'medium_city'], [904, 'small_city'], [1050, 'medium_city']], // 长安（2026-11-25 全时段五阶段定稿）
    city_chengdu: [[-550, 'small_city'], [-200, 'medium_city'], [347, 'small_city'], [650, 'medium_city'], [1236, 'small_city'], [1400, 'medium_city'], [1646, 'small_city'], [1750, 'medium_city']], // 成都（2026-11-25 全时段五阶段定稿）
    city_luoyang: [[-550, 'medium_city'], [-256, 'small_city'], [-100, 'medium_city'], [100, 'big_city'], [190, 'small_city'], [220, 'medium_city'], [311, 'small_city'], [494, 'medium_city'], [510, 'big_city'], [534, 'small_city'], [605, 'big_city'], [755, 'medium_city'], [1127, 'small_city']], // 洛阳（2026-11-25 全时段五阶段定稿）
    city_anyang: [[-550, 'small_city'], [213, 'medium_city'], [534, 'big_city'], [580, 'small_city']], // 安阳（2026-11-25 全时段五阶段定稿）
    city_beijing: [[-550, 'small_city'], [740, 'medium_city'], [938, 'small_city'], [1050, 'medium_city'], [1421, 'big_city'], [1644, 'medium_city'], [1670, 'big_city']], // 北京（2026-11-25 全时段五阶段定稿）
    city_nanjing: [[-473, 'stockade'], [-333, 'small_city'], [229, 'medium_city'], [480, 'big_city'], [549, 'medium_city'], [589, 'small_city'], [937, 'medium_city'], [1368, 'big_city'], [1421, 'medium_city'], [1864, 'small_city']], // 金陵（2026-11-25 全时段五阶段定稿）
    city_hangzhou: [[-221, 'small_city'], [1129, 'medium_city'], [1160, 'big_city'], [1350, 'medium_city'], [1835, 'big_city'], [1861, 'small_city']], // 杭州（2026-11-25 全时段五阶段定稿）
    city_gusu: [[-550, 'small_city'], [-514, 'medium_city'], [-222, 'small_city'], [600, 'medium_city'], [1835, 'big_city'], [1860, 'medium_city']], // 姑苏（2026-11-25 全时段五阶段定稿）
    city_edo: [[1457, 'stockade'], [1590, 'small_city'], [1609, 'medium_city'], [1660, 'big_city']], // 江户城（2026-11-25 全时段五阶段定稿）
    city_kyoto: [[794, 'medium_city'], [1225, 'small_city'], [1338, 'medium_city'], [1467, 'small_city'], [1550, 'medium_city']], // 京都（2026-11-25 全时段五阶段定稿）
    city_panyu: [[-218, 'small_city'], [680, 'medium_city'], [879, 'small_city'], [917, 'medium_city'], [1770, 'big_city']], // 番禺（2026-11-25 全时段五阶段定稿）
    city_bianliang: [[-364, 'medium_city'], [-225, 'small_city'], [780, 'medium_city'], [980, 'big_city'], [1127, 'medium_city'], [1214, 'big_city'], [1233, 'small_city'], [1378, 'medium_city'], [1642, 'small_city']], // 开封（2026-11-25 全时段五阶段定稿）
    city_osaka: [[645, 'small_city'], [800, 'stockade'], [1496, 'small_city'], [1583, 'medium_city']], // 大阪（2026-11-25 全时段五阶段定稿）
    city_junshitandingbao: [[-550, 'small_city'], [330, 'medium_city'], [535, 'big_city'], [542, 'medium_city'], [950, 'big_city'], [1050, 'medium_city'], [1300, 'small_city'], [1485, 'medium_city'], [1540, 'big_city']], // 君士坦丁堡（2026-11-25 全时段五阶段定稿）
    city_antiejiya: [[-550, 'stockade'], [-300, 'small_city'], [-240, 'medium_city'], [1, 'big_city'], [115, 'medium_city'], [540, 'small_city'], [1268, 'stockade'], [1600, 'small_city']], // 安提俄基亚（2026-11-25 全时段五阶段定稿）
    city_yalishanda: [[-550, 'small_city'], [-305, 'medium_city'], [-30, 'big_city'], [250, 'medium_city'], [642, 'small_city'], [1845, 'medium_city']], // 亚历山大（2026-11-25 全时段五阶段定稿）
    city_bageda: [[-550, 'small_city'], [-305, 'medium_city'], [540, 'big_city'], [637, 'small_city'], [766, 'medium_city'], [800, 'big_city'], [945, 'medium_city'], [1258, 'small_city']], // 巴格达（2026-11-25 全时段五阶段定稿）
    city_yisifahan: [[-550, 'small_city'], [1051, 'medium_city'], [1220, 'small_city'], [1598, 'medium_city'], [1660, 'big_city'], [1722, 'small_city']], // 伊斯法罕（2026-11-25 全时段五阶段定稿）
    city_deli: [[736, 'stockade'], [1052, 'small_city'], [1206, 'medium_city'], [1398, 'small_city'], [1648, 'big_city'], [1739, 'medium_city'], [1857, 'small_city'], [1863, 'medium_city']], // 德里（2026-11-25 全时段五阶段定稿）
    city_agela: [[1080, 'small_city'], [1558, 'medium_city'], [1600, 'big_city'], [1658, 'medium_city']], // 阿格拉（2026-11-25 全时段五阶段定稿）
    city_newamsterdam: [[1626, 'stockade'], [1737, 'small_city'], [1812, 'medium_city'], [1850, 'big_city']], // 新阿姆斯特丹（2026-11-25 全时段五阶段定稿）
    city_mumbai: [[1500, 'stockade'], [1661, 'small_city'], [1780, 'medium_city'], [1855, 'big_city']], // 孟买（2026-11-25 全时段五阶段定稿）
    city_kolkata: [[1690, 'stockade'], [1700, 'small_city'], [1750, 'medium_city'], [1860, 'big_city']], // 加尔各答（2026-11-25 全时段五阶段定稿）
    city_hengbi: [[1336, 'small_city'], [1400, 'medium_city'], [1500, 'big_city'], [1565, 'stockade']], // 亨比（2026-11-25 全时段五阶段定稿）
    city_ahmedabad: [[1074, 'stockade'], [1411, 'small_city'], [1486, 'medium_city'], [1753, 'small_city'], [1860, 'medium_city']], // 艾哈迈达巴德（2026-11-25 全时段五阶段定稿）
    // ---- 第二批 A：中城第 1–50 座全时段五阶段（2026-11-25 定稿） ----
    city_palermo: [[-550, 'small_city'], [950, 'medium_city'], [1230, 'small_city'], [1590, 'medium_city']], // 巴勒莫（2026-11-25 全时段五阶段定稿）
    city_bulusaier: [[1000, 'stockade'], [1200, 'small_city'], [1830, 'medium_city']], // 布鲁塞尔（2026-11-25 全时段五阶段定稿）
    city_seville: [[-550, 'stockade'], [-150, 'small_city'], [1050, 'medium_city'], [1248, 'small_city'], [1570, 'medium_city'], [1649, 'small_city'], [1840, 'medium_city']], // 塞维利亚（2026-11-25 全时段五阶段定稿）
    city_valencia: [[-100, 'small_city'], [1850, 'medium_city']], // 巴伦西亚（2026-11-25 全时段五阶段定稿）
    city_messina: [[-550, 'small_city'], [1590, 'medium_city'], [1678, 'small_city'], [1855, 'medium_city']], // 梅西纳（2026-11-25 全时段五阶段定稿）
    city_feisi: [[789, 'small_city'], [1150, 'medium_city'], [1550, 'small_city']], // 非斯（2026-11-25 全时段五阶段定稿）
    city_malajiashen: [[1070, 'small_city'], [1147, 'medium_city'], [1269, 'small_city']], // 马拉喀什（2026-11-25 全时段五阶段定稿）
    city_aerjier: [[-300, 'stockade'], [40, 'small_city'], [1600, 'medium_city'], [1740, 'small_city']], // 阿尔及尔（2026-11-25 全时段五阶段定稿）
    city_toulouse: [[-100, 'stockade'], [30, 'small_city'], [1856, 'medium_city']], // 图卢兹（2026-11-25 全时段五阶段定稿）
    city_nantes: [[-100, 'stockade'], [280, 'small_city'], [1856, 'medium_city']], // 南特（2026-11-25 全时段五阶段定稿）
    city_florence: [[-59, 'small_city'], [1290, 'medium_city'], [1348, 'small_city'], [1840, 'medium_city']], // 佛罗伦萨（2026-11-25 全时段五阶段定稿）
    city_venice: [[421, 'stockade'], [800, 'small_city'], [1290, 'medium_city'], [1348, 'small_city'], [1400, 'medium_city'], [1820, 'small_city'], [1835, 'medium_city']], // 威尼斯（2026-11-25 全时段五阶段定稿）
    city_talanduo: [[-550, 'small_city'], [-500, 'medium_city'], [-272, 'small_city'], [928, 'stockade'], [967, 'small_city']], // 塔兰托（2026-11-25 全时段五阶段定稿）
    city_barcelona: [[-15, 'small_city'], [1785, 'medium_city']], // 巴塞罗那（2026-11-25 全时段五阶段定稿）
    city_granada: [[-550, 'small_city'], [1390, 'medium_city'], [1492, 'small_city']], // 格拉纳达（2026-11-25 全时段五阶段定稿）
    city_genoa: [[-400, 'small_city'], [1290, 'medium_city'], [1450, 'small_city'], [1830, 'medium_city']], // 热那亚（2026-11-25 全时段五阶段定稿）
    city_hamburg: [[808, 'stockade'], [1230, 'small_city'], [1787, 'medium_city'], [1813, 'small_city'], [1820, 'medium_city']], // 汉堡（2026-11-25 全时段五阶段定稿）
    city_amsterdam: [[1275, 'stockade'], [1482, 'small_city'], [1620, 'medium_city']], // 阿姆斯特丹（2026-11-25 全时段五阶段定稿）
    city_lyon: [[-43, 'small_city'], [1700, 'medium_city'], [1793, 'small_city'], [1806, 'medium_city']], // 里昂（2026-11-25 全时段五阶段定稿）
    city_bordeaux: [[-300, 'stockade'], [50, 'small_city'], [1785, 'medium_city'], [1800, 'small_city'], [1831, 'medium_city']], // 波尔多（2026-11-25 全时段五阶段定稿）
    city_masailiya: [[-550, 'small_city'], [1810, 'medium_city']], // 马西利亚（2026-11-25 全时段五阶段定稿）
    city_milan: [[-550, 'stockade'], [-49, 'small_city'], [350, 'medium_city'], [452, 'small_city'], [1280, 'medium_city'], [1630, 'small_city'], [1670, 'medium_city']], // 米兰（2026-11-25 全时段五阶段定稿）
    city_dublin: [[841, 'stockade'], [1100, 'small_city'], [1720, 'medium_city']], // 都柏林（2026-11-25 全时段五阶段定稿）
    city_syracuse: [[-550, 'small_city'], [-480, 'medium_city'], [-212, 'small_city']], // 锡拉库萨（2026-11-25 全时段五阶段定稿）
    city_bucharest: [[1400, 'stockade'], [1595, 'small_city'], [1859, 'medium_city']], // 布加勒斯特（2026-11-25 全时段五阶段定稿）
    city_aidingbao: [[-100, 'stockade'], [1427, 'small_city'], [1810, 'medium_city']], // 爱丁堡（2026-11-25 全时段五阶段定稿）
    city_yadian: [[-550, 'small_city'], [-470, 'medium_city'], [-404, 'small_city']], // 雅典（2026-11-25 全时段五阶段定稿）
    city_lisiben: [[-550, 'stockade'], [-138, 'small_city'], [1575, 'medium_city']], // 里斯本（2026-11-25 全时段五阶段定稿）
    city_bulage: [[870, 'stockade'], [1235, 'small_city'], [1837, 'medium_city']], // 布拉格（2026-11-25 全时段五阶段定稿）
    city_budapeisi: [[-35, 'stockade'], [89, 'small_city'], [409, 'stockade'], [1247, 'small_city'], [1845, 'medium_city']], // 布达佩斯（2026-11-25 全时段五阶段定稿）
    city_kelong: [[-38, 'stockade'], [50, 'small_city'], [1852, 'medium_city']], // 科隆（2026-11-25 全时段五阶段定稿）
    city_mosike: [[1147, 'stockade'], [1300, 'small_city'], [1500, 'medium_city'], [1571, 'small_city'], [1600, 'medium_city']], // 莫斯科（2026-11-25 全时段五阶段定稿）
    city_salai: [[1240, 'stockade'], [1265, 'small_city'], [1330, 'medium_city'], [1395, 'small_city'], [1502, 'stockade']], // 萨莱（2026-11-25 全时段五阶段定稿）
    city_huasha: [[1300, 'stockade'], [1529, 'small_city'], [1792, 'medium_city']], // 华沙（2026-11-25 全时段五阶段定稿）
    city_datong: [[-295, 'stockade'], [310, 'small_city'], [398, 'big_city'], [494, 'small_city'], [1044, 'medium_city'], [1212, 'small_city'], [1372, 'medium_city'], [1649, 'small_city']], // 大同（2026-11-25 全时段五阶段定稿）
    city_taiyuan: [[-497, 'small_city'], [534, 'medium_city'], [979, 'small_city']], // 晋阳（2026-11-25 全时段五阶段定稿）
    city_xiangyang: [[-202, 'small_city'], [1206, 'medium_city'], [1273, 'small_city'], [1780, 'medium_city']], // 襄阳（2026-11-25 全时段五阶段定稿）
    city_shouxian: [[-550, 'small_city'], [-241, 'medium_city'], [383, 'small_city']], // 寿春（2026-11-25 全时段五阶段定稿）
    city_chongqing: [[-550, 'stockade'], [-314, 'small_city'], [1240, 'medium_city'], [1644, 'small_city'], [1750, 'medium_city']], // 重庆（2026-11-25 全时段五阶段定稿）
    city_handan: [[-550, 'small_city'], [-386, 'medium_city'], [24, 'small_city'], [220, 'stockade'], [1545, 'small_city']], // 邯郸（2026-11-25 全时段五阶段定稿）
    city_zhending: [[-400, 'stockade'], [578, 'small_city'], [762, 'medium_city'], [1220, 'small_city']], // 真定（2026-11-25 全时段五阶段定稿）
    city_shangqiu: [[-550, 'medium_city'], [-286, 'small_city'], [1014, 'medium_city'], [1130, 'small_city']], // 商丘（2026-11-25 全时段五阶段定稿）
    city_licheng: [[-550, 'small_city'], [1450, 'medium_city'], [1639, 'small_city'], [1820, 'medium_city']], // 历下（2026-11-25 全时段五阶段定稿）
    city_linzi: [[-550, 'medium_city'], [-140, 'big_city'], [25, 'medium_city'], [311, 'small_city']], // 临淄（2026-11-25 全时段五阶段定稿）
    city_fuzhou: [[-202, 'small_city'], [901, 'medium_city'], [1850, 'big_city']], // 冶城（2026-11-25 全时段五阶段定稿）
    city_yangzhou: [[-486, 'small_city'], [605, 'medium_city'], [887, 'small_city'], [1550, 'medium_city'], [1645, 'small_city'], [1700, 'medium_city'], [1853, 'small_city']], // 广陵（2026-11-25 全时段五阶段定稿）
    city_nanyang: [[-550, 'small_city'], [-140, 'medium_city'], [197, 'small_city']], // 宛城（2026-11-25 全时段五阶段定稿）
    city_ying: [[-550, 'medium_city'], [-278, 'small_city'], [389, 'medium_city'], [555, 'small_city'], [1750, 'medium_city']], // 江陵（2026-11-25 全时段五阶段定稿）
    city_changsha: [[-221, 'small_city'], [907, 'medium_city'], [1276, 'small_city'], [1664, 'medium_city']], // 长沙（2026-11-25 全时段五阶段定稿）
    city_lanzhou: [[-81, 'stockade'], [583, 'small_city']], // 皋兰（2026-11-25 全时段五阶段定稿）
    // ---- 第二批 B：中城第 51–100 座全时段五阶段（2026-11-25 定稿） ----
    city_linhuang: [[918, 'small_city'], [938, 'medium_city'], [1120, 'small_city'], [1214, 'stockade']], // 临潢府（2026-11-25 全时段五阶段定稿）
    city_huaiyin: [[-221, 'stockade'], [610, 'small_city'], [1600, 'medium_city']], // 淮安（2026-11-25 全时段五阶段定稿）
    city_dali_city: [[764, 'small_city'], [937, 'medium_city'], [1276, 'small_city']], // 羊苴咩（2026-11-25 全时段五阶段定稿）
    city_hanseong: [[-18, 'stockade'], [300, 'small_city'], [1428, 'medium_city']], // 汉城（2026-11-25 全时段五阶段定稿）
    city_kaesong: [[898, 'small_city'], [1030, 'medium_city'], [1394, 'small_city']], // 开城（2026-11-25 全时段五阶段定稿）
    city_jincheng_silla: [[-57, 'stockade'], [350, 'small_city'], [668, 'medium_city'], [935, 'small_city'], [1601, 'stockade']], // 金城（2026-11-25 全时段五阶段定稿）
    city_huining: [[1115, 'stockade'], [1124, 'small_city'], [1138, 'medium_city'], [1153, 'small_city'], [1214, 'stockade']], // 会宁府（2026-11-25 全时段五阶段定稿）
    city_luoxie: [[633, 'small_city'], [842, 'stockade'], [1642, 'small_city']], // 逻些（2026-11-25 全时段五阶段定稿）
    city_lanshi: [[-550, 'small_city'], [1, 'medium_city'], [400, 'small_city'], [900, 'medium_city'], [1221, 'stockade'], [1400, 'small_city']], // 蓝氏城（2026-11-25 全时段五阶段定稿）
    city_jianghu: [[1546, 'stockade'], [1583, 'small_city'], [1650, 'medium_city']], // 金泽（2026-11-25 全时段五阶段定稿）
    city_urgench: [[-500, 'stockade'], [995, 'small_city'], [1150, 'medium_city'], [1221, 'stockade'], [1280, 'small_city'], [1388, 'stockade']], // 玉龙杰赤（2026-11-25 全时段五阶段定稿）
    city_merv: [[-550, 'small_city'], [750, 'medium_city'], [1221, 'stockade'], [1410, 'small_city'], [1789, 'stockade']], // 木鹿（阿契美尼德至萨珊有墙重镇）（2026-11-25 全时段五阶段定稿）
    city_pagan: [[849, 'small_city'], [1050, 'medium_city'], [1300, 'small_city'], [1400, 'stockade']], // 蒲甘（2026-11-25 全时段五阶段定稿）
    city_qingyuan_zj: [[821, 'small_city']], // 宁波（2026-11-25 全时段五阶段定稿）
    city_ayutthaya: [[1350, 'small_city'], [1450, 'medium_city'], [1767, 'stockade'], [1850, 'small_city']], // 阿瑜陀耶（2026-11-25 全时段五阶段定稿）
    city_angkor: [[802, 'small_city'], [1000, 'medium_city'], [1350, 'small_city'], [1431, 'stockade']], // 吴哥（2026-11-25 全时段五阶段定稿）
    city_shenyang: [[-300, 'stockade'], [1388, 'small_city'], [1800, 'medium_city']], // 沈阳（2026-11-25 全时段五阶段定稿）
    city_shanghai: [[1000, 'stockade'], [1553, 'small_city'], [1800, 'medium_city']], // 上海（2026-11-25 全时段五阶段定稿）
    city_bukhara: [[-500, 'stockade'], [400, 'small_city'], [892, 'medium_city'], [1050, 'small_city'], [1220, 'stockade'], [1370, 'small_city']], // 布哈拉（2026-11-25 全时段五阶段定稿）
    city_tashkent: [[-500, 'stockade'], [500, 'small_city'], [1219, 'stockade'], [1380, 'small_city'], [1809, 'medium_city'], [1865, 'small_city']], // 柘折城（2026-11-25 全时段五阶段定稿）
    city_bago: [[573, 'stockade'], [1369, 'small_city'], [1550, 'medium_city'], [1600, 'small_city'], [1757, 'stockade']], // 勃固（2026-11-25 全时段五阶段定稿）
    city_fuchun: [[1600, 'stockade'], [1687, 'small_city']], // 富春（2026-11-25 全时段五阶段定稿）
    city_qingjingsi: [[700, 'stockade'], [750, 'small_city'], [1200, 'medium_city'], [1370, 'small_city']], // 刺桐（2026-11-25 全时段五阶段定稿）
    city_shenglong: [[866, 'small_city'], [1600, 'medium_city'], [1802, 'small_city']], // 昇龙（2026-11-25 全时段五阶段定稿）
    city_buenosaires: [[1536, 'stockade'], [1776, 'small_city'], [1860, 'medium_city']], // 布宜诺斯艾利斯（2026-11-25 全时段五阶段定稿）
    city_samaerhan: [[-550, 'small_city'], [820, 'medium_city'], [1220, 'small_city'], [1370, 'medium_city'], [1510, 'small_city'], [1723, 'stockade'], [1760, 'small_city']], // 撒马尔罕（2026-11-25 全时段五阶段定稿）
    city_junfucheng: [[700, 'stockade'], [1500, 'small_city']], // 骏府（2026-11-25 全时段五阶段定稿）
    city_xingqingfu2: [[678, 'stockade'], [1020, 'small_city'], [1038, 'medium_city'], [1227, 'small_city']], // 兴庆府（2026-11-25 全时段五阶段定稿）
    city_daming: [[-201, 'stockade'], [580, 'small_city'], [782, 'medium_city'], [1127, 'small_city']], // 大名（2026-11-25 全时段五阶段定稿）
    city_wuchang: [[223, 'stockade'], [589, 'small_city'], [1600, 'medium_city'], [1840, 'big_city'], [1853, 'medium_city'], [1870, 'big_city']], // 武昌（武汉三镇连片含 big_city 段）（2026-11-25 全时段五阶段定稿）
    city_tuodongcheng: [[-330, 'stockade'], [765, 'small_city']], // 滇池（2026-11-25 全时段五阶段定稿）
    city_kuaiji: [[-510, 'stockade'], [317, 'small_city'], [1810, 'medium_city'], [1861, 'small_city']], // 会稽（2026-11-25 全时段五阶段定稿）
    city_hongzhou: [[-201, 'stockade'], [589, 'small_city'], [1720, 'medium_city']], // 豫章（2026-11-25 全时段五阶段定稿）
    city_karakorum: [[751, 'small_city'], [840, 'stockade'], [1220, 'stockade'], [1235, 'small_city'], [1388, 'stockade']], // 哈拉和林（含751-840回鹘窝鲁朵八里）（2026-11-27 按史恢复）
    // 🔴 [2026-11-27 UU27] BB：安州1030升小城（高丽西北面兵马使治所）
    city_xicheng: [[400, 'stockade'], [1030, 'small_city']],
    city_jiaseni: [[-550, 'stockade'], [600, 'small_city'], [998, 'medium_city'], [1151, 'small_city'], [1221, 'stockade']], // 哥疾宁（2026-11-25 全时段五阶段定稿）
    city_baishawa: [[-500, 'small_city'], [100, 'medium_city'], [260, 'small_city'], [460, 'stockade'], [1001, 'small_city']], // 白沙瓦（2026-11-25 全时段五阶段定稿）
    city_helate_city: [[-550, 'small_city'], [1222, 'stockade'], [1244, 'small_city'], [1405, 'medium_city'], [1510, 'small_city']], // 赫拉特（2026-11-25 全时段五阶段定稿）
    city_nishabuer: [[260, 'small_city'], [830, 'medium_city'], [1154, 'small_city'], [1221, 'stockade'], [1300, 'small_city']], // 尼沙布尔（2026-11-25 全时段五阶段定稿）
    city_kamakura: [[1180, 'small_city'], [1220, 'medium_city'], [1333, 'small_city'], [1526, 'stockade']], // 镰仓（2026-11-25 全时段五阶段定稿）
    city_leiyi: [[-550, 'small_city'], [950, 'medium_city'], [1220, 'stockade'], [1554, 'small_city'], [1850, 'medium_city']], // 雷伊（1220后衔接10km外德黑兰）（2026-11-25 全时段五阶段定稿）
    city_dabulishi: [[300, 'stockade'], [791, 'small_city'], [1295, 'medium_city'], [1780, 'small_city'], [1825, 'medium_city']], // 大不里士（2026-11-25 全时段五阶段定稿）
    city_ani: [[450, 'small_city'], [990, 'medium_city'], [1064, 'small_city'], [1650, 'stockade']], // 阿尼（2026-11-25 全时段五阶段定稿）
    city_dibilisi: [[-325, 'small_city'], [1180, 'medium_city'], [1226, 'small_city']], // 第比利斯（前段衔接20km外姆茨赫塔）（2026-11-25 全时段五阶段定稿）
    city_teluowulan: [[1293, 'small_city'], [1350, 'medium_city'], [1478, 'small_city'], [1527, 'stockade']], // 特罗武兰（2026-11-25 全时段五阶段定稿）
    city_corinth: [[-550, 'small_city'], [-146, 'stockade'], [-44, 'small_city'], [1858, 'stockade']], // 科林斯（2026-11-25 全时段五阶段定稿）
    city_rouen: [[150, 'small_city'], [1851, 'medium_city']], // 鲁昂（2026-11-25 全时段五阶段定稿）
    city_aquileia: [[-181, 'small_city'], [168, 'medium_city'], [452, 'stockade']], // 阿奎莱亚（2026-11-25 全时段五阶段定稿）
    city_lier: [[1000, 'stockade'], [1200, 'small_city'], [1851, 'medium_city']], // 里尔（2026-11-25 全时段五阶段定稿）
    // 2026-11-26 BB第1幕：前550 波斯叙利亚总督治所，前4世纪已是绿洲主城 → 中城起
    city_damasikusi: [[-550, 'medium_city'], [661, 'medium_city'], [750, 'small_city'], [1300, 'medium_city'], [1401, 'small_city'], [1800, 'medium_city']],
    city_yelusaleng: [[-550, 'stockade'], [-445, 'small_city'], [70, 'stockade'], [135, 'small_city'], [1219, 'stockade'], [1538, 'small_city']], // 耶路撒冷（2026-11-25 全时段五阶段定稿）
    // ---- 第二批 C：中城第 101–146 座全时段五阶段（2026-11-25 收官定稿） ----
    city_mengfeisi: [[-550, 'medium_city'], [-300, 'small_city'], [641, 'stockade']], // 孟菲斯（前550波斯行省首府10–15万，前300后次于亚历山大城）（2026-11-25 全时段五阶段定稿）
    city_wasaite: [[-550, 'small_city'], [-88, 'stockade']], // 瓦塞特（2026-11-25 全时段五阶段定稿）
    city_babilun: [[-550, 'medium_city'], [-275, 'small_city'], [100, 'stockade'], [1101, 'small_city']], // 巴比伦（1101衔接5km外希拉）（2026-11-25 全时段五阶段定稿）
    city_samaila: [[836, 'medium_city'], [892, 'small_city'], [1300, 'stockade']], // 萨迈拉（2026-11-25 全时段五阶段定稿）
    city_awalisi: [[-550, 'small_city'], [600, 'stockade']], // 阿瓦里斯（前550起衔接24km外塔尼斯）（2026-11-25 全时段五阶段定稿）
    city_niniwei: [[-550, 'stockade'], [641, 'small_city']], // 尼尼微（641起衔接对岸摩苏尔）（2026-11-25 全时段五阶段定稿）
    city_hamadan: [[-550, 'small_city']], // 哈马丹（阿契美尼德夏都及后世均维持4–7万未破10万）（2026-11-25 全时段五阶段定稿）
    city_wuluke: [[-550, 'small_city'], [300, 'stockade']], // 乌鲁克（2026-11-25 全时段五阶段定稿）
    city_alepo: [[-550, 'small_city'], [1620, 'medium_city'], [1830, 'small_city']], // 阿勒颇（2026-11-25 全时段五阶段定稿）
    city_yifusuo: [[-550, 'small_city'], [1, 'medium_city'], [263, 'small_city']], // 以弗所（7世纪起衔接3km外塞尔丘克）（2026-11-25 全时段五阶段定稿）
    city_buersa: [[-202, 'small_city']], // 布尔萨（2026-11-25 全时段五阶段定稿）
    city_laheer: [[982, 'stockade'], [1040, 'small_city'], [1241, 'stockade'], [1450, 'small_city'], [1585, 'medium_city'], [1760, 'small_city']], // 拉合尔（2026-11-25 全时段五阶段定稿）
    city_qunvcheng: [[-303, 'stockade'], [550, 'small_city'], [620, 'medium_city'], [1018, 'small_city']], // 曲女城（2026-11-25 全时段五阶段定稿）
    city_walanaxi: [[-550, 'small_city'], [1750, 'medium_city']], // 瓦拉纳西（2026-11-25 全时段五阶段定稿）
    city_huashicheng: [[-490, 'stockade'], [-450, 'small_city'], [-320, 'medium_city'], [-180, 'small_city'], [600, 'stockade'], [1541, 'small_city'], [1630, 'medium_city']], // 华氏城（主流15–40万未稳破50万，旧表大城已纠正）（2026-11-25 全时段五阶段定稿）
    city_gaodacheng: [[600, 'stockade'], [1180, 'small_city'], [1453, 'medium_city'], [1565, 'small_city'], [1575, 'stockade']], // 高达城（2026-11-25 全时段五阶段定稿）
    city_gebenhagen: [[1167, 'stockade'], [1250, 'small_city'], [1801, 'medium_city']], // 哥本哈根（2026-11-25 全时段五阶段定稿）
    city_sidedegelmo: [[1252, 'small_city'], [1855, 'medium_city']], // 斯德哥尔摩（2026-11-25 全时段五阶段定稿）
    city_madeli: [[850, 'small_city'], [1610, 'medium_city']], // 马德里（2026-11-25 全时段五阶段定稿）
    city_boertu: [[-300, 'stockade'], [250, 'small_city']], // 波尔图（2026-11-25 全时段五阶段定稿）
    city_bashila: [[636, 'small_city'], [750, 'medium_city'], [923, 'small_city']], // 巴士拉（2026-11-25 全时段五阶段定稿）
    city_tenochtitlan: [[1325, 'stockade'], [1428, 'small_city'], [1473, 'medium_city'], [1521, 'small_city'], [1790, 'medium_city']], // 特诺奇提特兰（后接墨西哥城）（2026-11-25 全时段五阶段定稿）
    city_cusco: [[1200, 'stockade'], [1438, 'small_city']], // 库斯科（核心城区约4万，宽口径估8–10万未稳破10万）（2026-11-25 全时段五阶段定稿）
    city_guanabara: [[1475, 'stockade'], [1705, 'small_city'], [1815, 'medium_city']], // 瓜纳巴拉（2026-11-25 全时段五阶段定稿）
    city_salvador: [[1549, 'stockade'], [1600, 'small_city'], [1850, 'medium_city']], // 萨尔瓦多（2026-11-25 全时段五阶段定稿）
    city_havana: [[1519, 'stockade'], [1577, 'small_city'], [1825, 'medium_city']], // 哈瓦那（2026-11-25 全时段五阶段定稿）
    city_lima: [[1535, 'stockade'], [1585, 'small_city'], [1861, 'medium_city']], // 利马（2026-11-25 全时段五阶段定稿）
    city_malacca: [[1400, 'stockade'], [1450, 'small_city']], // 马六甲（2026-11-25 全时段五阶段定稿）
    city_manila: [[1500, 'stockade'], [1590, 'small_city']], // 马尼拉（2026-11-25 全时段五阶段定稿）
    city_patan: [[746, 'small_city'], [1000, 'medium_city'], [1299, 'small_city']], // 帕坦（2026-11-25 全时段五阶段定稿）
    city_surat: [[1000, 'stockade'], [1515, 'small_city'], [1660, 'medium_city'], [1837, 'small_city'], [1870, 'medium_city']], // 苏拉特（2026-11-25 全时段五阶段定稿）
    city_madras: [[1600, 'stockade'], [1646, 'small_city'], [1750, 'medium_city']], // 马德拉斯（2026-11-25 全时段五阶段定稿）
    city_guoa: [[1400, 'small_city'], [1540, 'medium_city'], [1660, 'small_city'], [1760, 'stockade']], // 果阿（2026-11-25 全时段五阶段定稿）
    city_guli: [[1124, 'stockade'], [1300, 'small_city']], // 古里（2026-11-25 全时段五阶段定稿）
    city_tanjiawuer: [[-256, 'stockade'], [850, 'small_city']], // 坦贾武尔（2026-11-25 全时段五阶段定稿）
    city_madula: [[-300, 'small_city']], // 马杜赖（2026-11-25 全时段五阶段定稿）
    city_anulade: [[-543, 'stockade'], [-430, 'small_city'], [100, 'medium_city'], [1017, 'stockade']], // 阿努拉德（2026-11-25 全时段五阶段定稿）
    city_tunwuli: [[1557, 'stockade'], [1685, 'small_city'], [1850, 'medium_city']], // 吞武里（后接曼谷）（2026-11-25 全时段五阶段定稿）
    city_bijiabuer: [[900, 'stockade'], [1490, 'small_city'], [1566, 'medium_city'], [1686, 'small_city']], // 比贾布尔（2026-11-25 全时段五阶段定稿）
    city_aidiernei: [[125, 'small_city'], [1500, 'medium_city'], [1700, 'small_city']], // 埃迪尔内／阿德里安堡（125哈德良建城至1499小城，1500奥斯曼旧都中城，1700回落小城）
    city_gwalior_fort: [[100, 'stockade'], [525, 'small_city']], // 瓜廖尔堡（2026-11-25 全时段五阶段定稿）
    city_miaowu: [[1430, 'small_city'], [1580, 'medium_city'], [1666, 'small_city'], [1785, 'stockade']], // 妙乌（2026-11-25 全时段五阶段定稿）
    city_batavia: [[400, 'stockade'], [1619, 'small_city']], // 巴达维亚（2026-11-25 全时段五阶段定稿）
    city_sanaa: [[-200, 'stockade'], [200, 'small_city']], // 萨那（2026-11-25 全时段五阶段定稿）
    city_turin: [[-28, 'small_city'], [1830, 'medium_city']], // 都灵（2026-11-25 全时段五阶段定稿）
    city_tigranocerta: [[-77, 'medium_city'], [-69, 'small_city'], [1260, 'stockade']], // 提格拉诺塞塔（2026-11-25 全时段五阶段定稿）
    // ---- 第三批 A：小城第 1–80 座全时段五阶段（2026-11-25 定稿） ----
    city_knossos: [[-550, 'small_city']], // 干地亚要塞（前550克诺索斯古典石墙，824起衔接5km赫拉克利翁/干地亚）
    // 2026-11-26 BB第1幕：波斯帝国行政都城，按都城定中城
    city_susa: [[-550, 'medium_city']],
    city_ake: [[-550, 'small_city']], // 阿卡（2026-11-25 全时段五阶段定稿）
    city_tuile: [[-550, 'small_city'], [1291, 'stockade'], [1600, 'small_city']], // 推罗：1291马穆鲁克毁城降城寨；1600起北侧35km西顿复兴为海堡商港（50km内），1750推罗本城亦复兴
    city_wuer: [[-550, 'small_city'], [-450, 'stockade']], // 乌尔城（2026-11-25 全时段五阶段定稿）
    city_yashucheng: [[-550, 'stockade'], [-100, 'small_city'], [241, 'stockade']], // 亚述城（2026-11-25 全时段五阶段定稿）
    city_aerbeila: [[-550, 'small_city']], // 阿尔贝拉（2026-11-25 全时段五阶段定稿）
    city_amaxiya: [[-550, 'small_city']], // 阿马西亚（2026-11-25 全时段五阶段定稿）
    city_hit: [[-550, 'small_city']], // 希特（2026-11-25 全时段五阶段定稿）
    city_kamanniya: [[-550, 'small_city'], [1300, 'stockade']], // 卡曼尼亚（2026-11-25 全时段五阶段定稿）
    city_latajiya: [[-550, 'small_city']], // 拉塔基亚（2026-11-25 全时段五阶段定稿）
    city_nixibisi: [[-550, 'small_city'], [1400, 'stockade']], // 尼西比斯（2026-11-25 全时段五阶段定稿）
    city_peierge: [[-550, 'small_city'], [1300, 'stockade']], // 阿斯彭杜斯（2026-11-25 全时段五阶段定稿）
    city_tiyana: [[-550, 'small_city']], // 提亚纳（2026-11-25 全时段五阶段定稿）
    city_yikeniwumu: [[-550, 'small_city']], // 伊科尼乌姆（2026-11-25 全时段五阶段定稿）
    city_zhalange: [[-550, 'small_city'], [1383, 'stockade']], // 扎兰格（2026-11-25 全时段五阶段定稿）
    city_tademoer: [[-550, 'small_city'], [200, 'medium_city'], [273, 'small_city'], [1400, 'stockade']], // 塔德莫尔（3世纪帕尔米拉10–20万含 medium_city 段）
    city_hatusha: [[-550, 'stockade'], [1750, 'small_city']], // 哈图沙：前550起赫梯故都荒废；1750起南侧27km约兹加特建为安纳托利亚中部省城（50km内，1.5–2万）
    city_aswan: [[-550, 'small_city']], // 阿斯旺（2026-11-25 全时段五阶段定稿）
    city_jiasa: [[-550, 'small_city']], // 加沙（2026-11-25 全时段五阶段定稿）
    // 🔴 [2026-11-28] 毁城段改自前334：前335秋亚历山大破城时尚为七门石城（小城），战后废墟才降城寨至卡山德前316复建
    city_thebes: [[-550, 'small_city'], [-334, 'stockade'], [-316, 'small_city']], // 底比斯（2026-11-25 全时段五阶段定稿；毁城段 2026-11-28 改）
    city_melitene: [[-550, 'small_city']], // 马拉蒂亚（2026-11-25 全时段五阶段定稿）
    city_amida: [[-550, 'small_city']], // 阿米达（2026-11-25 全时段五阶段定稿）
    city_xanthos: [[-550, 'small_city']], // 克桑托斯：7世纪本址废弃后，西北35km费特希耶/马格里石堡港镇全程承续（50km内）
    city_sifaerde: [[-550, 'small_city']], // 斯法尔德：1402本址毁后，东南45km阿拉谢希尔/非拉铁非巨石城墙全程承续（50km内，1.5–2万）
    city_xibo: [[-550, 'small_city']], // 希波（2026-11-25 全时段五阶段定稿）
    city_jiadisi: [[-550, 'small_city']], // 加的斯（2026-11-25 全时段五阶段定稿）
    city_ju: [[-550, 'small_city']], // 莒城（2026-11-25 全时段五阶段定稿）
    city_qishan: [[-550, 'small_city']], // 岐山（2026-11-25 全时段五阶段定稿）
    city_zhaoge: [[-550, 'small_city']], // 朝歌（2026-11-25 全时段五阶段定稿）
    city_huaiyang: [[-550, 'small_city']], // 宛丘（2026-11-25 全时段五阶段定稿）
    city_xingtai: [[-550, 'small_city']], // 邢台（2026-11-25 全时段五阶段定稿）
    city_xuchang: [[-550, 'small_city']], // 许昌（2026-11-25 全时段五阶段定稿）
    city_adana: [[-550, 'small_city']], // 阿达纳（2026-11-25 全时段五阶段定稿）
    city_ankala: [[-550, 'small_city']], // 安卡拉（2026-11-25 全时段五阶段定稿）
    city_aoshen: [[-550, 'small_city']], // 奥什（2026-11-25 全时段五阶段定稿）
    city_beirut: [[-550, 'small_city']], // 贝鲁特（2026-11-25 全时段五阶段定稿）
    city_bosite: [[-550, 'small_city'], [1221, 'stockade']], // 博斯特（2026-11-25 全时段五阶段定稿）
    city_damugan: [[-550, 'small_city']], // 达姆甘（2026-11-25 全时段五阶段定稿）
    // 2026-11-26 BB第1幕：战国「陶为天下之中」（《史记·货殖列传》）→ 中城
    city_dingtao: [[-550, 'medium_city']],
    city_gaofu: [[-550, 'small_city']], // 喀布尔（2026-11-25 全时段五阶段定稿）
    city_geerdiweng: [[-550, 'small_city'], [-189, 'stockade']], // 戈尔迪乌姆（2026-11-25 全时段五阶段定稿）
    city_halikanasu: [[-550, 'small_city']], // 哈利卡纳苏斯（2026-11-25 全时段五阶段定稿）
    city_malisi: [[-550, 'small_city']], // 马里斯（2026-11-25 全时段五阶段定稿）
    city_miletus: [[-550, 'small_city'], [1600, 'stockade']], // 米利都（2026-11-25 全时段五阶段定稿）
    city_nikexiya: [[-550, 'small_city']], // 尼科西亚（2026-11-25 全时段五阶段定稿）
    city_pelina: [[-550, 'small_city']], // 佩利纳（2026-11-25 全时段五阶段定稿）
    city_qufu: [[-550, 'small_city']], // 曲阜（2026-11-25 全时段五阶段定稿）
    city_shangdang: [[-550, 'small_city']], // 长子（2026-11-25 全时段五阶段定稿）
    city_sparta: [[-550, 'small_city']], // 斯巴达（2026-11-25 全时段五阶段定稿）
    city_suizhou: [[-550, 'small_city']], // 随州（2026-11-25 全时段五阶段定稿）
    city_tancheng: [[-550, 'small_city']], // 郯城（2026-11-25 全时段五阶段定稿）
    city_tusi: [[-550, 'small_city']], // 图斯（2026-11-25 全时段五阶段定稿）
    city_zhanbo: [[-550, 'small_city']], // 瞻波（2026-11-25 全时段五阶段定稿）
    city_maidina: [[-550, 'small_city']], // 麦地那（2026-11-25 全时段五阶段定稿）
    city_tushpa: [[-550, 'small_city']], // 图什帕（2026-11-25 全时段五阶段定稿）
    city_resaina: [[-550, 'small_city'], [1400, 'stockade']], // 雷萨伊纳（2026-11-25 全时段五阶段定稿）
    city_bengbu: [[-550, 'small_city']], // 钟离（2026-11-25 全时段五阶段定稿）
    city_ailiwen: [[-550, 'small_city']], // 埃里温（2026-11-25 全时段五阶段定稿）
    city_xinzheng: [[-550, 'small_city'], [-375, 'medium_city'], [-230, 'small_city']], // 新郑（韩迁都郑韩故城，考古面积推算10万+含 medium_city 段）
    city_telabuzong: [[-550, 'small_city']], // 特拉布宗（2026-11-25 全时段五阶段定稿）
    city_quwo: [[-550, 'small_city']], // 曲沃（2026-11-25 全时段五阶段定稿）
    city_kefu: [[-550, 'small_city']], // 科孚（2026-11-25 全时段五阶段定稿）
    city_catania: [[-550, 'small_city']], // 卡塔纳（2026-11-25 全时段五阶段定稿）
    city_dongping: [[-550, 'small_city']], // 东平（2026-11-25 全时段五阶段定稿）
    city_liyang: [[-550, 'small_city']], // 巨鹿（2026-11-25 全时段五阶段定稿）
    city_aden: [[-550, 'small_city'], [1650, 'stockade'], [1839, 'small_city']], // 亚丁（2026-11-25 全时段五阶段定稿）
    city_aolinsuosi: [[-550, 'small_city'], [-348, 'stockade'], [-316, 'small_city']], // 奥林索斯：前348腓力二世夷平；前316卡山德于南侧10km建卡桑德雷亚石墙城承续（50km内）
    city_bosibolisi: [[-550, 'small_city'], [1050, 'stockade']], // 波斯波利斯（前550以帕萨尔加德/安善代填，前518波斯波利斯，前330后5km伊什塔赫尔，1050荒废）
    city_cagliari: [[-550, 'small_city']], // 卡利亚里（2026-11-25 全时段五阶段定稿）
    city_chios: [[-550, 'small_city']], // 希俄斯（2026-11-25 全时段五阶段定稿）
    city_deliboli: [[-550, 'small_city']], // 的黎波里（2026-11-25 全时段五阶段定稿）
    city_kalisituosi: [[-550, 'small_city']], // 卡里斯托斯（2026-11-25 全时段五阶段定稿）
    city_lemnos: [[-550, 'small_city']], // 莱姆诺斯（2026-11-25 全时段五阶段定稿）
    city_peierjiameng: [[-550, 'small_city'], [100, 'medium_city'], [262, 'small_city']], // 佩尔加蒙（罗马哈德良亚细亚都会10–15万含 medium_city 段）
    city_salonica: [[-550, 'small_city'], [1100, 'medium_city'], [1430, 'small_city']], // 佩拉（前315起衔接38km塞萨洛尼基，12世纪约15万含 medium_city 段）
    city_xiuta: [[-550, 'small_city']], // 休达（2026-11-25 全时段五阶段定稿）
    city_phaselis: [[-550, 'small_city'], [1250, 'stockade']], // 法塞利斯（2026-11-25 全时段五阶段定稿）
    city_tianshui: [[-550, 'small_city']], // 天水（2026-11-25 全时段五阶段定稿）
    city_thasos: [[-550, 'small_city']], // 萨索斯（2026-11-25 全时段五阶段定稿）
    // ---- 第三批 B：小城第 81–160 座全时段五阶段（2026-11-25 定稿） ----
    city_puyang: [[-550, 'small_city']], // 濮阳（2026-11-25 全时段五阶段定稿）
    city_dyrrachium: [[-550, 'small_city']], // 迪拉基乌姆（2026-11-25 全时段五阶段定稿）
    city_anbulajiya: [[-550, 'small_city']], // 安布拉基亚（2026-11-25 全时段五阶段定稿）
    city_liuxian: [[-550, 'small_city']], // 六安（2026-11-25 全时段五阶段定稿）
    city_perinthus: [[-550, 'small_city']], // 佩林索斯（2026-11-25 全时段五阶段定稿）
    city_yinzhou: [[-550, 'small_city']], // 绥德（2026-11-25 全时段五阶段定稿）
    city_danmoledi: [[-550, 'small_city'], [850, 'stockade']], // 耽摩栗底（2026-11-25 全时段五阶段定稿）
    city_kefalonia: [[-550, 'small_city']], // 凯法利尼亚（2026-11-25 全时段五阶段定稿）
    city_kelazuomeinai: [[-550, 'small_city']], // 克拉佐美奈（2026-11-25 全时段五阶段定稿）
    city_liaocheng: [[-550, 'small_city']], // 聊城（2026-11-25 全时段五阶段定稿）
    city_masaga: [[-550, 'small_city']], // 马萨加（2026-11-25 全时段五阶段定稿）
    city_mytilene: [[-550, 'small_city']], // 米蒂利尼（2026-11-25 全时段五阶段定稿）
    city_nabone: [[-550, 'small_city']], // 纳博讷（2026-11-25 全时段五阶段定稿）
    city_pantika: [[-550, 'small_city']], // 潘提卡彭（2026-11-25 全时段五阶段定稿）
    city_plovdiv: [[-550, 'small_city']], // 普罗夫迪夫（2026-11-25 全时段五阶段定稿）
    city_qinqiu: [[-550, 'small_city']], // 寝丘（2026-11-25 全时段五阶段定稿）
    city_sheweicheng: [[-550, 'small_city'], [400, 'stockade'], [1200, 'small_city']], // 舍卫城：5世纪衰落；1200起西侧48km巴赫赖奇兴起为德里苏丹—莫卧儿重镇（50km内，1872约2万）
    city_skiathos: [[-550, 'small_city']], // 斯基亚索斯（2026-11-25 全时段五阶段定稿）
    city_suez: [[-550, 'small_city']], // 苏伊士（尼科二世运河红海端要港克里斯马至奥斯曼港）
    city_wuzhong: [[-550, 'small_city']], // 无终（2026-11-25 全时段五阶段定稿）
    city_zakynthos: [[-550, 'small_city']], // 扎金索斯（2026-11-25 全时段五阶段定稿）
    city_zilakata: [[-550, 'small_city']], // 兹拉卡塔（2026-11-25 全时段五阶段定稿）
    city_mailuoe: [[-550, 'small_city'], [350, 'stockade']], // 麦罗埃（2026-11-25 全时段五阶段定稿）
    city_apollonia_illyria: [[-550, 'small_city']], // 阿波罗尼亚：4世纪淤塞后，南侧28km发罗拉港与东侧38km培拉特石堡全程承续（50km内）
    city_pengcheng: [[-550, 'small_city']], // 彭城（2026-11-25 全时段五阶段定稿）
    city_wangshecheng: [[-550, 'small_city']], // 王舍城：5世纪起北侧15km那烂陀、1200起北侧22km比哈尔沙里夫全程承续（50km内，1872年4.4万）
    city_banjiaxi: [[-550, 'small_city']], // 班加西（2026-11-25 全时段五阶段定稿）
    city_kaunos: [[-550, 'small_city'], [1450, 'stockade'], [1522, 'small_city']], // 考诺斯：15世纪淤废；1522苏莱曼大帝于西侧31km筑马尔马里斯石堡承续（50km内）
    city_marathus: [[-550, 'small_city']], // 马拉托斯（2026-11-25 全时段五阶段定稿）
    city_changzhou: [[-547, 'small_city']], // 延陵（2026-11-25 全时段五阶段定稿）
    city_anfeibolisi: [[-546, 'stockade'], [-437, 'small_city']], // 安菲波利斯：前437雅典殖民筑城；8世纪本址废弃后，西北42km塞雷斯石堡与东侧48km卡瓦拉港全程承续（50km内）
    city_julushicheng: [[-530, 'small_city']], // 居鲁士城（2026-11-25 全时段五阶段定稿）
    city_chenjun: [[-528, 'small_city']], // 新蔡（2026-11-25 全时段五阶段定稿）
    city_nisa: [[-520, 'small_city'], [1220, 'stockade']], // 尼萨（2026-11-25 全时段五阶段定稿）
    city_seuthopolis: [[-513, 'stockade'], [-320, 'small_city'], [-250, 'stockade'], [106, 'small_city']], // 塞乌托波利：前250毁废；106年图拉真于东南30km建旧扎戈拉石墙城承续（50km内，奥斯曼期约2万）
    city_aluoer: [[-500, 'small_city']], // 阿罗尔（2026-11-25 全时段五阶段定稿）
    city_amucheng: [[-500, 'small_city']], // 阿母城（2026-11-25 全时段五阶段定稿）
    city_ayuta: [[-500, 'small_city']], // 阿逾陀（2026-11-25 全时段五阶段定稿）
    city_bistam: [[-500, 'small_city']], // 比斯塔姆（2026-11-25 全时段五阶段定稿）
    city_colossae: [[-500, 'small_city']], // 科洛赛（2026-11-25 全时段五阶段定稿）
    city_fanyang: [[-500, 'small_city']], // 范阳（2026-11-25 全时段五阶段定稿）
    city_fanyanna: [[-500, 'small_city'], [1221, 'stockade']], // 巴米扬（2026-11-25 全时段五阶段定稿）
    city_guishancheng: [[-500, 'small_city']], // 贵山城（2026-11-25 全时段五阶段定稿）
    city_hedong: [[-500, 'small_city']], // 安邑（2026-11-25 全时段五阶段定稿）
    city_kailaina: [[-500, 'small_city']], // 凯莱奈（2026-11-25 全时段五阶段定稿）
    city_kesenza: [[-500, 'small_city']], // 科森扎（2026-11-25 全时段五阶段定稿）
    city_khiva: [[-500, 'small_city']], // 希瓦（2026-11-25 全时段五阶段定稿）
    city_linfen: [[-500, 'small_city']], // 临汾（2026-11-25 全时段五阶段定稿）
    city_magnesia_sipylum: [[-500, 'small_city']], // 马格尼西亚（2026-11-25 全时段五阶段定稿）
    city_maras: [[-500, 'small_city']], // 马拉什（2026-11-25 全时段五阶段定稿）
    city_nakhchivan: [[-500, 'small_city']], // 纳希切万（2026-11-25 全时段五阶段定稿）
    city_peiliang: [[-500, 'small_city']], // 佩利昂（2026-11-25 全时段五阶段定稿）
    city_perusia: [[-500, 'small_city']], // 佩鲁西亚（2026-11-25 全时段五阶段定稿）
    city_ravenna: [[-500, 'stockade'], [-27, 'small_city']], // 拉文纳（前500沼泽聚落，奥古斯都建克拉西斯军港）
    city_shicheng: [[-500, 'small_city']], // 郊郢（2026-11-25 全时段五阶段定稿）
    city_sofia: [[-500, 'stockade'], [-29, 'small_city']], // 索非亚（前500色雷斯部落，前29罗马塞尔迪卡筑砖石墙）
    city_verona: [[-500, 'stockade'], [-49, 'small_city']], // 维罗纳（前500威尼蒂/高卢聚落，前49罗马自治市筑墙）
    city_yuxian_sx: [[-500, 'small_city']], // 盂县（2026-11-25 全时段五阶段定稿）
    city_melos: [[-480, 'small_city']], // 米洛斯（2026-11-25 全时段五阶段定稿）
    city_torone: [[-480, 'small_city'], [1400, 'stockade']], // 托罗尼（2026-11-25 全时段五阶段定稿）
    city_daixian: [[-475, 'small_city']], // 灵仙（2026-11-25 全时段五阶段定稿）
    city_langya: [[-473, 'small_city']], // 琅琊（2026-11-25 全时段五阶段定稿）
    city_danjier: [[-450, 'small_city']], // 丹吉尔（2026-11-25 全时段五阶段定稿）
    city_asu: [[-440, 'small_city'], [400, 'stockade'], [1260, 'small_city']], // 塔纳伊斯（2026-11-25 全时段五阶段定稿）
    city_brundisium: [[-430, 'small_city']], // 布林迪西（2026-11-25 全时段五阶段定稿）
    city_pylos: [[-425, 'small_city']], // 皮洛斯（2026-11-25 全时段五阶段定稿）
    city_waerna: [[-425, 'small_city']], // 瓦尔纳（2026-11-25 全时段五阶段定稿）
    city_heersongniesi: [[-421, 'small_city'], [1399, 'stockade'], [1783, 'small_city']], // 赫尔松涅斯（2026-11-25 全时段五阶段定稿）
    city_dion: [[-420, 'small_city']], // 迪翁：5世纪毁废后，西北38km韦里亚与南侧18km普拉塔蒙石堡全程承续（50km内）
    city_zhongshan: [[-414, 'small_city']], // 中山（2026-11-25 全时段五阶段定稿）
    city_rhodes: [[-408, 'small_city']], // 罗得城（2026-11-25 全时段五阶段定稿）
    city_aksum: [[-400, 'stockade'], [100, 'small_city'], [900, 'stockade']], // 阿克苏姆（前400达姆特期聚落，1世纪帝国兴起，900迁都衰落）
    city_brescia: [[-400, 'small_city']], // 布里克西亚（2026-11-25 全时段五阶段定稿）
    city_daling: [[-400, 'small_city']], // 大陵（2026-11-25 全时段五阶段定稿）
    city_erzincan: [[-400, 'small_city']], // 埃尔津詹（2026-11-25 全时段五阶段定稿）
    city_fangzi: [[-400, 'small_city']], // 房子（2026-11-25 全时段五阶段定稿）
    city_guizhou_hb: [[-400, 'small_city']], // 归州（2026-11-25 全时段五阶段定稿）
    city_jimo: [[-400, 'small_city']], // 即墨（2026-11-25 全时段五阶段定稿）
    city_jingling: [[-400, 'small_city']], // 竟陵（2026-11-25 全时段五阶段定稿）
    city_kalaqi: [[-400, 'stockade'], [1839, 'small_city']], // 卡拉奇（2026-11-25 全时段五阶段定稿）
    // ── 第三批 C（小城 161–240）────────────────────────────────────
    city_patras: [[-400, 'small_city']], // 帕特雷：前400—1870小城：亚该亚同盟与罗马殖民港城，拜占庭威尼斯奥斯曼山顶石堡1.5–2.5万。
    city_ruspina: [[-400, 'small_city']], // 鲁斯皮纳：前400—1870小城：腓尼基罗马港城，阿拉伯起紧邻莫纳斯提尔石砌里巴特要塞承续。
    city_thaton: [[-400, 'small_city'], [1057, 'stockade'], [1287, 'small_city']], // 直通：1057蒲甘破城迁民；1287起南侧5–10km马达班与1826毛淡棉承续（50km内，1872年4.6万；注：库内坐标实指毛淡棉）
    city_tikal: [[-400, 'stockade'], [100, 'small_city'], [950, 'stockade'], [1450, 'small_city']], // 蒂卡尔：前400前古典聚落；100古典石构城邦（700全境峰值6–9万）；950崩溃废弃；1450起南侧30km佩滕湖岛城诺赫佩滕/弗洛雷斯承续（50km内）
    city_lilybaeum: [[-396, 'small_city']], // 利利拜乌姆：前396—1870小城：迦太基巨石军港马萨拉，1861普查约3万。
    city_ancona: [[-387, 'small_city']], // 安科纳：前387—1870小城：叙拉古殖民地、罗马要港至海上共和国，1861普查4.6万。
    city_xiapi: [[-356, 'small_city']], // 下邳：前356—1870小城：秦汉下邳国至明清邳州砖石城池。
    city_longzhou: [[-350, 'small_city']], // 汧源：前350—1870小城：秦汉汧县至明清陇州砖土城防重镇。
    city_weinan: [[-350, 'small_city']], // 渭南：前350—1870小城：秦下邽至明清渭南砖石县城。
    city_xindu: [[-350, 'small_city']], // 信都：前350—1870小城：战国赵信都至明清冀州直隶州砖石城池。
    city_kabyle: [[-341, 'small_city']], // 卡比莱：前341—1870小城：色雷斯石墙军镇，6世纪末起10km扬博尔承续。
    city_pyongyang: [[-334, 'small_city'], [668, 'stockade'], [918, 'small_city']], // 平壤：前334—667小城：乐浪郡至高句丽石墙都城；668城寨：唐罗灭高句丽后废墟；918小城：高丽复建西京至朝鲜3–5万。
    city_kandaha: [[-330, 'small_city']], // 坎大哈：前330—1870小城：阿拉霍西亚亚历山大城至杜兰尼首都3–6万。
    city_mazaka: [[-330, 'small_city']], // 凯撒利亚马扎卡：前330—1870小城：卡帕多西亚都城至奥斯曼开塞利玄武岩石墙3–6万。
    city_huzhan: [[-329, 'small_city']], // 忽毡：前329—1870小城：极远亚历山大城（苦盏）砖土卫城2–3万。
    city_wuqi: [[-325, 'small_city']], // 乌奇：前325—1870小城：印度河亚历山大城、德里苏丹前期信德首府砖构重镇。
    city_langzhong_gucheng: [[-314, 'small_city']], // 隆城：前314—1870小城：秦阆中县至明清保宁府砖石城垣完固。
    city_hanzhong: [[-312, 'small_city']], // 南郑：前312—1870小城：秦汉汉中郡至明清汉中府砖石大城。
    city_jinzhou_shanxi: [[-312, 'small_city']], // 安康：前312—1870小城：秦汉西城县至明清兴安府砖石城池。
    city_aidesa: [[-302, 'small_city']], // 埃德萨：前302—1870小城：奥斯若恩都城、十字军伯国首府至奥斯曼乌尔法石墙3–5万。
    city_al_arish: [[-300, 'stockade'], [100, 'small_city']], // 阿里什：前300城寨（托勒密西奈沙地边防小镇）；100小城（罗马—奥斯曼西奈边防石堡要塞）
    city_apamea: [[-300, 'small_city']], // 阿帕梅亚：前300—1870小城：塞琉古罗马大城，1157大震后紧邻马迪克石堡延续。
    city_baalbek: [[-300, 'small_city']], // 巴勒贝克：前300—1870小城：罗马巨石神庙群至阿拉伯石砌卫城堡垒。
    city_chaoyang: [[-300, 'small_city']], // 朝阳：前300—1870小城：三燕龙城都城、隋唐营州、辽金兴中府砖城至清朝阳府。
    city_emesa: [[-300, 'small_city']], // 埃梅萨：前300—1870小城：罗马名城至奥斯曼霍姆斯玄武岩石墙2–3万。
    city_famagusta: [[-300, 'small_city']], // 法马古斯塔：前300以北侧10km萨拉米斯代填；后由法马古斯塔古港至威尼斯星形石城延续
    city_feiru: [[-300, 'small_city']], // 肥如：前300—1870小城：燕秦辽西郡至明清永平府砖石边防重镇。
    city_fuling: [[-300, 'small_city']], // 涪陵：前300—1870小城：巴国枳邑至明清涪州石砌州城。
    city_fushi: [[-300, 'small_city']], // 肤施：前300—1870小城：秦上郡肤施至明清延安府砖石山城要塞。
    city_juli: [[-300, 'small_city']], // 巨里：前300—1870小城：秦汉东平陵至明清章丘砖石县城。
    city_kangavar: [[-300, 'small_city']], // 坎加瓦尔：前300—1870小城：呼罗珊大道石构神庙要站至恺加万级驿道城镇。
    city_liaoyang: [[-300, 'small_city']], // 襄平：前300—1870小城：辽东郡治襄平、辽金东京至明清辽阳砖石巨城。
    city_marand: [[-300, 'small_city']], // 马兰德：前300—1870小城：阿塞拜疆西北古商道设防砖土城镇。
    city_mianchi: [[-300, 'small_city']], // 渑池：前300—1870小城：崤函古道县治城防历代延续。
    city_nakhshab: [[-300, 'small_city']], // 纳赫沙布：前300—1870小城：粟特名城至卡尔希砖城，布哈拉第二重镇2–3万。
    city_nis: [[-300, 'small_city']], // 尼什：前300—1870小城：罗马纳伊苏斯至奥斯曼巨石尼什要塞1.5–2万。
    city_peitra: [[-300, 'small_city'], [700, 'stockade'], [1115, 'small_city']], // 佩特拉：700废弃；1115十字军于东北25km筑肖巴克巨型石堡承续（50km内）
    city_sicca: [[-300, 'small_city']], // 锡卡：前300—1870小城：努米底亚罗马至奥斯曼山巅石堡卡夫。
    city_synnada: [[-300, 'small_city']], // 辛纳达：前300—1870小城：弗里吉亚名城，中世起28km阿菲永巨岩城堡承续2–3万。
    city_taron: [[-300, 'small_city']], // 塔龙：前300—1870小城：古亚美尼亚塔龙重镇至奥斯曼穆什1.5–2万。
    city_winchester: [[-300, 'stockade'], [200, 'small_city']], // 温彻斯特：前300—199城寨：铁器山堡与罗马初期无石墙土堤城镇；200小城：筑石砌城墙至威塞克斯王都，1871普查1.6万。
    city_yazide: [[-300, 'small_city']], // 亚兹德：前300—1870小城：丝路绿洲砖墙名城3–5万。
    city_zeugma: [[-300, 'small_city']], // 泽乌格马：前300—1870小城：罗马桥头巨镇峰值7万，7世纪后12km比雷吉克崖堡承续。
    city_lintao: [[-279, 'small_city']], // 狄道：前279—1870小城：秦汉陇西郡至明清临洮府砖石边城。
    city_yiling: [[-278, 'small_city']], // 夷陵：前278—1870小城：楚夷陵至明清宜昌府砖石城池。
    city_beileinisi: [[-275, 'small_city'], [550, 'stockade']], // 贝雷尼斯：前275—549小城：托勒密罗马红海石构海港；550城寨：6世纪中叶彻底废弃。
    city_lanling: [[-256, 'small_city']], // 氶城：前256—1870小城：楚兰陵至明清峄县城垣延续。
    city_huzhou: [[-248, 'small_city']], // 湖州：前248—1870小城：楚菰城至明清湖州府砖石大城5–8万。
    city_zaragoza: [[-226, 'small_city']], // 萨拉戈萨：前226—1870小城：罗马石墙城、阿拉贡都城，1870年前6–7万。
    city_binzhou2: [[-221, 'small_city']], // 新平：前221—1870小城：秦汉新平郡至明清邠州砖石城垣。
    city_chenzhou2: [[-221, 'small_city']], // 沅陵：前221—1870小城：秦黔中郡至明清辰州府砖石城池。
    city_hefei: [[-221, 'small_city']], // 合肥：前221—1870小城：三国新城至明清庐州府砖石大城5–7万。
    city_jiaxing: [[-221, 'small_city']], // 嘉兴：前221—1870小城：秦由拳至明清嘉兴府砖石城池5–8万。
    city_mianyang: [[-221, 'small_city']], // 涪城：前221—1870小城：秦汉涪县至明清绵州砖石城池。
    city_pingyuan: [[-221, 'small_city']], // 平原城：前221—1870小城：秦汉平原郡至明清平原/德州砖城。
    city_qiaojun: [[-221, 'small_city']], // 谯县：前221—1870小城：曹魏陪都至明清亳州砖石城池。
    city_qingyuan: [[-221, 'small_city']], // 清远：前221—1870小城：秦汉中宿至明清北江砖石县城。
    city_qucheng: [[-221, 'small_city']], // 朐城：前221—1870小城：秦汉朐县至明清海州直隶州砖石城垣。
    city_quzhou: [[-221, 'small_city']], // 信安：前221—1870小城：秦汉新安至明清衢州府砖石城池。
    city_shanxian: [[-221, 'small_city']], // 剡城：前221—1870小城：秦汉剡县至明清嵊县砖石城池。
    city_shunchang: [[-221, 'small_city']], // 顺昌：前221—1870小城：唐宋顺昌府至明清颍州府砖石城垣。
    city_wuzhou: [[-221, 'small_city']], // 金华：前221—1870小城：秦东阳郡至明清金华府砖石大城。
    city_xucheng: [[-221, 'small_city']], // 符离：前221—1870小城：秦汉符离至明清宿州砖石城池。
    city_yancheng2: [[-221, 'small_city']], // 郾城：前221—1870小城：秦汉郾县至明清城防延续。
    city_yongqiu: [[-221, 'small_city']], // 雍丘：前221—1870小城：秦汉雍丘至明清杞县砖石城池。
    city_zhongli: [[-221, 'small_city']], // 盱眙：前221—1870小城：秦汉盱眙至明清淮河渡口重镇。
    city_linqiong: [[-220, 'small_city']], // 临邛：前220—1870小城：秦汉临邛至明清邛州砖石城池。
    city_piacenza: [[-218, 'small_city']], // 普拉森提亚：前218—1870小城：罗马波河要塞殖民城，1861普查3.9万。
    city_tarraco: [[-218, 'small_city']], // 塔拉科：前218—1870小城：罗马近西班牙首府巨石城墙，近世2万。
    city_bushan: [[-214, 'small_city']], // 布山：前214—1870小城：秦桂林郡、汉郁林郡至明清贵县城垣延续。
    city_chilechuan: [[-214, 'small_city'], [1368, 'stockade'], [1870, 'small_city']], // 九原：前214—1367小城：秦九原、汉五原、唐丰州边防城；1368城寨：明清土默特游牧区无墙；1870小城：同治九年包头筑城破万。
    city_longchuan: [[-214, 'small_city']], // 龙川：前214—1870小城：秦赵佗佗城至明清龙川县城垣延续。
    city_cirta: [[-204, 'small_city']], // 奇尔塔：前204—1870小城：努米底亚王都至奥斯曼断崖石城3–4万。
    city_chaisang: [[-202, 'small_city']], // 柴桑：前202—1870小城：汉柴桑至明清九江府砖石城池。
    city_dangyang: [[-202, 'small_city']], // 当阳：前202—1870小城：汉当阳至明清县治城防延续。
    city_ganquanyi: [[-202, 'small_city']], // 武都：前202—1870小城：汉武都郡、仇池至明清阶州石筑山城。
    city_guiyang: [[-202, 'small_city']], // 桂阳：前202—1870小城：汉桂阳郡至明清郴州直隶州砖石城池。
    city_guozhou: [[-202, 'small_city']], // 南充：前202—1870小城：汉安汉至明清顺庆府砖石城池。
    city_hailing: [[-202, 'small_city']], // 海陵：前202—1870小城：汉海陵至明清泰州砖石城池。
    city_hejian: [[-202, 'small_city']], // 乐成：前202—1870小城：汉河间国至明清河间府砖石大城。

    // ── 第三批 D（小城 241–320）────────────────────────────────────
    city_huangchuan: [[-202, 'small_city']], // 弋阳：前202—1870小城：西汉弋阳县、魏晋弋阳郡、唐宋明清光州直隶州（潢川）砖石城池完固，淮南重镇小城。
    city_jiangyang: [[-202, 'small_city']], // 江阳：前202—1870小城：西汉犍为郡江阳县、南北朝泸州至明清泸州直隶州砖石城垣，川南长江要津小城。
    city_jingzhou2: [[-202, 'small_city']], // 蓨城：前202—1870小城：西汉勃海郡蓨县（周亚夫封地），隋唐宋明清景州砖石城池延续，冀东南稳定小城。
    city_jiuzi: [[-202, 'small_city']], // 姑孰：前202—1870小城：汉丹阳郡当涂/姑孰（东晋桓温驻节），宋明清太平府砖石大城，长江下游重镇小城。
    city_junzhou: [[-202, 'small_city']], // 武当：前202—1870小城：西汉南阳郡武当县，隋唐宋明清均州（丹江口）砖石州城，汉水上游重镇小城。
    city_leshan: [[-202, 'small_city']], // 乐山：前202—1870小城：西汉南安县，北周唐宋嘉州至明清嘉定府砖石城池，岷江大渡河汇口重镇小城。
    city_longxi: [[-202, 'small_city']], // 襄武：前202—1870小城：西汉陇西郡治襄武，唐渭州、宋明清巩昌府（陇西）砖石边防重镇，稳定小城。
    city_lueyang: [[-202, 'small_city']], // 略阳：前202—1870小城：西汉沮县、南北朝唐宋兴州（南宋抗金前线）、明清略阳县石砌山城，稳居小城。
    city_luling: [[-202, 'small_city']], // 庐陵：前202—1870小城：西汉庐陵县，隋唐宋吉州至明清吉安府砖石大城，赣中重镇小城。
    city_nanpu: [[-202, 'small_city']], // 南浦：前202—1870小城：西汉朐忍西翼、蜀汉南浦县，唐宋万州至明清万县石城，川东长江要埠小城。
    city_qianshan: [[-202, 'small_city']], // 潜山：前202—1870小城：本址西汉皖县（庐江郡治）、唐宋舒州至明清潜山县砖城延续
    city_qichun: [[-202, 'small_city']], // 蕲春：前202—1870小城：西汉江夏郡蕲春县，北周唐宋明清蕲州砖石州城（李时珍故里），长江北岸小城。
    city_tanzhong: [[-202, 'small_city']], // 潭中：前202—1870小城：西汉郁林郡潭中县，唐宋明清柳州府砖石城池，桂中重镇小城。
    city_tuhe: [[-202, 'small_city']], // 徒河：前202—1870小城：西汉辽西郡徒河县，辽金元明清锦州府砖石巨城（辽西走廊锁钥），稳定小城。
    city_wanling: [[-202, 'small_city']], // 宛陵：前202—1870小城：西汉丹阳郡治宛陵，隋唐宋宣州至明清宁国府（宣城）砖石大城，皖南重镇小城。
    city_wenzhou: [[-202, 'small_city']], // 永嘉：前202—1870小城：西汉东瓯/永宁县、东晋永嘉郡（郭璞筑城），唐宋明清温州府砖石海港大城（19世纪约6万—8万，未破10万）。
    city_wudingzhou: [[-202, 'small_city']], // 乐安：前202—1870小城：西汉千乘郡厌次/乐安，唐宋棣州至明清武定府（惠民）砖石城池，鲁北重镇小城。
    city_wuling: [[-202, 'small_city']], // 常德：前202—1870小城：西汉武陵郡临沅/索县，唐宋朗州/鼎州至明清常德府砖石大城，湘西北商埠小城。
    city_xuanhu: [[-202, 'small_city']], // 悬瓠：前202—1870小城：西汉汝南郡平舆/上蔡西翼，南北朝悬瓠城、唐宋蔡州至明清汝宁府砖石城池，豫南重镇小城。
    city_yanping: [[-202, 'small_city']], // 延平：前202—1870小城：汉冶县西翼南平、五代南唐剑州、宋南剑州至明清延平府（南平）石砌山城，闽江上游咽喉小城。
    city_zaoyang: [[-202, 'small_city']], // 枣阳：前202—1870小城：西汉南阳郡蔡阳/舂陵（汉光武帝故里），唐宋（孟珙守枣阳）至明清枣阳县砖石城防，稳居小城。
    city_pengze: [[-201, 'small_city']], // 彭泽：前201—1870小城：西汉豫章郡彭泽县（陶渊明任县令），唐宋明清湖口—彭泽长江江防县城，稳定小城。
    city_xuanhua: [[-201, 'small_city']], // 宣化：前201—1870小城：西汉上谷郡下落/沮阳，唐武州、辽金宣德州至明清宣府镇/宣化府砖石九边重镇，全程小城。
    city_amorium: [[-200, 'small_city'], [1400, 'stockade']], // 阿莫里乌姆：前200—1399小城：弗里吉亚名城与拜占庭安纳托利亚军区首府（838年遭阿拔斯洗劫后仍续存至11世纪末，1116年归塞尔柱）；1400城寨：中世纪晚期逐渐荒废，奥斯曼期仅余小村遗址。
    city_certima: [[-200, 'stockade'], [-27, 'small_city']], // 克尔蒂马：前200城寨（凯尔特伊比利亚土石山堡）；前27小城（邻城比利比利斯与25km卡拉塔尤德石城代填）
    city_contrebia: [[-200, 'stockade'], [750, 'small_city']], // 孔特雷比亚：前200城寨（部落山堡，前74毁弃）；750小城（邻城18km达罗卡中世纪砖石城代填）
    city_dingyuan: [[-200, 'small_city']], // 定远：前200—1870小城：西汉曲阳/东城，南北朝唐宋明清定远县（江淮北翼砖石县城，含50km内滁州西缘），稳定小城。
    city_jiaoxi: [[-200, 'small_city']], // 黔陬：前200—1870小城：西汉琅琊郡黔陬县，唐宋板桥镇/胶西县至明清胶州直隶州砖石城池与海港商埠，稳定小城。
    city_juye: [[-200, 'small_city']], // 巨野：前200—1870小城：西汉山阳郡巨野县，唐宋济州至明清巨野县城垣延续（50km口径含济宁西翼），稳居小城。
    city_kokand: [[-200, 'small_city']], // 浩罕：前200—1870小城：大宛古绿洲重镇，18—19世纪浩罕汗国首都，筑厚重城垣与汗王宫，1870年前人口约5万—8万人（未破10万）。
    city_linqing: [[-200, 'small_city']], // 临清：前200—1870小城：西汉清渊/临清，明清京杭运河头号钞关（万历年间居全国八大钞关之首）与直隶州砖城，常住约5万—8万（未稳破10万）。
    city_lujiang: [[-200, 'small_city']], // 庐江：前200—1870小城：西汉庐江郡舒县/龙舒，隋唐宋明清庐江县砖石城池，巢湖南翼重镇小城。
    city_obulco: [[-200, 'small_city']], // 奥布尔科：前200—1870小城：图尔德塔尼亚与罗马贝提卡行省石构自治城（波尔库纳），安达卢斯至卡斯蒂利亚石堡城防延续，全程小城。
    city_ocilis: [[-200, 'stockade'], [50, 'small_city']], // 奥基利斯：前200—49城寨：凯尔特伊比利亚山丘据点（不足1万无完整石城）；50小城：罗马1世纪筑石城墙与三拱凯旋门，安达卢斯曼苏尔驻军筑梅迪纳塞利石堡延续至近世。
    city_sailan: [[-200, 'small_city']], // 讹答剌：前200—1870小城：库内坐标实指赛蓝/奇姆肯特（讹答剌故城在西北120km），历代筑堡设防全程小城
    city_shymkent: [[-200, 'small_city']], // 赛兰/奇姆肯特：丝路北道筑城重镇，全程小城
    city_salamanca: [[-200, 'stockade'], [50, 'small_city']], // 萨拉曼卡：前200—49城寨：维托内斯人土石山堡（汉尼拔前220年曾攻克，早期不足1万）；50小城：罗马筑石桥与石城墙，中世纪莱昂王国大学名城，1860年代约1.6万—2万人。
    city_sana: [[-200, 'small_city']], // 三阿：前200—1870小城：西汉临淮郡平安/高邮北翼（东晋谢玄三阿大捷），唐宋明清宝应县运河砖石城池，稳居小城。
    city_semnan: [[-200, 'small_city']], // 塞姆南：前200—1870小城：安息库米斯行省绿洲商镇，伊斯兰至萨非/恺加期呼罗珊大道砖墙重镇，19世纪约1万—2万人。
    city_shicheng_hb: [[-200, 'small_city']], // 石城：前200—1870小城：西汉右北平郡石城/土垠，唐宋明清丰润/开平（唐山一带）砖城延续，冀东稳定小城。
    city_trento: [[-200, 'stockade'], [-25, 'small_city']], // 特里登图姆：前200—前26城寨：雷蒂亚/凯尔特阿尔卑斯河谷聚落；前25小城：罗马奥古斯都升格特里登图姆并筑石城墙，中世纪特伦托采邑主教区石堡首府（1545年特伦托会议），19世纪约1.5万—2万人。
    city_xinye: [[-200, 'small_city']], // 新野：前200—1870小城：西汉南阳郡新野县（刘备屯驻新野），唐宋明清南阳盆地南翼县城，稳定小城。
    city_toledo: [[-193, 'small_city']], // 托莱多：前193—1870小城：罗马托莱图姆巨岩石城、西哥特王国首都、泰法重镇及卡斯蒂利亚王都，16世纪峰值约6万（未破10万），19世纪约2万人。
    city_bologna: [[-189, 'small_city']], // 博诺尼亚：前189—1870小城：罗马殖民城与中世纪大学名城；1870城区约9–10万压线未破（1901方实破10.21万）
    city_talavera: [[-181, 'small_city']], // 塔拉韦拉：前181—1870小城：罗马凯撒布里加、安达卢斯筑三道石墙塔拉韦拉（塔霍河要津）与卡斯蒂利亚陶瓷重镇，全程小城。
    city_yiluolucheng: [[-177, 'small_city']], // 伊逻卢：前177—1870小城：西域龟兹古国都城延城/伊逻卢（库车），唐安西都护府驻地、明清库车回城与清代砖土城垣，19世纪约2万—4万人。
    city_wuwei: [[-176, 'small_city']], // 姑臧：前176—1870小城：西汉武威郡治姑臧，五凉国都（河西第一大城，数万级）、唐凉州至明清凉州府砖石巨城，稳定小城。
    city_numantia: [[-153, 'small_city'], [-133, 'stockade'], [1119, 'small_city']], // 努曼提亚：前153小城（前2世纪石砌城墙筑垒）；前133城寨（小西庇阿夷平荒废）；1119小城（邻城7km索里亚筑石城代填）
    city_copan: [[-150, 'stockade'], [426, 'small_city'], [950, 'stockade']], // 科潘：前150—425城寨：前古典期河谷农耕聚落；426—949小城：玛雅古典期科潘王朝兴建石构神庙与象形文字阶梯，9世纪初峰值约2万人；950城寨：王朝崩溃后于10世纪初彻底废弃沦丛林废墟。
    city_shuofang: [[-127, 'small_city'], [1227, 'stockade']], // 朔方：前127—1226小城：汉武帝卫青收河套筑朔方城，北朝唐丰州西翼与西夏河套城防延续；1227城寨：蒙古灭西夏后河套西北回归游牧草原，明清至1870年尚无砖石城镇。
    city_bieshibali: [[-126, 'small_city'], [1400, 'stockade'], [1771, 'small_city']], // 务涂城：前126—1399小城：西汉车师后王庭务涂谷、唐北庭都护府、高昌回鹘与元代别失八里重镇；1400—1770城寨：明代东察合台战乱后古城废弃；1771小城：清乾隆三十六年就近筑孚远城（吉木萨尔），设县驻防恢复小城。
    city_shache: [[-126, 'small_city']], // 渠莎：前126—1870小城：西域莎车古国、明清叶尔羌汗国首都与清代叶尔羌办事大臣驻地，砖土城垣宏伟，19世纪约3万—5万人。
    city_shule: [[-126, 'small_city']], // 盘橐：前126—1870小城：西域疏勒古国（班超盘橐城）、喀喇汗王朝东都与清代喀什噶尔重镇，19世纪约4万—6万人。
    city_yutian2: [[-126, 'small_city']], // 于阗：前126—1870小城：丝路南道于阗古国都城、喀喇汗至清代和阗直隶州，砖土绿洲城池延续，19世纪约2万—4万人。
    city_palma: [[-123, 'small_city']], // 帕尔马：前123—1870小城：罗马帕尔马殖民城、安达卢斯马约卡港、阿拉贡王国都城与西班牙星形石墙首府，1860年代约5万人。
    city_tortona: [[-120, 'small_city']], // 托尔托纳：前120—1870小城：罗马德尔托纳殖民石城、伦巴第同盟要塞与萨伏依筑垒重镇（1155年遭巴巴罗萨毁后重建），全程小城。
    city_anding: [[-114, 'small_city']], // 安定：前114—1870小城：西汉安定郡治高平/临泾，北朝唐宋明清泾州直隶州与镇原城垣延续，陇东咽喉小城。
    city_cangwu: [[-111, 'small_city']], // 苍梧：前111—1870小城：汉武帝置苍梧郡治广信（交趾刺史部治所），唐宋明清梧州府砖石大城，两广总督曾驻节于此，稳定小城。
    city_dunhuang: [[-111, 'small_city'], [1524, 'stockade'], [1725, 'small_city']], // 敦煌：前111—1523小城：汉武帝置敦煌郡，魏晋唐沙州（归义军）至元沙州路丝路锁钥；1524—1724城寨：明嘉靖三年闭嘉峪关弃关西诸卫，沙州城荒废两百年；1725小城：清雍正三年筑沙州卫城（后升敦煌县）移民屯垦复为小城。
    city_gaoliang: [[-111, 'small_city']], // 高凉：前111—1870小城：汉高凉县、南朝冼夫人高凉郡、唐宋明清高州府（茂名/高州）砖石城池，粤西重镇小城。
    city_haiyang: [[-111, 'small_city']], // 海阳：前111—1870小城：汉揭阳东翼、东晋海阳县、隋唐宋明清潮州府砖石大城（明清约5万—8万，未破10万），粤东重镇小城。
    city_hepu: [[-111, 'small_city']], // 海门：前111—1870小城：汉武帝置合浦郡（海上丝路始发港），唐宋明清廉州府砖石城池，北部湾重镇小城。
    city_hezhou: [[-111, 'small_city']], // 临贺：前111—1870小城：西汉苍梧郡临贺县、三国临贺郡、隋唐宋明清贺州/贺县石城，湘粤桂咽喉小城。
    city_jianchang: [[-111, 'small_city']], // 邛都：前111—1870小城：汉武帝置越巂郡治邛都，唐巂州、元建昌路至明清宁远府（西昌）砖石卫城，川滇门户小城。
    city_lingqu: [[-111, 'small_city']], // 始安：前111—1870小城：西汉零陵郡始安县、三国始安郡、唐桂州至宋明清桂林府（广西省会，砖石城池完固，19世纪约5万—7万）。
    city_raozhou: [[-111, 'small_city']], // 鄱阳：前111—1870小城：秦汉番阳县、三国鄱阳郡、隋唐宋明清饶州府砖石大城，鄱阳湖东岸重镇小城。
    city_yongzhou_hn: [[-111, 'small_city']], // 泉陵：前111—1870小城：西汉零陵郡泉陵县，隋唐宋明清永州府（零陵）砖石城池，湘南重镇小城。
    city_zhangye: [[-111, 'small_city']], // 张掖：前111—1870小城：汉武帝置张掖郡（河西四郡中枢），北凉故都、西夏甘州至明清甘州府砖石巨城，全程小城。
    city_zhaoqing: [[-111, 'small_city']], // 肇庆：前111—1870小城：西汉高要县，隋唐端州、宋明清肇庆府（明清两广总督驻节近两百年，宋代砖城完好），稳定小城。
    city_boyang: [[-110, 'small_city']], // 奉高：前110—1870小城：西汉泰山郡治奉高（泰山封禅重镇），唐宋乾封/奉符至金元明清泰安府砖石大城，全程小城。
    city_aoermuci: [[-100, 'stockade'], [1240, 'small_city']], // 奥尔穆茨：前100—1239城寨：早期日耳曼与斯拉夫木土堡寨（大摩拉维亚据点，不足1万无完整石墙）；1240小城：13世纪初建摩拉维亚王室石墙城（1241年抵御蒙古），哈布斯堡星形要塞重镇，1869年约1.5万人。
    city_avignon: [[-100, 'stockade'], [50, 'small_city']], // 阿维尼翁：前100—49城寨：高卢卡瓦雷斯人河岸据点；50小城：罗马阿维尼奥筑石城墙，1309—1377年教皇驻节筑宏伟石墙（约3万—4万），1866年普查约3.6万人。
    city_balikun: [[-100, 'stockade'], [1731, 'small_city']], // 巴里坤：前100—1730城寨：匈奴蒲类国至准噶尔时期天山北麓游牧草原，无固定砖石城垣；1731小城：清雍正九年筑巴里坤汉城（后增筑满城设镇西府），驻军屯垦成为东疆砖石重镇。
    city_belgrade: [[-100, 'stockade'], [86, 'small_city']], // 贝尔格莱德：前100—85城寨：凯尔特斯科迪斯基人辛吉杜努姆土石寨；86小城：罗马第四弗拉维亚军团筑石砌要塞，拜占庭、塞尔维亚与奥斯曼卡莱梅格丹巨堡，1870年前约2.5万—3万人。
    city_coimbra: [[-100, 'stockade'], [50, 'small_city']], // 科英布拉：前100—49城寨：卢西塔尼亚早期聚落；50小城：罗马艾米尼乌姆筑石墙与水道，1139—1255年葡萄牙早期首都及大学名城，19世纪约1.5万人。
    city_geneva: [[-100, 'stockade'], [280, 'small_city']], // 日内瓦：前100—279城寨：阿洛布罗基人木土山堡（前58年凯撒断桥处）及早期无墙罗马市镇；280小城：3世纪末筑高卢-罗马石城墙，宗教改革加尔文派共和国，1870年约4.6万人。
    city_limerick: [[-100, 'stockade'], [1200, 'small_city']], // 利默里克：前100—1199城寨：爱尔兰香农河口早期聚落与812年维京木栅商站（不足1万无石墙）；1200小城：盎格鲁-诺曼筑约翰王石堡与环城石墙，1841年峰值4.8万、1871年3.9万人。
    city_nixiya: [[-100, 'small_city']], // 尼凯亚：前100—1870小城：希腊化与罗马比提尼亚名城（325年尼西亚公会议），5公里双层罗马-拜占庭巨石砖墙完好，1204—1261年尼西亚帝国首都，奥斯曼伊兹尼克瓷业重镇（巨墙犹存不降级）。
    city_oushi: [[-100, 'stockade'], [50, 'small_city']], // 欧什：前100—49城寨：阿基坦奥斯基人山丘聚落埃林贝里斯；50小城：罗马奥古斯塔·奥斯科鲁姆石构重镇，中世纪加斯科涅首府与大教堂石城，1866年约1.2万人。
    city_pisa: [[-100, 'small_city']], // 比萨：前100—1870小城：伊特鲁里亚与罗马石墙港城，中世纪海上共和国峰值4万—5万人，佛罗伦萨与托斯卡纳时期筑石墙延续，1871年约5万人。
    city_ragusa: [[-100, 'small_city']], // 拉古萨：前100—1870小城：南侧15km罗马埃皮道鲁姆（50km内）承续至7世纪建拉古萨/杜布罗夫尼克，筑地中海最坚固巨石海防城墙，拉古萨共和国繁盛数百年，19世纪约1万人。

    // ── 第三批 E（小城 321–400）────────────────────────────────────
    city_salona: [[-100, 'small_city']], // 萨洛纳：前100—1870小城：罗马达尔马提亚首府萨洛纳；约614年遭阿瓦尔毁城后，居民迁西南5km戴克里先宫（斯普利特，50km口径内），威尼斯与奥地利期石墙港城延续（19世纪约1.5万人）。
    city_segusio: [[-100, 'stockade'], [50, 'small_city']], // 塞古西奥：前100—49城寨：阿尔卑斯山麓科蒂乌斯部落山丘聚落；50小城：罗马1世纪筑石城墙与奥古斯都凯旋门，中世纪萨伏依王朝苏萨石堡重镇，全程小城。
    city_shamaxi: [[-100, 'small_city']], // 沙马基：前100—1870小城：高加索阿尔巴尼亚商镇、希尔万沙王朝都城（9—16世纪）及沙马基汗国首府，1859年大震前约2万—3万人。
    city_sirmium: [[-100, 'stockade'], [70, 'small_city'], [582, 'stockade'], [1200, 'small_city']], // 西尔米乌姆：前100—69城寨：伊利里亚—凯尔特聚落；70—581小城：罗马弗拉维殖民城与四帝共治都城之一；582—1199城寨：阿瓦尔攻陷夷平后长期衰落；1200小城：匈牙利—奥斯曼—哈布斯堡斯雷姆斯卡米特罗维察边防城镇复振。
    city_skopje: [[-100, 'stockade'], [80, 'small_city']], // 斯科普里：前100—79城寨：达尔达尼亚部落聚落；80小城：罗马建斯库皮殖民城（518年大震后查士丁尼重筑卡莱石堡），塞尔维亚杜尚帝国首都与奥斯曼于斯屈布重镇（19世纪约2万—3万人）。
    city_talas: [[-100, 'small_city']], // 怛罗斯：前100—1870小城：丝路北道粟特与喀喇汗名城塔拉斯（751年怛罗斯之战），中世纪至浩罕/沙俄奥利耶阿塔（塔拉兹）筑堡延续，稳居小城。
    city_vercelli: [[-100, 'stockade'], [-49, 'small_city']], // 韦尔切利：前100—前50城寨：凯尔特利比西人土堡聚落；前49小城：罗马升自治市筑石构城建，中世纪自由市与萨伏依要塞城镇，1861年普查约2.5万人。
    city_yunyang: [[-100, 'small_city']], // 郧阳：前100—1870小城：汉锡县/长利、唐宋均州西翼，明成化十二年设郧阳抚治与郧阳府巨型砖石城池，鄂西北重镇小城。
    city_fuhan: [[-81, 'small_city']], // 枹罕：前81—1870小城：西汉金城郡枹罕县、西秦国都、唐宋河州（吐蕃—宋茶马互市重镇）至明清河州（临夏）砖城，稳定小城。
    city_qingtang: [[-81, 'small_city']], // 青唐城：前81—1870小城：汉临羌/西平亭、南凉故都、北宋唃厮啰青唐城、明清西宁府砖石边防重镇，河湟核心小城。
    city_girona: [[-79, 'small_city']], // 赫罗纳：前79—1870小城：庞培筑罗马格伦达石墙要塞（Via Augusta咽喉），中世纪至西班牙加泰罗尼亚石堡重镇（1809年赫罗纳围城），19世纪约1.5万人。
    city_pamplona: [[-74, 'small_city']], // 潘普洛纳：前74—1870小城：庞培建罗马军营城庞帕埃洛，纳瓦拉王国首都与西班牙五角星形石堡要塞，1860年代约2.2万人。
    city_sivas: [[-65, 'small_city']], // 锡瓦斯：前65—1870小城：庞培建梅加洛波利斯、罗马塞巴斯蒂亚、塞尔柱鲁姆苏丹国丝路重镇及奥斯曼行省首府，19世纪约3万—4万人。
    city_evora: [[-57, 'small_city']], // 埃武拉：前57—1870小城：罗马自由市埃博拉（保留罗马石墙与戴安娜神庙），中世纪葡萄牙王室行宫城与阿连特茹石墙重镇，19世纪约1.2万人。
    city_amiens: [[-50, 'stockade'], [280, 'small_city']], // 亚眠：前50—279城寨：高卢安比阿尼人聚落萨马罗布里瓦及早期无墙罗马市镇；280小城：3世纪末筑罗马石城墙，中世纪皮卡第首府与哥特大教堂名城，1870年约6.1万人。
    city_avranches: [[-50, 'stockade'], [280, 'small_city']], // 阿夫朗什：前50—279城寨：高卢阿布林卡图伊人山丘据点；280小城：3世纪末筑罗马石墙，诺曼底公国与英法百年战争山顶石堡城镇，全程小城。
    city_basaier: [[-50, 'stockade'], [280, 'small_city']], // 巴塞尔：前50—279城寨：凯尔特劳拉西人木土山堡（无石城）；280小城：3世纪末罗马筑明斯特山石墙要塞，中世纪帝国自由市与瑞士商业重镇，1870年约4.4万人。
    city_langres: [[-50, 'stockade'], [280, 'small_city']], // 朗格勒：前50—279城寨：高卢林戈内斯人聚落及早期开放式罗马城镇；280小城：3世纪末筑高卢-罗马山崖石城墙，中世纪至近世法国东部要塞重镇。
    city_lansi: [[-50, 'stockade'], [50, 'small_city']], // 兰斯：前50—49城寨：高卢雷米人土堡杜罗科托鲁姆；50小城：罗马比利时高卢行省首府（3万—5万人）并筑石墙，法国国王加冕圣城，1870年约6万人。
    city_gaochangcheng: [[-48, 'small_city']], // 高昌：前48—1870小城：西汉戊己校尉屯高昌壁、高昌国、唐西州、高昌回鹘都城；14世纪末高昌故城荒废后，50km口径内西侧30km吐鲁番（明清吐鲁番汗国与广安城）承续为绿洲重镇。
    city_jiemu: [[-46, 'small_city'], [700, 'stockade'], [916, 'small_city']], // 杰姆：700衰微；916法蒂玛于东侧42km建石墙首都马赫迪耶承续（50km内）
    city_anshicheng: [[-37, 'small_city']], // 安市城：前37—1870小城：高句丽辽东巨石山城（645年唐太宗围攻未克）；中世纪至明清由50km口径内北侧15km海州/海城（辽金元明清砖石卫城）承续为辽南重镇。
    city_merida: [[-25, 'small_city']], // 梅里达：前25—1870小城：奥古斯都建卢西塔尼亚行省石墙首府埃梅里塔奥古斯塔（罗马石桥与剧场），西哥特、安达卢斯筑阿尔卡萨巴石堡延续至近世。
    city_meiyinci: [[-20, 'stockade'], [89, 'small_city']], // 美因茨：前20—88城寨：罗马莱茵河早期木土军团营地莫贡蒂亚库姆；89小城：图密善改筑石砌军团要塞并设上日耳曼首府，中世纪美因茨选侯国都城，1871年约5.3万人。
    city_soissons: [[-20, 'stockade'], [280, 'small_city']], // 苏瓦松：前20—279城寨：罗马早期无墙城市奥古斯塔苏埃西奥努姆；280小城：3世纪末筑高卢-罗马石墙，486年法兰克克洛维夺取为初期王都，近世约1万人。
    city_teerier: [[-16, 'stockade'], [50, 'small_city']], // 特里尔：前16—49城寨（初建无石墙）；50小城（1世纪破万、2世纪末筑黑门巨石墙，4世纪西罗马帝都峰值5–8万未破10万，1871约2.1万）
    city_aogesibao: [[-15, 'stockade'], [120, 'small_city']], // 奥格斯堡：前15—119城寨：罗马早期木土军营；120小城：哈德良升为雷蒂亚首府并筑石墙，中世纪帝国自由市与富格尔家族金融中心（16世纪3万—4.5万），1871年约5.1万人。
    city_autun: [[-15, 'small_city']], // 奥古斯托杜努姆：前15—1870小城：奥古斯都按高规制建6公里石墙名城（保留罗马石门与剧场），中世纪勃艮第大教堂石城欧坦，1866年约1.2万人。
    city_bolzano: [[-15, 'stockade'], [1200, 'small_city']], // 庞斯德鲁西：前15—1199城寨：罗马德鲁苏斯桥驿站与早期无墙河谷聚落；1200小城：特伦托采邑主教于12—13世纪建博尔扎诺石墙商镇，蒂罗尔南北商道重镇，19世纪约1万人。
    city_lausanne: [[-15, 'stockade'], [600, 'small_city']], // 洛桑：前15—599城寨：日内瓦湖畔罗马无墙商镇卢索纳；600小城：6世纪迁山巅建洛桑主教石墙城，伯尔尼与瑞士沃州首府，1870年约2.6万人。
    city_sitelasibao: [[-12, 'stockade'], [100, 'small_city']], // 斯特拉斯堡：前12—99城寨：罗马早期木土军团营地阿根托拉图姆；100小城：第八奥古斯塔军团改筑石砌要塞，中世纪帝国自由市与沃邦星形要塞，1871年普查8.5万人（1880年代方破10万）。
    city_limoges: [[-10, 'stockade'], [280, 'small_city']], // 利摩日：前10—279城寨：罗马早期无墙聚落奥古斯托里图姆；280小城：3世纪末筑高卢-罗马石墙，中世纪利穆赞首府与近世瓷都，1870年约5.5万人。
    city_emona: [[14, 'small_city']], // 埃莫纳：14—1870小城：罗马14年筑石墙殖民城埃莫纳（452年遭阿提拉洗劫后仍存聚落），中世纪原址兴建卢布尔雅那石堡首府（哈布斯堡卡尼奥拉首府），1869年约2.2万人。
    city_guoneicheng: [[37, 'small_city'], [668, 'stockade'], [1403, 'small_city']], // 国内城：668唐灭高句丽后荒废；1403朝鲜王朝于东南40km设江界府筑石砌邑城承续（50km内）
    city_lincoln: [[60, 'stockade'], [100, 'small_city']], // 林肯：60—99城寨：罗马第九军团木土营垒；100小城：林杜姆殖民城筑石墙（保留纽波特罗马石拱门），诺曼筑林肯城堡与大教堂，1871年约2.6万人。
    city_york: [[71, 'stockade'], [108, 'small_city']], // 约克：71—107城寨：罗马第九军团木土要塞埃博拉库姆；108小城：图拉真期改筑石墙（下不列颠首府），维京约维克与中世纪英格兰北方重镇（中世纪石墙完好），1871年约4.3万人。
    city_carlisle: [[72, 'stockade'], [150, 'small_city']], // 卡莱尔：72—149城寨：罗马木构军堡卢古瓦利乌姆；150小城：哈德良长城西段石构枢纽重镇，诺曼筑卡莱尔石堡守英苏边境，1871年约3.1万人。
    city_viminacium: [[86, 'small_city'], [582, 'stockade'], [1430, 'small_city']], // 维米纳基乌姆：582阿瓦尔夷废；1430塞尔维亚于西侧22km筑斯梅代雷沃巨石都城承续（50km内）
    city_hatra: [[97, 'small_city'], [241, 'stockade']], // 哈特拉：97—240小城：阿拉巴王国圆环巨石城防都城（直径2公里、160余座塔楼，击退图拉真与塞维鲁围攻）；241城寨：萨珊沙普尔一世攻陷夷平，此后彻底废弃沦沙漠废墟。
    city_bujiaya: [[100, 'small_city']], // 布佳亚：100—1870小城：罗马萨尔代港、哈马德王朝与穆瓦希德海港名城贝贾亚（筑石墙与海堡），西班牙、奥斯曼至法属早期维持石堡港镇。
    city_diyawanake: [[100, 'stockade'], [500, 'small_city'], [1000, 'stockade']], // 蒂亚瓦纳科：100—499城寨：的喀喀湖南岸早期村落；500—999小城：前印加安第斯巨石礼仪都城（太阳门与阿卡帕纳金字塔，峰值约2万人）；1000城寨：约公元1000年旱灾解体废弃，拉巴斯距65km超出50km口径。
    city_gyor: [[100, 'small_city']], // 杰尔：100—1870小城：罗马多瑙河阿拉博纳石堡、匈牙利主教座城与哈布斯堡抗奥斯曼巨型棱堡要塞，1869年约2万人。
    city_jalandhar: [[100, 'small_city']], // 贾兰达尔：100—1870小城：古印度特里加尔塔/贾兰达尔王国都城（玄奘记其城周12—13里），德里苏丹、莫卧儿与锡克帝国旁遮普重镇，1868年普查约5万人。
    city_passau: [[100, 'small_city']], // 帕绍：100—1870小城：罗马多瑙河—因河汇口巴塔维斯石堡，中世纪帕绍采邑主教区石堡重镇（1662年大火后巴洛克重建），1871年约1.3万人。
    city_sopron: [[100, 'small_city']], // 肖普朗：100—1870小城：罗马琥珀之路斯卡尔班蒂亚石墙城，中世纪匈牙利皇家自由市（筑三层环城石墙），1869年约2.1万人。
    city_teleimusen: [[100, 'small_city']], // 特莱姆森：100—1870小城：罗马波马里亚石堡、扎扬王朝首都（13—16世纪马格里布商贸文化名都，峰值约4万—6万），奥斯曼与法属早期维持2万—3万人。
    city_drobeta: [[103, 'small_city']], // 德罗贝塔：103—1870小城：图拉真建多瑙河石桥与德罗贝塔石堡，中世纪匈牙利塞维林要塞与瓦拉几亚—罗马尼亚图尔努塞维林港镇，全程小城。
    city_osijek: [[131, 'small_city']], // 奥西耶克：131—1870小城：哈德良建穆尔萨殖民城，奥斯曼筑苏莱曼长桥，哈布斯堡建特夫尔贾星形砖石要塞，1869年约1.7万人。
    city_beauvais: [[150, 'stockade'], [280, 'small_city']], // 博韦：前期150—279城寨：罗马早期无墙市镇凯撒罗马古斯；280小城：3世纪末筑罗马石城墙，中世纪法兰西皇家挂毯与大教堂石城，1870年约1.5万人。
    city_maijia: [[150, 'stockade'], [630, 'small_city']], // 麦加：150—629城寨：前伊斯兰时期克尔白绿洲商站，无城墙且常住不足1万；630小城：伊斯兰圣城地位确立，倭马亚、阿拔斯、马穆鲁克至奥斯曼时期常住维持2万—4.5万人（剔除朝觐流动人口，1870年前未破10万）。
    city_lorch: [[190, 'small_city']], // 洛尔希：190—1870小城：罗马第二意大利军团石垒劳里阿库姆，中世纪紧邻恩斯（2km）与林茨（20km，50km口径内）承续为上奥地利石墙要镇，1869年林茨约3.3万人。
    city_jianning: [[196, 'small_city']], // 建宁：196—1870小城：东汉末建安县、三国吴建安郡、唐宋建州/建宁府（建瓯，闽北第一砖石大城），明清稳定为小城。
    city_dupan: [[200, 'stockade'], [1000, 'small_city']], // 阇槃：200—999城寨：占婆早期南部聚落（王都尚在美山/因陀罗补罗）；1000小城：占婆迁都毗阇耶/阇槃（茶盘城）筑砖石城垣，1471年归大越后由南侧20km归仁/平定（西山朝皇城与阮朝砖堡，50km内）承续。
    city_nhatrang: [[200, 'stockade'], [1653, 'small_city']], // 芽庄：200—1652城寨：古占婆古笪罗港与婆那加占婆塔宗教区（无大型砖石城垣）；1653小城：阮主南进设泰康营/庆和镇，1793年阮福映筑延庆砖石沃邦式要塞城（西10km，50km内）。
    city_qujiang: [[200, 'small_city']], // 韶关：200—1870小城：汉曲江县、三国吴始兴郡、唐宋韶州至明清韶州府砖石城池（粤北南岭锁钥），历代稳定小城。
    city_baling: [[210, 'small_city']], // 巴陵：210—1870小城：东汉末鲁肃筑巴丘城，南朝隋唐宋岳州至明清岳州府砖石大城（洞庭湖口锁钥），稳定小城。
    city_jianli: [[222, 'small_city']], // 监利：222—1870小城：三国吴置监利县，南北朝唐宋明清江汉平原南翼县治城垣延续，稳定小城。
    city_puqi: [[223, 'small_city']], // 蒲圻：223—1870小城：三国吴置蒲圻县（赤壁古战场），唐宋明清鄂南湘鄂驿道砖石县城，稳居小城。
    city_feiluzhabade: [[224, 'small_city']], // 菲鲁扎巴德：224—1870小城：萨珊开国皇帝阿尔达希尔一世筑圆形巨城古尔（直径2公里），白益王朝更名菲鲁扎巴德，中世纪至恺加期维持法尔斯南部设防城镇。
    city_anbar: [[250, 'small_city']], // 安巴尔：250—1870小城：萨珊沙普尔一世建佩罗兹沙普尔重镇、阿拔斯王朝首任都城（750—762年），中世纪后期安巴尔城衰落后由南侧5km费卢杰渡口镇（50km内）承续。
    city_jiaziwen: [[250, 'small_city']], // 加兹温：250—1870小城：萨珊沙普尔一世建城、1555—1598年萨非王朝首都，恺加期伊朗西北交通枢纽砖城，19世纪约2.5万—4万人。
    city_linzheng: [[257, 'small_city']], // 临烝：257—1870小城：三国吴衡阳郡临烝县，隋唐宋衡州至明清衡州府（衡阳）砖石大城，湘南重镇小城。
    city_shaozhou: [[257, 'small_city']], // 邵州：257—1870小城：三国吴昭陵郡、晋邵陵郡、唐宋邵州/宝庆府（邵阳）砖石城池，湘中重镇小城。
    city_linchuan: [[280, 'small_city']], // 临川：280—1870小城：三国吴临川郡、隋唐宋明清抚州府砖石大城，赣东人文商贸重镇小城。
    city_qianzhou: [[280, 'small_city']], // 南康：280—1870小城：晋置南康郡、隋唐虔州、宋明清赣州府（宋代砖石城墙全国现存最完好之一），赣南重镇小城。
    city_taizhou_zj: [[280, 'small_city']], // 临海：280—1870小城：三国吴临海郡、唐宋明清台州府砖石巨城（戚继光重修江南长城），浙东海防小城。
    city_jicheng: [[283, 'small_city']], // 棘城：283—1870小城：慕容鲜卑前燕早期都城棘城（义县），辽金元明清宜州/义州卫砖石大城（奉国寺所在），辽西重镇小城。
    city_pevensey: [[290, 'small_city']], // 佩文西：290—1870小城：罗马撒克逊海岸巨石要塞安德里图姆（1066年征服者威廉登陆处），诺曼重筑佩文西石堡（50km内含黑斯廷斯与伊斯特本），全程小城。
    city_bayonne: [[300, 'small_city']], // 巴约讷：300—1870小城：罗马晚期石墙要塞拉普尔杜姆，中世纪阿基坦英法必争石堡与沃邦星形要塞港，1866年约2.6万人。
    city_bezabde: [[300, 'small_city']], // 贝扎布德：300—1870小城：罗马—萨珊底格里斯河边防要塞（360年沙普尔二世攻克），中世纪至奥斯曼期由东南10km吉兹雷（杰济拉伊本欧麦尔/博坦库尔德埃米尔石堡，50km内）承续。
    city_harfleur: [[300, 'stockade'], [1200, 'small_city']], // 阿夫勒尔：300—1199城寨：塞纳河口罗马小港卡拉科蒂努姆（无大型石城）；1200小城：中世纪诺曼底筑石墙军港（1415年亨利五世围攻），1517年西侧6km建勒阿弗尔（50km内）成法国大港（1872年8.6万，1881年方破10万）。
    city_mardin: [[300, 'small_city']], // 马尔丁：300—1870小城：罗马—拜占庭山崖石堡马里达、阿尔图克王朝首都与奥斯曼石砌山城重镇（俯瞰美索不达米亚平原），19世纪约1.5万—2.5万人。
    city_rennes: [[300, 'small_city']], // 雷恩：300—1870小城：罗马晚期筑红砖石城墙孔达特，中世纪布列塔尼公国首府，1720年大火后按石构规划重建，1872年普查约5.2万人。
    city_yongzhou: [[318, 'small_city']], // 晋兴：318—1870小城：东晋置晋兴郡、唐宋邕州（狄青平侬智高、苏缄守城）至明清南宁府砖石城池，桂南重镇小城。
    city_fuyu: [[346, 'small_city'], [1368, 'stockade']], // 黄龙府：346—1367小城（夫余王城、渤海扶余府、辽金黄龙府/今农安本址）；1368城寨（明清沦蒙古牧场，长春距60km超50km，农安1889方复设县）
    city_kermanshah: [[390, 'small_city']], // 克尔曼沙赫：390—1870小城：萨珊巴赫拉姆四世建城（塔克布斯坦石窟），阿拔斯、萨非与恺加期伊朗西部军事重镇（19世纪约3万—4万人）。
    city_arcadiopolis: [[400, 'small_city']], // 阿卡迪奥波利斯：400—1870小城：东罗马阿卡狄乌斯重筑色雷斯石墙要塞（970年阿卡迪奥波利斯战役），奥斯曼期吕莱布尔加兹石造驿站重镇，全程小城。
    city_chaghaniyan: [[400, 'small_city']], // 恰加尼扬：400—1870小城：嚈哒与萨曼王朝阿姆河北岸沃土名城，中世纪后期由15km外杰瑙/代瑙（50km口径内，布哈拉汗国砖堡重镇）承续。
    city_geumseong: [[400, 'small_city']], // 锦城：400—1870小城：百济发罗州、新罗锦城郡、高丽与朝鲜王朝全罗道核心重镇罗州牧（筑完固石砌邑城），历代稳定小城。
    city_khoy: [[400, 'small_city']], // 霍伊：400—1870小城：亚美尼亚—伊朗阿塞拜疆西北古商镇（1514年查尔迪兰战役前线），恺加期由法国工程师改筑星形砖石要塞，19世纪约2万—3万人。

    // ── 第三批 F（小城 401–480）────────────────────────────────────
    city_tongwancheng: [[413, 'small_city'], [994, 'stockade'], [1473, 'small_city']], // 统万城：413—993小城：大夏赫连勃勃筑白城都城，北朝唐五代夏州重镇；994—1472城寨：宋太宗毁城迁民后沦沙地荒废；1473小城：明成化九年筑延绥长城，50km范围内南侧45km设镇靖堡/靖边营砖石边防重镇承续。
    city_erzurum: [[415, 'small_city']], // 埃尔祖鲁姆：415—1870小城：东罗马狄奥多西二世筑石墙要塞狄奥多西波利斯，萨尔图克、塞尔柱与奥斯曼东部边防巨堡，19世纪约3万—5万人。
    city_damietta: [[431, 'small_city']], // 达米埃塔：431—1870小城：尼罗河东支入海口设防港城（第五、七次十字军必争之地），马穆鲁克内迁数公里重筑港城，19世纪约2.5万—3万人。
    city_kutayixi: [[458, 'small_city']], // 库塔伊西：458—1870小城：拉齐卡、阿布哈兹、格鲁吉亚统一初期（978—1122年）与伊梅列季王国首都，石堡城防延续，1870年前约1万—1.5万人。
    city_barda: [[460, 'small_city'], [1400, 'stockade']], // 巴尔达：460—1399小城：高加索阿尔巴尼亚与阿拔斯阿兰省首府（943年遭罗斯劫掠后重建，伊利汗期仍存）；1400城寨：帖木儿战乱后彻底衰败，近世沦小型村镇遗址。
    city_xiangyin: [[474, 'small_city']], // 湘阴：474—1870小城：南朝宋置湘阴县，唐宋明清湘江入洞庭湖口砖石县城，历代稳定小城。
    city_jifu: [[482, 'stockade'], [900, 'small_city'], [1240, 'stockade'], [1500, 'small_city']], // 基辅：482—899城寨：东斯拉夫波利亚涅人木土山寨；900—1239小城：基辅罗斯首都（11—12世纪峰值约5万）；1240—1499城寨：拔都蒙古屠城夷废，降至数千人；1500小城：立陶宛—波兰—沙俄重筑要塞复兴，1865年7.13万（1870年通铁路后于1874年普查始破12.75万）（[History of Kyiv - Wikipedia](https://en.wikipedia.org/wiki/History_of_Kyiv_\(1811%E2%80%931917\))）。
    city_ahar: [[500, 'small_city']], // 阿哈尔：500—1870小城：阿塞拜疆卡拉达格地区古商镇，12—13世纪皮什特金王朝都城与萨非/恺加期地区首府，稳居小城。
    city_kanpeier: [[500, 'stockade'], [1250, 'small_city']], // 坎佩尔：500—1249城寨：布列塔尼早期主教聚落科努瓦耶（无完整石城）；1250小城：13世纪筑石砌城墙与大教堂，近世约1.2万人。
    city_kashan_iran: [[500, 'small_city']], // 卡尚：500—1870小城：塞尔柱釉陶名城与萨非皇家丝织重镇（阿拔斯一世陵寝所在），砖墙城防延续，19世纪约2.5万—3万人。
    city_kedah: [[500, 'stockade'], [1136, 'small_city']], // 吉打：500—1135城寨：布秧谷早期印度化河口商站；1136小城：吉打苏丹国立国并发展港口重镇，1735年北侧40km建亚罗士打（50km内）为苏丹国都城。
    city_kumubi: [[500, 'stockade'], [800, 'small_city'], [1250, 'stockade']], // 库姆比萨利赫：500—799城寨：加纳帝国早期王廷聚落；800—1249小城：跨撒哈拉黄金贸易极盛期筑石构商民双城，峰值约2万人；1250城寨：马里帝国兴起与商路转移后彻底废弃沦沙丘废墟。
    city_leigensibao: [[500, 'small_city']], // 雷根斯堡：500—1870小城：沿用179年罗马石砌军团城墙卡斯特拉雷吉纳，巴伐利亚公国都城、帝国自由市及神圣罗马帝国永久议会驻地，1871年约2.9万人。
    city_malindi: [[500, 'stockade'], [1200, 'small_city'], [1600, 'stockade']], // 马林迪：500—1199城寨：东非斯瓦希里早期渔商聚落；1200—1599小城：珊瑚石砌斯瓦希里城邦（郑和与达伽马均曾停泊）；1600城寨：1593年葡人移驻蒙巴萨及奥罗莫人袭击后荒废，迟至1861年桑给巴尔方开始复垦。
    city_xianglin: [[500, 'small_city']], // 象林：500—1870小城：古林邑/占婆中部沿海重镇，15世纪归大越后设广义镇，阮朝筑广义砖石省城，全程小城。
    city_zeila: [[500, 'stockade'], [1200, 'small_city'], [1650, 'stockade']], // 塞拉：500—1199城寨：亚丁湾早期贸易点；1200—1649小城：伊法特与阿达尔苏丹国石墙海港都城（1517年葡焚后仍存）；1650城寨：阿达尔解体及奥斯曼边缘化后沦三五千人小港村。
    city_sabi: [[538, 'small_city']], // 泗沘：538—1870小城：百济最后王都泗沘城（扶余，扶苏山城石垒完固），新罗高丽至朝鲜王朝扶余县（50km口径含北侧25km公州忠清道监营）延续为小城。
    city_shuyang: [[549, 'small_city']], // 沭阳：549—1870小城：东魏置沭阳县，唐宋明清海州西翼砖土县城，苏北稳定小城。
    city_kuozhou: [[557, 'small_city']], // 廓州：557—1870小城：北周置廓州（化隆/贵德黄河渡口），唐宋吐蕃拉锯重镇至明清贵德厅砖石边城，河湟南翼小城。
    city_haikang: [[580, 'small_city']], // 海康：580—1870小城：南朝陈置海康县、唐宋明清雷州府砖石大城（雷州半岛中心），历代稳定小城。
    city_sizhou: [[580, 'small_city']], // 泗州：580—1870小城：北周/隋唐宋明泗州砖石大城；1680年旧城沉没洪泽湖后，50km范围内西侧35km虹县（1777年清廷并入移治泗州直隶州，今泗县）砖石城池全程承续，不降城寨。
    city_qingchi: [[581, 'small_city']], // 清池：581—1870小城：隋置清池县、唐宋沧州（大运河重镇）至明清沧州直隶州砖石城池，冀东稳定小城。
    city_bremen: [[585, 'stockade'], [1032, 'small_city']], // 不莱梅：585—1031城寨（撒克逊河口聚落与早期主教座）；1032小城（大主教贝泽林始筑城防、12世纪石墙成型，汉萨自由市，1871年8.28万未破10万）
    city_zizhou: [[587, 'small_city']], // 盘石：587—1870小城：北周/隋置资州治盘石（资中），唐宋明清资州直隶州砖石城池，川中重镇小城。
    city_lishui: [[591, 'small_city']], // 溧水：591—1870小城：隋开皇十一年置溧水县，唐宋明清江宁府南翼砖石县城，稳定小城。
    city_liaozhou: [[596, 'small_city']], // 辽州：596—1870小城：隋置辽州（左权），唐宋明清辽州直隶州太行山石筑州城，稳定小城。
    city_akeman: [[600, 'small_city']], // 阿克曼：600—1870小城：德涅斯特河口热那亚蒙卡斯特罗与摩尔达维亚—奥斯曼阿克曼巨石城堡（比尔霍罗德-德涅斯特罗夫斯基），19世纪约2万—3万人。
    city_chichenitza: [[600, 'small_city'], [1250, 'stockade'], [1543, 'small_city']], // 奇琴伊察：600—1249小城：尤卡坦玛雅—托尔特克石构大城（峰值3.5万—5万人）；1250—1542城寨：玛雅潘兴起后旧城废弃；1543小城：西班牙于50km范围内东侧42km建成石构殖民城巴利亚多利德（Valladolid），为尤卡坦东部重镇。
    city_chuzhou_zj: [[600, 'small_city']], // 丽水：600—1870小城：隋置括州/丽水县，唐宋明清处州府砖石城池，浙南重镇小城。
    city_kasheer: [[600, 'stockade'], [1150, 'small_city']], // 卡舍尔：600—1149城寨：爱尔兰芒斯特王室山丘据点；1150小城：12世纪建成卡舍尔岩石石构大教堂与城堡群及中世纪石墙镇，延续至近世。
    city_srikshetra: [[600, 'small_city']], // 室利差罗：600—1870小城：骠国巨型砖墙都城（周长14公里）；9世纪衰落后，50km口径内西侧8km卑谬（Pyay/Prome）承续为蒲甘至贡榜王朝伊洛瓦底江设防重镇。
    city_tingzhou: [[600, 'small_city']], // 黄连：600—1870小城：唐开元间置汀州（初治黄连/宁化，后移长汀，50km内），宋明清汀州府/宁化砖石城池，闽西重镇小城。
    city_yachen: [[600, 'stockade'], [790, 'small_city']], // 亚琛：600—789城寨（墨洛温温泉行宫聚落）；790小城（查理曼定都建石构皇宫与巴拉丁教堂，12世纪筑环城石墙，1871年约7.4万）
    city_zhangzhou: [[600, 'small_city']], // 龙溪：600—1870小城：梁置龙溪县、唐垂拱二年置漳州，宋明清漳州府砖石大城（明代月港外贸腹地），闽南重镇小城。
    city_zizhou_d: [[600, 'small_city']], // 梓州：600—1870小城：隋置梓州（三台，唐剑南东川节度使治所），宋潼川府至明清潼川府砖石大城，川北重镇小城。
    city_ipswich: [[620, 'stockade'], [1200, 'small_city']], // 伊普斯维奇：620—1199城寨：盎格鲁-撒克逊木构商站吉普斯维克；1200小城：中世纪修筑城垣城门成为萨福克郡重港，1871年普查约4.2万人。
    city_ninghai: [[620, 'small_city']], // 白峤：620—1870小城：唐武德年间置宁海县，宋明清浙东海防砖石县城，稳定小城。
    city_shayuan: [[620, 'small_city']], // 长宁：620—1870小城：北周沙苑/同州（大荔），唐宋明清同州府砖石大城，关中东翼重镇小城。
    city_lingzhou: [[624, 'small_city']], // 回乐：624—1870小城：北周至唐灵州大都督府（唐肃宗即位于此），西夏西平府、明清灵州（灵武）砖石边防重镇，稳定小城。
    city_nikopolis: [[629, 'small_city']], // 尼科波利斯：629—1870小城：东罗马希拉克略筑多瑙河石堡尼科波尔，保加利亚第二帝国末代据点（1396年尼科波利斯战役）及奥斯曼石堡桑贾克首府，全程小城。
    city_suiye: [[629, 'small_city'], [1250, 'stockade'], [1825, 'small_city']], // 碎叶：629—1249小城：唐安西四镇碎叶城、突骑施汗庭，10世纪由东侧10km八剌沙衮（喀喇汗/西辽都城，50km内）承续；1250—1824城寨：蒙古征服后楚河城池荒废沦草原牧区；1825小城：浩罕汗国筑托克马克要塞（距10km，50km内）并于1860年代归俄复振。
    city_tamid: [[630, 'small_city']], // 怛蜜：630—1870小城：阿姆河重要渡口铁尔梅兹（1220年遭成吉思汗毁后于东侧数公里新建新城），帖木儿至布哈拉汗国帕塔吉萨尔渡口重镇延续。
    city_binzhou_gx: [[631, 'small_city']], // 宾州：631—1870小城：唐贞观五年置宾州，宋明清宾州直隶州（宾阳）砖石城池，桂中重镇小城。
    city_mengshe: [[640, 'small_city']], // 蒙舍城：640—1870小城：南诏发祥地蒙舍城（巍山），大理国开南城至明清蒙化府砖石大城，滇西重镇小城。
    city_jida: [[646, 'small_city']], // 吉达：646—1870小城：哈里发奥斯曼定为麦加外港，马穆鲁克于1511年筑厚石墙抗葡，奥斯曼期红海第一贸易港，19世纪常住约1.5万—2.5万人。
    city_almaliq: [[650, 'small_city'], [1400, 'stockade'], [1762, 'small_city']], // 弓月城：650—1399小城：唐西域弓月城、察合台汗国首都阿力麻里；1400—1761城寨：帖木儿与卫拉特战乱后古城废弃；1762小城：清乾隆筑伊犁九城（惠远城距25km、宁远/伊宁距40km，均在50km口径内），伊犁将军驻节成为北疆第一重镇。
    city_jambi: [[650, 'small_city']], // 占卑：650—1870小城：末罗瑜古国（三佛齐后期首都）与占卑苏丹国河港都城，19世纪中叶维持万级商埠。
    city_taliqan: [[650, 'small_city'], [1221, 'stockade']], // 塔里干：650—1220小城：坐标35.85, 64.15对应呼罗珊朱兹詹塔里干山堡要塞；1221城寨：成吉思汗围攻七月攻破屠城夷废，此后沦为偏远山村废墟（迈马纳距60km超出50km口径）。
    city_jeonju: [[660, 'small_city']], // 完山：660—1870小城：新罗完山州、后百济首都、朝鲜王朝李氏本贯与全罗监营驻地全州（砖石邑城完固），19世纪约2万—3万人。
    city_fengtian: [[670, 'small_city']], // 奉天：670—1870小城：唐设奉天县（乾陵所在，泾原兵变唐德宗避难处），五代宋明清乾州直隶州（乾县）砖石城垣，关中西翼小城。
    city_kailuwan: [[670, 'small_city']], // 凯鲁万：670—1870小城：阿拉伯征服北非首建军营城、阿格拉布与法蒂玛初期首都（大清真寺与砖石城墙，峰值约5万—8万未确破10万），1057年遭希拉勒部落劫掠后城墙犹存，奥斯曼期约1.5万—2万人。
    city_jinju: [[680, 'small_city']], // 晋州：680—1870小城：新罗康州/晋州、高丽与朝鲜王朝庆尚右道兵马节度使驻地（晋州石城，1592年壬辰倭乱晋州大捷），全程小城。
    city_sanfoqi: [[683, 'small_city']], // 巨港：683—1870小城：室利佛逝/三佛齐帝国首都（683年铭文确证），明代旧港宣慰司与巨港苏丹国商港（1780年筑库托贝萨克石堡），19世纪约2.5万—4万人。
    city_dengzhou: [[684, 'small_city']], // 蓬莱：684—1870小城：唐置登州（海上丝路北口），宋明清登州府砖石水城巨堡（戚继光故里），胶东重镇小城。
    city_guoyuancheng: [[685, 'small_city']], // 国原城：685—1870小城：新罗中原京（忠州），高丽与朝鲜王朝南汉江枢纽忠州牧（石砌邑城），稳定小城。
    city_aodongcheng: [[698, 'small_city'], [926, 'stockade']], // 敖东城：698—925小城：渤海国大祚荣初建东牟山旧国都城；926城寨：辽灭渤海迁民后荒废，此后长期为长白山北麓清代封禁林区（敦化县迟至1881年方设）。
    city_kelakefu: [[700, 'stockade'], [1000, 'small_city']], // 克拉科夫：700—999城寨：维斯瓦人瓦维尔山木土堡寨；1000小城：皮雅斯特王朝设主教座并筑瓦维尔石堡与城墙，1038—1596年波兰王国首都，1869年约5万人。
    city_tonghai: [[700, 'small_city']], // 通海城：700—1870小城：南诏通海都督府、大理秀山郡、元明清临安府北翼通海县砖石城池，滇南重镇小城。
    city_weichu: [[700, 'small_city']], // 威楚：700—1870小城：南诏—大理威楚城、元威楚路至明清楚雄府砖石大城，滇中重镇小城。
    city_yuanzhou: [[700, 'small_city']], // 芷江：700—1870小城：唐巫州/叙州、宋沅州至明清沅州府（芷江）砖石城池，湘黔古道咽喉小城。
    city_taizaifu: [[701, 'small_city']], // 太宰府：701—1870小城：大宝律令确立九州总管太宰府（水城与大野石城）；中世纪起由西北15km博多/福冈（50km口径内，中世纪第一国际商港与黑田藩福冈石城，19世纪约4万人）承续。
    city_wasit: [[702, 'small_city'], [1550, 'stockade']], // 瓦西特：702—1549小城：倭马亚哈查只建伊拉克军政首府（砖墙周长16公里，峰值4万—6万人，14世纪伊本·白图泰仍赞其繁盛）；1550城寨：16世纪底格里斯河改道后彻底废弃（库特距70km超出50km口径）。
    city_wurzburg: [[704, 'stockade'], [1000, 'small_city']], // 维尔茨堡：704—999城寨（法兰克公爵与早期主教据点）；1000小城（筑玛丽恩贝格城堡与大教堂主教城，1133建老美因石桥，1871年约4万）
    city_ribe: [[705, 'stockade'], [1150, 'small_city']], // 里伯：705—1149城寨：维京时期北欧最早木构贸易集市；1150小城：丹麦国王筑里伯胡斯砖堡与大教堂城墙，延续至近世。
    city_kathmandu: [[723, 'small_city']], // 加德满都：723—1870小城：利查维王朝建康提普尔城、马拉王朝都城与1768年沙阿王朝统一尼泊尔首都，砖木王宫与城防完固，19世纪约5万人。
    city_chittor: [[728, 'small_city']], // 奇托尔：728—1870小城：拉贾斯坦梅瓦尔王国山巅巨石要塞（亚洲最大山地石堡之一，1568年阿克巴攻克迁都乌代布尔后巨型石堡城垣犹存）。
    city_yidier: [[750, 'small_city'], [965, 'stockade'], [1300, 'small_city']], // 伊蒂尔：750—964小城：可萨汗国伏尔加河口都城伊蒂尔（商贸重镇约2万—5万）；965—1299城寨：基辅大公斯维亚托斯拉夫夷平后荒废；1300小城：金帐汗国哈吉塔尔汗与1556年沙俄筑阿斯特拉罕白石克里姆林（50km内），1870年约4.8万人。
    city_ningan: [[755, 'small_city'], [926, 'stockade'], [1666, 'small_city']], // 龙泉府：755—925小城：渤海国上京龙泉府都城（仿唐长安规制）；926—1665城寨：辽灭渤海焚城迁民后荒废数百年；1666小城：清康熙五年于东北30km建宁古塔新城（今宁安，50km内），设宁古塔副都统驻防复振为小城。
    city_xupin: [[98, 'stockade'], [785, 'small_city'], [926, 'stockade'], [1217, 'small_city'], [1234, 'stockade']], // 栅城／龙原府／南京／珲春：渤海东京（785—926，曾为国都）、东夏南京（1217—1233，石筑山城国都）定小城；其余为边地小城寨。
    city_shuangchengzi: [[762, 'stockade']], // 华州／恤品路／双城子：渤海、金两代州路治所皆夯土城，城居未破万；1866俄尼科利斯克村至1870不足万人，全时段城寨。
    city_haishenwai: [[762, 'stockade']], // 益州／海参崴：渤海小州、清代季节渔屯，1860俄哨所至1870常住千余，全时段城寨。
    city_dongguan: [[757, 'small_city']], // 东莞：757—1870小城：唐至德二年改宝安为东莞县，宋明清珠江口东岸砖石县城与虎门海防腹地，稳定小城。
    city_yiyang: [[758, 'small_city']], // 葛溪：758—1870小城：唐乾元元年置弋阳县，宋明清信江中游砖石县城，赣东北稳定小城。
    city_woluduobali: [[779, 'stockade'], [1778, 'small_city']], // 卜古罕城：779—1777城寨：坐标47.8, 107.5位于土拉河畔（乌兰巴托/库伦一带，非鄂尔浑河回鹘窝鲁朵八里），古代至清前期为游牧营地与流动帐幕寺庙大库伦；1778小城：乾隆四十三年定址土拉河畔建永久库伦城（恰克图商道枢纽），19世纪约1万—2万人。
    city_detmold: [[783, 'stockade'], [1263, 'small_city']], // 代特莫尔德：783—1262城寨：撒克逊村庄（查理曼783年战役）；1263小城：利珀领主筑石墙与水堡官邸，利珀亲王国首府，全程小城。
    city_bulunruike: [[800, 'stockade'], [1150, 'small_city']], // 不伦瑞克：800—1149城寨：撒克逊奥克河两岸木土聚落；1150小城：狮子亨利筑丹克瓦德罗德石堡与环城石墙，汉萨同盟重镇与公国首府，1871年约5.7万人。
    city_kilwa: [[800, 'stockade'], [1100, 'small_city'], [1600, 'stockade']], // 基尔瓦：800—1099城寨：东非海岸早期聚落；1100—1599小城：基尔瓦苏丹国珊瑚石宫殿与大清真寺（非洲东岸黄金贸易中心，1万—2万人）；1600城寨：1505年葡人劫掠及1587年津巴人屠城后彻底衰败，18—19世纪沦小岛废墟村。
    city_nagapattinam: [[800, 'small_city']], // 纳加帕蒂南：800—1870小城：朱罗王朝科罗曼德尔第一外贸港，葡/荷筑纳尔登堡砖石要塞，英属印度1871年普查约4.8万人。
    city_puleisilafu: [[800, 'stockade'], [893, 'small_city']], // 普雷斯拉夫：800—892城寨（普利斯卡外围斯拉夫军屯聚落）；893小城（西美昂一世迁都建石砌宫城大普雷斯拉夫，13世纪末毁后由北侧20km舒门要塞承续）
    city_magedebao: [[805, 'stockade'], [968, 'small_city']], // 马格德堡：805—967城寨：查理曼易北河边境木土商站；968小城：奥托一世设大主教座并筑石墙，中世纪汉萨名城与普鲁士巨型要塞，1871年普查8.44万人（未破10万）。
    city_saint_jean_dangely: [[817, 'stockade'], [1200, 'small_city']], // 圣让当热利：817—1199城寨：阿基坦王室修道院附庸聚落；1200小城：中世纪获宪章筑石城墙，法国宗教战争胡格诺派要塞（1621年围城拆墙后仍为地方市镇）。
    city_quilon: [[825, 'small_city']], // 小葛兰：825—1870小城：马拉巴尔海岸国际香料巨港奎隆（伊本·白图泰与马可·波罗均盛赞），葡筑圣托马斯石堡、荷英延续，近世约1.5万—2万人。
    city_bruges: [[850, 'stockade'], [1127, 'small_city']], // 布鲁日：850—1126城寨：抗维京木土堡垒与早期商站；1127小城：佛兰德伯爵筑石城墙并成中世纪西欧金融贸易枢纽（14—15世纪峰值约4.6万），1870年约4.7万人。

    // ── 第三批 G（小城 481–560）────────────────────────────────────
    city_uxmal: [[850, 'small_city'], [1100, 'stockade']], // 乌斯马尔：850—1099小城：尤卡坦普克风格玛雅巨石城邦（峰值约1.5万—2.5万人）；1100城寨：约1000—1100年后衰落废弃，50km内周边（提库尔等）至1870年前无万级砖石城镇。
    city_ulm: [[854, 'stockade'], [1181, 'small_city']], // 乌尔姆：854—1180城寨：加洛林王室庄园聚落；1181小城：霍亨斯陶芬王朝授帝国自由市并筑砖石城墙与大教堂，19世纪筑联邦巨型要塞，1871年约2.6万人。
    city_nuofugeerdede: [[859, 'stockade'], [1044, 'small_city']], // 诺夫哥罗德：859—1043城寨：早期罗斯木栅贸易定居点；1044小城：筑诺夫哥罗德克里姆林（后改砖石）成为诺夫哥罗德共和国商业大城（峰值3万—5万），沙俄期维持1.5万—2万人。
    city_badajoz: [[875, 'small_city']], // 巴达霍斯：875—1870小城：安达卢斯建阿尔卡萨巴石堡、巴达霍斯泰法首都，卡斯蒂利亚至西班牙筑星形棱堡重镇，1860年代约2.2万人。
    city_burgos: [[884, 'small_city']], // 布尔戈斯：884—1870小城：阿斯图里亚斯筑山顶石堡抗摩尔人，长期为卡斯蒂利亚王国首都与大教堂石墙名城，1860年代约2.5万人。
    city_zhytomyr: [[884, 'stockade'], [1390, 'small_city']], // 日托米尔：884—1389城寨：基辅罗斯德列夫利安木土堡；1390小城：立陶宛大公国筑日托米尔城堡重镇，波兰—沙俄沃里尼亚省会，1870年前约4万人。
    city_poznan: [[890, 'stockade'], [1253, 'small_city']], // 波兹南：890—1252城寨：皮雅斯特王朝大波兰木土岛堡；1253小城：德意志法建新城并筑砖石城墙，普鲁士时期建波森巨型要塞，1871年约5.6万人。
    city_bathinda: [[900, 'small_city']], // 巴廷达：900—1870小城：印度现存最古老巨型砖堡之一基拉穆巴拉克（Qila Mubarak），德里苏丹、莫卧儿与帕蒂亚拉土邦边防重镇，全程小城。
    city_bolghar: [[900, 'small_city'], [1431, 'stockade']], // 保加尔：900—1430小城：伏尔加保加利亚与金帐汗国早期都城（砖石清真寺与商埠，峰值约3万—5万人）；1431城寨：经帖木儿与莫斯科瓦西里二世焚毁后彻底废弃沦村落遗址（喀山距110km超出50km口径）。
    city_calais: [[900, 'stockade'], [1224, 'small_city']], // 加莱：900—1223城寨：英吉利海峡早期渔村商站；1224小城：布洛涅伯爵筑石城墙与城堡，英法百年战争英军桥头堡，1870年前约1.3万—2万人。
    city_champoton: [[900, 'stockade']], // 钱波通：900—1870城寨（玛雅后古典期海口城镇与殖民期哨所，无石城墙；坎佩切距约58–60km超出50km不承续）
    city_chanchan: [[900, 'small_city']], // 昌昌：900—1870小城：奇穆王国巨型土砖都城（峰值约4万—6万人）；1470印加征服后，1534年西班牙于东侧5km建特鲁希略（50km内）筑城墙承续为秘鲁北部重镇。
    city_fuzhou_fugu: [[900, 'small_city']], // 府谷：900—1870小城：唐末五代折氏据府州（折家将抗辽夏石砌山城），元明清府谷县砖石边城（含对岸保德州，50km内），全程小城。
    city_mogadishu: [[900, 'small_city']], // 摩加迪沙：900—1870小城：非洲之角珊瑚石砌斯瓦希里—索马里苏丹国商港（伊本·白图泰与郑和船队均记其繁盛），阿朱兰至格莱迪时期约1万—2万人。
    city_mombasa: [[900, 'small_city']], // 蒙巴萨：900—1870小城：东非斯瓦希里珊瑚石海岛港城，1593年葡萄牙筑耶稣堡巨石要塞，阿曼—桑给巴尔苏丹国重港，19世纪约1.5万—2万人。
    city_namur: [[900, 'small_city']], // 那慕尔：900—1870小城：默兹河与桑布尔河汇口山崖石堡（那慕尔伯国首府），17—18世纪沃邦与科霍恩筑欧洲顶级石砌要塞，1870年前约2.6万人。
    city_oxford: [[900, 'stockade'], [1071, 'small_city']], // 牛津：900—1070城寨：盎格鲁-撒克逊土堤木栅军镇；1071小城：诺曼筑牛津石堡与石城墙，12世纪起成世界著名大学城，1871年约3.2万人。
    city_qiernigeweifu: [[900, 'small_city'], [1239, 'stockade'], [1600, 'small_city']], // 切尔尼戈夫：900—1238小城：基辅罗斯第二大公国首都（石构教堂群，约2万—3万人）；1239—1599城寨：蒙古拔都屠城夷废后长期凋敝；1600小城：波兰—哥萨克—沙俄重建要塞省会，1870年前约1.7万人。
    city_salaichuke: [[900, 'stockade'], [1250, 'small_city'], [1580, 'stockade'], [1645, 'small_city']], // 萨莱楚克：900—1249城寨：乌拉尔河下游游牧渡口聚落；1250—1579小城：金帐汗国与诺盖汗国砖构商都；1580—1644城寨：哥萨克焚毁夷平；1645小城：沙俄于南侧44km（50km内）筑古里耶夫/阿特劳石城要塞承续。
    city_simolengsike: [[900, 'stockade'], [1100, 'small_city']], // 斯摩棱斯克：900—1099城寨：第聂伯河上游木栅商站；1100小城：斯摩棱斯克公国兴起，1596—1602年沙俄筑6.5公里巨型砖石克里姆林（抗波兰与拿破仑重镇），1870年前约2.3万人。
    city_yian: [[900, 'small_city']], // 义安：900—1870小城：唐驩州/五代宋越义安镇，黎朝至阮朝筑荣市砖石省城，越南中北部重镇小城。
    city_pusikefu: [[903, 'stockade'], [1137, 'small_city']], // 普斯科夫：903—1136城寨：罗斯西北边境木土堡垒；1137小城：筑普斯科夫巨石克罗姆要塞，普斯科夫共和国首都与沙俄西北重镇，1870年前约1.8万人。
    city_zhangguojuncheng: [[915, 'small_city']], // 彰国军城：915—1870小城：后唐/辽置应州彰国军（应县木塔所在），金元明清应州砖石边防重镇（50km内含浑源州），全程小城。
    city_stamford: [[918, 'stockade'], [1080, 'small_city']], // 斯坦福：918—1079城寨：丹麦法区五镇之一木土堡垒；1080小城：诺曼筑石堡与石城墙，中世纪羊毛贸易重镇（50km内含南侧20km彼得伯勒石构大教堂城），全程小城。
    city_cherbourg: [[933, 'stockade'], [1300, 'small_city']], // 瑟堡：933—1299城寨：科唐坦半岛维京—诺曼早期小港；1300小城：英法百年战争筑石砌海防城堡，路易十六至拿破仑三世建法国大西洋军港要塞，1872年约3.5万人。
    city_havelberg: [[948, 'stockade'], [1150, 'small_city']], // 哈弗尔贝格：948—1149城寨：易北河东岸斯拉夫—德意志边境木堡主教座；1150小城：建成石构大教堂与城防（50km内含西侧35km施滕达尔汉萨砖城），延续至近世。
    city_gdansk: [[950, 'stockade'], [1343, 'small_city']], // 格但斯克：950—1342城寨：波美拉尼亚木土要塞与早期商港；1343小城：条顿骑士团筑巨型砖石城墙，波兰—汉萨第一波罗的海商港（1650约7.7万），1871年普查8.9万人（压线未破10万）。
    city_hoalu: [[968, 'small_city']], // 华闾：968—1870小城：丁朝与前黎朝石山围城都城华闾；1010迁都升龙后，50km口径内东侧30km南定（陈朝天长陪都与阮朝砖城，19世纪2万—3万）与10km宁平砖堡全程承续。
    city_xianping: [[2, 'stockade'], [1019, 'small_city']], // 2026-12-18 CC：高显／富州／银州为夯土县城州城，城居未破万定城寨；1019 辽置咸州安东军节度起，金咸平府路、元开元路、明三万卫包砖十二里城至清开原县，历代小城。
    city_szekesfehervar: [[972, 'small_city']], // 白堡：972—1870小城：匈牙利王国加冕与王陵圣城塞克什白堡，中世纪石墙重镇与奥斯曼—哈布斯堡要塞，1869年约2.2万人。
    city_baoding: [[977, 'small_city']], // 保定：977—1870小城：北宋保塞军/保州、元保定路、明保定府至清直隶总督署驻地（省会砖石大城，19世纪约5万—8万未破10万）。
    city_suncheon_k: [[990, 'small_city']], // 顺天：990—1870小城：高丽昇平郡至朝鲜王朝顺天都护府（筑石砌邑城与倭城，1598年露梁海战前线），全罗南道东翼重镇。
    city_ahlat: [[1000, 'small_city']], // 阿赫拉特：1000—1870小城：凡湖西岸沙赫阿尔曼王朝都城（宏伟石墓群与塞尔柱—奥斯曼石堡，含50km内西南45km比特利斯巨石城堡），全程小城。
    city_akhaltsikhe: [[1000, 'small_city']], // 阿哈尔齐赫：1000—1870小城：格鲁吉亚萨姆茨赫公国都城，奥斯曼契尔德尔行省首府（拉巴特巨石城堡），1828年归俄，1870年前约1.5万人。
    city_antiwali: [[1000, 'small_city']], // 安提瓦里：1000—1870小城：亚得里亚海东岸塞尔维亚—威尼斯—奥斯曼石墙山城巴尔（Stari Bar，含50km内东南35km斯库台巨石城堡），全程小城。
    city_argentan: [[1000, 'stockade'], [1150, 'small_city']], // 阿让唐：1000—1149城寨：诺曼底早期木堡；1150小城：英王亨利二世筑石砌城堡与城墙（50km内含南侧35km阿朗松公爵城），延续至近世。
    city_baoshan: [[1000, 'small_city']], // 永昌：1000—1870小城：大理国永昌府、元明清永昌军民府（保山）砖石大城，滇西丝路咽喉小城。
    city_bishnupur: [[1000, 'small_city']], // 比什努普尔：1000—1870小城：孟加拉马拉布姆王国都城（红砖石城门与陶土神庙群），18—19世纪约1.8万—2万人。
    city_buernuo: [[1000, 'stockade'], [1243, 'small_city']], // 布尔诺：1000—1242城寨：摩拉维亚普热米斯尔木土堡；1243小城：获皇家城市宪章筑砖石城墙与什皮尔贝克石堡（摩拉维亚首府），1869年普查约7.3万人。
    city_dijon: [[1000, 'small_city']], // 第戎：1000—1870小城：沿用罗马晚期石堡迪维奥，勃艮第公国首都（11—15世纪宏伟宫城），1872年普查约4.2万人。
    city_geluosite: [[1000, 'small_city']], // 格洛斯特：1000—1870小城：沿用罗马石墙格莱武姆与诺曼大教堂城堡（英国内战重镇），1871年约3.2万人。
    city_gradeci: [[1000, 'stockade'], [1242, 'small_city']], // 格拉代茨：1000—1241城寨：萨格勒布卡普托尔早期主教聚落；1242小城：贝拉四世颁金玺诏书于格拉代茨筑石墙建皇家自由市，克罗地亚首府，1869年约2万人。
    city_hormuz: [[1000, 'small_city']], // 霍尔木兹：1000—1870小城：波斯湾口旧霍尔木兹与1300年海岛新霍尔木兹国际巨港（1515葡筑石堡，峰值4万—5万）；1622年萨非攻克后由北侧20km阿巴斯港（50km内）承续为波斯湾第一商港。
    city_jidagang: [[1000, 'small_city']], // 吉大港：1000—1870小城：孟加拉湾东岸国际海港（伊本·白图泰与明代察地港均记其盛），若开、葡萄牙、莫卧儿至英属印度重港，1872年约2万人。
    city_jienei: [[1000, 'small_city']], // 杰内城：1000—1870小城：西非尼日尔河内陆三角洲泥砖墙商都（与廷巴克图齐名），马里、桑海至马西纳帝国重镇，常住约1.5万—2万人。
    city_juffure: [[1235, 'stockade']], // 朱富雷：1235—1870城寨：冈比亚河北岸曼丁哥泥墙茅顶商埠，无城垣，居民不足万人。
    city_gao: [[830, 'stockade'], [1430, 'small_city'], [1600, 'stockade']], // 加奥：9世纪商邑；桑海为都，16世纪末清点民宅七千余所；1591年后衰落
    city_kano: [[999, 'stockade'], [1134, 'small_city']], // 卡诺：十二世纪上半叶筑成夯土城墙，豪萨第一商城
    city_zaria: [[1536, 'small_city']], // 扎里亚：扎扎乌国都，筑有夯土长墙
    city_ngazargamu: [[1484, 'small_city'], [1812, 'stockade']], // 恩加扎加穆：博尔努国都三百余年，土垣环城；1808年起屡遭兵火，随后废弃
    city_agadez: [[1449, 'small_city'], [1700, 'stockade']], // 阿加德兹：撒哈拉盐路大站，十六世纪极盛，居民约三万；其后渐衰
    city_segou: [[1712, 'small_city']], // 塞古：班巴拉国都，1796年蒙戈·帕克估居民约三万
    city_liangzan: [[1000, 'stockade'], [1150, 'small_city'], [1237, 'stockade'], [1350, 'small_city']], // 梁赞：1000—1149城寨：奥卡河早期木土堡；1150—1236小城：旧梁赞公国都城；1237—1349城寨：拔都蒙古首战屠城夷平；1350小城：迁西北50km佩列斯拉夫尔-梁赞（今梁赞，50km内）复建大公国都城，1870年前约2.2万人。
    city_meierfei: [[1000, 'small_city']], // 梅尔菲：1000—1870小城：拜占庭筑石城，1041年起为诺曼阿普利亚公国首都与腓特烈二世石堡行宫（1231《梅尔菲宪章》），全程小城。
    city_norwich: [[1000, 'stockade'], [1075, 'small_city']], // 诺里奇：1000—1074城寨：盎格鲁-撒克逊商镇（无石墙）；1075小城：诺曼筑巨石城堡与环城燧石墙，长期为英格兰第二/三大城，1871年普查8.04万人（未破10万）。
    city_oristano: [[1000, 'small_city']], // 奥里斯塔诺：1000—1870小城：撒丁岛阿尔博雷亚法官国首都（筑石墙与马里亚诺二世石塔），阿拉贡—萨伏依时期西岸重镇，全程小城。
    city_piyetuo: [[1000, 'small_city']], // 毗耶陀：1000—1870小城：坐标11.66, 104.93位于金边北侧12km、乌栋南侧22km（50km口径涵盖高棉四臂湾核心）；1431年弃吴哥后洛韦、乌栋与金边相继为柬埔寨首都（19世纪约2万—4万人）。
    city_plymouth: [[1000, 'stockade'], [1400, 'small_city']], // 普利茅斯：1000—1399城寨：萨顿港早期渔镇；1400小城：筑普利茅斯石堡与德文波特皇家海军船厂（无敌舰队与五月花号启航港），1871年约6.8万人。
    city_puli: [[1000, 'small_city']], // 普里：1000—1870小城：奥里萨东恒河王朝建贾格纳特巨石神庙群（印度四大朝圣圣城），马拉塔与英属时期常住约2万—3万人。
    city_shangbeili: [[1000, 'stockade'], [1232, 'small_city']], // 尚贝里：1000—1231城寨：阿尔卑斯山谷小领主聚落；1232小城：萨伏依伯爵定都并筑尚贝里石堡与城墙，1860年归法，1872年约1.9万人。
    city_shatteer: [[1000, 'small_city']], // 沙特尔：1000—1870小城：布卢瓦—沙特尔伯国石墙名城（哥特大教堂），中世纪至近世博斯平原重镇，1872年约1.9万人。
    city_shiqieqing: [[1000, 'stockade'], [1243, 'small_city']], // 什切青：1000—1242城寨：奥得河口斯拉夫波美拉尼亚木土堡；1243小城：授马格德堡法筑砖石城墙，波美拉尼亚公国首都与普鲁士要塞港，1871年普查7.63万人（1885方破10万）。
    city_weierniwusi: [[1000, 'stockade'], [1323, 'small_city']], // 维尔纽斯：1000—1322城寨：立陶宛早期河谷木堡聚落；1323小城：格迪米纳斯定为立陶宛大公国首都并筑砖石上下城堡，1870年前约6.5万—7万人（1880年代方破10万）。
    city_yangon: [[1000, 'stockade'], [1755, 'small_city']], // 大光：1000—1754城寨：仰光大金塔旁孟族渔村大光（无城墙且不足1万）；1755小城：雍笈牙建仰光城，1852英占成英属缅甸首府，1872年普查9.87万人（压线未破10万）。
    city_yaxi: [[1000, 'stockade'], [1564, 'small_city']], // 雅西：1000—1563城寨：摩尔达维亚普鲁特河谷商镇；1564小城：升为摩尔达维亚公国首都（1564—1859），筑宫廷石构修道院群，1860—1870年约6.5万—7.5万人。
    city_youliyefu: [[1000, 'stockade'], [1224, 'small_city']], // 尤里耶夫：1000—1223城寨：爱沙尼亚木堡与罗斯尤里耶夫前哨；1224小城：利沃尼亚骑士团建多尔帕特/塔尔图主教石城与砖墙（1632年建大学），1870年前约2.1万人。
    city_kashan: [[1005, 'stockade'], [1438, 'small_city']], // 喀山：1005—1437城寨：伏尔加保加利亚北疆木土边堡；1438小城：喀山汗国建都，1552年伊凡四世攻克改筑白石克里姆林，1870年前约7.8万—8.6万人（未破10万）。
    city_troia: [[1019, 'small_city']], // 特罗亚：1019—1870小城：拜占庭筑石墙边防要塞特罗亚（50km口径内东侧18km福贾为腓特烈二世行都与普利亚重镇，1861年约3.4万人），全程小城。
    city_caen: [[1025, 'stockade'], [1060, 'small_city']], // 卡昂：1025—1059城寨：下诺曼底早期河口聚落；1060小城：征服者威廉筑卡昂巨石城堡与环城石墙，1872年普查约4.1万人。
    city_bila_tserkva: [[1032, 'stockade'], [1550, 'small_city']], // 白采尔科维：1032—1549城寨：雅罗斯拉夫建罗斯南疆木土边堡尤里耶夫（1240遭蒙古毁）；1550小城：波兰—立陶宛重筑白采尔科维堡垒，哥萨克重镇，1870年前约1.5万人。
    city_oslo: [[1040, 'stockade'], [1300, 'small_city']], // 奥斯陆：1040—1299城寨：挪威早期木构商镇（不足1万无石城）；1300小城：哈康五世筑阿克斯胡斯巨石要塞，1624年重建克里斯蒂安尼亚为挪威首都，1870年约6.6万人（1878方破10万）。
    city_niulunbao: [[1050, 'small_city']], // 纽伦堡：1050—1870小城：神圣罗马帝国皇帝筑凯撒石堡与双层石墙，中世纪帝国自由市与工艺金融重镇，1871年普查8.32万人（1881方破10万）。
    city_saksin: [[1050, 'small_city'], [1236, 'stockade']], // 萨克辛：1050—1235小城（伏尔加河三角洲伊斯兰商埠）；1236城寨（蒙古毁后废弃；南侧阿斯特拉罕已另立 city_yidier，不重复计入）
    city_mileto: [[1059, 'small_city']], // 米莱托：1059—1870小城：诺曼罗杰一世建卡拉布里亚伯国首都；1783年大震毁旧城后，50km口径内北侧8km维博瓦伦蒂亚（蒙特莱昂内石堡）与米莱托新城承续。
    city_cheb: [[1061, 'stockade'], [1180, 'small_city']], // 埃格尔：1061—1179城寨：波希米亚西疆边堡；1180小城：巴巴罗萨筑帝国石砌行宫与海布（Cheb）石墙自由市，三十年战争华伦斯坦遇刺地，1869年约1.3万人。
    city_beiergen: [[1070, 'stockade'], [1240, 'small_city']], // 卑尔根：1070—1239城寨：挪威西岸早期木构港镇；1240小城：哈康四世筑卑尔根胡斯石堡，汉萨同盟四大商馆之一（长期为挪威最大城），1870年约3万人。
    city_nancy: [[1073, 'stockade'], [1200, 'small_city']], // 南锡：1073—1199城寨：洛林公爵早期堡垒聚落；1200小城：筑石城墙成洛林公国首都（1477年南锡战役），18世纪建斯坦尼斯拉斯广场，1872年约5.3万人。
    city_bergerac: [[1080, 'stockade'], [1250, 'small_city']], // 贝热拉克：1080—1249城寨：多尔多涅河渡口领主堡；1250小城：筑石墙成阿基坦商镇与宗教战争胡格诺派要塞，1872年约1.2万人。
    city_brody: [[1084, 'stockade'], [1630, 'small_city']], // 布罗德：1084—1629城寨：加利西亚早期木堡聚落；1630小城：波兰盖特曼科涅茨波尔斯基按荷兰式筑五角砖石棱堡要塞，奥匈自由贸易城，1869年约1.9万人。
    city_neufchateau: [[1094, 'stockade'], [1250, 'small_city']], // 讷沙托：1094—1249城寨：洛林西南边境领主堡；1250小城：筑石城墙获自治宪章（50km口径内北侧42km图勒罗马石墙主教城同步承续），延续至近世。
    city_timbuktu: [[1100, 'stockade'], [1325, 'small_city']], // 廷巴克图：1100—1324城寨：图阿雷格人撒哈拉南缘季节性商旅营地；1325小城：马里曼萨·穆萨建桑科雷清真寺与王宫，桑海帝国极盛期约3万—5万人，摩洛哥时期至19世纪维持1万—2万人。
    city_fulajimier: [[1108, 'stockade'], [1157, 'small_city'], [1238, 'stockade'], [1350, 'small_city']], // 弗拉基米尔：1108—1156城寨：莫诺马赫建木土要塞；1157—1237小城：安德烈·博戈柳布斯基建白石金门与圣母安息大教堂，弗拉基米尔-苏兹达尔大公国首都；1238—1349城寨：蒙古拔都攻陷屠城元气大伤；1350小城：莫斯科大公加冕城与沙俄省会复振，1870年前约1.6万人。
    city_ajiemier: [[1113, 'small_city']], // 阿杰梅尔：1113—1870小城：兆汉王朝筑塔拉加尔山巅巨石堡垒，德里苏丹、莫卧儿阿克巴行宫与英属拉杰普塔纳治所，1872年普查约2.6万人。
    city_barlad: [[1134, 'stockade'], [1600, 'small_city']], // 伯尔拉德：1134—1599城寨：下摩尔达维亚木土商堡；1600小城：成为下摩尔达维亚行政商贸重镇，1860年代人口破1.3万—2万人。
    city_teweier: [[1135, 'stockade'], [1247, 'small_city']], // 特维尔：1135—1246城寨：伏尔加河上游木栅贸易站；1247小城：特维尔大公国建都（莫斯科最大竞争者），1763年大火后叶卡捷琳娜二世按石构规划重建省会，1870年前约3万人。
    city_lubeck: [[1143, 'stockade'], [1159, 'small_city']], // 吕贝克：1143—1158城寨：初建木构商站（1157年焚毁）；1159小城：狮子亨利重建并筑红砖城墙与霍尔斯滕门，汉萨同盟盟主（14世纪约2.5万），1871年约3.9万人。
    city_helate: [[1146, 'small_city'], [1222, 'stockade']], // 菲鲁兹库赫：1146—1221小城：古尔王朝夏都菲鲁兹库赫（贾姆宣礼塔所在，砖石山谷重镇）；1222城寨：蒙古窝阔台彻底夷平毁灭，古尔深山峡谷50km内此后长期荒废沦偏远村落。
    // ---- 第三批 H：小城第 561–640 座全时段五阶段（2026-11-25 定稿） ----
    city_yuntun: [[1149, 'small_city']], // 云屯：1149—1870小城：李朝设云屯国际商港（今广宁云屯岛），陈黎阮朝红河三角洲东口海防重港，19世纪中叶万级商埠。
    city_liga: [[1150, 'stockade'], [1201, 'small_city'], [1867, 'medium_city']], // 里加：1150—1200城寨：利沃尼亚人道加瓦河口木构贸易点；1201—1866小城：阿尔贝特主教正式建城并筑石墙，汉萨、瑞典与沙俄波罗的海第一大港；1867中城：1867年普查实破10.3万人（[History of Riga - On Latvia](https://www.onlatvia.com/history-of-riga-206)）。
    city_bolandengbao: [[1160, 'small_city']], // 勃兰登堡：1160—1870小城：阿斯坎尼亚熊阿尔布雷希特建勃兰登堡边疆区首府，筑砖砌城墙与主教岛大教堂，1871年约2.5万人。
    city_kitanosho: [[1171, 'small_city']], // 北之庄城：1171—1870小城：越前守护据点、柴田胜家筑北之庄巨城，江户时代松平福井藩城下町（福井城），19世纪约4万人。
    city_kolomna: [[1177, 'stockade'], [1525, 'small_city']], // 科洛姆纳：1177—1524城寨：莫斯科—梁赞边境木构堡垒；1525小城：瓦西里三世筑巨型红砖石克里姆林抵御克里米亚鞑靼，1870年前约1.8万人。
    city_mengle: [[1180, 'small_city']], // 勐泐城：1180—1870小城：傣族景龙金殿国（车里宣慰司，今景洪）都城，元明清西双版纳政治商贸中心，稳居小城。
    city_braganca: [[1181, 'small_city']], // 布拉干萨：1181—1870小城：葡萄牙桑乔一世建石墙城堡城，布拉干萨王朝发祥地与葡西边境石堡重镇，全程小城。
    city_heidelberg: [[1196, 'small_city']], // 海德堡：1196—1870小城：普法尔茨选侯国都城（海德堡红砂岩城堡与1386年德国最古老大学），1871年约2万人。
    city_cuneo: [[1198, 'small_city']], // 库内奥：1198—1870小城：皮埃蒙特楔形高地筑垒要塞城（萨伏依王国抗法重镇），1861年普查约2.3万人。
    city_alimalig_xj: [[1200, 'small_city'], [1400, 'stockade'], [1762, 'small_city']], // 阿力麻里：1200—1399小城：察合台汗国首都阿力麻里；1400—1761城寨：帖木儿与卫拉特战乱后古城废弃；1762小城：清乾隆筑伊犁九城承续，其中惠远城在本址南侧约28km（50km内）为伊犁将军驻节、砖石城垣；宁远城（固尔札）另有独立据点 684（相距58.7km），其城区人口不在本址重复计入。
    city_atsuta: [[1200, 'small_city'], [1850, 'medium_city']], // 宫宿：1200—1849小城：热田神宫门前町与东海道第一大宿场宫宿；1850—1870中城：北侧 6 km 名古屋城下町（1850 年约 11.6 万，1873 年普查 12.52 万反推稳破 10 万），库内未另立名古屋独立据点，按 50 km 区内最高一档计入。
    city_geergang: [[1200, 'stockade'], [1540, 'small_city']], // 戈尔冈：1200—1539城寨：阿萨姆阿洪姆王国早期河谷木栅据点；1540小城：迁都戈尔冈（1707年移西侧13km朗布尔/西布萨加尔，50km内），筑砖构王宫与巨型土砖城垣。
    city_iida: [[1200, 'stockade'], [1593, 'small_city']], // 饭田：1200—1592城寨：信浓伊那谷早期中世居馆聚落；1593小城：京极高知与小笠原/堀氏扩建饭田城石垣城下町（伊那谷中心，约1万+）。
    city_kawunas: [[1200, 'stockade'], [1361, 'small_city']], // 卡乌纳斯：1200—1360城寨：涅曼河与涅里斯河汇口木堡；1361小城：立陶宛筑红砖石考纳斯城堡抗条顿骑士团，沙俄考纳斯省会，1870年前约3万人。
    city_quito: [[1200, 'stockade'], [1487, 'small_city']], // 基多：1200—1486城寨：基图部落高地聚落；1487小城：印加帝国建北方重都，1534西班牙建基多皇家检审庭石构首府，19世纪约4万—5万人。
    city_rostock: [[1200, 'small_city']], // 罗斯托克：1200—1870小城：1218获吕贝克法筑红砖城墙，汉萨同盟核心波罗的海港城与1419年北欧最古大学，1871年约3.1万人。
    city_teernuowo: [[1200, 'small_city']], // 特尔诺沃：1200—1870小城：保加利亚第二帝国首都（1185—1393，察雷维茨巨石山城），奥斯曼期延续为巴尔干北麓重镇，19世纪约1.2万—1.5万人。
    city_utsunomiya: [[1200, 'small_city']], // 宇都宫城：1200—1870小城：下野宇都宫氏居城，江户时代日光街道与奥州街道交汇第一大藩城下町（约1万—1.5万人）。
    city_wancheng: [[1200, 'small_city']], // 皖口：1200—1870小城：南宋1217年筑安庆府砖石大城（抗蒙前线），明清安庆府与清代安徽省会（1853—1861太平天国安庆保卫战），约5万—7万人。
    city_yaqi: [[1205, 'stockade'], [1514, 'small_city']], // 亚齐：1205—1513城寨：苏门答腊北端早期伊斯兰港镇；1514小城：亚齐苏丹国统一建都班达亚齐，17世纪马六甲海峡抗葡香料强权（峰值约4万—5万人）。
    city_zbarazh: [[1211, 'stockade'], [1626, 'small_city']], // 兹巴拉日：1211—1625城寨：加利西亚—沃里尼亚早期木土堡；1626小城：波兰筑荷兰式棱堡石城（1649年兹巴拉日围城战），50km口径内西侧20km捷尔诺波尔（1540筑石堡）同步承续。
    city_talin: [[1219, 'small_city']], // 塔林：1219—1870小城：丹麦征服建雷瓦尔巨石要塞与环城石墙（北欧现存最完整中世纪石城），汉萨、瑞典至沙俄爱沙尼亚首府，1871年约3.1万人。
    city_xianuofugeerdede: [[1221, 'stockade'], [1500, 'small_city']], // 下诺城：1221—1499城寨：伏尔加—奥卡汇口木土要塞；1500小城：莫斯科大公筑巨型红砖石克里姆林，1817年马卡里耶夫大集市迁此成全俄商贸中心，1870年前约4.4万人。
    city_hague: [[1230, 'stockade'], [1588, 'small_city']], // 海牙：1230—1587城寨：荷兰伯爵狩猎行宫无墙市镇；1588小城：荷兰共和国政府驻地迅速破万，1869年普查9.01万人（1875年方破10万）。
    city_shuanghe: [[1238, 'small_city']], // 素可泰：1238—1870小城：泰族首个王朝素可泰王国砖石城垣都城；15世纪并入阿瑜陀耶后，50km口径内东侧50km彭世洛（1463—1488阿瑜陀耶北方王都）与素可泰新城承续。
    city_kolomyia: [[1241, 'stockade'], [1405, 'small_city']], // 科洛梅亚：1241—1404城寨：普鲁特河上游盐业木堡；1405小城：获马格德堡法建波兰—奥匈加利西亚重镇，1869年约1.8万人。
    city_dayan: [[1250, 'small_city']], // 大研：1250—1870小城：忽必烈南征革囊渡江驻跸，元丽江路、明丽江木氏土司府至清丽江府茶马古道核心城镇，稳居小城。
    city_madjar: [[1250, 'small_city'], [1395, 'stockade']], // 马贾尔：1250—1394小城：金帐汗国北高加索库马河畔砖构商都（伊本·白图泰赞其为大城）；1395城寨：帖木儿焚毁夷平后废弃，1799沙俄建圣十字镇至1870年仅数千人。
    city_kenisibao: [[1255, 'small_city'], [1864, 'medium_city']], // 柯尼斯堡：1255—1863小城：条顿骑士团筑巨石城堡（1457起为骑士团总团部）、普鲁士公国与王国加冕都城（康德故乡）；1864中城：1864年实破10.15万、1871年普查11.21万人。
    city_liweifu: [[1256, 'small_city']], // 利沃夫：1256—1870小城：加利西亚-沃里尼亚王丹尼尔建高堡石城，波兰—立陶宛与奥匈加利西亚首府，1869年普查约8.7万人（未破10万）。
    city_malagai: [[1256, 'small_city']], // 马拉盖：1256—1870小城：伊利汗国旭烈兀定都并建马拉盖天文台，砖石陵塔与阿塞拜疆重镇延续，19世纪约1.5万—2万人。
    city_shangdu: [[1256, 'small_city'], [1430, 'stockade']], // 上都：1256—1429小城：忽必烈营建元上都（开平府，砖石宫城与外城，马可·波罗记其盛），明初设开平卫；1430城寨：明宣德五年放弃开平卫内迁独石口，50km内沦草原废墟。
    city_kafa: [[1265, 'small_city']], // 卡法：1265—1870小城：热那亚黑海贸易总站（筑双层巨石城墙，峰值约4万—7万人），1475起奥斯曼克里米亚省府，俄属费奥多西亚港镇。
    city_quanning: [[1270, 'small_city'], [1403, 'stockade']], // 全宁：1270—1402小城：元弘吉剌部封地全宁路（翁牛特旗），明初置全宁卫；1403城寨：永乐初撤卫内迁后沦蒙古翁牛特游牧草原（赤峰距90km超出50km口径）。
    city_juzhou: [[1280, 'small_city']], // 顺元：1280—1870小城：元置顺元路、明永乐十一年置贵州布政使司治贵阳府（筑砖石大城），清代贵州省会（19世纪约5万—7万人）。
    city_ambala: [[1300, 'stockade'], [1843, 'small_city']], // 安巴拉：1300—1842城寨：旁遮普与德里间无石墙商镇；1843小城：英属印度设大型安巴拉军营与铁路枢纽，1868年普查约5万人。
    city_danmaxi: [[1300, 'stockade'], [1825, 'small_city']], // 淡马锡：1300—1824城寨：14世纪末淡马锡遭毁后长期为百余人马来渔村；1825小城：1819莱佛士开埠后人口激增破万，1871年首次普查9.71万人（压线未破10万）（[History of Singapore 1871](https://edukatesg.com/portfolio/history-of-singapore-1871/)）。
    city_golconda: [[1300, 'small_city'], [1620, 'medium_city']], // 戈尔康达：1300—1619小城：卡卡提亚与库特布沙希王朝巨石要塞都城（钻石贸易中心）；1620—1870中城：1591 年东侧 8 km 建海得拉巴，17 世纪初城区逾 10 万（1700 年前后约 20 万），库内未另立海得拉巴独立据点，按 50 km 区内最高一档计入，戈尔康达石堡为其卫城。
    city_khorat: [[1300, 'stockade'], [1656, 'small_city']], // 呵叻城：1300—1655城寨：伊桑高原高棉—暹罗边陲聚落；1656小城：阿瑜陀耶那莱王聘法国工程师筑砖石城墙呵叻府（那空叻差是玛），暹罗东北重镇。
    city_shuri: [[1300, 'small_city']], // 首里：1300—1870小城：琉球王国中山王都首里石城与那霸港（西5km），明清册封朝贡贸易枢纽，19世纪首里—那霸约4万—5万人。
    city_weixian2: [[1300, 'small_city']], // 曲靖：1300—1870小城：元曲靖路、明洪武二十年筑曲靖府砖石大城（滇黔锁钥），明清滇东第一重镇小城。
    city_lidzbark: [[1301, 'small_city']], // 利兹巴克：1301—1870小城：条顿骑士团瓦尔米亚红砖哥特主教城堡与城墙镇（哥白尼曾长期驻此），延续至普鲁士期。
    city_baja: [[1308, 'stockade'], [1696, 'small_city']], // 巴亚：1308—1695城寨：多瑙河畔匈牙利早期集镇；1696小城：奥斯曼撤出后塞尔维亚与德意志移民涌入成巴奇卡商港重镇，1869年约1.8万人。
    city_bidar: [[1322, 'small_city']], // 比达尔：1322—1870小城：巴赫曼尼苏丹国（1425迁都）与比达尔苏丹国筑巨型红土石堡要塞，奥朗则布攻克后石堡完好延续。
    city_tzintzuntzan: [[1325, 'small_city']], // 钦聪灿：1325—1870小城：塔拉斯科/普雷佩查帝国首都（峰值2.5万—3.5万人）；1538年西班牙主教迁治南侧15km帕茨夸罗（50km内石构殖民名城）承续。
    city_lugoj: [[1334, 'stockade'], [1718, 'small_city']], // 卢戈日：1334—1717城寨：巴纳特蒂米什河畔中世纪城堡小镇；1718小城：哈布斯堡收复巴纳特后建德意志—罗马尼亚双城，1869年约1.1万人。
    city_cochin: [[1341, 'small_city']], // 柯枝：1341—1870小城：1341年洪水冲出天然良港取代古里，1503葡萄牙筑欧洲在印首座石堡曼努埃尔堡，荷英延续为马拉巴尔重港。
    city_jiale: [[1344, 'small_city']], // 加勒：1344—1870小城：锡兰南端国际海港（郑和布施锡兰山佛寺碑立于此），1588葡筑堡、1663荷筑巨型花岗岩星形加勒要塞，1871年约4.7万人。
    city_himeji: [[1346, 'small_city']], // 姬路城：1346—1870小城：赤松氏筑寨，羽柴秀吉与池田辉政扩建白鹭城巨石天守（日本第一名城），江户播磨姬路藩城下町约2万—3万人。
    city_tlaxcala: [[1350, 'small_city']], // 特拉斯卡拉：1350—1870小城：墨西哥中部抗阿兹特克独立城邦联盟（西班牙同盟者）；殖民期50km口径内南侧30km普埃布拉（1531西班牙建砖石大城，19世纪6万—7万人）同步承续。
    city_langbolabang: [[1353, 'small_city']], // 琅勃拉邦：1353—1870小城：法昂建澜沧王国首都勐苏瓦/琅勃拉邦，1707起琅勃拉邦王国都城，湄公河上游佛教王城，近世约1万人。
    city_sangzhuzi: [[1360, 'small_city']], // 桑珠孜：1360—1870小城：帕木竹巴筑桑珠孜山巅石堡宗山，藏巴汗政权都城与扎什伦布寺（班禅驻锡地，日喀则），后藏第一重镇。
    city_yamaguchi: [[1360, 'small_city']], // 山口：1360—1870小城：大内氏仿京都建“西之京”山口（室町时代西日本最大城之一，峰值约3万），江户末期长州藩移厅山口成倒幕策源地。
    city_ava: [[1365, 'small_city'], [1857, 'medium_city']], // 因瓦：1365—1856小城：阿瓦王国与贡榜王朝首都（砖石城墙，1783移东北10km阿马拉布拉）；1857中城：敏东王于东北18km（50km内）建曼德勒新都，1860年代常住达15万人；曼德勒库内无独立据点，按区内最高一档计入。
    city_tabor: [[1370, 'stockade'], [1420, 'small_city']], // 塔博尔：1370—1419城寨：南波希米亚早期庄园聚落；1420小城：胡斯派杰式卡筑双层石墙要塞城塔博尔，获皇家城市地位延续至奥匈期。
    city_krusevac: [[1371, 'small_city']], // 克鲁舍瓦茨：1371—1870小城：塞尔维亚拉扎尔大公建石墙堡垒首都（1389年科索沃战役出发地），奥斯曼阿拉贾希萨尔桑贾克首府，全程小城。
    city_tsuruga: [[1380, 'small_city']], // 鹤之城：1380—1870小城：苇名氏黑川城、蒲生氏乡筑会津若松鹤城巨石天守，江户会津藩23万石重镇城下町（约2万—3万人）。
    city_guangning: [[1387, 'small_city']], // 广宁：1387—1870小城：明置广宁卫（辽东巡抚驻地，砖石重城），清设广宁县（北镇），辽西重镇小城。
    city_pattani: [[1390, 'small_city']], // 北大年：1390—1870小城：马来半岛东岸北大年王国国际商港（16—17世纪明清南洋与欧洲胡椒贸易重埠），1786归暹罗后延续为南部重镇。
    city_suceava: [[1400, 'small_city']], // 苏恰瓦：1400—1870小城：摩尔达维亚公国首都（1388—1564，斯特凡大公巨石要塞抵御奥斯曼），奥匈布科维纳重镇，全程小城。
    city_teergewishite: [[1400, 'small_city']], // 特尔戈维：1400—1870小城：瓦拉几亚公国首都（1396—1714，穿刺公弗拉德与米哈伊大公王廷石城），19世纪仍为瓦拉几亚重镇。
    city_zhenyuan: [[1400, 'small_city']], // 㵲溪：1400—1870小城：明置镇远府与镇远卫（筑石城墙与青龙洞），湘黔水陆咽喉“滇楚锁钥”，明清黔东重镇小城。
    city_szigetvar: [[1420, 'small_city']], // 锡盖特瓦尔：1420—1870小城：匈牙利南部沼泽砖石水堡要塞（1566年兹林斯基抗苏莱曼大帝围城战），50km口径内东侧33km佩奇（罗马—匈牙利主教大城）同步承续。
    city_buzau: [[1431, 'stockade'], [1500, 'small_city']], // 布泽乌：1431—1499城寨：瓦拉几亚东翼早期商站；1500小城：设正教主教座建石构修道院防墙成瓦拉几亚东部门户，1860年代破1万人。
    city_sarajevo: [[1450, 'small_city']], // 萨拉热窝：1450—1870小城：奥斯曼建波斯尼亚行省首府（加齐胡斯雷夫贝格石构巴扎与城堡，17世纪峰值约5万—6万人），1870年前约2.5万—3万人。
    city_yongan: [[1452, 'small_city']], // 永安：1452—1870小城：明景泰三年置永安州（今蒙山，1851年太平天国永安建制），桂东砖石州城，稳定小城。
    city_ribeira: [[1462, 'stockade'], [1580, 'small_city']], // 里贝拉：1462—1579城寨：佛得角葡萄牙大西洋首个热带殖民商站；1580小城：筑圣菲利佩皇家石堡与大教堂，1770迁东侧15km普拉亚（50km内）承续为首府。
    city_tumebamba: [[1470, 'small_city']], // 托梅班巴：1470—1870小城：印加帝国第二都城（瓦伊纳·卡帕克石构宫城）；1557年西班牙直接在原址建昆卡（Cuenca）石构名城，19世纪约2万—3万人。
    city_yulin: [[1471, 'small_city']], // 榆林：1471—1870小城：明成化七年余子俊移延绥镇治榆林卫并筑九边巨型砖石城墙，清代榆林府陕北第一重镇。
    city_elmina: [[1482, 'small_city']], // 埃尔米纳：1482—1870小城：葡萄牙筑撒哈拉以南非洲首座欧洲巨石城堡圣若热达米纳堡，1637荷属黄金海岸总部（东侧12km海岸角英堡在50km内），全程小城。
    city_shengduomingge: [[1496, 'small_city']], // 圣多明各：1496—1870小城：美洲最古老欧洲永久石构城池（奥萨马石堡与环城石墙），西班牙西印度总督府与多米尼加首都，19世纪约1.5万人。
    city_deernate: [[1500, 'small_city']], // 德尔纳特：1500—1870小城：马鲁古群岛丁香王国特尔纳特苏丹国首都，葡筑圣保罗石堡、1607荷筑奥兰治石堡，香料群岛核心重镇。
    city_hongsa: [[1500, 'small_city']], // 洪萨：1500—1870小城：穆伊斯卡联盟北王扎克都城洪萨，1539年西班牙于原址建通哈（Tunja）石构殖民重镇，全程小城。
    city_satsuma: [[1500, 'small_city']], // 鹿儿岛城：1500—1870小城：岛津氏萨摩藩77万石鹤丸城下町（南九州第一重镇，1863年萨英战争炮台群），19世纪约5万—6万人。
    city_yongning2: [[1510, 'small_city']], // 叙永：1510—1870小城：明永宁宣抚司（奢崇明之乱后改永宁卫/叙永厅），筑砖石卫城扼川滇黔茶盐古道咽喉，全程小城。
    city_kelunpo: [[1515, 'small_city']], // 科伦坡：1515—1870小城：葡萄牙建石堡商埠，荷属与英属锡兰首府（巨型海防棱堡），1871年普查城区约9.58万人（1881年方破10万）。
    city_banama: [[1519, 'stockade'], [1550, 'small_city']], // 巴拿马：1519—1549城寨：太平洋岸首个西班牙殖民木构据点；1550小城：秘鲁白银转运港筑石构大教堂，1671摩根劫掠后于1673迁西侧8km筑厚石墙新城（约1万—1.5万人）。
    city_veracruz: [[1519, 'stockade'], [1565, 'small_city']], // 韦拉克鲁斯：1519—1564城寨：科尔特斯登陆木栅滩头堡（多次迁址）；1565小城：建圣胡安德乌卢阿巨石海堡与环城石墙，新西班牙大西洋第一白银舰队港，19世纪约1万—1.5万人。
    city_wandan: [[1527, 'small_city']], // 万丹：1527—1870小城：万丹苏丹国胡椒贸易巨港（17世纪峰值约5万—8万，未确破10万）；1682荷属控制后旧港渐淤，由南侧10km西冷（Serang，50km内万丹省府）承续。
    city_piura: [[1532, 'stockade'], [1588, 'small_city']], // 皮乌拉：1532—1587城寨：皮萨罗建秘鲁首个西班牙定居点（屡因水土迁址）；1588小城：定址现城建秘鲁北部商贸首府，19世纪约1万—1.5万人。
    // ---- 第三批 I：小城第 641–685 座收官全时段五阶段（2026-11-25 定稿） ----
    city_katachena: [[1533, 'stockade'], [1586, 'small_city']], // 卡塔赫纳：1533—1585城寨：佩德罗·德·埃雷迪亚建镇于曼萨纳雷斯岛，木栅与土坯建筑（1586 年德雷克劫掠焚毁大半）；1586—1870小城：其后起筑环城石墙与圣费利佩·德巴拉哈斯要塞（1639—1657 年完工），西属加勒比宝船队母港与宗教裁判所驻地，城区长期数千至 1 万余人（18 世纪约 1.2 万—1.7 万，未破 10 万）。
    city_bacata: [[1537, 'small_city']], // 巴卡塔：1537—1870小城：1538 年希门尼斯·德·克萨达于穆伊斯卡联盟巴卡塔原址建圣菲波哥大，新格拉纳达总督府石构棋盘城（大教堂、圣弗朗西斯科修道院），19 世纪中叶约 3 万—4 万人（1870 年普查 4.09 万），未破 10 万。
    city_guayaquil: [[1538, 'stockade'], [1600, 'small_city']], // 瓜亚基尔：1538—1599城寨：奥雷利亚纳建圣地亚哥·德·瓜亚基尔，屡遭火灾与海盗劫掠、数度迁址，以木构与竹芭为主；1600—1870小城：筑石构防御与圣安娜山、圣卡洛斯炮台，瓜亚基尔湾可可出口主港与造船中心，1870 年前后约 2 万—2.5 万人。
    city_valparaiso: [[1544, 'stockade'], [1682, 'small_city']], // 瓦尔帕莱索：1544—1681城寨：瓦尔帕莱索湾小锚地聚落，土坯与木构，仅作圣地亚哥外港；1682—1870小城：西班牙筑圣何塞堡等炮台群（1810 年代起加筑），1811 年设自由港后成南太平洋第一大港（1849 年加州淘金潮中转与 1852 年智利铁路西端），1870 年前后约 6 万人（未破 10 万）。
    city_funei: [[1550, 'small_city']], // 府内：1550—1870小城：大友宗麟府内馆与其城下町，1557 年起为南蛮贸易中心（日本最早西洋病院与石构教堂、圣弗朗西斯科·沙勿略传教地），江户期大分藩（府内藩）城下町约 1 万余人，全程小城。
    city_saopaulo: [[1554, 'stockade'], [1770, 'small_city']], // 圣保罗：1554—1769城寨：耶稣会 1554 年建圣保罗学校（colégio），高原坡顶夯土（taipa）无墙聚落，以捕奴与淘金为生；1770—1870小城：18 世纪末人口过万并设市，1822 年独立后咖啡经济起步、1867 年桑托斯—圣保罗铁路通车，1872 年首次普查城区 3.14 万人（未破 10 万）。
    city_aomen: [[1557, 'small_city']], // 澳门：1557—1870小城：1557 年葡萄牙人居留建城，1622 年后筑石城墙与炮台群（大三巴、东望洋、妈阁），明清广州唯一外洋番舶泊口与天主教远东教区，城区以砖石为主，1870 年前后约 6 万—7 万人（含华洋城区，未破 10 万）；50 km 内最近为厓山 63.6 km，无重复计人口。
    city_hamamatsu: [[1560, 'small_city']], // 浜松城：1560—1870小城：1560 年引马城改筑浜松城，1570 年代德川家康扩石垣天守，江户期浜松藩 3.5 万石城下町（东海道宿场与天龙川水运），19 世纪约 1.5 万人，全程小城。
    city_wanxiang: [[1560, 'small_city'], [1828, 'stockade']], // 万象：1560—1827小城：塞塔提拉迁都万象，砖石城墙与塔銮、玉佛寺，澜沧—万象王国都城，17 世纪约 1 万—2 万人；1828—1870城寨：1828 年暹罗拉玛三世攻陷焚城、居民被掳，城区长期荒废，1893 年法属后才复建，故末段降城寨。
    city_madiun: [[1568, 'stockade'], [1830, 'small_city']], // 马迪乌恩：1568—1829城寨：马打蓝苏丹国属下的马迪乌恩地方领主驻地，木栅与土垣聚落，以稻米与柚木集散；1830—1870小城：荷属强迫种植制下成糖业与铁路前的区域集散城，1860 年代约 1 万余人。
    city_nagasaki: [[1571, 'small_city']], // 长崎：1571—1870小城：1571 年开港（葡萄牙），1622 年后填海造出岛、1641 年荷兰商馆迁入，江户期长崎奉行直辖贸易城市（唐人屋敷、寺町与铜输出），元禄前后约 5 万—6 万人，未破 10 万。
    city_guihua: [[1572, 'small_city']], // 归化城：1572—1870小城：1572 年俺答汗筑砖城（库库和屯，明赐名归化），1694 年增筑外城、1739 年东侧筑绥远城（八旗驻防），清代漠南—喀尔喀贸易枢纽与旅蒙商号总汇，19 世纪中叶二城合计约 5 万—7 万人（未破 10 万）；50 km 内最近为盛乐 52.5 km，无重复计。
    city_wufa: [[1574, 'stockade'], [1803, 'small_city']], // 乌法：1574—1802城寨：1574 年莫斯科国筑乌法木堡（ostrog）控巴什基尔诸部，木栅土垣与木构教堂；1803—1870小城：1803 年设乌法省，石构街市与商埠成形（清真寺、商队栈），1865 年约 2 万人。
    city_luanda: [[1576, 'stockade'], [1634, 'small_city']], // 罗安达：1576—1633城寨：1576 年葡萄牙建圣保罗·达阿松桑·德罗安达，木栅与土坯商站，安哥拉奴隶贸易起点；1634—1870小城：筑圣米格尔石堡与海滨炮台群，葡属安哥拉首府与跨大西洋贸易港，19 世纪约 1 万—1.5 万人。
    city_uralsk: [[1584, 'stockade'], [1780, 'small_city']], // 乌拉尔斯克：1584—1779城寨：1584 年雅伊克河哥萨克筑木寨（雅伊克城），木栅土垣，以鱼汛与盐道为生；1780—1870小城：1775 年普加乔夫之乱后改名乌拉尔斯克并设军屯省治，石构商栈、教堂与鱼盐集市，1865 年约 2.2 万人。
    city_samala: [[1586, 'stockade'], [1851, 'small_city']], // 萨马拉：1586—1850城寨：1586 年伏尔加—萨马拉河汇口筑木堡，木栅土垣，扼伏尔加水道与诺盖草原道；1851—1870小城：1851 年设萨马拉省，粮食贸易、码头与铁路前的水陆转运带动人口破万，1870 年约 3.4 万人。
    city_woluonerizh: [[1586, 'stockade'], [1696, 'small_city']], // 沃罗涅日：1586—1695城寨：1586 年筑沃罗涅日木堡护莫斯科南疆，土垒与木栅；1696—1870小城：1696 年彼得一世在此建亚速海舰队船厂与土石城堡，18 世纪成黑土区粮食与皮革集散地，1870 年约 3.4 万人。
    city_salatuofu: [[1590, 'stockade'], [1674, 'small_city']], // 萨拉托夫：1590—1673城寨：1590 年筑萨拉托夫木堡（初在左岸，屡迁屡焚），木栅土垣；1674—1870小城：1674 年定址右岸筑土石要塞，伏尔加盐、鱼与粮食集散与旧教徒商埠，1870 年前后约 8.5 万—9 万人（1897 年才 13.7 万，压线未破 10 万）。
    city_bieergeleide: [[1600, 'stockade'], [1650, 'small_city']], // 别尔哥罗德：1600—1649城寨：1600 年筑别尔哥罗德木堡，扼克里米亚鞑靼北犯的穆拉夫斯克通道；1650—1870小城：1650 年代起为别尔哥罗德防线（连续土垒长城）总部与团队驻节，石构城与军屯市镇，1870 年约 2.2 万人。
    city_fasil_fort: [[1600, 'stockade'], [1636, 'small_city']], // 法西尔堡：1600—1635城寨：1600 年前后贡德尔一带王族营地与聚落，土石围院与木构教堂；1636—1870小城：1636 年法西利德斯建法西尔格比（Fasil Ghebbi）石构宫殿群并定都贡德尔，埃塞俄比亚帝国都城至 1864 年（后迁马格达拉），城区约 1 万—2 万人。
    city_gothenburg: [[1600, 'stockade'], [1619, 'small_city']], // 哥德堡：1600—1618城寨：1600 年卡尔九世建哥德堡（首址于今古斯塔夫阿道夫广场一带），1611 年卡尔马战争中被丹麦焚毁；1619—1870小城：1619 年古斯塔夫二世·阿道夫以荷兰工程师重筑，星形棱堡石墙与运河网，瑞典西岸唯一不冻大港（1731 年瑞典东印度公司总部），1870 年约 5.5 万人。
    city_xiantai: [[1601, 'small_city']], // 青叶馆：1601—1870小城：1601 年伊达政宗筑青叶山城（仙台城，石垣与天守台），仙台藩 62 万石城下町与奥州街道北端枢纽，18 世纪约 6 万—7 万人（1873 年约 5 万），未破 10 万。
    city_xiongben: [[1601, 'small_city']], // 熊本：1601—1870小城：1601—1607 年加藤清正筑熊本城（石垣、天守与长塀），细川氏 54 万石城下町与肥后物产集散，19 世纪约 4 万—5 万人，全程小城。
    city_songshan: [[1602, 'small_city']], // 松山：1602—1870小城：1602 年加藤嘉明筑松山城（石垣山城），松山藩 15 万石城下町与道后温泉、伊予木蜡集散，19 世纪约 3 万人；50 km 内最近为能岛城 50.7 km（村上水军岛城，未成万人城），无重复计人口。
    city_hetuala: [[1603, 'small_city'], [1621, 'stockade']], // 赫图阿拉：1603—1620小城：1603 年努尔哈赤筑赫图阿拉（内城砖石、外城木栅），1616 年后金建元都城（汗宫大衙门、七大庙），人口约 1 万—2 万；1621—1870城寨：1621 年迁都辽阳后降为兴京，仅守永陵与少量驻防聚落，故末段降城寨。
    city_quebec: [[1608, 'stockade'], [1620, 'small_city']], // 魁北克：1608—1619城寨：1608 年尚普兰建木构商栈（Habitation），冬季驻留的毛皮贸易点；1620—1870小城：1620 年代起筑石构圣路易堡与环城石墙（18 世纪法式石城与星形要塞），新法兰西首府与英属魁北克省会，1871 年普查 5.97 万人。
    city_phuyen: [[1611, 'stockade'], [1832, 'small_city']], // 富安：1611—1831城寨：1611 年阮主设富安府，木栅土城与沿海垦殖聚落（春台、绥和海口）；1832—1870小城：1832 年明命帝改省并筑砖石省城（Vauban 式方形土石城），绥和海口与稻米、鱼露集散，19 世纪约 1 万余人。
    city_tengyuecheng: [[1620, 'small_city']], // 腾越城：1620—1870小城：万历末年腾越州重筑砖石城垣与八门（腾冲石城，明清滇西边关锁钥），翡翠、棉花与马帮商埠，19 世纪约 1 万—1.5 万人（未破 10 万），全程小城。
    city_giadinh: [[1623, 'stockade'], [1790, 'small_city']], // 嘉定：1623—1789城寨：1623 年阮主移民垦殖嘉定，木栅与土垣聚落，湄公河三角洲稻米与胡椒集散；1790—1870小城：1790 年阮福映筑嘉定八卦城（砖石星形要塞，法国军官设计，1834 年明命重修），西贡—堤岸成法属交趾支那首府与米输出港，1870 年约 4 万—5 万人。
    city_changhua_tw: [[1624, 'stockade'], [1723, 'small_city']], // 彰化：1624—1722城寨：1624 年荷兰人记载半线社，汉人垦殖聚落无城垣；1723—1870小城：1723 年设彰化县筑城（1734 年改砖石，四门），中部米糖集散与鹿港内陆门户，19 世纪约 1.5 万—2 万人。
    city_dafang: [[1630, 'small_city']], // 大方城：1630—1870小城：1630 年水西土司于大方筑石城（慕俄格九重衙署与城墙），1665 年改土归流设大定府，黔西北铅锌、漆器与马帮商埠，19 世纪约 1.5 万—2 万人；50 km 内最近为毕节 50.5 km，无重复计。
    city_zhuluo: [[1635, 'stockade'], [1736, 'small_city']], // 诸罗：1635—1735城寨：1635 年荷兰人记载诸罗山社，汉番杂处无城聚落；1736—1870小城：1704 年置县治筑木栅城、1727 年改土城，1736 年起砌砖石（诸罗县城，1787 年改名嘉义），19 世纪约 1 万余人。
    city_cape_town: [[1652, 'stockade'], [1679, 'small_city']], // 开普敦：1652—1678城寨：1652 年范里贝克建荷属东印度公司菜园与木栅堡（Fort de Goede Hoop），两洋航线补给点；1679—1870小城：1666—1679 年筑好望堡（Castle of Good Hope）石城与环城防御，开普殖民地首府与修船—补给港，1875 年约 3.3 万人。
    city_haerkefu: [[1654, 'stockade'], [1765, 'small_city']], // 哈尔科夫：1654—1764城寨：1654 年哥萨克筑哈尔科夫木栅要塞，斯洛博达乌克兰团队中心；1765—1870小城：1765 年设斯洛博达乌克兰省，1805 年建哈尔科夫大学，砖石城区与克列夏季市集，1870 年约 6 万人。
    city_portroyal: [[1655, 'small_city'], [1692, 'stockade']], // 皇家港：1655—1691小城：1655 年英军取牙买加后建皇家港，砖石要塞（Fort Charles）、码头与私掠—海盗补给港，17 世纪 80 年代约 6 千—1 万人；1692—1870城寨：1692 年地震沉没三分之二，其后火焚与飓风迭至，1730 年代废弃（金斯敦 1693 年建城取代），故末段降城寨。
    city_tainan: [[1662, 'small_city']], // 承天：1662—1870小城：1662 年郑成功改荷兰普罗民遮城（1635 年砖石城）为承天府，1684 年台湾府、1725 年木栅、1788 年改砖石三合土城，府城五条港与糖、米、樟脑出口，19 世纪约 4 万—5 万人（未破 10 万），全程小城。
    city_gujranwala: [[1700, 'stockade'], [1799, 'small_city']], // 古杰兰瓦拉：1700—1798城寨：1700 年前后旁遮普无墙集镇，木构与砖坯街市；1799—1870小城：1799 年兰吉特·辛格以此为都城筑砖石城与兵工场、铸炮厂（1802 年迁都拉合尔后仍为锡克军工重镇），1870 年约 3 万—4 万人。
    city_mauritius: [[1700, 'stockade'], [1735, 'small_city']], // 毛里求斯：1700—1734城寨：1700 年前后法属法兰西岛路易港木栅商站与锚地；1735—1870小城：1735 年拉布尔多内设殖民地总部，筑石构要塞、船坞与仓库，糖业与印度洋转口港（1810 年归英后仍为英属毛里求斯首府），1861 年约 7 万人（未破 10 万）。
    city_mengjia: [[1700, 'stockade'], [1840, 'small_city']], // 艋舺：1700—1839城寨：1700 年前后汉人入垦艋舺，无墙河港街市（龙山寺、清水祖师庙）；1840—1870小城：艋舺成北台最大商埠（三邑会馆、茶与樟脑出口码头），19 世纪中叶约 1.5 万—2 万人。
    city_orenburg: [[1743, 'stockade'], [1800, 'small_city']], // 奥伦堡：1743—1799城寨：1743 年第三址筑奥伦堡土石要塞（临萨克马拉河），军屯与边防中心；1800—1870小城：设省并成哈萨克—布哈拉—希瓦商队贸易枢纽与海关、军屯省治，1865 年约 3 万人。
    city_kuanchengzi: [[1750, 'stockade']], // 宽城屯：1750—1870城寨：柳条边外屯落，1800 年设长春堡、1825 年长春厅移治宽城子，始终无砖石城垣、人口仅数千（其小城峰值为 1898 年中东铁路设站后），故全时段城寨，不强行凑段。
    city_shwebo: [[1752, 'small_city']], // 瑞波：1752—1870小城：1752 年雍籍牙（阿朗帕耶）于瑞波筑砖城立都，贡榜王朝发祥地，1760 年迁都阿瓦后仍为砖城集镇与伊洛瓦底江上游米粮集散，19 世纪约 1 万人，全程小城。
    city_wutucheng: [[1755, 'stockade'], [1772, 'small_city']], // 迪化城：1755—1771城寨：1755 年清军定准噶尔后筑迪化土城（夯土城垣，今乌鲁木齐）；1772—1870小城：1772 年筑巩宁城（满城，砖石）并扩迪化新城，新疆北路军政、屯田与商路枢纽，19 世纪约 2 万—3 万人。
    city_yili: [[1762, 'small_city']], // 固尔札：1762—1870小城：1762年清筑宁远城（固尔札）为回屯城，与惠远城等同列伊犁九城砖石城群，19世纪本址城区约1.5万—2万人（1871年俄占、1881年收回）。注：伊犁将军驻节的惠远城在本址西南约20km，其人口按50km口径由 570 阿力麻里条目承续计入，本址不重复计。
    city_kulun: [[1778, 'stockade'], [1800, 'small_city']], // 库伦：1778—1799城寨：1778 年哲布尊丹巴呼图克图驻锡定址图拉河北岸不再迁徙，木构寺库伦与帐篷、木院聚落；1800—1870小城：嘉道年间甘丹大寺僧侣逾万、汉蒙商民买卖城区常住 1.8 万—2.5 万人（《蒙古游牧记》与季姆科夫斯基 1820 使华实录）；50 km 内最近为卜古罕城 51.0 km，无重复计。
    // ---- 跨形态特例（居民城 ↔ 险要，2026-11-25 补齐） ----
    city_jiuquan: [[-121, 'small_city'], [1372, 'pass']], // 酒泉／嘉峪关：前121汉置酒泉郡至元肃州为河西重镇小城；1372明洪武五年筑嘉峪关后切为险要。
    // 2026-11-26 BB第1幕／CC裁定：白狼山是山，改险要（与卢龙塞、雁门关一致）
};

/**
 * 查询某座据点在指定年份的分时代城级。
 * - 表里没有该据点，或 `year` 早于最早一段的 `fromYear`：返回 `null`（回落默认逻辑）。
 * - 命中某一段：返回该段的 `CityType`。
 */
export function cityTypeInYear(cityId: string, year: number): CityType | null {
    const entries = CITY_TYPE_BY_ERA[cityId];
    if (!entries || !entries.length) return null;
    let matched: CityType | null = null;
    for (let i = 0; i < entries.length; i++) {
        const [fromYear, type] = entries[i];
        if (year >= fromYear) matched = type;
        else break;
    }
    return matched;
}
