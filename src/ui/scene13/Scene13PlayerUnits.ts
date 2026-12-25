/**
 * 玩家（乱入者）与维序者：入场编队、点地走位、阵亡重生、落单并队。
 *
 * [2026-12-24 主人令整理 Scene13WarLayer.ts] 从主文件原样搬出，逻辑一行未改；写法同 Scene13Render.ts：
 * 函数以 `this: Scene13WarLayer` 调用，状态仍在战斗主类上。
 */
import type { Scene13WarLayer } from '../Scene13WarLayer';
import { WAR_TYPES } from '../../data/WarTypes';
import type { Scene13PlayerSetup } from '../../player/PlayerHero';
import { AIM_JITTER, DEPLOY_FADE, HERO_SPEED_MULT, LANE_REGROUP_SEC } from './Scene13CombatMath';
import { FIRE_LANCER_TYPES, PROJ_TYPE } from './Scene13ProjectilesAndFx';
import { SKILL_FRENZY_MOVE } from './Scene13Skills';
import { type Scene13WarInit, type WarMan, shapeMan } from './Scene13Types';
import { marchDepthSpacingOf, marchSpacingOf } from './Scene13UnitTables';

/**
 * 🔴 [2026-11-07 主人报「战术模式中，探马者不和其他军团站一起，请修复」]
 * 玩家（探马者）离本军多远就算「被甩出阵外」：本军活兵**一个都不在**这个圈里 ⇒ 并入最近的活队。
 * 取 300：一排队距 375、同排队距 240~336（见 ROW_PITCH / COL_SPACING），
 * 正常站在方阵里最近战友不会超过一个列距，300 绝不会误触；一旦落到阵外空地立刻算数。
 */
const HERO_STRAY_DIST = 300;

export function rebuildPlayerCtlLanes(this: Scene13WarLayer, setup: Scene13PlayerSetup): void {
    this.playerCtlLanes.clear();
    const f = setup.side;
    const row0 = this.spawns.filter((s) => s.f === f && s.row === 0);
    const normUnitKey = (k: string) => k.replace(/^elite_/, '').replace(/_elite$/, '');
    const matchKey = (a: string, b: string | null | undefined) =>
        !!b && (a === b || normUnitKey(a) === normUnitKey(b));
    const sameKey = (s: { f: number; key: string }) =>
        setup.unitKey !== null && s.f === f && matchKey(s.key, setup.unitKey);
    // 先锋：主角兵种所在的那一排；这支军团里没有主角的兵种（学自别家、或换了编制）就给前排，
    // 原先这种情况一个队都不给，先锋的玩家技只剩本人
    const vanguardPort = setup.control === 'front'
        ? this.spawns.find((s) => sameKey(s) && !s.commander)
        : undefined;
    const vanguardRow = vanguardPort?.row ?? 0;
    for (const s of this.spawns) {
        if (s.f !== f) continue;
        if (setup.control === 'all') this.playerCtlLanes.add(s.lane);
        else if (setup.control === 'front') {
            if (!s.commander && s.row === vanguardRow) this.playerCtlLanes.add(s.lane);
        }
    }
    if (setup.control === 'one') {
        const activeHeroLane = this.heroMan ? this.heroMan.lane : this.pendingHeroLane;
        const heroPort = activeHeroLane >= 0
            ? this.spawns.find((s) => s.f === f && s.lane === activeHeroLane && (!s.commander || !!this.tournament))
            : undefined;
        const pick = heroPort
            ?? this.spawns.find((s) => sameKey(s) && !s.commander)
            ?? this.spawns.find((s) => sameKey(s))
            ?? this.spawns.find((s) => s.f === f && s.row === -1 && !s.commander)
            ?? row0.find((s) => !s.commander)
            ?? row0[0];
        if (pick) this.playerCtlLanes.add(pick.lane);
    }
}

