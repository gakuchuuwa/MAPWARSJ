/**
 * PerfDoctor — 卡顿诊断器（输出面向 **AI**，不面向人）
 *
 * 📖 **完整文档：`docs/03-runtime/perf-doctor.md`** —— 用法、规则表、五条铁律、
 *    历史根因与已踩死路清单全在那里。改这个文件前先读它。
 *
 * 为什么要有它：2026-08-30/31 两轮排查卡顿，真凶都**不在**「看起来最可疑」的地方 ——
 *   · 战术模式：13 自己的 step+render 中位只有 2.4+2.3ms，真凶是**堆撞 4096MB 天花板**
 *     （四个素材缓存按「条数」限容，而单条实测 0.9~1.7MB，注释里却按 64KB 估，差 26 倍）。
 *   · 战略模式：Dijkstra 缓存命中率 99%、单次仅 0.9ms（**不是**寻路算法），
 *     真凶是 `findNearestRoadEntry` 每次遍历 32.3 万个坐标并当场 new 出 32.3 万个临时对象（31.7ms）。
 *   · 持续卡顿（8-31 最终定案）：`LegionPhalanxDrawer.unitSpriteCache` **无上限、占 12961MB**。
 *     🔴 之前查不出来，是因为**已解码位图不在 JS 堆里** —— heap 只报 702MB 看着很健康。
 *     补上缓存体检后一测即现。**判断图片内存只看 caches 段，别看 heap。**
 * 两次都是「按条数/按直觉限容」与「热路径被当成冷路径」。这类问题**测一下就现形，猜一天也猜不到**。
 * 所以本模块不输出「fps 多少」这种给人看的数，而是输出**带证据、带定位、带修法的结构化 finding**，
 * 让接手的 AI 直接照着改，不必重走一遍死路。
 *
 * 用法（DEV）：
 *   · `Shift+F3` 或控制台 `perfDoctor.dump()` → 落盘 `scratch/perf_doctor_latest.json`（并追加 jsonl）
 *   · 想让某个缓存被体检：`perfDoctor.registerCache({...})`，**必须给 bytes() 而不是只给 size**
 *   · 想让某个函数被体检：把调用包进 `perfDoctor.measure('名字', () => ...)`，或手动 `note()`
 *
 * 🔴 铁律：**任何按条数限容的图片/位图缓存都必须在这里注册并提供 bytes()**。
 *    条数上限对尺寸方差大的资源（DE strip 从 0.04MB 到 101MB）等于没有上限。
 */

/** 缓存体检登记项。bytes() 是**必填**——只报 size 的缓存查不出「条数上限失真」这类根因。 */
export interface CacheProbe {
    /** 唯一名（建议 `文件:常量名`，便于 AI 直接定位） */
    name: string;
    /** 源码位置，形如 `src/ui/Scene13WarLayer.ts:129` */
    where: string;
    /** 当前条目数 */
    entries: () => number;
    /** 当前**实际占用字节**（位图按 w×h×4，字符串按 length×2） */
    bytes: () => number;
    /** 限容方式：'bytes' = 已按字节预算（健康）；'count' = 按条数（可疑）；'none' = 无上限（危险） */
    limitKind: 'bytes' | 'count' | 'none';
    /** 上限数值（limitKind='bytes' 时为字节，'count' 时为条数） */
    limitValue?: number;
    /**
     * 抖动计数（可选，但**图片缓存强烈建议提供**）。
     *
     * 🔴 为什么必须有这个：**「缓存占用顶在预算上」不等于「有问题」**。
     *    缓存满了淘汰冷条目 = 健康；反复淘汰又重建**同一批**条目 = 抖动，
     *    纯烧 CPU（重新抠绿/重新染色）却一分内存都省不下来。
     *    光看 currentMB 这两种情况长得**一模一样**，只能靠计数器分辨。
     *
     * - `evicts`：累计淘汰条数
     * - `reAdds`：**被淘汰过、后来又被重新加进来**的条数 ← 这个才是抖动的证据
     */
    churn?: () => { evicts: number; reAdds: number };
}

/** 热点函数采样。 */
interface HotSample {
    n: number;
    total: number;
    max: number;
    /** 每次调用扫描/分配的元素量（可选）——用来抓「热路径上的 O(n) 全量扫描 + 临时对象」 */
    scanned: number;
}

/** 一条 AI 可直接执行的诊断结论。 */
export interface Finding {
    /** 规则 id，稳定不变，便于 AI 去重与查历史 */
    rule: string;
    severity: 'critical' | 'warn' | 'info';
    /** 一句话说清「哪里坏了」 */
    symptom: string;
    /** 支撑数字（AI 判断可信度用；空说明该规则未采到样） */
    evidence: Record<string, number | string>;
    /** 该去看哪个文件哪一行 */
    where: string;
    /** 怎么修（写成祈使句，AI 照做） */
    fix: string;
    /** 怎么验收 */
    verify: string;
}

const MB = 1024 * 1024;

export class PerfDoctor {
    private static instance: PerfDoctor | null = null;
    public static getInstance(): PerfDoctor {
        if (!PerfDoctor.instance) PerfDoctor.instance = new PerfDoctor();
        return PerfDoctor.instance;
    }

    private caches: CacheProbe[] = [];
    private hots = new Map<string, HotSample & { where: string }>();
    /** 堆采样滚动窗口（MB） */
    private heapSamples: number[] = [];
    /** 与 heapSamples 一一对应的采样时刻（performance.now），用于把 GC 回落和长任务对上 */
    private heapAt: number[] = [];
    private heapTimer: ReturnType<typeof setInterval> | null = null;

    // ── 登记 ────────────────────────────────────────────────
    public registerCache(p: CacheProbe): void {
        this.caches = this.caches.filter(c => c.name !== p.name);
        this.caches.push(p);
    }

    /** 手动上报一次调用耗时；scanned = 本次扫描/分配的元素数（抓全量扫描用） */
    public note(name: string, ms: number, where = '', scanned = 0): void {
        let s = this.hots.get(name);
        if (!s) { s = { n: 0, total: 0, max: 0, scanned: 0, where }; this.hots.set(name, s); }
        s.n++; s.total += ms; s.scanned += scanned;
        if (ms > s.max) s.max = ms;
        if (where && !s.where) s.where = where;
    }

    /** 包一层计时（返回值透传） */
    public measure<T>(name: string, fn: () => T, where = '', scanned = 0): T {
        const t = performance.now();
        try { return fn(); } finally { this.note(name, performance.now() - t, where, scanned); }
    }

