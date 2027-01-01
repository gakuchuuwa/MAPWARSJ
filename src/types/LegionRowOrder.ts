/**
 * 军团三排的两套排序 + 主将队站位（战略地图方阵与战术模式共用的唯一口径）。
 *
 * 🔴 主人 2026-12-30 新定（取代旧版排序）：
 *   「象狗，战车，步兵，骑兵，投掷，弩手，弓手，法术，火器，弓骑，这是占位排序。前面的靠前站。同兵种占位普通兵前于特俗兵前于地区兵前于城堡兵」
 *   「法术，象狗，战车，火器，弓骑，骑兵，投掷，弓手，弩手，步兵，这是挡位排序。前面的挡位少，同兵种挡位城堡兵高于地区兵高于特殊兵高于普通兵」
 * 🔴 主人 2026-11-04：「战略地图上主将和阵型的位置请和战术一致。主将在2档之间。」
 *
 * - 占位排序：编制三排按此表先后（slots[0] → slots[2]）。战术开阵照样三排，只是中排骑兵向两边展开，主将队站位同下，见 fieldFormationPlan。
 * - 档位排序：三排各拿几档（几队）。表里越靠前档越少：排第一的拿 2 档，其次 3 档，最后 4 档。
 * - 主将队（第 10 队）：站在「2 档那一排」的两队正中；方阵 3-3-3 没有 2 档排，站前排正中再往前（矛头）。
 */
import { WAR_TYPES } from '../data/WarTypes';
import { UNIT_GRADE } from '../data/UnitGrade';
import type { CompositionSlot } from './LegionComposition';
import type { FormationMode } from './CultureFormations';

export type LegionRowClass =
    | '战象' | '战犬' | '战车' | '步兵' | '骑兵' | '投掷' | '弩手' | '弓手' | '法术' | '火器' | '弓骑';

/** 占位排序（2026-12-30 新规则）：越靠前越站前排；战象与战犬合称「象狗」同排最前 */
export const ROW_PLACEMENT_ORDER: readonly LegionRowClass[] =
    ['战象', '战犬', '战车', '步兵', '骑兵', '投掷', '弩手', '弓手', '法术', '火器', '弓骑'];

/** 档位排序（2026-12-30 新规则）：越靠前档越少（第一拿 2 档，最后拿 4 档）；战象与战犬同属「象狗」 */
export const ROW_TIER_COUNT_ORDER: readonly LegionRowClass[] =
    ['法术', '战象', '战犬', '战车', '火器', '弓骑', '骑兵', '投掷', '弓手', '弩手', '步兵'];

/** 🔴 2026-11-09 主人「写着象呢，看样子」：id 里没有 elephant 但兵模是战象的 */
const ELEPHANT = new Set(['sannahya', 'elite_sannahya']);
const WAR_DOG = new Set(['war_dog', 'elite_war_dog']);
const SPELL = new Set(['monk', 'priest', 'priestess', 'pagan_priest', 'missionary']);
const GUNPOWDER = new Set(['hand_cannoneer', 'janissary', 'elite_janissary', 'royal_janissary', 'grenadier', 'conquistador', 'elite_conquistador', 'organ_gun', 'elite_organ_gun', 'bombard_cannon', 'rocket_cart', 'heavy_rocket_cart', 'houfnice', 'flamethrower']);
const THROW = /skirmisher|peltast|sling|throwing_axeman|chakram|gbeto|javelin/;
const CROSSBOW = /crossbow|arbalest|gastraphetes|chukonu|archer_of_the_eyes/;
const BOW = /archer|bowman|longbow|recurve|laminated/;

