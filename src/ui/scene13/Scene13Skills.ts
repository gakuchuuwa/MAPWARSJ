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
import type { Scene13PlayerSetup } from '../../player/PlayerHero';
import { AIM_JITTER, FADE_IN, FLAG_EVERY, MELEE_QUIET_SEC } from './Scene13CombatMath';
import type { Scene13SkillVfxPoint } from './Scene13SkillVfx';
import { type Scene13WarInit, type WarMan, shapeMan } from './Scene13Types';
import { marchDepthSpacingOf, marchSpacingOf } from './Scene13UnitTables';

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

/** 【败】折损的兵在这么多秒内随火箭雨陆续倒下（见 stepSkillKills） */
const SKILL_KILL_SPREAD_SEC = 2.4;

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
 * 计策「演完」的**真实秒数**：技能特效（spawnSkillVfx 的 dur）与配乐截取都以它为长，别拿它当镜头计时。
 */
const SKILL_CAM_SEC = 4.5;

/**
 * 放计后镜头停在落点的时长，单位是**场景秒**（tick 收到的 dt 已乘 SCENE13_TIME_SCALE）：
 * 换算成真实时间正好等于 SKILL_CAM_SEC —— 镜头、特效、配乐三者同进同出，不再提前跑掉。
 */
const SKILL_CAM_HOLD_SEC = SKILL_CAM_SEC * GameConfig.COMBAT.SCENE13_TIME_SCALE;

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
        this.skillGauge[f] = 0;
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
    //    随机/自由战斗、乱斗、平局没有史实胜方（historicalWinnerSide = null），照旧不倾斜。
    this.historyTilt = this.historicalWinnerSide !== null;
    if (this.historyTilt && this.historicalWinnerSide !== null) {
        const w = this.historicalWinnerSide, l: 0 | 1 = w === 0 ? 1 : 0;
        this.skillRatePerSec[w] *= HIST_WIN_MULT;
        this.skillRateMult[w] = +(this.skillRateMult[w] * HIST_WIN_MULT).toFixed(2);
        this.skillRatePerSec[l] *= HIST_LOSE_MULT;
        this.skillRateMult[l] = +(this.skillRateMult[l] * HIST_LOSE_MULT).toFixed(2);
    }
    this.playerSixFrenzyTimer = 0;
    this.playerSixShieldTimer = 0;
    this.playerSixPanicMaxTimer = 0;
    this.skillKillQueue = [];
    // 🔴 [2026-10-22] 小队模式没有武将：不集气、不放武将技
    if (init.skirmish) {
        this.sideGeneralId = [null, null];
        this.skillRatePerSec[0] = 0;
        this.skillRatePerSec[1] = 0;
    }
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

/**
 * 🔴 [2026-10-23 主人「技能槽保持原定不动。既然观众花钱了，就可以直接释放。想放多少次放多少次」]
 * 直播观众替某一方放计：不走技能槽（槽照旧自己集气、自己放），只守「两计不许同时放」那道闸。
 *   'cast'＝放出去了；'wait'＝上一计的大字还没播完，稍后再试；'closed'＝这一仗没在打（没开打/布阵中/已分胜负）。
 * paid＝这一计是观众花钱放的（大字另有打赏标记）。
 */
export function castViewerSkill(this: Scene13WarLayer, side: 0 | 1, six: TacticalSixSet, viewerName: string, paid = false): 'cast' | 'wait' | 'closed' {
    if (!this.active || this.over) return 'closed';
    if (this.deployT > 0) return 'wait';
    // 🔴 [2026-11-07 主人定·战术模式「乱入者 VS 维序者」]
    //    观众可站在乱入者或维序者任一侧释放六计；若己方代表（乱入者或维序者）正在阵亡读秒，则六计留在队列里等其复活后再放。
    const rep = (this.playerSetup && side === this.playerSetup.side) ? this.heroMan : this.keeperMan;
    if (rep && rep.hp <= 0) return 'wait';
    const targetSide: 0 | 1 = side;
    const wallNow = performance.now();
    // 两计不许同时放：上一计大字没收尾就稍后再试（战术模式六计只播 DE 音效，不再阻塞等待 TTS 语音）
    if (wallNow < this.skillCastWallUntil) return 'wait';
    this.skillCastCooldown = Scene13WarLayer.SKILL_CAST_GAP_SEC;
    this.skillCastWallUntil = wallNow + Scene13WarLayer.SKILL_CAST_GAP_SEC * 1000 / this.effSpeed;
    this.viewerCaster = { name: viewerName, paid };
    try { this.triggerScene13Skill(targetSide, six); } finally { this.viewerCaster = null; }
    return 'cast';
}

