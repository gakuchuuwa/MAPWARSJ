/**
 * 晋级赛解说（2026-12-22 主人「做，先做播报」；2026-12-23 升级民国通俗演义评书体）：云健一个人，从签表页一直讲到分出胜负。
 *
 * 这里只决定「此刻该说哪一句、用什么口气」；开口、提前合成由 QuickBattle 接到 SpeechAnnouncer。
 *   · 一句念完才接下一句，不掐半句；要紧的先说，过时的丢掉；直播间那边（感谢订阅）有话在排队就让。
 *   · 只说画面上真发生的事和有出处的史实（TournamentFacts、经典战表、主线表），没资料就不说，绝不现编。
 *   · 战报用民国演义评书体（半文半白、短句脆爽、带评点钩子，不用民国专属现代词）。兵力含后备，增减不能当作伤亡。
 */
import { CHRONICLE_MAINLINE } from '../data/chronicle/ChronicleMainline.generated';
import { sixLine } from '../audio/BattleLines';
import { customOf, dressWar } from '../audio/WarCustoms';
import { getGeneralEliteConfig } from '../data/ExpeditionLegions';
import { getRawGeneralByGeneralId } from '../data/FactionGenerals';
import { getGeneralCulture } from '../data/GeneralCulture';
import { getGeneralProfile } from '../data/general-skills/profiles';
import { GENERAL_FIRST_BATTLES, getGeneralClassicBattles } from '../data/GeneralFirstBattles';
import { GENERAL_LIFE_YEARS } from '../data/GeneralLifeYears';
import type { TacticalSixSet } from '../data/TacticalSkillCatalog';
import type { LegionRowClass } from '../types/LegionRowOrder';
import type { WeatherKind } from '../world/environment/weatherCatalog';
import { TOURNAMENT_FACTION_FACTS, TOURNAMENT_FACTION_HISTORY, TOURNAMENT_GENERAL_FACTS, TOURNAMENT_SKIP_CLASHES } from './TournamentFacts';
import { SpeechPace, sceneTone } from './SpeechPace';

type Side = 0 | 1;

/** pace：接着上一句慢慢变过来的实际语速，见 SpeechPace；不填就照 rate 念 */
export interface Tone { rate: number; pitchHz: number; pace?: number }

/** 嗓子：由 QuickBattle 接到 SpeechAnnouncer（自检脚本里是假的） */
export interface CommentVoice {
    /** 此刻能不能开口（没人在说话，也没有观众的话在排队） */
    ready(): boolean;
    speak(text: string, tone: Tone, onDone: () => void): void;
    /** 提前合成，轮到这句时零等待 */
    prefetch(text: string, tone: Tone): void;
    /** 换场或停播时清空旧场尚未开始的预合成队列 */
    clearPrefetch?(): void;
}

/** from：从同文化别家请来的将，填他自己的势力名；本队势力的人不填 */
export interface CommentGeneral { id: string; name: string; from?: string }
export interface CommentTeam {
    factionId: string;
    name: string;
    /** 按出场次序 */
    generals: CommentGeneral[];
    /** 本届已经赢过的对手队名，先赢的在前 */
    beaten: string[];
}
export interface CommentMatch {
    /** 第几场（1 起） */
    no: number;
    /** 这一轮还剩几队（64、32、16、8、4、2） */
    size: number;
    teams: [CommentTeam, CommentTeam];
    /** 本届至今胜方余兵最少的一场剩多少人；没打过或记录不全是 null */
    closest: number | null;
    /** 这一轮的头一场 */
    opensRound: boolean;
    /** 这一轮的全部队名 */
    field: string[];
}

/** 战况快照，由 Scene13WarLayer.getTournamentLive() 给，约 0.4 秒一次 */
export interface TournamentLive {
    /** 列阵还剩几秒（真实秒，0 ＝ 已经开打） */
    deployLeft: number;
    /** 离时限还有几秒（画面上那只钟的秒，比真实时间走得快，所以解说不报具体分钟） */
    remainingSec: number;
    /** 首次交锋信号 */
    blooded: boolean;
    over: boolean;
    /** 镜头已推近收场特写，一方只剩三个兵以内 */
    closing?: boolean;
    /** 双方还有多少人（场上＋没上场的） */
    troops: [number, number];
    /** 双方当前掌帅的武将：主将队全部战死才换（见 Scene13WarLayer.tickTournamentCommand），往往晚于下一位领兵上场 */
    generalId: [string | null, string | null];
    /** 双方已有几位武将领兵上场 */
    out: [number, number];
    /** 双方已阵亡（主将队死光）的武将，按先后 */
    fallen: [string[], string[]];
    /** 最后一将还守在自家城中心 */
    sentry: [boolean, boolean];
    /** 双方要塞三圈墙各自有没有缺口：[内城, 中圈石墙, 外圈栅栏] */
    breach: [boolean[], boolean[]];
    /** 双方各放了几计，最近一计是哪一套、叫什么 */
    casts: [number, number];
    lastSix: [TacticalSixSet | null, TacticalSixSet | null];
    lastSkill: [string, string];
    /** 战场上此刻看得见的天气 */
    weather: WeatherKind | null;
    /** 双方最近上场那位武将这一军的兵种，前排在前 */
    rows: [LegionRowClass[], LegionRowClass[]];
    /** 敌军在本方要塞里各有多少人：[内城, 石墙内, 外栅内]，三圈分开算 */
    inside: [number[], number[]];
    /** 双方场上的攻城器械 */
    siege: [number, number];
    /** 双方已上阵的观众兵，按上阵先后：谁领的、斩敌多少、还剩多少人 */
    viewers: [ViewerSquad[], ViewerSquad[]];
}

/**
 * 败局已定的是哪一方：再无多少人马，对面却有三倍以上。还分不出就是 null。
 * 🔴 [2026-12-29 主人「镜头一启动，说明败局已定了，可是此时还会播报一些双方相持的话语」] 从大约十秒前就不再说战况，只报一句大势，留白等胜负。
 */
export function losingSide(troops: readonly [number, number], initial: number): Side | null {
    const f: Side = troops[0] < troops[1] ? 0 : 1, less = troops[f];
    return less > 0 && less < Math.min(1500, initial * 0.15) && troops[1 - f] >= less * 3 ? f : null;
}
/** 败局已定以后，隔这么久还没打完，才再报一句 */
export const LAST_CALL_MS = 12_000;

export interface ViewerSquad { who: string; kills: number; men: number }

/** 口气：语速、音高随战况走；真念多快由 SpeechPace 照场面收窄、逐句过渡（2026-12-23 收紧高潮音高至 +12Hz 内，防云健发尖，靠抑扬对比出评书张力） */
export const TONE = {
    open: { rate: 0.98, pitchHz: 0 },
    story: { rate: 0.88, pitchHz: -3 },
    tease: { rate: 0.96, pitchHz: -1 },
    plain: { rate: 1.00, pitchHz: 0 },
    enter: { rate: 1.12, pitchHz: 6 },
    record: { rate: 0.95, pitchHz: -2 },
    breach: { rate: 1.18, pitchHz: 10 },
    tense: { rate: 1.15, pitchHz: 8 },
    endgame: { rate: 1.08, pitchHz: 4 },
    win: { rate: 1.20, pitchHz: 10 },
    /** 双方第五将决战：先提一口气，兵力见底或内城告急再提一口 */
    climax: { rate: 1.18, pitchHz: 9 },
    brink: { rate: 1.24, pitchHz: 12 },
} as const satisfies Record<string, Tone>;

// ───────────────────────────── 数字念法 ─────────────────────────────

const DIGITS = '零一二三四五六七八九';

/** 整数念法。单独一个 2：数人数年念「两」，排名次（liang=false）念「二」 */
export function cnInt(n: number, liang = true): string {
    if (n === 0) return DIGITS[0];
    if (n === 2 && liang) return '两';
    let out = '';
    if (n >= 10000) { out = cnInt(Math.floor(n / 10000)) + '万'; n %= 10000; }
    let zero = false;
    for (const [unit, name] of [[1000, '千'], [100, '百'], [10, '十'], [1, '']] as const) {
        const d = Math.floor(n / unit) % 10;
        if (!d) { zero ||= out !== ''; continue; }
        if (zero) { out += DIGITS[0]; zero = false; }
        out += (unit === 10 && d === 1 && out === '' ? '' : unit >= 100 && d === 2 ? '两' : DIGITS[d]) + name;
    }
    return out;
}

/** 人数：过万取整千，过千取整百，过百取整十 */
export function cnTroops(n: number): string {
    const step = n >= 10000 ? 1000 : n >= 1000 ? 100 : n >= 100 ? 10 : 1;
    return cnInt(Math.round(n / step) * step);
}

/** 年份逐字念：前 216 → 公元前二一六年，621 → 公元六二一年，1453 → 一四五三年 */
export function cnYear(y: number): string {
    return (y < 0 ? '公元前' : y < 1000 ? '公元' : '') + [...String(Math.abs(y))].map(c => DIGITS[Number(c)]).join('') + '年';
}

// ───────────────────────────── 史料 ─────────────────────────────

/** 交战地点只给乱斗用（据点旁打过哪一仗） */
export interface Clash { year: number; name: string; a: string; b: string; lat?: number; lng?: number }
let clashTable: Clash[] | null = null;

/** 历史上真交过手的两位（经典战表＋编年史主线），首次用到时建一次 */
export function clashes(): readonly Clash[] {
    if (clashTable) return clashTable;
    const seen = new Set<string>();
    const out: Clash[] = [];
    const add = (year: number, name: string, a?: string, b?: string, lat?: number, lng?: number) => {
        if (!a || !b || a === b) return;
        const na = realName(a), nb = realName(b);
        if (!na || !nb || [name, shortBattle(name)].some(w => TOURNAMENT_SKIP_CLASHES.has(`${w} ${na} ${nb}`) || TOURNAMENT_SKIP_CLASHES.has(`${w} ${nb} ${na}`))) return;
        // 同名不同人：莱尼亚诺之战的腓特烈一世，表里挂的是晚两百年的勃兰登堡那位。那年不在世就不算，卒年多是推定，放宽一年
        const lived = (id: string) => { const l = GENERAL_LIFE_YEARS[id]; return !l || (year >= l.birth && year <= l.death + 1); };
        if (!lived(a) || !lived(b)) return;
        if (name.length > 9 || !/(?:战|役|围)$/.test(name) || /[A-Za-z0-9逃退降死]/.test(name)) return;   // 长名、怪名念不顺
        const key = [year, ...[a, b].sort()].join('|');
        if (seen.has(key)) return;
        seen.add(key);
        out.push({ year, name: shortBattle(name), a, b, lat, lng });
    };
    for (const id of Object.keys(GENERAL_FIRST_BATTLES)) {
        for (const b of getGeneralClassicBattles(id)) add(b.battleYear, b.battleName, id, b.enemyGeneralId, b.targetLat, b.targetLng);
    }
    for (const ev of CHRONICLE_MAINLINE) add(ev.year, ev.title, ev.battle?.generalId, ev.battle?.enemyGeneralId, ev.battle?.targetLat, ev.battle?.targetLng);
    return clashTable = out;
}

/** 「黑山破突厥之战、金陵灭南唐之战」念出来拗口，只留地名：黑山之战、金陵之战 */
export const shortBattle = (name: string): string => name
    .replace(/^(?:马隆平凉州|忽必烈围攻)/, '')
    .replace(/^(秦灭[楚燕]).+战$/, '$1之战')
    .replace(/^(.{2,}?)(?:水陆|前秦|反击|攻克|五路|突围|祖逖)?(?:[灭破擒斩御阻讨定伐夹抗]|平(?!原))(?!之战|战役).+战$/, '$1之战');

/** 有名有姓才念；「守将、弩手」这类占位名、「呼衍王二」这类编号名不算人名 */
export function realName(id: string): string | null {
    const name = getRawGeneralByGeneralId(id)?.general.generalName;
    return name && !/[A-Za-z0-9]|(?:守将|统帅|守帅|督帅|统领|主将|武将|领主|盟主|首领|守丞|弩手|骑将|渠帅|豪帅|大豪|酋长|族长|头目|长老|长官|战酋|战帅|余党|讨捕军|(?<!十)二)$/.test(name) ? name : null;
}

/** 一位武将能讲的话，接在人名后面念：先手写短句，再从战役表补「历史上和谁在哪一战交过手」；都没有就是空 */
export function generalFacts(id: string): readonly string[] {
    const written = TOURNAMENT_GENERAL_FACTS[id] ?? [];
    const own = realName(id);
    if (!own) return written;
    const met: string[] = [];
    for (const c of clashes()) {
        if (c.a !== id && c.b !== id) continue;
        const foe = realName(c.a === id ? c.b : c.a)!;
        // 战役名里已经带着人名的（「平曹嶷之战」）念出来重复；手写句讲过的那一战不再提；同一个对手只提一次（两张表常把一仗写成两个名字）
        if (met.some(t => t.includes(foe)) || c.name.includes(foe) || c.name.includes(own) || written.some(w => w.includes(foe) || w.includes(c.name.slice(0, 2)))) continue;
        met.push(`昔年${c.name}，曾与${foe}交锋`);
        if (met.length === 2) break;
    }
    return [...written, ...met];
}

/** 一队的来历，接在队名后面念：写好的小史，再加请来了哪些别家武将（只点两位的名，免得一口气念不完） */
export function teamTales(t: Pick<CommentTeam, 'factionId' | 'generals'>): string[] {
    const guests = t.generals.filter(g => g.from), rest = guests.length > 2 ? `等${cnInt(guests.length)}员武将` : '';
    const names = guests.slice(0, 2).map(({ name, from }, i) => i && from === guests[0].from ? `、${name}` : (i ? '，' : '') + (name.startsWith(from!) ? name : from + name));
    return [...TOURNAMENT_FACTION_HISTORY[t.factionId] ?? [], ...guests.length ? [`邀得${names.join('')}${rest}，前来助阵`] : []];
}

/** 两人都有确切生卒、又碰不上面：早的那位去世多少年后，晚的那位才出生 */
export function lifeGap(x: CommentGeneral, y: CommentGeneral): { early: string; late: string; years: number } | null {
    const lx = GENERAL_LIFE_YEARS[x.id], ly = GENERAL_LIFE_YEARS[y.id];
    if (!lx || !ly || lx.kaoju || ly.kaoju) return null;
    const between = (death: number, birth: number) => birth - death - (death < 0 && birth > 0 ? 1 : 0);   // 没有公元零年
    if (between(lx.death, ly.birth) > 0) return { early: x.name, late: y.name, years: between(lx.death, ly.birth) };
    if (between(ly.death, lx.birth) > 0) return { early: y.name, late: x.name, years: between(ly.death, lx.birth) };
    return null;
}

// ───────────────────────────── 词 ─────────────────────────────

const ROUND_NAME: Record<number, string> = { 64: '六十四进三十二', 32: '三十二进十六', 16: '十六强赛', 8: '八强赛', 4: '半决赛', 2: '决赛' };
const NEXT_NAME: Record<number, string> = { 64: '三十二强', 32: '十六强', 16: '八强', 8: '四强', 4: '决赛' };

/** 天气：开战时一句，战到中途再提一句 */
export const SKY: Record<WeatherKind, { open: readonly string[]; still: string }> = {
    SNOW: { open: ['漫天大雪纷飞，两军顶风冒雪摆开阵势。', '彤云密布，大雪落满两军旌旗。'], still: '大雪未歇' },
    BLIZZARD: { open: ['朔风卷雪扑面而来，两军迎风接战。', '风雪大作，天地一色，偏要在此分个高下。'], still: '风雪未歇' },
    DRIZZLE_MIST: { open: ['细雨如烟，两军就在这迷蒙雨幕里动起手来。', '烟雨迷蒙，旌旗半湿，战鼓却已敲响。'], still: '细雨未歇' },
    MONSOON_SQUALL: { open: ['骤雨倾盆而下，两军竟在瓢泼大雨中相争。', '大雨如注，却压不住阵前如雷战鼓。'], still: '骤雨未歇' },
    SEA_STORM: { open: ['狂风夹着暴雨席卷而来，两军冒雨相争。'], still: '风雨未歇' },
    SEA_FOG: { open: ['浓雾弥漫，两军旌旗在雾里若隐若现。', '大雾锁住两座营垒，两军便在雾中交起手来。'], still: '浓雾未散' },
    SANDSTORM: { open: ['黄沙蔽日，两军迎着漫天风沙厮杀。', '风沙漫天，旌旗难辨，战事却已打响。'], still: '风沙未歇' },
    GALE: { open: ['狂风大作，吹得两军旌旗猎猎作响。'], still: '狂风未歇' },
    FREEZE: { open: ['天寒地冻，两军踏着白霜便即交兵。'], still: '寒气未消' },
    HEATWAVE: { open: ['烈日当空，两军顶着酷暑在阵前相争。'], still: '暑气未消' },
};

/** 天气拖累的是谁：坐骑、弓弩、火器，或两军全体 */
export type SkyHit = 'horse' | 'bow' | 'gun' | 'all';
export const SKY_ARMS: Record<SkyHit, readonly LegionRowClass[]> = { horse: ['骑兵', '弓骑'], bow: ['弓手', '弩手'], gun: ['火器'], all: [] };

/**
 * 天气对战事的影响（2026-12-23 主人「把天气效果的影响添加到战争播报中，以民国时期小说风格笔法」）。
 * 照 Scene13LandWeather 的真实效果写：拖慢脚步、缩短射程、射偏、火器哑火；那种天气没有的影响不写。＃ 处念「某军骑兵」。
 */