/** 兵种归入十类之一（战象与战犬排序同属「象狗」，解说分称战象/战犬） */
export function rowClassOf(unitKey: string): LegionRowClass {
    const t = unitKey;
    if (t.includes('elephant') || ELEPHANT.has(t)) return '战象';
    if (WAR_DOG.has(t)) return '战犬';
    if (t.includes('chariot') || t.includes('ratha') || t.includes('wagon')) return '战车';
    if (SPELL.has(t)) return '法术';
    if (GUNPOWDER.has(t)) return '火器';
    const w = (WAR_TYPES as Record<string, { cls?: string; rng?: number }>)[t];
    const cls = w?.cls ?? 'melee';
    const rng = w?.rng ?? 0;
    if (cls === 'cav') return rng >= 100 ? '弓骑' : '骑兵';
    if (THROW.test(t)) return '投掷';
    if (CROSSBOW.test(t)) return '弩手';
    if (BOW.test(t)) return '弓手';
    return cls === 'ranged' ? '弓手' : '步兵';
}

/** 档数模式 → 阵型（七阵型各排人数互不相同，一一对应） */
const PATTERN_TO_FORMATION: Readonly<Record<string, FormationMode>> = {
    '2-3-4': 'triangle', '2-4-3': 'crane_wing', '4-3-2': 'echelon',
    '4-2-3': 'balance_yoke', '3-4-2': 'fish_scale', '3-2-4': 'crescent', '3-3-3': 'square',
};

/**
 * 同类兵种之间的高低（🔴 2026-11-09 主人）：
 *   「同兵种中，城堡兵大于高级兵大于特殊兵大于普通兵」「按『拿的档多』办」；
 *   「占位可以反过来，同兵种，普通兵在前，城堡兵在后。挡位城堡兵高档，普通兵低档」；
 *   「卡尔马军团是丹麦，当然是本文化优先呀」——同级时本文化的兵算高。
 *   英雄不参与比较（主人：「英雄不是兵，是英雄」）。等级表见 data/UnitGrade.ts。
 * 返回值越大越高：档多、站后。不能比较时返回 null（保持原先后）。
 */
const GRADE_RANK: Readonly<Record<string, number>> = { 正规兵: 0, 特殊兵: 1, 高级兵: 2, 城堡兵: 3 };
function sameClassRank(unitKey: string, region?: string): number | null {
    const g = UNIT_GRADE[unitKey];
    const r = g ? GRADE_RANK[g.grade] : undefined;
    if (r === undefined) return null;
    const own = !!region && !!g.home?.some((h) => isSameCulture(h, region));
    return r * 2 + (own ? 1 : 0);
}
/** 德版文明名（复数，如 DANES）与军团文化键（如 DANES / THRACIAN / SLAVIC）是否同一文化 */
function isSameCulture(deCiv: string, region: string): boolean {
    const a = deCiv.toUpperCase(), b = region.toUpperCase();
    return a === b || a.startsWith(b) || b.startsWith(a.replace(/S$/, ''));
}

/**
 * 按两套排序给三排定位、定档：返回重排后的 slots 与对应阵型。
 * 同类兵种：按等级（含本文化优先）定——高的档多、站后；比不出高低时保持原先后（程序默认处理）。
 * region＝军团文化键，用于「本文化优先」；不传时只比等级。不是 3 排的编制原样返回（formationMode = null）。
 */
export function arrangeLegionRows(slots: readonly CompositionSlot[], region?: string): { slots: CompositionSlot[]; formationMode: FormationMode | null } {
    if (slots.length !== 3) return { slots: slots.map((s) => ({ ...s })), formationMode: null };
    const rows = slots.map((s, i) => ({ s, i, cls: rowClassOf(s.type), rank: sameClassRank(s.type, region) }));
    const groupOf = (c: LegionRowClass): LegionRowClass => (c === '战犬' ? '战象' : c);
    type Row = typeof rows[number];
    const tie = (a: Row, b: Row) => (a.rank !== null && b.rank !== null && a.rank !== b.rank ? a.rank - b.rank : a.i - b.i);
    const byTier = [...rows].sort((a, b) =>
        ROW_TIER_COUNT_ORDER.indexOf(groupOf(a.cls)) - ROW_TIER_COUNT_ORDER.indexOf(groupOf(b.cls)) || tie(a, b));
    const count = new Map<number, number>();
    byTier.forEach((r, k) => count.set(r.i, k + 2));   // 2 / 3 / 4
    const byPlace = [...rows].sort((a, b) =>
        ROW_PLACEMENT_ORDER.indexOf(groupOf(a.cls)) - ROW_PLACEMENT_ORDER.indexOf(groupOf(b.cls)) || tie(a, b));
    const out = byPlace.map((r) => ({ ...r.s, count: count.get(r.i)! }));
    return { slots: out, formationMode: PATTERN_TO_FORMATION[out.map((s) => s.count).join('-')] ?? null };
}

