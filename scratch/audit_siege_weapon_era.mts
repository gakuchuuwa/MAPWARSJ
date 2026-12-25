/**
 * 攻城武器 vs 军团时代：古典军团不许出现封建/城堡/帝国的攻城器。`npm run siege:era-audit`
 *
 * 判据（2026-09-09 主人定）：
 *   古典军团 → 只古典 ｜ 封建 → 古典+封建 ｜ 城堡 → +城堡冷兵器与城堡热兵器 ｜ 帝国 → 全部
 * 时代取自 SiegeWeaponsByCulture.ts 的 SIEGE_UNITS：发武器就按这张表。
 * （编辑器 UNITS 表里写的是 DE 科技树的研发时代，两表有十几件不同，拿它来判会整片误报。）
 */
import { SIEGE_UNITS, getSiegeWeaponsForCulture, legionSiegeAge } from '../src/data/SiegeWeaponsByCulture';
import { CULTURE_LEGION_NAMES } from '../src/types/CultureFormations';
import { REGION_ORDER } from '../src/systems/RegionSystem';

const AGE = new Map<string, string>(), NAME = new Map<string, string>();
for (const [id, u] of Object.entries(SIEGE_UNITS)) { AGE.set(id, u.age); NAME.set(id, u.name); }
const RANK: Record<string, number> = { antiquity: 0, feudal: 1, castle: 2, imperial: 3 };
const CN: Record<string, string> = { antiquity: '古典', feudal: '封建', castle: '城堡', imperial: '帝国' };

let over = 0, empty = 0, missingAge = 0, total = 0, notNine = 0;
const bad: string[] = [];
const counts = new Map<number, number>();
// 🔴 [2026-10-19 主人令] 「必须有冲车」规则已删除，不再检查冲车。
// 🔴 [2026-10-18 主人令「参照科技树」] 印度系（印度斯坦/达罗毗荼/孟加拉/瞿折罗/普鲁）DE 科技树**没有冲车**，
//    破门器械就是装甲攻城战象（Armored Elephant）。项目把该兵种标成城堡档，但古典/封建印度军团按科技树仍得用它；
//    这是兵种档案年龄与历史断代的已知偏差，审计对这两个 ID 放行年龄检查（不是放宽其他兵种）。
const AGE_EXEMPT = new Set(['armored_elephant', 'elite_armored_elephant']);

for (const r of REGION_ORDER as unknown as string[]) {
    const legion = String((CULTURE_LEGION_NAMES as Record<string, string>)[r] ?? '');
    const cap = legionSiegeAge(r as never);
    const list = getSiegeWeaponsForCulture(r as never);
    total++;
    counts.set(list.length, (counts.get(list.length) ?? 0) + 1);
    if (!list.length) { empty++; bad.push(`🔴 ${legion}(${r}) 攻城武器为空（严禁不发）`); continue; }
    if (list.length !== 9) {
        notNine++;
        bad.push(`🔴 ${legion}(${r}) 攻城武器数量为 ${list.length}（铁律必须严格为 9 辆）`);
    }
    for (const k of list) {
        const age = AGE.get(k);
        if (!age) { missingAge++; bad.push(`⚠️ ${legion}(${r}) 用了 SIEGE_UNITS 里查不到时代的 ${k}`); continue; }
        if (RANK[age] > RANK[cap] && !AGE_EXEMPT.has(k)) {
            over++;
            bad.push(`🔴 ${legion}(${r}) 时代=${CN[cap]} 却发了 ${NAME.get(k)}[${CN[age]}]`);
        }
    }
}

console.log(`攻城武器终极铁律审计：${total} 个文化区`);
console.log(`  数量非9件违规：${notNine} 个${notNine ? '' : ' ✅'}`);
console.log(`  超时代发放：${over} 件${over ? '' : ' ✅'}`);
console.log(`  时代查不到：${missingAge} 件${missingAge ? '' : ' ✅'}`);
console.log('  每场件数分布：', [...counts.entries()].sort((a, b) => a[0] - b[0]).map(([n, c]) => `${n}件×${c}区`).join('  '));
if (bad.length) { console.log(); bad.forEach(b => console.log('   ' + b)); process.exitCode = 1; }

// 抽样：四个时代各打印一支，供人工核对
console.log('\n抽样：');
for (const r of ['NORTH', 'JIANGNAN', 'SONG', 'MING', 'GREEK', 'ACHAEMENIDS', 'PERSIAN', 'KHMER', 'INDIA_CASTLE', 'STEPPE', 'AMERICA', 'BOHEMIANS', 'PORTUGUESE']) {
    const legion = String((CULTURE_LEGION_NAMES as Record<string, string>)[r] ?? '(无)');
    const list = getSiegeWeaponsForCulture(r as never);
    const show = list.length ? list.map(k => `${NAME.get(k) ?? k}[${CN[AGE.get(k) ?? ''] ?? '?'}]`).join('、') : '（不发）';
    console.log(`   ${legion}(${r})：${show}`);
}
