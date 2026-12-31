import L from 'leaflet';
import { SnowCover, type SnowSource } from './SnowCover';
import { STRATEGIC_MAX_ZOOM } from '../config/StrategicView';
import { perfDoctor } from '../debug/PerfDoctor';
import { marchPace } from '../app/JoinLegionZoom';
import { audioManager, type SoundKey } from '../audio/AudioManager';
import { LandSeaSystem } from '../world/land-sea/LandSeaSystem';
import type { CalendarSeason4 } from '../world/environment/seasonalGround';
import { hasWorldBaseData } from '../ui/scene13/WorldBaseMap';
import {
    WEATHER_SPECS,
    canSustainSnowAt,
    coerceWeatherKindForLocation,
    pickWeightedWeather,
    resolveWeatherPoolAt,
    weatherGapScaleAt,
    type WeatherKind,
} from '../world/environment/weatherCatalog';

/**
 * WeatherLayer - 战略地图动态天气系统（遵循 docs/AGENTS/environment-architecture.md）
 *
 * 支持 7 类与柯本气候带、海陆、海拔、四季实时联动的自然天气：
 *  · SEA_STORM（海上暴风雨：乌云压暗、疾风骤雨、分支闪电雷光、联动海面狂风巨浪）
 *  · MONSOON_SQUALL（季风骤雨：密集斜雨、雨滴涟漪、水汽暗云）
 *  · DRIZZLE_MIST（烟雨薄雾：轻柔细雨丝、流淌云纱、细碎涟漪）
 *  · SEA_FOG（海雾 / 浓雾：多层柔滑半透明云雾团随风流淌）
 *  · SNOW（漫天瑞雪：远中近三层摇曳雪花）
 *  · BLIZZARD（塞外暴风雪：高速斜飞雪粒、白毛风雪雾流线、寒霜雾幕）
 *  · SANDSTORM（大漠风沙：昏黄沙尘幕、高速跃移沙粒、贴地流沙线）
 */
const PANE = 'weatherPane';
const MIN_ZOOM = 6;
const FRAME_MS = 1000 / 30;
const FADE_IN_MS = 4_000;
const FADE_OUT_MS = 5_000;
/** 一团天气结束后晴多久才来下一团（真实秒）：以 5 分钟 ± 40 秒为准（2026-11-04 主人令），再乘当地气候季节的勤稀 weatherGapScaleAt（2026-12-31 主人「天气变化，要真实」）。
 *  原为「上一团生成后 32~44 秒」，而一团本身就下 24~48 秒 ⇒ 约八成时间都有天气、一段接一段。 */
const WEATHER_GAP_MS = 300_000;
const WEATHER_GAP_JITTER_MS = 40_000;
/** 气团跨入不兼容气候带后的防抖宽限（毫秒）：短暂擦过边界不中断，持续不兼容才淡出并换成当地天气续下，绝不原地秒切。
 *  实测跟拍行军擦过小片沙漠/绿洲约 4.5 秒就回来，原 1.2 秒太短 */
const WEATHER_MISMATCH_GRACE_MS = 6_000;
/** 首团自然天气等待 world-base.png 加载就绪的最长兜底时长（毫秒） */
const WORLD_BASE_WAIT_MAX_MS = 8_000;

interface WeatherCell {
    id: number;
    kind: WeatherKind;
    lat: number;
    lng: number;
    radiusDeg: number;
    vLat: number;
    vLng: number;
    windAngle: number;
    spawnedAt: number;
    fadeInMs?: number;
    expiresAt: number;
    nextLightningAt: number;
    lightningEndAt: number;
    lightningSeed: number;
    lightningOffsetX: number;
    lightningOffsetY: number;
    /** 史载锁定天气：不被当地气候/季节纠偏改写（如春初/深秋降雪、大风/严寒/酷暑） */
    lockedKind?: boolean;
    /** 连续与当前视口气候不兼容的起始时间（用于防抖并平滑淡出） */
    mismatchSince?: number;
}

const isSnowKind = (kind: WeatherKind): boolean => kind === 'SNOW' || kind === 'BLIZZARD';
const snowSourceOf = (c: WeatherCell): SnowSource =>
    ({ id: c.id, lat: c.lat, lng: c.lng, radiusDeg: c.radiusDeg, locked: c.lockedKind === true });

interface Particle {
    u: number;      // 0..1 归一化水平种子
    v: number;      // 0..1 归一化垂直种子
    speed: number;  // 速度倍率 0.65..1.45
    size: number;   // 尺寸倍率 0.6..1.5
    phase: number;  // 摇曳相位 0..2PI
    layer: number;  // 0=远景, 1=中景, 2=近景
}

interface FogPuff {
    u: number;
    v: number;
    rx: number;
    ry: number;
    speed: number;
    alpha: number;
    phase: number;
}

export interface TacticalWeatherContext {
    lat: number;
    lng: number;
    elevM?: number | null;
    isSea?: boolean;
    isSnowGround?: boolean;
    /** 史载天气：强制战场就是这种天气（编年史 / 核定海战用），不按当地气候随机，也不守晴期节奏 */
    forceKind?: WeatherKind | null;
    /** 史载无特殊天气（编年史常规晴朗战）：不随机刷出与史实不符的风暴/雨雪 */
    forceClear?: boolean;
}

let activeWeatherLayer: WeatherLayer | null = null;

/**
 * 查询某经纬度当前受到的海上风暴涌浪增幅（0..1），供 CoastalWaveLayer 渲染狂风巨浪与碎沫
 */
export function getSeaStormWaveBoostAt(lat: number, lng: number, now = performance.now()): number {
    if (!activeWeatherLayer) return 0;
    return activeWeatherLayer.getWaveBoostAt(lat, lng, now);
}

export function setWeatherLayerVisible(visible: boolean): void {
    activeWeatherLayer?.setVisible(visible);
}

/**
 * 战术地图（Scene13）开场同步天气：
 * - 若战略地图在该坐标已有活跃气团，直接继承并按当前战场气候/季节/雪地状态校准；
 * - 若战略地图在该处尚无活跃气团，立即按当地真实气候带与季节生成同源天气气团，使战略与战术天气无缝一致。
 */
export function syncTacticalWeatherAt(q: TacticalWeatherContext, now = performance.now()): void {
    activeWeatherLayer?.ensureTacticalWeatherAt(q, now);
}

/**
 * 战术地图（Scene13）每帧同步绘制天气与音效（复用 WeatherLayer 零 GC 粒子池与同一气团状态）
 */
export function renderTacticalWeather(
    ctx: CanvasRenderingContext2D,
    cw: number,
    ch: number,
    q: TacticalWeatherContext,
    now = performance.now(),
): void {
    activeWeatherLayer?.renderTactical(ctx, cw, ch, q, now);
}

/**
 * 🔴 [2026-11-16 海战接天气] 查某处此刻的天气（不生成新气团）：最强的那团、强度 0..1、雨雪斜飘角。
 * 没天气返回 null。海战场面用它决定天气对航速/射程/命中/火攻的影响和风往哪边吹。
 */
export function queryWeatherAt(q: TacticalWeatherContext, now = performance.now()): { kind: WeatherKind; strength: number; windAngle: number } | null {
    return activeWeatherLayer?.queryAt(q, now) ?? null;
}

/** 只看一眼某处此刻的天气，不碰战略天气的计时：乱斗解说赶路时用 */
export function peekWeatherAt(lat: number, lng: number, isSea: boolean, elevM: number | null = null, now = performance.now()): { kind: WeatherKind; strength: number } | null {
    return activeWeatherLayer?.peekAt({ lat, lng, isSea, elevM }, now) ?? null;
}

/** 这一仗开打时地面该不该是雪地：正在下雪，或战略地图上这里刚下过还白着 */
export function snowGroundAtBattleStart(q: TacticalWeatherContext, now = performance.now()): boolean {
    return activeWeatherLayer?.battleSnowAt(q, now) ?? false;
}

