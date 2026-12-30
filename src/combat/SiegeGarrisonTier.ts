import {
    getCityAnchorFactionId,
    getCityEliteLegionName,
    getGeneralEliteLegionName,
    isCityGeneralEliteAnchor,
} from '../data/ExpeditionLegions';
import { getCityGuards } from '../data/CityGeneralBridge';
import { getGeneralRecordByGeneralId, isMeleeStationing } from '../data/FactionGenerals';
import { isGeneralOnStage } from '../data/generalOnStage';
import { resolveGeneralPortraitPath } from '../config/portrait_defaults';
import { getCityRegion } from '../systems/RegionSystem';
import {
    getActiveLegionGeneralIds,
    markSpawnTierConsumed,
    type CitySpawnTierState,
} from '../legion/LegionSpawnTier';
import { isGeneralOnCooldown, isEliteOnCooldown } from '../legion/DefeatCooldown';
import type { Army } from '../legion/Army';
import { pickLead } from '../legion/CorpsLineup';

/** 攻城战城防临时加成（仅本场，不写盘） */
export interface SiegeGarrisonBoostFields {
    _siegeGarrisonGeneralId?: string;
    _siegeGarrisonPortrait?: string;
    _siegeGarrisonElite?: boolean;
    _siegeGarrisonEliteName?: string;
}

export type SiegeGarrisonCity = SiegeGarrisonBoostFields &
    CitySpawnTierState & {
        id: string;
        factionId: string;
        latitude?: number;
        longitude?: number;
        region?: string;
    };

export function clearSiegeGarrisonBoost(city: SiegeGarrisonBoostFields): void {
    delete city._siegeGarrisonGeneralId;
    delete city._siegeGarrisonPortrait;
    delete city._siegeGarrisonElite;
    delete city._siegeGarrisonEliteName;
}

/** 守城军团已承担将/精锐时，从城防临时加成中剥掉战力项（援军编入后防重复叠加）；
 *  保留名称供面板展示（精锐番号不变）。 */
export function reconcileSiegeGarrisonBoostWithLegion(
    city: SiegeGarrisonBoostFields,
    legion: Army,
): void {
    if (legion.generalId && !(city as { _firstBattleDefenderGeneralId?: string })._firstBattleDefenderGeneralId) {
        delete city._siegeGarrisonGeneralId;
        delete city._siegeGarrisonPortrait;
    }
    if (legion.isElite) {
        delete city._siegeGarrisonElite;
        // _siegeGarrisonEliteName 保留，面板继续显示城池精锐番号
    }
}

/** 守方所有已参战军团：逐支 reconcile，城防临时将/精锐不与军团叠 */
export function reconcileSiegeGarrisonBoostWithLegions(
    city: SiegeGarrisonBoostFields | null | undefined,
    legions: Army[],
): void {
    if (!city) return;
    for (const legion of legions) {
        reconcileSiegeGarrisonBoostWithLegion(city, legion);
    }
}

/** 为被攻城池判定是否需补发将领/精锐。
 *  ⚠️ 铁律「谁占城谁得将/精锐」：将/精锐锚定 cityId，与旗号无关。占领方守城被攻时，
 *  本城的武将+精锐照样为占领方守城（例：大清占宁远→袁崇焕+关宁铁骑守城）。
 *  **禁止**在此加 `if (city.factionId !== anchorFaction) return` 同旗判定——曾有此闸，
 *  2026-07-21 已删除，勿加回。详见 docs/GAME_DIRECTION.md「谁占城谁得将／精锐」节。 */
