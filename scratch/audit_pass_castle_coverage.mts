/**
 * 险要据点中心建筑（城堡）覆盖审计。
 *
 * 209 座险要分属 46 个文化区，逐区匹配 DE 城堡素材：
 *   ✅ 直接对应（同一文明就有这套城堡）
 *   🔶 近似替代（素材没有本文明，取同一文明圈/宗主/继承者，史实可接受）
 *   ❌ 无合适素材（需要另外画图或找图）
 * 映射依据写在 PLAN 表的注释里，改动前先读那一行的理由。
 */
import fs from 'fs';

type Plan = { asset: string | null; why: string; grade: '✅' | '🔶' | '❌' };

const PLAN: Record<string, Plan> = {
    // ── 中华本部 ──
    CENTRAL:      { asset: 'WEI_CASTLE_AGE3',       why: '中原＝曹魏（主人定：中原/川蜀/江南 = 魏/蜀/吴 三国配套）', grade: '✅' },
    SONG:         { asset: 'CHIN_CASTLE_AGE3',      why: '两宋，同属中华', grade: '✅' },
    BASHU:        { asset: 'SHU_CASTLE_AGE3',       why: '巴蜀＝蜀汉本土', grade: '✅' },
    JIANGNAN:     { asset: 'WU_CASTLE_AGE3',        why: '江南＝孙吴本土', grade: '✅' },
    LINGNAN:      { asset: 'LINGNAN_CASTLE_AGE3',   why: '岭南专属', grade: '✅' },
    DIANQIAN:     { asset: 'DIANQIAN_CASTLE_AGE3',  why: '滇黔专属', grade: '✅' },
    NANZHAO:      { asset: 'DIANQIAN_CASTLE_AGE3',  why: '南诏（乌蒙山/胜境关险要，爨归王/谢龙羽镇守）', grade: '✅' },
    DALI:         { asset: 'DIANQIAN_CASTLE_AGE3',  why: '大理专属', grade: '✅' },
    WESTERN:      { asset: 'WESTERN_CASTLE_AGE3',   why: '西域专属', grade: '✅' },
    NORTHEAST:    { asset: 'JURC_CASTLE_AGE3',      why: '东北＝女真/渤海', grade: '✅' },
    MANCHU:       { asset: 'JURC_CASTLE_AGE3',      why: '满洲即女真后裔', grade: '✅' },
    STEPPE:       { asset: 'MONG_CASTLE_AGE3',      why: '漠北草原＝蒙古', grade: '✅' },
    TURKS:        { asset: 'TURK_CASTLE_AGE3',      why: '突厥专属', grade: '✅' },
    TIBET:        { asset: 'TIBET_CASTLE_AGE3',     why: '吐蕃专属', grade: '✅' },
    KOREA:        { asset: 'KORE_CASTLE_AGE3',      why: '高丽专属', grade: '✅' },
    GORYEO:       { asset: 'KORE_CASTLE_AGE3',      why: '高丽', grade: '✅' },
    JOSEON:       { asset: 'KORE_CASTLE_AGE3',      why: '朝鲜王朝，承高丽', grade: '✅' },
    VIETNAMESE:   { asset: 'VIET_CASTLE_AGE3',      why: '越南专属', grade: '✅' },
    BURMESE:      { asset: 'BURM_CASTLE_AGE3',      why: '缅甸专属（三塔关，摩诃·悉都镇守）', grade: '✅' },
    KHMER:        { asset: 'SEAS_CASTLE_AGE3',      why: '高棉/占婆专属（美山关隘，制蓬峨镇守）', grade: '✅' },

    // ── 无本文明素材，取同圈替代 ──
    HEXI:         { asset: 'KHIT_CASTLE_AGE3',      why: '河西——主人定，沿用契丹/黑水城形制', grade: '✅' },

    // ── 欧洲 ──
    SLAVIC:       { asset: 'SLAV_CASTLE_AGE3',      why: '东斯拉夫', grade: '✅' },
    POLES:        { asset: 'POLE_CASTLE_AGE3',      why: '波兰专属', grade: '✅' },
    MAGYAR:       { asset: 'MAGY_CASTLE_AGE3',      why: '马扎尔专属', grade: '✅' },
    BULGARIANS:   { asset: 'BULG_CASTLE_AGE3',      why: '保加利亚专属', grade: '✅' },
    BYZANTINE:     { asset: 'BYZA_CASTLE_AGE3',      why: '拜占庭专属（诺索斯克里特海防要塞，福卡斯镇守）', grade: '✅' },
    BURGUNDIANS:   { asset: 'BURG_CASTLE_AGE3',      why: '勃艮第专属（蒙特罗要塞，无畏的约翰镇守）', grade: '✅' },
    GEORGIANS:    { asset: 'GEOR_CASTLE_AGE3',      why: '格鲁吉亚专属', grade: '✅' },
    GREEK:        { asset: 'GREEK_CASTLE_AGE3',     why: '希腊专属', grade: '✅' },
    LATIN:        { asset: 'MEDI_CASTLE_AGE3',      why: '地中海拉丁（休达/加莱/马耳他为中世纪据点，用地中海套而非古罗马）', grade: '✅' },
    CARTHAGE:     { asset: 'ROMA_CASTLE_AGE3',      why: '古典布匿/罗马（杰姆圆形竞技斗兽要塞城，蒂斯德鲁斯军团镇守）', grade: '✅' },
    BRITONS:      { asset: 'CELT_CASTLE_AGE3',      why: '不列颠凯尔特（哈瓦登/布伊尔斯为威尔士边境堡）', grade: '✅' },
    SCOTLAND:     { asset: 'CELT_CASTLE_AGE3',      why: '苏格兰＝凯尔特系', grade: '✅' },
    // 里加与柯尼斯堡都是条顿/宝剑骑士团的核心城市，DE 的条顿奇观就是骑士团那座砖砌堡垒本身，
    // 比通用中欧城堡贴得多。主人定：奇观可以当险要中心建筑，体量足以媲美城堡。
    TEUTONS:      { asset: 'EAST_WONDER_TEUTONS',   why: '条顿骑士团（里加/柯尼斯堡），用 DE 条顿奇观——骑士团砖砌堡垒', grade: '✅' },
    WALLACHIA:    { asset: 'POENARI_CASTLE',        why: '瓦拉几亚——波耶纳里城堡正是弗拉德三世的鹰巢堡，史实直配', grade: '✅' },
    ARAGON:       { asset: 'SPAN_CASTLE_AGE3',      why: '阿拉贡（拉莫塔堡在卡斯蒂利亚—阿拉贡界），取西班牙套', grade: '🔶' },

    // ── 西亚·北非 ──
    WEST_ASIA:    { asset: 'ORIE_CASTLE_AGE3',      why: '近东套', grade: '✅' },
    ORIE:         { asset: 'ORIE_CASTLE_AGE3',      why: '近东套', grade: '✅' },
    // 巴姆古城（Arg-e Bam）是萨珊—伊斯兰早期的土坯要塞，DE 波斯文明城堡（PERS）比
    // PERSIAN 风格集那件更贴形制，保持原值不动。
    PERSIAN:      { asset: 'PERS_CASTLE_AGE3',      why: '波斯专属（巴姆古城萨珊土坯要塞）', grade: '✅' },
    CENTRAL_ASIA: { asset: 'CEAS_CASTLE_AGE3',      why: '中亚套', grade: '✅' },
    ETHIOPIANS:   { asset: 'ETHI_CASTLE_AGE3',      why: '埃塞俄比亚专属（法西尔堡）', grade: '✅' },
    MAMLUKS:      { asset: 'ORIE_CASTLE_AGE3',      why: '马穆鲁克（阿音贾鲁特），无专属，取近东套', grade: '🔶' },
    CRUSADERS:    { asset: 'MEDI_CASTLE_AGE3',      why: '十字军（阿卡），无专属；十字军城堡是拉丁人所建，取地中海套', grade: '🔶' },
    // 打耳班（杰尔宾特）的「里海铁门」长城与要塞是**萨珊波斯**所建，用来挡北方游牧，
    // 可萨只是后来的占据者 —— 按建筑归属该用萨珊，不是草原套。
    ACHAEMENIDS:  { asset: 'PERSIAN_CASTLE_ACHAEMENIDS_AGE3', why: '古典波斯专属（达斯基利翁要塞，阿尔西提斯总督镇守）', grade: '✅' },
    KHAZARS:      { asset: 'PERS_CASTLE_AGE3',      why: '打耳班里海铁门要塞为萨珊波斯所建，可萨为后来占据者', grade: '✅' },

    // ── 南亚 ──
    INDIA:        { asset: 'HIND_CASTLE_AGE3',      why: '印度斯坦（阿托克/戈尔康达为德里—德干要塞）', grade: '✅' },
    GURJARAS:     { asset: 'GURJ_CASTLE_AGE3',      why: '瞿折罗专属（瓜廖尔堡）', grade: '✅' },
    BENGALIS:     { asset: 'BENG_CASTLE_AGE3',      why: '孟加拉专属（索玛普利要塞大寺，提婆波罗镇守）', grade: '✅' },

    // ── 美洲 ──
    ANDE:         { asset: 'INCA_CASTLE_AGE3',      why: '安第斯（马丘比丘）＝印加，ANDE 套本身无城堡', grade: '✅' },
    MAPUCHE:      { asset: 'MAPU_CASTLE_AGE3',      why: '马普切专属', grade: '✅' },
    TUPI:         { asset: 'TUPI_CASTLE_AGE3',      why: '图皮专属', grade: '✅' },
    MAYANS:       { asset: 'MAYA_CASTLE_AGE3',      why: '古典玛雅专属（乌斯马尔阶梯金字塔要塞，查克王镇守）', grade: '✅' },

    // ── 没有合适素材，需要补图 ──
    // 🔴 [主人口述] DE 的 ASIA（East Asian）建筑集，城堡这一件本身就是**日本天守阁**，
    //    不是中式城楼 —— 所以日本直接用它，中原反而必须错开走 CHIN。别照名字想当然。
    JAPAN:        { asset: 'ASIA_CASTLE_AGE3',      why: 'DE 东亚套的城堡就是日本天守阁本身（主人口述）', grade: '✅' },
    // 主人 2026-09-08 定：西夏、羌与河西同用契丹套（黑水城—贺兰山—河湟同属一带的夯土砖石军塞形制）。
    TANGUT:       { asset: 'KHIT_CASTLE_AGE3',      why: '西夏党项（鸡鹿塞/克夷门）——主人定，与河西同用契丹/黑水城形制', grade: '✅' },
    QIANG:        { asset: 'KHIT_CASTLE_AGE3',      why: '先零羌（允吾）——主人定，与河西同用契丹/黑水城形制', grade: '✅' },
    // 赫尔松涅斯是公元前 6 世纪多利亚人在克里米亚建的**希腊殖民城邦**（后归罗马/拜占庭），
    // 城防是希腊式而非斯基泰游牧式 —— 用希腊城堡是史实直配，不是替代。
    SCYTHIANS:    { asset: 'GREEK_CASTLE_AGE3',     why: '赫尔松涅斯本身是克里米亚的希腊殖民城邦，城防为希腊式', grade: '✅' },
};

