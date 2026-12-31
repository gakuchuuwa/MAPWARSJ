import { AssetLoader } from '../../core/AssetLoader';
import { fetchSpriteMeta } from '../../assets/spriteMeta';
import { perfDoctor } from '../../debug/PerfDoctor';
import { isQuickBattleMode } from '../../app/UnattendedStream';
import type { NavalFormationMode } from '../../types/CultureFormations';
import { FACTION_COMPOSITIONS } from '../../data/FactionCompositions';
import { SPRITE_PATHS } from '../../config/GameConfig';
import {LegionPhalanxStateManager} from './LegionPhalanxState';
import { LegionType } from '../../types/UnitTypes';
import { SpriteTinter, type TintedSprite } from '../../systems/tinting/SpriteTinter';
import {getCompositionTier, expandCompositionSlots} from '../../types/LegionComposition';
import { WAR_TYPES } from '../../data/WarTypes';
import type { FormationMode } from '../../types/CultureFormations';
import { commanderRowOf, FORMATION_ROW_COUNTS } from '../../types/LegionRowOrder';
import { getNavalShipDrawScale, getCultureNavalShip, getFactionCultureRegion, type NavalShipAssetId } from '../../types/NavalShipTiers';
import { getLegionNavalFleetRoster, type LegionNavalFleetRoster } from '../../data/LegionNavalFleets.generated';
import { needsSail, getSailDeltas, getSailPartDir, getSailPart as getSharedSailPart, DE_STYLE_TO_SAIL_GROUP, type SailGroup } from '../../data/NavalSails';
import { REGION_TO_DE_STYLE } from '../../systems/cityDeStyle';
import { gameLog } from '../../utils/GameLogger';
import { popCostOf } from '../../data/UnitPopCost';
import { OrientationSystem } from '../../core/OrientationSystem';
import { layoutColumn } from './columnMarchLayout';
import { SPRITE_BASE_H, STRATEGIC_SPACING_X, STRATEGIC_SPACING_Y } from '../../config/LegionSpacing';

/** 启动时不预载（S10DB 860+ 素材尚未部署），首次水战再按需加载 */
import { FIGURE_FADE_MS } from './LegionPhalanxState';
import { NavalPhalanxStateManager, NAVAL_FADE_ONLY_MS, shipCountForTroops, type NavalUnitState } from './NavalPhalanxState';
import { NavalWakeDrawer, type WakeProjection } from './NavalWakeDrawer';
import { drawShip, shipPixels, shipSprite, shipsBroken, type ShipSprite } from '../ships/ShipSprites';
import { drawWakes } from '../ships/ShipWakes';
import { fleetWeapons, shipMeters, type FleetShips } from '../ships/shipChoice';
import { FactionTintSystem } from '../../systems/tinting/FactionTintSystem';
import { audioManager } from '../../audio/AudioManager';

// 海战音效节流（模块级，避免每帧触发；仅跟拍军团实际发声）
//   箭声 1.2s / 炮声 2.6s 两条独立节流，错开后是「持续箭雨 + 偶发重炮」的层次，
//   同周期会糊成一片。落水声不独立触发：它必须跟在某一发炮之后（炮弹飞行 700ms 才落海），
//   自己定时播会变成「凭空落水」。
let lastNavalFireAt = 0;
let lastNavalCannonAt = 0;
/** 待播落水声的时刻（0 = 无待播）；由炮声排程，见 NAVAL_SPLASH_DELAY_MS */
let pendingNavalSplashAt = 0;
/** 上述三个计时器归属的军团 id —— 跟拍换船队立即清零，否则新船队会继承旧船队的节流相位 */
let navalSfxUnitId = '';

/** [2026-08-27 §② 划桨随速] 逐舰队连续划桨相位（帧单位）与上帧 tick：变速只影响后续推进，不跳帧 */
const navalOarPhase = new Map<string, number>();
const navalOarTick = new Map<string, number>();

/**
 * 阵亡动画整轮时长（ms）——DE 全帧素材（30~60 帧）按帧数动态摊在这段时间里播完，播完冻结末帧。
 *
 * 🔴 [2026-09-12 主人：「战败军团阵亡动画太快了，以前没这么快」] 取值唯一真源 =
 *    战术模式 13 的 `Scene13WarLayer.DEATH_ANIM`（3 秒）—— 主人当天已经把 13 从
 *    8帧/6fps(≈1.33s) 放慢到 3s，理由原话是「倒下太快」。
 *    而 2026-09-11 那版「对齐 zoom13」写死的 1333 是 13 的**旧**值，改完 13 之后没跟着走，
 *    于是战略地图的阵亡比战术模式快了 2.26 倍。两处必须同源，改 13 的时候记得一起改。
 *    S10DB 8 帧老素材不走这条（保持 150ms/帧，与 2026-09-11 之前完全一致）。
 */
const DEATH_ANIM_TOTAL_MS = 3000;

/** 炮响 → 炮弹落水的间隔（ms），按 DE 里炮弹的飞行观感取值 */
const NAVAL_SPLASH_DELAY_MS = 700;
/** 每发炮打空（播落水声）的概率：全中显得没有落点、全空显得没打中，取一半 */
const NAVAL_SPLASH_CHANCE = 0.5;

/**
 * 🔴 [2026-09-04 主人定] 非双将不进入海战模式：查 unitId 所在战斗是否攻守双方都有武将（双将战）。
 * 与 GlobalUnitRenderer.isDualGeneralBattle / getNavalFieldBattlePose 的闸门同口径。
 * 开火音效必须跟着对射演出一起关掉，否则出现「声音开炮、画面不开炮」。
 */
function isDualGeneralNavalBattle(unitId: string): boolean {
    if (!unitId) return false;
    const fields: any[] = (window as any).game?.combatSystem?.getActiveBattleFields?.() ?? [];
    for (const f of fields) {
        if (!f || f.isOver) continue;
        const units = [...(f.getAttackerUnits?.() ?? []), ...(f.getDefenderUnits?.() ?? [])];
        if (!units.some((u: any) => u?.id === unitId)) continue;
        return !!f.bothSidesHaveGeneral?.();
    }
    return false;
}

/**
 * 🔴 [2026-08-31 开机长任务风暴] 启动**只**预载这两个兜底兵种，其余全部按需加载。
 *
 * 实测证据（PerfDoctor churn 计数器）：开机把 UNIT_ASSETS 里 300 多个兵种全量解码，
 * 每个都要走抠绿（`getImageData` + 逐像素 + `toDataURL`），而其中 **144 个装完就被淘汰、
 * 全程没被用过一次**（`evicts:144 / reAdds:0`）—— 一多半是纯白干，
 * 却贡献了开机那批 600 次 / 合计 160 秒、最长 4.8 秒的长任务。
 *
 * 为什么能安全改成懒加载：绘制入口有完整兜底链
 * （`unitAssetsId → legionType → mixed → light_infantry`），
 * 且缺哪个就 `ensureUnitTypeLoading` 后台补载、当帧先用兜底集顶着，**不会画空白**。
 * 这两个键是兜底链的终点，必须常驻，否则会走到 `Rendering Aborted`。
 *
 * 代价：某兵种**首次**出现的一两秒内用兜底贴图，之后自动换成正确的。
 */
const EAGER_BOOT_UNIT_IDS = new Set(['mixed', 'light_infantry']);

/** 随军的乱入者：站哪一排（0 前 / 1 中 / 2 后 / 3 主将队），怎么画 */
export interface LegionRider { row: number; draw(x: number, y: number, dir: number): void }

export type PhalanxAnimState = 'IDLE' | 'MOVE' | 'ATTACK' | 'DAMAGE' | 'DEATH';

/** 库中 18 艘拥有完整 16 向 move 划桨/动效动画的战船（其余 28 艘为 1 帧静态中世纪帆船/木筏） */
const NAVAL_OARED_ANIMATED_SHIPS = new Set([
    'BIREME', 'CANOE', 'CATAPULT_SHIP', 'DRAGON_SHIP', 'DREKI', 'DROMON',
    'ELITE_LEMBOS', 'ELITE_TURTLE_SHIP', 'HEAVY_LEMBOS', 'HERO_ARTEMISIA',
    'HERO_THEMISTOCLES', 'LEMBOS', 'LEVIATHAN', 'LOU_CHUAN', 'MONOREME',
    'ONAGER_SHIP', 'TRIREME', 'TURTLE_SHIP', 'WAR_LEMBOS',
    // 2026-10-19 主人令：英雄·李舜臣旗舰（龟船高级 16 向图）登记为划桨动效船
    'HERO_ADMIRALYISUNSHIN',
    // 2026-10-19 补全：英雄·尼阿库斯旗舰（马其顿旗舰 16 向 30 帧划桨图）
    'SHP_FLAGSHIP', 'HERO_FLAGSHIPOFNEARCHOS', 'hero_flagshipofnearchos',
]);

/**
 * 七阵型 9 格 + 第 10 格主将队。
 * 🔴 [2026-11-04 主人令「战略地图上主将和阵型的位置请和战术一致。主将在2档之间。」]
 * 站哪一排由 `commanderRowOf`（types/LegionRowOrder，战术 COMMANDER_CELL 同读）定：「2 档」那一排的两队正中；
 * 方阵 3-3-3 无 2 档排 → r=-1 前排正中再往前（全阵矛头）。
 * 🔴 [2026-12-31 主人「没有做很好的间距安排」] 出主将队时，那一排的两队向两边让开，左右各离主将一个格位；
 * 不出主将队（9 队）保持原位，免得正中空一块。
 */
function withCommanderCell(mode: FormationMode, body: readonly { r: number; c: number }[]) {
    const r = commanderRowOf(mode);
    const pair = body.filter((p) => p.r === r);
    const c = pair.length ? pair.reduce((sum, p) => sum + p.c, 0) / pair.length : 0;
    const spread = body.map((p) => (p.r === r ? { r, c: c + Math.sign(p.c - c) * Math.max(1, Math.abs(p.c - c)) } : p));
    return { bare: body, led: [...spread, { r, c }] as readonly { r: number; c: number }[] };
}

export class LegionPhalanxDrawer {

    /** 骑兵格位内部小三角（6 人 1+2+3）：denseFront 时每个骑兵编队内部展开成楔形。
     *  2026-08-09 主人定，本次阵型重构**不动**（只改主阵 9 格位排布，编队内部保持 6 人小三角）。 */
    private static readonly TRIANGLE_LAYOUT = [
        { r: 0, c: 0 },
        { r: 1, c: -1 }, { r: 1, c: 1 },
        { r: 2, c: -2 }, { r: 2, c: 0 }, { r: 2, c: 2 },
    ] as const;

    /** 主阵·三角 2+3+4（9 格位）：尖端 2 在前（排 0），中 3，底边 4（排 2）。
     *  c 为横向偏移（半格步），r 为纵深排（0=最前）。2026-08-15 主人定：1-2-3 → 2+3+4。 */
    private static readonly TRIANGLE_9_LAYOUT = withCommanderCell('triangle', [
        { r: 0, c: -0.5 }, { r: 0, c: 0.5 },
        { r: 1, c: -1 }, { r: 1, c: 0 }, { r: 1, c: 1 },
        { r: 2, c: -1.5 }, { r: 2, c: -0.5 }, { r: 2, c: 0.5 }, { r: 2, c: 1.5 },
    ]);

    /** 主阵·雁行 4+3+2（9 格位）：宽面 4 顶前（排 0），中 3，后收 2（排 2）。
     *  2026-08-15 主人定：新增雁行阵（远程为主的两翼展开）。 */
    private static readonly ECHELON_9_LAYOUT = withCommanderCell('echelon', [
        { r: 0, c: -1.5 }, { r: 0, c: -0.5 }, { r: 0, c: 0.5 }, { r: 0, c: 1.5 },
        { r: 1, c: -1 }, { r: 1, c: 0 }, { r: 1, c: 1 },
        { r: 2, c: -0.5 }, { r: 2, c: 0.5 },
    ]);

    /** 主阵·鱼鳞 3+4+2（9 格位）：前排 3（排 0），中阔鳞叠 4（排 1），后收尾 2（排 2）。
     *  2026-08-18 主人定：鱼鳞阵升级为 3-4-2（前抵·鳞叠·尾收），前中后交错，后排2与前排3两翼对齐。 */
    private static readonly FISH_SCALE_9_LAYOUT = withCommanderCell('fish_scale', [
        { r: 0, c: -1 }, { r: 0, c: 0 }, { r: 0, c: 1 },
        { r: 1, c: -1.5 }, { r: 1, c: -0.5 }, { r: 1, c: 0.5 }, { r: 1, c: 1.5 },
        { r: 2, c: -1 }, { r: 2, c: 1 },
    ]);

    /** 主阵·鹤翼 2+4+3（9 格位）：前锋 2 引敌（排 0），中排两翼展开 4（排 1），后排中军托底 3（排 2）。
     *  2026-08-18 主人定：新增鹤翼阵（双锋引敌·两翼合围），前中后交错，双锋与后排两翼对齐。 */
    private static readonly CRANE_WING_9_LAYOUT = withCommanderCell('crane_wing', [
        { r: 0, c: -1 }, { r: 0, c: 1 },
        { r: 1, c: -1.5 }, { r: 1, c: -0.5 }, { r: 1, c: 0.5 }, { r: 1, c: 1.5 },
        { r: 2, c: -1 }, { r: 2, c: 0 }, { r: 2, c: 1 },
    ]);

    /** 主阵·方阵 3+3+3（9 格位）：前排 3（排 0），中排 3（排 1），后排 3（排 2）。
     *  2026-08-18 主人定：新增方阵（九宫等边·坚若磐石）。 */
    private static readonly SQUARE_9_LAYOUT = withCommanderCell('square', [
        { r: 0, c: -1 }, { r: 0, c: 0 }, { r: 0, c: 1 },
        { r: 1, c: -1 }, { r: 1, c: 0 }, { r: 1, c: 1 },
        { r: 2, c: -1 }, { r: 2, c: 0 }, { r: 2, c: 1 },
    ]);

    /** 主阵·偃月 3+2+4（9 格位）：前排 3（排 0），中窄 2（排 1），后排决胜 4（排 2）。
     *  2026-08-20 主人定：新增偃月阵（前阻中虚·后发制人）。 */
    private static readonly CRESCENT_9_LAYOUT = withCommanderCell('crescent', [
        { r: 0, c: -1 }, { r: 0, c: 0 }, { r: 0, c: 1 },
        { r: 1, c: -0.5 }, { r: 1, c: 0.5 },
        { r: 2, c: -1.5 }, { r: 2, c: -0.5 }, { r: 2, c: 0.5 }, { r: 2, c: 1.5 },
    ]);

    /** 主阵·衡轭 4+2+3（9 格位）：前排横推 4（排 0），中窄 2（排 1），后排托底 3（排 2）。
     *  2026-08-20 主人定：新增衡轭阵（前宽后稳·前线硬碰）。 */
    private static readonly BALANCE_YOKE_9_LAYOUT = withCommanderCell('balance_yoke', [
        { r: 0, c: -1.5 }, { r: 0, c: -0.5 }, { r: 0, c: 0.5 }, { r: 0, c: 1.5 },
        { r: 1, c: -0.5 }, { r: 1, c: 0.5 },
        { r: 2, c: -1 }, { r: 2, c: 0 }, { r: 2, c: 1 },
    ]);

    private static readonly PURE_CAVALRY_LEGION_TYPES: LegionType[] = ['cavalry', 'archer_cavalry'];

    private static readonly STRATEGIC_DE_UNIT_REPLACEMENTS: Readonly<Record<string, string>> = {
        mixed: 'militia',
        huaxia_infantry: 'spearman',
        huaxia_mixed: 'spearman',
        huaxia_cavalry: 'light_cavalry',
        huihui_cavalry: 'cav_archer',
        huihui_mixed: 'spearman',
        zhonghua_infantry: 'spearman',
        tianchao_infantry: 'spearman',
        zhonghua_mixed: 'spearman',
        song_infantry: 'longswordsman',
        shu_infantry: 'longswordsman',
        zhou_infantry: 'spearman',
        yue_infantry: 'longswordsman',
        e_infantry: 'jian_swordsman',
        zhonghua_cavalry: 'light_cavalry',
        chaoxian_cavalry: 'light_cavalry',
        liang_cavalry: 'steppe_lancer',
        wei_cavalry: 'knight',
        tujue_cavalry: 'steppe_lancer',
        tian_cavalry: 'knight',
        xiyu_cavalry: 'light_cavalry',
        crossbow: 'crossbowman',
        ballista: 'scorpion',
        light_infantry: 'militia',
        heavy_infantry: 'longswordsman',
        shield: 'jian_swordsman',
        spear: 'spearman',
        axe: 'norse_warrior',
        armored: 'champion',
        lancer: 'light_cavalry',
        heavy_cavalry: 'knight',
        general_cavalry: 'cavalier',
        horse_archer: 'cav_archer',
        elephant: 'war_elephant',
    };

    public static resolveStrategicDEUnitType(unitType: string): string {
        return this.STRATEGIC_DE_UNIT_REPLACEMENTS[unitType] ?? unitType;
    }

    /**
     * [2026-08-09 13场景阵型] 步兵类型判定：是否展开为 4×2 小阵。
     * 与 UnitAssets.ts / CultureFormations.ts 的步兵分类一致
     * （light_infantry/heavy_infantry/shield/spear/armored/axe + 华夏步兵）。
     * 骑兵（lancer/heavy_cavalry/general_cavalry/horse_archer/huihui_cavalry）、
     * 远程（archer/crossbow/ballista）、象兵（elephant）不是步兵，保持单格。
     */
    private static readonly INFANTRY_TYPES: ReadonlySet<string> = new Set([
        'light_infantry',
        'heavy_infantry',
        'shield',
        'spear',
        'armored',
        'axe',
        'huaxia_infantry',
    ]);

    private static isInfantryType(type: string): boolean {
        return LegionPhalanxDrawer.INFANTRY_TYPES.has(type);
    }

    /**
     * [2026-08-16 DE 骑兵识别] DE 兵种（AoE2 DE SLD 素材）的骑兵类型集合。
     * 旧判定只认 cavalry 后缀 / lancer / horse_archer，DE 骑兵名（kipchak/mangudai/cav_archer 等）
     * 全漏判 → 被当成步兵（方阵 / 步兵颠簸 / 不冲锋）。此集合补齐 DE 骑兵识别。
     * 注意：与 LegionComposition.getDefaultScaleForUnitType（scale 1.2）**故意不同源**——
     * 1.2 是 S10DB 素材补偿，DE 素材用自身 sz/hotspot，scale 保持 1.0 不动；这里只管阵型/冲锋/微动作的骑兵识别。
     */
    private static readonly DE_CAVALRY_TYPES: ReadonlySet<string> = new Set([
        'hei_kuang', 'iron_pagoda', 'kipchak', 'cav_archer', 'cav_archer_heavy',
        'tarkan', 'elite_tarkan', 'steppe_lancer', 'xianbei_raider',
        'tiger_rider', 'arambai', 'mangudai', 'keshik', 'boyar', 'savar',
        'elite_kipchak', 'camel_heavy', 'elite_steppe_lancer', 'paladin', 'coustillier',
        'hei_kuang_heavy', 'mangudai_elite', 'steppe_horse_archer',
        'mounted_crossbowman', 'mounted_crossbowman_heavy', 'khan', 'mounted_samurai',
    ]);

    /**
     * [2026-08-09 13场景阵型] 骑兵类型判定：是否展开为 1-2-3 六人小三角。
     * 旧 S10DB 骑兵（lancer/heavy_cavalry/general_cavalry/horse_archer/huihui_cavalry + 任何含 cavalry 的兵种）
     * + DE 骑兵（DE_CAVALRY_TYPES）。
     * public：GlobalUnitRenderer 的编队判定（视觉框收缩系数）也用它，两处必须同源。
     */
    /**
     * 取死亡帧；素材没有 death 动作时回退到 idle。
     * 🔴 [2026-09-01] DE 船只素材 41 套里有 28 套**没有 death 动作**（`npm run naval:sprite-audit`
     *    会列出来）。原来直接 `currentSet.DEATH[dir]` 取到 undefined → 整格跳过绘制 →
     *    船在阵亡那一刻**凭空消失**，没有下沉过程。
     *    回退时必须**连 animState 一起退回 IDLE**：动态帧框（_meta.json 的 fw/帧数）是按
     *    动作分别记的，拿 DEATH 的参数去切 IDLE 的雪碧图会切出错位的半张图。
     */
    private static pickDeathFrame(
        set: { DEATH: HTMLImageElement[]; IDLE: HTMLImageElement[] },
        dir: number,
    ): { sprite: HTMLImageElement | undefined; state: PhalanxAnimState } {
        const death = set.DEATH?.[dir] || set.DEATH?.[0];
        if (death) return { sprite: death, state: 'DEATH' };
        return { sprite: set.IDLE?.[dir] || set.IDLE?.[0], state: 'IDLE' };
    }

    public static isCavalryType(type: string): boolean {
        return (
            type === 'lancer' ||
            type === 'heavy_cavalry' ||
            type === 'general_cavalry' ||
            type === 'horse_archer' ||
            type === 'huihui_cavalry' ||
            type.includes('cavalry') ||
            LegionPhalanxDrawer.DE_CAVALRY_TYPES.has(type)
        );
    }

    /**
     * [2026-08-09 13场景阵型] 远程类型判定：是否展开为远程方阵。
     * archer（弓兵）/ crossbow（弩兵）。床弩 ballista 已划入攻城类（主人 2026-08-09 定）。
     * public：GlobalUnitRenderer 的后排射击判定也用它（两处必须同源）。
     */
    public static isRangedType(type: string): boolean {
        return type === 'archer' || type === 'crossbow';
    }

    /**
     * [2026-08-09 13场景阵型] 攻城类型判定：是否展开为 2×2 四人小阵。
     * 主人 2026-08-09 定：象兵/床弩/冲车/井阑/投石均属攻城类。
     * 在槽位数据中实际出现的是 elephant（象兵）与 ballista（床弩兵，拉丁蝎子弩）；
     * 冲车/井阑/投石那套独立器械系统已于 2026-09-09 整套删除（素材是三国志10 的，已随素材一起清）。
     */
    private static isSiegeType(type: string): boolean {
        // 🔴 [2026-08-18 修·主人报「双轮战车的阵型不对」]
        //    原来只认老 S10DB 的 'elephant' / 'ballista' 两个键，于是**七种战车与全部 DE 战象
        //    一个分类都不命中**（不含 'cavalry'、不在 DE_CAVALRY_TYPES、不是 archer/crossbow、
        //    不在 INFANTRY_TYPES）→ 落到「未知兵种」兜底，被按步兵的 5×2 交错方阵展开。
        //    车马象这种大家伙挤成步兵棋盘格，就是主人看到的「阵型不对」。
        //
        //    判据改用**占人口**（popCostOf > 1），与 13 战斗那边同源（src/data/UnitPopCost.ts）：
        //    象 2 / 战车 3.75~5 / 火炮攻城 3 —— 一次覆盖，将来加新大型单位自动生效，不用再维护名单。
        //    攻城类走的是「1×4 一字横排」（主人 2026-08-10 定「把大象排成一排」），车正该走这条。
        return type === 'elephant' || type === 'ballista' || popCostOf(type) > 1;
    }

    /** S10DB 多数步兵/弩弓条带行高 64px；长枪、骑兵条带为 84px。绘制时按 64 归一化，避免同 scale 下 84px 素材显小。 */
    private static readonly S10DB_REF_FRAME_H = 64;

    /** 战略地图方阵的尺寸与间距参数：唯一标准见 src/config/LegionSpacing.ts */

    /**
     * [2026-08-09 接触距离] 各类编队的**横向占位宽度**（单位：单兵宽，含两端各半个精灵）。
     * 与四支展开分支的子间距一一对应，改子间距务必同步改这里：
     *   步兵 4×2 交错 = 3.5 列 × 0.75 + 1 = 3.625  ← 最宽，格位间距按它定
     *   骑兵 1-2-3    = 4 × 0.64 × 0.7 + 1 ≈ 2.79
     *   远程 3×3      = 2 × 0.75 + 1 = 2.50
     *   攻城 2×2      = 1 × 1.20 + 1 = 2.20
     * 用途：**并肩让位**（squadEngagePoint 侧移一个编队宽）。
     * 🔴 2026-08-10 起不再用于接触距离 —— 接触距离改由 getSquadSupportRadius 按**真实外框形状**
     *    （步兵长方形 / 骑兵三角形）沿接敌方向算。用宽度当接触距离会让步兵停在两个多编队
     *    深度之外（主人实锤「步兵隔着一大段距离」），用纵深又只是换一个标量近似，都不对。
     */
    public static getSquadWidthFactor(type: string): number {
        // [2026-08-10 5×2 交错方阵] 步兵/远程统一 5 列交错：并集 = 4.5×0.75 + 1 = 4.375
        if (this.isInfantryType(type)) return 4.375;
        if (this.isCavalryType(type)) return 2.79;
        if (this.isRangedType(type)) return 4.375;
        if (this.isSiegeType(type)) return 3.25; // 攻城 1×4 = 3 × 0.75 + 1（2026-08-10 一排同步，原 2×2 = 2.20 已废弃）
        return 3.625; // 未知兵种按最宽算，宁可留缝也不穿模
    }

