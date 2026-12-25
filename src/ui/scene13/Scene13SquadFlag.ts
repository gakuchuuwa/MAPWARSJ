/**
 * 队旗：一队至少留一面旗，直到最后一个士兵倒下（2026-12-25 主人令）。
 * 平时每 FLAG_EVERY 人一面；队里最后一面旗的旗手战死，离他最近的同队士兵当场接旗，旗不落地；全队死光旗才倒。
 * 一队＝同一方同一个出兵口出来的兵；观众每发一次弹幕出来的那队单算一队。
 */
import type { WarMan } from './Scene13Types';

const teamOf = (m: WarMan): object | number => m.vt ?? m.lane;
const carries = (m: WarMan): boolean => m.hp > 0 && !m.hero && !m.siegeW;   // 乱入者、维序者头顶有名牌，器械不举旗

/** 清死人之前调：旗手刚死，把旗交出去。返回没人接、该倒在地上的旗手 */
export function passFlags(men: readonly WarMan[]): WarMan[] {
    const down: WarMan[] = [];
    for (const d of men) {
        if (d.hp > 0 || !d.flag) continue;
        let best: WarMan | null = null, bd = Infinity, held = false;
        for (const m of men) {
            if (m.f !== d.f || !carries(m) || teamOf(m) !== teamOf(d)) continue;
            if (m.flag) { held = true; break; }
            const k = (m.x - d.x) ** 2 + (m.y - d.y) ** 2 + (m.unseen ? 1e9 : 0);   // 没露面的忍者不举旗，排在后头
            if (k < bd) { bd = k; best = m; }
        }
        if (held || !best) down.push(d);
        else { best.flag = true; best.fo = d.fo; }
    }
    return down;
}

/** 每秒补一遍：人太少没轮到旗手的小队、旗手倒戈走了的队，头一个活着的兵举旗 */
export function fillFlags(men: readonly WarMan[]): void {
    const seen = [new Map<object | number, WarMan | null>(), new Map<object | number, WarMan | null>()];
    for (const m of men) {
        if (!carries(m)) continue;
        const teams = seen[m.f], id = teamOf(m), cur = teams.get(id);
        if (m.flag) teams.set(id, null);
        else if (cur === undefined || (cur?.unseen && !m.unseen)) teams.set(id, m);
    }
    for (const teams of seen) for (const m of teams.values()) if (m) m.flag = true;
}
