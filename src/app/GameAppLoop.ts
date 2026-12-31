import L from 'leaflet';
import { GameTime } from './GameTime';
import { PerformanceMonitor } from '../debug/PerformanceMonitor';
import { perfDoctor } from '../debug/PerfDoctor';
import { marchStutterProbe } from '../debug/MarchStutterProbe';
import { labelJitterProbe } from '../debug/LabelJitterProbe';
import { CityAssetManager } from '../assets/CityAssetManager';
import { GameConfig } from '../config/GameConfig';
import { resolveFactionCulture66 } from '../systems/CultureRegion';
import { getGlobalUnitRenderer } from '../map/UnitRenderer';
import { tickWorldSim } from '../data/chronicle/ChronicleWorldSim';
import { getGameMode } from '../data/generalOnStage';
import { JoinLegionZoom, marchPace } from './JoinLegionZoom';
import type { GameApp } from './GameApp';


/** 跟随镜头：小于此距离视为已对准，不再 setView（避免静止时微抖） */
const FOLLOW_RECENTER_DEADZONE_M = 120;
/** 距离过大（切换跟随目标等）时直接吸附，不做插值 */
const FOLLOW_SNAP_DISTANCE_M = 12000;
/**
 * 每帧向目标追近的比例（指数平滑；越大跟得越紧，越小越柔）。
 * ⚠️ 历史注释里「0.22 滞后太大、拐弯时冲过头再退回来」是 **dt 归一化之前** 的结论：
 *    那时系数被当成每帧固定值，长帧追过头、短帧追不动，才会来回荡。现在 k 按真实帧长换算，
 *    小系数只是更柔，不会冲过头 —— 别拿那句旧话当作「不能调小」的依据。
 *
 * 🔴 [2026-09-15 修「战略地图玩家移动时画面发抖」] 这个基准值是**按 60fps 一帧**定的，
 *    **不能直接当每帧系数用**，必须经 `followLerpFactor(dt)` 按真实帧长换算 —— 见下。
 *
 * 🔴 [2026-09-16] 「镜头逐帧步长 sd 大（mean 2.17 / sd 2.15px）＝抖」是**错判**，已实测证伪，别再照它改这个值。
 *    稳态下镜头速度必然等于目标速度，每帧位移 = v × dt —— dt 抖多少，步长就抖多少，
 *    这是数学必然，跟 k 无关。实测把 k 调到 0.13 跑同一探针：步长 sd 不降反升（3.50，因为那一跑
 *    dt 更散），而主角屏幕偏移从 mean 1.07/0.40·sd 0.39/0.54px 恶化到 mean -4.4/-4.9·sd 4.1/4.4px
 *    （滞后随速度漂移）。结论：k=0.5 保留；真正要量的是**每毫秒位移的稳定性**和 dt 本身。
 */
const FOLLOW_LERP_BASE_PER_FRAME = 0.5;
/** `FOLLOW_LERP_BASE_PER_FRAME` 对应的参考帧长（60fps 一帧，毫秒） */
const FOLLOW_LERP_REF_FRAME_MS = 1000 / 60;

/**
 * 🔴 [2026-09-15 修「战略地图玩家移动时画面发抖」] 帧率无关的指数平滑系数。
 *
 * **病灶**：原来每帧一律用固定的 0.5 去追目标。指数平滑的语义是「每单位时间衰减固定比例」，
 * 把它当成「每帧固定比例」，追赶速度就直接与帧长成反比 —— 帧长抖多少，镜头追赶量就抖多少。
 *
 * 实测（无头 Chrome，玩家行军 240 帧，scratch/probe_camera_jitter.mjs）：
 *   帧间隔 zoom8 p50=29ms/max=145ms、zoom9 p50=16.5ms/max=192ms —— 最长帧是最短帧的 12 倍。
 *   镜头本身单向平移（零位移帧 0%、方向反转 0~1 次 / 238），**但主角相对镜头中心的屏幕偏移**
 *   zoom8 sd=1.15/1.25px 峰峰 6.4/6.5px、方向反转 41%/44%；
 *   zoom9 sd=1.33/1.46px 峰峰 8.5/8.5px、方向反转 39%/53%。
 *   = 主角在屏幕上以 ±4px 幅度、每两帧换一次方向来回摆 —— 盯着主角看就是「地图在抖」。
 *   zoom9 比 zoom8 更晃：250m/px 下同样航速的像素速度快一倍，抖出来的绝对位移随之翻倍。
 *
 * **解法**（指数平滑的标准写法）：把「每参考帧衰减 (1-k)」换算到真实帧长：
 *   k(dt) = 1 - (1 - k_ref) ^ (dt / refFrame)
 * dt = refFrame 时精确退化为原来的 0.5，行为不变；长帧追得多、短帧追得少，追赶**速度**恒定。
 *
 * 模拟对比（scratch/sim_camera_jitter_causes.mjs，用实测帧间隔分布跑 5000 帧）：
 *   现状（固定 lerp + 整像素）  偏移 sd 1.05px 峰峰 8.74px
 *   仅本修（dt 归一化）         偏移 sd 0.43px 峰峰 2.66px   ← 抖幅降到 ~1/3
 *   再叠分数平移（未做）        偏移 sd 0.25px 峰峰 1.12px
 *
 * dt 上游已由 `clampFrameDelta` 夹到 (0, 0.1]s，这里再夹一次只为防御直接调用。
 */
function followLerpFactor(deltaSeconds: number): number {
    const dtMs = Math.min(100, Math.max(1, deltaSeconds * 1000));
    return 1 - Math.pow(1 - FOLLOW_LERP_BASE_PER_FRAME, dtMs / FOLLOW_LERP_REF_FRAME_MS);
}