const t = fs.readFileSync('src/data/cities_v2.ts', 'utf-8');
const passes = [...t.matchAll(/\{([^}]*type:\s*'pass'[^}]*)\}/g)].map((m) => m[1]);
const rows = passes.map((p) => ({
    name: (p.match(/name:\s*'([^']+)'/) || [])[1]!,
    region: (p.match(/region:\s*'([\w]+)'/) || [])[1]!,
}));
const byRegion: Record<string, string[]> = {};
for (const r of rows) (byRegion[r.region] = byRegion[r.region] || []).push(r.name);

// 存在性检查要扫**全部**目录：中心建筑不限于城堡，奇观/地标同样可用（主人 2026-09-08 定），
// 只过滤 *_CASTLE* 会把 EAST_WONDER_TEUTONS 这类误报成「素材不存在」。
const onDisk = new Set(fs.readdirSync('public/SUCAI_BUILDING', { withFileTypes: true })
    .filter((d) => d.isDirectory()).map((d) => d.name));

const missPlan = Object.keys(byRegion).filter((r) => !PLAN[r]);
if (missPlan.length) console.log('⚠ 未登记的文化区:', missPlan.join(' '), '\n');

const ok: string[] = [], sub: string[] = [], none: string[] = [];
let okN = 0, subN = 0, noneN = 0;
for (const [region, names] of Object.entries(byRegion).sort((a, b) => b[1].length - a[1].length)) {
    const p = PLAN[region];
    if (!p) continue;
    const line = `${region.padEnd(14)}${String(names.length).padStart(3)} 座  ${(p.asset || '—').padEnd(26)} ${p.why}`;
    if (p.grade === '✅') { ok.push(line); okN += names.length; }
    else if (p.grade === '🔶') { sub.push(line); subN += names.length; }
    else { none.push(`${region.padEnd(14)}${String(names.length).padStart(3)} 座  ${p.why}\n${' '.repeat(18)}据点：${names.join('、')}`); noneN += names.length; }
    if (p.asset && !onDisk.has(p.asset)) console.log(`❌ 素材不存在: ${p.asset} (${region})`);
}

console.log(`险要 ${rows.length} 座 / 文化区 ${Object.keys(byRegion).length} 个\n`);
console.log(`✅ 直接对应  ${ok.length} 个文化区 / ${okN} 座`);
ok.forEach((l) => console.log('   ' + l));
console.log(`\n🔶 近似替代  ${sub.length} 个文化区 / ${subN} 座`);
sub.forEach((l) => console.log('   ' + l));
console.log(`\n❌ 无合适素材  ${none.length} 个文化区 / ${noneN} 座　←── 需要补图`);
none.forEach((l) => console.log('   ' + l));
