import { gameLog } from '../../utils/GameLogger';
import type { GameApp } from '../GameApp';
import type { TournamentBattle } from '../../quickbattle/Tournament';
import type { LegionManager } from '../../legion/LegionManager';
import type { CityType } from '../../types/core';
import { getGlobalUnitRenderer } from '../../map/UnitRenderer';
import { GameConfig } from '../../config/GameConfig';
import { getFactionCultureRegion } from '../../config/portrait_defaults';
// 🔴 [2026-09-18 补] unitRegion() 里用到了这两个（城按所在地判文化区），原先漏了 import
//    —— 缺它俩会让 tsc 报 TS2304，运行到那行直接抛错。
import { buildingStyleToRegionType, getCityRegion, getRegion } from '../../systems/RegionSystem';
import { getFactionCultureAt } from '../../data/FactionCulture';
import { getGeneralCulture } from '../../data/GeneralCulture';
import { readSiegeGarrisonElite, readSiegeGarrisonEliteName } from '../../combat/SiegeGarrisonTier';
import { getLegionEliteLegionName, getCityEliteLegionName, getGeneralEliteLegionName, getFactionEliteConfig } from '../../data/ExpeditionLegions';
import {
    setGeneralSkillLegionManager,
    setOnTacticalSkillTriggered,
} from '../../combat/GeneralSkillCombat';
import { HISTORICAL_EVENT_SCRIPT } from '../../data/HistoricalEventScript';
import { getFirstBattleBackground } from '../../data/GeneralFirstBattleBackgrounds';
import { getClassicBattleById } from '../../data/GeneralFirstBattles';
import { getChronicleEventByBattleId } from '../../data/chronicle/ChronicleDirector';
import { isBlankRebelFaction } from '../../data/RebelFaction';
import { getCultureNavalShip } from '../../types/NavalShipTiers';
import { getLegionNavalFleetRoster } from '../../data/LegionNavalFleets.generated';
import { countNavalBattlesNamed, findNavalBattleParam, type NavalBattleParam } from '../../data/NavalBattleParams.generated';
import { getCultureLegionName, getLegionNameOfGeneral } from '../../types/CultureFormations';
import { battleKey } from '../../naval/fleet/layout';
import { FACTION_COMPOSITIONS } from '../../data/FactionCompositions';
import { getGeneralRecordByGeneralId } from '../../data/FactionGenerals';
import { isBattlefieldCharacter } from '../../data/BattlefieldCharacters';
import { battlefieldFrontOrigin, nearestBattlefieldId } from '../../data/Battlefields';
import { markBattlefieldFought } from '../../events/battlefieldState';
import { isGeneralOnStage } from '../../data/generalOnStage';
import { isMeleeWorld } from '../../events/meleeRandomOwners';
import { meleeSideLineups, noteMeleeFallen, type RelayUnits } from '../../legion/MeleeCorps';
import type { Scene13WarInit } from '../../ui/scene13/Scene13Types';

/** [2026-08-09 镜头定稿] 取攻击方将领编队实时位置作镜头落点（渲染中心 + 推进偏移），查不到退回逻辑坐标。
 * 🔴 [2026-08-10 主人铁律] 镜头永远跟随军团（跟拍军团将领编队）——禁止改成跟战场中点/中心点。 */
function battleSceneTarget(unit: { id: string; getPosition(): { lat: number; lng: number } }):
    { center: { lat: number; lng: number }; id: string } {
    const renderer = getGlobalUnitRenderer();
    const rendered = renderer?.getGeneralSquadCenter(unit.id)
        ?? renderer?.getRenderedCenter(unit.id);
    return { center: rendered ?? unit.getPosition(), id: unit.id };
}

/**
 * 取单位文化区：**城池永远按所在地判，军团按募兵城判**。
 *
 * 🔴 城池分支必须排在最前，不许先读实体字段、更不许绕势力（2026-08-19 修）：
 *    守城的文化属于**那座城所在的地方**，不属于此刻插在城头的旗号 —— 与本项目
 *    「锚定将随城、旗号易主不改变」是同一条原则，史实上也只有这一种讲得通：
 *    守洛阳用的是洛阳的城防工艺，不会因为守军换了旗就变成草原工艺。
 *
 *    改之前是「城池无 cultureRegion → 落到 getFactionCultureRegion(旗号)」，两个实锤错误：
 *      ① **城池易主后必错**：cities_v2 里 829 势力各恰好一座城，getFactionCultureRegion
 *         查的是该势力**老家那座城**的 region。中原势力打下草原城之后守这座草原城，
 *         科技按中原算。攻城占九成战斗，这个错在整局里持续发生。
 *      ② **叛军城 100% 判成草原**：叛军（panshu）在 cities_v2 中无城 → 返回 undefined →
 *         直接吃下游的 `?? 'STEPPE'` 兜底。叛军守江南城也按草原科技算。
 *
 *    走 getCityRegion 而不是直接读 entity.region：它带坐标兜底（region 缺失/未知值时
 *    按经纬度判），且与城池立绘（BattleUnitFactory）同源。
 *    注：曾有注释称 cities_v2 有 58 处 SOUTH/NOMADIC 等 legacy 旧值，2026-08-19 实测
 *    946 处 region 全部是 18 个合法值、legacy 已清零；getCityRegion 的翻译层现在是防未来用的。
 */
function unitRegion(unit: {
    factionId: string | null;
    generalId?: string | null;
    unitType?: string;
    getEntity?(): any;
}): string | null {
    const entity = unit.getEntity?.();
    // 城池判据用「实体带经纬度」：City 有 latitude/longitude，Army 没有（它只有 getPosition()）。
    if (entity && typeof entity.latitude === 'number' && typeof entity.longitude === 'number') {
        return getCityRegion({ latitude: entity.latitude, longitude: entity.longitude, region: entity.region });
    }
    const style = (unit.generalId ? getGeneralCulture(unit.generalId) : undefined)
        ?? (unit.factionId ? getFactionCultureAt(unit.factionId, undefined) : undefined);
    const byCulture = buildingStyleToRegionType(style);
    if (byCulture) return byCulture;
    const region = entity?.cultureRegion ?? entity?.getRegion?.() ?? null;
    if (region) return region;
    if (unit.factionId) {
        const r = getFactionCultureRegion(unit.factionId);
        if (r) return r;
    }
    return null;
}

/**
 * 进 13 的「精锐」判据（两条路径共用）。
 * 🔴 必须带城池分支：攻城战守方是 city 单位，它的精锐挂在 `_siegeGarrisonElite` 上，
 *    不是 `entity.isElite` —— 只读后者的话**攻城战永远进不了 13**，而攻城占战斗的九成。
 *    判据与引擎战利恢复表同源（CombatSystem 的 readSiegeGarrisonElite）。
 */
function unitHasElite(u: { unitType?: string; getEntity?(): any }): boolean {
    const e = u.getEntity?.();
    return !!e?.isElite || (u.unitType === 'city' && readSiegeGarrisonElite(e));
}

function unitIsNaval(u: { getEntity?(): any }): boolean {
    return u.getEntity?.()?.isOnSea === true;
}

function unitIsFortress(u: { unitType?: string }): boolean {
    return u.unitType === 'city';
}

type Scene13GateUnit = { troops?: number; generalId?: string | null; unitType?: string; factionId?: string | null; getEntity?(): any };

/**
 * 🔴 [2026-10-31 主人令「对手是叛军为什么还进入战术模式了？战术模式双方必须是武将」]
 *    这一方是不是「真武将」：有实名武将（军团 generalId／经典战守将／城池守将），且不是叛军（panshu，无主状态、没有武将）。
 *    只用于普通战（区域战 / 遭遇战）进战术模式的门槛；🔴 [2026-11-13 主人令] 剧本战、经典战不再要求双方实名武将。
 */
function sideHasRealGeneral(u: Scene13GateUnit): boolean {
    if (isBlankRebelFaction(u.factionId) && !isStoryOrFirstBattleUnit(u)) return false;
    const e = u.getEntity?.();
    return !!(u.generalId || e?._firstBattleDefenderGeneralId || e?._siegeGarrisonGeneralId);
}

/** 双方都有真武将（区域战：每方至少一支） */
function bothSidesHaveRealGenerals(attackers: Scene13GateUnit[], defenders: Scene13GateUnit[]): boolean {
    return attackers.some(sideHasRealGeneral) && defenders.some(sideHasRealGeneral);
}

/** 区域战进 13 的普通门槛（开战与援军赶到共用）：双方合计兵力都 ≥ SCENE13_MIN_TROOPS（攻城战守方 ≥ 10000 兵）、不都是海军、双方都有真武将 */
function regionalMeetsScene13Gate(attackers: Scene13GateUnit[], defenders: Scene13GateUnit[]): boolean {
    const minTroops = GameConfig.COMBAT.SCENE13_MIN_TROOPS;
    const attTroops = attackers.reduce((s, u) => s + (u.troops ?? 0), 0);
    const defTroops = defenders.reduce((s, u) => s + (u.troops ?? 0), 0);
    const isSiege = defenders.some(unitIsFortress) || attackers.some(unitIsFortress);
    // 🔴 [2026-11-10 主人令「兵力上一万，+有武将，必须进入战术模式」]
    //    攻城战守方兵力必须 ≥ 10000（未满 1 万的残城/空虚城不进战术模式），攻方 ≥ minTroops；且双方有真武将即必进（不因精锐冷却或转丸破军拦截）
    if (attTroops < minTroops || defTroops < (isSiege ? 10000 : minTroops)) return false;
    // 🔴 [2026-11-16 主人定] 舰队对舰队不再拦在门外：开战入口按 isNavalFleetBattle 分流进海战场面
    return bothSidesHaveRealGenerals(attackers, defenders);
}