export class WeatherLayer extends L.Layer {
    private map: L.Map | null = null;
    private canvas = document.createElement('canvas');
    private ctx = this.canvas.getContext('2d');
    private rafId: number | null = null;
    private visible = true;
    private lastRenderAt = -Infinity;
    /** 画布上是否还有上一帧的内容；无云团且已清空时整帧跳过清屏 */
    private canvasDirty = true;
    private lastTickAt = -Infinity;
    private nextCellId = 1;
    private cells: WeatherCell[] = [];
    private snowCover: SnowCover | null = null;
    private nextSpawnAllowedAt = 0;
    private addedAt = 0;
    /** 进晴朗战术/海战覆盖层期间暂扣战略气团计时起点，回战略图后顺延，不白白消耗天气时长 */
    private strategicClockPausedAt: number | null = null;

    private readonly particles: Particle[] = [];
    private readonly splashes: Particle[] = [];
    private readonly fogPuffs: FogPuff[] = [];

    constructor() {
        super();
        this.canvas.style.position = 'absolute';
        this.canvas.style.pointerEvents = 'none';
        this.initPools();
    }

    private initPools(): void {
        // 确定性高质量伪随机流（mulberry32）：避免原 `u=i*0.618%1, v=i*0.382%1` 满足 u+v≡1 导致全员共线，
        // 以及 `((i*17)%19)` 仅 19 档等差离散速度导致雨滴同速成排移动与周期共振排阵。
        let seed = 0x9e3779b9;
        const nextRand = (): number => {
            seed = (seed + 0x6d2b79f5) | 0;
            let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
            r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
            return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
        };

        // 预分配粒子池，全程零 GC；保持 远(90)/中(80)/近(50) 层数比例并打散顺序
        const layers = new Uint8Array(220);
        for (let i = 0; i < 220; i++) layers[i] = i < 90 ? 0 : i < 170 ? 1 : 2;
        for (let i = layers.length - 1; i > 0; i--) {
            const j = Math.floor(nextRand() * (i + 1));
            const tmp = layers[i];
            layers[i] = layers[j];
            layers[j] = tmp;
        }
        for (let i = 0; i < 220; i++) {
            const layer = layers[i];
            this.particles.push({
                u: nextRand(),
                v: nextRand(),
                speed: (0.72 + nextRand() * 0.63) * (0.75 + layer * 0.22),
                size: (0.68 + nextRand() * 0.62) * (0.72 + layer * 0.28),
                phase: nextRand() * Math.PI * 2,
                layer,
            });
        }
        for (let i = 0; i < 55; i++) {
            this.splashes.push({
                u: nextRand(),
                v: nextRand(),
                speed: 0.78 + nextRand() * 0.68,
                size: 0.7 + nextRand() * 0.8,
                phase: nextRand(),
                layer: i % 2,
            });
        }
        for (let i = 0; i < 16; i++) {
            this.fogPuffs.push({
                u: ((i + nextRand() * 0.75) / 16) % 1,
                v: nextRand(),
                rx: 180 + nextRand() * 260,
                ry: 95 + nextRand() * 150,
                speed: 14 + nextRand() * 22,
                alpha: 0.055 + nextRand() * 0.06,
                phase: nextRand() * Math.PI * 2,
            });
        }
    }

    public onAdd(map: L.Map): this {
        this.map = map;
        if (!map.getPane(PANE)) {
            map.createPane(PANE);
            const pane = map.getPane(PANE)!;
            pane.style.zIndex = '648'; // 高于飞鸟(645)与地面部队(620)，低于 UI 浮层(650+)
            pane.style.pointerEvents = 'none';
        }
        const pane = map.getPane(PANE)!;
        pane.appendChild(this.canvas);

        this.resize();
        this.syncCanvas();
        this.map.on('resize', this.resize);
        activeWeatherLayer = this;
        this.snowCover = new SnowCover(map, (lat, lng) => LandSeaSystem.getSampler().getElevationSync(lat, lng));
        const now = performance.now();
        this.addedAt = now;
        this.nextSpawnAllowedAt = now + 2_500;
        this.rafId = requestAnimationFrame(this.tick);
        return this;
    }

    public onRemove(_map: L.Map): this {
        this.map?.off('resize', this.resize);
        this.map = null;
        if (this.rafId !== null) cancelAnimationFrame(this.rafId);
        this.rafId = null;
        this.canvas.remove();
        this.cells = [];
        this.snowCover?.clear();
        this.snowCover = null;
        audioManager.syncWeatherAudio(null, 0);
        if (activeWeatherLayer === this) activeWeatherLayer = null;
        return this;
    }

    public setVisible(visible: boolean): void {
        this.visible = visible;
        this.canvas.style.display = visible ? 'block' : 'none';
        this.snowCover?.setVisible(visible);
        if (!visible) {
            audioManager.syncWeatherAudio(null, 0);
            if (this.ctx) {
                this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
            }
        }
    }

    public getWaveBoostAt(lat: number, lng: number, now: number): number {
        if (!this.visible || this.cells.length === 0) return 0;
        let maxBoost = 0;
        for (const cell of this.cells) {
            const spec = WEATHER_SPECS[cell.kind];
            if (spec.waveBoost <= 0) continue;
            const w = this.cellStrengthAt(cell, lat, lng, now);
            if (w * spec.waveBoost > maxBoost) {
                maxBoost = w * spec.waveBoost;
            }
        }
        return maxBoost;
    }

    private resize = (): void => {
        if (!this.map) return;
        const size = this.map.getSize();
        this.canvas.width = size.x;
        this.canvas.height = size.y;
        this.canvas.style.width = size.x + 'px';
        this.canvas.style.height = size.y + 'px';
        this.syncCanvas();
    };

    private syncCanvas = (): void => {
        if (!this.map) return;
        const topLeft = this.map.containerPointToLayerPoint([0, 0]);
        L.DomUtil.setPosition(this.canvas, topLeft);
    };

    private getCalendarSeason(): CalendarSeason4 {
        const s = (window as any).game?.timeSystem?.getSeason?.();
        return (typeof s === 'number' && s >= 0 && s <= 3 ? s : 0) as CalendarSeason4;
    }

    private cellTimeAlpha(cell: WeatherCell, now: number): number {
        const fadeIn = Math.min(1, Math.max(0, (now - cell.spawnedAt) / (cell.fadeInMs ?? FADE_IN_MS)));
        const fadeOut = Math.min(1, Math.max(0, (cell.expiresAt - now) / FADE_OUT_MS));
        return fadeIn * fadeIn * (3 - 2 * fadeIn) * fadeOut * fadeOut * (3 - 2 * fadeOut);
    }

    private cellStrengthAt(
        cell: WeatherCell,
        lat: number,
        lng: number,
        now: number,
        elevM?: number | null,
        isSnowGround?: boolean,
    ): number {
        const timeA = this.cellTimeAlpha(cell, now);
        if (timeA <= 0.001) return 0;
        // 🔴 [2026-12-29 主人「下雪的时候，地面怎么不是雪地呢」] 地面开打时就铺定了：不是雪地（明确为 false）就不飘雪
        if (isSnowGround === false && !cell.lockedKind && isSnowKind(cell.kind)) return 0;
        // 🔴 [2026-11-02 优化] 雨雪分界线阻断：降雪与暴风雪气团绝不侵入亚热带/南方温暖视口（史载天气 cell.lockedKind 豁免，严格遵循历史第一）
        if (
            !cell.lockedKind && cell.mismatchSince === undefined &&
            !isSnowGround &&
            (cell.kind === 'SNOW' || cell.kind === 'BLIZZARD') &&
            !canSustainSnowAt(lat, lng, this.getCalendarSeason(), elevM)
        ) {
            return 0;
        }
        const cosLat = Math.max(0.25, Math.cos((lat * Math.PI) / 180));
        const dLat = lat - cell.lat;
        const dLng = (lng - cell.lng) * cosLat;
        const dist = Math.hypot(dLat, dLng);
        if (dist >= cell.radiusDeg) return 0;
        const u = dist / cell.radiusDeg;
        // 平滑余弦钟形气团分布：中心饱满，边缘自然羽化为 0
        const spatial = 0.5 * (1 + Math.cos(Math.PI * u));
        return timeA * spatial;
    }

