import L from 'leaflet';
import { GameMap } from './GameMap';
import { getCityMarkerBaseWidthPx } from '../config/city-marker-tokens';
import { strategicZoomScale } from './strategicSpriteScale';
import { perfDoctor } from '../debug/PerfDoctor';

interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    decay: number;
    size: number;
    texture: HTMLCanvasElement;
}

interface CaptureEffect {
    lat: number;
    lng: number;
    particles: Particle[];
    lastUpdateMs: number;
}

export class CityCaptureRenderer {
    private map: GameMap;
    private canvas: HTMLCanvasElement;
    private ctx: CanvasRenderingContext2D;
    private activeEffects: CaptureEffect[] = [];
    private animationFrameId: number | null = null;
    // 四种卷尘共用贴图，粒径只影响绘制尺寸。
    private static readonly textureCache = new Map<number, HTMLCanvasElement>();

    constructor(map: GameMap) {
        this.map = map;
        this.canvas = document.createElement('canvas');
        this.canvas.className = 'city-capture-layer-vfx';
        this.canvas.style.pointerEvents = 'none';
        this.canvas.style.position = 'absolute';
        this.canvas.style.top = '0';
        this.canvas.style.left = '0';

        // 烟尘在城墙与军阵之间。新旗和城名在更高的图层，换旗瞬间仍然清楚。
        const pane = map.getLeafletMap().createPane('cityCapturePane');
        pane.style.zIndex = '617';
        pane.style.pointerEvents = 'none';
        pane.appendChild(this.canvas);

        this.ctx = this.canvas.getContext('2d')!;

        // Handle resizing
        this.onResize();
        window.addEventListener('resize', () => this.onResize());
    }

    public playCaptureEffect(lat: number, lng: number, cityType: string): void {
        if (this.map.getLeafletMap().getZoom() <= 8) return;

        // 墙脚先腾起几簇瓦土，中央留出新旗和屋脊。关墙、营寨的范围比大城小。
        const scale = cityType === 'pass' ? 0.59 : getCityMarkerBaseWidthPx(cityType) / 120;
        const particles: Particle[] = [];
        for (let i = 0; i < 38; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = (0.42 + Math.random() * 1.95) * scale;
            const radius = (19 + Math.random() * 26) * scale;
            particles.push({
                x: Math.cos(angle) * radius,
                y: Math.sin(angle) * radius * 0.67 + 6 * scale,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed * 0.56 - 0.1,
                life: 1,
                decay: 0.003 + Math.random() * 0.005,
                size: (19 + Math.random() * 29) * scale,
                texture: CityCaptureRenderer.getOrCreateTexture(i % 4)
            });
        }

        this.activeEffects.push({
            lat,
            lng,
            particles,
            lastUpdateMs: performance.now()
        });
        if (this.animationFrameId === null) this.animationFrameId = requestAnimationFrame(() => this.loop());
    }

