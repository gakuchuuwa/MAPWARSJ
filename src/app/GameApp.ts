import { GameMap } from '../map/GameMap';
import { CityManager } from '../world/CityManager';
import { CityAssetManager } from '../assets/CityAssetManager';
if (import.meta.env.DEV) {
    void import('../utils/FlagTextDebug');
}
import { GridManager } from '../core/GridManager';
import { FactionManager } from '../world/FactionManager';
import { initializeGlobalUnitRenderer } from '../map/UnitRenderer';
import { GlobalUnitRenderer } from '../map/GlobalUnitRenderer';
import { SpeedOverlayRenderer } from '../map/SpeedOverlayRenderer';
import { LandSeaBoundaryLayer } from '../map/LandSeaBoundaryLayer';
import { TerrainSpeedSystem } from '../core/TerrainSpeedSystem';
import { TerrainOverrideManager } from '../editors/TerrainOverrideManager';
import { LandSeaSystem, LandTerrainSystem } from '../world/land-sea';
import { Season, TimeSystem } from './TimeSystem';
import { HistoricalEventManager } from '../events/HistoricalEventManager';

import { CombatSystem } from '../combat/CombatSystem';
import { CityEditor } from '../editors/CityEditor';
import { VectorRoadEditor } from '../roads/VectorRoadEditor';
import { ArmyEditor } from '../editors/ArmyEditor';
import { UnifiedEditorManager } from '../editors/UnifiedEditorManager';
import { SimpleVectorRoadRenderer } from '../roads/SimpleVectorRoadRenderer';
import { FACTIONS } from '../data/factions';
import { STARTING_CAPITALS } from '../data/StartingCapitals';
import { FactionTintSystem } from '../systems/tinting/FactionTintSystem';
import { TerritorySystem } from '../systems/TerritorySystem';
import { CITIES_V2 as CITIES } from '../data/cities_v2';
import { GAME_CONSTANTS, GameConfig, MOVEMENT_MATRIX, PLAYER_SPEED_TIERS } from '../config/GameConfig';
import { AIController, RecruitmentSystem } from '../ai';
import { FollowResupplySystem } from '../legion/FollowResupplySystem';
import { roadRegistry } from '../roads/RoadRegistry';
import { RebellionSystem } from '../systems/RebellionSystem';
import { initializeTradeTrafficLayer } from '../map/TradeTrafficLayer'; // [2026-08-31] 战略地图商贸交通层
import { initializeAnimalAmbientLayer } from '../map/AnimalAmbientLayer'; // [2026-08-31] 战略地图野生动物生态层
import { initializeCityLifeAmbientLayer, setCityLifePresenceFilter } from '../map/CityLifeAmbientLayer'; // [2026-10-26] 战略地图 67 文化据点民生生态层

// [NEW] Visual Renderers
import { GameUIManager } from './GameUIManager';
import { GameInputManager } from './GameInputManager';
import { CombatUI } from '../ui/CombatUI'; // [NEW]
import { BattleSceneLayer } from '../ui/BattleSceneLayer'; // [2026-08-09] 独立战斗场景（空壳）
import { Scene13WarLayer } from '../ui/Scene13WarLayer'; // [2026-08-11 13 v2] 出兵口互攻演出层
import { NavalWarLayer } from '../naval/NavalWarLayer'; // [2026-11-16] 舰队对舰队的海战场面
import { GameTimeHUD } from '../ui/GameTimeHUD';
import { WorldMiniMap } from '../ui/WorldMiniMap';
import { HISTORICAL_FACTION_COLORS } from '../data/HistoricalFactionColors';
import { BrawlFeedPanel } from '../ui/BrawlFeedPanel';
import { isRegionCenter, REGION_LABELS, type RegionType } from '../systems/RegionSystem';
import { Army } from '../legion/Army';
import { setDefeatCooldownTimeSource } from '../legion/DefeatCooldown';
import { PerformanceMonitor } from '../debug/PerformanceMonitor'; // [PERF]
import { CameraFollowUI } from '../ui/CameraFollowUI'; // [NEW] 军团跟随视角
import { ZoomController } from './ZoomController'; // 自动缩放控制
import { GarrisonCityZoom } from './GarrisonCityZoom'; // 停驻放大据点
import { ZoomPerfProbe } from '../debug/ZoomPerfProbe'; // 缩放卡顿自动采样（仅 DEV）
import { StreamModeToggle } from '../ui/StreamModeToggle'; // 直播模式（隐藏开发 UI）
import { initUnattendedStream, isQuickBattleMode } from './UnattendedStream'; // 无人值守直播（?stream=1）
import { GameSaveManager } from './GameSaveManager'; // 世界存档（跨天续摊）
// [2026-09-05 玩家] 乱入者：单骑 / 据点任务 / 面板 / 战术模式操控
import { PlayerHero } from '../player/PlayerHero';
import { PlayerQuestSystem } from '../player/PlayerQuestSystem';
import { PlayerHUD } from '../player/PlayerHUD';
import { PlayerScene13Control } from '../player/PlayerScene13Control';
import { PLAYER_START_CITY_ID, PLAYER_START_OFFSET, PLAYER_CITY_ARRIVE_DIST, PLAYER_HERO_SPEED_MULT } from '../player/PlayerConfig';
import { getEuclideanDistance } from '../core/DistanceUtils';
import type { LegionManager } from '../legion/LegionManager';
import { SaveLoadUI } from '../ui/SaveLoadUI'; // 存档/读档界面
import { audioManager, type AudioManager } from '../audio/AudioManager';
import { speechAnnouncer, type CaptureJu } from '../audio/SpeechAnnouncer';
import { gameLog } from '../utils/GameLogger';
import { tickGameAppFrame, tickGameLogicOnly, panByThrottledMoveEnd } from './GameAppLoop';
import { exposeGameAppGlobals } from './GameAppExpose';
import { wireGameAppCombatUiHooks, wireGeneralSkillCombat } from './boot/GameAppCombatHooks';
import { handleGameAppCityEditorSave, loadGameAppCityData } from './boot/GameAppCityLoader';
import { setupGameAppMapListeners } from './boot/GameAppMapListeners';
import { ScriptCityVisibility, findCurrentScriptEventCity, scriptEventStartCityId } from '../events/scriptCityVisibility';
import { syncScriptHistoricalOwners } from '../events/scriptHistoricalOwnersSync';
import { syncScriptBuildingStyles } from '../events/scriptBuildingStylesSync';
import { syncCityFoundedTypes } from '../events/cityFoundedTypeSync';
import { refreshEraFactionDisplays, isFactionIdle } from '../data/eraFactionDisplay';
import { syncCentenarianGeneralOwners, resetCentenarianGeneralOwnersForYearJump } from '../events/centenarianGeneralOwnersSync';
import { setScriptYearProvider, setCentenarianYearProvider, setActiveLegionGeneralChecker, setGameModeProvider, setFirstBattleStatusProvider, isGeneralOnStage, getGameMode } from '../data/generalOnStage';
import { getGeneralFirstBattle, isFirstBattleDoneForBattle } from '../data/GeneralFirstBattles';
import { getCityAnchoredGenerals } from '../data/CityGeneralBridge';
import { chronicleOwnershipAt, firstChronicleEvent, isChronicleActive, onChronicleEventConcluded, startChronicle } from '../data/chronicle/ChronicleDirector';
import { cityExistsInYear } from '../events/cityInYear';
import { armChronicleOpening, releaseChronicleOpeningBootHold } from '../data/chronicle/ChronicleOpening';
import { setWonderGateYearProvider } from '../data/wonderFoundedYears';
import { applyCityDisplayNames, syncCityEraDisplayNames } from '../events/cityDisplayNamesSync';
import { onBattlefieldFought } from '../events/battlefieldState';
import { setScriptPeriodProvider, setScriptCommanderUnitResolver, setScriptEventStartResolver, setScriptSiegeDefenderResolver, isScriptPeriod } from '../events/scriptPeriod';
import { setCityStyleSessionSeed } from '../systems/cityWallShared';
import { ViewerLive } from '../live/ViewerLive';
import { syncMeleeRandomOwners } from '../events/meleeRandomOwners';
import { clearAllFieldDefeats } from '../legion/FieldDefeatRecord';
import { setCityOwnerProvider, getFactionIdOfGeneral } from '../data/FactionGenerals';
import { isBlankRebelFaction } from '../data/RebelFaction';
import { ViewerLivePanel } from '../live/ViewerLivePanel';
import { YouTubeOfficialBridge } from '../live/YouTubeOfficialBridge';
import {
    setupGameAppVisibilityHandler,
    setupGameAppBackgroundHeartbeat,
    showGameAppErrorOverlay,
    markGameAppBooted,
    showLoadingOverlay,
    hideLoadingOverlay,
    setLoadingMessage,
    setLoadingProgress,
    yieldToBrowser,
} from './boot/GameAppBootUtils';

export { STARTING_CAPITALS } from '../data/StartingCapitals';

/** 剧本模式开局：玩家出生点离归属武将所在城的距离（度，≈65 公里） */
const SCRIPT_SPAWN_DIST_DEG = 0.6;
/** 编年史开局「离主将据点约 200 公里」的兜底距离（路网找不到远城时用）
 *  ⚠️ [2026-11-14 主人令「把人物起始位置设计到君士坦丁堡」] 历史模式开局已固定出生在君士坦丁堡
 *  （`PLAYER_START_CITY_ID`），下面这两条「按赶路时长挑城」的口径不再是开局路径。 */
const CHRONICLE_SPAWN_DIST_DEG = 1.8;
/** 🔴 [2026-11-13 主人令「人物起始位置和第一个人物地点放远一点」「30 秒左右移动到武将处」] 开局沿陆路约走这么多秒才到第一位主将 */
const CHRONICLE_SPAWN_TRAVEL_SEC = 30;

declare global {
    interface Window {
        game: GameApp;
        // ...
    }
}

export class GameApp {
    public map!: GameMap;
    private factionManager!: FactionManager;
    public cityManager!: CityManager;
    private gridManager!: GridManager;
    public combatSystem!: CombatSystem;
    public cityEditor!: CityEditor;
    public roadEditor!: VectorRoadEditor;
    // 🔴 [2026-08-25] 海路编辑器已并入 roadEditor（面板顶部「🛣️ 陆路 / 🚢 海路」切换）。
    //    不再单独 new —— 两个实例并存会各自 enableCitySelection 抢城市点击。
    private unifiedEditorManager!: UnifiedEditorManager;
    public timeSystem!: TimeSystem;
    public historicalEventManager!: HistoricalEventManager;
    public speedOverlay!: SpeedOverlayRenderer;
    /** 海陆分界调试图层（默认关闭，调试面板 🧭 海陆分界线） */
    public landSeaBoundary!: LandSeaBoundaryLayer;
    private overrideManager!: TerrainOverrideManager;

    // [AI System]
    public aiController!: AIController;
    public recruitmentSystem!: RecruitmentSystem;
    private followResupplySystem!: FollowResupplySystem;
    public rebellionSystem!: RebellionSystem;