    private isTacticalOverlayActive(): boolean {
        const war = (window as any).game?.scene13War;
        return !!(war && (war.active || war.lingering));
    }

    /** 🔴 [2026-11-16] 海战场面开着：天气改由海战画布画在船的上面，战略画布这边先清空、暂停 */
    private isNavalOverlayActive(): boolean {
        return (window as any).game?.navalWar?.isActive?.() === true;
    }

    private tick = (now: number): void => {
        this.rafId = requestAnimationFrame(this.tick);
        if (!this.map || !this.ctx || !this.visible || now - this.lastRenderAt < FRAME_MS) return;
        // 战术地图处于前景时，由 Scene13Render 调用 renderTactical 驱动同一套天气与粒子，战略画布暂停重复绘制
        if (this.isTacticalOverlayActive()) return;
        if (this.isNavalOverlayActive()) {
            if (this.canvasDirty && this.ctx) {
                this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
                this.canvasDirty = false;
            }
            return;
        }

        if (this.strategicClockPausedAt !== null) {
            const pausedMs = Math.max(0, now - this.strategicClockPausedAt);
            this.strategicClockPausedAt = null;
            if (pausedMs > 0) {
                for (const c of this.cells) {
                    if (c.lockedKind) continue;
                    c.spawnedAt += pausedMs;
                    c.expiresAt += pausedMs;
                    c.nextLightningAt += pausedMs;
                    if (c.mismatchSince !== undefined) c.mismatchSince += pausedMs;
                }
                if (this.nextSpawnAllowedAt > now - pausedMs) {
                    this.nextSpawnAllowedAt += pausedMs;
                }
            }
        }

        const dt = this.lastTickAt > 0 ? Math.min(0.1, (now - this.lastTickAt) / 1000) : 1 / 30;
        this.lastTickAt = now;
        this.lastRenderAt = now;

        const _t0 = performance.now();
        try {
            this.stepCells(now, dt);
            this.snowCover?.step(dt, this.cells.filter((c) => isSnowKind(c.kind) && now < c.expiresAt).map(snowSourceOf), this.getCalendarSeason());
            this.render(now);
        } finally {
            perfDoctor.note('WeatherLayer.tick(战略动态天气层)', performance.now() - _t0, 'src/map/WeatherLayer.ts:tick');
        }
    };

    private stepCells(now: number, dt: number): void {
        if (!this.map) return;
        const zoom = this.map.getZoom();
        if (zoom < MIN_ZOOM || zoom > STRATEGIC_MAX_ZOOM) return;

        const bounds = this.map.getBounds();
        const keepBounds = bounds.pad(1.5);
        const center = this.map.getCenter();
        const centerIsSea = LandSeaSystem.isSeaAt(L.latLng(center.lat, center.lng));
        const centerElevM = LandSeaSystem.getSampler().getElevationSync(center.lat, center.lng);
        const calendarSeason = this.getCalendarSeason();

        // 1. 推进现有天气气团漂移、季节/地域兼容性检查与闪电计时，清理过期或远离视口的气团
        const viewCosLat = Math.max(0.25, Math.cos((center.lat * Math.PI) / 180));
        const successors: WeatherCell[] = [];
        const drift = dt * marchPace(zoom);   // 推近后云团随军团一起放慢
        this.cells = this.cells.filter((c) => {
            if (now >= c.expiresAt) return false;
            c.lat += c.vLat * drift;
            c.lng += c.vLng * drift;

            // 跨气候带或季节更替时，不原地硬改 c.kind（避免秒切），而是防抖后旧气团淡出、
            // 换成当地相容的天气淡入，续满原定时长；史载锁定气团（编年史强制天气）豁免。
            let isCompatible = true;
            if (!c.lockedKind) {
                const coerced = coerceWeatherKindForLocation(c.kind, {
                    lat: center.lat,
                    lng: center.lng,
                    isSea: centerIsSea,
                    elevM: centerElevM,
                    calendarSeason,
                });
                if (coerced !== c.kind) {
                    isCompatible = false;
                    c.mismatchSince ??= now;
                    const snowBlocked = (c.kind === 'SNOW' || c.kind === 'BLIZZARD')
                        && !canSustainSnowAt(center.lat, center.lng, calendarSeason, centerElevM);
                    if (snowBlocked || now - c.mismatchSince >= WEATHER_MISMATCH_GRACE_MS) {
                        const nextExpire = now + FADE_OUT_MS;
                        if (c.expiresAt > nextExpire) {
                            // 🔴 [2026-11-30] 跟拍行军跨气候带：旧天气淡出、当地天气淡入接着下完这一分钟（原来直接散掉，一团只剩几秒）
                            const replaced = c.expiresAt - nextExpire >= 8_000;
                            if (replaced) {
                                successors.push({
                                    ...c,
                                    id: this.nextCellId++,
                                    kind: coerced,
                                    lat: center.lat,
                                    lng: center.lng,
                                    spawnedAt: now,
                                    fadeInMs: FADE_OUT_MS,
                                    nextLightningAt: now + 2_200 + Math.random() * 3_500,
                                    lightningEndAt: 0,
                                    mismatchSince: undefined,
                                });
                            }
                            c.expiresAt = nextExpire;
                            if (!replaced && c.expiresAt - c.spawnedAt < 25_000) {
                                this.nextSpawnAllowedAt = Math.min(this.nextSpawnAllowedAt, c.expiresAt + 45_000);
                            }
                        }
                    }
                } else {
                    c.mismatchSince = undefined;
                }
            }

            const dLat = center.lat - c.lat;
            const dLng = (center.lng - c.lng) * viewCosLat;
            const distFromView = Math.hypot(dLat, dLng);
            if (!c.lockedKind && isCompatible && distFromView <= 12) {
                // 跟拍军团行军时气团柔和追随视口中心（保持在中心 35% 半径内），避免十几秒被甩出画面提前消失
                const maxOffset = c.radiusDeg * 0.35;
                if (distFromView > maxOffset) {
                    const pull = 1 - Math.exp(-dt * 2.2);
                    const targetLat = center.lat - (dLat / distFromView) * maxOffset;
                    const targetLng = center.lng - (dLng / distFromView) * maxOffset / viewCosLat;
                    c.lat += (targetLat - c.lat) * pull;
                    c.lng += (targetLng - c.lng) * pull;
                }
            } else if (distFromView >= c.radiusDeg && !keepBounds.contains([c.lat, c.lng])) {
                // 大跨度切镜头导致气团提前离场：缩短下次生成等待，避免刚露面几秒就干等 5 分钟
                this.nextSpawnAllowedAt = Math.min(this.nextSpawnAllowedAt, now + 45_000);
                return false;
            }

            if (c.kind === 'SEA_STORM' && now >= c.nextLightningAt) {
                c.lightningEndAt = now + 220 + Math.random() * 160;
                c.nextLightningAt = now + 3_800 + Math.random() * 5_200;
                c.lightningSeed = Math.floor(Math.random() * 10000);
                c.lightningOffsetX = (Math.random() - 0.5) * 0.55;
                c.lightningOffsetY = (Math.random() - 0.5) * 0.35;
                const s = this.cellStrengthAt(c, center.lat, center.lng, now, centerElevM);
                if (this.visible && s > 0.14) {
                    audioManager.play('weather_thunder', { volumeScale: Math.min(1, 0.35 + s * 0.65) });
                }
            }
            return true;
        });
        if (successors.length) this.cells.push(...successors);

        // 2. 若当前视口内尚无活跃气团，按自然节律在当前视野附近生成符合当地气候与季节的天气气团
        //    首团等待 world-base.png 加载就绪（最长兜底 8s），避免开局底图未就绪先刷雨、加载完瞬间不兼容
        const baseDataReady = hasWorldBaseData() || (now - this.addedAt >= WORLD_BASE_WAIT_MAX_MS);
        const hasActiveInView = this.cells.some(
            (c) => this.cellStrengthAt(c, center.lat, center.lng, now, centerElevM) > 0.15,
        );
        if (baseDataReady && !hasActiveInView && this.cells.length < 2 && now >= this.nextSpawnAllowedAt) {
            this.spawnWeatherCellForView(now, center.lat, center.lng, {
                isSea: centerIsSea,
                elevM: centerElevM,
            });
        }
    }

