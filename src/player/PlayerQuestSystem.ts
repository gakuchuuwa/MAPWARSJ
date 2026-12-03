/**
 * PlayerQuestSystem —— 据点对话与两层任务（2026-09-05 主人定）。
 *
 * 抵达据点 → 看城中武将在不在（据点锚定武将，且此刻没随军在外）→ 对话：
 *   第一层：据点不是原势力的 → 武将（遗臣）请玩家助其复国。同意 → 遗臣起兵 1 万（本城精锐+本将）
 *           围攻本城，玩家入伍随军；城归原势力即复国成功。
 *   第二层：据点仍是原势力的 → 武将请玩家随他出征一座据点（沿路网最近的敌城）。同意 → 起兵出征；
 *           占领目标后玩家学会该势力的主力精锐兵种（可选一支带进战术模式）。
 *
 * 军团使用普通行军与行为树，本系统只发令、跟踪结果、收尾。
 */
import type { Army } from '../legion/Army';
import type { City, HistoricalEvent } from '../types/core';
import { getCityAnchoredGeneral, getCityAnchoredGenerals, isGeneralAnchoredAtCity } from '../data/CityGeneralBridge';
import { isGeneralOnStage, isOpeningQueueGeneral, getGameMode, getCurrentStageYear, setClassicBattleForcedOnStage, clearClassicBattleForcedOnStage } from '../data/generalOnStage';
import { getCityEliteLegionName, getFactionEliteConfig, getGeneralEliteConfig } from '../data/ExpeditionLegions';
import { getFactionGeneral, getFactionIdOfGeneral, getGeneralRecordByGeneralId } from '../data/FactionGenerals';
import { getFactionCultureAt } from '../data/FactionCulture';
import { FACTIONS } from '../data/factions';
import { GameConfig } from '../config/GameConfig';
import { getGeneralProfile } from '../data/general-skills/profiles';
import { ALL_BRANCHES_MAP, CULTURE_62_GROUPS, LAYER3_CUSTOM_GROUPS, resolveCityHierarchy } from '../systems/CultureHierarchy';
import { resolveGeneralPortraitPath } from '../config/portrait_defaults';
import { getGlobalUnitRenderer } from '../map/UnitRenderer';
import { LandSeaSystem } from '../world/land-sea/LandSeaSystem';
import { findNavalBattleParam } from '../data/NavalBattleParams.generated';
import { getCityRegion } from '../systems/RegionSystem';
import { applyLegionCultureComposition } from '../types/CultureFormations';
import { markSpawnTierConsumed, setReservedGeneralIdsProvider } from '../legion/LegionSpawnTier';
import { trimPathFromEnd } from '../legion/LegionMarchPath';
import { getEuclideanDistance, joinStartToRoadPolyline, minDistanceToPolyline, nearestPointOnPolyline } from '../core/DistanceUtils';
import { CITY_FOUNDED_YEAR } from '../data/cityFoundedYears';
import { roadRegistry } from '../roads/RoadRegistry';
import { clampCityTroops } from '../config/CityConfig';
import { findPathFromPoint, prefetchEntrySea, battlefieldRoadNode, findPathToBattlefield, cutPathBeforeEnd, BATTLE_STAND_KM, pruneRouteStopsOnTheWay, buildChronicleLeg, type ChronicleLeg } from '../events/scriptMarchPath';
import { gameLog } from '../utils/GameLogger';
import { speechAnnouncer } from '../audio/SpeechAnnouncer';
import type { PlayerHero } from './PlayerHero';
import { PLAYER_CITY_ARRIVE_DIST, PLAYER_QUEST_TARGET_MAX_HOPS } from './PlayerConfig';
import { BATTLEFIELDS, battlefieldBattleName, getBattlefield, type BattlefieldData } from '../data/Battlefields';
import { EVENT_SITES, findEventSite } from '../data/eventSites';
import { HISTORICAL_EVENT_SCRIPT, findHistoricalEventsOfGeneral, findGeneralOfBattlefield, resolveEventBattlefieldId } from '../data/HistoricalEventScript';
import { isBattlefieldFought } from '../events/battlefieldState';
import { getScriptEventStart, isScriptPeriod } from '../events/scriptPeriod';
import { journeyBriefingDuration, journeyBriefingParagraphs, briefingAnchors } from './JourneyBriefing';
import { CITY_DISPLAY_NAMES } from '../data/cityDisplayNames';
import { CITY_NAME_BY_ERA } from '../data/cityNameByEra';
// 🔴 [2026-09-25 主人「一段一条播报」×3] 段的划分（段表）进游戏侧：军团走到一段起点就念那一段的旁白
import { SCRIPT_ROAD_SEGMENTS } from '../battlefield-editor/scriptSegments';
import {
    getGeneralFirstBattle,
    markFirstBattleCompleted,
    isFirstBattleCompleted,
    clearCompletedFirstBattles,
    getNextClassicBattle,
    markClassicBattleCompleted,
    battleIdOf,
    getClassicBattleById,
    type GeneralFirstBattle,
} from '../data/GeneralFirstBattles';
import { advanceChronicle, chronicleBattleFor, consumeChronicleBridge, currentChronicleEvent, getChronicleEventByBattleId, isChronicleActive, isChronicleBattleId, resolveChronicleLeadFactionId, seekChronicleToYear, setChronicleCityOwner, startChronicle, stopChronicle } from '../data/chronicle/ChronicleDirector';
import { cancelChronicleOpening, consumeChronicleOpeningPrologue, isChronicleOpeningBlocking } from '../data/chronicle/ChronicleOpening';
import { toChineseNumeral, type ChronicleMainlineEvent } from '../data/chronicle/ChronicleTypes';
import { getFirstBattleStrategicParagraphs } from '../data/GeneralFirstBattleStrategicBackgrounds';
import { ClassicBattleBriefingRunner } from './ClassicBattleBriefingRunner';
import { marchTimeRecorder } from '../debug/MarchTimeRecorder';

/** 编年史随行军团「途经据点」判定半径（度，约 9 km；与环游经过据点同口径） */
const ROUTE_CLAIM_RADIUS_DEG = 0.08;

export type PlayerQuestKind = 'restore' | 'campaign' | 'general_event' | 'first_battle';

/**
 * 🔴 [2026-10-25 主人令「不新增出发点，攻城战就去攻打的城，野战就去战场，防守战就原地」]
 * 远距经典战（武将本城→战场 >300km）的接任务地点 —— **不新增任何地图实体**：
 *   · 攻城战攻方＝去被攻的那座城（targetCityId）；
 *   · 野战（不论攻守）＝去战场坐标（targetLat/targetLng）；
 *   · 守城战守方＝原地（返回 null，走旧的城中对话）。
 */
type FirstBattleFrontSpot =
    | { kind: 'city'; cityId: string; label: string }
    | { kind: 'point'; lat: number; lng: number; label: string };

/**
 * 🔴 [2026-10-05 主人令]「加上 62+3 建筑风格轮流」「玩家出来离哪个近就先选哪个建筑风格的城」
 *   66 类正名 = 二级 62 文明 + 三级 4 自建（与据点编辑器同一份数据）；
 *   别名键（NORTH / STEPPE / WEST_ASIA / OTTOMAN / RUSSIAN / YURT）按**对象同一性**折回正名，不另抄字典。
 */
const STYLE62_KEYS: readonly string[] = [
    ...CULTURE_62_GROUPS.flatMap((g) => g.branches.map((b) => b.key)),
    ...LAYER3_CUSTOM_GROUPS.flatMap((g) => g.branches.map((b) => b.key)),
];
const STYLE62_SET: ReadonlySet<string> = new Set(STYLE62_KEYS);
const STYLE62_ALIAS: ReadonlyMap<string, string> = new Map(
    Object.keys(ALL_BRANCHES_MAP)
        .filter((k) => !STYLE62_SET.has(k))
        .map((k): [string, string] => [k, STYLE62_KEYS.find((c) => ALL_BRANCHES_MAP[c] === ALL_BRANCHES_MAP[k]) ?? ''])
        .filter(([, canon]) => canon !== ''),
);

/** 一座据点属于 67 类建筑文化里的哪一类（取不到返回 null）。 */
export function style62OfCity(c: City): string | null {
    const k = resolveCityHierarchy(c).branchKey;
    if (!k) return null;
    return STYLE62_SET.has(k) ? k : (STYLE62_ALIAS.get(k) ?? null);
}

export interface LiveJoinCandidate {
    index: number;
    /** faction＝选势力（选中后随机点名武将）；general＝直接选武将 */
    kind: 'faction' | 'general';
    /** 这条是不是「随机点名」条目（斥候的势力、先锋的全势力条目） */
    randomPick: boolean;
    /** 随机点名的范围：sameCulture＝只在该文化内挑人（斥候）；any＝该势力任一可出征武将（先锋） */
    randomScope: 'sameCulture' | 'any';
    id: string;
    label: string;
    cityId: string;
    cityName: string;
    generalId: string;
    generalName: string;
    factionId: string;
    factionName: string;
    culture: string;
    distKm: number;
}

export interface PlayerQuest {
    kind: PlayerQuestKind;
    /** 发任务的据点 */
    cityId: string;
    cityName: string;
    /** 任务军团所属势力（复国 = 原势力；出征 = 据点现势力） */
    factionId: string;
    factionName: string;
    generalId: string;
    generalName: string;
    legionId: string;
    /** 要打的据点（复国 = 本城；出征 = 目标城） */
    targetCityId: string;
    targetCityName: string;
    /** 出征任务奖励精锐 */
    /**
     * 🔴 [2026-09-19 主人定] 只给 `kind: 'general_event'` 用 —— **这位武将的那一场史实战役**。
     * 主人原话：「每个武将一个真实的历史事件」。战役的战场、坐标、胜负、兵力全在
     * `HistoricalEventScript` + `Battlefields` 里（照搬，不在本系统里另存一份免得出现第二真源）。
     */
    event?: {
        /** 战场 id（`bf_*`） */
        battlefieldId: string;
        /** 战场地名（标牌上那个） */
        battlefieldName: string;
        /** 战役全称，如【格拉尼库斯河战役】 */
        title: string;
        lat: number;
        lng: number;
        /**
         * 攻城战才有：**要打的那座城**。
         * 🔴 [2026-09-19] 攻城战的战场标在**史实地点**（一之谷 34.64,135.10），
         *    而要打的城是姬路城（34.8394,134.6939）—— 两者差 0.2 度。军团赶路必须开向**城**，
         *    否则会停在史实地点、离城二十公里，这一仗永远触发不了。
         */
        defenderCityId: string | null;
        /** 终局一路（战场 → 终局落点）：没有战斗，抵达即结束；只有末场战后才会有 */
        terminal?: boolean;
    };
    /** 武将首次会面·历史经典战状态 */
    firstBattle?: {
        /** 🔴 [2026-11-11 一名将多场] 这一场的编号（第一场＝generalId） */
        battleId: string;
        battleName: string;
        battleType: 'field' | 'siege';
        /** 战役四类属性：野战 / 攻城 / 守城 / 海战（按史写死） */
        battleCategory: '野战' | '攻城' | '守城' | '海战';
        role: 'attacker' | 'defender';
        myTroops: number;
        targetLat: number;
        targetLng: number;
        targetCityId?: string;
        enemyArmyId?: string;
        enemyFactionId: string;
        enemyTroops: number;
        enemyGeneralId?: string;
        /** 野战经典战打赢后按史实指定的奖励据点 */
        rewardCityId?: string;
        /** 野战经典战：敌军等攻方抵达战场才生成（生成前为 true） */
        enemySpawnPending?: boolean;
        enemyLegionName?: string;
        enemyPortrait?: string;
        engaged?: boolean;
    };
}

export interface DialogueOption {
    label: string;
    accent?: boolean;
    onPick: () => void;
}

export interface DialoguePayload {
    speaker: string;
    portrait: string | null;
    factionName: string;
    text: string;
    options: DialogueOption[];
    /** 🔴 [2026-10-22] 不要「3 秒后自动选主选项」：故事块的抉择在非自动模式下要等玩家自己选 */
    noAutoPick?: boolean;
    /** 🔴 [2026-10-22 主人「选择框的时间有点短，我还没看清楚呢」] 自动选主选项前等多久（毫秒）；不填＝3 秒 */
    autoPickMs?: number;
}

/**
 * 🔴 [2026-10-03 主人定] **「报名参军」这个面板，每位英雄只有一句话 —— 就是这位英雄对来投者最可能说的话。**
 *
 *   主人原话：「**这句话只能代表第一场战争。没有意义，玩家只需要开头加入一次。又不是连续加入。
 *              所以这好像玩家准备参军，然后亚历山大应该对他说什么**」
 *             「**你不要搞那么多，这种对话每个英雄人物只有一个就够了，就是玩家要去加入该英雄势力，
 *              这个英雄最有可能对玩家说的话。**」
 *
 *   两条由此定死：
 *   ① **一个英雄一句**（不是一仗一句、也不分城里见还是野外见）—— 原先那句「正欲提兵奔赴【战场】，
 *      与【对手】展开【战役】」**只对得上第一场**，玩家一生只入伍一次（`onArrive` 第一句就是
 *      `if (hero.isAttached()) return;`，在伍期间再到城根本不弹这个面板；入伍后 21 场是同一支军团连着打），
 *      报战役名毫无意义。**哪一仗是什么，由各场的开战旁白／战役说明去讲。**
 *   ② 这是**武将会面面板**上这位英雄对玩家说的话（面板抬头是武将名＋立绘），
 *      与「剧本文案 0 对话、100% 第三人称」**不是同一类东西** —— 那条管的是播报／旁白／战役说明等叙述文案，
 *      本面板是操作界面上的一句话，**只此一处**。
 *
 *   没写过的英雄一律用通用兜底句（表里加一行即给某位英雄定他这一句）。
 */
const ENLIST_LINES: Record<string, string> = {
    // 亚历山大：东征是他的志业，对来投者要的是胆气与同行（阿里安《远征记》I.12 起，他一贯以亲率、共苦聚人）
    gen_alexander_great: '壮士来得正好。我正要提兵东征，此去路远仗多，非有胆气者不能随行。愿去的，便随大军开拔。',
};

/** 通用兜底：表里没写过的英雄 */
const ENLIST_LINE_DEFAULT = '壮士来得正好。军旅路远，正缺人手。愿随者，便随大军开拔。';

/** 报名参军面板：这位英雄对来投者说的那一句（每位英雄只此一句） */
export function enlistmentPanelText(generalId: string): string {
    return ENLIST_LINES[generalId] ?? ENLIST_LINE_DEFAULT;
}

/** 参军面板第一颗按钮（两条会面链共用；剧本军没有「目标城」可写，故不带地名） */
export const ENLIST_OPTION_LABEL = '⚔ 入伍随军';

/**
 * 🔴 [2026-10-27 主人令「所有成名战攻守双方兵力必须上万；不上万的兵力不能算经典战役、也不算成名战
 *    （斯巴达三百不能只放三百）；但不要超过六万，不然打的时间太长」]
 * 经典战兵力一律夹进 `[FIRST_BATTLE_MIN_TROOPS, FIRST_BATTLE_MAX_TROOPS]`：
 *   ① 先按**原有比例整体缩放**——史书里的强弱比（10 万 vs 5 万）要保住；
 *   ② 比例太极端（如凑川 800 : 30000，整体缩放任一边都会破区间）时退化为**各自夹取**，
 *      宁可丢强弱比，也绝不出现几百人的「经典战」、也不会超过上限拖时间。
 * 🔴 [2026-10-29 主人令「为了开局不那么逆天，所有成名战兵力都改为最多 2 万」] 上限现为 2 万（见 GameConfig）。
 * 🔴 [2026-11-18 主人令「改为分三批，兵力上限改为 3 万」] 上限现为 3 万（见 GameConfig）：3 批，每批 1 万。
 */
export function clampFirstBattleTroops(my: number, enemy: number): { myTroops: number; enemyTroops: number } {
    const MIN = GameConfig.COMBAT.FIRST_BATTLE_MIN_TROOPS;
    const MAX = GameConfig.COMBAT.FIRST_BATTLE_MAX_TROOPS;
    const a0 = Math.max(1, Math.round(my || 1));
    const b0 = Math.max(1, Math.round(enemy || 1));
    const ok = (v: number) => v >= MIN && v <= MAX;
    if (ok(a0) && ok(b0)) return { myTroops: a0, enemyTroops: b0 };
    const lo = Math.min(a0, b0), hi = Math.max(a0, b0);
    const kUp = MIN / lo;          // 把小的一方抬到 1 万
    const kDown = MAX / hi;        // 把大的一方压到上限
    if (kUp <= kDown) {
        const k = lo < MIN ? kUp : kDown;
        const a = Math.round(a0 * k), b = Math.round(b0 * k);
        if (ok(a) && ok(b)) return { myTroops: a, enemyTroops: b };
    }
    return { myTroops: Math.min(MAX, Math.max(MIN, a0)), enemyTroops: Math.min(MAX, Math.max(MIN, b0)) };
}

export interface PlayerQuestDeps {
    hero: PlayerHero;
    cityManager: {
        getCity(id: string): City | undefined;
        getCities(): City[];
        getFactionName(id: string): string;
        getConnectedCities(cityId: string): City[];
        updateCity(id: string, updates: Partial<City>, options?: { skipCaptureLog?: boolean }): void;
        updateCityLabel?(id: string): void;
        playSiegeStandbyVolley?(cityId: string, getAttackerPos: () => { lat: number; lng: number } | null | undefined): void;
        stopSiegeStandbyVolley?(cityId: string): void;
    };
    legionManager: {
        createLegion(
            pos: { lat: number; lng: number },
            troops: number,
            factionId: string,
            name?: string,
            onArrive?: (army: Army) => void,
            legionType?: unknown,
            sourceCityId?: string,
            generalId?: string,
            forceCreate?: boolean,
        ): Army | null;
        getLegionById(id: string): Army | undefined;
        getArmies(): Army[];
        moveLegionToCity(army: Army, targetCityId: string, sourceCityId?: string): boolean;
        dequeueArmyFromThirdPartyWaiters?(armyId: string): boolean;
        disconnectArmyFromCombat?(armyId: string): void;
        abortCitySiege?(cityId: string): void;
        triggerSiege?(army: Army, targetCity: City): 'siege' | 'skipped';
    };
    showDialogue: (payload: DialoguePayload) => void;
    closeDialogue: () => void;
    /** scriptRelated = 跟剧本直接有关（剧本期只弹这类，见 PlayerHUD.notify） */
    notify: (msg: string, durationMs?: number, scriptRelated?: boolean) => void | (() => void);
    /**
     * 🔴 [2026-09-16 主人定]「播报出来，字幕显示在下面」——赶路背景解说。
     * 由 `SpeechAnnouncer.announceBriefing` 一并负责**语音 + 下方字幕条**，
     * 不走上方那个 toast（那是到达/入伍/报错的操作提示，两者不能混）。
     * `onDone` 在念完时回调，调用方据此推下一段。
     */
    announceBriefing?: (text: string, onDone?: (skipped?: boolean) => void, onStart?: () => void, minBannerMs?: number) => void;
    kickLegionAi: (armyId: string) => void;
    /** 某点是否在当前战略地图画面内（可选；班师解散已改为原地渐隐，暂未再读） */
    isOnScreen?: (pos: { lat: number; lng: number }) => boolean;
    getArmyTargetInfo?: (armyId: string) => { strategicCityId: string | null; strategicArmyId: string | null };
    ensureUnpaused: () => void;
    isScene13Active?: () => boolean;
    feed?: {
        pushRestoration?(p: { factionId: string; cityName: string }): void;
        pushExpedition?(p: { legionName: string; generalId?: string | null; cityName: string; kind: 'depart' | 'success' }): void;
    };
    /**
     * 当前游戏年份（负 = 公元前）。
     * 🔴 [2026-09-19 主人定] **本系统已不再读它** —— 「先不要时间这个限定条件了」，
     *    武将触发、乱斗寻将、战场引导三条路都不看年份。字段保留为可选，只为将来若要用时不必再改接线；
     *    GameApp 照旧传，不传也不影响。
     */
    getYear?: () => number;
    /** 🔴 [2026-11-13 编年史] 跳到某年（据点归属、在场武将按史重算） */
    jumpToYear?: (year: number) => void;
    /** 编年史跳场时同步季节（春0 夏1 秋2 冬3） */
    setSeason?: (season: 0 | 1 | 2 | 3) => void;
    /**
     * 🔴 [2026-09-14 主人定] 战场玩法的接口（只用得着这三个，不整个 import 管理器免得绕成循环依赖）。
     */
    battlefields?: {
        /** ignoreArmyId：玩家随武将赶来的赶路军团（不算「主帅率军在外」） */
        checkReady(bfId: string, playerPos?: { lat: number; lng: number }, ignoreArmyId?: string): string | null;
        /** 战场坐标（玩家赶路用；战场不在路网里） */
        locate(bfId: string): { lat: number; lng: number } | null;
        findBattle(bfId: string): { attackerFactionId: string; defenderFactionId: string;
            attackerGeneralId?: string; defenderGeneralId?: string; title?: string;
            attackerSourceCityId?: string; defenderSourceCityId?: string;
            result?: 'attacker_win' | 'defender_win' } | null;
        start(bfId: string,
            /** defender = null：剧本攻城战，守方就是那座城（不另造守方军团） */
            onSpawned: (sides: { attacker: Army; defender: Army | null }) => void,
            onFinished: (sides: { attacker: Army; defender: Army | null }) => void,
            ignoreArmyId?: string): string | null;
        /** 某武将在这一仗里那一方的史实兵力与军团名（主角赶路军团用） */
        sideOfGeneral?(bfId: string, generalId: string): { troops: number; legionName: string } | null;
        /** 某武将在这一仗里的对阵位（剧本期主角军团直接行军到这里，开战不再挪位） */
        standOfGeneral?(bfId: string, generalId: string): { lat: number; lng: number } | null;
    };
}

const TICK_MS = 400;
/** 战场寻路失败后的重试冷却，避免每 tick 重试刷屏并打断行程 */
/** 剧本模式行军纵队：离战场多少公里展开成阵（2026-09-23） */
const BF_RETRY_COOLDOWN_MS = 60_000;
/**
 * 🔴 [2026-09-25 主人「军团移动的时候才播报」] 判「军团在不在走」的位移门槛（度）：
 *    约 0.9 公里 —— 一次采样窗口里走出这么远才算在走；站着不动的位移是 0。
 */
const HOST_MOVE_EPS_DEG = 0.008;
/**
 * 🔴 [2026-10-02 主人报障「军团不在安卡拉停驻」] **「到点」分成两个半径，别再合成一个**：
 *   · `BRIEFING_ANCHOR_NEAR_KM = 15` —— **开始念这一段**的半径：军团走进挂点 15 公里就开始讲这一段的旁白；
 *   · `BRIEFING_HOLD_NEAR_KM = 2.5` —— **真正按停军团**的半径：要走到**城下**才停。
 *   来由（真机实测）：原来只有一个 15 公里半径，既管「开始念」又管「按停」，
 *   于是「到了点没念完就驻足」把军团按在**离城 15 公里的野地**上 ——
 *   第 8 场（前333 伊苏斯）实测停在**安卡拉城外 11.5 公里**、一停 10 秒，
 *   主人看着就是「军团不在安卡拉停驻」。拉开之后：一路走到城下，上一句还没念完才停。
 */
const BRIEFING_ANCHOR_NEAR_KM = 15;
/** 🔴 [2026-11-11 主人定] 守城战、野战经典战打赢：本军团获得「敌军开战兵力 × 此比例」的兵力 */
const CLASSIC_WIN_TROOP_REWARD_RATIO = 0.5;
/** 🔴 [2026-10-23 主人「起码一句话要保持在10秒以上吧」] 探马主线的旁白字幕每句至少挂多久 */
export const MAINLINE_MIN_LINE_MS = 10000;
const BRIEFING_HOLD_NEAR_KM = 2.5;
/**
 * 🔴 [2026-09-30 主人定「**如果是战场不用等播报完，请直接开战，开战过程中可以播报**」]
 *    **撤掉「到战场/城下驻足等播报」这道闸**（原 `BRIEFING_HOLD_END_KM = 20`）。
 *    来由（主人报障）：「军团抵达底比斯后，为什么停驻了，不直接开战？是因为播报没有完吗」
 *    —— 实测就是这么回事：底比斯是攻城战，`SIEGE.COMBAT_RADIUS` = 0.15° ≈ **16.6 公里**才开打，
 *    而驻足闸在 **20 公里**就把军团按住了，最后一段没念完（第 3 场超 window 35.7 秒）就一直站着，
 *    于是**永远走不进开战圈**。
 *    → 终点不再驻足（中途挂点照旧驻足，保证念到哪讲到哪）；到了就开战，
 *      **开打之后这一段播报照念**（见 `journeyAlive` / `hostIsMoving` 里的 `hostInBattle`）。
 */
export class PlayerQuestSystem {
    private quest: PlayerQuest | null = null;
    /** 开局原势力快照（以 CityManager 开局状态为准，与 RebellionSystem 同口径） */
    private initialFaction = new Map<string, string>();
    private timer: number | null = null;
    private changeListeners = new Set<() => void>();

    constructor(private deps: PlayerQuestDeps) {
        for (const c of deps.cityManager.getCities()) {
            if (c.factionId) this.initialFaction.set(c.id, c.factionId);
        }
        deps.hero.onArriveCity = (city) => this.onArrive(city);
        // 🔴 [2026-10-21 主人令「不要让他出城，还要处理出了城的问题」] 进行中的经典战预置敌将不许被据点掷出去领兵
        setReservedGeneralIdsProvider(() => {
            const id = this.quest?.kind === 'first_battle' ? this.quest.firstBattle?.enemyGeneralId : undefined;
            return id ? new Set([id]) : new Set<string>();
        });
        // 🔴 [2026-09-09 主人定] 在野外追上带兵的武将 → 直接谈随军（见 onMeetArmy）
        deps.hero.onMeetArmy = (army) => this.onMeetArmy(army);
        deps.hero.onHostLost = (lastId) => this.onHostLost(lastId);
        this.timer = window.setInterval(() => this.tick(), TICK_MS);
        // 🔴 [2026-09-24 主人报「乱斗模式还出文案」「跟随中也无法取消」「一点据点就回到玩家」]
        //    切到乱斗、或关掉自动模式时，剧本那趟行程必须整个放下：不然玩家还在一路奔赴战场、
        //    播报继续念，每次续路都把镜头拽回玩家（travelTo* 会 followCamera），画路时一点据点就被拉走。
        let lastAuto = deps.hero.autoMode;
        let lastPlan = deps.hero.autoPlan;
        let lastPlayMode = deps.hero.playMode;
        deps.hero.onChange(() => {
            const auto = deps.hero.autoMode, plan = deps.hero.autoPlan, mode = deps.hero.playMode;
            const turnedOffAuto = lastAuto && !auto;
            const toMelee = lastPlan !== 'melee' && plan === 'melee';
            const planChanged = lastPlan !== plan;
            const modeChanged = lastPlayMode !== mode;
            lastAuto = auto; lastPlan = plan; lastPlayMode = mode;
            if (modeChanged) {
                // 切换到休息/环球/航行：关闭可能正弹着的武将接任务对话框（防 3 秒倒计时自动把人拽回入伍）
                if (mode !== 'auto') {
                    this.releaseDialoguePinnedArmy();
                    this.deps.closeDialogue();
                }
                // 切换到环球/航行：若当前已随军入伍或有在途追赶任务，先自动离队并清除离队 9 秒停顿，立即启程环游
                if (mode === 'globe') {
                    this.abortScriptJourney();
                    if (deps.hero.isAttached() || this.quest || this.awaitingPlayerLegionId) this.leaveHost({ forceAbort: true });
                    deps.hero.clearHold();
                    this.deps.ensureUnpaused();
                    deps.hero.kickTourNow();
                    return;
                }
                if (mode === 'auto') {
                    deps.hero.clearHold();
                    this.deps.ensureUnpaused();
                    window.setTimeout(() => this.tick(), 0);
                }
            }
            if (toMelee && (deps.hero.isAttached() || this.quest || this.awaitingPlayerLegionId)) {
                this.leaveHost({ forceAbort: true });
            }
            if (turnedOffAuto || toMelee) this.abortScriptJourney();
            // 🔴 切玩法 = 「告辞过谁」这一轮作废（新玩法下重新按规矩找下一位）；编年史同步启停
            if (planChanged) {
                this.declinedGenerals.clear();
                if (plan !== 'centenarian' && isChronicleActive()) {
                    cancelChronicleOpening();
                    stopChronicle();
                    this.chronicleNarrativeSeq++;
                    this.chronicleNarrating = false;
                    this.chronicleLast = null;
                    this.chronicleOccupy = null;
                    this.chronicleNarrativeTravel = null;
                    this.narrativeBriefing.reset();
                    this.chronicleMeetCityId = null;
                    this.awaitingPlayerLegionId = null;
                    this.awaitingArriveNotified = false;
                    this.awaitingBattlefieldNotified = false;
                    this.chronicleHeadingBattlefield = false;
                    this.chronicleFollowMode = null;
                    this.chronicleFollowStopKey = null;
                    marchTimeRecorder.reset();
                } else if (plan === 'centenarian' && !isChronicleActive()) {
                    startChronicle();
                    this.chronicleAnnouncedChapter = 0;
                    const ev = currentChronicleEvent();
                    if (ev) {
                        const y = this.deps.getYear?.();
                        if (y == null || y < ev.year) this.deps.jumpToYear?.(ev.year);
                        this.deps.setSeason?.(ev.season);
                        this.announceChronicleChapter(ev);
                    }
                }
            }
        });
    }

    /** 野外偶遇弹对话期间被临时驻留的 AI 军团 ID（未点出征而直接关窗/切模式/读档时必须松锁） */
    private dialoguePinnedArmyId: string | null = null;

    private releaseDialoguePinnedArmy(): void {
        const id = this.dialoguePinnedArmyId;
        this.dialoguePinnedArmyId = null;
        if (!id || id === this.quest?.legionId) return;
        const army = this.deps.legionManager.getLegionById(id);
        if (army && !army.isDestroyed && !army.isScriptArmy) {
            delete (army as { __scriptPinned?: boolean }).__scriptPinned;
            army.scriptMarchExempt = false;
            this.deps.kickLegionAi(army.id);
        }
    }

    /** 放下剧本行程：停播报、作废武将战役任务与会面标记、停下单骑正在走的路、镜头交还给你 */
    private abortScriptJourney(): void {
        this.releaseDialoguePinnedArmy();
        this.clearJourneyBriefing();
        this.chronicleNarrativeSeq++;
        this.chronicleNarrating = false;
        this.awaitingPlayerLegionId = null;
        this.awaitingArriveNotified = false;
        this.awaitingBattlefieldNotified = false;
        this.chronicleHeadingBattlefield = false;
        this.chronicleFollowMode = null;
        this.chronicleFollowStopKey = null;
        marchTimeRecorder.reset();
        const q = this.quest;
        if (q?.kind === 'general_event' || (q?.kind === 'first_battle' && !this.deps.hero.isAttached())) {
            this.cleanupFirstBattleState(q);
            const host = this.deps.legionManager.getLegionById(q.legionId);
            if (host && !host.isDestroyed) {
                delete (host as { isFirstBattleMarch?: boolean }).isFirstBattleMarch;
                delete (host as { __scriptPinned?: boolean }).__scriptPinned;
                host.scriptMarchExempt = false;
                this.deps.kickLegionAi(host.id);
            }
            this.quest = null;
        }
        this.armyMarchPoint = null;
        this.headingToEventGeneralId = null;
        this.pendingFrontGeneralId = null;
        this.pendingEventGeneralId = null;
        this.pendingEventOptions = [];
        this.declinedGenerals.clear();   // 切模式/关自动 = 这一轮「告辞过谁」作废
        this.chaseCityId = null;
        const hero = this.deps.hero;
        hero.setTravelPointLabel(null);
        if (!hero.isAttached()) {
            hero.cancelChase();
            hero.cancelTravel();
        }
        this.emitChange();
    }

    public getQuest(): PlayerQuest | null { return this.quest; }
    public onChange(fn: () => void): void { this.changeListeners.add(fn); }
    private emitChange(): void { for (const fn of this.changeListeners) fn(); }
    private lastHostTargetSnapshot = '';

    /** 解析所随军团当前实际进攻的敌城（供任务目标同步与玩家面板显示） */
    private resolveHostAttackCity(host: Army): City | null {
        if (host.isRetreatingHome) return null;
        const myFaction = host.getFactionId();
        if (host.getIsInCombat() && host.siegeTargetCityId) {
            const c = this.deps.cityManager.getCity(host.siegeTargetCityId);
            if (c && c.factionId !== myFaction) return c;
        }
        const aiTarget = this.deps.getArmyTargetInfo?.(host.id);
        // 非追击敌军时，若当前行军路径的下一跳（hop）即为敌城，军团必先攻打该城
        if (!aiTarget?.strategicArmyId) {
            const hop = host.getTargetCity();
            if (hop?.id) {
                const c = this.deps.cityManager.getCity(hop.id) ?? hop;
                if (c && c.factionId !== myFaction) return c;
            }
        }
        if (aiTarget?.strategicCityId) {
            const c = this.deps.cityManager.getCity(aiTarget.strategicCityId);
            if (c && c.factionId !== myFaction) return c;
        }
        const hop = host.getTargetCity();
        if (hop?.id) {
            const c = this.deps.cityManager.getCity(hop.id) ?? hop;
            if (c && c.factionId !== myFaction) return c;
        }
        return null;
    }

    /**
     * 玩家随军期间，实时返回所随军团的当前目标文案（供顶部玩家面板展示）。
     * 即使首座目标城已攻克（`this.quest` 已结算清空），只要玩家仍在军团中，就持续显示军团的下一个目标。
     */
    public getHostTargetText(): string | null {
        const host = this.deps.hero.getHostLegion();
        if (!host || host.isDestroyed) return null;
        const q = this.quest;
        if (q?.kind === 'restore') {
            return `助${q.generalName}复国【${q.cityName}】`;
        }
        if (q?.kind === 'general_event' && q.event) {
            return `随${q.generalName}赴【${q.event.title}】`;
        }
        if (q?.kind === 'first_battle' && q.firstBattle) {
            return `随${q.generalName}赴【${q.firstBattle.battleName}】`;
        }
        const generalName =
            (host.generalId ? getGeneralRecordByGeneralId(host.generalId)?.generalName : null)
            ?? q?.generalName
            ?? host.name;
        const myFaction = host.getFactionId();

        if (host.getIsInCombat() && host.siegeTargetCityId) {
            const c = this.deps.cityManager.getCity(host.siegeTargetCityId);
            if (c) return `随${generalName}攻【${c.name}】`;
        }

        const aiTarget = this.deps.getArmyTargetInfo?.(host.id);
        if (aiTarget?.strategicArmyId) {
            const enemy = this.deps.legionManager.getLegionById(aiTarget.strategicArmyId);
            const stratCity = aiTarget.strategicCityId ? this.deps.cityManager.getCity(aiTarget.strategicCityId) : null;
            if (enemy && stratCity && stratCity.factionId !== myFaction) {
                return `随${generalName}追击【${enemy.name}】→【${stratCity.name}】`;
            }
            if (enemy) {
                return `随${generalName}追击【${enemy.name}】`;
            }
        }

        const hop = host.getTargetCity();
        if (hop?.id && !host.isRetreatingHome) {
            const latestHop = this.deps.cityManager.getCity(hop.id) ?? hop;
            if (latestHop.factionId !== myFaction) {
                return `随${generalName}攻【${latestHop.name}】`;
            }
        }

        if (aiTarget?.strategicCityId) {
            const c = this.deps.cityManager.getCity(aiTarget.strategicCityId);
            if (c) {
                if (host.isRetreatingHome) return `随${generalName}撤回【${c.name}】`;
                if (c.factionId === myFaction) return `随${generalName}回援【${c.name}】`;
                return `随${generalName}攻【${c.name}】`;
            }
        }

        if (hop?.id) {
            const latest = this.deps.cityManager.getCity(hop.id) ?? hop;
            if (host.isRetreatingHome) return `随${generalName}撤回【${latest.name}】`;
            if (latest.factionId === myFaction) return `随${generalName}前往【${latest.name}】`;
            return `随${generalName}攻【${latest.name}】`;
        }

        if (q?.targetCityName) {
            const qc = this.deps.cityManager.getCity(q.targetCityId);
            if (!qc || qc.factionId !== myFaction) {
                return `随${generalName}攻【${q.targetCityName}】`;
            }
        }

        if (host.isRetreatingHome) {
            const homeId = host.homeCityId ?? host.getSourceCityId?.();
            const home = homeId ? this.deps.cityManager.getCity(homeId) : null;
            return home ? `随${generalName}撤回【${home.name}】` : `随${generalName}撤回本城`;
        }
        if (host.getIsInCombat()) return `随${generalName}交战中`;
        if (host.isPostBattleResting?.()) return `随${generalName}战后休整`;
        return `随${generalName}待命寻敌`;
    }

    public getInitialFactionId(cityId: string): string | null {
        return this.initialFaction.get(cityId) ?? null;
    }

    /**
     * 一据点多武将选人（2026-10-19 主人定「一个据点，一个势力，可以多个武将，一个武将一支精锐」）：
     * 从据点的全部在场武将中挑出最合适与玩家会面的一位（优先尚未拜访、尚未打经典战、名将）。
     */
    private pickCityGeneralForPlayer(
        cityId: string,
        opts?: { requireInCity?: boolean; preferUnvisited?: boolean },
    ): { generalId: string; generalName: string; portrait: string } | null {
        const requireInCity = opts?.requireInCity ?? false;
        const preferUnvisited = opts?.preferUnvisited ?? true;
        const start = getScriptEventStart();
        if (start && start.cityId === cityId) {
            if (!isGeneralOnStage(start.generalId)) return null;
            if (requireInCity && this.armyOfGeneral(start.generalId)) return null;
            const rec0 = getGeneralRecordByGeneralId(start.generalId);
            if (rec0) {
                return {
                    generalId: start.generalId,
                    generalName: rec0.generalName,
                    portrait: rec0.portrait,
                };
            }
        }
        const candidates = getCityAnchoredGenerals(cityId).filter((g) => {
            if (start && start.generalId === g.generalId && start.cityId !== cityId) return false;
            if (!isGeneralOnStage(g.generalId)) return false;
            if (requireInCity && this.armyOfGeneral(g.generalId)) return false;
            return true;
        });
        if (!candidates.length) return null;
        if (candidates.length > 1) {
            const prefId = this.preferredLiveGeneralId ?? this.headingTargetGeneralId;
            candidates.sort((a, b) => {
                if (prefId && (a.generalId === prefId) !== (b.generalId === prefId)) {
                    return a.generalId === prefId ? -1 : 1;
                }
                if (preferUnvisited) {
                    const ua = !this.visitedGenerals.has(a.generalId);
                    const ub = !this.visitedGenerals.has(b.generalId);
                    if (ua !== ub) return ua ? -1 : 1;
                }
                const fba = !!this.hasPendingFirstBattle(a.generalId);
                const fbb = !!this.hasPendingFirstBattle(b.generalId);
                if (fba !== fbb) return fba ? -1 : 1;
                const fa = getGeneralProfile(a.generalId)?.tier === 'famous';
                const fb = getGeneralProfile(b.generalId)?.tier === 'famous';
                if (fa !== fb) return fa ? -1 : 1;
                return 0;
            });
        }
        const chosen = candidates[0];
        const rec = getGeneralRecordByGeneralId(chosen.generalId);
        return {
            generalId: chosen.generalId,
            generalName: rec?.generalName ?? chosen.generalName,
            portrait: rec?.portrait ?? chosen.portrait,
        };
    }

    /** 城中武将：据点锚定武将（支持一据点多武将），且此刻没有活着的军团带着他 */
    public generalInCity(cityId: string): { generalId: string; generalName: string; portrait: string } | null {
        return this.pickCityGeneralForPlayer(cityId, { requireInCity: true, preferUnvisited: true });
    }

    // ── 抵达对话 ──────────────────────────────────────────
    private onArrive(city: City): void {
        // 已抵达（见到人或到了城）→ 「赶去与武将碰头」这一轮作废，下一拍按需重规划
        this.headingToEventGeneralId = null;
        const hero = this.deps.hero;
        if (hero.isAttached()) return;
        // 🔴 [2026-11-20 编年史] 同路跟进攻城：到了被攻之城 → 够近入伍／否则等军团（勿弹城中对话）
        if (this.awaitingPlayerLegionId && this.quest?.kind === 'first_battle' && this.quest.firstBattle) {
            const fb = this.quest.firstBattle;
            if (fb.battleType === 'siege' && fb.targetCityId === city.id) {
                this.onArriveChronicleBattlefield();
                return;
            }
        }
        // 🔴 [2026-11-13 编年史] 到了这一场的出发据点：与随行主将会面（他不一定常驻此城）
        const lead = isChronicleActive() && !this.quest ? this.chronicleLeadTarget() : null;
        const leadFb = lead && lead.city.id === city.id ? this.hasPendingFirstBattle(lead.general.generalId) : null;
        if (lead && leadFb) {
            this.headingTargetGeneralId = null;
            if (this.chronicleMeetCityId === city.id) return;
            this.chronicleMeetCityId = city.id;
            const fid = getFactionIdOfGeneral(lead.general.generalId) ?? city.factionId;
            const portrait = resolveGeneralPortraitPath(lead.general.portrait, { factionId: fid, region: getCityRegion(city) });
            this.showFirstBattleDialogue(city, lead.general, portrait, this.deps.cityManager.getFactionName(fid), leadFb, null);
            return;
        }
        // 🔴 [2026-10-25 主人令「攻城战就去攻打的城」] 远距经典战：玩家自己走到了被攻的城（接任务点）
        //    → 先弹这位名将的经典战，不让该城的守将抢先。
        if (this.pendingFrontGeneralId) {
            const frontGid = this.pendingFrontGeneralId;
            const spot = this.firstBattleFrontSpot(frontGid);
            if (spot && spot.kind === 'city' && spot.cityId === city.id) {
                this.onArriveFirstBattleFront(frontGid);
                return;
            }
            this.pendingFrontGeneralId = null;
        }
        const intended = this.pickCityGeneralForPlayer(city.id, { requireInCity: false, preferUnvisited: true });
        this.headingTargetGeneralId = null;
        // 🔴 [2026-09-09 主人定「找武将：认人不认城，如果武将出征，就直接去找出征的武将」]
        //    哪怕这座城是一据点多武将（城里还有别的留守副将），只要玩家原本要找的这位主将（intended）
        //    已经率军出征在外，就优先追去他军中会面，绝不因为城里还有别人或有远距经典战而放弃追击。
        const intendedArmy = intended ? this.armyOfGeneral(intended.generalId) : null;
        if (intended && intendedArmy) {
            this.chaseCityId = city.id;
            if (this.deps.hero.travelToArmy(intendedArmy.id, intended.generalName)) {
                this.deps.notify(`抵达【${city.name}】：${intended.generalName}已率军在外，追往其军中`);
                return;
            }
        }
        const g = (intended && !intendedArmy) ? intended : this.generalInCity(city.id);
        if (!g) {
            const anchored = intended;
            // 🔴 [2026-10-25 主人令「不去武将所在点」] 他本人没带军团在外，且经典战场离本城 >300km：
            //    本城只指路（去被攻的城／去战场），不在这儿原地触发经典战。
            if (anchored && this.firstBattleFrontSpot(anchored.generalId)) {
                const fb = this.hasPendingFirstBattle(anchored.generalId);
                if (fb) {
                    const rec = getGeneralRecordByGeneralId(anchored.generalId);
                    const portrait = resolveGeneralPortraitPath(rec?.portrait ?? '', {
                        factionId: getFactionIdOfGeneral(anchored.generalId) ?? this.initialFaction.get(city.id) ?? city.factionId,
                        region: getCityRegion(city),
                    });
                    const factionName = this.deps.cityManager.getFactionName(getFactionIdOfGeneral(anchored.generalId) ?? this.initialFaction.get(city.id) ?? city.factionId);
                    this.rememberVisit(city, anchored.generalId);
                    this.showFirstBattleFrontRedirect(
                        city,
                        { generalId: anchored.generalId, generalName: anchored.generalName, portrait: rec?.portrait ?? '' },
                        portrait,
                        factionName,
                        fb,
                    );
                    return;
                }
            }
            this.deps.notify(anchored
                ? `抵达【${city.name}】：${anchored.generalName}已率军在外，且无从追及`
                : `抵达【${city.name}】：城中无将可谈`);
            return;
        }
        this.rememberVisit(city, g.generalId);
        if (this.quest) {
            this.deps.notify(`抵达【${city.name}】：手上还有任务未了（${this.quest.targetCityName}），先完成再谈`);
            return;
        }
        const original = getFactionIdOfGeneral(g.generalId) ?? this.initialFaction.get(city.id) ?? city.factionId;
        // 🔴 [2026-11-09 主人令「吕文焕的势力是萧梁…应该是赵宋」] 对话横幅上的势力名＝武将本人的政权（§二.1 势力＝武将所在政权），
        //    不取据点本局城主归属（襄阳默认归萧梁，会把吕文焕顶成萧梁）。
        const factionName = this.deps.cityManager.getFactionName(original);
        const portrait = resolveGeneralPortraitPath(g.portrait, {
            factionId: original,
            region: getCityRegion(city),
        });

        // 🔴 [2026-09-19 主人定] **武将优先**：这位武将有归属他的史实战役 → 就是他请壮士同赴此役。
        //    主人原话：「我希望和武将对话后，加入武将军团，然后触发事件任务。……
        //      之前是时间来触发，我想改为找到武将后，第一次触发，每个武将一个真实的历史事件。」
        //    排在复国/乱斗两条老路之前 —— 有史实的一律走史实，没配的才回落到原来的随机乱斗。
        //    （主人：「一个一个武将写，先写名将，名将肯定都有，不是名将的玩家也不会找。」）
        const ge = this.generalEventFor(g.generalId);
        if (ge) {
            const ev = this.describeGeneralEvent(ge);
            if (ev) {
                // 🔴 [2026-10-03 主人定] 面板讲**参军**，不报「本场是哪一仗、打谁」——
                //    玩家只入伍一次、之后 21 场随军连打，报战役名那句只对得上第一场（见 `enlistmentPanelText`）。
                const narrativeText = enlistmentPanelText(g.generalId);
                this.deps.showDialogue({
                    speaker: g.generalName,
                    portrait,
                    factionName,
                    text: narrativeText,
                    options: [
                        { label: ENLIST_OPTION_LABEL, accent: true, onPick: () => this.joinGeneralEvent(city, g, ev, null) },
                        { label: "告辞", onPick: () => this.leaveAndFindNextGeneral(city, g.generalId) },
                    ],
                });
                return;
            }
        }

        // 武将首次会面·历史经典战：第一次找到武将时触发真实历史场景对话，配备历史兵力直奔战场
        const fb = this.hasPendingFirstBattle(g.generalId);
        if (fb) {
            // 🔴 [2026-10-25 主人令「不去武将所在点」] 经典战场离本城 >300km → 他已在打仗的地方，
            //    本城不再原地触发，只把玩家指过去（攻城战＝被攻的城；野战＝战场）。
            if (this.firstBattleFrontSpot(g.generalId)) {
                this.showFirstBattleFrontRedirect(city, g, portrait, this.deps.cityManager.getFactionName(original), fb);
                return;
            }
            this.showFirstBattleDialogue(city, g, portrait, factionName, fb, null);
            return;
        }

        // 🔴 [2026-10-18 主人定「没有5000兵，不能出征」]
        // 🔴 [2026-10-21 主人定「此时告辞，然后应该换下一个人物接任务」] → 告辞按钮走统一出口
        const availableTroops = Math.floor((city.troops || 0) * 0.9);
        if (availableTroops < GameConfig.LEGION.MIN_ARMY_SIZE) {
            this.deps.showDialogue({
                speaker: g.generalName,
                portrait,
                factionName,
                text: `壮士远来。城中兵马不足五千，尚无力出征，请自便。`,
                options: [{ label: '告辞', onPick: () => this.leaveAndFindNextGeneral(city, g.generalId) }],
            });
            return;
        }

        if (city.factionId !== original) {
            const originalName = this.deps.cityManager.getFactionName(original);
            this.deps.showDialogue({
                speaker: g.generalName,
                portrait,
                factionName: originalName,
                text: `壮士远来辛苦。此城本是我${originalName}故土，如今为${factionName}所据，旧部含恨、父老翘首。`
                    + `某欲举义复国，苦无勇士相助。壮士若肯同举义旗，事成之日，${originalName}上下必不相负！`,
                options: [
                    { label: '⚔ 助其复国', accent: true, onPick: () => this.startRestoration(city, g, original) },
                    { label: '告辞', onPick: () => this.leaveAndFindNextGeneral(city, g.generalId) },
                ],
            });
            return;
        }
        const target = this.pickCampaignTarget(city);
        if (!target) {
            this.deps.showDialogue({
                speaker: g.generalName,
                portrait,
                factionName,
                text: `壮士远来。四境暂无敌患，${factionName}无事相托，请自便。`,
                options: [{ label: '告辞', onPick: () => this.leaveAndFindNextGeneral(city, g.generalId) }],
            });
            return;
        }
        const targetFactionName = this.deps.cityManager.getFactionName(target.factionId);
        this.deps.showDialogue({
            speaker: g.generalName,
            portrait,
            factionName,
            text: `壮士远来。【${target.name}】为${targetFactionName}所据，久为我${factionName}心腹之患。`
                + `某奉命出征，愿请壮士同行。`,
            options: [
                { label: `⚔ 随军出征【${target.name}】`, accent: true, onPick: () => this.startCampaign(city, g, target) },
                { label: '告辞', onPick: () => this.leaveAndFindNextGeneral(city, g.generalId) },
            ],
        });
    }

    // ── 「告辞」= 换下一个人物接任务 ──────────────────────────
    /**
     * 🔴🔴 [2026-10-21 主人令，逐字照录]
     *   「**开局接任务的时候，有的据点兵马不足五千，此时告辞，然后应该换下一个人物接任务。**」
     *
     *   故「告辞」不是「关掉对话框了事」：它是**不接这一位**，玩家必须立刻被带去**下一位在场武将**。
     *   落点两条：
     *     ① 记下「这一位已告辞」（`declinedGenerals`）——剧本链不再把他当目标、自动寻将也不优先找他；
     *     ② **立刻**换人（不等下一拍 tick，也不看自动模式开关）：剧本模式先让剧本链换下一位
     *        （刚告辞的那位被跳过），剧本链没有下一位 / 非剧本模式 → 走自动寻将那条现成的选人链。
     *
     * @param city      会面所在的据点（野外会面时为他的本城；可空）
     * @param generalId 刚告辞的那位武将（空 = 只关对话）
     */
    private leaveAndFindNextGeneral(city: City | null, generalId: string | null): void {
        this.releaseDialoguePinnedArmy();
        this.deps.closeDialogue();
        this.chronicleMeetCityId = null;
        if (this.preferredLiveGeneralId) {
            const failedId = this.preferredLiveGeneralId;
            this.preferredLiveGeneralId = null;
            this.onLiveJoinResolved?.({ ok: false, factionId: null, generalId: failedId, reason: '目标兵力不足五千或无法接战，积分已退回' });
        }
        if (generalId) {
            this.declinedGenerals.add(generalId);
            this.visitedGenerals.add(generalId);
            if (city) this.rememberVisit(city, generalId);
            // 这位武将那一仗还没打的记事也作废：人都告辞了，别让 resumePendingGeneralEvent 又把他找回来
            if (this.pendingEventGeneralId === generalId) {
                this.pendingEventGeneralId = null;
                this.pendingEventOptions = this.pendingEventOptions.filter((id) => id !== generalId);
            }
            this.headingToEventGeneralId = null;
            const fieldArmy = this.armyOfGeneral(generalId);
            if (fieldArmy && !fieldArmy.isScriptArmy && fieldArmy.id !== this.quest?.legionId) {
                delete (fieldArmy as { __scriptPinned?: boolean }).__scriptPinned;
                fieldArmy.scriptMarchExempt = false;
                this.deps.kickLegionAi(fieldArmy.id);
            }
            const name = getGeneralRecordByGeneralId(generalId)?.generalName ?? generalId;
            gameLog('expedition', `[玩家] 告辞：${name} → 换下一位武将`);
            // 编年史模式下「告辞」：当前事件按史实归属结算并推进至下一场，避免原地重弹同一位守将死循环
            if (isChronicleActive()) {
                const ev = currentChronicleEvent();
                if (ev && ev.kind === 'battle' && ev.leadGeneralId === generalId) {
                    if (ev.battle) {
                        this.applyChronicleCitiesAfter(ev.battle, true);
                        markFirstBattleCompleted(ev.leadGeneralId);
                        markClassicBattleCompleted(ev.battle);
                    }
                    advanceChronicle();
                    this.chronicleProceed();
                    return;
                }
            }
        }
        this.findNextGeneralNow();
    }

    /** 「告辞」之后立刻换人：剧本模式先让剧本链挑下一位，挑不到（或非剧本）就走自动寻将。 */
    private findNextGeneralNow(): void {
        const hero = this.deps.hero;
        if (hero.isAttached() || this.quest || hero.isHeld?.()) return;
        if (hero.autoPlan === 'script') {
            // 剧本模式：剧本链的目标若是刚告辞的那位，checkAndTriggerNextBattlefield 会跳过并返回 false
            this.headingToEventGeneralId = null;
            if (this.checkAndTriggerNextBattlefield()) return;
        }
        this.autoTravelToBestCity();
    }

    /**
     * 🔴 [2026-09-26 血训] **认脚本事件只许用「战场 id 优先、去年份前缀的标题兜底」**，不许拿标题全等查：
     *   任务/战场侧的标题是「海姆斯山战役」，脚本事件表里是「公元前335年 海姆斯山战役」，
     *   全等比较必然查空 —— 查空的后果不是报错，而是**逐段挂点静默失效**（退回起步一口气念完）。
     */
    private findScriptEvent(ev: { title?: string; battlefieldId?: string | null } | null): (typeof HISTORICAL_EVENT_SCRIPT)[number] | undefined {
        if (!ev) return undefined;
        const strip = (s: string) => String(s ?? '')
            .replace(/^公元前\s*\d+\s*年\s*/, '').replace(/^前\s*\d+\s*年\s*/, '')
            .replace(/\s+/g, '');
        const want = strip(ev.title ?? '');
        if (ev.battlefieldId) {
            const byBf = HISTORICAL_EVENT_SCRIPT.find((e) =>
                resolveEventBattlefieldId(e, (id) => findEventSite(id)) === ev.battlefieldId);
            if (byBf) return byBf;
        }
        if (!want) return undefined;
        return HISTORICAL_EVENT_SCRIPT.find((e) => strip(String(e.title ?? '')) === want);
    }

    /**
     * 获取战场的战役标准名称（统一为【XXX之战】/【XXX战役】/【XXX围城战】）
     * 🔴 [2026-09-16 主人定]「战场名称要写为XXX战役」
     * 🔴 [2026-11-08 主人令「战略地图上战场命名，不要用XXX战场，要用XXX之战，XXXX战役等」]
     *    没有剧本事件兜底时改走 `battlefieldBattleName()`，与地图标牌同一口径。
     */
    public getBattlefieldBattleTitle(bfId: string, fallbackName?: string): string {
        const fb = this.deps.battlefields?.findBattle(bfId);
        if (fb?.title) return fb.title;
        const bf = findEventSite(bfId);
        if (bf) return battlefieldBattleName(bf);
        const name = fallbackName ?? '历史战役';
        return /(之战|战役|之役|围城战|会战)$/.test(name) ? name : `${name}战役`;
    }

    /**
     * 🔴 [2026-09-14 主人定] 点击战场 → 打这一场真实战役。
     *
     * 主人的规矩逐条落在这里：
     *   ·「玩家要抵达战场才能触发」→ 先按玩家当前位置查距离，没到就只告诉他还差多远。
     *   ·「必须是武将在城」「一个战场只能打一次」→ 交给 checkReady 统一裁决。
     *   ·「玩家可以选择加入哪一方」→ 双方各一个选项，另给一个只看不打的选项。
     *   ·「战场名称要写为XXX战役」（2026-09-16 主人定）
     */
    public onBattlefieldClicked(bfId: string, bfName: string): void {
        const bfApi = this.deps.battlefields;
        if (!bfApi) return;
        const battleTitle = this.getBattlefieldBattleTitle(bfId, bfName);
        // 🔴 [2026-09-19 主人定] 玩家带着武将的军团赶到战场时**不再被「你正在军中」挡回**：
        //    原先这里是不由分说 `if (hero.isAttached()) { notify('你正在军中…'); return; }`，
        //    那是「玩家单骑点战场」那条老路的闸门。武将触发这条链上，玩家**本来就是随军来的** ——
        //    跟着自己的主帅走到战场，理应能选边开打。
        //    闸门保留原意（在军中不许另投一方），只放行一种情形：**这就是我随的这位武将的那一仗**。
        if (this.deps.hero.isAttached() && !this.isFollowingGeneralEvent(bfId)) {
            this.deps.notify('你正在军中，随军出征，军团解散前不可另投一方');
            return;
        }

        // 先看「能不能打」里与距离无关的那些（打过了 / 主帅在外 / 已有战事）
        // 随武将赶来的这一仗：他本人率领的赶路军团不算「主帅率军在外」
        const ownMarchArmyId = this.isFollowingGeneralEvent(bfId) ? this.quest?.legionId : undefined;
        const fbForRecall = bfApi.findBattle(bfId);
        if (fbForRecall) {
            if (fbForRecall.attackerGeneralId) this.recallEnemyGeneralFieldArmy(fbForRecall.attackerGeneralId, true);
            if (fbForRecall.defenderGeneralId) this.recallEnemyGeneralFieldArmy(fbForRecall.defenderGeneralId, true);
        }
        const hardBlock = bfApi.checkReady(bfId, undefined, ownMarchArmyId);
        if (hardBlock) { this.deps.notify(hardBlock); return; }

        // 没到战场 → 不是报错，是**自动赶过去**，到了再弹选边（主人：玩家要抵达战场才能触发）
        const far = bfApi.checkReady(bfId, this.deps.hero.getPosition(), ownMarchArmyId);
        if (far) {
            const pos = bfApi.locate(bfId);
            if (!pos) { this.deps.notify(far); return; }
            this.deps.notify(`${far}，正赶往【${battleTitle}】`);
            const ok = this.deps.hero.travelToPoint(pos, battleTitle, () => this.onBattlefieldClicked(bfId, battleTitle));
            const bf = findEventSite(bfId);
            if (ok && bf) this.startJourneyBriefing(bf);
            return;
        }

        const fb = bfApi.findBattle(bfId);
        if (!fb) { this.deps.notify(`【${battleTitle}】还没有配战役数据`); return; }

        const atkName = this.deps.cityManager.getFactionName(fb.attackerFactionId);
        const defName = this.deps.cityManager.getFactionName(fb.defenderFactionId);
        const atkGeneral = fb.attackerGeneralId
            ? getGeneralRecordByGeneralId(fb.attackerGeneralId)?.generalName ?? atkName : atkName;
        const defGeneral = fb.defenderGeneralId
            ? getGeneralRecordByGeneralId(fb.defenderGeneralId)?.generalName ?? defName : defName;

        // 🔴 [2026-09-19 主人令「谁的人物，玩家就帮谁」] 随武将而来的这一仗：**默认就是这位武将那一方**。
        //    见 `ownSideOfFollowingEvent` 的血训说明 —— accent 一给错，自动模式就会反帮敌人。
        //    自己单骑跑来战场（没随军）时才回到「可自择一方」的老口径。
        const ownSide = this.ownSideOfFollowingEvent(bfId);
        const ownGeneral = ownSide === 'attacker' ? atkGeneral : ownSide === 'defender' ? defGeneral : '';
        const otherSide: 'attacker' | 'defender' = ownSide === 'attacker' ? 'defender' : 'attacker';
        const otherGeneral = otherSide === 'attacker' ? atkGeneral : defGeneral;
        const otherFaction = otherSide === 'attacker' ? atkName : defName;

        const join = (side: 'attacker' | 'defender' | null) => {
            this.deps.closeDialogue();
            // 已经在战场上了 → 清掉「正奔赴【XXX战役】」的标注，HUD 动向栏不再指着这里
            // （单骑那条路由 travelToPoint 的抵达回调清；随军这条链没有那个回调，故在这里统一清）
            this.deps.hero.setTravelPointLabel(null);
            // 先结束选边暂停，再开战；开战后战术场景会接管暂停，不能再解除，
            // 否则引擎已冻结而 GameAppLoop 不走战术 tick，画面会停在大地图。
            this.deps.ensureUnpaused();
            const msg = bfApi.start(
                bfId,
                ({ attacker, defender }) => {
                    // 🔴 [2026-09-19 主人定] 战场上打的是**为这一仗生成的两支史实军团**，玩家先前随的
                    //    那支「赶路军团」到这里就功成身退 —— 必须收掉，否则两件事同时出问题：
                    //    ① 它身上还挂着这位武将（`army.generalId`），而战场准入要判「主帅在城，
                    //       不能东边打完西边又打」（`HistoricalEventManager.isGeneralAvailable`）；
                    //       不散掉这支军团，玩家自己跟着来的那一仗会被一句「主帅正率军在外」挡死。
                    //    ② 它不属于战场玩法，不会随 `withdrawBattlefieldLegions` 班师，
                    //       会变成棋盘上一支多出来的、没人管的军团。
                    //
                    // 🔴 [2026-09-23 主人三问「为什么玩家要脱离军团？为什么不能从第一战场继续行军？」]
                    //    **剧本期例外**：战场若**复用**了玩家随的这支军团当主力
                    //    （`HistoricalEventManager.reusableScriptArmy`）——那它就是主角的连续军团，
                    //    当然不能收，也不能再生成第二支。只有没被复用的情形（例如主角在**守方**的
                    //    攻城战：那一路守将必须落到**城**上，见 `reusableScriptArmy` 的说明）
                    //    才照旧收掉赶路军团、改用战场上新生成的那一支。
                    const hostIdNow = this.deps.hero.getHostLegionId();
                    const reusedByBattlefield = !!hostIdNow
                        && (attacker.id === hostIdNow || defender?.id === hostIdNow);
                    if (!reusedByBattlefield) this.disposeHostMarchLegion();
                    // 🔴 [2026-09-23 修] 赶路军团收掉后，任务改为盯**战场上本将那一方的史实军团**；
                    //    否则任务每拍检查发现赶路军团没了，就误报「❌ 军团覆灭，未能抵达【XX战役】」并丢掉任务，
                    //    打完也走不到 finishGeneralEvent 收尾。
                    const q = this.quest;
                    if (q?.kind === 'general_event' && q.event?.battlefieldId === bfId) {
                        const sideArmy = (side ?? ownSide ?? 'attacker') === 'attacker' ? attacker : defender;
                        if (sideArmy) q.legionId = sideArmy.id;
                    }
                    if (!side) return;   // 只观战
                    const host = side === 'attacker' ? attacker : defender;
                    // 剧本攻城战的守方是城、没有军团可随：只在旁观战
                    if (!host) { this.deps.notify(`守方凭城据守，无军可随，于城外观战`); return; }
                    const chosenFac = side === 'attacker' ? fb.attackerFactionId : fb.defenderFactionId;
                    const chosenGen = side === 'attacker' ? (fb.attackerGeneralId ?? null) : (fb.defenderGeneralId ?? null);
                    this.recordJoinAndAttach(chosenFac, host, chosenGen, null);
                },
                () => {
                    if (!side) return;   // 只观战
                    // 战后双方军团会撤场（见 withdrawBattlefieldLegions）。玩家若还挂在上面，
                    // 军团一没就成了"随一支不存在的军团"，所以这里把他放回单骑，好去找下一家。
                    //
                    // 🔴 [2026-09-23 主人三问「为什么玩家要脱离军团？为什么不能从第一战场继续行军？
                    //    历史上不是这样的吗？」] **剧本期不脱队**：主角军团打完不撤场
                    //    （见 `withdrawBattlefieldLegions` 的新判据），玩家自当继续随它东征 ——
                    //    既不脱队，也不该按"脱离军团"把功勋清零（`detach()` 里有那条统一铁律）。
                    //    只有乱斗模式（战场军团打完就散）才需要把玩家放回单骑另寻他处。
                    if (this.deps.hero.isAttached() && !isScriptPeriod()) {
                        this.deps.hero.detach();
                        this.deps.notify('解甲归为单骑，可另寻他处');
                    }
                    // 🔴 [2026-09-19 主人定] 武将触发的那条链，打完由这里收尾（战役名与结算一起报）
                    this.finishGeneralEvent(bfId, battleTitle);
                    this.emitChange();
                },
                ownMarchArmyId,
            );
            if (msg) { this.deps.notify(msg); return; }
        };

        // 🔴 [2026-09-23 主人定「玩家抵达战场后有必要选择势力吗？选择失败方干什么？又不是游戏，这是历史剧本」]
        //    剧本模式不弹选边：随归属武将而来就站他那一方；不是随他来的，站史实上的胜方。乱斗模式照旧选边。
        if (this.deps.hero.autoPlan === 'script') {
            const winner: 'attacker' | 'defender' = fb.result === 'defender_win' ? 'defender' : 'attacker';
            join(ownSide ?? winner);
            return;
        }

        // 🔴 [2026-09-19 主人令「抵达据点接任务…为什么自动接攻击方的？谁的人物，玩家就帮谁」]
        //    随军而来的这一仗：加粗高亮（= HUD 3 秒后自动确认的那一个）改成**自己主帅那一方**，
        //    文案也点明「你随他而来，自当与他并肩」；想换边的仍可手动转投，但不再默认站到对面去。
        if (ownSide) {
            this.deps.showDialogue({
                speaker: battleTitle,
                portrait: null,
                factionName: battleTitle,
                text: `${atkName}【${atkGeneral}】与${defName}【${defGeneral}】将于此地会战。`
                    + `壮士既随【${ownGeneral}】而来，此役自当与其并肩，共击${otherFaction}。`,
                options: [
                    { label: `⚔ 与${ownGeneral}并肩`, accent: true, onPick: () => join(ownSide) },
                    { label: `⚔ 转投${otherFaction}·${otherGeneral}`, onPick: () => join(otherSide) },
                    { label: '👁 只在旁观战', onPick: () => join(null) },
                    { label: '告辞', onPick: () => this.deps.closeDialogue() },
                ],
            });
            return;
        }

        this.deps.showDialogue({
            speaker: battleTitle,
            portrait: null,
            factionName: battleTitle,
            text: `${atkName}【${atkGeneral}】与${defName}【${defGeneral}】将于此地会战。`
                + `壮士既已亲临，可自择一方效力，亦可袖手旁观。`,
            options: [
                { label: `⚔ 助${atkName}·${atkGeneral}`, accent: true, onPick: () => join('attacker') },
                { label: `🛡 助${defName}·${defGeneral}`, onPick: () => join('defender') },
                { label: '👁 只在旁观战', onPick: () => join(null) },
                { label: '告辞', onPick: () => this.deps.closeDialogue() },
            ],
        });
    }

    // ══════════════════════════════════════════════════════════════════
    // 武将的史实战役（🔴 2026-09-19 主人定，「一个武将一个真实的历史事件」）
    //
    // 主人原话：「我希望和武将对话后，加入武将军团，然后触发事件任务。
    //   ……之前是时间来触发，我想改为找到武将后，第一次触发，每个武将一个真实的历史事件，
    //   然后就随机。」
    // 主人原话（乱斗）：「现在游戏是乱斗，所有先不要时间这个限定条件了，但是再写事件的时候，
    //   还要写上时间，万一以后还要用。」
    //
    // 落点只有三条，其余全部复用现成的战场玩法：
    //   ① 触发判据：`HistoricalEvent.generalId === 这位武将`（不看攻守主帅，也不看游戏年份）；
    //   ② 行军：军团（host）自己沿路网开赴战场坐标，玩家随军（attach 后位置本来就跟军团走）；
    //   ③ 开打：抵达后走**现成的** `onBattlefieldClicked` → 选边 → `startBattlefieldBattle`。
    // ══════════════════════════════════════════════════════════════════

    /**
     * 这位武将**此刻该接的那一场史实战役**。
     *
     * 🔴 [2026-09-19 主人定] 一位武将可以有**多场**戏（亚历山大东征 11 场），
     *    定案是「**按年份早→晚依次解锁**」：
     *    · 取他名下**还没打过**的战役里年份最早的那一场（打过 = 战场遗址已点亮）；
     *    · 全部打完 → 返回 null，他回到乱斗（主人定「第一次触发……然后就随机」）；
     *    · 某一场一时去不了（`bfRetryAfter` 里正在冷却，例如寻路失败）→ **退到下一场**，
     *      免得玩家的整条线被一个暂时到不了的战场钉死。
     */
    private generalEventFor(
        generalId: string,
    ): { event: HistoricalEvent; battlefieldId: string } | null {
        if (!generalId) return null;
        // 🔴 [2026-10-05 主人报障「我选乱斗模式，自动后，依然会执行剧本」]
        //    实测（headless Chrome，真 UI 下拉切乱斗）：抵达据点弹出的「⚔ 入伍随军」对话框
        //    3 秒后自动确认（见 `PlayerHUD.showDialogue` 的 accent 自动点）→ 走
        //    `onArrive` → 这条链 → 又接了亚历山大的「海姆斯山战役」，77 路 21 场照跑。
        //    口径（主人 2026-10-05）：「剧本的自动是去找亚历山大，走剧本 21 场；
        //      乱斗的自动是去找武将、找名将，按 62+3 个地区去找」——**两套玩法分开**。
        //    本函数是剧本链的唯一入口（`onArrive` 城中会面、`onMeetArmy` 野外会面两处都只经它），
        //    乱斗期返回 null → 两处都落回原有乱斗路（出征 / 复国 / 随军），剧本一场都不触发。
        if (this.deps.hero.autoPlan !== 'script') return null;
        const all = findHistoricalEventsOfGeneral(generalId, (id) => {
            const c = this.deps.cityManager.getCity(id);
            return c ? { lat: c.latitude, lng: c.longitude } : undefined;
        });
        if (!all.length) return null;
        const unfought = all.filter((h) => !isBattlefieldFought(h.battlefieldId));
        if (!unfought.length) return null;
        const now = Date.now();
        const reachable = unfought.find((h) => now >= (this.bfRetryAfter.get(h.battlefieldId) ?? 0));
        return reachable ?? unfought[0];
    }

    /**
     * 把一条史实事件摊成界面要用的几样：战役名、战场地名、坐标、对手主帅名。
     * 战场地名与坐标一律取自 `Battlefields`（**战场记录才是地名的真源**，标牌上显示的也是它）。
     */
    private describeGeneralEvent(
        hit: { event: HistoricalEvent; battlefieldId: string },
    ): {
        title: string; battlefieldId: string; battlefieldName: string;
        lat: number; lng: number;
        /** 攻城战：要打的那座城（赶路终点是**城**，不是史实战场坐标） */
        defenderCityId: string | null;
        /** 主人设定的行军路标（据点 id，按顺序经过） */
        marchWaypoints: string[];
        /** 战役背景说明（第三人称纪实） */
        description?: string | null;
        // 🔴 [2026-10-03] 原有一个 `dialogue?: string | null`（武将邀约第一人称台词）—— 已按「全剧 0 对话」物理删除。
        /** 战役背景播报旁白（攻城战等没有独立战场记录的，旁白写在事件上） */
        briefing?: string | null;
    } | null {
        const bf = findEventSite(hit.battlefieldId);
        if (!bf) return null;
        const data = hit.event.siegeData ?? hit.event.fieldBattleData;
        return {
            title: this.getBattlefieldBattleTitle(bf.id, bf.name),
            battlefieldId: bf.id,
            battlefieldName: bf.name,
            lat: bf.lat,
            lng: bf.lng,
            // 🔴 [2026-10-03] 原有一个 `foeGeneralName`（对手主帅名）—— 只给会面面板那句「与【对手】展开【战役】」用；
            //    面板改成「报名参军一句话，不报本场是哪一仗」后它再没人读，连同 `foeId` 一并删掉（不留死字段）。
            // 🔴 [2026-09-19 主人定「建立一个一之谷战场」] 攻城战的赶路终点：
            //   · **战场要塞**（`targetBattlefieldId`）→ 就是这块战场本身的坐标；
            //   · 普通攻城（打下某座**据点**）→ 那座城的坐标。
            //   原先一律取 `defenderCityId`，一之谷改成打战场后就没有城可取了。
            defenderCityId: hit.event.type === 'siege' && !hit.event.siegeData?.targetBattlefieldId
                ? (hit.event.siegeData?.defenderCityId ?? null)
                : null,
            marchWaypoints: [...(data?.marchWaypoints ?? [])],
            description: hit.event.description?.trim() || null,
            // 🔴 [2026-10-03] `dialogue` 已按「全剧 0 对话」从类型与数据里物理删除，这里不再透出。
            briefing: hit.event.briefing?.trim() || null,
        };
    }

    // ══════════════════════════════════════════════════════════════════
    // 终局一路（战场 → 终局落点，如 科塞亚 ➜ 巴比伦）
    //
    // 🔴 [2026-10-03 主人怒斥「其他路都没问题，为什么偏偏最后一路修了这么多次？不能统一逻辑吗」]
    //    病根：其余 76 路都是「任务 → 行军 → 抵达」同一条链；最后一路没有战斗，前两版另造了一套
    //    独立状态机（pending / queued / epilogue 三个状态字段 + 自己的铺路 + 自己的抵达），
    //    于是战斗刚结束那一拍的各种闸（交战标记、战后休整、路径被清）它全得自己再扛一遍。
    //    现在：终局一路就是**一个没有战斗的 general_event 任务**（event.terminal），
    //    铺路 `startMarchToBattlefield`、卡住重铺 `followPendingGeneralEvent`、抵达回调
    //    `onHostReachBattlefield`、转乱斗前的 `!this.quest` 闸，全部复用现成的；
    //    只多一个看门狗（watchTerminalLeg）：45 秒不动 / 旁白卡住就收尾，**绝不死锁**。
    // ══════════════════════════════════════════════════════════════════

    /** 终局一路已走完（或兜底放弃）；之后不再重启 */
    private terminalSettled = false;
    /** 终局一路的行军监视：抵达时刻 / 最近一次挪动 */
    private terminalWatch: { arrivedAt: number | null; lastPos: { lat: number; lng: number } | null; lastMoveAt: number } | null = null;
    /** 战斗刚结束、军团交战标记还没放手时，等待的起点（真实毫秒） */
    private terminalWaitSince = 0;
    private terminalInfoCache: { bfId: string; pre: string; text: string; dest: City; title: string } | null | undefined = undefined;

    /**
     * 这一场的路表若以「战场 → 某城」收尾，那一路是**战后班师**：
     * 旁白最后一段拆出来留到战毕念，赶赴战场的路上只念前面各段。
     */
    private epilogueOf(
        scriptEv: unknown, text: string,
    ): { pre: string; text: string; dest: City; title: string } | null {
        const n = HISTORICAL_EVENT_SCRIPT.indexOf(scriptEv as never);
        if (n < 0) return null;
        const seg = SCRIPT_ROAD_SEGMENTS.find((s) => s.scene === n + 1);
        const last = seg?.roads[seg.roads.length - 1];
        if (!seg || !last || !last.from.startsWith('⚔')) return null;
        const dest = this.deps.cityManager.getCities().find((c) => c.name === last.to);
        if (!dest) return null;
        const parts = text.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
        if (parts.length < 2) return null;
        const tail = parts.pop() as string;
        return { pre: parts.join('\n\n'), text: tail, dest, title: `班师${dest.name}` };
    }

    /** 终局一路的静态信息（末场战场、落点、旁白最后一段）；据点没加载完时不缓存 */
    private terminalLegInfo(): { bfId: string; pre: string; text: string; dest: City; title: string } | null {
        if (this.terminalInfoCache !== undefined) return this.terminalInfoCache;
        if (!this.deps.cityManager.getCities().length) return null;
        const last = HISTORICAL_EVENT_SCRIPT[HISTORICAL_EVENT_SCRIPT.length - 1];
        const posOf = (id: string) => {
            const c = this.deps.cityManager.getCity(id);
            return c ? { lat: c.latitude, lng: c.longitude } : undefined;
        };
        const bfId = last ? resolveEventBattlefieldId(last, posOf) : null;
        const text = ((bfId ? findEventSite(bfId)?.briefing : null) ?? last?.briefing ?? '').trim();
        const split = last && bfId ? this.epilogueOf(last, text) : null;
        this.terminalInfoCache = split && bfId ? { bfId, ...split } : null;
        return this.terminalInfoCache;
    }

    /** 终局一路此刻是否还没走：末场已打完、军团还没到落点（走完 / 放弃后恒 null） */
    private terminalLegPending(): { bfId: string; pre: string; text: string; dest: City; title: string } | null {
        if (this.terminalSettled || this.deps.hero.autoPlan !== 'script' || !this.deps.hero.autoMode) return null;
        const info = this.terminalLegInfo();
        if (!info || !isBattlefieldFought(info.bfId)) return null;
        const hid = this.deps.hero.getHostLegionId();
        const host = hid ? this.deps.legionManager.getLegionById(hid) : null;
        if (!host || host.isDestroyed) return null;
        if (getEuclideanDistance(host.getPosition(), { lat: info.dest.latitude, lng: info.dest.longitude }) * 111 <= 15) return null;
        return info;
    }

    /** 接在「下一场战场」之后的链条上：没有下一场了，就开拔去终局落点。true = 已开拔 / 正在等 */
    private startTerminalLeg(): boolean {
        const info = this.terminalLegPending();
        if (!info || this.quest || !roadRegistry.isInitialized()) return false;
        const hid = this.deps.hero.getHostLegionId();
        const host = hid ? this.deps.legionManager.getLegionById(hid) : null;
        if (!host) return false;
        // 战术模式刚结算完，交战标记可能还没放手：等一等，等不到就强行解除（别把剧本钉死）
        if (host.getIsInCombat()) {
            if (!this.terminalWaitSince) this.terminalWaitSince = Date.now();
            if (Date.now() - this.terminalWaitSince < 10000) return true;
            gameLog('expedition', '[玩家] 终局一路：军团交战标记超过 10 秒未放，强行解除');
            host.clearExternalCombatState();
        }
        this.terminalWaitSince = 0;
        host.clearPostBattleRest();
        const dest = info.dest;
        const last = HISTORICAL_EVENT_SCRIPT[HISTORICAL_EVENT_SCRIPT.length - 1];
        const generalId = last?.generalId ?? host.generalId ?? '';
        const factionId = host.getFactionId();
        this.quest = {
            kind: 'general_event',
            cityId: dest.id,
            cityName: dest.name,
            factionId,
            factionName: this.deps.cityManager.getFactionName(factionId),
            generalId,
            generalName: getGeneralRecordByGeneralId(generalId)?.generalName ?? '',
            legionId: host.id,
            targetCityId: dest.id,
            targetCityName: dest.name,
            event: {
                battlefieldId: '',
                battlefieldName: dest.name,
                title: info.title,
                lat: dest.latitude,
                lng: dest.longitude,
                defenderCityId: null,
                terminal: true,
            },
        };
        this.marchBattlefieldId = null;
        this.marchWaypointsLeft = [];
        this.armyMarchPoint = null;
        this.terminalWatch = { arrivedAt: null, lastPos: null, lastMoveAt: Date.now() };
        this.startMarchToBattlefield(host, { lat: dest.latitude, lng: dest.longitude }, false, 0);
        this.deps.hero.setTravelPointLabel(info.title);
        this.startJourneyBriefing(null, info.title, info.text, []);
        gameLog('expedition', `[玩家] 终局一路：军团自战场开赴【${dest.name}】`);
        this.emitChange();
        return true;
    }

    /** 军团抵达终局落点（由 onHostReachBattlefield 转来）：停止重铺，等旁白念完由看门狗收尾 */
    private onTerminalArrived(): void {
        this.armyMarchPoint = null;
        if (this.terminalWatch && this.terminalWatch.arrivedAt === null) this.terminalWatch.arrivedAt = Date.now();
    }

    /** 终局一路收尾（正常到达或兜底放弃）：清任务、动向栏与旁白，剧本随即转乱斗 */
    private finishTerminalLeg(why: string | null): void {
        if (why) gameLog('expedition', `[玩家] 终局一路收尾：${why}`);
        this.terminalSettled = true;
        this.terminalWatch = null;
        this.quest = null;
        this.armyMarchPoint = null;
        this.deps.hero.setTravelPointLabel(null);
        this.clearJourneyBriefing();
        // 🔴 [2026-10-03 主人令]「剧本结束后，远征军要解散，这样才能正确进入乱斗模式」
        //    病灶（改前）：本函数只清任务/动向栏/旁白，**人还 attach 在那支剧本军团（远征军）上**；
        //      而乱斗模式的自动链要 `!hero.isAttached()` 才启动（见本文件 tick 里 canAdvance 的判据，
        //      切乱斗后 scriptChain 为假）→ 模式切了、人却被钉在远征军上，
        //      寻将 / 赶路 / 入伍一步都跑不起来，只能一路跟着那支军团走到底。
        //    口径（主人 2026-10-03 亲定）：解散＝脱离军团，按**既有唯一口径**办 ——
        //      `detach()` 的「功勋归零降职 + 退出势力」（见 PlayerHero.detach 头注那条统一铁律）。
        //    ⚠️ 顺序：**先 disband 再 detach**，让 hostLegionId 在同一拍清空；
        //      否则下一帧 PlayerHero.update 会走「军团没了」那条路触发 onHostLost，
        //      而它会置 postDefeatHunt（「下次寻将避开战场周边」）—— 那是战败语义，收官不该沾。
        const hostId = this.deps.hero.getHostLegionId();
        const host = hostId ? this.deps.legionManager.getLegionById(hostId) : null;
        if (host && !host.isDestroyed) {
            host.disband();
            gameLog('expedition', `[玩家] 剧本收官：远征军 ${host.name} 班师解散（玩家脱离军团，转乱斗）`);
            this.deps.hero.detach();
        }
        this.emitChange();
    }

    /**
     * 终局一路的看门狗（每拍）：行军 / 重铺 / 抵达都走通用链，这里只管「别死锁」。
     * 抵达 → 等最后一段旁白念完（卡住最多再等 45 秒）；45 秒原地不动 → 放弃班师。
     */
    private watchTerminalLeg(): void {
        const q = this.quest;
        const w = this.terminalWatch;
        if (!q?.event?.terminal || !w) return;
        const host = this.deps.legionManager.getLegionById(q.legionId);
        const now = Date.now();
        if (!host || host.isDestroyed) { this.finishTerminalLeg('军团已不在'); return; }
        const pos = host.getPosition();
        const dest = { lat: q.event.lat, lng: q.event.lng };
        if (w.arrivedAt === null && getEuclideanDistance(pos, dest) * 111 <= 5) this.onTerminalArrived();
        if (w.arrivedAt !== null) {
            if ((!this.briefingBusy && this.briefingPending === null) || now - w.arrivedAt > 45000) this.finishTerminalLeg(null);
            return;
        }
        if (!w.lastPos || getEuclideanDistance(pos, w.lastPos) * 111 >= 0.5) {
            w.lastPos = { lat: pos.lat, lng: pos.lng };
            w.lastMoveAt = now;
        }
        const idle = now - w.lastMoveAt;
        if (idle > 10000 && host.getIsInCombat()) host.clearExternalCombatState();   // 交战标记残留 → 解除
        if (idle > 45000) this.finishTerminalLeg('军团 45 秒原地不动，放弃班师');       // 兜底：不死锁
    }

    /** 玩家此刻随的这位武将，打的是不是这个战场（是 → 放行「在军中也能开打」） */
    private isFollowingGeneralEvent(bfId: string): boolean {
        const q = this.quest;
        return !!q && q.kind === 'general_event' && q.event?.battlefieldId === bfId;
    }

    /**
     * 玩家随的那位武将，在他自己那一仗里站**哪一方**。
     *
     * 🔴 [2026-09-19 主人令「谁的人物，玩家就帮谁」] 血训：HUD 对话是「3 秒后自动点 accent 那一个」，
     *    而选边对话原先把 accent **永远给攻方** —— 玩家跟着楠木正成去守千早城，
     *    自动确认却把他塞进**攻方**，等于反帮敌人。
     *    故此处给出「本将所在的一方」，供选边默认用。没随军 / 本将不在阵中 → null（回到自择一方）。
     */
    private ownSideOfFollowingEvent(bfId: string): 'attacker' | 'defender' | null {
        if (!this.isFollowingGeneralEvent(bfId)) return null;
        const gid = this.quest?.generalId;
        if (!gid) return null;
        const fb = this.deps.battlefields?.findBattle(bfId);
        if (!fb) return null;
        if (fb.attackerGeneralId === gid) return 'attacker';
        if (fb.defenderGeneralId === gid) return 'defender';
        return null;
    }

    /**
     * 入伍 + 接下这位武将的史实战役。
     * @param army 已在野外的现成军团（野外会面走这条）；城内对话时为 null（自己起兵）
     */
    private joinGeneralEvent(
        city: City,
        g: { generalId: string; generalName: string; portrait: string },
        ev: { title: string; battlefieldId: string; battlefieldName: string; lat: number; lng: number; defenderCityId?: string | null; marchWaypoints?: string[] },
        army: Army | null,
        /** 🔴 [2026-09-23] true = **剧本期连续行军**续接下一场（军团与玩家都在场上）：
         *  此时"自某城起兵奔赴"那两条播报/日志是错的（人根本没回城），由调用方自己打。 */
        continuation = false,
    ): void {
        if (army && this.dialoguePinnedArmyId === army.id) this.dialoguePinnedArmyId = null;
        else this.releaseDialoguePinnedArmy();
        this.deps.closeDialogue();
        // 接下这一位 = 「告辞过谁」这一轮作废（告辞只是这一次不接，不是永远不见）
        this.declinedGenerals.clear();   // 接了任务 = 「告辞过谁」这一轮作废（告辞只是这一次不接，不是永远不见）
        // 🔴 [2026-09-23 主人报障「第一事件结束后，军团就消失了，玩家原地不动，没有继续第二事件」]
        //    **谈定这一仗 = 「赶去与他会面」这件事作废**，标记必须在这里清掉。
        //    不清的后果（实机复现，非推测）：
        //      ① 抵达城 → onArrive 把标记清成 null → 弹对话（对话框自己把游戏**暂停**）；
        //      ② 就在**同一帧**里 `playerQuests.tick()` 还会跑一遍（暂停判定在帧首，已经过去了）
        //         → 又走 checkAndTriggerNextBattlefield → 此刻玩家已在城中 → travelToCity 走
        //         「已在城里」分支 → 标记**又被设成这位武将**（此后 tick 见到「标记 === owner」
        //         就直接 return true 不再重铺，对话因此不会被反复重建）；
        //      ③ 3 秒后对话自动确认入伍 → quest 建立 → tick 不再进那条分支
        //         → **标记就永久钉在 owner 上了**；
        //      ④ 第一场打完（quest 清空）→ 第二场的归属武将**还是他**（亚历山大 11 场戏都归他）
        //         → `headingToEventGeneralId === owner` 成立 → checkAndTriggerNextBattlefield 每拍
        //         返回 true 却一步不动 → 玩家钉死在上一处战场上；第三场、第四场同理。
        //    症状与 §16.2 第 33 条（`getScriptedWinner` 那次「打完不动 / 下一场衔接断」）同族，
        //    但根因不同：那次是主角被销毁，这次是这个「防重铺」标记成了僵尸状态。
        this.headingToEventGeneralId = null;
        // 🔴 [2026-09-23] 剧本模式：军团属于这一仗里本将那一方的势力（出发据点可能是别家的城），
        //    也不抽出发据点的城防（史实军团的兵力来自事件数据）
        const scriptSideFaction = this.deps.hero.autoPlan === 'script' ? this.sideFactionOf(ev.battlefieldId, g.generalId) : null;
        const cityTroopsBefore = city.troops;
        const validArmy = (army && !army.isDestroyed ? army : null) ?? this.armyOfGeneral(g.generalId);
        if (validArmy) {
            this.deps.legionManager.disconnectArmyFromCombat?.(validArmy.id);
        }
        const host = validArmy ?? this.raiseLegion(city, scriptSideFaction ?? city.factionId, g, city.id);
        if (!validArmy && scriptSideFaction) city.troops = cityTroopsBefore;
        if (!host) {
            this.deps.notify('起兵失败（军团未能建立）');
            return;
        }
        // 🔴 [2026-09-23 主人定「路上就显示史实兵力和军团名」] 赶路军团直接用这一仗的史实兵力与军团名
        //    （如亚历山大 35000、古典时代马其顿军团·伙伴骑兵），与战场上生成的史实军团同源。
        //    只在剧本模式；乱斗模式保持原样（起兵 = 本城兵力九成）。
        const scriptMode = this.deps.hero.autoPlan === 'script';
        if (validArmy && scriptSideFaction && host.getFactionId() !== scriptSideFaction) {
            host.setFactionId(scriptSideFaction);
        }
        const side = scriptMode ? this.deps.battlefields?.sideOfGeneral?.(ev.battlefieldId, g.generalId) : null;
        if (side) {
            host.setTroops(side.troops);
            host.name = side.legionName;
        }
        applyLegionCultureComposition(host, host.cultureRegion ?? undefined);
        const factionId = host.getFactionId() || city.factionId;
        const factionName = this.deps.cityManager.getFactionName(factionId);
        this.quest = {
            kind: 'general_event',
            cityId: city.id,
            cityName: city.name,
            factionId,
            factionName,
            generalId: g.generalId,
            generalName: g.generalName,
            legionId: host.id,
            // 「目标」是战场：这两个字段照旧填，任务条/HUD 用的是 event.title
            targetCityId: city.id,
            targetCityName: ev.battlefieldName,
            event: {
                battlefieldId: ev.battlefieldId,
                battlefieldName: ev.battlefieldName,
                title: ev.title,
                lat: ev.lat,
                lng: ev.lng,
                defenderCityId: ev.defenderCityId ?? null,
            },
        };
        // 记一笔「这一仗还没打完、归属这位武将」：中途被打断（军团覆灭/离队）时靠它把战役接回来
        this.pendingEventGeneralId = g.generalId;
        if (!this.pendingEventOptions.includes(g.generalId)) this.pendingEventOptions.unshift(g.generalId);
        // 🔴 随军：**先 attach 再驱动军团**。attach 之后玩家位置每帧跟着 host 走（PlayerHero.update），
        //    所以只要把 host 送出去，玩家就在他身边，不需要另给玩家开一条「在军中还能自己走」的路。
        this.recordJoinAndAttach(factionId, host, g.generalId, city);
        this.deps.ensureUnpaused();
        // 🔴 钉住这支军团，不让 AI 行为树把它拉去攻别的城：本仗有**史实目标**，不是乱斗选目标。
        //    走引擎既有的 `__scriptPinned`（AIController.tickArmy 第一句就 return）——
        //    不新加任何开关，也不改行为树。
        (host as Army & { __scriptPinned?: boolean }).__scriptPinned = true;
        // 与剧本军同口径：赶路途中不主动与别人交战（免得半路被野战拦住去不了战场）
        host.scriptMarchExempt = true;
        // 本仗由剧本路线接管，取消起兵时的普通行军路径。
        host.stopMovement(false);
        this.armyMarchPoint = null;
        // 攻城战：赶路终点是**被攻的那座城**（战场标牌仍在史实地点，那是给玩家看的地理参照）
        const defCity = ev.defenderCityId ? this.deps.cityManager.getCity(ev.defenderCityId) : null;
        // 🔴 [2026-09-24 主人令「按历史」] 剧本期：行军终点 = 本方对阵位（开战复用这支军团时就摆在这里），
        //    不再先走到战场正中心、开战又被拽回阵位（实测瞬移 15 公里）。乱斗照旧。
        // 🔴 [2026-09-25 主人「不然我连线干什么，你能不能一步到位」] 剧本野战、战场连了路（或归为一点）：
        //    沿主人画的路开进战场，在离战场 BATTLE_STAND_KM 处停下列阵（见 startMarchToBattlefield）。
        const bfNode = scriptMode && !defCity ? battlefieldRoadNode(ev.battlefieldId) : null;
        this.marchBattlefieldId = bfNode ? ev.battlefieldId : null;
        const stand = scriptMode && !bfNode && !defCity ? this.deps.battlefields?.standOfGeneral?.(ev.battlefieldId, g.generalId) ?? null : null;
        const marchTarget = (bfNode ? { lat: bfNode.lat, lng: bfNode.lng } : null)
            ?? (defCity
                ? { lat: defCity.latitude, lng: defCity.longitude }
                : null)
            ?? stand
            ?? { lat: ev.lat, lng: ev.lng };
        // 行军路标只在剧本模式走；乱斗模式照旧走最近的路
        this.marchWaypointsLeft = scriptMode ? [...(ev.marchWaypoints ?? [])] : [];
        // 行军纵队（长蛇阵）由 Army.updateColumnMarch 统一管：起步才变纵队、离终点 40 公里展开；攻城战在城外 BATTLE_STAND_KM 停下列阵
        this.startMarchToBattlefield(host, marchTarget, false, defCity ? BATTLE_STAND_KM : 0);
        // 与战场玩法同一条赶路播报（HUD 动向栏也跟着显示【XXX战役】）
        this.deps.hero.setTravelPointLabel(ev.title);
        // 🔴 [2026-09-25 主人「不是战斗结束后播报，是军团开始移动的时候播报」]
        //    攻城战没有战场记录，它的旁白写在**事件**上（`ev.briefing`）—— 这里按事件标题回查脚本取出来，
        //    兵团一起步就念（原来只认 `bf.briefing`，攻城战那一场等于没有播报 ✗）。
        // 🔴 [2026-09-26 血训 · 真机里逐段挂点一直没生效] **不许按标题全等查脚本事件**：
        //    任务里的标题是 `getBattlefieldBattleTitle()` 给的「海姆斯山战役」（**没有「公元前335年」前缀**），
        //    而脚本事件表里的标题是「公元前335年 海姆斯山战役」—— `e.title === ev.title` 永远 false，
        //    于是 `scriptEv` 恒为 undefined → 锚点一个都读不到 → **一直在「起步一口气念完」**
        //    （真机实测：`briefingBounds` 长度 0，与「逐段生效」的静态探针结论相反）。改按「战场 id 优先、去前缀标题兜底」认。
        const scriptEv = this.findScriptEvent(ev);
        // 🔴 [2026-09-26 主人「第二段你听听」] **锚点必须从「真正要念的那段文字」里读**：
        //    野战场（场1/4/7/10/11/14/18/20）的旁白写在**战场记录** `bf.briefing` 上，
        //    而 `scriptEv.briefing` 是空的 —— 原来这里传的是后者，锚点一个都读不到，
        //    那几场全退回「起步一口气念完」（按路标分段白做了）。现按 bf 优先、事件兜底。
        const bfSite = findEventSite(ev.battlefieldId) ?? null;
        const briefText = (bfSite as any)?.briefing ?? scriptEv?.briefing ?? undefined;
        // 🔴 [2026-10-03 主人报障「亚历山大剧本没有最后一路：科塞亚 ➜ 巴比伦」] 末场战后还有一路班师：
        //    旁白最后一段（挂在战场节点之后）不在赶赴战场的路上念，留到战毕后军团真走这一路时再念。
        const epi = scriptEv ? this.epilogueOf(scriptEv, briefText ?? '') : null;
        this.startJourneyBriefing(
            bfSite, ev.title, scriptEv?.briefing ?? undefined,
            this.scriptSegmentStarts(scriptEv ?? null, epi ? epi.pre : briefText, !!epi),
            epi?.pre,
        );
        if (!continuation) {
            gameLog('expedition',
                `[玩家] 武将史实战役：${g.generalName} 率 ${host.name} 自 ${city.name} 奔赴【${ev.title}】`);
        }
        this.emitChange();
    }

    /** 这一趟还没走到的行军路标（据点 id，按顺序） */
    private marchWaypointsLeft: string[] = [];

    /**
     * 🔴 [2026-09-24] 最后一段在路上离目标最近的那一点下路，直奔目标，别走过头再折回。
     *    实测格拉尼库斯：寻路终点落在路网节点（原格拉尼库斯城，阵位以东 15 公里），
     *    而路其实在阵位 5.7 公里外经过 → 军团走到节点再掉头往西 15 公里 = 回头路。
     */
    private leaveRoadNearest(leg: { lat: number; lng: number }[], target: { lat: number; lng: number }): { lat: number; lng: number }[] {
        if (leg.length < 3) return leg;
        // 在每一段路上求离目标最近的那一点（路网里常有几十上百公里一笔直连的长边，只看顶点会漏）
        let bestSeg = -1;
        let bestPt: { lat: number; lng: number } | null = null;
        let bestD = Infinity;
        for (let i = 0; i < leg.length - 2; i++) {   // 最后一段是「节点 → 目标」的离路直线，不参与
            const a = leg[i], b = leg[i + 1];
            if ((a as { sea?: boolean }).sea || (b as { sea?: boolean }).sea) continue;   // 海上不下路
            const dx = b.lng - a.lng, dy = b.lat - a.lat;
            const len2 = dx * dx + dy * dy;
            const t = len2 > 0 ? Math.max(0, Math.min(1, ((target.lng - a.lng) * dx + (target.lat - a.lat) * dy) / len2)) : 0;
            const p = { lat: a.lat + dy * t, lng: a.lng + dx * t };
            const d = getEuclideanDistance(p, target);
            if (d < bestD) { bestD = d; bestSeg = i; bestPt = p; }
        }
        if (!bestPt || bestSeg < 0) return leg;
        // 路本来就是在最后一个节点离目标最近：照原路走
        const lastNodeD = getEuclideanDistance(leg[leg.length - 2], target);
        if (bestD >= lastNodeD - 1e-9) return leg;
        if (bestD * 111 > 15) return leg;             // 路离目标还远：不拿长直线去抄近道，照原路走
        return [...leg.slice(0, bestSeg + 1), bestPt, target];
    }

    /** 路标段 + 最后一段拼成一条路；最后一段不通 → null（交给调用方兜底） */
    private withViaPath(
        via: { lat: number; lng: number }[],
        last: { lat: number; lng: number }[] | null,
    ): { lat: number; lng: number }[] | null {
        if (!last || last.length < 2) return null;
        return via.length ? [...via, ...last.slice(1)] : last;
    }

    /**
     * 续路时去掉已经走过的路标：军团已进入该据点 15 公里以内，说明已到达过该据点。
     * 🔴 [2026-09-29 修复] 绝不使用「军团离下站 < 路标离下站」的直线比较！
     * 在折返/迂回路线（如 海姆斯山 -> 德鲁斯塔尔 -> 特尔诺沃）上，海姆斯山到特尔诺沃 68km 远小于
     * 德鲁斯塔尔到特尔诺沃 213km，会导致德鲁斯塔尔被 100% 误杀，大军直接跳过德鲁斯塔尔直奔索非亚。
     */
    private dropPassedWaypoints(pos: { lat: number; lng: number }): void {
        while (this.marchWaypointsLeft.length) {
            const wp = this.deps.cityManager.getCity(this.marchWaypointsLeft[0]);
            if (!wp) { this.marchWaypointsLeft.shift(); continue; }
            const wpPos = { lat: wp.latitude, lng: wp.longitude };
            const reached = getEuclideanDistance(pos, wpPos) * 111 <= 15;
            if (reached) {
                this.marchWaypointsLeft.shift();
                continue;
            }
            break;
        }
    }

    /** 军团自己沿路网开赴战场坐标（玩家随军，位置跟着走） */
    /** 剧本野战沿路开进的战场（连了路的战场 id；null = 按旧的对阵位兜底） */
    private marchBattlefieldId: string | null = null;

    private startMarchToBattlefield(host: Army, target: { lat: number; lng: number }, resume = false, standBeforeKm = 0): void {
        if (this.marchBattlefieldId && this.startMarchAlongBattlefieldRoad(host, resume)) return;
        // 🔴 [2026-09-19 主人定「把战场和据点分开」] **本来就在战场上**（战场自带攻守、军团就生成在战场）
        //    → 没有"赶路"这一段，立刻接战。否则 `moveAlongPath` 收到零长路径不会触发抵达回调，
        //    玩家会永远站在战场上等一个不会来的对话框。
        if (getEuclideanDistance(host.getPosition(), target) * 111 <= 2) {
            this.armyMarchPoint = { lat: target.lat, lng: target.lng };
            this.onHostReachBattlefield();
            return;
        }
        if (!roadRegistry.isInitialized()) return;
        const from = host.getPosition();
        // 🔴 [2026-09-23 主人定「军团按你设的路线走」] 先依次经过主人设的行军路标（据点），最后一段奔战场。
        //    续路时（卡住重铺）已走过的路标不再回头去走（见 dropPassedWaypoints）。
        if (resume) this.dropPassedWaypoints(from);
        let legStart: { lat: number; lng: number } = from;
        const viaPath: { lat: number; lng: number }[] = [];
        for (const wpId of this.marchWaypointsLeft) {
            const wp = this.deps.cityManager.getCity(wpId);
            if (!wp) continue;
            const wpPos = { lat: wp.latitude, lng: wp.longitude };
            const leg = findPathFromPoint(legStart, wpPos);
            if (!leg || leg.length < 2) {
                gameLog('expedition', `[玩家] 行军路标【${wp.name}】无路可达，跳过`);
                continue;
            }
            viaPath.push(...(viaPath.length ? leg.slice(1) : leg));
            legStart = wpPos;
        }
        const lastLeg = findPathFromPoint(legStart, target);
        let path = this.withViaPath(viaPath, lastLeg ? this.leaveRoadNearest(lastLeg, target) : null);
        if (!path || path.length < 2) {
            // 战场不在路网上（波斯门深在扎格罗斯山里就是这种）→ 沿路网走到最近那座城，
            // 最后一段直奔战场。与 `PlayerHero.travelToPoint` 同一套兜底，别再写第二套。
            const anchor = roadRegistry.getNearestCityPos(target.lat, target.lng, 5);
            if (anchor) {
                const via = findPathFromPoint(legStart, anchor);
                if (via && via.length >= 2) path = this.withViaPath(viaPath, this.leaveRoadNearest([...via, target], target));
            }
        }
        if (!path || path.length < 2) {
            this.deps.notify(`无路可达【${this.quest?.event?.battlefieldName ?? '战场'}】`, undefined, true);
            return;
        }
        // 攻城战沿路接近城池：在离城 standBeforeKm 处停步，直接在来路一侧城外列阵，不踩进城心
        if (standBeforeKm > 0 && path.length >= 2) {
            const cut = cutPathBeforeEnd(path, standBeforeKm);
            path = cut.path;
            target = cut.stand;
        }
        const marchPath = joinStartToRoadPolyline(from, path, GameConfig.ROAD.JOIN_EPS);
        if (marchPath.length >= 2) {
            host.lastPath = marchPath.map((p) => ({ lat: p.lat, lng: p.lng, sea: (p as { sea?: boolean }).sea }));
        }
        host.setTargetCity(null);
        host.setOnArriveCallback(() => this.onHostReachBattlefield());
        host.moveAlongPath(marchPath.slice(1).map((p) => ({ lat: p.lat, lng: p.lng, sea: (p as { sea?: boolean }).sea })));
        this.armyMarchPoint = { lat: target.lat, lng: target.lng };
    }

    /**
     * 🔴 [2026-09-25] 沿主人画的战场支线开进战场：先走完行军路标，最后一段沿路网走向战场节点，
     * 在离战场 BATTLE_STAND_KM（沿路量）处停下 —— 那一点就是本方阵位（armyMarchPoint），
     * 开战时原地不动、对手隔着战场与之对称（HistoricalEventManager.startBattlefieldBattle）。
     * @returns false = 这条路铺不出来，交回原来的对阵位兜底
     */
    private startMarchAlongBattlefieldRoad(host: Army, resume: boolean): boolean {
        const bfId = this.marchBattlefieldId;
        const node = bfId ? battlefieldRoadNode(bfId) : null;
        if (!bfId || !node || !roadRegistry.isInitialized()) return false;
        const from = host.getPosition();
        if (resume) this.dropPassedWaypoints(from);
        let legStart: { lat: number; lng: number } = from;
        const viaPath: { lat: number; lng: number }[] = [];
        for (const wpId of this.marchWaypointsLeft) {
            const wp = this.deps.cityManager.getCity(wpId);
            if (!wp) continue;
            const wpPos = { lat: wp.latitude, lng: wp.longitude };
            const leg = findPathFromPoint(legStart, wpPos);
            if (!leg || leg.length < 2) {
                gameLog('expedition', `[玩家] 行军路标【${wp.name}】无路可达，跳过`);
                continue;
            }
            viaPath.push(...(viaPath.length ? leg.slice(1) : leg));
            legStart = wpPos;
        }
        const toBf = findPathToBattlefield(legStart, bfId);
        if (!toBf) return false;
        const cut = cutPathBeforeEnd(toBf, BATTLE_STAND_KM);
        const stand = cut.stand;
        const lastLeg = cut.path.length >= 2 ? cut.path : [legStart, stand];
        const path = viaPath.length ? [...viaPath, ...lastLeg.slice(1)] : lastLeg;
        this.armyMarchPoint = { lat: stand.lat, lng: stand.lng };
        // 已经站在阵位上（出发点就在战场跟前）→ 直接开打
        if (getEuclideanDistance(from, stand) * 111 <= 2 && !viaPath.length) {
            this.onHostReachBattlefield();
            return true;
        }
        const marchPath = joinStartToRoadPolyline(from, path, GameConfig.ROAD.JOIN_EPS);
        if (marchPath.length >= 2) {
            host.lastPath = marchPath.map((p) => ({ lat: p.lat, lng: p.lng, sea: (p as { sea?: boolean }).sea }));
        }
        host.setTargetCity(null);
        host.setOnArriveCallback(() => this.onHostReachBattlefield());
        host.moveAlongPath(marchPath.slice(1).map((p) => ({ lat: p.lat, lng: p.lng, sea: (p as { sea?: boolean }).sea })));
        return true;
    }

    /** 军团抵达战场 → 弹选边（与点击战场同一条路，不另写开战逻辑） */
    private onHostReachBattlefield(): void {
        const q = this.quest;
        if (!q || q.kind !== 'general_event' || !q.event) return;
        if (q.event.terminal) { this.onTerminalArrived(); return; }   // 终局一路：没有战斗，到了就是到了
        // 打完从这里开拔去下一场：先把入路直线上的海陆瓦片拉下来（见 prefetchEntrySea）
        if (this.armyMarchPoint) prefetchEntrySea(this.armyMarchPoint);
        this.armyMarchPoint = null;
        this.onBattlefieldClicked(q.event.battlefieldId, q.event.battlefieldName);
    }

    /** 武将事件打完的收尾：战功 */
    private finishGeneralEvent(bfId: string, battleTitle: string): void {
        const q = this.quest;
        if (!q || q.kind !== 'general_event' || q.event?.battlefieldId !== bfId) return;
        this.quest = null;
        this.armyMarchPoint = null;
        // 🔴 [2026-09-23 主人令「以后每个事件的衔接，都不要犯同样的错误」]
        //    这一仗打完了 → 「正在赶去与这位武将会面」的状态一律作废。
        //    与 joinGeneralEvent 里那处是同一个字段的**同一件事**（会面结束），两处都要清：
        //    这里兜住「凡是被标记挡住的下一场」，免得再出现「checkAndTriggerNextBattlefield
        //    每拍返回 true 却一步不动」的僵尸状态（见 joinGeneralEvent 里的完整血训）。
        this.headingToEventGeneralId = null;
        // 这一仗打完了 → 这位武将的记事作废（主人定：第一次触发，之后就随机）
        this.pendingEventGeneralId = null;
        this.pendingEventOptions = this.pendingEventOptions.filter((id) => id !== q.generalId);
        this.deps.hero.addMerit(500);
        gameLog('expedition', `[玩家] 武将史实战役战毕：【${battleTitle}】`);
    }

    /** 军团正在奔赴的战场坐标（抵达判定与失败重试用；null = 没在赶赴战场） */
    private armyMarchPoint: { lat: number; lng: number } | null = null;

    /**
     * 未入伍时把「还没打完的那场武将战役」续上。
     *
     * 为什么要它：玩家在赶赴战场途中军团被灭/主动离队后，`quest` 就空了，
     * 而战役还没打（遗址没点亮）。此时若按老规矩去乱斗选城，那场史实战役就再也接不上
     * —— 主人定「第一次触发」，指的是**这一仗没打过就该还能打**，不是「接一次就作废」。
     * 所以先找回那位武将（人在城里就去城、带兵在外就追出去），再走 `onArrive` / `onMeetArmy`
     * 同一条对话链，由它们决定还是不是他那一仗。
     *
     * @returns true = 已经接手（调用方不要再另选目标）
     */
    private resumePendingGeneralEvent(): boolean {
        const gid = this.pendingEventGeneralId;
        if (!gid || this.pendingEventOptions.length === 0) return false;
        if (this.deps.hero.autoPlan === 'script') return false;   // 剧本模式那条链由 checkAndTriggerNextBattlefield 负责
        if (this.deps.hero.isTraveling()) return true;           // 正在赶路，别打断
        // 从「最后谈过的那位武将」往回找，找到第一个还在场的就重新去谈
        while (this.pendingEventOptions.length) {
            const id = this.pendingEventOptions.shift()!;
            if (!isGeneralOnStage(id)) continue;
            const cityId = [...this.deps.cityManager.getCities()]
                .find((c) => isGeneralAnchoredAtCity(c.id, id))?.id;
            if (!cityId) continue;
            const army = this.armyOfGeneral(id);
            if (army) {
                this.chaseCityId = cityId;
                if (this.deps.hero.travelToArmy(army.id, getGeneralRecordByGeneralId(id)?.generalName ?? '将军')) return true;
            }
            this.chaseCityId = null;
            if (this.deps.hero.travelToCity(cityId)) return true;
        }
        this.pendingEventGeneralId = null;
        return false;
    }

    /** 随军赶赴战场途中的每拍维护：HUD 动向栏 + 播报续念 + 卡住时续路 */
    private followPendingGeneralEvent(): void {
        const q = this.quest;
        if (!q?.event) return;
        this.deps.hero.setTravelPointLabel(q.event.title);
        const host = this.deps.legionManager.getLegionById(q.legionId);
        if (!host || !this.armyMarchPoint) return;
        if (host.scriptMarchExempt && host.getIsInCombat()) {
            this.deps.legionManager.disconnectArmyFromCombat?.(host.id);
        }
        // 动态移出途中已到达的路标（距离当前队首路标 <= 15km）
        while (this.marchWaypointsLeft.length) {
            const wp = this.deps.cityManager.getCity(this.marchWaypointsLeft[0]);
            if (!wp) { this.marchWaypointsLeft.shift(); continue; }
            if (getEuclideanDistance(host.getPosition(), { lat: wp.latitude, lng: wp.longitude }) * 111 <= 15) {
                this.marchWaypointsLeft.shift();
                continue;
            }
            break;
        }
        // 🔴 卡住续路：军团若因故停住（被野战打断、复员等）而人还没到战场，就重新铺一次路，
        //    免得玩家被永远钉在半路。重铺有冷却，不会每 400ms 刷屏。
        //    正在驻足听播报（isMarchHeld / briefingHold）属于正常停留，绝不触发续路。
        const atTarget = getEuclideanDistance(host.getPosition(), this.armyMarchPoint) * 111 <= 3;
        if (atTarget || host.isMarching() || host.isMarchHeld?.() || this.briefingHold) return;
        const now = Date.now();
        if (now < this.marchRetryAfter) return;
        this.marchRetryAfter = now + 10_000;
        this.startMarchToBattlefield(host, this.armyMarchPoint, true);
    }


    /** 续路冷却（与战场寻路冷却同口径，避免每拍重铺） */
    private marchRetryAfter = 0;
    /** 武将战役被中断后，还能去找回的那几位武将（最近谈过的在前；用掉即清） */
    private pendingEventGeneralId: string | null = null;
    private pendingEventOptions: string[] = [];

    /**
     * 收掉「赶路军团」：仗一开打，随玩家赶路的那支军团就没用了（战场上用的是新生成的史实军团）。
     * 只在**确实是武将史实战役那条链**上动手 —— 乱斗出征/复国两条老路的军团照旧不动。
     *
     * 不清空玩家对它的引用：`attachTo` 紧接在后面把玩家挂到战场那支军团上，
     * 万一没挂上（选了观战），`PlayerHero.update` 会走「军团没了 → onHostLost」那条现成的清理路。
     */
    private disposeHostMarchLegion(): void {
        const q = this.quest;
        if (!q || q.kind !== 'general_event') return;
        const host = this.deps.legionManager.getLegionById(q.legionId);
        if (!host || host.isDestroyed) return;
        host.disband();
        gameLog('expedition', `[玩家] 赶路军团 ${host.name} 归队解散（战场改用史实军团）`);
    }

    /** 沿路网优先选同建筑文化敌城（先统一本文化内部，全部统一后再对外），同档按跳数与距离由近到远 */
    private pickCampaignTarget(city: City, myFactionId?: string): City | null {
        const faction = myFactionId ?? city.factionId;
        const myStyle = city.buildingStyle;
        // 🔴 [2026-10-29 主人报「据点还是蜀国，姜维却可以无限穿插」] 经典战打完以战场旁的据点为起点找下一个目标，
        //    起点本身若是敌城（洮西之战后的武都＝魏城、四周全是蜀城），原来会把它排除在外、往远处找，
        //    军团就绕过眼前的敌城在己方境内穿行。起点是敌城就先打它。
        if (city.factionId && city.factionId !== faction) return city;

        const searchByCulture = (requireSameCulture: boolean): City | null => {
            const seen = new Set<string>([city.id]);
            let frontier: City[] = [city];
            for (let hop = 1; hop <= PLAYER_QUEST_TARGET_MAX_HOPS; hop++) {
                const next: City[] = [];
                for (const c of frontier) {
                    for (const n of this.deps.cityManager.getConnectedCities(c.id)) {
                        if (seen.has(n.id)) continue;
                        seen.add(n.id);
                        next.push(n);
                    }
                }
                const hostile = next.filter(
                    (c) => c.factionId && c.factionId !== faction && (!requireSameCulture || c.buildingStyle === myStyle),
                );
                if (hostile.length) {
                    hostile.sort((a, b) =>
                        getEuclideanDistance({ lat: city.latitude, lng: city.longitude }, { lat: a.latitude, lng: a.longitude })
                        - getEuclideanDistance({ lat: city.latitude, lng: city.longitude }, { lat: b.latitude, lng: b.longitude }));
                    return hostile[0];
                }
                if (!next.length) break;
                frontier = next;
            }
            let bestReachable: City | null = null;
            let bdReachable = Infinity;
            let bestAny: City | null = null;
            let bdAny = Infinity;
            const roadReady = roadRegistry.isInitialized();
            for (const c of this.deps.cityManager.getCities()) {
                if (!c.factionId || c.factionId === faction || c.id === city.id) continue;
                if (requireSameCulture && c.buildingStyle !== myStyle) continue;
                const d = getEuclideanDistance({ lat: city.latitude, lng: city.longitude }, { lat: c.latitude, lng: c.longitude });
                if (d < bdAny) { bdAny = d; bestAny = c; }
                if (d < bdReachable && (!roadReady || roadRegistry.findPath(city.id, c.id))) {
                    bdReachable = d;
                    bestReachable = c;
                }
            }
            return bestReachable ?? (requireSameCulture ? null : bestAny);
        };

        if (myStyle) {
            const sameCultureTarget = searchByCulture(true);
            if (sameCultureTarget) return sameCultureTarget;
        }
        return searchByCulture(false);
    }


    // ── 起兵 ──────────────────────────────────────────────
    private raiseLegion(
        city: City,
        factionId: string,
        general: { generalId: string; generalName: string; portrait: string },
        targetCityId: string,
        skipInitialMove = false,
    ): Army | null {
        // 🔴 [2026-11-26 AA定案／DD方案①] bf_* 仅作出生坐标；homeCityId 与消耗标记挂主将真本城
        // 🔴 [2026-11-26 UU22／AA] generalHomeCity 为空时取离出发点最近的当年已显示真城；绝不允许 homeCityId 落成 bf_*
        const isBfSpawn = city.id.startsWith('bf_');
        let homeCity = isBfSpawn ? this.generalHomeCity(general.generalId) : city;
        if (!homeCity || homeCity.id.startsWith('bf_')) {
            homeCity = this.nearestDisplayedRealCity(city.latitude, city.longitude) ?? homeCity;
        }
        const homeId = (homeCity && !homeCity.id.startsWith('bf_') ? homeCity.id : null)
            ?? this.nearestDisplayedRealCity(city.latitude, city.longitude)?.id
            ?? city.id;
        const eliteName =
            getCityEliteLegionName(homeId, general.generalId)
            ?? getCityEliteLegionName(city.id, general.generalId)
            ?? `${general.generalName}部`;
        // 🔴 [2026-09-10 主人定] 玩家起兵 = 势力本身的兵力（本城城防），不凭空造固定值；
        //    起兵即本城兵力转入军团（兵力守恒，和其他无关）。
        // 🔴 [2026-09-17 主人报障「有的军团出征后，据点留守兵力是0」] 原来这里是**带走全部、city.troops = 0**，
        //    那是 9-10 定的老口径；9-17 已改定「据点**永**留 10% 驻军」，本路径没跟上，就成了唯一的归零点。
        //    现在与 AI 募兵同口径：征 90%，留 10%（RecruitmentSystem 那两处也是 Math.floor(troops * 0.9)）。
        //    ⚠️ 全项目只有这一处会把据点兵力清零——CityManager 的抽兵扣到 MIN_GARRISON 为止、
        //       FollowResupplySystem 的补给留 minCity，两条都有下限保护，不必动。
        const troops = Math.floor((city.troops || 0) * 0.9);
        if (troops < GameConfig.LEGION.MIN_ARMY_SIZE) return null;
        const army = this.deps.legionManager.createLegion(
            { lat: city.latitude, lng: city.longitude },
            troops,
            factionId,
            eliteName,
            undefined,
            undefined,
            homeId,
            general.generalId,
            true,
        );
        if (!army || !this.deps.legionManager.getLegionById(army.id)) return null;
        army.setTroops(troops);
        // 扣掉带走的那部分，剩下的 10% 留城当驻军（兵力守恒不变，只是不再清零）
        // bf_* 假城不进城表：只改内存垫兵，不写回真城兵力
        if (!isBfSpawn) {
            city.troops = Math.max(0, (city.troops || 0) - troops);
            this.deps.cityManager.updateCityLabel?.(city.id);
        }
        army.isElite = true;
        army.name = eliteName;
        army.homeCityId = homeId;
        if (!army.generalId) army.generalId = general.generalId;
        const rec = getGeneralRecordByGeneralId(general.generalId);
        if (rec?.portrait) army.portraitPath = rec.portrait;
        // 将/精随军离城：据点档位标记消耗，城防不再影分身（与募兵同口径）
        const homeForTier = (homeCity && !homeCity.id.startsWith('bf_'))
            ? homeCity
            : (this.deps.cityManager.getCity(homeId) ?? city);
        markSpawnTierConsumed(homeForTier, { general: true, elite: true });
        if (!skipInitialMove) {
            this.deps.legionManager.moveLegionToCity(army, targetCityId);
        }
        return army;
    }

    private startRestoration(city: City, g: { generalId: string; generalName: string; portrait: string }, original: string): void {
        this.deps.closeDialogue();
        this.declinedGenerals.clear();   // 接了任务 = 「告辞过谁」这一轮作废
        if (!isGeneralOnStage(g.generalId)) return;
        const firstTime = !isFirstBattleCompleted(g.generalId);
        markFirstBattleCompleted(g.generalId);
        const army = this.raiseLegion(city, original, g, city.id);
        if (!army) {
            this.deps.notify('起兵失败（军团未能建立）');
            return;
        }
        if (firstTime) {
            (army as Army & { isFirstBattleMarch?: boolean }).isFirstBattleMarch = true;
        }
        const factionName = this.deps.cityManager.getFactionName(city.factionId);
        this.quest = {
            kind: 'restore',
            cityId: city.id,
            cityName: city.name,
            factionId: original,
            factionName,
            generalId: g.generalId,
            generalName: g.generalName,
            legionId: army.id,
            targetCityId: city.id,
            targetCityName: city.name,
        };
        this.recordJoinAndAttach(original, army, g.generalId, city);
        this.deps.ensureUnpaused();
        this.deps.kickLegionAi(army.id);
        this.deps.notify(`⚔️ ${g.generalName}于【${city.name}】举义，${factionName}复国之战开始`);
        gameLog('expedition', `[玩家] 复国任务：${g.generalName} 起兵 ${army.name} 围攻 ${city.name}（${factionName}）`);
        this.emitChange();
    }

    private startCampaign(
        city: City,
        g: { generalId: string; generalName: string; portrait: string },
        target: City,
    ): void {
        this.deps.closeDialogue();
        this.declinedGenerals.clear();   // 接了任务 = 「告辞过谁」这一轮作废
        if (!isGeneralOnStage(g.generalId)) return;
        const firstTime = !isFirstBattleCompleted(g.generalId);
        markFirstBattleCompleted(g.generalId);
        const army = this.raiseLegion(city, city.factionId, g, target.id);
        if (!army) {
            this.deps.notify('起兵失败（军团未能建立）');
            return;
        }
        if (firstTime) {
            (army as Army & { isFirstBattleMarch?: boolean }).isFirstBattleMarch = true;
        }
        const factionName = this.deps.cityManager.getFactionName(city.factionId);
        this.quest = {
            kind: 'campaign',
            cityId: city.id,
            cityName: city.name,
            factionId: city.factionId,
            factionName,
            generalId: g.generalId,
            generalName: g.generalName,
            legionId: army.id,
            targetCityId: target.id,
            targetCityName: target.name,
        };
        this.recordJoinAndAttach(city.factionId, army, g.generalId, city);
        this.deps.ensureUnpaused();
        this.deps.kickLegionAi(army.id);
        this.deps.feed?.pushExpedition?.({ legionName: army.name, generalId: army.generalId, cityName: target.name, kind: 'depart' });
        this.deps.notify(`🐎 随${g.generalName}出征【${target.name}】`);
        gameLog('expedition', `[玩家] 出征任务：${g.generalName} 率 ${army.name} 自 ${city.name} 远征 ${target.name}`);
        this.emitChange();
    }

    // ── 武将首次会面·历史经典战（2026-10-18 主人定）────────────────────
    private hasPendingFirstBattle(generalId: string | null | undefined): GeneralFirstBattle | null {
        if (!generalId) return null;
        if (this.deps.hero.autoPlan === 'script') return null;
        // 🔴 [2026-11-13 编年史] 主线推演中只认当前这一场的随行主将与这一仗
        if (isChronicleActive()) return chronicleBattleFor(generalId);
        // 🔴 [2026-11-11 主人令「不要在一局中触发同一场战役」「一名将多场、按年份触发」]
        //    取他眼下能接的那一场：没接过（攻守任何一方接过都算接过）、游戏年份已到、最早的一场。
        return getNextClassicBattle(generalId, getCurrentStageYear());
    }

    /**
     * 🔴 [2026-10-25 主人令「不新增出发点，攻城战就去攻打的城，野战就去战场，防守战就原地」]
     * **远距经典战的接任务地点**（只判 >300km 的；300km 以内照旧去武将本城接、短线行军过去）：
     *   · 攻城战攻方 → 被攻的那座城（targetCityId）；
     *   · 野战（攻守都算）→ 战场坐标（targetLat/targetLng）；
     *   · 防守战（siege/defender）→ **被守的那座据点**：被守城就是他本城 → null（原地触发）；
     *     被守城在别处（例：李世民本城长安、虎牢关之战守虎牢关）→ 去被守城接任务。
     * 这样玩家不必先跑去武将本城（跑完再被瞬移到战场），而是直接去打仗的地方接任务。
     * 🔴 [2026-11-08 修「防守战被瞬移」] 原先守城战一律 `return null`（原地）：本城≠被守城的那 18 位名将，
     *    玩家在本城接完任务，军团被 `setPosition` 直接摆到被守城、玩家随军瞬移过去 —— 正是 2026-10-25
     *    「不再把玩家瞬移过去」要禁的。防守战「原地」指的是**他守的那座据点**，不是他平时住的那座。
     */
    private firstBattleFrontSpot(generalId: string | null | undefined): FirstBattleFrontSpot | null {
        if (!generalId) return null;
        const fb = this.hasPendingFirstBattle(generalId);
        if (!fb) return null;
        // 🔴 [2026-11-13 历史模拟器] 编年史之战一律从主将出发据点起兵、按史载路线行军，不去前线就地会合
        if (isChronicleBattleId(battleIdOf(fb))) return null;
        const role = fb.role ?? 'attacker';
        const home = this.generalHomeCity(generalId);
        if (!home) return null;
        const targetCity = fb.targetCityId ? this.deps.cityManager.getCity(fb.targetCityId) : null;
        // 防守战：被守城＝接任务点；与武将本城同一座 → 原地触发（null，他本就在城里守）
        if (fb.battleType === 'siege' && role === 'defender') {
            if (!targetCity || targetCity.id === home.id) return null;
            return { kind: 'city', cityId: targetCity.id, label: targetCity.name };
        }
        // 攻城战「打的那座城」＝目标城；野战＝史实战场坐标
        const targetPos = fb.battleType === 'field'
            ? { lat: fb.targetLat, lng: fb.targetLng }
            : (targetCity
                ? { lat: targetCity.latitude, lng: targetCity.longitude }
                : { lat: fb.targetLat, lng: fb.targetLng });
        const distanceKm = PlayerQuestSystem.distKm(
            { lat: home.latitude, lng: home.longitude }, targetPos);
        if (distanceKm <= PlayerQuestSystem.FIRST_BATTLE_FAR_KM) return null;
        if (fb.battleType === 'field') {
            return { kind: 'point', lat: fb.targetLat, lng: fb.targetLng, label: fb.targetName };
        }
        return targetCity ? { kind: 'city', cityId: targetCity.id, label: targetCity.name } : null;
    }

    /** 这位武将的本城（City 对象）；挂在 bf_* 上视为无本城 */
    private generalHomeCity(generalId: string): City | null {
        const id = this.generalCityId(generalId);
        if (!id || id.startsWith('bf_')) return null;
        return this.deps.cityManager.getCity(id) ?? null;
    }

    /** 离坐标最近的当年已建真城（非 bf_*；建城年 ≤ 当前舞台年） */
    private nearestDisplayedRealCity(lat: number, lng: number): City | null {
        const year = getCurrentStageYear();
        let best: City | null = null;
        let bestKm = Infinity;
        for (const c of this.deps.cityManager.getCities()) {
            if (!c?.id || c.id.startsWith('bf_')) continue;
            const founded = CITY_FOUNDED_YEAR[c.id];
            if (typeof founded === 'number' && typeof year === 'number' && founded > year) continue;
            const km = PlayerQuestSystem.distKm({ lat, lng }, { lat: c.latitude, lng: c.longitude });
            if (km < bestKm) {
                bestKm = km;
                best = c;
            }
        }
        return best;
    }

    /**
     * 玩家走到「野战战场」这个点：在这儿接该将经典战。
     * 🔴 [2026-10-25 主人令] 野战就去战场 —— 军团就地就位，不再把玩家瞬移回本城。
     */
    private onArriveFirstBattleFront(generalId: string): void {
        this.pendingFrontGeneralId = null;
        if (this.deps.hero.isAttached() || this.quest) return;
        const fb = this.hasPendingFirstBattle(generalId);
        const home = this.generalHomeCity(generalId);
        if (!fb || !home) return;
        const rec = getGeneralRecordByGeneralId(generalId);
        // 🔴 [2026-10-29 主人「现在好像有两段对话，是不是重复了」] 在本城那段已经答应「前往会合」，
        //    到了前线不再问第二遍（原来这里又弹一次经典战对话），直接会合开拔。
        const generalName = rec?.generalName ?? '将军';
        const spotLabel = this.firstBattleFrontSpot(generalId)?.label ?? home.name;
        this.deps.notify(`⚔ 于【${spotLabel}】与${generalName}会合，同赴${fb.battleName}`);
        this.startFirstBattle(home, { generalId, generalName, portrait: rec?.portrait ?? '' }, fb, null, { metAtFront: true });
    }

    /**
     * 武将已率军赴前线：在他的本城只**指路**（去被攻的城／去战场），不在原地接经典战。
     * 否则玩家跑到本城接任务，又会被旧逻辑把整支军团瞬移到战场。
     */
    private showFirstBattleFrontRedirect(
        city: City,
        g: { generalId: string; generalName: string; portrait: string },
        portrait: string | null,
        factionName: string,
        fb: GeneralFirstBattle,
    ): void {
        const spot = this.firstBattleFrontSpot(g.generalId);
        if (!spot) {
            this.showFirstBattleDialogue(city, g, portrait, factionName, fb, null);
            return;
        }
        // 经典战的史实台词并到这一段里讲完：到了前线不再弹第二段对话（见 onArriveFirstBattleFront）
        const generalLines = fb.introLines.filter((l) => l.speaker === 'general').map((l) => l.text);
        const gather = `某已传令三军向【${spot.label}】集结，壮士先往【${spot.label}】与某会合，同赴此战。`;
        this.deps.showDialogue({
            speaker: g.generalName,
            portrait,
            factionName,
            text: generalLines.length > 0 ? `${generalLines.join('\n')}\n${gather}` : `${fb.battleName}在即。${gather}`,
            options: [
                {
                    label: `⚔ 前往【${spot.label}】会合`,
                    accent: true,
                    onPick: () => this.travelToFirstBattleFront(g.generalId),
                },
                { label: '告辞', onPick: () => this.leaveAndFindNextGeneral(city, g.generalId) },
            ],
        });
    }

    /** 玩家出发去远距经典战的接任务点（攻城＝被攻的城；野战＝战场坐标） */
    private travelToFirstBattleFront(generalId: string): void {
        this.deps.closeDialogue();
        const hero = this.deps.hero;
        if (hero.isAttached() || this.quest || hero.isHeld?.()) return;
        const spot = this.firstBattleFrontSpot(generalId);
        if (!spot) return;
        this.pendingFrontGeneralId = generalId;
        const ok = spot.kind === 'city'
            ? hero.travelToCity(spot.cityId, false, { allowNoGeneral: true })
            : hero.travelToPoint(
                { lat: spot.lat, lng: spot.lng },
                spot.label,
                () => this.onArriveFirstBattleFront(generalId),
            );
        if (ok) {

            this.emitChange();
            return;
        }
        this.pendingFrontGeneralId = null;
    }

    private showFirstBattleDialogue(
        city: City,
        g: { generalId: string; generalName: string; portrait: string },
        portrait: string | null,
        factionName: string,
        fb: GeneralFirstBattle,
        existingArmy: Army | null,
        opts?: { metAtFront?: boolean },
    ): void {
        const generalLines = fb.introLines.filter((l) => l.speaker === 'general').map((l) => l.text);
        const playerLine = fb.introLines.find((l) => l.speaker === 'player')?.text;
        const text = generalLines.length > 0
            ? generalLines.join('\n')
            : `某正欲统兵奔赴【${fb.battleName}】，壮士可愿入我麾下同征此役？`;
        const confirmLabel = playerLine
            ? `⚔ ${playerLine}`
            : `⚔ 随${g.generalName}奔赴【${fb.battleName}】`;
        this.deps.showDialogue({
            speaker: g.generalName,
            portrait,
            factionName,
            text,
            options: [
                {
                    label: confirmLabel,
                    accent: true,
                    onPick: () => this.startFirstBattle(city, g, fb, existingArmy, opts),
                },
                { label: '告辞', onPick: () => this.leaveAndFindNextGeneral(city, g.generalId) },
            ],
        });
    }

    private startFirstBattle(
        city: City,
        g: { generalId: string; generalName: string; portrait: string },
        fb: GeneralFirstBattle,
        existingArmy: Army | null,
        opts?: { metAtFront?: boolean; chained?: boolean; detached?: boolean; spawnPos?: { lat: number; lng: number } },
    ): void {
        if (existingArmy && this.dialoguePinnedArmyId === existingArmy.id) this.dialoguePinnedArmyId = null;
        else this.releaseDialoguePinnedArmy();
        this.deps.closeDialogue();
        this.chronicleMeetCityId = null;
        this.declinedGenerals.clear();   // 接了任务 = 「告辞过谁」这一轮作废
        this.pendingFrontGeneralId = null;
        const metAtFront = !!opts?.metAtFront;
        // 🔴 [2026-11-11 主人令「连战遇到守城也改成开过去」] 连战不走开局摆位那三处瞬移，军团自己走过去。
        const chained = !!opts?.chained;
        if (!isGeneralOnStage(g.generalId)) return;
        // 🔴 [2026-11-13 历史模拟器] 被攻打的城开战前归史实守方（不按游戏当下的归属）
        if (fb.chronicleCity) {
            setChronicleCityOwner(fb.chronicleCity.cityId, fb.chronicleCity.before);
            this.deps.cityManager.updateCity(fb.chronicleCity.cityId, { factionId: fb.chronicleCity.before }, { skipCaptureLog: true });
        }
        markFirstBattleCompleted(g.generalId);
        markClassicBattleCompleted(fb);   // 🔴 接下即记：这一局里这场（含攻守另一方）不再触发
        this.headingToEventGeneralId = null;
        this.pendingClassicChain = null;   // 手上已经开打一场了，之前排的连战作废

        // 🔴 [2026-11-27 R2.3] 编年史：战役级 leadFactionId 覆盖档案势力（易帜）；同将续行原地换旗换编制不断开
        const chronEv = isChronicleBattleId(battleIdOf(fb)) ? getChronicleEventByBattleId(battleIdOf(fb)) : null;
        const myFactionId =
            resolveChronicleLeadFactionId(
                { leadFactionId: fb.leadFactionId ?? chronEv?.leadFactionId, generalId: g.generalId },
                g.generalId,
            )
            || existingArmy?.getFactionId()
            || this.initialFaction.get(city.id)
            || city.factionId;
        // 🔴 [2026-10-27 主人令] 经典战双方兵力必须上万；🔴 [2026-10-29] 上限改 2 万；🔴 [2026-11-18] 上限改 3 万（见 clampFirstBattleTroops 头注）
        // 🔴 [2026-11-18 主人定「3 万以上按 3 万，3 万以下按史实」] 编年史之战兵力已在导入时按规则定好，
        //    不再套经典战「至少 1 万」的夹取
        const { myTroops, enemyTroops } = isChronicleBattleId(battleIdOf(fb))
            ? { myTroops: Math.max(1, Math.round(fb.myTroops)), enemyTroops: Math.max(1, Math.round(fb.enemyTroops)) }
            : clampFirstBattleTroops(fb.myTroops, fb.enemyTroops);

        // 🔴 [2026-10-25 主人令「攻城战就去攻打的城，野战就去战场」] 会面在前线时，这位武将若已带兵在别处，
        //    先把那支撤掉（兵力还他本城），免得起兵后地图上同时有两个同一个人。
        if (metAtFront && !existingArmy) this.recallEnemyGeneralFieldArmy(g.generalId, true);

        let host: Army | null = (existingArmy && !existingArmy.isDestroyed ? existingArmy : null)
            ?? (!metAtFront ? this.armyOfGeneral(g.generalId) : null);
        if (host) {
            this.deps.legionManager.disconnectArmyFromCombat?.(host.id);
            this.deps.legionManager.dequeueArmyFromThirdPartyWaiters?.(host.id);
            if (host.getIsInCombat()) host.clearExternalCombatState();
            host.clearPostBattleRest();
            host.isRetreatingHome = false;
            host.setFactionId(myFactionId);
            // 易帜／战役覆盖：编制跟新势力文化（时代×文化），不只换旗色
            const leadCulture = getFactionCultureAt(myFactionId, fb.battleYear ?? getCurrentStageYear());
            if (leadCulture) {
                const region = STYLE62_SET.has(leadCulture) ? leadCulture : (STYLE62_ALIAS.get(leadCulture) ?? leadCulture);
                host.cultureRegion = region as typeof host.cultureRegion;
            }
            host.setTroops(myTroops);
            host.isElite = true;
            if (!host.generalId) host.generalId = g.generalId;
            const hostEliteName = getCityEliteLegionName(city.id, g.generalId);
            if (hostEliteName) host.name = hostEliteName;
        } else {
            const wasOwnCity = city.factionId === myFactionId;
            const prevTroops = city.troops;
            city.troops = Math.max(city.troops || 0, Math.ceil(Math.max(myTroops, GameConfig.LEGION.MIN_ARMY_SIZE) / 0.9) + 1000);
            host = this.raiseLegion(city, myFactionId, g, fb.targetCityId ?? city.id, true);
            if (!wasOwnCity) {
                city.troops = prevTroops;
                this.deps.cityManager.updateCityLabel?.(city.id);
            }
            if (host) {
                host.setTroops(myTroops);
                if (opts?.spawnPos) host.setPosition(opts.spawnPos.lat, opts.spawnPos.lng);
            }
        }

        if (!host) {
            this.deps.notify('起兵失败（军团未能建立）');
            return;
        }

        const role: 'attacker' | 'defender' = fb.role ?? 'attacker';
        const effectiveBattleType: 'field' | 'siege' = fb.battleType;
        applyLegionCultureComposition(host, host.cultureRegion ?? undefined);
        (host as Army & { __scriptPinned?: boolean }).__scriptPinned = true;
        (host as Army & { isFirstBattleMarch?: boolean }).isFirstBattleMarch = true;
        (host as Army & { isFirstBattleHero?: boolean }).isFirstBattleHero = true;
        (host as Army & { firstBattleRole?: 'attacker' | 'defender' }).firstBattleRole = role;
        (host as Army & { firstBattleTitle?: string }).firstBattleTitle = fb.battleName;
        (host as Army & { classicBattleId?: string }).classicBattleId = battleIdOf(fb);
        host.chronicleKeep = isChronicleBattleId(battleIdOf(fb));
        delete (host as Army & { __routeRest?: unknown }).__routeRest;   // 换了一场：上一场没走完的途经地作废
        // 🔴 [2026-12-01 主人报障「前331年第二屏不播报」] 上一场的整条行军折线也作废：同将连战沿用旧折线，
        //    播报器在旧路线上找不到「佩鲁西姆@2」等挂点，后面各屏全卡到抵达战场才念
        delete (host as Army & { __chronicleFullPath?: unknown }).__chronicleFullPath;
        (host as Army & { firstBattleTargetCityId?: string }).firstBattleTargetCityId =
            fb.targetCityId ?? (effectiveBattleType === 'siege' ? city.id : undefined);
        host.scriptMarchExempt = true;
        host.stopMovement(false);

        const targetCity = fb.targetCityId ? this.deps.cityManager.getCity(fb.targetCityId) : undefined;
        // 🔴 [2026-10-24 按 AGENTS 四-4「战场地点按史」] 野战一律按 targetLat/Lng 的史实坐标打；
        //    targetCityId 只当「最近据点锚定」（奖励据点 / 出征衔接 / 行路），不再拿据点坐标顶替战场坐标。
        //    攻城战仍按城坐标（要打到城本身）。
        const targetPos = effectiveBattleType === 'field'
            ? { lat: fb.targetLat, lng: fb.targetLng }
            : (targetCity
                ? { lat: targetCity.latitude, lng: targetCity.longitude }
                : { lat: fb.targetLat, lng: fb.targetLng });
        // 🔴 [2026-10-24 主人问「战场和出发点太远的怎么办」] 战场离出发据点超过 300km：
        //    不走几千公里，视为该将早已率军进驻前线——军团改从离战场最近的己方据点起兵（300km 内没有就直接摆到战场）。
        //    守城战：一律就地，军团直接放进被守的城。
        // 🔴 [2026-10-25 主人令「不新增出发点，攻城战就去攻打的城，野战就去战场，防守战就原地」]
        //    metAtFront = 玩家已经自己走到了接任务点（被攻的城／战场）：军团就位在这里，不再把玩家瞬移过去。
        const km = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) =>
            Math.hypot((a.lat - b.lat) * 111.32, (a.lng - b.lng) * 111.32 * Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180));
        if (!opts?.spawnPos && fb.battleType === 'siege' && role === 'defender' && !chained && !isChronicleBattleId(battleIdOf(fb))) {
            const defended = targetCity ?? city;
            host.setPosition(defended.latitude, defended.longitude);
        } else if (!opts?.spawnPos && metAtFront) {
            host.setPosition(targetPos.lat, targetPos.lng);
        }
        const isOnTheSpot = getEuclideanDistance(host.getPosition(), targetPos) <= 0.12;

        // 🔴 [2026-10-25 主人令「删除起义势力」] 经典战敌势力与本方相同（史实内战）时的兜底改用「叛军」`panshu`
        //    （特殊势力、无字旗），不再用已删除的起义占位势力 `panjun`。
        const enemyFactionId = fb.enemyFactionId !== myFactionId ? fb.enemyFactionId : 'panshu';
        const existingEnemyGen =
            (fb.enemyGeneralId ? getGeneralRecordByGeneralId(fb.enemyGeneralId) : null) ??
            (enemyFactionId !== 'panshu' ? getFactionGeneral(enemyFactionId) : null);
        const enemyGeneralId = existingEnemyGen?.generalId;
        // 🔴 [2026-11-03 主人令「北魏和拓跋魏合并」] 同一势力只许一个名字：按敌势力 id 取现行势力名，
        //    经典战表里抄的 enemyFactionName（北魏/北宋/唐朝…旧称）只在势力不存在时兜底
        const enemyFactionName = FACTIONS.find((f) => f.id === fb.enemyFactionId)?.name ?? fb.enemyFactionName;
        const enemyDisplayName = existingEnemyGen?.generalName ?? `${enemyFactionName}军`;
        // 兜底势力 `panshu` 没有武将/军团，军团名按敌将或敌势力泛称拼，不再叫「盗贼团伙军团」
        // （旧「叛军用动乱番号」口径已由 2026-10-24「叛军和义军完全是两回事」＋ 2026-10-25 删起义势力作废）。
        const enemyLegionName = existingEnemyGen
            ? `${enemyDisplayName}部`
            : enemyDisplayName;

        let enemyArmyId: string | undefined;
        if (effectiveBattleType === 'field') {
            // 🔴 [2026-10-21 主人令「防守方不需要显示，只等攻击方抵达后直接显示战术模式」]
            //    野战经典战的敌军不再开局就摆在战场上等；攻方抵达战场时才生成（spawnFirstBattleFieldEnemy），随即接战进战术模式。
            (host as Army & { forceFirstBattleField?: boolean }).forceFirstBattleField = true;
        } else if (role === 'defender') {
            const defendedCity = targetCity ?? city;
            this.deps.legionManager.abortCitySiege?.(defendedCity.id);
            const cityGarrison = Math.min(1000, Math.max(1, Math.floor(myTroops * 0.1)));
            this.deps.cityManager.updateCity(defendedCity.id, { factionId: myFactionId, troops: cityGarrison }, { skipCaptureLog: true });
            const updatedDefendedCity = this.deps.cityManager.getCity(defendedCity.id) ?? defendedCity;
            host.setTroops(Math.max(1, myTroops - cityGarrison));
            (updatedDefendedCity as { _firstBattleLockedForHero?: boolean })._firstBattleLockedForHero = true;
            if (isOnTheSpot && !chained) {
                host.setPosition(defendedCity.latitude, defendedCity.longitude);
            }
            const ring = Math.min(0.08, GameConfig.SIEGE.COMBAT_RADIUS * 0.6);
            const enemySpawnPos = { lat: defendedCity.latitude, lng: defendedCity.longitude + ring };
            const enemyArmy = this.deps.legionManager.createLegion(
                enemySpawnPos,
                enemyTroops,
                enemyFactionId,
                enemyLegionName,
                undefined,
                undefined,
                defendedCity.id,
                enemyGeneralId,
                true,
            );
            if (enemyArmy) {
                enemyArmy.setTroops(enemyTroops);
                enemyArmy.isElite = true;
                // 🔴 [2026-10-24 修「攻方卡片挂守方精锐」] 经典战敌军由拟名／战场人物挂帅，没有武将精锐档案；
                //    若按出身城兜底会拿被围城（守方）的精锐。与战场事件军团同一口径：番号按**本军势力**挂 eliteOverride。
                // 🔴 [2026-11-07 主人令] 势力远征番号表已删 → 取该势力武将自己的精锐（无将则没有番号）
                const enemyElite = getGeneralEliteConfig(enemyGeneralId) ?? getFactionEliteConfig(enemyFactionId);
                if (enemyElite) enemyArmy.eliteOverride = enemyElite;
                if (enemyGeneralId) {
                    enemyArmy.generalId = enemyGeneralId;
                }
                if (existingEnemyGen?.portrait) enemyArmy.portraitPath = existingEnemyGen.portrait;
                enemyArmy.setPosition(enemySpawnPos.lat, enemySpawnPos.lng);
                (enemyArmy as Army & { __scriptPinned?: boolean }).__scriptPinned = true;
                (enemyArmy as Army & { isFirstBattleMarch?: boolean }).isFirstBattleMarch = true;
                (enemyArmy as Army & { isFirstBattleSiegeEnemy?: boolean }).isFirstBattleSiegeEnemy = true;
                (enemyArmy as Army & { firstBattleTitle?: string }).firstBattleTitle = fb.battleName;
                (enemyArmy as Army & { firstBattlePairHeroId?: string }).firstBattlePairHeroId = host.id;
                (host as Army & { firstBattlePairEnemyId?: string }).firstBattlePairEnemyId = enemyArmy.id;
                enemyArmy.scriptMarchExempt = true;
                applyLegionCultureComposition(enemyArmy, enemyArmy.cultureRegion ?? undefined);
                enemyArmyId = enemyArmy.id;
            }
        } else if (targetCity) {
            this.deps.legionManager.abortCitySiege?.(targetCity.id);
            // 🔴 [2026-11-09 主人令「吕文焕的势力是萧梁，旗号是梁…应该是赵宋」] 首战攻城：被攻的城战事期间按史
            //    改归首战登记的敌势力（吕文焕守襄阳＝赵宋，`fb.enemyFactionId`），不保留本局城主归属——
            //    襄阳按当家名将优先默认划给萧衍的萧梁，守将的势力和旗号就被顶成了萧梁。
            //    战前原主记 `_firstBattlePrevFactionId`，结算 `cleanupFirstBattleState` 里未被攻占时还原原主。
            const prevEnemyCityFactionId = targetCity.factionId;
            this.deps.cityManager.updateCity(targetCity.id, { factionId: enemyFactionId, troops: enemyTroops }, { skipCaptureLog: true });
            const updatedTargetCity = this.deps.cityManager.getCity(targetCity.id) ?? targetCity;
            if (enemyGeneralId) {
                (updatedTargetCity as { _firstBattleDefenderGeneralId?: string })._firstBattleDefenderGeneralId = enemyGeneralId;
            }
            (updatedTargetCity as { _firstBattleLockedForHero?: boolean })._firstBattleLockedForHero = true;
            (updatedTargetCity as { _firstBattlePrevFactionId?: string })._firstBattlePrevFactionId = prevEnemyCityFactionId;
            if (isOnTheSpot && !chained) {
                const ring = Math.min(0.08, GameConfig.SIEGE.COMBAT_RADIUS * 0.6);
                host.setPosition(targetCity.latitude, targetCity.longitude + ring);
            }
        }

        const factionName = this.deps.cityManager.getFactionName(myFactionId);
        // 🔴 [2026-11-11 主人令「经典战役中，都是时间到的战役，不应该出现以军团为名字的武将和军团，都应该是真实武将，
        //    真实武将的势力、旗号、精锐都应该挂靠武将一致」] 本场经典战攻守双方武将一律算在场（实名、本政权旗号、本人精锐）
        setClassicBattleForcedOnStage([g.generalId, enemyGeneralId]);
        this.quest = {
            kind: 'first_battle',
            cityId: city.id,
            cityName: city.name,
            factionId: myFactionId,
            factionName,
            generalId: g.generalId,
            generalName: g.generalName,
            legionId: host.id,
            targetCityId: fb.targetCityId ?? city.id,
            targetCityName: fb.battleName,
            firstBattle: {
                battleId: battleIdOf(fb),
                battleName: fb.battleName,
                battleType: effectiveBattleType,
                battleCategory: fb.battleCategory
                    ?? (findNavalBattleParam(battleIdOf(fb).replace(/^chron:/, ''), fb.battleName)
                        ? '海战'
                        : effectiveBattleType === 'siege'
                            ? (role === 'defender' ? '守城' : '攻城')
                            : '野战'),
                role,
                myTroops,
                targetLat: targetPos.lat,
                targetLng: targetPos.lng,
                targetCityId: fb.targetCityId ?? (effectiveBattleType === 'siege' ? city.id : undefined),
                enemyArmyId,
                enemyFactionId,
                enemyTroops,
                enemyGeneralId,
                rewardCityId: fb.rewardCityId,
                enemySpawnPending: effectiveBattleType === 'field',
                enemyLegionName,
                enemyPortrait: existingEnemyGen?.portrait || undefined,
                engaged: false,
            },
        };

        // 🔴 [2026-10-21] 接任务时敌将若已带兵在外，先把那支军团撤掉，免得地图上同时有两个他
        if (enemyGeneralId) this.recallEnemyGeneralFieldArmy(enemyGeneralId, true);

        if (!opts?.detached) this.recordJoinAndAttach(myFactionId, host, g.generalId, city);
        else this.awaitingPlayerLegionId = host.id;
        this.deps.ensureUnpaused();
        this.deps.hero.setTravelPointLabel(fb.battleName);
        // 🔴 [2026-11-12 主人定] 每场经典战分两段播报：第 1 段战略播报在寻将/赶路/城下对峙期间念完，再进战术模式念第 2 段战术播报。
        //    先于 marchHostToFirstBattle 启动第 1 段，保证就地开打（isOnTheSpot）或短途抵达时 onHostReachFirstBattle 能感知并驻足听完。
        this.beginClassicStrategicBriefing(g.generalId, fb);
        if (isChronicleBattleId(battleIdOf(fb))) {
            marchTimeRecorder.begin(
                battleIdOf(fb),
                fb.battleName,
                host.name,
                chained ? '上一战场' : city.name,
                host.getPosition(),
                chained,
                opts?.detached ? this.deps.hero.getPosition() : undefined,
            );
        }
        this.marchHostToFirstBattle(host, targetPos);
        if (effectiveBattleType === 'siege' && role === 'defender' && enemyArmyId && this.quest?.firstBattle && !this.quest.firstBattle.engaged) {
            const standbyAttacker = this.deps.legionManager.getLegionById(enemyArmyId);
            if (standbyAttacker && !standbyAttacker.isDestroyed) {
                this.applyFirstBattleStandbyCombatPose(host, standbyAttacker, this.quest.firstBattle);
            }
        }
        this.deps.feed?.pushExpedition?.({ legionName: host.name, generalId: host.generalId, cityName: fb.targetName, kind: 'depart' });
        const roleLabel = isOnTheSpot ? (role === 'defender' ? '就地迎击' : '就地出击') : '直奔';
        if (!opts?.detached) this.deps.notify(
            isOnTheSpot
                ? `⚔️ 随【${g.generalName}】率军 ${myTroops} 于【${fb.targetName}】${roleLabel}（迎战 ${enemyDisplayName} ${enemyTroops} 军）`
                : `⚔️ 随【${g.generalName}】率军 ${myTroops} 直奔【${fb.battleName}】（迎战 ${enemyDisplayName} ${enemyTroops} 军）`,
        );
        gameLog('expedition', `[玩家] 武将历史经典战：${g.generalName}(${myTroops}, ${role}) ${roleLabel}【${fb.battleName}】vs ${enemyDisplayName}(${enemyTroops})`);
        this.emitChange();
    }

    /** 消费军团已走过的史载途经点，记入行军记录 */
    private consumeReachedRouteStops(host: Army): void {
        const routed = host as Army & { __routeRest?: { name: string; lat: number; lng: number }[]; classicBattleId?: string };
        while (routed.__routeRest?.length && getEuclideanDistance(host.getPosition(), routed.__routeRest[0]) <= 0.15) {
            const reached = routed.__routeRest.shift()!;
            if (routed.classicBattleId) marchTimeRecorder.stop(routed.classicBattleId, reached.name, host.getPosition());
            gameLog('expedition', `[编年史] ${host.name} 行军途经【${reached.name}】`);
        }
    }

    /** 拼接单段路网折线（路网不通时兜底直连） */
    private buildFirstBattleLeg(
        from: { lat: number; lng: number },
        to: { lat: number; lng: number },
    ): Array<{ lat: number; lng: number; sea?: boolean }> {
        if (roadRegistry.isInitialized()) {
            let path = findPathFromPoint(from, to);
            if (!path || path.length < 2) {
                const anchor = roadRegistry.getNearestCityPos(to.lat, to.lng, 5);
                if (anchor) {
                    const via = findPathFromPoint(from, anchor);
                    if (via && via.length >= 2) path = [...via, to];
                }
            }
            if (path && path.length >= 2) return path;
        }
        return [from, to];
    }

    private marchHostToFirstBattle(host: Army, targetPos: { lat: number; lng: number }): void {
        const from = host.getPosition();
        // 🔴 [2026-11-20] 与玩家战场抵达／会合半径同一口径（PLAYER_CITY_ARRIVE_DIST），
        //    禁止在 0.12° 就提前 onHostReach → 停等，导致玩家在准点、军团在圈外永远贴不齐。
        if (getEuclideanDistance(from, targetPos) <= PLAYER_CITY_ARRIVE_DIST) {
            this.onHostReachFirstBattle();
            return;
        }
        // 🔴 [2026-11-13 历史模拟器] 有史载途经地 → 按途经路标依次拼路，中途被打断从剩余途经地续走、不回头；
        //    [2026-11-17] 整条途经路一次交给 moveAlongPath，使过途经据点时仍按最终终点量 40km，保留一字长蛇阵。
        const routed = host as Army & {
            __routeRest?: { name: string; lat: number; lng: number; leg?: ChronicleLeg }[];
            __chronicleFullPath?: Array<{ lat: number; lng: number; sea?: boolean }>;
            classicBattleId?: string;
        };
        const classic = getClassicBattleById(routed.classicBattleId);
        if (!routed.__routeRest) {
            const via = classic?.routeVia;
            if (via?.length) routed.__routeRest = via.map((p) => ({ ...p }));
        }
        this.consumeReachedRouteStops(host);
        // 🔴 [2026-11-17] 顺路已过的途经点（经它走会走回头路、且直走本就从它 50km 内经过）不再拐进去（见 pruneRouteStopsOnTheWay）
        if (routed.__routeRest?.length) {
            const { kept, passed } = pruneRouteStopsOnTheWay(from, routed.__routeRest, { ...targetPos, leg: classic?.routeFinalLeg });
            for (const p of passed) gameLog('expedition', `[编年史] ${host.name} 顺路经过【${p.name}】`);
            routed.__routeRest = kept;
        }
        const fullPath = this.composeChronicleWaypointsPath(
            from,
            targetPos,
            routed.__routeRest ?? [],
            classic?.routeFinalLeg,
        );
        // 攻城军从来路直接走到城外阵位，战略播报结束后在同一位置接战。
        const battle = this.quest?.firstBattle;
        const marchPath = battle?.battleType === 'siege' && battle.role === 'attacker'
            ? trimPathFromEnd(fullPath, 0.035).map((p, i) => ({ ...p, sea: fullPath[i]?.sea }))
            : fullPath;
        if (!routed.__chronicleFullPath && marchPath.length >= 2) {
            routed.__chronicleFullPath = marchPath.map((p) => ({ ...p }));
        }
        if (marchPath.length >= 2) {
            host.lastPath = marchPath.map((p) => ({ lat: p.lat, lng: p.lng, sea: p.sea }));
        }
        host.setTargetCity(null);
        host.setOnArriveCallback(() => this.onHostReachFirstBattle());
        host.moveAlongPath(
            marchPath.slice(1).map((p) => ({ lat: p.lat, lng: p.lng, sea: p.sea })),
        );
    }

    /** 按途经点 + 末段 leg 拼一整条史载行军折线（军团与玩家同路跟进共用） */
    private composeChronicleWaypointsPath(
        from: { lat: number; lng: number },
        targetPos: { lat: number; lng: number },
        viaRest: Array<{ lat: number; lng: number; leg?: ChronicleLeg }>,
        finalLeg?: ChronicleLeg,
    ): Array<{ lat: number; lng: number; sea?: boolean }> {
        const waypoints: Array<{ lat: number; lng: number; leg?: ChronicleLeg }> = [
            ...viaRest,
            { ...targetPos, leg: finalLeg },
        ];
        let legStart: { lat: number; lng: number } = from;
        const fullPath: Array<{ lat: number; lng: number; sea?: boolean }> = [];
        for (let i = 0; i < waypoints.length; i++) {
            const wp = waypoints[i];
            let leg = (wp.leg && buildChronicleLeg(legStart, wp, wp.leg)) || this.buildFirstBattleLeg(legStart, wp);
            if (i === 0) {
                leg = joinStartToRoadPolyline(from, leg, GameConfig.ROAD.JOIN_EPS);
            }
            fullPath.push(...(fullPath.length ? leg.slice(1) : leg));
            legStart = wp;
        }
        return fullPath;
    }

    /** 沿行军折线按线段身后投影倒查来路点（绝不取前方未抵达顶点，防提前停步时来向反 180°） */
    private resolveOriginPointOnPath(
        path: readonly { lat: number; lng: number }[] | null | undefined,
        pos: { lat: number; lng: number },
        ref: { lat: number; lng: number },
        minDistKm = 2.0,
    ): { lat: number; lng: number } | null {
        if (!Array.isArray(path) || path.length === 0) return null;
        if (path.length === 1) return path[0];
        const cosPos = Math.max(0.2, Math.cos((pos.lat * Math.PI) / 180));
        const cosRef = Math.max(0.2, Math.cos((ref.lat * Math.PI) / 180));
        let bestSeg = path.length - 2;
        let bestDistSq = Infinity;
        for (let i = 0; i < path.length - 1; i++) {
            const a = path[i], b = path[i + 1];
            const ax = (a.lng - pos.lng) * 111.32 * cosPos;
            const ay = (a.lat - pos.lat) * 111.32;
            const bx = (b.lng - pos.lng) * 111.32 * cosPos;
            const by = (b.lat - pos.lat) * 111.32;
            const dx = bx - ax, dy = by - ay;
            const lenSq = dx * dx + dy * dy;
            const t = lenSq > 1e-9 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq)) : 0;
            const px = ax + t * dx, py = ay + t * dy;
            const dSq = px * px + py * py;
            if (dSq <= bestDistSq) {
                bestDistSq = dSq;
                bestSeg = i;
            }
        }
        for (let i = bestSeg; i >= 0; i--) {
            const wp = path[i];
            const wDist = Math.hypot((wp.lat - ref.lat) * 111.32, (wp.lng - ref.lng) * 111.32 * cosRef);
            if (wDist >= minDistKm) return wp;
        }
        return path[0];
    }

    /** 战场外等待（等玩家会合或等第 1 段战略播报念完）时，按乱斗口径摆出大地图攻击形态而不真开战 */
    private applyFirstBattleStandbyCombatPose(
        host: Army,
        enemyArmy: Army | undefined,
        fbState: NonNullable<PlayerQuest['firstBattle']>,
    ): void {
        const enemyAlive = !!enemyArmy && !enemyArmy.isDestroyed;
        const targetPos = { lat: fbState.targetLat, lng: fbState.targetLng };
        if (fbState.battleType === 'siege') {
            // 🔴 [2026-11-18 主人「攻城的时候，也不是军团打城」] 攻城对峙＝进攻军团打城、城向进攻军团还箭，
            //    与真开战（SiegeManager）同一口径：攻方 siege 姿态瞄城，守城军团在城里也只瞄城，不再军团对军团。
            const cityId = fbState.targetCityId;
            const city = cityId ? this.deps.cityManager.getCity(cityId) : undefined;
            const cityPos = city ? { lat: city.latitude, lng: city.longitude } : targetPos;
            const attacker = fbState.role === 'defender' ? (enemyAlive ? enemyArmy : undefined) : host;
            if (fbState.role === 'defender') {
                host.isSiegeAttacker = false;
                if (!host.isMarching()) host.setVisualCombatPose(true, 'siege', cityPos);
            }
            if (attacker && !attacker.isMarching()) {
                attacker.isSiegeAttacker = true;
                attacker.siegeTargetCityId = cityId ?? null;
                attacker.setVisualCombatPose(true, 'siege', cityPos);
                if (cityId) {
                    this.deps.cityManager.playSiegeStandbyVolley?.(cityId, () => {
                        if (attacker.isDestroyed || attacker.isMarching()) return null;
                        return getGlobalUnitRenderer()?.getRenderedCenter(attacker.id) ?? attacker.getPosition();
                    });
                }
            }
            return;
        }
        if (host.isMarching()) return;
        const hPos = host.getPosition();
        const isNavalStandby = fbState.battleCategory === '海战';
        if (isNavalStandby) {
            host.isOnSea = true;
            const hr = host.getRenderer();
            if (hr) hr.isOnSea = true;
            if (enemyAlive) {
                enemyArmy.isOnSea = true;
                const er = enemyArmy.getRenderer();
                if (er) er.isOnSea = true;
            }
        } else {
            host.isOnSea = false;
            const hr = host.getRenderer();
            if (hr) hr.isOnSea = false;
            if (enemyAlive) {
                enemyArmy.isOnSea = false;
                const er = enemyArmy.getRenderer();
                if (er) er.isOnSea = false;
            }
        }
        const hostTarget = enemyAlive
            ? enemyArmy.getPosition()
            : (getEuclideanDistance(hPos, targetPos) >= 0.01 ? targetPos : { lat: hPos.lat, lng: hPos.lng + 0.03 });
        host.setVisualCombatPose(true, 'field', hostTarget);
        if (enemyAlive && !enemyArmy.isMarching()) {
            enemyArmy.setVisualCombatPose(true, 'field', host.getPosition());
        }
    }

    private onHostReachFirstBattle(): void {
        const q = this.quest;
        if (!q || q.kind !== 'first_battle' || !q.firstBattle) return;
        const host = this.deps.legionManager.getLegionById(q.legionId);
        if (!host || host.isDestroyed) return;
        const fbState = q.firstBattle;
        if (fbState.engaged) return;
        // 野战敌军尚未刷出且军团仍在沿折线行军时，等军团走完当前路径自然抵达（onArrive），不在距目标 0.2° 时提前截停；
        // 一旦军团已走完路径停下（!host.isMarching()），直接就地刷敌开战，禁止因船只最小转弯半径掠过末点略大于 0.06° 而反复重发寻路绕圈。
        if (fbState.battleType === 'field' && fbState.enemySpawnPending && host.isMarching()) {
            return;
        }
        if (this.awaitingPlayerLegionId === host.id) {
            // 军团还在行军途中（未到站）→ 保持移动形态；真正贴到战场准点后再停等会合
            if (host.isMarching()) return;
            // 🔴 [2026-11-20] 未贴准点（≤PLAYER_CITY_ARRIVE_DIST）禁止提前停等——
            //    若军团在远处（>0.2°）中途停步则重发寻路；若已走完路径停在战场近旁（≤0.2°），直接收齐到准点，避免海路重发寻路绕圈。
            if (!this.isHostAtChronicleBattlefield(host, fbState)) {
                const distNow = getEuclideanDistance(host.getPosition(), { lat: fbState.targetLat, lng: fbState.targetLng });
                if (distNow > 0.2) {
                    host.scriptMarchExempt = false;
                    if (!host.getIsInCombat()) host.setVisualCombatPose(false);
                    this.marchHostToFirstBattle(host, { lat: fbState.targetLat, lng: fbState.targetLng });
                    return;
                }
                host.setPosition(fbState.targetLat, fbState.targetLng);
            }
            // 🔴 [2026-11-18 主人「只有己方军团，没有敌方军团」] 野战敌军按旧口径「攻方抵达战场才生成」——
            //    先到战场等玩家也算抵达，此刻就生成，双方一起摆战斗形态对峙（真实＝战场上已对阵，不是空等）
            if (fbState.battleType === 'field' && fbState.enemySpawnPending) {
                this.spawnFirstBattleFieldEnemy(q, host);
                const spawnedEnemy = fbState.enemyArmyId ? this.deps.legionManager.getLegionById(fbState.enemyArmyId) : undefined;
                if (spawnedEnemy) spawnedEnemy.scriptMarchExempt = true;
            }
            const waitEnemy = fbState.enemyArmyId ? this.deps.legionManager.getLegionById(fbState.enemyArmyId) : undefined;
            host.scriptMarchExempt = true;
            host.stopMovement(false);
            this.applyFirstBattleStandbyCombatPose(host, waitEnemy, fbState);
            if (fbState.battleId) marchTimeRecorder.onLegionWaitAtBattlefield(fbState.battleId, host.getPosition());
            // 🔴 [2026-11-20 主人定] 同路跟进；双方都到战场 或 贴军团 → 入伍；未到则续发同路行程
            const hero = this.deps.hero;
            if (!hero.isAttached()) {
                if (!hero.isHeld?.() && this.canJoinAwaitingChronicleLegion(host, fbState)) {
                    this.onMeetArmy(host);
                }
                if (!hero.isAttached()) {
                    if (!this.awaitingArriveNotified) {
                        this.awaitingArriveNotified = true;
                        this.deps.notify(`🐎 军团已抵【${q.targetCityName}】，等候你前来会合${q.generalName}`);
                        gameLog('expedition', `[编年史] 军团已抵战场准点，列阵等候玩家同路会合`);
                        this.emitChange();
                    }
                    if (!hero.isHeld?.() && q.firstBattle
                        && !this.isAtChronicleBattlefield(q.firstBattle)) {
                        this.sendPlayerAlongChronicleRoute(q.firstBattle);
                    }
                    return;
                }
            }
            this.awaitingPlayerLegionId = null;
            this.awaitingArriveNotified = false;
            this.awaitingBattlefieldNotified = false;
            this.chronicleHeadingBattlefield = false;
            this.chronicleFollowMode = null;
            this.chronicleFollowStopKey = null;
            // 玩家已入伍 → 落入下面正常接战（听完播报 / 开战；敌军已在等玩家时生成）
        }
        if (fbState.battleId) marchTimeRecorder.arrive(fbState.battleId, host.getPosition());

        if (fbState.battleType === 'field' && fbState.enemySpawnPending) {
            this.spawnFirstBattleFieldEnemy(q, host);
            const spawnedEnemy = fbState.enemyArmyId ? this.deps.legionManager.getLegionById(fbState.enemyArmyId) : undefined;
            if (spawnedEnemy) spawnedEnemy.scriptMarchExempt = true;
        }
        // 🔴 [2026-11-27 定稿 R6.1] 战略播报必须念完才开战：抵战场前沿刷入全部未播屏，列阵静候；
        //    播完瞬间开战接战术；防假死超时兜底（不复用旧 20 km 外卡死）。
        const standbyEnemy = fbState.enemyArmyId ? this.deps.legionManager.getLegionById(fbState.enemyArmyId) : undefined;
        this.classicBriefing.onReachBattlefield();
        if (this.classicBriefing.isBusy()) {
            const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
            // 🔴 [2026-11-27 DD 报／UU 修] 抵达战场瞬间冻结总预算，禁止随 remaining 递减倒缩误掐末屏
            if (this.classicBriefingWaitSinceMs == null) {
                this.classicBriefingWaitSinceMs = now;
                const remainingAtArrive = Math.max(1, this.classicBriefing.remainingScreenCount());
                this.classicBriefingWaitBudgetMs = remainingAtArrive * 60_000 + 30_000;
            }
            const timeoutMs = this.classicBriefingWaitBudgetMs ?? 90_000;
            if (now - this.classicBriefingWaitSinceMs >= timeoutMs) {
                gameLog('expedition', `[编年史] 战略播报防假死超时（冻结预算 ${timeoutMs}ms）→ forceComplete 开战`);
                this.classicBriefing.forceComplete();
                speechAnnouncer.stopBriefing();
                this.classicBriefingWaitSinceMs = null;
                this.classicBriefingWaitBudgetMs = null;
            } else {
                host.scriptMarchExempt = true;
                host.stopMovement(false);
                this.applyFirstBattleStandbyCombatPose(host, standbyEnemy, fbState);
                return;
            }
        } else {
            this.classicBriefingWaitSinceMs = null;
            this.classicBriefingWaitBudgetMs = null;
        }
        host.scriptMarchExempt = false;
        if (fbState.targetCityId) this.deps.cityManager.stopSiegeStandbyVolley?.(fbState.targetCityId);
        if (!host.getIsInCombat()) {
            host.isSiegeAttacker = false;
            host.siegeTargetCityId = null;
            host.setVisualCombatPose(false);
        }
        if (standbyEnemy && !standbyEnemy.isDestroyed && !standbyEnemy.getIsInCombat()) {
            standbyEnemy.isSiegeAttacker = false;
            standbyEnemy.siegeTargetCityId = null;
            standbyEnemy.setVisualCombatPose(false);
        }

        if (fbState.battleType === 'field') {
            const enemyArmy = fbState.enemyArmyId ? this.deps.legionManager.getLegionById(fbState.enemyArmyId) : undefined;
            if (enemyArmy && !enemyArmy.isDestroyed) {
                enemyArmy.scriptMarchExempt = false;
                const hPos = host.getPosition();
                const ePos = enemyArmy.getPosition();
                // 是否海战只看事件的战役属性（battleCategory === '海战'），禁靠坐标或船态猜测
                const sea = fbState.battleCategory === '海战';
                host.isOnSea = sea;
                enemyArmy.isOnSea = sea;
                const hr = host.getRenderer();
                const er = enemyArmy.getRenderer();
                if (hr) hr.isOnSea = sea;
                if (er) er.isOnSea = sea;
                const toHost = [{ lat: hPos.lat, lng: hPos.lng, sea }];
                const toEnemy = [{ lat: ePos.lat, lng: ePos.lng, sea }];
                if (fbState.role === 'defender') {
                    // 本地防守战：我方据守原地，敌军作为进攻方主动扑向我军
                    if (getEuclideanDistance(hPos, ePos) > 0.04) {
                        enemyArmy.moveAlongPath(toHost);
                    } else {
                        host.moveAlongPath(toEnemy);
                    }
                } else {
                    // 进攻战：我军主动扑向敌军
                    if (getEuclideanDistance(hPos, ePos) > 0.04) {
                        host.moveAlongPath(toEnemy);
                    } else {
                        enemyArmy.moveAlongPath(toHost);
                    }
                }
            } else {
                fbState.engaged = true;
            }
        } else if (fbState.role === 'defender' && fbState.targetCityId) {
            const defendedCity = this.deps.cityManager.getCity(fbState.targetCityId);
            const enemyArmy = fbState.enemyArmyId ? this.deps.legionManager.getLegionById(fbState.enemyArmyId) : undefined;
            if (!defendedCity) {
                // 🔴 [2026-11-27 UU27] DD：守城缺城告警（避免只置 engaged 后未打判负）
                gameLog('expedition', `[玩家] 守城缺城告警：targetCityId=${fbState.targetCityId} 不在库`);
                console.warn(`[PlayerQuestSystem] 守城缺城：${fbState.targetCityId}（${q.generalId}/${fbState.battleName ?? ''}）`);
            }
            if (defendedCity && enemyArmy && !enemyArmy.isDestroyed) {
                const cityGarrison = Math.min(1000, Math.max(1, Math.floor(fbState.myTroops * 0.1)));
                this.deps.cityManager.updateCity(defendedCity.id, { factionId: host.getFactionId(), troops: cityGarrison }, { skipCaptureLog: true });
                const updatedDefendedCity = this.deps.cityManager.getCity(defendedCity.id) ?? defendedCity;
                (updatedDefendedCity as { _firstBattleLockedForHero?: boolean })._firstBattleLockedForHero = true;
                host.setTroops(Math.max(1, fbState.myTroops - cityGarrison));
                const cPos = { lat: updatedDefendedCity.latitude, lng: updatedDefendedCity.longitude };
                if (getEuclideanDistance(host.getPosition(), cPos) > 0.04) {
                    host.setPosition(cPos.lat, cPos.lng);
                }
                enemyArmy.scriptMarchExempt = false;
                enemyArmy.setTargetCity(updatedDefendedCity);
                const eDist = getEuclideanDistance(enemyArmy.getPosition(), cPos);
                if (eDist <= 0.2 && !enemyArmy.getIsInCombat() && !host.getIsInCombat()) {
                    this.deps.legionManager.triggerSiege?.(enemyArmy, updatedDefendedCity);
                    if (enemyArmy.getIsInCombat() || host.getIsInCombat()) {
                        fbState.engaged = true;
                    }
                } else if (eDist > 0.12 && !enemyArmy.isMarching()) {
                    enemyArmy.moveAlongPath([{ lat: cPos.lat, lng: cPos.lng }]);
                }
            } else {
                fbState.engaged = true;
            }
        } else if (fbState.targetCityId) {
            const targetCity = this.deps.cityManager.getCity(fbState.targetCityId);
            if (targetCity) {
                // 🔴 [2026-11-09 主人令] 同 `startFirstBattle`：抵达战场时也按首战登记的敌势力接管城归属，
                //    战前原主记档，结算未攻占时还原。
                const prevEnemyCityFactionId = targetCity.factionId;
                const nextEnemyTroops = Math.max(targetCity.troops || 0, fbState.enemyTroops);
                this.deps.cityManager.updateCity(targetCity.id, { factionId: fbState.enemyFactionId, troops: nextEnemyTroops }, { skipCaptureLog: true });
                const updatedTargetCity = this.deps.cityManager.getCity(targetCity.id) ?? targetCity;
                if (fbState.enemyGeneralId) {
                    (updatedTargetCity as { _firstBattleDefenderGeneralId?: string })._firstBattleDefenderGeneralId = fbState.enemyGeneralId;
                }
                (updatedTargetCity as { _firstBattleLockedForHero?: boolean })._firstBattleLockedForHero = true;
                (updatedTargetCity as { _firstBattlePrevFactionId?: string })._firstBattlePrevFactionId = prevEnemyCityFactionId;
                host.setTargetCity(updatedTargetCity);
                const cPos = { lat: updatedTargetCity.latitude, lng: updatedTargetCity.longitude };
                const d = getEuclideanDistance(host.getPosition(), cPos);
                if (d <= 0.2 && !host.getIsInCombat()) {
                    this.deps.legionManager.triggerSiege?.(host, updatedTargetCity);
                    if (host.getIsInCombat()) {
                        fbState.engaged = true;
                    }
                } else if (d > 0.12) {
                    host.moveAlongPath([{ lat: cPos.lat, lng: cPos.lng }]);
                }
            } else {
                fbState.engaged = true;
            }
        }
    }

    /**
     * 撤回已带兵在外的经典战敌将：兵力归还出身据点（同势力才还），军团解散。
     * force=false 时正在战斗的不动（等抵达战场那一刻再强制撤）；经典战自己的敌军、玩家随军不碰。
     */
    private recallEnemyGeneralFieldArmy(generalId: string, force: boolean): void {
        const lm = this.deps.legionManager;
        for (const a of lm.getArmies()) {
            if (a.isDestroyed || a.type !== 'legion' || a.generalId !== generalId) continue;
            if (a.id === this.quest?.legionId || a.id === this.quest?.firstBattle?.enemyArmyId) continue;
            const tag = a as Army & { isFirstBattleFieldEnemy?: boolean; isFirstBattleSiegeEnemy?: boolean };
            if (tag.isFirstBattleFieldEnemy || tag.isFirstBattleSiegeEnemy) continue;
            if (!force && a.getIsInCombat()) continue;
            lm.disconnectArmyFromCombat?.(a.id);
            const home = this.deps.cityManager.getCity(a.homeCityId ?? a.getSourceCityId() ?? '');
            if (home && home.factionId === a.getFactionId()) home.troops = (home.troops || 0) + a.getTroops();
            a.disband();
        }
    }

    /** 野战经典战：攻方抵达战场时才生成敌军，贴在攻方身边，接战即进战术模式 */
    private spawnFirstBattleFieldEnemy(q: PlayerQuest, host: Army): void {
        const fbState = q.firstBattle;
        if (!fbState) return;
        fbState.enemySpawnPending = false;
        // 🔴 [2026-10-21] 接任务时他在战斗中没撤成的，到这里强制撤掉，保证只有经典战这一个
        if (fbState.enemyGeneralId) this.recallEnemyGeneralFieldArmy(fbState.enemyGeneralId, true);
        const hPos = host.getPosition();
        const cosLat = Math.max(0.2, Math.cos((hPos.lat * Math.PI) / 180));
        const prevWp = this.resolveOriginPointOnPath(host.lastPath, hPos, hPos, 2.0)
            ?? (Number.isFinite(host.lastPosition?.lat) && Number.isFinite(host.lastPosition?.lng)
                ? host.lastPosition : null);
        let spawnPos = { lat: hPos.lat, lng: hPos.lng + 0.03 };
        if (prevWp) {
            const dNorthKm = (hPos.lat - prevWp.lat) * 111.32;
            const dEastKm = (hPos.lng - prevWp.lng) * 111.32 * cosLat;
            const distKm = Math.hypot(dNorthKm, dEastKm);
            if (distKm > 1e-4) {
                const AHEAD_KM = 3.0;
                spawnPos = {
                    lat: hPos.lat + ((dNorthKm / distKm) * AHEAD_KM) / 111.32,
                    lng: hPos.lng + ((dEastKm / distKm) * AHEAD_KM) / (111.32 * cosLat),
                };
            }
        }
        const enemyArmy = this.deps.legionManager.createLegion(
            spawnPos,
            fbState.enemyTroops,
            fbState.enemyFactionId,
            fbState.enemyLegionName ?? '',
            undefined,
            undefined,
            fbState.targetCityId,
            fbState.enemyGeneralId,
            true,
        );
        if (!enemyArmy) return;
        enemyArmy.setTroops(fbState.enemyTroops);
        enemyArmy.isElite = true;
        // 🔴 [2026-10-24 修「攻方卡片挂守方精锐」] 经典战敌军由拟名／战场人物挂帅，没有武将精锐档案；
        //    若按出身城兜底会拿被攻城（守方）的精锐（例：葡萄牙攻伊瓜苏，攻方卡片显示「传教区军」）。
        //    与战场事件军团同一口径：番号按**本军势力**挂 eliteOverride，精锐不随被攻的城。
        const enemyElite = getGeneralEliteConfig(fbState.enemyGeneralId) ?? getFactionEliteConfig(fbState.enemyFactionId);
        if (enemyElite) enemyArmy.eliteOverride = enemyElite;
        if (fbState.enemyGeneralId) enemyArmy.generalId = fbState.enemyGeneralId;
        if (fbState.enemyPortrait) enemyArmy.portraitPath = fbState.enemyPortrait;
        const isNavalBattle = fbState.battleCategory === '海战';
        if (isNavalBattle) {
            host.isOnSea = true;
            enemyArmy.isOnSea = true;
        } else {
            host.isOnSea = false;
            enemyArmy.isOnSea = false;
            const hr = host.getRenderer();
            const er = enemyArmy.getRenderer();
            if (hr) hr.isOnSea = false;
            if (er) er.isOnSea = false;
        }
        enemyArmy.setPosition(spawnPos.lat, spawnPos.lng);
        enemyArmy.lastPath = isNavalBattle
            ? [{ lat: spawnPos.lat, lng: spawnPos.lng, sea: true }, { lat: hPos.lat, lng: hPos.lng, sea: true }]
            : [{ lat: spawnPos.lat, lng: spawnPos.lng }, { lat: hPos.lat, lng: hPos.lng }];
        (enemyArmy as Army & { __scriptPinned?: boolean }).__scriptPinned = true;
        (enemyArmy as Army & { isFirstBattleMarch?: boolean }).isFirstBattleMarch = true;
        (enemyArmy as Army & { isFirstBattleFieldEnemy?: boolean }).isFirstBattleFieldEnemy = true;
        (enemyArmy as Army & { firstBattlePairHeroId?: string }).firstBattlePairHeroId = host.id;
        (host as Army & { firstBattlePairEnemyId?: string }).firstBattlePairEnemyId = enemyArmy.id;
        applyLegionCultureComposition(enemyArmy, enemyArmy.cultureRegion ?? undefined);
        fbState.enemyArmyId = enemyArmy.id;
    }

    private cleanupFirstBattleState(q: PlayerQuest | null, kickAi: boolean = true): void {
        if (!q || q.kind !== 'first_battle' || !q.firstBattle) return;
        this.classicBriefingWaitSinceMs = null;
        this.classicBriefingWaitBudgetMs = null;
        // 🔴 [2026-11-11 主人令「经典战役都应该是真实武将」] 经典战结束：撤销攻守双方「算在场」的登记
        clearClassicBattleForcedOnStage();
        const host = this.deps.legionManager.getLegionById(q.legionId);
        if (host && !host.isDestroyed) {
            delete (host as { __scriptPinned?: boolean }).__scriptPinned;
            delete (host as { isFirstBattleMarch?: boolean }).isFirstBattleMarch;
            delete (host as { isFirstBattleHero?: boolean }).isFirstBattleHero;
            delete (host as { firstBattleRole?: 'attacker' | 'defender' }).firstBattleRole;
            delete (host as { firstBattleTitle?: string }).firstBattleTitle;
            delete (host as { classicBattleId?: string }).classicBattleId;
            delete (host as { firstBattleTargetCityId?: string }).firstBattleTargetCityId;
            delete (host as { firstBattlePairEnemyId?: string }).firstBattlePairEnemyId;
            delete (host as { forceFirstBattleField?: boolean }).forceFirstBattleField;
            host.scriptMarchExempt = false;
            host.chronicleKeep = false;
            host.isSiegeAttacker = false;
            host.siegeTargetCityId = null;
            host.setVisualCombatPose(false);
            if (kickAi) {
                this.deps.kickLegionAi(host.id);
            }
        }
        const enemyId = q.firstBattle.enemyArmyId;
        const enemyArmy = enemyId ? this.deps.legionManager.getLegionById(enemyId) : undefined;
        if (enemyArmy && !enemyArmy.isDestroyed) {
            delete (enemyArmy as { __scriptPinned?: boolean }).__scriptPinned;
            delete (enemyArmy as { isFirstBattleMarch?: boolean }).isFirstBattleMarch;
            delete (enemyArmy as { isFirstBattleFieldEnemy?: boolean }).isFirstBattleFieldEnemy;
            delete (enemyArmy as { isFirstBattleSiegeEnemy?: boolean }).isFirstBattleSiegeEnemy;
            delete (enemyArmy as { firstBattleTitle?: string }).firstBattleTitle;
            delete (enemyArmy as { firstBattlePairHeroId?: string }).firstBattlePairHeroId;
            enemyArmy.scriptMarchExempt = false;
            enemyArmy.isSiegeAttacker = false;
            enemyArmy.siegeTargetCityId = null;
            enemyArmy.setVisualCombatPose(false);
            enemyArmy.disband();
        }
        if (q.firstBattle.targetCityId) {
            this.deps.cityManager.stopSiegeStandbyVolley?.(q.firstBattle.targetCityId);
            const tc = this.deps.cityManager.getCity(q.firstBattle.targetCityId);
            if (tc) {
                delete (tc as { _firstBattleDefenderGeneralId?: string })._firstBattleDefenderGeneralId;
                delete (tc as { _firstBattleLockedForHero?: boolean })._firstBattleLockedForHero;
                // 🔴 [2026-11-09 首战攻城换旗的还原] 战事期间城被改归首战敌势力（吕文焕→赵宋）；
                //    未被攻占（还挂着当时写入的敌旗）→ 还原战前原主；已被攻占／被第三方易主的不动。
                const prevFaction = (tc as { _firstBattlePrevFactionId?: string })._firstBattlePrevFactionId;
                delete (tc as { _firstBattlePrevFactionId?: string })._firstBattlePrevFactionId;
                if (prevFaction && tc.factionId === q.firstBattle.enemyFactionId) {
                    this.deps.cityManager.updateCity(tc.id, { factionId: prevFaction }, { skipCaptureLog: true });
                }
            }
        }
        this.deps.hero.setTravelPointLabel(null);
    }

    /**
     * 经典战结束后衔接：无论经典战是野战/攻城、本地防守/进攻，打完后确保武将保有至少 10,000 兵力的出征军团，
     * 向下一座敌方据点发出普通行军命令；此后回援、收复和改选目标均按普通军团规则处理。
     */
    private completeFirstBattleAndContinueCampaign(q: PlayerQuest, host: Army): void {
        const fbState = q.firstBattle;
        this.cleanupFirstBattleState(q, false);

        const homeCity = this.deps.cityManager.getCity(q.cityId);
        if (homeCity && homeCity.factionId === q.factionId) {
            if ((homeCity.troops || 0) < 5000) {
                this.deps.cityManager.updateCity(homeCity.id, { troops: 5000 }, { skipCaptureLog: true });
            }
        }
        const fbTargetCity = fbState?.targetCityId ? this.deps.cityManager.getCity(fbState.targetCityId) : undefined;
        // 🔴 [2026-11-13 历史模拟器] 编年史之战不按游戏胜负占城（战后归属由 chronicleAfterBattle 按史载结果设定）
        if (fbState?.battleType === 'siege' && fbTargetCity && !isChronicleBattleId(fbState.battleId)) {
            this.deps.cityManager.updateCity(
                fbTargetCity.id,
                { factionId: q.factionId, troops: Math.max(fbTargetCity.troops || 0, 3000) },
                { skipCaptureLog: true },
            );
        }

        // 🔴 [2026-11-11 主人令「经典战根据战争结果获取奖励：攻城战胜利获得据点，守城战、野战胜利获得兵力；
        //    结果不用符合历史，按游戏走向来」] 取代 10-29「野战按史奖励据点（rewardCityId）」：野战不再给据点。
        //    · 攻城胜：上面已把目标城划归我方；
        //    · 守城胜 / 野战胜：本军团获得兵力 ＝ 敌军开战兵力的一半（收编降卒、就地募兵），不超过军团上限。
        //    （本函数只在打赢时调用；打输走 failFirstBattle，没有奖励。）
        const fieldRewardCity: City | undefined = undefined;

        // 确保经典战后出征军团兵力充足（至少 10,000 人），绝不因战损低于 5,000 而在本城解散
        // 🔴 [2026-11-18 主人「很多战斗后军团兵力成了 3 万」] 编年史之战（历史模式）不发兵力奖励，战后只补回本场史实兵力
        const isChronicle = isChronicleBattleId(fbState?.battleId);
        // 🔴 [2026-11-18 主人令「兵力上限改为 3 万」] 战后补回的上限跟 GameConfig 走（原写死 20000）
        const fbMaxTroops = GameConfig.COMBAT.FIRST_BATTLE_MAX_TROOPS;
        const minContinueTroops = isChronicle
            ? Math.max(1000, Math.min(fbState?.myTroops ?? fbMaxTroops, fbMaxTroops))
            : Math.max(10000, Math.min(fbState?.myTroops ?? fbMaxTroops, fbMaxTroops));
        if (host.getTroops() < minContinueTroops) {
            host.setTroops(minContinueTroops);
        }
        const wonTroopReward = !isChronicle && fbState && (fbState.battleType === 'field' || fbState.role === 'defender');
        if (wonTroopReward) {
            const reward = Math.max(0, Math.round((fbState.enemyTroops || 0) * CLASSIC_WIN_TROOP_REWARD_RATIO));
            const before = host.getTroops();
            const after = Math.min(GameConfig.LEGION.ARMY_MAX_TROOPS, before + reward);
            if (after > before) {
                host.setTroops(after);
                this.deps.notify(`🏆 【${fbState.battleName}】${fbState.battleType === 'field' ? '野战' : '守城'}大捷，${q.generalName}所部获得兵力 ${after - before}`);
                gameLog('expedition', `[玩家] 经典战奖励兵力：${q.generalName} ${fbState.battleName} +${after - before}（${before}→${after}）`);
            }
        }
        host.clearExternalCombatState();
        host.clearPostBattleRest();
        host.stopMovement(false);
        host.isRetreatingHome = false;
        host.weakCheckAfterBattle = false;
        // 🔴 [2026-10-21 主人报「姬发每次打完剧情都卡，战术模式结束后立马又战术模式」] 经典战一打完就直扑邻近敌城，
        //    前一场战术场景还没收干净，下一场攻城战的战术场景又进来 → 卡住。打完留一段休整（游戏秒），先让战术场景收尾再出征。
        host.startPostBattleRest();   // 用现有的战后驻留设定（GameConfig TIME.POST_BATTLE_REST），不另起时长

        this.deps.hero.addMerit(500);

        // 🔴 [2026-11-11 主人定「同一个武将多场战役的，不是立马接，是直接就下一场，除非军团打败了」
        //    ＋「历史上相差一年以上的，改为下一年执行」「等的一年该干什么干什么」]
        //    打完这一场（奖励、战功已结算）→ 同一支军团**不重新接、不脱队**去打下一场：
        //      · 两场史实同年 → **马上开拔**；
        //      · 两场史实差一年以上 → 先记下来（`pendingClassicChain`），这一年照旧随他出征打仗（该干什么干什么），
        //        游戏年走到下一年才自动开拔。军团一路走、不瞬移。
        //    打输走 failFirstBattle（军团溃散、脱队、换下一家），到不了这里。
        // 🔴 [2026-11-13 编年史] 编年史之战：跟谁、离开谁只看下一场的随行主将，与胜负无关
        if (isChronicleBattleId(fbState?.battleId)) {
            this.chronicleAfterBattle(q, host, fbState?.battleId);
            return;
        }
        const nextFb = this.nextClassicBattleForChaining(q.generalId);
        const chainCity = this.deps.cityManager.getCity(q.cityId);
        if (nextFb && chainCity) {
            // 🔴 [2026-11-27 定稿 R3.1] 编年史主线禁用 pendingClassicChain；非编年史经典战仍可隔年排期
            const prevYear = fbState?.battleId ? getClassicBattleById(fbState.battleId)?.battleYear : undefined;
            const gapYears = prevYear != null ? nextFb.battleYear - prevYear : 0;
            const nowYear = this.deps.getYear?.();
            const nextIsChronicle = isChronicleBattleId(battleIdOf(nextFb));
            if (gapYears >= 1 && nowYear != null && !nextIsChronicle) {
                this.pendingClassicChain = { generalId: q.generalId, battleId: battleIdOf(nextFb), dueYear: nowYear + 1 };
                gameLog('expedition', `[玩家] 连战排期：${q.generalName}下一场【${nextFb.battleName}】史实相差 ${gapYears} 年 → 游戏年 ${nowYear + 1} 开拔（这一年照常出征）`);
            } else {
                this.startClassicChain(q, host, nextFb, chainCity);
                return;
            }
        }

        // 🔴 [2026-11-13 主人令「玩家不脱离军团、不脱离势力，无法进行下一个武将的事件」]
        //    历史模式：这位武将没有下一场经典战 → 战后辞别离营（军团照旧由 AI 打），去找下一位武将
        if (!nextFb && this.deps.hero.autoPlan === 'centenarian') {
            if (q.generalId) {
                this.declinedGenerals.add(q.generalId);
                this.visitedGenerals.add(q.generalId);
            }
            this.quest = null;
            this.deps.hero.detach();
            host.isRetreatingHome = true;
            this.deps.kickLegionAi(host.id);
            gameLog('expedition', `[玩家] 经典战大捷：${q.generalName} 已无下一场经典战 → 辞别离营，军团回城解散，寻下一位武将`);
            this.emitChange();
            this.findNextGeneralNow();
            return;
        }

        const hPos = host.getPosition();
        const nearestCityId =
            roadRegistry.getNearestCityId(hPos.lat, hPos.lng) ??
            roadRegistry.getNearestCityId(hPos.lat, hPos.lng, 5.0);
        const nearestCity = nearestCityId ? this.deps.cityManager.getCity(nearestCityId) : undefined;
        const nearHost = (c: City | undefined) =>
            c && getEuclideanDistance(hPos, { lat: c.latitude, lng: c.longitude }) <= 0.8 ? c : undefined;
        const anchorCity =
            fbState?.battleType === 'siege'
                ? (fbTargetCity ?? nearestCity ?? homeCity)
                : (nearHost(fbTargetCity) ?? nearHost(fieldRewardCity) ?? nearestCity ?? fbTargetCity ?? fieldRewardCity ?? homeCity);
        const nextTarget =
            homeCity && homeCity.factionId !== q.factionId
                ? homeCity
                : (anchorCity ? this.pickCampaignTarget(anchorCity, q.factionId) : null);
        if (nextTarget) {
            const marchSourceCityId = nearestCity?.id ?? anchorCity?.id;
            this.deps.legionManager.moveLegionToCity(host, nextTarget.id, marchSourceCityId);
            this.quest = {
                kind: 'campaign',
                cityId: q.cityId,
                cityName: q.cityName,
                factionId: q.factionId,
                factionName: q.factionName,
                generalId: q.generalId,
                generalName: q.generalName,
                legionId: host.id,
                targetCityId: nextTarget.id,
                targetCityName: nextTarget.name,
            };
            this.recordJoinAndAttach(q.factionId, host, q.generalId, this.deps.cityManager.getCity(q.cityId) ?? null);
            this.deps.kickLegionAi(host.id);
            this.deps.notify(`🏆 【${fbState?.battleName ?? '经典战役'}】大捷！随${q.generalName}建立出征军团，继续征讨【${nextTarget.name}】`);
            gameLog('expedition', `[玩家] 经典战大捷转出征：${q.generalName}(${host.getTroops()}) → 继续攻打【${nextTarget.name}】`);
            this.emitChange();
        } else {
            this.finishQuest(true);
            this.deps.kickLegionAi(host.id);
        }
    }

    private tickFirstBattle(q: PlayerQuest): void {
        if (this.deps.isScene13Active?.()) {
            const h = this.deps.legionManager.getLegionById(q.legionId);
            if (h && !h.isDestroyed && h.getIsInCombat() && q.firstBattle) q.firstBattle.engaged = true;
            return;
        }
        const fbState = q.firstBattle;
        if (!fbState) return;
        const host = this.deps.legionManager.getLegionById(q.legionId);
        // 🔴 [2026-10-27 主人令「成名战战败后，军队依然可以继续下一个目标，这是不对的」]
        //    野战、攻城（攻/守）的败方军团都是全军覆没 ⇒ 军团没了就是**经典战战败**，不许当成「打完了、接着下一个目标」。
        if (!host || host.isDestroyed || (host.getTroops() <= 0 && !host.getIsInCombat())) {
            this.failFirstBattle(q, host ?? null);
            return;
        }
        if (!isGeneralOnStage(q.generalId)) {
            this.cleanupFirstBattleState(q);
            this.finishQuest(false);
            return;
        }

        if (host.getIsInCombat()) {
            if (host.scriptMarchExempt) {
                this.deps.legionManager.disconnectArmyFromCombat?.(host.id);
            } else {
                fbState.engaged = true;
                return;
            }
        }

        if (isChronicleBattleId(fbState.battleId)) {
            this.claimRouteCities(q, host);
            marchTimeRecorder.sample(fbState.battleId!, host.getPosition(), this.deps.hero.getPosition());
        }
        this.consumeReachedRouteStops(host);

        const targetPos = { lat: fbState.targetLat, lng: fbState.targetLng };
        const distToTarget = getEuclideanDistance(host.getPosition(), targetPos);

        if (fbState.battleType === 'field') {
            const enemyArmy = fbState.enemyArmyId ? this.deps.legionManager.getLegionById(fbState.enemyArmyId) : undefined;
            if (!fbState.enemySpawnPending && (!enemyArmy || enemyArmy.isDestroyed || (enemyArmy.getTroops() <= 0 && !enemyArmy.getIsInCombat()))) {
                this.settleFirstBattle(q, host);
                return;
            }
            if (fbState.engaged && !host.getIsInCombat()) {
                this.settleFirstBattle(q, host);
                return;
            }
            if (distToTarget <= 0.2) {
                this.onHostReachFirstBattle();
            } else if (!host.isMarching()) {
                this.marchHostToFirstBattle(host, targetPos);
            }
        } else if (fbState.role === 'defender') {
            const enemyArmy = fbState.enemyArmyId ? this.deps.legionManager.getLegionById(fbState.enemyArmyId) : undefined;
            if (!enemyArmy || enemyArmy.isDestroyed || (enemyArmy.getTroops() <= 0 && !enemyArmy.getIsInCombat()) || (fbState.engaged && !host.getIsInCombat())) {
                this.settleFirstBattle(q, host);
                return;
            }
            if (distToTarget <= 0.22) {
                this.onHostReachFirstBattle();
            } else {
                if (!fbState.engaged) {
                    this.applyFirstBattleStandbyCombatPose(host, enemyArmy, fbState);
                }
                if (!host.isMarching()) {
                    this.marchHostToFirstBattle(host, targetPos);
                }
            }
        } else {
            const targetCity = fbState.targetCityId ? this.deps.cityManager.getCity(fbState.targetCityId) : undefined;
            if (!targetCity) {
                // 🔴 [2026-11-27 UU27] DD：缺城须告警，避免静默「未打判完」
                gameLog('expedition', `[玩家] 经典战缺城告警：targetCityId=${fbState.targetCityId ?? '∅'} 不在库，跳过收场`);
                console.warn(`[PlayerQuestSystem] 经典战缺城：${fbState.targetCityId ?? '∅'}（${q.generalId}/${fbState.battleName ?? ''}）`);
                this.completeFirstBattleAndContinueCampaign(q, host);
                return;
            }
            if ((fbState.engaged && !host.getIsInCombat()) || (distToTarget <= 0.25 && targetCity.factionId === q.factionId && fbState.engaged)) {
                this.settleFirstBattle(q, host);
                return;
            }
            if (!host.isMarching()) {
                if (distToTarget <= 0.22) {
                    this.onHostReachFirstBattle();
                } else {
                    this.marchHostToFirstBattle(host, targetPos);
                }
            }
        }
    }

    /**
     * 🔴 [2026-10-27 主人令「成名战战败，应该军队战败，玩家脱离势力，去下一家」]
     * 经典战「打赢」的判据只有两条，其余一律算战败：
     *   · 攻城且我方是攻方 → **目标城已经拿到手**（300 秒未克的平局、被击退都算没打赢）；
     *   · 野战 / 守城 → **敌军那支军团被消灭**（不存在 / 已毁 / 兵力 0）。
     */
    private firstBattleWon(q: PlayerQuest, fbState: NonNullable<PlayerQuest['firstBattle']>): boolean {
        if (fbState.battleType === 'siege' && fbState.role === 'attacker') {
            const target = fbState.targetCityId ? this.deps.cityManager.getCity(fbState.targetCityId) : undefined;
            return !!target && target.factionId === q.factionId;
        }
        const enemy = fbState.enemyArmyId ? this.deps.legionManager.getLegionById(fbState.enemyArmyId) : undefined;
        return !enemy || enemy.isDestroyed || enemy.getTroops() <= 0;
    }

    /**
     * 连战开拔：同一支军团（不换军、不重新接、不弹会面）走到下一场——按路网走，不瞬移。
     * 两处调用：史实同年的当场开拔；差一年以上的等 `pendingClassicChain` 到期再调。
     */
    private startClassicChain(
        q: PlayerQuest,
        host: Army | null,
        fb: GeneralFirstBattle,
        city: City,
        spawnPos?: { lat: number; lng: number },
    ): void {
        const rec = getGeneralRecordByGeneralId(q.generalId);
        this.pendingClassicChain = null;
        this.deps.notify(`⚔️ ${q.generalName}续战【${fb.battleName}】，全军开拔`);
        gameLog('expedition', `[玩家] 经典战连战：${q.generalName} 同一支军团开拔【${fb.battleName}】`);
        this.startFirstBattle(
            city,
            { generalId: q.generalId, generalName: q.generalName, portrait: rec?.portrait ?? '' },
            fb,
            host,
            { metAtFront: false, chained: true, ...(spawnPos ? { spawnPos } : {}) },   // 连战：不瞬移，从脚下/上一战场走过去（守城也一样）
        );
    }

    /**
     * 🔴 [2026-11-11 主人定「历史上相差一年以上的，改为下一年执行」「等的一年该干什么干什么」]
     * 排了期的连战：这一年照旧随他出征（campaign），游戏年走到 `dueYear` 就自动开拔。
     * 军团没了 / 人退场 / 场次没了 / 城池没了 → 这条排期作废，交给常规寻将。
     */
    private tickPendingClassicChain(): void {
        // 🔴 [2026-11-27 定稿 R3.1] 编年史主线禁用 pendingClassicChain
        const pending = this.pendingClassicChain;
        if (pending && isChronicleBattleId(pending.battleId)) {
            this.pendingClassicChain = null;
            return;
        }
        if (!pending) return;
        if (this.deps.isScene13Active?.()) return;
        const nowYear = this.deps.getYear?.();
        if (nowYear == null) return;
        const q = this.quest;
        const host = q?.legionId ? this.deps.legionManager.getLegionById(q.legionId) : null;
        const fb = getClassicBattleById(pending.battleId);
        const city = q ? this.deps.cityManager.getCity(q.cityId) : null;
        if (!q || !host || host.isDestroyed || host.getTroops() <= 0 || !fb || !city || !isGeneralOnStage(pending.generalId)) {
            this.pendingClassicChain = null;
            return;
        }
        if (nowYear < pending.dueYear) return;
        this.startClassicChain(q, host, fb, city);
    }

    /**
     * 🔴 [2026-11-11 主人定「同一个武将多场战役的，不是立马接，是直接就下一场，除非军团打败了」]
     * 连战用：这位名将眼下还没打过、且年份已到的那一场（历史模式按游戏年份、乱斗没有年份就不拦）。
     * 不在场（百岁退场到年）→ 不连战。
     */
    private nextClassicBattleForChaining(generalId: string | null | undefined): GeneralFirstBattle | null {
        if (!generalId) return null;
        if (!isGeneralOnStage(generalId)) return null;
        return getNextClassicBattle(generalId, getCurrentStageYear());
    }

    /** 经典战收场：打赢 → 大捷、奖励据点、随武将继续征讨；没打赢 → 战败（军团溃散、脱离势力、去下一家） */
    private settleFirstBattle(q: PlayerQuest, host: Army): void {
        const fbState = q.firstBattle;
        if (!fbState || this.firstBattleWon(q, fbState)) {
            this.completeFirstBattleAndContinueCampaign(q, host);
            return;
        }
        this.failFirstBattle(q, host);
    }

    /**
     * 经典战战败：军队战败（军团溃散，绝不再去下一个目标）＋玩家脱离势力，随即去找下一家。
     * 这一位进「告辞」名单（同一条列表：接任务 / 切模式 / 读档就清空，不是永远不见他）。
     */
    private failFirstBattle(q: PlayerQuest, host: Army | null): void {
        const fbState = q.firstBattle;
        const chronicle = isChronicleBattleId(fbState?.battleId);
        // 🔴 [2026-11-13 编年史] 按史推进：战败如实结算（不奖功劳不补兵、损灭军团不留空壳），但主线不断、据点照史载归属，同将下场自上战地点续行
        if (chronicle) {
            const heroAttached = this.deps.hero.isAttached();
            const lastPos = host ? { ...host.getPosition() } : { lat: fbState!.targetLat, lng: fbState!.targetLng };
            this.cleanupFirstBattleState(q, false);
            if (!fbState?.engaged && host && !host.isDestroyed) {
                if (fbState?.battleType === 'siege' && fbState?.role === 'attacker') {
                    const targetCity = fbState.targetCityId ? this.deps.cityManager.getCity(fbState.targetCityId) : undefined;
                    speechAnnouncer.announceSiegeFailure({
                        attackerFactionId: host.getDisplayFactionId(),
                        ju: 'balance',
                        cityName: targetCity?.name ?? q.targetCityName,
                        defenderGeneralId: fbState.enemyGeneralId ?? null,
                    });
                } else {
                    speechAnnouncer.announceFieldBattleEnd({
                        win: false,
                        followerFactionId: host.getDisplayFactionId(),
                        ju: 'balance',
                    });
                }
            }
            const survivingHost = host && !host.isDestroyed && host.getTroops() > 0 ? host : null;
            if (survivingHost) {
                survivingHost.clearExternalCombatState();
                survivingHost.clearPostBattleRest();
                survivingHost.stopMovement(false);
                survivingHost.isRetreatingHome = false;
                survivingHost.weakCheckAfterBattle = false;
                survivingHost.startPostBattleRest();
            } else {
                // 军团已在战败中覆灭且主线仍需续进：先静默解绑，防止 PlayerHero.update 误判脱队削职或停顿 9 秒
                if (heroAttached && this.deps.hero.getHostLegionId() === q.legionId) {
                    // 🔴 [2026-12-02 主人「换了武将还是斥候」] 编年史战败只换将不换势力：功劳留着，下一位同势力接着用
                    this.deps.hero.detach({ keepMerit: true });
                }
                if (host && !host.isDestroyed) {
                    host.clearExternalCombatState();
                    host.clearPostBattleRest();
                    host.stopMovement(false);
                    host.destroy();
                }
            }
            this.deps.notify(`⚔️ 【${fbState?.battleName ?? '编年史战役'}】战失利，历史洪流仍往前推进`);
            gameLog('expedition', `[编年史] 战败收场（按史续推）：${q.generalName}【${fbState?.battleName ?? ''}】`);
            this.chronicleAfterBattle(q, survivingHost, fbState?.battleId, lastPos, heroAttached);
            return;
        }
        this.cleanupFirstBattleState(q, false);
        // 军队战败：还活着的那支（打平 300 秒未克、攻城被击退）也一并溃散，不许它继续打下一座
        if (host && !host.isDestroyed) {
            // 若已接战（fbState.engaged），SiegeManager（含 300s isDraw）/ LegionFieldBattle 已播报战败语音，此处仅对未接战兜底防重
            if (!fbState?.engaged) {
                if (fbState?.battleType === 'siege' && fbState?.role === 'attacker') {
                    const targetCity = fbState.targetCityId ? this.deps.cityManager.getCity(fbState.targetCityId) : undefined;
                    speechAnnouncer.announceSiegeFailure({
                        attackerFactionId: host.getDisplayFactionId(),
                        ju: 'balance',
                        cityName: targetCity?.name ?? q.targetCityName,
                        defenderGeneralId: fbState.enemyGeneralId ?? null,
                    });
                } else {
                    speechAnnouncer.announceFieldBattleEnd({
                        win: false,
                        followerFactionId: host.getDisplayFactionId(),
                        ju: 'balance',
                    });
                }
            }
            host.clearExternalCombatState();
            host.clearPostBattleRest();
            host.stopMovement(false);
            host.destroy();
        }
        if (q.generalId) this.declinedGenerals.add(q.generalId);
        this.deps.notify(`❌ 【${fbState?.battleName ?? '经典战役'}】战败：${q.generalName}的军团被打散，你脱离${q.factionName}，另投他处`);
        gameLog('expedition', `[玩家] 经典战战败：${q.generalName}【${fbState?.battleName ?? ''}】→ 军团战败，脱离 ${q.factionName}`);
        this.postDefeatHunt = true;
        this.deps.hero.holdAfterDefeat();
        this.finishQuest(false, { silent: true });
        this.findNextGeneralNow();
    }

    // ── 编年史导演层（2026-11-13）─────────────────────────────────────────
    /** 叙事正在念 */
    private chronicleNarrating = false;
    /** 叙事播报代数：切模式/读档/中止行程时自增，作废在途 TTS 回调 */
    private chronicleNarrativeSeq = 0;
    /** 上一场的任务、军团与战地坐标（叙事念完或同将战败重建续战用） */
    private chronicleLast: {
        q: PlayerQuest;
        hostId: string | null;
        lastPos: { lat: number; lng: number };
        wasFollowing: boolean;
    } | null = null;
    /** 编年史会面对话已在此据点弹出（等接任务／告辞）：寻将逻辑不再重复下「前往」，否则对话每拍重建、倒计时永远归零 */
    private chronicleMeetCityId: string | null = null;
    /** 编年史换人后正在班师的旧军团：id → 停步时刻 */
    private chronicleDeparting = new Map<string, number>();
    /** 原地停满此时长后渐隐解散 */
    private static readonly CHRONICLE_DEPART_FADE_DELAY_MS = 5000;

    /**
     * 换人后旧军团班师：
     *   原地停步、途中免战（不被 ZOC 拉去攻城、不野战、不扣兵、行为树不接管）；
     *   满 5 秒后原地渐隐解散。兵力并回出发据点（同势力才并）。
     *   🔴 [2026-11-26 主人定] 不再朝出发据点开拔（路向常错），改为原地 5 秒后渐隐。
     */
    private departChronicleHost(host: Army, _departToCityId?: string): void {
        host.clearPostBattleRest();
        host.isRetreatingHome = true;
        host.scriptMarchExempt = true;
        (host as Army & { __scriptPinned?: boolean }).__scriptPinned = true;
        host.stopMovement();
        host.setTargetCity(null);
        this.chronicleDeparting.set(host.id, Date.now());
        gameLog('expedition', `[编年史] ${host.name} 班师，原地停步（满 5 秒后渐隐解散）`);
    }

    private tickChronicleDeparting(): void {
        if (!this.chronicleDeparting.size) return;
        const now = Date.now();
        for (const id of [...this.chronicleDeparting.keys()]) {
            const a = this.deps.legionManager.getLegionById(id);
            if (!a || a.isDestroyed) {
                this.chronicleDeparting.delete(id);
                continue;
            }
            const startedAt = this.chronicleDeparting.get(id) ?? now;
            if (now - startedAt < PlayerQuestSystem.CHRONICLE_DEPART_FADE_DELAY_MS) continue;
            this.chronicleDeparting.delete(id);
            const homeId = a.homeCityId ?? a.getSourceCityId?.() ?? null;
            const home = homeId ? this.deps.cityManager.getCity(homeId) : undefined;
            if (home && home.factionId === a.getFactionId()) {
                this.deps.cityManager.updateCity(home.id, {
                    troops: clampCityTroops(home.type, (home.troops || 0) + a.getTroops()),
                }, { skipCaptureLog: true });
            }
            a.isRetreatingHome = false;
            a.disband();   // 原地渐隐
            gameLog('expedition', `[编年史] ${a.name} 班师解散${home ? `（出发据点【${home.name}】）` : ''}（原地渐隐）`);
        }
    }

    /**
     * 编年史出发点：城或战场点（bf_*）。
     * 🔴 [2026-11-26 UU20] bf_* 按 Battlefields 取坐标，不许回落主将本城。
     * 🔴 [2026-11-26 AA定案／DD方案①] 本函数只提供会合／出生坐标；`raiseLegion` 内
     *    `homeCityId` 与 `markSpawnTierConsumed` 一律挂主将真本城，不把 bf_* 当家。
     */
    private resolveChronicleFromCity(fromId: string | null | undefined): City | null {
        if (!fromId) return null;
        const city = this.deps.cityManager.getCity(fromId);
        if (city) return city;
        const bf = getBattlefield(fromId) ?? BATTLEFIELDS.find((b) => b.id === fromId);
        if (!bf) return null;
        return {
            id: bf.id,
            name: bf.name,
            factionId: '',
            latitude: bf.lat,
            longitude: bf.lng,
            type: 'stockade',
            troops: 0,
        };
    }

    /** 当前这一场的随行主将与他所在据点（叙事场或找不到人返回 null） */
    private chronicleLeadTarget(): { city: City; general: { generalId: string; generalName: string; portrait: string } } | null {
        const ev = currentChronicleEvent();
        if (!ev || ev.kind !== 'battle' || this.chronicleNarrating || isChronicleOpeningBlocking()) return null;
        const fromId = ev.battle?.chronicleFrom;
        const city = this.resolveChronicleFromCity(fromId) ?? this.generalHomeCity(ev.leadGeneralId);
        const rec = getGeneralRecordByGeneralId(ev.leadGeneralId);
        if (!city || !rec) return null;
        return { city, general: { generalId: ev.leadGeneralId, generalName: rec.generalName, portrait: rec.portrait ?? '' } };
    }

    /** 已先行开拔、等玩家于战场会合的编年史军团（会合前不开战） */
    private awaitingPlayerLegionId: string | null = null;
    /** 军团已到站、正在等玩家骑来：提示只弹一次 */
    private awaitingArriveNotified = false;
    /** 玩家已抵战场、正在等军团：提示只弹一次 */
    private awaitingBattlefieldNotified = false;
    /**
     * 玩家已发出编年史跟进行程（不能单凭 travelPointLabel：
     * startFirstBattle 会提前 setTravelPointLabel，会误判已上路）。
     */
    private chronicleHeadingBattlefield = false;
    /** 当前跟进模式：approach 赶往切入站 / chase 沿史载折线追尾 / meet 沿军团来路迎面 */
    private chronicleFollowMode: 'approach' | 'chase' | 'meet' | null = null;
    /** 当前跟进目标路标键（approach 阶段防同站重铺） */
    private chronicleFollowStopKey: string | null = null;
    /** 编年史 approach 寻路失败冷却（防 400ms tick 反复重算路网与刷屏） */
    private chronicleApproachFail: { key: string; lat: number; lng: number; until: number } | null = null;
    /** 直接追军团时上一次瞄准的军团位置（决定何时重算路） */
    private chronicleHostAim: { lat: number; lng: number } | null = null;

    private chronicleRouteStopKey(stop: { name?: string; lat: number; lng: number }): string {
        return stop.name && stop.name.trim()
            ? `n:${stop.name}`
            : `p:${stop.lat.toFixed(3)},${stop.lng.toFixed(3)}`;
    }

    /** 编年史攻城／野战的战场目的地（攻城＝被攻之城，野战＝战场坐标） */
    private chronicleBattlefieldSpot(fb: GeneralFirstBattle | NonNullable<PlayerQuest['firstBattle']>): FirstBattleFrontSpot | null {
        if (fb.battleType === 'field') {
            return { kind: 'point', lat: fb.targetLat, lng: fb.targetLng, label: fb.battleName };
        }
        const cityId = fb.targetCityId;
        const city = cityId ? this.deps.cityManager.getCity(cityId) : null;
        return city ? { kind: 'city', cityId: city.id, label: city.name } : null;
    }

    /** 是否已在赶往「上一站」途中 */
    private isHeadingChronicleRoute(_fb: GeneralFirstBattle | NonNullable<PlayerQuest['firstBattle']>): boolean {
        if (!this.chronicleHeadingBattlefield) return false;
        const hero = this.deps.hero;
        if (hero.isAttached() || hero.isChasingArmy()) return false;
        return hero.isTraveling();
    }

    /** 玩家是否已站在战场旁 */
    private isAtChronicleBattlefield(fb: GeneralFirstBattle | NonNullable<PlayerQuest['firstBattle']>): boolean {
        const spot = this.chronicleBattlefieldSpot(fb);
        if (!spot) return false;
        const me = this.deps.hero.getPosition();
        if (spot.kind === 'city') {
            const city = this.deps.cityManager.getCity(spot.cityId);
            return !!city && getEuclideanDistance(me, { lat: city.latitude, lng: city.longitude }) <= PLAYER_CITY_ARRIVE_DIST;
        }
        return getEuclideanDistance(me, { lat: spot.lat, lng: spot.lng }) <= PLAYER_CITY_ARRIVE_DIST;
    }

    /** 军团是否已贴战场准点（与玩家抵达同一半径，禁止在更大圈提前停等） */
    private isHostAtChronicleBattlefield(
        host: Army,
        fb: GeneralFirstBattle | NonNullable<PlayerQuest['firstBattle']>,
    ): boolean {
        const spot = this.chronicleBattlefieldSpot(fb);
        if (!spot) return false;
        const pos = host.getPosition();
        if (spot.kind === 'city') {
            const city = this.deps.cityManager.getCity(spot.cityId);
            return !!city && getEuclideanDistance(pos, { lat: city.latitude, lng: city.longitude }) <= PLAYER_CITY_ARRIVE_DIST;
        }
        return getEuclideanDistance(pos, { lat: spot.lat, lng: spot.lng }) <= PLAYER_CITY_ARRIVE_DIST;
    }

    /**
     * 🔴 [2026-11-20] 可入伍：路上贴军团，或双方都已到战场（不要求互距 ≤0.06°，避免准点两侧卡死）。
     */
    private canJoinAwaitingChronicleLegion(
        host: Army,
        fb: GeneralFirstBattle | NonNullable<PlayerQuest['firstBattle']>,
    ): boolean {
        const hero = this.deps.hero;
        if (getEuclideanDistance(hero.getPosition(), host.getPosition()) <= PLAYER_CITY_ARRIVE_DIST) return true;
        return this.isAtChronicleBattlefield(fb) && this.isHostAtChronicleBattlefield(host, fb);
    }

    /** 军团本场完整史载折线（由 marchHostToFirstBattle 首次开拔时缓存；缺失时按出发点／途经点／战场兜底拼出） */
    private getChronicleHostFullPath(
        host: Army,
        fb: GeneralFirstBattle | NonNullable<PlayerQuest['firstBattle']>,
    ): Array<{ lat: number; lng: number; sea?: boolean }> {
        const routed = host as Army & { __chronicleFullPath?: Array<{ lat: number; lng: number; sea?: boolean }> };
        if (routed.__chronicleFullPath && routed.__chronicleFullPath.length >= 2) {
            return routed.__chronicleFullPath;
        }
        const battleId = 'battleId' in fb ? fb.battleId : undefined;
        const classic = getClassicBattleById(battleId) ?? (fb as GeneralFirstBattle);
        const fromId = classic.chronicleFrom ?? this.quest?.cityId ?? null;
        const fromCity = fromId ? this.resolveChronicleFromCity(fromId) : null;
        const from = fromCity ? { lat: fromCity.latitude, lng: fromCity.longitude } : host.getPosition();
        const target = { lat: fb.targetLat, lng: fb.targetLng };
        const built = this.composeChronicleWaypointsPath(from, target, classic.routeVia ?? [], classic.routeFinalLeg);
        if (built.length >= 2) {
            routed.__chronicleFullPath = built.map((p) => ({ ...p }));
            return routed.__chronicleFullPath;
        }
        return [from, target];
    }

    /** 编年史本场的可靠路标站列表（出发点 → 史载途经点 → 战场） */
    private getChronicleRouteStops(
        fb: GeneralFirstBattle | NonNullable<PlayerQuest['firstBattle']>,
    ): Array<{ name: string; lat: number; lng: number; isBattle?: boolean }> {
        const battleId = 'battleId' in fb ? fb.battleId : undefined;
        const classic = getClassicBattleById(battleId) ?? (fb as GeneralFirstBattle);
        const stops: Array<{ name: string; lat: number; lng: number; isBattle?: boolean }> = [];
        const fromId = classic.chronicleFrom ?? this.quest?.cityId ?? null;
        const fromCity = fromId ? this.resolveChronicleFromCity(fromId) : null;
        if (fromCity) stops.push({ name: fromCity.name, lat: fromCity.latitude, lng: fromCity.longitude });
        for (const p of classic.routeVia ?? []) {
            stops.push({ name: p.name, lat: p.lat, lng: p.lng });
        }
        stops.push({
            name: ('targetName' in classic && classic.targetName) ? classic.targetName : fb.battleName,
            lat: fb.targetLat,
            lng: fb.targetLng,
            isBattle: true,
        });
        return stops;
    }

    /** 从当前位置沿军团折线正向追尾至战场（保留每段 sea 标记） */
    private buildChronicleForwardPath(
        me: { lat: number; lng: number },
        fullPath: Array<{ lat: number; lng: number; sea?: boolean }>,
        segIdx: number,
    ): Array<{ lat: number; lng: number; sea?: boolean }> {
        const tail = fullPath.slice(Math.min(segIdx + 1, fullPath.length - 1)).map((p) => ({ ...p }));
        return [{ lat: me.lat, lng: me.lng }, ...tail];
    }

    /** 从当前位置沿军团来路逆向迎面回出发点（原边 (k, k+1) 的 sea 挂在 k+1 上，逆行时转挂到目标点 k） */
    private buildChronicleReversePath(
        me: { lat: number; lng: number },
        fullPath: Array<{ lat: number; lng: number; sea?: boolean }>,
        segIdx: number,
    ): Array<{ lat: number; lng: number; sea?: boolean }> {
        const out: Array<{ lat: number; lng: number; sea?: boolean }> = [{ lat: me.lat, lng: me.lng }];
        for (let k = Math.min(segIdx, fullPath.length - 2); k >= 0; k--) {
            const pt = fullPath[k];
            const segSea = fullPath[k + 1]?.sea;
            out.push(segSea !== undefined ? { lat: pt.lat, lng: pt.lng, sea: segSea } : { lat: pt.lat, lng: pt.lng });
        }
        return out;
    }

    private isChronicleBattleStop(
        stop: { lat: number; lng: number },
        fb: GeneralFirstBattle | NonNullable<PlayerQuest['firstBattle']>,
    ): boolean {
        return getEuclideanDistance(stop, { lat: fb.targetLat, lng: fb.targetLng }) <= PLAYER_CITY_ARRIVE_DIST;
    }

    /**
     * 🔴 [2026-11-22 主人定] 沿军团史载折线追尾 + 超前迎面接应（告别据点罚站）：
     *    · 军团已抵战场 → 直接沿线或经路网赴战场会合；
     *    · 玩家已在史载折线上 → 落后于军团则沿折线正向追尾，超前于军团则沿军团来路逆向迎出去接应；
     *    · 玩家尚未踏上折线 → 直接朝军团当前位置追（主人原话第13条：直接去找武将；11-24 定：军团不等人、玩家不去前方等），踏线后沿来路追尾。
     */
    private sendPlayerAlongChronicleRoute(fb: GeneralFirstBattle | NonNullable<PlayerQuest['firstBattle']>): boolean {
        const hero = this.deps.hero;
        if (hero.isAttached() || hero.isHeld?.()) return false;
        const host = this.awaitingPlayerLegionId
            ? this.deps.legionManager.getLegionById(this.awaitingPlayerLegionId)
            : null;
        if (!host || host.isDestroyed) return false;

        const me = hero.getPosition();
        const fullPath = this.getChronicleHostFullPath(host, fb);
        const meProj = nearestPointOnPolyline(me, fullPath);
        const hostProj = nearestPointOnPolyline(host.getPosition(), fullPath);
        const battleId = 'battleId' in fb ? fb.battleId : undefined;
        const classic = getClassicBattleById(battleId) ?? (fb as GeneralFirstBattle);
        const battleStop = {
            name: ('targetName' in classic && classic.targetName) ? classic.targetName : fb.battleName,
            lat: fb.targetLat,
            lng: fb.targetLng,
        };
        const battleKey = this.chronicleRouteStopKey(battleStop);
        const heading = this.isHeadingChronicleRoute(fb);

        const segIsSea = meProj ? fullPath[Math.min(meProj.segmentIndex + 1, fullPath.length - 1)]?.sea === true : false;
        const onRouteRadius = segIsSea ? PLAYER_CITY_ARRIVE_DIST : 0.10;
        const onRoute = !!meProj && meProj.distance <= onRouteRadius;

        const dispatchAlong = (
            path: Array<{ lat: number; lng: number; sea?: boolean }>,
            mode: 'chase' | 'meet',
            label: string,
            arriveBattle: boolean,
        ): boolean => {
            let arrivedSync = false;
            const ok = hero.travelAlongPath(path, label, () => {
                arrivedSync = true;
                this.chronicleHeadingBattlefield = false;
                this.chronicleFollowMode = null;
                this.chronicleFollowStopKey = null;
                if (arriveBattle) this.onArriveChronicleBattlefield();
            });
            if (!arrivedSync) {
                this.chronicleHeadingBattlefield = ok;
                this.chronicleFollowMode = ok ? mode : null;
                this.chronicleFollowStopKey = ok ? (mode === 'chase' ? battleKey : null) : null;
            }
            return ok;
        };

        const dispatchApproach = (stop: { name: string; lat: number; lng: number; isBattle?: boolean }): boolean => {
            const key = this.chronicleRouteStopKey(stop);
            if (heading && this.chronicleFollowMode === 'approach' && this.chronicleFollowStopKey === key) return true;
            const fail = this.chronicleApproachFail;
            if (fail && fail.key === key && Date.now() < fail.until && getEuclideanDistance(me, fail) < 0.05) {
                return false;
            }
            const isBattle = stop.isBattle || this.isChronicleBattleStop(stop, fb);
            const label = `随军·${stop.name}`;
            let arrivedSync = false;
            const onStopArrive = () => {
                arrivedSync = true;
                this.chronicleHeadingBattlefield = false;
                this.chronicleFollowMode = null;
                this.chronicleFollowStopKey = null;
                if (isBattle) this.onArriveChronicleBattlefield();
            };
            const seaApproach = isBattle && !classic.routeFinalLeg?.seaApproach?.landing
                ? classic.routeFinalLeg?.seaApproach
                : undefined;
            const seaPath = seaApproach
                ? buildChronicleLeg(me, stop, { mode: 'sea', hops: [], seaApproach })
                : null;
            const ok = seaPath && seaPath.length >= 2
                ? hero.travelAlongPath(seaPath, label, onStopArrive)
                : hero.travelToPoint({ lat: stop.lat, lng: stop.lng }, label, onStopArrive);
            if (ok) {
                this.chronicleApproachFail = null;
            } else {
                this.chronicleApproachFail = { key, lat: me.lat, lng: me.lng, until: Date.now() + 10_000 };
            }
            if (!arrivedSync) {
                this.chronicleHeadingBattlefield = ok;
                this.chronicleFollowMode = ok ? 'approach' : null;
                this.chronicleFollowStopKey = ok ? key : null;
            }
            return ok;
        };

        // 1. 军团已抵战场准点 → 直接赴战场会合
        if (this.isHostAtChronicleBattlefield(host, fb)) {
            if (this.isAtChronicleBattlefield(fb)) {
                this.onArriveChronicleBattlefield();
                return true;
            }
            if (heading && (this.chronicleFollowMode === 'chase'
                || (this.chronicleFollowMode === 'approach' && this.chronicleFollowStopKey === battleKey))) {
                return true;
            }
            if (onRoute && meProj) {
                const fwd = this.buildChronicleForwardPath(me, fullPath, meProj.segmentIndex);
                if (fwd.length >= 2) return dispatchAlong(fwd, 'chase', `随军·${battleStop.name}`, true);
            }
            return dispatchApproach({ ...battleStop, isBattle: true });
        }

        // 2. 军团仍在行军途中，玩家已踏上史载折线 → 落后追尾／超前迎面（带弧长滞回防抖动）
        if (onRoute && meProj && hostProj) {
            const HYST = 0.15;
            if (heading && this.chronicleFollowMode === 'chase' && meProj.along <= hostProj.along + HYST) {
                return true;
            }
            if (heading && this.chronicleFollowMode === 'meet' && meProj.along >= hostProj.along - HYST) {
                return true;
            }
            const startPt = fullPath[0];
            const endPt = fullPath[fullPath.length - 1];
            const atStart = getEuclideanDistance(me, startPt) <= 0.02;
            const atEnd = getEuclideanDistance(me, endPt) <= 0.02;
            // 位于终点且军团尚未抵达 → 必然迎面；位于起点且军团已前出 → 必然追尾
            const shouldMeet = atEnd ? true : (atStart ? false : meProj.along > hostProj.along);
            if (shouldMeet) {
                const rev = this.buildChronicleReversePath(me, fullPath, meProj.segmentIndex);
                if (rev.length >= 2 && getEuclideanDistance(me, rev[rev.length - 1]) > 0.02) {
                    return dispatchAlong(rev, 'meet', `迎军·${battleStop.name}`, false);
                }
            }
            const fwd = this.buildChronicleForwardPath(me, fullPath, meProj.segmentIndex);
            if (fwd.length >= 2 && getEuclideanDistance(me, fwd[fwd.length - 1]) > 0.02) {
                return dispatchAlong(fwd, 'chase', `随军·${battleStop.name}`, true);
            }
        }

        // 3. 玩家尚在折线之外 → 直接朝军团本身追（主人原话 #13「直接去找武将，无论在不在城中」）
        //    🔴 [2026-11-24 主人定] 军团不等玩家（不会为一个小兵停下来）；玩家也不去军团前方等（画面静止）。
        //    目标是军团当前位置，不是哪座城：城不会动，军团早走远了（药杀水→佩鲁西姆曾奔回苏萨、巴比伦）。
        //    重新瞄准的间隔随距离放大：军团移动超过「玩家与军团距离的四分之一」（至少 0.5°）才重算一次路，
        //    离得远时几百公里才算一次，避免长途追军时频繁重算几千公里的路网造成卡顿。
        const hp = host.getPosition();
        const cellKey = 'host';
        const aim = this.chronicleHostAim;
        if (heading && this.chronicleFollowMode === 'approach' && this.chronicleFollowStopKey === cellKey && aim) {
            const reaimDeg = Math.max(0.5, getEuclideanDistance(me, hp) * 0.25);
            if (getEuclideanDistance(aim, hp) < reaimDeg) return true;
        }
        this.chronicleHostAim = { lat: hp.lat, lng: hp.lng };
        const okHost = hero.travelToPoint({ lat: hp.lat, lng: hp.lng }, `追军·${battleStop.name}`, () => {
            this.chronicleHeadingBattlefield = false;
            this.chronicleFollowMode = null;
            this.chronicleFollowStopKey = null;
        });
        if (okHost) {
            this.chronicleHeadingBattlefield = true;
            this.chronicleFollowMode = 'approach';
            this.chronicleFollowStopKey = cellKey;
            return true;
        }
        // 军团所在点寻不到路（如正在海上）：退回军团刚经过的那一站
        const stops = this.getChronicleRouteStops(fb).filter((s) => !s.isBattle);
        if (stops.length === 0) return dispatchApproach({ ...battleStop, isBattle: true });
        let target = stops[0];
        if (hostProj) {
            for (const s of stops) {
                const sp = nearestPointOnPolyline(s, fullPath);
                if (sp && sp.along <= hostProj.along) target = s;
            }
        }
        return dispatchApproach(target);
    }

    /** 路上贴军团／双方都到战场 → 入伍；成功返回 true */
    private tryJoinAwaitingChronicleLegion(): boolean {
        const q = this.quest;
        if (!q || q.kind !== 'first_battle' || !this.awaitingPlayerLegionId || !q.firstBattle) return false;
        const hero = this.deps.hero;
        if (hero.isAttached() || hero.isHeld?.()) return false;
        const host = this.deps.legionManager.getLegionById(this.awaitingPlayerLegionId);
        if (!host || host.isDestroyed || host.id !== q.legionId) return false;
        if (!this.canJoinAwaitingChronicleLegion(host, q.firstBattle)) return false;
        this.onMeetArmy(host);
        return hero.isAttached();
    }

    /** 玩家已抵编年史战场：够近则入伍；军团仍在途中则沿来路迎出去接应，不在原地干等 */
    private onArriveChronicleBattlefield(): void {
        this.chronicleHeadingBattlefield = false;
        this.chronicleFollowMode = null;
        this.chronicleFollowStopKey = null;
        if (this.tryJoinAwaitingChronicleLegion()) return;
        const q = this.quest;
        if (q?.kind === 'first_battle' && this.awaitingPlayerLegionId && q.firstBattle) {
            if (this.sendPlayerAlongChronicleRoute(q.firstBattle)) return;
            if (!this.awaitingBattlefieldNotified) {
                this.awaitingBattlefieldNotified = true;
                this.deps.notify(`⚔ 已抵【${q.targetCityName}】，等候军团会合`);
                gameLog('expedition', `[编年史] 玩家已抵战场【${q.targetCityName}】，等候军团`);
                this.emitChange();
            }
        }
    }

    /** 编年史战事：攻城／野战军团按史载开拔，守城战守方军团就位摆战阵，玩家沿折线追迎或赶赴战场会合 */
    private launchChronicleLegion(city: City, g: { generalId: string; generalName: string; portrait: string }): boolean {
        const fb = this.hasPendingFirstBattle(g.generalId);
        if (!fb) return false;
        this.awaitingArriveNotified = false;
        this.awaitingBattlefieldNotified = false;
        this.chronicleHeadingBattlefield = false;
        this.chronicleFollowMode = null;
        this.chronicleFollowStopKey = null;
        this.chronicleApproachFail = null;
        this.chronicleHostAim = null;
        this.startFirstBattle(city, g, fb, null, { detached: true });
        const q = this.quest;
        if (!q || q.kind !== 'first_battle') return false;
        if (!this.deps.hero.isAttached()) {
            this.awaitingPlayerLegionId = q.legionId;
            if (!this.isHeadingChronicleRoute(fb)) {
                this.sendPlayerAlongChronicleRoute(fb);
            }
            if (!this.awaitingArriveNotified) {
                const isSiegeDef = fb.battleType === 'siege' && fb.role === 'defender';
                this.deps.notify(
                    isSiegeDef
                        ? `⚔️ ${g.generalName}已于【${q.targetCityName}】列阵御敌；你正赶往会合`
                        : `🐎 ${g.generalName}已率军开拔；你沿途追迎跟进，路上遇军即入伍`,
                );
                gameLog(
                    'expedition',
                    isSiegeDef
                        ? `[编年史] ${g.generalName} 守城军团已于【${q.targetCityName}】就位列阵，玩家赶往会合`
                        : `[编年史] ${g.generalName} 自【${city.name}】先行开拔【${fb.battleName}】，玩家沿史载折线追迎跟进`,
                );
            }
        }
        this.emitChange();
        return true;
    }

    /**
     * 编年史随行军团沿途改旗：只改路过的空白据点（该据点此刻无在场武将）归本方；
     * 🔴 [2026-11-19 主人定「看据点不看势力」] 据点无在场武将 → 路过改旗；有属于该城当前归属势力的在场武将挂在该据点 → 不动
     *    （2026-11-17 曾按「整势力无在场武将」判，阿契美尼德有将在场时途经塔普萨库斯也不改；改为据点级）。
     *    本场对手势力据点不因「敌方」特判改旗（温泉关斯巴达路过雅典曾因此收城，已删）。
     * 本场有专门战后归属或进占安排的据点由该场结算。
     * 🔴 [2026-11-30] 沿途改旗在这一场打完之前一直算数，打完后跨到次年才回历年归属表（表里下一次易手正好归本方才保持到那年），见 ChronicleDirector.routeClaimHolds。
     */
    private claimRouteCities(q: PlayerQuest, host: Army, narrativeDestId?: string): void {
        const fbState = q.firstBattle;
        if (!fbState && !narrativeDestId) return;
        const mine = q.factionId;
        const pos = { ...host.getPosition() };
        // 🔴 [2026-11-30] 按上一拍→这一拍走过的整段判：每拍 0.4 秒，倍速行军一拍可走 0.1° 以上，只看当前点会跨过据点漏改
        const last = this.routeClaimLastPos?.hostId === host.id ? this.routeClaimLastPos.pos : pos;
        const prev = getEuclideanDistance(last, pos) > 1 ? pos : last;   // 一拍挪 1° 以上＝换场瞬移，不连线
        this.routeClaimLastPos = { hostId: host.id, pos };
        const battle = fbState ? getClassicBattleById(fbState.battleId) : null;
        const reservedCityIds = new Set([
            narrativeDestId,   // 叙事场抵达据点：念完才改旗，路过不先改
            fbState?.targetCityId,
            battle?.chronicleCity?.cityId,
            battle?.chronicleOccupyAfter?.cityId,
            ...(battle?.chronicleCitiesAfter ?? []).map((c) => c.cityId),
        ]);
        for (const c of this.deps.cityManager.getCities()) {
            if (!c.factionId || c.factionId === mine || reservedCityIds.has(c.id)) continue;
            if (minDistanceToPolyline({ lat: c.latitude, lng: c.longitude }, [prev, pos]) > ROUTE_CLAIM_RADIUS_DEG) continue;
            // 据点级：挂在该城、且属于该城当前归属势力的在场武将才算「守着」，有则不动
            //    （路过的主将本人、别的势力的将挂在这城都不算：刘邦过南郑、秦亡后的咸阳曾因此不改旗）
            if (getCityAnchoredGenerals(c.id).some((g) => g.factionId === c.factionId && isGeneralOnStage(g.generalId))) continue;
            setChronicleCityOwner(c.id, mine, { route: true });
            this.deps.cityManager.updateCity(c.id, { factionId: mine }, { skipCaptureLog: true });
            gameLog('expedition', `[编年史] ${host.name} 途经【${c.name}】→ 归 ${q.factionName}`);
        }
    }

    /** 编年史之战收场：被攻打的城、以及史载随这一战易手的其他据点，按史载结果归属（胜负、告辞都走这里） */
    private applyChronicleCitiesAfter(fb: GeneralFirstBattle, settleOccupation: boolean): void {
        const list = [
            ...(fb.chronicleCity ? [{ cityId: fb.chronicleCity.cityId, after: fb.chronicleCity.after }] : []),
            ...(fb.chronicleCitiesAfter ?? []),
            ...(settleOccupation && fb.chronicleOccupyAfter ? [fb.chronicleOccupyAfter] : []),
        ];
        for (const c of list) {
            setChronicleCityOwner(c.cityId, c.after);
            this.deps.cityManager.updateCity(c.cityId, { factionId: c.after }, { skipCaptureLog: true });
        }
    }

    /** 一场编年史之战收场（胜负都走这里）：被攻打的城按史载结果归属，再推进主线 */
    private chronicleAfterBattle(
        q: PlayerQuest,
        host: Army | null,
        battleId: string | undefined,
        fallbackPos?: { lat: number; lng: number },
        wasFollowing?: boolean,
    ): void {
        this.awaitingPlayerLegionId = null;
        this.awaitingArriveNotified = false;
        this.awaitingBattlefieldNotified = false;
        this.chronicleHeadingBattlefield = false;
        this.chronicleFollowMode = null;
        this.chronicleFollowStopKey = null;
        this.chronicleApproachFail = null;
        const fb = getClassicBattleById(battleId);
        const validHost = host && !host.isDestroyed ? host : null;
        const occupationHost = validHost && validHost.getTroops() > 0 ? validHost : null;
        if (fb) this.applyChronicleCitiesAfter(fb, !occupationHost);
        const lastPos = validHost
            ? { ...validHost.getPosition() }
            : (fallbackPos ?? { lat: q.firstBattle?.targetLat ?? 0, lng: q.firstBattle?.targetLng ?? 0 });
        this.chronicleLast = {
            q,
            hostId: validHost?.id ?? null,
            lastPos,
            wasFollowing: wasFollowing ?? this.deps.hero.isAttached(),
        };
        if (this.quest === q) this.quest = null;
        // 🔴 [2026-11-28 主人令] 战后进占：玩家随军开到史载进占据点，抵达改旗后再推进主线
        const occ = fb?.chronicleOccupyAfter;
        if (occ && occupationHost) {
            this.chronicleOccupy = {
                hostId: occupationHost.id,
                cityId: occ.cityId,
                after: occ.after,
                q,
                started: false,
                tries: 0,
                prevExempt: occupationHost.scriptMarchExempt,
                prevPinned: !!(occupationHost as Army & { __scriptPinned?: boolean }).__scriptPinned,
            };
            gameLog('expedition', `[编年史] ${occupationHost.name} 战后进占【${occ.cityId}】：随军开拔，抵达后推进主线`);
            return;
        }
        advanceChronicle();
        this.chronicleProceed();
    }

    /** 沿途改旗上一拍的军团位置（按整段判途经，见 claimRouteCities） */
    private routeClaimLastPos: { hostId: string; pos: { lat: number; lng: number } } | null = null;

    /** 换将叙事场：乱入者从上一个事件地点单骑走到本场出发据点（抵达后再起兵随军开拔，绝不跳转） */
    private chronicleNarrativeTravel: {
        ev: ChronicleMainlineEvent;
        fromCityId: string;
        fromCityName: string;
        fromPos: { lat: number; lng: number };
        tries: number;
    } | null = null;

    /** 换将叙事场赶路逐拍：乱入者走到出发据点后起兵随军并开播。返回 true＝赶路中，本拍其余逻辑不跑 */
    private tickChronicleNarrativeTravel(): boolean {
        const t = this.chronicleNarrativeTravel;
        if (!t) return false;
        if (this.deps.isScene13Active?.()) return true;
        const hero = this.deps.hero;
        if (hero.isHeld?.()) return true;
        if (hero.isAttached()) hero.detach({ keepMerit: true });
        const me = hero.getPosition();
        if (getEuclideanDistance(me, t.fromPos) <= PLAYER_CITY_ARRIVE_DIST) {
            this.chronicleNarrativeTravel = null;
            if (!this.launchChronicleNarrativeMarch(t.ev, null, null)) {
                console.error(`[编年史] 叙事【${t.ev.title}】抵达【${t.fromCityName}】后起不了兵，主线停在这一场`);
                gameLog('expedition', `[编年史] ❌ 叙事【${t.ev.title}】抵达【${t.fromCityName}】后起不了兵，主线停住`);
            }
            return true;
        }
        if (hero.isTraveling()) return true;
        if (!hero.travelToPoint(t.fromPos, t.fromCityName)) {
            if (++t.tries > 5) {
                console.error(`[编年史] 叙事【${t.ev.title}】乱入者无路可达出发据点【${t.fromCityName}】，主线停住`);
                gameLog('expedition', `[编年史] ❌ 叙事【${t.ev.title}】无路可达【${t.fromCityName}】，主线停住`);
                this.chronicleNarrativeTravel = null;
            }
        }
        return true;
    }

    /** 编年史战后进占中的军团（玩家随军；抵达改旗后推进主线） */
    private chronicleOccupy: {
        hostId: string;
        cityId: string;
        after: string;
        q: PlayerQuest;
        started: boolean;
        tries: number;
        prevExempt: boolean;
        prevPinned: boolean;
        /** 🔴 [2026-12-02] 叙事场行军：史载折线＋抵达时刻（抵达后等挂点播报念完再改旗） */
        narrative?: { path: Array<{ lat: number; lng: number; sea?: boolean }>; arrivedAtMs: number | null };
    } | null = null;

    /** 叙事场行军的挂点播报器（与经典战播报分开，免得寻将逻辑把它掐掉） */
    private readonly narrativeBriefing = new ClassicBattleBriefingRunner(() => this.deps.announceBriefing);

    /** 进占抵达（或走不到）：叙事场先等播报念完，念完（或超时）才收场；返回 true＝已收场 */
    private settleChronicleOccupy(host: Army): boolean {
        const n = this.chronicleOccupy?.narrative;
        if (n) {
            if (n.arrivedAtMs == null) {
                n.arrivedAtMs = performance.now();
                host.stopMovement(false);
                this.narrativeBriefing.onReachBattlefield();
            }
            const done = this.narrativeBriefing.currentGeneralId() === null || !this.deps.announceBriefing;
            if (!done) {
                // shortcut: 念稿回调丢失时 2 分钟兜底收场，免得主线卡死
                if (performance.now() - n.arrivedAtMs < 120_000) return false;
                gameLog('expedition', '[编年史] 叙事行军抵达后播报超时，强制收场');
                this.narrativeBriefing.forceComplete();
            }
        }
        this.finishChronicleOccupy(host);
        return true;
    }

    /** 战后进占逐拍：等战术场景收干净再开拔；抵达（≤0.2°）或无路可走即改旗收场。返回 true＝进占中，本拍其余逻辑不跑 */
    private tickChronicleOccupy(): boolean {
        const o = this.chronicleOccupy;
        if (!o) return false;
        if (this.deps.isScene13Active?.()) return true;
        const host = this.deps.legionManager.getLegionById(o.hostId);
        const city = this.deps.cityManager.getCity(o.cityId);
        if (!host || host.isDestroyed || !city) {
            this.finishChronicleOccupy(host && !host.isDestroyed ? host : null);
            return true;
        }
        const cityPos = { lat: city.latitude, lng: city.longitude };
        if (o.narrative) this.narrativeBriefing.updatePosition(host.getPosition());
        if (o.narrative?.arrivedAtMs != null || getEuclideanDistance(host.getPosition(), cityPos) <= 0.2) {
            this.settleChronicleOccupy(host);
            return true;
        }
        if (host.getIsInCombat()) this.deps.legionManager.disconnectArmyFromCombat?.(host.id);
        this.claimRouteCities(o.q, host, o.narrative ? o.cityId : undefined);
        if (o.started && host.isMarching()) return true;
        if (o.started) {
            // 已开拔却停下且未到：重铺路，最多 3 次，仍走不到则就地收场
            o.started = false;
            if (++o.tries > 3) {
                gameLog('expedition', `[编年史] 战后进占【${city.name}】多次停步未达，就地改旗收场`);
                this.settleChronicleOccupy(host);
                return true;
            }
        }
        host.clearPostBattleRest();
        host.scriptMarchExempt = true;
        (host as Army & { __scriptPinned?: boolean }).__scriptPinned = true;
        const from = host.getPosition();
        let marchPath: Array<{ lat: number; lng: number; sea?: boolean }> | null = null;
        if (o.narrative && o.narrative.path.length >= 2) {
            // 叙事场沿史载折线走：从离军团最近的折线点接着往下走（重铺路同理）
            const full = o.narrative.path;
            let k = 0;
            for (let i = 1; i < full.length; i++) {
                if (getEuclideanDistance(full[i], from) < getEuclideanDistance(full[k], from)) k = i;
            }
            marchPath = this.buildChronicleForwardPath(from, full, k);
        } else {
            const road = findPathFromPoint(from, cityPos);
            marchPath = road && road.length >= 2 ? joinStartToRoadPolyline(from, road, GameConfig.ROAD.JOIN_EPS) : null;
        }
        if (!marchPath || marchPath.length < 2) {
            gameLog('expedition', `[编年史] 战后进占【${city.name}】无路可达，就地改旗收场`);
            this.settleChronicleOccupy(host);
            return true;
        }
        host.lastPath = marchPath.map((p) => ({ lat: p.lat, lng: p.lng, sea: (p as { sea?: boolean }).sea }));
        host.setTargetCity(null);
        host.setOnArriveCallback(() => { /* 抵达由 tickChronicleOccupy 按距离判定 */ });
        host.moveAlongPath(marchPath.slice(1).map((p) => ({ lat: p.lat, lng: p.lng, sea: (p as { sea?: boolean }).sea })));
        o.started = true;
        gameLog('expedition', `[编年史] ${host.name} 战后进占：开赴【${city.name}】`);
        return true;
    }

    private finishChronicleOccupy(host: Army | null): void {
        const o = this.chronicleOccupy;
        if (!o) return;
        this.chronicleOccupy = null;
        this.narrativeBriefing.reset();
        setChronicleCityOwner(o.cityId, o.after);
        this.deps.cityManager.updateCity(o.cityId, { factionId: o.after }, { skipCaptureLog: true });
        if (host) {
            host.stopMovement(false);
            host.scriptMarchExempt = o.prevExempt;
            (host as Army & { __scriptPinned?: boolean }).__scriptPinned = o.prevPinned;
            if (this.chronicleLast?.hostId === host.id) this.chronicleLast.lastPos = { ...host.getPosition() };
        }
        gameLog('expedition', `[编年史] 战后进占【${o.cityId}】抵达 → 归 ${o.after}，推进主线`);
        advanceChronicle();
        this.chronicleProceed();
    }

    /** chronicleProceed 跳年后把本场其余处理挪到下一帧：序号防过期、标志让 tick 空过 */
    private chronicleProceedSeq = 0;
    private chronicleProceedDeferred = false;

    /** 处理当前场：先跳年（跳年那帧到此为止，下一帧再续）；叙事念完再推进；战斗按随行主将续战或辞别离营 */
    private chronicleProceed(): void {
        const seq = ++this.chronicleProceedSeq;
        this.chronicleProceedDeferred = false;
        const ev = currentChronicleEvent();
        const last = this.chronicleLast;
        const host = last?.hostId ? this.deps.legionManager.getLegionById(last.hostId) : null;
        if (!ev) {
            // 主线演完：历法自动恢复（冻结只认 isChronicleActive），回到普通历史模式玩法
            this.chronicleLast = null;
            if (this.deps.hero.isAttached() && !this.quest) this.deps.hero.detach({ keepMerit: true });
            if (host && !host.isDestroyed) {
                host.isRetreatingHome = true;
                this.deps.kickLegionAi(host.id);
            }
            this.findNextGeneralNow();
            return;
        }
        const nowYear = this.deps.getYear?.();
        if (nowYear != null && nowYear < ev.year && this.deps.jumpToYear) {
            // 🔴 [2026-12-02 主人报「战术结束切回战略有时会卡」] 跳年（改归属、换旗、城型）与下一场开拔
            //    （起兵、新军团首帧染色）原在同一帧，实测合计 200ms+。本帧只跳年，下一帧再接着处理这一场；
            //    其间 tick 整拍跳过，不让找将/赶路逻辑在空档里插进来。期间若有别处再推进主线，以后来的为准。
            this.deps.jumpToYear(ev.year);
        }
        const jumped = nowYear != null && nowYear < ev.year && (this.deps.getYear?.() ?? nowYear) >= ev.year;
        if (jumped) {   // 跳不过去（非历史模式等）就照旧同一帧往下走，免得每帧重跳
            this.chronicleProceedDeferred = true;
            const resume = () => {
                if (seq !== this.chronicleProceedSeq || !this.chronicleProceedDeferred) return;
                this.chronicleProceed();
            };
            if (typeof document !== 'undefined' && !document.hidden && typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(resume);
            } else {
                setTimeout(resume, 0);
            }
            return;
        }
        this.deps.setSeason?.(ev.season);
        this.announceChronicleChapter(ev);
        if (ev.kind === 'narrative') {
            if (!ev.chronicleOccupyAfter) {
                this.playChronicleNarrative(ev);
                return;
            }
            // 🔴 [2026-12-02] 叙事场必须行军：起不了兵就报错停住，不退回原地念稿
            if (!this.startChronicleNarrativeMarch(ev, last, host ?? null)) {
                console.error(`[编年史] 叙事【${ev.title}】起不了兵（缺抵达据点／出发据点／武将记录），主线停在这一场`);
                gameLog('expedition', `[编年史] ❌ 叙事【${ev.title}】起不了兵，主线停住`);
            }
            return;
        }
        const city = last ? (this.resolveChronicleFromCity(last.q.cityId) ?? this.generalHomeCity(last.q.generalId)) : null;
        this.chronicleLast = null;
        // 🔴 [2026-11-27 定稿 R3.1] 同将连战绝不断开：不论年差／回朝，一律 startClassicChain；restart／yearGapRestart 已废除
        if (last && last.q.generalId === ev.leadGeneralId && city && ev.battle && last.wasFollowing) {
            if (host && !host.isDestroyed && host.getTroops() > 0) {
                if (!this.deps.hero.isAttached()) {
                    this.recordJoinAndAttach(last.q.factionId, host, last.q.generalId, city);
                }
                this.startClassicChain(last.q, host, ev.battle, city);
                return;
            }
            // 上一战虽战败损军，只要下一场随行主将仍是同一人，自上一战场原地重整起兵续行
            this.startClassicChain(last.q, null, ev.battle, city, last.lastPos);
            return;
        }
        // 🔴 [2026-11-26] fromPrevField: true＝换将也从上一个战场出发；旧军团原地渐隐，新军团在上一战场坐标起兵
        if (last && ev.fromPrevField && ev.battle && last.wasFollowing) {
            const departTo = getClassicBattleById(last.q.firstBattle?.battleId)?.chronicleDepartTo;
            if (this.deps.hero.isAttached()) this.deps.hero.detach({ keepMerit: true });
            if (host && !host.isDestroyed) this.departChronicleHost(host, departTo);
            const fromId = ev.battle.chronicleFrom;
            const meetCity =
                this.resolveChronicleFromCity(fromId)
                ?? this.generalHomeCity(ev.leadGeneralId)
                ?? city;
            const rec = getGeneralRecordByGeneralId(ev.leadGeneralId);
            if (meetCity && rec) {
                gameLog('expedition', `[编年史] 下一场【${ev.title}】换将 ${ev.leadGeneralId} → 自上一战场出发`);
                this.startFirstBattle(
                    meetCity,
                    { generalId: ev.leadGeneralId, generalName: rec.generalName, portrait: rec.portrait ?? '' },
                    ev.battle,
                    null,
                    { metAtFront: false, chained: true, spawnPos: last.lastPos },
                );
                return;
            }
            gameLog('expedition', `[编年史] 下一场【${ev.title}】fromPrevField 缺会合城／武将 → 回落找将`);
            this.findNextGeneralNow();
            return;
        }
        // 换人：辞别离营，旧军团班师（原地 5 秒后渐隐解散），去找下一位随行主将
        const departTo = getClassicBattleById(last?.q.firstBattle?.battleId)?.chronicleDepartTo;
        if (this.deps.hero.isAttached()) this.deps.hero.detach({ keepMerit: true });
        if (host && !host.isDestroyed) this.departChronicleHost(host, departTo);
        gameLog('expedition', `[编年史] 下一场【${ev.title}】随行主将 ${ev.leadGeneralId} → 前往会合`);
        this.findNextGeneralNow();
    }

    /** 上次提示过的章（同一章不重复提示，读档后首次进入会再提示一次） */
    private chronicleAnnouncedChapter = 0;

    /** 进入新的一章（或一幕）时用提示条报出章幕标题：主线九幕结构 */
    private announceChronicleChapter(ev: ChronicleMainlineEvent): void {
        const c = ev.chapter;
        if (!c || !c.first || this.chronicleAnnouncedChapter === c.no) return;
        this.chronicleAnnouncedChapter = c.no;
        if (c.actFirst) this.deps.notify(`第${toChineseNumeral(c.act)}幕　${c.actTitle}`);
        this.deps.notify(`第${toChineseNumeral(c.no)}章　${c.title}`);
        gameLog('expedition', `[编年史] 第${c.act}幕第${c.no}章【${c.title}】开篇：${ev.title}`);
    }

    /**
     * 🔴 [2026-12-02 主人「所有叙事事件必须有行军」] 叙事场：随行军团自上一战场沿史载路线（routeVia）开到抵达据点，
     * 按战略锚点逐屏念（开拔念第 1 屏、过挂点念下一屏），抵达念完改旗（chronicleOccupyAfter）再推进主线；不开战、不进战术。
     * 借战后进占（chronicleOccupy）同一套行军与收场。
     * 🔴 [2026-12-02] 换将（或同将军团已没了）：旧军团班师，在本场 chronicleFrom 起本场主将的军团、玩家随军再开拔。
     * 返回 false＝起不了兵（缺抵达据点／出发据点／武将记录），调用方报错停住。
     */
    private startChronicleNarrativeMarch(
        ev: ChronicleMainlineEvent,
        last: PlayerQuestSystem['chronicleLast'],
        lastHost: Army | null,
    ): boolean {
        const occ = ev.chronicleOccupyAfter;
        const city = occ ? this.deps.cityManager.getCity(occ.cityId) : null;
        if (!occ || !city) return false;
        const sameHost = !!last && !!lastHost && !lastHost.isDestroyed && lastHost.getTroops() > 0
            && last.q.generalId === ev.leadGeneralId;
        if (sameHost) {
            return this.launchChronicleNarrativeMarch(ev, last, lastHost);
        }
        // 🔴 [2026-12-03 主人令「乱入者应该从上一个事件走到宛城，不能跳转」]
        //    换将叙事场：先离队＋旧军团班师，乱入者从上一事件位置单骑走到本场出发据点（chronicleFrom）；
        //    抵达出发据点后再起兵随军开拔并开播叙事，绝不瞬移跳转。
        const from = this.resolveChronicleFromCity(ev.chronicleFrom) ?? this.generalHomeCity(ev.leadGeneralId);
        const rec = getGeneralRecordByGeneralId(ev.leadGeneralId);
        if (!from || !rec) return false;
        if (this.deps.hero.isAttached()) this.deps.hero.detach({ keepMerit: true });
        if (lastHost && !lastHost.isDestroyed) this.departChronicleHost(lastHost);
        this.chronicleLast = null;
        const fromPos = { lat: from.latitude, lng: from.longitude };
        if (getEuclideanDistance(this.deps.hero.getPosition(), fromPos) <= PLAYER_CITY_ARRIVE_DIST) {
            return this.launchChronicleNarrativeMarch(ev, null, null);
        }
        this.chronicleNarrativeTravel = {
            ev,
            fromCityId: from.id,
            fromCityName: from.name,
            fromPos,
            tries: 0,
        };
        gameLog('expedition', `[编年史] 叙事【${ev.title}】换将 ${rec.generalName}：乱入者自当前位置前往【${from.name}】会合后再开拔`);
        return true;
    }

    /** 实际起兵／续行叙事场：沿史载路线开赴抵达据点并按锚点播报 */
    private launchChronicleNarrativeMarch(
        ev: ChronicleMainlineEvent,
        last: PlayerQuestSystem['chronicleLast'],
        lastHost: Army | null,
    ): boolean {
        const occ = ev.chronicleOccupyAfter;
        const city = occ ? this.deps.cityManager.getCity(occ.cityId) : null;
        if (!occ || !city) return false;
        const sameHost = !!last && !!lastHost && !lastHost.isDestroyed && lastHost.getTroops() > 0
            && last.q.generalId === ev.leadGeneralId;
        let q: PlayerQuest;
        let host: Army;
        if (sameHost) {
            q = last!.q;
            host = lastHost!;
            if (!this.deps.hero.isAttached()) {
                const meet = this.resolveChronicleFromCity(q.cityId) ?? this.generalHomeCity(q.generalId);
                if (meet) this.recordJoinAndAttach(q.factionId, host, q.generalId, meet);
            }
        } else {
            const raised = this.raiseChronicleNarrativeHost(ev, city, lastHost);
            if (!raised) return false;
            ({ q, host } = raised);
        }
        const target = { lat: city.latitude, lng: city.longitude };
        const path = this.composeChronicleWaypointsPath({ ...host.getPosition() }, target, ev.routeVia ?? [], ev.routeFinalLeg);
        const openingLine = consumeChronicleOpeningPrologue();
        const anchors = ev.strategicAnchors?.length === ev.strategic.length ? ev.strategicAnchors : undefined;
        this.narrativeBriefing.startAnchored(`chron:${ev.id}`, [
            ...(openingLine ? [{ text: openingLine }] : []),
            ...ev.strategic.map((text, i) => ({ text, anchor: anchors?.[i] })),
            ...ev.tactical.map((text) => ({ text })),
        ], target);
        if (path.length >= 2) this.narrativeBriefing.setRoutePolyline(path);
        this.chronicleOccupy = {
            hostId: host.id,
            cityId: occ.cityId,
            after: occ.after,
            q,
            started: false,
            tries: 0,
            prevExempt: host.scriptMarchExempt,
            prevPinned: !!(host as Army & { __scriptPinned?: boolean }).__scriptPinned,
            narrative: { path, arrivedAtMs: null },
        };
        gameLog('expedition', `[编年史] 叙事【${ev.title}】${host.name} 开拔，沿 ${ev.routeVia?.length ?? 0} 站开赴【${city.name}】`);
        return true;
    }

    /**
     * 换将叙事场：旧军团班师，在 chronicleFrom 起本场主将军团（同战斗场换将的起兵口径），玩家随军；
     * chronicleLast 改指新军团，下一场同将即自抵达据点续行。
     */
    private raiseChronicleNarrativeHost(
        ev: ChronicleMainlineEvent,
        dest: City,
        oldHost: Army | null,
    ): { q: PlayerQuest; host: Army } | null {
        const from = this.resolveChronicleFromCity(ev.chronicleFrom) ?? this.generalHomeCity(ev.leadGeneralId);
        const rec = getGeneralRecordByGeneralId(ev.leadGeneralId);
        if (!from || !rec) return null;
        const g = { generalId: ev.leadGeneralId, generalName: rec.generalName, portrait: rec.portrait ?? '' };
        const factionId =
            resolveChronicleLeadFactionId({ leadFactionId: ev.leadFactionId, generalId: g.generalId }, g.generalId)
            || from.factionId;
        if (this.deps.hero.isAttached()) this.deps.hero.detach({ keepMerit: true });
        if (oldHost && !oldHost.isDestroyed) this.departChronicleHost(oldHost);
        this.recallEnemyGeneralFieldArmy(g.generalId, true);   // 他若已带兵在外先撤掉，免得地图上两个同一人
        // 叙事场无史载兵力：按编年史兵力封顶 3 万起兵（下一场开战时按该场兵力重置）
        const troops = 30000;
        const wasOwnCity = from.factionId === factionId;
        const prevTroops = from.troops;
        from.troops = Math.max(from.troops || 0, Math.ceil(troops / 0.9) + 1000);
        const host = this.raiseLegion(from, factionId, g, from.id, true);
        if (!wasOwnCity) {
            from.troops = prevTroops;
            this.deps.cityManager.updateCityLabel?.(from.id);
        }
        if (!host) return null;
        host.setTroops(troops);
        applyLegionCultureComposition(host, host.cultureRegion ?? undefined);
        host.chronicleKeep = true;
        // 乱入者已走到 chronicleFrom（出发据点），原地入伍随军开拔
        this.recordJoinAndAttach(factionId, host, g.generalId, from);
        const q: PlayerQuest = {
            kind: 'first_battle',
            cityId: from.id,
            cityName: from.name,
            factionId,
            factionName: this.deps.cityManager.getFactionName(factionId),
            generalId: g.generalId,
            generalName: g.generalName,
            legionId: host.id,
            targetCityId: dest.id,
            targetCityName: dest.name,
        };
        this.chronicleLast = { q, hostId: host.id, lastPos: { ...host.getPosition() }, wasFollowing: true };
        gameLog('expedition', `[编年史] 叙事【${ev.title}】换将 ${g.generalName}：于【${from.name}】会合起兵随军`);
        return { q, host };
    }

    /** 叙事场：两段播报依次念完（语音＋现有字幕条），再推进到下一场 */
    private playChronicleNarrative(ev: ChronicleMainlineEvent): void {
        if (this.chronicleNarrating) return;
        this.chronicleNarrating = true;
        const seq = ++this.chronicleNarrativeSeq;
        const openingLine = consumeChronicleOpeningPrologue();
        const lines = [...(openingLine ? [openingLine] : []), ...ev.strategic, ...ev.tactical].map((s) => s.trim()).filter(Boolean);
        const speak = this.deps.announceBriefing;
        gameLog('expedition', `[编年史] 叙事【${ev.title}】${lines.length} 段`);
        const next = (i: number): void => {
            if (seq !== this.chronicleNarrativeSeq || !isChronicleActive()) {
                this.chronicleNarrating = false;
                return;
            }
            if (i >= lines.length || !speak) {
                this.chronicleNarrating = false;
                advanceChronicle();
                this.chronicleProceed();
                return;
            }
            speak(lines[i], (skipped) => next(skipped ? lines.length : i + 1));
        };
        next(0);
    }

    /**
     * 寻找下一个待触发的历史战场：
     * 1. 战场未打过（`!isBattlefieldFought(bf.id)`）
     * 2. 按发生年份由先到后排序（-334 -> -333 -> -332 -> -331…）
     *
     * 🔴 [2026-09-19 主人定] **删掉「发生年份已到（`bf.scriptYear <= currentYear`）」这条过滤**。
     *    主人原话：「现在游戏是乱斗，所有先不要时间这个限定条件了，但是再写事件的时候，
     *    还要写上时间，万一以后还要用，就不要再写了。」
     *    于是「剧本模式」这条自动引导不再看游戏年份，剩下的判据只有「打没打过」；
     *    `scriptYear` 字段与编辑器里的年代**照旧保留**（主人：万一以后还要用）。
     */
    public findNextAvailableBattlefield(): { bf: BattlefieldData; title: string } | null {
        const bfApi = this.deps.battlefields;
        if (!bfApi) return null;

        // 🔴 [2026-10-02 主人报障「乌克西亚→波斯门这一路之后的行军和播报都不对了」] 同一年里不能只靠年份排：
        //    EVENT_SITES 是「战场表在前、攻城据点在后」，同为公元前329年的锡尔河（战场）就排到了居鲁士城（攻城）前面，
        //    波斯门打完军团直奔锡尔河、居鲁士城那 15 路行军与播报全被跳过。同年内按剧本表（HISTORICAL_EVENT_SCRIPT）的先后。
        const orderCache = new Map<string, number>();
        const order = (id: string): number => {
            const hit = orderCache.get(id);
            if (hit !== undefined) return hit;
            const idx = HISTORICAL_EVENT_SCRIPT.findIndex((ev) => resolveEventBattlefieldId(ev, (cid) => {
                const c = this.deps.cityManager.getCity(cid);
                return c ? { lat: c.latitude, lng: c.longitude } : undefined;
            }) === id);
            const v = idx < 0 ? Number.MAX_SAFE_INTEGER : idx;
            orderCache.set(id, v);
            return v;
        };
        const available = EVENT_SITES
            .filter((bf) => !isBattlefieldFought(bf.id))
            .sort((a, b) => (a.scriptYear - b.scriptYear) || (order(a.id) - order(b.id)));

        if (!available.length) return null;
        const nextBf = available[0];
        const title = this.getBattlefieldBattleTitle(nextBf.id, nextBf.name);
        return { bf: nextBf, title };
    }

    /**
     * 战场 id → 它对应的事件记录（`describeGeneralEvent` 的入参形态）。
     * 判据与 `ScriptCityVisibility.compute` / `HistoricalEventManager.findBattleForBattlefield`
     * 同源：`resolveEventBattlefieldId(ev, 城坐标)`。
     */
    private eventOfBattlefield(bfId: string): { event: HistoricalEvent; battlefieldId: string } | null {
        for (const ev of HISTORICAL_EVENT_SCRIPT) {
            if (resolveEventBattlefieldId(ev, (id) => {
                const c = this.deps.cityManager.getCity(id);
                return c ? { lat: c.latitude, lng: c.longitude } : undefined;
            }) === bfId) {
                return { event: ev, battlefieldId: bfId };
            }
        }
        return null;
    }

    /**
     * 🔴 [2026-09-23 主人三问「为什么第一个事件和第二个事件之间不能衔接呢？为什么玩家要脱离军团？
     *    为什么不能从第一战场继续行军？历史上不是这样的吗？」]
     *
     * **剧本期连续行军**：玩家还在军中时，不脱队、不回城、不重新起兵 —— 直接把手上这支军团
     * 从**当前所在的战场**开赴下一个战场（沿主人设的行军路标走）。史上亚历山大东征自始至终
     * 是同一支马其顿军团，衔接处不该出现「解散 → 回城 → 再起兵」。
     *
     * 复用 `joinGeneralEvent` 整条赶路链：它本来就接受一支现成军团（`army` 入参非空就不起兵），
     * 所以这里只负责备齐「下一场是哪个战场、归属武将是谁、从哪座城算起」。
     * 兵力由它按这一场的史料值重置（AGENTS：每场按 `attackerTroops/defenderTroops` 开战，不继承上战损）。
     */
    private continueScriptCampaign(bfId: string, owner: string, title: string): boolean {
        const hostId = this.deps.hero.getHostLegionId();
        const army = hostId ? this.deps.legionManager.getLegionById(hostId) : null;
        if (!army || army.isDestroyed || army.getTroops() <= 0) return false;
        const rec = getGeneralRecordByGeneralId(owner);
        if (!rec) return false;
        const hit = this.eventOfBattlefield(bfId);
        if (!hit) return false;
        const ev = this.describeGeneralEvent(hit);
        if (!ev) return false;
        // 城只用于任务条与奖励口径；连续行军时人在军中，取他的本城，没有就取脚下最近的城
        const cityId = this.generalCityId(owner)
            ?? roadRegistry.getNearestCityId(army.getPosition().lat, army.getPosition().lng);
        const city = cityId ? this.deps.cityManager.getCity(cityId) : null;
        if (!city) return false;
        this.joinGeneralEvent(city, {
            generalId: owner,
            generalName: rec.generalName,
            portrait: rec.portrait ?? '',
        }, ev, army, true);
        gameLog('expedition', `[玩家] 连续行军：${rec.generalName} 率 ${army.name} 自战场续赴【${title}】（同一支军团，不重新起兵）`);
        return true;
    }

    /**
     * 检查并自动引导玩家前往下一个历史战场：
     * 🔴 [2026-09-16 主人定]
     * 「如果玩家没有加入势力，就优先参加去战场，触发战争事件。游戏开始是-334年，就去格拉尼库斯河战役。
     *   战场名称要写为XXX战役。打完后如果时间没到-333年就先去找武将加入势力乱斗，如果时间到了-333年就接着去下一个战场。
     *   同理-332年也是如此。如果玩家加入了势力后，就不在触发战场事件，是跟着武将走，直至玩家离开势力，
     *   先看时间触发战场时间，然后再去找武将乱斗。」
     */
    private checkAndTriggerNextBattlefield(): boolean {
        const next = this.findNextAvailableBattlefield();
        if (!next) return this.startTerminalLeg();   // 没有下一场战场了：接终局一路（若有）

        const { bf, title } = next;
        const bfApi = this.deps.battlefields;
        if (!bfApi) return false;

        // 🔴 [2026-09-19 主人令「也改成『先找该战场的武将对话、随他一起去』」]
        //    剧本模式原来是把玩家**一个人**赶到战场坐标、到场才选边；
        //    现在先去找**这一仗归属的那位武将**（战场事件的 `generalId`）：
        //    走到他身边（在城里就进城、带兵在外就追出去）→ 触发对话 → 随他一起赶赴战场。
        const owner = this.eventOwnerOfBattlefield(bf.id);
        // 🔴 [2026-09-23 主人三问「为什么第一个事件和第二个事件之间不能衔接？为什么玩家要脱离军团？
        //    为什么不能从第一战场继续行军？」] **剧本期连续行军**：玩家本就随在归属武将的军中，
        //    直接把这支军团从当前战场开赴下一个战场 —— 不脱队、不回城、不重新起兵。
        //    （乱斗模式不走这条：那边玩家不在军中，照旧"先去找他"或单骑赴战场。）
        if (owner && this.deps.hero.isAttached() && isScriptPeriod()) {
            return this.continueScriptCampaign(bf.id, owner, title);
        }
        if (owner && !this.deps.hero.isAttached()) {
            // 🔴 [2026-10-21 主人令「告辞之后应该换下一个人物接任务」]
            //    刚告辞过这一位 → 剧本链这次不找他（也让出位置给 tick 回落「换下一位武将」），
            //    否则下一拍 travelToCity 会原路把他送回来，玩家就永远卡在「见他 → 告辞 → 又见他」里。
            if (owner && this.declinedGenerals.has(owner)) return false;
            // 上次寻路失败还在冷却：不打断当前行程，先让玩家去找别的武将乱斗
            const now2 = Date.now();
            if (now2 < (this.bfRetryAfter.get(bf.id) ?? 0)) return false;
            const name = getGeneralRecordByGeneralId(owner)?.generalName ?? '将军';
            if (this.headingToEventGeneralId !== owner) {
                const cityId = this.generalCityId(owner);
                const army = this.armyOfGeneral(owner);
                this.deps.hero.cancelTravel();
                this.chaseCityId = army ? (cityId ?? null) : null;
                const ok = army
                    ? this.deps.hero.travelToArmy(army.id, name)
                    : cityId
                        ? this.deps.hero.travelToCity(cityId)
                        : false;
                if (ok) {
                    this.headingToEventGeneralId = owner;
                    this.bfRetryAfter.delete(bf.id);
                    return true;
                }
                // 这位武将既不在城、也无在外军团（孤立无援）→ 冷却后回落「单骑赴战场」老路
                this.bfRetryAfter.set(bf.id, now2 + BF_RETRY_COOLDOWN_MS);
                return false;
            }
            return true;   // 正在赶去找他的路上，别重铺
        }

        // 已经在前往该战场的路上，继续行军
        if (this.deps.hero.getTravelPointLabel() === title) {
            return true;
        }

        // 上次寻路失败还在冷却里：不打断当前行程，先让玩家去找武将乱斗
        const now = Date.now();
        if (now < (this.bfRetryAfter.get(bf.id) ?? 0)) return false;

        const pos = bfApi.locate(bf.id) ?? { lat: bf.lat, lng: bf.lng };
        this.chaseCityId = null;
        this.deps.hero.cancelChase();
        this.deps.hero.cancelTravel();

        const ok = this.deps.hero.travelToPoint(pos, title, () => {
            this.onBattlefieldClicked(bf.id, title);
        });

        if (ok) {
            this.bfRetryAfter.delete(bf.id);
            this.startJourneyBriefing(bf);
            return true;
        }
        // 寻路失败（无路可达/正在军中）→ 冷却 60 秒再试，期间走找武将那条路
        this.bfRetryAfter.set(bf.id, now + BF_RETRY_COOLDOWN_MS);
        return false;
    }

    /**
     * 🔴 [2026-09-16 主人定] 赶路背景播报：玩家**在奔赴战场的路上**逐段播这场仗的背景。
     * 空行分段，按各段字数保留阅读时间；**念完为止**（2026-09-25 主人改：抵达不再掐断）。
     * 同一个战场只播一次（`briefedBattlefields`），中途改道或再次触发都不重播。
     *
     * 🔴 [2026-09-19] 多一个 `titleOverride`：**武将触发**那条链上玩家是**随军**赶路。
     *   （2026-09-25 起 `stillHeading` 这道闸已按主人令取消，override 只用于取名与去重键。）
     */

    /**
     * 赶路播报：**军团在路上的时候才念**（起步开念；抵达、改道、入伍一律停）。
     *
     * 🔴 [2026-09-25 主人「不是战斗结束后播报，是军团开始移动的时候播报」]
     *    原来这里只认「战场记录」的播报（`bf.briefing`）—— 于是**攻城战那一场没有播报**：
     *    按 §二之二 攻城战没有战场记录，它的旁白写在**事件**上（`ev.briefing`），
     *    而 `startJourneyBriefing(null, ...)` 第一句 `if (!bf) return;` 直接返回 ✗。
     *    现在多接一个 `textOverride`：没有战场记录时用事件的播报，标题用事件标题。
     *
     * 🔴 [2026-09-25 主人重申「**军团移动的时候才播报**，请记住，以前都是这样设定的，怎么现在又改了？」]
     *    **闸门回来了**（`stillHeading`）：只在「HUD 动向栏还挂着这一场」时往下念，
     *    军团一到地方／一改道／一入伍，**当句念完就停**（不再「念完为止」）。
     *    推论：文案要写得**念得完**（篇幅按行军时长量 —— 见 §一.2「播报篇幅」）。
     * 🔴 [2026-09-30 主人定「如果是战场不用等播报完，请直接开战，开战过程中可以播报」]
     *    本函数不再收「本场终点」参数（原第 5 个 `endPos`）—— 到了战场/城下不停、
     *    直接开战，这一段的播报在**开打之后照念完**（`journeyAlive` / `hostIsMoving` 认 `hostInBattle`）。
     */
    private startJourneyBriefing(
        bf: BattlefieldData | null, titleOverride?: string, textOverride?: string,
        segmentStarts?: Array<{ lat: number; lng: number; name: string }>,
        forcedText?: string,
    ): void {
        const text = (forcedText ?? bf?.briefing ?? textOverride ?? '').trim();
        if (!text) return;
        const key = bf?.id ?? `event:${titleOverride ?? ''}`;
        if (this.briefedBattlefields.has(key)) return;
        // 🔴 [2026-10-01 主人报障「第二路没有播报：完全没有声音，字幕也没有」]
        //    「已播过」改在**真正开口那一刻**才记（见 pushNext）：原来一调用就记，
        //    若这次还没开口就被清掉（军团未迈步时行程重置／读档重玩），这一场就永远被跳过。

        const paragraphs = journeyBriefingParagraphs(text);
        if (!paragraphs.length) return;

        // 🔴 [2026-09-16 定、2026-09-25 主人重申] **军团还在赶这一趟路**才继续念：
        //    HUD 动向栏（`hero.getTravelPointLabel()`）还挂着这一场的标题 → 在路上；
        //    改道／抵达／入伍 → 标题变了或清空 → 立刻停。
        //    `titleOverride` 那条链（武将触发、剧本段播报）玩家是随军赶路，故不再看 `isAttached`。
        const title = titleOverride ?? this.getBattlefieldBattleTitle(bf?.id ?? '', bf?.name ?? '');

        this.clearJourneyBriefing();
        let i = 0;
        // 🔴 [2026-09-25 主人「一段一条播报」] 逐段口径的闸：**段落数 = 段起点数 + 1** 才逐段念
        //    （段落 = 逐段的旁白）；对不上就回落旧口径（起步一口气念完），免得没逐段写的场断播。
        this.briefingBounds = paragraphs.length === (segmentStarts?.length ?? -1) + 1 ? (segmentStarts as typeof this.briefingBounds) : [];
        this.briefingBoundCursor = 0;
        this.briefingBusy = false;
        this.briefingPending = null;
        this.briefingSpokenIdx = -1;        // 🔴 [2026-10-02 主人报障「抵达索非亚后等着第 4 路念完才走」] 「正在念第几段」——起步与作废都清掉
        // 🔴 [2026-09-25 主人重申「军团移动的时候才播报」] 这道闸**一直都在**（2026-09-16 定的）：
        //    途中只要军团不再赶这一趟（抵达／改道／入伍／关掉自动），没念完的直接掐掉。
        //    ⚠️ 2026-09-25 早些时候曾被误改成「念完为止」——主人当场纠正，已改回。
        // 🔴 [2026-09-26 血训 · 真机第 2 场只念了一段就全没了]
        //    「军团移动的时候才播报」这道闸**只许挂起，不许掐死**：
        //    第 2 场的第一段（挂【塞乌托波利】）触发时，军团刚在上一场战场打完、还没迈步，
        //    `hostIsMoving()` 答「没走」→ 旧代码当场 `clearJourneyBriefing()` 把**整条链**清掉 →
        //    后面六段挂点全部作废（真机日志只有一条「走到第 2 段的起点」，之后一片安静）。
        //    现在分成两问：
        //      · `journeyAlive()`＝行程还挂着（HUD 动向栏标题没变、没入伍）→ **假就中止**（抵达/改道/入伍）；
        //      · `hostIsMoving()`＝军团在不在走 → **假就挂起**（记住「下一句从哪继续」），走起来接着念。
        const journeyAlive = (): boolean => this.deps.hero.getTravelPointLabel() === title
            && (titleOverride ? true : !this.deps.hero.isAttached())
            // 🔴 [2026-09-30 主人定「开战过程中可以播报」] 军团已经打到仗上了 → 这一趟不算结束：
            //    开战那一刻 HUD 动向栏就不再挂着这一场了，若只认标题，最后一段会被**当场掐掉**。
            || this.hostInBattle();
        const suspendUntilMoving = (resume: () => void) => { this.briefingResume = resume; };
        const pushNext = () => {
            if (this.briefingCancelled) return;
            if (i >= paragraphs.length || !journeyAlive()) {
                this.flushBriefingTrace(key, i >= paragraphs.length ? 'done' : 'aborted');
                this.clearJourneyBriefing();
                return;
            }
            // 军团还没走（或正被我们按着等念完）→ 挂起，等 `updateSegmentBriefing` 每帧那一问
            if (!this.hostIsMoving() && !this.briefingHold) { suspendUntilMoving(pushNext); return; }
            this.briefingResume = null;
            this.briefedBattlefields.add(key);   // 真正开口才算「已播过」
            const line = paragraphs[i];
            i++;
            this.briefingBusy = true;
            // 🔴 [2026-10-02 主人报障「抵达索非亚后等着第 4 路念完才走」] 记下**正在念的是第几段**：
            //    到点驻足时用它判「正在念的是不是已经是新这一段」——是就不停（见 updateSegmentBriefing）。
            this.briefingSpokenIdx = i - 1;
            // 🔴 念完再推下一段：语音时长由 TTS 说了算，定时器猜出来的必然对不上口型
            const speak = this.deps.announceBriefing;
            if (speak) {
                // 🔴 [2026-09-25 主人报障「字幕的显示和播报对不上」] **一段之内一句一次 speak()**：
                //    字幕文本就是这一句（同一个变量），随开口亮、随念完换 ——
                //    不再把整段丢给字幕条去「按字数比例自己走定时器」（那是第二条时钟，段越长错得越远）。
                // 🔴 [2026-09-27 主人「不是说好一路一句吗。为什么字幕是分句显示？」]
                //    **一路一句 ＝ 一条路一屏**：这一条路的整句**一次 speak()**，字幕就写这条路的全文，
                //    不再按句末标点／逗号切成几屏 —— 那样观众看到的是「分句」，与「一路一句」对不上。
                //    句子内部怎么断句是文案自己的事（逗号顿号都留在同一屏里）。
                const sentences = [line];
                let si = 0;
                // 🔴 [2026-09-16] 段间停留到底花在哪，靠实测不靠猜：
                //    记「请求 → 真正开口 → 念完」三个时刻，整段播完落盘一次。
                //    开口前那段就是玩家听到的「停留」（云健探测 + 合成往返）。
                const tReq = Date.now();
                let tSpeak = 0;
                this.briefingTrace.push({ seg: i, chars: line.length, reqAt: tReq - this.briefingT0 });
                const speakNextSentence = () => {
                    if (this.briefingCancelled) return;
                    // 行程没了（抵达/改道/入伍）→ 才算中止，掐掉剩下的
                    if (!journeyAlive()) {
                        this.briefingBusy = false;
                        this.briefingPending = null;
                        this.flushBriefingTrace(key, 'aborted');
                        this.clearJourneyBriefing();
                        return;
                    }
                    // 军团停着（玩家勒马／刚开完打还没迈步）→ **挂起**，等走起来接着念（不掐）
                    if (!this.hostIsMoving() && !this.briefingHold) { suspendUntilMoving(speakNextSentence); return; }
                    if (si < sentences.length) {
                        const sentence = sentences[si];
                        si++;
                        speak(sentence, (skipped) => {
                            if (!skipped) { speakNextSentence(); return; }
                            if (this.briefingCancelled || !journeyAlive()) return;
                            this.flushBriefingTrace(key, 'aborted');
                            this.clearJourneyBriefing();
                        }, si === 1 ? () => { tSpeak = Date.now(); } : undefined,
                            this.soloJourney ? MAINLINE_MIN_LINE_MS : undefined);
                        return;
                    }
                    // 这一段念完 → 定格这一段的口型数据，再走段级推进
                    const rec = this.briefingTrace[this.briefingTrace.length - 1];
                    if (rec && rec.seg === i) {
                        rec.waitMs = tSpeak ? tSpeak - tReq : null;   // 停留：请求到开口
                        rec.readMs = tSpeak ? Date.now() - tSpeak : null;  // 朗读时长
                        rec.totalMs = Date.now() - tReq;
                    }
                    const next = this.briefingPending;
                    this.briefingPending = null;
                    this.briefingBusy = false;
                    // 🔴 [2026-09-25 主人「一段一条播报」] 念完这条就**静音**，等军团走到下一段起点再念下一条；
                    //    只有已排队的那条（段边界已经到了）才立刻接上 —— 正在念的话绝不掐断。
                    if (next !== null) {
                        // 🔴 正驻足等上一句时，排队的这一段**先压着**：松了闸（军团重新走起来）再念
                        if (this.briefingHold) { this.pendingAfterHold = next; }
                        else { i = next; pushNext(); }
                        return;
                    }
                    if (this.briefingBounds.length) {
                        this.flushBriefingTrace(key, 'done');
                        return;
                    }
                    pushNext();
                };
                speakNextSentence();
            } else {
                // 没接播报（无声环境）→ 回落到按字数留阅读时间的字幕（同样只在赶路时念）
                const duration = journeyBriefingDuration(line);
                this.deps.notify(line, duration, true);
                this.briefingTimer = window.setTimeout(() => {
                    const next = this.briefingPending;
                    this.briefingPending = null;
                    this.briefingBusy = false;
                    if (!journeyAlive()) { this.flushBriefingTrace(key, 'aborted'); this.clearJourneyBriefing(); return; }
                    if (next !== null) { i = next; pushNext(); return; }
                    if (this.briefingBounds.length) {
                        this.flushBriefingTrace(key, 'done');
                        return;
                    }
                    pushNext();
                }, duration);
            }
        };
        // 一段一条播报：把「念第 idx 条」暴露给行军侧（军团走到段起点时由 updateSegmentBriefing 调）
        this.briefingAdvance = (idx: number) => {
            if (this.briefingCancelled || idx >= paragraphs.length) return;
            i = idx;
            pushNext();
        };
        this.briefingCancelled = false;
        this.briefingTrace = [];
        this.briefingT0 = Date.now();
        // 🔴 [2026-09-25 主人「移动后再播报」] **军团动起来才开口**：
        //    这里先按当前位置**采一个基准**，然后把「开口」这一步压着 ——
        //    `updateSegmentBriefing` 每帧问一次 `hostIsMoving()`，军团一迈步就开口。
        //    （拿不到军团时不压着，直接念，免得把播报闷死。）
        {
            const host = this.journeyMover();
            const p = host && !host.isDestroyed ? host.getPosition() : null;
            this.hostMoveSample = p ? { lat: p.lat, lng: p.lng, t: performance.now() } : null;
            this.hostMovingCache = { ok: false, t: 0 };   // 强制下一次重判：有基准 → 能判出「还没动」
            this.pendingBriefingStart = null;
            const begin = () => { this.pendingBriefingStart = null; pushNext(); };
            if (!p || this.hostIsMoving()) begin();
            else this.pendingBriefingStart = begin;
        }
    }

    /**
     * 🔴 [2026-09-25 主人「一段一条播报」] 军团走到**一段的起点**（＝上一段的终点据点）→ 念这一段的旁白。
     *    判据只有一条：离这个段起点 ≤ 15 公里（段起点本来是行军路标，路径就从它身上过）。
     *    上一条还在念时**排队**，念完立刻接上 —— 不掐断正在念的话。
     */
    private updateSegmentBriefing(): void {
        // 🔴 [2026-09-25 主人「军团移动的时候才播报」] 起步那一条若还没开口（军团当时还没动起来），
        //    每帧问一次：动起来了就开口念。
        if (this.pendingBriefingStart && this.hostIsMoving()) this.pendingBriefingStart();
        this.settleBriefingHold();   // 🔴 到了点没念完就驻足（每帧结算）
        // 驻足结束（军团重新走起来）→ 把压住的那一段接上
        if (this.pendingAfterHold !== null && !this.briefingHold && !this.briefingBusy) {
            const idx = this.pendingAfterHold;
            this.pendingAfterHold = null;
            this.briefingAdvance?.(idx);
        }
        // 🔴 [2026-09-26 血训] 之前因「军团没走」挂起的那一句：走起来了就接着念（不是掐掉整条链）
        if (this.briefingResume && (this.hostIsMoving() || this.briefingHold)) {
            const resume = this.briefingResume;
            this.briefingResume = null;
            resume();
        }
        // 🔴 [2026-09-26 主人定「我要的是行军播报，不是驻足播报」] 军团**一路走**，播报跟着走；
        //    这里只负责「走到段起点 → 念这一段」，**不再为了念稿把军团按停**。
        if (!this.briefingBounds.length || this.briefingCancelled) return;
        if (this.briefingBoundCursor >= this.briefingBounds.length) return;
        const host = this.journeyMover();
        if (!host || host.isDestroyed) return;
        const b = this.briefingBounds[this.briefingBoundCursor];
        const dKm = getEuclideanDistance(host.getPosition(), { lat: b.lat, lng: b.lng }) * 111;
        gameLog('expedition', `[玩家][挂点检测] cursor=${this.briefingBoundCursor} 目标=${b.name} 距离=${dKm.toFixed(1)}km 阈值15 busy=${this.briefingBusy} armed=${this.briefingHoldArmed} hold=${this.briefingHold}`);
        if (dKm > BRIEFING_ANCHOR_NEAR_KM) return;
        this.briefingBoundCursor++;
        const idx = this.briefingBoundCursor;   // 边界 k → 第 k 段的旁白（第 0 段起步时已念）
        if (this.briefingBusy) {
            // 🔴 [2026-10-02 主人报障「军团不在安卡拉停驻」] **到点了才停，停在城下**：
            //    原来这里立刻就 `setMarchHold(true)` —— 而判「到点」的半径是 15 公里，
            //    军团于是被按在**离城 15 公里的野地**上（真机实测：安卡拉城外 11.5 公里，一停 10 秒）。
            //    现在：15 公里只用来「开始念这一段」（走进圈就开始讲），**按停要等军团走到城下**
            //    （`BRIEFING_HOLD_NEAR_KM`）—— 上一句还没念完才停，念完接着走。
            //
            // 🔴🔴 [2026-10-02 主人报障「军团抵达索非亚后不动了，**等着第 4 路：索非亚 ➜ 佩利昂念完才走**」]
            //    **驻足只为自己那一条（上一段）驻足；正在念的若已经是新这一段，就没有停的理由。**
            //    病灶：判「到点」的半径是 15 公里，而上一段的旁白常常**在这 15 公里窗口里就念完了** ——
            //    那一刻 `briefingHold` 还没按下（军团离城还有十几公里），于是上面 `pushNext`
            //    走的是「排队的这一段立刻接上」那一支 → **新这一段的旁白提前开了口**；
            //    军团再往前走到城下 2.5 公里时，`settleBriefingHold` 看见 `briefingBusy` 还亮着，
            //    照样把闸按下去 → 军团停在城里，**等这一段的旁白念完才走**（正是主人看到的「不动了」）。
            //    与血训 22 主人定的通用铁律第 ② 条保持一致：**上一句已念完到点 → 直接穿城而过、无缝切换**。
            if (this.briefingSpokenIdx < idx) {
                this.briefingPending = idx;
                this.briefingHoldAnchor = { lat: b.lat, lng: b.lng };
                this.briefingHoldLastKm = null;
                this.briefingHoldArmed = true;
                this.briefingHoldIdx = idx;      // 要驻足等的是**第 idx 段之前的那一段**念完（见 settleBriefingHold）
            }
            // else：这一段的旁白**已经在念了**（它在 15 公里窗口里就开了口）→ 什么都不做，穿城而过。
            //       ⚠️ 也**不许**再调 `briefingAdvance(idx)` —— 那会把同一段从头上重念一遍。
        } else {
            this.briefingAdvance?.(idx);
        }
        gameLog('expedition', `[玩家] 一段一条播报：走到第 ${idx + 1} 段的起点【${b.name}】，念这一段的旁白`);
    }

    /**
     * 🔴 [2026-10-23 主人「同意合并：历史模式当世界，剧本作为跑在里面的主线」] 探马主线：玩家独自赶路。
     * 行军旁白这一整套（挂点、一路一句、到点没念完就停下听完）原来只跟「玩家随军的那支军团」；
     * 玩家还是平民、一个人走主线的路时，改跟玩家本人（`journeyMover`）。
     */
    private soloJourney: { title: string } | null = null;

    /** 行军旁白跟着谁走：随军时＝那支军团；独自赶主线的路时＝玩家本人 */
    private journeyMover(): Army | null {
        if (this.quest) return this.deps.legionManager.getLegionById(this.quest.legionId) ?? null;
        return this.soloJourney ? this.deps.hero.army : null;
    }

    /**
     * 主线让玩家独自走一条路：沿路网去 `dest`，路上照剧本那套念 `text`
     * （段落之间空一行；第 2 段起段首写【据点名】，走到那座据点附近才念那一段）。
     * 返回 false＝路网到不了。
     */
    public startSoloJourney(title: string, dest: { lat: number; lng: number }, text: string): boolean {
        this.clearJourneyBriefing();
        this.soloJourney = { title };
        if (!this.deps.hero.travelToPoint(dest, title)) { this.soloJourney = null; return false; }
        this.briefedBattlefields.delete(`event:${title}`);
        this.startJourneyBriefing(null, title, undefined, this.scriptSegmentStarts({ title, briefing: text }, text), text);
        return true;
    }

    /** 独自赶的这条路走完了（或作废）：收起这一趟的旁白状态（正在念的那句照念完） */
    public endSoloJourney(): void {
        if (!this.soloJourney) return;
        this.soloJourney = null;
        this.releaseBriefingHold();
    }

    /** 行军旁白还在念（主线到点后等它念完再办事） */
    public isJourneyBriefingBusy(): boolean {
        return this.briefingBusy || this.briefingPending !== null;
    }

    /**
     * 🔴 [2026-09-25 主人「军团移动的时候才播报」「移动后再播报」]
     *   **军团这一会儿到底在不在走** —— 判据是本帧位置与上一次采样位置的位移
     *   （≥ `HOST_MOVE_EPS_DEG` ≈ 0.9 公里才算走）。站着不动（抵达、开打、原地待命）位移为 0 → 不算在走。
     *   · 每 1.2 秒才重算一次：同一次推进里判据会被连问好几下，若每次都重新采样，
     *     第二次采样必然位移 0 → 会把刚开口的播报自己掐掉。
     *   · 拿不到军团（没随军 / 已覆灭）时**不拦** —— 宁可念，也别把播报闷死。
     */
    private hostIsMoving(): boolean {
        // 🔴 是我们自己按住的（驻足等这句念完）→ 算「在走」，否则移动闸会把正在念的这句掐掉
        if (this.briefingHold) return true;
        // 🔴 [2026-09-30 主人定「开战过程中可以播报」] **军团正在开打** → 也算「在走」：
        //    开打后军团原地不动，若答「没走」，这最后一段就会被挂起、再也等不到恢复（仗打完了也不走了）。
        if (this.hostInBattle()) return true;
        // 🔴 [2026-10-01 主人报障「军团先移动，播报才有声音，可以同步吗」]
        //    先问军团自己是不是在行军（有路、未抵达、不在休整/交战）—— 一迈步当帧就答「在走」，
        //    不再等「位移 ≥0.9 公里 + 每 1.2 秒才重采一次」那几秒；位移判据只留作兜底。
        const marchingHost = this.journeyMover();
        if (marchingHost && !marchingHost.isDestroyed && marchingHost.isMarching()) {
            const p0 = marchingHost.getPosition();
            this.hostMoveSample = { lat: p0.lat, lng: p0.lng, t: performance.now() };
            this.hostMovingCache = { ok: true, t: performance.now() };
            return true;
        }
        // 🔴 [2026-09-26 主人令] **是我们自己按住的** → 算「在走」：军团正停在 B 点等这一段念完，
        //    若这里答「没走」，`stillHeading()` 就会把正在念的这一段掐掉 —— 那就是自己把自己等死。
        const now = performance.now();
        if (now - this.hostMovingCache.t < 1200) return this.hostMovingCache.ok;
        const host = this.journeyMover();
        if (!host || host.isDestroyed) {
            this.hostMovingCache = { ok: true, t: now };
            return true;
        }
        const p = host.getPosition();
        const prev = this.hostMoveSample;
        const moved = !prev || Math.hypot(p.lat - prev.lat, p.lng - prev.lng) >= HOST_MOVE_EPS_DEG;
        this.hostMoveSample = { lat: p.lat, lng: p.lng, t: now };
        this.hostMovingCache = { ok: moved, t: now };
        return moved;
    }

    /**
     * 本场行程里「每一段的起点」坐标（＝上一段路的终点；最后一段的终点是本场战场，不做钩子）。
     *
     * 🔴 [2026-10-02 主人令「81 次播报每路一段、不要括号」] **挂点一律从 81 路表读**：
     *   ① 旁白自带锚点（段落开头 `【据点名】`）→ 兼容旧数据的兜底，军团走到那座据点附近才念那一段。
     *   ② 没写锚点（现在是常态）→ 取 `SCRIPT_ROAD_SEGMENTS` 里本场每条路的 `to`（去掉末路到战场/终点），
     *      含战场节点（`⚔波斯门` 等从 `BATTLEFIELDS` 查坐标），一路一钩、走到哪讲到哪。
     * 找不齐 → 数组短一位 → 逐段口径自动不启用（回落成起步一口气念）。
     */
    private scriptSegmentStarts(ev: { title?: string; briefing?: string } | null, text?: string, hasEpilogue = false): Array<{ lat: number; lng: number; name: string }> {
        if (!ev?.title) return [];
        const cities = this.deps.cityManager.getCities();
        // 🔴 [2026-09-28 主人令「一路一句」复查 · 真机实测]「挂点名要两种写法都认」；
        //    🔴 [2026-09-30 主人定「战略地图上只显示一种名字（最知名的那个），不按年代显示名字」]
        //    地图默认一处一名（`cityDisplayNames.ts`），而播报/段表里可能还写着库里原名
        //    → 显示名与库名**两种都登记**（如 萨迪斯 ⇄ 斯法尔德、亚历山大城 ⇄ 亚历山大）。
        //    [2026-11-25] 历史/剧本模式另按年代切名（`cityNameByEra.ts`），**当年旧名也登记**，
        //    免得段表写「酒泉」「拜占庭」时找不到挂点。
        const byName = new Map<string, (typeof cities)[number]>();
        for (const c of cities) byName.set(c.name, c);
        for (const row of CITY_DISPLAY_NAMES) {
            const c = cities.find((x) => x.id === row.cityId);
            if (!c) continue;
            byName.set(row.dbName, c);
            byName.set(row.displayName, c);
        }
        for (const [cityId, segs] of Object.entries(CITY_NAME_BY_ERA)) {
            const c = cities.find((x) => x.id === cityId);
            if (!c) continue;
            for (const [, name] of segs) if (!byName.has(name)) byName.set(name, c);
        }
        const findByName = (raw: string): { latitude: number; longitude: number; name: string } | undefined => {
            const s = String(raw);
            // 🔴 [2026-10-02 主人「81 次播报每路一段」] 战场节点（⚔前缀）不在 cities_v2，
            //    从 BATTLEFIELDS 查坐标（波斯门／乌克西亚隘口／科塞亚…），让战场路也能做挂点。
            const bfMatch = s.match(/^⚔(.+)$/);
            if (bfMatch) {
                const bfName = bfMatch[1].trim();
                const bf = BATTLEFIELDS.find((b) => b.name === bfName);
                if (bf) return { latitude: bf.lat, longitude: bf.lng, name: bf.name };
                return undefined;
            }
            const nm = s.replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '')
                .replace(/战争点\s*\d*/g, '').replace(/战场|一带|过冬/g, '').trim();
            const c = byName.get(nm) ?? cities.find((x) => x.name === nm);
            if (!c) return undefined;
            return { latitude: c.latitude, longitude: c.longitude, name: c.name };
        };
        // ① 旁白自带锚点：段落 2..N 开头的【据点名】（必须从**原文**读 —— 分段函数会把锚点剥掉）
        if (text) {
            const anchors = briefingAnchors(text);
            if (anchors.length) {
                const out: Array<{ lat: number; lng: number; name: string }> = [];
                for (const a of anchors) {
                    const c = findByName(a);
                    if (c) out.push({ lat: c.latitude, lng: c.longitude, name: c.name });
                }
                if (out.length === anchors.length) return out;   // 锚点全认出来才用；缺一个就退回段起点口径
            }
        }
        // ② 段表口径：从 81 路表（SCRIPT_ROAD_SEGMENTS）读中间挂点（去掉末路到战场/终点），含战场节点
        const n = HISTORICAL_EVENT_SCRIPT.indexOf(this.findScriptEvent(ev) as never);
        if (n < 0) return [];
        const seg = SCRIPT_ROAD_SEGMENTS.find((s) => s.scene === n + 1);
        if (!seg) return [];
        const out: Array<{ lat: number; lng: number; name: string }> = [];
        for (const r of seg.roads.slice(0, hasEpilogue ? -2 : -1)) {
            const c = findByName(r.to);
            if (c) out.push({ lat: c.latitude, lng: c.longitude, name: c.name });
        }
        return out;
    }

    /** 把这次播报的逐段计时落盘，供排查「段间停留」用（AI 读 scratch，不劳主人看日志） */
    private flushBriefingTrace(bfId: string, why: 'done' | 'aborted'): void {
        if (!this.briefingTrace.length) return;
        const payload = {
            at: new Date().toISOString(),
            why: 'journeyBriefing',
            bfId,
            end: why,
            totalSec: +((Date.now() - this.briefingT0) / 1000).toFixed(1),
            segments: this.briefingTrace,
        };
        this.briefingTrace = [];
        void fetch('/api/scene13-probe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        }).catch(() => { /* 诊断落盘失败不影响对局 */ });
    }

    private clearJourneyBriefing(): void {
        this.briefingCancelled = true;   // 已发出的 onDone 回来时不再往下念
        this.briefingAdvance = null;
        this.briefingBounds = [];
        this.briefingBoundCursor = 0;
        this.briefingBusy = false;
        this.briefingPending = null;
        this.briefingSpokenIdx = -1;        // 🔴 [2026-10-02 主人报障「抵达索非亚后等着第 4 路念完才走」] 「正在念第几段」——起步与作废都清掉
        this.pendingBriefingStart = null;   // 压着等军团动起来的那一条，一并丢掉
        this.briefingResume = null;         // 因「没在走」挂起的那一句，同样丢掉（这一趟已经作废）
        this.releaseBriefingHold();         // 🔴 这一趟播报结束 → 松闸，别把军团钉在点上
        this.pendingAfterHold = null;
        if (this.briefingTimer !== null) {
            window.clearTimeout(this.briefingTimer);
            this.briefingTimer = null;
        }
    }

    // ── 跟踪 ──────────────────────────────────────────────
    public tick(): void {
        if (this.chronicleProceedDeferred) return;   // 跳年后等下一帧续处理本场（见 chronicleProceed）
        // 单骑追历史模式新军团／赴换将叙事出发据点时加速（陆上、未入伍）；其余时候恢复原速
        this.deps.hero.setChaseBoost?.(this.awaitingPlayerLegionId != null || this.chronicleNarrativeTravel != null);
        this.tickChronicleDeparting();
        if (this.tickChronicleNarrativeTravel()) return;
        if (this.tickChronicleOccupy()) return;
        this.tickClassicBriefing();
        this.tickPendingClassicChain();
        if (this.deps.isScene13Active?.()) {
            if (this.quest?.kind === 'first_battle') {
                this.tickFirstBattle(this.quest);
            }
            return;
        }
        // 🔴 [2026-09-23 主人定]「只有等剧本都结束后，自动切换到乱斗模式。」
        //    剧本都结束 = 战场表里没有未打的战场（战场在战毕那一刻才标记打过，故此时已无战役在打）。
        //    切过去之后募兵（含推迟的开局首发）与 AI 寻敌随之恢复（二者都看 autoPlan）。
        // 🔴 [2026-10-03] 班师：战毕后军团脱离交战再开拔（战斗收尾会清掉同一拍下的路径）；
        //    到了终点还要等最后一段旁白念完才收尾、才转乱斗
        if (this.deps.hero.autoPlan === 'script' && !this.quest && this.findNextAvailableBattlefield() === null
            && !this.terminalLegPending()) {   // 终局一路还没走完 → 先别转乱斗
            this.deps.hero.setAutoPlan('melee');
            this.deps.notify('📜 历史剧本已全部演完，转入乱斗模式', undefined, true);
            gameLog('expedition', '[玩家] 历史剧本全部结束 → 自动切换乱斗模式');
        }
        // 🔴 [2026-09-19 主人定] **武将优先**：未入伍时若身上还有一场没打完的武将史实战役，
        //    接着赶赴那个战场（赶路途中解散/失败/改道后能自动续上），而不是另选一座城。
        //    判据只有一条：这场战役还没打过（`isBattlefieldFought`）—— 主人定「第一次触发……然后就随机」。
        // 🔴 [2026-09-23 主人三问「为什么玩家要脱离军团？为什么不能从第一战场继续行军？」]
        //    剧本期玩家**随军**是常态（同一支军团连续东征），不能因为"在军中"就停掉事件链
        //    —— 否则战场打完就永远停在那儿等一个不会来的"去找武将"。
        const scriptChain = this.deps.hero.autoPlan === 'script' && isScriptPeriod();
        const canAdvance = this.deps.hero.autoMode && !this.quest
            && (!this.deps.hero.isAttached() || scriptChain);
        if (canAdvance) {
            if (this.resumePendingGeneralEvent()) return;
        }
        // 🔴 [2026-09-16 主人定]
        // 玩家未加入势力（未入伍、无任务）时：
        // 优先前往历史战场触发战役事件；
        // 若当前年份无可用战场，且未在行军，才去找武将加入势力乱斗；
        // 若玩家已加入势力（isAttached），则全程跟随武将，不触发战场事件。
        // 🔴 [2026-09-17 主人定]「剧本和乱斗模式分开……乱斗模式的话，玩家不去战场。」
        //    乱斗模式下整条战场分支不走，直接去找武将入伍。切模式时已出发的行程由 setAutoPlan 掐掉。
        // 编年史：出发据点不一定挂着随行主将，不按「目标城无在场将」掐行程，也不改道追军
        if (!this.quest && !this.deps.hero.isAttached() && this.deps.hero.autoPlan !== 'script' && !this.deps.hero.isTourMode() && this.deps.hero.isTraveling()
            && !isChronicleActive()) {
            const targetCityId = this.deps.hero.getTravelCityId();
            const chaseArmyId = this.deps.hero.getChaseArmyId();
            // 🔴 [2026-10-25] 正去远距经典战的接任务城（被攻的城）时，那城本来就可能没有在场武将，
            //    不许按「目标城无将」把行程掐掉。
            const frontSpot = this.pendingFrontGeneralId ? this.firstBattleFrontSpot(this.pendingFrontGeneralId) : null;
            const headingFrontCity = frontSpot?.kind === 'city' && frontSpot.cityId === targetCityId;
            const targetHasOnStage = headingFrontCity
                || (chaseArmyId
                    ? (() => {
                        const gid = this.deps.legionManager.getLegionById(chaseArmyId)?.generalId;
                        return !!gid && isGeneralOnStage(gid);
                    })()
                    : targetCityId
                        ? getCityAnchoredGenerals(targetCityId).some((g) => isGeneralOnStage(g.generalId))
                        : true);
            if (!targetHasOnStage) {
                if (this.preferredLiveGeneralId) {
                    const lostId = this.preferredLiveGeneralId;
                    this.preferredLiveGeneralId = null;
                    this.onLiveJoinResolved?.({ ok: false, factionId: null, generalId: lostId, reason: '目标武将已离场，积分已退回' });
                }
                this.headingTargetGeneralId = null;
                this.deps.hero.cancelChase();
                this.deps.hero.cancelTravel();
            } else if (targetCityId && !chaseArmyId && !headingFrontCity) {
                // 🔴 [2026-09-09 主人定「如果武将出征，就直接去找出征的武将」]
                //    玩家在前往据点的半路上（或刚手点据点），目标武将若已率军出征，当场改道直追其军团，不必先傻走到空城再转追。
                const headingGen = this.headingTargetGeneralId
                    ? getCityAnchoredGenerals(targetCityId).find(
                        (g) => g.generalId === this.headingTargetGeneralId && isGeneralOnStage(g.generalId),
                    ) ?? null
                    : null;
                const targetGen = headingGen ?? this.pickCityGeneralForPlayer(targetCityId, { requireInCity: false, preferUnvisited: true });
                const marchingArmy = targetGen ? this.armyOfGeneral(targetGen.generalId) : null;
                if (targetGen && marchingArmy) {
                    this.chaseCityId = targetCityId;
                    if (this.deps.hero.travelToArmy(marchingArmy.id, targetGen.generalName)) {
                        this.deps.notify(`🐎 ${targetGen.generalName}已率军在外，前往其军中相见`);
                        return;
                    }
                }
            }
        }
        if (canAdvance) {
            const headingToBattlefield = this.deps.hero.autoPlan === 'script'
                && this.checkAndTriggerNextBattlefield();
            // 🔴 [2026-09-23] 剧本期不去找武将乱斗：军团此时不寻敌，起兵入伍只会原地停着；
            //    战场一时去不了（寻路冷却）就等冷却后再试。
            // 🔴 [2026-10-21 主人令「告辞之后换下一个人物接任务」] **刚告辞过武将**时例外：
            //    剧本链这次不找那位（见 checkAndTriggerNextBattlefield 的 declined 跳过），
            //    这里就按「换下一位武将」去自动寻将 —— 否则剧本模式下玩家会一直杵在原地。
            if (!headingToBattlefield && !this.deps.hero.isTraveling() && !this.deps.hero.isHeld?.()
                && (this.deps.hero.autoPlan !== 'script' || this.declinedGenerals.size > 0)) {
                this.autoTravelToBestCity();
            }
        }
        const q = this.quest;
        const hostTargetSnap = this.deps.hero.isAttached() ? (this.getHostTargetText() ?? '') : '';
        if (hostTargetSnap !== this.lastHostTargetSnapshot) {
            this.lastHostTargetSnapshot = hostTargetSnap;
            this.emitChange();
        }
        if (!q) {
            // 随军攻下首座城后，玩家仍留在军中继续跟随军团：当军团锁定下一座进攻敌城时，自动续接出征任务
            if (this.deps.hero.isAttached() && this.deps.hero.autoPlan !== 'script') {
                const host = this.deps.hero.getHostLegion();
                if (host && !host.isDestroyed && host.getTroops() > 0 && host.generalId && isGeneralOnStage(host.generalId)) {
                    const nextTarget = this.resolveHostAttackCity(host);
                    if (nextTarget) {
                        const factionId = host.getFactionId();
                        const factionName = this.deps.cityManager.getFactionName(factionId);
                        const generalName = getGeneralRecordByGeneralId(host.generalId)?.generalName ?? host.name;
                        const homeId = host.homeCityId ?? host.getSourceCityId?.() ?? nextTarget.id;
                        const homeCity = this.deps.cityManager.getCity(homeId);
                        this.quest = {
                            kind: 'campaign',
                            cityId: homeCity?.id ?? nextTarget.id,
                            cityName: homeCity?.name ?? nextTarget.name,
                            factionId,
                            factionName,
                            generalId: host.generalId,
                            generalName,
                            legionId: host.id,
                            targetCityId: nextTarget.id,
                            targetCityName: nextTarget.name,
                        };
                        this.emitChange();
                        return;
                    }
                }
            }
            if (isChronicleActive()) marchTimeRecorder.sampleSeek(this.deps.hero.getPosition());
            // 🔴 [2026-10-23 探马主线] 玩家独自赶主线的路：同一套挂点旁白，跟着玩家本人走
            if (this.soloJourney) this.updateSegmentBriefing();
            return;
        }

        // 🔴 [2026-09-25 主人「一段一条播报」] 行军途中每帧看一眼：走到下一段的起点，就念这一段的旁白
        this.updateSegmentBriefing();

        // 🔴 武将史实战役：目标是**战场坐标**，故成败判据与出征/复国两条不同
        if (q.kind === 'general_event' && q.event) {
            if (q.event.terminal) { this.watchTerminalLeg(); if (this.quest !== q) return; }
            this.followPendingGeneralEvent();
            const host = this.deps.legionManager.getLegionById(q.legionId);
            if (!host || host.isDestroyed || (host.getTroops() <= 0 && !host.getIsInCombat())) {
                this.deps.notify(`❌ 军团覆灭，未能抵达【${q.event.title}】`, undefined, true);
                gameLog('expedition', `[玩家] 武将史实战役中断：${q.event.title}`);
                this.quest = null;
                        this.armyMarchPoint = null;
                // 留下「这位武将那一仗还没打」的记事，好让自动模式把他找回来续上（见 resumePendingGeneralEvent）
                this.pendingEventGeneralId = q.generalId;
                if (!this.pendingEventOptions.includes(q.generalId)) this.pendingEventOptions.unshift(q.generalId);
                this.emitChange();
            }
            return;
        }

        if (q.kind === 'first_battle') {
            const hero = this.deps.hero;
            // 🔴 [2026-11-20 主人定] 追上一站：贴军入伍；站变更或停下则改道／续发（不追活坐标）
            if (this.awaitingPlayerLegionId === q.legionId && !hero.isAttached() && q.firstBattle) {
                if (!this.tryJoinAwaitingChronicleLegion() && !hero.isHeld?.() && hero.playMode === 'auto') {
                    this.sendPlayerAlongChronicleRoute(q.firstBattle);
                }
            }
            this.tickFirstBattle(q);
            return;
        }

        const army = this.deps.legionManager.getLegionById(q.legionId);
        if (!army || army.isDestroyed || (army.getTroops() <= 0 && !army.getIsInCombat()) || !isGeneralOnStage(q.generalId)) {
            this.finishQuest(false);
            return;
        }
        const target = this.deps.cityManager.getCity(q.targetCityId);
        if (target && target.factionId === q.factionId) {
            // 军团就在目标城下（≤0.3°）才算本军攻克；若还在远方赶路而目标城已被友军占领，则随军团改道新目标，不误发捷报
            const distToTarget = getEuclideanDistance(army.getPosition(), { lat: target.latitude, lng: target.longitude });
            if (q.kind === 'restore' || distToTarget <= 0.3) {
                this.finishQuest(true);
                return;
            }
        }
        if (q.kind === 'campaign') {
            const liveTarget = this.resolveHostAttackCity(army);
            if (liveTarget && liveTarget.id !== q.targetCityId) {
                q.targetCityId = liveTarget.id;
                q.targetCityName = liveTarget.name;
                this.emitChange();
            }
        }
    }

    /**
     * 自动选据点前往：判据只有「兵多 → 名将」两条，同档随机/就近取一个。
     * 🔴 [2026-09-15 主人定]「玩家找武将，改为兵多、名将。去掉其他的条件。」
     * [2026-09-14] 原有的「当年剧本主角优先」已随剧本系统一并删除。
     */
    private autoTravelToBestCity(): void {
        const queued = this.pickOpeningQueueGeneral();
        // 🔴 [2026-11-13 编年史] 主线推演中只去找当前这一场的随行主将；叙事中或找不到就原地等
        if (isChronicleActive() && !queued) return;
        const city = queued?.city ?? this.pickAutoCity();
        if (!city) return;
        const g = queued?.general ?? this.pickCityGeneralForPlayer(city.id, { requireInCity: false, preferUnvisited: true });
        this.headingTargetGeneralId = g?.generalId ?? null;
        this.rememberVisit(city, g?.generalId);
        // 🔴 [2026-11-20 编年史] 攻城战、野战：军团开拔，玩家追上一站跟进（路上遇军即入伍）；守城战军团就位列阵，玩家赶赴被守之城会合
        if (isChronicleActive() && queued) {
            if (this.chronicleMeetCityId === city.id) return;
            this.chaseCityId = null;
            if (this.launchChronicleLegion(city, queued.general)) return;
            const pendFb = this.hasPendingFirstBattle(queued.general.generalId);
            if (pendFb && isChronicleBattleId(battleIdOf(pendFb))) {
                marchTimeRecorder.beginSeek(battleIdOf(pendFb), pendFb.battleName, city.name, this.deps.hero.getPosition());
            }
            this.deps.hero.travelToCity(city.id, false, { allowNoGeneral: true });
            return;
        }
        // 🔴 [2026-09-09 主人定「找武将：认人不认城，如果武将出征，就直接去找出征的武将」]
        //    先看选中的这位武将本人（g）是不是已经率军在外：
        //    （修 2026-10-19 一据点多武将后 `!inCityGen` 因同城有其他副将而恒为 false 的 bug，
        //     以及 2026-10-25 `firstBattleFrontSpot` 排在前面把追击出征军团截断的 bug。）
        const army = g ? this.armyOfGeneral(g.generalId) : null;
        if (g && army) {
            this.chaseCityId = city.id;
            this.pendingFrontGeneralId = null;
            if (this.deps.hero.travelToArmy(army.id, g.generalName)) {
                this.deps.notify(`🐎 ${g.generalName}已率军在外，前往其军中相见`);
                return;
            }
        }
        // 🔴 [2026-10-25 主人令「不去武将所在点」] 他本人没率军在外，且经典战场离本城 >300km：
        //    直接去**接任务点**（攻城战＝被攻的城；野战＝战场坐标），不跑他本城。
        if (g) {
            const front = this.firstBattleFrontSpot(g.generalId);
            if (front) {
                this.chaseCityId = null;
                this.pendingFrontGeneralId = g.generalId;
                const ok = front.kind === 'city'
                    ? this.deps.hero.travelToCity(front.cityId, false, { allowNoGeneral: true })
                    : this.deps.hero.travelToPoint(
                        { lat: front.lat, lng: front.lng },
                        front.label,
                        () => this.onArriveFirstBattleFront(g.generalId),
                    );
                if (ok) {
                    return;
                }
                this.pendingFrontGeneralId = null;
                this.deps.hero.travelToCity(city.id, false, { allowNoGeneral: true });
                return;
            }
        }
        this.chaseCityId = null;
        this.deps.hero.travelToCity(city.id);
    }

    /** 追击中的那位武将的**本城**（会面后谈事仍以这座城的势力/目标为准） */
    private chaseCityId: string | null = null;
    /** 自动寻将选定的目标武将 ID（防止出发时记入 visitedGenerals 后，到城时在一据点多武将下换成了同城另一人） */
    private headingTargetGeneralId: string | null = null;
    /**
     * 🔴 [2026-10-25 主人令] 玩家正去「远距经典战接任务点」途中 —— 那位的 generalId；
     * 抵达触发点（被攻的城／战场坐标）时据此弹出**他的**经典战，而不是该地别人的对话。
     */
    private pendingFrontGeneralId: string | null = null;
    /**
     * 战场寻路失败的冷却表：bfId -> 在此时间戳之前不再重试。
     * tick 每 400ms 跑一次，若不记冷却，无路可达的战场会每秒 2.5 次
     * 打断玩家去找武将的行程并重复弹「无路可达」，把玩家钉死在原地。
     */
    private bfRetryAfter = new Map<string, number>();
    /** 已经播过赶路背景的战场：同一个战场只播一次，改道或再次触发都不重播 */
    private briefedBattlefields = new Set<string>();
    private briefingTimer: number | null = null;
    /** 停播闸：已经发出去的那段念完回调时，据此不再往下念 */
    private briefingCancelled = false;
    /** 播报计时（诊断用）：每段「请求 → 开口 → 念完」的毫秒数，整段结束落盘 */
    private briefingTrace: Array<{ seg: number; chars: number; reqAt: number;
        waitMs?: number | null; readMs?: number | null; totalMs?: number }> = [];
    private briefingT0 = 0;
    /**
     * 🔴 [2026-09-25 主人「一段一条播报」×3 —— 说了八百次]
     *   一段一条：旁白按空行分段 = 本场行程**逐段的旁白**；第 0 条起步就念，
     *   此后**军团走到一段起点（＝上一段的终点据点）才念下一条**（见 `updateSegmentBriefing`）。
     */
    private briefingBounds: Array<{ lat: number; lng: number; name: string }> = [];
    private briefingBoundCursor = 0;
    private briefingAdvance: ((idx: number) => void) | null = null;
    private briefingBusy = false;
    private briefingPending: number | null = null;
    /**
     * 🔴 [2026-10-02 主人报障「军团抵达索非亚后不动了，**等着第 4 路：索非亚 ➜ 佩利昂念完才走**」]
     *   **正在念的是第几段**（-1 ＝ 没在念）。到点要不要驻足，就看它：
     *   正在念的若**还是上一段** → 驻足等它念完（血训 22 铁律①）；
     *   正在念的若**已经是新这一段**（上一段在 15 公里窗口里就念完了、新段提前开了口）→ **不停，穿城而过**（铁律②）。
     */
    private briefingSpokenIdx = -1;
    /**
     * 🔴 [2026-09-25 主人「军团移动的时候才播报」「移动后再播报」]
     *    **严格判「人在不在动」**：拿军团本帧与上一次的位置比位移（站着不动 → 位移 0）。
     *   `stillHeading()`（行程还挂着）＋这一条＝「军团在走才念；不走一个字都不念」。
     */
    private hostMoveSample: { lat: number; lng: number; t: number } | null = null;
    private hostMovingCache: { ok: boolean; t: number } = { ok: true, t: 0 };
    /** 起步那一条还压在手里等军团动起来（见 `updateSegmentBriefing` 每帧那一问） */
    private pendingBriefingStart: (() => void) | null = null;
    /**
     * 🔴 [2026-09-26 主人定「一路一句；到了点没念完得停，不然行军和播报又对不上了」]
     *   **走到下一个点还没念完 → 军团就地驻足，等这句念完再走**。这是「播报与位置对得上」的保障：
     *   一句话按「那条路的公里数」写（公里 ÷ 25.02 × 4.2 字，每公里 0.168 字），正常正好念完到点、一秒不停；
     *   只有差几秒的余量时才停那几秒，绝不带着错位往前走。
     *   ⚠️ 按下去的是 `Army.setMarchHold`（**每帧重新按**，1.5 秒没人按就自动松 —— 永不会把军团钉死）。
     */
    private briefingHold = false;
    /** 驻足期间被压住的那一段：松闸（军团重新走起来）之后再念 */
    private pendingAfterHold: number | null = null;
    /** 已经到了下一个点、正在等这句念完（松闸＝`briefingBusy` 与 `briefingPending` 都空） */
    private briefingHoldArmed = false;
    /** 正在等念完的那个「点」（据点坐标）—— 军团走到它跟前才按停（见 settleBriefingHold） */
    private briefingHoldAnchor: { lat: number; lng: number } | null = null;
    /**
     * 🔴 [2026-10-02 主人报障「抵达索非亚后等着第 4 路念完才走」] **这次驻足是为了等第几段之前的那一段念完**。
     *    与 `briefingSpokenIdx` 一比就知道「新这一段是不是已经开了口」——已开口就不许再停。
     */
    private briefingHoldIdx = -1;
    /** 上一帧到停驻点的距离（判「已经过点」） */
    private briefingHoldLastKm: number | null = null;

    /**
     * 🔴 [2026-09-30 主人定「开战过程中可以播报」] **军团正在开打** —— 这一段时间里
     *   播报既不掐也不挂起：战役旁白照念完（`journeyAlive` 认它、`hostIsMoving` 认它）。
     *   ⚠️ 只认「本场军团真在战斗」（`Army.getIsInCombat`），战斗一结束就恢复原判据。
     */
    private hostInBattle(): boolean {
        const host = this.journeyMover();
        return !!host && !host.isDestroyed && host.getIsInCombat?.() === true;
    }

    // ── 经典战两段播报：战略（寻将起念）／战术（开打起念，在战术模式里）──────────
    /** 🔴 [2026-11-11 主人定] 战略大局播报器：上一支军团解散、去找下一位武将时开念；R6.1 须念完才开战 */
    private readonly classicBriefing = new ClassicBattleBriefingRunner(() => this.deps.announceBriefing);
    /** 抵战场前沿后开始等战略播报念完的时刻（performance.now）；防假死超时用；开战或离场清零 */
    private classicBriefingWaitSinceMs: number | null = null;
    /** 抵达战场瞬间按当时剩余屏数冻结的超时总预算（ms）；禁止每帧按 remaining 重算倒缩 */
    private classicBriefingWaitBudgetMs: number | null = null;

    /**
     * 🔴 [2026-11-11 主人定「历史上相差一年以上的，改为下一年执行」]
     * 排了期还没开拔的连战：`dueYear`＝该开拔的游戏年（打完那一场的年份 +1）。
     */
    private pendingClassicChain: { generalId: string; battleId: string; dueYear: number } | null = null;

    /** 为这位武将的这一场经典战开念战略大局（按场认：已在念 / 已念过不重复） */
    private beginClassicStrategicBriefing(generalId: string, fb: GeneralFirstBattle): void {
        const key = battleIdOf(fb);
        if (this.classicBriefing.hasStarted(key)) return;
        const myFactionId = getFactionIdOfGeneral(generalId);
        const myFactionName = myFactionId ? this.deps.cityManager.getFactionName(myFactionId) : '';
        const generalName = getGeneralRecordByGeneralId(generalId)?.generalName ?? '';
        const enemyFactionName = FACTIONS.find((f) => f.id === fb.enemyFactionId)?.name ?? fb.enemyFactionName;
        const baseParagraphs = getFirstBattleStrategicParagraphs(fb, { myFactionName, generalName, enemyFactionName });
        const openingLine = isChronicleBattleId(key) ? consumeChronicleOpeningPrologue(key) : null;
        const chronEv = isChronicleBattleId(key) ? getChronicleEventByBattleId(key) : null;
        const bridgeLine = isChronicleBattleId(key) ? consumeChronicleBridge(key).join('') : '';
        const anchors = chronEv?.strategicAnchors;
        if (anchors && anchors.length === baseParagraphs.length && baseParagraphs.length >= 2) {
            const items = [
                ...(openingLine ? [{ text: openingLine }] : []),
                ...(bridgeLine ? [{ text: bridgeLine }] : []),
                ...baseParagraphs.map((text, idx) => ({ text, anchor: anchors[idx] })),
            ];
            const targetPos = fb.targetLat != null && fb.targetLng != null
                ? { lat: fb.targetLat, lng: fb.targetLng }
                : undefined;
            this.classicBriefing.startAnchored(key, items, targetPos);
            gameLog('expedition', `[玩家] 经典战战略播报开念（挂点模式）：${generalName}【${fb.battleName}】共 ${items.length} 段`);
        } else {
            const paragraphs = [
                ...(openingLine ? [openingLine] : []),
                ...(bridgeLine ? [bridgeLine] : []),
                ...baseParagraphs,
            ];
            this.classicBriefing.start(key, paragraphs);
            gameLog('expedition', `[玩家] 经典战战略播报开念：${generalName}【${fb.battleName}】共 ${paragraphs.length} 段`);
        }
    }

    /** 玩家眼下要去找的那位武将（没在随军、没任务时才有） */
    private huntingGeneralId(): string | null {
        if (this.quest || this.deps.hero.isAttached()) return null;
        return this.pendingFrontGeneralId ?? this.preferredLiveGeneralId ?? this.headingTargetGeneralId ?? null;
    }

    /**
     * 每次 tick 看一眼（战术模式中也看）：
     *   · 寻将路上，目标武将有还没打的经典战 → 开念他的战略大局；改找别人 → 当段念完就换；
     *   · 🔴 [2026-11-27 R6.1] 战略严禁截断：仅在「换场」或「本场已 engaged／已进战术」后收尾；
     *     开战前即便列阵对峙也不 stopAfterCurrent。
     */
    private tickClassicBriefing(): void {
        const runningFor = this.classicBriefing.currentGeneralId();   // 正在念的那一场的编号
        const q = this.quest;
        if (q?.kind === 'first_battle') {
            const fb = q.firstBattle;
            const engagedOrTactical = !!fb?.engaged || !!this.deps.isScene13Active?.();
            if (runningFor && (runningFor !== fb?.battleId || engagedOrTactical)) {
                this.classicBriefing.stopAfterCurrent();
            } else if (runningFor && runningFor === fb?.battleId && fb) {
                const host = this.journeyMover();
                if (host && !host.isDestroyed) {
                    if (!this.classicBriefing.hasRoutePolyline()) {
                        const poly = this.getChronicleHostFullPath(host, fb);
                        if (poly.length >= 2) this.classicBriefing.setRoutePolyline(poly);
                    }
                    this.classicBriefing.updatePosition(host.getPosition());
                }
            }
            return;
        }
        if (q) {
            if (runningFor) this.classicBriefing.stopAfterCurrent();
            return;
        }
        if (this.deps.hero.autoPlan === 'script') return;
        const target = this.huntingGeneralId();
        const fb = target ? this.hasPendingFirstBattle(target) : null;
        if (target && fb) {
            if (runningFor !== battleIdOf(fb)) {
                if (runningFor) this.classicBriefing.stopAfterCurrent();
                this.beginClassicStrategicBriefing(target, fb);
            }
        } else if (runningFor) {
            this.classicBriefing.stopAfterCurrent();
        }
    }

    /** 松闸（把军团放回路上）：`clearJourneyBriefing` 与 `settleBriefingHold` 共用的唯一出口 */
    private releaseBriefingHold(): void {
        this.briefingHoldArmed = false;
        this.briefingHoldAnchor = null;
        this.briefingHoldLastKm = null;
        this.briefingHoldIdx = -1;
        if (!this.briefingHold) return;
        this.briefingHold = false;
        const host = this.journeyMover();
        if (host && !host.isDestroyed) host.setMarchHold(false);
    }

    /**
     * 🔴 [2026-09-26 主人定] 每帧结算「播报未完就地驻足」（**只在半路的挂点上**）：
     *   到点（下一个挂点）而这一句还在念 → **每帧重新按下** `Army.setMarchHold`（1.5 秒自动过期，不会钉死）；
     *   念完（`briefingBusy` 与 `briefingPending` 都空）→ 松闸，照原路继续走。
     * 🔴 [2026-09-30 主人定「如果是战场不用等播报完，请直接开战」] **最后一程不驻足** ——
     *   原来还有一条「离本场终点（战场／被攻据点）≤20 公里」也算到点，已撤：
     *   军团被按在 20 公里外，而攻城开战圈只有 16.6 公里（`SIEGE.COMBAT_RADIUS` 0.15°），
     *   于是**永远走不到开战圈**（主人报障：抵达底比斯后停驻、不直接开战）。
     */
    private settleBriefingHold(): void {
        const host = this.journeyMover();
        if (!host || host.isDestroyed) { this.briefingHold = false; this.briefingHoldArmed = false; return; }
        // 🔴 [2026-09-26 主人报障「卡这不动了」] **只等「当前这一句」**，不等排队的那一句：
        //    否则军团会站在原地把「当前段 + 排队的下一段」一起听完（实测能站二三十秒，看着就是卡死）。
        const speaking = this.briefingBusy;
        if (!speaking) {
            this.releaseBriefingHold();
            return;
        }
        if (!this.briefingHoldArmed) return;
        // 🔴 [2026-10-02 主人报障「抵达索非亚后不动了，等着第 4 路念完才走」] **走到城下再核一次**：
        //    15 公里处挂上「准备驻足」时，正在念的还可能是上一段；但等军团真走到城下这十来秒里，
        //    上一段往往就念完了 —— 那一刻 `pushNext` 走的是「排队的这一段立刻接上」那一支，
        //    **新这一段已经开口**。再按闸，就是「为新课驻足」＝主人看到的「不动了」。
        //    判据与血训 22 铁律②一致：**正在念的若已经是新这一段 → 不停，穿城而过。**
        if (this.briefingHoldIdx >= 0 && this.briefingSpokenIdx >= this.briefingHoldIdx) {
            this.releaseBriefingHold();
            return;
        }
        // 🔴 [2026-10-02 主人报障「军团不在安卡拉停驻」] **走到城下才按停**：
        //    到点判据（15 公里）只用来开始念；真正按住军团要等它走到据点跟前（城下 ≈ 2.5 公里），
        //    这样「停驻」就发生在城里／城下，而不是城外十几公里的野地上（真机实测：原来停在 11.5 公里外）。
        const a = this.briefingHoldAnchor;
        if (a) {
            const dKm = getEuclideanDistance(host.getPosition(), a) * 111;
            // 🔴 单帧步长可能大于城下窗口（高倍速）→ 军团一帧跨过去就永远按不上停；距离开始变大＝已经过点，当帧按停
            const last = this.briefingHoldLastKm;
            this.briefingHoldLastKm = dKm;
            const passed = last !== null && dKm > last + 0.01;
            if (dKm > BRIEFING_HOLD_NEAR_KM && !passed) return;   // 还没走到城下：照走，别按停
        }
        host.setMarchHold(true);   // 每帧重新按一次
        if (!this.briefingHold) {
            this.briefingHold = true;
            gameLog('expedition', '[玩家] 到了点这一句还没念完：军团在据点停驻听完再走（主人 2026-09-26 定 / 2026-10-02 改为城下停）');
        }
    }
    /**
     * 🔴 [2026-09-26 血训] **军团停着的时候，播报只是「挂起」，不许被掐死**：
     *    `updateSegmentBriefing` 每帧问一次：走起来了就接着念下一句（`briefingResume`）。
     */
    private briefingResume: (() => void) | null = null;
    /**
     * 🔴 [2026-09-09 主人定] 在野外追上了带兵的武将：直接谈随军。
     * 与城中对话的区别只有一个 —— **不用起兵**，那支军团已经在打仗了，直接入伍即可。
     */
    public onMeetArmy(army: Army): void {
        // 已经追上了 → 「赶去与武将碰头」这一轮作废
        this.headingToEventGeneralId = null;
        const hero = this.deps.hero;
        // 编年史／经典战已开拔的军团：追上即入伍，随军走完剩下的路
        // 🔴 [2026-11-19] 不单认 awaitingPlayerLegionId：只要本场 first_battle 任务军团就是这支，
        //    追上就入伍。否则 awaiting 被清掉后会落到下面「停军弹窗」分支，对话暂停 → 船队卡死。
        if (this.chronicleNarrativeTravel) return;
        const aq = this.quest;
        if (aq && aq.kind === 'first_battle' && army.id === aq.legionId && !hero.isAttached()) {
            const joinPlayerPos = hero.getPosition();
            this.awaitingPlayerLegionId = null;
            this.awaitingArriveNotified = false;
            this.awaitingBattlefieldNotified = false;
            this.chronicleHeadingBattlefield = false;
            this.chronicleFollowMode = null;
            this.chronicleFollowStopKey = null;
            this.chaseCityId = null;
            this.recordJoinAndAttach(aq.factionId, army, aq.generalId, this.deps.cityManager.getCity(aq.cityId) ?? null);
            marchTimeRecorder.onPlayerJoin(aq.firstBattle?.battleId, army.getPosition(), joinPlayerPos);
            this.deps.notify(`🐎 于军中会合${aq.generalName}，随军奔赴【${aq.targetCityName}】`);
            gameLog('expedition', `[编年史] 玩家与 ${army.name} 会合入伍`);
            this.emitChange();
            return;
        }
        if (hero.isAttached() || this.quest || hero.isHeld?.()) return;
        const cityId = this.chaseCityId;
        this.chaseCityId = null;
        const gid = army.generalId;
        const resolvedCityId =
            cityId ?? army.homeCityId ?? army.getSourceCityId?.() ?? (gid ? this.generalCityId(gid) : null);
        const city = resolvedCityId ? this.deps.cityManager.getCity(resolvedCityId) : null;
        if (!city || !gid || !isGeneralOnStage(gid)) return;
        this.rememberVisit(city, gid);
        const rec = getGeneralRecordByGeneralId(gid);
        const generalName = rec?.generalName ?? '将军';
        // 🔴 [2026-11-09 主人令「吕文焕的势力是萧梁…应该是赵宋」] 对话与立绘的势力＝武将本人的政权（§二.1），
        //    军团/据点势力只在查不到武将势力时兜底（乱斗城被占后军团归占领者，仍按武将原政权显示）。
        const factionId = getFactionIdOfGeneral(gid) ?? (army.getFactionId() || city.factionId);
        const factionName = this.deps.cityManager.getFactionName(factionId);
        const portrait = resolveGeneralPortraitPath(rec?.portrait ?? '', {
            factionId,
            region: getCityRegion(city),
        });
        // 🔴 [2026-09-19 主人定] 野外会面同城中对话一个口径：这位武将若有归属他的史实战役，
        //    谈的就是那一仗（主人：「和武将对话后，加入武将军团，然后触发事件任务」）。
        //    军团现成的，直接随他奔赴战场，不起兵。
        const ge = this.generalEventFor(gid);
        if (ge) {
            const ev = this.describeGeneralEvent(ge);
            if (ev) {
                this.releaseDialoguePinnedArmy();
                this.deps.legionManager.disconnectArmyFromCombat?.(army.id);
                (army as Army & { __scriptPinned?: boolean }).__scriptPinned = true;
                army.scriptMarchExempt = true;
                army.stopMovement(false);
                if (!army.isScriptArmy) this.dialoguePinnedArmyId = army.id;
                // 🔴 [2026-10-03 主人定] 与城中会面**同一句**（每位英雄只此一句，见 `enlistmentPanelText`）。
                const narrativeText = enlistmentPanelText(gid);
                this.deps.showDialogue({
                    speaker: generalName,
                    portrait,
                    factionName,
                    text: narrativeText,
                    options: [
                        { label: ENLIST_OPTION_LABEL, accent: true, onPick: () => this.joinGeneralEvent(city, { generalId: gid, generalName, portrait: rec?.portrait ?? "" }, ev, army) },
                        { label: "告辞", onPick: () => this.leaveAndFindNextGeneral(city, gid) },
                    ],
                });
                return;
            }
        }
        const fb = this.hasPendingFirstBattle(gid);
        if (fb) {
            this.releaseDialoguePinnedArmy();
            this.deps.legionManager.disconnectArmyFromCombat?.(army.id);
            (army as Army & { __scriptPinned?: boolean }).__scriptPinned = true;
            army.scriptMarchExempt = true;
            army.stopMovement(false);
            if (!army.isScriptArmy) this.dialoguePinnedArmyId = army.id;
            this.showFirstBattleDialogue(
                city,
                { generalId: gid, generalName, portrait: rec?.portrait ?? '' },
                portrait,
                factionName,
                fb,
                army,
            );
            return;
        }
        if (!army.isScriptArmy && (army.isRetreatingHome || army.getTroops() < GameConfig.LEGION.MIN_ARMY_SIZE)) {
            this.deps.showDialogue({
                speaker: generalName,
                portrait,
                factionName,
                text: `壮士竟寻到军中来了。某所部兵马不足五千，尚无力远征，请自便。`,
                options: [{ label: '告辞', onPick: () => this.leaveAndFindNextGeneral(city, gid) }],
            });
            return;
        }
        const target = this.resolveHostAttackCity(army) ?? this.pickCampaignTarget(city, factionId);
        if (!target) {
            this.deps.showDialogue({
                speaker: generalName,
                portrait,
                factionName,
                text: `壮士竟寻到军中来了。四境暂无敌患，${factionName}无事相托，请自便。`,
                options: [{ label: '告辞', onPick: () => this.leaveAndFindNextGeneral(city, gid) }],
            });
            return;
        }
        const targetName = target.name;
        this.deps.showDialogue({
            speaker: generalName,
            portrait,
            factionName,
            text: `壮士竟寻到军中来了。某正提兵往【${targetName}】，军旅之中不便设宴。`
                + `壮士若不嫌鞍马劳顿，便随某同去。`,
            options: [
                { label: `⚔ 就此随军【${targetName}】`, accent: true, onPick: () => this.joinMarchingArmy(city, army, generalName) },
                { label: '告辞', onPick: () => this.leaveAndFindNextGeneral(city, gid) },
            ],
        });
    }

    /** 野外会面后入伍：军团现成的，不起兵，其余与 startCampaign 同口径 */
    private joinMarchingArmy(city: City, army: Army, generalName: string): void {
        this.deps.closeDialogue();
        if (army.isDestroyed || !army.generalId || !isGeneralOnStage(army.generalId)) {
            this.leaveAndFindNextGeneral(city, army.generalId ?? null);
            return;
        }
        if (!army.isScriptArmy && army.getTroops() < GameConfig.LEGION.MIN_ARMY_SIZE) {
            this.deps.notify(`${generalName}所部兵马不足五千，无力出征`);
            this.leaveAndFindNextGeneral(city, army.generalId);
            return;
        }
        const factionId = army.getFactionId() || city.factionId;
        const factionName = this.deps.cityManager.getFactionName(factionId);
        const target = this.resolveHostAttackCity(army) ?? this.pickCampaignTarget(city, factionId);
        if (!target) {
            this.deps.notify(`${generalName}所部暂无战事，另寻他人`);
            this.leaveAndFindNextGeneral(city, army.generalId);
            return;
        }
        this.declinedGenerals.clear();   // 接了任务 = 「告辞过谁」这一轮作废
        if (army.generalId && !isFirstBattleCompleted(army.generalId)) {
            markFirstBattleCompleted(army.generalId);
            (army as Army & { isFirstBattleMarch?: boolean }).isFirstBattleMarch = true;
        }
        this.quest = {
            kind: 'campaign',
            cityId: city.id,
            cityName: city.name,
            factionId,
            factionName,
            generalId: army.generalId ?? '',
            generalName,
            legionId: army.id,
            targetCityId: target?.id ?? city.id,
            targetCityName: target?.name ?? city.name,
        };
        this.recordJoinAndAttach(factionId, army, army.generalId ?? null, city);
        this.deps.ensureUnpaused();
        this.deps.kickLegionAi(army.id);
        const goal = `同征【${target?.name ?? '前方敌城'}】`;
        this.deps.notify(`🐎 于军中投${generalName}，${goal}`);
        gameLog('expedition', `[玩家] 野外入伍：${generalName} 部 ${army.name} → ${goal}`);
        this.emitChange();
    }

    /** 两点球面距离（公里），只用来在同档候选里比远近，不需要高精度。 */
    private static distKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
        const R = 6371;
        const dLat = (b.lat - a.lat) * Math.PI / 180;
        const dLng = (b.lng - a.lng) * Math.PI / 180;
        const la = a.lat * Math.PI / 180, lb = b.lat * Math.PI / 180;
        const h = Math.sin(dLat / 2) ** 2 + Math.cos(la) * Math.cos(lb) * Math.sin(dLng / 2) ** 2;
        return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
    }

    /** 这位武将此刻带着的军团（在外行军中）；没带兵就返回 null = 人在城里 */
    private armyOfGeneral(generalId: string): Army | null {
        // 🔴 [2026-09-23 修「第一场打完不续第二场」] 排除战场一次性军团（isScriptArmy）：
        //    打完一场后，为上一仗生成的战场军团还要 8 秒才 disband（withdrawBattlefieldLegions），
        //    这 8 秒里它会被误当成「这位武将带兵在外的军团」→ 玩家去追一支即将消失的军团，钉死原地，
        //    下一场再也接不上。战场军团是为这一仗而生的，不该进「找武将出征」的候选
        //    （与 HistoricalEventManager.isGeneralAvailable 同一处口径，两处都排除）。
        return this.deps.legionManager.getArmies().find(
            (a) => !a.isDestroyed && a.getTroops() > 0 && a.generalId === generalId && !a.isScriptArmy
                && !this.chronicleDeparting.has(a.id),   // 正在班师、即将解散的旧军团不算「带兵在外」
        ) ?? null;
    }

    /** 这一仗里某位主帅所属那一方的势力；不是本仗主帅 → null */
    private sideFactionOf(bfId: string, generalId: string): string | null {
        const fb = this.deps.battlefields?.findBattle(bfId);
        if (!fb) return null;
        if (fb.attackerGeneralId === generalId) return fb.attackerFactionId;
        if (fb.defenderGeneralId === generalId) return fb.defenderFactionId;
        return null;
    }

    /** 这位武将的**本城**（据点锚定他的那座城）；找不到返回 null */
    private generalCityId(generalId: string): string | null {
        // 🔴 [2026-09-23] 剧本期：当前这一场的归属武将在「军团出发据点」
        const start = getScriptEventStart();
        if (start && start.generalId === generalId) return start.cityId;
        for (const c of this.deps.cityManager.getCities()) {
            if (isGeneralAnchoredAtCity(c.id, generalId)) return c.id;
        }
        return null;
    }

    /**
     * 🔴 [2026-09-19 主人令「先找该战场的武将对话、随他一起去」]
     * **这块战场归属哪位武将** —— 走 `findGeneralOfBattlefield`（数据层唯一口径）。
     */
    private eventOwnerOfBattlefield(bfId: string): string | null {
        return findGeneralOfBattlefield(bfId, (id) => {
            const c = this.deps.cityManager.getCity(id);
            return c ? { lat: c.latitude, lng: c.longitude } : undefined;
        });
    }

    /**
     * 剧本模式：正在赶去与哪位武将碰头（先谈、再随他赴战场）。
     * 只用来避免每 400ms 重铺一次路；见到人（`onArrive` / `onMeetArmy`）即清空。
     */
    private headingToEventGeneralId: string | null = null;

    /**
     * 🔴 [2026-11-11 主人定「只在排队这批人里挑最近的那位」「只用于开局这批」]
     * 历史模式：开局这批里还没打经典战的名将（见 isOpeningQueueGeneral）排在一切寻将规则之前，
     * 在他们里面挑**离玩家最近**的那位（率军在外就按军团位置算）；这批人打完就回到 pickAutoCity 的常规轮换。
     * 告辞过的这一轮跳过。
     */
    private pickOpeningQueueGeneral(): { city: City; general: { generalId: string; generalName: string; portrait: string } } | null {
        if (getGameMode() !== 'centenarian') return null;
        if (isChronicleActive()) return this.chronicleLeadTarget();
        const me = this.deps.hero.getPosition();
        let best: { city: City; general: { generalId: string; generalName: string; portrait: string }; d: number } | null = null;
        for (const c of this.deps.cityManager.getCities()) {
            if (!c.factionId) continue;
            for (const ag of getCityAnchoredGenerals(c.id)) {
                const id = ag.generalId;
                if (!isOpeningQueueGeneral(id) || !this.hasPendingFirstBattle(id)) continue;
                if (this.declinedGenerals.has(id) || !isGeneralOnStage(id)) continue;
                const army = this.armyOfGeneral(id);
                const pos = army ? army.getPosition() : { lat: c.latitude, lng: c.longitude };
                const d = me && typeof me.lat === 'number' ? PlayerQuestSystem.distKm(me, pos) : 0;
                if (best && d >= best.d) continue;
                const rec = getGeneralRecordByGeneralId(id);
                best = {
                    city: c,
                    general: { generalId: id, generalName: rec?.generalName ?? ag.generalName, portrait: rec?.portrait ?? ag.portrait },
                    d,
                };
            }
        }
        if (best) gameLog('expedition', `[玩家] 开局排队名将：最近的是 ${best.general.generalName}（${Math.round(best.d)}km）`);
        return best ? { city: best.city, general: best.general } : null;
    }

    private pickAutoCity(): City | null {
        const candidates: City[] = [];
        for (const c of this.deps.cityManager.getCities()) {
            if (!c.factionId) continue;
            const g = this.pickCityGeneralForPlayer(c.id, { requireInCity: false, preferUnvisited: true });
            if (!g) continue;
            // 🔴 [2026-10-16 主人定「剧本模式中玩家只能找登场武将」/ 2026-10-18 历史模式同口径]（乱斗恒在场，不受影响）
            if (!isGeneralOnStage(g.generalId)) continue;
            // 🔴 [2026-09-09 主人定] 不再排除「已率军在外」的武将 —— 人不在城里就去野外找他。
            //    原来这里 `if (away) continue`，于是玩家赶到城里扑空、当场换目标，反复空跑。
            // 🔴 [2026-10-18 主人定「没有5000兵，不能出征」] 武将已率军在外看该军团可否继续出征（≥5000且非撤退），在城中看城防 90% ≥ 5000；
            //    若该武将尚未触发首次历史战役，则首次找他必按历史配备兵力出征。
            // 🔴 [2026-10-26 主人令「不要设计兵最多了，改为兵5000以上随机，正好5000是出征标准」]
            //    能出征（上面这条 5000 标准）就入池，**兵力不再参与任何排名**；原「1 万门槛」「兵最多」「500 兵分档」全删。
            //    理由（主人原话）：「兵最多总是出麻烦，文化不同，兵也不同」。
            const pendingFb = this.hasPendingFirstBattle(g.generalId);
            const army = this.armyOfGeneral(g.generalId);
            const canSortie = pendingFb
                ? true
                : army
                    ? (!army.isRetreatingHome && army.getTroops() >= GameConfig.LEGION.MIN_ARMY_SIZE)
                    : (Math.floor((c.troops || 0) * 0.9) >= GameConfig.LEGION.MIN_ARMY_SIZE);
            if (!canSortie) continue;
            candidates.push(c);
        }
        if (!candidates.length) return null;

        // 🔴 [2026-10-05 主人令]「加上 62+3 建筑风格轮流」「玩家出来离哪个近就先选哪个建筑风格的城」：
        //    先按 66 类建筑风格分组，按 pickStyle62Pool 的轮换规则（每轮先最近一类，之后由东向西）取一类，只在这一类的城里挑。
        const me = this.deps.hero.getPosition();
        const pool = this.pickStyle62Pool(candidates, me);
        if (!pool.length) return null;

        // ① 🔴 [2026-10-05 主人令「优先名将」] 本类里有名将城 → 只在名将城里挑；没有 → 整类都可挑。
        const isFamousCity = (c: City): boolean => {
            const g = this.pickCityGeneralForPlayer(c.id);
            return !!g && getGeneralProfile(g.generalId)?.tier === 'famous';
        };
        const famous = pool.filter(isFamousCity);
        const tied = famous.length ? famous : pool;
        const best = tied[0];

        // ③-0 🔴 [2026-10-05 主人令「既然已经按建筑地区轮换了，就不要远游了」] **「远游」签已删除**：
        //    原先每 VOYAGE_EVERY 次寻将放一次不看距离的均匀抽签（为的是能摸到美洲），
        //    现在 66 类建筑风格挨个轮换本身就会走到每一类，再远游只会打乱轮换。
        // 🔴 [2026-09-16 主人定]「军团战败后重新寻将，不要找太近的 —— 太近的话刚打完又碰上」
        //    标志只管**战败后的这一次**寻将，取出来就清掉，否则会顺延到下一次寻将上。
        const avoidNear = this.postDefeatHunt;
        this.postDefeatHunt = false;

        // ③ 同档之间怎么挑：**最近 K 座里随机 + 排除已访问**。
        //    🔴 [2026-09-15 主人报障 → DD 分析 → 实测拍板] 前两版都被否掉了：
        //      · 全局随机：300 次寻将摸到 217 位，平均每趟 4627km —— 全浪费在路上；
        //      · 永远挑最近：摸到 **3** 位 —— 走完这趟下一座最近的还是附近那几座，原地打转；
        //      · 我自己那版「按距离加权随机 + 12 条冷却」：207 位 / 1035km，两头都不如下面这套。
        //    **排除已访问是灵魂，不是细节**：同样的随机逻辑，排除窗口取 20 只摸到 125 位，
        //    取 200 是 276 位，**永久**才是 301 位（≈ 走遍全图）。排除的都是身边去过的城，
        //    于是每走一趟就把附近摘掉一座，逼着范围一圈圈往外扩 —— 而且平均路程反而更短
        //    （永久 424km ＜ 窗口200 的 478km），不存在「永久排除会越跑越远」。
        //    实测 K=5 + 永久排除（＋当时的远游20）：摸到 295 位、平均每趟 554km —— 远游签已按主人令删除，此数是删除前的。
        //    验算脚本：scratch/_hunt_compare.ts（各方案横向对比）、scratch/_hunt_verify.ts（照抄本实现跑验收）。
        //    两者都要 node --import tsx --import ./scratch/vhook.mjs 跑（vhook 把 virtual:portrait-manifest 桩掉）。
        if (!me || typeof me.lat !== 'number') {
            return tied[Math.floor(Math.random() * tied.length)] ?? best;
        }
        // 🔴 [2026-10-05 主人令「名将改成优先，不然有的地区没有名将怎么办」]
        //    名将是**优先**、不是硬筛：这一档的名将城都去过了 → 退到**本类里**还没去过的城兜底；
        //    本类全去过，才清空重来（城会易主、武将会死，隔了一整圈再回去是合理的）。
        let fresh = tied.filter((c) => !this.visited.has(c.id));
        if (!fresh.length) {
            const inStyle = pool.filter((c) => !this.visited.has(c.id));
            if (inStyle.length) fresh = inStyle;
            else {
                for (const c of pool) {
                    this.visited.delete(c.id);
                    for (const g of getCityAnchoredGenerals(c.id)) {
                        this.visitedGenerals.delete(g.generalId);
                    }
                }
                const refamous = pool.filter(isFamousCity);
                fresh = refamous.length ? refamous : pool;
            }
        }
        // K 固定 = NEAR_K（最近五座里抽，554km，留出随机性）；「就近寻将」开关已按主人令删除。
        // 战败后这一趟：先把战场周边 POST_DEFEAT_MIN_KM 内的城整片剔掉，再照常「最近 K 座里抽」。
        // 于是落点自然落在闸外最近的那一圈（约 300~400km），既离开了刚打完的那片，也没被甩到天边。
        // 实测（scratch/_hunt_mindist.ts，430 座名将城）：第 5 近的城距离中位 312km，
        // 而 300km 闸外仍剩候选 p50=425 座、**一座「无城可选」的城都没有** —— 闸不会落空。
        // 兜底仍保留：万一某天据点分布变了导致闸外没人，就不强求，照旧用原池子，绝不卡死寻将。
        if (avoidNear) {
            const far = fresh.filter((c) => PlayerQuestSystem.distKm(
                me, { lat: c.latitude, lng: c.longitude },
            ) >= PlayerQuestSystem.POST_DEFEAT_MIN_KM);
            if (far.length) fresh = far;
        }
        const nonLocalFresh = fresh.filter((c) => PlayerQuestSystem.distKm(me, { lat: c.latitude, lng: c.longitude }) > 15);
        if (nonLocalFresh.length) fresh = nonLocalFresh;
        const K = PlayerQuestSystem.NEAR_K;
        const ranked = fresh
            .map((c) => ({ c, d: PlayerQuestSystem.distKm(me, { lat: c.latitude, lng: c.longitude }) }))
            .sort((a, b) => a.d - b.d)
            .slice(0, K);
        return ranked[Math.floor(Math.random() * ranked.length)]?.c ?? best;
    }

    /**
     * 🔴 [2026-10-25 主人令「300呀」] 远距经典战分界线（km）：武将本城→战场超过 300km，
     * 玩家就改去**接任务点**（攻城战＝被攻的城；野战＝战场），不再先跑去武将本城。
     * 与 2026-10-24「战场和出发点太远」那条旧摆位阈值同一条线。
     */
    private static readonly FIRST_BATTLE_FAR_KM = 300;
    /** 「最近 K 座里随机」的 K。摸到多少位与 K 无关（那是排除已访问决定的），K 只管每趟路程：
     *  实测 K=1→436km、3→519km、5→554km、8→649km。取 5 是在「路程短」和「别太可预测」之间。 */
    private static readonly NEAR_K = 5;
    /** 🔴 [2026-09-16 主人定] 军团战败后那一次寻将的最小距离（km）：刚打完别在原地附近再卷进去。
     *  取 300：正好是「第 5 近的名将城」的中位距离（312km），相当于把平时会抽中的那最近五座整体推到圈外；
     *  再大就超出「离开刚打完那片」的本意了。 */
    private static readonly POST_DEFEAT_MIN_KM = 300;
    /** 下一次寻将要不要避开近处（军团覆灭时置位，用掉即清）。 */
    private postDefeatHunt = false;
    /** 已拜访过的城（**永久**排除，去遍全图才清空）。这是「别困在一个圈里」的唯一机制。 */
    private readonly visited = new Set<string>();
    /** 一据点多武将：记录已拜访过的武将，只有据点内全部在场武将都已拜访过，才将该据点计入 visited。 */
    private readonly visitedGenerals = new Set<string>();
    /**
     * 刚**告辞**过的武将（🔴 2026-10-21 主人令「告辞之后换下一个人物接任务」）：
     *   剧本链（`checkAndTriggerNextBattlefield`）不再把他们当目标，免得下一拍又把玩家送回他跟前；
     *   玩家**接下任何任务**（入伍/出征/复国/经典战）即清空 —— 告辞只是这一次不接，不是永远不见。
     */
    private readonly declinedGenerals = new Set<string>();
    /** 🔴 [2026-10-05 主人令] 这一轮已经轮到过的建筑风格（67 类走完清空、重开一轮）。 */
    private readonly visitedStyles = new Set<string>();
    /** 🔴 [2026-11-10 主人令「由东向西，再加个由北向南」] 经度分带宽度（度）：同带内由北向南，跨带由东向西。 */
    private static readonly STYLE_LNG_BAND_DEG = 15;
    /** 上一次轮到的那一类的经度带与中位坐标；每轮开头置空。 */
    private lastStyleAnchor: { band: number; lat: number; lng: number } | null = null;

    /**
     * 🔴 [2026-10-05 主人令]「加上 62+3 建筑风格轮流」「玩家出来离哪个近就先选哪个建筑风格的城」
     * 🔴 [2026-10-07 主人令]「由东向西」：让玩家挨个投奔势力、挨个体验不同文化区，直至全球兜一圈。
     * 🔴 [2026-11-10 主人令]「由东向西，再加个由北向南」：按 15° 经度分带，从东向西逐带推进；
     *   同一经度带内按纬度中位数由北向南依次走，避免相近经度上南北大幅折返。
     *
     *   把候选按建筑风格分组，只把选中的那一类的城交给下面原有的链条（名将优先 → 最近 K 座）去挑。
     *   选哪一类：每轮第一次取**离玩家最近**的一类；之后按「经度带由东向西、同带内纬度由北向南」取下一类，
     *   走到最西头就从最东边还没轮到的接着走。
     *   · 某一类取不到候选（无人占 / 没锚定武将 / 兵不足 5000）就不进轮次；
     *   · 67 类全轮到过 → 清空、重开一轮（城会易主、武将会死，隔一圈再回来是合理的）；
     *   · 玩家坐标取不到 → 在本轮未轮到的类里随机点一类（绝不卡死）。
     *
     *   ⚠️ 本方法**只加「按类轮流」这一层**；类内的判据（名将 → 最近 K 座）
     *      仍在 `pickAutoCity` 里跑。
     */
    private pickStyle62Pool(candidates: City[], me: { lat: number; lng: number }): City[] {
        const byStyle = new Map<string, City[]>();
        for (const c of candidates) {
            const k = style62OfCity(c);
            if (!k) continue;
            const arr = byStyle.get(k);
            if (arr) arr.push(c);
            else byStyle.set(k, [c]);
        }
        if (!byStyle.size) return [];

        // 这一轮还没轮到过的类；全轮到过就清空重开一轮。
        let fresh = [...byStyle.keys()].filter((k) => !this.visitedStyles.has(k));
        if (!fresh.length) {
            this.visitedStyles.clear();
            this.lastStyleAnchor = null;
            fresh = [...byStyle.keys()];
        }

        // 一类的东西/南北位置 = 该类候选城经度/纬度的中位数；按 15° 经度分带
        const lngOfStyle = (k: string): number => {
            const a = byStyle.get(k)!.map((c) => c.longitude).sort((x, y) => x - y);
            return a[Math.floor(a.length / 2)];
        };
        const latOfStyle = (k: string): number => {
            const a = byStyle.get(k)!.map((c) => c.latitude).sort((x, y) => x - y);
            return a[Math.floor(a.length / 2)];
        };
        const bandOfStyle = (k: string): number =>
            Math.floor(lngOfStyle(k) / PlayerQuestSystem.STYLE_LNG_BAND_DEG);

        let picked: string;
        if (this.lastStyleAnchor !== null) {
            // 经度带由东向西（band 从大到小），同带内由北向南（lat 从大到小），再按经度由东向西兜底
            const ordered = [...fresh].sort((a, b) =>
                (bandOfStyle(b) - bandOfStyle(a))
                || (latOfStyle(b) - latOfStyle(a))
                || (lngOfStyle(b) - lngOfStyle(a)),
            );
            const last = this.lastStyleAnchor;
            picked = ordered.find((k) => {
                const b = bandOfStyle(k);
                if (b < last.band) return true;
                if (b > last.band) return false;
                const lat = latOfStyle(k);
                return lat < last.lat || (lat === last.lat && lngOfStyle(k) <= last.lng);
            }) ?? ordered[0];
        } else {
            // 每轮第一次「离哪个近就先选哪个」：一类的距离 = 该类里离玩家最近的那座城的距离。
            const distOfStyle = (k: string): number => Math.min(
                ...byStyle.get(k)!.map((c) => PlayerQuestSystem.distKm(me, { lat: c.latitude, lng: c.longitude })),
            );
            picked = fresh[Math.floor(Math.random() * fresh.length)];
            if (me && typeof me.lat === 'number') {
                picked = fresh.reduce((bestK, k) => (distOfStyle(k) < distOfStyle(bestK) ? k : bestK), fresh[0]);
            }
        }
        this.visitedStyles.add(picked);
        this.lastStyleAnchor = {
            band: bandOfStyle(picked),
            lat: latOfStyle(picked),
            lng: lngOfStyle(picked),
        };
        return byStyle.get(picked) ?? [];
    }

    /** 选定一座城后记一笔：一据点多武将时，只有该城全部在场武将都已拜访过，才将该城加入 visited。 */
    private rememberVisit(city: City, generalId?: string | null): void {
        if (generalId) {
            this.visitedGenerals.add(generalId);
        }
        const onStageGens = getCityAnchoredGenerals(city.id).filter((g) => isGeneralOnStage(g.generalId));
        if (onStageGens.length <= 1 || onStageGens.every((g) => this.visitedGenerals.has(g.generalId))) {
            this.visited.add(city.id);
        }
    }

    private onHostLost(_lastId: string): void {
        // 🔴 [2026-09-16 主人定] 军团没了 → 下一次寻将避开战场周边（见 POST_DEFEAT_MIN_KM）。
        //    置位放在这里是因为**两条覆灭路径**（PlayerHero 的战败停顿分支与军团被打光分支）
        //    都汇到这一个回调，写一处就都盖住了。
        this.postDefeatHunt = true;
        // 🔴 [2026-09-08 主人报障「军团覆灭，留在原地……不继续自动，我在面板中开着自动呢」]
        //    改前：没有任务时**只发一句提示，不 detach**。而 PlayerHero.update 的覆灭分支
        //    故意不清 hostLegionId（指望 onHostLost → finishQuest → detach 统一清场），
        //    于是「任务已成功、之后军团才覆灭」这条路上 detach 永远不来 ——
        //    玩家被钉在一支死军团上：每帧重入覆灭分支、travelToCity 因 hostLegionId 还在而拒绝，
        //    tick() 里自动模式的条件 !isAttached() 也永远不成立 → 自动不触发。
        //    现在无论有没有任务，一律先解绑；位置不动（玩家就留在军团覆灭的地方）。
        if (this.quest) {
            this.cleanupFirstBattleState(this.quest);
            this.finishQuest(false);
        } else {
            this.deps.hero.detach();
        }
    }

    private finishQuest(success: boolean, opts?: { silent?: boolean }): void {
        const q = this.quest;
        if (!q) return;
        const host = this.deps.legionManager.getLegionById(q.legionId);
        if (host && !host.isDestroyed) {
            delete (host as { isFirstBattleMarch?: boolean }).isFirstBattleMarch;
        }
        this.quest = null;
        const hero = this.deps.hero;
        // [2026-09-05 玩家] 任务成功不 detach：玩家继续跟着军团，直到军团解散才恢复自由。
        // 只有任务失败（军团解散）才 detach。
        if (!success) {
            this.clearJourneyBriefing();
            hero.resetMerit('随军任务失败');
            hero.detach();
            // 🔴 [2026-09-08 主人改口] 原先这里「战败即关闭自动模式」，主人当日又提：
            //    「不继续自动，我在面板中开着自动呢」—— 面板开着自动就该继续找下一支军团，
            //    不许代他把开关关掉。已删除自动关闭；要停自动，玩家自己在面板里取消勾选。
            //    （detach() 已解绑军团，tick() 下一帧就会重新触发 autoTravelToBestCity。）
        }
        if (success) {
            if (q.kind === 'restore') {
                hero.addMerit(600);
                this.deps.feed?.pushRestoration?.({ factionId: q.factionId, cityName: q.cityName });
                gameLog('expedition', `[玩家] 复国成功：${q.cityName} → ${q.factionName}，奖战功 600`);
            } else {
                hero.addMerit(400);
                this.deps.feed?.pushExpedition?.({ legionName: q.generalName, cityName: q.targetCityName, kind: 'success' });
                gameLog('expedition', `[玩家] 出征成功：${q.targetCityName}，奖战功 400`);
            }
        } else {
            // silent：经典战战败那一路自己已经报了「战败 + 脱离势力」，这里不再补一条「出征失败」的自相矛盾提示
            if (!opts?.silent) {
                this.deps.notify(q.kind === 'restore'
                    ? `❌ 义军解散，${q.factionName}复国失败`
                    : `❌ 出征【${q.targetCityName}】失败，军团解散`);
            }
            gameLog('expedition', `[玩家] 任务失败：${q.kind} ${q.targetCityName}`);
        }
        this.emitChange();
    }

    /** 玩家主动离队：任务作废（军团照旧由 AI 打完） */
    /**
     * 🔴 [2026-11-18 主人「跳年时主线跟着跳，跳过的场次按史实结算」] 玩家在面板上跳年（游戏内部推进时的跳年不走这里）：
     * 主线挪到该年以后的第一场，跳过的场次按史实结算据点；手上这一场（行军、会合、播报）作废，去找新一场的随行主将。
     * 战斗场面进行中不挪主线，只照旧改年份。返回最终年份（新一场的年份晚于目标年时会直接拨到那一年）。
     */
    public onUserYearJump(year: number): number {
        if (this.deps.hero.autoPlan !== 'centenarian') return year;
        if (this.deps.isScene13Active?.()) {
            this.deps.notify('战斗进行中，主线进度不变');
            return year;
        }
        if (!seekChronicleToYear(year)) return year;
        this.leaveHost({ forceAbort: true, keepMerit: true });   // 跳年＝换将不换势力，功劳留着（2026-12-02）
        this.pendingFrontGeneralId = null;
        this.clearJourneyBriefing();
        this.classicBriefing.reset();
        this.classicBriefingWaitSinceMs = null;
        this.classicBriefingWaitBudgetMs = null;
        marchTimeRecorder.reset();
        cancelChronicleOpening();
        this.chronicleNarrativeSeq++;
        this.chronicleNarrating = false;
        this.chronicleLast = null;
        this.chronicleOccupy = null;
        this.chronicleNarrativeTravel = null;
        this.narrativeBriefing.reset();
        this.chronicleMeetCityId = null;
        this.awaitingPlayerLegionId = null;
        this.awaitingArriveNotified = false;
        this.awaitingBattlefieldNotified = false;
        this.chronicleHeadingBattlefield = false;
        this.chronicleFollowMode = null;
        this.chronicleFollowStopKey = null;
        this.pendingClassicChain = null;
        this.deps.jumpToYear?.(year);   // 按新的主线进度重套据点归属
        const ev = currentChronicleEvent();
        gameLog('expedition', `[编年史] 玩家跳年 ${year}：主线挪到【${ev?.title ?? '演完'}】`);
        this.chronicleProceed();
        this.emitChange();
        return this.deps.getYear?.() ?? year;
    }

    public leaveHost(opts?: { forceAbort?: boolean; keepMerit?: boolean }): void {
        const hero = this.deps.hero;
        if (!hero.isAttached() && !this.quest && !this.awaitingPlayerLegionId) return;
        const q = this.quest;
        // 编年史／经典战／武将史实战役行军中玩家主动离队：只解绑玩家，军团继续按剧本路线进发，绝不交回普通 AI 返城
        if (!opts?.forceAbort && (q?.kind === 'first_battle' || q?.kind === 'general_event')) {
            const host = this.deps.legionManager.getLegionById(q.legionId);
            if (host && !host.isDestroyed) {
                const isChronicle = q.kind === 'first_battle' && isChronicleBattleId(q.firstBattle?.battleId);
                this.awaitingPlayerLegionId = isChronicle ? host.id : null;
                this.awaitingArriveNotified = false;
                this.awaitingBattlefieldNotified = false;
                this.chronicleHeadingBattlefield = false;
                this.chronicleFollowMode = null;
                this.chronicleFollowStopKey = null;
                if (hero.isAttached()) {
                    hero.detach();
                } else {
                    hero.cancelChase();
                    hero.cancelTravel();
                }
                const targetName = q.targetCityName || q.event?.title || '目标';
                this.deps.notify(`离队（军团继续按剧本路线进发【${targetName}】）`);
                this.emitChange();
                return;
            }
        }
        this.awaitingPlayerLegionId = null;
        this.awaitingArriveNotified = false;
        this.awaitingBattlefieldNotified = false;
        this.chronicleHeadingBattlefield = false;
        this.chronicleFollowMode = null;
        this.chronicleFollowStopKey = null;
        this.cleanupFirstBattleState(q);
        if (q) {
            const host = this.deps.legionManager.getLegionById(q.legionId);
            if (host && !host.isDestroyed) {
                delete (host as { isFirstBattleMarch?: boolean }).isFirstBattleMarch;
                delete (host as { __scriptPinned?: boolean }).__scriptPinned;
                host.scriptMarchExempt = false;
                this.deps.kickLegionAi(host.id);
            }
        }
        this.quest = null;
        if (hero.isAttached()) {
            hero.detach({ keepMerit: opts?.keepMerit });
        } else {
            hero.cancelChase();
            hero.cancelTravel();
        }
        this.deps.notify(q ? `离队，放弃任务【${q.targetCityName}】` : '离队');
        this.emitChange();
    }

    /** 直播观众竞价投靠目标：当前锁定的目标武将 ID，以及入伍成败通知（供 ViewerLive 结算或退分） */
    private preferredLiveGeneralId: string | null = null;
    private cachedLiveCandidatesKey = '';
    private cachedLiveCandidates: LiveJoinCandidate[] = [];
    public onLiveJoinResolved: ((res: { ok: boolean; factionId: string | null; generalId: string | null; reason?: string }) => void) | null = null;

    private resolveJoinCulture(generalId: string | null, fallbackCity: City | null, factionOverride?: string | null): string | null {
        const fid = factionOverride
            || (generalId ? (getGeneralRecordByGeneralId(generalId)?.factionId ?? getFactionIdOfGeneral(generalId)) : null);
        const fc = fid ? getFactionCultureAt(fid, getCurrentStageYear()) : undefined;
        if (fc) return STYLE62_SET.has(fc) ? fc : (STYLE62_ALIAS.get(fc) ?? fc);
        const homeId = generalId ? this.generalCityId(generalId) : null;
        const homeCity = homeId ? (this.deps.cityManager.getCity(homeId) ?? fallbackCity) : fallbackCity;
        return homeCity ? style62OfCity(homeCity) : null;
    }

    private recordJoinAndAttach(factionId: string, host: Army, generalId: string | null, city: City | null): void {
        const culture = this.resolveJoinCulture(generalId, city, factionId);
        this.preferredLiveGeneralId = null;
        this.cachedLiveCandidatesKey = '';
        this.cachedLiveCandidates = [];
        this.deps.hero.joinFaction(factionId, culture, true);
        this.deps.hero.attachTo(host);   // 兵模在这里按 host 实际编成学并换上
        this.onLiveJoinResolved?.({ ok: true, factionId, generalId });
    }

    /**
     * 与 isGeneralSortieReady 同判据的批量版：「武将 → 带兵军团」只建一次表（按 getArmies 顺序取第一支，
     * 与 armyOfGeneral 的 find 同一结果），供一次调用里成百上千次判定复用。
     */
    private makeSortieReadyChecker(): (city: City, generalId: string) => boolean {
        let armyByGeneral: Map<string, Army> | null = null;
        return (city, generalId) => {
            if (!isGeneralOnStage(generalId)) return false;
            if (this.hasPendingFirstBattle(generalId)) return true;
            if (!armyByGeneral) {
                armyByGeneral = new Map();
                for (const a of this.deps.legionManager.getArmies()) {
                    if (a.isDestroyed || !(a.getTroops() > 0) || a.isScriptArmy || !a.generalId) continue;
                    if (!armyByGeneral.has(a.generalId)) armyByGeneral.set(a.generalId, a);
                }
            }
            const army = armyByGeneral.get(generalId);
            if (army) return !army.isRetreatingHome && army.getTroops() >= GameConfig.LEGION.MIN_ARMY_SIZE;
            return Math.floor((city.troops || 0) * 0.9) >= GameConfig.LEGION.MIN_ARMY_SIZE;
        };
    }

    /**
     * 一遍扫出每个「势力|文化」与「势力|*」下可出征武将数（口径同 liveJoinFactionPool：
     * 有势力、有 62 文化的城；武将势力 = getFactionIdOfGeneral || 武将记录 || 城势力）。
     */
    private liveJoinPoolCounts(ready: (city: City, generalId: string) => boolean): Map<string, number> {
        const counts = new Map<string, number>();
        const bump = (k: string) => counts.set(k, (counts.get(k) ?? 0) + 1);
        for (const c of this.deps.cityManager.getCities()) {
            if (!c.factionId) continue;
            const ck = style62OfCity(c);
            if (!ck) continue;
            for (const g of getCityAnchoredGenerals(c.id)) {
                if (!ready(c, g.generalId)) continue;
                const fid = getFactionIdOfGeneral(g.generalId) || getGeneralRecordByGeneralId(g.generalId)?.factionId || c.factionId;
                bump(`${fid}|${ck}`);
                bump(`${fid}|*`);
            }
        }
        return counts;
    }

    private isGeneralSortieReady(city: City, generalId: string): boolean {
        if (!isGeneralOnStage(generalId)) return false;
        if (this.hasPendingFirstBattle(generalId)) return true;
        const army = this.armyOfGeneral(generalId);
        if (army) return !army.isRetreatingHome && army.getTroops() >= GameConfig.LEGION.MIN_ARMY_SIZE;
        return Math.floor((city.troops || 0) * 0.9) >= GameConfig.LEGION.MIN_ARMY_SIZE;
    }

    /** 某势力当前可出征的武将池（供「势力→武将随机点名」用）；culture 非空时只收该文化的据点。 */
    private liveJoinFactionPool(
        factionId: string,
        culture: string | null,
    ): Array<{ cityId: string; generalId: string; generalName: string }> {
        const pool: Array<{ cityId: string; generalId: string; generalName: string }> = [];
        for (const c of this.deps.cityManager.getCities()) {
            if (!c.factionId) continue;
            const ck = style62OfCity(c);
            if (!ck) continue;
            if (culture && ck !== culture) continue;
            for (const g of getCityAnchoredGenerals(c.id)) {
                if (!this.isGeneralSortieReady(c, g.generalId)) continue;
                const rec = getGeneralRecordByGeneralId(g.generalId);
                const fid = getFactionIdOfGeneral(g.generalId) || rec?.factionId || c.factionId;
                if (fid !== factionId) continue;
                pool.push({ cityId: c.id, generalId: g.generalId, generalName: rec?.generalName ?? g.generalName });
            }
        }
        return pool;
    }

    /** 势力随机点名：没跟过的名将 → 名将 → 没跟过的 → 全池随机。 */
    private pickRandomFactionGeneral(
        pool: Array<{ cityId: string; generalId: string; generalName: string }>,
    ): { cityId: string; generalId: string; generalName: string } | null {
        if (pool.length === 0) return null;
        const unvisitedFamous = pool.filter((x) => !this.visitedGenerals.has(x.generalId) && getGeneralProfile(x.generalId)?.tier === 'famous');
        const famousPool = pool.filter((x) => getGeneralProfile(x.generalId)?.tier === 'famous');
        const unvisitedPool = pool.filter((x) => !this.visitedGenerals.has(x.generalId));
        const bestPool = unvisitedFamous.length > 0 ? unvisitedFamous : famousPool.length > 0 ? famousPool : unvisitedPool.length > 0 ? unvisitedPool : pool;
        return bestPool[Math.floor(Math.random() * bestPool.length)];
    }

    /**
     * 离职期间可供直播观众竞价选择的投靠目标。
     * 🔴 [2026-11-07 主人令]「都是玩家只能选武将，就算选择势力，也要投靠武将」——落点永远是武将：
     *   · 斥候：选**同文化的势力**，选中后在该势力里**随机点名**一名可出征武将；
     *   · 探马：选**同文化的武将**，人是指定的；
     *   · 先锋：同文化的武将（指定）＋ **全部势力的武将（随机点名）**；
     *   · 将军及以上：**全图武将**（指定）。
     * 档次一律按**资历**（`getPeakRank`，只升不降、只有新开一局才回平民）。
     */
    public getLiveJoinCandidates(allowWhileAttached = false): LiveJoinCandidate[] {
        const hero = this.deps.hero;
        if (hero.autoPlan === 'script' || (!allowWhileAttached && (hero.isAttached() || this.quest))) {
            this.cachedLiveCandidatesKey = '';
            this.cachedLiveCandidates = [];
            return [];
        }
        const rankId = hero.getPeakRank().id;
        if (rankId === 'civilian') return [];
        const lastCulture = hero.getLastCulture();
        const factionOnly = rankId === 'scout';                      // 斥候：只能选同文化势力（武将随机）
        const sameCultureOnly = rankId === 'scout' || rankId === 'outrider';
        const globalRandom = rankId === 'vanguard';                  // 先锋：再加「全部势力·武将随机」
        if (sameCultureOnly && !lastCulture) return [];
        const cacheKey = `${rankId}|${lastCulture ?? '*'}`;
        if (this.cachedLiveCandidatesKey === cacheKey && this.cachedLiveCandidates.length > 0) {
            // 🔴 [2026-11-09 主人报「玩家离开军团就卡」] 直播面板每 300ms 调本函数；原来对缓存里**每条势力随机项**
            //    各调一次 liveJoinFactionPool（扫全部 1255 城 × 武将，每位武将再全扫军团找带兵 + 新建整条武将记录），
            //    主人局实测 ViewerLivePanel 定时器单次最长 5157ms。改为一遍扫出「势力|文化 → 可出征武将数」，
            //    逐项查表；判定条件与 liveJoinFactionPool(...).length > 0 完全相同。
            const ready = this.makeSortieReadyChecker();
            let poolCounts: Map<string, number> | null = null;
            const stillValid = this.cachedLiveCandidates.filter((item) => {
                if (item.randomPick) {
                    poolCounts ??= this.liveJoinPoolCounts(ready);
                    const culture = item.randomScope === 'sameCulture' ? item.culture : null;
                    return (poolCounts.get(`${item.factionId}|${culture || '*'}`) ?? 0) > 0;
                }
                const c = this.deps.cityManager.getCity(item.cityId);
                return !!c && ready(c, item.generalId);
            });
            if (stillValid.length > 0) return stillValid;
        }
        const me = hero.getPosition();
        type Raw = {
            kind: 'faction' | 'general';
            randomPick: boolean;
            randomScope: 'sameCulture' | 'any';
            id: string;
            label: string;
            cityId: string;
            cityName: string;
            generalId: string;
            generalName: string;
            factionId: string;
            factionName: string;
            culture: string;
            distKm: number;
            famous: boolean;
        };
        const all: Raw[] = [];
        const readyAll = this.makeSortieReadyChecker();   // 同判据批量版（军团表只建一次）
        for (const c of this.deps.cityManager.getCities()) {
            if (!c.factionId) continue;
            const ck = style62OfCity(c);
            if (!ck) continue;
            const d = me && Number.isFinite(me.lat)
                ? PlayerQuestSystem.distKm(me, { lat: c.latitude, lng: c.longitude })
                : 0;
            for (const g of getCityAnchoredGenerals(c.id)) {
                if (!readyAll(c, g.generalId)) continue;
                const rec = getGeneralRecordByGeneralId(g.generalId);
                const factionId = getFactionIdOfGeneral(g.generalId) || rec?.factionId || c.factionId;
                const factionName = this.deps.cityManager.getFactionName(factionId) || factionId;
                const generalName = rec?.generalName ?? g.generalName;
                const famous = getGeneralProfile(g.generalId)?.tier === 'famous';
                all.push({
                    kind: 'general',
                    randomPick: false,
                    randomScope: 'any',
                    id: g.generalId,
                    label: generalName,
                    cityId: c.id,
                    cityName: c.name,
                    generalId: g.generalId,
                    generalName,
                    factionId,
                    factionName,
                    culture: ck,
                    distKm: Math.round(d),
                    famous,
                });
            }
        }
        const inCulture = lastCulture ? all.filter((r) => r.culture === lastCulture) : [];

        // 势力级条目：一条势力一条（选中后随机点名）。
        // 斥候＝同文化势力；先锋＝同文化势力（继承斥候）＋同文化以外的全部势力。
        const factionEntry = (factionId: string, members: Raw[], scope: 'sameCulture' | 'any'): Raw => {
            const head = members[0];
            return {
                kind: 'faction',
                randomPick: true,
                randomScope: scope,
                id: factionId,
                label: head.factionName,
                cityId: head.cityId,
                cityName: head.cityName,
                generalId: '',
                generalName: '',
                factionId,
                factionName: head.factionName,
                culture: head.culture,
                distKm: Math.min(...members.map((m) => m.distKm)),
                famous: members.some((m) => m.famous),
            };
        };
        const groupByFaction = (list: Raw[], scope: 'sameCulture' | 'any'): Raw[] => {
            const map = new Map<string, Raw[]>();
            for (const r of list) {
                const arr = map.get(r.factionId);
                if (arr) arr.push(r); else map.set(r.factionId, [r]);
            }
            return [...map.entries()].map(([fid, members]) => factionEntry(fid, members, scope));
        };

        let pickedRaw: Raw[];
        if (factionOnly) {
            pickedRaw = groupByFaction(inCulture, 'sameCulture');
        } else if (globalRandom) {
            // 先锋「拥有以上能力」：同文化武将（指定，上一阶的）+ 同文化势力（随机点名）+ 全势力（随机点名）
            const otherFactions = lastCulture ? all.filter((r) => r.culture !== lastCulture) : all;
            pickedRaw = [
                ...inCulture,
                ...groupByFaction(inCulture, 'sameCulture'),
                ...groupByFaction(otherFactions, 'any'),
            ];
        } else {
            pickedRaw = sameCultureOnly ? inCulture : all;
        }

        const factionGenCount = new Map<string, number>();
        for (const r of all) factionGenCount.set(r.factionId, (factionGenCount.get(r.factionId) ?? 0) + 1);
        // 同文化优先 → 武将多的势力优先（势力级）→ 名将优先 → 距离近优先
        pickedRaw.sort((a, b) => {
            if (lastCulture) {
                const aSame = a.culture === lastCulture;
                const bSame = b.culture === lastCulture;
                if (aSame !== bSame) return aSame ? -1 : 1;
            }
            if (a.kind === 'faction' && b.kind === 'faction') {
                const diffCnt = (factionGenCount.get(b.factionId) ?? 0) - (factionGenCount.get(a.factionId) ?? 0);
                if (diffCnt !== 0) return diffCnt;
            }
            if (a.famous !== b.famous) return a.famous ? -1 : 1;
            return a.distKm - b.distKm;
        });
        const seen = new Set<string>();
        const picked: LiveJoinCandidate[] = [];
        for (const item of pickedRaw) {
            const key = `${item.kind}:${item.id}`;
            if (seen.has(key) || !item.id) continue;
            seen.add(key);
            const { famous: _f, ...rest } = item;
            picked.push({ ...rest, index: picked.length + 1 });
        }
        this.cachedLiveCandidatesKey = cacheKey;
        this.cachedLiveCandidates = picked;
        return picked;
    }

    /** 执行观众竞价选中的投靠目标（立即改道前往该同文化势力/武将；若在战略地图已随军未开战，出更高价可改投） */
    public applyLiveJoinChoice(target: number | string): { ok: true; candidate: LiveJoinCandidate } | { ok: false; reason: string } {
        const hero = this.deps.hero;
        if (hero.autoPlan !== 'melee') {
            return { ok: false, reason: '历史推演中不受理控将口令，乱斗模式可竞拍选将' };
        }
        const rankId = hero.getPeakRank().id;
        if (rankId === 'civilian') {
            return { ok: false, reason: '平民阶段尚不能自选投靠，升为斥候后开放' };
        }
        if ((rankId === 'scout' || rankId === 'outrider') && !hero.getLastCulture()) {
            return { ok: false, reason: '尚未记录上一次效忠文化，先完成首次入伍离职后开放' };
        }
        const q = typeof target === 'string' ? target.trim() : '';
        if (q) this.cachedLiveCandidatesKey = '';
        const candidates = this.getLiveJoinCandidates(true);
        if (candidates.length === 0) {
            return { ok: false, reason: '当前暂无满五千兵可出征的目标' };
        }
        const matchQuery = (c: { label: string; factionName: string; generalName: string }) =>
            c.label === q || c.factionName === q || c.generalName === q;
        const matchFuzzy = (c: { label: string; factionName: string; generalName: string }) =>
            c.label.includes(q) || c.factionName.includes(q) || c.generalName.includes(q);
        const chosen = typeof target === 'number'
            ? candidates.find((c) => c.index === target)
            : candidates.find(matchQuery) ?? candidates.find(matchFuzzy);
        if (!chosen) {
            return {
                ok: false,
                reason: typeof target === 'number'
                    ? `请从 1~${candidates.length} 号候选中选择`
                    : `当前可出征名单中未找到「${q}」，请核对名字或发「投编号」`,
            };
        }
        // 🔴 [2026-11-07 主人令] 选势力＝在该势力里随机点名一名可出征武将；
        //    斥候只点同文化的据点里的武将，先锋点该势力任意武将。
        let targetCityId = chosen.cityId;
        let targetGeneralId = chosen.generalId;
        let targetGeneralName = chosen.generalName;
        if (chosen.kind === 'faction' || chosen.randomPick) {
            const culture = chosen.randomScope === 'sameCulture' ? chosen.culture : null;
            const pool = this.liveJoinFactionPool(chosen.factionId, culture);
            const rnd = this.pickRandomFactionGeneral(pool);
            if (rnd) {
                targetCityId = rnd.cityId;
                targetGeneralId = rnd.generalId;
                targetGeneralName = rnd.generalName;
            }
        }
        const city = this.deps.cityManager.getCity(targetCityId);
        if (!city || !this.isGeneralSortieReady(city, targetGeneralId)) {
            this.cachedLiveCandidatesKey = '';
            return { ok: false, reason: '该目标刚刚兵力不足或已离场，请改选其他目标' };
        }
        // 若此前已在某势力随军（或有在途追赶任务）且当前未在交战，高价竞拍改投时先脱离原军团再奔赴新目标
        if (hero.isAttached() || this.quest || this.awaitingPlayerLegionId) {
            this.leaveHost({ forceAbort: true });
        }
        const finalCandidate: LiveJoinCandidate = {
            ...chosen,
            cityId: city.id,
            cityName: city.name,
            generalId: targetGeneralId,
            generalName: targetGeneralName,
        };
        if (this.routeToJoinGeneral(city, targetGeneralId, targetGeneralName)) {
            return { ok: true, candidate: finalCandidate };
        }
        return { ok: false, reason: '当前位置无路可达该目标，未扣积分' };
    }

    /** 改道前往投奔指定武将：有在外军团就追军团，有经典战前线就去前线，否则去武将所在据点。成功返回 true。 */
    private routeToJoinGeneral(city: City, generalId: string, generalName: string): boolean {
        const hero = this.deps.hero;
        this.releaseDialoguePinnedArmy();
        this.deps.closeDialogue();
        this.preferredLiveGeneralId = generalId;
        this.chaseCityId = null;
        this.pendingFrontGeneralId = null;

        const army = this.armyOfGeneral(generalId);
        if (army) {
            this.chaseCityId = city.id;
            if (hero.travelToArmy(army.id, generalName)) return true;
            this.chaseCityId = null;
        }
        const front = this.firstBattleFrontSpot(generalId);
        if (front) {
            this.pendingFrontGeneralId = generalId;
            const ok = front.kind === 'city'
                ? hero.travelToCity(front.cityId, false, { allowNoGeneral: true })
                : hero.travelToPoint(
                    { lat: front.lat, lng: front.lng },
                    front.label,
                    () => this.onArriveFirstBattleFront(generalId),
                );
            if (ok) return true;
            this.pendingFrontGeneralId = null;
        }
        if (hero.travelToCity(city.id, false, { allowNoGeneral: true })) return true;
        this.preferredLiveGeneralId = null;
        return false;
    }

    /**
     * 🔴 [2026-11-04 主人令「在玩家面板中添加投奔，然后可以输入武将，直接投奔这个武将」]
     *    主人在顶部玩家面板输入武将名，直接改道投奔：不受资历（官职）与文化范围限制，全图武将都可选。
     *    先全名精确匹配，再包含匹配；在场且能出征（满五千兵）才行。若正随军（未开战），先离队再奔赴。
     */
    public joinGeneralByName(name: string): { ok: true; generalName: string; cityName: string } | { ok: false; reason: string } {
        const hero = this.deps.hero;
        const q = name.trim();
        if (!q) return { ok: false, reason: '请输入武将名' };
        if (hero.autoPlan === 'script') return { ok: false, reason: '剧本模式按史实推进，乱斗或历史模式可投奔' };
        if (hero.getHostLegion()?.getIsInCombat()) return { ok: false, reason: '所随军团正在交战，战后再投奔' };

        type Hit = { city: City; generalId: string; generalName: string; exact: boolean; ready: boolean };
        const hits: Hit[] = [];
        for (const c of this.deps.cityManager.getCities()) {
            for (const g of getCityAnchoredGenerals(c.id)) {
                const gName = getGeneralRecordByGeneralId(g.generalId)?.generalName ?? g.generalName;
                if (!gName || !gName.includes(q)) continue;
                hits.push({ city: c, generalId: g.generalId, generalName: gName, exact: gName === q, ready: this.isGeneralSortieReady(c, g.generalId) });
            }
        }
        if (hits.length === 0) return { ok: false, reason: `没有找到武将「${q}」` };
        const pool = hits.some((h) => h.exact) ? hits.filter((h) => h.exact) : hits;
        const ready = pool.filter((h) => h.ready);
        if (ready.length === 0) {
            const h = pool[0];
            return { ok: false, reason: isGeneralOnStage(h.generalId) ? `${h.generalName}兵力不足五千，暂不能出征` : `${h.generalName}当前不在场` };
        }
        // 同名多处：离玩家最近的优先
        const me = hero.getPosition();
        if (me && Number.isFinite(me.lat)) {
            ready.sort((a, b) =>
                PlayerQuestSystem.distKm(me, { lat: a.city.latitude, lng: a.city.longitude })
                - PlayerQuestSystem.distKm(me, { lat: b.city.latitude, lng: b.city.longitude }));
        }
        const pick = ready[0];
        if (hero.isAttached() || this.quest || this.awaitingPlayerLegionId) this.leaveHost({ forceAbort: true });
        // 观众竞价选的目标还没入伍就被主人改投：当场退回那位观众的积分（不然入伍成功会被算成他竞价成功）
        if (this.preferredLiveGeneralId) {
            const overriddenId = this.preferredLiveGeneralId;
            this.preferredLiveGeneralId = null;
            this.onLiveJoinResolved?.({ ok: false, factionId: null, generalId: overriddenId, reason: '主播已改投其他武将，积分已退回' });
        }
        // 🔴 [2026-11-04 主人令「先点休息，然后再选武将投奔，投奔后休息不恢复到自动」]
        //    主人先点休息停下来再输名字；投奔一出发就切回自动（环球/航行到了据点也不谈事，同样切回）。
        //    setPlayMode 会掐掉旧行程，所以必须在改道之前切。
        if (hero.playMode !== 'auto') hero.setPlayMode('auto');
        if (!this.routeToJoinGeneral(pick.city, pick.generalId, pick.generalName)) {
            return { ok: false, reason: `当前位置无路可达${pick.generalName}` };
        }
        this.emitChange();
        return { ok: true, generalName: pick.generalName, cityName: pick.city.name };
    }

    public clearForRestore(): void {
        this.releaseDialoguePinnedArmy();
        this.preferredLiveGeneralId = null;
        this.cachedLiveCandidatesKey = '';
        this.cachedLiveCandidates = [];
        this.cleanupFirstBattleState(this.quest);
        this.quest = null;
        this.declinedGenerals.clear();      // 读档 = 这一轮「告辞过谁」作废
        this.pendingFrontGeneralId = null;
        clearCompletedFirstBattles();
        this.clearJourneyBriefing();
        this.briefedBattlefields.clear();   // 读档后重走的场次照常播报
        this.classicBriefing.reset();        // 经典战战略播报同理
        this.classicBriefingWaitSinceMs = null;
        this.classicBriefingWaitBudgetMs = null;
        marchTimeRecorder.reset();
        cancelChronicleOpening();
        this.chronicleNarrativeSeq++;
        this.chronicleNarrating = false;
        this.chronicleLast = null;
        this.chronicleOccupy = null;
        this.chronicleNarrativeTravel = null;
        this.narrativeBriefing.reset();
        this.chronicleMeetCityId = null;
        this.awaitingPlayerLegionId = null;
        this.awaitingArriveNotified = false;
        this.awaitingBattlefieldNotified = false;
        this.chronicleHeadingBattlefield = false;
        this.chronicleFollowMode = null;
        this.chronicleFollowStopKey = null;
        this.pendingClassicChain = null;     // 排了期的连战也一并清掉（读档／换局）
        this.emitChange();
    }

    public dispose(): void {
        if (this.timer != null) window.clearInterval(this.timer);
        this.timer = null;
        this.clearJourneyBriefing();
    }
}