/** 点战场地面 → 玩家前往（屏幕坐标 → 逻辑坐标，含左右对调换算） */
export function setHeroMoveToScreen(this: Scene13WarLayer, x: number, y: number): void {
    const m = this.heroMan;
    if (!m || !this.active || m.hp <= 0) return;
    const W = this.canvas?.width ?? window.innerWidth;
    const H = this.canvas?.height ?? window.innerHeight;
    // 渲染是「缩放」，反算即去缩放
    const ux = this.worldCX + (x - W / 2 - this.tacticalPanX) / this.tacticalZoom;
    const uy = this.worldCY + (y - H / 2 - this.tacticalPanY) / this.tacticalZoom;
    [m.tx, m.ty] = this.fieldBound(ux, uy);
    this.heroInput = null;
    this.heroClickOrder = { x: m.tx, y: m.ty };   // 这道令归队与 aimAt 都不许改写，走到才清
    this.heroClickBest = Infinity;
    this.heroClickStallT = 0;
}

/**
 * start 里布置玩家：自带精锐编队（探马及以上且选了精锐）放在前排之前，玩家再往前一点。
 * 受控编队按官阶：one = 自带精锐（没有就前排第一口）/ front = 整个前排 + 自带精锐 / all = 本方全部口。
 */
export function setupPlayerUnits(this: Scene13WarLayer, init: Scene13WarInit): void {
    this.playerSetup = null;
    this.playerCtlLanes.clear();
    this.playerCmd = 'attack';
    this.heroInput = null;
    this.heroClickOrder = null;
    this.heroMan = null;
    this.keeperMan = null;
    this.pendingHeroLane = -1;
    this.pendingKeeperLane = -1;
    this.heroRespawnTimer = 0;
    this.keeperRespawnTimer = 0;
    this.heroStranded = false;
    this.keeperStranded = false;
    this.playerSixFrenzyTimer = 0;
    this.playerSixShieldTimer = 0;
    this.playerSixPanicMaxTimer = 0;
    this.playerKills = 0;
    this.heroRejoinT = 0;   // 🔴 [2026-11-07] 一开场就先查一次「玩家在不在本军阵里」
    const game = (window as any).game;
    // 小队模式：玩家不在军中也能上场（故事块小仗多半发生在平民阶段）
    const skirmishSide = this.skirmish?.playerSide;
    let setup: Scene13PlayerSetup | null = skirmishSide !== undefined
        ? game?.playerHero?.buildScene13SkirmishSetup?.(skirmishSide) ?? null
        : game?.playerHero?.buildScene13Setup?.(init.followedOnDefenderSide === true) ?? null;
    // 🔴 [2026-11-07 主人定·战术模式「乱入者 VS 维序者」]
    //    即便公共玩家在战略层尚未入伍或处于快速对决，进入战术模式也由双方各出一名普通士兵代表「乱入者」与「维序者」对峙。
    if (!setup && !this.skirmish) {
        const defSide: 0 | 1 = init.followedOnDefenderSide === true ? 1 : 0;
        const sideSpawns = this.spawns.filter((s) => s.f === defSide && !s.commander);
        // 晋级赛乱入者在主将队里，兵模取主将队的兵种
        const cmdPort = this.tournament ? this.spawns.find((s) => s.f === defSide && s.commander && s.pool > 0) : undefined;
        const fallbackKey = cmdPort?.key ?? sideSpawns[0]?.key ?? this.spawns.find((s) => s.f === defSide)?.key ?? 'light_infantry';
        const fallbackStats = WAR_TYPES[fallbackKey] ?? WAR_TYPES.light_infantry;
        setup = {
            side: defSide,
            heroKey: fallbackKey,
            heroName: game?.playerHero?.name || '乱入者',
            heroStats: {
                hp: fallbackStats.hp,
                atk: fallbackStats.atk,
                meleeArmor: fallbackStats.meleeArmor,
                pierceArmor: fallbackStats.pierceArmor,
                reload: fallbackStats.reload,
                rng: fallbackStats.rng,
                spd: fallbackStats.spd,
                bonus: { ...(fallbackStats.bonus ?? {}) },
            },
            unitKey: null,
            control: 'none',
            onKill: () => {},
            onHeroDown: () => {},
        };
    }
    if (!setup) return;
    const f = setup.side;
    const row0 = this.spawns.filter((s) => s.f === f && s.row === 0);
    // 小队模式允许玩家这一方只有他本人（「一个人先追」），没有出兵口也照样上场
    if (!row0.length && !this.skirmish) return;
    const base = this.spawnBases[f] ?? { x: row0[0].x, y: row0[0].y };

    this.playerSetup = setup;

    /* 🔴 [2026-09-18 主人定]「玩家自带精锐顶替编制里的一口，胡说八道，**玩家永远不能改变军团的兵种**。
     *    我什么时候说过替换兵种啦？」—— 整段「玩家精锐顶替编制一口」已删除。
     *
     * 这段是 AI 自己推论出来的，不是主人定的。查 docs/AGENTS/player-rules-verbatim.md 三·二节：
     *   主人原话只有 12a~12e 五条 —— 12a 斥候控制自己 / 12b 探马控制一支军队 /
     *   12c 先锋控制一排军队 / 12d 将军控制全部军队 / 12e 任何时候双方都必须是 9 支军队。
     *   **五条全是「控制权」，没有一个字提到玩家带兵入场或替换兵种。**
     *   12e 说的是「必须 9 支」，AI 却由它推出「那就让玩家精锐顶替一口」，
     *   顺手给了玩家改写军团编制的权力 —— 主人从没这么说过。
     *   （原话表里那段「玩家带精锐入场时精锐顶替编制里的一口」是**表格外的 AI 注解**，已一并改正。）
     *
     * 现在：军团编制在 13 里**原样呈现**，9 口是军团自己的 9 口，玩家一个兵种都不改。
     * 玩家本人照旧以 hero 身份在场（🔴 [2026-10-03] 已按主人令绑到本队 lane，见 setupPlayerUnits：
     * 不再是 lane=-1），按官阶控制军团**现有**的部队。
     * ⚠️ 别再把这段加回来。要动编制必须有主人原话，不能从「必须 9 支」反推出「可以替换」。 */
    // 🔴 [2026-09-07 主人定]「探马控同兵种的一队、先锋控同兵种的一排」。
    //    setup.unitKey = 玩家面板选中的本势力兵种；本方阵中 key 相同的口才归他指挥。
    //    还没学到兵种（unitKey 为 null）→ 退回旧口径：one=自带精锐/前排第一口，front=整个前排。
    const normUnitKey = (k: string) => k.replace(/^elite_/, '').replace(/_elite$/, '');
    const matchKey = (a: string, b: string | null | undefined) =>
        !!b && (a === b || normUnitKey(a) === normUnitKey(b));
    this.rebuildPlayerCtlLanes(setup);

    this.ensureType(setup.heroKey, f);
    if (this.statsFor(setup.heroKey, f, true).rng > 65) this.ensureProj(PROJ_TYPE[setup.heroKey] ?? 'PROJ_ARROW');
    if (FIRE_LANCER_TYPES.has(setup.heroKey)) this.ensureProj('PROJ_SHOT');
    // 🔴 [2026-10-03 主人令]「把玩家也绑上锚点，不然要他乱跑。玩家的兵模是什么就和那一队锚定。」
    // 🔴 [2026-10-15 主人令「乱入者的出兵口，请和他的本队兵一致」]
    // 🔴 [2026-11-11 统一生成逻辑] 优先锚定有兵源的非主将常规分队（!s.commander && s.pool > 0），不混入阵前主将队（晋级赛例外，见下）；
    //    正规战术战统一交给 spawnTick 首波排阵时把该队对应槽位的那 1 名士兵直接设为乱入者/维序者，消除双轨坐标与多出 1 人问题。
    const mySpawns = this.spawns.filter((s) => s.f === f);
    // 🔴 [2026-12-22 主人「乱入者和维序者在淘汰赛中，可以为主将队一员」] 晋级赛主将队也算候选
    const squadSpawns = mySpawns.filter((s) => (!s.commander || !!this.tournament) && s.pool > 0);
    const pickAny = <T,>(list: T[]): T | undefined => list[Math.floor(Math.random() * list.length)];
    const ctlPort = this.playerCtlLanes.size === 1
        ? squadSpawns.find((s) => this.playerCtlLanes.has(s.lane))
        : undefined;
    const heroCls = WAR_TYPES[setup.heroKey]?.cls ?? (setup.unitKey ? WAR_TYPES[setup.unitKey]?.cls : undefined);
    const sameCls = (s: { f: number; key: string }) => !!heroCls && s.f === f && WAR_TYPES[s.key]?.cls === heroCls;
    // 🔴 [2026-12-22 主人「让乱入者，维序者成为主将队的一员」] 晋级赛：乱入者固定在本方主将队（没有主将队才在全部队里随机挑）
    let anchorPort = this.tournament
        ? (squadSpawns.find((s) => s.commander) ?? pickAny(squadSpawns))
        : squadSpawns.find((s) => s.key === setup.heroKey)
        ?? (setup.unitKey ? squadSpawns.find((s) => s.key === setup.unitKey) : undefined)
        ?? squadSpawns.find((s) => matchKey(s.key, setup.heroKey))
        ?? (setup.unitKey ? squadSpawns.find((s) => matchKey(s.key, setup.unitKey)) : undefined)
        ?? squadSpawns.find(sameCls)
        ?? ctlPort;
    if (!anchorPort && squadSpawns.length) {
        // 🔴 [2026-10-28 主人令「请挨着本军，或者放到军中」] 未匹配到同兵种时取常规分队中军（row 1 优先，次取 row 0）
        const sRow1 = squadSpawns.filter((s) => s.row === 1);
        const sRow0 = squadSpawns.filter((s) => s.row === 0);
        const centerPool = sRow1.length ? sRow1 : (sRow0.length ? sRow0 : squadSpawns);
        anchorPort = centerPool.reduce(
            (best, s) => (Math.hypot(s.x - base.x, s.y - base.y) < Math.hypot(best.x - base.x, best.y - base.y) ? s : best),
            centerPool[0],
        );
    }
    if (!anchorPort) {
        anchorPort = mySpawns.find((s) => s.pool > 0) ?? row0[0] ?? mySpawns[0];
    }

    if (this.skirmish) {
        const heroPort = anchorPort ?? {
            f, key: setup.heroKey, x: base.x, y: base.y,
            pool: 0, pop: 1, spawned: 0, slotN: 0, lane: -1, row: 0, commander: false,
        };
        const inMarch = this.deployT > 0;
        const heroUnitKey = setup.heroKey;
        const files = this.filesOfSide(heroUnitKey, f);
        const sp = marchSpacingOf(heroUnitKey);
        const heroDep = heroPort.lane >= 0 ? marchDepthSpacingOf(heroUnitKey) : 0;
        const heroSlotY = heroPort.lane >= 0 ? (Math.floor(files / 2) - (files - 1) / 2) * sp : 0;
        const uFwd = this.advanceVec[f];
        const uSide = this.sideVec[f];
        const hx = heroPort.x - uFwd.x * heroDep + uSide.x * heroSlotY;
        const hy = heroPort.y - uFwd.y * heroDep + uSide.y * heroSlotY;
        const jx = (Math.random() - 0.5) * 2 * AIM_JITTER;
        const jy = (Math.random() - 0.5) * 2 * AIM_JITTER;
        const fadeDur = DEPLOY_FADE;
        const hero: WarMan = shapeMan({
            f, key: setup.heroKey, jx, jy, lane: heroPort.lane, hero: true,
            zid: this.manSeq++,
            x: hx, y: hy, tx: hx, ty: hy,
            hp: this.heroMaxHp(setup.heroKey, f),
            dir: this.dir8(uFwd.x, uFwd.y),
            ph: Math.random() * 8, st: 0, foe: null, next: Math.random() * 0.2,
            fightT: 0, aimT: 0.033, lock: 0, atkSt: 0, atkFlip: false,
            prevX: hx, prevY: hy, anchorX: hx, anchorY: hy, netT: 0, stuckT: 0, sepX: 0, sepY: 0, y0: hy,
            flag: false, fo: Math.random() * 600,
            march: inMarch && heroPort.lane >= 0, port: inMarch && heroPort.lane >= 0 ? heroPort : null,
            dep: heroDep, slotY: heroSlotY, pop: 0,
            claims: 0, claimsNext: 0, atkers: 0, atkNext: 0, fadeT: fadeDur, fadeMax: fadeDur,
        });
        this.heroMan = hero;
        this.men.push(hero);
        this.rebuildPlayerCtlLanes(setup);
        this.camTier = -1;
        this.camWatchMan = null;
        this.userInteractingTimer = 0;
        this.tacticalPanX = (this.worldCX - hx) * this.tacticalZoom;
        this.tacticalPanY = (this.worldCY - hy) * this.tacticalZoom;
        this.clampTacticalPan();
        this.diagPush('playerSetup', { side: f, control: setup.control, lanes: this.playerCtlLanes.size, unitKey: setup.unitKey });
        return;
    }

    if (anchorPort) {
        this.pendingHeroLane = anchorPort.lane;
        this.rebuildPlayerCtlLanes(setup);
    }

    // 🔴 [2026-11-07 主人定·战术模式「乱入者 VS 维序者」]
    //    对立一方（1 - f）同样由所在分队方阵内的 1 名士兵担任「维序者」，统一由 spawnTick 首波生成。
    const ef = (1 - f) as 0 | 1;
    const enemySpawns = this.spawns.filter((s) => s.f === ef && s.pool > 0);
    const enemySquads = enemySpawns.filter((s) => !s.commander);
    const eRow1 = enemySquads.filter((s) => s.row === 1);
    const eRow0 = enemySquads.filter((s) => s.row === 0);
    const ePool = eRow1.length ? eRow1 : (eRow0.length ? eRow0 : (enemySquads.length ? enemySquads : enemySpawns));
    const eBase = this.spawnBases[ef] ?? (ePool[0] ? { x: ePool[0].x, y: ePool[0].y } : { x: this.worldCX, y: this.worldCY });
    // 晋级赛：维序者固定在对方主将队（没有主将队才在全部队里随机挑）
    const keeperPort = this.tournament
        ? (enemySpawns.find((s) => s.commander) ?? pickAny(enemySpawns) ?? null)
        : ePool.length
        ? ePool.reduce((best, s) => (Math.hypot(s.x - eBase.x, s.y - eBase.y) < Math.hypot(best.x - eBase.x, best.y - eBase.y) ? s : best), ePool[0])
        : null;
    if (keeperPort) {
        this.ensureType(keeperPort.key, ef);
        this.pendingKeeperLane = keeperPort.lane;
    }

    this.diagPush('playerSetup', { side: f, control: setup.control, lanes: this.playerCtlLanes.size, unitKey: setup.unitKey });
}

