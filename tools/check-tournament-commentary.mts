/**
 * 晋级赛解说自检：假嗓子 + 假战况，把整届晋级赛一场场跑下来，查解说会不会说错话、抢话、冷场。
 * 用法：npm run tournament:commentary-check [-- 届数]
 */
import { PACE_DOWN, PACE_UP } from '../src/quickbattle/SpeechPace';
import { prepareSpeechText } from '../src/audio/GeneralSpeechNames';
import { FACTIONS } from '../src/data/factions';
import { nextCommander } from '../src/legion/CorpsLineup';
import { getFactionCultureAt } from '../src/data/FactionCulture';
import { getGeneralEra, getGeneralEraYear } from '../src/data/FactionEra';
import { getFactionGeneralsResolved, getRawGeneralByGeneralId } from '../src/data/FactionGenerals';
import { getGeneralCulture } from '../src/data/GeneralCulture';
import { getGeneralBirthYear, getGeneralDebutYear, getGeneralDeathYear } from '../src/data/GeneralLifeYears';
import { GENERAL_FIRST_BATTLES } from '../src/data/GeneralFirstBattles';
import { GENERAL_EXTRA_CLASSIC_BATTLES } from '../src/data/GeneralExtraClassicBattles';
import { CHRONICLE_MAINLINE } from '../src/data/chronicle/ChronicleMainline.generated';
import { getGeneralEliteConfig } from '../src/data/ExpeditionLegions';
import { getGeneralProfile } from '../src/data/general-skills/profiles';
import type { TacticalSixSet } from '../src/data/TacticalSkillCatalog';
import type { LegionRowClass } from '../src/types/LegionRowOrder';
import type { WeatherKind } from '../src/world/environment/weatherCatalog';
import { Tournament, type FactionPool, type TournamentTeam } from '../src/quickbattle/Tournament';
import { SKY_HIT, TournamentCommentary, teamTales, clashes, cnInt, cnTroops, cnYear, losingSide, type CommentMatch, type TournamentLive, type ViewerSquad } from '../src/quickbattle/TournamentCommentary';
import { TOURNAMENT_FACTION_FACTS, TOURNAMENT_FACTION_HISTORY, TOURNAMENT_GENERAL_FACTS, TOURNAMENT_SKIP_CLASHES } from '../src/quickbattle/TournamentFacts';
import { LAND_WEATHER } from '../src/ui/scene13/Scene13LandWeather';
import { ALL_BRANCHES_MAP } from '../src/systems/CultureHierarchy';
import { resolveGeneralLegionName } from '../src/types/CultureFormations';

const errors = new Map<string, number>();
const fail = (what: string) => errors.set(what, (errors.get(what) ?? 0) + 1);
const eq = (got: string, want: string) => { if (got !== want) fail(`数字念错：得「${got}」，应「${want}」`); };

for (const [n, want] of [[0, '零'], [2, '两'], [12, '十二'], [20, '二十'], [101, '一百零一'], [110, '一百一十'], [210, '两百一十'],
    [1015, '一千零一十五'], [2000, '两千'], [10500, '一万零五百'], [12000, '一万两千'], [20000, '两万']] as const) eq(cnInt(n), want);
eq(cnInt(2, false), '二'); eq(cnInt(33, false), '三十三');
eq(cnTroops(23456), '两万三千'); eq(cnTroops(9960), '一万'); eq(cnTroops(4321), '四千三百'); eq(cnTroops(210), '两百一十');
for (const [text, want] of [
    ['呼韩邪单于', '呼韩爷蝉于'], ['右谷蠡王', '右鹿离王'], ['金日磾', '金密低'], ['慕容燕和西燕', '慕容烟和西烟'], ['燕国', '燕国'], ['阿史那燕都', '阿史那燕都'],
    ['吴国第二将，孙策上阵！', '吴国第二匠，孙策上阵！'], ['第二将军团', '第二将军团'], ['十将尽出，再无后援！', '十匠尽出，再无后援！'], ['五将对五将，双方', '五匠对五匠，双方'], ['无将可换！', '无匠可换！'], ['时日将尽', '时日将尽'], ['说一句安慰的话', '说一句安慰的话'], ['朝廷令居民迁走', '朝廷令居民迁走'], ['令居之战', '灵居之战'],
    ['乌梅德汗推他当大汗', '乌梅德寒推他当大寒'], ['颉利可汗', '颉利可汗'], ['阿富汗的汗血马', '阿富汗的汗血马'], ['郅支单于', '至支蝉于'], ['小西行长', '小西形常'], ['哱拜', '波拜'], ['癿加思兰', '蹩加思兰'],
] as const) if (prepareSpeechText(text) !== want) fail(`读音替换错：「${text}」成了「${prepareSpeechText(text)}」，应「${want}」`);

// ── 历史上真交过手的：配错的不许念，同名不同人的不许混进来 ──
const nameOf = (id?: string) => (id && getRawGeneralByGeneralId(id)?.general.generalName) || '';
const both = (name: string, a?: string, b?: string) => [`${name} ${nameOf(a)} ${nameOf(b)}`, `${name} ${nameOf(b)} ${nameOf(a)}`];
// 核对跳过单查原表。武将评级变动会影响可出场的经典战，原条目仍在。
const inTables = new Set([
    ...Object.entries(GENERAL_FIRST_BATTLES).flatMap(([id, b]) => both(b.battleName, id, b.enemyGeneralId)),
    ...Object.entries(GENERAL_EXTRA_CLASSIC_BATTLES).flatMap(([id, battles]) => battles.flatMap(b => both(b.battleName, id, b.enemyGeneralId))),
    ...CHRONICLE_MAINLINE.flatMap(e => both(e.title, e.battle?.generalId, e.battle?.enemyGeneralId)),
]);
const spoken = new Set(clashes().flatMap(c => both(c.name, c.a, c.b)));
for (const k of TOURNAMENT_SKIP_CLASHES) {
    if (!inTables.has(k)) fail(`跳过单里这条在表里找不到了，该删：${k}`);
    if (spoken.has(k)) fail(`跳过单里的还在念：${k}`);
}
if ([...spoken].some(k => /莱尼亚诺|呼衍王二|族长|战帅|长官/.test(k))) fail('同名不同人、编号名或官职占位名混进了交手表');
for (const k of ['潍水之战 韩信 龙且', '街亭之战 张郃 马谡', '漠北之战 卫青 伊稚斜单于', '黑山之战 裴行俭 阿史那泥熟匐', '武威之战 马隆 秃发树机能', '黄山伐之战 金庾信 阶伯',
    '秦灭楚之战 王翦 楚王负刍', '洛阳之战 石虎 石朗', '卡塔隆平原之战 奥勒良 泰特里库斯一世']) if (!spoken.has(k)) fail(`这一仗该念却没有，或者战役名改短改错了：${k}`);
eq(cnYear(-216), '公元前二一六年'); eq(cnYear(621), '公元六二一年'); eq(cnYear(1453), '一四五三年');

// ── 真名单抽签（口径同 QuickBattle.tournamentCandidates，只少查「据点在不在地图上」）──
const facName = new Map<string, string>(FACTIONS.map(f => [f.id, f.name]));
const genName = new Map<string, string>(), facOf = new Map<string, string>();
const poolOf = new Map<string, FactionPool>();
for (const f of FACTIONS) {
    for (const g of getFactionGeneralsResolved(f.id)) {
        const id = g.generalId, factionId = g.factionId ?? f.id;
        if (!id || genName.has(id)) continue;
        genName.set(id, g.generalName);
        facOf.set(id, factionId);
        if (!g.cityId || factionId === 'panshu' || !facName.has(factionId)) continue;
        if (/(?:守将|统帅|守帅|督帅|统领|主将|武将|领主|盟主|首领|守丞|守城弩手|入塞骑将|渠帅)$/.test(g.generalName)) continue;
        const culture = getFactionCultureAt(factionId, getGeneralEraYear(id)), key = culture && ALL_BRANCHES_MAP[culture]?.key, legion = resolveGeneralLegionName(factionId, id);
        if (!key || getGeneralCulture(id) !== culture || !getGeneralProfile(id) || !getGeneralEliteConfig(id)
            || !legion || getGeneralBirthYear(id) == null || getGeneralDeathYear(id) == null) continue;
        const pair = `${legion}/${key}/${factionId}`;
        if (!poolOf.has(pair)) poolOf.set(pair, { legion, culture: key, factionId, generalIds: [] });
        poolOf.get(pair)!.generalIds.push(id);
    }
}
const pools: FactionPool[] = [...poolOf.values()];
/** 各文化里每家势力的全部合格武将，不分军团 */
const houseOf = new Map<string, { culture: string; factionId: string; generalIds: string[] }>();
for (const { culture, factionId, generalIds } of pools) {
    const key = `${culture}|${factionId}`;
    houseOf.set(key, { culture, factionId, generalIds: [...houseOf.get(key)?.generalIds ?? [], ...generalIds] });
}
const teams = [...houseOf.values()];
/**
 * 说败方下场的词：敌将各有各的下场，解说只说败了，不替他定（主人 2026-12-01）；场上的主将也一样，只报败阵，不报阵亡（主人 2026-12-26「为什么非要说死呢」）。
 * 🔴 [2026-12-26 主人「改，把自检放开「击退」这类正常说法」] 只拦这些词，不再见到「退、降、死」单字就拦：击退、退兵、退守、降雨、死守都可以写。
 */