/**
 * 🔴 [2026-08-31 修「zoom9 行军跟拍一顿一顿」] 跟拍平移的**亚像素残差**。
 *
 * Leaflet 的 `panBy` 把偏移**取整到整像素，小数部分直接丢弃**。实测（zoom9，每帧固定偏移）：
 *   请求 0.20px/帧 → 实际 0，30 帧共走 **0** 像素（应走 6）
 *   请求 0.35px/帧 → 实际 0，30 帧共走 **0** 像素（应走 10.5）
 *   请求 0.49px/帧 → 实际 0，30 帧共走 **0** 像素（应走 14.7）
 *   请求 0.80px/帧 → 实际 1，30 帧走 30（应 24，多跑 25%）
 *
 * 跟拍是指数平滑（`FOLLOW_LERP_FACTOR`），镜头越接近军团、每帧像素增量越小；
 * 一旦低于 0.5px，panBy **什么都不做**，镜头彻底冻住，直到军团漂远到增量过半像素
 * 才猛跳一整格 —— 这就是「行军一顿一顿」。
 * zoom9 尤其明显：1px ≈ 250m，要动镜头得军团偏离中心 **570m 以上**，
 * 而行军是慢慢挪的，大部分帧镜头都是静止的。zoom10（125m/px）像素增量翻倍就跟得上。
 *
 * 当时的解法是「把丢掉的小数攒到下一帧」，只把整数部分交给 panBy。
 *
 * 🔴 [2026-10-27 修「战略地图玩家移动时轻微晃动」] 残差累积只保证了**平均速度**对，
 *    镜头仍是整像素一格一格走，而主角位置是连续的 —— 主角相对屏幕中心就在 ±1px 里来回摆。
 *    实测（scratch/probe_camera_jitter.mjs，zoom9 玩家行军 240 帧）：
 *      主角屏幕偏移 X sd 0.41 / Y sd 0.71px，峰峰约 2px，**逐帧方向反转 X 163 / Y 146 次（共 238）**
 *      —— 七成的帧主角都在换方向晃，镜头步长是 1,2,1,2… 交替。
 *    叠加原因：指数平滑本身的滞后量随帧长变（长帧滞后大、短帧滞后小），也会让主角前后摆。
 *    现在两处一起改：
 *      ① 平移不再取整（`panByThrottledMoveEnd` 走 `_rawPanBy`），镜头与主角同为连续坐标；
 *      ② 跟拍改成「刚性跟随 + 平滑收拢」：镜头先照搬目标本帧的位移，再按 k 收拢遗留偏移
 *         （见 followPanStep）。偏移只会单调衰减，不再随帧长忽大忽小。
 *    停稳（目标不动且进死区）时把地图层对齐回整像素，免得底图长期停在半像素上发虚。
 */
const followPanState = { lastTarget: null as L.Point | null, lastZoom: NaN, settled: false };
let lastFollowPanArmyId: string | null = null;
const joinLegionZoom = new JoinLegionZoom();
/** 本帧战斗场景生命周期（battleScene.tick）是否已经跑过（见 tickGameAppFrame 末尾的兜底） */
let battleSceneTickedThisFrame = false;

function resetFollowPanState(): void {
    followPanState.lastTarget = null;
    followPanState.lastZoom = NaN;
    followPanState.settled = false;
}
/** 目标单帧位移小于这个（像素）算「没动」：只有没动时死区才生效，否则行进中会反复进出死区一停一走 */
const FOLLOW_STILL_EPS_PX = 0.01;
/** 目标单帧位移超过这个（像素）当作瞬移（入伍贴军团等），不照搬，交给平滑收拢 */
const FOLLOW_JUMP_PX = 48;

/**
 * 🔴 [2026-09-20 修「行军过程中持续有延迟感」] 跟拍平移的 `moveend` **节流**。
 *
 * 病灶（实测，不是推测）：跟拍靠每帧 `panBy` 推镜头，而 Leaflet 的 `panBy` 每调一次就
 * 完整 fire 一轮 `movestart` / `move` / `moveend`。`moveend` 的语义是「移动结束了」，
 * 挂在它上面的监听器（整屏瓦片预取、各图层按视口刷新…）全都是按「这事很少发生」写的，
 * 结果在行军期间**每秒被触发 38 次**。
 *
 * 实测（`scratch/audit_moveend.mjs`，zoom8 行军 20 秒 / 931 帧）：
 *   movestart 758 次 · move 758 次 · moveend 758 次  —— 81% 的帧都在 fire 一整轮；
 *   moveend 监听器 15 个 × 758 次 = **11370 次调用 / 794ms / 20s ≈ 4% CPU**，
 *   且全部集中在移动期间 —— 正是主人报的「一移动就顿、停下就好」。
 *
 * ⚠️ 不能直接吞掉 moveend：Leaflet 自己的 GridLayer 也听它来拉瓦片，全吞会让长途行军
 *    期间底图永远不加载（连续行军时「停下」这个时刻根本不到来）。所以是**节流**不是**屏蔽**：
 *    移动期间按 `MOVEEND_THROTTLE_MS` 放行（38 次/秒 → 10 次/秒），并在平移停下后
 *    用 trailing 补发一次，保证「最终状态」一定被下游看到。
 *
 * `move` 事件照常逐帧 fire —— 画布层（syncCanvas / onCanvasFollow）靠它按帧对齐位置，吞了会错位。
 * 回归脚本：`node scratch/audit_moveend.mjs`（需先起 dev server）。
 */
const MOVEEND_THROTTLE_MS = 100;
/**
 * 🔴 位移闸门：距上次放行的 moveend 已累计平移这么多像素，就**立刻放行**，不等时间片。
 *
 * 理由（实测，见 `scratch/audit_tile_during_march.mjs` 的 A/B）：纯时间节流在**高速行军**
 * 时会让底图跟不上 —— 对照组（每帧 moveend）「最长零新瓦片间隔」194ms，纯时间节流版
 * 恶化到 **2804ms**，加载率<60% 的采样也从 5/84 翻倍到 10/83。
 * 瓦片是**按距离**失效的，不是按时间，所以闸门也该按距离开。
 * 取 128px = 半块瓦片（Leaflet 瓦片 256px）：镜头挪过半块就该让下游重新算视口。
 * 慢速漂移时这个闸门不会触发，仍由时间节流省下 CPU。
 */
const MOVEEND_DISTANCE_PX = 128;
let lastMoveEndFiredAt = 0;
/** 距上次放行 moveend 以来累计的平移像素（曼哈顿距离，够用且不必开方） */
let panPxSinceMoveEnd = 0;
let moveEndTrailingTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * DEV 专用：等同 `map.fire('move')`（Leaflet 1.9 Events.fire 同序、同 event 结构、同 once 处理），
 * 只是逐个监听器计时记进 PerfDoctor，查「掉帧时主循环里没登记的 JS 在哪」（2026-11-09）。
 */
/** 匿名监听器认不出是谁：取源码开头几十字当名字（按函数缓存，只算一次） */
const anonLabels = new WeakMap<object, string>();
function anonLabel(fn: (...a: never[]) => unknown): string {
    let s = anonLabels.get(fn);
    if (!s) {
        s = '(anon)' + Function.prototype.toString.call(fn).replace(/\s+/g, ' ').slice(0, 90);
        anonLabels.set(fn, s);
    }
    return s;
}

function fireMoveTimed(map: L.Map, type: 'move' | 'moveend' = 'move'): void {
    type Lsn = { fn: (e: unknown) => void; ctx?: unknown; once?: boolean };
    const m = map as unknown as { _events?: Record<string, Lsn[]>; _firingCount?: number; off(t: string, f: unknown, c?: unknown): unknown };
    const listeners = m._events?.[type];
    if (!listeners || listeners.length === 0) return;
    const event = { type, target: map, sourceTarget: map };
    m._firingCount = (m._firingCount ?? 0) + 1;
    try {
        for (let i = 0, len = listeners.length; i < len; i++) {
            const l = listeners[i];
            if (!l) continue;
            const fn = l.fn;
            if (l.once) m.off(type, fn, l.ctx);
            const s = performance.now();
            fn.call(l.ctx || map, event);
            const d = performance.now() - s;
            const ctxName = (l.ctx as { constructor?: { name?: string } } | undefined)?.constructor?.name;
            // ZoomPerfProbe 会把 zoom/moveend 监听器包一层：认名字时剥开看原函数
            const real = (fn as unknown as { __zpOrig?: (e: unknown) => void }).__zpOrig ?? fn;
            const label = `${ctxName && ctxName !== 'Object' ? ctxName + '.' : ''}${real.name || anonLabel(real)}`;
            perfDoctor.note(`${type}监听:${label}`, d, `Leaflet map.on('${type}')`);
        }
    } finally {
        m._firingCount--;
    }
}

