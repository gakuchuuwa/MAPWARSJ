/**
 * 扫描 public/SUCAI_BUILDING，生成建筑鉴赏用的清单 JSON。
 * 供 public/_citytest.html 的「建筑鉴赏」视图读取（静态页不走打包，只能读 JSON）。
 *
 * 依据 AoE2DE 本体物理文件实测（2026-09-10）：
 * 1. DE 官方建筑风格集严格等于 16 套（拥有完整的 Age2/Age3 城乡军事建筑体系，每套 165~199 文件）；
 * 2. 单时代跨区共用外观 2 套（DARK 黑暗时代 59 件、ARCHAIC 古典时代 50 件）；
 * 3. 本项目自建聚落风格 1 套（YURT 草原毡帐民居 12 件）；
 * 4. 文明专属独立城堡严格为 64 座（去重 PURU 强化态与 THRACIAN 单复数）；
 * 5. 文明专属奇观严格为 61 座（含罗马专属奇观斗兽场 SCEN_COLOSSEUM）；
 * 6. 权威阐明罗马无独立常规建筑集、普鲁强化态同一座、巴比伦与埃及无独立模型等特殊问题。
 */
import fs from 'fs';
import path from 'path';

const ROOT = 'public/SUCAI_BUILDING';
const OUT = 'public/data/de_buildings_catalog.json';

/** DE 官方成套建筑风格集（严格 16 套，每套 165~199 个文件，含完整的 Age2/Age3 建筑） */
export const DE_16_STYLES = {
    // 🔴 [2026-09-16 主人定] ASIA 的中文名原来写的是「华夏东亚」，主人改成 **「东亚」**：
    //    与同一张表里的「东南亚 / 安第斯 / 非洲」同一种写法（纯范围名），
    //    因为它下辖 **9 个**二级文明（中国、日本、朝鲜、蜀、吴、魏、女真、契丹、蒙古），
    //    叫「华夏」/「中国华夏」会把这 8 个非华夏分支盖住。
    //    同步改动：docs/02-design/four-eras-civilizations.md（§三 与 §三之二）、AGENTS.md 16 母体表。
    ASIA: '东亚',
    WEST: '西欧法兰克',
    EAST: '拜占庭东欧',
    SLAV: '东欧斯拉夫',
    MEDI: '罗马地中海',
    ORIE: '中东近东·阿拉伯',
    CEAS: '游牧草原·中亚',
    INDI: '印度次大陆',
    PURU: '普鲁·南亚古典',
    SEAS: '东南亚',
    MESO: '美洲玛雅',
    ANDE: '安第斯',
    AFRI: '非洲',
    PERSIAN: '波斯萨珊',
    GREEK: '希腊古典',
    THRACIAN: '色雷斯古典',
};

/** 单时代跨区共用外观（2 套，非地区完整风格，为初始时代共用） */
export const SHARED_ERA_SETS = {
    DARK: '黑暗时代 (全文明共用)',
    ARCHAIC: '古典时代 (罗马归来共用)',
};

/** 本项目自建风格集（DE 原生没有成套素材，由本项目拼装） */
export const CUSTOM_SETS = {
    YURT: '草原毡帐 (本项目自建民居)',
    // 🔴 [2026-09-12 主人「据点写第一页，建筑写鉴赏里」]
    //    战场据点样式（`BATTLEFIELD_*`）**不进本建筑图鉴**，故不再登记为自建风格集；
    //    它由 `_citytest.html` 第一页「据点形态评估」第 6 张卡 _live 渲染，
    //    美术仍由 `scratch/compose_battlefield_style.py` 用既有军事遗存拼装。
};

