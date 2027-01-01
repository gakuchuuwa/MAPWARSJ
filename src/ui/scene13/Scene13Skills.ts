/**
 * 六计：集计槽、AI 选计、放计结算（攻/胜/敌/混/并/败）、伏兵与援兵落点、【败】折损排序。
 *
 * [2026-12-24 主人令整理 Scene13WarLayer.ts] 从主文件原样搬出，逻辑一行未改；写法同 Scene13Render.ts：
 * 函数以 `this: Scene13WarLayer` 调用，状态仍在战斗主类上。
 */
// 与主文件互相引用：只在函数调用时取值，模块加载期不读
import { Scene13WarLayer } from '../Scene13WarLayer';
import { GameConfig } from '../../config/GameConfig';
import { CITY_ELITE_LEGIONS, getEliteTierDisplayName, getGeneralEliteConfig } from '../../data/ExpeditionLegions';
import { getGeneralProfile } from '../../data/GeneralSkills';
import { EFFECT_TO_SIX_SET, TACTICAL_SKILL_ENTRIES_V1, THIRTY_SIX_BY_SET, type TacticalSixSet, getTacticalSkillEntry, thirtySixStratagemSetOf } from '../../data/TacticalSkillCatalog';
import { HIST_LOSE_MULT, HIST_SIX_LOSE, HIST_SIX_WIN, HIST_WIN_MULT, RALLY_GAP_SEC, RALLY_RATIO } from '../../naval/NavalBattleSim';
import { AIM_JITTER, FADE_IN, FLAG_EVERY, MELEE_QUIET_SEC, faceAngleDeg } from './Scene13CombatMath';
import { TAC_MAP_HALF_H, TAC_MAP_HALF_W } from './Scene13GroundLayerGL';
import { SIX_FIRE_SEC, SIX_VFX_SEC, volleyArrow, type Scene13SkillVfxPoint } from './Scene13SkillVfx';
import { type Scene13WarInit, type WarMan, shapeMan } from './Scene13Types';
import { marchDepthSpacingOf, marchSpacingOf } from './Scene13UnitTables';
import { joinSquadNear, squadOf } from './Scene13Squads';
import { bowmanOf, spawnVolleySquad } from './Scene13Volley';

/**
 * 🔴 [2026-10-22 主人令「武将技能要有明显效果；减兵 8% 非常有效，其他的不是很平衡」] 六计持续类数值。
 *   实测（真机三场）：正常交战每秒只折损对方总兵力约 0.16%~0.36%，【败】一下 8% ≈ 正常打 20~50 秒；
 *   旧【攻/敌/混】只有 8 秒、加成三到七成，折算仅 3~6 秒交战，差一个数量级。
 *   以【败】为尺把三计拉到同一量级：攻 输出 ×2.25 持续 20 秒（≈25 秒交战）、敌 满血＋减伤六成 20 秒、混 乱阵 15 秒且受伤翻倍。
 *   🔴 [2026-10-22 主人定「败 6%」] 同批把即时三计收一档：败 8%→6%（劣势翻盘计，留一点翻盘感）、胜 8%→6%（主人令「胜也6%」，与败对称）、并 5%→3%（并＝敌减我增，净差约 6%）。
 */
const SKILL_FRENZY_SEC = 10;        // 【攻】振己威持续（10秒）
export const SKILL_FRENZY_DMG = 1.2;       // 【攻】伤害倍率（2026-11-07 主人令「先把攻战计改为1.2吧」）
export const SKILL_FRENZY_ATKSPD = 1.2;    // 【攻】攻速倍率（2026-11-07 主人令改为 1.2）
export const SKILL_FRENZY_MOVE = 1.2;      // 【攻】移速倍率（2026-11-07 主人令改为 1.2）
export const SKILL_SHIELD_SEC = 10;        // 【胜】持续（10秒：释放瞬间回满血 + 10秒内无敌）
export const SKILL_SHIELD_TAKEN = 0;       // 【胜】受伤倍率（0＝无敌）
export const SKILL_PANIC_SEC = 10;         // 【混】乱敌阵持续（10秒，2026-11-03 主人令改 10 秒）
export const SKILL_PANIC_TAKEN = 2.5;      // 【混】混乱中受伤倍率（2026-11-03 主人定）
export const SKILL_PANIC_MOVE = 1.1;       // 【混】混乱中移速倍率（2026-11-03 主人令「不要增加这么高的移速，增加一点就行。1.1倍吧。」）
export const SKILL_DEFECT_INVULN_SEC = 3;  // 【并】倒戈士兵倒戈后无敌秒数（2026-11-03 主人令「并战计的倒戈士兵增加+3秒的倒戈后无敌。」）

// 🔴 [2026-10-27 主人令「为了避免 AI 武将随便乱放，只作为释放顺序……不附加效果，只是技能本身效果。就是不要克制了」]
//   六计**没有克制**：这只是 AI 武将的放计顺序，回应的计不加任何效果，界面也不写「拆招 / 破」。
// 🔴 [2026-10-30 主人定·第二版] 放计循环（对方放某计 → 我方接着放下一计）：
//   敌混我胜、敌胜我并、敌并我败、敌败我敌、敌敌我攻、敌攻我混
//   即 混 → 胜 → 并 → 败 → 敌 → 攻 → 混
//   另两条（主人定）：不重复自己最近三计、不和对方上一计重复；被挡就顺着圈往下找（见 resolveAutoNextSkill）。
const SIX_CYCLE_NEXT: Readonly<Record<TacticalSixSet, TacticalSixSet>> = {
    hunzhan: 'shengzhan',
    shengzhan: 'bingzhan',
    bingzhan: 'baizhan',
    baizhan: 'dizhan',
    dizhan: 'gongzhan',
    gongzhan: 'hunzhan',
};

/** 自己最近几计不重复（见 SIX_CYCLE_NEXT） */
const SIX_RECENT_NO_REPEAT = 3;

/** 三势计池（六计三类见 `SIX_SET_TO_TRI_CLASS`）：优势＝优势组＋均势组；劣势＝劣势组＋均势组；均势＝六计全有 */
const SIX_POOL_BY_STANCE: Readonly<Record<'adv' | 'bal' | 'dis', readonly TacticalSixSet[]>> = {
    adv: ['gongzhan', 'shengzhan', 'dizhan', 'hunzhan'],
    bal: ['gongzhan', 'shengzhan', 'dizhan', 'hunzhan', 'bingzhan', 'baizhan'],
    dis: ['bingzhan', 'baizhan', 'dizhan', 'hunzhan'],
};

/**
 * 放计循环选计：从 SIX_CYCLE_NEXT[base] 起顺着圈找第一个合格的计。
 *   合格＝在本方计池里、不在自己最近三计里、不是对方上一计；
 *   计池只有四计时可能一个都不合格 ⇒ 依次放宽：只避开自己上一计＋对方上一计 → 只避开自己上一计。
 * base 为空（双方都还没放过）返回 undefined，交给开场选计。
 */
export function pickCycleSkill(
    base: TacticalSixSet | null,
    pool: readonly TacticalSixSet[],
    recent: readonly TacticalSixSet[],
    oppLast: TacticalSixSet | null,
): TacticalSixSet | undefined {
    if (!base) return undefined;
    const myLast = recent[recent.length - 1] ?? null;
    const tiers: Array<(s: TacticalSixSet) => boolean> = [
        (s) => !recent.includes(s) && s !== oppLast,
        (s) => s !== myLast && s !== oppLast,
        (s) => s !== myLast,
    ];
    for (const ok of tiers) {
        let s = SIX_CYCLE_NEXT[base];
        for (let i = 0; i < 6; i++, s = SIX_CYCLE_NEXT[s]) {
            if (pool.includes(s) && ok(s)) return s;
        }
    }
    return undefined;
}

/**
 * 放计后镜头看过去的**真实秒数**。败战计的火还会多烧几秒（SIX_FIRE_SEC），镜头不必等它烧完。
 */
const SKILL_CAM_SEC = 4.5;

/** 初始化本场战术模式双方武将技集气槽与速率 */
export function initScene13SkillSystem(this: Scene13WarLayer, init: Scene13WarInit): void {
    const rawAttGid = init.attackerGeneralId?.trim()
        // 🔴 [2026-11-11 主人令「不应该有兜底吧…没有武将的据点，就只有守将，什么都不加成的」] 不再兜底取势力首位武将
        || null;
    const rawDefGid = init.defenderGeneralId?.trim()
        // 🔴 [2026-11-11] 同上：无将据点只有守将（无名将/精锐倍率），不兜底
        || null;
    const defGid = (rawDefGid && rawDefGid !== rawAttGid) ? rawDefGid : null;
    this.skillCastCooldown = 0;
    this.skillCastWallUntil = 0;

    const resolveEliteTier = (eliteName: string | null | undefined, factionId: string | null | undefined, cityId: string | null | undefined, isDef: boolean, generalId: string | null): number | null => {
        const cleanName = eliteName?.trim();
        // 🔴 [2026-10-25 主人令「按标准修改」] 武将专属精锐（条目上的 eliteName/eliteTier）优先按该武将配置定档：
        //    这类番号（例：定襄道行军、河源军）不在势力/据点精锐表里，按名字查不到就会错落到势力精锐档
        //    （唐势力＝玄甲军 T0），把武将自己的精锐档抬高——档位必须和战斗面板/环7 同源，故先查武将配置。
        if (generalId) {
            const gCfg = getGeneralEliteConfig(generalId);
            if (gCfg && (!cleanName || gCfg.name === cleanName)) return gCfg.tier;
        }
        if (cleanName) {
            for (const cfg of Object.values(CITY_ELITE_LEGIONS)) {
                if (cfg.name === cleanName) return cfg.tier;
            }
        }
        // 🔴 [2026-11-11 主人令「不应该有兜底吧…没有武将的据点，就只有守将，什么都不加成的」]
        //    精锐只跟在场武将走：不再按据点精锐表（isDef && cityId）/ 势力精锐（factionId）兜底定档。
        void factionId; void cityId; void isDef;
        return null;
    };

    for (const f of [0, 1] as const) {
        const gid = f === 0 ? rawAttGid : defGid;
        const isDef = f === 1;
        const tier = resolveEliteTier(
            isDef ? init.defenderEliteName : init.attackerEliteName,
            isDef ? init.defenderFactionId : init.attackerFactionId,
            isDef ? init.defenderCityId : null,
            isDef,
            gid,
        );
        this.setCommand(f, gid, tier);
        this.lastCastSkill[f] = null;
        this.recentCastSkills[f] = [];
        this.lastCastSkillName[f] = '';
        this.skillCastSeq[f] = 0;
        this.skillAnsweredSeq[f] = 0;
        this.skillFrenzyTimer[f] = 0;
        this.skillShieldTimer[f] = 0;
        this.skillPanicTimer[f] = 0;
    }
    this.historicalWinnerSide = init.historicalWinner === 'attacker' ? 0 : init.historicalWinner === 'defender' ? 1 : null;
    // 🔴 [2026-11-16 主人令「两个都改」] 历史模式让画面胜负贴近史实，只走六计（八环已不进战术模式）：
    //    ① 充槽：🔴 2026-12-01 主人令双方 1:1（HIST_WIN_MULT＝HIST_LOSE_MULT＝1，乘了不变）；② 绝地反击见 stepSkill 充槽处。与海战 NavalBattleSim 同一套数。
    this.rallyCd = 0;
    this.rallyCheckT = 0;
    // ⚠️ 不能再用 isScriptPeriod()：剧本模式 11-12 已删、它恒 false ⇒ 原「剧本期」倾斜一直没生效。
    //    🔴 [2026-11-19 主人令「请和历史模式同步」] 改按「本场有史实胜方」判，不再看 gameMode：
    //    即时战斗（?quickbattle=1）的经典战与历史模式用同一套倾斜（六计效果倍率 + 绝地反击；充槽 1:1）。
    //    晋级赛、乱斗、平局没有史实胜方（historicalWinnerSide = null），照旧不倾斜。
    this.historyTilt = this.historicalWinnerSide !== null;
    if (this.historyTilt && this.historicalWinnerSide !== null) {
        const w = this.historicalWinnerSide, l: 0 | 1 = w === 0 ? 1 : 0;
        this.skillRatePerSec[w] *= HIST_WIN_MULT;
        this.skillRateMult[w] = +(this.skillRateMult[w] * HIST_WIN_MULT).toFixed(2);
        this.skillRatePerSec[l] *= HIST_LOSE_MULT;
        this.skillRateMult[l] = +(this.skillRateMult[l] * HIST_LOSE_MULT).toFixed(2);
    }
    this.playerSixPanicMaxTimer = 0;
    this.skillKillQueue = [];
}

