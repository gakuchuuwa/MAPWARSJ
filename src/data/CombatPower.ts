/**
 * 兵种分类战力（一种兵算一种战力，同类内对比，不跨类硬比）。
 *
 * 🔴 [2026-12-30 主人定]「战力设计，应该是一类的一比，不能是综合比，远程没法和近战比」
 *    - 全库划分为 8 种兵种战力（近战步兵 / 步兵远程 / 近战骑兵 / 远程骑兵 /
 *      近战战象 / 远程战象 / 攻城器械 / 战船）；火枪并入步兵远程，近战战车并入近战骑兵，远程战车并入远程骑兵。
 *    - 英雄不再另起一套重复分类，直接按自身作战形态归入对应 8 类；
 *      但每一类的基准 100 分仅由「该类常规非英雄兵」的中位数决定，
 *      这样无论看英雄本身还是看军团三排，都用同一把尺子，超模一目了然。
 *    - 仅给兵种鉴赏与军团编辑器（legion-editor.html）展示与排序用，
 *      不修改 WAR_TYPES 实战数值。
 */
import { WAR_TYPES, type WarType } from './WarTypes';
import { UNIT_CLASS_BY_KEY } from './UnitClasses';
import { DE_UNIT_SOURCE_TYPE } from './deUnitSourceTypes';

/** 8 种兵种战力类别 */
export type PowerCategory =
    | 'melee_inf'     // 近战步兵（刀盾 / 剑士 / 双手 / 长枪 / 方阵）
    | 'ranged_inf'    // 步兵远程（弓 / 弩 / 投掷 / 火枪 / 僧侣祭司）
    | 'melee_cav'     // 近战骑兵（战骑 / 枪骑 / 骆驼 / 近战战车）
    | 'ranged_cav'    // 远程骑兵（弓骑 / 投掷骑 / 火枪骑 / 远程战车）
    | 'elephant'      // 近战战象
    | 'ranged_elephant' // 远程战象（象弓 / 弩炮象）
    | 'siege'         // 攻城器械
    | 'naval';        // 战船

export const POWER_CATEGORY_LABEL: Record<PowerCategory, string> = {
    melee_inf: '近战步兵',
    ranged_inf: '步兵远程',
    melee_cav: '近战骑兵',
    ranged_cav: '远程骑兵',
    elephant: '近战战象',
    ranged_elephant: '远程战象',
    siege: '攻城器械',
    naval: '战船',
};

export const POWER_CATEGORY_ORDER: readonly PowerCategory[] = [
    'melee_inf',
    'ranged_inf',
    'melee_cav',
    'ranged_cav',
    'elephant',
    'ranged_elephant',
    'siege',
    'naval',
];

/** 装填下限（秒），避免除零。 */
const MIN_RELOAD = 1.0;

/** 自爆单位（爆破舰/爆破筏等 DE 装填=0）：把一次性伤害摊到名义交战窗口。 */
const ONESHOT_WINDOW = 10;

/** DE 彩蛋 / 动物 / 平民单位：不计入战力，也不污染常规基准。 */
const EXCLUDED_UNIT_IDS = new Set([
    'fishing_ship', 'trade_cart', 'villager', 'cart', 'king', 'merchant', 'ox_cart',
    'ox_wagon', 'relic_cart', 'repairer', 'treasure_chest', 'wheeled_ship', 'spy',
    'alfred_the_alpaca', 'alpaca', 'bactrian_camel', 'camel', 'cobra_car', 'dire_wolf',
    'donkey', 'dummy_target', 'furious_the_monkey_boy', 'horse', 'iron_boar', 'monkey',
    'nessie', 'penguin', 'photonman', 'rabid_wolf', 'sharkatzor', 'stormy_dog',
    'war_penguin', 'wild_alpaca', 'wild_bactrian_camel', 'wild_camel', 'wild_horse',
    'goat', 'ornlu_the_wolf', 'hunting_wolf', 'emperor_in_a_barrel', 'emperor_in_a_litter',
]);

const NAVAL_ID_RE = /(ship|galley|galleon|caravel|dromon|trireme|bireme|monoreme|lembos|hulk|carrack|raft|canoe|junk|trade_cog|turtle|lou_chuan|longboat|dragon_ship|drakkar|artemisia|dionysus|stoertebeker|dreki|themistocles$|aeginetan|yisunshin|zhenghe|middlebrook)/i;
const SIEGE_ID_RE = /(?:^|_)(ram|mangonel|scorpion|onager|trebuchet|bombard|cannon|ballista|siege|catapult|petard|houfnice|organ_gun|rocket_cart|flamethrower|flaming_camel|helepolis|hero_jeandelorrain|hero_jeanbureau)(?:_|$)/i;

const RANGED_CATEGORIES = new Set<PowerCategory>(['ranged_inf', 'ranged_cav', 'ranged_elephant', 'siege']);

