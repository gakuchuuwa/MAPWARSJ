/**
 * 乱斗解说自检：假嗓子 + 假战况，用真名册、真据点跑一局局「寻将 → 随军 → 开战 → 收场」，
 * 查解说会不会说错话、抢话、冷场、翻来覆去说同一句。
 * 用法：npm run melee:commentary-check [-- 局数 种子]，加 --print 把第一局念的话全打出来。
 */
import { prepareSpeechText } from '../src/audio/GeneralSpeechNames';
import { CITY_LORE } from '../src/data/cityLore';
import { CITIES_V2 } from '../src/data/cities_v2';
import { FACTIONS } from '../src/data/factions';
import { getFactionGeneralsResolved, getFactionIdOfGeneral } from '../src/data/FactionGenerals';
import type { TacticalSixSet } from '../src/data/TacticalSkillCatalog';
import { MeleeCommentary, cityTales, factionTales, type FieldReport, type Ju, type MeleeArmy, type MeleeCity, type MeleeLive, type MeleeView, type Side } from '../src/player/MeleeCommentary';
import { CLASH, VERSES, VERSES_CITY, clashKind, titleLines, type Clime, type Outcome, type Way } from '../src/player/MeleeStorytelling';
import { pinyin } from 'pinyin-pro';
import { BEASTS, CROP_SCENES, LAND_SCENES, ROAD_SKY, SEA_SKY, TREE_SCENES, type CropKey, type Trade, type Tree } from '../src/player/MeleeScenery';
import type { Heading } from '../src/player/MeleeSurroundings';
import { generalFacts, isHorseless, losingSide, realName } from '../src/quickbattle/TournamentCommentary';
import { PACE_DOWN, PACE_UP } from '../src/quickbattle/SpeechPace';
import type { Tone } from '../src/quickbattle/TournamentCommentary';
import { TOURNAMENT_FACTION_FACTS, TOURNAMENT_FACTION_HISTORY, TOURNAMENT_GENERAL_FACTS } from '../src/quickbattle/TournamentFacts';
import type { LegionRowClass } from '../src/types/LegionRowOrder';
import type { WeatherKind } from '../src/world/environment/weatherCatalog';

const args = process.argv.slice(2).filter(a => !a.startsWith('--')).map(Number), PRINT = process.argv.includes('--print');
const ROUNDS = args[0] || 400;
let seed = args[1] || 1228;
const rnd = (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pick = <T,>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)];
const chance = (p: number): boolean => rnd() < p;

const errors = new Map<string, number>();
const fail = (what: string): void => { errors.set(what, (errors.get(what) ?? 0) + 1); };

/** 说人下场的词，与晋级赛自检同一口径 */
const DOWNFALL = /阵亡|逃|败走|遁走|[投请乞归出迫受]降(?!城)|降[服敌]|开城降|战死|身死|处死|死[于伤亡在]|败而死/;

// ── 据点掌故 ──
const cityByKey = new Map(CITIES_V2.map(c => [c.id.replace('city_', ''), c]));
const byText = new Map<string, string>();
for (const [k, t] of Object.entries(CITY_LORE)) {
    const c = cityByKey.get(k);
    if (!c) fail(`掌故的据点不存在：${k}`);
    if (t.length < 9 || t.length > 38) fail(`掌故字数不合（${t.length}）：${k} ${t}`);
    if (!/昔|曾|当年|古|当时|原是/.test(t)) fail(`掌故听不出是往事：${k} ${t}`);
    if (/古城|古都|旧都/.test(t)) fail(`掌故用了禁词：${k} ${t}`);
    if (DOWNFALL.test(t) || !/^[\u3400-\u4dbf\u4e00-\u9fff，、·]+$/.test(t) || /[，、]$/.test(t)) fail(`掌故写法不合：${k} ${t}`);
    if (c && t.startsWith(c.name)) fail(`掌故重复据点名：${k} ${t}`);
    if (byText.has(t)) fail(`两座据点用了同一句：${k} ${byText.get(t)}`);
    byText.set(t, k);
}
for (const [k, t] of [
    ...Object.entries(TOURNAMENT_FACTION_FACTS),
    ...Object.entries(TOURNAMENT_FACTION_HISTORY).flatMap(([k, v]) => v.map((s, i) => [`${k}.${i}`, s] as const)),
    ...Object.entries(TOURNAMENT_GENERAL_FACTS).flatMap(([k, v]) => v.map((s, i) => [`${k}.${i}`, s] as const)),
]) if (/古城|古都|旧都/.test(t)) fail(`掌故用了禁词：${k} ${t}`);

// ── 名册 ──
const facName = new Map<string, string>(FACTIONS.filter(f => f.id !== 'panshu').map(f => [f.id, f.name]));
const roster = [...facName.keys()].map(id => ({ id, generals: getFactionGeneralsResolved(id).filter(g => (g.factionId ?? id) === id && g.generalId).map(g => g.generalId!) })).filter(f => f.generals.length);
const factionName = (id: string): string | null => facName.get(id) ?? null;
const troops = (): number => 3000 + Math.floor(rnd() * 47000);
const army = (id: string): MeleeArmy => {
    const f = pick(roster), n = troops();
    const generals = [...f.generals].sort(() => rnd() - 0.5).slice(0, Math.max(1, Math.min(5, Math.ceil(n / 10000))));
    return { id, factionId: f.id, factionName: facName.get(f.id)!, generals, troops: n, cavalry: isHorseless(generals[0]) ? false : chance(0.7) };
};
const cityOf = (owned = true): MeleeCity => {
    const c = pick(CITIES_V2), f = owned && chance(0.85) ? pick(roster) : null;
    return { id: c.id, name: c.name, pass: c.type === 'pass', lat: c.lat, lng: c.lng, factionId: f?.id ?? null, factionName: f ? facName.get(f.id)! : null, capital: !!f && chance(0.35), guards: f ? f.generals.slice(0, 5) : [], troops: 500 + Math.floor(rnd() * 40000) };
};