    // [REFACTORED]
    private uiManager!: GameUIManager;
    private inputManager!: GameInputManager;
    public combatUI!: CombatUI; // [NEW]
    public battleScene!: BattleSceneLayer; // [2026-08-09] 独立战斗场景（空壳）：上层画布 + 下层冻结地图背景
    /** [2026-08-11 13 v2] 出兵口互攻演出层（替代旧剧本法编队演出，只画精灵） */
    public scene13War!: Scene13WarLayer;
    /** 🔴 [2026-11-16 主人定] 舰队对舰队的海战场面（10 船对 10 船，自动打） */
    public navalWar!: NavalWarLayer;
    private gameTimeHUD!: GameTimeHUD;
    private worldMiniMap: WorldMiniMap | null = null;
    public brawlFeedPanel!: BrawlFeedPanel; // 军情播报经 window.game 调用
    public roadRenderer!: SimpleVectorRoadRenderer;
    public cameraFollowUI!: CameraFollowUI; // [NEW] 军团跟随视角
    public zoomController!: ZoomController; // 自动缩放（规则见 ZoomController 文件头）
    public garrisonCityZoom!: GarrisonCityZoom; // 跟拍军团停驻据点时放大据点（见 GarrisonCityZoom 文件头）
    public tacticalModeEnabled: boolean = true; // 是否进入战术模式（zoom13 微观战斗），调试面板开关
    public audioManager: AudioManager = audioManager;
    public saveManager!: GameSaveManager; // 世界存档（跨天续摊）
    // [2026-09-05 玩家] 乱入者
    public playerHero: PlayerHero | null = null;
    /** 剧本期据点显示（只显示剧本事件用到的据点） */
    public scriptCityVisibility: ScriptCityVisibility | null = null;
    public playerQuests: PlayerQuestSystem | null = null;
    public playerHUD: PlayerHUD | null = null;
    public playerScene13Control: PlayerScene13Control | null = null;

    // Game Loop
    public lastFrameTime: number = 0;
    public animationFrameId: number | null = null;

    // [PERF] Performance Monitor
    public perfMonitor: PerformanceMonitor = PerformanceMonitor.getInstance();



    constructor() {
        // UI Initialization moved to GameUIManager
        // Expose game instance globally
        window.game = this;
        this.audioManager.initialize();
    }

    /**
     * [DIRECTOR API] Expose LegionManager for Cinematic Manager
     */
    public get legionManager() {
        return this.historicalEventManager?.getLegionManager();
    }



