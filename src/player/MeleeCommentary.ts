/**
 * 乱斗解说（2026-12-28 主人「给乱斗模式建立一套像晋级赛一样的史实语音播报，风格依然是民国时期小说」）。
 *
 * 云健一个人，跟着镜头里的这一支军团讲：寻将 → 随军行军 → 开战 → 陆战／海战 → 收场。
 * 这里只决定「此刻该说哪一句、用什么口气」，不碰游戏对象；取数和开口由 MeleeNarrator 接。
 *   · 一句念完才接下一句，要紧的先说，过时的丢掉。没有新鲜话就不说，留出战场声。
 *   · 只说真发生的事和有出处的史实（TournamentFacts、经典战表、主线表、cityLore），没资料就不说。
 *   · 三势用词：优胜劣败平淡，劣胜优败夸张。只说败下阵来，不说死、逃、降。
 *   · 不报眼下是哪一年（乱斗一律不加时间）；掌故里的史实年份照念。
 *   · 实况优先（主人「战略地图上多介绍实时行军，周边环境；战术地图上多介绍实时战斗」）：路上照 RoadSurvey、战场照 FieldReport 说眼前真有的事，掌故只作穿插。
 *   · 单人行军只讲山川、河流、奇观与路途风物，不讲掌故军情；随军只讲历史掌故与战况，不讲沿途山水。两路都照民国小说笔法，不写成导游词或白话说明。
 *   · 闲话有七种讲法（直叙、写景、设问、借口、插话、两头、扣子），词在 MeleeStorytelling，刚用过的让一让。
 * 自检：npm run melee:commentary-check
 */
import { customOf, dressWar, folkOf, type WarSide } from '../audio/WarCustoms';
import { warBooksOf, type WarBooks } from './WarBooks';
import { GENERAL_WORDS } from './GeneralWords';
import { cityTakenLine, fieldLoseLine, fieldStartLine, fieldWinLine, siegeFailLine, siegeStartLine, sixLine, type Ju, type PickLine } from '../audio/BattleLines';
import { cityLoreOf } from '../data/cityLore';
import { getFactionIdOfGeneral } from '../data/FactionGenerals';
import { MELEE_FACTION_SEATS } from '../data/meleeFactionSeats';
import type { TacticalSixSet } from '../data/TacticalSkillCatalog';
import {
    CORPS, COOL_FACT_MS, LAST_CALL_MS, SKY, SKY_ARMS, SKY_HIT, SQUAD_GONE, SQUAD_KILL_1000, SQUAD_KILL_500, SQUAD_OUT, TONE,
    callNames, clashes, cnInt, cnTroops, contactLines, generalFacts, isHorseless, lifeGap, losingSide, realName, shortBattle,
    type CommentVoice, type SkyHit, type Tone, type TournamentLive,
} from '../quickbattle/TournamentCommentary';
import { SpeechPace, sceneTone } from '../quickbattle/SpeechPace';
import { TOURNAMENT_FACTION_FACTS, TOURNAMENT_FACTION_HISTORY } from '../quickbattle/TournamentFacts';
import type { LegionRowClass } from '../types/LegionRowOrder';
import {
    BEASTS, CLOSE_FORMS, CROP_SCENES, HALF_FORMS, HEADING_FORMS, LAND_SCENES, NEIGHBOR_CLOSE, NEIGHBOR_FIGHT, NEIGHBOR_FORMS, NEIGHBOR_OWN, RIVER_ALONG, RIVER_CROSSED,
    ROAD_SKY, SEA_COAST, SEA_OPEN, SEA_SKY, TOWN_FORMS, TOWN_FREE, TOWN_OWN, TRADE_SCENES, TREE_SCENES, TURN_SCENES, WINTER_AWAY,
} from './MeleeScenery';
import {
    ACROSS_ARMY, ACROSS_BARE, ACROSS_CITY, CITY_FORMS, CITY_VOICES, CLOSE_UP, COMPARE_FORMS, DISTANCE_FORMS, FACTION_FORMS, FAR_FIELD, FAR_SEA,
    FAR_STREET, FAR_WALL, FIGHT_HOOKS, FIGHT_REMARKS, GENERAL_FORMS,
    ADVANCES, BOWSHOTS, CLOSING, CLASH, CORPS_GONE, CORPS_LEFT, FLAG_HURT, FLANKS, GATE_HURT, GATE_LOW, GATE_WORK, GUARDS, GUARD_LOW, HEAVY, HUNTS, INSIDE, LAST_MEN, LOSSES,
    LOSSES_EVEN, PUSHES, REGROUPS, REGROUP_BOTH, SHIPS_AFIRE, SHIPS_LOCKED, SHIP_LOST, SHIP_TAKEN, SLAIN, SLAIN_BOTH, TOWERS, TOWER_DOWN, TOWER_NONE, WINGS, clashKind, isShooter, HOOK_ARMY, HOOK_CITY, PASS_FORMS, PASS_VOICES, RECAP_FORMS,
    RIDER_SCENES, RIDER_SEA, SOLO_ASIDES, SOLO_HOOKS, VERSES, VERSES_CITY, speakable, titleLines,
    ENDINGS, FLEET_BROKEN, FLEET_CLEAR, FLEET_SKY, BAND, ENLIST, RESUPPLY, SHIP_RAM, TURN_BACK, TURN_FOE, TURN_HOME, TURN_HUNT, TURN_LEAVE, TURN_LOST, TURN_ORDER, TURN_OURS, TURN_RESUME, TURN_WEAK, UPWIND, GOAL_SHIFT,
    type Clime, type Course, type Form, type Outcome, type Way,
} from './MeleeStorytelling';
import type { Heading, RoadSurvey } from './MeleeSurroundings';
import type { WeatherKind } from '../world/environment/weatherCatalog';

export type Side = 0 | 1;
export type { Ju };
export type GeoKind = 'wonder' | 'city' | 'pass' | 'mountain' | 'river' | 'region' | 'battlefield';

export interface MeleePlace {
    kind: GeoKind;
    name: string;
    /** 城池、关隘、战场才有，用于查 cityLore 与史载交锋 */
    site?: Pick<MeleeCity, 'id' | 'name' | 'lat' | 'lng'>;
    km: number;
}

export interface MeleeCity {
    id: string;
    name: string;
    pass: boolean;
    lat: number;
    lng: number;
    /** 没有势力（归文化）时都是 null */
    factionId: string | null;
    factionName: string | null;
    /** 是不是眼下这家势力的都城 */
    capital: boolean;
    /** 城里能出战的武将，名气大的在前 */
    guards: string[];
    /** 守军人数 */
    troops?: number;
    /** 离镜头里这一路多远、在哪一方（只有左近的据点有） */
    km?: number;
    bearing?: Heading;
}

/** 左近的另一路人马 */
export interface MeleeNeighbor {
    army: MeleeArmy;
    km: number;
    bearing: Heading;
    fighting: boolean;
    /** 两下越走越近 */
    closing: boolean;
}

/** 陆战场上数出来的实况，人数都是兵数 */
export interface FieldReport {
    /** 双方各兵种场上人数 */
    corps: [Partial<Record<LegionRowClass, number>>, Partial<Record<LegionRowClass, number>>];
    /** 此刻谁在打谁，人多的在前 */
    clash: { f: Side; by: LegionRowClass; on: LegionRowClass; men: number }[];
    /** 正绕向对方侧后的骑兵、已绕到阵后打后排的骑兵 */
    flank: [number, number];
    hunt: [number, number];
    /** 重新整队 */
    regroup: ['forming' | 'advance' | null, 'forming' | 'advance' | null];
    /** 交手处在两军出阵地之间的哪里：0 ＝ 攻方脚下，1 ＝ 守方脚下；攻城、没交手是 null */
    front: number | null;
    /** 两军还没碰上时相隔多远（像素） */
    gap: number | null;
    /** 攻方左翼、右翼的人数占那一翼双方总数几成；人太少是 null */
    wings: [number, number] | null;
    /** 主将队还有多少人 */
    guard: [number, number];
    /** 各将所部斩敌多少，多的在前 */
    slain: [{ id: string; men: number }[], { id: string; men: number }[]];
    /** 城门还剩几成、立着的箭塔、箭塔射得到的攻方、正砍门的攻方、已进城的攻方；没有城墙是 null */
    walls: { gate: number; towers: number; underFire: number; atGate: number; inside: number } | null;
}

export interface MeleeArmy {
    id: string;
    factionId: string;
    factionName: string;
    /** 主将在前 */
    generals: string[];
    troops: number;
    /** 地图上走着的这支军团里有没有骑马、赶车的兵；不知道就不填 */
    cavalry?: boolean;
    /** 名将带去打他史实战役的那 2 万人，打完就散，另有大军来会 */
    band?: boolean;
}

/** 陆战、海战共用的战况快照 */
export interface MeleeLive {
    /** 每一场不同，用来认换场 */
    key: string;
    sea: boolean;
    /** 攻守城池；野战、海战是 null */
    city: { id: string; name: string } | null;
    /** 镜头跟着的军团在哪一方 */
    mine: Side;
    /** 列阵还剩几秒，0 ＝ 已经开打 */
    deployLeft: number;
    blooded: boolean;
    over: boolean;
    /** 镜头已推近收场特写，一方只剩三个兵以内（海战没有） */
    closing?: boolean;
    troops: [number, number];
    initial: [number, number];
    names: [string, string];
    factionIds: [string | null, string | null];
    /** 双方当前掌帅的武将 */
    lead: [string | null, string | null];
    /** 双方这一场排好的全部武将，按上场先后 */
    lineup: [string[], string[]];
    /** 双方已有几位武将领兵上场 */
    out: [number, number];
    /** 双方已败阵的武将，按先后 */
    fallen: [string[], string[]];
    /** 没带新兵、接过场上余部的武将（海战没有） */
    risen?: [string[], string[]];
    /** 守方城门、城墙已被打开 */
    gate: boolean;
    casts: [number, number];
    lastSix: [TacticalSixSet | null, TacticalSixSet | null];
    lastSkill: [string, string];
    weather: WeatherKind | null;
    rows: [LegionRowClass[], LegionRowClass[]];
    /** 双方场上的攻城器械 */
    engines: [number, number];
    /** 双方已上阵的观众兵，按上阵先后（海战没有） */
    viewers?: TournamentLive['viewers'];
    /** 陆战才有 */
    report?: FieldReport;
    /** 海战才有。taken ＝ 夺来的船，afire ＝ 着火的船，locked ＝ 接舷的几对，flagHp ＝ 旗舰船身还剩几成 */
    fleet?: {
        phase: 'approach' | 'exchange' | 'melee' | 'rout'; ships: [number, number]; flagDown: [boolean, boolean]; upwind: Side | null;
        sunk?: [number, number]; taken?: [number, number]; afire?: [number, number]; locked?: number; flagHp?: [number, number];
        /** 双方各撞中几回、哪一方阵势已散 */
        rams?: [number, number]; broken?: Side | null;
    };
}

export interface MeleeView {
    /** 暂停中、经典战长段播报念着：先不开口 */
    hush: boolean;
    /** 这一趟奔着哪场史实战役，主将在前、对手在后 */
    classic: { id: string; name: string; generals: string[] } | null;
    /** 正要去投的武将，和他眼下所在的据点（领兵在外就是 null） */
    seek: { generalId: string; city: MeleeCity | null } | null;
    host: MeleeArmy | null;
    goal: { city: MeleeCity | null; army: MeleeArmy | null } | null;
    /** 一座据点眼下归哪一家 */
    ownerOf?: (cityId: string) => string | null;
    /** 只在行军时取，按实距排列。城关、战场能查掌故，奇观、山川、河流与地界按品类播报。 */
    near: MeleePlace[];
    /** 左近的几座据点，近的在前；别的话讲完了才提 */
    around: MeleeCity[];
    /** 本势力的都城 */
    capital: MeleeCity | null;
    /** 只在大地图上赶路时有：当地时令（0春 1夏 2秋 3冬）、水土、是不是在海上、离去处还有多少公里 */
    march?: { season: 0 | 1 | 2 | 3; clime: Clime; sea: boolean; leftKm: number | null } & Partial<RoadSurvey> | null;
    /** 左近的别路人马，近的在前 */
    others?: MeleeNeighbor[];
    fighting: boolean;
    live: MeleeLive | null;
}

/** 引擎原来直接播的那些固定句，在乱斗里改成事件交到这里 */
export type MeleeEvent =
    | { k: 'siege'; own: string; city: string; pass: boolean; ju: Ju; lead: string | null; foe: string | null; guard: string | null }
    | { k: 'field'; own: string; foe: string; ju: Ju; lead: string | null; foeLead: string | null }
    | { k: 'taken'; own: string; foe: string | null; foeId: string | null; city: string; ju: Ju; guard: string | null }
    | { k: 'yield'; own: string; foe: string | null; foeId: string | null; city: string }
    | { k: 'fieldEnd'; win: boolean; own: string; foe: string | null; ju: Ju; foeLead: string | null }
    | { k: 'draw'; own: string; foe: string }
    | { k: 'siegeFail'; own: string; city: string; ju: Ju; guard: string | null }
    | { k: 'join'; own: string; lead: string | null; attack: boolean; city: string }
    | { k: 'resupply'; own: string; lead: string | null; city: string; men: number }
    | { k: 'wait'; lead: string | null; name: string }
    | { k: 'hunger'; own: string; lead: string | null }
    | { k: 'starved'; own: string; lead: string | null }
    | { k: 'restore'; own: string; foe: string | null; lead: string; city: string }
    | { k: 'skill'; lead: string | null; skill: string };

type Talk = Omit<Line, 'from' | 'until' | 'scope' | 'prio'>;
/** 类别、怎么说、固定是哪种讲法（掌故的讲法临时挑，不填） */
type Kind = [string, () => Talk | null, Way?];
type Scope = 'road' | 'fight' | 'post';
type Walk = 'solo' | 'host';
type LiveText = string | (() => string | null);
interface Line {
    text: LiveText;
    tone: Tone;
    prio: number;
    from: number;
    until: number;
    scope: Scope;
    /** 收场档里不在阵上的话（没开打的事、收场诗），照路上的语速慢念 */
    slow?: boolean;
    /** 战略路上说时，是单人还是随军；换了档位就作废，收场的话不填 */
    walk?: Walk;
    /** 念出口才算讲过的事 */
    mark?: string;
    /** 这一句是哪种讲法 */
    way?: Way;
    /** 只对眼下这个去处才成立的话，换了去处就作废 */
    goal?: boolean;
    /** 报的是哪一方武将败阵，念了才算报过 */
    fell?: Side;
    /** 这句是给哪一方新来的观众兵点名 */
    squad?: Side;
    /** 败局已定时报大势的那句，别的战况都给它让路 */
    last?: boolean;
    /** 属于哪一类话，自检统计用 */
    kind?: string;
}

/** 提到一家势力：单字的补一个「军」字，「夏」念出来听不清 */
const fac = (name: string): string => name.length === 1 ? `${name}军` : name;
/** 一家势力的军队 */
const troopsOf = (name: string): string => name.endsWith('军') ? name : `${name}军`;
const other = (f: Side): Side => (1 - f) as Side;
const gapText = (n: number): string => n < 1000 ? cnInt(n) : `约${cnTroops(n)}`;
const LORE_KINDS = new Set(['own', 'foe', 'pair', 'faction', 'foeFaction', 'city', 'capital', 'general']);
/** 一人一骑时说不得的话；船在海上时说不得的话 */
const ARMY_WORDS = /大军|马队|旌旗|旗影|旗角|将士|队中|人马|军行|行军|车马|全军|兵马|挥师/, LAND_WORDS = /马|蹄|车|道旁|步|山麓|脚下/;
/** 军中没有骑兵、战车时说不得的话；连马都没有的地方（欧洲人来以前的美洲）更说不得的话 */
const RIDING = /马队|马蹄|蹄声|马鞍|征马|车马|快马|坐骑/, HORSES = /马队|马蹄|蹄声|马鞍|征马|车马|坐骑|勒马|勒住|勒缰|勒转|铁马|一骑|独骑|马力|匹马|一人一马|马上|马背|上马|下马|挥鞭/;
/** 没有马的军中，探路的、单身投军的换个叫法 */
const ON_FOOT: readonly (readonly [RegExp, string])[] = [[/探马/g, '探子'], [/单人独骑/g, '孤身一人'], [/这一骑/g, '这一人'], [/快马加鞭/g, '脚下加紧']];
/** 一人一骑时，说到队伍的句子都不合用 */
const MANY = /旗|队|前头的|后头的|人人|个个|彼此|鱼贯|里头|相互|招呼|前后|都[吓忍松到看绷仰挤抱叫淋瞧]|众人|谁也|各自|次第|一个[接跟]|挤得|探马|哨探|船家|同伴|同行|随行|船还都在|甲板/;
/** 大队人马行军时，只合一个人的动作不说 */
const LONE = /抖一抖湿衣|紧一紧腰带|长长舒了|卷起裤脚|攥紧|心里倒静|呵一呵手|这双腿/;
/** 眼前的实况，比泛写的景先说 */
const SIGHT_KINDS = new Set(['pace', 'land', 'tree', 'beast', 'field', 'trade', 'river', 'sky', 'town', 'neighbor', 'distance']);
/** 眼前的厮杀：谁在打谁、哪一翼占先、战线、城头、斩获、折损 */
const FIELD_SIGHTS = new Set(['clash', 'wings', 'push', 'walls', 'slain', 'loss']);
const FIGHT_SCENES = new Set(['far', 'close', 'words', 'book', 'remark', 'hook']);
/** 句子自己看得出是哪种讲法 */
const wayOf = (t: string): Way => /探马|哨船|向导|小校|听得|客商/.test(t) ? '借口' : /？/.test(t) ? '设问' : /看官|列位|说来|说话之间/.test(t) ? '插话' : '写景';
const li = (km: number): string => {
    if (km < 50) return `${cnInt(Math.max(1, Math.round(km / 5)) * 10)}里`;
    const n = Math.round(km * 2 / 100) * 100;
    return n >= 1000 ? `${cnInt(Math.floor(n / 1000))}千${n % 1000 ? '余' : ''}里` : `${cnInt(n)}里`;
};

/** 据点 → 哪几家以它为起家地或都城（3）、曾据守（2） */
let seatTable: Map<string, { factionId: string; bond: number }[]> | null = null;
function seatsAt(cityId: string): readonly { factionId: string; bond: number }[] {
    if (!seatTable) {
        seatTable = new Map();
        for (const [factionId, seats] of Object.entries(MELEE_FACTION_SEATS)) {
            for (const [city, bond] of seats) {
                if (bond < 2) continue;
                if (!seatTable.has(city)) seatTable.set(city, []);
                seatTable.get(city)!.push({ factionId, bond });
            }
        }
        for (const list of seatTable.values()) list.sort((a, b) => b.bond - a.bond);
    }
    return seatTable.get(cityId) ?? [];
}

const kmBetween = (aLat: number, aLng: number, bLat: number, bLng: number): number =>
    Math.hypot((aLat - bLat) * 111.3, (aLng - bLng) * 111.3 * Math.cos(aLat * Math.PI / 180));

/** 一座据点能讲的话，接在据点名后面念：手写掌故、附近打过的仗、哪家以它为根基 */
export function cityTales(city: Pick<MeleeCity, 'id' | 'lat' | 'lng'>, factionName: (id: string) => string | null): string[] {
    const lore = cityLoreOf(city.id), out = lore ? [lore] : [];
    let fights = 0;
    for (const c of clashes()) {
        if (c.lat == null || c.lng == null || kmBetween(city.lat, city.lng, c.lat, c.lng) > 25) continue;
        const a = realName(c.a)!, b = realName(c.b)!;
        if (out.some(t => t.includes(a) || t.includes(b))) continue;
        out.push(`昔年${a}与${b}曾在这一带交锋，便是${c.name}`);
        if (++fights === 2) break;
    }
    for (const { factionId, bond } of seatsAt(city.id).slice(0, 2)) {
        const name = factionName(factionId);
        if (!name || out.some(t => t.includes(name))) continue;
        out.push(bond === 3 ? `昔年${fac(name)}曾以此为根本` : `昔年${fac(name)}曾据守此地`);
    }
    return out;
}

/** 一家势力的来历，接在势力名后面念 */
export function factionTales(factionId: string | null): string[] {
    if (!factionId) return [];
    const fact = TOURNAMENT_FACTION_FACTS[factionId];
    return [...TOURNAMENT_FACTION_HISTORY[factionId] ?? [], ...fact ? [fact] : []];
}

/** 同一句天色，隔这么久才再说 */
const COOL_SKY_MS = 15 * 60_000;
/** 一字不差的句子，隔这么久才许再念 */
const SAME_LINE_MS = 3 * 60_000;
/** 写景、评点这些现成句子，隔这么久才再用 */
const COOL_SCENE_MS = 25 * 60_000;
/** 阵上实况一字不差的句子 */
const COOL_LIVE_MS = 10 * 60_000;
const COOL_FORM_MS = 75_000;

const CAPITAL_FORMS: readonly Form<[string, string, string]>[] = [
    ['直叙', (F, n, f) => `${F}如今建都于${n}。那${n}，${f}。`],
    ['直叙', (F, n, f) => `眼下${F}以${n}为根本。须知此城，${f}。`],
    ['直叙', (F, n, f) => `如今${F}坐镇${n}。原来这${n}，${f}。`],
    ['设问', (F, n, f) => `${F}的都城在何处？便在${n}。此城，${f}。`],
    ['插话', (F, n, f) => `${F}定都${n}，这一笔不可不提。那${n}，${f}。`],
    ['两头', (F, n, f) => `前头行军且不表，回头说一说${F}的都城${n}，${f}。`],
];

export class MeleeCommentary {
    private view: MeleeView | null = null;
    private queue: Line[] = [];
    /** 最近这一场的两家，收场的话要用 */
    private lastSides: readonly WarSide[] = [];
    private speaking = false;
    private readonly pace = new SpeechPace();
    private token: Line | null = null;
    private quietSince = 0;
    private holdUntil = 0;
    private gapMs = 3000;
    private nextFill: Line | null = null;
    /** 同一件事几种说法轮着来 */
    private lastPick = new Map<string, number>();
    private picks = 0;
    /** 掌故上次讲的时刻 */
    private toldAt = new Map<string, number>();
    /** 每一整句上次念出口的时刻 */
    private saidAt = new Map<string, number>();
    /** 报过名的史实战役：战役所在、双方主将名，讲到什么时候 */
    private classics = new Map<string, { place: string; names: string[]; ids: string[]; at: number }>();
    /** 上一句闲话是哪一类 */
    private lastKind = '';
    /** 上一句闲话是不是史实掌故（激战时不连讲两段掌故） */
    private lastWasLore = false;
    /** 最近几句的起头两字，跨类别防连续重复同一个话头 */
    private recentHeads: string[] = [];
    /** 最近两句闲话各是哪种讲法，最近的在后；一连讲了几段掌故 */
    private recentWays: Way[] = [];
    private loreRun = 0;
    /** 最近几类话，轮着来；离上一段掌故隔了几句 */
    private recentKinds: string[] = [];
    private sinceLore = 0;
    /** 路上各样实况眼下是什么、换成了什么、几时换的：站稳了才算真变 */
    private road = new Map<string, { val: string; next: string; since: number }>();
    /** 这一程起步时离去处多少公里 */
    private trip: { key: string; km: number } | null = null;
    /** 初交手的地方、主将队最多时的人数、各兵种最多时的人数 */
    private front0: number | null = null;
    private guardMax: [number, number] = [0, 0];
    private corpsMax: [Map<LegionRowClass, number>, Map<LegionRowClass, number>] = [new Map(), new Map()];
    /** 上一仗的成果，接着上路时提一句 */
    private deed: { text: string; at: number } | null = null;
    /** 刚念的一句是哪种讲法，自检用 */
    lastWay: Way | null = null;
    /** 刚念的那句属于哪一类（自检用） */
    lastTag: string | null = null;

