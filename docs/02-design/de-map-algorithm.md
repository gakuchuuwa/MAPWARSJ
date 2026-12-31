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

# DE 随机地图生成算法（实测全量）

> 主人 2026-08-24：「你去看 DE 的制图算法是什么样的」「全部学习，不要一会石头有问题，
> 一会儿草有问题，能不能全部学习」。
>
> 本文是把 `AoE2DE/resources/_common/drs/gamedata_x2/` 下 **179 个 `.rms` + `.inc`**
> 全量统计出来的结果，不是看注释、不是凭印象。统计脚本见 §7。
>
> 🔴 **改 ZOOM13 地面观感之前先读这份**，别再一个点一个点地试。

---

## 1. 生成流程（六段，按执行顺序）

| 段 | 出现 | 作用 |
|---|---|---|
| `<PLAYER_SETUP>` | 126 | 玩家/资源/水体定义 |
| `<LAND_GENERATION>` | 121 | 陆地与水的分布 |
| `<ELEVATION_GENERATION>` | 153 | 高程 |
| `<CLIFF_GENERATION>` | 70 | 悬崖 |
| `<TERRAIN_GENERATION>` | 171 | **地形贴图**（地面观感的主体） |
| `<OBJECTS_GENERATION>` | 171 | **物件**（树/石/草/动物） |
| `<CONNECTION_GENERATION>` | 60 | 玩家间连接（道路） |

---

## 2. `<TERRAIN_GENERATION>` —— 地形怎么铺

### 2.1 指令与实测取值

| 指令 | 用了 | 中位 | 常见取值 |
|---|---|---|---|
| `create_terrain` | 10121 | — | — |
| `number_of_clumps` | 8282 | **512** | 512×3261 / 1000×1050 / 100×513 |
| `base_terrain` | 7697 | — | 铺在哪一层之上 |
| `land_percent` | 6942 | **100** | **100×5438（70%）** / 1 / 2 / 4 / 6 |
| `set_scale_by_groups` | 2873 | — | 随地图放大 |
| `spacing_to_other_terrain_types` | 2451 | 2 | 0 / 1 / 2 / 3 / 4 |
| `terrain_mask` | 2295 | 1 | 1×1821 / 2×474 |
| `number_of_tiles` | 1390 | 120 | 120 / 128 / 48 / 86 |
| `set_avoid_player_start_areas` | 805 | — | 避开出生点 |
| `height_limits` | 553 | — | `1 1` / `0 0` / `5 5` / `0 7` |
| `set_scale_by_size` | 352 | — | |
| `clumping_factor` | 226 | 15 | 15 / **-10** / 100 / 20 / -20 |
| `set_flat_terrain_only` | 167 | — | 只铺平地 |

### 2.2 🔴 核心机制：**按高度分层铺满**，不是随机撒斑块

`Acclivity.rms` 的完整形态：

```
create_terrain SLOPE_TERRAIN {
    base_terrain     EDGE_TERRAIN
    land_percent     100          ← 铺满
    number_of_clumps 512          ← 512 个碎块
    height_limits    0 2          ← 只铺在高度 0~2
}
create_terrain SLOPE_BLEND_TOP {
    base_terrain     SLOPE_TERRAIN    ← 铺在上一层之上
    land_percent     100
    number_of_clumps 512
    height_limits    2 3          ← 只铺在高度 2~3
}
```

三条要点：

1. **`land_percent 100` 占 70%** —— 地形层默认**铺满**，不是点缀。
2. **`number_of_clumps` 中位 512** —— 上千个小碎块，靠 blends 咬边，出来是**细密斑驳**而不是几块补丁。
3. **`height_limits` 把地形绑到高度带** —— 洼地一种、坡上一种、顶上一种，
   地面变化跟着**地形起伏**走，不是随机噪点。这才是 DE 地面「有地理感」的原因。

`base_terrain` 指向上一层 → 层层叠加，最终看到的是最上层 + 咬合缝隙里露出的下层。

### 2.3 季节分层：`F_seasons.inc`

`LAYER_A/B/C/E/F` 在 `F_seasons.inc` 里按气候带（`PH_ALPINE` 等）× `percent_chance` 随机组定义，
638 处 `create_terrain LAYER_x` 引用。一组示例（PH_ALPINE）：

```
#const LAYER_A 12   /* g_gr2  Grass 2   */
#const LAYER_B 5    /* g_for  Underbrush */
#const LAYER_C 0    /* g_grs  Grass      */
#const LAYER_E 9    /* g_gr3  Grass 3    */
#const LAYER_F 32   /* g_sno  Snow       */
```