    public async start() {
        showLoadingOverlay();
        try {
            gameLog('startup', 'Game starting...');
            this.perfMonitor.markBootPhase('GameApp.start');

            // 开发期整页刷新闸门：必须在 boot **最前面**上报，不能等 boot 走完。
            // [2026-08-10 修·双重启根因] 原挂在 boot 末尾（约 11s 后才发出首次 fresh 上报），
            // 而 vite.config 的看门狗在「老页面最后一次心跳 +15s」就把积压刷新补发出来
            // （心跳 5s 一次 → 实际只剩 10~15s）。两个数字贴着，boot 慢一点就输 →
            // 手动 F5 后又被补发刷一次 = 主人反馈的「刷新页面要重启两次」。
            // 不依赖 game/timeSystem：shouldBlock 读不到就返回 false，
            // timeSystem 由 ReloadGate 心跳里的 tryHookPauseChange 后补挂钩。
            // 动态 import 保证生产构建整块剔除。
            if (import.meta.env.DEV) {
                void import('../dev/ReloadGate').then((m) => m.initReloadGate()).catch(() => {});
            }

            // [FIX] FactionManager 必须先初始化，preloadFlags 内部会读 factionManager.getFactionColor
            // 否则 getFactionColor 在染色前不可用。
            this.factionManager = new FactionManager(FACTIONS.length);
            FACTIONS.forEach(f => this.factionManager.addFaction(f));

            const cityById = new Map(CITIES.map((c) => [c.id, c]));
            const capitalByFaction = new Map<string, { lat: number; lng: number }>();
            for (const f of FACTIONS) {
                const capCityId = STARTING_CAPITALS[f.id];
                const city =
                    (capCityId ? cityById.get(capCityId) : undefined) ??
                    CITIES.find((c) => c.factionId === f.id);
                if (city) capitalByFaction.set(f.id, { lat: city.lat, lng: city.lng });
            }
            this.factionManager.assignSpatialColors(capitalByFaction);

            FactionTintSystem.bindFactionManager(this.factionManager);
            CityAssetManager.bindFactionManager(this.factionManager);

            // 🔴 [2026-10-25 主人令「删除起义势力」] 起义占位势力 panjun 已删除，不再进 activeFactions；
            //    特殊势力只有叛军 panshu（无字旗、不能出征、兜底「没有武将的据点」）。
            // 🔴 [2026-10-26 主人报「还有很多类似问题（旗帜没有色）」]
            //    原 activeFactions 只取「cities_v2 原主的势力」：**没有原主城的势力**（新建势力、无城小势力）
            //    既没有启动占位旗 CSS、也不进 deferred 染色队列 —— 乱斗/易手后它们占到的城，旗面就一直是空的。
            //    改为**全部正规势力 + panshu**，占位与染色队列全覆盖。
            const activeFactions = [...new Set([...FACTIONS.map((f) => f.id), 'panshu'])];
            const flagCities = CITIES.map((c) => ({
                lat: c.lat,
                lng: c.lng,
                factionId: c.factionId,
                region: (c as { region?: string }).region,
            }));
            CityAssetManager.registerFlagCities(flagCities);
            CityAssetManager.prepareDeferredFlagQueue(activeFactions);

            // [OPTIMIZATION-STARTUP] 先出地图+山体，再 await 旗号占位（避免长时间纯黑屏）
            // 开局先加载历史模式出生点一带，避免默认视口的瓦片占用 Worker 和下载连接。
            const openingCity = import.meta.env.DEV ? CITIES.find((city) => city.id === PLAYER_START_CITY_ID) : undefined;
            this.map = new GameMap('map', openingCity
                ? [openingCity.lat + PLAYER_START_OFFSET.lat, openingCity.lng + PLAYER_START_OFFSET.lng]
                : undefined);
            this.perfMonitor.markBootPhase('Leaflet 地图');
            LandSeaSystem.initialize();
            LandTerrainSystem.initialize();
            LandSeaSystem.bindLeafletMap(this.map.getLeafletMap());

            // [2026-08-29] 世界底图气候查找表（冬季积雪/结冰判据，WorldClim 实测气温）：
            //   不阻塞启动，后台加载完成后注入 WorldBaseMap。此前从未加载 → 地中海冬天误判结冰。
            void import('../ui/scene13/WorldBaseMap').then((m) =>
                m.loadWorldBaseData('/world/world-base.png').catch(() => false)
            );

            await yieldToBrowser();
            // 加载动画保持显示，直到据点/UI 全部就绪后再隐藏

            setLoadingMessage('正在整理旗号…');
            setLoadingProgress(15);
            await CityAssetManager.seedBootPlaceholderFlags(activeFactions);

            // 军团贴图延后到首帧之后，避免与旗号 chromaKey 抢主线程
            const tUnitPreload = performance.now();
            void GlobalUnitRenderer.preloadAssets()
                .then(() => this.perfMonitor.noteAsyncWork('unitPreloadWall', performance.now() - tUnitPreload))
                .catch((e) => console.warn('[GameApp] Unit asset preload failed', e));
            this.perfMonitor.markBootPhase('旗号占位');

            // 3. Initialize remaining Core Managers (Lightweight JS)
            this.gridManager = new GridManager(this.map);

            // Listeners
            setupGameAppMapListeners(this);

            // Initialize global unit renderer for NPCs and armies
            initializeGlobalUnitRenderer(this.map);


            // Initialize CombatSystem moved down
            // this.combatSystem = new CombatSystem();

            // Managers & Systems
            // this.contactEngine ... moved down
            this.timeSystem = new TimeSystem();
            this.timeSystem.setCalendarFreezeProvider(() => isChronicleActive());
            // 战败冷却时间源：游戏秒（暂停冻结、倍速加速）
            setDefeatCooldownTimeSource(() => this.timeSystem.getElapsedGameSeconds());

            // [NEW] Sync Time to Map Visuals (Roads/Rivers filtering)
            this.timeSystem.onYearChange((year) => {
                this.map.updateTime(year);
                if (this.gameTimeHUD) {
                    this.gameTimeHUD.updateTime(year, this.timeSystem.getSeason());
                }
                // 🔴 [2026-10-20 主人定] 历史模式跨年：不在世武将的势力名字/旗号换当时代的军团名
                this.syncEraFactionDisplays();
            });
            this.timeSystem.onSeasonChange((season, year) => {
                if (this.gameTimeHUD) {
                    this.gameTimeHUD.updateTime(year, season);
                }
            });
            // [FIX] Initial sync for roads (e.g. hide Qin Direct Road in -236)
            this.map.updateTime(this.timeSystem.getYear());

            // Terrain & Renderers (Independent)
            this.overrideManager = new TerrainOverrideManager();
            TerrainSpeedSystem.initialize(this.overrideManager);

            // Roads Init - 矢量路网图引擎
            setLoadingMessage('正在铺设道路…');
            setLoadingProgress(30);
            gameLog('startup', '🛤️ 正在构建矢量路网图...');
            (window as any).roadRegistry = roadRegistry; // [FIX] Expose for Army.ts
            roadRegistry.initialize(CITIES);
            this.perfMonitor.markBootPhase('矢量路网');

            // [2026-08-31] 战略地图商贸交通层（商队/商船，跟随军团同屏渐显；独立层，不碰现有渲染）
            initializeTradeTrafficLayer(this.map).start();

            // [2026-08-31] 战略地图野生动物生态层（按真实世界分布撒点；独立层，不碰现有渲染）
            initializeAnimalAmbientLayer(this.map).start();
            initializeCityLifeAmbientLayer(this.map).start();

            setLoadingProgress(50);
            // [PERF] yield before heavy city load
            await yieldToBrowser();

            // 5. Initialize City dependent systems
            setLoadingMessage('正在布置城池…');
            setLoadingProgress(65);
            this.cityManager = new CityManager(this.map, this.factionManager);
            // 🔴 [2026-09-19 主人定] 把 TerritorySystem 注入战场图层 —— 攻城战战场要套
            //    **据点样式**（大中小城寨）。据点组装只有 TerritorySystem 这一份，
            //    在战场里重画一套必然会与据点走样。
            this.map.getBattlefieldLayer()?.setTerritorySystem(this.cityManager.getTerritorySystem());
            loadGameAppCityData(this);
            // 叛军旗：画据点前只 await 兜底 1 面，其余 52 面 3s 后后台补满。见 AGENTS.md §10.3
            // 阶段名别再写「52面」——这一相只装 1 面，历史上多次被误读成「叛军旗在干活」，
            // 实际它慢是因为 await 续点被别的长任务插队背锅。
            await CityAssetManager.preloadRebelFlagsForBoot();
            this.perfMonitor.markBootPhase('叛军旗兜底1面');
            await CityAssetManager.onBootMapReady();
            this.perfMonitor.markBootPhase('视口势力旗染色');
            this.cityManager.bindViewportCitySync();
            // 🔴 [2026-10-02 主人定「不要确定随机，要每局随机」] 开局生成每局随机种子，注入据点样式哈希
            setCityStyleSessionSeed(String(Math.floor(Math.random() * 0x7fffffff)));
            setScriptPeriodProvider(() => false);
            // 🔴 [2026-09-23 主人定] 剧本期只显示剧本事件用到的据点（累积显示），剧本结束全部恢复。
            //    玩家对象晚于此处创建 → 取不到时按默认的历史模式算（非剧本期）。
            this.scriptCityVisibility = new ScriptCityVisibility(
                () => this.cityManager.getCities(),
                () => false,
            );
            // 🔴 [2026-10-16 主人定] 剧本模式武将严格按「登场年～卒年」出现：年份 = 当前这一场历史事件的年份
            setScriptYearProvider(() => this.scriptCityVisibility?.getCurrentEvent()?.year ?? null);
            // 🔴 [2026-10-20 主人令「历史模式出城的军团真归秦；乱斗模式一个据点一个武将一个势力，多武将不并存」]
            //    数据层按模式分流（FactionGenerals / Army），玩家对象晚于此处创建 → 取不到按默认历史模式算。
            setGameModeProvider(() => this.playerHero?.autoPlan ?? 'centenarian');
            // 乱斗出将先挑和城主同政权的武将：数据层要知道据点现在归谁
            setCityOwnerProvider((cityId) => this.cityManager?.getCity(cityId)?.factionId ?? null);
            // 🔴 [2026-10-18 主人定] 历史模式：武将按「登场年～百岁（生年+100）」出现，年份 = 当前游戏日历年份
            setCentenarianYearProvider(() =>
                (this.playerHero?.autoPlan ?? 'centenarian') === 'centenarian'
                    ? (this.timeSystem?.getYear() ?? null)
                    : null,
            );
            // 🔴 [2026-11-10 主人令「到年纪的武将改为，等军团完全被打败了，再退场」]
            //    已满退场年纪但仍有未战败军团在场的武将继续留在场上，直至该军团覆灭
            setActiveLegionGeneralChecker((generalId) => {
                const armies = this.historicalEventManager?.getLegionManager()?.getArmies();
                if (!armies) return false;
                return armies.some(
                    (a) => !a.isDestroyed && a.type === 'legion' && a.generalId === generalId && (a.getTroops() > 0 || a.getIsInCombat()),
                );
            });
            // 🔴 [2026-11-11 主人定「只用于开局这批」] 开局这批名将：经典战没打不退场、打过等军团战败退场（见 getCentenarianStageWindow）
            // 🔴 [2026-11-11 一名将多场] 还有没接的经典战＝pending，全部接过＝done
            setFirstBattleStatusProvider((generalId) =>
                getGeneralFirstBattle(generalId)
                    ? (isFirstBattleDoneForBattle(generalId) ? 'done' : 'pending')
                    : 'none',
            );
            // 🔴 [2026-09-25 主人定「写剧本的时候，战略地图上据点的旗帜上的字，应该符合历史」]
            //    剧本期据点旗号换成那一年的史实归属（scriptHistoricalOwners.ts），切回乱斗原样换回。
            //    唯一一份定义 = `syncScriptOwners()`（年份每场在前进，故开局、切模式、打完一场都要重跑）。
            // 🔴 [2026-11-24 主人定·据点显示规则] 历史模式（编年史主线）按当年游戏年份过 cityExistsInYear：
            //    据点从「建城年（史书首次提到）与挂此据点武将最早登场年」中更早的那年起才显示，之前整座不画（连名字）。
            //    原来历史模式下 scriptCityVisibility 的 isScriptPeriod 恒为 false，全部据点一律显示（前550年就有玉门关、敦煌）。
            //    按年份缓存：渲染每帧都会问，逐城查武将登场年太费。
            let visYear = NaN;
            const visCache = new Map<string, boolean>();
            const chronicleCityVisible = (city: { id: string }): boolean | null => {
                if (!isChronicleActive()) return null;
                const y = this.timeSystem.getYear();
                if (y !== visYear) { visYear = y; visCache.clear(); }
                let v = visCache.get(city.id);
                if (v === undefined) { v = cityExistsInYear(city.id, y); visCache.set(city.id, v); }
                return v;
            };
            this.cityManager.setVisibilityFilter((city) => chronicleCityVisible(city) ?? this.scriptCityVisibility!.isCityVisible(city));
            // 🔴 [2026-09-27 主人定「全图的据点名称都显示出来，样貌按年代」]（剧本模式）
            //    渲染放宽到全库（名字都要看得见）；样貌照旧由年代闸门决定 —— 不过闸的只画灰字名字。历史模式按上面的规则整座不画。
            this.cityManager.setRenderFilter((city) => chronicleCityVisible(city) ?? true);
            TerritorySystem.setSpriteFilter((city: any) => chronicleCityVisible(city) ?? this.scriptCityVisibility!.isCityVisible(city));
            setCityLifePresenceFilter((cityId) => {
                const c = this.cityManager.getCity(cityId);
                return !c || this.cityManager.isCityRenderable(c);
            });
            // 🔴 [2026-09-23] 剧本期：当前这一场归属武将的军团出发据点（事件 startCityId）
            setScriptEventStartResolver(() => {
                const ev = this.scriptCityVisibility?.getCurrentEvent();
                // 写明的出发据点，或同一武将上一场打完的地方（见 scriptEventStart.ts）
                const cityId = ev?.generalId ? scriptEventStartCityId(ev, this.cityManager.getCities()) : null;
                return ev?.generalId && cityId ? { generalId: ev.generalId, cityId } : null;
            });
            // 🔴 [2026-09-25] 剧本期攻城战：被攻那座城的守将 = 事件写的守将（见 scriptPeriod.getScriptSiegeDefenderGeneral）
            setScriptSiegeDefenderResolver((cityId) => {
                const sd = this.scriptCityVisibility?.getCurrentEvent()?.siegeData as { defenderCityId?: string; defenderGeneralId?: string } | undefined;
                return sd?.defenderCityId === cityId ? sd.defenderGeneralId ?? null : null;
            });
            // 🔴 [2026-09-23] 剧本期：当前这一场归属武将的主将队兵种（事件 commanderUnit）
            setScriptCommanderUnitResolver((generalId) => {
                const ev = this.scriptCityVisibility?.getCurrentEvent();
                if (!ev) return null;
                if (ev.generalId === generalId) return ev.commanderUnit || null;
                // 对手一方主帅：foeCommanderUnit（第十队必须是英雄）
                const d = ev.siegeData ?? ev.fieldBattleData;
                const isFoe = !!d && generalId !== ev.generalId
                    && (d.attackerGeneralId === generalId || d.defenderGeneralId === generalId);
                return isFoe ? (ev.foeCommanderUnit || null) : null;
            });
            // 🔴 [2026-10-20 主人令「给所有的特殊建筑也设计一个建城年，和据点一样。不到时间不显示。」]
            //    特殊建筑（城内奇观）建成年代闸门的「当前年份」—— 与据点建城年同一套模式口径：
            //    剧本模式取当前事件年份、历史模式取日历年份、乱斗与编辑器模式为 null（不按年代拦）。
            setWonderGateYearProvider(() => {
                if (this.cityManager?.getIsEditorMode()) return null;
                const mode = this.playerHero?.autoPlan ?? 'centenarian';
                if (mode === 'script') return this.scriptCityVisibility?.getCurrentEvent()?.year ?? null;
                if (mode === 'centenarian') return this.timeSystem?.getYear() ?? null;
                return null;
            });
            // 🔴 [2026-09-23 主人定「特殊建筑都是和据点绑定的」] 特殊建筑跟着挂靠据点显隐
            this.map.getMonumentLayer()?.setCityFilter((cityId) => {
                const c = this.cityManager.getCity(cityId);
                return !!c && this.cityManager.isCityVisible(c);
            });
            // 🔴 [2026-09-30 主人令「给每个特殊建筑添加一个建好的年代」] 奇观建成年代闸门：按当前年份重画
            this.map.getMonumentLayer()?.syncFoundedYear();
            // 战场同理：剧本期只显示已打过的与当前这一场（主人：「该显示的战场显示，不该显示的不能显示」）
            this.map.getBattlefieldLayer()?.setVisibilityFilter((bfId) => this.scriptCityVisibility!.isBattlefieldVisible(bfId));
            this.cityManager.setOnYearOrEditorChange(() => {
                this.syncCityFoundedTypes();
                // 历史模式跨年 / 编辑器切换 → 特殊建筑与战场按新建成年份重画
                this.map.getMonumentLayer()?.syncFoundedYear();
                this.map.getBattlefieldLayer()?.renderBattlefields();
            });
            onBattlefieldFought(() => {
                this.scriptCityVisibility?.invalidate();
                this.syncCityFoundedTypes();
                this.cityManager.refreshCityVisibility();
                // 🔴 [2026-10-03 修] 换属也要跟着年份重跑（原缺这一行 → 前331 场次露出的亚历山大城仍是乱斗旗号「托勒」）
                this.syncScriptOwners();
                this.historicalEventManager?.getLegionManager()?.refreshCultureFormations();
                this.map.getBattlefieldLayer()?.renderBattlefields();
                // 打完一场 → 当前事件年份前进 → 奇观建成年代闸门按新年份重画
                this.map.getMonumentLayer()?.syncFoundedYear();
                this.map.getMonumentLayer()?.refresh();
            });

            setLoadingMessage('正在升旗入场…');
            setLoadingProgress(80);
            this.syncCityFoundedTypes();
            // 🔴 [2026-10-20 主人定] 历史模式：开局就按当前年份把「不在世武将的势力」换成当时代军团名
            this.syncEraFactionDisplays();
            // 势力色块默认关（chk-faction 未勾选）。禁止 toggleTerritoryLayer(true) / renderTerritoryOnly。§10.1
            await this.cityManager.renderCitiesOnly();
            this.perfMonitor.markBootPhase('视口据点旗号');
            this.cityManager.syncStrategicMapView();

            setLoadingProgress(95);
            await yieldToBrowser();

            // [PERF] 道路光栅化真正异步（首帧渲染完再执行，不阻塞据点首显）
            setTimeout(() => {
                // [诊断 2026-07-17] 道路光栅化是同步大循环，量化它对启动期主线程的占用
                const tRaster = performance.now();
                roadRegistry.rasterizeRoadsDeferred();
                this.perfMonitor.noteAsyncWork('roadRasterize', performance.now() - tRaster);
            }, 0);

            // [PERF] Report city count to PerformanceMonitor
            this.perfMonitor.reportCount('cities', CITIES.length);
            this.perfMonitor.reportCount('factions', FACTIONS.length);

            if (import.meta.env.DEV) {
                this.cityEditor = new CityEditor(this.map.getLeafletMap(), this.cityManager, (data: any) => {
                    handleGameAppCityEditorSave(this, data);
                });
            }

            this.combatSystem = new CombatSystem(this.cityManager, null, null);


            // [NEW] Combat UI
            this.combatUI = new CombatUI();
            // 游戏内立绘校正（战斗中 F2）需要暂停推演
            this.combatUI.pauseHook = this.timeSystem;

            // 独立全屏战斗场景；挂点在 GameAppCombatHooks（跟拍军团参与的 1v1/区域战开始/结束）。
            this.battleScene = new BattleSceneLayer();
            // 进战术层先暂停大战略，退出时恢复原状态。
            this.battleScene.pauseHook = this.timeSystem;

            // [2026-08-11 13 v2] 出兵口互攻演出层：全屏 canvas 叠在地图上（透明背景，冻结地图透出）
            this.scene13War = new Scene13WarLayer();
            this.scene13War.attach();
            this.navalWar = new NavalWarLayer(() => this.map?.getLeafletMap?.() ?? null, panByThrottledMoveEnd);
            this.navalWar.attach();

            this.gameTimeHUD = new GameTimeHUD();
            this.gameTimeHUD.init();
            // 右上角世界小地图（2026-10-04 主人定）：玩家位置 + 镜头范围框 + 走过的路线，战术模式里隐藏
            // 🔴 [2026-10-05 主人令] 新增两条：① 小地图上加「🧭 线路开关」按钮；② 玩家换军团 → 清空旧轨迹并重新显示线路
            this.worldMiniMap = new WorldMiniMap(
                this.map.getLeafletMap(),
                () => this.playerHero?.getPosition() ?? null,
                () => this.scene13War?.isActive?.() === true || this.battleScene?.isActive?.() === true,
                () => this.cameraFollowUI?.parkCamera(),
                () => this.playerHero?.getHostLegionId() ?? null,
                // 🔴 [2026-10-08 主人「小地图是不是可以添加上势力色」] 可见据点 + 当前所属势力的势力色（固定色优先，再读 FactionManager，与旗号染色同口径）
                // 🔴 [2026-11-24 主人「小地图要保留。只是战略地图不显示」] 历史模式下小地图照旧显示全部据点，不按建城年隐藏
                () => (this.cityManager?.getCities() ?? [])
                    .filter((c) => isChronicleActive() || this.cityManager.isCityVisible(c))
                    .map((c) => {
                        // 🔴 [2026-11-13 主人令] 历史模式：势力此刻无在场武将 → 小地图不涂势力色（与据点旗同口径）
                        const idle = isFactionIdle(c.factionId);
                        return {
                            id: c.id, lat: c.latitude, lng: c.longitude, type: c.type,
                            factionId: idle ? undefined : c.factionId,
                            color: idle ? '#999999' : (HISTORICAL_FACTION_COLORS[c.factionId] ?? this.factionManager?.getFactionColor(c.factionId) ?? '#999999'),
                        };
                    }),
                // 🔴 [2026-10-29 主人令「势力色和行军路线色为反差色」]
                // 提供玩家所属/随行势力的势力色（用于动态计算行军路线反差色，避免红势力与红路线重叠）
                () => {
                    const fid = this.playerHero?.factionId ?? (this.playerHero?.getHostLegion() as any)?.factionId;
                    if (!fid) return null;
                    return HISTORICAL_FACTION_COLORS[fid] ?? this.factionManager?.getFactionColor(fid) ?? null;
                },
            );

            // 尽早启动主循环，避免 lengthy 同步初始化占死主线程（F12/拖动都失效）
            this.timeSystem.setPaused(true);
            if (this.animationFrameId === null) {
                this.lastFrameTime = performance.now();
                this.gameLoop(this.lastFrameTime);
            }

            // 主循环已启动、HUD 就绪 → 此时游戏可见，隐藏加载动画
            setLoadingProgress(100);
            await yieldToBrowser(); // 让浏览器先绘制最后一帧进度条 100%
            hideLoadingOverlay();

            wireGameAppCombatUiHooks(this);

            this.timeSystem.onPauseChange((paused) => {
                if (paused) {
                    gameLog('startup', '⏸️ [GameApp] Pause detected.');
                } else if (releaseChronicleOpeningBootHold()) {
                    window.setTimeout(() => this.playerQuests?.tick(), 0);
                }
                // 🔴 [2026-08-12 13 音效修复] 13 场景接管暂停（大战略暂停、战斗继续）≠ 用户真暂停：
                //   enter() 已先置 strategyPausedByScene 再 setPaused，这里能识别——场景暂停时
                //   不调 setGamePaused(true)，battle_loop/BGM 照常响，只有用户手动暂停才全停。
                //   修前：13 一进场 audioManager.gamePaused=true → startLoop('battle_loop') 被
                //   `if (this.gamePaused) return` 挡住 → 13 战斗只有语音播报、没有战斗音效（主人实锤）。
                const scenePause = paused && this.battleScene?.isStrategyPausedByScene?.() === true;
                this.audioManager.setGamePaused(scenePause ? false : paused);
            });

            setupGameAppVisibilityHandler(() => {
                this.lastFrameTime = performance.now();
            });

            // 心跳：rAF 被节流/停止时（切 tab、最小化、被其他窗口遮挡）持续推进游戏逻辑
            setupGameAppBackgroundHeartbeat(
                () => performance.now() - this.lastFrameTime,
                (timestamp) => tickGameLogicOnly(this, timestamp),
            );

            void this.completeLateBoot();
        } catch (error) {
            console.error('❌ 游戏初始化失败:', error);
            showGameAppErrorOverlay(error instanceof Error ? error.message : '未知错误');
        }
    }

