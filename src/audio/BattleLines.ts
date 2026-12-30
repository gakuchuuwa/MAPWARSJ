/**
 * 开战、破城、胜败、用计的播报句，全部模式共用一份：历史模式、即时战斗、乱斗、晋级赛。
 * 🔴 [2026-12-29 主人「我之前设计了很多八字词，四字词的早期播报，我觉得那一套设计的很好，就是少点…和现在的播报相结合」「可以改改，相互结合下，统一风格」]
 * 句式：四字、八字词起头或收尾，中间用白话说清谁打谁。每组头一个是主人 2026-07 定稿的词，后面是照样补的。
 * 用词规矩（主人 2026-12-01）：优势赢、劣势输平淡，劣势赢、优势输夸张；不写投降、战死、败走、逃跑；不和三十六计计名撞；仗没打完不说赢。
 * 念的时候连成一气：队名常以「军」字收尾，后面不接「人」字，免得听成「军人」；说敌方乱了，要带「敌」字。
 * 自检：tools/check-battle-lines.mts
 */
import type { TacticalSixSet } from '../data/TacticalSkillCatalog';

/** 三势，都从念在前面的那一方（攻方、跟随军团）看 */
export type Ju = 'advantage' | 'balance' | 'disadvantage';
/** 从几种说法里挑一种，由各模式自己管近来用没用过 */
export type PickLine = <T>(key: string, texts: readonly T[]) => T;
type ByJu = Readonly<Record<Ju, readonly string[]>>;