    // 路上
    private seekKey = '';
    /** 单骑路上说过要去投的那位，入伍以后清空 */
    private seekWas = '';
    private hostId = '';
    private hostSince = 0;
    private hostSeen: MeleeArmy | null = null;
    /** 随的军团不见了是什么时候的事 */
    private hostGoneAt = 0;
    private goalKey = '';
    /** 上一个去处：奔着哪座城、寻哪支军团（寻敌时，原先要去的城还记着）；说出口的时刻；此后打过仗没有 */
    private goalWas: { city: MeleeCity | null; army: MeleeArmy | null } | null = null;
    private goalAt = 0;
    /** 说去处时那座城归谁；半路换了主人要改口 */
    private goalOwner: string | null = null;
    private fought = false;
    /** 沿途自家据点添的兵，还没念出口的 */
    private aid: { cities: string[]; men: number } = { cities: [], men: 0 };
    private aidAt = -Infinity;
    /** 这一仗从头到尾的兵力，收场时照它说：落后过没有、最后剩多少 */
    private bout: { key: string; mine: Side; initial: [number, number]; troops: [number, number]; behind: [boolean, boolean]; at: number } | null = null;
    /** 在这支军团里打过几仗、胜几仗、夺几城 */
    private tally = { fights: 0, wins: 0, cities: 0 };
    /** 目标城曾是谁的都城（城一破归属就改了，得先记下） */
    private capitalOf = new Map<string, string>();

    // 战场上
    private live: MeleeLive | null = null;
    private liveKey = '';
    private startNoteAt = -Infinity;
    private done = new Set<string>();
    private at = new Map<string, number>();
    private leader: Side | null = null;
    private mourned: [number, number] = [0, 0];
    /** 双方掌过帅、已经让人接掌的武将，见 watchFallen */
    private relieved: [Set<string>, Set<string>] = [new Set(), new Set()];
    /** 双方已点过名的观众兵有几队 */
    private greeted: [number, number] = [0, 0];
    private settled = true;
    private trail: [number, number][] = [];
    private trailAt = 0;
    private climax = false;
    /** 上一句念完的时刻 */
    private heardAt = -Infinity;
    private turns = 0;
    private widest = 0;
    private turnLine: Line | null = null;
    private genEnteredGap = new Map<string, number>();
    private genStreak: [number, number] = [0, 0];
    private castSnap: [{ skill: string; at: number; gap: number } | null, { skill: string; at: number; gap: number } | null] = [null, null];

    constructor(
        private readonly voice: CommentVoice,
        private readonly factionName: (id: string) => string | null,
        private readonly now: () => number = () => Date.now(),
        private readonly rnd: () => number = Math.random,
    ) {}

    // ── 外面调的 ──

    /** 每 0.4 秒一次 */
    update(raw: MeleeView): void {
        const v = this.homeNames(raw);
        this.view = v;
        if (v.classic) {
            const { id, name, generals } = v.classic;
            if (!this.classics.has(id) && !v.live && !v.fighting) this.introClassic(name, generals);
            this.classics.set(id, {
                place: shortBattle(name).replace(/(?:之战|之役|之围|会战|大战|海战|水战|战役|战)$/, ''), ids: generals,
                names: generals.map(g => realName(g)).filter((n): n is string => !!n), at: this.now(),
            });
        }
        if (v.live || v.fighting) this.fought = true;
        if (v.goal?.city?.capital && v.goal.city.factionName) this.capitalOf.set(v.goal.city.name, v.goal.city.factionName);
        this.watchLive(v.live);
        this.watchHost(v);
        if (!v.live && !v.fighting) {
            this.watchSeek(v);
            this.watchGoal(v);
        }
        this.watchRoad(v);
        this.watchRoadQuote(v);
        this.tick();
    }

    /** 离开乱斗：没说的都不说了，正念着的一句让它念完 */
    stop(): void {
        if (!this.view && !this.queue.length) return;
        this.view = null;
        this.queue = [];
        this.nextFill = null;
        this.live = null;
        this.liveKey = this.seekKey = this.seekWas = this.hostId = this.goalKey = '';
        this.hostSeen = null;
        this.done.clear();
        this.at.clear();
        this.trail = [];
        this.climax = false;
        this.turns = 0;
        this.widest = 0;
        this.turnLine = null;
        this.genEnteredGap.clear();
        this.genStreak = [0, 0];
        this.castSnap = [null, null];
        this.recentHeads = [];
        this.recentWays = [];
        this.recentKinds = [];
        this.loreRun = this.sinceLore = 0;
        this.road.clear();
        this.trip = null;
        this.deed = null;
        this.bout = null;
        this.goalWas = null;
        this.aid = { cities: [], men: 0 };
        this.voice.clearPrefetch?.();
    }

    note(e: MeleeEvent): void {
        switch (e.k) {
            case 'siege': case 'field': return this.noteStart(e);
            case 'join': return this.noteJoin(e);
            case 'skill': return this.noteSkill(e);
            case 'resupply': return this.noteResupply(e);
            case 'restore': return this.noteRestore(e);
            case 'wait': case 'hunger': case 'starved': return this.noteRoad(e);
            default: return this.noteEnd(e);
        }
    }

    // ── 排队开口 ──

    private get scope(): Scope { return this.view?.live && !this.view.live.over || this.view?.fighting ? 'fight' : 'road'; }

    private push(text: LiveText | null, tone: Tone, prio: number, ttlSec: number, scope: Scope, extra: Partial<Line> & { delayMs?: number } = {}): void {
        if (!text) return;
        const { delayMs = 0, ...rest } = extra, now = this.now();
        this.nextFill = null;
        const line: Line = { text, tone, prio, scope, from: now + delayMs, until: now + delayMs + ttlSec * 1000, ...rest };
        if (line.scope === 'road' && line.walk === undefined && this.view) line.walk = this.view.host ? 'host' : 'solo';
        this.queue.push(line);
        if (this.speaking || delayMs) this.warm(line);
    }

    private tick(): void {
        const now = this.now(), v = this.view;
        if (!v || v.hush || this.speaking || now < this.holdUntil || !this.voice.ready()) return;
        const scope = this.scope;
        // 换了场面、换了单人／随军，旧话就过时了；收场的话跨着念
        const walk: Walk = v.host ? 'host' : 'solo';
        this.queue = this.queue.filter(l => l.until > now && (l.scope === 'post' || (l.scope === scope && (!l.walk || l.walk === walk))));
        // 败局已定，或镜头已推近最后几个兵：战况都作废，只报一句大势，留白等胜负
        const ending = !!v.live && !v.live.over && (this.lostSide(v.live) !== null || !!v.live.closing);
        if (ending) {
            this.queue = this.queue.filter(l => l.scope === 'post' || l.last);
            if (this.nextFill && !this.nextFill.last) this.nextFill = null;
        }
        // 军情在先。轮到讲地理时才取眼下的位置，绝不把路过的地名排到几句之后。
        // 战术列阵推进时间短，只要开场兵力说完、尚未交锋，给山河奇观留出空档。
        const inMarch = !!v.live && !v.live.over && !v.live.blooded && v.live.deployLeft <= 0;
        if (v.near.length && !ending && now - this.quietSince >= (inMarch ? 400 : 1500)
            && !this.queue.some(l => l.from <= now && l.prio >= (inMarch ? 7.5 : 5))) {
            this.watchNear(v);
        }
        this.queue.sort((a, b) => b.prio - a.prio || a.from - b.from);
        while (this.queue.length) {
            const i = this.queue.findIndex(l => l.from <= now);
            if (i < 0) break;
            // 不急的话先留一口气，听听战场声
            if (this.queue[i].prio <= 6 && now - this.quietSince < 1500) return;
            const [line] = this.queue.splice(i, 1), text = this.textOf(line);
            if (text && this.now() - (this.saidAt.get(text) ?? -Infinity) >= SAME_LINE_MS) return this.utter(line, text);
        }
        if (this.queue.length) return;   // 还有话没到时候
        const wait = this.quietSince + this.gapMs - now;
        if (this.nextFill && (this.nextFill.scope !== scope || this.nextFill.until <= now || (this.nextFill.walk && this.nextFill.walk !== walk))) this.nextFill = null;
        if (wait > 0) {
            if (wait <= 1600 && !this.nextFill) this.warm(this.nextFill = this.filler());
            return;
        }
        const fill = this.nextFill ?? this.filler();
        this.nextFill = null;
        const text = fill && this.textOf(fill);
        if (text && now - (this.saidAt.get(text) ?? -Infinity) >= SAME_LINE_MS) this.utter(fill, text);
        else this.quietSince = now;   // 没有新鲜话，过一阵再看
    }

    private textOf(l: Line): string | null {
        const text = typeof l.text === 'string' ? l.text : l.text();
        if (!text) return null;
        const clean = text.replace(/的的/g, '的');   // 「左近的」接「的黎波里」
        return dressWar(this.ride() === 'none' ? ON_FOOT.reduce((s, [a, b]) => s.replace(a, b), clean) : clean, this.warSides(l));
    }

    /** 这句话说的是哪几家的军队，自己跟着的在前：阵上、刚打完的按那一场，路上按本军与要去打的那家 */
    private warSides(l: Line): readonly WarSide[] {
        const v = this.view, s = v?.live;
        if (s) {
            const of = (f: Side): WarSide => ({ factionId: s.factionIds[f], names: [s.names[f], ...s.lineup[f].map(id => realName(id) ?? '')] });
            this.lastSides = [of(s.mine), of(other(s.mine))];
            return this.lastSides;
        }
        if (l.scope === 'post' && this.lastSides.length) return this.lastSides;
        const g = v?.goal, foe = g?.army ?? (g?.city && v?.host ? this.foeOf(g.city, v.host) : null);
        const near = (id: string | null | undefined, name: string | null | undefined, ids: readonly string[] = []): WarSide => ({ factionId: id ?? null, names: [name ?? '', ...ids.map(x => realName(x) ?? '')] });
        return v?.host ? [near(v.host.factionId, v.host.factionName, v.host.generals), near(foe?.factionId, foe?.factionName, g?.army?.generals ?? g?.city?.guards)] : [];
    }

    /** 某一方出阵、进兵的声势 */
    private cry(s: MeleeLive, f: Side): string { return this.say('cry', customOf(s.factionIds[f]).cries); }

    /** 眼前这一路：horse ＝ 有骑兵、战车，foot ＝ 清一色步卒，none ＝ 当地还没有马 */
    private ride(): 'horse' | 'foot' | 'none' {
        const v = this.view, s = v?.live;
        if (s) {
            // 场上还留着前几批的兵，不光看新上阵的
            const arms = [...s.rows.flat(), ...(s.report?.corps ?? []).flatMap(c => Object.keys(c))];
            if (arms.some(r => r === '骑兵' || r === '弓骑' || r === '战车')) return 'horse';
            return s.lead.every(id => !!id && isHorseless(id)) ? 'none' : 'foot';
        }
        const h = v?.host, id = h ? h.generals[0] : v?.seek?.generalId;
        return id && isHorseless(id) ? 'none' : h?.cavalry === false ? 'foot' : 'horse';
    }

    /** 没有马却说到马的句子 */
    private horsy(text: string): boolean {
        const ride = this.ride();
        return ride !== 'horse' && (ride === 'none' ? HORSES : RIDING).test(text);
    }

    /** 阵上、刚分胜负的话快念，路上、收场诗、没开打的事慢念 */
    private toneOf(l: Line): Tone { return sceneTone(l.tone, l.scope !== 'road' && !l.slow); }

    private warm(l: Line | null): void {
        const text = l && this.textOf(l);
        if (text) this.voice.prefetch(text, this.toneOf(l));
    }

    private utter(l: Line, text: string): void {
        this.token = l;
        this.speaking = true;
        this.saidAt.delete(text);   // 重放到末尾，超量时先丢最旧的
        if (this.saidAt.size > 200) this.saidAt.delete(this.saidAt.keys().next().value!);
        this.saidAt.set(text, this.now());
        this.recentHeads.push(text.slice(0, 2));
        if (this.recentHeads.length > 6) this.recentHeads.shift();
        if (l.mark) this.toldAt.set(l.mark, this.now());
        this.lastWay = l.way ?? null;
        this.lastTag = l.kind ?? null;
        if (l.kind && FIELD_SIGHTS.has(l.kind)) this.at.set('sightSaid', this.now());
        if (l.kind === 'clash') this.at.set('clashSaid', this.now());
        if (l.kind === 'aid') { this.aid = { cities: [], men: 0 }; this.aidAt = this.now(); }
        if (l.way) this.recentWays = [...this.recentWays.slice(-1), l.way];
        if (l.fell !== undefined && this.live) this.mourned[l.fell] = this.live.fallen[l.fell].length;
        if (l.squad !== undefined && this.live?.viewers) this.greeted[l.squad] = this.live.viewers[l.squad].length;
        this.voice.speak(text, this.pace.take(this.toneOf(l)), () => {
            if (l !== this.token) return;
            this.speaking = false;
            this.quietSince = this.heardAt = this.now();
            this.holdUntil = this.now() + 300;
            // 决战最紧，普通交战次之，路上松些
            this.gapMs = this.scope === 'fight'
                ? this.climax ? 1500 + this.rnd() * 1000 : 2800 + this.rnd() * 2400
                : 5000 + this.rnd() * 4000;
        });
    }

    private say<T>(key: string, texts: readonly T[]): T {
        return texts[this.choose(key, texts)];
    }

    /** 交给 BattleLines 挑词 */
    private readonly pick: PickLine = (key, texts) => this.say(key, texts);

    /** 合时宜的先挑，再挑近来没用过的讲法，再避开刚用过的话头，最后挑最久没说的 */
    private choose(key: string, texts: readonly unknown[], ways?: readonly Way[], ids?: readonly number[]): number {
        const v = this.view, solo = !!v && !v.host && !v.live && !v.fighting, sea = !!v?.march?.sea && !v.live;
        const wayAt = (i: number): Way | null => ways?.[i] ?? (solo && typeof texts[i] === 'string' ? wayOf(texts[i] as string) : null);
        const rank = (i: number): number[] => {
            const s = typeof texts[i] === 'string' ? texts[i] as string : '';
            const way = wayAt(i);
            return [
                Number(solo && ARMY_WORDS.test(s)) + Number(sea && LAND_WORDS.test(s)) + Number(this.horsy(s)),
                way ? this.recentWays.lastIndexOf(way) + 1 : 0,
                Number(!!s && this.recentHeads.includes(s.slice(0, 2))),
                this.lastPick.get(key + (ids?.[i] ?? i)) ?? 0,
            ];
        };
        const all = texts.map((_, i) => i);
        // 单人行军只按孤身一路说，随军的队列、旗号、探马口吻不选；没有那种坐骑，马队马蹄也不选。实在没有可用的一句，才退回旧排序。
        const fitting = all.filter(i => (!solo || (!ARMY_WORDS.test(String(texts[i])) && !MANY.test(String(texts[i])))) && !this.horsy(String(texts[i])));
        const pool = fitting.length ? fitting : all;
        const at = Math.floor(this.rnd() * pool.length);
        const start = pool[at];
        let pick = start, best = rank(start);
        for (let k = 1; k < pool.length; k++) {
            const i = pool[(at + k) % pool.length], r = rank(i), d = r.findIndex((x, j) => x !== best[j]);
            if (d >= 0 && r[d] < best[d]) { pick = i; best = r; }
        }
        this.lastPick.set(key + (ids?.[pick] ?? pick), ++this.picks);
        return pick;
    }

    /** 同一件事换着讲法说 */
    private tell<A extends unknown[]>(key: string, forms: readonly Form<A>[], ...args: A): { text: string; way: Way } {
        const texts = forms.map(([, f]) => f(...args)), i = this.choose(key, texts, forms.map(([w]) => w));
        return { text: texts[i], way: forms[i][0] };
    }

    /** 现成的句子，用过的隔一阵才再用；都用过就不说。＃ 填人名、军名，◎ 填地名，换个名字念也算用过 */
    private spare(key: string, texts: readonly string[], way: Way | null, tone: Tone = TONE.story, name = '', place = ''): Talk | null {
        const ids = texts.map((_, i) => i).filter(i => !this.horsy(texts[i]) && this.now() - (this.toldAt.get(`${key}|${texts[i]}`) ?? -Infinity) >= COOL_SCENE_MS);
        if (!ids.length) return null;
        const left = ids.map(i => texts[i]), raw = left[this.choose(key, left, undefined, ids)];
        return { text: raw.replace(/＃/g, name).replace(/◎/g, place), way: way ?? wayOf(raw), tone, mark: `${key}|${raw}` };
    }

    /** 同上，句子由双方名字拼成：先按第几句认，再填名字 */
    private spareOf<A extends unknown[]>(key: string, forms: readonly ((...args: A) => string)[], way: Way, tone: Tone, ...args: A): Talk | null {
        const left = forms.map((_, i) => i).filter(i => this.now() - (this.toldAt.get(`${key}|${i}`) ?? -Infinity) >= COOL_SCENE_MS);
        if (!left.length) return null;
        const texts = left.map(i => forms[i](...args)), k = this.choose(key, texts, undefined, left);
        return { text: texts[k], way, tone, mark: `${key}|${left[k]}` };
    }

    /** 阵上实况：换了兵种、人数就是新事，十分钟里一字不差的不再说；同一个句式换了名字，也要隔一阵才再用 */
    private liveOf<A extends unknown[]>(key: string, forms: readonly ((...args: A) => string)[], tone: Tone, ...args: A): Talk | null {
        const texts = forms.map(f => f(...args)), now = this.now();
        const ids = texts.map((_, i) => i).filter(i => now - (this.saidAt.get(texts[i]) ?? -Infinity) >= COOL_LIVE_MS && now - (this.at.get(`form${key}${i}`) ?? -Infinity) >= COOL_FORM_MS);
        if (!ids.length) return null;
        const i = ids[this.choose(key, ids.map(k => texts[k]), undefined, ids)];
        this.at.set(`form${key}${i}`, now);
        return { text: texts[i], tone };
    }

    private once(key: string): boolean {
        if (this.done.has(key)) return false;
        this.done.add(key);
        return true;
    }

    private cooled(key: string, ms: number): boolean {
        return this.now() - (this.at.get(key) ?? -Infinity) >= ms;
    }

    /** 挑一条近来没讲过的掌故 */
    private fresh(facts: readonly string[], ms = COOL_FACT_MS): string | null {
        return facts.find(t => this.now() - (this.toldAt.get(t) ?? -Infinity) >= ms && !this.toldByClassic(t)) ?? null;
    }

    /** 眼下正要打、或刚打过的那场史实战役，不再当旧事讲：提到战役所在，或两位主将都在里面 */
    private toldByClassic(fact: string): boolean {
        for (const c of this.classics.values()) {
            if (this.now() - c.at >= COOL_FACT_MS) continue;
            if (c.place.length > 1 && fact.includes(c.place)) return true;
            if ([c.names, c.ids].some(pair => pair.length > 1 && pair.every(n => fact.includes(n)))) return true;
        }
        return false;
    }

    // ── 掌故 ──

    private aboutGeneral(id: string | null | undefined): Talk | null {
        const name = id && realName(id), fact = name && this.fresh(generalFacts(id));
        return fact ? { ...this.tell('general', GENERAL_FORMS, name, fact), tone: TONE.record, mark: fact } : null;
    }

    private aboutFaction(id: string | null | undefined, name: string | null | undefined): Talk | null {
        const fact = name && this.fresh(factionTales(id ?? null));
        if (!fact || !name) return null;
        return { ...this.tell('faction', FACTION_FORMS, fac(name), fact), tone: TONE.story, mark: fact };
    }

    private aboutCity(c: Pick<MeleeCity, 'id' | 'name' | 'lat' | 'lng'> | null | undefined, passing = false): Talk | null {
        // 势力与据点同名时，「某地，昔年某地曾以此为根本」是废话
        const fact = c && this.fresh(cityTales(c, this.factionName).filter(t => !(t.includes(c.name) && /(?:以此为根本|据守此地)$/.test(t))));
        if (!fact) return null;
        const [forms, voices] = passing ? [PASS_FORMS, PASS_VOICES] : [CITY_FORMS, CITY_VOICES];
        return { ...this.tell(passing ? 'pass' : 'city', speakable(fact) ? [...forms, ...voices] : forms, c.name, fact), tone: TONE.story, mark: fact };
    }

