import { Army } from '../legion/Army';
import { IBattleUnit, UnitType } from './CombatSystem';
import { gameLog } from '../utils/GameLogger';
import {
    ensureFactionPortraitPath,
    getCityCulturePortraitPath,
    getFactionCultureRegion,
    resolveGeneralPortraitPath,
    resolvePortraitAssetPath,
} from '../config/portrait_defaults';
import { getCityAnchoredGeneral } from '../data/CityGeneralBridge';
import { getGeneralRecordByGeneralId } from '../data/FactionGenerals';
import { getCityAnchorFactionId } from '../data/ExpeditionLegions';
import { getCityRegion } from '../systems/RegionSystem';
import type { RegionType } from '../systems/RegionSystem';
import {
    readSiegeGarrisonGeneralId,
    readSiegeGarrisonPortrait,
} from './SiegeGarrisonTier';

export class BattleUnitFactory {
    /**
     * Create a universal Battle Unit Adapter that wraps various game entities for CombatSystem.
     * 
     * 支持四大核心单位类型:
     * - 'player': 玩家
     * - 'legion' / 'army': AI军团
     * - 'city': 城市
     * - 'bandit' / 'npc': 土匪/野外敌对单位
     */
    public static createAdapter(
        id: string,
        name: string,
        factionId: string,
        entity: Army | any, // 实体对象 (Army, City, Player, NPC)
        unitType: UnitType, // [CHANGED] 使用明确的单位类型替代 isCity 布尔值
        maxTroops: number,
        onVictory?: () => void,
        onDefeat?: () => void,
        playerParticipation?: { ratio: number },
        onTroopsChange?: (newTroops: number) => void
    ): IBattleUnit {

        // State closure

        // State closure
        let currentTroops = maxTroops;
        let _cachedTroops = maxTroops;

        // [NEW] Morale State
        let currentMorale = (entity.morale !== undefined) ? entity.morale : 100;
        let _cachedMorale = currentMorale;

        let state = { isDestroyed: false };

        // 判断单位类型特性
        const isCity = unitType === 'city';
        const isLegion = unitType === 'legion' || unitType === 'army';
        const isPlayer = unitType === 'player';
        const isBandit = unitType === 'bandit' || unitType === 'npc';
        // 可移动单位 (军团、玩家、土匪)
        const isMobile = !isCity;

        // 获取当前镜头跟随武将的立绘（用于无将防守/无将部队排除，避免与跟随武将撞脸）
        const resolveFollowedGeneralExclude = (): string | undefined => {
            try {
                const game = (window as any).game;
                const excludes: string[] = [];
                const followedId = game?.cameraFollowUI?.getFollowedArmyId?.();
                if (followedId && game?.legionManager?.getArmies) {
                    const followedArmy = game.legionManager.getArmies().find((a: any) => a?.id === followedId);
                    if (followedArmy) {
                        if (followedArmy.portraitPath?.trim()) excludes.push(followedArmy.portraitPath.trim());
                        const fGenId = followedArmy.getGeneralId?.() ?? followedArmy.generalId;
                        if (fGenId) {
                            const rec = getGeneralRecordByGeneralId(fGenId);
                            if (rec?.portrait?.trim()) excludes.push(rec.portrait.trim());
                        }
                    }
                }
                const questGenId = game?.playerQuestSystem?.getTargetGeneralId?.();
                if (questGenId) {
                    const rec = getGeneralRecordByGeneralId(questGenId);
                    if (rec?.portrait?.trim()) excludes.push(rec.portrait.trim());
                }
                return excludes.length > 0 ? excludes.join('|') : undefined;
            } catch {
                return undefined;
            }
        };

        // 立绘：军团固定 portraitPath；城防临时将优先，无将据点按当前势力文化夹随机
        let legionPortraitPath: string | undefined;
        let cityPortraitPath: string | undefined;
        if (isLegion) {
            const army = entity as Army;
            if (!army.portraitPath?.trim()) {
                const hasArmyGeneral = !!army.generalId;
                army.portraitPath = ensureFactionPortraitPath(
                    army.getFactionId?.() ?? army.factionId ?? factionId,
                    hasArmyGeneral ? undefined : { exclude: resolveFollowedGeneralExclude() },
                );
            }
            legionPortraitPath = army.portraitPath;
        } else if (isCity) {
            const siegePortrait = readSiegeGarrisonPortrait(entity);
            const ownerFactionId = entity.factionId ?? factionId;
            const cityRegion = getCityRegion({
                latitude: entity.latitude,
                longitude: entity.longitude,
                region: entity.region,
            }) as RegionType;
            const garrisonGeneralId = readSiegeGarrisonGeneralId(entity)
                ?? (typeof entity.generalId === 'string' && entity.generalId.trim() ? entity.generalId.trim() : undefined);
            const anchoredGeneral = getCityAnchoredGeneral(entity.id);
            const anchorFaction = getCityAnchorFactionId(entity.id);
            const anchoredPortrait = anchoredGeneral
                ? resolveGeneralPortraitPath(anchoredGeneral.portrait, {
                    factionId: anchorFaction ?? ownerFactionId,
                    region: cityRegion,
                })
                : undefined;
            // 🔴 无将据点守军（本场无驻防武将）：按当前势力文化夹随机，
            //    且排除跟随武将与本城外出名将立绘，避免防守无将却与跟随武将立绘一致。
            const cityHasGeneral = !!garrisonGeneralId;
            const followedExclude = resolveFollowedGeneralExclude();
            const namelessCityExclude = [followedExclude, anchoredPortrait].filter(Boolean).join('|') || undefined;
            const cityCulturePortrait = cityHasGeneral
                ? undefined
                : getCityCulturePortraitPath({
                    id: entity.id,
                    buildingStyle: (entity as { buildingStyle?: string }).buildingStyle,
                    region: entity.region,
                }, {
                    factionId: ownerFactionId, exclude: namelessCityExclude,
                });
            const rawPortrait = cityHasGeneral
                ? (siegePortrait ?? anchoredPortrait ?? ensureFactionPortraitPath(ownerFactionId, { region: cityRegion }))
                : (cityCulturePortrait ?? ensureFactionPortraitPath(ownerFactionId, { region: cityRegion, exclude: namelessCityExclude }));
            cityPortraitPath = resolvePortraitAssetPath(rawPortrait, {
                factionId: ownerFactionId,
                region: cityRegion,
                exclude: cityHasGeneral ? undefined : namelessCityExclude,
            });
        }

        return {
            id,
            name,
            get factionId() {
                if (isCity) return entity.factionId;
                if (isMobile && entity.getFactionId) return entity.getFactionId();
                if (isPlayer && entity.getFaction) return entity.getFaction();
                return factionId; // Fallback to initial value
            },
            unitType,
            legionType: entity.legionType,
            get generalId() {
                if (isCity) {
                    return readSiegeGarrisonGeneralId(entity) ?? entity.generalId;
                }
                return entity.generalId;
            },
            get playerHostRankName() {
                return (entity as any)?.playerHostRankName ?? null;
            },
            get portraitPath() {
                if (isCity) {
                    const siegeRaw = readSiegeGarrisonPortrait(entity);
                    const ownerFactionId = entity.factionId ?? factionId;
                    const cityRegion = getCityRegion({
                        latitude: entity.latitude,
                        longitude: entity.longitude,
                        region: entity.region,
                    }) as RegionType;
                    const raw = siegeRaw ?? cityPortraitPath;
                    return resolvePortraitAssetPath(raw, {
                        factionId: ownerFactionId,
                        region: cityRegion,
                    });
                }
                const fid =
                    (isMobile && entity.getFactionId?.()) ??
                    entity.factionId ??
                    factionId;
                return legionPortraitPath
                    ? resolvePortraitAssetPath(legionPortraitPath, {
                          factionId: fid,
                          region: getFactionCultureRegion(fid),
                      })
                    : ensureFactionPortraitPath(fid);
            },
            getEntity: () => entity,

            maxTroops,

            get troops() {
                return _cachedTroops;
            },

            setTroops(count: number) {
                _cachedTroops = count;
                currentTroops = count;

                // Sync back to Real Object
                if (isCity) {
                    entity.troops = count;
                } else if (isMobile && entity.setTroops) {
                    entity.setTroops(count);
                }

                if (onTroopsChange) {
                    onTroopsChange(count);
                }
            },

            get isDestroyed() {
                return state.isDestroyed || Boolean(entity.isDestroyed);
            },

            destroy: () => {
                state.isDestroyed = true;

                if (isLegion) {
                    // 军团持久化逻辑：有兵力则保留，无兵力则销毁
                    const army = entity as Army;
                    const troopsLeft = army.getTroops();
                    gameLog('army', `[BattleUnitFactory] destroy() for Legion ${army.name || army.id}, troops: ${troopsLeft}`);

                    if (army.type === 'legion' && troopsLeft > 0) {
                        gameLog('army', `[BattleUnitFactory] Legion ${army.name} persists with ${troopsLeft} troops.`);
                        army.setCombatState(false);
                    } else {
                        gameLog('army', `[BattleUnitFactory] Destroying ${army.name || army.id}`);
                        army.destroy();
                    }
                } else if (isBandit && entity.destroy) {
                    // 土匪直接销毁
                    entity.destroy();
                }
                // 城市和玩家不在此处销毁
            },

            getPosition: () => {
                if (isCity) {
                    return { lat: entity.latitude, lng: entity.longitude };
                } else if (entity.getPosition) {
                    const pos = entity.getPosition();
                    return { lat: pos.lat ?? pos.latitude, lng: pos.lng ?? pos.longitude };
                }
                return { lat: 0, lng: 0 };
            },

            onBattleStart: (opponent: IBattleUnit, battleType: 'siege' | 'field') => {
                if (isMobile && entity.setCombatState) {
                    const opponentPos = opponent.getPosition();
                    entity.setCombatState(true, battleType, opponentPos);
                    // 🔴 [2026-09-24] 战斗形态锁：对手也在海上才是海战（纯海军），否则整场纯陆军
                    entity.lockBattleSeaForm?.([opponent.getEntity?.() ?? opponent]);
                    // moveAlongPath([]) 是 no-op；须 stopMovement 才能真正停步
                    if (typeof entity.stopMovement === 'function') {
                        entity.stopMovement(true);
                    }
                }
            },

            onBattleEnd: (result, opponent, enemyKilled) => {
                // 转发给底层实体（如 Army.onBattleEnd 记录连胜数）
                if (typeof entity.onBattleEnd === 'function') {
                    entity.onBattleEnd(result, opponent, enemyKilled);
                }

                if (isMobile && entity.setCombatState) {
                    entity.setCombatState(false);
                }

                if (result === 'victory') {
                    if (onVictory) onVictory();
                } else if (result === 'defeat') {
                    if (onDefeat) onDefeat();
                }
            },

            playerParticipation,

            // [NEW] Morale Implementation
            get morale() {
                return _cachedMorale;
            },
            get maxMorale() {
                return 100; // Default max
            },
            setMorale(count: number) {
                _cachedMorale = count;
                currentMorale = count;
                // Sync back
                if (isMobile && entity.setMorale) {
                    entity.setMorale(count);
                }
            }
        };
    }
}
