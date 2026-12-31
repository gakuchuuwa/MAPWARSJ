/**
 * PlayerScene13Control —— 战术模式（13）里的玩家输入与指挥条（玩家面板）。
 *
 *   · 🔴 [2026-10-08 主人定] 玩家不能点击移动、也不能 WASD，只有「自动 / 待命」两态
 *   · Q：受控编队全军攻击（自动索敌）；E：待命（不移动，够得着照打）
 *   · 退出战斗：按当前战况自动结算战果并退出
 *   · 指挥条/玩家面板（顶部居中）：官阶 / 本场击杀 / 攻击·待命·退出战斗按钮 / 受控编队数
 */
import type { PlayerHero } from './PlayerHero';

export interface Scene13PlayerApi {
    isActive(): boolean;
    hasPlayerHero(): boolean;
    setHeroInput(v: { dx: number; dy: number } | null): void;
    setHeroMoveToScreen(x: number, y: number): void;
    setPlayerCommand(cmd: 'attack' | 'hold'): void;
    requestExitWithResult(): void;
    getRemainingSec(): number;
    getPlayerBattleState(): {
        heroAlive: boolean;
        heroHp: number;
        heroMaxHp: number;
        heroRespawnSec?: number;
        controlledLanes: number;
        controlledMen: number;
        command: 'attack' | 'hold';
        kills: number;
    } | null;
    /** 战术地图缩放（顶栏滑条 / ±）；未接线时面板缩放无效 */
    getTacticalZoom?(): number;
    setTacticalZoomKeepCenter?(z: number): void;
    getZoomBounds?(): { min: number; max: number };
    /** 战场美化开着没有，全部战术战斗共用一个开关 */
    getBattleLook?(): boolean;
    setBattleLook?(on: boolean): void;
    /** 战术顶栏暂停键：只停战术推演，不动大战略的暂停状态 */
    getTacticalPaused?(): boolean;
    setTacticalPaused?(paused: boolean): void;
    /** 缩放后重绘 DE 城地面（可选钩子；Scene13WarLayer 目前没有实现——地面/装饰按 zoom 每帧重绘，缩放本身不需要它） */
    syncDeCityGround?(): void;
}

const FONT = "'Noto Serif SC', 'SimSun', 'Songti SC', serif";

export class PlayerScene13Control {
    private bar: HTMLDivElement | null = null;
    private info: HTMLSpanElement | null = null;
    private infoMarkup = '';
    private countdownEl: HTMLSpanElement | null = null;
    private btnAttack: HTMLButtonElement | null = null;
    private btnHold: HTMLButtonElement | null = null;
    private btnExit: HTMLButtonElement | null = null;
    private hint: HTMLSpanElement | null = null;
    private btnLook: HTMLButtonElement | null = null;
    private btnPause: HTMLButtonElement | null = null;
    private zoomSlider: HTMLInputElement | null = null;
    private zoomLabel: HTMLSpanElement | null = null;
    private keys = new Set<string>();
    private timer: number | null = null;

    constructor(
        private hero: PlayerHero,
        private scene: Scene13PlayerApi,
        /** 🔴 [2026-11-10 主人令「乱入者前面有一个旗帜旗号，请删除，改为玩家加入的势力名」]
         *     顶栏不再画旗，改显示玩家所属势力全名 —— 名字从 CityManager/FactionManager 取 */
        private hud?: {
            getFactionName?(id: string): string;
        },
    ) {
        this.createBar();
        document.addEventListener('keydown', (e) => this.onKey(e, true));
        document.addEventListener('keyup', (e) => this.onKey(e, false));
        window.addEventListener('blur', () => { this.keys.clear(); this.pushInput(); });
        document.addEventListener('mousedown', (e) => this.onMouseDown(e), true);
        this.timer = window.setInterval(() => this.refresh(), 200);
    }

    private getZoomBounds(): { min: number; max: number } {
        const b = this.scene.getZoomBounds?.();
        if (b && Number.isFinite(b.min) && Number.isFinite(b.max)) return b;
        return { min: 1.0, max: 2.5 };
    }

