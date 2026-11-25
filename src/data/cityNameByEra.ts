/**
 * 据点分年代改名白名单（2026-11-25 第一批定稿，共 70 座）：
 *   - 仅在历史模式与剧本模式按当年年份生效；乱斗模式与编辑器一律维持固定显示名（`cityDisplayNames.ts` / `cities_v2.ts`）。
 *   - 未入本表的据点一律保持单一固定显示名，不按年代换名。
 *   - 每项为按 `fromYear` 严格递增排列的 `[fromYear, name]` 段列表（负数表示公元前）。
 */
export const CITY_NAME_BY_ERA: Record<string, Array<[fromYear: number, name: string]>> = {
    // ── 大城（16 座）──
    city_junshitandingbao: [[-550, '拜占庭'], [330, '君士坦丁堡']],
    city_antiejiya: [[-550, '阿拉拉赫'], [-300, '安条克']],
    city_yalishanda: [[-550, '拉科提斯'], [-331, '亚历山大城']],
    city_bageda: [[-550, '俄庇斯'], [-305, '塞琉西亚'], [-141, '泰西封'], [762, '巴格达']],
    city_jiataji: [[-550, '迦太基'], [698, '突尼斯']],
    city_beijing: [[-550, '蓟'], [581, '幽州'], [1272, '大都'], [1403, '北京']],
    city_nanjing: [[-473, '金陵'], [229, '建康'], [1356, '应天'], [1421, '南京']],
    city_bianliang: [[-364, '大梁'], [907, '汴梁'], [1368, '开封']],
    city_changan: [[-550, '咸阳'], [-202, '长安'], [1369, '西安']],
    city_hangzhou: [[-221, '钱塘'], [589, '杭州'], [1129, '临安'], [1276, '杭州']],
    city_gusu: [[-550, '姑苏'], [589, '苏州']],
    city_panyu: [[-218, '番禺'], [226, '广州']],
    city_anyang: [[-550, '邺城'], [580, '安阳']],
    city_osaka: [[645, '难波'], [1496, '大阪']],
    city_ahmedabad: [[1074, '卡尔纳瓦蒂'], [1411, '艾哈迈达巴德']],
    city_newamsterdam: [[1626, '新阿姆斯特丹'], [1664, '纽约']],

    // ── 中城（35 座）──
    city_budapeisi: [[-35, '阿奎因库姆'], [450, '布达']],
    city_datong: [[-295, '平城'], [640, '云州'], [1044, '大同']],
    city_taiyuan: [[-497, '晋阳'], [979, '太原']],
    city_chongqing: [[-550, '江州'], [581, '渝州'], [1189, '重庆']],
    city_licheng: [[-550, '历下'], [311, '济南']],
    city_fuzhou: [[-202, '冶城'], [725, '福州']],
    city_yangzhou: [[-486, '广陵'], [589, '扬州']],
    city_ying: [[-550, '郢都'], [-278, '江陵'], [1368, '荆州']],
    city_lanzhou: [[-81, '金城'], [581, '兰州']],
    city_dali_city: [[764, '羊苴咩'], [937, '大理']],
    city_hanseong: [[-18, '慰礼城'], [553, '汉阳'], [1394, '汉城']],
    city_jincheng_silla: [[-57, '徐罗伐'], [935, '庆州']],
    city_luoxie: [[633, '逻些'], [1642, '拉萨']],
    city_lanshi: [[-550, '巴克特拉'], [652, '巴尔赫']],
    city_qingyuan_zj: [[821, '明州'], [1381, '宁波']],
    city_shenyang: [[-300, '候城'], [921, '沈州'], [1296, '沈阳'], [1634, '盛京']],
    city_tashkent: [[-500, '柘折城'], [1000, '塔什干']],
    city_shenglong: [[866, '大罗城'], [1010, '昇龙']],
    city_xingqingfu2: [[678, '怀远'], [1038, '兴庆府'], [1288, '宁夏']],
    city_wuchang: [[223, '夏口'], [589, '鄂州'], [1281, '武昌']],
    city_tuodongcheng: [[-330, '滇池'], [765, '拓东'], [1276, '昆明']],
    city_kuaiji: [[-510, '会稽'], [605, '越州'], [1131, '绍兴']],
    city_hongzhou: [[-201, '豫章'], [589, '洪州'], [959, '南昌']],
    city_leiyi: [[-550, '雷伊'], [1786, '德黑兰']],
    city_dibilisi: [[-325, '姆茨赫塔'], [458, '第比利斯']],
    city_wasaite: [[-550, '瓦塞特'], [641, '卢克索']],
    city_babilun: [[-550, '巴比伦'], [1101, '希拉']],
    city_niniwei: [[-550, '尼尼微'], [641, '摩苏尔']],
    city_hamadan: [[-550, '埃克巴坦那'], [642, '哈马丹']],
    city_huashicheng: [[-490, '华氏城'], [1541, '巴特那']],
    city_tenochtitlan: [[1325, '特诺奇提特兰'], [1521, '墨西哥城']],
    city_guanabara: [[1475, '瓜纳巴拉'], [1565, '里约热内卢']],
    city_tunwuli: [[1557, '吞武里'], [1782, '曼谷']],
    city_batavia: [[400, '巽他格拉巴'], [1527, '查雅加达'], [1619, '巴达维亚']],
    city_aidiernei: [[125, '阿德里安堡'], [1365, '埃迪尔内']],

    // ── 重点跨址承续与强穿帮小城 / 险要（19 座）──
    city_jiuquan: [[-121, '酒泉'], [602, '肃州'], [1372, '嘉峪关']],
    city_salonica: [[-550, '佩拉'], [-315, '塞萨洛尼基']],
    city_golconda: [[1300, '戈尔康达'], [1591, '海得拉巴']],
    city_atsuta: [[1200, '宫宿'], [1610, '名古屋']],
    city_ava: [[1365, '因瓦'], [1857, '曼德勒']],
    city_danmaxi: [[1300, '淡马锡'], [1819, '新加坡']],
    city_tainan: [[1662, '承天'], [1684, '台湾府']],
    city_giadinh: [[1623, '嘉定'], [1859, '西贡']],
    city_alimalig_xj: [[1200, '阿力麻里'], [1762, '惠远城']],
    city_hatusha: [[-550, '哈图沙'], [1750, '约兹加特']],
    city_bosibolisi: [[-550, '帕萨尔加德'], [-518, '波斯波利斯'], [-330, '伊什塔赫尔']],
    city_knossos: [[-550, '克诺索斯'], [824, '干地亚']],
    city_gaochangcheng: [[-48, '高昌'], [1400, '吐鲁番']],
    city_yidier: [[750, '伊蒂尔'], [1300, '阿斯特拉罕']],
    city_taizaifu: [[701, '太宰府'], [1185, '博多'], [1601, '福冈']],
    city_ningan: [[755, '龙泉府'], [1666, '宁古塔']],
    city_hormuz: [[1000, '霍尔木兹'], [1622, '阿巴斯港']],
    city_suiye: [[629, '碎叶'], [940, '八剌沙衮']],
    city_salona: [[-100, '萨洛纳'], [614, '斯普利特']],
};

/**
 * 查询某座据点在指定年份的分年代显示名。
 * - 表里没有该据点，或 `year` 早于最早一段的 `fromYear`：返回 `null`（回落固定显示名）。
 */
export function cityNameInYear(cityId: string, year: number): string | null {
    const entries = CITY_NAME_BY_ERA[cityId];
    if (!entries || !entries.length) return null;
    let matched: string | null = null;
    for (let i = 0; i < entries.length; i++) {
        const [fromYear, name] = entries[i];
        if (year >= fromYear) matched = name;
        else break;
    }
    return matched;
}
