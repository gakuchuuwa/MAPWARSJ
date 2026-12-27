export { SPRITE_PATHS } from './UnitAssets';

export class GameConfig {
    static SYSTEM = {        ENABLE_HISTORY_LOG: true,
        /**
         * 历史事件链（逐年 JSON 脚本）；默认关 = 纯沙盒乱斗。
         * 🔴 [2026-08-19] 此开关**还兼管军事科技的年份门控**（`MilitaryTechState.unlockedTechs`）：
         *   false（乱斗）→ 20 条科技全开，只留文化门控；
         *   true（历史脚本）→ 恢复按 `MilitaryTechs.year` 逐年解锁。
         *   打开它会同时改变 13 的兵种五维口径（拉丁/日耳曼的板甲等不再开局即有），
         *   war_sim 的平衡结论按开关分两套，别跨口径引用。
         */
        ENABLE_HISTORICAL_EVENTS: false,
        // [2026-09-14 删除] ENABLE_SCRIPT_EVENTS：主人定「以后没有剧本了，就是乱斗模式中加战场玩法」。
        //   逐年剧本事件链已整套删除；战场玩法走 HistoricalEventManager.startBattlefieldBattle，不看任何开关。
        SANDBOX_MODE: true,
    };
    /**
     * F12 控制台日志频道（默认关 = 少刷屏）。
     * 排查问题时把对应项改为 true，或在控制台：game.logFlags({ SIEGE: true })
     */
    static LOG = {
        PERFORMANCE_CONSOLE: false,
        BATTLE_TICK: false,
        BATTLE: false,
        SIEGE: false,
        SIEGE_EFFECT: false,
        RECRUITMENT: false,
        UNIT_REGISTER: false,
        LEGION_MARCH: false,
        LEGION_SIEGE: false,
        AI: false,
        /** Army 停步、速度、战后驻留等 */
        ARMY: false,
        /** 占城、SpatialRegistry 重建、兵力继承 */
        WORLD: false,
        /** 启动流程横幅与初始化提示 */
        STARTUP: false,
        /** 编辑器内部调试输出 */
        EDITOR_DEBUG: false,
        /** 跟随军经过己方据点补兵 */
        FOLLOW_RESUPPLY: false,
        /** 玩家任务、出征与战场等低频大事 */
        EXPEDITION: true,
    };
    static CITY = {
        MIN_GARRISON: 1000,
        /**
         * [2026-10-26 主人定「边境据点增兵更快」「各自据点算各自的，像欧洲封建领主」]
         * 每季增兵速度倍率（只管速度，不动兵力上限；乱斗不用，见 RecruitmentSystem.growMeleeGarrisons）；见 RecruitmentSystem.recruitSeasonGarrison。
         * 边境城：路网直连的据点里有别家势力。
         * 保持 1：开局几乎每城都是边境，边境 >1 等于全图加兵；「边境比内地快」靠内地放慢实现，总量只减不增。
         */
        BORDER_RECRUIT_MULT: 1,
        /** 内地城驻军够基础治安兵（开局驻军）以后的增兵倍率；不够时照常 ×1 */
        INTERIOR_RECRUIT_MULT: 0.5,
    };
    static SIEGE = {
        /**
         * 攻城停步 / 敌城 ZOC（经纬度欧氏°）。
         * 2026-08-04：0.1→0.15（略拉远，减轻叠进放大城图；勿再抬到 0.38 档）。
         * 连带 PASS_RADIUS / 路网截尾 / AI 抵达圈。
         */
        COMBAT_RADIUS: 0.15,
        DEFAULT_CITY_TROOPS: 1000
    };
    /** 离路行军：当前位置接入道路折线的距离阈值（LatLng 欧氏，约 5.5 km） */
    static ROAD = {
        JOIN_EPS: 0.05,
    };
    static LEGION = {
        SPLIT_BUFFER: 1000,
        /** @deprecated 季末补兵见 CityConfig */
        RECRUIT_PER_SEASON: 1000,
        /** 自建军团最低出兵数（军团成立绝对底线） */
        MIN_ARMY_SIZE: 5000,
        /**
         * 军团**战后**兵力跌破此值 → 撤回出发城解散、兵力并入驻军。
         * 🔴 [2026-09-03 主人重申] 只认战后，**行军中不算**。阈值判定由 Army.weakCheckAfterBattle
         *    这道闸门控，一场仗只判一次；行军减兵把兵磨到 5000 以下不会让军团掉头回家。
         */
        DISBAND_TROOP_THRESHOLD: 5000,
        /** 兵力低于此值时进攻锚点改用本城（弱兵收缩防线，回程补兵） */
        HOME_ANCHOR_TROOP_THRESHOLD: 20000,
        /** 沙盒地图上同时存在的军团硬上限（军情面板滑条仍可在 10–99 实时调整） */
        MAX_ACTIVE_LEGIONS: 24,
        /** 首次出兵错峰：每隔 N ms 放行一批，让军团陆续登场而非同帧爆出 */
        INITIAL_SPAWN_INTERVAL_MS: 200,
        /** 首次出兵错峰：每批最多生成几支 */
        INITIAL_SPAWN_PER_TICK: 1,
        /** 开局集结待命时长 (ms)：首发军团全部生成后在都城列阵不动，到点选定跟随军团 + 全军同时拔营。 */
        INITIAL_DEPLOY_HOLD_MS: 5000,
        /** 每季（季度）最多新组建军团数（季末 trySpawnLegions） */
        MAX_LEGIONS_SPAWN_PER_SEASON: 2,
        /** 军团战败后尸体/阵亡动画保留时长 (ms) */
        CORPSE_DISPLAY_MS: 15000,
        /** 尸体消失前最后 N ms 逐渐淡出（0 = 不淡出，直接消失） */
        CORPSE_FADE_OUT_MS: 5000,
        /** 回城解散、隐匿等非战死消失的渐隐时长 (ms) */
        DESPAWN_FADE_OUT_MS: 5000,
        /** 跟随军阵亡后，镜头停留多久再自动切到兵力最多的军团 (ms)。
         *  同时是 13 野战结束后战场残局（尸体烙图）的保留时长（两者必须同长："残局停留 → 直接切新军团"一气呵成）。
         *  🔴 [2026-10-03 主人令「改为 2 秒」] 原 5000 → 3000 → 2000。
         *  🔴 [2026-10-26 主人令「之前不是有停留时间吗」「只要前者，只改停留」] 恢复 5 秒（只调停留画面，不加战斗禁入窗口）。
         *  🔴 [2026-10-27 主人令「战斗结束后，有个停留时间，请缩短」] 5 秒 → 3 秒。 */
        FOLLOW_SWITCH_DELAY_MS: 3000,
        /** 各类型据点最低出兵阈值（armySize = 驻军 × 0.9，须 ≥ 此值才可出兵）。统一 5000（与军团成立绝对底线一致）。 */
        CITY_MIN_SPAWN_TROOPS: {
            small_city: 5000,
            medium_city: 5000,
            big_city: 5000,
            pass: 5000,
            region_center: 5000,
            stockade: 5000,
        } as const,
        /** 可出兵据点：大城、中城、小城、城寨、关隘（关隘守城仍有 PASS_GARRISON_MULT 加成） */
        SPAWN_CITY_TYPES: ['big_city', 'medium_city', 'small_city', 'stockade', 'pass'] as const,
        // 🔴 [2026-12-27 主人令「删除一支军团最多 10 万人」] 军团不设兵力上限，城里能带多少就是多少
    };
    /** 乱斗游戏时间：现实 1 分钟 = 游戏 1 年（1x 倍速） */
    static TIME = {
        /** 1 季 = 15 游戏秒（1x 下 = 现实 15 秒） */
        SEASON_DURATION: 15,
        SEASONS_PER_YEAR: 4,
        /** 1 年 = 4 季 = 60 游戏秒（1x 下 = 现实 60 秒） */
        YEAR_DURATION: 60,
        /** 战后驻留（游戏秒） */
        POST_BATTLE_REST: 4,
        /** 顶部竹简时间轴：公元前335年亚历山大巴尔干战役起 → 公元1912年
         *  🔴 [2026-09-25 主人「开局年份得提前到公元前335年，起点改成马其顿本土」] -334 → -335（补海姆斯山、佩利昂、底比斯三场） */
        // 🔴 [2026-10-20 主人令「把历史模式开局起始年，改为-832年，可以直接接尹吉甫任务」] -845 → -832（吉甫登场年）
        // 🔴 [2026-10-20 主人令「历史模式，为了让开局丰富些，把开局设为前800年」] -832 → -800
        // 🔴 [2026-11-11 主人定「还是前500年吧」] -800 → -500（开局 90 位武将；开局这批的排队/分批退场见 generalOnStage.getCentenarianStageWindow）
        // 🔴 [2026-11-12 主人令「全局设为前550年」] -500 → -550（对齐战争编年史第一段：前550 帕萨尔加德之战）
        TIMELINE_START_YEAR: -550,
        TIMELINE_END_YEAR: 1912
    };
    static COMBAT = {
        /**
         * 战斗时长（2026-08-04 主人定：双将战按兵力比动态 10–30 秒，取代固定 30 秒）：
         *   双方都有将 → 兵力比动态：1:1 = 30 秒（三幕墙钟预算 12+12+6：开战句 / 双方技能 / 溃败），
         *                 兵力每翻一倍 −6.7 秒，≥8:1 贴 10 秒地板（1万 vs 5万 ≈ 14.5 秒）。
         *   其余一切   →  9 秒（一方有将、纯兵对砍）。
         * 导演/剧本时长也钳制在 [9, 30]。
         * ⚠️ 2026-08-09 曾翻倍到 30–60/封顶 90（为拉长 13 演出），主人纠正：13 是独立视觉演出，
         *    引擎时长影响所有双将战（8/9/10 也在内），不许动——已改回 10–30。
         */
        BATTLE_DURATION_BOTH_GENERALS_SEC: 30,
        /** 双将战时长地板：兵力比再悬殊也至少打 10 秒（2026-08-04 主人定） */
        BATTLE_DURATION_MIN_RATIO_SEC: 10,
        BATTLE_DURATION_PARTIAL_GENERAL_SEC: 9,
        /**
         * 每编入一只援军给双将战加的秒数（2026-07-27 主人定）。
         * 累加：来 N 只 = 兵力比基础(10–30) + 10×N，攻守双方的援军都算，封顶 BATTLE_DURATION_MAX_SEC。
         * 只作用于双将战；9 秒的非双将战不加（但援军带将把战斗变成双将战时，按双将走）。
         */
        BATTLE_DURATION_REINFORCEMENT_BONUS_SEC: 10,
        /** 时长封顶（游戏秒）：援军加时最多加到这里，3 只即到顶 */
        BATTLE_DURATION_MAX_SEC: 60,
        /**
         * [2026-08-10 13 准入门槛] 任一方总兵力低于此数 → **不进 13 战术层**（主人定）。
         * 小仗不值得让全世界停下来看一场；不进的战斗照旧按引擎动态时长后台推进。
         * 与「双将战 + 跟拍」是并列的准入条件，三条全满足才进。
         *
         * 🔴 [2026-09-15 主人定]「进入战术模式的条件也改为大于 5000」——从 1 万下调到 5000，
         *    与据点出兵门槛（`LEGION.CITY_MIN_SPAWN_TROOPS` 五种城型统一 5000）对齐：
         *    出得了兵的规模就该打得进战术层，两个门槛不该各说各话。
         *    判据是 `>=`（与出兵门槛同口径，5000 兵整正好够）。
         */
        SCENE13_MIN_TROOPS: 5000,
        /**
         * 🔴 [2026-10-27 主人令「所有成名战攻守双方兵力必须上万；不上万的兵力不能算经典战役、也不算成名战
         *    （斯巴达三百不能只放三百）」] 经典战双方最少 1 万；最多 3 万，同史书战役（2026-11-22 主人令海陆统一）。
         * 先按原有史书比例整体缩放，比例太极端（如 800 : 30000）时退化为各自夹取。
         */
        FIRST_BATTLE_MIN_TROOPS: 10000,
        FIRST_BATTLE_MAX_TROOPS: 30000,
        /** 战术层时间微调倍率：1.0 = 真实秒。调小 = 慢镜头（战斗随之变长）｜🔴 2026-10-11 主人令「试 1.2」：1.0 → 1.2
         *  ｜🔴 [2026-10-13 主人令「改为*1.5」] 1.2 → 1.5（战术层所有兵种动作与计时一律 ×1.5）
         *  ｜🔴 [2026-11-04 主人令「既然要统一，就都统一」] 1.5 → 1.7＝DE「正常」游戏速度（1 真实秒 = 1.7 游戏秒） */
        SCENE13_TIME_SCALE: 1.7,
        THRESHOLD_SMALL: 20000,
        THRESHOLD_LARGE: 100000,
        /**
         * 战后恢复（2026-06 统一）：胜方恢复本场战损的 30%（野战/攻城/关隘同率）。
         * 注：本作机制为败方全灭（部队解散/彻底溃败），此 30% 的伤兵与收编恢复仅对胜方生效。
         */
        POST_BATTLE_RECOVERY_RATE: 0.3,
        /** @deprecated 推演/旧代码兼容；一律读 POST_BATTLE_RECOVERY_RATE */
        POST_BATTLE_RECOVERY: {
            field: 0.3,
            pass: 0.3,
            small_city: 0.3,
            stockade: 0.3,
            medium_city: 0.3,
            big_city: 0.3,
        } as Record<string, number>,
        MIN_SURVIVAL_TROOPS: 0.1,
        /** 有效战力随机系数 [0.8, 1.2]：开战整侧掷一次；援军编入再掷一次（系统技「合兵一处」） */
        LUCK_MIN: 0.8,
        LUCK_MAX: 1.2,
        /**
         * 开战编入半径（经纬度欧氏°；开战瞬间 + 每 0.2s 圈内扫描）。
         * 2026-08-04：0.3→0.35，略大于 COMBAT_RADIUS(0.15) 与排队环。
         */
        BATTLE_JOIN_RADIUS: 0.35,
        /**
         * 精锐环（第 7 环）战力乘数 T0→T4，无精锐 ×1.0（AGENTS.md §12.3.1）。
         * 引擎 GeneralSkillCombat.getElitePowerMult 与面板 CultureCombat.getEliteCombatMultiplier 同读此表。
         * ⚠️ 精锐环只有这 5 个档：2026-08-01 删除了并列的 CAMPAIGN_LEGION_MULT=1.2（远征/兜底），
         *    它自 2026-07-24 起就不进引擎、只在面板角标显示，属纯误导。禁止再加任何第 6 个乘数进本环。
         */
        ELITE_TIER_MULT: [1.5, 1.4, 1.3, 1.2, 1.1] as const,
        /**
         * 以战养战：远离己方据点时，每秒恢复 = 军团上限 × 此系数（游戏秒）。
         * FollowResupplySystem 与模拟器共用；连战模拟 tick 秒数见 TIME.POST_BATTLE_REST。
         */
        FIELD_RESUPPLY_RATE_PER_CAP_PER_SEC: 0.00015,
    };
    /**
     * 行军减兵（远输困境）v2（2026-07-21 主人定稿：时间口径·一视同仁·15 秒整跳）：
     *   每个军团维护 timeSinceSupply——自最后一次途经己方据点半径以来的游戏秒数（形成军团即起算）；
     *   陆上超过 FREE_SUPPLY_SEC、海上超过 NAVAL_FREE_SUPPLY_SEC 后，每 ATTRITION_CHUNK_SEC 整跳一次；
     *   连续断粮的减员率逐跳增加：ATTRITION_CHUNK_RATE × 连续跳数，补给后重新从首跳计算；
     *   途经任一己方据点 RESET_RADIUS_KM 内即复位（不要求驻停；攻下敌城变己方城后途经即复位）；
     *   战斗胜利 = 就地进行补给，timeSinceSupply 与整跳计时双双清零（重新计算）；
     *   战斗中照走表（扣减暂停，围城断粮题中之义）；战后休整停表停扣；
     *   允许衰减到 0；归零后走战败销毁流程。
     *   一视同仁：不分步骑水陆——同样的时间窗，速度快者走得更远，速度优势自动转为后勤优势。
     */
    static MARCH_ATTRITION = {
        ENABLED: true,
        /**
         * 🔴 [2026-11-05 主人定] 免费期＝整跳间隔：出发（或离开己方据点半径）后每隔 N 游戏秒减一次，
         *   首跳也在第 N 秒，不再有「免费期过后立刻首跳」。N 按水陆与文化优势取：
         *   陆路普通 15 / 陆路优势 60 / 海路普通 30 / 海路优势 120。
         */
        /** 陆路普通整跳间隔（游戏秒）：15 = 1 个季度 */
        ATTRITION_CHUNK_SEC: 15,
        /** 海路普通整跳间隔（游戏秒）：舰船载粮能力更强，为陆军两倍 */
        NAVAL_ATTRITION_CHUNK_SEC: 30,
        /** 文化优势（陆路）整跳间隔 */
        LAND_ADVANTAGE_CHUNK_SEC: 60,
        /** 文化优势（海路）整跳间隔 */
        NAVAL_ADVANTAGE_CHUNK_SEC: 120,
        /** 首跳减员率：连续断粮每跳再增加一个 15% 档（15%、30%、45%……），补给后重置 */
        ATTRITION_CHUNK_RATE: 0.15,
        /** 途经复位半径（km）：距任一己方（同 factionId）据点 ≤ 此值即 timeSinceSupply 清零（不要求驻停） */
        RESET_RADIUS_KM: 20,
        /** 兵力保底：允许远输减员归零，归零后按战败销毁军团 */
        MIN_TROOPS_FLOOR: 0,
        /** 经纬换算：1 度 ≈ 111 km（全图约定 0.1°≈10–11km；编辑器内联 *111 同源） */
        KM_PER_DEGREE: 111,
        /**
         * 海上行军不减兵文化（66 文化键）：
         *   · 北欧诺斯航海系：VIKINGS（维京）、DANES（丹麦）、VARANGIANS（瓦良格）
         *   · 南洋群岛海洋系：MALAY（马来/三佛齐/满剌加）
         *   · 大航海与海洋霸权系：PORTUGUESE（葡萄牙）、SPANISH（西班牙）、ATHENIANS（雅典）
         */
        NAVAL_IMMUNE_CULTURES: [
            'VIKINGS',
            'DANES',
            'VARANGIANS',
            'MALAY',
            'PORTUGUESE',
            'SPANISH',
            'ATHENIANS',
        ] as readonly string[],
        /**
         * 陆地行军不减兵文化（66 文化键）：
         *   · 欧亚草原游牧核心系：MONGOL（漠北蒙古）、XIANBEI（漠南鲜卑）、HUNS（匈人）、
         *     CUMAN（库曼）、CENTRAL_ASIA（中亚）、HEXI（河西走廊）、TURKS（突厥/奥斯曼）
         *   · 东欧草原与北非大漠游牧系：MAGYAR（马扎尔）、BERBER（柏柏尔）
         */
        LAND_IMMUNE_CULTURES: [
            'MONGOL',
            'XIANBEI',
            'HUNS',
            'CUMAN',
            'CENTRAL_ASIA',
            'HEXI',
            'TURKS',
            'MAGYAR',
            'BERBER',
        ] as readonly string[],
    };
    /**
     * 69 文化专属战略特性（2026-10-18 主人定：文化 100% 归属大战略层，不进战斗八环；69 文化一文化一特性）。
     * 前七种是几个文化合用一种，另有七个文化各有一条自己的（见 MELEE_TRAITS，只在乱斗里起作用）：
     *   ① 陆行不减兵（9）：MONGOL, XIANBEI, HUNS, CUMAN, CENTRAL_ASIA, HEXI, TURKS, MAGYAR, BERBER（见 MARCH_ATTRITION.LAND_IMMUNE_CULTURES）
     *   ② 海行不减兵（7）：VIKINGS, DANES, VARANGIANS, MALAY, PORTUGUESE, SPANISH, ATHENIANS（见 MARCH_ATTRITION.NAVAL_IMMUNE_CULTURES）
     *   ③ 山地行军专精（10）：TIBET, BASHU, INCA, MUISCA, MAPUCHE, ARMENIANS, GEORGIANS, THRACIAN, ETHIOPIANS, CELTS（山地行军不减速，见 MOUNTAIN_MARCH_IMMUNE_CULTURES）
     *   ④ 渡海/水网机动（7）：JIANGNAN, HUGUANG, JAPAN, SAXONS, SICILIANS, LATIN, VIETNAMESE（海上移速 ×1.25，见 SEA_SPEED_BONUS_CULTURES）
     *   ⑤ 深沟高垒（11）：BYZANTINE, GERMANIC, BRITONS, BOHEMIANS, KOREA, WESTERN, MAYANS, KHMER, BURMESE, GREECE, BABYLON（据点驻军容量上限 ×1.25，见 CITY_TROOP_CAP_TABLE）
     *   ⑥ 沃野兵源（9）：CENTRAL, WEI, SLAVIC, MUGHAL, BENGALIS, INDIA, AFRICA, TUPI, EGYPT（据点每季募兵 ×1.25，见 RECRUIT_TABLE）
     *   ⑦ 平原疾行（9）：SPARTANS, FRANKS, BURGUNDIANS, GOTHS, POLES, LITHUANIANS, BULGARIANS, NORTHEAST, GURJARAS（平原行军移速 ×1.15，见 PLAIN_SPEED_BONUS_CULTURES）
     */
    static CULTURE_COMBAT = {
        /** ③ 山地行军专精（10 个文化）：山地行军如履平地，按平原速度行进 */
        MOUNTAIN_MARCH_IMMUNE_CULTURES: [
            'TIBET',
            'BASHU',
            'INCA',
            'MUISCA',
            'MAPUCHE',
            'ARMENIANS',
            'GEORGIANS',
            'THRACIAN',
            'ETHIOPIANS',
            'CELTS',
        ] as readonly string[],
        /** ④ 渡海/水网机动（7 个文化）：海上航行移速 ×1.25 */
        SEA_SPEED_BONUS_CULTURES: [
            'JIANGNAN',
            'HUGUANG',
            'JAPAN',
            'SAXONS',
            'SICILIANS',
            'LATIN',
            'VIETNAMESE',
        ] as readonly string[],
        SEA_SPEED_BONUS_MULT: 1.25,
        /** ⑦ 平原疾行（9 个文化）：平原行军移速 ×1.15 */
        PLAIN_SPEED_BONUS_CULTURES: [
            'SPARTANS',
            'FRANKS',
            'BURGUNDIANS',
            'GOTHS',
            'POLES',
            'LITHUANIANS',
            'BULGARIANS',
            'NORTHEAST',
            'GURJARAS',
        ] as readonly string[],
        PLAIN_SPEED_BONUS_MULT: 1.15,
        /** 文化战斗攻防表（已废除：战斗恢复纯正八环，文化不参与战斗环乘算） */
        TIER_TABLE: {} as Record<string, readonly [number, number]>,
        /** 军团全图速度乘数（已废除旧 16 文化圈加速/减速，行军速度由兵种编成与地形特性决定，恒为 1.0） */
        SPEED_TABLE: {} as Record<string, number>,
        /** ⑥ 沃野兵源（9 个文化）：据点每季募兵产速 ×1.25（其余均为 1.00） */
        RECRUIT_TABLE: {
            CENTRAL: 1.25,
            WEI: 1.25,
            SLAVIC: 1.25,
            MUGHAL: 1.25,
            BENGALIS: 1.25,
            INDIA: 1.25,
            AFRICA: 1.25,
            TUPI: 1.25,
            EGYPT: 1.25, // 尼罗河年年泛滥淤田，希罗多德 2.14 说埃及人收成最省力
        } as Record<string, number>,
        /** ⑤ 深沟高垒（11 个文化）：据点驻军容量上限 ×1.25（其余均为 1.00） */
        CITY_TROOP_CAP_TABLE: {
            BYZANTINE: 1.25,
            GERMANIC: 1.25,
            BRITONS: 1.25,
            BOHEMIANS: 1.25,
            KOREA: 1.25,
            WESTERN: 1.25,
            MAYANS: 1.25,
            KHMER: 1.25,
            BURMESE: 1.25,
            GREECE: 1.25,
            BABYLON: 1.25, // 巴比伦双重城墙，希罗多德 1.190 说城中存粮够吃许多年
        } as Record<string, number>,
        /**
         * 七个文化各自专属的一条，看势力的文化，只在乱斗里起作用。
         * 🔴 [2026-12-27 主人「给这七个文化补上新特长，要符合历史」「不要局限在之前的老旧设定，能创新就创新，符合历史，游戏合理就行」]
         */
        MELEE_TRAITS: {
            /** 残部重整：军团战败，开战兵力的两成逃回首都。坎尼之战约八万六千人，逃到卡努西乌姆等地重新编队的约一万四千五百（李维 22.49–54） */
            ROMA: { survivorRate: 0.2 },
            /** 御道：离自家据点 100 公里以内，陆上行军 ×1.25。苏萨到萨第斯有御道驿站（希罗多德 5.52–53） */
            PERSIAN: { homeRoadKm: 100, speed: 1.25 },
            /** 四境重兵：边境据点屯兵屯到上限，别家只屯一半。库思老一世分四方大将镇边，戈尔甘长城、打耳班常驻守军 */
            SASANIAN: { borderFill: 1 },
            /** 乘胜疾追：打赢后一季之内，陆上行军 ×1.5。高加梅拉战后亚历山大追出六百斯塔德，次日到阿尔贝拉（阿里安 3.15） */
            MACEDONIAN: { pursuitSec: 15, speed: 1.5 },
            /** 沙海行舟：在热荒漠里行军不断粮，速度 ×1.25。哈立德用骆驼储水，穿叙利亚沙漠入叙利亚 */
            ORIE: { desertSpeed: 1.25 },
            /** 败而复国：亡国后只要有武将歇好了，下一季就优先复国，不用排队。波鲁斯战败，亚历山大让他照旧为王，还添了地（阿里安 5.19） */
            PURU: { restoreFirst: 1 },
            /** 四方朝贡：占着的外族据点，每季出兵 ×1.5。阿兹特克把征服的城邦编成三十八个纳贡行省 */
            AMERICA: { tribute: 1.5 },
        },
        PASS_GARRISON_MULT: 1.2,
        /** 有特殊建筑（城内奇观 CITY_WONDER / 附加奇观 CITY_WONDER_EXTRA）的名城守军额外系数（2026-09-17 主人定：有特殊建筑才算名城） */
        WONDER_CITY_GARRISON_MULT: 1.2,
    };
    // [2026-06-12 删除] static MORALE（士气衰减 + FLANKING 侧翼系数）——全项目零引用的死配置。
    //   主人裁定：点线移动的大战略图无战术战斗界面，士气/侧翼加进来仍是「看数字掉」，
    //   只增 BUG 面无收益。战斗只靠兵力 + 文化五级系数（CultureCombat），保持简单明了。
    //   注：IBattleUnit.morale 字段仍存在但恒为 100、不驱动任何逻辑（拆除需动 5 文件，留作惰性管线）。
    /** 沙盒军团 AI：进攻目标在「道路最近的 N 座敌城」里均匀抽签 */
    static AI = {
        TARGET_NEAR_POOL: 3,
        /**
         * 选目标 / 途中改追：寻附近敌军团（LatLng 欧氏，约 0.8≈90km，贴近 zoom=9 同屏尺度）。
         * 命中则追击接野战；范围内无敌军团再走原「近敌城抽签」。
         * 已锁定据点时也会每帧扫一次，发现敌军则打断攻城改追（见 HasTarget）。
         */
        /**
         * 「打不打得过」闸门（2026-08-12 主人批准）：敌方兵力 > 我方 × 本比值 → 不主动挑它。
         *
         * 🔴 修前**整条选目标链路从不比较兵力**：`TargetEvaluator` 里 troops/garrison 一次都没出现，
         *    `pickNearbyEnemyLegion` 也只判死没死/同不同阵营/距离，于是
         *    5 千残兵会去追 3 万大军、3 万守军的雄关和 5 千残城被抽中的概率完全一样。
         *
         * 🔴 **只是"不主动挑"，不是"不打"**：被动接敌、收复老家不受此闸限制
         *    —— 打仗当然有打不过也得打的时候，这里管的只是「主动挑谁」。
         * 🔴 **筛空一律回落全池**，绝不让军团因为四周全是硬骨头而卡死不动。
         * 🔴 **3.0，推导过程如下**（2026-08-12；曾拍脑袋写 1.5 又写 5.0，两次都没算，勿再乱调）：
         *
         *   有效战力 = 兵力 × 各环乘积（面板"总"）× 运气。两个边界都是可查的：
         *     · 运气：LUCK 五档 0.8/0.9/1.0/1.1/1.2 等概率 → 我最好 ÷ 对方最差 = **1.5 倍**（1/25 概率）
         *     · 各环乘积：实机采样 7 场，范围 **1.08 ~ 3.17**，中位约 2.3
         *   ⇒ 能翻的盘的**理论天花板** = (3.17 / 1.08) × 1.5 ≈ **4.4 倍**，
         *     且需要「我拿最高环 + 对方拿最低环 + 运气两头拉满」三件事同时发生 ≈ 0 概率。
         *
         *   所以「2 万打 9 万」（4.5 倍）实际上打不赢；**把闸门设在分布的极端尾巴上等于没有闸门**。
         *   按胜率取：3 倍 ≈ 一成胜率（需近乎最优环 + 运气帮忙），2 倍很常见，1.5 倍随便打。
         *   取 3.0 = **只挡胜率一成以下的仗，一成以上的以少打多全部放行**。
         *
         *   ⚠️ 那 7 个采样是从截图里读的，不是跑出来的分布。要精调先测「总」的真实分布再动。
         */
        ENEMY_STRENGTH_MAX_RATIO: 3.0,
        HUNT_ENEMY_LEGION_RADIUS: 0.8,
        /** 追击中敌军团跑出此半径则放弃，改选据点（略大于寻敌半径，防边界抖） */
        HUNT_ENEMY_LEGION_ABANDON_RADIUS: 1.1,
        /**
         * 追击目标一直处于交战中、打不起来的最长忍耐时长（毫秒，**墙钟**）。
         *
         * 背景：AI 现在允许把交战中的敌军选为追击目标（闻着血腥味去等残局），但
         * HoldForFieldContact 会 stopMovement 并返回 SUCCESS，行为树不再往下走攻城分支。
         * 若对方在攻城（攻城串行、且原地不动），它既不会被打死也不会跑出放弃半径，
         * 追击方就会永远停在旁边——src/ai/bt 下没有任何超时机制会把它救出来。
         *
         * 取 45s 的依据：双将战固定 30 游戏秒，1x 倍速下等一场打完还有富余。
         * 注意战斗计时是游戏秒（受 timeScale 影响）而本超时是墙钟（与 recentFailedTargets
         * 冷却同源）：低于 1x 倍速时可能在对方打完前就放弃。这是可接受的——
         * 放弃后只是改去打城，目标进 60s 冷却，之后还能再追。
         */
        HUNT_BLOCKED_TIMEOUT_MS: 45000,
        /**
         * 追击走廊（2026-08-06 主人拍板实装，替代「0.8° 内任何敌军都打断攻城」）：
         * 只有挡在行军方向走廊上的敌军才打断攻城，侧翼/身后/城后面的小股不再拉走。
         * 判据（两个同时满足）：① 敌距 ≤ 城距 × HUNT_MAX_DETOUR_RATIO（不绕远路、不追城后面的）；
         * ② 「我→敌军」与「我→目标城」方向夹角 ≤ HUNT_CORRIDOR_HALF_ANGLE_DEG。
         * 只作用于 HasTarget 的打断路径；FindTarget 主动追击（无城目标时）不过滤。
         */
        HUNT_CORRIDOR_HALF_ANGLE_DEG: 45,
        HUNT_MAX_DETOUR_RATIO: 1.0,
        /**
         * 贴身例外半径（2026-09-02 主人「前面的军团不知道扭头攻击」）：
         * 走廊过滤只放行「挡在行军方向前方」的敌军；但敌军已经贴到这个半径内
         * （≈33km，略大于野战接触 0.2°）时，不管方向都扭头迎战——身后追兵贴脸了
         * 还不打，观感就是"蠢"。远处侧翼/身后的小股仍走走廊，不拉走（保住 08-06 拉扯修复）。
         */
        HUNT_CLOSE_EXCEPTION_RADIUS: 0.3,
        /** 行军首段超过此距离（LatLng 单位）时打诊断日志 */
        MARCH_DIAG_FIRST_LEG: 0.35,
        /** 距出兵/驻地据点超过此距离时，寻路优先用当前位置最近城作道路起点（避免野战后折返首都） */
        MARCH_PREFER_NEAREST_START_DISTANCE: 0.15,
        FAILED_TARGET_COOLDOWN_MS: 12_000,
        /** 同一军团同类 AI 日志最短间隔（毫秒） */
        BT_LOG_THROTTLE_MS: 8_000
    };
    /** 跟随军：经过己方据点时从据点抽兵补入（仅相机跟随的一支） */
    static FOLLOW_RESUPPLY = {
        ENABLED: true,
        CITY_MIN_TROOPS: 1000,
        TRANSFER_RATIO: 0.5,
        /** 与 LegionManager 抵达攻城一致：SIEGE.COMBAT_RADIUS + 0.1 */
        get PASS_RADIUS(): number {
            return GameConfig.SIEGE.COMBAT_RADIUS + 0.1;
        },
        /** 扫描间隔（ms），避免每帧复制全图据点列表 */
        SCAN_INTERVAL_MS: 250,
    };
    /**
     * 军团分层（GAME_DIRECTION 改进 B′，2026-06-16）：
     *   有番号据点、&lt;PROMOTE_TROOPS：四档各 25%（在仍可用档位中等概率）；据点将领/精锐各只能出一次。
     *   ≥PROMOTE_TROOPS：在据点配额允许时补精锐/将领（大军规则）。
     */
    static LEGION_TIER = {
        /** 大军线（4 万）：军团长到此线，在据点配额内补精锐番号/将领。与远征无关 */
        PROMOTE_TROOPS: 40_000,
        SPAWN_PLAIN_CHANCE: 0.25,
        SPAWN_ELITE_CHANCE: 0.25,
        SPAWN_GENERAL_ONLY_CHANCE: 0.25,
        SPAWN_ELITE_GENERAL_CHANCE: 0.25,
    };

