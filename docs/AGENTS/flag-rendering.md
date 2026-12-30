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

<!-- 本文件为 AGENTS.md 外置细则（2026-08-07 拆分瘦身），内容与拆分前原文逐字一致；AGENTS.md 仅保留摘要与链接。 -->

## 十、地图旗号与势力色块（2026-06-01 立，AI 勿擅自“优化”）

本节约束 **据点旗、势力领土色块、启动性能**。改前先读 `src/assets/CityAssetManager.ts` 文件头注释。

### 10.1 势力色块（领土）— 默认关闭

| 项 | 约定 |
|---|---|
| **玩家默认** | 地图面板 `chk-faction`（开启势力区域显示）**未勾选** = 不显示势力色块/边界 |
| **代码默认** | `CityManager.territoryLayerVisible === false`；`GameApp` 启动时 **禁止** `toggleTerritoryLayer(true)` |
| **启动时** | **禁止** 自动 `renderTerritoryOnly()` / 全图 611 城 BFS；仅 `renderCitiesOnly()` 画据点旗号 |
| **用户勾选后** | `toggle-faction-color` → `CityManager.toggleTerritoryLayer(true)`，若尚未计算领土再 `renderTerritoryOnly()` |
| **占城增量** | 仅当 `territoryLayerVisible === true` 时才 `scheduleTerritoryIncremental` |

**禁止**：为“首屏好看”在启动时强制全图领土重绘（曾导致主线程卡死、F12 无响应）。

### 10.2 势力旗

| 项 | 约定 |
|---|---|
| **势力色唯一来源** | 每局开局 `FactionManager.addFaction` **随机 HSL** → `getFactionColor()` → **旗帜染色、军队贴图、领土** 必须用同一值 |
| **数据文件** | `factions.ts` **不含** `color` 字段（勿写 hex，避免误导）；批量导入新势力也只写 `id` + `name` |
| **跨局** | 同一 `factionId` 每局颜色不同；认旗号汉字，不认固定配色 |
| **撞色** | 分配时尽量保证色相间距 ≥18°（重试有限次，仍可能偶发相近） |
| **旗面** | 自己画的布旗（2026-12-25），五种旗形各一张底图 `/SUCAI_CITY/flag_{旗形}.webp`：四帧一行、每帧 32×40 单位，图里只存明暗和反光，不带颜色。画法 `tools/topdown-cities/flag.mjs`，改完跑 `npm run flag:paint`；旗杆 `flag_pole.webp` 同出一处 |
| **旗形** | 只看势力文化（`src/data/FlagShapes.ts`）：中原各地、河西、东北、朝鲜、越南拖旒；草原、西域、中亚、青藏三长尾；欧洲、高加索燕尾；西亚、波斯、北非、印度、东南亚收尖；希腊、罗马、日本、撒哈拉以南、美洲方旗 |
| **文化旗** | 无主据点、武将不在场的势力：旗形、旗色、图案全按本据点建筑文化，旗色在 `CULTURE_FLAG_COLOR`，图案用透明底的 `/culture-emblems/faction/`。样式类 `flag-culture-{文化}` 叠在势力旗类上（`CityAssetManager.cityFlagClass`） |
| **处理** | `FlagCloth.dyeFlagCloth`：底图明暗 × 势力色 ＋ 反光 → Data URL；染色时压掉约三成艳度、封住最亮（红紫荧光绿太刺眼）。据点、军团、海战、战场同一张旗面 |
| **图层** | 据点旗单独在 `cityFlagPane`（618）：奇观 615 之上、军团 620 之下。建筑挡不住旗，攻城时旗也不盖武将名；城名仍在 `labelsPane`（660） |
| **CSS 类** | `.flag-faction-{factionId}`，规则由 `setFlagStyleRule` 写入（**可覆盖**旧规则） |
| **启动占位** | `seedBootPlaceholderFlags`：全体势力先用本旗形的灰布旗 |
| **后台补全** | 各势力 `processStandardFaction` 染色后必须 **更新** CSS；`placeholderFactionIds` 标记未染色势力，染色后删除 |