/**
 * 自动选下一计（玩家没钦定时）：
 *   ① 放计循环（见 SIX_CYCLE_NEXT / pickCycleSkill）：从对方上一计的下一计起顺着圈找，
 *      须在本方当前形势的计池里、不在自己最近三计里、不是对方上一计；
 *   ② 开场第一计（双方都还没放过）：优先本武将该形势的专属计，否则在池里随机。
 *   计池（六计三类见 `SIX_SET_TO_TRI_CLASS`：攻·胜=优势 / 敌·混=均势 / 并·败=劣势）：
 *     优势＝攻胜敌混；均势＝六计全有；劣势＝并败敌混 —— 「败」只有均势、劣势时才放得出。
 *   同一局面（形势、对方第几计、我上一计）下结果定死，UI 预告不乱跳。
 */
export function resolveAutoNextSkill(this: Scene13WarLayer, f: 0 | 1, precomputedPops?: readonly [number, number]): TacticalSixSet {
    const ef: 0 | 1 = f === 0 ? 1 : 0;
    // 双方当前战力比（场上存活人口 + 后备池人口）
    let myPop = 0, foePop = 0;
    if (precomputedPops) {
        myPop = precomputedPops[f];
        foePop = precomputedPops[ef];
    } else {
        for (const m of this.men) {
            if (m.hp <= 0) continue;
            if (m.f === f) myPop += m.pop || 1;
            else foePop += m.pop || 1;
        }
        for (const sp of this.troopPools) {
            if (sp.pool <= 0) continue;
            if (sp.f === f) myPop += sp.pool * Math.max(1, sp.pop);
            else foePop += sp.pool * Math.max(1, sp.pop);
        }
    }
    const ratio = myPop / Math.max(1, foePop);
    const stance: 'adv' | 'bal' | 'dis' = ratio >= 1.15 ? 'adv' : (ratio <= 0.85 ? 'dis' : 'bal');
    const last = this.lastCastSkill[f];
    const oppNew = this.skillCastSeq[ef] > this.skillAnsweredSeq[f] ? this.lastCastSkill[ef] : null;
    const key = `${stance}|${oppNew ?? '-'}|${this.skillCastSeq[ef]}|${this.skillCastSeq[f]}|${last ?? '-'}`;
    const planned = this.plannedSkill[f];
    if (planned && planned.key === key) return planned.six;

    const pool: readonly TacticalSixSet[] = SIX_POOL_BY_STANCE[stance];
    const usable = (s: TacticalSixSet | undefined): s is TacticalSixSet => !!s && s !== last && pool.includes(s);
    // ① 放计循环：从「对方上一计的下一计」起顺着圈找（对方还没放过就从「我上一计的下一计」起）
    let six: TacticalSixSet | undefined = pickCycleSkill(
        this.lastCastSkill[ef] ?? last, pool, this.recentCastSkills[f], this.lastCastSkill[ef]);
    // ② 开场第一计（双方都还没放过）：本武将该形势专属计优先
    if (!six) {
        const gid = this.sideGeneralId[f];
        if (gid) {
            const profile = getGeneralProfile(gid);
            const sigId = stance === 'adv'
                ? (f === 0 ? (profile?.atkAdvantageSkillId ?? profile?.advantageSkillId) : (profile?.defAdvantageSkillId ?? profile?.advantageSkillId))
                : stance === 'dis'
                    ? (f === 0 ? (profile?.atkDisadvantageSkillId ?? profile?.disadvantageSkillId) : (profile?.defDisadvantageSkillId ?? profile?.disadvantageSkillId))
                    : (f === 0 ? (profile?.atkBalanceSkillId ?? profile?.balanceSkillId ?? profile?.tacticalSkillId) : (profile?.defBalanceSkillId ?? profile?.balanceSkillId ?? profile?.tacticalSkillId));
            const entry = sigId ? getTacticalSkillEntry(sigId) : null;
            const sig = entry ? EFFECT_TO_SIX_SET[entry.baseEffect] : undefined;
            if (usable(sig)) six = sig;
        }
    }
    if (!six) {
        const rest = pool.filter((s) => s !== last);
        six = rest[Math.floor(Math.random() * rest.length)] ?? pool[0];
    }
    this.plannedSkill[f] = { key, six };
    return six;
}

/** 释放爆发按真实毫秒播放：5× 加速时仍能让直播观众看清，且绝不参与战斗结算。 */
function spawnSkillVfx(this: Scene13WarLayer, 
    f: 0 | 1,
    six: TacticalSixSet,
    x: number,
    y: number,
    targets: WarMan[],
    points: Scene13SkillVfxPoint[],
    dir: Scene13SkillVfxPoint,
    from?: Scene13SkillVfxPoint[],
): void {
    const dur = six === 'baizhan' ? SIX_FIRE_SEC : SIX_VFX_SEC;
    if (six === 'baizhan') this.ensureFx('FX_FIRE_SMALL');
    this.skillVfx.push({
        six, side: f, x, y,
        angle: Math.atan2(dir.y, dir.x),
        startMs: performance.now(), dur, targets, points, from,
    });
    // 正常 3.4 秒释放闸下最多同时存在一条；上限只防调试接口异常连发造成无界增长。
    if (this.skillVfx.length > 12) this.skillVfx.splice(0, this.skillVfx.length - 12);
}

export function getScene13SkillState(this: Scene13WarLayer) {
    if (!this.active && !this.lingering) return null;
    let pop0 = 0, pop1 = 0;
    for (const m of this.men) {
        if (m.hp <= 0) continue;
        if (m.f === 0) pop0 += m.pop || 1;
        else pop1 += m.pop || 1;
    }
    for (const sp of this.troopPools) {
        if (sp.pool <= 0) continue;
        if (sp.f === 0) pop0 += sp.pool * Math.max(1, sp.pop);
        else pop1 += sp.pool * Math.max(1, sp.pop);
    }
    const pops: readonly [number, number] = [pop0, pop1];
    const buildSide = (f: 0 | 1) => {
        const autoNext = this.resolveAutoNextSkill(f, pops);
        // 对方「刚放、我还没回应」的那一计（= 自动选计真正会去克的目标）；已回应过就不再算新招
        const oppNew = this.skillCastSeq[1 - f] > this.skillAnsweredSeq[f] ? this.lastCastSkill[1 - f] : null;
        return {
            // 没有武将、或无充能速率（不集气、不放武将技）不显示武将技栏
            hasGeneral: this.skillRatePerSec[f] > 0 && !!this.sideGeneralId[f],
            generalId: this.sideGeneralId[f],
            /** 本方已阵亡（主将队死光）的武将 */
            fallen: this.lineup?.fallen[f] ?? [],
            isFamous: this.sideIsFamous[f],
            // 🔴 [2026-11-03] 档位名走五级制（传奇/战略/战术/知名/存在），不再显示 T0–T4 代号
            eliteTier: this.sideEliteTier[f] !== null ? (getEliteTierDisplayName(this.sideEliteTier[f]!) || null) : null,
            rateMult: this.skillRateMult[f],
            /** 本场史实充槽倾斜倍率（2026-12-01 起双方 1:1，恒为 1）：CombatUI 的集气倍率说明据此拆出基础倍率 */
            tiltMult: (this.historyTilt && this.historicalWinnerSide !== null)
                ? (this.historicalWinnerSide === f ? HIST_WIN_MULT : HIST_LOSE_MULT)
                : 1,
            gauge: this.skillGauge[f],
            ratePerSec: this.skillRatePerSec[f],
            lastCastSkill: this.lastCastSkill[f],
            lastCastSkillName: this.lastCastSkillName[f],
            queuedSkill: this.queuedSkill[f],
            spent: this.generalsSpent(f),
            /** 眼下没有武将在阵，不集气也不放计 */
            absent: !this.generalAfield(f),
            autoNextSkill: autoNext,
            oppLastCast: this.lastCastSkill[1 - f],
            /** 对方刚放、尚未被我回应的一计（null = 没有新招要拆） */
            oppNewCast: oppNew,
            frenzySec: Math.max(0, this.skillFrenzyTimer[f]),
            shieldSec: Math.max(0, this.skillShieldTimer[f]),
            panicSec: Math.max(0, this.skillPanicTimer[f]),
            isSiege: this.battleType === 'siege',
        };
    };
    return {
        attacker: buildSide(0),
        defender: buildSide(1),
    };
}

