/**
 * SubtitleBanner.ts - 大事与战役解说字幕条（电影级古典史诗质感）
 *
 * 1. S 级大事（灭国 / 复国 / 文化中心易主）语音播报时，底部中央淡入一条古籍风字幕，播报结束缓缓淡出；
 * 2. 战役背景解说（行军途中的历史教材旁白）：
 *    长篇文字无论是否包含换行，自动智能切为 1~2 行的精炼分片（按自然断句，每片约 40~85 字），
 *    以「渐显一部分 ➔ 停留 ➔ 渐隐 ➔ 渐显下一部分」的电影宽屏流式呈现，
 *    彻底杜绝多行大文本块遮挡地图，达到史诗纪录片与电影旁白般的视觉呼吸感。
 * 3. 🔴 [2026-11-18 主人定] 每一屏最多两行（按实际排版量），整句一屏的赶路播报超两行也按标点切屏，跟语音时长换屏。
 */

const BANNER_ID = 'subtitle-banner';
const STYLE_ID = 'subtitle-banner-style';
const FADE_MS = 450;

export class SubtitleBanner {
    private static el: HTMLDivElement | null = null;
    private static closeButton: HTMLButtonElement;
    private static hideTimer: number | null = null;
    private static flowTimer: number | null = null;
    private static fadeTimer: number | null = null;
    private static revealRaf: number | null = null;
    private static measureCtx: CanvasRenderingContext2D | null = null;
    private static cachedMetrics: {
        viewportW: number;
        innerMaxW: number;
        font: string;
        letterSpacingPx: number;
        lineHeightPx: number;
    } | null = null;