/** 64 座文明专属独立城堡 Base 名单 */
export const CASTLE_64_BASES = new Set([
    'AFRI_CASTLE_AGE3', 'ARME_CASTLE_AGE3', 'ASIA_CASTLE_AGE3', 'ATHENIANS_CASTLE_AGE3',
    'BENG_CASTLE_AGE3', 'BERB_CASTLE_AGE3', 'BOHE_CASTLE_AGE3', 'BULG_CASTLE_AGE3',
    'BURG_CASTLE_AGE3', 'BURM_CASTLE_AGE3', 'BYZA_CASTLE_AGE3', 'CEAS_CASTLE_AGE3',
    'CELT_CASTLE_AGE3', 'CHIN_CASTLE_AGE3', 'CUMA_CASTLE_AGE3', 'DIANQIAN_CASTLE_AGE3',
    'EAST_CASTLE_AGE3', 'ETHI_CASTLE_AGE3', 'FRAN_CASTLE_AGE3', 'GEOR_CASTLE_AGE3',
    'GOTH_CASTLE_AGE3', 'GREEK_CASTLE_AGE3', 'GURJ_CASTLE_AGE3', 'HIND_CASTLE_AGE3',
    'HUNS_CASTLE_AGE3', 'INCA_CASTLE_AGE3', 'INDI_CASTLE_AGE3', 'JURC_CASTLE_AGE3',
    'KHIT_CASTLE_AGE3', 'KORE_CASTLE_AGE3', 'LINGNAN_CASTLE_AGE3', 'LITH_CASTLE_AGE3',
    'MACEDONIAN_CASTLE_AGE3', 'MAGY_CASTLE_AGE3', 'MALA_CASTLE_AGE3', 'MAPU_CASTLE_AGE3',
    'MAYA_CASTLE_AGE3', 'MEDI_CASTLE_AGE3', 'MESO_CASTLE_AGE3', 'MONG_CASTLE_AGE3',
    'MUIS_CASTLE_AGE3', 'ORIE_CASTLE_AGE3', 'PERSIAN_CASTLE_AGE3', 'PERS_CASTLE_AGE3',
    'POLE_CASTLE_AGE3', 'PORT_CASTLE_AGE3', 'PURU_CASTLE_AGE3', 'ROMA_CASTLE_AGE3',
    'SEAS_CASTLE_AGE3', 'SHU_CASTLE_AGE3', 'SICI_CASTLE_AGE3', 'SLAV_CASTLE_AGE3',
    'SPAN_CASTLE_AGE3', 'SPARTANS_CASTLE_AGE3', 'THRACIAN_CASTLE_AGE3', 'TIBET_CASTLE_AGE3',
    'TUPI_CASTLE_AGE3', 'TURK_CASTLE_AGE3', 'VIET_CASTLE_AGE3', 'VIKI_CASTLE_AGE3',
    'WEI_CASTLE_AGE3', 'WESTERN_CASTLE_AGE3', 'WEST_CASTLE_AGE3', 'WU_CASTLE_AGE3',
]);

