/** 签位 0–63 是首轮球队，第 i 场由签位 2i、2i+1 对阵，胜者进入 64+i。 */
export const TEAM_COUNT = 64;
export const GENERAL_COUNT = 5;
/** v7：参赛的一律是势力，不足五将的每场找一家助阵。 */
export const TOURNAMENT_KEY = 'mapwar.quickbattle.tournament.v7';
export const LEGACY_TOURNAMENT_KEYS = ['v1', 'v2', 'v3', 'v4', 'v5', 'v6'].map(v => 'mapwar.quickbattle.tournament.' + v);
export const ROUNDS = [
    { size: 64, name: '64 进 32' }, { size: 32, name: '32 进 16' },
    { size: 16, name: '16 强赛' }, { size: 8, name: '八强赛' },
    { size: 4, name: '半决赛' }, { size: 2, name: '决赛' },
];

/** 一支军团里某一势力的合格武将（同一势力的人分在几支军团、几个文化时，各有一条）。 */
export interface FactionPool {
    legion: string;
    culture: string;
    factionId: string;
    generalIds: string[];
}

/**
 * 🔴 [2026-12-26 主人「以势力为选手，以军团为64队选择范围，不以文化」] 抽 64 支军团，每支出一家势力，文化可以重复（见 Tournament.draw）；五将每场重选（见 Tournament.lineup）。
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
        const all = [...new Set(mine.flatMap(p => p.generalIds))], own = new Map<string, string[]>();
        for (const p of mine) if (p.generalIds.length) own.set(p.factionId, [...own.get(p.factionId) ?? [], ...p.generalIds]);
        cultures.set(culture, { all, own });
    }
    return cultures;
}

/** 四时代先后，排签位用 */
const ERAS = ['antiquity', 'feudal', 'castle', 'imperial'];
type EraOf = (generalId: string) => string | undefined;

/**
 * 排 64 个签位。
 * 🔴 [2026-12-27 主人「改，按同时代排签位」] 首轮先配同一时代的，其中优先配武将在世年份有重叠、文化不同的，没有就配年代最近的；
 * 某个时代是单数，余下那一队和别的时代余下的配。再按年代把相近的四场放进同一小区，八强以前尽量同时代，八强起各区胜者相遇。
 * 小区之间、小区里的场次、每场攻守都随机，免得连着十几场都是同一时代。
 */