export const SKY_HIT: Record<WeatherKind, Partial<Record<SkyHit, readonly string[]>>> = {
    SEA_STORM: {
        horse: ['风狂雨骤，遍地泥浆，＃四蹄深陷，哪里还驰骋得开！', '只苦了＃，泥水直漫到坐骑腿弯，一步一滑。', '暴雨如注，＃浑身湿透，任你快马加鞭，也奔不起来。'],
        bow: ['雨打弓弦，＃力道先泄了三分，箭去便如醉汉一般。', '风急雨骤，＃弓弦尽湿，箭才离手，早被吹得歪了。', '＃冒雨放箭，怎奈弦软风狂，箭到半途，便斜斜栽进泥里。'],
        gun: ['大雨浇透火绳，＃举火再三，偏有许多不响。', '火药受了潮气，＃点了又点，时响时哑，急煞旁人。', '任你＃本领了得，遇着这场大雨，也只得时时哑火。'],
        all: ['风雨扑面，两军步履艰难，一寸泥地，也要挣上半晌。', '泥水四溅，两军冒雨而进，脚下都似坠了铅块。'],
    },
    MONSOON_SQUALL: {
        horse: ['大雨把旷野泡作一片泥塘，＃拔蹄都难，冲势大减。', '骤雨如泼，＃蹄下打滑，往日的快捷，先打了折扣。', '泥浆溅起老高，＃只管催鞭，坐骑却快不起来。'],
        bow: ['雨水浸透弓弦，＃拉得开，却射不远。', '骤雨迷眼，＃一阵箭放出去，歪歪斜斜，落空的委实不少。', '弓怕雨，弦怕潮，＃偏偏两样都撞上了！'],
        gun: ['大雨浇头，＃护得住火药，护不住火绳，时时哑火。', '火绳叫雨水打湿，＃点了又点，时响时哑。', '火器最怕落雨，＃今日算是遇着了对头！'],
        all: ['骤雨把地皮泡得稀烂，两军拖泥带水，都快不起来。', '大雨横浇，两军浑身湿透，脚步先沉了几分。'],
    },
    DRIZZLE_MIST: {
        horse: ['细雨润湿草皮，＃蹄下微滑，只得收着几分脚力。', '烟雨里地皮渐软，＃跑动起来，终究慢了一线。'],
        bow: ['细雨沾弦，＃放出箭去，比平日软了一分。', '雨丝虽细，久了也浸弦，＃这一阵箭，便略欠些准头。', '雨气蒙蒙，沾上弓弦，＃箭势微微发飘。'],
        gun: ['雨丝虽细，却最扰火药，＃间或便有一两声哑火。', '细雨沾湿火绳，＃须得遮遮掩掩，方才放得响。'],
        all: ['细雨霏霏，脚下渐滑，两军来去，都慢了一拍。', '烟雨迷蒙，道路湿滑，两军步子都放慢了些。'],
    },
    SEA_FOG: {
        bow: ['大雾锁阵，＃望不见远处，须得逼到近前，方敢放箭。', '白茫茫一片，＃只听得喊杀，却寻不见靶子。', '雾气迷眼，＃空有远射的本领，此刻也只好凑近了打。'],
        gun: ['浓雾遮眼，＃火器虽利，也须走到近处，才看得清人。', '雾里看人，影影绰绰，＃举着火器，迟迟认不准靶子。'],
        all: ['雾浓如幕，稍远些便辨不清旗号，弓弩火器都失了远射之利。'],
    },
    SNOW: {
        horse: ['雪深路滑，＃喷着白气，一步一探，快不起来。', '大雪铺地，＃蹄声都闷了，冲起来也慢了几分。'],
        bow: ['雪片扑面，＃眯着眼放箭，十箭里总要飘去一两箭。', '大雪迷眼，指头冻僵，＃手上失了分寸，箭也偏了。', '雪气凝弦，＃箭去无力，未及远处，先已栽进雪里。'],
        gun: ['雪片落进火门，＃拂了又拂，仍有几声哑火。', '天寒雪紧，＃呵着手点火，药湿绳潮，时响时哑。'],
        all: ['两军踏雪而进，雪地绊脚，步子都沉了几分。', '大雪纷纷，脚下深一步，浅一步，两军都快不起来。'],
    },
    BLIZZARD: {
        horse: ['朔风卷雪，＃低头顶风，步步艰难。', '风雪如刀，＃催鞭再三，坐骑只是快不得。'],
        bow: ['风雪正狂，＃一箭出去，转眼便叫北风卷了去。', '狂风裹雪，＃睁不开眼，拉不满弦，箭箭发飘。', '风雪漫天，＃望出去只一片白，远处哪里还射得到！'],
        gun: ['风雪扑灭火绳，＃背着风点了又点，方才放得一响。', '雪灌火门，＃急得跺脚，这火器偏是时响时哑。'],
        all: ['风雪扑面，两军弯着腰往前挣，走一步，便要歇半步。', '天地皆白，寒气彻骨，两军手脚都已冻得不听使唤。'],
    },
    SANDSTORM: {
        horse: ['黄沙扑面，＃坐骑闭目低头，任凭鞭打，也不肯快走。', '沙软风狂，＃蹄下借不上力，冲势先弱了。'],
        bow: ['风沙打得人睁不开眼，＃眯着眼放箭，准头全凭天意！', '狂沙横卷，＃箭才离弦，便叫风吹偏了去。', '黄尘蔽日，稍远些已是人影难辨，＃这箭也射不远了。'],
        gun: ['沙粒钻进火门，＃一面吹，一面点，时响时哑。', '风沙里火绳明灭不定，＃也使不出十分威风。'],
        all: ['黄沙漫天，两军掩面而进，步子都慢了下来。', '风沙灌耳，两军迎着沙子苦苦前挪，一步沉过一步。'],
    },
    GALE: {
        bow: ['大风横吹，＃箭才离弦，便斜斜飘了开去。', '风势不小，＃瞄得虽准，箭却由不得人。', '狂风作怪，＃对着东面放箭，偏要落到南边去。'],
        gun: ['狂风吹得火绳乱晃，＃偶有一两声哑火。'],
        all: ['狂风卷地，空中的箭叫它一吹，东一支，西一支，都失了准头。'],
    },
    FREEZE: {
        horse: ['冻土又硬又滑，＃不敢放开四蹄。'],
        bow: ['天寒弦脆，＃不敢拉满，箭便射得近了。', '十指冻得发僵，＃放出箭去，也少了往日准头。'],
        gun: ['寒气侵骨，＃十响里总有一响是哑的。'],
        all: ['寒气彻骨，两军手脚冻得发僵，步子都沉了。'],
    },
    HEATWAVE: {
        horse: ['烈日当头，＃坐骑汗出如浆，脚力先乏了。'],
        bow: ['汗水迷眼，＃放箭也略欠准头。'],
        all: ['暑气蒸腾，两军甲胄烫手，一步一喘，都快不起来。', '日头毒辣，两军汗透衣甲，脚步渐渐沉了。'],
    },
};

export const CORPS: Partial<Record<LegionRowClass, string>> = {
    战象: '战象', 战车: '战车', 步兵: '步兵', 骑兵: '骑兵', 投掷: '投掷手', 弩手: '弩手', 弓手: '弓手', 弓骑: '弓骑兵', 火器: '火器手',
};

/** 出将那一刻的局势 */
type Mood = 'even' | 'behind' | 'ahead' | 'breached';

/** 并列队名：单字的补一个「军」字，「夏、契丹」念出来听不清 */
const listNames = (names: readonly string[]): string => names.map(n => n.length === 1 ? `${n}军` : n).join('、');

/** 观众点名：同一人发几队只念一遍，人多了只点头两个 */
export const callNames = (all: readonly string[]): string => {
    const names = [...new Set(all)];
    return names.length > 2 ? `${names[0]}、${names[1]}等${cnInt(names.length)}位` : names.join('、');
};

// 观众的兵，每队五百人（VIEWER_TROOPS）
export const SQUAD_OUT: readonly ((who: string, n: string, own: string, general: string) => string)[] = [
    (who, n, own, g) => `好个义气！${who}领兵${n}队，随${g}助阵${own}！`,
    (who, n, own, g) => `${own}阵中又添援手，正是${who}所领${n}队人马，与${g}同战！`,
    (who, n, own, g) => `${g}麾下忽添生力军，却是${who}率${n}队赶到，同助${own}！`,
    (who, n, own, g) => `${who}按捺不住，点起${n}队人马，径投${own}${g}帐下！`,
    (who, n, own, g) => `${own}喜得外援，${who}领${n}队人马，并入${g}部下！`,
    (who, n, own, g) => `说话间，${who}已引${n}队人马杀出，助${own}${g}一臂之力！`,
    (who, n, own, g) => `${who}仗义出兵，${n}队人马归${own}${g}调遣！`,
    (who, n, own, g) => `鼓声未歇，${who}亲领${n}队来投${own}，与${g}并肩而战！`,
    (who, n, own, g) => `${who}拔刀相助，率${n}队驰援${own}${g}！`,
    (who, n, own, g) => `且看${own}旗下，${who}领${n}队出阵，随${g}杀敌！`,
];
// 第五将已上阵：援军从城外来，正是最要紧的时候
const SQUAD_RESCUE: typeof SQUAD_OUT = [
    (who, n, own, g) => `援军到了！${who}率${n}队自城外杀来，驰援${own}${g}！`,
    (who, n, own, g) => `城外尘头大起！${who}领兵${n}队赶到，接应${own}${g}！`,
    (who, n, own, g) => `来得正好！${who}率${n}队杀到，${own}${g}又添一支生力军！`,
    (who, n, own, g) => `紧要关头，${who}点起${n}队人马，来与${own}${g}共担此局！`,
    (who, n, own, g) => `${own}五将尽出，偏还有义士来投！${who}领${n}队，直奔${g}旗下！`,
];
// 决战正酣时来的，多半接在「再无后援」后面
const SQUAD_TURN: typeof SQUAD_OUT = [
    (who, n, own, g) => `谁道再无后援？城外尘头大起，${who}领${n}队杀到，助${own}${g}！`,
    (who, n, own, g) => `且慢！${who}率${n}队从城外赶到，${own}${g}又添生力军！`,
    (who, n, own, g) => `变数来了！${who}领${n}队人马，直扑战团，来助${own}${g}！`,
    (who, n, own, g) => `都说底牌已尽，偏有${who}领${n}队来援，${own}${g}军心大振！`,
];
export const SQUAD_KILL_500: readonly ((who: string, own: string) => string)[] = [
    who => `好样的！${who}这一队，斩敌已过五百，一人换一人，不曾亏本！`,
    (who, own) => `${who}所部斩敌过五百，${own}阵前立下一功！`,
    who => `莫小看台下来客，${who}一队，斩敌已有五百余！`,
    (who, own) => `打得漂亮！${who}麾下已斩敌五百有余，助${own}杀开血路！`,
    who => `${who}这一支奇兵果然骁勇，阵前斩敌已逾五百！`,
    (who, own) => `${own}得此悍卒，${who}一队鏖战至今，斩敌过五百！`,
];
export const SQUAD_KILL_1000: readonly ((who: string, own: string) => string)[] = [
    who => `了不得！${who}一队斩敌过千，五百之众，当千人之用！`,
    (who, own) => `${who}所部愈战愈勇，斩敌已逾千人，${own}上下无不称快！`,
    who => `好个骁勇之士！${who}一队竟已斩敌过千，真乃奇功一件！`,
    (who, own) => `${own}阵中声威大振，${who}所部斩敌破千，以一敌二！`,
    who => `岂容小觑！${who}仅凭五百人马，硬生生斩敌千人以上！`,
    (who, own) => `战功赫赫！${who}领兵助阵${own}，斩敌数已然过千！`,
];
export const SQUAD_GONE: readonly ((who: string, kills: string, own: string) => string)[] = [
    (who, n) => `${who}那一队力战到最后一人，斩敌${n}，虽败犹荣！`,
    (who, n, own) => `${own}阵中，${who}所部已拼光了，临了斩敌${n}，端的硬气！`,
    (who, n, own) => `可叹${who}一队人马尽付沙场，斩敌${n}，这份义气，${own}记下了！`,
    (who, n) => `${who}所部血战到底，终是全军拼尽，留下斩敌${n}之功！`,
    (who, n, own) => `好生壮烈！${who}助阵${own}拼至末卒，共斩敌${n}！`,
    (who, n) => `${who}一队虽已折尽，却换得斩敌${n}，不负此番出阵！`,
    (who, n, own) => `沙场无情，${who}那一队已然拼光，为${own}换下敌军${n}人！`,
];

/** 战况还会变化。排到这一句时再看一眼，已不合时宜就略过。 */
type LiveText = string | ((s: TournamentLive) => string | null);

interface Line<Text extends LiveText = string> {
    text: Text;
    tone: Tone;
    prio: number;
    /** 赛前的话慢念，开打以后快念 */
    hot: boolean;
    /** 过了这个时刻就不说了 */
    until: number;
    /** 这个时刻之前先不说 */
    from: number;
    /** 时间不够念全句时改念这句 */
    brief?: string;
    /** 连播倒数里连 brief 也来不及，就只念这半句；再来不及就不念，给对阵让路 */
    least?: string;
    /** 再晚也要念 */
    must?: boolean;
    /** 这句讲的是哪一条势力小史、天气拖累了谁，念了才算讲过 */
    history?: string;
    /** 这句点的是哪一方新上阵的观众，念了才算点过名 */
    squad?: Side;
    /** 这句报的是哪一方武将阵亡，念了才算报过 */
    fell?: Side;
    /** 败局已定时报大势的那句，别的战况都给它让路 */
    last?: boolean;
}

export const COOL_FACT_MS = 40 * 60_000;

/** 晋级赛与乱斗共用的陆战交锋播报。 */
export const contactLines = (a: string, b: string): string[] => [
    `${a}与${b}两路人马，已在阵前交兵！`,
    `战端既开，${a}与${b}就此一决高下！`,
    `号角声落，${a}前锋已与${b}撞作一处！`,
    `说话间，${a}、${b}两军已在旷野接战！`,
    `鼓声震天，${a}与${b}短兵相接，硬仗打响！`,
    `两阵相逢，${a}直扑${b}，杀声立震四野！`,
    `旌旗相接，${a}与${b}前军已然交锋！`,
    `不由分说，${a}与${b}已在阵前摆开血战！`,
    `尘头大起，${a}兵马与${b}前阵猛然相撞！`,
    `刀枪并举，${a}与${b}就此展开厮杀！`,
    `两路兵锋相接，${a}与${b}霎时搅作一团！`,
    `才刚照面，${a}、${b}便已杀到一处！`,
    `一声呐喊震动沙场，${a}与${b}正面交锋！`,
    `鼓噪声中，${a}与${b}前阵已然交上了手！`,
    `两强相遇，寸步不让，${a}与${b}就此交兵！`,
    `战云密布，杀气腾腾，${a}迎头撞上${b}！`,
    `鼓角齐鸣，喊杀震天，${a}与${b}杀到一处！`,
];

/** 欧洲人来以前美洲没有马，这几家的将不能拍马、跃马。马普切后来学会了骑马，卡塔里、布兰特是十八世纪人，都不算 */
const NO_HORSE = new Set<string>(['AMERICA', 'INCA', 'MAYANS', 'MUISCA', 'TUPI']);
const HORSE_AGE = new Set(['aimala_katali', 'bfe_joseph_brant']);
const ON_FOOT: readonly (readonly [string, string])[] = [
    ['探马', '探子'],
    ['拍马迎敌', '挺身迎敌'], ['拍马出阵', '昂然出阵'], ['拍马率军', '率军'], ['拍马领兵', '领兵'],
    ['横刀跃马', '挺身当先'], ['挺枪跃马', '挺身赴敌'], ['跃马提兵', '提兵'], ['马蹄疾响', '鼓声疾响'],
];
/** 这位武将的军中没有马（乱斗解说共用） */
export const isHorseless = (generalId: string): boolean => NO_HORSE.has(getGeneralCulture(generalId) ?? '') && !HORSE_AGE.has(generalId);
const onFoot = (text: string, generalId: string): string => isHorseless(generalId)
    ? ON_FOOT.reduce((s, [horse, foot]) => s.replace(horse, foot), text) : text;

export class TournamentCommentary {
    private match: CommentMatch | null = null;
    private phase: 'idle' | 'pre' | 'live' | 'post' = 'idle';
    /** 按次序念的稿子：赛前、赛后用 */
    private script: Line[] = [];
    /** 赛中发生的事，要紧的先说 */
    private events: Line<LiveText>[] = [];
    private prev: TournamentLive | null = null;
    /** 开场时双方一共多少人 */
    private startTroops = 0;
    private leader: Side | null = null;
    /** 双方第五将都已上阵、兵力又相近：全场的高潮 */
    private climax = false;
    /** 高潮里兵力易手几次；排着队还没念的那句反超 */
    private turns = 0;
    private turnLine: Line<LiveText> | null = null;
    /** 高潮里自上次易手（或上次报追近）以来，两军最多差过多少人 */
    private widest = 0;
    /** 双方各自最落后时，差距占两军总兵力的几成 */
    private worst: [number, number] = [0, 0];
    /** 开打后每 5 秒记一次双方兵力，留最近 40 秒 */
    private trail: [number, number][] = [];
    private trailAt = 0;
    /** 每场只说一次的事 */
    private done = new Set<string>();
    /** 每样话上次说的时刻（史料、兵力、放计……） */
    private lastAt = new Map<string, number>();
    /** 事先备好并提前合成的句子 */
    private planned = new Map<string, Line>();
    /** 双方下一位武将的出阵句，是按哪种局势备的 */
    private plannedMood: [string, string] = ['', ''];
    /** 弹幕接上没有；接上了才招呼看客出兵 */
    chatOn = false;
    /** 观众兵已点过名的有几队 */
    private squads: [number, number] = [0, 0];
    /** 武将阵亡已报过几位 */
    private mourned: [number, number] = [0, 0];
    /** 双方掌过帅、已经让人接掌的武将：败阵时据此分清是帅旗易手，还是仍由原来那位统领 */
    private relieved: [Set<string>, Set<string>] = [new Set(), new Set()];
    /** 还没报的阵亡从什么时候等起，没有就是 0 */
    private mournSince: [number, number] = [0, 0];
    /** 双方有观众兵等着点名，等了多久（起始时刻，0＝没有） */
    private squadSince: [number, number] = [0, 0];
    /** 本场天气的影响讲过没有 */
    private skyTold = false;
    private speaking = false;
    /** 实际开口的上一句，同时用作语音结束回调的凭据。 */
    private token: Line | null = null;
    private holdUntil = 0;
    private quietSince = 0;
    private fillGapMs = 3000;
    private nextFill: Line<LiveText> | null = null;
    /** 上一句闲话讲的是谁 */
    private lastAbout = '';
    /** 每种说法第几次开口时用的（跨场保留） */
    private lastPick = new Map<string, number>();
    private picks = 0;
    /** 跨场场次编号与句式冷却表：去掉势力名、武将名和数字后记录上次使用场次 */
    private matchSeq = 0;
    private formLastMatch = new Map<string, number>();
    /** 各位武将领兵上场时的兵力差；双方当前主将掌帅以来对面换过几将 */
    private genEnteredGap = new Map<string, number>();
    private genStreak: [number, number] = [0, 0];
    /** 双方最近一次用计快照，供十余秒后核验真实战局变化 */
    private castSnap: [{ skill: string; at: number; gap: number } | null, { skill: string; at: number; gap: number } | null] = [null, null];
    /** 本场真打出来的看点，各记在做到的那一方名下：破了对方的墙、主将久战或扳回劣势、兵力压倒对方一倍 */
    private matchStory = new Set<`${'siege' | 'hero' | 'blowout'}${Side}`>();
    /** 高潮以前兵力易手几次 */
    private swaps = 0;
    private readonly pace = new SpeechPace();

    constructor(
        private readonly voice: CommentVoice,
        private readonly now: () => number = () => Date.now(),
        private readonly rnd: () => number = Math.random,
    ) {}

    // ── 外面调的 ──

    /** 上一场没念完的收尾接着念，再报新对阵。同一场不重复介绍。 */
    pre(match: CommentMatch, countdownSec = Infinity): void {
        if (this.phase === 'pre' && this.match?.no === match.no
            && this.match.teams.every((t, i) => t.factionId === match.teams[i].factionId)) return;
        const tail = this.phase === 'post' ? this.script : [];
        this.matchSeq++;
        this.reset(match, 'pre');
        const [versus, ...rest] = this.preScript(match, countdownSec);
        const lead = this.leadLine(match);
        // 对阵要在倒数内报完：前面的话给它留足时间，来不及的就不念。胜负那句必念。
        const before = this.now() + countdownSec * 1000 - this.estMs({ ...versus, text: versus.brief! }) - 800;
        const early = [...tail, ...(lead ? [lead] : [])].map(l => ({
            ...l,
            ...(countdownSec <= 20 && l.must && l.brief ? { text: l.brief, brief: l.least, must: !l.least } : {}),
            until: before,
        }));
        const openVs = tail.length && countdownSec <= 20 && versus.brief ? { ...versus, text: versus.brief } : versus;
        // 载入画面讲两家来历。倒数只剩几秒又无话可说，就提前开讲
        this.script = [...early, openVs, ...rest, ...this.histories(match, this.now() + countdownSec * 1000 - 3500)];
        if (!tail.length) this.warm(this.script[0]);
    }

    /** 进了载入画面：对阵还没报的先报，随后讲两家来历，别的附加句不念了 */
    loading(): void {
        if (this.phase !== 'pre') return;
        this.script = this.script.filter(l => l.must || l.history).map(l => ({ ...l, from: Math.min(l.from, this.now()) }));
        this.warm(this.script[0]);
    }