    /**
     * 清零采样（保留缓存登记）。
     * AI 标准工作流：`perfDoctor.reset()` → 复现卡顿 → `perfDoctor.dump()`，
     * 这样 hotspots 里只有本次复现的数据，不掺历史噪声。
     */
    public reset(): void {
        this.hots.clear();
        this.heapSamples.length = 0;
        this.heapAt.length = 0;
        // 🔴 [2026-08-31 修工具自身缺陷] 长任务和帧间隔**也必须清**。
        //    漏了它们，「reset → 复现 → dump」这个工作流对**最重要的两个指标**失效：
        //    读到的永远是开机以来的累计，分不清「现在还在卡」和「开机时卡过」。
        this.longTasks.length = 0;
        this.frameGaps.length = 0;
        this.lastFrameAt = 0;
        this.loaf = { n: 0, totalMs: 0, scriptMs: 0, preRenderScriptMs: 0, renderMs: 0, styleLayoutMs: 0, forcedLayoutMs: 0 };
        this.loafScripts.clear();
        this.frameJs.length = 0;
        this.jsAcc = 0;
        this.rafByName.clear();
    }

    /** 开始堆采样（DEV 自动调用一次即可） */
    public startHeapWatch(intervalMs = 2000): void {
        if (this.heapTimer) return;
        this.heapTimer = setInterval(() => {
            const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
            if (!m) return;
            this.heapSamples.push(m.usedJSHeapSize / MB);
            this.heapAt.push(performance.now());
            if (this.heapSamples.length > 900) { this.heapSamples.shift(); this.heapAt.shift(); }
        }, intervalMs);
    }

    // ── 帧观测：真实 fps 与帧间空档 ──────────────────────────
    /**
     * 🔴 [2026-08-31] 本轮最大的教训：**子系统计时全部正常，游戏照样卡**。
     *    实测 combat/combatUI/camera 各段都 ≈0ms，而真实 fps 只有 23 —— 时间花在
     *    **帧与帧之间**（GC 停顿、别的 rAF 循环、浏览器合成），任何「子系统内部计时器」
     *    都测不到它。必须独立跑一条 rAF 量真实帧间隔。
     */
    private frameGaps: number[] = [];
    private lastFrameAt = 0;
    private frameTimer = 0;
    private longTasks: { at: number; ms: number }[] = [];

    public startFrameWatch(): void {
        if (this.frameTimer) return;
        const loop = () => {
            const now = performance.now();
            if (this.lastFrameAt > 0) {
                this.frameGaps.push(now - this.lastFrameAt);
                if (this.frameGaps.length > 1800) this.frameGaps.shift();
            }
            if (this.lastFrameAt > 0) {
                this.frameJs.push(this.jsAcc);
                if (this.frameJs.length > 1800) this.frameJs.shift();
            }
            this.jsAcc = 0;
            this.lastFrameAt = now;
            this.frameTimer = requestAnimationFrame(loop);
        };
        this.frameTimer = requestAnimationFrame(loop);
        // 🔴 [2026-11-09] 不再常驻包 rAF/定时器：包了之后 LoAF 把所有回调都记成 PerfDoctor.ts（主人局落盘里
        //    长帧归因第一名变成 PerfDoctor 自己），且每个回调多两次计时。要量「每帧游戏 JS」时控制台手动开：
        //    perfDoctor.wrapJsEntryPoints()（开了之后 longFrames.按脚本 失真，二者别同时看）。

        // 长任务（>50ms 阻塞主线程）——GC 与同步大计算都会在这里现形
        try {
            const po = new PerformanceObserver((l) => {
                for (const e of l.getEntries()) {
                    this.longTasks.push({ at: Math.round(e.startTime), ms: Math.round(e.duration) });
                    if (this.longTasks.length > 600) this.longTasks.shift();
                }
            });
            po.observe({ entryTypes: ['longtask'] });
        } catch { /* 浏览器不支持就算了，不影响其余指标 */ }

        // 🔴 [2026-11-09] 长动画帧（LoAF）归因。longtask 只给「多长」不给「是谁」，
        //    主人局里 27.6s 长任务中有 10s+ 落在已登记热点之外，无头复现不了主人的负载。
        //    LoAF 由浏览器自己记：每个 >50ms 的帧拆成「脚本（带源文件/函数/触发者）」与
        //    「渲染段（样式·布局·绘制·分层）」，近乎零开销，常驻。
        try {
            const po2 = new PerformanceObserver((l) => {
                for (const e of l.getEntries() as unknown as LoafEntry[]) this.addLoaf(e);
            });
            po2.observe({ type: 'long-animation-frame', buffered: false } as PerformanceObserverInit);
        } catch { /* 老浏览器没有 LoAF */ }
    }

    // ── 每帧 JS 总耗时（2026-11-09，查「掉帧」用）────────────────
    /**
     * 🔴 主人说的「卡」是**掉帧**（30~40fps 持续），不是 >50ms 的停顿；LoAF 只收 >50ms 的帧，收不到。
     *    这里包住 rAF / setTimeout / setInterval 的回调，量出**每帧里全部游戏 JS 跑了多久**
     *    （含没登记热点的循环）。帧间隔减去它 ≈ 浏览器渲染（样式·布局·绘制·分层·提交）+ GC + 事件。
     *    ⚠️ Leaflet 在模块加载时就取走了原生 rAF，它自己的动画帧不在 JS 里；跟拍的 panBy 由
     *    GameAppLoop 调用，已算进来。鼠标/图片 onload 等事件回调也不在内（推流时基本无人操作）。
     */
    private frameJs: number[] = [];
    private jsAcc = 0;
    private rafByName = new Map<string, number>();
    private rafAnonSeq = 0;
    private jsWrapped = false;