/** 报主将败阵的说法（掌故里不许用，免得认错） */
const BEATEN = /败下阵来|力战不敌|败阵|阵前战败|苦战不支/;
const DOWNFALL = /阵亡|逃|败走|遁走|[投请乞归出迫受]降(?!城)|降[服敌]|开城降|战死|身死|处死|死[于伤亡在]|败而死/;
for (const ok of ['曾两度击退北宋伐燕之师', '退守孤城', '节节败退', '大雨骤降', '筑受降城', '死守不出', '拼死一战']) if (DOWNFALL.test(ok)) fail(`正常说法被误拦：${ok}`);
for (const no of ['败走乌江', '弃城逃跑', '开城投降', '战死沙场', '力战阵亡', '死于乱军']) if (!DOWNFALL.test(no)) fail(`说人下场的词没拦住：${no}`);
/** 年份没说「公元」：公元前的、三位数的都要说全；一四五三年这样四位数的不必 */
const yearBare = (t: string): boolean => /(?<!公元)前[一二三四五六七八九十零]{2,4}年/.test(t) || /(?<![一二三四五六七八九零]|公元|公元前)[一二三四五六七八九零]{3}年/.test(t);
// 小史句子要能接在队名后面念
for (const [id, two] of Object.entries(TOURNAMENT_FACTION_HISTORY)) for (const h of two) {
    if (!facName.has(id)) fail(`小史的势力不存在：${id}`);
    if (h.length < 9 || h.length > 30 || DOWNFALL.test(h) || /[。！？]|[，、]$/.test(h) || !/^[\u3400-\u4dbf\u4e00-\u9fff，、·]+$/.test(h)) fail(`小史写法不合：${h}`);
    // 念着顺口：年份说全「公元」，单字国名不并列，句尾不许砍成「为某某灭」（2026-12-29）
    if (yearBare(h)) fail(`小史年份缺「公元」：${h}`);
    if (/(?<![\u3400-\u9fff])[齐楚秦燕赵魏韩吴越晋宋鲁](、[齐楚秦燕赵魏韩吴越晋宋鲁])+(?![\u3400-\u9fff]*国)|[齐楚秦燕赵魏韩吴越晋宋鲁]、[齐楚秦燕赵魏韩吴越晋宋鲁](?=，|$|之间)/.test(h)) fail(`小史单字国名并列：${h}`);
    if (/(?:^|，|年|终|后)(?:为|遭)[^，所]{2,9}(?:灭|破|并|代|平|害)$/.test(h) && !/(?:平定|攻破|讨平|击破)$/.test(h)) fail(`小史句尾不通：${h}`);
    if (h.startsWith(facName.get(id)!) || h === TOURNAMENT_FACTION_FACTS[id]) fail(`小史重复队名或旧句：${h}`);
}
const histories = new Map(Object.entries(TOURNAMENT_FACTION_HISTORY).flatMap(([id, two]) => two.map(h => [`${facName.get(id)}，${h}。`, id] as const)));
const isFamous = (id: string) => getGeneralProfile(id)?.tier === 'famous';
const life = (id: string) => [getGeneralBirthYear(id)!, getGeneralDeathYear(id)!] as const;
const drawCup = () => Tournament.draw(pools, life, getGeneralEra);
const reopen = (raw: string, from: FactionPool[]) => Tournament.restore(raw, from, life);
// 每场重选五将。5 人以上的势力：一律名将，不分男女，名将不够才用普将补；同是名将先挑和领头的同一代的，与乱斗同一套（2026-12-30 主人令「改回一律名将，优先名将，然后才是年龄」）。
// 2026-12-25 主人定：参赛的一律是势力，打满全届；不足五人的全员先上，每场从同文化另一家补满：3 找 2、2 找 3、1 找 4 以上、4 找 1，上阵最好就两家。
const ofCulture = (culture: string) => pools.filter(p => p.culture === culture).flatMap(p => p.generalIds);
const allTeams = (cup: Tournament) => Array.from({ length: 32 }, (_, i) => cup.match(i)).flatMap(m => [m.att, m.def]);
const ownOf = (t: TournamentTeam) => houseOf.get(`${t.culture}|${t.factionId}`)!.generalIds;
const apart = (a: string, b: string) => { const [x, y] = [life(a), life(b)]; return Math.max(0, x[0] - y[1], y[0] - x[1]); };
// 生年，没有的按登场年倒推 20 年
const born = (id: string) => getGeneralBirthYear(id) ?? getGeneralDebutYear(id)! - 20;
// 跟着 h 上阵的先后：先名将后普将；同一档里，生年相差 30 年内算同一代，再远的由近到远
const rank = (h: string, id: string) => h === id ? -1 : Math.max(30, Math.abs(born(id) - born(h))) + (isFamous(id) ? 0 : 1e5);
const crew = (h: string, own: string[]) => [...own].sort((a, b) => rank(h, a) - rank(h, b));
const ordered = [0, 0, 0];
const spans: number[] = [], houses: Record<number, number> = {}, fillers = new Map<string, Set<string>>();
for (let c = 0; c < 20; c++) {
    const cup = drawCup(), again = reopen(cup.serialize(), pools)!;
    for (const t of allTeams(cup)) for (let i = 0; i < 6; i++) {
        const g = cup.lineup(t, i * 10), all = ofCulture(t.culture);
        if (g.length !== 5 || new Set(g).size !== 5 || g.some(id => !all.includes(id))) fail(`五将不满、重名或不出自本文化：${t.factionId}`);
        if (g.join() !== again.lineup(t, i * 10).join()) fail('同一场的五将前后不一致');
        const own = ownOf(t), size = own.length, main = Math.min(5, size);
        if (g.filter(id => own.includes(id)).length !== main) fail(`主势力没有全员上阵：${t.factionId}`);
        // 2026-12-26 主人「优先名将上场，其次名将保底」：名将打头阵（主势力有名将就用主势力的），还有就留一位压阵；都没有名将时主势力在前
        const stars = g.filter(isFamous), ownStars = stars.filter(id => own.includes(id));
        if (stars.length && !isFamous(g[0]) || stars.length > 1 && !isFamous(g[4]) || ownStars.length && !own.includes(g[0])) fail(`名将没有打头阵或压阵：${t.factionId}`);
        if (!stars.length && g.some((id, k) => k && own.includes(id) && !own.includes(g[k - 1]))) fail(`助阵势力排到了主势力前面：${t.factionId}`);
        ordered[Math.min(2, stars.length)]++;
        if (size < 5) {
            const { att, def } = cup.match(i * 10), foe = t === att ? def : t === def ? att : null;
            if (foe?.culture === t.culture) continue;   // 同文化对阵要让着对手，另查
            const others = teams.filter(p => p.culture === t.culture && p.factionId !== t.factionId);
            const from = others.filter(p => p.generalIds.some(id => g.includes(id))), fits = (p: typeof teams[number]) => size === 1 ? p.generalIds.length >= 4 : p.generalIds.length === 5 - size;
            if (others.some(fits) && !(from.length === 1 && fits(from[0]))) fail(`有人数合适的势力却没找它补：${t.factionId} ${from.map(p => p.generalIds.length)}`);
            houses[1 + from.length] = (houses[1 + from.length] ?? 0) + 1;
            if (from.length === 1) spans.push(Math.min(...own.flatMap(a => from[0].generalIds.map(b => apart(a, b)))));
            const key = `${c}|${t.factionId}`;
            fillers.set(key, (fillers.get(key) ?? new Set()).add(from.map(p => p.factionId).join()));
        }
        if (own.length >= 5) {
            const heads = own.some(isFamous) ? g.filter(isFamous) : g;
            if (!heads.some(h => crew(h, own).every((id, k) => k < 5 ? g.includes(id) || rank(h, id) === rank(h, crew(h, own)[4]) : !g.includes(id) || rank(h, id) === rank(h, crew(h, own)[4])))) fail(`没有先挑名将、再挑同一代的：${t.factionId} ${g.map(id => genName.get(id))}`);
        }
    }
}
console.log(`出场次序抽样：两员以上名将 ${ordered[2]} 队次（一头一尾），一员 ${ordered[1]}，没有名将 ${ordered[0]}`);
spans.sort((x, y) => x - y);
console.log(`不足五将的势力抽样：两家上阵 ${houses[2] ?? 0} 场，三家以上 ${Object.entries(houses).reduce((n, [k, v]) => n + (+k > 2 ? v : 0), 0)} 场；两家隔一百年以内 ${spans.filter(y => y <= 100).length} 场，隔年最多 ${spans[spans.length - 1]} 年；六场里换过填补势力的 ${[...fillers.values()].filter(x => x.size > 1).length}/${fillers.size} 队`);
// 2026-12-26 主人「以势力为选手，以军团为64队选择范围，不以文化」：文化可以重复；同文化两队碰上，十将不许重样。
{
    let met = 0;
    for (let c = 0; c < 400; c++) {
        const cup = drawCup();
        if (new Set(allTeams(cup).map(t => t.factionId)).size !== 64) fail('同一家势力一届出了两队');
        while (!cup.champion) {
            const i = cup.played, { att, def } = cup.match(i);
            if (att.culture === def.culture) {
                met++;
                const [a, d] = [cup.lineup(att, i), cup.lineup(def, i)];
                if (a.length !== 5 || new Set([...a, ...d]).size !== 10) fail(`同文化两队的武将重样或不满：${facName.get(att.factionId)} 对 ${facName.get(def.factionId)}`);
                for (const [t, g] of [[att, a], [def, d]] as const) if (g.filter(id => ownOf(t).includes(id)).length !== Math.min(5, ownOf(t).length)) fail(`同文化对阵，主势力没有全员上阵：${facName.get(t.factionId)}`);
            }
            cup.advance((c % 2 ? att : def).factionId, 1000);
        }
    }
    if (!met) fail('四百届没有一场同文化对阵，没查到');
    console.log(`同文化对阵：每届约 ${(met / 400).toFixed(1)} 场，十将都不重样`);
}
// 2026-12-27 主人「改，按同时代排签位」：首轮基本同时代、武将多半同世，八强以前尽量同时代；胜负各半随机。
{
    const cups = 200, played = [0, 0, 0, 0, 0, 0], sameEra = [0, 0, 0, 0, 0, 0], sameLife = [0, 0, 0, 0, 0, 0];
    const eraOf = (t: TournamentTeam) => { const e = ownOf(t).map(id => ['antiquity', 'feudal', 'castle', 'imperial'].indexOf(getGeneralEra(id)!)).sort(); return e[e.length >> 1]; };
    for (let c = 0; c < cups; c++) {
        const cup = drawCup();
        while (!cup.champion) {
            const { att, def } = cup.match(cup.played), r = Math.log2(64 / cup.round.size);
            played[r]++;
            if (eraOf(att) === eraOf(def)) sameEra[r]++;
            if (ownOf(att).some(a => ownOf(def).some(b => !apart(a, b)))) sameLife[r]++;
            cup.advance((Math.random() < 0.5 ? att : def).factionId, 1000);
        }
    }
    const pct = (list: number[]) => list.map((n, r) => Math.round(100 * n / played[r]));
    const era = pct(sameEra), lived = pct(sameLife);
    if (era[0] < 90 || lived[0] < 80 || era[1] < 65 || era[2] < 65) fail(`签位没按同时代排好：同时代 ${era.join('/')}%，同世 ${lived.join('/')}%`);
    console.log(`同时代对阵，首轮到决赛依次：${era.join('/')}%；双方武将同世：${lived.join('/')}%`);
}
// 2026-12-23 主人「确保，每个文明，势力，武将都有上场的机会」：连抽四千届，一个都不能漏。
// 2026-12-26 主人「李唐，刘汉这些势力，没有出场过」「斯巴达，图皮这种，次次都在」：名将多的大势力要常见，名将少的不许届届都在。
{
    const cups = 4000, times = new Map(FACTIONS.filter(f => pools.some(p => p.factionId === f.id)).map(f => [f.id, 0])), faced = new Set<string>(), seen = new Set<string>();
    let smallTeams = 0, cultures = 0;
    for (let c = 0; c < cups; c++) {
        const cup = drawCup(), all = allTeams(cup);
        cultures += new Set(all.map(t => t.culture)).size;
        for (const t of all) {
            times.set(t.factionId, times.get(t.factionId)! + 1);
            seen.add(t.culture);
            if (ownOf(t).length < 5) smallTeams++;
            if (c < 2000) for (let i = 0; i < 6; i++) for (const id of cup.lineup(t, i)) faced.add(id);
        }
    }
    const everyone = new Set(pools.flatMap(p => p.generalIds)), pct = (name: string) => 100 * times.get(FACTIONS.find(f => f.name === name)!.id)! / cups;
    for (const [id, n] of times) if (!n) fail(`四千届一次都没参赛：${facName.get(id)}`);
    for (const { culture } of pools) if (!seen.has(culture)) fail(`四千届一次都没参赛的文化：${culture}`);
    // 一律名将、再看年龄（2026-12-30 主人令）：不管哪位名将领头都排不进前五的普将，轮不上
    const benched = new Set(teams.filter(p => p.generalIds.length > 5 && p.generalIds.some(isFamous)).flatMap(p => p.generalIds.filter(id => !isFamous(id) && !p.generalIds.filter(isFamous).some(h => rank(h, id) <= rank(h, crew(h, p.generalIds)[4])))));
    console.log(`轮不上的普将 ${benched.size} 员，给别家助阵时上过场的 ${[...benched].filter(id => faced.has(id)).length} 员`);
    for (const id of everyone) if (!faced.has(id) && !benched.has(id)) fail(`两千届一次都没上场：${genName.get(id)}`);
    // 2026-12-30 刘汉拆成西汉、东汉：两家同用一支军团，一届只来一家，合起来算「汉」来不来
    for (const names of [['李唐'], ['西汉', '东汉']]) {
        const p = names.reduce((sum, n) => sum + pct(n), 0);
        if (p < 35 || p < pct('斯巴达') || p < pct('图皮')) fail(`${names.join('、')}还是难得一见：${p.toFixed(0)}%`);
    }
    const odds = [...times].map(([id, n]) => ({ name: facName.get(id)!, pct: 100 * n / cups })).sort((a, b) => a.pct - b.pct);
    if (odds.at(-1)!.pct > 80) fail(`${odds.at(-1)!.name}几乎届届都在：${odds.at(-1)!.pct.toFixed(0)}%`);
    const show = (list: typeof odds) => list.map(o => `${o.name}${o.pct.toFixed(o.pct < 5 ? 1 : 0)}%`).join('、');
    console.log(`每届上场机会最低：${show(odds.slice(0, 3))}；最高：${show(odds.slice(-4))}；` + ['李唐', '西汉', '东汉', '朱明', '蜀汉', '罗马帝国', '斯巴达', '图皮', '匈牙利'].map(k => `${k}${pct(k).toFixed(0)}%`).join('、'));
    console.log(`连抽 ${cups} 届：${new Set(pools.map(p => p.legion)).size} 支军团、${times.size} 家势力、${faced.size}/${everyone.size} 员武将；平均每届 ${(cultures / cups).toFixed(0)} 个文化，${(smallTeams / cups).toFixed(1)} 支要找人助阵`);
}
// 赛到一半武将改了势力（2026-12-22 公孙衍由秦归魏，整届签表打不开）：战绩照旧，下一场只从现有的人里选
{
    const cup = drawCup();
    for (let i = 0; i < 40; i++) { cup.advance(cup.match(i).att.factionId, 1000 + i); cup.grounds[i] = i % 2 ? '草地' : '雪地'; }
    const team = allTeams(cup).find(t => ownOf(t).length > 5)!;
    const drop = (ids: string[]) => pools.map(p => ({ ...p, generalIds: p.generalIds.filter(id => !ids.includes(id)) }));
    const same = reopen(cup.serialize(), pools), gone = cup.lineup(team, 40)[2];
    if (same?.serialize() !== cup.serialize()) fail('名单没变，签表却恢复得不一样');
    const fixed = reopen(cup.serialize(), drop([gone]));
    const now = fixed && Array.from({ length: 32 }, (_, i) => fixed.match(i)).flatMap(m => [m.att, m.def]).find(t => t.factionId === team.factionId)!;
    if (!fixed || !now || fixed.played !== 40 || fixed.closest !== cup.closest || new Set(fixed.lineup(now, 40)).size !== 5 || fixed.lineup(now, 40).includes(gone)) fail('武将改了势力，签表没能续上');
    if (reopen(cup.serialize(), pools.filter(p => p.factionId !== team.factionId))) fail('势力已不参赛，签表却照样恢复');
    // 改版前存的签表（带定死的五将、没有本届编号）照样续用
    const old = JSON.parse(cup.serialize());
    delete old.seed;
    delete old.grounds;
    old.teams.forEach((t: { generalIds?: string[] }) => { t.generalIds = ['旧']; });
    if (reopen(JSON.stringify(old), pools)?.played !== 40) fail('改版前的签表续不上');
}
const fans = ['小明', '阿宝不吃鱼', '路人甲', '老王', '退役小兵'];   // 观众起什么名都有，名字里的字不归解说管
const names = [...new Set([...facName.values(), ...genName.values(), ...fans])].sort((a, b) => b.length - a.length);
const facts = new Set([...Object.values(TOURNAMENT_FACTION_FACTS), ...Object.values(TOURNAMENT_GENERAL_FACTS).flat()]);
// 讲打过的仗，要一听就是往事，不能像场上战况（主人「应该说，曾围困刘邦于白登山」）
for (const f of facts) if (/一战|之战|大破|攻[克取破灭入下]|[生所]擒|围困|围攻|兵临|阵斩|[奇夜]袭|[火焚]烧|焚毁|击[破败溃]|力[拒挫抗]|平定|出征|远征|北伐|西征|东征|率/.test(f)
    && !/曾|昔|当年|相传|据载|史载|公元|[一二三四五六七八九零]{4}年/.test(f)) fail(`史料听着像场上战况，要写明「曾、当年、昔年」：${f}`);