    private static ensure(): HTMLDivElement {
        if (this.el && document.body.contains(this.el)) return this.el;
        // 🔴 [2026-10-03 主人报「不是说字幕下移吗」] 原来只在样式标签**不存在**时写它 —— 于是
        //    改完这条 CSS 后，正在跑的老页面（标签早已注入）永远拿不到新值，dev 热更新也不重建它，
        //    看着就像「改了没用」。改为**每次都重写**（幂等、开销一次字符串赋值），改完即生效。
        const style = document.getElementById(STYLE_ID) ?? document.createElement('style');
        if (!style.id) { style.id = STYLE_ID; document.head.appendChild(style); }
        const isEditor = /editor/i.test(location.pathname);
            style.textContent = `
                #${BANNER_ID} {
                    position: fixed;
                    left: 0;
                    right: 0;
                    margin-inline: auto;
                    /* 🔴 [2026-09-25 主人「这个字幕怎么总挡着道路编辑器，字幕放到下面去」]
                       编辑器页（道路/战场/据点编辑器，路径里带 editor）→ 贴到最下面（10px），不再压工具栏；
                       平时/战力条收起时下沉到 clamp(30px, 3.8vh, 42px) 避开底部折叠标签并把中下景还给地图；
                       战力条展开或战术模式下保持 clamp(46px, 7.8vh, 84px)（实测下限 46px）。 */
                    bottom: ${isEditor ? '10px' : 'clamp(30px, 3.8vh, 42px)'};
                    transform: translateY(6px);
                    z-index: 10003;
                    /* 🔴 用 left:0; right:0; margin-inline:auto 居中，避开 left:50% 导致收缩宽度被锁在 50vw（960px）的问题 */
                    width: fit-content;
                    max-width: 92vw;
                    padding: 13px clamp(48px, 5vw, 80px);
                    /* 左右柔和渐隐的宽屏史诗长卷底，消除四边硬框与黑胶带割裂感 */
                    background: linear-gradient(
                        90deg,
                        rgba(14, 11, 8, 0) 0%,
                        rgba(16, 12, 9, 0.78) 10%,
                        rgba(12, 9, 7, 0.88) 50%,
                        rgba(16, 12, 9, 0.78) 90%,
                        rgba(14, 11, 8, 0) 100%
                    );
                    border: none;
                    border-radius: 0;
                    font-family: 'Noto Serif SC', 'Source Han Serif SC', 'Songti SC', 'Cinzel', serif;
                    font-size: 22px;
                    font-weight: 700;
                    letter-spacing: 5px;
                    color: #faf1dc;
                    text-shadow: 0 2px 4px rgba(0, 0, 0, 0.96), 0 0 12px rgba(0, 0, 0, 0.72), 0 0 14px rgba(212, 175, 55, 0.16);
                    text-align: center;
                    white-space: nowrap;
                    pointer-events: none;
                    opacity: 0;
                    transition: opacity ${FADE_MS}ms cubic-bezier(0.2, 0.8, 0.2, 1), transform ${FADE_MS}ms cubic-bezier(0.2, 0.8, 0.2, 1), bottom 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
                    box-sizing: border-box;
                }
                ${isEditor ? '' : `
                body:has(> #combat-ui-panel.is-battle-visible:not(.is-collapsed), > #combat-ui-panel.is-scene13) #${BANNER_ID} {
                    bottom: clamp(46px, 7.8vh, 84px);
                }`}
                /* 顶部与底部的微金流光饰线 */
                #${BANNER_ID}::before {
                    content: '';
                    position: absolute;
                    top: 0;
                    left: 10%;
                    right: 10%;
                    height: 1px;
                    background: linear-gradient(90deg, transparent 0%, rgba(212, 175, 55, 0.32) 18%, rgba(255, 235, 170, 0.88) 50%, rgba(212, 175, 55, 0.32) 82%, transparent 100%);
                    pointer-events: none;
                }
                #${BANNER_ID}::after {
                    content: '';
                    position: absolute;
                    bottom: 0;
                    left: 14%;
                    right: 14%;
                    height: 1px;
                    background: linear-gradient(90deg, transparent 0%, rgba(212, 175, 55, 0.2) 20%, rgba(212, 175, 55, 0.56) 50%, rgba(212, 175, 55, 0.2) 80%, transparent 100%);
                    pointer-events: none;
                }
                /* 战役背景播报流式呈现：宽屏电影对称双行字幕带，144 字内稳控两行，避开左下/右下角 HUD
                   🔴 [2026-11-18 主人定「一幕、两行、放 144 个字」] 1280~2560 全档实算净宽每行 76~81 字（两行 152~163 字，留足标点禁则余量），
                   🔴 [2026-11-25 修] 刚才 14:15 美化误把 max-width 缩到 1360px 且左右 padding 加到 88px、加了 text-wrap:balance，
                      导致净宽降到 1184px（两行只剩 ~130 字），把 131 字的优卑亚战役切成了两屏；现恢复 1500px 盒宽并去 balance，保留居中/羽化/1.75 行距。 */
                #${BANNER_ID}.multiline {
                    max-width: min(1500px, calc(100vw - 48px));
                    white-space: normal;
                    letter-spacing: 0.4px;
                    line-height: 1.75;
                    font-size: clamp(14.5px, 1.06vw, 17.5px);
                    font-weight: 600;
                    padding: 14px clamp(36px, 3.8vw, 60px) 13px;
                    text-align: center;
                    text-indent: 0;
                }
                #${BANNER_ID} .sub-content {
                    color: #faf1dc;
                    text-shadow: 0 2px 4px rgba(0, 0, 0, 0.96), 0 0 12px rgba(0, 0, 0, 0.72), 0 0 10px rgba(212, 175, 55, 0.12);
                }
                #${BANNER_ID} .sub-close {
                    position: absolute;
                    top: 50%;
                    right: 8px;
                    transform: translateY(-50%);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    width: 18px;
                    height: 18px;
                    padding: 0;
                    border: 1px solid rgba(189, 166, 106, 0.35);
                    border-radius: 50%;
                    background: rgba(20, 15, 10, 0.55);
                    color: rgba(250, 241, 220, 0.85);
                    font: 400 12px/1 sans-serif;
                    letter-spacing: 0;
                    opacity: 0.55;
                    cursor: pointer;
                    pointer-events: auto;
                    transition: opacity 0.18s ease, background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease;
                }
                #${BANNER_ID} .sub-close::after {
                    content: '';
                    position: absolute;
                    inset: -5px;
                }
                #${BANNER_ID} .sub-close:hover,
                #${BANNER_ID} .sub-close:focus-visible {
                    opacity: 1;
                    border-color: rgba(236, 212, 150, 0.85);
                    background: rgba(59, 45, 28, 0.9);
                    color: #fff8e6;
                    outline: none;
                }
                #${BANNER_ID}.close-only {
                    left: auto;
                    right: 16px;
                    width: 24px;
                    height: 24px;
                    padding: 0;
                    background: none;
                }
                #${BANNER_ID}.close-only .sub-close {
                    right: 3px;
                    opacity: 0.72;
                }
                #${BANNER_ID}.close-only::before, #${BANNER_ID}.close-only::after { content: none; }
            `;
        const el = document.createElement('div');
        el.id = BANNER_ID;
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'sub-close';
        close.textContent = '×';
        close.setAttribute('aria-label', '跳过播报');
        close.addEventListener('pointerdown', (event) => event.stopPropagation());
        this.closeButton = close;
        document.body.appendChild(el);
        this.el = el;
        return el;
    }