/**
 * [2026-09-19] 解析参战单位史实精锐番号（城池守军 > 军团精锐 > 本势力武将精锐兜底）
 * 🔴 [2026-11-07 主人令「远征军团名…没用的删除」] 原来最后一层是「势力远征番号表」，已整表删除；
 *    这里改取该势力**武将自己的精锐**（getFactionEliteConfig），势力无将就没有精锐。
 */
function resolveUnitEliteName(unit: {
    factionId: string | null;
    generalId?: string | null;
    unitType?: string;
    getEntity?(): any;
} | null | undefined): string | null {
    if (!unit) return null;
    if (unit.generalId) {
        const byUnitGen = getGeneralEliteLegionName(unit.generalId);
        if (byUnitGen) return byUnitGen;
    }
    const entity = unit.getEntity?.();
    if (unit.unitType === 'city') {
        // 🔴 [2026-11-11 主人问「怎么精锐还是梁地游兵？」] 城防精锐只认本场发下的在场武将精锐（assignSiegeGarrisonTier）；
        //    不再兜底「据点精锐表 / 势力精锐」——那会把未登场武将（定陶彭越）的番号挂给无将守军。精锐全跟武将走。
        return readSiegeGarrisonEliteName(entity) ?? null;
    }
    const fromLegion = entity ? getLegionEliteLegionName(entity) : null;
    if (fromLegion) return fromLegion;
    if (unit.factionId) {
        const fromFaction = getFactionEliteConfig(unit.factionId)?.name;
        if (fromFaction) return fromFaction;
    }
    return null;
}

/**
 * 🔴 [2026-10-02 主人定] 从历史事件表精准反查战役战斗过程播报（只描述战斗过程、不说结果）
 */
function resolveHistoricalBattleBriefing(title?: string | null, explicit?: string | null): string | null {
    if (explicit) return explicit;
    if (!title) return null;
    const cleanTitle = title.replace(/^公元前\d+年\s*/, '').replace(/^前\d+年-/, '').replace(/^亚历山大东征/, '').trim();
    for (const ev of HISTORICAL_EVENT_SCRIPT) {
        if (ev.battleBriefing) {
            const evTitle = (ev.title ?? '').trim();
            const subTitle = (ev.fieldBattleData?.title ?? ev.siegeData?.title ?? '').trim();
            if (cleanTitle === evTitle || cleanTitle === subTitle || title.includes(subTitle) || (subTitle && cleanTitle.includes(subTitle))) {
                return ev.battleBriefing;
            }
        }
    }
    return null;
}

/**
 * 解析本场战术模式的历史事件胜方阵营（'attacker' | 'defender' | 'draw' | null）：
 * - 编年史战事：读取事件标注的 `winner`（按随行主将实际所在攻守侧对齐）；
 * - 历史剧本战（HISTORICAL_EVENT_SCRIPT）：读取 `getScriptedWinner()`；
 * - 乱斗及未标注历史胜负的普通战事返回 null（双方武将照常集气放技）。
 */
function resolveScene13HistoricalWinner(
    attUnits: { generalId?: string | null; getEntity?(): any }[],
    defUnits: { generalId?: string | null; getEntity?(): any }[],
    scriptedWinner?: 'attacker' | 'defender' | null,
): 'attacker' | 'defender' | 'draw' | null {
    const isClassicHero = (u: { getEntity?(): any }) => {
        const ent = u?.getEntity?.();
        return !!(ent && !ent.__quickBattleRandom && (ent.isFirstBattleHero === true || !!ent.classicBattleGeneralId));
    };
    const attHero = attUnits.find(isClassicHero);
    const defHero = defUnits.find(isClassicHero);
    const hero = attHero ?? defHero;
    const heroEnt = hero?.getEntity?.();
    const battleId = (heroEnt?.classicBattleId as string | undefined)
        ?? (heroEnt?.classicBattleGeneralId as string | undefined)
        ?? hero?.generalId
        ?? null;
    const chronEv = getChronicleEventByBattleId(battleId);
    if (chronEv?.winner) {
        if (chronEv.winner === 'draw' || chronEv.tacticalDraw) return 'draw';
        const heroSide: 'attacker' | 'defender' | null = attHero ? 'attacker' : defHero ? 'defender' : null;
        if (heroSide && chronEv.battle) {
            const leadRole: 'attacker' | 'defender' = chronEv.battle.role ?? 'attacker';
            const heroWon = chronEv.winner === leadRole;
            return heroWon ? heroSide : (heroSide === 'attacker' ? 'defender' : 'attacker');
        }
        return chronEv.winner;
    }
    return scriptedWinner ?? null;
}

/**
 * [2026-08-11 13 v2] 启动出兵口互攻演出（Scene13WarLayer）。
 * 攻守双方文化区 + 兵力 + 势力 id 传给演出层（势力 id 用于势力本色染色）；
 * 演出判负 → onDecision 回调写回引擎。
 */
/** 舰队对舰队（双方全在海上、没有城池）＝ 海战场面；有城池的仍按水军攻城进战术模式 */
function isNavalFleetBattle(attackers: { getEntity?(): any; unitType?: string }[], defenders: { getEntity?(): any; unitType?: string }[]): boolean {
    const all = [...attackers, ...defenders];
    return attackers.length > 0 && defenders.length > 0
        && all.every(unitIsNaval) && !all.some(unitIsFortress);
}

/**
 * 读取编年史／经典战事件上明确标注的战役属性（'野战' | '攻城' | '守城' | '海战'）。
 * 历史事件一律按此属性决定进海战还是陆战，绝不靠海滩坐标或单位船态（isOnSea）猜测。
 */
function resolveEventBattleCategory(units: { getEntity?(): any }[]): '野战' | '攻城' | '守城' | '海战' | null {
    for (const u of units) {
        const ent = u?.getEntity?.();
        if (!ent || ent.__quickBattleRandom) continue;
        const battleId = (ent.classicBattleId as string | undefined) ?? (ent.classicBattleGeneralId as string | undefined) ?? null;
        if (!battleId) continue;
        const ev = getChronicleEventByBattleId(battleId);
        if (ev?.battleCategory) return ev.battleCategory;
        const fb = getClassicBattleById(battleId);
        if (fb?.battleCategory) return fb.battleCategory;
    }
    return null;
}

/**
 * 这场仗对应哪一行核定海战参数。
 * 编年史战役按事件编号查（参数表里「萨拉米斯海战」「蓬扎海战」等同名不同年，只按名字会套错场）；
 * 编号查不到再按名字查，但年份要对得上。不是编年史战役：只按名字查，名字有重名就不认。
 */
function findNavalParamForBattle(units: { getEntity?(): any }[], title: string | null): NavalBattleParam | null {
    for (const u of units) {
        const ent = u?.getEntity?.();
        if (!ent || ent.__quickBattleRandom) continue;
        const battleId = (ent.classicBattleId as string | undefined) ?? (ent.classicBattleGeneralId as string | undefined) ?? null;
        if (!battleId) continue;
        const ev = getChronicleEventByBattleId(battleId);
        if (!ev) continue;
        const byId = findNavalBattleParam(ev.id, null);
        if (byId) return byId;
        const year = ev.battle?.battleYear ?? ev.year;
        const byName = findNavalBattleParam(null, ev.battle?.battleName ?? title);
        return byName && Math.abs(byName.year - year) <= 1 ? byName : null;
    }
    if (!title) return null;
    const p = findNavalBattleParam(null, title);
    if (!p) return null;
    const clean = title.replace(/^公元前?\d+年\s*/, '').trim();
    return countNavalBattlesNamed(clean) > 1 ? null : p;
}

/** 🔴 [2026-11-22 主人令「海战，陆战，都统一为 5000-30000」] 海战、陆战事件进场兵力统一保底 5000、封顶 3 万
 *     一波 1000 模＝1 万兵（1 模＝10 兵），3 万＝3 批。 */
const NAVAL_TROOPS_MIN = 5000;
const NAVAL_TROOPS_MAX = 30000;
const TACTICAL_TROOPS_MIN = 5000;
const TACTICAL_TROOPS_MAX = 30000;

/**
 * 史实战役（陆战）与海战进场的双方兵力夹取。没有史载胜方的陆战不走这里，按真实兵力打（2026-12-27 主人令）。
 *   · 🔴 [2026-11-22 主人令「海战，陆战，都统一为 5000-30000」] 历史事件（有史载胜方/平局）：
 *     每侧各自夹在 TACTICAL_TROOPS_MIN..TACTICAL_TROOPS_MAX（5000–30000），数据层已按史实胜负规则折算，运行期不改比值。
 *   · 无史载胜方的海战：保持双方比例，整体压到上限以内。
 * 战略地图上的真实兵力不动，战后残兵按「剩下几成」折回（见调用处）。
 */
function tacticalTroops(
    att: number,
    def: number,
    historicalWinner: 'attacker' | 'defender' | 'draw' | null | undefined,
): { attacker: number; defender: number } {
    const a = Math.max(1, Math.round(att || 0));
    const d = Math.max(1, Math.round(def || 0));
    if (historicalWinner === 'attacker' || historicalWinner === 'defender' || historicalWinner === 'draw') {
        return {
            attacker: Math.min(TACTICAL_TROOPS_MAX, Math.max(TACTICAL_TROOPS_MIN, a)),
            defender: Math.min(TACTICAL_TROOPS_MAX, Math.max(TACTICAL_TROOPS_MIN, d)),
        };
    }
    const k = Math.min(1, TACTICAL_TROOPS_MAX / Math.max(a, d));
    return { attacker: Math.max(1, Math.round(a * k)), defender: Math.max(1, Math.round(d * k)) };
}

/**
 * 核定海战的进场兵力（🔴 [2026-11-22 主人令] 海陆统一 5000–30000）：
 *   · 胜方史实兵力 > 败方 → 双方各按史实，各自夹在 5000–30000；
 *   · 胜方 ≤ 败方（以少胜多／相等）→ 双方都取胜方兵力后夹在 5000–30000；
 *   · 平局取少的一方 1:1。史料缺数时退回表里的游戏兵力 1:1。
 */
