import L from 'leaflet';
import { GameMap } from './GameMap';
import { getGlobalUnitRenderer } from './UnitRenderer';
import { PAINTED_CITY_DIM } from '../data/paintedCitiesManifest.generated';
import { strategicZoomScale } from './strategicSpriteScale';
import { gameLog } from '../utils/GameLogger';
// TacticalConstants 是零依赖叶子模块，map 层引入不产生循环依赖
import { PHASE_START_RATIOS, PHASE_COLLAPSE_START } from '../combat/TacticalConstants';

type TargetResolver = () => { lat: number; lng: number } | null | undefined;

/** 火根相对城心的屏幕偏移，缩放时与城图保持相同的像素尺度。 */
interface FirePatch {
    overlay: L.ImageOverlay;
    offsetX: number;
    offsetY: number;
    sizeScale: number;   // 尺寸系数（相对基准火焰）
    peakOpacity: number; // 各自峰值透明度（淡入终点不同，火势有强有弱）
}

interface ActiveSiegeEffect {
    patches: FirePatch[];
    cityLocation: { lat: number; lng: number };
    getTarget?: TargetResolver;
    volleyIntervalId?: ReturnType<typeof setInterval>;
    fadeTimerId?: ReturnType<typeof setInterval>;
    /** 本场每坨火的点燃时刻（ms），第 i 坨对应第 i 幕起点 */
    igniteOffsetsMs: number[];
    /** 本场单坨火的渐显时长（ms）；短战会被压缩以免越过战斗结束 */
    fadeInDurationMs: number;
    /** 据点建筑视觉放大倍数：跟拍场=4，其它场=1（火箭发射点同步） */
    cityVisualZoom: number;
}

/**
 * 攻城战视觉：三处火根随战局依次点燃，暖光、烟和飞火烘焙在同一张动图里。
 * 火势不随跟拍放大，三处烟柱各自翻卷，始终向右飘。
 * 火箭发射点：跟拍放大场按放大后城墙外推；非跟拍场按原尺寸（cityVisualZoom=1）。
 */
export class SiegeEffectRenderer {
    private map: GameMap;
    private activeEffects = new Map<string, ActiveSiegeEffect>();
    /** 战前对峙（等玩家会合 / 等第 1 段战略播报念完）：据点只向进攻军团齐射，不点火；真开战由 playEffect 接手 */
    private standbyVolleys = new Map<string, { cityLocation: { lat: number; lng: number }; getTarget: TargetResolver; intervalId: ReturnType<typeof setInterval> }>();

    private static readonly FIRE_PATHS = ['/effects/siege-1.webp', '/effects/siege-2.webp', '/effects/siege-3.webp'];
    private static readonly FADE_DURATION_MS = 800;
    private static readonly FADE_STEPS = 20;
    /** 停战渐隐时长（2026-07-18 主人定：0.8s→5s，慢慢熄灭并遮住据点缩回原尺寸） */
    private static readonly FADE_OUT_DURATION_MS = 5000;
    /** 渐隐步数（5s 长淡出需更密的步进保持丝滑，~83ms/步） */
    private static readonly FADE_OUT_STEPS = 60;
    private static readonly VOLLEY_INTERVAL_MS = 1100;
    private static readonly ARROWS_PER_VOLLEY = 5;
    private static readonly WALL_INSET = 0.014;
    private static readonly LAUNCH_HEIGHT = 0.032;
    /** 单片火渐显时长（2026-07-18 主人定：第一坨火 5 秒渐显）——固定，不随战斗时长变 */
    private static readonly FIRE_FADE_IN_DURATION_MS = 5000;
    /** 未传战斗时长时的兜底间隔（主人定：下一坨从第 9 秒开始） */
    private static readonly FIRE_FADE_IN_STAGGER_MS = 9000;