const countdownSec = 15, newCupSec = 50, newCupWaitSec = 20, lingerSec = 3;   // 同 QuickBattle.AUTO_NEXT_SEC、NEW_CUP_SEC、NEW_CUP_WAIT_SEC 和残局停留时间

// ── 语音被观众占用期间，先后易将、出击、反超、追平。只听解说实际开口的内容。 ──
{
    const team = (factionId: string, ids: string[]) => ({
        factionId, name: facName.get(factionId)!, generals: ids.map(id => ({ id, name: nameOf(id) })), beaten: [],
    });
    const match: CommentMatch = { no: 1, size: 64, closest: null, opensRound: false, field: [], teams: [
        team('shu', ['jingmen_zhaoyun', 'langzhou_zhangfei', 'chu_guanyu', 'huizhou_zhugeliang', 'shu_liubei']),
        team('dajin', ['dajin_wanyanaguda', 'xiqin_wanyanchenheshang', 'yizhou_wanyanloushi', 'jurchen_wanyanzongbi', 'mohe_wanyanzonghan']),
    ] };
    const lines: string[] = [];
    let now = 0, occupied = false, pick = 0;
    const voice = new TournamentCommentary({
        ready: () => !occupied, prefetch: () => {},
        speak: (text, _tone, done) => { lines.push(text); done(); },
    }, () => now, () => pick);
    let frame: TournamentLive = {
        deployLeft: 0, remainingSec: 900, blooded: false, over: false, troops: [50000, 50000],
        generalId: ['jingmen_zhaoyun', 'dajin_wanyanaguda'], out: [1, 1], fallen: [[], []], sentry: [false, false],
        breach: [[false, false, false], [false, false, false]], casts: [0, 0], lastSix: [null, null], lastSkill: ['', ''],
        weather: null, rows: [[], []], inside: [[0, 0, 0], [0, 0, 0]], siege: [0, 0], viewers: [[], []],
    };
    const opening = frame;
    const step = (at: number, change: Partial<TournamentLive> = {}, busy = false) => {
        now = at;
        occupied = busy;
        frame = { ...frame, ...change };
        // 没单独写上场人数的，就当刚上场便掌帅
        if (change.generalId && !change.out) frame.out = change.generalId.map((id, f) => match.teams[f].generals.findIndex(g => g.id === id) + 1) as [number, number];
        voice.live(frame);
        voice.tick();
    };
    voice.pre(match);
    step(0);
    step(2800);
    step(3200, { generalId: ['langzhou_zhangfei', 'dajin_wanyanaguda'] }, true);
    step(3600, { generalId: ['chu_guanyu', 'dajin_wanyanaguda'] });
    step(4000);
    if (!lines[1]?.includes('关羽') || lines.some(x => x.includes('张飞'))) fail('连续易将后仍报上一将');

    lines.length = 0;
    step(4400, { generalId: ['chu_guanyu', 'mohe_wanyanzonghan'], sentry: [false, true] }, true);
    step(4800, { sentry: [false, false], breach: [[false, false, false], [false, true, false]] });
    step(5200);
    step(5600);
    if (!lines[0]?.includes('女真金石墙') || !lines[1]?.includes('完颜宗翰') || !lines[1].includes('出击')
        || lines.some(x => x.includes('坐镇'))) fail('石墙和出击先后不符，或出击后仍报守城');

    lines.length = 0;
    step(6000, { troops: [34000, 31000], remainingSec: 61 }, true);
    step(6400, { troops: [27000, 29000], remainingSec: 60 }, true);
    step(6800, { troops: [27000, 26960], remainingSec: 59 });
    step(7200, { troops: [26960, 26960] });
    if (!lines[0]?.includes('蜀汉多出四十人') || lines.some(x => x.includes('女真金'))) fail('决胜前按旧兵力播报');
    lines.length = 0;
    step(7600, { troops: [9900, 10500] }, true);
    step(8000, { troops: [10500, 10500] });
    if (lines.some(x => /不足一万|不满万/.test(x))) fail('兵力回升后仍报不足一万');
    lines.length = 0;
    voice.post(0, [1920, 1890]);
    voice.pre({ ...match, no: 2 });
    for (now = 8400; now <= 10_000; now += 400) voice.tick();
    now = 9600;
    if (!lines[0]?.includes('蜀汉多出三十人') || !lines[0].includes('晋级') || !lines[1]?.includes('蜀汉余兵') || !lines[2]?.includes('女真金止步首轮') || !lines[3]?.includes('名将') || !lines[4]?.includes('第二场')) fail(`切场时漏报胜负或续念旧场余稿：${lines.join(' ')}`);

    step(9900, opening);
    step(12700);
    step(13100, { generalId: ['jingmen_zhaoyun', 'xiqin_wanyanchenheshang'] });
    step(13500);
    if (!lines.at(-2)?.includes('完颜陈和尚') || lines.at(-1) !== TOURNAMENT_GENERAL_FACTS.xiqin_wanyanchenheshang[0] + '。') fail('出阵后接掌故重复报姓名或漏讲');
    step(13900, { generalId: ['huizhou_zhugeliang', 'xiqin_wanyanchenheshang'] });
    step(14300, { breach: [[false, false, true], [false, false, false]] });
    step(14700);
    if (!/栅栏|外栅/.test(lines.at(-2) ?? '') || !lines.at(-1)?.startsWith('诸葛亮，')) fail('掌故被军情隔开，未补回主将姓名：' + lines.slice(-4).join(' '));

    // 平局重赛，先报结果和本场对阵。观众占线至倒计时将尽，不再追读附加句。
    lines.length = 0;
    voice.post('draw', [1200, 1200]);
    voice.pre({ ...match, no: 2 }, countdownSec);
    now = 15100;
    voice.tick();
    now = 15500;
    voice.tick();
    occupied = true;
    now = 15900;
    voice.tick();
    occupied = false;
    now = 14700 + countdownSec * 1000 - 400;
    voice.tick();
    now += 1200;
    voice.tick();
    if (lines.filter(x => !histories.has(x)).length !== 2 || !lines[0].includes('再战') || !lines[1].includes('第二场')) fail(`重赛倒数衔接错误：${lines.join(' ')}`);

    voice.stop();
    lines.length = 0;
    voice.pre(match);
    for (let i = 0; i < 8; i++) { now += 400; voice.tick(); }
    if (lines.length < 4) fail('手动开战丢失完整赛前介绍');

    // 同一组人马换个签位，分别核对上轮战绩、追近的方向和不按内外次序告破的城墙。
    voice.stop();
    lines.length = 0;
    now += 90_000;
    voice.pre({ no: 34, size: 32, closest: null, opensRound: false, field: [], teams: [
        { ...match.teams[0], beaten: ['东吴'] }, { ...match.teams[1], beaten: ['契丹'] },
    ] }, countdownSec);
    voice.tick();
    now += 6000;
    voice.tick();
    if (!lines[1]?.includes('蜀汉胜东吴') || !lines[1]?.includes('女真金胜契丹')) fail('上轮胜负与签表不符');
    const start = now + 10000;
    step(start, opening);
    step(start + 2800);
    for (let i = 0; i < 8; i++) step(start + 8000 + i * 5000, { blooded: true, troops: [43000 - i * 400, 49000 - i * 1000] }, true);
    pick = 0.63;   // 选兵力播报
    step(start + 48000, { troops: [39700, 40500] });
    if (!lines.at(-1)?.includes('女真金方才还多六千人') || !lines.at(-1)?.includes('蜀汉只差八百人')) fail('兵力追近的方向或差额有误');
    step(start + 50000, { breach: [[true, true, false], [false, false, false]] });
    step(start + 50400);
    pick = 0.72;   // 选城防播报
    step(start + 58000);
    if (!lines.at(-1)?.includes('只剩外栅尚未告破')) fail('内城墙与石墙先破时，错报尚存城防');

    // 现场：天气、观众的兵、敌军入城、攻城器械、兵种，都要照画面报；排队时局势变了要改口。
    voice.stop();
    now += 90_000;
    pick = 0;
    voice.pre(match);
    lines.length = 0;
    let t1 = now + 10_000;
    step(t1, { ...opening, weather: 'SNOW', viewers: [[{ who: '甲乙', kills: 0, men: 500 }, { who: '甲乙', kills: 0, men: 500 }], []], rows: [['骑兵', '步兵', '弓手'], ['战象', '步兵', '弩手']] });
    for (let i = 7; i < 16; i++) step(t1 + i * 400);
    t1 += 6000;
    if (!lines.some(x => x.includes('雪')) || !lines.some(x => x.includes('观众甲乙') && x.includes('两队') && x.includes('赵云'))) fail(`开战没报天气或观众的兵：${lines.join(' ')}`);
    lines.length = 0;
    step(t1 + 6000, { troops: [30000, 42000] });                                   // 蜀汉落后一万二，下一将的话按落后备好
    step(t1 + 6400, { generalId: ['langzhou_zhangfei', 'dajin_wanyanaguda'] }, true);
    step(t1 + 6800, { troops: [30000, 29000] });                                   // 轮到开口时已经反超
    const entry = lines.find(x => x.includes('张飞'));
    if (!entry || /落后|势弱|占先|兵多/.test(entry)) fail(`反超后仍按落后报出阵：${lines.join(' ')}`);
    lines.length = 0;
    step(t1 + 20_000, { inside: [[0, 0, 0], [0, 0, 600]], siege: [1, 0] });         // 墙没破，人多半是挤在墙线上，不算入城
    step(t1 + 20_400);
    if (lines.some(x => /已入|冲过/.test(x)) || !lines.some(x => x.startsWith('蜀汉') && x.includes('攻城器械'))) fail(`墙未破就报入城，或没报攻城器械：${lines.join(' ')}`);
    lines.length = 0;
    step(t1 + 20_800, { breach: [[false, false, false], [false, false, true]] });
    step(t1 + 21_200);
    step(t1 + 21_600);
    if (!lines.some(x => x.includes('蜀汉') && x.includes('外栅') && /已入|冲过/.test(x))) fail(`敌军入城没报：${lines.join(' ')}`);

    // 观众的兵：点名、报功、打光各说一次；弹幕没接上不招呼看客，有人助阵的那边不再喊；赛后点头功
    const squad = (who: string, kills: number, men: number): ViewerSquad => ({ who, kills, men });
    for (const chat of [false, true]) {
        voice.stop();
        voice.chatOn = chat;
        now += 400_000;
        voice.pre(match);
        lines.length = 0;
        const t0 = now + 10_000;
        step(t0, opening);
        for (let i = 7; i < 60; i++) step(t0 + i * 400, { blooded: true });
        const calls = lines.filter(x => /发个?一/.test(x)).length;
        if (calls !== (chat ? 1 : 0)) fail(`${chat ? '弹幕接上了，招呼看客应一回' : '弹幕没接上却招呼看客'}，实得 ${calls} 回`);
    }
    lines.length = 0;
    const t2 = now;
    for (let i = 1; i < 12; i++) step(t2 + i * 400, { viewers: [[], [squad('丙丁', 0, 500)]] }, i < 5);
    for (let i = 12; i < 24; i++) step(t2 + i * 400, { viewers: [[], [squad('丙丁', 510, 300), squad('戊己', 20, 480)]] }, i < 15);
    for (let i = 24; i < 90; i++) step(t2 + i * 400, { viewers: [[], [squad('丙丁', 640, 0), squad('戊己', 1010, 90)]] });
    for (const [what, re] of [['点名', /(?=.*观众丙丁).*完颜阿骨打/], ['后到的点名', /(?=.*观众戊己).*完颜阿骨打/], ['满五百', /观众丙丁.*五百/], ['满千', /观众戊己.*千[，人]/], ['打光', /观众丙丁.*六百四十/]] as const) {
        const n = lines.filter(x => re.test(x) && x.includes('观众')).length;
        if (n !== 1) fail(`观众的兵${what}念了 ${n} 回：${lines.join(' ')}`);
    }
    // 一下来了一大群：并成一句念，报人数和队数，不逐个点名拖住战况
    voice.stop(); now += 400_000; voice.pre(match); lines.length = 0;
    const t3 = now + 10_000, crowd = Array.from({ length: 18 }, (_, i) => squad(`看客${'甲乙丙丁戊己庚辛壬癸子丑'[i % 12]}`, 0, 500));
    step(t3, opening);
    for (let i = 1; i < 40; i++) step(t3 + i * 400, { viewers: [i < 6 ? [] : crowd, []] });
    if (lines.filter(x => x.includes('看客甲、看客乙等十二位') && x.includes('十八队')).length !== 1) fail(`十二位观众十八队没并成一句：${lines.join(' ')}`);
    // 第五将阶段的援军：守城、决战、残兵几百时都要当场喊出来，各用各的说法
    for (const [what, over, re] of [
        ['守城', { troops: [9000, 21000], sentry: [true, false] }, /援军到了|城外尘头|来得正好|紧要关头|五将尽出/],
        ['决战', { troops: [6000, 6400] }, /谁道再无后援|且慢|变数来了|底牌已尽/],
        ['残兵', { troops: [400, 500] }, /谁道再无后援|且慢|变数来了|底牌已尽/],
    ] as [string, Partial<TournamentLive>, RegExp][]) {
        voice.stop(); now += 400_000; voice.pre(match); lines.length = 0;
        const t0 = now + 10_000, last = { ...over, blooded: true, generalId: match.teams.map(t => t.generals[4].id) as [string, string], out: [5, 5] as [number, number] };
        step(t0, { ...opening, ...last });
        for (let i = 1; i < 40; i++) step(t0 + i * 400, last);
        const at = lines.length;
        for (let i = 40; i < 70; i++) step(t0 + i * 400, { ...last, viewers: [[squad('庚辛', 0, 500)], []] });
        if (lines.slice(at).filter(x => x.includes('观众庚辛') && re.test(x)).length !== 1) fail(`第五将${what}时援军没喊对：${lines.slice(at).join(' ')}`);
    }
    voice.stop(); now += 400_000; voice.pre(match); lines.length = 0;
    step(now + 10_000, opening);
    for (let i = 0; i < 90; i++) step(now + 400, { blooded: true, viewers: [[], [squad('丙丁', 640, 0), squad('戊己', 1010, 90)]] });
    now += 160_000;
    for (let i = 0; i < 60; i++) step(now + 400);
    if (!lines.some(x => /发个一|助蜀汉者/.test(x)) || lines.some(x => /发个?二/.test(x))) fail(`只有女真金有人助阵，该招呼看客助蜀汉：${lines.join(' ')}`);
    lines.length = 0;
    voice.post(1, [0, 21000]);
    for (let i = 0; i < 30; i++) { now += 400; voice.tick(); }
    if (!lines.some(x => x.includes('戊己') && x.includes('一千零一十') && x.includes('观众') || x.includes('看台') && x.includes('戊己'))) fail(`赛后没点观众头功：${lines.join(' ')}`);

    // 天气影响：词与 Scene13LandWeather 的真实效果一一对得上；没有那种兵就不讲，天晴了就不讲
    for (const [sky, hits] of Object.entries(SKY_HIT) as [WeatherKind, typeof SKY_HIT.SNOW][]) {
        const w = LAND_WEATHER[sky], real = { horse: w.horse < 1, bow: w.acc < 1 || w.range < 1, gun: w.gun < 1, all: true };
        for (const k of ['horse', 'bow', 'gun', 'all'] as const) {
            if (!!hits[k] !== real[k]) fail(`天气的词与效果对不上：${sky} ${k}`);
            for (const x of hits[k] ?? []) if (x.split('＃').length !== (k === 'all' ? 1 : 2) || DOWNFALL.test(x) || /将|着力|重似/.test(x)) fail(`天气影响句写法不合：${x}`);
        }
    }
    voice.stop();
    now += 400_000;
    voice.pre(match);
    lines.length = 0;
    const t9 = now + 10_000, rain: Partial<TournamentLive> = { ...opening, rows: [['骑兵', '步兵', '步兵'], ['步兵', '步兵', '步兵']] };
    step(t9, rain);
    for (let i = 7; i < 40; i++) step(t9 + i * 400, { blooded: true });
    if (lines.some(x => /泥|雨/.test(x))) fail(`没下雨却讲雨：${lines.join(' ')}`);
    for (let i = 40; i < 90; i++) step(t9 + i * 400, { weather: 'MONSOON_SQUALL' });
    if (!lines.some(x => x.includes('蜀汉骑兵') && /泥|雨/.test(x)) || lines.some(x => /女真金(?:骑兵|弓手|弩手|火器手)|弓弦|火绳/.test(x))) fail(`大雨没讲蜀汉骑兵，或讲了场上没有的兵：${lines.join(' ')}`);
    pick = 0;

    // 换将晚于出兵：张飞领兵到了只报出阵，赵云的主将队打光才报接掌；还没轮到就已打光的直接跳过
    voice.stop(); now += 400_000; voice.pre(match); lines.length = 0;
    {
        const at = now + 10_000, lead = (id: string, out: number, ...fallen: string[]): Partial<TournamentLive> => ({ generalId: [id, 'dajin_wanyanaguda'], out: [out, 1], fallen: [fallen, []] });
        const run = (from: number, n: number, change: Partial<TournamentLive>) => { for (let i = 0; i < n; i++) step(at + (from + i) * 400, change); };
        const taken = BEATEN, [zy, zf, gy, zgl, lb] = match.teams[0].generals.map(g => g.id);
        step(at, { ...opening, blooded: true }); run(7, 10, {});
        run(20, 20, lead('jingmen_zhaoyun', 2));
        if (lines.filter(x => /第二将/.test(x) && x.includes('张飞')).length !== 1 || lines.some(x => taken.test(x))) fail(`张飞领兵上场没报，或赵云还在就说换将：${lines.join(' ')}`);
        lines.length = 0; run(40, 20, lead(zf, 2, zy));
        if (lines.filter(x => taken.test(x) && x.includes('赵云') && x.includes('张飞')).length !== 1 || lines.some(x => /第二将.*张飞/.test(x))) fail(`赵云主将队打光没报张飞接掌：${lines.join(' ')}`);
        lines.length = 0; run(60, 20, lead(zf, 4, zy)); run(80, 20, lead(zf, 4, zy, gy));
        if (lines.filter(x => taken.test(x) && x.includes('关羽') && x.includes('张飞') && !/接|改由|易手|转听/.test(x)).length !== 1) fail(`关羽先阵亡、张飞仍掌帅没报对：${lines.join(' ')}`);
        lines.length = 0; run(100, 20, lead(zgl, 4, zy, gy, zf));
        if (lines.filter(x => taken.test(x) && x.includes('张飞') && x.includes('诸葛亮')).length !== 1) fail(`诸葛亮接掌没报对：${lines.join(' ')}`);
        lines.length = 0; run(120, 20, lead(zgl, 4, zy, gy, zf, zgl));
        if (lines.filter(x => taken.test(x) && x.includes('诸葛亮') && /无主|无人可接|群龙/.test(x)).length !== 1) fail(`诸葛亮阵亡、无人接掌没报对：${lines.join(' ')}`);
        lines.length = 0; run(140, 60, { ...lead(lb, 5, zy, gy, zf, zgl), troops: [20000, 30000] }); run(200, 20, lead(lb, 5, zy, gy, zf, zgl, lb));
        if (lines.filter(x => taken.test(x)).length !== 1 || !lines.some(x => taken.test(x) && x.includes('刘备') && /五将/.test(x))) fail(`五将尽没没报对：${lines.join(' ')}`);
        // 名将优先接掌：关羽越过张飞掌帅，随后张飞败阵，帅旗没动；关羽再败，才说诸葛亮接掌
        voice.stop(); now += 400_000; voice.pre(match); lines.length = 0;
        {
            const at2 = now + 10_000, run2 = (from: number, change: Partial<TournamentLive>) => { lines.length = 0; for (let i = 0; i < 20; i++) step(at2 + (from + i) * 400, change); };
            step(at2, { ...opening, blooded: true }); run2(7, lead('jingmen_zhaoyun', 4));
            run2(30, lead(gy, 4, zy));
            if (lines.filter(x => taken.test(x) && x.includes('赵云') && x.includes('关羽') && !/仍|犹在|归/.test(x)).length !== 1) fail(`关羽越过张飞接掌没报对：${lines.join(' ')}`);
            run2(55, lead(gy, 4, zy, zf));
            if (lines.filter(x => taken.test(x) && x.includes('张飞') && x.includes('关羽') && !/接|改由|易手|转听/.test(x)).length !== 1) fail(`张飞没掌过帅，却说成帅旗易手：${lines.join(' ')}`);
            run2(80, lead(zgl, 4, zy, zf, gy));
            if (lines.filter(x => taken.test(x) && x.includes('关羽') && x.includes('诸葛亮') && !/仍|犹在|归/.test(x)).length !== 1) fail(`诸葛亮接关羽没报对：${lines.join(' ')}`);
        }
        voice.stop(); now += 400_000; voice.pre(match); lines.length = 0;
        // 正念着别的话时一连两位阵亡，并成一句
        voice.stop(); now += 400_000; voice.pre(match); lines.length = 0;
        const t0 = now + 10_000;
        step(t0, { ...opening, blooded: true, ...lead(zy, 3) }); for (let i = 7; i < 30; i++) step(t0 + i * 400);
        lines.length = 0;
        for (let i = 30; i < 60; i++) step(t0 + i * 400, i < 34 ? lead(zf, 3, zy) : lead(gy, 3, zy, zf), i < 38);
        if (lines.filter(x => taken.test(x)).length !== 1 || !lines.some(x => x.includes('赵云、张飞') && x.includes('关羽'))) fail(`接连阵亡没并成一句：${lines.join(' ')}`);
    }

    // 双方第五将决战：亮底牌、追近、反超、再反超都要报对方向；念之前又变了就不念旧的；收尾呼应过程
    const last: Partial<TournamentLive> = { ...opening, blooded: true, remainingSec: 400, generalId: ['shu_liubei', 'mohe_wanyanzonghan'], out: [5, 5] };
    const enterFinal = (a: number, b: number) => {
        voice.stop();
        now += 90_000;
        pick = 0;
        voice.pre(match);
        t1 = now + 10_000;
        step(t1, opening);
        step(t1 + 3000, { blooded: true });
        lines.length = 0;
        step(t1 + 4000, { ...last, troops: [a, b] });
        for (let i = 1; i < 12; i++) step(t1 + 4000 + i * 400);
        t1 += 9000;
    };
    enterFinal(9000, 7000);
    if (!lines.some(x => /十将尽出|底牌尽出|五将对五将/.test(x))) fail(`双方第五将势均力敌，没报决战：${lines.join(' ')}`);
    lines.length = 0;
    step(t1, { troops: [7000, 6800] });
    step(t1 + 400);
    if (!lines.some(x => /(?:女真金紧追不舍，只差|蜀汉优势将尽，仅多|女真金只差)两百人/.test(x))) fail(`追近没报，或方向、差额有误：${lines.join(' ')}`);
    lines.length = 0;
    step(t1 + 4000, { troops: [6000, 6500] });
    step(t1 + 4400);
    if (!lines.some(x => /女真金(?:后来居上|反占上风|竟反超蜀汉)/.test(x))) fail(`决战反超没报：${lines.join(' ')}`);
    lines.length = 0;
    step(t1 + 8000, { troops: [5900, 5300] }, true);                                 // 观众占着嗓子，这当口又反超两回
    step(t1 + 8400, { troops: [4900, 5250] }, true);
    step(t1 + 8800);
    step(t1 + 9200);
    if (lines.some(x => /蜀汉(?:再占|夺回|又压)/.test(x)) || !lines.some(x => /女真金(?:再占上风|夺回上风|又压过蜀汉)/.test(x))) fail(`连番反超后报了旧的：${lines.join(' ')}`);
    lines.length = 0;
    voice.post(0, [300, 0]);
    now += 400;
    voice.tick();
    if (!lines[0]?.includes('三度反转') || !lines[0].includes('蜀汉晋级')) fail(`胜负句没呼应反转：${lines.join(' ')}`);
    enterFinal(9000, 4000);
    if (lines.some(x => /尽出！|五将对五将|再无援兵/.test(x))) fail(`一边倒也当成决战：${lines.join(' ')}`);
    step(t1, { troops: [8000, 3900] });
    for (let i = 1; i < 8; i++) step(t1 + i * 1000, { troops: [8000 - i * 500, 3900] });   // 从不到一半追成势均力敌，再起高潮
    lines.length = 0;
    step(t1 + 9000, { troops: [3600, 3900], sentry: [false, false] });
    step(t1 + 9400);
    voice.post(1, [0, 900]);
    now += 400;
    voice.tick();
    if (!lines.some(x => x.startsWith('反败为胜！女真金'))) fail(`落后一倍追回来，胜负句没点出：${lines.join(' ')}`);

    // 载入画面：手动开战时赛前稿没念完也转讲来历，两家各一句再各一句；下一场换没讲过的先讲，开打就停
    voice.stop();
    now += 90_000;
    voice.pre(match);
    voice.tick();
    lines.length = 0;
    voice.loading();
    for (let i = 0; i < 8; i++) { now += 400; voice.tick(); }
    const told = lines.filter(x => histories.has(x));
    if (!lines[0]?.includes('蜀汉') || !lines[0].includes('女真金') || lines.length !== 5 || new Set(told).size !== 4 || told.some((x, i) => histories.get(x) !== ['shu', 'dajin'][i % 2])) fail(`载入时没按次序讲两家来历：${lines.join(' ')}`);
    voice.stop();
    voice.pre({ ...match, no: 2 }, countdownSec);
    voice.tick();
    lines.length = 0;
    voice.loading();
    now += 400;
    voice.tick();
    step(now + 400, { ...opening, deployLeft: 5.3 });
    step(now + 400, opening);
    for (let i = 0; i < 9; i++) step(now + 400);
    if (lines[0] !== told[0] || lines.slice(1).some(x => histories.has(x))) fail(`列阵将尽或开打后还在讲来历：${lines.join(' ')}`);

    // 夺冠：一路战绩、五将都要报全；新一届从开赛词讲起
    voice.stop();
    now += 90_000;
    voice.pre({ ...match, no: 63, size: 2, closest: 500, teams: [{ ...match.teams[0], beaten: ['东吴', '契丹', '夏', '雅典', '楚国'] }, match.teams[1]] }, countdownSec);
    step(now + 10_000, opening);
    lines.length = 0;
    voice.post(0, [300, 0]);
    for (let i = 0; i < 20; i++) { now += 400; voice.tick(); }
    const crown = lines.join(' ');
    if (!crown.includes('夺魁') || !crown.includes('至今最险') || !crown.includes('东吴、契丹、夏军') || !crown.includes('雅典、楚国，终破女真金') || match.teams[0].generals.some(g => !crown.includes(g.name))) fail(`冠军回顾不全：${crown}`);
    lines.length = 0;
    voice.pre(match, countdownSec);
    for (let i = 0; i < 3; i++) { now += 400; voice.tick(); }
    if (!lines[0]?.includes('今日开赛') || !lines[1]?.includes('蜀汉')) fail(`新一届没有开赛词：${lines.join(' ')}`);
}

