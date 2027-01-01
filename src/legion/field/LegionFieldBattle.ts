/**
 * 沙盒野战：行军碰撞接战、开战圈援军编入、停步存档
 *
 * 开战瞬间：collectLegionsNearBattleCenter 立即编入圈内援军。
 * 战斗中：CombatSystem 每 0.2s 调用 BattleReinforcementPoll 扫描圈内同旗军团。
 *
 * 停步约定：每支参战军团 stopMovement(true) 一次；二次停步不覆写 savedPathQueue。
 */
import { Battle, CombatSystem, IBattleUnit } from '../../combat/CombatSystem';
import { BattleUnitFactory } from '../../combat/BattleUnitFactory';
import { getEuclideanDistance, minDistanceToPolyline } from '../../core/DistanceUtils';
import { GameConfig } from '../../config/GameConfig';
import { City, LatLng } from '../../types/core';
import { gameLog } from '../../utils/GameLogger';
import { Army } from '../Army';
import { speechAnnouncer, type CaptureJu } from '../../audio/SpeechAnnouncer';
import {
    markLegionAnnihilationFeed,
    resolveAnnihilationCityName,
} from '../LegionAnnihilationFeed';
import { markCityGeneralDefeatedInField, FIELD_YIELD_GAME_MODES } from '../FieldDefeatRecord';
import { isEligibleReinforcement } from '../combat/BattleReinforcementPoll';
import { isGeneralAnchoredAtCity } from '../../data/CityGeneralBridge';
import { getGameMode } from '../../data/generalOnStage';
import type { CityManager } from '../../world/CityManager';
import type { SpatialRegistry } from '../../world/SpatialRegistry';

const FIELD_BATTLE_CONTACT_RADIUS = 0.2;
const FIELD_BATTLE_SEARCH_RADIUS = 0.28;

export interface LegionFieldBattleDeps {
    getArmies(): Army[];
    getSpatialRegistry(): SpatialRegistry;
    getCityManager(): CityManager;
    getCombatSystem(): CombatSystem | null;
    removeArmy(army: Army): void;
    triggerSiege(army: Army, city: City): void;
    /** 将军团移出攻城第三方排队（入野战前调用，避免攻城事件队列卡死） */
    dequeueArmyFromThirdPartyWaiters?(armyId: string): boolean;
}

/** 野战开战瞬间：开战圈内同势力军团一并合并（判据与中途轮询同一个 isEligibleReinforcement） */
function collectLegionsNearBattleCenter(
    deps: LegionFieldBattleDeps,
    center: LatLng,
    factionId: string,
    excludeArmyIds: Set<string>,
    isAttacker: boolean,
): Army[] {
    return deps.getArmies()
        .filter((legion) => !excludeArmyIds.has(legion.id)
            && isEligibleReinforcement(legion, factionId, center, isAttacker))
        .sort((a, b) => (b.getTroops() || 0) - (a.getTroops() || 0));
}

function legionToFieldAdapter(
    deps: LegionFieldBattleDeps,
    legion: Army,
    side: 'attacker' | 'defender',
    battleCityName: string
): IBattleUnit {
    return BattleUnitFactory.createAdapter(
        legion.id,
        legion.name || '军团',
        legion.getFactionId(),
        legion,
        'legion',
        legion.getTroops(),
        () => {
            legion.setCombatState(false);
        },
        () => {
            markLegionAnnihilationFeed(legion, side, battleCityName, 'field');
            // 尸体由 Army.destroy + LegionManager 延迟 removeArmy（CORPSE_DISPLAY_MS）统一处理
            legion.destroy();
        }
    );
}

function isArmyInActiveSandboxFieldBattle(
    deps: LegionFieldBattleDeps,
    armyId: string
): boolean {
    const combatSystem = deps.getCombatSystem();
    if (!combatSystem) return false;
    for (const bf of combatSystem.getActiveBattleFields()) {
        if (bf.isOver || bf.type !== 'field') continue;
        if (bf.hasUnit(armyId)) return true;
    }
    return false;
}

function areArmiesInFieldContact(marchSegment: LatLng[], otherPos: LatLng): boolean {
    const r = FIELD_BATTLE_CONTACT_RADIUS;
    if (getEuclideanDistance(marchSegment[marchSegment.length - 1], otherPos) <= r) return true;
    if (marchSegment.length >= 2 && getEuclideanDistance(marchSegment[0], otherPos) <= r) return true;
    if (marchSegment.length >= 2 && minDistanceToPolyline(otherPos, marchSegment) <= r) return true;
    return false;
}