/** 玩家键盘移动（有输入时接管这一帧：不索敌不出手，只走）。返回 true = 本帧已处理 */
export function stepHeroInput(this: Scene13WarLayer, m: WarMan, dt: number): boolean {
    const inp = this.heroInput;
    if (!inp) return false;
    const spdK = this.terrainSpeedAt(m.x, m.y) * (this.unitHasFrenzy(m) ? SKILL_FRENZY_MOVE : 1.0) * (m.hero ? HERO_SPEED_MULT : 1);
    const spd = this.statsFor(m.key, m.f, m.hero === true).spd * spdK;
    const dx = inp.dx;
    const dy = inp.dy;
    const upK = this.uphillSpeedK(m.x, m.y, dx, dy);
    const [bx, by] = this.fieldBound(m.x + dx * spd * upK * dt, m.y + dy * spd * upK * dt);
    m.x = bx; m.y = by; m.tx = bx; m.ty = by;
    m.dir = this.dir8Hyst(m.dir, dx, dy);
    m.st = 0;
    m.foe = null;
    m.fightT = 0;
    m.lock = Math.max(0, (m.lock ?? 0) - dt);
    m.stuckT = 0;
    if (m.fadeT > 0) m.fadeT -= dt;
    m.ph += dt * 8;
    return true;
}