**禁止**：

- 启动 `await` 全势力染色（500+ 势力会占死主线程）
- `injectFlagStyles()` 用 `innerHTML` **整表重建** 全部旗号 CSS（曾卡 UI）
- `Promise.all` **并行** 给一批势力染色 / `toDataURL`
- 占位旗写进 CSS 后，用 `appendFlagStyleRule` 且 **检测到 selector 就 return** 导致永不更新（已改为 `setFlagStyleRule`）

### 10.2.1 旗号汉字黑白（2026-06-09 立）

玩家看见的旗号 **1–2 个汉字** 必须与旗面底色**对比分明**：深旗白字、浅旗黑字。

| 项 | 约定 |
|---|---|
| **唯一分界** | 旗面亮度 `lum`（ITU-R BT.601：`0.299R+0.587G+0.114B`，0–255）与 **`FLAG_TEXT_LUM_THRESHOLD = 128`** 比较 |
| **深旗**（`lum < 128`） | **白字** fill `#f0f0e8` + **黑边** stroke `rgba(0,0,0,0.80)` |
| **浅旗**（`lum ≥ 128`） | **黑字** fill `#1a1a1a` + **白边** stroke `rgba(255,255,255,0.70)` |
| **适用范围** | 固定色（`HistoricalFactionColors.ts`）与每局随机色（`FactionManager.getFactionColor`）**同一阈值**，禁止固定色另设 `<50` 等第二套 |
| **亮度来源** | 优先 `HistoricalFactionColors[factionId]`；否则 `FactionManager.getFactionColor(factionId)` |
| **强制白字例外** | `FLAG_TEXT_WHITE_STYLE_FACTIONS`：`yue_d` 岳（黑旗白字，戚继光《纪效新书》等可考） |
| **强制黑字例外** | `FLAG_TEXT_BLACK_STYLE_FACTIONS`：`han_d` 西汉、`donghan` 东汉（赤旗黑字，史料可考） |
| **单一真理** | 常量 `FLAG_TEXT_LUM_THRESHOLD` @ `HistoricalFactionColors.ts`；逻辑 `CityAssetManager.resolveFlagTextIsDark` |
| **审计** | `npm run flag-text:check` → 列出全部固定色势力 lum 与黑白判定；新增固定色须过审 |

**禁止**（史料例外除外）：

- 深旗（秦、苻、大辽、大明等 `lum < 128`）用黑字 — **除外** `FLAG_TEXT_BLACK_STYLE_FACTIONS`
- 浅旗（商、唐、大元等 `lum ≥ 128`）用白字 — **除外** `FLAG_TEXT_WHITE_STYLE_FACTIONS`
- 在 `resolveFlagTextIsDark` 外硬编码 fill/stroke 而不走 lum 判定

### 10.4 启动旗号加载顺序（`GameApp.start`）

1. `FactionManager` 初始化  
2. `prepareDeferredFlagQueue`：登记全表待染队列，**首次拖图前不消化**  
3. `seedBootPlaceholderFlags`（灰布旗占位）  
4. `onBootMapReady`：视口势力旗**不 await**，交给 onDemand 队列后台逐面上色  
5. `renderCitiesOnly`（**不要** 与全图领土 BFS 绑在同一 await 链上）  
6. `completeLateBoot` 等其余系统延后，主循环尽早 `requestAnimationFrame`

军团贴图 `GlobalUnitRenderer.preloadAssets` 不阻塞启动（`void` 起飞、不 await），但它**整个启动期都在跑**，
必须自己控制主线程占用，否则会把主链每一步的 `await` 续点全部撑长——2026-08-05 修掉了
`processImage` 重复抠图（2416 次未去重，实际只有 600 张不同的图），后台标签页同条件实测
9.3s→5.4s；**前台效果尚未取到干净样本**，勿引用未标条件的加速比。

