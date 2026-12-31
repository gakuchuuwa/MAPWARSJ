/**
 * 【军团三排自检】三排必须是兵、军团样式不能一样、列出没套用的士兵兵模、四级军团只给点名的武将。规则在 src/data/LegionStyleRules.ts。
 * 这里按图片内容比样式，路径不同但图一样也算一样。用法：npm run legion:style-check
 */
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { LEVEL_2_CIV_62_LEGIONS } from '../src/data/level2Civ62Legions';
import { LEVEL_3_LEGIONS } from '../src/data/level3CustomLegions';
import { FACTION_GENERALS } from '../src/data/FactionGenerals';
import { getLegionNameOfGeneral } from '../src/types/CultureFormations';
import { heroRowsOf, isHeroUnit, sameStyleGroups } from '../src/data/LegionStyleRules';

const src = fs.readFileSync(new URL('../src/legion-editor/main.ts', import.meta.url), 'utf8');
const units = [...src.matchAll(/\{ id: '([^']+)', name: '([^']+)', category: '([^']+)'[^}]*?pathPrefix: '([^']+)'/g)]
    .map(m => ({ id: m[1], name: m[2], category: m[3], path: m[4] }));
const byId = new Map(units.map(u => [u.id, u]));
const label = (id: string) => `${byId.get(id)?.name ?? id}（${id}）`;
const spriteOf = (id: string): string => {
    const u = byId.get(id);
    const png = u && new URL(`../public${u.path}attack_1.png`, import.meta.url);
    return png && fs.existsSync(png) ? createHash('md5').update(fs.readFileSync(png)).digest('hex') : id;
};
const legions = [...LEVEL_2_CIV_62_LEGIONS, ...LEVEL_3_LEGIONS.filter(l => !l.level4)] as { name: string; slots: { type: string }[] }[];
const EXEMPT = new Set(['war_dog', 'elite_war_dog']);   // 主人令：战犬不查

const heroes = legions.flatMap(l => heroRowsOf(l).map(h => `${l.name}　${h.row} ${label(h.unitId)}`));
const twins = sameStyleGroups(legions, spriteOf).map(g => `${g.map(l => l.name).join(' ＝ ')}　${g[0].slots.map(s => label(s.type)).join('、')}`);
const used = new Set(legions.flatMap(l => l.slots.map(s => s.type)));
const soldiers = units.filter(u => !EXEMPT.has(u.id) && !isHeroUnit(u.id)
    && ['infantry', 'cavalry', 'ranged'].includes(u.category));
const unused = soldiers.filter(u => !used.has(u.id)).map(u => label(u.id));

const generals = Object.entries(FACTION_GENERALS).flatMap(([fid, e]) => [e].flat().map(g => ({ name: g.generalName, legion: getLegionNameOfGeneral(g.factionId ?? fid, g.generalId) })));
const level4 = LEVEL_3_LEGIONS.filter(l => l.level4)
    .map(l => ({ name: l.name, want: [...(l.generals ?? [])].sort().join('、'), got: generals.filter(g => g.legion === l.name).map(g => g.name).sort().join('、') }))
    .filter(l => !l.want || l.want !== l.got).map(l => `${l.name}　应给 ${l.want || '（没点名）'}，实际 ${l.got || '没有武将'}`);

const print = (title: string, list: string[]) => console.log(`${title}：${list.length}${list.map(x => `\n  ✗ ${x}`).join('')}`);
console.log(`二级、三级军团 ${legions.length} 支，士兵兵模 ${soldiers.length} 个`);
print('三排里有英雄', heroes);
print('军团样式一样', twins);
print('士兵兵模没有套用', unused);
print('四级军团与点名的武将不符', level4);
process.exit(heroes.length + twins.length + unused.length + level4.length ? 1 : 0);