**实测 LAYER 组内两两色差：中位 41，43% 超过 45**
（最大 `for↔sno` 185、`ds3↔sno` 153，去掉雪也有 `ds3↔pal` 81、`ds4↔pal` 73）。

> 🔴 **DE 敢用大色差，是因为它铺满 + 512 碎块 + blends 咬边。**
> 只铺 5~12% 的孤立斑块用大色差 = 补丁。
> **小斑块 + 大色差 = 补丁；碎块铺满 + 大色差 = 斑驳质感。**

---

## 3. `<OBJECTS_GENERATION>` —— 物件怎么放

### 3.1 六个槽位（每个地形亚区填一套 `#const`，见 `Arabia.rms`）

| 槽位 | 角色 | `number_of_objects` | 间距 | 关键规则 |
|---|---|---|---|---|
| `AESTHETIC_FLAT` | 平面装饰 | 2 | 20 | `group_placement_radius 3`（成簇） |
| `AESTHETIC_GROUPED` | 成组装饰 | 2 | 28 | 同上 |
| `AESTHETIC_SCATTER` | 满地散布 | 1024 | 42 | 全场**同一种** |
| `SOLID_OBJECT` | 主岩石 | **4** | 16 | `second_object SOLID_UNDERBRUSH` 自带伴生 |
| `SOLID_SURROUND` | 环绕碎石 | **32 ×2** | 8 | `actor_area_to_place_in 560` 只能放主岩石区内 |
| `SOLID_UNDERBRUSH` | 岩石旁的植被 | — | — | 由 `second_object` 带出 |

⚠️ `Arabia.rms` 里 11 组 `#const` 是**按 `percent_chance` 随机选一组**，
`create_object` 只执行一次 —— 不是 11 组各来一遍，别把总量乘以 11。

### 3.2 指令与实测取值

| 指令 | 用了 | 中位 | 常见取值 |
|---|---|---|---|
| `avoid_actor_area` | 25412 | — | 避开出生点/村民/墙/伴生树 |
| `number_of_objects` | 6081 | 4 | 1×1427 / **1024×806** / 2 / 4 / 32 |
| `set_gaia_object_only` | 5066 | — | |
| `min_distance_group_placement` | 3493 | 12 | 1 / 2 / 18 / 21 / 16 |
| `temp_min_distance_group_placement` | 3141 | 6 | 4 / 1 / 6 / 2 / 16 |
| `actor_area_to_place_in` | 2821 | — | **只放在某个 actor area 内** |
| `terrain_to_place_on` | 1629 | — | BASE_TERRAIN×246 / ROAD2×150 / MIDDLE_TERRAIN×92 |
| `second_object` | 1481 | — | 一次生成两个对象 |
| `number_of_groups` | 1434 | 3 | 1 / 1024 / 3 / 2 |
| `set_scaling_to_map_size` | 697 | — | 随地图放大 |
| `group_placement_radius` | 627 | **1** | **1×317 / 2×196 / 3×95** |

### 3.3 🔴 关键：素材绑**地形**不绑气候

`terrain_to_place_on` 用了 1629 次。装饰长在哪，由**脚下地形**决定。
我们的 `DecorFit.GROUND_DECOR_BY_BASE` 就是照这条建的。

### 3.4 成簇半径很小

`group_placement_radius` 中位 **1**，常见 1~3 格。草花是**一小簇一小簇**的，
不是均匀噪点，也不是大片。

---

## 4. 地图尺寸（`EnlargeMap.inc`）

| | 边长 | 格数 |
|---|---|---|
| TINY | 144 | 20736 |
| SMALL | 168 | 28224 |
| MEDIUM | 200 | 40000 |
| LARGE | 220 | 48400 |
| HUGE | 240 | 57600 |
| GIGANTIC | 255 | 65025 |

**我们一屏（2000×1080，TILE 64×32）：屏内 2111 格 / 走廊外可用 1066 格。**
面积比 ≈ **1 : 9.8**（对 TINY）。

> 🔴 **引用 DE 任何数量之前，先做这个换算。**
> 曾经照一张 DE 截图目测「一屏 18~22 处岩石」直接改数字，
> 结果石头 34 个/屏、超 DE 密度 5~10 倍。那张还是**战役地图（手工摆放）**，
> 不是随机地图 —— 截图不能当密度基准。

---

## 5. 其他段

### `<ELEVATION_GENERATION>`
`create_elevation` (208) / `number_of_clumps` (391) / `number_of_tiles` (386) /
`enable_balanced_elevation` (128) / `spacing` (48)

### `<CLIFF_GENERATION>`
`min|max_number_of_cliffs` (各 90) / `cliff_type` (64) / `min|max_length_of_cliff` (各 18) /
`cliff_curliness` (17) / `min_distance_cliffs` (17)