function seat(teams: TournamentTeam[], cultures: Map<string, Culture>, life: Life, eraOf: EraOf): TournamentTeam[] {
    interface Seed { team: TournamentTeam; lives: (readonly [number, number])[]; era: number; mid: number }
    const seeds = shuffle(teams).map((team): Seed => {
        const ids = cultures.get(team.culture)!.own.get(team.factionId)!, lives = ids.map(life);
        const middle = (list: number[]) => list.sort((a, b) => a - b)[list.length >> 1];
        return { team, lives, era: middle(ids.map(id => Math.max(0, ERAS.indexOf(eraOf(id) ?? '')))), mid: middle(lives.map(([born, died]) => (born + died) / 2)) };
    });
    const pairs: [Seed, Seed][] = [];
    const pairUp = (group: Seed[]) => {
        // 同文化的排到最后，实在没有别家才配
        const gaps = new Map(group.map(a => [a, new Map(group.map(b => [b, a.team.culture === b.team.culture ? Infinity
            : Math.min(...a.lives.flatMap(p => b.lives.map(q => apart(p, q))))]))]));
        let left = group;
        while (left.length > 1) {
            // 同世对手最少的先挑，免得被别人挑光
            const choices = left.map(a => left.filter(b => gaps.get(a)!.get(b) === 0)), fewest = Math.min(...choices.map(c => c.length));
            const at = choices.findIndex(c => c.length === fewest), a = left[at], near = gaps.get(a)!;
            const b = fewest ? shuffle(choices[at])[0] : left.filter(o => o !== a).reduce((x, y) => near.get(y)! < near.get(x)! ? y : x);
            pairs.push([a, b]);
            left = left.filter(o => o !== a && o !== b);
        }
        return left;
    };
    pairUp(ERAS.flatMap((_, era) => pairUp(seeds.filter(s => s.era === era))));
    const sum = ([a, b]: [Seed, Seed], key: 'era' | 'mid') => a[key] + b[key];
    let blocks = pairs.sort((x, y) => sum(x, 'era') - sum(y, 'era') || sum(x, 'mid') - sum(y, 'mid')).map(pair => shuffle(pair).map(s => s.team));
    // 相邻两块并一块，并两次成八队小区；并的时候前后随机，年代最近的仍然先碰上
    for (let merge = 0; merge < 2; merge++) blocks = blocks.flatMap((b, i) => i % 2 ? [] : [shuffle([b, blocks[i + 1]]).flat()]);
    return shuffle(blocks).flat();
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

/** 五人以上的势力：1 女将、2 名将、2 普将，每人只占一档；缺哪一档，从本势力余下的人随机补。 */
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
 * 五将的出场次序。
 * 🔴 [2026-12-26 主人「优先名将上场，其次名将保底」] 名将打头阵；还有名将，就留一位排第五压阵；再有的紧跟在头阵后面。
 * 主势力的人排在助阵势力前面，只有压阵那一位不论哪家。同一档里照抽到的先后。
 */
function lineUp(picked: string[], own: string[], isFamous: IsKind): string[] {
    const rank = (id: string) => (own.includes(id) ? 0 : 2) + (isFamous(id) ? 0 : 1);
    const line = picked.slice().sort((a, b) => rank(a) - rank(b));
    const anchor = line.slice(1).filter(isFamous).pop();
    return anchor ? [...line.filter(id => id !== anchor), anchor] : line;
}

/**
 * 不足五人的势力全员上阵，再从同文化的另一家补满。
 * 🔴 [2026-12-25 主人「3将的优先补2个武将的势力；2将的补3个的；1将的补4个以上的；4将的补1个的……尽量从一个势力补，上阵的最好就两个势力」]
 * 每场重挑：人数合适的几家里，同时代的随机挑一家，同时代的不到两家就在年代最近的两家里挑。没有人数合适的，找一家够补的；都不够补才找第三家。
 * foe：同文化的对手。他家的人留给他，别家全补上还不够，才动他没上场的人；taken：对手这一场已经选走的人。
 */
function fillUp(own: string[], c: Culture, life: Life, rnd: () => number, foe?: string, taken: readonly string[] = []): string[] {
    const picked = shuffle(own, rnd);
    const from = (f: string, ids: string[]) => ids.filter(id => !own.includes(id) && !taken.includes(id));
    let others = shuffle([...c.own].filter(([f]) => f !== foe).map(([f, ids]) => from(f, ids)).filter(ids => ids.length), rnd);
    const spare = foe ? from(foe, c.own.get(foe) ?? []) : [];
    while (picked.length < GENERAL_COUNT && (others.length || spare.length)) {
        if (!others.length) others = [spare.splice(0)];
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
     * 🔴 [2026-12-26 主人「以势力为选手，以军团为64队选择范围，不以文化」] 抽 64 支军团，每支抽一家势力；一家势力一届只出一队，文化可以重复。
     * 🔴 [2026-12-23 主人「确保，每个文明，势力，武将都有上场的机会」]
     * 军团里够五将的势力各占一签，不够的合占一签，抽中这一签再从它们里面抽一家：只有一两员武将的势力太多，各占一签会把大势力挤没。
     * 🔴 [2026-12-26 主人「李唐，刘汉这些势力，没有出场过」「斯巴达，图皮这种，次次都在」] 名将多的机会要明显大：军团、大势力按「几家势力加几员名将」的 0.75 次方抽，
     * 合占的那一签和签里各家按开平方抽，没有名将的也抽得到。
     * 一个文化最多出「武将数 ÷ 5」队：同文化两队碰上时，双方才凑得出不重样的十将。
     */
    static draw(pools: FactionPool[], isFamous: IsKind, isFemale: IsKind, life: Life, eraOf: EraOf): Tournament {
        const teams: TournamentTeam[] = [];
        const cultures = splitCultures(pools), legions = new Map<string, FactionPool[]>();
        for (const p of pools) if (p.generalIds.length) legions.set(p.legion, [...legions.get(p.legion) ?? [], p]);
        const pick = (ballots: FactionPool[][], power: (b: FactionPool[]) => number): FactionPool[] => {
            const weights = ballots.map(b => (b.length + b.flatMap(p => p.generalIds).filter(isFamous).length) ** power(b));
            let at = Math.random() * weights.reduce((sum, w) => sum + w, 0);
            return ballots[weights.findIndex(w => (at -= w) < 0)] ?? ballots[ballots.length - 1];
        };
        let left = [...legions.values()];
        while (left.length && teams.length < TEAM_COUNT) {
            const legion = pick(left, () => 0.75);
            left = left.filter(l => l !== legion);
            const free = legion.filter(p => !teams.some(t => t.factionId === p.factionId)
                && (teams.filter(t => t.culture === p.culture).length + 1) * GENERAL_COUNT <= cultures.get(p.culture)!.all.length);
            const small = free.filter(p => cultures.get(p.culture)!.own.get(p.factionId)!.length < GENERAL_COUNT);
            const ballots = free.filter(p => !small.includes(p)).map(p => [p]);
            if (small.length) ballots.push(small);
            if (!ballots.length) continue;
            const [{ culture, factionId }] = pick(pick(ballots, b => b === small ? 0.5 : 0.75).map(p => [p]), () => 0.5);
            teams.push({ culture, factionId });
        }
        if (teams.length < TEAM_COUNT) throw new Error(`仅有 ${teams.length} 支军团派得出队，未能抽签。`);
        return new Tournament(seat(teams, cultures, life, eraOf), pools, isFamous, isFemale, life, newSeed());
    }

    /** 只存首轮势力、本届编号与逐场胜方。重载时按当前资料核对，并重演晋级路径。武将改了势力或撤了，下一场从现有名单里选，不废整届。 */
    static restore(raw: string, pools: FactionPool[], isFamous: IsKind, isFemale: IsKind, life: Life): Tournament | null {
        try {
            const { teams, winners, left, seed, grounds } = JSON.parse(raw);
            if (!Array.isArray(teams) || teams.length !== TEAM_COUNT ||
                !Array.isArray(winners) || winners.length >= TEAM_COUNT) return null;
            const split = splitCultures(pools), factions = new Set<string>();
            const slots: TournamentTeam[] = [];
            for (const team of teams as TournamentTeam[]) {
                const culture = (pools.find(p => p.culture === team.culture && p.factionId === team.factionId)
                    ?? pools.find(p => p.factionId === team.factionId))?.culture;
                const c = culture ? split.get(culture) : undefined;
                if (!c || c.all.length < GENERAL_COUNT || !c.own.has(team.factionId) || factions.has(team.factionId)) return null;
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
     *    不足五人的势力全员上阵，再找一家补满（见 fillUp）。出场次序见 lineUp。
     * 同文化两队碰上，本势力人多的一方先选，另一方避开他选走的人，同一位武将不会两边都上。
     */
    lineup(team: TournamentTeam, matchIndex: number): string[] {
        const { att, def } = this.match(matchIndex), is = (t?: TournamentTeam) => t?.factionId === team.factionId;   // 按势力认，读档后队伍是新对象
        const foe = is(att) ? def : is(def) ? att : undefined;
        if (foe?.culture !== team.culture) return this.choose(team, matchIndex);
        const size = (t: TournamentTeam) => this.ownOf(t).length;
        const first = size(def) > size(att) ? def : att;
        return this.choose(team, matchIndex, foe.factionId, is(first) ? [] : this.choose(foe, matchIndex, team.factionId));
    }

    private ownOf(team: TournamentTeam): string[] {
        return this.cultures.get(team.culture)!.own.get(team.factionId)!;
    }

    private choose(team: TournamentTeam, matchIndex: number, foe?: string, taken: readonly string[] = []): string[] {
        const rnd = seededRandom(this.seed, matchIndex, team.factionId), own = this.ownOf(team);
        return lineUp(own.length >= GENERAL_COUNT ? pickFive(own, this.isFamous, this.isFemale, rnd)
            : fillUp(own, this.cultures.get(team.culture)!, this.life, rnd, foe, taken), own, this.isFamous);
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