    /** 两边的人历史上真交过手；没有就看两家的人打过没有；再没有就说两人生不同时 */
    private aboutPair(mine: readonly string[], foes: readonly string[], own: string, foe: string, factionIds: readonly [string | null, string | null]): Talk | null {
        if (this.view?.classic) return null;   // 打的就是史书上那一仗，免得把后来的仗说成旧怨
        const ia = new Set(mine), ib = new Set(foes);
        for (const c of clashes()) {
            const [a, b] = ia.has(c.a) && ib.has(c.b) ? [c.a, c.b] : ia.has(c.b) && ib.has(c.a) ? [c.b, c.a] : [null, null];
            if (!a || !b || !this.fresh([`${c.name}${a}${b}`])) continue;
            const na = realName(a)!, nb = realName(b)!;
            return { text: this.say('met', [
                `昔年${c.name}，${na}便与${nb}交过手，今番又要相见！`,
                `真是冤家路窄！${na}与${nb}，昔年曾在${c.name}里杀过一场！`,
                `旧事重提，昔年${c.name}，对阵的正是${na}与${nb}！`,
                `列位可还记得${c.name}？当年对阵的，便是${na}与${nb}，不想今日又碰了头！`,
                `${na}与${nb}，可不是头一回照面。昔年${c.name}，两人早已见过真章！`,
            ]), tone: TONE.open, mark: `${c.name}${a}${b}` };
        }
        const [fa, fb] = factionIds;
        if (fa && fb && fa !== fb) for (const c of clashes()) {
            const x = getFactionIdOfGeneral(c.a), y = getFactionIdOfGeneral(c.b);
            const [a, b] = x === fa && y === fb ? [c.a, c.b] : x === fb && y === fa ? [c.b, c.a] : [null, null];
            if (!a || !b || !this.fresh([`${c.name}${a}${b}`])) continue;
            return { text: this.say('feud', [
                `${fac(own)}与${fac(foe)}原是旧相识，昔年${c.name}，${realName(a)}曾与${realName(b)}对阵。`,
                `说来这两家早有旧怨，昔年${c.name}，便是${fac(own)}的${realName(a)}对上${fac(foe)}的${realName(b)}。`,
                `${fac(own)}与${fac(foe)}，这笔旧账从何算起？单说${c.name}，便有${realName(a)}与${realName(b)}那一场。`,
                `翻一翻旧账，${c.name}里，${fac(own)}出的是${realName(a)}，${fac(foe)}出的是${realName(b)}。`,
            ]), tone: TONE.story, mark: `${c.name}${a}${b}` };
        }
        for (const a of mine.slice(0, 2)) for (const b of foes.slice(0, 2)) {
            const na = realName(a), nb = realName(b), gap = na && nb ? lifeGap({ id: a, name: na }, { id: b, name: nb }) : null;
            if (!gap || gap.years < 30 || !this.fresh([`gap${a}${b}`])) continue;
            return { text: this.say('gap', [
                `史书上，${gap.early}去世${cnInt(gap.years)}年之后，${gap.late}方才出世，偏偏今日在此相逢。`,
                `论起年代，${gap.early}比${gap.late}早了${cnInt(gap.years)}年有余，本来无缘一见，如今却要刀兵相向。`,
                `${gap.early}身后${cnInt(gap.years)}年，世上才有${gap.late}这个人。书里碰不着的两个，偏在这里碰着了。`,
                `若照史书排下来，${gap.early}与${gap.late}中间隔着${cnInt(gap.years)}年光阴。今日这一面，见得着实离奇。`,
            ]), tone: TONE.story, mark: `gap${a}${b}` };
        }
        return null;
    }

    private queueTale(tale: Talk | null, prio: number, ttlSec: number, scope: Scope, delayMs = 0): boolean {
        if (!tale) return false;
        this.push(tale.text, tale.tone, prio, ttlSec, scope, { mark: tale.mark, way: tale.way, delayMs });
        return true;
    }

    // ── 寻将 ──

    /** 这一趟奔着史实战役去：报一次战役名和两边主将 */
    private introClassic(name: string, generals: readonly string[]): void {
        const n = shortBattle(name), x = realName(generals[0] ?? ''), y = realName(generals[1] ?? '');
        this.push(x && y ? this.say('classic', [
            `此去非同小可，正是史册有名的${n}。${x}要会的，乃是${y}！`,
            `史册有名的${n}，眼看就要开场。一边是${x}，一边是${y}！`,
            `列位听真，${x}这一仗，便是${n}，对阵的正是${y}！`,
        ]) : `史册有名的${n}，眼看就要开场！`, TONE.tease, 5.5, 60, 'road');
    }

    private watchSeek(v: MeleeView): void {
        const s = v.host ? null : v.seek, key = s ? `${s.generalId}|${s.city?.id ?? 'afield'}` : '';
        if (key === this.seekKey) return;
        this.seekKey = key;
        if (!s) return;
        const g = realName(s.generalId), fid = getFactionIdOfGeneral(s.generalId), f = fid && this.factionName(fid);
        if (!g || !f) return;
        const F = fac(f), c = s.city?.name;
        // 半路换了人：先交代原来那位没投成，旧的起行说明作废
        const old = this.seekWas && this.seekWas !== s.generalId ? realName(this.seekWas) : null;
        this.seekWas = s.generalId;
        this.queue = this.queue.filter(l => l.kind !== '起行说明');
        if (old && old !== g) {
            const where = c ? `往${c}去寻${F}的${g}` : `去追${F}的${g}`;
            this.push(this.say('seekTurn', [
                `原说要投${old}，不想中途有变，未能成行。如今改了主意，${where}。`,
                `${old}那里去不成了，只得另作打算，${where}。`,
                `本是奔着${old}去的，怎奈缘分未到。拨转马头，${where}。`,
            ]), TONE.open, 6.5, 30, 'road', { kind: '起行说明' });
            return;
        }
        const guest = s.city?.factionName && s.city.factionId !== fid ? fac(s.city.factionName) : null;
        const text = c ? guest ? this.say('seekGuest', [
            `单人独骑，取道往${c}去。${g}原是${F}旧将，如今在${guest}帐下听用。`,
            `闻得${F}旧将${g}，如今替${guest}守着${c}，且去寻他。`,
        ]) : this.say('seekCity', [
            `单人独骑，取道往${c}去，要投的是${F}的${g}。`,
            `且说${F}有一员将，名唤${g}，此刻正在${c}，且去投他帐下。`,
            `闻得${g}驻在${c}，正是${F}帐下人物，便星夜前往。`,
            `此去${c}，要寻的是${F}的${g}。且看此番际遇如何。`,
            `打点行装，直奔${c}。${F}的${g}，便在城中。`,
        ]) : this.say('seekArmy', [
            `${F}的${g}已领兵在外，且快马加鞭，追上前去。`,
            `打听得${g}正统兵在途，便一路寻${F}大军而去。`,
            `${g}不在城中，已率${F}兵马出征，只得随后赶来。`,
        ]);
        this.push(text, TONE.open, 6, 30, 'road', { kind: '起行说明' });
    }

    // ── 随军 ──

    private watchHost(v: MeleeView): void {
        const h = v.host;
        if (h) {
            const was = this.hostGoneAt || this.hostId ? this.hostSeen : null;
            this.hostGoneAt = 0;
            if (h.id !== this.hostId) {
                if (was?.band && !h.band && was.factionId === h.factionId && was.generals[0] === h.generals[0]) this.enlist(h);
                else this.joinHost(h);
            }
            this.hostSeen = h;
            return;
        }
        if (!this.hostId || !this.hostSeen || v.live) return;
        // 史实战役打完，主将马上另点大军来会：等几秒，真散了再说
        this.hostGoneAt ||= this.now();
        if (this.now() - this.hostGoneAt < 4000) return;
        this.hostGoneAt = 0;
        const old = this.hostSeen, t = this.tally;
        this.hostId = '';
        this.hostSeen = null;
        this.goalKey = '';
        if (!t.fights) return;
        const lead = realName(old.generals[0] ?? ''), who = lead ? `${lead}这支人马` : `${troopsOf(old.factionName)}这一路`;
        const feats = `前后${cnInt(t.fights)}仗，${t.wins ? `胜了${cnInt(t.wins)}仗` : '不曾得胜'}${t.cities ? `，夺下${cnInt(t.cities)}城` : ''}`;
        this.push(t.wins || t.cities ? this.say('farewell', [
            `${who}，自相随以来，${feats}。沙场一别，且待来日。`,
            `算起来，${who}${feats}，也不枉走这一遭。`,
            `${who}到此散了。${feats}，功过自有后人评说。`,
        ]) : this.say('farewellBare', [
            `${who}到此散了。时运不济，徒唤奈何。`,
            `${who}就此散去，未得一胜，令人叹惜。`,
        ]), TONE.record, 5, 40, 'post', { slow: true });
    }

    /** 史实战役打完，正式入伙，主将点起大军：还是这一路人，战绩接着算 */
    private enlist(h: MeleeArmy): void {
        this.hostId = h.id;
        this.goalKey = '';
        const x = realName(h.generals[0] ?? '');
        if (x) this.push(this.say('enlist', ENLIST)(x, fac(h.factionName), cnTroops(h.troops), this.staffOf(h)), TONE.enter, 9, 30, 'post', { slow: true });
    }

    /** 「，副将甲、乙等四员」；没有副将就空着 */
    private staffOf(h: MeleeArmy): string {
        const staff = h.generals.slice(1).map(id => realName(id)).filter((n): n is string => !!n);
        return staff.length ? staff.length > 2 ? `，副将${staff[0]}、${staff[1]}等${cnInt(staff.length)}员` : `，副将${staff.join('、')}` : '';
    }

    private joinHost(h: MeleeArmy): void {
        this.hostId = h.id;
        this.hostSince = this.now();
        this.goalKey = '';
        this.seekKey = '';
        this.seekWas = '';
        this.tally = { fights: 0, wins: 0, cities: 0 };
        this.wonCity = '';
        const lead = realName(h.generals[0] ?? ''), F = fac(h.factionName), men = cnTroops(h.troops);
        const with_ = this.staffOf(h);
        this.push(lead && h.band ? this.say('band', BAND)(lead, F, men) : lead ? this.say('join', [
            `投到${lead}帐下，自此随军征战。${F}这一路人马，共计${men}人${with_}。`,
            `${lead}欣然收留，便在军中效力。点一点人马，共${men}人${with_}。`,
            `自此便随${F}的${lead}同进同退。全军${men}人${with_}。`,
            `${lead}升帐点兵，${F}此番出动${men}人${with_}。`,
            `却说${lead}正要起兵，见有人来投，便留在帐下。全军${men}人${with_}。`,
        ]) : this.say('joinPlain', [
            `就此投入${troopsOf(h.factionName)}中，全军共计${men}人。`,
            `${F}这一路人马，共计${men}人，自此同行。`,
        ]), TONE.open, 6, 30, 'road');
    }

    private hostName(h: MeleeArmy): string {
        const lead = realName(h.generals[0] ?? '');
        return this.say('hostName', lead ? [`${lead}大军`, `${lead}所部`, `${troopsOf(h.factionName)}`] : [troopsOf(h.factionName)]);
    }

    private watchGoal(v: MeleeView): void {
        const h = v.host, c = v.goal?.city, a = v.goal?.army;
        const key = h && a ? `a${a.id}` : h && c ? `c${c.id}` : '';
        if (h && c && key === this.goalKey && c.factionId !== this.goalOwner) this.ownerShift(h, c);
        if (key === this.goalKey || !key || !h) return;
        const was = this.goalKey && !this.fought ? this.goalWas : null;
        // 走着走着又换了主意：旧去处的话都作废；才说过去处，等它定下来再报，免得来回改口
        if (was && this.now() - this.goalAt < 12_000) {
            this.queue = this.queue.filter(l => !l.goal);
            return;
        }
        this.goalKey = key;
        this.goalAt = this.now();
        this.goalWas = { city: c ?? (was?.city ?? null), army: a ?? null };
        this.goalOwner = c?.factionId ?? null;
        this.fought = false;
        const turn = was && this.aboutTurn(h, was, c, a, v);
        // 才打完一仗又上路，先接上前文
        const deed = this.deed;
        this.deed = null;
        if (deed && this.now() - deed.at < 90_000 && this.rnd() < 0.6) {
            const got = this.tell('recap', RECAP_FORMS, this.hostName(h), deed.text);
            this.push(got.text, TONE.open, 6.3, 25, 'road', { way: got.way });
        }
        const rest = this.queue.filter(l => !l.goal);
        this.queue = [];
        this.speakGoal(h, c, a, turn);
        this.queue = [...rest, ...this.queue.map(l => ({ ...l, goal: true }))];
    }

    /** 还在路上，要取的城先换了主人：旧主的话都作废，改口说眼下归谁 */
    private ownerShift(h: MeleeArmy, c: MeleeCity): void {
        this.goalOwner = c.factionId;
        if (this.goalWas) this.goalWas.city = c;
        this.queue = this.queue.filter(l => !l.goal);
        this.nextFill = null;
        if (this.fought || !c.factionName || c.factionId === h.factionId) return;
        const text = this.say('goalShift', GOAL_SHIFT)(this.hostName(h), c.name, fac(c.factionName));
        this.push(text, TONE.plain, 6.4, 25, 'road', { goal: true });
    }

    /** 守将自己的势力，和据点眼下归谁无关；查不到、或正与来攻的是一家，返回 null */
    private homeOf(id: string | null | undefined, rival: string | null): { factionId: string; factionName: string } | null {
        const factionId = id && realName(id) ? getFactionIdOfGeneral(id) : null, factionName = factionId && factionId !== rival ? this.factionName(factionId) : null;
        return factionId && factionName ? { factionId, factionName } : null;
    }

    /**
     * 🔴 [2027-01-01 主人「采用武将原有的势力，虽然说据点已经被占领了，但是播报听着不是原势力会很别扭」「我说的就是乱斗模式要改」]
     * 攻城战守方一律念头一位守将自己的势力，整场不换。史实战役的势力是那一场定好的，不动。
     */
    private homeNames(v: MeleeView): MeleeView {
        const s = v.live, home = s?.city && !v.classic ? this.homeOf(s.lineup[1].find(id => realName(id)) ?? s.lead[1], s.factionIds[0]) : null;
        return s && home ? { ...v, live: { ...s, names: [s.names[0], home.factionName], factionIds: [s.factionIds[0], home.factionId] } } : v;
    }

    /** 要去打的城由谁家的武将守着；没有守将就是城主家 */
    private foeOf(c: MeleeCity, h: MeleeArmy): { factionId: string | null; factionName: string | null } {
        return (this.view?.classic ? null : this.homeOf(c.guards.find(id => realName(id)), h.factionId)) ?? c;
    }

    /** 这支军团最近打下的城 */
    private wonCity = '';

    /** 仗没打，半路上却换了去处：说清是改道，能看出缘故的说缘故 */
    private aboutTurn(h: MeleeArmy, was: { city: MeleeCity | null; army: MeleeArmy | null }, c: MeleeCity | null | undefined, a: MeleeArmy | null | undefined, v: MeleeView): string | null {
        const H = this.hostName(h), who = (x: MeleeArmy): string => { const g = realName(x.generals[0] ?? ''); return g ? `${fac(x.factionName)}的${g}` : `${fac(x.factionName)}兵马`; };
        if (a) {
            if (was.army) return this.say('turnFoe', TURN_FOE)(H, who(was.army), who(a));
            return was.city && was.city.factionId !== h.factionId ? this.say('turnHunt', TURN_HUNT)(H, who(a), was.city.name) : null;
        }
        if (!c) return null;
        if (c.factionId === h.factionId) return h.troops < 5000 ? this.say('turnWeak', TURN_WEAK)(H, cnTroops(h.troops), c.name) : this.say('turnHome', TURN_HOME)(H, c.name);
        const C = c.factionName ? `${fac(c.factionName)}的${c.name}` : c.name, old = was.city;
        if (c.name === this.wonCity && c.factionName && old?.id !== c.id) return this.say('turnBack', TURN_BACK)(H, c.name, fac(c.factionName));
        if (was.army) return old?.id === c.id ? this.say('turnResume', TURN_RESUME)(H, who(was.army), c.name) : this.say('turnLeave', TURN_LEAVE)(H, who(was.army), C);
        if (!old || old.factionId === h.factionId) return null;
        const now = v.ownerOf?.(old.id) ?? null, taker = now && now !== old.factionId ? this.factionName(now) : null;
        if (now === h.factionId) return this.say('turnOurs', TURN_OURS)(H, old.name, C);
        return taker ? this.say('turnLost', TURN_LOST)(H, old.name, fac(taker), C) : this.say('turnOrder', TURN_ORDER)(H, old.name, C);
    }

    private speakGoal(h: MeleeArmy, c: MeleeCity | null | undefined, a: MeleeArmy | null | undefined, turn: string | null = null): void {
        const H = this.hostName(h);
        if (a) {
            const x = realName(a.generals[0] ?? ''), F = fac(a.factionName);
            this.push(turn ?? (x ? this.say('goalArmy', [
                `探马来报，前方有${F}兵马，领兵的正是${x}。${H}迎将上去。`,
                `${F}的${x}就在前头，${H}直寻他去。`,
                `此番要会的，是${F}的${x}。${H}已然起行。`,
                `探马回报，路上另有一彪人马，打的是${F}旗号，领兵的乃是${x}。${H}便迎了上去。`,
            ]) : `探马来报，前方有${F}兵马，${H}迎将上去。`), TONE.plain, 6, 25, 'road');
            if (!this.queueTale(this.aboutPair(h.generals, a.generals, h.factionName, a.factionName, [h.factionId, a.factionId]), 4, 60, 'road', 1200)) {
                this.queueTale(this.aboutGeneral(a.generals[0]), 3, 90, 'road', 1500);
            }
            return;
        }
        if (!c) return;
        const C = c.name;
        if (c.factionId === h.factionId) {
            this.push(turn ?? this.say('goalHome', [
                `${H}收拾行装，往自家${C}而去。`,
                `军令传下，${H}转道${C}。那是自家城池。`,
            ]), TONE.plain, 5, 20, 'road');
            this.queueTale(this.aboutCity(c), 3, 90, 'road', 1500);
            return;
        }
        if (!c.factionName) {
            this.push(turn ?? this.say('goalFree', [
                `${H}拔营起行，直指${C}。此城眼下无主，先到者得。`,
                `${C}眼下无主，${H}正要去拿下。`,
            ]), TONE.plain, 6, 25, 'road');
            this.queueTale(this.aboutCity(c), 4, 90, 'road', 1200);
            return;
        }
        const F = fac(c.factionName), guard = c.guards.find(id => realName(id)), x = guard ? realName(guard)! : null;
        const foe = this.foeOf(c, h), home = foe.factionId !== c.factionId && foe.factionName ? fac(foe.factionName) : null;
        const text = turn ?? (!x ? this.say('goalCity', [
            `${H}拔营起行，直指${C}。此城今在${F}手中。`,
            `军令一下，${H}便往${C}杀去。${C}今归${F}所有。`,
            `${H}往何处去？军令已下，去攻打${F}的${C}。`,
            `这一回要攻打的，是${F}的${C}。${H}已然上路。`,
        ]) : home ? this.say('goalHomeGuard', [
            `${H}直指${C}。守城的正是${home}的${x}。`,
            `这一回要攻打的是${C}，把守在那里的，乃是${home}的${x}。`,
            `军令一下，${H}便往${C}杀去。${home}的${x}，正在城中相候。`,
        ]) : this.say('goalGuard', [
            `${H}拔营起行，直指${C}。此城今归${F}，守将乃是${x}。`,
            `这一回要攻打的是${C}，眼下正由${F}的${x}把守。`,
            `探马来报，${F}据着${C}，城中守将正是${x}。${H}便往此处进发。`,
            `${H}往何处去？军令已下，去攻打${F}的${C}。那里守着的，正是${x}。`,
            `中军帐里议了半晌，单攻${C}。${F}在那里留了${x}把守。${H}当下起行。`,
            `军令一下，${H}便往${C}杀去。${F}的${x}，正在城中相候。`,
        ]));
        this.push(text, TONE.plain, 6, 25, 'road');
        if (c.capital) this.push(this.say('goalCapital', [
            `${C}正是${F}的都城，这一去，便是直捣腹心。`,
            `要知道，${C}乃${F}都城所在，此城若破，${F}根基便要动摇。`,
        ]), TONE.tease, 5, 45, 'road', { delayMs: 800 });
        if (!this.queueTale(guard ? this.aboutPair(h.generals, c.guards, h.factionName, foe.factionName ?? c.factionName, [h.factionId, foe.factionId]) : null, 4, 90, 'road', 1200)) {
            this.queueTale(this.aboutCity(c) ?? this.aboutFaction(c.factionId, c.factionName), 4, 90, 'road', 1200);
        }
    }

