/**
 * 乱斗占据年数的补充表，历年归属表（CHRONICLE_CITY_OWNERSHIP）管不到的两种记在这里：
 *   · 前 550 年以前；
 *   · 名义上还归朝廷，实际由这家控制的年段。
 * 格式：据点 → [势力, 起年, 止年, 出处]。公元前为负数；同一家的年段不与归属表重复。
 * 只用于乱斗开局的占比，不改据点的史实归属。
 */
export const MELEE_EXTRA_YEARS: Readonly<Record<string, ReadonlyArray<readonly [factionId: string, from: number, to: number, source: string]>>> = {
    city_changan: [['zhou', -1046, -771, '《史记·周本纪》文王都丰、武王都镐，前771年犬戎杀幽王']],
    city_luoyang: [['zhou', -770, -550, '《史记·周本纪》平王东迁雒邑']],
    city_mengfeisi: [['kushi', -712, -671, '前712年前后库施再取下埃及，前671年亚述以撒哈顿破孟菲斯；皮耶前728年取城后即南归'], ['kushi', -669, -667, '塔哈尔卡复据，前667年亚述巴尼拔再取']],
    city_anyang: [['chengdu_ying', 301, 304, '《晋书·成都王颖传》镇邺，304年王浚破邺']],
    city_ying: [['huanchu', 399, 403, '《晋书·安帝纪》隆安三年十二月桓玄袭江陵，殷仲堪、杨佺期遇害']],
};