/** 攻方来势：城、关各一套 */
export const SIEGE_COME: Readonly<Record<'city' | 'pass', ByJu>> = {
    city: { advantage: ['大军压境', '旌旗蔽日', '鼓角齐鸣'], balance: ['阵列而进', '鼓噪而前', '严阵而来'], disadvantage: ['势单力薄', '孤军深入', '以寡攻众'] },
    pass: { advantage: ['旌旗蔽谷', '大军压境', '鼓角齐鸣'], balance: ['步步为营', '鼓噪而前', '严阵而来'], disadvantage: ['以弱击强', '孤军深入', '以寡攻众'] },
};
const SIEGE_FACT: ByJu = {
    advantage: ['人马远多于守军', '兵力占尽上风'], balance: ['两边兵力相当', '攻守人马相仿'], disadvantage: ['人马远不及守军', '兵力远逊守军'],
};
/** 守方应对。键是攻方的势，守方正相反 */
export const SIEGE_HOLD: Readonly<Record<'city' | 'pass', ByJu>> = {
    city: {
        advantage: ['深沟高垒，披甲督战', '兵微势弱，犹自坚守', '临危不惧，登城拒敌'],
        balance: ['凭城据守，与敌相持', '枕戈待旦，寸步不移', '严加守备，毫不松懈'],
        disadvantage: ['城坚兵众，稳守待敌', '固若金汤，有恃无恐', '以众待寡，静候来敌'],
    },
    pass: {
        advantage: ['扼守要冲，寸土不让', '兵微势弱，犹自坚守', '临危不惧，挺身拒敌'],
        balance: ['据险而守，不动如山', '枕戈待旦，寸步不移', '严加守备，毫不松懈'],
        disadvantage: ['一夫当关，万夫莫开', '固若金汤，有恃无恐', '以众待寡，静候来敌'],
    },
};
/** 野战开战 */
export const FIELD_MEET: ByJu = {
    advantage: ['势不可挡，兵锋正锐', '兵多势众，从容布阵', '旌旗蔽野，阵列如山'],
    balance: ['势均力敌，互不相让', '棋逢对手，难分伯仲', '狭路相逢，寸步不让'],
    disadvantage: ['以少敌众，毫无惧色', '敌众我寡，寸步不退', '孤军迎敌，气势不减'],
};
/** 攻下城关：攻方怎么赢、守方怎么输 */
export const TAKE_HOW: ByJu = {
    advantage: ['四面合围', '层层推进', '重兵压城'], balance: ['奋力攻坚', '前仆后继', '鏖战不休'], disadvantage: ['孤注一掷', '出奇制胜', '锐不可当'],
};
export const TAKE_LOST: ByJu = {
    advantage: ['独木难支，甘拜下风', '势孤力单，难挽颓势', '寡不敌众，无力回天'],
    balance: ['计穷力竭，难以再战', '久守疲敝，再难支撑', '苦战多时，终告失守'],
    disadvantage: ['猝不及防，一朝城破', '大意轻敌，追悔莫及', '坐拥重兵，竟失要地'],
};
/** 野战得胜：怎么赢、对面输成什么样 */
export const FIELD_HOW: ByJu = {
    advantage: ['稳扎稳打', '从容应战', '步步进逼'], balance: ['奇兵制胜', '越战越勇', '力克强敌'], disadvantage: ['殊死一战', '绝处逢生', '奋不顾身'],
};
export const FIELD_ROUT: ByJu = {
    advantage: ['节节败退', '难以招架', '渐渐不支'], balance: ['溃不成军', '阵脚大乱', '全线崩溃'], disadvantage: ['一败涂地', '兵败山倒', '土崩瓦解'],
};
/** 野战失利 */
export const FIELD_LOST: ByJu = {
    advantage: ['一着不慎，满盘皆输', '骄兵轻敌，自食其果', '大好局面，毁于一旦'],
    balance: ['难分难解，终落下风', '鏖战良久，惜败一筹', '苦战不休，功亏一篑'],
    disadvantage: ['众寡悬殊，力不从心', '兵微将寡，难以抵敌', '寡不敌众，虽败犹荣'],
};
/** 攻城失利 */
export const SIEGE_FAIL: ByJu = {
    advantage: ['强攻不克', '屡攻不下', '损兵折将'], balance: ['久攻不下', '攻坚无果', '师老兵疲'], disadvantage: ['兵力不济', '力有不逮', '后继无力'],
};
/** 六计：照这一套计在战场上的真实效果写，攻守各一套 */
export const SIX_WORDS: Readonly<Record<'attacker' | 'defender', Readonly<Record<TacticalSixSet, readonly string[]>>>> = {
    attacker: {
        gongzhan: ['士气大振，先发制人', '战鼓齐鸣，锐气倍增', '群情激奋，攻势如潮'],
        shengzhan: ['抚恤士卒，稳如磐石', '重整行伍，阵脚复振', '进退有度，守备周密'],
        dizhan: ['攻其不备，出其不意', '伏兵骤起，直捣侧后', '奇兵突至，猝然发难'],
        hunzhan: ['乱其阵脚，人心惶惶', '敌阵自扰，首尾难顾', '敌军心乱，进退失据'],
        bingzhan: ['攻心为上，敌军离心', '临阵倒戈，敌势顿减', '敌众归心，声势陡增'],
        baizhan: ['雷霆一击，重创敌军', '锋芒尽出，挫敌锐气', '力挽危局，痛击来敌'],
    },
    defender: {
        gongzhan: ['严阵以待，乘势掩杀', '鼓足士气，迎头而上', '同仇敌忾，愈战愈勇'],
        shengzhan: ['众志成城，岿然不动', '坚壁固守，滴水不漏', '阵脚稳固，守御有方'],
        dizhan: ['伺机而动，后发制人', '伏兵突起，袭敌侧后', '静待良机，一击而出'],
        hunzhan: ['虚张声势，挫其锐气', '疑兵四布，扰敌军心', '敌阵惊惶，自乱步伐'],
        bingzhan: ['分化瓦解，此消彼长', '敌众离心，反为我用', '倒戈相向，局势一变'],
        baizhan: ['请君入瓮，迎头痛击', '以守为攻，重挫敌锋', '忍而后发，势如雷霆'],
    },
};

/** 攻城开战。army 带「军」字或主将大军，guard 没有守将就空着 */
export function siegeStartLine(ju: Ju, pass: boolean, army: string, city: string, guard: string | null, pick: PickLine): string {
    const at = pass ? 'pass' : 'city', hold = SIEGE_HOLD[at][ju];
    const held = pick(`siegeHold${at}${ju}`, guard ? hold : hold.filter(t => !t.includes('督战')));   // 没有守将，谈不上督战
    const under = pass ? city.endsWith('关') ? '前' : '关前' : city.endsWith('城') ? '下' : '城下';
    const who = !guard ? '守军' : ju === 'disadvantage' ? `${guard}在此，` : guard;
    return `${pick(`siegeCome${at}${ju}`, SIEGE_COME[at][ju])}！${army}兵临${city}${under}，${pick(`siegeFact${ju}`, SIEGE_FACT[ju])}。${who}${held}！`;
}