    private spawnWeatherCellForView(
        now: number,
        centerLat: number,
        centerLng: number,
        opts?: {
            isSea?: boolean;
            elevM?: number | null;
            isSnowGround?: boolean;
            warmStart?: boolean;
            forceKind?: WeatherKind | null;
        },
    ): WeatherCell {
        const isSea = opts?.isSea ?? LandSeaSystem.isSeaAt(L.latLng(centerLat, centerLng));
        const elevM =
            opts?.elevM !== undefined
                ? opts.elevM
                : LandSeaSystem.getSampler().getElevationSync(centerLat, centerLng);
        const calendarSeason = this.getCalendarSeason();

        const pool = resolveWeatherPoolAt({
            lat: centerLat,
            lng: centerLng,
            isSea,
            elevM,
            calendarSeason,
        });
        // 仗打到一半才起的天气：地面不是雪地就只抽雨雾风沙
        const bareGroundPool = opts?.isSnowGround === false
            ? pool.filter((c) => !isSnowKind(c.kind))
            : pool;
        const rawKind = pickWeightedWeather(bareGroundPool.length > 0 ? bareGroundPool : pool, Math.random());
        const kind = opts?.forceKind ?? coerceWeatherKindForLocation(rawKind, {
            lat: centerLat,
            lng: centerLng,
            isSea,
            elevM,
            calendarSeason,
            isSnowGround: opts?.isSnowGround,
        });
        const spec = WEATHER_SPECS[kind];

        const dur = spec.durationMs[0] + Math.random() * (spec.durationMs[1] - spec.durationMs[0]);
        const radiusDeg = spec.radiusDeg[0] + Math.random() * (spec.radiusDeg[1] - spec.radiusDeg[0]);
        const windSign = Math.random() < 0.5 ? 1 : -1;
        const windAngle = spec.windAngleRad * windSign + (Math.random() - 0.5) * 0.08;
        const driftDir = Math.random() * Math.PI * 2;

        // 气团中心略偏离视野正中（战术暖启动时紧贴战场中心），随风自然掠过视野
        const spread = opts?.warmStart ? 0.12 : 0.35;
        const offsetLat = (Math.random() - 0.5) * spread;
        const offsetLng = (Math.random() - 0.5) * spread * 1.25;

        const cell: WeatherCell = {
            id: this.nextCellId++,
            kind,
            lat: centerLat + offsetLat,
            lng: centerLng + offsetLng,
            radiusDeg,
            vLat: Math.sin(driftDir) * spec.driftDegPerSec,
            vLng: Math.cos(driftDir) * spec.driftDegPerSec,
            windAngle,
            spawnedAt: now,
            expiresAt: now + dur,
            nextLightningAt: now + 2_200 + Math.random() * 3_500,
            lightningEndAt: 0,
            lightningSeed: Math.floor(Math.random() * 10000),
            lightningOffsetX: 0,
            lightningOffsetY: 0,
            lockedKind: Boolean(opts?.forceKind),
        };
        this.cells.push(cell);
        this.nextSpawnAllowedAt = cell.expiresAt + (isSea ? 1 : weatherGapScaleAt(centerLat, centerLng, calendarSeason)) * (WEATHER_GAP_MS + (Math.random() * 2 - 1) * WEATHER_GAP_JITTER_MS);   // 下完晴多久看当地气候
        return cell;
    }

    /**
     * 进场战术战场时：确保 (lat, lng) 处存在与战略地图同源且符合当地气候/季节的天气气团
     */
    public ensureTacticalWeatherAt(q: TacticalWeatherContext, now = performance.now()): void {
        if (q.forceClear && !q.forceKind) return;
        const isSea = q.isSea ?? LandSeaSystem.isSeaAt(L.latLng(q.lat, q.lng));
        const elevM =
            q.elevM !== undefined && q.elevM !== null
                ? q.elevM
                : LandSeaSystem.getSampler().getElevationSync(q.lat, q.lng);
        const calendarSeason = this.getCalendarSeason();

        let matched: WeatherCell | null = null;
        let bestS = 0;
        for (const c of this.cells) {
            if (now >= c.expiresAt) continue;
            if (!c.lockedKind) {
                const coerced = coerceWeatherKindForLocation(c.kind, {
                    lat: q.lat,
                    lng: q.lng,
                    isSea,
                    elevM,
                    calendarSeason,
                    isSnowGround: q.isSnowGround,
                });
                if (coerced !== c.kind) {
                    if (q.isSnowGround) {
                        c.kind = coerced;
                    } else if (!q.forceKind) {
                        // 切入战术/海战场面瞬间，战略残留的不兼容气团（如陆地沙尘暴进海战、雨团进纯沙漠）直接散场，不跨场景强改或残留
                        c.expiresAt = now;
                        continue;
                    }
                }
            }
            const s = this.cellStrengthAt(c, q.lat, q.lng, now, elevM, q.isSnowGround);
            if (s > bestS) {
                bestS = s;
                matched = c;
            }
        }

        // 战场上正下着 ⇒ 接着下完，不再续到 34 秒；
        //    没在下 ⇒ 守战略地图同一个晴雨节奏，晴期内不为开战硬造一场天气（原来每场仗进场都必有天气）
        if (q.forceKind) {
            // 史载天气：正下着的那团改成史载种类并锁定；没有就立刻在战场上起一团
            if (matched && bestS > 0.12) {
                matched.kind = q.forceKind;
                matched.lockedKind = true;
                matched.expiresAt = Math.max(matched.expiresAt, now + 60_000);
                return;
            }
            this.cells = this.cells.filter((c) => c.kind === q.forceKind);
            this.spawnWeatherCellForView(now, q.lat, q.lng, {
                isSea, elevM, isSnowGround: q.isSnowGround, warmStart: true, forceKind: q.forceKind,
            });
            return;
        }
        if (matched && bestS > 0.12) return;
        if (now < this.nextSpawnAllowedAt) return;

        this.spawnWeatherCellForView(now, q.lat, q.lng, {
            isSea,
            elevM,
            isSnowGround: q.isSnowGround,
            warmStart: true,
        });
    }

    public battleSnowAt(q: TacticalWeatherContext, now: number): boolean {
        if (q.forceKind && !isSnowKind(q.forceKind)) return false;
        if (!q.forceKind && !this.visible) return false;
        const elevM = q.elevM ?? LandSeaSystem.getSampler().getElevationSync(q.lat, q.lng);
        if (!q.forceKind && !canSustainSnowAt(q.lat, q.lng, this.getCalendarSeason(), elevM)) return false;
        const cosLat = Math.max(0.25, Math.cos((q.lat * Math.PI) / 180));
        const falling = q.forceClear && !q.forceKind ? undefined : this.cells.find((c) =>
            isSnowKind(c.kind)
            && c.expiresAt - now > FADE_OUT_MS
            && Math.hypot(q.lat - c.lat, (q.lng - c.lng) * cosLat) < c.radiusDeg * 0.75);
        // 仗在雪里打：记到战略地图上，打完回去那里也是白的
        if (falling) this.snowCover?.add(snowSourceOf(falling), true);
        return Boolean(falling || q.forceKind || this.snowCover?.whiteAt(q.lat, q.lng));
    }

    public peekAt(q: TacticalWeatherContext, now: number): { kind: WeatherKind; strength: number } | null {
        const pausedAt = this.strategicClockPausedAt, got = this.queryAt(q, now);
        this.strategicClockPausedAt = pausedAt;
        return got;
    }

