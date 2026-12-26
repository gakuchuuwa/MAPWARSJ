/**
 * ClassicBattleBriefingRunner —— 名将经典战「战略大局」播报器
 *
 * 🔴 [2026-11-11 主人定] 战略播报从玩家「上一支军团解散、去找下一位武将」那一刻开始念，
 *    一直念到这一仗开打；战术播报从开打（进战术模式）开始念。
 * 🔴 [2026-11-22 主人定] 取消人为 5 秒屏间留白；多屏长行军严格按 `strategicAnchors` 途经据点触发：
 *    起点（开拔）念第 1 屏，后续各屏等军团真正进入并走出对应途经据点再开口（同时配「沿路累计里程」双保险防漏帧），
 *    做到「走到哪，说到哪」，绝不漏屏、绝不早播。
 * 🔴 [2026-11-27 定稿 R6.1] 战略播报必须念完才开战：抵战场前沿若尚有未触发／未念完屏，
 *    全部入队列阵静候，播完瞬间开战；提供 forceComplete 作防假死超时兜底（不复用旧 20 km 外卡死）。
 */

import type { ChronicleStrategicAnchor } from '../data/chronicle/ChronicleTypes';
import { findStrategicAnchorPass } from '../data/chronicle/strategicAnchorPass';

type SpeakFn = (text: string, onDone?: (skipped?: boolean) => void, onStart?: () => void, minBannerMs?: number) => void;

export interface StrategicAnchoredItem {
    text: string;
    anchor?: ChronicleStrategicAnchor;
}

export interface ChaseBriefingOptions {
    bridges: string[];
    startPos: { lat: number; lng: number };
    targetPos: { lat: number; lng: number };
}

/** 取消人为屏间留白（保留导出常量兼容引用处） */
export const SCREEN_GAP_MS = 0;

/** 玩家长途奔袭每满 1500 km 触发下一屏转场播报（2026-12-03 主人定） */
const CHASE_BRIDGE_STEP_KM = 1500;
/** 玩家距目标进入 1500 km 以内（或会合入伍）时切入本场战略播报（2026-12-03 主人定） */
const CHASE_STRATEGIC_ENTER_KM = 1500;