    /** 异文化占领地起义复国（RebellionSystem） */
    static REBELLION = {
        /** 据点失陷后至少再经过的游戏年数，方可被选为复国目标 */
        MIN_YEARS_AFTER_FALL: 3,
    } as const;
}

/**
 * 钳制到 [floor, 上限] 游戏秒（导演时长 / 事件配置均须走此函数）。
 * @param minSec 可选下限；双将战传 10（BATTLE_DURATION_MIN_RATIO_SEC），默认非双将 9s。
 */
export function clampBattleDurationSec(seconds: number, minSec?: number, maxSec?: number): number {
    const c = GameConfig.COMBAT;
    const floor = minSec ?? c.BATTLE_DURATION_PARTIAL_GENERAL_SEC;
    // 上限默认 30；有援军时由调用方传入放宽后的上限（30 + 10×援军数），否则加时会被这里削回去
    const ceil = maxSec ?? c.BATTLE_DURATION_BOTH_GENERALS_SEC;
    return Math.min(ceil, Math.max(floor, seconds));
}

/** 运气环档距：只出 0.1 的整数档，不出中间小数 */
export const LUCK_STEP = 0.1;

/** 开战 luck：在 [LUCK_MIN, LUCK_MAX] 内按 LUCK_STEP 等概率抽一档（当前 0.8/0.9/1.0/1.1/1.2 五档） */
export function rollCombatLuckMultiplier(): number {
    const { LUCK_MIN, LUCK_MAX } = GameConfig.COMBAT;
    return rollLuckLadder(LUCK_MIN, LUCK_MAX);
}

