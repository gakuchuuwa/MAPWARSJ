/** 一场新海战怎么开：查场面、定船数、按跟随一方转不转半圈；全部海战统一走新海战 */
import type { NavalFleetEra, NavalSide, NavalSimInit } from '../NavalBattleSim';
import { findNavalBattleParam } from '../../data/NavalBattleParams.generated';
import { deShipFleet } from '../../map/ships/shipChoice';
import { buildStage } from './layout';
import { FLEETS } from '../ships/fleets.mjs';
import { showCount } from '../ships/array.mjs';
import { Depth, FleetSim } from './FleetSim';
import { STAGES, turned, type FleetStage } from './stages';

const ERA_DEFAULT_LEGION: Record<NavalFleetEra, string> = {
    antiquity: '古典时代雅典军团',
    feudal: '封建时代中原军团',
    castle: '城堡时代意大利雇兵军团',
    imperial: '帝国时代大不列颠军团',
};

function resolveFleetLegion(name: string, init: NavalSimInit, side: NavalSide): string {
    if (name && FLEETS[name]) return name;
    const shipKey = init[side].shipKey;
    if (shipKey) {
        const hit = deShipFleet(shipKey).legion;
        if (FLEETS[hit]) return hit;
    }
    const era = init[side].era;
    if (era && FLEETS[ERA_DEFAULT_LEGION[era]]) return ERA_DEFAULT_LEGION[era];
    return '古典时代雅典军团';
}

/** 全部海战入口：专场 → 逐场布阵表 → 临场遭遇布阵，永不退回老海战。 */
export function fleetBattle(eventId: string | null, init: NavalSimInit, legions: Record<NavalSide, string>): { sim: FleetSim; stage: FleetStage } {
    const resolved: Record<NavalSide, string> = {
        attacker: resolveFleetLegion(legions.attacker, init, 'attacker'),
        defender: resolveFleetLegion(legions.defender, init, 'defender'),
    };
    let base = eventId === null ? null : STAGES[eventId];
    let counts: Record<NavalSide, number>;
    let encounter = eventId === null;
    if (base) {
        const row = findNavalBattleParam(eventId), [a, d] = showCount(row?.attShips ?? 0, row?.defShips ?? 0);
        counts = { attacker: a, defender: d };
    } else {
        const b = buildStage(eventId, resolved, init);
        base = b.stage;
        counts = b.counts;
        encounter = b.encounter;
    }
    if (init.isNightBattle && base.dawn === undefined && base.dusk === undefined && !base.night) {
        base = { ...base, night: true };
    }
    // 场面按攻方在右登记；攻方该在左边就整张转半圈
    const stage = init.attackerRight ? base : turned(base);
    return { stage, sim: new FleetSim({ ...init, legions: resolved, counts, meleeEncounter: init.meleeEncounter || encounter }, stage, new Depth(stage)) };
}
