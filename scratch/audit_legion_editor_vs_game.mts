// @ts-nocheck
/**
 * 军团编辑器 ↔ 游戏实际编成 一致性审计（2026-09-06）
 *
 * 跑法：npm run legion:editor-audit
 *
 * 为什么需要：编辑器表格和游戏运行时**是两条独立的取法**，很容易悄悄对不上。
 *   · 编辑器（`src/legion-editor/main.ts` buildRows）：
 *       `FACTION_COMPOSITIONS[fid]?.slots  ??  CULTURE_TIERS_MAP[首都region][0].slots`
 *   · 游戏（`applyLegionCultureComposition`）：
 *       `getFactionCompositionSlots(fid, generalId)  ??  getCultureTier(募兵城region, 兵力).slots`
 *     而 `getFactionCompositionSlots` 里还有编辑器**没有**的两层：
 *       ② 武将专属（generalId 命中秦/汉/魏/唐/宋/明/罗马/波斯/波兰/条顿/拜占庭/柏柏尔/战国）
 *       ③ 按 factionId 的朝代判定 isXxxDynasty()
 *
 * 本脚本把两边都按「从首都出兵」这一口径算出来逐个比对，列出编辑器显示 ≠ 游戏实际的势力。
 * ⚠️ 军团的文化区按**募兵城**判（不是首都），所以势力占了外文化的城再出兵，
 *    实际编成会随那座城变 —— 那是设计（见记忆 city-culture-historical-fixes），不在本审计范围。
 */
import { FACTIONS } from '../src/data/factions';
import { CITIES_V2 } from '../src/data/cities_v2';
import { STARTING_CAPITALS } from '../src/data/StartingCapitals';
import { FACTION_GENERALS } from '../src/data/FactionGenerals';
import { FACTION_COMPOSITIONS } from '../src/data/FactionCompositions';
import { getLegionNameOfGeneral } from '../src/types/CultureFormations';
import { getCityRegion, REGION_LABELS } from '../src/systems/RegionSystem';
import {
    getFactionCompositionSlots,
    getCultureTier,
    CULTURE_TIERS_MAP,
    CULTURE_LEGION_NAMES,
    getLegionCompositionByName,
    getDefaultSlotsForMode,
    CULTURE_FORMATION_MODE,
} from '../src/types/CultureFormations';

const cityMap = new Map(CITIES_V2.map((c) => [c.id, c]));
const sig = (slots) => (slots ?? []).map((s) => `${s.type}x${s.count}`).join(' | ');

let total = 0, mismatch = 0;
const rows = [];
for (const f of FACTIONS) {
    const capId = STARTING_CAPITALS[f.id];
    const cap = capId ? cityMap.get(capId) : undefined;
    if (!cap) continue;                       // 无首都的势力不在编辑器表格里
    total++;
    const region = getCityRegion({ latitude: cap.lat, longitude: cap.lng, region: cap.region });
    const generalId = FACTION_GENERALS[f.id]?.generalId;

    // 编辑器侧
    // 🔴 [2026-09-15 改准] 原来这里照抄的是**旧**编辑器那条取数路
    //    `FACTION_COMPOSITIONS[fid]?.slots ?? CULTURE_TIERS_MAP[region][0].slots`。
    //    势力表早已不存编制（467 条全是纯指针），`custom?.slots` 恒为 undefined，
    //    于是它一路回落到「文化区默认」，跟游戏里「这家势力挂的那支军团」比，
    //    自然报出 160+ 条假不一致 —— 量的是一个已经不存在的编辑器。
    //    真实编辑器（buildRows）现在是：按 effectiveLegionName 实时 getLegionCompositionByName。
    const custom = FACTION_COMPOSITIONS[f.id];
    // 🔴 [2026-10-25] 现行口径：编辑器/面板按「主将实际军团」显示（势力时代×据点文化），不再只看势力指针
    const editorLegionName = (generalId && getLegionNameOfGeneral(f.id, generalId)) || custom?.legionName?.trim() || CULTURE_LEGION_NAMES[region];
    const editorComp = getLegionCompositionByName(editorLegionName);
    const mode = editorComp?.formationMode ?? CULTURE_FORMATION_MODE[region] ?? 'square';
    const editorSlots = editorComp?.slots
        ?? CULTURE_TIERS_MAP[region]?.[0]?.slots
        ?? getDefaultSlotsForMode(mode);

    // 游戏侧（从首都出兵：culture = 首都 region；兵力取常见开局值）
    const gameSlots = getFactionCompositionSlots(f.id, generalId) ?? getCultureTier(region, 30000)?.slots;

    if (sig(editorSlots) !== sig(gameSlots)) {
        mismatch++;
        rows.push({
            fid: f.id, name: f.name,
            region: REGION_LABELS[region] ?? region,
            general: FACTION_GENERALS[f.id]?.generalName ?? '—',
            editor: sig(editorSlots),
            game: sig(gameSlots) || '(null)',
            cause: FACTION_COMPOSITIONS[f.id] ? '势力专属' : (generalId && getFactionCompositionSlots(f.id, generalId) ? '武将/朝代专属' : '其他'),
        });
    }
}

console.log(`势力 ${total} 个，编辑器显示 ≠ 游戏实际：${mismatch} 个\n`);
if (mismatch === 0) {
    console.log('✅ 编辑器所见即游戏所用');
} else {
    const byCause = {};
    for (const r of rows) byCause[r.cause] = (byCause[r.cause] || 0) + 1;
    console.log('按成因：', JSON.stringify(byCause), '\n');
    for (const r of rows.slice(0, 25)) {
        console.log(`  ${r.name}(${r.fid}) ${r.region} 将=${r.general}  [${r.cause}]`);
        console.log(`     编辑器: ${r.editor}`);
        console.log(`     游戏  : ${r.game}`);
    }
    if (rows.length > 25) console.log(`  … 还有 ${rows.length - 25} 个`);
}
process.exit(mismatch === 0 ? 0 : 1);