    /**
     * 将长文本智能切分为适宜宽屏电影字幕呈现的微片段（每段约 40~140 字，宽屏下 1~2 行，按标点完整断句）
     */
    private static splitIntoCinematicChunks(text: string, targetMaxChars = 85): string[] {
        const rawParagraphs = text.split('\n').map(l => l.trim()).filter(Boolean);
        const finalChunks: string[] = [];

        for (const para of rawParagraphs) {
            if (para.length <= targetMaxChars) {
                finalChunks.push(para);
                continue;
            }

            // 按中文终止标点切出完整子句（附带后引号）
            const sentences = para.match(/[^。！？；]+([。！？；][”’]?|$)/g) || [para];
            let currentChunk = '';

            for (const sentence of sentences) {
                const s = sentence.trim();
                if (!s) continue;
                if (!currentChunk) {
                    currentChunk = s;
                } else if ((currentChunk + s).length <= targetMaxChars) {
                    currentChunk += s;
                } else {
                    finalChunks.push(currentChunk);
                    currentChunk = s;
                }
            }
            if (currentChunk) {
                finalChunks.push(currentChunk);
            }
        }

        return finalChunks.length > 0 ? finalChunks : [text];
    }

    /**
     * 显示字幕
     * - 单行短句：标准单条居中显示；
     * - 多行长文（multiline）：智能断句切片，流式「渐显一部分 ➔ 停留 ➔ 渐隐 ➔ 渐显下一部分」，每幕仅 1~2 行。
     */
    /**
     * @param singleScreen 🔴 [2026-09-27 主人「不是说好一路一句吗。为什么字幕是分句显示？」]
     *   **一整句只占一屏**：赶路播报的一条路就是一句话，字幕必须整句一起出，
     *   不再切成「(1/3)(2/3)」轮播（那是第二条时钟，也正是主人看到的「分句显示」）。
     */
    static show(text: string, fallbackHoldMs = 9000, multiline = false, singleScreen = false, onSkip?: () => void): void {
        const el = this.ensure();
        this.clearAllTimers();

        // 🔴 [2026-09-25 主人「字幕总挡着道路编辑器，这怎么编辑呀」]
        //    道路编辑器面板（id = vector-road-editor-panel）**开着的时候不显示字幕** ——
        //    那是干活的面板，字幕只会挡路。判据是面板在不在 DOM 里，与页面路径无关
        //    （道路编辑器是**游戏页里的面板**，不是独立页，所以按路径判断没用）。
        if (document.getElementById('vector-road-editor-panel')) return;

        el.classList.toggle('close-only', !text);
        this.closeButton.onclick = (event) => {
            event.stopPropagation();
            this.hide();
            onSkip?.();
        };

        // 如果是多行长文，智能切片为 1~2 行的微电影片段
        // 🔴 [2026-09-25 主人「字幕显示方式不对，可以把屏幕做的更宽些」] 每幕字数 85 → 140：
        //    字幕盒是**按最长一行收缩**的，只放大宽度上限没用 —— 切片够长，行才会真的铺开（仍控制在 2 行内）。
        const baseChunks = multiline && !singleScreen ? this.splitIntoCinematicChunks(text, 140) : [text];
        // 🔴 [2026-11-18 主人「字幕改为最多显示两行」] 每一屏最多两行：按实际排版量行数，超出就在标点处再切成几屏
        const speechMs = this.takeSpeechMs();
        const chunks = multiline ? this.fitChunksToTwoLines(el, baseChunks) : baseChunks;
        if (multiline && chunks.length > baseChunks.length) {
            this.playPacedChunks(el, chunks, speechMs ?? chunks.reduce((s, c) => s + c.length, 0) * SubtitleBanner.EST_MS_PER_CHAR, fallbackHoldMs);
            return;
        }

        if (chunks.length <= 1) {
            // 单条模式
            el.classList.toggle('multiline', multiline);
            const singleText = chunks[0] || text;
            el.innerHTML = multiline
                ? `<div class="sub-content">${this.balanceTwoLineHtml(el, singleText)}</div>`
                : singleText;
            this.reveal(el);
            this.hideTimer = window.setTimeout(() => this.hide(), fallbackHoldMs);
            return;
        }

        // 多段流式播报（渐显一部分 ➔ 停留 ➔ 渐隐 ➔ 渐显下一部分）
        el.classList.add('multiline');
        const totalChars = chunks.reduce((sum, c) => sum + c.length, 0);
        let currentIndex = 0;

        const playChunk = () => {
            if (currentIndex >= chunks.length) {
                this.hide();
                return;
            }

            const currentChunk = chunks[currentIndex];
            const ratio = currentChunk.length / Math.max(1, totalChars);
            // 本段时长按字数权重分配，保底至少 5.5 秒留足阅读时间
            const chunkTotalMs = Math.max(5500, Math.round(fallbackHoldMs * ratio));
            const holdMs = Math.max(2000, chunkTotalMs - FADE_MS);

            currentIndex++;
            el.innerHTML = `<div class="sub-content">${this.balanceTwoLineHtml(el, currentChunk)}</div>`;

            // 1. 优雅渐显
            this.reveal(el);

            // 2. 停留到期后渐隐
            this.fadeTimer = window.setTimeout(() => {
                el.style.opacity = '0';
                el.style.transform = 'translateY(4px)';

                // 3. 渐隐完成（450ms）后，微停 120ms 淡入下一部分
                this.flowTimer = window.setTimeout(() => {
                    playChunk();
                }, FADE_MS + 120);
            }, holdMs);
        };

        playChunk();
    }