⚠️ **对比启动耗时必须先分 `hidden` 字段**：后台标签页不渲染地图，本身就比前台快一个量级
（8-04 同日同代码：后台中位 9.3s、前台中位 20.4s）。拿后台样本比前台样本会得出假的加速比。
诊断判据：`sessionPeaks` 里 `bootLongTask` 笔数/总时长。

### 10.5 改代码前自检（旗号/领土）

- [ ] 势力色块默认仍关闭？`chk-faction` 与 `territoryLayerVisible` 一致？  
- [ ] 染色是否 **逐个** + `yieldSchedulingSlice`，无 `Promise.all`？  
- [ ] 是否避免启动全图领土 `update()`？  
- [ ] `factions.ts` 是否仍**无** `color` 字段？`FactionManager` 是否每局随机色（未读数据 hex）？
- [ ] 旗号汉字是否仍走 **§10.2.1** 单一阈值 `FLAG_TEXT_LUM_THRESHOLD=128`（深旗白字/浅旗黑字）？
- [ ] **旗号文字 patch 是否按 `cityMarkers` 遍历**（不是 `this.cities` 快照）？见 §10.6。

### 10.6 旗号文字的 patch 遍历源 + 排水预算（2026-09-11 主人报「走进新区域字刷新很慢、过去了也不显示」）

**症状**：玩家（或镜头）进入新区域后，新出现的据点旗**没有汉字**，走过去了也一直不出（不是慢，是**永远不出**）。

**根因（两条，都实测）**：

| # | 位置 | 问题 |
|---|---|---|
| ① | `TerritorySystem.appendCityMarkers()` | 跟拍走进新区域时据点由它**追加**，但它**从不更新 `this.cities`**（只有 `renderCitiesOnly` / `updateTerritoryOnly` 会赋值）。而 `patchFactionFlagText()` 原先按 **`this.cities`** 遍历 → 新区域的 marker 根本不在遍历范围内 → 字早在缓存里，却永远贴不到旗上。实测：跳过去 **24 秒仍 0 面补齐**，探针显示 `有图没贴上 = 0、从未生成 = 23~32` 面。 |
| ② | `CityAssetManager.scheduleFlagTextDrain()` | 排水**绑死 rAF**：每帧只跑一轮 8ms，而单张实测 **6.54ms**（512×960 画布；绘制 0.19ms、PNG 编码 0.37ms，其余是建画布+编码）→ **一帧最多 1 张**，吞吐 = 帧率（headless 实测 ~1~2 张/秒）。 |

**矫正**：

1. `patchFactionFlagText(factionId)` 改为**遍历 `cityMarkers`**（marker 注册表，追加过的都在里面），用旗面 class 判势力；`patchFlagTextOverlay(flagBody, factionId)` 改收 factionId，不再依赖 `this.cities` 快照。
2. `getProcessedFlagText()` 命中失败时：**插到队首**（新出现的旗优先于旧积压）并开启 **1.5s 追赶期**。
3. `scheduleFlagTextDrain()` 预算分四档：页面隐藏 50ms / 浏览器真给空闲余量 30ms / **追赶期 12ms（`setTimeout(0)` 连跑，不等帧）** / 其余 8ms（安分守己）；调度用 `requestIdleCallback(run, {timeout:250})`，无该能力时回落 rAF。

**验收**（`scratch/_measure_flagtext_dom2.mjs`，只统计势力旗）：

| 场景 | 改前 | 改后 |
|---|---|---|
| 开局 | 41 面旗仅 23 面带字 | 47 面 **全部带字** |
| 跳到长安 | >30000ms（且 23~32 面永不补齐） | **356ms** |
| 跳到撒马尔罕 / 京都 / 逻些 | 同上 | **986ms / 486ms / 667ms** |

**红线**：旗号文字的「贴图」遍历范围必须是 **`cityMarkers`**（已建 marker 全集），不得再用 `this.cities` 之类的**阶段性快照**——那只是"当时视口/当时一次渲染"的列表，追加进来的新据点不在其中。


---