/** 七阵型各排格位数（唯一权威；CultureFormations 原样转出）。决定编制展开后哪几队算原来的第几排（战略方阵、战术开阵都据此分排）。
 *  🔴 渲染层按扁平 index 0..8 把 cultureSlots 填进布局表第 i 个格位 —— slots 自身不带分排信息，
 *  分排边界完全由阵型决定。所以 slots 的分组数必须与本表逐项相等，否则兵种跨排错位。
 *  （放在本文件而非 CultureFormations：本文件只依赖 WarTypes，渲染表在模块加载时就要读它，避开循环引用。） */
export const FORMATION_ROW_COUNTS: Readonly<Record<FormationMode, readonly [number, number, number]>> = {
    triangle:     [2, 3, 4],
    echelon:      [4, 3, 2],
    fish_scale:   [3, 4, 2],
    crane_wing:   [2, 4, 3],
    crescent:     [3, 2, 4],
    balance_yoke: [4, 2, 3],
    square:       [3, 3, 3],
};

/**
 * 主将队站在哪一排：「2 档那一排」的下标（0 前 / 1 中 / 2 后）；
 * 方阵 3-3-3 没有 2 档排 → -1（前排正中再往前一排，全阵矛头）。
 */
export function commanderRowOf(mode: FormationMode): -1 | 0 | 1 | 2 {
    const i = (FORMATION_ROW_COUNTS[mode] ?? FORMATION_ROW_COUNTS.square).indexOf(2);
    return i < 0 ? -1 : (i as 0 | 1 | 2);
}

/** 战术开阵：每队落在哪一排（0 前 / 1 中 / 2 后）、是不是中段侧翼 */
export interface FieldCell { row: 0 | 1 | 2; wing: boolean }

/**
 * 战术开阵编排，野战、攻城、晋级赛同一套（2026-12-31 主人「和之前一样，还是三排，只不过中间的的骑兵，向两边扩展了」）。战略地图方阵不用它：
 *   · 始终三排：旧中排整排是骑兵/弓骑 → 这排向两翼列阵（仍在中排深度）；不是 → 原地留在中排。
 *   · 主将队站「2 档那一排」的正中（2027-01-01 主人「把主将队，还是放回2档的中间吧」，与战略地图同一个 commanderRowOf）；
 *     那一排整排抽作侧翼时主将独占它的中心；方阵没有 2 档排，站前排正中再往前一排（row = -1）。
 *   · 另两排留在原位；列数按实际队数，不强行凑 4 列。
 */
export function fieldFormationPlan(keys: readonly string[], mode: FormationMode): { cells: FieldCell[]; commander: { row: -1 | 0 | 1 | 2; left: number }; moved: boolean } {
    const counts = FORMATION_ROW_COUNTS[mode] ?? FORMATION_ROW_COUNTS.square;
    const oldRow = (i: number): 0 | 1 | 2 => (i < counts[0] ? 0 : i < counts[0] + counts[1] ? 1 : 2);
    const middle = keys.slice(counts[0], counts[0] + counts[1]);
    const moved = counts[1] > 0 && middle.length === counts[1]
        && middle.every((k) => {
            const c = rowClassOf(k);
            return c === '骑兵' || c === '弓骑';
        });
    const cells: FieldCell[] = keys.map((_, i) => {
        const r = oldRow(i);
        return moved ? { row: r, wing: r === 1 } : { row: r, wing: false };
    });
    const rowCounts: [number, number, number] = [0, 0, 0];
    for (const c of cells) if (!c.wing) rowCounts[c.row]++;
    const row = commanderRowOf(mode);
    return { cells, commander: { row, left: row === -1 ? 0 : Math.floor(rowCounts[row] / 2) }, moved };
}
