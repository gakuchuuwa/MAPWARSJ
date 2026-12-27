import { SPRITE_PATHS } from '../../config/GameConfig';
import { resolvePortraitAssetPath, getRandomRegionPortraitPath } from '../../config/portrait_defaults';
import { CityAssetManager } from '../../core/CityAssetManager';
import { FLAG_POLE_ASPECT, FLAG_POLE_SRC, STANDARD_BAR_SRC } from '../../assets/FlagCloth';
import { gameLog } from '../../utils/GameLogger';

/**
 * LegionFlagDrawer - Handles rendering of animated flags for AI Legion units
 * Now supports per-faction flags, matching city flag system
 * Composites: Pole + Flag Body + Text Overlay (per faction)
 */
export class LegionFlagDrawer {
    private static pole: HTMLImageElement;
    private static poleLoading: Promise<void> | null = null;
    private static factionFlags: Map<string, HTMLImageElement> = new Map();
    /** 与 CityAssetManager.processedFlagCache 同步，染色完成后 URL 变化须重载 */
    private static factionFlagSourceUrl: Map<string, string> = new Map();
    private static factionFlagLoading: Set<string> = new Set();
    private static factionTexts: Map<string, HTMLImageElement> = new Map();
    private static factionTextSourceUrl: Map<string, string> = new Map();
    private static factionTextLoading: Set<string> = new Set();
    private static generalPortraits: Map<string, HTMLImageElement> = new Map();
    private static isLoaded: boolean = false;

    /** 将旗（竖幡）：旗面图按地址存，横杆共用一张 */
    private static readonly standards: Map<string, HTMLImageElement> = new Map();
    private static standardBar: HTMLImageElement | null = null;
    /** 将旗尺寸：一格 36×64 单位，每单位 1.6 像素；幡顶、杆底、杆顶离脚底的高度（像素）。样图 scratch/将旗样图.png */
    private static readonly STD_W = 36 * 1.6;
    private static readonly STD_H = 64 * 1.6;
    private static readonly STD_BAR_H = 12 * 1.6;
    private static readonly STD_TOP = 129;
    private static readonly STD_POLE_BOTTOM = 24;
    /** 将旗杆顶离脚底的高度，名字写在这上面 */
    public static readonly STD_POLE_TOP = 134;

    /** 旗面四帧一行；旗号文字图 4×6 格，只用第 5 行（从左向右飘，与据点旗一致） */
    private static readonly FRAME_COLS = 4;
    private static readonly TEXT_ROWS = 6;
    private static readonly TEXT_ROW = 4;
    /** 旗面高（scale＝1 时），单位像素 */
    public static readonly FLAG_HEIGHT = 60;

    private static getDefaultFlagFallback(): HTMLImageElement | null {
        // 本势力的旗还没染好时先用灰布旗（panshu＝无主）
        return this.factionFlags.get('qin') ?? this.factionFlags.get('panshu') ?? null;
    }

    /** 据点旗号染色完成 → 军队画布旗同步重载（与 CityAssetManager 同源） */
    public static invalidateFaction(factionId: string): void {
        if (!factionId) return;
        this.factionFlagSourceUrl.delete(factionId);
        this.factionFlagLoading.delete(factionId);
        this.factionFlags.delete(factionId);
        this.factionTextSourceUrl.delete(factionId);
        this.factionTextLoading.delete(factionId);
        this.factionTexts.delete(factionId);
    }

    /**
     * Dynamically retrieve or asynchronously load the faction flag body.
     */
    private static getOrLoadFactionFlag(factionId: string): HTMLImageElement | null {
        // 🔴 [2026-10-26 主人报「这么多这种问题，请修复」] 军团旗同样兜底染色：
        //    该势力旗号还没染色时，军团旗拿到的是灰布旗。
        //    画军团旗的这一刻顺手把它排进染色队列（幂等，已染色势力直接返回）。
        CityAssetManager.requestFactionFlagTint(factionId);
        const flagUrl = CityAssetManager.getProcessedFlag(factionId);
        if (!flagUrl) return null;

        const cachedUrl = this.factionFlagSourceUrl.get(factionId);
        const cachedImg = this.factionFlags.get(factionId);
        if (cachedImg && cachedUrl === flagUrl) {
            return cachedImg;
        }

        if (!this.factionFlagLoading.has(factionId)) {
            this.factionFlagLoading.add(factionId);
            this.factionFlagSourceUrl.set(factionId, flagUrl);
            const img = new Image();
            img.onload = () => {
                this.factionFlagLoading.delete(factionId);
                if (this.factionFlagSourceUrl.get(factionId) === flagUrl) {
                    this.factionFlags.set(factionId, img);
                }
            };
            img.onerror = () => {
                this.factionFlagLoading.delete(factionId);
            };
            img.src = flagUrl;
        }

        return cachedImg ?? this.getDefaultFlagFallback();
    }