    private getTacticalZoom(): number {
        const z = this.scene.getTacticalZoom?.();
        return typeof z === 'number' && Number.isFinite(z) ? z : 1.0;
    }

    private setTacticalZoom(nextZoom: number): void {
        if (typeof this.scene.setTacticalZoomKeepCenter !== 'function') return;
        const { min, max } = this.getZoomBounds();
        const clamped = Math.max(min, Math.min(max, nextZoom));
        this.scene.setTacticalZoomKeepCenter(clamped);
        this.scene.syncDeCityGround?.();
        this.syncZoomUI();
    }

    private syncZoomUI(): void {
        const z = this.getTacticalZoom();
        const { min, max } = this.getZoomBounds();
        if (this.zoomSlider) {
            this.zoomSlider.min = String(min);
            this.zoomSlider.max = String(max);
            this.zoomSlider.value = String(z);
        }
        if (this.zoomLabel) {
            this.zoomLabel.textContent = `${Math.round(z * 100)}%`;
        }
    }

    /** 玩家是否正在战术模式里操作（GameInputManager 据此让出 WASD） */
    public isControlling(): boolean {
        return this.scene.isActive() && this.scene.hasPlayerHero();
    }

    private inTextInput(): boolean {
        const tag = document.activeElement?.tagName;
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    }

    private onKey(e: KeyboardEvent, down: boolean): void {
        if (!this.isControlling() || this.inTextInput()) {
            if (this.keys.size) { this.keys.clear(); this.pushInput(); }
            return;
        }
        const k = (e.key ?? '').toLowerCase();   // 自动填充 / 扩展的假按键没有 key，见 GameMap.initKeyboardNavigation
        const moveKeys: Record<string, string> = {
            w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down',
            a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right',
        };
        if (moveKeys[k]) {
            // 🔴 [2026-10-08 主人「玩家不能点击移动，也不能WASD，只能自动和待命」] 只拦截按键（免得平移底下的地图），不再驱动玩家移动
            e.preventDefault();
            e.stopImmediatePropagation();
            return;
        }
        if (!down) return;
        if (k === 'q') { this.scene.setPlayerCommand('attack'); this.refresh(); e.preventDefault(); }
        else if (k === 'e') { this.scene.setPlayerCommand('hold'); this.refresh(); e.preventDefault(); }
    }

    private pushInput(): void {
        if (!this.keys.size) { this.scene.setHeroInput(null); return; }
        let dx = 0, dy = 0;
        if (this.keys.has('left')) dx -= 1;
        if (this.keys.has('right')) dx += 1;
        if (this.keys.has('up')) dy -= 1;
        if (this.keys.has('down')) dy += 1;
        if (!dx && !dy) { this.scene.setHeroInput(null); return; }
        const l = Math.hypot(dx, dy) || 1;
        this.scene.setHeroInput({ dx: dx / l, dy: dy / l });
    }

    private onMouseDown(e: MouseEvent): void {
        if (e.button !== 0 || !this.isControlling()) return;
        const t = e.target as HTMLElement | null;
        // 只认战场地面（13 画布 pointer-events:none，点击落到底下的地图容器上）；按钮/面板照常
        if (!t || !(t.id === 'map' || t.closest('#map') || t.tagName === 'CANVAS')) return;
        e.preventDefault();
        e.stopPropagation();   // 🔴 [2026-10-08] 点地面不再前往，只吞掉点击
    }