    private placeLine(p: MeleePlace, tactical: boolean): string {
        const n = p.name;
        switch (p.kind) {
            case 'wonder': return this.say(tactical ? 'geoWonderF' : 'geoWonderR', tactical ? [
                `举目远望，${n}巍然矗立，两军偏在这名胜旁摆开阵势。`,
                `旌旗掩映之下，远处隐约可见${n}，今日却要化作金戈铁马之地。`,
                `抬头一望，${n}气象万千，谁料战火竟燃到了近前。`,
                `阵外云影低垂，${n}赫然在目，千秋名迹旁又要见一番厮杀。`,
                `战鼓声惊动四野，一旁便是名闻遐迩的${n}。`,
                `放眼望去，${n}高耸天际，两路人马正于其下对垒。`,
            ] : [
                `行军途中，远远望见${n}，气象果然不凡。`,
                `马蹄声碎，道旁隐隐现出名闻遐迩的${n}。`,
                `大军绕过${n}一带，旌旗映着古迹，煞是壮观。`,
                `抬眼远眺，但见${n}巍然屹立，阅尽多少兴亡。`,
                `风尘仆仆间，已过${n}地界，令人不禁驻目。`,
                `前头云气开处，赫然便是${n}。`,
                `远处那是什么？走近了看，原来便是${n}。`,
                `同行的惊叹出声，抬头看时，不觉已到${n}。`,
            ]);
            case 'mountain': return this.say(tactical ? 'geoMtnF' : 'geoMtnR', tactical ? [
                `抬头望去，${n}巍峨在目，两军正在山麓一带列阵。`,
                `此地紧枕${n}，峰峦叠翠，此刻却杀气腾腾。`,
                `远处山影苍茫，正是${n}所在，战鼓已在谷口回荡。`,
                `群峰如黛，${n}横亘天际，山下旌旗已连成一片。`,
                `云雾缭绕处，乃是${n}绝壁，两阵兵马正步步逼近。`,
                `仰望${n}险峰，松涛未歇，山脚下已是刀枪林立。`,
            ] : [
                `大军行至${n}一带，远处峰峦叠起，气象雄奇。`,
                `一路穿林越岭，抬头便是巍峨的${n}。`,
                `马队沿着${n}山麓蜿蜒而行，旌旗在山风里猎猎作响。`,
                `望见天边苍翠如屏，正是名山${n}所在。`,
                `征尘滚滚，大军已入${n}地界，山势渐见峻峭。`,
                `云开雾散，隐约露出${n}雄姿，将士们晓行夜宿不敢停歇。`,
                `前头那座大山唤作什么？正是${n}。`,
                `向导遥遥一指，道是那边云里露出来的，便是${n}。`,
            ]);
            case 'river': return this.say(tactical ? 'geoRivF' : 'geoRivR', tactical ? [
                `战场紧傍${n}，滔滔水声与战鼓相和。`,
                `且看${n}波澜壮阔，岸边已是旌旗如林。`,
                `长风掠过${n}水面，两军在河畔缓缓压上。`,
                `但听水声隐隐，${n}横流阵侧，两岸杀气渐浓。`,
                `烟波浩荡处，正是${n}，今日河滩之上又要兵戎相见。`,
                `临水列阵，身畔便是${n}，河风卷起漫天战旗。`,
            ] : [
                `大军沿${n}而行，两岸水光潋滟。`,
                `前方水声潺潺，原来已到${n}之畔。`,
                `征马饮水处，正是滔滔${n}，旗影倒映在波心。`,
                `顺着${n}河道一路向前，水色天光尽收眼底。`,
                `长河如带，大军此刻正行在${n}岸边。`,
                `微风拂过${n}水面，两岸人马络绎不绝。`,
                `寻个摆渡的一问，原来眼前这条水，便是${n}。`,
                `水声越来越近，拨开草木一看，${n}已横在面前。`,
            ]);
            case 'pass': return this.say(tactical ? 'geoPassF' : 'geoPassR', tactical ? [
                `此地紧邻${n}，关山险阻，历来是兵家必争之地。`,
                `两军列阵于${n}一带，山势险峻，真有一夫当关之势。`,
                `关风猎猎，此处正是${n}要冲，进退皆系于此。`,
                `放眼望去，${n}扼守咽喉，两路兵马已逼至险地。`,
                `绝壁夹道，正是险关${n}，杀声渐在山谷回响。`,
            ] : [
                `前方正是${n}，地势险要，自古为兵家要冲。`,
                `军行${n}一带，关山重重，道路渐见峻峭。`,
                `马队鱼贯过${n}，但见两侧绝壁如削。`,
                `此处扼守要道，唤作${n}，端的是地利险绝。`,
                `一路翻山越岭，眼前已现险要${n}。`,
                `向导压低了声音，道是前面便是${n}，须得小心。`,
                `前头两山夹着一条路，那是何处？正是${n}。`,
            ]);
            case 'battlefield': return this.say(tactical ? 'geoBfF' : 'geoBfR', tactical ? [
                `这一带便是${n}，古来便是用兵之地。`,
                `两军列阵于${n}，昔年烽烟虽散，今日杀气又起。`,
                `风吹荒草，此地唤作${n}，自古多见铁马金戈。`,
                `踏入${n}地界，似仍可闻古战场的金鼓余韵。`,
            ] : [
                `大军经过${n}一带，古来便是用兵之处。`,
                `马蹄踏过${n}，这片沙场昔年不知经历过多少风云。`,
                `一路行至${n}，放眼苍茫，尽是旧日用兵之地。`,
                `旗影掠过${n}，此地向来是交锋要冲。`,
            ]);
            case 'region':
                if (/[湖泽淀海]$/.test(n)) return this.say(tactical ? 'geoLakeF' : 'geoLakeR', tactical ? [
                    `放眼望去，${n}烟波浩渺，岸边却杀声渐起。`,
                    `两军列阵于${n}之畔，水天一色，战旗猎猎。`,
                    `风送水汽，一旁便是苍茫${n}，今日却要化作沙场。`,
                    `浩渺${n}近在咫尺，水岸之间已摆开阵势。`,
                ] : [
                    `军行${n}之畔，烟波浩渺，水天一色。`,
                    `前方水光接天，正是苍茫${n}。`,
                    `大军绕着${n}岸边缓缓推进，风送水汽而来。`,
                    `一望无际的水面映入眼帘，原来已到${n}。`,
                ]);
                if (/沙漠|戈壁|盐漠|荒漠/.test(n)) return this.say(tactical ? 'geoSandF' : 'geoSandR', tactical ? [
                    `此地已是${n}地界，风沙漫漫，两军在荒漠列阵。`,
                    `放眼望去，尽是${n}，黄沙随马蹄翻卷。`,
                    `大漠孤烟，两路兵马在${n}摆开阵势，颇显苍凉。`,
                    `朔风卷沙，此战便在${n}展开，天地苍茫一片。`,
                ] : [
                    `大军行入${n}一带，黄沙漫漫，一眼望不到边。`,
                    `放眼四顾，尽是${n}的风沙地界，行军颇为不易。`,
                    `长风卷起沙尘，人马正穿行于${n}之中。`,
                    `征程踏入${n}，但见大漠苍茫，旌旗在风沙里独明。`,
                ]);
                if (/瀑布|角$|岬$/.test(n)) return this.say(tactical ? 'geoCapeF' : 'geoCapeR', tactical ? [
                    `水石激荡处便是${n}，两军正在近旁列阵。`,
                    `天涯奇景${n}近在眼前，今日却要闻得战鼓声。`,
                    `阵外风声激越，一旁正是名胜${n}。`,
                ] : [
                    `行至${n}一带，地势奇险，气象非凡。`,
                    `远处隐约可见${n}，端的是天地奇观。`,
                    `大军途经${n}，将士们无不翘首远望。`,
                ]);
                return this.say(tactical ? 'geoRegF' : 'geoRegR', tactical ? [
                    `此战便在${n}一带展开，自古便是用兵要地。`,
                    `两军此刻正置身${n}，列阵相向，山川苍茫。`,
                    `踏足${n}，地势开阔，两路人马正徐徐压近。`,
                    `风云际会于${n}，一场硬仗一触即发。`,
                ] : [
                    `大军此刻正行在${n}一带，沿途风物苍茫。`,
                    `此地地处${n}，自古便是通衢要道。`,
                    `马队穿行于${n}之间，一路风尘仆仆。`,
                    `放眼望去，已入${n}地界，山河气象顿觉不同。`,
                ]);
            default: return this.say(tactical ? 'geoCityF' : 'geoCityR', tactical ? [
                `此战便在重镇${n}郊外展开。`,
                `远处城郭隐约可见，正是${n}所在。`,
                `战云密布于${n}城郊，两军已然相望。`,
                `旗影映着${n}远郊，一场厮杀就在眼前。`,
            ] : [
                `大军经过${n}郊外，旌旗一路延展。`,
                `道旁隐约望见城池轮廓，正是${n}。`,
                `车马滚滚，顺道掠过${n}地界。`,
                `行色匆匆，大军已过重镇${n}。`,
                `炊烟起处，便是${n}。`,
                `那边隐隐有鸡犬之声，一问才知，已到${n}。`,
            ]);
        }
    }

    private watchNear(v: MeleeView): void {
        const tactical = !!v.live;
        if (tactical ? (v.live!.blooded || v.live!.over || v.live!.deployLeft > 0 || !this.cooled('place', 12_000))
            : (v.fighting || !this.cooled('place', 18_000))) return;
        for (const p of v.near) {
            const site = p.site ?? null;
            if (!tactical && site && (site.id === v.goal?.city?.id || site.id === v.seek?.city?.id)) continue;
            // 随军只看史事相关的城关与古战场；单人只看山川、河流、奇观、险隘与地界。两样不交叉。
            if (!tactical) {
                const take = v.host
                    ? p.kind === 'city' || p.kind === 'pass' || p.kind === 'battlefield'
                    : p.kind === 'wonder' || p.kind === 'mountain' || p.kind === 'river' || p.kind === 'region' || p.kind === 'pass';
                if (!take) continue;
            }
            const atSiegeCity = tactical && !!site && site.id === v.live?.city?.id;
            const name = p.name, key = `place:${name}`;
            if (!this.fresh([key])) continue;
            const river = p.kind === 'river' ? name
                : (v.march?.river && name.includes(v.march.river) ? v.march.river
                    : [...this.at].find(([k, t]) => k.startsWith('along') && this.now() - t < 200_000 && name.includes(k.slice(5)))?.[0].slice(5) ?? null);
            if (!tactical && river && !this.cooled(`along${river}`, 200_000)) continue;   // 河名刚在沿途说过，近旁地界不再重复
            // 近旁城池的原有掌故若提到这处山河、奇观，可以连着讲；不把别处的故事挂过来。
            const local = site ?? v.around.find(c => cityLoreOf(c.id)?.includes(name));
            // 单人赶路不说史书掌故，山水只认眼前所见。
            const tale = tactical || v.host ? this.aboutCity(local, !!site && !tactical && p.km < 14) : null;
            if (atSiegeCity && !(typeof tale?.text === 'string' && tale.text.includes(name))) continue;
            const text = typeof tale?.text === 'string' && tale.text.includes(name)
                ? tale.text
                : this.placeLine(p, tactical);
            const now = this.now();
            if (now - (this.saidAt.get(text) ?? -Infinity) < SAME_LINE_MS) continue;
            this.at.set('place', now);
            this.toldAt.set(key, now);
            if (!tactical && river) this.at.set(`along${river}`, now);   // 报过河名，沿途不再跟着重复念
            const liveKey = v.live?.key;
            this.push(tactical
                ? () => this.live && this.live.key === liveKey && !this.live.blooded && !this.live.over ? text : null
                : text, TONE.story, tactical ? 7.2 : 4.5, 1, this.scope, { kind: 'place', mark: tale?.text === text ? tale.mark : key, way: tale?.text === text ? tale.way : wayOf(text) });
            return;
        }
    }

    /** 路过自家据点添了兵。接连过几座就并作一句，四十秒里只报一回 */
    private noteResupply(e: Extract<MeleeEvent, { k: 'resupply' }>): void {
        if (e.men < 200) return;
        if (!this.aid.cities.includes(e.city)) this.aid.cities.push(e.city);
        this.aid.men += e.men;
        if (this.queue.some(l => l.kind === 'aid')) return;
        const x = e.lead && realName(e.lead), who = x ? `${x}所部` : troopsOf(e.own), form = this.say('resupply', RESUPPLY);
        const delayMs = Math.max(0, this.aidAt + 40_000 - this.now());
        this.push(() => {
            const h = this.view?.host, { cities: c, men } = this.aid;
            return h && c.length ? form(who, c.length > 3 ? `沿途${cnInt(c.length)}城` : c.join('、'), cnTroops(men), cnTroops(h.troops)) : null;
        }, TONE.plain, 6.2, 25 + delayMs / 1000, 'road', { kind: 'aid', delayMs });
    }

    /** 玩家寻到城下，替别家守城的武将据城复国。接着就要投军，跨着单人、随军念 */
    private noteRestore(e: Extract<MeleeEvent, { k: 'restore' }>): void {
        const x = realName(e.lead), F = fac(e.own), foe = e.foe ? fac(e.foe) : '别家', C = e.city;
        if (!x) return;
        this.push(this.say('restore', [
            `${C}城头换了旗号！${x}据城举兵，${F}旧部，就此复国！`,
            `${x}替${foe}守城，原非本愿。今日便据${C}而起，重树${F}旗号！`,
            `${foe}占下的${C}，今日变了天！${x}登城举义，${F}旗号，重上城头！`,
        ]), TONE.enter, 9, 25, 'post', { slow: true });
    }

    private noteRoad(e: Extract<MeleeEvent, { k: 'wait' | 'hunger' | 'starved' }>): void {
        if (e.k === 'wait') {
            const x = (e.lead && realName(e.lead)) || e.name;
            this.push(this.say('wait', [
                `前面两军正杀作一团，${x}传令按兵不动，且坐山观虎斗。`,
                `${x}勒住人马，先看前头那两家分个高低，再作计较。`,
            ]), TONE.plain, 7, 15, 'road');
            return;
        }
        const x = e.lead && realName(e.lead), who = x ? `${x}所部` : `${troopsOf(e.own)}`;
        if (e.k === 'hunger') this.push(this.say('hunger', [
            `${who}久离城池，粮草不继，士卒日渐减少。`,
            `孤军远行，粮道已断，${who}人马一日少似一日。`,
        ]), TONE.record, 7, 15, 'road');
        else this.push(this.say('starved', [
            `可叹${who}，粮尽援绝，未见敌面，人马便已散尽在路上。`,
            `粮草断绝，${who}一路散落，竟不成军了。`,
        ]), TONE.record, 9, 25, 'post', { slow: true });
    }

    // ── 开战 ──

    private noteStart(e: Extract<MeleeEvent, { k: 'siege' | 'field' }>): void {
        this.settled = false;
        this.aid = { cities: [], men: 0 };   // 开战要报兵力，添兵不再补说
        this.startNoteAt = this.now();
        const own = fac(e.own), lead = e.lead && realName(e.lead);
        if (e.k === 'siege') {
            const g = e.guard && realName(e.guard);
            this.push(siegeStartLine(e.ju, e.pass, lead ? `${lead}大军` : troopsOf(e.own), e.city, g ? `守将${g}` : null, this.pick), TONE.enter, 10, 12, 'fight');
            return;
        }
        const x = e.foeLead && realName(e.foeLead), foe = fac(e.foe);
        const A = lead ? `${own}的${lead}` : own, B = x ? `${foe}的${x}` : foe;
        this.push(fieldStartLine(e.ju, A, B, this.pick), TONE.enter, 10, 12, 'fight');
    }

    private noteJoin(e: Extract<MeleeEvent, { k: 'join' }>): void {
        this.settled = false;
        const g = e.lead && realName(e.lead), who = g ? `${fac(e.own)}的${g}` : `${troopsOf(e.own)}`;
        this.push(e.attack ? this.say('joinAtt', [
            `${who}领兵赶到，合攻${e.city}！`,
            `${e.city}城外又添一路人马，正是${who}前来助攻！`,
        ]) : this.say('joinDef', [
            `${who}星夜驰援，已到${e.city}城下！`,
            `援军到了！${who}领兵来救${e.city}！`,
        ]), TONE.enter, 9, 12, 'fight');
    }

    /** 大地图上打的仗放了武将技；进了战场的由 watchCasts 说 */
    private noteSkill(e: Extract<MeleeEvent, { k: 'skill' }>): void {
        const g = e.lead && realName(e.lead);
        if (!g || this.view?.live || !this.cooled('skill', 6000)) return;
        this.at.set('skill', this.now());
        this.push(this.say('skill', [
            `${g}用出一计，唤作${e.skill}！`,
            `只见${g}令旗一摆，使的正是${e.skill}！`,
            `${g}胸中早有成算，一招${e.skill}，当即使出！`,
        ]), TONE.tense, 7, 6, 'fight');
    }

    // ── 收场 ──

    private watchBout(s: MeleeLive): void {
        if (this.bout?.key !== s.key && s.over) return;   // 已经报过结果，画面还没收
        if (this.bout?.key !== s.key) this.bout = { key: s.key, mine: s.mine, initial: [...s.initial], troops: [...s.troops], behind: [false, false], at: 0 };
        const b = this.bout;
        b.mine = s.mine;
        b.troops = [...s.troops];
        b.at = this.now();
        if (s.blooded && !s.over) for (const f of [0, 1] as const) if (s.troops[f] < s.troops[other(f)] * 0.8) b.behind[f] = true;
    }

    /** 这一仗真打成什么样。没进战场画面、战场上的人数和战报对不上，都不多说 */
    private courseOf(win: boolean, ju: Ju): { how: Course | null; men: string } | null {
        const b = this.bout;
        this.bout = null;
        if (!b || this.now() - b.at > 60_000) return null;
        const w = win ? b.mine : other(b.mine), l = other(w), left = b.troops[w] / Math.max(1, b.initial[w]);
        if (b.troops[w] <= b.troops[l]) return null;
        const his: Ju = win || ju === 'balance' ? ju : ju === 'advantage' ? 'disadvantage' : 'advantage';   // 胜方眼里的三势
        const how = his !== 'disadvantage' && b.behind[w] ? 'turned'
            : his === 'advantage' ? left < 0.4 ? 'hard' : null
                : his === 'balance' ? left > 0.65 ? 'easy' : null : left < 0.25 ? 'hard' : null;
        return { how, men: cnTroops(b.troops[w]) };
    }

    /** 照实情收场；没有特别可说的返回 null，用平常的句子 */
    private ending(where: 'field' | 'siege', win: boolean, ju: Ju, course: { how: Course | null; men: string } | null, own: string, foe: string): string | null {
        if (!course?.how) return null;
        const key = `${win ? 'win' : 'lose'}${{ advantage: 'Adv', balance: 'Even', disadvantage: 'Low' }[ju]}${{ turned: 'Turned', hard: 'Hard', easy: 'Easy' }[course.how]}`;
        const forms = ENDINGS[where][key];
        return forms ? this.say(`end${where}${key}`, forms)(own, foe, course.men) : null;
    }

    /** 新主坐堂升衙，只有东亚的官署才说得通 */
    private citySongs(): readonly string[] {
        const folk = folkOf(this.lastSides[0]?.factionId);
        return folk === 'huaxia' || folk === 'korea' || folk === 'vietnam' ? VERSES_CITY : VERSES_CITY.filter(v => !/衙|坐大堂/.test(v));
    }

    private noteEnd(e: Extract<MeleeEvent, { k: 'taken' | 'yield' | 'fieldEnd' | 'draw' | 'siegeFail' }>): void {
        this.settled = true;
        this.queue = this.queue.filter(l => l.scope === 'post');
        const own = fac(e.own), push = (text: string, tone: Tone = TONE.win, prio = 10) => this.push(text, tone, prio, 30, 'post', { slow: e.k === 'yield' });
        this.fought = true;
        if (e.k !== 'yield') this.tally.fights++;
        const win = e.k === 'taken' || e.k === 'fieldEnd' && e.win, course = e.k === 'yield' || e.k === 'draw' ? null : this.courseOf(win, e.ju);
        /** 赢了念哪一组：人少取胜、旗鼓相当、人多却赢得吃力、人多稳胜 */
        const ju = 'ju' in e ? e.ju : null, won: Outcome = ju === 'disadvantage' ? 'winLow' : ju === 'balance' ? 'winEven' : course?.how ? 'winHard' : 'winAdv';
        const verse = (how: Outcome, city = false): void => {
            if (this.rnd() > 0.6) return;
            const got = this.spare('verse', city && this.rnd() < 0.5 ? this.citySongs() : VERSES[how], '插话', TONE.record);
            if (got) this.push(got.text, got.tone, 8.5, 16, 'post', { mark: got.mark, way: got.way, slow: true });
        };
        this.deed = null;
        if (e.k === 'draw') {
            verse('draw');
            push(this.say('draw', [
                `${own}与${fac(e.foe)}杀得难解难分，各自收兵，未分胜负。`,
                `这一阵不分高低，${own}与${fac(e.foe)}两下罢手。`,
            ]), TONE.plain);
            return;
        }
        if (e.k === 'siegeFail') {
            const g = e.guard && realName(e.guard), C = e.city;
            verse(e.ju === 'advantage' ? 'loseAdv' : 'lose');
            const real = this.ending('siege', false, e.ju, course, own, C);
            if (real) return push(real, TONE.endgame);
            push(siegeFailLine(e.ju, troopsOf(e.own), C, g ? `守将${g}` : null, this.pick), e.ju === 'advantage' ? TONE.win : e.ju === 'balance' ? TONE.endgame : TONE.plain);
            return;
        }
        if (e.k === 'fieldEnd') {
            const foe = e.foe ? fac(e.foe) : '敌军', x = e.foeLead && realName(e.foeLead), B = x && e.foe ? `${foe}的${x}` : foe;
            if (!e.win || course?.how !== 'easy') verse(e.win ? won : e.ju === 'advantage' ? 'loseAdv' : 'lose');
            const real = this.ending('field', e.win, e.ju, course, own, B);
            if (e.win) {
                this.tally.wins++;
                this.deed = { text: `胜了${B}`, at: this.now() };
                push(real ?? fieldWinLine(e.ju, troopsOf(e.own), B, this.pick, !!course), (real && course!.how === 'easy') || e.ju === 'advantage' ? TONE.endgame : TONE.win);
            } else push(real ?? fieldLoseLine(e.ju, troopsOf(e.own), B, this.pick), real || e.ju === 'balance' ? TONE.endgame : e.ju === 'advantage' ? TONE.win : TONE.plain);
            return;
        }
        // 得了一座城
        const C = e.city, foe = e.foe ? fac(e.foe) : null, seat = e.foe && this.capitalOf.get(C) === e.foe;
        this.capitalOf.delete(C);
        this.tally.cities++;
        this.wonCity = C;
        this.deed = { text: e.k === 'yield' ? `兵不血刃得了${C}` : `拿下了${C}`, at: this.now() };
        if (e.k !== 'yield' && course?.how !== 'easy') verse(won, true);
        if (e.k === 'yield') push(this.say('yield', [
            `${C}守军无心再战，开门相迎。${own}兵不血刃，又得一城。`,
            `不费一兵一卒，${C}便已归了${own}。`,
            `${own}旗号才到，${C}城门已开，这一城得来全不费工夫。`,
        ]), TONE.plain);
        else {
            this.tally.wins++;
            const g = e.guard && realName(e.guard), real = this.ending('siege', true, e.ju, course, own, C);
            push(real ?? cityTakenLine(e.ju, troopsOf(e.own), C, g ? `守将${g}` : null, this.pick), (real && course!.how === 'easy') || e.ju === 'advantage' ? TONE.endgame : TONE.win);
        }
        if (foe && seat) push(this.say('seat', [
            `${C}原是${foe}根本之地，此城一失，${foe}便难再兴兵出征了。`,
            `${foe}失了根本所在${C}，元气大伤，帐下诸将只得留守城中。`,
        ]), TONE.tease, 9);
    }

    // ── 战场 ──

    /** 双方怎么称呼；两边同属一家时改称主将 */
    private side(s: MeleeLive, f: Side): string {
        if (s.names[0] !== s.names[1]) return fac(s.names[f]);
        const x = realName(s.lead[f] ?? '');
        return x ? `${x}一军` : f === 0 ? '攻方' : '守方';
    }

    private watchLive(s: MeleeLive | null): void {
        if (!s) {
            this.live = null;
            this.liveKey = '';
            return;
        }
        const p = this.live;
        this.watchBout(s);
        if (s.key !== this.liveKey) {
            this.liveKey = s.key;
            this.live = s;
            this.done.clear();
            this.at.clear();
            this.leader = null;
            this.mourned = [0, 0];
            this.relieved = [new Set(), new Set()];
            this.greeted = [0, 0];
            this.settled = false;
            this.trail = [];
            this.trailAt = 0;
            this.climax = false;
            this.turns = 0;
            this.widest = 0;
            this.turnLine = null;
            this.genEnteredGap.clear();
            this.genStreak = [0, 0];
            this.castSnap = [null, null];
            this.front0 = null;
            this.guardMax = [0, 0];
            this.corpsMax = [new Map(), new Map()];
            this.sinceLore = 0;
            this.lastWasLore = false;
            if (!s.over && !s.blooded) this.openField(s);
            return;
        }
        this.live = s;
        if (!p) return;
        if (s.over) { this.closeField(s); return; }
        if (s.deployLeft > 0) return;
        if (this.once('start')) this.at.set('start', this.now());
        if (s.blooded && this.now() - this.trailAt >= 5000) {
            this.trailAt = this.now();
            this.trail = [...this.trail.slice(-8), [...s.troops]];
        }
        if (s.blooded && !p.blooded) {
            // 前锋已经交手，列阵、先锋介绍过时了；水战另有对射与接舷的实况。
            this.nextFill = null;
            if (!s.sea) {
                const lines = contactLines(this.side(s, 0), this.side(s, 1));
                this.push(this.say('contact', s.city ? lines.filter(t => !t.includes('旷野')) : lines), TONE.tense, 7.5, 8, 'fight');
            }
        }
        this.watchClimax(s);
        for (const f of [0, 1] as const) {
            if (s.lead[f] !== p.lead[f]) {
                if (p.lead[f]) this.relieved[f].add(p.lead[f]!);
                this.genStreak[f] = 0;
                this.genStreak[other(f)]++;
                this.guardMax[f] = 0;
            }
            this.watchFallen(s, f);
            this.watchEnter(p, s, f);
            this.watchCasts(p, s, f);
            this.watchTroops(s, f);
            this.watchViewers(s, f);
        }
        this.watchLead(s);
        this.watchSky(p, s);
        if (s.fleet) this.watchFleet(p, s);
        else {
            this.watchWalls(s);
            this.watchReport(p, s);
            this.watchSight(s);
        }
        this.watchQuotes(s);
        this.watchLast(s);
    }

