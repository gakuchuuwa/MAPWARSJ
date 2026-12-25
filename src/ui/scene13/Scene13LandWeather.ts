/**
 * 陆战天气对打仗的影响（2026-12-23 主人「战斗中有各种天气，请添加相应的效果」）。
 * 晋级赛解说照这张表讲影响，改了哪种天气的效果，要同步看 TournamentCommentary 的 SKY_HIT。
 * 双方一视同仁；海战另有自己的表，见 NavalBattleSim 的 WEATHER_EFFECTS。
 */
import type { WarType } from '../../data/WarTypes';
import type { WeatherKind } from '../../world/environment/weatherCatalog';
import { isCavalryType } from './Scene13CombatMath';
import { accuracyOf, CASTER_TYPES, FIREARM_TYPES, MIN_RANGE_TYPES } from './Scene13ProjectilesAndFx';

/**
 * 🔴 [2026-12-24 主人「士兵的移动速度变慢了，带不动节奏」] 脚步只轻轻拖一下（骑兵最多慢一成，原先最多慢 28%）；
 * 天气的分量落在射程、命中、火器上，别再靠拖慢脚步来表现。
 * 最强时的乘数：foot 步行 · horse 骑兵战车战象 · range 射程 · acc 弓弩投掷命中 · gun 火器打得响的比例
 */
export interface LandWeather { foot: number; horse: number; range: number; acc: number; gun: number }

export const CLEAR_LAND_WEATHER: LandWeather = { foot: 1, horse: 1, range: 1, acc: 1, gun: 1 };

export const LAND_WEATHER: Record<WeatherKind, LandWeather> = {
    // 雨：弓弦受潮发软，火药火绳打不着，泥地最拖马蹄
    SEA_STORM: { foot: 0.95, horse: 0.9, range: 0.8, acc: 0.65, gun: 0.25 },
    MONSOON_SQUALL: { foot: 0.97, horse: 0.93, range: 0.85, acc: 0.78, gun: 0.4 },
    DRIZZLE_MIST: { foot: 0.99, horse: 0.97, range: 0.92, acc: 0.9, gun: 0.75 },
    // 雾：走得动、打得响，就是看不远
    SEA_FOG: { foot: 1, horse: 1, range: 0.65, acc: 0.85, gun: 0.9 },
    SNOW: { foot: 0.97, horse: 0.96, range: 0.9, acc: 0.85, gun: 0.75 },
    BLIZZARD: { foot: 0.93, horse: 0.92, range: 0.7, acc: 0.65, gun: 0.5 },
    // 风沙：睁不开眼，箭被吹偏
    SANDSTORM: { foot: 0.96, horse: 0.96, range: 0.7, acc: 0.65, gun: 0.75 },
    GALE: { foot: 1, horse: 1, range: 0.9, acc: 0.75, gun: 0.95 },
    FREEZE: { foot: 0.97, horse: 0.98, range: 0.92, acc: 0.88, gun: 0.9 },
    HEATWAVE: { foot: 0.97, horse: 0.97, range: 1, acc: 0.95, gun: 1 },
};

const levels = new Map<string, LandWeather>();

/** 当前天气的乘数。弱于 0.3 与画面同口径算晴；往上分三档，同一档返回同一个对象，好让外面只在换档时重算兵种表 */
export function landWeatherOf(sky: { kind: WeatherKind; strength: number } | null): LandWeather {
    if (!sky || sky.strength < 0.3) return CLEAR_LAND_WEATHER;
    const level = Math.min(3, Math.ceil(sky.strength * 3));
    const id = `${sky.kind}${level}`;
    let v = levels.get(id);
    if (!v) {
        const full = LAND_WEATHER[sky.kind], at = (k: number): number => 1 + (k - 1) * level / 3;
        v = { foot: at(full.foot), horse: at(full.horse), range: at(full.range), acc: at(full.acc), gun: at(full.gun) };
        levels.set(id, v);
    }
    return v;
}

/** 移速与射程乘上天气。t 已换到地图尺。射程只改弓弩火枪投掷：攻城器械有打不到的近圈、法术不靠弓弦、长矛是贴身打 */
export function weatherStats<T extends WarType>(key: string, t: T, wx: LandWeather): T {
    if (wx === CLEAR_LAND_WEATHER) return t;
    const shoots = t.rng > 65 && t.cls !== 'melee' && !MIN_RANGE_TYPES[key] && !CASTER_TYPES.has(key);
    return { ...t, spd: t.spd * (isCavalryType(t) ? wx.horse : wx.foot), rng: shoots ? t.rng * wx.range : t.rng };
}

/** 这一轮出手打中的百分比。法术与抛石、飞斧（原本必中）不受影响；火炮原本必中，但药湿了照样打不响 */
export function hitPercent(key: string, t: WarType, melee: boolean, wx: LandWeather): number {
    const base = melee ? 100 : accuracyOf(key, t);
    if (FIREARM_TYPES.has(key)) return base * wx.gun;
    return melee || CASTER_TYPES.has(key) ? base : base * wx.acc;
}