const SIX: Record<TacticalSixSet, string> = { gongzhan: '釜底抽薪', shengzhan: '以逸待劳', dizhan: '声东击西', hunzhan: '浑水摸鱼', bingzhan: '偷梁换柱', baizhan: '空城计' };
const sixes = Object.keys(SIX) as TacticalSixSet[];
// 随机数定死，同样的代码每次跑出同样的结果；换一批场次就传第二个参数。连解说自己、抽签用的 Math.random 一起换掉
let seed = Number(process.argv[3] ?? 1224) >>> 0;
const rnd = Math.random = () => {
    seed = seed + 0x6d2b79f5 >>> 0;
    let x = Math.imul(seed ^ seed >>> 15, seed | 1);
    x ^= x + Math.imul(x ^ x >>> 7, x | 61);
    return ((x ^ x >>> 14) >>> 0) / 2 ** 32;
};
const between = (a: number, b: number) => a + rnd() * (b - a);

// ── 假嗓子 ──
let t = 0;
interface Said { t: number; dur: number; text: string; phase: string; ready: boolean }
const log: Said[] = [];
const prefetched = new Map<string, number>();
let busy: { until: number; done: () => void } | null = null, viewerUntil = 0, phase = 'lobby';
const viewerAt: number[] = [];
const estMs = (text: string, rate: number) => text.length / (3.9 * rate) * 1000 + 150;
let lastPace: number | null = null;
const com = new TournamentCommentary({
    ready: () => !busy && t >= viewerUntil,
    speak: (text, tone, done) => {
        if (busy) fail('两句叠着念');
        if (t < viewerUntil) fail('抢了观众的话');
        const pace = tone.pace ?? tone.rate;
        if (lastPace !== null && (pace > lastPace + PACE_UP + 0.005 || pace < lastPace - PACE_DOWN - 0.005)) fail(`语速突变：${lastPace}→${pace}：${text}`);
        lastPace = pace;
        const p = prefetched.get(`${tone.rate}|${text}`);
        const dur = estMs(text, pace);
        log.push({ t, dur, text, phase, ready: p !== undefined && t - p > 900 });
        busy = { until: t + dur, done };
    },
    prefetch: (text, tone) => { const key = `${tone.rate}|${text}`; if (!prefetched.has(key)) prefetched.set(key, t); },
}, () => t);

