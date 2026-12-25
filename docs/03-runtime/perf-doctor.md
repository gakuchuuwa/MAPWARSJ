> # 🔴 铁律 · 兵种归属只看「子分类 + 文化区挨不挨着」
>
> 判断一个兵种能不能进某支军团，**只看两条**：
>
> 1. **兵种子分类对不对** —— 近战骑兵 / 弓骑兵 / 枪骑兵 / 步弓手 / 重步兵 / 攻城器…
>    要补的是哪一类，就从那一类里挑。
> 2. **文化区在地理上挨着** —— 这个兵的本源文化区，和要用它的文化区，别隔太远。挨着就行，不必同族。
>
> 兵种 id 里的民族词（女真 / 波兰 / 越南 / 图皮 / 库曼…）、中文兵名、`age` 时代标签，**都不是判据**。
> 那是《帝国时代 2 DE》的出处标签，不是本作里这个兵属于谁。
>
> **正例**：铁浮屠是**近战骑兵**、本源**东北** → 朝鲜、北方、草原、契丹、女真、西夏、蒙古**都能用**。
> 　　　　西辽挨着蒙古、离女真远 → 西辽 4 档用**怯薛军**比铁浮屠更合适。
> **反例**：图皮黑木弓箭手（南美）给阿伊努（北海道）—— 子分类虽同是步弓，但隔着太平洋，**太远，不行**。
>
> **禁止**：只因为兵名里带别族的民族词，就说「跨国乱炖 / 不符合历史」。这条已被主人当场抓过三次：
> - 「契丹军团用女真铁浮屠 = 乱炖」→ **错**，同是东北近战骑兵，文化区挨着。
> - 「库曼钦察弓骑不该给东北民族」→ **错**。
> - 「捷克军团 4 档是波兰奥布奇战锤兵 = 乱炖」→ **错**，波兰捷克接壤。
>
> 另一条同级铁律：**别人（主人 / 其他 AI）已经做好的编制，不许擅自改。**
> 只有改动前就是红的（格位不符阵型 / 兵种不存在 / 象攻城违规 / 战力离群）才准动，其余一律先问。
> 自动闸门：`npm run legion:no-unjustified-edits`（已挂 PostToolUse 钩子，改完自动拦）。

# PerfDoctor — 卡顿诊断器（面向 AI）

> **案例库：`docs/03-runtime/lag-casebook.md`** ← 查具体卡顿先翻那本（含已定案真凶、前后数据、
> 验收脚本，以及「不是瓶颈」清单）。本文只讲**工具怎么用**和**通用铁律**。
>
> 代码：`src/debug/PerfDoctor.ts`
> 报告：`scratch/perf_doctor_latest.json`（历史追加在 `scratch/perf_doctor_log.jsonl`）
> 落盘端点：`vite.config.ts` 的 `/api/perf-doctor`

**这个工具的输出不是给人看的仪表盘，是给 AI 读的结构化诊断。**
它不回答「fps 多少」，而是回答「哪里坏了、在哪个文件、怎么改、怎么验收」。

---

## 一、怎么用

| 操作 | 作用 |
|---|---|
| **`Shift+F3`** | 落盘一份完整报告到 `scratch/perf_doctor_latest.json` |
| `F3` | 给人看的实时面板，与 Shift+F3 不同。2026-12-22 起帧率按**真实帧间隔**算，并把每帧拆成「程序」和「浏览器绘制与等待」；此前的帧率是拿主循环耗时倒推的，**偏高，旧截图不可信**（见案例 Q） |
| `perfDoctor.dump()` | 控制台等价于 Shift+F3 |
| `perfDoctor.reset()` | 清零采样（保留缓存登记） |
| `await perfDoctor.auditCanvas(3000)` | 按**画布**归因，3 秒内每张 canvas 烧了多少毫秒 |

**AI 标准工作流**：`reset()` → 复现卡顿 → `dump()` → 读 `findings`。