export function heroDown(this: Scene13WarLayer, m: WarMan): void {
    if (m === this.keeperMan) {
        if (this.keeperRespawnTimer > 0) return;
        m.hp = 0;
        m.pop = 0;
        this.pushCorpse(m);
        this.keeperRespawnTimer = 10;
        return;
    }
    if (this.heroRespawnTimer > 0) return; // 正在倒计时复活中，防重复触发
    m.hp = 0;
    m.pop = 0;
    this.pushCorpse(m);
    this.heroRespawnTimer = 10;
    this.heroInput = null;
    this.playerSetup?.onHeroDown();
    this.diagPush('heroDown', { sec: +this.battleSec.toFixed(1) });
}

export function syncRepToLiveSquad(this: Scene13WarLayer, m: WarMan | null, isPlayer: boolean): void {
    if (!m || m.hp <= 0 || this.marching || m.march || this.skirmish) return;
    const laneStats = new Map<number, { x: number; y: number; n: number }>();
    for (const u of this.men) {
        if (u.hp <= 0 || u.f !== m.f || u.hero || u.siegeW || u.lane < 0 || u.guardPost) continue;
        const cur = laneStats.get(u.lane);
        if (cur) { cur.x += u.x; cur.y += u.y; cur.n++; }
        else laneStats.set(u.lane, { x: u.x, y: u.y, n: 1 });
    }
    if (laneStats.size === 0) {
        for (const u of this.men) {
            if (u.hp <= 0 || u.f !== m.f || u.hero || u.siegeW || u.lane < 0) continue;
            const cur = laneStats.get(u.lane);
            if (cur) { cur.x += u.x; cur.y += u.y; cur.n++; }
            else laneStats.set(u.lane, { x: u.x, y: u.y, n: 1 });
        }
    }
    if (laneStats.size === 0) return;
    for (const st of laneStats.values()) { st.x /= st.n; st.y /= st.n; }
    const curSt = laneStats.get(m.lane);
    const curDist = curSt ? Math.hypot(curSt.x - m.x, curSt.y - m.y) : Infinity;
    if (curSt && curDist <= 550 && !this.remnantLanes.has(m.lane)) return;
    let bestLane = m.lane;
    let bestDist = curDist;
    for (const [lane, st] of laneStats) {
        if (this.remnantLanes.has(lane) && curSt && !this.remnantLanes.has(m.lane)) continue;
        const d = Math.hypot(st.x - m.x, st.y - m.y);
        if (!curSt || d + 180 < bestDist) {
            bestDist = d;
            bestLane = lane;
        }
    }
    if (bestLane !== m.lane && bestLane >= 0) {
        m.lane = bestLane; this.rosterVer++;
        const port = this.spawns[bestLane];
        if (port) {
            const files = this.filesOfSide(port.key, m.f as 0 | 1);
            const sp = marchSpacingOf(port.key);
            const spDep = marchDepthSpacingOf(port.key);
            m.dep = spDep;
            m.slotY = (Math.floor(files / 2) - (files - 1) / 2) * sp;
        }
        if (isPlayer && this.playerSetup && this.playerSetup.control === 'one') {
            this.rebuildPlayerCtlLanes(this.playerSetup);
        }
    }
}