### `<CONNECTION_GENERATION>`
`terrain_cost` (237) / `terrain_size` (212) / `replace_terrain` (183) /
`create_connect_all_players_land` (27)

—— 玩家间连通路径。我们的城门前石路由 `Scene13WarLayer.addGateFoundation` 负责，机制不同。

---

## 6. 我们的对齐状态（6.1 于 2026-12-22 按现行代码重写，6.2、6.3 仍是 2026-08-24 的记录）

> 主人原话：「多层叠加、地形间距、clumping_factor，这些做了吗，这是 DE 的机制吗，
> 是的话为什么不做，我不是说了全做吗，还有哪些没有做？**全做**。」

### 6.1 `<TERRAIN_GENERATION>`

> 2026-12-22 主人：「地图的生成模式一定要学习DE」「我希望地图一定要多样性，多学习DE的地图」。先做了晋级赛；2026-12-31 主人「战术地图的样式特别少了好多」，攻城、野战一并接上。

**`terrain_mask` 的意思（已核实）**：1＝把杂地按它自己的遮罩叠在原地面上，透出底色；2＝反过来，把杂地垫在原地面底下。
依据是 DE 本体的 `TerrainSolidLayer_ps.so` 反汇编与官方 RMS 说明：
`颜色 ＝ 主地面 ×（1 − 遮罩）＋ 杂地 × 遮罩`，三张图同一套贴图坐标。每种地面用自己的遮罩，
对应表在 `resolveDeOverlayMaskName`，图在 `public/SUCAI_TERRAIN/masks/`。

**铺法**（所有陆战同一套，史实专图除外）：`src/ui/scene13/Scene13DeGroundMix.ts`

| DE 机制 | 我们的实现 |
|---|---|
| `create_terrain`、`base_terrain` 逐层铺 | `BLEND_RECIPES`（全部叠层透底，如 Arabia）与 `LAYER_RECIPES`（四季 B/C/E/F 层，如 Mediterranean），数值照抄脚本 |
| `land_percent`、`number_of_clumps`、`clumping_factor` | `growClumps`：各团轮流吞代价最低的邻格，代价＝随机 0–99 − 系数 × 同团邻格数；团数按 120×120 格换算 |
| 主地面配哪几种杂地 | `BLEND_MIX`、`LAYER_MIX`，由脚本从 DE 的随机图脚本抽出 |
| `terrain_mask 1` | `Scene13GroundLayerGL.ensurePaintBlends` 载入时把两张贴图合成一张 |

与 DE 不同的地方，都是有意的：雪地、沙漠不配嫩绿草；草地、雪地不配橙土；没下雪的地面不配雪；
Arabia 第一层系数 80 会长成方块，改用 30；团块边缘压薄，免得露出直线直角。

黄土 `ds2`、热带林地 `fo2` 在 DE 掺配脚本里不当主地面，搭配另取（2026-12-25）：黄土取脚本里与它同场的杂地，加上 DE 战役图里黄土最多的五张实测；
热带林地取脚本里它与丛林草同场的搭配，主次对调。江南、江淮、湖广、东北、孟加拉、斯拉夫的草地只抽掺污泥 `gr4` 的搭配（`isMudGroundAt`）。

战场布局在 `Scene13TournamentGround.ts`，16 种，其中四湖、黑森林、双河、沼泽、环形山口、绿洲照 DE 同名图的骨架做。

- 河湖、山丘、树林两边各长各的，不许左右镜像（2026-12-25 主人）。公平靠两边水面、林地、高地总量一样多，自检允许差 25% 以内。
- 岸线磨圆，不许有尖角；露不出水面的小坑填平；河不许被出兵口净空切断。
- 山坡山脚不许沿格子出直线（2026-12-25 主人）：水边坡地按离岸线的真实距离起坡，陡坡用接近正圆的距离限到每格 2.4 级，四周山脚参差着落到要塞跟前。
- 要塞里每栋建筑只在脚下垫一块碎石地，比占地宽不到一格；不许爬坡，不许铺到城门口（2026-12-25 主人）。范围算法 `fortPadRect`。
- 要塞里的建筑按格位表摆（2026-12-25 主人「改布局」「看着整体布局顺眼就行，放什么建筑都行」）：门道空着，民居挨着成排，中层四角是市场、寺院、攻城厂和一组民居，下层四角是军营和民居街，磨坊全城一座，箭塔可以多放，不为压火力减建筑。每场整体随机转向。格位表 `src/systems/tournamentFortLayout.ts`，自检 `check-tournament-ground-mix`、`check-tournament-sally`、`check-tournament-siege-route`。
- 浅滩、浅塘一律是看得见底的浅水：水位 0.56，底下铺湿砾石，涉水 ×0.68；深水 ×0.35。冰面上不铺。