/** 按亚像素平移（不取整，见 followPanState 的说明），并把逐帧 moveend 收敛成「节流 + 停稳补发」。
 *  🔴 [2026-11-16] 海战场面的镜头也走这一个（逐帧 moveend 会让「停稳才补画」的地图层永远不刷新）。 */
export function panByThrottledMoveEnd(map: L.Map, pt: L.Point): void {
    const now = performance.now();
    // DEV A/B 量具：`__moveEndNoThrottle = true` 退回改前行为（每帧都 fire moveend），
    // 用于同一次运行内对照（惯例同 TileDecoder.__tileDecodeNoBudget）。
    // 回归脚本：scratch/audit_tile_during_march.mjs 用它跑对照组。
    panPxSinceMoveEnd += Math.abs(pt.x) + Math.abs(pt.y);
    const due = (import.meta.env.DEV
        && (window as unknown as { __moveEndNoThrottle?: boolean }).__moveEndNoThrottle)
        || now - lastMoveEndFiredAt >= MOVEEND_THROTTLE_MS
        || panPxSinceMoveEnd >= MOVEEND_DISTANCE_PX;   // 高速行军：挪够半块瓦片立刻放行

    type Firer = { fire: (type: string, data?: unknown, propagate?: boolean) => unknown };
    const anyMap = map as unknown as Firer;
    const origFire = anyMap.fire;
    let swallowed = false;

    if (!due) {
        anyMap.fire = function (this: Firer, type: string, data?: unknown, propagate?: boolean) {
            if (type === 'moveend') { swallowed = true; return this; }
            return origFire.call(this, type, data, propagate);
        };
    }
    try {
        if (map.getSize().contains(pt)) {
            // 等同 panBy({animate:false}) 的非动画分支，只是不把 offset 取整
            map.fire('movestart');
            (map as unknown as { _rawPanBy(offset: L.Point): void })._rawPanBy(pt);
            if (import.meta.env.DEV) {
                // [2026-11-09 查掉帧] 主人真机：掉帧帧里游戏 JS 20~36ms/帧，几乎全在主循环里却不在已登记热点 →
                //   怀疑每帧 move 的监听器。逐个计时（与 Leaflet fire 同序同参），moveend 整体计时。
                const t0 = performance.now();
                fireMoveTimed(map);
                const t1 = performance.now();
                // 到点：逐个监听器计时发 moveend；未到点：仍须走 map.fire 让吞 moveend 的替身置 swallowed，
                //   下面的 trailing 补发全靠它（漏了 → 镜头停稳后下游拿不到最终视口）
                if (due) fireMoveTimed(map, 'moveend');
                else map.fire('moveend');
                perfDoctor.note('跟拍:move 监听器合计', t1 - t0, 'src/app/GameAppLoop.ts:panByThrottledMoveEnd');
                if (due) perfDoctor.note('跟拍:moveend 监听器合计', performance.now() - t1, 'src/app/GameAppLoop.ts:panByThrottledMoveEnd');
            } else {
                map.fire('move').fire('moveend');
            }
        } else {
            map.panBy(pt, { animate: false });   // 超过一屏：交给 Leaflet 走 _resetView
        }
    } finally {
        anyMap.fire = origFire;
    }
    if (due) {
        lastMoveEndFiredAt = now;
        panPxSinceMoveEnd = 0;
        // 🔴 本帧真发了一次 moveend，它已经带着最新视口到达下游 —— 之前被吞的那些所排的
        //    trailing 就失效了，必须撤掉。不撤的话 100ms 后会再空放一次（下游按「移动结束」
        //    重跑一轮瓦片预取 / 图层刷新，约 2~3ms 白烧）。
        if (moveEndTrailingTimer !== null) { clearTimeout(moveEndTrailingTimer); moveEndTrailingTimer = null; }
    }

    // trailing：镜头停稳后一定补发一次，保证下游拿到最终视口（瓦片预取、图层刷新都依赖它）
    if (swallowed) {
        if (moveEndTrailingTimer !== null) clearTimeout(moveEndTrailingTimer);
        moveEndTrailingTimer = setTimeout(() => {
            moveEndTrailingTimer = null;
            lastMoveEndFiredAt = performance.now();
            panPxSinceMoveEnd = 0;
            map.fire('moveend');
        }, MOVEEND_THROTTLE_MS);
    }
}

/** 地图层停在半像素上时对齐回整像素（底图不发虚）；已对齐则什么都不做。 */
function snapMapPaneToWholePixel(map: L.Map): void {
    const pos = (map as unknown as { _getMapPanePos(): L.Point })._getMapPanePos();
    const fx = pos.x - Math.round(pos.x);
    const fy = pos.y - Math.round(pos.y);
    if (Math.abs(fx) < 1e-3 && Math.abs(fy) < 1e-3) return;
    panByThrottledMoveEnd(map, L.point(fx, fy));
}

/**
 * 跟拍一帧（死区 / 吸附 / 刚性跟随 + 平滑收拢），战略地图主路与战败停留两处共用。
 * 收拢：镜头先照搬目标本帧位移，再把上一帧遗留的偏移按 k 收掉 —— 偏移只单调衰减（见 followPanState）。
 */