    /** 事件索引 / AI / 输入等重初始化：分帧执行，不阻塞首屏与 DevTools */
    private async completeLateBoot(): Promise<void> {
        try {
            await yieldToBrowser();

            this.historicalEventManager = new HistoricalEventManager(
                this.timeSystem,
                this.cityManager,
                this.map,
                this.combatSystem,
                this.gameTimeHUD
            );
            // 每场收场重套归属：战后变旗、收场灭亡的势力归文化（见 chronicleOwnershipAt）
            onChronicleEventConcluded(() => this.applyChronicleCityOwnership(this.timeSystem.getYear()));
            if (GameConfig.SYSTEM.SANDBOX_MODE) {
                this.brawlFeedPanel = new BrawlFeedPanel(this.timeSystem, this.cityManager);
                this.brawlFeedPanel.init();
                // 🔴 [2026-11-24 主人「军情面板用文字展现战争历史，一定要真实」] 主线每演完一场，按史载记一行
                onChronicleEventConcluded((ev) => this.brawlFeedPanel?.pushChronicleEvent(ev));
                this.cityManager.setOnCityCaptured((event) => {
                    const prevEliminable = BrawlFeedPanel.isEliminableFaction(event.previousFactionId);
                    const isFall = prevEliminable
                        && this.cityManager.getCitiesByFaction(event.previousFactionId).length === 0;
                    const isCenter = isRegionCenter(event.cityId);

                    // [语音播报] 直播主角 = 跟拍军团：所有语音只围绕它（700 国全局播报太吵）。
                    // 跟拍军团攻占文化中心 → S 级仪式播报（带字幕条）；
                    // 普通攻占 → 常规播报（原行为）；别人干的一律不出声（军情面板留字）。
                    const followedId = this.cameraFollowUI?.getFollowedArmyId?.()
                        ?? this.playerHero?.getHostLegionId?.();
                    const byFollowed = !!event.captorLegionId && followedId === event.captorLegionId;
                    if (byFollowed) {
                        const regionKey = isCenter ? this.cityManager.getCity(event.cityId)?.region : undefined;
                        const regionLabel = regionKey ? (REGION_LABELS[regionKey as RegionType] ?? '') : undefined;
                        if (event.noBattleSurrender) {
                            // 🔴 [2026-10-24 主人令] 不战而下另起一档播报，不沿用「攻占」
                            speechAnnouncer.announceCityYield({
                                attackerFactionId: event.newFactionId,
                                cityName: event.cityName,
                                defenderFactionId: event.previousFactionId,
                                regionLabel,
                            });
                        } else {
                            const capJu = (event.attackerJu as CaptureJu) ?? 'balance';
                            // 🔴 [2026-10-26 主人令「有武将的，为什么是叛军？不对呀」] 攻占播报的守方势力名取显示势力：
                            //    经典战同势力时被攻城被占位成 panshu（无字叛军），有守将就播他的势力，不许播「叛军」。
                            const defFactionForSpeech = (isBlankRebelFaction(event.previousFactionId) && event.defenderGeneralId)
                                ? (getFactionIdOfGeneral(event.defenderGeneralId) ?? event.previousFactionId)
                                : event.previousFactionId;
                            speechAnnouncer.announceCityCapture({
                                attackerFactionId: event.newFactionId,
                                cityName: event.cityName,
                                ju: capJu,
                                attackerSkillId: event.attackerSkillId,
                                defenderFactionId: defFactionForSpeech,
                                defenderGeneralId: event.defenderGeneralId,
                                regionLabel,
                            });
                        }
                    }

                    if (!event.captorLegionName) return;
                    if (!prevEliminable) return;

                    if (isFall) {
                        this.brawlFeedPanel.pushFactionFall({
                            attackerFactionId: event.newFactionId,
                            legionName: event.captorLegionName,
                            generalId: event.captorGeneralId,
                            defenderFactionId: event.previousFactionId,
                            cityName: event.cityName,
                        });
                        return;
                    }

                    // 攻占大城（或同级核心据点）
                    const city = this.cityManager.getCity(event.cityId);
                    if (city && (city.type === 'big_city' || (city.tier ?? 99) <= 1)) {
                        this.brawlFeedPanel.pushCityCapture({
                            attackerFactionId: event.newFactionId,
                            legionName: event.captorLegionName,
                            generalId: event.captorGeneralId,
                            regionKey: city.region,
                            cityName: event.cityName
                        });
                    }
                });

                Army.setAnnihilationReporter((army, info) => {
                    // [语音播报] 跟随军团全军覆没 (移至最前，防止叛军（panshu）被 return)
                    const followedId = this.cameraFollowUI?.getFollowedArmyId?.()
                        ?? this.playerHero?.getHostLegionId?.();
                    // 野战阵亡('field')/攻城失败('siege_attacker')语音由专句接管，此处跳过通用覆没语音
                    // 援军('siege') — 不管是攻城还是守城援军 — 统一走野战结束句
                    if (followedId === army.id && info.kind !== 'field' && info.kind !== 'siege_attacker') {
                        speechAnnouncer.announceFieldBattleEnd({
                            win: false,
                            followerFactionId: army.getDisplayFactionId(),
                            ju: 'balance', // 援军覆没兜底：无战场可直接读比例
                            followerSkillId: info.battleSkillId ?? null,
                        });
                    }

                    // 🔴 [2026-11-10] 到年纪的武将在军团完全战败后退场：军团覆灭时同步刷新一次据点归属与时代泛称
                    if ((this.playerHero?.autoPlan ?? 'centenarian') === 'centenarian') {
                        this.syncEraFactionDisplays();
                    }
                    if (!BrawlFeedPanel.isEliminableFaction(army.getFactionId())) return;
                    this.brawlFeedPanel.pushLegionAnnihilated({
                        factionId: army.getDisplayFactionId(),
                        legionName: army.name || '军团',
                        generalId: army.generalId,
                        cityName: info.cityName,
                    });
                });
            }

            this.rebellionSystem = new RebellionSystem(
                this.cityManager,
                this.timeSystem,
                this.historicalEventManager.getLegionManager(),
                this.historicalEventManager.getSiegeManager()
            );
            if (this.brawlFeedPanel) {
                this.rebellionSystem.setRestorationReporter((report) => {
                    // 复国与跟拍主角无关，不做语音（军情面板文字照旧）
                    this.brawlFeedPanel.pushRestoration(report);
                });
            }
            this.perfMonitor.markBootPhase('事件/军团/叛乱管理器');
            await yieldToBrowser();

            this.roadRenderer = new SimpleVectorRoadRenderer(this.map.getLeafletMap());
            this.roadRenderer.setYear(this.timeSystem.getYear());
            this.timeSystem.onYearChange((y) => this.roadRenderer.setYear(y));

            if (import.meta.env.DEV) {
                this.roadEditor = new VectorRoadEditor(this.map.getLeafletMap(), this.cityManager);

                const armyEditor = new ArmyEditor(this.map.getLeafletMap());
                window.addEventListener('toggle-editor-army', (e: Event) => {
                    const detail = (e as CustomEvent<{ enabled?: boolean }>).detail;
                    armyEditor.toggle(detail?.enabled ?? false);
                });

                this.unifiedEditorManager = new UnifiedEditorManager();
                this.unifiedEditorManager.register(this.cityEditor);
                // 海路编辑器已并入 roadEditor，不再单独注册（否则编辑器列表里出现两个入口）
                this.unifiedEditorManager.register(this.roadEditor);
            }

            const legionManager = this.historicalEventManager.getLegionManager();
            wireGeneralSkillCombat(this, legionManager);
            // 🔴 [2026-09-23 主人定] 剧本模式 = 整个世界的历史剧本期（`PlayerHero.autoPlan === 'script'`）：
            //    「其他军团不能随机产生」「军团在历史剧本期间不能随意寻敌，剧本都结束后自动切换到乱斗模式」。
            //    玩家对象晚于此处创建 → 取不到时按默认的历史模式算（非剧本期）。
            // 🔴 [2026-11-13 编年史] 主线推演中后台 AI 不出征、不募兵（据点归属只按史实跳年重算）
            const isScriptPeriod = () => isChronicleActive();
            this.aiController = new AIController(
                legionManager,
                this.cityManager,
                roadRegistry,
                this.historicalEventManager,
                isScriptPeriod,
            );
            this.recruitmentSystem = new RecruitmentSystem(
                this.cityManager,
                legionManager,
                this.historicalEventManager.getSiegeManager(),
                // 剧本期：开局首发 + 季末募兵两条路一起闸（原面板「🚫 不出军团」已并入剧本模式）；
                //    战役双方军团由战场事件自己 forceCreate，不走募兵系统，不受此闸影响。
                isScriptPeriod,
            );
            this.followResupplySystem = new FollowResupplySystem(this.cityManager);
            legionManager.setFollowResupplySystem(this.followResupplySystem);
            legionManager.syncCitySpawnTierConsumption();

            this.speedOverlay = new SpeedOverlayRenderer(this.map, this.overrideManager);
            this.landSeaBoundary = new LandSeaBoundaryLayer(this.map);

            this.uiManager = new GameUIManager(
                this.timeSystem,
                this.factionManager,
                this.historicalEventManager,
                this.speedOverlay
            );

            this.inputManager = new GameInputManager(
                this.map,
                this.speedOverlay,
                this.roadEditor,
                this.cityEditor,
                this.cityManager,
                this.uiManager
            );

            this.cameraFollowUI = new CameraFollowUI();
            this.cameraFollowUI.init(
                () => legionManager.getArmies(),
                (armyId) => {
                    const inTacticalScene = this.scene13War?.isActive?.() === true || this.battleScene?.isActive?.() === true;
                    legionManager.setFollowedLegionId(armyId);
                    if (!armyId) {
                        this.combatUI.setFollowedArmy(null);
                        if (!inTacticalScene) {
                            this.combatUI.hide();
                        }
                        CityAssetManager.prioritizeFollowedFaction(null);
                    } else {
                        const army = legionManager.getLegionById(armyId);
                        CityAssetManager.prioritizeFollowedFaction(army?.getFactionId() ?? null);
                        this.combatUI.setFollowedArmy(army);
                        // 切换跟随目标时，若新目标已在战斗中则立即弹出战斗 UI
                        // 先查区域战 (BattleField)
                        let found = false;
                        const activeFields = this.combatSystem.getActiveBattleFields();
                        for (const bf of activeFields) {
                            if (bf.isOver || !bf.hasParticipant(armyId)) continue;
                            const attackers = bf.getAttackerUnits();
                            const defenders = bf.getDefenderUnits();
                            if (attackers.length === 0 || defenders.length === 0) continue;
                            try {
                                this.combatUI.showRegional(
                                    attackers, defenders, undefined, undefined,
                                    bf.customTitle ?? (bf.type === 'siege' ? (bf.siegeCityId ? `${this.cityManager.getCity(bf.siegeCityId)?.name ?? ''} 攻防战` : '攻城战') : `${this.cityManager.getFactionName(bf.getAttackerFactionId())} 大战 ${this.cityManager.getFactionName(bf.getDefenderFactionId())}`),
                                    '', false, bf.targetDuration, 1, bf,
                                );
                                found = true;
                            } catch (err) {
                                console.error('[GameApp] 切换跟随弹出战斗 UI 失败：', err);
                            }
                            break;
                        }
                        // 再查老式 1v1 战斗 (Battle)
                        if (!found) {
                            const activeBattles = this.combatSystem.getActiveBattles();
                            for (const battle of activeBattles) {
                                if (battle.isOver) continue;
                                if (battle.attacker.id !== armyId && battle.defender.id !== armyId) continue;
                                try {
                                    this.combatUI.show(battle);
                                    found = true;
                                } catch (err) {
                                    console.error('[GameApp] 切换跟随弹出 1v1 战斗 UI 失败：', err);
                                }
                                break;
                            }
                        }
                        // 新目标不在任何战斗中 → 必须收掉上一场的面板：
                        // 否则旧战斗的立绘/名牌会一直挂到那场仗自己打完（十几秒），
                        // 而战斗面板的全部入口都以「跟随军团参战」为前提，留着就是错的。
                        // （但若当前正处于 13 战术战场画面中，绝不隐藏战斗立绘与底部面板）
                        if (!found && !inTacticalScene) {
                            this.combatUI.hide();
                        }
                    }
                },
                () => legionManager.trimLegionsToCap(),
                (armyId, newName) => legionManager.renameLegion(armyId, newName)
            );
            // 合并势力榜：军团列表（左上角）每行附带所属势力的兵力/据点数与兵力排名色条
            this.cameraFollowUI.setFactionStats(this.cityManager, this.factionManager);
            this.cameraFollowUI.update();

            // [2026-09-05 玩家] 玩家登场：镜头改为永远跟玩家
            this.setupPlayer(legionManager);

            StreamModeToggle.init();
            // 🔴 [2026-11-14 主人定「改为一个声音，只用一套默认模式」] 声线切换按钮已停用：全程只有云健一个音色，无可切换

            // 自动缩放（2026-09-01 主人重定，权威说明在 ZoomController 文件头）：
            //   跟随新军团（首次 / 战败换人）→ 8；战略地图上一开打就按形态切 —— 海战（舰队 vs
            //   舰队）10、陆地战（含攻城战，一律算陆战）9；战术层 13 期间冻结；战斗结束不再切。
            this.zoomController = new ZoomController(this.map, () => {
                const id = this.cameraFollowUI.getFollowedArmyId();
                if (!id) return null;
                // [2026-09-05 玩家·二修] 玩家独行时返回**玩家本体**（原来返回 null）。
                //   返回 null 等于把 ZoomController 的所有规则一起关掉 —— 包括规则 5
                //   「行军 15 秒 → 陆 9 / 海 10」，主人实测「玩家行军 15 秒 ZOOM 不变」就是它。
                //   「玩家不许自动缩放」这条只针对**规则 1（跟随新目标 → 8）**，
                //   现在由下面第四个回调（跟随玩家时为 true）单独关掉，规则 5 照常生效。
                //   玩家入伍后 getFollowedArmyId 返回所在军团 id，走下面一行取军团，行为不变。
                if (this.playerHero && id === this.playerHero.id) return this.playerHero.army;
                return legionManager.getLegionById(id) ?? null;
            }, () => {
                // 是否在战斗中：战术模式（zoom13 微观战斗）+ 战略地图区域战（跟随军团参战）
                if (this.battleScene?.isActive?.()) return true;
                const followedId = this.cameraFollowUI.getFollowedArmyId();
                if (!followedId) return false;
                return this.combatSystem.getActiveBattleFields().some((bf) => !bf.isOver && bf.hasParticipant(followedId));
            }, () => {
                // 战术层（13 独立画布）激活期间不参与规则 5：13 自己管镜头
                return !!this.battleScene?.isActive?.();
            }, () => {
                // 跟随玩家时（独行 或 入伍随军都算）：规则 1「跟随新目标 → 8」不缩放，
                // 镜头交给玩家。⚠️ 只关规则 1 —— 规则 5「行军 15 秒 → 9/10」仍要生效。
                return this.cameraFollowUI.isFollowingPlayer();
            });

            this.garrisonCityZoom = new GarrisonCityZoom(this.cityManager);

            // [诊断] 缩放卡顿自动采样（仅 DEV）：每次缩放落盘 scratch/zoom_perf_latest.json，
            // 免得排查时还要主人在控制台敲命令。不改变任何游戏行为。
            ZoomPerfProbe.install(this);

            // 世界存档（跨天续摊）：存/读由人主动点，刷新绝不自动读档；自动存档每 10 分钟覆盖当天档。
            this.saveManager = new GameSaveManager(this);
            new SaveLoadUI(this.saveManager).init();
            this.saveManager.startAutoSave();
            this.map.getLeafletMap().on('dragstart', () => {
                // [2026-06-23 Fix] 不要自动取消，允许玩家拥有弹性拖拽体验
                // if (this.cameraFollowUI?.isFollowing()) {
                //     this.cameraFollowUI.cancelFollow();
                // }
            });

            this.exposeGlobals();

            initUnattendedStream(this, this.gameTimeHUD);

            setInterval(() => {
                this.uiManager.update();
            }, GAME_CONSTANTS.UI_UPDATE_INTERVAL);

            gameLog('startup', '🤖 AI 系统已启动');
            legionManager.refreshCityRegistry();

            if (this.map.getLeafletMap().dragging) {
                this.map.getLeafletMap().dragging.enable();
            }

            gameLog('startup', '✅ 游戏初始化完成 (重构版)');
            this.perfMonitor.finishBoot();
            markGameAppBooted();   // 此后的未捕获小错只在左下角显示一行，不再整屏黑框（见 GameAppBootUtils）
        } catch (error) {
            console.error('❌ 游戏延后初始化失败:', error);
            showGameAppErrorOverlay(error instanceof Error ? error.message : '未知错误');
        }
    }