    /**
     * 三坨火各自的点燃时刻（ms）——每坨火对应战斗的一幕，火即幕的读数：
     *   第 1 坨 = 第一幕·胶着 开战即起（0%）
     *   第 2 坨 = 第二幕·相持 起（40%）
     *   第 3 坨 = 第三幕·溃败 起（80%）—— 城要破了，第三处火起
     * 观众看城里烧到第几处，就知道这仗打到第几幕。
     * @param battleDurationSec 本场战斗目标时长（游戏秒；直播 1x 下等同现实秒）；未知则退回等间隔兜底
     */
    private static resolveIgniteOffsetsMs(patchCount: number, battleDurationSec?: number): number[] {
        if (!battleDurationSec || battleDurationSec <= 0) {
            return Array.from(
                { length: patchCount },
                (_, i) => i * SiegeEffectRenderer.FIRE_FADE_IN_STAGGER_MS,
            );
        }
        const totalMs = battleDurationSec * 1000;
        return Array.from({ length: patchCount }, (_, i) => {
            // 火片数与幕数不等时按比例平摊，保证首坨恒在开战、末坨恒在末幕起点
            const ratio = PHASE_START_RATIOS[i]
                ?? (patchCount > 1 ? (i / (patchCount - 1)) * PHASE_COLLAPSE_START : 0);
            return totalMs * ratio;
        });
    }

    /** 末坨火的渐显不得越过战斗结束——短战（如 9 秒）压缩渐显时长，保证城破时火已烧满 */
    private static resolveFadeInDurationMs(
        igniteOffsetsMs: number[],
        battleDurationSec?: number,
    ): number {
        const base = SiegeEffectRenderer.FIRE_FADE_IN_DURATION_MS;
        if (!battleDurationSec || battleDurationSec <= 0 || igniteOffsetsMs.length === 0) return base;
        const lastIgnite = igniteOffsetsMs[igniteOffsetsMs.length - 1];
        const remainMs = battleDurationSec * 1000 - lastIgnite;
        return Math.max(500, Math.min(base, remainMs));
    }

    constructor(map: GameMap) {
        this.map = map;
        this.createEffectsPane();
        this.updateEffectScales();
        // [PERF] zoomend 而非 zoom：缩放仅在停稳后重算火焰 bounds 一次，避免动画中间帧密集 DOM 写
        this.map.getLeafletMap().on('zoomend', this.updateEffectScales.bind(this));
    }

    private createEffectsPane(): void {
        const leafletMap = this.map.getLeafletMap();
        if (!leafletMap.getPane('siegeFirePane')) {
            leafletMap.createPane('siegeFirePane');
            const pane = leafletMap.getPane('siegeFirePane')!;
            // 建筑之上、军阵与旗号之下，贴城交锋时烟火留在城内。
            pane.style.zIndex = '616';
            pane.style.pointerEvents = 'none';
        }
    }