    /** 引经据典要占一个固定的空档：只当闲话，阵上军情一密便永远轮不上。交手片刻先引名将的话，隔一阵再引一句兵书；决战、残局不引 */
    private watchQuotes(s: MeleeLive): void {
        if (!s.blooded || this.climax || s.closing || this.lostSide(s) !== null || Math.min(...s.troops) < 3000 || this.recentWays.at(-1) === '插话') return;
        if (this.once('quoteFrom')) this.at.set('quote', this.now());
        const due = (key: string, ms: number): boolean => !this.done.has(key) && this.cooled('quote', ms);
        const talk = due('quoteWords', 8000) && this.once('quoteWords') ? this.fightWords(s)
            : due('quoteBook', this.done.has('words') ? 32_000 : 16_000) && this.once('quoteBook') ? this.fightBook(s) : null;
        if (!talk) return;
        const left = Math.min(...s.troops);
        this.push(() => this.live?.key === s.key && !this.climax && Math.min(...this.live.troops) > left * 0.5 ? String(talk.text) : null, talk.tone, 6.9, 22, 'fight', { mark: talk.mark, way: talk.way, kind: 'quote' });
    }

    /** 随军上路走稳了，三四分钟里引一句：先是主将自己说过的话，再是自家的兵书史诗 */
    private watchRoadQuote(v: MeleeView): void {
        if (!v.host || v.live || v.fighting || !v.march || this.now() - this.hostSince < 25_000 || this.now() - this.goalAt < 15_000 || !this.cooled('book', 200_000)) return;
        if (this.recentWays.includes('插话') || this.queue.some(l => l.scope === 'road' && l.prio >= 5)) return;
        this.queueTale(this.roadBook(v, v.host), 5.2, 20, 'road');
    }

    private openField(s: MeleeLive): void {
        const [a, b] = [this.side(s, 0), this.side(s, 1)], [x, y] = s.lead.map(id => realName(id ?? '')), m = s.mine;
        const men = `${this.side(s, m)}${cnTroops(s.troops[m])}人，${this.side(s, other(m))}${cnTroops(s.troops[other(m)])}人`;
        const open = s.sea ? this.say('openSea', [
            `水面上帆樯如林，两家船队遥遥相望。${men}。`,
            `战船一字排开，鼓声贴着水面传来。${men}。`,
        ]) : s.city ? this.say('openSiege', [
            `且看${s.city.name}城外，两军已摆开阵势。${men}。`,
            `${s.city.name}城头刀枪林立，城下旌旗蔽野。${men}。`,
        ]) : this.say('openField', [
            `两阵对圆，旌旗相望。${men}。`,
            `旷野之上，两军已摆开阵势。${men}。`,
        ]);
        const classic = this.view?.classic, line = classic ? `${shortBattle(classic.name)}，就此开场！${open}` : open;
        this.push(() => this.live?.key === s.key && !this.live.blooded ? line : null, TONE.open, 8, 12, 'fight');
        // 刚由 noteStart 报过双方主将时，不再复述一遍，把列阵推进的空档留给行军地理。
        const freshStart = !s.sea && this.now() - this.startNoteAt <= 12_000;
        if (x && y && !freshStart) {
            const van = s.sea ? this.say('vanSea', [
                `${a}${x}坐镇旗舰，${b}${y}率船相迎！`,
                `掌舵发令的，一边是${a}${x}，一边是${b}${y}！`,
            ]) : this.say('van', [
                `打头阵的，${a}是${x}，${b}是${y}！`,
                `${a}以${x}为先锋，${b}派${y}出战！`,
                `两家先锋已到阵前，一边${x}，一边${y}！`,
            ]);
            this.push(() => this.live?.key === s.key && !this.live.blooded ? van : null, TONE.enter, 7, 16, 'fight', { delayMs: 600 });
        }
        const pair = this.aboutPair(s.lineup[m], s.lineup[other(m)], s.names[m], s.names[other(m)], [s.factionIds[m], s.factionIds[other(m)]]);
        if (pair?.tone === TONE.open && this.queueTale(pair, 6.2, 30, 'fight', 900)) this.done.add('pair');
    }

    /** 打完了，引擎那边却没报（跟拍的是中途来援的一路）：照战场上的人数说一句 */
    private closeField(s: MeleeLive): void {
        if (!this.once('over')) return;
        this.queue = this.queue.filter(l => l.scope === 'post');
        this.nextFill = null;
        this.push(() => {
            if (this.settled) return null;
            this.settled = true;
            const [x, y] = s.troops;
            if (x === y) return '这一场未分胜负，两下收兵。';
            const w: Side = x > y ? 0 : 1;
            return this.say('over', [
                `战罢收兵，${this.side(s, w)}胜了这一场，${this.side(s, other(w))}败下阵来！`,
                `胜负已分！${this.side(s, w)}得胜，${this.side(s, other(w))}败阵！`,
            ]);
        }, TONE.win, 9.5, 25, 'post', { delayMs: 3500 });
    }

    /** 眼下的局势 */
    private mood(s: MeleeLive, f: Side): 'breached' | 'behind' | 'ahead' | 'even' {
        const r = s.troops[f] / Math.max(1, s.troops[other(f)]);
        if (f === 1 && s.gate) return 'breached';
        return r < 0.75 ? 'behind' : r > 1.33 ? 'ahead' : 'even';
    }

    private watchEnter(p: MeleeLive, s: MeleeLive, f: Side): void {
        const n = s.out[f];
        if (n <= p.out[f] || n < 2 || !this.once(`enter${f}${n}`)) return;
        if (s.risen?.[f].includes(s.lineup[f][n - 1])) return;   // 接过余部，不是新添人马，由 watchFallen 说他接掌帅旗
        const g = realName(s.lineup[f][n - 1] ?? ''), foe = this.side(s, other(f));
        const home = f === 1 && s.city && !this.view?.classic ? this.homeOf(s.lineup[f][n - 1], s.factionIds[0]) : null, own = home ? fac(home.factionName) : this.side(s, f);
        const last = n >= s.lineup[f].length && n > 2, mood = this.mood(s, f);
        const text = !g ? this.say('enterPlain', [
            `${own}又有一路人马上阵！`,
            `${own}营中鼓响，再添一支生力军！`,
            `${own}后队开到，接着杀上前来！`,
            `旗影闪动，${own}又调来一路兵马！`,
            `${this.cry(s, f)}，${own}又有一路人马杀上前来！`,
        ]) : last ? this.say('last', [
            `${own}最后一员大将${g}亲自上阵，全军底牌，尽在于此！`,
            `${own}已无后手，${g}披挂出阵，要与${foe}决个高下！`,
            `${own}压阵的${g}也按捺不住，亲率人马杀上前来！`,
        ]) : mood === 'breached' ? this.say('enterBreach', [
            `城门已破，${own}的${g}领兵堵了上来！`,
            `危急之中，${own}的${g}率部驰援！`,
            `${own}城防告急，急调${g}上前抵挡！`,
        ]) : mood === 'behind' ? this.say('enterBehind', [
            `${own}兵势已弱，忙遣${g}领兵救应！`,
            `事急矣！${own}的${g}临危受命，率部顶上！`,
            `${foe}占了上风，${own}再派${g}稳住阵脚！`,
            `谁来救应？${own}的${g}应声而出！`,
            `${own}后营鼓响，${g}领着生力军赶到，且看能否扳回局面！`,
        ]) : mood === 'ahead' ? this.say('enterAhead', [
            `${own}得势不饶人，又遣${g}领兵压上！`,
            `趁着这股胜势，${own}的${g}率部出阵！`,
            `${own}已占上风，更有${g}引军来战！`,
            `${own}偏不肯歇手，${g}又领一路人马杀将上来！`,
        ]) : this.say('enter', [
            `${own}阵门一开，${g}领兵出战！`,
            `鼓声再起，${own}的${g}率部上阵！`,
            `好一个${g}，抖擞精神，引着${own}人马杀到！`,
            `${own}再添一路生力军，领兵的正是${g}！`,
            `两军相持不下，${own}又派${g}上阵！`,
            `尘头起处，${own}的${g}已到阵前！`,
            `来将是谁？正是${own}的${g}！`,
            `阵门开处，闪出一员大将，却是${own}的${g}！`,
            `${this.cry(s, f)}，${own}的${g}率部杀到！`,
        ]);
        const id = s.lineup[f][n - 1] ?? '';
        if (id) this.genEnteredGap.set(id, s.troops[f] - s.troops[other(f)]);
        this.push(text, TONE.enter, 7, 9, 'fight');
        if (!this.climax && Math.min(...s.troops) >= 4000) {
            this.queueTale(g ? this.aboutGeneral(id) : null, 4, 22, 'fight', 800);
        }
    }

    private watchFallen(s: MeleeLive, f: Side): void {
        const told = this.mourned[f];
        if (s.fallen[f].length <= told || this.queue.some(l => l.fell === f)) return;
        const pick = this.say('fallen', [0, 1, 2, 3]);
        this.push(() => {
            const live = this.live;
            if (!live) return null;
            const own = this.side(live, f);
            const x = live.fallen[f].slice(told).map(id => realName(id)).filter(Boolean).join('、');
            if (!x) return null;
            const lead = live.lead[f], y = lead && !live.fallen[f].includes(lead) ? realName(lead) : null;
            const taken = live.fallen[f].slice(told).some(id => this.relieved[f].has(id));   // 败的是掌帅的，才说换人接掌
            return (y && !taken ? [
                `${own}的${x}败下阵来，中军仍由${y}掌旗！`,
                `${x}力战不敌！${own}还有${y}坐镇，帅旗未倒！`,
                `可惜！${own}的${x}败阵，余部并归${y}调遣！`,
                `${own}的${x}苦战不支，全军仍听${y}号令！`,
            ] : y ? [
                `${own}的${x}败下阵来，${y}接掌帅旗！`,
                `${x}力战不敌！${own}改由${y}统军！`,
                `可惜！${own}的${x}败阵，中军转听${y}号令！`,
                `${own}的${x}苦战不支，${y}当即接过帅旗！`,
            ] : [
                `${own}的${x}败下阵来，中军一时无主！`,
                `${x}力战不敌！${own}余部犹自鏖战！`,
                `可惜！${own}的${x}败阵，帅旗无人可接！`,
                `${own}的${x}苦战不支，各队只得自行拒敌！`,
            ])[pick];
        }, TONE.tense, 7.5, 14, 'fight', { fell: f });
    }

    private watchCasts(p: MeleeLive, s: MeleeLive, f: Side): void {
        if (s.casts[f] <= p.casts[f]) return;
        const g = realName(s.lead[f] ?? ''), six = s.lastSix[f], name = s.lastSkill[f];
        if (!name) return;
        this.castSnap[f] = { skill: name, at: this.now(), gap: s.troops[f] - s.troops[other(f)] };
        if (!this.cooled('cast', 14_000)) return;
        this.at.set('cast', this.now());
        const who = g ?? this.side(s, f);
        this.push(!s.sea && six ? sixLine(six, f === 0 ? 'attacker' : 'defender', who, name, this.pick) : this.say('castPlain', [
            `${who}用出一计，唤作${name}！`,
            `只见${who}令旗一摆，使的正是${name}！`,
        ]), TONE.tense, 6.5, 6, 'fight');
    }

    /** 兵力过半耗去、只剩两成，各报一次 */
    private watchTroops(s: MeleeLive, f: Side): void {
        const r = s.troops[f] / Math.max(1, s.initial[f]), own = this.side(s, f), foe = this.side(s, other(f));
        const behind = s.troops[f] < s.troops[other(f)];
        const live = (text: (n: string) => string) => () => this.live ? text(cnTroops(this.live.troops[f])) : null;
        if (r < 0.2) {
            if (!this.once(`low${f}`)) return;
            this.done.add(`half${f}`);
            this.at.set('status', this.now());
            this.push(live(behind ? this.say('low', [
                (n: string) => `${own}只剩${n}人，已是强弩之末！`,
                (n: string) => `${own}阵中不过${n}人，${foe}步步紧逼！`,
                (n: string) => `眼看${own}仅余${n}人，大势将去！`,
            ]) : this.say('lowEven', [
                (n: string) => `${own}也只剩${n}人，两家都已杀到力竭！`,
                (n: string) => `${own}余下${n}人，仗打到此时，拼的只是一口气！`,
            ])), TONE.tense, 7, 9, 'fight');
        } else if (r < 0.5 && this.once(`half${f}`)) {
            this.at.set('status', this.now());
            this.push(live(this.say('half', [
                (n: string) => `${own}兵马折损过半，尚余${n}人。`,
                (n: string) => `杀到此时，${own}已去了一半人马，还有${n}人在阵。`,
                (n: string) => `${own}人马过半耗去，只有${n}人还在苦战。`,
            ])), TONE.plain, 6, 10, 'fight');
        }
    }

    /** 观众的兵：上阵时点名，斩敌满五百、满千报功，打光了送一句（词同晋级赛） */
    private watchViewers(s: MeleeLive, f: Side): void {
        const all = s.viewers?.[f] ?? [], told = this.greeted[f], own = this.side(s, f);
        if (!all.slice(told).some(v => v.men > 0)) this.greeted[f] = all.length;   // 没来得及点名就打光了的，留给下面送别那句
        else if (!this.queue.some(l => l.squad === f)) {
            const form = this.say('viewers', SQUAD_OUT);
            // 排着队时又来一队，就并在一句里念
            this.push(() => {
                const live = this.live, fresh = live?.viewers?.[f].slice(told).filter(v => v.men > 0) ?? [];
                if (!live || !fresh.length) return null;
                const id = live.lead[f], lead = id && !live.fallen[f].includes(id) ? realName(id) : null;
                return form(`观众${callNames(fresh.map(v => v.who))}`, cnInt(fresh.length), own, lead ?? '大军');
            }, TONE.tease, 8.5, 22, 'fight', { squad: f });
        }
        all.forEach((v, i) => {
            const who = `观众${v.who}`, mark = v.kills >= 1000 ? 1000 : v.kills >= 500 ? 500 : 0;
            if (!v.men) {
                if (!v.kills || this.climax || !this.cooled('squadGone', 20_000) || !this.once(`squadGone${f}${i}`)) return;
                this.at.set('squadGone', this.now());
                this.push(this.say('squadGone', SQUAD_GONE)(who, cnInt(v.kills), own), TONE.tease, 4, 12, 'fight');
            } else if (mark && this.cooled('squadKill', 20_000) && this.once(`squadKill${f}${i}${mark}`)) {
                this.at.set('squadKill', this.now());
                this.push(this.say(`squadKill${mark}`, mark === 1000 ? SQUAD_KILL_1000 : SQUAD_KILL_500)(who, own), TONE.tense, 5, 12, 'fight');
            }
        });
    }

    /** 双方底牌尽出、战至后期且势均力敌，转入决战高潮 */
    private watchClimax(s: MeleeLive): void {
        if (s.sea || !s.blooded) { this.climax = false; return; }
        const [x, y] = s.troops, less = Math.min(x, y), more = Math.max(x, y), was = this.climax;
        const allOut = ([0, 1] as const).every(f => s.out[f] >= Math.max(1, s.lineup[f].length));
        const late = less < 8000 || less < Math.min(...s.initial) * 0.45;
        this.climax = allOut && late && less > 0 && less >= more * (was ? 0.5 : 0.65);
        if (this.climax === was) return;
        this.nextFill = null;
        if (this.climax) {
            this.queue = this.queue.filter(l => l.prio > 0);
            this.leader = x === y ? null : x > y ? 0 : 1;
            this.widest = 0;
            const [a, b] = [this.side(s, 0), this.side(s, 1)];
            if ((s.lineup[0].length > 1 || s.lineup[1].length > 1) && this.once('climax')) {
                const text = this.say('climaxOpen', [
                    `两军底牌尽出！${a}与${b}胜负在此一战！`,
                    `诸将皆已上阵，${a}对${b}，成败只看此时！`,
                    `再无后援可待！${a}与${b}已是最后血拼！`,
                ]);
                this.push(() => this.climax ? text : null, less < 3000 ? TONE.brink : TONE.climax, 9.2, 12, 'fight');
            }
        }
    }

    /** 兵力易手、双倍压制与高潮追近 */
    private watchLead(s: MeleeLive): void {
        const [x, y] = s.troops, gap = Math.abs(x - y), edge = this.climax ? Math.max(100, (x + y) * 0.03) : Math.max(400, (x + y) * 0.04);
        const lead: Side | null = x > y + edge ? 0 : y > x + edge ? 1 : null;
        this.widest = Math.max(this.widest, gap);
        if (lead !== null && lead !== this.leader) {
            const first = this.leader === null;
            this.leader = lead;
            this.widest = gap;
            if (!first && (this.climax || this.cooled('turn', 12_000))) {
                this.at.set('turn', this.now());
                this.at.set('status', this.now());
                const turns = ++this.turns;
                const turnTone = this.climax && Math.min(x, y) < 3000 ? TONE.brink : TONE.climax;
                this.queue = this.queue.filter(l => l !== this.turnLine);
                this.push(() => {
                    const n = this.live;
                    if (!n || this.leader !== lead || n.troops[lead] <= n.troops[other(lead)]) return null;
                    const a = this.side(n, lead), b = this.side(n, other(lead));
                    return turns === 1 ? this.say('turn', [
                        `局势陡转！${a}后来居上，兵力已多过${b}！`,
                        `风云突变！${b}方才还占着上风，转眼便叫${a}反超！`,
                        `好一番恶斗！${a}硬是扳回局面，反压${b}一头！`,
                        `攻守易势！此刻人马多的，已换作${a}！`,
                    ]) : this.say('turnAgain', [
                        `${cnInt(turns)}度反转！${a}再占上风！`,
                        `局势再变！${a}夺回上风，又压过${b}！`,
                        `峰回路转！此刻领先的，又换作${a}！`,
                    ]);
                }, turnTone, this.climax ? 9 : 8, 10, 'fight');
                this.turnLine = this.queue.at(-1)!;
            }
            return;
        }
        if (this.climax && this.leader !== null && gap > 0 && gap <= (x + y) * 0.04
            && this.widest >= Math.max(500, gap * 3) && this.cooled('chase', 10_000)) {
            this.at.set('chase', this.now());
            this.at.set('status', this.now());
            this.widest = gap;
            const f = this.leader, a = this.side(s, f), b = this.side(s, other(f));
            const form = this.say('chase', [
                (n: string) => `${b}紧追不舍，只差${n}人！`,
                (n: string) => `${a}优势将尽，仅多${n}人！`,
                (n: string) => `眼看便要追平！${b}只差${n}人！`,
            ]);
            this.push(() => {
                const n = this.live;
                if (!n || !this.climax) return null;
                const d = n.troops[f] - n.troops[other(f)];
                return d > 0 && d <= (n.troops[0] + n.troops[1]) * 0.06 ? form(gapText(d)) : null;
            }, Math.min(x, y) < 3000 ? TONE.brink : TONE.climax, 8.5, 5, 'fight');
            return;
        }
        if (lead !== null && s.blooded && s.troops[lead] >= s.troops[other(lead)] * 2
            && s.troops[other(lead)] > 1000 && this.once('double')) {
            this.at.set('status', this.now());
            const a = this.side(s, lead), b = this.side(s, other(lead));
            const text = this.say('double', [
                `${a}势如破竹，兵马倍于${b}！`,
                `高下立判，${a}兵力足有${b}两倍！`,
                `${a}锐不可当，兵众已逾${b}一倍！`,
            ]);
            this.push(() => {
                const n = this.live;
                return n && n.troops[lead] >= n.troops[other(lead)] * 2 && n.troops[other(lead)] > 1000 ? text : null;
            }, TONE.climax, 6.5, 9, 'fight');
        }
    }

    private watchWalls(s: MeleeLive): void {
        const city = s.city?.name;
        if (!city) return;
        const a = this.side(s, 0), b = this.side(s, 1);
        if (s.engines[0] > 0 && !s.gate && this.once('engines')) this.push(this.say('engines', [
            `${a}推出攻城器械，直逼${city}城墙！`,
            `轰隆声里，${a}的攻城器械已到阵前，${b}不敢怠慢！`,
        ]), TONE.plain, 5, 12, 'fight');
        if (s.gate && this.once('gate')) this.push(this.say('gate', [
            `城门破了！${a}蜂拥而入，${city}危在旦夕！`,
            `一声巨响，${city}门户洞开，${a}杀进城去！`,
            `${a}攻破${city}城防，${b}只得在城中拒敌！`,
            `${city}城防告破！${a}长驱直入，满城皆是杀声！`,
        ]), TONE.breach, 9, 10, 'fight');
    }

