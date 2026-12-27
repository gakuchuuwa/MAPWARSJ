/** 世界推演只读日历与事件表。所有时间均为跨年连续的游戏秒。 */
import type { Army } from '../../legion/Army';
import type { LegionManager } from '../../legion/LegionManager';
import type { CityManager } from '../../world/CityManager';
import { GameTime } from '../../app/GameTime';
import { getEuclideanDistance } from '../../core/DistanceUtils';
import { OrientationSystem } from '../../core/OrientationSystem';
import { clearWorldBattlefields, markBattlefieldFought } from '../../events/battlefieldState';
import { applyLegionCultureComposition, getCultureLegionName, resolveGeneralLegionName } from '../../types/CultureFormations';
import { getGeneralEliteConfig } from '../ExpeditionLegions';
import { gameLog } from '../../utils/GameLogger';
import { ownerAt, setSettlementTimes } from './WorldOwnership';
import { buildWarQueue, disbandOnField, returnRoute, warSides as sides, type Side, type QueuedWar } from './WorldWarQueue';
import type { Route } from './WorldMarchRoutes';
import { compareWars, dateAtSlot, seasonSlot, worldWarEvents } from './WorldWarEvents';

export type WorldSimArmyTag = Army & {
    worldSimSide?: Side;
    worldSimGeneralName?: string;
    __scriptPinned?: boolean;
    chronicleKeep?: boolean;
};

export interface ChronicleWorldSimDeps {
    legionManager: LegionManager;
    cityManager: CityManager;
    getYear: () => number;
    getSeason: () => 0 | 1 | 2 | 3;
    getElapsedGameSeconds: () => number;
    getTimeToNextSeason: () => number;
    /** 回看已结算战事时由现场恢复所选季节的城旗，不重新触发战果。 */
    restoreOwner?: (cityId: string, factionId: string) => void;
    onPhase?: (id: string, phase: 'depart' | 'fight' | 'settle', at: number) => void;
}

const D = GameTime.SEASON_DURATION;
type Party = { army: WorldSimArmyTag; route: Route; elapsed: number };
type War = { plan: QueuedWar; parties: Partial<Record<Side, Party>>; phase: 'march' | 'fight' | 'return' };
const active = new Map<string, War>();
const settled = new Set<string>();
const fought = new Set<string>();
const departed = new Set<string>();
let deps: ChronicleWorldSimDeps | undefined;
let departures: QueuedWar[] = [];
let cursor = 0;
let last = -Infinity;

export function isWorldSimRunning() { return !!deps; }
export function isWorldWarActive(id: string) { return active.get(id)?.phase === 'fight'; }
export function isWorldSimArmy(army: Army | null | undefined) { return !!army?.worldSimEventId; }
export function getWorldSimArmyEventId(army: Army | null | undefined) { return army?.worldSimEventId ?? null; }
export function worldWarDeparture(id: string) {
    const plan = departures.find(p => p.event.id === id);
    return plan && dateAtSlot(Math.floor(plan.departure / D));
}

function dismiss(army: Army) {
    if (army.isDestroyed) return;
    army.setVisualCombatPose(false);
    deps!.legionManager.disconnectArmyFromCombat?.(army.id);
    army.disband();
}

function clearArmies() {
    for (const war of active.values()) {
        for (const party of Object.values(war.parties)) dismiss(party.army);
    }
    active.clear();
}