function cappedNavalTroops(p: NavalBattleParam): { attacker: number; defender: number } | undefined {
    const c = (n: number) => Math.max(NAVAL_TROOPS_MIN, Math.min(NAVAL_TROOPS_MAX, Math.round(n)));
    const att = p.attTroops > 0 ? p.attTroops : 0;
    const def = p.defTroops > 0 ? p.defTroops : 0;
    if ((p.winner === 'attacker' || p.winner === 'defender') && att > 0 && def > 0) {
        const win = p.winner === 'attacker' ? att : def;
        const lose = p.winner === 'attacker' ? def : att;
        if (win > lose) return { attacker: c(att), defender: c(def) };
        return { attacker: c(win), defender: c(win) };
    }
    const hist = p.winner === 'attacker' ? att
        : p.winner === 'defender' ? def
            : Math.min(att || Infinity, def || Infinity);
    const base = Number.isFinite(hist) && hist > 0
        ? hist
        : Math.max(p.gameAttTroops || 0, p.gameDefTroops || 0);
    if (!(base > 0)) return undefined;
    return { attacker: c(base), defender: c(base) };
}

/** 海战进场兵力夹取（5000–30000，与陆战统一） */
function capNavalPair(t: { attacker: number; defender: number }): { attacker: number; defender: number } {
    const c = (n: number) => Math.max(NAVAL_TROOPS_MIN, Math.min(NAVAL_TROOPS_MAX, Math.round(n)));
    return { attacker: c(t.attacker), defender: c(t.defender) };
}

type NavalSideUnit = { factionId: string | null; troops: number; generalId?: string | null; name?: string; getEntity?(): any };

/** 舰队用的船：与战略地图上画的同一条（锁定船型 → 军团 / 势力 / 文化） */
function fleetShipKey(u: NavalSideUnit): string {
    const e = u.getEntity?.();
    return e?.navalShipAssetLock ?? getCultureNavalShip(e?.cultureRegion ?? null, u.factionId ?? e?.factionId ?? null);
}

/**
 * 🔴 [2026-11-16 主人定「按这个方向做」] 舰队对舰队的海战进海战场面（NavalWarLayer）：
 *   10 船对 10 船自动打，判出胜负后与战术模式走同一条写回路（onDecision → forceScene13Result）。
 */
function startNavalWar(
    app: GameApp,
    attacker: NavalSideUnit,
    defender: NavalSideUnit,
    onDecision: (winner: 'attacker' | 'defender' | 'draw', survivors: { attacker: number; defender: number }) => void,
    seed: string,
    followedOnDefenderSide: boolean,
    title: string | null,
    historicalWinner: 'attacker' | 'defender' | 'draw' | null,
    center: { lat: number; lng: number } | null,
    participantIds: string[],
    navalParam?: NavalBattleParam | null,
    scriptedWinner?: 'attacker' | 'defender' | null,
    battleBriefing?: string | null,
    classicHeroUnitOverride?: { generalId?: string | null; getEntity?(): any } | null,
): void {
    // 战略地图上要藏起来的：参战舰队 + 随军玩家（船由海战场面画，免得画两份）
    const hidden = [...participantIds];
    const hero = app.playerHero;
    const hostId = hero?.getHostLegionId?.();
    if (hero && hostId && participantIds.includes(hostId)) hidden.push(hero.id);
    const side = (u: NavalSideUnit, overrideTroops?: number) => {
        const gName = u.generalId ? getGeneralRecordByGeneralId(u.generalId)?.generalName ?? null : null;
        const e = u.getEntity?.();
        const fId = u.factionId ?? e?.factionId ?? '';
        const fName = fId ? app.cityManager.getFactionName(fId) : '';
        const legionName = (u.name ?? e?.name ?? null) as string | null;
        const resolvedLegionName = (fId ? getLegionNameOfGeneral(fId, u.generalId) : undefined)
            ?? (fId ? FACTION_COMPOSITIONS[fId]?.legionName : undefined)
            ?? (e?.cultureRegion ? getCultureLegionName(e.cultureRegion) : undefined)
            ?? legionName;
        const roster = getLegionNavalFleetRoster(resolvedLegionName);
        return {
            factionId: fId,
            troops: Math.max(1, overrideTroops && overrideTroops > 0 ? overrideTroops : (u.troops ?? 0)),
            realTroops: Math.max(1, u.troops ?? 0),
            shipKey: roster?.mainShipKey ?? fleetShipKey(u),
            flagShipKey: roster?.flagShipKey,
            rowShipKeys: roster
                ? { front: roster.frontShipKey, main: roster.mainShipKey, back: roster.backShipKey }
                : undefined,
            name: gName ?? u.name ?? e?.name ?? (fName || '舰队'),
            generalId: u.generalId ?? null,
            generalName: gName,
            region: e?.cultureRegion ?? null,
            legionName,
            fleetLegion: resolvedLegionName ?? null,
            isFamous: !!(u.generalId && (isBattlefieldCharacter(u.generalId) || isGeneralOnStage(u.generalId))),
        };
    };
    const param = navalParam ?? findNavalParamForBattle([attacker, defender], title);
    const classicNavalHero = classicHeroUnitOverride ?? [attacker, defender].find((u) => {
        const ent = u?.getEntity?.();
        return ent && !ent.__quickBattleRandom && (ent.isFirstBattleHero === true || !!ent.classicBattleGeneralId || !!ent.classicBattleId);
    });
    const classicNavalId = (classicNavalHero?.getEntity?.()?.classicBattleId as string | undefined)
        ?? (classicNavalHero?.getEntity?.()?.classicBattleGeneralId as string | undefined)
        ?? classicNavalHero?.generalId
        ?? null;
    const classicNavalYear = getClassicBattleById(classicNavalId)?.battleYear ?? null;
    const battleYear = param?.year ?? classicNavalYear ?? null;
    const effectiveCenter = param ? { lat: param.waterLat, lng: param.waterLng } : center;
    // 🔴 [2026-11-22 主人令] 海战与陆战统一进场兵力 5000–30000；胜方兵多双方各按史实后夹取，败方兵多双方取胜方兵力后夹取（见 cappedNavalTroops）；
    //    史实数字只在字幕「史实编制」里念。没有核定参数的海战用 capNavalPair 夹在 5000–30000。
    const navalGameTroops = param ? cappedNavalTroops(param) : undefined;
    // 🔴 [2026-12-27 主人令] 乱斗的海战和陆战一样：按真实兵力打，不限时；经典海战的兵力照旧
    const melee = isMeleeWorld() && !isQuickBattleUnit(attacker) && !isQuickBattleUnit(defender);
    const navalTac = navalGameTroops ?? (melee && !historicalWinner
        ? { attacker: attacker.troops, defender: defender.troops }
        : capNavalPair(tacticalTroops(attacker.troops, defender.troops, historicalWinner)));
    const attTroopsOverride = navalTac.attacker;
    const defTroopsOverride = navalTac.defender;
    // 推算出来的船数不当史实念：shipsEstimated 的场次只报兵力
    const showShips = !!param && !param.shipsEstimated;
    const subtitleExtra = param && ((showShips && param.attShips > 0) || param.attTroops > 0)
        ? `史实编制：攻方 ${showShips && param.attShips > 0 ? `${param.attShips}艘 ` : ''}${param.attTroops > 0 ? `${param.attTroops}人` : ''} 对 守方 ${showShips && param.defShips > 0 ? `${param.defShips}艘 ` : ''}${param.defTroops > 0 ? `${param.defTroops}人` : ''}`.trim()
        : null;
    app.navalWar.onDecision = (winner, survivors) => {
        (app as any).live?.onTacticalBattleDecision?.(winner);
        onDecision(winner, survivors);
    };
    const classicHeroUnit = classicHeroUnitOverride ?? [attacker, defender]
        .find((u) => {
            const ent = u.getEntity?.();
            return ent && !ent.__quickBattleRandom && (ent.isFirstBattleHero === true || !!ent.classicBattleGeneralId || !!ent.classicBattleId);
        });
    const classicHeroGeneralId = (classicHeroUnit?.getEntity?.()?.classicBattleGeneralId as string | undefined)
        ?? classicHeroUnit?.generalId
        ?? null;
    const classicBattleId = (classicHeroUnit?.getEntity?.()?.classicBattleId as string | undefined) ?? classicHeroGeneralId;
    const classicNavalFb = getClassicBattleById(classicBattleId) ?? undefined;
    const resolvedNavalWeather = classicNavalFb?.weatherKind ?? param?.weatherKind ?? null;
    const isChronicleNaval = Boolean(classicBattleId?.startsWith('chron:'));
    const classicBackground = classicBattleId ? (getFirstBattleBackground(classicBattleId) || null) : null;
    const resolvedBattleBriefing = battleBriefing || classicBackground || resolveHistoricalBattleBriefing(title, null);
    app.navalWar.start({
        attacker: side(attacker, attTroopsOverride),
        defender: side(defender, defTroopsOverride),
        seed,
        noTimeLimit: melee,
        followedOnDefenderSide,
        favored: historicalWinner === 'attacker' || historicalWinner === 'defender' ? historicalWinner : null,
        // 有史实胜方就向它倾斜（六计效果倍率、充槽 1:1、绝地反击），与陆战 Scene13WarLayer.historyTilt 同一口径：
        // 🔴 [2026-11-19 主人令「请和历史模式同步」] 即时战斗经典战也走这组数，不再用 gameMode 闸门。
        // 不能用 isScriptPeriod()：剧本模式已删、它恒 false。平局（draw）没有胜方，不倾斜。
        isScriptMode: historicalWinner === 'attacker' || historicalWinner === 'defender',
        scriptedWinner: scriptedWinner ?? null,
        historicalDraw: historicalWinner === 'draw',
        title,
        eventId: param ? battleKey(param) : null,
        battleYear,
        center: effectiveCenter,
        windCode: param?.windCode ?? null,
        weatherKind: resolvedNavalWeather,
        forceClearWeather: isChronicleNaval && !resolvedNavalWeather,
        isNightBattle: classicNavalFb?.isNightBattle === true,
        subtitleExtra,
        battleBriefing: resolvedBattleBriefing,
        hiddenUnitIds: hidden,
        getYear: () => app.timeSystem.getYear(),
    });
    gameLog('battle', `⛵ [NavalWar] 海战场面启动: ${attacker.factionId} vs ${defender.factionId}`);
}

