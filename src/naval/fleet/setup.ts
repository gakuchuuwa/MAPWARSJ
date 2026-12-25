/** 一场新海战怎么开：查场面、定船数、按跟随一方转不转半圈 */
import type { NavalSide, NavalSimInit } from '../NavalBattleSim';
import { findNavalBattleParam } from '../../data/NavalBattleParams.generated';
import { buildStage, hasPlan } from './layout';
import { FLEETS } from '../ships/fleets.mjs';
import { showCount } from '../ships/array.mjs';
import { Depth, FleetSim } from './FleetSim';
import { STAGES, turned, type FleetStage } from './stages';

/** 这一场有没有新场面；双方军团都得在船表里 */
export function hasFleetStage(eventId: string | null | undefined, legions: Partial<Record<NavalSide, string | null>> | null | undefined): boolean {
    return !!eventId && (!!STAGES[eventId] || hasPlan(eventId)) && !!FLEETS[legions?.attacker ?? ''] && !!FLEETS[legions?.defender ?? ''];
}
export function fleetBattle(eventId: string, init: NavalSimInit, legions: Record<NavalSide, string>): { sim: FleetSim; stage: FleetStage } | null {
    if (!hasFleetStage(eventId, legions)) return null;
    // 场面按攻方在右登记；攻方该在左边就整张转半圈
    let base = STAGES[eventId], counts: Record<NavalSide, number>;
    if (base) { const row = findNavalBattleParam(eventId), [a, d] = showCount(row?.attShips ?? 0, row?.defShips ?? 0); counts = { attacker: a, defender: d }; }
    else { const b = buildStage(eventId, legions); if (!b) return null; base = b.stage; counts = b.counts; }
    const stage = init.attackerRight ? base : turned(base);
    return { stage, sim: new FleetSim({ ...init, legions, counts }, stage, new Depth(stage)) };
}