/** 判定「进入据点」半径（km，约 0.16°，与路线途经点消费半径一致） */
const CITY_ANCHOR_ENTER_KM = 18;
/** 进据点后开始远离的出城增量（km）：穿过城心刚出据点即触发 */
const CITY_ANCHOR_EXIT_DELTA_KM = 3;
/** 沿路累计里程防漏保险偏移（km）：若高速跳帧或绕城外环未擦 18km 圈，沿真实折线超过该城 15km 即补触发 */
const ROUTE_KM_EXIT_BUFFER_KM = 15;
/** 兼容幕 2–7 旧数据末屏挂「战场」时的提前开念半径（km，约提前 30 秒） */
const FIELD_ANCHOR_LEAD_KM = 550;

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
    const R = 6371;
    const toRad = (x: number) => (x * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    let dLngDeg = b.lng - a.lng;
    while (dLngDeg > 180) dLngDeg -= 360;
    while (dLngDeg < -180) dLngDeg += 360;
    const dLng = toRad(dLngDeg);
    const s = Math.sin(dLat / 2) ** 2
        + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

export class ClassicBattleBriefingRunner {
    private generalId: string | null = null;
    private gapTimer: ReturnType<typeof setTimeout> | null = null;
    /** 已触发、待播出的队列 */
    private queue: string[] = [];
    /** 挂点模式下的完整列表与下一个待触发下标 */
    private anchoredItems: StrategicAnchoredItem[] = [];
    private nextAnchorIdx = 0;
    /** 严格「进据点 → 出据点」状态跟踪 */
    private enteredAnchorIdx = -1;
    private minDistToAnchorKm = Infinity;
    /** 真实行军折线与沿路累计里程（防跳帧/绕城漏检的双保险） */
    private routePoly: Array<{ lat: number; lng: number }> | null = null;
    private routeCumKm: number[] = [];
    private anchorRouteKm: Array<number | null> = [];
    private maxRouteKm = 0;
    private lastRouteVertex = 0;
    /** 用于兼容旧「等距」挂点：记录起始位置与终点坐标 */
    private departPos: { lat: number; lng: number } | null = null;
    private fieldPos: { lat: number; lng: number } | null = null;
    /** 玩家长途奔袭转场状态（≥1500 km 每满 1500 km 播一屏，距目标 ≤1500 km 或会合时切入战略） */
    private chaseActive = false;
    private chaseBridges: string[] = [];
    private nextChaseBridgeIdx = 0;
    private chaseLastPos: { lat: number; lng: number } | null = null;
    private chaseTravelKm = 0;
    private deferredStrategicQueue: string[] = [];
    private strategicUnlocked = true;
    private speaking = false;
    private stopRequested = false;
    /** 已经开过口的武将（同一场不重念） */
    private readonly started = new Set<string>();

    constructor(private readonly getSpeak: () => SpeakFn | undefined, private readonly prefetch?: (text?: string) => void) {}

    /** 正在负责的是哪一场（经典战编号；整场全部念完或停下后为 null） */
    public currentGeneralId(): string | null { return this.generalId; }

    /** 当前是否正在发声（或在队列连续播出中）；挂点等待期间为 false */
    public isBusy(): boolean { return this.speaking || this.queue.length > 0; }

    /** 尚未入队的挂点屏数（抵战场时须一并刷入队列） */
    public pendingAnchorCount(): number {
        return Math.max(0, this.anchoredItems.length - this.nextAnchorIdx);
    }

    /** 队列中 + 正在念 + 尚未入队 的剩余战略屏数（超时兜底用） */
    public remainingScreenCount(): number {
        const pendingBridge = this.chaseActive && this.nextChaseBridgeIdx < this.chaseBridges.length ? 1 : 0;
        return this.queue.length
            + (this.speaking ? 1 : 0)
            + this.deferredStrategicQueue.length
            + pendingBridge
            + this.pendingAnchorCount();
    }

    public hasStarted(generalId: string): boolean { return this.started.has(generalId); }

    public hasRoutePolyline(): boolean { return !!this.routePoly && this.routePoly.length >= 2; }

    /** 无挂点模式（单屏 / 非编年史）：依次念完；长途奔袭时先按 1500 km 播转场，进入 1500 km 再接战略 */
    public start(generalId: string, paragraphs: string[], chase?: ChaseBriefingOptions): void {
        if (this.generalId === generalId || this.started.has(generalId)) return;
        const list = paragraphs.map((p) => p.trim()).filter(Boolean);
        const bridges = (chase?.bridges ?? []).map((p) => p.trim()).filter(Boolean);
        if (!list.length && !bridges.length) return;
        this.started.add(generalId);
        this.generalId = generalId;
        this.clearAnchorState();
        this.stopRequested = false;

        if (chase && haversineKm(chase.startPos, chase.targetPos) > CHASE_STRATEGIC_ENTER_KM) {
            this.chaseActive = true;
            this.strategicUnlocked = false;
            this.chaseBridges = bridges;
            this.nextChaseBridgeIdx = 0;
            this.chaseLastPos = { ...chase.startPos };
            this.chaseTravelKm = 0;
            this.deferredStrategicQueue = list;
            this.queue = [];
            if (bridges.length > 0) {
                this.queue.push(bridges[0]);
                this.nextChaseBridgeIdx = 1;
            }
        } else {
            this.queue = [...bridges, ...list];
        }
        if (!this.speaking && this.queue.length > 0) this.next();
    }

    /** 挂点模式：开拔项立刻念，后续途经据点项严格等军团走出该据点再播；长途奔袭时先按 1500 km 播转场 */
    public startAnchored(
        generalId: string,
        items: StrategicAnchoredItem[],
        targetPos?: { lat: number; lng: number },
        chase?: ChaseBriefingOptions,
    ): void {
        if (this.generalId === generalId || this.started.has(generalId)) return;
        const clean = items.map((it) => ({ ...it, text: it.text.trim() })).filter((it) => it.text.length > 0);
        const bridges = (chase?.bridges ?? []).map((p) => p.trim()).filter(Boolean);
        if (!clean.length && !bridges.length) return;
        this.started.add(generalId);
        this.generalId = generalId;
        this.clearAnchorState();
        this.anchoredItems = clean;
        this.queue = [];
        this.stopRequested = false;

        const dep = clean.find((it) => it.anchor?.kind === 'depart' && it.anchor.lat != null && it.anchor.lng != null)?.anchor;
        const fld = clean.find((it) => it.anchor?.kind === 'field' && it.anchor.lat != null && it.anchor.lng != null)?.anchor;
        this.departPos = dep?.lat != null && dep.lng != null ? { lat: dep.lat, lng: dep.lng } : null;
        this.fieldPos = targetPos
            ? { lat: targetPos.lat, lng: targetPos.lng }
            : (fld?.lat != null && fld.lng != null ? { lat: fld.lat, lng: fld.lng } : null);

        if (chase && haversineKm(chase.startPos, chase.targetPos) > CHASE_STRATEGIC_ENTER_KM) {
            this.chaseActive = true;
            this.strategicUnlocked = false;
            this.chaseBridges = bridges;
            this.nextChaseBridgeIdx = 0;
            this.chaseLastPos = { ...chase.startPos };
            this.chaseTravelKm = 0;
            if (bridges.length > 0) {
                this.queue.push(bridges[0]);
                this.nextChaseBridgeIdx = 1;
            }
            if (!this.speaking && this.queue.length > 0) this.next();
            return;
        }

        if (bridges.length > 0) this.queue.push(...bridges);
        this.enqueueInitialAnchoredItems();
        if (!this.speaking && this.queue.length > 0) this.next();
    }

    private enqueueInitialAnchoredItems(): void {
        while (this.nextAnchorIdx < this.anchoredItems.length) {
            const it = this.anchoredItems[this.nextAnchorIdx];
            if (!it.anchor || it.anchor.kind === 'depart') {
                this.queue.push(it.text);
                this.nextAnchorIdx++;
            } else {
                break;
            }
        }
    }

    /** 每帧传入玩家奔袭位置与目标位置：每满 1500 km 播下一屏转场，距目标 ≤1500 km 或会合入伍时切入战略播报 */
    public updateChaseProgress(
        playerPos: { lat: number; lng: number },
        targetPos: { lat: number; lng: number },
        attached: boolean,
    ): void {
        if (!this.chaseActive || this.stopRequested) return;
        if (this.chaseLastPos) {
            const step = haversineKm(this.chaseLastPos, playerPos);
            if (step > 0 && step < 500) this.chaseTravelKm += step;
        }
        this.chaseLastPos = { ...playerPos };

        const distToTarget = haversineKm(playerPos, targetPos);
        if (attached || distToTarget <= CHASE_STRATEGIC_ENTER_KM) {
            this.unlockStrategic();
            return;
        }

        while (
            this.nextChaseBridgeIdx < this.chaseBridges.length
            && this.chaseTravelKm >= this.nextChaseBridgeIdx * CHASE_BRIDGE_STEP_KM
        ) {
            this.queue.push(this.chaseBridges[this.nextChaseBridgeIdx]);
            this.nextChaseBridgeIdx++;
        }
        if (!this.speaking && this.queue.length > 0) this.next();
    }

    private unlockStrategic(): void {
        if (!this.chaseActive && this.strategicUnlocked) return;
        this.chaseActive = false;
        this.strategicUnlocked = true;
        // 若仍有未播的转场屏，只补末屏（引出新战区），不把过时的中段沿途屏堆在战场门口
        if (this.nextChaseBridgeIdx < this.chaseBridges.length) {
            this.queue.push(this.chaseBridges[this.chaseBridges.length - 1]);
            this.nextChaseBridgeIdx = this.chaseBridges.length;
        }
        if (this.deferredStrategicQueue.length > 0) {
            this.queue.push(...this.deferredStrategicQueue);
            this.deferredStrategicQueue = [];
        }
        if (this.anchoredItems.length > 0 && this.nextAnchorIdx === 0) {
            this.enqueueInitialAnchoredItems();
        }
        if (!this.speaking && this.queue.length > 0) this.next();
    }

    /** 注入本场军团真实行军完整折线，按沿路累计里程单调投影各途经挂点（彻底防漏屏） */
    public setRoutePolyline(poly: Array<{ lat: number; lng: number }>): void {
        if (!poly || poly.length < 2 || this.anchoredItems.length === 0) return;
        this.routePoly = poly;
        this.routeCumKm = new Array(poly.length);
        this.routeCumKm[0] = 0;
        for (let i = 1; i < poly.length; i++) {
            this.routeCumKm[i] = this.routeCumKm[i - 1] + haversineKm(poly[i - 1], poly[i]);
        }
        const totalKm = this.routeCumKm[poly.length - 1];
        this.anchorRouteKm = new Array(this.anchoredItems.length).fill(null);
        let searchFrom = 0;
        for (let idx = 0; idx < this.anchoredItems.length; idx++) {
            const a = this.anchoredItems[idx].anchor;
            if (!a || a.kind === 'depart') {
                this.anchorRouteKm[idx] = 0;
            } else if (a.kind === 'city' && a.lat != null && a.lng != null) {
                if (a.passage !== undefined) {
                    const passageIndex = findStrategicAnchorPass(
                        poly.map((point) => haversineKm(point, { lat: a.lat!, lng: a.lng! })),
                        a.passage,
                    );
                    if (passageIndex >= searchFrom) {
                        this.anchorRouteKm[idx] = this.routeCumKm[passageIndex];
                        searchFrom = passageIndex;
                    }
                    continue;
                }
                let bestI = searchFrom;
                let bestD = Infinity;
                for (let i = searchFrom; i < poly.length; i++) {
                    const d = haversineKm(poly[i], { lat: a.lat, lng: a.lng });
                    if (d < bestD) { bestD = d; bestI = i; }
                }
                // 仅当该城确实落在折线 80 km 内才采纳投影里程，防止非路网点误投影
                if (bestD <= 80) {
                    this.anchorRouteKm[idx] = this.routeCumKm[bestI];
                    searchFrom = bestI;
                }
            }
            // 🔴 [2026-11-27 定稿 R6.1] 禁挂战场／禁等距；field／even 分支已删除，非法 kind 不投影
        }
        this.maxRouteKm = 0;
        this.lastRouteVertex = 0;
    }

    /** 将当前坐标沿折线单调向前投影，更新累计行军里程 */
    private advanceRouteKm(pos: { lat: number; lng: number }): number | null {
        const poly = this.routePoly;
        if (!poly || poly.length < 2) return null;
        // 优先在当前位置前后窗口找最近点；若跳跃太大（如首次同步）则全段向后搜
        let bestI = this.lastRouteVertex;
        let bestD = Infinity;
        const winStart = Math.max(0, this.lastRouteVertex - 10);
        const winEnd = Math.min(poly.length - 1, this.lastRouteVertex + 80);
        for (let i = winStart; i <= winEnd; i++) {
            const d = haversineKm(poly[i], pos);
            if (d < bestD) { bestD = d; bestI = i; }
        }
        if (bestD > 60) {
            for (let i = this.lastRouteVertex; i < poly.length; i++) {
                const d = haversineKm(poly[i], pos);
                if (d < bestD) { bestD = d; bestI = i; }
            }
        }
        if (bestD <= 120) {
            const km = this.routeCumKm[bestI];
            if (km > this.maxRouteKm) {
                this.maxRouteKm = km;
                this.lastRouteVertex = bestI;
            }
        }
        return this.maxRouteKm;
    }

    /** 每帧传入随行军团当前位置：出据点即播＋沿路累计里程防漏双保险 */
    public updatePosition(pos: { lat: number; lng: number }): void {
        if (this.stopRequested || !this.strategicUnlocked || this.nextAnchorIdx >= this.anchoredItems.length) return;
        const curRouteKm = this.advanceRouteKm(pos);
        const cur = this.anchoredItems[this.nextAnchorIdx];
        const a = cur.anchor;
        if (!a) {
            this.enqueueAnchor(this.nextAnchorIdx);
            return;
        }
        if (a.kind === 'city' && a.lat != null && a.lng != null) {
            const dist = haversineKm(pos, { lat: a.lat, lng: a.lng });
            const targetKm = this.anchorRouteKm[this.nextAnchorIdx];

            // 保险判据：沿真实行军折线已实打实走出该据点 > 15 km（彻底防高速跳帧/绕城外环漏检）
            if (curRouteKm != null && targetKm != null && curRouteKm >= targetKm + ROUTE_KM_EXIT_BUFFER_KM) {
                // 若一次越过多站，跳到最新已越过的那一站，不连播过时旧站
                let latestPassed = this.nextAnchorIdx;
                for (let k = this.nextAnchorIdx + 1; k < this.anchoredItems.length; k++) {
                    const kmK = this.anchorRouteKm[k];
                    if (kmK != null && curRouteKm >= kmK + ROUTE_KM_EXIT_BUFFER_KM) {
                        latestPassed = k;
                    }
                }
                this.nextAnchorIdx = latestPassed;
                this.enqueueAnchor(latestPassed);
                return;
            }

            if (a.passage !== undefined) return;

            // 视觉精判：军团进入据点（≤18 km）→ 穿过城心刚出据点即触发
            if (this.enteredAnchorIdx !== this.nextAnchorIdx) {
                if (dist <= CITY_ANCHOR_ENTER_KM) {
                    this.enteredAnchorIdx = this.nextAnchorIdx;
                    this.minDistToAnchorKm = dist;
                }
            } else {
                if (dist < this.minDistToAnchorKm) {
                    this.minDistToAnchorKm = dist;
                } else if (dist >= this.minDistToAnchorKm + CITY_ANCHOR_EXIT_DELTA_KM || dist > CITY_ANCHOR_ENTER_KM) {
                    this.enqueueAnchor(this.nextAnchorIdx);
                }
            }
            return;
        }
        if (a.kind === 'field' && a.lat != null && a.lng != null) {
            if (haversineKm(pos, { lat: a.lat, lng: a.lng }) <= FIELD_ANCHOR_LEAD_KM) {
                this.enqueueAnchor(this.nextAnchorIdx);
            }
            return;
        }
        if (a.kind === 'even') {
            const targetKm = this.anchorRouteKm[this.nextAnchorIdx];
            if (curRouteKm != null && targetKm != null && curRouteKm >= targetKm) {
                this.enqueueAnchor(this.nextAnchorIdx);
                return;
            }
            if (this.departPos && this.fieldPos) {
                const totalStraight = Math.max(1, haversineKm(this.departPos, this.fieldPos));
                const frac = this.nextAnchorIdx / Math.max(1, this.anchoredItems.length - 1);
                if (haversineKm(this.departPos, pos) >= totalStraight * frac) {
                    this.enqueueAnchor(this.nextAnchorIdx);
                }
            }
        }
    }

    /**
     * 军团抵达战场时调用：把尚未触发的战略屏全部入队（定稿 R6.1：必须念完才开战，严禁只补末屏截断中段）。
     * 无挂点模式（开局已入满队列）此处无操作。
     */
    public onReachBattlefield(): void {
        if (this.stopRequested) return;
        if (!this.strategicUnlocked) this.unlockStrategic();
        while (this.nextAnchorIdx < this.anchoredItems.length) {
            this.enqueueAnchor(this.nextAnchorIdx);
        }
    }

    /**
     * 防假死超时兜底：清空队列与挂点态，立刻结束本场战略播报（开战触发口在超时后调用）。
     * 不复用旧「距战场 20 km 外卡死」逻辑。
     * 已开播标记必须保留：本场尚未结算时，下一帧仍会检查待战状态；若清掉它会把同一战略队列从头重建并循环播报。
     * 停音由调用方 `speechAnnouncer.stopBriefing()` 负责。
     */
    public forceComplete(): void {
        if (this.gapTimer) { clearTimeout(this.gapTimer); this.gapTimer = null; }
        this.stopRequested = true;
        this.speaking = false;
        this.generalId = null;
        this.queue = [];
        this.clearAnchorState();
    }

    private enqueueAnchor(idx: number): void {
        const it = this.anchoredItems[idx];
        this.nextAnchorIdx = idx + 1;
        this.enteredAnchorIdx = -1;
        this.minDistToAnchorKm = Infinity;
        if (!it) return;
        this.queue.push(it.text);
        if (!this.speaking) this.next();
    }

    private clearAnchorState(): void {
        this.anchoredItems = [];
        this.nextAnchorIdx = 0;
        this.enteredAnchorIdx = -1;
        this.minDistToAnchorKm = Infinity;
        this.routePoly = null;
        this.routeCumKm = [];
        this.anchorRouteKm = [];
        this.maxRouteKm = 0;
        this.lastRouteVertex = 0;
        this.departPos = null;
        this.fieldPos = null;
        this.chaseActive = false;
        this.chaseBridges = [];
        this.nextChaseBridgeIdx = 0;
        this.chaseLastPos = null;
        this.chaseTravelKm = 0;
        this.deferredStrategicQueue = [];
        this.strategicUnlocked = true;
    }

    /** 当前这段念完就停（开打 / 改找没有经典战的人 / 任务作废） */
    public stopAfterCurrent(): void {
        if (this.gapTimer) { clearTimeout(this.gapTimer); this.gapTimer = null; this.speaking = false; }
        this.stopRequested = true;
        this.generalId = null;
        this.queue = [];
        this.clearAnchorState();
    }

    /** 读档 / 换局：全部清空 */
    public reset(): void {
        this.stopAfterCurrent();
        this.started.clear();
    }

    private next(): void {
        if (this.stopRequested || this.queue.length === 0) {
            this.speaking = false;
            if (this.queue.length === 0 && !this.chaseActive && this.strategicUnlocked && this.nextAnchorIdx >= this.anchoredItems.length) {
                this.generalId = null;
            }
            return;
        }
        const speak = this.getSpeak();
        if (!speak) { this.speaking = false; return; }
        const line = this.queue.shift()!;
        const generalId = this.generalId;
        this.speaking = true;
        speak(line, (skipped) => {
            if (skipped && this.generalId === generalId) {
                this.forceComplete();
                return;
            }
            if (!this.stopRequested && this.queue.length > 0) {
                if (SCREEN_GAP_MS > 0) {
                    this.gapTimer = setTimeout(() => { this.gapTimer = null; this.next(); }, SCREEN_GAP_MS);
                } else {
                    this.next();
                }
                return;
            }
            this.speaking = false;
            if (!this.stopRequested && this.queue.length > 0) {
                this.next();
            } else if (!this.chaseActive && this.strategicUnlocked && this.nextAnchorIdx >= this.anchoredItems.length) {
                this.generalId = null;
            }
        }, () => {
            if (!this.stopRequested && this.generalId === generalId) {
                const upcoming = this.chaseActive ? this.chaseBridges[this.nextChaseBridgeIdx]
                    : this.anchoredItems[this.nextAnchorIdx]?.text;
                this.prefetch?.(this.queue[0] ?? upcoming);
            }
        });
    }
}