/**
 * 🔴 [2026-12-27 主人令「可以，按这个方案执行」「能不能只保留一种模式」] 乱斗的陆战只有一种打法：双方武将逐批上场，先一员一万，多了再平均分，
 *    最多五员；只有一员就上一员，单将对单将也走这里。
 *    经典战、剧本军团照史实兵力，单将上阵。
 */
function meleeRelay(app: GameApp, units: RelayUnits | undefined, leads: [string | null, string | null]): NonNullable<Scene13WarInit['relayLineups']> | null {
    const lineups = units ? meleeSideLineups(units, leads, app.legionManager?.getActiveGeneralIds() ?? new Set<string>()) : null;
    return lineups?.[0].length && lineups[1].length ? lineups : null;
}

function startScene13War(
    app: GameApp,
    attacker: { factionId: string | null; troops: number; generalId?: string | null; unitType?: string; getEntity?(): any; getPosition?(): any },
    defender: { factionId: string | null; troops: number; generalId?: string | null; unitType?: string; getEntity?(): any; getPosition?(): any },
    onDecision: (winner: 'attacker' | 'defender' | 'draw', survivors: { attacker: number; defender: number }) => void,
    bonus?: { attacker: number; defender: number },
    center?: { lat: number; lng: number },
    environmentSeed?: string,
    battleType?: 'siege' | 'field',
    /** 水军攻城战 —— 战场左侧强制出海（主人 2026-08-24 定） */
    isNaval?: boolean,
    /** [2026-08-31 主人定] 跟随军团在守方侧（回援守城）→ 攻守两侧左右对调，跟随军团固定左边 */
    followedOnDefenderSide?: boolean,
    /** [2026-09-12] 剧本战斗标题（`fieldBattleData.title`），战斗面板大标题直接用它 */
    title?: string | null,
    /** 🔴 [2026-10-02 主人定] 战役战斗过程播报（进入战术模式后，等行军播报结束完毕才能播放） */
    battleBriefing?: string | null,
    /** 历史事件胜方阵营：战术模式中历史战败方不释放武将技 */
    historicalWinner?: 'attacker' | 'defender' | 'draw' | null,
    /** 区域战（尤其是守城战 defender 被换为城实体时）从全员扫出的名将军团，用于解析 classicBattleId */
    classicHeroUnitOverride?: { generalId?: string | null; getEntity?(): any } | null,
    /** 双方全部参战单位（乱斗据此排武将上场先后） */
    relayUnits?: RelayUnits,
): void {
    const relay = historicalWinner ? null : meleeRelay(app, relayUnits, [attacker.generalId ?? null, defender.generalId ?? null]);
    if (relay) {
        // 主将这一趟已经败过阵的，由名单上的头一位领兵
        attacker = Object.create(attacker, { generalId: { value: relay[0][0].generalId } });
        defender = Object.create(defender, { generalId: { value: relay[1][0].generalId } });
    }
    // 🔴 [2026-08-19] 兜底不许再用「攻方 CENTRAL / 守方 STEPPE」这种凭空指定的常量：
    //    那等于让查不到文化区的守方平白换一套科技树（叛军城曾因此全部按草原算）。
    //    查不到就按**这场仗打在哪**判——战场坐标落在哪个文化区，双方就都用哪个，
    //    至少保证「同一块地上打的仗，攻守兜底口径一致」。再查不到才落中原。
    const terrainRegion = center ? getRegion(center.lat, center.lng) : 'CENTRAL';
    const attRegion = unitRegion(attacker) ?? terrainRegion;
    const defRegion = unitRegion(defender) ?? terrainRegion;
    // [2026-08-22] 攻城战守方城等级：从守方实体读 type（City 有 type 字段），决定守城建筑池时代
    const defenderCityType: CityType | null = battleType === 'siege'
        ? (defender.getEntity?.()?.type as CityType | undefined) ?? null
        : null;
    // [2026-08-24] 攻城战守方据点 cityId（名城挂世界奇观：守方城中央立奇观地标）
    const defenderCityId: string | null = battleType === 'siege'
        ? (defender.getEntity?.()?.id as string | undefined) ?? null
        : null;
    const defenderCityEntity = battleType === 'siege' ? defender.getEntity?.() : null;
    const defenderCityLat = typeof defenderCityEntity?.latitude === 'number' ? defenderCityEntity.latitude : undefined;
    const defenderCityLng = typeof defenderCityEntity?.longitude === 'number' ? defenderCityEntity.longitude : undefined;
    const attackerEliteName = resolveUnitEliteName(attacker);
    let defenderEliteName = resolveUnitEliteName(defender);
    if (!defenderEliteName && defenderCityId && defender.generalId) {
        defenderEliteName = getCityEliteLegionName(defenderCityId, defender.generalId ?? undefined);
    }
    // 🔴 [2026-11-09 主人令「同名也照样进战术模式」] 精锐按档可挂多名武将，攻守两边各带同名番号是正常的，守方不再避让
    // 🔴 同场唯一：攻守双方武将相同时守方避让，禁止同一武将影分身自己打自己
    const attackerGeneralId = attacker.generalId ?? null;
    let defenderGeneralId = defender.generalId ?? null;
    if (attackerGeneralId && defenderGeneralId && attackerGeneralId === defenderGeneralId) {
        defenderGeneralId = null;
    }
    // 🔴 [2026-11-09] 一生履历：主角随军上阵的这一仗，开战时记下双方兵力、对手和恩主
    //    （区域战不走 Army.onBattleStart，不在这里记，履历就只剩「攻打【某某守军】」）
    {
        const heroHostId = app.playerHero?.getHostLegionId?.() ?? null;
        if (heroHostId) {
            const attEnt = attacker.getEntity?.();
            const defEnt = defender.getEntity?.();
            const followedIsHero = app.cameraFollowUI?.getFollowedArmyId?.() === heroHostId;
            const heroOnAtt = attEnt?.id === heroHostId || (followedIsHero && !followedOnDefenderSide && defEnt?.id !== heroHostId);
            const heroOnDef = defEnt?.id === heroHostId || (followedIsHero && !!followedOnDefenderSide && attEnt?.id !== heroHostId);
            if (heroOnAtt || heroOnDef) {
                const me = heroOnAtt ? attacker : defender;
                const foe = heroOnAtt ? defender : attacker;
                const foeEnt = heroOnAtt ? defEnt : attEnt;
                const foeGeneralId = (heroOnAtt ? defenderGeneralId : attackerGeneralId)
                    ?? foeEnt?._siegeGarrisonGeneralId ?? foeEnt?._firstBattleDefenderGeneralId ?? null;
                app.playerHero?.noteTacticalBattleStart?.({
                    myTroops: me.troops,
                    enemyTroops: foe.troops,
                    enemyName: String(foeEnt?.name ?? '敌军'),
                    enemyGeneralId: foeGeneralId,
                    battleType: battleType ?? 'field',
                    isCity: foe.unitType === 'city',
                    patronId: me.generalId ?? null,
                });
            }
        }
    }

    // 双方战略地图来向解析：距中心过近时沿 lastPath 倒查历史路点；攻城战守方即据点
    const readLogicalPos = (u: any): { lat: number; lng: number } | null => {
        const p = (typeof u?.getPosition === 'function' ? u.getPosition() : null)
            ?? (typeof u?.latitude === 'number' ? { lat: u.latitude, lng: u.longitude } : null)
            ?? u?.getEntity?.()?.getPosition?.()
            ?? null;
        return p && Number.isFinite(p.lat) && Number.isFinite(p.lng) ? { lat: p.lat, lng: p.lng } : null;
    };
    const attLogicalPos = readLogicalPos(attacker);
    const defLogicalPos = readLogicalPos(defender);
    // 野战：`battleSceneTarget` 含 `fieldPushCache` 战略视觉外推（向背离对手方向推开十余至数十公里），
    // 直接拿它当中心会让跟拍军团落到中心对侧（战略图攻在下、进战术图瞬移到上）；取双方逻辑中点作真实中心。
    const effectiveCenter = battleType !== 'siege' && attLogicalPos && defLogicalPos
        ? { lat: (attLogicalPos.lat + defLogicalPos.lat) / 2, lng: (attLogicalPos.lng + defLogicalPos.lng) / 2 }
        : center;
    const minDirectOriginKm = battleType === 'siege' ? 2.0 : 0.5;
    const resolveOrigin = (u: any, isDefenderSiege: boolean, ref?: { lat: number; lng: number }): { lat: number; lng: number } | undefined => {
        if (!ref) return undefined;
        if (isDefenderSiege) {
            if (typeof defenderCityLat === 'number' && typeof defenderCityLng === 'number') {
                return { lat: defenderCityLat, lng: defenderCityLng };
            }
            return undefined;
        }
        const pos = readLogicalPos(u);
        if (!pos) return undefined;
        const dLat = (pos.lat - ref.lat) * 111.32;
        const dLng = (pos.lng - ref.lng) * 111.32 * Math.cos((ref.lat * Math.PI) / 180);
        const distKm = Math.hypot(dLat, dLng);
        if (distKm >= minDirectOriginKm) return pos;
        const entity = u.getEntity?.();
        if (Array.isArray(entity?.lastPath) && entity.lastPath.length > 0) {
            const path = entity.lastPath;
            if (path.length === 1) return path[0];
            const cosPos = Math.max(0.2, Math.cos((pos.lat * Math.PI) / 180));
            const cosRef = Math.max(0.2, Math.cos((ref.lat * Math.PI) / 180));
            // 按折线投影找当前所在段 bestSeg（path[bestSeg]→path[bestSeg+1]），只从军团身后的 path[0..bestSeg] 倒查，
            // 避免提前停步/接战时命中前方终点导致来向反 180°。
            let bestSeg = path.length - 2;
            let bestDistSq = Infinity;
            for (let i = 0; i < path.length - 1; i++) {
                const a = path[i], b = path[i + 1];
                const ax = (a.lng - pos.lng) * 111.32 * cosPos;
                const ay = (a.lat - pos.lat) * 111.32;
                const bx = (b.lng - pos.lng) * 111.32 * cosPos;
                const by = (b.lat - pos.lat) * 111.32;
                const dx = bx - ax, dy = by - ay;
                const lenSq = dx * dx + dy * dy;
                const t = lenSq > 1e-9 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq)) : 0;
                const px = ax + t * dx, py = ay + t * dy;
                const dSq = px * px + py * py;
                if (dSq <= bestDistSq) {
                    bestDistSq = dSq;
                    bestSeg = i;
                }
            }
            for (let i = bestSeg; i >= 0; i--) {
                const wp = path[i];
                const wDist = Math.hypot((wp.lat - ref.lat) * 111.32, (wp.lng - ref.lng) * 111.32 * cosRef);
                if (wDist >= 2.0) return wp;
            }
            return path[0];
        }
        if (entity?.lastPosition && Number.isFinite(entity.lastPosition.lat) && Number.isFinite(entity.lastPosition.lng)) {
            return entity.lastPosition;
        }
        return pos;
    };
    // 🔴 [2026-10-11 主人报「军团从东北杀来，为什么战术模式中，攻方出现在西方？」]
    //    来向必须相对**城**算，不能相对**战场中心**算 —— 攻城战里城被摆在屏幕正中
    //    （Scene13WarLayer：`deCityCenter = {x: VW/2, y: VH/2}`），
    //    而战场中心 = 跟拍军团的渲染中心（`battleSceneTarget` 取的是 `getRenderedCenter(跟随单位.id)`，
    //    攻城外推后它离城十几到几十公里）。实测一场真机攻城战：
    //      被攻城（布鲁塞尔）50.8465, 4.3518 ｜ 战场中心 50.6164, 4.2902 ｜ 攻方真实位置 50.6945, 4.2948
    //      ⇒ 攻方其实在城**南** 17.4km，可「相对战场中心」算出来却是**正北 2.2°**；
    //      `planSpawns` 再按这个方向把攻方基座摆到中心外 1534~1955px（≈160~200km 的图面距离）
    //      ⇒ 攻方整支落到城的**对侧**，看着就是「东北杀来、出现在西边」。
    //    改成「城 → 来处」，与 `spawnPlan.mjs` 头注「方位角由**战场中心**（＝城）→该军来处算出」同一口径。
    const originRef = battleType === 'siege' && typeof defenderCityLat === 'number' && typeof defenderCityLng === 'number'
        ? { lat: defenderCityLat, lng: defenderCityLng }
        : effectiveCenter;
    // 🔴 [2026-12-02 主人令「长平按历史改为东西对峙」] 野战战场登记了史实方位（Battlefields `fronts`）就按它进场
    const frontOrigin = (u: any) => battleType !== 'siege' && effectiveCenter
        ? battlefieldFrontOrigin(effectiveCenter.lat, effectiveCenter.lng, u?.factionId)
        : null;
    const attackerFrom = frontOrigin(attacker) ?? resolveOrigin(attacker, false, originRef);
    const defenderFrom = frontOrigin(defender) ?? resolveOrigin(defender, battleType === 'siege', originRef);

    // 🔴 [2026-11-09 主人令「把经典战的背景介绍改为进入战术模式就播报」]
    //    经典战（带 isFirstBattleHero 的名将军团参战）：进战术模式时念这一战的历史背景，
    //    走战役播报同一条链（等行军播报念完再开口）。接任务、对话时不再念。
    const classicHeroUnit = classicHeroUnitOverride ?? [attacker, defender]
        .find((u) => {
            const ent = u.getEntity?.();
            return ent && !ent.__quickBattleRandom && (ent.isFirstBattleHero === true || !!ent.classicBattleGeneralId || !!ent.classicBattleId);
        });
    const classicHeroGeneralId = (classicHeroUnit?.getEntity?.()?.classicBattleGeneralId as string | undefined)
        ?? classicHeroUnit?.generalId
        ?? null;
    // 🔴 [2026-11-11 一名将多场] 正在打的是哪一场：军团身上记的 classicBattleId（第一场＝generalId）
    const classicBattleId = (classicHeroUnit?.getEntity?.()?.classicBattleId as string | undefined) ?? classicHeroGeneralId;
    const classicBackground = classicBattleId ? (getFirstBattleBackground(classicBattleId) || null) : null;
    const classicFb = getClassicBattleById(classicBattleId) ?? undefined;
    const battleKindLabel: '野战' | '攻城' | '守城' = battleType === 'siege'
        ? (classicFb?.battleType === 'siege'
            ? (classicFb.role === 'defender' ? '守城' : '攻城')
            : (followedOnDefenderSide ? '守城' : '攻城'))
        : '野战';
    const resolvedBattleBriefing = battleBriefing || classicBackground || resolveHistoricalBattleBriefing(title, null);
    // 🔴 [2026-12-27 主人令] 陆战不设兵力上限，按真实兵力打；只有史书上有胜负的战役照 5000–30000（见 tacticalTroops）。
    //    战后残兵按「剩下几成」折回战略地图上的真实兵力
    const tournament = attacker.getEntity?.()?.__quickBattleTournament as TournamentBattle | undefined;
    const tac = !historicalWinner || tournament
        ? { attacker: Math.max(1, Math.round(attacker.troops)), defender: Math.max(1, Math.round(defender.troops)) }
        : tacticalTroops(attacker.troops, defender.troops, historicalWinner);
    const backToReal = (sv: number, tacN: number, real: number) =>
        Math.max(0, Math.round(real * Math.max(0, Math.min(1, sv / Math.max(1, tacN)))));
    app.scene13War.onDecision = (winner, survivors, interrupted) => {
        if (!interrupted) tournament?.onDecision(winner, survivors);
        (app as any).live?.onTacticalBattleDecision?.(winner);
        const fallen = relay && app.scene13War.relay?.fallen;
        if (fallen && relayUnits) {   // 先记谁败了阵，下面的结算会撤军、换旗
            noteMeleeFallen(relayUnits.attackers, fallen[0]);
            noteMeleeFallen(relayUnits.defenders, fallen[1]);
        }
        onDecision(winner, {
            attacker: backToReal(survivors.attacker, tac.attacker, attacker.troops),
            defender: backToReal(survivors.defender, tac.defender, defender.troops),
        });
    };   // 🔴 必须先于 start 赋值：start 失败走 forceResultByRatio 判负需要回调
    app.scene13War?.start({
        attackerRegion: attRegion,
        defenderRegion: defRegion,
        attackerFactionId: attacker.factionId,
        defenderFactionId: defender.factionId,
        // 武将 id 传给编制层：武将专属编制（秦及先秦雁行阵等）在 13 里也要生效
        attackerGeneralId,
        defenderGeneralId,
        attackerTroops: tac.attacker,
        defenderTroops: tac.defender,
        noTimeLimit: isMeleeWorld() && !tournament && !isQuickBattleUnit(attacker) && !isQuickBattleUnit(defender),
        tournamentLineups: tournament?.lineups,
        relayLineups: relay ?? undefined,
        tournamentNames: tournament?.names,
        tournamentCultures: tournament?.cultures,
        tournamentGrounds: tournament?.grounds,
        attackerBonus: bonus?.attacker,
        defenderBonus: bonus?.defender,
        // [2026-09-19] 双方史实精锐番号传递给战术演出及 CombatUI 战术布局展示
        attackerEliteName,
        defenderEliteName,
        // 战场中心坐标 → 树/湖季节按真实海拔判定（2026-08-12 主人定「应该根据海拔」）
        centerLat: effectiveCenter?.lat,
        centerLng: effectiveCenter?.lng,
        attackerFromLat: attackerFrom?.lat,
        attackerFromLng: attackerFrom?.lng,
        defenderFromLat: defenderFrom?.lat,
        defenderFromLng: defenderFrom?.lng,
        // 环境唯一种子（Hook 战斗开始时生成一次，同场可复现、不同场不重复）
        environmentSeed,
        // [2026-08-21] 战斗类型（野战双方都布出兵口建筑、攻城只攻方布）
        battleType,
        battleKindLabel,
        // [2026-08-24] 水军攻城战：左侧强制出海（攻方破浪抢滩），不靠地形探测碰运气
        isNaval,
        // [2026-08-22] 攻城战守方城等级（决定守城建筑池时代）
        defenderCityType,
        // [2026-08-24] 攻城战守方据点 cityId（名城挂世界奇观 → 守方城中央立奇观地标）
        defenderCityId,
        defenderCityLat,
        defenderCityLng,
        // [2026-08-31 主人定] 跟随军团在守方侧 → 攻守两侧左右对调
        followedOnDefenderSide,
        // [2026-09-12] 剧本战斗标题（fieldBattleData.title），战斗面板大标题直接用它
        title: tournament?.title ?? title,
        battleYear: classicFb?.battleYear ?? null,
        battleEventId: classicBattleId,
        // 🔴 [2026-10-02 主人定] 战役战斗过程播报（进入战术模式后，等行军播报结束完毕才能播放）
        battleBriefing: resolvedBattleBriefing,
        classicBattle: !!classicHeroGeneralId,
        historicalWinner: tournament ? null : historicalWinner,
        weatherKind: classicFb?.weatherKind ?? null,
        forceClearWeather: Boolean(classicBattleId?.startsWith('chron:') && !classicFb?.weatherKind),
        isNightBattle: classicFb?.isNightBattle === true,
        // [军事科技] 年份 getter：战斗跨年时演出层据此刷新科技分表 + 播报新解锁
        getYear: () => app.timeSystem.getYear(),
    });
    gameLog('battle', `🎬 [Scene13War] 出兵口互攻启动: ${attRegion} vs ${defRegion}`);
}