function send(war: War, side: Side, veteran?: WorldSimArmyTag) {
    const { plan } = war;
    const { event } = plan;
    const team = event[side], route = plan[side];
    const origin = route.path[0];
    const army: WorldSimArmyTag | null = veteran ?? deps!.legionManager.createLegion(
        { ...origin }, team.troops, team.factionId, undefined,
        undefined, undefined, team.from || undefined, team.generalId, true);
    if (!army) {
        gameLog('expedition', '[世界推演] 起兵失败 ' + event.id + ' ' + side);
        return;
    }
    // 番号栏只写精锐番号（武将自带）或军团名（势力时代×文化），主将名另走 worldSimGeneralName
    const name = getGeneralEliteConfig(team.generalId)?.name
        ?? resolveGeneralLegionName(team.factionId, team.generalId)
        ?? getCultureLegionName(army.cultureRegion ?? null);
    Object.assign(army, {
        name, isElite: true, isScriptArmy: true, scriptMarchExempt: true, exemptFromDeployHold: true,
        worldSimEventId: event.id, worldSimSide: side, worldSimGeneralName: team.name, __scriptPinned: true, chronicleKeep: true,
    });
    const previousLine = veteran?.getRenderer()?.worldFront;
    if (veteran) {
        army.setVisualCombatPose(false);
        if (army.getFactionId() !== team.factionId) army.setFactionId(team.factionId);
    } else {
        // 只在首次起兵或跳年重建时消除 createLegion 对重叠出生点加的随机偏移。
        army.setPosition(origin.lat, origin.lng);
    }
    army.setTroops(team.troops);
    applyLegionCultureComposition(army, army.cultureRegion ?? undefined);
    if (route.seconds) army.moveAlongPath(route.path.slice(1));
    const renderer = army.getRenderer();
    if (renderer && event.category !== '海战') {
        // 接战前就让画面知道最后一段来向。攻方原地起兵时取守方来向的反向。
        const from = plan.attacker.path.findLast(p => Math.abs(p.lat - plan.field.lat) + Math.abs(p.lng - plan.field.lng) > 1e-6);
        const defendingFrom = from ? undefined : plan.defender.path.findLast(p =>
            Math.abs(p.lat - plan.field.lat) + Math.abs(p.lng - plan.field.lng) > 1e-6);
        const angle = OrientationSystem.getScreenAngleDeg(defendingFrom ?? plan.field, from ?? plan.field) * Math.PI / 180;
        const leave = plan.leave[side];
        renderer.worldMarch = {
            from: previousLine,
            to: {
                nx: Math.cos(angle), ny: -Math.sin(angle), attacker: side === 'attacker',
                cityType: event.category === '攻城' ? deps!.cityManager.getCity(event.cityId)?.type : undefined,
            },
            // 先到的军队在阵位等候。原地守军只在临战时从城中列出。
            stationed: !route.seconds,
            seconds: route.seconds || plan.begin - leave,
            elapsed: () => last - leave,
        };
    }
    war.parties[side] = { army, route, elapsed: 0 };
    if (!departed.has(event.id)) {
        departed.add(event.id);
        deps!.onPhase?.(event.id, 'depart', plan.departure);
    }
}

function advance(party: Party, elapsed: number) {
    const until = Math.min(elapsed, party.route.seconds);
    if (until <= party.elapsed) return;
    party.army.advanceWorldMarch(until - party.elapsed, until === party.route.seconds);
    party.elapsed = until;
}

function homeward(plan: QueuedWar, side: Side): Route | undefined {
    const team = plan.event[side];
    if (disbandOnField(plan.event, side)) return;
    let id: string | undefined;
    {
        let best = Infinity;
        for (const city of deps!.cityManager.getCities()) {
            if (city.factionId !== team.factionId) continue;
            const distance = getEuclideanDistance(plan.field, { lat: city.latitude, lng: city.longitude });
            if (distance < best) { best = distance; id = city.id; }
        }
    }
    const route = id && returnRoute(plan, side, id);
    if (!route) {
        gameLog('expedition', '[世界推演] 无可用返程路线 ' + plan.event.id + ' ' + side + ' ' + id);
        return;
    }
    return route;
}

function settle(war: War) {
    const { plan } = war;
    const { event, end } = plan;
    war.phase = 'return';
    if (event.category === '攻城') deps!.cityManager.setWorldSiegeFire(event.cityId, null);
    if (event.transfer) {
        const { cityId } = event.transfer;
        const date = dateAtSlot(end / D);
        const factionId = ownerAt(cityId, date.year, date.season);
        if (factionId && deps!.cityManager.getCity(cityId)?.factionId !== factionId) {
            if (settled.has(event.id)) deps!.restoreOwner?.(cityId, factionId);
            else deps!.cityManager.updateCity(cityId, { factionId }, { skipCaptureLog: true, worldBattleCapture: true });
        }
    }
    if (event.cityId?.startsWith('bf_')) markBattlefieldFought(event.cityId, true);
    if (!settled.has(event.id)) {
        settled.add(event.id);
        deps!.onPhase?.(event.id, 'settle', end);
        gameLog('expedition', '[世界推演] 【' + event.title + '】收场 winner=' + event.winner);
    }
    for (const side of sides) {
        const party = war.parties[side]!;
        const next = plan.next[side];
        if (next) {
            const target = active.get(next.plan.event.id)!;
            delete war.parties[side];
            send(target, next.side, party.army);
            continue;
        }
        const route = homeward(plan, side);
        if (!route?.seconds) {
            dismiss(party.army);
            delete war.parties[side];
            continue;
        }
        const renderer = party.army.getRenderer();
        const from = renderer?.worldFront;
        party.army.setVisualCombatPose(false);
        party.army.moveAlongPath(route.path.slice(1));
        if (renderer && from) renderer.worldMarch = { from, seconds: route.seconds, elapsed: () => last - end };
        party.route = route;
        party.elapsed = 0;
    }
}