    public clear(): void {
        if (this.animationFrameId === null) return;
        cancelAnimationFrame(this.animationFrameId);
        this.animationFrameId = null;
        this.activeEffects.length = 0;
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    private loop() {
        const _t0 = performance.now();
        this.update();
        this.draw();
        perfDoctor.note('CityCaptureRenderer.loop(占城特效)', performance.now() - _t0, 'src/map/CityCaptureRenderer.ts:loop');
        this.animationFrameId = this.activeEffects.length ? requestAnimationFrame(() => this.loop()) : null;
    }

    private update() {
        // [USER REQUEST] zoom <= 8 时清空所有活动特效，防止放大时半路冒出幽灵烟雾
        const currentZoom = this.map.getLeafletMap().getZoom();
        if (currentZoom <= 8) {
            if (this.activeEffects.length > 0) {
                this.activeEffects = [];
            }
            return;
        }

        if (!this.activeEffects.length) return;
        const now = performance.now();
        for (const effect of this.activeEffects) {
            // 原粒子速度以 60 帧为基准。积分阻力与风速，让高刷和低帧率下的散尘时间一致。
            const dt = (now - effect.lastUpdateMs) * 0.06;
            effect.lastUpdateMs = now;
            const drag = 0.972 ** dt;
            const travel = (1 - drag) / 0.028;
            const growth = 1.003 ** dt;
            for (const p of effect.particles) {
                if (p.life <= 0) continue;
                p.life -= p.decay * dt;
                if (p.life <= 0) continue;
                p.x += (p.vx - 0.36) * travel + 0.36 * dt;
                p.y += (p.vy + 0.26) * travel - 0.26 * dt;
                p.vx = (p.vx - 0.36) * drag + 0.36;
                p.vy = (p.vy + 0.26) * drag - 0.26;
                p.size *= growth;
            }
        }

        // Remove dead effects (when all particles are dead)
        this.activeEffects = this.activeEffects.filter(e => e.particles.some(p => p.life > 0));
    }

    private draw() {
        // 最后一帧清屏后停止调度，静止地图不占用动画帧。
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        if (!this.activeEffects.length) return;

        // 占城烟属于战略地图；独立战术场景（含战后 5 秒残局停留）期间不绘制。
        if ((window as any).game?.battleScene?.isActive?.() === true) return;

        // [USER REQUEST] zoom <= 8（俯瞰全景）不显示占领烟雾特效，与 SiegeEffectRenderer 的火焰/攻城烟雾保持一致
        const currentZoom = this.map.getLeafletMap().getZoom();
        if (currentZoom <= 8) return;

        L.DomUtil.setPosition(this.canvas, this.map.getLeafletMap().containerPointToLayerPoint([0, 0]));
        const k = strategicZoomScale(currentZoom);
        this.ctx.save();
        for (const effect of this.activeEffects) {
            const center = this.map.latLngToContainerPoint([effect.lat, effect.lng]);
            for (const p of effect.particles) {
                if (p.life <= 0) continue;
                const rx = p.size * k;
                const ry = rx * 0.72;
                this.ctx.globalAlpha = p.life * (0.29 + 0.30 * p.life);
                this.ctx.drawImage(p.texture, center.x + p.x * k - rx, center.y + p.y * k - ry, rx * 2, ry * 2);
            }
        }
        this.ctx.restore();
    }

    /** 交锋线上的低矮扬尘，沿阵面分散、往右上方吹开。只在两军之间画一次。 */
    public static drawFieldDust(
        ctx: CanvasRenderingContext2D, x: number, y: number, nx: number, ny: number,
        halfGap: number, timeMs: number, zoomScale: number,
    ): void {
        ctx.save();
        ctx.transform(zoomScale, 0, 0, zoomScale, x, y);
        const t = timeMs / 1000;
        for (let i = 0; i < 24; i++) {
            const age = (t * (0.54 + (i % 5) * 0.085) + i * 0.618) % 1;
            const along = (((i * 7) % 24) / 23 - 0.5) * halfGap * 2.22;
            const cross = Math.sin(i * 8.2 + t * 1.6) * halfGap * 0.18;
            const px = -ny * along + nx * cross + (age * age - 0.1) * 23;
            const py = nx * along + ny * cross - 2 - age * 25;
            const r = (15 + i % 4 * 2.9) * (0.69 + age * 1.29);
            ctx.globalAlpha = Math.sin(Math.PI * age) * (0.68 - 0.28 * age);
            ctx.drawImage(this.getOrCreateTexture(i % 4), px - r, py - r * 0.62, r * 2, r * 1.24);
            // 飞土只在尘团刚起的一瞬可见，循小弧线落回阵前。
            if (age < 0.42) {
                const u = age / 0.42;
                ctx.globalAlpha = 0.78 * (1 - u);
                ctx.fillStyle = i % 3 === 0 ? '#ffe2a5' : '#684727';
                ctx.fillRect(px + u * 12, py - u * (1 - u) * (36 + i % 3 * 14), 1.6, 1.4);
            }
        }
        ctx.restore();
    }

    /** 夯土暖灰，卷尘西北缘受光，贴地一侧压暗。 */
    private static getOrCreateTexture(variant: number): HTMLCanvasElement {
        const cached = this.textureCache.get(variant);
        if (cached) return cached;

        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 128;
        const ctx = canvas.getContext('2d')!;
        for (let i = 0; i < 12; i++) {
            const angle = i * 2.4 + variant * 1.57;
            const dist = i === 0 ? 0 : 13 + (i * 17 + variant * 7) % 24;
            const x = 64 + Math.cos(angle) * dist;
            const y = 64 + Math.sin(angle) * dist;
            const r = i === 0 ? 60 : 61 - dist - (i * 5 + variant * 3) % 14;
            const g = ctx.createRadialGradient(x - r * 0.26, y - r * 0.34, 0, x, y, r);
            g.addColorStop(0, 'rgba(242,222,184,0.44)');
            g.addColorStop(0.32, 'rgba(210,186,153,0.40)');
            g.addColorStop(0.63, 'rgba(145,126,106,0.29)');
            g.addColorStop(1, 'rgba(98,83,70,0)');
            ctx.fillStyle = g;
            ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }
        this.textureCache.set(variant, canvas);
        return canvas;
    }

    private onResize() {
        const container = this.map.getContainer();
        if (container) {
            this.canvas.width = container.clientWidth;
            this.canvas.height = container.clientHeight;
        }
    }
}
