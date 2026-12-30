/**
 * 各家军队的器物与引文自检：69 文化都分到习俗、没有战鼓的军队阵上听不见鼓、东亚照旧有令旗鸣金、成语不误伤、谁家引谁家的书。
 * 用法：npm run war-customs:check，加 -- --print 列出换过器物的全部句子
 */
import { readFileSync } from 'node:fs';
import { CUSTOMS, customOf, dressWar, folkOf, type WarSide } from '../src/audio/WarCustoms';
import { ALL_WAR_BOOKS, warBooksOf } from '../src/player/WarBooks';
import { GENERAL_WORDS } from '../src/player/GeneralWords';
import { realName } from '../src/quickbattle/TournamentCommentary';
import { CULTURE_REGION } from '../src/data/cultureRegions';
import { FACTION_CULTURE } from '../src/data/FactionCulture';
import { FACTIONS } from '../src/data/factions';

const PRINT = process.argv.includes('--print'), errors: string[] = [];
const need = (ok: boolean, what: string): void => { if (!ok) errors.push(what); };
const side = (factionId: string, ...names: string[]): WarSide => ({ factionId, names });
const ROME = side('luoma_diguo', '罗马帝国', '恺撒'), MING = side('ming_d', '朱明', '朱棣'), PARTHIA = side('ansxi', '安息帝国'), MONGOL = side('menggu_d', '蒙古');

// 每家势力都分到一家习俗；与文化表对不上的文化先报出来
const folks = new Map<string, number>();
for (const f of FACTIONS) {
    if (f.id === 'panshu' || !FACTION_CULTURE[f.id]) continue;
    const folk = folkOf(f.id);
    need(!!folk, `没分到习俗：${f.id} ${f.name}（${FACTION_CULTURE[f.id]}）`);
    if (folk) folks.set(folk, (folks.get(folk) ?? 0) + 1);
}
for (const c of new Set(Object.values(FACTION_CULTURE))) need(c in CULTURE_REGION, `文化不在 69 种里：${c}`);
for (const k of Object.keys(CUSTOMS)) need(folks.has(k), `这一家没有势力在用：${k}`);
for (const [k, c] of Object.entries(CUSTOMS)) for (const cry of c.cries) {
    need(c.drum || !/鼓/.test(cry), `没有战鼓的军队喊出了鼓声：${k} ${cry}`);
    need(c.horn !== false || !/号|角/.test(cry), `不吹号的军队吹了号：${k} ${cry}`);
}