    /** 阵上刚发生的事，当场报；念之前再看一眼还成不成立 */
    private watchReport(p: MeleeLive, s: MeleeLive): void {
        const r = s.report, q = p.report;
        if (!r || !q) return;
        const [a, b] = [this.side(s, 0), this.side(s, 1)];
        const shout = (key: string, talk: Talk | null, prio: number, ttl: number, ok: (r: FieldReport) => boolean): void => {
            // 绕侧、整队、猛折一类的事隔开报，中间留给细看谁在打谁
            if (!talk || prio < 6 && !this.cooled('stir', 15_000) || prio < 7 && !this.cooled('stir', 8000)) return;
            this.at.set('stir', this.now());
            this.at.set(key, this.now());
            const text = talk.text as string;
            this.push(() => this.live?.report && !this.live.over && ok(this.live.report) ? text : null, talk.tone, prio, ttl, 'fight', { kind: 'event' });
        };
        if (!s.blooded) {
            // 走到半路报一句，近到一箭之地再报一句
            if (r.gap !== null && q.gap !== null && r.gap < q.gap && r.gap > 900 && r.gap < 2600 && this.once('closing')) this.push(() => this.live && !this.live.blooded ? this.say('closing', CLOSING)(a, b) : null, TONE.plain, 6.4, 6, 'fight', { kind: 'event' });
            if (r.gap !== null && r.gap <= 450 && this.once('bowshot')) this.push(() => this.live && !this.live.blooded ? this.say('bowshot', BOWSHOTS)(a, b) : null, TONE.tense, 7.6, 2.5, 'fight', { kind: 'event' });
            return;
        }
        if (r.front !== null) this.front0 ??= r.front;
        const both = r.regroup[0] === 'forming' && r.regroup[1] === 'forming';
        for (const f of [0, 1] as const) {
            const e = other(f), own = this.side(s, f), foe = this.side(s, e);
            for (const [c, n] of Object.entries(r.corps[f]) as [LegionRowClass, number][]) this.corpsMax[f].set(c, Math.max(n, this.corpsMax[f].get(c) ?? 0));
            this.guardMax[f] = Math.max(this.guardMax[f], r.guard[f]);
            if (this.climax) continue;
            if (r.flank[f] >= 250 && r.hunt[f] < 200 && this.cooled(`flank${f}`, 50_000)) shout(`flank${f}`, this.liveOf('flank', FLANKS, TONE.tense, own, foe), 6.8, 5, n => n.flank[f] + n.hunt[f] > 100);
            if (r.hunt[f] >= 200 && this.cooled(`hunt${f}`, 50_000)) {
                const prey = r.clash.find(c => c.f === f && (c.by === '骑兵') && isShooter(c.on));
                shout(`hunt${f}`, this.liveOf('hunt', HUNTS, TONE.tense, own, foe, prey ? CORPS[prey.on]! : '后排兵马'), 6.9, 5, n => n.hunt[f] > 100);
            }
            if (r.regroup[f] !== q.regroup[f] && r.regroup[f] && this.cooled(both ? 'regroup' : `regroup${f}`, 40_000)) {
                if (both) this.at.set('regroup0', this.now()), this.at.set('regroup1', this.now());
                const now = r.regroup[f];
                shout(both ? 'regroup' : `regroup${f}`, both ? this.liveOf('regroupBoth', REGROUP_BOTH, TONE.plain, a, b)
                    : now === 'forming' ? this.liveOf('regroup', REGROUPS, TONE.plain, own, foe) : this.liveOf('advance', [...ADVANCES, (a: string, b: string) => `${this.cry(s, f)}，${a}又朝${b}压了上去！`], TONE.enter, own, foe), 5.8, 5, n => n.regroup[f] === now);
            }
            const id = s.lead[f], g = id && !s.fallen[f].includes(id) ? realName(id) : null;
            if (g && r.guard[f] > 0 && r.guard[f] < 600 && r.guard[f] < this.guardMax[f] * 0.3 && this.once(`guard${f}${id}`)) {
                const form = this.say('guardLow', GUARD_LOW);
                this.push(() => {
                    const n = this.live;
                    return n?.report && !n.over && n.lead[f] === id && n.report.guard[f] > 0 ? form(g, cnTroops(n.report.guard[f]), own) : null;
                }, TONE.tense, 7.2, 5, 'fight', { kind: 'event' });
            }
            if (s.troops[f] > 1500) for (const [c, most] of this.corpsMax[f]) {
                if (most < 600 || r.corps[f][c] || !CORPS[c] || !this.cooled('corpsGone', 40_000) || !this.once(`gone${f}${c}${s.out[f]}`)) continue;
                shout('corpsGone', this.liveOf('corpsGone', CORPS_GONE, TONE.tense, own, CORPS[c]!), 5.4, 6, n => !n.corps[f][c]);
            }
            // 十秒上下猛折一阵
            const past = this.trail.at(-3), lost = past ? past[f] - s.troops[f] : 0;
            if (lost >= Math.max(700, s.initial[f] * 0.07) && this.cooled('heavy', 35_000) && this.cooled('status', 8000)) {
                shout('heavy', this.liveOf('heavy', HEAVY, TONE.tense, own, cnTroops(lost)), 5.9, 5, () => true);
            }
        }
        const w = r.walls, was = q.walls, city = s.city?.name;
        if (!w || !was || !city) return;
        if (!s.gate && w.gate > 0) {
            if (w.gate < 0.3 && this.once('gateLow')) { this.done.add('gateHurt'); shout('siegeTalk', this.liveOf('gateLow', GATE_LOW, TONE.tense, city, b), 6.9, 6, n => !!n.walls && n.walls.gate > 0); }
            else if (w.gate < 0.66 && this.once('gateHurt')) shout('siegeTalk', this.liveOf('gateHurt', GATE_HURT, TONE.plain, city, b), 6.2, 7, n => !!n.walls && n.walls.gate > 0);
        }
        if (w.towers < was.towers && this.cooled('tower', 15_000)) {
            shout('tower', w.towers ? this.liveOf('towerDown', TOWER_DOWN, TONE.breach, city, cnInt(w.towers)) : this.liveOf('towerNone', TOWER_NONE, TONE.breach, city), 6.4, 5, n => n.walls?.towers === w.towers);
        }
    }

    /** 仗打得快，换将、用计的军情一件接一件：每隔十几秒，总要插一句眼前谁在打谁 */
    private watchSight(s: MeleeLive): void {
        if (!s.report || !s.blooded || s.over || !this.cooled('sightSaid', this.climax ? 11_000 : 15_000) || !this.cooled('sightTry', 5000)) return;
        if (this.queue.some(l => l.kind && FIELD_SIGHTS.has(l.kind))) return;
        this.at.set('sightTry', this.now());
        const kinds = this.climax ? [['loss', () => this.aboutLoss(s)] as Kind] : this.mix<Kind>([['wings', () => this.aboutWings(s)], ['push', () => this.aboutPush(s)], ['walls', () => this.aboutWalls(s)], ['slain', () => this.aboutSlain(s)], ['loss', () => this.aboutLoss(s)]]);
        kinds.splice(this.cooled('clashSaid', 25_000) ? 0 : 2, 0, ['clash', () => this.aboutClash(s)]);
        for (const [kind, make] of kinds) {
            const got = make();
            if (!got) continue;
            this.push(got.text, got.tone, 6.5, 10, 'fight', { kind });   // 念之前会再看一眼，等得起
            return;
        }
    }

    /** 眼看只剩最后几百人 */
    private watchLast(s: MeleeLive): void {
        const f = s.blooded ? this.lostSide(s) : null;
        if (f === null || this.queue.some(l => l.last)) return;
        // 拖得久了才再报一句
        if (!this.once('last') && (this.speaking || this.now() - this.heardAt < LAST_CALL_MS)) return;
        const form = this.say('last', LAST_MEN), own = this.side(s, f), foe = this.side(s, other(f));
        this.push(() => this.live && this.lostSide(this.live) === f ? form(own, cnTroops(this.live.troops[f]), foe) : null, TONE.brink, 8.2, 9, 'fight', { kind: 'event', last: true });
    }

    /** 败局已定的是哪一方 */
    private lostSide(s: MeleeLive): Side | null {
        const f = losingSide(s.troops, Math.min(...s.initial));
        return s.over ? null : f;
    }

    private watchFleet(p: MeleeLive, s: MeleeLive): void {
        const w = s.fleet!, was = p.fleet!, a = this.side(s, s.mine), b = this.side(s, other(s.mine));
        if (w.phase !== was.phase && this.once(`phase${w.phase}`)) {
            if (w.phase === 'exchange') this.push(this.say('exchange', [
                `两家船队已入射程，箭矢往来如雨！`,
                `船头渐近，${a}与${b}隔水对射！`,
            ]), TONE.enter, 7.5, 9, 'fight');
            else if (w.phase === 'melee' && !w.locked) this.push(this.say('meleeHull', [
                `两家船队已挤到一处，船头碰着船头，水面上杀声四起！`,
                `箭雨未歇，${a}与${b}的战船已逼到眼前，近战就此打响！`,
            ]), TONE.tense, 7.5, 9, 'fight');
            else if (w.phase === 'melee') this.push(this.say('melee', [
                `船舷相撞，两军跳帮接战，水面上杀作一团！`,
                `${a}与${b}的战船绞在一处，短兵相接！`,
            ]), TONE.tense, 7.5, 9, 'fight');
        }
        for (const f of [0, 1] as const) {
            if (w.flagDown[f] && !was.flagDown[f] && this.once(`flag${f}`)) this.push(this.say('flag', [
                `${this.side(s, f)}旗舰已失，全军为之一震！`,
                `哨船来报，${this.side(s, f)}的旗舰没了，船队顿时失了号令！`,
            ]), TONE.breach, 9, 10, 'fight');
        }
        if (w.broken != null && was.broken == null && this.once('broken')) {
            this.push(this.say('fleetBroken', FLEET_BROKEN)(this.side(s, w.broken), this.side(s, other(w.broken))), TONE.breach, 8.6, 9, 'fight', { kind: 'event' });
        }
        for (const f of [0, 1] as const) {
            const own = this.side(s, f), foe = this.side(s, other(f));
            if (w.rams && was.rams && w.rams[f] > was.rams[f] && this.cooled('ram', 18_000)) {
                this.at.set('ram', this.now());
                const got = this.liveOf('ram', SHIP_RAM, TONE.breach, own, foe);
                if (got) this.push(got.text, got.tone, 6.9, 5, 'fight', { kind: 'event' });
            }
            if (w.taken && was.taken && w.taken[f] > was.taken[f] && this.cooled('taken', 12_000)) {
                this.at.set('taken', this.now());
                const got = this.liveOf('taken', SHIP_TAKEN, TONE.breach, own, foe);
                if (got) this.push(got.text, got.tone, 6.8, 6, 'fight', { kind: 'event' });
            }
            if (w.sunk && was.sunk && w.sunk[f] > was.sunk[f] && w.ships[f] > 0 && this.cooled('sunk', 14_000)) {
                this.at.set('sunk', this.now());
                const form = this.say('sunk', SHIP_LOST);
                this.push(() => this.live?.fleet && this.live.fleet.ships[f] > 0 ? form(own, cnInt(this.live.fleet.ships[f])) : null, TONE.tense, 6.2, 6, 'fight', { kind: 'event' });
            }
        }
        if (w.upwind !== null && was.upwind !== null && w.upwind !== was.upwind && this.cooled('wind', 30_000)) {
            this.at.set('wind', this.now());
            this.push(this.say('wind', [
                `风向忽转，如今是${this.side(s, w.upwind)}占了上风头！`,
                `天公作怪，风头一变，${this.side(s, w.upwind)}顺风而下！`,
            ]), TONE.plain, 6, 8, 'fight');
        }
    }

    private watchSky(p: MeleeLive, s: MeleeLive): void {
        if (s.sea) {
            const got = s.weather ? this.once(`sky${s.weather}`) ? this.fleetSky(s) : null
                : p.weather && this.once('skyClear') ? this.spare('fleetClear', FLEET_CLEAR, '写景', TONE.story) : null;
            // 开战头一阵要紧的话多，天气等得起；轮到它时天已变了就不念
            if (got) this.push(() => this.live?.weather !== s.weather ? null : typeof got.text === 'string' ? got.text : got.text(), got.tone, 6, 40, 'fight', { mark: got.mark, way: got.way });
            return;
        }
        if (!s.weather || !this.once(`sky${s.weather}`)) return;
        const text = this.fresh(SKY[s.weather].open, COOL_SKY_MS);
        if (text) this.push(text, TONE.story, 5, 20, 'fight', { mark: text });
    }

    private fleetSky(s: MeleeLive): Talk | null {
        const book = s.weather && FLEET_SKY[s.weather];
        if (book) this.at.set('skyHit', this.now());
        return book ? this.spare('fleetSky', book, '写景', TONE.story) : null;
    }

    // ── 闲话 ──

    private filler(): Line | null {
        const v = this.view;
        if (!v) return null;
        const scope = this.scope;
        const kinds: Kind[] = scope === 'road' ? this.roadTalk(v) : v.live ? this.fieldTalk(v.live) : this.clashTalk(v);
        // 激战时尊重 fieldTalk 排好的先后（战况优先、不连讲掌故）；路上掌故与别的讲法穿插着来，掌故不连讲三段
        if (!v.live) {
            const loreFirst = this.loreRun === 0 && this.sinceLore >= 1 && this.rnd() < 0.45;
            // 写对面、比强弱、卖关子，一个去处只有一回，一半时候让它们先说
            const ahead = this.rnd() < 0.5;
            const soloRoad = !v.host && !v.live && !v.fighting, straight = soloRoad && this.rnd() < 0.25 ? -2 : 0;   // 往哪走、走了多远，隔一阵也直说一句
            const pushAhead = (way: Way): number => soloRoad ? (way === '直叙' ? straight : way === '插话' || way === '两头' || way === '扣子' ? -2 : 0)
                : (ahead && (way === '两头' || way === '扣子') ? way === '扣子' ? -6 : -3 : 0);
            const rank = ([kind, , way]: Kind): number => (way ? pushAhead(way) : 0) + Number(LORE_KINDS.has(kind) !== loreFirst) * 8 + Number(kind === this.lastKind) * 4
                - Number(SIGHT_KINDS.has(kind)) * 2 + (this.recentKinds.lastIndexOf(kind) + 1) + (way ? (this.recentWays.lastIndexOf(way) + 1) * (this.recentWays.every(w => w === way) ? 5 : 1) : 0);
            kinds.sort((x, y) => rank(x) - rank(y));
        }
        // 路上刚连着两句同一种讲法，这一句先找别的；没有别的再用它。过河、出林这些当场的事都是写景，上一句写过景，闲话就先让开
        let held: { kind: string; got: Talk } | null = null;
        const run = !v.live && this.recentWays.length === 2 && this.recentWays[0] === this.recentWays[1] ? this.recentWays[0]
            : !v.live && this.recentWays[this.recentWays.length - 1] === '写景' ? '写景' : null;
        for (const [kind, make] of [...kinds, ['', () => held?.got ?? null] as Kind]) {
            const got = make();
            if (!got) continue;
            if (run && kind && got.way === run) { held ??= { kind, got }; continue; }
            this.lastKind = kind || held!.kind;
            this.lastWasLore = LORE_KINDS.has(this.lastKind);
            this.loreRun = this.lastWasLore ? this.loreRun + 1 : 0;
            this.sinceLore = this.lastWasLore ? 0 : this.sinceLore + 1;
            this.recentKinds = [...this.recentKinds.slice(-3), this.lastKind];
            const now = this.now();
            return { ...got, kind: this.lastKind, prio: 0, scope, from: now, until: now + 5000 };
        }
        // 该讲的都讲过了：长路漫漫，说说沿途四野的地方
        if (scope === 'road' && v.host) for (const c of v.around) {
            const fact = this.fresh(cityTales(c, this.factionName));
            if (!fact) continue;
            const now = this.now(), n = c.name;
            this.loreRun++;
            return { tone: TONE.story, mark: fact, way: '直叙', kind: 'around', prio: 0, scope, from: now, until: now + 5000, text: this.say('around', [
                `长路漫漫，望见旁侧有处要地唤作${n}，${fact}。`,
                `放眼四野，那一带便是${n}，${fact}。`,
                `征途无事，且表道旁${n}，${fact}。`,
                `马鞍上闲话一笔，那厢的${n}，${fact}。`,
                `大军行处，侧畔隐约可见${n}，${fact}。`,
                `行色匆匆间，已近${n}地界。这${n}，${fact}。`,
                `顺道一提，附近有处${n}，${fact}。`,
                `这一带另有要地唤作${n}，${fact}。`,
            ]) };
        }
        return null;
    }

    /** 打乱先后，每次不同 */
    private mix<T>(list: readonly T[]): T[] {
        const out = [...list];
        for (let i = out.length - 1; i > 0; i--) {
            const j = Math.floor(this.rnd() * (i + 1));
            [out[i], out[j]] = [out[j], out[i]];
        }
        return out;
    }

    private firstTale(ids: readonly string[]): Talk | null {
        for (const id of ids) {
            const t = this.aboutGeneral(id);
            if (t) return t;
        }
        return null;
    }

    private roadTalk(v: MeleeView): Kind[] {
        const h = v.host, c = v.goal?.city ?? v.seek?.city, a = v.goal?.army;
        if (!h) {
            // 单人行军：山川、河流、奇观与脚下风物为主；要去寻谁、还有多少路，只作行路的引子。历史掌故留给随军。
            return this.mix([
                ['scene', () => this.riderScene(v), '写景'],
                ['distance', () => this.aboutDistance(v), '设问'],
                ['soloAside', () => this.soloAside(v), '插话'],
                ['soloHook', () => this.soloHook(v), '扣子'],
                ...this.scenerySights(v),
            ]);
        }
        const foes = a?.generals ?? (c && c.factionId !== h.factionId ? c.guards : []);
        const foe = a ?? (c && c.factionId !== h.factionId ? this.foeOf(c, h) : null);
        return this.mix([
            ['own', () => this.firstTale(h.generals)],
            ['foe', () => this.firstTale(foes)],
            ['faction', () => this.aboutFaction(h.factionId, h.factionName) ?? this.aboutFaction(foe?.factionId, foe?.factionName)],
            ['foeFaction', () => this.aboutFaction(foe?.factionId, foe?.factionName)],
            ['city', () => this.aboutCity(c)],
            ['pair', () => foe?.factionName ? this.aboutPair(h.generals, foes, h.factionName, foe.factionName, [h.factionId, foe.factionId]) : null],
            ['capital', () => this.aboutCapital(v)],
            ['tally', () => this.aboutTally(h), '直叙'],
            ['across', () => this.aboutAcross(v, h), '两头'],
            ['compare', () => this.aboutOdds(v, h), '两头'],
            ['distance', () => this.aboutDistance(v), '设问'],
            ['hook', () => this.roadHook(v, h), '扣子'],
            ['book', () => this.roadBook(v, h), '插话'],
            ...this.warSights(v),
        ]);
    }

    // ── 路上的实况：单人看山川风物，随军看行程、左近城池与别军 ──

    private scenerySights(v: MeleeView): Kind[] {
        if (!v.march) return [];
        return [
            ['pace', () => this.aboutPace(v), '直叙'],
            ['land', () => this.landSight(v), '写景'],
            ['tree', () => this.treeSight(v), '写景'],
            ['beast', () => this.beastSight(v), '写景'],
            ['field', () => this.fieldSight(v), '写景'],
            ['trade', () => this.tradeSight(v), '写景'],
            ['river', () => this.riverSight(v), '写景'],
            ['sky', () => this.skySight(v), '写景'],
        ];
    }

    private warSights(v: MeleeView): Kind[] {
        if (!v.march) return [];
        return [
            ['pace', () => this.aboutPace(v), '直叙'],
            ['town', () => this.aboutTown(v), '直叙'],
            ['neighbor', () => this.aboutNeighbor(v), '借口'],
        ];
    }

    private walker(v: MeleeView): string { return v.host ? this.hostName(v.host) : '这一骑'; }

    /** 挑出眼下说得的句子：一人一骑不说成队伍，大队人马不说成一个人，海上不说车马 */
    private sight(key: string, texts: readonly string[], v: MeleeView, place = ''): Talk | null {
        const fit = texts.filter(t => !(v.host ? LONE.test(t) : MANY.test(t) || ARMY_WORDS.test(t)) && !(v.march!.sea && LAND_WORDS.test(t)));
        const got = fit.length ? this.spare(key, fit, null, TONE.story, this.walker(v), place) : null;
        // 单人赶路：「这一骑的坐骑」「这一骑脚下」不成话
        if (got && !v.host && typeof got.text === 'string') got.text = got.text.replace(/这一骑的?(坐骑|脚下|脚步)/g, '$1').replace(/这一骑的快马/g, '这匹快马').replace(/这一骑的脚印/g, '一行脚印');
        return got;
    }

    private landSight(v: MeleeView): Talk | null {
        const m = v.march!, L = LAND_SCENES;
        if (m.sea) return m.coast === undefined ? null : this.sight('sea', m.coast ? SEA_COAST : SEA_OPEN, v);
        if (!m.land) return null;
        const high = (m.elev ?? 0) >= 2500;
        if (m.coast && this.rnd() < 0.5) return this.sight('land', L.coast, v);
        return this.sight('land', high && this.rnd() < 0.5 ? L.high : m.land === 'mountain' ? L.mountain : m.wood === 'open' && !m.crop ? [...L.plain, ...L.bare] : L.plain, v);
    }

    private treeSight(v: MeleeView): Talk | null {
        const m = v.march!;
        for (const t of this.mix(m.trees ?? [])) {
            if (t === '密林' && m.wood !== 'deep') continue;
            const book = TREE_SCENES[t], got = this.sight('tree', [...book.any ?? [], ...book[m.season] ?? []], v);
            if (got) return got;
        }
        return null;
    }

    private beastSight(v: MeleeView): Talk | null {
        const m = v.march!, pool = m.beasts ?? [];
        // 照当地多寡抽，抽到说过的再抽几回
        for (let i = 0; i < 6 && pool.length; i++) {
            const sp = pool[Math.floor(this.rnd() * pool.length)];
            const got = m.season === 3 && WINTER_AWAY.has(sp) ? null : this.sight('beast', BEASTS[sp] ?? [], v);
            if (got) return got;
        }
        return null;
    }

    private fieldSight(v: MeleeView): Talk | null {
        const m = v.march!;
        return m.crop ? this.sight('crop', CROP_SCENES[m.crop][m.season], v) : null;
    }

    private tradeSight(v: MeleeView): Talk | null {
        const t = v.march!.trade;
        return t ? this.sight('trade', TRADE_SCENES[t.kind], v, t.city) : null;
    }

    private riverSight(v: MeleeView): Talk | null {
        const r = v.march!.river;
        if (!r || !this.cooled(`along${r}`, 200_000)) return null;
        const got = this.sight('along', RIVER_ALONG, v, r);
        if (got) this.at.set(`along${r}`, this.now());
        return got;
    }

    private skySight(v: MeleeView): Talk | null {
        const m = v.march!;
        if (!m.sky || !this.cooled('roadSky', 35_000)) return null;
        const book = m.sea ? SEA_SKY[m.sky] : ROAD_SKY[m.sky], got = book ? this.sight('sky', book.still, v) : null;
        if (got) this.at.set('roadSky', this.now());
        return got;
    }

    /** 走到哪了：过半、将到、朝哪边走 */
    private aboutPace(v: MeleeView): Talk | null {
        const m = v.march!, c = v.goal?.city ?? v.seek?.city, left = m.leftKm;
        if (!c || left == null || !this.cooled('pace', 40_000)) return null;
        const key = `${this.hostId}${this.goalKey}${this.seekKey}`;
        if (this.trip?.key !== key) this.trip = { key, km: left };
        const H = this.walker(v), d = li(left), total = this.trip.km, mark = (k: string) => `${k}:${key}`;
        let got: Talk | null = null;
        if (v.host && total > 100 && left < 50 && left > 12 && this.fresh([mark('close')])) got = { ...this.tell('close', CLOSE_FORMS, c.name, H, d), tone: TONE.tease, mark: mark('close') };
        else if (total > 160 && left < total * 0.5 && left >= 50 && this.fresh([mark('half')])) got = { ...this.tell('half', HALF_FORMS, c.name, H, d), tone: TONE.plain, mark: mark('half') };
        else if (m.heading && left >= 50 && this.cooled('distance', 110_000)) got = { ...this.tell('heading', HEADING_FORMS, H, m.heading, c.name, d), tone: TONE.plain };
        if (!got) return null;
        this.at.set('pace', this.now());
        this.at.set('distance', this.now());
        return got;
    }