    /**
     * [2026-08-10 调试可视化] 画编队外框（DEV 专用，生产剥离）：旋转矩形 = 编队占位
     * （宽 = getSquadWidthFactor×单兵宽，深 = 纵深 factor×单兵高），红短线 = 编队朝向。
     * 供主人直观核对编队间距 / 接触线 / 「隔空」到底隔多远。仅 denseFront(13) 下由 draw 调用，
     * 攻方与守军（renderSiegeDefenders 也走 draw）自动全覆盖。
     */
    public static debugDrawSquadBox(
        ctx: CanvasRenderingContext2D,
        cx: number,
        cy: number,
        direction: number,
        dw: number,
        dh: number,
        type: string,
    ): void {
        // [2026-08-10 主人定] 外框要比编队本身小（交战判定框语义）——占位矩形收进编队
        // 视觉内。骑兵是 1-2-3 三角阵、矩形框四角空，观感框特大 → 骑兵单独再缩（主人
        // 2026-08-10「把骑兵边框再次缩小」）。**判定与视觉同源**（squadContactDistance
        // 用同一组系数），框相切 = 判定碰到 = 开战（主人：「边框碰到才能开战」）。
        const SHRINK = this.isCavalryType(type) ? 0.55 : 0.70;
        const w = dw * LegionPhalanxDrawer.getSquadWidthFactor(type) * SHRINK;
        let depth: number;
        // [2026-08-10 5×2 十人方阵] 步兵/远程 2 排：深度 = 1×0.4 + 1 = 1.4 兵高
        if (this.isInfantryType(type)) depth = 1.40;
        else if (this.isCavalryType(type)) depth = 2.20;
        else if (this.isRangedType(type)) depth = 1.40;
        else if (this.isSiegeType(type)) depth = 1.00; // 攻城 1×4 单排深 = 1 精灵高（2026-08-10 一排同步）
        else depth = 1.50;
        const h = dh * depth * SHRINK;
        const angle = (direction + 1) * Math.PI / 4;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.strokeStyle = 'rgba(0, 230, 255, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-w / 2, -h / 2, w, h);
        ctx.restore();
    }

    /**
     * [2026-08-10 接触距离] 各类编队的**纵深占位**（单位：单兵**高**，含两端各半个精灵）。
     * 两队正面对撞时，挨上的是双方的前排 —— 中心距 = (己方纵深 + 敌方纵深) / 2 × 单兵高，
     * 与横向宽度无关。数值由四支展开分支的 localY 跨度反算，改子间距务必同步改这里：
     *   步兵 4×2   localY=(sr-0.5)×dh×0.50, sr∈{0,1} → 1×0.50+1 = 1.50
     *   骑兵 1-2-3 localY=(r-1.0)×dh×0.60, r∈{0,1,2} → 2×0.60+1 = 2.20
     *   远程 3×3   localY=(sr-1.0)×dh×0.50, sr∈{0,1,2} → 2×0.50+1 = 2.00 ← 最深，格位纵距按它定
     *   攻城 2×2   localY=(sr-0.5)×dh×0.80, sr∈{0,1} → 1×0.80+1 = 1.80
     * 单兵高从格位纵距反解：unitH = sp.y / (2.00 × 1.10)（与 computeDenseSpacing 同一套常数）。
     */
    /**
     * [2026-08-10 编队外框·主人定稿] 编队外框沿某方向的「支撑半径」——
     * 从编队中心出发、沿 dl 方向走到外框边缘的距离（凸集支撑函数）。
     *
     * 外框形状：**步兵/远程/攻城 = 长方形，骑兵 = 三角形（尖端朝前）**，与各自的
     * 子兵展开一一对应。两个编队「外框刚好贴上」的中心距 =
     *     支撑半径_我(d) + 支撑半径_敌(−d)      （d = 我 → 敌 的单位方向）
     * 这比旧的「一个标量停止距离」准得多：编队是扁的/尖的，从正面压上来和从侧面
     * 包过来，该停的距离本就不同，标量做不到（旧写法步兵一律停在最宽的 3.625 外）。
     *
     * 数学：外框 = 子兵中心点的凸包 ⊕ 单个精灵矩形（Minkowski 和），
     * 而凸集的支撑函数可加，所以直接把两段支撑相加即可：
     *   点阵凸包：矩形阵 = halfSpanX|dx| + halfSpanY|dy|；三角阵 = 三顶点投影取最大
     *   精灵矩形：(dw/2)|dx| + (dh/2)|dy|
     *
     * 各阵的点阵半跨（与四支展开分支的子间距逐项对应，改子间距务必同步改这里）：
     *   步兵 4×2   x ±1.75×0.75 = ±1.3125 dw   y ±0.5×0.50 = ±0.25 dh
     *   远程 3×3   x ±1.0 ×0.75 = ±0.75   dw   y ±1.0×0.50 = ±0.50 dh
     *   攻城 2×2   x ±0.5 ×1.20 = ±0.60   dw   y ±0.5×0.80 = ±0.40 dh
     *   骑兵三角   顶点 (0,−0.35dh) / (±2×0.32×0.7 dw, +0.35dh) = (±0.448dw, +0.35dh)
     * 校验：加回一个精灵后总宽 = 3.625/1.896/2.50/2.20 兵宽（与 getSquadWidthFactor 一致），
     *       总深 = 1.50/1.70/2.00/1.80 兵高。
     *
     * @param dlx,dly 单位方向，**编队本地坐标**（+x = 阵型横向，+y = 阵型纵深/后方）
     * @param dw,dh   单兵渲染宽 / 高（像素）
     */
    public static getSquadSupportRadius(
        type: string,
        dlx: number,
        dly: number,
        dw: number,
        dh: number,
    ): number {
        // [2026-08-10 据点编队] 城图（据点）＝守方一个不可动的编队：外框 = 城图矩形本体，
        // dw/dh 由发布方传城图全宽/全高（halfW×2 / halfH×2），支撑半径 = 矩形方向投影。
        // 城图不可缩（本体），无精灵加成段。
        if (type === 'city') {
            return (dw / 2) * Math.abs(dlx) + (dh / 2) * Math.abs(dly);
        }
        // 单个精灵那一段（所有兵种共用）
        const sprite = (dw / 2) * Math.abs(dlx) + (dh / 2) * Math.abs(dly);

        if (this.isCavalryType(type)) {
            // 三角形：尖端 (0,−0.60dh) 在前，底边两角 (±0.896dw, +0.60dh)
            const tipY = -0.60 * dh;
            const baseX = 0.896 * dw;
            const baseY = 0.60 * dh;
            const hull = Math.max(tipY * dly, baseX * Math.abs(dlx) + baseY * dly);
            return hull + sprite;
        }

        let halfX: number;
        let halfY: number;
        // [2026-08-10 5×2 交错方阵] 步兵/远程统一 5 列 2 排交错：halfX = 2.25×0.75 列距半跨、
        // halfY = 0.5×0.4 排距半跨
        if (this.isInfantryType(type)) { halfX = 1.6875 * dw; halfY = 0.20 * dh; }
        else if (this.isRangedType(type)) { halfX = 1.6875 * dw; halfY = 0.20 * dh; }
        else if (this.isSiegeType(type)) { halfX = 1.125 * dw; halfY = 0; } // 1×4 单排：1.5×0.75 / 无纵深（2026-08-10 一排同步）
        else { halfX = 1.3125 * dw; halfY = 0.25 * dh; } // 未知按步兵（最宽）
        return halfX * Math.abs(dlx) + halfY * Math.abs(dly) + sprite;
    }


    /**
     * 密集编队（zoom13 战斗场景）的 3×3 格位间距 —— 唯一实现，draw() 与外部对齐都走这里。
     *
     * 格位间距必须由「单兵实际绘制尺寸」推导，不能用估计常数：
     *   dw = DENSE_SPRITE_BASE_H * scale * slotScale * (frameH / S10DB_REF_FRAME_H) * (frameW / frameH)
     * 编队占位需含两端各半个精灵，不能只算中心点跨度：
     *   步兵 4×2 交错 横向 3.5×0.75+1 = 3.625 兵宽 ← 最宽
     *   远程 3×3      纵深 2×0.50+1  = 2.00 兵高 ← 最深
     */
    private static computeDenseSpacing(
        refSprite: HTMLImageElement,
        refTotalFrames: number,
        scale: number,
        cultureScales: number[] | null,
    ): { x: number; y: number } {
        // 13 场景专用基准，与 draw() 循环内 denseFront 分支的 baseHeight 一致。
        // 🔴 别改名成 SPRITE_BASE_H —— 那是战略地图的导入常量，13 不跟战略地图联动。
        const DENSE_SPRITE_BASE_H = 60;
        // [2026-08-10 修·编队挤团] 5×2 交错方阵并集宽 = 4.5 列距 + 两端半兵 = 4.375 兵宽
        // （与 getSquadWidthFactor 步兵同源）。原 3.625 是 4×2 时代旧值 → 编队实际宽 > 格距
        // → 相邻编队横向压叠（主人实锤「一上来就重叠/挤成一团」）。
        const INFANTRY_SPAN_W = 4.375; // 最宽编队（步兵/远程 5×2 交错）横向占位（兵宽）
        // [2026-08-10 修·出场交叉] 格距参考素材是 64px，但中排重骑素材是 84px；
        // 骑兵阵深实际需 2.20×84/64 = 2.8875 个参考兵高。旧 2.00 不足，导致同一军团
        // 中排骑兵刚出场就侵入前后排（主人连续实锤「一出来两军就交叉」）。
        // 🔴 2026-08-16 随骑兵三角间距 0.35→0.60 同步放大（骑兵阵深 1.70→2.20）。
        const DEEPEST_SPAN_H = 2.90;   // 向上取整覆盖 84px 骑兵真实阵深
        const GAP = 1.10;              // 编队之间留 10% 缝

        const refFrameW = refSprite.width / refTotalFrames;
        const refFrameH = refSprite.height;
        const maxSlotScale = cultureScales && cultureScales.length
            ? Math.max(...cultureScales)
            : 1;
        const unitH = DENSE_SPRITE_BASE_H * scale * maxSlotScale
            * (refFrameH / LegionPhalanxDrawer.S10DB_REF_FRAME_H);
        const unitW = unitH * (refFrameW / refFrameH);

        return { x: unitW * INFANTRY_SPAN_W * GAP, y: unitH * DEEPEST_SPAN_H * GAP };
    }

    /**
     * 供外部（攻城团锚点等）对齐 3×3 格位用：按与 draw() 同一套资源解析算出密集格位间距。
     * 资源未就绪返回 null —— 调用方应退回原行为，不要自己猜数值。
     */
    public static getDenseSquadSpacing(
        unitAssetsId: string,
        legionType: string,
        direction: number,
        scale: number,
        cultureScales: number[] | null,
    ): { x: number; y: number } | null {
        const assets = this.unitSpriteCache.get(unitAssetsId)
            ?? this.unitSpriteCache.get(legionType)
            ?? this.unitSpriteCache.get('swordsman')
            ?? this.unitSpriteCache.get('spearman');
        if (!assets) return null;
        // LRU 打点：谁最近被画过，谁就不该被淘汰（见 evictUnitSprites）
        LegionPhalanxDrawer.spriteLastUsed.set(unitAssetsId, performance.now());
        const refSprite = assets.IDLE[direction] || assets.IDLE[0];
        if (!refSprite) return null;
        return this.computeDenseSpacing(
            refSprite, this.getFrameCount(refSprite), scale, cultureScales,
        );
    }

    // [DYNAMIC ASSET SYSTEM]
    // Key: unitAssetId (e.g. 'huaxia_infantry') -> Local Sprite Cache
    private static unitSpriteCache: Map<string, {
        MOVE: HTMLImageElement[],
        ATTACK: HTMLImageElement[],
        IDLE: HTMLImageElement[],
        DAMAGE: HTMLImageElement[],
        DEATH: HTMLImageElement[],
        /**
         * AoE2 DE 动态帧框元数据（有此项 = 走 hotspot 对齐渲染；无此项 = S10DB 正方形帧）。
         * 键 = cacheEntry 字段名（MOVE/ATTACK/IDLE/DAMAGE/DEATH/SHOOT/CHARGE），
         * 值 = { frames: 帧数, dirs: { [dir]: { fw, fh, hx, hy } } }，
         * fw/fh = 该动作该方向 box 尺寸，hx/hy = hotspot(canvas中心) 在 box 里的位置。
         */
        dyn?: Record<string, { frames: number; dirs: Record<string, { fw: number; fh: number; hx: number; hy: number }> }>;
        SECONDARY?: {
            MOVE: HTMLImageElement[],
            ATTACK: HTMLImageElement[],
            IDLE: HTMLImageElement[],
            DAMAGE: HTMLImageElement[],
            DEATH: HTMLImageElement[],
            SHOOT: HTMLImageElement[]
        },
        TERTIARY?: {
            MOVE: HTMLImageElement[],
            ATTACK: HTMLImageElement[],
            IDLE: HTMLImageElement[],
            DAMAGE: HTMLImageElement[],
            DEATH: HTMLImageElement[],
            SHOOT: HTMLImageElement[]
        }
    }> = new Map();

    /** AoE2 DE 元数据缓存（目录 → dyn，键 = cacheEntry 字段名） */
    private static dynMetaCache: Map<string, Record<string, { frames: number; dirs: Record<string, { fw: number; fh: number; hx: number; hy: number }> }>> = new Map();

    /**
     * 读 AoE2 DE 素材的 `_meta.json`（帧数 + 每方向 box 尺寸/hotspot 偏移），映射到 cacheEntry 字段名。
     * null = 这个目录没有帧框表；重试后仍读不到会抛错（见 fetchSpriteMeta）。
     */
    private static async loadDynMeta(dir: string): Promise<Record<string, { frames: number; dirs16?: boolean; dirs: Record<string, { fw: number; fh: number; hx: number; hy: number }> }> | null> {
        const cached = this.dynMetaCache.get(dir);
        if (cached) return cached;
        const meta: any = await fetchSpriteMeta(dir);
        if (!meta) return null;
        const dyn: Record<string, { frames: number; dirs16?: boolean; dirs: Record<string, { fw: number; fh: number; hx: number; hy: number }> }> = {};
        // 🔴 [2026-08-20] DE 战船等素材是 **16 向**（_meta.json 顶层 dirs16:true，键 0..15），
        //    而 UnitAssets 只采样偶数向（0,2,..,14）当作游戏的 8 向。元数据必须按 direction*2 查，
        //    否则 fw/fh/hotspot 全取错 → 战船被竖直切掉一半（主人实锤）。标志位在此保留，勿再丢。
        const dirs16 = meta.dirs16 === true;
        // _meta.json 的 action 键 → cacheEntry 字段名；DAMAGE/SHOOT/CHARGE 复用 attack。
        const map: Record<string, string[]> = {
            idle: ['IDLE'], move: ['MOVE'], attack: ['ATTACK', 'DAMAGE', 'SHOOT', 'CHARGE'], death: ['DEATH'],
        };
        for (const [act, slots] of Object.entries(map)) {
            if (!meta[act]) continue;
            for (const slot of slots) {
                dyn[slot] = { frames: meta[act].frames, dirs16, dirs: meta[act].dirs };
            }
        }
        this.dynMetaCache.set(dir, dyn);
        return dyn;
    }

    /**
     * 染色器借了同兵种另一张图顶上时（SpriteTinter.borrowedSheetOf），返回**那张图自己的**帧数、朝向和帧框；没借返回 null。
     * 所有画兵模、战船的地方切图前都要问一声，借来的图不能按原动作的格子切。
     */
    public static borrowedFrame(
        raw: HTMLImageElement, tinted: TintedSprite,
    ): { frames: number; dir: number; box: { fw: number; fh: number; hx: number; hy: number } } | null {
        const from = SpriteTinter.borrowedSheetOf(raw, tinted);
        const m = from ? /(\/SUCAI[^/]*\/[^/]+\/)(idle|move|attack|death)_(\d+)\.png/.exec(from) : null;
        if (!m) return null;
        const entry = this.dynMetaCache.get(m[1])?.[m[2].toUpperCase()];
        const box = entry?.dirs[m[3]];
        return entry && box ? { frames: entry.frames, dir: Number(m[3]), box } : null;
    }

    /**
     * 无攻击/受击动作的兵种借用别的动作贴图时，帧框跟着「贴图真实所属动作」走。
     *
     * 🔴 [2026-10-24 主人报「诸葛亮战斗兵模在战略地图显示有问题，移动和攻击状态」]
     *   DE 原素材里诸葛亮、布塞法洛斯等**没有 attack 动作**，UnitAssets 把 ATTACK/DAMAGE
     *   指向 move_*.png / idle_*.png。draw() 按 animState 查 `dyn[ATTACK]`，查不到就退回
     *   S10DB 方形帧（frames = round(图宽/图高)、frameW = 图宽/frames、无 hotspot）：
     *     诸葛亮 move_0.png 840×48，真实 30 帧×28px，被当成 18 帧×46.67px ——
     *     每片切出 1.67 个人形 → 攻击时重影/分身；hotspot 对齐丢失 → 脚底下陷约 1/3 体高。
     *   这里按配置里第一个 URL 的文件名前缀判定来源动作，把来源动作的帧框别名给该槽位。
     *
     * 只处理攻击类槽位（ATTACK/DAMAGE/SHOOT/CHARGE）：
     *   MOVE/IDLE/DEATH 的借用各有各的分支（如 pickDeathFrame 会把 animState 一起退回 IDLE），
     *   不在这里动，避免影响本来正常的动作。
     */
    private static aliasBorrowedCombatActionDyn(config: any, cacheEntry: any): void {
        const dynMap = cacheEntry?.dyn as Record<string, any> | undefined;
        if (!dynMap) return;
        const actionOf = (url: unknown): string | null => {
            if (typeof url !== 'string') return null;
            const action = url.substring(url.lastIndexOf('/') + 1).split('_')[0];
            return action === 'idle' || action === 'move' || action === 'attack' || action === 'death' ? action : null;
        };
        const slotOfAction: Record<string, string> = { idle: 'IDLE', move: 'MOVE', attack: 'ATTACK', death: 'DEATH' };
        for (const slot of ['ATTACK', 'DAMAGE', 'SHOOT', 'CHARGE'] as const) {
            const action = actionOf(config?.[slot]?.[0]);
            if (!action || action === 'attack') continue;   // 贴图本来就是 attack → 帧框本来就对
            const sourceDyn = dynMap[slotOfAction[action]];
            if (!sourceDyn) continue;                       // 来源动作也没帧框 → 维持原有兜底
            dynMap[slot] = sourceDyn;
            // 记下借用关系：draw() 里「借用 move 当攻击」要按 move 的整轮时长播（见帧循环处）。
            cacheEntry.dynSrcAction ??= {};
            cacheEntry.dynSrcAction[slot] = action;
        }
    }

    /**
     * DE 动态帧框元数据取向：**唯一入口**，所有读 `_meta.json` 的 dirs 都必须走这里。
     * 16 向素材（dirs16:true，如全部战船）在 UnitAssets 里按偶数向采样成 8 向（陆军/旗），
     * 所以游戏的 direction k 对应元数据键 2k；8 向素材原样。
     * 🔴 [2026-08-21 全 16 向船] 战船已挂全 16 向，drawNaval 传 is16=true → 键 = direction 直取（0-15）。
     *    其余调用（陆军 8 向）不传 → 行为逐像素不变。
     */
    /** 取阵型布局表（行 r / 列 c）：前 9 格 = 三排编制，第 10 格 = 主将队（2026-09-23 主人定 10 队）；非七阵型返回 null，走老的方阵网格。 */
    private static layoutOf(mode: FormationMode, count: number): readonly { r: number; c: number }[] | null {
        const table = this.tableOf(mode);
        return table && (count > 9 ? table.led : table.bare);
    }

    private static tableOf(mode: FormationMode) {
        switch (mode) {
            case 'triangle': return this.TRIANGLE_9_LAYOUT;
            case 'echelon': return this.ECHELON_9_LAYOUT;
            case 'fish_scale': return this.FISH_SCALE_9_LAYOUT;
            case 'crane_wing': return this.CRANE_WING_9_LAYOUT;
            case 'square': return this.SQUARE_9_LAYOUT;
            case 'crescent': return this.CRESCENT_9_LAYOUT;
            case 'balance_yoke': return this.BALANCE_YOKE_9_LAYOUT;
            default: return null;
        }
    }

    private static metaDirFor(
        dynEntry: { dirs16?: boolean; dirs: Record<string, { fw: number; fh: number; hx: number; hy: number }> } | undefined,
        direction: number,
        is16: boolean = false,
    ): { fw: number; fh: number; hx: number; hy: number } | undefined {
        if (!dynEntry?.dirs) return undefined;
        const idx = dynEntry.dirs16 ? (is16 ? direction : direction * 2) : direction;
        return dynEntry.dirs[String(idx)] ?? (Object.keys(dynEntry.dirs).length === 1 ? dynEntry.dirs['0'] : undefined);
    }

    // [RTS INTERFACE] Expose assets for RTS renderer
    public static getUnitAssets(unitAssetsId: string) {
        return this.unitSpriteCache.get(unitAssetsId);
    }

    // ───────────────────────── 船帆（DE 独立 sail 素材） ─────────────────────────
    // 🔴 [2026-10-30 主人「我们的船都没有解析帆，是吗？」→「请执行」；同日复核对齐 DE .dat]
    //   DE 的帆不在船体 SLD 里，是单独的 u_shp_sail_<group>_<boat|ship>_<2..8>_x1.sld（12 个前后图层组件）。
    //   素材由 tools/extract_sail_assets.py 解到 public/SUCAI_SAIL/<GROUP>/<PART>/（含 16 向热点 _meta.json）。
    /** 取某个帆图层组件的贴图与热点元数据；首次调用发起加载并返回 null（下一帧就有）。 */
    public static getSailPart(dir: string): {
        imgs: Record<number, HTMLImageElement>;
        dirs: Record<string, { fw: number; fh: number; hx: number; hy: number }>;
    } | null {
        return getSharedSailPart(dir);
    }

    /** 势力文化 → DE 帆文化组（10 组）。判据与据点建筑风格同源：region → DE style。 */
    public static sailGroupOf(factionId: string): SailGroup {
        const region = getFactionCultureRegion(factionId);
        const style = region ? (REGION_TO_DE_STYLE as Record<string, string>)[region] : undefined;
        return (style && DE_STYLE_TO_SAIL_GROUP[style]) || 'west';
    }

    private static isLoaded = false;
    // [PERF-FIX] Re-entrancy guard：防止被并发调用时重复跑全量 canvas 处理
    private static loadingPromise: Promise<void> | null = null;

    /**
     * 🔴 [2026-09-09 主人定] 大地图那套攻城器械（冲车/井阑/投石）**整套删除**。
     *    它读的是三国志10 素材 `/SUCAI/S10DB/{id}-1.png`，主人已把三国志10 兵种素材全部移除，
     *    这套图 100% 404、画面上一个器械都出不来。攻城演出的正主是 13 战术模式，
     *    那边用的是 DE 器械素材（见 src/data/SiegeWeaponsByCulture.ts），与本文件无关。
     *    一并删掉的还有：SIEGE_GEAR_DEFS / 器械缓存与加载 / 渐显渐隐计时 / drawSiegeGear /
     *    GlobalUnitRenderer 里的调用与锚点。⚠️ 别再照着旧注释把它加回来。
     */


    public static async preload(): Promise<void> {
        if (this.isLoaded) return;
        if (this.loadingPromise) return this.loadingPromise;
        this.loadingPromise = this._doPreload();
        try {
            await this.loadingPromise;
        } finally {
            this.loadingPromise = null;
        }
    }

    private static async _doPreload(): Promise<void> {

        gameLog('unit', '🔄 LegionPhalanxDrawer: Processing Dynamic Unit Assets...');

        // 1. Load Generic / Legacy Assets (if needed)
        // ...

        // 2. 预载兜底兵种（其余按需，见 EAGER_BOOT_UNIT_IDS）
        //    🔴 [2026-08-31] 这里**只委托 _loadNavalAssets**，绝不再自己写一份加载逻辑。
        //       原来开机和按需各写一份，按需那份漏了 SHOOT/CHARGE/SECONDARY/TERTIARY，
        //       结果圣殿骑士军团的二三线掉回兜底集，十字军阵里出现三国志10 的兵。
        await this._loadNavalAssets([...EAGER_BOOT_UNIT_IDS]);

        this.isLoaded = true;
        LegionPhalanxDrawer.startSpriteEvictLoop();
        gameLog('unit', '✅ LegionPhalanxDrawer: All dynamic unit assets loaded.');
    }

    /** 按需加载单个兵种（被淘汰后自动重来的入口，见 ensureUnitTypeLoading） */
    private static unitLoadInFlight = new Map<string, Promise<void>>();
    public static ensureUnitTypeLoading(key: string): void {
        void this.ensureUnitTypesReady([key]);
    }

    /** 等指定兵种贴图集进缓存（已在缓存则立刻返回；在途则并入同一 Promise） */
    public static async ensureUnitTypesReady(keys: readonly string[]): Promise<void> {
        const uniq = [...new Set(keys.filter((k): k is string => !!k))];
        if (uniq.length === 0) return;
        await Promise.all(uniq.map((key) => this.ensureOneUnitTypeReady(key)));
    }

    private static ensureOneUnitTypeReady(key: string): Promise<void> {
        if (!key || this.unitSpriteCache.has(key)) return Promise.resolve();
        const hit = this.unitLoadInFlight.get(key);
        if (hit) return hit;
        this.noteUnitLoad(key);   // 抖动计数：这兵种是不是刚被淘汰又要回来
        const p = this._loadNavalAssets([key])
            .catch(() => { /* 失败下次再试 */ })
            .finally(() => this.unitLoadInFlight.delete(key));
        this.unitLoadInFlight.set(key, p);
        return p;
    }

