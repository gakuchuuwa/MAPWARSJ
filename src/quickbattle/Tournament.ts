import { CULTURE_TEAM_PREFIX, cultureOfTeamId } from '../data/CultureEmblems';

/** 签位 0–63 是首轮球队，第 i 场由签位 2i、2i+1 对阵，胜者进入 64+i。 */
export const TEAM_COUNT = 64;
export const GENERAL_COUNT = 5;
/** v6：势力队＋文化队。 */
export const TOURNAMENT_KEY = 'mapwar.quickbattle.tournament.v6';
export const LEGACY_TOURNAMENT_KEYS = ['v1', 'v2', 'v3', 'v4', 'v5'].map(v => 'mapwar.quickbattle.tournament.' + v);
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
 * 队号是势力号；文化队是 `culture_文化`。
 */
export interface TournamentTeam {
    culture: string;
    factionId: string;
}
type IsKind = (generalId: string) => boolean;
/** 生年、卒年 */
type Life = (generalId: string) => readonly [number, number];

/** 四人势力借第五人，寿命最多隔这么多年（主人 2026-12-24「4个武将的借一个同时代的」） */
const LEND_GAP = 100;
const apart = (a: readonly [number, number], b: readonly [number, number]) => Math.max(0, a[0] - b[1], b[0] - a[1]);
const nearest = (id: string, team: string[], life: Life) => Math.min(...team.map(o => apart(life(id), life(o))));

interface Culture {
    /** 全部合格武将 */
    all: string[];
    /** 单独出队的势力：五人以上，或四人且借得到同时代的第五人 */
    own: Map<string, string[]>;
    /** 其余势力的武将，合为本文化的文化队 */
    rest: string[];
}

function splitCultures(pools: FactionPool[], life: Life): Map<string, Culture> {
    const cultures = new Map<string, Culture>();
    for (const culture of new Set(pools.map(p => p.culture))) {
        const mine = pools.filter(p => p.culture === culture);
        const all = [...new Set(mine.flatMap(p => p.generalIds))];
        const own = new Map<string, string[]>(), rest: string[] = [];
        for (const { factionId, generalIds } of mine) {
            const solo = generalIds.length >= GENERAL_COUNT || (generalIds.length === GENERAL_COUNT - 1 &&
                all.some(id => !generalIds.includes(id) && nearest(id, generalIds, life) <= LEND_GAP));
            own.set(factionId, generalIds);
            if (!solo) rest.push(...generalIds);
        }
        cultures.set(culture, { all, own, rest: [...new Set(rest)] });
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

/** 势力队：1 女将、2 名将、2 普将，每人只占一档；缺哪一档，从本势力余下的人随机补。次序也是随机的。 */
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

/** 文化队：先随机定一人，再配年代最近的四人（主人 2026-12-24 定「年代为先」，不分女将名将）。本文化小势力不足五人就从全文化里找。 */
function pickEra({ rest, all }: Culture, life: Life, rnd: () => number): string[] {
    const lead = shuffle(rest, rnd)[0], mid = (id: string) => (life(id)[0] + life(id)[1]) / 2;
    const others = shuffle((rest.length >= GENERAL_COUNT ? rest : all).filter(id => id !== lead), rnd)
        .sort((a, b) => Math.abs(mid(a) - mid(lead)) - Math.abs(mid(b) - mid(lead)));
    return shuffle([lead, ...others.slice(0, GENERAL_COUNT - 1)], rnd);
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
        this.cultures = splitCultures(pools, life);
    }

    /**
     * 🔴 [2026-12-23 主人「确保，每个文明，势力，武将都有上场的机会」；2026-12-24 改「3.2.1个武将的，改用以文化的方式出战」]
     * 随机抽 64 个文明，每个文明在「单独出队的势力」和「文化队（占一签）」里抽一个；同一势力跨两个文明时只出一队。
     * 🔴 [2026-12-25 主人「名将多的势力机会大一些，但不拉得太开」] 文明内各签按「名将数加一」开平方的比例抽，没有名将的也抽得到。
     */
    static draw(pools: FactionPool[], isFamous: IsKind, isFemale: IsKind, life: Life): Tournament {
        const teams: TournamentTeam[] = [];
        const used = new Set<string>();
        for (const [culture, c] of shuffle([...splitCultures(pools, life)])) {
            if (c.all.length < GENERAL_COUNT) continue;
            const solo = [...c.own].filter(([, ids]) => ids.some(id => !c.rest.includes(id))).map(([factionId]) => factionId);
            const ballots = (c.rest.length ? [...solo, CULTURE_TEAM_PREFIX + culture] : solo).filter(f => !used.has(f))
                .map(f => ({ f, weight: Math.sqrt(1 + (c.own.get(f) ?? c.rest).filter(isFamous).length) }));
            if (!ballots.length) continue;
            let at = Math.random() * ballots.reduce((sum, b) => sum + b.weight, 0);
            const { f: factionId } = ballots.find(b => (at -= b.weight) < 0) ?? ballots[ballots.length - 1];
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
            const split = splitCultures(pools, life), cultures = new Set<string>(), factions = new Set<string>();
            const slots: TournamentTeam[] = [];
            for (const team of teams as TournamentTeam[]) {
                const culture = cultureOfTeamId(team.factionId) ?? (pools.find(p => p.culture === team.culture && p.factionId === team.factionId)
                    ?? pools.find(p => p.factionId === team.factionId))?.culture;
                const c = culture ? split.get(culture) : undefined;
                if (!c || c.all.length < GENERAL_COUNT || (cultureOfTeamId(team.factionId) && !c.rest.length) ||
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
     *    四人势力全上，借同文化同时代的一人（离得最近的里随机）。
     */
    lineup(team: TournamentTeam, matchIndex: number): string[] {
        const rnd = seededRandom(this.seed, matchIndex, team.factionId), c = this.cultures.get(team.culture)!;
        if (cultureOfTeamId(team.factionId)) return pickEra(c, this.life, rnd);
        const own = c.own.get(team.factionId)!;
        if (own.length >= GENERAL_COUNT) return pickFive(own, this.isFamous, this.isFemale, rnd);
        const lent = shuffle(c.all.filter(id => !own.includes(id)), rnd)
            .sort((a, b) => nearest(a, own, this.life) - nearest(b, own, this.life));
        return shuffle([...own, ...lent.slice(0, GENERAL_COUNT - own.length)], rnd);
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