/** 野战结束但 Battle.resolve 未触发 onBattleEnd 时的兜底 */
export function releaseFieldBattleCombatState(battle: Battle): void {
    for (const unit of [battle.attacker, battle.defender]) {
        if (!(unit instanceof Army) || unit.isDestroyed) continue;
        if (!unit.getIsInCombat()) continue;
        unit.setCombatState(false);
    }
}

/** 本帧行军线段与敌军在接战半径内则开战（含空间索引 + 线段扫掠） */
export function tryEngageFieldBattle(
    deps: LegionFieldBattleDeps,
    army: Army,
    oldPos: LatLng,
    newPos: LatLng
): boolean {
    if (isArmyInActiveSandboxFieldBattle(deps, army.id)) return false;

    // 🔴 [2026-09-11 主人定] 剧本行军豁免：本方赶赴战场途中不主动开战
    //    （「让剧本军团直接赶赴战场，期间，不予其他任何人交战」）
    if (army.scriptMarchExempt) return false;

    const armyAny = army as any;
    // 经典战攻城军团（有明确经典战攻城目标城）不主动触发任何野战
    if (
        armyAny.isFirstBattleSiegeEnemy ||
        (armyAny.isFirstBattleHero && armyAny.firstBattleTargetCityId && !armyAny.forceFirstBattleField)
    ) {
        return false;
    }

    const marchSegment: LatLng[] =
        Math.abs(oldPos.lat - newPos.lat) > 1e-9 || Math.abs(oldPos.lng - newPos.lng) > 1e-9
            ? [oldPos, newPos]
            : [newPos];

    const nearbyArmies = deps.getSpatialRegistry().getArmiesInRadius(
        newPos.lat,
        newPos.lng,
        FIELD_BATTLE_SEARCH_RADIUS
    );

    const cityManager = deps.getCityManager();

    for (const otherArmy of nearbyArmies) {
        if (otherArmy === army || otherArmy.isDestroyed || otherArmy.getTroops() <= 0) continue;
        if (otherArmy.getFactionId() === army.getFactionId() || (globalThis as any).window?.game?.playerHero?.isAlliedPair?.(otherArmy.getFactionId(), army.getFactionId())) continue;

        // 🔴 [2026-09-11 主人定] 剧本行军豁免**必须判两边**：
        //    上面那道 gate 只挡住"剧本军主动开战"；敌军自己那一轮循环也会走到这里，
        //    不判这一句，敌军照样能把赶路的剧本军拖进野战。
        if (otherArmy.scriptMarchExempt) continue;

        const otherAny = otherArmy as any;
        // 经典战攻城军团不能被第三方拖入野战
        if (
            otherAny.isFirstBattleSiegeEnemy ||
            (otherAny.isFirstBattleHero && otherAny.firstBattleTargetCityId && !otherAny.forceFirstBattleField)
        ) {
            continue;
        }
        // 经典战野战配对锁定：玩家经典战军团与经典战专属敌军只能互相交战，绝不允许第三方军团截胡
        if (armyAny.isFirstBattleHero && armyAny.firstBattlePairEnemyId && otherArmy.id !== armyAny.firstBattlePairEnemyId) {
            continue;
        }
        if (otherAny.isFirstBattleHero && otherAny.firstBattlePairEnemyId && army.id !== otherAny.firstBattlePairEnemyId) {
            continue;
        }
        if (armyAny.isFirstBattleFieldEnemy && armyAny.firstBattlePairHeroId && otherArmy.id !== armyAny.firstBattlePairHeroId) {
            continue;
        }
        if (otherAny.isFirstBattleFieldEnemy && otherAny.firstBattlePairHeroId && army.id !== otherAny.firstBattlePairHeroId) {
            continue;
        }

        const opPos = otherArmy.getPosition();
        if (!areArmiesInFieldContact(marchSegment, opPos)) continue;

        if (otherArmy.getIsInCombat()) continue;
        if (isArmyInActiveSandboxFieldBattle(deps, otherArmy.id)) continue;

        let otherIsGarrison = false;
        const isForcedField =
            armyAny.forceFirstBattleField ||
            armyAny.isFirstBattleFieldEnemy ||
            otherAny.forceFirstBattleField ||
            otherAny.isFirstBattleFieldEnemy;
        const nearestCity = cityManager.getNearestCity(null, {
            latitude: opPos.lat,
            longitude: opPos.lng,
        });
        if (!isForcedField && nearestCity && nearestCity.factionId === otherArmy.getFactionId()) {
            if (
                getEuclideanDistance(opPos, {
                    lat: nearestCity.latitude,
                    lng: nearestCity.longitude,
                }) <= 0.2
            ) {
                otherIsGarrison = true;
            }
        }

        if (otherIsGarrison) {
            gameLog(
                'legionSiege',
                `🏯 ${army.name} 撞驻军 ${otherArmy.name} @${nearestCity!.name}，转攻城`
            );
            deps.triggerSiege(army, nearestCity!);
            return true;
        }

        startFieldBattleBetween(deps, army, otherArmy);
        return true;
    }

    return false;
}