/** 判断单位是否为英雄/精英（不计入常规基准池，避免拉高该类 100 分线）。 */
function isHeroOrElite(unitId: string, u: WarType): boolean {
    const src = DE_UNIT_SOURCE_TYPE[unitId];
    if (src === 'hero' || src === 'elite') return true;
    if (/^hero_/i.test(unitId) || unitId === 'guanyu') return true;
    if (u.name?.startsWith('英雄 ')) return true;
    return false;
}

/** 判定单个兵种归属 8 种战力中的哪一类；非战斗/彩蛋返回 null。 */
export function getUnitPowerCategory(unitId: string): PowerCategory | null {
    const u = WAR_TYPES[unitId];
    if (!u || u.atk <= 0) return null;
    if (EXCLUDED_UNIT_IDS.has(unitId)) return null;
    if (DE_UNIT_SOURCE_TYPE[unitId] === 'noncombat') return null;

    const uc = UNIT_CLASS_BY_KEY[unitId];
    const tags = u.armorTags || [];

    // 1. 战船（含海战英雄船）
    if (tags.includes(16) || NAVAL_ID_RE.test(unitId)) return 'naval';

    // 2. 战象（近战象 vs 远程象）
    if (tags.includes(5) || /elephant|sannahya/i.test(unitId)) {
        return u.rng >= 80 ? 'ranged_elephant' : 'elephant';
    }

    // 3. 战车（近战战车归近战骑兵，远程战车归远程骑兵；含不带 chariot 字样的战车英雄）
    if (/chariot|ratha|war_wagon/i.test(unitId) || unitId === 'hero_liubiao' || unitId === 'hero_tsarkonstantin' || unitId === 'hero_darius') {
        return u.rng >= 80 ? 'ranged_cav' : 'melee_cav';
    }

    // 4. 攻城器械（含英雄巨投/手推炮及超远射程炮火）
    if (uc === 13 || uc === 55 || tags.includes(20) || SIEGE_ID_RE.test(unitId) || u.rng >= 440) return 'siege';

    // 5. 骑兵（近战骑兵 vs 远程骑兵；长枪骑 rng=40 属近战）
    // 骑没骑马只认 WAR_TYPES 的 cls 与护甲类（骑兵 8、骆驼 30）；不看 UNIT_CLASS，
    // 那张表是按数值反查出来的，会把步行的标枪手、步射英雄误判成骑兵。
    const isMounted = u.cls === 'cav' || tags.includes(8) || tags.includes(30);
    if (isMounted) {
        return u.rng >= 80 ? 'ranged_cav' : 'melee_cav';
    }

    // 6. 步兵（步兵远程含弓/弩/投掷/火枪/僧侣 vs 近战步兵）
    return u.rng >= 80 ? 'ranged_inf' : 'melee_inf';
}

export interface PowerBreakdown {
    /** 所属兵种战力类别 */
    category: PowerCategory;
    /** 类别中文名（如 近战步兵 / 步兵远程 / 远程骑兵） */
    categoryLabel: string;
    /** 有效输出（攻/装填 × 同类射程修正） */
    dps: number;
    /** 有效血（血 × 护甲折算） */
    ehp: number;
    /** 归一化前的原始值 */
    raw: number;
    /** 同类战力指数：该类常规兵中位数 = 100 */
    index: number;
    /** 该类常规基准样本数 */
    groupBaseCount: number;
}

interface GroupBaseline {
    medSpd: number;
    medRng: number;
    medRaw: number;
    baseCount: number;
}

function median(vals: number[], fallback: number): number {
    if (vals.length === 0) return fallback;
    const s = vals.slice().sort((a, b) => a - b);
    return s[Math.floor(s.length / 2)];
}

let refs: { melee: number; pierce: number } | null = null;
let baselines: Map<PowerCategory, GroupBaseline> | null = null;

/** 编辑器保存兵种属性后，重新计算全表参考攻击与各类基准。 */
export function invalidateCombatPowerCache(): void {
    refs = null;
    baselines = null;
}

function ensureRefs(): { melee: number; pierce: number } {
    if (!refs) {
        const all = Object.values(WAR_TYPES);
        refs = {
            melee: median(all.filter(u => u.dmgType === 'melee' && u.atk > 0).map(u => u.atk), 10),
            pierce: median(all.filter(u => u.dmgType === 'pierce' && u.atk > 0).map(u => u.atk), 8),
        };
    }
    return refs;
}