/** luck 绝对边界（防未来新增技能误传坏值） */
export const LUCK_ABS_MIN = 0.3;
export const LUCK_ABS_MAX = 2.0;

/** 在 [lo, hi] 内按 LUCK_STEP 等概率抽一档；浮点按档距取整，避免 0.30000000000000004 */
function rollLuckLadder(lo: number, hi: number): number {
    const steps = Math.round((hi - lo) / LUCK_STEP);
    if (steps <= 0) return Math.round(lo / LUCK_STEP) * LUCK_STEP;
    const pick = Math.floor(Math.random() * (steps + 1));
    return Math.round((lo + pick * LUCK_STEP) / LUCK_STEP) * LUCK_STEP;
}

/** 在指定区间内按档抽 luck；硬夹到 [LUCK_ABS_MIN, LUCK_ABS_MAX] */
export function rollCombatLuckMultiplierInRange(min: number, max: number): number {
    const lo = Math.max(LUCK_ABS_MIN, Math.min(min, max));
    const hi = Math.min(LUCK_ABS_MAX, Math.max(min, max));
    if (hi - lo < 1e-9) return lo;
    return rollLuckLadder(lo, hi);
}

/** 开战掷有效战力：兵力 × luck（无地形/兵种表） */
export function rollCombatEffectivePower(troops: number): number {
    return troops * rollCombatLuckMultiplier();
}