function isStoryOrFirstBattleUnit(u: { getEntity?(): any } | null | undefined): boolean {
    const ent = u?.getEntity?.();
    if (!ent) return false;
    return ent.isScriptArmy === true
        || ent.isFirstBattleMarch === true
        || ent.isFirstBattleHero === true
        || ent.isFirstBattleFieldEnemy === true
        || ent.isFirstBattleSiegeEnemy === true
        || ent._firstBattleLockedForHero === true
        || !!ent._firstBattleDefenderGeneralId;
}

/**
 * 🔴 [2026-11-05 主人令「你不能直接进入战术模式，为什么非要卡在战略地图上？」]
 *    即时战斗（src/quickbattle/QuickBattle.ts）起的军团带 `__quickBattle`：这一仗**不过进场门槛**
 *    （战术模式开关 / 双方武将 / 兵力精锐），开打即进战术模式。普通对局没有这个标记，一个字不变。
 */
function isQuickBattleUnit(u: { getEntity?(): any } | null | undefined): boolean {
    return u?.getEntity?.()?.__quickBattle === true;
}

/**
 * 🔴 [2026-10-04 主人定「按专业游戏设计」｜2026-10-19 强化] 玩家所在军团或首次随将剧情军团一开战，
 *    镜头无条件切回跟随玩家军团（解除停泊或其它军团跟拍）—— 确保首次随将触发剧情的战斗 100% 进入战术模式。
 */