    /** 两家来历：先各一句，还有工夫再各一句。同一家久没讲过的那句先讲 */
    private histories(m: CommentMatch, from: number): Line[] {
        const told = m.teams.map(t => teamTales(t)
            .sort((x, y) => (this.lastAt.get(x) ?? -Infinity) - (this.lastAt.get(y) ?? -Infinity) || 0));
        return [0, 1].flatMap(i => m.teams.flatMap((t, f) => told[f][i]
            ? [{ ...this.line(`${t.name}，${told[f][i]}。`, TONE.open), from, history: told[f][i] }] : []));
    }

    /** 开打期间每 0.4 秒喂一次战况 */
    live(s: TournamentLive): void {
        const m = this.match;
        if (!m || this.phase === 'post' || s.over) return;
        const p = this.prev;
        this.prev = s;
        if (!p) {
            this.phase = 'live';
            this.startTroops = s.troops[0] + s.troops[1];
            this.planAhead(m, s);
        }
        if (s.deployLeft > 0) return;
        if (!p || p.deployLeft > 0) {
            this.script = [];                       // 开打了，赛前没说完的不说了
            this.hold(2600);                        // 让开战号角先响
            const first = (live: TournamentLive) => live.generalId[0] === s.generalId[0] && live.generalId[1] === s.generalId[1];
            if (!this.fire('start', 12, first)) {
                const text = this.startLine(m, s);
                if (text) this.push(live => first(live) ? text : null, TONE.enter, 7, 12);
            }
            const sky = s.weather;
            if (sky) this.push(this.say(sky, SKY[sky].open), TONE.tease, 4, 18, 300);
            for (const f of [0, 1] as const) this.watchViewers(m, s, f);
            return;
        }
        if (this.now() - this.trailAt >= 5000) {
            this.trailAt = this.now();
            this.trail = [...this.trail.slice(-8), [...s.troops]];
        }
        if (s.blooded && !p.blooded) {
            const [a, b] = m.teams;
            this.push(this.say('contact', contactLines(a.name, b.name)), TONE.tense, 7, 8);
        }
        this.watchClimax(m, s);
        for (const f of [0, 1] as const) {
            // 中圈城门告破和守将出击常在同一刻，先报城防。
            this.watchWalls(m, p, s, f);
            this.watchGeneral(m, p, s, f);
            this.watchViewers(m, s, f);
            this.watchField(m, p, s, f);
            this.planEnter(m, s, f);
            this.watchTroops(m, p, s, f);
            this.watchSkill(m, p, s, f);
        }
        this.watchBalance(m, s);
        this.watchClock(m, p, s);
        this.watchSky(m, s);
    }

    /** 分出胜负（或打平） */
    post(winner: Side | 'draw', survivors: [number, number]): void {
        const m = this.match;
        if (!m || this.phase === 'post') return;
        this.phase = 'post';
        this.events = [];
        this.nextFill = null;
        this.script = winner === 'draw'
            ? [this.line('此战未分胜负，原阵再战！', TONE.win)]
            : this.winScript(m, winner, survivors);
        if (this.speaking || !this.voice.ready()) this.warm(this.script[0]);
    }

    /** 赛后的话还没念完。夺冠后签表页等它念完再抽新一届 */
    get recapping(): boolean {
        return this.phase === 'post' && (this.speaking || this.script.length > 0);
    }

    /** 离开晋级赛：没说的都不说了，正念着的一句让它念完 */
    stop(): void {
        this.reset(null, 'idle');
    }

    /** 每 0.4 秒看一次该不该开口 */
    tick(): void {
        const now = this.now();
        if (this.phase === 'idle' || this.speaking || now < this.holdUntil || !this.voice.ready()) return;
        const line = this.nextLine(now);
        if (line) this.utter(line);
    }

    // ── 排队 ──

    private reset(match: CommentMatch | null, phase: 'idle' | 'pre'): void {
        this.match = match;
        this.phase = phase;
        this.script = [];
        this.events = [];
        this.prev = null;
        this.leader = null;
        this.climax = false;
        this.turns = 0;
        this.turnLine = null;
        this.widest = 0;
        this.worst = [0, 0];
        this.trail = [];
        this.trailAt = 0;
        this.nextFill = null;
        this.done.clear();
        this.planned.clear();
        this.plannedMood = ['', ''];
        this.squads = [0, 0];
        this.mourned = [0, 0];
        this.relieved = [new Set(), new Set()];
        this.mournSince = [0, 0];
        this.squadSince = [0, 0];
        this.skyTold = false;
        this.genEnteredGap.clear();
        this.genStreak = [0, 0];
        this.castSnap = [null, null];
        this.matchStory.clear();
        this.swaps = 0;
        this.voice.clearPrefetch?.();
    }

    private line<Text extends LiveText>(text: Text, tone: Tone, prio = 0, ttlSec = Infinity, delayMs = 0): Line<Text> {
        const now = this.now();
        return { text, tone, prio, hot: this.phase !== 'pre', from: now + delayMs, until: now + ttlSec * 1000 };
    }

    private push(text: LiveText | null, tone: Tone, prio: number, ttlSec: number, delayMs = 0): void {
        if (!text) return;
        this.nextFill = null;
        const l = this.line(text, tone, prio, ttlSec, delayMs);
        this.events.push(l);
        // 跟在出将之后的掌故等上一句开口再合成，才知道是否需要重提姓名。
        if (tone !== TONE.record && (delayMs || this.speaking || this.events.length > 1)) this.warm(l);
    }

    /** 报兵力的军情。报过一次，空档里就先不接着报数 */
    private pushCount(text: (s: TournamentLive) => string | null, tone: Tone, prio: number, ttlSec: number): void {
        this.push(text, tone, prio, ttlSec);
        this.lastAbout = 'status';
        this.lastAt.set('status', this.now());
    }

    private hold(ms: number): void {
        this.holdUntil = Math.max(this.holdUntil, this.now() + ms);
    }

    /** 大约要念多久（实测云健 1.0 语速每秒约 3.9 个字） */
    private estMs(l: Line): number {
        return l.text.length / (3.9 * this.pace.peek(sceneTone(l.tone, l.hot).rate)) * 1000;
    }

    private nextLine(now: number): Line | null {
        const s = this.prev;
        while (this.script.length) {
            // 对阵优先。上一场收尾或观众回执占了时间，就跳过倒数内讲不完的附加句。
            if (this.script[0].from > now) return null;
            const next = this.script[0], fits = (l: Line) => now + this.estMs(l) + 800 < l.until;
            if (!fits(next) && next.brief) next.text = next.brief;
            if (!next.must && !fits(next)) { this.script.shift(); continue; }
            if (this.phase === 'live' && this.estMs(next) + 2300 >= (s?.deployLeft ?? 0) * 1000) return null;
            return this.script.shift()!;
        }
        if (this.phase !== 'live' || !s || s.deployLeft > 0) return null;
        // 败局已定，或镜头已推近最后几个兵：战况都作废，只报一句大势，留白等胜负
        const lost = losingSide(s.troops, this.startTroops / 2);
        if (lost !== null || s.closing) {
            this.nextFill = null;
            this.events = this.events.filter(l => l.last && l.until > now);
            if (!this.events.length && lost !== null && this.match && (this.once('lastCall') || now - this.quietSince >= LAST_CALL_MS)) this.events.push(this.lastCall(this.match, lost));
            const l = this.events.shift(), text = l && (typeof l.text === 'string' ? l.text : l.text(s));
            return text ? { ...l, text } : null;
        }
        const decisive = this.climax || s.remainingSec <= 60 || Math.min(...s.troops) < 10000;
        this.events = this.events.filter(l => l.until > now && !(decisive && l.tone === TONE.record));
        // 决战到了最后几百人，先静一拍等结果；僵住了再接着说。反超照报。
        if (this.done.has('climax') && Math.min(...s.troops) < 600 && now - this.quietSince < 6000) {
            this.events = this.events.filter(l => l.prio >= 10);
            if (!this.events.length) return null;
        }
        if (!this.events.length) {
            // 临近开口才备闲话。观众回执占用语音或战局有变时，绝不续念旧稿。
            const wait = this.quietSince + this.fillGapMs - now;
            if (this.nextFill && ((decisive && !this.climax) || now - this.nextFill.from > 2000)) this.nextFill = null;
            if (wait > 0) {
                if ((!decisive || this.climax) && wait <= 1600 && !this.nextFill) this.warm(this.nextFill = this.filler(decisive));
                return null;
            }
            const fill = this.nextFill ?? this.filler(decisive);
            this.nextFill = null;
            if (fill) this.events.push(fill);
        }
        this.events.sort((a, b) => b.prio - a.prio || a.from - b.from);
        while (this.events.length) {
            const i = this.events.findIndex(l => l.from <= now);
            if (i < 0) break;
            // 不急的话先留一口气，听听战场声。出将后紧跟的掌故除外。
            if (this.events[i].prio <= 6 && this.events[i].tone !== TONE.record && now - this.quietSince < 1500) return null;
            const [queued] = this.events.splice(i, 1);
            const text = typeof queued.text === 'string' ? queued.text : queued.text(s);
            if (!text) continue;
            // 同场不重讲原句。只约束空档解说，反超等再次发生的军情照报。
            if (queued.prio === 0) {
                if (!this.once(`fill:${text}`)) continue;
                // 人数在变，念出来的兵力差却可能相同。记下本场已报过的差额及占优方。
                if (this.lastAbout === 'status') {
                    this.lastAt.set('status', now);
                    const [x, y] = s.troops, diff = Math.abs(x - y);
                    const n = diff < 1000 ? cnInt(diff) : cnTroops(diff);
                    if (text.slice(0, -1).endsWith(`${n}人`)) this.done.add(`gap:${x > y}:${n}`);
                }
            }
            return { ...queued, text };
        }
        return null;
    }

    /** 去掉当前双方队名、将名与中文数字，得到跨场防重复的句式指纹 */
    private normalizeForm(text: string): string {
        let form = text;
        const m = this.match;
        if (m) {
            const names = [m.teams[0].name, m.teams[1].name, ...m.teams.flatMap(t => t.generals.map(g => g.name))]
                .sort((a, b) => b.length - a.length);
            for (const n of names) if (n && form.includes(n)) form = form.split(n).join('某');
        }
        return form.replace(/[零一二两三四五六七八九十百千万]+/g, '几');
    }

    /** 该句式在近几场是否刚用过（越大越新鲜） */
    private formFreshness(text: string): number {
        const prev = this.formLastMatch.get(this.normalizeForm(text));
        return prev === undefined ? 999 : this.matchSeq - prev;
    }

    /** 战鼓、令旗换成场上两家自己的器物 */
    private dress(text: string): string {
        return this.match ? dressWar(text, this.match.teams.map(t => ({ factionId: t.factionId, names: [t.name, ...t.generals.map(g => g.name)] }))) : text;
    }

    private utter(l: Line): void {
        this.token = l;
        if (l.history) this.lastAt.set(l.history, this.now());
        if (l.history?.startsWith('sky')) this.skyTold = true;
        if (l.squad !== undefined && this.prev) this.squads[l.squad] = this.prev.viewers[l.squad].length;
        if (l.fell !== undefined && this.prev) this.mourned[l.fell] = this.prev.fallen[l.fell].length;
        if (this.phase === 'live') this.formLastMatch.set(this.normalizeForm(l.text), this.matchSeq);
        this.speaking = true;
        this.voice.speak(this.dress(l.text), this.pace.take(sceneTone(l.tone, l.hot)), () => {
            if (l !== this.token) return;
            this.speaking = false;
            this.quietSince = this.now();
            this.fillGapMs = this.climax ? 1500 + this.rnd() * 1000 : 3500 + this.rnd() * 3000;   // 一句一喘气，中间留战场声
            this.hold(this.phase === 'live' ? 250 : 400);
        });
        // 趁这句在念，把下一句先合成好
        if (this.events[0]?.tone === TONE.record) this.warm(this.events[0]);
        else if (!this.events.length) this.warm(this.script[0]);
    }

    private warm(l: Line<LiveText> | null | undefined): void {
        if (!l) return;
        const text = typeof l.text === 'string' ? l.text : this.prev && l.text(this.prev);
        if (text) this.voice.prefetch(this.dress(text), sceneTone(l.tone, l.hot));
    }

    /** 同一件事几种说法轮着来：对齐六场滚动窗口，优先挑五场外未用过的句式，其次选距今更远且最久未用的 */
    private say<T>(key: string, texts: readonly T[]): T {
        const usedAt = (i: number) => this.lastPick.get(key + i) ?? 0;
        const freshRank = (i: number) => {
            if (this.phase !== 'live' || typeof texts[i] !== 'string') return 6;
            return Math.min(6, this.formFreshness(texts[i] as string));
        };
        const rank = texts.map((_, i) => freshRank(i));
        const start = Math.floor(this.rnd() * texts.length);
        let pick = start;
        for (let k = 1; k < texts.length; k++) {
            const i = (start + k) % texts.length;
            if (rank[i] > rank[pick] || (rank[i] === rank[pick] && usedAt(i) < usedAt(pick))) pick = i;
        }
        this.lastPick.set(key + pick, ++this.picks);
        return texts[pick];
    }

    private once(key: string): boolean {
        if (this.done.has(key)) return false;
        this.done.add(key);
        return true;
    }

    private cooled(key: string, ms: number): boolean {
        return this.now() - (this.lastAt.get(key) ?? -Infinity) >= ms;
    }

    /** 挑一条近来没说过的史料（手写的排在前面，先用）；都说过就没有 */
    private freshFact(facts: readonly string[], subject = ''): string | null {
        // 战局尚早，长掌故也讲得完；兵力过半耗去后，连人名约六秒以内，给军情让路。保留整句，不从半途截断。
        const max = this.phase !== 'live' ? Infinity : this.prev && Math.min(...this.prev.troops) >= 20000 ? 10_000 : 6000;
        const pick = facts.find(t => this.cooled(t, COOL_FACT_MS)
            && this.estMs(this.line(`${subject}，${t}。`, TONE.record)) <= max) ?? null;
        if (pick) this.lastAt.set(pick, this.now());
        return pick;
    }

    // ── 赛前 ──

    private preScript(m: CommentMatch, countdownSec: number): Line[] {
        const [a, b] = m.teams;
        const no = cnInt(m.no, false);
        const round = ROUND_NAME[m.size] ?? '';
        const out: Line[] = [this.line(
            m.size === 2 ? `六十四路雄师，如今只余两家。这一场便是决赛，${a.name}对阵${b.name}！`
                : m.size === 4 ? `半决赛打响，${a.name}对阵${b.name}，胜者便要踏进决赛！`
                    : this.say('open', [
                        `${round}，第${no}场。且看${a.name}，对阵${b.name}。`,
                        `第${no}场，${round}。这一回是${a.name}迎战${b.name}。`,
                        `第${no}场，${a.name}与${b.name}狭路相逢，一场恶战在所难免。`,
                        `第${no}场。左营${a.name}，右营${b.name}，两军就此摆开阵势！`,
                        `${round}，${a.name}会战${b.name}，且看谁主沉浮！`,
                        `第${no}场，${a.name}撞上${b.name}，两路劲旅各不相让。`,
                        `轮到第${no}场，${round}。${a.name}与${b.name}阵前相见！`,
                        `第${no}场战鼓将起，${a.name}此番迎战${b.name}。`,
                    ]),
            TONE.open, 0, countdownSec,
        )];
        // 上一场收尾和观众回执也会占用倒数，来不及就念短的，免得报到开战。
        out[0].must = true;
        out[0].brief = `${m.size <= 4 ? round : `第${no}场`}，${a.name}对阵${b.name}！`;
        const add = (text: string | null, tone: Tone) => { if (text) out.push(this.line(text, tone, 0, countdownSec)); };
        const met = this.rivalry(a, b);
        add(met, TONE.open);
        // 手动开战才排完整介绍。连播时不提前占用掌故，留给出将和战中空档。
        if (countdownSec === Infinity) {
            const stars = [a, b].map((t, i) => {
                add(this.pathLine(t), TONE.tease);
                const about = this.rnd() < 0.4 ? this.factionLine(t) : null;
                if (about) add(about, TONE.story);
                return about ? null : this.star(t, i, out);
            });
            if (!met) add(this.gapLine(a, b, stars), TONE.story);
        } else if (!met && a.beaten.length && b.beaten.length) {
            const path = `上轮${a.name}胜${a.beaten.at(-1)}，${b.name}胜${b.beaten.at(-1)}。`;
            add(path.length <= 23 ? path : this.pathLine(this.say('path', [a, b])), TONE.tease);
        }
        const team = this.say('lineup', [a, b]);
        add(this.say('tease', [
            '两家各遣五将，依次登台较量。',
            m.size === 2 ? '一战定鼎，究竟谁能夺魁？' : m.size === 4 ? '四强争锋，且看谁能再进一程？' : `此战胜者，便即晋级${NEXT_NAME[m.size]}。`,
            `${a.name}以${a.generals.at(-1)!.name}压阵，${b.name}则是${b.generals.at(-1)!.name}坐镇后方。`,
            `${team.name}先锋之后，紧跟着便是${team.generals[1].name}、${team.generals[2].name}二将。`,
        ]), TONE.tease);
        return out;
    }

    /** 开赛一句；每轮头一场，先报上一轮打完剩下谁 */
    private leadLine(m: CommentMatch): Line | null {
        if (m.no === 1) return this.line('六十四路雄师，会猎沙场。一战定去留，今日开赛！', TONE.open);
        if (!m.opensRound || m.size > 32 || m.size < 4) return null;   // 决赛那句自带「今余两军」
        const strong = NEXT_NAME[m.size * 2];
        return this.line(m.size === 4 ? `${strong}已定，${listNames(m.field)}！`
            : `${m.size === 32 ? '首轮' : m.size === 16 ? '两轮' : '三轮'}战罢，${strong}已定！`, TONE.open);
    }

    /** 两队的人历史上真打过：先看上场的十位，再看两家其他人 */
    private rivalry(a: CommentTeam, b: CommentTeam): string | null {
        const ids = (t: CommentTeam) => new Set(t.generals.map(g => g.id));
        const [ia, ib] = [ids(a), ids(b)];
        const across = (x: (id: string) => boolean, y: (id: string) => boolean) =>
            clashes().filter(c => (x(c.a) && y(c.b)) || (x(c.b) && y(c.a)));
        const fac = (id: string) => getRawGeneralByGeneralId(id)?.factionId;
        const lineup = across(id => ia.has(id), id => ib.has(id));
        const found = lineup.length ? lineup : across(id => fac(id) === a.factionId, id => fac(id) === b.factionId);
        const c = found[Math.floor(this.rnd() * found.length)];
        if (!c) return null;
        const [na, nb] = [realName(c.a), realName(c.b)];
        return lineup.length
            ? `说来真是冤家路窄！${cnYear(c.year)}，${c.name}，${na}与${nb}便曾交过手。`
            : `这两家昔年原有一段旧账。${cnYear(c.year)}，${c.name}，${na}对阵${nb}。`;
    }

    /** 一路怎么打上来的；首轮没有 */
    private pathLine(t: CommentTeam): string | null {
        const last = t.beaten[t.beaten.length - 1];
        return !last ? null : t.beaten.length === 1 ? `${t.name}首战得手，力克${last}。` : `${t.name}上轮力克${last}，已是连过${cnInt(t.beaten.length)}关。`;
    }

    private factionLine(t: CommentTeam): string | null {
        const fact = TOURNAMENT_FACTION_FACTS[t.factionId];
        const fresh = fact ? this.freshFact([fact], t.name) : null;
        return fresh ? `${t.name}，${fresh}。` : null;
    }