    // ── 指挥条 / 战术模式玩家面板 ────────────────────────────
    private createBar(): void {
        const bar = document.createElement('div');
        bar.id = 'player-scene13-bar';
        // 🔴 [2026-10-29 主人令「还是改为两行吧，把弹幕控将开始，为第二行」]
        // 采用黑金玄漆顶冠横幅：左侧主视觉为战役纪年铭牌与倒计时，中部为随军勋章信息，右侧收束低噪点操控槽
        bar.style.cssText = `
            position:fixed; top:0; left:50%; transform:translateX(-50%); z-index:10055; display:none;
            flex-wrap:nowrap; justify-content:center; align-items:center; gap:8px; width:max-content; max-width:96vw;
            padding:5px 16px 6px; font-family:${FONT}; font-size:12.5px; color:#f5e6c8;
            background:linear-gradient(180deg, rgba(26,20,14,0.96) 0%, rgba(12,9,7,0.98) 100%);
            border:1px solid rgba(218,180,94,0.62); border-top:none; border-radius:0 0 10px 10px; pointer-events:auto; user-select:none;
            box-shadow:0 6px 22px rgba(0,0,0,0.72), 0 1px 0 rgba(255,228,150,0.18), inset 0 -1px 0 rgba(255,225,140,0.22); white-space:nowrap;`;
        const info = document.createElement('span');
        info.className = 's13-bar-info';
        info.style.cssText = 'order:3; display:inline-flex; align-items:center; gap:4px; padding:0 8px; border-left:1px solid rgba(212,175,55,0.28); border-right:1px solid rgba(212,175,55,0.28); height:22px; font-variant-numeric:tabular-nums;';
        bar.appendChild(info);
        const countdown = document.createElement('span');
        countdown.className = 's13-bar-countdown';
        countdown.title = '战术模式 9 分钟倒计时（到时未攻下城池则算打平）';
        countdown.style.cssText = `
            order:2; display:inline-flex; align-items:center; height:22px; box-sizing:border-box;
            padding:0 8px; font-weight:900; font-size:12.5px; color:#ffe08c; font-variant-numeric:tabular-nums; letter-spacing:0.5px;
            background:linear-gradient(180deg, rgba(48,36,18,0.88), rgba(22,16,8,0.94)); border:1px solid rgba(218,180,94,0.52); border-radius:4px;
            box-shadow:inset 0 1px 0 rgba(255,235,175,0.16), 0 1px 3px rgba(0,0,0,0.55);`;
        countdown.textContent = '⧗ 9:00';
        bar.appendChild(countdown);
        this.countdownEl = countdown;
        const mk = (label: string, cmd: 'attack' | 'hold', orderIdx: number) => {
            const b = document.createElement('button');
            b.className = 's13-bar-cmd';
            b.textContent = label;
            b.style.cssText = `
                order:${orderIdx}; height:22px; padding:0 8px; cursor:pointer; font-family:inherit; font-weight:800; font-size:11.5px; color:#e6d5b8;
                background:rgba(18,14,10,0.82); border:1px solid rgba(212,175,55,0.36); border-radius:4px; transition:all 0.16s ease;`;
            b.addEventListener('click', () => { this.scene.setPlayerCommand(cmd); this.refresh(); });
            bar.appendChild(b);
            return b;
        };
        // 🔴 [2026-09-09 主人定「设置两个选项，自动和待命」「默认自动」]
        //    自动 = 玩家本人与受控编队一起索敌开打；待命 = 都不主动动，够得着才还手。
        this.btnAttack = mk('Q 自动', 'attack', 6);
        this.btnHold = mk('E 待命', 'hold', 7);

        // 战术暂停键（只停战术推演，不改大战略暂停状态）；放在速度键左侧
        const btnPause = document.createElement('button');
        btnPause.className = 's13-bar-cmd s13-bar-pause';
        btnPause.textContent = '暂停';
        btnPause.title = '暂停战术推演';
        btnPause.style.cssText = `
            order:4; height:22px; padding:0 8px; cursor:pointer; font-family:inherit; font-weight:800; font-size:11.5px; color:#e6d5b8;
            background:rgba(18,14,10,0.82); border:1px solid rgba(212,175,55,0.38); border-radius:4px; transition:all 0.16s ease;`;
        btnPause.addEventListener('click', (e) => {
            e.stopPropagation();
            const next = !(this.scene.getTacticalPaused?.() ?? false);
            this.scene.setTacticalPaused?.(next);
            this.refresh();
        });
        bar.appendChild(btnPause);
        this.btnPause = btnPause;

        // [2026-12-23 主人令「先在晋级赛做调色和战尘，加个开关」；12-24 令「统一到其他模式」] 全部战术战斗都有，当场生效
        const lookCss = `
            order:8; display:none; align-items:center; height:22px; padding:0 8px; cursor:pointer; font-family:inherit; font-weight:800; font-size:11.5px;
            border:1px solid rgba(212,175,55,0.36); border-radius:4px; transition:all 0.16s ease;`;
        const toggle = (title: string, flip: () => void): HTMLButtonElement => {
            const b = document.createElement('button');
            b.className = 's13-bar-cmd s13-bar-look';
            b.title = title;
            b.style.cssText = lookCss;
            b.addEventListener('click', (e) => {
                e.stopPropagation();
                flip();
                this.refresh();
            });
            bar.appendChild(b);
            return b;
        };
        this.btnLook = toggle('战场的明暗光斑、泥地、战尘、积水、火光和薄雾，点一下切换，关掉就是原来的画面',
            () => this.scene.setBattleLook?.(!this.scene.getBattleLook?.()));

        // 🔴 [2026-10-11 主人令「在上方的玩家面板中，给战术模式添加一个地图缩放功能」]
        const zoomWrap = document.createElement('div');
        zoomWrap.className = 's13-bar-zoom';
        zoomWrap.style.cssText = `
            order:8; display:inline-flex; align-items:center; gap:4px; height:22px; box-sizing:border-box; padding:0 7px;
            background:rgba(10,8,6,0.78); border:1px solid rgba(212,175,55,0.34); border-radius:4px;
            box-shadow:inset 0 1px 3px rgba(0,0,0,0.65);`;
        const mkZoomBtn = (txt: string, title: string, delta: number) => {
            const b = document.createElement('button');
            b.className = 's13-bar-zoom-btn';
            b.textContent = txt;
            b.title = title;
            b.style.cssText = `
                width:18px; height:16px; line-height:14px; padding:0; cursor:pointer;
                font-family:inherit; font-weight:900; font-size:13px; color:#dfc288;
                background:rgba(212,175,55,0.08); border:1px solid rgba(212,175,55,0.38); border-radius:3px;`;
            b.addEventListener('click', (e) => {
                e.stopPropagation();
                this.setTacticalZoom(this.getTacticalZoom() + delta);
            });
            return b;
        };
        const btnZoomOut = mkZoomBtn('−', '缩小战场画面', -0.15);
        const slider = document.createElement('input');
        slider.className = 's13-bar-zoom-slider';
        slider.type = 'range';
        slider.min = '0.45';
        slider.max = '2.5';
        slider.step = '0.05';
        slider.value = '1';
        slider.title = '拖动缩放战术地图视角';
        slider.style.cssText = 'width:52px; height:12px; cursor:pointer; accent-color:#d4af37; margin:0;';
        slider.addEventListener('input', (e) => {
            e.stopPropagation();
            this.setTacticalZoom( parseFloat(slider.value) || 1.0 );
        });
        const btnZoomIn = mkZoomBtn('+', '放大战场画面', 0.15);
        const zoomLabel = document.createElement('span');
        zoomLabel.className = 's13-bar-zoom-pct';
        zoomLabel.textContent = '100%';
        zoomLabel.title = '点击重置为 100% 默认缩放';
        zoomLabel.style.cssText = 'min-width:34px; text-align:right; font-size:11.5px; font-weight:800; font-variant-numeric:tabular-nums; color:#e5c687; cursor:pointer;';
        zoomLabel.addEventListener('click', (e) => {
            e.stopPropagation();
            this.setTacticalZoom(1.0);
        });
        zoomWrap.appendChild(btnZoomOut);
        zoomWrap.appendChild(slider);
        zoomWrap.appendChild(btnZoomIn);
        zoomWrap.appendChild(zoomLabel);
        bar.appendChild(zoomWrap);
        this.zoomSlider = slider;
        this.zoomLabel = zoomLabel;

        // 🔴 [2026-09-10 主人定] 战术模式退出战斗按钮移入战术模式玩家面板
        const btnExit = document.createElement('button');
        btnExit.className = 's13-bar-exit';
        btnExit.textContent = '退出';
        btnExit.title = '点击后按当前战况自动结算战果并退出';
        btnExit.style.cssText = `
            order:9; height:22px; padding:0 9px; cursor:pointer; font-family:inherit; font-weight:900; font-size:11.5px; color:#f5e6c8;
            background:linear-gradient(180deg, rgba(108,32,30,0.92) 0%, rgba(56,14,14,0.96) 100%);
            border:1px solid rgba(218,165,85,0.58); border-radius:4px; transition:all 0.2s ease;
            box-shadow:0 1px 4px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,210,180,0.18);`;
        btnExit.addEventListener('mouseenter', () => {
            btnExit.style.borderColor = '#ffd700';
            btnExit.style.color = '#ffffff';
            btnExit.style.boxShadow = '0 0 8px rgba(255,215,0,0.38)';
        });
        btnExit.addEventListener('mouseleave', () => {
            btnExit.style.borderColor = 'rgba(218,165,85,0.58)';
            btnExit.style.color = '#f5e6c8';
            btnExit.style.boxShadow = '0 1px 4px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,210,180,0.18)';
        });
        btnExit.addEventListener('click', (e) => {
            e.stopPropagation();
            btnExit.disabled = true;
            this.scene.requestExitWithResult();
        });
        bar.appendChild(btnExit);
        this.btnExit = btnExit;

        const hint = document.createElement('span');
        hint.style.cssText = 'order:11; font-size:11px; color:#c9b58a;';
        hint.textContent = 'Q 自动 · E 待命（原地可攻击）';
        bar.appendChild(hint);
        this.hint = hint;

        document.body.appendChild(bar);
        this.bar = bar;
        this.info = info;
    }

