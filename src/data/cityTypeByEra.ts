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
    city_sheweicheng: [[-550, 'small_city'], [400, 'stockade']], // 舍卫城（2026-11-25 全时段五阶段定稿）
    city_skiathos: [[-550, 'small_city']], // 斯基亚索斯（2026-11-25 全时段五阶段定稿）
    city_suez: [[-550, 'small_city']], // 苏伊士（尼科二世运河红海端要港克里斯马至奥斯曼港）
    city_wuzhong: [[-550, 'small_city']], // 无终（2026-11-25 全时段五阶段定稿）
    city_zakynthos: [[-550, 'small_city']], // 扎金索斯（2026-11-25 全时段五阶段定稿）
    city_zilakata: [[-550, 'small_city']], // 兹拉卡塔（2026-11-25 全时段五阶段定稿）
    city_mailuoe: [[-550, 'small_city'], [350, 'stockade']], // 麦罗埃（2026-11-25 全时段五阶段定稿）
    city_apollonia_illyria: [[-550, 'small_city'], [350, 'stockade']], // 阿波罗尼亚（2026-11-25 全时段五阶段定稿）
    city_pengcheng: [[-550, 'small_city']], // 彭城（2026-11-25 全时段五阶段定稿）
    city_wangshecheng: [[-550, 'small_city'], [400, 'stockade']], // 王舍城（2026-11-25 全时段五阶段定稿）
    city_banjiaxi: [[-550, 'small_city']], // 班加西（2026-11-25 全时段五阶段定稿）
    city_kaunos: [[-550, 'small_city'], [1450, 'stockade']], // 考诺斯（2026-11-25 全时段五阶段定稿）
    city_marathus: [[-550, 'small_city']], // 马拉托斯（2026-11-25 全时段五阶段定稿）
    city_changzhou: [[-547, 'small_city']], // 延陵（2026-11-25 全时段五阶段定稿）
    city_anfeibolisi: [[-546, 'stockade'], [-437, 'small_city'], [750, 'stockade']], // 安菲波利斯（前546九路聚落，前437雅典殖民筑石墙，750废弃）
    city_julushicheng: [[-530, 'small_city']], // 居鲁士城（2026-11-25 全时段五阶段定稿）
    city_chenjun: [[-528, 'small_city']], // 新蔡（2026-11-25 全时段五阶段定稿）
    city_nisa: [[-520, 'small_city'], [1220, 'stockade']], // 尼萨（2026-11-25 全时段五阶段定稿）
    city_seuthopolis: [[-513, 'stockade'], [-320, 'small_city'], [-250, 'stockade']], // 塞乌托波利（2026-11-25 全时段五阶段定稿）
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
    city_dion: [[-420, 'small_city'], [450, 'stockade']], // 迪翁（2026-11-25 全时段五阶段定稿）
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
    city_thaton: [[-400, 'small_city'], [1057, 'stockade']], // 直通：前400—1056小城：下缅甸孟族都城砖石城垣海港；1057城寨：蒲甘破城强迁民众后衰为小聚落。
    city_tikal: [[-400, 'stockade'], [100, 'small_city'], [950, 'stockade']], // 蒂卡尔：前400城寨（前古典聚落）；100小城（玛雅古典期石构城邦，700年全境峰值6–9万）；950城寨（旱灾崩溃废弃）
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
    city_peitra: [[-300, 'small_city'], [700, 'stockade']], // 佩特拉：前300—699小城：纳巴泰玫瑰岩都城2–3万；700城寨：商道改移彻底废弃。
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