export const PLAYER_SPEED_TIERS = {
    UNIFIED_MARCH_SPEED: 0.2
};

/**
 * 行军速度（主人 2026-07-09 四系矩阵）。
 * 陆地按 MovementClass × 平原/山地；水域全军统一（登船后兵种加成失效）。
 * 数值为相对 UNIFIED_MARCH_SPEED 的乘数。
 */
export const SEA_SPEED_MULTIPLIER = 1.2;

export const MOVEMENT_MATRIX = {
    /** 平原 2.0（原 2.4）：略微降速，仍快于步骑 1.5；山地 0.9 垫底，步兵 1.1 为山地之王 */
    CAVALRY:  { plain: 2.0, mountain: 0.9 },
    MIXED:    { plain: 1.5, mountain: 0.9 }, // 中原等步骑：平原基准，山地受马辎拖累
    INFANTRY: { plain: 1.4, mountain: 1.1 }, // 日本/川蜀/江南：山地之王
    ELEPHANT: { plain: 1.2, mountain: 0.7 }, // 岭南/滇缅：战略机动笨重
} as const;

/** 玩家战略地图行军倍率，只此三档，不再叠任何加成减成。
 *  2026-12-27 主人先定「平原2.0，山地1.0，海上1.5」，随即改「先都改为2.0试试」→ 三档都是 2.0，嫌快慢只改这一行 */