/** 推进双方集气槽与六计持续状态计时（在 step 中调用） */
export function tickScene13Skills(this: Scene13WarLayer, dt: number, deploying: boolean): void {
    for (const f of [0, 1] as const) {
        if (this.skillRatePerSec[f] > 0) this.ensureType(bowmanOf(this, f).key, f);   // 败战计的弓箭手随放随到，兵模先备好
        if (this.skillFrenzyTimer[f] > 0) this.skillFrenzyTimer[f] = Math.max(0, this.skillFrenzyTimer[f] - dt);
        if (this.skillShieldTimer[f] > 0) this.skillShieldTimer[f] = Math.max(0, this.skillShieldTimer[f] - dt);
        if (this.skillPanicTimer[f] > 0) this.skillPanicTimer[f] = Math.max(0, this.skillPanicTimer[f] - dt);
    }
    if (this.playerSixPanicMaxTimer > 0) {
        this.playerSixPanicMaxTimer = Math.max(0, this.playerSixPanicMaxTimer - dt);
        for (const m of this.men) {
            if ((m.playerPanicTimer ?? 0) > 0) {
                m.playerPanicTimer = Math.max(0, m.playerPanicTimer! - dt);
                if (m.playerPanicTimer === 0) {
                    m.casterPanic = undefined;
                    m.casterConvertF = undefined;
                }
            }
        }
    }
    if (this.skillCastCooldown > 0) {
        this.skillCastCooldown = Math.max(0, this.skillCastCooldown - dt);
    }
    if (deploying || this.over) return;
    this.stepSkillKills(dt);
    for (const f of [0, 1] as const) {
        if (this.skillRatePerSec[f] <= 0) continue;
        // 🔴 [2026-12-26 主人「武将皆败，就不能放武将技了」] 没有武将在阵（还没出阵也算，见 generalAfield）就不集气、不放计；武将败了阵，攒的气当场清空，下一位从零攒起（12-30 主人令）
        if (!this.generalAfield(f)) {
            if (this.noGeneralLeft(f)) { this.skillGauge[f] = 0; this.queuedSkill[f] = null; }
            continue;
        }
        this.skillGauge[f] = Math.min(100, this.skillGauge[f] + this.skillRatePerSec[f] * dt);
    }
    // 🔴 [2026-11-16 主人令「两个都改」] 历史模式绝地反击：史实胜方兵力落后到对方 0.8 倍 → 技能槽立刻充满
    //    （照常等交战时放出），两次至少隔 RALLY_GAP_SEC。与海战 NavalBattleSim 同一套数。
    if (this.rallyCd > 0) this.rallyCd = Math.max(0, this.rallyCd - dt);
    this.rallyCheckT -= dt;
    if (this.rallyCheckT <= 0 && this.rallyCd <= 0 && this.historyTilt && this.historicalWinnerSide !== null
        && this.skillRatePerSec[this.historicalWinnerSide] > 0 && this.generalAfield(this.historicalWinnerSide)) {
        this.rallyCheckT = 0.5;
        const live = this.getLiveTroops();
        const w = this.historicalWinnerSide;
        const mine = live ? (w === 0 ? live.attacker : live.defender) : 0;
        const foe = live ? (w === 0 ? live.defender : live.attacker) : 0;
        if (foe > 0 && mine / foe < RALLY_RATIO) {
            this.skillGauge[w] = 100;
            this.rallyCd = RALLY_GAP_SEC;
        }
    }
    // 严禁同时释放：按 [0(攻方), 1(守方)] 顺序检视，同时满槽时攻方优先释放（晋级赛不分攻守，先后随机，免得左边总占先手）；
    // 之后进入错开窗口（游戏秒 + 真实秒双闸），前一方 Cut-in 完整收尾后另一方才能放
    const wallNow = performance.now();
    // 集满的计只在交战中放（肉搏、对射、拆墙都算，连续 MELEE_QUIET_SEC 秒没交战才算停）；没交战就攒着，不浪费
    const engaged = this.engagedQuietSec < MELEE_QUIET_SEC;
    const ready = (f: 0 | 1) => this.skillGauge[f] >= 100 && this.generalAfield(f);
    const anyFull = ready(0) || ready(1);
    if (engaged && anyFull && this.skillCastCooldown <= 0 && wallNow >= this.skillCastWallUntil) {
        const order: readonly (0 | 1)[] = this.tournament && Math.random() < 0.5 ? [1, 0] : [0, 1];
        for (const f of order) {
            if (ready(f)) {
                this.skillGauge[f] = 0;
                const chosen = this.queuedSkill[f] ?? this.resolveAutoNextSkill(f);
                this.queuedSkill[f] = null; // 释放后清空手动钦定，回归放计循环
                this.skillCastCooldown = Scene13WarLayer.SKILL_CAST_GAP_SEC;
                this.skillCastWallUntil = wallNow + Scene13WarLayer.SKILL_CAST_GAP_SEC * 1000 / this.effSpeed;
                this.triggerScene13Skill(f, chosen);
                break;
            }
        }
    }
}

/** 取受影响士兵最密集一团的重心（防分兵、多路列阵或守城四门分散时算术平均落到中间空地） */
export function denseClusterCenter(this: Scene13WarLayer, targets: WarMan[], fallbackX: number, fallbackY: number): [number, number] {
    const list = targets.filter((m) => !m.siegeW);
    if (list.length === 0) return [fallbackX, fallbackY];
    if (list.length === 1) return [list[0].x, list[0].y];
    const CELL = 140;
    const buckets = new Map<number, WarMan[]>();
    const keyOf = (gx: number, gy: number) => ((gx + 32768) << 16) | ((gy + 32768) & 0xffff);
    const visitedCells = new Set<number>();
    for (const m of list) {
        const gx = Math.floor(m.x / CELL);
        const gy = Math.floor(m.y / CELL);
        const k = keyOf(gx, gy);
        let arr = buckets.get(k);
        if (!arr) { arr = []; buckets.set(k, arr); }
        arr.push(m);
    }
    let bestGX = 0, bestGY = 0, bestScore = -1;
    for (const m of list) {
        const gx = Math.floor(m.x / CELL);
        const gy = Math.floor(m.y / CELL);
        const ck = keyOf(gx, gy);
        if (visitedCells.has(ck)) continue;
        visitedCells.add(ck);
        let score = 0;
        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                const arr = buckets.get(keyOf(gx + dx, gy + dy));
                if (!arr) continue;
                for (const u of arr) score += u.foe ? 1.05 : 1.0;
            }
        }
        if (score > bestScore) {
            bestScore = score;
            bestGX = gx;
            bestGY = gy;
        }
    }
    let sx = 0, sy = 0, n = 0;
    for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
            const arr = buckets.get(keyOf(bestGX + dx, bestGY + dy));
            if (!arr) continue;
            for (const m of arr) { sx += m.x; sy += m.y; n++; }
        }
    }
    return n > 0 ? [sx / n, sy / n] : [fallbackX, fallbackY];
}

/** 从某方的后备池（下一波）里扣掉 quotaPop 人口；randomNonCommander=true 时按兵种集中扣完一类再换下一类，不分散 */
export function drainSidePool(this: Scene13WarLayer, side: 0 | 1, quotaPop: number, randomNonCommander = false, preferredKey?: string): Array<{ key: string; pop: number }> {
    const taken: Array<{ key: string; pop: number }> = [];
    const sps = this.troopPools.filter((sp) => sp.f === side && !sp.playerElite && !sp.viewers && (!randomNonCommander || !sp.commander) && sp.pool > 0);
    if (randomNonCommander) {
        const byKey = new Map<string, typeof sps>();
        for (const sp of sps) {
            let list = byKey.get(sp.key);
            if (!list) { list = []; byKey.set(sp.key, list); }
            list.push(sp);
        }
        const keys = [...byKey.keys()];
        for (let i = keys.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = keys[i];
            keys[i] = keys[j];
            keys[j] = tmp;
        }
        if (preferredKey && byKey.has(preferredKey)) {
            const idx = keys.indexOf(preferredKey);
            if (idx > 0) { keys.splice(idx, 1); keys.unshift(preferredKey); }
        }
        for (const k of keys) {
            const group = byKey.get(k)!;
            for (const sp of group) {
                while (quotaPop > 0 && sp.pool > 0) {
                    const unit = Math.max(1, sp.pop);
                    sp.pool--;
                    quotaPop -= unit;
                    taken.push({ key: sp.key, pop: unit });
                }
                if (quotaPop <= 0) break;
            }
            if (quotaPop <= 0) break;
        }
        return taken;
    }
    let idx = 0, guard = 0;
    while (quotaPop > 0 && sps.some((sp) => sp.pool > 0) && guard++ < 100000) {
        const sp = sps[idx % sps.length]; idx++;
        if (sp.pool <= 0) continue;
        const unit = Math.max(1, sp.pop);
        sp.pool--;
        quotaPop -= unit;
        taken.push({ key: sp.key, pop: unit });
    }
    return taken;
}

/**
 * 🔴 [2026-10-27 主人令「增兵没有偷袭的感觉，改成从敌方第一波的 9 个出兵口出兵」]
 * 【胜】增兵的伏兵落点：本方第 i 口的兵从敌方第 i 口（不含主将队、玩家精锐）冒出来。
 *   · 攻城战攻方放计：🔴 [2026-10-27 主人令「攻方释放的地点是守方第一波的出兵口，不是墙根」]
 *     用守方最近一批在城外列阵的出兵口（defOutsideBase + outFwd/outSide），
 *     兵在口后排开，排法同第一波守军（该阵位本就排在墙外，不会进城墙圈）；城外守军打光后阵位照样能出兵。
 *   · 野战与攻城战（攻守双方一致）：🔴 [2026-11-01 主人令「攻城战中，守军的敌战计，增兵是在城内，请修改为和攻方一致的效果，在城外」]
 *     优先从敌军斜后方（城外）伏兵杀出；无在场敌兵时，攻方仍按上条从守方第一波城外阵地杀出，
 *     守方改从本方城门外阵位（野战为本方出兵口）杀出，不落在攻方出兵口。
 * 返回 [锚点 x, y, 前进方向, 横排方向]；前进方向朝敌军（从敌方后方往前打）。
 */
function ambushAnchors(this: Scene13WarLayer, f: 0 | 1): Array<{ x: number; y: number; fwd: { x: number; y: number }; side: { x: number; y: number } }> {
    const ef: 0 | 1 = f === 0 ? 1 : 0;
    const enemyPorts = this.spawns.filter((sp) => sp.f === ef && !sp.playerElite && !sp.commander);
    const flank = this.ambushFlankAnchors(f, Math.max(1, this.spawns.filter((sp) => sp.f === f && !sp.playerElite && !sp.commander).length));
    if (flank.length > 0) return flank;
    if (this.battleType === 'siege' && this.deCity && ef === 1) {
        const B = this.defOutsideBase();
        const ports = enemyPorts.filter((sp) => sp.outFwd !== undefined && sp.outSide !== undefined);
        return ports.map((sp) => ({
            x: B.x + B.fwd.x * sp.outFwd! + B.side.x * sp.outSide!,
            y: B.y + B.fwd.y * sp.outFwd! + B.side.y * sp.outSide!,
            fwd: B.fwd, side: B.side,
        }));
    }
    // 🔴 [2027-01-01 主人「守军出现在了攻方的出兵口出兵」] 守方放敌战计而攻方已无在场兵时，
    //    以前回退到攻方出兵口，看着就是守军从攻方营里冒出来。守方改从本方城门外阵位（野战为本方出兵口）杀出。
    if (f === 1) {
        if (this.battleType === 'siege' && this.deCity) {
            const B = this.defOutsideBase();
            const own = this.spawns.filter((sp) => sp.f === 1 && !sp.playerElite && !sp.commander && sp.outFwd !== undefined && sp.outSide !== undefined);
            if (own.length > 0) return own.map((sp) => ({
                x: B.x + B.fwd.x * sp.outFwd! + B.side.x * sp.outSide!,
                y: B.y + B.fwd.y * sp.outFwd! + B.side.y * sp.outSide!,
                fwd: B.fwd, side: B.side,
            }));
        }
        const own = this.spawns.filter((sp) => sp.f === 1 && !sp.playerElite && !sp.commander);
        if (own.length > 0) return own.map((sp) => ({ x: sp.x, y: sp.y, fwd: this.advanceVec[1], side: this.sideVec[1] }));
    }
    // 敌军从敌口往本方推进，伏兵在敌口追着敌军背后打 ⇒ 前进方向与敌军同向 = advanceVec[ef]
    return enemyPorts.map((sp) => ({ x: sp.x, y: sp.y, fwd: this.advanceVec[ef], side: this.sideVec[ef] }));
}

