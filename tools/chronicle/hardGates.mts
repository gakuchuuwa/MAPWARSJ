/**
 * 🔴 [2026-11-27 第30轮] 五道硬门禁实现
 * 供 import-mainline／measure-march／audit／负样本测试共用。
 */
import { CITIES_V2 } from '../../src/data/cities_v2.ts';
import { getCityAnchoredGenerals } from '../../src/data/CityGeneralBridge.ts';
import { getGeneralRecordByGeneralId } from '../../src/data/FactionGenerals.ts';
import { getGeneralDebutYear } from '../../src/data/GeneralLifeYears.ts';
import { NAVAL_BATTLE_PARAMS } from '../../src/data/NavalBattleParams.generated.ts';
import { LEAD_FACTION_BY_EVENT } from './leadFactionRegistry.ts';
import {
    DEFENDER_REMOTE_FROM_WHITELIST,
    FLAG_CLAIM_RE,
    isSealedChapter,
    SEALED_MARCH_DETOUR_WHITELIST,
} from './hardGatesConfig.ts';

export type GateLevel = 'ERROR' | 'WARN';

export interface GateHit {
    gate: 1 | 2 | 3 | 4 | 5;
    level: GateLevel;
    eventId: string;
    message: string;
}

const NAVAL_IDS = new Set(NAVAL_BATTLE_PARAMS.map((p) => p.eventId));

const kmBetween = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) =>
    Math.hypot(
        (a.lat - b.lat) * 111,
        (a.lng - b.lng) * 111 * Math.cos(((a.lat + b.lat) * 0.5 * Math.PI) / 180),
    );

/** 与 audit nearCityNoAt／历史模式登场窗同口径：debut（默认生年+20）≤ year */
function cityHasLiveGeneral(cityId: string, year: number): boolean {
    const gens = getCityAnchoredGenerals(cityId);
    if (!gens.length) return false;
    return gens.some((g) => {
        const debut = getGeneralDebutYear(g.generalId);
        return debut == null || debut <= year;
    });
}

/** 闸1：leadFactionId 登记表 */
export function checkLeadFactionGate(input: {
    eventId: string;
    leadFactionId?: string;
    leadGeneralId?: string;
    chapterNo?: number;
}): GateHit[] {
    const hits: GateHit[] = [];
    const { eventId, leadFactionId, leadGeneralId, chapterNo } = input;
    if (!leadFactionId) return hits;

    const arch = leadGeneralId ? getGeneralRecordByGeneralId(leadGeneralId)?.factionId : undefined;
    const entry = LEAD_FACTION_BY_EVENT.get(eventId);
    const sealed = isSealedChapter(chapterNo);

    if (!entry) {
        hits.push({
            gate: 1,
            level: sealed ? 'ERROR' : 'WARN',
            eventId,
            message: `leadFactionId=${leadFactionId} 无登记表条目（废注释通行证；须写入 leadFactionRegistry）`,
        });
        return hits;
    }
    if (entry.leadFactionId !== leadFactionId) {
        hits.push({
            gate: 1,
            level: 'ERROR',
            eventId,
            message: `leadFactionId=${leadFactionId} 与登记表 ${entry.leadFactionId} 不一致`,
        });
    }
    if (arch && entry.archiveFactionId !== arch) {
        hits.push({
            gate: 1,
            level: sealed ? 'ERROR' : 'WARN',
            eventId,
            message: `档案势 ${arch} 与登记表 archiveFactionId=${entry.archiveFactionId} 不一致`,
        });
    }
    if (entry.coalitionKind !== '易帜直属') {
        hits.push({
            gate: 1,
            level: sealed ? 'ERROR' : 'WARN',
            eventId,
            message: `coalitionKind=${entry.coalitionKind} 非「易帜直属」，禁止冒挂 leadFactionId（${entry.bbSign}）`,
        });
    }
    if (!entry.bbSign?.trim()) {
        hits.push({
            gate: 1,
            level: 'ERROR',
            eventId,
            message: '登记表缺 bbSign',
        });
    }
    return hits;
}

/** 闸2：播报共举／挂旗 vs 档案势／leadFaction */
export function checkFlagClaimBriefingGate(input: {
    eventId: string;
    leadFactionId?: string;
    leadGeneralId?: string;
    strategic: string[];
    tactical: string[];
    chapterNo?: number;
}): GateHit[] {
    const hits: GateHit[] = [];
    const text = [...input.strategic, ...input.tactical].join('\n');
    if (!FLAG_CLAIM_RE.test(text)) return hits;

    const arch = input.leadGeneralId
        ? getGeneralRecordByGeneralId(input.leadGeneralId)?.factionId
        : undefined;
    const lead = input.leadFactionId;
    const sealed = isSealedChapter(input.chapterNo);
    // 命中「共举／挂旗」且跨势 leadFaction → 封章 ERROR／未封章 WARN（后幕存量记账）
    if (lead && arch && lead !== arch) {
        hits.push({
            gate: 2,
            level: sealed ? 'ERROR' : 'WARN',
            eventId: input.eventId,
            message: `播报含「共举／挂旗」措辞，且 leadFactionId=${lead} ≠ 档案势 ${arch}（疑冒挂互锁）${sealed ? '' : '；未封章记账'}`,
        });
        return hits;
    }
    hits.push({
        gate: 2,
        level: 'WARN',
        eventId: input.eventId,
        message: '播报含「共举／挂旗」措辞，请人工核是否违史（无跨势 leadFactionId）',
    });
    return hits;
}