    public playEffect(
        cityId: string,
        location: { lat: number; lng: number },
        cityType: string | null = 'small_city',
        getTarget?: TargetResolver,
        battleDurationSec?: number,
        cityVisualZoom: number = 1,
        elapsedSeconds?: () => number,
    ): void {
        // 真开战：战前对峙的齐射交给正式特效，免得双份箭
        this.stopStandbyVolley(cityId);
        // 连锁攻城（2026-07-18 主人定）：同城连战火势延续——不清场、不重新渐显；
        // 只换攻击目标、重排齐射，并把（可能正在淡出的）旧火快速升回各自峰值
        const existing = this.activeEffects.get(cityId);
        if (existing) {
            gameLog('siegeEffect', `🔥 [SiegeEffect] 城市 ${cityId} 连战，火势延续`);
            existing.getTarget = getTarget;
            existing.cityVisualZoom = cityVisualZoom;
            if (existing.volleyIntervalId) {
                clearInterval(existing.volleyIntervalId);
                existing.volleyIntervalId = undefined;
            }
            if (getTarget) {
                existing.volleyIntervalId = setInterval(() => {
                    this.fireVolley(cityId);
                }, SiegeEffectRenderer.VOLLEY_INTERVAL_MS);
                this.fireVolley(cityId);
            }
            this.rampToPeak(cityId, existing);
            return;
        }

        gameLog('siegeEffect', `🔥 [SiegeEffect] 在城市 ${cityId} (类型: ${cityType}) 启动火焰特效`);

        // 城池三处，关隘收在两道关墙之间。没有城图的攻城战场只在交锋点起一处低火。
        const base = cityType ? this.getBaseHalfSize(cityType) : null;
        const patchCount = base ? SiegeEffectRenderer.FIRE_PATHS.length : 1;
        const igniteOffsetsMs = SiegeEffectRenderer.resolveIgniteOffsetsMs(patchCount, battleDurationSec);
        const fadeInDurationMs = SiegeEffectRenderer.resolveFadeInDurationMs(igniteOffsetsMs, battleDurationSec);
        gameLog(
            'siegeEffect',
            `🔥 [SiegeEffect] 战斗 ${battleDurationSec ?? '?'}s · 点火于 ` +
            `${igniteOffsetsMs.map((ms) => (ms / 1000).toFixed(1) + 's').join(' / ')}` +
            `（每坨渐显 ${(fadeInDurationMs / 1000).toFixed(1)}s）`,
        );
        const effect: ActiveSiegeEffect = {
            patches: [],
            cityLocation: location,
            getTarget,
            igniteOffsetsMs,
            fadeInDurationMs,
            cityVisualZoom,
        };

        const spread = (cityType === 'pass' ? 0.31 : 0.58) + Math.random() * 0.06;
        const scale = base ? base.halfWidth * 2 / PAINTED_CITY_DIM.b.span : 0.48;
        const baseAngle = Math.random() * Math.PI * 2;

        for (let i = 0; i < patchCount; i++) {
            // 三角均分 + 随机起始角 + 抖动
            const ang = baseAngle + (i / patchCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.56;
            const rad = (0.72 + Math.sqrt(Math.random()) * 0.28) * spread;
            const patch: FirePatch = {
                overlay: null as unknown as L.ImageOverlay, // 下方立即创建
                offsetX: base ? Math.cos(ang) * rad * base.halfWidth : 0,
                offsetY: base ? Math.sin(ang) * rad * base.halfHeight : 0,
                sizeScale: scale * ((i === 0 ? 0.94 : 0.76) + Math.random() * 0.14),
                peakOpacity: 0.84 + Math.random() * 0.16,
            };
            patch.overlay = L.imageOverlay(
                SiegeEffectRenderer.FIRE_PATHS[i],
                this.computePatchBounds(effect.cityLocation, patch),
                {
                    pane: 'siegeFirePane',
                    interactive: false,
                    opacity: 0,
                }
            ).addTo(this.map.getLeafletMap());
            effect.patches.push(patch);
        }

        if (getTarget) {
            gameLog('siegeEffect', `🏹 [SiegeEffect] ${cityId} 守军向进攻方齐射`);
            effect.volleyIntervalId = setInterval(() => {
                this.fireVolley(cityId);
            }, SiegeEffectRenderer.VOLLEY_INTERVAL_MS);
            this.fireVolley(cityId);
        }

        this.activeEffects.set(cityId, effect);
        this.fadeIn(cityId, elapsedSeconds);
    }

    /** 中途跟拍援军编入：只抬火箭发射半宽，不重点火势 */
    public setCityVisualZoom(cityId: string, cityVisualZoom: number): void {
        const effect = this.activeEffects.get(cityId);
        if (effect) effect.cityVisualZoom = cityVisualZoom;
    }

    public stopEffect(cityId: string, immediate = false): void {
        const effect = this.activeEffects.get(cityId);
        if (!effect) return;

        gameLog('siegeEffect', `🧯 [SiegeEffect] 停止城市 ${cityId} 的特效${immediate ? '（立即）' : '（淡出）'}`);
        this.disposeEffect(cityId, immediate);
    }

    /** 战前对峙：据点向进攻军团齐射（只有箭，没有火）。已在放正式攻城特效或已在齐射则不重复开 */
    public playStandbyVolley(cityId: string, location: { lat: number; lng: number }, getTarget: TargetResolver): void {
        if (this.activeEffects.has(cityId)) return;
        const existing = this.standbyVolleys.get(cityId);
        if (existing) {
            existing.getTarget = getTarget;
            return;
        }
        const entry = {
            cityLocation: location,
            getTarget,
            intervalId: setInterval(() => this.fireStandbyVolley(cityId), SiegeEffectRenderer.VOLLEY_INTERVAL_MS),
        };
        this.standbyVolleys.set(cityId, entry);
        this.fireStandbyVolley(cityId);
    }

    public stopStandbyVolley(cityId: string): void {
        const entry = this.standbyVolleys.get(cityId);
        if (!entry) return;
        clearInterval(entry.intervalId);
        this.standbyVolleys.delete(cityId);
    }

    private fireStandbyVolley(cityId: string): void {
        const entry = this.standbyVolleys.get(cityId);
        if (!entry) return;
        const target = entry.getTarget();
        if (!target) return;
        const renderer = getGlobalUnitRenderer();
        if (!renderer) return;
        renderer.spawnProjectileVolley(this.launchPoint(entry.cityLocation, target, 1), L.latLng(target.lat, target.lng), {
            count: SiegeEffectRenderer.ARROWS_PER_VOLLEY,
            spreadFactor: 0.022,
            staggerMs: 70,
            durationMs: 380,
            type: 'fire',
        });
    }

    public stopAll(immediate = false): void {
        for (const cityId of [...this.standbyVolleys.keys()]) this.stopStandbyVolley(cityId);
        for (const cityId of [...this.activeEffects.keys()]) {
            this.disposeEffect(cityId, immediate);
        }
    }

    /** @param immediate true=立刻移除（开战替换）；false=淡出（正常停战） */
    private disposeEffect(cityId: string, immediate: boolean): void {
        const effect = this.activeEffects.get(cityId);
        if (!effect) return;

        if (effect.volleyIntervalId) {
            clearInterval(effect.volleyIntervalId);
            effect.volleyIntervalId = undefined;
        }
        if (effect.fadeTimerId) {
            clearInterval(effect.fadeTimerId);
            effect.fadeTimerId = undefined;
        }

        if (immediate) {
            for (const patch of effect.patches) patch.overlay.remove();
            this.activeEffects.delete(cityId);
            return;
        }

        this.fadeOut(cityId, effect);
    }

    /** 推演按实际战期点燃，跳到战事中段直接恢复对应火势。 */
    private fadeIn(cityId: string, elapsedSeconds?: () => number): void {
        const effect = this.activeEffects.get(cityId);
        if (!effect) return;

        if (effect.fadeTimerId) clearInterval(effect.fadeTimerId);

        const stepDuration = SiegeEffectRenderer.FADE_DURATION_MS / SiegeEffectRenderer.FADE_STEPS;
        const igniteOffsetsMs = effect.igniteOffsetsMs;
        const fadeInMs = effect.fadeInDurationMs;
        const totalMs = (igniteOffsetsMs[igniteOffsetsMs.length - 1] ?? 0) + fadeInMs;
        let elapsed = 0;
        const step = () => {
            if (this.activeEffects.get(cityId) !== effect) {
                if (effect.fadeTimerId) clearInterval(effect.fadeTimerId);
                effect.fadeTimerId = undefined;
                return;
            }
            elapsed = elapsedSeconds ? elapsedSeconds() * 1000 : elapsed + stepDuration;
            const done = elapsed >= totalMs;
            effect.patches.forEach((patch, i) => {
                const local = (elapsed - (igniteOffsetsMs[i] ?? 0)) / fadeInMs;
                const t = done ? 1 : Math.min(1, Math.max(0, local));
                patch.overlay.setOpacity(t * patch.peakOpacity);
            });
            if (done) {
                if (effect.fadeTimerId) clearInterval(effect.fadeTimerId);
                effect.fadeTimerId = undefined;
            }
        };
        effect.fadeTimerId = setInterval(step, stepDuration);
        if (elapsedSeconds) step();
    }

    /** 连战续火：各片火从【当前】透明度 ~0.4s 升回各自峰值——接住正在淡出/渐显的旧火，不硬切、不重新 5s 渐显 */
    private rampToPeak(cityId: string, effect: ActiveSiegeEffect): void {
        if (effect.fadeTimerId) {
            clearInterval(effect.fadeTimerId);
            effect.fadeTimerId = undefined;
        }
        const stepDuration = SiegeEffectRenderer.FADE_DURATION_MS / SiegeEffectRenderer.FADE_STEPS;
        const startOpacities = effect.patches.map(p => p.overlay.options.opacity ?? 0);
        const totalSteps = 10; // 10 × 40ms ≈ 0.4s
        let step = 0;

        effect.fadeTimerId = setInterval(() => {
            if (this.activeEffects.get(cityId) !== effect) {
                if (effect.fadeTimerId) clearInterval(effect.fadeTimerId);
                effect.fadeTimerId = undefined;
                return;
            }
            step++;
            const t = Math.min(1, step / totalSteps);
            effect.patches.forEach((patch, i) => {
                patch.overlay.setOpacity(startOpacities[i] + (patch.peakOpacity - startOpacities[i]) * t);
            });
            if (t >= 1) {
                if (effect.fadeTimerId) clearInterval(effect.fadeTimerId);
                effect.fadeTimerId = undefined;
            }
        }, stepDuration);
    }

    /** 淡出：每片火从各自【当前】透明度 5s 归零（错落渐显中途停火也不会跳变；遮住据点缩回） */
    private fadeOut(cityId: string, effect: ActiveSiegeEffect): void {
        const stepDuration = SiegeEffectRenderer.FADE_OUT_DURATION_MS / SiegeEffectRenderer.FADE_OUT_STEPS;
        const opacityStep = 1.0 / SiegeEffectRenderer.FADE_OUT_STEPS;
        const startOpacities = effect.patches.map(p => p.overlay.options.opacity ?? p.peakOpacity);
        let t = 1;

        effect.fadeTimerId = setInterval(() => {
            if (this.activeEffects.get(cityId) !== effect) {
                if (effect.fadeTimerId) clearInterval(effect.fadeTimerId);
                effect.fadeTimerId = undefined;
                for (const patch of effect.patches) patch.overlay.remove();
                return;
            }
            t -= opacityStep;
            if (t <= 0) {
                if (effect.fadeTimerId) clearInterval(effect.fadeTimerId);
                effect.fadeTimerId = undefined;
                for (const patch of effect.patches) patch.overlay.remove();
                if (this.activeEffects.get(cityId) === effect) {
                    this.activeEffects.delete(cityId);
                }
                gameLog('siegeEffect', `🧯 [SiegeEffect] 城市 ${cityId} 的特效已完全消失`);
                return;
            }
            effect.patches.forEach((patch, i) => {
                patch.overlay.setOpacity(t * startOpacities[i]);
            });
        }, stepDuration);
    }

    private fireVolley(cityId: string): void {
        // [2026-08-10 主人纠正] 13 场景不禁守军火箭——旧禁用门是 AI 擅自加的，已删。
        const effect = this.activeEffects.get(cityId);
        if (!effect?.getTarget) return;

        const target = effect.getTarget();
        if (!target) return;

        const renderer = getGlobalUnitRenderer();
        if (!renderer) return;

        const origin = this.launchPoint(effect.cityLocation, target, effect.cityVisualZoom);
        const end = L.latLng(target.lat, target.lng);

        renderer.spawnProjectileVolley(origin, end, {
            count: SiegeEffectRenderer.ARROWS_PER_VOLLEY,
            spreadFactor: 0.022,
            staggerMs: 70,
            durationMs: 380,
            type: 'fire', // 守军齐射火箭（2026-07-18 主人定）
        });
    }

    private launchPoint(
        city: { lat: number; lng: number },
        target: { lat: number; lng: number },
        cityVisualZoom: number,
    ): L.LatLng {
        const dx = target.lng - city.lng;
        const dy = target.lat - city.lat;
        const len = Math.hypot(dx, dy) || 1;
        // 发射点：跟拍放大场按放大城墙外推；非跟拍 = 1
        const map = this.map.getLeafletMap();
        const visualZoom = (cityVisualZoom > 0 ? cityVisualZoom : 1) * map.getZoomScale(9) * strategicZoomScale(map.getZoom());
        return L.latLng(
            city.lat + (dy / len) * SiegeEffectRenderer.WALL_INSET * visualZoom + SiegeEffectRenderer.LAUNCH_HEIGHT * visualZoom,
            city.lng + (dx / len) * SiegeEffectRenderer.WALL_INSET * visualZoom
        );
    }

    private updateEffectScales(): void {
        const zoom = this.map.getLeafletMap().getZoom();
        const pane = this.map.getLeafletMap().getPane('siegeFirePane');

        // zoom 8（俯瞰行军）不显示火焰/烟雾特效
        if (zoom <= 8) {
            if (pane) pane.style.display = 'none';
            return;
        }
        if (pane) pane.style.display = '';

        this.activeEffects.forEach((effect) => {
            for (const patch of effect.patches) {
                patch.overlay.setBounds(
                    this.computePatchBounds(effect.cityLocation, patch)
                );
            }
        });
    }

    /** 城墙宽度取战略城图的实际跨度，纵向按俯视投影收窄。 */
    private getBaseHalfSize(cityType: string): { halfWidth: number; halfHeight: number } {
        const hugeCityTypes = [
            'huge_city', 'hannan_huge_city', 'hanbei_huge_city', 'hanhuang_huge_city',
            'dian_huge_city', 'capital', 'west_huge_city', 'manchu_huge_city',
            'hanchuan_huge_city', 'hanling_huge_city', 'hanxiang_huge_city',
        ];
        const imperialCityTypes = ['imperial_city', 'hanhuang_imperial_city'];
        const smallCityTypes = [
            'pass', 'mountain_pass', 'north_mountain_pass', 'chuan_mountain_pass',
            'south_mountain_pass', 'hanling_mountain_pass', 'hanfu_small_city',
            'hanhuang_small_city', 'hanling_small_city', 'west_small_city', 'small_city', 'stockade',
            'nanping_pass', 'huangping_pass', 'beiping_pass', 'xiyu_ping_pass',
            'grassland_fortress', 'western_fortress', 'tibetan_fortress', 'huangdukou',
        ];

        const key = cityType === 'big_city' || imperialCityTypes.includes(cityType) || hugeCityTypes.includes(cityType) ? 'b'
            : cityType === 'pass' ? 'p' : cityType === 'stockade' ? 'c'
            : smallCityTypes.includes(cityType) ? 's' : 'm';
        const halfWidth = PAINTED_CITY_DIM[key].span / 2;
        return { halfWidth, halfHeight: halfWidth * 0.76 };
    }

    /** 96×108 画幅的火根在 (30,84)。从屏幕像素反投影，避免高纬度拉长烟柱。 */
    private computePatchBounds(center: { lat: number; lng: number }, patch: FirePatch): L.LatLngBounds {
        const map = this.map.getLeafletMap();
        const pt = map.project(center);
        const k = strategicZoomScale(map.getZoom());
        const scale = patch.sizeScale * k;
        const x = pt.x + patch.offsetX * k;
        const y = pt.y + patch.offsetY * k;
        return L.latLngBounds(
            map.unproject([x - 30 * scale, y - 84 * scale]),
            map.unproject([x + 66 * scale, y + 24 * scale])
        );
    }
}