function calcMetrics(
    u: WarType,
    category: PowerCategory,
    medSpd: number,
    medRng: number,
): { dps: number; ehp: number; raw: number } {
    const ref = ensureRefs();
    const reload = u.reload > 0 ? Math.max(u.reload, MIN_RELOAD) : ONESHOT_WINDOW;
    // 同类内部射程修正：仅远程类按相对同类基准射程柔和调节，不跨类硬凑
    const rngMod = RANGED_CATEGORIES.has(category) && u.rng > 0 && medRng > 0
        ? Math.pow(u.rng / medRng, 0.35)
        : 1;
    // 同类内部移速修正：以同类基准移速为 1，上限封顶避免极端值
    const spdMod = u.spd > 0 && medSpd > 0
        ? Math.pow(Math.min(u.spd / medSpd, 1.25), 0.35)
        : 1;

    const dps = (u.atk / reload) * rngMod;
    const soak = (r: number, armor: number) => r / Math.max(r - armor, 1);
    const ehp = u.hp * 0.5 * (soak(ref.melee, u.meleeArmor) + soak(ref.pierce, u.pierceArmor));
    return { dps, ehp, raw: Math.sqrt(dps * ehp) * spdMod };
}

function ensureBaselines(): Map<PowerCategory, GroupBaseline> {
    if (baselines) return baselines;
    ensureRefs();

    const buckets = new Map<PowerCategory, Array<{ id: string; u: WarType; hero: boolean }>>();
    for (const [id, u] of Object.entries(WAR_TYPES)) {
        const cat = getUnitPowerCategory(id);
        if (!cat) continue;
        let arr = buckets.get(cat);
        if (!arr) {
            arr = [];
            buckets.set(cat, arr);
        }
        arr.push({ id, u, hero: isHeroOrElite(id, u) });
    }

    const out = new Map<PowerCategory, GroupBaseline>();
    for (const [cat, list] of buckets.entries()) {
        const regs = list.filter(x => !x.hero);
        const pool = regs.length > 0 ? regs : list;
        const medSpd = median(pool.map(x => x.u.spd).filter(v => v > 0), 40);
        const medRng = median(pool.map(x => x.u.rng).filter(v => v > 0), 160);
        const raws = pool.map(x => calcMetrics(x.u, cat, medSpd, medRng).raw).filter(v => v > 0);
        const medRaw = median(raws, 1);
        out.set(cat, { medSpd, medRng, medRaw, baseCount: pool.length });
    }
    baselines = out;
    return out;
}

/** 取某兵种在其自身类别内的战力明细；非战斗/彩蛋单位返回 undefined。 */
export function getCombatPower(unitId: string): PowerBreakdown | undefined {
    const u = WAR_TYPES[unitId];
    if (!u || u.atk <= 0) return undefined;
    const category = getUnitPowerCategory(unitId);
    if (!category) return undefined;
    const base = ensureBaselines().get(category);
    if (!base || base.medRaw <= 0) return undefined;

    const { dps, ehp, raw } = calcMetrics(u, category, base.medSpd, base.medRng);
    if (raw <= 0) return undefined;
    return {
        category,
        categoryLabel: POWER_CATEGORY_LABEL[category],
        dps,
        ehp,
        raw,
        index: Math.round((raw / base.medRaw) * 100),
        groupBaseCount: base.baseCount,
    };
}

/** 军团（三排编成）战力。 */
export interface LegionPower {
    /** 军团综合战力指数：三排各自「同类相对战力」的人数加权平均（同类常规中位 = 100）。 */
    index: number;
    /** 逐排明细，顺序就是编成里的格位顺序（前排 / 中坚 / 后排）。 */
    rows: Array<{
        type: string;
        name: string;
        count: number;
        index: number | null;
        category: PowerCategory | null;
        categoryLabel: string;
    }>;
    /** 编成里有几个人查不到战力（旧 ID / 非战斗单位），用来在界面上提示口径不全。 */
    unknownCount: number;
}

/**
 * 算一支军团三排在各自兵种赛道上的平均精锐度。
 * 每排先在自己兵种类别内归一化（常规中位 = 100），再按格位人数加权平均，
 * 不再拿远程原始数值跟近战原始数值硬比。
 */
export function getLegionPower(slots: Array<{ type: string; count: number }>): LegionPower | undefined {
    if (!slots || slots.length === 0) return undefined;
    let weighted = 0;
    let people = 0;
    let unknownCount = 0;
    const rows: LegionPower['rows'] = [];
    for (const s of slots) {
        const count = s.count ?? 0;
        const p = getCombatPower(s.type);
        rows.push({
            type: s.type,
            name: WAR_TYPES[s.type]?.name ?? s.type,
            count,
            index: p?.index ?? null,
            category: p?.category ?? null,
            categoryLabel: p?.categoryLabel ?? '',
        });
        people += count;
        if (p) weighted += p.index * count;
        else unknownCount += count;
    }
    if (people <= 0) return undefined;
    const known = people - unknownCount;
    return { index: known > 0 ? Math.round(weighted / known) : 0, rows, unknownCount };
}

/** 当前使用的参考攻击值（用于详情卡说明）。 */
export function getPowerRefs(): { melee: number; pierce: number } {
    return ensureRefs();
}
