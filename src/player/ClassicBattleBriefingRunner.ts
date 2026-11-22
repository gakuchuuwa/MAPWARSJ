/**
 * ClassicBattleBriefingRunner —— 名将经典战「战略大局」播报器
 *
 * 🔴 [2026-11-11 主人定] 战略播报从玩家「上一支军团解散、去找下一位武将」那一刻开始念，
 *    一直念到这一仗开打；战术播报从开打（进战术模式）开始念。
 * 🔴 [2026-11-22 主人定] 取消人为 5 秒屏间留白；多屏长行军严格按 `strategicAnchors` 挂点触发：
 *    起点（开拔）念第 1 屏，后续各屏等军团走到对应途经据点再开口，不再一股脑连念。
 */

import type { ChronicleStrategicAnchor } from '../data/chronicle/ChronicleTypes';

type SpeakFn = (text: string, onDone?: () => void, onStart?: () => void, minBannerMs?: number) => void;

export interface StrategicAnchoredItem {
    text: string;
    anchor?: ChronicleStrategicAnchor;
}

/** 取消人为屏间留白（保留导出常量兼容引用处） */
export const SCREEN_GAP_MS = 0;

/** 途经据点触发半径（km）：覆盖路网绕城外环，确保路过该城必触发 */
const CITY_ANCHOR_TRIGGER_KM = 45;
/** 兼容旧数据末屏挂「战场」时的提前开念半径（km，约提前 30 秒） */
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
    /** 用于兼容旧「等距」挂点：记录起始位置与终点坐标 */
    private departPos: { lat: number; lng: number } | null = null;
    private fieldPos: { lat: number; lng: number } | null = null;
    private speaking = false;
    private stopRequested = false;
    /** 已经开过口的武将（同一场不重念） */
    private readonly started = new Set<string>();

    constructor(private readonly getSpeak: () => SpeakFn | undefined) {}

    /** 正在负责的是哪一场（经典战编号；整场全部念完或停下后为 null） */
    public currentGeneralId(): string | null { return this.generalId; }

    /** 当前是否正在发声（或在队列连续播出中）；挂点等待期间为 false */
    public isBusy(): boolean { return this.speaking || this.queue.length > 0; }

    public hasStarted(generalId: string): boolean { return this.started.has(generalId); }

    /** 无挂点模式（单屏 / 非编年史）：依次念完 */
    public start(generalId: string, paragraphs: string[]): void {
        if (this.generalId === generalId || this.started.has(generalId)) return;
        const list = paragraphs.map((p) => p.trim()).filter(Boolean);
        if (!list.length) return;
        this.started.add(generalId);
        this.generalId = generalId;
        this.anchoredItems = [];
        this.nextAnchorIdx = 0;
        this.departPos = null;
        this.fieldPos = null;
        this.queue = list;
        this.stopRequested = false;
        if (!this.speaking) this.next();
    }

    /** 挂点模式：开拔项立刻念，后续途经据点项等军团走到再播 */
    public startAnchored(generalId: string, items: StrategicAnchoredItem[]): void {
        if (this.generalId === generalId || this.started.has(generalId)) return;
        const clean = items.map((it) => ({ ...it, text: it.text.trim() })).filter((it) => it.text.length > 0);
        if (!clean.length) return;
        this.started.add(generalId);
        this.generalId = generalId;
        this.anchoredItems = clean;
        this.nextAnchorIdx = 0;
        this.queue = [];
        this.stopRequested = false;

        const dep = clean.find((it) => it.anchor?.kind === 'depart' && it.anchor.lat != null && it.anchor.lng != null)?.anchor;
        const fld = clean.find((it) => it.anchor?.kind === 'field' && it.anchor.lat != null && it.anchor.lng != null)?.anchor;
        this.departPos = dep?.lat != null && dep.lng != null ? { lat: dep.lat, lng: dep.lng } : null;
        this.fieldPos = fld?.lat != null && fld.lng != null ? { lat: fld.lat, lng: fld.lng } : null;

        // 立即入队所有前置导语（无 anchor）及开拔第 1 屏（depart）
        while (this.nextAnchorIdx < this.anchoredItems.length) {
            const it = this.anchoredItems[this.nextAnchorIdx];
            if (!it.anchor || it.anchor.kind === 'depart') {
                this.queue.push(it.text);
                this.nextAnchorIdx++;
            } else {
                break;
            }
        }
        if (!this.speaking) this.next();
    }

    /** 每帧传入随行军团当前位置，命中下一个途经据点时立刻开播对应屏 */
    public updatePosition(pos: { lat: number; lng: number }): void {
        if (this.stopRequested || this.nextAnchorIdx >= this.anchoredItems.length) return;
        const cur = this.anchoredItems[this.nextAnchorIdx];
        const a = cur.anchor;
        if (!a) {
            this.enqueueAnchor(this.nextAnchorIdx);
            return;
        }
        if (a.kind === 'city' && a.lat != null && a.lng != null) {
            if (haversineKm(pos, { lat: a.lat, lng: a.lng }) <= CITY_ANCHOR_TRIGGER_KM) {
                this.enqueueAnchor(this.nextAnchorIdx);
                return;
            }
            // 若因寻路绕过当前站而已经逼近更后面的一站，顺延推进以免永久卡住
            for (let k = this.nextAnchorIdx + 1; k < this.anchoredItems.length; k++) {
                const later = this.anchoredItems[k].anchor;
                if (later?.kind === 'city' && later.lat != null && later.lng != null
                    && haversineKm(pos, { lat: later.lat, lng: later.lng }) <= CITY_ANCHOR_TRIGGER_KM) {
                    this.nextAnchorIdx = k;
                    this.enqueueAnchor(k);
                    return;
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
        if (a.kind === 'even' && this.departPos && this.fieldPos) {
            const totalStraight = Math.max(1, haversineKm(this.departPos, this.fieldPos));
            const frac = this.nextAnchorIdx / Math.max(1, this.anchoredItems.length - 1);
            const distFromStart = haversineKm(this.departPos, pos);
            if (distFromStart >= totalStraight * frac) {
                this.enqueueAnchor(this.nextAnchorIdx);
            }
        }
    }

    /** 军团抵达战场时调用：仅兼容旧数据的「战场」末屏兜底触发，新数据（末项为途经城）不重复开念 */
    public onReachBattlefield(): void {
        if (this.stopRequested || this.nextAnchorIdx >= this.anchoredItems.length) return;
        const last = this.anchoredItems[this.anchoredItems.length - 1];
        if (last.anchor?.kind === 'field') {
            this.nextAnchorIdx = this.anchoredItems.length - 1;
            this.enqueueAnchor(this.nextAnchorIdx);
        } else {
            // 路过末站已在途经据点播过；若因极特殊寻路未擦过末站且当前空着，则直接收口不卡开战
            this.nextAnchorIdx = this.anchoredItems.length;
        }
    }

    private enqueueAnchor(idx: number): void {
        const it = this.anchoredItems[idx];
        this.nextAnchorIdx = idx + 1;
        if (!it) return;
        this.queue.push(it.text);
        if (!this.speaking) this.next();
    }

    /** 当前这段念完就停（开打 / 改找没有经典战的人 / 任务作废） */
    public stopAfterCurrent(): void {
        if (this.gapTimer) { clearTimeout(this.gapTimer); this.gapTimer = null; this.speaking = false; }
        this.stopRequested = true;
        this.generalId = null;
        this.queue = [];
        this.anchoredItems = [];
        this.nextAnchorIdx = 0;
    }

    /** 读档 / 换局：全部清空 */
    public reset(): void {
        this.stopAfterCurrent();
        this.started.clear();
    }

    private next(): void {
        if (this.stopRequested || this.queue.length === 0) {
            this.speaking = false;
            if (this.queue.length === 0 && this.nextAnchorIdx >= this.anchoredItems.length) {
                this.generalId = null;
            }
            return;
        }
        const speak = this.getSpeak();
        if (!speak) { this.speaking = false; return; }
        const line = this.queue.shift()!;
        this.speaking = true;
        speak(line, () => {
            if (!this.stopRequested && this.queue.length > 0) {
                if (SCREEN_GAP_MS > 0) {
                    this.gapTimer = setTimeout(() => { this.gapTimer = null; this.next(); }, SCREEN_GAP_MS);
                } else {
                    this.next();
                }
                return;
            }
            this.speaking = false;
            // 若期间又有新锚点入队或新场启动，立即接上
            if (!this.stopRequested && this.queue.length > 0) {
                this.next();
            } else if (this.nextAnchorIdx >= this.anchoredItems.length) {
                this.generalId = null;
            }
        });
    }
}