    /** 挑一位有史料可讲的主将，先讲给观众听；没有就空着 */
    private star(t: CommentTeam, i: number, out: Line[]): CommentGeneral | null {
        const known = t.generals.filter(g => generalFacts(g.id).some(x => this.cooled(x, COOL_FACT_MS)));
        const g = known[Math.floor(this.rnd() * known.length)];
        if (!g) return null;
        const lead = g.from ? `${t.name}阵中，有${g.name.startsWith(g.from) ? '' : g.from}${g.name}，` : i === 0
            ? this.say('starA', [`${t.name}阵中，${g.name}，`, `${t.name}有将${g.name}，`])
            : this.say('starB', [`${t.name}阵中有${g.name}。`, `${t.name}麾下，${g.name}，`]);
        out.push(this.line(`${lead}${this.freshFact(generalFacts(g.id))}。`, TONE.record));
        return g;
    }

    /** 相隔多少年：先拿刚介绍的两位比，比不了再从两边各找一位名声在外的 */
    private gapLine(a: CommentTeam, b: CommentTeam, stars: (CommentGeneral | null)[]): string | null {
        const pairs: [CommentGeneral, CommentGeneral][] = stars[0] && stars[1] ? [[stars[0], stars[1]]] : [];
        for (const x of a.generals) for (const y of b.generals) {
            if (TOURNAMENT_GENERAL_FACTS[x.id] && TOURNAMENT_GENERAL_FACTS[y.id]) pairs.push([x, y]);
        }
        for (const [x, y] of pairs) {
            const g = lifeGap(x, y);
            if (!g) continue;
            return `${g.early}辞世${cnInt(g.years)}年后，${g.late}方才出生。`
                + this.say('gap', ['两将生不同世，偏生今日在沙场相逢。', '隔代名将，今日偏要一较高下。']);
        }
        return null;
    }

    // ── 赛中 ──

    private general(m: CommentMatch, s: TournamentLive, f: Side): { g: CommentGeneral; order: number } | null {
        const order = m.teams[f].generals.findIndex(x => x.id === s.generalId[f]);
        return order < 0 ? null : { g: m.teams[f].generals[order], order };
    }

    /** 掌帅的武将；阵亡了又还没人接掌就没有 */
    private leading(m: CommentMatch, s: TournamentLive, f: Side): { g: CommentGeneral; order: number } | null {
        const cur = this.general(m, s, f);
        return cur && !s.fallen[f].includes(cur.g.id) ? cur : null;
    }

    /** 最近领兵上场的那位武将，未必已经掌帅（掌帅的见 general） */
    private newest(m: CommentMatch, s: TournamentLive, f: Side): { g: CommentGeneral; order: number } | null {
        const order = s.out[f] - 1, g = m.teams[f].generals[order];
        return g ? { g, order } : null;
    }

    /** 五将是不是都已领兵上场 */
    private allOut(m: CommentMatch, s: TournamentLive, f: Side): boolean {
        return s.out[f] >= m.teams[f].generals.length;
    }

    private startLine(m: CommentMatch, s: TournamentLive): string | null {
        const x = this.general(m, s, 0)?.g.name, y = this.general(m, s, 1)?.g.name, [a, b] = m.teams;
        return x && y ? this.say('start', [
            `${a.name}先遣${x}为先锋，${b.name}则派${y}迎阵！`,
            `号角一响，${a.name}先锋${x}，直对${b.name}先锋${y}！`,
            `先锋已至，${a.name}出${x}，${b.name}出${y}！`,
            `两军开阵，${a.name}由${x}当先，${b.name}以${y}相迎！`,
            `头阵打响！${a.name}遣${x}，${b.name}遣${y}！`,
            `且看首阵，${a.name}推出${x}，${b.name}亮出${y}！`,
            `${x}领${a.name}前军压上，${y}率${b.name}迎敌！`,
            `营门一开，${a.name}${x}出马，${b.name}${y}接招！`,
            `${a.name}点${x}先行，${b.name}遣${y}对垒！`,
            `鼓声一响，${a.name}${x}与${b.name}${y}齐齐压上！`,
            `头阵既定，${a.name}是${x}，${b.name}是${y}！`,
            `${a.name}以${x}为前驱，${b.name}由${y}当锋！`,
            `${a.name}${x}来势汹汹，${b.name}${y}毫不示弱！`,
            `${a.name}先锋乃是${x}，${b.name}先锋则是${y}！`,
        ]) : null;
    }

    /** 换将、破墙这些料得到的话先写好、先合成，真发生时张嘴就来 */
    private planAhead(m: CommentMatch, s: TournamentLive): void {
        const start = this.startLine(m, s);
        if (start) this.plan('start', start, TONE.enter, 7, 12);
        for (const f of [0, 1] as const) {
            this.planEnter(m, s, f);
            for (const ring of [2, 1, 0]) this.plan(`breach${f}${ring}`, this.breachText(m, f, ring), ring === 0 ? TONE.brink : TONE.breach, 10, 10);
        }
    }

    private plan(key: string, text: string, tone: Tone, prio: number, ttlSec: number): void {
        const l = this.line(text, tone, prio, ttlSec);
        this.planned.set(key, l);
        this.warm(l);
    }

    /** 拿出备好的那句（时限从此刻算起） */
    private fire(key: string, ttlSec: number, current?: (s: TournamentLive) => boolean): string | null {
        const l = this.planned.get(key);
        if (!l) return null;
        this.planned.delete(key);
        this.push(current ? live => current(live) ? l.text : null : l.text, l.tone, l.prio, ttlSec);
        return l.text;
    }

    private mood(s: TournamentLive, f: Side): Mood {
        const lead = s.troops[f] - s.troops[1 - f];
        return s.breach[f][0] || s.breach[f][1] ? 'breached' : lead <= -5000 ? 'behind' : lead >= 5000 ? 'ahead' : 'even';
    }

    /** 下一位武将的出阵句按眼下局势备好；局势变了就重备 */
    private planEnter(m: CommentMatch, s: TournamentLive, f: Side): void {
        const k = s.out[f], key = `enter${f}${k}`, mood = this.mood(s, f);
        if (k >= m.teams[f].generals.length - 1 || this.done.has(key) || this.plannedMood[f] === key + mood) return;
        this.plannedMood[f] = key + mood;
        this.plan(key, this.enterText(m, f, k, mood), TONE.enter, 8, 12);
    }

    private enterText(m: CommentMatch, f: Side, k: number, mood: Mood = 'even'): string {
        return onFoot(this.enterWords(m, f, k, mood), m.teams[f].generals[k].id);
    }

    private enterWords(m: CommentMatch, f: Side, k: number, mood: Mood): string {
        const t = m.teams[f], g = t.generals[k], no = cnInt(k + 1, false), foe = m.teams[1 - f].name;
        if (mood === 'breached') return this.say('enterBreached', [
            `探马来报，${t.name}城垣既破，第${no}将${g.name}驰援！`,
            `门户洞开！${t.name}第${no}将${g.name}拍马迎敌！`,
            `军情十万火急！${t.name}第${no}将${g.name}出阵！`,
            `危如累卵！${t.name}第${no}将${g.name}力堵缺口！`,
            `墙崩尘起！${t.name}第${no}将${g.name}挺身接战！`,
            `城防告急！${t.name}当下遣第${no}将${g.name}救应！`,
            `急报频传！${t.name}第${no}将${g.name}挥师御敌！`,
            `烽火连天！${t.name}第${no}将${g.name}疾驰赴阵！`,
            `危墙之下！${t.name}第${no}将${g.name}横刀跃马！`,
            `城防受创！${t.name}立遣第${no}将${g.name}重整阵脚！`,
            `城门失险！${t.name}第${no}将${g.name}奋勇当先！`,
            `刻不容缓！${t.name}第${no}将${g.name}领兵护城！`,
        ]);
        if (mood === 'behind') return this.say('enterBehind', [
            `兵势暂逊！${t.name}第${no}将${g.name}领兵救应！`,
            `事急！${foe}占先，${t.name}第${no}将${g.name}力挽狂澜！`,
            `捉襟见肘！且看${t.name}第${no}将${g.name}力转乾坤！`,
            `${foe}势众！${t.name}急遣第${no}将${g.name}迎锋御敌！`,
            `战局不利！${t.name}急调第${no}将${g.name}披甲出阵！`,
            `暂处下风！${t.name}第${no}将${g.name}整军迎战！`,
            `阵前失利！${t.name}再派第${no}将${g.name}重振军威！`,
            `危哉！${t.name}第${no}将${g.name}慨然引军赴敌！`,
            `军心浮动！${t.name}速出第${no}将${g.name}稳住阵脚！`,
            `形势紧迫！${t.name}第${no}将${g.name}挺枪跃马！`,
            `后营发兵！${t.name}第${no}将${g.name}临危受命！`,
            `逆境求生！${t.name}第${no}将${g.name}挥兵力撑！`,
        ]);
        if (mood === 'ahead') return this.say('enterAhead', [
            `${t.name}兵力占优，第${no}将${g.name}又引军来战！`,
            `${t.name}已占上风，更有第${no}将${g.name}上阵助威！`,
            `${t.name}乘势进兵，第${no}将${g.name}率部出战！`,
            `趁着这股胜势，${t.name}第${no}将${g.name}挥师出阵！`,
            `${t.name}气势正盛，第${no}将${g.name}紧接着领兵来战！`,
            `已占先手犹不松劲，${t.name}再派第${no}将${g.name}接战！`,
            `得势不饶人，${t.name}第${no}将${g.name}趁势提兵迎敌！`,
            `顺风顺水之际，${t.name}再遣第${no}将${g.name}上阵扩大战果！`,
            `${t.name}锐气方壮，第${no}将${g.name}拍马率军出战！`,
            `军威正炽，${t.name}第${no}将${g.name}衔尾跟进领兵来战！`,
            `胜势在手，${t.name}复派第${no}将${g.name}挥兵接战！`,
            `${t.name}乘胜直进，第${no}将${g.name}昂首提兵出阵！`,
        ]);
        return this.say('enter', [
            `${t.name}第${no}将，${g.name}引军来战！`,
            `第${no}将出阵，${t.name}此番由${g.name}领兵！`,
            `好一个${g.name}统兵上阵，正是${t.name}第${no}将！`,
            `${t.name}第${no}将，${g.name}抖擞精神率部出战！`,
            `${t.name}又出一军，领兵者乃第${no}将${g.name}！`,
            `这一回出战，乃是${t.name}第${no}将${g.name}！`,
            `阵门一开，${t.name}第${no}将${g.name}挥兵出阵！`,
            `且看${t.name}再出第${no}将，正是${g.name}提兵来战！`,
            `${t.name}再添生力军，第${no}将${g.name}领兵接战！`,
            `战鼓声中，${t.name}第${no}将${g.name}昂然上阵！`,
            `号角再起，${t.name}第${no}将${g.name}披甲引兵出战！`,
            `旌旗一展，${t.name}遣出第${no}将${g.name}直奔阵前迎敌！`,
            `中军传令，${t.name}第${no}将${g.name}立刻率部接战！`,
            `烟尘滚滚处，${t.name}第${no}将${g.name}跃马提兵来战！`,
            `轮番交锋，${t.name}此番派出第${no}将${g.name}上阵！`,
            `阵前添兵，${t.name}第${no}将${g.name}整军肃容出阵！`,
            `又闻马蹄疾响，${t.name}第${no}将${g.name}领军来援！`,
            `大纛高举，${t.name}第${no}将${g.name}径直率部迎敌！`,
            `再看${t.name}阵营，第${no}将${g.name}已然挥师出战！`,
            `新锐既出，${t.name}第${no}将${g.name}奉命上阵接战！`,
            `后营续兵，${t.name}第${no}将${g.name}稳步压上阵前！`,
            `前部未歇，${t.name}已调第${no}将${g.name}接续攻势！`,
            `帅旗一指，${t.name}第${no}将${g.name}率部直插战场！`,
            `${t.name}调兵遣将，第${no}将${g.name}上阵！`,
            `又来一支劲旅，正是${t.name}第${no}将${g.name}！`,
            `金鼓齐鸣，${t.name}第${no}将${g.name}提兵接阵！`,
            `两军相持不下，${t.name}再派第${no}将${g.name}上阵！`,
            `一军未罢，${t.name}第${no}将${g.name}领兵又到！`,
            `只见${t.name}阵脚再变，第${no}将${g.name}领军顶上！`,
            `轮到${g.name}了，${t.name}第${no}将领兵出阵！`,
            `未容喘息，${t.name}第${no}将${g.name}又压上来！`,
            `军令一下，${t.name}第${no}将${g.name}直奔战团！`,
            `尘烟再起，${t.name}第${no}将${g.name}加入厮杀！`,
            `战局方酣，${t.name}第${no}将${g.name}挺身入阵！`,
            `营门大启，${t.name}第${no}将${g.name}引兵而来！`,
            `后继有人！${t.name}第${no}将${g.name}统兵出击！`,
            ...customOf(t.factionId).cries.flatMap(c => [`${c}，${t.name}第${no}将${g.name}率部上阵！`, `${c}，第${no}将${g.name}领着${t.name}生力军杀到！`]),
        ]);
    }

    private breachText(m: CommentMatch, f: Side, ring: number): string {
        const own = m.teams[f].name, foe = m.teams[1 - f].name;
        return this.say(`breach${ring}`, ring === 2
            ? [
                `${own}栅栏告破，外围屏障尽失！`,
                `${foe}攻破${own}外栅，兵临营前！`,
                `${own}外栅门户洞开，${foe}趁虚而入！`,
                `${own}栅栏轰然崩塌，${foe}蜂拥而上！`,
                `${foe}打开${own}外栅，战火逼近城垣！`,
                `${own}外栅独力难支，终被${foe}撕开！`,
                `${own}外栅应声而裂，${foe}士气大振！`,
                `${foe}攻破${own}外栅，兵锋直指城垣！`,
                `${own}栅栏既毁，城外再无遮蔽！`,
                `${foe}打开${own}外栅，兵锋直抵石墙！`,
                `${own}外栅土崩瓦解，${foe}乘隙长驱！`,
                `${foe}攻破${own}栅栏，杀声震天！`,
            ]
            : ring === 1
                ? [
                    `${own}石墙告破，城防元气大伤！`,
                    `${own}石墙失守，军情登时告急！`,
                    `${foe}攻破${own}石墙，直指内城！`,
                    `${own}石墙终告崩摧，${foe}长驱直入！`,
                    `${foe}打开${own}石墙，${own}伤筋动骨！`,
                    `${own}石墙轰然崩裂，内城顿失凭依！`,
                    `${own}石墙洞开，中层防线失陷！`,
                    `${foe}打开${own}石墙，城中警钟骤鸣！`,
                    `${own}石墙难抵强攻，城防去了一重！`,
                    `${foe}攻破${own}石墙，直逼最后屏障！`,
                    `${own}石墙倾颓，${foe}旌旗逼近！`,
                    `${foe}打开${own}石墙，${own}危在旦夕！`,
                ]
                : [
                    `${own}内城墙已破，最后一道屏障已失！`,
                    `${foe}攻破${own}内城墙，眼看便要直捣黄龙！`,
                    `${own}内城墙告破，这一仗已打至心腹之地！`,
                    `${foe}打开${own}内城墙缺口，${own}岌岌可危！`,
                    `${own}内城墙轰然告破，满城皆是杀声！`,
                    `${own}内城墙失守，已无城垣可倚！`,
                    `${foe}攻破${own}内城墙，战火直烧中枢！`,
                    `${own}内城墙洞开，情势危如累卵！`,
                    `${foe}打开${own}内城墙，城破只在顷刻！`,
                    `${own}内城墙既毁，全军已无退路！`,
                ]);
    }

    /** 换将只记账，话由 watchFallen 说 */
    private watchCommand(p: TournamentLive, s: TournamentLive, f: Side): void {
        if (s.generalId[f] === p.generalId[f]) return;
        if (p.generalId[f]) this.relieved[f].add(p.generalId[f]!);
        this.genStreak[f] = 0;
        this.genStreak[1 - f]++;
    }

    /**
     * 主将队打光就报这位武将败阵，每位都报，连同眼下谁掌帅。没念出来的留着再报，排队时又有人败阵就并在一句里。
     * 🔴 [2026-12-26 主人「为什么非要说死呢，不能说战败，败下阵来吗？」] 只说败，不说阵亡、捐躯。
     */
    private watchFallen(m: CommentMatch, s: TournamentLive, f: Side): void {
        const told = this.mourned[f], quiet = this.done.has('climax') && Math.min(...s.troops) < 600;   // 最后几百人静候结果
        if (s.fallen[f].length <= told) { this.mournSince[f] = 0; return; }
        this.mournSince[f] ||= this.now();
        if (quiet || this.events.some(l => l.fell === f)) return;
        const { name: own, generals } = m.teams[f], v = this.say('fallen', [0, 1, 2, 3, 4, 5]);
        this.push(live => {
            const gone = live.fallen[f].slice(told).map(id => generals.findIndex(g => g.id === id)).filter(i => i >= 0).sort((a, b) => a - b);
            if (!gone.length) return null;
            const x = gone.map(i => generals[i].name).join('、'), cur = this.leading(m, live, f), y = cur?.g.name;
            const texts = !cur ? live.fallen[f].length >= generals.length ? [
                `${own}${x}败下阵来，五将俱已出尽！余部犹自鏖战！`,
                `${x}力战不敌！${own}五将皆败，余部仍寸步不让！`,
                `可惜！${own}${x}败阵，五将至此再无可换！`,
            ] : [
                `${own}${x}败下阵来！帅旗一时无人可接！`,
                `${x}力战不敌！${own}一时无主，全军犹自鏖战！`,
                `可惜！${own}${x}败阵，余部群龙无首！`,
                `${own}${x}苦战不支！中军无主，各队自行拒敌！`,
                `${x}阵前战败！${own}帅位暂空，中军无主！`,
                `${x}亲军拼尽，败下阵来！${own}中军帅旗，无人可接！`,
            ] : gone.some(i => this.relieved[f].has(generals[i].id)) ? [
                `${own}${x}败下阵来，${y}接掌帅旗！`,
                `${x}力战不敌！${own}改由${y}统军！`,
                `${own}帅旗易手！${x}阵前战败，${y}继掌全军！`,
                `可惜！${own}${x}败阵，${y}挺身接掌中军！`,
                `${x}亲军拼尽，败下阵来！${own}全军转听${y}号令！`,
                `${own}${x}苦战不支！${y}当即接过帅旗！`,
            ] : [
                `${own}${x}败下阵来！全军仍由${y}统领！`,
                `${x}力战不敌！${own}${y}犹在，帅旗未倒！`,
                `${own}${x}苦战不支！中军仍由${y}掌旗！`,
                `可惜！${own}${x}败阵，余部并归${y}调遣！`,
            ];
            return texts[v % texts.length];
        }, TONE.tense, this.now() - this.mournSince[f] < 12_000 ? 5.5 : 7.5, 12);   // 等了十二秒还没轮到，就提到前头念
        this.events.at(-1)!.fell = f;
        this.lastAbout = `g${f}`;
    }