    public gameLoop(timestamp: number): void {
        tickGameAppFrame(this, timestamp);
    }

    /**
     * [2026-09-05 玩家] 乱入者：开局随机出现在世界的某一处（随机据点城外路网上）。
     * 镜头开局对准该处，玩家可自行前往面见城中武将接任务入伍，或在世界大地图自由漫游。
     * 🔴 [2026-09-15 主人定]「请在游戏开局，让玩家随机出现在世界的某一处」
     */
    /**
     * 🔴 [2026-09-25 主人定「写剧本的时候，战略地图上据点的旗帜上的字，应该符合历史」]
     * 剧本期把据点旗号换成**那一年**的史实归属（数据 `src/data/scriptHistoricalOwners.ts`），
     * 离开剧本期原样换回 —— 乱斗逐字不变。唯一一份定义，三处调用：开局套完名字后、乱斗↔剧本切换、
     * **打完一场**（`onBattlefieldFought`）。
     * 🔴 [2026-10-03 修] 打完一场也必须调：年份每场在前进，而本表是**按年份**查的，不重跑就会一直
     *    挂着开局那一年的旗号（例：前331 才露出的亚历山大城，该挂「马其」却挂着乱斗的「托勒」）。
     */
    private syncScriptOwners(): void {
        syncScriptHistoricalOwners(
            this.cityManager,
            false,
            this.scriptCityVisibility?.getCurrentEvent()?.year ?? null,
        );
    }

    /**
     * 按当前年份同步据点城级（剧本模式取事件年份，历史模式取日历年份）。
     * 显示规则（2026-11-24 主人定）：据点从建城年起才在战略地图上显示，之前整座不画（见 chronicleCityVisible）。
     */
    private syncCityFoundedTypes(): void {
        const mode = this.playerHero?.autoPlan ?? 'centenarian';
        const year = mode === 'script'
            ? (this.scriptCityVisibility?.getCurrentEvent()?.year ?? null)
            : mode === 'centenarian'
                ? (this.timeSystem?.getYear() ?? null)
                : null;
        if (syncCityFoundedTypes(this.cityManager, mode, year)) {
            this.cityManager.refreshCityVisibility();
        }
        syncCityEraDisplayNames(this.cityManager, mode, year);
    }

    /** 上一次套用旗面口径的玩法模式（切换时重挂无主据点旗面，见 syncEraFactionDisplays） */
    private lastFlagMode: string | null = null;

