/** 升级线时代一致性：同一条 基础/精锐(高级) 升级线的两档必须在同一个时代。
 *  `npm run legion:era-audit` */
import * as fs from 'fs';
const src = fs.readFileSync('src/legion-editor/main.ts', 'utf8');
const AGE = new Map<string, string>(), CAT = new Map<string, string>(), NAME = new Map<string, string>();
for (const m of src.matchAll(/\{\s*id:\s*'([^']+)',\s*name:\s*'([^']+)',\s*category:\s*'([^']+)',\s*age:\s*'([^']+)'/g)) {
    AGE.set(m[1], m[4]); CAT.set(m[1], m[3]); NAME.set(m[1], m[2]);
}
const CN: any = { antiquity: '古典', feudal: '封建', castle: '城堡', imperial: '帝国' };
const FIELD = (id: string) => ['infantry', 'cavalry', 'ranged'].includes(CAT.get(id)!);
// ⚠️ IRREGULAR_LINES 里含攻城器械，不走 FIELD 过滤（军团不放攻城器，但时代标签仍要对）
const bad: string[] = [];
const seen = new Set<string>();
for (const id of AGE.keys()) {
    if (!FIELD(id)) continue;
    const base = id.startsWith('elite_') ? id.slice(6) : id;
    const elite = 'elite_' + base;
    if (!AGE.has(base) || !AGE.has(elite) || seen.has(base)) continue;
    seen.add(base);
    if (AGE.get(base) !== AGE.get(elite))
        bad.push(`${NAME.get(base)}(${base})=${CN[AGE.get(base)!]}　⇄　${NAME.get(elite)}(${elite})=${CN[AGE.get(elite)!]}`);
}
console.log(`升级线两档跨时代：${bad.length} 条`);
bad.forEach((x) => console.log('   ❌ ' + x));
// 🔴 不规则命名的升级线：id 词干对不上，靠上面的 elite_ 规则查不出来，必须显式登记。
//    （2026-09-07：骆驼骑兵[城堡]→骆驼兵重装[帝国] 就是这样漏掉的，主人问出来的。）
const IRREGULAR_LINES: Array<[string, string[]]> = [
    ['骆驼通用线', ['camel_rider', 'camel_heavy']],
    ['掷矛手线', ['skirmisher', 'elite_skirmisher']],   // imperial_skirmisher 已改名「越南掷矛手高级」并定为城堡，是越南专属兵，不再属于通用掷矛手线
    ['鹰勇士线', ['eagle_scout', 'eagle_warrior', 'elite_eagle_warrior']],
    ['印加尚皮线', ['champi_scout', 'champi_warrior', 'elite_champi_warrior', 'champi_runner']],
    ['斥候骑兵线', ['scout_cavalry', 'light_cavalry', 'hussar']],
    ['民兵-剑士线', ['militia', 'manatarms', 'longswordsman', 'two_handed_swordsman', 'champion']],
    ['长矛-戟线', ['spearman', 'pikeman', 'heavy_pikeman', 'halberdier']],
    ['骑士线', ['knight', 'cavalier', 'paladin']],
    ['弓弩线', ['archer', 'bowman', 'crossbowman', 'arbalest']],
    ['佛兰德线', ['flemish_pikeman', 'flemish_pikeman_f']],
    ['枪兵长线', ['kamayuk', 'elite_kamayuk']],
    // 攻城器械线（2026-09-07 主人指出：机械攻城器一律不是帝国时代）
    ['攻城槌线', ['battering_ram', 'capped_ram', 'siege_ram']],
    ['投石车线', ['mangonel', 'onager', 'siege_onager']],
    ['弩炮线', ['scorpion', 'heavy_scorpion']],
    ['古典攻城槌线', ['antiquity_battering_ram', 'antiquity_capped_ram', 'antiquity_siege_ram']],
    ['古典投石车线', ['antiquity_mangonel', 'antiquity_onager', 'antiquity_siege_onager']],
    ['古典弩炮线', ['antiquity_scorpion', 'antiquity_heavy_scorpion']],
    ['火箭车线', ['rocket_cart', 'heavy_rocket_cart']],
    ['风琴炮线', ['organ_gun', 'elite_organ_gun']],
    ['弩炮战象线', ['ballista_elephant', 'elite_ballista_elephant']],
];
const irr: string[] = [];
for (const [title, ids] of IRREGULAR_LINES) {
    const got = ids.filter((i) => AGE.has(i));
    if (new Set(got.map((i) => AGE.get(i))).size > 1)
        irr.push(`${title}　` + got.map((i) => `${NAME.get(i)}[${CN[AGE.get(i)!]}]`).join(' → '));
}
console.log(`
不规则命名升级线跨时代：${irr.length} 条`);
irr.forEach((x) => console.log('   ❌ ' + x));

const n = (a: string) => [...AGE.entries()].filter(([id, x]) => x === a && FIELD(id)).length;
console.log(`\n野战兵种按时代：古典${n('antiquity')} / 封建${n('feudal')} / 城堡${n('castle')} / 帝国${n('imperial')}　合计${n('antiquity')+n('feudal')+n('castle')+n('imperial')}`);