    /** 左近的城眼下在谁手里 */
    private aboutTown(v: MeleeView): Talk | null {
        const h = v.host;
        if (!h) return null;
        const skip = v.goal?.city?.id;
        for (const c of v.around) {
            if (c.km === undefined || !c.bearing || c.km > 75 || c.km < 5 || c.id === skip) continue;
            const mark = `town:${c.id}`;
            if (!this.fresh([mark])) continue;
            const d = li(c.km), n = cnTroops(c.troops ?? 0), H = this.walker(v);
            if (c.factionName && (c.troops ?? 0) < 100) continue;
            const got = !c.factionName ? this.tell('townFree', TOWN_FREE, c.name, c.bearing, d)
                : c.factionId === h.factionId ? this.tell('townOwn', TOWN_OWN, c.name, n, c.bearing, d)
                    : this.tell('town', TOWN_FORMS, c.name, fac(c.factionName), n, c.bearing, d, H);
            return { ...got, tone: TONE.plain, mark };
        }
        return null;
    }

    /** 左近还有谁的人马 */
    private aboutNeighbor(v: MeleeView): Talk | null {
        if (!v.host) return null;
        for (const o of v.others ?? []) {
            const y = realName(o.army.generals[0] ?? '');
            if (!y || o.army.troops < 500 || !this.cooled(`nb${o.army.id}`, 150_000)) continue;
            this.at.set(`nb${o.army.id}`, this.now());
            return { ...this.tellNeighbor(v.host, o, y), tone: TONE.plain };
        }
        return null;
    }

    private tellNeighbor(h: MeleeArmy, o: MeleeNeighbor, y: string): { text: string; way: Way } {
        const f = fac(o.army.factionName), n = cnTroops(o.army.troops), d = li(o.km), H = this.hostName(h);
        if (o.army.factionId === h.factionId) return this.tell('nbOwn', NEIGHBOR_OWN, y, n, o.bearing, d);
        return o.fighting ? this.tell('nbFight', NEIGHBOR_FIGHT, y, f, n, o.bearing, d, H)
            : o.closing && o.km < 60 ? this.tell('nbClose', NEIGHBOR_CLOSE, y, f, n, o.bearing, d, H) : this.tell('nb', NEIGHBOR_FORMS, y, f, n, o.bearing, d, H);
    }

    /** 某一项实况真变了，返回变之前是什么；晃一下又回去的不算，头一回看见的也不算 */
    private settle(key: string, val: string | null | undefined, holdMs: number): string | null {
        if (val == null) return null;
        const now = this.now(), s = this.road.get(key);
        if (!s) { this.road.set(key, { val, next: val, since: now }); return null; }
        if (val === s.val) { s.next = val; return null; }
        if (val !== s.next) { s.next = val; s.since = now; }
        if (now - s.since < holdMs) return null;
        const was = s.val;
        s.val = val;
        return was;
    }

    /** 路上真遇着的事，当场报：上船、登岸、进山、入林、渡河、变天、有人马逼近 */
    private watchRoad(v: MeleeView): void {
        const m = v.march;
        if (!m || v.live || v.fighting) { this.road.clear(); return; }
        const report = (key: string, ms: number, texts: readonly string[] | undefined, prio: number, ttl = 7, place = ''): void => {
            if (!texts || !this.cooled(key, ms)) return;
            const got = this.sight(place ? 'crossed' : key, texts, v, place);
            if (!got) return;
            this.at.set(key, this.now());
            this.push(got.text, got.tone, prio, ttl, 'road', { way: got.way, mark: got.mark, kind: 'event' });
        };
        const T = TURN_SCENES;
        if (this.settle('sea', m.sea ? 'sea' : 'land', 1500)) report('shore', 25_000, m.sea ? T.aboard : T.ashore, 5.7);
        if (!m.sea) {
            if (this.settle('land', m.land, 5000)) report('ground', 50_000, T[m.land!], 5.2);
            if (this.settle('wood', m.wood && (m.wood === 'deep' ? 'deep' : 'open'), 5000)) report('woods', 60_000, m.wood === 'deep' ? T.woodIn : T.woodOut, 5.1);
            if (m.crossed) report(`crossed${m.crossed}`, 240_000, RIVER_CROSSED, 5.6, 7, m.crossed);
        }
        if (m.sky !== undefined) {
            const was = this.settle('sky', m.sky ?? 'clear', 2500), book = m.sea ? SEA_SKY : ROAD_SKY;
            if (was) report(m.sky ? 'skyOn' : 'skyOff', 30_000, m.sky ? book[m.sky]?.on : book[was as WeatherKind]?.off, 5.4);
            if (was && m.sky) this.at.set('roadSky', this.now());
        }
        const near = v.host && v.others?.find(o => o.army.factionId !== v.host!.factionId && o.closing && !o.fighting && o.km <= 45 && o.army.troops >= 1000);
        const y = near ? realName(near.army.generals[0] ?? '') : null;
        if (near && y && this.cooled('met', 45_000) && this.cooled(`met${near.army.id}`, 240_000)) {
            for (const k of ['met', `met${near.army.id}`, `nb${near.army.id}`]) this.at.set(k, this.now());
            const got = this.tellNeighbor(v.host!, near, y);
            this.push(got.text, TONE.tease, 5.3, 6, 'road', { way: got.way, kind: 'event' });
        }
    }

    // ── 赶路的慢笔：写景、两头、路程、扣子、兵书 ──

    /** 同一个去处只说一回的话 */
    private perGoal(kind: string, make: () => { text: string; way: Way }, tone: Tone = TONE.story): Talk | null {
        const mark = `${kind}:${this.hostId}${this.goalKey}`;
        return this.fresh([mark]) ? { ...make(), tone, mark } : null;
    }

    private riderScene(v: MeleeView): Talk | null {
        const g = v.seek && realName(v.seek.generalId);
        if (!g || !v.march) return null;
        return this.spare(v.march.sea ? 'riderSea' : 'rider', v.march.sea ? RIDER_SEA : RIDER_SCENES, '写景', TONE.story, g);
    }

    /** 单人路上的说书腔：不添事实，只把眼前山水换一种讲法 */
    private soloAside(v: MeleeView): Talk | null {
        return v.seek && v.march ? this.spare('soloAside', SOLO_ASIDES, '插话') : null;
    }

    private soloHook(v: MeleeView): Talk | null {
        return v.seek && v.march ? this.spare('soloHook', SOLO_HOOKS, '扣子', TONE.tease) : null;
    }

    /** 话分两头，说说对面 */
    private aboutAcross(v: MeleeView, h: MeleeArmy): Talk | null {
        const c = v.goal?.city, a = v.goal?.army;
        if (a) {
            const y = realName(a.generals[0] ?? '');
            return y ? this.perGoal('across', () => this.tell('acrossArmy', ACROSS_ARMY, y, fac(a.factionName), cnTroops(a.troops), this.hostName(h))) : null;
        }
        if (!c || !c.factionName || c.factionId === h.factionId || !c.troops || c.troops < 500) return null;
        const y = c.guards.map(id => realName(id)).find(Boolean), n = cnTroops(c.troops), at = c.pass ? '关上' : '城中';
        return this.perGoal('across', () => y ? this.tell('across', ACROSS_CITY, c.name, y, n, at, this.hostName(h), fac(this.foeOf(c, h).factionName!))
            : this.tell('acrossBare', ACROSS_BARE, c.name, n, at));
    }

    /** 两军人马相较，三势与开战时同一把尺 */
    private aboutOdds(v: MeleeView, h: MeleeArmy): Talk | null {
        const c = v.goal?.city, a = v.goal?.army;
        const foe = a ? a.troops : c && c.factionId !== h.factionId ? c.troops : 0;
        if (!foe || foe < 500) return null;
        const r = h.troops / foe, ju: Ju = r > 1.5 ? 'advantage' : r < 0.67 ? 'disadvantage' : 'balance';
        return this.perGoal('odds', () => this.tell(`odds${ju}`, COMPARE_FORMS[ju], this.hostName(h), cnTroops(h.troops), a ? fac(a.factionName) : `${c!.name}守军`, cnTroops(foe)), TONE.tease);
    }

    private aboutDistance(v: MeleeView): Talk | null {
        const c = v.goal?.city ?? v.seek?.city, km = v.march?.leftKm;
        if (!c || km == null || km < 60 || !this.cooled('distance', 200_000)) return null;
        this.at.set('distance', this.now());
        return { ...this.tell('distance', DISTANCE_FORMS, c.name, li(km), v.host ? this.hostName(v.host) : '这一骑'), tone: TONE.plain };
    }

    private roadHook(v: MeleeView, h: MeleeArmy): Talk | null {
        const c = v.goal?.city, a = v.goal?.army, x = realName(h.generals[0] ?? '');
        const y = (a ? a.generals : c && c.factionId !== h.factionId ? c.guards : []).map(id => realName(id)).find(Boolean);
        if (!x || !y || x === y) return null;
        return this.perGoal('hook', () => {
            const title = titleLines(x, y, a ? null : c!.name);
            if (title.length && this.rnd() < 0.6) return { text: this.say('title', title), way: '扣子' };
            return a ? this.tell('hookArmy', HOOK_ARMY, x, y) : this.tell('hookCity', HOOK_CITY, x, y, c!.name);
        }, TONE.tease);
    }

    private roadBook(v: MeleeView, h: MeleeArmy): Talk | null {
        if (!v.march || !this.cooled('book', 150_000)) return null;
        const c = v.goal?.city, H = this.hostName(h);
        // 随着谁走，先想起谁说过的话
        const own = realName(h.generals[0] ?? '') && this.spare('words', GENERAL_WORDS[h.generals[0]]?.any ?? [], '插话', TONE.record);
        if (own) {
            this.at.set('book', this.now());
            return own;
        }
        const siege = !!c?.factionId && c.factionId !== h.factionId;
        const got = siege && this.rnd() < 0.4 && this.spare('siegeBook', warBooksOf(h.factionId, 'siege'), '插话', TONE.record, c.name) || this.spare('roadBook', warBooksOf(h.factionId, 'road'), '插话', TONE.record, H);
        if (got) this.at.set('book', this.now());
        return got;
    }

    private aboutCapital(v: MeleeView): Talk | null {
        const c = v.capital, h = v.host;
        if (!c || !h) return null;
        const fact = this.fresh(cityTales(c, this.factionName));
        if (!fact) return null;
        const F = fac(h.factionName), n = c.name;
        return { ...this.tell('capital', CAPITAL_FORMS, F, n, fact), tone: TONE.story, mark: fact };
    }

    private aboutTally(h: MeleeArmy): Talk | null {
        if (!this.cooled('tally', 240_000) || this.now() - this.hostSince < 90_000) return null;
        this.at.set('tally', this.now());
        const t = this.tally, F = fac(h.factionName), men = cnTroops(h.troops);
        return { tone: TONE.plain, text: t.fights ? this.say('tally', [
            `点一点家底，${F}这一路已历${cnInt(t.fights)}仗，军中尚有${men}人。`,
            `自相随以来，打过${cnInt(t.fights)}仗${t.cities ? `，夺下${cnInt(t.cities)}城` : ''}，眼下还有${men}人。`,
        ]) : this.say('tallyNew', [
            `${F}这一路，眼下共有${men}人，还不曾开过张。`,
            `全军${men}人，一路晓行夜宿，且待阵前见真章。`,
        ]) };
    }

    /** 没进战场画面、只在大地图上打的仗 */
    private clashTalk(v: MeleeView): Kind[] {
        const h = v.host, c = v.goal?.city, a = v.goal?.army;
        if (!h) return [];
        return this.mix([
            ['foe', () => this.firstTale(a?.generals ?? c?.guards ?? [])],
            ['own', () => this.firstTale(h.generals)],
            ['city', () => this.aboutCity(c)],
            ['far', () => {
                const b = a?.factionName ?? (c && this.foeOf(c, h).factionName), A = fac(h.factionName);
                if (!b || b === h.factionName) return null;
                return a ? this.spareOf('farField', FAR_FIELD, '写景', TONE.tense, A, fac(b)) : this.spareOf('farWall', FAR_WALL, '写景', TONE.tense, A, fac(b), c!.name);
            }, '写景'],
        ]);
    }

    private fieldTalk(s: MeleeLive): Kind[] {
        if (s.over || s.deployLeft > 0 || s.closing || this.lostSide(s) !== null) return [];   // 败局已定的那句见 watchLast
        // 决战到了最后几百人，说完一句就静下来等结果；僵住了再接着说
        if (this.climax && Math.min(...s.troops) < 400 && this.now() - this.heardAt < 6000) return [];
        if (this.climax) return [['climax', () => (this.rnd() < 0.45 ? this.aboutClash(s) ?? this.aboutLoss(s) : null) ?? this.climaxLine(s)]];
        const status: Kind = ['status', () => this.aboutStatus(s)];
        // 两家都只剩几百人、还分不出：不讲古、不远看，谁还在打谁、还剩多少，照实报
        if (Math.min(...s.troops) < 800) return [['clash', () => this.aboutClash(s)], ['guard', () => this.aboutGuard(s)], ['loss', () => this.aboutLoss(s)], status];
        const m = s.mine, e = other(m);
        const onField = (f: Side) => [s.lead[f], ...s.lineup[f].slice(0, s.out[f])].filter((id): id is string => !!id && !s.fallen[f].includes(id));
        const decisive = Math.min(...s.troops) < 4000;
        const liveKinds: Kind[] = this.mix<Kind>([
            ['clash', () => this.aboutClash(s)],
            ['corpsLeft', () => this.aboutCorpsLeft(s)],
            ['wings', () => this.aboutWings(s)],
            ['push', () => this.aboutPush(s)],
            ['slain', () => this.aboutSlain(s)],
            ['loss', () => this.aboutLoss(s)],
            ['guard', () => this.aboutGuard(s)],
            ['walls', () => this.aboutWalls(s)],
            ['fleet', () => this.aboutFleet(s)],
            ['hero', () => this.aboutHero(s)],
            ['skillEffect', () => this.aboutSkillEffect(s)],
            ['siege', () => this.aboutSiege(s)],
            ['arms', () => this.aboutArms(s)],
            ['corps', () => this.aboutCorps(s)],
            ['reserve', () => this.aboutReserve(s)],
            ['sky', () => this.aboutSky(s)],
            ['far', () => this.farSight(s), '写景'],
            ['close', () => this.closeUp(s), '写景'],
            ['words', () => this.fightWords(s), '插话'],
            ['book', () => this.fightBook(s), '插话'],
            ['remark', () => this.fightRemark(s), '插话'],
            ['hook', () => this.fightHook(s), '扣子'],
        ]);
        // 数得出来的实况在先，远看近看、兵书评话三句里插一句
        const sceneFirst = !FIGHT_SCENES.has(this.lastKind) && this.rnd() < 0.3;
        const rank = ([kind, , way]: Kind): number => Number(FIGHT_SCENES.has(kind) !== sceneFirst) * 6 + Number(kind === this.lastKind) * 4 - Number(kind === 'clash') * 3 - Number(kind === 'words') * 3
            + this.recentKinds.lastIndexOf(kind) + 1 + (way ? this.recentWays.lastIndexOf(way) + 1 : 0);
        liveKinds.sort((x, y) => rank(x) - rank(y));
        // 快分胜负了，只报战况，不讲古
        if (decisive) return [status, ...liveKinds];
        const loreKinds: Kind[] = this.mix<Kind>([
            ['own', () => this.firstTale(onField(m))],
            ['foe', () => this.firstTale(onField(e))],
            // 两家旧怨一场只提一回，接连几句「昔年某某之战」听着就是重复
            ['pair', () => {
                if (this.done.has('pair')) return null;
                const pair = this.aboutPair(s.lineup[m], s.lineup[e], s.names[m], s.names[e], [s.factionIds[m], s.factionIds[e]]);
                if (pair) this.done.add('pair');
                return pair;
            }],
            ['faction', () => this.aboutFaction(s.factionIds[e], s.names[e]) ?? this.aboutFaction(s.factionIds[m], s.names[m])],
            ['city', () => {
                const c = this.view?.goal?.city;
                return s.city && c?.id === s.city.id ? this.aboutCity(c) : null;
            }],
        ]);
        // 超过二十六秒没报过兵力或消长，先把战况放最前；刚讲过掌故，下一句必先讲现场实况，绝不连讲几段古。
        const statusDue = s.blooded && this.cooled('status', 26_000);
        const liveFirst = this.sinceLore < 4 || this.rnd() < 0.6;
        return statusDue
            ? [status, ...liveKinds, ...loreKinds]
            : liveFirst ? [...liveKinds, status, ...loreKinds] : [...loreKinds, status, ...liveKinds];
    }

    // ── 交锋的快笔：远看、近看、引兵书、夹评、扣子 ──

    private farSight(s: MeleeLive): Talk | null {
        if (!s.blooded || !this.cooled('far', 40_000)) return null;
        const a = this.side(s, 0), b = this.side(s, 1), c = s.city?.name;
        if (s.sea && s.fleet?.phase !== 'melee') return null;
        const got = s.sea ? this.spareOf('farSea', FAR_SEA, '写景', TONE.tense, a, b)
            : c ? this.spareOf(s.gate ? 'farStreet' : 'farWall', s.gate ? FAR_STREET : FAR_WALL, '写景', TONE.tense, a, b, c)
                : this.spareOf('farField', FAR_FIELD, '写景', TONE.tense, a, b);
        if (got) this.at.set('far', this.now());
        return got;
    }

    /** 此刻谁在打谁 */
    private aboutClash(s: MeleeLive): Talk | null {
        if (!s.report || !s.blooded || !this.cooled('clash', this.climax ? 8000 : 11_000)) return null;
        for (const c of this.mix(s.report.clash.slice(0, 6))) {
            const by = CORPS[c.by], on = CORPS[c.on], key = `clash${c.f}${c.by}${c.on}`;
            if (c.men < 250 || !by || !on || !this.cooled(key, 50_000)) continue;
            const kind = clashKind(c.by, c.on);
            const got = this.liveOf(`clash${kind}`, CLASH[kind], this.climax ? TONE.climax : TONE.tense, `${this.side(s, c.f)}${by}`, `${this.side(s, other(c.f))}${on}`);
            if (!got) continue;
            this.at.set('clash', this.now());
            this.at.set(key, this.now());
            // 排队等着念的工夫，那一处也许已经打散了
            const text = got.text as string;
            return { ...got, text: () => this.live && !this.live.over && this.live.report?.clash.some(x => x.f === c.f && x.by === c.by && x.on === c.on && x.men >= 100) ? text : null };
        }
        return null;
    }

    /** 念的时候现数一遍 */
    private counted(make: (r: FieldReport, n: MeleeLive) => string | null): () => string | null {
        return () => this.live?.report && !this.live.over ? make(this.live.report, this.live) : null;
    }