> ⚠️ 2026-09-03 起，战略地图跟拍期间**行军顿挫探针每 20s 会自动 `perfDoctor.reset()`**（见下节），
> 所以手动 Shift+F3 拿到的热点/长任务只覆盖**最近 ≤20s**。这是有意的：让自动落盘的报告只含
> 当下这一窗口，不掺开机噪声。要看更长窗口就先暂停推演再复现。

### 主人的触发词只有两句：「战略地图卡」「战术地图卡」

主人不看 JSON、不按键。听到这两句，AI 按下表读文件、按案例集排查、改完再读文件验收，全程自己来。

| 主人说 | AI 依次做 |
|---|---|
| **战略地图卡** | ① `stuck_legion_log.jsonl` 最新几条：看 `采样帧数`、`longFrame` 占比、每条 `frame` 里哪段大 ② `perf_doctor_latest.json`：`hotspots` 排序 + `heap.gc` + `findings` ③ `zoom_perf_latest.json` 看是不是缩放那一下 ④ 对照案例集 H |
| **战术地图卡** | ① `scene13_probe_latest.json` 的 `perf`：`water` / `waterOps` / `render` / `tint` / `step` 谁大 ② 有水先按案例 F，无水看 `spikes` 里 `men`/`arrows` 数 |

### 按症状读对应的落盘文件（全部自动落盘）

| 症状 | 先读 | 谁写的 / 什么时候写 |
|---|---|---|
| 战略地图**行军**一顿一顿 / 镜头跟不上 | `scratch/stuck_legion_log.jsonl`（过滤 `probe:'march-stutter'`） | `src/debug/MarchStutterProbe.ts`，跟拍期间每 20s 一条 |
| 顿得多时自动附带的热点归因 | `scratch/perf_doctor_latest.json`（`context.trigger:'march-stutter'`） | 探针一个窗口内命中 ≥3 次自动 `dump()`，最短间隔 60s |
| **缩放**那一下冻住 | `scratch/zoom_perf_latest.json` | `src/debug/ZoomPerfProbe.ts`，每次切档自动写 |
| **13 战术画面**卡 | `scratch/scene13_probe_latest.json` 的 `perf`（step/water/tint/render） | `Scene13WarLayer.diagFlush`，每场结束自动写 |
| 军团**不动**了 | `scratch/stuck_legion_latest.json`（无 `probe` 字段的那种） | `StuckLegionWatchdog` |
| 开机慢 | `scratch/boot_timing_latest.json` | 启动计时器 |

**行军顿挫探针的记录怎么读**（`现场[]` 每条）：
- `kind`：`cameraFreezeJump` 相机连续 ≥3 帧没动然后跳 ≥6px（镜头跟不上）/ `unitPositionSpike` 军团屏幕位移是近期中位数 4 倍以上（瞬移）/ `longFrame` 帧间隔 ≥120ms（整帧掉）。
- `frame`：这一帧主循环各子系统毫秒（ai / combat / legion / render …）。**注意 camera 段在采样时还没结束，不含跟拍本身**。
- `site`：`main` = 战略地图正常跟拍主路；`battleScene` = 战略层战斗画布激活时那条跟拍分支。
- `统计.采样帧数` 只有 1、`frameMs` 十几万：那是从 13 回到战略图的**第一帧**，不是顿。09-03 起已在探针内过滤（缩放变化 / 间隔 ≥2s 一律重置基线不判定）。
- `onSea` / `citiesWithin05` / `citiesWithin2`：主人原话「没据点的荒地和海上反而顿」，这三个字段就是为验证它准备的。

战略／战术**共用同一套**，报告里 `context.scene` 自动标 `tactical(scene13)` 或 `strategic`。

---

## 二、报告结构

```
schema        mapwar.perf-doctor/2
env           ← 先读这段！数据可不可信
frames        真实 fps / 帧间 p50·p90·p99
longTasks     >50ms 的主线程阻塞（只有个数与时长）
frameCost     ★ 掉帧专用：每帧「游戏JS vs 其余(渲染侧)」+ rAF 回调每帧ms（2026-11-09）
longFrames    ★ 长动画帧归因（2026-11-09）：脚本 / 渲染段 / 未归因，「按脚本」给源文件·函数·触发者
heap          JS 堆（⚠️ 看不到图片位图，见坑 1）
caches        各图片缓存的**实算字节数**
hotspots      已登记函数的耗时与扫描量
findings      ★ 结构化诊断结论，AI 直接照做
aiGuide       方法论 + 已踩过的死路
```