    private watchGeneral(m: CommentMatch, p: TournamentLive, s: TournamentLive, f: Side): void {
        const t = m.teams[f];
        this.watchCommand(p, s, f);
        this.watchFallen(m, s, f);
        const cur = this.newest(m, s, f);
        if (!cur) return;
        const { g, order } = cur;
        const last = order === t.generals.length - 1;
        if (s.out[f] > p.out[f] && order > 0 && this.once(`enter${f}${order}`)) {
            this.genEnteredGap.set(g.id, s.troops[f] - s.troops[1 - f]);
            const current = (live: TournamentLive) => live.out[f] === order + 1 && !live.fallen[f].includes(g.id);
            const key = `enter${f}${order}`, ahead = s.troops[f] > s.troops[1 - f];
            const text = last ? onFoot(this.say(s.sentry[f] ? 'keep' : 'last', s.sentry[f] ? [
                `${t.name}第五将，${g.name}坐镇城中，按兵不动！`,
                `${t.name}四将已出，第五将${g.name}亲守内城！`,
                `${t.name}守将${g.name}，稳坐城中以待强敌！`,
                `${t.name}压阵一将${g.name}，此时仍坐镇城中！`,
                `${t.name}第五将${g.name}严守城垣，静观外间风云！`,
                `${t.name}守将${g.name}居中调度，暂未轻出城门！`,
                `${t.name}压阵一将${g.name}稳据城头，蓄势待发！`,
                `${t.name}第五将${g.name}披甲登城，固守最后阵脚！`,
                `${t.name}守将${g.name}屯兵城内，以逸待劳！`,
                `${t.name}压阵一将${g.name}坐镇中枢，尚留后手！`,
            ] : [
                `${t.name}第五将，${g.name}抖擞精神领军出击！`,
                `${t.name}${ahead ? '兵力占先' : '五将尽出'}，第五将${g.name}率部出战！`,
                `${t.name}压阵一将，${g.name}终于亲自引军来战！`,
                `${t.name}压阵大将登场，第五将${g.name}挥师上阵！`,
                `${t.name}第五将${g.name}亲临前线，全军士气复振！`,
                `${t.name}压阵一将${g.name}提兵而出，直扑战团！`,
                `${t.name}第五将${g.name}拍马出阵，欲定此战乾坤！`,
                `${t.name}压阵一将${g.name}不再迟疑，挥军直上！`,
                `${t.name}第五将${g.name}披挂亲征，倾全军之力一搏！`,
                `${t.name}压阵一将${g.name}率最后生力军杀入沙场！`,
            ]), g.id) : this.planned.get(key)?.text ?? this.enterText(m, f, order);
            this.planned.delete(key);
            const claim = last ? (text.includes('兵力占先') ? 'ahead' : 'even') : this.plannedMood[f].slice(key.length);
            let entry = text;
            this.push(live => {
                if (!current(live) || (last && live.sentry[f] !== s.sentry[f])) return null;
                // 排队时兵力已经反超或被反超，改用不提强弱的说法。
                const lead = live.troops[f] - live.troops[1 - f];
                if (entry === text && ((claim === 'behind' && lead >= 0) || (claim === 'ahead' && lead <= 0))) entry = this.enterText(m, f, order);
                return entry;
            }, TONE.enter, last ? (this.climax ? 12 : 9) : 8, 12);
            // 同时上阵的一对旧敌只讲一次，任何一方易将便不再补讲。
            const other = f === 0 ? 1 : 0;
            const foe = this.leading(m, s, other)?.g;
            const met = foe && clashes().find(c => (c.a === g.id && c.b === foe.id) || (c.a === foe.id && c.b === g.id));
            if (met && foe) {
                if (this.once(`met${met.a}|${met.b}`)) {
                    const text = `${g.name}再逢${foe.name}！昔年${met.name}，两将曾交锋。`;
                    this.push(live => current(live) && live.generalId[other] === foe.id && !live.fallen[other].includes(foe.id) ? text : null, TONE.record, 6, 12, 300);
                }
            } else {
                const fact = this.freshFact(generalFacts(g.id), g.name);
                if (fact) this.push(live => {
                    if (!current(live) || live.fallen[f].includes(g.id)) return null;
                    const follows = this.token?.text === entry && (this.speaking || this.now() - this.quietSince <= 1200);
                    return follows ? `${fact}。` : `${g.name}，${fact}。`;
                }, TONE.record, 5, 10, 300);
            }
            this.lastAbout = `g${f}`;
        }
        if (last && p.sentry[f] && !s.sentry[f] && !s.fallen[f].includes(g.id) && this.once(`sortie${f}`)) {
            const follow = !p.breach[f][1] && s.breach[f][1] ? '随即' : '';
            const turned = this.climax && !follow && s.troops[f] > s.troops[1 - f];
            this.push(onFoot(turned ? this.say('sortieTurn', [
                `转守为攻！${t.name}守将${g.name}，挥军出击！`,
                `机不可失！${t.name}守将${g.name}开城出击！`,
                `反攻号起！${t.name}守将${g.name}率部杀出城门！`,
                `趁势反打！${t.name}守将${g.name}提兵出城迎战！`,
            ]) : this.say('sortie', [
                `城门大开，${t.name}守将${g.name}，${follow}挥军出击！`,
                `${t.name}守军尽起，${g.name}${follow}拍马领兵出击！`,
                `再难按捺，${t.name}守将${g.name}${follow}率部出击！`,
                `不再枯守！${t.name}守将${g.name}${follow}引军冲出城关！`,
                `号角一催，${t.name}守将${g.name}${follow}开城率部出击！`,
                `城关一开，${t.name}守将${g.name}${follow}亲率精锐杀出！`,
                `城头鼓响，${t.name}守将${g.name}${follow}尽起城中兵马！`,
                `守不如攻，${t.name}守将${g.name}${follow}决意出城一战！`,
            ]), g.id), TONE.breach, 9, 8);
        }
    }

    /** 观众的兵：上阵时点名，斩敌满五百、满千报功，打光了送一句 */
    private watchViewers(m: CommentMatch, s: TournamentLive, f: Side): void {
        const all = s.viewers[f], told = this.squads[f], own = m.teams[f].name;
        if (all.length <= told) this.squadSince[f] = 0; else this.squadSince[f] ||= this.now();
        // 没来得及点名就打光了的，留给下面送别那句
        if (!all.slice(told).some(v => v.men > 0)) this.squads[f] = all.length;
        else if (this.general(m, s, f) && !this.events.some(l => l.squad === f)) {
            // 第五将势弱守城、决战正酣或有一方将尽时来的是援军，要抢在别的话前头喊；残兵不足六百时只有十分以上的话才念得出
            const least = Math.min(...s.troops), last = this.allOut(m, s, f);
            const rescue = last && (this.climax || s.sentry[f] || least < 2000);
            const form = !rescue ? this.say('viewers', SQUAD_OUT) : this.climax ? this.say('viewersTurn', SQUAD_TURN) : this.say('viewersRescue', SQUAD_RESCUE);
            const waited = this.now() - this.squadSince[f] >= 8000;   // 等了八秒还没轮到，就提到出将前头念：武将上得勤，不许把观众挤掉
            // 排着队时又来一队，就并在一句里念
            this.push(live => {
                const lead = this.leading(m, live, f)?.g.name ?? '大军', fresh = live.viewers[f].slice(told).filter(v => v.men > 0);
                return fresh.length ? form(`观众${callNames(fresh.map(v => v.who))}`, cnInt(fresh.length), own, lead) : null;
            }, rescue ? this.heat(s) : TONE.tease, !rescue ? (waited ? 8.5 : 6) : this.climax || least < 600 ? 10 : 8, rescue || waited ? 22 : 8, 300);
            this.events.at(-1)!.squad = f;
        }
        all.forEach((v, i) => {
            const who = `观众${v.who}`, mark = v.kills >= 1000 ? 1000 : v.kills >= 500 ? 500 : 0;
            if (!v.men) {
                if (!v.kills || this.climax || !this.cooled('squadGone', 20_000) || !this.once(`squadGone${f}${i}`)) return;
                this.lastAt.set('squadGone', this.now());
                this.push(this.say('squadGone', SQUAD_GONE)(who, cnInt(v.kills), own), TONE.tease, 4, 12);
            } else if (mark && this.cooled('squadKill', 20_000) && this.once(`squadKill${f}${i}${mark}`)) {
                this.lastAt.set('squadKill', this.now());
                this.push(this.say(`squadKill${mark}`, mark === 1000 ? SQUAD_KILL_1000 : SQUAD_KILL_500)(who, own), TONE.tense, 5, 12);
            }
        });
    }

    /** 弹幕接上了，就招呼看客出兵：一场最多两三回，已经有人助阵的那边不再喊 */
    private inviteLine(m: CommentMatch, s: TournamentLive): Line<LiveText> | null {
        if (!this.chatOn || !s.blooded || !this.cooled('invite', 150_000)) return null;
        const [a, b] = m.teams.map(t => listNames([t.name])), [x, y] = s.viewers.map(v => v.length);
        const text = !x && !y ? this.say('invite', [
            `看官若要助阵，聊天室里发个一，便是助${a}，发个二，便是助${b}！`,
            `台下诸位莫只看热闹，发一助${a}，发二助${b}，自有一队人马替你上阵！`,
            `欲助一臂之力者听真，发一助${a}，发二助${b}，发了便出兵！`,
            `这一仗胜负未分，看官何不也领一队人马？助${a}发一，助${b}发二！`,
        ])
            : x && !y ? this.say('inviteOne', [
                `${a}已有观众${cnInt(x)}队助阵，${b}这边尚无一人，可有义士发个二来？`,
                `看台上都帮着${a}，${b}好不冷清！愿助${b}者，发个二便成！`,
                `看官瞧瞧，${a}已得${cnInt(x)}队援手，${b}尚无一人应援，速发个二助阵！`,
                `台下诸位都往${a}去，${b}岂能孤军苦战？愿帮${b}的发个二！`,
                `欲助${b}者听真！${a}已有${cnInt(x)}队观众兵，发个二便为${b}添兵！`,
                `${b}这边尚无一人来援，看官若有兴致，发个二便可领兵相助！`,
                `看台上人气全在${a}，${b}好不冷清，哪位看官肯发个二雪中送炭？`,
                `台下诸位莫教${a}独得欢心，${b}正盼援手，发个二立出一队！`,
                `${a}阵前已有${cnInt(x)}队观众相帮，看官可愿发个二，替${b}撑腰？`,
                `看官听真，${a}已有援手，${b}尚无一人助阵，发个二即可出兵！`,
            ]) : y && !x ? this.say('inviteOne', [
                `${b}已有观众${cnInt(y)}队助阵，${a}这边尚无一人，可有义士发个一来？`,
                `看台上都帮着${b}，${a}好不冷清！愿助${a}者，发个一便成！`,
                `看官瞧瞧，${b}已得${cnInt(y)}队援手，${a}尚无一人应援，速发个一助阵！`,
                `台下诸位都往${b}去，${a}岂能孤军苦战？愿帮${a}的发个一！`,
                `欲助${a}者听真！${b}已有${cnInt(y)}队观众兵，发个一便为${a}添兵！`,
                `${a}这边尚无一人来援，看官若有兴致，发个一便可领兵相助！`,
                `看台上人气全在${b}，${a}好不冷清，哪位看官肯发个一雪中送炭？`,
                `台下诸位莫教${b}独得欢心，${a}正盼援手，发个一立出一队！`,
                `${b}阵前已有${cnInt(y)}队观众相帮，看官可愿发个一，替${a}撑腰？`,
                `看官听真，${b}已有援手，${a}尚无一人助阵，发个一即可出兵！`,
            ]) : null;
        if (!text) return null;
        this.lastAt.set('invite', this.now());
        return this.line(text, TONE.tease);
    }

    /** 赛后点一点观众里谁的兵斩敌最多；一人几队的合着算 */
    private viewerBest(): Line | null {
        const sum = new Map<string, number>();
        for (const v of this.prev?.viewers.flat() ?? []) sum.set(v.who, (sum.get(v.who) ?? 0) + v.kills);
        const [who, kills] = [...sum].reduce((p, q) => q[1] > p[1] ? q : p, ['', 0]);
        if (!kills) return null;
        const n = cnInt(kills);
        return { ...this.line(this.say('viewerBest', [
            `观众之中，${who}所领人马斩敌${n}，当居头功！`,
            `再表观众功劳，${who}斩敌${n}，稳居第一！`,
            `看台义士，以观众${who}居首，麾下斩敌${n}！`,
        ]), TONE.endgame), brief: `观众头功，${who}！` };   // 连播只有十五秒，斩敌数在大厅提示条上看
    }

    /** 攻进第 f 方要塞第 ring 圈以内的敌军有多少人 */
    private static within(s: TournamentLive, f: Side, ring: number): number {
        return s.inside[f].slice(0, ring + 1).reduce((a, b) => a + b, 0);
    }

    /** 在哪里打：两边城里、第 f 方城里、城外；说不准就是空 */
    private static zone(s: TournamentLive): 'both' | 'out' | Side | null {
        const [x, y] = ([0, 1] as const).map(f => TournamentCommentary.within(s, f, 2));
        const [p, q] = s.breach.map(rings => rings.some(Boolean));   // 墙没破，人多半是挤在墙线上，不算入城
        return x >= 500 && y >= 500 ? (p && q ? 'both' : null) : x >= 500 && y < 100 ? (p ? 0 : null)
            : y >= 500 && x < 100 ? (q ? 1 : null) : x < 100 && y < 100 ? 'out' : null;
    }

    /** 敌军入城、攻城器械推到墙前 */
    private watchField(m: CommentMatch, p: TournamentLive, s: TournamentLive, f: Side): void {
        const own = m.teams[f].name, foe = m.teams[1 - f].name;
        // 从内往外看：已经打进里圈，外面几圈就不补报了。
        const ring = [0, 1, 2].find(r => s.breach[f][r] && TournamentCommentary.within(s, f, r) >= 500);
        if (ring !== undefined && !this.done.has(`inside${f}${ring}`)) {
            for (let r = ring; r < 3; r++) this.done.add(`inside${f}${r}`);
            if (ring <= 1) this.matchStory.add(`siege${f === 0 ? 1 : 0}`);
            const text = this.say(`inside${ring}`, ring === 2
                ? [
                    `${foe}兵马，已入${own}外栅！`,
                    `${foe}前军冲过外栅，战火已烧至${own}城下！`,
                    `外栅既开，${foe}大队人马已入${own}外栅之内！`,
                    `${foe}先锋顺着缺口冲过外栅，直逼${own}石墙！`,
                    `${foe}锐卒已入${own}外栅，势如破竹不可阻！`,
                    `霎时间，${foe}大队已越${own}外栅，直逼石墙！`,
                    `${foe}前军踏破${own}外栅，喊杀震耳欲聋！`,
                    `防线洞开，${foe}兵马源源涌入${own}外栅！`,
                    `${foe}先锋已入${own}外栅，城下烟尘蔽日！`,
                    `${own}外栅之内，${foe}步步紧逼，军情紧急！`,
                ]
                : ring === 1
                    ? [
                        `${foe}越过石墙，兵锋直逼${own}内城！`,
                        `${own}石墙之内，竟已遍布${foe}旗号！`,
                        `石墙既失，${foe}大军如潮涌向${own}内城！`,
                        `${foe}长驱直入，${own}内城危在旦夕！`,
                        `${foe}主力突破石墙缺口，直扑${own}中枢！`,
                        `${foe}兵马，已杀到${own}内城脚下！`,
                        `${own}石墙一破，${foe}兵马源源涌进城郭！`,
                        `${foe}已将战线推进${own}石墙之内！`,
                        `战火越过石墙，逼到${own}内城跟前！`,
                        `石墙失险，${foe}兵马径直压向${own}内城！`,
                    ]
                    : [
                        `${foe}杀入${own}内城，满城旌旗纷乱！`,
                        `${own}内城之中，两军短兵相接杀声震天！`,
                        `战火烧入腹心，${foe}前锋直捣${own}内城！`,
                        `${own}内城失险，${foe}兵马排山倒海涌入！`,
                        `${own}内城之中，已与${foe}展开巷战！`,
                        `${foe}直指中枢，${own}内城刀光剑影！`,
                        `城垣失守，${foe}大队涌入${own}内城！`,
                        `${own}腹心受敌，${foe}在内城四处冲杀！`,
                        `危急万分！${foe}兵马已攻入${own}内城！`,
                        `${own}内城鼓角凄紧，${foe}已杀进城心腹地！`,
                    ]);
            this.push(live => TournamentCommentary.within(live, f, ring) >= 200 ? text : null, ring === 0 ? TONE.brink : TONE.tense, ring === 0 ? 9 : 7, 10);
        }
        if (s.siege[f] > 0 && p.siege[f] === 0 && this.once(`siege${f}`)) {
            const text = this.say('siege', [
                `${own}推出攻城器械，兵临城垣！`,
                `${own}攻城器械抵近，誓破坚城！`,
                `${own}阵前亮出攻城器械，步步紧逼！`,
                `${own}攻城器械轰然压阵，势如山倾！`,
                `${own}祭出攻城器械，强叩${foe}石墙！`,
                `${own}攻城器械现身，${foe}城防告急！`,
                `${own}调集攻城器械，直指三重防线！`,
                `${own}攻城器械缓推，剑指${foe}城壁！`,
                `${own}尽出攻城器械，欲凿穿${foe}墙垣！`,
                `${own}攻城器械列阵，守军严阵以待！`,
            ]);
            this.push(live => live.siege[f] > 0 ? text : null, TONE.tense, 5, 10);
        }
    }

    /** 这位武将带的什么兵、怎么排的，每位只讲一次 */
    private corpsLine(m: CommentMatch, s: TournamentLive, f: Side): LiveText | null {
        const cur = this.newest(m, s, f), [front, mid, back] = s.rows[f].map(c => CORPS[c]);
        if (!cur || s.fallen[f].includes(cur.g.id) || !front || !mid || !back || !this.once(`corps${cur.g.id}`)) return null;
        const name = cur.g.name, team = m.teams[f].name;
        const text = front === mid && mid === back ? this.say('corpsPure', [
            `${name}所部，前后三排，尽是${front}。`,
            `三排尽是${front}！${name}此军全凭一路硬打。`,
            `${team}此军甚为纯粹，${name}所部三排皆是${front}。`,
        ]) : front === mid || mid === back ? this.say('corpsTwo', [
            `${name}此军，${front}在前，${back}压后。`,
            `${name}布阵分明，前头摆开${front}，后头以${back}压阵。`,
            `瞧${team}这路人马，${front}打头，${back}殿后。`,
        ]) : this.say('corps', [
            `${name}布阵，${front}当先，${mid}居中，${back}压后。`,
            `且看${team}阵势，${front}在前，${mid}继之，${back}殿后。`,
            `${name}此军三排各司其职，${front}冲前，${mid}接应，${back}压后。`,
            `${team}这阵摆得讲究，前排${front}，中军${mid}，后阵则是${back}。`,
        ]);
        return live => live.out[f] === s.out[f] ? text : null;
    }

    /** 两军前排兵种不同，点一句谁对谁 */
    private armsLine(m: CommentMatch, s: TournamentLive): Line<LiveText> | null {
        const [x, y] = [CORPS[s.rows[0][0]], CORPS[s.rows[1][0]]], [a, b] = m.teams;
        if (!x || !y || x === y || !this.cooled('arms', 90_000) || !this.once(`arms${s.out}`)) return null;
        this.lastAt.set('arms', this.now());
        const text = this.say('arms', [
            `${a.name}以${x}当先，${b.name}偏以${y}相迎。`,
            `这厢${x}在前，那厢${y}列阵，且看谁更胜一筹。`,
            `阵前针锋相对，${a.name}用${x}，${b.name}则以${y}相迎。`,
            `前锋兵种大不相同，${a.name}是${x}打头，${b.name}拿${y}硬顶。`,
            `${x}撞上${y}，两家各自拿看家兵种在阵前较劲。`,
        ]);
        return this.line(live => `${live.out}` === `${s.out}` ? text : null, TONE.plain);
    }