    private aboutCorpsLeft(s: MeleeLive): Talk | null {
        if (!s.report || !s.blooded || !this.cooled('corpsLeft', 38_000)) return null;
        const f = this.say<Side>('corpsLeftSide', [0, 1]), own = this.side(s, f), form = this.say('corpsLeft', CORPS_LEFT);
        const list = (r: FieldReport): string[] => (Object.entries(r.corps[f]) as [LegionRowClass, number][])
            .filter(([c, n]) => CORPS[c] && n >= 200).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([c, n]) => `${CORPS[c]}${cnTroops(n)}人`);
        if (!list(s.report).length) return null;
        this.at.set('corpsLeft', this.now());
        return { tone: TONE.plain, text: this.counted(r => { const l = list(r); return l.length ? form(own, l.join('、')) : null; }) };
    }

    private aboutWings(s: MeleeLive): Talk | null {
        const w = s.report?.wings;
        if (!w || !s.blooded || !this.cooled('wings', 45_000)) return null;
        const [a, b] = [this.side(s, 0), this.side(s, 1)], [l, r] = w;
        const got = l > 0.6 && r < 0.42 ? this.liveOf('wingL', WINGS.left, TONE.plain, a, b) : r > 0.6 && l < 0.42 ? this.liveOf('wingR', WINGS.right, TONE.plain, a, b)
            : Math.min(l, r) > 0.62 ? this.liveOf('wingBoth', WINGS.both, TONE.tense, a, b) : Math.max(l, r) < 0.38 ? this.liveOf('wingBoth', WINGS.both, TONE.tense, b, a) : null;
        if (got) this.at.set('wings', this.now());
        return got;
    }

    /** 战线比初交手时往哪边挪了 */
    private aboutPush(s: MeleeLive): Talk | null {
        const at = s.report?.front;
        if (at == null || this.front0 === null || !s.blooded || !this.cooled('push', 50_000)) return null;
        const moved = at - this.front0;
        if (Math.abs(moved) < 0.06) return null;   // 两军出阵地相隔四五千像素，合两三百像素，一排兵马的纵深
        const w: Side = moved > 0 ? 0 : 1, got = this.liveOf('push', PUSHES, TONE.tense, this.side(s, w), this.side(s, other(w)));
        if (got) this.at.set('push', this.now());
        return got;
    }

    private aboutSlain(s: MeleeLive): Talk | null {
        if (!s.report || !s.blooded || !this.cooled('slain', 50_000)) return null;
        const best = (r: FieldReport, f: Side) => r.slain[f].find(x => x.men >= 800 && realName(x.id));
        const pick = this.say('slainPick', [0, 1, 2]), form = this.say('slain', SLAIN);
        const f: Side = (best(s.report, 0)?.men ?? 0) >= (best(s.report, 1)?.men ?? 0) ? 0 : 1;
        if (!best(s.report, f)) return null;
        this.at.set('slain', this.now());
        return { tone: TONE.plain, text: this.counted((r, n) => {
            const x = best(r, f), y = best(r, other(f));
            if (!x) return null;
            const men = cnTroops(x.men), g = realName(x.id)!;
            return y && pick === 0 ? SLAIN_BOTH[0](g, men, realName(y.id)!, cnTroops(y.men)) : form(this.side(n, f), g, men);
        }) };
    }

    /** 近二十来秒各折了多少 */
    private aboutLoss(s: MeleeLive): Talk | null {
        const past = this.trail.at(-5);
        if (!s.blooded || !past || !this.cooled('loss', 45_000)) return null;
        const lost = [past[0] - s.troops[0], past[1] - s.troops[1]];
        if (Math.min(...lost) < 100 || Math.max(...lost) < 500) return null;
        const f: Side = lost[0] >= lost[1] ? 0 : 1, e = other(f), forms = lost[f] >= lost[e] * 1.6 ? LOSSES : LOSSES_EVEN;
        const got = this.liveOf('loss', forms, this.climax ? TONE.climax : TONE.plain, this.side(s, f), cnTroops(lost[f]), this.side(s, e), cnTroops(lost[e]));
        if (got) this.at.set('loss', this.now());
        return got;
    }

    private aboutGuard(s: MeleeLive): Talk | null {
        if (!s.report || !s.blooded || !this.cooled('guard', 45_000)) return null;
        const f = this.say<Side>('guardSide', [0, 1]), id = s.lead[f], g = id && !s.fallen[f].includes(id) ? realName(id) : null;
        if (!g || s.report.guard[f] < 100) return null;
        this.at.set('guard', this.now());
        const form = this.say('guard', GUARDS), own = this.side(s, f);
        return { tone: TONE.plain, text: this.counted((r, n) => n.lead[f] === id && r.guard[f] > 0 ? form(g, cnTroops(r.guard[f]), own) : null) };
    }

    /** 城门、箭塔、城里 */
    private aboutWalls(s: MeleeLive): Talk | null {
        const w = s.report?.walls, city = s.city?.name;
        if (!w || !city || !s.blooded || !this.cooled('walls', 24_000)) return null;
        const a = this.side(s, 0), b = this.side(s, 1), pool: (() => Talk)[] = [];
        if (!s.gate && w.atGate >= 150) pool.push(() => { const form = this.say('atGate', GATE_WORK); return { tone: TONE.tense, text: this.counted((r, n) => !n.gate && r.walls && r.walls.atGate >= 100 ? form(city, cnTroops(r.walls.atGate), a) : null) }; });
        if (w.towers > 0 && w.underFire >= 200) pool.push(() => { const form = this.say('towers', TOWERS); return { tone: TONE.plain, text: this.counted(r => r.walls?.towers ? form(city, cnInt(r.walls.towers), a) : null) }; });
        if (s.gate && w.inside >= 200) pool.push(() => { const form = this.say('inside', INSIDE); return { tone: TONE.tense, text: this.counted(r => r.walls && r.walls.inside >= 100 ? form(city, cnTroops(r.walls.inside), a, b) : null) }; });
        if (!pool.length) return null;
        this.at.set('walls', this.now());
        return pool[Math.floor(this.rnd() * pool.length)]();
    }

    /** 水面上：接舷、着火、旗舰伤势 */
    private aboutFleet(s: MeleeLive): Talk | null {
        const w = s.fleet;
        if (!w || !s.blooded || !this.cooled('fleet', 14_000)) return null;
        const pool: (() => Talk | null)[] = [];
        if ((w.locked ?? 0) >= 1) pool.push(() => this.liveOf('locked', SHIPS_LOCKED, TONE.tense, cnInt(w.locked!)));
        if (w.upwind !== null && w.phase === 'exchange' && !this.done.has('upwind')) pool.push(() => { this.done.add('upwind'); return this.liveOf('upwind', UPWIND, TONE.plain, this.side(s, w.upwind!)); });
        for (const f of [0, 1] as const) {
            if ((w.afire?.[f] ?? 0) >= 1) pool.push(() => this.liveOf('afire', SHIPS_AFIRE, TONE.tense, this.side(s, f), cnInt(w.afire![f])));
            if (!w.flagDown[f] && (w.flagHp?.[f] ?? 1) < 0.5 && !this.done.has(`flagHurt${f}`)) pool.push(() => { this.done.add(`flagHurt${f}`); return this.liveOf('flagHurt', FLAG_HURT, TONE.tense, this.side(s, f)); });
        }
        for (const make of this.mix(pool)) {
            const got = make();
            if (!got) continue;
            this.at.set('fleet', this.now());
            return got;
        }
        return null;
    }

    private closeUp(s: MeleeLive): Talk | null {
        if (!s.blooded || s.sea || !this.cooled('close', 30_000)) return null;
        for (const f of this.mix<Side>([0, 1])) for (const row of this.mix(s.rows[f])) {
            const corps = CORPS[row], texts = CLOSE_UP[row];
            const got = corps && texts ? this.spare('close', texts, '写景', TONE.tense, `${this.side(s, f)}${corps}`) : null;
            if (!got) continue;
            this.at.set('close', this.now());
            return got;
        }
        return null;
    }

    /** 正领兵的名将自己说过的话，一场只引一句，先引跟着的这一方；路上刚念过的，阵上不再念 */
    private fightWords(s: MeleeLive): Talk | null {
        if (!s.blooded || this.done.has('words')) return null;
        for (const f of [s.mine, other(s.mine)]) {
            const id = s.lead[f], w = id && realName(id) && !s.fallen[f].includes(id) ? GENERAL_WORDS[id] : null;
            if (!w) continue;
            const few = s.troops[f] < s.troops[other(f)] * 0.6;
            const got = few && this.spare('words', w.behind ?? [], '插话', TONE.record) || this.spare('words', [...w.any ?? [], ...w.field ?? []], '插话', TONE.record);
            if (!got) continue;
            this.done.add('words');
            return got;
        }
        return null;
    }

    /** 一场只引一句兵书史诗，引的要合眼下的局势，也要是那一方自家的 */
    private fightBook(s: MeleeLive): Talk | null {
        if (!s.blooded || this.done.has('book')) return null;
        const left = [s.troops[0] / Math.max(1, s.initial[0]), s.troops[1] / Math.max(1, s.initial[1])];
        const less: Side = s.troops[0] < s.troops[1] ? 0 : 1, r = s.troops[less] / Math.max(1, s.troops[other(less)]);
        const cast = ([0, 1] as const).find(f => this.castSnap[f] && this.now() - this.castSnap[f]!.at < 25_000);
        const who = cast === undefined ? null : realName(s.lead[cast] ?? '');
        const pool: [keyof WarBooks, string, Side][] = [];
        // 陆上的开战话说的是脚下的地，水上另有一套
        if (s.sea) pool.push(['sea', '', s.mine], ['sea', '', other(s.mine)]);
        else if (Math.min(...left) > 0.75) pool.push(['early', '', s.mine]);
        if (Math.max(...left) < 0.45) pool.push(['late', '', s.mine]);
        if (r < 0.6) pool.push(['behind', this.side(s, less), less]);
        if (s.city && !s.gate && left[0] < 0.85) pool.push(['wall', s.city.name, 0]);
        if (who) pool.push(['trick', who, cast!]);
        if (s.weather && !s.sea) pool.push(['sky', '', s.mine]);
        for (const [when, name, f] of this.mix(pool)) {
            const got = this.spare('fightBook', warBooksOf(s.factionIds[f], when), '插话', TONE.record, name);
            if (!got) continue;
            this.done.add('book');
            return got;
        }
        return null;
    }

    private fightRemark(s: MeleeLive): Talk | null {
        const more: Side = s.troops[0] >= s.troops[1] ? 0 : 1, less = other(more);
        if (!s.blooded || s.troops[more] < s.troops[less] * 1.8 || this.done.has('remark')) return null;
        const got = this.spareOf('remark', FIGHT_REMARKS, '插话', TONE.tease, this.side(s, more), this.side(s, less));
        if (got) this.done.add('remark');
        return got;
    }

    private fightHook(s: MeleeLive): Talk | null {
        const [x, y] = s.troops;
        if (!s.blooded || Math.max(x, y) > Math.min(x, y) * 1.3 || this.done.has('hook')) return null;
        const got = this.spareOf('fightHook', FIGHT_HOOKS, '扣子', TONE.tease, this.side(s, 0), this.side(s, 1));
        if (got) this.done.add('hook');
        return got;
    }

    /** 高潮里的快节奏短句：隔十秒报一次兵力，其余写交锋张力 */
    private climaxLine(s: MeleeLive): Talk | null {
        const tone = Math.min(...s.troops) < 3000 ? TONE.brink : TONE.climax;
        const a = this.side(s, 0), b = this.side(s, 1);
        const [ga, gb] = [realName(s.lead[0] ?? '') ?? a, realName(s.lead[1] ?? '') ?? b];
        const tally = (): Talk => {
            this.at.set('status', this.now());
            const v = this.say('climaxTally', [0, 1, 2, 3]);
            return { tone, text: () => {
                const n = this.live;
                if (!n || n.over) return null;
                const [p, q] = n.troops, diff = Math.abs(p - q), w: Side = p >= q ? 0 : 1;
                const lead = this.side(n, w), foe = this.side(n, other(w));
                if (!diff) return `两军兵力相等，各余${cnTroops(p)}人！`;
                if (cnTroops(p) === cnTroops(q)) return `两军各剩约${cnTroops(p)}人，胜负悬于一线！`;
                const margin = gapText(diff);
                if (diff > (p + q) * 0.06) return [
                    `${lead}占先，${foe}尚差${margin}人！`,
                    `${foe}还差${margin}人，仍在苦战！`,
                    `${this.side(n, 0)}${cnTroops(p)}，${this.side(n, 1)}${cnTroops(q)}，鏖战正酣！`,
                    `${lead}多出${margin}人，${foe}咬牙苦撑！`,
                ][v];
                return [
                    `${lead}只多${margin}人，胜负未定！`,
                    `${foe}距${lead}只差${margin}人！`,
                    `${this.side(n, 0)}${cnTroops(p)}，${this.side(n, 1)}${cnTroops(q)}，难分高下！`,
                    `两军之差不过${margin}人，谁也不肯松劲！`,
                ][v];
            } };
        };
        if (this.cooled('status', 10_000)) return tally();
        const past = this.trail.at(-2), clash = !!past && past[0] + past[1] > s.troops[0] + s.troops[1];
        const pool = tone === TONE.brink ? [
            `${a}与${b}成败在此一举！`,
            `胜负在呼吸之间，${a}、${b}俱不敢松劲！`,
            `两军皆成强弩之末，且看谁先力竭！`,
            `这一口气，${a}与${b}谁先一松便输！`,
            `是${a}，还是${b}？只在这片刻之间！`,
            `刀已卷刃，人已脱力，${a}与${b}仍不肯退！`,
        ] : clash ? [
            `战鼓愈急，${a}与${b}杀声愈烈！`,
            `旌旗翻卷，${ga}与${gb}两军贴身鏖战！`,
            `你来我往，${ga}与${gb}半步不肯相让！`,
            `鏖战至此，${a}与${b}谁能笑到最后？`,
            `进一步，退半步，${a}与${b}杀得难解难分！`,
            `好一场恶斗！${ga}不退，${gb}也不退！`,
        ] : [
            `此消彼长，且看${a}与${b}谁先力竭！`,
            `孰胜孰负，${a}对${b}仍未可知！`,
            `鼓声催得更急，${a}与${b}都在等对方先露破绽！`,
        ];
        const text = this.say('climaxBeat', pool);
        return { tone, text };
    }

    /** 比较近三十余秒的兵力消长 */
    private aboutMomentum(s: MeleeLive): Talk | null {
        if (this.trail.length < 6 || !this.cooled('momentum', 26_000) || !this.cooled('turn', 10_000)) return null;
        const before = this.trail[0][0] - this.trail[0][1];
        if (Math.abs(s.troops[0] - s.troops[1] - before) < 1000) return null;
        this.at.set('momentum', this.now());
        this.at.set('status', this.now());
        const closeV = this.say('momClose', [0, 1]), widenV = this.say('momWiden', [0, 1]);
        return { tone: TONE.plain, text: () => {
            const n = this.live;
            if (!n || n.over) return null;
            const gap = n.troops[0] - n.troops[1];
            if (Math.abs(gap - before) < 1000) return null;
            const was = Math.abs(before), cur = Math.abs(gap);
            const lead = this.side(n, gap >= 0 ? 0 : 1), foe = this.side(n, gap >= 0 ? 1 : 0);
            const margin = gapText(cur), then = gapText(was);
            if (!gap) return `两军先前相差${then}人，此刻竟已不差一人。`;
            if (before * gap < 0) return `方才${lead}犹落后${then}人，转瞬之间反多出${margin}人！`;
            if (cur < was) return [
                `${foe}连连追近，与${lead}兵力之差已缩至${margin}人。`,
                `${lead}优势渐减，眼下仅比${foe}多出${margin}人。`,
            ][closeV];
            return [
                `${lead}越打优势越大，兵力差已扩至${margin}人。`,
                `此消彼长，${lead}领先之数已增至${margin}人。`,
            ][widenV];
        } };
    }

    private aboutStatus(s: MeleeLive): Talk | null {
        if (!s.blooded || !this.cooled('status', 18_000)) return null;
        const mom = this.aboutMomentum(s);
        if (mom) return mom;
        this.at.set('status', this.now());
        if (s.fleet && this.rnd() < 0.45) {
            const pick = this.say('seaStatus', [0, 1]);
            return { tone: TONE.plain, text: () => {
                const n = this.live;
                if (!n || n.over || !n.fleet) return null;
                const [sa, sb] = n.fleet.ships, a = this.side(n, 0), b = this.side(n, 1);
                if (!sa || !sb) return null;
                return pick === 0
                    ? `水面上，${a}尚余${cnInt(sa)}艘战船，${b}还有${cnInt(sb)}艘。`
                    : `放眼水面，${a}余船${cnInt(sa)}艘，${b}余船${cnInt(sb)}艘，仍在厮杀。`;
            } };
        }
        const pick = this.say('status', [0, 1, 2, 3, 4, 5, 6, 7, 8]);
        return { tone: TONE.plain, text: () => {
            const n = this.live;
            if (!n || n.over) return null;
            const [x, y] = n.troops, w: Side = x >= y ? 0 : 1, a = this.side(n, w), b = this.side(n, other(w));
            const na = cnTroops(n.troops[w]), nb = cnTroops(n.troops[other(w)]), r = n.troops[w] / Math.max(1, n.troops[other(w)]);
            const margin = gapText(Math.abs(x - y));
            if (na === nb || r < 1.12) return [
                `两军各剩${nb}来人，仍是个不分高低的局面。`,
                `杀到此时，${a}与${b}人马相当，都不肯松劲。`,
                `你来我往，${a}${na}人，${b}${nb}人，胜负尚早。`,
                `两下里咬得极紧，${a}不过仅多${margin}人。`,
                `掠阵小校飞奔来报，${a}尚存${na}人，${b}尚存${nb}人，还分不出高下。`,
                `此刻谁占上风？${a}${na}人，${b}${nb}人，行家看了也要摇头。`,
                `${a}进一步，${b}便顶回一步，打到这时，两边都还有${nb}来人。`,
                `势均力敌，互不相让，${a}与${b}各有${nb}来人。`,
                `棋逢对手，难解难分，${a}${na}人，${b}${nb}人。`,
            ][pick];
            if (r < 2) return [
                `${a}尚有${na}人，${b}还剩${nb}人，${a}略占上风。`,
                `论人马，${a}${na}，${b}${nb}，${b}须得加把劲了。`,
                `${a}渐渐压住阵脚，${b}只余${nb}人支撑。`,
                `眼下兵力之差，${a}占先${margin}人。`,
                `掠阵小校飞奔来报，${a}尚存${na}人，${b}尚存${nb}人。`,
                `此刻谁占上风？却是${a}，比${b}多出${margin}人。`,
                `${b}只剩${nb}人，${a}还有${na}人，再这般打下去，${b}便要吃紧。`,
                `${a}渐占上风，步步紧逼，${b}只余${nb}人。`,
                `${b}左支右绌，渐感吃力，已比${a}少了${margin}人。`,
            ][pick];
            return [
                `${a}人马已是${b}的${r < 3 ? '两倍' : '数倍'}，${b}只剩${nb}人苦苦支撑。`,
                `强弱已判，${b}不过${nb}人，${a}却还有${na}人。`,
                `${b}仅余${nb}人，且看还有没有回天之术。`,
                `兵力悬殊，${b}约${nb}人已难敌${a}半数。`,
                `掠阵小校飞奔来报，${a}尚存${na}人，${b}只剩${nb}人了。`,
                `此刻高下如何？${a}${na}人，${b}${nb}人，已不必细说。`,
                `${a}${na}人压住阵势，${b}${nb}人犹自撑持。`,
                `众寡悬殊，强弱立判，${a}${na}人，${b}只有${nb}人。`,
                `${a}气势如虹，步步进逼，${b}仅剩${nb}人。`,
            ][pick];
        } };
    }

    /** 主将久战不屈或逆势扳回 */
    private aboutHero(s: MeleeLive): Talk | null {
        if (!s.blooded || s.sea || !this.cooled('hero', 48_000)) return null;
        for (const f of [0, 1] as const) {
            const id = s.lead[f], g = id && !s.fallen[f].includes(id) ? realName(id) : null;
            if (!id || !g || s.report?.guard[f] === 0) continue;   // 主将队还没出阵，说不上久战
            const own = this.side(s, f), foe = this.side(s, other(f));
            const gapNow = s.troops[f] - s.troops[other(f)];
            const entered = this.genEnteredGap.get(id) ?? 0, swing = gapNow - entered;
            if (this.genStreak[f] >= 2 && this.once(`streak${f}${id}`)) {
                this.at.set('hero', this.now());
                const k = cnInt(this.genStreak[f]);
                return { tone: TONE.tense, text: this.say('heroStreak', [
                    `${own}主将${g}当阵至今，${foe}已连换${k}将！`,
                    `${g}稳坐中军，${foe}阵前已连易${k}员主将。`,
                ]) };
            }
            if (entered <= -3000 && swing >= 2500 && this.once(`rally${f}${id}`)) {
                this.at.set('hero', this.now());
                const gain = gapText(swing);
                return { tone: TONE.tense, text: this.say('heroRally', [
                    `自${g}上阵，${own}已扳回${gain}兵力差！`,
                    `${g}出战以来，${own}扭转颓势，追回${gain}兵力差。`,
                ]) };
            }
        }
        return null;
    }

    /** 放计十余秒后回看真实兵力差变化 */
    private aboutSkillEffect(s: MeleeLive): Talk | null {
        const now = this.now();
        for (const f of [0, 1] as const) {
            const snap = this.castSnap[f];
            if (!snap || now - snap.at < 12_000 || now - snap.at > 26_000) continue;
            this.castSnap[f] = null;
            const delta = (s.troops[f] - s.troops[other(f)]) - snap.gap;
            if (Math.abs(delta) < 1500) continue;
            const own = this.side(s, f), foe = this.side(s, other(f)), n = gapText(Math.abs(delta));
            return { tone: TONE.plain, text: delta > 0 ? this.say('skillGain', [
                `${own}施过${snap.skill}后，两军兵力差已向${own}偏出${n}人。`,
                `${snap.skill}既出，这十余秒此消彼长，${own}净占${n}人便宜。`,
            ]) : this.say('skillCounter', [
                `${own}虽施${snap.skill}，这十余秒间反被${foe}扳去${n}人。`,
                `${snap.skill}之后战局未转，${foe}反占了${n}人便宜。`,
            ]) };
        }
        return null;
    }

    /** 攻城战的城防实况 */
    private aboutSiege(s: MeleeLive): Talk | null {
        if (!s.city || !s.blooded || s.sea || !this.cooled('siegeTalk', 45_000)) return null;
        const city = s.city.name, a = this.side(s, 0), b = this.side(s, 1);
        if (s.gate && this.once('siegeStreet')) {
            this.at.set('siegeTalk', this.now());
            return { tone: TONE.tense, text: this.say('siegeStreet', [
                `城门既破，${a}与${b}在${city}城中展开巷战！`,
                `战火已烧进${city}城内，两军寸土必争！`,
            ]) };
        }
        if (!s.gate && s.troops[0] + s.troops[1] < (s.initial[0] + s.initial[1]) * 0.85 && this.once('siegeHold')) {
            this.at.set('siegeTalk', this.now());
            return { tone: TONE.plain, text: this.say('siegeHold', [
                `鏖战半晌，${city}城门犹自紧闭，${b}寸步不让。`,
                `${a}连番强攻，${city}城防至今仍未告破。`,
            ]) };
        }
        return null;
    }

    /** 两军前排兵种对决 */
    private aboutArms(s: MeleeLive): Talk | null {
        if (s.sea || !this.cooled('arms', 75_000)) return null;
        const [x, y] = [CORPS[s.rows[0][0]], CORPS[s.rows[1][0]]];
        if (!x || !y || x === y || !this.once(`arms${s.out}`)) return null;
        this.at.set('arms', this.now());
        const a = this.side(s, 0), b = this.side(s, 1);
        return { tone: TONE.plain, text: this.say('arms', [
            `${a}以${x}当先，${b}偏以${y}相迎。`,
            `阵前针锋相对，${a}用${x}，${b}则以${y}相迎。`,
            `${x}撞上${y}，两家各自拿看家兵种在阵前较劲。`,
        ]) };
    }

    /** 双方后备武将对比 */
    private aboutReserve(s: MeleeLive): Talk | null {
        if (s.sea || !this.cooled('reserve', 60_000)) return null;
        const r = [s.lineup[0].length - s.out[0], s.lineup[1].length - s.out[1]];
        if (r[0] <= 0 && r[1] <= 0) return null;
        if (r[0] === r[1] && r[0] > 0 && r[0] <= 2 && this.once(`resEq${r[0]}`)) {
            this.at.set('reserve', this.now());
            return { tone: TONE.plain, text: `眼下两家各余${cnInt(r[0])}员后备大将，后劲尚在伯仲之间。` };
        }
        if (Math.abs(r[0] - r[1]) >= 1 && Math.max(r[0], r[1]) >= 1 && this.once(`res${r[0]}${r[1]}`)) {
            this.at.set('reserve', this.now());
            const more: Side = r[0] > r[1] ? 0 : 1, less = other(more);
            const head = r[less] === 0 ? `${this.side(s, less)}已无后将可遣` : `${this.side(s, less)}只余${cnInt(r[less])}将未出`;
            return { tone: TONE.plain, text: `${head}，${this.side(s, more)}尚有${cnInt(r[more])}将待命，显是后劲更足。` };
        }
        return null;
    }

    private aboutCorps(s: MeleeLive): Talk | null {
        const f = this.say<Side>('corpsSide', [0, 1]), rows = [...new Set(s.rows[f].map(r => CORPS[r]).filter((x): x is string => !!x))];
        if (s.sea || rows.length < 2 || !this.once(`corps${f}${rows.join()}`)) return null;
        const own = this.side(s, f), rest = rows.slice(1).join('、');
        return { tone: TONE.plain, text: this.say('corps', [
            `且看${own}阵中，${rows[0]}当先，${rest}随后。`,
            `${own}排兵布阵，${rows[0]}在前，后面跟着${rest}。`,
        ]) };
    }

    private aboutSky(s: MeleeLive): Talk | null {
        const w = s.weather;
        if (!w || !this.cooled('skyHit', 60_000)) return null;
        if (s.sea) return this.fleetSky(s);
        const hits: [string, string][] = [];
        for (const [hit, texts] of Object.entries(SKY_HIT[w]) as [SkyHit, readonly string[]][]) {
            if (hit === 'all') { hits.push([this.say(`hit${w}all`, texts), '']); continue; }
            for (const f of [0, 1] as const) {
                const row = s.rows[f].find(r => SKY_ARMS[hit].includes(r)), corps = row && CORPS[row];
                if (corps) hits.push([this.say(`hit${w}${hit}`, texts), `${this.side(s, f)}${corps}`]);
            }
        }
        const text = this.fresh(this.mix(hits.map(([t, who]) => t.replace(/＃/g, who))), COOL_SKY_MS);
        if (!text) return null;
        this.at.set('skyHit', this.now());
        return { tone: TONE.story, text, mark: text };
    }
}
