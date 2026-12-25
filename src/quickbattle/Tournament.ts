/** 签位 0–63 是首轮球队，第 i 场由签位 2i、2i+1 对阵，胜者进入 64+i。 */
export const TEAM_COUNT = 64;
export const GENERAL_COUNT = 5;
/** v7：参赛的一律是势力，不足五将的每场找一家填补。 */
export const TOURNAMENT_KEY = 'mapwar.quickbattle.tournament.v7';
export const LEGACY_TOURNAMENT_KEYS = ['v1', 'v2', 'v3', 'v4', 'v5', 'v6'].map(v => 'mapwar.quickbattle.tournament.' + v);
export const ROUNDS = [
    { size: 64, name: '64 进 32' }, { size: 32, name: '32 进 16' },
    { size: 16, name: '16 强赛' }, { size: 8, name: '八强赛' },
    { size: 4, name: '半决赛' }, { size: 2, name: '决赛' },
];

/** 一个文明下某一势力的合格武将（同一势力跨两个文明时有两条）。 */
export interface FactionPool {
    culture: string;
    factionId: string;
    generalIds: string[];
}

/**
 * 🔴 [2026-12-21 主人令「每次比赛只能上64个文明，但是每队代表的一个势力」] 每个文明出一队，五将每场重选（见 Tournament.lineup）。
 * 🔴 [2026-12-25 主人「主势力是一直下来的，主势力才是参赛选手，填补势力可以随机，可以换」] 这里记的就是主势力。
 */
export interface TournamentTeam {
    culture: string;
    factionId: string;
}
type IsKind = (generalId: string) => boolean;
/** 生年、卒年 */
type Life = (generalId: string) => readonly [number, number];

/** 补将算「同时代」的界线：两家最近的两人寿命最多隔这么多年 */
const LEND_GAP = 100;
const apart = (a: readonly [number, number], b: readonly [number, number]) => Math.max(0, a[0] - b[1], b[0] - a[1]);
const between = (a: string[], b: string[], life: Life) => Math.min(...a.flatMap(p => b.map(q => apart(life(p), life(q)))));
/** 几个人的势力优先找几个人的势力补：3 找 2，2 找 3，1 找 4 以上，4 找 1 */
const suits = (own: number, other: number) => own === 1 ? other >= GENERAL_COUNT - 1 : other === GENERAL_COUNT - own;

interface Culture {
    /** 全部合格武将 */
    all: string[];
    /** 各势力的武将 */
    own: Map<string, string[]>;
}

function splitCultures(pools: FactionPool[]): Map<string, Culture> {
    const cultures = new Map<string, Culture>();
    for (const culture of new Set(pools.map(p => p.culture))) {
        const mine = pools.filter(p => p.culture === culture);
        const all = [...new Set(mine.flatMap(p => p.generalIds))];
        cultures.set(culture, { all, own: new Map(mine.filter(p => p.generalIds.length).map(p => [p.factionId, p.generalIds])) });
    }
    return cultures;
}

export type MatchResult = 'attacker' | 'defender' | 'draw';
export interface TournamentGeneral {
    generalId: string;
    generalName: string;
    portrait: string;
    /** 武将自己的势力（军团、精锐按它取） */
    factionId?: string;
}

export interface TournamentBattle {
    title: string;
    /** 双方队名（势力名） */
    names: [string, string];
    /** 双方所属文化键（如 'CELTS'、'ATHENIANS'），依次为攻方、守方 */
    cultures?: [string, string];
    /** 本场是否为 64 强总决赛（夺冠时奏专属凯旋礼乐） */
    isFinal?: boolean;
    lineups: [readonly TournamentGeneral[], readonly TournamentGeneral[]];
    /** 本届前面各场用过的地面类别（选主场时避开出现多的），和本场用了哪一类的回报 */
    grounds?: { seen: readonly string[]; note: (kind: string) => void };
    result?: MatchResult;
    /** 战术层判出胜负时回调，带双方剩余人数 */
    onDecision: (winner: MatchResult, survivors: { attacker: number; defender: number }) => void;
}

const newSeed = (): number => Math.floor(Math.random() * 2 ** 32);

