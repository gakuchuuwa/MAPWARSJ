import { rotatedOrder } from '../legion/CorpsLineup';
import { armyGenerals, meleeSideLineups, type LineupGeneral } from '../legion/MeleeCorps';
import { isMeleeWorld } from '../events/meleeRandomOwners';
import {FACTION_GENERALS, getFactionIdOfGeneral, getGeneralRecordByGeneralId, setGeneralPortraitOverride} from '../data/FactionGenerals';
import { namelessGeneralName } from '../data/namelessGenerals';
import { isBlankRebelFaction } from '../data/RebelFaction';
import { FACTIONS } from '../data/factions';
import { cultureShortName, getCultureEmblemFile } from '../data/CultureEmblems';
import { getFactionCultureAt } from '../data/FactionCulture';
import { getGeneralCulture } from '../data/GeneralCulture';
import { registerPortraitPathRuntime, unregisterPortraitPathRuntime } from '../config/portrait_defaults';
import { Battle, IBattleUnit } from '../core/CombatSystem';
import { BattleField } from '../core/BattleField';
import { SCENE13_SKILL_FILL_SEC } from './scene13/Scene13CombatMath';
import type { Scene13WarInit } from './Scene13WarLayer';
import type { GameApp } from '../app/GameApp';
import {SPRITE_PATHS} from '../config/GameConfig';
import {
    getCityCulturePortraitPath,
    getCombatPortraitPath,
    getFactionCultureRegion,
    getRandomRegionPortraitPath,
    normalizePortraitWebPath,
    portraitUrlsEqual,
    resolvePortraitAssetPath,
    resolvePortraitSourceFacing,
    shouldMirrorPortraitForSide,
    type PortraitSourceFacing,
} from '../config/portrait_defaults';
import { resolveUnitCultureRegion } from '../systems/CultureCombat';
import { getCultureLegionName, resolveGeneralLegionName, resolveCityLegionName } from '../types/CultureFormations';
import { alignPortraitCenterFromUrl, alignPortraitHeadFromUrl } from '../config/portraitAutoFit';
import {
    applyPortraitAdjustToElement,
    extractPortraitFolder,
    getPortraitCorrectorCrosshairGuide,
    resolvePortraitAdjust,
} from '../config/PortraitAdjust';
import {
    DEFAULT_PORTRAIT_ADJUST,
    PORTRAIT_GUIDE_DEFAULT_CHEST_LINE_X,
    PORTRAIT_GUIDE_DEFAULT_EYE_LINE_Y,
    type PortraitAdjustData,
    type PortraitAdjustValues,
} from '../data/portrait_adjust';
import {COMBAT_UI_SCALE, COMBAT_UI_TOKENS, uiPx} from '../config/combat-ui-tokens';
import {summarizeTechEffects, summarizeSingleTechEffect} from '../systems/MilitaryTechState';
import type { MilitaryTech } from '../data/MilitaryTechs';
import { PortraitConfigManager } from '../core/PortraitConfigManager';
import { getClassicBattleById, GENERAL_FIRST_BATTLES } from '../data/GeneralFirstBattles';
import { GENERAL_EXTRA_CLASSIC_BATTLES } from '../data/GeneralExtraClassicBattles';
import { CHRONICLE_MAINLINE } from '../data/chronicle/ChronicleMainline.generated';
import { findNavalBattleParam } from '../data/NavalBattleParams.generated';
import { getGameMode, getCurrentStageYear } from '../data/generalOnStage';
import { HISTORICAL_EVENT_SCRIPT } from '../data/HistoricalEventScript';
import { BATTLEFIELDS } from '../data/Battlefields';
import { EVENT_SITES } from '../data/eventSites';
import { getUnitCultureCombatMultiplier, getEliteCombatMultiplier, getPassGarrisonCombatMultiplier, getWonderCityCombatMultiplier, getUnitEliteTier } from '../systems/CultureCombat';
import type { LandTerrainKind } from '../world/land-sea';
import { resolveGeneralTacticalEntry } from '../combat/TacticalSkillResolver';
import { EFFECT_TO_SIX_SET, type TacticalSixSet } from '../data/TacticalSkillCatalog';
import {
    getOpeningTacticalPowerMultiplier,
    getGeneralSkillDisplayTags,
    getPassGarrisonDefenseSkillDisplay,
    getReinforcementJoinSkillDisplay,
    canUnitUseGeneralSkills,
    getBattleTerrainKind,
    resolveSkillPulseStaggerSec,
    SKILL_PULSE_STAGGER_IDEAL_SEC,
    PHASE_STALEMATE_START,
    PHASE_COLLAPSE_START,
    pickSideSkillGeneralUnit,
    resolveStalemateUiThresholdSec,
    resolveSituationalSkillId,
    getAttackStylePowerMult,
    getAptitudePowerMult,
    getFamousGeneralMult,
    getOwnSixSetSkillId,
} from '../combat/GeneralSkillCombat';
import {getGeneralProfile} from '../data/GeneralSkills';
import { readSiegeGarrisonEliteName } from '../combat/SiegeGarrisonTier';
import { getCityEliteConfig, getLegionEliteLegionName, getCityEliteLegionName, getGeneralEliteLegionName, getFactionEliteConfig, getEliteTierDisplayName } from '../data/ExpeditionLegions';
import type { Army } from '../legion/Army';
import { speechAnnouncer, type CaptureJu } from '../audio/SpeechAnnouncer';
import { audioManager } from '../audio/AudioManager';
import { FACTION_COMPOSITIONS } from '../data/FactionCompositions';
const T = COMBAT_UI_TOKENS;

/**
 * 拉锯条交界安全带（2026-07-31 修）——兵力悬殊时交界线连同落后方血槽整段滑进立绘底下的修复。
 *
 * 【几何】全部由 tokens 推导，改立绘槽宽/血条宽自动跟随，不留裸数字：
 *   立绘内缘 **不是** 立绘槽的内缘——`createPortraitFrame` 是 overflow: visible，
 *   而 `createPortraitClip` 只钉死高度（550）、宽度由图片长宽比撑出来，
 *   所以真正压住血条的是「绘制宽度 = 550 × 长宽比 × 滑入/脉冲放大」。
 *   [2026-07-31 实测] 立绘统一 768×1024 → 长宽比 0.75，绘制宽 431 设计 px，
 *   立绘内缘落在拉锯条的 80.5%（按槽宽算会得到 83.0%，偏乐观 22 屏 px，曾据此定过一版没救住）。
 *
 * 【标尺剧本（2026-07-31 主人定稿·逐字规格）】战斗 30 秒 = 12 / 12 / 6：
 *   开局        标尺在**正中 50**（铁律，见 memory: bar-opening-always-centered），
 *               再用 2 秒按兵力比"进入"到位
 *   第一阶段    相持 12 秒，标尺停在真实兵力比上，**不封顶**
 *   第二阶段    一边倒 12 秒，标尺移到 **80%** 左右（悬殊局是往回退，均势局是往外推）
 *   第三阶段    6 秒 = 在 80% 左右**大幅摇摆**相持 5 秒 + 断崖 1 秒**直接到底结束**
 *   80/20 与断崖终点**都不看兵力比**；只有第一阶段看。
 *   12/12/6 恰好等于三幕常量 0.4/0.8，故血条与攻城火、武将技脉冲天然同步，不另起时间轴。
 *
 * 【为什么原来的 75/25 没救到】那条线写成 `Math.max(75, r0)`，只防回拉不防越界；
 *   悬殊局 r0 本身就是 90+，僵持线跟着停在 90+，**整个僵持段都在血条尾端的立绘底下**。
 *   现在第二、三阶段的落点是常数，与兵力比无关，再悬殊也不会退到尾端。
 *   注：主人明确要求第一阶段不封顶，故 10万:1万 那 10 秒标尺仍在 90.9%（立绘后），这是既定取舍。
 *
 * 【只改血条】三幕常量 PHASE_STALEMATE_START / PHASE_COLLAPSE_START（0.4/0.8）继续管
 *   攻城三坨火与武将技脉冲，**不动**；血条走自己下面这套三等分时间轴。
 */
/** 立绘长宽比（宽/高）：2026-07-31 抽样 80 张，全部 768×1024 或 765×1024 → 0.75 */
/** 滑入/技能脉冲把立绘框放大到 1.045（transform-origin: center bottom），最宽时刻按这个算 */
/** 第二、三阶段的落点（主人定 80% 左右），与兵力比无关 */
const CLASH_STALEMATE_PCT = 77;
/** F2 立绘校正能不能用：要有写盘接口（tools/portrait-api.ts），只有开发版和直播打包版接了 */
const PORTRAIT_EDIT = import.meta.env.DEV || import.meta.env.MODE === 'live';
/** 第三阶段内部切分：前 5/6 相持（5 秒），后 1/6 断崖（1 秒） */
const BAR_CLIFF_START = 5 / 6;
/**
 * 「按兵力比进入」占第一阶段的比例 = 1，即**整个第一阶段 12 秒**都在从正中往兵力比爬。
 * 接上第二阶段的 12 秒（兵力比 → 80%），就是主人要的「24 秒逐步进入」一气呵成。
 * 曾取 1/6（2 秒）——太快，开局居中那一下几乎看不见，被主人当场否掉。
 */
const BAR_ENTER_RATIO_OF_ACT1 = 1;
/**
 * 第一阶段的缓动幂次：越大越"黏"。2 = 半程只走完 1/4，前 6 秒基本还在中间附近磨，
 * 后 6 秒才明显拉开——这才是「相持」。1 = 匀速，3 = 末段过于突兀。
 */
const BAR_ACT1_EASE_POWER = 2;
/** 第一阶段摆幅（小幅角力，不与开战语音抢戏；2026-08-03 从 1 提到 3：±0.9% 太死，几乎看不出争斗感） */
const BAR_SWING_ACT1 = 4;
/** 第二阶段摆幅：起手拉满 4 → 收束到 3（2026-08-03 从 1 提到 3：收束太狠导致后半段几乎静止） */
const BAR_SWING_ACT2_FROM = 6;
const BAR_SWING_ACT2_TO = 4;
/** 第三阶段相持的摆幅（主人要「大浮动摇摆」，故远大于前两阶段的收束值） */
const BAR_SWING_ACT3 = 7;

/**
 * 文化标签文案表：技能条上那枚「能征惯战 / 山河险固」样式的名牌。
 *
 * 键 = `GameConfig.CULTURE_COMBAT.TIER_TABLE` 里的系数档（野战取 [0]，守军取 [1]）。
 *
 * ⚠️ **改六维表时必须同步这里**：2026-07-29 把青藏/日本野战改成 1.05、西域守军改成 1.15，
 *    而当时这两张表没有对应档位，`LABELS[round] ?? ''` 直接返回空串 → 文化标签整枚消失且零报错。
 *    西亚野战 1.05 更是从加入那天起就一直没标签。教训：查不到不能静默吞掉。
 *    现已改为**就近取档兜底**（下面的 resolveCultureTagLabel），并由 `npm run culture:audit`
 *    校验六维表里每个攻/防档位都能精确命中一个标签。
 */
const CULTURE_TAG_ATK_LABELS: Record<number, string> = {
    1.20: '侵略如火', 1.15: '骁勇善战', 1.10: '能征惯战', 1.05: '士马精强',
    1.00: '习于行阵', 0.95: '缮甲厉兵', 0.90: '据阵自保', 0.85: '力战自守', 0.80: '堪以一战',
};
const CULTURE_TAG_DEF_LABELS: Record<number, string> = {
    1.20: '山河险固', 1.15: '金城汤池', 1.10: '城池为固', 1.05: '堡山而立',
    1.00: '据城而守', 0.95: '凭城为守', 0.90: '山城自顾', 0.85: '土垣自蔽', 0.80: '无遮无蔽',
};

/**
 * 命运运气标签文案表：血槽上方四字大标签。
 * 键 = 运气系数档位（[0.80, 1.20] 区间）。
 */
const LUCK_TAG_LABELS: Record<number, string> = {
    1.20: '天命所归', 1.15: '鸿运当头', 1.10: '时运亨通', 1.05: '渐入佳境',
    1.00: '寻常之数', 0.95: '微见阻滞', 0.90: '时运不济', 0.85: '命途多舛', 0.80: '天道不顺',
};

/** 取命运运气标签；档位未精确命中时就近取档 */
export function resolveLuckTagLabel(mult: number): string {
    const round = Math.round(mult * 100) / 100;
    const exact = LUCK_TAG_LABELS[round];
    if (exact) return exact;
    let best = '寻常之数';
    let bestGap = Infinity;
    for (const k of Object.keys(LUCK_TAG_LABELS)) {
        const gap = Math.abs(parseFloat(k) - round);
        if (gap < bestGap) {
            bestGap = gap;
            best = LUCK_TAG_LABELS[parseFloat(k)];
        }
    }
    return best;
}

/**
 * 三势适性标签文案：根据武将天赋（造势/借势/逆势）与当前战局契合度解析四字标签。
 * - 契合本命（1.20）：造势「因势乘便」/ 借势「借力打力」 / 逆势「绝处逢生」
 * - 次适（1.10）：见机行事
 * - 错位/常态（1.00）：随机制变
 */
export function resolveAptitudeTagLabel(aptitude: string, aptMult: number): string {
    if (aptMult >= 1.19) {
        if (aptitude === 'create') return '因势乘便';
        if (aptitude === 'leverage') return '借力打力';
        if (aptitude === 'reverse') return '绝处逢生';
    } else if (aptMult >= 1.09) {
        return '见机行事';
    }
    return '随机制变';
}

/**
 * 攻防风格标签文案：根据武将攻防风格（善攻/善防/双行）与攻守角色解析四字标签。
 * - 专攻本位（攻城/野攻）：锐不可当
 * - 专守本位（守城/驻防）：固若金汤
 * - 攻守兼备（双行）：攻守兼资
 * - 善攻处于守方：以攻代守
 * - 善防处于攻方：勉为其难
 */
export function resolveAttackStyleTagLabel(style: string, isAttacker: boolean): string {
    if (style === 'balanced') return '攻守兼资';
    if (style === 'attack') {
        return isAttacker ? '锐不可当' : '以攻代守';
    }
    if (style === 'defense') {
        return isAttacker ? '勉为其难' : '固若金汤';
    }
    return isAttacker ? '锐不可当' : '固若金汤';
}

let classicAndChronicleYearCache: Map<string, number> | null = null;

function lookupClassicOrChronicleYear(cleanTitle: string): number | null {
    if (!classicAndChronicleYearCache) {
        const m = new Map<string, number>();
        for (const ev of CHRONICLE_MAINLINE) {
            const y = ev.battle?.battleYear ?? ev.year;
            if (typeof y === 'number' && Number.isFinite(y)) {
                if (ev.battle?.battleName && !m.has(ev.battle.battleName)) m.set(ev.battle.battleName, y);
                if (ev.title && !m.has(ev.title)) m.set(ev.title, y);
            }
        }
        for (const b of Object.values(GENERAL_FIRST_BATTLES)) {
            if (b.battleName && !m.has(b.battleName)) m.set(b.battleName, b.battleYear);
        }
        for (const list of Object.values(GENERAL_EXTRA_CLASSIC_BATTLES)) {
            for (const b of list) {
                if (b.battleName && !m.has(b.battleName)) m.set(b.battleName, b.battleYear);
            }
        }
        classicAndChronicleYearCache = m;
    }
    return classicAndChronicleYearCache.get(cleanTitle) ?? null;
}

/**
 * 🔴 [2026-09-16 主人定 / 2026-11-17 改格式] 在战役名称前面添加真实的历史年份
 * 规则与示例：前221年，秦灭齐临淄之战 / 208年，赤壁之战
 */
export function formatBattleTitleWithYear(rawTitle: string, yearInput?: number | string | null): string {
    if (!rawTitle) return '';

    let year: number | null = null;
    let cleanTitle = rawTitle.trim();

    // 1. 若标题本身包含年份前缀，如 "公元前334年 格拉尼库斯河战役" / "前221年，秦灭齐国之战" / "公元前331年-高加米拉战役"
    const inlineMatch = cleanTitle.match(/^(?:公元)?(前?\d+)年\s*[,，·\s-]?\s*(.+)$/);
    if (inlineMatch) {
        const yPart = inlineMatch[1];
        if (yPart.startsWith('前')) {
            year = -parseInt(yPart.slice(1), 10);
        } else {
            year = parseInt(yPart, 10);
        }
        cleanTitle = inlineMatch[2].trim();
    }

    // 2. 若未从标题提取出年份，从传入的 yearInput 读取
    if (year === null && yearInput !== undefined && yearInput !== null && yearInput !== '') {
        if (typeof yearInput === 'number' && !Number.isNaN(yearInput)) {
            year = yearInput;
        } else {
            const str = String(yearInput).trim();
            const numMatch = str.match(/(?:公元)?(前?\d+)年?/);
            if (numMatch) {
                const yPart = numMatch[1];
                if (yPart.startsWith('前') || str.includes('前')) {
                    year = -Math.abs(parseInt(yPart.replace(/[^\d]/g, ''), 10));
                } else {
                    year = parseInt(yPart, 10);
                }
            }
        }
    }

    // 3. 剥离末尾的 " · 野战" / " · 攻城战" / " · 海战"
    cleanTitle = cleanTitle.replace(/\s*·\s*(野战|攻城战|海战)$/, '').trim();

    // 4. 若仍无年份，依次查 HISTORICAL_EVENT_SCRIPT、编年史/名将经典战、核定海战表
    if (year === null) {
        const found = HISTORICAL_EVENT_SCRIPT.find(
            (ev) => ev.fieldBattleData?.title === cleanTitle
                 || ev.siegeData?.title === cleanTitle
                 || (ev.title && ev.title.includes(cleanTitle))
        );
        if (found) {
            year = found.year;
        }
    }
    if (year === null) {
        year = lookupClassicOrChronicleYear(cleanTitle);
    }
    if (year === null) {
        const navalParam = findNavalBattleParam(null, cleanTitle);
        if (navalParam && typeof navalParam.year === 'number') {
            year = navalParam.year;
        }
    }

    // 5. 若仍无年份，通过 EVENT_SITES 查表匹配战场地名
    if (year === null) {
        const baseName = cleanTitle.replace(/(战役|之战|围攻战|围城战)$/, '');
        const bfFound = EVENT_SITES.find((b) => b.name === cleanTitle || b.name === baseName);
        if (bfFound && typeof bfFound.scriptYear === 'number') {
            year = bfFound.scriptYear;
        }
    }

    // 6. 🔴 [2026-09-16 主人铁律] 乱斗一律不加时间！只给历史模式 / 历史事件添加时间：
    //    历史模式（centenarian）取当前历史舞台年份兜底；乱斗模式保持 year = null，不拼年份前缀。
    if (year === null && getGameMode() === 'centenarian') {
        const stageYear = getCurrentStageYear();
        if (typeof stageYear === 'number' && Number.isFinite(stageYear)) {
            year = stageYear;
        }
    }

    // 7. 拼接格式化结果：前XXX年，XXX 或 XXX年，XXX
    if (year !== null) {
        const prefix = year < 0 ? `前${Math.abs(year)}年` : `${year}年`;
        return `${prefix}，${cleanTitle}`;
    }

    return cleanTitle;
}

/**
 * 名将光环标签文案：历史名将登场自带 ×1.30 名将光环。
 */
export function resolveFamousTagLabel(isFamous: boolean): string | null {
    return isFamous ? '威震华夏' : null;
}

/**
 * 援军合力标签文案：多路援军入场时的加权协力标签。
 * - 得助大顺（>1.05）：同仇敌忾
 * - 掣肘受阻（<0.95）：各自为战
 * - 寻常合兵（0.95~1.05）：合兵协力
 */
export function resolveReinforcementTagLabel(joinLuck: number): string {
    if (joinLuck > 1.05) return '同仇敌忾';
    if (joinLuck < 0.95) return '各自为战';
    return '合兵协力';
}

/** 取文化标签；档位未精确命中时就近取档（绝不返回空串让标签凭空消失） */
export function resolveCultureTagLabel(mult: number, isGarrison: boolean): string {
    const table = isGarrison ? CULTURE_TAG_DEF_LABELS : CULTURE_TAG_ATK_LABELS;
    const exact = table[mult];
    if (exact) return exact;
    let best = '';
    let bestGap = Infinity;
    for (const k of Object.keys(table)) {
        const gap = Math.abs(parseFloat(k) - mult);
        if (gap < bestGap) { bestGap = gap; best = table[parseFloat(k)]; }
    }
    return best;
}

/** 供审计脚本核对覆盖率：该系数档是否在文案表里有**精确**对应（就近兜底不算命中） */
export function hasCultureTagLabel(mult: number, isGarrison: boolean): boolean {
    return !!(isGarrison ? CULTURE_TAG_DEF_LABELS : CULTURE_TAG_ATK_LABELS)[mult];
}

/** 战报技能条/系数链：精锐（第 7 环）用番号专名作标签（去「军团」等尾缀） */
function getLegionEliteBadgeName(unit: IBattleUnit): string {
    if (unit.unitType === 'city') {
        const eliteName = readSiegeGarrisonEliteName(unit.getEntity?.());
        if (eliteName) return eliteName;
    }
    // 优先实时军团名（精锐改名/远征改名），勿死读 adapter 创建时快照
    const army = unit.getEntity?.() as Army | undefined;
    // 🔴 [2026-09-23] 战场事件史实军团：军团名只写「马其顿军团」，番号挂在 eliteOverride 上
    const genId = army?.generalId ?? (unit as { generalId?: string | null }).generalId;
    if (genId) {
        const genElite = getGeneralEliteLegionName(genId);
        if (genElite) return genElite;
    }
    if (army?.eliteOverride?.name) return army.eliteOverride.name;
    const live = (army?.name ?? '').trim();
    const elite = army ? getLegionEliteLegionName(army) : null;
    const raw = (live || elite || unit.name || '').trim();
    if (!raw) return '精锐';
    return raw;
}

/** 精锐五级 → 二字标签。档位名统一走 ExpeditionLegions.getEliteTierDisplayName（T0 传奇｜T1 战略｜T2 战术｜T3 知名｜T4 存在）。按 unit 所属据点查精锐，不依赖 army.isElite */
function getEliteTierLabel(unit: IBattleUnit): string | null {
    const tier = getUnitEliteTier(unit);
    if (tier !== null) {
        return getEliteTierDisplayName(tier) || null;
    }
    // fallback：从 entity 的 cityId 直接查精锐 config
    const entity = unit.getEntity?.() as { homeCityId?: string; getSourceCityId?: () => string | null } | undefined;
    const cityId = entity?.homeCityId ?? entity?.getSourceCityId?.() ?? null;
    if (cityId) {
        const config = getCityEliteConfig(cityId);
        if (config?.tier !== undefined) {
            return getEliteTierDisplayName(config.tier) || null;
        }
    }
    return null;
}

export class CombatUI {
    private container: HTMLDivElement;
    private leftPortrait!: HTMLImageElement;
    private rightPortrait!: HTMLImageElement;
    /** scaleX 仅在此层；frame 负责进场位移，img 不挂 transform */
    private leftPortraitWrap!: HTMLDivElement;
    private rightPortraitWrap!: HTMLDivElement;
    private leftPortraitFrame!: HTMLDivElement;
    private rightPortraitFrame!: HTMLDivElement;
    private lineupPortraits: HTMLDivElement[] | null = null;
    private portraitLineups: Scene13WarInit['tournamentLineups'] | null = null;
    /** 晋级赛两队势力名 [攻方, 守方]（大立绘名牌下一行、换将播报用） */
    private tournamentNames: [string, string] | null = null;
    private lineupPortraitLayout: (() => void) | null = null;
    /** 战略地图上现在挂着谁的立绘栏；空＝没挂 */
    private strategicLineupKey = '';
    /** 这一场双方的名单：打完头阵、坐镇就换人了，收场画面还得照开打时的先后摆 */
    private boutLineups: { bout: object; key: string; lineups: [LineupGeneral[], LineupGeneral[]] | null } | null = null;
    private leftGeneralNameTag!: HTMLDivElement;
    private rightGeneralNameTag!: HTMLDivElement;
    private leftLegionTag!: HTMLDivElement;
    private rightLegionTag!: HTMLDivElement;
    private leftFamousBadge!: HTMLDivElement;
    private rightFamousBadge!: HTMLDivElement;
    private leftMinBtn!: HTMLButtonElement;
    private rightMinBtn!: HTMLButtonElement;
    private isPortraitMinimized: boolean = (() => {
        try {
            return localStorage.getItem('combat_portrait_minimized') === 'true';
        } catch {
            return false;
        }
    })();
    private indicatorLeftYou!: HTMLDivElement;
    private indicatorLeftLie!: HTMLDivElement;
    private indicatorRightYou!: HTMLDivElement;
    private indicatorRightLie!: HTMLDivElement;
    private indicatorJun!: HTMLDivElement;
    private leftCenterSixBadge!: HTMLSpanElement;
    private rightCenterSixBadge!: HTMLSpanElement;
    private centerSituationRow!: HTMLDivElement;
    private followedArmy: any = null;
    /** [军事科技] 科技行：双方各自已解锁科技名（只在 13 出兵口互攻时显示） */
    private techRow!: HTMLDivElement;
    /** [军事科技] 双方科技徽记区（内容由 renderTechSide 重绘） */
    /** [13 布局] 当前是否处于战术模式专属布局；进入/退出各执行一次，不逐帧重排 */
    private scene13LayoutOn = false;
    private scene13SpeedButton: HTMLButtonElement | null = null;
    private scene13TechSizeObserver: ResizeObserver | null = null;
    /** [13 布局] 进入 13 前的内联样式快照，退出时逐字还原（保证 8/9/10 逐像素不变） */
    private scene13SavedCss = new Map<HTMLElement, string>();
    /** [13 布局] 被临时移到 body 的元素 → 原父节点与原位置，退出时插回原处 */
    private scene13Reparented = new Map<HTMLElement, { parent: HTMLElement; next: Node | null }>();
    /** [13 布局] 攻守科技之间的分隔徽记（主人 2026-08-26：两侧科技中间放个 UI 作区分） */
    private techDivider: HTMLDivElement | null = null;
    private leftTechBox!: HTMLDivElement;
    private rightTechBox!: HTMLDivElement;
    private toggleCollapseBtn!: HTMLButtonElement;
    private exitBattleBtn!: HTMLButtonElement;
    private isCollapsed: boolean = false;
    /** [2026-09-19 主人定] 军团与精锐展示在科技旁边，名字下方删除设定 */
    private currentAttackerLegionName: string = '';
    private currentAttackerEliteName: string = '';
    private currentDefenderLegionName: string = '';
    private currentDefenderEliteName: string = '';
    /** 守城无在场武将时显示「据点名＋驻军」（如长安驻军；此时不显示武将精锐，2026-12-28） */
    private defenderGarrisonLabel: string = '';


    /** 技能脉冲状态：同名技能一局只放一次；双方撞车时后到方延后错开 */
    private skillPulseShownKeys = new Set<string>();
    /** 已燃时刻表（P1）：技能 Cut-in 实际弹出时刻 → 1.9s（surge 播完）后标签进入已燃态 */
    private readonly skillSpentAt = new Map<string, number>();
    /** 胜负定格（P0）：true 时 updateStats 不再覆写拉锯条/交界（终态已由 showBattleOutcome 写死） */
    private outcomeLocked = false;
    /** 兵力条上次写进页面的位置（%）；归位后置 NaN，保证下一次必写 */
    private barWrittenPct = NaN;
    /** 第三幕剧本锚点（2026-07-18 主人定）：进入第三幕瞬间的真实攻方%，崩溃/僵持/断崖从此起算 */
    private collapseStartAttPct: number | null = null;
    /** 平滑过渡的目标锚点：防止引擎翻盘时标尺跨半屏瞬间闪现 */
    private smoothedStalematePct: number = 50;
    private skillPulseLastAt = 0;
    private skillPulseTimers: number[] = [];
    /**
     * 🔴 [2026-10-20 主人令「攻守双方武将技不要同时释放」] 统一 Cut-in 闸门（真实毫秒）：
     * 任一方大字 Cut-in 弹出后，到此时刻前另一方的 Cut-in 一律顺延（不论语音路径、计时兜底还是战术集气路径），
     * 保证前一个 3 秒大字完整收尾后才放下一个。
     */
    private skillCutInBusyUntil = 0;
    private static readonly SKILL_CUTIN_GAP_MS = 3200;
    /** 同场双方技能连放时仅首句插技能音效（无语音兜底路径） */
    private skillBurstSfxPlayed = false;
    /**
     * 蓄力收缩（winddown）：会放技的一侧立绘从沉降后的 1.0 继续缓缩到 0.94，
     * 到相持阈值（技能亮相时刻）缩到底，脉冲从收缩值弹起 → 一收一放对比更狠。
     * 无技可放侧【不缩】（主人定：单侧缩到底没有回弹，两边立绘不对称）。
     * 逐帧按游戏内 elapsed 驱动（CSS 动画走真实时间，倍速下会漂移，故不用）。只动外框，不碰 img 调校。
     */
    private portraitWind: Record<'attacker' | 'defender', { driving: boolean; pulsed: boolean; scale: number; lastE?: number }> = {
        attacker: { driving: false, pulsed: false, scale: 1 },
        defender: { driving: false, pulsed: false, scale: 1 },
    };
    /** 蓄力收缩主段目标比例（线性缓缩到 0.90；主人定：要慢、要一直缩到释放） */
    private static readonly PORTRAIT_WIND_MIN_SCALE = 0.90;
    /** 主段走完后若技能仍未释放：继续极缓下潜的每秒速率与硬底（别停，直至释放） */
    private static readonly PORTRAIT_WIND_DRIFT_PER_SEC = 0.004;
    private static readonly PORTRAIT_WIND_FLOOR = 0.88;
    /** 慢直播：双方技能 Cut-in 理想错开（与 GeneralSkillCombat 同步） */
    private static readonly SKILL_PULSE_STAGGER_MS = SKILL_PULSE_STAGGER_IDEAL_SEC * 1000;

    // UI Elements
    private centerBackdrop!: HTMLDivElement;
    private centerPanel!: HTMLDivElement;
    private topInfoRow!: HTMLDivElement;
    private healthBarContainer!: HTMLDivElement;
    private leftTotalMultBadge!: HTMLSpanElement;
    private rightTotalMultBadge!: HTMLSpanElement;
    private leftBarTroopsBadge!: HTMLSpanElement;
    private rightBarTroopsBadge!: HTMLSpanElement;
    private attackerBar!: HTMLDivElement;
    private defenderBar!: HTMLDivElement;
    private clashEffect!: HTMLDivElement;
    private bottomInfoRow!: HTMLDivElement;
    private sideStatsRow!: HTMLDivElement;
    private skillsRow!: HTMLDivElement;
    private leftSkillsBox!: HTMLDivElement;
    private rightSkillsBox!: HTMLDivElement;
    private leftScene13SkillBar: HTMLDivElement | null = null;
    private rightScene13SkillBar: HTMLDivElement | null = null;

    // Text Elements
    private leftSideLabel!: HTMLDivElement;
    private rightSideLabel!: HTMLDivElement;
    private leftSideNameSpan!: HTMLSpanElement;
    private leftSideTroopsSpan!: HTMLSpanElement;
    private rightSideNameSpan!: HTMLSpanElement;
    private rightSideTroopsSpan!: HTMLSpanElement;
    private battleTitle!: HTMLDivElement;
    private battleYear!: HTMLDivElement;
    /** 侧栏展示用名称（不含兵力，由 updateStats 拼成「名称: 兵力」） */
    private attackerDisplayName = '';
    private defenderDisplayName = '';
    private attackerFactionId: string | null = null;
    private defenderFactionId: string | null = null;
    /** 显示用势力：无字叛军 panshu 占位（经典战同势力时为了让两军开打）→ 回到武将自己的势力；只影响界面文字/势力名，不改攻防判定 */
    private attackerDisplayFactionId: string | null = null;
    private defenderDisplayFactionId: string | null = null;
    /** ZOOM 13 展示侧：true 时守方（跟随军团）在左、攻方在右；战斗语义仍保持攻/守不变。 */
    private scene13SidesFlipped = false;
    /** 战术战按两军站位算出的左右（syncScene13WarStart 写入，收起面板时清）。
     *  有值时 show/showRegional 不再按跟拍军团改左右——它们在战术战启动后还会再调一次。 */
    private scene13LockedFlip: boolean | null = null;
    /** 当前战斗类型标签（野战 / 攻城 / 守城 / 海战），同步展示在顶部玩家面板与底部六计之间 */
    private currentBattleKindLabel: '野战' | '攻城' | '守城' | '海战' = '野战';
    private techDividerKindBadge: HTMLSpanElement | null = null;
    private leftMultBadge: HTMLSpanElement | null = null;
    private rightMultBadge: HTMLSpanElement | null = null;
    private leftFactionNameSpan!: HTMLSpanElement;
    private rightFactionNameSpan!: HTMLSpanElement;
    private leftCultureBadge!: HTMLSpanElement;
    private rightCultureBadge!: HTMLSpanElement;
    private leftSkillBadge!: HTMLSpanElement;
    private rightSkillBadge!: HTMLSpanElement;
    private leftLegionBadge!: HTMLSpanElement;
    /** 战术战斗攻、守两方的文化横幅，见 renderCultureBanners */
    private readonly cultureBanners: [HTMLElement | null, HTMLElement | null] = [null, null];
    private rightLegionBadge!: HTMLSpanElement;
    private leftLuckBadge!: HTMLSpanElement;
    private rightLuckBadge!: HTMLSpanElement;
    private leftAptitudeBadge!: HTMLSpanElement;
    private rightAptitudeBadge!: HTMLSpanElement;
    private leftReinfJoinBadge!: HTMLSpanElement;
    private rightReinfJoinBadge!: HTMLSpanElement;
    private leftReinfRow!: HTMLDivElement;
    private rightReinfRow!: HTMLDivElement;
    private leftReinfNameSpan!: HTMLSpanElement;
    private leftReinfTroopsSpan!: HTMLSpanElement;
    private leftReinfMultBadge!: HTMLSpanElement;
    private rightReinfNameSpan!: HTMLSpanElement;
    private rightReinfTroopsSpan!: HTMLSpanElement;
    private rightReinfMultBadge!: HTMLSpanElement;

    private isSideOnLeft(side: 'attacker' | 'defender'): boolean {
        return side === (this.scene13SidesFlipped ? 'defender' : 'attacker');
    }

    private sideElement<T>(side: 'attacker' | 'defender', left: T, right: T): T {
        return this.isSideOnLeft(side) ? left : right;
    }

    private applyBattleBarOrientation(): void {
        if (!this.attackerBar || !this.defenderBar) return;
        const attackerFill = 'linear-gradient(180deg, rgba(255,245,215,0.22) 0%, transparent 40%, rgba(0,0,0,0.34) 100%), repeating-linear-gradient(-45deg, transparent, transparent 5px, rgba(0,0,0,0.15) 5px, rgba(0,0,0,0.15) 10px), linear-gradient(90deg, #6e1220 0%, #a83c14 32%, #d46e1c 66%, #f2ac2e 100%)';
        const defenderFill = 'linear-gradient(180deg, rgba(225,248,255,0.20) 0%, transparent 40%, rgba(0,0,0,0.34) 100%), repeating-linear-gradient(-45deg, transparent, transparent 5px, rgba(0,0,0,0.13) 5px, rgba(0,0,0,0.13) 10px), linear-gradient(90deg, #102230 0%, #1f4b62 35%, #327490 68%, #54b2cc 100%)';
        this.attackerBar.style.background = this.scene13SidesFlipped ? defenderFill : attackerFill;
        this.defenderBar.style.background = this.scene13SidesFlipped ? attackerFill : defenderFill;
        if (this.scene13LayoutOn) {
            const warmStyle = (el: HTMLElement | null) => {
                if (!el) return;
                el.style.border = '1px solid rgba(255, 214, 102, 0.92)';
                el.style.color = '#fff4c2';
                el.style.background = 'linear-gradient(180deg, rgba(54, 22, 8, 0.95) 0%, rgba(24, 9, 3, 0.98) 100%)';
                el.style.boxShadow = '0 2px 8px rgba(0,0,0,0.9), 0 0 10px rgba(245, 178, 45, 0.32), inset 0 1px 0 rgba(255,240,185,0.25)';
            };
            const coolStyle = (el: HTMLElement | null) => {
                if (!el) return;
                el.style.border = '1px solid rgba(118, 208, 238, 0.92)';
                el.style.color = '#d8f6ff';
                el.style.background = 'linear-gradient(180deg, rgba(10, 36, 54, 0.95) 0%, rgba(4, 16, 26, 0.98) 100%)';
                el.style.boxShadow = '0 2px 8px rgba(0,0,0,0.9), 0 0 10px rgba(82, 182, 225, 0.32), inset 0 1px 0 rgba(210,245,255,0.22)';
            };
            if (this.scene13SidesFlipped) {
                coolStyle(this.leftBarTroopsBadge);
                warmStyle(this.rightBarTroopsBadge);
            } else {
                warmStyle(this.leftBarTroopsBadge);
                coolStyle(this.rightBarTroopsBadge);
            }
        }
    }

    private currentBattle: Battle | null = null;
    private currentRegionalUnits: { attackers: IBattleUnit[], defenders: IBattleUnit[] } | null = null;
    private isVisible: boolean = false;
    private static readonly REGIONAL_TAIL_MS = 3000; // 短尾 3 秒：容纳战报定格卡 + 败方褪灰
    /** 无战场绑定时兜底（现实毫秒） */
    private static readonly REGIONAL_FALLBACK_MS = 65_000;
    private regionalHideTimer: ReturnType<typeof setTimeout> | null = null;
    /** 绑定战场后按「剩余游戏时长」刷新，避免援军加时 / 暂停时 UI 提前关 */
    private regionalSafetyDeadline = 0;
    private boundRegionalBattleField: BattleField | null = null;
    /** 旧版 1v1 Battle 无 BattleField 时，用此字段供徽章识别攻城/野战 */
    private currentBattleType: import('../combat/CombatSystem').BattleType | undefined;
    private lastTimeScale = 1;

    // Interactive Customization (Per-Event Keying)
    private fileInput!: HTMLInputElement;
    private currentBattleKey: string = '';
    private tempIsLeft: boolean = true;
    public portraitConfig: PortraitConfigManager;
    private portraitSourceFacing: Record<'attacker' | 'defender', PortraitSourceFacing> = {
        attacker: 'right',
        defender: 'right',
    };

    /** 旧版右键翻转曾用泛用标题作 key，勿再让 mirror 覆盖自动朝向 */
    private static readonly LEGACY_GENERIC_PORTRAIT_KEYS = new Set(['区域冲突']);

    /** 暂停钩子（GameApp 注入 timeSystem），游戏内校正立绘时暂停推演 */
    /** 战略地图上点了跟随军团某员副将的立绘：换他当主将 */
    public leadPickHook?: (army: Army, generalId: string) => void;
    public pauseHook?: { setPaused(p: boolean): void; isGamePaused(): boolean };
    /** 立绘校正面板（游戏内一键校正 + 方向键微调 + 保存） */
    private correctorOpen = false;
    /** 立绘校正器是否打开（供键盘导航等外部模块判定：校正期间方向键/WASD 不得平移镜头） */
    public isCorrectorOpen(): boolean { return this.correctorOpen; }
    private correctorSide: 'attacker' | 'defender' = 'attacker';
    /** 当前 F2 选中的立绘目标键：'attacker' | 'defender' | 'lineup:0:<generalId>' | 'lineup:1:<generalId>' */
    private correctorTargetKey: string = 'attacker';
    private correctorPanel: HTMLDivElement | null = null;
    private correctorPrevPaused = false;
    /** 实时预览用：DEFAULT_PORTRAIT_ADJUST 的工作副本，仅覆盖当前编辑张 */
    private correctorData: PortraitAdjustData = structuredClone(DEFAULT_PORTRAIT_ADJUST);
    /** 上次开战时从磁盘刷新调校的时间（节流用，混战时开战频繁） */
    private correctorLastDiskFetchMs = 0;
    private correctorDraft: Required<PortraitAdjustValues> = { scale: 1, offsetX: 0, offsetY: 0 };
    /** 本场 F2 内改过的立绘路径；Esc 退出时一并写盘 */
    private correctorDirtyPaths = new Set<string>();
    /** 每累积 N 张不同立绘自动触发一次写盘（防页面崩溃丢失调校） */
    private static readonly AUTO_SAVE_EVERY = 10;
    /** 十字准星参照线（竖中线 + 24% 眼线）开关与元素 */
    private correctorCrosshairOn = true;
    /** F2 打开前 Leaflet 键盘缩放是否启用（关闭 F2 时恢复） */
    private correctorMapKeyboardWasEnabled = true;
    private leftCrosshair: HTMLDivElement | null = null;
    private rightCrosshair: HTMLDivElement | null = null;
    private crosshairBtn: HTMLButtonElement | null = null;
    /** F2 选中副将时临时借用该侧底部大立绘主位，此处保存原主将快照以便切走或关闭 F2 时无损还原 */
    private correctorMainPreview: {
        side: 'attacker' | 'defender';
        targetKey: string;
        origSrc: string;
        origPath: string;
        origFallen: boolean;
        origFacing: PortraitSourceFacing;
        origName: string;
        origGeneralId: string;
        origFamousDisplay: string;
        origLegionText: string;
        origLegionDisplay: string;
        origLegionTitle: string;
    } | null = null;

    /** F2 开启时：点击武将名 → 选文件夹 + 绑立绘 */
    private portraitPickerPanel: HTMLDivElement | null = null;
    private portraitPickerGrid: HTMLDivElement | null = null;
    private portraitPickerStatus: HTMLDivElement | null = null;
    private portraitPickerTitle: HTMLDivElement | null = null;
    private portraitPickerFolderSelect: HTMLSelectElement | null = null;
    /** 浏览与绑定共用：该夹下列图，并写入 {generalId}.png */
    private portraitPickerFolder = '/assets/inbox/';
    private portraitPickerCatalog: { folder: string; label: string; images: string[] }[] = [];
    private portraitPickerGeneralId: string | null = null;
    private portraitPickerSide: 'attacker' | 'defender' | null = null;
    private portraitPickerTargetKey: string | null = null;
    private portraitPickerSelectedPath: string | null = null;
    private portraitPickerOpen = false;
    /** 选图器 catalog 版本号（写盘/绑图后 bump，强制缩略图 cache-bust） */
    private portraitPickerCatalogRev = 0;
    private portraitBindStaging: {
        generalId: string;
        sourcePath: string;
        targetFolder: string;
        side: 'attacker' | 'defender';
        targetKey: string;
        destPath: string;
    }[] = [];

    constructor() {
        document.querySelectorAll('#combat-ui-panel, [data-combat-ui-detached="true"]').forEach((el) => el.remove());
        this.portraitConfig = new PortraitConfigManager();
        // 🔴 [2026-10-20 主人令「不要语音比大字早，宁可字早」] 技能语音出队前先问 Cut-in 闸门：另一方大字未收尾 → 语音一起等
        speechAnnouncer.setSkillCutInGate(() => Math.max(0, this.skillCutInBusyUntil - Date.now()));
        this.injectGlobalStyles();
        this.container = this.createContainer();
        this.createElements();
        document.body.appendChild(this.container);
        // F2 立绘校正／绑定要写盘接口：开发版和直播打包版（tools/live-server）都有，线上版没有，不装热键
        if (PORTRAIT_EDIT) {
            this.setupCorrectorHotkeys();
        }
    }

    // [NEW] Inject Keyframes for high-end animations
    private injectGlobalStyles() {
        const style = document.createElement('style');
        style.innerHTML = `
            /* 字体已由 src/ui/local-fonts.css 自带本地映射，不再外链 fonts.googleapis.com */

            @keyframes text-shimmer {
                0% { text-shadow: 0 0 5px rgba(255,215,0,0.3); }
                50% { text-shadow: 0 0 15px rgba(255,215,0,0.8), 0 0 30px rgba(255,100,0,0.6); }
                100% { text-shadow: 0 0 5px rgba(255,215,0,0.3); }
            }
            @keyframes clash-pulse {
                0% { opacity: 0.8; box-shadow: 0 0 12px #FFD700, 0 0 20px rgba(255, 120, 40, 0.5); }
                50% { opacity: 1; box-shadow: 0 0 24px #FFD700, 0 0 40px rgba(255, 120, 40, 0.9), 0 0 60px rgba(255, 80, 20, 0.4); }
                100% { opacity: 0.8; box-shadow: 0 0 12px #FFD700, 0 0 20px rgba(255, 120, 40, 0.5); }
            }
            @keyframes troop-pulse {
                0% { transform: scale(1); }
                40% { transform: scale(1.12); }
                100% { transform: scale(1); }
            }
            @keyframes tactical-skill-pop {
                0% { opacity: 0; transform: translate(-50%, -50%) scale(0.6); }
                15% { opacity: 1; transform: translate(-50%, -50%) scale(1.08); }
                85% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
                100% { opacity: 0; transform: translate(-50%, -50%) scale(1.15); }
            }
            /* 武将技释放：立绘快速放大 → 缓缓复原（动外框，不碰 img 调校）
               起点读 --pre-scale：蓄力收缩(winddown)把立绘缓缩到 0.90 后，从收缩值直接弹到 1.1，
               对比幅度 ≈ +22%，爆发感更强。无蓄力时回退 scale(1)，行为同旧版。 */
            @keyframes portrait-skill-surge {
                0% { transform: scale(var(--pre-scale, 1)); animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1); }
                15% { transform: scale(1.10); animation-timing-function: cubic-bezier(0.33, 1, 0.68, 1); }
                100% { transform: scale(1); }
            }
            @keyframes skill-cut-in {
                0% { transform: translate(-50%, -50%) scale(0.5); opacity: 0; }
                10% { 
                    transform: translate(-50%, -50%) scale(1.1); 
                    opacity: 1; 
                }
                15% { transform: translate(-50%, -50%) scale(1.0); }
                85% { 
                    transform: translate(-50%, -50%) scale(1.05); 
                    opacity: 1; 
                }
                100% { transform: translate(-50%, -50%) scale(1.15); opacity: 0; }
            }
            @keyframes panel-entrance {
                0% { transform: translateY(250%); }
                60% { transform: translateY(-6px); }
                80% { transform: translateY(3px); }
                100% { transform: translateY(0); }
            }
            /* 立绘外框进场：左从左→右，右从右→左；overshoot 越位再弹回 */
            @keyframes portrait-frame-enter-left {
                0%   { opacity: 0; transform: translateX(-150px) scale(1.045); }
                70%  { opacity: 1; transform: translateX(6px)   scale(1.045); }
                100% { opacity: 1; transform: translateX(0)     scale(1.045); }
            }
            @keyframes portrait-frame-enter-right {
                0%   { opacity: 0; transform: translateX(150px) scale(1.045); }
                70%  { opacity: 1; transform: translateX(-6px)  scale(1.045); }
                100% { opacity: 1; transform: translateX(0)     scale(1.045); }
            }
            /* 胜负定格（2026-07-18 主人定 P0）：「XX 勝」标题弹出 */
            @keyframes outcome-title-pop {
                0% { transform: scale(1.35); opacity: 0.3; filter: brightness(2.2) drop-shadow(0 0 26px rgba(255, 215, 0, 0.9)); }
                60% { transform: scale(0.97); opacity: 1; }
                100% { transform: scale(1); filter: brightness(1) drop-shadow(0 2px 2px rgba(0,0,0,0.8)) drop-shadow(0 6px 12px rgba(0,0,0,0.6)); }
            }
            /* 胜负定格：clash 交界爆闪（末帧回到 clash-pulse 的原生辉光） */
            @keyframes clash-burst-flash {
                0% { filter: brightness(3.2); box-shadow: 0 0 30px #FFF, 0 0 64px #FFD700, 0 0 96px rgba(255, 120, 40, 0.95); }
                100% { filter: brightness(1); box-shadow: 0 0 16px #FFD700, 0 0 28px rgba(255, 120, 40, 0.6), 0 0 48px rgba(255, 80, 20, 0.25); }
            }
            /* 已燃技能标签（2026-07-18 主人定 P1）：放过的技不再复原——降亮度+金框；
               中途进场的观众一眼看出双方各放了几个技（悬念：谁还捏着技）。
               标签每帧由 updateSkillBadges 重建，此类在创建时按 skillSpentAt 补挂 */
            .skill-tag-spent {
                position: relative !important;
                filter: brightness(0.5) saturate(0.55) !important;
                border-color: rgba(255, 215, 0, 0.75) !important;
                border-bottom: 2px solid rgba(255, 215, 0, 0.9) !important;
                box-shadow: 0 0 10px rgba(255, 200, 60, 0.3), inset 0 0 8px rgba(255, 215, 0, 0.12) !important;
            }
            .combat-ui-collapse-btn {
                position: absolute;
                top: -24px;
                left: 50%;
                transform: translateX(-50%);
                height: 24px;
                padding: 0 18px;
                background: linear-gradient(180deg, rgba(28, 22, 16, 0.94) 0%, rgba(12, 10, 8, 0.96) 100%);
                border: 1px solid rgba(212, 175, 55, 0.6);
                border-bottom: none;
                border-radius: 8px 8px 0 0;
                color: #f5e6c8;
                font-family: 'Noto Serif SC', 'Cinzel', serif;
                font-size: 12px;
                font-weight: bold;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 4px;
                cursor: pointer;
                pointer-events: auto;
                z-index: 40;
                box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.5), inset 0 1px 2px rgba(255, 215, 0, 0.25);
                transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
                user-select: none;
                outline: none;
            }
            .combat-ui-collapse-btn:hover {
                background: linear-gradient(180deg, rgba(55, 42, 28, 0.98) 0%, rgba(30, 22, 15, 0.98) 100%) !important;
                border-color: rgba(255, 215, 0, 0.9) !important;
                color: #FFF !important;
                box-shadow: 0 -3px 14px rgba(255, 215, 0, 0.45), inset 0 1px 3px rgba(255, 215, 0, 0.4) !important;
            }
            .combat-ui-collapse-btn:active {
                filter: brightness(0.9);
            }
            #combat-ui-panel.is-collapsed > *:not(.combat-ui-collapse-btn) {
                opacity: 0 !important;
                visibility: hidden !important;
                pointer-events: none !important;
            }
            .combat-portrait-frame {
                transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.3s ease;
            }
            #combat-ui-panel.is-scene13 .combat-portrait-frame {
                will-change: transform;
            }
            .combat-portrait-frame.is-left {
                transform-origin: left bottom !important;
            }
            .combat-portrait-frame.is-right {
                transform-origin: right bottom !important;
            }
            .combat-portrait-frame.is-left.is-minimized {
                transform: translateX(-100%);
            }
            .combat-portrait-frame.is-right.is-minimized {
                transform: translateX(100%);
            }
            .combat-portrait-frame.is-minimized .combat-portrait-wrap,
            .combat-portrait-frame.is-minimized .combat-general-name-tag,
            .combat-portrait-frame.is-minimized .combat-legion-name-tag,
            .combat-portrait-frame.is-minimized .combat-famous-badge {
                opacity: 0 !important;
                visibility: hidden !important;
                pointer-events: none !important;
            }
            .combat-portrait-min-btn {
                position: absolute;
                bottom: 50px;
                width: 22px;
                height: 22px;
                display: flex;
                align-items: center;
                justify-content: center;
                background: linear-gradient(135deg, rgba(42, 22, 9, 0.94) 0%, rgba(20, 10, 3, 0.98) 100%);
                border: 1px solid rgba(255, 215, 0, 0.65);
                border-radius: 3px;
                color: #dfc28c;
                font-family: sans-serif;
                font-size: 11px;
                font-weight: bold;
                line-height: 1;
                cursor: pointer;
                pointer-events: auto;
                z-index: 1;
                box-shadow: 0 2px 8px rgba(0, 0, 0, 0.8), inset 0 0 4px rgba(255, 215, 0, 0.2);
                transition: background 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s, transform 0.25s, right 0.25s, left 0.25s, top 0.25s, bottom 0.25s;
                user-select: none;
                padding: 0;
            }
            .combat-portrait-min-btn:hover {
                background: linear-gradient(135deg, rgba(65, 36, 16, 0.98) 0%, rgba(35, 18, 6, 0.98) 100%);
                border-color: rgba(255, 215, 0, 0.95);
                color: #fff;
                box-shadow: 0 0 10px rgba(255, 215, 0, 0.4), inset 0 0 6px rgba(255, 215, 0, 0.35);
            }
            .combat-portrait-min-btn:active {
                filter: brightness(0.9);
            }
            .combat-portrait-frame.is-left .combat-portrait-min-btn {
                left: 12px;
                right: auto;
            }
            .combat-portrait-frame.is-right .combat-portrait-min-btn {
                right: 12px;
                left: auto;
            }
            .combat-portrait-frame.is-left.is-minimized .combat-portrait-min-btn {
                right: -24px;
                left: auto;
                top: auto;
                bottom: 50px;
                z-index: 45;
            }
            .combat-portrait-frame.is-right.is-minimized .combat-portrait-min-btn {
                left: -24px;
                right: auto;
                top: auto;
                bottom: 50px;
                z-index: 45;
            }
        `;
        document.head.appendChild(style);
    }

    private createContainer(): HTMLDivElement {
        const div = document.createElement('div');
        div.id = 'combat-ui-panel';
        div.style.cssText = `
            position: fixed;
            bottom: 0; 
            left: 0;
            width: 100vw;
            height: ${uiPx(T.panelHeight)};
            background: transparent;
            padding: 0;
            z-index: ${T.zIndex.panel};
            pointer-events: none;
            overflow: visible;
        `;

        return div;
    }

    /** 顶饰金线：铺在左右立绘之间的中栏顶部，带双层流光与中央菱印暗辉 */
    private createCenterGoldAccent(): HTMLDivElement {
        const accent = document.createElement('div');
        accent.style.cssText = `
            position: absolute;
            top: 0;
            left: 3%;
            right: 3%;
            height: 2px;
            background: linear-gradient(90deg,
                transparent 0%,
                rgba(212, 165, 55, 0.25) 12%,
                rgba(255, 215, 90, 0.82) 35%,
                rgba(255, 245, 190, 1) 50%,
                rgba(255, 215, 90, 0.82) 65%,
                rgba(212, 165, 55, 0.25) 88%,
                transparent 100%);
            box-shadow: 0 0 12px rgba(255, 200, 60, 0.55), 0 2px 18px rgba(255, 160, 30, 0.35);
            pointer-events: none;
        `;
        const subLine = document.createElement('div');
        subLine.style.cssText = `
            position: absolute;
            top: 4px;
            left: 14%;
            right: 14%;
            height: 1px;
            background: linear-gradient(90deg, transparent 0%, rgba(255, 215, 0, 0.32) 30%, rgba(255, 230, 130, 0.55) 50%, rgba(255, 215, 0, 0.32) 70%, transparent 100%);
            pointer-events: none;
        `;
        accent.appendChild(subLine);
        return accent;
    }

    private createElements() {
        this.fileInput = document.createElement('input');
        this.fileInput.type = 'file';
        this.fileInput.accept = 'image/webp, image/png, image/jpeg';
        this.fileInput.style.display = 'none';
        this.fileInput.addEventListener('change', (e) => this.handleFileSelect(e));
        this.container.appendChild(this.fileInput);

        // --- PORTRAITS + 侧栏军名/兵力 ---
        const leftFrame = this.createPortraitFrame();
        this.leftPortraitFrame = leftFrame;
        leftFrame.classList.add('combat-portrait-frame', 'is-left');
        leftFrame.style.left = '0';
        leftFrame.style.bottom = '0';
        leftFrame.style.pointerEvents = 'auto';
        this.leftPortraitWrap = this.createPortraitFacingWrap('left');
        this.leftPortrait = this.createPortraitImage();
        this.setupPortraitInteraction(this.leftPortrait, true);
        const leftClip = this.createPortraitClip();
        leftClip.appendChild(this.leftPortrait);
        this.leftPortraitWrap.appendChild(leftClip);
        leftFrame.appendChild(this.leftPortraitWrap);
        this.leftGeneralNameTag = this.createGeneralNameTag('left');
        leftFrame.appendChild(this.leftGeneralNameTag);
        this.leftLegionTag = this.createLegionNameTag('left');
        leftFrame.appendChild(this.leftLegionTag);
        this.leftFamousBadge = this.createFamousBadge('left');
        leftFrame.appendChild(this.leftFamousBadge);
        this.leftMinBtn = this.createPortraitMinimizeBtn('left');
        leftFrame.appendChild(this.leftMinBtn);
        leftFrame.addEventListener('click', (e) => {
            if (!this.correctorOpen || this.portraitPickerOpen) return;
            e.stopPropagation();
            const active = this.resolveActiveCorrectorTarget();
            if (active?.visualSide === 'left') return;
            const side: 'attacker' | 'defender' = this.scene13SidesFlipped ? 'defender' : 'attacker';
            this.selectCorrectorTargetKey(side);
        });

        const rightFrame = this.createPortraitFrame();
        this.rightPortraitFrame = rightFrame;
        rightFrame.classList.add('combat-portrait-frame', 'is-right');
        rightFrame.style.right = '0';
        rightFrame.style.bottom = '0';
        rightFrame.style.pointerEvents = 'auto';
        this.rightPortraitWrap = this.createPortraitFacingWrap('right');
        this.rightPortrait = this.createPortraitImage();
        this.setupPortraitInteraction(this.rightPortrait, false);
        const rightClip = this.createPortraitClip();
        rightClip.appendChild(this.rightPortrait);
        this.rightPortraitWrap.appendChild(rightClip);
        rightFrame.appendChild(this.rightPortraitWrap);
        this.rightGeneralNameTag = this.createGeneralNameTag('right');
        rightFrame.appendChild(this.rightGeneralNameTag);
        this.rightLegionTag = this.createLegionNameTag('right');
        rightFrame.appendChild(this.rightLegionTag);
        this.rightFamousBadge = this.createFamousBadge('right');
        rightFrame.appendChild(this.rightFamousBadge);
        this.rightMinBtn = this.createPortraitMinimizeBtn('right');
        rightFrame.appendChild(this.rightMinBtn);
        rightFrame.addEventListener('click', (e) => {
            if (!this.correctorOpen || this.portraitPickerOpen) return;
            e.stopPropagation();
            const active = this.resolveActiveCorrectorTarget();
            if (active?.visualSide === 'right') return;
            const side: 'attacker' | 'defender' = this.scene13SidesFlipped ? 'attacker' : 'defender';
            this.selectCorrectorTargetKey(side);
        });

        // --- 优劣均 兵力状态指示器（垂直对齐于武将竖排铭牌与势力牌正下方，仅激活项显示）---
        const leftIndGroup = document.createElement('div');
        leftIndGroup.style.cssText = `position: absolute; bottom: calc(52% - ${uiPx(66)}); right: calc(-${uiPx(25)} + ${uiPx(18)}); transform: translateX(50%); display: flex; gap: ${uiPx(6)}; z-index: ${T.zIndex.portrait + 6}; pointer-events: none;`;
        this.indicatorLeftYou = this.createIndicatorNode('优');
        this.indicatorLeftLie = this.createIndicatorNode('劣');
        leftIndGroup.appendChild(this.indicatorLeftYou);
        leftIndGroup.appendChild(this.indicatorLeftLie);
        leftFrame.appendChild(leftIndGroup);

        const rightIndGroup = document.createElement('div');
        rightIndGroup.style.cssText = `position: absolute; bottom: calc(52% - ${uiPx(66)}); left: calc(-${uiPx(25)} + ${uiPx(18)}); transform: translateX(-50%); display: flex; gap: ${uiPx(6)}; z-index: ${T.zIndex.portrait + 6}; pointer-events: none;`;
        this.indicatorRightYou = this.createIndicatorNode('优');
        this.indicatorRightLie = this.createIndicatorNode('劣');
        rightIndGroup.appendChild(this.indicatorRightYou);
        rightIndGroup.appendChild(this.indicatorRightLie);
        rightFrame.appendChild(rightIndGroup);

        // 中央局势（均势 + 六计一字双角标）：置于标题正下方，独立行排布，绝不遮挡技能
        this.centerSituationRow = document.createElement('div');
        this.centerSituationRow.style.cssText = `
            display: flex;
            align-items: center;
            justify-content: center;
            gap: ${uiPx(10)};
            margin-top: ${uiPx(-4)};
            margin-bottom: ${uiPx(6)};
            min-height: ${uiPx(26)};
            pointer-events: none;
            z-index: 25;
        `;
        this.indicatorJun = this.createIndicatorNode('均');
        this.indicatorJun.style.position = 'relative';
        this.indicatorJun.style.pointerEvents = 'none';

        this.leftCenterSixBadge = document.createElement('span');
        this.rightCenterSixBadge = document.createElement('span');

        this.centerSituationRow.appendChild(this.leftCenterSixBadge);
        this.centerSituationRow.appendChild(this.indicatorJun);
        this.centerSituationRow.appendChild(this.rightCenterSixBadge);

        this.wireGeneralNameTagClicks();
        this.refreshGeneralNameTagInteract();

        // --- 中栏黑底：黑曜石暗金渐隐底板，顶部柔和过渡，HUD 叠在上 ---
        this.centerBackdrop = document.createElement('div');
        this.centerBackdrop.className = 'combat-backdrop';
        this.centerBackdrop.style.cssText = `
            position: absolute;
            left: 0;
            right: 0;
            top: 0;
            bottom: 0;
            width: 100%;
            z-index: 0;
            pointer-events: none;
            background: ${this.buildCenterBackdropBackground()};
            background-repeat: no-repeat;
            background-size: 100% 100%;
            -webkit-backdrop-filter: blur(10px);
            backdrop-filter: blur(10px);
            -webkit-mask-image: linear-gradient(to bottom, rgba(0,0,0,0.45) 0%, rgba(0,0,0,1) 12%, rgba(0,0,0,1) 100%);
            mask-image: linear-gradient(to bottom, rgba(0,0,0,0.45) 0%, rgba(0,0,0,1) 12%, rgba(0,0,0,1) 100%);
            box-shadow: 0 -8px 28px rgba(0, 0, 0, 0.65);
        `;
        this.centerBackdrop.style.transition = 'opacity 0.3s ease';
        this.centerPanel = document.createElement('div');
        this.centerPanel.className = 'combat-center';
        this.centerPanel.style.transition = 'opacity 0.3s ease';
        this.centerPanel.style.cssText = `
            position: absolute;
            left: 0;
            right: 0;
            bottom: 0;
            width: 100vw;
            max-width: 100vw;
            height: 100%;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            z-index: ${T.zIndex.centerCard};
            padding: ${uiPx(14)} 0 ${uiPx(12)};
            box-sizing: border-box;
            pointer-events: auto;
            overflow: visible;
            background: transparent;
        `;
        this.centerPanel.appendChild(this.createCenterGoldAccent());

        // 纪年副标题（叠深色地图：浅字 + 稳态黑描边，不用闪烁动画以免发虚）
        this.battleYear = document.createElement('div');
        this.battleYear.style.cssText = `
            font-family: 'Noto Serif SC', 'Cinzel', serif;
            font-size: ${uiPx(T.typography.yearSize)};
            font-weight: 700;
            color: ${T.typography.yearColor};
            letter-spacing: ${uiPx(4)};
            margin-top: ${uiPx(6)};
            margin-bottom: ${uiPx(4)};
            text-align: center;
            width: 100%;
            text-shadow:
                0 1px 2px rgba(0,0,0,1),
                0 2px 10px rgba(0,0,0,0.92),
                0 0 14px rgba(255,200,90,0.28);
            border-bottom: 1px solid rgba(255, 215, 0, 0.22);
            padding-bottom: ${uiPx(5)};
        `;


        // 1. Battle Title — 区域冲突稿：居中金色大标题
        this.battleTitle = document.createElement('div');
        this.battleTitle.className = 'combat-title';
        this.battleTitle.style.cssText = `
            font-family: 'Noto Serif SC', serif;
            font-size: ${uiPx(T.typography.titleSize + 4)};
            font-weight: 900;
            background: none !important;
            border: none !important;
            box-shadow: none !important;
            letter-spacing: ${uiPx(9)};
            margin-bottom: ${uiPx(8)};
            white-space: nowrap;
            text-align: center;
            filter: drop-shadow(0 2px 4px rgba(0,0,0,0.95)) drop-shadow(0 0 14px rgba(255,200,80,0.42));
        `;

        // 中央对峙条（攻橙 / 守蓝，参考稿主进度条）
        this.topInfoRow = document.createElement('div');
        this.topInfoRow.style.display = 'none';

        this.skillsRow = document.createElement('div');
        this.skillsRow.className = 'combat-modifiers';
        this.skillsRow.style.cssText = `
            width: 100%;
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            margin-top: ${uiPx(4)};
            margin-bottom: ${uiPx(7)};
            padding: 0 ${uiPx(T.portraitHorizontalReserve)};
            box-sizing: border-box;
            pointer-events: none;
            z-index: ${T.zIndex.portrait + 2};
        `;
        this.leftSkillsBox = document.createElement('div');
        this.leftSkillsBox.style.cssText = `display: flex; gap: ${uiPx(5)}; flex-wrap: nowrap; align-items: stretch;`;
        this.rightSkillsBox = document.createElement('div');
        this.rightSkillsBox.style.cssText = `display: flex; gap: ${uiPx(5)}; flex-wrap: nowrap; align-items: stretch;`;

        this.leftTotalMultBadge = document.createElement('span');
        this.leftTotalMultBadge.className = 'combat-number-badge';
        this.leftTotalMultBadge.style.cssText = `
            display: none;
            pointer-events: auto;
            cursor: help;
        `;

        this.rightTotalMultBadge = document.createElement('span');
        this.rightTotalMultBadge.className = 'combat-number-badge';
        this.rightTotalMultBadge.style.cssText = `
            display: none;
            pointer-events: auto;
            cursor: help;
        `;

        const leftWrap = document.createElement('div');
        leftWrap.style.cssText = `display: flex; align-items: stretch; gap: ${uiPx(6)}; pointer-events: auto;`;
        leftWrap.appendChild(this.leftTotalMultBadge);
        leftWrap.appendChild(this.leftSkillsBox);

        const rightWrap = document.createElement('div');
        rightWrap.style.cssText = `display: flex; align-items: stretch; gap: ${uiPx(6)}; pointer-events: auto;`;
        rightWrap.appendChild(this.rightSkillsBox);
        rightWrap.appendChild(this.rightTotalMultBadge);

        this.skillsRow.appendChild(leftWrap);
        this.skillsRow.appendChild(rightWrap);

        const portraitPad = uiPx(T.portraitHorizontalReserve);
        this.healthBarContainer = document.createElement('div');
        this.healthBarContainer.className = 'combat-bar-track';
        this.healthBarContainer.style.cssText = `
            width: calc(100vw - ${uiPx(T.portraitHorizontalReserve * 2)});
            max-width: calc(100vw - ${uiPx(T.portraitHorizontalReserve * 2)});
            height: ${uiPx(T.clashBar.height + 6)};
            background: rgba(8, 6, 5, 0.72);
            backdrop-filter: blur(6px);
            border: 1px solid rgba(235, 195, 95, 0.55);
            box-shadow:
                inset 0 0 0 1px rgba(255, 235, 160, 0.16),
                inset 0 2px 10px rgba(0, 0, 0, 0.85),
                0 3px 14px rgba(0, 0, 0, 0.8),
                0 0 22px rgba(255, 150, 45, 0.18),
                0 0 18px rgba(70, 160, 200, 0.15);
            position: relative;
            margin-bottom: ${uiPx(8)};
            overflow: hidden;
            border-radius: 5px;
            clip-path: none;
            box-sizing: border-box;
        `;

        this.defenderBar = document.createElement('div');
        this.defenderBar.style.cssText = `
            position: absolute;
            top: 0; left: 0; right: 0; bottom: 0;
            background: 
                linear-gradient(180deg, rgba(255,255,255,0.18) 0%, transparent 42%, rgba(0,0,0,0.28) 100%),
                repeating-linear-gradient(-45deg, transparent, transparent 5px, rgba(0,0,0,0.12) 5px, rgba(0,0,0,0.12) 10px),
                linear-gradient(90deg, #132838 0%, #235068 35%, #347894 68%, #52b2cc 100%);
            z-index: 1;
        `;

        this.attackerBar = document.createElement('div');
        this.attackerBar.style.cssText = `
            position: absolute;
            top: 0; left: 0; bottom: 0;
            width: 50%;
            background: 
                linear-gradient(180deg, rgba(255,255,255,0.22) 0%, transparent 42%, rgba(0,0,0,0.25) 100%),
                repeating-linear-gradient(-45deg, transparent, transparent 5px, rgba(0,0,0,0.14) 5px, rgba(0,0,0,0.14) 10px),
                linear-gradient(90deg, #7c1424 0%, #b84214 32%, #de741c 65%, #f7b432 100%);
            z-index: 2;
            transition: width 0.45s cubic-bezier(0.16, 1, 0.3, 1);
            clip-path: polygon(0 0, 100% 0, calc(100% - ${uiPx(T.clashBar.clipPx)}) 100%, 0% 100%);
            box-shadow: inset 0 -3px 10px rgba(255, 200, 80, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.25);
        `;

        this.clashEffect = document.createElement('div');
        this.clashEffect.style.cssText = `
            position: absolute;
            top: -2px;
            bottom: -2px;
            width: ${uiPx(T.clashBar.clashWidth)};
            background: linear-gradient(180deg, rgba(255,255,255,1.0), rgba(255, 230, 140, 0.95), rgba(255, 180, 60, 0.85));
            box-shadow: 0 0 16px #FFD700, 0 0 28px rgba(255, 120, 40, 0.6), 0 0 48px rgba(255, 80, 20, 0.25);
            z-index: 10;
            transform: skewX(-18deg);
            left: 50%;
            margin-left: -${uiPx(T.clashBar.clashWidth / 2 + 2)};
            pointer-events: none;
            transition: left 0.45s cubic-bezier(0.16, 1, 0.3, 1);
            animation: clash-pulse 1.2s infinite ease-in-out;
            mix-blend-mode: screen; /* 滤色模式，使其在底层上爆亮 */
        `;

        // 横向能量耀斑 (Flare)
        const clashFlare = document.createElement('div');
        clashFlare.style.cssText = `
            position: absolute;
            top: 50%;
            left: 50%;
            width: ${uiPx(80)};
            height: ${uiPx(2)};
            background: rgba(255, 255, 255, 0.95);
            box-shadow: 0 0 12px #FFD700, 0 0 20px #FF6000;
            /* 抵消父级的倾斜，让耀斑保持水平横向切割 */
            transform: translate(-50%, -50%) skewX(18deg);
            border-radius: 50%;
            filter: blur(0.5px);
        `;
        
        // 高亮能量核心 (Core)
        const clashCore = document.createElement('div');
        clashCore.style.cssText = `
            position: absolute;
            top: 50%;
            left: 50%;
            width: ${uiPx(14)};
            height: ${uiPx(14)};
            background: #FFF;
            border-radius: 50%;
            box-shadow: 0 0 10px #FFF, 0 0 24px #FFD700;
            transform: translate(-50%, -50%);
            filter: blur(1px);
        `;

        this.leftBarTroopsBadge = document.createElement('span');
        this.leftBarTroopsBadge.className = 'combat-number-badge';
        this.leftBarTroopsBadge.style.cssText = `
            position: absolute;
            right: calc(50% + ${uiPx(24)});
            top: 50%;
            transform: translateY(-50%);
            z-index: 5;
            display: none;
            padding: 1.5px 8px;
            font-family: 'Noto Serif SC', serif;
            font-size: ${uiPx(14.5)};
            font-weight: 900;
            font-variant-numeric: tabular-nums;
            line-height: 1.15;
            border: 1px solid rgba(255, 215, 90, 0.92);
            color: #FFF3B0;
            background: linear-gradient(180deg, rgba(58, 22, 6, 0.92) 0%, rgba(28, 9, 2, 0.95) 100%);
            border-radius: 4px;
            box-shadow: 0 2px 6px rgba(0, 0, 0, 0.85), 0 0 8px rgba(255, 200, 40, 0.38), inset 0 1px 0 rgba(255,255,255,0.2);
            text-shadow: 0 1px 2px rgba(0,0,0,0.95);
            white-space: nowrap;
            pointer-events: auto;
            cursor: help;
        `;

        this.rightBarTroopsBadge = document.createElement('span');
        this.rightBarTroopsBadge.className = 'combat-number-badge';
        this.rightBarTroopsBadge.style.cssText = `
            position: absolute;
            left: calc(50% + ${uiPx(24)});
            top: 50%;
            transform: translateY(-50%);
            z-index: 5;
            display: none;
            padding: 1.5px 8px;
            font-family: 'Noto Serif SC', serif;
            font-size: ${uiPx(14.5)};
            font-weight: 900;
            font-variant-numeric: tabular-nums;
            line-height: 1.15;
            border: 1px solid rgba(110, 205, 235, 0.92);
            color: #B8F2FF;
            background: linear-gradient(180deg, rgba(10, 34, 52, 0.92) 0%, rgba(4, 16, 26, 0.95) 100%);
            border-radius: 4px;
            box-shadow: 0 2px 6px rgba(0, 0, 0, 0.85), 0 0 8px rgba(90, 190, 230, 0.38), inset 0 1px 0 rgba(255,255,255,0.2);
            text-shadow: 0 1px 2px rgba(0,0,0,0.95);
            white-space: nowrap;
            pointer-events: auto;
            cursor: help;
        `;

        this.clashEffect.appendChild(clashFlare);
        this.clashEffect.appendChild(clashCore);

        this.healthBarContainer.appendChild(this.defenderBar);
        this.healthBarContainer.appendChild(this.attackerBar);
        this.healthBarContainer.appendChild(this.clashEffect);
        this.healthBarContainer.appendChild(this.leftBarTroopsBadge);
        this.healthBarContainer.appendChild(this.rightBarTroopsBadge);


        // 军团信息：以「区域冲突」中线为界，左右各占一半；外缘避开立绘。
        this.sideStatsRow = document.createElement('div');
        this.sideStatsRow.className = 'combat-side-stats';
        this.sideStatsRow.style.cssText = `
            width: 100%;
            display: grid;
            grid-template-columns: 1fr auto 1fr;
            grid-template-rows: auto auto auto;
            column-gap: ${uiPx(14)};
            align-items: center;
            margin-top: ${uiPx(4)};
            padding: 0 ${portraitPad};
            box-sizing: border-box;
            pointer-events: none;
            position: relative;
            z-index: ${T.zIndex.portrait + 2};
            overflow: visible;
        `;

        const leftHud = this.createSideHud('attacker');
        leftHud.appendChild(this.createFactionRow('attacker'));
        this.leftSideLabel = this.buildSideLabel('attacker');
        leftHud.appendChild(this.leftSideLabel);
        this.leftReinfRow = this.buildReinforcementRow('attacker');
        leftHud.appendChild(this.leftReinfRow);
        this.sideStatsRow.appendChild(leftHud);
        this.sideStatsRow.appendChild(this.createSideVsIcon());

        const rightHud = this.createSideHud('defender');
        rightHud.appendChild(this.createFactionRow('defender'));
        this.rightSideLabel = this.buildSideLabel('defender');
        rightHud.appendChild(this.rightSideLabel);
        this.rightReinfRow = this.buildReinforcementRow('defender');
        rightHud.appendChild(this.rightReinfRow);
        this.sideStatsRow.appendChild(rightHud);

        // [军事科技] 科技行（2026-08-18 主人定：语音播报改 UI 显示，双方各显自己已解锁科技）
        this.techRow = this.buildTechRow();


        this.bottomInfoRow = document.createElement('div');
        this.bottomInfoRow.style.display = 'none';

        this.centerPanel.appendChild(this.battleYear);
        this.centerPanel.appendChild(this.battleTitle);
        this.centerPanel.appendChild(this.centerSituationRow);
        this.centerPanel.appendChild(this.skillsRow);
        this.centerPanel.appendChild(this.healthBarContainer);
        this.centerPanel.appendChild(this.sideStatsRow);
        this.centerBackdrop.style.display = 'none';
        this.centerPanel.style.display = 'none';
        leftFrame.style.display = 'none';
        rightFrame.style.display = 'none';
        this.container.appendChild(this.centerBackdrop);
        this.container.appendChild(this.centerPanel);
        this.container.appendChild(leftFrame);
        this.container.appendChild(rightFrame);

        // --- 隐藏/展开战斗面板 下拉箭头按钮（点击收起面板，避开遮挡战场）---
        this.toggleCollapseBtn = document.createElement('button');
        this.toggleCollapseBtn.className = 'combat-ui-collapse-btn';
        this.toggleCollapseBtn.style.display = 'none';
        this.toggleCollapseBtn.title = '隐藏战斗面板 (点击收起)';
        this.toggleCollapseBtn.innerHTML = `<span>▼</span>`;
        this.toggleCollapseBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.toggleCollapse();
        });
        this.container.appendChild(this.toggleCollapseBtn);

        // [2026-08-19 主人指令] 退出战斗按钮：放到右上角边缘安全区域（避开军情），防止误点，全战斗模式通用
        this.exitBattleBtn = document.createElement('button');
        this.exitBattleBtn.className = 'combat-ui-exit-btn';
        this.exitBattleBtn.textContent = '⚔️ 退出战斗';
        this.exitBattleBtn.title = '点击后按当前战况自动结算战果并退出';
        this.exitBattleBtn.style.cssText = [
            'position:fixed',
            'top:14px',
            'right:110px',
            'z-index:450',
            'padding:5px 14px',
            'background:linear-gradient(180deg, rgba(28,22,16,0.92) 0%, rgba(12,10,8,0.96) 100%)',
            'border:1px solid rgba(212,175,55,0.6)',
            'border-radius:5px',
            'color:#f5e6c8',
            "font-family:'Noto Serif SC','Cinzel',serif",
            'font-size:13px',
            'font-weight:bold',
            'cursor:pointer',
            'pointer-events:auto',
            'user-select:none',
            'display:none',
            'box-shadow:0 2px 10px rgba(0,0,0,0.6), inset 0 1px 2px rgba(255,215,0,0.25)',
            'transition:all 0.2s ease',
        ].join(';');
        this.exitBattleBtn.addEventListener('mouseenter', () => {
            this.exitBattleBtn.style.borderColor = '#ffd700';
            this.exitBattleBtn.style.color = '#ffffff';
            this.exitBattleBtn.style.boxShadow = '0 0 12px rgba(255,215,0,0.4), inset 0 1px 2px rgba(255,215,0,0.4)';
        });
        this.exitBattleBtn.addEventListener('mouseleave', () => {
            this.exitBattleBtn.style.borderColor = 'rgba(212,175,55,0.6)';
            this.exitBattleBtn.style.color = '#f5e6c8';
            this.exitBattleBtn.style.boxShadow = '0 2px 10px rgba(0,0,0,0.6), inset 0 1px 2px rgba(255,215,0,0.25)';
        });
        this.exitBattleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.exitCurrentBattle();
        });
        document.body.appendChild(this.exitBattleBtn);

        this.applyPortraitFacing('attacker');
        this.applyPortraitFacing('defender');
        this.setPortraitMinimized(this.isPortraitMinimized);
    }

    /**
     * [军事科技] 科技行：左攻右守各显示已解锁科技名（「科技」弱色标签 + 名列表）。
     * 默认隐藏，updateStats 里按 scene13War.getSideTechs() 开关显示（只在 13 出兵口互攻时）。
     */
    /**
     * [军事科技] 面板底部的科技徽记行（13 战斗专用）。
     *
     * 🔴 为什么不是直接列科技名：1450 年拉丁有 16 条科技，平铺就是一堵文字墙，
     *    直播观众扫一眼什么也读不到。改成**四组点阵徽记 + 独有科技高亮**：
     *      · 点阵（冶/甲/射/术）→ 双方并排，哪条线点满了一眼可比
     *      · 独有科技 → 只列「对面没有的」，那才是本场科技差距的故事
     *    点与独有名都用该方势力色（攻金 / 守青），跟血条、名牌同一套视觉语言。
     */
    /**
     * [军事科技] 年份行 = 「左攻科技效果 ｜ 年份 ｜ 右守科技效果」三栏。
     *
     * 🔴 放这里而不是面板底部：底部是**援军行**的地盘（主人 2026-08-18 指出挤在一起不合适）。
     *    科技本来就是年份的函数，与年份同行，因果一眼就明白。
     * 🔴 显示的是**效果不是科技名**（主人定「科技效果要体现」）：
     *    列「锁子甲·板甲·板甲马铠」观众读不出强弱，列「步甲+3/4」才知道强了多少。
     *    科技名只留「本方独有、对面没有」那几条 —— 那才是本场科技差距的故事。
     */
    /**
     * [军事科技] 挂载于顶部中央 HUD 容器（#top-center-hud）左右两翼的科技胶囊。
     * （2026-08-18 主人定：部署在中央跟随/改名胶囊两边）。
     *
     * 结构：
     *   左翼 (order: -1): 攻方科技胶囊 [ ⚔️ 攻方科技  近攻+3 远攻+4 ... | 科技名列表 ]
     *   中央 (order:  0): 跟随/改名胶囊 [ 太平 石达开 率 石敢当  ✎改名  ✕取消 ]
     *   右翼 (order:  1): 守方科技胶囊 [ 科技名列表 | 步甲+2/3 远攻+2 ...  守方科技 🛡️ ]
     */

    /**
     * [13 布局] 战术模式（ZOOM 13）专属面板布局。主人 2026-08-26 定：
     *   · 人物立绘分置屏幕**左下角 / 右下角**
     *   · 血槽与「战争地点 + 战争类型」标题放到底部科技栏上方
     *   · 纪年、事件描述、双方兵力 HUD 都是大地图的信息 → 13 期间隐藏
     *   · 科技从顶部 HUD（#top-center-hud）移到屏幕**下方**
     *
     * 🔴 CombatUI 是 ZOOM 8/9/10 共用的成品（AGENTS.md 红线：8/9/10 严禁改动）。
     *    所以这里不改任何元素的原始样式定义，只在进入 13 时**快照内联样式再覆盖**，
     *    退出时逐字还原 —— 非 13 逐像素不变。
     */
    public applyScene13Layout(on: boolean): void {
        if (!on) this.scene13LockedFlip = null;   // 战术战结束：左右锁只管这一场
        if (on === this.scene13LayoutOn) return;
        this.scene13LayoutOn = on;
        this.container.classList.toggle('is-scene13', on);
        if (on && this.strategicLineupKey) this.mountLineupPortraits(undefined);

        if (!on) {
            this.renderCultureBanners(null);
            this.mountLineupPortraits(undefined);
            this.scene13SpeedButton?.remove();
            this.scene13SpeedButton = null;
            this.scene13TechSizeObserver?.disconnect();
            this.scene13TechSizeObserver = null;
            // 分隔徽记挂在 body、不在样式快照里，退出时手动收起
            if (this.techDivider) {
                this.techDivider.style.opacity = '0';
                this.techDivider.style.display = 'none';
            }
            if (this.leftScene13SkillBar) this.leftScene13SkillBar.style.display = 'none';
            if (this.rightScene13SkillBar) this.rightScene13SkillBar.style.display = 'none';
            for (const [el, css] of this.scene13SavedCss) el.style.cssText = css;
            this.scene13SavedCss.clear();
            // 🔴 [2026-08-26 修·退出 13 后战略地图面板坏掉] 原来是
            //      `for (const [el, at] of this.scene13Reparented) at.parent.insertBefore(el, at.next);`
            //    centerBackdrop 与 centerPanel 是**相邻兄弟**，detach 时记下
            //    centerBackdrop.next = centerPanel；还原时先处理 centerBackdrop，
            //    而 centerPanel 此刻还挂在 body 上 —— insertBefore 抛 NotFoundError，
            //    **整个还原循环当场中断**，其余元素（立绘框/科技盒）永远留在 body、
            //    样式也没还原完，于是 8/9/10 的战斗面板就废了。
            //    三重保险：① 逆序还原（后 detach 的先归位，锚点兄弟已就位）
            //             ② 校验 next 仍是 parent 的子节点，否则退化为 appendChild
            //             ③ try/catch 兜底，任何一个失败都不许拖垮后面的
            for (const [el, at] of [...this.scene13Reparented.entries()].reverse()) {
                try {
                    if (at.next && at.next.parentNode === at.parent) at.parent.insertBefore(el, at.next);
                    else at.parent.appendChild(el);
                    delete el.dataset.combatUiDetached;
                } catch {
                    try {
                        at.parent.appendChild(el);
                        delete el.dataset.combatUiDetached;
                    } catch { /* 原父节点已销毁，只能放弃该元素 */ }
                }
            }
            this.scene13Reparented.clear();
            if (this.exitBattleBtn && this.isVisible) this.exitBattleBtn.style.display = 'block';
            return;
        }

        // 🔴 [2026-09-10 主人定] 战术模式右上角不显示退出战斗按钮（已移入战术模式玩家面板）
        if (this.exitBattleBtn) this.exitBattleBtn.style.display = 'none';

        const topHud = document.getElementById('top-center-hud');
        const save = (el?: HTMLElement | null) => {
            if (el && !this.scene13SavedCss.has(el)) this.scene13SavedCss.set(el, el.style.cssText);
        };
        for (const el of [this.leftPortraitFrame, this.rightPortraitFrame, this.centerPanel,
            this.centerBackdrop, this.battleYear, this.sideStatsRow,
            this.leftTechBox, this.rightTechBox, this.indicatorJun, this.centerSituationRow, this.toggleCollapseBtn,
            this.skillsRow, this.healthBarContainer, this.battleTitle, this.leftTotalMultBadge,
            this.rightTotalMultBadge, this.leftBarTroopsBadge, this.rightBarTroopsBadge,
            this.leftLegionTag, this.rightLegionTag, topHud]) save(el);

        // 🔴 [2026-09-10 主人定] 战役标题与据点攻防/险要徽章移入顶部玩家面板（player-scene13-bar），避免在血槽中央遮挡兵力
        const playerBar = document.getElementById('player-scene13-bar');
        const speedButton = document.createElement('button');
        speedButton.type = 'button';
        speedButton.className = 's13-bar-speed';
        speedButton.textContent = '10 倍';
        speedButton.title = '切换战术战斗速度（1 倍／10 倍）';
        speedButton.setAttribute('aria-pressed', 'false');
        const normalSpeedBackground = playerBar ? 'rgba(18,14,10,0.82)' : 'rgba(28,22,16,0.94)';
        speedButton.style.cssText = `order:5; height:22px; padding:0 8px; cursor:pointer; font:800 11.5px 'Noto Serif SC',serif;
            display:inline-flex; align-items:center; font-variant-numeric:tabular-nums;
            color:#e6d5b8; background:${normalSpeedBackground}; border:1px solid rgba(212,175,55,0.38); border-radius:4px; transition:all 0.16s ease;`;
        if (!playerBar) {
            speedButton.style.position = 'fixed';
            speedButton.style.top = '6px';
            speedButton.style.left = '50%';
            speedButton.style.transform = 'translateX(-50%)';
            speedButton.style.zIndex = '10055';
        }
        speedButton.addEventListener('click', (e) => {
            e.stopPropagation();
            const game = (window as Window & { game?: GameApp }).game;
            const war = game?.navalWar?.isActive() ? game.navalWar : game?.scene13War;
            if (!war?.isActive()) return;
            const fast = war.battleSpeed !== 10;
            war.battleSpeed = fast ? 10 : 1;
            speedButton.setAttribute('aria-pressed', String(fast));
            speedButton.style.background = fast
                ? 'linear-gradient(180deg, rgba(138,98,28,0.92), rgba(72,48,12,0.96))'
                : normalSpeedBackground;
            speedButton.style.borderColor = fast ? 'rgba(245,204,102,0.85)' : 'rgba(212,175,55,0.38)';
            speedButton.style.color = fast ? '#fff6dc' : '#e6d5b8';
        });
        (playerBar ?? document.body).prepend(speedButton);
        this.scene13SpeedButton = speedButton;
        if (this.battleTitle && this.battleTitle.parentElement) {
            this.scene13Reparented.set(this.battleTitle, { parent: this.battleTitle.parentElement, next: this.battleTitle.nextSibling });
            this.battleTitle.dataset.combatUiDetached = 'true';
            if (playerBar) {
                playerBar.insertBefore(this.battleTitle, playerBar.firstChild);
                (window as any).game?.playerScene13Control?.refresh?.();
            } else {
                document.body.appendChild(this.battleTitle);
            }
        }

        // 移出 #combat-ui-panel 挂到 body，避免受任何容器 transform 影响
        const detach = (el?: HTMLElement | null) => {
            if (!el || !el.parentElement || el.parentElement === document.body) return;
            this.scene13Reparented.set(el, { parent: el.parentElement, next: el.nextSibling });
            el.dataset.combatUiDetached = 'true';
            document.body.appendChild(el);
        };
        for (const el of [this.centerBackdrop, this.centerPanel,
            this.leftTechBox, this.rightTechBox]) detach(el);



        // ① 立绘：保持在屏幕左下/右下角原生位置
        for (const frame of [this.leftPortraitFrame, this.rightPortraitFrame]) {
            if (!frame) continue;
            frame.style.opacity = '1';
            frame.style.visibility = 'visible';
            frame.style.display = 'block';
        }

        // ② 血槽在最下（固定贴底 0px，青铜镶金战局横槽）
        if (this.centerPanel) {
            this.centerPanel.style.position = 'fixed';
            this.centerPanel.style.top = 'auto';
            this.centerPanel.style.bottom = '0px';
            this.centerPanel.style.left = '0';
            this.centerPanel.style.right = '0';
            this.centerPanel.style.width = '100vw';
            this.centerPanel.style.maxWidth = '100vw';
            this.centerPanel.style.height = '42px';
            this.centerPanel.style.transform = 'none';
            this.centerPanel.style.padding = '0';
            this.centerPanel.style.margin = '0';
            this.centerPanel.style.alignItems = 'center';
            this.centerPanel.style.justifyContent = 'center';
            this.centerPanel.style.zIndex = String(T.zIndex.panel);
            this.centerPanel.style.opacity = '1';
            this.centerPanel.style.visibility = 'visible';
            this.centerPanel.style.display = 'flex';
        }
        if (this.healthBarContainer) {
            this.healthBarContainer.style.contain = 'layout';
            this.healthBarContainer.style.width = '100vw';
            this.healthBarContainer.style.maxWidth = '100vw';
            this.healthBarContainer.style.height = '42px';
            this.healthBarContainer.style.margin = '0';
            this.healthBarContainer.style.borderRadius = '0';
            this.healthBarContainer.style.border = 'none';
            this.healthBarContainer.style.borderTop = '1.5px solid rgba(226, 188, 96, 0.82)';
            this.healthBarContainer.style.boxShadow = '0 -6px 20px rgba(0, 0, 0, 0.78), inset 0 2px 8px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 240, 185, 0.28)';
            this.healthBarContainer.style.clipPath = 'none';
            this.healthBarContainer.style.position = 'relative';
        }
        for (const badge of [this.leftBarTroopsBadge, this.rightBarTroopsBadge]) {
            if (!badge) continue;
            badge.style.fontSize = '15px';
            badge.style.fontFamily = "'JetBrains Mono', 'Noto Serif SC', serif";
            badge.style.fontWeight = '900';
            badge.style.letterSpacing = '0.5px';
            badge.style.padding = '3px 11px';
            badge.style.borderRadius = '4px';
        }
        this.applyBattleBarOrientation();

        // 🔴 [2026-09-10 主人定] 战役标题移入顶部玩家面板（player-scene13-bar），避免在血槽中央遮挡兵力
        if (this.battleTitle) {
            this.battleTitle.style.order = '1';
            this.battleTitle.style.position = 'relative';
            this.battleTitle.style.top = 'auto';
            this.battleTitle.style.left = 'auto';
            this.battleTitle.style.transform = 'none';
            this.battleTitle.style.margin = '0';
            this.battleTitle.style.padding = '0 4px 0 0';
            this.battleTitle.style.border = 'none';
            this.battleTitle.style.fontSize = '15.5px';
            this.battleTitle.style.fontWeight = '900';
            this.battleTitle.style.letterSpacing = '1.8px';
            this.battleTitle.style.display = 'inline-flex';
            this.battleTitle.style.alignItems = 'center';
            this.battleTitle.style.whiteSpace = 'nowrap';
            this.battleTitle.style.zIndex = '1';
            this.battleTitle.style.pointerEvents = 'none';
            this.battleTitle.style.filter = 'drop-shadow(0 1px 3px rgba(0,0,0,0.98))';
        }
        // 隐藏多余的独立 64px 黑色大底板，释放全部纵向视野
        if (this.centerBackdrop) {
            this.centerBackdrop.style.display = 'none';
        }
        // 🔴 删除血槽面板中的标签（skillsRow）与大地图多余信息
        if (this.skillsRow) this.skillsRow.style.display = 'none';
        if (this.indicatorJun) this.indicatorJun.style.display = 'none';
        if (this.centerSituationRow) this.centerSituationRow.style.display = 'none';
        if (this.toggleCollapseBtn) this.toggleCollapseBtn.style.display = 'none';
        for (const el of [this.battleYear, this.sideStatsRow]) {
            if (el) el.style.display = 'none';
        }
        // 🔴 战术模式中不用显示跟随面板（彻底隐藏避免遮挡）
        if (topHud) {
            topHud.style.display = 'none';
        }
        // ③ 科技与军团/精锐行
        if (this.leftTechBox) {
            this.leftTechBox.style.position = 'fixed';
            this.leftTechBox.style.bottom = '44px';
            this.leftTechBox.style.top = 'auto';
            this.leftTechBox.style.right = 'calc(50vw + 238px)';
            this.leftTechBox.style.left = 'auto';
            this.leftTechBox.style.maxWidth = 'none';
            this.leftTechBox.style.flexWrap = 'nowrap';
            this.leftTechBox.style.zIndex = String(T.zIndex.panel + 1);
            this.leftTechBox.style.color = '#e8dcc0';
            this.leftTechBox.style.alignItems = 'flex-end';
            this.leftTechBox.style.transformOrigin = 'right bottom';
        }
        if (this.rightTechBox) {
            this.rightTechBox.style.position = 'fixed';
            this.rightTechBox.style.bottom = '44px';
            this.rightTechBox.style.top = 'auto';
            this.rightTechBox.style.left = 'calc(50vw + 238px)';
            this.rightTechBox.style.right = 'auto';
            this.rightTechBox.style.maxWidth = 'none';
            this.rightTechBox.style.flexWrap = 'nowrap';
            this.rightTechBox.style.zIndex = String(T.zIndex.panel + 1);
            this.rightTechBox.style.color = '#e8dcc0';
            this.rightTechBox.style.alignItems = 'flex-end';
            this.rightTechBox.style.transformOrigin = 'left bottom';
        }
        this.scene13TechSizeObserver?.disconnect();
        if (typeof ResizeObserver !== 'undefined') {
            this.scene13TechSizeObserver = new ResizeObserver(() => {
                this.fitScene13TechBoxes();
            });
            this.scene13TechSizeObserver.observe(document.documentElement);
            if (this.leftTechBox) this.scene13TechSizeObserver.observe(this.leftTechBox);
            if (this.rightTechBox) this.scene13TechSizeObserver.observe(this.rightTechBox);
        }
        // 攻守分界徽记 + 战斗类型标签（野战/攻城/守城）：钉在两侧六技能面板的中缝上（血槽正上方中央）
        if (this.techDivider) {
            this.techDivider.style.width = '44px';
            this.techDivider.style.height = 'auto';
            this.techDivider.style.left = '50%';
            this.techDivider.style.right = 'auto';
            this.techDivider.style.top = 'auto';
            this.techDivider.style.bottom = '45px';
            this.techDivider.style.transform = 'translateX(-50%)';
            this.techDivider.style.zIndex = String(T.zIndex.panel + 4);
            this.techDivider.style.display = 'flex';
            this.techDivider.style.opacity = '1';
            this.syncBattleKindUI(this.currentBattleKindLabel);
        }
    }

    /**
     * [2026-08-26] 战术模式开战时同步填充战斗数据（立绘、武将名牌、标题、双方势力），
     * 确保无论从任何路径进入 13 战斗，左下/右下立绘与上方血槽均能完整展示。
     */
    public syncScene13WarStart(init: Scene13WarInit, attackerOnLeft?: boolean): void {
        this.isVisible = true;
        this.container.classList.add('is-battle-visible');
        this.isCollapsed = false;
        if (this.isPortraitMinimized) {
            this.setPortraitMinimized(false);
        }
        // 🔴 [2026-10-27 主人令「攻方立绘固定在左，攻方从右边杀来很别扭」] 立绘左右按两军在战场画面上的站位：
        //    攻方在画面左边 ⇒ 攻方立绘在左；攻方从右边杀来 ⇒ 攻方立绘在右。没传（正上下对阵）才沿用旧规则。
        this.scene13SidesFlipped = attackerOnLeft !== undefined ? !attackerOnLeft : init.followedOnDefenderSide === true;
        this.scene13LockedFlip = this.scene13SidesFlipped;
        this.applyBattleBarOrientation();
        this.attackerFactionId = init.attackerFactionId ?? null;
        this.defenderFactionId = init.defenderFactionId ?? null;
        // 🔴 [2026-10-26] 显示势力：经典战同势力占位 panshu → 回到武将自己的势力（界面不许出现「武将 + 叛军」）
        this.attackerDisplayFactionId = this.displayFactionId(init.attackerFactionId, init.attackerGeneralId);
        this.defenderDisplayFactionId = this.displayFactionId(init.defenderFactionId, init.defenderGeneralId);

        // 立绘与武将数据填充
        const isDuplicateGen = !!(init.attackerGeneralId && init.defenderGeneralId && init.attackerGeneralId === init.defenderGeneralId);
        const resolvedDefGeneralId = isDuplicateGen ? undefined : (init.defenderGeneralId || undefined);

        // 先刷新武将名牌（含清除无将侧残留 dataset.generalId），避免下方 getNamelessPortraitExcludePath 读到上一场/跟拍旧武将
        const attackerNameTag = this.sideElement('attacker', this.leftGeneralNameTag, this.rightGeneralNameTag);
        const defenderNameTag = this.sideElement('defender', this.leftGeneralNameTag, this.rightGeneralNameTag);
        if (init.attackerGeneralId) {
            const attGen = getGeneralRecordByGeneralId(init.attackerGeneralId);
            if (attGen) {
                attackerNameTag.textContent = attGen.generalName;
                attackerNameTag.dataset.generalId = init.attackerGeneralId;
                attackerNameTag.dataset.side = 'attacker';
                attackerNameTag.style.display = 'block';
            } else {
                delete attackerNameTag.dataset.generalId;
                attackerNameTag.style.display = 'none';
            }
        } else {
            delete attackerNameTag.dataset.generalId;
            attackerNameTag.style.display = 'none';
        }
        if (resolvedDefGeneralId) {
            const defGen = getGeneralRecordByGeneralId(resolvedDefGeneralId);
            if (defGen) {
                defenderNameTag.textContent = defGen.generalName;
                defenderNameTag.dataset.generalId = resolvedDefGeneralId;
                defenderNameTag.dataset.side = 'defender';
                defenderNameTag.style.display = 'block';
            } else {
                delete defenderNameTag.dataset.generalId;
                defenderNameTag.style.display = 'none';
            }
        } else {
            delete defenderNameTag.dataset.generalId;
            defenderNameTag.style.display = 'none';
        }

        const attackerPortrait = this.sideElement('attacker', this.leftPortrait, this.rightPortrait);
        const defenderPortrait = this.sideElement('defender', this.leftPortrait, this.rightPortrait);
        // 🔴 [2026-09-09 主人报障「防守方立绘不显示」] 这里原来带条件
        //    `if (!portrait.src || src.endsWith(FALLBACK))` —— 本意是「已经有图就别重设」，
        //    但对战斗立绘是错的：**每场对手都不同，必须重设**。而且跟拍时
        //    `showFollowedGeneral()` 只设左边、从不碰右边，右边 src 一直是空；
        //    真打起来若这条件因任何原因没进去，守方就永远空着（实测 0×0、src 空）。
        //    改成每场无条件重设；手动选的立绘不会丢——setPortrait 第①步就先读 portraitConfig。
        this.setPortrait(
            attackerPortrait,
            undefined,
            init.attackerGeneralId || undefined,
            init.attackerFactionId || undefined,
            undefined,
            'attacker',
        );
        const attackerSrc = attackerPortrait.src || undefined;
        const defCityObj = !resolvedDefGeneralId && init.defenderCityId
            ? (window as any).game?.cityManager?.getCity?.(init.defenderCityId)
            : null;
        const defenderCityPortrait = defCityObj
            ? getCityCulturePortraitPath(defCityObj, {
                factionId: init.defenderFactionId ?? defCityObj.factionId,
                exclude: this.getNamelessPortraitExcludePath('defender', attackerSrc),
            })
            : undefined;
        // 有实名守将时不传 getNamelessPortraitExcludePath（避免跟随/目标将正好是守将时把自己专图排除）；
        // 无将守军进入 setPortrait 后会自动调用 getNamelessPortraitExcludePath 排重。
        this.setPortrait(
            defenderPortrait,
            undefined,
            resolvedDefGeneralId,
            init.defenderFactionId || undefined,
            defenderCityPortrait,
            'defender',
            attackerSrc,
        );

        // 战斗类型标签（野战 / 攻城 / 守城 / 海战）
        const resolvedKind: '野战' | '攻城' | '守城' | '海战' = init.battleKindLabel
            ?? ((init.battleType === 'siege' || init.defenderCityId)
                ? (init.followedOnDefenderSide ? '守城' : '攻城')
                : '野战');
        this.syncBattleKindUI(resolvedKind);

        // 标题设置：剧本战斗用 fieldBattleData.title（「格拉尼库斯河战役」「伊苏斯战役」），
        // 攻城战用守城据点名 + 「之战」，其余野战兜底「遭遇战」。
        let titleText: string;
        if (init.title) {
            titleText = init.title;
        } else if (init.defenderCityId) {
            const c = (window as any).game?.cityManager?.getCity?.(init.defenderCityId);
            titleText = `${c?.name || init.defenderCityId}之战`;
        } else {
            titleText = '遭遇战';
        }
        // 🔴 [2026-09-16 主人铁律] 乱斗一律不加时间！init.getYear() 是当前游戏时间，
        //    不是历史事件年份，绝不能传给 formatBattleTitleWithYear（历史模式兜底见 formatBattleTitleWithYear 内部）。
        this.renderBattleTitleBar(titleText, init.battleYear ?? null);

        // 势力名与军团名显示
        // 🔴 [2026-10-26 主人令「有武将的，为什么是叛军？不对呀」] 势力名一律取**显示势力**：
        //    经典战同势力时引擎用 panshu 占位，界面回到武将自己的势力，绝不显示「叛军 + 武将」。
        const attFactionName = (window as any).game?.cityManager?.getFactionName?.(this.attackerDisplayFactionId ?? init.attackerFactionId) ?? '攻方';
        // 🔴 [2026-11-13 主人令「一切按历史」] 守方势力名一律显示本名，不再用时代泛称
        const defFactionName = (window as any).game?.cityManager?.getFactionName?.(this.defenderDisplayFactionId ?? init.defenderFactionId) ?? '守方';
        this.attackerDisplayName = attFactionName;
        this.defenderDisplayName = defFactionName;

        const attRegion = init.attackerFactionId
            ? resolveUnitCultureRegion({ factionId: init.attackerFactionId, unitType: 'legion', getPosition: () => ({ lat: 0, lng: 0 }) } as any)
            : 'CENTRAL';
        const defRegion = init.defenderFactionId
            ? resolveUnitCultureRegion({ factionId: init.defenderFactionId, unitType: 'legion', getPosition: () => ({ lat: 0, lng: 0 }) } as any)
            : 'CENTRAL';
        // 🔴 [2026-10-21 主人令「所有军团必须只挂靠武将」] 攻守军团名一律按武将取（剧本期剧本军团 → 武将军团 → 势力军团）
        const attLegionName = resolveGeneralLegionName(init.attackerFactionId, init.attackerGeneralId)
            || getCultureLegionName(attRegion);
        //    守城无在场武将（只剩普通守军）→ 当时年份 × 据点建筑风格
        const defLegionName = ((init.battleType === 'siege' || init.defenderCityId)
            ? resolveCityLegionName(init.defenderFactionId, resolvedDefGeneralId ?? init.defenderGeneralId, { cityId: init.defenderCityId, year: init.getYear?.(), battleYear: init.battleYear })
            : resolveGeneralLegionName(init.defenderFactionId, resolvedDefGeneralId ?? init.defenderGeneralId))
            || getCultureLegionName(defRegion);
        // 🔴 [2026-09-19 主人定] 战术模式中，武将名字下写势力
        const attackerLegionTag = this.sideElement('attacker', this.leftLegionTag, this.rightLegionTag);
        const defenderLegionTag = this.sideElement('defender', this.leftLegionTag, this.rightLegionTag);
        const finalAttFaction = (attFactionName && attFactionName !== '攻方')
            ? attFactionName
            : (this.resolveUnitFactionDisplayName({ factionId: init.attackerFactionId } as any, 'attacker', init.attackerGeneralId) || attFactionName);
        attackerLegionTag.textContent = finalAttFaction;
        attackerLegionTag.style.display = finalAttFaction ? 'block' : 'none';
        attackerLegionTag.title = `所属势力：${finalAttFaction}`;

        const finalDefFaction = (defFactionName && defFactionName !== '守方')
            ? defFactionName
            : (this.resolveUnitFactionDisplayName({ factionId: init.defenderFactionId } as any, 'defender', init.defenderGeneralId) || defFactionName);
        // 🔴 [2026-12-27 主人「怎么不显示人名呀，请修复」] 有立绘就有名字：没有在场武将的一方叫「势力＋武将」
        for (const [tag, side, faction] of [
            [attackerNameTag, 'attacker', finalAttFaction === '攻方' ? '' : finalAttFaction],
            [defenderNameTag, 'defender', finalDefFaction === '守方' ? '' : finalDefFaction],
        ] as const) {
            if (tag.style.display === 'none') {
                tag.textContent = faction ? namelessGeneralName(faction) : '武将';
                tag.dataset.side = side;
                tag.style.display = 'block';
            }
        }
        defenderLegionTag.textContent = finalDefFaction;
        defenderLegionTag.style.display = finalDefFaction ? 'block' : 'none';
        defenderLegionTag.title = `所属势力：${finalDefFaction}`;

        this.currentAttackerLegionName = attLegionName || '';
        this.currentAttackerEliteName = (init.attackerGeneralId ? getGeneralEliteLegionName(init.attackerGeneralId) : null) || (init.attackerEliteName && init.attackerEliteName.trim())
            || (init.attackerFactionId ? (getFactionEliteConfig(init.attackerFactionId)?.name ?? '') : '') || '';
        this.currentDefenderLegionName = defLegionName || '';
        // 🔴 [2026-12-28 主人令「如果据点没有武将，现在显示的精锐是势力+驻军，应该改为据点+驻军的命名方式」]
        //     守城无在场武将 → 精锐栏显示「据点名＋驻军」（defCityObj 已在上面解析，直接复用）。
        this.defenderGarrisonLabel = (!resolvedDefGeneralId && init.defenderCityId)
            ? (defCityObj?.name ? `${defCityObj.name}驻军` : '驻军') : '';
        this.currentDefenderEliteName = this.defenderGarrisonLabel ? '' : ((resolvedDefGeneralId ? getGeneralEliteLegionName(resolvedDefGeneralId) : null) || (init.defenderEliteName && init.defenderEliteName.trim())
            || (init.defenderCityId ? getCityEliteLegionName(init.defenderCityId, resolvedDefGeneralId) : '')
            || (init.defenderFactionId ? (getFactionEliteConfig(init.defenderFactionId)?.name ?? '') : '') || '');



        if (this.leftPortraitFrame) {
            this.leftPortraitFrame.style.display = 'block';
            this.leftPortraitFrame.style.opacity = '1';
            this.leftPortraitFrame.style.visibility = 'visible';
            this.container.classList.add('has-left-portrait');
        }
        if (this.rightPortraitFrame) {
            this.rightPortraitFrame.style.display = 'block';
            this.rightPortraitFrame.style.opacity = '1';
            this.rightPortraitFrame.style.visibility = 'visible';
            this.container.classList.add('has-right-portrait');
        }
        // 启用 13 专属布局并刷新
        this.applyScene13Layout(true);
        if (init.tournamentNames) {
            // 晋级赛每队代表一个势力：名牌下一行先写势力名，highlightLineupGeneral 再改成「本将政权」
            [attackerLegionTag.textContent, defenderLegionTag.textContent] = init.tournamentNames;
            attackerLegionTag.title = defenderLegionTag.title = '';
        }
        this.mountLineupPortraits(init.tournamentLineups ?? this.relayPortraitLineups(init.relayLineups), init.tournamentNames, init.tournamentCultures);
        this.updateStats();
    }

    private buildTechRow(): HTMLDivElement {
        const mkBox = (isAtt: boolean) => {
            const box = document.createElement('div');
            box.id = isAtt ? 'combat-tech-left' : 'combat-tech-right';
            box.style.cssText = `
                display: none;
                flex-direction: row;
                gap: 6px;
                padding: 2px 8px;
                font-size: 12px;
                color: #1a1612;
                background: transparent;
                border: none;
                border-radius: 12px;
                box-shadow: none;
                font-family: 'Noto Serif SC', 'SimSun', 'Songti SC', serif;
                letter-spacing: 0.5px;
                pointer-events: auto;
                white-space: nowrap;
                min-width: 0;
                flex: 0 1 auto;
                align-items: center;
                text-align: ${isAtt ? 'left' : 'right'};
                order: ${isAtt ? -1 : 1};
                opacity: 0;
                transform: scale(0.96);
                transition: opacity 0.25s ease, transform 0.25s ease;
            `;
            return box;
        };

        this.leftTechBox = mkBox(true);
        this.rightTechBox = mkBox(false);

        // 攻守分界徽记：复用中央对峙条同款 battlefield_icon，并在两侧六技能面板之间标明此战类型（野战/攻城/守城）。
        // 挂 body 而非 #top-center-hud —— 13 布局要把它 fixed 到屏幕底部正中，
        // 留在 HUD 里会被那条 flex 的 order 规则拉走位置。
        const divider = document.createElement('div');
        divider.id = 'combat-tech-divider';
        divider.style.cssText = `
            position: fixed;
            display: none;
            flex-direction: column;
            align-items: center;
            justify-content: flex-end;
            gap: 2px;
            pointer-events: none;
            opacity: 0;
            transition: opacity 0.25s ease;
        `;
        const kindBadge = document.createElement('span');
        kindBadge.className = 's13-battle-kind-divider-badge';
        kindBadge.style.cssText = `
            display: inline-block;
            padding: 2px 5px;
            border-radius: 4px;
            font-family: 'Noto Serif SC', 'SimSun', serif;
            font-size: 11px;
            font-weight: 900;
            line-height: 1.15;
            letter-spacing: 1px;
            white-space: nowrap;
            box-shadow: 0 2px 6px rgba(0,0,0,0.88), inset 0 0 4px rgba(255,215,0,0.18);
            text-shadow: 0 1px 2px rgba(0,0,0,0.95);
        `;
        kindBadge.textContent = '野战';
        divider.appendChild(kindBadge);
        this.techDividerKindBadge = kindBadge;
        const iconSize = uiPx(COMBAT_UI_TOKENS.sideBar.centerVsIconSize);
        const dImg = document.createElement('img');
        dImg.src = '/ui-assets/battlefield_icon.png';
        dImg.alt = '';
        dImg.draggable = false;
        dImg.style.cssText = `width:${iconSize};height:${iconSize};object-fit:contain;filter:drop-shadow(0 1px 3px rgba(0,0,0,0.9));`;
        divider.appendChild(dImg);
        document.body.appendChild(divider);
        this.techDivider = divider;
        this.syncBattleKindUI(this.currentBattleKindLabel);

        const container = document.getElementById('top-center-hud');
        if (container) {
            container.appendChild(this.leftTechBox);
            container.appendChild(this.rightTechBox);
        } else {
            document.body.appendChild(this.leftTechBox);
            document.body.appendChild(this.rightTechBox);
        }
        return this.leftTechBox;
    }

    /**
     * [2026-09-19 主人定] 将军团名称拆分为「时代」与「军团本体」两行
     * 如「古典时代漠南游牧军团」-> 行1「古典时代」，行2「鲜卑军团」
     */
    private splitLegionEraAndName(rawName: string): [string, string] {
        if (!rawName) return ['', ''];
        const name = rawName.trim();
        // 1. 标准四大时代全称：「古典时代」「封建时代」「城堡时代」「帝国时代」
        const m = name.match(/^(古典时代|封建时代|城堡时代|帝国时代)(.+)$/);
        if (m) {
            return [m[1], m[2]];
        }
        // 2. 简写时代名：「古典」「封建」「城堡」「帝国」
        const m2 = name.match(/^(古典|封建|城堡|帝国)(.+)$/);
        if (m2) {
            return [m2[1] + '时代', m2[2]];
        }
        // 3. 兜底：以「军团」结尾且长度 > 4
        if (name.endsWith('军团') && name.length > 4) {
            return [name.slice(0, name.length - 2), '军团'];
        }
        return ['军团', name];
    }

    /**
     * [2026-09-19 主人定] 军团独立卡片：
     * 1. 独立单框，与精锐框分开；
     * 2. 不要前面的「军」字；
     * 3. 时代与军团本体换行（如第一行「古典时代」，第二行「鲜卑军团」）。
     */
    private createLegionChip(rawLegionName: string, isAtt: boolean): HTMLDivElement {
        const chip = document.createElement('div');
        chip.className = 'combat-legion-chip';
        chip.style.cssText = `
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            padding: 3px 9px;
            border-radius: 5px;
            background: linear-gradient(180deg, rgba(30, 23, 16, 0.95) 0%, rgba(12, 9, 6, 0.98) 100%);
            border: 1px solid rgba(218, 180, 94, 0.52);
            box-shadow: 0 3px 10px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 236, 175, 0.18), inset 0 0 6px rgba(212, 175, 55, 0.10);
            min-width: 60px;
            min-height: 38px;
            width: 100%;
            box-sizing: border-box;
            white-space: nowrap;
            cursor: help;
            pointer-events: auto;
            gap: 1.5px;
        `;
        const fallback = isAtt ? '古典时代华夏军团' : '古典时代华夏军团';
        const name = (rawLegionName || fallback).trim();
        chip.title = `军团编制：${name}`;

        const [eraText, bodyText] = this.splitLegionEraAndName(name);

        // 第一行：时代（如「古典时代」）
        const eraSpan = document.createElement('span');
        eraSpan.textContent = eraText;
        eraSpan.style.cssText = `
            font-size: 10px;
            font-weight: 700;
            line-height: 1.15;
            color: #c9a66b;
            letter-spacing: 0.5px;
            white-space: nowrap;
        `;

        // 第二行：军团本体（如「鲜卑军团」）
        const bodySpan = document.createElement('span');
        bodySpan.textContent = bodyText;
        bodySpan.style.cssText = `
            font-size: 11.5px;
            font-weight: 900;
            line-height: 1.15;
            color: #fff4d8;
            letter-spacing: 0.4px;
            text-shadow: 0 1px 2px rgba(0, 0, 0, 0.92);
            white-space: nowrap;
        `;

        chip.appendChild(eraSpan);
        chip.appendChild(bodySpan);
        return chip;
    }

    /**
     * [2026-09-19 主人定] 精锐独立卡片：
     * 1. 独立单框，与军团框分开；
     * 2. 不要前面的「精」字；
     * 3. 展现精锐番号名，金质黑金视觉，与上方军团卡片上下叠成一列。
     */
    private createEliteChip(eliteName: string): HTMLDivElement | null {
        if (!eliteName) return null;
        const chip = document.createElement('div');
        chip.className = 'combat-elite-chip';
        chip.style.cssText = `
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            padding: 3px 9px;
            border-radius: 5px;
            background: linear-gradient(180deg, rgba(46, 28, 12, 0.96) 0%, rgba(18, 11, 4, 0.98) 100%);
            border: 1px solid rgba(242, 198, 84, 0.72);
            box-shadow: 0 3px 10px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 240, 185, 0.24), inset 0 0 8px rgba(242, 190, 60, 0.16);
            min-width: 60px;
            min-height: 34px;
            width: 100%;
            box-sizing: border-box;
            white-space: nowrap;
            cursor: help;
            pointer-events: auto;
            gap: 0px;
        `;
        chip.title = `精锐番号：${eliteName}`;

        const nameSpan = document.createElement('span');
        nameSpan.textContent = eliteName;
        nameSpan.style.cssText = `
            font-size: 11.5px;
            font-weight: 900;
            line-height: 1.15;
            color: #ffea96;
            letter-spacing: 0.5px;
            text-shadow: 0 1px 2px rgba(0, 0, 0, 0.95);
            white-space: nowrap;
        `;

        chip.appendChild(nameSpan);
        return chip;
    }

    /**
     * 重绘一侧的科技显示（中央跟随胶囊两翼风格）。
     * [2026-09-19 主人定] 把军团和精锐分开显示在科技旁边，不要军字和精字，军团时代与名称换行。
     * 每一个科技的名称与具体效果一一垂直绑定（上名下效，垂直严格对齐）。
     * @param own 本方已解锁科技  @param foe 对方已解锁科技
     * @param isAtt 是否攻方（左翼）
     */
    /**
     * 自适应缩放战术模式底部科技与军团栏：
     * 确保在任何分辨率或满科技（10~14项）情况下，外缘绝不越过左下/右下立绘边界或出界。
     */
    private fitScene13TechBox(box: HTMLDivElement | null | undefined): void {
        if (!box || !this.scene13LayoutOn || box.style.display === 'none') return;
        const isLeftBox = box === this.leftTechBox;
        const portraitFrame = isLeftBox ? this.leftPortraitFrame : this.rightPortraitFrame;
        const hasPortrait = !!(
            portraitFrame
            && portraitFrame.style.display !== 'none'
            && !this.isPortraitMinimized
        );
        // 立绘槽屏宽约 266px（380 * 0.7），预留 272px 安全距离；立绘最小化或无立绘时仅预留 36px 边缘按钮位
        const outerReserve = hasPortrait ? Math.round(T.portraitSlotWidth * 0.7) + 6 : 36;
        const skillBar = isLeftBox ? this.leftScene13SkillBar : this.rightScene13SkillBar;
        const skillBarHidden = !skillBar || skillBar.style.display === 'none';
        // 若该侧无武将（六技能面板隐藏），内侧起点前移至双剑徽记外侧（50vw + 26px），否则紧贴六技能面板外缘（50vw + 238px）
        const innerOffset = skillBarHidden ? 26 : 238;
        const vw = window.innerWidth || document.documentElement.clientWidth || 1920;
        const fitSig = `${box.dataset.sig ?? ''}|${isLeftBox ? 'L' : 'R'}|${vw}|${outerReserve}|${innerOffset}`;
        if (box.dataset.fitSig === fitSig) return;
        box.dataset.fitSig = fitSig;

        if (isLeftBox) {
            box.style.right = `calc(50vw + ${innerOffset}px)`;
        } else {
            box.style.left = `calc(50vw + ${innerOffset}px)`;
        }
        box.style.transform = 'none';

        const chipsWrap = box.querySelector('.combat-tech-chips-wrap') as HTMLDivElement | null;
        const unitStackWrap = box.querySelector('.combat-unit-stack-wrap') as HTMLDivElement | null;
        if (!chipsWrap) return;
        const totalAvailWidth = Math.max(120, vw * 0.5 - innerOffset - outerReserve);
        const unitStackWidth = unitStackWrap ? (unitStackWrap.offsetWidth || 84) : 0;
        const chipsAvailWidth = Math.max(80, totalAvailWidth - unitStackWidth - 6);
        const chipsNaturalWidth = chipsWrap.scrollWidth || chipsWrap.offsetWidth || 0;

        chipsWrap.style.transformOrigin = isLeftBox ? 'right bottom' : 'left bottom';
        if (chipsNaturalWidth > chipsAvailWidth && chipsNaturalWidth > 0) {
            const scale = Math.max(0.45, Math.min(1, chipsAvailWidth / chipsNaturalWidth));
            chipsWrap.style.transform = `scale(${scale.toFixed(3)})`;
        } else {
            chipsWrap.style.transform = 'scale(1)';
        }
    }

    private fitScene13TechBoxes(): void {
        if (!this.scene13LayoutOn) return;
        this.fitScene13TechBox(this.leftTechBox);
        this.fitScene13TechBox(this.rightTechBox);
    }

    private renderTechSide(
        box: HTMLDivElement,
        own: MilitaryTech[],
        foe: MilitaryTech[],
        isAtt: boolean,
    ): void {
        const isLeftBox = box === this.leftTechBox;
        const legionName = (isAtt ? this.currentAttackerLegionName : this.currentDefenderLegionName) || '';
        const garrisonLabel = isAtt ? '' : this.defenderGarrisonLabel;
        const eliteName = garrisonLabel || (isAtt ? this.currentAttackerEliteName : this.currentDefenderEliteName) || '';
        const sig = own.map((t) => t.id).join(',') + '|' + foe.map((t) => t.id).join(',') + `|${legionName}|${eliteName}|${isAtt}|${isLeftBox}`;
        if (box.dataset.sig === sig) {
            this.fitScene13TechBox(box);
            return;   // 每帧调用，内容没变就不重绘 DOM
        }
        box.dataset.sig = sig;
        box.dataset.fitSig = '';
        box.textContent = '';

        box.style.display = 'flex';
        box.style.flexDirection = 'row';
        box.style.alignItems = 'flex-end';
        box.style.gap = '6px';
        requestAnimationFrame(() => {
            box.style.opacity = '1';
            this.fitScene13TechBox(box);
        });

        // 科技分类色彩与主题辅助（黑金玄漆乌铜兵符风：深漆底 + 2px 类别金属顶脊，彻底消除浅白贴纸噪点）
        const getTechCardTheme = (techId: string) => {
            if (techId === 'forging' || techId === 'iron_casting' || techId === 'blast_furnace') {
                return {
                    topAccent: '#e07232',
                    border: 'rgba(224, 114, 50, 0.42)',
                    nameColor: '#f7ebd2',
                    effColor: '#ffad70',
                };
            }
            if (techId === 'scale_mail' || techId === 'chain_mail' || techId === 'plate_mail') {
                return {
                    topAccent: '#5ca8dc',
                    border: 'rgba(92, 168, 220, 0.42)',
                    nameColor: '#eef6fc',
                    effColor: '#8cd0ff',
                };
            }
            if (techId === 'scale_barding' || techId === 'chain_barding' || techId === 'plate_barding') {
                return {
                    topAccent: '#b47ae8',
                    border: 'rgba(180, 122, 232, 0.42)',
                    nameColor: '#f5edfc',
                    effColor: '#d9b3ff',
                };
            }
            if (techId === 'fletching' || techId === 'bodkin' || techId === 'bracer'
                || techId.includes('archer') || techId === 'thumb_ring' || techId === 'parthian_tactics') {
                return {
                    topAccent: '#48b884',
                    border: 'rgba(72, 184, 132, 0.42)',
                    nameColor: '#ecf9f2',
                    effColor: '#7ce6b4',
                };
            }
            return {
                topAccent: '#c9a252',
                border: 'rgba(201, 162, 82, 0.40)',
                nameColor: '#f5e8cc',
                effColor: '#e6c884',
            };
        };

        const legionChip = this.createLegionChip(legionName, isAtt);
        const eliteChip = eliteName ? this.createEliteChip(eliteName) : null;
        if (eliteChip && garrisonLabel) eliteChip.title = garrisonLabel;

        // 科技标签（黑金兵符角标）
        const tag = document.createElement('span');
        tag.textContent = isAtt ? (own.length ? '攻科技' : '攻方') : (own.length ? '守科技' : '守方');
        tag.style.cssText = `
            display: inline-flex; align-items: center; justify-content: center;
            height: 30px; padding: 0 7px; border-radius: 4px; box-sizing: border-box;
            background: linear-gradient(180deg, rgba(32, 24, 16, 0.92), rgba(14, 10, 7, 0.96));
            border: 1px solid ${isAtt ? 'rgba(235, 178, 72, 0.52)' : 'rgba(98, 188, 220, 0.52)'};
            color: ${isAtt ? '#f6d282' : '#9ee0f8'};
            font-weight: 900; font-size: 10.5px; letter-spacing: 0.8px; white-space: nowrap;
            box-shadow: 0 2px 6px rgba(0,0,0,0.65); text-shadow: 0 1px 2px rgba(0,0,0,0.95);
            cursor: help; align-self: center; flex-shrink: 0;
        `;
        const totalSummary = summarizeTechEffects(own).join(' · ');
        tag.title = `${isAtt ? '攻方' : '守方'}科技累计效果 (${own.length}项):\n${totalSummary || '暂无已研发科技'}`;

        const isDense = own.length >= 7;
        const makeTechChip = (t: MilitaryTech): HTMLDivElement => {
            const effText = summarizeSingleTechEffect(t);
            const theme = getTechCardTheme(t.id);
            const chip = document.createElement('div');
            chip.className = 'combat-tech-chip';
            chip.title = `${t.name} (${t.de}): ${effText}${t.basis ? ' · ' + t.basis : ''}`;
            chip.style.cssText = `
                display: inline-flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                padding: 2px ${isDense ? '4.5px' : '6px'};
                border-radius: 4px;
                border: 1px solid ${theme.border};
                border-top: 2px solid ${theme.topAccent};
                background: linear-gradient(180deg, rgba(25, 20, 15, 0.94) 0%, rgba(11, 9, 7, 0.97) 100%);
                box-shadow: 0 2px 6px rgba(0,0,0,0.68), inset 0 1px 0 rgba(255,240,200,0.08);
                gap: 1px;
                min-width: ${isDense ? '30px' : '34px'};
                min-height: 30px;
                box-sizing: border-box;
                flex-shrink: 0;
            `;

            const nameSpan = document.createElement('span');
            nameSpan.textContent = t.name;
            nameSpan.style.cssText = `
                font-size: 10.5px;
                font-weight: 800;
                line-height: 1.12;
                color: ${theme.nameColor};
                letter-spacing: 0.2px;
                text-shadow: 0 1px 2px rgba(0,0,0,0.95);
                white-space: nowrap;
            `;
            chip.appendChild(nameSpan);

            const effSpan = document.createElement('span');
            effSpan.textContent = effText;
            effSpan.style.cssText = `
                font-size: 9.5px;
                line-height: 1.12;
                font-weight: 800;
                font-variant-numeric: tabular-nums;
                color: ${theme.effColor};
                text-shadow: 0 1px 2px rgba(0,0,0,0.95);
                white-space: nowrap;
            `;
            chip.appendChild(effSpan);
            return chip;
        };

        // 科技卡片列表（单行不换行；超出可用横向空间时由 fitScene13TechBox 自动等比缩放本行）
        const chipsWrap = document.createElement('div');
        chipsWrap.className = 'combat-tech-chips-wrap';
        chipsWrap.style.cssText = `
            display: flex;
            flex-wrap: nowrap;
            gap: ${isDense ? '2.5px' : '3px'};
            align-items: center;
            justify-content: ${isLeftBox ? 'flex-end' : 'flex-start'};
            flex-shrink: 0;
        `;
        if (isLeftBox) {
            chipsWrap.appendChild(tag);
            for (const t of own) chipsWrap.appendChild(makeTechChip(t));
        } else {
            for (const t of own) chipsWrap.appendChild(makeTechChip(t));
            chipsWrap.appendChild(tag);
        }

        // 🔴 [2026-10-18 主人定] 军团（上）与精锐（下）上下叠成一列，与旁侧六技能面板高度对齐，节省横向空间
        const unitStackWrap = document.createElement('div');
        unitStackWrap.className = 'combat-unit-stack-wrap';
        unitStackWrap.style.cssText = `
            display: inline-flex;
            flex-direction: column;
            align-items: stretch;
            justify-content: flex-end;
            gap: 4px;
            flex-shrink: 0;
            align-self: flex-end;
        `;
        unitStackWrap.appendChild(legionChip);
        if (eliteChip) unitStackWrap.appendChild(eliteChip);

        // 🔴 [2026-10-18 主人定] 从中间向外依次排布：六技能面板 -> [上军团/下精锐] -> 科技（单行不换行）
        // 左侧（leftTechBox，右缘紧挨左六技能面板）：从左到右 DOM 顺序为 [⚔️ 攻方科技] -> [科技单行] -> [上军团/下精锐]
        // 右侧（rightTechBox，左缘紧挨右六技能面板）：从左到右 DOM 顺序为 [上军团/下精锐] -> [科技单行] -> [守方科技 🛡️]
        if (isLeftBox) {
            box.appendChild(chipsWrap);
            box.appendChild(unitStackWrap);
        } else {
            box.appendChild(unitStackWrap);
            box.appendChild(chipsWrap);
        }

        this.fitScene13TechBox(box);
        void foe;
    }

    /**
     * [2026-10-18 全新设计] 构建战术模式单侧武将技集气槽与六计见招拆招/钦定操作栏。
     * 布局位置：从底部中央双剑分界徽记（50vw）向两侧展开的第一顺位：
     *   [中央⚔️] ➔ [六技能面板] ➔ [军团] ➔ [精锐] ➔ [科技（单行不换行）]
     */
    private ensureScene13SkillBar(visualSide: 'left' | 'right'): HTMLDivElement {
        const existing = visualSide === 'left' ? this.leftScene13SkillBar : this.rightScene13SkillBar;
        if (existing) return existing;

        const isLeft = visualSide === 'left';
        const bar = document.createElement('div');
        bar.id = `scene13-skill-bar-${visualSide}`;
        bar.dataset.combatUiDetached = 'true';
        bar.style.cssText = `
            position: fixed;
            bottom: 44px;
            ${isLeft ? 'right' : 'left'}: calc(50vw + 22px);
            ${isLeft ? 'left' : 'right'}: auto;
            z-index: ${T.zIndex.panel + 3};
            display: none;
            flex-direction: column;
            align-items: stretch;
            gap: 4.5px;
            padding: 6px 8px;
            width: 214px;
            box-sizing: border-box;
            border-radius: 6px;
            background: linear-gradient(180deg, rgba(28, 22, 16, 0.96) 0%, rgba(12, 9, 7, 0.98) 100%);
            border: 1px solid rgba(218, 180, 94, 0.58);
            box-shadow: 0 6px 18px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 236, 175, 0.22), inset 0 0 10px rgba(212, 175, 55, 0.10);
            pointer-events: auto;
            user-select: none;
            font-family: 'Noto Serif SC', serif;
        `;

        // 顶部状态栏：武将档位/精锐集气倍率徽标 + 相克/钦定状态指示
        const headerRow = document.createElement('div');
        headerRow.className = 's13-skill-header-row';
        headerRow.style.cssText = `
            display: flex;
            flex-direction: ${isLeft ? 'row' : 'row-reverse'};
            align-items: center;
            justify-content: space-between;
            gap: 6px;
            line-height: 1.1;
        `;

        const tierBadge = document.createElement('span');
        tierBadge.className = 's13-skill-tier-badge';
        tierBadge.style.cssText = `
            font-size: 9.5px;
            font-weight: 800;
            padding: 1px 4px;
            border-radius: 3px;
            color: #f5deb3;
            background: rgba(212, 175, 55, 0.18);
            border: 1px solid rgba(212, 175, 55, 0.42);
            white-space: nowrap;
            letter-spacing: 0.2px;
        `;

        const statusSpan = document.createElement('span');
        statusSpan.className = 's13-skill-status';
        statusSpan.style.cssText = `
            font-size: 10.5px;
            font-weight: 900;
            color: #e8d3a3;
            white-space: nowrap;
            letter-spacing: 0.3px;
            text-shadow: 0 1px 2px rgba(0, 0, 0, 0.95);
        `;

        headerRow.appendChild(tierBadge);
        headerRow.appendChild(statusSpan);

        // 中部：六计双行印章字牌 [攻·振威][胜·加防][敌·偷袭][混·乱阵][并·夺兵][败·减兵]
        const btnsWrap = document.createElement('div');
        btnsWrap.className = 's13-skill-btns';
        btnsWrap.style.cssText = `
            display: grid;
            grid-template-columns: repeat(6, 1fr);
            gap: 3px;
            width: 100%;
        `;

        // 晋级赛数值不同（TOURNAMENT_SIX），悬停说明另写
        const TOURNAMENT_TIPS: Record<TacticalSixSet, string> = {
            gongzhan: '【攻】振己威：10秒内全军伤害、攻速各加六成，在场不足一万时伤害加得更多',
            shengzhan: '【胜】固己防：解除己方混乱，10秒内全军无敌，并加一万兵一成的血量',
            dizhan: '【敌】伏兵偷袭：己方在场兵力的二成从敌后杀出，至少两千人',
            hunzhan: '【混】乱敌阵：驱散敌方增益，敌军混乱10秒，不能还手、受伤加重五成，并掉一万兵一成的血量',
            bingzhan: '【并】夺敌兵：敌方在场兵力的一成临阵倒戈，至少一千人，正在交战的先倒戈',
            baizhan: '【败】减敌兵：一队弓箭手齐射，敌方在场兵力的二成当场折损，至少两千人；射完留下参战',
        };
        const SIX_LIST: { key: TacticalSixSet; char: string; sub: string; tip: string }[] = [
            { key: 'gongzhan', char: '攻', sub: '振威', tip: '【攻】振己威：10秒内全军伤害、攻速、移速各+20%\n点击钦定/取消下次释放' },
            { key: 'shengzhan', char: '胜', sub: '无敌', tip: '【胜】固己防：解除己方混乱，10秒内全军无敌并持续涨全军10%总血量（残血回满、满血突破上限）\n点击钦定/取消下次释放' },
            { key: 'dizhan', char: '敌', sub: '偷袭', tip: '【敌】伏兵偷袭：立即征召10%初始兵力作为伏兵从敌方斜后方杀出\n点击钦定/取消下次释放' },
            { key: 'hunzhan', char: '混', sub: '乱阵', tip: '【混】乱敌阵：驱散敌方已生效的增益，令敌军混乱10秒（四处乱跑、无法攻击、持续掉全军10%总血量，且受到伤害×2.5）\n点击钦定/取消下次释放' },
            { key: 'bingzhan', char: '并', sub: '夺兵', tip: '【并】夺敌兵：策反敌方总兵力10%倒戈为己方，并获得3秒倒戈后无敌（正在交战的先倒戈，不够取离阵前最近的，再不够从敌方下一波继续）\n点击钦定/取消下次释放' },
            { key: 'baizhan', char: '败', sub: '减兵', tip: '【败】减敌兵：来一队弓箭手齐射，折损敌方总兵力10%，射完留下参战（前线敌兵当场阵亡、全部留尸，不够从敌方下一波继续）\n点击钦定/取消下次释放' },
        ];

        for (const item of SIX_LIST) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.dataset.six = item.key;
            btn.title = item.tip;
            btn.addEventListener('mouseenter', () => { btn.title = this.tournamentNames ? TOURNAMENT_TIPS[item.key] : item.tip; });
            btn.style.cssText = `
                height: 31px;
                padding: 2px 1px;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                gap: 1px;
                font-family: 'Noto Serif SC', serif;
                border-radius: 3px;
                cursor: pointer;
                transition: all 0.14s ease;
                outline: none;
            `;
            const mainChar = document.createElement('span');
            mainChar.textContent = item.char;
            mainChar.style.cssText = 'font-size: 12.5px; font-weight: 900; line-height: 1; pointer-events: none;';
            const subTag = document.createElement('span');
            subTag.textContent = item.sub;
            subTag.style.cssText = 'font-size: 8.5px; font-weight: 700; line-height: 1; opacity: 0.9; pointer-events: none; letter-spacing: -0.2px;';
            btn.appendChild(mainChar);
            btn.appendChild(subTag);

            btn.addEventListener('mousedown', (e) => e.stopPropagation());
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const f: 0 | 1 = (visualSide === 'left')
                    ? (this.scene13SidesFlipped ? 1 : 0)
                    : (this.scene13SidesFlipped ? 0 : 1);
                const g = (window as any).game;
                const war = g?.scene13War?.isActive?.() ? g.scene13War : (g?.navalWar?.isActive?.() ? g.navalWar : null);
                war?.setScene13QueuedSkill?.(f, item.key);
                this.renderScene13SkillBars();
            });
            btnsWrap.appendChild(btn);
        }

        // 底部：武将技集气槽 + 实时百分比 / 状态持续读数
        const bottomRow = document.createElement('div');
        bottomRow.className = 's13-skill-bottom-row';
        bottomRow.style.cssText = `
            display: flex;
            flex-direction: ${isLeft ? 'row' : 'row-reverse'};
            align-items: center;
            gap: 6px;
            width: 100%;
        `;

        const track = document.createElement('div');
        track.className = 's13-skill-track';
        track.style.cssText = `
            flex: 1;
            min-width: 146px;
            height: 8px;
            contain: layout;
            border-radius: 4px;
            background: rgba(6, 5, 4, 0.95);
            border: 1px solid rgba(208, 170, 88, 0.55);
            overflow: hidden;
            position: relative;
            box-shadow: inset 0 1px 4px rgba(0, 0, 0, 0.92);
        `;

        const fill = document.createElement('div');
        fill.className = 's13-skill-fill';
        fill.style.cssText = `
            height: 100%;
            width: 0%;
            border-radius: 2.5px;
        `;   // 不加 transition：宽度几乎每帧都变，过渡每帧被打断重建，见 lag-casebook 案例 R
        track.appendChild(fill);

        const pctSpan = document.createElement('span');
        pctSpan.className = 's13-skill-pct';
        pctSpan.style.cssText = `
            font-size: 10px;
            font-weight: 900;
            font-variant-numeric: tabular-nums;
            color: #ffd97d;
            min-width: 42px;
            text-align: ${isLeft ? 'right' : 'left'};
            white-space: nowrap;
            text-shadow: 0 1px 2px rgba(0, 0, 0, 0.95);
        `;

        bottomRow.appendChild(track);
        bottomRow.appendChild(pctSpan);

        bar.appendChild(headerRow);
        bar.appendChild(btnsWrap);
        bar.appendChild(bottomRow);
        document.body.appendChild(bar);

        if (visualSide === 'left') this.leftScene13SkillBar = bar;
        else this.rightScene13SkillBar = bar;
        return bar;
    }

    /** 乱斗接力名单补上名字和立绘，与晋级赛共用同一套立绘栏；每方最多五员 */
    private relayPortraitLineups(relay: Scene13WarInit['relayLineups']): Scene13WarInit['tournamentLineups'] {
        if (!relay) return undefined;
        const lineups = [this.portraitLineup(relay[0]), this.portraitLineup(relay[1])] as const;
        return lineups[0].length || lineups[1].length ? [lineups[0], lineups[1]] : undefined;
    }

    /** 战术模式里这一方有武将名单：大立绘和名牌跟着现在掌兵的那一位走 */
    private lineupLeads(f: 0 | 1): boolean {
        return this.scene13LayoutOn && !!this.lineupPortraits && !!this.portraitLineups?.[f].length;
    }

    private portraitLineup(list: readonly LineupGeneral[]) {
        return list.flatMap(({ generalId, factionId }) => {
            const rec = getGeneralRecordByGeneralId(generalId);
            return rec ? [{ generalId, generalName: rec.generalName, portrait: rec.portrait, factionId: factionId ?? rec.factionId }] : [];
        });
    }

    /**
     * 乱斗的战略地图也挂同一套立绘栏：行军时左边是跟随军团的五员，开打时两边都有。
     * 底部大立绘照旧由战略面板管，这里只管上方那几张。
     * 🔴 [2026-12-27 主人令「战略地图的五个武将立绘，要和战术模式一样。五人都显示立绘」]
     */
    private syncStrategicLineups(): void {
        if (this.scene13LayoutOn || this.correctorOpen) return;   // 战术模式自己管；F2 校正期间不重建立绘栏
        const battle = this.currentBattle;
        const units = this.currentRegionalUnits ?? (battle ? { attackers: [battle.attacker], defenders: [battle.defender] } : null);
        const army = this.followedArmy;
        const marching = !this.isVisible && army && !army.isDestroyed && army.generalId;
        let key = '';
        if (isMeleeWorld()) {
            if (this.isVisible && units) key = [this.scene13SidesFlipped, ...units.attackers.map((u) => u.id), 'vs', ...units.defenders.map((u) => u.id)].join('|');
            else if (marching) key = [army.id, ...armyGenerals(army)].join('|');
        }
        const shownOf = (f: 0 | 1): string | null =>
            this.sideElement(f === 0 ? 'attacker' : 'defender', this.leftGeneralNameTag, this.rightGeneralNameTag).dataset.generalId ?? null;
        if (key !== this.strategicLineupKey) {
            let lineups: [LineupGeneral[], LineupGeneral[]] | null = null;
            if (key && marching) lineups = [rotatedOrder(armyGenerals(army)).map((generalId) => ({ generalId })), []];
            else if (key && units) {
                const bout = this.boundRegionalBattleField ?? units;
                if (this.boutLineups?.bout !== bout || this.boutLineups.key !== key) {
                    this.boutLineups = { bout, key, lineups: meleeSideLineups(units, [shownOf(0), shownOf(1)], (window as any).game?.legionManager?.getActiveGeneralIds?.() ?? new Set<string>()) };
                }
                lineups = this.boutLineups.lineups;
            }
            this.mountLineupPortraits(lineups ? [this.portraitLineup(lineups[0]), this.portraitLineup(lineups[1])] : undefined);
            this.strategicLineupKey = key;
        }
        this.lineupPortraits?.forEach((column, f) => {
            // 大立绘上是谁，上方就不再重复他；大立绘收起、藏起来时跟着收
            const shown = shownOf(f as 0 | 1) ?? '';
            if (column.dataset.current !== shown) {
                column.dataset.current = shown;
                const cards = [...column.querySelectorAll<HTMLElement>('.qt-general')];
                const listed = cards.some((c) => c.dataset.generalId === shown);
                cards.forEach((c, i) => c.classList.toggle('qt-leading', listed ? c.dataset.generalId === shown : i >= 4));
            }
            const frame = this.sideElement(f === 0 ? 'attacker' : 'defender', this.leftPortraitFrame, this.rightPortraitFrame);
            const display = this.isCollapsed || this.isPortraitMinimized || frame.style.display === 'none' ? 'none' : '';
            if (column.style.display !== display) column.style.display = display;
        });
    }

    /**
     * 一方几员武将的立绘栏（晋级赛、乱斗战术，以及乱斗的战略地图）：底部保留原版 1V1 大立绘完全不动（显示当前正在出战的主将）；
     * 只在原版大立绘上方，把其余武将（最多 4 名）做成紧凑小立绘（无框、严格沿用主人调校等比缩小）依次往上排。
     */
    private mountLineupPortraits(lineups: Scene13WarInit['tournamentLineups'], names?: Scene13WarInit['tournamentNames'], cultures?: Scene13WarInit['tournamentCultures']): void {
        if (this.lineupPortraitLayout) window.removeEventListener('resize', this.lineupPortraitLayout);
        this.lineupPortraitLayout = null;
        this.strategicLineupKey = '';
        this.lineupPortraits?.forEach(el => el.remove());
        this.lineupPortraits = null;
        for (const img of [this.leftPortrait, this.rightPortrait]) img.classList.remove('qt-fallen');
        this.portraitLineups = lineups ?? null;
        this.tournamentNames = lineups && names ? [names[0], names[1]] : null;
        if (!lineups) return;
        this.refreshCorrectorDataOnBattleOpen();
        const clipH = Math.round(550 * COMBAT_UI_SCALE);
        this.lineupPortraits = lineups.map((lineup, f) => {
            const left = (f === 0) !== this.scene13SidesFlipped;
            const column = document.createElement('div');
            column.className = 'qt-roster ' + (left ? 'qt-left' : 'qt-right') + (f ? ' qt-def' : ' qt-att');
            const cultureKey = cultures?.[f];
            const cultureLabel = cultureKey ? cultureShortName(cultureKey) : '';
            const teamName = names?.[f]?.trim() ?? '';
            if (cultureLabel || teamName) {
                column.appendChild(this.createCultureBanner(cultureKey, cultureLabel || teamName, (f === 0 ? '攻方' : '守方')
                    + (cultureLabel && teamName && teamName !== cultureLabel ? ` · ${teamName}` : '')));
            }
            lineup.forEach((general, i) => {
                const card = document.createElement('div');
                card.className = 'qt-general';
                card.dataset.generalId = general.generalId;

                const stage = document.createElement('div');
                stage.className = 'qt-stage';
                const scaleBox = document.createElement('div');
                scaleBox.className = 'qt-scale';
                const wrap = document.createElement('div');
                wrap.className = 'qt-wrap';
                const sourceFacing = resolvePortraitSourceFacing(undefined, general.portrait);
                if (shouldMirrorPortraitForSide(left ? 'attacker' : 'defender', sourceFacing)) {
                    wrap.style.transform = 'scaleX(-1)';
                }

                const clip = this.createPortraitClip();
                clip.classList.add('qt-clip');
                const portrait = this.createPortraitImage();
                portrait.style.pointerEvents = 'none';
                portrait.dataset.portraitPath = general.portrait;
                portrait.src = general.portrait;
                portrait.alt = general.generalName;
                applyPortraitAdjustToElement(portrait, general.portrait, this.correctorData);

                clip.appendChild(portrait);
                wrap.appendChild(clip);
                scaleBox.appendChild(wrap);
                stage.appendChild(scaleBox);

                const captionRow = document.createElement('div');
                captionRow.className = 'qt-caption-row';
                const caption = document.createElement('div');
                caption.className = 'qt-caption';
                const order = document.createElement('span');
                order.className = 'qt-order';
                order.textContent = String(i + 1);
                const name = document.createElement('b');
                name.className = 'qt-name';
                name.textContent = general.generalName;
                if (name.textContent.length > 6) name.classList.add('qt-long');
                caption.append(order, name);
                if (getGeneralProfile(general.generalId)?.tier === 'famous') {
                    const badge = document.createElement('em');
                    badge.className = 'qt-famous';
                    badge.textContent = '名将';
                    caption.appendChild(badge);
                }
                captionRow.appendChild(caption);

                card.append(stage, captionRow);
                const pickable = !this.scene13LayoutOn && !!this.followedArmy?.staffGeneralIds?.includes(general.generalId);
                if (pickable) card.classList.add('qt-pick');
                card.addEventListener('click', (e) => {
                    if (this.correctorOpen) {
                        if (this.portraitPickerOpen) return;
                        e.stopPropagation();
                        this.selectCorrectorTargetKey(`lineup:${f}:${general.generalId}`);
                        return;
                    }
                    if (pickable) {
                        e.stopPropagation();
                        this.pickLead(general.generalId);
                    }
                });
                column.appendChild(card);
            });
            document.body.appendChild(column);
            return column;
        });
        const layout = () => {
            const vh = window.innerHeight;
            const topPad = vh <= 680 ? 34 : 44;
            // 原版 1V1 立绘高 385px 贴底；上方 4 人紧接其上依次排开，尽量占满上方空间（封顶约主将 56%）
            const bottomBase = vh < 760 ? Math.max(300, Math.min(382, vh - 350)) : 382;
            const gap = vh < 780 ? 3 : 6;
            const avail = Math.max(200, vh - topPad - bottomBase);
            const slotH = Math.max(64, Math.min(215, Math.floor((avail - gap * 3) / 4)));
            const slotW = Math.round(slotH * 0.75);
            const scale = (slotH / clipH).toFixed(4);
            for (const column of this.lineupPortraits ?? []) {
                column.style.top = `${topPad}px`;
                column.style.bottom = `${bottomBase}px`;
                column.style.setProperty('--qt-gap', `${gap}px`);
                column.style.setProperty('--qt-slot-h', `${slotH}px`);
                column.style.setProperty('--qt-slot-w', `${slotW}px`);
                column.style.setProperty('--qt-scale', scale);
            }
        };
        layout();
        window.addEventListener('resize', layout);
        this.lineupPortraitLayout = layout;
        if (this.correctorOpen) this.refreshPortraitPointerState();
        if (!this.scene13LayoutOn) return;   // 战略地图上大立绘由战略面板管
        for (const f of [0, 1] as const) if (lineups[f].length) this.highlightLineupGeneral(f, lineups[f][0].generalId);
    }

    /** 点副将的小立绘：他当主将，换到底部大立绘；原主将回到上方小立绘。F2 调校开着时不响应 */
    private pickLead(generalId: string): void {
        const army = this.followedArmy;
        if (!army || army.isDestroyed || this.correctorOpen || this.scene13LayoutOn) return;
        this.leadPickHook?.(army, generalId);
        if (army.generalId !== generalId) return;
        this.setFollowedArmy(army);
        this.syncStrategicLineups();
    }

    /** 文化横幅：徽记＋大字＋小字，样式在 Tournament.css */
    private createCultureBanner(culture: string | undefined, title: string, sub: string): HTMLDivElement {
        const banner = document.createElement('div');
        banner.className = 'qt-team-banner';
        const emblemFile = getCultureEmblemFile(culture);
        if (emblemFile) {
            const icon = document.createElement('i');
            icon.className = 'qt-team-emblem';
            icon.style.setProperty('--emblem', `url(/culture-emblems/faction/${emblemFile}_w.png)`);
            banner.appendChild(icon);
        }
        const text = document.createElement('div');
        text.className = 'qt-team-text';
        const titleEl = document.createElement('span');
        titleEl.className = 'qt-team-culture';
        titleEl.textContent = title;
        const subEl = document.createElement('span');
        subEl.className = 'qt-team-faction';
        subEl.textContent = sub;
        text.append(titleEl, subEl);
        banner.appendChild(text);
        return banner;
    }

    /**
     * 战术战斗左上、右上各一条文化横幅，与晋级赛同一套（晋级赛的由 mountLineupPortraits 挂）。每帧调用，内容没变不重绘。
     * 有主将按现在掌兵的主将，换将跟着换；无将守军按据点文化。
     * 🔴 [2026-12-28 主人「该有个地方显示文化」]
     */
    private renderCultureBanners(war: any): void {
        for (const f of [0, 1] as const) {
            const side = f === 0 ? 'attacker' : 'defender';
            const gid = this.sideElement(side, this.leftGeneralNameTag, this.rightGeneralNameTag).dataset.generalId;
            const culture = !war || this.isCollapsed || this.tournamentNames ? undefined
                : getGeneralCulture(gid)
                    ?? (f === 1 ? war.defenderCityRecord?.()?.buildingStyle as string | undefined : undefined)
                    ?? getFactionCultureAt((f ? this.defenderFactionId : this.attackerFactionId) ?? '', war.techYear ?? war.init?.battleYear);
            const left = (f === 0) !== this.scene13SidesFlipped, sig = culture ? `${culture}|${left}` : '';
            const old = this.cultureBanners[f];
            if ((old?.dataset.sig ?? '') === sig) continue;
            old?.remove();
            this.cultureBanners[f] = null;
            if (!culture) continue;
            const host = document.createElement('div');
            host.className = 'qt-roster ' + (left ? 'qt-left' : 'qt-right') + (f ? ' qt-def' : ' qt-att');
            host.dataset.sig = sig;
            host.appendChild(this.createCultureBanner(culture, cultureShortName(culture), f ? '守方文化' : '攻方文化'));
            document.body.appendChild(host);
            this.cultureBanners[f] = host;
        }
    }

    private applyLineupPortraitAdjusts(): void {
        if (!this.lineupPortraits) return;
        for (const column of this.lineupPortraits) {
            for (const img of column.querySelectorAll<HTMLImageElement>('img[data-portrait-path]')) {
                const path = img.dataset.portraitPath;
                if (path) applyPortraitAdjustToElement(img, path, this.correctorData);
            }
        }
    }

    /** 阵亡（主将队死光）的武将立绘变灰：上方小立绘，和还没人接掌时底部那张大立绘 */
    private grayFallenGenerals(f: 0 | 1, id: string, fallen: readonly string[]): void {
        const column = this.lineupPortraits?.[f], key = `${id}|${fallen.length}`, big = this.sideElement(f === 0 ? 'attacker' : 'defender', this.leftPortrait, this.rightPortrait);
        if (big.classList.contains('qt-fallen') !== fallen.includes(id)) big.classList.toggle('qt-fallen');
        if (!column || column.dataset.fallen === key) return;   // 单将上阵没有上方小立绘，只灰大立绘
        column.dataset.fallen = key;
        for (const card of column.querySelectorAll<HTMLElement>('.qt-general')) card.classList.toggle('qt-fallen', fallen.includes(card.dataset.generalId!));
    }

    private highlightLineupGeneral(f: 0 | 1, id: string): void {
        const column = this.lineupPortraits?.[f];
        // 名牌也要对得上：乱斗里战略层刷新面板会把大立绘和名牌写回军团主将，这里换回现在掌兵的这一位
        const tag = this.sideElement(f === 0 ? 'attacker' : 'defender', this.leftGeneralNameTag, this.rightGeneralNameTag);
        if (!column || (column.dataset.current === id && tag.dataset.generalId === id)) return;
        column.dataset.current = id;
        for (const card of column.querySelectorAll<HTMLElement>('.qt-general')) card.classList.toggle('qt-leading', card.dataset.generalId === id);
        const general = this.portraitLineups?.[f]?.find(g => g.generalId === id);
        if (general) this.showLeadingGeneral(f, general);
    }

    /** 将当前出战主将同步到原版 1V1 大立绘（保留原版大立绘位置、尺寸、调校、名牌与名将印完全不变） */
    private showLeadingGeneral(f: 0 | 1, general: { generalId: string; generalName: string; portrait: string; factionId?: string | null }): void {
        const id = general.generalId;
        const side: 'attacker' | 'defender' = f === 0 ? 'attacker' : 'defender';
        const img = this.sideElement(side, this.leftPortrait, this.rightPortrait);
        const nameTag = this.sideElement(side, this.leftGeneralNameTag, this.rightGeneralNameTag);
        const famousBadge = this.sideElement(side, this.leftFamousBadge, this.rightFamousBadge);
        nameTag.textContent = general.generalName;
        nameTag.dataset.generalId = general.generalId;
        nameTag.dataset.side = side;
        nameTag.style.display = 'block';
        famousBadge.style.display = getGeneralProfile(id)?.tier === 'famous' ? 'block' : 'none';
        this.portraitSourceFacing[side] = resolvePortraitSourceFacing(undefined, general.portrait);
        const nextSrc = this.portraitPickerCatalogRev
            ? `${general.portrait}?v=${this.portraitPickerCatalogRev}`
            : general.portrait;
        if (img.getAttribute('src') !== nextSrc) {
            const shown = () => {
                img.onload = null;
                img.onerror = null;
                this.applyPortraitFacing(side);
                applyPortraitAdjustToElement(img, general.portrait, this.correctorData);
                img.style.visibility = '';
            };
            img.onload = shown;
            img.onerror = shown;
            img.src = nextSrc;   // 新图到位前旧图照常显示，朝向和调校等新图到了再换，免得旧图先跳一下
        } else {
            this.applyPortraitFacing(side);
            applyPortraitAdjustToElement(img, general.portrait, this.correctorData);
        }
        // 名牌下一行：只写本将所属政权（换将时跟着换；查不到政权才回落队名），不加 ①②、不拼文化名
        const facName: string = general.factionId ? ((window as any).game?.cityManager?.getFactionName?.(general.factionId) ?? '') : '';
        const label = facName || (this.tournamentNames?.[f] ?? '');
        if (label) {
            const legionTag = this.sideElement(side, this.leftLegionTag, this.rightLegionTag);
            legionTag.textContent = label;
            legionTag.style.display = 'block';
            legionTag.title = '';
        }
        const legion = resolveGeneralLegionName(general.factionId ?? (f ? this.defenderFactionId : this.attackerFactionId), id) ?? '';
        const elite = getGeneralEliteLegionName(id) ?? '';
        if (f === 0) {
            this.currentAttackerLegionName = legion;
            this.currentAttackerEliteName = elite;
        } else {
            this.currentDefenderLegionName = legion;
            this.currentDefenderEliteName = elite;
        }
    }

    private renderScene13SkillBars(): void {
        const g = (window as any).game;
        const war = g?.scene13War?.isActive?.() ? g.scene13War : (g?.navalWar?.isActive?.() ? g.navalWar : null);
        const is13 = this.scene13LayoutOn && war?.isActive?.() === true;
        const state = is13 ? war?.getScene13SkillState?.() : null;
        if (!is13 || !state) {
            if (this.leftScene13SkillBar) this.leftScene13SkillBar.style.display = 'none';
            if (this.rightScene13SkillBar) this.rightScene13SkillBar.style.display = 'none';
            return;
        }

        const CHAR_OF: Record<TacticalSixSet, string> = {
            gongzhan: '攻',
            shengzhan: '胜',
            dizhan: '敌',
            hunzhan: '混',
            bingzhan: '并',
            baizhan: '败',
        };
        const SUB_OF: Record<TacticalSixSet, string> = {
            gongzhan: '振己威',
            shengzhan: '固己防',
            dizhan: '伏兵袭',
            hunzhan: '乱敌阵',
            bingzhan: '夺敌兵',
            baizhan: '减敌兵',
        };
        const THEME_OF: Record<TacticalSixSet, { color: string; bg: string; border: string; glow: string }> = {
            gongzhan: { color: '#ffeedb', bg: 'linear-gradient(180deg, rgba(146, 56, 18, 0.96), rgba(62, 20, 6, 0.98))', border: '#e88234', glow: 'rgba(232, 130, 52, 0.55)' },
            shengzhan: { color: '#e6faee', bg: 'linear-gradient(180deg, rgba(26, 98, 56, 0.96), rgba(10, 40, 22, 0.98))', border: '#46b878', glow: 'rgba(70, 184, 120, 0.55)' },
            dizhan: { color: '#dff5ff', bg: 'linear-gradient(180deg, rgba(18, 78, 118, 0.96), rgba(8, 30, 50, 0.98))', border: '#54aed8', glow: 'rgba(84, 174, 216, 0.55)' },
            hunzhan: { color: '#f4eaff', bg: 'linear-gradient(180deg, rgba(94, 42, 126, 0.96), rgba(36, 12, 52, 0.98))', border: '#ad73dc', glow: 'rgba(173, 115, 220, 0.55)' },
            bingzhan: { color: '#fff7d6', bg: 'linear-gradient(180deg, rgba(136, 98, 16, 0.96), rgba(54, 36, 6, 0.98))', border: '#dca82e', glow: 'rgba(220, 168, 46, 0.55)' },
            baizhan: { color: '#ffe6e4', bg: 'linear-gradient(180deg, rgba(134, 28, 28, 0.96), rgba(52, 10, 10, 0.98))', border: '#dc5652', glow: 'rgba(220, 86, 82, 0.55)' },
        };

        const updateVisualSide = (visualSide: 'left' | 'right') => {
            const sideKey: 'attacker' | 'defender' = visualSide === 'left'
                ? (this.scene13SidesFlipped ? 'defender' : 'attacker')
                : (this.scene13SidesFlipped ? 'attacker' : 'defender');
            const s = state[sideKey];
            const bar = this.ensureScene13SkillBar(visualSide);

            if (!s || !s.hasGeneral) {
                if (bar.style.display !== 'none') bar.style.display = 'none';
                return;
            }
            if (bar.style.display !== 'flex') bar.style.display = 'flex';

            const isAtt = sideKey === 'attacker';
            if (this.lineupPortraits && s.generalId) {
                this.highlightLineupGeneral(isAtt ? 0 : 1, s.generalId);
            }
            if (s.generalId) this.grayFallenGenerals(isAtt ? 0 : 1, s.generalId, s.fallen);
            const nextSix: TacticalSixSet = s.queuedSkill ?? s.autoNextSkill;
            const isManual = s.queuedSkill !== null;
            // 对方刚放、我还没回应的那一计（只用来显示武将接下来按顺序放哪一计）
            const oppNew: TacticalSixSet | null = s.oppNewCast ?? null;

            const tierEl = bar.querySelector('.s13-skill-tier-badge') as HTMLSpanElement | null;
            if (tierEl) {
                const genLabel = s.isFamous ? '名将' : '普将';
                const eliteLabel = s.eliteTier ? `·${s.eliteTier}` : '';
                const multVal = typeof s.rateMult === 'number' ? s.rateMult : (s.ratePerSec / (100 / SCENE13_SKILL_FILL_SEC));
                // 🔴 [2026-11-19 主人令「和历史模式同步」] 充槽倾斜（2026-12-01 起双方 1:1，恒为 1）已经含在 rateMult 里，
                //    说明必须把它单列一段，否则「名将×1.25 × 精锐」的算式和总倍率对不上（历史模式、即时战斗经典战都会遇到）。
                const tiltMult = typeof s.tiltMult === 'number' ? s.tiltMult : 1;
                const tierSig = `${genLabel}|${eliteLabel}|${multVal.toFixed(2)}|${tiltMult}|${s.ratePerSec.toFixed(1)}`;
                if (tierEl.dataset.sig !== tierSig) {
                    tierEl.dataset.sig = tierSig;
                    const tiltNote = tiltMult === 1 ? '' : ` × 史实${tiltMult > 1 ? '胜方' : '败方'} ${tiltMult}`;
                    tierEl.textContent = `${genLabel}${eliteLabel} ×${multVal.toFixed(2).replace(/\.?0+$/, '')}`;
                    tierEl.title = `集气倍率：${genLabel}(×${s.isFamous ? '1.25' : '1.0'})${s.eliteTier ? ` × 精锐${s.eliteTier}` : ''}${tiltNote} = ×${multVal.toFixed(2)}（每秒 +${s.ratePerSec.toFixed(1)}%）`;
                }
            }

            const statusEl = bar.querySelector('.s13-skill-status') as HTMLSpanElement | null;
            if (statusEl) {
                let statusText: string;
                let statusColor: string;
                if (s.spent) {
                    statusText = '武将皆败';
                    statusColor = '#a8a29e';
                } else if (s.absent) {
                    statusText = '武将未出阵';
                    statusColor = '#a8a29e';
                } else if (isManual && s.queuedSkill) {
                    statusText = `钦定：【${CHAR_OF[nextSix]}】${SUB_OF[nextSix]}`;
                    statusColor = '#ffd700';
                } else if (oppNew) {
                    // 🔴 [2026-10-27 主人令「不要克制了」] 六计没有克制效果，对方放计后的回应只是武将的放计顺序，不写「拆招 / 破」
                    statusText = `对方【${CHAR_OF[oppNew]}】➔【${CHAR_OF[nextSix]}】`;
                    statusColor = '#e8d3a3';
                } else {
                    statusText = `首策：【${CHAR_OF[nextSix]}】${SUB_OF[nextSix]}`;
                    statusColor = '#e8d3a3';
                }
                if (statusEl.dataset.sig !== statusText) {
                    statusEl.dataset.sig = statusText;
                    statusEl.textContent = statusText;
                    statusEl.style.color = statusColor;
                }
            }

            const fillEl = bar.querySelector('.s13-skill-fill') as HTMLDivElement | null;
            if (fillEl) {
                const pct = Math.max(0, Math.min(100, s.gauge));
                const widthStr = `${pct.toFixed(1)}%`;
                if (fillEl.dataset.w !== widthStr) {
                    fillEl.dataset.w = widthStr;
                    fillEl.style.width = widthStr;
                }
                const fillSideSig = `${isAtt ? 'A' : 'D'}|${pct >= 80 ? 1 : 0}`;
                if (fillEl.dataset.sig !== fillSideSig) {
                    fillEl.dataset.sig = fillSideSig;
                    fillEl.style.background = isAtt
                        ? 'linear-gradient(90deg, #9a3412 0%, #ea580c 55%, #fbbf24 100%)'
                        : 'linear-gradient(90deg, #1e3a8a 0%, #0284c7 55%, #38bdf8 100%)';
                    fillEl.style.boxShadow = pct >= 80
                        ? (isAtt ? '0 0 9px rgba(251, 191, 36, 0.9)' : '0 0 9px rgba(56, 189, 248, 0.9)')
                        : 'none';
                }
            }

            const pctEl = bar.querySelector('.s13-skill-pct') as HTMLSpanElement | null;
            if (pctEl) {
                let pctText: string;
                let pctColor: string;
                if (s.frenzySec > 0) {
                    pctText = `🔥振威 ${ Math.ceil(s.frenzySec)}s`;
                    pctColor = '#fb923c';
                } else if (s.shieldSec > 0) {
                    pctText = `🛡️固防 ${Math.ceil(s.shieldSec)}s`;
                    pctColor = '#38bdf8';
                } else if (s.panicSec > 0) {
                    pctText = `🌀乱阵 ${Math.ceil(s.panicSec)}s`;
                    pctColor = '#c084fc';
                } else {
                    pctText = `${Math.floor(s.gauge)}%`;
                    pctColor = isAtt ? '#ffd97d' : '#93e2ff';
                }
                const pctSig = `${pctText}|${pctColor}`;
                if (pctEl.dataset.sig !== pctSig) {
                    pctEl.dataset.sig = pctSig;
                    pctEl.textContent = pctText;
                    pctEl.style.color = pctColor;
                }
            }

            const sig = `${sideKey}|${s.queuedSkill ?? ''}|${s.autoNextSkill}|${s.lastCastSkill ?? ''}|${s.oppNewCast ?? ''}|${s.spent}|${s.absent}`;
            const btnsWrap = bar.querySelector('.s13-skill-btns') as HTMLDivElement | null;
            if (btnsWrap && btnsWrap.dataset.sig !== sig) {
                btnsWrap.dataset.sig = sig;
                const btns = Array.from(btnsWrap.querySelectorAll('button')) as HTMLButtonElement[];
                for (const btn of btns) {
                    const six = btn.dataset.six as TacticalSixSet;
                    const theme = THEME_OF[six];
                    const isQueued = s.queuedSkill === six;
                    const isAutoTarget = !s.spent && !s.absent && s.queuedSkill === null && s.autoNextSkill === six;
                    if (isQueued) {
                        btn.style.color = '#fffef0';
                        btn.style.background = theme.bg;
                        btn.style.border = '1.5px solid #ffd700';
                        btn.style.boxShadow = `0 0 9px #ffd700, inset 0 0 5px ${theme.glow}`;
                        btn.style.transform = ' translateY(-1px) scale(1.05)';
                    } else if (isAutoTarget) {
                        btn.style.color = theme.color;
                        btn.style.background = theme.bg;
                        btn.style.border = `1px solid ${theme.border}`;
                        btn.style.boxShadow = `0 0 7px ${theme.glow}`;
                        btn.style.transform = 'translateY(-0.5px)';
                    } else {
                        btn.style.color = 'rgba(228, 214, 188, 0.68)';
                        btn.style.background = 'linear-gradient(180deg, rgba(22, 17, 13, 0.90), rgba(12, 9, 7, 0.94))';
                        btn.style.border = '1px solid rgba(168, 138, 82, 0.34)';
                        btn.style.boxShadow = 'inset 0 1px 0 rgba(255, 235, 185, 0.06)';
                        btn.style.transform = 'none';
                    }
                }
            }
        };

        updateVisualSide('left');
        updateVisualSide('right');
        this.fitScene13TechBoxes();
    }


    /** 中央面板底部：左半攻 / 右半守，流线型鎏金/寒铁战旗底衬框 */
    private createSideHud(side: 'attacker' | 'defender'): HTMLDivElement {
        const isAtt = side === 'attacker';
        const strip = document.createElement('div');
        strip.style.cssText = `
            width: 100%;
            min-width: 0;
            max-width: 100%;
            display: grid;
            grid-template-rows: subgrid;
            grid-row: 1 / -1;
            justify-items: ${isAtt ? 'start' : 'end'};
            padding: ${uiPx(6)} ${uiPx(14)};
            box-sizing: border-box;
            text-align: ${isAtt ? 'left' : 'right'};
            background: ${isAtt
                ? 'linear-gradient(90deg, rgba(48, 20, 8, 0.78) 0%, rgba(26, 11, 4, 0.42) 62%, rgba(12, 6, 2, 0) 100%)'
                : 'linear-gradient(270deg, rgba(10, 32, 48, 0.78) 0%, rgba(6, 18, 30, 0.42) 62%, rgba(3, 8, 15, 0) 100%)'};
            ${isAtt
                ? 'border-left: 3px solid rgba(245, 180, 55, 0.92); border-radius: 4px 0 0 4px;'
                : 'border-right: 3px solid rgba(90, 185, 220, 0.92); border-radius: 0 4px 4px 0;'}
            border-top: 1px solid ${isAtt ? 'rgba(255, 215, 90, 0.22)' : 'rgba(110, 205, 240, 0.22)'};
            border-bottom: 1px solid ${isAtt ? 'rgba(255, 215, 90, 0.14)' : 'rgba(110, 205, 240, 0.14)'};
            pointer-events: none;
            overflow: visible;
        `;
        return strip;
    }

    /** 两势力之间的交叉剑装饰（居中列，配暗金罗盘底座与两侧渐隐金线） */
    private createSideVsIcon(): HTMLDivElement {
        const size = uiPx(T.sideBar.centerVsIconSize);
        const wrap = document.createElement('div');
        wrap.style.cssText = `
            display: flex;
            align-items: center;
            justify-content: center;
            gap: ${uiPx(8)};
            pointer-events: none;
            flex-shrink: 0;
            grid-row: 1 / -1;
            align-self: center;
            position: relative;
            z-index: 10;
            margin: 0 ${uiPx(2)};
        `;

        const leftWing = document.createElement('div');
        leftWing.style.cssText = `
            width: ${uiPx(36)};
            height: 1px;
            background: linear-gradient(90deg, transparent 0%, rgba(255, 210, 90, 0.65) 100%);
        `;

        const medallion = document.createElement('div');
        medallion.style.cssText = `
            width: ${size};
            height: ${size};
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 50%;
            background: radial-gradient(circle, rgba(50, 34, 14, 0.85) 0%, rgba(16, 11, 6, 0.92) 72%, rgba(0, 0, 0, 0) 100%);
            border: 1px solid rgba(235, 190, 80, 0.48);
            box-shadow: 0 0 14px rgba(255, 185, 50, 0.25), inset 0 0 8px rgba(255, 215, 0, 0.18);
            padding: ${uiPx(3)};
            box-sizing: border-box;
        `;

        const img = document.createElement('img');
        img.src = '/ui-assets/battlefield_icon.png';
        img.alt = '';
        img.draggable = false;
        img.style.cssText = `
            width: 100%;
            height: 100%;
            object-fit: contain;
            filter: drop-shadow(0 2px 8px rgba(0,0,0,0.9)) drop-shadow(0 0 6px rgba(255, 200, 70, 0.35));
        `;
        medallion.appendChild(img);

        const rightWing = document.createElement('div');
        rightWing.style.cssText = `
            width: ${uiPx(36)};
            height: 1px;
            background: linear-gradient(270deg, transparent 0%, rgba(110, 205, 240, 0.65) 100%);
        `;

        wrap.appendChild(leftWing);
        wrap.appendChild(medallion);
        wrap.appendChild(rightWing);
        return wrap;
    }

    /** 第一层：势力名（左/右顶头）+ 文化标签（对侧顶头） */
    private createFactionRow(side: 'attacker' | 'defender'): HTMLDivElement {
        const isAtt = side === 'attacker';
        const row = document.createElement('div');
        row.style.cssText = `
            width: 100%;
            margin-bottom: ${uiPx(3)};
            display: flex;
            flex-direction: ${isAtt ? 'row' : 'row-reverse'};
            align-items: center;
            justify-content: space-between;
            pointer-events: none;
        `;

        const nameSpan = document.createElement('span');
        nameSpan.style.cssText = `
            font-family: 'Noto Serif SC', serif;
            font-size: ${uiPx(T.sideBar.factionNameSize + 3)};
            font-weight: 900;
            letter-spacing: ${uiPx(2.5)};
            text-shadow: 0 2px 6px rgba(0,0,0,0.98), 0 0 12px ${isAtt ? 'rgba(255, 195, 60, 0.38)' : 'rgba(90, 200, 245, 0.38)'};
            white-space: nowrap;
            color: #FFF8EA;
        `;
        row.appendChild(nameSpan);

        // 标签组：所有加成标签（总+文+攻/防+军+适+运+援）统一步入单行紧挨排列
        const badgeGroup = document.createElement('div');
        badgeGroup.style.cssText = `
            display: flex;
            flex-direction: ${isAtt ? 'row' : 'row-reverse'};
            align-items: center;
            gap: ${uiPx(3)};
            flex-shrink: 0;
            white-space: nowrap;
        `;

        const multBadge = document.createElement('span');
        multBadge.style.cssText = `display:none;flex-shrink:0;white-space:nowrap;`;
        badgeGroup.appendChild(multBadge);

        const cultureBadge = document.createElement('span');
        cultureBadge.style.cssText = `display:none;flex-shrink:0;white-space:nowrap;`;
        badgeGroup.appendChild(cultureBadge);

        const skillBadge = document.createElement('span');
        skillBadge.style.cssText = `display:none;flex-shrink:0;white-space:nowrap;`;
        badgeGroup.appendChild(skillBadge);

        const legionBadge = document.createElement('span');
        legionBadge.style.cssText = `display:none;flex-shrink:0;white-space:nowrap;`;
        badgeGroup.appendChild(legionBadge);

        const aptitudeBadge = document.createElement('span');
        aptitudeBadge.style.cssText = `display:none;flex-shrink:0;white-space:nowrap;`;
        badgeGroup.appendChild(aptitudeBadge);

        const luckBadge = document.createElement('span');
        luckBadge.style.cssText = `display:none;flex-shrink:0;white-space:nowrap;`;
        badgeGroup.appendChild(luckBadge);

        const reinfJoinBadge = document.createElement('span');
        reinfJoinBadge.style.cssText = `display:none;flex-shrink:0;white-space:nowrap;`;
        badgeGroup.appendChild(reinfJoinBadge);

        row.appendChild(badgeGroup);

        if (isAtt) {
            this.leftFactionNameSpan = nameSpan;
            this.leftMultBadge = multBadge;
            this.leftCultureBadge = cultureBadge;
            this.leftSkillBadge = skillBadge;
            this.leftLegionBadge = legionBadge;
            this.leftLuckBadge = luckBadge;
            this.leftAptitudeBadge = aptitudeBadge;
            this.leftReinfJoinBadge = reinfJoinBadge;
        } else {
            this.rightFactionNameSpan = nameSpan;
            this.rightMultBadge = multBadge;
            this.rightCultureBadge = cultureBadge;
            this.rightSkillBadge = skillBadge;
            this.rightLegionBadge = legionBadge;
            this.rightLuckBadge = luckBadge;
            this.rightAptitudeBadge = aptitudeBadge;
            this.rightReinfJoinBadge = reinfJoinBadge;
        }
        return row;
    }

    /** 第二层：军队名 + 兵力（左/右顶头），精锐(军)+适性+运气标签（对侧顶头，攻方靠右，守方靠左） */
    private buildSideLabel(side: 'attacker' | 'defender'): HTMLDivElement {
        const isAtt = side === 'attacker';
        const label = document.createElement('div');
        this.applySideLabelStyle(label, side);
        label.style.display = 'flex';
        label.style.flexDirection = isAtt ? 'row' : 'row-reverse';
        label.style.alignItems = 'center';
        label.style.justifyContent = 'space-between';
        label.style.flexWrap = 'nowrap';
        label.style.width = '100%';

        const nameSpan = document.createElement('span');
        nameSpan.style.cssText = `
            display: inline-flex;
            align-items: center;
            font-family: 'Noto Serif SC', serif;
            font-size: ${uiPx(15.5)};
            font-weight: 800;
            white-space: nowrap;
            line-height: 1.25;
            letter-spacing: 1px;
            color: ${isAtt ? '#f8dfb6' : '#d2ecfa'};
            text-shadow: 0 1px 4px rgba(0,0,0,0.95);
            text-align: ${isAtt ? 'left' : 'right'};
        `;

        label.appendChild(nameSpan);

        if (isAtt) {
            this.leftSideNameSpan = nameSpan;
            this.leftSideTroopsSpan = document.createElement('span');
        } else {
            this.rightSideNameSpan = nameSpan;
            this.rightSideTroopsSpan = document.createElement('span');
        }

        return label;
    }

    /** 第四行：独立援军专行（左/右顶头），援军标签（得×N.N / 掣×N.N，对侧顶头；无援军时隐藏） */
    private buildReinforcementRow(side: 'attacker' | 'defender'): HTMLDivElement {
        const isAtt = side === 'attacker';
        const row = document.createElement('div');
        this.applySideLabelStyle(row, side);
        row.style.display = 'none';
        row.style.flexDirection = isAtt ? 'row' : 'row-reverse';
        row.style.alignItems = 'center';
        row.style.justifyContent = 'space-between';
        row.style.flexWrap = 'nowrap';
        row.style.width = '100%';
        row.style.marginTop = uiPx(6);
        row.style.paddingTop = uiPx(4);
        row.style.borderTop = '1px dashed rgba(255, 255, 255, 0.18)';

        const nameSpan = document.createElement('span');
        nameSpan.style.cssText = `
            white-space: nowrap;
            line-height: 1.15;
            color: rgba(255, 230, 180, 0.95);
            text-align: ${isAtt ? 'left' : 'right'};
        `;

        const badgeGroup = document.createElement('div');
        badgeGroup.style.cssText = `
            display: flex;
            flex-direction: ${isAtt ? 'row' : 'row-reverse'};
            align-items: center;
            gap: ${uiPx(4)};
            flex-shrink: 0;
        `;

        const reinfMultBadge = document.createElement('span');
        reinfMultBadge.style.cssText = `display:none;flex-shrink:0;white-space:nowrap;`;
        badgeGroup.appendChild(reinfMultBadge);

        row.appendChild(nameSpan);
        row.appendChild(badgeGroup);

        if (isAtt) {
            this.leftReinfNameSpan = nameSpan;
            this.leftReinfTroopsSpan = document.createElement('span');
            this.leftReinfMultBadge = reinfMultBadge;
        } else {
            this.rightReinfNameSpan = nameSpan;
            this.rightReinfTroopsSpan = document.createElement('span');
            this.rightReinfMultBadge = reinfMultBadge;
        }

        return row;
    }

    /** 战力八环：总×徽章（与右侧九环词条卡等高同构的双行统帅战力牌），明细走 title 悬停 */
    private updateMultiplierBadges(attacker: IBattleUnit | null, defender: IBattleUnit | null): void {
        const applySideBadges = (
            multBadge: HTMLSpanElement | null,
            totalBadge: HTMLSpanElement | null,
            unit: IBattleUnit | null,
            opponent: IBattleUnit | null,
            side: 'attacker' | 'defender',
        ) => {
            if (multBadge && multBadge.style.display !== 'none') multBadge.style.display = 'none'; // 底部总×不再显示
            if (!unit) {
                if (totalBadge && totalBadge.style.display !== 'none') {
                    totalBadge.style.display = 'none';
                    totalBadge.dataset.sig = '';
                }
                return;
            }
            const { totalMult, totalTitle } = this.renderEightRingBadges(unit, opponent, side);

            if (totalBadge) {
                const fmtTotalStr = String(parseFloat(totalMult.toFixed(2)));
                const totalSig = `${side}|${fmtTotalStr}|${totalTitle}`;
                if (totalBadge.dataset.sig === totalSig && totalBadge.style.display !== 'none') return;
                totalBadge.dataset.sig = totalSig;
                totalBadge.title = totalTitle;
                const isBuff = totalMult > 1.001;
                const isAtt = side === 'attacker';
                const borderColor = isBuff
                    ? (isAtt ? 'rgba(255, 205, 70, 0.92)' : 'rgba(100, 200, 235, 0.92)')
                    : 'rgba(235, 95, 85, 0.92)';
                const bottomAccent = isBuff
                    ? (isAtt ? '#ffb82e' : '#48c6f0')
                    : '#ef5350';
                const valColor = isBuff
                    ? (isAtt ? '#FFE57F' : '#8CE8FF')
                    : '#FFB4A8';
                const labelColor = isBuff
                    ? (isAtt ? '#f5d698' : '#b8e4f5')
                    : '#f5b8b0';
                const bg = isBuff
                    ? (isAtt
                        ? 'linear-gradient(180deg, rgba(85, 42, 10, 0.94) 0%, rgba(32, 12, 3, 0.96) 100%)'
                        : 'linear-gradient(180deg, rgba(14, 52, 78, 0.94) 0%, rgba(5, 20, 34, 0.96) 100%)')
                    : 'linear-gradient(180deg, rgba(72, 18, 18, 0.94) 0%, rgba(32, 6, 6, 0.96) 100%)';
                const glow = isBuff
                    ? (isAtt ? 'rgba(255, 185, 40, 0.35)' : 'rgba(72, 198, 240, 0.35)')
                    : 'rgba(235, 85, 75, 0.35)';

                totalBadge.innerHTML =
                    `<span style="font-family:'Noto Serif SC',serif;font-size:${uiPx(11)};font-weight:700;color:${labelColor};letter-spacing:1px;line-height:1.15;">综合战力</span>` +
                    `<span style="font-family:'Noto Serif SC',serif;font-size:${uiPx(15)};font-weight:900;color:${valColor};font-variant-numeric:tabular-nums;letter-spacing:0.5px;line-height:1.2;text-shadow:0 1px 3px rgba(0,0,0,0.95),0 0 8px ${glow};">⚔×${fmtTotalStr}</span>`;
                totalBadge.style.cssText = `
                    display: inline-flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    min-width: ${uiPx(82)};
                    min-height: ${uiPx(44)};
                    padding: ${uiPx(4)} ${uiPx(9)};
                    box-sizing: border-box;
                    border: 1px solid ${borderColor};
                    border-bottom: 2px solid ${bottomAccent};
                    background: ${bg};
                    border-radius: 5px;
                    white-space: nowrap;
                    box-shadow: 0 3px 10px rgba(0,0,0,0.85), 0 0 10px ${glow}, inset 0 1px 1px rgba(255,255,255,0.22);
                    cursor: help;
                    pointer-events: auto;
                `;
            }
        };

        const updateReinforcements = (side: 'attacker' | 'defender') => {
            const isAtt = side === 'attacker';
            const isLeft = this.isSideOnLeft(side);
            const nameEl = this.sideElement(side, this.leftReinfNameSpan, this.rightReinfNameSpan);
            const troopsEl = this.sideElement(side, this.leftReinfTroopsSpan, this.rightReinfTroopsSpan);
            const badgeEl = this.sideElement(side, this.leftReinfMultBadge, this.rightReinfMultBadge);
            const joinBadgeEl = this.sideElement(side, this.leftReinfJoinBadge, this.rightReinfJoinBadge);
            const rowEl = this.sideElement(side, this.leftReinfRow, this.rightReinfRow);
            if (!nameEl || !badgeEl || !rowEl || !joinBadgeEl) return;

            const bf = this.boundRegionalBattleField;
            if (!bf || bf.isOver) {
                if (rowEl.style.display !== 'none') rowEl.style.display = 'none';
                if (joinBadgeEl.style.display !== 'none') joinBadgeEl.style.display = 'none';
                return;
            }

            const units = side === 'attacker' ? bf.getAttackerUnits() : bf.getDefenderUnits();
            const commander = side === 'attacker' ? bf.getAttackerCommander() : bf.getDefenderCommander();

            // 主力乘区行绝不展示援军合兵标签，统一强制隐藏
            if (joinBadgeEl.style.display !== 'none') joinBadgeEl.style.display = 'none';

            // 第三行只剔除「第二行文字主位」（pickSideNameUnit），不剔立绘主位——
            // 援军将可占立绘/标签，名字与兵力仍留在援军行（2026-08-06）。
            const namePrimary = this.pickSideNameUnit(units, side) ?? units[0];

            const reinfUnits = units.filter(u => {
                if (u.isDestroyed || u.troops <= 0) return false;
                if (namePrimary && u.id === namePrimary.id) return false;
                return true;
            });

            // 逐行显示每个单位的独立名字与兵力——一行只显示一支部队（GAME_DIRECTION L570「列出主力 + 各路援军名」，
            // 过多时显示前几个 + 「余 X 部」，2026-08-04 主人重申；勿改回 • 横排挤一行）
            const MAX_REINF_LINES = 3;
            const lines: string[] = [];
            const shown = reinfUnits.slice(0, MAX_REINF_LINES);
            for (const u of shown) {
                const dName = this.resolveBattleUnitListName(u, side) || (u.unitType === 'city' ? '据点驻军' : '援军');
                const t = Math.floor(u.troops);
                const tStr = t >= 10000 ? `${(t / 10000).toFixed(2)}万` : `${t}`;
                const ns = `<span style="white-space: nowrap; color: rgba(255, 235, 200, 0.95);">${dName}</span>`;
                const ts = `<span style="font-weight: 700; color: #ffd700; font-variant-numeric: tabular-nums; letter-spacing: 0.02em; white-space: nowrap;">${tStr}</span>`;
                const line = isLeft
                    ? `${ns}<span style="margin-left: 6px;">${ts}</span>`
                    : `<span style="margin-right: 6px;">${ts}</span>${ns}`;
                lines.push(`<div style="display: flex; align-items: center; justify-content: ${isLeft ? 'flex-start' : 'flex-end'}; white-space: nowrap; line-height: 1.35;">${line}</div>`);
            }
            const extra = reinfUnits.length - shown.length;
            if (extra > 0) {
                const more = `<span style="opacity: 0.65; color: rgba(255, 235, 200, 0.9);">余 ${extra} 部</span>`;
                lines.push(`<div style="display: flex; align-items: center; justify-content: ${isLeft ? 'flex-start' : 'flex-end'}; white-space: nowrap; line-height: 1.35; margin-top: 1px;">${more}</div>`);
            }
            const nextLinesHtml = lines.join('');
            if (nameEl.dataset.sig !== nextLinesHtml) {
                nameEl.dataset.sig = nextLinesHtml;
                nameEl.innerHTML = nextLinesHtml;
            }

            // 全局查找该侧任意有合兵记录的存活单位（无论是主力还是援军），统一在援军行对齐展示标签
            const activeUnits = units.filter(u => !u.isDestroyed && u.troops > 0);
            const luckUnit = activeUnits.find(u => {
                const l = bf.getReinforcementJoinLuck(u.id);
                return l !== null && l !== undefined;
            });

            if (luckUnit) {
                const joinLuck = bf.getReinforcementJoinLuck(luckUnit.id)!;
                const fmtVal = joinLuck.toFixed(1);
                const isBuff = joinLuck > 1.001;
                const isNerf = joinLuck < 0.999;
                let borderColor: string, color: string, bg: string;
                let label = '增';
                if (isBuff) {
                    label = '得';
                    borderColor = 'rgba(253, 185, 49, 0.65)';
                    color = 'rgba(255, 230, 160, 1)';
                    bg = 'rgba(50, 20, 5, 0.85)';
                } else if (isNerf) {
                    label = '掣';
                    borderColor = 'rgba(235, 85, 75, 0.75)';
                    color = 'rgba(255, 170, 160, 1)';
                    bg = 'rgba(50, 10, 10, 0.85)';
                } else {
                    label = '增';
                    borderColor = 'rgba(160, 160, 160, 0.5)';
                    color = 'rgba(200, 200, 200, 0.9)';
                    bg = 'rgba(30, 30, 30, 0.85)';
                }
                applyBadgeStyleToElement(badgeEl, label, fmtVal, borderColor, color, bg, `援军合兵：×${fmtVal}`);
            } else if (badgeEl.style.display !== 'none') {
                badgeEl.style.display = 'none';
                badgeEl.dataset.sig = '';
            }

            const wantRowDisplay = (reinfUnits.length > 0 || luckUnit) ? 'flex' : 'none';
            if (rowEl.style.display !== wantRowDisplay) {
                rowEl.style.display = wantRowDisplay;
            }
        };

        const applyBadgeStyleToElement = (badge: HTMLSpanElement, shortName: string, fmtVal: string, borderColor: string, color: string, bg: string, title: string) => {
            const bSig = `${shortName}|${fmtVal}|${borderColor}|${color}|${bg}|${title}`;
            if (badge.dataset.sig === bSig && badge.style.display !== 'none') return;
            badge.dataset.sig = bSig;
            badge.textContent = `${shortName}×${fmtVal}`;
            badge.title = title;
            badge.style.cssText = `
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                height: 18px !important;
                padding: 0 4px !important;
                font-family: 'Noto Sans SC', sans-serif !important;
                font-size: 11px !important;
                font-weight: 800 !important;
                line-height: 1 !important;
                letter-spacing: 0 !important;
                text-shadow: none !important;
                border: 1px solid ${borderColor} !important;
                color: ${color} !important;
                background: ${bg} !important;
                border-radius: 3px !important;
                white-space: nowrap !important;
                box-shadow: 0 1px 2px rgba(0,0,0,0.4) !important;
                box-sizing: border-box !important;
                flex-shrink: 0 !important;
                vertical-align: middle !important;
            `;
        };

        const updateCultureBadge = (unit: IBattleUnit | null, side: 'attacker' | 'defender') => {
            const isAtt = side === 'attacker';
            const badge = this.sideElement(side, this.leftCultureBadge, this.rightCultureBadge);
            if (!badge) return;
            if (!unit) { badge.style.display = 'none'; return; }

            const resolved = this.resolvePowerBadgeUnit(unit, side);
            const cultureMult = getUnitCultureCombatMultiplier(resolved);
            const fmtVal = cultureMult.toFixed(1);

            const isBuff = cultureMult > 1.001;
            const isNerf = cultureMult < 0.999;
            let borderColor: string, color: string, bg: string;
            if (isBuff) {
                borderColor = isAtt ? 'rgba(253, 185, 49, 0.65)' : 'rgba(90, 170, 190, 0.65)';
                color = isAtt ? 'rgba(255, 230, 160, 1)' : 'rgba(190, 240, 255, 1)';
                bg = isAtt ? 'rgba(50, 20, 5, 0.85)' : 'rgba(10, 30, 45, 0.85)';
            } else if (isNerf) {
                borderColor = 'rgba(235, 85, 75, 0.75)';
                color = 'rgba(255, 170, 160, 1)';
                bg = 'rgba(50, 10, 10, 0.85)';
            } else {
                borderColor = 'rgba(160, 160, 160, 0.5)';
                color = 'rgba(200, 200, 200, 0.9)';
                bg = 'rgba(30, 30, 30, 0.85)';
            }

            applyBadgeStyleToElement(badge, '文', fmtVal, borderColor, color, bg, `文化加成：×${fmtVal}`);
        };

        const updateStyleBadge = (unit: IBattleUnit | null, side: 'attacker' | 'defender') => {
            const isAtt = side === 'attacker';
            const badge = this.sideElement(side, this.leftSkillBadge, this.rightSkillBadge);
            if (!badge) return;
            if (!unit) { badge.style.display = 'none'; return; }

            const resolved = this.resolvePowerBadgeUnit(unit, side);
            const styleChar = isAtt ? '攻' : '防';
            const styleMult = getAttackStylePowerMult(resolved, isAtt);
            const fmtVal = styleMult.toFixed(1);

            const isBuff = styleMult > 1.001;
            const isNerf = styleMult < 0.999;
            let borderColor: string, color: string, bg: string;
            if (isBuff) {
                borderColor = isAtt ? 'rgba(253, 185, 49, 0.65)' : 'rgba(90, 170, 190, 0.65)';
                color = isAtt ? 'rgba(255, 230, 160, 1)' : 'rgba(190, 240, 255, 1)';
                bg = isAtt ? 'rgba(50, 20, 5, 0.85)' : 'rgba(10, 30, 45, 0.85)';
            } else if (isNerf) {
                borderColor = 'rgba(235, 85, 75, 0.75)';
                color = 'rgba(255, 170, 160, 1)';
                bg = 'rgba(50, 10, 10, 0.85)';
            } else {
                borderColor = 'rgba(160, 160, 160, 0.5)';
                color = 'rgba(200, 200, 200, 0.9)';
                bg = 'rgba(30, 30, 30, 0.85)';
            }

            applyBadgeStyleToElement(badge, styleChar, fmtVal, borderColor, color, bg, `攻防风格：×${fmtVal}`);
        };

        const updateLegionBadge = (unit: IBattleUnit | null, side: 'attacker' | 'defender') => {
            const isAtt = side === 'attacker';
            const badge = this.sideElement(side, this.leftLegionBadge, this.rightLegionBadge);
            if (!badge) return;
            if (!unit) { badge.style.display = 'none'; return; }

            const resolved = this.resolvePowerBadgeUnit(unit, side);
            const legionMult = getEliteCombatMultiplier(resolved);
            const fmtVal = legionMult.toFixed(1);

            const isBuff = legionMult > 1.001;
            const isNerf = legionMult < 0.999;
            let borderColor: string, color: string, bg: string;
            if (isBuff) {
                borderColor = isAtt ? 'rgba(253, 185, 49, 0.65)' : 'rgba(90, 170, 190, 0.65)';
                color = isAtt ? 'rgba(255, 230, 160, 1)' : 'rgba(190, 240, 255, 1)';
                bg = isAtt ? 'rgba(50, 20, 5, 0.85)' : 'rgba(10, 30, 45, 0.85)';
            } else if (isNerf) {
                borderColor = 'rgba(235, 85, 75, 0.75)';
                color = 'rgba(255, 170, 160, 1)';
                bg = 'rgba(50, 10, 10, 0.85)';
            } else {
                borderColor = 'rgba(160, 160, 160, 0.5)';
                color = 'rgba(200, 200, 200, 0.9)';
                bg = 'rgba(30, 30, 30, 0.85)';
            }

            applyBadgeStyleToElement(badge, '军', fmtVal, borderColor, color, bg, `精锐部队：×${fmtVal}`);
        };

        const updateLuckBadge = (side: 'attacker' | 'defender') => {
            const isAtt = side === 'attacker';
            const badge = this.sideElement(side, this.leftLuckBadge, this.rightLuckBadge);
            if (!badge) return;

            const fateLuck = isAtt
                ? (this.boundRegionalBattleField?.getAttackerCurrentFateLuck() ?? 1)
                : (this.boundRegionalBattleField?.getDefenderCurrentFateLuck() ?? 1);
            const fmtVal = fateLuck.toFixed(1);

            const isBuff = fateLuck > 1.001;
            const isNerf = fateLuck < 0.999;
            let borderColor: string, color: string, bg: string;
            if (isBuff) {
                borderColor = isAtt ? 'rgba(253, 185, 49, 0.65)' : 'rgba(90, 170, 190, 0.65)';
                color = isAtt ? 'rgba(255, 230, 160, 1)' : 'rgba(190, 240, 255, 1)';
                bg = isAtt ? 'rgba(50, 20, 5, 0.85)' : 'rgba(10, 30, 45, 0.85)';
            } else if (isNerf) {
                borderColor = 'rgba(235, 85, 75, 0.75)';
                color = 'rgba(255, 170, 160, 1)';
                bg = 'rgba(50, 10, 10, 0.85)';
            } else {
                borderColor = 'rgba(160, 160, 160, 0.5)';
                color = 'rgba(200, 200, 200, 0.9)';
                bg = 'rgba(30, 30, 30, 0.85)';
            }

            applyBadgeStyleToElement(badge, '运', fmtVal, borderColor, color, bg, `命运运气：×${fmtVal}`);
        };

        const updateAptitudeBadge = (unit: IBattleUnit | null, side: 'attacker' | 'defender') => {
            const isAtt = side === 'attacker';
            const badge = this.sideElement(side, this.leftAptitudeBadge, this.rightAptitudeBadge);
            if (!badge) return;
            if (!unit) { badge.style.display = 'none'; return; }

            const resolved = this.resolvePowerBadgeUnit(unit, side);
            const myUnits = this.getUnitsForSide(side);
            const oppUnits = this.getOpponentUnitsFor(side);
            const bf = this.boundRegionalBattleField;
            const cachedMyTroops = isAtt ? bf?.getCachedAttackerTroops() : bf?.getCachedDefenderTroops();
            const cachedOppTroops = isAtt ? bf?.getCachedDefenderTroops() : bf?.getCachedAttackerTroops();

            let aptChar = '势';
            if (resolved.generalId) {
                const profile = getGeneralProfile(resolved.generalId);
                if (profile?.aptitude) {
                    const APT_MAP: Record<string, string> = { create: '造', leverage: '借', reverse: '逆' };
                    if (APT_MAP[profile.aptitude]) aptChar = APT_MAP[profile.aptitude];
                }
            }
            const aptMult = getAptitudePowerMult(myUnits, oppUnits, resolved, cachedMyTroops, cachedOppTroops);
            const fmtVal = aptMult.toFixed(1);

            const isBuff = aptMult > 1.001;
            const isNerf = aptMult < 0.999;
            let borderColor: string, color: string, bg: string;
            if (isBuff) {
                borderColor = isAtt ? 'rgba(253, 185, 49, 0.65)' : 'rgba(90, 170, 190, 0.65)';
                color = isAtt ? 'rgba(255, 230, 160, 1)' : 'rgba(190, 240, 255, 1)';
                bg = isAtt ? 'rgba(50, 20, 5, 0.85)' : 'rgba(10, 30, 45, 0.85)';
            } else if (isNerf) {
                borderColor = 'rgba(235, 85, 75, 0.75)';
                color = 'rgba(255, 170, 160, 1)';
                bg = 'rgba(50, 10, 10, 0.85)';
            } else {
                borderColor = 'rgba(160, 160, 160, 0.5)';
                color = 'rgba(200, 200, 200, 0.9)';
                bg = 'rgba(30, 30, 30, 0.85)';
            }

            applyBadgeStyleToElement(badge, aptChar, fmtVal, borderColor, color, bg, `三势适性：×${fmtVal}`);
        };

        const updateCenterSixSetBadges = (attUnit: IBattleUnit | null, defUnit: IBattleUnit | null) => {
            const getSixChar = (unit: IBattleUnit | null, side: 'attacker' | 'defender') => {
                if (!unit) return null;
                const resolved = this.resolvePowerBadgeUnit(unit, side);
                if (resolved.generalId) {
                    // [2026-07-31 修] 局技未分配（assignSituationalSkills 里 pool 为空会 continue，援军入场走懒分配）
                    //   时 battleOverriddenSkillId 是 undefined，引擎照常拿招牌技结算，唯独这枚角标空着 → 需兜底。
                    // [2026-08-06 修] 但**不认夺来技**：夺取系（混战计）会把敌技挂到自己身上，
                    //   角标若跟着夺来技走，攻守双方必显示同一个字，看上去像违反「攻守六计硬分开」。
                    //   角标只表「本方出的哪一计」，故走 getOwnSixSetSkillId（跳过 stolenSkillId，内含 negated/招牌技兜底）。
                    const skillId = getOwnSixSetSkillId(resolved);
                    const entry = skillId ? resolveGeneralTacticalEntry(skillId) : null;
                    if (entry) {
                        const cls = EFFECT_TO_SIX_SET[entry.baseEffect] as TacticalSixSet;
                        const TAC_MAP: Record<TacticalSixSet, string> = {
                            gongzhan: '攻', shengzhan: '胜', dizhan: '敌',
                            hunzhan: '混', bingzhan: '并', baizhan: '败',
                        };
                        if (cls && TAC_MAP[cls]) return TAC_MAP[cls];
                    }
                }
                return null;
            };

            const applyCenterBadge = (el: HTMLSpanElement, char: string | null, isAtt: boolean) => {
                if (!char) {
                    if (el.style.display !== 'none') {
                        el.style.display = 'none';
                        el.dataset.sig = '';
                    }
                    return;
                }
                const cSig = `${isAtt ? 'A' : 'D'}|${char}`;
                if (el.dataset.sig === cSig && el.style.display !== 'none') return;
                el.dataset.sig = cSig;
                const SIX_STYLES: Record<string, { color: string; bg: string; border: string; glow: string }> = {
                    攻: { color: '#FFEADB', bg: 'linear-gradient(135deg, rgba(140, 60, 10, 0.95), rgba(50, 15, 5, 0.95))', border: 'rgba(249, 115, 22, 0.85)', glow: 'rgba(249, 115, 22, 0.5)' },
                    胜: { color: '#E2FFED', bg: 'linear-gradient(135deg, rgba(20, 100, 45, 0.95), rgba(5, 40, 15, 0.95))', border: 'rgba(34, 197, 94, 0.85)', glow: 'rgba(34, 197, 94, 0.5)' },
                    敌: { color: '#D6F9FF', bg: 'linear-gradient(135deg, rgba(10, 75, 125, 0.95), rgba(5, 28, 50, 0.95))', border: 'rgba(56, 189, 248, 0.85)', glow: 'rgba(56, 189, 248, 0.5)' },
                    混: { color: '#F3E8FF', bg: 'linear-gradient(135deg, rgba(90, 30, 120, 0.95), rgba(30, 5, 45, 0.95))', border: 'rgba(168, 85, 247, 0.85)', glow: 'rgba(168, 85, 247, 0.5)' },
                    并: { color: '#FEF9C3', bg: 'linear-gradient(135deg, rgba(135, 100, 10, 0.95), rgba(48, 34, 4, 0.95))', border: 'rgba(234, 179, 8, 0.85)', glow: 'rgba(234, 179, 8, 0.5)' },
                    败: { color: '#FEE2E2', bg: 'linear-gradient(135deg, rgba(120, 20, 20, 0.95), rgba(45, 5, 5, 0.95))', border: 'rgba(239, 68, 68, 0.85)', glow: 'rgba(239, 68, 68, 0.5)' },
                };
                const st = SIX_STYLES[char] ?? {
                    color: '#ffffff',
                    bg: isAtt ? 'linear-gradient(135deg, rgba(100, 20, 10, 0.95), rgba(40, 5, 5, 0.95))' : 'linear-gradient(135deg, rgba(10, 50, 90, 0.95), rgba(5, 20, 40, 0.95))',
                    border: isAtt ? 'rgba(230, 57, 0, 0.85)' : 'rgba(0, 102, 204, 0.85)',
                    glow: isAtt ? 'rgba(230, 57, 0, 0.5)' : 'rgba(0, 102, 204, 0.5)',
                };
                el.textContent = char;
                el.title = `${isAtt ? '攻方' : '守方'}战术六计：【${char}】`;
                el.style.cssText = `
                    display: inline-flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                    width: ${uiPx(25)} !important;
                    height: ${uiPx(25)} !important;
                    text-align: center !important;
                    font-family: 'Noto Serif SC', serif !important;
                    font-size: ${uiPx(15.5)} !important;
                    font-weight: 900 !important;
                    color: ${st.color} !important;
                    background: ${st.bg} !important;
                    border: 1px solid ${st.border} !important;
                    border-radius: 4px !important;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.85), 0 0 10px ${st.glow}, inset 0 1px 1px rgba(255,255,255,0.22), inset 0 0 6px ${st.glow} !important;
                    text-shadow: 0 1px 2px rgba(0,0,0,0.95), 0 0 5px ${st.glow} !important;
                    box-sizing: border-box !important;
                `;
            };

            const attChar = getSixChar(attUnit, 'attacker');
            const defChar = getSixChar(defUnit, 'defender');

            applyCenterBadge(this.sideElement('attacker', this.leftCenterSixBadge, this.rightCenterSixBadge), attChar, true);
            applyCenterBadge(this.sideElement('defender', this.leftCenterSixBadge, this.rightCenterSixBadge), defChar, false);
        };

        applySideBadges(
            this.sideElement('attacker', this.leftMultBadge, this.rightMultBadge),
            this.sideElement('attacker', this.leftTotalMultBadge, this.rightTotalMultBadge),
            attacker, defender, 'attacker',
        );
        applySideBadges(
            this.sideElement('defender', this.leftMultBadge, this.rightMultBadge),
            this.sideElement('defender', this.leftTotalMultBadge, this.rightTotalMultBadge),
            defender, attacker, 'defender',
        );
        updateCenterSixSetBadges(attacker, defender);
        updateReinforcements('attacker');
        updateReinforcements('defender');
    }

    private getPrimaryBattler(side: 'attacker' | 'defender'): IBattleUnit | null {
        if (this.currentBattle) {
            return side === 'attacker' ? this.currentBattle.attacker : this.currentBattle.defender;
        }
        const bf = this.boundRegionalBattleField;
        let units: IBattleUnit[] | undefined;
        if (bf && !bf.isOver) {
            units = side === 'attacker' ? bf.getAttackerUnits() : bf.getDefenderUnits();
        } else if (this.currentRegionalUnits) {
            units = side === 'attacker'
                ? this.currentRegionalUnits.attackers
                : this.currentRegionalUnits.defenders;
        }
        if (!units || units.length === 0) return null;

        const followedId = (window as unknown as { game?: { cameraFollowUI?: { getFollowedArmyId(): string | null } } })
            .game?.cameraFollowUI?.getFollowedArmyId();
        if (followedId) {
            const followed = units.find((u) => u.id === followedId);
            if (followed) return followed;
        }
        return this.pickPrimaryDisplayUnit(units);
    }

    /** 侧栏立绘/名牌/技能：与放技将领一致（城防将优先于无将军团） */
    private pickGeneralDisplayUnit(units: IBattleUnit[]): IBattleUnit | null {
        return pickSideSkillGeneralUnit(units) ?? this.pickPrimaryDisplayUnit(units);
    }

    /** 跟拍军团在本场该侧参战时，立绘/名牌以它为主角（切跟拍立即换脸） */
    private getFollowedUnitInBattle(units: IBattleUnit[]): IBattleUnit | null {
        const followedId = (window as unknown as { game?: { cameraFollowUI?: { getFollowedArmyId(): string | null } } })
            .game?.cameraFollowUI?.getFollowedArmyId();
        if (!followedId) return null;
        return units.find((u) => u.id === followedId && !u.isDestroyed && u.troops > 0) ?? null;
    }

    /** 显示等级：带在册武将 2 > 精锐番号 1 > 其余 0 */
    private displayClassOf(u: IBattleUnit): number {
        if (u.generalId && getGeneralRecordByGeneralId(u.generalId)) return 2;
        const army = u.getEntity?.() as Army | undefined;
        if (army?.isElite) return 1;
        if (u.unitType === 'city' && readSiegeGarrisonEliteName(u.getEntity?.())) return 1;
        return 0;
    }

    /**
     * 血槽下第二行文字主位（2026-08-06，与立绘解耦）：
     * 守方钉据点城防；攻方钉开战波次 0。不因武将/精锐把援军提到第二行。
     * 文案（精锐番号 vs 据点+驻军）由 resolveBattleUnitListName 决定。
     */
    private pickSideNameUnit(units: IBattleUnit[], side: 'attacker' | 'defender'): IBattleUnit | null {
        const alive = units.filter((u) => !u.isDestroyed && u.troops > 0);
        if (alive.length === 0) return null;
        const bf = this.boundRegionalBattleField;
        const waveOf = (u: IBattleUnit): number => bf?.getUnitWaveIndex?.(u.id) ?? 0;

        if (side === 'defender') {
            const city = alive.find((u) => u.unitType === 'city');
            if (city) return city;
        }
        const wave0 = alive.filter((u) => waveOf(u) === 0);
        if (wave0.length > 0) {
            const city = wave0.find((u) => u.unitType === 'city');
            return city ?? wave0[0];
        }
        return alive[0];
    }

    /**
     * 立绘 / 武将名牌 / 状态链标签选角（2026-08-03；2026-08-06 与第二行文字解耦）：
     * 带武将 > 精锐 > 其余；同级先来后到（本城/开局有将则不被后来援军顶掉）。
     * 本城无将而援军有将 → 立绘与标签可借用援军将；第二行队名仍走 pickSideNameUnit。
     */
    private pickArrivalDisplayUnit(units: IBattleUnit[], side: 'attacker' | 'defender'): IBattleUnit | null {
        const alive = units.filter((u) => !u.isDestroyed && u.troops > 0);
        if (alive.length === 0) return null;
        const bf = this.boundRegionalBattleField;
        const waveOf = (u: IBattleUnit): number => bf?.getUnitWaveIndex?.(u.id) ?? 0;

        let best = alive[0];
        for (const u of alive.slice(1)) {
            const clsDiff = this.displayClassOf(u) - this.displayClassOf(best);
            if (clsDiff > 0) { best = u; continue; }
            if (clsDiff < 0) continue;
            const waveDiff = waveOf(u) - waveOf(best);
            if (waveDiff < 0) { best = u; continue; }
            if (waveDiff > 0) continue;
            if (this.scoreBattleDisplayUnit(u) > this.scoreBattleDisplayUnit(best)) best = u;
        }

        if (this.displayClassOf(best) === 2 && bf) {
            const cmd = side === 'attacker' ? bf.getAttackerCommander() : bf.getDefenderCommander();
            if (
                cmd && !cmd.isDestroyed && cmd.troops > 0 && alive.includes(cmd)
                && this.displayClassOf(cmd) === 2 && waveOf(cmd) === waveOf(best)
            ) {
                return cmd;
            }
        }
        return best;
    }

    /** 侧栏立绘/技能/系数：优先带将+精锐的军团，避免攻城时城防「驻军」盖住守城军团 */
    private pickPrimaryDisplayUnit(units: IBattleUnit[]): IBattleUnit | null {
        if (units.length === 0) return null;
        let best = units[0];
        let bestScore = Number.NEGATIVE_INFINITY;
        for (const u of units) {
            const score = this.scoreBattleDisplayUnit(u);
            if (score > bestScore) {
                bestScore = score;
                best = u;
            }
        }
        return best;
    }

    private scoreBattleDisplayUnit(u: IBattleUnit): number {
        let score = 0;
        // 据点城防一律高于野战军团；有精锐再小幅加（同级 tie-break，不决定第二行文字）
        if (u.unitType === 'city') {
            score += 20_000;
            if (readSiegeGarrisonEliteName(u.getEntity?.())) score += 2_000;
        } else if (u.unitType === 'legion' || u.unitType === 'army') {
            score += 10_000;
        }
        if (u.generalId && getGeneralProfile(u.generalId)) score += 1_000;
        const army = u.getEntity?.() as Army | undefined;
        if (army?.isElite) score += 500;
        score += Math.min(Math.max(0, u.troops) / 1000, 99);
        return score;
    }

    /** 立绘/标签主角：跟拍优先，否则 pickArrivalDisplayUnit */
    private pickPortraitTagUnit(units: IBattleUnit[], side: 'attacker' | 'defender'): IBattleUnit | null {
        if (units.length === 0) return null;
        return this.getFollowedUnitInBattle(units)
            ?? this.pickArrivalDisplayUnit(units, side)
            ?? this.pickPrimaryDisplayUnit(units)
            ?? units[0];
    }

    private updateSkillBadges(attacker: IBattleUnit | null, defender: IBattleUnit | null): void {
        // 技能条与系数链/六计角标同源：一律落到开战锁定的指挥官（见 resolvePowerBadgeUnit）。
        // 此前各调用点传进来的单位各挑各的，才会出现「技能条有技、中央角标空」。
        if (attacker) attacker = this.resolvePowerBadgeUnit(attacker, 'attacker');
        if (defender) defender = this.resolvePowerBadgeUnit(defender, 'defender');

        const createSkillTag = (
            name: string,
            effect: string,
            isFamous: boolean,
            isAttacker: boolean,
            skillType: 'tactical' | 'pass' | 'elite' | 'culture' | 'luck' | 'aptitude' | 'style' | 'famous' | 'reinforcement' | 'other' | 'player_rank' = 'other',
            sixSetChar?: string,
        ) => {
            const tag = document.createElement('div');
            const borderColor = isFamous ? 'rgba(255, 215, 90, 0.68)' : 'rgba(180, 175, 165, 0.42)';
            
            // 战术 / 地形 / 精锐 / 文化颜色区分
            let bgColor = '';
            let bgHighlight = '';
            let sideColor = isAttacker ? '#e63900' : '#0066cc'; // 默认战术/其他：攻血红 守深蓝

            if (skillType === 'player_rank') {
                // 玩家官阶标签：独一无二的尊贵曜金 / 冰魄霜蓝
                if (isAttacker) {
                    bgColor = 'rgba(60, 38, 6, 0.95)';
                    bgHighlight = 'rgba(255, 215, 0, 0.35)';
                    sideColor = '#ffd700'; // 纯曜金
                } else {
                    bgColor = 'rgba(15, 38, 58, 0.95)';
                    bgHighlight = 'rgba(100, 220, 255, 0.35)';
                    sideColor = '#66d9ff'; // 霜雪苍蓝
                }
            } else if (skillType === 'pass') {
                if (isAttacker) {
                    bgColor = isFamous ? 'rgba(70, 50, 20, 0.88)' : 'rgba(50, 40, 20, 0.85)';
                    bgHighlight = 'rgba(196, 164, 90, 0.22)';
                    sideColor = '#c4a45a';
                } else {
                    bgColor = isFamous ? 'rgba(40, 50, 30, 0.88)' : 'rgba(30, 40, 25, 0.85)';
                    bgHighlight = 'rgba(148, 173, 110, 0.22)';
                    sideColor = '#94ad6e';
                }
            } else if (skillType === 'elite') {
                // 精锐部队：极具质感的黑金 / 暗夜冰银
                if (isAttacker) {
                    bgColor = isFamous ? 'rgba(48, 28, 4, 0.92)' : 'rgba(34, 18, 2, 0.88)';
                    bgHighlight = 'rgba(255, 200, 50, 0.22)';
                    sideColor = '#ffc800'; // 纯粹的正金
                } else {
                    bgColor = isFamous ? 'rgba(8, 24, 42, 0.92)' : 'rgba(4, 18, 32, 0.88)';
                    bgHighlight = 'rgba(160, 210, 255, 0.22)';
                    sideColor = '#aaddff'; // 冰霜银蓝
                }
            } else if (skillType === 'culture') {
                // 文化区标签：沉稳的大地暖色 / 青岩色
                if (isAttacker) {
                    bgColor = isFamous ? 'rgba(55, 30, 15, 0.88)' : 'rgba(40, 20, 10, 0.85)';
                    bgHighlight = 'rgba(212, 136, 60, 0.22)';
                    sideColor = '#d47632'; // 偏暗的赤铜
                } else {
                    bgColor = isFamous ? 'rgba(10, 35, 25, 0.88)' : 'rgba(5, 25, 15, 0.85)';
                    bgHighlight = 'rgba(90, 158, 143, 0.22)';
                    sideColor = '#56a38e'; // 沉稳的青石
                }
            } else if (skillType === 'luck') {
                // 命运运气标签：高贵神秘的星辉紫晶 / 幽夜星蓝
                if (isAttacker) {
                    bgColor = isFamous ? 'rgba(55, 15, 60, 0.88)' : 'rgba(40, 10, 45, 0.85)';
                    bgHighlight = 'rgba(230, 130, 255, 0.22)';
                    sideColor = '#c46ef0'; // 紫晶华彩
                } else {
                    bgColor = isFamous ? 'rgba(20, 20, 55, 0.88)' : 'rgba(15, 15, 40, 0.85)';
                    bgHighlight = 'rgba(140, 160, 255, 0.22)';
                    sideColor = '#887ef0'; // 星穹幽紫蓝
                }
            } else if (skillType === 'aptitude') {
                // 三势适性标签：沉静深邃的苍青墨绿 / 玄靛
                if (isAttacker) {
                    bgColor = isFamous ? 'rgba(15, 45, 45, 0.88)' : 'rgba(10, 30, 30, 0.85)';
                    bgHighlight = 'rgba(60, 200, 180, 0.22)';
                    sideColor = '#34c8bc'; // 苍碧
                } else {
                    bgColor = isFamous ? 'rgba(25, 25, 55, 0.88)' : 'rgba(15, 15, 40, 0.85)';
                    bgHighlight = 'rgba(130, 140, 240, 0.22)';
                    sideColor = '#6c7bd0'; // 玄靛
                }
            } else if (skillType === 'style') {
                // 攻防风格标签：攻方锐烈炽金 / 守方坚壁重岩
                if (isAttacker) {
                    bgColor = isFamous ? 'rgba(60, 25, 10, 0.88)' : 'rgba(45, 15, 5, 0.85)';
                    bgHighlight = 'rgba(255, 140, 50, 0.22)';
                    sideColor = '#ff8533'; // 烈阳赤橙
                } else {
                    bgColor = isFamous ? 'rgba(25, 35, 45, 0.88)' : 'rgba(15, 25, 35, 0.85)';
                    bgHighlight = 'rgba(100, 180, 240, 0.22)';
                    sideColor = '#48aee6'; // 坚岩冰蓝
                }
            } else if (skillType === 'famous') {
                // 名将光环标签：霸气华贵的尊贵黑金 / 曜金
                if (isAttacker) {
                    bgColor = 'rgba(40, 30, 0, 0.92)';
                    bgHighlight = 'rgba(255, 215, 0, 0.25)';
                    sideColor = '#ffd700'; // 纯金
                } else {
                    bgColor = 'rgba(30, 25, 10, 0.92)';
                    bgHighlight = 'rgba(255, 230, 100, 0.25)';
                    sideColor = '#e0c050'; // 曜金
                }
            } else if (skillType === 'reinforcement') {
                // 援军协力标签：多路合兵的战鼓赤铜 / 旌旗蔚蓝
                if (isAttacker) {
                    bgColor = isFamous ? 'rgba(55, 30, 0, 0.88)' : 'rgba(40, 20, 0, 0.85)';
                    bgHighlight = 'rgba(255, 160, 40, 0.22)';
                    sideColor = '#f07d0a'; // 战鼓橙金
                } else {
                    bgColor = isFamous ? 'rgba(10, 30, 50, 0.88)' : 'rgba(5, 20, 40, 0.85)';
                    bgHighlight = 'rgba(70, 150, 255, 0.22)';
                    sideColor = '#569ce8'; // 旌旗苍蓝
                }
            } else {
                // 战术或其他：具有攻击性的红橙 / 深邃的海洋蓝
                if (isAttacker) {
                    bgColor = isFamous ? 'rgba(72, 14, 4, 0.9)' : 'rgba(48, 8, 2, 0.86)';
                    bgHighlight = 'rgba(255, 75, 30, 0.2)';
                    sideColor = '#f2440d'; // 血红偏橙
                } else {
                    bgColor = isFamous ? 'rgba(4, 30, 68, 0.9)' : 'rgba(2, 18, 46, 0.86)';
                    bgHighlight = 'rgba(50, 135, 255, 0.2)';
                    sideColor = '#1a80e6'; // 纯粹的深湛蓝
                }
            }

            tag.style.cssText = `
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                flex: 0 0 auto;
                min-width: ${uiPx(88)};
                max-width: ${uiPx(118)};
                min-height: ${uiPx(44)};
                box-sizing: border-box;
                background: linear-gradient(180deg, ${bgHighlight} 0%, rgba(12, 10, 8, 0.72) 45%, ${bgColor} 100%);
                backdrop-filter: blur(4px);
                border: 1px solid ${borderColor};
                border-bottom: 2px solid ${sideColor};
                border-radius: 5px;
                padding: ${uiPx(4)} ${uiPx(7)};
                box-shadow: 
                    inset 0 1px 1px rgba(255,255,255,0.24), 
                    inset 0 -10px 18px ${sideColor}38, 
                    0 3px 9px rgba(0,0,0,0.88);
                overflow: visible;
                position: relative;
            `;
            
            const nameEl = document.createElement('div');
            nameEl.style.cssText = `
                font-family: 'Noto Serif SC', serif;
                font-size: ${uiPx(15)};
                font-weight: 900;
                color: #fff9e6;
                letter-spacing: 1px;
                line-height: 1.2;
                margin-bottom: ${uiPx(2)};
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                width: 100%;
                text-align: center;
                text-shadow: 0 1px 3px rgba(0, 0, 0, 0.95);
            `;
            nameEl.textContent = name;

            const effectEl = document.createElement('div');
            effectEl.style.cssText = `
                font-family: 'Noto Sans SC', sans-serif;
                font-size: ${uiPx(11.5)};
                font-weight: 700;
                color: ${isAttacker ? 'rgba(255, 232, 185, 0.92)' : 'rgba(205, 238, 255, 0.92)'};
                letter-spacing: 0.4px;
                line-height: 1.2;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                width: 100%;
                text-align: center;
                text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);
            `;
            effectEl.textContent = effect || '\u00A0';

            tag.appendChild(nameEl);
            tag.appendChild(effectEl);
            return tag;
        };

        type SkillTagKind = 'tactical' | 'pass' | 'elite' | 'culture' | 'luck' | 'aptitude' | 'style' | 'famous' | 'reinforcement' | 'other' | 'player_rank';
        const renderSide = (box: HTMLDivElement, unit: IBattleUnit | null, isAttacker: boolean) => {
            if (!unit) {
                if (box.dataset.sig !== '') {
                    box.dataset.sig = '';
                    box.innerHTML = '';
                }
                return;
            }
            const items: Array<{ name: string; effect: string; famous: boolean; skillType: SkillTagKind; spent: boolean }> = [];
            const sideKey = isAttacker ? 'attacker' : 'defender';
            const nowMs = Date.now();
            const add = (
                name: string,
                effect: string,
                famous: boolean,
                skillType: SkillTagKind = 'other'
            ) => {
                const spentAt = this.skillSpentAt.get(`${sideKey}-${name}`);
                const spent = spentAt !== undefined && nowMs - spentAt >= 600;
                items.push({ name, effect, famous, skillType, spent });
            };

            const fmtMult = (m: number): string => {
                if (!m || isNaN(m)) return '1.0';
                const rounded = Math.round(m * 100) / 100;
                if (Number.isInteger(rounded)) return rounded.toFixed(1);
                if (Math.round(rounded * 10) === rounded * 10) return rounded.toFixed(1);
                return rounded.toFixed(2);
            };

            const addPlayerRank = () => {
                const rankName = (unit as { playerHostRankName?: string | null } | null)?.playerHostRankName
                    ?? (unit as { getEntity?: () => any } | null)?.getEntity?.()?.playerHostRankName;
                if (rankName) {
                    const mult = (unit as { playerHostPowerMult?: number | null } | null)?.playerHostPowerMult
                        ?? (unit as { getEntity?: () => any } | null)?.getEntity?.()?.playerHostPowerMult;
                    const val = (mult && mult > 0) ? mult : 1.0;
                    add(rankName, `战力×${fmtMult(val)}`, true, 'player_rank');
                }
            };

            const addElite = () => {
                const legionMult = getEliteCombatMultiplier(unit);
                if (Math.abs(legionMult - 1) > 0.001) {
                    add(getLegionEliteBadgeName(unit), `战力×${fmtMult(legionMult)}`, true, 'elite');
                }
            };

            const addAptitude = () => {
                if (!unit.generalId) return;
                const profile = getGeneralProfile(unit.generalId);
                if (!profile?.aptitude) return;
                const myUnits = this.getUnitsForSide(sideKey);
                const oppUnits = this.getOpponentUnitsFor(sideKey);
                const bf = this.boundRegionalBattleField;
                const cachedMyTroops = isAttacker ? bf?.getCachedAttackerTroops() : bf?.getCachedDefenderTroops();
                const cachedOppTroops = isAttacker ? bf?.getCachedDefenderTroops() : bf?.getCachedAttackerTroops();
                const aptMult = getAptitudePowerMult(myUnits, oppUnits, unit, cachedMyTroops, cachedOppTroops);
                const label = resolveAptitudeTagLabel(profile.aptitude, aptMult);
                if (label) add(label, `战力×${fmtMult(aptMult)}`, false, 'aptitude');
            };

            // 名将光环标签已按主人要求删除（不再在顶部标签栏展示「威震华夏」等卡片，名将加成仍保留于战力总×八环计算与悬停明细中）

            const addStyle = () => {
                if (!unit.generalId) return;
                const profile = getGeneralProfile(unit.generalId);
                if (!profile?.attackStyle) return;
                const styleMult = getAttackStylePowerMult(unit, isAttacker);
                const label = resolveAttackStyleTagLabel(profile.attackStyle, isAttacker);
                if (label) add(label, `战力×${fmtMult(styleMult)}`, false, 'style');
            };

            // 词语标签严格对应八环战力中的 6 个乘区（2026-10-18 已去除文化环）：
            // 1. 玩家官阶 (addPlayerRank)
            // 2. 精锐部队 (addElite)
            // 3. 三势适性 (addAptitude)
            // 4. 攻防风格 (addStyle)
            // 5. 战局运气 (addLuck)
            // 6. 战术技能 (addSkills)
            // （名将光环为底层特权乘区不占词、据点地利属于场地属性走下方乘区链、兵力走血槽）

            const addLuck = () => {
                const fateLuck = isAttacker
                    ? (this.boundRegionalBattleField?.getAttackerCurrentFateLuck() ?? 1)
                    : (this.boundRegionalBattleField?.getDefenderCurrentFateLuck() ?? 1);
                const label = resolveLuckTagLabel(fateLuck);
                if (label) add(label, `战力×${fmtMult(fateLuck)}`, false, 'luck');
            };

            const addSkills = () => {
                if (unit.generalId) {
                    const bf = this.boundRegionalBattleField;
                    const cachedMyTroops = isAttacker ? bf?.getCachedAttackerTroops() : bf?.getCachedDefenderTroops();
                    const cachedOppTroops = isAttacker ? bf?.getCachedDefenderTroops() : bf?.getCachedAttackerTroops();
                    const myUnits = this.getUnitsForSide(sideKey);
                    const oppUnits = this.getOpponentUnitsFor(sideKey);
                    const battleType = bf?.type ?? this.currentBattleType;
                    const terrain = this.getBattleTerrainForUi();
                    const oppCommander = isAttacker ? bf?.getDefenderCommander() : bf?.getAttackerCommander();
                    const tacMult = getOpeningTacticalPowerMultiplier(
                        myUnits, oppUnits, isAttacker, { battleType, terrain }, unit,
                        oppCommander,
                        cachedMyTroops, cachedOppTroops,
                    );
                    for (const tag of getGeneralSkillDisplayTags(unit)) {
                        add(tag.name, `战力×${fmtMult(tacMult)}`, tag.isFamous, tag.skillType);
                    }
                }
            };

            if (isAttacker) {
                // 攻击方（6个词语标签）：玩家官阶 -> 精锐 -> 适性 -> 风格 -> 运气 -> 技能
                addPlayerRank();
                addElite();
                addAptitude();
                addStyle();
                addLuck();
                addSkills();
            } else {
                // 防守方（6个词语标签）：技能 -> 运气 -> 风格 -> 适性 -> 精锐 -> 玩家官阶
                addSkills();
                addLuck();
                addStyle();
                addAptitude();
                addElite();
                addPlayerRank();
            }

            const sig = `${isAttacker ? 'A' : 'D'}|` + items.map((it) => `${it.name}\x1f${it.effect}\x1f${it.famous ? 1 : 0}\x1f${it.skillType}\x1f${it.spent ? 1 : 0}`).join('\x1e');
            if (box.dataset.sig === sig) return;
            box.dataset.sig = sig;
            box.innerHTML = '';
            for (const it of items) {
                const el = createSkillTag(it.name, it.effect, it.famous, isAttacker, it.skillType);
                if (it.spent) el.classList.add('skill-tag-spent');
                box.appendChild(el);
            }
        };
        renderSide(this.sideElement('attacker', this.leftSkillsBox, this.rightSkillsBox), attacker, true);
        renderSide(this.sideElement('defender', this.leftSkillsBox, this.rightSkillsBox), defender, false);
    }

    /** 本侧全体援军（wave≥1）的兵力加权合兵 luck；无援军返回 null。
     * buildWaveGroupedSideName 中按单位粒度显示「得助/掣肘」标签（紧跟援军名后）。
     */
    private getSideReinforcementJoinLuck(side: 'attacker' | 'defender'): number | null {
        const bf = this.boundRegionalBattleField;
        if (!bf || bf.isOver) return null;
        const units = side === 'attacker' ? bf.getAttackerUnits() : bf.getDefenderUnits();
        let weighted = 0;
        let weight = 0;
        for (const u of units) {
            if (u.isDestroyed || u.troops <= 0) continue;
            const luck = bf.getReinforcementJoinLuck(u.id);
            if (luck === null) continue;
            const w = Math.max(1, u.troops);
            weighted += luck * w;
            weight += w;
        }
        if (weight <= 0) return null;
        return weighted / weight;
    }

    private getBattleTerrainForUi(): LandTerrainKind | null {
        if (!this.boundRegionalBattleField) return null;
        const units = [
            ...this.boundRegionalBattleField.getAttackerUnits(),
            ...this.boundRegionalBattleField.getDefenderUnits(),
        ];
        return getBattleTerrainKind(units, this.boundRegionalBattleField.type);
    }

    /**
     * 面板主将唯一入口（2026-07-31 主人定：援军是后来的，只显示初始的）。
     *
     * 读引擎开战时锁定的指挥官——引擎结算也只认这个单位
     * （`getOpeningTacticalPowerMultiplier` → `findEligibleGeneralUnit(units, commander)`），
     * 所以立绘 / 名牌 / 技能条 / 系数链 / 六计角标必须全走这里，否则面板会
     * 「用甲的脸配乙的数字」：观众看到的将和实际决定胜负的将不是同一个人。
     *
     * 曾经的三套口径（已废）：
     *   ① `pickGeneralDisplayUnit` —— 立绘/名牌，实时挑，援军编入时被 syncRegionalParticipants 换掉；
     *   ② `getPrimaryBattler` —— 技能条，另一套评分 + 摄像机跟随覆盖，同一批单位都可能挑出不同的将；
     *   ③ 本函数 —— 系数链。
     * 无战场 / 指挥官未锁定时才退回实时挑选。
     */

    private resolvePowerBadgeUnit(fallback: IBattleUnit, side: 'attacker' | 'defender'): IBattleUnit {
        const bf = this.boundRegionalBattleField;
        if (bf) {
            const cmd = side === 'attacker' ? bf.getAttackerCommander() : bf.getDefenderCommander();
            // [2026-08-06] 必须校验：city 的 generalId 是动态 getter，城防将被 reconcile 剥离后
            // 锁着的指挥官会当场变无将。空壳指挥官照单全收 → 整侧技能卡/角标/三势适性全空
            // （实机：阿尔及尔攻防战守方只剩文化卡）。BattleField 侧已有 replaceCommanderIfInvalidated
            // 兜底，这里是第二道闸，两处都留着。
            if (cmd && canUnitUseGeneralSkills(cmd)) return cmd;
        }
        // 无战场 / 指挥官未锁定或已失效 → 退回到当前最优将
        return pickSideSkillGeneralUnit(this.getUnitsForSide(side)) ?? fallback;
    }

    private renderEightRingBadges(
        unit: IBattleUnit,
        opponent: IBattleUnit | null,
        side: 'attacker' | 'defender',
    ): { totalMult: number; totalTitle: string } {
        unit = this.resolvePowerBadgeUnit(unit, side);
        const battleType = this.boundRegionalBattleField?.type ?? this.currentBattleType;
        const terrain = this.getBattleTerrainForUi();
        const myUnits = this.getUnitsForSide(side);
        const oppUnits = this.getOpponentUnitsFor(side);
        const bf = this.boundRegionalBattleField;
        const cachedMyTroops = side === 'attacker' ? bf?.getCachedAttackerTroops() : bf?.getCachedDefenderTroops();
        const cachedOppTroops = side === 'attacker' ? bf?.getCachedDefenderTroops() : bf?.getCachedAttackerTroops();

        // ========== 只算各环数值（总×徽章 + title 悬停明细）；不再拼名/城/技 徽章（08-06 用户否决挂载，规则无此三枚） ==========
        const famousMult = getFamousGeneralMult(unit);

        const passMult = getPassGarrisonCombatMultiplier(unit);
        const regionMult = getWonderCityCombatMultiplier(unit);

        // 🔴 [2026-09-17 主人定] 名城 = 有特殊建筑（CITY_WONDER/EXTRA）的据点；据点环 = max(关隘, 名城)。
        // 🔴 [2026-10-18] 66文化特性全面转为战略地图特性，文化环移出战术战力系统，恢复纯正「战斗八环」。

        let tacChar = '技';
        if (unit.generalId) {
            // 与中央六计角标同源：只表「本方出的哪一计」，不认夺来技（见 updateCenterSixSetBadges 内同款注释）
            const skillId = getOwnSixSetSkillId(unit);
            const entry = skillId ? resolveGeneralTacticalEntry(skillId) : null;
            if (entry) {
                const cls = EFFECT_TO_SIX_SET[entry.baseEffect] as TacticalSixSet;
                const TAC_MAP: Record<TacticalSixSet, string> = {
                    gongzhan: '攻', shengzhan: '胜', dizhan: '敌',
                    hunzhan: '混', bingzhan: '并', baizhan: '败',
                };
                if (cls && TAC_MAP[cls]) tacChar = TAC_MAP[cls];
            }
        }
        const tacMult = getOpeningTacticalPowerMultiplier(
            myUnits, oppUnits, side === 'attacker', { battleType, terrain }, unit,
            side === 'attacker' ? bf?.getDefenderCommander() : bf?.getAttackerCommander(),
            cachedMyTroops, cachedOppTroops,
        );
        const legionMult = getEliteCombatMultiplier(unit);

        // ========== 其余五环：只算数值，不在此拼徽章 ==========
        let aptChar = '势';
        if (unit.generalId) {
            const profile = getGeneralProfile(unit.generalId);
            if (profile?.aptitude) {
                const APT_MAP: Record<string, string> = { create: '造', leverage: '借', reverse: '逆' };
                if (APT_MAP[profile.aptitude]) aptChar = APT_MAP[profile.aptitude];
            }
        }
        const aptMult = getAptitudePowerMult(myUnits, oppUnits, unit, cachedMyTroops, cachedOppTroops);
        const styleChar = side === 'attacker' ? '攻' : '防';
        const styleMult = getAttackStylePowerMult(unit, side === 'attacker');
        const fateLuck = side === 'attacker'
            ? (this.boundRegionalBattleField?.getAttackerCurrentFateLuck() ?? 1)
            : (this.boundRegionalBattleField?.getDefenderCurrentFateLuck() ?? 1);

        // [2026-08-06 修] 总× 为固定乘区连乘，**不含合兵 luck**（引擎胜负判定 per-unit 加权，
        // 合兵信息由第三行「得/掣×」徽章承载；此前把指挥官单位的 joinLuck 乘进整侧总×，与引擎口径不一致）。

        const playerMult = (unit as { playerHostPowerMult?: number | null } | null)?.playerHostPowerMult
            ?? (unit as { getEntity?: () => any } | null)?.getEntity?.()?.playerHostPowerMult ?? 1;

        // [2026-08-06 撤回] multSpan 挂载已被用户否决（名×/城×/技× 不在规则设计内）——
        // topChain 生成逻辑整段删除；各环只算数值供 totalMult / title 悬停明细使用。
        const allDetail = [
            { label: '名将光环', shortName: '名', val: famousMult },
            { label: '据点城池', shortName: '城', val: Math.max(passMult, regionMult) },
            { label: '战术技能', shortName: tacChar, val: tacMult },
            { label: '精锐部队', shortName: '军', val: legionMult },
            { label: '三势适性', shortName: aptChar, val: aptMult },
            { label: '攻防风格', shortName: styleChar, val: styleMult },
            { label: '命运运气', shortName: '运', val: fateLuck },
            { label: '玩家官阶', shortName: '阶', val: playerMult },
        ].filter(f => Math.abs(f.val - 1) > 0.001);

        // 🔴 [2026-09-17 主人定] 据点环 = max(关隘, 名城)；名城 = 有特殊建筑（CITY_WONDER/EXTRA）的据点。
        const siteMult = Math.max(passMult, regionMult);
        const totalMult = famousMult * siteMult * tacMult * legionMult * aptMult * styleMult * fateLuck * playerMult;
        const fmtTotalStr = String(parseFloat(totalMult.toFixed(2)));

        const totalTitle = `综合战力加成（八环连乘）：×${fmtTotalStr}\n` + (allDetail.length > 0
            ? allDetail.map((f) => `• ${f.label}(${f.shortName})：×${parseFloat(f.val.toFixed(2))}`).join('\n')
            : '• 无额外增减益（均势 1.00）');

        return { totalMult, totalTitle };
    }

    /** 返回当前战场中指定 side 自己的单位数组（= 对手的对手；与 getOpponentUnitsFor 同源） */
    private getUnitsForSide(side: 'attacker' | 'defender'): IBattleUnit[] {
        return this.getOpponentUnitsFor(side === 'attacker' ? 'defender' : 'attacker');
    }

    /** 返回当前战场中指定 side 的对手单位数组（用于压制减益读取） */
    private getOpponentUnitsFor(side: 'attacker' | 'defender'): IBattleUnit[] {
        const opponentSide = side === 'attacker' ? 'defender' : 'attacker';
        if (this.boundRegionalBattleField && !this.boundRegionalBattleField.isOver) {
            return opponentSide === 'attacker'
                ? this.boundRegionalBattleField.getAttackerUnits()
                : this.boundRegionalBattleField.getDefenderUnits();
        }
        if (this.currentRegionalUnits) {
            return opponentSide === 'attacker'
                ? this.currentRegionalUnits.attackers
                : this.currentRegionalUnits.defenders;
        }
        return [];
    }

    /** 援军信息容器（替代原侧栏小血条） */
    private applySideLabelStyle(el: HTMLDivElement, side: 'attacker' | 'defender'): void {
        const isAtt = side === 'attacker';
        el.style.cssText = `
            font-family: 'Noto Serif SC', serif;
            font-size: ${uiPx(T.sideBar.labelSize)};
            font-weight: 900;
            letter-spacing: ${uiPx(1)};
            line-height: 1.25;
            text-shadow: 0 2px 8px rgba(0,0,0,0.9);
            white-space: nowrap;
        `;
        el.dataset.side = side;
        el.style.color = isAtt ? T.colors.attackerName : T.colors.defenderName;
    }

    /**
     * 渲染「范阳军团: 1.78万」式侧栏标签（仅更新文本，不改 DOM 结构）。
     * [2026-06-12 美化] 数字与地图标签统一为「万」制：≥1 万显示两位小数（战斗中百位变动可见），
     * <1 万保留整数。弃用 en-US 千分位逗号（同屏两套数字格式）。
     */
    private renderSideLabel(side: 'attacker' | 'defender', name: string, regularTroops: number, totalTroops?: number, fieldTroops?: number): void {
        const nameEl = this.sideElement(side, this.leftSideNameSpan, this.rightSideNameSpan);
        const barTroopsBadge = this.sideElement(side, this.leftBarTroopsBadge, this.rightBarTroopsBadge);
        const isLeft = this.isSideOnLeft(side);
        const t = Math.max(0, Math.floor(regularTroops));
        const troopStr = t >= 10000 ? `${(t / 10000).toFixed(2)}万` : `${t}`;
        const sideSig = `${isLeft ? 'L' : 'R'}|${name}|${troopStr}`;
        if (nameEl.dataset.sig !== sideSig) {
            nameEl.dataset.sig = sideSig;
            const troopPadding = uiPx(7);
            const labelSig = `${isLeft}|${troopPadding}|${name}`;
            const troopWrapper = isLeft ? nameEl.lastElementChild : nameEl.firstElementChild;
            const troopText = troopWrapper?.firstElementChild?.firstChild;
            if (this.scene13LayoutOn && nameEl.dataset.scene13Label === labelSig && troopText instanceof Text) {
                troopText.data = troopStr;
            } else {
                if (this.scene13LayoutOn) nameEl.dataset.scene13Label = labelSig;
                else delete nameEl.dataset.scene13Label;
                const nameHtml = `<span style="white-space: nowrap; color: #f6eedc; text-shadow: 0 1px 4px rgba(0,0,0,0.95);">${name}</span>`;
                const troopHtml = `<span style="display: inline-block; padding: 1px ${troopPadding}; border-radius: 3px; background: linear-gradient(180deg, rgba(255, 215, 0, 0.2) 0%, rgba(180, 125, 20, 0.14) 100%); border: 1px solid rgba(255, 215, 0, 0.45); font-weight: 800; font-size: 0.92em; color: #ffe47a; font-variant-numeric: tabular-nums; letter-spacing: 0.03em; white-space: nowrap; box-shadow: 0 1px 4px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.15);">${troopStr}</span>`;
                nameEl.innerHTML = isLeft
                    ? `${nameHtml}<span style="margin-left: 8px;">${troopHtml}</span>`
                    : `<span style="margin-right: 8px;">${troopHtml}</span>${nameHtml}`;
            }
        }

        if (barTroopsBadge) {
            const tot = Math.max(0, Math.floor(totalTroops ?? regularTroops));
            const wan = (v: number): string => v >= 10000 ? `${(v / 10000).toFixed(2)}万` : `${v}`;
            const onField = fieldTroops === undefined ? null : Math.max(0, Math.floor(fieldTroops));
            const totStr = onField === null ? wan(tot) : `场上 ${wan(onField)} · 共 ${wan(tot)}`;
            const totSig = `${side}|${totStr}|${tot}`;
            if (barTroopsBadge.dataset.sig !== totSig) {
                barTroopsBadge.dataset.sig = totSig;
                if (barTroopsBadge.textContent !== totStr) barTroopsBadge.textContent = totStr;
                barTroopsBadge.title = `${side === 'attacker' ? '攻方' : '守方'}全军总兵力：${tot} 人（含各路援军）${onField === null ? '' : `，场上 ${onField} 人`}`;
                barTroopsBadge.style.display = 'inline-block';
            }
        }
    }

    private resolveFactionLabel(factionId: string | null): string {
        // 🔴 [2026-10-24 主人「叛军和义军完全是两回事」] 势力名一律取真实登记名：
        //   叛军 panshu 取「叛军」；旧代码曾把查不到的势力一律写成「叛军」，是错的。
        //   （旧 panjun「起义」占位势力已于 2026-10-25 删除，不存在「起义」这个势力。）
        const fm = (window as any).game?.factionManager;
        const name = factionId ? fm?.getFactionName(factionId) : '';
        return name || (factionId ? factionId : '叛军');
    }

    private updateFactionDisplay(): void {
        this.applyFactionName(this.attackerDisplayFactionId ?? this.attackerFactionId, this.sideElement('attacker', this.leftFactionNameSpan, this.rightFactionNameSpan));
        this.applyFactionName(this.defenderDisplayFactionId ?? this.defenderFactionId, this.sideElement('defender', this.leftFactionNameSpan, this.rightFactionNameSpan));
    }

    /** 战斗 HUD 叠在深色地图上：势力名一律浅色字，不用旗面色（浅旗会变黑字看不见） */
    private applyFactionName(factionId: string | null, nameSpan: HTMLSpanElement): void {
        const label = this.resolveFactionLabel(factionId);
        if (nameSpan.dataset.sig === label) return;
        nameSpan.dataset.sig = label;
        nameSpan.textContent = label;
        nameSpan.style.color = '#fff6dc';
        nameSpan.style.textShadow = '0 0 4px rgba(0,0,0,0.98), 0 2px 8px rgba(0,0,0,0.9), 0 0 10px rgba(255, 215, 110, 0.22)';
    }

    // --- INTERACTION ---

    private setupPortraitInteraction(img: HTMLImageElement, _isLeft: boolean) {
        img.style.cursor = 'default';
        img.style.pointerEvents = 'none';

        img.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            if (!this.correctorOpen || !this.currentBattleKey) return;
            const side: 'attacker' | 'defender' = img === this.leftPortrait
                ? (this.scene13SidesFlipped ? 'defender' : 'attacker')
                : (this.scene13SidesFlipped ? 'attacker' : 'defender');
            this.toggleMirror(side);
        });
    }

    private createPortraitFrame(): HTMLDivElement {
        const frame = document.createElement('div');
        frame.style.cssText = `
            width: ${uiPx(T.portraitSlotWidth)};
            height: ${uiPx(620)};
            position: absolute;
            bottom: ${uiPx(T.portraitBottom)};
            overflow: visible;
            pointer-events: auto;
            z-index: ${T.zIndex.portrait};
            transition: opacity 0.3s ease;
        `;
        return frame;
    }

    private createPortraitFacingWrap(side: 'left' | 'right'): HTMLDivElement {
        const wrap = document.createElement('div');
        const edge = side === 'left' ? 'left' : 'right';

        wrap.style.cssText = `
            position: absolute;
            bottom: 0;
            ${edge}: ${uiPx(-T.portraitImageOffset)};
            height: 100%;
            display: flex;
            align-items: flex-end;
            ${side === 'left' ? 'justify-content: flex-end;' : 'justify-content: flex-start;'}
            transform-origin: center bottom;
            pointer-events: none;
            filter: drop-shadow(0 20px 30px rgba(0,0,0,0.8));
            z-index: 2;
        `;
        return wrap;
    }

    private createPortraitImage(): HTMLImageElement {
        // 给立绘本体叠一层更轻的边缘渐隐（弱于外层框架裁剪渐隐），
        // 让人物与框架融合更自然，但不抢 UI 框架主效果。
        const innerFade = Math.max(1.5, Math.min(4.5, T.portraitEdgeFade * 0.35));
        const innerHorizontal =
            `linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,1) ${innerFade}%, rgba(0,0,0,1) calc(100% - ${innerFade}%), rgba(0,0,0,0) 100%)`;
        const innerVertical =
            `linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,1) ${innerFade}%, rgba(0,0,0,1) calc(100% - ${innerFade}%), rgba(0,0,0,0) 100%)`;
        const innerMask = `${innerHorizontal}, ${innerVertical}`;
        const img = document.createElement('img');
        img.decoding = 'sync';   // 大图默认异步解码，重画时可能先空一帧，看着像闪
        img.style.cssText = `
            width: auto;
            height: 100%;
            display: block;
            pointer-events: auto;
            -webkit-mask-image: ${innerMask};
            mask-image: ${innerMask};
            -webkit-mask-composite: source-in;
            mask-composite: intersect;
            -webkit-mask-repeat: no-repeat;
            mask-repeat: no-repeat;
        `;
        return img;
    }

    /** 立绘裁剪框：固定尺寸 + 四缘渐隐 + overflow 裁切。
     *  渐隐做在此框上（不随 F2 缩放），img 在框内缩放/平移，超框部分被柔化裁掉。 */
    private createPortraitClip(): HTMLDivElement {
        const f = T.portraitEdgeFade;
        const horizontal = `linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,1) ${f}%, rgba(0,0,0,1) calc(100% - ${f}%), rgba(0,0,0,0) 100%)`;
        const vertical = `linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,1) ${f}%, rgba(0,0,0,1) calc(100% - ${f}%), rgba(0,0,0,0) 100%)`;
        const mask = `${horizontal}, ${vertical}`;
        const clip = document.createElement('div');
        clip.style.cssText = `
            height: ${uiPx(550)};
            display: inline-block;
            overflow: hidden;
            -webkit-mask-image: ${mask};
            mask-image: ${mask};
            -webkit-mask-composite: source-in;
            mask-composite: intersect;
            -webkit-mask-repeat: no-repeat;
            mask-repeat: no-repeat;
        `;
        return clip;
    }

    /** 椭圆径向渐变：中心深、四边 rgba(...,0) 透出地图 */
    private buildCenterBackdropBackground(): string {
        const ex = T.centerFadeEllipseX;
        const ey = T.centerFadeEllipseY;
        const s0 = T.centerFadeStopInner;
        const sm = T.centerFadeStopMid;
        const so = T.centerFadeStopOuter;
        return `
            linear-gradient(180deg, rgba(212, 168, 72, 0.08) 0%, rgba(16, 13, 10, 0.45) 14%, rgba(8, 7, 10, 0.82) 100%),
            radial-gradient(
                ellipse ${ex}% ${ey}% at 50% 54%,
                rgba(16, 13, 10, 0.98) ${s0}%,
                rgba(12, 11, 14, 0.93) ${sm * 0.55}%,
                rgba(10, 10, 14, 0.78) ${sm}%,
                rgba(10, 10, 14, 0.36) ${so}%,
                rgba(8, 8, 12, 0) 100%)
        `;
    }

    private playPortraitEntrance(): void {
        this.leftPortraitFrame.style.animation = 'none';
        this.rightPortraitFrame.style.animation = 'none';
        // 蓄力收缩状态复位（换场重新蓄力；清上一场残留的内联缩放与 --pre-scale）
        for (const side of ['attacker', 'defender'] as const) {
            this.portraitWind[side] = { driving: false, pulsed: false, scale: 1 };
        }
        for (const frame of [this.leftPortraitFrame, this.rightPortraitFrame]) {
            frame.style.transform = '';
            frame.style.removeProperty('--pre-scale');
        }
    }

    /**
     * 蓄力收缩逐帧驱动（updateStats 每帧调）：
     * 仅当该侧存在可放技将领（pickSideSkillGeneralUnit，与保底亮相同判据）才收缩，
     * 从滑入结束(0.7s)即刻开始，随游戏内 elapsed 缓缩至 0.90，相持阈值处缩到底。
     * 无将侧保持 1.0（对称铁律）；脉冲放完（pulsed）不再二次收缩。
     */
    /**
     * 蓄力收缩逐帧驱动：
     * [2026-08-19 主人指令] 关闭立绘缩小效果，战斗中立绘全程稳固保持常态 scale(1.0)。
     */
    private updatePortraitWinddown(): void {
        return;
    }

    /** 复位上一场的败方褪灰与技能脉冲状态（仅真正换场时清，同场 UI 刷新保留去重） */
    private resetBattleOverlays(battleField?: BattleField | null, forceReflow = true): void {
        for (const img of [this.leftPortrait, this.rightPortrait]) {
            img.style.transition = '';
            img.style.filter = '';
        }
        // 同场刷新（援军编入等）不清技能去重集/已燃表，防止脉冲重复、已燃态丢失
        if (!battleField || this.boundRegionalBattleField !== battleField) {
            this.skillPulseShownKeys.clear();
            this.skillSpentAt.clear();
            // [2026-07-18] 第三幕锚点仅换场清：镜头切进一场已过 80% 的战斗时，
            // 若沿用上一场锚点，崩溃/断崖方向可能画反（进度<80% 的自愈清零覆盖不到这条路径）
            this.collapseStartAttPct = null;
            this.smoothedStalematePct = 50;
            // 「开局标尺在中间」：无缓动地归位到 50%，下一帧写入兵力比时才靠 0.45s 缓动滑进去。
            // 不归位的话新场会从上一场的收尾位置（可能是 100%）起步。
            this.attackerBar.style.transition = 'none';
            this.clashEffect.style.transition = 'none';
            this.leftBarTroopsBadge.style.transition = 'none';
            this.rightBarTroopsBadge.style.transition = 'none';
            this.attackerBar.style.width = '50%';
            this.clashEffect.style.left = 'calc(50% - 8px)';
            this.leftBarTroopsBadge.style.right = `clamp(${uiPx(84)}, calc(50% + ${uiPx(20)}), calc(100% - ${uiPx(68)}))`;
            this.rightBarTroopsBadge.style.left = `clamp(${uiPx(84)}, calc(50% + ${uiPx(20)}), calc(100% - ${uiPx(68)}))`;
            // 🔴 [2026-12-02 主人报「战术结束切回战略有时会卡」] 收起面板（hide）不必回流：战略地图刚解除隐藏，
            //    这一读会把整页提前排版一遍（实测 40ms）；下次 show 进场还会再调本函数并回流。
            if (forceReflow) void this.attackerBar.offsetWidth; // 强制回流，让归位与随后的缓动分成两帧
        }
        // P0 终态复位：恢复拉锯条/交界/兵力牌同频 0.45s 缓动与呼吸、标题动画
        this.outcomeLocked = false;
        this.barWrittenPct = NaN;
        this.attackerBar.style.transition = 'width 0.45s cubic-bezier(0.16, 1, 0.3, 1)';
        this.clashEffect.style.transition = 'left 0.45s cubic-bezier(0.16, 1, 0.3, 1)';
        this.leftBarTroopsBadge.style.transition = 'right 0.45s cubic-bezier(0.16, 1, 0.3, 1)';
        this.rightBarTroopsBadge.style.transition = 'left 0.45s cubic-bezier(0.16, 1, 0.3, 1)';
        this.clashEffect.style.animation = 'clash-pulse 1.2s infinite ease-in-out';
        this.battleTitle.style.animation = '';
        this.skillPulseLastAt = 0;
        this.skillCutInBusyUntil = 0;
        this.skillBurstSfxPlayed = false;
        for (const t of this.skillPulseTimers) window.clearTimeout(t);
        this.skillPulseTimers.length = 0;
    }

    /** 胜负揭晓·定格一拍（2026-07-18 主人定 P0）：
     *  ① 拉锯条 0.2s 快速撞底（不等 updateStats 的 0.55s 缓滑与 98% 钳制）
     *  ② 交界爆闪 → 交还呼吸
     *  ③ 标题改写「XX 勝」并从 1.35 倍弹出；败方立绘缓缓褪灰 */
    private showBattleOutcome(winnerFactionId: string | null): void {
        if (!winnerFactionId) return;
        this.outcomeLocked = true;
        if (winnerFactionId === 'draw') {
            this.battleTitle.style.background = 'none';
            this.battleTitle.innerHTML = `<span class="combat-title-text" style="display:inline-block;color:transparent;background:linear-gradient(180deg,#fffbe0 0%,#ffdf73 35%,#d4951a 65%,#8f5a0a 100%);-webkit-background-clip:text;background-clip:text;letter-spacing:inherit;font-weight:900;">戰 平</span>`;
            this.battleTitle.style.animation = 'none';
            void this.battleTitle.offsetWidth;
            this.battleTitle.style.animation = 'outcome-title-pop 0.5s cubic-bezier(0.22, 1, 0.36, 1) both';
            return;
        }
        // ① 拉锯条撞底
        const attackerWon = winnerFactionId === this.attackerFactionId;
        const finalPct = this.scene13SidesFlipped
            ? (attackerWon ? 0 : 100)
            : (attackerWon ? 100 : 0);
        const slam = '0.2s cubic-bezier(0.55, 0, 0.9, 0.4)';
        this.attackerBar.style.transition = `width ${slam}`;
        this.clashEffect.style.transition = `left ${slam}`;
        this.leftBarTroopsBadge.style.transition = `right ${slam}`;
        this.rightBarTroopsBadge.style.transition = `left ${slam}`;
        this.attackerBar.style.width = `${finalPct}%`;
        this.clashEffect.style.left = `calc(${finalPct}% - 8px)`;
        this.leftBarTroopsBadge.style.right = `clamp(${uiPx(84)}, calc(${100 - finalPct}% + ${uiPx(20)}), calc(100% - ${uiPx(68)}))`;
        this.rightBarTroopsBadge.style.left = `clamp(${uiPx(84)}, calc(${finalPct}% + ${uiPx(20)}), calc(100% - ${uiPx(68)}))`;
        // ② 交界爆闪：撞底同刻起闪，0.6s 后交还呼吸循环
        this.clashEffect.style.animation = 'clash-burst-flash 0.6s ease-out';
        window.setTimeout(() => {
            this.clashEffect.style.animation = 'clash-pulse 1.2s infinite ease-in-out';
        }, 600);
        // ③ 「XX 勝」弹出
        // 🔴 [2026-10-26] 胜方势力名取显示势力：经典战同势力占位 panshu 时不许弹出「叛军 勝」。
        const winnerDisplayFactionId = winnerFactionId === this.attackerFactionId
            ? (this.attackerDisplayFactionId ?? winnerFactionId)
            : (this.defenderDisplayFactionId ?? winnerFactionId);
        const name = (window as any).game?.cityManager?.getFactionName?.(winnerDisplayFactionId) ?? '';
        if (name && name !== '未知势力') {
            this.battleTitle.style.background = 'none';
            this.battleTitle.innerHTML = `<span class="combat-title-text" style="display:inline-block;color:transparent;background:linear-gradient(180deg,#fffbe0 0%,#ffdf73 35%,#d4951a 65%,#8f5a0a 100%);-webkit-background-clip:text;background-clip:text;letter-spacing:inherit;font-weight:900;">${name} 勝</span>`;
            this.battleTitle.style.animation = 'none';
            void this.battleTitle.offsetWidth;
            this.battleTitle.style.animation = 'outcome-title-pop 0.5s cubic-bezier(0.22, 1, 0.36, 1) both';
        }
        // 败方立绘缓缓褪灰（只动 filter，不碰调校 transform；下场开战时复位）
        let loserImg: HTMLImageElement | null = null;
        if (winnerFactionId === this.attackerFactionId) {
            loserImg = this.sideElement('defender', this.leftPortrait, this.rightPortrait);
        } else if (winnerFactionId === this.defenderFactionId) {
            loserImg = this.sideElement('attacker', this.leftPortrait, this.rightPortrait);
        }
        if (loserImg) {
            loserImg.style.transition = 'filter 1.6s ease';
            loserImg.style.filter = 'grayscale(0.9) brightness(0.8)';
        }
        // 不在此清空 skillPulseTimers：相持段错开中的后手脉冲须播完；run() 内 isOver 挡逆局/致死技即可
    }

    // --- LOGIC ---

    public show(battle: Battle) {
        const followedId = this.followedArmy?.id;
        this.scene13SidesFlipped = this.scene13LockedFlip ?? (!!followedId && battle.defender.id === followedId);
        this.applyBattleBarOrientation();
        this.currentBattle = battle;
        this.currentRegionalUnits = null;
        this.boundRegionalBattleField = null;
        this.currentBattleType = battle.type;
        this.isVisible = true;
        this.container.classList.add('is-battle-visible');
        if (this.exitBattleBtn && !this.scene13LayoutOn) this.exitBattleBtn.style.display = 'block';
        this.refreshCorrectorDataOnBattleOpen();
        this.resetBattleOverlays();
        this.attackerFactionId = battle.attacker.factionId;
        this.defenderFactionId = battle.defender.factionId;
        this.attackerDisplayFactionId = this.displayFactionId(battle.attacker.factionId, battle.attacker.generalId);
        this.defenderDisplayFactionId = this.displayFactionId(battle.defender.factionId, battle.defender.generalId);
        this.updateMultiplierBadges(battle.attacker, battle.defender);
        this.updateSkillBadges(battle.attacker, battle.defender);
        const rawTitle = (battle as any).title ?? (battle as any).customTitle ?? '正在交战';
        this.updateInfo(battle.attacker, battle.defender, rawTitle, '');
        this.isCollapsed = false;
        this.updateCollapseState(true);
        this.container.style.animation = 'panel-entrance 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards';
        this.leftPortraitFrame.style.display = 'block';
        this.rightPortraitFrame.style.display = 'block';
        this.container.classList.add('has-left-portrait');
        this.container.classList.add('has-right-portrait');
        this.playPortraitEntrance();
    }

    public showRegional(
        attackers: IBattleUnit[],
        defenders: IBattleUnit[],
        attackerPortrait?: string,
        defenderPortrait?: string,
        title?: string,
        description?: string,
        isNarrative?: boolean,
        battleDurationGameSec: number = 17,
        timeScale: number = 1,
        battleField?: BattleField
    ) {
        if (attackers.length === 0 || defenders.length === 0) return;

        const followedId = this.followedArmy?.id;
        // 🔴 [2026-10-27 主人报「攻方从右边来，立绘还在左边」] 开战钩子先启动战术战（已按两军站位定好左右），
        //    紧接着又调本函数；这里不许再按跟拍军团把左右改回去。
        this.scene13SidesFlipped = this.scene13LockedFlip
            ?? (!!followedId && defenders.some(u => u.id === followedId || (u as any).armyId === followedId));
        this.applyBattleBarOrientation();

        this.clearRegionalTimers();
        this.resetBattleOverlays(battleField);

        this.currentBattle = null;
        this.currentRegionalUnits = { attackers, defenders };
        this.boundRegionalBattleField = battleField ?? null;
        if (this.exitBattleBtn && !this.scene13LayoutOn) this.exitBattleBtn.style.display = 'block';
        this.currentBattleType = battleField?.type;
        this.lastTimeScale = Math.max(0.1, timeScale);
        this.isVisible = true;
        this.container.classList.add('is-battle-visible');
        this.refreshCorrectorDataOnBattleOpen();

        if (this.boundRegionalBattleField) {
            this.refreshRegionalSafetyDeadline();
            if (!this.scene13LayoutOn) {
                this.boundRegionalBattleField.tryReleaseStalemateSkillUi();
            }
        } else {
            const wallMs = Math.max(3500, (battleDurationGameSec / this.lastTimeScale) * 1000);
            this.regionalSafetyDeadline = performance.now() + wallMs + CombatUI.REGIONAL_TAIL_MS;
        }

        let displayTitle = title || '区域冲突';
        let displayYear = '';

        // [MODIFIED] Year Parsing Logic
        // Expect format: "公元前236年，始皇帝十一年，秦赵邺城之战"
        if (title) {
            const parts = title.split(/[，,]/).map(s => s.trim()); // Split and trim
            if (parts.length >= 3) {
                // Format: Year, Era, Title
                if (parts[0].includes('年')) {
                    // Combine Year and Era: "公元前236年 · 始皇帝十一年"
                    displayYear = `${parts[0]} · ${parts[1]}`;
                }
                displayTitle = parts[parts.length - 1];
            } else if (parts.length >= 2) {
                // Fallback: "公元前260年，秦赵长平战役"
                if (parts[0].includes('年')) {
                    displayYear = parts[0];
                }
                displayTitle = parts[parts.length - 1];
            } else {
                displayTitle = title;
            }
        }

        const attBattler = this.pickPrimaryDisplayUnit(attackers) ?? attackers[0];
        const defBattler = this.pickPrimaryDisplayUnit(defenders) ?? defenders[0];
        // 立绘/标签：跟拍优先，否则带武将 > 精锐 > 其余（本城有将不换）；第二行队名另走 pickSideNameUnit。
        const rawAttacker = this.pickPortraitTagUnit(attackers, 'attacker') ?? attBattler;
        const rawDefender = this.pickPortraitTagUnit(defenders, 'defender') ?? defBattler;
        const { unit: attacker, generalId: attGenId } = this.resolveSideGeneralUnitAndId(rawAttacker, 'attacker');
        const { unit: defender, generalId: rawDefGenId } = this.resolveSideGeneralUnitAndId(rawDefender, 'defender');
        const defGenId = (attGenId && rawDefGenId === attGenId) ? undefined : rawDefGenId;

        const attName = this.buildWaveGroupedSideName(attackers, 'attacker');
        const defName = this.buildWaveGroupedSideName(defenders, 'defender');

        this.attackerFactionId = attacker.factionId;
        this.defenderFactionId = defender.factionId;
        this.attackerDisplayFactionId = this.displayFactionId(attacker.factionId, attGenId);
        this.defenderDisplayFactionId = this.displayFactionId(defender.factionId, defGenId);
        this.currentBattleKey = this.buildPortraitConfigKey(displayTitle, attacker, defender);

        // 判定此战类型（野战 / 攻城 / 守城 / 海战）
        const isNavalWar = (window as any).game?.navalWar?.isActive?.() === true;
        const isSiegeRegional = !isNavalWar && (this.currentBattleType === 'siege' || defenders.some(u => u.unitType === 'city'));
        const classicHeroU = [...attackers, ...defenders].find(u => {
            const ent = u.getEntity?.();
            return ent && !ent.__quickBattleRandom && (ent.isFirstBattleHero === true || !!ent.classicBattleGeneralId);
        });
        const classicHeroId = (classicHeroU?.getEntity?.()?.classicBattleGeneralId as string | undefined) ?? classicHeroU?.generalId ?? null;
        const classicFb = getClassicBattleById((classicHeroU?.getEntity?.()?.classicBattleId as string | undefined) ?? classicHeroId) ?? undefined;
        const followedOnDef = followedId ? defenders.some(u => u.id === followedId) : false;
        const regionalKind: '野战' | '攻城' | '守城' | '海战' = classicFb?.battleCategory
            ?? (isNavalWar
                ? '海战'
                : isSiegeRegional
                    ? (classicFb?.battleType === 'siege'
                        ? (classicFb.role === 'defender' ? '守城' : '攻城')
                        : (followedOnDef ? '守城' : '攻城'))
                    : '野战');
        this.syncBattleKindUI(regionalKind);

        this.updateMultiplierBadges(attacker, defender);
        this.updateSkillBadges(attacker, defender);
        const titleYearHint = displayYear || classicFb?.battleYear || findNavalBattleParam(null, displayTitle)?.year || null;
        this.updateInfoDirect(attName, defName, displayTitle, displayYear, description, defenders, titleYearHint);

        // 接力和晋级赛由战术层按当前主将换图，区域面板不再写回开局武将；没有武将名单的那一方照旧由面板管。
        const attackerPortraitImg = this.sideElement('attacker', this.leftPortrait, this.rightPortrait);
        const defenderPortraitImg = this.sideElement('defender', this.leftPortrait, this.rightPortrait);
        if (!this.lineupLeads(0)) {
            this.setPortrait(
                attackerPortraitImg,
                attacker,
                attGenId,
                attacker.factionId,
                attGenId ? attackerPortrait : (attackerPortrait ?? attacker.portraitPath),
                'attacker',
            );
            this.fillGeneralNameTag(this.sideElement('attacker', this.leftGeneralNameTag, this.rightGeneralNameTag), attacker, 'attacker');
        }
        if (!this.lineupLeads(1)) {
            this.setPortrait(
                defenderPortraitImg,
                defender,
                defGenId,
                defender.factionId,
                defGenId ? defenderPortrait : (defenderPortrait ?? defender.portraitPath),
                'defender',
                attackerPortraitImg.src || undefined,
            );

            this.fillGeneralNameTag(this.sideElement('defender', this.leftGeneralNameTag, this.rightGeneralNameTag), defender, 'defender');
        }

        this.updateStats();
        this.isCollapsed = false;
        this.updateCollapseState(true);
        if (this.centerBackdrop) this.centerBackdrop.style.display = this.scene13LayoutOn ? 'none' : 'block';
        if (this.centerPanel) this.centerPanel.style.display = 'flex';
        if (this.leftPortraitFrame) {
            this.leftPortraitFrame.style.display = 'block';
            this.container.classList.add('has-left-portrait');
        }
        if (this.rightPortraitFrame) {
            this.rightPortraitFrame.style.display = 'block';
            this.container.classList.add('has-right-portrait');
        }
        if (this.toggleCollapseBtn) this.toggleCollapseBtn.style.display = this.scene13LayoutOn ? 'none' : 'flex';
        if (!this.scene13LayoutOn) {
            this.centerPanel.style.animation = 'panel-entrance 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards';
        } else {
            this.centerPanel.style.animation = 'none';
            this.renderScene13SkillBars();
        }
        this.playPortraitEntrance();
    }

    
    public setFollowedArmy(army?: any): void {
        this.followedArmy = army;
        if (!this.isVisible) {
            if (army && !army.isDestroyed && (army.getTroops?.() ?? 0) > 0) {
                this.showFollowedGeneral(army);
            } else {
                if (this.leftPortraitFrame) this.leftPortraitFrame.style.display = 'none';
                this.container.classList.remove('has-left-portrait');
            }
        }
    }

    public showFollowedGeneral(army: any): void {
        if (!army || !this.leftPortraitFrame) return;
        const generalId = army.generalId;
        const factionId = army.getFactionId?.() ?? army.factionId;
        // 🔴 [2026-10-26 修「跟拍出征开局报 unit.getPosition is not a function → 游戏加载失败」]
        //    这里传给 setPortrait/fillGeneralNameTag 的「单位」不是真 IBattleUnit，只是立绘/名牌用的哑对象；
        //    `resolveUnitCultureRegion` 在「势力在 cities_v2 没有据点」时（乱斗开局把城随机分给
        //    「只有武将、cities_v2 无城」的势力，如 mamuluke / yamato / yuan_shao…）找不到势力首都，
        //    就落到 `unit.getPosition()` —— 哑对象没这方法 → 启动流程整段失败。
        //    补齐 unitType / getPosition（与 showRegional 里同类哑单位同口径），文化区照常按军团体判。
        const unitLike = {
            generalId,
            factionId,
            id: army.id,
            name: army.name,
            unitType: 'legion',
            getPosition: () => army.getPosition?.() ?? { lat: 0, lng: 0 },
        } as any;
        this.setPortrait(this.leftPortrait, unitLike, generalId, factionId, undefined, 'attacker');
        this.fillGeneralNameTag(this.leftGeneralNameTag, unitLike, 'attacker');
        if (this.leftFamousBadge) {
            this.leftFamousBadge.style.display = (generalId && getGeneralProfile(generalId)?.tier === 'famous') ? 'block' : 'none';
        }
        this.leftPortraitFrame.style.display = 'block';
        this.leftPortraitFrame.style.opacity = '1';
        this.leftPortraitFrame.style.visibility = 'visible';
        this.container.classList.add('has-left-portrait');
    }

    public isRegionalVisible(): boolean {
        return this.isVisible && this.currentRegionalUnits !== null;
    }

    /** 战斗界面是否已激活显示（含区域战、1v1 战斗、战术模式 13 布局） */
    public isBattleVisible(): boolean {
        return this.isVisible && (this.currentRegionalUnits !== null || this.currentBattle !== null || this.scene13LayoutOn);
    }

    /** 以战场单位列表判定 generalId 属攻/守（优先于名牌 dataset，防攻城城防将错位） */
    private resolveGeneralBattleSide(
        bf: BattleField,
        generalId: string,
    ): 'attacker' | 'defender' | null {
        if (bf.getDefenderUnits().some((u) => u.generalId === generalId)) return 'defender';
        if (bf.getAttackerUnits().some((u) => u.generalId === generalId)) return 'attacker';
        return null;
    }

    private resolveGeneralSpeechName(
        generalId: string,
        side: 'attacker' | 'defender',
    ): string | null {
        const tag = this.sideElement(side, this.leftGeneralNameTag, this.rightGeneralNameTag);
        if (tag.dataset.generalId === generalId && tag.textContent?.trim()) {
            return tag.textContent.trim();
        }
        return getGeneralRecordByGeneralId(generalId)?.generalName ?? null;
    }

    /** 技能事件是否属于当前绑定战场（异场事件禁止上面板/进语音，防同名技能冒名顶替） */
    public isTacticalEventForBoundBattle(info: { unitId?: string; generalId?: string }): boolean {
        const bf = this.boundRegionalBattleField;
        if (!bf) return true; // 未绑战场（旧调用路径）：维持原有启发式
        if (info.unitId) return bf.hasUnit(info.unitId);
        if (info.generalId) return this.resolveGeneralBattleSide(bf, info.generalId) !== null;
        return true;
    }

    /** 战略模式武将技触发效果（战术模式 Scene13 走独立集气系统 onScene13SkillCast，不走此入口） */
    public flashTacticalSkill(displayName: string, generalId?: string, skillId?: string): void {
        if (!displayName) return;
        if (this.scene13LayoutOn) return;
        // 如果战斗已经结束（胜负已分），不再响应任何新的脉冲（例如致死一击触发的逆局技）
        if (this.boundRegionalBattleField?.isOver) return;
        const bf = this.boundRegionalBattleField;
        // 【2026-08-16 用户指令】单方有将不放技能、不脉冲、不立绘缩放：仅双将战才触发技能脉冲与 Cut-in
        if (bf && !bf.bothSidesHaveGeneral()) return;
        // —— 立绘/标签脉冲 ——
        // 武将技一局只放一次：UI 事件可能被重复广播（援军编入补发等），每侧一局只脉冲一次。
        // 侧别：① 战场单位列表 ② generalId 对名牌 ③ 技能标签兜底（仅限无将事件——
        //    带将事件若两级都找不到，多半是异场事件漏进来，用标签文字猜侧会冒名顶替，直接丢弃）。
        let side: 'attacker' | 'defender' | null = null;
        if (generalId && bf) {
            side = this.resolveGeneralBattleSide(bf, generalId);
        }
        if (!side && generalId) {
            if (this.leftGeneralNameTag.dataset.generalId === generalId) {
                side = this.leftGeneralNameTag.dataset.side as 'attacker' | 'defender' | undefined ?? null;
            } else if (this.rightGeneralNameTag.dataset.generalId === generalId) {
                side = this.rightGeneralNameTag.dataset.side as 'attacker' | 'defender' | undefined ?? null;
            }
        }
        if (!side && !generalId) {
            const inLeft = !!this.findSkillTag(this.leftSkillsBox, displayName);
            const inRight = !!this.findSkillTag(this.rightSkillsBox, displayName);
            if (inLeft !== inRight) {
                side = inLeft
                    ? (this.scene13SidesFlipped ? 'defender' : 'attacker')
                    : (this.scene13SidesFlipped ? 'attacker' : 'defender');
            }
        }
        if (!side) return;
        const pulseSide = side;
        // 一将一技按 skillId 分键去重（分键是为同将不同战术技——如开局技与逆局技——互不误吞）
        if (generalId) {
            const genKey = `${pulseSide}|${generalId}|${skillId ?? ''}`;
            if (this.skillPulseShownKeys.has(genKey)) return;
            this.skillPulseShownKeys.add(genKey);
        }
        const key = `${pulseSide}-${displayName}`;
        if (this.skillPulseShownKeys.has(key)) return;
        this.skillPulseShownKeys.add(key);

        const units = pulseSide === 'attacker' ? bf?.getAttackerUnits() : bf?.getDefenderUnits();
        const pulseUnit = generalId ? units?.find((u) => u.generalId === generalId) : undefined;
        const audioUnitId = pulseUnit?.id ?? null;

        const runUi = () => {
            if (this.boundRegionalBattleField?.isOver) return;
            // 🔴 [2026-10-20] 统一闸门：另一方 Cut-in 尚未收尾 → 顺延到收尾后再弹，绝不两边同时亮
            const gateNow = Date.now();
            if (gateNow < this.skillCutInBusyUntil) {
                this.skillPulseTimers.push(window.setTimeout(runUi, this.skillCutInBusyUntil - gateNow));
                return;
            }
            this.skillCutInBusyUntil = gateNow + CombatUI.SKILL_CUTIN_GAP_MS;
            // 实际弹出时刻记档：混合场景（一侧语音驱动、一侧计时兜底）也按真实弹出时间错开
            this.skillPulseLastAt = Math.max(this.skillPulseLastAt, Date.now());
            // 🔴 [2026-09-24] 战力倍率徽章：随该侧武将技实际释放时弹出闪烁（不在派发时双侧同闪）
            const sideBadge = this.sideElement(pulseSide, this.leftMultBadge, this.rightMultBadge);
            if (sideBadge && sideBadge.textContent?.includes(displayName)) {
                sideBadge.style.animation = 'none';
                void sideBadge.offsetWidth;
                sideBadge.style.animation = 'tactical-skill-pop 1.5s ease-out forwards';
            }
            // 已燃时刻（P1）：0.6s 后标签定格为降亮度+金框+✓——updateSkillBadges 每帧重建时按此补挂；
            // 「标明放了哪个技」由已燃态承担（旧标签 surge 附着于每帧被重建的元素，从未真正可见，已清理）
            this.skillSpentAt.set(`${pulseSide}-${displayName}`, Date.now());
            this.pulsePortraitForSkill(pulseSide);
            
            // 联动：在立绘正中央弹出巨大化技能文字 Cut-in
            const frame = this.sideElement(pulseSide, this.leftPortraitFrame, this.rightPortraitFrame);
            const cutIn = document.createElement('div');
            cutIn.textContent = displayName;
            const isAtt = pulseSide === 'attacker';
            const coreGlow = isAtt ? 'rgba(255, 100, 0, 1)' : 'rgba(0, 150, 255, 1)';
            const wideGlow = isAtt ? 'rgba(255, 50, 0, 0.8)' : 'rgba(0, 100, 255, 0.8)';
            cutIn.style.cssText = `
                position: absolute;
                top: 70%;
                left: 50%;
                transform: translate(-50%, -50%) scale(0.5);
                color: #ffffff;
                font-size: ${uiPx(46)};
                font-weight: 900;
                font-family: 'Noto Serif SC', serif;
                font-style: italic;
                letter-spacing: ${uiPx(4)};
                pointer-events: none;
                z-index: 100;
                text-shadow: 
                    0 2px 2px rgba(0,0,0,0.9),
                    0 0 10px ${coreGlow},
                    0 0 20px ${coreGlow},
                    0 0 40px ${wideGlow},
                    0 10px 20px rgba(0,0,0,0.9);
                animation: skill-cut-in 3s cubic-bezier(0.22, 1, 0.36, 1) forwards;
                white-space: nowrap;
            `;
            frame.appendChild(cutIn);
            window.setTimeout(() => cutIn.remove(), 3000);
        };

        /** 无语音兜底：音效与 Cut-in 同刻；双方紧挨时仅首句插音效 */
        const runWithSfx = () => {
            const gateNow = Date.now();
            if (gateNow < this.skillCutInBusyUntil) {
                this.skillPulseTimers.push(window.setTimeout(runWithSfx, this.skillCutInBusyUntil - gateNow));
                return;
            }
            if (!this.skillBurstSfxPlayed && audioUnitId) {
                this.skillBurstSfxPlayed = true;
                audioManager.playGeneralSkillSfx(audioUnitId);
            }
            runUi();
        };

        // [语音播报] 技能释放：语音入队成功则由「开口那一刻」驱动 Cut-in（念谁弹谁，声画同刻；
        // 入队顺序由 BattleField 排：劣先；均势随机。不播 → 走下方错开计时兜底。
        const voiceWillPlaySfx = speechAnnouncer.isSkillVoiceIdle();
        if (this.announceSkillReleaseVoice(pulseSide, displayName, runUi, generalId, skillId, audioUnitId)) {
            if (voiceWillPlaySfx) this.skillBurstSfxPlayed = true;
            return;
        }
        // 长战错开念名；短战（≤10s）或相持窗不足时允许叠字，但双方都必须 Cut-in（顺序跟入队）
        const now = Date.now();
        const staggerMs = bf && !bf.isOver && bf.targetDuration > 0
            ? resolveSkillPulseStaggerSec(bf.targetDuration, bf.elapsed) * 1000
            : CombatUI.SKILL_PULSE_STAGGER_MS;
        const startAt = staggerMs <= 0
            ? now
            : Math.max(now, this.skillPulseLastAt + staggerMs);
        this.skillPulseLastAt = startAt;
        if (startAt <= now) {
            runWithSfx();
        } else {
            this.skillPulseTimers.push(window.setTimeout(runWithSfx, startAt - now));
        }
    }

    private findSkillTag(box: HTMLDivElement, displayName: string): HTMLElement | null {
        return (Array.from(box.children).find(
            (el) => el.textContent?.includes(displayName),
        ) as HTMLElement | undefined) ?? null;
    }

    /**
     * 技能释放语音：武将，势技名，精锐番号，八字诀（八字诀由 skillId 推六套，攻守分表）。
     * 入队成功返回 true，onStart 在该句开口时触发（驱动脉冲 Cut-in，念谁弹谁）；false = 不播，调用方自排脉冲。
     */
    private announceSkillReleaseVoice(
        side: 'attacker' | 'defender',
        displayName: string,
        onStart: () => void,
        generalId?: string,
        skillId?: string,
        audioUnitId?: string | null,
    ): boolean {
        if (!generalId || !skillId || !displayName) return false;
        const bf = this.boundRegionalBattleField;
        if (!bf || bf.isOver) return false;
        const rec = getGeneralRecordByGeneralId(generalId);
        if (!rec) return false;

        const battleSide = this.resolveGeneralBattleSide(bf, generalId) ?? side;
        const units = battleSide === 'attacker' ? bf.getAttackerUnits() : bf.getDefenderUnits();
        const gUnit = units.find((u) => u.generalId === generalId) ?? null;
        const generalName = this.resolveGeneralSpeechName(generalId, battleSide) ?? rec.generalName;
        const eliteName = gUnit ? getLegionEliteBadgeName(gUnit) : null;
        const opponentHasGeneral = battleSide === 'attacker'
            ? !!this.sideElement('defender', this.leftGeneralNameTag, this.rightGeneralNameTag).dataset.generalId
            : !!this.sideElement('attacker', this.leftGeneralNameTag, this.rightGeneralNameTag).dataset.generalId;
        // 2026-08-04 GAKU 拍板：非双将战（对手无将）战斗仅 9 秒，完整技能句
        // （武将+技名+精锐+八字诀 ≈5s）念不完——只保留视觉（Cut-in/标签/音效），不念语音。
        // 双将战（30s 起）照常播报。false = 不播，调用方自排视觉脉冲。
        if (!opponentHasGeneral) return false;
        // 技能八字诀按兵力比势选，与该侧视角一致
        const bfRatio = bf.getInitialAttDefRatio();
        const sideR = battleSide === 'attacker' ? bfRatio : (1 / Math.max(bfRatio, 0.001));
        const skillJu: CaptureJu = sideR > 1.5 ? 'advantage' : sideR < 0.67 ? 'disadvantage' : 'balance';
        return speechAnnouncer.announceSkillRelease({
            side: battleSide,
            ju: skillJu,
            generalId,
            generalName,
            skillDisplayName: displayName,
            skillId,
            eliteName,
            opponentHasGeneral,
            audioUnitId: audioUnitId ?? gUnit?.id ?? null,
            onStart,
        });
    }

    /** 武将技释放的立绘脉冲：快起慢落（0.15s 放大到 1.08 → 缓缓落回），只动外框 transform。 */
    private pulsePortraitForSkill(side: 'attacker' | 'defender'): void {
        const bf = this.boundRegionalBattleField;
        if (!this.scene13LayoutOn && bf && !bf.bothSidesHaveGeneral()) return;
        const frame = this.sideElement(side, this.leftPortraitFrame, this.rightPortraitFrame);
        const st = this.portraitWind[side];
        frame.style.setProperty('--pre-scale', st.scale.toFixed(4));
        frame.style.transform = '';
        st.pulsed = true;
        st.scale = 1;
        frame.style.animation = 'none';
        void frame.offsetWidth;
        if (!this.isPortraitMinimized) {
            frame.style.animation = 'portrait-skill-surge 1.6s cubic-bezier(0.22, 1, 0.36, 1) both';
        }
    }

    /**
     * 战术模式（Scene13）武将自放技能语音：武将名 + 四字计名 + 精锐番号 + 对应六计八字诀。
     */
    private announceScene13GeneralSkillVoice(
        side: 'attacker' | 'defender',
        sixSet: TacticalSixSet,
        displayName: string,
        generalId?: string,
        skillId?: string,
    ): void {
        if (!generalId || !displayName) return;
        const rec = getGeneralRecordByGeneralId(generalId);
        if (!rec?.generalName) return;
        const generalName = this.resolveGeneralSpeechName(generalId, side) ?? rec.generalName;

        let eliteName: string | null = rec.eliteName?.trim() || null;
        let audioUnitId: string | null = null;
        const bf = this.boundRegionalBattleField;
        if (bf) {
            const units = side === 'attacker' ? bf.getAttackerUnits() : bf.getDefenderUnits();
            const gUnit = units.find((u) => u.generalId === generalId) ?? null;
            if (gUnit) {
                audioUnitId = gUnit.id;
                const badgeElite = getLegionEliteBadgeName(gUnit);
                if (badgeElite) eliteName = badgeElite;
            }
        }

        const oppSide: 'attacker' | 'defender' = side === 'attacker' ? 'defender' : 'attacker';
        const opponentHasGeneral = !!this.sideElement(oppSide, this.leftGeneralNameTag, this.rightGeneralNameTag).dataset.generalId;
        const ju: CaptureJu = (sixSet === 'gongzhan' || sixSet === 'shengzhan')
            ? 'advantage'
            : (sixSet === 'dizhan' || sixSet === 'hunzhan')
                ? 'balance'
                : 'disadvantage';

        speechAnnouncer.announceSkillRelease({
            side,
            ju,
            sixSet,
            generalId,
            generalName,
            skillDisplayName: displayName,
            skillId: skillId || `tac13_${sixSet}`,
            eliteName,
            opponentHasGeneral,
            audioUnitId,
            syncNow: true,
        });
    }

    /**
     * 战术六计 Cut-in：立绘上出计名大字，3 秒。六计只由武将自己放（2026-12-25 主人令观众不能放技能）。
     */
    public onScene13SkillCast(
        side: 'attacker' | 'defender',
        sixSet: TacticalSixSet,
        displayName: string,
    ): void {
        if (!this.scene13LayoutOn) {
            const war = (window as any).game?.scene13War;
            if (war?.isActive?.() === true) {
                this.applyScene13Layout(true);
            }
        }
        // 占用统一 Cut-in 闸门（错开由 Scene13WarLayer 的游戏秒＋真实秒双闸保证，此处不再顺延，保持技效与大字同刻）
        this.skillCutInBusyUntil = Date.now() + CombatUI.SKILL_CUTIN_GAP_MS;
        audioManager.playScene13SkillSfx(sixSet);
        if (!this.scene13LayoutOn) return;
        // 战术模式内武将自动释放六计只播 DE 六计专属音效 + 立绘大字 Cut-in，不再播放 TTS 语音播报（防遮盖 DE 战场音效及阻塞放计）

        const frame = this.sideElement(side, this.leftPortraitFrame, this.rightPortraitFrame);
        if (!frame) return;
        // 新大字顶掉旧大字，免得叠字
        frame.querySelectorAll('[data-skill-cutin]').forEach((el) => el.remove());
        const cutIn = document.createElement('div');
        cutIn.dataset.skillCutin = '1';
        cutIn.textContent = displayName;
        const isAtt = side === 'attacker';
        const coreGlow = isAtt ? 'rgba(255, 100, 0, 1)' : 'rgba(0, 150, 255, 1)';
        const wideGlow = isAtt ? 'rgba(255, 50, 0, 0.8)' : 'rgba(0, 100, 255, 0.8)';
        cutIn.style.cssText = `
            position: absolute;
            top: 70%;
            left: 50%;
            transform: translate(-50%, -50%) scale(0.5);
            text-align: center;
            color: #ffffff;
            font-size: ${uiPx(46)};
            font-weight: 900;
            font-family: 'Noto Serif SC', serif;
            font-style: italic;
            letter-spacing: ${uiPx(4)};
            pointer-events: none;
            z-index: 100;
            text-shadow:
                0 2px 2px rgba(0,0,0,0.9),
                0 0 10px ${coreGlow},
                0 0 20px ${coreGlow},
                0 0 40px ${wideGlow},
                0 10px 20px rgba(0,0,0,0.9);
            animation: skill-cut-in 3000ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
            will-change: transform, opacity;
            white-space: nowrap;
        `;
        frame.appendChild(cutIn);
        window.setTimeout(() => cutIn.remove(), 3000);
    }

    public isBoundToBattleField(battleField: BattleField): boolean {
        return this.isRegionalVisible() && this.boundRegionalBattleField === battleField;
    }

    /** 援军编入后刷新参战列表与侧栏（不重复播入场动画） */
    public syncRegionalParticipantsFromBattleField(battleField: BattleField): void {
        if (!this.isBoundToBattleField(battleField) || battleField.isOver) return;

        const attackers = battleField.getAttackerUnits();
        const defenders = battleField.getDefenderUnits();
        if (attackers.length === 0 || defenders.length === 0) return;

        this.currentRegionalUnits = { attackers, defenders };

        this.attackerDisplayName = this.buildWaveGroupedSideName(attackers, 'attacker');
        this.defenderDisplayName = this.buildWaveGroupedSideName(defenders, 'defender');

        const attBattler = this.pickPrimaryDisplayUnit(attackers) ?? attackers[0];
        const defBattler = this.pickPrimaryDisplayUnit(defenders) ?? defenders[0];
        // 立绘/标签与第二行队名解耦：脸可借援军将，队名仍钉本城/开局波次。
        const rawAttGeneral = this.pickPortraitTagUnit(attackers, 'attacker') ?? attBattler;
        const rawDefGeneral = this.pickPortraitTagUnit(defenders, 'defender') ?? defBattler;
        const { unit: attGeneral, generalId: attGenId } = this.resolveSideGeneralUnitAndId(rawAttGeneral, 'attacker');
        const { unit: defGeneral, generalId: rawDefGenId } = this.resolveSideGeneralUnitAndId(rawDefGeneral, 'defender');
        const defGenId = (attGenId && rawDefGenId === attGenId) ? undefined : rawDefGenId;

        this.updateMultiplierBadges(attGeneral, defGeneral);
        this.updateSkillBadges(attGeneral, defGeneral);
        if (!this.correctorOpen) {
            const attackerPortrait = this.sideElement('attacker', this.leftPortrait, this.rightPortrait);
            const defenderPortrait = this.sideElement('defender', this.leftPortrait, this.rightPortrait);
            if (!this.lineupLeads(0)) this.setPortrait(attackerPortrait, attGeneral, attGenId, attGeneral.factionId, attGeneral.portraitPath, 'attacker');
            if (!this.lineupLeads(1)) this.setPortrait(
                defenderPortrait,
                defGeneral,
                defGenId,
                defGeneral.factionId,
                defGeneral.portraitPath,
                'defender',
                attackerPortrait.src || undefined,
            );
            this.updateGeneralNameTags(attGeneral, defGeneral);
        }
        this.refreshRegionalSafetyDeadline();
        this.updateStats();
    }

    /**
     * 侧栏参战名单用名：显示军团名（如「耀州军团」「商州军团」）。
     * ⚠️ 铁律：名字下面显示的是军团，不是精锐；精锐显示在战力标签（MultiplierBadges）中。
     */
    private resolveBattleUnitListName(u: IBattleUnit, side: 'attacker' | 'defender' = 'attacker'): string {
        return this.resolveUnitLegionName(u, side);
    }

    private buildWaveGroupedSideName(units: IBattleUnit[], side: 'attacker' | 'defender'): string {
        const activeUnits = units.filter(u => !u.isDestroyed && u.troops > 0);
        if (activeUnits.length === 0) return '';

        // 第二行 = 文字主位（本城 / 开局波次），与立绘选角解耦（2026-08-06）
        const primary = this.pickSideNameUnit(activeUnits, side) ?? activeUnits[0];

        const displayName = this.resolveBattleUnitListName(primary, side);
        if (!displayName) return '';

        const isAtt = side === 'attacker';
        const nameSpan = `<span style="white-space: nowrap;">${displayName}</span>`;

        return `<div style="display: inline-flex; align-items: center; justify-content: ${isAtt ? 'flex-start' : 'flex-end'};">${nameSpan}</div>`;
    }

    // ============================================================
    // 游戏内立绘校正：F2 暂停 → 微调/绑图 → Enter 内存暂存 → Ctrl+S 写盘
    // ============================================================

    private correctorBusy = false;
    /** 「对齐头部」之前的数值，供「撤回对齐」还原；只记最近一张 */
    private headAlignUndo: { path: string; before: Required<PortraitAdjustValues>; after: Required<PortraitAdjustValues> } | null = null;

    /** 串行化 F2 内的 async 操作（居中/重置/切换/写盘/绑图），避免手速过快时并发交错 */
    private runCorrectorExclusive(fn: () => Promise<unknown>): void {
        if (this.correctorBusy) return;
        this.correctorBusy = true;
        void Promise.resolve(fn()).finally(() => { this.correctorBusy = false; });
    }

    private setupCorrectorHotkeys(): void {
        // 捕获阶段拦截 +/-：避免与小键盘缩放立绘时触发 Leaflet 地图 zoom
        document.addEventListener('keydown', (e) => {
            if (!this.correctorOpen || this.portraitPickerOpen) return;
            if (!this.isPortraitScaleKey(e)) return;
            e.preventDefault();
            e.stopImmediatePropagation();
            if (this.isPortraitScaleOutKey(e)) {
                this.nudgeCorrector(-0.02, 0, 0);
            } else {
                this.nudgeCorrector(0.02, 0, 0);
            }
        }, true);

        document.addEventListener('keydown', (e) => {
            // F2 在画面上有任意立绘可见时开关校正面板（战斗界面或大地图跟随军团均可）
            if (e.key === 'F2') {
                if (this.correctorOpen) {
                    e.preventDefault();
                    this.closeCorrector();
                    return;
                }
                if (this.collectCorrectorTargets().length === 0) return;
                e.preventDefault();
                this.openCorrector();
                return;
            }
            if (!this.correctorOpen) return;

            if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) {
                e.preventDefault();
                this.runCorrectorExclusive(() => this.flushCorrectorPendingToDisk(false));
                return;
            }

            if (this.portraitPickerOpen && e.key === 'Escape') {
                e.preventDefault();
                this.closePortraitPicker();
                return;
            }

            const tag = (document.activeElement?.tagName ?? '').toUpperCase();
            if (tag === 'INPUT' || tag === 'TEXTAREA') return;

            const fine = e.shiftKey ? 5 : 1;
            switch (e.key) {
                case 'Escape':
                    e.preventDefault();
                    if (e.shiftKey) this.closeCorrector(true);
                    else this.closeCorrector();
                    break;
                case 'Tab': e.preventDefault(); this.switchCorrectorTarget(e.shiftKey ? -1 : 1); break;
                case 'Enter': e.preventDefault(); this.runCorrectorExclusive(() => this.flushCorrectorPendingToDisk(false)); break;
                case 'ArrowLeft': e.preventDefault(); this.nudgeCorrector(0, -fine, 0); break;
                case 'ArrowRight': e.preventDefault(); this.nudgeCorrector(0, fine, 0); break;
                case 'ArrowUp': e.preventDefault(); this.nudgeCorrector(0, 0, -fine); break;
                case 'ArrowDown': e.preventDefault(); this.nudgeCorrector(0, 0, fine); break;
                default:
                    if (this.isPortraitScaleOutKey(e)) {
                        e.preventDefault();
                        this.nudgeCorrector(-0.02, 0, 0);
                    } else if (this.isPortraitScaleInKey(e)) {
                        e.preventDefault();
                        this.nudgeCorrector(0.02, 0, 0);
                    }
                    break;
            }
        });
    }

    /** 枚举当前画面上所有可见、可用 F2 调校的立绘（顺序：左主→左副将→右主→右副将） */
    private collectCorrectorTargets(): Array<{
        key: string;
        side: 'attacker' | 'defender';
        visualSide: 'left' | 'right';
        isMain: boolean;
        generalId?: string;
        name: string;
        slotLabel: string;
        img: HTMLImageElement;
        highlightHost: HTMLElement;
    }> {
        type Target = {
            key: string;
            side: 'attacker' | 'defender';
            visualSide: 'left' | 'right';
            isMain: boolean;
            generalId?: string;
            name: string;
            slotLabel: string;
            img: HTMLImageElement;
            highlightHost: HTMLElement;
        };
        const leftTargets: Target[] = [];
        const rightTargets: Target[] = [];

        const pushMain = (visualSide: 'left' | 'right') => {
            const side: 'attacker' | 'defender' = visualSide === 'left'
                ? (this.scene13SidesFlipped ? 'defender' : 'attacker')
                : (this.scene13SidesFlipped ? 'attacker' : 'defender');
            const frame = visualSide === 'left' ? this.leftPortraitFrame : this.rightPortraitFrame;
            const img = visualSide === 'left' ? this.leftPortrait : this.rightPortrait;
            const tag = visualSide === 'left' ? this.leftGeneralNameTag : this.rightGeneralNameTag;
            if (!frame || !img || this.isCollapsed || this.isPortraitMinimized) return;
            const cs = getComputedStyle(frame);
            if (cs.display === 'none' || cs.visibility === 'hidden') return;
            const path = this.correctorPathForSide(side);
            if (!path && img.offsetWidth <= 0) return;
            const previewingThisSide = this.correctorMainPreview?.side === side ? this.correctorMainPreview : null;
            const name = (previewingThisSide ? previewingThisSide.origName : tag?.textContent)?.trim()
                || (side === 'attacker' ? '攻方主将' : '守方主将');
            const generalId = (previewingThisSide ? previewingThisSide.origGeneralId : tag?.dataset.generalId) || undefined;
            const bucket = visualSide === 'left' ? leftTargets : rightTargets;
            bucket.push({
                key: side,
                side,
                visualSide,
                isMain: true,
                generalId,
                name,
                slotLabel: visualSide === 'left' ? '左·主' : '右·主',
                img,
                highlightHost: frame,
            });
        };

        pushMain('left');
        pushMain('right');

        if (this.lineupPortraits && !this.isCollapsed && !this.isPortraitMinimized) {
            this.lineupPortraits.forEach((column, f) => {
                if (!column || getComputedStyle(column).display === 'none') return;
                const side: 'attacker' | 'defender' = f === 0 ? 'attacker' : 'defender';
                const visualSide: 'left' | 'right' = column.classList.contains('qt-left') ? 'left' : 'right';
                const bucket = visualSide === 'left' ? leftTargets : rightTargets;
                for (const card of column.querySelectorAll<HTMLElement>('.qt-general')) {
                    if (card.classList.contains('qt-leading')) continue;
                    if (getComputedStyle(card).display === 'none') continue;
                    const img = card.querySelector<HTMLImageElement>('img[data-portrait-path]');
                    if (!img) continue;
                    const generalId = card.dataset.generalId || undefined;
                    const order = card.querySelector('.qt-order')?.textContent?.trim() || '';
                    const name = card.querySelector('.qt-name')?.textContent?.trim() || generalId || '副将';
                    bucket.push({
                        key: `lineup:${f}:${generalId ?? order}`,
                        side,
                        visualSide,
                        isMain: false,
                        generalId,
                        name,
                        slotLabel: `${visualSide === 'left' ? '左' : '右'}·${order || '副'}`,
                        img,
                        highlightHost: card,
                    });
                }
            });
        }

        return [...leftTargets, ...rightTargets];
    }

    /** 解析当前选中的目标；若原目标已不可见则自动落到第一个可用目标 */
    private resolveActiveCorrectorTarget() {
        const targets = this.collectCorrectorTargets();
        if (targets.length === 0) return null;
        const found = targets.find((t) => t.key === this.correctorTargetKey);
        if (found) return found;
        const first = targets[0];
        this.correctorTargetKey = first.key;
        this.correctorSide = first.side;
        return first;
    }

    private correctorPathForTarget(target: { key: string; side: 'attacker' | 'defender'; isMain: boolean; img: HTMLImageElement }): string {
        const staged = this.portraitBindStaging.find((b) => b.targetKey === target.key);
        if (staged) return staged.destPath;
        if (target.isMain) return this.correctorPathForSide(target.side);
        const raw = target.img.dataset.portraitPath?.trim();
        return raw ? normalizePortraitWebPath(raw) : this.srcToPath(target.img);
    }

    private correctorImg(): HTMLImageElement {
        const target = this.resolveActiveCorrectorTarget();
        const side = target?.side ?? this.correctorSide;
        return this.sideElement(side, this.leftPortrait, this.rightPortrait);
    }

    /** 从 img.src 取出 "/assets/.../x.png" 形式路径（解码空格等）。
     *  统一经 normalizePortraitWebPath 去掉可能混入的 /public 前缀——保证调校的
     *  「存 key」与「读 key」永远一致，杜绝 /public 前缀导致的「调了又丢」。 */
    private srcToPath(img: HTMLImageElement): string {
        const rawAttr = img.getAttribute('src')?.trim();
        const src = rawAttr || img.src || img.currentSrc;
        if (!src) return '';
        try {
            return normalizePortraitWebPath(decodeURIComponent(new URL(src, location.href).pathname));
        } catch {
            return '';
        }
    }

    /** 当前显示路径（用于像素读取、文件夹标尺、状态栏显示） */
    private correctorPath(): string {
        const target = this.resolveActiveCorrectorTarget();
        return target ? this.correctorPathForTarget(target) : this.correctorPathForSide(this.correctorSide);
    }

    /** 调校/保存用的立绘自身路径（待绑定时用目标 {generalId}.png，而非源图路径） */
    private correctorPathForSide(side: 'attacker' | 'defender'): string {
        const staged = this.portraitBindStaging.find((b) => b.targetKey === side);
        if (staged) return staged.destPath;
        if (this.correctorMainPreview?.side === side) return this.correctorMainPreview.origPath;
        const img = this.sideElement(side, this.leftPortrait, this.rightPortrait);
        return this.srcToPath(img);
    }

    /**
     * 存盘 key：立绘自身路径（每张图独立存一格）。与读取侧 resolvePortraitAdjust 的
     * 「自身路径优先」一致 → 换图 / 绑图后调校永远落在该将领自己的槽位，绝不串到别人格子里；
     * canonical 仅作读取兜底。待绑定图用 destPath（{generalId}.png，即该将领自身槽位）。
     */
    private correctorSaveKey(): string {
        return this.correctorPath();
    }

    private correctorSaveKeyForSide(side: 'attacker' | 'defender'): string {
        return this.correctorPathForSide(side);
    }

    /** 读像素/居中时用实际显示的 URL（待绑定图仍在源路径） */
    private correctorPixelUrl(): string {
        const target = this.resolveActiveCorrectorTarget();
        const key = target?.key ?? this.correctorTargetKey;
        const staged = this.portraitBindStaging.find((b) => b.targetKey === key);
        if (staged) return staged.sourcePath;
        return this.correctorPath();
    }

    /** 选中副将时将其临时放到该侧底部大立绘主位（放大看清准星）；选中主将则还原原主将 */
    private applyMainSlotPreview(target: {
        key: string;
        side: 'attacker' | 'defender';
        isMain: boolean;
        generalId?: string;
        name: string;
        img: HTMLImageElement;
    } | null): void {
        if (!target || target.isMain) {
            this.restoreMainSlotPreview();
            return;
        }
        if (this.correctorMainPreview && this.correctorMainPreview.side !== target.side) {
            this.restoreMainSlotPreview();
        }
        const side = target.side;
        const img = this.sideElement(side, this.leftPortrait, this.rightPortrait);
        const nameTag = this.sideElement(side, this.leftGeneralNameTag, this.rightGeneralNameTag);
        const famousBadge = this.sideElement(side, this.leftFamousBadge, this.rightFamousBadge);
        const legionTag = this.sideElement(side, this.leftLegionTag, this.rightLegionTag);
        if (!this.correctorMainPreview) {
            this.correctorMainPreview = {
                side,
                targetKey: target.key,
                origSrc: img.getAttribute('src') || img.src || '',
                origPath: this.correctorPathForSide(side),
                origFallen: img.classList.contains('qt-fallen'),
                origFacing: this.portraitSourceFacing[side],
                origName: nameTag.textContent ?? '',
                origGeneralId: nameTag.dataset.generalId ?? '',
                origFamousDisplay: famousBadge.style.display,
                origLegionText: legionTag.textContent ?? '',
                origLegionDisplay: legionTag.style.display,
                origLegionTitle: legionTag.title,
            };
        } else {
            this.correctorMainPreview.targetKey = target.key;
        }

        const path = this.correctorPathForTarget(target);
        const staged = this.portraitBindStaging.find((b) => b.targetKey === target.key);
        const displayUrl = staged ? staged.sourcePath : path;
        const nextSrc = this.portraitPickerCatalogRev
            ? `${displayUrl}?v=${this.portraitPickerCatalogRev}`
            : displayUrl;

        img.classList.remove('qt-fallen');
        this.portraitSourceFacing[side] = resolvePortraitSourceFacing(undefined, displayUrl);
        nameTag.textContent = target.name;
        if (target.generalId) nameTag.dataset.generalId = target.generalId;
        else delete nameTag.dataset.generalId;
        nameTag.dataset.side = side;
        nameTag.style.display = 'block';
        famousBadge.style.display = (target.generalId && getGeneralProfile(target.generalId)?.tier === 'famous') ? 'block' : 'none';
        const rec = target.generalId ? getGeneralRecordByGeneralId(target.generalId) : null;
        const facName: string = rec?.factionId ? ((window as any).game?.cityManager?.getFactionName?.(rec.factionId) ?? '') : '';
        if (facName) {
            legionTag.textContent = facName;
            legionTag.style.display = 'block';
            legionTag.title = `所属势力：${facName}`;
        } else {
            legionTag.textContent = '';
            legionTag.style.display = 'none';
            legionTag.title = '';
        }

        const expectedKey = target.key;
        const shown = () => {
            if (img.onload === shown) img.onload = null;
            if (img.onerror === shown) img.onerror = null;
            if (this.correctorMainPreview?.targetKey !== expectedKey) return;
            this.applyPortraitFacing(side);
            if (this.canPersistPortraitPath(path)) {
                applyPortraitAdjustToElement(img, path, this.correctorData);
            }
            img.style.visibility = '';
            this.scheduleCorrectorCrosshairRefresh();
        };
        if (img.getAttribute('src') === nextSrc && img.complete && img.naturalWidth > 0) {
            shown();
        } else {
            img.onload = shown;
            img.onerror = shown;
            img.src = nextSrc;
            if (img.complete && img.naturalWidth > 0) shown();
        }
        this.refreshGeneralNameTagInteract();
    }

    /** 还原借用大立绘主位前的原主将立绘与铭牌 */
    private restoreMainSlotPreview(): void {
        const p = this.correctorMainPreview;
        if (!p) return;
        this.correctorMainPreview = null;
        const img = this.sideElement(p.side, this.leftPortrait, this.rightPortrait);
        const nameTag = this.sideElement(p.side, this.leftGeneralNameTag, this.rightGeneralNameTag);
        const famousBadge = this.sideElement(p.side, this.leftFamousBadge, this.rightFamousBadge);
        const legionTag = this.sideElement(p.side, this.leftLegionTag, this.rightLegionTag);

        img.classList.toggle('qt-fallen', p.origFallen);
        nameTag.textContent = p.origName;
        if (p.origGeneralId) nameTag.dataset.generalId = p.origGeneralId;
        else delete nameTag.dataset.generalId;
        nameTag.dataset.side = p.side;
        famousBadge.style.display = p.origFamousDisplay;
        legionTag.textContent = p.origLegionText;
        legionTag.style.display = p.origLegionDisplay;
        legionTag.title = p.origLegionTitle;

        const staged = this.portraitBindStaging.find((b) => b.targetKey === p.side);
        const restorePath = staged ? staged.destPath : p.origPath;
        const restoreSrc = staged
            ? `${staged.sourcePath}?v=${this.portraitPickerCatalogRev || Date.now()}`
            : p.origSrc;
        this.portraitSourceFacing[p.side] = staged
            ? resolvePortraitSourceFacing(undefined, staged.sourcePath)
            : p.origFacing;

        const shown = () => {
            if (img.onload === shown) img.onload = null;
            if (img.onerror === shown) img.onerror = null;
            if (this.correctorMainPreview?.side === p.side) return;
            this.applyPortraitFacing(p.side);
            if (this.canPersistPortraitPath(restorePath)) {
                applyPortraitAdjustToElement(img, restorePath, this.correctorData);
            }
            img.style.visibility = '';
            if (this.correctorOpen) this.scheduleCorrectorCrosshairRefresh();
        };
        if (restoreSrc && img.getAttribute('src') !== restoreSrc) {
            img.onload = shown;
            img.onerror = shown;
            img.src = restoreSrc;
            if (img.complete && img.naturalWidth > 0) shown();
        } else {
            shown();
        }
        this.refreshGeneralNameTagInteract();
    }

    private openCorrector(): void {
        this.correctorOpen = true;
        this.setCorrectorMapKeyboardSuppressed(true);
        this.correctorPrevPaused = this.pauseHook?.isGamePaused() ?? false;
        // F2 校正标志：ReloadGate 据此在暂停期间也关闸（防整页刷新打断校正）
        (window as any).__portraitCorrectorOpen = true;
        this.pauseHook?.setPaused(true);
        if (!this.correctorPanel) this.correctorPanel = this.buildCorrectorPanel();
        this.correctorPanel.style.display = 'flex';
        this.refreshGeneralNameTagInteract();
        void this.bootstrapCorrector();
    }

    /** 打开 F2：拉磁盘最新 portrait_adjust → 左右立绘均套用已存调校 */
    private async bootstrapCorrector(): Promise<void> {
        this.correctorDirtyPaths.clear();
        this.correctorData = structuredClone(DEFAULT_PORTRAIT_ADJUST);
        try {
            const res = await fetch('/api/portrait-adjust');
            if (res.ok) {
                this.mergePortraitAdjustInto(this.correctorData, await res.json());
            }
        } catch {
            // 无 dev API 时沿用打包进 DEFAULT 的数据
        }
        const active = this.resolveActiveCorrectorTarget();
        this.applyMainSlotPreview(active);
        this.loadCorrectorDraft();
        this.applyBothCorrectorPortraits();
        this.renderCorrectorTargets();
        this.highlightCorrectorTarget();
        this.scheduleCorrectorCrosshairRefresh();
    }

    private mergePortraitAdjustInto(target: PortraitAdjustData, source: PortraitAdjustData): void {
        if (source.folders) {
            target.folders = { ...target.folders, ...source.folders };
        }
        if (source.images) {
            target.images = { ...target.images, ...source.images };
        }
        if (source.folderGuides) {
            target.folderGuides = { ...target.folderGuides, ...source.folderGuides };
        }
    }

    /**
     * 开战时后台拉一次磁盘最新调校。portrait-tuner 等其它页面写盘后，本页的整页刷新
     * 被 suppress-portrait-dev-hmr 拦截（防打断对局），内存数据会变旧——以前只有打开 F2
     * 才会重新同步（bootstrapCorrector），表现为「换完立绘开战显示不对，重开 F2 才恢复」。
     * 这里让战斗打开时就同步，立绘直接按最新调校显示。
     */
    private refreshCorrectorDataOnBattleOpen(): void {
        if (!PORTRAIT_EDIT) return;
        // F2 使用中 / 有未写盘的改动或待绑图时不碰内存数据，避免覆盖手上的调整
        if (this.correctorOpen || this.correctorDirtyPaths.size > 0 || this.portraitBindStaging.length > 0) return;
        const now = Date.now();
        if (now - this.correctorLastDiskFetchMs < 5000) return;
        this.correctorLastDiskFetchMs = now;
        void fetch('/api/portrait-adjust')
            .then((res) => (res.ok ? (res.json() as Promise<PortraitAdjustData>) : null))
            .then((disk) => {
                if (!disk) return;
                this.mergePortraitAdjustInto(this.correctorData, disk);
                this.mergePortraitAdjustInto(DEFAULT_PORTRAIT_ADJUST, disk);
                this.applyBothCorrectorPortraits();
            })
            .catch(() => { /* 无 dev API / 请求失败时静默，沿用内存数据 */ });
    }

    private canPersistPortraitPath(path: string): boolean {
        return path.startsWith('/assets/') && path.toLowerCase().endsWith('.webp');
    }

    /** 主键盘 -/=、小键盘 +/-、[ ] 均用于立绘缩放 */
    private isPortraitScaleOutKey(e: KeyboardEvent): boolean {
        return e.key === '['
            || e.key === '-'
            || e.key === '_'
            || e.code === 'Minus'
            || e.code === 'NumpadSubtract'
            || e.code === 'BracketLeft';
    }

    private isPortraitScaleInKey(e: KeyboardEvent): boolean {
        return e.key === ']'
            || e.key === '+'
            || e.key === '='
            || e.code === 'Equal'
            || e.code === 'NumpadAdd'
            || e.code === 'BracketRight';
    }

    private isPortraitScaleKey(e: KeyboardEvent): boolean {
        return this.isPortraitScaleOutKey(e) || this.isPortraitScaleInKey(e);
    }

    /** F2 期间关闭 Leaflet 键盘 +/- 缩放，避免与立绘调校冲突 */
    private setCorrectorMapKeyboardSuppressed(suppress: boolean): void {
        const map = (window as any).game?.map?.getLeafletMap?.() as { keyboard?: { enabled(): boolean; disable(): void; enable(): void } } | undefined;
        const kb = map?.keyboard;
        if (!kb) return;
        if (suppress) {
            this.correctorMapKeyboardWasEnabled = kb.enabled();
            kb.disable();
            return;
        }
        if (this.correctorMapKeyboardWasEnabled) {
            kb.enable();
        } else {
            kb.disable();
        }
    }

    private applyPortraitAdjustToImg(img: HTMLImageElement, data: PortraitAdjustData = this.correctorData): void {
        const side: 'attacker' | 'defender' = img === this.leftPortrait
            ? (this.scene13SidesFlipped ? 'defender' : 'attacker')
            : (this.scene13SidesFlipped ? 'attacker' : 'defender');
        let path: string;
        if (this.correctorMainPreview?.side === side) {
            const target = this.collectCorrectorTargets().find((t) => t.key === this.correctorMainPreview?.targetKey);
            path = target ? this.correctorPathForTarget(target) : this.correctorPathForSide(side);
        } else {
            path = this.correctorPathForSide(side);
        }
        if (!this.canPersistPortraitPath(path)) return;
        applyPortraitAdjustToElement(img, path, data);
    }

    /** 左右立绘都套用 correctorData（换边 / 打开 F2 时保证「以前保存好的状态」） */
    private applyBothCorrectorPortraits(): void {
        this.applyPortraitAdjustToImg(this.leftPortrait);
        this.applyPortraitAdjustToImg(this.rightPortrait);
        this.applyLineupPortraitAdjusts();
    }

    /** 立绘 img 布局盒就绪后再铺准星（避免 offset 为 0） */
    private scheduleCorrectorCrosshairRefresh(): void {
        const refresh = () => this.updateCorrectorCrosshair();
        refresh();
        requestAnimationFrame(refresh);
        for (const img of [this.leftPortrait, this.rightPortrait]) {
            if (!img.complete) {
                img.addEventListener('load', refresh, { once: true });
            }
        }
    }

    private closeCorrector(forceDiscardDisk = false): void {
        this.runCorrectorExclusive(() => this.closeCorrectorAsync(forceDiscardDisk));
    }

    private async closeCorrectorAsync(forceDiscardDisk = false): Promise<void> {
        this.flushCorrectorSessionMemory();
        if (!forceDiscardDisk) {
            if (this.correctorHasPendingDiskWork()) this.setCorrectorStatus('写盘中…');
            if (!(await this.flushCorrectorPendingToDisk(true))) {
                return;
            }
        }
        this.restoreMainSlotPreview();
        this.correctorOpen = false;
        this.setCorrectorMapKeyboardSuppressed(false);
        this.closePortraitPicker();
        if (this.correctorPanel) this.correctorPanel.style.display = 'none';
        this.clearCorrectorHighlights();
        this.refreshGeneralNameTagInteract();
        this.updateCorrectorCrosshair(); // correctorOpen=false → 隐藏准星
        // 自动保存模式下改动即所见即所得（已写入 correctorData/DEFAULT），无需回退重绘
        // 仅当进入校正前游戏在运行时才恢复运行（尊重用户原本的暂停）
        if (!this.correctorPrevPaused) this.pauseHook?.setPaused(false);
        // 清 F2 校正标志并补报一次闸门状态（恢复后暂停状态与打开前相同时 setPaused 不触发回调）
        (window as any).__portraitCorrectorOpen = false;
        window.dispatchEvent(new CustomEvent('reload-gate-ping'));
    }

    private loadCorrectorDraft(): void {
        const target = this.resolveActiveCorrectorTarget();
        const path = this.correctorPath();
        const r = resolvePortraitAdjust(path, this.correctorData);
        this.correctorDraft = { scale: r.scale, offsetX: r.offsetX, offsetY: r.offsetY };
        this.renderCorrectorReadout();
        if (target && this.canPersistPortraitPath(path)) {
            applyPortraitAdjustToElement(this.correctorImg(), path, this.correctorData);
            if (!target.isMain) {
                applyPortraitAdjustToElement(target.img, path, this.correctorData);
            }
        }
    }

    private applyCorrectorPreview(): void {
        const saveKey = this.correctorSaveKey();
        if (!saveKey) return;
        this.correctorData.images = this.correctorData.images ?? {};
        this.correctorData.images[saveKey] = { ...this.correctorDraft };

        if (this.canPersistPortraitPath(saveKey)) {
            const prevSize = this.correctorDirtyPaths.size;
            this.correctorDirtyPaths.add(saveKey);
            const n = this.correctorDirtyPaths.size;
            // 每新增第 AUTO_SAVE_EVERY 张不同立绘时自动写盘（防崩溃丢失）
            if (n > prevSize && n % CombatUI.AUTO_SAVE_EVERY === 0) {
                this.runCorrectorExclusive(() => this.flushCorrectorPendingToDisk(false, true));
            } else {
                this.setCorrectorStatus(`已改 ${n} 张 · Enter/F2/Esc 写盘`);
            }
        }
        const activeImg = this.correctorImg();
        applyPortraitAdjustToElement(activeImg, saveKey, this.correctorData);
        // 同步更新对应副将小立绘，以及画面上其它共用同一张立绘路径的槽位
        for (const t of this.collectCorrectorTargets()) {
            if (t.img !== activeImg && this.correctorPathForTarget(t) === saveKey) {
                applyPortraitAdjustToElement(t.img, saveKey, this.correctorData);
            }
        }
        this.renderCorrectorReadout();
        this.renderCorrectorTargets();
        this.updateCorrectorCrosshair();
    }

    /** Tab 换边前：把当前边草稿写入内存，不落盘 */
    private syncCurrentCorrectorDraftToData(): void {
        const saveKey = this.correctorSaveKey();
        if (!this.canPersistPortraitPath(saveKey)) return;
        this.correctorData.images = this.correctorData.images ?? {};
        this.correctorData.images[saveKey] = { ...this.correctorDraft };

        if (this.correctorDirtyPaths.size > 0) {
            this.setCorrectorStatus(`已改 ${this.correctorDirtyPaths.size} 张 · Enter/F2/Esc 写盘`);
        }
    }

    private nudgeCorrector(dScale: number, dx: number, dy: number): void {
        const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
        this.correctorDraft.scale = Math.round(clamp(this.correctorDraft.scale + dScale, 0.4, 2.2) * 100) / 100;
        this.correctorDraft.offsetX = clamp(this.correctorDraft.offsetX + dx, -240, 240);
        this.correctorDraft.offsetY = clamp(this.correctorDraft.offsetY + dy, -240, 240);
        this.applyCorrectorPreview();
    }

    private async centerAlignCorrectorCurrent(): Promise<void> {
        const path = this.correctorPath();
        if (!path) return;
        this.setCorrectorStatus('居中中…');
        const folder = extractPortraitFolder(path) ?? '';
        const guide = this.correctorData.folderGuides?.[folder];
        const eyeY = guide?.eyeLineY ?? PORTRAIT_GUIDE_DEFAULT_EYE_LINE_Y;
        const chestX = guide?.chestLineX ?? PORTRAIT_GUIDE_DEFAULT_CHEST_LINE_X;
        const fit = await alignPortraitCenterFromUrl(this.correctorPixelUrl(), {
            keepScale: this.correctorDraft.scale,
            eyeLineY: eyeY,
            chestLineX: chestX,
        });
        if (!fit) { this.setCorrectorStatus('⚠ 读取像素失败，请手动微调'); return; }
        this.correctorDraft = { scale: fit.scale, offsetX: fit.offsetX, offsetY: fit.offsetY };
        this.applyCorrectorPreview();
        this.setCorrectorStatus('✓ 已居中（Enter 写盘）');
    }

    /** 只对齐当前选中的这一张（2026-12-26 主人令：一张一张来，不做批量） */
    private async headAlignCorrectorCurrent(): Promise<void> {
        const path = this.correctorPath();
        if (!path) return;
        this.setCorrectorStatus('对齐头部中…');
        const guide = this.correctorData.folderGuides?.[extractPortraitFolder(path) ?? ''];
        try {
            const { notes, ...fit } = await alignPortraitHeadFromUrl(this.correctorPixelUrl(), { eyeLineY: guide?.eyeLineY });
            if (this.correctorPath() !== path) return; // 测量期间换了图
            const now = this.correctorDraft;
            const after = { ...fit, offsetX: now.offsetX }; // 左右保持主人原来的数值
            const undo = this.headAlignUndo;
            // 连点两次不能把「对齐后的值」记成原值
            const repeated = undo?.path === path && undo.after.scale === now.scale
                && undo.after.offsetX === now.offsetX && undo.after.offsetY === now.offsetY;
            this.headAlignUndo = { path, before: repeated ? undo.before : { ...now }, after };
            this.correctorDraft = { ...after };
            this.applyCorrectorPreview();
            this.setCorrectorStatus(`${notes.length ? `⚠ 已对齐，还差：${notes.join('，')}` : '✓ 已对齐头部和腰的高低'} · 不满意点「撤回对齐」或接着手动调 · Enter/F2/Esc 写盘`);
        } catch (err) {
            this.setCorrectorStatus(`⚠ 没有对齐，请手动调：${err instanceof Error ? err.message : err}`);
        }
    }

    /** 还原到点「对齐头部」之前的数值 */
    private undoHeadAlignCorrector(): void {
        const undo = this.headAlignUndo;
        if (this.correctorBusy) return;
        if (!undo || undo.path !== this.correctorPath()) {
            this.setCorrectorStatus('这张没有可撤回的对齐');
            return;
        }
        this.correctorDraft = { ...undo.before };
        this.headAlignUndo = null;
        this.applyCorrectorPreview();
        this.setCorrectorStatus('✓ 已撤回，恢复到对齐之前');
    }

    private async resetCorrectorCurrent(): Promise<void> {
        const saveKey = this.correctorSaveKey();
        if (!saveKey) return;
        this.setCorrectorStatus('恢复默认…');
        if (this.correctorData.images?.[saveKey]) {
            delete this.correctorData.images[saveKey];
            if (Object.keys(this.correctorData.images).length === 0) delete this.correctorData.images;
        }
        if (DEFAULT_PORTRAIT_ADJUST.images?.[saveKey]) {
            delete DEFAULT_PORTRAIT_ADJUST.images[saveKey];
            if (Object.keys(DEFAULT_PORTRAIT_ADJUST.images).length === 0) {
                delete DEFAULT_PORTRAIT_ADJUST.images;
            }
        }
        this.correctorDirtyPaths.add(saveKey);
        this.loadCorrectorDraft();
        applyPortraitAdjustToElement(this.correctorImg(), saveKey, this.correctorData);
        for (const t of this.collectCorrectorTargets()) {
            if (t.img !== this.correctorImg() && this.correctorPathForTarget(t) === saveKey) {
                applyPortraitAdjustToElement(t.img, saveKey, this.correctorData);
            }
        }
        this.renderCorrectorReadout();
        this.renderCorrectorTargets();
        const name = (this.correctorPath().split('/').pop() ?? saveKey);
        this.setCorrectorStatus(`✓ 已恢复默认：${name}（Enter 写盘）`);
    }

    private selectCorrectorTargetKey(key: string): void {
        this.runCorrectorExclusive(() => this.selectCorrectorTargetKeyAsync(key));
    }

    private async selectCorrectorTargetKeyAsync(key: string): Promise<void> {
        const targets = this.collectCorrectorTargets();
        const next = targets.find((t) => t.key === key);
        if (!next || next.key === this.correctorTargetKey) return;
        this.syncCurrentCorrectorDraftToData();
        this.correctorTargetKey = next.key;
        this.correctorSide = next.side;
        this.applyMainSlotPreview(next);
        this.loadCorrectorDraft();
        this.renderCorrectorTargets();
        this.highlightCorrectorTarget();
        this.scheduleCorrectorCrosshairRefresh();
    }

    private switchCorrectorTarget(step: 1 | -1 = 1): void {
        this.runCorrectorExclusive(() => this.switchCorrectorTargetAsync(step));
    }

    private async switchCorrectorTargetAsync(step: 1 | -1 = 1): Promise<void> {
        const targets = this.collectCorrectorTargets();
        if (targets.length === 0) return;
        this.syncCurrentCorrectorDraftToData();
        const idx = targets.findIndex((t) => t.key === this.correctorTargetKey);
        const nextIdx = idx < 0
            ? 0
            : (idx + step + targets.length) % targets.length;
        const next = targets[nextIdx];
        this.correctorTargetKey = next.key;
        this.correctorSide = next.side;
        this.applyMainSlotPreview(next);
        this.loadCorrectorDraft();
        this.renderCorrectorTargets();
        this.highlightCorrectorTarget();
        this.scheduleCorrectorCrosshairRefresh();
    }

    private clearCorrectorHighlights(): void {
        this.leftPortraitFrame.style.outline = '';
        this.leftPortraitFrame.style.boxShadow = 'none';
        this.rightPortraitFrame.style.outline = '';
        this.rightPortraitFrame.style.boxShadow = 'none';
        for (const column of this.lineupPortraits ?? []) {
            for (const card of column.querySelectorAll<HTMLElement>('.qt-general.qt-f2-selected')) {
                card.classList.remove('qt-f2-selected');
            }
        }
    }

    private highlightCorrectorTarget(): void {
        this.clearCorrectorHighlights();
        if (!this.correctorOpen) return;
        const target = this.resolveActiveCorrectorTarget();
        if (!target) return;
        const mainFrame = this.sideElement(target.side, this.leftPortraitFrame, this.rightPortraitFrame);
        mainFrame.style.outline = '6px dashed #ff3333';
        mainFrame.style.boxShadow = '0 0 30px #ff3333';
        if (!target.isMain) {
            target.highlightHost.classList.add('qt-f2-selected');
        }
    }

    private buildCrosshair(): HTMLDivElement {
        const ch = document.createElement('div');
        ch.className = 'pt-crosshair';
        ch.innerHTML = '<div class="ch-face"></div><div class="ch-top"></div><div class="ch-eye"></div><div class="ch-chin"></div><div class="ch-waist"></div><div class="ch-mid"></div>';
        return ch;
    }

    private layoutCrosshairElement(ch: HTMLDivElement, img: HTMLImageElement): void {
        if (!ch.querySelector('.ch-top')) {
            const top = document.createElement('div');
            top.className = 'ch-top';
            const mid = ch.querySelector('.ch-mid');
            if (mid) ch.insertBefore(top, mid);
            else ch.appendChild(top);
        }
        if (!ch.querySelector('.ch-chin')) {
            const chin = document.createElement('div');
            chin.className = 'ch-chin';
            const mid = ch.querySelector('.ch-mid');
            if (mid) ch.insertBefore(chin, mid);
            else ch.appendChild(chin);
        }
        if (!ch.querySelector('.ch-waist')) {
            const waist = document.createElement('div');
            waist.className = 'ch-waist';
            const mid = ch.querySelector('.ch-mid');
            if (mid) ch.insertBefore(waist, mid);
            else ch.appendChild(waist);
        }
        const g = getPortraitCorrectorCrosshairGuide();
        const topPct = (g.topLineY * 100).toFixed(1);
        const eyePct = (g.eyeLineY * 100).toFixed(1);
        const chinPct = (g.chinLineY * 100).toFixed(1);
        const waistPct = (g.waistLineY * 100).toFixed(1);
        const chestPct = (g.chestLineX * 100).toFixed(1);
        const ovalW = g.ovalW * 100;
        const ovalH = g.ovalH * 100;
        const ovalCx = g.ovalCx * 100;
        const ovalCy = g.ovalCy * 100;
        const chFace = ch.querySelector('.ch-face') as HTMLElement | null;
        const chTop = ch.querySelector('.ch-top') as HTMLElement | null;
        const chEye = ch.querySelector('.ch-eye') as HTMLElement | null;
        const chChin = ch.querySelector('.ch-chin') as HTMLElement | null;
        const chWaist = ch.querySelector('.ch-waist') as HTMLElement | null;
        const chMid = ch.querySelector('.ch-mid') as HTMLElement | null;
        if (chFace) {
            chFace.style.left = `${ovalCx - ovalW / 2}%`;
            chFace.style.top = `${ovalCy - ovalH / 2}%`;
            chFace.style.width = `${ovalW}%`;
            chFace.style.height = `${ovalH}%`;
        }
        if (chTop) chTop.style.top = `${topPct}%`;
        if (chEye) chEye.style.top = `${eyePct}%`;
        if (chChin) chChin.style.top = `${chinPct}%`;
        if (chWaist) chWaist.style.top = `${waistPct}%`;
        if (chMid) chMid.style.left = `${chestPct}%`;
        // 贴合 img 的未变换布局盒（缩放只动 transform，不动 offset*，故准星保持固定参照）
        ch.style.left = `${img.offsetLeft}px`;
        ch.style.top = `${img.offsetTop}px`;
        ch.style.width = `${img.offsetWidth}px`;
        ch.style.height = `${img.offsetHeight}px`;
    }

    /** 在左右大立绘主位上铺准星：脸椭圆 + 眼线 + 胸线（选中任何副将时也会切到主位显示） */
    private updateCorrectorCrosshair(): void {
        const pairs: Array<{ wrap: HTMLDivElement; img: HTMLImageElement; side: 'left' | 'right' }> = [
            { wrap: this.leftPortraitWrap, img: this.leftPortrait, side: 'left' },
            { wrap: this.rightPortraitWrap, img: this.rightPortrait, side: 'right' },
        ];
        for (const { wrap, img, side } of pairs) {
            let ch = side === 'left' ? this.leftCrosshair : this.rightCrosshair;
            if (!ch) {
                ch = this.buildCrosshair();
                wrap.appendChild(ch);
                if (side === 'left') this.leftCrosshair = ch; else this.rightCrosshair = ch;
            }
            const show = this.correctorOpen && this.correctorCrosshairOn && img.offsetWidth > 0;
            ch.style.display = show ? 'block' : 'none';
            if (!show) continue;
            this.layoutCrosshairElement(ch, img);
        }
    }

    private toggleCorrectorCrosshair(): void {
        this.correctorCrosshairOn = !this.correctorCrosshairOn;
        if (this.crosshairBtn) this.crosshairBtn.textContent = this.correctorCrosshairOn ? '准星：开' : '准星：关';
        this.updateCorrectorCrosshair();
    }

    private correctorHasPendingDiskWork(): boolean {
        return this.portraitBindStaging.length > 0 || this.correctorDirtyPaths.size > 0;
    }

    /** Enter / Esc 退出：仅合并到内存，本场战斗立即生效，不触发 Vite 写盘刷新 */
    private flushCorrectorSessionMemory(): void {
        this.syncCurrentCorrectorDraftToData();
        DEFAULT_PORTRAIT_ADJUST.images = DEFAULT_PORTRAIT_ADJUST.images ?? {};
        for (const path of this.correctorDirtyPaths) {
            const adj = this.correctorData.images?.[path];
            if (adj) {
                DEFAULT_PORTRAIT_ADJUST.images[path] = { ...adj };
            } else if (DEFAULT_PORTRAIT_ADJUST.images[path]) {
                delete DEFAULT_PORTRAIT_ADJUST.images[path];
            }
        }
        if (DEFAULT_PORTRAIT_ADJUST.images && Object.keys(DEFAULT_PORTRAIT_ADJUST.images).length === 0) {
            delete DEFAULT_PORTRAIT_ADJUST.images;
        }
        // 写盘前：仅用 sourcePath（源图）做本场视觉预览，不污染将领档案路径
        // 写盘成功后，commitAllPendingPortraitBinds 会用服务端返回的最终路径覆盖
        for (const bind of this.portraitBindStaging) {
            if (!bind.destPath || bind.destPath === bind.sourcePath) {
                setGeneralPortraitOverride(bind.generalId, bind.sourcePath);
            }
            // 已有最终路径（写盘完成）则 override 已在 commit 里设好，无需重设
        }
        this.applyBothCorrectorPortraits();
        const nAdj = this.correctorDirtyPaths.size;
        const nBind = this.portraitBindStaging.length;
        if (nAdj === 0 && nBind === 0) return;
        const parts: string[] = ['✓ 本场已生效（内存）'];
        if (nAdj > 0) parts.push(`${nAdj} 张位置`);
        if (nBind > 0) parts.push(`${nBind} 张待绑`);
        parts.push('Enter/F2/Esc 写盘');
        this.setCorrectorStatus(parts.join(' · '));
    }

    /** Enter / Esc / Ctrl+S：写盘；Enter·Ctrl+S 不关 F2，Esc 写盘后关闭
     *  @param autoTrigger  true = 由 AUTO_SAVE_EVERY 触发的自动写盘 */
    private async flushCorrectorPendingToDisk(onExit: boolean, autoTrigger = false): Promise<boolean> {
        this.syncCurrentCorrectorDraftToData();
        const boundCount = this.portraitBindStaging.length;
        if (boundCount > 0) {
            if (!(await this.commitAllPendingPortraitBinds())) {
                return false;
            }
        }
        const hadAdjust = this.correctorDirtyPaths.size > 0;
        await this.saveCorrectorSession(onExit, autoTrigger);
        try {
            await this.refreshPortraitPickerAfterDiskWrite();
        } catch { /* 刷新选图器失败不阻断写盘结果 */ }
        if (!onExit && boundCount > 0 && !hadAdjust) {
            this.setCorrectorStatus(`✓ 已绑定 ${boundCount} 张立绘到磁盘`);
        }
        return true;
    }

    /** 写盘/绑图后 bump 缩略图 cache-bust 版本 */
    private bumpPortraitPickerCatalogRev(): void {
        this.portraitPickerCatalogRev = Date.now();
    }

    /** 预加载立绘 URL（绑图 rename 后 Windows 上偶发首帧 404，短重试） */
    private preloadPortraitWebPath(webPath: string, retries = 4): Promise<void> {
        const tryLoad = (attempt: number): Promise<void> =>
            new Promise((resolve, reject) => {
                const probe = new Image();
                probe.onload = () => resolve();
                probe.onerror = () => {
                    if (attempt >= retries) {
                        reject(new Error(`立绘加载失败：${webPath}`));
                        return;
                    }
                    window.setTimeout(() => {
                        tryLoad(attempt + 1).then(resolve, reject);
                    }, 80 * attempt);
                };
                probe.src = `${webPath}?v=${this.portraitPickerCatalogRev}&r=${attempt}`;
            });
        return tryLoad(0);
    }

    private createPortraitPickerThumbImg(webPath: string, alt: string): HTMLImageElement {
        const img = document.createElement('img');
        img.alt = alt;
        let attempt = 0;
        const load = () => {
            img.src = `${webPath}?v=${this.portraitPickerCatalogRev}&r=${attempt}`;
        };
        img.addEventListener('error', () => {
            if (attempt >= 3) return;
            attempt += 1;
            window.setTimeout(load, 60 * attempt);
        });
        load();
        return img;
    }

    /** 写盘/绑图后刷新选图器（源 PNG 可能已被 rename 走） */
    private async refreshPortraitPickerAfterDiskWrite(): Promise<void> {
        this.bumpPortraitPickerCatalogRev();
        if (!this.portraitPickerOpen) return;
        this.portraitPickerSelectedPath = null;
        const bindBtn = this.portraitPickerPanel?.querySelector('.pp-btn-bind') as HTMLButtonElement | null;
        if (bindBtn) bindBtn.disabled = true;
        await this.loadPortraitPickerCatalog();
        this.populatePortraitPickerFolderSelect();
        await this.renderPortraitPickerGrid();
    }

    private async applyBoundPortraitToCombatImg(
        bind: { destPath: string; sourcePath: string; side: 'attacker' | 'defender'; targetKey: string; generalId: string },
    ): Promise<void> {
        // 先 bump 选图器版本号，避免 preload 与 img.src 命中 openPortraitPicker 时缓存的旧图
        this.bumpPortraitPickerCatalogRev();
        registerPortraitPathRuntime(bind.destPath, bind.generalId);
        setGeneralPortraitOverride(bind.generalId, bind.destPath);
        try {
            await this.preloadPortraitWebPath(bind.destPath);
        } catch {
            // Windows 文件系统偶发延迟，仍继续把 img.src 切到新路径并套用调校
        }
        const bust = `${bind.destPath}?v=${this.portraitPickerCatalogRev}`;
        const isMainBind = bind.targetKey === bind.side;
        if (!isMainBind) {
            // 同步更新对应副将小立绘卡
            const cardTarget = this.collectCorrectorTargets().find((t) => t.key === bind.targetKey);
            if (cardTarget) {
                cardTarget.img.dataset.portraitPath = bind.destPath;
                cardTarget.img.src = bust;
                applyPortraitAdjustToElement(cardTarget.img, bind.destPath, this.correctorData);
            }
            // 若当前主位并未预览该副将，仅更新小立绘卡即可
            if (this.correctorMainPreview?.targetKey !== bind.targetKey) return;
        } else if (this.correctorMainPreview?.side === bind.side) {
            // 当前主位正借给同侧副将预览：更新原主将快照，切回或关闭 F2 时生效
            this.correctorMainPreview.origPath = bind.destPath;
            this.correctorMainPreview.origSrc = bust;
            this.correctorMainPreview.origFacing = resolvePortraitSourceFacing(undefined, bind.destPath);
            return;
        }
        const img = this.sideElement(bind.side, this.leftPortrait, this.rightPortrait);
        this.portraitSourceFacing[bind.side] = resolvePortraitSourceFacing(undefined, bind.destPath);
        this.applyPortraitFacing(bind.side);
        await new Promise<void>((resolve) => {
            let handled = false;
            const done = () => {
                if (handled) return;
                handled = true;
                img.onload = null;
                img.onerror = null;
                if (this.correctorTargetKey === bind.targetKey) {
                    this.loadCorrectorDraft();
                }
                applyPortraitAdjustToElement(img, bind.destPath, this.correctorData);
                this.scheduleCorrectorCrosshairRefresh();
                resolve();
            };
            img.onload = done;
            img.onerror = () => {
                if (handled) return;
                handled = true;
                img.onload = null;
                img.onerror = null;
                applyPortraitAdjustToElement(img, bind.destPath, this.correctorData);
                resolve();
            };
            img.style.visibility = '';
            img.removeAttribute('src');
            img.src = bust;
            if (img.complete && img.naturalWidth > 0) done();
        });
    }

    private async commitAllPendingPortraitBinds(): Promise<boolean> {
        const pending = [...this.portraitBindStaging];
        if (pending.length === 0) return true;
        const committed: typeof pending = [];
        let failedBind: typeof pending[number] | null = null;
        try {
            for (const bind of pending) {
                failedBind = bind; // 本张未成功前先记为失败张，成功后清空
                const res = await fetch('/api/bind-general-portrait', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        generalId: bind.generalId,
                        sourcePath: bind.sourcePath,
                        targetFolder: bind.targetFolder,
                    }),
                });
                const result = await res.json() as { ok: boolean; error?: string; portraitPath?: string };
                if (!res.ok || !result.ok) {
                    throw new Error(result.error || `HTTP ${res.status}`);
                }
                // 绑定成功：用服务端返回的最终路径（而非源图路径）更新内存
                const oldDestPath = bind.destPath;
                const finalPath = result.portraitPath ?? bind.destPath;
                if (finalPath !== oldDestPath) {
                    const draftAdj = this.correctorData.images?.[oldDestPath];
                    if (draftAdj) {
                        this.correctorData.images = this.correctorData.images ?? {};
                        this.correctorData.images[finalPath] = { ...draftAdj };
                        delete this.correctorData.images[oldDestPath];
                    }
                    if (this.correctorDirtyPaths.has(oldDestPath)) {
                        this.correctorDirtyPaths.delete(oldDestPath);
                        this.correctorDirtyPaths.add(finalPath);
                    }
                }
                registerPortraitPathRuntime(finalPath, bind.generalId); // 注入 KNOWN_PORTRAIT_PATHS 并清回落缓存
                setGeneralPortraitOverride(bind.generalId, finalPath);  // 更新将领立绘缓存
                bind.destPath = finalPath;                              // 同步 staging 的 destPath
                committed.push(bind);
                failedBind = null;
                await this.applyBoundPortraitToCombatImg(bind);
            }
            this.portraitBindStaging = this.portraitBindStaging.filter(
                (b) => !committed.some((c) => c.generalId === b.generalId && c.side === b.side),
            );
            return true;
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            if (failedBind?.destPath) {
                this.correctorDirtyPaths.delete(failedBind.destPath);
            }
            // 丢弃已成功的 + 当前失败的这一张：失败张若留在 staging，每次关闭 F2 都会重试并失败，
            // 导致只能 Shift+Esc 才能退出的死循环。未尝试的其余张保留，下次关闭再试。
            const drop = failedBind ? [...committed, failedBind] : committed;
            this.portraitBindStaging = this.portraitBindStaging.filter(
                (b) => !drop.some((c) => c.generalId === b.generalId && c.side === b.side),
            );
            this.setCorrectorStatus(`⚠ 绑图写盘失败：${msg} · 已跳过该图，可重新选择`);
            return false;
        }
    }

    /** Esc 退出（或 Enter）时写盘：本场 F2 改过的所有立绘路径一次性合并保存
     *  @param onExit  true = 退出时后台写盘（不改状态栏）
     *  @param autoTrigger  true = 自动触发（每 AUTO_SAVE_EVERY 张），状态栏显示"自动写盘" */
    private async saveCorrectorSession(onExit = false, autoTrigger = false): Promise<void> {
        this.syncCurrentCorrectorDraftToData();
        if (this.correctorDirtyPaths.size === 0) {
            if (!onExit) this.setCorrectorStatus('无改动，无需保存');
            return;
        }
        if (!onExit) this.setCorrectorStatus(autoTrigger ? '自动写盘中…' : '保存中…');
        try {
            // [2026-08-03 乐观锁] 与 tuner 同款：GET 带回 X-Adjust-Mtime，POST 原样交回；
            // 读写间隙有别的页面写盘 → 服务端 409 → 自动重拉重合并（最多 3 次），谁也不覆盖谁。
            let disk!: PortraitAdjustData;
            let result!: { ok: boolean; error?: string; backupFile?: string };
            for (let attempt = 0; ; attempt++) {
                const res = await fetch('/api/portrait-adjust');
                // 读不到盘上最新数据就不写：拿内存里的旧数据整份写回，会盖掉别处刚存的手调
                if (!res.ok) throw new Error(`读取最新调校失败（HTTP ${res.status}），没有保存，请再按一次`);
                const baseMtime = res.headers.get('X-Adjust-Mtime') ?? '';
                disk = await res.json();
                disk.images = disk.images ?? {};
                for (const path of this.correctorDirtyPaths) {
                    const adj = this.correctorData.images?.[path];
                    if (adj) disk.images[path] = { ...adj };
                }
                const save = await fetch('/api/save-portrait-adjust', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'X-Adjust-Base-Mtime': baseMtime },
                    // autoTrigger 时附带 backup:true，让服务端额外存一份带时间戳的备份
                    body: JSON.stringify(autoTrigger ? { ...disk, backup: true } : disk),
                });
                if (save.status === 409 && attempt < 2) {
                    console.warn(`[F2] 保存冲突（他处刚写盘），自动重拉合并重试 ${attempt + 1}/2`);
                    continue;
                }
                if (!save.ok) throw new Error(`HTTP ${save.status}`);
                result = await save.json() as { ok: boolean; error?: string; backupFile?: string };
                if (!result.ok) throw new Error(result.error || '保存失败');
                break;
            }
            this.mergePortraitAdjustInto(this.correctorData, disk);
            this.mergePortraitAdjustInto(DEFAULT_PORTRAIT_ADJUST, disk);
            this.applyBothCorrectorPortraits();
            const n = this.correctorDirtyPaths.size;
            this.correctorDirtyPaths.clear();
            this.renderCorrectorTargets();
            if (!onExit) {
                let label: string;
                if (autoTrigger) {
                    const bname = result.backupFile ? result.backupFile.replace(/.*[\\/]/, '') : '';
                    label = bname
                        ? `✓ 自动写盘 ${n} 张 · 备份→${bname}`
                        : `✓ 自动写盘 ${n} 张 · 继续调整`;
                } else {
                    label = `✓ 已保存 ${n} 张（已永久生效）`;
                }
                this.setCorrectorStatus(label);
            }
        } catch (err) {
            this.setCorrectorStatus(`⚠ 保存失败：${err}`);
        }
    }

    private renderCorrectorReadout(): void {
        if (!this.correctorPanel) return;
        const readout = this.correctorPanel.querySelector('.cc-readout');
        if (readout) {
            const target = this.resolveActiveCorrectorTarget();
            const label = target
                ? `${target.slotLabel}·${target.name}`
                : (this.correctorSide === 'attacker' ? '左·攻' : '右·守');
            const name = (this.correctorPath().split('/').pop() ?? '—');
            readout.textContent =
                `${label}　${name}　缩放 ${this.correctorDraft.scale.toFixed(2)}　X ${this.correctorDraft.offsetX}　Y ${this.correctorDraft.offsetY}`;
        }
    }

    /** 渲染 F2 面板里的立绘选择条（含大立绘 + 所有副将小立绘，点选即切换调校对象） */
    private renderCorrectorTargets(): void {
        const host = this.correctorPanel?.querySelector('.cc-targets') as HTMLDivElement | null;
        if (!host) return;
        const targets = this.collectCorrectorTargets();
        host.innerHTML = '';
        if (targets.length === 0) {
            host.style.display = 'none';
            return;
        }
        host.style.display = 'flex';
        const leftList = targets.filter((t) => t.visualSide === 'left');
        const rightList = targets.filter((t) => t.visualSide === 'right');
        const makeChip = (t: (typeof targets)[number]) => {
            const chip = document.createElement('button');
            chip.type = 'button';
            const active = t.key === this.correctorTargetKey;
            const dirty = this.correctorDirtyPaths.has(this.correctorPathForTarget(t));
            chip.className = `cc-target-chip${active ? ' is-active' : ''}${dirty ? ' is-dirty' : ''}`;
            const shortTag = t.isMain ? '主' : t.slotLabel.replace(/^[左右]·/, '');
            chip.textContent = `${shortTag} ${t.name}${dirty ? ' ●' : ''}`;
            chip.title = `${t.slotLabel} · ${t.name}（点击切换到该立绘）`;
            chip.addEventListener('mousedown', (e) => e.preventDefault());
            chip.addEventListener('click', () => this.selectCorrectorTargetKey(t.key));
            return chip;
        };
        const appendRow = (prefix: string, list: typeof targets) => {
            if (list.length === 0) return;
            const row = document.createElement('div');
            row.className = 'cc-target-row';
            const lbl = document.createElement('span');
            lbl.className = 'cc-target-side';
            lbl.textContent = prefix;
            row.appendChild(lbl);
            for (const t of list) row.appendChild(makeChip(t));
            host.appendChild(row);
        };
        if (leftList.length <= 1 && rightList.length <= 1) {
            const row = document.createElement('div');
            row.className = 'cc-target-row';
            const lbl = document.createElement('span');
            lbl.className = 'cc-target-side';
            lbl.textContent = '选择立绘';
            row.appendChild(lbl);
            for (const t of targets) {
                const chip = makeChip(t);
                const dirty = this.correctorDirtyPaths.has(this.correctorPathForTarget(t));
                chip.textContent = `${t.slotLabel} ${t.name}${dirty ? ' ●' : ''}`;
                row.appendChild(chip);
            }
            host.appendChild(row);
        } else {
            appendRow('左方', leftList);
            appendRow('右方', rightList);
        }
    }

    private setCorrectorStatus(msg: string): void {
        const el = this.correctorPanel?.querySelector('.cc-status');
        if (el) el.textContent = msg;
    }

    private buildCorrectorPanel(): HTMLDivElement {
        const panel = document.createElement('div');
        panel.id = 'portrait-corrector-panel';
        panel.style.cssText = `
            position: fixed; left: 50%; top: 16px; transform: translateX(-50%);
            display: none; flex-direction: column; gap: 8px;
            background: rgba(20,18,16,0.96); border: 1px solid #6a5a30; border-radius: 10px;
            padding: 12px 16px; z-index: 2147483000;
            font-family: "Noto Serif SC","Microsoft YaHei",serif; color: #e8e0d0;
            box-shadow: 0 8px 28px rgba(0,0,0,0.6); min-width: 460px; max-width: min(760px, 92vw); pointer-events: auto;
        `;
        const btn = (label: string, primary = false) =>
            `<button type="button" class="cc-btn${primary ? ' cc-btn-primary' : ''}">${label}</button>`;
        panel.innerHTML = `
            <div style="font-size:14px;font-weight:700;color:#f5d78e;">立绘校正（Enter/Esc 写盘 · 不刷新）</div>
            <div class="cc-readout" style="font-size:13px;color:#c4b89a;"></div>
            <div class="cc-targets"></div>
            <div class="cc-actions" style="display:flex;flex-wrap:wrap;gap:8px;">
                ${btn('🎯 对齐头部', true)}
                ${btn('↶ 撤回对齐')}
                ${btn('🗑️ 清除缓存')}
                ${btn('↔ 居中本张')}
                ${btn('↩ 恢复默认')}
                ${btn('准星：开')}
                ${btn('切换立绘 (Tab)')}
                ${btn('💾 写盘 (Enter)', true)}
                ${btn('关闭 (Esc)')}
            </div>
            <div style="font-size:11px;color:#9a8f7a;line-height:1.5;">
                准星（<b>左右统一</b>）：<span style="color:#e8c878;">金椭圆</span>，<span style="color:#6ec8ff;">蓝=眼线</span>，<span style="color:#88e0d0;">青=下巴</span>，<span style="color:#c8a8e8;">紫=腰</span>，<span style="color:#ff9a7a;">橙竖=胸线</span>。眼/下巴/腰贴线，<b>[ ] / ± / 小键盘±</b> 缩放<br>
                <b>点击画面任意立绘 / 上方列表 / Tab(Shift+Tab)</b> 切换目标；方向键微调；<b>Enter 写盘并继续</b>；<b>Esc / F2 写盘并关闭</b>（均不刷新）；Ctrl+S 同 Enter<br>
                Shift+Esc 关闭不写盘
            </div>
            <div class="cc-status" style="font-size:12px;color:#9fd4a8;min-height:1.2em;"></div>
        `;
        const style = document.createElement('style');
        style.textContent = `
            #portrait-corrector-panel .cc-targets {
                display:flex;flex-direction:column;gap:5px;
                padding:6px 8px;background:rgba(255,255,255,0.03);
                border:1px solid #3c352a;border-radius:6px;
            }
            #portrait-corrector-panel .cc-target-row {
                display:flex;flex-wrap:wrap;align-items:center;gap:5px;
            }
            #portrait-corrector-panel .cc-target-side {
                font-size:11px;color:#9a8f7a;min-width:2.5em;user-select:none;
            }
            #portrait-corrector-panel .cc-target-chip {
                background:#231f1a;color:#d8ceb8;border:1px solid #4a4238;border-radius:4px;
                padding:3px 9px;cursor:pointer;font-size:12px;line-height:1.35;
                font-family:inherit;
            }
            #portrait-corrector-panel .cc-target-chip:hover { background:#352e25;border-color:#8a7038; }
            #portrait-corrector-panel .cc-target-chip.is-dirty { border-color:#5b8f66;color:#c9f0d2; }
            #portrait-corrector-panel .cc-target-chip.is-active {
                background:#6a2824;border-color:#ff5544;color:#fff8e8;font-weight:700;
                box-shadow:0 0 8px rgba(255,68,51,0.45);
            }
            #portrait-corrector-panel .cc-btn {
                background:#2a2620;color:#e8e0d0;border:1px solid #4a4238;border-radius:5px;
                padding:7px 12px;cursor:pointer;font-size:13px;
            }
            #portrait-corrector-panel .cc-btn:hover { background:#3a342c; }
            #portrait-corrector-panel .cc-btn-primary { background:#5a4a28;border-color:#8a7038;color:#fff8e8; }
            .pt-crosshair { position:absolute; pointer-events:none; z-index:6; }
            .pt-crosshair .ch-face {
                position:absolute; box-sizing:border-box;
                border:2px dashed #e8c878; border-radius:50%;
                background:rgba(232,200,120,0.07);
                box-shadow:0 0 10px rgba(232,200,120,0.45);
            }
            .pt-crosshair .ch-top {
                position:absolute; left:0; right:0; height:0;
                border-top:2px dashed #ffa8ec; box-shadow:0 0 6px rgba(255,168,236,0.85);
            }
            .pt-crosshair .ch-eye {
                position:absolute; left:0; right:0; height:0;
                border-top:2px dashed #6ec8ff; box-shadow:0 0 6px rgba(96,196,255,0.85);
            }
            .pt-crosshair .ch-chin {
                position:absolute; left:0; right:0; height:0;
                border-top:2px dashed #88e0d0; box-shadow:0 0 6px rgba(120,220,200,0.8);
            }
            .pt-crosshair .ch-waist {
                position:absolute; left:0; right:0; height:0;
                border-top:2px dashed #c8a8e8; box-shadow:0 0 6px rgba(200,168,232,0.75);
            }
            .pt-crosshair .ch-mid {
                position:absolute; top:0; bottom:0; width:0;
                border-left:2px dashed #ff9a7a; box-shadow:0 0 6px rgba(255,120,80,0.85);
            }
        `;
        document.head.appendChild(style);
        const [headBtn, undoHeadBtn, clearCacheBtn, centerBtn, resetBtn, crossBtn, switchBtn, saveBtn, closeBtn] =
            Array.from(panel.querySelectorAll('.cc-btn')) as HTMLButtonElement[];
        this.crosshairBtn = crossBtn;
        // 按钮不抢焦点，避免点完按钮后按 Enter 既触发按钮又触发热键
        for (const b of [headBtn, undoHeadBtn, centerBtn, resetBtn, crossBtn, switchBtn, saveBtn, clearCacheBtn, closeBtn]) {
            b.addEventListener('mousedown', (e) => e.preventDefault());
        }
        headBtn.addEventListener('click', () => this.runCorrectorExclusive(() => this.headAlignCorrectorCurrent()));
        undoHeadBtn.addEventListener('click', () => this.undoHeadAlignCorrector());
        centerBtn.addEventListener('click', () => this.runCorrectorExclusive(() => this.centerAlignCorrectorCurrent()));
        resetBtn.addEventListener('click', () => this.runCorrectorExclusive(() => this.resetCorrectorCurrent()));
        crossBtn.addEventListener('click', () => this.toggleCorrectorCrosshair());
        switchBtn.addEventListener('click', () => this.switchCorrectorTarget(1));
        saveBtn.addEventListener('click', () => this.runCorrectorExclusive(() => this.flushCorrectorPendingToDisk(false)));
        clearCacheBtn.addEventListener('click', () => {
            localStorage.removeItem('PORTRAIT_CONFIG_DATA');
            window.location.reload();
        });
        closeBtn.addEventListener('click', () => this.closeCorrector());
        document.body.appendChild(panel);
        return panel;
    }

    public hide() {
        // [13 布局] 先还原战术布局再走隐藏流程：restore 会整条覆盖内联样式，
        // 放在后面会把 hide 自己设的 animation/transform 冲掉。
        this.applyScene13Layout(false);
        if (this.correctorOpen) this.closeCorrector();
        else this.closePortraitPicker();
        this.clearRegionalTimers();
        this.isVisible = false;
        this.container.classList.remove('is-battle-visible');
        if (this.exitBattleBtn) this.exitBattleBtn.style.display = 'none';
        this.currentBattle = null;
        this.currentRegionalUnits = null;
        this.boundRegionalBattleField = null;
        this.currentBattleType = undefined;
        this.regionalSafetyDeadline = 0;
        this.attackerFactionId = null;
        this.defenderFactionId = null;
        this.attackerDisplayFactionId = null;
        this.defenderDisplayFactionId = null;
        this.scene13SidesFlipped = false;
        this.scene13LockedFlip = null;
        this.applyBattleBarOrientation();
        this.resetBattleOverlays(undefined, false);
        this.isCollapsed = false;
        this.updateCollapseState(true);
        if (this.centerBackdrop) this.centerBackdrop.style.display = 'none';
        if (this.centerPanel) this.centerPanel.style.display = 'none';
        if (this.rightPortraitFrame) {
            this.rightPortraitFrame.style.animation = 'none';
            this.rightPortraitFrame.style.display = 'none';
            this.rightPortraitFrame.style.transform = '';
            this.container.classList.remove('has-right-portrait');
        }
        if (this.rightLegionTag) this.rightLegionTag.style.display = 'none';
        if (this.toggleCollapseBtn) this.toggleCollapseBtn.style.display = 'none';
        // 战斗结束：若当前仍有跟随的军团，左下角武将立绘安稳驻留，不随战斗面板收起消失
        if (this.followedArmy && !this.followedArmy.isDestroyed && (this.followedArmy.getTroops?.() ?? 0) > 0) {
            this.showFollowedGeneral(this.followedArmy);
        } else {
            if (this.leftPortraitFrame) this.leftPortraitFrame.style.display = 'none';
            this.container.classList.remove('has-left-portrait');
        }
        if (this.leftTechBox) {
            this.leftTechBox.style.opacity = '0';
            this.leftTechBox.style.display = 'none';
            this.leftTechBox.dataset.sig = '';
            this.leftTechBox.textContent = '';
        }
        if (this.rightTechBox) {
            this.rightTechBox.style.opacity = '0';
            this.rightTechBox.style.display = 'none';
            this.rightTechBox.dataset.sig = '';
            this.rightTechBox.textContent = '';
        }
    }

    /**
     * [2026-08-19 主人指令] 点击退出战斗：
     * 1. 立即隐藏按钮（防连点）；
     * 2. 若处于 13 战斗模式中，调用 Scene13WarLayer.requestExitWithResult() 自动结算；
     * 3. 若处于大地图区域战斗/攻城战中，调用 boundRegionalBattleField.forceResolve() 自动结算；
     * 4. 自动按当前战况与有效战力比秒速结算战果并退出。
     */
    public exitCurrentBattle(): void {
        if (this.exitBattleBtn) this.exitBattleBtn.style.display = 'none';

        const game = (window as any).game;
        if (game?.scene13War?.isActive?.()) {
            game.scene13War.requestExitWithResult();
            return;
        }

        if (this.boundRegionalBattleField && !this.boundRegionalBattleField.isOver) {
            this.boundRegionalBattleField.forceResolve();
            this.hide();
        } else if (this.currentBattle) {
            this.hide();
        }
    }

    /** 切换战斗面板的折叠/展开状态（点击面板顶部箭头避开遮挡战场） */
    public toggleCollapse(): void {
        this.isCollapsed = !this.isCollapsed;
        this.updateCollapseState(false);
    }

    /** 🔴 [2026-08-23 主人定] 战斗面板折叠/展开（13 开战自动折叠、战后恢复）：幂等，同状态不动 */
    public setCollapsed(collapsed: boolean): void {
        if (this.isCollapsed === collapsed) return;
        this.isCollapsed = collapsed;
        this.updateCollapseState(false);
    }

    /** 更新折叠状态渲染 */
    private updateCollapseState(skipAnimation: boolean = false): void {
        if (!this.toggleCollapseBtn) return;
        if (skipAnimation) {
            this.container.style.transition = 'none';
        } else {
            this.container.style.animation = 'none';
            this.container.style.transition = 'transform 0.38s cubic-bezier(0.16, 1, 0.3, 1)';
        }

        if (this.isCollapsed) {
            this.container.classList.add('is-collapsed');
            this.container.style.transform = 'translateY(100%)';
            this.toggleCollapseBtn.innerHTML = `<span>▲</span>`;
            this.toggleCollapseBtn.title = '展开战斗面板 (点击显示)';
        } else {
            this.container.classList.remove('is-collapsed');
            if (!skipAnimation) {
                this.container.style.transform = 'translateY(0)';
            }
            this.toggleCollapseBtn.innerHTML = `<span>▼</span>`;
            this.toggleCollapseBtn.title = '隐藏战斗面板 (点击收起)';
        }
        if (this.scene13LayoutOn) {
            this.toggleCollapseBtn.style.display = 'none';
        }
    }

    /** 区域战结束回调：仅当绑定的战场确实结束时才收尾 */
    public notifyRegionalBattlesEnded(endedFields: BattleField[]): void {
        const bound = this.boundRegionalBattleField;
        if (!bound || !this.isRegionalVisible()) return;
        if (!endedFields.includes(bound)) return;
        this.boundRegionalBattleField = null;
        this.showBattleOutcome(bound.isDraw ? 'draw' : bound.winnerFactionId);
        this.finishRegionalBattle();
    }

    /** 区域战结束：保留短尾展示后关闭 */
    public finishRegionalBattle(): void {
        if (!this.isRegionalVisible() || this.regionalHideTimer) return;
        this.regionalHideTimer = setTimeout(() => {
            this.regionalHideTimer = null;
            if (this.correctorOpen) {
                this.finishRegionalBattle();
                return;
            }
            if (this.currentRegionalUnits) this.hide();
        }, CombatUI.REGIONAL_TAIL_MS);
    }

    private clearRegionalTimers(): void {
        if (this.regionalHideTimer) {
            clearTimeout(this.regionalHideTimer);
            this.regionalHideTimer = null;
        }
    }

    private refreshRegionalSafetyDeadline(): void {
        const bf = this.boundRegionalBattleField;
        if (!bf || bf.isOver) {
            if (this.correctorOpen && this.regionalSafetyDeadline > 0) {
                this.regionalSafetyDeadline = Math.max(this.regionalSafetyDeadline, performance.now() + 15000);
            }
            return;
        }
        const remainingGameSec = Math.max(8, bf.targetDuration - bf.elapsed + 4);
        const wallMs = (remainingGameSec / this.lastTimeScale) * 1000 + CombatUI.REGIONAL_TAIL_MS;
        this.regionalSafetyDeadline = performance.now() + wallMs;
    }

    public update(timeScale: number = 1) {
        this.syncStrategicLineups();
        if (!this.isVisible) return;
        this.lastTimeScale = Math.max(0.1, timeScale);
        if (this.correctorOpen) {
            this.refreshRegionalSafetyDeadline();
            return;
        }

        if (this.boundRegionalBattleField) {
            if (this.boundRegionalBattleField.isOver) {
                if (!this.regionalHideTimer) {
                    const ended = this.boundRegionalBattleField;
                    this.boundRegionalBattleField = null;
                    if (this.isRegionalVisible()) {
                        this.showBattleOutcome(ended.isDraw ? 'draw' : ended.winnerFactionId);
                        this.finishRegionalBattle();
                    }
                }
            } else {
                this.refreshRegionalSafetyDeadline();
                if (this.regionalSafetyDeadline > 0 && performance.now() > this.regionalSafetyDeadline) {
                    console.warn('[CombatUI] 区域战 UI 兜底超时，强制关闭');
                    this.hide();
                    return;
                }
            }
        } else if (
            this.currentRegionalUnits &&
            this.regionalSafetyDeadline > 0 &&
            performance.now() > this.regionalSafetyDeadline
        ) {
            this.hide();
            return;
        }

        try {
            this.updateStats();
        } catch (e) {
            console.warn('[CombatUI] updateStats failed, forcing hide', e);
            this.hide();
        }
    }

    private updateInfo(att: IBattleUnit, def: IBattleUnit, title: string, year: string) {
        const mapName = (u: IBattleUnit) => {
            if (u.unitType === 'city') {
                const eliteName = readSiegeGarrisonEliteName(u.getEntity?.());
                if (eliteName) {
                    return `<div style="text-align: inherit;"><span style="white-space: nowrap;">${eliteName}</span></div>`;
                }
            }
            const match = u.name.match(/(军团|驻军|守军)$/);
            const base = match ? u.name.substring(0, match.index) : u.name;
            const suffix = match ? match[0] : '';
            if (!suffix) {
                return `<div style="text-align: inherit;"><span style="white-space: nowrap;">${base}</span></div>`;
            }
            return `<div style="display: grid; grid-template-columns: max-content max-content; column-gap: 4px; text-align: inherit;"><span style="white-space: nowrap;">${base}</span><span style="opacity: 0.85; font-size: 0.95em; margin-left: 2px; white-space: nowrap;">${suffix}</span></div>`;
        };
        const { unit: attResolved, generalId: attGenId } = this.resolveSideGeneralUnitAndId(att, 'attacker');
        const { unit: defResolved, generalId: rawDefGenId } = this.resolveSideGeneralUnitAndId(def, 'defender');
        const defGenId = (attGenId && rawDefGenId === attGenId) ? undefined : rawDefGenId;

        this.attackerFactionId = attResolved.factionId;
        this.defenderFactionId = defResolved.factionId;
        this.attackerDisplayFactionId = this.displayFactionId(attResolved.factionId, attGenId);
        this.defenderDisplayFactionId = this.displayFactionId(defResolved.factionId, defGenId);
        
        this.updateInfoDirect(mapName(att), mapName(def), title, year, undefined, def);
        
        this.currentBattleKey = title || `battle_${Date.now()}`;
        const attackerPortrait = this.sideElement('attacker', this.leftPortrait, this.rightPortrait);
        const defenderPortrait = this.sideElement('defender', this.leftPortrait, this.rightPortrait);
        this.setPortrait(attackerPortrait, attResolved, attGenId, attResolved.factionId, undefined, 'attacker');
        this.setPortrait(defenderPortrait, defResolved, defGenId, defResolved.factionId, undefined, 'defender', attackerPortrait.src || undefined);
        this.updateGeneralNameTags(attResolved, defResolved);
        this.updateStats();
    }

    private getBattleKindTheme(kindLabel: '野战' | '攻城' | '守城' | '海战'): { color: string; bg: string; border: string } {
        if (kindLabel === '攻城') {
            return { color: '#ffe4dc', bg: 'linear-gradient(180deg, rgba(122, 28, 26, 0.95), rgba(62, 12, 12, 0.98))', border: 'rgba(236, 132, 108, 0.85)' };
        }
        if (kindLabel === '守城' || kindLabel === '海战') {
            return { color: '#d8f3ff', bg: 'linear-gradient(180deg, rgba(18, 64, 98, 0.95), rgba(8, 28, 48, 0.98))', border: 'rgba(104, 192, 232, 0.85)' };
        }
        return { color: '#dcfaea', bg: 'linear-gradient(180deg, rgba(20, 76, 52, 0.95), rgba(8, 34, 22, 0.98))', border: 'rgba(92, 198, 146, 0.85)' };
    }

    /** 江上、湖上打的写「水战」；数据里仍归「海战」一类 */
    private battleKindText(kindLabel: '野战' | '攻城' | '守城' | '海战'): string {
        return kindLabel === '海战' && (window as any).game?.navalWar?.isInland?.() ? '水战' : kindLabel;
    }

    private renderBattleKindBadgeHtml(kindLabel: '野战' | '攻城' | '守城' | '海战'): string {
        const th = this.getBattleKindTheme(kindLabel);
        return `<span class="combat-battle-kind-badge" style="display:inline-flex;align-items:center;padding:2px 7px;margin-right:8px;border-radius:4px;font-family:'Noto Serif SC','SimSun',serif;font-size:11.5px;font-weight:900;line-height:1.15;letter-spacing:1.2px;color:${th.color};background:${th.bg};border:1px solid ${th.border};box-shadow:0 2px 5px rgba(0,0,0,0.78),inset 0 1px 0 rgba(255,255,255,0.16);vertical-align:middle;">${this.battleKindText(kindLabel)}</span>`;
    }

    private syncBattleKindUI(kindLabel: '野战' | '攻城' | '守城' | '海战'): void {
        this.currentBattleKindLabel = kindLabel;
        if (this.techDividerKindBadge) {
            const th = this.getBattleKindTheme(kindLabel);
            this.techDividerKindBadge.textContent = this.battleKindText(kindLabel);
            this.techDividerKindBadge.style.color = th.color;
            this.techDividerKindBadge.style.background = th.bg;
            this.techDividerKindBadge.style.border = `1px solid ${th.border}`;
        }
    }

    private renderBattleTitleBar(titleText: string, yearInput?: number | string | null, suffix?: string): void {
        const formattedTitle = formatBattleTitleWithYear(titleText, yearInput);
        const kindBadgeHtml = this.renderBattleKindBadgeHtml(this.currentBattleKindLabel);
        const titleHtml = `${kindBadgeHtml}<span class="combat-title-text" style="display:inline-block;color:transparent;background:linear-gradient(180deg,#fffbe0 0%,#ffdf73 35%,#d4951a 65%,#8f5a0a 100%);-webkit-background-clip:text;background-clip:text;letter-spacing:inherit;font-weight:900;">${formattedTitle}</span>`;
        this.battleTitle.style.background = 'none';
        this.battleTitle.style.border = 'none';
        this.battleTitle.style.boxShadow = 'none';
        if (this.scene13LayoutOn) {
            this.battleTitle.style.borderRight = 'none';
        }
        if (suffix) {
            const badgeHtml = `<span class="combat-title-badge" style="display:inline-block;padding:2px 7px;border:1px solid rgba(212,175,55,0.75);border-radius:4px;font-size:0.42em;font-weight:700;line-height:1.2;background:rgba(25,18,12,0.85);margin-left:10px;color:#ffdf73;vertical-align:middle;transform:translateY(-3px);letter-spacing:1px;box-shadow:0 2px 6px rgba(0,0,0,0.85),inset 0 0 5px rgba(212,175,55,0.25);">${suffix}</span>`;
            this.battleTitle.innerHTML = `${titleHtml}${badgeHtml}`;
        } else {
            this.battleTitle.innerHTML = titleHtml;
        }
    }

    /** 海战场面开战同步顶部玩家面板中的战型徽记与带年份战役标题 */
    public syncNavalWarStart(title: string, battleYear?: number | null): void {
        this.syncBattleKindUI('海战');
        this.renderBattleTitleBar(title, battleYear ?? null);
    }

    private updateInfoDirect(
        attName: string,
        defName: string,
        title: string,
        year: string,
        description?: string,
        defUnits?: IBattleUnit | IBattleUnit[],
        titleYearHint?: number | string | null,
    ) {
        this.attackerDisplayName = attName;
        this.defenderDisplayName = defName;
        
        let suffix = '';
        const defs = defUnits ? (Array.isArray(defUnits) ? defUnits : [defUnits]) : [];
        const cityUnit = defs.find(u => u.unitType === 'city');
        if (cityUnit) {
            if (Math.abs(getPassGarrisonCombatMultiplier(cityUnit) - 1) > 0.001) suffix = '险要';
            else if (Math.abs(getWonderCityCombatMultiplier(cityUnit) - 1) > 0.001) suffix = '名城';
        }
        
        // 晋级赛开战时已写入轮次和场次，保留到本场结算。
        if (!this.tournamentNames) this.renderBattleTitleBar(title, year || titleYearHint, suffix);
        
        this.battleYear.textContent = year;
        this.battleYear.style.display = year ? 'block' : 'none';

    }

    private updateStats() {
        let attCurrent = 0, attMax = 0;
        let defCurrent = 0, defMax = 0;

        if (this.currentBattle) {
            attCurrent = this.currentBattle.attacker.troops;
            attMax = this.currentBattle.attacker.maxTroops;
            defCurrent = this.currentBattle.defender.troops;
            defMax = this.currentBattle.defender.maxTroops;
        } else if (this.currentRegionalUnits) {
            if (this.boundRegionalBattleField && !this.boundRegionalBattleField.isOver) {
                const info = this.boundRegionalBattleField.getInfo();
                attCurrent = info.attackerTroops;
                defCurrent = info.defenderTroops;
                attMax = Math.max(info.attackerInitial, attCurrent);
                defMax = Math.max(info.defenderInitial, defCurrent);

                const atts = this.boundRegionalBattleField.getAttackerUnits();
                const defs = this.boundRegionalBattleField.getDefenderUnits();
                if (atts.length > 0) this.attackerDisplayName = this.buildWaveGroupedSideName(atts, 'attacker');
                if (defs.length > 0) this.defenderDisplayName = this.buildWaveGroupedSideName(defs, 'defender');
            } else {
                for (const u of this.currentRegionalUnits.attackers) {
                    if (u.isDestroyed) continue;
                    attCurrent += u.troops;
                    attMax += u.maxTroops;
                }
                for (const u of this.currentRegionalUnits.defenders) {
                    if (u.isDestroyed) continue;
                    defCurrent += u.troops;
                    defMax += u.maxTroops;
                }
                if (this.currentRegionalUnits.attackers.length > 0) {
                    this.attackerDisplayName = this.buildWaveGroupedSideName(this.currentRegionalUnits.attackers, 'attacker');
                }
                if (this.currentRegionalUnits.defenders.length > 0) {
                    this.defenderDisplayName = this.buildWaveGroupedSideName(this.currentRegionalUnits.defenders, 'defender');
                }
            }
        }

        // [2026-08-11 13 v2] 13 出兵口互攻期间引擎被冻结（unit.troops 不动），
        // 血槽数字必须改接演出的实时兵力，否则「屏幕上人一直在死、数字纹丝不动」。
        // 只覆盖 current，不动 max —— 血条的三阶段标尺算法（开局居中是铁律）不受影响。
        // 🔴 [2026-11-16] 海战场面同理：引擎冻结，血槽接海战的实时船力折算兵力
        const liveWar = (window as any).game?.scene13War?.getLiveTroops?.() ?? (window as any).game?.navalWar?.getLiveTroops?.();
        if (liveWar) {
            attCurrent = liveWar.attacker;
            defCurrent = liveWar.defender;
            attMax = Math.max(attMax, attCurrent);
            defMax = Math.max(defMax, defCurrent);
        }

        // [13 布局] 跟随战术模式开关（幂等，进出各执行一次）
        this.applyScene13Layout((window as any).game?.scene13War?.isActive?.() === true || (window as any).game?.navalWar?.isActive?.() === true);

        // [军事科技与军团/精锐] 只在 13 战斗模式且非剧本模式下显示（🔴 [2026-10-03 主人令] 剧本模式不用显示科技，双方军团名称与精锐番号也不用留，这一行都隐藏）
        if (this.leftTechBox && this.rightTechBox) {
            const g = (window as any).game;
            const activeWar = g?.scene13War?.isActive?.() === true
                ? g.scene13War
                : (g?.navalWar?.isActive?.() === true ? g.navalWar : null);
            const is13 = !!activeWar;
            this.renderCultureBanners(activeWar);
            if (is13) {
                const sideTechs = activeWar?.getSideTechs?.() ?? { attacker: [], defender: [] };
                this.renderTechSide(
                    this.sideElement('attacker', this.leftTechBox, this.rightTechBox),
                    sideTechs.attacker || [], sideTechs.defender || [], true,
                );
                this.renderTechSide(
                    this.sideElement('defender', this.leftTechBox, this.rightTechBox),
                    sideTechs.defender || [], sideTechs.attacker || [], false,
                );
            } else if (this.leftTechBox.dataset.sig !== '' || this.leftTechBox.style.display !== 'none') {
                this.leftTechBox.dataset.sig = '';
                this.rightTechBox.dataset.sig = '';
                this.leftTechBox.textContent = '';
                this.rightTechBox.textContent = '';
                this.leftTechBox.style.opacity = '0';
                this.leftTechBox.style.display = 'none';
                this.rightTechBox.style.opacity = '0';
                this.rightTechBox.style.display = 'none';
            }
            if (this.techDivider) {
                if (is13 && this.scene13LayoutOn) {
                    this.techDivider.style.display = 'flex';
                    this.techDivider.style.opacity = '1';
                } else {
                    this.techDivider.style.opacity = '0';
                    this.techDivider.style.display = 'none';
                }
            }
        }

        // [2026-10-18 战术模式专属] 武将技集气槽与六计相克/钦定操作栏（置于武将立绘与中央技能/科技区之间）
        this.renderScene13SkillBars();

        // 蓄力收缩：会放技侧立绘随游戏时间缓缩，技能亮相时刻缩到底（脉冲从收缩值弹起）
        this.updatePortraitWinddown();

        // 兵力数值全程严格跟随战斗引擎真实实时扣减，无人工悬停停顿（所见即所得）

        // 第二行名字/兵力 = pickSideNameUnit（本城或开局波次）；立绘/标签 = pickPortraitTagUnit。
        // 其余部队由 updateReinforcements 第三行列出。
        const attUnitsNow = this.boundRegionalBattleField
            ? this.boundRegionalBattleField.getAttackerUnits()
            : (this.currentRegionalUnits?.attackers ?? []);
        const defUnitsNow = this.boundRegionalBattleField
            ? this.boundRegionalBattleField.getDefenderUnits()
            : (this.currentRegionalUnits?.defenders ?? []);
        const attPrimary = attUnitsNow.length > 0
            ? (this.pickSideNameUnit(attUnitsNow, 'attacker') ?? attUnitsNow[0])
            : null;
        const defPrimary = defUnitsNow.length > 0
            ? (this.pickSideNameUnit(defUnitsNow, 'defender') ?? defUnitsNow[0])
            : null;
        const attRegularTroops = attPrimary ? Math.floor(attPrimary.troops) : attCurrent;
        const defRegularTroops = defPrimary ? Math.floor(defPrimary.troops) : defCurrent;
        this.renderSideLabel('attacker', this.attackerDisplayName, attRegularTroops, attCurrent, liveWar?.attackerField);
        this.renderSideLabel('defender', this.defenderDisplayName, defRegularTroops, defCurrent, liveWar?.defenderField);
        this.updateFactionDisplay();
        const attTag = attUnitsNow.length > 0 ? this.pickPortraitTagUnit(attUnitsNow, 'attacker') : null;
        const defTag = defUnitsNow.length > 0 ? this.pickPortraitTagUnit(defUnitsNow, 'defender') : null;
        // 🔴 [2026-09-02 修「战斗结束后面板信息会变」] 总×/技能条每帧按当前单位重算；战斗一结束
        // forceResolve 把败方清零(isDefeated/troops=0)，再重算就拿战损后的单位算 → 八环连乘漂移。
        // 总× 是开战锁定的战斗口径，结算后必须定格，不再重算；血槽照常显示结果（败方归零，与战略地图一致）。
        if (!this.boundRegionalBattleField || !this.boundRegionalBattleField.isOver) {
            this.updateMultiplierBadges(attTag, defTag);
            this.updateSkillBadges(attTag, defTag);
        }

        const total = attCurrent + defCurrent;
        const realAttPct = total > 0 ? (attCurrent / total) * 100 : 50;

        // 视觉微摆：配合 BattleField 三阶段节奏（40%/80%/100%）
        let progress = 0;
        let battleClockSec = 0; // 战斗逻辑秒（= 真实秒）：暂停即停摆
        if (this.currentBattle) {
            const b: any = this.currentBattle;
            battleClockSec = b.elapsed || 0;
            progress = Math.min(1, battleClockSec / Math.max(1, b.targetDuration || 17));
        } else if (this.boundRegionalBattleField && !this.boundRegionalBattleField.isOver) {
            battleClockSec = this.boundRegionalBattleField.elapsed;
            progress = Math.min(1, battleClockSec / Math.max(1, this.boundRegionalBattleField.targetDuration));
        } else {
            progress = 1;
        }

        // 🔴 [2026-08-12 修「只有数字动、条子不动」] 13 期间引擎被冻结，`elapsed` 永远是 0，
        //    上面算出的 progress 就恒为 0 → 血条一辈子停在第一幕（开局居中），只有数字在跳。
        //    改用**演出自己的进度**：双方已消耗的兵力占开局总量的比例。
        //    ✅「开局标尺永远居中」的铁律不破：开战一兵未损 → progress=0 → 仍是第一幕居中，
        //       差距完全靠打出来，和引擎战斗的三幕节奏语义一致。
        if (liveWar) {
            const live0 = (window as any).game?.scene13War?.getInitialTroops?.() ?? (window as any).game?.navalWar?.getInitialTroops?.();
            if (live0 && live0.total > 0) {
                const attSpent = live0.attacker > 0 ? 1 - liveWar.attacker / live0.attacker : 1;
                const defSpent = live0.defender > 0 ? 1 - liveWar.defender / live0.defender : 1;
                const spent = Math.max(attSpent, defSpent, 1 - (liveWar.attacker + liveWar.defender) / live0.total);
                progress = Math.min(1, Math.max(0, spent));
            } else {
                progress = 0;
            }
        }

        // 占优方（=标尺最后崩塌要倒向的一面）：区域性战斗读引擎判定的强方
        const attStronger = this.boundRegionalBattleField
            ? this.boundRegionalBattleField.isAttackerPredictedStronger()
            : realAttPct >= 50;
        
        /** 
         * 第二、三阶段的落点：严格按真实兵力比（realAttPct）显示，
         * 但如果是兵力碾压局，为了防止看不到兵力数字，将标尺截断在 77%（或 23%）位置。
         */
        const lowerBound = 100 - CLASH_STALEMATE_PCT;
        const upperBound = CLASH_STALEMATE_PCT;
        const targetStalematePct = Math.max(lowerBound, Math.min(upperBound, realAttPct));
        
        // 平滑追踪目标落点，防止翻盘时标尺瞬间闪现
        this.smoothedStalematePct += (targetStalematePct - this.smoothedStalematePct) * 0.05;
        const stalematePct = this.smoothedStalematePct;

        // 摇摆走战斗逻辑时钟（2026-08-03 主人定）：周期约 12.6s，平时沉稳缓慢，
        // 只有崩溃段（u^6）才快速下落；暂停即停摆、倍速随战斗同频。谐波 0.2 提供拍频变化感
        // （0.1 时调制太浅，摆动幅度几乎恒定，观感死板）。
        const swingT = battleClockSec * 0.8;
        const swingUnit = Math.sin(swingT) * 0.8 + Math.sin(swingT * 1.4) * 0.2;

        let attPct: number;
        if (total > 0 && (attCurrent <= 0 || defCurrent <= 0)) {
            // 一方已无兵（0 人）：血槽直接一边倒（100% / 0%），不回撤到 77% 保底线
            this.collapseStartAttPct = null;
            attPct = realAttPct;
        } else if (liveWar) {
            // 战术模式（liveWar）：开局从 50% 缓入真实兵力比后，全程按实时兵力比推进，不走 77% 回撤
            this.collapseStartAttPct = null;
            if (progress < PHASE_STALEMATE_START) {
                const enterK = Math.min(1, progress / Math.max(0.0001, PHASE_STALEMATE_START * BAR_ENTER_RATIO_OF_ACT1));
                const eased = Math.pow(enterK, BAR_ACT1_EASE_POWER);
                attPct = 50 + (realAttPct - 50) * eased + swingUnit * BAR_SWING_ACT1;
            } else {
                attPct = realAttPct + swingUnit * BAR_SWING_ACT2_TO;
            }
        } else if (progress < PHASE_STALEMATE_START) {
            // 第一阶段（12 秒）：开局标尺在**正中**（铁律，勿改），整段 12 秒逐步爬向真实兵力比，
            // 到本阶段末刚好到位；**不封顶**。与第二阶段的 12 秒接起来 = 24 秒连续逐步移动。
            this.collapseStartAttPct = null;
            const enterK = Math.min(1, progress / Math.max(0.0001, PHASE_STALEMATE_START * BAR_ENTER_RATIO_OF_ACT1));
            // 「相持」= 前期几乎黏在中间，越往后拉得越开（幂次缓入，不是匀速也不是 smoothstep）。
            // smoothstep 在半程就走完一半，看着像匀速滑——相持感不够，主人否掉了。
            const eased = Math.pow(enterK, BAR_ACT1_EASE_POWER);
            attPct = 50 + (realAttPct - 50) * eased + swingUnit * BAR_SWING_ACT1;
        } else if (progress < PHASE_COLLAPSE_START) {
            // 第二阶段（12 秒）：保持在真实兵力比位置，不提前回撤，仅逐步放大摇摆幅度
            this.collapseStartAttPct = null;
            const k = (progress - PHASE_STALEMATE_START) / (PHASE_COLLAPSE_START - PHASE_STALEMATE_START);
            const swingAmp = BAR_SWING_ACT2_FROM + (BAR_SWING_ACT2_TO - BAR_SWING_ACT2_FROM) * k;
            attPct = realAttPct + swingUnit * swingAmp;
        } else {
            // 第三阶段（6 秒）：只在第三阶段初，如果是碾压局，才回撤到 77% (stalematePct) 保底线。
            if (this.collapseStartAttPct === null || (this.collapseStartAttPct > 50) !== (stalematePct > 50)) {
                this.collapseStartAttPct = realAttPct; // 从第二阶段末尾（真实兵力比）开始回撤
            }
            const s = Math.min(1, (progress - PHASE_COLLAPSE_START) / Math.max(0.0001, 1 - PHASE_COLLAPSE_START));
            
            if (s < BAR_CLIFF_START) {
                // 在前 5 秒内，利用开头的 1 秒（s = 1/6）完成平滑回撤
                const retreatK = Math.min(1, s / (1 / 6));
                const easedRetreat = retreatK * retreatK * (3 - 2 * retreatK); // smoothstep
                const hold = this.collapseStartAttPct + (stalematePct - this.collapseStartAttPct) * easedRetreat;
                attPct = hold + swingUnit * BAR_SWING_ACT3;
            } else {
                // 断崖段：u^6 瞬间崩塌，直接推到底（100/0），方向读真实胜负，不再留给宣判撞底。
                const u = (s - BAR_CLIFF_START) / (1 - BAR_CLIFF_START);
                const hold = this.collapseStartAttPct + (stalematePct - this.collapseStartAttPct); // 回撤终点
                const cliff = attStronger ? 100 : 0;
                attPct = hold + (cliff - hold) * Math.pow(u, 6) + swingUnit * BAR_SWING_ACT3 * (1 - u);
            }
        }
        attPct = Math.max(0, Math.min(100, attPct));

        const visualLeftPct = this.scene13SidesFlipped ? 100 - attPct : attPct;
        // 每写一次就新起 4 个 0.45s 过渡，逐帧写会越攒越多、排版越来越慢（案例 R）：挪不到 0.1%（约 2 像素）就不写，撞到两头必写
        const barMoved = visualLeftPct !== this.barWrittenPct
            && (visualLeftPct === 0 || visualLeftPct === 100 || !(Math.abs(visualLeftPct - this.barWrittenPct) < 0.1));
        if (!this.outcomeLocked && barMoved) {
            this.barWrittenPct = visualLeftPct;
            this.attackerBar.style.width = `${visualLeftPct}%`;
            this.clashEffect.style.left = `calc(${visualLeftPct}% - 8px)`;
            this.leftBarTroopsBadge.style.right = `clamp(${uiPx(84)}, calc(${100 - visualLeftPct}% + ${uiPx(20)}), calc(100% - ${uiPx(68)}))`;
            this.rightBarTroopsBadge.style.left = `clamp(${uiPx(84)}, calc(${visualLeftPct}% + ${uiPx(20)}), calc(100% - ${uiPx(68)}))`;
        }

        // 溃败预兆（2026-07-18 主人定 P2）：第三幕起，落后方立绘渐染血红+变暗、名牌闪烁——高潮前的情绪铺垫；
        // 定格后（outcomeLocked）交给 showBattleOutcome 的褪灰，不插手
        // 🔴 [2026-12-27 主人报「战术模式，立绘总是闪」] 只用于战略地图的短仗：战术战的末段长达几十秒，
        //    兵力接近时红光还会在两边来回跳，战术模式（liveWar）一律不做
        if (!liveWar && !this.outcomeLocked && progress >= PHASE_COLLAPSE_START && total > 0 && attCurrent !== defCurrent) {
            const k = Math.min(1, (progress - PHASE_COLLAPSE_START) / Math.max(0.0001, 1 - PHASE_COLLAPSE_START));
            const attBehind = attCurrent < defCurrent;
            const behindSide: 'attacker' | 'defender' = attBehind ? 'attacker' : 'defender';
            const aheadSide: 'attacker' | 'defender' = attBehind ? 'defender' : 'attacker';
            const behindImg = this.sideElement(behindSide, this.leftPortrait, this.rightPortrait);
            const aheadImg = this.sideElement(aheadSide, this.leftPortrait, this.rightPortrait);
            const behindTag = this.sideElement(behindSide, this.leftGeneralNameTag, this.rightGeneralNameTag);
            const aheadTag = this.sideElement(aheadSide, this.leftGeneralNameTag, this.rightGeneralNameTag);
            aheadImg.style.filter = '';
            aheadTag.style.opacity = '';
            behindImg.style.filter =
                `drop-shadow(0 0 ${6 + 8 * k}px rgba(255, 40, 20, ${0.3 + 0.25 * k})) brightness(${1 - 0.06 * k})`;
            behindTag.style.opacity = `${0.45 + 0.55 * Math.abs(Math.sin(performance.now() / 160))}`;
        } else if (!this.outcomeLocked) {
            // 未进第三幕（或战平）：清掉两側残留（resetBattleOverlays 开场已清，这里防同场拉锯反复）
            this.leftPortrait.style.filter = '';
            this.rightPortrait.style.filter = '';
            this.leftGeneralNameTag.style.opacity = '';
            this.rightGeneralNameTag.style.opacity = '';
        }

        // --- 优劣均 兵力状态指示器 ---
        const bfRatio = this.boundRegionalBattleField ? this.boundRegionalBattleField.getInitialAttDefRatio() : (attMax / Math.max(1, defMax));
        const attAdvantage = bfRatio > 1.5;
        const attDisadvantage = bfRatio < 0.67;

        const setActive = (el: HTMLDivElement, theme: 'you' | 'lie' | 'jun') => {
            if (this.scene13LayoutOn && el === this.indicatorJun) {
                el.style.display = 'none';
                return;
            }
            el.style.display = 'inline-flex';
            el.style.transition = 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)';
            if (theme === 'you') {
                el.style.color = '#FFF2D4'; // 柔和的鎏金色
                el.style.background = 'linear-gradient(135deg, rgba(135, 90, 12, 0.96), rgba(45, 22, 6, 0.98))';
                el.style.borderColor = 'rgba(255, 200, 50, 0.9)';
                el.style.boxShadow = '0 0 12px rgba(255, 184, 0, 0.55), inset 0 0 8px rgba(255, 184, 0, 0.3)';
                el.style.textShadow = '0 0 6px rgba(255, 184, 0, 0.85)';
            } else if (theme === 'lie') {
                el.style.color = '#FFD4D4'; // 柔和的血月色
                el.style.background = 'linear-gradient(135deg, rgba(105, 22, 22, 0.96), rgba(35, 6, 6, 0.98))';
                el.style.borderColor = 'rgba(255, 75, 60, 0.88)';
                el.style.boxShadow = '0 0 12px rgba(255, 59, 48, 0.55), inset 0 0 8px rgba(255, 59, 48, 0.3)';
                el.style.textShadow = '0 0 6px rgba(255, 59, 48, 0.85)';
            } else if (theme === 'jun') {
                el.style.color = '#D4F4FF'; // 柔和的冰蓝色
                el.style.background = 'linear-gradient(135deg, rgba(18, 70, 105, 0.96), rgba(6, 22, 42, 0.98))';
                el.style.borderColor = 'rgba(60, 220, 255, 0.88)';
                el.style.boxShadow = '0 0 12px rgba(0, 229, 255, 0.5), inset 0 0 8px rgba(0, 229, 255, 0.3)';
                el.style.textShadow = '0 0 6px rgba(0, 229, 255, 0.85)';
            }
        };

        const setInactive = (el: HTMLDivElement) => {
            el.style.display = 'none';
        };

        const indSig = `${this.scene13LayoutOn ? 1 : 0}|${this.scene13SidesFlipped ? 1 : 0}|${attAdvantage ? 'A' : attDisadvantage ? 'D' : 'J'}`;
        if (this.indicatorJun.dataset.indSig !== indSig) {
            this.indicatorJun.dataset.indSig = indSig;
            setInactive(this.indicatorLeftYou);
            setInactive(this.indicatorLeftLie);
            setInactive(this.indicatorRightYou);
            setInactive(this.indicatorRightLie);
            setInactive(this.indicatorJun);

            if (attAdvantage) {
                setActive(this.sideElement('attacker', this.indicatorLeftYou, this.indicatorRightYou), 'you');
                setActive(this.sideElement('defender', this.indicatorLeftLie, this.indicatorRightLie), 'lie');
            } else if (attDisadvantage) {
                setActive(this.sideElement('attacker', this.indicatorLeftLie, this.indicatorRightLie), 'lie');
                setActive(this.sideElement('defender', this.indicatorLeftYou, this.indicatorRightYou), 'you');
            } else {
                setActive(this.indicatorJun, 'jun');
            }
        }

    }

    private wireGeneralNameTagClicks(): void {
        for (const tag of [this.leftGeneralNameTag, this.rightGeneralNameTag]) {
            tag.addEventListener('click', (e) => {
                e.stopPropagation();
                if (!this.correctorOpen) return;
                const gid = tag.dataset.generalId;
                const side = tag.dataset.side as 'attacker' | 'defender' | undefined;
                if (!gid || !side || !getGeneralRecordByGeneralId(gid)) return;
                void this.openPortraitPicker(gid, side);
            });
        }
    }

    /** 解析立绘与名牌共用的主将单位及 generalId（含指挥官回退与攻城驻将兜底，确保立绘与名牌永远同一个人） */
    private resolveSideGeneralUnitAndId(
        unit: IBattleUnit,
        side: 'attacker' | 'defender',
    ): { unit: IBattleUnit; generalId: string | undefined } {
        let resolvedUnit = unit;
        let generalId = unit.generalId;
        let rec = generalId ? getGeneralRecordByGeneralId(generalId) : null;
        if (!rec) {
            const cmd = this.resolvePowerBadgeUnit(unit, side);
            const cmdRec = cmd.generalId ? getGeneralRecordByGeneralId(cmd.generalId) : null;
            if (cmdRec) {
                resolvedUnit = cmd;
                generalId = cmd.generalId;
                rec = cmdRec;
            }
        }
        if (!rec && side === 'defender') {
            const ent = unit.getEntity?.() as {
                _firstBattleDefenderGeneralId?: string;
                _siegeGarrisonGeneralId?: string;
            } | undefined;
            const fallbackGid = ent?._firstBattleDefenderGeneralId ?? ent?._siegeGarrisonGeneralId;
            if (fallbackGid && getGeneralRecordByGeneralId(fallbackGid)) {
                generalId = fallbackGid;
            }
        }
        return { unit: resolvedUnit, generalId };
    }

    private fillGeneralNameTag(
        tag: HTMLDivElement,
        unit: IBattleUnit,
        side: 'attacker' | 'defender',
    ): void {
        /* 🔴 [2026-09-18 主人报障「朱棣怎么是封建时代中原军团？必须一套数据」]
         *   名牌与军团名必须同源：名字取自谁，军团名/精锐番号就取谁，永远是同一支军队。 */
        const { unit: nameUnit, generalId } = this.resolveSideGeneralUnitAndId(unit, side);
        const rec = generalId ? getGeneralRecordByGeneralId(generalId) : null;
        const famousBadge = this.sideElement(side, this.leftFamousBadge, this.rightFamousBadge);
        const legionTag = this.sideElement(side, this.leftLegionTag, this.rightLegionTag);
        const legionName = this.resolveUnitLegionName(nameUnit, side);
        // 🔴 [2026-09-19 主人定] 战术模式中，武将名字下写势力
        const factionName = this.resolveUnitFactionDisplayName(nameUnit, side, generalId);
        if (rec) {
            tag.textContent = rec.generalName;
            tag.style.display = 'block';
            tag.dataset.generalId = generalId!;
            if (generalId && getGeneralProfile(generalId)?.tier === 'famous') {
                famousBadge.style.display = 'block';
            } else {
                famousBadge.style.display = 'none';
            }
        } else if (factionName || nameUnit.unitType === 'city') {
            // 🔴 [2026-12-27 主人「怎么不显示人名呀，请修复」] 有立绘就有名字：没有武将的守军、军团叫「势力＋武将」
            tag.textContent = factionName ? namelessGeneralName(factionName) : '武将';
            tag.style.display = 'block';
            delete tag.dataset.generalId;
            famousBadge.style.display = 'none';
        } else {
            tag.textContent = '';
            tag.style.display = 'none';
            delete tag.dataset.generalId;
            famousBadge.style.display = 'none';
        }
        const eliteName = (nameUnit.unitType === 'city')
            ? readSiegeGarrisonEliteName(nameUnit.getEntity?.())
            : (nameUnit.getEntity?.() ? getLegionEliteLegionName(nameUnit.getEntity()) : null);
        const resolvedElite = (generalId ? getGeneralEliteLegionName(generalId) : null) ?? eliteName ?? (nameUnit.factionId ? (getFactionEliteConfig(nameUnit.factionId)?.name ?? null) : null);
        if (side === 'attacker') {
            if (legionName) this.currentAttackerLegionName = legionName;
            if (resolvedElite) this.currentAttackerEliteName = resolvedElite;
        } else {
            if (legionName) this.currentDefenderLegionName = legionName;
            if (rec) this.defenderGarrisonLabel = '';
            // 🔴 [2026-12-28 主人令] 本城守军无武将：精锐栏显示「据点名＋驻军」
            else if (nameUnit.unitType === 'city') {
                const cityEnt = nameUnit.getEntity?.() as { name?: string } | undefined;
                const cityName = cityEnt?.name?.trim()
                    || (this.boundRegionalBattleField as any)?.getCity?.()?.name?.trim()
                    || nameUnit.name?.replace(/(驻军|守军)$/, '').trim()
                    || '';
                this.defenderGarrisonLabel = cityName ? `${cityName}驻军` : '驻军';
            }
            if (this.defenderGarrisonLabel) this.currentDefenderEliteName = '';
            else if (resolvedElite) this.currentDefenderEliteName = resolvedElite;
        }
        if (factionName && (rec || nameUnit.factionId)) {
            legionTag.textContent = factionName;
            legionTag.style.display = 'block';
            legionTag.title = `所属势力：${factionName}`;
        } else {
            legionTag.textContent = '';
            legionTag.style.display = 'none';
        }


        tag.dataset.side = side;
        this.refreshGeneralNameTagInteract();
    }

    private updateGeneralNameTags(attacker: IBattleUnit, defender: IBattleUnit): void {
        if (this.tournamentNames) return;
        if (!this.lineupLeads(0)) this.fillGeneralNameTag(this.sideElement('attacker', this.leftGeneralNameTag, this.rightGeneralNameTag), attacker, 'attacker');
        if (!this.lineupLeads(1)) this.fillGeneralNameTag(this.sideElement('defender', this.leftGeneralNameTag, this.rightGeneralNameTag), defender, 'defender');
    }

    /** F2 关：名牌/立绘均不可点；F2 开：仅名牌虚线可点 */
    private refreshGeneralNameTagInteract(): void {
        for (const tag of [this.leftGeneralNameTag, this.rightGeneralNameTag]) {
            const gid = tag.dataset.generalId;
            const interactive =
                this.correctorOpen &&
                !!gid &&
                !!getGeneralRecordByGeneralId(gid) &&
                !this.portraitPickerOpen;
            tag.style.pointerEvents = interactive ? 'auto' : 'none';
            tag.style.cursor = interactive ? 'pointer' : 'default';
            tag.style.outline = interactive ? '2px dashed rgba(232,200,120,0.7)' : 'none';
            tag.style.outlineOffset = interactive ? '3px' : '';
            tag.title = interactive ? 'F2：点击选择文件夹并绑定立绘' : '';
        }
        this.refreshPortraitPointerState();
    }

    /** 立绘框：F2 关整框不可点；F2 开大立绘框与副将立绘均可点选切换，名牌可点绑图 */
    private refreshPortraitPointerState(): void {
        const dev = this.correctorOpen;
        const selectable = dev && !this.portraitPickerOpen;
        for (const frame of [this.leftPortraitFrame, this.rightPortraitFrame]) {
            frame.style.pointerEvents = dev ? 'auto' : 'none';
            frame.style.cursor = selectable ? 'pointer' : 'default';
        }
        for (const img of [this.leftPortrait, this.rightPortrait]) {
            img.style.pointerEvents = 'none';
            img.style.cursor = 'default';
        }
        for (const column of this.lineupPortraits ?? []) {
            column.classList.toggle('qt-f2-open', dev);
            for (const card of column.querySelectorAll<HTMLElement>('.qt-general')) {
                card.classList.toggle('qt-f2-selectable', selectable && !card.classList.contains('qt-leading'));
                if (!dev) card.classList.remove('qt-f2-selected');
            }
        }
    }

    private buildPortraitPickerPanel(): HTMLDivElement {
        const panel = document.createElement('div');
        panel.id = 'portrait-picker-panel';
        panel.style.cssText = `
            position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%);
            display: none; flex-direction: column; gap: 10px;
            width: min(720px, 92vw); max-height: 78vh;
            background: rgba(12, 10, 8, 0.97); border: 1px solid #8a7038; border-radius: 12px;
            padding: 14px 16px; z-index: 2147483100;
            font-family: "Noto Serif SC","Microsoft YaHei",serif; color: #e8e0d0;
            box-shadow: 0 12px 40px rgba(0,0,0,0.75); pointer-events: auto;
        `;
        panel.innerHTML = `
            <div class="pp-title" style="font-size:15px;font-weight:700;color:#f5d78e;"></div>
            <div class="pp-hint" style="font-size:12px;color:#9a8f7a;line-height:1.45;">
                选文件夹 → 点图 →「选定」→ 微调 → <b>Enter 写盘</b>（继续）或 <b>Esc 写盘并关</b>。
            </div>
            <label class="pp-folder-row" style="display:flex;align-items:center;gap:8px;font-size:13px;">
                <span style="color:#c4b89a;white-space:nowrap;min-width:3.5em;">文件夹</span>
                <select class="pp-folder-select" style="flex:1;min-width:0;padding:6px 8px;background:#1a1814;color:#e8e0d0;border:1px solid #4a4238;border-radius:5px;"></select>
            </label>
            <div class="pp-grid" style="
                display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
                gap: 10px; overflow: auto; max-height: 52vh; padding: 4px;
            "></div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;">
                <button type="button" class="pp-btn pp-btn-bind" disabled>选定</button>
                <button type="button" class="pp-btn pp-btn-close">关闭</button>
            </div>
            <div class="pp-status" style="font-size:12px;color:#9fd4a8;min-height:1.2em;"></div>
        `;
        const style = document.createElement('style');
        style.textContent = `
            #portrait-picker-panel .pp-btn {
                background:#2a2620;color:#e8e0d0;border:1px solid #4a4238;border-radius:5px;
                padding:8px 14px;cursor:pointer;font-size:13px;
            }
            #portrait-picker-panel .pp-btn:hover:not(:disabled) { background:#3a342c; }
            #portrait-picker-panel .pp-btn-bind { background:#4a3820;border-color:#8a7038;color:#fff8e8; }
            #portrait-picker-panel .pp-btn:disabled { opacity:0.45;cursor:not-allowed; }
            #portrait-picker-panel .pp-thumb {
                border:2px solid transparent;border-radius:6px;cursor:pointer;overflow:hidden;
                background:#1a1814; aspect-ratio:3/4;
            }
            #portrait-picker-panel .pp-thumb img { width:100%;height:100%;object-fit:cover;display:block; }
            #portrait-picker-panel .pp-thumb.pp-selected { border-color:#e8c878; box-shadow:0 0 12px rgba(232,200,120,0.45); }
        `;
        document.head.appendChild(style);

        this.portraitPickerTitle = panel.querySelector('.pp-title');
        this.portraitPickerFolderSelect = panel.querySelector('.pp-folder-select') as HTMLSelectElement;
        this.portraitPickerGrid = panel.querySelector('.pp-grid');
        this.portraitPickerStatus = panel.querySelector('.pp-status');
        this.portraitPickerFolderSelect.addEventListener('change', () => {
            this.portraitPickerFolder = this.portraitPickerFolderSelect?.value || '/assets/inbox/';
            this.portraitPickerSelectedPath = null;
            const bindBtn = this.portraitPickerPanel?.querySelector('.pp-btn-bind') as HTMLButtonElement | null;
            if (bindBtn) bindBtn.disabled = true;
            void this.renderPortraitPickerGrid();
        });
        const bindBtn = panel.querySelector('.pp-btn-bind') as HTMLButtonElement;
        const closeBtn = panel.querySelector('.pp-btn-close') as HTMLButtonElement;
        bindBtn.addEventListener('mousedown', (e) => e.preventDefault());
        closeBtn.addEventListener('mousedown', (e) => e.preventDefault());
        bindBtn.addEventListener('click', () => void this.bindSelectedPortrait());
        closeBtn.addEventListener('click', () => this.closePortraitPicker());
        document.body.appendChild(panel);
        return panel;
    }

    private inferDefaultPortraitFolder(rec: { portrait: string }): string {
        return extractPortraitFolder(rec.portrait) ?? '/assets/inbox/';
    }

    private async loadPortraitPickerCatalog(): Promise<void> {
        try {
            const res = await fetch('/api/portrait-picker-catalog');
            const data = res.ok ? await res.json() : null;
            if (data?.ok && Array.isArray(data.catalog)) {
                this.portraitPickerCatalog = data.catalog;
            }
        } catch {
            this.portraitPickerCatalog = [];
        }
    }

    private populatePortraitPickerFolderSelect(): void {
        if (!this.portraitPickerFolderSelect) return;
        this.portraitPickerFolderSelect.innerHTML = '';
        const folders = this.portraitPickerCatalog.length > 0
            ? this.portraitPickerCatalog
            : [{ folder: '/assets/inbox/', label: 'inbox', images: [] }];
        for (const row of folders) {
            const opt = document.createElement('option');
            opt.value = row.folder;
            const n = row.images.length;
            opt.textContent = n > 0 ? `${row.label}（${n}）` : row.label;
            this.portraitPickerFolderSelect.appendChild(opt);
        }
        const has = folders.some((f) => f.folder === this.portraitPickerFolder);
        if (!has) this.portraitPickerFolder = folders[0]?.folder ?? '/assets/inbox/';
        this.portraitPickerFolderSelect.value = this.portraitPickerFolder;
    }

    private async openPortraitPicker(generalId: string, side: 'attacker' | 'defender'): Promise<void> {
        if (!this.correctorOpen) return;
        const rec = getGeneralRecordByGeneralId(generalId);
        if (!rec) {
            this.setCorrectorStatus(`⚠ ${generalId} 未入 FactionGenerals.ts，无法绑定`);
            return;
        }
        if (!this.portraitPickerPanel) this.portraitPickerPanel = this.buildPortraitPickerPanel();
        this.portraitPickerOpen = true;
        this.portraitPickerGeneralId = generalId;
        this.portraitPickerSide = side;
        this.portraitPickerTargetKey = this.correctorMainPreview?.side === side
            ? this.correctorMainPreview.targetKey
            : side;
        this.portraitPickerSelectedPath = null;
        this.bumpPortraitPickerCatalogRev();
        this.portraitPickerFolder = this.inferDefaultPortraitFolder(rec);
        this.portraitPickerPanel.style.display = 'flex';
        if (this.portraitPickerStatus) this.portraitPickerStatus.textContent = '加载文件夹…';
        await this.loadPortraitPickerCatalog();
        this.populatePortraitPickerFolderSelect();
        if (this.portraitPickerTitle) {
            this.portraitPickerTitle.textContent =
                `绑定立绘 · ${rec.generalName}（${generalId}）`;
        }
        const bindBtn = this.portraitPickerPanel.querySelector('.pp-btn-bind') as HTMLButtonElement;
        bindBtn.disabled = true;
        await this.renderPortraitPickerGrid();
        this.refreshGeneralNameTagInteract();
    }

    private closePortraitPicker(): void {
        this.portraitPickerOpen = false;
        this.portraitPickerGeneralId = null;
        this.portraitPickerSide = null;
        this.portraitPickerTargetKey = null;
        this.portraitPickerSelectedPath = null;
        this.portraitPickerCatalog = [];
        if (this.portraitPickerPanel) this.portraitPickerPanel.style.display = 'none';
        this.refreshGeneralNameTagInteract();
    }

    private async renderPortraitPickerGrid(): Promise<void> {
        if (!this.portraitPickerGrid) return;
        this.portraitPickerGrid.innerHTML = '';
        const folder = this.portraitPickerFolder;
        const generalId = this.portraitPickerGeneralId;
        const row = this.portraitPickerCatalog.find((c) => c.folder === folder);
        const images = row?.images ?? [];
        const destHint = generalId ? `${folder}${generalId}.webp` : '';

        if (images.length === 0) {
            this.portraitPickerGrid.innerHTML =
                `<div style="grid-column:1/-1;color:#b8a890;font-size:13px;padding:12px;">` +
                `文件夹 <code>${folder}</code> 暂无 PNG。可将新图放入 <code>public${folder}</code> 后切换文件夹刷新。</div>`;
            if (this.portraitPickerStatus) {
                this.portraitPickerStatus.textContent = destHint
                    ? `目标：${destHint} · 当前文件夹无图`
                    : '当前文件夹无图';
            }
            return;
        }
        const bindBtn = this.portraitPickerPanel?.querySelector('.pp-btn-bind') as HTMLButtonElement | null;
        if (generalId && destHint && images.some((p) => p.endsWith(`/${generalId}.webp`))) {
            const cell = document.createElement('div');
            cell.className = 'pp-thumb pp-current';
            cell.style.borderColor = 'rgba(120,200,255,0.85)';
            cell.style.cursor = 'default';
            cell.title = `当前：${generalId}.webp（写盘后的正式文件）`;
            cell.appendChild(this.createPortraitPickerThumbImg(destHint, `${generalId}.webp`));
            const cap = document.createElement('div');
            cap.textContent = '当前';
            cap.style.cssText = 'position:absolute;bottom:2px;left:0;right:0;text-align:center;font-size:10px;color:#a8d8ff;background:rgba(0,0,0,0.55);';
            cell.style.position = 'relative';
            cell.appendChild(cap);
            this.portraitPickerGrid.appendChild(cell);
        }
        for (const webPath of images) {
            // 绑图目标文件已在上方「当前」格展示，不再作为待选素材
            if (generalId && webPath.endsWith(`/${generalId}.webp`)) {
                continue;
            }
            const cell = document.createElement('div');
            cell.className = 'pp-thumb';
            const fileName = webPath.split('/').pop() ?? webPath;
            cell.title = fileName;
            if (generalId && fileName === `${generalId}.webp`) {
                cell.classList.add('pp-current');
                cell.style.borderColor = 'rgba(120,200,255,0.55)';
            }
            cell.appendChild(this.createPortraitPickerThumbImg(webPath, fileName));
            cell.addEventListener('click', () => {
                this.portraitPickerGrid?.querySelectorAll('.pp-thumb.pp-selected').forEach((el) => {
                    el.classList.remove('pp-selected');
                });
                cell.classList.add('pp-selected');
                this.portraitPickerSelectedPath = webPath;
                if (bindBtn) bindBtn.disabled = false;
                if (this.portraitPickerStatus) {
                    this.portraitPickerStatus.textContent = `已选：${fileName} → 绑定为 ${destHint}`;
                }
            });
            this.portraitPickerGrid.appendChild(cell);
        }
        if (this.portraitPickerStatus) {
            this.portraitPickerStatus.textContent =
                `${folder} 共 ${images.length} 张 · 绑定为 ${destHint}`;
        }
    }

    private bindSelectedPortrait(): void {
        const generalId = this.portraitPickerGeneralId;
        const side = this.portraitPickerSide;
        const targetKey = this.portraitPickerTargetKey ?? side;
        const sourcePath = this.portraitPickerSelectedPath;
        const targetFolder = this.portraitPickerFolder;
        if (!generalId || !side || !targetKey || !sourcePath || !targetFolder) return;

        if (this.correctorTargetKey !== targetKey) {
            this.syncCurrentCorrectorDraftToData();
        }

        const destPath = `${targetFolder}${generalId}.webp`;
        this.portraitBindStaging = this.portraitBindStaging.filter(
            (b) => b.generalId !== generalId && b.targetKey !== targetKey,
        );
        this.portraitBindStaging.push({ generalId, sourcePath, targetFolder, side, targetKey, destPath });
        // 选定后立即注册运行时路径并同步武将立绘覆盖，避免战术界面重绘时又被旧档案路径或随机回落图覆盖
        registerPortraitPathRuntime(sourcePath, generalId);
        setGeneralPortraitOverride(generalId, sourcePath);

        this.correctorSide = side;
        this.correctorTargetKey = targetKey;
        this.highlightCorrectorTarget();
        this.renderCorrectorTargets();
        this.portraitSourceFacing[side] = resolvePortraitSourceFacing(undefined, sourcePath);
        this.applyPortraitFacing(side);

        const img = this.sideElement(side, this.leftPortrait, this.rightPortrait);
        // 用源图已有的调校初始化草稿，让预览立即以调好的状态显示
        // 按自身路径优先解析（resolvePortraitAdjust 内部会自身→canonical→文件夹兜底）
        const sourceAdj = resolvePortraitAdjust(sourcePath, this.correctorData);
        this.correctorDraft = { scale: sourceAdj.scale, offsetX: sourceAdj.offsetX, offsetY: sourceAdj.offsetY };
        // 同时把调校值写入 destPath，并标记 dirty
        // 这样即使用户不动滑块直接关 F2，下场战斗也会用正确的位置
        if (this.canPersistPortraitPath(destPath)) {
            this.correctorData.images = this.correctorData.images ?? {};
            this.correctorData.images[destPath] = { ...this.correctorDraft };
            this.correctorDirtyPaths.add(destPath);
        }
        this.renderCorrectorReadout();
        const boundPath = this.correctorPath();
        applyPortraitAdjustToElement(img, boundPath, this.correctorData);
        if (targetKey !== side) {
            const cardTarget = this.collectCorrectorTargets().find((t) => t.key === targetKey);
            if (cardTarget) {
                cardTarget.img.dataset.portraitPath = destPath;
                cardTarget.img.src = `${sourcePath}?v=${Date.now()}`;
                applyPortraitAdjustToElement(cardTarget.img, boundPath, this.correctorData);
            }
        }

        let loaded = false;
        const onPortraitLoaded = () => {
            if (loaded) return;
            loaded = true;
            img.onload = null;
            img.onerror = null;
            this.applyPortraitFacing(side);
            applyPortraitAdjustToElement(img, boundPath, this.correctorData);
            this.scheduleCorrectorCrosshairRefresh();
        };
        img.onload = onPortraitLoaded;
        img.onerror = () => {
            img.onload = null;
            img.onerror = null;
            this.setCorrectorStatus(`⚠ 立绘预览加载失败：${sourcePath}`);
        };
        img.style.visibility = '';
        img.removeAttribute('src');
        img.src = `${sourcePath}?v=${Date.now()}`;
        if (img.complete && img.naturalWidth > 0) onPortraitLoaded();

        this.closePortraitPicker();
        this.setCorrectorStatus(
            `✓ 已选定 ${generalId}.webp · 微调后 Enter 写盘（不关 F2）`,
        );
        this.refreshGeneralNameTagInteract();
    }

    private createIndicatorNode(text: string): HTMLDivElement {
        const el = document.createElement('div');
        el.textContent = text;
        el.style.cssText = `
            width: ${uiPx(25)};
            height: ${uiPx(25)};
            display: none;
            align-items: center;
            justify-content: center;
            text-align: center;
            font-family: 'Noto Serif SC', serif;
            font-size: ${uiPx(15)};
            font-weight: 900;
            color: rgba(255, 255, 255, 0.3);
            background: rgba(20, 20, 20, 0.85);
            border: 1px solid rgba(100, 100, 100, 0.5);
            border-radius: 4px;
            box-shadow: 0 2px 6px rgba(0,0,0,0.85);
            transition: all 0.3s ease;
        `;
        return el;
    }

    private createPortraitMinimizeBtn(side: 'left' | 'right'): HTMLButtonElement {
        const btn = document.createElement('button');
        btn.className = `combat-portrait-min-btn is-${side}`;
        btn.type = 'button';
        btn.textContent = this.isPortraitMinimized ? '▲' : '▼';
        btn.title = this.isPortraitMinimized ? '还原立绘' : '最小化立绘';
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.togglePortraitMinimize();
        });
        return btn;
    }

    public togglePortraitMinimize(): void {
        this.setPortraitMinimized(!this.isPortraitMinimized);
    }

    public setPortraitMinimized(minimized: boolean): void {
        this.isPortraitMinimized = minimized;
        try {
            localStorage.setItem('combat_portrait_minimized', String(minimized));
        } catch {
            // ignore storage error
        }
        for (const frame of [this.leftPortraitFrame, this.rightPortraitFrame]) {
            if (frame) {
                frame.style.animation = 'none';
                frame.classList.toggle('is-minimized', minimized);
            }
        }
        for (const btn of [this.leftMinBtn, this.rightMinBtn]) {
            if (btn) {
                btn.textContent = minimized ? '▲' : '▼';
                btn.title = minimized ? '还原立绘' : '最小化立绘';
            }
        }
        this.fitScene13TechBoxes();
    }

    private createGeneralNameTag(side: 'left' | 'right'): HTMLDivElement {
        const tag = document.createElement('div');
        tag.className = 'combat-general-name-tag';
        tag.dataset.side = side === 'left' ? 'attacker' : 'defender';
        tag.style.cssText = `
            position: absolute;
            bottom: 52%;
            ${side === 'left' ? 'right' : 'left'}: -${uiPx(25)};
            writing-mode: vertical-rl;
            text-orientation: upright;
            font-family: 'Noto Serif SC', serif;
            font-size: ${uiPx(18)};
            font-weight: 900;
            color: #fff8e0;
            background: linear-gradient(160deg, rgba(64, 34, 16, 0.97) 0%, rgba(22, 10, 4, 0.98) 100%);
            border-top: 1px solid rgba(255, 220, 110, 0.82);
            border-left: 1px solid rgba(255, 215, 90, 0.62);
            border-right: 1px solid rgba(185, 130, 35, 0.72);
            border-bottom: 1px solid rgba(130, 75, 18, 0.88);
            border-radius: 4px;
            padding: ${uiPx(14)} ${uiPx(8)};
            box-shadow: 
                inset 0 1px 2px rgba(255,235,170,0.28), 
                inset 0 -4px 8px rgba(0,0,0,0.65), 
                0 6px 18px rgba(0,0,0,0.92),
                0 0 10px rgba(212, 168, 72, 0.18);
            text-shadow: 0 1px 3px rgba(0,0,0,1), 0 0 8px rgba(255, 200, 50, 0.35);
            z-index: ${T.zIndex.portrait + 5};
            display: none;
            pointer-events: none;
            letter-spacing: 4px;
        `;
        return tag;
    }

    /**
     * [2026-09-19 主人定] 战术模式中，武将名字下写势力
     */
    private createLegionNameTag(side: 'left' | 'right'): HTMLDivElement {
        const isAtt = side === 'left';
        const tag = document.createElement('div');
        tag.className = 'combat-legion-name-tag';
        tag.dataset.side = isAtt ? 'attacker' : 'defender';
        tag.style.cssText = `
            position: absolute;
            bottom: calc(52% - ${uiPx(32)});
            ${isAtt ? 'right' : 'left'}: calc(-${uiPx(25)} + ${uiPx(17)});
            transform: ${isAtt ? 'translateX(50%)' : 'translateX(-50%)'};
            font-family: 'Noto Serif SC', serif;
            font-size: ${uiPx(14.5)};
            font-weight: 800;
            line-height: 1.15;
            color: #fff2b8;
            background: linear-gradient(135deg, rgba(48, 25, 10, 0.97) 0%, rgba(20, 10, 3, 0.99) 100%);
            border: 1px solid rgba(255, 215, 0, 0.78);
            border-radius: 4px;
            padding: ${uiPx(5)} ${uiPx(11)};
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.92), inset 0 0 6px rgba(255, 215, 0, 0.25);
            text-shadow: 0 1px 2px rgba(0, 0, 0, 1), 0 0 6px rgba(255, 215, 0, 0.45);
            white-space: nowrap;
            letter-spacing: 1.5px;
            z-index: ${T.zIndex.portrait + 6};
            display: none;
            pointer-events: none;
        `;
        return tag;
    }

    /**
     * [2026-09-19 主人定] 解析武将/单位所属势力名称，显示在战术模式武将名字下方
     */
    private resolveUnitFactionDisplayName(
        unit: IBattleUnit,
        side: 'attacker' | 'defender',
        generalId?: string | null,
    ): string {
        const ent = unit.getEntity?.() as { factionId?: string | null; getFactionId?: () => string | null } | undefined;
        // 🔴 [2026-10-20 / 2026-11-10 主人令「一个武将一个势力，请符合历史」]
        //    带武将的部队（无论是攻城/守城还是同城多势力）一律优先按该武将自己的政权（getFactionIdOfGeneral）显示势力名
        const ownFactionId = generalId ? getFactionIdOfGeneral(generalId) : null;
        let factionId = ownFactionId ?? unit.factionId ?? ent?.factionId ?? ent?.getFactionId?.() ?? null;

        if (!factionId && generalId) {
            for (const [fid, entry] of Object.entries(FACTION_GENERALS)) {
                const list = Array.isArray(entry) ? entry : [entry as any];
                if (list.some((g: any) => g.generalId === generalId)) {
                    factionId = fid;
                    break;
                }
            }
        }

        if (!factionId && this.boundRegionalBattleField) {
            factionId = side === 'attacker'
                ? this.boundRegionalBattleField.getAttackerFactionId()
                : this.boundRegionalBattleField.getDefenderFactionId();
        }

        if (!factionId) return '';

        // 🔴 [2026-10-26 主人令「有武将的，为什么是叛军？不对呀」] 无字叛军（panshu）只给「没有武将的据点」兜底：
        //    带武将的部队一律显示武将自己的势力（经典战「同势力→panshu 占位」由此不再露出「叛军」）。
        if (isBlankRebelFaction(factionId) && generalId) {
            factionId = getFactionIdOfGeneral(generalId) ?? factionId;
        }

        // 🔴 [2026-11-13 主人令「一切按历史」] 无武将守军的势力名也显示本名，不再用时代泛称
        const dynamicName = (window as any).game?.cityManager?.getFactionName?.(factionId)
            ?? (window as any).game?.factionManager?.getFactionName?.(factionId);
        if (dynamicName && typeof dynamicName === 'string') return dynamicName;

        const staticFaction = FACTIONS.find((f) => f.id === factionId);
        if (staticFaction?.name) return staticFaction.name;

        return factionId;
    }

    /**
     * 🔴 [2026-10-26 / 2026-11-10 主人令「一个武将一个势力，请符合历史」]
     * 显示用势力：有在场武将时，立绘下方一律显示该武将自己的历史政权（避免同据点多势力或 panshu 占位把守城/敌将显示成别的势力）。
     */
    private displayFactionId(factionId: string | null | undefined, generalId?: string | null): string | null {
        if (generalId) {
            const own = getFactionIdOfGeneral(generalId);
            if (own && !isBlankRebelFaction(own)) return own;
        }
        if (!factionId) return factionId ?? null;
        if (isBlankRebelFaction(factionId) && generalId) {
            return getFactionIdOfGeneral(generalId) ?? factionId;
        }
        return factionId;
    }

    /**
     * [性能 2026-11-23] 战斗面板每帧都要重算两边的军团名（实测每帧约 0.6ms，大头是按武将查军团）。
     * 结果只取决于这一方单位的势力 / 武将 / 单位类型 / 所属据点 ⇒ 以这些为键缓存 1 秒（中途换将换势力最多晚 1 秒反映）。
     */
    private legionNameCache = new Map<string, { at: number; v: string }>();
    private resolveUnitLegionName(unit: IBattleUnit, side: 'attacker' | 'defender'): string {
        const ent = unit.getEntity?.() as { id?: string; buildingStyle?: string; factionId?: string | null; getFactionId?: () => string | null } | undefined;
        const factionId = unit.factionId ?? ent?.factionId ?? ent?.getFactionId?.() ?? null;
        const ck = side + '|' + unit.unitType + '|' + factionId + '|' + (unit.generalId ?? '') + '|' + (ent?.id ?? unit.id ?? '') + '|' + (ent?.buildingStyle ?? '');
        const now = performance.now();
        const hit = this.legionNameCache.get(ck);
        if (hit && now - hit.at < 1000) return hit.v;
        const v = this.resolveUnitLegionNameRaw(unit, side);
        if (this.legionNameCache.size > 256) this.legionNameCache.clear();
        this.legionNameCache.set(ck, { at: now, v });
        return v;
    }

    private resolveUnitLegionNameRaw(unit: IBattleUnit, side: 'attacker' | 'defender'): string {

        /* 🔴 [2026-09-18 主人定「必须一套数据」] 势力优先，且势力要从**实体本身**取：
           改前只看 `unit.factionId`，包装对象没带 factionId 时就一路退到「文化区默认军团名」
           （江南 → 封建时代中原军团），于是同一支军队在编辑器里是大明军团、到战场变成隋唐军团。
           现在补一层：unit 上没有就用 entity 自己的势力（army.getFactionId / city.factionId），
           只有**确实没有势力**时才允许退回文化区默认名。 */
        const ent = unit.getEntity?.() as { id?: string; buildingStyle?: string; factionId?: string | null; getFactionId?: () => string | null } | undefined;
        const factionId = unit.factionId ?? ent?.factionId ?? ent?.getFactionId?.() ?? null;
        // 🔴 [2026-10-21 主人令「军团只看武将，删除一切无关逻辑」] 攻守（含守城）一律按这支部队的武将取军团
        //    据点守军无在场武将（只剩普通守军）→ 当时年份 × 据点建筑风格
        const byGeneral = unit.unitType === 'city'
            ? resolveCityLegionName(factionId, unit.generalId, {
                cityId: ent?.id ?? unit.id ?? (this.boundRegionalBattleField as any)?.getCity?.()?.id ?? null,
                buildingStyle: ent?.buildingStyle,
            })
            : resolveGeneralLegionName(factionId, unit.generalId);
        if (byGeneral) return byGeneral;
        // ② 时代 + 文化军团（如「古典时代先秦军团」「古典时代华夏军团」「封建时代高句丽军团」「城堡时代蒙古军团」）
        const region = resolveUnitCultureRegion(unit);
        const cultureLegionName = getCultureLegionName(region);
        if (cultureLegionName) {
            return cultureLegionName;
        }
        return side === 'attacker' ? '古典时代华夏军团' : '古典时代华夏军团';
    }

    private createFamousBadge(side: 'left' | 'right'): HTMLDivElement {
        const tag = document.createElement('div');
        tag.className = 'combat-famous-badge';
        const isAtt = side === 'left';
        tag.style.cssText = `
            position: absolute;
            bottom: calc(52% + ${uiPx(14)});
            ${isAtt ? 'right' : 'left'}: -${uiPx(54)};
            display: none;
            padding: ${uiPx(5)} ${uiPx(4)};
            border: 1px solid rgba(255, 215, 90, 0.85);
            border-radius: 3px;
            background: linear-gradient(180deg, rgba(165, 32, 16, 0.96) 0%, rgba(82, 12, 6, 0.98) 100%);
            color: #ffe8a0;
            font-size: ${uiPx(12.5)};
            font-family: 'Noto Serif SC', serif;
            font-weight: 900;
            letter-spacing: 2px;
            line-height: 1.15;
            box-shadow: 0 3px 10px rgba(0, 0, 0, 0.88), inset 0 1px 2px rgba(255, 220, 130, 0.35);
            text-shadow: 0 1px 2px rgba(0, 0, 0, 0.95);
            z-index: ${T.zIndex.portrait + 5};
            pointer-events: none;
            writing-mode: vertical-rl;
            text-orientation: upright;
        `;
        tag.textContent = '名将';
        return tag;
    }

    // --- SHARED UTILS ---

    /** 获取当前镜头跟随武将立绘与对侧立绘排除串（用于无武将一方排除，防止无将防守与跟随武将撞脸） */
    private getNamelessPortraitExcludePath(side?: 'attacker' | 'defender', callerExclude?: string): string | undefined {
        const parts: string[] = [];
        if (callerExclude?.trim()) parts.push(callerExclude.trim());
        if (side) {
            const oppSide: 'attacker' | 'defender' = side === 'attacker' ? 'defender' : 'attacker';
            const oppImg = this.sideElement(oppSide, this.leftPortrait, this.rightPortrait);
            if (oppImg?.src?.trim()) parts.push(oppImg.src.trim());
            const oppTag = this.sideElement(oppSide, this.leftGeneralNameTag, this.rightGeneralNameTag);
            const oppGenId = oppTag?.dataset?.generalId;
            if (oppGenId) {
                const oppRec = getGeneralRecordByGeneralId(oppGenId);
                if (oppRec?.portrait?.trim()) parts.push(oppRec.portrait.trim());
            }
        }
        try {
            const game = (window as any).game;
            const followedId = game?.cameraFollowUI?.getFollowedArmyId?.();
            if (followedId && game?.legionManager?.getArmies) {
                const followedArmy = game.legionManager.getArmies().find((a: any) => a?.id === followedId);
                if (followedArmy) {
                    if (followedArmy.portraitPath?.trim()) parts.push(followedArmy.portraitPath.trim());
                    const fGenId = followedArmy.getGeneralId?.() ?? followedArmy.generalId;
                    if (fGenId) {
                        const rec = getGeneralRecordByGeneralId(fGenId);
                        if (rec?.portrait?.trim()) parts.push(rec.portrait.trim());
                    }
                }
            }
            const questGenId = game?.playerQuestSystem?.getTargetGeneralId?.();
            if (questGenId) {
                const rec = getGeneralRecordByGeneralId(questGenId);
                if (rec?.portrait?.trim()) parts.push(rec.portrait.trim());
            }
        } catch {
            // ignore
        }
        return parts.length > 0 ? parts.join('|') : undefined;
    }

    // Priority: ① portrait_config → ②b 将领专图 → ② 脚本/军团随机 → ③ portraitPath → …
    private setPortrait(
        img: HTMLImageElement,
        unit: IBattleUnit | undefined,
        generalId?: string,
        factionId?: string | null,
        providedDefault?: string,
        side?: 'attacker' | 'defender',
        excludePath?: string,
    ) {
        const effectiveExclude = generalId
            ? excludePath
            : this.getNamelessPortraitExcludePath(side, excludePath);

        const rememberFacing = (url: string) => {
            if (!side) return;
            this.portraitSourceFacing[side] = resolvePortraitSourceFacing(unit, url);
        };
        const applyFacing = () => {
            if (side) this.applyPortraitFacing(side);
        };
        const setSrc = (rawUrl: string, isRetry = false) => {
            const resolveOptsWithExclude = { ...portraitOpts, exclude: effectiveExclude };
            let finalUrl = rawUrl?.trim()
                ? resolvePortraitAssetPath(rawUrl, resolveOptsWithExclude)
                : '';
            if (!generalId && effectiveExclude && finalUrl?.trim() && portraitUrlsEqual(finalUrl, effectiveExclude)) {
                finalUrl = '';
            }
            if (!finalUrl?.trim() && unit) {
                finalUrl = getCombatPortraitPath(unit, effectiveExclude);
            }
            if (!finalUrl?.trim()) {
                finalUrl = getRandomRegionPortraitPath(cultureRegion, {
                    factionId: portraitOpts.factionId,
                    exclude: effectiveExclude,
                });
            }
            if (!finalUrl?.trim()) {
                img.style.visibility = '';
                return;
            }

            const nextSrc = this.portraitPickerCatalogRev
                ? `${finalUrl}?v=${this.portraitPickerCatalogRev}`
                : finalUrl;
            let loaded = false;
            const onLoad = () => {
                if (loaded) return;
                loaded = true;
                img.onload = null;
                img.onerror = null;
                rememberFacing(finalUrl);
                applyFacing();
                const curStaged = side ? this.portraitBindStaging.find((b) => b.targetKey === side) : undefined;
                applyPortraitAdjustToElement(img, curStaged?.destPath || finalUrl, this.correctorData);
                img.style.visibility = '';
            };
            const curAttrSrc = img.getAttribute('src');
            if (curAttrSrc === nextSrc && img.complete && img.naturalWidth > 0) {
                onLoad();
                return;
            }
            img.onload = onLoad;
            if (!isRetry) {
                img.onerror = () => {
                    img.onload = null;
                    img.onerror = null;
                    // 主人边玩边删立绘：加载失败即从内存清单剔除，再抽 69 文化夹
                    unregisterPortraitPathRuntime(finalUrl);
                    const retryExclude = [effectiveExclude, finalUrl].filter(Boolean).join('|') || finalUrl;
                    const alt = getRandomRegionPortraitPath(cultureRegion, {
                        factionId: portraitOpts.factionId,
                        exclude: retryExclude,
                    });
                    if (alt?.trim() && !portraitUrlsEqual(alt, finalUrl)) {
                        setSrc(alt, true);
                    } else {
                        img.style.visibility = '';
                    }
                };
            } else {
                img.onerror = null;
            }
            // 保留旧画面直到浏览器换上新图。同一张图加载中只更新回调。
            if (curAttrSrc !== nextSrc || img.complete) img.src = nextSrc;
            if (img.complete && img.naturalWidth > 0) {
                onLoad();
            }
        };

        const cultureRegion = unit ? resolveUnitCultureRegion(unit) : 'CENTRAL';
        let portraitOpts = {
            factionId: unit?.factionId ?? factionId ?? undefined,
            region: cultureRegion,
        };

        // ① 场次立绘路径（localStorage / 自选 JSON）
        if (side && this.currentBattleKey) {
            const configPath = this.portraitConfig.getPortrait(this.currentBattleKey, side);
            if (configPath?.trim()) {
                setSrc(configPath);
                return;
            }
        }
        // ②b 武将：专图 →（没有就）69 文化夹；回落按武将自己的势力
        if (generalId) {
            const rec = getGeneralRecordByGeneralId(generalId, { region: cultureRegion });
            if (rec?.factionId) {
                portraitOpts = {
                    factionId: rec.factionId,
                    region: getFactionCultureRegion(rec.factionId) ?? cultureRegion,
                };
            }
            if (rec?.portrait?.trim()) {
                setSrc(rec.portrait);
                return;
            }
            setSrc('');
            return;
        }
        // ② 事件脚本立绘（无武将专图时；不与对侧及跟随武将相同）
        if (providedDefault?.trim()) {
            if (!effectiveExclude || !portraitUrlsEqual(providedDefault, effectiveExclude)) {
                setSrc(providedDefault);
                return;
            }
        }
        // ③ 军团/城防已 resolve 的 portraitPath
        if (unit?.portraitPath?.trim()) {
            if (!effectiveExclude || !portraitUrlsEqual(unit.portraitPath, effectiveExclude)) {
                setSrc(unit.portraitPath);
                return;
            }
        }
        const portraits = (SPRITE_PATHS.GENERAL_PORTRAITS || {}) as Record<string, string>;
        // ④ 将领 ID（如 baiqi）
        if (generalId && portraits[generalId]) {
            setSrc(portraits[generalId]);
            return;
        }
        // ⑤ 势力默认（秦国 qin → qinjiang.png）
        if (factionId && portraits[factionId]) {
            if (!effectiveExclude || !portraitUrlsEqual(portraits[factionId], effectiveExclude)) {
                setSrc(portraits[factionId]);
                return;
            }
        }
        // ⑥ 文化区军队/守军（含叛军 panshu）
        if (unit) {
            setSrc(getCombatPortraitPath(unit, effectiveExclude));
            return;
        }
        setSrc(getRandomRegionPortraitPath('CENTRAL', { factionId: factionId ?? undefined, exclude: effectiveExclude }));
    }

    /** 配置 key：展示标题 + 攻守双方，避免「区域冲突」一条污染全部区域战 */
    private buildPortraitConfigKey(
        displayTitle: string,
        attacker: IBattleUnit,
        defender: IBattleUnit,
    ): string {
        const defTag = defender.unitType === 'city'
            ? `守:${defender.name}`
            : `军:${defender.name}`;
        return `${displayTitle}|${attacker.name}|${defTag}`;
    }

    private getEffectiveMirror(side: 'attacker' | 'defender'): boolean {
        const key = this.currentBattleKey;
        const explicit = key && !CombatUI.LEGACY_GENERIC_PORTRAIT_KEYS.has(key)
            ? this.portraitConfig.getMirror(key, side)
            : undefined;
        const visualSide = this.isSideOnLeft(side) ? 'attacker' : 'defender';
        return explicit ?? shouldMirrorPortraitForSide(visualSide, this.portraitSourceFacing[side]);
    }

    private applyPortraitFacing(side: 'attacker' | 'defender'): void {
        const wrap = this.sideElement(side, this.leftPortraitWrap, this.rightPortraitWrap);
        wrap.style.transformOrigin = 'center bottom';
        wrap.style.transform = this.getEffectiveMirror(side) ? 'scaleX(-1)' : 'none';
    }

    private handleFileSelect(event: Event) {
        const input = event.target as HTMLInputElement;
        if (input.files && input.files[0] && this.currentBattleKey) {
            const file = input.files[0];
            const side: 'attacker' | 'defender' = this.tempIsLeft
                ? (this.scene13SidesFlipped ? 'defender' : 'attacker')
                : (this.scene13SidesFlipped ? 'attacker' : 'defender');
            const battleKey = this.currentBattleKey;

            const reader = new FileReader();
            reader.onload = (e) => {
                const base64 = e.target?.result as string;
                if (!base64) return;

                // 自选立绘存 data URL，不依赖 public/assets/portraits
                this.portraitConfig.setPortrait(battleKey, side, base64);

                const targetImg = this.tempIsLeft ? this.leftPortrait : this.rightPortrait;
                targetImg.src = base64;
                this.portraitSourceFacing[side] = resolvePortraitSourceFacing(undefined, file.name);
                this.applyPortraitFacing(side);

                this.portraitConfig.saveToFile().then(ok => {
                    if (ok) console.log(`🖼️ [Portrait] Config saved to file`);
                });
            };
            reader.readAsDataURL(file);
        }
        input.value = '';
    }

    private toggleMirror(side: 'attacker' | 'defender') {
        if (!this.currentBattleKey) return;
        this.portraitConfig.setMirror(this.currentBattleKey, side, !this.getEffectiveMirror(side));
        this.applyPortraitFacing(side);
    }
}

if (import.meta.hot) {
    import.meta.hot.dispose(() => {
        document.querySelectorAll('#combat-ui-panel, [data-combat-ui-detached="true"]').forEach((el) => el.remove());
    });
}