/**
 * 🔴 [2026-10-30 主人「敌战计偷袭增兵，不要从敌方营寨的出兵口出，好像敌方出兵似的」]
 * 【敌】伏兵改为从敌军**斜后方**杀进来（我方左手 0°、正前 90°，即 45° 左后或 135° 右后）。
 * 🔴 [2026-10-30 修复两翼割裂与距离失真]：
 *   · 每次伏兵集中从**同一侧斜后翼**（45° 或 135° 中空地更开阔、不贴边/不落水/不进城墙的一侧，两侧都开阔则随机一侧）整军杀出，
 *     避免拆成相隔两千像素的两半导致镜头对在两翼中间的空地上；
 *   · 沿所选 45°/135° 斜线方向直接量敌阵外沿（去掉两头各 10% 散兵后的 90% 分位），再往斜后方外推 AMBUSH_CLEARANCE（800px；
 *     🔴 2026-10-30 主人定「都 800」：野战、攻城同一个值，不按地图／城型分档），
 *     既不会贴脸刷在敌兵堆里，也不会被横向宽阵型连累推到地图边缘；
 *   · 🔴 2027-01-01 主人同意：只量离交战重心 AMBUSH_NEAR_RADIUS（1500px）以内的敌兵，远处的后队、溃兵、未现身的不能把锚点拽远；
 *     沿斜线外推的距离封顶 AMBUSH_MAX_DIST（2000px，避让推挪照旧）；800px 间隙、选翼、避水避墙照旧；
 *   · 不量远处的后队，就得防着正好冒在后队人堆里：落点 AMBUSH_ROOM（400px）内有看得见的敌兵，就沿同一条斜线前后挪到空处，
 *     一翼挪不开换另一翼，都挪不开取最空的；始终在斜后方，不退到正侧面。自检 tools/check-ambush-anchors.mts；
 *   · 🔴 [2027-01-01 主人「守军出现在了攻方的出兵口出兵」] 斜后方落点压在敌军出兵口/营寨上时，
 *     只在斜后方的两翼与 800–2000px 距离里改选离敌方出兵口最远的落点（AMBUSH_PORT_CLEAR=800px），不改成正侧面。
 *   · 各分队沿与斜线垂直的方向紧凑排开（间距 AMBUSH_FLANK_GAP=56px），队头顺着斜线直插敌军前线重心。
 */
export function ambushFlankAnchors(this: Scene13WarLayer, f: 0 | 1, count: number): Array<{ x: number; y: number; fwd: { x: number; y: number }; side: { x: number; y: number } }> {
    const ef: 0 | 1 = f === 0 ? 1 : 0;
    const alive = this.men.filter((m) => m.f === ef && m.hp > 0 && !m.siegeW);
    if (alive.length === 0) return [];
    const seen = alive.filter((m) => !m.unseen), enemies = seen.length > 0 ? seen : alive;   // 没现身的忍者不算，免得落点替他露了行踪
    const AMBUSH_CLEARANCE = 800;   // 🔴 2026-10-30 主人定「都 800」：野战／攻城一律 800px（原 420px 太贴脸，进了敌弓 220px 射程边）
    const AMBUSH_FLANK_GAP = 56;
    const AMBUSH_NEAR_RADIUS = 1500;   // 🔴 2027-01-01 主人同意：只量交战点附近的主战敌阵
    const AMBUSH_MAX_DIST = 2000;      // 🔴 2027-01-01 主人同意：沿斜线外推的距离封顶
    const AMBUSH_ROOM = 400;           // 落点周围至少空出这么远
    const AMBUSH_MIN_DIST = 800;       // 往回挪时离交战重心不少于这么远
    const AMBUSH_PORT_CLEAR = 800;     // 伏兵落点离敌方出兵口至少这么远（px）：不能看着像从敌方营里出兵
    const adv = this.advanceVec[f];          // 本方进攻方向：往这个方向走就是敌后
    const side = this.sideVec[f];
    const [fx, fy] = this.sideFrontCentroid(ef);
    const P0 = { x: fx, y: fy };
    // 范围内没有敌兵才退回全体
    const near = enemies.filter((m) => Math.hypot(m.x - P0.x, m.y - P0.y) <= AMBUSH_NEAR_RADIUS);
    const measured = near.length > 0 ? near : enemies;
    const R2 = Math.SQRT1_2;
    // 敌方出兵口（攻城战守方按城外实际阵位算；其余按本批阵位）——伏兵落点要避开，不能看着像从敌方营里出兵
    const ports: { x: number; y: number }[] = [];
    if (this.battleType === 'siege' && this.deCity && ef === 1 && typeof this.defOutsideBase === 'function') {
        const B = this.defOutsideBase();
        for (const sp of (this.spawns ?? []).filter((sp) => sp.f === ef && sp.outFwd !== undefined && sp.outSide !== undefined)) {
            ports.push({ x: B.x + B.fwd.x * sp.outFwd! + B.side.x * sp.outSide!, y: B.y + B.fwd.y * sp.outFwd! + B.side.y * sp.outSide! });
        }
    } else {
        for (const sp of (this.spawns ?? []).filter((sp) => sp.f === ef)) ports.push(...(sp.sites ?? [sp]));
    }
    const portClearOf = (pts: WingCand['pts']): number => {
        let d2 = Infinity;
        for (const p of pts) for (const q of ports) d2 = Math.min(d2, (p.x - q.x) ** 2 + (p.y - q.y) ** 2);
        return pts.length > 0 && ports.length > 0 ? Math.sqrt(d2) : Infinity;
    };

    type WingCand = {
        sign: 1 | -1;
        pts: Array<{ x: number; y: number; fwd: { x: number; y: number }; side: { x: number; y: number } }>;
        penalty: number;
        room: number;   // 离最近的敌兵多远，够 AMBUSH_ROOM 就不再细分
        portClear: number;   // 离敌方出兵口最近多远
    };
    const tried: WingCand[] = [];
    const roomOf = (pts: WingCand['pts']): number => {
        let d2 = AMBUSH_ROOM * AMBUSH_ROOM;
        // 队头和队头后 200px（队尾一带）都要空
        for (const p of pts) for (const back of [0, 200]) {
            const x = p.x - p.fwd.x * back, y = p.y - p.fwd.y * back;
            for (const m of enemies) d2 = Math.min(d2, (m.x - x) ** 2 + (m.y - y) ** 2);
        }
        return pts.length > 0 ? Math.sqrt(d2) : -1;
    };
    const buildWing = (sign: 1 | -1): WingCand => {
        // 斜线方向（我方 45° / 135° = 敌方斜后方）；队头朝向敌阵 = -diag；分队横排方向与斜线垂直
        const diag = { x: (adv.x + side.x * sign) * R2, y: (adv.y + side.y * sign) * R2 };
        const inward = { x: -diag.x, y: -diag.y };
        const colSide = { x: (adv.x - side.x * sign) * R2, y: (adv.y - side.y * sign) * R2 };
        // 敌军在当前斜线方向上的投影（只量交战重心附近的敌兵，去掉外端 10% 散兵），从敌阵斜后外沿再往外留出 AMBUSH_CLEARANCE
        const projs = measured.map((m) => (m.x - P0.x) * diag.x + (m.y - P0.y) * diag.y).sort((a, b) => a - b);
        const idx90 = Math.min(projs.length - 1, Math.max(0, Math.floor(projs.length * 0.9)));
        const outerDiag = Math.max(80, projs[idx90] ?? 80);
        const base = Math.min(outerDiag + AMBUSH_CLEARANCE, AMBUSH_MAX_DIST);
        const tryAt = (dist: number): WingCand => {
            const w = wingAt(sign, dist, diag, inward, colSide);
            tried.push(w);
            return w;
        };
        let best = tryAt(base);
        for (let step = 100; step <= AMBUSH_MAX_DIST && (best.room < AMBUSH_ROOM || best.portClear < AMBUSH_PORT_CLEAR); step += 100) {
            for (const dist of [base + step, base - step]) {
                if (dist > AMBUSH_MAX_DIST || dist < AMBUSH_MIN_DIST) continue;
                const w = tryAt(dist);
                if (w.pts.length >= best.pts.length && w.room > best.room) best = w;
            }
        }
        return best;
    };
    type Vec = { x: number; y: number };
    const wingAt = (sign: 1 | -1, dist: number, diag: Vec, inward: Vec, colSide: Vec): WingCand => {
        const pts: Array<{ x: number; y: number; fwd: { x: number; y: number }; side: { x: number; y: number } }> = [];
        let penalty = 0;
        for (let i = 0; i < count; i++) {
            const along = (i - (count - 1) / 2) * AMBUSH_FLANK_GAP;
            const rawX = P0.x + diag.x * dist + colSide.x * along;
            const rawY = P0.y + diag.y * dist + colSide.y * along;
            let [x, y] = this.fieldBound(rawX, rawY);
            penalty += Math.hypot(x - rawX, y - rawY);
            // 攻城：不许进城墙圈，沿外侧方向再推
            for (let k = 0; k < 12 && this.battleType === 'siege' && this.insideRing(x, y); k++) {
                [x, y] = this.fieldBound(x - inward.x * 60, y - inward.y * 60);
                penalty += 80;
            }
            if (this.battleType === 'siege' && this.insideRing(x, y)) {
                penalty += 5000;
                continue;
            }
            // 晋级赛：敌军背后就是它的要塞，斜后方常落进三圈墙里（伏兵出在墙里出不来）⇒ 朝敌阵方向收回到栅栏外
            for (let k = 0; k < 40 && this.inTournamentFort(x, y); k++) {
                [x, y] = this.fieldBound(x + inward.x * 60, y + inward.y * 60);
                penalty += 80;
            }
            if (this.inTournamentFort(x, y)) {
                penalty += 5000;
                continue;
            }
            // 水面：往敌阵方向挪到陆地
            for (let k = 0; k < 8 && this.isWaterAt(x, y); k++) {
                [x, y] = this.fieldBound(x + inward.x * 40, y + inward.y * 40);
                penalty += 50;
            }
            pts.push({ x, y, fwd: inward, side: colSide });
        }
        return { sign, pts, penalty, room: roomOf(pts), portClear: portClearOf(pts) };
    };

    const wLeft = buildWing(-1);
    const wRight = buildWing(1);
    let pick =
        wLeft.pts.length !== wRight.pts.length
            ? (wLeft.pts.length > wRight.pts.length ? wLeft : wRight)
            : Math.abs(wLeft.room - wRight.room) > 1
            ? (wLeft.room > wRight.room ? wLeft : wRight)
            : Math.abs(wLeft.penalty - wRight.penalty) > 60
                ? (wLeft.penalty < wRight.penalty ? wLeft : wRight)
                : (Math.random() < 0.5 ? wLeft : wRight);
    // 🔴 [2027-01-01 主人「守军出现在了攻方的出兵口出兵」] 斜后方落点压在敌军出兵口上，
    //    看着就是从人家营里出兵。仍只在斜后方（不改正侧面）、仍限 2000px，沿同一条斜线在两翼
    //    和各距离里挑离敌方出兵口至少 AMBUSH_PORT_CLEAR 的；实在都挪不开，取离出兵口最远的那处。
    if (ports.length > 0 && pick.portClear < AMBUSH_PORT_CLEAR) {
        const other = pick.sign === 1 ? wLeft : wRight;
        const cands = [other, ...tried].filter((w) => w.pts.length >= pick.pts.length);
        const clear = cands.find((w) => w.room >= AMBUSH_ROOM && w.portClear >= AMBUSH_PORT_CLEAR);
        pick = clear ?? [...cands].sort((a, b) =>
            Number(b.room >= 220) - Number(a.room >= 220)
            || b.portClear - a.portClear
            || b.room - a.room)[0] ?? pick;
    }
    return pick.pts;
}

