/** 开战、破城、胜败、用计的四字八字词自检。用法：npx tsx --import ./tools/sim-preload.mjs tools/check-battle-lines.mts [--print] */
import * as B from '../src/audio/BattleLines';
import { THIRTY_SIX_BY_SET, type TacticalSixSet } from '../src/data/TacticalSkillCatalog';

const errors: string[] = [], all: string[] = [], ju = ['advantage', 'balance', 'disadvantage'] as const;
/** 主人定稿的原词，一个也不能少 */
const OWNER = '大军压境 旌旗蔽谷 阵列而进 步步为营 势单力薄 以弱击强 深沟高垒，披甲督战 扼守要冲，寸土不让 凭城据守，与敌相持 据险而守，不动如山 城坚兵众，稳守待敌 一夫当关，万夫莫开 四面合围 奋力攻坚 孤注一掷 独木难支，甘拜下风 计穷力竭，难以再战 猝不及防，一朝城破 势不可挡 势均力敌 以少敌众 稳扎稳打 奇兵制胜 殊死一战 节节败退 溃不成军 一败涂地 一着不慎，满盘皆输 难分难解，终落下风 众寡悬殊，力不从心 强攻不克 久攻不下 兵力不济 士气大振，先发制人 抚恤士卒，稳如磐石 攻其不备，出其不意 乱其阵脚，人心惶惶 攻心为上，敌军离心 雷霆一击，重创敌军 严阵以待，乘势掩杀 众志成城，岿然不动 伺机而动，后发制人 虚张声势，挫其锐气 分化瓦解，此消彼长 请君入瓮，迎头痛击'.split(' ');
const walk = (x: unknown): void => { if (typeof x === 'string') all.push(x); else if (x && typeof x === 'object') Object.values(x).forEach(walk); };
for (const x of Object.values(B)) if (typeof x === 'object') walk(x);
for (const side of ['attacker', 'defender'] as const) for (const t of [...B.SIX_WORDS[side].hunzhan]) if (/乱|慌|惊|惶/.test(t) && !/敌|其/.test(t)) errors.push(`乱的是谁没说清：${t}`);
for (const w of OWNER) if (!all.some(t => t.includes(w))) errors.push(`原词丢了：${w}`);
const plots = Object.values(THIRTY_SIX_BY_SET).flat();
for (const t of all) {
    if (!/^[\u4e00-\u9fff]{4}(，[\u4e00-\u9fff]{4})?$/.test(t)) errors.push(`不是四字、八字：${t}`);
    if (/投降|归降|战死|阵亡|败走|逃/.test(t)) errors.push(`替人定下场：${t}`);
    if (plots.some(p => t.includes(p.replace(/计$/, '')) && p.length >= 4)) errors.push(`和计名撞了：${t}`);
}
// 每一种都拼成整句看一遍：每组词从头到尾都轮到
const lines = new Set<string>();
let turn = 0;
const pick: B.PickLine = (key, texts) => texts[(turn + [...key].reduce((n, c) => n + c.charCodeAt(0), 0)) % texts.length];
for (turn = 0; turn < 12; turn++) for (const j of ju) {
    for (const pass of [false, true]) for (const g of ['西汉守将周亚夫', null]) lines.add(`${j} 攻城　　${B.siegeStartLine(j, pass, '韩信率领西汉军', pass ? '函谷关' : '襄阳', g, pick)}`);
    lines.add(`${j} 野战　　${B.fieldStartLine(j, '罗马的凯撒', '明朝的朱棣', pick)}`);
    for (const g of ['明朝守将朱棣', null]) lines.add(`${j} 破城　　${B.cityTakenLine(j, '罗马军', '襄阳', g, pick)}`);
    for (const steady of [true, false]) lines.add(`${j} 野战胜　${B.fieldWinLine(j, '罗马军', '明朝的朱棣', pick, steady)}`);
    lines.add(`${j} 野战败　${B.fieldLoseLine(j, '罗马军', '明朝的朱棣', pick)}`);
    for (const g of ['守将朱棣', null]) lines.add(`${j} 攻城失利${B.siegeFailLine(j, '罗马军', '襄阳', g, pick)}`);
    for (const six of Object.keys(B.SIX_WORDS.attacker) as TacticalSixSet[]) for (const side of ['attacker', 'defender'] as const) for (const elite of ['', '背嵬军']) lines.add(`六计　　${B.sixLine(six, side, '岳飞', '欲擒故纵', pick, elite)}`);
}
for (const l of lines) {
    const text = l.replace(/^\S+(?: \S+?　+| )/, '');
    if (/undefined|null|！！|。。|，，|！。|。！|军军|的的|关关|城城|军人/.test(text)) errors.push(`句子不通：${l}`);
    const runs = text.match(/[\u4e00-\u9fff]{4}/g) ?? [];
    if (new Set(runs).size !== runs.length) errors.push(`一句里同一个词说两遍：${l}`);
    if (text.length > 62) errors.push(`太长（${text.length}字）：${l}`);
}
if (process.argv.includes('--print')) for (const l of [...lines].sort()) console.log(l);
console.log(`四字八字词 ${all.length} 条，其中主人原词 ${OWNER.length} 条；拼成 ${lines.size} 种整句，最长 ${Math.max(...[...lines].map(l => l.length))} 字`);
if (errors.length) { console.error(errors.slice(0, 40).join('\n')); process.exit(1); }
console.log('全部通过');