function run(now: number, restoring = false) {
    if (!deps || now <= last) return;
    last = now;
    // 先登记本帧已到出发时刻的全部场次。即使追帧跨过几场，交接也有接收方。
    while (cursor < departures.length && departures[cursor].departure <= now) {
        const plan = departures[cursor++];
        const id = plan.event.id;
        if (restoring && plan.end <= now) {
            if (plan.event.cityId?.startsWith('bf_') && dateAtSlot(Math.floor(plan.end / D)).year === dateAtSlot(Math.floor(now / D)).year)
                markBattlefieldFought(plan.event.cityId, true);
            continue;
        }
        if (!active.has(id)) active.set(id, { plan, parties: {}, phase: 'march' });
    }
    // 必须按前后场顺序处理。后场的对手可能比前场双方更早出征。
    for (const war of [...active.values()].sort((a,b) => compareWars(a.plan.event,b.plan.event))) {
        const { plan } = war;
        const id = plan.event.id;
        const enteringBattle = war.phase === 'march';
        if (enteringBattle) {
            for (const side of sides) {
                const leave = plan.leave[side];
                if (now < leave) continue;
                if (!war.parties[side] && (!plan.previous[side] || restoring)) send(war,side);
                const party = war.parties[side];
                if (party) advance(party, now >= plan.begin ? party.route.seconds : now - leave);
            }
            if (now < plan.begin || !war.parties.attacker || !war.parties.defender) continue;
            war.phase = 'fight';
            const siege = plan.event.category === '攻城';
            for (const side of sides) {
                const army = war.parties[side]!.army;
                const renderer = army.getRenderer();
                const line = renderer?.worldMarch?.to;
                army.setVisualCombatPose(true, siege ? 'siege' : 'field', plan.field);
                if (renderer && line) {
                    const opponent = war.parties[side === 'attacker' ? 'defender' : 'attacker']!.army;
                    renderer.worldFront = { ...line, opponentId: opponent.id };
                }
            }
            if (!fought.has(id)) {
                fought.add(id);
                deps.onPhase?.(id, 'fight', plan.begin);
            }
        }
        if (now < plan.end) {
            if ((enteringBattle || restoring) && war.phase === 'fight' && plan.event.category === '攻城') {
                deps.cityManager.setWorldSiegeFire(plan.event.cityId, {
                    field: plan.field, duration: plan.combatSeconds, elapsed: () => last - plan.begin,
                });
            }
            continue;
        }
        if (war.phase === 'fight') settle(war);
        for (const side of sides) {
            const party = war.parties[side];
            if (!party) continue;
            advance(party, now - plan.end);
            if (party.elapsed >= party.route.seconds) {
                dismiss(party.army);
                delete war.parties[side];
            }
        }
        if (!war.parties.attacker && !war.parties.defender) active.delete(id);
    }
}

export function startWorldSim(d: ChronicleWorldSimDeps) {
    stopWorldSim();
    deps = d;
    const queue = buildWarQueue(worldWarEvents);
    for (const [id, reason] of queue.failures) gameLog('expedition', '[世界推演] ' + id + ' ' + reason);
    departures = queue.plans.sort((a,b) => a.departure - b.departure);
    setSettlementTimes(departures);
    seekWorldSimToYear(d.getYear(), d.getSeason());
    tickWorldSim();
}

export function stopWorldSim() {
    deps?.cityManager.clearWorldWarEffects();
    clearArmies();
    clearWorldBattlefields();
    settled.clear();
    fought.clear();
    departed.clear();
    last = -Infinity;
    departures = [];
    setSettlementTimes([]);
    deps = undefined;
}

export function seekWorldSimToYear(year: number, season = 0) {
    if (!deps) return;
    const now = seasonSlot(year, season) * D;
    if (now === last) return;
    deps.cityManager.clearWorldWarEffects();
    if (now < last) clearWorldBattlefields();
    // 向前跳到同一场战事中途，沿用原军团与入伍关系。
    for (const [id, war] of active) {
        if (now > last && (war.plan.end > now || war.phase === 'return')) continue;
        for (const party of Object.values(war.parties)) dismiss(party.army);
        active.delete(id);
    }
    // 跳年由共享归属查询恢复城旗。已结束的战事不再派兵或重放结算。
    cursor = 0;
    last = -Infinity;
    run(now, true);
}

export function onWorldSimSeason(season: number, year: number) {
    run(seasonSlot(year, season) * D);
}

export function tickWorldSim() {
    if (!deps) return;
    run(seasonSlot(deps.getYear(), deps.getSeason()) * D + D - deps.getTimeToNextSeason());
}