// 词库里凡带这些器物的句子，全部换一遍
const IDIOM = /旗鼓相当|旗鼓正相当|一鼓|鼓噪|鼓足/g, GEAR = /鼓|令旗|鸣金|大纛|小校/;
const files = ['src/player/MeleeStorytelling.ts', 'src/player/MeleeCommentary.ts', 'src/quickbattle/TournamentCommentary.ts', 'src/audio/BattleLines.ts'];
const lines = files.flatMap(f => readFileSync(f, 'utf8').split('\n').filter(l => !/^\s*(\/\/|\*|\/\*\*)/.test(l)).flatMap(l => l.match(/'[^']*'|`[^`]*`/g) ?? []))
    .map(s => s.slice(1, -1).replace(/\$\{[^}]*\}/g, '某')).filter(s => GEAR.test(s) && /[，。！？]|^.{4}$/.test(s));
let changed = 0;
for (const s of new Set(lines)) {
    const rome = dressWar(s, [ROME, ROME]);
    need(!GEAR.test(rome.replace(IDIOM, '')), `罗马阵上还有别家器物：${rome}`);
    need(!/号角[^，。！？]*号角|号角敲|角擂|号角(?!已|却)角/.test(rome), `换过以后念着不顺：${s} → ${rome}`);
    need(dressWar(s, [MING, MING]) === s, `中国军队的器物被换掉了：${s}`);
    need([...rome].length - [...s].length <= 4, `换过以后长了太多：${rome}`);
    if (rome !== s) { changed++; if (PRINT) console.log(`${s}\n    → ${rome}`); }
}
// 点到哪一方就按哪一方；两方都点到、都没点到，要两方都合适
need(dressWar('鼓声再起，朱明的朱棣率部上阵！', [ROME, MING]).startsWith('鼓声'), '中国军队对罗马时，自家的鼓不响了');
need(dressWar('鼓声再起，罗马帝国的恺撒率部上阵！', [MING, ROME]).startsWith('号角'), '罗马军队还在擂鼓');
need(dressWar('战鼓愈急，罗马帝国与朱明杀声愈烈！', [MING, ROME]).startsWith('号角'), '两军都在场时，罗马军队还在擂鼓');
need(dressWar('掠阵小校飞奔来报，罗马帝国尚存三千人。', [ROME, MING]).startsWith('百夫长'), '罗马的百夫长没换上');
need(dressWar('号角再起，安息帝国又上一路人马！', [PARTHIA, MING]).startsWith('战鼓'), '帕提亚人不吹号角');
need(dressWar('岳飞令旗一展，正是空城计！', [{ factionId: 'zhishi', names: [] }]) !== '', '没有登记的势力不该出错');
need(dressWar('蒙古大纛高举，率部迎敌！', [MONGOL]).includes('大纛'), '蒙古的大纛被换掉了');
need(dressWar(`${customOf('ming_d').cries[0]}，朱明又朝罗马帝国压了上去！`, [MING, ROME]).startsWith(customOf('ming_d').cries[0]), '自家的声势不该再换');

// 引文：谁家引谁家的
const CHINESE = /孙子有言|孙子论|孙子说|孙子把攻|吴子|司马法|左传|孟子/;
let quotes = 0;
for (const [who, b] of ALL_WAR_BOOKS) for (const [when, list] of Object.entries(b)) for (const t of list as string[]) {
    quotes++;
    need(when !== 'sea' || !/脚下这几步地|城墙|一寸地/.test(t), `水上说了陆上的话：${who} ${t}`);
    need(who === 'huaxia' || who === 'western' || !CHINESE.test(t), `别家引了中国兵书：${who} ${t}`);
    need(['early', 'late', 'sky', 'sea'].includes(when) ? !t.includes('＃') : true, `这种场合没有名字可填：${who}.${when} ${t}`);
    need(t.length <= 62 && /。$/.test(t) && !/[（）《》「」]/.test(t), `引文写法不合（${t.length} 字）：${t}`);
}
need(warBooksOf('luoma_diguo', 'behind')[0]?.includes('韦格蒂乌斯'), '罗马没引到自家的书');
need(!warBooksOf('luoma_diguo', 'sky').length, '罗马没有的场合不该硬引');

// 名将本人的话：人在名册里、句子里点得到他的名、写法合规
let words = 0;
for (const [id, w] of Object.entries(GENERAL_WORDS)) {
    const name = realName(id), list = Object.values(w).flat() as string[];
    need(!!name && list.length > 0, `名册里没有这位名将：${id}`);
    for (const t of list) {
        words++;
        need(!name || t.includes(name.replace(/一世$|二世$|三世$|五世$|大帝$/, '')) || id === 'nuowei_hardrada', `没点到他的名：${name} ${t}`);
        need(t.length <= 62 && /。$/.test(t) && !/[（）《》「」＃]/.test(t), `引文写法不合（${t.length} 字）：${t}`);
    }
}
for (const id of ['taiwan_none', 'bolinixiya', 'paiwan']) need(!warBooksOf(id, 'road').length, `对不上来历的引文套给了 ${id}`);

// 播报里单说一个「取」字，听着像「娶」：某人取了某城，一律说攻占、拿下
const MARRY = /(?:先|欲|遂|再|又|曾|后|共|尽|北|南|东|西|来|去|正)取(?![得名而胜代暖水火道经材回材舍悦信消出下珍其])[\u4e00-\u9fa5]{2}|取了[\u4e00-\u9fa5$]/;
for (const f of ['src/player/MeleeStorytelling.ts', 'src/player/MeleeCommentary.ts', 'src/player/MeleeScenery.ts', 'src/player/WarBooks.ts', 'src/player/GeneralWords.ts', 'src/quickbattle/TournamentCommentary.ts', 'src/quickbattle/TournamentFacts.ts', 'src/data/cityLore.ts', 'src/data/GeneralFirstBattles.ts', 'src/data/GeneralFirstBattleBackgrounds.ts', 'src/data/GeneralFirstBattleStrategicBackgrounds.ts', 'src/data/GeneralExtraClassicBattles.ts']) {
    for (const l of readFileSync(f, 'utf8').split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l))) for (const s of l.replace(/\/\/.*$/, '').match(/'[^']*'|`[^`]*`/g) ?? []) {
        const hit = s.replace(/夺取|攻取|袭取|进取|争取/g, '').match(MARRY);
        need(!/不好！/.test(s), `报急信不说「不好」，说「探马来报」，海上说「哨船来报」：${f.split('/').pop()} ${s.slice(0, 30)}`); // 2026-12-29 主人令
        need(!hit, `单个取字听着像娶：${f.split('/').pop()} ${hit?.[0]}`);
    }
}

const withBook = FACTIONS.filter(f => (['road', 'siege', 'early', 'late', 'behind', 'wall', 'trick', 'sea'] as const).some(w => warBooksOf(f.id, w).length)).length;
console.log(`${folks.size} 种习俗，${[...folks].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join('、')}`);
console.log(`带器物的句子 ${new Set(lines).size} 条，罗马要换的 ${changed} 条；引文 ${quotes} 条，名将本人的话 ${words} 句（${Object.keys(GENERAL_WORDS).length} 位），有自家书可引的势力 ${withBook}/${FACTIONS.length}`);
if (errors.length) { console.log(`有问题 ${errors.length} 处：`); for (const e of errors.slice(0, 40)) console.log('  ' + e); process.exit(1); }
console.log('全部通过');