晋级赛选主场：从守方自己的据点里抽两座，用本届出现较少的那类地面（`Scene13TournamentVenue.ts`）。

攻城、野战的掺配跟着地点走：同一座据点、同一处野战每次抽到同一套。史实专图（`header.script` 不是 `Arabia.rms`）用自己配好的地面，仍由着色器过渡。
野战底图：先借 100 公里内最近据点那张图的山林（水面过多的跳过），河湖按本地河道走向重画；海边和附近没有据点的用气候模板。

自检：`npx tsx --import ./tools/sim-preload.mjs tools/check-tournament-ground-mix.mts`

### 6.1.1 攻城、野战的高低照真实地势

2026-12-31 主人：「战术地图，一定要多样化。看战略地图的位置来设计地形地貌，天气变化，要真实。」

- 地势：`src/world/environment/landform.ts` 读战略地图同一份高程瓦片，取战场四周各 8 公里，北在上。分平原、岗地、丘陵、山地只看起伏，不看海拔。
- 用法：`Scene13GroundLayerGL.applyRealRelief` 先铺真实地势，城池整地、野战造丘再在真实高处加 DE 台地；座数、高度按地貌打折。平原不立大山、林子不垫土；田块平原 7 块、岗地 5、丘陵 3、山地 1。
- 不换的：史实专图、DE 战役图、晋级赛布局；关隘和要塞两侧的山谷照旧。高程瓦片取不到时按海拔档的老办法。
- 天气：种类查 `resolveWeatherPoolAt`，来得勤不勤查 `weatherGapScaleAt`（晴期以 5 分钟为准，按气候和季节乘 0.5～2.5）。

自检：`npx tsx --import ./tools/sim-preload.mjs tools/check-real-relief.mts`

### 6.2 `<OBJECTS_GENERATION>` —— 已全部实现

| DE 机制 | 我们的实现 |
|---|---|
| 六槽位（FLAT/GROUPED/SCATTER/SOLID_OBJECT/SURROUND/UNDERBRUSH） | ✅ `DecorFit.GROUND_DECOR_BY_BASE` + 岩石成套伴生 |
| `terrain_to_place_on` | ✅ 装饰绑底图 |
| `number_of_objects` | ✅ 按面积换算（石头 DE 6.9 → 我们 9.8） |
| `group_placement_radius` 1~3 | ✅ flat 成簇，半径 1.5 格 |
| `number_of_groups` | ✅ flat 簇数 6~10 |
| `second_object` | ✅ 主岩石带出伴生植被 |
| `actor_area_to_place_in` | ✅ 碎石只落在主岩石周围 |
| `min_distance_group_placement` | ✅ `TREE_MIN_CENTER_SPACING_TILES` + `isObjectOverlapping` |
| **`avoid_forest_zone`**（1705 次） | ✅ `inForestZone()`——装饰不许长进林子；满地草除外（林下本来有草） |
| **`avoid_cliff_zone`**（1492 次） | ✅ `nearCliffZone()`——离悬崖 90px |
| **`min_distance_to_map_edge`**（896 次） | ✅ `edgeMargin` 1.5 格 ≈ 96px，免得精灵被图边切一半 |
| **`find_closest`**（1570 次） | ✅ `PlacementLimits.findClosest` 螺旋向外找最近合法点 |
| `avoid_actor_area` | ✅ 走廊 + keepClear + 重叠判定 |
| `min/max_distance_to_players` | ✅ 走廊约束等价 |
| `max_distance_to_other_zones` | ➖ 不适用：DE 的多玩家分区概念，我们一屏两军 |
| `set_gaia_object_only` / `set_place_for_every_player` | ➖ 不适用：我们没有 gaia/多玩家归属 |
| `set_scaling_to_map_size` | ➖ 不适用：固定一屏 |

### 6.3 其余段

| 段 | 状态 |
|---|---|
| `<ELEVATION_GENERATION>` | ✅ `generateElevation` + `addMicroRelief`（低频波叠加） |
| `<CLIFF_GENERATION>` | ✅ `buildCliffs` |
| `<LAND_GENERATION>` | ➖ 我们的陆海由真实地理查表决定，不随机生成 |
| `<CONNECTION_GENERATION>` | ➖ 城门前石路由 `Scene13WarLayer.addGateFoundation` 负责，机制不同 |

标 ➖ 的是 DE 的多玩家、随机地图专有概念，我们的形态用不上。

## 7. 复现统计的脚本

```bash
npx tsx tools/audit-de-map-algorithm.mts
```

它重跑本文所有统计（指令频次 + 参数取值分布 + 地图尺寸 + 面积换算），
DE 更新后可以直接比对本文数字是否还成立。