    private static async _loadNavalAssets(keys: readonly string[]): Promise<void> {
        const yieldMain = () => document.hidden
            ? Promise.resolve()
            : new Promise<void>(r => setTimeout(r, 0));
        const PROC_BATCH = 4;

        /**
         * 🔴 [2026-09-05 修「朝北/东北攻击动作不对」] 原图释放**必须等这个兵种的所有动作组都处理完**。
         *
         * 症状：远程兵种的 `SHOOT` 数组只有 4 个方向（0-3），`ATTACK` 有 8 个。
         * 战略地图攻击分支取 `SHOOT[effDir] || SHOOT[0]` —— 方向 4~7 取不到就**回退到方向 0 的贴图**，
         * 而帧框 `dynDir` 仍按 effDir 取。贴图是南向、切片参数是北向 → `sx = frame * fw` 与
         * hotspot 双重错位，画出来是错位碎片（主人截图里战车只剩马、车厢不见了就是这个）。
         *
         * 根因是**竞态**，不是素材问题（全项目 487 个素材目录的 meta 与 PNG 尺寸实测全部吻合）：
         * `SHOOT` 与 `ATTACK` 在 UnitAssets 里指向**同一批文件**（远程兵种的常规写法），
         * 两个 loadBatch 由 `Promise.all(jobs)` 并行跑；先完成的那个 `AssetLoader.release(path)`
         * 把原图从 loadedImages 删掉，后完成的 `getImage(path)` 拿到 undefined → 该下标不赋值 → 空洞。
         * 批次之间有 `yieldMain()` 让出主线程，正好给了对方释放的机会，所以稳定缺后半截。
         *
         * 两道保险：① 释放推迟到 `await Promise.all(jobs)` 之后统一做；
         * ② 万一还是拿不到（别处释放/加载失败），就地重拉一次，绝不留空洞。
         */
        const pendingRelease = new Set<string>();
        /** 当前兵种重试后仍没下载到的图 */
        let missing: string[] = [];
        const loadBatch = async (sourcePaths: readonly string[], targetArray: HTMLImageElement[]) => {
            await AssetLoader.preloadImages([...sourcePaths]);
            for (let i = 0; i < sourcePaths.length; i += PROC_BATCH) {
                const slice = sourcePaths.slice(i, i + PROC_BATCH);
                await Promise.all(slice.map(async (path, batchIdx) => {
                    let img = AssetLoader.getImage(path);
                    // 被并发任务释放掉了 → 立刻重拉（HTTP 缓存命中，基本无成本）；没下载到 → 隔一会儿再拉
                    for (const wait of [0, 300, 1000, 3000]) {
                        if (img) break;
                        if (wait) await new Promise<void>((r) => setTimeout(r, wait));
                        await AssetLoader.preloadImages([path]);
                        img = AssetLoader.getImage(path);
                    }
                    if (!img) missing.push(path);
                    if (img) {
                        const skipChroma = await this.isChromaFreeDir(path.substring(0, path.lastIndexOf('/') + 1));
                        const processed = await this.processImage(img, skipChroma);
                        targetArray[i + batchIdx] = processed;
                        // 抠绿产物是另一张图，原图从此没人用 —— 放掉，别存两份位图。
                        // 但**不能在这里放**：同一批图可能还有别的动作组在处理（见上）。
                        if (processed !== img) pendingRelease.add(path);
                    }
                }));
                if (i + PROC_BATCH < sourcePaths.length) await yieldMain();
            }
        };

        const unitAssets = SPRITE_PATHS.UNIT_ASSETS as any;
        for (const key of keys) {
            const config = unitAssets?.[key];
            if (!config || this.unitSpriteCache.has(key)) continue;

            // 🔴 [2026-08-31] 这里**必须和开机预载载一模一样的东西**。
            //    漏了 SECONDARY/TERTIARY 那一版上线后，圣殿骑士军团的二三线掉回兜底集
            //    （`mixed` 是 S10DB 素材）→ 十字军阵中出现三国志10 的兵。
            //    开机预载现在直接委托本函数，两条路不再各写一份，杜绝再次漂移。
            const cacheEntry = {
                MOVE: [] as HTMLImageElement[],
                ATTACK: [] as HTMLImageElement[],
                IDLE: [] as HTMLImageElement[],
                DAMAGE: [] as HTMLImageElement[],
                DEATH: [] as HTMLImageElement[],
                SHOOT: [] as HTMLImageElement[],
                CHARGE: [] as HTMLImageElement[],
                SECONDARY: config.SECONDARY ? {
                    MOVE: [] as HTMLImageElement[],
                    ATTACK: [] as HTMLImageElement[],
                    IDLE: [] as HTMLImageElement[],
                    DAMAGE: [] as HTMLImageElement[],
                    DEATH: [] as HTMLImageElement[],
                    SHOOT: [] as HTMLImageElement[],
                    CHARGE: [] as HTMLImageElement[],
                } : undefined,
                TERTIARY: config.TERTIARY ? {
                    MOVE: [] as HTMLImageElement[],
                    ATTACK: [] as HTMLImageElement[],
                    IDLE: [] as HTMLImageElement[],
                    DAMAGE: [] as HTMLImageElement[],
                    DEATH: [] as HTMLImageElement[],
                    SHOOT: [] as HTMLImageElement[],
                } : undefined,
            };
            // 🔴 AoE2 DE 动态帧框：读 `_meta.json`（帧数 + 每方向 box 尺寸/hotspot 偏移），渲染走 hotspot 对齐。
            //    所有 /SUCAI/ 素材目录自动加载 _meta.json（内部有 dynMetaCache 缓存；没有帧框表返回 null，没读到则抛错重试），杜绝白名单漏配切碎贴图。
            const _firstUrl: string = (config.MOVE?.[0] ?? config.ATTACK?.[0] ?? config.IDLE?.[0] ?? config.DEATH?.[0] ?? '') as string;
            // 🔴 [2026-11-16 主人报「海贼倭寇的船没有船帆，是不是没有解析好」] 商船模转战船的素材在 /SUCAI_TRADE/（运输船、柯克货船），
            //    原来只认 /SUCAI/ → 帧框读不到 → drawNaval / 海战场面都走老式整图画法，而叠帆只在 DE 帧框那条路上做，
            //    于是 NavalSails 里登记了帆的这两型船从来没挂上帆。只放开「登记了帆的 SUCAI_TRADE 船」，商队车、商船不动。
            const _isDeDir = typeof _firstUrl === 'string'
                && (_firstUrl.includes('/SUCAI/') || (_firstUrl.includes('/SUCAI_TRADE/') && needsSail(key)));
            // 🔴 [2026-12-24 主人报「帕加马军团士兵兵模显示有问题」] 帧框表或图片没下载到的兵种**不进缓存**，
            //    下一帧绘制再催一次。原来照样存进去：没有帧框就按正方形切，整局都是半个人、孤零零的矛尖。
            missing = [];
            if (_isDeDir) try {
                const _dir = _firstUrl.substring(0, _firstUrl.lastIndexOf('/') + 1);
                const dyn = await LegionPhalanxDrawer.loadDynMeta(_dir);
                if (dyn) {
                    const mergedDyn: Record<string, any> = { ...dyn };
                    // 若 DEATH 借用了外部目录的通用沉船动画（如 /SUCAI/SHIP_SINK_MEDIUM/move_0.png），独立读取该目录 _meta.json 挂到 dyn.DEATH
                    const _deathUrl = config.DEATH?.[0] as string | undefined;
                    if (typeof _deathUrl === 'string' && _deathUrl.includes('/SUCAI/')) {
                        const _deathDir = _deathUrl.substring(0, _deathUrl.lastIndexOf('/') + 1);
                        if (_deathDir !== _dir) {
                            const deathDyn = await LegionPhalanxDrawer.loadDynMeta(_deathDir);
                            const actionPrefix = _deathUrl.substring(_deathUrl.lastIndexOf('/') + 1).split('_')[0].toUpperCase();
                            const borrowed = deathDyn?.[actionPrefix] ?? deathDyn?.DEATH ?? deathDyn?.MOVE ?? deathDyn?.IDLE;
                            if (borrowed) mergedDyn.DEATH = borrowed;
                        }
                    }
                    (cacheEntry as any).dyn = mergedDyn;
                    LegionPhalanxDrawer.aliasBorrowedCombatActionDyn(config, cacheEntry);
                }
            } catch (e) {
                console.warn(`[LegionPhalanxDrawer] ${key} 帧框表没读到，稍后重试`, e);
                continue;
            }
            const jobs = [
                loadBatch(config.MOVE, cacheEntry.MOVE),
                loadBatch(config.ATTACK, cacheEntry.ATTACK),
                loadBatch(config.IDLE, cacheEntry.IDLE),
                loadBatch(config.DAMAGE, cacheEntry.DAMAGE),
                loadBatch(config.DEATH, cacheEntry.DEATH),
            ];
            if (config.SHOOT) jobs.push(loadBatch(config.SHOOT, cacheEntry.SHOOT));
            if (config.CHARGE) jobs.push(loadBatch(config.CHARGE, cacheEntry.CHARGE));
            if (config.SECONDARY && cacheEntry.SECONDARY) {
                const sec = cacheEntry.SECONDARY;
                jobs.push(loadBatch(config.SECONDARY.MOVE, sec.MOVE));
                jobs.push(loadBatch(config.SECONDARY.ATTACK, sec.ATTACK));
                jobs.push(loadBatch(config.SECONDARY.IDLE, sec.IDLE));
                jobs.push(loadBatch(config.SECONDARY.DAMAGE, sec.DAMAGE));
                jobs.push(loadBatch(config.SECONDARY.DEATH, sec.DEATH));
                if (config.SECONDARY.SHOOT) jobs.push(loadBatch(config.SECONDARY.SHOOT, sec.SHOOT));
                if (config.SECONDARY.CHARGE) jobs.push(loadBatch(config.SECONDARY.CHARGE, sec.CHARGE));
            }
            if (config.TERTIARY && cacheEntry.TERTIARY) {
                const ter = cacheEntry.TERTIARY;
                jobs.push(loadBatch(config.TERTIARY.MOVE, ter.MOVE));
                jobs.push(loadBatch(config.TERTIARY.ATTACK, ter.ATTACK));
                jobs.push(loadBatch(config.TERTIARY.IDLE, ter.IDLE));
                jobs.push(loadBatch(config.TERTIARY.DAMAGE, ter.DAMAGE));
                jobs.push(loadBatch(config.TERTIARY.DEATH, ter.DEATH));
                if (config.TERTIARY.SHOOT) jobs.push(loadBatch(config.TERTIARY.SHOOT, ter.SHOOT));
            }
            await Promise.all(jobs);
            // 所有动作组都处理完了，这批原图才真的没人要（见 pendingRelease 上方说明）
            for (const p of pendingRelease) AssetLoader.release(p);
            pendingRelease.clear();
            if (missing.length > 0) {
                console.warn(`[LegionPhalanxDrawer] ${key} 有 ${missing.length} 张图没下载到，稍后重试`, missing[0]);
                continue;
            }

            // 🔴 [2026-09-27 治愈时好时灰] 预加载该兵种主动作 .pc.png 遮罩，确保大地图军团渲染时遮罩 100% 就绪。
            //    [2026-11-03] 不再把 draw 从不读取的 SECONDARY/TERTIARY 塞进遮罩缓存（避免挤爆 maskCache 引发淘汰抖动）。
            const allSprites: (HTMLImageElement | null | undefined)[] = [
                ...cacheEntry.MOVE,
                ...cacheEntry.IDLE,
                ...cacheEntry.ATTACK,
                ...cacheEntry.DAMAGE,
                ...cacheEntry.DEATH,
                ...cacheEntry.SHOOT,
                ...cacheEntry.CHARGE,
            ];
            await SpriteTinter.preloadMasksForSprites(allSprites);

            this.unitSpriteCache.set(key, cacheEntry);
            this.spriteLastUsed.set(key, performance.now());
            await yieldMain();
        }
    }

    /**
     * 抠绿结果按源图 URL 缓存。
     * [PERF 2026-08-05] S10DB 帧被多个 unit type 共用（如 154-161 被 8 个单位各引一次），
     * 开局 42 个单位共发起 2416 次 processImage，去重后只有 600 张不同的图 —— 75% 是重复劳动，
     * 每次都要 getImageData + 像素环 + putImageData + toDataURL + 二次 decode。
     * AssetLoader 只对下载去重、不对处理结果去重，所以缓存放在这一层。
     * 产物只作 drawImage 源使用（只读），多处共享同一个 HTMLImageElement 是安全的。
     */
    /** 每个兵种最近一次被绘制的时刻（LRU 淘汰用） */
    private static spriteLastUsed = new Map<string, number>();
    /**
     * 兵种贴图集**字节预算**。
     *
     * 🔴 [2026-08-31 实测] 这个缓存原来**完全没有上限**，Shift+F3 量出 **4900MB**（154 个兵种）。
     *    而它存的是**已解码位图**——不在 JS 堆里，`performance.memory` 看不到，
     *    所以之前一直查堆、一直查不出问题（堆只显示 702MB）。
     *    浏览器图像内存被这么占着，长任务 438 次 / 合计 49 秒，主线程被反复整块占住。
     *
     * 1.2GB 的取法：一屏/一场战斗通常用到 10~20 个兵种（≈32MB/种 → 320~640MB），
     * 留 2 倍余量，**正在画的那批永远不会被淘汰**。
     * ⚠️ 绝不能激进淘汰：把正在画的兵种顶掉 = 士兵当场消失（2026-08-31 已经栽过一次）。
     */
    //  [2026-08-31] 1200 → 2000MB。当时的理由是「稳态 1134MB 卡在预算边缘 → 反复淘汰又重载」，
    //     ⚠️ 但那个因果**没有测过**（当时还没有 churn 计数器），别当定论引用。
    //  🔴 [2026-12-24 晋级赛连打十几场后成片停顿 100 毫秒] 即时战斗每场换两支新军团，每场多攒约 140MB 且几乎不再用，
    //     攒到 2GB 时各图片缓存合计近 6GB，整页开始停顿，刷新即好（案例 S）。即时战斗页只留最近几场的 600MB。
    public static readonly SPRITE_BUDGET_BYTES =
        (new URLSearchParams(globalThis.location?.search ?? '').has('quickbattle') ? 600 : 2000) * 1024 * 1024;
    /** 这么久没被画过才允许淘汰（秒）——防止刚切走镜头就把兵种顶掉、切回来又要重载 */
    //  有了 ensureUnitTypeLoading 按需补载，淘汰不再意味着「永远回不来」。
    //  但 20 秒太短：镜头在军团间来回切，兵种反复进出视野 → 淘汰-重载-再抠绿的死循环。
    //  120 秒＝真正「这一带打完了」才回收。正在画的兵种每帧打点，永远不会被选中。
    private static readonly SPRITE_IDLE_SEC = 120;

    /**
     * 定期淘汰。
     * 🔴 只在「加载新兵种时」淘汰是不够的：开局把 322 个兵种全预载完之后就再也不会有新加载，
     *    淘汰器从此不再运行，12.9GB 会一直挂着。必须有一条独立的定期检查。
     */
    private static evictTimer: ReturnType<typeof setInterval> | null = null;
    public static startSpriteEvictLoop(): void {
        if (this.evictTimer) return;
        this.evictTimer = setInterval(() => {
            // 🔴 战术演出期间不淘汰：13 用的是它自己的 bank，此时动兵种缓存只会在
            //    战斗最吃紧的时候平白制造一次全量扫描 + 重载。等回战略地图再收拾。
            if ((window as any).game?.scene13War?.isActive?.() === true) return;
            this.evictUnitSprites();
        }, 10000);
    }

    /** 单个兵种贴图集占多少字节（淘汰时按型号减，避免重复全量扫描） */
    private static setBytes(set: unknown): number {
        let b = 0;
        const seen = new Set<HTMLImageElement>();
        for (const key of Object.keys(set as Record<string, unknown>)) {
            const arr = (set as Record<string, unknown>)[key];
            if (!Array.isArray(arr)) continue;
            for (const im of arr as (HTMLImageElement | null)[]) {
                if (!im || seen.has(im)) continue;
                seen.add(im);
                b += (im.naturalWidth || 0) * (im.naturalHeight || 0) * 4;
                if (im.src && im.src.startsWith('data:')) b += im.src.length * 2;
            }
        }
        return b;
    }

    private static evictUnitSprites(): void {
        // 🔴 [2026-08-31] 全量扫描只做**一次**。
        //    原实现每淘汰一个兵种就 `debugSpriteBytes()` 重扫整个缓存（约 1.5 万张图），
        //    淘汰 100 个 = 扫 100 遍，这个淘汰器自己就变成了长任务。
        let bytes = this.debugSpriteBytes();
        if (bytes <= this.SPRITE_BUDGET_BYTES) return;
        const now = performance.now();
        const cands = [...this.unitSpriteCache.keys()]
            .map((k) => ({ k, last: this.spriteLastUsed.get(k) ?? 0 }))
            .filter((c) => (now - c.last) / 1000 >= this.SPRITE_IDLE_SEC)   // 只淘汰久未使用的
            .sort((a, b) => a.last - b.last);                               // 最久没用的先走
        for (const c of cands) {
            if (bytes <= this.SPRITE_BUDGET_BYTES) break;
            const set = this.unitSpriteCache.get(c.k);
            if (set) bytes -= this.setBytes(set);   // 按型号减，不再重扫全量
            this.unitSpriteCache.delete(c.k);
            this.spriteLastUsed.delete(c.k);
            this.churn.evicts++;
            if (this.churnEvicted.size > 4000) this.churnEvicted.clear();
            this.churnEvicted.add(c.k);
        }
    }

    /**
     * 抖动计数（2026-08-31）。淘汰掉的兵种**又被重新加载回来** = 预算装不下工作集。
     * 只看占用 MB 分不出「正常淘汰冷兵种」和「反复重载同一批兵种」。
     */
    private static churn = { evicts: 0, reAdds: 0 };
    private static churnEvicted = new Set<string>();
    public static debugChurn(): { evicts: number; reAdds: number } { return { ...this.churn }; }
    /** 在 ensureUnitTypeLoading 真正开始加载某兵种时调用。 */
    private static noteUnitLoad(key: string): void {
        if (this.churnEvicted.delete(key)) this.churn.reAdds++;
    }

    private static processedBySrc = new Map<string, Promise<HTMLImageElement>>();
    /**
     * 抠绿结果缓存上限（条）。
     * 🔴 实测 **4272 条**且从不淘汰 —— 它持有已解码 Image 的强引用，
     *    不清它，上面 unitSpriteCache 淘汰了也**释放不掉内存**（图还被这里钉着）。
     *    这是派生缓存，淘汰只是下次重新抠一遍绿，不会导致贴图缺失。
     */
    private static readonly PROCESSED_MAX = 1200;

    /**
     * PerfDoctor 体检口子。
     * 🔴 [2026-08-31] 这两个是**全游戏最大的图片缓存**，此前完全没被监控：
     *    · `processedBySrc`：抠绿后的图，static Map、**从不淘汰**，且每张都带自己的 data URL；
     *      注释自陈开局就有 600 张不同的图。
     *    · `unitSpriteCache`：每个兵种 × 6 动作 × 8 向的整套帧。
     *    先让它们在 Shift+F3 里**看得见**，再谈要不要加预算 —— 看不见的东西没法优化。
     */
    public static debugProcessedCount(): number { return this.processedBySrc.size; }
    public static debugUnitSetCount(): number { return this.unitSpriteCache.size; }
    /** 已解码字节：遍历兵种贴图集累加 w×h×4，外加抠绿图的 data URL 字符串 */
    public static debugSpriteBytes(): number {
        let b = 0;
        const seen = new Set<HTMLImageElement>();
        const addImg = (im: HTMLImageElement | null | undefined) => {
            if (!im || seen.has(im)) return;
            seen.add(im);
            b += (im.naturalWidth || 0) * (im.naturalHeight || 0) * 4;
            if (im.src && im.src.startsWith('data:')) b += im.src.length * 2;
        };
        for (const set of this.unitSpriteCache.values()) {
            for (const key of Object.keys(set as Record<string, unknown>)) {
                const arr = (set as unknown as Record<string, unknown>)[key];
                if (Array.isArray(arr)) for (const im of arr) addImg(im as HTMLImageElement);
            }
        }
        return b;
    }

    /**
     * 🔴 [2026-11-03 修「战略地图上移动有点卡」] 哪些目录**不用抠绿**。
     *
     *    镜头一移动，新军团进视野 → 按需加载兵种 → 每张 DE 雪碧图同步
     *    `getImageData` + 逐像素扫一遍（一次 4 张，单张可达 13680×180）。
     *    无头 CPU Profile（玩家环球跟拍 20 秒）：7 个 >100ms 长帧里 945ms 采样有 **514ms** 在这里，
     *    其中 `getImageData` 384ms —— 长帧第一大户。
     *
     *    而 DE 素材本来就是透明 PNG：离线扫 public/SUCAI 全部 37158 张非遮罩图，
     *    有 `_meta.json` 的 DE 目录 504 个，只有下表 6 个出现判据命中（几十~几百个像素，
     *    素材自带的绿色衣甲/鳞片）。其余 DE 目录命中 **0** —— 抠绿是可证明的空操作，跳过后逐像素不变。
     *    下表 6 个照旧抠，保证 8/9/10 画面一个像素都不变（成品不许动）。
     *    绿幕大户 S10QZ 等三国志10 素材没有 `_meta.json`，照旧抠。
     *    同族坑：案例集 J（13 已在 2026-09-09 对 DE 跳过抠绿）。
     */
    private static readonly CHROMA_KEEP_DE_DIRS = new Set([
        'WAR_ELEPHANT', 'COMPANION_CAVALRY', 'NESSIE', 'MONK_WEST', 'MISC_CART_OX', 'ELITEJAGUARWARRIOR',
    ]);
    private static chromaFreeDirCache = new Map<string, Promise<boolean>>();
    private static isChromaFreeDir(dir: string): Promise<boolean> {
        const cached = this.chromaFreeDirCache.get(dir);
        if (cached) return cached;
        const m = /\/SUCAI\/([^/]+)\/$/.exec(dir);
        const job = !m || this.CHROMA_KEEP_DE_DIRS.has(m[1])
            ? Promise.resolve(false)
            : this.loadDynMeta(dir).then((dyn) => dyn !== null, () => { this.chromaFreeDirCache.delete(dir); return false; });
        this.chromaFreeDirCache.set(dir, job);
        return job;
    }

    private static processImage(img: HTMLImageElement, skipChroma = false): Promise<HTMLImageElement> {
        // 未就绪的图走原路返回且不入缓存 —— 否则会把没抠绿的原图永久钉死在缓存里
        if (!img.complete || img.naturalWidth === 0) return Promise.resolve(img);
        const key = img.src;
        if (!key) return this.doProcessImage(img, skipChroma);
        const hit = this.processedBySrc.get(key);
        if (hit) return hit;
        const pending = this.doProcessImage(img, skipChroma);
        this.processedBySrc.set(key, pending);
        // 超上限按插入序丢最旧的：它只是派生缓存，丢了下次重抠一遍，不会让贴图缺失。
        while (this.processedBySrc.size > this.PROCESSED_MAX) {
            const oldest = this.processedBySrc.keys().next().value;
            if (oldest === undefined) break;
            this.processedBySrc.delete(oldest);
        }
        return pending;
    }

    /** ImageBitmap 补齐下游要的 Image 形状（naturalWidth/complete/src/sourceUrl），见 doProcessImage 注释 */
    private static asSpriteImage(bmp: ImageBitmap, sourceUrl: string): HTMLImageElement {
        const out = bmp as unknown as HTMLImageElement;
        const def = (k: string, v: unknown) =>
            Object.defineProperty(out, k, { value: v, configurable: true });
        def('naturalWidth', bmp.width);
        def('naturalHeight', bmp.height);
        def('complete', true);
        // src 留空串：setBytes 靠 `src.startsWith('data:')` 判断要不要额外计字符串开销，
        // ImageBitmap 没有 data URL，空串正好让它只算 w×h×4（比原来更准）。
        def('src', '');
        // [2026-08-15 玩家色遮罩] 抠绿后丢失原始路径；保留 sourceUrl 供 SpriteTinter
        // 推导同目录 `.pc.png` 遮罩（帝国决定 DE 素材）。
        (out as unknown as { sourceUrl: string }).sourceUrl = sourceUrl;
        return out;
    }

    private static doProcessImage(img: HTMLImageElement, skipChroma = false): Promise<HTMLImageElement> {
        // 不用抠绿（见 CHROMA_KEEP_DE_DIRS）：直接转位图，产物形状与抠绿路径完全一样
        // （sourceUrl / src='' / 原图照常释放），只省掉主线程同步读像素和逐像素扫描。
        if (skipChroma && img.complete && img.naturalWidth > 0 && typeof createImageBitmap === 'function') {
            return createImageBitmap(img).then(
                (bmp) => this.asSpriteImage(bmp, img.src),
                () => this.doProcessImage(img, false),
            );
        }
        return new Promise((resolve) => {
            if (!img.complete || img.naturalWidth === 0) { resolve(img); return; }
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            // 🔴 [2026-09-05] `willReadFrequently` 不能少：下一行就是 getImageData，
            //    不带这个标志画布会落在 GPU 上，每次读像素都要一次 GPU→CPU 同步回读。
            //    CPU Profile 实测（玩家移动 12 秒）这一处 getImageData 1674ms + toDataURL 1124ms，
            //    是修完瓦片解码后的最大单项。同族的坑见 world/land-sea/TileDecoder.ts 文件头。
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (!ctx) { resolve(img); return; }
            ctx.drawImage(img, 0, 0);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;
            for (let i = 0; i < data.length; i += 4) {
                if (data[i + 1] > 200 && data[i] < 100 && data[i + 2] < 100) data[i + 3] = 0;
            }
            ctx.putImageData(imageData, 0, 0);
            /**
             * 🔴 [2026-09-05 修「玩家移动时战略画面卡」] 这里原来是 `newImg.src = canvas.toDataURL()`，
             *    等于把刚处理好的位图**再 PNG 编码一遍**，浏览器拿到 data URL 后**再解码一遍**。
             *    两趟纯浪费，而 DE 的雪碧图很大（关羽攻击帧 8820×160，别的兵种到 12240×144），
             *    PNG 编码这种尺寸一张就是几十毫秒。CPU Profile 实测（玩家移动 12 秒）：
             *    `toDataURL` 占 **16.1% CPU**，是补完 willReadFrequently 之后的最大单项。
             *
             *    改用 `createImageBitmap`：不编码、不重解码，产物是 GPU 友好的不可变位图，
             *    `drawImage` 它与 Image 一样快（直接返回 canvas 则每帧上传，反而拖慢渲染）。
             *    下游要的是 Image 的**形状**（naturalWidth/complete/src），补齐即可 ——
             *    全项目没有一处 `instanceof HTMLImageElement`，已 grep 确认。
             */
            const finish = (bmp: ImageBitmap | null): void => {
                if (!bmp) {
                    // 兜底：createImageBitmap 不可用时退回原来的 data URL 路径，行为不变只是慢
                    const fallback = new Image();
                    (fallback as any).sourceUrl = img.src;
                    fallback.onload = () => resolve(fallback);
                    fallback.src = canvas.toDataURL();
                    return;
                }
                resolve(this.asSpriteImage(bmp, img.src));
            };
            if (typeof createImageBitmap === 'function') {
                createImageBitmap(canvas).then(finish).catch(() => finish(null));
            } else {
                finish(null);
            }
        });
    }