    /** 旁白语速估计（每字毫秒）：拿不到云健音频时长时用 */
    private static readonly EST_MS_PER_CHAR = 240;
    private static readonly MAX_LINES = 2;
    /** 下一条字幕对应的语音真实时长（云健音频开播时写入），用来给切出来的几屏配节奏 */
    private static nextSpeechMs: number | null = null;
    private static nextSpeechAt = 0;

    static setNextSpeechDuration(ms: number): void {
        this.nextSpeechMs = Number.isFinite(ms) && ms > 0 ? ms : null;
        this.nextSpeechAt = Date.now();
    }

    /** 只认刚写入的时长（字幕已被 1.5s 兜底先亮出来时，这个值不属于下一条） */
    private static takeSpeechMs(): number | null {
        const v = Date.now() - this.nextSpeechAt < 500 ? this.nextSpeechMs : null;
        this.nextSpeechMs = null;
        return v;
    }

    private static reveal(el: HTMLDivElement): void {
        el.appendChild(this.closeButton);
        this.closeButton.hidden = false;
        if (this.revealRaf !== null) {
            cancelAnimationFrame(this.revealRaf);
            this.revealRaf = null;
        }
        if (el.style.opacity === '1') {
            el.style.transform = 'translateY(0)';
            return;
        }
        this.revealRaf = requestAnimationFrame(() => {
            this.revealRaf = null;
            el.style.opacity = '1';
            el.style.transform = 'translateY(0)';
        });
    }