    /**
     * 🔴 [2026-10-20 主人定] 历史模式：**武将不在世的势力，名字与旗号改用当时代的军团名**
     * （如日本古典时代＝大和、15XX 德川在世＝武藏）。只改显示，不改归属；
     * 剧本模式（用史实归属）/ 乱斗模式（原样）一律关闭。
     */
    private syncEraFactionDisplays(): void {
        if (!this.cityManager) return;
        const mode = this.playerHero?.autoPlan ?? 'centenarian';
        // 🔴 [2026-10-20 主人令「据点和势力没有关系了」「真实的历史不应该是B吗」] 历史模式据点归当年在场武将的势力
        //    （开局、跨年、切模式与时代名同一批时机；先定归属再算名字）
        syncCentenarianGeneralOwners(this.cityManager, mode === 'centenarian');
        // 🔴 [2026-11-18 主人「阿契美尼德扩张，所到之处都占领了据点，怎么没人打就变成无人的了」]
        //    编年史推演中，历年归属表＋战事改写优先于「按在场武将」：原先只在开局/跳年/切模式套用，跨年时被上一行盖掉
        if (mode === 'centenarian' && isChronicleActive() && this.timeSystem) {
            this.applyChronicleCityOwnership(this.timeSystem.getYear());
        }
        // 🔴 [2026-10-23 主人「据点每局归哪个势力不要固定，请随机。但要保证每个势力都有据点」] 切进乱斗那一刻抽一次
        syncMeleeRandomOwners(this.cityManager, mode === 'melee');
        const year = mode === 'centenarian' ? (this.timeSystem?.getYear() ?? null) : null;
        const changed = refreshEraFactionDisplays(year);
        const changedSet = new Set(changed);
        const territory = this.cityManager.getTerritorySystem();
        // 🔴 [2026-11-20 主人「历史模式没有叛军」] 模式切换时无主据点的旗面口径会变
        //   （乱斗＝叛军随机原素材 `.flag-rebel-*`；历史＝不挂势力色的文化旗帜兜底 `.flag-faction-*`），
        //   已渲染的 marker 只在换模式时轻量重挂一次 class，跨年不重扫。
        if (this.lastFlagMode !== mode) {
            this.lastFlagMode = mode;
            for (const city of this.cityManager.getCities()) {
                if (isBlankRebelFaction(city.factionId)) territory.patchCityMarkerFaction(city);
            }
        }
        if (changed.length === 0) return;
        // 名字/在场状态变了的势力 → 同步刷新旗面是否挂势力色＋清旗号文字缓存，再**一次扫完**所有据点旗
        for (const factionId of changed) CityAssetManager.syncFactionIdleState(factionId);
        territory.patchFactionFlagTexts(changedSet);
        territory.refreshFactionTerritoryColors(changedSet);
    }

    /** 🔴 [2026-10-23] 直播观众互动：观众发字替一方放计（F9 测试面板；控制台 `game.live.onChat('某某', '攻', true)`） */
    //  🔴 [2026-11-05 主人「直播控将选势力这套模式没必要上传到 mapwar.vercel.app」]
    //     线上构建（PROD）不建弹幕控将三件套；本地开发照旧。
    //     🔴 [2026-12-04] 乱入者已恢复进线上（setupPlayer），否则编年史无法推进。
    public readonly live: ViewerLive | null = import.meta.env.PROD ? null : new ViewerLive(this);
    /** 🔴 [2026-10-27] YouTube 单平台：官方聊天流、Super Chat 与持久账务。 */
    private readonly liveLink: YouTubeOfficialBridge | null = this.live ? new YouTubeOfficialBridge(this.live) : null;
    private readonly livePanel: ViewerLivePanel | null = this.live && this.liveLink ? new ViewerLivePanel(this.live, this.liveLink) : null;
    /** 当前连着的 YouTube 直播（视频网址或编号；没连为空）——一生履历每条都记下它，资料包靠它认出是哪一场直播 */
    public getLiveVideo(): string { return this.liveLink?.getVideo() ?? ''; }

    /**
     * 🔴 [2026-10-20 主人令「在历史模式中的玩家面板中添加一个年代输入，输入年代执行后，时间就直接跳到哪个年代，
     *    并对应好所有的登场武将，城市，特殊建筑」]
     * 只在历史模式生效。据点归属按「开局」口径重来（先还原原主，再归给新年份的在场武将）；
     * 武将登场、时代名旗号、大中城降级、特殊建筑建成年代全部按新年份重算。返回实际跳到的年份。
     */
    private applyChronicleCityOwnership(year: number): void {
        for (const [cityId, factionId] of chronicleOwnershipAt(year)) {
            if (this.cityManager.getCity(cityId)?.factionId !== factionId) {
                this.cityManager.updateCity(cityId, { factionId }, { skipCaptureLog: true });
            }
        }
    }

    public jumpToYear(input: number): number | null {
        if ((this.playerHero?.autoPlan ?? 'centenarian') !== 'centenarian') return null;
        if (!Number.isFinite(input)) return null;
        const { TIMELINE_START_YEAR, TIMELINE_END_YEAR } = GameConfig.TIME;
        let year = Math.round(input);
        year = Math.max(TIMELINE_START_YEAR, Math.min(TIMELINE_END_YEAR, year));
        if (year === 0) year = 1;   // 没有公元 0 年
        resetCentenarianGeneralOwnersForYearJump(this.cityManager);
        // 🔴 [2026-10-22 马系统] 跳年不是时间流逝：马的年龄、疲劳受伤剩余季数不变
        this.playerHero?.horses.shiftYears(this.timeSystem.getYear(), year);
        // setYear → onYearChange：地图道路/河流、时间 HUD、武将在场与据点归属、时代名旗号
        this.timeSystem.setYear(year);
        // 🔴 [2026-11-13 历史模拟器] 编年史推演中：据点历年归属表 ＋ 战事改写，优先于「按在场武将」的重算
        this.applyChronicleCityOwnership(year);
        // 暂停时主循环不跑 updateYear → 这里直接推：大中城降级、特殊建筑建成年代
        this.cityManager.updateYear(year);
        this.syncCityFoundedTypes();
        this.map.getMonumentLayer()?.syncFoundedYear();
        this.map.getMonumentLayer()?.refresh();
        this.cityManager.refreshCityVisibility();
        this.map.getBattlefieldLayer()?.renderBattlefields();
        this.historicalEventManager?.getLegionManager()?.refreshCultureFormations();
        return year;
    }