/** 野战：相遇点为圆心，开战圈内同旗军团一并参战 */
function startFieldBattleBetween(
    deps: LegionFieldBattleDeps,
    army: Army,
    otherArmy: Army
): void {
    if (
        isArmyInActiveSandboxFieldBattle(deps, army.id) ||
        isArmyInActiveSandboxFieldBattle(deps, otherArmy.id)
    ) {
        return;
    }

    // 野战默认自然攻守；双方均无援军时，跟随军团固定为攻击方（左）。

    const posA = army.getPosition();
    const posB = otherArmy.getPosition();
    const center = { lat: (posA.lat + posB.lat) / 2, lng: (posA.lng + posB.lng) / 2 };

    const firstBattleHero = (army as { isFirstBattleHero?: boolean }).isFirstBattleHero
        ? army
        : (otherArmy as { isFirstBattleHero?: boolean }).isFirstBattleHero
            ? otherArmy
            : null;
    const firstBattleFoe = firstBattleHero ? (firstBattleHero === army ? otherArmy : army) : null;
    const firstBattleRole: 'attacker' | 'defender' =
        (firstBattleHero as { firstBattleRole?: 'attacker' | 'defender' } | null)?.firstBattleRole ?? 'attacker';

    let attackerPrimary = firstBattleHero && firstBattleFoe
        ? (firstBattleRole === 'defender' ? firstBattleFoe : firstBattleHero)
        : army;
    let defenderPrimary = firstBattleHero && firstBattleFoe
        ? (firstBattleRole === 'defender' ? firstBattleHero : firstBattleFoe)
        : otherArmy;

    let attFaction = attackerPrimary.getFactionId();
    let defFaction = defenderPrimary.getFactionId();
    if (!attFaction || !defFaction || attFaction === defFaction || (globalThis as any).window?.game?.playerHero?.isAlliedPair?.(attFaction, defFaction)) return;

    // 🔴 [2026-10-26 主人令「有武将的，为什么是叛军？不对呀」] 播报里的势力名取**显示势力**：
    //    经典战「同势力→无字叛军 panshu 占位」时不许播成「叛军」，要播武将自己的势力（判定仍用 getFactionId）。
    const displayFactionOf = (l: Army): string =>
        (l as unknown as { getDisplayFactionId?: () => string }).getDisplayFactionId?.() ?? l.getFactionId();

    const exclude = new Set<string>([army.id, otherArmy.id]);
    let attLegions = firstBattleHero
        ? [attackerPrimary]
        : [
            attackerPrimary,
            ...collectLegionsNearBattleCenter(deps, center, attFaction, exclude, true),
        ];
    attLegions.forEach((l) => exclude.add(l.id));
    let defLegions = firstBattleHero
        ? [defenderPrimary]
        : [
            defenderPrimary,
            ...collectLegionsNearBattleCenter(deps, center, defFaction, exclude, false),
        ];

    const followedFieldId = window.game?.cameraFollowUI?.getFollowedArmyId?.()
        ?? window.game?.playerHero?.getHostLegionId?.();
    const hasNoReinforcements = attLegions.length === 1 && defLegions.length === 1;
    if (!firstBattleHero && hasNoReinforcements && followedFieldId === defenderPrimary.id) {
        [attFaction, defFaction] = [defFaction, attFaction];
        [attLegions, defLegions] = [defLegions, attLegions];
        [attackerPrimary, defenderPrimary] = [defenderPrimary, attackerPrimary];
    }

    const combatSystem = deps.getCombatSystem();
    if (!combatSystem) {
        army.setCombatState(true, 'field', center);
        otherArmy.setCombatState(true, 'field', center);
        return;
    }

    const allLegions = [...attLegions, ...defLegions];
    const battleCityName = resolveAnnihilationCityName(deps.getCityManager(), center);

    const attUnits = attLegions.map((l) =>
        legionToFieldAdapter(deps, l, 'attacker', battleCityName)
    );
    const defUnits = defLegions.map((l) =>
        legionToFieldAdapter(deps, l, 'defender', battleCityName)
    );

    for (const legion of allLegions) {
        deps.dequeueArmyFromThirdPartyWaiters?.(legion.id);
        legion.stopMovement(true);
        legion.setCombatState(true, 'field', center);
    }

    const extra = attLegions.length + defLegions.length - 2;
    if (extra > 0) {
        gameLog(
            'legionMarch',
            `⚔️ 野战 @相遇点：${attFaction} ${attLegions.length}支 vs ${defFaction} ${defLegions.length}支（开战圈≈30km）`
        );
    } else {
        gameLog('legionMarch', `⚔️ ${attackerPrimary.name} 野战遭遇 ${defenderPrimary.name}`);
    }

    const attName = deps.getCityManager().getFactionName(attFaction);
    const defName = deps.getCityManager().getFactionName(defFaction);
    // 经典战不预设胜负；打输以后怎么走见 PlayerQuestSystem.failFirstBattle
    //    原来这里把经典战写死成「我方必胜」（`firstBattlePreset`）——战术里打输了也被判成打赢，
    //    军团照旧发奖励、继续打下一座城。现在经典战**不预设胜负**：打输就是打输，按战败收场
    //    （见 PlayerQuestSystem.failFirstBattle）。剧本 21 场写死胜负的历史战役走 isScriptArmy 那条链路，不受影响。
    const firstBattlePreset: 'attacker_win' | 'defender_win' | undefined = undefined;
    const firstBattleTitle = (firstBattleHero as { firstBattleTitle?: string } | null)?.firstBattleTitle;

    const fieldBattleField = combatSystem.startRegionalBattle(
        attFaction,
        attUnits,
        defFaction,
        defUnits,
        firstBattlePreset,
        undefined,
        undefined,
        undefined,
        firstBattleTitle || `${attName} 大战 ${defName}`
    );

    // [语音播报] 野战开战（仅跟随军团那场）。势=攻守初始兵力比（与攻城/攻占同源）。
    // 🔴 [2026-11-09 主人令「应该从接取任务的时候开始播报，就不要再播报其他的了」]
    //    名将经典战（firstBattleHero）在接取任务时已念过这一战的历史背景，这一场不再播开战三势句，
    //    免得同一仗两个声音、把背景解说掐断。普通野战照旧播。
    //    晋级赛从头到尾由 TournamentCommentary 解说，开战句、收场句都让位。
    const tournamentDuel = [...attLegions, ...defLegions]
        .some((l) => !!(l as { __quickBattleTournament?: unknown }).__quickBattleTournament);
    if (followedFieldId && !firstBattleHero && !tournamentDuel) {
        const onAtt = attLegions.some((l) => l.id === followedFieldId);
        const onDef = defLegions.some((l) => l.id === followedFieldId);
        if (onAtt || onDef) {
            const fLegions = onAtt ? attLegions : defLegions;
            const fUnits = onAtt ? attUnits : defUnits;
            const idx = fLegions.findIndex((l) => l.id === followedFieldId);
            const enemyPrimary = onAtt ? defenderPrimary : attackerPrimary;
            const flR = fieldBattleField.getInitialAttDefRatio();
            const followerR = onAtt ? flR : (1 / Math.max(flR, 0.001));
            const fieldJu: CaptureJu = followerR > 1.5 ? 'advantage' : followerR < 0.67 ? 'disadvantage' : 'balance';
            speechAnnouncer.announceFieldBattle({
                followerFactionId: onAtt ? displayFactionOf(attackerPrimary) : displayFactionOf(defenderPrimary),
                ju: fieldJu,
                followerGeneralId: fLegions[idx]?.generalId ?? null,
                followerSkillId: fUnits[idx]?.battleOverriddenSkillId ?? null,
                enemyFactionId: onAtt ? displayFactionOf(defenderPrimary) : displayFactionOf(attackerPrimary),
                enemyGeneralId: enemyPrimary?.generalId ?? null,
            });
        }
    }
    // [语音播报] 野战结束：结算时再查跟随对象（中途换跟随也接得上；覆没→跟拍延迟切换，结算同帧仍可读到）。
    // 接管本场首发军团的覆没语音（legionToFieldAdapter 标 'field' 已抑制通用覆没）；
    // 跟随军团覆没时即使本方获胜也按败句播（win 须本方胜且跟随存活）。
    fieldBattleField.onBattleComplete = (winnerFactionId: string) => {
        // 🔴 [2026-10-24 主人令「上一次战斗，野战中刚刚打败了这个据点的武将」]
        //    野战刚打掉据点武将 → 记在该据点上，供攻方随后抵达该据点时判「不战而下」。
        //    只记败方参战军团里**带着该据点锚定武将**的那些：那才是「被打掉武将的据点」。
        //    🔴 [2026-10-24 下午 主人「你觉得历史模式也该是这样」] 乱斗 ＋ 历史模式都记（剧本不记）。
        const fieldDefeatMode = getGameMode();
        if (winnerFactionId && !!fieldDefeatMode && FIELD_YIELD_GAME_MODES.has(fieldDefeatMode)) {
            for (const defeated of deps.getArmies()) {
                if (defeated.getFactionId() === winnerFactionId) continue;
                if (!fieldBattleField.hasParticipant(defeated.id)) continue;
                const generalId = defeated.generalId;
                if (!generalId) continue;
                const cityId = defeated.homeCityId ?? defeated.getSourceCityId();
                // 按武将的驻地判（乱斗看现驻地，其余看他自己挂的据点）；败将正在歇着也照样算这座城的
                if (!cityId || !isGeneralAnchoredAtCity(cityId, generalId)) continue;
                markCityGeneralDefeatedInField(cityId, winnerFactionId);
            }
        }
        const endFollowedId = window.game?.cameraFollowUI?.getFollowedArmyId?.()
            ?? window.game?.playerHero?.getHostLegionId?.()
            ?? followedFieldId;
        if (!endFollowedId || tournamentDuel) return;
        const endOnAtt = attLegions.some((l) => l.id === endFollowedId);
        const endOnDef = defLegions.some((l) => l.id === endFollowedId);
        if (!endOnAtt && !endOnDef) return; // 中途编入的援军走通用覆没语音（其标记为默认 'siege'）
        const endLegions = endOnAtt ? attLegions : defLegions;
        const endUnits = endOnAtt ? attUnits : defUnits;
        const endIdx = endLegions.findIndex((l) => l.id === endFollowedId);
        const follower = endLegions[endIdx];
        const endEnemyPrimary = endOnAtt ? defenderPrimary : attackerPrimary;
        if (fieldBattleField.isDraw) {
            speechAnnouncer.announceFieldBattleDraw(displayFactionOf(follower), displayFactionOf(endEnemyPrimary), follower.generalId, endEnemyPrimary?.generalId ?? null);
            return;
        }
        const endFollowerFaction = endOnAtt ? attFaction : defFaction;
        const endFlR = fieldBattleField.getInitialAttDefRatio();
        const endFollowerR = endOnAtt ? endFlR : (1 / Math.max(endFlR, 0.001));
        const endJu: CaptureJu = endFollowerR > 1.5 ? 'advantage' : endFollowerR < 0.67 ? 'disadvantage' : 'balance';
        speechAnnouncer.announceFieldBattleEnd({
            win: winnerFactionId === endFollowerFaction && !!follower && !follower.isDestroyed,
            followerFactionId: displayFactionOf(follower),
            ju: endJu,
            followerSkillId: endUnits[endIdx]?.battleOverriddenSkillId ?? null,
            followerGeneralId: follower?.generalId ?? null,
            enemyFactionId: endOnAtt ? displayFactionOf(defenderPrimary) : displayFactionOf(attackerPrimary),
            enemyGeneralId: endEnemyPrimary?.generalId ?? null,
        });
    };
}