export function assignSiegeGarrisonTier(
    city: SiegeGarrisonCity,
    defendingLegions: Army[],
    attackingLegions: Army[]
): void {
    // 清理旧缓存（防连战残留）
    clearSiegeGarrisonBoost(city);

    // 武将首次会面·历史经典战攻城：若指定了经典战敌将，则强制由该经典战敌将守城（不受锚点城或冷却限制）
    const fbDefenderId = (city as { _firstBattleDefenderGeneralId?: string })._firstBattleDefenderGeneralId;
    if (fbDefenderId) {
        // 🔴 保留 _firstBattleDefenderGeneralId 直至经典战结算（由 PlayerQuestSystem.cleanupFirstBattleState 清理），防中途重判/援军 reconcile 丢失经典战守将
        const fbDefender = getGeneralRecordByGeneralId(fbDefenderId);
        if (fbDefender) {
            city._siegeGarrisonGeneralId = fbDefender.generalId;
            city._siegeGarrisonPortrait = fbDefender.portrait;
        }
        const eliteName = getGeneralEliteLegionName(fbDefenderId) ?? getCityEliteLegionName(city.id, fbDefenderId);
        if (eliteName) {
            city._siegeGarrisonElite = true;
            city._siegeGarrisonEliteName = eliteName;
        }
        return;
    }

    // 守城经典战（玩家随武将守城）：主将与精锐已由守城经典战军团承担，城防不再叠挂同城第二名武将
    const fbHeroLegion = defendingLegions.find((l) => (l as { isFirstBattleHero?: boolean }).isFirstBattleHero);
    if (fbHeroLegion) {
        const eliteName = getCityEliteLegionName(city.id, fbHeroLegion.generalId ?? undefined);
        if (eliteName) {
            city._siegeGarrisonEliteName = eliteName;
        }
        return;
    }

    // 只有锚点城（文化中心）有资格；乱斗看城里有没有能守城的武将（首都是自家武将，别处是降将）
    const melee = isMeleeStationing();
    if (!melee && !isCityGeneralEliteAnchor(city.id)) return;

    // 谁占城谁得将：将/精锐锚定 cityId，占领换旗后仍随城发给当前守方（与出兵路径一致）
    const anchorFaction = getCityAnchorFactionId(city.id);

    // 🔴 [2026-10-19 主人定：「一个据点，一个势力，可以多个武将，一个武将一支精锐」]
    //    若该城有多位武将，优先选尚未在攻守军团中参战的在场武将守城，并使用该武将专属精锐番号
    const busyGenIds = new Set<string>();
    for (const l of defendingLegions) if (l.generalId) busyGenIds.add(l.generalId);
    for (const l of attackingLegions) if (l.generalId) busyGenIds.add(l.generalId);
    // 乱斗：已随别的军团出征的武将（含副将）不在城里，不能同时守城
    if (melee) for (const id of getActiveLegionGeneralIds()) busyGenIds.add(id);
    const allCityGenerals = getCityGuards(city.id).filter((g) => isGeneralOnStage(g.generalId)
        && !(melee && attackingLegions.some((l) => l.getFactionId() === g.factionId)));   // 降将不替别人打自己的势力
    // 🔴 [2026-11-11 主人问「怎么精锐还是梁地游兵？」] 兜底也只取**在场**武将：原兜底 getCityAnchoredGeneral 不看登场，
    //    定陶彭越未登场仍把「梁地游兵」挂给城防。精锐全跟武将走（AGENTS §二.2），无在场将 → 不发精锐（界面显示「XX驻军」）。
    //    同一档里随机。乱斗的名单本来就是打乱过的（meleeRandomOwners.remixMeleeGuards），取第一位，和立绘栏、解说说的是同一人
    const freeGenerals = allCityGenerals.filter((g) => !busyGenIds.has(g.generalId));
    const availableCityGeneral = melee ? freeGenerals[0] ?? null : pickLead(freeGenerals) ?? allCityGenerals[0] ?? null;
    const anchoredGeneral = availableCityGeneral;
    const eliteName = anchoredGeneral ? getGeneralEliteLegionName(anchoredGeneral.generalId) : null;

    // ② 城内已有自家军团带了（守城军团或在场援军），城防就不发了
    const hasLegionElite = defendingLegions.some((l) => l.isElite && l.name === eliteName);
    const hasLegionGeneral = defendingLegions.some(
        (l) => l.generalId === anchoredGeneral?.generalId
    );

    // ③ 同场唯一：攻方已有此将领，说明武将随军离城正在攻打老家，老家城防不得影分身
    const attackerHasThisGeneral =
        !!anchoredGeneral &&
        attackingLegions.some((l) => l.generalId === anchoredGeneral.generalId);

    // 🔴 [2026-11-09 主人令「同名也照样进战术模式」「当然会有重名，很正常」]
    //    精锐按档可挂多名武将（T1 1–2、T2 1–4、T3/T4 1–8），攻守两边各有一位挂同一番号的武将是正常的，
    //    各带各的精锐。原来「攻方已有同名精锐 → 守城不发」会让守方缺精锐、进不了战术模式（萨拉曼卡：海梅 vs 拉米罗二世，同为阿拉贡骑士）。
    //    同一武将不会两边都在（见上面 attackerHasThisGeneral），所以不再拿番号同名来拦。
    // 乱斗一城可驻多员武将，丢了城的由 restMeleeGenerals 单独歇着，不套「一城一季一将」的占用与冷却
    const needElite = !hasLegionElite && !!eliteName && (melee || (!city.spawnEliteUsed && !isEliteOnCooldown(city.id)));
    const needGeneral =
        !hasLegionGeneral &&
        (melee || (!city.spawnGeneralUsed && !isGeneralOnCooldown(city.id))) &&
        !!anchoredGeneral &&
        !attackerHasThisGeneral;

    if (!needElite && !needGeneral) return;

    // 防守战：未被军团占用的将/精锐必出（无随机）
    const applied = { general: false, elite: false };

    if (needElite) {
        city._siegeGarrisonElite = true;
        city._siegeGarrisonEliteName = eliteName;
        applied.elite = true;
    }

    if (needGeneral && anchoredGeneral) {
        city._siegeGarrisonGeneralId = anchoredGeneral.generalId;
        city._siegeGarrisonPortrait = resolveGeneralPortraitPath(anchoredGeneral.portrait, {
            factionId: (melee ? anchoredGeneral.factionId : anchorFaction) ?? undefined,
            region: getCityRegion({
                latitude: city.latitude ?? 0,
                longitude: city.longitude ?? 0,
                region: city.region,
            }),
        });
        applied.general = true;
    }

    if (applied.general || applied.elite) {
        markSpawnTierConsumed(city, applied);
    }
}

export function readSiegeGarrisonGeneralId(entity: unknown): string | undefined {
    const e = entity as (SiegeGarrisonBoostFields & { _firstBattleDefenderGeneralId?: string }) | undefined;
    return e?._siegeGarrisonGeneralId ?? e?._firstBattleDefenderGeneralId;
}

export function readSiegeGarrisonPortrait(entity: unknown): string | undefined {
    const raw = (entity as SiegeGarrisonBoostFields | undefined)?._siegeGarrisonPortrait;
    return raw?.trim() ? raw : undefined;
}

export function readSiegeGarrisonElite(entity: unknown): boolean {
    return !!(entity as SiegeGarrisonBoostFields | undefined)?._siegeGarrisonElite;
}

export function readSiegeGarrisonEliteName(entity: unknown): string | undefined {
    return (entity as SiegeGarrisonBoostFields | undefined)?._siegeGarrisonEliteName;
}