    private setupPlayer(legionManager: LegionManager): void {
        // 🔴 [2026-12-04 主人改] 线上也要乱入者：编年史剧情推进、镜头跟随、历年归属都靠这条链。
        //    弹幕控将仍仅本地（见上方 `live` 的 PROD 闸门）。
        const allCities = this.cityManager.getCities();
        if (allCities.length === 0) return;
        // 🔴 [2026-09-23 主人定「把玩家拉到附近」] 剧本模式：出生在当前这一场历史事件
        //    归属武将的城外（格拉尼库斯河战役 = 佩拉）；乱斗模式照旧在全世界随机挑一个据点。
        const scriptStart = findCurrentScriptEventCity(allCities);
        // 🔴 [2026-10-08 主人令「开局玩家出现的位置请随机」] 不再绑定剧本事件城：一律在全部据点里随机挑一个（scriptStart 只留给下面的出生距离判定）
        // 🔴 [2026-10-21 主人令「历史模式开局必须在欧亚，因为美洲哪里都没武将」「能排除的都排除」]
        //    历史模式随机出生点：只在「有在场武将的据点」里挑（美洲/无将之地自然排除）；
        //    一座都没有 → 退而排除美洲（经度 < -30°）；再不行才用全部据点。
        const isCentenarianStart = (this.playerHero?.autoPlan ?? 'centenarian') === 'centenarian';
        const withGeneral = isCentenarianStart
            ? allCities.filter((c) => getCityAnchoredGenerals(c.id).some((g) => isGeneralOnStage(g.generalId)))
            : allCities;
        const eurasia = isCentenarianStart ? allCities.filter((c) => c.longitude >= -30) : allCities;
        const spawnCandidates = withGeneral.length > 0 ? withGeneral : (eurasia.length > 0 ? eurasia : allCities);
        // 🔴 [2026-10-24 主人「不要设定情节，都删除」] 开局随机挑一座有武将在场的据点（探马开局的图什帕醒来已删）
        // 🔴 [2026-11-13 主人令「玩家开局出现在居鲁士附近」] 历史模式：出生在编年史第一事件主将的据点城外（约 65 公里）
        // 🔴 [2026-11-14 主人令「把人物起始位置设计到君士坦丁堡」→「改到阿纳达一带，有点远了」]
        //    出生据点改为固定阿达纳（见 PLAYER_START_CITY_ID）；chronicleStart（首场出场据点）只留「行军目标／日志」，不再决定出生在哪。
        if (isCentenarianStart) {
            startChronicle();
            if (!isQuickBattleMode()) armChronicleOpening(this.timeSystem.isGamePaused());
            this.applyChronicleCityOwnership(this.timeSystem.getYear());
        }
        const chronicleFirst = isCentenarianStart ? firstChronicleEvent() : undefined;
        const chronicleLeadId = chronicleFirst?.leadGeneralId;
        const chronicleFromId = chronicleFirst?.battle?.chronicleFrom;
        const chronicleStart = chronicleFromId
            ? allCities.find((c) => c.id === chronicleFromId)
            : chronicleLeadId
                ? allCities.find((c) => getCityAnchoredGenerals(c.id).some((g) => g.generalId === chronicleLeadId))
                : undefined;
        /** 历史模式开局固定出生据点（缺城就退回原逻辑，不至于开不了局） */
        const fixedStartCity = isCentenarianStart ? allCities.find((c) => c.id === PLAYER_START_CITY_ID) : undefined;
        const startCity = fixedStartCity ?? chronicleStart ?? spawnCandidates[Math.floor(Math.random() * spawnCandidates.length)];

        let spawnPos = { lat: startCity.latitude, lng: startCity.longitude };
        // 编年史开局：沿陆路找一座「走到第一位主将约 CHRONICLE_SPAWN_TRAVEL_SEC 秒」的城，出生在它城外
        //    玩家单骑速度＝统一行军速度 × 骑兵平原倍率 × 单骑倍率（度／秒）；路程按道路坐标的经纬度长度累计
        // 🔴 [2026-11-14 主人令「把人物起始位置设计到君士坦丁堡」] 历史模式开局已固定君士坦丁堡，
        //    「30 秒路程外那座城」的选法不再用于开局（本段保留给仍按赶路时长选城的非历史模式场景）。
        const farSpawn = (!fixedStartCity && chronicleStart && roadRegistry.isInitialized()) ? (() => {
            const targetDeg = CHRONICLE_SPAWN_TRAVEL_SEC * PLAYER_SPEED_TIERS.UNIFIED_MARCH_SPEED * MOVEMENT_MATRIX.CAVALRY.plain * PLAYER_HERO_SPEED_MULT;
            const adj = roadRegistry.getAdjacencyList();
            const cityById = new Map(allCities.map((c) => [c.id, c]));
            const degLen = (co: [number, number][]) => co.reduce((s, p, i) => i ? s + Math.hypot(p[0] - co[i - 1][0], p[1] - co[i - 1][1]) : 0, 0);
            const dist = new Map<string, number>([[startCity.id, 0]]);
            const todo = [startCity.id];
            while (todo.length) {
                todo.sort((a, b) => dist.get(a)! - dist.get(b)!);
                const cur = todo.shift()!;
                const d0 = dist.get(cur)!;
                if (d0 > targetDeg * 1.5) continue;
                for (const e of adj.get(cur) ?? []) {
                    if (e.isSea || !e.coordinates || e.coordinates.length < 2) continue;
                    const nxt = e.from === cur ? e.to : e.from;
                    const d1 = d0 + degLen(e.coordinates);
                    if (d1 < (dist.get(nxt) ?? Infinity)) { dist.set(nxt, d1); todo.push(nxt); }
                }
            }
            let best: { city: (typeof allCities)[number]; gap: number } | null = null;
            for (const [id, d] of dist) {
                const c = cityById.get(id);
                if (!c || id === startCity.id) continue;
                const gap = Math.abs(d - targetDeg);
                if (!best || gap < best.gap) best = { city: c, gap };
            }
            return best?.city ?? null;
        })() : null;
        if (farSpawn) {
            gameLog('expedition', `[编年史] 开局出生于【${farSpawn.name}】城外，沿陆路约 ${CHRONICLE_SPAWN_TRAVEL_SEC} 秒到【${startCity.name}】`);
        }
        const edges = farSpawn ? undefined : (roadRegistry.isInitialized() ? roadRegistry.getAdjacencyList().get(startCity.id) : undefined);
        // 优先连通的陆地道路，保证玩家落在合法陆地路网上
        const landEdges = edges?.filter((e) => !e.isSea && e.coordinates && e.coordinates.length > 1) ?? [];
        const candidateEdges = landEdges.length > 0 ? landEdges : (edges?.filter((e) => e.coordinates && e.coordinates.length > 1) ?? []);

        if (fixedStartCity) {
            // 🔴 [2026-11-25 主人令「开局，你把玩家放到君士坦丁堡，不要总是找不到路」] 直接落在君士坦丁堡据点本身
            //    （`PLAYER_START_OFFSET` 为 0,0，避免海峡东岸偏移触发 `straightCrossesSea` 导致入路失败）。
            //    出生点与开局镜头同源：后文 `setView` 用的就是这个 `spawnPos`。
            spawnPos = {
                lat: startCity.latitude + PLAYER_START_OFFSET.lat,
                lng: startCity.longitude + PLAYER_START_OFFSET.lng,
            };
            gameLog('expedition', `[编年史] 开局出生于【${startCity.name}】，东出安纳托利亚奔赴首战`);
        } else if (farSpawn) {
            spawnPos = { lat: farSpawn.latitude + PLAYER_CITY_ARRIVE_DIST + 0.02, lng: farSpawn.longitude };
        } else if (candidateEdges.length > 0) {
            const edge = candidateEdges[Math.floor(Math.random() * candidateEdges.length)];
            // 沿道路挑一个离开据点一定距离的节点（>= 判定到达阈值，保证在城外）
            // 🔴 [2026-09-24 主人「玩家上来就接任务了，你能不能把玩家拉的远一点呀」]
            //    剧本模式出生在归属武将城外约 0.6°（≈65 公里）的路上，要先走一段才见到他；
            //    路比这短就生在这条路的另一头。乱斗模式照旧只要出城（到达判定距离之外）。
            const minDist = chronicleStart ? CHRONICLE_SPAWN_DIST_DEG : (scriptStart ? SCRIPT_SPAWN_DIST_DEG : PLAYER_CITY_ARRIVE_DIST);
            let picked: [number, number] | null = null;
            for (let i = 1; i < edge.coordinates.length; i++) {
                const c = edge.coordinates[i];
                const d = getEuclideanDistance({ lat: startCity.latitude, lng: startCity.longitude }, { lat: c[1], lng: c[0] });
                if (d >= minDist) {
                    picked = c;
                    break;
                }
            }
            if (!picked && edge.coordinates.length > 1) {
                picked = edge.coordinates[edge.coordinates.length - 1];
            }
            if (picked) {
                spawnPos = { lat: picked[1], lng: picked[0] };
            }
        } else {
            // 无连通边时城外安全微小偏移
            const angle = Math.random() * Math.PI * 2;
            spawnPos = {
                lat: startCity.latitude + Math.sin(angle) * (PLAYER_CITY_ARRIVE_DIST + 0.02),
                lng: startCity.longitude + Math.cos(angle) * (PLAYER_CITY_ARRIVE_DIST + 0.02),
            };
        }

        const hero = new PlayerHero({
            map: this.map,
            cityManager: this.cityManager,
            getLegionById: (id) => legionManager.getLegionById(id),
            notify: (msg) => this.playerHUD?.notify(msg),
            // 🔴 [2026-11-02 主人令] 镜头跟随跟玩法走：自动/环球/航行一直跟随（到站、停下都不松开），休息不跟随
            followCamera: () => { if (hero.playMode !== 'rest') this.cameraFollowUI.followPlayer(); },
            releaseCamera: () => { if (hero.playMode === 'rest') this.cameraFollowUI.cancelFollow(); },
            getYear: () => this.timeSystem.getYear(),
            getSeason: () => this.timeSystem.getSeason() as number,
        }, spawnPos);
        this.playerHero = hero;
        // 🔴 [2026-11-09] 右侧面板「履历」页签接上主角一生履历（面板先建好时在这里接；面板后建则由面板 init 自己接）
        this.brawlFeedPanel?.attachLifeLog(hero.lifeLog, () => ({ name: hero.name, rank: hero.getRank().name, peakRank: hero.getPeakRank().name }));
        // 剧本 ↔ 乱斗切换：据点显示范围随之变（乱斗 = 全部据点）
        let lastPlan = hero.autoPlan;
        // （`syncHistoricalOwners` 已提到上面「打完一场」回调之前定义 —— 那里也要重跑）
        // 🔴 [2026-09-30 主人定「战略地图上只显示一种名字……不需要按年代显示名字」
        //     +「例如北京，这是明朝才有的名字吧。但是这个地方在周朝就有人迹了，所以应该显示在地图上」]
        //    [2026-11-25 修订] **默认一处一名**：开局套一次固定显示名即可；
        //    例外是 `cityNameByEra.ts` 白名单（78 座）—— **仅历史/剧本模式**按年份切名，
        //    由 `syncCityEraDisplayNames` 每年重算，乱斗与编辑器不受影响。
        //    **显示与否**另由年代闸门管，判的是**这地方什么时候成城**（`cityFoundedYears.ts`），与名字无关。
        applyCityDisplayNames(this.cityManager);
        // 🔴 [2026-09-26 主人令「你要符合历史，看看这些据点符合建筑风格吗」→「符合历史，不要问我，直接改」]
        //    剧本期据点**建筑风格**换成那一年该有的那一套（scriptBuildingStyles.ts），切回乱斗原样换回。
        //    （`buildingStyle` 与乱斗 `factionId` 同一个病：取的是这城最有名那段历史的风格 ——
        //      阿卡挂十字军、索非亚挂保加利亚，放进前 335 就是穿越。）
        const syncBuildingStyles = () => syncScriptBuildingStyles(this.cityManager, false);
        //    名字不随模式变（上面已套完），故这里不再有 syncCityNames()
        syncBuildingStyles();
        this.syncEraFactionDisplays();
        this.syncScriptOwners();
        this.syncCityFoundedTypes();
        // 玩家对象建好后按模式重算一次特殊建筑建成年代闸门（剧本=事件年份 / 历史模式=日历年份 / 乱斗=不拦）
        this.map.getMonumentLayer()?.syncFoundedYear();
        hero.onChange(() => {
            if (hero.autoPlan === lastPlan) return;
            lastPlan = hero.autoPlan;
            // 切玩法模式：旧局面的「野战刚打掉据点武将」战功不能带进新玩法
            clearAllFieldDefeats();
            syncBuildingStyles();
            this.syncEraFactionDisplays();
            this.syncScriptOwners();
            if (hero.autoPlan === 'centenarian') {
                if (!isChronicleActive()) startChronicle();
                this.applyChronicleCityOwnership(this.timeSystem.getYear());
            }
            this.syncCityFoundedTypes();
            this.cityManager.refreshCityVisibility();
            this.map.getBattlefieldLayer()?.renderBattlefields();
            this.map.getMonumentLayer()?.syncFoundedYear();
            this.map.getMonumentLayer()?.refresh();
        });

        const quests = new PlayerQuestSystem({
            hero,
            cityManager: this.cityManager,
            legionManager,
            showDialogue: (p) => this.playerHUD?.showDialogue(p),
            closeDialogue: () => this.playerHUD?.closeDialogue(),
            notify: (msg, durationMs, scriptRelated) => this.playerHUD?.notify(msg, durationMs, scriptRelated),
            // 🔴 [2026-09-16 主人定]「播报出来，字幕显示在下面」：
            //    走现成的 SpeechAnnouncer —— 它一并管语音与底部字幕条（SubtitleBanner），
            //    不另造第二条字幕。onDone 让调用方在**念完**后再推下一段。
            announceBriefing: (text, onDone, onStart, minBannerMs) => speechAnnouncer.announceBriefing(text, onDone, onStart, minBannerMs),
            kickLegionAi: (armyId) => this.aiController?.tickArmyById(armyId),
            isOnScreen: (pos) => this.map.getLeafletMap().getBounds().contains([pos.lat, pos.lng]),
            getArmyTargetInfo: (armyId) => this.aiController?.getArmyTargetInfo(armyId) ?? { strategicCityId: null, strategicArmyId: null },
            ensureUnpaused: () => {
                if (this.timeSystem.isGamePaused()) this.timeSystem.setPaused(false);
            },
            isScene13Active: () => this.scene13War?.isActive?.() === true || this.battleScene?.isActive?.() === true,
            feed: this.brawlFeedPanel,
            // 自动模式去接"当年剧本任务"用（主人 2026-09-11 定：-334 年必须去找亚历山大）
            getYear: () => this.timeSystem.getYear(),
            jumpToYear: (year) => { this.jumpToYear(year); },
            setSeason: (season) => { this.timeSystem.setSeason(season as Season); },
            // 🔴 [2026-09-14] 战场玩法：点击战场 → 选边 → 开打（规则全在 HistoricalEventManager 里）
            battlefields: {
                checkReady: (bfId, pos, ignoreArmyId) => this.historicalEventManager.checkBattlefieldReady(bfId, pos, ignoreArmyId),
                findBattle: (bfId) => this.historicalEventManager.findBattleForBattlefield(bfId),
                locate: (bfId) => this.historicalEventManager.locateBattlefield(bfId),
                sideOfGeneral: (bfId, generalId) => this.historicalEventManager.getBattlefieldSideOfGeneral(bfId, generalId),
                standOfGeneral: (bfId, generalId) => this.historicalEventManager.getBattlefieldStandOfGeneral(bfId, generalId),
                start: (bfId, onSpawned, onFinished, ignoreArmyId) => this.historicalEventManager.startBattlefieldBattle(
                    bfId,
                    onSpawned,
                    (sides) => {
                        onFinished(sides);
                        // 🔴 [2026-09-14 主人报障「战场结束后，不退出」]
                        //    通用退场挂在 `onRegionalBattleEnd` 上，而那条的前置是
                        //    「**当前跟拍的军团**参与了这场战斗」。战场战斗里镜头跟的是**玩家**
                        //    （单骑或随军的玩家本人），军团 id 对不上 → 直接 return → 13 永不收场，
                        //    画面就卡在尸横遍野的残局里。所以这里主动收一次场。
                        //    `beginLinger` 自带 `if (!this.active) return`，与通用路径重复触发也无害。
                        if (this.battleScene?.isActive?.()) {
                            this.battleScene.beginLingerAfterDefeat();
                        } else {
                            this.battleScene?.exit();
                        }
                    },
                    ignoreArmyId,
                ),
            },
            // 🔴 [2026-09-11 主人定 A 方案] 剧本军的真实历史目标（任务条显示用）
        });
        this.playerQuests = quests;
        quests.onLiveJoinResolved = (res) => this.live?.onJoinResolved(res);

        // 🔴 [2026-09-26 主人「我说的隐藏是最小化，你要把展开的UI按钮留着呀」]
        //    剧本期右下角 HUD 只**最小化一次**（只留那个展开按钮），之后主人自己点开就点开，不再被轮播按回去。
        let scriptHudMinimizedOnce = false;

        this.playerHUD = new PlayerHUD(hero, quests, {
            getFactionName: (id) => this.cityManager.getFactionName(id),
            getCityName: (id) => this.cityManager.getCity(id)?.name ?? id,
            isScene13Active: () => this.scene13War?.isActive?.() === true || this.battleScene?.isActive?.() === true,
            pause: this.timeSystem,
            onLeaveHost: () => {
                quests.leaveHost();
                this.cameraFollowUI.refreshPlayerFollow();
            },
            followCamera: () => this.cameraFollowUI.followPlayerByUser(),
            releaseCamera: () => this.cameraFollowUI.cancelFollow(),
            isFollowing: () => this.cameraFollowUI.isFollowingPlayer(),
            getSpeed: () => this.timeSystem.getSpeed(),
            setSpeed: (mult: number) => this.timeSystem.setSpeed(mult),
            getYear: () => this.timeSystem.getYear(),
            // 🔴 [2026-11-18 主人「跳年时主线跟着跳，跳过的场次按史实结算」] 面板跳年：先改年份，再让编年史主线挪到那一年
            jumpToYear: (year: number) => {
                const got = this.jumpToYear(year);
                return got === null ? null : quests.onUserYearJump(got);
            },
            hasViewerRename: () => this.live?.hasActiveViewerRename() ?? false,
            onVetoViewerRename: () => this.live?.vetoPlayerName() ?? '',
            setCompanionPanelsExpanded: (expanded) => {
                // 🔴 [2026-11-02 主人令「环球和航行模式，自动把控制，控将，军情，军团全部最小化」]
                if (this.playerHero?.isTourMode()) {
                    this.cameraFollowUI.closeList();
                    this.brawlFeedPanel?.setExpanded(false);
                    this.gameTimeHUD?.setCollapsed(true, false);
                    this.livePanel?.setCollapsed(true);
                    return;
                }
                // 🔴 [2026-09-24 主人定] 剧本期：军团/军情两块不显示（CSS 藏）也不展开（免得白刷列表）。
                // 🔴 [2026-09-26 主人两道令] 先令「把右下角的信息面板也隐藏」，随即报障
                //    「你把信息面板的展开按钮也给隐藏啦，我怎么开打呀」，再澄清「我说的隐藏是最小化，
                //    你要把展开的UI按钮留着呀」→ 口径定死：**剧本期只把右下角 HUD 最小化**，
                //    那个展开按钮（`#toggle-time-hud-btn`，收起时显示「控制」）必须留着，
                //    点它就能展开去按「播放」开打。绝不 display:none 整块 —— 那会把按钮一起带走。
                //    只做**一次**（边沿触发）：主人自己点开后，轮播不再把它按回去。
                if (isScriptPeriod()) {
                    this.cameraFollowUI.closeList();
                    this.brawlFeedPanel?.setExpanded(false);
                    if (!scriptHudMinimizedOnce) {
                        scriptHudMinimizedOnce = true;
                        this.gameTimeHUD?.setCollapsed(true, false);
                    }
                    // 进战术模式（13）仍然照旧收起（临时让位给战斗画面，不改相位）
                    if (this.scene13War?.isActive?.() === true || this.battleScene?.isActive?.() === true) {
                        this.gameTimeHUD?.setCollapsed(true, false);
                    }
                    return;
                }
                scriptHudMinimizedOnce = false;   // 剧本打完切乱斗：下次再进剧本时重新最小化一次
                // 🔴 [2026-11-14 主人令「历史模式中，把军团面板，和军情面板默认最小化，不自动展开」]
                //    军团／军情两块在历史模式里**不参与轮播**：轮播的展开相不去开它们（＝不自动展开），
                //    收起相也不去动它们（主人手点开的就留着，不按回去 —— 与 2026-09-26「我说的隐藏是最小化」同口径）。
                //    进历史模式那一下由下面 `hero` 的 onChange 一次性处理：军团面板收起；
                //    军情面板 2026-11-24 起改为打开到「军情」页（openHistoryFeedPanel）。
                //    两块自己的抽屉按钮照常能点开。玩家面板与右下角信息面板仍按原规则走。
                if (getGameMode() === 'centenarian') {
                    this.gameTimeHUD?.setCollapsed(!expanded, false);
                    return;
                }
                if (expanded) this.cameraFollowUI.openList();
                else this.cameraFollowUI.closeList();
                this.brawlFeedPanel?.setExpanded(expanded);
                // [2026-09-14 主人] 右下角信息面板（#game-time-hud：坐标/六边形/地形）并入**同一条**势力规则：
                //   没势力 → 展开，加入势力 → 缩小（与军团/军情/玩家三面板一致）。
                //   persist=false：绝不写 localStorage —— 那份 mapwar_time_hud_collapsed 是主人自己的开发期偏好，
                //   不能被这条自动规则覆掉（与 GameTimeHUD 开播自动收起同一口径）。
                //   ⚠️ 顺序依赖：GameTimeHUD.init()（GameApp 354 行）先注册 stream-mode-change 监听、
                //   PlayerHUD 后注册（setupPlayer → 628 行），所以开播那一下本面板先被收起、
                //   再被这条规则按势力裁决回来 —— 与军团面板「closeList() 先收 → 再发事件」同构。
                this.gameTimeHUD?.setCollapsed(!expanded, false);
            },
        });
        const tacticalPlayerApi = {
            isActive: () => this.scene13War.isActive() || this.navalWar?.isActive?.() === true,
            hasPlayerHero: () => (this.navalWar?.isActive?.() ? false : this.scene13War.hasPlayerHero()),
            setHeroInput: (v: { dx: number; dy: number } | null) => this.scene13War.setHeroInput(v),
            setHeroMoveToScreen: (x: number, y: number) => this.scene13War.setHeroMoveToScreen(x, y),
            setPlayerCommand: (cmd: 'attack' | 'hold') => this.scene13War.setPlayerCommand(cmd),
            requestExitWithResult: () => {
                if (this.navalWar?.isActive?.()) this.navalWar.requestExitWithResult();
                else this.scene13War.requestExitWithResult();
            },
            getRemainingSec: () => (
                this.navalWar?.isActive?.() ? this.navalWar.getRemainingSec() : this.scene13War.getRemainingSec()
            ),
            getPlayerBattleState: () => (
                this.navalWar?.isActive?.() ? null : this.scene13War.getPlayerBattleState()
            ),
            // 🔴 [2026-11-19] 顶栏缩放条此前只包了 Scene13PlayerApi，没接到 scene13War，滑条/+/- 无效
            getTacticalZoom: () => this.scene13War.tacticalZoom,
            setTacticalZoomKeepCenter: (z: number) => { this.scene13War.setTacticalZoomKeepCenter(z); },
            getZoomBounds: () => {
                const w = this.scene13War;
                const min = w.deCampaignMapId ? 0.15 : (w.useGroundGL ? 0.45 : 1.0);
                return { min, max: 2.5 };
            },
        };
        this.playerScene13Control = new PlayerScene13Control(hero, tacticalPlayerApi, {
            hasViewerRename: () => this.live?.hasActiveViewerRename() ?? false,
            vetoViewerRename: () => { this.live?.vetoPlayerName(); },
            // 🔴 [2026-11-10 主人令「乱入者前面的旗号请删除，改为玩家加入的势力名」]
            getFactionName: (id) => this.cityManager.getFactionName(id),
        });

        this.cameraFollowUI.setPlayerHero(hero);
        hero.onChange(() => this.cameraFollowUI.refreshPlayerFollow());
        // 🔴 [2026-11-02 主人令「环球和航行模式，自动把控制，控将，军情，军团全部最小化」]
        const minimizeTourPanels = () => {
            this.cameraFollowUI.closeList();
            this.brawlFeedPanel?.setExpanded(false);
            this.gameTimeHUD?.setCollapsed(true, false);
            this.livePanel?.setCollapsed(true);
        };
        let lastPlayMode = hero.playMode;
        let lastAutoPlan = hero.autoPlan;
        hero.onChange(() => {
            if (hero.playMode !== lastPlayMode) {
                lastPlayMode = hero.playMode;
                if (hero.isTourMode()) {
                    minimizeTourPanels();
                }
            }
            if (hero.autoPlan !== lastAutoPlan) {
                lastAutoPlan = hero.autoPlan;
                // 🔴 [2026-11-14 主人令「历史模式中，把军团面板，和军情面板默认最小化，不自动展开」]
                //    切进历史模式那一下把军团面板收起来（只收这一次，之后轮播再也不替主人展开它）。
                // 🔴 [2026-11-24 主人「军情面板在战略模式中默认打开，用文字展现战争历史」] 军情面板改为默认打开、停在「军情」页；
                //    只开这一次，之后轮播不动它（主人手动收起就留着收起）。
                if (lastAutoPlan === 'centenarian') {
                    this.cameraFollowUI.closeList();
                    this.openHistoryFeedPanel();
                }
            }
        });
        if (hero.isTourMode()) {
            minimizeTourPanels();
        }
        // 🔴 [2026-11-14 主人令] 历史模式开局：军团面板收成侧边抽屉（抽屉按钮照常能点开）。
        // 🔴 [2026-11-24 主人令] 军情面板改为开局即打开、停在「军情」页（史实战事记录）。
        if (hero.autoPlan === 'centenarian') {
            this.cameraFollowUI.closeList();
            this.openHistoryFeedPanel();
        }
        // 不在此处 followPlayer：镜头默认自由，主角移动时才跟随（PlayerHero 的 followCamera/releaseCamera）
        const lMap = this.map.getLeafletMap();
        lMap.setView([spawnPos.lat, spawnPos.lng], lMap.getZoom(), { animate: false });
        gameLog('startup', `👤 [玩家] ${hero.name}随机登场于【${startCity.name}】(${startCity.id}) 城外 [${spawnPos.lat.toFixed(2)}, ${spawnPos.lng.toFixed(2)}]`);
    }