/** 闸3：wholeBacktrack 硬拦；detour>2× 封章硬拦／未封章 WARN */
export function checkMarchDetourGate(input: {
    eventId: string;
    chapterNo?: number;
    detourOver2x?: boolean;
    detourRatio?: number;
    wholeBacktrack?: boolean;
}): GateHit[] {
    const hits: GateHit[] = [];
    if (input.wholeBacktrack) {
        const sealed = isSealedChapter(input.chapterNo);
        hits.push({
            gate: 3,
            level: sealed ? 'ERROR' : 'WARN',
            eventId: input.eventId,
            message: `wholeBacktrack（全场大折返）${sealed ? '封章硬拦' : '未封章记账 WARN'}`,
        });
    }
    if (input.detourOver2x || (input.detourRatio != null && input.detourRatio > 2)) {
        if (SEALED_MARCH_DETOUR_WHITELIST.has(input.eventId)) {
            hits.push({
                gate: 3,
                level: 'WARN',
                eventId: input.eventId,
                message: `detour>2×（ratio=${input.detourRatio ?? '?'}）封章路网白名单（禁动陆路，待画路清）`,
            });
        } else {
            const sealed = isSealedChapter(input.chapterNo);
            hits.push({
                gate: 3,
                level: sealed ? 'ERROR' : 'WARN',
                eventId: input.eventId,
                message: `detour>2×（ratio=${input.detourRatio ?? '?'}）${sealed ? '封章硬拦' : '未封章记账 WARN'}`,
            });
        }
    }
    return hits;
}

/** 闸4：守城非 relief 且 from≠目标 */
export function checkDefendRemoteFromGate(input: {
    eventId: string;
    role?: string;
    relief?: boolean;
    from?: string;
    targetCityId?: string;
    battleCategory?: string;
}): GateHit[] {
    const hits: GateHit[] = [];
    if (input.role !== 'defender') return hits;
    if (input.relief) return hits;
    const cat = input.battleCategory;
    const siegeLike = cat === '攻城' || cat === '守城' || !!input.targetCityId;
    if (!siegeLike) return hits;
    if (!input.from || !input.targetCityId) return hits;
    if (input.from === input.targetCityId) return hits;
    if (DEFENDER_REMOTE_FROM_WHITELIST.has(input.eventId)) {
        hits.push({
            gate: 4,
            level: 'WARN',
            eventId: input.eventId,
            message: `守城远距 from=${input.from}≠${input.targetCityId}（存量白名单，逐章清）`,
        });
        return hits;
    }
    hits.push({
        gate: 4,
        level: 'ERROR',
        eventId: input.eventId,
        message: `守城非 relief 且 from=${input.from} ≠ 目标 ${input.targetCityId}（硬拦）`,
    });
    return hits;
}

/** 闸5a：海战缺 NavalBattleParams */
export function checkNavalParamsGate(input: {
    eventId: string;
    battleCategory?: string;
}): GateHit[] {
    if (input.battleCategory !== '海战') return [];
    if (NAVAL_IDS.has(input.eventId)) return [];
    return [{
        gate: 5,
        level: 'ERROR',
        eventId: input.eventId,
        message: 'battleCategory=海战 但 NavalBattleParams 缺本场（硬拦）',
    }];
}

/** 闸5b：seaApproach 折线／切入点禁入无将城 9 km */
export function checkSeaApproachNearEmptyCityGate(input: {
    eventId: string;
    year: number;
    seaApproach?: { coords?: Array<{ lat: number; lng: number }> } | null;
    /** 本场 chronicleCity／at 已登记的城（含 before=after 防误翻），跳过 9 km 硬拦 */
    skipCityIds?: ReadonlySet<string> | string[];
}): GateHit[] {
    const hits: GateHit[] = [];
    const coords = input.seaApproach?.coords;
    if (!coords?.length) return hits;
    const skip = input.skipCityIds
        ? (input.skipCityIds instanceof Set ? input.skipCityIds : new Set(input.skipCityIds))
        : null;
    for (const pt of coords) {
        for (const c of CITIES_V2) {
            if (kmBetween(pt, { lat: c.lat, lng: c.lng }) > 9) continue;
            if (skip?.has(c.id)) continue;
            if (cityHasLiveGeneral(c.id, input.year)) continue;
            hits.push({
                gate: 5,
                level: 'ERROR',
                eventId: input.eventId,
                message: `seaApproach 点 (${pt.lat},${pt.lng}) 落入无在场将据点「${c.name}」(${c.id}) 9 km 内`,
            });
        }
    }
    return hits;
}

export function partitionHits(hits: GateHit[]): { errors: string[]; warns: string[] } {
    const errors: string[] = [];
    const warns: string[] = [];
    for (const h of hits) {
        const line = `[闸${h.gate}] ${h.eventId} ${h.message}`;
        if (h.level === 'ERROR') errors.push(line);
        else warns.push(line);
    }
    return { errors, warns };
}
