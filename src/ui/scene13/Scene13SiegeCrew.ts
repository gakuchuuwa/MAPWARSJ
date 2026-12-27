/**
 * 无人攻城器械的随行推车/操炮士兵（纯视觉随行，不进 men 数组，不影响兵力、索敌、碰撞与胜负结算）。
 *
 * 依据实测贴图核定：
 *   · 原图已自带炮手/弩手的火炮（bombard_cannon / houfnice）、风琴炮（organ_gun / elite_organ_gun）、
 *     阿契美尼德弩炮（siege_ballista）、火炮英雄，以及爆破单兵/火焰骆驼/攻城战象/骆驼投石机，一律返回 null 不重配；
 *   · 其余无人木制攻城塔、冲车、投石车、牵引投石机、弩炮、火箭车、猛火油柜，在车尾两侧各配 1 名本军团步兵协同推行，优先远程步兵（2026-12-27 主人令「优先跟随远程兵，因为攻城武器大部分是远程的」）。
 */
import { WAR_TYPES } from '../../data/WarTypes';
import { faceAngleDeg, isCavalryType } from './Scene13CombatMath';
import { CASTER_TYPES, SUICIDE_TYPES } from './Scene13ProjectilesAndFx';
import { isNinja } from './Scene13Types';

export interface SiegeCrewSpec {
    /** 相对器械中心向车尾后退的基准距离（世界像素） */
    back: number;
    /** 左右两名推车兵相对中轴线的侧向间距（世界像素） */
    side: number;
}

/** 自带推炮/操弩士兵或本就是单兵/动物的器械：禁止再配推车人 */
const BUILTIN_CREW_OR_CREATURE = new Set<string>([
    'siege_ballista',
    'organ_gun',
    'elite_organ_gun',
    'bombard_cannon',
    'houfnice',
    'hero_jeanbureau',
    'hero_jeandelorrain',
    'petard',
    'saboteur',
    'grenadier',
    'flaming_camel',
    'mounted_trebuchet',
    'armored_elephant',
    'elite_armored_elephant',
    'ballista_elephant',
    'elite_ballista_elephant',
]);

const TOWER_KEYS = new Set<string>(['antiquity_siege_tower', 'siege_tower', 'helepolis']);
const RAM_KEYS = new Set<string>([
    'antiquity_battering_ram', 'antiquity_capped_ram', 'antiquity_siege_ram',
    'battering_ram', 'capped_ram', 'siege_ram',
]);
const CATAPULT_KEYS = new Set<string>([
    'antiquity_mangonel', 'antiquity_onager', 'antiquity_siege_onager',
    'mangonel', 'onager', 'siege_onager', 'traction_trebuchet',
    'warwolf_trebuchet', 'bad_neighbor', 'gods_own_sling',
]);
const LIGHT_CART_KEYS = new Set<string>([
    'antiquity_scorpion', 'antiquity_heavy_scorpion', 'scorpion', 'heavy_scorpion', 'ballista',
    'rocket_cart', 'heavy_rocket_cart', 'flamethrower',
]);

export function siegeCrewSpec(key: string): SiegeCrewSpec | null {
    if (!key || BUILTIN_CREW_OR_CREATURE.has(key) || SUICIDE_TYPES.has(key)) return null;
    const lk = key.toLowerCase();
    if (lk.includes('elephant') || lk.includes('camel') || lk.startsWith('hero_')) return null;
    if (TOWER_KEYS.has(lk)) return { back: 25, side: 18 };
    if (RAM_KEYS.has(lk)) return { back: 26, side: 14 };
    if (CATAPULT_KEYS.has(lk)) return { back: 24, side: 16 };
    if (LIGHT_CART_KEYS.has(lk)) return { back: 19, side: 11 };
    return null;
}

/** 计算第 slot (0=左后, 1=右后) 名推车兵的世界坐标（按 2:1 等轴纵比压缩纵向偏移，八向紧贴车尾） */
export function siegeCrewSlotPos(
    x: number,
    y: number,
    dir: number,
    spec: SiegeCrewSpec,
    slot: 0 | 1,
): { x: number; y: number } {
    const rad = faceAngleDeg(dir) * (Math.PI / 180);
    const cos = Math.cos(rad);
    const sin = -Math.sin(rad);
    const fwdX = cos;
    const fwdY = sin * 0.58;
    const latX = -sin;
    const latY = cos * 0.58;
    const s = slot === 0 ? -1 : 1;
    return {
        x: x - fwdX * spec.back + latX * (s * spec.side),
        y: y - fwdY * spec.back + latY * (s * spec.side),
    };
}

/** 从本军团候补兵种名列表中挑选随行操器的步兵 key（优先远程步兵，本军团没有才用近战步兵，绝不选骑象车船法师） */
export function pickCrewInfantryKey(candidates: Iterable<string>): string {
    let meleeFallback = '';
    for (const key of candidates) {
        if (!key || CASTER_TYPES.has(key) || SUICIDE_TYPES.has(key) || isNinja(key) || siegeCrewSpec(key) !== null || BUILTIN_CREW_OR_CREATURE.has(key)) continue;
        const wt = WAR_TYPES[key];
        if (!wt || isCavalryType(wt)) continue;
        const lk = key.toLowerCase();
        if (lk.includes('elephant') || lk.includes('camel') || lk.includes('wagon') || lk.includes('chariot') || (lk.includes('cannon') && !lk.includes('cannoneer')) || lk.includes('organ') || lk.startsWith('hero_')) continue;
        if ((wt.armorTags ?? []).some((t) => t === 5 || t === 16 || t === 20)) continue;
        if (wt.cls === 'ranged') return key;   // 不看 rng：长枪、方阵兵的 rng 也大于 0
        if (!meleeFallback) meleeFallback = key;
    }
    return meleeFallback || 'light_infantry';
}