const pump = (ms: number, live?: () => TournamentLive | null) => {
    for (const end = t + ms; t < end; t += 100) {
        if (busy && t >= busy.until) { const b = busy; busy = null; b.done(); }
        if (!busy && t >= viewerUntil && rnd() < 0.1 / 60) { viewerUntil = t + 4000; viewerAt.push(t); }   // 约每分钟来一句观众回执
        if (t % 400) continue;
        const s = live?.();
        if (s) com.live(s);
        com.tick();
    }
};

com.chatOn = true;
let invites = 0, squadNews = 0, bestTold = 0;
const bests: { at: number; kills: number; who: string[] }[] = [];
const formMax = new Map<string, number>();
const latency: number[] = [], preLen: number[] = [], silences: number[] = [], talk: number[] = [];
const skies: (WeatherKind | null)[] = [null, 'SNOW', 'BLIZZARD', 'DRIZZLE_MIST', 'MONSOON_SQUALL', 'SEA_FOG', 'SANDSTORM', 'GALE', 'FREEZE', 'HEATWAVE'];
const corpsNames: LegionRowClass[] = ['战象', '战车', '步兵', '骑兵', '投掷', '弩手', '弓手', '弓骑', '法术', '火器'];
const pickOne = <T,>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)];
let decided = 0, toldLeft = 0, toldLoser = 0, crowns = 0, crownsDone = 0, squadsOut = 0, squadsTold = 0, lateOut = 0, lateTold = 0, statusLines = 0, liveLines = 0, statusRuns = 0, sceneLines = 0;
let lastCalls = 0, takeovers = 0, takenTold = 0;
const fallWait: number[] = [];
let skyMatches = 0, skyTold = 0, skyLines = 0;
let lateHorn = 0, bothTold = 0, oneTold = 0, fourTold = 0;
const over: number[] = [], loadTalk: number[] = [];
let finals = 0, finalsTold = 0, finalSec = 0, finalTalk = 0, finalLines = 0, flips = 0, flipsTold = 0, echoed = 0, flipped = 0, climaxSample = '', missedSample = '';
const echoDue: number[] = [];
const finalGaps: number[] = [];
const FINAL_ONLY = /十将尽出|底牌尽出|五将对五将|反超！|局势陡转|局势再变|度反转！|竟反超|紧追不舍|优势将尽|眼看便要追平|难分高下！|胜负未定！|不过.+人！|呼吸之间|千钧一发|强弩之末|一兵一卒|笑到最后|仍未可知|谁先力竭|且看谁能撑住|无将可换|不肯相让|全系/;
let missed = 0, wanted = 0, preCut = 0, preBusy = 0, matches = 0, repeated = 0, repeatedForms = 0, sample = '';
const cups = Number(process.argv[2] ?? 4);
for (let c = 0; c < cups; c++) {
    const cup = drawCup();
    while (!cup.champion) {
        const index = cup.played, { att, def } = cup.match(index);
        const team = (x: TournamentTeam) => ({
            factionId: x.factionId, name: facName.get(x.factionId)!,
            generals: cup.lineup(x, index).map(id => ({ id, name: genName.get(id)!, from: facOf.get(id) === x.factionId ? undefined : facName.get(facOf.get(id)!)! })),   // 同 QuickBattle.commentMatch
            beaten: Array.from({ length: index }, (_, i) => cup.match(i)).filter(m => m.winner === x).map(m => facName.get((m.att === x ? m.def : m.att).factionId)!),
        });
        const teams: [ReturnType<typeof team>, ReturnType<typeof team>] = [team(att), team(def)];
        const from = log.length, deaths: { t: number; name: string; from: number }[] = [];
        phase = 'lobby';
        const size = cup.round.size, opensRound = index === 64 - size;
        com.pre({
            no: index + 1, size, teams, closest: cup.closest, opensRound,
            field: Array.from({ length: size / 2 }, (_, i) => cup.match(64 - size + i)).flatMap(m => [facName.get(m.att.factionId)!, facName.get(m.def.factionId)!]),
        }, countdownSec);
        pump(countdownSec * 1000);
        const countdownEnd = t;
        com.loading();
        const loadMs = pickOne([8, 10, 10, 12, 12, 13, 13, 14, 14, 17, 20, 20, 24, 26]) * 1000;   // 主人机上最近十四场的载入秒数
        pump(loadMs);
        const cut = log.length;

        // 假战况：双方兵力一路掉，主将跟着换，墙在后半段一圈圈破
        phase = 'live';
        const D = Math.min(520, Math.max(150, 345 + (rnd() + rnd() + rnd() - 1.5) * 200)), w = rnd() < 0.5 ? 0 : 1;
        const kind = rnd() < 0.05 ? 'time' : rnd() < 0.03 ? 'draw' : 'win';
        const endN = [0, 0];
        endN[w] = Math.round(between(20, 1500)) * 10;
        endN[1 - w] = kind === 'win' ? 0 : kind === 'draw' ? endN[w] : Math.round(endN[w] / 20) * 10;
        const pow = [between(0.7, 1.5), between(0.7, 1.5)];
        const tight = kind === 'win' && rnd() < 0.35, waves = between(1.5, 5), swing = between(0.03, 0.18), left: [number, number] = [50000, 50000];
        if (tight) { endN[w] = Math.round(between(2, 200)) * 10; pow[1] = pow[0]; }
        const breakAt = [0, 1].map(f => { const a = between(0.3, 0.9), hit = Math.floor(rnd() * 4); return [2, 1, 0].map((ring, i) => ({ ring, at: i < hit ? a + (1 - a) * i / 3.5 : 9, f })); }).flat();
        const casts: [number, number] = [0, 0], lastSix: [TacticalSixSet | null, TacticalSixSet | null] = [null, null], lastSkill: [string, string] = ['', ''];
        const t0 = t, evs: { t: number; hit: RegExp; squad?: boolean; late?: boolean }[] = [], seen = new Set<string>(), sentryOff = between(0.85, 1.2);
        const frames = new Map<number, TournamentLive>();
        const weather = pickOne(skies), army = [0, 1].map(() => Array.from({ length: 5 }, () => [0, 1, 2].map(() => pickOne(corpsNames))));
        const viewers: [ViewerSquad[], ViewerSquad[]] = [[], []], fed = [-1, -1];
        const sentry: [boolean, boolean] = [false, false];
        // 主将队打光才阵亡、换将：刚上场二十秒还在行军接敌，过后各场快慢不同
        const outAt = new Map<string, number>();
        const cmd: [number, number] = [0, 0], fall = pickOne([0.03, 0.015, 0.006]), dead: [string[], string[]] = [[], []];
        const live = (): TournamentLive => {
            const sec = (t - t0) / 1000, u = Math.min(1, Math.max(0, (sec - 14) / (D - 14)));
            for (const f of [0, 1] as const) {
                let n = 50000 - (50000 - endN[f]) * u ** pow[f];
                if (tight && u < 0.985) n = (50000 - 49000 * u ** pow[0]) * (1 + (f ? -1 : 1) * swing * Math.min(1, Math.max(0.05, (u - 0.5) * 4)) * Math.sin(u * waves * 6.28));
                left[f] = Math.min(left[f], Math.max(0, Math.round(n / 10) * 10));
            }
            const troops: [number, number] = [left[0], left[1]];
            const order = troops.map(n => Math.min(4, Math.max(0, Math.floor((50000 - n + 4000) / 10000))));
            for (const f of [0, 1] as const) {
                for (const g of teams[f].generals.slice(0, order[f] + 1)) if (!outAt.has(g.id)) outAt.set(g.id, t); else if (!dead[f].includes(g.id) && t - outAt.get(g.id)! > 20_000 && rnd() < fall) { dead[f].push(g.id); deaths.push({ t, name: g.name, from: log.length }); }
                if (dead[f].includes(teams[f].generals[cmd[f]].id)) {
                    const out = teams[f].generals.slice(0, order[f] + 1).map(g => g.id), next = nextCommander(out, new Set(out.filter(id => !dead[f].includes(id))));
                    if (next) cmd[f] = out.indexOf(next);
                }
                if (sec > 20 && rnd() < 0.4 * 6 / D) { casts[f]++; lastSix[f] = sixes[Math.floor(rnd() * 6)]; lastSkill[f] = SIX[lastSix[f]!]; }
                if (order[f] > 0 && !seen.has(`g${f}${order[f]}`)) {
                    seen.add(`g${f}${order[f]}`);
                    if (order[f] === 4) sentry[f] = troops[f] <= troops[1 - f];
                    const team = teams[f].name, general = teams[f].generals[order[f]].name, role = `第${cnInt(order[f] + 1, false)}将`;
                    // 出阵句说法有几十种，只认队名、次序、人名同时说对。
                    const entry = `(?=.*${team})(?=.*${order[f] === 4 ? '(?:第五将|守将|压阵一将)' : role})(?=.*${general})`;
                    evs.push({ t, hit: new RegExp(`^${entry}.*！$`) });
                }
                if (troops[f] > troops[1 - f] || u >= sentryOff) sentry[f] = false;   // 已出击便不会因兵力逆转重回守城
                if (fed[f] !== order[f]) {
                    fed[f] = order[f];
                    if (rnd() < 0.3) {
                        const come = Array.from({ length: rnd() < 0.5 ? 1 : 2 }, () => ({ who: pickOne(fans), kills: 0, men: 500 }));
                        viewers[f].push(...come);
                        if (sec > 6 && D - sec > 25) for (const v of come) { squadsOut++; evs.push({ t, hit: new RegExp(`(?=.*${v.who}).*${teams[f].name}`), squad: true, late: order[f] === 4 }); }
                    }
                }
                for (const v of viewers[f]) if (sec > 14 && v.men > 0) {
                    if (rnd() < 0.15) v.kills += 10 * Math.ceil(rnd() * 6);
                    if (rnd() < 0.12) v.men = Math.max(0, v.men - 10 * Math.ceil(rnd() * 6));
                }
            }
            const breach: [boolean[], boolean[]] = [[false, false, false], [false, false, false]];
            for (const b of breakAt) if (u >= b.at) {
                breach[b.f][b.ring] = true;
                if (!seen.has(`b${b.f}${b.ring}`)) {
                    seen.add(`b${b.f}${b.ring}`);
                    const wall = ['内城墙', '石墙', '(?:外圈栅栏|栅栏|外栅)'][b.ring];
                    evs.push({ t, hit: new RegExp(`^(?:${teams[1 - b.f].name}(?:攻破|打开))?${teams[b.f].name}${wall}.*！$`) });
                }
            }
            // 墙破后敌军陆续涌入，由外往里
            const inside = [0, 1].map(f => [2, 1, 0].map(ring => {
                const at = breakAt.find(b => b.f === f && b.ring === ring)!.at;
                return u < at + 0.01 ? 0 : Math.round(Math.min(2500, (u - at) * 20_000, troops[1 - f] / 3));
            }).reverse()) as [number[], number[]];
            const frame: TournamentLive = {
                weather, inside, viewers: viewers.map(q => q.map(v => ({ ...v }))) as [ViewerSquad[], ViewerSquad[]],
                rows: [0, 1].map(f => army[f][order[f]]) as TournamentLive['rows'],
                siege: [0, 1].map(f => u > 0.35 && breakAt.some(b => b.f === 1 - f && b.at < 1) ? 2 : 0) as [number, number],
                deployLeft: Math.max(0, 5.3 - sec), remainingSec: Math.max(0, Math.ceil(900 - sec * 1.7)), blooded: sec > 14, over: false, troops, closing: Math.min(...troops) < 40,
                generalId: [0, 1].map(f => teams[f].generals[cmd[f]].id) as [string, string], out: [order[0] + 1, order[1] + 1], fallen: [[...dead[0]], [...dead[1]]],
                sentry: [...sentry],
                breach, casts: [...casts], lastSix: [...lastSix], lastSkill: [...lastSkill],
            };
            frames.set(t, frame);
            return frame;
        };
        pump(D * 1000, live);
        phase = 'post';
        com.post(kind === 'draw' ? 'draw' : w as 0 | 1, endN as [number, number]);
        if (kind !== 'draw') cup.advance((w === 0 ? att : def).factionId, endN[w]);
        pump(lingerSec * 1000);              // 残局停留，之后回签表页
        if (cup.champion) {
            crowns++;
            pump(newCupSec * 1000);
            for (let extra = 0; com.recapping && extra < newCupWaitSec; extra++) pump(1000);   // 签表页等回顾念完
            if (log.at(-1)?.text.includes('至此落幕')) crownsDone++;
        }

        // 阵亡报没报、隔了多久；收场前十五秒内的来不及不算
        for (const d of deaths) {
            if (d.t > t0 + D * 1000 - 15_000) continue;
            takeovers++;
            const told = log.slice(d.from).find(x => x.phase === 'live' && BEATEN.test(x.text) && x.text.includes(d.name));
            if (told) { takenTold++; fallWait.push((told.t - d.t) / 1000); }
        }
        const tops = new Map<string, number>();
        for (const v of [...frames.values()].at(-1)!.viewers.flat()) tops.set(v.who, (tops.get(v.who) ?? 0) + v.kills);
        const topKills = Math.max(0, ...tops.values());
        if (kind !== 'draw' && topKills) {
            // 多半要等回到签表页、倒数里才轮到念
            bests.push({ at: log.length, kills: topKills, who: [...tops].filter(([, n]) => n === topKills).map(([who]) => who) });
        }

        // ── 高潮：双方第五将都已上阵，兵力相近 ──
        const span = [...frames].filter(([, s]) => {
            const [x, y] = s.troops;
            return s.out.every(n => n === 5) && Math.min(x, y) >= Math.max(x, y) * 0.65;
        }).map(([at]) => at);
        const inFinal = (s: TournamentLive) => s.out.every(n => n === 5) && Math.min(...s.troops) >= Math.max(...s.troops) * 0.5;
        const surelyFinal = (s: TournamentLive) => inFinal(s) && Math.min(...s.troops) >= Math.max(...s.troops) * 0.65;   // 差到五成至六成五之间，看先前起没起高潮，两可
        if (span.length * 0.4 >= 15) {
            finals++;
            const [a, z] = [span[0], span.at(-1)!], said = log.slice(from).filter(x => x.phase === 'live' && x.t >= a && x.t <= z);
            finalSec += (z - a) / 1000; finalLines += said.length;
            finalTalk += said.reduce((n, x) => n + x.dur, 0) / 1000;
            // 其间在念直播间播报（每句四秒）的不算冷场
            for (let i = 1; i < said.length; i++) {
                const read = viewerAt.filter(v => v > said[i - 1].t && v < said[i].t).length * 4000;
                finalGaps.push(Math.max(0, said[i].t - said[i - 1].t - said[i - 1].dur - read) / 1000);
            }
            if (said.some(x => /十将尽出|底牌尽出|五将对五将/.test(x.text))) finalsTold++;
            // 实际易手几次：领先方换人、且多出百人又百分之三以上
            let leader = -1, n = 0;
            for (const at of span) {
                const [x, y] = frames.get(at)!.troops, edge = Math.max(100, (x + y) * 0.03), lead = x > y + edge ? 0 : y > x + edge ? 1 : -1;
                if (leader < 0) leader = x > y ? 0 : 1;
                if (lead >= 0 && lead !== leader) { leader = lead; n++; }
            }
            flips += n;
            const told = said.filter(x => /反超！|局势陡转|局势再变|度反转！|竟反超/.test(x.text)).length;
            flipsTold += told;
            if (n > 1 && kind === 'win') echoDue.push(log.length);
            if (!said.some(x => /十将尽出|底牌尽出|五将对五将/.test(x.text)) && !missedSample) missedSample = said.map(x => `${((x.t - a) / 1000).toFixed(1)} ${x.text} ${frames.get(x.t)!.troops.join('：')}`).join('\n');
            if (n > 1 && told > 1 && !climaxSample) climaxSample = said.map(x => `${String(Math.round((x.t - a) / 1000)).padStart(4)} 秒　${x.text}　（${frames.get(x.t)!.troops.join('：')}）`).join('\n');
        }

        // ── 逐句查 ──
        matches++;
        const mine = log.slice(from), battle = mine.filter(x => x.phase === 'live' && x.t - t0 > 8000);
        preLen.push(log.slice(from, cut).reduce((s, x) => s + x.dur + 400, 0) / 1000);
        const matchup = log.slice(from, cut).find(x => teams.every(team => x.text.includes(team.name)));
        // 倒数里插进一句观众回执，对阵就顺延到载入画面，只要赶在号角前（下一行查）
        if (!matchup || matchup.t + matchup.dur > countdownEnd) { if (viewerAt.some(at => at + 4000 > countdownEnd - countdownSec * 1000 && at < countdownEnd)) preBusy++; else preCut++; }
        if (!matchup || matchup.t + matchup.dur > t0) lateHorn++;
        const taleOf = new Map(teams.flatMap(v => teamTales(v).map(h => [`${v.name}，${h}。`, v.factionId] as const)));
        const tales = mine.filter(x => taleOf.has(x.text) && x.t < t0 + 20_000), who = new Set(tales.map(x => taleOf.get(x.text)));
        if (teams.some(v => !teamTales(v).length)) fail('载入画面没有来历可讲');
        if (mine.some(x => (histories.has(x.text) || /，前来助阵。$/.test(x.text)) && !taleOf.has(x.text))) fail('讲了别家的来历');
        if (who.size === 2) bothTold++; else if (who.size === 1) oneTold++;
        if (tales.length === 4) fourTold++;
        if (tales.length) over.push(Math.max(0, (tales.at(-1)!.t + tales.at(-1)!.dur - t0) / 1000 - 5.3));
        if (tales.some(x => x.t > t0 + 5300)) fail('开打后还在讲来历');
        loadTalk.push(mine.filter(x => x.t + x.dur > countdownEnd && x.t < t0).reduce((n, x) => n + Math.min(t0, x.t + x.dur) - Math.max(countdownEnd, x.t), 0) / loadMs);
        talk.push(battle.reduce((s, x) => s + x.dur, 0) / (D * 1000 - 8000));
        for (let i = 1; i < battle.length; i++) silences.push((battle[i].t - battle[i - 1].t - battle[i - 1].dur) / 1000);
        const forms = new Map<string, number>();
        repeated += battle.length - new Set(battle.map(x => x.text)).size;
        const elites = new Set<string>();
        const arms = { horse: ['骑兵', '弓骑'], bow: ['弓手', '弩手'], gun: ['火器'], all: [] as string[] };
        const hits = battle.flatMap(x => (Object.entries(SKY_HIT) as [WeatherKind, typeof SKY_HIT.SNOW][]).flatMap(([sky, h]) => (['horse', 'bow', 'gun', 'all'] as const)
            .filter(k => h[k]?.some(line => line.split('＃').every(part => x.text.includes(part)))).map(k => ({ x, sky, k }))));
        for (const { x, sky, k } of hits) {
            const { rows, weather: seen } = frames.get(x.t)!;
            if (seen !== sky || k !== 'all' && !rows.some((r, f) => r.some(c => arms[k].includes(c) && (x.text.includes(teams[f].name) || x.text.includes('两军'))))) fail(`天气影响讲错了：${x.text}`);
        }
        if (weather) { skyMatches++; skyLines += hits.length; if (hits.length) skyTold++; }
        let run = 0;
        for (const x of battle) {
            const frame = frames.get(x.t)!;
            const counted = /尚余约|尚有约|约有|多出|仅多|尚差|相差|只差|兵力相|不足开战|兵马约|一半|三分之一|缩至|兵力占优|兵力反在|兵力已|两倍|不满万|不足/.test(x.text) && !/第.将|第五将/.test(x.text);
            liveLines++;
            // 镜头推近、胜负已明，只许报一句大势（2026-12-29 主人）
            const lost = losingSide(frame.troops, 50000) !== null && frame.troops.every(n => n > 0), last = /大势已去！|败局已成！|回天乏术！/.test(x.text);
            if (last) lastCalls++;
            if ((lost || frame.closing) && !last) fail(`败局已定，还在说战况：${x.text}（${frame.troops.join('：')}）`);
            if (!lost && last) fail(`胜负未分，先说了大势已去：${x.text}（${frame.troops.join('：')}）`);
            if (/看官|台下诸位|听真|尚无一人|好不冷清/.test(x.text)) {
                invites++;
                for (const f of [0, 1] as const) if (new RegExp(`助${teams[f].name}`).test(x.text) && !/助阵/.test(x.text) && frame.viewers[f].length) fail(`已有人助阵还在招呼：${x.text}`);
            }
            if (/斩敌/.test(x.text) && /观众/.test(x.text)) squadNews++;
            if (counted) { statusLines++; if (++run === 3) statusRuns++; } else run = 0;
            if (/观众|攻城器械|外栅！|城下|旗号|内城！|接战！|雪|雨|雾|沙|风|寒|暑|酷|当先|压后|殿后|尽是|相迎|列阵，且|城外|城内|城中。|两处/.test(x.text) && ![...facts].some(f => x.text.includes(f))) sceneLines++;
            // 说的和这一刻的战况对不对得上
            for (const f of [0, 1] as const) {
                const own = teams[f].name, foe = teams[1 - f].name, [mine0, foes] = [frame.troops[f], frame.troops[1 - f]];
                if (x.text.startsWith(`${own}兵力落后`) && mine0 >= foes || x.text.startsWith(`${own}兵力占`) && /将/.test(x.text) && mine0 <= foes) fail(`出阵句强弱说反：${x.text}`);
                if (new RegExp(`^(?:${foe}兵马，已入|${foe}前军冲过)`).test(x.text) && x.text.includes(own) && !(frame.breach[f][2] && frame.inside[f][0] + frame.inside[f][1] + frame.inside[f][2] >= 200)) fail(`没有敌军入城却报入城：${x.text}`);
                const g = teams[f].generals[frame.out[f] - 1], corps = frame.rows[f].map(c => ({ 投掷: '投掷手', 弓骑: '弓骑兵', 火器: '火器手' } as Record<string, string>)[c] ?? c);
                if (/布阵(?!前战败)|此军|所部，前后/.test(x.text) && x.text.startsWith(g.name) && !x.text.includes(corps[0])) fail(`兵种说错：${x.text}`);
            }
            if (/人人/.test(x.text) && /兵马|军/.test(x.text)) fail(`队名连读拗口：${x.text}`);
            const elite = x.text.match(/^此役，.+统率(.+)。$/)?.[1];
            if (elite && elites.has(elite)) fail(`同场重复介绍精锐：${elite}`);
            if (elite) elites.add(elite);
            if (FINAL_ONLY.test(x.text) && ![...facts].some(f => x.text.includes(f)) && !inFinal(frame)) fail(`不是势均力敌的决战，却念了决战的话：${x.text}（${frame.troops.join('：')}）`);
            for (const f of [0, 1] as const) {
                const own = teams[f].name, foe = teams[1 - f].name, ahead = frame.troops[f] > frame.troops[1 - f];
                if (!ahead && [`${own}后来居上！`, `${own}反占上风`, `${own}竟反超`, `${own}再占上风`, `${own}夺回上风`, `${own}又压过`, `${own}优势将尽`, `${own}只多`, `${own}占先，${foe}尚差`, `${own}此刻多出`].some(k => x.text.includes(k))) fail(`决战强弱说反：${x.text}（${frame.troops.join('：')}）`);
                if (ahead && [`${own}紧追不舍`, `！${own}只差`].some(k => x.text.includes(k))) fail(`决战强弱说反：${x.text}（${frame.troops.join('：')}）`);
            }
            if ((surelyFinal(frame) || frame.remainingSec <= 60 || Math.min(...frame.troops) < 10000)
                && (/昔年|再逢|辞世|此役，|开战时半数|方才还多|这一阵过后/.test(x.text) || [...facts].some(f => x.text.includes(f)))) fail(`决胜时插讲掌故或回顾：${x.text}`);
            for (const f of [0, 1] as const) {
                const team = teams[f], k = team.generals.findIndex(g => g.id === frame.generalId[f]);
                // 「罗斯」对「俄罗斯帝国」：先抠掉包着本队名的对手名，免得当成本队；对手武将「路易二世德波旁」包着「波旁」也一样
                const foeName = teams[1 - f].name, mine_ = [foeName, ...teams[1 - f].generals.map(g => g.name)].filter(n => n.includes(team.name)).reduce((t, n) => t.split(n).join(''), x.text);
                if (BEATEN.test(x.text) && mine_.includes(team.name)
                    && !(x.text.includes(foeName) && teams[1 - f].generals.some(g => g.name === team.name))) {   // 对手有位武将恰好与本队同名（奥斯曼），说的是他
                    const up = !frame.fallen[f].includes(team.generals[k].id);
                    if (up && !x.text.includes(team.generals[k].name)) fail(`阵亡句没说清眼下谁掌帅：${x.text}`);
                    if (!team.generals.some(g => frame.fallen[f].includes(g.id) && x.text.includes(g.name))) fail(`没阵亡却报阵亡：${x.text}`);
                } else if (team.generals.some(g => frame.fallen[f].includes(g.id) && !teams.some(t => t.name === g.name)   // 武将与势力同名（比安德拉泰），说的是势力
                    && new RegExp(`(?:主将|(?<!曾)由|领兵者乃|且看|随|与)${g.name}(?:当阵|领兵|统军|杀敌|并肩|谁能)`).test(x.text))) fail(`已阵亡的武将还在领兵：${x.text}`);
                if (/无将可换|全系/.test(x.text) && frame.fallen[f].length < 4) fail(`前面的武将还掌着帅，却说无将可换：${x.text}`);
                if (!frame.sentry[f] && mine_.startsWith(team.name) && x.text.includes('坐镇城中')) fail(`离城后仍报守城：${x.text}`);
                if (team.generals.slice(0, k).some(g => x.text.startsWith(g.name + '，') || x.text.startsWith(`此役，${g.name}统率`)
                    || x.text.startsWith(`${team.name}阵中，${g.name}，`))) fail(`仍在介绍上一将：${x.text}`);
            }
            let form = x.text;
            for (const n of [teams[0].name, teams[1].name, ...teams.flatMap(v => v.generals.map(g => g.name))].sort((a, b) => b.length - a.length)) form = form.split(n).join('某');
            form = form.replace(/[零一二两三四五六七八九十百千万]+/g, '几');
            forms.set(form, (forms.get(form) ?? 0) + 1);
        }
        for (const [form, n] of forms) {
            repeatedForms += n - 1;
            formMax.set(form, Math.max(formMax.get(form) ?? 0, n));
            if (n > 6) fail(`一场里念了 ${n} 遍：${form}`);
        }
        if (kind !== 'draw') decided++;
        for (const e of evs) {
            const hit = mine.find(x => x.t >= e.t - 50 && x.t < e.t + 25_000 && e.hit.test(x.text));
            if (e.squad) { if (hit) squadsTold++; if (e.late) { lateOut++; if (hit) lateTold++; } continue; }
            wanted++;
            if (hit) latency.push((hit.t - e.t) / 1000); else missed++;
        }
        if (!sample && index === 2) {
            sample = mine.map(x => `${x.phase === 'lobby' ? '赛前' : x.phase === 'live' ? '战中' : '赛后'} ${String(Math.round((x.t - t0) / 1000)).padStart(4)} 秒　${x.text}`).join('\n');
        }
    }
    phase = 'post';
    pump(30_000);
}