    public queryAt(q: TacticalWeatherContext, now = performance.now()): { kind: WeatherKind; strength: number; windAngle: number } | null {
        if (q.forceClear && !q.forceKind) {
            if (this.strategicClockPausedAt === null) this.strategicClockPausedAt = now;
            return null;
        }
        this.strategicClockPausedAt = null;
        const isSea = q.isSea ?? LandSeaSystem.isSeaAt(L.latLng(q.lat, q.lng));
        const elevM = q.elevM ?? LandSeaSystem.getSampler().getElevationSync(q.lat, q.lng);
        const calendarSeason = this.getCalendarSeason();
        let best: WeatherCell | null = null;
        let bestS = 0;
        for (const c of this.cells) {
            if (now >= c.expiresAt) continue;
            const s = this.cellStrengthAt(c, q.lat, q.lng, now, elevM, q.isSnowGround);
            if (s > bestS) { bestS = s; best = c; }
        }
        if (!best || bestS <= 0.05) return null;
        if (q.forceKind) {
            return { kind: q.forceKind, strength: Math.min(1, bestS), windAngle: best.windAngle };
        }
        if (!best.lockedKind) {
            const coerced = coerceWeatherKindForLocation(best.kind, {
                lat: q.lat, lng: q.lng, isSea, elevM, calendarSeason, isSnowGround: q.isSnowGround,
            });
            if (coerced !== best.kind) {
                return q.isSnowGround
                    ? { kind: coerced, strength: Math.min(1, bestS), windAngle: best.windAngle }
                    : null;
            }
        }
        return { kind: best.kind, strength: Math.min(1, bestS), windAngle: best.windAngle };
    }

    /**
     * 战术地图（Scene13）每帧同步演进并绘制当前战场天气
     */
    public renderTactical(
        g: CanvasRenderingContext2D,
        cw: number,
        ch: number,
        q: TacticalWeatherContext,
        now = performance.now(),
    ): void {
        if (!this.visible) return;
        if (q.forceClear && !q.forceKind) {
            if (this.strategicClockPausedAt === null) this.strategicClockPausedAt = now;
            audioManager.syncWeatherAudio(null, 0);
            return;
        }
        this.strategicClockPausedAt = null;
        const isSea = q.isSea ?? LandSeaSystem.isSeaAt(L.latLng(q.lat, q.lng));
        const elevM =
            q.elevM !== undefined && q.elevM !== null
                ? q.elevM
                : LandSeaSystem.getSampler().getElevationSync(q.lat, q.lng);
        const calendarSeason = this.getCalendarSeason();

        const dt = this.lastTickAt > 0 ? Math.min(0.1, Math.max(0, (now - this.lastTickAt) / 1000)) : 1 / 60;
        this.lastTickAt = now;
        this.lastRenderAt = now;

        this.cells = this.cells.filter((c) => {
            if (now >= c.expiresAt) return false;
            c.lat += c.vLat * dt;
            c.lng += c.vLng * dt;
            if (!c.lockedKind) {
                const coerced = coerceWeatherKindForLocation(c.kind, {
                    lat: q.lat,
                    lng: q.lng,
                    isSea,
                    elevM,
                    calendarSeason,
                    isSnowGround: q.isSnowGround,
                });
                if (coerced !== c.kind) {
                    if (q.isSnowGround) {
                        c.kind = coerced;
                    } else {
                        c.expiresAt = Math.min(c.expiresAt, now + FADE_OUT_MS);
                    }
                }
            }
            if (c.kind === 'SEA_STORM' && now >= c.nextLightningAt) {
                c.lightningEndAt = now + 220 + Math.random() * 160;
                c.nextLightningAt = now + 3_800 + Math.random() * 5_200;
                c.lightningSeed = Math.floor(Math.random() * 10000);
                c.lightningOffsetX = (Math.random() - 0.5) * 0.55;
                c.lightningOffsetY = (Math.random() - 0.5) * 0.35;
                const s = this.cellStrengthAt(c, q.lat, q.lng, now, elevM, q.isSnowGround);
                if (this.visible && s > 0.14) {
                    audioManager.play('weather_thunder', { volumeScale: Math.min(1, 0.35 + s * 0.65) });
                }
            }
            return true;
        });

        let bestCell: WeatherCell | null = null;
        let bestStrength = 0;
        for (const cell of this.cells) {
            // 强制天气刚生成时强度为零，复用正在淡入的气团。
            if (q.forceKind && cell.lockedKind && cell.kind === q.forceKind && now - cell.spawnedAt < FADE_IN_MS) {
                bestCell = cell;
                bestStrength = this.cellStrengthAt(cell, q.lat, q.lng, now, elevM, q.isSnowGround);
                break;
            }
            const s = this.cellStrengthAt(cell, q.lat, q.lng, now, elevM, q.isSnowGround);
            if (s > bestStrength) {
                bestStrength = s;
                bestCell = cell;
            }
        }

        if (q.forceKind) {
            if (!bestCell || bestCell.kind !== q.forceKind) {
                if (bestCell && bestStrength > 0.12) {
                    bestCell.kind = q.forceKind;
                    bestCell.lockedKind = true;
                    bestCell.expiresAt = Math.max(bestCell.expiresAt, now + 45_000);
                } else {
                    this.cells = this.cells.filter((c) => c.kind === q.forceKind);
                    bestCell = this.spawnWeatherCellForView(now, q.lat, q.lng, {
                        isSea,
                        elevM,
                        isSnowGround: q.isSnowGround,
                        warmStart: true,
                        forceKind: q.forceKind,
                    });
                    bestStrength = 0;
                }
            } else {
                bestCell.lockedKind = true;
                // 史载天气在战斗持续期间不中途散去
                if (bestCell.expiresAt - now < 15_000) bestCell.expiresAt = now + 45_000;
            }
        } else if (!bestCell || bestStrength <= 0.08) {
            if (now >= this.nextSpawnAllowedAt) {
                bestCell = this.spawnWeatherCellForView(now, q.lat, q.lng, {
                    isSea,
                    elevM,
                    isSnowGround: q.isSnowGround,
                    warmStart: false,
                });
                bestStrength = this.cellStrengthAt(bestCell, q.lat, q.lng, now, elevM, q.isSnowGround);
            }
        }

        if (!bestCell || bestStrength <= 0.01) {
            audioManager.syncWeatherAudio(null, 0);
            return;
        }

        const cx = cw * 0.5;
        const cy = ch * 0.42;
        const radiusPx = Math.max(cw, ch) * 0.85;
        this.drawCellAndSyncAudio(g, bestCell, bestStrength, cx, cy, radiusPx, cw, ch, now, true);
    }

    private render(now: number): void {
        if (!this.map || !this.ctx) return;
        const g = this.ctx;
        const cw = this.canvas.width;
        const ch = this.canvas.height;
        const zoom = this.map.getZoom();
        if (zoom < MIN_ZOOM || zoom > STRATEGIC_MAX_ZOOM || this.cells.length === 0) {
            // 空画布：清过一次之后就不再每帧挪画布、清屏
            if (this.canvasDirty) {
                g.clearRect(0, 0, cw, ch);
                this.canvasDirty = false;
            }
            audioManager.syncWeatherAudio(null, 0);
            return;
        }
        this.syncCanvas();
        g.clearRect(0, 0, cw, ch);
        this.canvasDirty = true;

        const center = this.map.getCenter();
        const centerElevM = LandSeaSystem.getSampler().getElevationSync(center.lat, center.lng);
        // 交替时同时绘制新旧气团，声音只同步一次，避免每帧反复切换音轨。
        let strongest = 0;
        let dominant: WeatherCell | null = null;
        for (const cell of this.cells) {
            const s = this.cellStrengthAt(cell, center.lat, center.lng, now, centerElevM);
            if (s > strongest) {
                strongest = s;
                dominant = cell;
            }
        }
        if (!dominant || strongest <= 0.001) {
            audioManager.syncWeatherAudio(null, 0);
            return;
        }
        for (const cell of this.cells) {
            const strength = cell === dominant ? strongest : this.cellStrengthAt(cell, center.lat, center.lng, now, centerElevM);
            if (strength <= 0.001) continue;
            const pt = this.map.latLngToContainerPoint([cell.lat, cell.lng]);
            const edge = this.map.latLngToContainerPoint([cell.lat + cell.radiusDeg, cell.lng]);
            const radius = Math.max(Math.min(cw, ch) * 0.75, Math.abs(edge.y - pt.y));
            this.drawCellAndSyncAudio(g, cell, strength, pt.x, pt.y, radius, cw, ch, now, false, cell === dominant);
        }
    }