export const PLAYER_MOVE_SPEED = { plain: 2.0, mountain: 2.0, sea: 2.0 } as const;

/** 地形速度倍率追赶时间常数（游戏秒）：约 0.5s 内贴近目标，消平原↔山地硬切 */
export const TERRAIN_SPEED_LERP_TAU_SEC = 0.5;
/** 平原/山地翻转确认帧数：hex 边界抖动时不立刻改目标倍率 */
export const LAND_TERRAIN_FLIP_CONFIRM_FRAMES = 4;

/**
 * @deprecated 旧地形×骑兵叠乘表；新逻辑用 MOVEMENT_MATRIX + SEA_SPEED_MULTIPLIER。
 * 保留字段供对照/旧脚本，Army 已不再读取。
 */
export const MARCH_SPEED_MULTIPLIERS = {
    TERRAIN: {
        mountain: 1.0,
        plain: 1.5,
        sea: SEA_SPEED_MULTIPLIER,
    },
    CAVALRY_LAND: {
        current: { mountain: 1.5, plain: 2.0 },
        conservative: { mountain: 1.2, plain: 1.5 },
    },
    USE_CONSERVATIVE_CAVALRY_PRESET: false,
} as const;

export const GAME_CONSTANTS = {
    UI_UPDATE_INTERVAL: 100,
    TOTAL_NPC_COUNT: 50
};
