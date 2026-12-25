import { GameTime } from '../../app/GameTime';
import { compareWars, startSlot, type WorldWarEvent } from './WorldWarEvents';
import { roadRegistry } from '../../roads/RoadRegistry';
import { roadRoute, routeFromCity, type Route, planWar, routeBetweenFields, type Plan } from './WorldMarchRoutes';

export const warSides = ['attacker', 'defender'] as const;
export type Side = typeof warSides[number];
type Link = { plan: QueuedWar; side: Side };
export type QueuedWar = Plan & {
    scheduled: number;
    leave: Record<Side, number>;
    combatSeconds: number;
    previous: Partial<Record<Side, Link>>;
    next: Partial<Record<Side, Link>>;
};

const D = GameTime.SEASON_DURATION;
const CHAIN_GAP_SEASONS = 4; // 连续军团最长间隔：一年
export function isNamedCommander(id?: string) {
    return !!id && !/_wujiang(?:_\d+)?$/.test(id);
}

/** 败军原地解散。主将伤亡、被俘或全军覆没的军团也不能连战或返程。 */
export function disbandOnField(event: WorldWarEvent, side: Side): boolean {
    return (event.winner !== 'draw' && event.winner !== side) ||
        !!event[side].destination?.startsWith('无');
}

export function returnRoute(plan: QueuedWar, side: Side, id: string): Route | undefined {
    const team = plan.event[side];
    // 连战结束后，若胜方还要进占另一个据点，先沿路进城再按去向返程。
    const capture = plan.event.transfer;
    if (plan.previous[side] && capture?.after === team.factionId && plan.event.winner === side &&
        capture.cityId !== plan.event.cityId && id && id !== capture.cityId) {
        const occupy = routeFromCity(capture.cityId, plan);
        const back = roadRegistry.findPath(capture.cityId, id);
        if (occupy && back) return roadRoute([...occupy.path].reverse().concat(roadRegistry.pathToLatLngs(back)));
    }
    const route = id === team.from && !plan.previous[side] ? plan[side] : id && routeFromCity(id, plan);
    if (route) return { seconds: route.seconds, path: [...route.path].reverse() };
}

export function arrivalTime(plan: QueuedWar, side: Side) {
    return plan.leave[side] + plan[side].seconds;
}

/** 只从已排好的前场往后传递时间。一次战役可能同时等两支不同的连战军团。 */
export function buildWarQueue(events: readonly WorldWarEvent[]) {
    const last = new Map<string, Link>();
    const plans: QueuedWar[] = [], candidates: QueuedWar[] = [];
    const failures = new Map<string, string>();
    for (const event of [...events].sort(compareWars)) {
        const base = planWar(event);
        if (!base) {
            failures.set(event.id, '无法生成出征路线');
            continue;
        }
        candidates.push({
            ...base, scheduled: base.begin, previous: {}, next: {},
            leave: { attacker:base.departure, defender:base.departure },
            combatSeconds: event.months * D / 3, // 一个月＝季长的三分之一（5 秒）
        });
    }
    for (const plan of candidates) {
        const { event } = plan;
        for (const side of warSides) {
            const id = event[side].generalId;
            const prev = id && last.get(id);
            // 主人 12-14：按史书时间，上一场打完到这一场开打间隔超过一年，不连，重新出兵
            if (!prev || startSlot(event) - startSlot(prev.plan.event) - prev.plan.event.duration > CHAIN_GAP_SEASONS) continue;
            // 目录要素12、13（主人 12-14）：同一武将军团不解散，上一场打完从战场原速接着走，不设出征点，不赶史书季节。
            const route = routeBetweenFields(prev.plan, plan);
            if (!route) {
                failures.set(event.id, prev.plan.event.id + ' 至本场无连战道路');
                break;
            }
            plan.previous[side] = prev;
            plan[side] = route;
            plan.leave[side] = prev.plan.end;
        }
        const stranded = plan.unrouted.find(side => !plan.previous[side]);
        if (stranded) failures.set(event.id, '无法生成出征路线');
        if (failures.has(event.id)) continue;
        // 连战方到了就打；另一方照史书季节起兵，先到战场等。
        for (const side of warSides) {
            const prev = plan.previous[side];
            if (!prev) continue;
            prev.plan.next[prev.side] = { plan, side };
            plan.begin = Math.max(plan.begin, arrivalTime(plan, side));
        }
        for (const side of warSides) {
            if (plan.previous[side]) continue;
            if (plan.previous.attacker || plan.previous.defender) plan.leave[side] = Math.max(plan.leave[side], plan.scheduled - plan[side].seconds);
            plan.begin = Math.max(plan.begin, arrivalTime(plan, side));
        }
        plan.departure = Math.min(plan.leave.attacker, plan.leave.defender);
        plan.end = plan.begin + plan.combatSeconds;
        for (const side of warSides) {
            const team = event[side], id = team.generalId;
            if (!id || !isNamedCommander(id)) continue;
            // 主人 12-14：除非战败，同一武将算同一支连续军团；无名武将（某国武将）不连
            if (disbandOnField(event, side)) last.delete(id);
            else last.set(id, { plan, side });
        }
        plans.push(plan);
    }
    return { plans, failures };
}