// ── 假嗓子 ──
let clock = 0, speaking = false, spokenAt = 0, doneFn: (() => void) | null = null, doneAt = 0;
let lines: { at: number; text: string; fight: boolean }[] = [];
let fighting = false, talk = 0;
/** 讲法：各说了几句，最近几句闲话是哪种 */
const ways = { road: new Map<Way, number>(), fight: new Map<Way, number>() }, lastWays: Way[] = [];
const modeWays = { solo: new Map<Way, number>(), host: new Map<Way, number>() };
let sameWay = 0, wayLines = 0, current: MeleeView | null = null;
/** 句子是一两秒前备下的，念出口时已经走开几步：近几眼里有一眼对得上就行 */
let glances: NonNullable<MeleeView['march']>[] = [];
/** 沿途每一句实况，对着哪一项数据才说得 */
const part = (t: string): string => t.split('＃').sort((a, b) => b.length - a.length)[0];
type March = NonNullable<MeleeView['march']>;
const SIGHT_OF = new Map<string, (m: March) => boolean>();
for (const [tree, book] of Object.entries(TREE_SCENES)) for (const [when, list] of Object.entries(book)) for (const t of list) SIGHT_OF.set(part(t), m => !!m.trees?.includes(tree as Tree) && (when === 'any' || m.season === Number(when)));
for (const [sp, list] of Object.entries(BEASTS)) for (const t of list) SIGHT_OF.set(part(t), m => !!m.beasts?.includes(sp));
for (const [crop, four] of Object.entries(CROP_SCENES)) four.forEach((list, season) => list.forEach(t => SIGHT_OF.set(part(t), m => m.crop === crop && m.season === season)));
for (const [kind, list] of Object.entries(LAND_SCENES)) for (const t of list) SIGHT_OF.set(part(t), m => kind === 'coast' ? !!m.coast : kind === 'high' ? (m.elev ?? 0) >= 2500 : m.land === (kind === 'mountain' ? 'mountain' : 'plain'));
for (const book of [ROAD_SKY, SEA_SKY]) for (const [kind, say] of Object.entries(book)) for (const t of say.still) SIGHT_OF.set(part(t), m => m.sky === kind && m.sea === (book === SEA_SKY));
/** 各类话说了几句 */
const tags = { road: new Map<string, number>(), fight: new Map<string, number>() };
/** 战略地图上单人与随军各说了哪类话，查两路内容别串 */
const modeTags = { solo: new Map<string, number>(), host: new Map<string, number>() };
const stat = { lines: 0, chars: 0, talk: 0, time: 0, maxGapFight: 0, maxGapRoad: 0, longGap: 0, repeat: 0, max: 0 };
const names = new Set([...facName.values()].filter(n => n.length === 1));
const SOLO = names.size ? new RegExp(`(^|[，。！？])(${[...names].join('|')})(?=[的与把，])`) : null;

/** 没有骑兵的军中不许说马队、马蹄；美洲军中连探马、勒马都不许说 */
/** 这一仗真打成什么样，收场的话要对得上 */
let ended: { left: number; turned: boolean } | null = null, endedJu: Ju | null = null;
/** 每组收场对句，只该在哪种兵力对比下念 */
const VERSE_JU: Partial<Record<Outcome, Ju>> = { winLow: 'disadvantage', winHard: 'advantage', winEven: 'balance', winAdv: 'advantage', loseAdv: 'advantage' };

// ── 对句、回目须押韵 ──
/** 韵脚归类：介音不论，前后鼻音、i 与 zhi chi shi 的韵分开算 */
const rhymeOf = (line: string): { rhyme: string; tone: number } => {
    const last = pinyin(line.replace(/[，。！？：]/g, ''), { toneType: 'num', type: 'array', v: true }).at(-1)!, tone = Number(last.at(-1)), py = last.slice(0, -1);
    if (/^(zh|ch|sh|r|z|c|s)i$/.test(py)) return { rhyme: '知', tone };
    const f = py.replace(/^yu/, 'v').replace(/^yi?/, 'i').replace(/^wu?/, 'u').replace(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcs])/, '');
    const same: Record<string, string> = { ia: 'a', ua: 'a', uai: 'ai', ui: 'ei', uei: 'ei', iao: 'ao', iu: 'ou', iou: 'ou', ian: 'an', uan: 'an', van: 'an', un: 'en', iang: 'ang', uang: 'ang', iong: 'ong', uo: 'o' };
    return { rhyme: same[f] ?? f, tone };
};
for (const [book, lines] of [...Object.entries(VERSES), ['城', VERSES_CITY] as const]) for (const v of lines) {
    const halves = v.replace(/^正是：/, '').replace(/[。！]$/, '').split('，'), [a, b] = halves.map(rhymeOf);
    if (halves.length !== 2 || halves.some(h => h.length !== 7)) fail(`对句不是七言两句：${v}`);
    else if (a.rhyme !== b.rhyme || a.tone > 2 || b.tone > 2) fail(`对句不押韵（${book} ${a.rhyme}${a.tone}/${b.rhyme}${b.tone}）：${v}`);
    if (halves[0].at(-1) === halves[1]?.at(-1)) fail(`对句两个韵脚用了同一个字：${v}`);
}
for (const [x, y] of [['韩信', '项羽'], ['诸葛亮', '司马懿']]) for (const city of [null, '襄阳']) for (const t of titleLines(x, y, city)) {
    const halves = t.replace(/^.*?：/, '').replace(/。$/, '').split('，'), [a, b] = halves.map(rhymeOf);
    if (halves[0].length !== halves[1].length || a.rhyme !== b.rhyme || a.tone < 3 || b.tone > 2) fail(`回目不成对：${t}`);
}
// 交锋词：兵种名已在句里，不许再说一遍；步兵追弓骑，不能说成骑着马
for (const [kind, forms] of Object.entries(CLASH)) for (const f of forms) if (/的(战车|火器)/.test(f('甲', '乙'))) fail(`兵种说了两遍（${kind}）：${f('甲', '乙')}`);
if (clashKind('步兵', '弓骑') !== 'footChase' || CLASH.footChase.some(f => /纵马|勒|马头|拍马/.test(f('甲', '乙')))) fail('步兵追弓骑，说成骑着马');
/** 只合一个人的动作，大队人马说不得 */
const LONE = /抖一抖湿衣|紧一紧腰带|长长舒了|卷起裤脚|攥紧|心里倒静|呵一呵手|这双腿/;
const seen = new Map<string, number>(), count = (k: string): void => { seen.set(k, (seen.get(k) ?? 0) + 1); };
const MARKS: [string, RegExp][] = [
    ['改道', /搁过一边|便迎了上去。$|当即改道去寻|转寻|改了方向，要会|仍照原路|回到正路上|改道去取|转过旗号，奔|不必再去|便不停留|只得改道|来迟一步|军令忽改|却改了主意|拨转方向|中途折返|掉过头来|不再前进|收住脚步/],
    ['复国', /旧部，就此复国|而起，重树|旗号，重上城头/],
    ['添兵', /人随军|分出.+并入|自家地面，添得|出来相随/], ['先打史实', /走一遭|这一趟|他马后/], ['入伙', /正式投了|收入军中|自此一同征战/],
    ['撞船', /拦腰撞上|船头直扎进|撞个正着|狠狠撞了上去/], ['船队散阵', /船队阵势已散|各船自寻去路/], ['水上天气', /弓箭哪里还有准头|弓弦受了潮|只剩个影子|把船往近处靠|便是一个火字|疾风劲吹|水面上刮起大风/],
    ['收场·反转', /中途反叫|险些失手|先落下风|扳了回来|先占了上风|开头是.+占先|一度落在下风|先吃了亏|一度占了上风|眼看有望/],
    ['收场·惨胜', /胜是胜了|胜得并不轻松|来得何等不易|打得只余|却也拼得|也只余|来得并不便宜|守军之顽强|竟把.+攻了下来|偏偏得了|城里却也只剩|守军只余/],
    ['收场·轻取', /却是.+占尽上风|越战越顺|处处落后|已撑持不住|攻得顺手|没能久守|守得严实|已无力再攻/],
];

/** 败局已定时报大势的话。镜头推近、胜负已明，只许说这一句（2026-12-29 主人） */
const LAST_CALL = /四面围拢上来|大势已去|败局已定|再也撑不下去/;
let lastCalls = 0;

