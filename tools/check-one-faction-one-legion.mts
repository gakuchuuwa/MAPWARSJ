/**
 * 🔴 2026-12-29 主人令：「一个势力一个军团。」「战国前的势力用先秦军团，韩赵魏楚秦统一用古典军团。」
 *
 * 逐家核：时代、文化各只有一个；全家武将（含主线战场武将）算出来是同一支军团；势力表挂的也是这一支。
 * 唯一例外：名将专属的三级、四级军团（苏丹亲兵、岳家军等，武将条目手写 legionName）。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-one-faction-one-legion.mts [--list]
 */
import { FACTIONS } from '../src/data/factions';
import { FACTION_ERA } from '../src/data/FactionEra';
import { FACTION_CULTURE } from '../src/data/FactionCulture';
import { FACTION_COMPOSITIONS } from '../src/data/FactionCompositions';
import { FACTION_GENERALS } from '../src/data/FactionGenerals';
import { BATTLEFIELD_CHARACTERS } from '../src/data/BattlefieldCharacters';
import { PRE_QIN_FACTIONS, PRE_QIN_LEGION } from '../src/data/FactionEraSubtags';
import { LEVEL_3_LEGION_MAP } from '../src/data/level3CustomLegions';
import { SANDBOX_DISPLAY_NAMES } from '../src/data/SandboxDisplayNames';
import { FACTION_SPAN } from '../src/data/FactionLifeYears';
import { findLegionNameByCultureAndEra, getLegionCompositionByName, getLegionNameOfGeneral } from '../src/types/CultureFormations';

/** 全家只有一支自建军团的势力：倭寇（2026-11-05 主人令「海贼倭寇军团是个军团」）、易洛魁、西属美洲（2026-12-29 海外分家，整家是征服者） */
const WHOLE_FACTION_L3: Readonly<Record<string, string>> = { haikou: '海贼倭寇军团', yiluokui: '城堡时代易洛魁军团', xishu_meizhou: '帝国时代西班牙征服军团' };
const bad: string[] = [];
const nameOf = new Map(FACTIONS.map((f) => [f.id, f.name]));
const home = new Map<string, { gid: string; name: string; own?: string }[]>();
const add = (fid: string, gid: string, name: string, own?: string) => { if (!home.has(fid)) home.set(fid, []); home.get(fid)!.push({ gid, name, own }); };
const seen = new Set<string>();
for (const [block, entry] of Object.entries(FACTION_GENERALS)) for (const g of (Array.isArray(entry) ? entry : [entry]) as any[]) {
    if (!g?.generalId) continue;
    seen.add(g.generalId); add(g.factionId ?? block, g.generalId, g.generalName, g.legionName);
}
for (const b of Object.values(BATTLEFIELD_CHARACTERS) as any[]) if (b?.generalId && b.factionId && !seen.has(b.generalId)) { seen.add(b.generalId); add(b.factionId, b.generalId, b.generalName, b.legionName); }

// 主人令「确保所有势力都有武将，所有武将都有势力。不要留特例，没用就删。」
for (const f of FACTIONS) if (f.id !== 'panshu' && f.id !== 'huaxia' && !home.get(f.id)?.length) bad.push(`${f.name}（${f.id}）没有武将`);
for (const [fid, gs] of home) if (fid === 'panshu' || !nameOf.has(fid)) for (const g of gs) bad.push(`${g.name}（${g.gid}）没有势力：${fid}`);
for (const entry of Object.values(FACTION_GENERALS)) for (const g of (Array.isArray(entry) ? entry : [entry]) as any[]) if (g?.generalId && !g.cityId) bad.push(`${g.generalName}（${g.generalId}）没有据点`);
for (const id of Object.keys(SANDBOX_DISPLAY_NAMES)) if (!nameOf.has(id)) bad.push(`旗号表残留不存在的势力：${id}`);

const list: string[] = []; let special = 0;
for (const f of FACTIONS) {
    if (f.id === 'panshu' || f.id === 'huaxia') continue;   // 华夏只在远征里由 23 家王朝合成，武将、军团仍各归本朝
    const who = `${f.name}（${f.id}）`;
    const era = FACTION_ERA[f.id], culture = FACTION_CULTURE[f.id];
    if (typeof era !== 'string') { bad.push(`${who} 时代没登记或不止一个`); continue; }
    if (typeof culture !== 'string') { bad.push(`${who} 文化没登记或不止一个`); continue; }
    if (!FACTION_SPAN[f.id]) bad.push(`${who} 没有存续起止年`);
    const pre = PRE_QIN_FACTIONS.has(f.id);
    if (pre && era !== 'antiquity') bad.push(`${who} 是战国前的势力，时代却是 ${era}`);
    const want = pre ? PRE_QIN_LEGION : findLegionNameByCultureAndEra(culture, era);
    const pointer = FACTION_COMPOSITIONS[f.id]?.legionName;
    if (!pointer || !getLegionCompositionByName(pointer)) { bad.push(`${who} 势力表挂的军团「${pointer ?? '空'}」不存在，应为「${want}」`); continue; }
    // 整家就是一支自建军团的
    const whole = WHOLE_FACTION_L3[f.id] ?? want;
    if (pointer !== whole) bad.push(`${who} 势力表挂「${pointer}」，应为「${whole}」`);
    for (const g of home.get(f.id) ?? []) {
        const got = getLegionNameOfGeneral(f.id, g.gid);
        if (got === whole) continue;
        if (g.own && got === g.own && LEVEL_3_LEGION_MAP.has(got)) { special++; continue; }
        bad.push(`${who} 的${g.name}（${g.gid}）带「${got}」，全家是「${whole}」`);
    }
    list.push(`${f.name}\t${whole}`);
}
for (const id of PRE_QIN_FACTIONS) if (!nameOf.has(id)) bad.push(`先秦名单里的 ${id} 不是现有势力`);
for (const id of ['han_guo', 'zhao_d', 'wei_d', 'chu', 'qin']) if (PRE_QIN_FACTIONS.has(id)) bad.push(`${id} 应用古典军团，却在先秦名单里`);
if (process.argv.includes('--list')) console.log(list.join('\n'));
console.log(bad.length ? `🔴 ${bad.length} 处不合：\n${bad.join('\n')}` : `✅ ${list.length} 家势力，一家一个时代、一种文化、一支军团；另有 ${special} 位名将带专属军团`);
process.exit(bad.length ? 1 : 0);