const lastSaid = new Map<string, number>();
for (const x of log) {
    let bare = x.text;
    for (const n of names) if (bare.includes(n)) bare = bare.split(n).join('');
    if (DOWNFALL.test(bare)) fail(`说了败方下场：${x.text}`);
    if (/说说|换人了|打起来了|倒下/.test(x.text)) fail(`口语或误报伤亡：${x.text}`);
    if (!/^[\u3400-\u4dbf\u4e00-\u9fff，。！？、·]+$/.test(x.text)) fail(`有不该念的字符：${x.text}`);
    if (!/[。！？]$/.test(x.text) || /[，。！？、]{2}/.test(x.text)) fail(`标点不对：${x.text}`);
    if (x.text.length > 60) fail(`太长（${x.text.length} 字）：${x.text}`);
    for (const f of facts) {
        if (!x.text.includes(f)) continue;
        if (x.t - (lastSaid.get(f) ?? -Infinity) < 38 * 60_000) fail(`四十分钟内重复：${f}`);
        lastSaid.set(f, x.t);
    }
}
for (const x of log) {
    if (/仅余.+人|余兵|尚余约.+人，.+止步/.test(x.text) && x.phase !== 'live') toldLeft++;
    if (/止步/.test(x.text)) toldLoser++;
}
const q = (a: number[], p: number) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] ?? 0;
console.log(sample);
const special = log.filter(x => /真交过手|真打过|才出生|决赛|冠军|时间|打平|再打|关，/.test(x.text));
console.log('\n少见的句子抽看：\n' + Array.from({ length: 24 }, () => special[Math.floor(rnd() * special.length)]?.text).join('\n'));
console.log(`\n${matches} 场 ${log.length} 句。赛前稿 ${q(preLen, 0.1).toFixed(0)}～${q(preLen, 0.9).toFixed(0)} 秒，${countdownSec} 秒倒数内报完对阵 ${matches - preCut} 场；战中开口占 ${(q(talk, 0.5) * 100).toFixed(0)}%，`
    + `两句间隔中位 ${q(silences, 0.5).toFixed(1)} 秒、最长 ${q(silences, 1).toFixed(1)} 秒`);
