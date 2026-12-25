/**
 * 战争编年史 · 数据契约（2026-11-12）
 *
 * 上游真源：`剧本模式/01_事件与故事/战争事件编年史_全二十四卷_前550至1870年_2526场纯史实引擎全库.json`（由 tools/chronicle/import-mainline.mts 导入）
 * 生成器：`tools/chronicle/import.py`（读 xlsx ＋ 游戏库索引 → 本目录 ChronicleSegmentNN.ts）
 * 校验器：`scratch/_chronicle_verify.mts`
 *
 * 口径（见 `docs/02-design/systems/编年史自动推进-设计方案-2026-11-12.md` §2.1）：
 *  - 三段名字：lead（史书主角，可缺库）/ battle（能打的武将，必须在库）/ camera（镜头跟谁）。
 *  - 「关联经典战ID」是候选清单，不是战斗顺序；去重与攻守由导入器按 `battleSteps` 落定。
 *  - 缺库主角一律写 `MISSING:<当期名>`，绝不误绑现库同名异代武将。
 */

/** battle：本事件有可打的经典战；operation：只有叙事推进 */
export type ChronicleKind = 'battle' | 'operation';

/** 战役四类属性：野战 / 攻城 / 守城 / 海战（按史写死，禁运行时按海滩/海陆坐标猜测） */
export type ChronicleBattleCategory = '野战' | '攻城' | '守城' | '海战';

/** 事件内的一场仗（同一事件可含多场，按 order 先后） */
export interface ChronicleBattleStep {
    /** 事件内顺序，从 1 起 */
    order: number;
    /** 现有经典战 id（GeneralFirstBattles / GeneralExtraClassicBattles） */
    battleId: string;
    /** 本棒主角在这一战站哪边 */
    role: 'attacker' | 'defender';
    /** 这一战的名称（取自经典战表，审计用，不上屏） */
    label: string;
    /** event：本事件只念事件的战术段；battle：本战有自己的战术段 */
    briefing: 'event' | 'battle';
}

/** 古典地名 → 运行时锚点（锚点可缺，缺了记 MISSING 清单） */
export interface ChroniclePlace {
    /** 播报/上屏用的古典地名（真源原文） */
    name: string;
    /** 已有据点 id */
    cityId?: string;
    /** 已有战场 id */
    battlefieldId?: string;
    /** 坐标（战斗事件取自经典战表） */
    lat?: number;
    lng?: number;
    /** 地名未定位：待补（见导入审计的「地名待定位」清单） */
    anchorMissing?: boolean;
}

export interface ChronicleEvent {
    /** chron_01_01_01 */
    id: string;
    /** 1..16 */
    segment: number;
    /** 1..117；「第N→M棒」记起始棒 N */
    baton: number;
    /** 交接事件：本事件开始时的主角 → 结束时接棒的主角 */
    relay?: { from?: string; to?: string };
    /** 年份（公元前为负） */
    year: number;
    /** 春0 夏1 秋2 冬3 */
    season: 0 | 1 | 2 | 3;
    /** 同年排序（缺省按表内原顺序） */
    month?: number;
    kind: ChronicleKind;
    /** 事件类型原文（野战＋攻城…），只作审计 */
    rawType: string;
    title: string;
    place: ChroniclePlace;
    /** 史书主角：镜头跟着谁（可缺库，写 MISSING:<当期名>） */
    leadGeneralId: string;
    /** 实际出镜/带兵：优先本事件第一场仗的 generalId，否则 lead，否则留空 */
    cameraGeneralId?: string;
    /** 敌方武将 id（表内可解析者） */
    enemyGeneralIds?: string[];
    /** 敌方势力 id（取自经典战表） */
    enemyFactionId?: string;
    battles: ChronicleBattleStep[];
    /**
     * 亚历山大剧本场景（原文，如「亚历山大剧本第12场」）。
     * 这些仗在 `HISTORICAL_EVENT_SCRIPT` 里有坐标与攻守，但还不是经典战条目；
     * 等阶段四生成为经典战条目后，本条清空、battles 填上 battleId。
     */
    scriptScene?: string;
    /** 战略播报（赶路/转场念），一段一屏 */
    strategic: string[];
    /** 战术播报（开战/落地念） */
    tactical: string[];
    /** 史料出处 */
    source: string;
    sourceUrl?: string;
    /** 导入标注（AI 改名、防误绑、待补等原文摘录） */
    note?: string;
    /** 类型是「野战/攻城…」但库里没有可打战斗数据（缺数据，不是缺文案） */
    pendingBattle?: boolean;
}

export interface ChronicleSegment {
    id: number;
    title: string;
    fromYear: number;
    toYear: number;
    status: 'draft' | 'ready' | 'playable';
    events: readonly ChronicleEvent[];
}

/**
 * 🔴 [2026-11-13] 编年史主线事件（新版）：由 `tools/chronicle/import-mainline.mts`
 * 从「编年史 json（唯一真源）＋ 导演编排表 `ChronicleDirectorScript.ts`」合成，禁手改。
 */
/**
 * 🔴 [2026-11-22 主人「长行军的每一屏可以在经过某个据点时再播」] 战略播报的**逐屏挂点**：
 *   `strategic[i]` 与 `strategicAnchors[i]` 一一对应，军团走到该处才念这一屏。
 *   由全库字段 `战略锚点` 导入（分号分隔，屏数必须与战略播报段数相同）。
 */
