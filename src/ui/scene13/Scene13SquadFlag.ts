/**
 * 队旗：一队至少留一面旗，直到最后一个士兵倒下（2026-12-25 主人令）。
 * 平时每 FLAG_EVERY 人一面；队里最后一面旗的旗手战死，离他最近的同队士兵当场接旗，旗不落地；全队死光旗才倒。
 * 一队＝同一方同一个出兵口出来的兵；观众每发一次弹幕出来的那队单算一队；晋级赛各位武将的主将队各算一队。
 * 将旗：每支主将队另有一面竖幡（std，画法见 LegionFlagDrawer.drawStandard），旗手战死就近交给同队的人，全队死光才倒（2026-12-26 主人令突出主将队）。
 */
import type { WarMan } from './Scene13Types';

export const teamOf = (m: WarMan): object | string | number => m.vt ?? m.leads ?? m.lane;
const carries = (m: WarMan): boolean => m.hp > 0 && !m.hero && !m.siegeW;   // 乱入者、维序者头顶有名牌，器械不举旗

/** 清死人之前调：旗手刚死，把旗交出去。返回没人接、该倒在地上的旗手 */
export function passFlags(men: readonly WarMan[]): WarMan[] {
    const down: WarMan[] = [];
    for (const d of men) {
        if (d.hp > 0 || !d.flag) continue;
        let best: WarMan | null = null, bd = Infinity, held = false;
        for (const m of men) {
            if (m.f !== d.f || !carries(m) || teamOf(m) !== teamOf(d)) continue;
            if (m.flag && !d.std) { held = true; break; }   // 将旗不同：队里有别的旗也得有人接
            const k = (m.x - d.x) ** 2 + (m.y - d.y) ** 2 + (m.unseen ? 1e9 : 0);   // 没露面的忍者不举旗，排在后头
            if (k < bd) { bd = k; best = m; }
        }
        if (held || !best) down.push(d);
        else { best.flag = true; best.fo = d.fo; if (d.std) best.std = true; }
    }
    return down;
}

/** 每秒补一遍：人太少没轮到旗手的小队、旗手倒戈走了的队，头一个活着的兵举旗 */
export function fillFlags(men: readonly WarMan[]): void {
    const seen = [new Map<object | string | number, WarMan | null>(), new Map<object | string | number, WarMan | null>()];
    for (const m of men) {
        if (!carries(m)) continue;
        const teams = seen[m.f], id = teamOf(m), cur = teams.get(id);
        if (m.flag) teams.set(id, null);
        else if (cur === undefined || (cur?.unseen && !m.unseen)) teams.set(id, m);
    }
    for (const teams of seen) for (const m of teams.values()) if (m) m.flag = true;
}

/** 出兵后和每秒各查一遍：还没有将旗的主将队，由站在队伍正中的那个兵举起来 */
export function raiseStandards(men: readonly WarMan[], isCommander: (m: WarMan) => boolean): void {
    const squads = [new Map<object | string | number, WarMan[]>(), new Map<object | string | number, WarMan[]>()];
    for (const m of men) {
        if (!carries(m) || !isCommander(m)) continue;
        const id = teamOf(m), squad = squads[m.f].get(id);
        if (squad) squad.push(m); else squads[m.f].set(id, [m]);
    }
    for (const side of squads) for (const squad of side.values()) {
        if (squad.some(m => m.std)) continue;
        const cx = squad.reduce((n, m) => n + m.x, 0) / squad.length, cy = squad.reduce((n, m) => n + m.y, 0) / squad.length;
        const off = (m: WarMan): number => (m.x - cx) ** 2 + (m.y - cy) ** 2;
        const mid = squad.reduce((a, b) => off(b) < off(a) ? b : a);
        mid.std = mid.flag = true;
    }
}
