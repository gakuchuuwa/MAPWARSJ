/**
 * YouTube 单平台直播互动。
 * - 晋级赛和乱斗：弹幕只收出兵，发 1 帮攻方、发 2 帮守方，花一个兵符出五百人，规则见 TOKEN_CAP。
 *   🔴 [2026-12-28 主人「可以，先把晋级赛的出兵搬进乱斗」] 改名、投奔、选目标、换立绘、公侯国王皇帝那些口令和乱斗的押注已全部撤掉。
 * - 历史模式、即时战斗的史实战役：用积分押注。
 *   YouTube 不给观众名单，在场只能认在聊天里说过话的人（不说话的看客发不了）。
 * - 真钱（Super Chat / Super Sticker）先放一边：只照原样记账并致谢，不换积分、不换兵符。
 * - 🔴 [2026-12-25 主人令「观众不能放技能」] 哪种模式观众都不能放计，六计只由武将自己放。
 */
import type { GameApp } from '../app/GameApp';
import type { ViewerTroop } from '../ui/scene13/Scene13Types';
import { speechAnnouncer } from '../audio/SpeechAnnouncer';
import { getBlockedLiveNames, hydrateBlockedLiveNames } from './LiveNameModeration';
import { isBlankRebelFaction } from '../data/RebelFaction';
import { getFactionIdOfGeneral } from '../data/FactionGenerals';
import { isMeleeWorld } from '../events/meleeRandomOwners';

/**
 * 🔴 [2026-11-07 主人令「积分筹码不要滥用，要给新人多一点机会，要让老玩家消耗更多，不要通胀」]
 *    积分库存封顶 40（原 9999）：老观众攒到这儿就不再涨，通胀被硬压住。
 */
export const ORDER_CAP = 40;
const PRESENT_MS = 20 * 60_000;
/** 在场发分：每隔这么久，在场的人各 +PRESENCE_PAY（原 2 分钟 → 5 分钟：光挂着不该比说话更值钱） */
const PRESENCE_PAY_MS = 5 * 60_000;
const PRESENCE_PAY = 1;
/** 发言参与加分冷却：每隔这么久在聊天室发言可得 +1 积分（原 1 分钟 → 3 分钟：一分钟一分等于一分钟一计） */
const CHAT_EARN_GAP_MS = 3 * 60_000;
/**
 * 🔴 [2026-11-07 主人令「不要通胀」] **每天**靠发言/在场/点赞/订阅/在线新高能挣的积分上限。
 *    新人礼包（首次来、每天回来）不计入；点赞订阅这些真实互动照给，但也算在这 15 分里。
 */
const DAILY_EARN_CAP = 15;
/** 战术模式战斗满这么久结束时，在场全员 +1 积分（过滤 10 秒非战术略过战） */
const TACTICAL_BATTLE_REWARD_MIN_MS = 30_000;
/** 战术战奖励的冷却：一局几分钟，每局都给等于每局白送一分（原每局都发） */
const TACTICAL_REWARD_GAP_MS = 10 * 60_000;
/** 第一次在本频道说话送的分（原 3 → 5：新来的人一句「押1 5」就够押一把） */
const NEWCOMER_BONUS = 5;
/** 每天第一次说话送的分（老观众隔天回来） */
const RETURN_BONUS = 2;
/** 订阅涨 1，在场每人加几分、几个兵符 */
const SUB_BONUS = 3;
const GOAL_BONUS_MAX = 3;
const HANDLED_CAP = 5000;
const TICK_MS = 250;
const STORE_KEY = 'mapwar-live-wallet';
const NAME_MAX = 6;
const STALE_BATTLE_CHAT_GRACE_MS = 2000;

const TRAD_TO_SIMP: Record<string, string> = {
    勝: '胜', 敵: '敌', 並: '并', 併: '并', 敗: '败', 戰: '战', 選: '选', 號: '号',
    莊: '庄', 閒: '闲', 註: '注',
};
function normalizeCommand(text: string): string {
    return text.normalize('NFKC').trim().replace(/[勝敵並併敗戰選號莊閒註]/g, (c) => TRAD_TO_SIMP[c] ?? c);
}

/** 队名和助阵话里常见的繁体字，两行逐字对应 */
const TROOP_TRAD = '國漢遼東羅馬蘭爾維亞奧齊趙韓陳劉吳衛魯寧涼閩鮮順龜茲孫貴黃贊盧納華聖騎團條薩倫達貝賽諾寶劍烏蘇滿離發幫贏勝選衝沖軍隊號鐵兒臺龍萬豐鄭馮閻張楊蔣羣貢圖門麗鶻';
const TROOP_SIMP = '国汉辽东罗马兰尔维亚奥齐赵韩陈刘吴卫鲁宁凉闽鲜顺龟兹孙贵黄赞卢纳华圣骑团条萨伦达贝赛诺宝剑乌苏满离发帮赢胜选冲冲军队号铁儿台龙万丰郑冯阎张杨蒋群贡图门丽鹘';
const TROOP_CHEER = /^(?:国|军|队|方|号)?[\s\p{P}]*(?:加油|冲|必胜|必赢|威武|无敌|最强|出兵|助阵|go)/iu;
/** 队名开头认得出几个字：全名，或去掉「帝国」「汗国」这类后缀仍有两个字的简称 */
function troopNameLen(text: string, team: string): number {
    const core = team.replace(/(?:共和国|苏丹国|公国|王国|汗国|帝国|王朝|联盟|国)$/, '');
    return text.startsWith(team) ? team.length : core.length > 1 && text.startsWith(core) ? core.length : 0;
}
/**
 * 弹幕给哪队出兵：认「1」「111」「1 加油」「发 1」「支持蜀汉」「蜀汉加油」。
 * 出错要白花一个兵符、本场还不能改投，所以问句、贬义、带别的数字、拿不准的都不认。
 */