    private drawCellAndSyncAudio(
        g: CanvasRenderingContext2D,
        bestCell: WeatherCell,
        bestStrength: number,
        cx: number,
        cy: number,
        radiusPx: number,
        cw: number,
        ch: number,
        now: number,
        tactical = false,
        syncAudio = true,
    ): void {
        const t = now / 1000;
        // 战术风暴粒子随旗面向右，雨线同时保留向下分量。
        const stormWindAngle = tactical ? Math.max(0.16, Math.abs(bestCell.windAngle)) : bestCell.windAngle;
        let loopKey: SoundKey | null = null;
        let audioStrength = bestStrength;
        switch (bestCell.kind) {
            case 'SEA_STORM':
                loopKey = 'weather_storm_loop';
                this.drawSeaStorm(g, bestCell, stormWindAngle, bestStrength, cx, cy, radiusPx, cw, ch, t, now);
                break;
            case 'MONSOON_SQUALL':
                loopKey = 'weather_rain_loop';
                this.drawRainWeather(g, stormWindAngle, bestStrength, cx, cy, radiusPx, cw, ch, t, true);
                break;
            case 'DRIZZLE_MIST':
                loopKey = 'weather_rain_loop';
                audioStrength = bestStrength * 0.65;
                this.drawRainWeather(g, bestCell.windAngle, bestStrength, cx, cy, radiusPx, cw, ch, t, false);
                break;
            case 'SEA_FOG':
                loopKey = 'weather_fog_loop';
                this.drawFogWeather(g, bestStrength, cw, ch, t, 'rgba(222, 235, 245,');
                break;
            case 'SNOW':
                loopKey = 'weather_wind_loop';
                audioStrength = bestStrength * 0.75;
                this.drawSnowWeather(g, bestCell, bestStrength, cw, ch, t, false);
                break;
            case 'BLIZZARD':
                loopKey = 'weather_blizzard_loop';
                this.drawSnowWeather(g, bestCell, bestStrength, cw, ch, t, true);
                break;
            case 'SANDSTORM':
                loopKey = 'weather_sandstorm_loop';
                this.drawSandstorm(g, stormWindAngle, bestStrength, cx, cy, radiusPx, cw, ch, t);
                break;
            case 'GALE':
                loopKey = 'weather_wind_loop';
                audioStrength = bestStrength * 0.9;
                this.drawGale(g, bestCell, bestStrength, cw, ch, t);
                break;
            case 'FREEZE':
                loopKey = 'weather_wind_loop';
                audioStrength = bestStrength * 0.55;
                this.drawFreeze(g, bestStrength, cx, cy, radiusPx, cw, ch, t);
                break;
            case 'HEATWAVE':
                loopKey = null;
                this.drawHeatwave(g, bestStrength, cw, ch, t);
                break;
        }
        if (syncAudio) audioManager.syncWeatherAudio(loopKey, audioStrength);
    }

    /** 海上暴风雨：深海雷云压暗 + 狂风斜雨 + 水花涟漪 + 狂风海沫流线 + 分支闪电雷光 */
    private drawSeaStorm(
        g: CanvasRenderingContext2D,
        cell: WeatherCell,
        windAngle: number,
        strength: number,
        cx: number,
        cy: number,
        radiusPx: number,
        cw: number,
        ch: number,
        t: number,
        now: number,
    ): void {
        g.save();

        // 1. 暴风雨深蓝铅灰雷云压暗光晕
        const cloudGrad = g.createRadialGradient(
            cx, cy, radiusPx * 0.08,
            cx, cy, radiusPx * 1.15,
        );
        cloudGrad.addColorStop(0, `rgba(10, 22, 38, ${(0.38 * strength).toFixed(3)})`);
        cloudGrad.addColorStop(0.65, `rgba(14, 28, 46, ${(0.24 * strength).toFixed(3)})`);
        cloudGrad.addColorStop(1, 'rgba(14, 28, 46, 0)');
        g.fillStyle = cloudGrad;
        g.fillRect(0, 0, cw, ch);

        // 2. 翻滚风暴云雾层
        this.drawFogWeather(g, strength * 0.75, cw, ch, t * 2.2, 'rgba(32, 48, 68,');

        // 3. 海面狂风碎沫流线（随狂风掠过海面的白沫水雾丝）
        const windDx = Math.sin(windAngle);
        g.strokeStyle = `rgba(210, 235, 250, ${(0.16 * strength).toFixed(3)})`;
        g.lineWidth = 1.2;
        g.beginPath();
        for (let i = 0; i < 36; i++) {
            const p = this.splashes[i];
            const sx = ((p.u * cw + t * 380 * p.speed * windDx) % (cw + 120) + cw + 120) % (cw + 120) - 60;
            const sy = ((p.v * ch + t * 120 * p.speed) % (ch + 80) + ch + 80) % (ch + 80) - 40;
            const len = (28 + p.size * 26) * strength;
            g.moveTo(sx, sy);
            g.quadraticCurveTo(sx + len * 0.5, sy - 3, sx + len, sy + 2);
        }
        g.stroke();

        // 4. 密集疾风急雨线（远、中、近三层）与海面水花涟漪
        this.drawRainStreaks(g, windAngle, strength, cw, ch, t, 210, 980, 34);
        this.drawRainSplashes(g, strength, cw, ch, t, 48);

        // 5. 云间闪电与雷光映射
        if (now < cell.lightningEndAt) {
            const remain = (cell.lightningEndAt - now) / 380;
            const flashPulse = Math.sin(remain * Math.PI * 3) > 0 ? remain : remain * 0.35;
            const flashAlpha = Math.max(0, Math.min(1, flashPulse)) * strength;
            if (flashAlpha > 0.02) {
                const lx = cw * (0.5 + cell.lightningOffsetX);
                const ly = ch * (0.32 + cell.lightningOffsetY);
                const flashGrad = g.createRadialGradient(lx, ly, 10, lx, ly, Math.max(cw, ch) * 0.65);
                flashGrad.addColorStop(0, `rgba(220, 238, 255, ${(0.42 * flashAlpha).toFixed(3)})`);
                flashGrad.addColorStop(0.4, `rgba(165, 205, 255, ${(0.16 * flashAlpha).toFixed(3)})`);
                flashGrad.addColorStop(1, 'rgba(165, 205, 255, 0)');
                g.fillStyle = flashGrad;
                g.fillRect(0, 0, cw, ch);

                this.drawLightningBolt(g, lx, Math.max(0, ly - 140), cell.lightningSeed, flashAlpha);
            }
        }

        g.restore();
    }

