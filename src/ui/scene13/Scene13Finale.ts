import type { WarCorpse, WarMan, WarSpawn } from './Scene13Types';

/**
 * 战术场收场：最后一个兵怎么倒下。
 * 🔴 [2026-12-25 主人「请改为一个特写的慢动作镜头，看最后一个兵是如何倒下的，而且不要逃跑」]
 * 他快撑不住时全场放慢，看清致命一击；倒地动画慢慢播完，再停一会儿才退场。镜头本身走真实时间，不跟着慢。
 * 一方再无后援、只剩十个兵以内起，双方阵亡的都倒在原地；最后一个兵不边退边射、不乱跑（见 Scene13Corpses、stepMan）。
 */

/** 慢动作放到平时的几成；镜头还没推到位时更慢，等镜头 */
const SLOW = 0.35, WAIT_CAMERA = 0.2;
/** 镜头拉近到多少算推到位 */
const CLOSE_ENOUGH = 1.6;
/** 照眼前掉血的快慢，还能撑几秒（场景秒）就放慢；撑到几秒以上才恢复 */
const DOOMED_SEC = 1.2, SAFE_SEC = 2.4;
/** 只剩几个兵起不许溃逃 */
const FEW_MEN = 10;
/** 只剩几个兵起镜头推近特写，解说也跟着收口 */
export const LAST_FEW = 3;
/** 他倒下后到退场的真实毫秒：等镜头约两秒、倒地约五秒，余下看结果 */
export const FINALE_LINGER_MS = 9000;

/** 计入胜负的兵，与判负同一口径：器械和阵亡过的乱入者、维序者不算 */
export function countsAsTroop(m: WarMan): boolean {
    return m.hp > 0 && !m.siegeW && m.pop > 0;
}

/** 这一方再无后援、场上只剩十个兵（或 max 个）以内 */
export function fewLeft(f: 0 | 1, men: readonly WarMan[], pools: readonly WarSpawn[], max = FEW_MEN): boolean {
    if (pools.some(p => p.f === f && p.pool > 0)) return false;
    let n = 0;
    for (const m of men) if (m.f === f && countsAsTroop(m) && ++n > max) return false;
    return true;
}

/**
 * 慢动作里两帧之间的过渡：前一帧、后一帧各用多浓，叠着直接画上战场。k 是走到两帧之间的几成。
 * 不透明的兵先让后一帧显出来，再收前一帧，身子始终不透；半透明的（沉在水里的）此消彼长，总浓淡不变。
 * 🔴 [2026-12-28 主人「最后特写，拉近镜头的时候，会卡」] 别再先合成到小画布再搬回来：每个兵每帧一趟，一帧从 10 毫秒涨到 100 多毫秒。
 */
export function crossFade(alpha: number, k: number): [number, number] {
    if (alpha >= 1) return [Math.min(1, 2 - 2 * k), Math.min(1, 2 * k)];
    const a = alpha * (1 - k);
    return [a, (alpha - a) / (1 - a)];
}

export class TournamentFinale {
    /** 双方各自的最后一个兵：再无后援、场上只剩他一个 */
    readonly last: [WarMan | null, WarMan | null] = [null, null];
    /** 眼看要倒下的那一个；他倒下后仍记着 */
    dying: WarMan | null = null;
    /** 最后倒下的尸体 */
    corpse: WarCorpse | null = null;
    /** 战斗已因最后一个兵倒下而结束 */
    fallen = false;
    /** 此刻战场走得多快，1 为平时 */
    rate = 1;
    private readonly hp = [0, 0];
    private readonly loss = [0, 0];

    get slow(): boolean { return this.rate < 0.99; }

    /** 最后一个兵不许跑 */
    standsFirm(m: WarMan): boolean { return m === this.last[0] || m === this.last[1]; }

    /** 一方无兵、胜负已定时调用一次。末尾几个兵是被夺走、没人倒下的，不算 */
    settle(): boolean {
        this.fallen = !!this.corpse || this.last.some(m => m && m.hp <= 0);
        return this.fallen;
    }

    /** 每帧一次。sceneDt 是这一帧战场走过的秒数，realDt 是观众看到的秒数 */
    update(men: readonly WarMan[], pools: readonly WarSpawn[], sceneDt: number, realDt: number, zoom: number): void {
        if (!this.fallen) this.watch(men, pools, sceneDt);
        const want = this.fallen ? (zoom < CLOSE_ENOUGH ? WAIT_CAMERA : SLOW) : this.dying ? SLOW : 1;
        this.rate += (want - this.rate) * (1 - Math.exp(-8 * realDt));
        if (want === 1 && this.rate > 0.99) this.rate = 1;
    }

    private watch(men: readonly WarMan[], pools: readonly WarSpawn[], dt: number): void {
        let next: WarMan | null = null, soonest = Infinity;
        for (const f of [0, 1] as const) {
            let only: WarMan | null = null, n = 0;
            if (!pools.some(p => p.f === f && p.pool > 0)) for (const m of men) if (m.f === f && countsAsTroop(m)) { only = m; if (++n > 1) break; }
            if (n !== 1) only = null;
            if (!only || only !== this.last[f]) this.loss[f] = 0;
            else if (dt > 0) this.loss[f] += (Math.max(0, this.hp[f] - only.hp) / dt - this.loss[f]) * (1 - Math.exp(-dt / 0.25));
            this.last[f] = only;
            this.hp[f] = only?.hp ?? 0;
            const left = only && this.loss[f] > 0 ? only.hp / this.loss[f] : Infinity;
            if (left < (only === this.dying ? SAFE_SEC : DOOMED_SEC) && left < soonest) { soonest = left; next = only; }
        }
        this.dying = next;
    }
}