    // [New Standard] 3x3 Grid Offset


    // [POOLED RENDERING] Reuse objects to reduce GC
    private static renderPool: { y: number, drawParams: any }[] = [];
    private static poolIndex = 0;

    // [OFFSET CACHING] Cache grid calculations
    // Key: `${index}_${rows}_${cols}_${spacingX}_${spacingY}_${direction}`
    private static offsetCache: Map<string, { x: number, y: number }> = new Map();

    private static getPooledItem(): { y: number, drawParams: any } {
        if (this.poolIndex >= this.renderPool.length) {
            this.renderPool.push({
                y: 0,
                drawParams: {
                    img: null,
                    sx: 0, sy: 0, sw: 0, sh: 0,
                    dx: 0, dy: 0, dw: 0, dh: 0,
                    alpha: 1, scale: 1 // [NEW] Supports opacity and scale
                }
            });
        }
        return this.renderPool[this.poolIndex++];
    }
    private static resetPool(): void {
        this.poolIndex = 0;
    }

    public static resetUnit(unitId: string): void {
        LegionPhalanxStateManager.reset(unitId);
    }

    /** 战斗结束：方阵补回满编，尸体渐隐、补上的兵渐显 */
    public static restoreUnit(unitId: string): void {
        LegionPhalanxStateManager.restore(unitId, Date.now());
    }

    /** 单位从渲染器移除：方阵 + 器械状态一并释放 */
    public static disposeUnit(unitId: string): void {
        this.resetUnit(unitId);
        this.resetNavalDeath(unitId);
        NavalPhalanxStateManager.dispose(unitId);
        navalOarPhase.delete(unitId);
        navalOarTick.delete(unitId);
    }

    // [NEW] Helper: Get Frame Count based on Aspect Ratio
    private static getFrameCount(img: { naturalWidth: number; naturalHeight: number } | null): number {
        if (!img || img.naturalWidth === 0) return 1;
        // If width approx equals height (< 2x), it's single frame (S10DB/NPC)
        if (img.naturalWidth < img.naturalHeight * 2) return 1;
        // 帧数 = 宽/高（每帧正方形）：S10DB 8 帧不变；AoE2 全帧（30~60）也支持（2026-08-15 修「少帧」）
        return Math.max(1, Math.round(img.naturalWidth / img.naturalHeight));
    }

    /**
     * 方阵微动参数（2026-07-18 主人定：只动方阵绘制层，行军 bob + 待机 sway）
     * 振幅按 scale 缩放：直播远观（scale<1）自动收敛为微光感，近看才有明显起伏。
     */
    private static readonly MICRO_MOTION = {
        SWAY_AMP: 0.7,          // 待机呼吸振幅（px，scale=1 基准）
        SWAY_SPEED: 0.0011,     // 待机呼吸角速度（rad/ms，≈5.7s 一次呼吸）
        BOB_INF_AMP: 1.5,       // 步兵行军起伏振幅
        BOB_INF_SPEED: 0.0052,  // 步兵步频：对齐 150ms×8 帧步态循环（约每步一伏）
        BOB_CAV_AMP: 1.4,       // 骑兵起伏振幅
        BOB_CAV_SPEED: 0.0078,  // 骑兵步频：快而碎（小跑）
        BOB_ELE_AMP: 2.0,       // 象兵起伏振幅：更沉
        BOB_ELE_SPEED: 0.0039,  // 象兵步频：更稳
    } as const;

    /**
     * [2026-08-27 §D 浮沉横摇 / 2026-09-02 双轨自适应] 船贴「水体波浪动力学」微动。
     * 区分静态帆船（28艘）与划桨动画船（18艘），并区分行军 MOVE 与停泊 IDLE：
     *   - 静态帆船在 MOVE 状态适度强化浪涌升沉与小幅横摇，消除纸片滑行感；IDLE 状态柔和漂浮。
     *   - 18 艘划桨船自带完整 30 帧划桨水花，微动适度收敛，避免双重晃动。
     */
    /**
     * [2026-09-02 主人「航行就好像僵硬的蛇」] 后随舰**站位误差**。
     * 根因不是船速，是编队零误差：backDist = 槽位×1.15船长 恒定，八条船间距分毫不差、
     * 永不掉队也永不抢前，海路两顶点之间又是直线航行 —— 于是一条笔直的等距队列。
     * 真实纵队一直在「追上—掉队」之间来回。这里给每条僚舰叠一个低频、逐舰错相的位移：
     *   · 纵向 ±8% 船距：跟距呼吸，队列不再等距；
     *   · 横向 ±0.12 船宽：轻微偏舵，队列不再一条几何直线。
     * 只加在**僚舰**上（旗舰是基准，主人定「旗舰很好不用动」），且只在沿航迹航行时生效
     * （停泊/攻城面城退直线纵队，那时抖动只会显得队伍站不稳）。
     */
    private static readonly NAVAL_STATION_KEEPING = {
        // 🔴 LONG_AMP 有上限，别随手调大：相邻两舰相位差 2.3 rad，相对摆幅 = 2·sin(1.15) = 1.82 倍单舰幅度。
        //    船距是 1.15 船长，所以 LONG_AMP × 1.82 × 1.15 必须 < 0.15，即 **LONG_AMP < 0.072**，
        //    否则前后舰会缩到不足一个船长、艏艉叠上。要更明显的跟距变化得先拉开 shipDepth。
        LONG_AMP: 0.07,      // 纵向误差，占一档船距的比例（最小间距 ≈ 1.004 船长，不叠）
        LONG_SPEED: 0.00082, // ≈7.7s 一个周期
        LAT_AMP: 0.12,       // 横向误差，占一个船宽的比例
        LAT_SPEED: 0.00061,  // ≈10.3s，与纵向不同频，避免两轴同相变成整齐画圈
    } as const;

    private static readonly NAVAL_MICRO = {
        STATIC: {
            MOVE_BOB_AMP: 2.2,
            MOVE_BOB_SPEED: 0.0032,
            MOVE_ROLL_AMP: 0.028,    // ≈1.6°
            MOVE_ROLL_SPEED: 0.0028,
            IDLE_BOB_AMP: 1.0,
            IDLE_BOB_SPEED: 0.0020,
            IDLE_ROLL_AMP: 0.016,    // ≈0.9°
            IDLE_ROLL_SPEED: 0.0018,
        },
        OARED: {
            MOVE_BOB_AMP: 1.2,
            MOVE_BOB_SPEED: 0.0026,
            MOVE_ROLL_AMP: 0.018,    // ≈1.0°
            MOVE_ROLL_SPEED: 0.0022,
            IDLE_BOB_AMP: 0.8,
            IDLE_BOB_SPEED: 0.0018,
            IDLE_ROLL_AMP: 0.012,    // ≈0.7°
            IDLE_ROLL_SPEED: 0.0016,
        },
    } as const;

    /**
     * 方阵微动偏移：待机/交战 sway（双轴错相呼吸漂移），行军 bob（按兵种分频的步态起伏）。
     * 逐 slot 错开相位，避免整阵同频"僵尸共振"。纯函数只读 tick，不改任何游戏状态。
     */
    private static getMicroMotion(
        slotIndex: number,
        state: PhalanxAnimState,
        unitType: string,
        tick: number,
        scale: number,
    ): { dx: number; dy: number } {
        const MM = LegionPhalanxDrawer.MICRO_MOTION;
        const phase = slotIndex * 0.9;

        if (state === 'MOVE') {
            const isElephant = unitType.includes('elephant');
            // 复用 isCavalryType（含 DE 骑兵）；象兵单独判（isElephant 独立振幅）
            const isCavalry = LegionPhalanxDrawer.isCavalryType(unitType);
            const amp = isElephant ? MM.BOB_ELE_AMP : isCavalry ? MM.BOB_CAV_AMP : MM.BOB_INF_AMP;
            const speed = isElephant ? MM.BOB_ELE_SPEED : isCavalry ? MM.BOB_CAV_SPEED : MM.BOB_INF_SPEED;
            return { dx: 0, dy: Math.sin(tick * speed + phase) * -amp * scale };
        }

        if (state === 'DEATH') return { dx: 0, dy: 0 };

        // IDLE / ATTACK / DAMAGE：双轴呼吸漂移（x、y 频率错开，避免圆周式机械感）
        const amp = MM.SWAY_AMP * scale;
        const t = tick * MM.SWAY_SPEED + phase;
        return { dx: Math.sin(t) * amp, dy: Math.cos(t * 0.83) * amp * 0.7 };
    }