/** 61 座文明专属奇观 Base 名单（60 个 WONDER 目录 + 1 个罗马奇观斗兽场 SCEN_COLOSSEUM） */
export const WONDER_61_BASES = new Set([
    'AFRI_WONDER_ETHIOPIANS', 'AFRI_WONDER_MALIANS', 'ANDE_WONDER_MAPUCHE', 'ANDE_WONDER_MUISCA',
    'ANDE_WONDER_TUPI', 'ASIA_WONDER_CHINESE', 'ASIA_WONDER_JAPANESE', 'ASIA_WONDER_JURCHENS',
    'ASIA_WONDER_KHITANS', 'ASIA_WONDER_KOREANS', 'ASIA_WONDER_MONGOLS', 'ASIA_WONDER_SHU',
    'ASIA_WONDER_VIETNAMESE', 'ASIA_WONDER_WEI', 'ASIA_WONDER_WU', 'CEAS_WONDER_CUMANS',
    'CEAS_WONDER_TATARS', 'EAST_WONDER_GOTHS', 'EAST_WONDER_HUNS', 'EAST_WONDER_TEUTONS',
    'EAST_WONDER_VIKINGS', 'GREEK_WONDER_ATHENIANS', 'GREEK_WONDER_MACEDONIANS', 'GREEK_WONDER_SPARTANS',
    'INDI_WONDER_BENGALIS', 'INDI_WONDER_GURJARAS', 'INDI_WONDER_HINDUSTANIS', 'INDI_WONDER_INDIANS',
    'MEDI_WONDER_ARMENIANS', 'MEDI_WONDER_BYZANTINES', 'MEDI_WONDER_GEORGIANS', 'MEDI_WONDER_ITALIANS',
    'MEDI_WONDER_PORTUGUESE', 'MEDI_WONDER_SICILIANS', 'MEDI_WONDER_SPANISH', 'MESO_WONDER_AZTECS',
    'MESO_WONDER_INCAS', 'MESO_WONDER_MAYANS', 'ORIE_WONDER_BERBERS', 'ORIE_WONDER_PERSIANS',
    'ORIE_WONDER_SARACENS', 'ORIE_WONDER_TURKS', 'PERSIAN_WONDER_ACHAEMENIDS', 'PURU_WONDER_PURU',
    'SCEN_COLOSSEUM', 'SCEN_WONDER_BRITONS', 'SCEN_WONDER_SLAVS', 'SEAS_WONDER_BURMESE',
    'SEAS_WONDER_KHMER', 'SEAS_WONDER_MALAY', 'SLAV_WONDER_BOHEMIANS', 'SLAV_WONDER_BULGARIANS',
    'SLAV_WONDER_LITHUANIANS', 'SLAV_WONDER_MAGYARS', 'SLAV_WONDER_POLES', 'SLAV_WONDER_SLAVS',
    'THRACIAN_WONDER_THRACIANS', 'WEST_WONDER_BRITONS', 'WEST_WONDER_BURGUNDIANS', 'WEST_WONDER_CELTS',
    'WEST_WONDER_FRANKS',
]);

/** 常规城镇建筑类型 */
const REGULAR_TYPES = new Set([
    'TOWN_CENTER', 'HOUSE', 'MARKET', 'MILL', 'BARRACKS', 'ARCHERY_RANGE', 'STABLE',
    'BLACKSMITH', 'UNIVERSITY', 'MONASTERY', 'SIEGE_WORKSHOP', 'DOCK', 'SHIPYARD',
    'LUMBER_CAMP', 'MINING_CAMP', 'OUTPOST', 'TOWER', 'FOLWARK', 'SETTLEMENT',
]);

/** 战役地标与装饰建筑类型 */
const LANDMARK_TYPES = new Set([
    // 自绘古代奇观与吉萨大金字塔同列地标，保持 DE 原生文明专属奇观的计数。
    'ANCIENT_WONDER_ARTEMIS', 'ANCIENT_WONDER_ZEUS', 'ANCIENT_WONDER_MAUSOLEUM', 'ANCIENT_WONDER_RHODES',
    'ANCIENT_WONDER_ALEXANDRIA_LIBRARY', 'ANCIENT_WONDER_ISHTAR', 'ANCIENT_WONDER_KARNAK', 'ANCIENT_WONDER_KHAZNEH',
    'ANCIENT_WONDER_WEIYANG', 'ANCIENT_WONDER_HATTUSA', 'ANCIENT_WONDER_AKSUM', 'ANCIENT_WONDER_JETAVANA',
    'ANCIENT_WONDER_TEOTIHUACAN', 'ANCIENT_WONDER_NINEVEH',
    'ANCIENT_WONDER_HANGING_GARDENS',
    'AMPHITHEATRE', 'PYRAMID', 'CUSHITE_PYRAMIDS', 'SPHINX', 'STONEHENGE',
    'TORII_GATE', 'DOME_OF_THE_ROCK', 'CATHEDRAL', 'AACHEN_CATHEDRAL', 'STUPA', 'SANCHI',
    'SHRINE', 'FIRE_SHRINE', 'HERO_SHRINE', 'HALL_OF_HEROES', 'BUDDHA_STATUE', 'GUMBAZ',
    'SANKORE_MADRASAH', 'REKHADEUL_TEMPLE', 'ARCHAIC_THOLOS', 'WAR_TENT', 'FORT',
    'OF_CONSTANTINE', 'OF_JAM', 'POENARI', 'POENARI_CASTLE',
    'ANCIENT_RUINS', 'ANDEAN_RUINS', 'CASTLE_RUINS', 'CHINESE_RUINS', 'INDIAN_RUINS', 'ROMAN_RUINS',
    // 🔴 [2026-09-11 主人]「古战场」候选素材（`scratch/extract_battlefield_markers.py` 提取）。
    //    不登记在这里的话，它们会被兜底归进「通用·装饰」栏（`group='misc'`），
    //    主人就还得自己翻栏找。
    'STATUE_ALEXANDER', 'STATUE_HEPHAISTION', 'STATUE_GREEK_HERO',
    'STATUE_ARES_MARBLE', 'STATUE_ARES_PAINTED',
    'GRAVES', 'SKELETON', 'SKELETON_SOLDIER', 'CART_BROKEN',
    'MEDI_RUINS', 'MESOPOTAMIAN_RUINS', 'PURU_RUINS', 'CHURCH_RUINS', 'MESOPOTAMIAN_TOMB',
]);

