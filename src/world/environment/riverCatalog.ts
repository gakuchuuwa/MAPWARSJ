/**
 * 内容层 · 河流水色与人工运河（键＝Natural Earth 河名 name_en / name）。
 *
 * 含沙量 0~1 只影响水色与沙洲多少，不参与海陆、通行判断。
 * 依据：黄河《汉书·沟洫志》「河水重浊，号为一石水而六斗泥」；泾水入渭，同篇「泾水一石，其泥数斗」；
 * 永定河（桑干、卢沟）旧称浑河、小黄河；台伯河，贺拉斯称 flavus（黄浊）；尼罗河、两河、印度河、阿姆河为冲积大河。
 */
export const RIVER_SILT: Readonly<Record<string, number>> = {
    Huang: 1, Yellow: 1, Wujia: 0.9, Wei: 0.65, Sanggan: 0.75, Yongding: 0.75, Liao: 0.55, Xiliao: 0.65, Hai: 0.4, Huai: 0.25,
    Yangtze: 0.3, Hongshui: 0.45,
    Tarim: 0.6, Yarkant: 0.5, 'Amu  Darya': 0.7, 'Syr  Darya': 0.45, Panj: 0.45, Helmand: 0.45,
    Indus: 0.55, Sutlej: 0.4, Chenab: 0.4, Jhelum: 0.35, Ganges: 0.4, Yamuna: 0.35, Brahmaputra: 0.4,
    Tigris: 0.45, Dicle: 0.35, Euphrates: 0.45, 'Al Furat': 0.45, Firat: 0.35, 'Shatt al Hillah': 0.45, 'Hindiyah Channel': 0.45, 'Gharraf Canal': 0.45, 'Shatt al Arab': 0.5,
    Nile: 0.35, 'Rosetta Branch': 0.35, 'Damietta Branch': 0.35, 'Blue Nile': 0.4, Abay: 0.4, Atbara: 0.45,
    Tiber: 0.45, Po: 0.25, Colorado: 0.55, Missouri: 0.45, Mississippi: 0.35, 'Rio Grande': 0.4,
};
export const DEFAULT_RIVER_SILT = 0.08;

/**
 * 人工运河的通水年代 [起, 止]；不在年代内就不画。
 * 伊斯梅利亚运河走的是「法老运河」故道：大流士一世凿通尼罗河与红海，托勒密、图拉真重浚，767 年阿拔斯朝封塞，1863 年重开。
 */
export const CANAL_YEARS: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
    'Suez Canal': [[1869, 9999]],
    'Ismailiya Canal': [[-500, 767], [1863, 9999]],
    'Caledonian Canal': [[1822, 9999]],
    'Panama Canal': [[1914, 9999]],
};
const CANAL_NAMES = Object.keys(CANAL_YEARS);

export function canalIndex(name: string): number { return CANAL_NAMES.indexOf(name) + 1; }

/** 该年通水的运河位集（null＝不搞年代限定，全部运河通水）；换年时位集没变就不必重画 */
export function openCanalBits(year: number | null): number {
    let bits = 0;
    CANAL_NAMES.forEach((name, i) => {
        if (year === null || CANAL_YEARS[name].some(([a, b]) => year >= a && year <= b)) bits |= 1 << (i + 1);
    });
    return bits;
}