    /**
     * Draw a Legion Phalanx (3x3 Grid or Hex)
     */
    public static draw(
        unitId: string,
        ctx: CanvasRenderingContext2D,
        center: { x: number, y: number },
        state: PhalanxAnimState,
        direction: number,
        scale: number,
        troops: number,
        tick: number = 0,
        hasGeneral: boolean = false,
        isFighting: boolean = false,
        projectFn?: (lat: number, lng: number) => { x: number, y: number },
        unprojectFn?: (x: number, y: number) => { lat: number, lng: number },
        legionType: LegionType = 'infantry',
        factionId: string = 'zhonghua',
        cultureSlots: string[] | null = null,
        unitAssetsId: string = 'light_infantry',
        isPlayer: boolean = false, // [NEW] Identify plain player units
        cultureScales: number[] | null = null, // [NEW] Custom scales
        denseFront: boolean = false, // [2026-08-09 13场景阵型] 第一排 3 步兵 → 3 组 2×4（每组 8 个），贴图/动画沿用原 slot
        /** [2026-08-09 编队独立移动] 9 个格位（编队）各自的额外屏幕偏移（像素），旋转前叠加随 direction 转。
         *  每个编队独立推进时由渲染层传入，静止/非场景为 null → 与改动前逐像素一致。 */
        squadOffsets: readonly { x: number; y: number }[] | null = null,
        /** [2026-08-09 编队独立战斗] 9 个格位各自的动作状态（MOVE/ATTACK/IDLE）；null = 整军 state。
         *  仅覆盖常规动作选择，整军 DEATH/DAMAGE 仍优先（编队级不覆盖死亡/受击）。 */
        squadStates: readonly (string | null)[] | null = null,
        /** [2026-08-09 编队级朝向] 9 个格位各自的朝向（0-7，面向自己的目标）；null = 整军 direction。
         *  默认不传 → 其他 zoom 与改动前逐像素一致。 */
        squadDirections: readonly number[] | null = null,
        /** 五阵型（triangle / echelon / fish_scale / crane_wing / square）；null = 靠 slots.length 兜底（6 人=三角，否则方阵）。 */
        formationMode: FormationMode | null = null,
        /**
         * 🔴 [2026-09-23 主人定「一条线的行军模式」] 行军纵队：
         * 军团走过的轨迹（经纬度，头在前：[0] = 当前位置，往后越来越旧）。非 null = 纵队行军中。
         * null 且从没开过纵队 → 与改动前逐像素一致（乱斗不受影响）。
         */
        columnTrail: readonly { lat: number; lng: number }[] | null = null,
        /** 随军的乱入者，与士兵一起排位、一起按前后遮挡；null = 他不在这支军团 */
        rider: LegionRider | null = null,
    ): void {
        if (isQuickBattleMode()) return;   // 即时战斗里战略地图始终被底幕盖着：不画、也就不载兵种贴图
        if (!this.isLoaded) return;

        // --- 1. SETUP & CONFIG ---
        // [CLEANED] Data-driven: cultureSlots defines count. No more hardcoded legionType checks.
        let count = 9; // Default for 3x3
        let gridSize = 3; // Default 3x3
        // 五阵型（2026-08-18）：五种阵型都是 9 人，不能再靠 count===6 区分，必须显式传 formationMode。
        let formationKind: FormationMode = 'square';

        // Priority 1: Use cultureSlots length (from editor / CultureFormations.ts)
        if (cultureSlots && cultureSlots.length > 0) {
            count = cultureSlots.length;
            gridSize = 3;
            // 显式 formationMode 优先；null 时兜底：6 人=三角（旧），否则=方阵
            formationKind = formationMode ?? (count === 6 ? 'triangle' : 'square');
        } else {
            // Priority 2: Try legacy getCompositionTier fallback
            const tier = getCompositionTier(troops, legionType);
            if (tier) {
                gridSize = tier.gridSize;
                count = gridSize * gridSize;
            }
            if (LegionPhalanxDrawer.PURE_CAVALRY_LEGION_TYPES.includes(legionType)) {
                count = 9;
                gridSize = 3;
                formationKind = 'triangle';
            }
        }

        const rows = gridSize;
        const cols = gridSize;

        let strategicSlotTypes: string[] | null = null;
        if (!denseFront) {
            if (cultureSlots && cultureSlots.length > 0) {
                strategicSlotTypes = cultureSlots.map(type => this.resolveStrategicDEUnitType(type));
            } else {
                const tier = getCompositionTier(troops, legionType);
                const expandedSlots = tier ? expandCompositionSlots(tier.slots) : [];
                strategicSlotTypes = (expandedSlots.length > 0 ? expandedSlots : [unitAssetsId])
                    .map(type => this.resolveStrategicDEUnitType(type));
            }

            let waitingForActualAssets = false;
            for (const type of new Set(strategicSlotTypes)) {
                if (this.unitSpriteCache.has(type)) {
                    this.spriteLastUsed.set(type, performance.now());
                    continue;
                }
                this.ensureUnitTypeLoading(type);
                waitingForActualAssets = true;
            }
            if (waitingForActualAssets) return;
        }

        const displayedUnitAssetsId = denseFront
            ? unitAssetsId
            : (strategicSlotTypes?.[0] ?? this.resolveStrategicDEUnitType(unitAssetsId));
        let assets = this.unitSpriteCache.get(displayedUnitAssetsId);

        if (!assets && denseFront) {
            LegionPhalanxDrawer.ensureUnitTypeLoading(displayedUnitAssetsId);
            assets = this.unitSpriteCache.get(legionType);
        }
        if (!assets && denseFront) {
            assets = this.unitSpriteCache.get('mixed');
        }
        if (!assets && denseFront) {
            assets = this.unitSpriteCache.get('light_infantry');
        }
        if (!assets) {
            console.error(`❌ [LPD] CRITICAL: No assets found for ${displayedUnitAssetsId} / ${legionType}. Rendering Aborted.`);
            return;
        }

        // Base Dimension Reference (from Primary Idle)
        const refSprite = assets.IDLE[direction] || assets.IDLE[0];
        if (!refSprite) return;

        const refTotalFrames = this.getFrameCount(refSprite);

        // 🔴 [2026-09-03 主人定：不看兵种，七个阵型的间距一样] 战略地图方阵间距 = 一对常数 × scale。
        //    阵型形状只由 *_9_LAYOUT 的 (r, c) 决定 —— 同一个阵型在任何势力、任何兵种下长得一模一样。
        //    **兵种是会来回换的，间距不能跟着兵种走**，否则同一个「鱼鳞阵」换了兵就变形。
        //    数值见 src/config/LegionSpacing.ts，那里也记着被删掉的旧做法（勿写回）。
        let spacingX = STRATEGIC_SPACING_X * scale;
        let spacingY = STRATEGIC_SPACING_Y * scale;

        // 单兵绘制高，只用于 z 排序（item.y），与间距无关
        const renderH = SPRITE_BASE_H * scale;

        // [2026-08-09 13场景阵型] 13（denseFront）主阵 3×3 是「编队锚点」不是单兵位，
        // 间距按编队占位尺寸另算，与战略地图两回事。
        if (denseFront) {
            const dense = LegionPhalanxDrawer.computeDenseSpacing(
                refSprite, refTotalFrames, scale, cultureScales,
            );
            spacingX = dense.x;
            spacingY = dense.y;
        }

        // --- 2. UPDATE STATE ---
        // 全局 DEATH（整军覆灭尸体）：对齐水军——不因 isFighting=false 走和平补员/清态；
        // 用 isFighting=true 保住战中槽位，由下方 DEATH 分支画尸体，保留 CORPSE_DISPLAY_MS。
        // [2026-08-09 阵亡位置] 位置回调叠加编队推进偏移（squadOffsets 旋转前 → 转屏幕）：
        // 否则编队推进后阵亡，deadLat/deadLng 还是「原地」位置，尸体倒在没推进的原地（主人实锤）。
        // 槽位 idx → 相对军团中心的屏幕偏移（含编队推进偏移的旋转）。
        // 提成具名函数是因为**两处**要用同一口径：侵蚀阵亡（StateManager 内）与整军覆灭（下面那段）。
        const formationOffsetOf = (idx: number) => {
            const baseOff = this.getFormationOffset(idx, spacingX, spacingY, direction, legionType, rows, formationKind, count);
            const squadOff = squadOffsets && squadOffsets[idx];
            if (!squadOff) return baseOff;
            const sa = (direction + 1) * Math.PI / 4;
            const sc = Math.cos(sa);
            const ss = Math.sin(sa);
            return {
                x: baseOff.x + squadOff.x * sc - squadOff.y * ss,
                y: baseOff.y + squadOff.x * ss + squadOff.y * sc,
            };
        };
        // 🔴 [2026-09-23] 剧本模式行军纵队 / 展开成阵的过渡：每格位的当前偏移（null = 不在纵队也不在过渡 → 走原阵型）
        const riderPost = rider ? this.riderOffset(unitId, rider.row, formationKind, count, spacingX, spacingY, direction, tick) : null;
        const column = (!denseFront && projectFn)
            ? this.columnOffsets(unitId, count, center, spacingY, columnTrail, projectFn,
                (idx) => (idx === count ? riderPost! : formationOffsetOf(idx)), tick,
                rider ? (rider.row === 3 ? 'commander' : this.rowStart(formationKind, rider.row)) : null)
            : null;
        if (column?.dirs) squadDirections = column.dirs;
        const slotOffsetOf = (idx: number) => column?.offsets[idx] ?? formationOffsetOf(idx);

        const currentState = LegionPhalanxStateManager.update(
            unitId, troops, rows, cols, count, direction, tick,
            isFighting || state === 'DEATH',
            center, unprojectFn,
            slotOffsetOf,
            // [2026-08-09 编队级阵亡] 13 场景（denseFront）：关闭整军随机侵蚀，
            // 槽位死亡改由 squadStates[i]='DEATH' 逐编队驱动（见下方 effState==='DEATH' 分支）。
            // 8/9/10 denseFront=false → skipErosion=false → 整军侵蚀逐像素不变。
            denseFront,
        );

        // 整军 DEATH 且兵力归零：残留 ALIVE 格一并标死，避免只画「活着的站桩」
        if (state === 'DEATH' && troops <= 0) {
            for (let i = 0; i < currentState.slots.length; i++) {
                const slot = currentState.slots[i];
                if (slot.state === 'ALIVE') {
                    slot.state = 'DYING';
                    if (slot.deathDirection === undefined) {
                        slot.deathDirection = Math.floor(Math.random() * 8);
                    }
                    slot.stateStartTime = tick;
                    /* 🔴 [2026-09-13 主人报障「战败军团的尸体像漂浮，还会动」] 这里以前只改 state，
                     *   **没钉世界坐标** —— 而绘制那边（本函数下面）是
                     *     `if (DEAD|DYING && deadLat && deadLng) 用 projectFn(deadLat,deadLng)`
                     *     `else drawX = center.x + 当前编队偏移`
                     *   没有 deadLat 就落进 else：尸体每帧跟着**军团中心 + 实时编队偏移**走，
                     *   地图一平移、朝向一变，整片尸体就跟着飘、跟着转。
                     *   侵蚀阵亡（LegionPhalanxState 的 Erosion 分支）早就钉了 deadLat/deadLng，
                     *   编队级阵亡 2026-08-10 也补过，唯独**整军覆灭**这条漏了 ——
                     *   而「战败军团」正好全走这条（兵力一次归零，侵蚀每帧只杀 5%，轮不到它）。
                     *   口径与那两处完全一致：同一个 slotOffsetOf + unproject(center+offset)。 */
                    const off = slotOffsetOf(i);
                    slot.deadOffsetX = off.x;
                    slot.deadOffsetY = off.y;
                    if (unprojectFn) {
                        const world = unprojectFn(center.x + off.x, center.y + off.y);
                        slot.deadLat = world.lat;
                        slot.deadLng = world.lng;
                    }
                }
            }
        }

        this.resetPool();
        const activeItems: { y: number, drawParams: any }[] = [];
        const totalSlots = currentState.slots.length;

        // --- 3. RENDER LOOP ---
        // [NEW] Spawn Animation Progress（整军 DEATH 尸体不走出场渐显，避免「先全透明」像直接消失）
        const spawnDuration = 800;
        const timeAlive = tick - (currentState.spawnTick || 0);
        const isSpawning = state !== 'DEATH' && timeAlive < spawnDuration && timeAlive >= 0;

        // B. Select Sprite Set & Identify Unit Type (Moved Up for Logic)
        // 格位之后接着画渐隐中的旧身影（循环里可能当场新增，长度现读）
        for (let n = 0; n < totalSlots + currentState.ghosts.length; n++) {
            const ghost = n < totalSlots ? null : currentState.ghosts[n - totalSlots];
            const i = ghost ? ghost.index : n;
            const slot = ghost ? ghost.slot : currentState.slots[n];
            // [2026-08-09 编队独立战斗] 编队级动作/朝向：squadStates/squadDirections 逐格位覆盖；
            // 整军 DEATH/DAMAGE 仍优先（编队级不覆盖死亡/受击）。默认 null → 整军 state/direction，其他 zoom 不变。
            const effState: PhalanxAnimState = (state === 'DEATH' || state === 'DAMAGE')
                ? state
                : ((squadStates?.[i] ?? state) as PhalanxAnimState);
            const effDir = squadDirections?.[i] ?? direction;
            // [2026-08-10] 13 场景槽位生死的**唯一权威**是编队级 squadStates（整军侵蚀/复活已门控关闭）。
            // 这里补上「编队活着但槽位还是尸体」的回正：进 13 之前在 8/9/10 被整军侵蚀杀掉的槽位，
            // 若不回正就永远缺人（复活逻辑已随侵蚀一起关掉，不会再帮忙补）。
            if (denseFront && squadStates && squadStates[i] && squadStates[i] !== 'DEATH'
                && state !== 'DEATH' && slot.state !== 'ALIVE') {
                slot.state = 'ALIVE';
                slot.stateStartTime = tick;
                slot.deathDirection = undefined;
                slot.deadOffsetX = undefined;
                slot.deadOffsetY = undefined;
                slot.deadLat = undefined;
                slot.deadLng = undefined;
            }
            let currentSet = assets;
            let resolvedUnitType = unitAssetsId; // Default

            // [NEW] 14-culture formation slots override
            if (cultureSlots && i < cultureSlots.length) {
                resolvedUnitType = denseFront
                    ? cultureSlots[i]
                    : (strategicSlotTypes?.[i] ?? this.resolveStrategicDEUnitType(cultureSlots[i]));
                const loadedSet = this.unitSpriteCache.get(resolvedUnitType);
                if (loadedSet) {
                    currentSet = loadedSet;
                    LegionPhalanxDrawer.spriteLastUsed.set(resolvedUnitType, performance.now());
                } else if (!denseFront) {
                    LegionPhalanxDrawer.ensureUnitTypeLoading(resolvedUnitType);
                    continue;
                } else {
                    LegionPhalanxDrawer.ensureUnitTypeLoading(resolvedUnitType);
                }
            } else {
                // [GENERIC FALLBACK] 
                // If no cultureSlots are defined (e.g. legacy or unconfigured army),
                // attempt to resolve via generic getCompositionTier data structure.
                const tier = getCompositionTier(troops, legionType);
                if (tier) {
                    const expandedSlots = expandCompositionSlots(tier.slots);
                    const slotUnitType = expandedSlots[i] || unitAssetsId;
                    resolvedUnitType = denseFront
                        ? slotUnitType
                        : (strategicSlotTypes?.[i] ?? this.resolveStrategicDEUnitType(slotUnitType));
                    const loadedSet = this.unitSpriteCache.get(resolvedUnitType);
                    if (loadedSet) {
                        currentSet = loadedSet;
                        LegionPhalanxDrawer.spriteLastUsed.set(resolvedUnitType, performance.now());
                    } else if (!denseFront) {
                        LegionPhalanxDrawer.ensureUnitTypeLoading(resolvedUnitType);
                        continue;
                    } else {
                        LegionPhalanxDrawer.ensureUnitTypeLoading(resolvedUnitType);
                    }
                }
            }

            // 渐隐的旧兵用旧兵种；现役格位换了兵种 → 旧兵渐隐、新兵渐显
            if (ghost?.unitType) {
                const old = this.unitSpriteCache.get(ghost.unitType);
                if (old) { currentSet = old; resolvedUnitType = ghost.unitType; }
            } else if (!ghost && !denseFront) {
                if (slot.unitType && slot.unitType !== resolvedUnitType) {
                    currentState.ghosts.push({ index: i, slot: { ...slot }, start: tick, unitType: slot.unitType });
                    slot.bornAt = tick;
                }
                slot.unitType = resolvedUnitType;
            }

            // A. Calculate Position
            let drawX: number, drawY: number;
            let dynamicScale = 1.0;
            let dynamicAlpha = 1.0;

            // [NEW] Spawn Animation
            if (isSpawning) {
                const cx = (cols - 1) / 2;
                const cy = (rows - 1) / 2;
                const r = Math.floor(i / cols);
                const c = i % cols;
                const dist = Math.sqrt((r - cy) ** 2 + (c - cx) ** 2);

                const delay = dist * 50;
                const unitTime = timeAlive - delay;

                if (unitTime < 0) {
                    dynamicScale = 0;
                    dynamicAlpha = 0;
                } else {
                    const progress = Math.min(1, unitTime / 400);
                    const back = (t: number) => {
                        const c1 = 1.70158;
                        const c3 = c1 + 1;
                        return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
                    };
                    dynamicScale = back(progress);
                    dynamicAlpha = progress;
                }
            } else {
                dynamicScale = 1.0;
                dynamicAlpha = 1.0;
            }

            if (ghost) dynamicAlpha *= 1 - (tick - ghost.start) / FIGURE_FADE_MS;
            else if (slot.bornAt !== undefined) dynamicAlpha *= Math.min(1, (tick - slot.bornAt) / FIGURE_FADE_MS);

            // Skip if invisible
            if (dynamicAlpha <= 0.01) continue;

            const baseOffset = this.getFormationOffset(i, spacingX, spacingY, direction, legionType, rows, formationKind, count);
            // [2026-08-09 编队独立移动] 每编队独立推进偏移（像素，旋转前叠加随 direction 转）：
            // getFormationOffset 有缓存（key 不含偏移），返回的是共享对象 → 只读，另建新对象叠加。
            let drawOffset = baseOffset;
            // 🔴 [2026-09-23] 剧本模式行军纵队 / 展开过渡：直接用纵队偏移（已含过渡插值）
            const colOff = column?.offsets[i];
            const squadOff = squadOffsets && squadOffsets[i];
            if (squadOff) {
                const sa = (direction + 1) * Math.PI / 4;
                const sc = Math.cos(sa);
                const ss = Math.sin(sa);
                drawOffset = {
                    x: baseOffset.x + squadOff.x * sc - squadOff.y * ss,
                    y: baseOffset.y + squadOff.x * ss + squadOff.y * sc,
                };
            }
            if (colOff) drawOffset = colOff;
            if (ghost && i >= totalSlots && slot.off) drawOffset = slot.off;   // 减掉的格位留在原处淡出
            else if (!ghost) slot.off = drawOffset;
            drawX = center.x + drawOffset.x;
            drawY = center.y + drawOffset.y;

            if ((slot.state === 'DEAD' || slot.state === 'DYING') && slot.deadLat && slot.deadLng && projectFn) {
                const proj = projectFn(slot.deadLat, slot.deadLng);
                drawX = proj.x;
                drawY = proj.y;
            } else if (isFighting && slot.state !== 'DEAD' && slot.state !== 'DYING') {
                // 3. JITTER
                // 【2026-08-10 修】13 场景（denseFront）跳过 jitter：主阵间距被放大到编队占位
                // （spacingX ≈ 4 兵宽 ≈ 400px）后，jitterAmt = 8×(spacingX/35) ≈ 91px，
                // 比步兵列距（75px）还大 → 子兵被随机打散、兵与兵交叉重叠，
                // 编队视觉中心偏离锚点（主人实锤「锚点交叉」）。
                // 13 演出档要的是围绕编队中心的严格对称排列；8/9/10 denseFront=false 不变。
                const jitterAmt = denseFront ? 0 : 8 * (spacingX / 35);
                const seed = (i * 9301 + 49297) % 233280;
                const rnd = seed / 233280.0;
                drawX += (rnd - 0.5) * jitterAmt;
                drawY += ((1.0 - rnd) - 0.5) * jitterAmt;
            }

            // 3.5 方阵微动（2026-07-18 主人定：行军 bob + 待机 sway，全项目只此一处）
            // 仅活体士兵；尸体保持静止，出生渐显期不叠加（缩放入场本身已足够动感）
            if (slot.state === 'ALIVE' && !isSpawning) {
                // [2026-08-09 编队独立战斗] 微动按编队级状态（推进中走 bob，到位 sway）
                const mm = LegionPhalanxDrawer.getMicroMotion(i, effState, resolvedUnitType, tick, scale);
                drawX += mm.dx;
                drawY += mm.dy;
            }

            // C. Select Specific Sprite based on State
            // (Note: currentSet is already selected above)
            let rawSprite: HTMLImageElement | undefined;
            let animState = state; // Default to global state

            if (slot.state === 'DYING' || slot.state === 'DEAD') {
                const deathDir = slot.deathDirection ?? direction;
                const picked = LegionPhalanxDrawer.pickDeathFrame(currentSet, deathDir);
                rawSprite = picked.sprite;
                animState = picked.state;
            } else if (state === 'DEATH') {
                // [2026-05-30] 全局 DEATH 状态 (ArmyEditor 预览用)
                // 每兵真随机朝向 (Math.random) + 起始时间
                // slot.deathDirection 设一次后缓存, 不闪
                if (slot.deathDirection === undefined) {
                    slot.deathDirection = Math.floor(Math.random() * 8);
                    slot.stateStartTime = tick;
                }
                const pickedGlobal = LegionPhalanxDrawer.pickDeathFrame(currentSet, slot.deathDirection);
                rawSprite = pickedGlobal.sprite;
                animState = pickedGlobal.state;
            } else if (effState === 'DEATH') {
                // [2026-08-09 编队级阵亡] 编队独立死亡：首次进入把槽位转 DYING
                // （设死亡朝向/起始帧），后续帧走 slot DYING/DEAD 分支播死亡动画 +
                // 尸体保留——与整军侵蚀死亡同构。死亡位置 = 当前位置（drawX/drawY 已含
                // squadOffsets 推进偏移，未设 deadLat 时 950 行直接用当前坐标画尸体）。
                if (slot.state === 'ALIVE') {
                    slot.state = 'DYING';
                    slot.stateStartTime = tick;
                    slot.deathDirection = Math.floor(Math.random() * 8);
                    // 【2026-08-10 修】尸体必须钉在**地面世界坐标**，与侵蚀死亡同一套（见 LegionPhalanxState
                    // 的 deadLat/deadLng）。原来只改 slot.state，954 行的锚定条件不成立 → 尸体退回
                    // 「军团 center + 冻结偏移」，军团一动尸体就跟着飘走（主人此前实锤过同类问题）。
                    // drawX/drawY 已含本编队推进偏移，倒在推进到的位置，不是出发点。
                    if (unprojectFn) {
                        const world = unprojectFn(drawX, drawY);
                        slot.deadLat = world.lat;
                        slot.deadLng = world.lng;
                        slot.deadOffsetX = drawX - center.x;
                        slot.deadOffsetY = drawY - center.y;
                    }
                }
                const deathDir = slot.deathDirection ?? direction;
                const pickedSquad = LegionPhalanxDrawer.pickDeathFrame(currentSet, deathDir);
                rawSprite = pickedSquad.sprite;
                animState = pickedSquad.state;
            } else if (effState === 'DAMAGE') {
                animState = 'DAMAGE';
                rawSprite = currentSet.DAMAGE[effDir] || currentSet.DAMAGE[0];
            } else if (effState === 'ATTACK') {
                // [2026-08-10 修·动作定格] animState 必须跟随编队级状态——它驱动下方帧循环，
                // 漏设时整军兜底 IDLE 会把攻击/移动动画锁死在第 0 帧（主人实锤「没有动作」）。
                animState = 'ATTACK';
                // [2026-08-09 消失修复·进入条件] 轮播只在 SHOOT/CHARGE「本方向帧真实可用」时进——
                // 原来只看数组非空，元素未加载完(complete=false)时取到无效帧 → 1037 跳过整格消失（主人实锤弓骑闪没）。
                // 🔴 [2026-09-05] **不许跨方向回退**（原来是 `?? SHOOT[0]`）。
                //    帧框 dynDir 是按 effDir 取的，贴图却退回方向 0 → 切片宽度与 hotspot 全错位，
                //    画出来是碎片而不是「换个朝向的兵」。缺这个方向就让它落到下面用同方向的 ATTACK。
                const shootFrame = (currentSet as any).SHOOT?.[effDir];
                const chargeFrame = (currentSet as any).CHARGE?.[effDir];
                if (shootFrame && chargeFrame && shootFrame.complete && chargeFrame.complete) {
                    const cycleDuration = 4000;
                    // [2026-08-10 每个编队单独] 13 场景（denseFront）：轮播加格位相位，
                    // 9 编队按 450ms 间隔铺满一圈，各自节奏；8/9/10 denseFront=false → 纯全局 tick 逐像素不变。
                    const cyclePhase = ((tick + (denseFront ? i * 450 : 0)) % cycleDuration) / cycleDuration;
                    if (cyclePhase < 0.25) rawSprite = shootFrame;
                    else if (cyclePhase < 0.50) rawSprite = chargeFrame;
                    else if (cyclePhase < 0.75) rawSprite = currentSet.ATTACK[effDir] || currentSet.ATTACK[0];
                    else rawSprite = shootFrame;
                } else {
                    // 同上：优先本方向的 SHOOT，没有就用**本方向**的 ATTACK；
                    // 只有本方向两者都缺才退方向 0（那时帧框也会跟着退，见下方 dynSpriteDir）。
                    rawSprite = (currentSet as any).SHOOT?.[effDir]
                        || currentSet.ATTACK[effDir]
                        || currentSet.ATTACK[0];
                }
            } else if (effState === 'MOVE') {
                animState = 'MOVE';
                rawSprite = currentSet.MOVE[effDir] || currentSet.MOVE[0];
            } else {
                animState = 'IDLE';
                rawSprite = currentSet.IDLE[effDir] || currentSet.IDLE[0];
            }

            // Fallback to IDLE if specific action missing
            if (!rawSprite && effState !== 'IDLE') {
                rawSprite = currentSet.IDLE[effDir] || currentSet.IDLE[0];
                animState = 'IDLE';   // 帧框跟着图走（下同）
            }

            // [2026-08-09 消失修复·兜底] 素材未加载完(complete=false / naturalWidth=0)时
            // 退待命帧再试一次——原 1033 兜底只处理「空」，漏掉「加载中」→ 整格消失（主人实锤）。
            // 加载完成自动恢复攻击帧，观众几乎察觉不到。
            if (!rawSprite || !rawSprite.complete || rawSprite.naturalWidth === 0) {
                rawSprite = currentSet.IDLE[effDir] || currentSet.IDLE[0];
                if (!rawSprite || !rawSprite.complete || rawSprite.naturalWidth === 0) continue;
                animState = 'IDLE';
            }

            // D. Tinting (Apply Tint)
            // Ideally we cache this, but SpriteTinter has internal cache
            const tintedSprite = SpriteTinter.getTintedSprite(rawSprite, factionId);
            if (!tintedSprite) continue;

            // E. Frame Calculation
            // 🔴 AoE2 DE 动态帧框：帧数/box 尺寸/hotspot 从元数据读；无 dyn = S10DB 正方形帧（getFrameCount）。
            const dynEntry = currentSet.dyn?.[animState];
            // 🔴 [2026-08-15 尸体贴图错乱修复] 死亡动画的朝向是 slot.deathDirection（随机 0-7），
            //    不是编队朝向 effDir。dyn 帧框必须跟着「实际贴图朝向」走——否则 frameW/frameH 用了
            //    错方向的 box（东/西向 120×64 vs 南向 40×112），帧切片 sx=fr*frameW 错位、跨帧切到邻帧内容，
            //    靠旗/身体被切碎、尸体贴图错乱（主人实锤「尸体贴图都不正确」）。
            const dynSpriteDir = animState === 'DEATH' ? (slot.deathDirection ?? direction) : effDir;
            const borrowed = this.borrowedFrame(rawSprite, tintedSprite);
            const dynDir = borrowed?.box ?? this.metaDirFor(dynEntry, dynSpriteDir);
            const spriteTotalFrames = borrowed?.frames ?? (dynEntry ? dynEntry.frames : this.getFrameCount(tintedSprite));
            let currentFrameIndex = 0;

            if (slot.state === 'ALIVE') {
                if (animState === 'DEATH') {
                    // [2026-05-30] DEATH 不循环, 播 1 次冻结末帧
                    const startT = slot.stateStartTime || tick;
                    const timeDead = tick - startT;
                    // 对齐 zoom13 战术模式的整轮时长（见 DEATH_ANIM_TOTAL_MS）：
                    //   DE 全帧素材按整轮动态算，S10DB 8 帧素材保持 150ms/帧不变。
                    const deathFrame = Math.floor(timeDead / (dynEntry ? DEATH_ANIM_TOTAL_MS / spriteTotalFrames : 150));
                    currentFrameIndex = Math.min(deathFrame, spriteTotalFrames - 1);
                } else if (animState === 'MOVE' || animState === 'ATTACK' || animState === 'DAMAGE') {
                    // 帧循环
                    // [2026-08-10 每个编队单独] 13 场景（denseFront）：stagger = i（步长 1 与任何帧数互质，
                    // 相邻编队必不同相，9 格全铺满）；8/9/10 denseFront=false → 原 i*2（4 帧素材只有 2 种相位）逐像素不变。
                    const stagger = denseFront ? i : i * 2;
                    // [2026-08-15 主人：ZOOM10 动作太慢] 根因：固定 frameMs（150/75）是 S10DB 8 帧素材时代的遗留，
                    //   DE 全帧素材（30~60 帧）按固定值播 → 移动慢 5 倍、攻击慢 2 倍。
                    //   改为对齐 zoom13 已定稿节奏 + AoE2 DE 原生（DAT frame_duration 实测 walk≈30ms / attack≈37ms）：
                    //   DE 素材按帧数动态算（移动整轮 1s / 攻击整轮 1.5s）；S10DB 8 帧素材保持原速不动。
                    // 🔴 [2026-10-24] 借用 move 图当攻击动作的英雄（DE 无攻击动作，如诸葛亮）：
                    //   帧框已按 move 动作对齐，整轮也要按 move 的 1s 播 —— 否则同一个行走循环被拉成 1.5s（慢放）。
                    const attackBorrowsMove = animState === 'ATTACK'
                        && (currentSet as any).dynSrcAction?.ATTACK === 'move';
                    const frameMs = dynEntry
                        ? ((animState === 'ATTACK' && !attackBorrowsMove ? 1500 : 1000) / spriteTotalFrames)
                        : (animState === 'ATTACK' ? 75 : 150);
                    currentFrameIndex = Math.floor((tick / frameMs) + stagger) % spriteTotalFrames;
                } else {
                    // IDLE: Force Frame 0
                    currentFrameIndex = 0;
                }
            } else if (slot.state === 'DYING' || slot.state === 'DEAD') {
                // Death Animation
                if (spriteTotalFrames === 1) {
                    currentFrameIndex = 0; // Single frame corpse
                } else {
                    const timeDead = tick - slot.stateStartTime;
                    // 对齐 zoom13 战术模式的整轮时长（见 DEATH_ANIM_TOTAL_MS），S10DB 保持 150ms/帧。
                    const deathFrame = Math.floor(timeDead / (dynEntry ? DEATH_ANIM_TOTAL_MS / spriteTotalFrames : 150));
                    currentFrameIndex = Math.min(deathFrame, spriteTotalFrames - 1);
                }

                // Transition to fully DEAD if anim done
                if (currentFrameIndex >= spriteTotalFrames - 1) {
                    slot.state = 'DEAD';
                }
            }

            // F. Prepare Draw
            // 🔴 AoE2 DE 动态帧框（hotspot 对齐）：帧宽/帧高/hotspot 从元数据读，统一缩放 s，hotspot 对齐单位位置。
            //    S10DB 正方形帧：帧宽=宽/帧数，中心对齐（原逻辑不变）。
            const frameW = dynDir ? dynDir.fw : tintedSprite.width / spriteTotalFrames;
            const frameH = dynDir ? dynDir.fh : tintedSprite.height;
            const frameCol = currentFrameIndex;

            // Pool Item
            const item = this.getPooledItem();
            item.y = drawY + renderH / 2;

            item.drawParams.img = tintedSprite;
            item.drawParams.sx = frameCol * frameW;
            item.drawParams.sy = 0;
            item.drawParams.sw = frameW;
            item.drawParams.sh = frameH;
            item.drawParams.alpha = dynamicAlpha; // Store Alpha

            let scalingFactor = 1.0; // [USER REQUEST] Default to 1.0 exactly.

            // [DYNAMIC RENDERING]
            // If the user has saved custom culture scales from the editor, 
            // those scales OVERRIDE the legacy perspective scaling entirely
            // to ensure 100% visual consistency with the editor's UI grid.
            if (cultureScales && i < cultureScales.length) {
                scalingFactor = cultureScales[i];
            }
            // 🔴 [2026-10-09 主人令「所有战略，战术，所有兵模显示的比例都应该一致」]
            //   尺寸倍率 sz（WarTypes，主人定的「这个兵种该多大」）**以前只在 13 战术生效**
            //   （Scene13WarLayer：UNIT_PX × sz / 64），战略地图这一路根本没读它 ——
            //   于是同一个兵种在两个模式里相对大小不同：战象（sz 0.55~0.8）在地图上比 13 里大 1.25~1.8 倍，
            //   骑兵（sz 1.15/1.2）在地图上小 13%。这里补上，两处同源。
            //   与 13 的分工：13 只乘 sz（场地按 dat 真值占地半径排布，素材原大即正确）；
            //   地图再乘一遍战车阵型适配比例（那 16 处曾丢，现已收进 getDefaultScaleForUnitType）。
            scalingFactor *= WAR_TYPES[resolvedUnitType]?.sz ?? 1;
            // Apply dynamic scale (spawn animation etc.) into the single scaling factor
            scalingFactor *= dynamicScale;

            // 战略地图军团兵模：非 13 单兵绘制基准 54 → 58（2026-09-01 主人「军团稍大一点」）；
            // 13（denseFront）保持 60 不动，13 的对位/前缘半径按 60 算（见 computeDenseSpacing）。
            const baseHeight = denseFront ? 60 : SPRITE_BASE_H;
            if (dynDir) {
                // 🔴 DE：统一缩放 s（站立高度 64 参考），hotspot(canvas中心) 对齐单位位置，脚底随动作浮动。
                const s = baseHeight * scale * scalingFactor / 64;
                item.drawParams.dx = drawX - dynDir.hx * s;
                item.drawParams.dy = drawY - dynDir.hy * s;
                item.drawParams.dw = frameW * s;
                item.drawParams.dh = frameH * s;
            } else {
                // S10DB：中心对齐（原逻辑，height-based sizing，脚底不参与）
                const currentRatio = frameW / frameH;
                const frameHeightNorm = frameH / this.S10DB_REF_FRAME_H;
                const targetH = baseHeight * scale * scalingFactor * frameHeightNorm;
                const targetW = targetH * currentRatio;
                item.drawParams.dx = drawX - targetW / 2;
                item.drawParams.dy = drawY - targetH * 0.5;
                item.drawParams.dw = targetW;
                item.drawParams.dh = targetH;
            }

            // [DEBUG] One-time dimension check
            if (!(LegionPhalanxDrawer as any)._debugLogDone && unitAssetsId === 'huaxia_infantry' && (i === 0 || i === 6)) {
                console.log(`🔍 [LPD Analysis] Slot ${i} (${i === 0 ? 'Infantry' : 'Crossbow'}):`,
                    `NatSize: ${tintedSprite.width}x${tintedSprite.height}`,
                    `Frames: ${spriteTotalFrames}`,
                    `FrameSize: ${frameW.toFixed(1)}x${frameH}`,
                    `Ratio: ${(frameW / frameH).toFixed(2)}`,
                    `Render: ${item.drawParams.dw.toFixed(1)}x${item.drawParams.dh.toFixed(1)}`
                );
                if (i === 6) (LegionPhalanxDrawer as any)._debugLogDone = true;
            }

            // [2026-08-10 调试可视化] 13 场景显示编队外框（DEV 门控，生产剥离）：
            // 青色旋转矩形 = 编队占位（宽×纵深按兵种），红短线 = 朝向。
            // 用途：直观检查编队间距 / 接触线 / 「隔空」到底隔多远。
            if (denseFront && import.meta.env.DEV) {
                LegionPhalanxDrawer.debugDrawSquadBox(
                    ctx, drawX, drawY, direction,
                    item.drawParams.dw, item.drawParams.dh, resolvedUnitType,
                );
            }

            // [2026-08-09 13场景阵型] 步兵格 → 4×2 小阵（8 人）/ 骑兵格 → 1-2-3 三角（6 人）/ 远程格 → 2×3（6 人）
            // 克隆同一 slot 的绘制参数（共享状态：同生同死同动画），各自独立战斗单位。
            // 按兵种类型判定：步兵展开 4 列×2 排；骑兵展开 1-2-3 三角；远程展开 2 排×3 列；象兵保持单格。
            if (denseFront && LegionPhalanxDrawer.isInfantryType(resolvedUnitType)) {
                // [2026-08-10 主人：步兵 5×2 十人方阵] 5 列 × 2 排（10 人），排距 0.4（第二排往前）。
                // 🔴 改这里必须同步 getSquadSupportRadius（步兵 halfX/halfY）、
                //    getSquadWidthFactor（= 列并集）、debug depth（= 排并集）。
                const SUB_ROWS = 2; // 2 排（纵深，第二排往前：排距 0.4）
                const SUB_COLS = 5; // 5 列（横向）
                // 子间距：横向列距 = 兵宽 × 0.75，纵深排距 = 兵高 × 0.4（紧凑）
                const subSpacingX = item.drawParams.dw * 0.75;
                const subSpacingY = item.drawParams.dh * 0.4;
                // 锚点 = 本格位中心（item.drawParams.dx/dy 已含 baseOffset 偏移）。
                // 🔴 不再减 baseOffset：item.drawParams.dx 本身就 = center + baseOffset - w/2，
                //    再减 baseOffset 会把 9 个编队全部拉回军团中心重叠（主人实锤「步兵挤成一团」根因，2026-08-09 修）。
                // 🔴 子偏移必须先按「阵内坐标」算，再用 direction 旋转到屏幕——
                //    直接沿屏幕 X 轴排会在军团朝东西时变成纵向（主人截图实锤「竖着」）。
                // 旋转矩阵（与 getFormationOffset 同款：angle = (direction+1)*π/4）
                const fAngle = (direction + 1) * Math.PI / 4;
                const fCos = Math.cos(fAngle);
                const fSin = Math.sin(fAngle);
                const toScreen = (ox: number, oy: number) => ({
                    x: ox * fCos - oy * fSin,
                    y: ox * fSin + oy * fCos,
                });
                for (let sub = 0; sub < SUB_ROWS * SUB_COLS; sub++) {
                    const sr = Math.floor(sub / SUB_COLS); // 0..1
                    const sc = sub % SUB_COLS;             // 0..3
                    const subItem = this.getPooledItem();
                    const dp = subItem.drawParams;
                    dp.img = item.drawParams.img;
                    dp.sx = item.drawParams.sx;
                    dp.sy = item.drawParams.sy;
                    dp.sw = item.drawParams.sw;
                    dp.sh = item.drawParams.sh;
                    // [2026-08-10 5×2 十人方阵·交错] 第二排插第一排间隙（主人 08-09 定的交错，
                    // 5×2 改成对齐后被主人否：「怎么前后对齐啦」）。
                    // 对称交错：排 0 起点 -2.25、排 1 起点 -1.75（偏 +0.5 插缝），并集 ±2.25 列距
                    const localX = ((sr === 0 ? -2.25 : -1.75) + sc) * subSpacingX;
                    const localY = (sr - 0.5) * subSpacingY;
                    const scr = toScreen(localX, localY);
                    dp.dx = item.drawParams.dx + scr.x;
                    dp.dy = item.drawParams.dy + scr.y;
                    subItem.y = item.y + scr.y;
                    dp.dw = item.drawParams.dw;
                    dp.dh = item.drawParams.dh;
                    dp.alpha = item.drawParams.alpha;
                    dp.scale = item.drawParams.scale;
                    activeItems.push(subItem);
                }
            } else if (denseFront && LegionPhalanxDrawer.isCavalryType(resolvedUnitType)) {
                // 1-2-3 等腰三角（6 人）：尖端在前（排 0 单骑），两翼展开（排 1 双骑 / 排 2 三骑）
                // 子间距：翼展(上下) = 兵宽 × 0.64，纵深(前后) = 兵高 × 0.60。
                // 🔴 2026-08-16 主人改：原 0.32/0.35 太挤 → 6 骑叠成圆团、1-2-3 楔形被压没（实机截图实锤）。
                //    放大到 0.64/0.60 让楔形肉眼可见。改此值须同步 getSquadSupportRadius / getSquadWidthFactor / debug depth。
                const triSpacingX = item.drawParams.dw * 0.64;
                const triSpacingY = item.drawParams.dh * 0.60;
                const cAngle = (direction + 1) * Math.PI / 4;
                const cCos = Math.cos(cAngle);
                const cSin = Math.sin(cAngle);
                const toScreenC = (ox: number, oy: number) => ({
                    x: ox * cCos - oy * cSin,
                    y: ox * cSin + oy * cCos,
                });
                for (let sub = 0; sub < 6; sub++) {
                    const pos = LegionPhalanxDrawer.TRIANGLE_LAYOUT[sub] ?? LegionPhalanxDrawer.TRIANGLE_LAYOUT[0];
                    const subItem = this.getPooledItem();
                    const dp = subItem.drawParams;
                    dp.img = item.drawParams.img;
                    dp.sx = item.drawParams.sx;
                    dp.sy = item.drawParams.sy;
                    dp.sw = item.drawParams.sw;
                    dp.sh = item.drawParams.sh;
                    // 阵内坐标：X = c × 0.7×triSpacingX（横向），Y = (r-1) × triSpacingY（纵深，尖端 r=0 在前）
                    const scrC = toScreenC(pos.c * triSpacingX * 0.7, (pos.r - 1.0) * triSpacingY);
                    dp.dx = item.drawParams.dx + scrC.x;
                    dp.dy = item.drawParams.dy + scrC.y;
                    subItem.y = item.y + scrC.y;
                    dp.dw = item.drawParams.dw;
                    dp.dh = item.drawParams.dh;
                    dp.alpha = item.drawParams.alpha;
                    dp.scale = item.drawParams.scale;
                    activeItems.push(subItem);
                }
            } else if (denseFront && LegionPhalanxDrawer.isRangedType(resolvedUnitType)) {
                // [2026-08-10 主人：远程弓手/弩手改为和步兵一样] 5×2 十人方阵（同步兵）。
                // 🔴 改这里必须同步 getSquadSupportRadius（远程 halfX/halfY）、
                //    getSquadWidthFactor、debug depth。
                const subSpacingX = item.drawParams.dw * 0.75;
                const subSpacingY = item.drawParams.dh * 0.4;
                // 旋转矩阵（与步兵/骑兵同款）：方阵随军团 direction 转向，斜向行军不滑步
                const rAngle = (direction + 1) * Math.PI / 4;
                const rCos = Math.cos(rAngle);
                const rSin = Math.sin(rAngle);
                const toScreenR = (ox: number, oy: number) => ({
                    x: ox * rCos - oy * rSin,
                    y: ox * rSin + oy * rCos,
                });
                const R_COLS = 5;
                const R_ROWS = 2;
                for (let sub = 0; sub < R_ROWS * R_COLS; sub++) {
                    const sr = Math.floor(sub / R_COLS); // 0..1
                    const sc = sub % R_COLS;             // 0..4
                    const subItem = this.getPooledItem();
                    const dp = subItem.drawParams;
                    dp.img = item.drawParams.img;
                    dp.sx = item.drawParams.sx;
                    dp.sy = item.drawParams.sy;
                    dp.sw = item.drawParams.sw;
                    dp.sh = item.drawParams.sh;
                    // 阵内相对坐标（5 列交错：排 0 起点 -2.25 / 排 1 起点 -1.75 插缝；2 排 ±0.5）
                    const localX = ((sr === 0 ? -2.25 : -1.75) + sc) * subSpacingX;
                    const localY = (sr - 0.5) * subSpacingY;
                    const scr = toScreenR(localX, localY);
                    dp.dx = item.drawParams.dx + scr.x;
                    dp.dy = item.drawParams.dy + scr.y;
                    subItem.y = item.y + scr.y;
                    dp.dw = item.drawParams.dw;
                    dp.dh = item.drawParams.dh;
                    dp.alpha = item.drawParams.alpha;
                    dp.scale = item.drawParams.scale;
                    activeItems.push(subItem);
                }
            } else if (denseFront && LegionPhalanxDrawer.isSiegeType(resolvedUnitType)) {
                // 1×4 一字横排（2026-08-10 主人「把大象排成一排不要2*2了」——与冲车
                // 4 台一排同风格）。子间距横向 = 兵宽 × 0.75（步兵同款，紧凑）。
                // 🔴 改这里必须同步 getSquadSupportRadius 的攻城 halfX（= 1.5×间距）
                //    与 getSquadWidthFactor（= 3×间距 + 1 精灵）。
                const subSpacingX = item.drawParams.dw * 0.75;
                const subSpacingY = item.drawParams.dh * 0.5;
                // 旋转矩阵（与步兵/骑兵同款）：器械方阵随军团 direction 转向
                const sAngle = (direction + 1) * Math.PI / 4;
                const sCos = Math.cos(sAngle);
                const sSin = Math.sin(sAngle);
                const toScreenS = (ox: number, oy: number) => ({
                    x: ox * sCos - oy * sSin,
                    y: ox * sSin + oy * sCos,
                });
                const S_COLS = 4;
                const S_ROWS = 1;
                for (let sub = 0; sub < S_ROWS * S_COLS; sub++) {
                    const sr = Math.floor(sub / S_COLS); // 0
                    const sc = sub % S_COLS;             // 0..3
                    const subItem = this.getPooledItem();
                    const dp = subItem.drawParams;
                    dp.img = item.drawParams.img;
                    dp.sx = item.drawParams.sx;
                    dp.sy = item.drawParams.sy;
                    dp.sw = item.drawParams.sw;
                    dp.sh = item.drawParams.sh;
                    // 阵内相对坐标（单排居中：y = 0）→ 旋转到屏幕；y 深度排序用旋转后 y
                    const localX = (sc - 1.5) * subSpacingX;
                    const localY = (sr - 0) * subSpacingY;
                    const scr = toScreenS(localX, localY);
                    dp.dx = item.drawParams.dx + scr.x;
                    dp.dy = item.drawParams.dy + scr.y;
                    subItem.y = item.y + scr.y;
                    dp.dw = item.drawParams.dw;
                    dp.dh = item.drawParams.dh;
                    dp.alpha = item.drawParams.alpha;
                    dp.scale = item.drawParams.scale;
                    activeItems.push(subItem);
                }
            } else {
                activeItems.push(item);
            }
        }

        // --- 4. FLUSH ---
        const riderAt = riderPost ? column?.offsets[count] ?? riderPost : null;
        if (rider && riderAt) {
            const x = center.x + riderAt.x, y = center.y + riderAt.y;
            activeItems.push({ y: y + renderH / 2, drawParams: { rider: () => rider.draw(x, y, column?.dirs?.[count] ?? direction) } });
        }
        activeItems.sort((a, b) => a.y - b.y);
        // [FIX 2026-07-28] 原来是「设成 p.alpha，再硬重置成 1.0」，两处都错：
        //   · 设值时覆盖了外层透明度，而不是与之相乘
        //   · 重置成 1.0 而非恢复原值 ⇒ 一旦有一个兵 alpha<1，其后所有兵都被拉回全不透明
        // 外层调用方是会设 globalAlpha 的（GlobalUnitRenderer 的尸体渐隐、器械渐隐），
        // 这样写会把外层的淡出整个抹掉。改为先存基准、按基准相乘、再恢复基准。
        // 目前 p.alpha<1 只出现在出场动画，与尸体渐隐碰不到一起，属提前堵住的隐患。
        const baseAlpha = ctx.globalAlpha;
        for (let i = 0; i < activeItems.length; i++) {
            const p = activeItems[i].drawParams;
            if (p.rider) { p.rider(); continue; }
            if (p.alpha < 1) ctx.globalAlpha = baseAlpha * p.alpha;
            ctx.drawImage(p.img, p.sx, p.sy, p.sw, p.sh, p.dx, p.dy, p.dw, p.dh);
            if (p.alpha < 1) ctx.globalAlpha = baseAlpha;
        }
    }