    public refresh(): void {
        if (!this.bar || !this.info) return;
        if (!this.scene.isActive()) {
            this.bar.style.display = 'none';
            if (this.btnExit) this.btnExit.disabled = false;
            return;
        }
        this.bar.style.display = 'flex';
        this.syncZoomUI();
        const paused = this.scene.getTacticalPaused?.() ?? false;
        if (this.btnPause) {
            this.btnPause.style.display = 'inline-flex';
            this.btnPause.style.alignItems = 'center';
            this.btnPause.textContent = paused ? '继续' : '暂停';
            this.btnPause.title = paused ? '继续战术推演' : '暂停战术推演';
            this.btnPause.style.background = paused ? 'linear-gradient(180deg, rgba(132,94,28,0.88), rgba(68,46,12,0.94))' : 'rgba(18,14,10,0.82)';
            this.btnPause.style.borderColor = paused ? 'rgba(245,204,102,0.85)' : 'rgba(212,175,55,0.38)';
            this.btnPause.style.color = paused ? '#fff6dc' : '#e6d5b8';
        }
        const showToggle = (b: HTMLButtonElement | null, state: boolean | null, text: string): void => {
            if (!b) return;
            b.style.display = state === null ? 'none' : 'inline-flex';
            b.textContent = text;
            b.style.background = state ? 'linear-gradient(180deg, rgba(132,94,28,0.88), rgba(68,46,12,0.94))' : 'rgba(18,14,10,0.82)';
            b.style.color = state ? '#fff6dc' : '#cbb898';
        };
        const look = this.scene.getBattleLook?.() ?? null;
        showToggle(this.btnLook, look, look ? '美化 开' : '美化 关');
        if (this.countdownEl) {
            const rem = this.scene.getRemainingSec();
            this.countdownEl.style.display = Number.isFinite(rem) ? 'inline-flex' : 'none';   // 不限时的战斗不显示倒计时
            const countdown = `⧗ ${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, '0')}`;
            if (this.countdownEl.textContent !== countdown) this.countdownEl.textContent = countdown;
            this.countdownEl.style.color = rem <= 60 ? '#ff7b7b' : '#ffe08c';
            this.countdownEl.style.borderColor = rem <= 60 ? 'rgba(255,107,107,0.75)' : 'rgba(218,180,94,0.52)';
        }
        // 🔴 [2026-11-10 主人令「乱入者前面有一个旗帜旗号，请删除。改为玩家加入的势力名」]
        //    原来这里画一面势力旗（旗面＋旗号字），现已删除，只显示玩家所属势力的名字。
        let factionHtml = '';
        if (this.hero.factionId) {
            const factionName = this.hud?.getFactionName?.(this.hero.factionId) ?? '';
            if (factionName) {
                factionHtml = `<span style="color:#86d8aa; font-weight:800; margin-right:2px;">${factionName}</span>`;
            }
        }
        const st = this.isControlling() ? this.scene.getPlayerBattleState() : null;
        const sep = `<span style="color:rgba(212,175,55,0.38); margin:0 2px;">·</span>`;
        let infoMarkup: string;
        if (st) {
            const rank = this.hero.getRank();
            const hp = Math.max(0, Math.round(st.heroHp));
            const ctlMap: Record<'none' | 'one' | 'front' | 'all', string> = {
                none: '单枪匹马',
                one: '率队前驱',
                front: '独当一面',
                all: '节制三军',
            };
            const ctl = ctlMap[rank.control] || '单枪匹马';
            const respawnSec = Math.ceil(st.heroRespawnSec ?? 0);
            const hpText = st.heroAlive
                ? `<span style="color:#d6c3a3;">血</span> <b style="color:#f5e6c8;">${hp}/${Math.round(st.heroMaxHp)}</b>`
                : (respawnSec > 0
                    ? `<span style="color:#ff6b6b; font-weight:900;">阵亡（${respawnSec}秒后复活）</span>`
                    : '<span style="color:#ff8585; font-weight:900;">阵亡复活中</span>');
            this.info.title = `统率权限：${ctl}`;
            infoMarkup =
                `${factionHtml}<b style="color:#ffe08c;">${this.hero.name}</b>`
                + `${sep}<span style="color:#cbb592;">${rank.title}</span>`
                + `${sep}${hpText}`
                + `${sep}<span style="color:#cbb592;">斩</span><b style="color:#ffd27a;">${st.kills}</b>`
                + `${sep}<span style="color:#cbb592;">功</span><b style="color:#f5e6c8;">${this.hero.merit}</b>`;
            const onBg = 'linear-gradient(180deg, rgba(132,94,28,0.88), rgba(68,46,12,0.94))';
            const offBg = 'rgba(18,14,10,0.82)';
            if (this.btnAttack) {
                this.btnAttack.style.display = 'inline-flex';
                this.btnAttack.style.alignItems = 'center';
                this.btnAttack.style.background = st.command === 'attack' ? onBg : offBg;
                this.btnAttack.style.borderColor = st.command === 'attack' ? 'rgba(245,204,102,0.85)' : 'rgba(212,175,55,0.36)';
                this.btnAttack.style.color = st.command === 'attack' ? '#fff6dc' : '#cbb898';
                this.btnAttack.disabled = false;
            }
            if (this.btnHold) {
                this.btnHold.style.display = 'inline-flex';
                this.btnHold.style.alignItems = 'center';
                this.btnHold.style.background = st.command === 'hold' ? onBg : offBg;
                this.btnHold.style.borderColor = st.command === 'hold' ? 'rgba(245,204,102,0.85)' : 'rgba(212,175,55,0.36)';
                this.btnHold.style.color = st.command === 'hold' ? '#fff6dc' : '#cbb898';
                this.btnHold.disabled = false;
            }
            if (this.hint) this.hint.style.display = 'none';
        } else {
            infoMarkup =
                `${factionHtml}<b style="color:#ffe08c;">${this.hero.name}</b>${sep}<span style="color:#ba9e7b;">观战中</span>`;
            if (this.btnAttack) this.btnAttack.style.display = 'none';
            if (this.btnHold) this.btnHold.style.display = 'none';
            if (this.hint) this.hint.style.display = 'none';
        }
        if (this.infoMarkup !== infoMarkup) {
            this.infoMarkup = infoMarkup;
            this.info.innerHTML = infoMarkup;
        }
        if (this.btnExit) {
            this.btnExit.style.display = 'inline-flex';
            this.btnExit.style.alignItems = 'center';
        }
    }

    public dispose(): void {
        if (this.timer) window.clearInterval(this.timer);
        this.bar?.remove();
    }
}