function followPanStep(map: L.Map, target: L.LatLng, deltaTime: number): void {
    const zoom = map.getZoom();
    const center = map.getCenter();
    const dist = center.distanceTo(target);
    if (dist >= FOLLOW_SNAP_DISTANCE_M) {
        resetFollowPanState();   // 吸附后上一帧目标作废
        map.setView(target, zoom, { animate: false });
        return;
    }
    const centerPx = map.project(center, zoom);
    const targetPx = map.project(target, zoom);
    const prev = followPanState.lastZoom === zoom ? followPanState.lastTarget : null;
    if (followPanState.lastZoom !== zoom) followPanState.settled = false;
    followPanState.lastTarget = targetPx;
    followPanState.lastZoom = zoom;

    let mx = prev ? targetPx.x - prev.x : 0;
    let my = prev ? targetPx.y - prev.y : 0;
    if (Math.abs(mx) + Math.abs(my) > FOLLOW_JUMP_PX) { mx = 0; my = 0; }
    const still = Math.abs(mx) + Math.abs(my) <= FOLLOW_STILL_EPS_PX;
    // 🔴 [2026-11-09 主人报「人物静止时，所有据点名字轻微上下颤抖」] 停稳后「对齐整像素」与「平滑收拢」互相打架：
    //    死区 120m 在 zoom9 只有约 0.4~0.5px，而对齐整像素最多把镜头挪开 0.7px —— 一对齐就又出了死区，
    //    下一帧收拢挪回小数像素、进死区，再下一帧又对齐……地图层逐帧在「整像素 ↔ 小数像素」之间来回，
    //    上面所有据点名字跟着贴相邻像素行，看起来就是轻微上下抖。
    //    主人局落盘（LabelJitterProbe，dpr 1.5）：地图层 [2468,-13855] ↔ [2467.771,-13854.982] 逐帧交替。
    //    修法：对齐后记「已停稳」。停稳期间只要目标没动、偏移没超过「死区 + 1px」（对齐最多带来 0.71px）就一动不动；
    //    目标一动或偏移变大立刻解除，行进中的跟拍手感不变。
    if (!still) {
        followPanState.settled = false;
    } else if (followPanState.settled
        && !(import.meta.env.DEV && (window as unknown as { __followNoSettle?: boolean }).__followNoSettle)) {
        const offPx = Math.hypot(targetPx.x - centerPx.x, targetPx.y - centerPx.y);
        const deadPx = dist > 1e-6 && offPx > 1e-6 ? FOLLOW_RECENTER_DEADZONE_M * offPx / dist : 0;
        if (offPx <= deadPx + 1) return;
        followPanState.settled = false;
    }
    if (still && dist <= FOLLOW_RECENTER_DEADZONE_M) {
        snapMapPaneToWholePixel(map);
        followPanState.settled = true;
        return;
    }
    // 上一帧遗留偏移 = 当前偏移 − 目标本帧位移
    const k = followLerpFactor(deltaTime);
    const sx = mx + (targetPx.x - centerPx.x - mx) * k;
    const sy = my + (targetPx.y - centerPx.y - my) * k;
    // 位移太小就别平移 —— 省掉一次 pane transform + move 事件广播
    if (Math.abs(sx) < 1e-3 && Math.abs(sy) < 1e-3) return;
    panByThrottledMoveEnd(map, L.point(sx, sy));
}
/**
 * 🔴 [2026-09-05 修「人物移动一顿一顿」] 单帧时间步：**下限 0、上限 0.1**。
 *
 * 修前只有上限（`Math.min(rawDelta, 0.1)`），负 delta 会原样传下去，而负 delta 在移动代码里
 * 一律等于「这一段推进整个丢掉」（`moveDist = speed * dt` 为负 → `while (remainingDist > 0)`
 * 一次都不进；13 的 `m.x += dx * spd * dt` 更糟，直接**倒退**）。
 *
 * 负 delta 从哪来（实测，不是推测）：后台心跳 `setupGameAppBackgroundHeartbeat` 与 rAF 主循环
 * **各自**用 `performance.now()` / rAF timestamp 去减同一个 `app.lastFrameTime` 并覆写它。
 * rAF 的 timestamp 是「本帧开始时刻」，在回调真正执行之前就已确定；心跳若在这中间插了一拍，
 * 它写入的是**更晚**的 now，随后执行的 rAF 帧拿旧 timestamp 一减就是负数。
 *
 * 实测（无头 Chrome 11fps，探针挂在 Army.update 上）：
 *   修前 80 个更新帧里 **60 帧 delta 为负、位移被整段丢弃**，只有 20 帧在动，
 *   均速只剩设计值的 30% —— 观感就是主人报的「一顿一顿」；修后零位移帧 0/50、速度比 ≈ 1.0。
 * 心跳阈值同步放宽（见 GameAppBootUtils.BACKGROUND_TICK_THRESHOLD_MS），从根上少触发这种交替。
 * 回归脚本：`node scratch/probe_player_move.mjs`（需先起 dev server）。
 */
function clampFrameDelta(rawDelta: number): number {
    if (!Number.isFinite(rawDelta) || rawDelta <= 0) return 0;
    return Math.min(rawDelta, 0.1);
}

/**
 * [2026-09-05 玩家] 跟随目标解析：玩家单骑不在 LegionManager 里，id 命中玩家就返回玩家本体，
 * 否则按军团查。跟拍和音效都走这一个入口。
 */
function resolveFollowTarget(app: GameApp, id: string) {
    const hero = app.playerHero;
    if (hero && hero.id === id) return hero.army;
    return app.historicalEventManager?.getLegionManager()?.getLegionById(id);
}
/**
 * 战略层整体快慢（战术层走真实秒，不受影响）。玩家面板 10× 加速照旧（2026-10-02 主人令）。
 * 乱斗里推近以后按级别放慢，见 marchPace：放慢的是整个战略世界，补给、年月、别家军团一起慢，谁快谁慢不变；
 * 镜头没跟着谁、自己拖着看也一样慢，只有跟着的人马在打仗、休整时照常，免得干等。历史模式的行军要配合日历和念稿，不放慢。
 * 商队、商船、走兽、云团不走这里，各自按同一个 marchPace 放慢；飞鸟各级屏幕上本来就一样快。
 */
function strategicSpeed(app: GameApp): number {
    const speed = app.timeSystem.getSpeed();
    if (speed !== 1 || getGameMode() !== 'melee') return speed;
    const followedId = app.cameraFollowUI?.getFollowedArmyId();
    const army = followedId ? resolveFollowTarget(app, followedId) : null;
    return army && (!army.isMarching() || army.getIsInCombat()) ? speed : marchPace(app.map.getLeafletMap().getZoom());
}
/** 跟随中重复插队旗号优先（毫秒），避免每帧 setView 刷屏 */
const FOLLOW_FLAG_PRIORITY_INTERVAL_MS = 600;
let lastFollowFlagPriorityKick = 0;
let lastHostLegionId: string | null = null;
/** 玩家投奔的军团正在交战：与随军援军赶到同一条路，按现有兵力判要不要进战术模式 */
function enterBattleOfNewHost(app: GameApp): void {
    const hostId = app.playerHero?.getHostLegionId() ?? null;
    if (hostId === lastHostLegionId) return;
    lastHostLegionId = hostId;
    const field = hostId ? app.combatSystem?.getActiveBattleFields().find((bf) => bf.hasUnit(hostId)) : undefined;
    const attacker = field?.getAttackerUnits().find((u) => u.id === hostId);
    const unit = attacker ?? field?.getDefenderUnits().find((u) => u.id === hostId);
    if (field && unit) app.combatSystem?.onRegionalBattleReinforcement?.(field, unit, !!attacker);
}

let lastBgmFactionId: string | null | undefined = undefined;
let lastBgmHostLegionId: string | null | undefined = undefined;

/**
 * 🔴 [2026-09-27 主人定]「军团只有移动的时候才播放移动音效」。
 * `Army.isMarching()` 只表示「有行军任务」——排队、被挡、驻足、暂停时位置不动它照样答 true，行军音就一直响。
 * 这里按**真实位移**判：每 MOVE_SFX_SAMPLE_MS 采一次位置，位移 ≥ MOVE_SFX_EPS_DEG 才算在走；
 * 停下后留 MOVE_SFX_GRACE_MS 余量再关，免得采样边界上一开一关。
 */