    /** 历史模式：军情面板打开并切到「军情」页（战术模式进出由面板自己收起/恢复） */
    private openHistoryFeedPanel(): void {
        if (!this.brawlFeedPanel) return;
        this.brawlFeedPanel.setTab('feed');
        this.brawlFeedPanel.setExpanded(true);
    }

    private exposeGlobals(): void {
        exposeGameAppGlobals(this);
    }

}

// @ts-ignore
if (import.meta.hot) {
    // @ts-ignore
    import.meta.hot.accept(['../types/CultureFormations.ts'], () => {
        console.log('[HMR] CultureFormations.ts 改变，自动应用到大地图现有军队');
        if ((window as any).game?.legionManager) {
            (window as any).game.legionManager.refreshCultureFormations();
        }
    });

    // @ts-ignore
    import.meta.hot.accept(['../data/cities_v2.ts'], ([mod]: any[]) => {
        const game = (window as any).game as GameApp | undefined;
        if (!game?.cityManager || !mod?.CITIES_V2) return;
        const fresh: Array<{ id: string; name: string; factionId: string; lat: number; lng: number; type: string; troops?: number; region?: string; mirror?: boolean; startYear?: number; endYear?: number }> = mod.CITIES_V2;
        const existing = game.cityManager.getCities();
        const existingMap = new Map(existing.map(c => [c.id, c]));
        let updated = 0, added = 0;
        for (const c of fresh) {
            const old = existingMap.get(c.id);
            if (old) {
                if (old.name !== c.name || old.factionId !== c.factionId) {
                    game.cityManager.updateCity(c.id, { name: c.name, factionId: c.factionId }, { skipCaptureLog: true });
                    updated++;
                }
            } else {
                game.cityManager.addCity({
                    id: c.id, name: c.name, factionId: c.factionId,
                    latitude: c.lat, longitude: c.lng, type: c.type as any,
                    // 🔴 [2026-09-11 主人定] 开局驻军一律 10000（战场已独立，据点不再有「没有兵力」的情况）
                    troops: c.troops ?? 10000,
                });
                added++;
            }
        }
        console.log(`[HMR] cities_v2.ts → 更新 ${updated} 座, 新增 ${added} 座`);
    });

    // SandboxDisplayNames / factions 自己处理数据原地更新，完成后 dispatch 'hmr:flag-data'
    window.addEventListener('hmr:flag-data', () => {
        const game = (window as any).game as GameApp | undefined;
        if (!game?.cityManager) return;
        const cities = game.cityManager.getCities();
        const refreshed = new Set<string>();
        for (const city of cities) {
            if (city.factionId && city.factionId !== 'panjun' && !refreshed.has(city.factionId)) {
                CityAssetManager.invalidateFlagTextCache(city.factionId);
                refreshed.add(city.factionId);
            }
        }
        game.cityManager.refreshAll();
        console.log(`[HMR] 旗号数据改变 → 已刷新 ${refreshed.size} 个势力的旗号文字`);
    });
}