    /** 舰队逐艘阵亡起始时间（参考陆军 PhalanxAnimState 逐兵阵亡） */
    private static navalDeathStarts = new Map<string, number[]>();

    public static resetNavalDeath(unitId: string): void {
        this.navalDeathStarts.delete(unitId);
    }

    /** 为舰队分配逐艘阵亡起始时间（首次进入 DEATH 时调用）：队尾先沉、旗舰最后。 */
    private static ensureNavalDeathStarts(unitId: string, shipCount: number, now: number): number[] {
        let starts = this.navalDeathStarts.get(unitId);
        if (!starts) {
            // 索引 0=旗舰，索引 shipCount-1=队尾；队尾 delayMs 最小（先沉），旗舰最大（最后沉）
            const delayMs: number[] = [];
            for (let i = 0; i < shipCount; i++) {
                delayMs.push((shipCount - 1 - i) * 300);
            }
            starts = delayMs.map(d => now + d);
            this.navalDeathStarts.set(unitId, starts);
        }
        return starts;
    }

    /** 兵力驱动的舰队队形（2026-08-19 主人定）：旗舰居前，后随成列。
     *  ≤4 艘单纵队（内河/海峡横向最窄不蹭岸）；≥5 艘旗舰 + 后方双列交错（纵向段数压到 ~4 行）。
     *  r 为沿朝向的段距，单位 = 一条船长（旗舰 0，后随为负 = 朝航向反方向排）；c 为横向（±0.5 船宽交错）。 */
    private static navalFormation(
        shipCount: number,
        mode: NavalFormationMode = 'auto',
        shipId: NavalShipAssetId = 'LOU_CHUAN',
        roster: LegionNavalFleetRoster | null = null,
    ): { r: number; c: number; ship: NavalShipAssetId }[] {
        const pickShip = (idx: number): NavalShipAssetId => {
            if (!roster) return shipId;
            if (idx === 0) return roster.flagShipKey;
            const escorts = Math.max(1, shipCount - 1);
            const band = Math.floor(((idx - 1) * 3) / escorts);
            if (band === 0) return roster.frontShipKey;
            if (band === 1) return roster.mainShipKey;
            return roster.backShipKey;
        };
        const formation: { r: number; c: number; ship: NavalShipAssetId }[] = [
            { r: 0, c: 0, ship: pickShip(0) },
        ];

        // [2026-08-20] 队形改为可配置（军团编辑器「海军阵型」），auto = 下面的旧行为逐像素不变。
        if (mode === 'line') {
            // 一字横阵：全队与航向垂直排开，舷侧齐射面最大。左右交替向外长，旗舰居中。
            for (let i = 1; i < shipCount; i++) {
                const k = Math.ceil(i / 2);
                formation.push({ r: 0, c: (i % 2 === 1 ? -k : k), ship: pickShip(i) });
            }
            return formation;
        }
        if (mode === 'wedge') {
            // 楔形雁行：旗舰居前，后随向两翼斜后方展开（每多一对，后退一段、外扩一列）
            for (let i = 1; i < shipCount; i++) {
                const k = Math.ceil(i / 2);
                formation.push({ r: -k, c: (i % 2 === 1 ? -k * 0.6 : k * 0.6), ship: pickShip(i) });
            }
            return formation;
        }
        // 🔴 [2026-09-02 主人定「取消 4/5 换形，全部走单纵队」] auto 一律鱼贯而行（line-ahead）。
        //    改前：auto 在 4 艘和 5 艘之间换形（≤4 单纵 / ≥5 双列），于是
        //      ① 兵力跨过 45000 的两支舰队看起来像两种航行模式；
        //      ② 非战斗时船数按当前兵力实时重建，同一支舰队掉兵跨线会**航行途中**从双列变单列，
        //         剩余船的横向槽位 c 从 ±0.5 直接归 0，横向跳半个船宽。
        //    单纵队是风帆时代的战列线，也最经得起看。双列没删：编辑器里仍是独立可选的 'double'。
        if (mode === 'column' || mode === 'auto') {
            // 单纵队：后随船依次向后排
            for (let i = 1; i < shipCount; i++) {
                formation.push({ r: -i, c: 0, ship: pickShip(i) });
            }
        } else {
            // 双列（仅显式选 'double' 时走）：分两列交错（左右各一行，最后单艘补左列）
            let r = 1;
            for (let i = 1; i < shipCount; i++) {
                const col = (i % 2 === 1) ? -0.5 : 0.5;   // ±0.5 × 船宽 = 两列中心隔一个船宽
                formation.push({ r: -r, c: col, ship: pickShip(i) });
                if (i % 2 === 0) r += 1;
            }
        }
        return formation;
    }

    /**
     * 航迹方向与当前朝向是否一致（最新段方向与朝向夹角 < 45°）。
     * 行进中：航迹 = 刚走过的路 = 当前朝向 → true，沿航迹排（转弯跟河道弯）；
     * 静止/待命/攻城面向：航迹是过去的旧路线，方向 ≠ 当前朝向 → false，改按当前朝向排纵队。
     * [2026-08-21 修·并排不并列] 原无条件沿航迹排：待命船队船头朝东、船队却沿旧南北航迹堆叠（主人实锤）。
     * @param hx/hy 船头方向单位向量（= (sin, -cos)，旋转矩阵 x 轴 (cos,sin) 是船头顺时针 90°，非船头本身）
     */
    private static trailAlignedWithHeading(trail: { x: number; y: number }[], hx: number, hy: number): boolean {
        const n = trail.length;
        if (n < 2) return false;
        const a = trail[n - 1], b = trail[n - 2];
        const dx = a.x - b.x, dy = a.y - b.y;
        const len = Math.hypot(dx, dy);
        if (len < 0.001) return false;
        const dot = (dx / len) * hx + (dy / len) * hy;
        return dot > Math.cos(Math.PI / 4); // 夹角 < 45° 视为同向
    }

    /** 沿航迹取点：从队尾（最新点，靠近旗舰）往回走 distAlong 弧长，落在两采样点间线性插值。 */
    private static trailPointAt(trail: { x: number; y: number }[], distAlong: number): { x: number; y: number } {
        let acc = 0;
        for (let j = trail.length - 1; j > 0; j--) {
            const a = trail[j], b = trail[j - 1];
            const seg = Math.hypot(a.x - b.x, a.y - b.y);
            if (acc + seg >= distAlong) {
                // 🔴 [2026-08-19 修] 插值方向原先是反的（`b + (a-b)*t`）：
                //   t=0 表示"恰好落在较新点 a 上"却返回了较旧点 b，t=1 反过来返回 a，
                //   每个航迹段内后随船都会反向滑一遍 → 队列抖动、间距忽大忽小。
                //   正确是从 a（新）朝 b（旧）走 t 段：a + (b-a)*t。
                const t = (distAlong - acc) / (seg || 1);
                return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
            }
            acc += seg;
        }
        // 🔴 [2026-08-19 修] 航迹总长不够时原先 `return trail[0]` —— 所有排不下的后随船
        //   **全部堆在航迹最老那一个点上**，实测：27000 兵（3 艘）画不出船、60000（5 艘）只见 4 艘、
        //   90000（8 艘）只见 5 艘且互相重叠，且航迹越攒越长船越来越多。
        //   刚下水、刚转向、低速船队都会撞上（航迹按 16px 采样，8 艘要 6.4 个船身长的航迹才排得满）。
        //   改为沿最老一段的方向继续外推：航迹用完就顺着它的来向延长，队列始终完整。
        const tail = trail[1] ?? trail[0];
        const oldest = trail[0];
        const ex = oldest.x - tail.x, ey = oldest.y - tail.y;
        const elen = Math.hypot(ex, ey);
        if (elen < 0.001) return oldest;          // 航迹退化成一个点 → 无方向可外推
        const rest = distAlong - acc;
        return { x: oldest.x + (ex / elen) * rest, y: oldest.y + (ey / elen) * rest };
    }

    /**
     * 航迹折线（2026-08-27 §A 蛇形跟随）：pts[0] = 旗舰当前点，往后越来越老；cum = 自旗舰起的累积弧长。
     * 一次构建、多次二分采样，避免每艘船各扫一遍 64 点航迹。
     */
    private static buildNavalPath(
        center: { x: number; y: number },
        trail: { x: number; y: number }[] | undefined,
    ): { pts: { x: number; y: number }[]; cum: number[] } {
        const pts: { x: number; y: number }[] = [{ x: center.x, y: center.y }];
        const cum: number[] = [0];
        if (trail) {
            for (let i = trail.length - 1; i >= 0; i--) {
                const q = trail[i];
                const last = pts[pts.length - 1];
                const d = Math.hypot(last.x - q.x, last.y - q.y);
                if (d < 0.5) continue;   // 与上一点几乎重合（地图缩放后航迹会挤在一起）
                pts.push({ x: q.x, y: q.y });
                cum.push(cum[cum.length - 1] + d);
            }
        }
        return { pts, cum };
    }

    /**
     * 沿航迹从旗舰向后回溯 dist 像素取点，返回坐标 + 当地切线角（屏幕数学角，指向前进方向）。
     * 航迹短于 dist（刚下水 / 直线航行采样稀疏）→ 沿最后一段直线外推，
     * 航迹为空 → 完全退化成 fallbackAng 直线，即改动前的刚体阵型，逐像素一致。
     */
    private static sampleNavalPath(
        path: { pts: { x: number; y: number }[]; cum: number[] },
        dist: number,
        fallbackAng: number,
    ): { x: number; y: number; ang: number } {
        const { pts, cum } = path;
        const d = Math.max(0, dist);
        const head = pts[0];
        if (pts.length < 2) {
            return { x: head.x - Math.cos(fallbackAng) * d, y: head.y - Math.sin(fallbackAng) * d, ang: fallbackAng };
        }
        const total = cum[cum.length - 1];
        if (d >= total) {
            // 航迹用尽：沿最老一段的方向继续外推
            const a = pts[pts.length - 2], b = pts[pts.length - 1];
            const ang = Math.atan2(a.y - b.y, a.x - b.x);
            const over = d - total;
            return { x: b.x - Math.cos(ang) * over, y: b.y - Math.sin(ang) * over, ang };
        }
        // 二分定位所在段 [i, i+1]
        let lo = 0, hi = cum.length - 1;
        while (lo + 1 < hi) {
            const mid = (lo + hi) >> 1;
            if (cum[mid] <= d) lo = mid; else hi = mid;
        }
        const a = pts[lo], b = pts[lo + 1];
        const segLen = cum[lo + 1] - cum[lo];
        const t = segLen > 0.0001 ? (d - cum[lo]) / segLen : 0;
        return {
            x: a.x + (b.x - a.x) * t,
            y: a.y + (b.y - a.y) * t,
            ang: Math.atan2(a.y - b.y, a.x - b.x),   // 老 → 新 = 前进方向
        };
    }

    /**
     * 🔴 [2026-09-11 主人「用游戏海上行船的专业帮我设计」] 舰队**视觉航向**（course over ground）。
     *
     * 为什么要限回转率：船的转向是划弧，不是原地拧头。军团路径在拐点是**瞬间**换向的，
     * 若把 16 向贴图钉死在逻辑航向上，拐点那一帧就会出现「旗舰朝北、压在旧航段上的僚舰朝西」。
     *
     * 数值取 **120°/s**：满舵 90° 约 0.75 秒完成 —— 桨帆船/盖伦的量级（真实帆船满舵几十秒，
     * 但 RTS 里要"看得见地转过来"而不是"瞬间换向"，0.6~1.0 秒是 AoE2 一档的手感）。
     * 逐舰队各自记（key = unitId），互不串味；tick 不前进（同帧多 pane 各画一次）时步长为 0，不会重复推进。
     */
    private static readonly NAVAL_TURN_RATE_DEG_PER_SEC = 120;
    private static navalCourseByUnit = new Map<string, { deg: number; tick: number }>();

    private static stepNavalCourse(unitId: string, targetDeg: number, tick: number): number {
        const key = unitId || '__default__';
        const prev = this.navalCourseByUnit.get(key);
        if (!prev || !Number.isFinite(prev.deg)) {
            this.navalCourseByUnit.set(key, { deg: targetDeg, tick });
            return targetDeg;
        }
        const dt = Math.max(0, Math.min(0.25, (tick - prev.tick) / 1000));   // 卡顿/切标签页后不要一步甩过半个圆
        const diff = ((targetDeg - prev.deg + 540) % 360) - 180;    // 最短转向差（-180..180）
        const maxStep = LegionPhalanxDrawer.NAVAL_TURN_RATE_DEG_PER_SEC * dt;
        const step = Math.max(-maxStep, Math.min(maxStep, diff));
        const deg = ((prev.deg + step) % 360 + 360) % 360;
        this.navalCourseByUnit.set(key, { deg, tick });
        return deg;
    }