    private static getMultilineMetrics(el: HTMLDivElement): {
        viewportW: number;
        innerMaxW: number;
        font: string;
        letterSpacingPx: number;
        lineHeightPx: number;
    } {
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1920;
        if (this.cachedMetrics && this.cachedMetrics.viewportW === vw) {
            return this.cachedMetrics;
        }
        const hadMultiline = el.classList.contains('multiline');
        if (!hadMultiline) el.classList.add('multiline');
        const cs = getComputedStyle(el);
        const maxW = parseFloat(cs.maxWidth) || Math.min(1500, vw - 48);
        const padL = parseFloat(cs.paddingLeft) || 0;
        const padR = parseFloat(cs.paddingRight) || 0;
        const innerMaxW = Math.max(200, maxW - padL - padR);
        const font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const letterSpacingPx = parseFloat(cs.letterSpacing) || 0;
        const lineHeightPx = parseFloat(cs.lineHeight) || (parseFloat(cs.fontSize) || 17) * 1.75;
        if (!hadMultiline) el.classList.remove('multiline');
        this.cachedMetrics = { viewportW: vw, innerMaxW, font, letterSpacingPx, lineHeightPx };
        return this.cachedMetrics;
    }

    private static measureTextWidthPx(text: string, metrics: { font: string; letterSpacingPx: number }): number {
        if (!text) return 0;
        if (!this.measureCtx && typeof document !== 'undefined') {
            this.measureCtx = document.createElement('canvas').getContext('2d');
        }
        const ctx = this.measureCtx;
        if (!ctx) return text.length * 18;
        if (ctx.font !== metrics.font) ctx.font = metrics.font;
        return ctx.measureText(text).width
            + (metrics.letterSpacingPx > 0 ? metrics.letterSpacingPx * Math.max(0, text.length - 1) : 0);
    }

    /** 同步量一段字在字幕条里排几行（同一帧里量完即还原，不会闪） */
    private static measureLines(el: HTMLDivElement, text: string, cachedLineHeight?: number): number {
        el.innerHTML = `<div class="sub-content">${text}</div>`;
        const c = el.firstElementChild as HTMLElement | null;
        if (!c) return 1;
        const lh = cachedLineHeight ?? (parseFloat(getComputedStyle(c).lineHeight) || 30);
        return Math.max(1, Math.round(c.getBoundingClientRect().height / lh));
    }