### `env` 必须先读

```json
"env": { "dataTrustworthy": false, "mapViewport": "0x0", "rafRunning": false }
```

`dataTrustworthy: false` 就**别读下面任何数字**。
浏览器面板隐藏时 Leaflet 视口是 `0×0`、rAF 不触发，按视口/按帧的数全是垃圾。

> 2026-08-31 血训：我拿 0×0 视口下的数当成「植被出现回归」，连改四轮、每轮等 4 分钟重载，**白烧一小时**，而根本没有回归。

### `findings` 每条长这样

```json
{
  "rule": "cache-unbounded",
  "severity": "critical",
  "symptom": "缓存【LegionPhalanxDrawer:unitSpriteCache】没有上限。",
  "evidence": { "entries": 322, "currentMB": 12961.9 },
  "where": "src/map/legion/LegionPhalanxDrawer.ts:unitSpriteCache",
  "fix":   "改成按字节预算 FIFO/LRU 淘汰…",
  "verify":"再次 dump，本项 limitKind 应为 bytes"
}
```

---

## 三、规则表

| 规则 | 触发条件 | 来源根因 |
|---|---|---|
| `heap-near-ceiling` | 堆峰值/上限 ≥0.45（≥0.65 critical） | 8-30 战术卡顿（堆撞 4096MB） |
| `cache-unbounded` | 缓存 `limitKind: none` | 8-31 兵种贴图 12961MB |
| `cache-thrashing` | 淘汰 ≥50 条且 **reAdds/evicts ≥0.25**（≥0.5 critical） | 8-31：分辨「正常淘汰冷数据」和「反复重建同一批」 |
| `cache-count-limited` | 缓存按**条数**限容 | 8-30（单条实测 0.9~1.7MB，注释按 64KB 估，差 26 倍） |
| `hot-path-full-scan` | 平均每次扫描 ≥5000 元素 | 8-31 `findNearestRoadEntry` 每次扫 32.3 万坐标 |
| `hot-call-over-budget` | 单次 ≥8ms（≥16.7ms 且样本 ≥20 才 critical） | 同上（31.7ms/次） |
| `frame-gap-dominant` | fps<45 或帧间 p90>33ms，**而已登记热点很小** | 各子系统计时全 ≈0ms、fps 却只有 23 |
| `long-tasks` | 长任务合计 >300ms | 实测 438 次 / 49 秒 / 最长 8.9 秒 |
| `gc-suspect` | 堆锯齿回落 ≥2 次（单次 ≥40MB）且（回落 ±2.5s 内有长任务 或 分配 ≥3MB/s） | 09-03 战略行军「偶尔一顿」：主循环每帧 5ms、热点全小，帧却掉 120~300ms |

> `hot-call-over-budget` 有**样本数下限 20**：很多函数首次调用要建缓存
> （`findNearestRoadEntry` 首调 29~88ms、之后 0.2ms），少样本不判 critical，免得把冷启动当成稳态热点。

---

## 四、🔴 铁律

### 1. 任何图片/位图缓存都必须登记，并提供**真实 `bytes()`**

```ts
perfDoctor.registerCache({
    name: 'XxxLayer:assets(说明)',
    where: 'src/xxx/XxxLayer.ts:常量名',
    entries: () => cache.size,
    bytes:   () => { /* 逐张 w×h×4，data: URL 再加 length×2 */ },
    limitKind: 'bytes',          // 'count' 和 'none' 都会被判 critical
    limitValue: BUDGET_BYTES,
});
```

**条数上限对尺寸方差大的资源等于没有上限**（本项目 DE strip 从 0.04MB 到 101MB）。

### 2. 容量预算要**高于稳态工作集** —— 但这是**设计**准则，不是**诊断**依据