export function spawnImmediateSkillReinforcements(this: Scene13WarLayer, 
    f: 0 | 1,
    addTotalPop: number,
    keys?: string[],
    vfxTargets?: WarMan[],
    ambush = false,
    customAnchors?: Array<{ x: number; y: number; fwd: { x: number; y: number }; side: { x: number; y: number } }>,
): void {
    const mySpawns = this.spawns.filter((sp) => sp.f === f && !sp.playerElite);
    if (mySpawns.length === 0) return;
    const anchors = ambush ? (customAnchors && customAnchors.length > 0 ? customAnchors : ambushAnchors.call(this, f)) : [];
    const ambushOn = anchors.length > 0;
    // 伏兵只从本方 9 口出（主将队不出），一口对一敌口
    const srcSpawns = ambushOn ? mySpawns.filter((sp) => !sp.commander) : mySpawns;
    if (srcSpawns.length === 0) return;

    let remainingPop = addTotalPop;
    const uFwd = this.advanceVec[f];
    const uSide = this.sideVec[f];
    const [efx, efy] = ambushOn ? this.sideFrontCentroid(f === 0 ? 1 : 0) : [0, 0];

    for (const s of srcSpawns) s.slotN = 0;
    const ensuredKeys = new Set<string>();
    let idx = 0;
    while (remainingPop > 0) {
        const si = idx % srcSpawns.length;
        const s = srcSpawns[si];
        idx++;
        const manKey = keys && keys.length ? keys[(idx - 1) % keys.length] : s.key;
        // 换了兵种（【敌】伏兵统一用最快兵种 / 【并】保留敌方兵种）时，每人代表的兵数按那个兵种的出兵口算
        const manPop = manKey === s.key ? s.pop : (this.spawns.find((o) => o.key === manKey && o.f === f)?.pop ?? s.pop);
        const unitPop = Math.max(1, manPop);
        remainingPop -= unitPop;
        s.spawned++;
        // 🔴 [2026-11-01 主人令「敌战计的增兵，请每两人就给一面旗帜，不然看不出是谁」]
        const bearer = ambush ? ((idx - 1) % 2 === 0) : (s.spawned % FLAG_EVERY === 0);
        const slotIdx = s.slotN++;
        const files = this.filesOfSide(s.key, f);
        const sp = marchSpacingOf(s.key);
        const spDep = marchDepthSpacingOf(s.key);
        const dep = ((slotIdx / files) | 0) * spDep;
        const slotY = ((slotIdx % files) - (files - 1) / 2) * sp;
        let spawnX: number, spawnY: number;
        if (ambushOn) {
            const a = anchors[si % anchors.length];
            // 锚点＝敌阵两翼外侧的包抄点（见 ambushFlankAnchors；算不出时退回敌方出兵口），兵在锚点后（-fwd）排开
            [spawnX, spawnY] = this.fieldBound(
                a.x - a.fwd.x * dep + a.side.x * slotY,
                a.y - a.fwd.y * dep + a.side.y * slotY,
            );
            // 队头出在栅栏外，队尾往后排仍可能落进要塞墙里 ⇒ 逐个朝敌阵方向挪出来
            for (let k = 0; k < 40 && this.inTournamentFort(spawnX, spawnY); k++) {
                [spawnX, spawnY] = this.fieldBound(spawnX + a.fwd.x * 60, spawnY + a.fwd.y * 60);
            }
        } else {
            [spawnX, spawnY] = this.fieldBound(
                (s.cityPost ?? s).x - (s.turn?.fwd ?? uFwd).x * dep + (s.turn?.side ?? uSide).x * slotY,
                (s.cityPost ?? s).y - (s.turn?.fwd ?? uFwd).y * dep + (s.turn?.side ?? uSide).y * slotY,
            );
            if (s.f === 1 && this.battleType === 'siege' && this.deCity) [spawnX, spawnY] = this.settleCitySpawn(spawnX, spawnY, manKey);
        }
        const tgt = ambushOn
            ? { x: efx, y: efy }
            : this.nearestEnemySpawn(s) ?? this.enemyCen[1 - s.f] ?? { x: this.worldCX, y: this.worldCY };
        const jx = (Math.random() - 0.5) * 2 * AIM_JITTER;
        const jy = (Math.random() - 0.5) * 2 * AIM_JITTER;
        // 🔴 [2026-10-24] 【并】夺兵从敌方后备池策反的兵**保留敌方兵种**（见 triggerScene13Skill），
        //    本方的这套兵模从没加载过 ⇒ 渲染取不到图，整队隐形。入列前现补我方阵营素材。
        if (!ensuredKeys.has(manKey)) {
            ensuredKeys.add(manKey);
            this.ensureType(manKey, f);
        }
        const man: WarMan = shapeMan({
            f: s.f, key: manKey, jx, jy,
            tally: manKey === s.key ? s.tally : undefined,   // 换了兵种的不是这支军团的兵，不记它的战绩
            zid: this.manSeq++,
            x: spawnX, y: spawnY, tx: spawnX, ty: spawnY,
            hp: this.statsFor(manKey, s.f).hp,
            dir: ambushOn ? this.dir8(tgt.x - spawnX, tgt.y - spawnY) : this.dir8(tgt.x - s.x, tgt.y - s.y),
            ph: Math.random() * 8, st: 0, foe: null, next: Math.random() * 0.15,
            fightT: 0, aimT: 0, lock: 0, atkSt: 0, atkFlip: false,
            prevX: spawnX, prevY: spawnY, anchorX: spawnX, anchorY: spawnY, netT: 0,
            stuckT: 0, sepX: 0, sepY: 0, y0: ambushOn ? spawnY : s.y,
            flag: bearer, fo: Math.random() * 600,
            march: false, port: null, dep, slotY, pop: manPop,
            // 🔴 [2026-10-27 主人报「释放敌战计增兵后，士兵的寻敌会前后左右摇摆不定」] 伏兵出生在敌军斜后方，
            //    离本队（s.lane）远隔整个战场：仍挂本队时，本队统一目标（laneTargets）每 0.2 秒把他从身边的敌人拽去
            //    远处的目标敌队（wrongLaneFoe / rangedMapFoe），脱战又被本队领队槽位拉回 ⇒ 来回摆。
            //    伏兵不入任何分队（lane=-1，同攻城武器），只按自己视野就近索敌，aimAt 落到 ①/④ 兜底。
            lane: ambushOn ? -1 : s.lane,
            // 守方伏兵出在攻方营地，按野战兵走，不站岗
            guardPost: (!ambushOn && s.f === 1 && this.battleType === 'siege' && !!this.deCity && !this.isDefenderGateDestroyed()) ? { x: spawnX, y: spawnY } : undefined,
            claims: 0, claimsNext: 0, atkers: 0, atkNext: 0, fadeT: FADE_IN, fadeMax: FADE_IN,
        });
        this.men.push(man);
        vfxTargets?.push(man);
    }
}