function shuffle<T>(list: readonly T[], rnd: () => number = Math.random): T[] {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

/** 由本届编号、场次、势力定死的随机数：重开页面、面板与开战取到的都一样 */
function seededRandom(cupSeed: number, matchIndex: number, factionId: string): () => number {
    let seed = Math.imul(cupSeed ^ (matchIndex + 1), 2654435761) >>> 0;
    for (const ch of factionId) seed = Math.imul(seed ^ ch.charCodeAt(0), 2654435761) >>> 0;
    return () => {
        seed = (seed + 0x6D2B79F5) >>> 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** 五人以上的势力：1 女将、2 名将、2 普将，每人只占一档；缺哪一档，从本势力余下的人随机补。次序也是随机的。 */
function pickFive(own: string[], isFamous: IsKind, isFemale: IsKind, rnd: () => number): string[] {
    const quotas: [IsKind, number][] = [
        [isFemale, 1], [id => !isFemale(id) && isFamous(id), 2], [id => !isFemale(id) && !isFamous(id), 2], [() => true, GENERAL_COUNT],
    ];
    const picked: string[] = [];
    const ids = shuffle(own, rnd);
    for (const [kind, quota] of quotas) for (const id of ids) {
        if (picked.length === GENERAL_COUNT || picked.filter(kind).length >= quota) break;
        if (kind(id) && !picked.includes(id)) picked.push(id);
    }
    return shuffle(picked, rnd);
}

/**
 * 不足五人的势力全员先上，再从同文化的另一家补满，填补的排在后面。
 * 🔴 [2026-12-25 主人「3将的优先补2个武将的势力；2将的补3个的；1将的补4个以上的；4将的补1个的……尽量从一个势力补，上阵的最好就两个势力」]
 * 每场重挑：人数合适的几家里，同时代的随机挑一家，同时代的不到两家就在年代最近的两家里挑。没有人数合适的，找一家够补的；都不够补才找第三家。
 */
function fillUp(own: string[], c: Culture, life: Life, rnd: () => number): string[] {
    const picked = shuffle(own, rnd);
    let others = shuffle([...c.own.values()].map(ids => ids.filter(id => !own.includes(id))).filter(ids => ids.length), rnd);
    while (picked.length < GENERAL_COUNT && others.length) {
        const need = GENERAL_COUNT - picked.length, most = Math.max(...others.map(o => o.length));
        const fit = others.filter(o => suits(picked.length, o.length)), enough = others.filter(o => o.length >= need);
        const gap = new Map((fit.length ? fit : enough.length ? enough : others.filter(o => o.length === most)).map(o => [o, between(o, own, life)]));
        const years = [...gap.values()].sort((a, b) => a - b), line = Math.max(LEND_GAP, years[Math.min(1, years.length - 1)]);
        const from = [...gap].find(([, y]) => y <= line)![0];
        picked.push(...shuffle(from, rnd).slice(0, need));
        others = others.filter(o => o !== from);
    }
    return picked;
}

export class Tournament {
    private readonly cultures: Map<string, Culture>;

    /** 各场胜方余兵，与已打场次对齐；旧存档没有这一项，记 null */
    private readonly left: (number | null)[] = [];

    /** 各场主场是哪一类地面，按场次存；旧存档没有这一项 */
    readonly grounds: string[] = [];

    private constructor(
        private readonly slots: TournamentTeam[],
        pools: FactionPool[],
        private readonly isFamous: IsKind,
        private readonly isFemale: IsKind,
        private readonly life: Life,
        /** 本届编号：各场重选武将的随机源 */
        private readonly seed: number,
    ) {
        this.cultures = splitCultures(pools);
    }

    /**
     * 🔴 [2026-12-23 主人「确保，每个文明，势力，武将都有上场的机会」]
     * 随机抽 64 个文明，每个文明抽一家势力；同一势力跨两个文明时只出一队。
     * 够五将的势力各占一签，不够的合占一签，抽中这一签再从它们里面抽一家：只有一两员武将的势力太多，各占一签会把大势力挤没。
     * 🔴 [2026-12-25 主人「名将多的势力机会大一些，但不拉得太开」] 各签按「几家势力加几员名将」开平方的比例抽，合占的那一签抽中后，签里各家也照此抽，没有名将的也抽得到。
     */
    static draw(pools: FactionPool[], isFamous: IsKind, isFemale: IsKind, life: Life): Tournament {
        const teams: TournamentTeam[] = [];
        const used = new Set<string>();
        const pick = (ballots: [string, string[]][][]): [string, string[]][] => {
            const weights = ballots.map(b => Math.sqrt(b.length + b.flatMap(([, ids]) => ids).filter(isFamous).length));
            let at = Math.random() * weights.reduce((sum, w) => sum + w, 0);
            return ballots[weights.findIndex(w => (at -= w) < 0)] ?? ballots[ballots.length - 1];
        };
        for (const [culture, c] of shuffle([...splitCultures(pools)])) {
            if (c.all.length < GENERAL_COUNT) continue;
            const free = [...c.own].filter(([factionId]) => !used.has(factionId));
            const small = free.filter(([, ids]) => ids.length < GENERAL_COUNT);
            const ballots = free.filter(f => !small.includes(f)).map(f => [f]);
            if (small.length) ballots.push(small);
            if (!ballots.length) continue;
            const [[factionId]] = pick(pick(ballots).map(f => [f]));
            teams.push({ culture, factionId });
            used.add(factionId);
            if (teams.length === TEAM_COUNT) break;
        }
        if (teams.length < TEAM_COUNT) throw new Error(`仅有 ${teams.length} 个文明凑得齐五将，未能抽签。`);
        return new Tournament(teams, pools, isFamous, isFemale, life, newSeed());
    }

    /** 只存首轮势力、本届编号与逐场胜方。重载时按当前资料核对，并重演晋级路径。武将改了势力或撤了，下一场从现有名单里选，不废整届。 */
    static restore(raw: string, pools: FactionPool[], isFamous: IsKind, isFemale: IsKind, life: Life): Tournament | null {
        try {
            const { teams, winners, left, seed, grounds } = JSON.parse(raw);
            if (!Array.isArray(teams) || teams.length !== TEAM_COUNT ||
                !Array.isArray(winners) || winners.length >= TEAM_COUNT) return null;
            const split = splitCultures(pools), cultures = new Set<string>(), factions = new Set<string>();
            const slots: TournamentTeam[] = [];
            for (const team of teams as TournamentTeam[]) {
                const culture = (pools.find(p => p.culture === team.culture && p.factionId === team.factionId)
                    ?? pools.find(p => p.factionId === team.factionId))?.culture;
                const c = culture ? split.get(culture) : undefined;
                if (!c || c.all.length < GENERAL_COUNT || !c.own.has(team.factionId) ||
                    cultures.has(team.culture) || factions.has(team.factionId)) return null;
                cultures.add(team.culture);
                factions.add(team.factionId);
                slots.push({ culture: culture!, factionId: team.factionId });
            }
            const cup = new Tournament(slots, pools, isFamous, isFemale, life, Number.isInteger(seed) ? seed : newSeed());
            for (const [i, factionId] of winners.entries()) if (!cup.advance(factionId, left?.[i])) return null;
            if (Array.isArray(grounds)) cup.grounds.push(...grounds.slice(0, TEAM_COUNT).map(g => typeof g === 'string' ? g : ''));
            return cup;
        } catch {
            return null;
        }
    }

    serialize(): string {
        return JSON.stringify({
            teams: this.slots.slice(0, TEAM_COUNT),
            seed: this.seed,
            winners: this.slots.slice(TEAM_COUNT).map(t => t.factionId),
            left: this.left,
            grounds: this.grounds,
        });
    }

    /**
     * 这一队第 matchIndex 场的五将，按出场先后。同一届同一场恒定。
     * 🔴 [2026-12-22 主人「五个武将比例是，女将，名将，普将，1：2：2。每一场都从本势力重选武将。可以重复」]；
     *    不足五人的势力全员上阵，再找一家补满（见 fillUp）。
     */
    lineup(team: TournamentTeam, matchIndex: number): string[] {
        const rnd = seededRandom(this.seed, matchIndex, team.factionId), c = this.cultures.get(team.culture)!;
        const own = c.own.get(team.factionId)!;
        return own.length >= GENERAL_COUNT ? pickFive(own, this.isFamous, this.isFemale, rnd) : fillUp(own, c, this.life, rnd);
    }

    get played(): number { return this.slots.length - TEAM_COUNT; }
    get champion(): TournamentTeam | undefined { return this.slots[2 * TEAM_COUNT - 2]; }
    get round(): typeof ROUNDS[number] {
        return ROUNDS.find(r => this.played < TEAM_COUNT - r.size / 2) ?? ROUNDS[ROUNDS.length - 1];
    }

    /** 本届至今胜方余兵最少的一场剩多少人；还没打过，或有场次没记下余兵，就是 null */
    get closest(): number | null {
        const known = this.left.filter((n): n is number => n !== null);
        return known.length && known.length === this.left.length ? Math.min(...known) : null;
    }

    match(i: number) {
        return { att: this.slots[2 * i], def: this.slots[2 * i + 1], winner: this.slots[TEAM_COUNT + i] };
    }

    advance(factionId: string, survivors?: number | null): boolean {
        if (this.champion) return false;
        const { att, def } = this.match(this.played);
        const winner = [att, def].find(t => t.factionId === factionId);
        if (!winner) return false;
        this.slots.push(winner);
        this.left.push(typeof survivors === 'number' ? survivors : null);
        return true;
    }
}
