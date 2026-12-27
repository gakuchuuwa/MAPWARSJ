// 晋级赛观众出兵的自检：兵符不通胀、随到随上、不限队数、弹幕认得准、回执、输赢结算。跑法：npm run -s tournament:troops-check
import assert from 'node:assert/strict';
const g = globalThis as any;
g.window ??= g;
g.window.setInterval = () => 0;
g.window.location ??= { search: '?quickbattle=1' };
// 账目逻辑不碰页面；下面只是让间接导入的地图库、界面模块能加载
const blank: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : k === Symbol.iterator ? function* () {} : blank), set: () => true, has: () => false, apply: () => blank, construct: () => blank });
g.document ??= blank;
g.screen ??= {};
for (const k of ['Image', 'Audio', 'HTMLElement', 'OffscreenCanvas', 'Worker']) g[k] ??= blank;
g.window.addEventListener ??= () => {};
g.requestAnimationFrame ??= () => 0;
const mem = new Map<string, string>();
Object.defineProperty(g, 'localStorage', { configurable: true, value: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v), removeItem: (k: string) => mem.delete(k) } });
const { ViewerLive, TOKEN_CAP, parseTroopCommand } = await import('../src/live/ViewerLive');
const war: any = { isActive: () => false, viewerTroopSource: null };
const live: any = new ViewerLive({ scene13War: war } as any);
const say = (who: string, text: string) => live.onChat(who, text, false, who);
const left = (who: string) => live.tokensLeft(who);
const open = () => { live.setDuelTeams(['甲国', '乙国']); live.beginBetRound(); };

open();
for (let i = 0; i < 10; i++) say('a', '2');
assert.equal(left('a'), TOKEN_CAP - 10);
assert.match(say('a', '2'), /最多出 10 队/);
assert.match(say('a', '1'), /不能两边/);
assert.match(say('b', '押1 5'), /不押分/);
assert.equal(say('b', '攻'), '');   // 观众不能放计：发计名就是普通聊天，不扣兵符也不回话
say('b', '1');
// 场上站得下几队就领几队，按先后；剩下的还排着
const take = (side: 0 | 1, max = 99) => war.viewerTroopSource.take(side, max).length, waiting = (side: 0 | 1) => war.viewerTroopSource.waiting(side);
assert.deepEqual([waiting(0), waiting(1)], [1, 10]);
assert.equal(take(1, 2), 2);
assert.equal(waiting(1), 8);
assert.equal(take(0), 1);
// 守方输：a 出城的两队收走，没出城的八队不收；b 赢，还本不多给
live.settleBetRound('att');
assert.equal(left('a'), TOKEN_CAP - 2);
assert.equal(left('b'), TOKEN_CAP);
// 重赛、中途退出都不收
open(); say('a', '1'); take(0); live.settleBetRound('draw'); assert.equal(left('a'), TOKEN_CAP - 2);
open(); say('a', '1'); take(0); live.refundBetRound(); assert.equal(left('a'), TOKEN_CAP - 2);
// 补给到上限就停
live.addTokens('a', 'a', 99); assert.equal(left('a'), TOKEN_CAP);
// 不限队数：来一百个人就是一百队，一个不拒；另一边人少，照样各算各的。每人每场只许十队
open();
for (let i = 0; i < 100; i++) assert.match(say(`看客${i}`, '1'), /开战就上阵/);
for (let i = 0; i < 11; i++) say('c', '2');
assert.deepEqual(live.troopBoard().counts, [100, 10]);
assert.equal(take(0, 10), 10); assert.equal(waiting(0), 90); assert.equal(take(0), 90); assert.equal(take(0), 0);
// 最后要拿这一场的账本试刷新页面，先存一份
live.save();
const ledger = new Map(mem);
// 开打后随到随上，一直收到分出胜负；前面有人排着就告诉他还有几队
open();
assert.match(say('g', '1'), /开战就上阵/);
war.getTournamentLive = () => ({ over: false });
assert.match(say('h', '1'), /前面还有 1 队，依次上阵/);
assert.equal(take(0), 2);
assert.match(say('h', '1'), /即刻上阵/);
assert.match(say('j', '支持甲国'), /前面还有 1 队/);
assert.equal(take(0), 2);
war.getTournamentLive = undefined;
// 弹幕认得准：左边是写法，右边是该归哪队；认错要白花兵符，拿不准的一律不认
for (const [teams, cases] of [
    [['蜀汉', '金帐汗国'], { '1': '1', '２': '2', '发 1': '1', '「1」': '1', '投2': '2', '111': '1', '1 1 1': '1', '1加油': '1', '1 666': '1', '2！！！': '2', '1号加油': '1', '给2出兵': '2', '1 蜀汉': '1', '一': '1', '二': '2', '1🔥🔥': '1', '2 :fire:': '2',
        '支持蜀汉': '1', '支持蜀漢！': '1', '我支持金帐汗国': '2', '帮金帐': '2', '蜀汉加油': '1', '金帐必胜！！': '2', '蜀汉冲冲冲': '1',
        '12': null, '1000': null, '1比2': null, '1个小时了': null, '1小时': null, '2点了': null, '1起看': null, '1能赢吗': null, '1输了': null, '2b': null, '1 金帐': null, '1打2': null, '6666': null, '蜀汉': null, '蜀汉有谁': null, '蜀汉加油吗？': null, '不支持蜀汉': null, '支持蜀汉输': null, '刚才蜀汉赢了': null, '主播好': null, '16': null }],
    [['夏', '西夏'], { '支持夏': '1', '支持夏国': '1', '夏加油': '1', '支持西夏': '2', '西夏加油': '2', '支持夏天': null, '夏天好热': null }],
    [['罗马共和国', '罗马帝国'], { '支持罗马': null, '支持罗马帝国': '2', '羅馬共和國加油': '1' }],
    [['不列颠', '匈奴'], { '支持不列颠': '1', '不列颠加油': '1', '匈奴不行': null }],
] as [[string, string], Record<string, string | null>][]) for (const [text, want] of Object.entries(cases)) assert.equal(parseTroopCommand(text.normalize('NFKC').trim(), teams), want, `「${text}」认成了 ${parseTroopCommand(text, teams)}`);
// 残局停留时发的不收
war.getTournamentLive = () => ({ over: true });
assert.match(say('k', '2'), /刚打完/);
war.getTournamentLive = undefined;
// 回执在提示条上轮着亮，亮完就收
const clock = Date.now;
let at = clock();
Date.now = () => at;
const shown = new Set<string>();
for (let i = 0; i < 200; i++, at += 500) { const { notice } = live.troopBoard(); if (notice) shown.add(notice); }
assert.ok([...shown].some(x => x.startsWith('k：')) && shown.size > 1 && shown.size <= 6);
assert.equal(live.troopBoard().notice, '');
Date.now = clock;
mem.clear(); for (const [k, v] of ledger) mem.set(k, v);
// 刷新页面：本场出的兵符还在账上
const again: any = new ViewerLive({ scene13War: war } as any);
assert.equal(again.tokensLeft('c'), TOKEN_CAP);
console.log('观众出兵自检通过');
process.exit(0);