export interface ChronicleStrategicAnchor {
    /** depart＝出发据点开拔即念；city＝史载途经据点；field＝本场战场（末屏）；even＝按折线里程均分（运行时补坐标） */
    kind: 'depart' | 'city' | 'field' | 'even';
    /** kind=city 时的据点名（核校用） */
    name?: string;
    /** 指定从开拔起第几次经过同一据点。 */
    passage?: number;
    /** depart/city/field 的坐标；even 留空 */
    lat?: number;
    lng?: number;
}

export interface ChronicleMainlineEvent {
    /** 编年史 json 事件 ID（evt_0001） */
    id: string;
    baton: number | string;
    year: number;
    /** 春0 夏1 秋2 冬3 */
    season: 0 | 1 | 2 | 3;
    title: string;
    kind: 'battle' | 'narrative';
    /** 战役四类属性：野战 / 攻城 / 守城 / 海战（按史写死） */
    battleCategory?: ChronicleBattleCategory;
    place: { name: string; lat: number; lng: number };
    /** 随行主将 */
    leadGeneralId: string;
    /**
     * 🔴 [2026-11-27 R2.3] 战役级随行势力覆盖（易帜）；不填＝档案势力。
     * 运行时／导入与 `battle.leadFactionId` 同步写入。
     */
    leadFactionId?: string;
    /** kind=battle 时的战斗参数（经典战管线格式，battleId＝`chron:<事件ID>`） */
    battle?: import('../GeneralFirstBattles').GeneralFirstBattle;
    /** 史载胜方（按史，不按游戏胜负） */
    winner?: 'attacker' | 'defender' | 'draw';
    /** 🔴 [2026-12-01 主人令「温泉关改为平局」] 战术模式按平局打：六计效果两边都 1.0（不走胜方 1.9 / 败方 0.1）、无绝地反击；史载胜方、兵力、播报照旧 */
    tacticalDraw?: true;
    /** 衔接播报：上一场战术播报之后、本场战略播报之前念（取自衔接播报 json，按「上一场→本场」成对匹配） */
    bridge?: string[];
    strategic: string[];
    /** 🔴 [2026-11-22] 战略播报逐屏挂点（与 strategic 同序同长）；缺省＝按时间连念（现行口径） */
    strategicAnchors?: ChronicleStrategicAnchor[];
    tactical: string[];
    source: string;
    /** 所属章幕（2026-11-16 起主线 7 幕 63 章）；first＝本章第一场，actFirst＝本幕第一场 */
    chapter?: { no: number; title: string; act: number; actTitle: string; first: boolean; actFirst: boolean };
    /** 史实战场特殊天气（常规晴朗省略；143 场特殊天气由 GG 标注导入） */
    weatherKind?: import('../../world/environment/weatherCatalog').WeatherKind | null;
    /** 史实明确夜战 / 夜袭 / 夜渡突袭（125 场） */
    isNightBattle?: boolean;
    /**
     * 🔴 [2026-11-26] 换将也从上一个战场出发（导演表 `fromPrevField: true` 导入）
     * 同将连战绝不断开；`restart` 字段已永久废除。
     */
    fromPrevField?: true;
    /**
     * 🔴 [2026-12-02 主人「所有叙事事件必须有行军」] kind=narrative 的行军：与 battle 内同名字段同义。
     * 军团自 chronicleFrom（同将续行则自上一战场）沿 routeVia／routeFinalLeg 开到 place，念完改旗 chronicleOccupyAfter，再推进主线。
     */
    chronicleFrom?: string;
    routeVia?: import('../GeneralFirstBattles').GeneralFirstBattle['routeVia'];
    routeFinalLeg?: import('../GeneralFirstBattles').GeneralFirstBattle['routeFinalLeg'];
    chronicleOccupyAfter?: { cityId: string; after: string };
    /** 🔴 [2026-12-02] 这一场收场即该势力灭亡，此后它的据点一律归文化（见 ChronicleDirector.chronicleOwnershipAt） */
    factionEndsAfter?: string;
    /**
     * 🔴 [2026-12-10 主人定] 战略层战争时长（季数）。有史载跨季围城等则填；缺省＝1 季（15 游戏秒）。
     * 计时从战略交战开始起，满时长按史载胜负结算占城，不进战术 Scene13。
     */
    warDurationSeasons?: number;
}

/** 章幕序号转中文数字（1–99）：1→一、10→十、21→二十一 */
export function toChineseNumeral(n: number): string {
    const D = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    if (n < 10) return D[n];
    const t = Math.floor(n / 10), u = n % 10;
    return `${t === 1 ? '' : D[t]}十${u ? D[u] : ''}`;
}

/** 缺库主角判定 */
export function isMissingLead(generalId: string): boolean {
    return !generalId || generalId.startsWith('MISSING:');
}

/** 缺库主角的当期刊名（MISSING:哈尔帕古斯 → 哈尔帕古斯） */
export function missingLeadName(generalId: string): string {
    return isMissingLead(generalId) ? generalId.replace(/^MISSING:/, '') : '';
}