    /** 眼下在哪里打：谁的城里、还是城外 */
    private fieldLine(m: CommentMatch, s: TournamentLive): Line<LiveText> | null {
        if (!s.blooded || !this.cooled('field', 50_000)) return null;
        const where = TournamentCommentary.zone, at = where(s);
        if (at === null || (at === 'out' && s.troops[0] + s.troops[1] > this.startTroops * 0.9)) return null;
        this.lastAt.set('field', this.now());
        const text = at === 'both' ? this.say('fieldBoth', [
            '两军互入敌城，攻守两头皆急。',
            '你攻我城，我入你寨，两处战火同燃。',
            '两边城防都已洞开，两路兵马各自杀进对方腹地。',
            '好一场对攻！两座城池同时燃起战火。',
        ]) : at === 'out' ? this.say('fieldOut', [
            '两军相持城外，你来我往，各有进退。',
            '鏖战至今，战事仍在两城之间僵持。',
            '城内尚且安稳，两路大军仍在城外旷野厮杀。',
            '双方前锋纠缠在两城之间，一时谁也进不得城。',
        ]) : this.say('fieldIn', [
            `${m.teams[at].name}城内，两军正杀作一团。`,
            `战火已烧进${m.teams[at].name}城中。`,
            `${m.teams[1 - at].name}前军，仍在${m.teams[at].name}城内苦斗。`,
            `${m.teams[at].name}眼下全凭城中巷战硬扛，半分松懈不得。`,
            `战局已挪到${m.teams[at].name}城内，守军正拼力堵截。`,
        ]);
        return this.line(live => where(live) === at ? text : null, TONE.plain);
    }

    private watchWalls(m: CommentMatch, p: TournamentLive, s: TournamentLive, f: Side): void {
        for (const ring of [2, 1, 0]) {
            if (!s.breach[f][ring] || p.breach[f][ring] || !this.once(`breach${f}${ring}`)) continue;
            if (ring <= 1) this.matchStory.add(`siege${f === 0 ? 1 : 0}`);
            if (!this.fire(`breach${f}${ring}`, 10)) this.push(this.breachText(m, f, ring), ring === 0 ? TONE.brink : TONE.breach, 10, 10);
        }
    }

    private watchTroops(m: CommentMatch, p: TournamentLive, s: TournamentLive, f: Side): void {
        const name = m.teams[f].name;
        const fell = (line: number) => p.troops[f] >= line && s.troops[f] < line && s.troops[f] > 0;
        // 同时跌过几道关口，只报眼下最紧要的一条。援军到场、兵力回升也须重核。
        const total = (live: TournamentLive) => live.troops[0] + live.troops[1];
        const cap = this.climax && [1000, 2000, 3000, 5000].find(n => Math.max(...s.troops) < n);
        if (cap) {
            this.done.add('both');
            if (cap === 1000) this.done.add('bothLast');
            if (!this.once(`drum${cap}`)) return;
            // 决战里句子要短，反超才插得进来
            const n = cnInt(cap), text = this.say(`drum${cap <= 2000 ? 'Low' : 'High'}`, cap <= 2000 ? [
                `两军皆不足${n}，真个杀声震天！`,
                `两军残兵各不足${n}，真是油尽灯枯！`,
                `双方皆不满${n}，胜负就在呼吸之间！`,
                `两家各剩不足${n}，全凭一口硬气！`,
                `两军兵数，双双跌破${n}！`,
                `越打越少，两军都已不足${n}！`,
                `残兵各不满${n}，谁也不肯收手！`,
            ] : [
                `战至此时，双方各不满${n}之众！`,
                `鏖战至今，双方所余皆不满${n}人！`,
                `两军折损极重，俱已不足${n}！`,
                `一番硬拼，两家双双跌破${n}！`,
                `两军眼下，皆已不及${n}人！`,
                `越战越少，两军各剩不足${n}！`,
                `双方兵力，齐齐跌破${n}大关！`,
            ]);
            this.pushCount(live => this.climax && Math.max(...live.troops) < cap ? text : null, this.heat(s), 8, 5);
        } else if (total(s) < 2000) {
            if (this.once('bothLast')) {
                const text = this.say('bothLast', [
                    '两军合计不满两千，胜负只在顷刻！',
                    '满场残兵不足两千，全凭一口硬气！',
                    '双方合共千余人马，胜负立见分晓！',
                ]);
                this.pushCount(live => total(live) < 2000 ? text : null, TONE.brink, 9, 8);
            }
        } else if (total(s) < 6000) {
            if (this.once('both')) {
                const v = this.say('bothLow', [0, 1, 2]);
                this.pushCount(live => total(live) >= 2000 && total(live) < 6000
                    ? [
                        `两军合计，仅余约${cnTroops(total(live))}人！`,
                        `战至此时，双方共余约${cnTroops(total(live))}之众！`,
                        `两军残兵合共约${cnTroops(total(live))}人，胜负将分！`,
                    ][v] : null, TONE.endgame, 9, 9);
            }
        } else if (fell(10000) && this.once(`low${f}`)) {
            // 对方刚不足一万，紧跟着再报「不足一万」听着重复；改报两家皆不满万后的实差。
            const bothLow = this.done.has(`low${1 - f}`);
            const text = bothLow ? null : this.say('low', [
                `${name}兵不满万，军情告急！`,
                `${name}麾下兵马，已然不足一万！`,
                `${name}折损日重，全军不满万人！`,
                `${name}兵力大损，难及万人之数！`,
                `军情吃紧！${name}兵力已不足一万！`,
                `${name}兵力跌破一万，再难从容！`,
                `万人之数不保，${name}情势吃紧！`,
                `${name}只余数千人马，险象环生！`,
            ]);
            const bothVar = bothLow ? this.say('lowBoth', [0, 1, 2, 3, 4, 5]) : 0;
            this.pushCount(live => {
                if (total(live) < 6000 || live.troops[f] < 1000 || live.troops[f] >= 10000) return null;
                if (!bothLow) return text;
                const [x, y] = live.troops, diff = Math.abs(x - y);
                const lead = m.teams[x > y ? 0 : 1].name, foe = m.teams[x > y ? 1 : 0].name;
                const margin = diff < 1000 ? cnInt(diff) : `约${cnTroops(diff)}`;
                if (diff < 300) return '战至此刻，两家皆不满万，兵力旗鼓相当！';
                return [
                    `两军如今皆不满万，此刻${lead}多出${margin}人！`,
                    `两军俱已不满万，${foe}犹少${margin}人！`,
                    `鏖战至此，两军皆已不足万，${lead}尚多${margin}人！`,
                    `两家都已跌破一万，${lead}尚多${margin}人！`,
                    `万人之数双双不保，${foe}落后${margin}人！`,
                    `双方兵马都只以千计，${lead}占先${margin}人！`,
                ][bothVar];
            }, TONE.tense, 7, 9);
        } else if (fell(this.startTroops / 4) && this.once(`half${f}`)) {
            const text = this.say('half', [
                (n: number) => `清点${name}麾下，尚余约${cnTroops(n)}之众。`,
                () => `${name}鏖战至今，已不足${cnInt(Math.ceil(this.startTroops / 4))}人。`,
                (n: number) => `一番苦战过后，${name}折损过半，仅余约${cnTroops(n)}人。`,
                (n: number) => `${name}兵威渐损，阵中只剩约${cnTroops(n)}人马。`,
                (n: number) => `几番冲杀下来，${name}兵马已去其半，约余${cnTroops(n)}人。`,
                (n: number) => `再看${name}大军，锐减至约${cnTroops(n)}人，须得当心。`,
                (n: number) => `半数兵马已去，${name}约余${cnTroops(n)}人。`,
                (n: number) => `${name}阵势渐薄，尚有约${cnTroops(n)}人在战。`,
                (n: number) => `久战消磨，${name}只余约${cnTroops(n)}人马。`,
                (n: number) => `${name}兵力已折去一半，眼下约有${cnTroops(n)}人。`,
            ]);
            this.pushCount(live => live.troops[f] >= 10000 && live.troops[f] < this.startTroops / 4
                ? text(live.troops[f]) : null, TONE.plain, 5, 8);
        }
    }

    private watchSkill(m: CommentMatch, p: TournamentLive, s: TournamentLive, f: Side): void {
        const six = s.lastSix[f];
        if (s.casts[f] <= p.casts[f] || !six || !s.lastSkill[f]) return;
        this.castSnap[f] = { skill: s.lastSkill[f], at: this.now(), gap: s.troops[f] - s.troops[1 - f] };
        if (!this.cooled('skill', this.climax ? 12_000 : 40_000)) return;
        this.lastAt.set('skill', this.now());
        // 让放计的音效先响一下，趁镜头还在看这一计时开口；尾音在解说底下压低
        const name = m.teams[f].name, skill = s.lastSkill[f];
        const text = this.once(`skill${f}${skill}`) ? sixLine(six, f === 0 ? 'attacker' : 'defender', name, skill, (key, texts) => this.say(key, texts)) : this.say('skillAgain', [
            `${name}第${cnInt(s.casts[f], false)}次用计，偏又使出${skill}！`,
            `${name}再度施计，第${cnInt(s.casts[f], false)}回依旧是${skill}！`,
            `又是${skill}！${name}这已是第${cnInt(s.casts[f], false)}次用计！`,
            `${name}再施旧策，第${cnInt(s.casts[f], false)}次用计又祭${skill}！`,
            `故技重施！${name}第${cnInt(s.casts[f], false)}回用计仍选${skill}！`,
            `${name}屡试不爽，第${cnInt(s.casts[f], false)}次施计再出${skill}！`,
            `中军令旗又动，${name}第${cnInt(s.casts[f], false)}计仍是${skill}！`,
            `${name}连环出策，第${cnInt(s.casts[f], false)}次再演${skill}！`,
        ]);
        this.push(live => live.casts[f] === s.casts[f] ? text : null, TONE.tense, this.climax ? 7 : 4, 9, 1200);
    }

    /** 败局已定，报一句大势 */
    private lastCall(m: CommentMatch, f: Side): Line<LiveText> {
        const foe = m.teams[f].name, v = this.say('lastCall', [0, 1, 2]);
        return { ...this.line((s: TournamentLive) => {
            const n = cnTroops(s.troops[f]);
            return [`${foe}只剩约${n}人，大势已去！`, `${foe}残兵约${n}人，败局已成！`, `${foe}仅余约${n}人，已然回天乏术！`][v];
        }, TONE.brink), last: true };
    }

    /** 人数反超、差出一倍 */
    private watchBalance(m: CommentMatch, s: TournamentLive): void {
        const [x, y] = s.troops, edge = this.climax ? Math.max(100, (x + y) * 0.03) : 1200;
        const lead: Side | null = x > y + edge ? 0 : y > x + edge ? 1 : null;
        for (const f of [0, 1] as const) this.worst[f] = Math.max(this.worst[f], (s.troops[1 - f] - s.troops[f]) / (x + y));
        if (this.climax) return this.watchTurns(m, s, lead);
        if (lead === null) return;
        const name = m.teams[lead].name, foe = m.teams[1 - lead].name;
        if (this.leader !== null && lead !== this.leader && this.cooled('swap', 30_000)) {
            this.lastAt.set('swap', this.now());
            const text = this.say('swap', [
                `${s.blooded ? '一番恶斗' : '转眼之间'}，${name}兵力反在${foe}之上！`,
                `谁料想${name}后来居上，兵力已超${foe}！`,
                `风水轮流转，${name}这一阵打完，兵力已压过${foe}！`,
                `局面骤变，${name}兵势反压过${foe}！`,
                `几番冲杀，${name}兵势反盛，已压过${foe}一头！`,
            ]);
            this.pushCount(live => live.troops[lead] > live.troops[1 - lead] + 1200 ? text : null, TONE.tense, 8, 9);
        }
        if (this.leader !== null && lead !== this.leader) this.swaps++;
        this.leader = lead;
        if (s.troops[lead] >= s.troops[1 - lead] * 2 && s.troops[1 - lead] > 1000 && this.once('double')) {
            this.matchStory.add(`blowout${lead}`);
            const text = this.say('double', [
                `${name}势如破竹，兵马倍于${foe}！`,
                `高下立判，${name}兵力足有${foe}两倍！`,
                `${name}锐不可当，兵众已逾${foe}一倍！`,
            ]);
            this.pushCount(live => live.troops[lead] >= live.troops[1 - lead] * 2 && live.troops[1 - lead] > 1000
                ? text : null, TONE.climax, 6, 10);
        }
    }

    // ── 高潮：亮底牌 → 追近 → 反转 → 收束。句子越打越短，间隔越来越紧 ──

    /** 双方底牌尽出又势均力敌，才算高潮；差到一倍以上就算过去了，追上来还可以再起 */
    private watchClimax(m: CommentMatch, s: TournamentLive): void {
        const [x, y] = s.troops, less = Math.min(x, y), more = Math.max(x, y), was = this.climax;
        const last = ([0, 1] as const).every(f => this.allOut(m, s, f));
        this.climax = last && less > 0 && less >= more * (was ? 0.5 : 0.65);
        if (this.climax === was) return;
        this.nextFill = null;
        if (this.climax) {
            this.events = this.events.filter(l => l.prio > 0);   // 已备好、还没开口的闲话不带进决战
            this.leader = x === y ? null : x > y ? 0 : 1;   // 从此刻的强弱算起，早先的反超不补报
            this.widest = 0;
            const [ca, cb] = m.teams;
            const text = this.once('climax') && this.say('climaxOpen', [
                `十将尽出，再无后援！${ca.name}与${cb.name}胜负在此一战！`,
                `两军底牌尽出！${ca.name}对${cb.name}，成败只看此战！`,
                `五将对五将，${ca.name}与${cb.name}皆无援兵可待！`,
                `十将尽出！${ca.name}、${cb.name}棋逢对手，决战就此展开！`,
                `两军底牌尽出，${ca.name}与${cb.name}已是最后血拼！`,
                `五将对五将！${ca.name}、${cb.name}孤注一掷，胜负立见！`,
            ]);
            if (text) this.push(() => this.climax ? text : null, this.heat(s), 11, 14);   // 先报第五将出场，再亮底牌，然后才轮到反超
        } else if (less > 1500 && this.once('collapse')) {   // 再少就快分出胜负了，留声给结果
            this.done.add('double');
            const f = x > y ? 0 : 1;
            const own = m.teams[f].name, text = this.say('collapse', [
                `胜负将分！${own}兵多近倍！`,
                `高下已见！${own}兵力近乎对手两倍！`,
                `大势渐明！${own}兵马几近对方两倍！`,
                `强弱悬殊！${own}兵多将近一倍！`,
            ]);
            this.pushCount(live => live.troops[1 - f] > 1000 && live.troops[f] >= live.troops[1 - f] * 1.9 ? text : null, TONE.tense, 9, 4);
        }
    }

    /** 兵力见底或时限将到，再提一口气 */
    private heat(s: TournamentLive): Tone {
        return Math.min(...s.troops) < 3000 || s.remainingSec <= 40 ? TONE.brink : TONE.climax;
    }

    /** 反超一次报一次，追近了先报还差多少。念之前又变了，旧的作废 */
    private watchTurns(m: CommentMatch, s: TournamentLive, lead: Side | null): void {
        const [x, y] = s.troops, gap = Math.abs(x - y);
        this.widest = Math.max(this.widest, gap);
        if (lead !== null && lead !== this.leader) {
            const first = this.leader === null;
            this.leader = lead;
            this.widest = gap;
            if (first) return;
            const n = cnInt(++this.turns), name = m.teams[lead].name, foe = m.teams[1 - lead].name;
            const text = this.turns === 1
                ? this.say('turn', [
                    `局势陡转！${name}后来居上！`,
                    `局势陡转！${name}反占上风！`,
                    `局势陡转！${name}后发制人，反占上风！`,
                    `局势陡转！岂料${name}后来居上！`,
                    `局势陡转！奋起直追，${name}反占上风！`,
                    `局势陡转！风云突变，${name}后来居上！`,
                ])
                : this.say('turnAgain', [
                    `${n}度反转！${name}再占上风！`,
                    `局势再变！${name}夺回上风！`,
                    `局势再变！${name}又压过${foe}！`,
                    `${n}度反转！${name}夺回上风！`,
                    `局势再变！孰料${name}再占上风！`,
                    `局势再变！峰回路转，${name}夺回上风！`,
                ]);
            this.events = this.events.filter(l => l !== this.turnLine);
            // 排在观众来援（10）前面；亮底牌那句要念五秒，等得久些，念之前会重核领先方
            this.pushCount(live => this.climax && this.leader === lead && live.troops[lead] > live.troops[1 - lead] ? text : null, this.heat(s), 10.5, 16);
            this.turnLine = this.events.at(-1)!;
            return;
        }
        if (this.leader === null || !gap || gap > (x + y) * 0.04 || this.widest < Math.max(500, gap * 3) || !this.cooled('chase', 10_000)) return;
        this.lastAt.set('chase', this.now());
        this.widest = gap;
        const f = this.leader, name = m.teams[f].name, foe = m.teams[1 - f].name;
        const text = this.say('chase', [
            (n: string) => `${foe}紧追不舍，只差${n}人！`,
            (n: string) => `${name}优势将尽，仅多${n}人！`,
            (n: string) => `眼看便要追平！${foe}只差${n}人！`,
        ]);
        this.pushCount(live => {
            const d = live.troops[f] - live.troops[1 - f];
            return d > 0 && d <= (live.troops[0] + live.troops[1]) * 0.06 ? text(TournamentCommentary.gapText(d)) : null;
        }, this.heat(s), 9, 5);
    }

    private static gapText(n: number): string {
        return n < 1000 ? cnInt(n) : `约${cnTroops(n)}`;
    }