    /**
     * Dynamically retrieve or asynchronously load the faction flag text mask.
     */
    private static getOrLoadFactionText(factionId: string, flagYear?: number): HTMLImageElement | null {
        // 🔴 [2026-09-10 主人报「军团旗字看不见」] 军团旗不排队，走同步生成立即拿到文字。
        const textUrl = CityAssetManager.getProcessedFlagTextSync(factionId, undefined, flagYear);
        if (!textUrl) {
            return null;
        }

        const cachedUrl = this.factionTextSourceUrl.get(factionId);
        const cachedImg = this.factionTexts.get(factionId);
        if (cachedImg && cachedUrl === textUrl) {
            return cachedImg;
        }

        if (!this.factionTextLoading.has(factionId)) {
            this.factionTextLoading.add(factionId);
            this.factionTextSourceUrl.set(factionId, textUrl);
            const img = new Image();
            img.onload = () => {
                this.factionTextLoading.delete(factionId);
                if (this.factionTextSourceUrl.get(factionId) === textUrl) {
                    this.factionTexts.set(factionId, img);
                }
            };
            img.onerror = () => {
                this.factionTextLoading.delete(factionId);
            };
            img.src = textUrl;
        }

        return cachedImg ?? null;
    }

    public static async preload(): Promise<void> {
        if (this.isLoaded) return;

        const loadImg = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = src;
        });

        try {
            // Load pole (shared by all factions)
            await this.preloadPole();

            // [PERF 2026-08-05] 立绘和旗号互不依赖，并发起跑。
            // 原先 23 张立绘（共 23.6MB，均 1MB/张）排在 preloadFlags 之后逐张 await，
            // 一张没解码完不动下一张，整段横跨启动全程和主链抢主线程。
            const portraitEntries = Object.entries(SPRITE_PATHS.GENERAL_PORTRAITS ?? {});
            const portraitsReady = Promise.all([
                ...portraitEntries.map(async ([genId, url]) => {
                    try {
                        this.generalPortraits.set(genId, await loadImg(resolvePortraitAssetPath(url)));
                    } catch (err) {
                        console.warn(`Failed to load portrait for ${genId}`, err);
                    }
                }),
                (async () => {
                    try {
                        this.generalPortraits.set('default', await loadImg(getRandomRegionPortraitPath('CENTRAL')));
                    } catch (err) {
                        console.warn('Failed to load default culture portrait pool fallback', err);
                    }
                })(),
            ]);

            // Ensure CityAssetManager flags are preloaded
            await CityAssetManager.preloadFlags();
            await portraitsReady;

            // Warm up cache for default fallback flags
            const qinUrl = CityAssetManager.getProcessedFlag('qin');
            const rebelFallbackUrl = CityAssetManager.getProcessedFlag('panshu');
            
            const qinImg = await loadImg(qinUrl);
            const rebelFallbackImg = await loadImg(rebelFallbackUrl);
            
            this.factionFlags.set('qin', qinImg);
            this.factionFlags.set('panshu', rebelFallbackImg);

            const qinTextUrl = CityAssetManager.getProcessedFlagText('qin');
            if (qinTextUrl) {
                this.factionTexts.set('qin', await loadImg(qinTextUrl));
            }

            this.isLoaded = true;
            gameLog('unit', '🚩 LegionFlagDrawer: Core assets preloaded, others will load dynamically');
        } catch (e) {
            console.error("Failed to load Legion flag assets", e);
        }
    }

    private static preloadPole(): Promise<void> {
        if (this.pole?.complete && this.pole.naturalWidth > 0) return Promise.resolve();
        this.poleLoading ??= (async () => {
            const pole = new Image();
            pole.src = FLAG_POLE_SRC;
            await pole.decode();
            this.pole = pole;
        })().finally(() => { this.poleLoading = null; });
        return this.poleLoading;
    }

    /** 战术镜头之外的营寨也提前准备旗面和旗号。 */
    public static async preloadCampFlags(factions: readonly string[]): Promise<void> {
        await Promise.all([this.preloadPole(), ...factions.map(faction => CityAssetManager.ensureFactionFlag(faction))]);
    }

    /** 营旗使用原来的旗位和势力旗，直到本势力旗面就绪才切换。 */
    public static drawCampFlag(
        ctx: CanvasRenderingContext2D,
        center: { x: number; y: number },
        scale: number,
        tick: number,
        factionId: string,
        flagYear?: number,
    ): boolean {
        if (!factionId || !this.pole?.complete) return false;
        this.getOrLoadFactionFlag(factionId);
        const source = CityAssetManager.getProcessedFlag(factionId);
        if (this.factionFlagLoading.has(factionId) || !this.factionFlags.has(factionId)
            || this.factionFlagSourceUrl.get(factionId) !== source) return false;
        const poleRatio = 0.8;
        this.drawPole(ctx, center, scale, factionId, poleRatio);
        this.drawFlag(ctx, center, 5, scale, tick, factionId, flagYear, poleRatio);
        return true;
    }

    /**
     * Draws only the pole (for layering underneath soldiers)
     */
    public static drawPole(
        ctx: CanvasRenderingContext2D,
        center: { x: number, y: number },
        scale: number,
        factionId: string = 'panshu',
        /**
         * [2026-08-12] 旗杆高度系数。**默认 1 = 原行为，大地图一个像素不变。**
         * 只缩杆、不缩旗面（粗细随高度按图片宽高比自动缩，不需要第二个参数）。
         * 🔴 传了这个就必须给 drawFlag 传**同一个值**：旗面是贴在算出来的杆顶上的，
         *    两边不一致会让旗面悬空、杆够不着。
         */
        poleRatio: number = 1,
        /**
         * [2026-08-12] 整面旗上移系数（默认 0 = 原行为）。上移量 = flagRenderHeight × 本系数，
         * 用于杆缩短后把旗面一起抬回去。同样必须与 drawFlag 传**同一个值**。
         */
        poleLift: number = 0
    ): void {
        if (!this.pole?.complete) return;

        const body = this.getOrLoadFactionFlag(factionId);
        if (!body) return;

        const flagRenderHeight = this.FLAG_HEIGHT * scale;
        const poleRenderHeight = flagRenderHeight * poleRatio;
        const poleRenderWidth = poleRenderHeight * FLAG_POLE_ASPECT;
        const poleY = center.y - poleRenderHeight - flagRenderHeight * poleLift;

        ctx.drawImage(this.pole, center.x - poleRenderWidth / 2, poleY, poleRenderWidth, poleRenderHeight);
    }

    /**
     * Draws the flag body and text (for layering on top of soldiers)
     */
    public static drawFlag(
        ctx: CanvasRenderingContext2D,
        center: { x: number, y: number },
        _direction: number, // 不用：旗一律从左向右飘
        scale: number,
        tick: number,
        factionId: string = 'panshu',
        flagYear?: number,
        /**
         * [2026-08-12] 旗杆高度系数，**只影响旗面贴在哪个高度，不改旗面自身大小**。
         * 默认 1 = 原行为，大地图一个像素不变。必须与 drawPole 传同一个值（见那边的说明）。
         */
        poleRatio: number = 1,
        /**
         * [2026-08-12] 整面旗上移系数（默认 0 = 原行为）。与 drawPole 传同一个值，旗面跟着杆一起抬。
         */
        poleLift: number = 0
    ): void {
        if (!this.pole?.complete) return;

        const body = this.getOrLoadFactionFlag(factionId);
        if (!body) return;

        // [2026-05-30 用户公理] 军队旗帜跟据点统一：永远从左向右飘，不跟行军方向变
        const frameIndex = Math.floor(tick / 150) % this.FRAME_COLS;
        const frameWidth = body.width / this.FRAME_COLS, frameHeight = body.height;
        const flagRenderHeight = this.FLAG_HEIGHT * scale;
        const flagRenderWidth = flagRenderHeight * (frameWidth / frameHeight);

        // 旗面从旗杆边上、铜矛头底下挂起
        const poleRenderHeight = flagRenderHeight * poleRatio;
        const flagX = center.x + flagRenderHeight * 0.009;
        const flagY = center.y - poleRenderHeight * 0.91 - flagRenderHeight * poleLift;

        ctx.drawImage(body, frameIndex * frameWidth, 0, frameWidth, frameHeight, flagX, flagY, flagRenderWidth, flagRenderHeight);

        const text = this.getOrLoadFactionText(factionId, flagYear);
        if (text) {
            const textFrameWidth = text.width / this.FRAME_COLS;
            const textFrameHeight = text.height / this.TEXT_ROWS;
            ctx.drawImage(
                text,
                frameIndex * textFrameWidth, this.TEXT_ROW * textFrameHeight, textFrameWidth, textFrameHeight,
                flagX, flagY, flagRenderWidth, flagRenderHeight,
            );
        }
    }

    private static standardCloth(factionId: string): HTMLImageElement | null {
        const url = CityAssetManager.getStandardFlag(factionId);
        if (!url) return null;
        let img = this.standards.get(url);
        if (!img) {
            img = new Image();
            img.src = url;
            this.standards.set(url, img);
        }
        if (!this.standardBar) {
            this.standardBar = new Image();
            this.standardBar.src = STANDARD_BAR_SRC;
        }
        return img.complete && img.naturalWidth > 0 ? img : null;
    }

    /** 主将队将旗的旗杆（画在士兵下面），与 drawStandard 成对用 */
    public static drawStandardPole(ctx: CanvasRenderingContext2D, center: { x: number; y: number }, factionId: string): void {
        if (!this.pole?.complete || !this.standardCloth(factionId)) return;
        const h = this.STD_POLE_TOP - this.STD_POLE_BOTTOM, w = h * FLAG_POLE_ASPECT;
        ctx.drawImage(this.pole, center.x - w / 2, center.y - this.STD_POLE_TOP, w, h);
    }

    /** 主将队的将旗：挂在横杆上的竖幡，图案与本势力的旗相同（画在士兵上面） */
    public static drawStandard(ctx: CanvasRenderingContext2D, center: { x: number; y: number }, tick: number, factionId: string, flagYear?: number): void {
        const cloth = this.pole?.complete ? this.standardCloth(factionId) : null;
        if (!cloth) return;
        const left = center.x - this.STD_W / 2, top = center.y - this.STD_TOP;
        const fw = cloth.width / this.FRAME_COLS, frame = Math.floor(tick / 150) % this.FRAME_COLS;
        ctx.drawImage(cloth, frame * fw, 0, fw, cloth.height, left, top, this.STD_W, this.STD_H);
        const text = this.getOrLoadFactionText(factionId, flagYear);
        if (text) {
            // 竖幡上的字和图案要正；幡布上半截几乎不动，固定用第一帧。
            // 字（现写的，data: 地址）：第 1 行本来就是正的，直接用。图案（现成的图）：第 1 行有的缺边，用第 5 行扳正
            const tw = text.width / this.FRAME_COLS, th = text.height / this.TEXT_ROWS, k = 1.6 * 1.2;
            const written = text.src.startsWith('data:');
            ctx.save();
            ctx.translate(center.x, top + 22 * 1.6);
            if (!written) ctx.transform(1, -0.04, 0.1, 1, 0, 0);
            ctx.drawImage(text, 0, written ? 0 : this.TEXT_ROW * th, tw, th, (written ? -13 : -12.5) * k, -13 * k, 32 * k, 40 * k);
            ctx.restore();
        }
        if (this.standardBar?.complete && this.standardBar.naturalWidth > 0) ctx.drawImage(this.standardBar, left, top, this.STD_W, this.STD_BAR_H);
    }

    /**
     * Draws the General's Portrait (Circular, Centered)
     */
    private static drawGeneralPortrait(
        ctx: CanvasRenderingContext2D,
        center: { x: number, y: number },
        scale: number,
        generalId: string
    ): void {
        const img = this.generalPortraits.get(generalId) || this.generalPortraits.get('default');
        if (!img) return;

        // Portrait Size
        const size = 50 * scale; // [TUNING] Portrait diameter
        const x = center.x - size / 2;
        const y = center.y - size / 2; // Centered on 'center'

        // Save context for clipping
        ctx.save();
        ctx.beginPath();
        ctx.arc(center.x, center.y, size / 2, 0, Math.PI * 2);
        ctx.closePath();

        // Add Border/Shadow
        ctx.shadowColor = 'rgba(0,0,0,0.8)';
        ctx.shadowBlur = 6;
        ctx.strokeStyle = '#d4af37'; // Gold Border
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.clip(); // Clip to circle

        // Draw Image
        ctx.drawImage(img, x, y, size, size);

        ctx.restore();
    }

    public static draw(
        ctx: CanvasRenderingContext2D,
        center: { x: number, y: number },
        direction: number, // 0-7
        scale: number,
        tick: number,
        factionId: string = 'panshu',
        flagYear?: number,
        generalId?: string   // [NEW] Optional General ID
    ): void {
        if (!this.isLoaded) return;

        let flagCenter = { ...center };

        // [USER REQUEST] If General exists, draw Portrait at Center, shift Flag UP
        if (generalId && (this.generalPortraits.has(generalId) || this.generalPortraits.has('default'))) {
            // Draw Portrait FIRST (or LAST? Flag pole usually behind units, Portrait maybe above?)
            // Let's assume Portrait renders ON TOP of units (handled by caller layer order?), 
            // but here we are drawing Flag layer.
            // If FlagDrawer is called after UnitDrawer, Portrait is on top.

            this.drawGeneralPortrait(ctx, center, scale, generalId);

            // Shift Flag Upwards
            const shiftY = 60 * scale; // Shift up by approx portrait size + padding
            flagCenter.y -= shiftY;
        }

        this.drawPole(ctx, flagCenter, scale, factionId);
        this.drawFlag(ctx, flagCenter, direction, scale, tick, factionId, flagYear);
    }
}