    /** 季风骤雨 / 江南烟雨 */
    private drawRainWeather(
        g: CanvasRenderingContext2D,
        windAngle: number,
        strength: number,
        cx: number,
        cy: number,
        radiusPx: number,
        cw: number,
        ch: number,
        t: number,
        isHeavy: boolean,
    ): void {
        g.save();
        const shadeAlpha = (isHeavy ? 0.22 : 0.11) * strength;
        const grad = g.createRadialGradient(cx, cy, radiusPx * 0.1, cx, cy, radiusPx * 1.15);
        grad.addColorStop(0, `rgba(18, 30, 44, ${shadeAlpha.toFixed(3)})`);
        grad.addColorStop(1, 'rgba(18, 30, 44, 0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, cw, ch);

        this.drawFogWeather(
            g,
            strength * (isHeavy ? 0.55 : 0.72),
            cw,
            ch,
            t * (isHeavy ? 1.4 : 0.85),
            isHeavy ? 'rgba(185, 205, 222,' : 'rgba(218, 232, 242,',
        );

        const count = isHeavy ? 175 : 105;
        const fallSpeed = isHeavy ? 820 : 540;
        const baseLen = isHeavy ? 28 : 19;
        this.drawRainStreaks(g, windAngle, strength, cw, ch, t, count, fallSpeed, baseLen);
        this.drawRainSplashes(g, strength * (isHeavy ? 0.9 : 0.55), cw, ch, t, isHeavy ? 40 : 24);
        g.restore();
    }

    private drawRainStreaks(
        g: CanvasRenderingContext2D,
        windAngle: number,
        strength: number,
        cw: number,
        ch: number,
        t: number,
        count: number,
        fallSpeed: number,
        baseLen: number,
    ): void {
        const sinA = Math.sin(windAngle);
        const cosA = Math.cos(windAngle);
        const paths = [new Path2D(), new Path2D(), new Path2D()];

        const spanX = cw + 200;
        const spanY = ch + 200;
        for (let i = 0; i < count; i++) {
            const p = this.particles[i];
            const spd = fallSpeed * p.speed;
            const rawY = p.v * spanY + t * spd * cosA;
            const wrap = Math.floor(rawY / spanY);
            // 每次落出底边并在屏外回卷到顶边时，按圈数换一条确定性水平轨道，杜绝重复循环与排阵感
            const wrapJitter = Math.sin(wrap * 12.9898 + p.phase * 78.233) * 43758.5453;
            const uCycle = p.u + (wrapJitter - Math.floor(wrapJitter));
            const rawX = uCycle * spanX + t * spd * sinA;
            const x = ((rawX % spanX) + spanX) % spanX - 100;
            const y = ((rawY % spanY) + spanY) % spanY - 100;
            const len = baseLen * p.size;
            const path = paths[p.layer];
            path.moveTo(x, y);
            path.lineTo(x + sinA * len, y + cosA * len);
        }

        g.lineCap = 'round';
        const alphas = [0.22 * strength, 0.36 * strength, 0.52 * strength];
        const widths = [0.85, 1.15, 1.55];
        for (let layer = 0; layer < 3; layer++) {
            g.strokeStyle = `rgba(208, 230, 248, ${alphas[layer].toFixed(3)})`;
            g.lineWidth = widths[layer];
            g.stroke(paths[layer]);
        }
    }

    private drawRainSplashes(
        g: CanvasRenderingContext2D,
        strength: number,
        cw: number,
        ch: number,
        t: number,
        count: number,
    ): void {
        g.strokeStyle = `rgba(215, 236, 252, ${(0.28 * strength).toFixed(3)})`;
        g.lineWidth = 0.9;
        g.beginPath();
        for (let i = 0; i < count; i++) {
            const s = this.splashes[i];
            const cycle = (t * 2.4 * s.speed + s.phase) % 1;
            if (cycle > 0.75) continue;
            const x = s.u * cw;
            const y = s.v * ch;
            const r = (2.0 + cycle * 8.5) * s.size;
            g.moveTo(x + r, y);
            g.ellipse(x, y, r, r * 0.48, 0, 0, Math.PI * 2);
        }
        g.stroke();
    }

    private drawLightningBolt(
        g: CanvasRenderingContext2D,
        startX: number,
        startY: number,
        seed: number,
        alpha: number,
    ): void {
        g.save();
        g.lineCap = 'round';
        g.lineJoin = 'round';

        const buildBranch = (x0: number, y0: number, segs: number, spread: number, s0: number): [number, number][] => {
            const pts: [number, number][] = [[x0, y0]];
            let cx = x0;
            let cy = y0;
            let s = s0;
            for (let i = 0; i < segs; i++) {
                s = (s * 1664525 + 1013904223) >>> 0;
                const r1 = ((s & 0xffff) / 0xffff) - 0.5;
                const r2 = (((s >>> 16) & 0xffff) / 0xffff);
                cx += r1 * spread;
                cy += 18 + r2 * 24;
                pts.push([cx, cy]);
            }
            return pts;
        };

        const mainPts = buildBranch(startX, startY, 10, 46, seed);
        const branchIdx = 3 + (seed % 3);
        const branchOrigin = mainPts[branchIdx];
        const subPts = buildBranch(branchOrigin[0], branchOrigin[1], 5, 36, seed + 7919);

        const strokePts = (pts: [number, number][], width: number, strokeStyle: string) => {
            g.beginPath();
            g.moveTo(pts[0][0], pts[0][1]);
            for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
            g.lineWidth = width;
            g.strokeStyle = strokeStyle;
            g.stroke();
        };

        // 外层雷光辉光 + 亮白闪电主干
        strokePts(mainPts, 5.0, `rgba(155, 205, 255, ${(0.35 * alpha).toFixed(3)})`);
        strokePts(mainPts, 1.8, `rgba(245, 250, 255, ${(0.92 * alpha).toFixed(3)})`);
        strokePts(subPts, 3.2, `rgba(155, 205, 255, ${(0.25 * alpha).toFixed(3)})`);
        strokePts(subPts, 1.1, `rgba(235, 245, 255, ${(0.75 * alpha).toFixed(3)})`);
        g.restore();
    }

    /** 海雾 / 江南云雾：多层半透明柔滑雾团随风流淌 */
    private drawFogWeather(
        g: CanvasRenderingContext2D,
        strength: number,
        cw: number,
        ch: number,
        t: number,
        rgbPrefix: string,
    ): void {
        g.save();
        for (const puff of this.fogPuffs) {
            const x = ((puff.u * (cw + puff.rx * 2) + t * puff.speed) % (cw + puff.rx * 2)) - puff.rx;
            const y = puff.v * ch + Math.sin(t * 0.4 + puff.phase) * 24;
            const r = Math.max(puff.rx, puff.ry);
            const grad = g.createRadialGradient(x, y, r * 0.1, x, y, r);
            const a = puff.alpha * strength;
            grad.addColorStop(0, `${rgbPrefix} ${a.toFixed(3)})`);
            grad.addColorStop(0.55, `${rgbPrefix} ${(a * 0.5).toFixed(3)})`);
            grad.addColorStop(1, `${rgbPrefix} 0)`);
            g.fillStyle = grad;
            g.beginPath();
            g.arc(x, y, r, 0, Math.PI * 2);
            g.fill();
        }
        g.restore();
    }

    /** 瑞雪 / 塞外暴风雪 */
    private drawSnowWeather(
        g: CanvasRenderingContext2D,
        cell: WeatherCell,
        strength: number,
        cw: number,
        ch: number,
        t: number,
        isBlizzard: boolean,
    ): void {
        g.save();
        if (isBlizzard) {
            g.fillStyle = `rgba(215, 228, 242, ${(0.16 * strength).toFixed(3)})`;
            g.fillRect(0, 0, cw, ch);
            this.drawFogWeather(g, strength * 0.85, cw, ch, t * 2.6, 'rgba(228, 238, 248,');
        } else {
            this.drawFogWeather(g, strength * 0.42, cw, ch, t * 0.7, 'rgba(235, 242, 250,');
        }

        const count = isBlizzard ? 210 : 135;
        const fallSpeed = isBlizzard ? 340 : 105;
        const windDrift = isBlizzard ? 420 * (cell.windAngle >= 0 ? 1 : -1) : 38 * Math.sin(cell.windAngle);

        // 暴风雪增加高速斜飞雪线与白毛风流线
        if (isBlizzard) {
            g.strokeStyle = `rgba(245, 250, 255, ${(0.36 * strength).toFixed(3)})`;
            g.lineWidth = 1.4;
            g.beginPath();
            for (let i = 0; i < 70; i++) {
                const p = this.particles[i];
                const x = ((p.u * (cw + 160) + t * windDrift * p.speed) % (cw + 160) + (cw + 160)) % (cw + 160) - 80;
                const y = ((p.v * (ch + 160) + t * fallSpeed * p.speed) % (ch + 160) + (ch + 160)) % (ch + 160) - 80;
                const dx = windDrift * 0.035 * p.size;
                const dy = fallSpeed * 0.035 * p.size;
                g.moveTo(x, y);
                g.lineTo(x + dx, y + dy);
            }
            g.stroke();
        }

        // 远中近三层雪花颗粒
        const paths = [new Path2D(), new Path2D(), new Path2D()];
        for (let i = 0; i < count; i++) {
            const p = this.particles[i];
            const sway = Math.sin(t * 1.8 * p.speed + p.phase) * (isBlizzard ? 8 : 22);
            const x = ((p.u * (cw + 120) + t * windDrift * p.speed + sway) % (cw + 120) + (cw + 120)) % (cw + 120) - 60;
            const y = ((p.v * (ch + 120) + t * fallSpeed * p.speed) % (ch + 120) + (ch + 120)) % (ch + 120) - 60;
            const r = (1.3 + p.layer * 0.85) * p.size;
            const path = paths[p.layer];
            path.moveTo(x + r, y);
            path.arc(x, y, r, 0, Math.PI * 2);
        }

        const alphas = [0.42 * strength, 0.65 * strength, 0.88 * strength];
        for (let layer = 0; layer < 3; layer++) {
            g.fillStyle = `rgba(248, 252, 255, ${alphas[layer].toFixed(3)})`;
            g.fill(paths[layer]);
        }
        g.restore();
    }

    /** 大漠风沙 / 沙尘暴 */
    private drawSandstorm(
        g: CanvasRenderingContext2D,
        windAngle: number,
        strength: number,
        cx: number,
        cy: number,
        radiusPx: number,
        cw: number,
        ch: number,
        t: number,
    ): void {
        g.save();
        // 1. 昏黄大漠风沙滤镜光晕
        const grad = g.createRadialGradient(cx, cy, radiusPx * 0.1, cx, cy, radiusPx * 1.15);
        grad.addColorStop(0, `rgba(186, 142, 78, ${(0.30 * strength).toFixed(3)})`);
        grad.addColorStop(0.7, `rgba(172, 128, 66, ${(0.18 * strength).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(172, 128, 66, 0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, cw, ch);

        // 2. 滚滚黄沙尘幕
        this.drawFogWeather(g, strength * 0.95, cw, ch, t * 2.8, 'rgba(204, 162, 98,');

        // 3. 高速水平飞掠的流沙线与跃移沙粒
        const dir = windAngle >= 0 ? 1 : -1;
        g.strokeStyle = `rgba(232, 198, 138, ${(0.32 * strength).toFixed(3)})`;
        g.lineWidth = 1.2;
        g.beginPath();
        for (let i = 0; i < 85; i++) {
            const p = this.particles[i];
            const spd = 560 * p.speed * dir;
            const x = ((p.u * (cw + 200) + t * spd) % (cw + 200) + (cw + 200)) % (cw + 200) - 100;
            const y = ((p.v * ch + Math.sin(t * 2.5 + p.phase) * 18) % ch + ch) % ch;
            const len = (24 + p.size * 28) * dir;
            g.moveTo(x, y);
            g.lineTo(x + len, y + 3);
        }
        g.stroke();

        // 4. 飞沙颗粒
        const grainPath = new Path2D();
        for (let i = 85; i < 195; i++) {
            const p = this.particles[i];
            const spd = 460 * p.speed * dir;
            const x = ((p.u * (cw + 120) + t * spd) % (cw + 120) + (cw + 120)) % (cw + 120) - 60;
            const y = ((p.v * ch + Math.cos(t * 3.1 + p.phase) * 14) % ch + ch) % ch;
            const r = 1.2 * p.size;
            grainPath.moveTo(x + r, y);
            grainPath.arc(x, y, r, 0, Math.PI * 2);
        }
        g.fillStyle = `rgba(225, 188, 122, ${(0.55 * strength).toFixed(3)})`;
        g.fill(grainPath);

        g.restore();
    }

    /** 史载大风 / 顺风 / 火攻风势：高速风切流线 + 暖尘薄烟 + 零星飘掠火星/干叶 */
    private drawGale(
        g: CanvasRenderingContext2D,
        cell: WeatherCell,
        strength: number,
        cw: number,
        ch: number,
        t: number,
    ): void {
        g.save();
        // 1. 极轻暖烟薄气（不脏画面，烘托疾风/火攻氛围）
        this.drawFogWeather(g, strength * 0.32, cw, ch, t * 2.4, 'rgba(218, 194, 162,');

        // 2. 疾风弧形流线
        const dir = cell.windAngle >= 0 ? 1 : -1;
        g.strokeStyle = `rgba(242, 236, 224, ${(0.28 * strength).toFixed(3)})`;
        g.lineWidth = 1.3;
        g.beginPath();
        for (let i = 0; i < 65; i++) {
            const p = this.particles[i];
            const spd = 620 * p.speed * dir;
            const x = ((p.u * (cw + 240) + t * spd) % (cw + 240) + (cw + 240)) % (cw + 240) - 120;
            const y = ((p.v * ch + Math.sin(t * 3.0 + p.phase) * 22) % ch + ch) % ch;
            const len = (36 + p.size * 38) * dir;
            g.moveTo(x, y);
            g.quadraticCurveTo(x + len * 0.5, y - 4, x + len, y + 3);
        }
        g.stroke();

        // 3. 随风疾掠的细碎尘粒与微暖火星
        const dustPath = new Path2D();
        for (let i = 65; i < 125; i++) {
            const p = this.particles[i];
            const spd = 520 * p.speed * dir;
            const x = ((p.u * (cw + 140) + t * spd) % (cw + 140) + (cw + 140)) % (cw + 140) - 70;
            const y = ((p.v * ch + Math.cos(t * 2.7 + p.phase) * 16) % ch + ch) % ch;
            const r = 1.15 * p.size;
            dustPath.moveTo(x + r, y);
            dustPath.arc(x, y, r, 0, Math.PI * 2);
        }
        g.fillStyle = `rgba(245, 206, 146, ${(0.42 * strength).toFixed(3)})`;
        g.fill(dustPath);
        g.restore();
    }

    /** 史载严寒 / 冰冻（无降雪）：冷蓝低饱和寒霜滤镜 + 贴地薄寒雾 + 零星寒霜微晶 */
    private drawFreeze(
        g: CanvasRenderingContext2D,
        strength: number,
        cx: number,
        cy: number,
        radiusPx: number,
        cw: number,
        ch: number,
        t: number,
    ): void {
        g.save();
        // 1. 冷蓝寒霜氛围压色（轻微，不遮小兵）
        const grad = g.createRadialGradient(cx, cy, radiusPx * 0.15, cx, cy, radiusPx * 1.2);
        grad.addColorStop(0, `rgba(176, 208, 240, ${(0.14 * strength).toFixed(3)})`);
        grad.addColorStop(0.75, `rgba(148, 186, 228, ${(0.20 * strength).toFixed(3)})`);
        grad.addColorStop(1, `rgba(130, 172, 218, ${(0.24 * strength).toFixed(3)})`);
        g.fillStyle = grad;
        g.fillRect(0, 0, cw, ch);

        // 2. 缓慢流淌的贴地寒气薄雾
        this.drawFogWeather(g, strength * 0.45, cw, ch, t * 0.55, 'rgba(216, 234, 250,');

        // 3. 零星悬浮冰晶微光（非降雪）
        const frostPath = new Path2D();
        for (let i = 0; i < 42; i++) {
            const p = this.particles[i];
            const x = ((p.u * cw + Math.sin(t * 0.8 + p.phase) * 16) % cw + cw) % cw;
            const y = ((p.v * ch + Math.cos(t * 0.6 + p.phase) * 10) % ch + ch) % ch;
            const r = 1.0 + p.size * 0.5;
            frostPath.moveTo(x + r, y);
            frostPath.arc(x, y, r, 0, Math.PI * 2);
        }
        g.fillStyle = `rgba(235, 248, 255, ${(0.35 * strength).toFixed(3)})`;
        g.fill(frostPath);
        g.restore();
    }

    /** 史载烈日 / 酷暑（仅夏季）：顶部灼阳暖光渐变 + 轻度暖燥色温 */
    private drawHeatwave(
        g: CanvasRenderingContext2D,
        strength: number,
        cw: number,
        ch: number,
        t: number,
    ): void {
        g.save();
        const shimmer = 0.92 + 0.08 * Math.sin(t * 1.7);
        const topAlpha = 0.22 * strength * shimmer;
        const midAlpha = 0.09 * strength * shimmer;
        const grad = g.createLinearGradient(0, 0, 0, ch);
        grad.addColorStop(0, `rgba(255, 216, 132, ${topAlpha.toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(255, 198, 108, ${midAlpha.toFixed(3)})`);
        grad.addColorStop(1, 'rgba(255, 184, 92, 0.03)');
        g.fillStyle = grad;
        g.fillRect(0, 0, cw, ch);
        g.restore();
    }
}
