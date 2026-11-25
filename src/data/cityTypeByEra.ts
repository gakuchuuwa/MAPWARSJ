/**
 * 据点分时代城级表（2026-11-25 全时段五阶段定稿）：
 *   `cities_v2.ts` 的 `type` 仍代表该据点在乱斗/编辑器的峰值城级；
 *   本表记录城级随历史年份（前 550—1870）的兴衰演变，供历史模式与剧本模式按年份动态套用。
 *
 * 口径：每项为按 `fromYear` 升序排列的 `[fromYear, type]` 段列表（建城前不显示由 `CITY_FOUNDED_YEAR` 控制）。
 *   门槛：≥50 万大城 / ≥10 万中城 / ≥1 万或石砖墙小城 / 其余城寨；险要只分显隐不入本表。
 *   - 第一批 33 座大城：2026-11-25 GG 全时段交付、BB 机检通过、复核落库。
 *   - 中城 146 座：待第二批 A/B/C 核定后逐批替换下方暂存段。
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
    // ---- 暂存中城（待第二批 A/B/C 全时段五阶段替换） ----
    city_huaiyin: [[-550, 'stockade']], // 淮安：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_lanshi: [[-550, 'stockade']], // 蓝氏城：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_urgench: [[-550, 'stockade']], // 玉龙杰赤：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_merv: [[-550, 'stockade']], // 木鹿：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_shenyang: [[-550, 'stockade']], // 沈阳：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_bukhara: [[-550, 'stockade']], // 布哈拉：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_tashkent: [[-550, 'stockade']], // 柘折城：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_samaerhan: [[-550, 'stockade']], // 撒马尔罕：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_daming: [[-550, 'stockade']], // 大名：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_tuodongcheng: [[-550, 'stockade']], // 滇池：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_kuaiji: [[-550, 'stockade']], // 会稽：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_hongzhou: [[-550, 'stockade']], // 豫章：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_jiaseni: [[-550, 'stockade']], // 哥疾宁：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_baishawa: [[-550, 'stockade']], // 白沙瓦：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_helate_city: [[-550, 'stockade']], // 赫拉特：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_leiyi: [[-550, 'stockade']], // 雷伊：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_dibilisi: [[-550, 'stockade']], // 第比利斯：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_corinth: [[-550, 'small_city']], // 科林斯：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_damasikusi: [[-550, 'stockade']], // 大马士革：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_yelusaleng: [[-550, 'small_city']], // 耶路撒冷：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_mengfeisi: [[-550, 'medium_city']], // 孟菲斯：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_wasaite: [[-550, 'stockade']], // 瓦塞特：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_babilun: [[-550, 'medium_city'], [-300, 'stockade']], // 巴比伦：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_awalisi: [[-550, 'stockade']], // 阿瓦里斯：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_niniwei: [[-550, 'stockade']], // 尼尼微：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_hamadan: [[-550, 'stockade']], // 哈马丹：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_wuluke: [[-550, 'stockade'], [-312, 'small_city']], // 乌鲁克：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_alepo: [[-550, 'stockade']], // 阿勒颇：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_yifusuo: [[-550, 'stockade'], [-294, 'small_city']], // 以弗所：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_buersa: [[-550, 'stockade']], // 布尔萨：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_qunvcheng: [[-550, 'stockade']], // 曲女城：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_walanaxi: [[-550, 'stockade']], // 瓦拉纳西：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_huashicheng: [[-550, 'stockade'], [-321, 'big_city']], // 华氏城：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_boertu: [[-550, 'stockade']], // 波尔图：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_tanjiawuer: [[-550, 'stockade']], // 坦贾武尔：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_madula: [[-550, 'stockade']], // 马杜赖：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_anulade: [[-550, 'stockade']], // 阿努拉德：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
    city_sanaa: [[-550, 'stockade']], // 萨那：GG 2026-11-25 查第一幕年间城级，CC 核定；已撤前194回峰值占位，暂沿用前段待全时段补齐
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
