/**
 * ZoomController — 自动缩放控制
 *
 * 🔴 现行口径：战略地图锁死 ZOOM 9（GameMap maxZoom 9，海战已改为独立海战场面 `src/naval/`，
 *    战术层为独立 13 场景画布，战略地图与 zoom 8 / 10 无关）。
 *   1. 开始跟随新军团 / 开战 / 陆海行军纠偏 → 统一回 ZOOM 9（玩家独行不自动缩放）。
 *   2. 战术层激活期间冻结，不改战略地图缩放。
 */
import { GameMap } from '../map/GameMap';

/** 战略地图统一运行 zoom（ZOOM 9） */
const LAND_ZOOM = 9;
const LAND_MARCH_ZOOM = 9;
const NAVAL_MARCH_ZOOM = 9;
const FOLLOW_START_ZOOM = 9;
/** 行军连续多久（真实毫秒）后兜底对齐回 ZOOM 9 */
const MARCH_ZOOM_TIMEOUT_MS = 15_000;

export class ZoomController {
    private map: GameMap;
    private getFollowedArmy: () => any;
    private getIsInBattle: () => boolean;
    /** 战术层（zoom13 独立画布）是否激活 —— 激活期间规则 5 让位给规则 3 的冻结 */
    private getIsTacticalScene: () => boolean;
    /**
     * 当前跟随的是不是玩家（独行 或 入伍随军都算）。
     * 🔴 **只用来关规则 1**（跟随新目标 → 8）：玩家的镜头交给玩家自己。
     *    规则 5（行军 15 秒 → 陆 9 / 海 9）对玩家照常生效 ——
     *    2026-09-05 主人报「玩家行军 15 秒 ZOOM 不变」，根因就是当时把玩家整个排除在
     *    ZoomController 之外（getFollowedArmy 对玩家返回 null），连规则 5 一起关掉了。
     */
    private getIsPlayerHost: () => boolean;

    /** 上一帧跟随的军团 id —— 变了就说明「换人了」，触发规则 1 */
    private lastArmyId: string | null = null;
    /** 规则 5：陆/海行军连续行军的起始真实时刻；null = 没在计时 */
    private marchZoomSinceMs: number | null = null;
    /** 规则 5：当前行军是海(true)/陆(false)；切换时清零计时 */
    private marchSeaType: boolean | null = null;
    /** 时钟（可注入，便于验收脚本快进） */
    private now: () => number;

    public enabled = true;

    constructor(
        map: GameMap,
        getFollowedArmy: () => any,
        getIsInBattle: () => boolean,
        getIsTacticalScene: () => boolean = () => false,
        getIsPlayerHost: () => boolean = () => false,
        now: () => number = () => Date.now(),
    ) {
        this.map = map;
        this.getFollowedArmy = getFollowedArmy;
        this.getIsInBattle = getIsInBattle;
        this.getIsTacticalScene = getIsTacticalScene;
        this.getIsPlayerHost = getIsPlayerHost;
        this.now = now;
    }

    public tick(): void {
        if (!this.enabled) return;

        const inBattle = this.getIsInBattle();
        const army = this.getFollowedArmy();
        const armyId: string | null = army?.id ?? null;
        const armyAlive = !!army && army.isDestroyed !== true && (army.getTroops?.() ?? 0) > 0;

        // 开打 / 进 13 一律清零规则 5 的计时器：这两种情况下 zoom 由规则 2、3 接管
        if (inBattle || this.getIsTacticalScene()) this.marchZoomSinceMs = null;

        // ── 战略地图开战对齐 ZOOM 9（战术层 13 独立画布激活期间由战术层接管）──
        if (inBattle && armyId && armyAlive && !this.getIsTacticalScene()) {
            this.applyZoom(LAND_ZOOM);
            this.lastArmyId = armyId;
            return;
        }

        // ── 战术层期间冻结（也兜住「军团已战败」等切不了的情形）──
        if (inBattle) {
            this.lastArmyId = armyId;   // 战斗中换人（援军接管跟拍等）不切镜头，但要记住
            return;
        }

        // ── 开始跟随一支新军团 → ZOOM 9（玩家独行不自动缩放）──
        if (armyId !== this.lastArmyId) {
            this.lastArmyId = armyId;
            this.marchZoomSinceMs = null;
            if (armyId && armyAlive) {
                const isPlayerJoined = (army as any)?.playerHostPowerMult != null;
                if (isPlayerJoined) {
                    this.applyZoom(LAND_ZOOM);
                } else if (!this.getIsPlayerHost()) {
                    this.applyZoom(FOLLOW_START_ZOOM);
                }
            }
        }

        // ── 陆/海行军连续 15 秒 → 兜底对齐回 ZOOM 9 ──
        this.tickMarchZoomSwitch(army, armyId, armyAlive);

        // 其余情况：保持当前 zoom 不动（行军途中、战后待命都锁定）
    }

    /**
     * 陆/海行军连续 15 秒 → 若偏离 ZOOM 9 则切回 ZOOM 9。
     * 军团一停 / 陆↔海切换 / 已在 ZOOM 9，计时清零重来。
     */
    private tickMarchZoomSwitch(army: any, armyId: string | null, armyAlive: boolean): void {
        const marching = typeof army?.isMarching === 'function' ? army.isMarching() === true : false;
        const isOnSea = army?.isOnSea === true;
        const targetZoom = isOnSea ? NAVAL_MARCH_ZOOM : LAND_MARCH_ZOOM;
        const atTarget = Math.abs(this.map.getLeafletMap().getZoom() - targetZoom) < 0.01;
        if (!armyId || !armyAlive || !marching || atTarget || this.marchSeaType !== isOnSea) {
            this.marchZoomSinceMs = null;
            this.marchSeaType = isOnSea;
            return;
        }
        const t = this.now();
        if (this.marchZoomSinceMs === null) {
            this.marchZoomSinceMs = t;
            return;
        }
        if (t - this.marchZoomSinceMs < MARCH_ZOOM_TIMEOUT_MS) return;
        // 行军途中没有战斗类型，海军判据只看 isOnSea（勿照抄规则 2 的 field 条件）
        this.applyZoom(targetZoom);
        this.marchZoomSinceMs = null;
    }


    private applyZoom(zoom: number): void {
        const leaflet = this.map.getLeafletMap();
        if (Math.abs(leaflet.getZoom() - zoom) < 0.01) return;
        leaflet.setZoom(zoom, { animate: true });
    }
}