function returnParkedCameraIfPlayerFights(app: GameApp, ids: string[], _forceForStory = false): void {
    const cam = app.cameraFollowUI;
    const hero = app.playerHero;
    if (!cam || !hero) return;
    const mine = hero.getHostLegionId() ?? hero.id;
    const questLegionId = app.playerQuests?.getQuest()?.legionId ?? null;
    if (ids.includes(mine) || (questLegionId && ids.includes(questLegionId))) {
        cam.followPlayerByUser();
    }
}

/** 战斗 UI：仅在镜头跟随军团参战时才弹出。 */
export function wireGameAppCombatUiHooks(app: GameApp): void {
    app.combatSystem.onBattleStart = (battle) => {
        // 🔴 [2026-12-01 主人定「战场据点的样式应该触发战斗后才能显示」] 在战场一带开打 → 这块战场显示形态
        const bp = battle.defender.getPosition();
        const bfId = nearestBattlefieldId(bp.lat, bp.lng);
        if (bfId) markBattlefieldFought(bfId);
        const quest = app.playerQuests?.getQuest();
        const isQuestStoryBattle = !!quest
            && quest.kind === 'first_battle'
            && (battle.attacker.id === quest.legionId || battle.defender.id === quest.legionId);
        const isBattlefieldEvent = isQuestStoryBattle || isStoryOrFirstBattleUnit(battle.attacker) || isStoryOrFirstBattleUnit(battle.defender);
        returnParkedCameraIfPlayerFights(app, [battle.attacker.id, battle.defender.id], isBattlefieldEvent);
        let followedId = app.cameraFollowUI?.getFollowedArmyId();
        if (isBattlefieldEvent && (!followedId || (battle.attacker.id !== followedId && battle.defender.id !== followedId))) {
            followedId = battle.attacker.id;
            try { app.cameraFollowUI?.setFollow(followedId, battle.attacker.name); } catch { /* ignore */ }
        }
        if (!followedId) return;
        const isInvolved = battle.attacker.id === followedId || battle.defender.id === followedId;
        if (!isInvolved) return;
        gameLog('startup', '⚔️ [GameApp] Battle Started (followed army involved) - showing Combat UI');
        app.combatUI.show(battle);
        // [2026-08-30 主人改｜2026-09-15 门槛下调] 进 13 条件：开关开 + 双方兵力都 ≥5000 + 双方不能都是海军 + 双方都有武将+精锐。
        //   （海军 vs 要塞仍按 siege 类型进 13）
        const minTroops = GameConfig.COMBAT.SCENE13_MIN_TROOPS;
        const bigEnough = battle.attacker.troops >= minTroops && battle.defender.troops >= minTroops;
        const bothNaval = unitIsNaval(battle.attacker) && unitIsNaval(battle.defender);
        const isNavalBattle = unitIsNaval(battle.attacker) || unitIsNaval(battle.defender);
        const isNavalVsFortress = (unitIsNaval(battle.attacker) || unitIsNaval(battle.defender))
            && (unitIsFortress(battle.attacker) || unitIsFortress(battle.defender));
        const attHasElite = unitHasElite(battle.attacker);
        const defHasElite = unitHasElite(battle.defender);
        // 🔴 [2026-09-09 主人报障「游戏不进入战术模式」] 去掉 2026-09-05 加的 `!playerIn`。
        //    那条写的是「玩家入伍的仗不进 13，改弹大地图战斗面板观战」，但玩家开自动模式后
        //    基本一直在伍，等于战术模式永远进不去；与「随军必进 13」的定案也相冲。
        //    现在玩家入伍的仗照常进 13，其余门槛（双方兵力 ≥5000 / 不都是海军 / 双方都有将+精锐）不变。
        // 🔴 [2026-11-25 主人令] 每个事件都有明确的战役属性（野战 / 攻城 / 守城 / 海战）：
        //    历史事件只认 battleCategory === '海战' 才进海战场面；野战/攻城/守城一律进陆战战术场景（绝不按海滩点或船态判海战）。
        const eventCategory1 = resolveEventBattleCategory([battle.attacker, battle.defender] as any[]);
        const navalParam1 = findNavalParamForBattle([battle.attacker, battle.defender] as any[], (battle as any).title ?? (battle as any).customTitle ?? null);
        const navalFleet = eventCategory1
            ? eventCategory1 === '海战'
            : ((!isNavalVsFortress && !!navalParam1) || isNavalFleetBattle([battle.attacker], [battle.defender]));
        if (navalFleet) {
            // 🔴 [2026-11-19] 编年史／经典战／核定海战：必进海战场面，不再因战术开关关着而 `return` 空转
            //    （纳克索斯等场会卡在战略图 CombatUI、船队不动）。
            const navalEligible = isQuickBattleUnit(battle.attacker) || isQuickBattleUnit(battle.defender)
                || isBattlefieldEvent || !!navalParam1
                || (tacticalModeOn(app) && bothSidesHaveRealGenerals([battle.attacker], [battle.defender]) && bigEnough);
            if (navalEligible && !battle.scene13Frozen) {
                const centerUnit = battle.attacker.id === followedId ? battle.attacker : battle.defender;
                const t = battleSceneTarget(centerUnit);
                battle.scene13Frozen = true;
                app.battleScene?.setFrozenBattle(battle);
                startNavalWar(app, battle.attacker as any, battle.defender as any, (winner, sv) => {
                    const scripted = battle.getScriptedWinner();
                    // 单挑引擎没有平局通道，按剩下兵力多的一方结算；编年史水战都走下面的区域战
                    const finalWinner = scripted ?? (winner === 'draw' ? (sv.attacker > sv.defender ? 'attacker' : 'defender') : winner);
                    battle.forceScene13Result(finalWinner, finalWinner === 'attacker' ? sv.attacker : sv.defender);
                },
                    `${battle.attacker.id}|${battle.defender.id}|${app.timeSystem.getElapsedGameSeconds()}|${app.timeSystem.getYear()}`,
                    battle.defender.id === followedId,
                    (battle as any).title ?? (battle as any).customTitle ?? navalParam1?.name ?? `${battle.attacker.factionId ? app.cityManager.getFactionName(battle.attacker.factionId) : battle.attacker.name} 大战 ${battle.defender.factionId ? app.cityManager.getFactionName(battle.defender.factionId) : battle.defender.name}`,
                    resolveScene13HistoricalWinner([battle.attacker], [battle.defender], battle.getScriptedWinner()),
                    t.center, [battle.attacker.id, battle.defender.id], navalParam1, battle.getScriptedWinner(),
                    (battle as any).battleBriefing ?? (battle as any).siegeData?.battleBriefing ?? (battle as any).fieldBattleData?.battleBriefing ?? null);
                app.battleScene?.enter(t.id);
                return;
            }
            if (navalEligible) return;
            // 非剧情且未达门槛：不要空 return，落到下面大地图／陆战逻辑
        }
        const eligible = isQuickBattleUnit(battle.attacker) || isQuickBattleUnit(battle.defender)
            // 🔴 [2026-11-13 主人令] 剧本战不再要求双方实名武将（原规则为乱斗经典战所设，已删）
            || (tacticalModeOn(app)
            && (isBattlefieldEvent || (bothSidesHaveRealGenerals([battle.attacker], [battle.defender]) && bigEnough && !bothNaval
            && (!!battle.attacker.generalId && !!battle.defender.generalId
                && attHasElite && defHasElite))));
        // 🔴 [2026-09-16] 「进不去战术模式」闸门归因：六道闸哪道拦的，直接落盘，别再靠猜。
        //    文档铁律：数字反常先加计数器问「每道闸各拦掉多少」。落 scene13_probe_log.jsonl（why=gateBlocked）。
        if (import.meta.env.DEV) {
            const gate = {
                tacticalModeEnabled: tacticalModeOn(app),
                bigEnough, minTroops,
                attTroops: battle.attacker.troops, defTroops: battle.defender.troops,
                bothNaval, isNavalBattle, isNavalVsFortress,
                attGeneralId: battle.attacker.generalId ?? null,
                defGeneralId: battle.defender.generalId ?? null,
                attHasElite, defHasElite,
                attUnitType: (battle.attacker as { unitType?: string }).unitType ?? null,
                defUnitType: (battle.defender as { unitType?: string }).unitType ?? null,
                battleType: battle.type,
                defenderId: (battle.defender.getEntity?.() as { id?: string } | undefined)?.id ?? null,
                // 🔴 [2026-09-16 主人问「推罗守将为什么不是阿泽米尔」] 守方到底是谁，别再靠读代码猜：
                eligible,
                defName: (battle.defender as { name?: string }).name ?? null,
                defPortrait: (battle.defender as { portraitPath?: string }).portraitPath ?? null,
                defEntityType: (battle.defender.getEntity?.() as { type?: string } | undefined)?.type ?? null,
                defGarrisonGeneral: (battle.defender.getEntity?.() as { _siegeGarrisonGeneralId?: string } | undefined)?._siegeGarrisonGeneralId ?? null,
                defGarrisonPortrait: (battle.defender.getEntity?.() as { _siegeGarrisonPortrait?: string } | undefined)?._siegeGarrisonPortrait ?? null,
                attName: (battle.attacker as { name?: string }).name ?? null,
            };
            console.warn(eligible ? '✅ [Scene13 闸门] 进战术模式：' : '🚫 [Scene13 闸门] 未进战术模式：', gate);
            void fetch('/api/scene13-probe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ at: new Date().toISOString(), why: 'gateBlocked', gate }),
            }).catch(() => { /* 诊断落盘失败不影响对局 */ });
        }
        if (eligible) {
            const centerUnit = battle.attacker.id === followedId ? battle.attacker : battle.defender;
            const t = battleSceneTarget(centerUnit);
            // [2026-08-11 13 v2] 13 演出接管：冻结引擎（不推进不结算），胜负由出兵口互攻判负写回
            battle.scene13Frozen = true;
            app.battleScene?.setFrozenBattle(battle);   // 退场未判负时据此解冻（见 BattleSceneLayer.unfreezeScene13Battle）
            startScene13War(app, battle.attacker, battle.defender, (winner, sv) => {
                // 🔴 [2026-09-12 主人报障「第一仗打完不动」] 剧本写死胜负的战斗，演出判负不得覆盖写死结果
                //   （否则演出里守方打赢 → 主角攻方被销毁 → 下一场衔接直接断）。
                const scripted = battle.getScriptedWinner();
                const finalWinner = scripted ?? (winner === 'draw' ? 'defender' : winner);
                battle.forceScene13Result(finalWinner, finalWinner === 'attacker' ? sv.attacker : sv.defender);
            }, undefined, t.center,
                `${battle.attacker.id}|${battle.defender.id}|${app.timeSystem.getElapsedGameSeconds()}|${app.timeSystem.getYear()}`,
                isNavalVsFortress ? 'siege' : battle.type, eventCategory1 ? false : isNavalBattle,
                battle.defender.id === followedId,
                (battle as any).title ?? (battle as any).customTitle ?? null,
                (battle as any).battleBriefing ?? (battle as any).siegeData?.battleBriefing ?? (battle as any).fieldBattleData?.battleBriefing ?? null,
                resolveScene13HistoricalWinner([battle.attacker], [battle.defender], battle.getScriptedWinner()),
                undefined, { attackers: [battle.attacker], defenders: [battle.defender] });
            app.battleScene?.enter(t.id);
        }
    };


    app.combatSystem.onRegionalBattleStart = (
        attackers,
        defenders,
        attackerPortrait,
        defenderPortrait,
        title,
        description,
        isNarrative,
        battleField
    ) => {
        const allUnits = [...attackers, ...defenders];
        // 区域战（多军团野战、攻城）不走 onBattleStart，这里同样在战场一带开打 → 显示战场形态
        const anchor = defenders[0] ?? attackers[0];
        if (anchor) {
            const p = anchor.getPosition();
            const bfId = nearestBattlefieldId(p.lat, p.lng);
            if (bfId) markBattlefieldFought(bfId);
        }
        const allIds = allUnits.map((u) => u.id);
        const quest = app.playerQuests?.getQuest();
        const isQuestStoryBattle = !!quest
            && quest.kind === 'first_battle'
            && allIds.includes(quest.legionId);
        const isBattlefieldEvent = isQuestStoryBattle || allUnits.some(isStoryOrFirstBattleUnit);
        returnParkedCameraIfPlayerFights(app, allIds, isBattlefieldEvent);
        let followedId = app.cameraFollowUI?.getFollowedArmyId();
        if (isBattlefieldEvent && (!followedId || !allIds.includes(followedId))) {
            const heroHostId = app.playerHero?.getHostLegionId();
            if (heroHostId && allIds.includes(heroHostId)) {
                followedId = heroHostId;
            } else if (quest?.legionId && allIds.includes(quest.legionId)) {
                followedId = quest.legionId;
            } else {
                const heroUnit = allUnits.find((u) => {
                    const ent = u.getEntity?.();
                    return ent?.isFirstBattleHero === true || ent?.isScriptArmy === true;
                });
                followedId = heroUnit?.id ?? attackers[0]?.id ?? defenders[0]?.id ?? null;
            }
            if (followedId) {
                const targetUnit = allUnits.find((u) => u.id === followedId);
                try { app.cameraFollowUI?.setFollow(followedId, targetUnit?.name ?? ''); } catch { /* ignore */ }
            }
        }
        if (!followedId) return;
        if (!allIds.includes(followedId)) return;
        gameLog(
            'startup',
            `⚔️ [GameApp] Regional Battle (followed army involved) - ${attackers.length} vs ${defenders.length}`
        );
        const scale = 1;
        // [2026-08-30 主人改｜2026-09-15 门槛下调] 进 13 条件：开关开 + 双方兵力都 ≥5000（含援军合计）+ 双方不能都是海军 + 双方都有武将+精锐。
        // 兵力门槛看每方当前合计（含所有已编入的援军）；跟随军团中途加入也复用此入口。
        // 进入 13 后冻结战略行军，不再有在途援军赶到。
        const attTroops = attackers.reduce((s, u) => s + (u.troops ?? 0), 0); // 攻方合计（含援军）
        const defTroops = defenders.reduce((s, u) => s + (u.troops ?? 0), 0); // 守方合计（含援军）
        const isNavalBattle = allUnits.some(unitIsNaval);
        const isNavalVsFortress = isNavalBattle
            && allUnits.some(unitIsFortress);
        // 战场事件与武将首次剧情战进战术模式：HistoricalEventManager 设置 isScriptArmy，PlayerQuestSystem 设置 isFirstBattleMarch。
        // 攻城和野战共用此入口，不受普通战斗的兵力、将领、精锐门槛阻挡。
        const eligible = allUnits.some(isQuickBattleUnit)
            || (tacticalModeOn(app) && (isBattlefieldEvent || regionalMeetsScene13Gate(attackers, defenders)));
        if (eligible && (!battleField?.scene13Frozen || isBattlefieldEvent)) {
            const followedUnit = [...attackers, ...defenders].find((u) => u.id === followedId);
            const centerUnit = followedUnit ?? attackers[0] ?? defenders[0];
            const t = battleSceneTarget(centerUnit);
            // 🔴 [2026-08-10 主人铁律] 镜头永远跟随军团——进场落点 = 跟拍军团将领编队，
            // 禁止改成两军中点（曾擅改被主人怒斥）。
            // [2026-08-11 13 v2] 13 演出接管：冻结引擎（不推进不结算），胜负由出兵口互攻判负写回
            if (battleField) {
                battleField.scene13Frozen = true;
                app.battleScene?.setFrozenBattle(battleField);   // 同上
                // 🔴 攻守优先取跟拍军团或带将领的军团，确保进入战术模式的主将与战略地图跟拍军团一致
                const att = attackers.find((u) => u.id === followedId && !!u.generalId)
                    ?? attackers.find((u) => !!u.generalId)
                    ?? attackers.find((u) => u.id === followedId)
                    ?? attackers[0];
                const def = defenders.find((u) => u.id === followedId && !!u.generalId)
                    ?? defenders.find((u) => !!u.generalId)
                    ?? defenders.find((u) => u.id === followedId)
                    ?? defenders[0];
                // 攻城战守方城等级：从 defenders 里找 city 单位读 type（读的是守城城的等级，不是守军军团的）
                const defEntity = (battleField.type === 'siege' || isNavalVsFortress)
                    ? (defenders.find((u) => u.unitType === 'city') ?? def)
                    : def;
                const defGeneralId = def?.generalId
                    ?? defEntity?.generalId
                    ?? defenders.find((u) => !!u.generalId)?.generalId
                    ?? defEntity?.getEntity?.()?._firstBattleDefenderGeneralId
                    ?? defEntity?.getEntity?.()?._siegeGarrisonGeneralId;
                const eventCategory2 = resolveEventBattleCategory([...attackers, ...defenders]);
                const navalParam2 = findNavalParamForBattle([...attackers, ...defenders], title ?? null);
                const classicHeroUnit2 = allUnits.find((u) => {
                    const ent = u.getEntity?.();
                    return ent && !ent.__quickBattleRandom && (ent.isFirstBattleHero === true || !!ent.classicBattleGeneralId || !!ent.classicBattleId);
                }) ?? null;
                const isEventNaval2 = eventCategory2
                    ? eventCategory2 === '海战'
                    : ((!isNavalVsFortress && !!navalParam2) || isNavalFleetBattle(attackers, defenders));
                if (att && def && isEventNaval2) {
                    // 🔴 [2026-11-16 主人定] 舰队对舰队或命中核定海战 → 海战场面（双方兵力含援军合计）
                    startNavalWar(
                        app,
                        { factionId: att.factionId, troops: attTroops, generalId: att.generalId, name: att.name, getEntity: () => att.getEntity?.() },
                        { factionId: def.factionId, troops: defTroops, generalId: defGeneralId, name: def.name, getEntity: () => def.getEntity?.() },
                        (winner, sv) => {
                            if (winner === 'draw') {
                                if (battleField.type === 'siege') battleField.forceScene13Draw(); else battleField.forceFieldDraw(sv);
                                return;
                            }
                            const finalWinner = battleField.getScriptedWinner() ?? winner;
                            battleField.forceScene13Result(finalWinner, finalWinner === 'attacker' ? sv.attacker : sv.defender);
                        },
                        `${battleField.id}|${app.timeSystem.getElapsedGameSeconds()}|${app.timeSystem.getYear()}`,
                        defenders.some((u) => u.id === followedId),
                        title ?? null,
                        resolveScene13HistoricalWinner(attackers, defenders, battleField.getScriptedWinner()),
                        t.center,
                        allIds,
                        navalParam2,
                        battleField.getScriptedWinner(),
                        (battleField as any)?.battleBriefing ?? null,
                        classicHeroUnit2,
                    );
                } else if (att && def) {
                    startScene13War(
                        app,
                        { factionId: att.factionId, troops: attTroops, generalId: att.generalId, unitType: att.unitType, getEntity: () => att.getEntity?.(), getPosition: () => att.getPosition() },
                        { factionId: def.factionId, troops: defTroops, generalId: defGeneralId, unitType: defEntity?.unitType, getEntity: () => defEntity?.getEntity?.(), getPosition: () => defEntity?.getPosition?.() ?? def.getPosition() },
                        (winner, sv) => {
                            // 🔴 [2026-09-12 主人报障「第一仗打完不动」] 剧本写死胜负，演出判负不得覆盖。
                            const scripted = battleField.getScriptedWinner();
                            if (winner === 'draw' && !scripted) {
                                battleField.forceScene13Draw();
                                return;
                            }
                            const finalWinner = scripted ?? (winner === 'draw' ? 'defender' : winner);
                            battleField.forceScene13Result(finalWinner, finalWinner === 'attacker' ? sv.attacker : sv.defender);
                        },
                        // 🔴 [2026-11-16 主人令「八环加成只作用在战略地图上的战斗，不用战术模式中作用，也不是历史模式中有用」]
                        //    战术模式不再接八环（getScene13PowerBonus：八环质量差 + 剧本胜方 1.45 保底），双方加成恒为 1；
                        //    战术胜负只看兵力、兵种属性、科技与六计（含历史模式与乱斗的六计效果倍率）。战略结算仍照用八环。
                        undefined,
                        t.center,
                        `${battleField.id}|${app.timeSystem.getElapsedGameSeconds()}|${app.timeSystem.getYear()}`,
                        isNavalVsFortress ? 'siege' : battleField.type,
                        eventCategory2 ? false : isNavalBattle,
                        defenders.some((u) => u.id === followedId),
                        title,
                        (battleField as any)?.battleBriefing ?? null,
                        resolveScene13HistoricalWinner(attackers, defenders, battleField.getScriptedWinner()),
                        classicHeroUnit2,
                        { attackers, defenders },
                    );
                }
            }
            app.battleScene?.enter(t.id);
        }
        const dur = battleField?.targetDuration ?? 17;
        try {
            app.combatUI.showRegional(
                attackers,
                defenders,
                attackerPortrait,
                defenderPortrait,
                title,
                description,
                isNarrative,
                dur,
                scale,
                battleField
            );
        } catch (err) {
            console.error('[GameApp] 战斗 UI 展示失败（战斗仍继续）:', err);
        }
    };

    app.combatSystem.onRegionalBattleEnd = (endedFields) => {
        const followedId = app.cameraFollowUI?.getFollowedArmyId()
            ?? app.playerHero?.getHostLegionId();
        if (!followedId || !app.combatUI.isRegionalVisible()) return;
        const oursEnded = endedFields.some((bf) => bf.hasParticipant(followedId));
        if (!oursEnded) return;
        const stillInNewBattle =
            app.combatSystem.getActiveBattleFields().some((bf) => !bf.isOver && !endedFields.includes(bf) && bf.hasParticipant(followedId))
            || app.combatSystem.getActiveBattles().some((b) => !b.isOver && (b.attacker.id === followedId || b.defender.id === followedId));
        if (stillInNewBattle) {
            app.combatUI.notifyRegionalBattlesEnded(endedFields);
            return;
        }
        if (!oursEnded) return;
        // [2026-08-11 战败停留] 跟拍军团战败/战斗结束：
        //   🔴 不立即 exit（那会先切回 ZOOM8 干等 5 秒——主人 2026-08-11 实锤不要）。
        //   改为：停演出但**保留最后一帧**（keepFrame：战场残局冻结在 13，尸体烙图仍在）
        //   + beginLingerAfterDefeat(5s)：5 秒内镜头留在 13 战场残局，到期 tick 统一 exit 回 zoom8；
        //   期间 CameraFollowUI 的延迟切换（FOLLOW_SWITCH_DELAY_MS）由 GameAppLoop 放行驱动，
        //   「停留 5 秒 → 直接切新军团」一气呵成。
        const battleScene = app.battleScene;
        app.scene13War?.beginLinger();   // 同上
        if (battleScene?.isActive?.()) {
            battleScene.beginLingerAfterDefeat(
                GameConfig.LEGION.FOLLOW_SWITCH_DELAY_MS
            );
        } else {
            battleScene?.exit();
        }
        app.combatUI.notifyRegionalBattlesEnded(endedFields);
    };

    app.combatSystem.onRegionalBattleReinforcement = (battleField, joinedUnit) => {
        const isStory = isStoryOrFirstBattleUnit(joinedUnit);
        returnParkedCameraIfPlayerFights(app, [joinedUnit.id], isStory);
        const followedId = app.cameraFollowUI?.getFollowedArmyId()
            ?? app.playerHero?.getHostLegionId();
        if (app.combatUI.isBoundToBattleField(battleField)) {
            app.combatUI.syncRegionalParticipantsFromBattleField(battleField);
        }
        if (!followedId || battleField.isOver || battleField.scene13Frozen) return;

        const attackers = battleField.getAttackerUnits();
        const defenders = battleField.getDefenderUnits();
        if (attackers.length === 0 || defenders.length === 0) return;

        // 🔴 [2026-10-30 主人报障「跟随军团攻 A 城（主力外出不进战术），A 城主力回援、双方都上万，应进战术模式」]
        //    原先只在「赶到的是跟随军团本身」时重判；敌方（或友方其它军团）援军赶到直接跳过，
        //    兵力合计早已过门槛也进不去。现在：跟随军团在这场仗里，任何一方来援都按合计兵力重判，
        //    过门槛才走开战入口进 13；没过门槛只同步面板、不重弹。
        if (joinedUnit.id !== followedId) {
            if (!battleField.hasParticipant(followedId)) return;
            const anyStory = isStory || attackers.some(isStoryOrFirstBattleUnit) || defenders.some(isStoryOrFirstBattleUnit);
            if (!tacticalModeOn(app) || !(anyStory || regionalMeetsScene13Gate(attackers, defenders))) return;
        }

        gameLog(
            'startup',
            `⚔️ [GameApp] Followed army joined battle as reinforcement - showing Combat UI`
        );

        const title = battleField.customTitle ?? (battleField.type === 'siege' ? (battleField.siegeCityId ? `${app.cityManager.getCity(battleField.siegeCityId)?.name ?? ''} 攻防战` : '攻城战') : `${app.cityManager.getFactionName(battleField.getAttackerFactionId())} 大战 ${app.cityManager.getFactionName(battleField.getDefenderFactionId())}`);
        // 中途赶到的跟随援军与开战时共用门槛、攻守侧判定及战术结算入口。
        app.combatSystem.onRegionalBattleStart?.(
            attackers,
            defenders,
            undefined,
            undefined,
            title,
            '',
            false,
            battleField
        );
    };
}