export function respawnRepUnit(this: Scene13WarLayer, m: WarMan, isPlayer: boolean): void {
    // 优先在仍有在场本队士兵或仍有后备兵源的本方出兵口复活并归队
    this.syncRepToLiveSquad(m, isPlayer);
    const _port = (m.lane >= 0 ? this.spawns[m.lane] : undefined) ?? this.spawnBases[m.f] ?? { x: this.worldCX, y: this.worldCY };
    const [x, y] = (m.f === 1 && this.battleType === 'siege' && this.deCity)
        ? this.settleCitySpawn(_port.x, _port.y, m.key)   // 城内复活不压墙、不进建筑
        : [_port.x, _port.y];
    m.hp = this.heroMaxHp(m.key, m.f);
    m.x = x; m.y = y; m.tx = x; m.ty = y; m.prevX = x; m.prevY = y; m.anchorX = x; m.anchorY = y;
    const _fwd = this.fwdOf(m);
    m.dir = this.dir8(_fwd.x, _fwd.y);
    m.foe = null; m.aimFoe = null; m.reservedFoe = null; m.lock = 0; m.st = 0; m.fightT = 0; m.stuckT = 0; m.kiting = false;
    m.noFoeSec = LANE_REGROUP_SEC;
    m.outside1 = undefined;
    m.guardPost = (m.f === 1 && this.battleType === 'siege' && !!this.deCity && !this.isDefenderGateDestroyed())
        ? { x, y }
        : undefined;
    m.fadeT = 2; m.fadeMax = 2;
    if (isPlayer) {
        this.heroInput = null;
        this.heroClickOrder = null;
    }
    if (!this.men.includes(m)) {
        this.men.push(m);
    }
    this.syncRepToLiveSquad(m, isPlayer);
}