    public wrapJsEntryPoints(): void {
        if (this.jsWrapped || typeof window === 'undefined') return;
        this.jsWrapped = true;
        const self = this;
        const ANON_SAMPLE = 32;
        const origRaf = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = function (cb: FrameRequestCallback): number {
            let label = cb.name || '';
            let scale = 1;
            if (!label) {
                // 匿名回调每次都是新函数，取栈太贵 → 每 32 次抽一次，按比例放大计入
                // 🔴 随机抽，不按序号：每帧固定注册 K 个匿名回调时「每第 32 次」会锁死在同一个回调上
                //    （11-09 主人局实测 GameAppLoop 被算成 2 倍，超过每帧 JS 总量）
                if (++self.rafAnonSeq && Math.random() < 1 / ANON_SAMPLE) {
                    const line = (new Error().stack || '').split('\n')[2] || '';
                    const m = line.match(/\/src\/[^?:)]+(?:\?[^:)]*)?:(\d+)/);
                    label = m ? m[0].replace(/\?[^:]*/, '') : '(anon)';
                    scale = ANON_SAMPLE;
                }
            }
            return origRaf((t: number) => {
                const s = performance.now();
                try { cb(t); } finally {
                    const d = performance.now() - s;
                    self.jsAcc += d;
                    if (label) self.rafByName.set(label, (self.rafByName.get(label) ?? 0) + d * scale);
                }
            });
        } as typeof window.requestAnimationFrame;
        const wrapTimer = (name: 'setTimeout' | 'setInterval') => {
            const orig = window[name].bind(window) as (h: TimerHandler, ms?: number, ...a: unknown[]) => number;
            (window as unknown as Record<string, unknown>)[name] = (h: TimerHandler, ms?: number, ...a: unknown[]) => {
                if (typeof h !== 'function') return orig(h, ms, ...a);
                const fn = h as (...x: unknown[]) => void;
                return orig((...x: unknown[]) => {
                    const s = performance.now();
                    try { fn(...x); } finally { self.jsAcc += performance.now() - s; }
                }, ms, ...a);
            };
        };
        wrapTimer('setTimeout');
        wrapTimer('setInterval');
    }

    private frameCostReport() {
        // 没开 wrapJsEntryPoints 时 jsAcc 恒为 0，算出来「游戏JS 0、全是渲染」是假数，会把人引向渲染侧
        if (!this.jsWrapped) return { 说明: '未开启：要量每帧游戏 JS 先在控制台跑 perfDoctor.wrapJsEntryPoints()，再复现后 dump（开启后 longFrames.按脚本 失真）' };
        const n = Math.min(this.frameGaps.length, this.frameJs.length);
        if (n < 30) return null;
        const gaps = this.frameGaps.slice(-n), js = this.frameJs.slice(-n);
        const summ = (pred: (g: number) => boolean) => {
            let c = 0, g = 0, j = 0;
            for (let i = 0; i < n; i++) if (pred(gaps[i])) { c++; g += gaps[i]; j += js[i]; }
            return c ? { 帧数: c, 平均帧间隔ms: +(g / c).toFixed(1), 其中游戏JSms: +(j / c).toFixed(1), 其余ms: +((g - j) / c).toFixed(1) } : null;
        };
        const totalJs = js.reduce((a, b) => a + b, 0);
        return {
            说明: '其余 = 帧间隔 − 游戏JS ≈ 浏览器渲染(样式/布局/绘制/分层/提交) + GC + 未包住的回调；掉帧帧里「其余」远大于 JS → 病在渲染侧',
            全部帧: summ(() => true),
            掉帧帧_间隔超20ms: summ((g) => g > 20),
            正常帧: summ((g) => g <= 20),
            rAF回调每帧ms: [...this.rafByName].sort((a, b) => b[1] - a[1]).slice(0, 15)
                .map(([k, v]) => ({ 回调: k, 每帧ms: +(v / n).toFixed(2) })),
            包住的JS占比: totalJs > 0 ? +(totalJs / gaps.reduce((a, b) => a + b, 0)).toFixed(3) : 0,
        };
    }

    private loaf = { n: 0, totalMs: 0, scriptMs: 0, preRenderScriptMs: 0, renderMs: 0, styleLayoutMs: 0, forcedLayoutMs: 0 };
    private loafScripts = new Map<string, { n: number; ms: number; max: number }>();

    private addLoaf(e: LoafEntry): void {
        const end = e.startTime + e.duration;
        const render = e.renderStart > 0 ? end - e.renderStart : 0;
        const styleLayout = e.styleAndLayoutStart > 0 ? end - e.styleAndLayoutStart : 0;
        let script = 0;
        for (const s of e.scripts ?? []) {
            script += s.duration;
            // rAF 回调落在渲染段里，只有渲染段之前的脚本才另算，免得重复扣
            if (!(e.renderStart > 0) || s.startTime < e.renderStart) this.loaf.preRenderScriptMs += s.duration;
            this.loaf.forcedLayoutMs += s.forcedStyleAndLayoutDuration ?? 0;
            const url = (s.sourceURL || '').replace(/^https?:\/\/[^/]+/, '').replace(/\?.*$/, '');
            const key = `${s.sourceFunctionName || '(anon)'} @ ${url || '?'} ← ${s.invoker || s.invokerType || '?'}`;
            const r = this.loafScripts.get(key) ?? { n: 0, ms: 0, max: 0 };
            r.n++; r.ms += s.duration; if (s.duration > r.max) r.max = s.duration;
            this.loafScripts.set(key, r);
        }
        if (this.loafScripts.size > 400) {
            // 只留耗时最多的 200 条，防长时间运行无限增长
            const keep = [...this.loafScripts].sort((a, b) => b[1].ms - a[1].ms).slice(0, 200);
            this.loafScripts = new Map(keep);
        }
        this.loaf.n++; this.loaf.totalMs += e.duration; this.loaf.scriptMs += script;
        this.loaf.renderMs += render; this.loaf.styleLayoutMs += styleLayout;
    }

    private loafReport() {
        const L = this.loaf;
        if (L.n === 0) return null;
        const r0 = (x: number) => Math.round(x);
        return {
            帧数: L.n,
            合计ms: r0(L.totalMs),
            脚本ms: r0(L.scriptMs),
            // 渲染段 = renderStart 到帧末：rAF 回调 + 样式 + 布局 + 绘制 + 分层(Layerize)
            渲染段ms: r0(L.renderMs),
            其中样式布局之后ms: r0(L.styleLayoutMs),
            脚本里强制同步布局ms: r0(L.forcedLayoutMs),
            // 既不是脚本也不在渲染段：GC、图片解码、浏览器内部任务
            未归因ms: r0(Math.max(0, L.totalMs - L.preRenderScriptMs - L.renderMs)),
            按脚本: [...this.loafScripts].sort((a, b) => b[1].ms - a[1].ms).slice(0, 25)
                .map(([k, v]) => ({ 脚本: k, 次数: v.n, 合计ms: r0(v.ms), 最长ms: r0(v.max) })),
        };
    }

    // ── 按画布归因：谁在每帧画东西 ────────────────────────────
    /**
     * 临时挂钩 Canvas 2D 的绘制方法，按**画布**统计调用次数与耗时，`ms` 毫秒后自动摘钩。
     *
     * 🔴 这是本轮唯一一次「一测就现形」的手段：它直接告诉你哪张画布在每秒烧多少毫秒，
     *    而不必先猜是哪个系统。挂钩本身有开销，所以**只按需短时开启**，不常驻。
     */
    public auditCanvas(ms = 3000): Promise<Record<string, { calls: number; ms: number }>> {
        const proto = CanvasRenderingContext2D.prototype as unknown as Record<string, (...a: unknown[]) => unknown>;
        const names = ['drawImage', 'clearRect', 'fillRect', 'stroke', 'fill', 'putImageData'];
        const stat: Record<string, { calls: number; ms: number }> = {};
        const origs = names.map((n) => proto[n]);
        const label = (ctx: CanvasRenderingContext2D) => {
            const c = ctx.canvas;
            return c.className || c.id || `匿名${c.width}x${c.height}`;
        };
        names.forEach((n, i) => {
            const orig = origs[i];
            proto[n] = function (this: CanvasRenderingContext2D, ...a: unknown[]) {
                const t = performance.now();
                const r = orig.apply(this, a);
                const k = label(this);
                const e = stat[k] || (stat[k] = { calls: 0, ms: 0 });
                e.calls++; e.ms += performance.now() - t;
                return r;
            };
        });
        return new Promise((resolve) => setTimeout(() => {
            names.forEach((n, i) => { proto[n] = origs[i]; });
            for (const k of Object.keys(stat)) stat[k].ms = +(stat[k].ms / (ms / 1000)).toFixed(2);  // → ms/秒
            resolve(stat);
        }, ms));
    }

    // ── 环境自检：数据到底可不可信 ────────────────────────────
    /**
     * 🔴 本轮白烧一小时的直接原因：浏览器面板隐藏时 Leaflet 视口是 **0×0**，
     *    按视口采样的图层只扫到极少格子，我拿这批垃圾数当「回归」追了四轮。
     *    从此每份报告都带这一段，读的人（或 AI）先看它决定信不信下面的数。
     */
    private env(): Record<string, unknown> {
        const g = (window as unknown as { game?: { map?: { getLeafletMap?: () => { getSize: () => { x: number; y: number } } } } }).game;
        let vw = -1, vh = -1;
        try { const sz = g?.map?.getLeafletMap?.().getSize(); if (sz) { vw = sz.x; vh = sz.y; } } catch { /* 没地图就算了 */ }
        const gaps = this.frameGaps;
        const rafAlive = gaps.length > 0 && (performance.now() - this.lastFrameAt) < 1000;
        return {
            mapViewport: vw >= 0 ? `${vw}x${vh}` : '未知',
            viewportUsable: vw > 0 && vh > 0,
            documentHidden: document.hidden,
            rafRunning: rafAlive,
            dataTrustworthy: vw > 0 && vh > 0 && rafAlive,
            警告: (vw === 0 || !rafAlive)
                ? '⚠️ 视口 0×0 或 rAF 未运行（浏览器面板隐藏）——本报告中所有按视口/按帧的数字都不可信，先让页面真正渲染一次再测。'
                : '',
        };
    }

    // ── 规则 ────────────────────────────────────────────────
    /** 堆占天花板比例超过此值 = 必然频繁 major GC，帧间空档就是它 */
    private static readonly HEAP_CRITICAL = 0.65;
    private static readonly HEAP_WARN = 0.45;
    /** 单次调用超过此毫秒数 = 一帧预算(16.7ms)的显著部分 */
    private static readonly HOT_CALL_WARN_MS = 8;
    /** 平均每次调用扫描元素数超过此值 = 热路径上的全量扫描 */
    private static readonly SCAN_WARN = 5000;
    /** 少于这么多次采样不判 critical（防把冷启动建缓存当成稳态热点） */
    private static readonly MIN_SAMPLES_FOR_CRITICAL = 20;

    private q(a: number[], p: number): number {
        if (!a.length) return 0;
        const s = [...a].sort((x, y) => x - y);
        return s[Math.min(s.length - 1, Math.floor(s.length * p))];
    }

    private buildFindings(): Finding[] {
        const out: Finding[] = [];
        const mem = (performance as unknown as { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory;

        // ── 规则 1：堆逼近天花板（2026-08-30 战术卡顿的真凶就是这条）──
        if (mem) {
            const limitMB = mem.jsHeapSizeLimit / MB;
            const peakMB = this.heapSamples.length ? Math.max(...this.heapSamples) : mem.usedJSHeapSize / MB;
            const ratio = peakMB / limitMB;
            if (ratio >= PerfDoctor.HEAP_WARN) {
                out.push({
                    rule: 'heap-near-ceiling',
                    severity: ratio >= PerfDoctor.HEAP_CRITICAL ? 'critical' : 'warn',
                    symptom: '堆占用逼近浏览器上限，major GC 频繁 → 帧与帧之间出现长空档。'
                        + '注意：此时各子系统自身的 step/render 计时可能完全正常，别据此判定「不卡」。',
                    evidence: {
                        heapPeakMB: +peakMB.toFixed(0),
                        heapLimitMB: +limitMB.toFixed(0),
                        ratio: +ratio.toFixed(2),
                        samples: this.heapSamples.length,
                    },
                    where: 'src/debug/PerfDoctor.ts (规则 heap-near-ceiling)',
                    fix: '先看本报告 caches 段里 limitKind 非 bytes 的项，把它们改成**按字节预算**淘汰；'
                        + '再检查是否有「同一份数据存了两份」（如解码位图 + 它自己的 data URL 字符串）。',
                    verify: '连开 8~10 次相关场景，堆峰值应稳定在上限的 1/3 以下。',
                });
            }
        }

        // ── 规则 1.5：真实卡顿在「帧与帧之间」（本轮最难找的一类）──
        const gaps = this.frameGaps;
        if (gaps.length >= 60) {
            const fps = 1000 / this.q(gaps, 0.5);
            const p90 = this.q(gaps, 0.9);
            const p99 = this.q(gaps, 0.99);
            const over50 = gaps.filter((g) => g > 50).length;
            // 已知热点每帧合计（把登记过的函数摊到每帧）
            let knownPerFrame = 0;
            for (const [, h] of this.hots) knownPerFrame += h.total / Math.max(1, h.n);
            const ltTotal = this.longTasks.reduce((a, b) => a + b.ms, 0);

            if (fps < 45 || p90 > 33) {
                out.push({
                    rule: 'frame-gap-dominant',
                    severity: fps < 30 ? 'critical' : 'warn',
                    symptom: `真实帧率中位 ${fps.toFixed(0)}fps（帧间 p90 ${p90.toFixed(0)}ms / p99 ${p99.toFixed(0)}ms），`
                        + `而已登记热点每帧合计只有 ${knownPerFrame.toFixed(2)}ms。`
                        + '差额在**帧与帧之间**：GC 停顿、别的 rAF 循环、浏览器合成。'
                        + '🔴 这类问题任何「子系统内部计时器」都测不到 —— 2026-08-31 实测各段全 ≈0ms、fps 却只有 23，'
                        + '就是栽在这里，别再拿「各段计时正常」当作不卡的证据。',
                    evidence: {
                        fpsP50: +fps.toFixed(1),
                        frameGapP90ms: +p90.toFixed(1),
                        frameGapP99ms: +p99.toFixed(1),
                        帧数: gaps.length,
                        超50ms帧数: over50,
                        已登记热点每帧ms: +knownPerFrame.toFixed(2),
                        长任务数: this.longTasks.length,
                        长任务合计ms: ltTotal,
                    },
                    where: 'src/debug/PerfDoctor.ts (规则 frame-gap-dominant)',
                    fix: '按顺序做三件事，别跳步：'
                        + '① 看本报告 heap 段 —— 堆逼近上限就是 GC，先按规则 heap-near-ceiling 修缓存；'
                        + '② 跑 `await perfDoctor.auditCanvas(3000)` —— 它按**画布**给出每秒耗时，'
                        + '直接指认是哪一层在烧，不必先猜是哪个系统；'
                        + '③ 页面里有多个独立 rAF 循环（主循环 / GlobalUnitRenderer / 各装饰层），'
                        + '检查它们在战术模式或视口 0×0 时有没有空转（应当直接 return）。',
                    verify: '再次 dump，fpsP50 应回到 55 以上、frameGapP90ms 降到 20 以内。',
                });
            }
        }

        // ── 规则 1.6：长任务（同步大计算/GC 把主线程整块占住）──
        if (this.longTasks.length > 0) {
            const worst = [...this.longTasks].sort((a, b) => b.ms - a.ms).slice(0, 5);
            const total = this.longTasks.reduce((a, b) => a + b.ms, 0);
            if (total > 300) {
                out.push({
                    rule: 'long-tasks',
                    severity: total > 3000 ? 'critical' : 'warn',
                    symptom: `主线程被 ${this.longTasks.length} 个长任务占住合计 ${total}ms（单个 >50ms 才算）。`
                        + '长任务期间画面完全不动，rAF 也排不上。',
                    evidence: { 个数: this.longTasks.length, 合计ms: total, 最长几个: worst.map((t) => t.ms).join('/') },
                    where: 'src/debug/PerfDoctor.ts (规则 long-tasks)',
                    fix: '长任务只有两种来源：**同步大计算**或 **GC**。先看 heap 段排除 GC；'
                        + '若不是 GC，用 auditCanvas + 已登记 hotspots 定位那段同步计算，把它分帧或加缓存。',
                    verify: '再次 dump，合计ms 应降到 300 以下。',
                });
            }
        }

        // ── 规则 1.7：GC 嫌疑（2026-09-03 战略行军「偶尔一顿」）──
        //    特征：主循环自己每帧只有几 ms、已登记热点全部很小，但帧间隔时不时 120~300ms；
        //    堆呈锯齿（涨到峰值 → 一次回落几十 MB），回落时刻与长任务对得上 = major GC。
        //    这种卡任何子系统计时器都测不到，只能靠「堆回落 × 长任务」配对。
        {
            const gc = this.gcStats();
            if (gc.drops >= 2 && (gc.matchedLongTasks >= 1 || gc.allocRateMBps >= 3)) {
                out.push({
                    rule: 'gc-suspect',
                    severity: gc.matchedLongTasks >= 2 ? 'critical' : 'warn',
                    symptom: `堆呈锯齿：${gc.drops} 次回落（平均每次 ${gc.avgDropMB}MB），分配速率约 ${gc.allocRateMBps}MB/s；`
                        + `其中 ${gc.matchedLongTasks} 次回落 ±2.5s 内有长任务。`
                        + '这是 major GC 的样子：主循环各段计时正常、帧却整块掉。',
                    evidence: { 回落次数: gc.drops, 平均回落MB: gc.avgDropMB, 分配速率MBps: gc.allocRateMBps,
                        与长任务配对次数: gc.matchedLongTasks, 堆p50MB: gc.p50MB, 堆峰MB: gc.peakMB },
                    where: 'src/debug/PerfDoctor.ts (规则 gc-suspect)',
                    fix: '找每秒分配几 MB 的那条路：① Chrome Performance 面板开 Memory 看分配采样（Allocation sampling），'
                        + '按函数排序取前 5；② 优先怀疑每帧 new 数组/对象/字符串的地方（.map/.filter/展开、模板字符串、toFixed、'
                        + 'Leaflet latLng/project 返回的新对象）；③ data URL 字符串缓存也在 JS 堆里，它们让每次 major GC 要扫的东西变多。'
                        + '把热路径改成对象池/复用数组，或把大字符串缓存换成 Blob/ImageBitmap（不在 JS 堆）。',
                    verify: '再次 dump，回落次数与配对次数应明显下降；长任务合计 ms 同步下降。',
                });
            }
        }

        // ── 规则 2：按条数限容（两轮卡顿的共同根因）──
        for (const c of this.caches) {
            let entries = 0, bytes = 0;
            try { entries = c.entries(); bytes = c.bytes(); } catch { continue; }
            const perEntryKB = entries > 0 ? bytes / entries / 1024 : 0;
            if (c.limitKind === 'count' || c.limitKind === 'none') {
                const projectedMB = c.limitKind === 'count' && c.limitValue
                    ? (c.limitValue * (bytes / Math.max(1, entries))) / MB
                    : Number.NaN;
                out.push({
                    rule: c.limitKind === 'none' ? 'cache-unbounded' : 'cache-count-limited',
                    severity: 'critical',
                    symptom: c.limitKind === 'none'
                        ? `缓存【${c.name}】没有上限。`
                        : `缓存【${c.name}】按**条数**限容。当资源尺寸方差大时（本项目 DE strip 从 0.04MB 到 101MB），`
                          + '条数上限等于没有上限——这正是 2026-08-30 堆撞 4096MB 的成因。',
                    evidence: {
                        entries,
                        currentMB: +(bytes / MB).toFixed(1),
                        perEntryKB: +perEntryKB.toFixed(0),
                        limitCount: c.limitValue ?? 'none',
                        projectedWorstCaseMB: Number.isNaN(projectedMB) ? '无上限' : +projectedMB.toFixed(0),
                    },
                    where: c.where,
                    fix: '改成按字节预算 FIFO/LRU 淘汰：维护 bytes 累加值，超预算就淘汰最旧的。'
                        + '⚠️ 图片是**异步解码**的，写入时 naturalWidth 常为 0，必须在 load 后补记差额，否则预算形同虚设。',
                    verify: '再次 dump，本项 limitKind 应为 bytes，且 currentMB 稳定在预算内。',
                });
            }
        }

        // ── 规则 2.5：缓存**抖动**（2026-08-31 新增）──
        //    背景：我把染色缓存预算 600→1600MB 后它照样顶满，一度以为「还在抖」。
        //    但顶满可能只是正常淘汰冷条目。加了 reAdds 计数才能判：
        //    重新加回来的条目占比高 = 真抖动，此时**加预算才有意义**；
        //    占比低 = 淘汰的都是冷数据，加预算只会白吃内存，该往别处查。
        for (const c of this.caches) {
            if (!c.churn) continue;
            let ch = { evicts: 0, reAdds: 0 };
            try { ch = c.churn(); } catch { continue; }
            if (ch.evicts < 50) continue;                     // 样本太少不下结论
            const ratio = ch.reAdds / Math.max(1, ch.evicts);
            if (ratio < 0.25) continue;                        // 淘汰的基本是冷数据 → 健康
            let entries = 0, bytes = 0;
            try { entries = c.entries(); bytes = c.bytes(); } catch { /* 探针不许抛 */ }
            out.push({
                rule: 'cache-thrashing',
                severity: ratio >= 0.5 ? 'critical' : 'warn',
                symptom: `缓存【${c.name}】在**抖动**：淘汰 ${ch.evicts} 条，其中 ${ch.reAdds} 条`
                    + `（${(ratio * 100).toFixed(0)}%）后来又被重新加了回来。`
                    + '这说明预算装不下**单次场景的工作集**，正在反复重建同一批数据 —— '
                    + '纯烧 CPU（重新解码/抠绿/染色），内存却一分没省。',
                evidence: {
                    evicts: ch.evicts, reAdds: ch.reAdds, reAddRatio: +ratio.toFixed(2),
                    entries, currentMB: +(bytes / MB).toFixed(1),
                    limitMB: c.limitValue ? +(c.limitValue / MB).toFixed(0) : '无',
                },
                where: c.where,
                fix: '两条路，**先判断是哪一种**：'
                    + '① 工作集本身合理但预算太小 → 把预算提到实测工作集的 1.5 倍以上（铁律 2）；'
                    + '② 工作集本身就异常膨胀（例如每个「贴图×势力色」组合都存一份全尺寸副本）'
                    + ' → 加预算是饮鸩止渴，要去减少**产生的条目种类**，或改存中间产物而非成品。'
                    + '判据：把预算翻倍后 reAddRatio 是否显著下降；不降就是 ②。',
                verify: '再次 dump，本项 reAddRatio 应 <0.25。',
            });
        }

        // ── 规则 3：热路径上的全量扫描（战略卡顿的真凶形态）──
        for (const [name, s] of this.hots) {
            const avg = s.total / Math.max(1, s.n);
            const avgScan = s.scanned / Math.max(1, s.n);
            // 🔴 样本太少不判 critical：很多函数**第一次调用要建缓存**（如 findNearestRoadEntry
            //    首调要为 1491 条边建几何缓存，实测 29~88ms，之后每次 0.2ms）。
            //    只有 1~2 次采样时把冷启动当成稳态，会把接手 AI 引去优化一个根本不热的地方。
            const enoughSamples = s.n >= PerfDoctor.MIN_SAMPLES_FOR_CRITICAL;
            if (avg >= PerfDoctor.HOT_CALL_WARN_MS || avgScan >= PerfDoctor.SCAN_WARN) {
                out.push({
                    rule: avgScan >= PerfDoctor.SCAN_WARN ? 'hot-path-full-scan' : 'hot-call-over-budget',
                    severity: (avg >= 16.7 && enoughSamples) ? 'critical' : 'warn',
                    symptom: `【${name}】单次 ${avg.toFixed(1)}ms（峰值 ${s.max.toFixed(1)}ms）`
                        + (avgScan >= 1 ? `，平均每次扫描 ${Math.round(avgScan)} 个元素` : '')
                        + '。若注释自称「冷路径」请勿轻信——2026-08-31 的 findNearestRoadEntry 就自称冷路径，'
                        + '实际每次行军重算都走（攻城结束军团停在攻城圈边=离路，而战斗 90% 是攻城）。',
                    evidence: {
                        calls: s.n,
                        coldStartSuspected: enoughSamples ? 'no' : `是（仅 ${s.n} 次采样，首调常含建缓存成本，请多跑一会儿再 dump）`,
                        avgMs: +avg.toFixed(2),
                        maxMs: +s.max.toFixed(1),
                        totalMs: +s.total.toFixed(0),
                        avgScannedPerCall: Math.round(avgScan),
                    },
                    where: s.where || '(未登记位置)',
                    fix: '① 把「每次调用现算」的派生数据缓存起来（几何/坐标数组随源数据变化才失效）；'
                        + '② 加空间剪枝（包围盒下界 ≥ 当前最优就跳过），把 O(全量) 降成 O(近邻)；'
                        + '③ 检查有没有 `.map()` 之类**每次调用都 new 一批临时对象**的写法，那同时也在喂 GC。',
                    verify: '再次 dump，本项 avgMs 应下降一个数量级；avgScannedPerCall 应显著变小。',
                });
            }
        }

        return out;
    }

    // ── 输出 ────────────────────────────────────────────────
    /** 生成结构化报告（给 AI 读；人读不友好是有意的） */
    /** 堆锯齿统计：相邻两次采样回落 ≥ DROP 视为一次 GC；回落时刻 ±2.5s 内有长任务算配对 */
    private gcStats(): { drops: number; avgDropMB: number; allocRateMBps: number; matchedLongTasks: number; p50MB: number; peakMB: number } {
        const DROP_MB = 40, WIN = 2500;
        const hs = this.heapSamples, at = this.heapAt;
        let drops = 0, dropSum = 0, matched = 0, riseSum = 0, riseMs = 0;
        const lts = this.longTasks;
        for (let i = 1; i < hs.length && i < at.length; i++) {
            const d = hs[i - 1] - hs[i];
            if (d >= DROP_MB) {
                drops++; dropSum += d;
                if (lts.some((t) => Math.abs(t.at - at[i]) <= WIN)) matched++;
            } else if (d < 0) {
                riseSum += -d; riseMs += at[i] - at[i - 1];
            }
        }
        return {
            drops,
            avgDropMB: drops ? +(dropSum / drops).toFixed(0) : 0,
            allocRateMBps: riseMs > 0 ? +(riseSum / (riseMs / 1000)).toFixed(1) : 0,
            matchedLongTasks: matched,
            p50MB: hs.length ? +this.q(hs, 0.5).toFixed(0) : 0,
            peakMB: hs.length ? +Math.max(...hs).toFixed(0) : 0,
        };
    }

    /**
     * DOM 计数：每个 Leaflet pane 挂了多少个子节点 + 全页元素总数。
     * 🔴 [2026-09-18] 加这一段是因为「每帧 layerize」这类卡顿 **JS 热点表根本查不出**
     *    （2026-09-08 据点 DOM 只增不删，每帧全量 layerize 10ms，就是靠 timeline trace 才抓到）。
     *    节点数是这类问题唯一的廉价证据，而且视口隐藏时也准。
     */
    private domCounts(): Record<string, unknown> {
        try {
            const panes: Record<string, number> = {};
            document.querySelectorAll('.leaflet-pane').forEach((el) => {
                const name = el.className.replace('leaflet-pane', '').replace('leaflet-', '').replace('-pane', '').trim() || '(root)';
                panes[name] = el.children.length;
            });
            return {
                total: document.getElementsByTagName('*').length,
                markers: document.querySelectorAll('.leaflet-marker-icon').length,
                tiles: document.querySelectorAll('.leaflet-tile').length,
                canvases: document.querySelectorAll('canvas').length,
                panes,
            };
        } catch { return {}; }
    }

    public report(context: Record<string, unknown> = {}, canvasAudit: Record<string, { calls: number; ms: number }> | null = null): Record<string, unknown> {
        const mem = (performance as unknown as { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
        const findings = this.buildFindings();
        return {
            schema: 'mapwar.perf-doctor/2',
            at: new Date().toISOString(),
            context,
            // 🔴 先读这一段再读别的：视口 0×0 / rAF 未运行时，下面按视口和按帧的数字全是垃圾。
            env: this.env(),
            frames: this.frameGaps.length >= 10 ? {
                fpsP50: +(1000 / this.q(this.frameGaps, 0.5)).toFixed(1),
                gapP50ms: +this.q(this.frameGaps, 0.5).toFixed(1),
                gapP90ms: +this.q(this.frameGaps, 0.9).toFixed(1),
                gapP99ms: +this.q(this.frameGaps, 0.99).toFixed(1),
                gapMaxMs: +Math.max(...this.frameGaps).toFixed(0),
                samples: this.frameGaps.length,
                over50msFrames: this.frameGaps.filter((g) => g > 50).length,
            } : null,
            longTasks: {
                count: this.longTasks.length,
                totalMs: this.longTasks.reduce((a, b) => a + b.ms, 0),
                worstMs: this.longTasks.length ? Math.max(...this.longTasks.map((t) => t.ms)) : 0,
            },
            // 长动画帧归因（2026-11-09）：卡顿时先读这一段，「按脚本」给出源文件与函数
            longFrames: this.loafReport(),
            // 每帧成本（2026-11-09）：「掉帧」先读这一段 —— 掉帧帧里游戏JS vs 其余（渲染侧）
            frameCost: this.frameCostReport(),
            heap: mem ? {
                usedMB: +(mem.usedJSHeapSize / MB).toFixed(0),
                limitMB: +(mem.jsHeapSizeLimit / MB).toFixed(0),
                peakMB: this.heapSamples.length ? +Math.max(...this.heapSamples).toFixed(0) : null,
                p50MB: this.heapSamples.length ? +this.q(this.heapSamples, 0.5).toFixed(0) : null,
                gc: this.gcStats(),
            } : null,
            caches: this.caches.map(c => {
                let entries = 0, bytes = 0;
                try { entries = c.entries(); bytes = c.bytes(); } catch { /* 探针自身不许抛 */ }
                return {
                    name: c.name, where: c.where, entries,
                    MB: +(bytes / MB).toFixed(1),
                    perEntryKB: entries ? +(bytes / entries / 1024).toFixed(0) : 0,
                    limitKind: c.limitKind, limitValue: c.limitValue ?? null,
                    churn: (() => { try { return c.churn?.() ?? null; } catch { return null; } })(),
                };
            }).sort((a, b) => b.MB - a.MB),
            /** 🔴 按**画布**归因（ms/秒）：hotspots 全小、帧间隙却很大时，真凶通常在这里 */
            canvasAudit: canvasAudit
                ? Object.entries(canvasAudit)
                    .map(([name, v]) => ({ name, callsPerSec: v.calls, msPerSec: v.ms }))
                    .sort((a, b) => b.msPerSec - a.msPerSec)
                    .slice(0, 12)
                : null,
            dom: this.domCounts(),
            hotspots: [...this.hots.entries()].map(([name, s]) => ({
                name, where: s.where, calls: s.n,
                avgMs: +(s.total / Math.max(1, s.n)).toFixed(3),
                maxMs: +s.max.toFixed(1),
                totalMs: +s.total.toFixed(0),
                avgScannedPerCall: Math.round(s.scanned / Math.max(1, s.n)),
            })).sort((a, b) => b.totalMs - a.totalMs),
            findings,
            /** 给接手 AI 的方法论：这些是**已经踩过的坑**，别重走 */
            aiGuide: {
                workflow: [
                    '0) **先看 env.dataTrustworthy**：false 就别读下面任何数字 —— 视口 0×0 / rAF 没跑时全是垃圾。',
                    '   （2026-08-31 我拿 0×0 视口的数当「植被回归」追了四轮、白烧一小时。）',
                    '⭐ 卡顿排查主线：frames.fpsP50 低但 hotspots 都很小 → 看 findings 里的 frame-gap-dominant，',
                    '   然后 `await perfDoctor.auditCanvas(3000)` 按**画布**归因，它会直接指出是哪一层在烧。',
                    '1) perfDoctor.reset()  2) 复现卡顿（进战斗/跑战略）  3) perfDoctor.dump()',
                    '报告落在 scratch/perf_doctor_latest.json，历史追加在 scratch/perf_doctor_log.jsonl。',
                    '游戏里 Shift+F3 等价于 dump()（F3 是给人看的实时面板，两者不同）。',
                    '⚠️ 战术演出（scene13）激活时战略层整体冻结，AI/军团相关 hotspots 采不到样 —— 那是设计，不是探针坏了。',
                ],
                doc: 'docs/03-runtime/perf-doctor.md —— 完整用法、规则表、历史根因清单都在这里，先读它。',
                readFirst: [
                    '先看 findings；它已按规则给出定位与修法。hotspots/caches 是原始证据。',
                    'findings 为空不等于不卡：可能是探针没登记。检查 caches 是否覆盖了所有图片/位图缓存。',
                ],
                deadEnds: [
                    '🔴🔴 **最重要的一条**：别用 performance.memory / heap 判断「内存有没有问题」。',
                    '   **已解码的图片位图不在 JS 堆里**，heap 完全看不到它。2026-08-31 实测：',
                    '   heap 只报 702MB（上限 4096，看着很健康），而 unitSpriteCache 实占 **12961MB**。',
                    '   → 判断图片内存**只看本报告 caches 段的 MB**，那是逐张 w×h×4 实算的；heap 段只反映 JS 对象。',
                    '❌ 别先怀疑寻路算法：实测 Dijkstra 缓存命中率 99%、单次 0.9ms，不是瓶颈。',
                    '❌ 别先怀疑 13 的 step/render：实测中位 2.4ms + 2.3ms，占 60fps 预算不到 30%。',
                    '❌ 别信注释里的「冷路径」「一张约 64KB」这类估算——两次都被证伪（实测差 26 倍）。',
                    '❌ 别把「子系统计时都正常」读成「不卡」：GC 停顿发生在**帧与帧之间**，任何子系统计时器都测不到它。',
                ],
                measuringTips: [
                    '浏览器面板隐藏时 rAF 不触发，帧率测不了、演出推不动；此时用 setInterval 手动驱动 gameLoop 仍可测逻辑成本。',
                    '定位行为树热点：递归包 aiController.behaviorTree 每个节点的 tick 计时，36 个节点一次包完。',
                    '算某场素材内存：遍历 scene13War.bank 累加 naturalWidth*naturalHeight*4，再加 src 里 data: URL 的 length*2。',
                    '⚠️ 逐像素读的 canvas 必须 getContext("2d",{willReadFrequently:true})；主渲染 canvas 反而不能加。',
                    '⚠️ 新建缓存时预算别卡在稳态工作集上；但**反过来不成立**：',
                    '   看到某缓存「占用顶在预算上」，**不能**据此断定它在抖动、抬预算就能变快。',
                    '   判抖动的唯一依据是本报告 caches[].churn.reAdds（被淘汰后又加回来的条数）。',
                    '   2026-08-31 血训：我拿「顶死在 599.6/600MB」当抖动证据，把四个缓存预算翻倍；',
                    '   事后加计数器实测 reAdds 全是 0，从来没抖过 —— 抬预算对帧率毫无帮助，',
                    '   只把解码位图从 1.7GB 堆到 3.7GB。当天真正治好卡顿的是**开机改按需加载**。',
                    '⚠️ 加淘汰之前先确认「淘汰掉的东西能不能自动回来」：没有按需重载就淘汰 = 内容永久消失。',
                    '   2026-08-31 兵种贴图是先补了 ensureUnitTypeLoading 按需加载，才敢开淘汰的。',
                    '⚠️ **别为了省事在开机把资源全预载一遍**。2026-08-31 实测：开机全量解码 322 个兵种',
                    '   （每个都要抠绿），其中 144 个装完就被淘汰、全程一次没用过（evicts:144/reAdds:0）。',
                    '   改成只预载兜底两种、其余按需：开机长任务 600 次/160 秒 → 39 次/7.1 秒，最长 4804ms → 1066ms。',
                    '⚠️ 页面里有**多个独立 rAF 循环**（GameAppLoop / GlobalUnitRenderer / 植被·动物·商队·资源点·海面生物各层），',
                    '   任何一个空转都会吃掉帧预算。查它们在 scene13 激活或视口 0×0 时有没有直接 return。',
                    '⚠️ 给缓存加容量限制时必问两句：淘汰策略会不会饿死当前工作集（FIFO 几乎总会，用 LRU）？',
                    '   缓存里会不会存「还没解码完的图」、调用方检查了吗？（2026-08-31 军团士兵消失就栽在这两条）',
                ],
                thresholds: {
                    heapWarnRatio: PerfDoctor.HEAP_WARN,
                    heapCriticalRatio: PerfDoctor.HEAP_CRITICAL,
                    hotCallWarnMs: PerfDoctor.HOT_CALL_WARN_MS,
                    scanWarnPerCall: PerfDoctor.SCAN_WARN,
                },
            },
        };
    }

    /** 落盘到 scratch/perf_doctor_latest.json（DEV 中间件），并把 JSON 复制一份到控制台变量 */
    public async dump(context: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
        /* 🔴 [2026-09-18 主人「直接修复，你再等什么呢」] 帧率低时**自动**跑一次画布归因。
         * 以前这一步要人在控制台手敲 `await perfDoctor.auditCanvas(3000)`，接手 AI 拿不到，
         * 每份报告都停在「差额 54ms 不知道在哪」。现在 fps<30 就自己采 1.5 秒写进报告。
         * 只在低帧率时开（包装 ctx 方法本身有开销），流畅时一分钱不花。 */
        let canvasAudit: Record<string, { calls: number; ms: number }> | null = null;
        try {
            const gaps = this.frameGaps;
            const fpsLow = gaps.length >= 10 && 1000 / this.q(gaps, 0.5) < 30;
            const rafAlive = gaps.length > 0 && performance.now() - this.lastFrameAt < 1000;
            if (fpsLow && rafAlive) canvasAudit = await this.auditCanvas(1500);
        } catch { /* 探针自身不许抛 */ }
        const rep = this.report(context, canvasAudit);
        (window as unknown as { __perfDoctorLast?: unknown }).__perfDoctorLast = rep;
        try {
            await fetch('/api/perf-doctor', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(rep),
            });
            console.log('[PerfDoctor] 已落盘 scratch/perf_doctor_latest.json；findings =', (rep.findings as Finding[]).length);
        } catch (e) {
            console.warn('[PerfDoctor] 落盘失败（非 DEV？），报告仍在 window.__perfDoctorLast', e);
        }
        return rep;
    }
}

export const perfDoctor = PerfDoctor.getInstance();

// 挂到 window 供控制台/接手 AI 直接调用：`perfDoctor.dump()` / `perfDoctor.report()`
if (typeof window !== 'undefined') {
    (window as unknown as { perfDoctor?: PerfDoctor }).perfDoctor = perfDoctor;
    if (import.meta.env?.DEV) {
        perfDoctor.startHeapWatch();
        // 🔴 帧观测必须常驻：卡顿发生时才想起来开就已经错过了。
        //    它自己只是一条 rAF + 一个数组 push，开销可忽略。
        perfDoctor.startFrameWatch();
    }
}

/** Long Animation Frames API 条目（lib.dom 尚未收录） */
interface LoafScript {
    startTime: number; duration: number; forcedStyleAndLayoutDuration?: number;
    sourceURL?: string; sourceFunctionName?: string; invoker?: string; invokerType?: string;
}
interface LoafEntry {
    startTime: number; duration: number; renderStart: number; styleAndLayoutStart: number;
    scripts?: LoafScript[];
}
