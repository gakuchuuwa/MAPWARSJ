/**
 * 据点分时代城级表（2026-11-25 CC任务单）：
 *   `cities_v2.ts` 的 `type` 仍代表该据点「最有名那个时代」的峰值城级；
 *   本表记录城级随历史年份演变的据点，供历史模式与剧本模式按年份动态套用（乱斗与编辑器不受影响）。
 *
 * 口径：每项为按 `fromYear` 升序排列的 `[fromYear, type]` 段列表，
 *   每段从 `fromYear`（含）起生效，直到下一段 `fromYear` 开始。
 *   数据待 GG 查完、CC 核定后陆续填入。
 */
import type { CityType } from '../types/core';

export const CITY_TYPE_BY_ERA: Record<string, Array<[fromYear: number, type: CityType]>> = {
    city_jiataji: [[-550, 'small_city'], [-400, 'medium_city'], [-194, 'big_city']], // 迦太基：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_naples: [[-550, 'small_city'], [-194, 'big_city']], // 那不勒斯：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_bali: [[-550, 'stockade'], [-194, 'big_city']], // 巴黎：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_luoma: [[-550, 'small_city'], [-350, 'medium_city'], [-194, 'big_city']], // 罗马：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_changan: [[-550, 'stockade'], [-350, 'medium_city'], [-194, 'big_city']], // 长安：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_chengdu: [[-550, 'stockade'], [-194, 'big_city']], // 成都：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_luoyang: [[-550, 'medium_city'], [-256, 'small_city'], [-194, 'big_city']], // 洛阳：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_anyang: [[-550, 'stockade'], [-194, 'big_city']], // 安阳：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_beijing: [[-550, 'stockade'], [-194, 'big_city']], // 北京：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_nanjing: [[-550, 'stockade'], [-333, 'small_city'], [-194, 'big_city']], // 金陵：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_hangzhou: [[-550, 'stockade'], [-194, 'big_city']], // 杭州：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_gusu: [[-550, 'stockade'], [-514, 'medium_city'], [-300, 'small_city'], [-194, 'big_city']], // 姑苏：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_panyu: [[-550, 'stockade'], [-214, 'medium_city'], [-194, 'big_city']], // 番禺：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_bianliang: [[-550, 'stockade'], [-194, 'big_city']], // 开封：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_junshitandingbao: [[-550, 'small_city'], [-194, 'big_city']], // 君士坦丁堡：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_antiejiya: [[-550, 'stockade'], [-307, 'small_city'], [-300, 'medium_city'], [-194, 'big_city']], // 安提俄基亚：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_yalishanda: [[-550, 'stockade'], [-331, 'medium_city'], [-194, 'big_city']], // 亚历山大：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_bageda: [[-550, 'stockade'], [-305, 'medium_city'], [-194, 'big_city']], // 巴格达：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_yisifahan: [[-550, 'stockade'], [-194, 'big_city']], // 伊斯法罕：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_palermo: [[-550, 'small_city'], [-194, 'medium_city']], // 巴勒莫：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_seville: [[-550, 'stockade'], [-194, 'medium_city']], // 塞维利亚：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_messina: [[-550, 'small_city'], [-194, 'medium_city']], // 梅西纳：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_aerjier: [[-550, 'stockade'], [-194, 'medium_city']], // 阿尔及尔：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_talanduo: [[-550, 'medium_city'], [-209, 'small_city'], [-194, 'medium_city']], // 塔兰托：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_granada: [[-550, 'small_city'], [-194, 'medium_city']], // 格拉纳达：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_genoa: [[-550, 'stockade'], [-194, 'medium_city']], // 热那亚：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_bordeaux: [[-550, 'stockade'], [-194, 'medium_city']], // 波尔多：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_masailiya: [[-550, 'small_city'], [-194, 'medium_city']], // 马西利亚：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_milan: [[-550, 'stockade'], [-194, 'medium_city']], // 米兰：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_syracuse: [[-550, 'small_city'], [-485, 'medium_city'], [-194, 'medium_city']], // 锡拉库萨：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_yadian: [[-550, 'small_city'], [-194, 'medium_city']], // 雅典：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_lisiben: [[-550, 'stockade'], [-194, 'medium_city']], // 里斯本：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_budapeisi: [[-550, 'stockade'], [-194, 'medium_city']], // 布达佩斯：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_datong: [[-550, 'stockade'], [-194, 'medium_city']], // 大同：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_taiyuan: [[-550, 'stockade'], [-194, 'medium_city']], // 晋阳：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_xiangyang: [[-550, 'stockade'], [-194, 'medium_city']], // 襄阳：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_shouxian: [[-550, 'stockade'], [-194, 'medium_city']], // 寿春：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_chongqing: [[-550, 'stockade'], [-194, 'medium_city']], // 重庆：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_handan: [[-550, 'stockade'], [-386, 'medium_city'], [-194, 'medium_city']], // 邯郸：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_zhending: [[-550, 'stockade'], [-194, 'medium_city']], // 真定：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_shangqiu: [[-550, 'medium_city'], [-194, 'medium_city']], // 商丘：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_licheng: [[-550, 'stockade'], [-194, 'medium_city']], // 历下：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_linzi: [[-550, 'medium_city'], [-194, 'medium_city']], // 临淄：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_fuzhou: [[-550, 'stockade'], [-194, 'medium_city']], // 冶城：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_yangzhou: [[-550, 'stockade'], [-194, 'medium_city']], // 广陵：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_nanyang: [[-550, 'stockade'], [-194, 'medium_city']], // 宛城：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_ying: [[-550, 'medium_city'], [-278, 'stockade'], [-194, 'medium_city']], // 江陵：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_changsha: [[-550, 'stockade'], [-194, 'medium_city']], // 长沙：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_huaiyin: [[-550, 'stockade'], [-194, 'medium_city']], // 淮安：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_lanshi: [[-550, 'stockade'], [-194, 'medium_city']], // 蓝氏城：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_urgench: [[-550, 'stockade'], [-194, 'medium_city']], // 玉龙杰赤：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_merv: [[-550, 'stockade'], [-194, 'medium_city']], // 木鹿：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_shenyang: [[-550, 'stockade'], [-194, 'medium_city']], // 沈阳：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_bukhara: [[-550, 'stockade'], [-194, 'medium_city']], // 布哈拉：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_tashkent: [[-550, 'stockade'], [-194, 'medium_city']], // 柘折城：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_samaerhan: [[-550, 'stockade'], [-194, 'medium_city']], // 撒马尔罕：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_daming: [[-550, 'stockade'], [-194, 'medium_city']], // 大名：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_tuodongcheng: [[-550, 'stockade'], [-194, 'medium_city']], // 滇池：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_kuaiji: [[-550, 'stockade'], [-194, 'medium_city']], // 会稽：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_hongzhou: [[-550, 'stockade'], [-194, 'medium_city']], // 豫章：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_jiaseni: [[-550, 'stockade'], [-194, 'medium_city']], // 哥疾宁：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_baishawa: [[-550, 'stockade'], [-194, 'medium_city']], // 白沙瓦：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_helate_city: [[-550, 'stockade'], [-194, 'medium_city']], // 赫拉特：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_leiyi: [[-550, 'stockade'], [-194, 'medium_city']], // 雷伊：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_dibilisi: [[-550, 'stockade'], [-194, 'medium_city']], // 第比利斯：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_corinth: [[-550, 'small_city'], [-194, 'medium_city']], // 科林斯：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_damasikusi: [[-550, 'stockade'], [-194, 'medium_city']], // 大马士革：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_yelusaleng: [[-550, 'small_city'], [-194, 'medium_city']], // 耶路撒冷：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_mengfeisi: [[-550, 'medium_city'], [-194, 'medium_city']], // 孟菲斯：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_wasaite: [[-550, 'stockade'], [-194, 'medium_city']], // 瓦塞特：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_babilun: [[-550, 'medium_city'], [-300, 'stockade'], [-194, 'medium_city']], // 巴比伦：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_awalisi: [[-550, 'stockade'], [-194, 'medium_city']], // 阿瓦里斯：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_niniwei: [[-550, 'stockade'], [-194, 'medium_city']], // 尼尼微：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_hamadan: [[-550, 'stockade'], [-194, 'medium_city']], // 哈马丹：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_wuluke: [[-550, 'stockade'], [-312, 'small_city'], [-194, 'medium_city']], // 乌鲁克：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_alepo: [[-550, 'stockade'], [-194, 'medium_city']], // 阿勒颇：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_yifusuo: [[-550, 'stockade'], [-294, 'small_city'], [-194, 'medium_city']], // 以弗所：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_buersa: [[-550, 'stockade'], [-194, 'medium_city']], // 布尔萨：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_qunvcheng: [[-550, 'stockade'], [-194, 'medium_city']], // 曲女城：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_walanaxi: [[-550, 'stockade'], [-194, 'medium_city']], // 瓦拉纳西：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_huashicheng: [[-550, 'stockade'], [-321, 'big_city'], [-194, 'medium_city']], // 华氏城：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_boertu: [[-550, 'stockade'], [-194, 'medium_city']], // 波尔图：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_tanjiawuer: [[-550, 'stockade'], [-194, 'medium_city']], // 坦贾武尔：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_madula: [[-550, 'stockade'], [-194, 'medium_city']], // 马杜赖：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_anulade: [[-550, 'stockade'], [-194, 'medium_city']], // 阿努拉德：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
    city_sanaa: [[-550, 'stockade'], [-194, 'medium_city']], // 萨那：GG 2026-11-25 查第一幕年间城级，CC 核定；前194 起回到峰值城级，待第二幕起补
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
