/**
 * 【同类战力自检】陆战七类：分类与兵种鉴赏的子类对得上、英雄强过同类最强兵、精锐强过普通（主人定为一致的除外）。战船不查。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-unit-power.mts
 */
import fs from 'node:fs';
import { WAR_TYPES } from '../src/data/WarTypes';
import { DE_UNIT_SOURCE_TYPE } from '../src/data/deUnitSourceTypes';
import { getCombatPower, POWER_CATEGORY_LABEL, POWER_CATEGORY_ORDER, type PowerCategory } from '../src/data/CombatPower';

const src = fs.readFileSync(new URL('../src/legion-editor/main.ts', import.meta.url), 'utf8');
const from = src.indexOf('export const UNIT_SUBCATEGORY');
const sub: Record<string, string> = {};
for (const m of src.slice(from, src.indexOf('\n};', from)).matchAll(/^(?!\s*\/\/).*$/gm)) {
    for (const x of m[0].matchAll(/(\w+): '(\w+)'/g)) sub[x[1]] = x[2];
}
const MOUNTED: PowerCategory[] = ['melee_cav', 'ranged_cav'];
const FOOT: PowerCategory[] = ['melee_inf', 'ranged_inf'];
/** 子类 → 允许的战力类；没列的（法术有骑马也有步行、象弓登记在弓手里）不查 */
const ALLOWED: Record<string, PowerCategory[]> = {
    foot_hero: FOOT, foot_archer_hero: ['ranged_inf'], mounted_hero: MOUNTED, horse_archer_hero: ['ranged_cav'],
    chariot: MOUNTED, chariot_hero: MOUNTED, melee_cav: MOUNTED, horse_archer: ['ranged_cav'],
    sword_shield: ['melee_inf'], two_handed: ['melee_inf'], spear: ['melee_inf'],
    crossbow: ['ranged_inf'], thrown: ['ranged_inf'], gunpowder: ['ranged_inf'],
    elephant: ['elephant', 'ranged_elephant'], elephant_hero: ['elephant', 'ranged_elephant'],
};
const isHero = (id: string) => DE_UNIT_SOURCE_TYPE[id] === 'hero' || /^hero_/.test(id) || WAR_TYPES[id].name.startsWith('英雄 ');

/** [2027-01-01 主人令] 普通与精锐属性一致的兵：两档战力必须相等 */
const SAME_AS_ELITE = new Set(['tiger_rider', 'white_feather_guard', 'liao_dao', 'steppe_lancer']);

const bad: string[] = [];
const land = Object.keys(WAR_TYPES).flatMap(id => {
    const p = getCombatPower(id);
    return p && p.category !== 'naval' ? [{ id, name: WAR_TYPES[id].name, cat: p.category, index: p.index, hero: isHero(id) }] : [];
});
for (const u of land) {
    const ok = ALLOWED[sub[u.id]];
    if (ok && !ok.includes(u.cat)) bad.push(`分类不符：${u.name}（${u.id}）子类 ${sub[u.id]}，战力类 ${POWER_CATEGORY_LABEL[u.cat]}`);
    const base = land.find(b => b.id !== u.id && (u.id === `elite_${b.id}` || u.id === `${b.id}_elite` || u.id === `${b.id}_heavy` || (u.id === 'elite_tiger_cavalry' && b.id === 'tiger_rider')));
    if (base && SAME_AS_ELITE.has(base.id)) {
        if (base.cat !== u.cat || u.index !== base.index) bad.push(`普通与精锐应一致：${u.name} ${u.index}，${base.name} ${base.index}`);
        continue;
    }
    if (base && base.id !== 'guardsman' && (base.cat !== u.cat || u.index <= base.index)) bad.push(`精锐不强于普通：${u.name} ${u.index}，${base.name} ${base.index}`);
}
for (const cat of POWER_CATEGORY_ORDER) {
    const all = land.filter(u => u.cat === cat).sort((a, b) => b.index - a.index);
    const heroes = all.filter(u => u.hero), top = all.find(u => !u.hero);
    if (!heroes.length || !top) continue;
    const low = heroes[heroes.length - 1];
    console.log(`${POWER_CATEGORY_LABEL[cat]}：英雄 ${heroes.length}、兵 ${all.length - heroes.length}；最低英雄 ${low.name} ${low.index}，最强兵 ${top.name} ${top.index}`);
    for (const h of heroes) if (h.index <= top.index) bad.push(`英雄不强于兵：${h.name} ${h.index}，${top.name} ${top.index}`);
}
console.log(bad.length ? bad.join('\n') : '全部通过');
process.exit(bad.length ? 1 : 0);