    public static drawNaval(
        ctx: CanvasRenderingContext2D,
        center: { x: number; y: number },
        state: PhalanxAnimState,
        direction: number,
        scale: number,
        troops: number,
        tick: number,
        factionId: string,
        lockedShipId: NavalShipAssetId | null = null,
        unitId: string = '',
        trail?: { x: number; y: number }[],
        /**
         * 旗舰精确航向（度，北=0 顺时针）。给了就用它算「量化残差角」做微旋（§B），
         * 消除 16 向 22.5° 的台阶跳；不给则按 direction 反推（残差 0 = 改动前行为）。
         */
        headingDeg?: number,
        /**
         * [2026-08-27 §② 划桨随速] 舰队当前世界速度相对海速底的归一值（≈1 常态，>1 快，0=停）。
         * 驱动划桨帧率：快船快桨、慢船慢桨、停船收桨。缺省 1 = 改动前 150ms 固定步。
         */
        speedFactor?: number,
        wakeProjection?: WakeProjection,
        /**
         * 🔴 [2026-09-23 主人报「船队的船朝向有问题，请检查船队是如何跟着旗舰的，请参考陆军的长蛇阵」]
         *
         * 剧本模式行军纵队（`Army.columnMarch`）。true 时船队与**陆军纵队同一个规矩**：
         * 每艘船朝向**自己脚下那段航迹**的切线，行驶到拐点才转 —— 一个跟一个的蛇形，
         * 而不是全队统一朝旗舰航向（那是乱斗/海战的规矩）。
         *
         * ⚠️ 判据**只看纵队标记，不看 state**：海运剧本行军时 state 常常不是 `MOVE`
         * （舰队在 IDLE / DAMAGE 等态），原来那条 `state === 'MOVE'` 的门会把整支船队
         * 挡回「全队同向」，于是主人看到的就是「船头与队列方向对不上」。
         */
        columnMarch = false,
        /**
         * 🔴 [2026-10-31 主人令「请把海战改为只显示双方的旗舰对战，就是双方只显示一艘船」
         *    「就是海战的时候。其他行驶的时候不要动。只是海战的时候。」]
         *
         * 本帧是否处于**海战**（舰队 vs 舰队的野战，判据 = GlobalUnitRenderer.isNavalFleetBattle：
         * 自己在海上 + 这场是野战 + 对面也全是舰队）。true 时整支舰队只画旗舰一艘，船数不再按兵力算。
         * ⚠️ 不能拿 `isFighting`（ATTACK/DAMAGE）代替：双将海战里渲染端把 ATTACK 演成 MOVE 传进来，
         *    isFighting 在那种情况恒为 false，判不出来。
         */
        navalBattleActive = false,
        legionName?: string,
        /**
         * 自己做的船队（军团 → 海战舰队谱，见 map/ships/shipChoice）。给了就用海战同一批船模的小图，
         * 船帆、旗、兵都在图里；不给或显卡开不了 WebGL2 才走下面 DE 素材那条老路。
         */
        ownFleet?: FleetShips | null,
    ): void {
        if (isQuickBattleMode()) return;   // 即时战斗里战略地图始终被底幕盖着：不画、也就不载兵种贴图
        // 兵力驱动纵队舰队（2026-08-19 主人定）：船数随兵力、旗舰领航、后随成列。
        // 🔴 [2026-11-25 主人令「船有点大…一点一点来，不要太极端」] 战略图战船 baseHeight 72 → 60（约缩 17%，等效系数 0.90 → 0.75），
        //    海战场面 NavalWarLayer 的 HULL_BASE(72/64) 保持不动。后续若还需微调只改此值。
        const baseHeight = 60;
        // 海军阵型来自军团编辑器的势力配置；没配过 = 'auto'（旧行为，逐像素不变）
        const navalMode: NavalFormationMode =
            (FACTION_COMPOSITIONS as any)[factionId]?.navalFormation ?? 'auto';

        // 逐舰阵亡状态更新（2026-07-18）：参照 LegionPhalanxStateManager 模式
        const isFighting = state === 'ATTACK' || state === 'DAMAGE';
        let navalState: NavalUnitState | undefined;
        if (unitId) {
            // 🔴 [2026-08-19] 这里原本每帧调 NavalPhalanxStateManager.reset()，已删除。
            //   reset 会 delete 整个 state（含航迹），而军团航行时 state 恒为 MOVE、
            //   isFighting 恒为 false —— 于是航迹每帧被清空、后随船永远走退化直线排开，
            //   §4 要的「转弯跟着河道弯」从未真正生效过。
            //   脱战恢复满编现在由 update() 自己负责（非战斗 + 有沉船/档位变 → 重建），
            //   既保住航迹，也不必每帧置空重建。
            navalState = NavalPhalanxStateManager.update(unitId, troops, isFighting, tick, navalBattleActive);
            // 跟拍换了船队 → 三条节流归零，新船队从干净相位起算（否则会继承旧队的冷却/待播落水）
            if (navalSfxUnitId !== unitId) {
                navalSfxUnitId = unitId;
                lastNavalFireAt = 0;
                lastNavalCannonAt = 0;
                pendingNavalSplashAt = 0;
            }
            const nowMs = Date.now();

            // 海战沉没音效：本帧有新船沉没（playNavalSfx 内部判跟拍军团，非跟拍静默）
            //   最后一艘沉 = 全队覆没 → 改播爆炸（旗舰殉爆），比第 5 声普通沉没更像收尾。
            if (navalState.justSank > 0) {
                const stillAlive = navalState.ships.some((sh) => sh.state === 'ALIVE');
                audioManager.playNavalSfx(unitId, stillAlive ? 'naval_sink' : 'naval_explode');
            }
            // 海战开火音效：ATTACK 状态周期性触发（仅跟拍军团实际发声）
            //   箭声 1.2s 一轮；炮声 2.6s 一轮（仅火器战舰），由旗舰领衔开火。
            // 🔴 [2026-09-04 主人定] 非双将不进入海战模式：开火音效与对射演出同步关掉。
            if (isFighting && isDualGeneralNavalBattle(unitId)) {
                if (nowMs - lastNavalFireAt > 1200 && audioManager.playNavalSfx(unitId, 'naval_arrow_fire')) {
                    lastNavalFireAt = nowMs;
                }
                // 炮声只给船模上架着炮的船；和 GlobalUnitRenderer.fireNavalProjectile 问同一个函数，画面开炮声音才开炮。
                const hasCannon = !!ownFleet && fleetWeapons(ownFleet).cannon;
                if (hasCannon && nowMs - lastNavalCannonAt > 2600 && audioManager.playNavalSfx(unitId, 'naval_cannon_fire')) {
                    lastNavalCannonAt = nowMs;
                    // 这一发是否打空：打空才排落水声，命中就没有落水
                    pendingNavalSplashAt =
                        Math.random() < NAVAL_SPLASH_CHANCE ? nowMs + NAVAL_SPLASH_DELAY_MS : 0;
                }
            }
            // 炮弹落水：到点就播一次并清零（脱战也要播完 —— 炮已经出膛了，半路静音更怪）
            if (pendingNavalSplashAt > 0 && nowMs >= pendingNavalSplashAt) {
                pendingNavalSplashAt = 0;
                audioManager.playNavalSfx(unitId, 'naval_cannon_splash');
            }
        }

        // 🔴 [2026-08-23 修·沉没突然消失] 船数取 state 稳定值：战斗中 troops 减员时
        //   navalState.ships 保持编队满员逐舰沉没（DYING 渐隐→DEAD），若这里仍按当前兵力
        //   shipCountForTroops(troops) 现算，编队会随 troops 缩短、队尾沉没中的船被直接裁掉
        //   不渲染 = 突然消失。无 unitId/首次无 state 时才按 troops 兜底。
        // 已锁定且素材仍存在就沿用；否则按势力文化重新取船，旧的无效锁不会让舰船消失。
        const lockedShipIsAvailable = !!lockedShipId && !!(SPRITE_PATHS.UNIT_ASSETS as any)[lockedShipId];
        const targetShipId: NavalShipAssetId = lockedShipIsAvailable
            ? lockedShipId!
            : getCultureNavalShip(null, factionId);

        // 🔴 [2026-10-31 主人令「海战只显示双方的旗舰对战，双方只显示一艘船」]
        //   海战（双将舰队野战）时编队固定 1 艘 = 旗舰；行军 / 停泊 / 攻城照旧按兵力档位。
        //   僚舰淡完之前 state.shipCount 仍是原数，淡完才收成 1。
        const shipCount = navalState?.shipCount ?? (navalBattleActive ? 1 : shipCountForTroops(troops));
        const own = ownFleet && !shipsBroken() ? ownFleet : null;
        const navalRoster: LegionNavalFleetRoster | null = own
            ? { flagShipKey: own.flag, frontShipKey: own.front, mainShipKey: own.main, backShipKey: own.back } as unknown as LegionNavalFleetRoster
            : !lockedShipId ? getLegionNavalFleetRoster(legionName) : null;
        const formation = this.navalFormation(shipCount, navalMode, targetShipId, navalRoster);

        // 按所需船型准备贴图集与绘制尺寸；缺任一档 → 触发懒加载，等下一帧
        interface NavalTypeDraw {
            set: NonNullable<ReturnType<typeof LegionPhalanxDrawer.getUnitAssets>>;
            totalFrames: number;
            w: number;
            h: number;
            /** DE 动态帧框（hotspot 对齐）：统一缩放 s = baseHeight×scale/64。
             *  🔴 [2026-08-27] 帧框不再在这里定死一个方向——蛇形跟随后每艘船朝向都不同，
             *     改为存 dynEntry，在船循环里按**该船自己的** shipDir 查框。 */
            s?: number;
            dyn?: boolean;
            dynEntry?: { dirs16?: boolean; frames: number; dirs: Record<string, { fw: number; fh: number; hx: number; hy: number }> };
            /** 参考船长 = 16 向里最长的一边（侧向船长）。**只用于编队间距**，不参与绘制缩放 */
            refLen?: number;
            /** 自己做的船 */
            own?: ShipSprite;
        }
        const typeDraws = new Map<NavalShipAssetId, NavalTypeDraw>();
        const neededShips = Array.from(new Set(formation.map(f => f.ship)));
        if (own) {
            const hex = FactionTintSystem.getTintHex(factionId) ?? '#c8b48c';
            let any: ShipSprite | null = null;
            const got = neededShips.map(id => { const s = shipSprite(id, own.legion, hex, shipMeters(id)); any ??= s; return [id, s] as const; });
            if (!any) return;   // 一条都还没画好（刚下海那一下）
            for (const [id, s] of got) {
                const sprite = s ?? any as ShipSprite;   // 个别船型还在画，先用已经画好的顶上，队形不缺口
                typeDraws.set(id, { set: null as never, totalFrames: sprite.beats, w: 0, h: 0, dyn: true, s: 1, refLen: shipPixels(sprite.length, scale), own: sprite });
            }
        } else for (const typeId of neededShips) {
            const set = this.unitSpriteCache.get(typeId);
            const sample = set?.IDLE[direction] || set?.IDLE[0];
            if (!set || !sample?.complete || sample.naturalWidth === 0) {
                this.ensureUnitTypeLoading(typeId);
                return;
            }
            // 🔴 DE 动态帧框（hotspot 对齐）：每向 box 尺寸不同，用 _meta.json 的 fw/fh/hx/hy + 统一缩放 s。
            //    S10DB 走正方形帧（旧逻辑）：frameH 每向一致，按高算 h。
            // 🔴 [2026-08-20 修复战船裁切] 战船是 16 向素材 → 元数据键统一走 metaDirFor(…, true)；
            //    旧代码直接查 dirs[direction] 取到一半宽的框，船被竖直切掉半条（主人实锤）。
            const dynEntry = (set as any).dyn?.IDLE;
            if (dynEntry && this.metaDirFor(dynEntry, direction, true)) {
                const s = baseHeight * scale * getNavalShipDrawScale(typeId) / 64;
                // 参考船长 = 16 向最长边（= 侧向船长）。给编队间距当固定基准用，见下方 flagshipW。
                let refLen = 0;
                for (const d of Object.values(dynEntry.dirs) as { fw: number; fh: number }[]) {
                    refLen = Math.max(refLen, d.fw, d.fh);
                }
                typeDraws.set(typeId, { set, totalFrames: dynEntry.frames, w: 0, h: 0, s, dyn: true, dynEntry, refLen });
            } else {
                const totalFrames = this.getFrameCount(sample);
                const frameW = sample.width / totalFrames;
                const frameH = sample.height;
                const h = baseHeight * scale * (frameH / this.S10DB_REF_FRAME_H) * getNavalShipDrawScale(typeId);
                typeDraws.set(typeId, { set, totalFrames, w: h * (frameW / frameH), h });
            }
        }

        // 🔴 [2026-10-30] 船帆（DE 独立 sail 素材）：按势力文化取组、按船型取 DE .dat 真实图层栈（多桅前后层 + offset_y）。
        const sailGroup = LegionPhalanxDrawer.sailGroupOf(factionId);
        const sailDeltasByShip = new Map<NavalShipAssetId, { part: ReturnType<typeof LegionPhalanxDrawer.getSailPart>; oy: number }[]>();
        if (!own) for (const typeId of neededShips) {
            if (!needsSail(typeId)) continue;
            const deltas = getSailDeltas(typeId);
            if (!deltas) continue;
            sailDeltasByShip.set(
                typeId,
                deltas.map(dl => ({ part: this.getSailPart(getSailPartDir(dl.part, sailGroup)), oy: dl.oy })),
            );
        }

        // 编队间距以旗舰（首舰）尺寸为基准。
        // 🔴 [2026-08-19 修·叠船] 纵向间距基准 = 船长（fw）× 1.15，配 formation 的 r 步进 1.0 → 船距 1.15 船长。
        // 🔴 [2026-08-19 实测修] 横向基准 = 整个船宽，c=±0.5 → 两列中心隔一个船宽，刚好不叠。
        const flagship = typeDraws.get(own ? formation[0].ship : targetShipId) || typeDraws.values().next().value;
        if (!flagship) return;
        // 🔴 [2026-09-02 修·转弯一卡一卡] 间距基准改成**与朝向无关**的 refLen×s。
        //    旧写法取的是舰队当前朝向那一向的 fw：舰队一转弯，fw 从 128 掉到 52（GALLEY 差 2.5 倍），
        //    整支编队的船距跟着一起缩放，看上去就是「转弯时一卡一卡」。船长是常量，间距就该是常量。
        const flagshipW = flagship.dyn ? flagship.refLen! * flagship.s! : flagship.w;
        const flagshipLength = flagship.dyn ? flagship.refLen! * flagship.s! : Math.max(flagship.w, flagship.h);
        const shipDepth = flagshipLength * 1.15;
        const shipSpread = flagshipW;

        // 对角朝向 c 轴加 0.15 补偿视觉压缩；正朝向不变。
        // 🔴 [2026-08-21 16 向] d16%4==0 = 视觉 45° 对角 →1.15；%4==2 = 正方向 →1.0；奇数 = 22.5° 中间向 →1.075。
        const dMod4 = direction % 4;
        const cMult = dMod4 === 2 ? 1.0 : (dMod4 === 0 ? 1.15 : 1.075);

        // 🔴 [2026-08-27 §A 蛇形跟随 + §B 残差微旋] —— 「航行丝滑」的两处核心改动。
        //   旧实现：整队走一个刚体旋转矩阵（origX·cos−origY·sin），旗舰一转，后面 7 条船同一帧
        //   横移到新位置，像一块钢板在拐弯；且朝向量化到 16 向后残差直接丢掉，转弯 22.5° 一跳。
        //   新实现：
        //     ① 后随船沿旗舰**走过的航迹**回溯定位（航迹早就在采样了，一路传下来却被丢掉），
        //        每船朝向 = 自己所在那段航迹的切线 → 转弯自动排成蛇形，也不会切弯插上岸。
        //     ② 每船各自量化出 16 向帧，量化丢掉的 ±11.25° 用 ctx.rotate 补回去，台阶消失。
        //   无航迹（军团编辑器预览、刚下水第一帧、静止待命）→ sampleNavalPath 退化为直线，保持整齐朝向。
        // 🔴🔴 [2026-09-11 主人「我不懂，请你用游戏海上行船的专业，帮我设计游戏」]
        //     舰队航向分**两条**，别再混用：
        //       · 逻辑航向 logicalDeg = 军团路径给的方向（headingDeg）——转弯时**瞬间跳 90°**，位置/航迹照它走；
        //       · 视觉航向 courseDeg  = 本函数维护的「对地航向」，按**回转率上限**平滑逼近逻辑航向。
        //     专业依据（真实桨帆船 + AoE2 海战一致）：船没有原地拧头这回事，整队是"划出一道弧"。
        //     旧实现把 16 向帧直接钉在逻辑航向上 → 拐点那一帧旗舰朝新向、僚舰还压在旧航段上朝旧向，
        //     整列看起来就是主人报的「旗舰已调头向北、二舰船头却朝西」。现在全队共用这条限速航向：
        //     转弯变成弧、队首队尾方向一致，位置仍沿旗舰真实航迹依次拉过弯（不切弯插上岸）。
        //     ⚠️ 逻辑航向不动（军团寻路/战斗判定照旧读它），这里只影响**画出来的朝向**。
        const logicalDeg = headingDeg ?? (45 + 22.5 * direction);
        const courseDeg = LegionPhalanxDrawer.stepNavalCourse(unitId, logicalDeg, tick);
        const headDeg = courseDeg;
        const flagAng = headDeg * Math.PI / 180 - Math.PI / 2;   // 屏幕数学角（前进方向）
        // 🔴 [2026-09-02 主人「海战后面的船跟一根木棍似的」] 用不用航迹，判据是**航迹方向对不对得上当前航向**，
        //    不是 state。改前写 `state === 'MOVE' ? trail : undefined`：海战里军团是 isAttacking、
        //    state === 'ATTACK'，航迹被整个丢掉 → buildNavalPath 退化成直线 → 后随船排成一条笔直的队，
        //    旗舰绕椭圆走、整条直线跟着刚体甩，就是主人说的木棍。而 navalFieldPose.trail
        //    （旗舰真实走过的航迹）明明已经算好传进来了。
        //    换回 trailAlignedWithHeading（8-21 为「待命船队沿旧航迹堆叠」写的，此前一直是死代码）：
        //      · 海战绕行 / 行军：航迹切线 = 当前航向 → 同向 → 沿航迹排，后随船跟着弯，保持行军时的蛇形；
        //      · 停泊待命 / 攻城转向面城：航迹是旧路线、方向对不上 → 退直线纵队，8-21 那个 bug 不会回来。
        const headVX = Math.cos(flagAng);
        const headVY = Math.sin(flagAng);
        // 🔴 [2026-09-02 二修「海上移动时后面的船也木棍甩」] 09-02 早上的修复把判据整个换成
        // trailAlignedWithHeading，治好了海战绕行（ATTACK 丢航迹），却误伤了「行军转弯」：
        // 旗舰在航线拐弯点急转向时，最新一段航迹还停在旧方向，跟新航向夹角 >45°，被 45° 门槛
        // 误判成「停泊待命」→ 退回直线纵队 → 整队像木棍甩。而行军(MOVE)的航迹每 16px 实时采样、
        // 永远新鲜，急转弯也该直接沿航迹（后随船跟着旗舰的弯走，天然蛇形）。
        // 所以 MOVE 无条件沿航迹；ATTACK/待命仍走 45° 门槛，区分「海战绕行(沿航迹)」vs
        // 「攻城面城/停泊(航迹是旧路线→退直线纵队)」，08-21 的堆叠 bug 不会回来。
        const activeTrail = (trail && (
            state === 'MOVE' || columnMarch || this.trailAlignedWithHeading(trail, headVX, headVY)
        ))
            ? trail
            : undefined;
        const path = this.buildNavalPath(center, activeTrail);
        const smoothSpan = shipDepth * 0.45;   // 切线取前后各半档船距的弦向，抹掉 16px 采样锯齿

        // 收集舰队各舰位置（旗舰 + 后随），逐舰读取阵亡状态
        const ownShips: { s: ShipSprite; x: number; y: number; deg: number; len: number; beat: number; roll: number; dy: number; alpha: number }[] = [];
        const ships: { ax: number; ay: number; ox: number; oy: number; r: number; img: CanvasImageSource; sx: number; sy: number; sw: number; sh: number; w: number; h: number; alpha?: number; rot: number; bobY?: number; roll?: number; sinkY?: number; sail?: { img: CanvasImageSource; ox: number; oy: number; w: number; h: number }[] }[] = [];
        const shipPositions: { x: number; y: number; r: number; isAlive: boolean; dir: number; rot?: number; deg?: number; shipLen?: number }[] = [];

        // 逐军团相位种子（只依赖 unitId）：站位误差与浮沉横摇共用，避免同屏所有舰队同频共振
        let unitPhase = 0;
        if (unitId) {
            let h = 0;
            for (let k = 0; k < unitId.length; k++) h = (h * 31 + unitId.charCodeAt(k)) | 0;
            unitPhase = (h % 628) / 100;
        }

        for (let i = 0; i < formation.length; i++) {
            const pos = formation[i] ?? formation[0];
            const td = typeDraws.get(pos.ship)!;
            const currentSet = td.set;

            // ① 沿航迹定位：backDist = 该船落后旗舰多少像素（r 为负代表后方）
            let backDist = -pos.r * shipDepth;
            // 站位误差：只动僚舰，只在沿航迹航行时生效（见 NAVAL_STATION_KEEPING 注释）
            let lateralJitter = 0;
            if (backDist > 0.0001 && activeTrail) {
                const SK = LegionPhalanxDrawer.NAVAL_STATION_KEEPING;
                const skPhase = unitPhase + i * 2.3;   // 逐舰错相，别和 bob/roll 的 1.7 同步
                backDist += Math.sin(tick * SK.LONG_SPEED + skPhase) * SK.LONG_AMP * shipDepth;
                backDist = Math.max(0.0001, backDist);   // 误差再大也不许越到旗舰前面
                lateralJitter = Math.cos(tick * SK.LAT_SPEED + skPhase * 1.4) * SK.LAT_AMP * shipSpread;
            }
            let node: { x: number; y: number };
            let localAng: number;
            // 贴图朝向角：舰队航向（旗舰与所有僚舰一致）。横向站位仍走下面的 localAng（当地法线）。
            let faceAng = flagAng;
            if (backDist <= 0.0001) {
                // 旗舰（及横列阵同排船）：位置就是逻辑点，朝向永远用精确航向，不受航迹采样抖动影响
                node = { x: center.x, y: center.y };
                localAng = flagAng;
            } else {
                node = this.sampleNavalPath(path, backDist, flagAng);
                const a0 = this.sampleNavalPath(path, backDist - smoothSpan, flagAng);
                const a1 = this.sampleNavalPath(path, backDist + smoothSpan, flagAng);
                localAng = Math.atan2(a0.y - a1.y, a0.x - a1.x);
                // 🔴 [2026-09-24] 玩家所随军团（columnMarch）每条船朝自己脚下那段航迹，行驶到拐点才转（键 = 军团#船序）；
                //    旗舰仍用上面的舰队平滑航向，其余军团全队同向。
                if (activeTrail && columnMarch) {
                    const ownDeg = LegionPhalanxDrawer.stepNavalCourse(
                        `${unitId}#${i}`, (localAng + Math.PI / 2) * 180 / Math.PI, tick);
                    faceAng = ownDeg * Math.PI / 180 - Math.PI / 2;
                } else {
                    // 不在行军：清掉这条船记住的航向，下次起航从舰队航向重新开始
                    LegionPhalanxDrawer.navalCourseByUnit.delete(`${unitId}#${i}`);
                }
            }
            // ② 横向偏移沿当地法线（与旧刚体式 (cos angle, sin angle) 同向：angle = localAng + π/2）
            const origX = pos.c * shipSpread * cMult + lateralJitter;
            const dx = node.x + origX * -Math.sin(localAng);
            const dy = node.y + origX * Math.cos(localAng);

            // ③ 该船自己的 16 向帧 + 量化残差角
            // 🔴 [2026-09-11 主人报「旗舰已调头向北，二舰船头却朝西，然后船才向北」]
            //   真因：僚舰的**朝向**原先取「自己所在那段航迹的切线」(localAng)。急转弯时航迹最新一段
            //   还停在**转弯前的旧航向**（航迹要跑完才更新），于是僚舰顶着旧方向、位置却已被拖向新方向。
            //   现拆成两个角：
            //     · localAng —— 仍用于**沿当地法线**摆横向站位（蛇形队列不变，2026-08-27 §A 的设计保留）；
            //     · faceAng  —— 只管**贴图朝向**，一律取舰队航向 flagAng（与旗舰同源），
            //       僚舰因此和旗舰同向、转弯即时跟手，不会再有"船头朝西、人往北走"。
            let shipDeg = (faceAng + Math.PI / 2) * 180 / Math.PI;
            shipDeg = ((shipDeg % 360) + 360) % 360;
            // 🔴 [2026-10-08 主人「浪花要和船的朝向为一条线」] 船身 16 向帧与浪花行都按**等距地面朝向**排（屏幕竖向压 0.5），
            //    shipDeg 是屏幕行进角：先换算成地面朝向再选帧，残差角取「屏幕行进角 − 该帧的屏幕角」，船身才对准真实航向。
            const shipRad = shipDeg * Math.PI / 180;
            const worldDeg = ((Math.atan2(Math.sin(shipRad), 2 * Math.cos(shipRad)) * 180 / Math.PI) % 360 + 360) % 360;
            const shipDir = ((Math.round((worldDeg - 45) / 22.5) % 16) + 16) % 16;
            const frameRad = (45 + 22.5 * shipDir) * Math.PI / 180;
            let resDeg = shipDeg - Math.atan2(Math.sin(frameRad), 0.5 * Math.cos(frameRad)) * 180 / Math.PI;
            while (resDeg > 180) resDeg -= 360;
            while (resDeg < -180) resDeg += 360;
            const shipRot = resDeg * Math.PI / 180;

            // [2026-08-27 §D 浮沉横摇 / 2026-09-02 双轨分档] 逐船错相微动：
            //   - 区分 28 艘静态帆船 (STATIC) 与 18 艘划桨船 (OARED)；
            //   - 区分行军 MOVE 浪涌与停泊 IDLE 呼吸微澜；
            //   - 只叠在贴图绘制上，不动舰队逻辑位/尾迹。
            const microPhase = unitPhase + i * 1.7;
            const isOared = td.own ? td.own.beats > 1 : NAVAL_OARED_ANIMATED_SHIPS.has(pos.ship ?? targetShipId);
            const microCfg = isOared ? LegionPhalanxDrawer.NAVAL_MICRO.OARED : LegionPhalanxDrawer.NAVAL_MICRO.STATIC;
            const isMoving = state === 'MOVE';
            const bobAmp = (isMoving ? microCfg.MOVE_BOB_AMP : microCfg.IDLE_BOB_AMP) * scale;
            const bobSpeed = isMoving ? microCfg.MOVE_BOB_SPEED : microCfg.IDLE_BOB_SPEED;
            const rollAmp = isMoving ? microCfg.MOVE_ROLL_AMP : microCfg.IDLE_ROLL_AMP;
            const rollSpeed = isMoving ? microCfg.MOVE_ROLL_SPEED : microCfg.IDLE_ROLL_SPEED;

            const bobY = Math.sin(tick * bobSpeed + microPhase) * -bobAmp;
            const roll = Math.sin(tick * rollSpeed + microPhase * 1.3) * rollAmp;

            // 逐舰读取个体状态（2026-07-18）
            const shipSlot = navalState?.ships[i];
            const shipDying = shipSlot?.state === 'DYING';
            const shipDead = shipSlot?.state === 'DEAD';
            const fadeIn = shipSlot?.bornAt === undefined ? 1 : Math.min(1, Math.max(0, tick - shipSlot.bornAt) / NAVAL_FADE_ONLY_MS);
            const isShipAlive = !shipDead && !shipDying && state !== 'DEATH';
            const currentShipLen = td.dyn ? td.refLen! * td.s! : Math.max(td.w, td.h);
            shipPositions.push({
                x: dx, y: dy, r: pos.r, isAlive: isShipAlive, dir: shipDir,
                rot: shipRot, deg: shipDeg, shipLen: currentShipLen,
            });

            if (td.own) {
                if (shipDead) continue;   // 沉没或掉队的，淡完即无
                // 沉船：五秒里一边往下坐一边淡掉；掉队减员只淡出，不下沉
                const gone = shipDying ? tick - shipSlot.stateStartTime
                    : state === 'DEATH' ? tick - (this.ensureNavalDeathStarts(unitId, formation.length, tick)[i] ?? tick) : 0;
                const fadeOnly = shipDying && !!shipSlot?.fadeOnly;
                const u = Math.min(1, Math.max(0, gone) / (fadeOnly ? NAVAL_FADE_ONLY_MS : 5000));
                if (u >= 1) continue;
                // 桨拍跟着船速走：常速约 1.8 秒一桨，停船收桨。每支船队一个连续相位，变速不跳拍
                let beat = 0;
                if ((state === 'MOVE' || state === 'ATTACK') && td.own.beats > 1) {
                    if (navalOarTick.get(unitId) !== tick) {
                        const dtMs = Math.min(120, Math.max(0, tick - (navalOarTick.get(unitId) ?? tick)));
                        navalOarTick.set(unitId, tick);
                        navalOarPhase.set(unitId, (navalOarPhase.get(unitId) ?? 0) + dtMs / 1800 * Math.max(.05, Math.min(2.2, speedFactor ?? 1)));
                    }
                    beat = ((navalOarPhase.get(unitId) ?? 0) + i * .13) * td.own.beats;
                }
                ownShips.push({ s: td.own, x: dx, y: dy, deg: shipDeg, len: currentShipLen, beat, roll, dy: bobY + (fadeOnly ? 0 : u * currentShipLen * .22), alpha: (1 - u) * fadeIn });
                continue;
            }

            let rawSprite: HTMLImageElement | undefined;
            let currentFrameIndex = 0;
            let spriteAnimState: PhalanxAnimState = 'IDLE';
            const frameCountFor = (anim: PhalanxAnimState, sprite?: HTMLImageElement): number =>
                (currentSet as any).dyn?.[anim]?.frames
                ?? (sprite ? this.getFrameCount(sprite) : td.totalFrames);

            let shipAlpha: number | undefined;
            /** 无 death 帧战船的模拟下沉偏移（px，屏幕向下），随阵亡动画从 0 沉到船身尺寸 */
            let sinkY = 0;
            if (shipDead && shipSlot?.fadeOnly) {
                continue;   // 非战斗减员：淡完即无，不留残骸
            } else if (shipDead) {
                // 残骸：定格在死亡动画最后一帧，随军团尸体一同渐隐；无 death 帧（DE 桨帆船）→ 已沉没，不画
                if (currentSet.DEATH.length === 0) continue;
                rawSprite = currentSet.DEATH[shipSlot.deathDirection] || currentSet.DEATH[0];
                spriteAnimState = 'DEATH';
                currentFrameIndex = frameCountFor(spriteAnimState, rawSprite) - 1;
            } else if (shipDying && shipSlot?.fadeOnly) {
                // 非战斗减员：只渐隐（船队在动，看不清下沉），无下沉偏移、不放死亡帧
                const timeFade = Math.max(0, tick - shipSlot.stateStartTime);
                rawSprite = (state === 'MOVE' ? currentSet.MOVE : currentSet.IDLE)[shipDir] || currentSet.IDLE[0];
                spriteAnimState = state === 'MOVE' ? 'MOVE' : 'IDLE';
                shipAlpha = Math.max(0, 1 - timeFade / NAVAL_FADE_ONLY_MS);
            } else if (shipDying) {
                // 逐舰阵亡动画：用该舰的 stateStartTime 驱动；无 death 帧 → idle 兜底 + 渐隐淡出
                const timeDead = Math.max(0, tick - shipSlot.stateStartTime);
                if (currentSet.DEATH.length === 0) {
                    rawSprite = currentSet.IDLE[shipDir] || currentSet.IDLE[0];
                    spriteAnimState = 'IDLE';
                    currentFrameIndex = 0;
                    shipAlpha = Math.max(0, 1 - timeDead / 5000);
                    // 🔴 [2026-10-15] 无 death 帧 → 模拟下沉：随渐隐把船往下压，沉入水面而非原地淡出
                    sinkY = (timeDead / 5000) * currentShipLen * 0.7;
                } else {
                    rawSprite = currentSet.DEATH[shipSlot.deathDirection] || currentSet.DEATH[0];
                    spriteAnimState = 'DEATH';
                    currentFrameIndex = Math.min(Math.floor(timeDead / 150), frameCountFor(spriteAnimState, rawSprite) - 1);
                }
            } else if (state === 'DEATH') {
                // 全局 DEATH（战斗结束残余舰统一沉没）；无 death 帧 → 淡出
                const starts = this.ensureNavalDeathStarts(unitId, formation.length, tick);
                const timeDead = Math.max(0, tick - (starts[i] ?? tick));
                if (currentSet.DEATH.length === 0) {
                    rawSprite = currentSet.IDLE[shipDir] || currentSet.IDLE[0];
                    spriteAnimState = 'IDLE';
                    currentFrameIndex = 0;
                    shipAlpha = Math.max(0, 1 - timeDead / 5000);
                    // 🔴 [2026-10-15] 无 death 帧 → 模拟下沉：随渐隐把船往下压，沉入水面而非原地淡出
                    sinkY = (timeDead / 5000) * currentShipLen * 0.7;
                } else {
                    rawSprite = currentSet.DEATH[shipDir] || currentSet.DEATH[0];
                    spriteAnimState = 'DEATH';
                    currentFrameIndex = Math.min(Math.floor(timeDead / 150), frameCountFor(spriteAnimState, rawSprite) - 1);
                }
            } else if (state === 'DAMAGE') {
                rawSprite = currentSet.DAMAGE[shipDir] || currentSet.DAMAGE[0];
                spriteAnimState = 'IDLE';
                currentFrameIndex = Math.floor((tick + i * 80) / 150) % frameCountFor(spriteAnimState, rawSprite);
            } else if (state === 'ATTACK') {
                rawSprite = currentSet.ATTACK[shipDir] || currentSet.ATTACK[0];
                spriteAnimState = 'ATTACK';
                currentFrameIndex = Math.floor((tick + i * 80) / 150) % frameCountFor(spriteAnimState, rawSprite);
            } else if (state === 'MOVE') {
                rawSprite = currentSet.MOVE[shipDir] || currentSet.MOVE[0];
                spriteAnimState = 'MOVE';
                // [2026-08-27 §② 划桨随速] 浆速贴真实船速：speedFactor>1 快浆、<1 慢浆、≈0 收浆锚泊。
                //   连续相位累加（本帧推进 dt/oarMs 帧）：变速只影响后续推进，不会让帧跳到任意处。
                // [2026-09-02 修·快桨地板 bug] DE 划桨基准循环 ≈1500ms（30帧船在基速每帧 50ms）：
                //   放宽下限钳位至 12ms，避免 speedFactor ≥ 1.11 时直接撞死在 30ms 地板导致快桨失效。
                const moveFrameN = frameCountFor(spriteAnimState, rawSprite);
                const baseCycleMs = 1500;
                const oarMs = Math.max(12, Math.min(600, (baseCycleMs / Math.max(1, moveFrameN)) / Math.max(0.05, speedFactor ?? 1)));
                const prevTick = navalOarTick.get(unitId) ?? tick;
                navalOarTick.set(unitId, tick);
                // dt 钳到 120ms：舰队闲置/战斗后回归 MOVE 时不猛跳，日常 60fps(≈17ms) 不受影响。
                const dtMs = Math.min(120, Math.max(0, tick - prevTick));
                const phase = (navalOarPhase.get(unitId) ?? 0) + dtMs / oarMs;
                navalOarPhase.set(unitId, phase);
                currentFrameIndex = Math.floor(phase + i * 0.18) % frameCountFor(spriteAnimState, rawSprite);
            } else {
                rawSprite = currentSet.IDLE[shipDir] || currentSet.IDLE[0];
                spriteAnimState = 'IDLE';
            }
            if (!rawSprite?.complete || rawSprite.naturalWidth === 0) continue;
            if (fadeIn < 1) shipAlpha = (shipAlpha ?? 1) * fadeIn;

            const tintedSprite = SpriteTinter.getTintedSprite(rawSprite, factionId);
            if (!tintedSprite) continue;

            const activeDynEntry = (currentSet as any).dyn?.[spriteAnimState] ?? td.dynEntry;
            const activeTotalFrames = activeDynEntry?.frames ?? this.getFrameCount(tintedSprite);
            const borrowed = this.borrowedFrame(rawSprite, tintedSprite);
            const hullDir = borrowed?.dir ?? shipDir;   // 帆跟船体同一个朝向

            // 船帆（DE 独立素材）：按 DE .dat 的真实图层栈（多桅前后层）+ 各自热点与纵向偏移 oy 叠画，缩放系数与船体完全同源。
            const buildSails = (sScale: number): { img: CanvasImageSource; ox: number; oy: number; w: number; h: number }[] | undefined => {
                if (spriteAnimState === 'DEATH') return undefined;
                const dls = sailDeltasByShip.get(pos.ship ?? targetShipId);
                if (!dls || dls.length === 0) return undefined;
                const out: { img: CanvasImageSource; ox: number; oy: number; w: number; h: number }[] = [];
                for (const dl of dls) {
                    if (!dl.part) continue;
                    const sm = dl.part.dirs[String(hullDir)];
                    const simg = dl.part.imgs[hullDir];
                    if (!sm || !simg || !simg.complete || simg.naturalWidth === 0) continue;
                    out.push({
                        img: simg as CanvasImageSource,
                        ox: -sm.hx * sScale,
                        oy: (-sm.hy + dl.oy) * sScale,
                        w: sm.fw * sScale,
                        h: sm.fh * sScale,
                    });
                }
                return out.length > 0 ? out : undefined;
            };

            if (td.dyn) {
                // DE：hotspot 对齐。帧框按该船自己的朝向查；缺该向元数据 → 回落旗舰向（typeDraws 已确认存在）
                const dd = borrowed?.box ?? this.metaDirFor(activeDynEntry, shipDir, true) ?? this.metaDirFor(activeDynEntry, direction, true)!;
                // 🔴🔴 [2026-09-02 实测否决] 这里**绝不能**按 refLen 把每向缩放归一化。
                //    16 向 fw/fh 不一致不是 SLD 提取的 bug，是 DE 的等距前缩：实测 fw 随方向
                //    走平滑余弦、fh 走互补正弦、且严格 16 向对称（GALLEY fw 100/124/128/124/100/64/52/68…）。
                //    归一化 = 把前缩抹掉：GALLEY 船头朝观众那几向会被放大到 1.6 倍，
                //    转向时船一大一小地脉动，比原来的 pop 难看得多（已逐向出图比对）。
                //    正确画法就是按每向自己的帧框、用统一的 s 画 —— 这就是 DE 的原样。
                ships.push({
                    ax: dx, ay: dy, ox: -dd.hx * td.s!, oy: -dd.hy * td.s!, r: pos.r,
                    img: tintedSprite,
                    sx: (borrowed ? currentFrameIndex % borrowed.frames : currentFrameIndex) * dd.fw, sy: 0, sw: dd.fw, sh: dd.fh,
                    w: dd.fw * td.s!, h: dd.fh * td.s!,
                    alpha: shipAlpha, rot: shipRot, bobY, roll, sinkY,
                    sail: buildSails(td.s!),
                });
            } else {
                const tfw = tintedSprite.width / activeTotalFrames;
                ships.push({
                    ax: dx, ay: dy, ox: -td.w / 2, oy: -td.h / 2, r: pos.r,
                    img: tintedSprite,
                    sx: currentFrameIndex * tfw, sy: 0, sw: tfw, sh: tintedSprite.height,
                    w: td.w, h: td.h,
                    alpha: shipAlpha, rot: shipRot, bobY, roll, sinkY,
                });
            }
        }

        if (own) {
            if (wakeProjection) drawWakes(ctx, unitId, ownShips, tick, wakeProjection);
            // 靠北的先画，靠南的压在上头
            ownShips.sort((a, b) => a.y - b.y);
            for (const s of ownShips) drawShip(ctx, s.s, s.x, s.y, s.deg, s.len, s);
            return;
        }

        // ─── 以下为 DE 老素材（只在显卡开不了 WebGL2 时用）───
        NavalWakeDrawer.drawNavalWakes(
            ctx,
            shipPositions,
            direction,
            scale,
            tick,
            state === 'MOVE',
            trail,
            shipDepth,
            unitId,
            wakeProjection,
        );

        // 队尾先画、旗舰最后画（旗舰盖在最上层）
        ships.sort((a, b) => a.r - b.r);
        for (const s of ships) {
            if (s.alpha !== undefined && s.alpha < 1) ctx.globalAlpha = s.alpha;
            // 🔴 [2026-08-27 §B] rot = 16 向量化丢掉的残差角（|rot| ≤ 11.25°），绕逻辑点（ax/ay）旋转消除台阶。
            //    [2026-08-27 §D] 再叠 roll（横摇小角度）与 bobY（浮沉竖移）；浮沉只移绘制 y，不动逻辑位/尾迹。
            const tRot = s.rot + (s.roll ?? 0);
            const tY = s.ay + (s.bobY ?? 0) + (s.sinkY ?? 0);
            if (Math.abs(tRot) > 0.001) {
                ctx.save();
                ctx.translate(s.ax, tY);
                ctx.rotate(tRot);
                ctx.drawImage(s.img, s.sx, s.sy, s.sw, s.sh, s.ox, s.oy, s.w, s.h);
                // 帆在船上层，同一变换（转向残差 + 横摇 + 浮沉一起跟）
                if (s.sail) {
                    for (const sl of s.sail) ctx.drawImage(sl.img, sl.ox, sl.oy, sl.w, sl.h);
                }
                ctx.restore();
            } else {
                ctx.drawImage(s.img, s.sx, s.sy, s.sw, s.sh, s.ax + s.ox, tY + s.oy, s.w, s.h);
                if (s.sail) {
                    for (const sl of s.sail) ctx.drawImage(sl.img, s.ax + sl.ox, tY + sl.oy, sl.w, sl.h);
                }
            }
            if (s.alpha !== undefined && s.alpha < 1) ctx.globalAlpha = 1;
        }
    }