/** 释放爆发按真实毫秒播放：5× 加速时仍能让直播观众看清，且绝不参与战斗结算。 */
function spawnSkillVfx(this: Scene13WarLayer, 
    f: 0 | 1,
    six: TacticalSixSet,
    x: number,
    y: number,
    playerCast: boolean,
    targets: WarMan[],
    points: Scene13SkillVfxPoint[],
): void {
    const dur = SKILL_CAM_SEC;
    const dir = this.advanceVec[f];
    this.skillVfx.push({
        six, side: f, x, y,
        angle: Math.atan2(dir.y, dir.x),
        startMs: performance.now(), dur, playerCast, paid: this.viewerCaster?.paid === true, targets, points,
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
            // 小队模式或无充能速率（不集气、不放武将技）不显示武将技栏；观众放计不走此槽，不受影响
            hasGeneral: !this.skirmish && this.skillRatePerSec[f] > 0,
            generalId: this.sideGeneralId[f],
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
        if (this.skillFrenzyTimer[f] > 0) this.skillFrenzyTimer[f] = Math.max(0, this.skillFrenzyTimer[f] - dt);
        if (this.skillShieldTimer[f] > 0) this.skillShieldTimer[f] = Math.max(0, this.skillShieldTimer[f] - dt);
        if (this.skillPanicTimer[f] > 0) this.skillPanicTimer[f] = Math.max(0, this.skillPanicTimer[f] - dt);
    }
    if (this.playerSixFrenzyTimer > 0) this.playerSixFrenzyTimer = Math.max(0, this.playerSixFrenzyTimer - dt);
    if (this.playerSixShieldTimer > 0) this.playerSixShieldTimer = Math.max(0, this.playerSixShieldTimer - dt);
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
        this.skillGauge[f] = Math.min(100, this.skillGauge[f] + this.skillRatePerSec[f] * dt);
    }
    // 🔴 [2026-11-16 主人令「两个都改」] 历史模式绝地反击：史实胜方兵力落后到对方 0.8 倍 → 技能槽立刻充满
    //    （照常等交战时放出），两次至少隔 RALLY_GAP_SEC。与海战 NavalBattleSim 同一套数。
    if (this.rallyCd > 0) this.rallyCd = Math.max(0, this.rallyCd - dt);
    this.rallyCheckT -= dt;
    if (this.rallyCheckT <= 0 && this.rallyCd <= 0 && this.historyTilt && this.historicalWinnerSide !== null
        && this.skillRatePerSec[this.historicalWinnerSide] > 0) {   // 小队模式不集气，也不反击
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
    // 集满的计只在交战中放（与战斗音景同一判据，连续 MELEE_QUIET_SEC 秒没交战才算停）；没交战就攒着，不浪费
    const engaged = this.engagedQuietSec < MELEE_QUIET_SEC;
    const anyFull = this.skillGauge[0] >= 100 || this.skillGauge[1] >= 100;
    if (engaged && anyFull && this.skillCastCooldown <= 0 && wallNow >= this.skillCastWallUntil) {
        const order: readonly (0 | 1)[] = this.tournament && Math.random() < 0.5 ? [1, 0] : [0, 1];
        for (const f of order) {
            if (this.skillGauge[f] >= 100) {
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
 *     用守方第一波在城外列阵的出兵口（defOutsideBase + outFwd/outSide，与第一波守军出生点同一处），
 *     兵在口后排开，排法同第一波守军（该阵位本就排在墙外，不会进城墙圈）；城外守军打光后阵位照样能出兵。
 *   · 野战与攻城战（攻守双方一致）：🔴 [2026-11-01 主人令「攻城战中，守军的敌战计，增兵是在城内，请修改为和攻方一致的效果，在城外」]
 *     优先从敌军斜后方（城外）伏兵杀出；无在场敌兵时回退到敌方出兵口。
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
 *   · 各分队沿与斜线垂直的方向紧凑排开（间距 AMBUSH_FLANK_GAP=56px），队头顺着斜线直插敌军前线重心。
 */
export function ambushFlankAnchors(this: Scene13WarLayer, f: 0 | 1, count: number): Array<{ x: number; y: number; fwd: { x: number; y: number }; side: { x: number; y: number } }> {
    const ef: 0 | 1 = f === 0 ? 1 : 0;
    const enemies = this.men.filter((m) => m.f === ef && m.hp > 0 && !m.siegeW);
    if (enemies.length === 0) return [];
    const AMBUSH_CLEARANCE = 800;   // 🔴 2026-10-30 主人定「都 800」：野战／攻城一律 800px（原 420px 太贴脸，进了敌弓 220px 射程边）
    const AMBUSH_FLANK_GAP = 56;
    const adv = this.advanceVec[f];          // 本方进攻方向：往这个方向走就是敌后
    const side = this.sideVec[f];
    const [fx, fy] = this.sideFrontCentroid(ef);
    const P0 = { x: fx, y: fy };
    const R2 = Math.SQRT1_2;

    type WingCand = {
        sign: 1 | -1;
        pts: Array<{ x: number; y: number; fwd: { x: number; y: number }; side: { x: number; y: number } }>;
        penalty: number;
    };
    const buildWing = (sign: 1 | -1): WingCand => {
        // 斜线方向（我方 45° / 135° = 敌方斜后方）；队头朝向敌阵 = -diag；分队横排方向与斜线垂直
        const diag = { x: (adv.x + side.x * sign) * R2, y: (adv.y + side.y * sign) * R2 };
        const inward = { x: -diag.x, y: -diag.y };
        const colSide = { x: (adv.x - side.x * sign) * R2, y: (adv.y - side.y * sign) * R2 };
        // 敌军在当前斜线方向上的投影（去掉外端 10% 散兵），从敌阵斜后外沿再往外留出 AMBUSH_CLEARANCE
        const projs = enemies.map((m) => (m.x - P0.x) * diag.x + (m.y - P0.y) * diag.y).sort((a, b) => a - b);
        const idx90 = Math.min(projs.length - 1, Math.max(0, Math.floor(projs.length * 0.9)));
        const outerDiag = Math.max(80, projs[idx90] ?? 80);
        const dist = outerDiag + AMBUSH_CLEARANCE;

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
        return { sign, pts, penalty };
    };

    const wLeft = buildWing(-1);
    const wRight = buildWing(1);
    const pick =
        wLeft.pts.length !== wRight.pts.length
            ? (wLeft.pts.length > wRight.pts.length ? wLeft : wRight)
            : Math.abs(wLeft.penalty - wRight.penalty) > 60
                ? (wLeft.penalty < wRight.penalty ? wLeft : wRight)
                : (Math.random() < 0.5 ? wLeft : wRight);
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
                s.x - uFwd.x * dep + uSide.x * slotY,
                s.y - uFwd.y * dep + uSide.y * slotY,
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
            // 🔴 [2026-10-27 主人报「释放敌战计增兵后，士兵的寻敌会前后左右摇摆不定」] 伏兵出生在敌方出兵口，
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
    // 观众放的计：名字单独一行交给 CombatUI（原先拼成「某某 · 计名」一行，长名字会被屏幕边切掉）
    const viewer = this.viewerCaster;
    const skillId = pickedEntry?.id ?? `tac13_${six}`;

    this.lastCastSkill[f] = six;
    this.recentCastSkills[f] = [...this.recentCastSkills[f], six].slice(-SIX_RECENT_NO_REPEAT);
    this.lastCastSkillName[f] = skillName;
    // 计落在哪一方：攻/胜（固己防）作用在本方，乱阵/死战/倒戈作用在敌方（在执行效果前取，倒戈后敌兵就换边了）
    // 【敌】伏兵出在敌方出兵口 ⇒ 镜头 / 特效落在伏兵出没处
    const ambushPts = six === 'dizhan' ? ambushAnchors.call(this, f) : [];
    const [camX, camY] = ambushPts.length > 0
        ? [ambushPts.reduce((a, p) => a + p.x, 0) / ambushPts.length, ambushPts.reduce((a, p) => a + p.y, 0) / ambushPts.length]
        : this.sideFrontCentroid(six === 'hunzhan' || six === 'baizhan' || six === 'bingzhan' ? ef : f);
    // 放计计数：我放了一计（对方据此回应）；我这一计同时算回应了对方此前所有的计
    this.skillCastSeq[f]++;
    this.skillAnsweredSeq[f] = this.skillCastSeq[ef];

    // ── 执行六计正交战场效果 ──
    // 🔴 [2026-10-27 主人令「武将释放技能依然是全军有效，玩家释放技能，要因官职而定」]
    // 🔴 [2026-10-30 主人令「当玩家探马的时候，混和敌的效果和将军一致。因为不是作用在自己身上。同理，先锋后，并，败的效果也和将军一致」]
    //   · 【攻·胜】作用在己方身上，按官职范围与倍率缩放（斥候本人×3 / 探马本队×2 / 先锋本排×1.5 / 将军全军×1）；
    //   · 【敌·混】（探马解锁）与【并·败】（先锋解锁）不作用在自己身上，解锁后效果直接与将军一致（100% 全军有效）。
    // 🔴 [2026-11-07 主人定·名将VS普将六计效果差]
    //   · 同级对战（名将VS名将、普将VS普将）：基准 ×1.0（即时三计 10%、持续三计 10秒）；
    //   · 名将VS普将：名将释放效果 +50%（×1.5：即时三计 15%、持续三计 15秒），普将释放效果 -50%（×0.5：即时三计 5%、持续三计 5秒）；
    //   · 单维缩放：持续类计策（胜、混、攻）仅缩放持续时间（胜战回血总量、混战掉血总量随时间等比缩放，每秒速率不变），杜绝时间×强度二次叠乘。
    const myFamous = this.sideIsFamous[f];
    const oppFamous = this.sideIsFamous[ef];
    // 历史模式下电脑（viewer === null）按史实胜负定倍率：赢家 ×1.8、输家 ×0.2、平局/未定 ×1.0（不论名将普将）；观众与乱斗走原口径
    //   （原挂在剧本期 isScriptPeriod() 上，剧本模式删除后恒 false、一直没生效；2026-11-16 改挂 historyTilt）
    const famousDiffMult = viewer !== null
        ? 1.0
        : (this.historyTilt && this.historicalWinnerSide !== null
            ? (this.historicalWinnerSide === f ? HIST_SIX_WIN : HIST_SIX_LOSE)
            : (myFamous !== oppFamous ? (myFamous ? 1.5 : 0.5) : 1.0));
    // 🔴 [2026-11-07 主人定·乱入者VS维序者] 观众积分释放六计两边完全对等（全军有效）
    const scopedControl: Scene13PlayerSetup['control'] | null = null;
    const scopeRatio = scopedControl === 'none' ? (1 / 18) : scopedControl === 'one' ? (1 / 9) : scopedControl === 'front' ? (1 / 3) : 1;
    // 🔴 [2026-10-29 主人令「玩家释放的技能和武将的一样，只不过效果加倍，作用看官职」]
    //   范围越小加得越多：斥候 ×3、探马 ×2、先锋 ×1.5；将军全军与武将同档 ×1。
    //   对整场的影响（范围×倍数）≈ 0.17 / 0.22 / 0.5 / 1，升官越来越强又不至于一放就赢。
    const boost = scopedControl === 'none' ? 3 : scopedControl === 'one' ? 2 : scopedControl === 'front' ? 1.5 : 1;
    const scopeAmount = scopeRatio * boost;
    if (scopedControl !== null && (six === 'gongzhan' || six === 'shengzhan')) this.playerSixBoost = boost;
    let refX = camX, refY = camY;
    if (scopedControl !== null) {
        let sx = 0, sy = 0, sn = 0;
        for (const m of this.men) {
            if (m.hp > 0 && this.playerLiveAffects(m)) { sx += m.x; sy += m.y; sn++; }
        }
        if (sn > 0) { refX = sx / sn; refY = sy / sn; }
        else if (this.heroMan) { refX = this.heroMan.x; refY = this.heroMan.y; }
    }
    const vfxTargets: WarMan[] = [];
    const vfxPoints: Scene13SkillVfxPoint[] = [];
    // 🔴 [2026-10-27 主人令「按三十六计史实」] 胜战计＝加防（以逸待劳）、敌战计＝偷袭（暗度陈仓），两计效果对调
    if (six === 'dizhan') {
        const fullAddPop = Math.max(Math.round(12 * famousDiffMult), this.sixInstantQuota(f, famousDiffMult, 'dizhan'));
        const minPop = scopedControl === 'none' ? 2 : scopedControl === 'one' ? 4 : scopedControl === 'front' ? 8 : Math.round(12 * famousDiffMult);
        const addTotalPop = scopedControl === null ? fullAddPop : Math.max(minPop, Math.round(fullAddPop * scopeAmount));
        const allAnchors = ambushPts.length > 0 ? ambushPts : ambushAnchors.call(this, f);
        const anchorLimit = scopedControl === null ? allAnchors.length : (scopedControl === 'front' ? 3 : 1);
        const anchors = scopedControl === null
            ? allAnchors
            : [...allAnchors]
                .sort((a, b) => ((a.x - refX) ** 2 + (a.y - refY) ** 2) - ((b.x - refX) ** 2 + (b.y - refY) ** 2))
                .slice(0, Math.max(1, anchorLimit));
        if (anchors.length > 0) for (const a of anchors) vfxPoints.push({ x: a.x, y: a.y });
        else for (const sp of this.spawns) if (sp.f === f && !sp.playerElite) vfxPoints.push({ x: sp.x, y: sp.y });
        // 🔴 [2026-11-03 主人令「敌战计请改为增兵是速度快的优先吧，把近战优先取消。」]
        const fastKey = fastestSixRowKey.call(this, f);
        const customKeys = fastKey ? [fastKey] : undefined;
        this.spawnImmediateSkillReinforcements(f, addTotalPop, customKeys, vfxTargets, true, anchors);
    } else if (six === 'baizhan') {
        const fullQuota = Math.max(1, this.sixInstantQuota(ef, famousDiffMult, 'baizhan'));
        const minQuota = scopedControl === 'none' ? 1 : scopedControl === 'one' ? 2 : scopedControl === 'front' ? 6 : 1;
        let quotaPop = scopedControl === null ? fullQuota : Math.max(minQuota, Math.round(fullQuota * scopeAmount));
        const enemyLiving = this.men.filter((m) => m.f === ef && m.hp > 0 && !m.hero && !m.siegeW && (m.defectInvulnTimer ?? 0) <= 0);
        // 🔴 [2026-10-30 主人令「败战计，减兵，随机一个三排兵种，伤害集中，不够再用第二兵种凑数」]
        //    取代 10-27 的「远程→步兵→骑兵」顺序；主将队仍排在最后（见 orderSixVictimsByRowType）。
        const ordered = orderSixVictimsByRowType.call(this, enemyLiving, ef, scopedControl !== null ? { x: refX, y: refY } : null);
        let lastPickedKey: string | undefined;
        for (const victim of ordered) {
            if (quotaPop <= 0) break;
            if (victim.hp <= 0) continue;
            quotaPop -= Math.max(1, victim.pop || 1);
            lastPickedKey = victim.key;
            vfxTargets.push(victim);
            vfxPoints.push({ x: victim.x, y: victim.y });
            // 🔴 [2026-10-27 主人令「可以让士兵分批阵亡」] 不同帧一起倒（几百人同帧倒下 + 3 秒后同帧烙地面 ⇒ 卡一下），
            //    排进队列，SKILL_KILL_SPREAD_SEC 内陆续倒下（见 stepSkillKills）
            this.skillKillQueue.push({ m: victim, f: ef, t: Math.random() * SKILL_KILL_SPREAD_SEC });
        }
        if (scopedControl === null && quotaPop > 0) this.drainSidePool(ef, quotaPop, true, lastPickedKey);
    } else if (six === 'gongzhan') {
        const frenzySec = SKILL_FRENZY_SEC * famousDiffMult;
        if (scopedControl === null) {
            for (const m of this.men) if (m.f === f && m.hp > 0) vfxTargets.push(m);
            this.skillFrenzyTimer[f] = frenzySec;
            if (this.tournament) this.skillFrenzyDmg[f] = this.sixFrenzyDmg(f);
        } else {
            for (const m of this.men) if (m.hp > 0 && this.playerLiveAffects(m)) vfxTargets.push(m);
            this.playerSixFrenzyTimer = SKILL_FRENZY_SEC;
        }
    } else if (six === 'shengzhan') {
        const shieldSec = SKILL_SHIELD_SEC * famousDiffMult;
        const allyLiving = this.men.filter((m) => m.f === f && m.hp > 0 && !m.siegeW);
        const livingPop = Math.max(1, allyLiving.reduce((sum, m) => sum + Math.max(1, m.pop || 1), 0));
        const baseHealFrac = Math.min(1.0, Math.max(this.tournament ? 0.10 : 0.15, (this.sixBasePool(f) * 0.10) / livingPop));   // 晋级赛六计同一把尺，都是一成
        if (scopedControl === null) {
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
        } else {
            for (const m of this.men) {
                if (m.hp > 0 && this.playerLiveAffects(m)) {
                    m.playerPanicTimer = 0;
                    if (!m.siegeW) {
                        const baseMaxHp = m.hero ? this.heroMaxHp(m.key, f) : this.statsFor(m.key, f).hp;
                        const targetHp = Math.max(baseMaxHp, m.hp + baseMaxHp * baseHealFrac * boost);
                        m.skillMaxHp = targetHp;
                        m.skillHealPerSec = Math.max(0, (targetHp - m.hp) / SKILL_SHIELD_SEC);
                    }
                    vfxTargets.push(m);
                }
            }
            this.playerSixShieldTimer = SKILL_SHIELD_SEC;
        }
    } else if (six === 'hunzhan') {
        this.skillFrenzyTimer[ef] = 0;
        this.skillShieldTimer[ef] = 0;
        if ( this.playerSetup && this.playerSetup.side === ef) {
            this.playerSixFrenzyTimer = 0;
            this.playerSixShieldTimer = 0;
        }
        const enemyLiving = this.men.filter((m) => m.f === ef && m.hp > 0 && !m.hero && !m.siegeW);
        const livingPop = Math.max(1, enemyLiving.reduce((sum, m) => sum + Math.max(1, m.pop || 1), 0));
        const baseBleedFrac = Math.min(1.0, Math.max(0.10, (this.sixBasePool(ef) * 0.10) / livingPop));
        if (scopedControl === null) {
            for (const m of enemyLiving) { m.march = false; vfxTargets.push(m); }
            this.startPanic(ef, baseBleedFrac, famousDiffMult);
        } else {
            enemyLiving.sort((m1, m2) => ((m1.x - refX) ** 2 + (m1.y - refY) ** 2) - ((m2.x - refX) ** 2 + (m2.y - refY) ** 2));
            const minCount = scopedControl === 'none' ? 3 : scopedControl === 'one' ? 8 : 20;
            const limit = Math.max(minCount, Math.round(enemyLiving.length * scopeRatio));
            // 混乱的人数仍按范围，倍数加在持续时间上（10 秒 × 倍数）
            const panicSec = SKILL_PANIC_SEC * boost;
            for (let i = 0; i < Math.min(limit, enemyLiving.length); i++) {
                const m = enemyLiving[i];
                m.march = false;
                m.playerPanicTimer = panicSec;
                vfxTargets.push(m);
            }
            if (vfxTargets.length > 0) this.playerSixPanicMaxTimer = panicSec;
        }
        if (vfxTargets.length > 0) {
            const laneSum = new Map<number, { sx: number; sy: number; n: number }>();
            let gsx = 0, gsy = 0;
            for (const m of vfxTargets) {
                gsx += m.x; gsy += m.y;
                const entry = laneSum.get(m.lane);
                if (entry) { entry.sx += m.x; entry.sy += m.y; entry.n++; }
                else laneSum.set(m.lane, { sx: m.x, sy: m.y, n: 1 });
            }
            const gcx = gsx / vfxTargets.length, gcy = gsy / vfxTargets.length;
            for (const m of vfxTargets) {
                const le = laneSum.get(m.lane);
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
        const fullQuota = Math.max(1, this.sixInstantQuota(ef, famousDiffMult, 'bingzhan'));
        const minQuota = scopedControl === 'none' ? 1 : scopedControl === 'one' ? 2 : scopedControl === 'front' ? 4 : 1;
        let quotaPop = scopedControl === null ? fullQuota : Math.max(minQuota, Math.round(fullQuota * scopeAmount));
        const enemyLiving = this.men.filter((m) => m.f === ef && m.hp > 0 && !m.hero && !m.siegeW && !this.spawns[m.lane]?.commander);
        // 🔴 [2026-10-29 主人令「每次释放技能，随机只选一个兵种，兵数不够再下一个兵种。不要分散」]
        // 🔴 [2026-10-30 主人令「并战计，夺兵，随机一个三排兵种，伤害集中，不够再用第二兵种凑数」]
        const orderedCandidates = orderSixVictimsByRowType.call(this, enemyLiving, ef, scopedControl !== null ? { x: refX, y: refY } : null);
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
            if (assignedLane !== undefined) { m.lane = assignedLane; this.rosterVer++; }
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
        if (scopedControl === null && quotaPop > 0) {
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
    let vfxX = scopedControl !== null ? refX : camX;
    let vfxY = scopedControl !== null ? refY : camY;
    if (six === 'dizhan') {
        if (vfxPoints.length > 0) {
            vfxX = vfxPoints.reduce((a, p) => a + p.x, 0) / vfxPoints.length;
            vfxY = vfxPoints.reduce((a, p) => a + p.y, 0) / vfxPoints.length;
        } else if (vfxTargets.length > 0) {
            vfxX = vfxTargets.reduce((a, u) => a + u.x, 0) / vfxTargets.length;
            vfxY = vfxTargets.reduce((a, u) => a + u.y, 0) / vfxTargets.length;
        }
    } else if (vfxTargets.length > 0) {
        const seen = this.tournament && this.canvas ? this.tournament.camera.nearby(vfxTargets, this.canvas.width, this.canvas.height) : vfxTargets;
        [vfxX, vfxY] = this.denseClusterCenter(seen, vfxX, vfxY);
    }
    if (this.tournament) {
        // 伏兵从敌后杀出：镜头跟着他们冲进战场
        if (this.userInteractingTimer <= 0) this.tournament.camera.focus('skill', { x: vfxX, y: vfxY }, SKILL_CAM_SEC, six === 'dizhan' ? vfxTargets : undefined);
    } else if (this.useGroundGL && this.userInteractingTimer <= 0) {
        const hm = this.heroMan;
        const nearHero = scopedControl !== null && hm && hm.hp > 0 && Math.hypot(vfxX - hm.x, vfxY - hm.y) < 150;
        if (!nearHero) {
            this.skillCamTimer = SKILL_CAM_HOLD_SEC;
            this.skillCamReturn = 0;
            this.skillCamX = vfxX;
            this.skillCamY = vfxY;
            this.skillCamFollowUnits = [];
        }
    }
    const __castT1 = performance.now();
    spawnSkillVfx.call(this, f, six, vfxX, vfxY, viewer !== null, vfxTargets, vfxPoints);
    const __castT2 = performance.now();

    // 玩家献计与武将自动放计分开演出；技能结算仍共用上面的同一套逻辑。
    const sideKey: 'attacker' | 'defender' = f === 0 ? 'attacker' : 'defender';
    (window as any).game?.combatUI?.onScene13SkillCast?.(sideKey, six, skillName, gid ?? undefined, skillId, viewer ?? undefined);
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
 * 🔴 [2026-10-30 主人令「并战计夺兵 / 败战计减兵：随机一个三排兵种，伤害集中，不够再用第二兵种凑数」]
 * 选兵顺序：对方三排兵种随机排序，一个兵种取完才轮到下一个；三排以外的兵种（策反来的、伏兵等）排在三排之后。
 * 同一兵种内锚定同一分队、离锚点近的先（集中，不全场散抽）；锚点：玩家按官职放计取离玩家本队最近的，武将放计随机。
 * 主将队一律排在最后（10-27 主人令「主将队有毅力」）。
 */
function orderSixVictimsByRowType(this: Scene13WarLayer, list: WarMan[], side: 0 | 1, ref: { x: number; y: number } | null): WarMan[] {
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
        const anchor = ref
            ? group.reduce((best, m) =>
                ((m.x - ref.x) ** 2 + (m.y - ref.y) ** 2 < (best.x - ref.x) ** 2 + (best.y - ref.y) ** 2 ? m : best), group[0])
            : group[Math.floor(Math.random() * group.length)];
        const anchorLane = anchor.lane;
        const ax = anchor.x, ay = anchor.y;
        group.sort((a, b) => {
            const la = a.lane === anchorLane ? 0 : 1;
            const lb = b.lane === anchorLane ? 0 : 1;
            if (la !== lb) return la - lb;
            return ((a.x - ax) ** 2 + (a.y - ay) ** 2) - ((b.x - ax) ** 2 + (b.y - ay) ** 2);
        });
        out.push(...group);
    }
    if (commanderTail.length > 0) {
        const cx = ref?.x ?? commanderTail[0].x, cy = ref?.y ?? commanderTail[0].y;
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
        // 计策折损不是任何单位砍死的，不计单位功（见 2026-10-22 查六计时修）
        this.onManKilled(v, null);
    }
    this.skillKillQueue = rest;
}