export function keepRepWithTroops(this: Scene13WarLayer, m: WarMan | null, isPlayer: boolean): boolean {
    if (!this.active || this.over || !m || m.hp <= 0 || this.skirmish || !this.men.includes(m)) {
        return false;
    }
    if (this.deployT > 0 && m.lane >= 0) return false;
    const f = m.f;
    let nearest = Infinity;
    for (const u of this.men) {
        if (u === m || u.hp <= 0 || u.hero || u.f !== f || u.siegeW) continue;
        const d = Math.hypot(u.x - m.x, u.y - m.y);
        if (d < nearest) nearest = d;
    }
    const manualBusy = isPlayer && (!!this.heroInput || !!this.heroClickOrder);
    const stranded = nearest > HERO_STRAY_DIST && !manualBusy && !m.foe;
    if (!stranded) return false;
    const stats = new Map<number, { x: number; y: number; n: number; dep: number }>();
    for (const u of this.men) {
        if (u.hp <= 0 || u.hero || u.f !== f || u.lane < 0 || u.siegeW) continue;
        const cur = stats.get(u.lane) ?? { x: 0, y: 0, n: 0, dep: 0 };
        cur.x += u.x; cur.y += u.y; cur.dep += u.dep; cur.n++;
        stats.set(u.lane, cur);
    }
    if (!stats.size) return true;
    let bestLane = -1, bestD = Infinity;
    for (const [lane, st] of stats) {
        const d = Math.hypot(st.x / st.n - m.x, st.y / st.n - m.y);
        if (d < bestD) { bestD = d; bestLane = lane; }
    }
    const st = stats.get(bestLane);
    if (!st) return true;
    m.lane = bestLane; this.rosterVer++;
    m.dep = Math.round(st.dep / st.n);
    m.slotY = 0;
    m.port = m.march ? (this.spawns[bestLane] ?? null) : null;
    m.stuckT = 0;
    m.netT = 0;
    if (this.deployT > 0) {
        let px = st.x / st.n, py = st.y / st.n;
        [px, py] = this.fieldBound(px, py);
        m.x = px; m.y = py; m.tx = px; m.ty = py;
        m.prevX = px; m.prevY = py;
        m.anchorX = px; m.anchorY = py;
        m.y0 = py;
    }
    if (isPlayer && this.playerSetup && this.playerSetup.control === 'one') this.rebuildPlayerCtlLanes(this.playerSetup);
    return true;
}