/** 满槽释放指定六计：执行 6 大正交战场效果 + 通知 CombatUI 触发立绘脉冲与大字 Cut-in */
export function triggerScene13Skill(this: Scene13WarLayer, f: 0 | 1, six: TacticalSixSet): void {
    const __castT0 = performance.now();
    const ef: 0 | 1 = f === 0 ? 1 : 0;
    const gid = this.sideGeneralId[f];

    // 挑选贴合该武将身份、攻守角色且与战术六计真实效果一致的四字技能名
    // （TacticalSkillCatalog.EFFECT_TO_SIX_SET 锁死给战略旧表，此处按 Scene13 实际技效匹配，防「回血固防喊迎头痛击、减敌兵喊退避疲敌」）
    const matchesScene13Effect = (name: string, baseEffect: string, targetSix: TacticalSixSet): boolean => {
        // 🔴 [2026-11-04 主人报「播报中听到走为上计，但是放的是胜战计」「三十六计的所有技能，必须和六个战计对应好，因为这是历史」]
        //    三十六计的计名**只认原书分套**（THIRTY_SIX_STRATAGEM_SET）：走为上计只出在败战计、声东击西只出在胜战计……
        //    原来下面几张名单把三十六计按「像不像固守 / 伏兵 / 策反 / 乱阵」重新分了一遍（走为上计进了固守名单 ⇒ 被胜战计选中），已全部撤出名单。
        const histSix = thirtySixStratagemSetOf(name);
        if (histSix) return histSix === targetSix;
        // 以下名单只管**非三十六计**的技能名
        const holdOrRetreatNames = new Set([
            '步步为营', '固若金汤', '壁垒森严', '金城汤池', '据险持重',
            '先据山险', '持重待疲', '休养生息', '据垒固守', '缓攻懈敌', '三舍避锋',
        ]);
        const ambushNames = new Set<string>();
        const defectNames = new Set<string>();
        const panicNames = new Set<string>();
        const strikeNames = new Set([
            '迎头痛击', '肉薄骨并',
        ]);
        switch (targetSix) {
            case 'gongzhan': // 【攻】振己威：全军狂暴加攻
                if (holdOrRetreatNames.has(name) || ambushNames.has(name) || defectNames.has(name)) return false;
                return baseEffect === '破军' || baseEffect === '死战' || baseEffect === '压制' || baseEffect === '穿透';
            case 'shengzhan': // 【胜】固己防：全军回满血＋无敌护盾固防
                if (strikeNames.has(name) || ambushNames.has(name) || defectNames.has(name)) return false;
                return holdOrRetreatNames.has(name) || baseEffect === '镇定' || baseEffect === '壁垒' || baseEffect === '减损';
            case 'dizhan': // 【敌】伏兵袭：奇兵斜后方突袭增援
                return ambushNames.has(name) || baseEffect === '奇袭';
            case 'hunzhan': // 【混】乱敌阵：敌军恐慌乱走
                if (holdOrRetreatNames.has(name)) return false;
                return panicNames.has(name) || baseEffect === '混乱' || baseEffect === '挫锐';
            case 'bingzhan': // 【并】夺敌兵：策反敌军阵前倒戈
                if (holdOrRetreatNames.has(name)) return false;
                return defectNames.has(name) || baseEffect === '可夺';
            case 'baizhan': // 【败】减敌兵：雷霆重创直接歼敌减兵
                if (holdOrRetreatNames.has(name) || name === '隔岸观火') return false;
                return strikeNames.has(name) || baseEffect === '歼敌';
        }
    };

    let pickedEntry = gid ? (() => {
        const p = getGeneralProfile(gid);
        const sigIds = f === 0
            ? [p?.atkAdvantageSkillId, p?.atkBalanceSkillId, p?.atkDisadvantageSkillId, p?.advantageSkillId, p?.balanceSkillId, p?.disadvantageSkillId, p?.tacticalSkillId]
            : [p?.defAdvantageSkillId, p?.defBalanceSkillId, p?.defDisadvantageSkillId, p?.advantageSkillId, p?.balanceSkillId, p?.disadvantageSkillId, p?.tacticalSkillId];
        for (const sid of sigIds) {
            if (!sid) continue;
            const e = getTacticalSkillEntry(sid);
            if (e && matchesScene13Effect(e.displayName, e.baseEffect, six)) return e;
        }
        return undefined;
    })() : undefined;

    // 🔴 [2026-11-04 主人令「既然固定好了三十六计策，可以用它做保底，正好6*6，六个保底」]
    //    武将自己没有对得上这一套的技能 ⇒ 从这一套战计的原书六计里抽一个（THIRTY_SIX_BY_SET）。
    //    原保底是「全表无主技能按技效随机抽」再退到每套一个写死的名字（破釜沉舟 / 步步为营……），已由这六计取代。
    //    同一方连着两次放同一套时，尽量不重复上一次的计名。
    let skillName: string;
    if (pickedEntry) {
        skillName = pickedEntry.displayName;
    } else {
        const six6 = THIRTY_SIX_BY_SET[six];
        const fresh = six6.filter((n) => n !== this.lastCastSkillName[f]);
        const pool = fresh.length > 0 ? fresh : six6;
        skillName = pool[Math.floor(Math.random() * pool.length)];
        pickedEntry = TACTICAL_SKILL_ENTRIES_V1.find((e) => e.displayName === skillName && !e.ownerGeneralId);
    }

    this.lastCastSkill[f] = six;
    this.recentCastSkills[f] = [...this.recentCastSkills[f], six].slice(-SIX_RECENT_NO_REPEAT);
    this.lastCastSkillName[f] = skillName;
    // 计落在哪一方：攻/胜（固己防）作用在本方，乱阵/死战/倒戈作用在敌方（在执行效果前取，倒戈后敌兵就换边了）
    // 【敌】伏兵出在敌军斜后方 ⇒ 镜头 / 特效落在伏兵出没处
    const ambushPts = six === 'dizhan' ? ambushAnchors.call(this, f) : [];
    const [camX, camY] = ambushPts.length > 0
        ? [ambushPts.reduce((a, p) => a + p.x, 0) / ambushPts.length, ambushPts.reduce((a, p) => a + p.y, 0) / ambushPts.length]
        : this.sideFrontCentroid(six === 'hunzhan' || six === 'baizhan' || six === 'bingzhan' ? ef : f);
    // 放计计数：我放了一计（对方据此回应）；我这一计同时算回应了对方此前所有的计
    this.skillCastSeq[f]++;
    this.skillAnsweredSeq[f] = this.skillCastSeq[ef];

    // ── 执行六计正交战场效果 ──
    // 🔴 [2026-12-25 主人令「观众不能放技能」] 六计只由双方武将自己放，一律全军有效。
    // 🔴 [2026-11-07 主人定·名将VS普将六计效果差]
    //   · 同级对战（名将VS名将、普将VS普将）：基准 ×1.0（即时三计 10%、持续三计 10秒）；
    //   · 名将VS普将：名将释放效果 +50%（×1.5：即时三计 15%、持续三计 15秒），普将释放效果 -50%（×0.5：即时三计 5%、持续三计 5秒）；
    //   · 单维缩放：持续类计策（胜、混、攻）仅缩放持续时间（胜战回血总量、混战掉血总量随时间等比缩放，每秒速率不变），杜绝时间×强度二次叠乘。
    const myFamous = this.sideIsFamous[f];
    const oppFamous = this.sideIsFamous[ef] && this.generalAfield(ef);   // 对方名将不在阵上，压不住这一计
    // 历史模式按史实胜负定倍率：赢家 ×1.8、输家 ×0.2、平局/未定 ×1.0（不论名将普将）；乱斗按名将普将
    //   （原挂在剧本期 isScriptPeriod() 上，剧本模式删除后恒 false、一直没生效；2026-11-16 改挂 historyTilt）
    const famousDiffMult = this.historyTilt && this.historicalWinnerSide !== null
        ? (this.historicalWinnerSide === f ? HIST_SIX_WIN : HIST_SIX_LOSE)
        : (myFamous !== oppFamous ? (myFamous ? 1.5 : 0.5) : 1.0);
    const vfxTargets: WarMan[] = [];
    const vfxPoints: Scene13SkillVfxPoint[] = [];
    let vfxDir = this.advanceVec[f];
    let volleyFrom: Scene13SkillVfxPoint[] | undefined;   // 败战计的弓箭手站在哪里
    // 🔴 [2026-10-27 主人令「按三十六计史实」] 胜战计＝加防（以逸待劳）、敌战计＝偷袭（暗度陈仓），两计效果对调
    if (six === 'dizhan') {
        const addTotalPop = Math.max(Math.round(12 * famousDiffMult), this.sixInstantQuota(f, famousDiffMult, 'dizhan'));
        const anchors = ambushPts.length > 0 ? ambushPts : ambushAnchors.call(this, f);
        if (anchors.length > 0) {
            // 同一翼的伏兵共用一个出击方向，尘头沿着这条路让开。
            vfxDir = anchors[0].fwd;
            for (const a of anchors) vfxPoints.push({ x: a.x, y: a.y });
        } else for (const sp of this.spawns) if (sp.f === f && !sp.playerElite) vfxPoints.push({ x: sp.x, y: sp.y });
        // 🔴 [2026-11-03 主人令「敌战计请改为增兵是速度快的优先吧，把近战优先取消。」]
        const fastKey = fastestSixRowKey.call(this, f);
        const customKeys = fastKey ? [fastKey] : undefined;
        this.spawnImmediateSkillReinforcements(f, addTotalPop, customKeys, vfxTargets, true, anchors);
    } else if (six === 'baizhan') {
        let quotaPop = Math.max(1, this.sixInstantQuota(ef, famousDiffMult, 'baizhan'));
        const enemyLiving = this.men.filter((m) => m.f === ef && m.hp > 0 && !m.hero && !m.siegeW && !m.unseen && (m.defectInvulnTimer ?? 0) <= 0);
        // 🔴 [2026-10-30 主人令「败战计，减兵，随机一个三排兵种，伤害集中，不够再用第二兵种凑数」]
        //    取代 10-27 的「远程→步兵→骑兵」顺序；主将队仍排在最后（见 orderSixVictimsByRowType）。
        const ordered = orderSixVictimsByRowType.call(this, enemyLiving, ef, true);
        // 🔴 [2026-12-28 主人令「不要干放箭了，直接给一队步弓手，然后让步弓手放箭，战后直接参战」] 折损照旧按比例，箭由这一队射
        const [vx, vy] = ordered.length ? [ordered[0].x, ordered[0].y] : [camX, camY];
        const core = ordered.slice(0, 15).filter((m) => (m.x - vx) ** 2 + (m.y - vy) ** 2 < 400 * 400);   // 瞄最靠外的十几个，人散时不会瞄进敌阵深处
        const aim = core.length ? { x: core.reduce((n, m) => n + m.x, 0) / core.length, y: core.reduce((n, m) => n + m.y, 0) / core.length } : { x: vx, y: vy };
        const squad = spawnVolleySquad(this, f, aim);
        const bx = squad.reduce((n, m) => n + m.x, 0) / Math.max(1, squad.length), by = squad.reduce((n, m) => n + m.y, 0) / Math.max(1, squad.length);
        const lx = -(aim.y - by), ly = aim.x - bx;
        volleyFrom = squad.map((m) => ({ x: m.x, y: m.y })).sort((p, q) => (p.x * lx + p.y * ly) - (q.x * lx + q.y * ly));
        const nearBow2 = (m: WarMan): number => {
            let best = Infinity;
            for (const b of volleyFrom!) { const d = (m.x - b.x) ** 2 + (m.y - b.y) ** 2; if (d < best) best = d; }
            return best;
        };
        const bucketOf = (m: WarMan): string => this.spawns[m.lane]?.commander ? '__cmd__' : m.key;
        for (let s = 0; s < ordered.length;) {
            const bk = bucketOf(ordered[s]);
            let e = s + 1;
            while (e < ordered.length && bucketOf(ordered[e]) === bk) e++;
            const seg = ordered.slice(s, e).sort((a, b) => nearBow2(a) - nearBow2(b));
            ordered.splice(s, seg.length, ...seg);
            s = e;
        }
        const hit: WarMan[] = [];
        let lastPickedKey: string | undefined;
        for (const victim of ordered) {
            if (quotaPop <= 0) break;
            if (victim.hp <= 0) continue;
            quotaPop -= Math.max(1, victim.pop || 1);
            lastPickedKey = victim.key;
            hit.push(victim);
        }
        const step = Math.max(1, volleyFrom.length);
        for (let s = 0; s < hit.length; s += step) {
            const seg = hit.slice(s, s + step).sort((a, b) => (a.x * lx + a.y * ly) - (b.x * lx + b.y * ly));
            hit.splice(s, seg.length, ...seg);
        }
        for (const [i, victim] of hit.entries()) {
            const at = { x: victim.x, y: victim.y };
            vfxTargets.push(victim);
            vfxPoints.push(at);
            // 🔴 [2026-10-27 主人令「可以让士兵分批阵亡」] 不同帧一起倒（几百人同帧倒下 + 3 秒后同帧烙地面 ⇒ 卡一下），
            //    排进队列，按射他那支火箭的落地时刻（volleyArrow × SCENE13_TIME_SCALE）陆续倒下（见 stepSkillKills）
            this.skillKillQueue.push({ m: victim, f: ef, t: volleyArrow(i, volleyFrom, at).land * GameConfig.COMBAT.SCENE13_TIME_SCALE });
        }
        if (quotaPop > 0) this.drainSidePool(ef, quotaPop, true, lastPickedKey);
    } else if (six === 'gongzhan') {
        for (const m of this.men) if (m.f === f && m.hp > 0) vfxTargets.push(m);
        this.skillFrenzyTimer[f] = SKILL_FRENZY_SEC * famousDiffMult;
        if (this.tournament) this.skillFrenzyDmg[f] = this.sixFrenzyDmg(f);
    } else if (six === 'shengzhan') {
        const shieldSec = SKILL_SHIELD_SEC * famousDiffMult;
        const allyLiving = this.men.filter((m) => m.f === f && m.hp > 0 && !m.siegeW);
        const livingPop = Math.max(1, allyLiving.reduce((sum, m) => sum + Math.max(1, m.pop || 1), 0));
        const baseHealFrac = Math.min(1.0, Math.max(this.tournament ? 0.10 : 0.15, (this.sixBasePool(f) * 0.10) / livingPop));   // 晋级赛六计同一把尺，都是一成
        const totalHealFrac = Math.min(1.5, baseHealFrac * famousDiffMult);
        this.skillPanicTimer[f] = 0;
        for (const m of this.men) {
            if (m.f === f && m.hp > 0) {
                m.playerPanicTimer = 0;
                if (!m.siegeW) {
                    const baseMaxHp = m.hero ? this.heroMaxHp(m.key, f) : this.statsFor(m.key, f).hp;
                    const targetHp = Math.max(baseMaxHp, m.hp + baseMaxHp * totalHealFrac);
                    m.skillMaxHp = targetHp;
                    m.skillHealPerSec = Math.max(0, (targetHp - m.hp) / shieldSec);
                }
                vfxTargets.push(m);
            }
        }
        this.skillShieldTimer[f] = shieldSec;
    } else if (six === 'hunzhan') {
        this.skillFrenzyTimer[ef] = 0;
        this.skillShieldTimer[ef] = 0;
        const enemyLiving = this.men.filter((m) => m.f === ef && m.hp > 0 && !m.hero && !m.siegeW);
        const livingPop = Math.max(1, enemyLiving.reduce((sum, m) => sum + Math.max(1, m.pop || 1), 0));
        const baseBleedFrac = Math.min(1.0, Math.max(0.10, (this.sixBasePool(ef) * 0.10) / livingPop));
        for (const m of enemyLiving) { m.march = false; vfxTargets.push(m); }
        this.startPanic(ef, baseBleedFrac, famousDiffMult);
        if (vfxTargets.length > 0) {
            const laneSum = new Map<number, { sx: number; sy: number; n: number }>();
            let gsx = 0, gsy = 0;
            for (const m of vfxTargets) {
                gsx += m.x; gsy += m.y;
                const sq = squadOf(m), entry = laneSum.get(sq);
                if (entry) { entry.sx += m.x; entry.sy += m.y; entry.n++; }
                else laneSum.set(sq, { sx: m.x, sy: m.y, n: 1 });
            }
            const gcx = gsx / vfxTargets.length, gcy = gsy / vfxTargets.length;
            for (const m of vfxTargets) {
                const le = laneSum.get(squadOf(m));
                const cx = le && le.n > 1 ? le.sx / le.n : gcx;
                const cy = le && le.n > 1 ? le.sy / le.n : gcy;
                let vx = m.x - cx, vy = m.y - cy;
                const vl = Math.hypot(vx, vy) || 1;
                vx /= vl; vy /= vl;
                // 有墙时远离贴近的城墙/城门散开，不朝墙里乱窜
                for (const wb of this.wallIndex.near(this.wallGates, m.x, m.y)) {
                    if (!this.wallStanding(wb)) continue;
                    const wdx = m.x - wb.x, wdy = m.y - wb.y;
                    const wd2 = wdx * wdx + wdy * wdy;
                    if (wd2 > 1e-3 && wd2 < 180 * 180) {
                        const wd = Math.sqrt(wd2);
                        const wWeight = (180 - wd) / 45;
                        vx += (wdx / wd) * wWeight;
                        vy += (wdy / wd) * wWeight;
                    }
                }
                const outAng = Math.atan2(vy, vx);
                m.panicAng = outAng + (Math.random() - 0.5) * 1.8;
                m.panicTurnT = 0.75 + Math.random() * 0.75;
                m.stuckT = 0;
            }
        }
    } else if (six === 'bingzhan') {
        let quotaPop = Math.max(1, this.sixInstantQuota(ef, famousDiffMult, 'bingzhan'));
        const enemyLiving = this.men.filter((m) => m.f === ef && m.hp > 0 && !m.hero && !m.siegeW && !m.unseen && !this.spawns[m.lane]?.commander);
        const orderedCandidates = orderDefectors.call(this, enemyLiving, ef, quotaPop);
        const myLanes = this.spawns.filter((sp) => sp.f === f && !sp.playerElite);
        const converted: WarMan[] = [];
        const needSprite = new Set<string>();
        const sharedLaneByKey = new Map<string, number>();
        let lastPickedKey: string | undefined;
        for (const m of orderedCandidates) {
            if (quotaPop <= 0) break;
            quotaPop -= Math.max(1, m.pop || 1);
            lastPickedKey = m.key;
            if (m.key && !needSprite.has(m.key)) { needSprite.add(m.key); this.ensureType(m.key, f); }
            m.f = f; this.rosterVer++; this.sideVer++;
            m.flag = true;
            m.playerPanicTimer = 0;
            m.defectInvulnTimer = SKILL_DEFECT_INVULN_SEC;
            let assignedLane = sharedLaneByKey.get(m.key);
            if (assignedLane === undefined) {
                const nl = myLanes.reduce<typeof myLanes[number] | null>((best, sp) =>
                    (!best || (sp.x - m.x) ** 2 + (sp.y - m.y) ** 2 < (best.x - m.x) ** 2 + (best.y - m.y) ** 2) ? sp : best, null);
                if (nl) {
                    assignedLane = nl.lane;
                    sharedLaneByKey.set(m.key, assignedLane);
                }
            }
            if (assignedLane !== undefined) joinSquadNear(this, m, assignedLane);
            if (f === 0 && this.battleType === 'siege' && (m.guardPost || !m.outside1 || this.insideRing(m.x, m.y))) {
                this.defenderGarrisonDefected = true;
            }
            m.foe = null; m.fightT = 0; m.lock = 0; m.st = 0; m.march = false; m.port = null; m.guardPost = undefined;
            m.tx = m.x; m.ty = m.y; m.claims = 0; m.claimsNext = 0; m.atkers = 0; m.atkNext = 0;
            m.fadeT = FADE_IN; m.fadeMax = FADE_IN;
            converted.push(m);
            vfxTargets.push(m);
        }
        if (this.defenderGarrisonDefected) {
            this.holdLanes.clear();
            for (const u of this.men) {
                if (u.f === 1 && u.guardPost) {
                    u.guardPost = undefined;
                    u.stuckT = 0;
                    u.aimT = 0;
                }
            }
        }
        if (converted.length > 0) {
            const set = new Set(converted);
            for (const o of this.men) if (o.foe && set.has(o.foe as WarMan)) o.foe = null;
            this.skillKillQueue = this.skillKillQueue.filter((item) => !set.has(item.m));
        }
        // 并战计只记录阵前倒戈者原来的朝向，顺序与 targets 的前段一致。后备兵入场不转身。
        const flagEvery = Math.max(4, Math.ceil(converted.length / 14));
        converted.forEach((m, i) => {
            const a = faceAngleDeg(m.dir) * Math.PI / 180;
            vfxPoints.push({ x: Math.cos(a), y: -Math.sin(a) });
            if (i % flagEvery === 0) this.fallenFlags.push({ x: m.x + 6, y: m.y - 1, f: ef, t: 0, fo: m.fo });
        });
        if (quotaPop > 0) {
            const taken = this.drainSidePool(ef, quotaPop, true, lastPickedKey);
            if (taken.length > 0) {
                this.spawnImmediateSkillReinforcements(f, taken.reduce((a, t) => a + t.pop, 0), taken.map((t) => t.key), vfxTargets);
                for (const u of vfxTargets) {
                    u.flag = true;
                    u.defectInvulnTimer = SKILL_DEFECT_INVULN_SEC;
                }
            }
        }
    }
    let vfxX = camX;
    let vfxY = camY;
    if (six === 'dizhan') {
        if (vfxPoints.length > 0) {
            vfxX = vfxPoints.reduce((a, p) => a + p.x, 0) / vfxPoints.length;
            vfxY = vfxPoints.reduce((a, p) => a + p.y, 0) / vfxPoints.length;
        } else if (vfxTargets.length > 0) {
            vfxX = vfxTargets.reduce((a, u) => a + u.x, 0) / vfxTargets.length;
            vfxY = vfxTargets.reduce((a, u) => a + u.y, 0) / vfxTargets.length;
        }
    } else if (vfxTargets.length > 0) {
        const seen = this.canvas ? this.camera.nearby(vfxTargets, this.canvas.width, this.canvas.height) : vfxTargets;
        [vfxX, vfxY] = this.denseClusterCenter(seen, vfxX, vfxY);
    }
    // 伏兵从敌后杀出：镜头跟着他们冲进战场；败战计对着弓箭手和落箭处的中间，两头都看得见
    const eye = volleyFrom?.length ? { x: (vfxX + volleyFrom[0].x) / 2, y: (vfxY + volleyFrom[0].y) / 2 } : { x: vfxX, y: vfxY };
    if (this.userInteractingTimer <= 0) this.camera.focus('skill', eye, SKILL_CAM_SEC, six === 'dizhan' ? vfxTargets : undefined);
    const __castT1 = performance.now();
    spawnSkillVfx.call(this, f, six, vfxX, vfxY, vfxTargets, vfxPoints, vfxDir, volleyFrom);
    const __castT2 = performance.now();

    const sideKey: 'attacker' | 'defender' = f === 0 ? 'attacker' : 'defender';
    (window as any).game?.combatUI?.onScene13SkillCast?.(sideKey, six, skillName);
    // [性能探针 2026-11-23] 主人报「释放六计的时候会卡」：记下放计这一下三部分各花多久，并开一个 3 秒观察窗
    if (import.meta.env.DEV) {
        const t3 = performance.now();
        this.castWatch = {
            six, until: t3 + 3000, maxGap: 0, maxStep: 0, maxRender: 0, slow50: 0, frames: 0,
            logicMs: +(__castT1 - __castT0).toFixed(1), vfxMs: +(__castT2 - __castT1).toFixed(1), uiMs: +(t3 - __castT2).toFixed(1),
            men: this.men.length, vfxTargets: vfxTargets.length,
        };
        this.castWatchBase = { ph: { ...this.perfPhase } };
        // 放计后有约一成出现「推演和绘制都不慢、却停了几百毫秒」的单次停顿 ⇒ 让浏览器自己记这 3 秒里的长帧是谁造成的
        this.castLoaf = [];
        try {
            this.castLoafObs?.disconnect();
            const po = new PerformanceObserver((list) => { for (const e of list.getEntries()) this.castLoaf.push(e); });
            po.observe({ type: 'long-animation-frame', buffered: false } as PerformanceObserverInit);
            this.castLoafObs = po;
        } catch { this.castLoafObs = null; /* 浏览器不支持长帧归因 */ }
    }
}