function hear(text: string): void {
    const n = current?.live;
    if (n && !n.over && n.blooded) {
        const lost = losingSide(n.troops, Math.min(...n.initial)) !== null, last = LAST_CALL.test(text);
        if (last) lastCalls++;
        if ((lost || n.closing) && !last && !text.startsWith('正是：')) fail(`败局已定，还在说战况：${text}（${n.troops.join('：')}）`);
        if (!lost && last) fail(`胜负未分，先说了大势已去：${text}（${n.troops.join('：')}）`);
    }
    for (const [k, re] of MARKS) if (re.test(text)) count(k);
    const h = current?.host, live = current?.live, riders = live ? [...live.rows.flat(), ...(live.report?.corps ?? []).flatMap(c => Object.keys(c))].some(r => r === '骑兵' || r === '弓骑' || r === '战车') : h?.cavalry !== false;
    const nohorse = live ? live.lead.every(id => !!id && isHorseless(id)) : h ? isHorseless(h.generals[0]) : !!current?.seek && isHorseless(current.seek.generalId);
    const own = commentary.lastTag === null || !['own', 'foe', 'pair', 'faction', 'foeFaction', 'city', 'capital', 'general'].includes(commentary.lastTag);
    if (own && !riders && /马队|马蹄|马鞍|征马|车马滚滚|的坐骑|快马/.test(text)) fail(`没有骑兵却说到马：${text}（宿主${current?.host ? `随军 cavalry=${current.host.cavalry}` : current?.live ? `战 rows=${JSON.stringify(current.live.rows)}` : '单人'}）`);
    if (/按下不提|单说(眼前|这)?(这)?一[程路]|单看(这|脚下)|且听下回|下回分解|下回自见|后文自有|留待后文|稍后便知/.test(text)) fail(`挑起话头没下文的废话：${text}`);
    if (nohorse && /探马|勒马|勒住|单人独骑|一人一骑|这一骑|快马加鞭|铁马|匹马|一人一马|马背|上马|(?<![放攻拿夺打])下马/.test(text)) fail(`美洲军中没有马：${text}`);
    if (ended && ended.left < 0.39 && /稳扎稳打|不出所料|稳稳取下/.test(text) || ended && ended.left < 0.39 && VERSES.winAdv.includes(text)) fail(`惨胜说成轻取：${text}`);
    if (endedJu) for (const [k, ju] of Object.entries(VERSE_JU)) if (VERSES[k as Outcome].includes(text) && ju !== endedJu) fail(`对句与兵力对不上（${endedJu}）：${text}`);
    if (h && LONE.test(text)) fail(`大队人马说成一个人：${text}`);
    if (!h && /这一骑的?(坐骑|脚|快马)/.test(text)) fail(`单人的话不通：${text}`);
    if (ended?.turned && /稳扎稳打|不出所料|稳稳取下/.test(text)) fail(`有过反转却说成稳胜：${text}`);
    if (ended && ended.left > 0.66 && /只在毫厘|略胜一筹|终究胜过一筹|终究差了一筹|苦战一场/.test(text)) fail(`轻取说成险胜：${text}`);
    stat.lines++;
    stat.chars += text.length;
    stat.max = Math.max(stat.max, text.length);
    if (/undefined|null|NaN|\[object|[A-Za-z0-9]|[（）()]|，，|。。|，。|、。|！。|军军|的的/.test(text)) fail(`句子有脏东西：${text}`);
    if (DOWNFALL.test(text)) fail(`说了人的下场：${text}`);
    if (!/[。！？]$/.test(text)) fail(`句尾没收住：${text}`);
    if (text.length > 96) fail(`一句太长（${text.length}）：${text}`);
    if (SOLO?.test(text)) fail(`单字势力名听不清：${text}`);
    if (/[＃◎]/.test(text)) fail(`名字没填进去：${text}`);
    if (current && !current.live && !current.fighting) {
        const m = current.march;
        if (!current.host && current.seek && /大军(?:取道|行至|经过|绕|沿|此刻|正|途经|行入|已)|队中|马队|旗影/.test(text)) fail(`一人一骑却说成大军：${text}`);
        if (!current.host && /＃|前队|后队|人人|个个|旗号|探马/.test(text) && /这一骑/.test(text)) fail(`一人一骑却说成一队人：${text}`);
        if (m && commentary.lastTag !== 'event') for (const [bit, ok] of SIGHT_OF) if (text.includes(bit) && !glances.some(ok)) fail(`景物与当地对不上：${text}`);
    }
    if (!prepareSpeechText(text)) fail(`读音替换后没字了：${text}`);
    if (/(今年|时值|眼下是公元)/.test(text)) fail(`报了眼下的年份：${text}`);
}

let lastPace: number | null = null;
const paces = { fight: [] as number[], road: [] as number[] };
const voice = {
    ready: () => !speaking,
    speak: (text: string, tone: Tone, done: () => void) => {
        if (speaking) fail(`抢话：${text}`);
        // 语速：阵上快、路上慢，挨着的两句只许一点一点变
        const pace = tone.pace ?? tone.rate, slack = 0.005, was = lastPace;
        if (was !== null && (pace > was + PACE_UP + slack || pace < was - PACE_DOWN - slack)) fail(`语速突变：${was}→${pace}：${text}`);
        lastPace = pace;
        const run = fighting ? paces.fight : paces.road;
        run.push(pace);
        hear(text);
        const book2 = fighting ? tags.fight : tags.road, tag = commentary.lastTag ?? (commentary.lastWay ? '起行说明' : '军情');
        book2.set(tag, (book2.get(tag) ?? 0) + 1);
        if (!fighting && current) {
            const book3 = current.host ? modeTags.host : current.seek ? modeTags.solo : null;
            if (book3) book3.set(tag, (book3.get(tag) ?? 0) + 1);
        }
        const way = commentary.lastWay;
        if (way) {
            const book = fighting ? ways.fight : ways.road;
            book.set(way, (book.get(way) ?? 0) + 1);
            if (!fighting && current) {
                const book3 = current.host ? modeWays.host : current.seek ? modeWays.solo : null;
                if (book3) book3.set(way, (book3.get(way) ?? 0) + 1);
            }
            wayLines++;
            if (lastWays.length === 2 && lastWays.every(w => w === way)) sameWay++;
            lastWays.push(way);
            if (lastWays.length > 2) lastWays.shift();
        }
        for (const [k, re] of MARKS) if (process.argv.includes('--new') && re.test(text)) console.log(`【${k}】${text}`);
        const again = lines.findLast(l => l.text === text);
        if (again && clock - again.at < 600_000) { stat.repeat++; if (clock - again.at < 120_000) fail(`两分钟内一字不差又说一遍：${text}`); }
        if (lines.length) {
            const gap = clock - spokenAt;
            if (fighting) stat.maxGapFight = Math.max(stat.maxGapFight, gap); else { stat.maxGapRoad = Math.max(stat.maxGapRoad, gap); if (gap > 30_000) stat.longGap++; }
        }
        lines.push({ at: clock, text, fight: fighting });
        speaking = true;
        const ms = 600 + text.length * 215 / (tone.pace ?? tone.rate);
        talk += ms;
        doneFn = done;
        doneAt = clock + ms;
        if (PRINT) console.log(`${String(Math.floor(clock / 1000)).padStart(5)}秒 ${fighting ? '战' : '路'} ${text}`);
    },
    prefetch: (text: string) => { if (!text) fail('预先合成了空句'); },
};

let commentary = new MeleeCommentary(voice, factionName, () => clock, rnd);
const step = (view: MeleeView): void => {
    clock += 400;
    if (speaking && clock >= doneAt) { speaking = false; spokenAt = clock; doneFn?.(); }
    fighting = !!view.live && !view.live.over;
    current = view;
    glances = view.march ? [...glances.slice(-5), view.march] : [];
    commentary.update(view);
};
let around: MeleeCity[] = [];
const run = (sec: number, view: () => MeleeView): void => { for (let t = 0; t < sec * 1000; t += 400) step(view()); };
const base = (v: Partial<MeleeView>): MeleeView => ({ hush: false, classic: null, seek: null, host: null, goal: null, near: [], around, capital: null, fighting: false, live: null, ...v });

const SIX: TacticalSixSet[] = ['shengzhan', 'dizhan', 'gongzhan', 'hunzhan', 'bingzhan', 'baizhan'];
const ROWS: LegionRowClass[][] = [['infantry', 'cavalry', 'archer'], ['cavalry', 'cavalry', 'horseArcher'], ['elephant', 'infantry', 'archer']] as LegionRowClass[][];
const SKY: (WeatherKind | null)[] = [null, null, null, 'MONSOON_SQUALL', 'DRIZZLE_MIST', 'SEA_FOG', 'SNOW', 'BLIZZARD', 'SANDSTORM', 'GALE'];
const other = (f: Side): Side => (1 - f) as Side;
let battle = 0;
const CLASSES: LegionRowClass[] = ['步兵', '骑兵', '弓手', '弩手', '战象', '弓骑', '投掷', '战车', '火器'];
const HEADS: Heading[] = ['东', '东南', '南', '西南', '西', '西北', '北', '东北'];
const TREE_LIST = Object.keys(TREE_SCENES) as Tree[], CROP_LIST = Object.keys(CROP_SCENES) as CropKey[], BEAST_LIST = Object.keys(BEASTS);
const TRADE_LIST: Trade[] = ['nomadic_steppe', 'ranch', 'nomadic_oasis', 'highland_pastoral', 'forest_hunting', 'forest_logging', 'maritime_fishing', 'mining_foraging'];

/** 打一场：兵力随机此消彼长，攻守各按武将一路路上 */
function fight(host: MeleeArmy, foe: MeleeArmy, city: MeleeCity | null, view: (live: MeleeLive | null) => MeleeView): Side {
    const sea = !city && chance(0.2), mine: Side = chance(0.75) ? 0 : 1, sides = mine ? [foe, host] : [host, foe];
    const total = sides.map(s => s.troops) as [number, number], left: [number, number] = [...total];
    const behind = [false, false];
    const lineup = sides.map(s => sea ? s.generals.slice(0, 1) : s.generals) as [string[], string[]];
    const live: MeleeLive = {
        key: `${sea ? 'sea' : 'land'}${++battle}`, sea, city: city && { id: city.id, name: city.name }, mine, deployLeft: sea ? 0 : 5, blooded: false, over: false,
        troops: [...left], initial: total, names: [sides[0].factionName, sides[1].factionName], factionIds: [sides[0].factionId, sides[1].factionId],
        lead: [lineup[0][0] ?? null, lineup[1][0] ?? null], lineup, out: [1, 1], fallen: [[], []], gate: false, casts: [0, 0], lastSix: [null, null], lastSkill: ['', ''],
        weather: pick(SKY), rows: sea ? [[], []] : [pick(ROWS), pick(ROWS)], engines: [city ? 2 : 0, 0],
        ...sea ? { fleet: { phase: 'approach' as const, ships: [12, 12] as [number, number], flagDown: [false, false] as [boolean, boolean], upwind: 0 as Side, sunk: [0, 0] as [number, number], taken: [0, 0] as [number, number], afire: [0, 0] as [number, number], locked: 0, flagHp: [1, 1] as [number, number] } } : {},
    };
    const arms = [0, 1].map(() => [...CLASSES].sort(() => rnd() - 0.5).slice(0, 3));
    const killed = [new Map<string, number>(), new Map<string, number>()];
    /** 照兵力编一份战场点数 */
    const report = (): FieldReport => {
        const was = live.report, on = ([0, 1] as const).map(f => Math.min(10000, live.troops[f]));
        const corps = ([0, 1] as const).map(f => Object.fromEntries(arms[f].map((c, i) => [c, Math.round(on[f] * [0.5, 0.3, 0.2][i])]).filter(([, n]) => n as number > 100))) as FieldReport['corps'];
        const keep = <T,>(old: T | undefined, p: number, make: () => T): T => old === undefined || chance(p) ? make() : old;
        const clash = ([0, 1] as const).flatMap(f => (Object.entries(corps[f]) as [LegionRowClass, number][]).map(([by, n]) => ({ f, by, on: pick(Object.keys(corps[other(f)]).length ? Object.keys(corps[other(f)]) : ['步兵']) as LegionRowClass, men: Math.round(n * rnd()) }))).sort((a, b) => b.men - a.men);
        return {
            corps, clash: keep(was?.clash, 0.2, () => clash),
            flank: keep(was?.flank, 0.015, () => [chance(0.2) ? 600 : 0, chance(0.2) ? 600 : 0]), hunt: keep(was?.hunt, 0.015, () => [chance(0.15) ? 500 : 0, chance(0.15) ? 500 : 0]),
            regroup: keep(was?.regroup, 0.015, () => [pick(['forming', 'advance', null, null, null]), pick(['forming', 'advance', null, null, null])]),
            front: city ? null : 0.5 + (live.troops[0] / Math.max(1, live.troops[0] + live.troops[1]) - 0.5) * 0.6, gap: live.blooded ? null : 900 * rnd(),
            wings: city ? null : keep(was?.wings, 0.05, () => [rnd(), rnd()]), guard: [Math.round(on[0] * 0.08), Math.round(on[1] * 0.08)],
            slain: ([0, 1] as const).map(f => lineup[f].slice(0, live.out[f]).map(id => ({ id, men: killed[f].get(id) ?? 0 })).sort((a, b) => b.men - a.men)) as FieldReport['slain'],
            walls: city ? { gate: live.gate ? 0 : Math.max(0.02, (live.troops[1] / total[1] - 0.6) / 0.4), towers: Math.ceil(4 * live.troops[1] / total[1]), underFire: 400, atGate: live.gate ? 0 : Math.round(rnd() * 900), inside: live.gate ? Math.round(on[0] * 0.5) : 0 } : null,
        };
    };
    // 每一步都给新快照，和真战场一样
    let snap: MeleeLive = structuredClone(live);
    const slow = pick([0.35, 0.6, 1]), rate = [slow * (0.004 + rnd() * 0.008), slow * (0.004 + rnd() * 0.008)], strong = chance(0.3) ? pick([0, 1]) : -1;
    run(12, () => { live.deployLeft = Math.max(0, live.deployLeft - 0.4); if (!sea) live.report = report(); snap = structuredClone(live); return view(snap); });
    for (let i = 0; i < 1500 && left[0] > 0 && left[1] > 0; i++) {
        live.blooded = true;
        for (const f of [0, 1] as const) if (left[f] < left[other(f)] * 0.8) behind[f] = true;
        if (sea && chance(0.004)) live.weather = pick(SKY);
        for (const f of [0, 1] as const) {
            if (left[other(f)] <= 0) break;   // 一方已打光就收场，不许两边同时归零还算谁赢
            if (chance(0.02)) rate[f] = slow * (0.003 + rnd() * 0.012);
            const cut = Math.min(left[f], total[f] * rate[f] * rnd() * (f === strong ? 0.25 : 1)), hero = live.lead[f ? 0 : 1];
            left[f] -= cut;
            if (hero) killed[f ? 0 : 1].set(hero, (killed[f ? 0 : 1].get(hero) ?? 0) + Math.round(cut));
            live.troops[f] = Math.round(left[f]);
            const gone = Math.floor((1 - left[f] / total[f]) * lineup[f].length + 0.15);
            if (!sea && live.out[f] < lineup[f].length && live.out[f] <= gone) live.out[f]++;
            const next = live.fallen[f].length;
            if (next < live.out[f] - 1 && chance(0.05)) { live.fallen[f].push(lineup[f][next]); live.lead[f] = lineup[f][next + 1] ?? null; }
            if (chance(0.01)) { live.casts[f]++; live.lastSix[f] = pick(SIX); live.lastSkill[f] = pick(['声东击西', '釜底抽薪', '反客为主', '以逸待劳', '擒贼擒王', '苦肉计']); }
        }
        if (city && !live.gate && left[1] < total[1] * 0.6) live.gate = true;
        if (live.fleet) {
            const r = Math.min(left[0] / total[0], left[1] / total[1]);
            live.fleet.phase = r > 0.9 ? 'exchange' : r > 0.3 ? 'melee' : 'rout';
            if (r < 0.4) live.fleet.flagDown[left[0] < left[1] ? 0 : 1] = true;
            if (chance(0.004)) live.fleet.upwind = (1 - live.fleet.upwind!) as Side;
            for (const f of [0, 1] as const) {
                const n = Math.max(1, Math.ceil(12 * left[f] / total[f]));
                live.fleet.sunk![f] += Math.max(0, live.fleet.ships[f] - n);
                live.fleet.ships[f] = n;
                if (chance(0.01)) live.fleet.taken![f]++;
                if (chance(0.05)) live.fleet.afire![f] = Math.min(n, Math.floor(rnd() * 4));
                live.fleet.flagHp![f] = left[f] / total[f];
            }
            for (const f of [0, 1] as const) if (chance(0.02)) (live.fleet.rams ??= [0, 0])[f]++;
            live.fleet.broken = r < 0.3 ? left[0] < left[1] ? 0 : 1 : null;
            live.fleet.locked = live.fleet.phase === 'melee' ? 1 + Math.floor(rnd() * 3) : 0;
        } else live.report = report();
        live.closing = !sea && Math.min(...left) < 40;
        snap = structuredClone(live);
        step(view(snap));
    }
    live.over = true;
    snap = structuredClone(live);
    run(6, () => view(snap));
    const winner: Side = left[0] > left[1] ? 0 : 1;
    ended = { left: left[winner] / total[winner], turned: behind[winner] && total[winner] > total[other(winner)] * 0.67 };
    return winner === mine ? 0 : 1;   // 0 ＝ 跟着的这一方胜
}

for (let r = 0; r < ROUNDS; r++) {
    const host = army(`h${r}`), at = cityOf(), start = clock, said = lines.length;
    const clime = pick<Clime>(['temperate', 'south', 'steppe', 'desert', 'jungle', 'hot', 'plateau', 'med', 'plain']), season = Math.floor(rnd() * 4) as 0 | 1 | 2 | 3;
    const soloNear: MeleeView['near'] = [
        { kind: 'mountain', name: `${at.name}山`, km: 9 },
        { kind: 'river', name: `${at.name}河`, km: 8 },
        { kind: 'wonder', name: `${at.name}奇观`, km: 5 },
    ];
    /** 走一程：路一步步短下去，四周隔一阵一换 */
    const road = (sea = false, leftKm = 40 + rnd() * 900): (() => MeleeView['march']) => {
        let left = leftKm, now: MeleeView['march'] = null;
        const pace = leftKm / (60 + rnd() * 60) * 0.4;
        return () => {
            left = Math.max(5, left - pace);
            if (now && !chance(0.01)) return now = { ...now, leftKm: left, crossed: chance(0.004) ? pick(['黄河', '渭河', '尼罗河']) : null };
            const deep = chance(0.3), land = pick(['plain', 'plain', 'mountain'] as const), afloat = sea && !chance(0.15);
            return now = { season, clime, sea: afloat, leftKm: left, heading: pick(HEADS), land: afloat ? null : land, elev: afloat ? null : rnd() * 3500, wood: afloat ? null : deep ? 'deep' : pick(['thin', 'open'] as const),
                trees: afloat || !deep && chance(0.5) ? [] : [pick(TREE_LIST), pick(TREE_LIST)], beasts: Array.from({ length: 5 }, () => pick(BEAST_LIST)).filter(b => !afloat || ['HAWK', 'FALCON'].includes(b)), crop: afloat || deep || land === 'mountain' || chance(0.4) ? null : pick(CROP_LIST),
                trade: afloat || chance(0.5) ? null : { kind: pick(TRADE_LIST), city: cityOf().name }, coast: chance(0.2), river: afloat || chance(0.8) ? null : pick(['黄河', '长江', '幼发拉底河']), crossed: null, sky: chance(0.25) ? pick(SKY.filter((k): k is WeatherKind => !!k)) : null };
        };
    };
    /** 左近的别路人马 */
    const others = Array.from({ length: 3 }, (_, i) => ({ army: army(`n${r}${i}`), km: 20 + rnd() * 95, bearing: pick(HEADS), fighting: chance(0.2), closing: chance(0.3) }));
    talk = 0;
    // 寻将
    const ride = road();
    run(20 + rnd() * 40, () => base({ seek: { generalId: host.generals[0], city: at }, march: ride(), near: soloNear }));
    if (chance(0.3)) run(15, () => base({ seek: { generalId: host.generals[0], city: null }, march: ride(), near: soloNear }));
    const capital = cityOf();
    if (chance(0.2)) commentary.note({ k: 'restore', own: host.factionName, foe: facName.get(pick(roster).id) ?? null, lead: host.generals[0], city: at.name });
    for (let leg = 0; leg < 3; leg++) {
        // 行军
        const vsArmy = chance(0.35), foe = army(`f${r}${leg}`), goal = vsArmy ? null : cityOf(), a = host.troops, ownCity = goal && chance(0.1);
        if (goal && ownCity) Object.assign(goal, { factionId: host.factionId, factionName: host.factionName });
        if (goal?.factionId) { foe.factionId = goal.factionId; foe.factionName = goal.factionName!; foe.generals = goal.guards; }
        let near: MeleeCity | null = null;
        const way = road(chance(0.15));
        const march = (live: MeleeLive | null = null, inFight = false): MeleeView => {
            if (chance(0.01)) near = chance(0.6) ? cityOf() : null;
            const tacticMarch = !!live && !live.sea && !live.over && !live.blooded && live.deployLeft <= 0;
            const nearList = near && (tacticMarch || (!live && !inFight))
                ? [{ kind: near.pass ? 'pass' as const : 'city' as const, name: near.name, site: near, km: 5 }]
                : [];
            return base({ host: { ...host }, goal: { city: goal, army: vsArmy ? foe : null }, near: nearList, capital, live, fighting: inFight, march: live || inFight ? null : way(), others: live || inFight ? [] : others });
        };
        run(25 + rnd() * 70, () => march());
        // 半路改道：目标忽然换一处，走一阵再换回来；旧城有时已归自家或叫别人先得
        if (chance(0.5)) {
            const heads = [cityOf(), cityOf(), null], fo = [army(`t${r}${leg}`), army(`u${r}${leg}`)], first = goal;
            const owner = chance(0.4) ? host.factionId : chance(0.4) ? pick(roster).id : first?.factionId ?? null;
            for (const g of heads) {
                const to = g ? { city: g, army: null } : { city: null, army: pick(fo) };
                if (g && chance(0.15)) Object.assign(g, { factionId: host.factionId, factionName: host.factionName });
                const n = lines.length, was = seen.get('改道') ?? 0;
                run(3 + rnd() * 40, () => ({ ...march(), goal: to, ownerOf: (id) => id === first?.id ? owner : null }));
                if (lines.length > n + 3 && (seen.get('改道') ?? 0) === was) count('换了去处没说改道');
            }
        }
        if (chance(0.5)) {
            const from = [cityOf().name, cityOf().name].slice(0, chance(0.4) ? 2 : 1);
            for (const name of from) { const men = 300 + Math.floor(rnd() * 6000); host.troops += men; commentary.note({ k: 'resupply', own: host.factionName, lead: host.generals[0], city: name, men }); }
            run(20, () => march());
        }
        if (goal && chance(0.08)) commentary.note({ k: 'wait', lead: host.generals[0], name: '主将' });
        if (chance(0.04)) commentary.note({ k: 'hunger', own: host.factionName, lead: host.generals[0] });
        around = Array.from({ length: 6 }, () => ({ ...cityOf(), km: 5 + rnd() * 110, bearing: pick(HEADS) }));
        const odds = host.troops / foe.troops, ju: Ju = odds > 1.5 ? 'advantage' : odds < 0.67 ? 'disadvantage' : 'balance', own = host.factionName, lead = host.generals[0], guard = goal?.guards[0] ?? null;
        endedJu = ju;
        const enemy = goal ? goal.factionName : foe.factionName;
        if (ownCity) continue;
        if (goal && chance(0.1)) { commentary.note({ k: 'yield', own, foe: enemy, foeId: goal.factionId, city: goal.name }); run(15, () => march()); continue; }
        commentary.note(goal ? { k: 'siege', own, city: goal.name, pass: goal.pass, ju, lead, foe: enemy, guard } : { k: 'field', own, foe: foe.factionName, ju, lead, foeLead: foe.generals[0] ?? null });
        run(3, () => march(null, true));
        if (chance(0.2)) commentary.note({ k: 'join', own: facName.get(pick(roster).id)!, lead: pick(pick(roster).generals), attack: chance(0.5), city: goal?.name ?? '洛阳' });
        ended = null;
        let win: Side = chance(0.6) ? 0 : 1;
        if (chance(0.8)) win = fight(host, foe, goal, (live) => march(live, true));
        else { commentary.note({ k: 'skill', lead, skill: '背水一战' }); run(20, () => march(null, true)); }
        const told = chance(0.92), before = lines.length;
        if (told) {
            if (chance(0.03)) commentary.note({ k: 'draw', own, foe: enemy ?? '敌军' });
            else if (goal) commentary.note(win === 0 ? { k: 'taken', own, foe: enemy, foeId: goal.factionId, city: goal.name, ju, guard } : { k: 'siegeFail', own, city: goal.name, ju, guard });
            else commentary.note({ k: 'fieldEnd', win: win === 0, own, foe: foe.factionName, ju, foeLead: foe.generals[0] ?? null });
        }
        run(30, () => march());
        if (lines.length === before) fail('打完一场却没有报结果');
        ended = null;
        host.troops = Math.max(2000, a - 1000);
    }
    // 史实战役：先随名将带的 2 万人去打，打完正式入伙，大军来会。不许说成散伙、换帅或另投一家
    if (host.generals.length > 1 && chance(0.3)) {
        const band: MeleeArmy = { ...host, id: `${host.id}b`, generals: [host.generals[0]], troops: 20000, band: true }, name = realName(band.generals[0]);
        let n = lines.length;
        run(8, () => base({}));
        run(25, () => base({ host: band }));
        const before = lines.slice(n).map(l => l.text).join('');
        if (name && !/走一遭|这一趟|他马后/.test(before)) fail(`随名将去打史实战役却没说：${before}`);
        n = lines.length;
        run(2, () => base({}));
        run(25, () => base({ host: { ...band, id: `${host.id}c`, generals: [...host.generals], troops: 45000, band: undefined } }));
        const said = lines.slice(n).map(l => l.text).join('');
        if (/到此散了|就此散去|不枉走这一遭|投到|欣然收留|自此便随|接过帅旗/.test(said)) fail(`史实战役打完入伙，却说成散伙、换帅或另投：${said}`);
        else if (name && !/正式投了|收入军中|自此一同征战/.test(said)) fail(`史实战役打完入伙却没说：${said}`);
    }
    if (chance(0.1)) commentary.note({ k: 'starved', own: host.factionName, lead: host.generals[0] });
    run(20, () => base({}));
    stat.talk += talk;
    stat.time += clock - start;
    if (lines.length - said < 10) fail(`一局只说了${lines.length - said}句`);
    if (PRINT) break;
    if (chance(0.05)) { commentary.stop(); run(4, () => base({ hush: true })); }
}

// 暂停、长段播报时必须闭嘴
{
    run(30, () => base({ hush: true }));
    const n = lines.length;
    commentary.note({ k: 'draw', own: '魏国', foe: '赵国' });
    run(20, () => base({ hush: true }));
    if (lines.length !== n) fail('该闭嘴时还在说');
}

/** 某家头一位有名有姓、出身无误的武将 */
function generalsOfFaction(f: string): string {
    return getFactionGeneralsResolved(f).map(g => g.generalId).find(id => realName(id) && getFactionIdOfGeneral(id) === f)!;
}

// 随军转单人：还在队里的随军掌故不能跨档念出来
{
    let t = 0, finish: (() => void) | null = null, freeAt = 0;
    const log: string[] = [];
    const v = new MeleeCommentary({
        ready: () => t >= freeAt,
        prefetch: () => {},
        speak: (text, tone, done) => { log.push(text); finish = done; freeAt = t + 600 + text.length * 215 / (tone.pace ?? tone.rate); },
    }, factionName, () => t, () => 0.1);
    const step = (ms: number, view: MeleeView): void => {
        for (let i = 0; i < ms; i += 400) {
            t += 400;
            if (finish && t >= freeAt) { const f = finish; finish = null; f(); }
            v.update(view);
        }
    };
    const home = army('switch_host');
    const raw = CITIES_V2.find(c => c.id === 'city_luoyang')!;
    const door = { id: raw.id, name: raw.name, pass: false, lat: raw.lat, lng: raw.lng, factionId: 'switch_enemy', factionName: '敌国', capital: false, guards: [], troops: 5000 };
    const hostView: MeleeView = { hush: false, classic: null, seek: null, host: home, goal: { city: door, army: null }, near: [], around: [], capital: null, fighting: false, live: null };
    step(1600, hostView);   // 换去处时压下的城史掌故从 1.2 秒后才到点；这一眼只说走先前攒下的句子
    const soloView: MeleeView = { ...hostView, host: null, goal: null };
    const n = log.length;
    step(15_000, soloView);
    if (log.length !== n) fail(`随军转单人后还念了旧话：${log.slice(n).join('｜')}`);
}

// 单骑去投人，半路换了一位：要交代原来那位没投成
{
    let t = 0, finish: (() => void) | null = null, freeAt = 0;
    const log: string[] = [];
    const v = new MeleeCommentary({
        ready: () => t >= freeAt, prefetch: () => {},
        speak: (text, tone, done) => { log.push(text); finish = done; freeAt = t + 600 + text.length * 215 / (tone.pace ?? tone.rate); },
    }, factionName, () => t, () => 0.1);
    const raw = CITIES_V2.find(c => c.id === 'city_hanzhong')!;
    const at: MeleeCity = { id: raw.id, name: raw.name, pass: false, lat: raw.lat, lng: raw.lng, factionId: 'shu', factionName: factionName('shu')!, capital: false, guards: [], troops: 20000 };
    const ride = (generalId: string | null): void => {
        for (let i = 0; i < 40; i++) {
            t += 400;
            if (finish && t >= freeAt) { const f = finish; finish = null; f(); }
            v.update({ hush: false, classic: null, seek: generalId ? { generalId, city: at } : null, host: null, goal: null, near: [], around: [], capital: null, fighting: false, live: null });
        }
    };
    ride('langzhou_zhangfei'); ride(null); ride('huizhou_zhugeliang');
    if (!log[0]?.includes('张飞')) fail(`没说要找张飞：${log.join('｜')}`);
    if (!log.some(x => x.includes('张飞') && x.includes('诸葛亮'))) fail(`换了人没交代：${log.join('｜')}`);
    console.log(`半路换人：${log.find(x => x.includes('张飞') && x.includes('诸葛亮'))}`);
}

// 势力不能说错：半路上城换了主人要改口；守将念他自己的势力，不念占了城的新主
{
    let t = 0, finish: (() => void) | null = null, freeAt = 0;
    const log: string[] = [];
    const v = new MeleeCommentary({
        ready: () => t >= freeAt, prefetch: () => {},
        speak: (text, tone, done) => { log.push(text); finish = done; freeAt = t + 600 + text.length * 215 / (tone.pace ?? tone.rate); },
    }, factionName, () => t, () => 0.1);
    const step = (ms: number, view: MeleeView): void => {
        for (let i = 0; i < ms; i += 400) {
            t += 400;
            if (finish && t >= freeAt) { const f = finish; finish = null; f(); }
            v.update(view);
        }
    };
    const [fa, fb, fc] = ['caowei', 'shu', 'xichu'], [A, B, C] = [fa, fb, fc].map(f => factionName(f)!);
    const lead = generalsOfFaction(fa), guard = generalsOfFaction(fb), raw = CITIES_V2.find(c => c.id === 'city_luoyang')!;
    const door = (f: string, n: string): MeleeCity => ({ id: raw.id, name: raw.name, pass: false, lat: raw.lat, lng: raw.lng, factionId: f, factionName: n, capital: false, guards: [], troops: 5000 });
    const host: MeleeArmy = { id: 'shift', factionId: fa, factionName: A, generals: [lead], troops: 20000 };
    const view = (c: MeleeCity): MeleeView => ({ hush: false, classic: null, seek: null, host, goal: { city: c, army: null }, near: [], around: [], capital: null, fighting: false, live: null });
    step(1200, view(door(fb, B)));
    const n = log.length;
    step(30_000, view(door(fc, C)));
    const after = log.slice(n);
    if (!after.some(x => x.includes(C) && x.includes(raw.name))) fail(`城半路换了主人却没改口：${after.join('｜')}`);
    if (after.some(x => new RegExp(`${raw.name}.*(?:归|在)${B}|${B}的${raw.name}`).test(x))) fail(`城已换主还报旧主：${after.join('｜')}`);
    const live: MeleeLive = {
        key: 'home', sea: false, city: { id: raw.id, name: raw.name }, mine: 0, deployLeft: 6, blooded: false, over: false, names: [A, C], troops: [20000, 20000], initial: [20000, 20000],
        factionIds: [fa, fc], lead: [lead, guard], lineup: [[lead], [guard]], out: [1, 1], fallen: [[], []], gate: false, casts: [0, 0], lastSix: [null, null], lastSkill: ['', ''], weather: null, rows: [['步兵'], ['步兵']], engines: [0, 0],
    } as unknown as MeleeLive;
    const m = log.length;
    step(40_000, { ...view(door(fc, C)), fighting: true, live });
    const told = log.slice(m);
    if (!told.some(x => x.includes(B)) || told.some(x => x.includes(C) || /旧将|新主/.test(x))) fail(`守将没念自己的势力：${told.join('｜')}`);
    const k = log.length;
    step(40_000, view({ ...door(fc, C), id: 'home-goal', guards: [guard] }));
    const road = log.slice(k).filter(x => x.includes(realName(guard)!));
    if (!road.some(x => x.includes(`${B}的${realName(guard)}`)) || road.some(x => x.includes(`${C}的${realName(guard)}`))) fail(`路上没念守将自己的势力：${log.slice(k).join('｜')}`);
    // 刚打下的城又丢了，半路掉头：说清是回去夺城
    const other = { ...door(fc, C), id: 'next-goal', name: '长安' };
    step(4000, view(door(fc, C)));
    v.note({ k: 'taken', own: A, foe: C, foeId: fc, city: raw.name, ju: 'advantage', guard: null });
    step(30_000, view(other));
    const q = log.length;
    step(20_000, view(door(fb, B)));
    const turned = log.slice(q).find(x => x.includes(raw.name) && x.includes(B) && /夺/.test(x));
    if (!turned) fail(`回头夺城没说缘故：${log.slice(q).join('｜')}`);
    console.log(`回头夺城：${turned}`);
    const v0 = log.length;
    step(20_000, { ...view(door(fc, C)), fighting: true, classic: { id: 'x', name: '某地之战', generals: [lead, guard] }, live: { ...live, key: 'classic' } });
    if (!log.slice(v0).some(x => x.includes(C)) || log.slice(v0).some(x => x.includes(B))) fail(`史实战役的势力被改了：${log.slice(v0).join('｜')}`);
    // 没掌过帅的败阵，不能说帅旗易手；掌帅的败阵才说谁接掌
    const trio = roster.find(f => f.generals.filter(id => realName(id)).length >= 3 && f.id !== fc)!, [g1, g2, g3] = trio.generals.filter(id => realName(id));
    const change = /接掌|改由|转听|接过/, war = (l: string, ...fallen: string[]): MeleeView => ({ ...view(door(fc, C)), fighting: true, live: { ...live, key: 'flag', deployLeft: 0, blooded: true, names: [factionName(trio.id)!, C], factionIds: [trio.id, fc], lead: [l, guard], lineup: [[g1, g2, g3], [guard]], out: [3, 1], fallen: [fallen, []] } });
    const beaten = (v: MeleeView, who: string): string[] => { const from = log.length; step(25_000, v); return log.slice(from).filter(x => x.includes(realName(who)!) && /败下阵来|力战不敌|败阵|苦战不支/.test(x)); };
    step(20_000, war(g1));
    const moved = beaten(war(g3, g1), g1), kept = beaten(war(g3, g1, g2), g2);
    if (moved.length !== 1 || !change.test(moved[0]) || !moved[0].includes(realName(g3)!)) fail(`掌帅的败阵没说谁接掌：${moved.join('｜')}`);
    if (kept.length !== 1 || change.test(kept[0]) || !kept[0].includes(realName(g3)!)) fail(`没掌过帅的败阵说成了帅旗易手：${kept.join('｜')}`);
    console.log(`帅旗：${moved[0]}｜${kept[0]}`);
    console.log(`势力对账：${after.find(x => x.includes(C))}｜${road[0]}｜${told.find(x => x.includes(B))}`);
}

if (stat.repeat > stat.lines * 0.01) fail(`十分钟内重样太多：${stat.repeat}句`);
if (stat.maxGapFight > 30_000) fail(`战场上冷场${Math.round(stat.maxGapFight / 1000)}秒`);

const have = CITIES_V2.filter(c => cityTales({ id: c.id, lat: c.lat, lng: c.lng }, factionName).length).length;
const allGenerals = [...new Set(roster.flatMap(f => f.generals))].filter(id => realName(id));
console.log(`念了${stat.lines}句，平均${(stat.chars / stat.lines).toFixed(1)}字，最长${stat.max}字；开口占${(100 * stat.talk / stat.time).toFixed(0)}%；战场最长静默${(stat.maxGapFight / 1000).toFixed(0)}秒，路上${(stat.maxGapRoad / 1000).toFixed(0)}秒（超过三十秒的${stat.longGap}次）；十分钟内重样${stat.repeat}句（${(100 * stat.repeat / stat.lines).toFixed(1)}%）`);
const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / a.length;
console.log(`败局已定报大势 ${lastCalls} 句`);
if (!lastCalls) fail('败局已定，一句大势也没报');
console.log(`语速：阵上平均${mean(paces.fight).toFixed(2)}，路上平均${mean(paces.road).toFixed(2)}；全程${Math.min(...paces.road, ...paces.fight)}～${Math.max(...paces.road, ...paces.fight)}`);
if (mean(paces.fight) < mean(paces.road) + 0.05) fail('阵上念得不比路上快');
console.log(`据点有话可讲 ${have}/${CITIES_V2.length}；势力有来历 ${roster.filter(f => factionTales(f.id).length).length}/${roster.length}；武将有掌故 ${allGenerals.filter(id => generalFacts(id).length).length}/${allGenerals.length}`);
for (const [scope, book] of Object.entries(tags)) {
    const all = [...book.values()].reduce((a, b) => a + b, 0), lore = ['own', 'foe', 'pair', 'faction', 'foeFaction', 'city', 'capital', 'general', 'around'].reduce((n, k) => n + (book.get(k) ?? 0), 0);
    console.log(`${scope === 'road' ? '赶路' : '交锋'}说些什么（闲话里掌故占${(100 * lore / Math.max(1, all - (book.get('军情') ?? 0) - (book.get('起行说明') ?? 0))).toFixed(0)}%）：${[...book].sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w}${(100 * n / all).toFixed(0)}%`).join('、')}`);
}
for (const [scope, book] of Object.entries(ways)) {
    const all = [...book.values()].reduce((a, b) => a + b, 0);
    console.log(`${scope === 'road' ? '赶路' : '交锋'}讲法：${[...book].sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w}${(100 * n / all).toFixed(0)}%`).join('、')}`);
    for (const w of ['直叙', '写景', '设问', '借口', '插话', '两头', '扣子'] as Way[]) if (!PRINT && scope === 'road' && (book.get(w) ?? 0) < all * 0.02) fail(`赶路很少用${w}这种讲法`);
}
console.log(`新添的话：${[...seen].map(([k, n]) => `${k}${n}`).join('、')}`);
for (const [mode, label] of [['solo', '单人'], ['host', '随军']] as const) {
    const book = modeTags[mode], all = [...book.values()].reduce((a, b) => a + b, 0);
    const wb = modeWays[mode], wAll = [...wb.values()].reduce((a, b) => a + b, 0);
    console.log(`${label}说些什么：${[...book].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}${(100 * n / Math.max(1, all)).toFixed(0)}%`).join('、')}`);
    console.log(`${label}讲法：${[...wb].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}${(100 * n / Math.max(1, wAll)).toFixed(0)}%`).join('、')}`);
    if (!PRINT && ROUNDS >= 100) for (const w of ['直叙', '写景', '设问', '借口', '插话', '两头', '扣子'] as Way[]) {
        if (mode === 'solo' && (w === '两头' || w === '扣子')) continue; // 单人路上没有另一头可说，不凑数（2026-12-29 主人令删废话）
        if ((wb.get(w) ?? 0) < wAll * 0.02) fail(`${label}赶路很少用${w}这种讲法`);
    }
}
const soloLore = ['general', 'faction', 'foeFaction', 'city', 'own', 'foe', 'pair', 'capital', 'tally', 'across', 'compare', 'hook', 'book', 'season', 'around', 'town', 'neighbor'];
for (const k of soloLore) if (modeTags.solo.get(k)) fail(`单人行军说了历史掌故或军情：${k}`);
const hostScenery = ['land', 'tree', 'beast', 'field', 'trade', 'river', 'sky', 'scene', 'season'];
for (const k of hostScenery) if (modeTags.host.get(k)) fail(`随军说了沿途山水：${k}`);
if (!['land', 'tree', 'beast', 'field', 'trade', 'river', 'sky', 'scene', 'place'].some(k => modeTags.solo.get(k))) fail('单人行军没说过山川风物');
if (!PRINT && ROUNDS >= 100) for (const [k] of MARKS) if (!seen.get(k)) fail(`从没说过：${k}`);
console.log(`同一种讲法连着三句：${sameWay}/${wayLines}（${(100 * sameWay / wayLines).toFixed(1)}%）`);
if (!PRINT && sameWay > wayLines * 0.03) fail(`同一种讲法连着三句的太多：${sameWay}`);
if (errors.size) {
    console.log(`\n有问题 ${errors.size} 种：`);
    for (const [k, n] of [...errors].sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log(`  ×${n} ${k}`);
    process.exitCode = 1;
} else console.log('全部通过');