console.log(`换将破墙 ${wanted} 件，漏报 ${missed} 件；从发生到开口中位 ${q(latency, 0.5).toFixed(1)} 秒、九成在 ${q(latency, 0.9).toFixed(1)} 秒内；提前合成好的占 ${(log.filter(x => x.ready).length / log.length * 100).toFixed(0)}%`);
console.log(`战中同场逐字重播 ${repeated} 次，略去队名、人名和数字后同场重复句式 ${repeatedForms} 次（各场首句不计）`);
console.log('一场里重复最多的句式：' + [...formMax].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([f, n]) => `${n} 遍「${f}」`).join('　'));
const pct = (a: number, b: number) => `${a}/${b}（${(100 * a / Math.max(1, b)).toFixed(0)}%）`;
console.log(`赛后余兵念到 ${pct(toldLeft, decided)}，败方念到 ${pct(toldLoser, decided - crowns)}，冠军回顾念完 ${pct(crownsDone, crowns)}，观众的兵点名 ${pct(squadsTold, squadsOut)}，第五将的援军点名 ${pct(lateTold, lateOut)}`);
for (const b of bests) {
    const said = log.slice(Math.max(0, b.at - 3), b.at + 6).find(x => x.phase !== 'live' && /头功|功劳|看台义士/.test(x.text));
    if (!said) continue;
    bestTold++;
    if (!b.who.some(n => said.text.includes(n))) fail(`观众头功点错人：${said.text}（${b.who}）`);
    if (!said.text.startsWith('观众头功，') && !said.text.includes(cnInt(b.kills))) fail(`观众头功数目不对：${said.text}（${b.kills}）`);
}
console.log(`平均每场招呼看客 ${(invites / matches).toFixed(1)} 回，观众战功 ${(squadNews / matches).toFixed(1)} 句；赛后观众头功念到 ${pct(bestTold, bests.length)}`);
console.log(`载入时两家来历都讲到 ${pct(bothTold, matches)}，只讲到一家 ${oneTold}，各讲两句 ${pct(fourTold, matches)}；载入时开口占 ${(q(loadTalk, 0.5) * 100).toFixed(0)}%；压过号角 ${over.filter(x => x > 0).length} 场，最多 ${q(over, 1).toFixed(1)} 秒`);
console.log(`有天气的场次讲到影响 ${pct(skyTold, skyMatches)}，平均每场 ${(skyLines / Math.max(1, skyMatches)).toFixed(1)} 句`);
if (skyTold < skyMatches * 0.9) fail(`天气影响没讲 ${skyMatches - skyTold}/${skyMatches}`);
if (bothTold < matches * 0.9) fail(`两家来历没讲全 ${matches - bothTold}/${matches}`);
console.log(`战中报兵力的句子 ${pct(statusLines, liveLines)}，连报三句 ${statusRuns} 次；现场描写 ${pct(sceneLines, liveLines)}`);
for (const i of echoDue) { flipped++; if (log.slice(i - 3, i + 4).some(x => /度反转，终是/.test(x.text))) echoed++; }
if (missedSample) console.log('\n漏报决战开场一例：\n' + missedSample);
console.log(`\n决战一例：\n${climaxSample}`);
console.log(`\n主将败阵 ${takeovers} 位，报出 ${pct(takenTold, takeovers)}；隔多久报出：中位 ${q(fallWait, 0.5).toFixed(1)} 秒、九成在 ${q(fallWait, 0.9).toFixed(1)} 秒内`);
if (takenTold < takeovers * 0.95) fail('武将阵亡没播报');
console.log(`\n双方第五将势均力敌 ${finals} 场，报出决战 ${pct(finalsTold, finals)}；平均 ${(finalSec / Math.max(1, finals)).toFixed(0)} 秒 ${(finalLines / Math.max(1, finals)).toFixed(1)} 句，开口占 ${(100 * finalTalk / Math.max(1, finalSec)).toFixed(0)}%，两句间隔中位 ${q(finalGaps, 0.5).toFixed(1)} 秒、最长 ${q(finalGaps, 1).toFixed(1)} 秒`);
console.log(`决战中易手 ${flips} 次，报出 ${pct(flipsTold, flips)}；两度以上反转的场次，胜负句呼应 ${pct(echoed, flipped)}`);
if (finalsTold < finals * 0.95) fail(`决战开场漏报 ${finals - finalsTold}/${finals}`);
if (flipsTold < flips * 0.8) fail(`决战反超漏报 ${flips - flipsTold}/${flips}`);
if (q(finalGaps, 1) > 10) fail(`决战中冷场 ${q(finalGaps, 1).toFixed(0)} 秒`);
if (toldLeft < decided * 0.9 || toldLoser < (decided - crowns) * 0.85) fail('赛后战果大半没念出来');
if (crownsDone < crowns) fail('冠军回顾没念完就开了新一届');
if (squadsTold < squadsOut * 0.85 || lateTold < lateOut * 0.85) fail('观众的兵上场没点名');
if (bestTold < bests.length * 0.55) fail("赛后观众头功大半没念出来");   // 十五秒倒数里排在战果后面，名字长的场次来不及，提示条上照样有
if (preCut > matches * 0.01) fail(`倒数内没报完对阵 ${preCut} 场`);
if (preBusy > matches * 0.06) fail(`观众回执把对阵挤出倒数 ${preBusy} 场`);
if (lateHorn) fail(`开战号角响了还没报完对阵 ${lateHorn} 场`);
if (q(silences, 1) > 20) fail(`战中冷场 ${q(silences, 1).toFixed(0)} 秒`);
if (missed / wanted > 0.06) fail(`换将破墙漏报 ${missed}/${wanted}`);
if (errors.size) {
    console.error(`\n不合格 ${errors.size} 种：`);
    for (const [what, n] of [...errors].slice(0, 40)) console.error(`  ${n} 次　${what}`);
    process.exit(1);
}
console.log(`败局已定报大势 ${lastCalls} 句`);
console.log('全部合格');