/** 观察窗内最长的两帧：总时长、其中渲染/排版各多少、耗时最多的几段脚本（函数名 · 文件 · 触发者） */
export function castLoafSummary(this: Scene13WarLayer): unknown[] {
    const recs = [...this.castLoaf, ...(this.castLoafObs?.takeRecords() ?? [])] as Array<Record<string, any>>;
    this.castLoafObs?.disconnect();
    this.castLoafObs = null;
    this.castLoaf = [];
    const base = (u: unknown) => String(u ?? '').split('?')[0].split('/').slice(-1)[0];
    return recs.sort((a, b) => b.duration - a.duration).slice(0, 2).map((e) => {
        const end = e.startTime + e.duration;
        return {
            dur: Math.round(e.duration),
            render: e.renderStart > 0 ? Math.round(end - e.renderStart) : 0,
            layout: e.styleAndLayoutStart > 0 ? Math.round(end - e.styleAndLayoutStart) : 0,
            scripts: ([...(e.scripts ?? [])] as Array<Record<string, any>>).sort((a, b) => b.duration - a.duration).slice(0, 4).map((s) => ({
                ms: Math.round(s.duration), fn: s.sourceFunctionName || '', src: base(s.sourceURL),
                by: String(s.invoker ?? '').slice(0, 60), forced: Math.round(s.forcedStyleAndLayoutDuration ?? 0),
            })),
        };
    });
}