新加一个缓存时，预算别卡在稳态值上。**但反过来不成立**：
看到某个缓存占用顶在预算上，**不能**据此断定「它在抖动、抬预算就能变快」。
判抖动只有一个依据 —— `churn.reAdds`，见下条。

> ⚠️ 本条曾被我自己误用：8-31 我拿「顶死在 599.6/600MB」当抖动证据，
> 一口气把四个缓存预算翻倍。事后加计数器实测 **`reAdds` 全是 0**，从来没抖过。
> 抬预算对帧率毫无帮助，只让解码位图从 1.7GB 堆到 3.7GB。
> 那天真正治好卡顿的是**开机改按需加载**（长任务 600 次/160 秒 → 39 次/7.1 秒）。

### 3. 「缓存占用顶在预算上」**不能**证明有问题 —— 必须看 `churn`

这两种情况在 `currentMB` 上长得**一模一样**：

| 现象 | 含义 | 该怎么办 |
|---|---|---|
| 顶满 + `reAdds ≈ 0` | 淘汰的都是**冷数据**，健康 | 别动预算，去查别处 |
| 顶满 + `reAdds/evicts` 高 | 反复重建**同一批**，抖动 | 才轮到抬预算（铁律 2）|

> 8-31 血训：我看到染色缓存 599.6/600MB「顶死」，断定是抖动，把预算 600→1600MB。
> 加了 `churn` 计数器一测：**`reAdds` 全是 0**，从来没抖过。抬预算没治卡顿，
> 只是让解码位图从 3.7GB 往上堆。**"顶满"是我猜的，"reAdds=0"是测出来的。**

所以 `registerCache` 请**务必提供 `churn`**（见 `CacheProbe.churn` 注释）。

### 4. 加淘汰之前，先确认「淘汰掉的能不能自动回来」

没有按需重载就淘汰 = 内容永久消失。
兵种贴图是**先补了 `ensureUnitTypeLoading` 按需加载，才敢开淘汰**的；
8-31 更进一步：开机干脆**只预载兜底两种**，其余全靠它按需补载。

### 5. 淘汰策略用 **LRU，不要 FIFO**

FIFO 按插入年龄淘汰，与「谁在用」无关 —— 会把**正在画的**那批顶掉。
8-31「军团士兵一直不显示」就是这么来的：打完一场 13，缓存被战场素材塞满，
回战略地图后每插一张就淘汰最旧的，而最旧的正是上一帧刚用过的士兵贴图。

### 6. 缓存里不能存「半成品」，或调用方必须检查

图片是**异步解码**的。`LegionPhalanxDrawer` 拿到染色结果**不检查 `.complete`**
就去算帧、`drawImage` —— 未解码图 `naturalWidth = 0` → 帧数算成 0 → 整格画不出来。
现在染色器在未解码时**直接返回原图**（最多这一瞬间没上势力色）。

---

## 五、已踩过的死路（别重走）