    private static fitChunksToTwoLines(el: HTMLDivElement, chunks: string[]): string[] {
        const metrics = this.getMultilineMetrics(el);
        const out: string[] = [];
        let domBackedUp = false;
        let prevHtml = '';
        let hadMultiline = false;
        const ensureDomReady = () => {
            if (domBackedUp) return;
            domBackedUp = true;
            prevHtml = el.innerHTML;
            hadMultiline = el.classList.contains('multiline');
            el.classList.add('multiline');
        };
        const fits = (s: string) => {
            if (this.measureTextWidthPx(s, metrics) <= metrics.innerMaxW * 1.85) return true;
            ensureDomReady();
            return this.measureLines(el, s, metrics.lineHeightPx) <= SubtitleBanner.MAX_LINES;
        };
        for (const chunk of chunks) {
            let rest = chunk.trim();
            while (rest && !fits(rest)) {
                // 最长且能放进两行的前缀：优先断在标点后，没有合适标点再按字切
                let lo = 1, hi = rest.length - 1, best = 1;
                while (lo <= hi) {
                    const mid = (lo + hi) >> 1;
                    if (fits(rest.slice(0, mid))) { best = mid; lo = mid + 1; } else hi = mid - 1;
                }
                let cut = best;
                const head = rest.slice(0, best);
                const m = head.match(/^[\s\S]*[，、；：。！？,;:!?”’）)]/);
                if (m && m[0].length >= best * 0.4) cut = m[0].length;
                out.push(rest.slice(0, cut).trim());
                rest = rest.slice(cut).trim();
            }
            if (rest) out.push(rest);
        }
        if (domBackedUp) {
            el.innerHTML = prevHtml;
            el.classList.toggle('multiline', hadMultiline);
        }
        return out.length ? out : chunks;
    }

    /**
     * 双行字幕对称断句：当一段字幕排成 2 行时，优先在正中附近的标点处换行（句末标点小幅优先于逗号），
     * 消除浏览器默认贪心折行造成的「上行顶满、下行悬空」及行尾孤字劈词，且实测严控 <= 2 行（不损 144 字容量）。
     */
    private static balanceTwoLineHtml(el: HTMLDivElement, text: string): string {
        const s = text.trim();
        if (!s || s.includes('<br') || s.includes('\n')) return s;
        const metrics = this.getMultilineMetrics(el);
        if (this.measureTextWidthPx(s, metrics) <= metrics.innerMaxW - 2) return s;

        const len = s.length;
        const mid = len / 2;
        const candidates: { cut: number; score: number }[] = [];
        const re = /[。！？；，、：,!?;:]+[”’）)]*/g;
        let m: RegExpExecArray | null;
        while ((m = re.exec(s)) !== null) {
            const cut = m.index + m[0].length;
            if (cut < 8 || cut > len - 8) continue;
            const isFullStop = /[。！？；!?;]/.test(m[0]);
            const dist = Math.abs(cut - mid);
            candidates.push({ cut, score: dist - (isFullStop ? 4 : 0) });
        }
        candidates.sort((a, b) => a.score - b.score);

        for (const { cut } of candidates) {
            const l1 = s.slice(0, cut).trim();
            const l2 = s.slice(cut).trim();
            if (!l1 || !l2) continue;
            if (
                this.measureTextWidthPx(l1, metrics) <= metrics.innerMaxW - 4
                && this.measureTextWidthPx(l2, metrics) <= metrics.innerMaxW - 4
            ) {
                return `${l1}<br>${l2}`;
            }
        }
        return s;
    }

    /** 切出来的几屏按字数分摊语音时长依次换；最后一屏留到语音念完收字幕（hide）或兜底时长到 */
    private static playPacedChunks(el: HTMLDivElement, chunks: string[], speechMs: number, fallbackHoldMs: number): void {
        el.classList.add('multiline');
        const total = chunks.reduce((s, c) => s + c.length, 0) || 1;
        let i = 0;
        let elapsed = 0;
        const next = () => {
            const chunk = chunks[i++];
            el.innerHTML = `<div class="sub-content">${this.balanceTwoLineHtml(el, chunk)}</div>`;
            this.reveal(el);
            if (i >= chunks.length) {
                this.hideTimer = window.setTimeout(() => this.hide(), Math.max(3000, fallbackHoldMs - elapsed));
                return;
            }
            const stepMs = Math.max(1200, Math.round(speechMs * chunk.length / total));
            elapsed += stepMs;
            this.flowTimer = window.setTimeout(next, stepMs);
        };
        next();
    }

    /** 隐藏字幕并清除所有流式轮播计时器 */
    static hide(): void {
        this.clearAllTimers();
        if (this.el) {
            this.closeButton.hidden = true;
            this.closeButton.onclick = null;
            this.el.style.opacity = '0';
            this.el.style.transform = 'translateY(4px)';
        }
    }

    private static clearAllTimers(): void {
        if (this.revealRaf !== null) {
            cancelAnimationFrame(this.revealRaf);
            this.revealRaf = null;
        }
        if (this.hideTimer !== null) {
            window.clearTimeout(this.hideTimer);
            this.hideTimer = null;
        }
        if (this.flowTimer !== null) {
            window.clearTimeout(this.flowTimer);
            this.flowTimer = null;
        }
        if (this.fadeTimer !== null) {
            window.clearTimeout(this.fadeTimer);
            this.fadeTimer = null;
        }
    }
}