/** 某一方三排的兵种（9 个出兵口的兵种去重；不含主将队、玩家精锐口） */
function sixRowKeys(this: Scene13WarLayer, side: 0 | 1): string[] {
    const keys: string[] = [];
    for (const sp of this.spawns) {
        if (sp.f !== side || sp.playerElite || sp.commander || !sp.key) continue;
        if (!keys.includes(sp.key)) keys.push(sp.key);
    }
    return keys;
}

/**
 * 🔴 [2026-11-03 主人令「敌战计请改为增兵是速度快的优先吧，把近战优先取消。」「移速相同，优先近战」]
 * 选兵顺序：
 *   ① 先排除象兵（护甲类 5 / 名称或键含象）；
 *   ② 先取移速（spd）最快的兵种；
 *   ③ 若最高移速有多个兵种并列，优先近战，再从中随机取一个。
 */
function fastestSixRowKey(this: Scene13WarLayer, side: 0 | 1): string | undefined {
    const keys = sixRowKeys.call(this, side);
    if (keys.length === 0) return undefined;
    const isElephant = (k: string): boolean => {
        const st = this.statsFor(k, side);
        return k.toLowerCase().includes('elephant')
            || st.name.includes('象')
            || (st.armorTags?.includes(5) ?? false);
    };
    const isMelee = (k: string): boolean => {
        const st = this.statsFor(k, side);
        return st.rng <= 65 && st.cls !== 'ranged';
    };

    const nonElephant = keys.filter((k) => !isElephant(k));
    const pool = nonElephant.length > 0 ? nonElephant : keys;

    let bestSpd = -Infinity;
    let top: string[] = [];
    for (const k of pool) {
        const spd = this.statsFor(k, side).spd;
        if (spd > bestSpd) { bestSpd = spd; top = [k]; }
        else if (spd === bestSpd) top.push(k);
    }
    const meleeTop = top.filter((k) => isMelee(k));
    const finalPool = meleeTop.length > 0 ? meleeTop : top;
    return finalPool[Math.floor(Math.random() * finalPool.length)];
}

/**
 * 🔴 [2026-12-25 主人令「夺取敌方的士兵，最好是交战中的士兵，应该是临阵倒戈，现在经常夺取敌方行军的士兵」]
 * 并战计选兵：正在交战的先倒戈（正对着人出手，或一秒内刚挨过刀），其中仍按随机一个兵种、集中、不够再下一个兵种；
 * 交战的不够数，才取还没接战的，谁离放计方的兵最近谁先，后面赶路的轮在最后。
 */
export function orderDefectors(this: Scene13WarLayer, list: WarMan[], side: 0 | 1, quotaPop: number): WarMan[] {
    const fighting: WarMan[] = [], rest: WarMan[] = [];
    let pop = 0;
    for (const m of list) {
        const hitting = m.st !== 0 && !!m.foe && !('sprite' in m.foe) && m.foe.hp > 0;
        if (hitting || this.battleSec - (m.cutAt ?? -99) < 1) { fighting.push(m); pop += Math.max(1, m.pop || 1); }
        else rest.push(m);
    }
    const out = orderSixVictimsByRowType.call(this, fighting, side);
    if (pop >= quotaPop || !rest.length) return out;
    const foes = this.men.filter((o) => o.f !== side && o.hp > 0 && !o.siegeW);
    const near = rest.map((m) => {
        let d = Infinity;
        for (const o of foes) d = Math.min(d, (o.x - m.x) ** 2 + (o.y - m.y) ** 2);
        return { m, d };
    });
    near.sort((a, b) => a.d - b.d);
    for (const n of near) out.push(n.m);
    return out;
}

/**
 * 🔴 [2026-10-30 主人令「败战计，减兵，随机一个三排兵种，伤害集中，不够再用第二兵种凑数」]；并战计只在正交战的兵里这样挑，见 orderDefectors
 * 选兵顺序：对方三排兵种随机排序，一个兵种取完才轮到下一个；三排以外的兵种（策反来的、伏兵等）排在三排之后。
 * 同一兵种内锚定同一分队、离锚点近的先（集中，不全场散抽）；锚点随机。
 * 主将队一律排在最后（10-27 主人令「主将队有毅力」）。
 * @param raid 败战计用：锚点取敌阵侧翼的外沿，不分队只按远近取，弓箭手站在敌阵外沿就射得到
 */
function orderSixVictimsByRowType(this: Scene13WarLayer, list: WarMan[], side: 0 | 1, raid = false): WarMan[] {
    // 敌阵两翼随机挑一翼，沿「侧翼偏对面」的方向量，锚点取靠外的那一个；最外头的几个可能是掉队的散兵，跳过
    let wing: { x: number; y: number } | null = null;
    const rivals = raid ? this.men.filter((m) => m.f !== side && m.hp > 0 && !m.siegeW) : [];
    if (raid && list.length) {
        const mid = (a: WarMan[]) => ({ x: a.reduce((n, m) => n + m.x, 0) / a.length, y: a.reduce((n, m) => n + m.y, 0) / a.length });
        const e = mid(list), r = rivals.length ? mid(rivals) : e, far = Math.hypot(r.x - e.x, r.y - e.y), adv = this.advanceVec[side];
        const to = far > 40 ? { x: (r.x - e.x) / far, y: (r.y - e.y) / far } : adv, s = Math.random() < 0.5 ? 1 : -1;
        wing = { x: -to.y * s + to.x * 0.5, y: to.x * s + to.y * 0.5 };
    }
    const shuffle = <T,>(a: T[]): T[] => {
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
        }
        return a;
    };
    const byKey = new Map<string, WarMan[]>();
    const commanderTail: WarMan[] = [];
    for (const m of list) {
        if (this.spawns[m.lane]?.commander) { commanderTail.push(m); continue; }
        let g = byKey.get(m.key);
        if (!g) { g = []; byKey.set(m.key, g); }
        g.push(m);
    }
    const rowKeys = shuffle(sixRowKeys.call(this, side).filter((k) => byKey.has(k)));
    const otherKeys = shuffle([...byKey.keys()].filter((k) => !rowKeys.includes(k)));
    const out: WarMan[] = [];
    for (const k of [...rowKeys, ...otherKeys]) {
        const group = byKey.get(k)!;
        let anchor = group[Math.floor(Math.random() * group.length)];
        if (wing) { const { x, y } = wing; anchor = [...group].sort((a, b) => (b.x - a.x) * x + (b.y - a.y) * y)[Math.floor(group.length * 0.015)]; }
        const anchorLane = anchor.lane;
        const ax = anchor.x, ay = anchor.y;
        group.sort((a, b) => {
            const la = a.lane === anchorLane ? 0 : 1;
            const lb = b.lane === anchorLane ? 0 : 1;
            if (la !== lb && !raid) return la - lb;
            return ((a.x - ax) ** 2 + (a.y - ay) ** 2) - ((b.x - ax) ** 2 + (b.y - ay) ** 2);
        });
        out.push(...group);
    }
    if (commanderTail.length > 0) {
        const cx = commanderTail[0].x, cy = commanderTail[0].y;
        commanderTail.sort((a, b) => ((a.x - cx) ** 2 + (a.y - cy) ** 2) - ((b.x - cx) ** 2 + (b.y - cy) ** 2));
        out.push(...commanderTail);
    }
    return out;
}

/** 【败】折损队列：到点的兵当场阵亡、一律留尸；期间已战死或被【并】策反换边的跳过 */
export function stepSkillKills(this: Scene13WarLayer, dt: number): void {
    if (this.skillKillQueue.length === 0) return;
    const rest: typeof this.skillKillQueue = [];
    for (const k of this.skillKillQueue) {
        k.t -= dt;
        if (k.t > 0) { rest.push(k); continue; }
        const v = k.m;
        if (v.hp <= 0 || v.f !== k.f) continue;
        v.hp = 0;
        (v as WarMan & { forceCorpse?: boolean }).forceCorpse = true;   // 一律留尸体（见 pushCorpse）
        if (this.battleLook && !this.isWaterAt(v.x, v.y)) {
            const gx = v.x - (this.worldCX - TAC_MAP_HALF_W);
            const gy = (v.y - this.elevationLiftAt(v.x, v.y)) - (this.worldCY - TAC_MAP_HALF_H);
            this.scarGround.addArrow(gx, gy, Math.PI * 0.42 + ((v.zid % 7) - 3) * 0.06, true);
        }
        // 计策折损不是任何单位砍死的，不计单位功（见 2026-10-22 查六计时修）
        this.onManKilled(v, null);
    }
    this.skillKillQueue = rest;
}