    /** 高潮里的空档：隔十来秒报一次比分，其余用短句写现场、点将、设问，轮着来 */
    private climaxLine(m: CommentMatch, s: TournamentLive): Line<LiveText> | null {
        const tone = this.heat(s), sum = (t: readonly number[]) => t[0] + t[1];
        const say = (about: string, text: LiveText) => { this.lastAbout = about; return this.line(text, tone); };
        const fresh = (key: string, texts: readonly string[]) => {
            for (let i = 0; i < texts.length; i++) {
                const text = this.say(key, texts);
                if (!this.done.has(`fill:${text}`)) return say('climax', text);
            }
            return null;
        };
        const [a, b] = m.teams;
        const close = Math.min(...s.troops) >= Math.max(...s.troops) * 0.85;   // 差出一截，就不说胶着、一线之类的话
        const tally = () => {
            const variant = this.say('tally', [0, 1, 2, 3, 4, 5]);
            const evenVar = this.say('tallyEven', [0, 1, 2, 3, 4]);
            return say('status', live => {
                const [p, q] = live.troops, gap = Math.abs(p - q), n = TournamentCommentary.gapText(gap);
                const [lead, foe] = p > q ? [a.name, b.name] : [b.name, a.name];
                if (!gap) return `两军兵力相等，各余${cnInt(p)}人！`;
                if (live.remainingSec <= 60) return `兵多者胜！${lead}此刻多出${n}人！`;
                if (gap > (p + q) * 0.06) return [
                    `${lead}占先，${foe}尚差${n}人！`,
                    `${a.name}${cnTroops(p)}，${b.name}${cnTroops(q)}，战犹未已！`,
                    `${foe}还差${n}人，仍在苦战！`,
                    `${lead}多出${n}人，${foe}咬牙苦撑！`,
                    `算来${lead}领先${n}人！`,
                    `${a.name}余${cnTroops(p)}，${b.name}余${cnTroops(q)}，鏖战正酣！`,
                ][variant];
                if (cnTroops(p) === cnTroops(q)) return [
                    `两军各约${cnTroops(p)}人，难分高下！`,
                    `双方俱余约${cnTroops(p)}兵马，势均力敌！`,
                    `眼下各有约${cnTroops(p)}之众，真是旗鼓相当！`,
                    `两下里皆剩约${cnTroops(p)}人，半分相让不得！`,
                    `${a.name}、${b.name}各约${cnTroops(p)}人，胜负悬于一线！`,
                ][evenVar];
                return [
                    `${lead}只多${n}人，胜负未定！`,
                    `${a.name}${cnTroops(p)}，${b.name}${cnTroops(q)}，难分高下！`,
                    `两军之差，不过${n}人！`,
                    `${lead}略占上风，只多${n}人！`,
                    `${foe}距${lead}只差${n}人！`,
                    `胜负只在一线，${lead}暂多${n}人！`,
                ][variant];
            });
        };
        if (this.cooled('status', 10_000)) return tally();
        const past = this.trail.at(-2), fighting = !!past && sum(past) > sum(s.troops);   // 近几秒兵力在减，才写厮杀
        const [g, h] = ([0, 1] as const).map(f => this.leading(m, s, f)?.g.name ?? m.teams[f].name);   // 主将阵亡又没人接掌，就只称队名
        const kinds: (() => Line<LiveText> | null)[] = [
            () => tone === TONE.brink ? fresh('brink', [
                `${a.name}与${b.name}成败在此一举！`,
                `胜负在呼吸之间，${a.name}、${b.name}俱不敢松劲！`,
                `千钧一发！${a.name}与${b.name}皆拼至极限！`,
                `一兵一卒，皆关${a.name}与${b.name}去留！`,
                `两军皆成强弩之末，且看谁先力竭！`,
                `这一口气，${a.name}与${b.name}谁先一松便输！`,
            ])
                : fresh('ask', [
                    `鏖战至此，${a.name}与${b.name}谁能笑到最后？`,
                    `孰胜孰负，${a.name}对${b.name}仍未可知！`,
                    `此消彼长，且看${a.name}与${b.name}谁先力竭！`,
                    ...(close ? [
                        `胜负悬于一线，且看${g}与${h}谁能撑住！`,
                        `${a.name}与${b.name}胶着至此，真教人捏一把汗！`,
                    ] : []),
                ]),
            () => fighting ? fresh('melee', [
                `战鼓愈急，${a.name}与${b.name}杀声愈烈！`,
                `刀枪并举，${a.name}、${b.name}寸土必争！`,
                `旌旗翻卷，${g}与${h}两军杀声震天！`,
                `阵前阵后，${a.name}、${b.name}贴身鏖战！`,
                `你来我往，${g}与${h}半步不肯相让！`,
                ...(close ? [`${a.name}与${b.name}绞杀一处，难解难分！`] : []),
            ])
                : fresh('calm', ['两军隔阵对峙，一触即发！', '山雨欲来，决战就在须臾之间！']),
            () => ([0, 1] as const).some(f => !this.leading(m, s, f) || s.fallen[f].length < m.teams[f].generals.length - 1) ? null   // 还有别的武将在阵或没出，说不得全系他一身
                : fresh('last', [`${g}无兵可调，${h}无将可换！`, `这厢${g}，那厢${h}，谁也不肯相让！`, `${a.name}去留，全系${g}一身！`, `${b.name}去留，全系${h}一身！`]),
            () => {
                const at = fighting ? TournamentCommentary.zone(s) : null;
                if (at === null) return null;
                const texts = at === 'both' ? ['两城同燃战火，攻守难分！', '你入我城，我破你寨，杀作一团！']
                    : at === 'out' ? ['两城之间，短兵相接！', '城外相搏，尘土飞扬！']
                        : [`${m.teams[at].name}城中，寸土必争！`, `战火烧到${m.teams[at].name}城内，成败在此一搏！`];
                const l = fresh(`zone${at}`, texts);
                return l && { ...l, text: live => TournamentCommentary.zone(live) === at ? l.text as string : null };
            },
            () => {
                const sky = s.weather, text = sky && `${SKY[sky].still}，杀声不绝！`;
                return text && fighting && !this.done.has(`fill:${text}`) ? say('climax', live => live.weather === sky ? text : null) : null;
            },
        ];
        for (let i = 0; i < kinds.length; i++) {
            const l = this.say('climaxKind', kinds)();
            if (l) return l;
        }
        return this.cooled('status', 3500) ? tally() : null;   // 打得久，短句都念过了
    }

    private watchClock(m: CommentMatch, p: TournamentLive, s: TournamentLive): void {
        const more = ({ troops: [x, y] }: TournamentLive) => {
            if (x === y) return '两军兵力相等';
            const lead = m.teams[x > y ? 0 : 1].name, diff = Math.abs(x - y);
            return diff < 1000 ? `${lead}多出${cnInt(diff)}人` : `${lead}兵力占优`;
        };
        if (p.remainingSec > 60 && s.remainingSec <= 60) this.pushCount(live => `决胜在即，${more(live)}！`, TONE.tense, 9, 8);
        else if (this.climax && p.remainingSec > 20 && s.remainingSec <= 20) this.pushCount(live => `最后关头！${more(live)}！`, TONE.brink, 9, 5);
        else if (p.remainingSec > 180 && s.remainingSec <= 180) {
            const head = this.say('clock', ['时限将至，兵多者胜。', '鸣金在即，兵多者胜。', '时辰无多，只看谁家兵多。', '终局将近，终要以兵数论输赢。']);
            this.pushCount(live => live.remainingSec > 60 ? `${head}${more(live)}！` : null, this.climax ? TONE.climax : TONE.endgame, 8, 12);
        }
    }

    /** 没有新鲜事的空档：讲史料、报兵力、析局势，按跨场句式新鲜度轮着来 */
    private filler(decisive: boolean): Line<LiveText> | null {
        const m = this.match, s = this.prev;
        if (!m || !s) return null;
        if (this.climax) return this.climaxLine(m, s);
        // 不足千人的残局，留声给出将、破墙、兵力告急和胜负，不再补讲旧战况。
        if (Math.min(...s.troops) < 1000) return null;
        const skyHit = decisive ? null : this.skyHitLine(m, s);   // 一阵雨雪只下一分来钟，趁还看得见先讲
        if (skyHit) { this.lastAbout = 'sky'; return skyHit; }
        const invite = decisive ? null : this.inviteLine(m, s);
        if (invite) { this.lastAbout = 'invite'; return invite; }
        const kinds: [about: string, make: () => Line<LiveText> | null][] = [];
        // 决胜之际只报战况。掌故、番号和未上阵的长名单让开。
        if (!decisive) for (const f of [0, 1] as const) {
            const cur = this.general(m, s, f);
            if (!cur) continue;
            kinds.push([`g${f}`, () => {
                const fact = this.leading(m, s, f) && this.freshFact(generalFacts(cur.g.id), cur.g.name);
                if (!fact) return null;
                const lead = s.troops[f] - s.troops[1 - f];
                const bridge = lead <= -3000 ? '危局正需悍将，' : lead >= 3000 ? '名将乘势，' : this.say('factBridge', ['论及', '提起', '']);
                const text = `${bridge}${cur.g.name}，${fact}。`;
                const final = text.length <= 58 ? text : `${cur.g.name}，${fact}。`;
                return this.line(live => live.generalId[f] === cur.g.id ? final : null, TONE.record);
            }]);
            kinds.push([`t${f}`, () => {
                const text = this.factionLine(m.teams[f]);
                return text ? this.line(text, TONE.record) : null;
            }]);
            kinds.push([`g${f}`, () => {
                const elite = getGeneralEliteConfig(cur.g.id);
                // 只念名头响的番号（背嵬军、伙伴骑兵这一档），往下多是按地名起的
                return elite && elite.tier <= 1 && this.leading(m, s, f) && this.once(`elite${elite.name}`)
                    ? this.line(`此役，${cur.g.name}统率${elite.name}。`, TONE.plain) : null;   // 番号是游戏配的，只说这一场，不说成史实
            }]);
            kinds.push([`g${f}`, () => {
                const corps = this.corpsLine(m, s, f);
                return corps ? this.line(corps, TONE.plain) : null;
            }]);
            kinds.push([`t${f}`, () => {
                const rest = m.teams[f].generals.slice(s.out[f]), name = m.teams[f].name;
                if (!rest.length || !this.cooled('rest', 75_000) || !this.once(`rest${f}${s.out[f]}`)) return null;
                this.lastAt.set('rest', this.now());
                const next = rest[0].name, last = rest.at(-1)!.name;
                if (rest.length === 1) return this.line(this.say('rest1', [
                    `${name}四将已出，压阵一将，正是${last}。`,
                    `${name}帐下仅余${last}一将压阵，尚未出阵。`,
                    `${name}只剩压阵大将${last}未出，此人便是最后一手。`,
                ]), TONE.plain);
                if (rest.length === 2) return this.line(this.say('rest2', [
                    `再看${name}阵中，尚有${next}、${last}二将未出。`,
                    `${name}后营尚存${next}、${last}二将，后劲犹在。`,
                    `${name}犹留二将未动，正是${next}与${last}。`,
                ]), TONE.plain);
                return this.line(this.say('reserve', [
                    `${name}尚有${cnInt(rest.length)}将待命，${next}居首。`,
                    `${name}阵中，${next}等${cnInt(rest.length)}将尚未出阵。`,
                    `${name}不愁无将，后阵尚有${cnInt(rest.length)}将蓄势待发。`,
                ]), TONE.plain);
            }]);
        }
        const status = () => this.statusLine(m, s, 45_000, decisive);
        kinds.push(['field', () => this.fieldLine(m, s)]);
        kinds.push(['status', status], ['wall', () => this.wallLine(m, s)], ['pace', () => this.paceLine(m, s) ?? this.reserveCompareLine(m, s)]);
        if (!decisive) {
            kinds.push(['duel', () => this.heroLine(m, s) ?? this.duelLine(m, s)], ['arms', () => this.armsLine(m, s)]);
            kinds.push(['sky', () => {
                const sky = s.weather;
                if (!sky || s.troops[0] + s.troops[1] > this.startTroops * 0.8 || !this.once('sky')) return this.cupStoryLine(m, s);
                const text = this.say('skyMid', [
                    `${SKY[sky].still}，两军犹自鏖战。`,
                    `沙场之上${SKY[sky].still}，厮杀却半分不缓。`,
                    `${SKY[sky].still}，两下里依旧寸步不让。`,
                ]);
                return this.line(live => live.weather === sky ? text : null, TONE.plain);
            }]);
            kinds.push(['casts', () => {
                const fx = this.skillEffectLine(m, s);
                if (fx) return fx;
                const [a, b] = m.teams;
                if (!s.casts[0] || !s.casts[1] || !this.cooled('skill', 12_000) || !this.once('casts')) return null;
                const eqV = this.say('castsEq', [0, 1]), diffV = this.say('castsDiff', [0, 1]);
                return this.line(({ casts: [x, y] }) => x === y
                    ? [`交战至今，两军各用计${cnInt(x)}次。`, `算来两家各施计${cnInt(x)}回，斗智亦不相让。`][eqV]
                    : [`${a.name}已用计${cnInt(x)}次，${b.name}${cnInt(y)}次。`, `论起用计，${a.name}已用${cnInt(x)}次，${b.name}则用${cnInt(y)}次。`][diffV], TONE.plain);
            }]);
        }
        // 从随机一处开始挨个问，问到第一句能说的；刚讲过的人排到最后，不连着讲同一位
        const start = Math.floor(this.rnd() * kinds.length);
        const order = [...kinds.slice(start), ...kinds.slice(0, start)];
        const choices = [...order.filter(k => k[0] !== this.lastAbout), ...order.filter(k => k[0] === this.lastAbout)];
        choices.push(['status', () => this.statusLine(m, s, this.now() - this.quietSince > 7000 ? 12_000 : 25_000, decisive)]);
        for (const [about, make] of choices) {
            const l = make();
            if (l) { this.lastAbout = about; return l; }
        }
        return null;
    }

    /** 军情一多，空档就少：本场天气的影响还没讲过，先排上一句，不全等空档 */
    private watchSky(m: CommentMatch, s: TournamentLive): void {
        if (this.climax || this.skyTold || Math.min(...s.troops) < 10000 || this.events.some(l => l.history?.startsWith('sky'))) return;
        const l = this.skyHitLine(m, s);
        if (!l) return;
        this.push(l.text, TONE.tease, 5, 15);
        this.events.at(-1)!.history = l.history;
    }

    /** 天气拖累了谁：只讲双方眼下真有的兵种，隔半分钟一句，同一样五分钟内不重讲 */
    private skyHitLine(m: CommentMatch, s: TournamentLive): Line<LiveText> | null {
        const sky = s.weather, kinds = ['horse', 'bow', 'gun', 'all'] as const;
        if (!sky || !s.blooded || !kinds.every(k => this.cooled(`sky${k}`, 30_000))) return null;
        const armed = (k: SkyHit, f: Side) => s.rows[f].find(c => SKY_ARMS[k].includes(c));
        const open = kinds.filter(k => SKY_HIT[sky][k] && this.cooled(`sky${k}`, 300_000) && (k === 'all' || armed(k, 0) || armed(k, 1)));
        if (!open.length) return null;
        const kind = open[Math.floor(this.rnd() * open.length)], [x, y] = [armed(kind, 0), armed(kind, 1)];
        const f: Side = x && (!y || this.rnd() < 0.5) ? 0 : 1, arm = f ? y : x;
        const who = arm && (x === y ? '两军' : listNames([m.teams[f].name])) + CORPS[arm];
        const text = this.say(`sky${sky}${kind}`, SKY_HIT[sky][kind]!).replace('＃', who ?? '');
        if (this.done.has(`fill:${text}`)) return null;   // 本场讲过了，空档让给别的话
        const still = (live: TournamentLive) => live.weather === sky
            && (!arm || (x === y ? [0, 1] : [f]).every(i => live.rows[i].includes(arm)));
        return { ...this.line(live => still(live) ? text : null, TONE.tease), history: `sky${kind}` };
    }

    /** 主将独撑或逆势追近：只报真实在场表现，绝不把换将说成单挑击败 */
    private heroLine(m: CommentMatch, s: TournamentLive): Line<LiveText> | null {
        if (!this.cooled('hero', 50_000)) return null;
        for (const f of [0, 1] as const) {
            const cur = this.leading(m, s, f);
            if (!cur) continue;
            const own = m.teams[f].name, foe = m.teams[1 - f].name;
            const gapNow = s.troops[f] - s.troops[1 - f];
            const entered = this.genEnteredGap.get(cur.g.id) ?? 0, swing = gapNow - entered;
            if (this.genStreak[f] >= 2 && this.once(`streak${f}${cur.g.id}`)) {
                this.lastAt.set('hero', this.now());
                this.matchStory.add(`hero${f}`);
                const k = cnInt(this.genStreak[f]);
                const text = this.say('heroStreak', [
                    `${own}主将${cur.g.name}当阵至今，${foe}已连换${k}将！`,
                    `${cur.g.name}稳坐中军，${foe}阵前已连易${k}员主将。`,
                    `${own}${cur.g.name}久战不屈，对面${foe}已先后换上${k}将。`,
                ]);
                return this.line(live => live.generalId[f] === cur.g.id ? text : null, TONE.tense);
            }
            if (entered <= -3000 && swing >= 2500 && this.once(`rally${f}${cur.g.id}`)) {
                this.lastAt.set('hero', this.now());
                this.matchStory.add(`hero${f}`);
                const gain = TournamentCommentary.gapText(swing);
                const text = this.say('heroRally', [
                    `自${cur.g.name}上阵，${own}已扳回${gain}兵力差！`,
                    `${cur.g.name}出战以来，${own}扭转颓势，追回${gain}兵力差。`,
                    `${own}自${cur.g.name}出阵后局面大改，已追回${gain}人！`,
                ]);
                return this.line(live => live.generalId[f] === cur.g.id ? text : null, TONE.tense);
            }
        }
        return null;
    }

    /** 放计十余秒后回看真实兵力差变化：只陈述时间先后与差额变化，不把同期折损归功于单计 */
    private skillEffectLine(m: CommentMatch, s: TournamentLive): Line<LiveText> | null {
        const now = this.now();
        for (const f of [0, 1] as const) {
            const snap = this.castSnap[f];
            if (!snap || now - snap.at < 12_000 || now - snap.at > 26_000) continue;
            this.castSnap[f] = null;
            const gapNow = s.troops[f] - s.troops[1 - f];
            const delta = gapNow - snap.gap;
            if (Math.abs(delta) < 1500) continue;
            const own = m.teams[f].name, foe = m.teams[1 - f].name;
            const n = TournamentCommentary.gapText(Math.abs(delta));
            if (delta > 0) return this.line(this.say('skillGain', [
                `${own}施过${snap.skill}后，两军兵力差已向${own}偏出${n}人。`,
                `${snap.skill}既出，这十余秒此消彼长，${own}净占${n}人便宜。`,
                `${own}一计${snap.skill}之后，阵势渐顺，两相消长，净赚${n}人。`,
            ]), TONE.plain);
            return this.line(this.say('skillCounter', [
                `${own}虽施${snap.skill}，这十余秒间反被${foe}扳去${n}人。`,
                `${snap.skill}之后战局未转，${foe}反占了${n}人便宜。`,
            ]), TONE.plain);
        }
        return null;
    }

    /** 双方后备大将对比：谁的后劲更足 */
    private reserveCompareLine(m: CommentMatch, s: TournamentLive): Line<LiveText> | null {
        if (!this.cooled('resCmp', 65_000)) return null;
        const [r0, r1] = ([0, 1] as const).map(f => m.teams[f].generals.length - s.out[f]);
        if (r0 === r1 && r0 > 0 && r0 <= 2 && this.once(`resEq${r0}`)) {
            this.lastAt.set('resCmp', this.now());
            return this.line(this.say('resEq', [
                `眼下两家各余${cnInt(r0)}员后备大将，后劲尚在伯仲之间。`,
                `双方帐下皆仅余${cnInt(r0)}将未出，胜负犹看后手。`,
            ]), TONE.plain);
        }
        if (Math.abs(r0 - r1) === 1 && Math.min(r0, r1) <= 1 && this.once(`resEdge${r0}${r1}`)) {
            this.lastAt.set('resCmp', this.now());
            const more = r0 > r1 ? 0 : 1, less = 1 - more;
            const rm = more === 0 ? r0 : r1, rl = more === 0 ? r1 : r0;
            const head = rl === 0 ? `${m.teams[less].name}已无后将可遣` : `${m.teams[less].name}只余${cnInt(rl)}将未出`;
            return this.line(this.say('resEdge', [
                `${head}，${m.teams[more].name}犹存${cnInt(rm)}将待命，显是后劲更足。`,
                `论及后备，${head}，反观${m.teams[more].name}尚余${cnInt(rm)}将蓄势。`,
            ]), TONE.plain);
        }
        return null;
    }

    /** 本届赛事脉络：前轮手下败将与本届最险纪录 */
    private cupStoryLine(m: CommentMatch, s: TournamentLive): Line<LiveText> | null {
        if (s.troops[0] + s.troops[1] > this.startTroops * 0.85 || !this.cooled('cup', 80_000)) return null;
        for (const f of [0, 1] as const) {
            const t = m.teams[f];
            if (t.beaten.length >= 2 && this.once(`cupPath${f}`)) {
                this.lastAt.set('cup', this.now());
                const prev = listNames(t.beaten.slice(-2));
                return this.line(this.say('cupPath', [
                    `${t.name}本届连克${prev}，一路杀至此处，锐气正盛。`,
                    `回看本届战绩，${t.name}先后胜过${prev}，绝非易与之辈。`,
                ]), TONE.story);
            }
        }
        if (m.closest !== null && m.closest < 3000 && Math.abs(s.troops[0] - s.troops[1]) < 2000 && this.once('cupClosest')) {
            this.lastAt.set('cup', this.now());
            return this.line(this.say('cupClose', [
                `本届至今最险一役，胜方仅余${cnInt(m.closest)}人，今日此战亦咬得极紧。`,
                `前番曾有胜方仅余${cnInt(m.closest)}人险胜，此番两军又是难分难解。`,
            ]), TONE.story);
        }
        return null;
    }