export function parseTroopCommand(word: string, teams: readonly [string, string]): '1' | '2' | null {
    const text = word.replace(/:[\w-]+:/g, ' ').replace(/./gsu, c => TROOP_SIMP[TROOP_TRAD.indexOf(c)] ?? c).replace(/^["'“”‘’「」『』【】\s]+/, '');
    if (text === '一' || text === '二') return text === '一' ? '1' : '2';
    if (/[?吗呢谁啥怎哪几输败不没别弱菜]|什么|垃圾/.test(teams.reduce((t, name) => t.replace(name, ''), text))) return null;
    const verb = text.match(/^我?们?(?:支持|支援|助阵|助战|助|帮|挺|站|选|投|发|给)\s*/)?.[0] ?? '', rest = text.slice(verb.length);
    const digit = rest.match(/^([12])(?:\s*\1)*/);
    if (digit) {
        const tail = rest.slice(digit[0].length).replace(/\s6{2,}|6{3,}/g, '');
        const ok = !/\d/.test(tail) && (!/\p{L}/u.test(tail) || TROOP_CHEER.test(tail) || troopNameLen(tail.trimStart(), teams[digit[1] === '1' ? 0 : 1]) > 0);
        return ok ? digit[1] as '1' | '2' : null;
    }
    const [a, b] = teams.map(team => {
        const n = troopNameLen(rest, team), after = rest.slice(n);
        // 单字队名后面须断开，免得「支持夏天」当成助夏
        const called = verb && !/^[发给]/.test(verb) && (n > 1 || /^[国军队朝]?(?!\p{L})/u.test(after));
        return n && (called || TROOP_CHEER.test(after)) ? n : 0;
    });
    return a === b ? null : a > b ? '1' : '2';
}

/**
 * 即时战斗（`?quickbattle=1`）＝只有战术模式的观战局（入口同 `app/UnattendedStream.isQuickBattleMode`）。
 */
function quickBattleModeOn(): boolean {
    return new URLSearchParams(window.location.search).has('quickbattle');
}

/**
 * 🔴 [2026-11-07 主人定·战术模式「乱入者 VS 维序者」统一积分押注] 历史模式和即时战斗的史实战役用，只用「积分」（orders）一本账。
 *    不显眼展示「庄/闲/和」，界面与播报统一使用「乱入者 / 维序者 / 平局」；
 *    底层赔率沿用百家乐数学：押乱入者 1 赔 0.95、押维序者 1 赔 1、押平局 1 赔 8（平局时退还乱入者与维序者本金）。
 * 晋级赛和乱斗不收押注，只用兵符出兵，规则见 TOKEN_CAP。
 */
export type BetSide = 'att' | 'def' | 'draw';
export const BET_BANKER_MULT = 0.95;
export const BET_PLAYER_MULT = 1;
export const BET_TIE_MULT = 8;
/** 单场每位观众累计押注上限（防刷分通胀） */
export const BET_MAX_PER_BATTLE = 20;
/** 每局开窗时把快输光的人（<3分）补足到 3 积分 */
export const BET_START_CHIPS = 3;
/**
 * 兵符（与积分分开的一本账），晋级赛和乱斗通用：发 1／发 2 花一个，给那队出一队五百人。
 * 每天第一次说话补到 TOKEN_CAP；在场每 TOKEN_PRESENCE_MS 补一个，点赞订阅也补，都到 TOKEN_CAP 为止。
 * 出的那队赢了兵符归还，输了收走，没来得及上阵不收 ⇒ 赢了也不会变多，不通胀。
 */
export const TOKEN_CAP = 10;
const TOKEN_PRESENCE_MS = 10 * 60_000;
/** 每人每场最多出几队（2026-12-27 主人令「改为10队」）。🔴 [2026-12-24 主人「比的就是观众多了支持谁」] 两边各收多少队不设上限，只管一个人别顶一群人 */
const TROOPS_PER_VIEWER = 10;
export const BET_SIDE_NAMES: Readonly<Record<BetSide, string>> = { att: '乱入者', def: '维序者', draw: '平局' };
/** 快速对决开战后最多再押多少秒（战斗计时含开场 9 秒列阵）；有人阵亡就提前截止 */
export const DUEL_BET_CLOSE_SEC = 30;

/** 下注口令：押1 5 / 押乱 5 / 押2 5 / 押维 5 / 押平 3（不写数目＝1） */
export function parseBetCommand(word: string): { side: BetSide; amount: number } | null {
    const m = word.match(/^(?:押|下注|买)\s*(乱入者|乱入|乱|维序者|维序|维|攻|庄|守|闲|和|平局|平|[12])\s*([1-9]\d*)?$/);
    if (!m) return null;
    const k = m[1];
    const side: BetSide = (k === '1' || k.startsWith('乱') || k === '攻' || k === '庄') ? 'att'
        : (k === '2' || k.startsWith('维') || k === '守' || k === '闲') ? 'def' : 'draw';
    const amount = m[2] !== undefined ? Number(m[2]) : 1;
    if (!Number.isSafeInteger(amount) || amount <= 0) return null;
    return { side, amount };
}

/** 常见直播聊天机器人：它们在聊天里发消息，但不是观众 */
const CHAT_BOT_NAMES = new Set(['nightbot', 'streamlabs', 'streamelements', 'moobot', 'fossabot', 'wizebot']);
export function isChatBot(raw: string | undefined | null): boolean {
    return CHAT_BOT_NAMES.has(String(raw ?? '').normalize('NFKC').trim().replace(/^@/, '').toLowerCase());
}

export function cleanViewerName(raw: string | undefined | null): string {
    const s = String(raw ?? '').normalize('NFKC')
        .replace(/(?:https?:\/\/|www\.)\S+/gi, '')
        .replace(/\S+\.(?:com|net|org|cn|io|me|gg|tv|top|xyz)\b\S*/gi, '')
        .replace(/\d{5,}/g, '')
        .replace(/\p{C}/gu, '')
        .replace(/\s+/g, ' ')
        .trim();
    const chars = Array.from(s);
    if (chars.length === 0) return '观众';
    return chars.length > NAME_MAX ? `${chars.slice(0, NAME_MAX).join('')}…` : s;
}

export interface YouTubePayment {
    amountMicros: string;
    currency: string;
    display: string;
    kind: 'Super Chat' | 'Super Sticker';
}
export interface YouTubeLiveEvent {
    id: string;
    platform: 'youtube';
    uid: string;
    viewer: string;
    text: string;
    publishedAt: string;
    payment?: YouTubePayment;
}
export interface ExperimentalSupportStats {
    count: number;
    totalCents: number;
    lastDonor: string;
    lastWhat: string;
}
export interface LiveCommandRecord {
    seq: number;
    eventId: string;
    uid: string;
    viewer: string;
    commandType:
        | 'troop'
        | 'bet';
    params: string;
    pointsBid: number;
    publishedAtMs: number;
    receivedAtMs: number;
    sessionId: string;
    battleId: number;
    status: 'queued' | 'executed' | 'rejected' | 'refunded';
    reason?: string;
}
export interface ViewerLedger {
    version: 1;
    revision?: number;
    day: string;
    wallets: Record<string, { name: string; cents: number }>;
    /** seen：最近一次说话（刷新页面后在场不断）；day：最近一次说话是哪天（每天第一次来送分）；earned/earnDay：当天已挣的分（每日上限） */
    orders: Record<string, { name: string; n: number; seen?: number; day?: string; earned?: number; earnDay?: string }>;
    handled: string[];
    sides?: [string, 0 | 1][];
    blockedNames?: string[];
    experimentalSupport?: ExperimentalSupportStats;
    /** 兵符（第二本账，与 orders 分开）：n 含本场已出、还没分胜负的；day＝最近一次补满是哪天 */
    chips?: Record<string, { name: string; n: number; day?: string }>;
}

interface OrderAcct {
    name: string;
    n: number;
    seen: number;
    lastEarn: number;
    /** 最近一次说话的日期（today() 格式）；空＝还没在聊天里说过话 */
    day: string;
    /** 当天靠发言/在场/点赞等挣到的分（每日上限用） */
    earned?: number;
    /** earned 是哪天的（跨天清零） */
    earnDay?: string;
}
const CN_NUM = ['零', '一', '两', '三', '四', '五', '六'];

const USD_RATE: Record<string, number> = {
    USD: 1, CNY: 0.14, TWD: 0.031, HKD: 0.128, CAD: 0.73, AUD: 0.66,
    SGD: 0.74, MYR: 0.21, EUR: 1.08, GBP: 1.27, JPY: 0.0067, KRW: 0.00073,
};
/**
 * 在线新高的里程碑：10 人以下每多 1 人算一档，50 人以下每 5 人一档，再往上每 10 人一档。
 * 🔴 [2026-10-27] 新频道常年只有个位数观众，原先固定「每 5 人一档」在 2~4 人的直播间永远触发不了。
 */
function viewerPeakMilestone(n: number): number {
    if (n < 10) return n;
    if (n < 50) return Math.floor(n / 5) * 5;
    return Math.floor(n / 10) * 10;
}

export function youTubePaymentCents(payment: YouTubePayment): number {
    const micros = Number(payment.amountMicros);
    const rate = USD_RATE[payment.currency.toUpperCase()];
    if (!Number.isSafeInteger(micros) || micros <= 0 || rate === undefined) return 0;
    return Math.max(0, Math.round(micros / 10_000 * rate));
}

export class ViewerLive {
    private sides = new Map<string, 0 | 1>();
    private orders = new Map<string, OrderAcct>();
    private lastChatEarnAt = new Map<string, number>();
    private wallets = new Map<string, { name: string; cents: number }>();
    private handled = new Set<string>();
    private commandSeq = 0;
    private revision = 0;
    private readonly sessionId = `live-${Date.now()}`;
    private battleId = 0;
    private battleStartedAtMs = 0;
    private lastBattleEndedAtMs = 0;
    /** 上一次发「战术战结束在场 +1」的时刻（10 分钟冷却，防每局白送） */
    private lastTacticalRewardAt = 0;
    /** 本页是不是即时战斗观战局（构造时看一次 URL，免得每 tick 解析） */
    private readonly duel = quickBattleModeOn();
    /**
     * 正在收援兵的两队名字（1 号＝攻方，2 号＝守方）。晋级赛由 QuickBattle 设，从选人画面起就收；
     * 乱斗开战时自己设（见 beginMeleeRound），打完收场清掉，这一场不收援兵的也是 null。
     */
    private teams: [string, string] | null = null;
    /** 本场观众出的兵，按报名先后；每场开窗清空 */
    private troops: ViewerTroop[] = [];
    /** 画面提示条上轮着亮的观众回执；until 为 0 是还没亮过 */
    private troopNotices: { text: string; until: number }[] = [];
    /** 兵符（见 TOKEN_CAP） */
    private chips = new Map<string, { name: string; n: number; day: string }>();
    // ── 下注（用积分）──
    /** 本局下注窗口是否还开着（战术模式：开局 9 秒列阵期；快速对决：选人画面起，到开战后第一人阵亡或满 DUEL_BET_CLOSE_SEC 秒） */
    private betOpen = false;
    /** 本局三门的注额合计，仅用于播报与面板 */
    private betStakes: [number, number, number] = [0, 0, 0];
    /** 本局每人押了什么（uid → 注单，可多笔累加） */
    private bets = new Map<string, { name: string; side: BetSide; amount: number }[]>();
    private wasActive = false;
    private day = '';
    private log: string[] = [];
    private recentCommands: LiveCommandRecord[] = [];
    private experimentalSupport: ExperimentalSupportStats = { count: 0, totalCents: 0, lastDonor: '', lastWhat: '' };
    private likeMax = -1;
    private subMax = -1;
    private viewerPeak = -1;
    private viewerPeakMilestone = 0;
    private likeProg = 0;
    private likeTotal = 0;
    private subTotal = 0;
    private viewers = 0;
    private lastPresencePayAt = Date.now();
    public onLedgerChange: ((ledger: ViewerLedger) => void) | null = null;
    /** 这一页是不是唯一记账页（由 YouTubeOfficialBridge 接上）；在场发分只在记账页做 */
    public isAccountingPage: () => boolean = () => true;
    public platformStatus = '';
    public ytStatus = '';
    public lastChatAt = 0;

    constructor(private readonly app: GameApp) {
        this.load();
        window.setInterval(() => this.tick(), TICK_MS);
    }

    public getRevision(): number { return this.revision; }
    public getRecentCommands(): readonly LiveCommandRecord[] { return this.recentCommands; }

    /** 普通聊天刷新在场；晋级赛和乱斗只收出兵，历史模式和史实战役暂时还收押注。 */
    public onChat(
        viewer: string,
        text: string,
        paid = false,
        uid?: string,
        meta?: { eventId?: string; publishedAtMs?: number; staleForBattle?: boolean },
    ): string {
        this.syncBattleLifecycle();
        const name = cleanViewerName(viewer);
        const id = uid || viewer.trim() || '观众';
        const now = Date.now();
        const eventId = meta?.eventId || `local:${++this.commandSeq}`;
        const pubMs = meta?.publishedAtMs && Number.isFinite(meta.publishedAtMs) ? meta.publishedAtMs : now;
        let word = normalizeCommand(text);
        const isNewViewer = !this.orders.has(id);
        const acc = this.acct(id, name);
        acc.seen = now;
        // 送分在口令之前：新来的人第一句就押注也够分；老观众每满 3 分钟发言参与再 +1 分
        const troopMode = this.troopMode();
        this.welcome(id, name, acc, isNewViewer);
        const lastChatEarn = this.lastChatEarnAt.get(id) ?? 0;
        if (!troopMode && now - lastChatEarn >= CHAT_EARN_GAP_MS) {
            this.lastChatEarnAt.set(id, now);
            this.addOrders(id, name, 1);
            this.save();
        }
        if (paid) {
            this.onPayment(id, name, 100, '测试打赏');
        }

        // 晋级赛和乱斗只收出兵：发 1／发 2 或给队伍加油就出一队兵，不收押注，也没有别的口令
        if (troopMode) {
            this.topUpTokens(id, name);
            const choice = parseTroopCommand(word, this.teams ?? ['攻方', '守方']);
            if (choice) return this.handleTroop(id, name, choice, eventId, pubMs);
            if (word === '兵符' || word === '积分' || word === '查分') return this.tellTroop(`${name} 还有 ${this.tokensLeft(id)} 个兵符`);
            if (/^(?:押|下注|买)/.test(word)) {
                return this.tellTroop(`${name}：这里不押分，${this.campHint()}`);
            }
            return '';
        }

        // 0. 查自己的积分（统一只用积分一本账）
        if (word === '积分' || word === '查分') {
            return this.note(`${name} 现有 ${acc.n} 积分`);
        }

        // 0.5 押注（开局 9 秒窗口：押1/押乱、押2/押维、押平；统一用积分，战术局通用，不控将）
        const betCmd = parseBetCommand(word);
        if (betCmd) {
            return this.handleBetCommand(id, name, betCmd.side, betCmd.amount, eventId, pubMs);
        }
        if (/^(?:押|下注|买)\s*\S*$/.test(word)) {
            const c1 = this.campLabel('1'), c2 = this.campLabel('2');
            return this.note(`${name}：押注写法「押1 5」（${c1}）/「押2 5」（${c2}）/「押平 2」（单场上限 ${BET_MAX_PER_BATTLE} 分）`);
        }

        // 发「1 / 2」＝以后默认站到那一边
        if (/^(?:投|选)?\s*(?:1|2|乱入者|乱入|乱|维序者|维序|维)$/.test(word)) {
            const choice: '1' | '2' = /^(?:投|选)?\s*(?:1|乱)/.test(word) ? '1' : '2';
            this.setViewerCampChoice(id, choice);
            return this.note(`${name} 已成为【${this.campLabel(choice)}】（投一次以后都是）`);
        }
        return '';
    }

    /** Super Chat 先放一边：只记账和致谢，不换积分。 */
    public onPayment(uid: string, viewer: string, cents: number, what: string): void {
        const name = cleanViewerName(viewer);
        this.acct(uid, name).seen = Date.now();
        const safeCents = Number.isFinite(cents) && cents > 0 ? Math.floor(cents) : 0;
        if (safeCents > 0) this.credit(uid, name, safeCents);
        this.experimentalSupport = {
            count: this.experimentalSupport.count + 1,
            totalCents: this.experimentalSupport.totalCents + safeCents,
            lastDonor: name,
            lastWhat: what,
        };
        this.save();
        this.note(`感谢 ${name} 的 ${what}`);
    }

    /** 官方事件幂等入口：付款只记账，并对跨场迟到的战术口令做场次隔离。 */
    public handleYouTubeEvent(event: YouTubeLiveEvent): void {
        if (!event.id || this.handled.has(event.id)) return;
        // 聊天机器人（Nightbot 定时发玩法）不是观众：不算在场、不发分、不认口令
        if (isChatBot(event.viewer)) {
            this.handled.add(event.id);
            return;
        }
        this.syncBattleLifecycle();
        const name = cleanViewerName(event.viewer);
        if (event.payment) {
            const cents = youTubePaymentCents(event.payment);
            this.onPayment(event.uid, name, cents, `${event.payment.kind} ${event.payment.display}`.trim());
        }
        const pubMs = Date.parse(event.publishedAt);
        const staleForBattle = this.battleOn()
            && Number.isFinite(pubMs)
            && this.lastBattleEndedAtMs > 0
            && pubMs < this.lastBattleEndedAtMs - STALE_BATTLE_CHAT_GRACE_MS;
        if (event.text) {
            this.onChat(name, event.text, false, event.uid, {
                eventId: event.id,
                publishedAtMs: Number.isFinite(pubMs) ? pubMs : Date.now(),
                staleForBattle,
            });
        }
        this.handled.add(event.id);
        if (this.handled.size > HANDLED_CAP) this.handled = new Set([...this.handled].slice(-HANDLED_CAP));
        this.save();
    }

    public onViewers(n: number): void {
        if (!Number.isFinite(n) || n < 0) return;
        const total = Math.floor(n);
        this.viewers = total;
        if (this.viewerPeak < 0) {
            this.viewerPeak = total;
            this.viewerPeakMilestone = viewerPeakMilestone(total);
            return;
        }
        if (total <= this.viewerPeak) return;
        this.viewerPeak = total;
        const nextMilestone = viewerPeakMilestone(total);
        if (nextMilestone <= this.viewerPeakMilestone || nextMilestone <= 0) return;
        this.viewerPeakMilestone = nextMilestone;
        const k = this.grantPresent(1);
        this.note(`本场在线人数突破 ${nextMilestone}（新高 ${total}）！在场 ${k} 人各 +1 ${this.pointName()}`);
    }

    public onLikeTotal(total: number): void {
        if (!Number.isFinite(total) || total < 0) return;
        this.likeTotal = total;
        if (this.likeMax < 0) { this.likeMax = total; return; }
        if (total <= this.likeMax) return;
        const d = total - this.likeMax;
        this.likeMax = total;
        this.addLikes(d);
    }

    public onSubTotal(total: number): void {
        if (!Number.isFinite(total) || total < 0) return;
        this.subTotal = total;
        if (this.subMax < 0) { this.subMax = total; return; }
        if (total <= this.subMax) return;
        const d = total - this.subMax;
        this.subMax = total;
        const each = Math.min(d, GOAL_BONUS_MAX) * SUB_BONUS;
        const k = this.grantPresent(each);
        this.note(`订阅涨到 ${total}！在场 ${k} 人各 +${each} ${this.pointName()}`);
        speechAnnouncer.announceViewerThanks(`感谢新入营的将士，在场每人加${CN_NUM[each] ?? each}${this.troopMode() ? '个兵符' : '积分'}`);
    }

    public resetGoals(): void {
        this.likeMax = -1;
        this.subMax = -1;
        this.viewerPeak = -1;
        this.viewerPeakMilestone = 0;
        this.likeProg = 0;
        this.likeTotal = 0;
    }

    public snapshot(): {
        on: boolean; names: [string, string]; counts: [number, number];
        log: string[]; platform: string;
        goal: { likes: number; likeProg: number; likeStep: number; subs: number; viewers: number; present: number };
        top: { name: string; n: number }[];
        yt: string;
        lastChatAgo: number;
        experimental: ExperimentalSupportStats;
        /** 晋级赛、乱斗：弹幕只收出兵 */
        troopMode: boolean;
        /** 战术模式 9 秒选阵/押注状态（乱入者 VS 维序者 / 平局）；teams＝正在收援兵的两队名字 */
        bet: {
            open: boolean;
            remainSec: number;
            stakes: [number, number, number];
            teams: [string, string] | null;
            /** 两边本场各出了几队观众兵 */
            troops: [number, number];
        };
    } {
        // 排行只排在场的人（10 分钟内说过话）：不让几天前来过的人一直占着榜
        const presentCut = Date.now() - PRESENT_MS;
        const top = [...this.orders.values()]
            .filter((a) => a.seen > presentCut && (a.n > 0 || a.lastEarn > 0))
            .sort((x, y) => (y.n - x.n) || (y.lastEarn - x.lastEarn))
            .slice(0, 6)
            .map((a) => ({ name: a.name, n: a.n }));
        const pSide: 0 | 1 = this.playerSideInBattle() ?? 0;
        const kSide: 0 | 1 = (1 - pSide) as 0 | 1;
        let a = 0, d = 0;
        const countIds = new Set<string>(this.presentIds().map(([id]) => id));
        for (const id of this.sides.keys()) countIds.add(id);
        for (const id of countIds) {
            if (this.viewerCampChoice(id) === '1') a++;
            else d++;
        }
        const deployRem = Math.ceil(this.war()?.getDeployRemainingSec?.() ?? 0);
        return {
            on: this.battleOn(),
            names: [this.sideName(pSide), this.sideName(kSide)],
            counts: [a, d],
            log: [...this.log],
            platform: this.platformStatus,
            goal: {
                likes: this.likeTotal, likeProg: this.likeProg, likeStep: this.likeStep(),
                subs: this.subTotal, viewers: this.viewers, present: this.presentIds().length,
            },
            top,
            yt: this.ytStatus,
            lastChatAgo: this.lastChatAt > 0 ? Math.floor((Date.now() - this.lastChatAt) / 1000) : -1,
            experimental: { ...this.experimentalSupport },
            troopMode: this.troopMode(),
            bet: {
                open: this.betOpen,
                remainSec: deployRem,
                stakes: [...this.betStakes] as [number, number, number],
                teams: this.teams ? [this.teams[0], this.teams[1]] : null,
                troops: this.troopCounts(),
            },
        };
    }

    private recordCmd(
        eventId: string,
        uid: string,
        viewer: string,
        commandType: LiveCommandRecord['commandType'],
        params: string,
        pointsBid: number,
        publishedAtMs: number,
        receivedAtMs: number,
        status: LiveCommandRecord['status'],
        reason?: string,
    ): void {
        this.recentCommands.push({
            seq: ++this.commandSeq,
            eventId,
            uid,
            viewer,
            commandType,
            params,
            pointsBid,
            publishedAtMs,
            receivedAtMs,
            sessionId: this.sessionId,
            battleId: this.battleId,
            status,
            ...(reason ? { reason } : {}),
        });
        if (this.recentCommands.length > 50) this.recentCommands.shift();
    }

    private war(): any {
        if (this.app.scene13War?.isActive?.()) return this.app.scene13War;
        if ((this.app as any).navalWar?.isActive?.()) return (this.app as any).navalWar;
        return this.app.scene13War;
    }
    private battleOn(): boolean { return this.war()?.isActive?.() === true; }
    private playerSideInBattle(): 0 | 1 | null {
        const w = this.war();
        if (!w || !this.battleOn()) return null;
        if (typeof w.getPlayerSide === 'function') return w.getPlayerSide();
        return w.hasPlayerHero?.() ? 0 : null;
    }
    /** 1(乱入者) / 2(维序者) 映射到本场战术模式的 0(攻方) / 1(守方) */
    private repSideOfChoice(choice: '1' | '2'): 0 | 1 {
        const pSide: 0 | 1 = this.playerSideInBattle() ?? 0;
        return choice === '1' ? pSide : ((1 - pSide) as 0 | 1);
    }
    /** 本场战术模式的 0(攻方) / 1(守方) 对应的是乱入者还是维序者（晋级赛为两队势力名） */
    private repNameOfSide(side: 0 | 1): string {
        const pSide: 0 | 1 = this.playerSideInBattle() ?? 0;
        return this.campLabel(side === pSide ? '1' : '2');
    }
    /** 阵营名：晋级赛用本场两队势力名，其余用乱入者／维序者 */
    private campLabel(choice: '1' | '2'): string {
        if (this.teams) return this.teams[choice === '1' ? 0 : 1];
        return choice === '1' ? '乱入者' : '维序者';
    }
    private betLabel(side: BetSide): string {
        return BET_SIDE_NAMES[side];
    }
    /** 乱斗（主角随军出征，经典战、海战也在内） */
    private melee(): boolean { return !this.duel && isMeleeWorld() && !this.app.playerHero?.isTourMode?.(); }
    /** 弹幕只收出兵的模式：晋级赛和乱斗。🔴 [2026-12-28 主人「可以，先把晋级赛的出兵搬进乱斗」] 改名、投奔、选目标、官职那些口令和乱斗的押注一并撤掉 */
    private troopMode(): boolean { return !!this.teams || this.melee(); }

    /** 晋级赛把下一场两队势力名交过来；离开晋级赛或打完冠军传 null */
    public setDuelTeams(names: readonly [string, string] | null): void {
        const next: [string, string] | null = names ? [names[0], names[1]] : null;
        if (next?.[0] === this.teams?.[0] && next?.[1] === this.teams?.[1]) return;
        this.teams = next;
        this.resetTroops();
    }
    /** 新观众进场念的一句口令 */
    public campHint(): string {
        if (this.teams) return `发 1 给${this.teams[0]}出兵，发 2 给${this.teams[1]}出兵`;
        return this.melee() ? '开战后发 1 帮攻方出兵，发 2 帮守方出兵' : '发 1 加入乱入者，发 2 加入维序者';
    }
    private sideName(side: 0 | 1): string {
        return `${side === 0 ? '攻方' : '守方'}${this.sideFaction(side)}`;
    }
    private sideFaction(side: 0 | 1): string {
        const fid = this.war()?.sideDisplayFactionId?.(side);
        return (fid ? this.app.cityManager?.getFactionName(fid) : '') || '';
    }
    private note(msg: string): string {
        if (this.log[this.log.length - 1] !== msg) {
            this.log.push(msg);
            if (this.log.length > 8) this.log.shift();
        }
        return msg;
    }
    private acct(id: string, name: string): OrderAcct {
        this.rollDay();
        let a = this.orders.get(id);
        if (!a) {
            a = { name, n: 0, seen: 0, lastEarn: 0, day: '', earned: 0, earnDay: '' };
            this.orders.set(id, a);
        }
        a.name = name;
        return a;
    }
    /** 第一次在本频道说话送 NEWCOMER_BONUS；之后每天第一次说话送 RETURN_BONUS（老观众隔天回来的理由） */
    private welcome(id: string, name: string, a: OrderAcct, isNew: boolean): void {
        const t = this.today();
        if (a.day === t) return;
        a.day = t;
        this.lastChatEarnAt.set(id, Date.now());
        if (this.troopMode()) { this.save(); return; }   // 领的是兵符，见 topUpTokens
        const bonus = isNew ? NEWCOMER_BONUS : RETURN_BONUS;
        this.addGift(id, name, bonus);   // 礼包不计每日上限：新人进门就能玩
        this.note(isNew ? `欢迎 ${name} 入营，送 ${bonus} 积分` : `${name} 今日回营，送 ${bonus} 积分`);
        this.save();
    }
    /** 礼包加分：绕开每日上限（首次来 / 每天回来），但库存照样封在 ORDER_CAP */
    private addGift(id: string, name: string, n: number): void {
        const a = this.acct(id, name);
        a.n = Math.max(a.n, Math.min(ORDER_CAP, a.n + n));
        a.lastEarn = Date.now();
    }
    /** 在场发分：每 PRESENCE_PAY_MS 一次，只在唯一记账页发（别的页面拿到的是账本副本） */
    private payPresence(): void {
        const now = Date.now();
        const gap = this.troopMode() ? TOKEN_PRESENCE_MS : PRESENCE_PAY_MS;
        if (now - this.lastPresencePayAt < gap) return;
        this.lastPresencePayAt = now;
        if (!this.isAccountingPage() || this.presentIds().length === 0) return;
        const k = this.grantPresent(PRESENCE_PAY);
        this.note(`在场 ${k} 人各 +${PRESENCE_PAY} ${this.pointName()}（每 ${gap / 60_000} 分钟）`);
    }
    /**
     * 观众所属阵营（持久化在 `this.sides`：1＝乱入者，0 或未设置＝维序者）：
     * 🔴 [2026-11-07 主人定「把观众默认改为维序者，除非投1，才能成为乱入者，而且不用次次投，投一次，以后都是」]
     */
    private viewerCampChoice(id: string): '1' | '2' {
        return this.sides.get(id) === 1 ? '1' : '2';
    }
    private setViewerCampChoice(id: string, choice: '1' | '2'): void {
        this.sides.set(id, choice === '1' ? 1 : 0);
        this.save();
    }

    // ── 出兵（晋级赛、乱斗同一套）──
    private pointName(): string { return this.troopMode() ? '兵符' : '积分'; }
    private tokenAcct(id: string, name: string): { name: string; n: number; day: string } {
        let c = this.chips.get(id);
        if (!c) this.chips.set(id, c = { name, n: 0, day: '' });
        c.name = name;
        return c;
    }
    /** 每天第一次说话：不够 TOKEN_CAP 的补到 TOKEN_CAP，不累加 */
    private topUpTokens(id: string, name: string): void {
        const c = this.tokenAcct(id, name), t = this.today();
        if (c.day === t) return;
        c.day = t;
        c.n = TOKEN_CAP;
        this.note(`${name} 领到 ${TOKEN_CAP} 个兵符，${this.campHint()}`);
        this.save();
    }
    private addTokens(id: string, name: string, n: number): void {
        const c = this.tokenAcct(id, name);
        c.n = Math.min(TOKEN_CAP, c.n + n);
    }
    /** 手上还能用的兵符＝总数减去本场已经出的 */
    private tokensLeft(id: string): number {
        return Math.max(0, (this.chips.get(id)?.n ?? 0) - this.troops.filter(t => t.uid === id).length);
    }
    private troopCounts(): [number, number] {
        const n: [number, number] = [0, 0];
        for (const t of this.troops) n[t.side]++;
        return n;
    }
    private resetTroops(): void {
        this.troops = [];
    }
    /** 弹幕收得到吗。本页模拟的弹幕也算 */
    public chatOn(): boolean {
        return this.platformStatus.includes('已连接') || this.troops.length > 0 || this.troopNotices.length > 0;
    }
    /** 本方还没上阵的，按报名先后 */
    private troopsWaiting(side: 0 | 1): ViewerTroop[] {
        return this.troops.filter(t => t.side === side && !t.deployed);
    }
    /** 大厅和战场上的观众提示条用。open＝现在就收援兵；乱斗没在打仗时只有回执可亮，没有回执就返回 null */
    public troopBoard(): { names: [string, string]; counts: [number, number]; notice: string; open: boolean } | null {
        if (!this.troopMode()) return null;
        const now = Date.now();
        while (this.troopNotices[0]?.until && this.troopNotices[0].until <= now) this.troopNotices.shift();
        const top = this.troopNotices[0];
        if (top && !top.until) top.until = now + (this.troopNotices.length > 1 ? 2500 : 6000);
        const open = !!this.teams && (this.duel || this.viewerBattle() === 'open'), notice = top?.text ?? '';
        return open || notice ? { names: this.teams ? [this.teams[0], this.teams[1]] : ['', ''], counts: this.troopCounts(), notice, open } : null;
    }
    /** 回执除了进底栏，也在画面提示条上亮一下，发弹幕的人看得见 */
    private tellTroop(text: string): string {
        this.troopNotices.push({ text, until: 0 });
        if (this.troopNotices.length > 6) this.troopNotices.shift();
        return this.note(text);
    }

    private viewerBattle(): 'open' | 'over' | null { return this.app.scene13War?.viewerBattle?.() ?? null; }

    private handleTroop(id: string, name: string, choice: '1' | '2', eventId: string, pubMs: number): string {
        const side: 0 | 1 = choice === '1' ? 0 : 1;
        const team = this.campLabel(choice), now = Date.now();
        const mine = this.troops.filter(t => t.uid === id), battle = this.viewerBattle();
        const why = !this.teams ? (this.battleOn() ? (this.app.scene13War?.isActive?.() ? '这一场照史书打，不收援兵' : '海战不收援兵') + '，等下一场陆战再发' : '眼下没在打仗，开战后再发')
            : this.lastBattleEndedAtMs > 0 && pubMs < this.lastBattleEndedAtMs ? '上一场已经打完，这一场请重新发'
            : battle === 'over' ? '这一场刚打完，等下一场再发'
            : mine.some(t => t.side !== side) ? `本场已经给${this.campLabel(choice === '1' ? '2' : '1')}出过兵，不能两边都出`
                : mine.length >= TROOPS_PER_VIEWER ? `每人每场最多出 ${TROOPS_PER_VIEWER} 队`
                    : this.tokensLeft(id) <= 0 ? '兵符用完了，在场每 10 分钟补一个' : '';
        if (why) {
            this.recordCmd(eventId, id, name, 'troop', team, 1, pubMs, now, 'rejected', why);
            return this.tellTroop(`${name}：${why}`);
        }
        const ahead = this.troopsWaiting(side).length;
        const when = battle !== 'open' ? '开战就上阵' : ahead ? `前面还有 ${ahead} 队，依次上阵` : '即刻上阵';
        this.troops.push({ uid: id, viewer: name, side, deployed: false, kills: 0 });
        this.recordCmd(eventId, id, name, 'troop', team, 1, pubMs, now, 'queued');
        return this.tellTroop(`${name} 领兵五百助${team}，${when}，还剩 ${this.tokensLeft(id)} 个兵符`);
    }

    /** 战场来领观众兵：站得下几队领几队，领走就算上阵 */
    private takeTroops(side: 0 | 1, max: number): ViewerTroop[] {
        const go = this.troopsWaiting(side).slice(0, max);
        for (const t of go) t.deployed = true;
        if (go.length && this.teams) this.note(`${go.slice(0, 3).map(t => t.viewer).join('、')}${go.length > 3 ? ` 等 ${go.length} 队` : ''} 的兵已为【${this.teams[side]}】上阵`);
        return go;
    }

    /** 分出胜负：输的那队收走已上阵的兵符；赢的、没上阵的、重赛的都还在手上 */
    private settleTroops(winner: 0 | 1 | null): void {
        const out = this.troops.filter(t => t.deployed);
        if (winner !== null) {
            for (const t of out) {
                if (t.side === winner) continue;
                const c = this.tokenAcct(t.uid, t.viewer);
                c.n = Math.max(0, c.n - 1);
            }
        }
        if (out.length && this.teams) {
            const best = out.reduce((a, b) => (b.kills > a.kills ? b : a));
            if (!this.duel) this.troopNotices = [];   // 乱斗收场只停几秒，战果先亮
            this.tellTroop((winner === null ? `${this.duel ? '本场重赛' : '这一场没分胜负'}，兵符全部归还` : `${this.teams[winner]}胜，助阵的兵符归还`)
                + (best.kills > 0 ? `，${best.viewer} 的兵斩敌最多，${best.kills} 人` : ''));
        }
        this.resetTroops();
        this.save();
    }

    // ── 押注（统一只用「积分」orders 一本账：乱入者 VS 维序者 / 平局） ──
    /**
     * 每局开窗（进入战术模式开场 9 秒选阵/押注窗口，或快速对决选人期）：清掉上一局注单。
     * 🔴 [2026-11-07 主人定·统一积分一本账] 只给在场积分不足 3 分的人保底补足到 3 积分，有余粮的老观众不补，杜绝刷分通胀。
     */
    public beginBetRound(): void {
        if (this.teams) {
            this.betOpen = false;
            this.resetTroops();
            this.openTroopSource();
            this.note(`⚔️ ${this.teams[0]} VS ${this.teams[1]}（${this.campHint()}）`);
            return;
        }
        this.betOpen = true;
        this.betStakes = [0, 0, 0];
        this.bets.clear();
        if (this.isAccountingPage()) {
            for (const [id, name] of this.presentIds()) {
                const a = this.acct(id, name);
                if (a.n < BET_START_CHIPS) a.n = BET_START_CHIPS;
            }
        }
        this.save();
        const c1 = this.campLabel('1'), c2 = this.campLabel('2');
        this.note(`⚔️ ${c1} VS ${c2}（${this.duel ? '押注到开战见血为止' : '9秒押注'}：发「押1 分」「押2 分」「押平 分」）`);
    }

    private openTroopSource(): void {
        const w = this.app.scene13War;
        if (w) w.viewerTroopSource = { waiting: f => this.troopsWaiting(f).length, take: (f, max) => this.takeTroops(f, max) };
    }

    /** 乱斗开战：普通陆战打出两队名字、开始收援兵；经典战、海战不收 */
    private beginMeleeRound(): void {
        this.resetTroops();
        this.teams = this.viewerBattle() === 'open' ? this.meleeTeams() : null;
        if (!this.teams) return;
        this.openTroopSource();
        this.note(`⚔️ ${this.teams[0]} VS ${this.teams[1]}（${this.campHint()}）`);
    }

    /**
     * 乱斗双方怎么称呼：势力名；无主的城叫某某守军。
     * 守将是随城归了新主的降将时也叫某某守军：武将牌写的是他本家（萨曼），这里写城主（花剌子模）会对不上。
     */
    private meleeTeams(): [string, string] {
        const raw = this.app.scene13War?.getMeleeLive?.();
        const [a, b] = ([0, 1] as const).map(f => {
            const id = raw?.factionIds[f];
            const turncoat = f === 1 && !!raw?.cityId && raw.lineup[1].some(g => { const home = getFactionIdOfGeneral(g); return !!home && !isBlankRebelFaction(home) && home !== id; });
            const name = id && !turncoat && !isBlankRebelFaction(id) ? this.app.cityManager?.getFactionName(id) : '';
            if (name && name !== '未知势力' && name !== id) return name;
            const city = f === 1 && raw?.cityId ? this.app.cityManager?.getCity(raw.cityId)?.name : '';
            return city ? `${city}守军` : f === 0 ? '攻方' : '守方';
        });
        return a === b ? [`攻方${a}`, `守方${b}`] : [a, b];
    }

    /** 封盘（战术模式 9 秒列阵结束；快速对决见 tick）：之后不再接注 */
    public sealBetRound(): void {
        if (!this.betOpen) return;
        this.betOpen = false;
        const [a, d, t] = this.betStakes;
        this.save();
        if (a + d + t <= 0) return;
        const c1 = this.campLabel('1'), c2 = this.campLabel('2');
        this.note(`押注截止：${c1} ${a} / ${c2} ${d} / 平局 ${t} 积分`);
        speechAnnouncer.announceViewerNotice(`押注截止，${c1}${a}分，${c2}${d}分，平局${t}分`);
    }

    /** 下注窗口是否开着（面板用） */
    public isBetOpen(): boolean { return this.betOpen; }
    public getBetStakes(): [number, number, number] { return [...this.betStakes] as [number, number, number]; }
    /** 即时战斗大厅押注条用：下注开着时给两边名字与注额；没开返回 null */
    public betBoard(): { names: [string, string]; stakes: [number, number, number] } | null {
        if (!this.betOpen) return null;
        return { names: [this.campLabel('1'), this.campLabel('2')], stakes: this.getBetStakes() };
    }

    private handleBetCommand(
        id: string, name: string, side: BetSide, amount: number, eventId: string, pubMs: number,
    ): string {
        const now = Date.now();
        const sideName = this.betLabel(side);
        const closedWhen = this.duel ? '本场' : '开局9秒';
        if (!this.betOpen) {
            this.recordCmd(eventId, id, name, 'bet', `${sideName}${amount}`, amount, pubMs, now, 'rejected', '已封盘');
            return this.note(`${name}：${closedWhen}押注已截止，请等下一仗`);
        }
        const list = this.bets.get(id) ?? [];
        const myStaked = list.reduce((sum, b) => sum + b.amount, 0);
        if (myStaked + amount > BET_MAX_PER_BATTLE) {
            this.recordCmd(eventId, id, name, 'bet', `${sideName}${amount}`, amount, pubMs, now, 'rejected', `超过单场押注上限${BET_MAX_PER_BATTLE}`);
            return this.note(`${name}：单场最多押 ${BET_MAX_PER_BATTLE} 积分（已押 ${myStaked} 分）`);
        }
        const a = this.acct(id, name);
        const avail = a.n;
        if (avail < amount) {
            this.recordCmd(eventId, id, name, 'bet', `${sideName}${amount}`, amount, pubMs, now, 'rejected', '积分不足');
            return this.note(`${name}：押【${sideName}】需 ${amount} 积分，现有可用 ${avail} 积分`);
        }
        if (side !== 'draw') this.setViewerCampChoice(id, side === 'att' ? '1' : '2');
        a.n -= amount;
        list.push({ name, side, amount });
        this.bets.set(id, list);
        this.betStakes[side === 'att' ? 0 : side === 'def' ? 1 : 2] += amount;
        this.recordCmd(eventId, id, name, 'bet', `${sideName}${amount}`, amount, pubMs, now, 'queued');
        this.save();
        this.note(`${name} 押【${sideName}】${amount} 积分（余 ${a.n} 分）`);
        return `${name} 押【${sideName}】${amount} 积分，余 ${a.n} 分`;
    }

    /**
     * 战术模式分出胜负回调（由 GameAppCombatHooks.startScene13War 的 onDecision 触发）：
     * 将攻/守/平结果映射为 乱入者('att') / 维序者('def') / 平局('draw') 并结算积分。
     */
    public onTacticalBattleDecision(winner: 'attacker' | 'defender' | 'draw', interrupted = false): void {
        if (this.duel) return; // 快速对决由 QuickBattle.ts 自行调用 settleBetRound
        if (this.teams) {
            // 中途点了退出的，战略地图照兵力判了输赢，兵符一个不收
            this.settleTroops(interrupted || winner === 'draw' ? null : winner === 'attacker' ? 0 : 1);
            return;
        }
        if (!this.betOpen && this.bets.size === 0) return;
        let result: BetSide;
        if (winner === 'draw') {
            result = 'draw';
        } else {
            const winSide: 0 | 1 = winner === 'attacker' ? 0 : 1;
            const pSide: 0 | 1 = this.playerSideInBattle() ?? 0;
            result = winSide === pSide ? 'att' : 'def';
        }
        this.settleBetRound(result);
    }

    /**
     * 结算本局：开乱入者('att') / 开维序者('def') / 开平局('draw')。
     * 平局时：押乱入者与押维序者的本金全额退回，押平局按 1 赔 8 派彩（含退本金）。
     */
    public settleBetRound(result: BetSide): void {
        if (this.teams) {
            this.settleTroops(result === 'att' ? 0 : result === 'def' ? 1 : null);
            return;
        }
        const stakes = this.betStakes[0] + this.betStakes[1] + this.betStakes[2];
        let winners = 0;
        let payout = 0;
        for (const [id, list] of this.bets) {
            let back = 0;
            for (const b of list) {
                if (result === 'draw') {
                    back += b.side === 'draw'
                        ? b.amount + Math.floor(b.amount * BET_TIE_MULT)   // 押平局：本金 + 8 倍
                        : b.amount;                                        // 押乱入者/维序者：平局退本金
                } else if (b.side === result) {
                    back += b.amount + Math.floor(b.amount * (result === 'att' ? BET_BANKER_MULT : BET_PLAYER_MULT));
                }
            }
            if (back <= 0) continue;
            const a = this.acct(id, list[0].name);
            a.n = Math.min(ORDER_CAP, a.n + back);
            winners++;
            payout += back;
        }
        const label = this.betLabel(result);
        this.bets.clear();
        this.betStakes = [0, 0, 0];
        this.betOpen = false;
        this.save();
        if (stakes <= 0) return;
        this.note(`战局揭晓【${label}】：${winners} 人中注，共赢回 ${payout} 积分`);
        speechAnnouncer.announceViewerNotice(result === 'draw'
            ? `战局揭晓，双方战平，${winners}人赢得积分`
            : `战局揭晓，${label}获胜，${winners}人赢得积分`);
    }

    /** 这一局中途退出未分胜负：注单原数退回积分，不算输赢 */
    public refundBetRound(): void {
        this.resetTroops();   // 没分胜负：兵符一个不收
        let back = 0;
        for (const [id, list] of this.bets) {
            const total = list.reduce((s, b) => s + b.amount, 0);
            if (total <= 0) continue;
            const a = this.acct(id, list[0].name);
            a.n = Math.min(ORDER_CAP, a.n + total);
            back += total;
        }
        this.bets.clear();
        this.betStakes = [0, 0, 0];
        this.betOpen = false;
        this.save();
        if (back > 0) this.note(`本场未分胜负提前结束，${back} 押注积分已原数退回`);
    }

    /**
     * 挣积分（发言 / 在场 / 点赞 / 订阅 / 在线新高）。
     * 🔴 [2026-11-07 主人令「积分筹码不要滥用…不要通胀」] 每天最多挣 DAILY_EARN_CAP：
     *    老观众挂一天也只能多 15 分，剩下的靠每天登录礼包和真实互动；新人礼包另走 addGift，不受此限。
     */
    private addOrders(id: string, name: string, n: number): void {
        const a = this.acct(id, name);
        const t = this.today();
        if (a.earnDay !== t) { a.earnDay = t; a.earned = 0; }
        const left = Math.max(0, DAILY_EARN_CAP - (a.earned ?? 0));
        if (left <= 0) return;                       // 今天的份已经挣满，不再加
        const give = Math.min(n, left);
        a.n = Math.max(a.n, Math.min(ORDER_CAP, a.n + give));
        a.earned = (a.earned ?? 0) + give;
        a.lastEarn = Date.now();
    }
    private presentIds(): [string, string][] {
        const cut = Date.now() - PRESENT_MS;
        const ids: [string, string][] = [];
        for (const [id, a] of this.orders) if (a.seen > cut) ids.push([id, a.name]);
        return ids;
    }
    private grantPresent(n: number): number {
        const ids = this.presentIds();
        for (const [id, name] of ids) {
            if (this.troopMode()) this.addTokens(id, name, n);
            else this.addOrders(id, name, n);
        }
        this.save();
        return ids.length;
    }
    /**
     * 点赞一档要多少个：在线人数的十分之一，夹在 1~50；还不知道人数时按 5。
     * 🔴 [2026-10-27] 原先最少 5 个一档：个位数观众的直播间一场也凑不满一档，谁都拿不到积分。
     *    每个账号只能点一次赞（只认超过历史最高的部分），小直播间一赞一分不会被刷。
     */
    private likeStep(): number {
        // 在线人数读不到（小直播间 YouTube 常报 0）按小直播间算：一个赞一档
        return this.viewers > 0 ? Math.min(50, Math.max(1, Math.ceil(this.viewers / 10))) : 1;
    }
    private addLikes(d: number): void {
        const step = this.likeStep();
        this.likeProg += d;
        let fires = 0;
        while (this.likeProg >= step) { this.likeProg -= step; fires++; }
        if (fires <= 0) return;
        const each = Math.min(fires, GOAL_BONUS_MAX);
        const k = this.grantPresent(each);
        this.note(`点赞新增 ${step} 个！在场 ${k} 人各 +${each} ${this.pointName()}`);
    }

    private credit(id: string, name: string, cents: number) {
        this.rollDay();
        const w = this.wallets.get(id) ?? { name, cents: 0 };
        w.name = name;
        w.cents += cents;
        this.wallets.set(id, w);
        return w;
    }

    private syncBattleLifecycle(): boolean {
        const active = this.battleOn();
        if (!this.wasActive && active) {
            this.battleId++;
            this.battleStartedAtMs = Date.now();
            this.wasActive = true;
            // 乱斗开始收援兵；历史模式开 9 秒押注窗口（快速对决在选人阶段已提前开启）
            if (this.melee()) this.beginMeleeRound();
            else if (!this.duel) this.beginBetRound();
            return true;
        }
        if (this.wasActive && !active) {
            this.endBattle();
        }
        this.wasActive = active;
        return active;
    }

    private tick(): void {
        this.payPresence();
        const active = this.syncBattleLifecycle();
        // 乱斗收场那几秒还要亮战果，画面退了再收起队名
        if (!active && !this.duel && this.teams && this.viewerBattle() !== 'over') this.teams = null;
        if (!active) return;
        // 战术模式开局 9 秒列阵倒计时结束时自动封盘
        if (!this.duel && this.betOpen && (this.war()?.getDeployRemainingSec?.() ?? 0) <= 0) {
            this.sealBetRound();
        }
        // 快速对决：选人画面就开盘，开战后到第一个人阵亡或开战满 DUEL_BET_CLOSE_SEC 秒才封盘——直播画面比现场慢十几秒，开战即封等于观众看不到押注窗口
        if (this.duel && this.betOpen) {
            const s = this.war()?.getBetCloseInfo?.();
            if (!s || s.blooded || s.sec >= DUEL_BET_CLOSE_SEC) this.sealBetRound();
        }
    }
    private endBattle(): void {
        const now = Date.now();
        const foughtMs = this.battleStartedAtMs > 0 ? now - this.battleStartedAtMs : 0;
        // 若战斗未经过正常胜负回调而中途退出，原数退回本场尚未结算的押注积分
        if (!this.duel && (this.betOpen || this.bets.size > 0 || this.troops.length > 0)) {
            this.refundBetRound();
        }
        this.lastBattleEndedAtMs = now;
        this.battleStartedAtMs = 0;
        // 🔴 [2026-11-07 主人令「不要通胀」] 战术战奖励加了 10 分钟冷却：
        //    即时战斗每局 3～5 分钟，原来「每局结束在场各 +1」＝每局白送一分，一天能送出几百。
        if (!this.troopMode() && foughtMs >= TACTICAL_BATTLE_REWARD_MIN_MS && this.isAccountingPage()
            && now - this.lastTacticalRewardAt >= TACTICAL_REWARD_GAP_MS) {
            this.lastTacticalRewardAt = now;
            const k = this.grantPresent(1);
            if (k > 0) this.note(`本场战术战结束，在场 ${k} 人各 +1 积分`);
        }
        this.save();
    }
    private today(): string {
        const d = new Date();
        return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    }
    /** 跨天只换日期，积分和兵符都不清 */
    private rollDay(): void { this.day = this.today(); }

    public exportLedger(): ViewerLedger {
        return {
            version: 1,
            revision: this.revision,
            day: this.day,
            wallets: Object.fromEntries([...this.wallets].filter(([, w]) => w.cents > 0)),
            // 0 分但说过话的也留着：认得出「第一次来」，刷新页面后在场不断
            orders: Object.fromEntries([...this.orders].filter(([, a]) => a.n > 0 || a.day).map(([id, a]) => [id, {
                name: a.name, n: a.n, ...(a.seen > 0 ? { seen: a.seen } : {}), ...(a.day ? { day: a.day } : {}),
                ...(a.earned ? { earned: a.earned } : {}), ...(a.earnDay ? { earnDay: a.earnDay } : {}),
            }])),
            handled: [...this.handled],
            sides: [...this.sides],
            blockedNames: getBlockedLiveNames(),
            experimentalSupport: { ...this.experimentalSupport },
            chips: Object.fromEntries([...this.chips]
                .filter(([, c]) => c.n > 0 || c.day)
                .map(([id, c]) => [id, { name: c.name, n: c.n, day: c.day }])),
        };
    }

    /** 服务端账本是唯一权威副本；带单调 revision 防旧快照倒灌，导入时不回传避免保存死循环。 */
    public hydrateLedger(ledger: ViewerLedger): void {
        if (!ledger || ledger.version !== 1) return;
        const incomingRev = typeof ledger.revision === 'number' && Number.isSafeInteger(ledger.revision) ? ledger.revision : 0;
        if (this.revision > 0 && ledger.day === this.day && incomingRev > 0 && incomingRev < this.revision) {
            return;
        }
        this.revision = Math.max(this.revision, incomingRev);
        this.wallets.clear();
        this.orders.clear();
        this.handled = new Set(Array.isArray(ledger.handled) ? ledger.handled.slice(-HANDLED_CAP) : []);
        hydrateBlockedLiveNames(ledger.blockedNames);
        for (const [id, w] of Object.entries(ledger.wallets ?? {})) {
            if (Number.isFinite(w.cents) && w.cents > 0) this.wallets.set(id, { name: String(w.name || '观众'), cents: Math.floor(w.cents) });
        }
        // 积分跨天保留（见 rollDay）
        const nowMs = Date.now();
        for (const [id, o] of Object.entries(ledger.orders ?? {})) {
            const day = typeof o.day === 'string' ? o.day : '';
            if (isChatBot(o.name)) continue;   // 修复前混进账本的机器人账号，读账本时清掉
            if (Number.isFinite(o.n) && (o.n > 0 || day)) {
                const seen = Number.isFinite(o.seen) && Number(o.seen) > 0 ? Math.min(nowMs, Number(o.seen)) : 0;
                const earned = Number.isFinite(o.earned) ? Math.max(0, Math.floor(Number(o.earned))) : 0;
                const earnDay = typeof o.earnDay === 'string' ? o.earnDay : '';
                this.orders.set(id, { name: String(o.name || '观众'), n: Math.min(ORDER_CAP, Math.max(0, Math.floor(o.n))), seen, lastEarn: 0, day, earned, earnDay });
            }
        }
        this.day = this.today();
        if (ledger.experimentalSupport && typeof ledger.experimentalSupport === 'object') {
            const ex = ledger.experimentalSupport;
            this.experimentalSupport = {
                count: Math.max(0, Math.floor(Number(ex.count) || 0)),
                totalCents: Math.max(0, Math.floor(Number(ex.totalCents) || 0)),
                lastDonor: String(ex.lastDonor || ''),
                lastWhat: String(ex.lastWhat || ''),
            };
        }
        this.sides = new Map((Array.isArray(ledger.sides) ? ledger.sides : []).filter((x) =>
            Array.isArray(x) && typeof x[0] === 'string' && (x[1] === 0 || x[1] === 1),
        ));
        // 兵符：跨页/刷新保留；本场出的兵不进账本（n 本来就含它们，刷新等于原数还）
        this.chips.clear();
        for (const [id, c] of Object.entries(ledger.chips ?? {})) {
            const n = Number(c?.n);
            const day = typeof c?.day === 'string' ? c.day : '';
            if (Number.isFinite(n) && (n > 0 || day)) {
                this.chips.set(id, { name: String(c?.name || '观众'), n: Math.min(TOKEN_CAP, Math.max(0, Math.floor(n))), day });
            }
        }
        this.writeCache();
    }

    private load(): void {
        this.day = this.today();
        try {
            const raw = localStorage.getItem(STORE_KEY);
            if (!raw) return;
            const s = JSON.parse(raw) as Partial<ViewerLedger>;
            this.hydrateLedger({
                ...s, version: 1, day: s.day || '', wallets: s.wallets || {}, orders: s.orders || {}, handled: s.handled || [],
            });
        } catch { /* 隐私模式或旧缓存损坏：等待服务端正式账本 */ }
    }
    private writeCache(): void {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(this.exportLedger())); } catch { /* 隐私模式 */ }
    }
    private save(): void {
        this.revision++;
        this.writeCache();
        this.onLedgerChange?.(this.exportLedger());
    }
}