/** 野战开战。双方念「某国的某将」，没有主将就念某国军 */
export function fieldStartLine(ju: Ju, own: string, foe: string, pick: PickLine): string {
    const word = pick(`fieldMeet${ju}`, FIELD_MEET[ju]);
    if (ju === 'advantage') return pick('fieldStartAdv', [`${own}${word}，迎面正是${foe}！`, `${word}！${own}迎上${foe}，就此开战！`]);
    if (ju === 'balance') return pick('fieldStartEven', [`${word}！${own}对上${foe}，就此开战！`, `${word}！${own}与${foe}，今日要分个高下！`]);
    return pick('fieldStartLow', [`${word}！${own}迎战${foe}的大队人马！`, `${word}！${foe}兵马多出许多，${own}竟敢列阵相迎！`]);
}

/** 攻下城关。lost 念「某国守将某某」，没有守将就空着 */
export function cityTakenLine(ju: Ju, army: string, city: string, lost: string | null, pick: PickLine): string {
    const how = pick(`takeHow${ju}`, TAKE_HOW[ju]), end = lost ? `${lost}${pick(`takeLost${ju}`, TAKE_LOST[ju])}` : '';
    if (ju === 'advantage') return `${army}${how}，攻下${city}。${end && `${end}。`}`;
    if (ju === 'balance') return `${army}${how}，终将${city}攻下！${end && `${end}。`}`;
    return `${how}！${army}以少胜多，竟将${city}攻下！${end && `${end}！`}`;
}

/** 野战得胜。steady ＝ 确实一路占先、余兵尚多，才说稳扎稳打 */
export function fieldWinLine(ju: Ju, army: string, foe: string, pick: PickLine, steady = true): string {
    const how = pick(`fieldHow${ju}${steady}`, ju === 'advantage' && !steady ? ['兵多势众', '兵强势盛'] : FIELD_HOW[ju]), rout = pick(`fieldRout${ju}`, FIELD_ROUT[ju]);
    if (ju === 'advantage') return `${army}${how}，击败${foe}。敌军${rout}，胜负已分。`;
    if (ju === 'balance') return `${army}${how}，击破${foe}！敌军${rout}，就此败阵！`;
    return `${how}！${army}以少胜多，大破${foe}！敌兵虽众，竟${rout}！`;
}

/** 野战失利 */
export function fieldLoseLine(ju: Ju, army: string, foe: string, pick: PickLine): string {
    const word = pick(`fieldLost${ju}`, FIELD_LOST[ju]);
    if (ju === 'advantage') return `${word}！${army}兵力占优，反倒败在${foe}手里！`;
    if (ju === 'balance') return `${army}与${foe}${word}，败下阵来。`;
    return `${army}${word}，这一阵败给了${foe}。`;
}

/** 攻城失利。guard 没有守将就空着 */
export function siegeFailLine(ju: Ju, army: string, city: string, guard: string | null, pick: PickLine): string {
    const word = pick(`siegeFail${ju}`, SIEGE_FAIL[ju]), by = guard ?? '守军';
    if (ju === 'advantage') return `${army}${word}，惨败于${city}！${by}以少敌多，竟将此地守住！`;
    if (ju === 'balance') return `${army}${word}，兵败${city}。${by}寸土未失。`;
    return `${army}${word}，受挫于${city}，这一阵败下阵来。`;
}

/** 用计。who 念武将或队名，elite 是他带的精锐 */
export function sixLine(six: TacticalSixSet, side: 'attacker' | 'defender', who: string, skill: string, pick: PickLine, elite = ''): string {
    const words = pick(`six${side}${six}`, SIX_WORDS[side][six]);
    return elite ? `${who}率${elite}，使出${skill}，${words}！` : pick('sixForm', [`${who}使出${skill}，${words}！`, `${who}好一计${skill}，${words}！`, `${who}令旗一展，正是${skill}，${words}！`]);
}
