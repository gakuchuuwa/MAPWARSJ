/**
 * 据点固定显示名 —— 默认「一处一名」（这地方最知名的名字）。
 *
 * 🔴 [2026-11-25 现行口径]
 *   · 乱斗模式与编辑器：一律使用本表 / `cities_v2.ts` 的单一最知名显示名；
 *   · 历史模式与剧本模式：仅对命中 `src/data/cityNameByEra.ts` 白名单的重点据点按当年年份分段改名，
 *     未入白名单的据点仍沿用本表单一显示名。
 *   · 建城显隐判据仍在 `src/data/cityFoundedYears.ts` + `src/events/cityInYear.ts`。
 *
 * 这张表负责：**库里原名不是该地最知名通行名的城，覆盖成最知名通行名**。
 *   · 库里名字本来就是最知名的（北京、喀布尔、撒马尔罕、君士坦丁堡…）→ **不列**，一个字不动；
 *   · 只改**显示名**，`id` 一律不动（寻路、归属、战斗、存档一概按 id）；
 *   · 每个名字必须有史料出处（维基为基准 + 当地语种为辅），查不到的不列。
 */
export interface CityDisplayName {
    /** 据点 id（不动） */
    cityId: string;
    /** 库里原名（用于核对、以及「玩家改过名就不碰」的判据） */
    dbName: string;
    /** 地图上唯一的显示名（这地方最知名的名字） */
    displayName: string;
    /** 史料出处 */
    source: string;
}

export const CITY_DISPLAY_NAMES: readonly CityDisplayName[] = [
    {
        cityId: 'city_sifaerde',
        dbName: '斯法尔德',
        displayName: '萨迪斯',
        source: '英文维基百科 Sardis：吕底亚王都、阿契美尼德吕底亚行省首府，吕底亚语作 Sfard、今土耳其 Sart。'
            + '库里名「斯法尔德」正是吕底亚语旧形 Sfard 的音译 —— 现代中文读者认不出；'
            + '现代中文通作「萨迪斯」（大都会艺术博物馆中文页作「萨迪斯的阿尔忒弥斯神庙」，'
            + '[链接](https://www.metmuseum.org/zh/audio-guide/1085)）→ 取「萨迪斯」为唯一显示名（id 不动）。',
    },
    {
        cityId: 'city_yalishanda',
        dbName: '亚历山大',
        displayName: '亚历山大城',
        source: '🔴 主人 2026-09-25 令「埃及那座据点就叫亚历山大城」，并定「文案里也不许简写成亚历山大」。'
            + '英文维基百科 Alexandria：公元前331 年亚历山大大帝在尼罗河口择地建城，以其名命名（阿里安《远征记》III.1–2）。'
            + '库里名「亚历山大」与主角人名同形、图上一眼分不清 → 取「亚历山大城」为唯一显示名（id 不动）。',
    },
    {
        cityId: 'city_huzhan',
        dbName: '忽毡',
        displayName: '苦盏',
        source: '🔴 [2026-10-03 主人令「请修复」] 这地方＝亚历山大公元前329 年所筑的绝域亚历山大城（Alexandria Eschate，'
            + '阿里安《远征记》IV.4），今塔吉克斯坦苦盏。库里名「忽毡」是汉文旧译（蒙元时期史料所用，'
            + '与 1220 年蒙古攻忽毡之战、守将帖木儿灭里同源）—— 现代中文读者认不出；'
            + '现代中文通作「苦盏」（中文维基百科条目名即《苦盏》 https://zh.wikipedia.org/wiki/苦盏 ，'
            + '百度百科「胡占德」条目亦由「苦盏」跳转）→ 取「苦盏」为唯一显示名（与上一条 斯法尔德→萨迪斯 同一先例；id 不动）。',
    },
    // ── 🔴 [2026-11-12 GG第1批大城中城核定] 9座生僻库名覆盖为最知名通行名 ──
    {
        cityId: 'city_lanshi',
        dbName: '蓝氏城',
        displayName: '巴尔赫',
        source: '蓝氏城为汉代译名，现代与通史最知名通行名为「巴尔赫」，古典播报念「巴克特拉」（Wikipedia: Balkh）。',
    },
    {
        cityId: 'city_jiaseni',
        dbName: '哥疾宁',
        displayName: '加兹尼',
        source: '哥疾宁仅见于《元史》，中文世界史最知名通行名为「加兹尼」（Wikipedia: Ghazni）。',
    },
    {
        cityId: 'city_antiejiya',
        dbName: '安提俄基亚',
        displayName: '安条克',
        source: '中文世界史及正卷最知名通行名为「安条克」（Wikipedia: Antioch）。',
    },
    {
        cityId: 'city_wasaite',
        dbName: '瓦塞特',
        displayName: '底比斯',
        source: '瓦塞特为古埃及语本音转写，上埃及古都最知名通行名为「底比斯」或「卢克索」（Wikipedia: Thebes, Egypt）。',
    },
    {
        cityId: 'city_dali_city',
        dbName: '羊苴咩',
        displayName: '大理',
        source: '羊苴咩为南诏专名，最知名通行名为「大理」（Wikipedia: Dali City）。',
    },
    {
        cityId: 'city_luoxie',
        dbName: '逻些',
        displayName: '拉萨',
        source: '逻些为唐代音译，最知名通行名为「拉萨」（中文维基《拉萨市》）。',
    },
    {
        cityId: 'city_anulade',
        dbName: '阿努拉德',
        displayName: '阿努拉德普勒',
        source: '原名尾字截断，斯里兰卡古都最知名通行全称为「阿努拉德普勒」（Wikipedia: Anuradhapura）。',
    },
    {
        cityId: 'city_edo',
        dbName: '江户城',
        displayName: '江户',
        source: '去掉尾字「城」，与京都、大阪、镰仓体例统一（Wikipedia: Edo）。',
    },
    {
        cityId: 'city_jincheng_silla',
        dbName: '金城',
        displayName: '庆州',
        source: '避免与中国甘肃兰州古名金城混淆，新罗千年王都最知名通行名为「庆州」（Wikipedia: Gyeongju）。',
    },
];
