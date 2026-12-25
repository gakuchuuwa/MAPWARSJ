/**
 * 世界推演 · 事件原子（十二要素）
 * 暂空。禁止无史证估填；须按十二要素逐项史核后再写入。
 */
export interface ChronicleWorldAtom {
    id: string;
    attackerGeneralId: string;
    defenderGeneralId: string;
    attackerFactionId: string;
    defenderFactionId: string;
    attackerTroops: number;
    defenderTroops: number;
    fromCityId: string;
    routeVia?: ReadonlyArray<{ name: string; lat: number; lng: number }>;
    warDurationSeasons?: number;
    city?: { cityId: string; before: string; after: string };
    note: string;
}

export const CHRONICLE_WORLD_ATOMS: readonly ChronicleWorldAtom[] = [];

export const CHRONICLE_WORLD_ATOMS_BY_ID: ReadonlyMap<string, ChronicleWorldAtom> = new Map(
    CHRONICLE_WORLD_ATOMS.map((a) => [a.id, a]),
);