    /** 比较近四十秒的兵力差。增减含援军、离阵和倒戈，不能据此推算伤亡。 */
    private momentumLine(m: CommentMatch, s: TournamentLive): Line<LiveText> | null {
        if (this.trail.length < 7 || !this.cooled('momentum', 25_000) || !this.cooled('swap', 8_000)) return null;
        const before = this.trail[0][0] - this.trail[0][1];
        if (Math.abs(s.troops[0] - s.troops[1] - before) < 1000) return null;
        this.lastAt.set('momentum', this.now());
        const eqV = this.say('momEq', [0, 1]), flipV = this.say('momFlip', [0, 1]);
        const closeV = this.say('momClose', [0, 1, 2]), widenV = this.say('momWiden', [0, 1, 2]);
        return this.line(({ troops: [x, y] }) => {
            const gap = x - y;
            if (Math.abs(gap - before) < 1000) return null;
            const was = Math.abs(before), now = Math.abs(gap);
            const then = was < 1000 ? cnInt(was) : cnInt(was - was % 1000) + (was % 1000 ? '余' : '');
            const lead = m.teams[gap > 0 ? 0 : 1].name, foe = m.teams[gap > 0 ? 1 : 0].name;
            const margin = now < 1000 || cnInt(now) === cnTroops(now) ? cnInt(now) : `约${cnTroops(now)}`;
            if (!before) return [
                `方才两军兵力相等，此刻${lead}已多出${margin}人。`,
                `片刻前尚是势均力敌，转眼${lead}已占先${margin}人。`,
            ][eqV];
            if (!gap) return `两军先前相差${then}人，此刻竟已不差一人。`;
            if (before * gap < 0) return [
                `${lead}原少${then}人，不想这一阵过后，反多${margin}人！`,
                `方才${lead}犹落后${then}人，转瞬之间反多出${margin}人！`,
            ][flipV];
            if (now < was) return now * 2 <= was
                ? `${lead}方才还多${then}人，转眼间，${foe}只差${margin}人。`
                : [
                    `${lead}仍占上风，两军之差已缩至${margin}人。`,
                    `${foe}连连追近，与${lead}兵力之差已缩至${margin}人。`,
                    `${lead}优势渐减，眼下仅比${foe}多出${margin}人。`,
                ][closeV];
            return was < 1000 ? `方才相差不足千人，眼下${lead}已多出${margin}人。`
                : [
                    `${lead}原多${then}人，如今已多出${margin}人。`,
                    `${lead}越打优势越大，兵力差已由${then}人扩至${margin}人。`,
                    `此消彼长，${lead}领先之数已增至${margin}人。`,
                ][widenV];
        }, TONE.plain);
    }

    /** 出将快慢差出两位以上，每种局面说一次 */
    private paceLine(m: CommentMatch, s: TournamentLive): Line | null {
        const k = ([0, 1] as const).map(f => s.out[f] - 1), f = k[0] > k[1] ? 0 : 1;
        if (k[f] - k[1 - f] < 2 || !this.once(`pace${k}`)) return null;
        const out = k[f] + 1, rest = m.teams[1 - f].generals.length - k[1 - f] - 1;
        const spent = out === 5 ? '五将尽出' : `已出${cnInt(out)}将`;
        return this.line(this.say('pace', [
            `${m.teams[f].name}${spent}，${m.teams[1 - f].name}尚有${cnInt(rest)}将待命。`,
            `出将快慢立见，${m.teams[f].name}${spent}，${m.teams[1 - f].name}犹留${cnInt(rest)}将。`,
            `${m.teams[f].name}${spent}，反观${m.teams[1 - f].name}后营尚余${cnInt(rest)}将。`,
        ]), TONE.plain);
    }

    /** 同样点将，优先交代谁仍在守城、哪一路尚由先锋统兵。 */
    private duelLine(m: CommentMatch, s: TournamentLive): Line | null {
        const x = this.leading(m, s, 0), y = this.leading(m, s, 1);
        if (!x || !y || (!x.order && !y.order) || !this.cooled('duel', 90_000)) return null;
        // 紧接出将或掌故，不再把刚念过的名字复述一遍。
        if (this.token?.text.includes(x.g.name) || this.token?.text.includes(y.g.name) || !this.once(`duel${x.g.id}${y.g.id}`)) return null;
        this.lastAt.set('duel', this.now());
        const [a, b] = m.teams;
        const [sx, sy] = [this.newest(m, s, 0) ?? x, this.newest(m, s, 1) ?? y];   // 守在城里的是第五将，未必已经掌帅
        if (s.sentry[0] !== s.sentry[1] && !s.fallen[0].includes(sx.g.id) && !s.fallen[1].includes(sy.g.id)) return this.line(s.sentry[0]
            ? this.say('duelSentry0', [
                `${a.name}${sx.g.name}坐镇城中，${b.name}由${y.g.name}统军。`,
                `${a.name}由${sx.g.name}居城固守，城外则是${b.name}${y.g.name}督战。`,
            ])
            : this.say('duelSentry1', [
                `${b.name}${sy.g.name}坐镇城中，${a.name}由${x.g.name}统军。`,
                `${b.name}由${sy.g.name}居城固守，城外则是${a.name}${x.g.name}督战。`,
            ]), TONE.plain);
        if (x.order === 0 && y.order > 0) return this.line(this.say('duelVan0', [
            `${b.name}已出第${cnInt(y.order + 1, false)}将，${a.name}却仍是先锋${x.g.name}当阵。`,
            `${a.name}先锋${x.g.name}犹在阵前，${b.name}已换至第${cnInt(y.order + 1, false)}将。`,
        ]), TONE.plain);
        if (y.order === 0 && x.order > 0) return this.line(this.say('duelVan1', [
            `${a.name}已出第${cnInt(x.order + 1, false)}将，${b.name}却仍是先锋${y.g.name}当阵。`,
            `${b.name}先锋${y.g.name}犹在阵前，${a.name}已换至第${cnInt(x.order + 1, false)}将。`,
        ]), TONE.plain);
        if (x.order === y.order && s.out.every(n => n === x.order + 1) && this.once('sameOrder')) return this.line(this.say('sameOrder', [
            `两军各出${cnInt(x.order + 1)}将，${x.g.name}对阵${y.g.name}。`,
            `双方都已换到第${cnInt(x.order + 1, false)}将，${x.g.name}迎战${y.g.name}。`,
            `换将不分快慢，如今是${x.g.name}对上${y.g.name}。`,
            `${cnInt(x.order + 1)}将对${cnInt(x.order + 1)}将，${x.g.name}正与${y.g.name}相持。`,
        ]), TONE.plain);
        return this.line(this.say('duel', [
            `${a.name}由${x.g.name}领兵，${b.name}由${y.g.name}统军。`,
            `这厢${x.g.name}领兵，那厢${y.g.name}当阵。`,
            `沙场之上，此刻正是${x.g.name}与${y.g.name}隔阵相争。`,
        ]), TONE.plain);
    }

    /** 三重城防可分别出现缺口，不能由破墙数猜测哪一重尚在。 */
    private wallLine(m: CommentMatch, s: TournamentLive): Line<LiveText> | null {
        const holes = s.breach.map(rings => rings.filter(Boolean).length);
        const f = holes[0] >= holes[1] ? 0 : 1, n = holes[f];
        if (s.troops[0] + s.troops[1] > this.startTroops * 0.85) return null;
        const same = s.breach[0].every((broken, i) => broken === s.breach[1][i]);
        const who = same ? '双方' : m.teams[f].name;
        if (!this.once(`wall${same ? 'both' : f}${n}`)) return null;
        if (!n) {
            const eqV = this.say('wall0Eq', [0, 1, 2]), advV = this.say('wall0Adv', [0, 1]);
            return this.line(({ troops: [x, y] }) => {
                const [a, b] = m.teams;
                if (Math.abs(x - y) <= 1200) return [
                    `${a.name}与${b.name}各有三重城防，至今未见缺口。`,
                    `鏖战半晌，两家三重城防仍皆完好无损。`,
                    `${a.name}、${b.name}壁垒森严，三重防线皆未告破。`,
                ][eqV];
                const hi = x > y ? a.name : b.name, lo = x > y ? b.name : a.name;
                return [
                    `${hi}兵虽多，${lo}三重城防却无一处告破。`,
                    `${hi}虽占兵势，${lo}三重壁垒犹自岿然不动。`,
                ][advV];
            }, TONE.plain);
        }
        if (n === 3) return this.line(this.say('wall3', [
            `${who}三重城防，皆有缺口。`,
            `${who}外栅、石墙与内城皆已被破，已无险可恃。`,
        ]), TONE.plain);
        const rings = ['内城墙', '石墙', '外栅'];
        const intact = rings.filter((_, i) => !s.breach[f][i]).reverse().join('与');
        if (n === 2) return this.line(`${who}三重城防，如今只剩${intact}尚未告破。`, TONE.plain);
        const broken = rings[s.breach[f].indexOf(true)];
        const flipText = this.say('wall1Flip', [
            `${who}兵马虽多，自家${broken}却先告破。`,
            `奇哉，${who}兵力占先，${broken}反倒先被攻破。`,
        ]);
        const holdText = this.say('wall1', [
            `${who}${broken}虽破，${intact}尚无缺口。`,
            `${who}虽失${broken}，${intact}犹自完固。`,
        ]);
        return this.line(live => !holes[1 - f] && live.troops[f] > live.troops[1 - f] + 1200 ? flipText : holdText, TONE.plain);
    }

    private statusLine(m: CommentMatch, s: TournamentLive, coolMs: number, decisive: boolean): Line<LiveText> | null {
        if (!this.cooled('status', coolMs)) return null;
        // 兵力有明显消长，先叙转折，和普通报数共用一次间隔。
        if (!decisive && s.blooded) {
            const change = this.momentumLine(m, s);
            if (change) return change;
        }
        const [a, b] = m.teams;
        // 总数和开局回顾各讲一次。只提前选角度，人数和领先方以开口时为准。
        const total = s.troops[0] + s.troops[1];
        const angles = ['both', 'gap', 'strength'];
        if (!decisive && this.startTroops - total > 10000 && !this.done.has('total')) angles.push('total');
        if (!decisive && total * 2 < this.startTroops && !this.done.has('opening')) angles.push('opening');
        const angle = this.say('status', angles);
        if (angle === 'total' || angle === 'opening') {
            this.done.add(angle);
            const totV = this.say('statusTotal', [0, 1, 2]);
            return this.line(({ troops: [x, y] }) => angle === 'opening' && (x + y) * 2 < this.startTroops
                ? `两军合计约${cnTroops(x + y)}人，折损过半，已不足开战时半数。`
                : [
                    `两军合计，眼下尚余约${cnTroops(x + y)}人。`,
                    `合算两家兵马，此刻共余约${cnTroops(x + y)}人。`,
                    `战至如今，两军总兵力尚有约${cnTroops(x + y)}人。`,
                ][totV], TONE.plain);
        }
        const variant = this.say(`status-${angle}`, [0, 1, 2, 3, 4]);
        return this.line(live => {
            const [x, y] = live.troops;
            const [lead, foe] = x > y ? [a.name, b.name] : [b.name, a.name];
            const diff = Math.abs(x - y), more = Math.max(x, y), less = Math.min(x, y);
            if (!diff) return `两军兵力相等，各有${cnInt(x)}人。`;
            const n = diff < 1000 ? cnInt(diff) : cnTroops(diff), margin = diff < 1000 ? n : `约${n}`;
            const repeated = this.done.has(`gap:${x > y}:${n}`);
            if (angle === 'both') {
                if (cnTroops(x) === cnTroops(y)) return repeated || variant % 2 ? `两军兵力相若，各有约${cnTroops(x)}人，谁也占不到便宜。`
                    : `两下里咬得极紧，${lead}不过仅多${margin}人。`;
                return [
                    `${lead}约有${cnTroops(more)}人，${foe}约${cnTroops(less)}人，强弱已见端倪。`,
                    `眼下${a.name}尚有约${cnTroops(x)}人，${b.name}约${cnTroops(y)}人。`,
                    `细看两家兵数，${a.name}余约${cnTroops(x)}，${b.name}余约${cnTroops(y)}。`,
                    `此刻${lead}握兵约${cnTroops(more)}人，${foe}则余约${cnTroops(less)}人。`,
                    `两下相较，${lead}约${cnTroops(more)}人，${foe}尚存约${cnTroops(less)}人。`,
                ][variant];
            }
            if (angle === 'gap' && !repeated) return [
                `两军相较，${foe}尚差${margin}人，还得加把劲。`,
                `论起兵力，${lead}多出${margin}人。`,
                `眼下兵力之差，${lead}占先${margin}人。`,
                `${foe}暂落后${margin}人，犹需稳住阵脚。`,
                `算来${lead}压过对手${margin}人，暂居上风。`,
            ][variant];
            if (decisive || repeated) {
                const f = x > y ? 1 : 0, cur = this.newest(m, live, f);
                if (cur && live.sentry[f] && !live.fallen[f].includes(cur.g.id) && !this.token?.text.includes(cur.g.name)) return `${foe}尚有${cur.g.name}坐镇城中。`;
                if (variant % 2 && less * 3 < more) return `${foe}兵力，已不及${lead}三分之一，情势堪忧。`;
                if (variant % 2 && this.allOut(m, live, f)) return `${foe}五将尽出，尚余约${cnTroops(less)}人。`;
                return angle === 'gap' ? [
                    `清点${lead}军中，尚存约${cnTroops(more)}之众。`,
                    `${lead}兵势犹盛，犹握约${cnTroops(more)}人马。`,
                    `只见${lead}阵中，尚余精锐约${cnTroops(more)}人。`,
                    `${lead}气势如虹，仍存约${cnTroops(more)}兵马。`,
                    `当下${lead}大军，尚有约${cnTroops(more)}之众。`,
                ][variant] : [
                    `战至此时，${foe}仅余约${cnTroops(less)}残兵。`,
                    `再看${foe}一侧，捉襟见肘只余约${cnTroops(less)}人。`,
                    `${foe}兵力日减，此刻尚存约${cnTroops(less)}之众。`,
                    `只见${foe}阵中，约余${cnTroops(less)}人苦战不休。`,
                    `${foe}兵马凋零，眼下约剩${cnTroops(less)}人。`,
                ][variant];
            }
            if (less * 2 < more) return [
                `${foe}虽有约${cnTroops(less)}人，却已不及${lead}一半。`,
                `${lead}兵势压顶，${foe}约${cnTroops(less)}人已不及对手半数。`,
                `${foe}余约${cnTroops(less)}兵马，尚不足${lead}一半。`,
                `兵力悬殊，${foe}约${cnTroops(less)}人已难敌${lead}半数。`,
                `${lead}兵马逾倍，${foe}仅余约${cnTroops(less)}人。`,
            ][variant];
            return [
                `${foe}尚余约${cnTroops(less)}人，与对手相差${margin}人。`,
                `${lead}约有${cnTroops(more)}人，比对手多出${margin}人。`,
                `${lead}手握约${cnTroops(more)}兵马，领先${margin}人。`,
                `${foe}兵余约${cnTroops(less)}人，仍落后${margin}人。`,
                `眼下${lead}约${cnTroops(more)}人，多出${foe}${margin}人。`,
            ][variant];
        }, TONE.plain);
    }

    // ── 赛后 ──

    private winScript(m: CommentMatch, w: Side, survivors: [number, number]): Line[] {
        const win = m.teams[w], lose = m.teams[1 - w], n = survivors[w], left = survivors[1 - w];
        const goes = m.size === 2 ? '一举夺魁' : `晋级${NEXT_NAME[m.size]}`;
        const stop = m.size === 64 ? '首轮' : NEXT_NAME[m.size * 2];
        const storyWin = this.matchStory.has(`siege${w}`) && n < 15000
            ? this.say('winSiege', [`破墙夺胜！${win.name}${goes}！`, `攻城苦战！${win.name}${goes}！`])
            : this.matchStory.has(`hero${w}`) && this.worst[w] >= 0.08
                ? this.say('winHero', [`力挽狂澜！${win.name}${goes}！`, `逆势翻盘！${win.name}${goes}！`])
                : this.swaps >= 2 && n < 12000
                    ? this.say('winSeesaw', [`拉锯苦斗，终是${win.name}${goes}！`, `几度易势，${win.name}笑到最后，${goes}！`])
                    : this.matchStory.has(`blowout${w}`) && this.worst[w] < 0.05 && n >= 18000
                        ? this.say('winBlowout', [`摧枯拉朽！${win.name}${goes}！`, `势如破竹！${win.name}${goes}！`])
                        : this.say('win', [
                            `胜负已分！${win.name}${goes}！`,
                            `尘埃落定！${win.name}${goes}！`,
                            `好一场恶战！${win.name}${goes}！`,
                            `大局已定！${win.name}${goes}！`,
                            `战鼓歇处，${win.name}${goes}！`,
                            `${win.name}得胜，${goes}！`,
                        ]);
        const out = [this.line(left > 0
            ? `时限已到！${win.name}多出${cnInt(n - left)}人，${goes}！`
            : this.turns > 1 ? `${cnInt(this.turns)}度反转，终是${win.name}${goes}！`
                : this.done.has('climax') && this.worst[w] >= 0.1 ? `反败为胜！${win.name}${goes}！`
                    : this.turns === 1 && this.leader === w ? `后来居上！${win.name}${goes}！`
                        : storyWin, TONE.win)];
        out[0].must = true;
        if (this.turns <= 1 && left === 0) out[0].brief = `${win.name}${goes}！`;
        if (left > 0) {
            out.push(this.line(`${win.name}余兵${cnInt(n)}人，${lose.name}余兵${cnInt(left)}人。`, TONE.plain));
        } else {
            // 余兵和败方并作一句：回签表页后只有十五秒，分两句念不完
            const many = n < 1000 ? cnInt(n) : `约${cnTroops(n)}`, fate = m.size === 2 ? '' : `，${lose.name}止步${stop}`;
            out.push(this.line(m.closest !== null && n < m.closest && n < 5000 ? `${win.name}仅余${many}人，本届至今最险${fate}！`
                : n < 1000 ? `险胜！${win.name}仅余${many}人${fate}！`
                    : n < 15000 ? `${win.name}尚余${many}人${fate}。`
                        : `${win.name}大胜，余兵${many}人${fate}。`, TONE.endgame));
            out[1].brief = `余兵${many}${fate}。`;   // 紧跟在「某某晋级」后面，不再报一遍胜方
            out[1].least = `余兵${many}。`;
            if (m.size !== 2) out[1].must = true;
        }
        const viewer = this.viewerBest();
        if (viewer) out.push(viewer);
        if (m.size === 2) {
            out.push(this.line(`六十四路雄师，${win.name}独占鳌头！`, TONE.win));
            if (win.beaten.length >= 5) {
                out.push(this.line(`回首来路，先后力克${listNames(win.beaten.slice(0, 3))}。`, TONE.story));
                out.push(this.line(`再胜${listNames(win.beaten.slice(3))}，终破${lose.name}，一战定鼎。`, TONE.story));
            }
            const names = win.generals.map(g => g.name);
            out.push(this.line(`夺魁一役，先后领兵者，${names.slice(0, 3).join('、')}。`, TONE.tease));
            out.push(this.line(`压阵者，${names.slice(3).join('、')}。`, TONE.tease));
            out.push(this.line('本届争雄，至此落幕。', TONE.open));
            return out;
        }
        const famous = lose.generals.filter(g => getGeneralProfile(g.id)?.tier === 'famous');
        const star = famous[Math.floor(this.rnd() * famous.length)]?.name;
        if (left > 0) out.push(this.line(`${lose.name}止步${stop}。`, TONE.tease));
        if (star) out.push(this.line(this.say('lose', [
            `名将${star}，这一回只得就此收兵。`,
            `可惜名将${star}，终究未能再进一程。`,
            `纵有名将${star}在阵，也只得抱憾止步。`,
            `一代名将${star}，此番就此谢幕。`,
            `叹只叹名将${star}，这一程便到此为止。`,
        ]), TONE.tease));
        return out;
    }
}
