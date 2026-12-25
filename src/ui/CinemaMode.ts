/**
 * CinemaMode.ts — 纯净电影摄影模式（视频录制专用）
 *
 * 激活方式：
 *   1. URL 参数 `?cinema=1`（加载即自动启用，适合无头渲染 / OBS 录屏）
 *   2. 快捷键 `H`（焦点不在输入框/下拉框内时切换）
 *   3. 右下角 `.hud-controls` 中的「电影」按钮，或控制台 `window.mapwarCinema.toggle()`
 *
 * 效果（零侵入推演逻辑）：
 *   - 隐藏全部游戏 UI 控件（顶栏、左右抽屉与按钮、右下时间/控制栏、小地图、调试面板、通知/弹窗等）
 *   - 四周叠加极柔和的电影暗角（Vignette，不拦截鼠标）
 *   - 军团铭牌切换为纪录片风宋楷衬线铭牌（见 GlobalUnitRenderer.ts）
 */

const STYLE_ID = 'cinema-mode-style';
const BTN_ID = 'cinema-mode-btn';
const BODY_CLASS = 'cinema-mode';

export class CinemaMode {
    private static button: HTMLButtonElement | null = null;
    private static initialized = false;

    public static isUrlRequested(): boolean {
        try {
            const val = new URLSearchParams(window.location.search).get('cinema');
            return val === '1' || val === 'true';
        } catch {
            return false;
        }
    }

    public static isActive(): boolean {
        return typeof document !== 'undefined' && document.body.classList.contains(BODY_CLASS);
    }

    public static init(): void {
        if (this.initialized) return;
        this.initialized = true;
        this.injectStyle();
        this.createButton();
        this.bindHotkey();
        this.exposeApi();

        if (this.isUrlRequested()) {
            this.set(true);
        }
    }

    public static set(on: boolean): void {
        document.body.classList.toggle(BODY_CLASS, on);
        if (this.button) {
            this.button.textContent = on ? '退影' : '电影';
            this.button.style.color = on ? '#f0cf82' : '';
        }
        window.dispatchEvent(new CustomEvent('cinema-mode-change', { detail: { on } }));
    }

    public static toggle(): boolean {
        const next = !this.isActive();
        this.set(next);
        return next;
    }

    private static injectStyle(): void {
        if (document.getElementById(STYLE_ID)) return;
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = `
            body.cinema-mode #player-hero-panel,
            body.cinema-mode .player-panel-drawer-btn,
            body.cinema-mode #army-list-panel,
            body.cinema-mode .army-panel-drawer-btn,
            body.cinema-mode #event-display,
            body.cinema-mode .event-panel-drawer-btn,
            body.cinema-mode #game-time-hud,
            body.cinema-mode .world-minimap,
            body.cinema-mode #debug-control-panel,
            body.cinema-mode #perf-toggle-btn,
            body.cinema-mode #top-center-hud,
            body.cinema-mode #follow-banner,
            body.cinema-mode #notification-area,
            body.cinema-mode #player-dialogue-overlay,
            body.cinema-mode #player-toast,
            body.cinema-mode #player-scene13-bar,
            body.cinema-mode #viewer-live-panel,
            body.cinema-mode #hud,
            body.cinema-mode .leaflet-control-container {
                display: none !important;
            }
            body.cinema-mode::after {
                content: '';
                position: fixed;
                inset: 0;
                pointer-events: none;
                z-index: 9000;
                background: radial-gradient(
                    ellipse at center,
                    rgba(0, 0, 0, 0) 56%,
                    rgba(14, 11, 8, 0.24) 84%,
                    rgba(10, 8, 6, 0.42) 100%
                );
            }
            body.cinema-mode #map {
                cursor: grab;
            }
            body.cinema-mode #map:active {
                cursor: grabbing;
            }
        `;
        document.head.appendChild(style);
    }

    private static createButton(): void {
        const controls = document.querySelector('.hud-controls');
        if (!controls || document.getElementById(BTN_ID)) return;

        const btn = document.createElement('button');
        btn.id = BTN_ID;
        btn.type = 'button';
        btn.className = 'game-time-btn';
        btn.title = '电影模式 (快捷键 H)：隐藏全部 UI，叠加暗角与纪录片风衬线铭牌';
        btn.textContent = '电影';
        btn.addEventListener('click', () => this.toggle());
        controls.appendChild(btn);
        this.button = btn;
    }

    private static bindHotkey(): void {
        window.addEventListener('keydown', (e: KeyboardEvent) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            if (e.key !== 'h' && e.key !== 'H') return;
            const target = e.target as HTMLElement | null;
            if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
                return;
            }
            this.toggle();
        });
    }

    private static exposeApi(): void {
        (window as any).mapwarCinema = {
            set: (on: boolean) => this.set(on),
            toggle: () => this.toggle(),
            isActive: () => this.isActive(),
        };
    }
}