/** 武将技：绑定 LegionManager 与战术技 UI 闪光 */
export function wireGeneralSkillCombat(app: GameApp, legionManager: LegionManager): void {
    setGeneralSkillLegionManager(legionManager);
    setOnTacticalSkillTriggered((info) => {
        if (!app.combatUI.isRegionalVisible()) return;
        // 战略技只在大地图展示，不进战斗面板
        if (info.skillId?.startsWith('str_')) return;
        // 全图多战并行：异场技能事件不得上面板/进语音（曾借同名技能标签冒名顶替，把人名念成别场武将）
        if (!app.combatUI.isTacticalEventForBoundBattle(info)) return;
        app.combatUI.flashTacticalSkill(info.displayName, info.generalId, info.skillId);
        gameLog('battle', `✨ [CombatUI] 战术技展示: 【${info.displayName}】 (${info.generalId})`);
    });
}

/**
 * 调试面板「进入战术模式」开关当前是否打开：以面板上的勾选框为准。
 * 🔴 [2026-09-23] 面板刷新后复原勾选状态时会派发 change，但那时 window.game 可能还没挂上，
 *    app.tacticalModeEnabled 就停在默认 true —— 面板显示关、游戏里还是开（主人报「这个功能失效了」）。
 */
function tacticalModeOn(app: { tacticalModeEnabled?: boolean }): boolean {
    // 🔴 [2026-09-28 主人定「部署的程序只保留战略层面，战术用来做本地视频」]
    //    线上构建一律不进战术模式；战术层的城墙破损/倒塌动画（SUCAI_BUILDING 下 *_D25/_D50/_D75/_DESTR/_RUBBLE
    //    的 frames*.png，1337 个文件 / 3.07GB）已由 .vercelignore 排除，不上传。本地 dev 不受影响。
    if (import.meta.env.PROD) return false;
    const chk = typeof document !== 'undefined'
        ? document.getElementById('chk-tactical-mode') as HTMLInputElement | null : null;
    if (chk) app.tacticalModeEnabled = chk.checked;
    return !!app.tacticalModeEnabled;
}
