/**
 * 军团战绩：每场陆战记下各军团的兵互相斩了多少，打完存进 .local/battle-records.jsonl，给「军团战力榜」（public/legion-rank.html）算强弱。
 * 🔴 [2026-12-27 主人「每次战斗都做个记录，看看哪个军团最强，哪个军团最弱」]
 * 只记武将的兵和武将的兵之间的斩获：观众的兵、武将技、箭塔、攻城器械打死的都不算，那些不是军团自己的本事。
 */
export interface TallyLegion {
    f: 0 | 1;
    legion: string;
    generalId: string;
    factionId: string;
    /** 武将名、势力名，榜单直接显示 */
    general: string;
    faction: string;
}
export interface BattleRecord {
    id: string;
    at: string;
    kind: string;
    title: string;
    winner: 'attacker' | 'defender' | 'draw';
    /** 双方余兵 */
    left: [number, number];
    legions: TallyLegion[];
    /** [甲, 乙, 甲斩乙, 乙斩甲]：甲、乙是 legions 里的序号，斩获按兵数 */
    pairs: [number, number, number, number][];
}

const PENDING_KEY = 'mapwar.battleRecords.pending';

export class LegionTally {
    readonly legions: TallyLegion[] = [];
    private readonly kills = new Map<string, number>();

    /** 登记一位武将带的军团，返回序号，出兵时盖在每个兵身上 */
    add(legion: TallyLegion): number {
        return this.legions.push(legion) - 1;
    }

    /** by 的兵斩了 fallen 的兵；没盖序号的（观众的兵、器械）不算，倒戈后砍自己人的也不算 */
    kill(by: number | undefined, fallen: number | undefined, men: number): void {
        if (by === undefined || fallen === undefined || this.legions[by].f === this.legions[fallen].f) return;
        const key = `${by}|${fallen}`;
        this.kills.set(key, (this.kills.get(key) ?? 0) + men);
    }

    /** 各军团眼下斩了多少，按登记的序号，单位同 kill（乱斗解说用） */
    slain(): number[] {
        const out = this.legions.map(() => 0);
        for (const [key, n] of this.kills) out[Number(key.slice(0, key.indexOf('|')))] += n;
        return out;
    }

    record(kind: string, title: string, winner: BattleRecord['winner'], left: [number, number], troopsPerMan: number): BattleRecord | null {
        const pairs: BattleRecord['pairs'] = [], of = (a: number, b: number) => Math.round((this.kills.get(`${a}|${b}`) ?? 0) * troopsPerMan);
        this.legions.forEach((x, a) => this.legions.forEach((y, b) => {
            if (x.f === 0 && y.f === 1 && (of(a, b) || of(b, a))) pairs.push([a, b, of(a, b), of(b, a)]);
        }));
        const at = new Date().toISOString();
        return pairs.length ? { id: `${at}-${Math.random().toString(36).slice(2, 7)}`, at, kind, title, winner, left, legions: this.legions, pairs } : null;
    }
}

/**
 * 存一场。先放进浏览器再交给网页服务写进文件，文件写成了才从浏览器里拿掉：
 * 开发版没有写文件的接口，就一直留着，下次用「直播晋级赛」打完一场时一起补写。
 */
export async function saveBattleRecord(record: BattleRecord): Promise<void> {
    try {
        const pending = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '[]') as BattleRecord[];
        pending.push(record);
        localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
        const res = await fetch('/api/battle-records', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(pending) });
        if (!res.ok || (await res.text()) !== 'saved') return;
        const sent = new Set(pending.map(r => r.id));
        const rest = (JSON.parse(localStorage.getItem(PENDING_KEY) ?? '[]') as BattleRecord[]).filter(r => !sent.has(r.id));
        localStorage.setItem(PENDING_KEY, JSON.stringify(rest));
    } catch (error) {
        console.warn('[军团战绩] 这一场暂时没存进文件', error);
    }
}