    // [NEW] Custom Formation Offset Calculation
    /** 攻城额外士兵（弓步兵）已删除（2026-08-16 主人定：攻城只留 5 件器械） */

    /** 纵队 / 过渡中各军团每格位的当前屏幕偏移（相对军团中心） */
    private static columnCur = new Map<string, { spacingY: number; count: number; offsets: { x: number; y: number }[] }>();
    /** 纵队中各格位上一帧的朝向（迟滞换档用） */
    private static columnDirs: Map<string, number[]> = new Map();
    /** 走位时钟：上一帧时刻、开始展开的时刻（纵队中为 null）、上一帧队首位置 */
    private static columnClock: Map<string, { last: number; deployAt: number | null; head: { lat: number; lng: number } | null }> = new Map();
    /** 走位速度（每秒走多少个兵距）；展开时每后一排晚动多少毫秒 */
    private static readonly COLUMN_GAPS_PER_SEC = 9;
    private static readonly COLUMN_ROW_DELAY_MS = 130;

    /**
     * 🔴 [2026-09-23 主人「旗帜是不是应该和人在一起」] 纵队 / 展开过渡中主将队（第 10 格）的屏幕偏移：
     * 军旗跟着将军走。不在纵队（或没有主将队）→ null，旗照旧画在军团中心。
     */
    /**
     * 这支军团是否还在「长蛇阵 ↔ 常规阵型」之间（纵队中或正在走位收拢）。
     * 🔴 [2026-09-27 主人报「停下改常规阵型没有效果」] 渲染器只在单位移动时才重画；
     *    军团被按住（等播报念完）就不动了，不重画 → 走位收拢一帧都推不动，画面定格在长蛇。
     *    GlobalUnitRenderer 靠这个判定：还在过渡就继续重画，收拢完（状态被清）自然停。
     */
    public static isInColumnState(unitId: string): boolean {
        return this.columnCur.has(unitId);
    }

    /** 换级时按新兵距同步上一帧的走位，军旗和士兵读同一组位置。 */
    private static columnAtSpacing(unitId: string, spacingY: number): { x: number; y: number }[] | undefined {
        const cur = this.columnCur.get(unitId);
        if (cur && cur.spacingY !== spacingY) {
            const ratio = spacingY / cur.spacingY;
            for (const p of cur.offsets) { p.x *= ratio; p.y *= ratio; }
            cur.spacingY = spacingY;
        }
        return cur?.offsets;
    }

    public static getColumnCommanderOffset(unitId: string, scale: number): { x: number; y: number } | null {
        const cur = this.columnAtSpacing(unitId, STRATEGIC_SPACING_Y * scale);
        return cur && this.columnCur.get(unitId)!.count === 10 ? cur[9] : null;
    }

    /** 某一排第一个格位的下标（前 0 / 中 1 / 后 2） */
    private static rowStart(mode: FormationMode, row: number): number {
        return FORMATION_ROW_COUNTS[mode].slice(0, row).reduce((n, c) => n + c, 0);
    }

    /** 乱入者换排时走过去，不跳；按阵内格位记，换级、转向都不影响 */
    private static riderWalk: { id: string; r: number; c: number; at: number; settled: boolean } | null = null;
    /** 乱入者正在换排，画面要接着重画 */
    public static isRiderWalking(): boolean {
        return !!this.riderWalk && !this.riderWalk.settled && Date.now() - this.riderWalk.at < 500;
    }

    /**
     * 🔴 [2026-12-27 主人令「当前用什么兵模，就放在哪一排」] 乱入者站在同兵模那一排的排头外侧，与士兵并肩。
     * 排的两头取画面上靠上的那一头，免得被军团下方的武将名、兵力压住。row：0 前 / 1 中 / 2 后 / 3 主将队。
     */
    private static riderOffset(unitId: string, row: number, mode: FormationMode, count: number, spacingX: number, spacingY: number, direction: number, tick: number): { x: number; y: number } {
        const layout = this.layoutOf(mode, count) ?? this.layoutOf('square', count)!;
        const r = row === 3 ? layout[9]?.r ?? 0 : row;
        const a = (direction + 1) * Math.PI / 4;
        let w = this.riderWalk;
        if (w && (w.id !== unitId || tick - w.at > 500)) w = null;
        const down = Math.sin(a);   // 右手那一头朝画面下方多少
        const side = Math.abs(down) > 0.01 ? -Math.sign(down) : Math.sign(w?.c || 1);
        const c = side * (Math.max(...layout.filter((p) => p.r === r).map((p) => p.c)) + 1);
        if (w && w.c * side < 0) w.c = -w.c;   // 军团转向换到另一头，随士兵一起转过去
        if (!w) w = this.riderWalk = { id: unitId, r, c, at: tick, settled: true };
        const dr = r - w.r, dc = c - w.c, dist = Math.hypot(dr, dc), step = Math.max(0, tick - w.at) / 1000 * 2.5;
        w.settled = dist <= step;
        w.r = w.settled ? r : w.r + dr / dist * step;
        w.c = w.settled ? c : w.c + dc / dist * step;
        w.at = tick;
        const x = w.c * spacingX, y = (w.r - 1) * spacingY;
        return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) };
    }

    /**
     * 🔴 [2026-09-23 主人定「一条线的行军模式」] 行军纵队。
     *
     * 头 = 军团当前位置，由将军（主将队，第 10 格）领头；其后沿军团实际走过的轨迹依次排前排 → 中排 → 后排。
     * 🔴 [2026-12-27 主人令「行军的时候，要和同兵模的保持前后」] 乱入者随军时插在同兵模士兵的紧前面；用主将兵模就紧跟将军。
     * 每个兵踩着轨迹走，转弯跟着路转，不会切过山海；各自朝向自己所在那一段路。
     * 纵队与阵型切换时每格位走位过去（逐帧逼近目标），绝不瞬移（主人铁律「军团渲染绝不位移」）。
     * 从没开过纵队的军团返回 null → 与改动前逐像素一致。
     */
    private static columnOffsets(
        unitId: string,
        count: number,
        center: { x: number; y: number },
        spacingY: number,
        trail: readonly { lat: number; lng: number }[] | null,
        projectFn: (lat: number, lng: number) => { x: number; y: number },
        formationOffsetOf: (idx: number) => { x: number; y: number },
        nowMs: number,
        /** 乱入者插在哪个格位前面（'commander' = 紧跟将军）；null = 他不在。在时排在返回数组最后一格 */
        riderBefore: number | 'commander' | null = null,
    ): { offsets: { x: number; y: number }[]; dirs: number[] | null } | null {
        const cur = this.columnAtSpacing(unitId, spacingY);
        const total = count + (riderBefore === null ? 0 : 1);
        // 刚开拔的头两帧还没走出距离，看不出往哪走，先保持阵型
        if (trail && trail.length < 3 && trail.every((p) => p.lat === trail![0].lat && p.lng === trail![0].lng)) trail = null;
        if (!trail && !cur) return null;
        const gap = spacingY * 0.62;              // 纵队里前后两个兵的间距
        const targets: { x: number; y: number }[] = [];
        const dirs: number[] = [];
        let headings: { x: number; y: number }[] | null = null;
        if (trail) {
            // 轨迹投影成屏幕折线（相对中心），头在前
            const pts = trail.map((p) => { const q = projectFn(p.lat, p.lng); return { x: q.x - center.x, y: q.y - center.y }; });
            if (!pts.length) pts.push({ x: 0, y: 0 });
            pts[0] = { x: 0, y: 0 };
            // 纵队次序：将军（第 10 格）领头，其余按编制前→后，乱入者插进同兵模那一段
            const order = Array.from({ length: Math.min(count, 9) }, (_, i) => i);
            if (typeof riderBefore === 'number') order.splice(riderBefore, 0, count);
            if (riderBefore === 'commander') order.unshift(count);
            if (count === 10) order.unshift(9);
            const dists: number[] = [];
            order.forEach((slot, rank) => { dists[slot] = rank * gap; });
            // 🔴 [2026-09-23 主人「军队行军的时候频繁改变朝向，导致看着人物在闪」]
            //    改前每人朝向取脚下那一小段轨迹（1 公里一个脚印，ZOOM 9 下只有三四个像素），
            //    路网锯齿直接变成朝向在相邻两档间来回跳。现取前后各一个兵距的弦 + 迟滞换档。
            //    实测（scratch/_column_dir_flicker.mts）：±1.5px 锯齿转 90°，每人换档 40~46 次 → 2~3 次。
            const prevDirs = this.columnDirs.get(unitId);
            const laid = layoutColumn(pts, dists, gap, prevDirs && prevDirs.length === total ? prevDirs : null);
            targets.push(...laid.targets);
            dirs.push(...laid.dirs);
            headings = laid.headings;
            this.columnDirs.set(unitId, laid.dirs);
        } else {
            for (let i = 0; i < total; i++) targets.push(formationOffsetOf(i));
        }
        // 刚开始纵队：从当前阵型位置出发走过去；已有状态就从上一帧的位置继续
        const now = (cur && cur.length === total)
            ? cur
            : targets.map((_, i) => (cur?.[i] ? { ...cur[i] } : { ...formationOffsetOf(i) }));
        let settled = true;
        // 走位过去，不跳。按真实时间算步长，30 帧和 60 帧下一样快。
        const clock = this.columnClock.get(unitId);
        const dt = clock ? Math.min(100, Math.max(0, nowMs - clock.last)) / 1000 : 1 / 60;
        const deployAt = trail ? null : clock?.deployAt ?? nowMs;
        const head = trail?.[0] ?? null;
        this.columnClock.set(unitId, { last: nowMs, deployAt, head });
        let step = gap * this.COLUMN_GAPS_PER_SEC * dt;
        if (headings) {
            // 排成纵队按地面走：队首走了多远，没轮到的人就在原地等多久，等队伍过去再跟上，不倒着走。
            // 隔了半秒以上没画、或队首一下子跳出很远，照旧跟着军团中心。
            const was = clock?.head && nowMs - clock.last < 500 ? projectFn(clock.head.lat, clock.head.lng) : center;
            const sx = was.x - center.x, sy = was.y - center.y, moved = Math.hypot(sx, sy);
            if (moved < gap * 8) {
                for (const p of now) { p.x += sx; p.y += sy; }
                step = moved * 1.6 + gap * 2 * dt;
            }
        }
        for (let i = 0; i < total; i++) {
            const row = i >= 9 ? 0 : Math.floor(i / 3);
            if (deployAt !== null && nowMs - deployAt < row * this.COLUMN_ROW_DELAY_MS) { settled = false; continue; }
            const t = targets[i];
            const c = now[i];
            let dx = t.x - c.x, dy = t.y - c.y;
            const h = headings?.[i];
            const ahead = h ? dx * h.x + dy * h.y : 0;
            if (h && ahead < 0) {
                // 位置还在身后：只往路上靠，不后退
                dx -= ahead * h.x; dy -= ahead * h.y;
                const side = Math.hypot(dx, dy), k = side > step ? step / side : 1;
                c.x += dx * k; c.y += dy * k; settled = false;
                continue;
            }
            const dist = Math.hypot(dx, dy);
            if (dist <= step) { c.x = t.x; c.y = t.y; } else { c.x += dx / dist * step; c.y += dy / dist * step; settled = false; }
        }
        if (!trail && settled) {
            // 已完全展开回阵型：清掉状态，回到原阵型画法
            this.columnCur.delete(unitId);
            this.columnDirs.delete(unitId);
            this.columnClock.delete(unitId);
            return null;
        }
        this.columnCur.set(unitId, { spacingY, count, offsets: now });
        return { offsets: now, dirs: trail ? dirs : null };
    }

    private static getFormationOffset(
        index: number,
        spacingX: number,
        spacingY: number,
        direction: number,
        type: LegionType,
        gridSizeInput?: number,
        formationMode: FormationMode = 'square',
        count = 9,
    ): { x: number, y: number } {
        const key = `${index}_${direction}_${spacingX.toFixed(2)}_${spacingY.toFixed(2)}_${type}_${gridSizeInput}_${formationMode}_${count}`;

        if (this.offsetCache.has(key)) {
            return this.offsetCache.get(key)!;
        }

        let originalX = 0;
        let originalY = 0;

        // --- FORMATION LOGIC ---
        // 前 9 格三排编制 + 第 10 格主将队（站「2 档」那一排正中，方阵 r=-1 矛头，见 withCommanderCell）—— 2026-09-23 主人定 10 队
        const layout = index < 10 ? this.layoutOf(formationMode, count) : null;
        if (layout) {
            // 前中后三排等距：中排 y=0，前排 -spacingY，后排 +spacingY。
            // 行内横距对每排都一样，所以七个阵型各自的形状就是 (r, c) 那张表本身。
            const pos = layout[index] ?? layout[0];
            originalY = (pos.r - 1.0) * spacingY;
            originalX = pos.c * spacingX;
        } else {
            const gridSize = gridSizeInput || 3;
            const rows = gridSize;
            const cols = gridSize;
            const r = Math.floor(index / cols);
            const c = index % cols;

            const centerX = (cols - 1) / 2;
            const centerY = (rows - 1) / 2;

            originalX = (c - centerX) * spacingX;
            originalY = (r - centerY) * spacingY;
        }

        // [ROTATION]
        // Rotate the formation based on direction
        const angle = (direction + 1) * Math.PI / 4;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        const result = {
            x: originalX * cos - originalY * sin,
            y: originalX * sin + originalY * cos
        };

        if (this.offsetCache.size > 2000) this.offsetCache.clear();
        this.offsetCache.set(key, result);

        return result;
    }
}

// [2026-08-31] 登记进 PerfDoctor 体检。这两个是全游戏最大的图片缓存，
//   此前完全在监控之外 —— 「卡但查不出来」的一大盲区。
if (import.meta.env.DEV) {
    // 开发期暴露给控制台/AI 体检用（验按需加载有没有把 SECONDARY/TERTIARY 载全）
    (window as any).LegionPhalanxDrawer = LegionPhalanxDrawer;
    perfDoctor.registerCache({
        name: 'LegionPhalanxDrawer:unitSpriteCache(兵种帧集)',
        where: 'src/map/legion/LegionPhalanxDrawer.ts:unitSpriteCache',
        entries: () => LegionPhalanxDrawer.debugUnitSetCount(),
        bytes: () => LegionPhalanxDrawer.debugSpriteBytes(),
        // [2026-08-31] 已经有字节预算 + LRU 淘汰了，登记信息要跟上，
        // 否则报告里一直误报 cache-unbounded/critical，把真问题淹掉。
        limitKind: 'bytes',
        limitValue: LegionPhalanxDrawer.SPRITE_BUDGET_BYTES,
        churn: () => LegionPhalanxDrawer.debugChurn(),
    });
    perfDoctor.registerCache({
        name: 'LegionPhalanxDrawer:processedBySrc(抠绿图从不淘汰)',
        where: 'src/map/legion/LegionPhalanxDrawer.ts:processedBySrc',
        entries: () => LegionPhalanxDrawer.debugProcessedCount(),
        // 这个 Map 存的是 Promise，取不到实际字节；条目数已能暴露量级，
        // 真实字节由上面 unitSpriteCache 那条覆盖（同一批图）。
        bytes: () => 0,
        limitKind: 'count',
        limitValue: 1200,
    });
}
