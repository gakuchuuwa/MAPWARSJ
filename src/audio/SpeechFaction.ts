/**
 * 播报里念哪家势力。
 * 🔴 [2027-01-01 主人「希望史实播报中，采用武将原有的势力，虽然说据点已经被占领了」]
 *    历史模式念武将自己的势力，据点换了主、军团跟着城归了别家也不改口；其他模式念军团眼下的势力。
 */
import { getFactionIdOfGeneral } from '../data/FactionGenerals';
import { currentChronicleEvent } from '../data/chronicle/ChronicleDirector';
import { getGameMode } from '../data/generalOnStage';
import { isBlankRebelFaction } from '../data/RebelFaction';

/** 主线当前这一场给这位将领定的势力（易帜、建号以前）：屋大维在腓立比是罗马共和国，不是罗马帝国 */
function chronicleFactionOf(generalId: string): string | null {
    const ev = currentChronicleEvent();
    if (!ev) return null;
    if (ev.leadGeneralId === generalId || ev.battle?.generalId === generalId) return ev.battle?.leadFactionId ?? ev.leadFactionId ?? null;
    const foe = ev.battle?.enemyGeneralId === generalId ? ev.battle.enemyFactionId : null;
    return foe && !isBlankRebelFaction(foe) ? foe : null;
}

export function speechFactionId(generalId: string | null | undefined, fallback: string): string {
    if (getGameMode() !== 'centenarian' || !generalId) return fallback;
    return chronicleFactionOf(generalId) ?? getFactionIdOfGeneral(generalId) ?? fallback;
}

/** 交战双方一起定；两边武将本是一家（打回自己老据点）时念眼下各自的势力，免得念成自己打自己 */
export function speechFactionPair<T extends string | null>(
    ownGeneralId: string | null | undefined, ownFaction: string,
    foeGeneralId: string | null | undefined, foeFaction: T,
): [string, string | T] {
    const own = speechFactionId(ownGeneralId, ownFaction);
    const foe = foeFaction ? speechFactionId(foeGeneralId, foeFaction) : foeFaction;
    return own === foe ? [ownFaction, foeFaction] : [own, foe];
}
