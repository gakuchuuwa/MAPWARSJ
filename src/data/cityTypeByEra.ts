/**
 * 据点分时代城级表（2026-11-25 全时段五阶段定稿）：
 *   `cities_v2.ts` 的 `type` 仍代表该据点在乱斗/编辑器的峰值城级；
 *   本表记录城级随历史年份（前 550—1870）的兴衰演变，供历史模式与剧本模式按年份动态套用。
 *
 * 口径：每项为按 `fromYear` 升序排列的 `[fromYear, type]` 段列表（建城前不显示由 `CITY_FOUNDED_YEAR` 控制）。
 *   门槛：≥50 万大城 / ≥10 万中城 / ≥1 万或石砖墙小城 / 其余城寨；险要只分显隐不入本表。
 *   - 第一批 33 座大城：2026-11-25 GG 全时段交付、BB 机检通过、复核落库。
 *   - 全库 179 座大城（33）＋中城（146）：2026-11-25 全部定稿收官（0 暂存段）。
 *   - 收官口径对账（不动 cities_v2.ts 乱斗峰值）：
 *     · 7 座底表大城在 1870 前未实破 50 万、数组最高为 medium_city：迦太基、那不勒斯、科尔多瓦、成都、京都、大阪、艾哈迈达巴德；
 *     · 4 座底表中城历史上实破 50 万、数组含 big_city 段：大同（398–493）、临淄（前140–24）、冶城/福州（1850–1870）、武昌（1840–1852、1870）。
 *     · 小城含 medium_city 段（截至第三批 A）：塔德莫尔（200–272）、新郑（前375–前231）、佩尔加蒙（100–261）、佩拉/塞萨洛尼基（1100–1429）。
 */
import type { CityType } from '../types/core';

export const CITY_TYPE_BY_ERA: Record<string, Array<[fromYear: number, type: CityType]>> = {
    // ---- 第一批：全库 33 座大城全时段五阶段（2026-11-25 定稿） ----
    city_jiataji: [[-550, 'small_city'], [-300, 'medium_city'], [-146, 'stockade'], [-29, 'small_city'], [100, 'medium_city'], [550, 'small_city'], [1250, 'medium_city']], // 迦太基（2026-11-25 全时段五阶段定稿）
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
    city_karakorum: [[1220, 'stockade'], [1235, 'small_city'], [1388, 'stockade']], // 哈拉和林（2026-11-25 全时段五阶段定稿）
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
    city_damasikusi: [[-550, 'small_city'], [661, 'medium_city'], [750, 'small_city'], [1300, 'medium_city'], [1401, 'small_city'], [1800, 'medium_city']], // 大马士革（2026-11-25 全时段五阶段定稿）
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
    city_aidiernei: [[1365, 'small_city'], [1500, 'medium_city'], [1700, 'small_city']], // 埃迪尔内（2026-11-25 全时段五阶段定稿）
    city_gwalior_fort: [[100, 'stockade'], [525, 'small_city']], // 瓜廖尔堡（2026-11-25 全时段五阶段定稿）
    city_miaowu: [[1430, 'small_city'], [1580, 'medium_city'], [1666, 'small_city'], [1785, 'stockade']], // 妙乌（2026-11-25 全时段五阶段定稿）
    city_batavia: [[400, 'stockade'], [1619, 'small_city']], // 巴达维亚（2026-11-25 全时段五阶段定稿）
    city_sanaa: [[-200, 'stockade'], [200, 'small_city']], // 萨那（2026-11-25 全时段五阶段定稿）
    city_turin: [[-28, 'small_city'], [1830, 'medium_city']], // 都灵（2026-11-25 全时段五阶段定稿）
    city_tigranocerta: [[-77, 'medium_city'], [-69, 'small_city'], [1260, 'stockade']], // 提格拉诺塞塔（2026-11-25 全时段五阶段定稿）
    // ---- 第三批 A：小城第 1–80 座全时段五阶段（2026-11-25 定稿） ----
    city_knossos: [[-550, 'small_city']], // 干地亚要塞（前550克诺索斯古典石墙，824起衔接5km赫拉克利翁/干地亚）
    city_susa: [[-550, 'small_city']], // 苏萨（阿契美尼德冬都3–8万未破10万，13世纪后25km迪兹富勒承续）
    city_ake: [[-550, 'small_city']], // 阿卡（2026-11-25 全时段五阶段定稿）
    city_tuile: [[-550, 'small_city'], [1291, 'stockade'], [1750, 'small_city']], // 推罗（2026-11-25 全时段五阶段定稿）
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
    city_hatusha: [[-550, 'stockade']], // 哈图沙（2026-11-25 全时段五阶段定稿）
    city_aswan: [[-550, 'small_city']], // 阿斯旺（2026-11-25 全时段五阶段定稿）
    city_jiasa: [[-550, 'small_city']], // 加沙（2026-11-25 全时段五阶段定稿）
    city_thebes: [[-550, 'small_city'], [-335, 'stockade'], [-316, 'small_city']], // 底比斯（2026-11-25 全时段五阶段定稿）
    city_melitene: [[-550, 'small_city']], // 马拉蒂亚（2026-11-25 全时段五阶段定稿）
    city_amida: [[-550, 'small_city']], // 阿米达（2026-11-25 全时段五阶段定稿）
    city_xanthos: [[-550, 'small_city'], [650, 'stockade']], // 克桑托斯（2026-11-25 全时段五阶段定稿）
    city_sifaerde: [[-550, 'small_city'], [1402, 'stockade']], // 斯法尔德（2026-11-25 全时段五阶段定稿）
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
    city_dingtao: [[-550, 'small_city']], // 定陶（2026-11-25 全时段五阶段定稿）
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
    city_aolinsuosi: [[-550, 'small_city'], [-348, 'stockade']], // 奥林索斯（2026-11-25 全时段五阶段定稿）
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
