/**
 * 名册武将名 → generalId / aptitude / 技能 id（模拟器共用；名将优先读 GENERAL_PROFILES）
 */
import { FACTION_GENERALS } from '../src/data/FactionGenerals';
import { GENERAL_PROFILES, getTacticalSkillDef } from '../src/data/GeneralSkills';

const GENERAL_ID_BY_NAME: Record<string, string> = {};
for (const entry of Object.values(FACTION_GENERALS)) {
    GENERAL_ID_BY_NAME[entry.generalName] = entry.generalId;
}

export function resolveGeneralIdByName(name: string): string | null {
    return GENERAL_ID_BY_NAME[name] ?? null;
}

export function resolveAptitudeByGeneralName(name: string): 'create' | 'leverage' | 'reverse' {
    const gid = resolveGeneralIdByName(name);
    if (!gid) return 'create';
    const apt = GENERAL_PROFILES[gid]?.aptitude;
    if (apt === 'leverage' || apt === 'reverse') return apt;
    return 'create';
}

/** 名册载入后统计：名将无 generalId 或 GENERAL_PROFILES 档案 */
export function auditRosterGenerals(
    entries: ReadonlyArray<{ generalName: string; tier: string }>,
): { missingId: string[]; missingProfile: string[] } {
    const missingId: string[] = [];
    const missingProfile: string[] = [];
    for (const e of entries) {
        if (e.tier !== '名将') continue;
        const gid = resolveGeneralIdByName(e.generalName);
        if (!gid) {
            missingId.push(e.generalName);
            continue;
        }
        if (!GENERAL_PROFILES[gid]) missingProfile.push(e.generalName);
    }
    return { missingId, missingProfile };
}

const CIRC: Record<string, string> = {
    '①': '01', '②': '02', '③': '03', '④': '04', '⑤': '05',
    '⑥': '06', '⑦': '07', '⑧': '08', '⑨': '09', '⑩': '10',
    '⑪': '11', '⑫': '12', '⑬': '13', '⑭': '14', '⑮': '15',
    '⑯': '16', '⑰': '17', '⑱': '18', '⑲': '19', '⑳': '20',
};

/** 名册战术列 → ts_xxx（普将/无档案 fallback） */
export function rosterTacticalId(n: string): string | null {
    const m = n.match(/^(\d+)\s/);
    if (m) return `ts_${m[1].padStart(3, '0')}`;
    const cm = n.match(/^([①-⑳])/);
    if (cm) return `tac_${CIRC[cm[0][0]] || '01'}`;
    return null;
}

function formatTacticalLabel(id: string | null): string {
    if (!id) return '—';
    const def = getTacticalSkillDef(id);
    if (!def) return id;
    const idx = def.index ?? parseInt(id.replace(/\D/g, ''), 10);
    return `${idx} ${def.displayName}`;
}

/** 名将优先 GENERAL_PROFILES；否则回退名册解析 */
export function resolveCombatSkillIds(
    generalName: string,
    tier: string,
    rosterTactical: string,
): { tacticalSkillId: string | null } {
    if (tier === '名将') {
        const gid = resolveGeneralIdByName(generalName);
        const p = gid ? GENERAL_PROFILES[gid] : null;
        if (p) {
            return {
                tacticalSkillId: p.tacticalSkillId || null,
            };
        }
    }
    return {
        tacticalSkillId: rosterTacticalId(rosterTactical),
    };
}

/** 模拟输出用：与 resolveCombatSkillIds 同源的标签 */
export function resolveCombatSkillLabels(
    generalName: string,
    tier: string,
    rosterTactical: string,
): { tacticalName: string } {
    const ids = resolveCombatSkillIds(generalName, tier, rosterTactical);
    const gid = tier === '名将' ? resolveGeneralIdByName(generalName) : null;
    if (gid && GENERAL_PROFILES[gid]) {
        return {
            tacticalName: formatTacticalLabel(ids.tacticalSkillId),
        };
    }
    return { tacticalName: rosterTactical };
}

/** 名册 eliteTier 列（T0–T4）→ combat-model 0..4；无番号/非法 → null */
export function parseRosterEliteTier(raw: string | undefined | null): number | null {
    const s = (raw ?? '').trim();
    if (!s || s === '—' || s === '-') return null;
    const m = s.match(/^T?\s*([0-4])$/i);
    if (!m) return null;
    return parseInt(m[1], 10);
}