const MOVE_SFX_SAMPLE_MS = 250;
const MOVE_SFX_EPS_DEG = 0.0005;   // ≈55 米
const MOVE_SFX_GRACE_MS = 400;
const moveSfxState = { armyId: null as string | null, lat: NaN, lng: NaN, sampledAt: 0, lastMovedAt: 0 };

function isFollowedArmyActuallyMoving(armyId: string | null, pos: { lat: number; lng: number } | null | undefined): boolean {
    const now = performance.now();
    if (!armyId || !pos || !Number.isFinite(pos.lat) || !Number.isFinite(pos.lng)) {
        moveSfxState.armyId = null;
        return false;
    }
    if (moveSfxState.armyId !== armyId) {
        moveSfxState.armyId = armyId;
        moveSfxState.lat = pos.lat;
        moveSfxState.lng = pos.lng;
        moveSfxState.sampledAt = now;
        moveSfxState.lastMovedAt = 0;
        return false;
    }
    if (now - moveSfxState.sampledAt >= MOVE_SFX_SAMPLE_MS) {
        const d = Math.hypot(pos.lat - moveSfxState.lat, pos.lng - moveSfxState.lng);
        if (d >= MOVE_SFX_EPS_DEG) moveSfxState.lastMovedAt = now;
        moveSfxState.lat = pos.lat;
        moveSfxState.lng = pos.lng;
        moveSfxState.sampledAt = now;
    }
    return moveSfxState.lastMovedAt > 0 && now - moveSfxState.lastMovedAt <= MOVE_SFX_SAMPLE_MS + MOVE_SFX_GRACE_MS;
}

/**
 * 跟拍军团的行军 / 战斗循环音同步。
 * 🔴 [2026-09-27 主人报「停下也有行军音效」] 原先只在 rAF 主循环里调：窗口被遮挡 / 切到 OBS / 最小化时
 *    rAF 被节流、推演只走后台心跳 `tickGameLogicOnly`，军团停了却没人通知音频，行军音一直响（实测：停下 35 秒调用 0 次）。
 *    现在两条路都调这一个函数。
 */
function syncFollowedLegionAudioFor(app: GameApp): void {
    if (!app.audioManager) return;
    const followedId = app.cameraFollowUI?.getFollowedArmyId() ?? null;
    const followedArmy = followedId && app.historicalEventManager?.getLegionManager()
        ? resolveFollowTarget(app, followedId) : null;
    if (!followedId || !followedArmy) {
        isFollowedArmyActuallyMoving(null, null);
        app.audioManager.syncFollowedLegionAudio({ armyId: null, marching: false, inCombat: false });
        return;
    }
    const alive = !followedArmy.isDestroyed;
    app.audioManager.syncFollowedLegionAudio({
        armyId: alive ? followedId : null,
        // 有行军任务 且 真的在位移，才放行军音
        marching: (followedArmy.isMarching?.() ?? false)
            && isFollowedArmyActuallyMoving(alive ? followedId : null, followedArmy.getPosition?.()),
        inCombat: followedArmy.getIsInCombat?.() ?? false,
        isCavalry: followedArmy.isCavalryArmy?.() ?? false,
        isNaval: followedArmy.isOnSea ?? false,
        // 🔴 [2026-09-11 主人定] 跟拍对象 = 玩家本人（乱入者独骑）→ 播「玩家骑马」行军音。
        //    随军时 getFollowedArmyId 报的是所在军团 id，这里自然为 false，仍播军团那两条行军音。
        isPlayer: !!(app.playerHero && followedArmy === app.playerHero.army),
    });
}

/**
 * 单帧主循环（日历 / 事件 / 战斗 / AI / 招募 / 战斗 UI / 跟随镜头）。
 * 从 GameApp 抽出以便第二期继续拆分启动与编辑器绑定。
 */
/**
 * 仅推进游戏逻辑，不排队下一帧 rAF。
 * 供后台心跳调用：rAF 被节流/停止时（切 tab、最小化、窗口被遮挡）持续推进推演。
 * 不在此处调 requestAnimationFrame，避免 tab 恢复时积压回调爆发。
 */
export function tickGameLogicOnly(app: GameApp, timestamp: number): void {
    const rawDelta = (timestamp - app.lastFrameTime) / 1000;
    const deltaTime = clampFrameDelta(rawDelta);
    // 🔴 时间戳只许前进：心跳与 rAF 交替时，rAF 的 timestamp 可能早于心跳刚写入的 lastFrameTime，
    //    直接覆盖会让下一拍再算出一个负 delta（见 clampFrameDelta）。
    if (timestamp > app.lastFrameTime) app.lastFrameTime = timestamp;
    try {
        // 🔴 [2026-09-27] 后台心跳也要同步跟拍军团的行军音（见 syncFollowedLegionAudioFor），
        //    否则切后台 / 被遮挡时军团停了行军音还在响。
        syncFollowedLegionAudioFor(app);
        if (app.timeSystem.isGamePaused() || !app.cityManager) {
            // 🔴 [2026-08-10 修死锁] 战术层期间 timeSystem 是暂停的，但战斗必须继续推进。
            // 漏了这一条的后果：标签页不可见（切窗口/切 OBS/最小化）→ rAF 被节流 → 主循环
            // 走到这条后台心跳 → 直接 return → 战斗 elapsed 永远不涨 → 战斗永远打不完 →
            // 场景不退出 → 暂停不解除 → **整个世界永久卡死**，且 ReloadGate 因场景激活还
            // 挡着热更新，刷都刷不回来。实测采样：elapsed 十次全是 0。
            if (app.cityManager && app.battleScene?.isStrategyPausedByScene() && !app.combatUI?.isCorrectorOpen()) {
                if (app.battleScene.isTacticalPaused()) {
                    // 暂停只停推演：缩放/拖动改了镜头参数，仍要重绘到画面
                    app.scene13War?.renderPaused?.();
                } else {
                    const sceneDelta = deltaTime * GameConfig.COMBAT.SCENE13_TIME_SCALE;
                    app.combatSystem?.update(sceneDelta, app.battleScene.getFollowUnitId());
                    // [2026-08-11 13 v2] 后台心跳同样驱动出兵口互攻演出（否则切后台演出停摆，
                    // 胜负推不出、场景不退出——与「战术层后台死锁」同族问题）
                    app.scene13War?.tick(sceneDelta);
                    app.navalWar?.tick(sceneDelta);   // [2026-11-16] 海战场面（舰队对舰队）同样推进
                }
                // 🔴 [2026-09-23 修「战术结束后，无法退回到战略模式」] 场景生命周期（残局待命到期 → exit 回战略地图）
                //    原先只在 rAF 主循环里跑；窗口被遮挡 / 最小化 / 切走时只剩这条心跳，
                //    战斗打完了却永远没人调 battleScene.tick → 停在最后一帧、暂停不解除。实测手动补一次 tick 即正常退出。
                app.battleScene?.tick();
            }
            return;
        }
        const gameDelta = deltaTime * strategicSpeed(app);
        app.timeSystem.update(gameDelta);
        app.cityManager.updateYear(app.timeSystem.getYear());
        // [2026-09-03 查行军卡] 这条后台心跳路径此前**一个探针都没有**。
        //   窗口被遮挡/最小化/切到 OBS 时 rAF 被节流，推演全走这里 —— 也就是说
        //   直播常态很可能就在这条路上，测不到等于白测。与 tickGameAppFrame 同名同源。
        const dev = import.meta.env.DEV;
        if (app.historicalEventManager) {
            if (dev) {
                perfDoctor.measure('LegionManager.update(行军)',
                    () => app.historicalEventManager!.updateLegions(gameDelta),
                    'src/legion/LegionManager.ts:update');
            } else {
                app.historicalEventManager.updateLegions(gameDelta);
            }
            app.historicalEventManager.updateEvents(gameDelta);
            // [2026-09-05 玩家] 单骑行军 / 入伍贴军团（大战略未暂停才动；13 期间冻结）
            tickWorldSim();
            app.playerHero?.update(gameDelta);
            // 🔴 [2026-11-10 主人定] 关闭历史模式马匹生老病死（探马长寿编年史模式不再触发马匹老死/生小马干扰）
            app.playerHero?.horses.tick(false);
            // [2026-09-05 玩家] 任务跟踪：目标据点易主 → 判成功；军团覆灭 → 判失败
            app.playerQuests?.tick();
            enterBattleOfNewHost(app);
        }
        if (app.combatSystem) {
            if (dev) {
                perfDoctor.measure('CombatSystem.update(战斗)',
                    () => app.combatSystem!.update(gameDelta), 'src/combat/CombatSystem.ts:update');
            } else {
                app.combatSystem.update(gameDelta);
            }
        }
        // 🔴 [2026-09-14 主人定]「以后没有剧本了，就是乱斗模式中加战场玩法。」
        //    原先这里有个剧本模式闸（剧本跑时停 AI 与募兵），剧本已整套删除，故恒定跑。
        if (app.aiController) {
            if (dev) {
                perfDoctor.measure('AIController.update', () => app.aiController!.update(),
                    'src/ai/AIController.ts:update');
            } else {
                app.aiController.update();
            }
        }
        if (app.recruitmentSystem) {
            if (dev) {
                perfDoctor.measure('RecruitmentSystem.update(募兵)',
                    () => app.recruitmentSystem!.update(gameDelta),
                    'src/systems/RecruitmentSystem.ts:update');
            } else {
                app.recruitmentSystem.update(gameDelta);
            }
        }
    } catch (error) {
        console.error('❌ Background Tick Error:', error);
    }
}

