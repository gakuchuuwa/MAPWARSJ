/**
 * 名称口径验收：旗号、势力名、战场名、战场点重复。规则原文见 docs/AGENTS/player-rules-verbatim.md 第七节（2026-12-13 主人定）。
 * 新增或修改势力、旗号、战场点后必须跑，非 0 退出就是有违规，不许提交。
 *
 * 跑法：npx tsx tools/audit-name-rules.mts
 */
import { SANDBOX_DISPLAY_NAMES } from '../src/data/SandboxDisplayNames';
import { toFlagText } from '../src/data/FlagOneChar';
import { usesSymbolFlag } from '../src/data/FactionTier';
import { FACTIONS } from '../src/data/factions';
import { BATTLEFIELDS } from '../src/data/Battlefields';
import { CITIES_V2 } from '../src/data/cities_v2';

const problems: string[] = [];

// 音译里恰好含这些字的，不是中原他称
const TRANSLITERATION_OK = new Set(['naiman', 'manzheboyi', 'xiaweiyi', 'nizari']);

// 「古」是音译首字或学界通称（古格、古尔、古莱什、古吉拉特、古兹甘、古撒克逊），不是后世加的「古」
const OLD_NAME_OK = new Set(['guge', 'huluo', 'gulaishi', 'gujarat', 'guzigan', 'old_saxons']);

for (const f of FACTIONS) {
    // ① 旗号不写「国」「氏」、不带括号、不写他称（夷蛮戎狄）
    if (!usesSymbolFlag(f.id)) {
        const text = toFlagText(SANDBOX_DISPLAY_NAMES[f.id] ?? f.name, f.id);
        if (/[（(]/.test(text) || /[国氏]$/.test(text)) problems.push(`旗号「${text}」不合规：${f.id} ${f.name}`);
        if (/[夷蛮戎狄]/.test(text) && !TRANSLITERATION_OK.has(f.id)) problems.push(`旗号写了他称「${text}」，应走文化符号旗：${f.id} ${f.name}`);
    }
    // ② 势力名不用后世视角词
    if (/^古/.test(f.name) && !OLD_NAME_OK.has(f.id)) problems.push(`势力名用了后世称呼「${f.name}」：${f.id}`);
}

// ③ 战场点 name 只写地名
for (const b of BATTLEFIELDS) {
    if (/(之战|战役|会战|之役|战场)$/.test(b.name)) problems.push(`战场名带后缀「${b.name}」（战役名写 battleName）：${b.id}`);
}

// ④ 新战场点不许和已有战场点或据点重复：2 km 内，或 25 km 内地名互相包含
const km = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
    const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos((a.lat + b.lat) / 2 * r), y = (b.lat - a.lat) * r;
    return Math.hypot(x, y) * 6371;
};
const points = [...BATTLEFIELDS.map(b => ({ id: b.id, name: b.name, lat: b.lat, lng: b.lng })),
    ...CITIES_V2.map(c => ({ id: c.id, name: c.name, lat: c.lat, lng: c.lng }))];
// 已核过、确为同地不同名或主人保留的旧组合（只许减少，不许为了刷绿往里加）
const KNOWN_PAIRS = new Set([
    'bf_nikebao|city_nikopolis', 'bf_dongtinghu|city_dingkou', 'bf_aibula|city_talavera',
    'bf_gelanikusihe|city_gelanikusi', 'bf_sifaketeliya|city_pylos', 'bf_xcam3_5|city_tenochtitlan',
    'bf_magenixiya|city_magnesia_sipylum', 'bf_liangtianbei|city_weinan', 'bf_acam1_5|city_bordeaux',
    'bf_guizhou|city_guizhou', 'bf_fcam7_12|city_eger', 'bf_rcam1_4|city_teluowulan',
]);
for (const b of BATTLEFIELDS) for (const p of points) {
    if (p.id === b.id || (p.id.startsWith('bf_') && p.id < b.id)) continue;
    if (KNOWN_PAIRS.has(b.id + '|' + p.id)) continue;
    const d = km(b, p);
    if (d < 2 || (d < 25 && (b.name.includes(p.name) || p.name.includes(b.name)))) {
        problems.push(`战场点重复：${b.id}「${b.name}」与 ${p.id}「${p.name}」相距 ${d.toFixed(1)} km，用已有的点`);
    }
}

for (const p of problems) console.log('🔴 ' + p);
console.log(problems.length ? `\n共 ${problems.length} 处违规` : '✅ 名称口径全部合规');
process.exit(problems.length ? 1 : 0);