| ❌ 别做 | 实测反证 |
|---|---|
| 用 `performance.memory` 判断内存问题 | **已解码位图不在 JS 堆**。heap 报 702MB 时，贴图缓存实占 **12961MB** |
| 先怀疑寻路算法 | Dijkstra 缓存命中率 **99%**、单次 0.9ms |
| 先怀疑 13 的 step/render（**无水**的场） | 中位 2.4ms + 2.3ms。⚠️ **有水**的场另论：09-03 实测 render 中位 32ms，其中 water 26.7ms，先看 `perf.water` |
| 信注释里的估算 | 「冷路径」「一张约 64KB」两次都被证伪（差 26 倍） |
| 把「子系统计时正常」读成「不卡」 | GC 停顿在**帧与帧之间**，任何子系统计时器都测不到 |
| 面板隐藏时测图层 | 视口 `0×0`，一屏只采到 4 个格子（正常是 54） |
| 把「缓存顶在上限」当成抖动的证据 | 实测 `reAdds` 全 0，根本没抖；抬预算白吃 2GB 内存 |
| 用错量具：拿 `setView` 测跟拍 | 跟拍走的是 `panBy`，整组基准作废（详见案例集 C）|
| 靠 `display:none` 藏 pane 来定位平移开销 | 只挡绘制、不挡 move 回调，测不出差别 |
| 以为矢量河流拖慢的是**平移** | 藏掉后平移 p50 完全不变；河流是**缩放**的开销（占 76~78%）|
| 探针落盘文件**不存在**就当「没卡」 | 09-03：`MarchStutterProbe` 挂在了「战斗画布激活」的 else 分支，战略地图主路从没调过它，文件根本没生成。**文件不存在 = 探针没跑，不是没顿**；先确认采样点在游戏真正走的那条分支 |
| 游戏在跑时改了 src 就以为立刻生效 | `ReloadGate`：推演在跑（或 13 激活）整页刷新被闸住，改动**积压到主人暂停/未开播时才补刷**。读到旧结构的记录别当成改动无效 |
| 在 13 的 canvas 上叠 DOM `mix-blend-mode` 覆盖层做全局调色 | 09-03 时段色调第一版：混合层的背景是整个 body 堆叠上下文（地图 DOM + 几千矢量元素），主人实测「卡的不行」。全局调色只许画在 13 自己的 canvas 里、固定次数整画布合成（现为 2 次，`perf.tint` 中位 0.0ms） |
| 多个动态区域共用一张离屏 canvas、每帧按各自尺寸 `cv.width = …` | 重设尺寸 = 释放 + 重建 + 清空，还可能掉回软件渲染。13 水面 2 个水块共用一张，实测 `water` 中位 **26.7ms/帧**（09-03 21:01 场）。已改每块各一张，待下一场 `perf.water` 验证 |
| 开机把所有资源**预载一遍**图省事 | 322 个兵种全量抠绿，其中 **144 个装完就淘汰、一次没用过**；改按需后开机长任务 600 次/160 秒 → **39 次/7.1 秒**，最长 4804ms → 1066ms |

**数字反常时先加计数器问「每道闸各拦掉多少」，不要连猜。**
8-31 一加计数器立刻看到 `clusters: 4`（不是「4 个被拒」而是「总共只跑了 4 格」），一眼定位；
之前猜四轮的时间够加二十次计数器。

---

## 六、已登记清单

**缓存**：SpriteTinter 染色/遮罩、Scene13 CLEAN/DECROMA、VegetationLayer 树贴图、
AnimalAmbientLayer 动物、TradeTrafficLayer 商队、**LegionPhalanxDrawer 兵种帧集/抠绿图**。

**热点**：`AIController.update`、`LegionManager.update(行军)`、`CombatSystem.update(战斗)`、`RecruitmentSystem.update(募兵)`、
`RoadRegistry.findNearestRoadEntry` / `getFullPathToCity(重算路径)`（带 scanned 计数）、
`VegetationLayer.render`、`GlobalUnitRenderer.animate(绘制)`。

**独立 rAF 循环**（09-03 起全部登记，长任务能对上是哪条）：`AnimalAmbientLayer.tick`、`TradeTrafficLayer.tick`、
`MarineLifeLayer.tick`、`CityCaptureRenderer.loop`、`CityManager.flushTerritoryRefresh(同步段)`、
`TerritorySystem.zoomVisual`、`HillshadeLayer.handleWorkerMessage(瓦片上屏)`。

**自动探针**（不用按键）：`MarchStutterProbe`（行军顿挫，含自动 dump）、`ZoomPerfProbe`（缩放）、
`Scene13WarLayer.diagFlush`（13 每场 perf，含 `waterOps` 分段）、`StuckLegionWatchdog`（军团不动）。

> 新增任何图片缓存或每帧热路径，**顺手登记**——看不见的东西没法优化。

---

## 七、页面里有多个独立 rAF 循环

`GameAppLoop` / `GlobalUnitRenderer` / 植被 · 动物 · 商队 · 海面生物各层，**各跑各的**。
任何一个空转都吃帧预算。检查它们在 **scene13 激活**或**视口 0×0** 时有没有直接 `return`。