/**
 * 🔴 [2026-11-08 减负：战略地图移动时风扇狂转] 主循环最短帧间隔（毫秒）。
 * 高刷屏上 rAF 每秒回调 120~165 次，主循环（推演 + 跟拍 + 兵模层重画）原来每次都跑满。
 * 间隔不足 9.5ms 的那一拍直接跳过 → 120Hz 屏跑 60 帧、144Hz 屏跑 72 帧、165Hz 屏约 82 帧，
 * 每一帧间隔都相等（隔一拍跑一拍），不会像硬封 60 帧那样忽快忽慢；60/75/90/100Hz 屏不受影响。
 * 推演全按 deltaTime 走，跳过的时长并入下一帧，游戏速度不变。
 */
const MAIN_LOOP_MIN_FRAME_MS = 9.5;

export function tickGameAppFrame(app: GameApp, timestamp: number): void {
    const sinceLast = timestamp - app.lastFrameTime;
    if (sinceLast > 0 && sinceLast < MAIN_LOOP_MIN_FRAME_MS) {
        app.animationFrameId = requestAnimationFrame((t) => app.gameLoop(t));
        return;
    }
    battleSceneTickedThisFrame = false;
    const rawDelta = (timestamp - app.lastFrameTime) / 1000;
    const deltaTime = clampFrameDelta(rawDelta);
    if (timestamp > app.lastFrameTime) app.lastFrameTime = timestamp;

    const perfMonitor = PerformanceMonitor.getInstance();
    perfMonitor.beginFrame();

    try {
        const isPaused = app.timeSystem.isGamePaused();

        if (!isPaused && app.cityManager) {
            const gameDelta = deltaTime * strategicSpeed(app);

            perfMonitor.startTimer('calendar');
            const _tA = performance.now();
            app.timeSystem.update(gameDelta);
            const _tB = performance.now();
            app.cityManager.updateYear(app.timeSystem.getYear());
            const _tC = performance.now();
            if (_tB - _tA >= 0.5) perfMonitor.noteAsyncWork('timeUpdate', _tB - _tA);
            if (_tC - _tB >= 0.5) perfMonitor.noteAsyncWork('cityUpdateYear', _tC - _tB);
            perfMonitor.endTimer('calendar');

            if (app.historicalEventManager) {
                perfMonitor.startTimer('legion');
                // [2026-09-03 查行军卡] 军团行军单帧成本 —— 主人报「行军还是卡」，
                //   而此前 PerfDoctor 只测了 AI，行军与绘制两段全是黑的。
                if (import.meta.env.DEV) {
                    perfDoctor.measure('LegionManager.update(行军)',
                        () => app.historicalEventManager!.updateLegions(gameDelta),
                        'src/legion/LegionManager.ts:update');
                } else {
                    app.historicalEventManager.updateLegions(gameDelta);
                }
                perfMonitor.endTimer('legion');
                perfMonitor.startTimer('historicalEvent');
                app.historicalEventManager.updateEvents(gameDelta);
            // [2026-09-05 玩家] 单骑行军 / 入伍贴军团（大战略未暂停才动；13 期间冻结）
            tickWorldSim();
            app.playerHero?.update(gameDelta);
            // 🔴 [2026-11-10 主人定] 关闭历史模式马匹生老病死（探马长寿编年史模式不再触发马匹老死/生小马干扰）
            app.playerHero?.horses.tick(false);
            // [2026-09-05 玩家] 任务跟踪：目标据点易主 → 判成功；军团覆灭 → 判失败
            app.playerQuests?.tick();
            enterBattleOfNewHost(app);
                perfMonitor.endTimer('historicalEvent');
            }

            if (app.combatSystem) {
                perfMonitor.startTimer('combat');
                if (import.meta.env.DEV) {
                    perfDoctor.measure('CombatSystem.update(战斗)',
                        () => app.combatSystem!.update(gameDelta),
                        'src/combat/CombatSystem.ts:update');
                } else {
                    app.combatSystem.update(gameDelta);
                }
                perfMonitor.endTimer('combat');
            }

            perfMonitor.startTimer('ai');
            if (app.aiController) {
                // [2026-08-31] PerfDoctor 采样：AI 一帧的总成本。
                //   2026-08-31 实测修前 p90 89ms / p99 339ms（五帧一爆预算），根因在
                //   RoadRegistry.findNearestRoadEntry；修后 p90 1.0ms。两条曲线要一起看。
                if (import.meta.env.DEV) {
                    perfDoctor.measure('AIController.update', () => app.aiController!.update(),
                        'src/ai/AIController.ts:update');
                } else {
                    app.aiController.update();
                }
            }
            perfMonitor.endTimer('ai');

            perfMonitor.startTimer('recruitment');
            if (app.recruitmentSystem) {
                if (import.meta.env.DEV) {
                    perfDoctor.measure('RecruitmentSystem.update', () => app.recruitmentSystem!.update(gameDelta),
                        'src/ai/RecruitmentSystem.ts:update');
                } else {
                    app.recruitmentSystem.update(gameDelta);
                }
            }
            perfMonitor.endTimer('recruitment');
        } else if (app.battleScene?.isStrategyPausedByScene() && !app.combatUI?.isCorrectorOpen()) {
            // ── [2026-08-10 13 独立时钟] 战术层：大地图停着，只有镜头里这场战斗在跑 ──
            // 停的：年历、城池纪年、历史事件、AI 决策、募兵、军团行军（大战略整体冻结）
            // 跑的：只有被跟拍的那一场战斗（军团行军不再放行，见下）
            // [2026-08-16 主人定·含援军] 军团行军一并冻结：进 13 时开战圈（0.35°）内援军
            //   已全部编入（GameAppCombatHooks「开战时编入的援军就是全部、不会有中途加入」），
            //   13 期间放行行军只会让全图无关军团偷跑一整场仗的时间——走到目标城因 AI 冻结傻等、
            //   途中撞敌因其他战斗冻结傻站。彻底定格 = 大战略 100% 冻结、时钟不再割裂。
            // 战术层走**真实秒**，不乘游戏倍速：开 4x 倍速时战术演出也按正常速度播放。
            perfMonitor.startTimer('combat');
            if (app.battleScene.isTacticalPaused()) {
                // 暂停只停推演：缩放/拖动改了镜头参数，仍要重绘到画面
                app.scene13War?.renderPaused?.();
            } else {
                const sceneDelta = deltaTime * GameConfig.COMBAT.SCENE13_TIME_SCALE;
                if (app.combatSystem) {
                    app.combatSystem.update(sceneDelta, app.battleScene.getFollowUnitId());
                }
                // [2026-08-11 13 v2] 出兵口互攻演出推进（引擎已冻结，胜负由演出判负写回）
                app.scene13War?.tick(sceneDelta);
                app.navalWar?.tick(sceneDelta);   // [2026-11-16] 海战场面（舰队对舰队）同样推进
            }
            perfMonitor.endTimer('combat');
        }

        if (app.combatUI) {
            perfMonitor.startTimer('combatUI');
            app.combatUI.update(1);
            perfMonitor.endTimer('combatUI');

            // 每帧检查：跟随军团在战斗中但 UI 未显示 → 补弹
            if (!app.combatUI.isBattleVisible() && !app.scene13War?.isActive?.()) {
                const followedId = app.cameraFollowUI?.getFollowedArmyId();
                if (followedId && app.combatSystem) {
                    // 查区域战
                    for (const bf of app.combatSystem.getActiveBattleFields()) {
                        if (bf.isOver || !bf.hasParticipant(followedId)) continue;
                        const attackers = bf.getAttackerUnits();
                        const defenders = bf.getDefenderUnits();
                        if (attackers.length === 0 || defenders.length === 0) continue;
                        try {
                            app.combatUI.showRegional(
                                attackers, defenders, undefined, undefined,
                                bf.customTitle ?? (bf.type === 'siege' ? (bf.siegeCityId ? `${app.cityManager.getCity(bf.siegeCityId)?.name ?? ''} 攻防战` : '攻城战') : `${app.cityManager.getFactionName(bf.getAttackerFactionId())} 大战 ${app.cityManager.getFactionName(bf.getDefenderFactionId())}`),
                                '', false, bf.targetDuration, 1, bf,
                            );
                        } catch (e) { /* ignore */ }
                        break;
                    }
                    // 查 1v1 战斗
                    if (!app.combatUI.isBattleVisible() && !app.scene13War?.isActive?.()) {
                        for (const battle of app.combatSystem.getActiveBattles()) {
                            if (battle.isOver) continue;
                            if (battle.attacker.id !== followedId && battle.defender.id !== followedId) continue;
                            try { app.combatUI.show(battle); } catch (e) { /* ignore */ }
                            break;
                        }
                    }
                }
            }
        }

        if (app.cameraFollowUI) {
            perfMonitor.startTimer('camera');
            const legionManager = app.historicalEventManager?.getLegionManager();
            const followedId = app.cameraFollowUI.getFollowedArmyId();
            if (followedId !== lastFollowPanArmyId) {
                resetFollowPanState();
                lastFollowPanArmyId = followedId;
            }
            // 独立战斗画布激活时冻结战略地图跟拍。
            const sceneActive = !!app.battleScene?.isActive();
            if (followedId && legionManager) {
                const lMap = app.map.getLeafletMap();
                const followedArmy = resolveFollowTarget(app, followedId);

                app.garrisonCityZoom?.tick(followedArmy, !!sceneActive);

                if (!sceneActive) {
                    if (!app.autoFollowEnabled) {
                        resetFollowPanState();
                    } else {
                        app.cameraFollowUI.tickFollowCamera(
                        (id) => resolveFollowTarget(app, id),
                        (pos) => {
                            // 攻城、接战时军团会走近城墙或对手，镜头跟着画面上的军团，高缩放级别下才不会走出画面
                            const drawnId = app.playerHero?.id === followedId ? app.playerHero.getHostLegionId() : followedId;
                            const at = (drawnId ? getGlobalUnitRenderer()?.getFollowPosition(drawnId, pos) : null) ?? pos;
                            const target = L.latLng(at.lat, at.lng);
                            const currentZoom = lMap.getZoom();
                            const center = lMap.getCenter();
                            const dist = center.distanceTo(target);
                            // [2026-09-03] 行军顿挫探针 —— 🔴 必须放在三条分支**之前**（死区 return / 吸附 setView
                            //   走不到 followPanStep 的平移，而它们恰恰最像「一顿一顿」）。
                            // 🔴 修：探针原先只挂在下面「战斗画布激活」的 else 分支，战略地图正常跟拍这条主路
                            //   从没调过它，所以 scratch/stuck_legion_log.jsonl 一条都没有。
                            if (import.meta.env.DEV) {
                                const fa = legionManager.getLegionById(followedId);
                                if (fa) {
                                    marchStutterProbe.sample(
                                        followedId, fa.name,
                                        lMap.project(target, currentZoom),
                                        lMap.project(center, currentZoom),
                                        {
                                            lat: +pos.lat.toFixed(4), lng: +pos.lng.toFixed(4),
                                            onSea: !!(fa as any).isOnSea, zoom: currentZoom,
                                            branch: dist <= FOLLOW_RECENTER_DEADZONE_M ? 'deadzone'
                                                : dist >= FOLLOW_SNAP_DISTANCE_M ? 'snap' : 'lerp',
                                            site: 'main',
                                            gapM: Math.round(dist),
                                            countCities: (deg: number) => legionManager.getSpatialRegistry()
                                                .getCitiesInRadius(pos.lat, pos.lng, deg).length,
                                        },
                                    );
                                }
                            }
                            // [2026-08-28 修卡顿] 像素级平移替代 setView：setView 每帧触发 Leaflet _resetView
                            // （全量重定位领土 SVG + 据点 DOM + 河流 path）；平移只 transform 各 pane。吸附（>12km）仍走 setView。
                            followPanStep(lMap, target, deltaTime);
                        }
                    );
                    }
                } else {
                    // 场景激活时只维护战斗场景生命周期。
                    resetFollowPanState();
                    if (!app.combatUI?.isCorrectorOpen()) {
                        app.battleScene?.tick();
                    }
                    battleSceneTickedThisFrame = true;
                    // [2026-08-11 战败停留] 13 演出已停（战斗结束、画面冻结在待命态）时，
                    // 放行普通跟拍逻辑：tickFollowCamera 看到军团阵亡会启动 FOLLOW_SWITCH_DELAY_MS
                    // 延迟 → 到期切回玩家。13 画面保持到切换那一刻
                    // （battleScene.tick 内部的 linger 到期才 exit 回 zoom8）。
                    const warStillActive = (window as any).game?.scene13War?.isActive?.() === true;
                    if (!warStillActive) {
                        app.cameraFollowUI.tickFollowCamera(
                            (id) => resolveFollowTarget(app, id),
                            (pos) => {
                                // 🔴 13 场景仍激活（战败停留中）→ 不移动镜头：冻结画面保持到 exit。
                                // 镜头只在 linger 到期 exit（回 zoom8）后才跟着新军团走。
                                if (app.battleScene?.isActive?.()) return;
                                const target = L.latLng(pos.lat, pos.lng);
                                const lMap2 = app.map.getLeafletMap();
                                const currentZoom = lMap2.getZoom();
                                const center = lMap2.getCenter();
                                const dist = center.distanceTo(target);
                                // [2026-09-03] 行军顿挫探针 —— 🔴 必须放在三条分支**之前**：
                                //   死区提前 return（相机冻结）与吸附 setView（相机突跳）这两条路
                                //   压根走不到 followPanStep 的平移，而它们恰恰是最像「一顿一顿」的两种。
                                if (import.meta.env.DEV) {
                                    const fid = app.cameraFollowUI?.getFollowedArmyId?.();
                                    const fa = fid ? legionManager.getLegionById(fid) : null;
                                    if (fa) {
                                        marchStutterProbe.sample(
                                            fid!, fa.name,
                                            lMap2.project(target, currentZoom),
                                            lMap2.project(center, currentZoom),
                                            {
                                                lat: +pos.lat.toFixed(4), lng: +pos.lng.toFixed(4),
                                                onSea: !!(fa as any).isOnSea, zoom: currentZoom,
                                                branch: dist <= FOLLOW_RECENTER_DEADZONE_M ? 'deadzone'
                                                    : dist >= FOLLOW_SNAP_DISTANCE_M ? 'snap' : 'lerp',
                                                site: 'battleScene',
                                                gapM: Math.round(dist),
                                                // 惰性：只有判定为「顿」时才真去查城，别把诊断本身变成负担
                                                countCities: (deg: number) => legionManager.getSpatialRegistry()
                                                    .getCitiesInRadius(pos.lat, pos.lng, deg).length,
                                            },
                                        );
                                    }
                                }
                                followPanStep(lMap2, target, deltaTime);
                            }
                        );
                    }
                }

                syncFollowedLegionAudioFor(app);
                const now = performance.now();
                if (now - lastFollowFlagPriorityKick >= FOLLOW_FLAG_PRIORITY_INTERVAL_MS) {
                    lastFollowFlagPriorityKick = now;
                    const army = followedArmy;
                    if (army) {
                        CityAssetManager.prioritizeFollowedFaction(army.getFactionId());
                    }
                }
            } else {
                syncFollowedLegionAudioFor(app);
            }
            joinLegionZoom.tick(
                app.map.getLeafletMap(),
                getGameMode() === 'melee' && !!app.playerHero?.isAttached(),
                !sceneActive && app.autoFollowEnabled && app.cameraFollowUI.isFollowingPlayer(),
            );
            app.cameraFollowUI.update();
            // 离开军团不换曲；同文化换军团不切歌（继续播完当前曲目后自然轮播下一首），跨文化时才立即换播新文化曲目
            const followedTarget = followedId ? resolveFollowTarget(app, followedId) : null;
            const hostLegionId = app.playerHero?.getHostLegionId() ?? null;
            const bgmFactionId = app.playerHero?.factionId ?? followedTarget?.getFactionId() ?? null;
            if (bgmFactionId !== lastBgmFactionId || hostLegionId !== lastBgmHostLegionId) {
                lastBgmHostLegionId = hostLegionId;
                lastBgmFactionId = bgmFactionId;
                const pos = app.playerHero?.getPosition() ?? followedTarget?.getPosition() ?? { lat: 0, lng: 0 };
                app.audioManager.syncPortraitBgm(
                    undefined,
                    pos.lat,
                    pos.lng,
                    resolveFactionCulture66(bgmFactionId),
                );
            }
            perfMonitor.endTimer('camera');
        }
        // 🔴 [2026-09-23 修「战术模式结束后，无法退到战略地图」] 战斗场景的生命周期（残局待命到期 → exit）
        //    原先只在「镜头正跟随某支军团」的分支里跑。战场事件里：赶路军团开战即收掉、战后双方史实军团撤场，
        //    镜头就没有可跟的军团了 → 这条分支不进 → 永远没人调 battleScene.tick → 停在最后一帧、暂停不解除。
        //    这里兜底：场景还开着、本帧又没跑过，就补跑一次（不管镜头跟没跟随）。
        if (!battleSceneTickedThisFrame && app.battleScene?.isActive?.() && !app.combatUI?.isCorrectorOpen()) {
            app.battleScene.tick();
        }
        // 在本帧玩家/军团位移与镜头跟随全部完成后同步驱动战略画布重绘，消除双 rAF 逆序导致的 1 帧滞后与抖动
        if (import.meta.env.DEV) {
            // [2026-11-09 主人报「战败后人物静止时据点名字轻微上下颤抖」] 自动侦测并落盘现场（见 LabelJitterProbe）
            const lMapJ = app.map.getLeafletMap();
            if (lMapJ.getContainer().style.visibility !== 'hidden') labelJitterProbe.tick(lMapJ);
            perfDoctor.measure('主循环:部队渲染调度', () => getGlobalUnitRenderer()?.tickFromGameLoop(timestamp),
                'src/map/GlobalUnitRenderer.ts:tickFromGameLoop');
        } else {
            getGlobalUnitRenderer()?.tickFromGameLoop(timestamp);
        }
    } catch (error) {
        console.error('❌ Game Loop Error:', error);
    }

    perfMonitor.endFrame();
    app.animationFrameId = requestAnimationFrame((t) => app.gameLoop(t));
}