const USAGE_LABEL = {
    regular: '常规建筑',
    castle: '专属城堡 (64座)',
    wonder: '专属奇观 (61座)',
    defense: '城防构件',
    landmark: '战役地标·遗迹',
    decor: '装饰·临时素材',
};

const STATES = { DAMAGED: '受损', DESTR: '摧毁', RUBBLE: '废墟' };
const AGE_RE = /_(AGE\d|CASTLE|IMPERIAL|FEUDAL|DARK)$/;

function pngSize(file) {
    try {
        const fd = fs.openSync(file, 'r');
        const b = Buffer.alloc(24);
        fs.readSync(fd, b, 0, 24, 0);
        fs.closeSync(fd);
        return [b.readUInt32BE(16), b.readUInt32BE(20)];
    } catch { return null; }
}

const rows = [];
for (const dir of fs.readdirSync(ROOT, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const name = dir.name;
    const full = path.join(ROOT, name);

    // 🔴 [2026-09-12 主人「据点写第一页，建筑写鉴赏里」]
    //    `BATTLEFIELD_*` 是**战场据点**（真据点）的形态，不是建筑素材 —— 一律不进本图鉴，
    //    改由 `_citytest.html` 第一页「据点形态评估」第 6 张卡 _live 渲染。
    if (name.startsWith('BATTLEFIELD_')) continue;

    // 状态剥离 (完好 / 受损 / 摧毁 / 废墟)
    let entryBase = name, state = 'NORMAL', stateLabel = '完好';
    for (const [s, label] of Object.entries(STATES)) {
        if (entryBase.endsWith('_' + s)) {
            state = s;
            stateLabel = label;
            entryBase = entryBase.slice(0, -(s.length + 1));
            break;
        }
    }

    // 时代剥离 (仅用于提取建筑类型 building 和时代 age)
    let baseWithoutAge = entryBase;
    const ageM = baseWithoutAge.match(AGE_RE);
    const age = ageM ? ageM[1] : '';
    if (ageM) baseWithoutAge = baseWithoutAge.slice(0, -(ageM[1].length + 1));

    const prefix = entryBase.split('_')[0];
    const building = baseWithoutAge.slice(prefix.length + 1) || prefix;

    // 特殊问题注解与属性判定
    let specialNote = null;
    let isCivCastle = false;
    let isCivWonder = false;
    let isCastleVariant = false;

    // 1. 专属奇观判定（严格 61 座，包含罗马专属奇观斗兽场 SCEN_COLOSSEUM）
    if (WONDER_61_BASES.has(entryBase)) {
        isCivWonder = true;
        if (entryBase === 'SCEN_COLOSSEUM') {
            specialNote = '特殊：罗马文明专属奇观（罗马斗兽场，SCEN_COLOSSEUM）';
        }
    }

    // 2. 专属城堡判定（严格 64 座文明专属城堡与特殊强化态）
    if (CASTLE_64_BASES.has(entryBase)) {
        isCivCastle = true;
        if (entryBase === 'ROMA_CASTLE_AGE3') {
            specialNote = '特殊：罗马在 DE 中仅专属城堡与奇观(斗兽场)，常规城镇建筑套用地中海(medi)风格集';
        }
    } else if (entryBase.startsWith('PURU_CASTLE_AGE3_')) {
        isCastleVariant = true;
        specialNote = '特殊：孔雀帝国城堡科技升级态，与 PURU_CASTLE_AGE3 属同一座城堡（不重复计入 64 座）';
    } else if (entryBase === 'THRACIANS_CASTLE_AGE3') {
        isCastleVariant = true;
        specialNote = '特殊：色雷斯城堡单复数同义目录，合并至 THRACIAN_CASTLE_AGE3（不重复计入 64 座）';
    } else if (entryBase === 'PERSIAN_CASTLE_ACHAEMENIDS_AGE3') {
        isCastleVariant = true;
        specialNote = '特殊：古代阿契美尼德波斯宫阙，波斯文明古典专属城堡变体';
    }

    // 3. 用途分类判定 (Usage)
    let usage = 'decor';
    if (name.startsWith('_tmp_')) {
        usage = 'decor';
    } else if (isCivCastle || isCastleVariant) {
        usage = 'castle';
    } else if (isCivWonder) {
        usage = 'wonder';
    } else if (/^(WALL|GATE)_/.test(building) || building === 'CORNER' || name.includes('WALL') || name.includes('GATE')) {
        usage = 'defense';
    } else if (/^(HUT|YURT)_[A-Z]$/.test(name)) {
        usage = 'regular';
        if (name.startsWith('YURT_')) {
            specialNote = specialNote || '特殊：本项目自建草原毡帐民居，DE 原生无 b_yurt_* 独立风格集';
        }
    } else if (REGULAR_TYPES.has(building)) {
        usage = 'regular';
    } else if (LANDMARK_TYPES.has(building) || LANDMARK_TYPES.has(entryBase) || /^PAGODA_/.test(building)) {
        usage = 'landmark';
    }

    // 4. 分组判定 (Group)
    let group = 'misc', groupLabel = '通用·装饰';
    if (name.startsWith('_tmp_')) {
        group = 'tmp';
        groupLabel = '临时素材';
    } else if (isCivCastle || isCastleVariant) {
        group = 'civ_castle';
        groupLabel = '文明专属城堡 (64座)';
    } else if (isCivWonder) {
        group = 'civ_wonder';
        groupLabel = '文明专属奇观 (61座)';
    } else if (DE_16_STYLES[prefix]) {
        group = 'de16';
        groupLabel = 'DE 官方: ' + DE_16_STYLES[prefix];
    } else if (SHARED_ERA_SETS[prefix]) {
        group = 'shared_era';
        groupLabel = SHARED_ERA_SETS[prefix];
    } else if (CUSTOM_SETS[prefix]) {
        group = 'custom_yurt';
        groupLabel = CUSTOM_SETS[prefix];
    } else if (usage === 'defense') {
        group = 'defense';
        groupLabel = '城防构件';
    } else {
        group = 'landmark';
        groupLabel = '战役地标·遗迹';
    }

    const hasPreview = fs.existsSync(path.join(full, 'preview.png'));
    const hasFrames = fs.existsSync(path.join(full, 'frames.png'));
    const img = hasPreview ? 'preview.png' : (hasFrames ? 'frames.png' : null);

    let frames = null, boxW = null, boxH = null;
    try {
        const m = JSON.parse(fs.readFileSync(path.join(full, '_meta.json'), 'utf-8'));
        frames = m.frames ?? null; boxW = m.box_w ?? null; boxH = m.box_h ?? null;
    } catch { /* 少数目录没有 _meta.json */ }

    const size = img ? pngSize(path.join(full, img)) : null;
    let bytes = 0;
    try { for (const f of fs.readdirSync(full)) bytes += fs.statSync(path.join(full, f)).size; } catch { /* ignore */ }

    rows.push({
        dir: name,
        base: entryBase,
        prefix,
        group,
        groupLabel,
        styleKey: DE_16_STYLES[prefix] ? prefix : null,
        building,
        age,
        state,
        stateLabel,
        usage,
        usageLabel: USAGE_LABEL[usage],
        isCivCastle,
        isCivWonder,
        isCastleVariant,
        specialNote,
        img: img ? `/SUCAI_BUILDING/${name}/${img}` : null,
        w: size ? size[0] : null,
        h: size ? size[1] : null,
        frames,
        boxW,
        boxH,
        kb: Math.round(bytes / 1024),
    });
}

// 临时素材排最后，其余按目录名字母序
rows.sort((a, b) => (a.group === 'tmp' ? 1 : 0) - (b.group === 'tmp' ? 1 : 0) || a.dir.localeCompare(b.dir));

fs.mkdirSync(path.dirname(OUT), { recursive: true });

// 统计各核心指标
const catalogData = {
    generatedAt: new Date().toISOString(),
    total: rows.length,
    de16Styles: DE_16_STYLES,
    sharedEraSets: SHARED_ERA_SETS,
    customSets: CUSTOM_SETS,
    usageLabels: USAGE_LABEL,
    stats: {
        de16StyleCount: Object.keys(DE_16_STYLES).length,
        sharedEraCount: Object.keys(SHARED_ERA_SETS).length,
        customCount: Object.keys(CUSTOM_SETS).length,
        castle64Count: CASTLE_64_BASES.size,
        wonder61Count: WONDER_61_BASES.size,
    },
    specialNotes: {
        roma: '罗马（ROMA）无独立常规城镇建筑集：b_roma_* 仅 3 个文件（1 座城堡），常规城镇建筑套用地中海（medi）建筑风格集；专属奇观为罗马斗兽场（SCEN_COLOSSEUM）。',
        puru: '普鲁（PURU）三强化态为同一座城堡：ATTACKUP、DEFENSEUP、BOTHUP 实为同一座孔雀帝国城堡的科技强化态，物理去重后严格算 1 座城堡。',
        thracian: '色雷斯单复数合并：THRACIAN_CASTLE_AGE3 与 THRACIANS_CASTLE_AGE3 图像帧与包围盒完全一致，为单复数同义重复，合并为 1 座城堡。',
        babylon_egypt: '巴比伦与埃及无独立模型：babylon 全 DE 仅一份调色板 .pal 文件；egypt 亦无独立模型，均不构成独立建筑集。',
        shared_and_custom: '本项目实装 17 套风格集 = DE 原生 16 套 + 自建 YURT 1 套；DARK(59件) 与 ARCHAIC(50件) 为跨区域单时代共用外观。',
    },
    rows,
};

fs.writeFileSync(OUT, JSON.stringify(catalogData, null, 0));

const by = (k) => { const o = {}; for (const r of rows) o[r[k]] = (o[r[k]] || 0) + 1; return o; };
console.log(`建筑清单已生成: ${OUT}`);
console.log(`  总条目 ${rows.length}，其中有图 ${rows.filter(r => r.img).length}，无图 ${rows.filter(r => !r.img).length}`);
console.log(`  用途分布:`, by('usageLabel'));
console.log(`  分组分布:`, by('groupLabel'));
console.log(`  专属城堡基数: ${CASTLE_64_BASES.size} 座`);
console.log(`  专属奇观基数: ${WONDER_61_BASES.size} 座`);
console.log(`  DE 官方成套风格: ${Object.keys(DE_16_STYLES).length} 套`);
console.log(`  单时代共用外观: ${Object.keys(SHARED_ERA_SETS).length} 套 (DARK, ARCHAIC)`);
console.log(`  本项目自建风格: ${Object.keys(CUSTOM_SETS).length} 套 (YURT)`);
console.log(`  JSON 体积: ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB`);

