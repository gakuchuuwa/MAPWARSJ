/**
 * 海战场面 · 画面层（透明画布，叠在战略地图上）
 *
 * 🔴 [2026-11-16 主人定「按这个方向做」] 舰队对舰队的海战单独成场面：每方 10 艘（九格三排 + 旗舰），自动打。
 * 🔴 [2026-11-16 主人令「尽量还原战略模式的效果，UI 等和陆战差不多；船尾的水花要和战略一致，海面的样式要一致」]
 *   · 海面：不再自己画——画布透明，仗就打在**战略地图的真实海面**上（海岸、海浪层、海洋生物原样），
 *     镜头平移战略地图本身；船按真实海陆绕开陆地（开局就近挑一片够大的水面）。
 *   · 飞鸟：与陆战 Scene13 同口径（animalCatalog 区系 + 成群 + fly⇄hover），盖在船之上（2026-11-20）。
 *   · 船：与战略地图同一套尺寸（STRATEGIC_SHIP_SCALE × drawNaval 基准）、16 向帧、残差微旋、船帆、势力染色；
 *     船尾/船头浪花直接用 NavalWakeDrawer（DE 原版浪花）。
 *   · 炮弹 / 箭 / 石弹 / 希腊火、落水水花、炮口焰：走战略地图的 ProjectileRenderer（spawnProjectileVolley naval）。
 *   · 旗舰：战略地图同款军旗（LegionFlagDrawer）；名字/兵力标签 2026-11-18 按主人令删除（与陆战一致）。
 *   · 界面：顶部横栏已删（主人令：下面有兵力显示）——兵力看底部战斗面板（与陆战同一套 13 布局），
 *     大事走游戏统一字幕条 SubtitleBanner，右上角只留一个风向罗盘。
 *
 * 生命周期与战术模式同一条路：GameAppCombatHooks 冻结战斗 + battleScene.enter()（暂停大地图），
 *   本层 start() → 每帧 tick() → 判出胜负调 onDecision（→ forceScene13Result 写回兵力）
 *   → 引擎结算 → battleScene.beginLingerAfterDefeat（残局停 3 秒）→ battleScene.exit() → 本层 stop()。
 */

import L from 'leaflet';
import { LegionPhalanxDrawer } from '../map/legion/LegionPhalanxDrawer';
import { NavalWakeDrawer, type WakeProjection } from '../map/legion/NavalWakeDrawer';
import { FLAG_POLE_RATIO } from '../ui/scene13/Scene13CombatMath';
import { LegionFlagDrawer } from '../map/legion/LegionFlagDrawer';
import { STRATEGIC_SHIP_SCALE } from '../map/strategicSpriteScale';
import { SpriteTinter } from '../systems/tinting/SpriteTinter';
import { FactionTintSystem } from '../systems/tinting/FactionTintSystem';
import { TerrainSpeedSystem } from '../core/TerrainSpeedSystem';
import { buildSailLayers, getSailDeltas, getSailPartDir, loadSailPartAsync, needsSail } from '../data/NavalSails';
import { getNavalShipChineseName, getNavalShipDrawScale } from '../types/NavalShipTiers';
import { audioManager } from '../audio/AudioManager';
import { speechAnnouncer } from '../audio/SpeechAnnouncer';
import { NavalFxSprites } from '../map/NavalFxSprites';
import { FX_CFG } from '../ui/scene13/Scene13ProjectilesAndFx';
import { navalHiddenUnitIds, navalSceneFlags } from './navalSceneState';
import { syncTacticalWeatherAt, renderTacticalWeather, queryWeatherAt, getSeaStormWaveBoostAt, type TacticalWeatherContext } from '../map/WeatherLayer';
import { Scene13GroundLayerGL, resolveNatureSprite, TAC_MAP_HALF_W, TAC_MAP_HALF_H } from '../ui/scene13/Scene13GroundLayerGL';
import { drawMeleeSlashEffect } from '../ui/scene13/Scene13Render';
import { battleLookOn, drawFarHaze } from '../ui/scene13/Scene13BattleLook';
import { FireVeil, NIGHT_DARK, NIGHT_DARK_WET } from '../ui/scene13/Scene13FireLight';
import { SIX_VFX_SEC, drawScene13SkillCastVfx, drawShipSkillStatusVfx, type Scene13SkillVfx, type ShipSkillStatusItem } from '../ui/scene13/Scene13SkillVfx';
import { ensureCleanImage } from '../ui/scene13/Scene13SpriteCache';
import { buildNavalGroundData, type NavalDecorItem } from './NavalGroundBuilder';
import { spawnNavalBirds, stepNavalBirds, drawNavalBird } from './NavalBirds';
import type { TacticalAnimal } from '../ui/scene13/Scene13Types';
import {
    NavalBattleSim, NAVAL_WORLD_W, NAVAL_WORLD_H, windName, HIST_WIN_MULT, HIST_LOSE_MULT,
    type NavalSide, type NavalShip, type NavalEvent, type NavalPhase, type NavalWeatherKind, type NavalSimInit,
} from './NavalBattleSim';
import { findNavalBattleParam, isInlandWater, type NavalWindCode } from '../data/NavalBattleParams.generated';
import { fleetBattle, hasFleetStage } from './fleet/setup';
import { FleetView, YK } from './fleet/FleetView';
import { FleetSim } from './fleet/FleetSim';
import type { FleetStage } from './fleet/stages';
import { TACTICAL_SKILL_ENTRIES_V1, THIRTY_SIX_BY_SET, thirtySixStratagemSetOf, type TacticalSixSet } from '../data/TacticalSkillCatalog';
import { getGeneralProfile } from '../data/general-skills/profiles';
import type { MilitaryTech } from '../data/MilitaryTechs';
import { selectLegionTechs, normalizeTechCulture66 } from '../systems/MilitaryTechState';
import { getGeneralCulture } from '../data/GeneralCulture';
import { getFactionGeneral } from '../data/FactionGenerals';
import { CITIES_V2 } from '../data/cities_v2';
import type { RegionType } from '../systems/RegionSystem';
import { getGeneralEliteConfig, getFactionEliteConfig, getEliteTierDisplayName } from '../data/ExpeditionLegions';
import { getGeneralEra, getFactionEraAt } from '../data/FactionEra';
import type { NavalFleetEra } from './NavalBattleSim';

const SIX_NAME_BY_KEY: Readonly<Record<TacticalSixSet, string>> = {
    gongzhan: '攻战计',
    shengzhan: '胜战计',
    dizhan: '敌战计',
    hunzhan: '混战计',
    bingzhan: '并战计',
    baizhan: '败战计',
};

export interface NavalWarSideInit {
    factionId: string;
    troops: number;
    shipKey: string;
    flagShipKey?: string;
    rowShipKeys?: { front?: string; main?: string; back?: string };
    /** 名字（武将名优先，其次军团名） */
    name: string;
    generalId?: string | null;
    generalName?: string | null;
    region?: RegionType | null;
    /** 军团 / 精锐名（旗舰标签第二行，同战略地图） */
    legionName?: string | null;
    /** 查舰队表（naval/ships/fleets）用的军团名 */
    fleetLegion?: string | null;
    /** 是否名将（乱斗模式电脑放计 1.5 / 0.5 倍率判据） */
    isFamous?: boolean;
    /**
     * 战略地图上这支舰队实际的兵力（写回用）。核定海战开打时 troops 换成史料数字，
     * 战后残兵按「剩下几成」折回这个数，不给 = 同 troops。
     */
    realTroops?: number;
}

export interface NavalWarInit {
    attacker: NavalWarSideInit;
    defender: NavalWarSideInit;
    seed: string;
    /** 战场所在（战略地图坐标）：开局就近挑一片够大的水面 */
    center?: { lat: number; lng: number } | null;
    /** 跟随军团在守方：守方舰队摆左边 */
    followedOnDefenderSide?: boolean;
    favored?: NavalSide | null;
    /** 是否历史/剧本模式（电脑放计 1.9 / 0.1） */
    isScriptMode?: boolean;
    title?: string | null;
    /** 不限时（乱斗），见 NavalSimInit.noTimeLimit */
    noTimeLimit?: boolean;
    /** 核定海战参数的场次编号；登记过新场面（naval/fleet/stages）的场次按它走新海战 */
    eventId?: string | null;
    /** 历史年份（公元前为负；供顶部玩家面板标题前缀展示） */
    battleYear?: number | null;
    /** 史实风向与天气 */
    windCode?: NavalWindCode | null;
    weatherKind?: import('../world/environment/weatherCatalog').WeatherKind | null;
    /** 编年史常规无特殊天气战：强制晴朗，不随机刷出风暴 */
    forceClearWeather?: boolean;
    /** 史实夜战：开启海战夜幕滤镜 */
    isNightBattle?: boolean;
    /** 剧本写死的胜方：结算一定按它，播报与残兵也跟它走（免得字幕喊甲胜、结算乙胜） */
    scriptedWinner?: NavalSide | null;
    /** 史载相持未决（黄天荡）：场面照打，收场报平，两边都留着残兵 */
    historicalDraw?: boolean;
    /** 开场附加字幕（如真实史料船数与总兵力） */
    subtitleExtra?: string | null;
    /** 战役战术过程播报（与陆战 Scene13WarLayer 口径一致：等战略播报念完后开口） */
    battleBriefing?: string | null;
    /** 战略地图上要藏起来的军团（参战舰队 + 随军玩家），免得同一支舰队画两份 */
    hiddenUnitIds?: string[];
    /** 年份读取（跨年刷新科技用） */
    getYear?: () => number;
}

type Fx =
    | { k: 'spark'; x: number; y: number; t: number }
    | { k: 'boom'; x: number; y: number; t: number; big: boolean }
    | { k: 'splash'; x: number; y: number; t: number; big: boolean }
    | { k: 'muzzle'; x: number; y: number; tx: number; ty: number; t: number }
    | { k: 'deImpact'; key: string; x: number; y: number; t: number; dur: number; scale: number }
    | { k: 'text'; x: number; y: number; t: number; text: string; color: string }
    | { k: 'ring'; x: number; y: number; t: number; color: string }


/** 船贴图 1 像素 = 多少世界单位（模拟的船体半径按它定） */
const SPRITE_WS = 0.85;
const SIM_STEP = 1 / 30;
/** 海战场面固定用的战略地图缩放（船与战略地图 zoom 9 同大；一场 20 艘船的仗刚好一屏） */
const NAVAL_SCENE_ZOOM = 9;
/** drawNaval 的船体基准：baseHeight 72 / 帧框基准 64 */
const HULL_BASE = 72 / 64;
/** zoom 9 时 1 世界单位 = 多少屏幕 CSS 像素 */
const U_REF = HULL_BASE * STRATEGIC_SHIP_SCALE * getNavalShipDrawScale(undefined) / SPRITE_WS;
/** 海陆采样格（世界单位）与外扩边（溃逃船会驶出战场矩形） */
const LAND_CELL = 50;
const LAND_MARGIN = 500;
/** 天气中文名与它对海战的影响（播报用；数值见 NavalBattleSim.WEATHER_EFFECTS） */
const WEATHER_TEXT: Record<string, { name: string; effect: string }> = {
    SEA_STORM: { name: '暴风雨', effect: '海上起了暴风雨，船难操控，弓弩失准，火攻难成' },
    MONSOON_SQUALL: { name: '骤雨', effect: '骤雨倾盆，弓弦受潮，火攻难成' },
    DRIZZLE_MIST: { name: '烟雨', effect: '烟雨蒙蒙，看不远，火势难起' },
    SEA_FOG: { name: '海雾', effect: '海上起雾，弓弩难以及远，双方只能贴近接舷' },
    SNOW: { name: '大雪', effect: '天降大雪，弓弩失准，火势难起' },
    BLIZZARD: { name: '暴风雪', effect: '暴风雪压海，船行艰难，弓弩难中' },
    SANDSTORM: { name: '风沙', effect: '风沙蔽日，弓弩难中' },
    GALE: { name: '大风', effect: '海上疾风劲吹，借风破浪，火船势猛' },
    FREEZE: { name: '严寒', effect: '海风凛冽刺骨，寒气逼人' },
    HEATWAVE: { name: '酷暑', effect: '烈日当空，海面闷热燥灼' },
};
/** 天气强度低于这个就当晴天（气团边缘只是飘几滴） */
const WEATHER_MIN_STRENGTH = 0.15;
const DEFAULT_COLOR: Record<NavalSide, string> = { attacker: '#d94a3a', defender: '#3a7bd9' };

/** 与 GlobalUnitRenderer 的战略标签同款 */

interface DeFxSprite {
    img: HTMLImageElement | null;
    frames: number;
    fw: number;
    fh: number;
    hx: number;
    hy: number;
}
const DE_EXTRA_BASE: Record<string, string> = {
    PROJ_ARROW: '/SUCAI/PROJ_ARROW/',
    PROJ_ARROW_FIRE: '/SUCAI/PROJ_ARROW_FIRE/',
    PROJ_BOLT: '/SUCAI/PROJ_BOLT/',
    PROJ_SPEAR: '/SUCAI/PROJ_SPEAR/',
    PROJ_BALL: '/SUCAI/PROJ_BALL/',
    PROJ_ROCK: '/SUCAI/PROJ_ROCK/',
    FLAMETHROWER_FLAME: '/SUCAI_FX/FLAMETHROWER_FLAME/',
    FX_WALL_DUST: '/SUCAI_FX/IMPACT_DUST/dir00/',
};
const DE_FX_KEYS = [
    'FX_FIRE_SMALL', 'FX_FIRE_MEDIUM', 'FX_FIRE_LARGE', 'FX_FIRE_TORCH',
    'FX_EXPLOSION', 'FX_PETARD', 'FX_TREBUCHET_SMOKE', 'FX_WALL_DUST',
    'PROJ_ARROW', 'PROJ_ARROW_FIRE', 'PROJ_BOLT', 'PROJ_SPEAR', 'PROJ_BALL', 'PROJ_ROCK', 'FLAMETHROWER_FLAME',
] as const;
const deFxCache = new Map<string, DeFxSprite>();
const DE_SEA_URLS = ['/SUCAI_TERRAIN/wt2.png', '/SUCAI_TERRAIN/wt4.png', '/SUCAI_TERRAIN/wt3.png'] as const;
const deSeaImgs: (HTMLImageElement | null)[] = [null, null, null];
function getDeSeaImg(idx: 0 | 1 | 2): HTMLImageElement | null {
    let img = deSeaImgs[idx];
    if (!img) {
        img = new Image();
        img.src = DE_SEA_URLS[idx];
        deSeaImgs[idx] = img;
    }
    return img.complete && img.naturalWidth > 0 ? img : null;
}
let bakedSeaCanvas: HTMLCanvasElement | null = null;
function getBakedDeSeaCanvas(): HTMLCanvasElement | null {
    if (bakedSeaCanvas) return bakedSeaCanvas;
    const i0 = getDeSeaImg(0), i1 = getDeSeaImg(1), i2 = getDeSeaImg(2);
    if (!i0 || !i1 || !i2) return null;
    const S = Math.max(512, i0.naturalWidth, i0.naturalHeight);
    const cv = document.createElement('canvas');
    cv.width = S;
    cv.height = S;
    const g = cv.getContext('2d');
    if (!g) return null;
    g.drawImage(i0, 0, 0, S, S);
    const drawWrapped = (img: HTMLImageElement, alpha: number, ox: number, oy: number) => {
        g.globalAlpha = alpha;
        const dx = ((ox % S) + S) % S;
        const dy = ((oy % S) + S) % S;
        for (const sx of [dx - S, dx]) {
            for (const sy of [dy - S, dy]) {
                g.drawImage(img, sx, sy, S, S);
            }
        }
    };
    drawWrapped(i1, 0.45, Math.round(S * 0.43), Math.round(S * 0.37));
    drawWrapped(i2, 0.22, Math.round(S * 0.19), Math.round(S * 0.71));
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(18, 62, 98, 0.20)';
    g.fillRect(0, 0, S, S);
    bakedSeaCanvas = cv;
    return cv;
}

function getDeFx(key: string): DeFxSprite | null {
    const hit = deFxCache.get(key);
    if (hit) return hit.img && hit.fw > 0 ? hit : null;
    const base = DE_EXTRA_BASE[key] ?? (FX_CFG[key] ? `/SUCAI_FX/${FX_CFG[key].path}/` : null);
    if (!base) return null;
    const entry: DeFxSprite = { img: null, frames: 1, fw: 0, fh: 0, hx: 0, hy: 0 };
    deFxCache.set(key, entry);
    fetch(`${base}_meta.json`)
        .then((r) => (r.ok ? r.json() : null))
        .then((m) => {
            if (!m) return;
            entry.frames = m.frames ?? 1;
            entry.fw = m.box_w ?? 0;
            entry.fh = m.box_h ?? 0;
            entry.hx = m.anchor_x ?? 0;
            entry.hy = m.anchor_y ?? 0;
        })
        .catch(() => {});
    const img = new Image();
    img.onload = () => { entry.img = img; };
    img.src = `${base}fly_0.png`;
    return null;
}

function drawDeFxFrame(
    ctx: CanvasRenderingContext2D,
    key: string,
    x: number,
    y: number,
    progress: number,
    scale: number,
    alpha = 1,
    rotation = 0,
    frameOverride?: number,
): boolean {
    const fx = getDeFx(key);
    if (!fx || !fx.img || !fx.fw) return false;
    const fr = frameOverride !== undefined
        ? Math.min(fx.frames - 1, Math.max(0, frameOverride))
        : Math.min(fx.frames - 1, Math.max(0, Math.floor(progress * fx.frames)));
    ctx.save();
    if (alpha < 1) ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    if (rotation) ctx.rotate(rotation);
    ctx.drawImage(fx.img, fr * fx.fw, 0, fx.fw, fx.fh, -fx.hx * scale, -fx.hy * scale, fx.fw * scale, fx.fh * scale);
    ctx.restore();
    return true;
}

export class NavalWarLayer {
    /** 判出胜负时回调（必须在 start 前赋值） */
    public onDecision: ((winner: NavalSide | 'draw', survivors: { attacker: number; defender: number }) => void) | null = null;

    private canvas: HTMLCanvasElement | null = null;
    private ctx: CanvasRenderingContext2D | null = null;
    private glCanvas: HTMLCanvasElement | null = null;
    private groundLayerGL: Scene13GroundLayerGL | null = null;
    private useGroundGL = false;
    private decorItems: NavalDecorItem[] = [];
    /** 海战飞鸟（陆战 Scene13 同口径：成群 + fly⇄hover） */
    private birds: TacticalAnimal[] = [];
    private groundGen = 0;
    private coveredMap: { element: HTMLElement; visibility: string; priority: string } | null = null;
    private active = false;
    private lingering = false;
    private sim: NavalBattleSim | null = null;
    private init: NavalWarInit | null = null;
    /** 新海战场面（登记过的场次才有）：自己的画布、自己的推演，其余生命周期与老场面同一条路 */
    private fleetStage: FleetStage | null = null;
    private fleetView: FleetView | null = null;
    private fleetCanvas: HTMLCanvasElement | null = null;
    private acc = 0;
    public battleSpeed: 1 | 10 = 1;
    /** 上一帧实际倍速（受每帧预算限制） */
    private effSpeed = 1;
    private static readonly STEP_BUDGET_MS = 8;
    private decided = false;
    private fx: Fx[] = [];
    private skillVfx: Scene13SkillVfx[] = [];
    /** 敌战计驶入的伏兵船：船头翻浪到什么时候（真实毫秒） */
    private ambushShips = new Map<number, number>();
    /** 攻、胜、混三计各从什么时候开始（真实毫秒），画面据此慢慢起来 */
    private skillSince: Record<NavalSide, { rush: number; shield: number; panic: number }> = { attacker: { rush: 0, shield: 0, panic: 0 }, defender: { rush: 0, shield: 0, panic: 0 } };
    private focus: { x: number; y: number; until: number } | null = null;
    private colors: Record<NavalSide, string> = { ...DEFAULT_COLOR };
    private wallT = 0;
    /** 夜里的火光，与陆战同一套（见 Scene13FireLight）；坐标用屏幕 CSS 像素 */
    private readonly fireVeil = new FireVeil();
    /** 阴天程度 0～1：风雨雾里海面没有阳光光斑 */
    private lookOvercast = 0;
    private sfxAt: Record<string, number> = {};
    /** 海战接触交战循环音景（naval_battle_loop）的开关与静音缓冲计时（对齐陆战 Scene13WarLayer.tickContactSfx） */
    private contactSfxOn = false;
    private contactQuietSec = 0;
    /** 海战航行接近阶段海浪船声循环（naval_march_loop），一进入近距交战立即淡出让位 */
    private sailSfxOn = false;
    /** 战术播报状态（与陆战 Scene13WarLayer 对齐） */
    private battleBriefingSpeaking = false;
    private battleBriefingTimer: ReturnType<typeof setInterval> | null = null;
    private tacticalIntroSeq = 0;
    private lastPhase: NavalPhase = 'approach';
    private finalTroops: { attacker: number; defender: number } | null = null;
    private errorLogged = false;
    private runId = 0;
    /** 开战船模/船帆未齐前不步进、不画船，避免首帧棕色剪影与秃船体 */
    private assetsReady = false;
    /** 战场中心（世界 (W/2,H/2) 对应的经纬度）与它在 zoom 9 的投影像素 */
    private centerLL: L.LatLng | null = null;
    private centerPx: L.Point | null = null;
    private landGrid: Uint8Array | null = null;
    private landCols = 0;
    private landRows = 0;
    /** 独立海战镜头中心（世界坐标；与陆战 Scene13 一致，全程不动战略地图 ZOOM 与视野） */
    private camWorldX = NAVAL_WORLD_W / 2;
    private camWorldY = NAVAL_WORLD_H / 2;
    /** 镜头：平滑后的目标点（世界坐标）、当前平移速度（CSS px/s）、是否处在「追」的状态（死区迟滞） */
    private camTgt: { x: number; y: number } | null = null;
    private camVel = { x: 0, y: 0 };
    private camMoving = false;
    /** 方案 A：当前锁定的交战船 ID（锁定后除非沉没/溃逃不轻易换人，防止来回晃） */
    private camWatchShipId: number | null = null;
    private camTier = 4;
    private subtitleQueue: string[] = [];
    private subtitleAt = -99;
    private shipLenCache = new Map<string, number>();
    /** 每条船上一帧用的 16 向帧下标（换向滞回用，见 shipPose） */
    private shipDirMemo = new Map<number, number>();
    private weatherKind: string | null = null;
    private weatherCheckAt = 0;

    constructor(
        private readonly getMap: () => L.Map | null,
        _panMap?: (map: L.Map, pt: L.Point) => void,
    ) {
        void _panMap;
    }

    public attach(): void {
        if (this.canvas) return;
        if (!document.getElementById('naval-war-style')) {
            const st = document.createElement('style');
            st.id = 'naval-war-style';
            st.textContent = `
                body.naval-war-active #debug-control-panel,
                body.naval-war-active .hud-map-panel,
                body.naval-war-active #perf-toggle-btn {
                    display: none !important;
                }
            `;
            document.head.appendChild(st);
        }
        const glCv = document.createElement('canvas');
        glCv.id = 'naval-gl-canvas';
        glCv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:400;pointer-events:none;display:none;';
        document.body.appendChild(glCv);
        this.glCanvas = glCv;

        const cv = document.createElement('canvas');
        cv.id = 'naval-war-canvas';
        cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:401;pointer-events:none;display:none;';
        document.body.appendChild(cv);
        this.canvas = cv;
        this.ctx = cv.getContext('2d');
    }

    private coverStrategyMap(): void {
        if (this.coveredMap || !this.isActive()) return;
        const element = document.getElementById('map');
        if (!element) return;
        this.coveredMap = {
            element,
            visibility: element.style.getPropertyValue('visibility'),
            priority: element.style.getPropertyPriority('visibility'),
        };
        element.style.setProperty('visibility', 'hidden');
    }

    private restoreStrategyMap(): void {
        const saved = this.coveredMap;
        if (!saved) return;
        saved.element.style.setProperty('visibility', saved.visibility, saved.priority);
        this.coveredMap = null;
    }

    private lastSkillBySide: [string, string] = ['', ''];
    private skillCastWallUntil = 0;

    public isActive(): boolean {
        return this.active || this.lingering;
    }

    /** 供 ViewerLive 判定 0/1 哪一方是乱入者（跟陆战 getPlayerSide 口径一致） */
    public getPlayerSide(): 0 | 1 {
        return this.init?.followedOnDefenderSide ? 1 : 0;
    }

    public sideDisplayFactionId(side: 0 | 1): string {
        if (!this.init) return '';
        return side === 0 ? this.init.attacker.factionId : this.init.defender.factionId;
    }

    /** 准备期尚未结束时返回剩余秒数，已开战返回 0（供 ViewerLive 封盘用；海战不动 zoom 无需重采样等待） */
    public getDeployRemainingSec(): number {
        return 0;
    }

    public lastSkillNameOf(side: 0 | 1): string {
        return this.lastSkillBySide[side] || '奇谋';
    }

    /**
     * 战斗面板血槽用的实时兵力（引擎冻结期间数字要跟着船力走）：
     * 开战兵力 × 本方剩余船体比例（被夺的船算到夺船方）。残局待命期间也继续供数。
     */
    public getLiveTroops(): { attacker: number; defender: number } | null {
        if (!this.isActive() || !this.sim || !this.init) return null;
        // 判完胜负：与写回引擎的兵力一致（败方清零），残局停留时数字不再跳
        if (this.finalTroops) return { ...this.finalTroops };
        // 🔴 [2026-11-18 主人「海战六计没有增兵」] 分母取开战船力且不封顶：伏兵船驶入、回血、夺船都让兵力涨过开战数
        //    （原先分母含伏兵船上限、结果封在开战兵力内，增兵在兵力槽上看不出来）。写回仍按 decide() 封顶 1 倍。
        const hp: Record<NavalSide, number> = { attacker: 0, defender: 0 };
        for (const s of this.sim.ships) {
            if (s.state === 'alive' || s.state === 'fled') hp[s.side] += Math.max(0, s.hp);
        }
        const sim = this.sim;
        const live = (side: NavalSide) => Math.round(this.init![side].troops * hp[side] / (sim.getInitialHull(side) || 1));
        return { attacker: live('attacker'), defender: live('defender') };
    }

    public getInitialTroops(): { attacker: number; defender: number; total: number } | null {
        if (!this.isActive() || !this.init) return null;
        const a = this.init.attacker.troops, d = this.init.defender.troops;
        return { attacker: a, defender: d, total: a + d };
    }

    public getRemainingSec(): number {
        if (this.init?.noTimeLimit) return Infinity;
        return Math.max(0, Math.ceil(600 - this.wallT));
    }

    /** 这一场在江上、湖上打（界面写「水战」） */
    public isInland(): boolean { const p = findNavalBattleParam(this.init?.eventId, null); return !!p && isInlandWater(p); }

    public requestExitWithResult(): void {
        if (!this.active || this.decided || !this.sim || !this.init) return;
        this.decided = true;
        if (this.isDraw()) { this.settleDraw(); return; }
        const live = this.getLiveTroops() ?? { attacker: this.init.attacker.troops, defender: this.init.defender.troops };
        const winSide: NavalSide = this.init.scriptedWinner
            ?? (live.attacker >= live.defender ? 'attacker' : 'defender');
        const loseSide: NavalSide = winSide === 'attacker' ? 'defender' : 'attacker';
        const strength = Math.max(0.05, Math.min(1, live[winSide] / Math.max(1, this.init[winSide].troops)));
        const shown = { attacker: 0, defender: 0 };
        shown[winSide] = Math.max(1, Math.round(this.init[winSide].troops * strength));
        this.finalTroops = { ...shown };
        const survivors = { attacker: 0, defender: 0 };
        const real = this.init[winSide].realTroops ?? this.init[winSide].troops;
        survivors[winSide] = Math.max(1, Math.round(real * strength));
        survivors[loseSide] = 0;
        try { this.onDecision?.(winSide, survivors); } catch (e) { console.error('[NavalWar] 提前退出写回失败', e); }
    }

    /** 史载相持未决；剧本写死了胜方的以剧本为准 */
    private isDraw(): boolean { return this.init?.historicalDraw === true && !this.init.scriptedWinner; }

    /** 平局收场：两边各按剩下的船力写回残兵，谁也不清零 */
    private settleDraw(): void {
        const init = this.init!;
        const live = this.getLiveTroops() ?? { attacker: init.attacker.troops, defender: init.defender.troops };
        const shown = { attacker: 0, defender: 0 }, survivors = { attacker: 0, defender: 0 };
        for (const side of ['attacker', 'defender'] as NavalSide[]) {
            const troops = init[side].troops;
            const strength = Math.max(0.05, Math.min(1, live[side] / Math.max(1, troops)));
            shown[side] = Math.max(1, Math.round(troops * strength));
            survivors[side] = Math.max(1, Math.round((init[side].realTroops ?? troops) * strength));
        }
        this.subtitleQueue = [];
        this.say('两军相持未决', true);
        this.finalTroops = shown;
        try { this.onDecision?.('draw', survivors); } catch (e) { console.error('[NavalWar] 平局写回失败', e); }
    }

    public getSideTechs(): { attacker: MilitaryTech[]; defender: MilitaryTech[] } | null {
        if (!this.isActive() || !this.init) return null;
        return { attacker: this.techsOf(this.init, 'attacker'), defender: this.techsOf(this.init, 'defender') };
    }

    /**
     * 🔴 [2026-11-16 主人令「海战科技与陆战一致」] 本方军团科技：与陆战 Scene13WarLayer.sideTechCulture / sideTechSeed 同一口径——
     *   文化 = 本方武将文化 → 势力名将文化 → 该势力据点建筑文化 → 舰队文化区；种子 = 势力 id（没有就武将 id）。
     *   同一份列表既给面板显示，也传进模拟按 DE 原表加到船上（NavalShipTechs.generated）。
     */
    private techsOf(init: NavalWarInit, side: NavalSide): MilitaryTech[] {
        const s = init[side];
        // 🔴 [2026-11-19 主人令「和历史模式同步」] 科技年按本场战斗年（与陆战 Scene13WarLayer 同一口径）：
        //    即时战斗的日历停在开局年，原来会拿 -550 年的船科技算公元后的海战。
        const year = init.battleYear ?? init.getYear?.() ?? 0;
        const culture = (() => {
            const g = getGeneralCulture(s.generalId ?? undefined);
            if (g) return normalizeTechCulture66(String(g));
            if (s.factionId) {
                const fg = getGeneralCulture(getFactionGeneral(s.factionId)?.generalId);
                if (fg) return normalizeTechCulture66(String(fg));
                const city = (CITIES_V2 as any[]).find((c) => c.factionId === s.factionId);
                if (city?.buildingStyle) return normalizeTechCulture66(String(city.buildingStyle));
            }
            return normalizeTechCulture66(s.region ?? '');
        })();
        return selectLegionTechs(year, culture, s.factionId || s.generalId || side);
    }

    public setScene13QueuedSkill(sideOrF: 0 | 1 | 'attacker' | 'defender', six: TacticalSixSet | null): void {
        if (!this.sim) return;
        const side: NavalSide = sideOrF === 0 || sideOrF === 'attacker' ? 'attacker' : 'defender';
        this.sim.setQueuedSkill(side, six);
    }

    public getScene13SkillState() {
        if (!this.isActive() || !this.sim || !this.init) return null;
        const sim = this.sim;
        const buildSide = (side: NavalSide) => {
            const sideIdx: 0 | 1 = side === 'attacker' ? 0 : 1;
            const sInit = this.init![side];
            const opp: NavalSide = side === 'attacker' ? 'defender' : 'attacker';
            const cfg = getGeneralEliteConfig(sInit.generalId ?? undefined) ?? getFactionEliteConfig(sInit.factionId);
            const eliteTier = cfg ? (getEliteTierDisplayName(cfg.tier) || null) : null;
            const oppNew = sim.skillCastSeq[opp] > sim.skillAnsweredSeq[side] ? sim.lastCastSkill[opp] : null;
            const last = sim.lastCastSkill[side];
            return {
                hasGeneral: !!(sInit.generalId || sInit.generalName || sInit.isFamous),
                generalId: sInit.generalId ?? null,
                isFamous: !!sInit.isFamous,
                eliteTier,
                rateMult: sim.skillRateMult[side],
                // 🔴 [2026-11-19 主人令「和历史模式同步」] 与陆战同一口径：充槽倾斜（2026-12-01 起双方 1:1，恒为 1）已含在 rateMult 里，
                //    单列给 CombatUI 的集气倍率说明（缺了它算式对不上总倍率）。
                tiltMult: (this.init!.isScriptMode && this.init!.favored)
                    ? (this.init!.favored === side ? HIST_WIN_MULT : HIST_LOSE_MULT)
                    : 1,
                gauge: sim.skillGauge[side],
                ratePerSec: sim.skillRatePerSec[side],
                lastCastSkill: last,
                lastCastSkillName: last ? (this.lastSkillBySide[sideIdx] || SIX_NAME_BY_KEY[last]) : null,
                queuedSkill: sim.queuedSkill[side],
                autoNextSkill: sim.getAutoNextSkill(side),
                oppLastCast: sim.lastCastSkill[opp],
                oppNewCast: oppNew,
                frenzySec: Math.max(0, sim.skillFrenzyTimer[side]),
                shieldSec: Math.max(0, sim.skillShieldTimer[side]),
                panicSec: Math.max(0, sim.skillPanicTimer[side]),
                isSiege: false,
            };
        };
        return { attacker: buildSide('attacker'), defender: buildSide('defender') };
    }

    public start(init: NavalWarInit): void {
        this.attach();
        this.init = init;
        this.runId++;
        this.shipDirMemo.clear();
        const map0 = this.getMap();
        // 🔴 [2026-11-19 主人令「拉到 zoom 15 这个逻辑是错的，全部删除。不要动 ZOOM」]
        //    海战在独立全屏画布（glCanvas + canvas）上演出，全程不改战略地图 zoom 与视野，退场无需重读底图。
        navalSceneFlags.hideAllUnits = true;
        this.setupGeography(map0, init.center ?? null);
        this.closeFleet();
        this.sim = this.makeSim(init);
        // 与陆战进战术模式同一步：接上战场所在地此刻的天气（没有就按当地气候与季节补一团）
        this.weatherKind = null;
        this.weatherCheckAt = 0;
        const wq = this.weatherQuery();
        if (wq) {
            try { syncTacticalWeatherAt(wq); } catch { /* 天气失败不影响海战 */ }
        }
        this.applyWeather(false);
        this.colors = {
            attacker: FactionTintSystem.getTintHex(init.attacker.factionId) ?? DEFAULT_COLOR.attacker,
            defender: FactionTintSystem.getTintHex(init.defender.factionId) ?? DEFAULT_COLOR.defender,
        };
        if (this.colors.attacker.toLowerCase() === this.colors.defender.toLowerCase()) this.colors.defender = DEFAULT_COLOR.defender;
        this.openFleet(init);
        this.acc = 0;
        this.battleSpeed = 1;
        this.effSpeed = 1;
        this.decided = false;
        this.fx = [];
        this.skillVfx = [];
        this.ambushShips.clear();
        this.lastSkillBySide = ['', ''];
        this.skillSince = { attacker: { rush: 0, shield: 0, panic: 0 }, defender: { rush: 0, shield: 0, panic: 0 } };
        this.focus = null;
        this.wallT = 0;
        this.sfxAt = {};
        this.contactSfxOn = false;
        this.contactQuietSec = 0;
        this.sailSfxOn = false;
        audioManager.stopSceneLoop('naval_battle_loop');
        audioManager.stopSceneLoop('naval_march_loop');
        // 海战进入战术模式同步切入参战方文化曲池并预载六计音效（对齐陆战 Scene13WarLayer）
        const [bgmSide, bgmFoe] = init.followedOnDefenderSide ? [init.defender, init.attacker] : [init.attacker, init.defender];
        const navalGid = bgmSide.generalId || getFactionGeneral(bgmSide.factionId)?.generalId;
        const navalCulture = (navalGid ? getGeneralCulture(navalGid) : undefined)
            || bgmSide.region || bgmFoe.region;
        audioManager.enterScene13Bgm(navalCulture);
        if (!init.battleBriefing && !speechAnnouncer.isSTierBusy() && !audioManager.isSpeechDucking()) {
            audioManager.play('naval_horn', { fadeInMs: 120 });
        }
        this.lastPhase = 'approach';
        this.finalTroops = null;
        this.errorLogged = false;
        this.camWorldX = NAVAL_WORLD_W / 2;
        this.camWorldY = NAVAL_WORLD_H / 2;
        this.camTgt = null;
        this.camVel = { x: 0, y: 0 };
        this.camMoving = false;
        this.camWatchShipId = null;
        this.camTier = 4;
        this.subtitleQueue = [];
        this.subtitleAt = -99;
        this.active = true;
        this.lingering = false;
        navalHiddenUnitIds.clear();
        for (const id of init.hiddenUnitIds ?? []) if (id) navalHiddenUnitIds.add(id);
        // 🔴 [2026-11-20] 混编舰队旗/前/中/后四键都要预载；原先只载 shipKey（中排）→ 其余槽位长期棕色剪影
        // 🔴 [2026-11-21] 等船体 + 船帆齐再首帧，避免交战前期剪影/秃船闪一下
        this.assetsReady = false;
        NavalFxSprites.preload();
        for (const k of DE_FX_KEYS) getDeFx(k);
        getDeSeaImg(0); getDeSeaImg(1); getDeSeaImg(2);
        if (this.canvas) this.canvas.style.display = 'block';
        if (!this.fleetView) this.requestNavalGroundGL();
        this.coverStrategyMap();
        document.body.classList.add('naval-war-active');
        (window as any).game?.combatUI?.applyScene13Layout?.(true);
        (window as any).game?.combatUI?.syncNavalWarStart?.(
            init.title || `${init.attacker.name} 迎战 ${init.defender.name}`,
            init.battleYear ?? null,
        );
        const wind = windName(this.sim.windAng);
        this.say(init.title || `${init.attacker.name} 迎战 ${init.defender.name}`);
        this.say(`${this.isInland() ? '江上' : '海上'}${wind}，${getNavalShipChineseName(init.attacker.shipKey)} 对 ${getNavalShipChineseName(init.defender.shipKey)}`);
        if (init.subtitleExtra) this.say(init.subtitleExtra);
        this.cancelBattleBriefing();
        const briefingText = init.battleBriefing?.trim();
        if (briefingText) this.startBattleBriefing(briefingText);
        void this.preloadBattleAssetsThenRender(init);
    }

    /** 开战前等本场全部船型贴图与对应帆层就绪，再画首帧 */
    private async preloadBattleAssetsThenRender(init: NavalWarInit): Promise<void> {
        // 新场面的船模、岸、海都是现算的，不等贴图
        if (this.fleetView) { this.assetsReady = true; this.render(0); return; }
        const runId = this.runId;
        const attKeys = this.collectSideShipKeys(init.attacker);
        const defKeys = this.collectSideShipKeys(init.defender);
        const shipKeys = [...new Set([...attKeys, ...defKeys])];
        try {
            await LegionPhalanxDrawer.ensureUnitTypesReady(shipKeys);
            const sailJobs: Promise<unknown>[] = [];
            const enqueueSails = (keys: string[], factionId: string) => {
                const group = LegionPhalanxDrawer.sailGroupOf(factionId);
                for (const key of keys) {
                    if (!needsSail(key)) continue;
                    const deltas = getSailDeltas(key);
                    if (!deltas) continue;
                    for (const dl of deltas) {
                        sailJobs.push(loadSailPartAsync(getSailPartDir(dl.part, group)));
                        if (group !== 'west') sailJobs.push(loadSailPartAsync(getSailPartDir(dl.part, 'west')));
                    }
                }
            };
            enqueueSails(attKeys, init.attacker.factionId);
            enqueueSails(defKeys, init.defender.factionId);
            if (sailJobs.length > 0) await Promise.all(sailJobs);
            // 势力色预染：16 向每张帧图第一次被画时遮罩还没载入，会先画几帧未染色原图，
            // 船一转到没画过的方向就闪一下原色。开战前把双方船型各方向各动作都染好；最多等 3 秒。
            const tintJobs: Promise<unknown>[] = [];
            const enqueueTints = (keys: string[], factionId: string) => {
                for (const key of keys) {
                    const set: any = LegionPhalanxDrawer.getUnitAssets(key);
                    if (!set) continue;
                    for (const anim of ['MOVE', 'ATTACK', 'IDLE'] as const) {
                        const arr: HTMLImageElement[] | undefined = set[anim];
                        if (!arr) continue;
                        for (const img of arr) {
                            if (img && img.complete && img.naturalWidth > 0) {
                                tintJobs.push(SpriteTinter.getTintedSpriteReady(img, factionId).catch(() => undefined));
                            }
                        }
                    }
                }
            };
            enqueueTints(attKeys, init.attacker.factionId);
            enqueueTints(defKeys, init.defender.factionId);
            if (tintJobs.length > 0) {
                await Promise.race([Promise.all(tintJobs), new Promise((r) => setTimeout(r, 3000))]);
            }
        } catch (e) {
            console.warn('[NavalWar] 开战船模预载失败，仍进入场面', e);
        }
        if (runId !== this.runId || (!this.active && !this.lingering)) return;
        this.assetsReady = true;
        this.render(0);
    }

    /** 一方混编用到的全部船型键（旗舰 + 前/中/后 + 主键），开战预载与按需补载共用 */
    private collectSideShipKeys(side: NavalWarSideInit): string[] {
        const keys = [
            side.shipKey,
            side.flagShipKey,
            side.rowShipKeys?.front,
            side.rowShipKeys?.main,
            side.rowShipKeys?.back,
        ].filter((k): k is string => !!k);
        return [...new Set(keys)];
    }

    private makeSim(init: NavalWarInit, allowFleet = true): NavalBattleSim {
        const tierOf = (s: NavalWarSideInit) => {
            const cfg = getGeneralEliteConfig(s.generalId ?? undefined) ?? getFactionEliteConfig(s.factionId);
            return cfg ? cfg.tier : null;
        };
        const hasGenOf = (s: NavalWarSideInit) => !!(s.generalId || s.generalName || s.isFamous);
        /** 交战阵时代：武将落段 → 势力按战役年落段；缺省不传（模拟层按横队） */
        const eraOf = (s: NavalWarSideInit): NavalFleetEra | null => {
            const byGen = getGeneralEra(s.generalId ?? null, s.factionId);
            if (byGen) return byGen;
            return getFactionEraAt(s.factionId, init.battleYear ?? null) ?? null;
        };
        const simInit: NavalSimInit = {
            attacker: {
                factionId: init.attacker.factionId,
                troops: init.attacker.troops,
                shipKey: init.attacker.shipKey,
                flagShipKey: init.attacker.flagShipKey,
                rowShipKeys: init.attacker.rowShipKeys,
                isFamous: init.attacker.isFamous,
                generalId: init.attacker.generalId ?? null,
                eliteTier: tierOf(init.attacker),
                hasGeneral: hasGenOf(init.attacker),
                techs: this.techsOf(init, 'attacker').map((t) => t.de),
                era: eraOf(init.attacker),
            },
            defender: {
                factionId: init.defender.factionId,
                troops: init.defender.troops,
                shipKey: init.defender.shipKey,
                flagShipKey: init.defender.flagShipKey,
                rowShipKeys: init.defender.rowShipKeys,
                isFamous: init.defender.isFamous,
                generalId: init.defender.generalId ?? null,
                eliteTier: tierOf(init.defender),
                hasGeneral: hasGenOf(init.defender),
                techs: this.techsOf(init, 'defender').map((t) => t.de),
                era: eraOf(init.defender),
            },
            seed: init.seed,
            noTimeLimit: init.noTimeLimit,
            favored: init.favored ?? null,
            isScriptMode: init.isScriptMode,
            attackerRight: !!init.followedOnDefenderSide,
            isWater: (x, y) => this.isWaterAt(x, y),
            windCode: init.windCode ?? null,
            weatherKind: (init.weatherKind as NavalWeatherKind | null | undefined) ?? null,
        };
        const legions = { attacker: init.attacker.fleetLegion ?? '', defender: init.defender.fleetLegion ?? '' };
        this.fleetStage = null;
        if (allowFleet && hasFleetStage(init.eventId, legions)) {
            const f = fleetBattle(init.eventId!, simInit, legions);
            if (f) { this.fleetStage = f.stage; return f.sim; }
        }
        return new NavalBattleSim(simInit);
    }

    /** 新场面开画布；这台电脑画不了就退回老场面，仗照打 */
    private openFleet(init: NavalWarInit): void {
        if (!this.fleetStage || !(this.sim instanceof FleetSim)) return;
        const cv = document.createElement('canvas');
        cv.id = 'naval-fleet-canvas';
        cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:400;pointer-events:none;';
        document.body.appendChild(cv);
        this.fleetCanvas = cv;
        try {
            this.fleetView = new FleetView(cv, this.sim, this.fleetStage, this.colors);
            void LegionFlagDrawer.preloadCampFlags([init.attacker.factionId, init.defender.factionId].filter(Boolean)).catch(() => { /* 没备好就先用灰布旗 */ });
        } catch (e) {
            console.error('[NavalWar] 新海战画面开不了，退回老场面', e);
            this.reportFleet('openFailed', { error: String(e) });
            this.closeFleet();
            this.sim = this.makeSim(init, false);
        }
    }

    private closeFleet(): void {
        this.fleetView?.destroy();
        this.fleetView = null;
        this.fleetStage = null;
        this.fleetCanvas?.remove();
        this.fleetCanvas = null;
    }

    /** 开发期把这一场的帧时间写进 scratch/scene13_probe_log.jsonl（why=navalFleet），流畅度由 CC 自己读 */
    private reportFleet(stage: string, extra: Record<string, unknown> = {}): void {
        if (!import.meta.env.DEV) return;
        const body = { at: new Date().toISOString(), why: 'navalFleet', stage, eventId: this.init?.eventId ?? null, title: this.init?.title ?? null, dpr: window.devicePixelRatio, screen: `${window.innerWidth}x${window.innerHeight}`, ...(this.fleetView?.report() ?? {}), ...extra };
        void fetch('/api/scene13-probe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => { /* 诊断落盘失败不影响对战 */ });
    }

    /** 判完胜负后的残局：船停在原地继续漂、火继续烧，等场景退场 */
    public beginLinger(): void {
        if (!this.active) return;
        this.active = false;
        this.lingering = true;
        this.stopContactSfx();
    }

    public stop(): void {
        this.cancelBattleBriefing();
        this.stopContactSfx();
        // 陆战退场也会顺带调到这里，没打海战就不动曲池
        if (this.active || this.lingering || this.sim) audioManager.exitScene13Bgm();
        this.restoreStrategyMap();
        this.closeFleet();
        if (!this.active && !this.lingering && !this.sim) return;
        this.active = false;
        this.lingering = false;
        this.assetsReady = false;
        this.sim = null;
        this.fx = [];
        this.skillVfx = [];
        this.ambushShips.clear();
        this.lastSkillBySide = ['', ''];
        this.skillSince = { attacker: { rush: 0, shield: 0, panic: 0 }, defender: { rush: 0, shield: 0, panic: 0 } };
        this.subtitleQueue = [];
        navalHiddenUnitIds.clear();
        document.body.classList.remove('naval-war-active');
        navalSceneFlags.hideAllUnits = false;
        navalSceneFlags.unitScaleOverride = null;
        this.groundGen++;
        this.useGroundGL = false;
        this.decorItems = [];
        this.birds = [];
        if (this.groundLayerGL) {
            try { this.groundLayerGL.destroy(); } catch { /* 上下文已丢失 */ }
            this.groundLayerGL = null;
        }
        if (this.glCanvas) {
            this.glCanvas.style.display = 'none';
            this.glCanvas.style.backgroundImage = '';
        }
        if (this.canvas) {
            this.canvas.style.display = 'none';
            this.ctx?.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
        const game = (window as any).game;
        game?.combatUI?.applyScene13Layout?.(false);
        game?.cameraFollowUI?.onExitBattleScene13?.();
        game?.brawlFeedPanel?.onExitBattleScene13?.();
    }

    public tick(dt: number): void {
        if (!this.isActive() || !this.sim) return;
        try {
            this.tickInner(dt);
        } catch (e) {
            // 画面层出错绝不能卡住主循环：记一次错，按当前船力直接判胜负，交还引擎收场
            if (!this.errorLogged) {
                this.errorLogged = true;
                console.error('[NavalWar] 海战场面出错，按当前船力判定胜负', e);
            }
            if (!this.decided && this.sim && this.init) {
                const live = this.getLiveTroops() ?? { attacker: this.init.attacker.troops, defender: this.init.defender.troops };
                const winner: NavalSide = live.attacker >= live.defender ? 'attacker' : 'defender';
                this.sim.result = { winner, winnerStrength: Math.max(0.05, live[winner] / Math.max(1, this.init[winner].troops)), loserStrength: 0 };
                this.decide();
            }
        }
    }

    private tickInner(dt: number): void {
        if (!this.sim) return;
        // 船模/帆未齐：不推进模拟、不画船（等 preloadBattleAssetsThenRender）
        if (!this.assetsReady) return;
        const realDt = Math.max(0, Math.min(0.1, dt));
        this.wallT += realDt;
        if (this.active && !this.decided) {
            // 🔴 [2026-11-16 主人令「海战与陆战一致」] 与陆战同一个场景时间（主循环 dt 已乘 SCENE13_TIME_SCALE），
            //    技能槽充满、六计持续秒数才和陆战一样；一局的长短改由 NavalBattleSim.COMBAT_PACE 调
            this.acc += realDt * this.battleSpeed;
            // 🔴 2026-12-03 主人录屏要 60 帧：倍速多出的步数只在 STEP_BUDGET_MS 内做，算不完的丢掉，不往后堆
            const budgetEnd = performance.now() + NavalWarLayer.STEP_BUDGET_MS;
            let ran = 0;
            while (this.acc >= SIM_STEP) {
                if (ran > 0 && this.battleSpeed > 1 && performance.now() >= budgetEnd) { this.acc = 0; break; }
                this.acc -= SIM_STEP;
                this.sim.step(SIM_STEP);
                ran++;
                this.handleEvents(this.sim.drainEvents());
                if (this.sim.result) break;
            }
            this.effSpeed = this.battleSpeed > 1 ? Math.max(1, ran * SIM_STEP / Math.max(realDt, 1e-3)) : 1;
            if (this.sim.result) this.decide();
        } else if (this.decided || this.lingering) {
            // 残局停留期继续推进沉船计时，让最后一艘被击沉的旗舰/战船完整播完下沉动画与气泡
            if (this.sim instanceof FleetSim) this.sim.drift(realDt);
            else this.sim.time += realDt;
            for (const s of this.sim.ships) {
                if (s.state === 'sinking' && this.sim.time - s.sinkAt > 6) s.state = 'sunk';
            }
        }
        if (this.active && !this.decided && this.wallT >= this.weatherCheckAt) {
            this.weatherCheckAt = this.wallT + 1;
            this.applyWeather(true);
        }
        this.tickContactSfx(realDt);
        if (this.fleetView) {
            this.fx.length = 0;
            this.fleetView.frame(realDt * (this.active && !this.decided ? this.effSpeed : 1), this.active && !this.decided ? this.acc : 0);
            this.render(realDt);
            return;
        }
        this.updateFx(realDt);
        if (this.birds.length) stepNavalBirds(this.birds, realDt);
        this.pumpSubtitles();
        this.updateCamera(realDt);
        this.render(realDt);
    }

    /** 史载天气；半路才起风的场次（弘安之役的台风），起风之前是晴的 */
    private recordedWeather(): NonNullable<NavalWarInit['weatherKind']> | null {
        const waiting = this.sim instanceof FleetSim && !!this.sim.stage.storm && this.sim.gale < .08;
        return waiting ? null : this.init?.weatherKind ?? null;
    }

    private weatherQuery(): TacticalWeatherContext | null {
        const forceKind = this.recordedWeather();
        const forceClear = !forceKind && (this.init?.forceClearWeather === true || !!this.init?.weatherKind);
        if (this.centerLL) return { lat: this.centerLL.lat, lng: this.centerLL.lng, isSea: true, forceKind, forceClear };
        const c = this.init?.center;
        return c ? { lat: c.lat, lng: c.lng, isSea: true, forceKind, forceClear } : null;
    }

    /**
     * 天气 → 海战：同一团天气决定航速 / 射程 / 命中 / 火攻（NavalBattleSim.setWeather），
     * 风往雨雪斜飘的那边吹（setWindFromWeather）。天气来了、换了、散了都播报一句。
     */
    private applyWeather(announce: boolean): void {
        const sim = this.sim;
        const q = this.weatherQuery();
        if (!sim || !q) return;
        const forced = this.recordedWeather();
        // 史载天气：画面上那团天气散了就再起一团，模拟里始终按史载满强度
        if (forced) {
            try { syncTacticalWeatherAt(q); } catch { /* 天气失败不影响海战 */ }
        }
        let w: ReturnType<typeof queryWeatherAt> = null;
        try { w = queryWeatherAt(q); } catch { w = null; }
        const kind = forced ?? (w && w.strength >= WEATHER_MIN_STRENGTH && WEATHER_TEXT[w.kind] ? w.kind : null);
        sim.setWeather(kind, forced ? 1 : (w?.strength ?? 0));
        // 史载风向优先：不让雨雪斜飘方向把风翻过去
        if (kind && w && !this.init?.windCode) {
            const xs = Math.sin(w.windAngle);
            if (Math.abs(xs) > 0.02) sim.setWindFromWeather(Math.sign(xs));
        }
        if (kind === this.weatherKind) return;
        const prev = this.weatherKind;
        this.weatherKind = kind;
        if (!announce) {
            if (kind) this.say(WEATHER_TEXT[kind].effect);
            return;
        }
        if (kind) this.say(WEATHER_TEXT[kind].effect, true);
        else if (prev && WEATHER_TEXT[prev]) this.say(`${WEATHER_TEXT[prev].name}渐散，${this.isInland() ? '江面' : '海面'}转晴`);
    }

    private decide(): void {
        if (this.decided || !this.sim?.result || !this.init) return;
        this.decided = true;
        if (this.fleetView) this.reportFleet('decided', { sec: +this.wallT.toFixed(1), winner: this.isDraw() ? 'draw' : this.sim.result.winner });
        if (this.isDraw()) { this.settleDraw(); return; }
        const r = this.sim.result;
        // 剧本写死的胜方优先（模拟偶尔打反时，播报与残兵都跟结算走）
        const winSide: NavalSide = this.init.scriptedWinner ?? r.winner;
        const loseSide: NavalSide = winSide === 'attacker' ? 'defender' : 'attacker';
        const strength = Math.max(0.05, Math.min(1, winSide === r.winner ? r.winnerStrength : r.loserStrength));
        this.subtitleQueue = [];
        this.say(`${this.init[winSide].name} 大胜`, true);
        // 面板显示按开战兵力（核定海战＝史料数字）；写回按战略地图上的实际兵力折算同样的成数
        const shown = { attacker: 0, defender: 0 };
        shown[winSide] = Math.max(1, Math.round(this.init[winSide].troops * strength));
        this.finalTroops = { ...shown };
        const survivors = { attacker: 0, defender: 0 };
        const real = this.init[winSide].realTroops ?? this.init[winSide].troops;
        survivors[winSide] = Math.max(1, Math.round(real * strength));
        survivors[loseSide] = 0;
        try {
            this.onDecision?.(winSide, survivors);
        } catch (e) {
            console.error('[NavalWar] 胜负写回失败', e);
        }
    }

    // ─────────────────────────── 战场落在真实海面上 ───────────────────────────

    /** 世界坐标 → 战略地图 zoom 9 像素（墨卡托投影像素是线性的，任何缩放都按 2^(z-9) 换算） */
    private worldToRefPx(x: number, y: number, base: L.Point): L.Point {
        return L.point(base.x + (x - NAVAL_WORLD_W / 2) * U_REF, base.y + (y - NAVAL_WORLD_H / 2) * U_REF);
    }

    /**
     * 选战场中心 + 采样海陆：在开战点附近找一处「战场矩形里陆地最少」的水面（近的优先），
     * 然后按格采样海陆给模拟绕岸用。陆地太多（找不到像样的水面）就不绕岸，免得船卡死。
     */
    private setupGeography(map: L.Map | null, center: { lat: number; lng: number } | null): void {
        this.landGrid = null;
        this.centerLL = null;
        this.centerPx = null;
        if (!map) return;
        const c0 = center ? L.latLng(center.lat, center.lng) : map.getCenter();
        const Z = NAVAL_SCENE_ZOOM;
        const p0 = map.project(c0, Z);
        const seaAt = (p: L.Point): boolean => {
            try {
                const ll = map.unproject(p, Z);
                return TerrainSpeedSystem.isSeaAt({ lat: ll.lat, lng: ll.lng });
            } catch { return true; }
        };
        const landFrac = (base: L.Point): number => {
            let land = 0, n = 0;
            for (let i = 0; i <= 15; i++) {
                for (let j = 0; j <= 8; j++) {
                    const p = this.worldToRefPx(NAVAL_WORLD_W * (-0.15 + 1.30 * i / 15), NAVAL_WORLD_H * (-0.15 + 1.30 * j / 8), base);
                    if (!seaAt(p)) land++;
                    n++;
                }
            }
            return land / n;
        };
        let best = p0, bestScore = Infinity, bestFrac = landFrac(p0);
        if (bestFrac > 0.40) {
            const rings = [300, 600, 1000, 1500, 2200, 3000];
            for (const r of rings) {
                const steps = 12;
                for (let k = 0; k < steps; k++) {
                    const a = k * Math.PI * 2 / steps;
                    const cand = L.point(p0.x + Math.cos(a) * r, p0.y + Math.sin(a) * r);
                    const f = landFrac(cand);
                    const score = Math.max(0, f - 0.15) + r / 10000;
                    if (score < bestScore) { bestScore = score; best = cand; bestFrac = f; }
                }
                if (bestFrac <= 0.25) break;   // 已有近海开阔水域即可，不必推去无陆纯海
            }
        }
        this.centerPx = best;
        this.centerLL = map.unproject(best, Z);
        if (bestFrac > 0.55) return;   // 四面是陆：不绕岸
        const cols = Math.ceil((NAVAL_WORLD_W + LAND_MARGIN * 2) / LAND_CELL) + 1;
        const rows = Math.ceil((NAVAL_WORLD_H + LAND_MARGIN * 2) / LAND_CELL) + 1;
        const grid = new Uint8Array(cols * rows);
        for (let i = 0; i < cols; i++) {
            for (let j = 0; j < rows; j++) {
                const p = this.worldToRefPx(i * LAND_CELL - LAND_MARGIN, j * LAND_CELL - LAND_MARGIN, best);
                grid[j * cols + i] = seaAt(p) ? 1 : 0;
            }
        }
        this.landGrid = grid;
        this.landCols = cols;
        this.landRows = rows;
    }

    /** 船、旗、标签、浪花的固定缩放（恒为战略 zoom 9 同大，不随战略地图 zoom 变动） */
    private mapScaleAt(): number {
        return STRATEGIC_SHIP_SCALE;
    }

    private isWaterAt(x: number, y: number): boolean {
        if (this.useGroundGL && this.groundLayerGL) {
            const glX = TAC_MAP_HALF_W + (x - NAVAL_WORLD_W / 2);
            const glY = TAC_MAP_HALF_H + (y - NAVAL_WORLD_H / 2);
            const W = TAC_MAP_HALF_W * 2;
            const H = TAC_MAP_HALF_H * 2;
            if (glX < 0 || glY < 0 || glX >= W || glY >= H) return true;
            return this.groundLayerGL.isWaterAt(glX, glY, W, H);
        }
        const g = this.landGrid;
        if (!g) return true;
        const i = Math.round((x + LAND_MARGIN) / LAND_CELL);
        const j = Math.round((y + LAND_MARGIN) / LAND_CELL);
        if (i < 0 || j < 0 || i >= this.landCols || j >= this.landRows) return true;
        return g[j * this.landCols + i] === 1;
    }

    /** 初始化/重建海战 WebGL 地面层（与陆战 Scene13 共用 Scene13GroundLayerGL，水域 ≥90% / 陆地 ≤10%） */
    private requestNavalGroundGL(): void {
        if (!this.glCanvas || !this.init) return;
        const gen = ++this.groundGen;
        const glCv = this.glCanvas;
        const lat = this.centerLL?.lat ?? this.init.center?.lat ?? 35;
        const lng = this.centerLL?.lng ?? this.init.center?.lng ?? 20;
        const map = this.getMap();
        const centerPx = this.centerPx ?? (map && this.centerLL ? map.project(this.centerLL, NAVAL_SCENE_ZOOM) : null);
        const built = buildNavalGroundData({
            lat,
            lng,
            seed: this.init.seed,
            isRealWaterAt: (map && centerPx) ? (wx, wy) => {
                try {
                    const ll = map.unproject(this.worldToRefPx(wx, wy, centerPx), NAVAL_SCENE_ZOOM);
                    return TerrainSpeedSystem.isSeaAt({ lat: ll.lat, lng: ll.lng });
                } catch {
                    return true;
                }
            } : undefined,
        });
        this.decorItems = built.decorItems.slice().sort((a, b) => a.y - b.y);
        for (const it of this.decorItems) ensureNavalNatureLoaded(it.spriteName);
        // 飞鸟：按战场经纬度取本地鸟种，成群巡航（与陆战 Scene13 同口径）
        this.birds = spawnNavalBirds(built.lat, built.lng, this.init.seed || 'naval');

        const waterTile = built.groundTiles.water || 'wt2';
        glCv.style.backgroundImage = `url(/SUCAI_TERRAIN/${waterTile}.png)`;
        glCv.style.backgroundRepeat = 'repeat';
        glCv.style.backgroundPosition = 'center center';
        glCv.style.display = 'block';

        void Scene13GroundLayerGL.create(glCv, built.mapData, built.groundTiles, { isSiege: false, isNaval: true }).then((glLayer) => {
            if (gen !== this.groundGen || !this.isActive()) {
                glLayer.destroy();
                return;
            }
            if (this.groundLayerGL) {
                try { this.groundLayerGL.destroy(); } catch { /* ignore */ }
            }
            this.groundLayerGL = glLayer;
            glLayer.setSeasonalGroundProfile(built.lat, built.lng, built.isSnowGround);
            this.useGroundGL = true;
        }).catch((err) => {
            console.warn('[NavalWar] WebGL 海战地面初始化失败，保留 2D 铺底:', err);
        });
    }

    /** 本帧的世界 → 屏幕换算（独立海战镜头，全程不读/不改 Leaflet zoom 与视野） */
    private frameXf(vw: number, vh: number): { ax: number; ay: number; u: number } {
        return {
            ax: vw / 2 + (NAVAL_WORLD_W / 2 - this.camWorldX) * U_REF,
            ay: vh / 2 + (NAVAL_WORLD_H / 2 - this.camWorldY) * U_REF,
            u: U_REF,
        };
    }

    // ─────────────────────────── 事件 → 特效 / 播报 / 音效 ───────────────────────────

    private sideName(side: NavalSide): string {
        return this.init?.[side].name ?? (side === 'attacker' ? '攻方' : '守方');
    }

    private handleEvents(events: NavalEvent[]): void {
        const sim = this.sim!;
        for (const e of events) {
            switch (e.type) {
                case 'fire': {
                    if (e.weapon === 'cannon') {
                        this.fx.push({ k: 'muzzle', x: e.x, y: e.y, tx: e.tx, ty: e.ty, t: 0 });
                        this.playNavalSound('naval_cannon_fire', e.x, e.y, 0.35);
                    } else if (e.weapon === 'arrow' || e.weapon === 'javelin') {
                        this.playNavalSound('naval_arrow_fire', e.x, e.y, 0.45);
                    } else if (e.weapon === 'trebuchet') {
                        this.playNavalSound('siege_launch', e.x, e.y, 0.75);
                    } else if (e.weapon === 'greekfire') {
                        this.playNavalSound('flamethrower_fire', e.x, e.y, 0.65);
                    }
                    break;
                }
                case 'impact':
                    if (e.hit) {
                        if (e.weapon === 'cannon') this.fx.push({ k: 'deImpact', key: 'FX_EXPLOSION', x: e.x, y: e.y, t: 0, dur: 0.45, scale: 0.65 });
                        else if (e.weapon === 'trebuchet') {
                            this.fx.push({ k: 'deImpact', key: 'FX_TREBUCHET_SMOKE', x: e.x, y: e.y, t: 0, dur: 0.48, scale: 0.72 });
                            this.playNavalSound('siege_impact', e.x, e.y, 0.6);
                        } else if (e.weapon === 'greekfire') {
                            this.fx.push({ k: 'deImpact', key: 'FLAMETHROWER_FLAME', x: e.x, y: e.y, t: 0, dur: 0.4, scale: 0.62 });
                        } else this.fx.push({ k: 'spark', x: e.x, y: e.y, t: 0 });
                    } else {
                        this.fx.push({ k: 'splash', x: e.x, y: e.y, t: 0, big: e.weapon === 'cannon' || e.weapon === 'trebuchet' });
                        if (e.weapon !== 'arrow' && e.weapon !== 'javelin') this.playNavalSound('naval_cannon_splash', e.x, e.y, 0.4);
                    }
                    break;
                case 'ignite':
                    this.playNavalSound('flamethrower_fire', e.x, e.y, 1.2);
                    if (e.isFlag) {
                        this.say(`${this.sideName(e.side)} 旗舰起火`, true);
                        this.focusOn(e.x, e.y, 3);
                    }
                    break;
                case 'ram':
                    this.fx.push({ k: 'splash', x: e.x, y: e.y, t: 0, big: true });
                    this.fx.push({ k: 'deImpact', key: 'FX_WALL_DUST', x: e.x, y: e.y, t: 0, dur: 0.5, scale: 0.72 });
                    this.fx.push({ k: 'boom', x: e.x, y: e.y, t: 0, big: false });
                    // 战船撞击接舷：船体沉重闷撞 + 木板断裂 + 浪花溅射
                    this.playNavalSound('naval_ram', e.x, e.y, 0.55);
                    break;
                case 'boardStart':
                    this.fx.push({ k: 'deImpact', key: 'FX_WALL_DUST', x: e.x, y: e.y, t: 0, dur: 0.45, scale: 0.55 });
                    this.playNavalSound('sword_clank', e.x, e.y, 0.65);
                    break;
                case 'capture':
                    this.ambushShips.delete(e.shipId);
                    this.fx.push({ k: 'ring', x: e.x, y: e.y, t: 0, color: this.colors[e.side] });
                    if (e.defect) {
                        this.say(e.isFlag ? `敌方旗舰阵前倒戈，改挂${this.sideName(e.side)}旗号` : `一艘敌船阵前倒戈，改挂${this.sideName(e.side)}旗号`, e.isFlag);
                        this.focusOn(e.x, e.y, e.isFlag ? 4 : 2);
                    } else if (e.isFlag) {
                        this.say(`${this.sideName(e.side)} 跳帮夺下敌方旗舰`, true);
                        this.focusOn(e.x, e.y, 4);
                    } else {
                        this.say(`${this.sideName(e.side)} 接舷夺下一艘敌船，换上自家旗号`);
                        this.focusOn(e.x, e.y, 2.5);
                    }
                    break;
                case 'sink':
                    this.fx.push({ k: 'splash', x: e.x, y: e.y, t: 0, big: true });
                    this.fx.push({ k: 'boom', x: e.x, y: e.y, t: 0, big: e.explode || e.isFlag });
                    this.playNavalSound(!this.fleetView && (e.explode || e.isFlag) ? 'naval_explode' : 'naval_sink', e.x, e.y, 0.25);
                    if (e.isFlag) {
                        this.say(`${this.sideName(e.side)} 旗舰沉没`, true);
                        this.focusOn(e.x, e.y, 4);
                    }
                    break;
                case 'rally':
                    this.say(`${this.sideName(e.side)} 陷入劣势，绝地反击`, true);
                    break;
                case 'windShift': {
                    const wn = windName(sim.windAng);
                    this.say(e.windward ? `风向转为${wn}，${this.sideName(e.windward)} 占了上风` : `风向转为${wn}`, true);
                    break;
                }
                case 'rout':
                    this.say(e.reason === 'flag'
                        ? `${this.sideName(e.side)} 帅旗已倒，全军溃散`
                        : `${this.sideName(e.side)} 船队折损殆尽，掉头溃逃`, true);
                    break;
                case 'phase':
                    if (e.phase !== this.lastPhase) {
                        this.lastPhase = e.phase;
                        if (e.phase === 'exchange') this.say('进入射程，双方开始对射');
                        else if (e.phase === 'melee') this.say('两军船队绞在一起，接舷肉搏');
                    }
                    break;
                case 'sixSkill': {
                    const sideIdx: 0 | 1 = e.side === 'attacker' ? 0 : 1;
                    const skillName = this.pickSkillName(e.side, e.six);
                    this.lastSkillBySide[sideIdx] = skillName;
                    const isSelfBuff = e.six === 'gongzhan' || e.six === 'shengzhan' || e.six === 'dizhan';
                    // 即时三计（敌 / 并 / 败）动画落在实际被这一计处理的船上；持续三计落在受影响的一方全队
                    const hitShips = e.hitShipIds.map((id) => sim.getShip(id)).filter((s): s is NavalShip => !!s);
                    const points = (e.six === 'dizhan' || e.six === 'bingzhan' || e.six === 'baizhan') && hitShips.length
                        ? hitShips.map((s) => ({ x: s.x, y: s.y }))
                        : (this.sim?.ships ?? [])
                            .filter((s) => s.state === 'alive' && (isSelfBuff ? s.side === e.side : s.side !== e.side))
                            .map((s) => ({ x: s.x, y: s.y }));
                    const castAt = performance.now();
                    if (e.six === 'dizhan') for (const s of hitShips) this.ambushShips.set(s.id, castAt + 12000);
                    if (e.six === 'dizhan') {
                        // 伏兵船驶入：落点水花（陆战落点扬尘的海上对应）
                        for (const s of hitShips) this.fx.push({ k: 'splash', x: s.x, y: s.y, t: 0, big: true });
                    }
                    if (e.six === 'gongzhan' || e.six === 'shengzhan' || e.six === 'hunzhan') {
                        const tgt: NavalSide = e.six === 'hunzhan' ? (e.side === 'attacker' ? 'defender' : 'attacker') : e.side;
                        this.skillSince[tgt][e.six === 'gongzhan' ? 'rush' : e.six === 'shengzhan' ? 'shield' : 'panic'] = castAt;
                    }
                    const onLeft = (e.side === 'attacker') !== !!this.init?.followedOnDefenderSide;
                    // 新场面的六计在 FleetView 里画，这里只管老场面
                    if (!this.fleetView) this.skillVfx.push({
                        six: e.six,
                        side: sideIdx,
                        x: e.x,
                        y: e.y,
                        angle: e.six === 'dizhan' && hitShips.length
                            ? Math.atan2(hitShips.reduce((a, s) => a + Math.sin(s.heading), 0), hitShips.reduce((a, s) => a + Math.cos(s.heading), 0))
                            : onLeft ? 0 : Math.PI,
                        startMs: castAt,
                        dur: SIX_VFX_SEC,
                        targets: [],
                        points,
                    });
                    if (this.skillVfx.length > 12) this.skillVfx.splice(0, this.skillVfx.length - 12);
                    (window as any).game?.combatUI?.onScene13SkillCast?.(e.side, e.six, skillName);
                    break;
                }
            }
        }
    }

    /** 与陆战 Scene13WarLayer.triggerScene13Skill 同一套规则挑选四字技能名（本将专属技优先，三十六计原书六计保底） */
    private pickSkillName(side: NavalSide, six: TacticalSixSet): string {
        const sideIdx: 0 | 1 = side === 'attacker' ? 0 : 1;
        const gid = this.init?.[side].generalId ?? null;
        const holdOrRetreatNames = new Set([
            '步步为营', '固若金汤', '壁垒森严', '金城汤池', '据险持重',
            '先据山险', '持重待疲', '休养生息', '据垒固守', '缓攻懈敌', '三舍避锋',
        ]);
        const strikeNames = new Set(['迎头痛击', '肉薄骨并']);
        const matchesEffect = (name: string, baseEffect: string, targetSix: TacticalSixSet): boolean => {
            const histSix = thirtySixStratagemSetOf(name);
            if (histSix) return histSix === targetSix;
            switch (targetSix) {
                case 'gongzhan':
                    if (holdOrRetreatNames.has(name)) return false;
                    return baseEffect === '破军' || baseEffect === '死战' || baseEffect === '压制' || baseEffect === '穿透';
                case 'shengzhan':
                    if (strikeNames.has(name)) return false;
                    return holdOrRetreatNames.has(name) || baseEffect === '镇定' || baseEffect === '壁垒' || baseEffect === '减损';
                case 'dizhan':
                    return baseEffect === '奇袭';
                case 'hunzhan':
                    if (holdOrRetreatNames.has(name)) return false;
                    return baseEffect === '混乱' || baseEffect === '挫锐';
                case 'bingzhan':
                    if (holdOrRetreatNames.has(name)) return false;
                    return baseEffect === '可夺';
                case 'baizhan':
                    if (holdOrRetreatNames.has(name) || name === '隔岸观火') return false;
                    return strikeNames.has(name) || baseEffect === '歼敌';
            }
        };
        let pickedEntry = gid ? (() => {
            const p = getGeneralProfile(gid);
            const sigIds = side === 'attacker'
                ? [p?.atkAdvantageSkillId, p?.atkBalanceSkillId, p?.atkDisadvantageSkillId, p?.advantageSkillId, p?.balanceSkillId, p?.disadvantageSkillId, p?.tacticalSkillId]
                : [p?.defAdvantageSkillId, p?.defBalanceSkillId, p?.defDisadvantageSkillId, p?.advantageSkillId, p?.balanceSkillId, p?.disadvantageSkillId, p?.tacticalSkillId];
            for (const sid of sigIds) {
                if (!sid) continue;
                const e = TACTICAL_SKILL_ENTRIES_V1.find((x) => x.id === sid);
                if (e && matchesEffect(e.displayName, e.baseEffect, six)) return e;
            }
            return undefined;
        })() : undefined;
        let skillName: string;
        if (pickedEntry) {
            skillName = pickedEntry.displayName;
        } else {
            const six6 = THIRTY_SIX_BY_SET[six];
            const fresh = six6.filter((n) => n !== this.lastSkillBySide[sideIdx]);
            const pool = fresh.length > 0 ? fresh : six6;
            skillName = pool[Math.floor(Math.random() * pool.length)];
            pickedEntry = TACTICAL_SKILL_ENTRIES_V1.find((e) => e.displayName === skillName && !e.ownerGeneralId);
        }
        return skillName;
    }

    private cancelBattleBriefing(): void {
        this.tacticalIntroSeq++;
        this.battleBriefingSpeaking = false;
        if (this.battleBriefingTimer) {
            clearInterval(this.battleBriefingTimer);
            this.battleBriefingTimer = null;
        }
    }

    /** 战术播报是否仍在念／排队（退场前须等它完；见 BattleSceneLayer） */
    public isBattleBriefingSpeaking(): boolean {
        return this.battleBriefingSpeaking;
    }

    /**
     * 播放海战战术过程播报（与陆战 Scene13WarLayer 口径一致：等 S 级战略播报念完后开口，空行分段逐段播报）。
     * 🔴 [2026-11-20 主人令] 仗打完了也要念完战术播报，才准退出战术模式——判负／残局不得掐断。
     */
    private startBattleBriefing(briefingText: string): void {
        const introSeq = ++this.tacticalIntroSeq;
        this.battleBriefingSpeaking = true;
        const stillThisBattle = () => introSeq === this.tacticalIntroSeq;
        const trigger = () => {
            if (!stillThisBattle()) {
                this.battleBriefingSpeaking = false;
                return;
            }
            const paras = briefingText.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
            let idx = 0;
            const speakNext = () => {
                if (!stillThisBattle() || idx >= paras.length) {
                    this.battleBriefingSpeaking = false;
                    // 开场被播报占着没吹船号，念完两军还没接上就补吹
                    if (stillThisBattle() && this.active && !this.decided && this.sim?.phase === 'approach') {
                        audioManager.play('naval_horn', { fadeInMs: 120 });
                    }
                    return;
                }
                speechAnnouncer.announceBriefing(paras[idx++], (skipped) => {
                    if (skipped) idx = paras.length;
                    speakNext();
                }, () => speechAnnouncer.prefetchBriefing(paras[idx]), undefined, 'tactical');
            };
            speakNext();
        };
        if (speechAnnouncer.isSTierBusy()) {
            if (this.battleBriefingTimer) clearInterval(this.battleBriefingTimer);
            this.battleBriefingTimer = setInterval(() => {
                if (!stillThisBattle()) {
                    if (this.battleBriefingTimer) clearInterval(this.battleBriefingTimer);
                    this.battleBriefingTimer = null;
                    this.battleBriefingSpeaking = false;
                    return;
                }
                if (!speechAnnouncer.isSTierBusy()) {
                    if (this.battleBriefingTimer) clearInterval(this.battleBriefingTimer);
                    this.battleBriefingTimer = null;
                    trigger();
                }
            }, 100);
        } else {
            trigger();
        }
    }

    private stopContactSfx(): void {
        if (this.contactSfxOn) {
            this.contactSfxOn = false;
            this.contactQuietSec = 0;
            audioManager.stopSceneLoop('naval_battle_loop');
        }
        if (this.sailSfxOn) {
            this.sailSfxOn = false;
            audioManager.stopSceneLoop('naval_march_loop');
        }
    }

    /** 海战双层动态音景：航行/远射期铺海浪船声（naval_march_loop），近距交战/接舷平滑切接战音景并按战船数缩放（naval_battle_loop）。 */
    private tickContactSfx(dt: number): void {
        if (!this.active || this.decided || this.lingering || !this.sim) {
            this.stopContactSfx();
            return;
        }
        let attAlive = 0;
        let defAlive = 0;
        let boardingShips = 0;
        for (const s of this.sim.ships) {
            if (s.state !== 'alive') continue;
            if (s.side === 'attacker') attAlive++;
            else defAlive++;
            if (s.boardingWith !== null) boardingShips++;
        }
        const inContact = attAlive > 0 && defAlive > 0 && (this.sim.phase === 'melee' || boardingShips > 0);
        if (inContact) {
            if (this.sailSfxOn) {
                this.sailSfxOn = false;
                audioManager.stopSceneLoop('naval_march_loop');
            }
            this.contactQuietSec = 0;
            const engaged = Math.max(boardingShips, Math.min(attAlive + defAlive, 12));
            const scale = Math.min(1, 0.42 + 0.58 * Math.sqrt(Math.min(1, engaged / 10)));
            audioManager.setSceneLoopScale('naval_battle_loop', scale, 400);
            if (!this.contactSfxOn) {
                this.contactSfxOn = true;
                audioManager.startSceneLoop('naval_battle_loop');
            }
            return;
        }
        // 航行接近与远距对射阶段：轻铺海浪行船底音
        if (attAlive > 0 && defAlive > 0 && !this.contactSfxOn) {
            audioManager.setSceneLoopScale('naval_march_loop', 0.55, 450);
            if (!this.sailSfxOn) {
                this.sailSfxOn = true;
                audioManager.startSceneLoop('naval_march_loop');
            }
        } else if (this.sailSfxOn) {
            this.sailSfxOn = false;
            audioManager.stopSceneLoop('naval_march_loop');
        }
        if (!this.contactSfxOn) return;
        this.contactQuietSec += dt;
        if (this.contactQuietSec >= 1.5) {
            this.contactSfxOn = false;
            this.contactQuietSec = 0;
            audioManager.stopSceneLoop('naval_battle_loop');
        }
    }

    /** 海战单发音效按与镜头距离衰减，并带方位参数（与陆战 playBattleSound 对齐） */
    private playNavalSound(key: string, worldX: number, worldY: number, minGap: number): void {
        const last = this.sfxAt[key] ?? -99;
        if (this.wallT - last < minGap) return;
        this.sfxAt[key] = this.wallT;
        // 新海战画面有自己的镜头，camWorldX 在那边不动，要问它声源落在屏幕哪里
        const vw = window.innerWidth, vh = window.innerHeight, xf = this.frameXf(vw, vh);
        const p = this.fleetView?.toScreen(worldX, worldY)
            ?? { x: xf.ax + (worldX - NAVAL_WORLD_W / 2) * xf.u, y: xf.ay + (worldY - NAVAL_WORLD_H / 2) * xf.u };
        const dx = 2 * p.x / vw - 1, dy = 2 * p.y / vh - 1;
        const volumeScale = Math.max(0.35, 1 / Math.max(1, Math.abs(dx), Math.abs(dy)));
        try { audioManager.play(key as any, { pan: Math.max(-1, Math.min(1, dx)), volumeScale }); } catch { /* 音效失败不影响演出 */ }
    }

    /** 海战不弹底部提示横幅（2026-11-16 主人令：删除提示信息） */
    private say(_text: string, _urgent = false): void {
        this.subtitleQueue = [];
    }

    private pumpSubtitles(): void {
        this.subtitleQueue = [];
    }

    /**
     * 🔴 [2026-11-16 主人令「海战的跟随镜头…最好不要乱动」] 出大事不再把镜头拉过去（原来起火 / 夺船 / 旗舰沉没
     *    各拉一次、几秒后再拉回，一场仗来回好几趟）。大事只靠字幕播报；保留函数免得调用点散改。
     */
    private focusOn(_x: number, _y: number, _secs: number): void {
        this.focus = null;
    }

    private updateFx(dt: number): void {
        for (let i = this.fx.length - 1; i >= 0; i--) {
            const f = this.fx[i];
            f.t += dt;
            const life = f.k === 'text' ? 1.8
                : f.k === 'boom' ? (f.big ? 2.2 : 1.0)
                : f.k === 'splash' ? (f.big ? 1.15 : 0.75)
                : f.k === 'muzzle' ? NavalFxSprites.durationMs('CANNON_MUZZLE') / 1000
                : f.k === 'deImpact' ? f.dur
                : f.k === 'ring' ? 1.4
                : 0.55;
            if (f.t > life) this.fx.splice(i, 1);
        }
        if (this.fx.length > 300) this.fx.splice(0, this.fx.length - 300);
    }

    // ─────────────────────────── 镜头：平移战略地图本身 ───────────────────────────

    /**
     * 方案 A 镜头目标挑选：
     *   · 未交战期（bestTier === 4）：返回 null（稳在战场中心，双方舰队同框对阵）；
     *   · 进入交战（开火或接舷）后按「0 乱入者 → 1 维序者 → 2 旗舰 → 3 普通船」四顺位锁定；
     *   · 一旦锁定某艘交战船，只要它仍存活未溃逃就持续跟随，绝不定时跳切，彻底杜绝来回晃。
     */
    private pickCamShip(sim: NavalBattleSim): NavalShip | null {
        const engaging = (s: NavalShip): boolean => (
            s.state === 'alive' && !s.routing && (
                s.boardingWith !== null ||
                sim.time - s.lastFireAt < 4.0 ||
                sim.time - s.lastHitAt < 4.0
            )
        );
        const watched = this.camWatchShipId !== null ? sim.getShip(this.camWatchShipId) : undefined;
        if (this.camTier < 4 && watched && watched.state === 'alive' && !watched.routing) {
            return watched;
        }
        const tierOf = (s: NavalShip): number => {
            if (!engaging(s)) return 4;
            if (s.repRole === 'intruder') return 0;
            if (s.repRole === 'keeper') return 1;
            if (s.role === 'flag') return 2;
            return 3;
        };
        let bestTier = 4;
        for (const s of sim.ships) {
            if (s.state !== 'alive' || s.routing) continue;
            const t = tierOf(s);
            if (t < bestTier) bestTier = t;
        }
        if (bestTier === 4) {
            this.camWatchShipId = null;
            this.camTier = 4;
            return null;
        }
        const cx = this.camTgt?.x ?? NAVAL_WORLD_W / 2;
        const cy = this.camTgt?.y ?? NAVAL_WORLD_H / 2;
        let best: NavalShip | null = null;
        let bestD2 = Infinity;
        for (const s of sim.ships) {
            if (s.state !== 'alive' || s.routing || tierOf(s) !== bestTier) continue;
            const d2 = (s.x - cx) ** 2 + (s.y - cy) ** 2;
            if (d2 < bestD2) { bestD2 = d2; best = s; }
        }
        if (best) {
            this.camWatchShipId = best.id;
            this.camTier = bestTier;
        }
        return best;
    }

    /**
     * 方案 A 稳定跟拍：
     *   · 未交战前稳在战场中心（双方舰队同框对阵）；
     *   · 交战后按四顺位平滑跟随（2.0 秒低通 + 16% 启动 / 3% 停稳大死区 + 柔和限速）。
     */
    private updateCamera(dt: number): void {
        const sim = this.sim;
        if (!sim || dt <= 0) return;
        const target = this.pickCamShip(sim);
        const rawX = target ? target.x : NAVAL_WORLD_W / 2;
        const rawY = (target ? target.y : NAVAL_WORLD_H / 2) + 45;
        if (!this.camTgt) this.camTgt = { x: rawX, y: rawY };
        const a = 1 - Math.exp(-dt / 2.0);
        this.camTgt.x += (rawX - this.camTgt.x) * a;
        this.camTgt.y += (rawY - this.camTgt.y) * a;
        // ② 目标在屏幕上离中心多远
        const vw = window.innerWidth, vh = window.innerHeight;
        const xf = this.frameXf(vw, vh);
        const offX = xf.ax + (this.camTgt.x - NAVAL_WORLD_W / 2) * xf.u - vw / 2;
        const offY = xf.ay + (this.camTgt.y - NAVAL_WORLD_H / 2) * xf.u - vh / 2;
        // ③ 死区迟滞（16% 启动、3% 停稳，绝不来回晃）
        if (!this.camMoving && (Math.abs(offX) > vw * 0.16 || Math.abs(offY) > vh * 0.16)) this.camMoving = true;
        if (this.camMoving && Math.hypot(offX, offY) < Math.min(vw, vh) * 0.03) this.camMoving = false;
        // ④ 限速 + 限加速度
        const MAX_V = 110, MAX_A = 90;
        let wantX = 0, wantY = 0;
        if (this.camMoving) {
            wantX = offX * 1.4;
            wantY = offY * 1.4;
            const sp = Math.hypot(wantX, wantY);
            if (sp > MAX_V) { wantX *= MAX_V / sp; wantY *= MAX_V / sp; }
        }
        const dvx = wantX - this.camVel.x, dvy = wantY - this.camVel.y;
        const dv = Math.hypot(dvx, dvy);
        const maxDv = MAX_A * dt;
        if (dv > maxDv) {
            this.camVel.x += dvx * maxDv / dv;
            this.camVel.y += dvy * maxDv / dv;
        } else {
            this.camVel.x = wantX;
            this.camVel.y = wantY;
        }
        const px = this.camVel.x * dt, py = this.camVel.y * dt;
        if (Math.abs(px) + Math.abs(py) < 0.01) return;
        this.camWorldX += px / U_REF;
        this.camWorldY += py / U_REF;
    }

    // ─────────────────────────── 绘制 ───────────────────────────

    private render(dt: number): void {
        const cv = this.canvas, ctx = this.ctx, sim = this.sim;
        if (!cv || !ctx || !sim) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const vw = window.innerWidth, vh = window.innerHeight;
        const cw = Math.round(vw * dpr), ch = Math.round(vh * dpr);
        if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, vw, vh);
        if (this.fleetView) { this.renderFleetOverlay(ctx, vw, vh, cw, ch, dpr); return; }
        const xf = this.frameXf(vw, vh);
        const mapScale = this.mapScaleAt();
        const toS = (x: number, y: number) => ({ x: xf.ax + (x - NAVAL_WORLD_W / 2) * xf.u, y: xf.ay + (y - NAVAL_WORLD_H / 2) * xf.u });
        const projection: WakeProjection = {
            toWorld: (p) => ({ x: this.camWorldX + (p.x - vw / 2) / U_REF, y: this.camWorldY + (p.y - vh / 2) / U_REF }),
            toScreen: (p) => ({ x: vw / 2 + (p.x - this.camWorldX) * U_REF, y: vh / 2 + (p.y - this.camWorldY) * U_REF }),
        };
        // 战场美化与陆战共用一个开关：海面有云影光斑，夜里压成深蓝、着火的船和火箭照亮四周
        const lookOn = battleLookOn();
        const night = lookOn && this.init?.isNightBattle === true ? Math.min(1, Math.max(0, this.wallT / 1.5)) : 0;
        const look = lookOn ? 1 - 0.5 * night : 0;
        this.fireVeil.begin(night > 0);
        const wq = this.weatherQuery();
        const sky = lookOn && wq ? queryWeatherAt(wq) : null;
        const grey = !!sky && sky.strength >= 0.3 && !/^(HEATWAVE|GALE|FREEZE)$/.test(sky.kind);
        this.lookOvercast = Math.min(1, Math.max(0, this.lookOvercast + (grey ? dt : -dt) / 3));
        const order = sim.ships.filter((s) => s.state !== 'sunk' && s.state !== 'fled').sort((a, b) => a.y - b.y);
        const poses = new Map<number, ShipPose>();
        for (const s of order) poses.set(s.id, this.shipPose(s, toS(s.x, s.y)));
        // ① 海面与 DE 海岸：优先使用与陆战 Scene13 一致的 WebGL 地面层（Scene13GroundLayerGL）
        const tick = performance.now();
        if (this.useGroundGL && this.groundLayerGL && this.glCanvas) {
            if (this.glCanvas.width !== cw || this.glCanvas.height !== ch) {
                this.glCanvas.width = cw;
                this.glCanvas.height = ch;
            }
            const camZoom = xf.u * dpr;
            const camX = xf.ax * dpr - TAC_MAP_HALF_W * camZoom;
            const camY = xf.ay * dpr - TAC_MAP_HALF_H * camZoom;
            this.groundLayerGL.setCamera({ x: camX, y: camY, zoom: camZoom });
            this.groundLayerGL.look = look;
            this.groundLayerGL.overcast = this.lookOvercast;
            this.groundLayerGL.render();
        } else {
            this.drawDeSeaBackground(ctx, toS, vw, vh);
            this.drawSeaRipples(ctx, toS, xf.u, vw, vh, tick, sim.windAng);
        }
        for (const s of order) {
            const p = poses.get(s.id)!;
            const routA = sim.routAlpha(s);
            const speedRatio = Math.max(0, Math.min(1, (s.speed - 10) / 36));
            const wakeMoving = s.state === 'alive' && s.speed > 10 && s.boardingWith === null && routA > 0.05;
            NavalWakeDrawer.drawNavalWakes(
                ctx,
                [{ x: p.x, y: p.y, r: 0, isAlive: s.state === 'alive', dir: p.dir, rot: p.rot, deg: p.deg, shipLen: p.len }],
                p.dir, mapScale, tick, wakeMoving,
                undefined, p.len * 1.15, `navalwar-${this.runId}-${s.id}`, projection,
                {
                    minStepPx: 3.2,
                    alphaScale: Math.pow(speedRatio, 0.85) * routA,
                    frontAlphaScale: 0.45,
                },
            );
        }
        for (const s of order) this.drawBoardingLink(ctx, s, toS, xf.u);
        // ② 旗杆（在船后面）→ 船 → 旗面，穿插海岸树木与海礁按脚点 y 深度排序
        const decor = this.decorItems;
        let di = 0;
        let si = 0;
        const drawOneShip = (s: NavalShip) => {
            const p = poses.get(s.id)!;
            const routA = sim.routAlpha(s);
            const showFlag = s.state === 'alive' && routA > 0.02;
            const flagScale = s.role === 'flag' ? mapScale : mapScale * 0.78;
            // 只有整船倒戈才收旗。旧旗降到船舷后换色，杆和旗面共用同一个支点。
            const swap = s.defectInvulnT - 1.85;
            const down = Math.min(1, Math.max(0, (1.1 - Math.abs(swap)) / 0.9));
            const fold = down * down * (3 - 2 * down);
            const flagAlpha = routA * Math.min(1, (1 - fold) * 3);
            const faction = (swap > 0 ? this.init?.[s.side === 'attacker' ? 'defender' : 'attacker'].factionId : s.factionId) || 'panshu';
            if (showFlag) {
                ctx.save();
                ctx.globalAlpha *= flagAlpha;
                ctx.translate(p.x, p.y);
                if (fold) ctx.rotate(fold * 1.35);
                LegionFlagDrawer.drawPole(ctx, { x: 0, y: 0 }, flagScale, faction);
                ctx.restore();
            }
            this.drawShip(ctx, s, p, xf.u, mapScale);
            if (night > 0 && s.state === 'alive') {
                // 夜航的船尾挂一盏灯
                const lx = p.x - Math.cos(s.heading) * p.len * 0.38, ly = p.y - Math.sin(s.heading) * p.len * 0.30 - p.len * 0.14;
                drawDeFxFrame(ctx, 'FX_FIRE_TORCH', lx, ly, (this.wallT * 0.6 + s.id * 0.23) % 1, 0.5 * p.hs, routA);
                this.fireVeil.add(lx, ly + p.len * 0.12, p.len * 1.15, 0.62 * routA, s.id);
            }
            if (showFlag) {
                ctx.save();
                ctx.globalAlpha *= flagAlpha;
                ctx.translate(p.x, p.y);
                if (fold) ctx.rotate(fold * 1.35);
                LegionFlagDrawer.drawFlag(ctx, { x: 0, y: 0 }, 0, flagScale, Date.now() + s.id * 180, faction, this.init?.battleYear ?? undefined);
                ctx.restore();
            }
        };
        const drawOneDecor = (it: NavalDecorItem) => {
            const sp = toS(it.x, it.y);
            if (sp.x < -180 || sp.x > vw + 180 || sp.y < -180 || sp.y > vh + 240) return;
            drawNavalDecorItem(ctx, it.spriteName, sp.x, sp.y, xf.u * it.scale, Math.abs(Math.floor(it.x * 7 + it.y * 13)));
        };
        const vfxNow = performance.now();
        this.skillVfx = this.skillVfx.filter((v) => vfxNow - v.startMs <= v.dur * 1000);
        const worldOrigin = toS(0, 0);
        if (this.skillVfx.length) {
            ctx.save();
            ctx.translate(worldOrigin.x, worldOrigin.y);
            ctx.scale(xf.u, xf.u);
            drawScene13SkillCastVfx(ctx, this.skillVfx, 'ground', () => 0, vfxNow, 'mist');
            ctx.restore();
        }
        while (si < order.length && di < decor.length) {
            if (decor[di].y <= order[si].y) drawOneDecor(decor[di++]);
            else drawOneShip(order[si++]);
        }
        while (di < decor.length) drawOneDecor(decor[di++]);
        while (si < order.length) drawOneShip(order[si++]);
        // 飞鸟盖在船与海岸装饰之上（空中层，同陆战 lift）
        const birdScale = Math.max(0.55, Math.min(1.15, xf.u * 0.92));
        for (const bird of this.birds) {
            const sp = toS(bird.x, bird.y);
            if (sp.x < -200 || sp.x > vw + 200 || sp.y < -260 || sp.y > vh + 200) continue;
            drawNavalBird(ctx, bird, sp.x, sp.y, birdScale, this.wallT);
        }
        for (const s of order) this.drawBoardingMelee(ctx, s, toS, xf.u, mapScale);
        this.drawProjectiles(ctx, toS, xf.u, mapScale);
        this.drawFx(ctx, toS, xf.u, mapScale);
        if (this.skillVfx.length) {
            ctx.save();
            ctx.translate(worldOrigin.x, worldOrigin.y);
            ctx.scale(xf.u, xf.u);
            drawScene13SkillCastVfx(ctx, this.skillVfx, 'top', () => 0, vfxNow, 'mist', (x, y, k, _seed, alpha) => drawDeFxFrame(ctx, 'FX_FIRE_SMALL', x, y, (this.wallT * 0.6 + x * 0.013) % 1, k, alpha));
            ctx.restore();
        }
        for (const s of order) this.drawShipBadge(ctx, s, poses.get(s.id)!, mapScale);
        drawShipSkillStatusVfx(ctx, this.collectShipSkillStatus(order, poses), vfxNow * 0.001);
        // ②.5 夜战滤镜（半透明冷蓝夜幕，连同下层 glCanvas 海面与本层战船一并压暗；叠暗色天气时略浅防黑成一团）
        if (!lookOn && this.init?.isNightBattle === true) {
            const w = this.init?.weatherKind ?? null;
            const isDarkWeather =
                w === 'SEA_STORM' || w === 'MONSOON_SQUALL' || w === 'DRIZZLE_MIST' ||
                w === 'SNOW' || w === 'BLIZZARD' || w === 'FREEZE';
            const fade = Math.min(1, Math.max(0, this.wallT / 1.5));
            const alpha = (isDarkWeather ? 0.28 : 0.36) * fade;
            ctx.save();
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.fillStyle = `rgba(12, 24, 58, ${alpha.toFixed(3)})`;
            ctx.fillRect(0, 0, cw, ch);
            ctx.restore();
        }
        // ③ 天气：与陆战战术模式同一套整屏雨雪雾（WeatherLayer.renderTactical），盖在船上面
        if (wq) {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            try { renderTacticalWeather(ctx, cw, ch, wq); } catch { /* 天气失败不影响海战 */ }
        }
        if (look) {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            drawFarHaze(ctx, cw, ch, true, look);
            this.fireVeil.draw(ctx, { scale: dpr, ox: 0, oy: 0 }, this.wallT, night, NIGHT_DARK + (NIGHT_DARK_WET - NIGHT_DARK) * this.lookOvercast, 0);
        }
        // ④ 风向罗盘（右上，屏幕坐标）
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.drawWindCompass(ctx, vw);
    }

    /** 新场面盖在上面的一层：船尾势力旗、天气、风向；船、海、烟火和六计都在 FleetView 里 */
    private renderFleetOverlay(ctx: CanvasRenderingContext2D, vw: number, vh: number, cw: number, ch: number, dpr: number): void {
        this.drawFleetFlags(ctx);
        const wq = this.weatherQuery();
        if (wq) {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            try { renderTacticalWeather(ctx, cw, ch, wq); } catch { /* 天气失败不影响海战 */ }
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.drawWindCompass(ctx, vw);
    }

    /** 每条船船尾立一面势力旗，与陆战、战略地图同一套旗面和旗号；倒戈时旗放倒，换成新主的旗再竖起来 */
    private drawFleetFlags(ctx: CanvasRenderingContext2D): void {
        const init = this.init, now = performance.now();
        if (!init || !this.fleetView) return;
        for (const f of this.fleetView.shipFlags()) {
            const id = init[f.side].factionId || 'panshu', scale = f.h / LegionFlagDrawer.FLAG_HEIGHT;
            ctx.save();
            ctx.globalAlpha *= f.alpha;
            ctx.translate(f.x, f.y);
            ctx.rotate(f.lean);
            LegionFlagDrawer.drawPole(ctx, { x: 0, y: 0 }, scale, id, FLAG_POLE_RATIO);
            LegionFlagDrawer.drawFlag(ctx, { x: 0, y: 0 }, 0, scale, now + f.phase * 600, id, init.battleYear ?? undefined, FLAG_POLE_RATIO);
            ctx.restore();
        }
    }

    /** 屏幕位置 + 16 向帧 + 残差角 + 船长（与 LegionPhalanxDrawer.drawNaval 同一套换算） */
    private shipPose(s: NavalShip, at: { x: number; y: number }): ShipPose {
        const h = s.heading;
        let shipDeg = (Math.atan2(Math.cos(h), -Math.sin(h)) * 180 / Math.PI);
        shipDeg = ((shipDeg % 360) + 360) % 360;
        const shipRad = shipDeg * Math.PI / 180;
        const worldDeg = ((Math.atan2(Math.sin(shipRad), 2 * Math.cos(shipRad)) * 180 / Math.PI) % 360 + 360) % 360;
        let dir = ((Math.round((worldDeg - 45) / 22.5) % 16) + 16) % 16;
        // 换向滞回：航向在两档分界线附近小幅摆动时，原样直接取整会逐帧在两张 16 向帧之间来回切，
        // 两张帧画法/热点不同 → 船体一闪一闪。上一帧那档离中心不超过 11.25°+5° 就继续用它，
        // 偏差由下面的残差角补正，画面朝向仍跟航向连续。
        const prev = this.shipDirMemo.get(s.id);
        if (prev !== undefined && prev !== dir) {
            let off = worldDeg - (45 + 22.5 * prev);
            off = ((off % 360) + 540) % 360 - 180;
            if (Math.abs(off) <= 11.25 + 5) dir = prev;
        }
        this.shipDirMemo.set(s.id, dir);
        const frameRad = (45 + 22.5 * dir) * Math.PI / 180;
        let resDeg = shipDeg - Math.atan2(Math.sin(frameRad), 0.5 * Math.cos(frameRad)) * 180 / Math.PI;
        while (resDeg > 180) resDeg -= 360;
        while (resDeg < -180) resDeg += 360;
        const hs = HULL_BASE * this.mapScaleAt() * getNavalShipDrawScale(s.shipKey);
        return { x: at.x, y: at.y, dir, rot: resDeg * Math.PI / 180, deg: shipDeg, hs, len: this.refLen(s.shipKey) * hs };
    }

    /** 参考船长（16 向帧框最长边，素材像素）；素材没到时按楼船量级估 */
    private refLen(key: string): number {
        const hit = this.shipLenCache.get(key);
        if (hit) return hit;
        const dyn = (LegionPhalanxDrawer.getUnitAssets(key) as any)?.dyn?.IDLE;
        if (!dyn?.dirs) return 170;
        let len = 0;
        for (const d of Object.values(dyn.dirs) as { fw: number; fh: number }[]) len = Math.max(len, d.fw, d.fh);
        if (len > 0) this.shipLenCache.set(key, len);
        return len || 170;
    }

    private drawBoardingLink(ctx: CanvasRenderingContext2D, s: NavalShip, toS: (x: number, y: number) => { x: number; y: number }, u: number): void {
        if (s.boardingWith === null || s.state !== 'alive') return;
        const o = this.sim!.getShip(s.boardingWith);
        if (!o || s.id > o.id) return;
        const a = toS(s.x, s.y), b = toS(o.x, o.y);
        const nx = -(b.y - a.y), ny = b.x - a.x;
        const nl = Math.hypot(nx, ny) || 1;
        // 抛绳索带自然垂弧
        ctx.save();
        for (let k = -1; k <= 1; k++) {
            const off = k * 15 * u;
            const ax = a.x + nx / nl * off, ay = a.y + ny / nl * off;
            const bx = b.x + nx / nl * off, by = b.y + ny / nl * off;
            const cx = (ax + bx) / 2, cy = (ay + by) / 2 + 8 * u;
            ctx.strokeStyle = 'rgba(72,52,24,0.9)';
            ctx.lineWidth = Math.max(2, 3.8 * u);
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.quadraticCurveTo(cx, cy, bx, by);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(208,168,96,0.95)';
            ctx.lineWidth = Math.max(1.2, 2.0 * u);
            ctx.stroke();
        }
        ctx.restore();
    }

    /** 接舷白刃战特效：纯 DE 撞击尘烟（FX_WALL_DUST / FX_TREBUCHET_SMOKE）＋ Scene13 同款短脉冲交锋火星 */
    private drawBoardingMelee(
        ctx: CanvasRenderingContext2D,
        s: NavalShip,
        toS: (x: number, y: number) => { x: number; y: number },
        u: number,
        mapScale: number,
    ): void {
        if (s.boardingWith === null || s.state !== 'alive') return;
        const o = this.sim!.getShip(s.boardingWith);
        if (!o || s.id > o.id) return;
        const a = toS(s.x, s.y), b = toS(o.x, o.y);
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 - 12 * u;
        const dx = b.x - a.x, dy = b.y - a.y;
        const nx = -dy, ny = dx;
        const nl = Math.hypot(nx, ny) || 1;
        const ux = nx / nl, uy = ny / nl;
        const dustScale = HULL_BASE * mapScale * 0.22;

        ctx.save();
        ctx.lineCap = 'round';
        for (let slot = 0; slot < 3; slot++) {
            const cyc = (this.wallT * 2.4 + s.id * 0.43 + o.id * 0.29 + slot * 0.34) % 1;
            if (cyc > 0.55) continue;
            const k = cyc / 0.55;
            const fade = 1 - k;
            const along = (slot - 1) * 18 * u + Math.sin(slot * 3.1 + Math.floor(this.wallT * 2.4 + slot)) * 6 * u;
            const cx = mx + ux * along;
            const cy = my + uy * along;

            // DE 尘烟精灵（IMPACT_DUST / IMPACT_TREBUCHET_SMOKE）
            drawDeFxFrame(ctx, slot === 1 ? 'FX_TREBUCHET_SMOKE' : 'FX_WALL_DUST', cx, cy + 4 * u, k, dustScale, 0.45 * fade);

            // 陆战 Scene13 同款白刃战刀光剑影（锥形弯月刀罡 / 突刺枪芒 / 十字星芒）
            const cycleId = Math.floor(this.wallT * 2.4 + slot) + s.id * 7 + o.id * 13;
            const slashAng = Math.atan2(dy, dx) + ((cycleId % 2 === 0 ? 0.35 : -0.35) + Math.sin(cycleId * 1.9) * 0.45);
            const slashKind: 'slash' | 'thrust' = cycleId % 3 === 0 ? 'thrust' : 'slash';
            const slashColors = ['#FFFFFF', '#FFF8D6', '#FFE58F', '#FFD24C'];
            const slashCol = slashColors[Math.abs(cycleId) % slashColors.length];
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            drawMeleeSlashEffect(
                ctx,
                cx,
                cy - 4 * u,
                slashAng,
                (slashKind === 'thrust' ? 16 : 20) * u,
                slashKind,
                slashCol,
                (cycleId & 1) === 0,
                k,
            );
            ctx.restore();

            // Scene13 同款兵刃交锋火星
            for (let sp = 0; sp < 5; sp++) {
                const sa = sp * (Math.PI * 2 / 5) + slot * 1.7 + k * 0.4;
                const dist = k * (14 + (sp % 2) * 8) * u;
                const sx = cx + Math.cos(sa) * dist;
                const sy = cy + Math.sin(sa) * dist * 0.7 - Math.sin(k * Math.PI) * 7 * u;
                ctx.strokeStyle = `rgba(255,180,45,${(0.9 * fade).toFixed(3)})`;
                ctx.lineWidth = Math.max(1.1, 2.0 * u * fade);
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(sx - Math.cos(sa) * 5 * u, sy - Math.sin(sa) * 3.5 * u);
                ctx.stroke();
                ctx.fillStyle = `rgba(255,255,255,${fade.toFixed(3)})`;
                ctx.beginPath();
                ctx.arc(sx, sy, 1.3 * u * fade, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    }

    /** 与陆战 Scene13 一致：预先将多层 DE 海水贴图烘焙到离屏画布，每帧只做几次纯 GPU drawImage 平铺，不每帧 createPattern/旋转 */
    private drawDeSeaBackground(
        ctx: CanvasRenderingContext2D,
        toS: (x: number, y: number) => { x: number; y: number },
        vw: number,
        vh: number,
    ): void {
        const baked = getBakedDeSeaCanvas();
        if (!baked) {
            ctx.fillStyle = '#255a82';
            ctx.fillRect(0, 0, vw, vh);
            return;
        }
        const o = toS(0, 0);
        const S = baked.width;
        const startX = Math.floor((((o.x % S) + S) % S) - S);
        const startY = Math.floor((((o.y % S) + S) % S) - S);
        for (let y = startY; y < vh; y += S) {
            for (let x = startX; x < vw; x += S) {
                ctx.drawImage(baked, x, y);
            }
        }
    }

    /** zoom > 12 时 CoastalWaveLayer 退场：按同款深蓝波谷+亮波峰画世界锚定的动态海面波纹 */
    private drawSeaRipples(
        ctx: CanvasRenderingContext2D,
        toS: (x: number, y: number) => { x: number; y: number },
        u: number,
        vw: number,
        vh: number,
        tick: number,
        windAng: number,
    ): void {
        if (!this.centerLL) return;
        const t = tick / 1000;
        const stormBoost = getSeaStormWaveBoostAt(this.centerLL.lat, this.centerLL.lng, tick);
        const cell = 54;
        const o0 = toS(0, 0);
        const minWx = -o0.x / u - cell;
        const maxWx = (vw - o0.x) / u + cell;
        const minWy = -o0.y / u - cell;
        const maxWy = (vh - o0.y) / u + cell;
        const ix0 = Math.floor(minWx / cell), ix1 = Math.ceil(maxWx / cell);
        const iy0 = Math.floor(minWy / cell), iy1 = Math.ceil(maxWy / cell);
        const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
        const rippleFreq = 0.16 * (1 + stormBoost * 1.35);
        const travelScale = (4.5 + stormBoost * 4.0) * Math.max(0.75, u * 0.55);
        const halfScale = (1 + stormBoost * 0.45) * Math.max(0.85, u * 0.6);
        const liftScale = 1 + stormBoost * 0.90;
        const waveBaseAng = windAng + Math.PI / 2;

        for (let iy = iy0; iy <= iy1; iy++) {
            for (let ix = ix0; ix <= ix1; ix++) {
                let h = (ix * 374761393 + iy * 668265263) ^ 0x5bf03635;
                h = Math.imul(h ^ (h >>> 13), 1274126177);
                const r0 = ((h >>> 0) & 0xffff) / 65536;
                if (r0 < 0.18) continue;
                const r1 = ((h >>> 16) & 0xff) / 256;
                const r2 = ((h >>> 24) & 0xff) / 256;
                const wx = (ix + 0.15 + r1 * 0.7) * cell;
                const wy = (iy + 0.15 + r2 * 0.7) * cell;
                if (this.landGrid && !this.isWaterAt(wx, wy)) continue;
                const sp = toS(wx, wy);
                if (sp.x < -30 || sp.x > vw + 30 || sp.y < -30 || sp.y > vh + 30) continue;

                const phaseOff = ((h >>> 8) & 0xff) / 256;
                const phase = (t * rippleFreq + phaseOff) % 1;
                const crest = Math.sin(phase * Math.PI);
                if (crest < 0.18 - stormBoost * 0.06) continue;
                const bucket = Math.min(3, Math.floor(crest * 4));
                const angJitter = (r0 - 0.5) * 0.55;
                const ang = waveBaseAng + angJitter;
                const dx = Math.cos(ang), dy = Math.sin(ang);
                const nx = -dy, ny = dx;
                const travel = (phase - 0.5) * travelScale;
                const cx = sp.x - nx * travel, cy = sp.y - ny * travel;
                const baseLen = 8 + r1 * 9;
                const half = baseLen * (0.38 + crest * 0.12) * halfScale;
                const lift = (0.45 + crest * 0.55) * liftScale;
                const path = paths[bucket];
                path.moveTo(cx - dx * half, cy - dy * half);
                path.quadraticCurveTo(cx + nx * lift, cy + ny * lift, cx + dx * half, cy + dy * half);
            }
        }

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const troughAlphaMul = 0.055 * (1 + stormBoost * 1.2);
        const crestAlphaMul = 0.22 * (1 + stormBoost * 1.15);
        for (let bucket = 0; bucket < paths.length; bucket++) {
            const strength = (bucket + 1) / paths.length;
            ctx.strokeStyle = `rgba(8, 45, 72, ${(troughAlphaMul * strength).toFixed(3)})`;
            ctx.lineWidth = 2.0 + stormBoost * 0.7;
            ctx.stroke(paths[bucket]);
            ctx.strokeStyle = `rgba(195, 232, 242, ${(crestAlphaMul * strength).toFixed(3)})`;
            ctx.lineWidth = 0.9 + stormBoost * 0.45;
            ctx.stroke(paths[bucket]);
        }
        ctx.restore();
    }

    /**
     * 弹丸用与陆战同一套 DE 抛射物精灵。
     * 🔴 [2026-11-19] 甲板箭层按船型：普通箭 / 弩箭（加莱系）；火箭非默认；古典撞角船另有标枪。
     */
    private drawProjectiles(
        ctx: CanvasRenderingContext2D,
        toS: (x: number, y: number) => { x: number; y: number },
        u: number,
        mapScale: number,
    ): void {
        const sim = this.sim;
        if (!sim || sim.projectiles.length === 0) return;
        const baseScale = HULL_BASE * mapScale * 0.45;
        for (const pr of sim.projectiles) {
            const p = Math.max(0, Math.min(1, pr.t / pr.dur));
            const s0 = toS(pr.x0, pr.y0);
            const s1 = toS(pr.x1, pr.y1);
            const dx = s1.x - s0.x;
            const dy = s1.y - s0.y;
            const dist = Math.hypot(dx, dy);
            const arcH = Math.min(dist * pr.arc, 95 * u);
            const x = s0.x + dx * p;
            const y = s0.y + dy * p - 4 * arcH * p * (1 - p);
            const vy = dy - 4 * arcH * (1 - 2 * p);
            const angle = Math.atan2(vy, dx);

            if (pr.kind === 'arrow') {
                const vis = pr.arrowVisual ?? 'arrow';
                if (vis === 'fire' && getDeFx('PROJ_ARROW_FIRE')) {
                    drawDeFxFrame(ctx, 'PROJ_ARROW_FIRE', x, y, p, baseScale * 1.9, 1, angle + Math.PI / 2, 0);
                    this.fireVeil.add(x, y, 60 * u, 0.6, pr.x0);
                } else if (vis === 'bolt' && getDeFx('PROJ_BOLT')) {
                    drawDeFxFrame(ctx, 'PROJ_BOLT', x, y, p, baseScale * 1.55, 1, angle, 0);
                } else {
                    const fx = getDeFx('PROJ_ARROW');
                    const fr = fx ? Math.floor(fx.frames / 2) : 5;
                    drawDeFxFrame(ctx, 'PROJ_ARROW', x, y, p, baseScale * 1.9, 1, angle, fr);
                }
            } else if (pr.kind === 'javelin') {
                const key = getDeFx('PROJ_SPEAR') ? 'PROJ_SPEAR' : 'PROJ_ARROW';
                drawDeFxFrame(ctx, key, x, y, p, baseScale * 1.35, 1, angle);
            } else if (pr.kind === 'cannon') {
                drawDeFxFrame(ctx, 'PROJ_BALL', x, y, (p * 2) % 1, baseScale * 1.1, 1, angle);
            } else if (pr.kind === 'trebuchet') {
                drawDeFxFrame(ctx, 'PROJ_ROCK', x, y, (p * 2) % 1, baseScale * 1.35, 1, angle);
            } else if (pr.kind === 'greekfire') {
                this.fireVeil.add(x, y, 130 * u, 1, pr.x0);
                for (let k = 0; k < 3; k++) {
                    const pk = Math.max(0, Math.min(1, p - k * 0.06));
                    const gx = s0.x + dx * pk;
                    const gy = s0.y + dy * pk - 4 * arcH * pk * (1 - pk);
                    drawDeFxFrame(ctx, 'FLAMETHROWER_FLAME', gx, gy, pk, baseScale * 0.55, 0.92, angle + Math.PI / 4);
                }
            }
        }
    }

    private drawShip(ctx: CanvasRenderingContext2D, s: NavalShip, p: ShipPose, u: number, mapScale: number): void {
        const sim = this.sim!;
        if (p.x < -400 || p.x > window.innerWidth + 400 || p.y < -400 || p.y > window.innerHeight + 400) return;
        const sinkT = s.state === 'sinking' ? sim.time - s.sinkAt : 0;
        const alpha = (s.state === 'sinking' ? Math.max(0, 1 - sinkT / 6) : 1) * sim.routAlpha(s);
        if (alpha <= 0.01) return;
        // 与 drawNaval 同量级的浮沉横摇（只动贴图，不动逻辑位）
        const bob = Math.sin(this.wallT * 1.6 + s.id * 1.7) * 1.2 * p.hs;
        const sinkY = s.state === 'sinking' ? sinkT / 6 * p.len * 0.7 : 0;
        const roll = Math.sin(this.wallT * 1.1 + s.id) * 0.02 + (s.state === 'sinking' ? sinkT * 0.05 : 0);
        const rot = p.rot + roll;
        // 开火微后坐力 + 中弹微震与受击高光
        const fireAgo = sim.time - s.lastFireAt;
        const recoil = fireAgo >= 0 && fireAgo < 0.18 && s.state === 'alive'
            ? Math.sin((fireAgo / 0.18) * Math.PI) * 3.5 * p.hs
            : 0;
        const hitAgo = sim.time - s.lastHitAt;
        // 接舷肉搏期间每帧都在扣兵力，不再触发船体抖动，保持两船平稳贴舷
        const hitFlash = s.boardingWith === null && s.burnT <= 0 && hitAgo >= 0 && hitAgo < 0.22 && s.state === 'alive' ? 1 - hitAgo / 0.22 : 0;
        const jx = (hitFlash > 0 ? Math.sin(this.wallT * 65 + s.id) * 2.2 * hitFlash * u : 0) - Math.cos(s.heading) * recoil;
        const jy = (hitFlash > 0 ? Math.cos(this.wallT * 58 + s.id) * 1.6 * hitFlash * u : 0) - Math.sin(s.heading) * recoil;

        const set: any = LegionPhalanxDrawer.getUnitAssets(s.shipKey);
        let drawn = false;
        if (set) {
            const attacking = sim.time - s.lastFireAt < 0.6 && s.state === 'alive';
            const deathFrames: HTMLImageElement[] = set.DEATH ?? [];
            let anim: 'MOVE' | 'ATTACK' | 'IDLE' | 'DEATH' = attacking && set.ATTACK?.length ? 'ATTACK' : (set.MOVE?.length ? 'MOVE' : 'IDLE');
            let useDeath = false;
            if (s.state === 'sinking' && deathFrames.length > 0) { anim = 'DEATH'; useDeath = true; }
            if (s.boardingWith !== null && set.IDLE?.length) anim = 'IDLE';
            const arr: HTMLImageElement[] = set[anim] ?? set.IDLE ?? [];
            const raw = arr[p.dir] || arr[0];
            if (raw && raw.complete && raw.naturalWidth > 0) {
                const tinted = SpriteTinter.getTintedSprite(raw, s.factionId);
                const img = tinted as CanvasImageSource;
                // 借来顶上的图按它自己的帧框切（见 LegionPhalanxDrawer.borrowedFrame）
                const borrowed = LegionPhalanxDrawer.borrowedFrame(raw, tinted);
                const dyn = set.dyn?.[anim] ?? set.dyn?.IDLE;
                // 战船是 16 向素材：帧框键就是 16 向下标；通用沉船动画（SHIP_SINK_*）为单向，兜底取 '0'
                const meta = borrowed?.box ?? (dyn?.dirs ? (dyn.dirs[String(p.dir)] ?? dyn.dirs['0']) : undefined);
                const frames = borrowed?.frames ?? dyn?.frames ?? Math.max(1, Math.round(raw.naturalWidth / raw.naturalHeight));
                let fi: number;
                if (useDeath) fi = Math.min(frames - 1, Math.floor(sinkT / (frames <= 12 ? 0.25 : 0.15)));
                else fi = Math.floor((this.wallT + s.id * 0.13) * frames / 1.5) % frames;
                ctx.save();
                ctx.globalAlpha = useDeath ? Math.min(1, alpha + 0.4) : alpha;
                ctx.translate(p.x + jx, p.y + jy + bob + (useDeath ? 0 : sinkY));
                ctx.rotate(rot);
                const hs = p.hs;
                if (meta) {
                    ctx.drawImage(img, fi * meta.fw, 0, meta.fw, meta.fh, -meta.hx * hs, -meta.hy * hs, meta.fw * hs, meta.fh * hs);
                    if (!useDeath) {
                        const sails = buildSailLayers(s.shipKey, borrowed?.dir ?? p.dir, hs, LegionPhalanxDrawer.sailGroupOf(s.factionId));
                        if (sails) for (const sl of sails) ctx.drawImage(sl.img, sl.ox, sl.oy, sl.w, sl.h);
                    }
                } else {
                    const fw = raw.naturalWidth / frames;
                    const fh = raw.naturalHeight;
                    ctx.drawImage(img, fi * fw, 0, fw, fh, -fw * hs / 2, -fh * hs / 2, fw * hs, fh * hs);
                }
                ctx.restore();
                drawn = true;
            } else {
                // 缓存空壳或帧未就绪：继续催加载，避免只画剪影却不再 ensure
                LegionPhalanxDrawer.ensureUnitTypeLoading(s.shipKey);
            }
        } else {
            LegionPhalanxDrawer.ensureUnitTypeLoading(s.shipKey);
        }
        if (!drawn) this.drawHullSilhouette(ctx, s, p.x + jx, p.y + jy + bob + sinkY, s.heading, alpha, p.len);
        if (hitFlash > 0.05) {
            ctx.save();
            const g = ctx.createRadialGradient(p.x + jx, p.y + jy - 8 * u, 2, p.x + jx, p.y + jy - 8 * u, p.len * 0.35);
            g.addColorStop(0, `rgba(255,220,140,${(0.45 * hitFlash).toFixed(3)})`);
            g.addColorStop(1, 'rgba(255,140,40,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(p.x + jx, p.y + jy - 8 * u, p.len * 0.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        if (s.burnT > 0 && s.state !== 'sunk') this.drawFire(ctx, s, p.x + jx, p.y + jy + bob + sinkY, u, p.hs, mapScale, alpha);
        if (s.state === 'sinking') this.drawBubbles(ctx, p.x, p.y, sinkT, u);
    }

    /** 素材还没到时的剪影：势力色船身，免得第一帧空海 */
    private drawHullSilhouette(ctx: CanvasRenderingContext2D, s: NavalShip, px: number, py: number, h: number, alpha: number, len: number): void {
        const k = len / 130;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(px, py);
        ctx.rotate(h);
        ctx.scale(1, 0.6);
        ctx.fillStyle = '#5a3d22';
        ctx.beginPath();
        ctx.moveTo(65 * k, 0);
        ctx.quadraticCurveTo(20 * k, -24 * k, -60 * k, -20 * k);
        ctx.lineTo(-60 * k, 20 * k);
        ctx.quadraticCurveTo(20 * k, 24 * k, 65 * k, 0);
        ctx.fill();
        ctx.fillStyle = this.colors[s.side];
        ctx.fillRect(-12 * k, -28 * k, 24 * k, 56 * k);
        ctx.restore();
    }

    private drawFire(ctx: CanvasRenderingContext2D, s: NavalShip, px: number, py: number, u: number, hs: number, _mapScale: number, alpha = 1): void {
        const fireScale = hs * 1.15;
        // 纯 DE 原版火焰序列帧（FX_FIRE_SMALL / MEDIUM / LARGE，自带焰心与黑烟）
        const spots: readonly [string, number, number][] = s.role === 'flag'
            ? [['FX_FIRE_LARGE', 0, 2], ['FX_FIRE_MEDIUM', -24, 6], ['FX_FIRE_MEDIUM', 24, 0], ['FX_FIRE_SMALL', 8, -10]]
            : [['FX_FIRE_MEDIUM', 0, 2], ['FX_FIRE_SMALL', -18, 6], ['FX_FIRE_SMALL', 18, 0]];
        for (let i = 0; i < spots.length; i++) {
            const [key, dx, dy] = spots[i];
            const phase = ((this.wallT * 0.55 + s.id * 0.17 + i * 0.29) % 1);
            drawDeFxFrame(ctx, key, px + dx * u, py + dy * u, phase, fireScale, 0.95 * alpha);
        }
        this.fireVeil.add(px, py - 12 * u, (s.role === 'flag' ? 330 : 240) * u, 1.15 * alpha, s.id);
    }

    private drawBubbles(ctx: CanvasRenderingContext2D, px: number, py: number, t: number, u: number): void {
        const fade = Math.max(0, 1 - t / 6);
        ctx.save();
        for (let i = 0; i < 4; i++) {
            const p = ((t * 0.55 + i * 0.25) % 1);
            const r = (18 + p * 78) * u;
            ctx.strokeStyle = `rgba(225,246,255,${(0.55 * (1 - p) * fade).toFixed(3)})`;
            ctx.lineWidth = Math.max(1, (2.2 - p * 1.2) * u);
            ctx.beginPath();
            ctx.ellipse(px, py + 8 * u, r * 1.65, r * 0.62, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
        for (let i = 0; i < 6; i++) {
            const p = ((t * 1.1 + i * 0.17) % 1);
            const bx = px + Math.sin(i * 2.4 + t * 3) * 32 * u;
            const by = py + 12 * u - p * 36 * u;
            ctx.fillStyle = `rgba(235,250,255,${(0.65 * (1 - p) * fade).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(bx, by, (2.5 + (i % 2) * 1.5) * u, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    private drawFx(ctx: CanvasRenderingContext2D, toS: (x: number, y: number) => { x: number; y: number }, u: number, mapScale: number): void {
        const fxScale = HULL_BASE * mapScale * 0.36;
        for (const f of this.fx) {
            const { x: px, y: py } = toS(f.x, f.y);
            switch (f.k) {
                case 'spark': {
                    // Scene13 同款受击火星
                    const k = f.t / 0.55;
                    const fade = 1 - k;
                    ctx.save();
                    ctx.lineCap = 'round';
                    for (let i = 0; i < 6; i++) {
                        const a = i * (Math.PI * 2 / 6) + f.x * 0.13;
                        const r = k * (24 + (i % 3) * 12) * u;
                        const sx = px + Math.cos(a) * r;
                        const sy = py - 12 * u + Math.sin(a) * r * 0.65 - Math.sin(k * Math.PI) * 18 * u;
                        ctx.strokeStyle = `rgba(255,175,30,${(fade * 0.9).toFixed(3)})`;
                        ctx.lineWidth = Math.max(1.2, 2.2 * u * fade);
                        ctx.beginPath();
                        ctx.moveTo(sx, sy);
                        ctx.lineTo(sx - Math.cos(a) * 6 * u, sy - Math.sin(a) * 4 * u);
                        ctx.stroke();
                        ctx.fillStyle = `rgba(255,255,255,${fade.toFixed(3)})`;
                        ctx.beginPath();
                        ctx.arc(sx, sy, 1.4 * u * fade, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    ctx.restore();
                    break;
                }
                case 'splash': {
                    // DE 原版落水水花精灵
                    const life = f.big ? 1.15 : 0.75;
                    const k = Math.min(1, f.t / life);
                    NavalFxSprites.draw(ctx, 'WATER_SPLASH', px, py, k, mapScale * (f.big ? 1.35 : 0.9));
                    break;
                }
                case 'muzzle': {
                    // DE 原版炮口焰（CANNON_MUZZLE）
                    const dur = NavalFxSprites.durationMs('CANNON_MUZZLE') / 1000;
                    const k = Math.min(1, f.t / dur);
                    const aim = toS(f.tx, f.ty);
                    const rot = Math.atan2(aim.y - py, aim.x - px);
                    this.fireVeil.add(px, py, 130 * u, 1 - k);
                    NavalFxSprites.draw(ctx, 'CANNON_MUZZLE', px, py, k, mapScale, rot);
                    break;
                }
                case 'deImpact': {
                    const k = Math.min(1, f.t / f.dur);
                    drawDeFxFrame(ctx, f.key, px, py - 8 * u, k, fxScale * f.scale, 0.95);
                    if (/FLAME|EXPLOSION|PETARD/.test(f.key)) this.fireVeil.add(px, py - 8 * u, 130 * u, 1 - k);
                    break;
                }
                case 'boom': {
                    const life = f.big ? 2.2 : 1.0;
                    const k = Math.min(1, f.t / life);
                    const fade = 1 - k;
                    // 纯 DE 爆炸与烟尘精灵（FX_PETARD / FX_EXPLOSION + FX_TREBUCHET_SMOKE）
                    if (k < 0.55) {
                        const ek = k / 0.55;
                        const key = f.big ? 'FX_PETARD' : 'FX_EXPLOSION';
                        drawDeFxFrame(ctx, key, px, py - 8 * u, ek, fxScale * (f.big ? 1.15 : 0.78), 0.95);
                        this.fireVeil.add(px, py - 8 * u, (f.big ? 300 : 180) * u, 1.4 * (1 - ek));
                    }
                    drawDeFxFrame(ctx, 'FX_TREBUCHET_SMOKE', px, py - 12 * u - k * 24 * u, k, fxScale * (f.big ? 1.25 : 0.8), fade * 0.85);
                    break;
                }
                case 'ring': {
                    const k = f.t / 1.4;
                    const fade = 1 - k;
                    ctx.save();
                    ctx.strokeStyle = f.color;
                    ctx.globalAlpha = fade;
                    ctx.lineWidth = Math.max(2, 4.5 * u);
                    ctx.beginPath();
                    ctx.ellipse(px, py, (52 + k * 75) * u, (24 + k * 34) * u, 0, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.strokeStyle = '#ffd97a';
                    ctx.globalAlpha = fade * 0.75;
                    ctx.lineWidth = Math.max(1.2, 2.2 * u);
                    ctx.beginPath();
                    ctx.ellipse(px, py, (36 + k * 52) * u, (16 + k * 24) * u, 0, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();
                    break;
                }
                case 'text': {
                    // 船上冒字：与战略地图标签同一种描边字，略大
                    const k = f.t / 1.8;
                    const size = Math.max(16, Math.round(22 * Math.max(u, 0.7)));
                    ctx.font = `bold ${size}px "Microsoft YaHei","PingFang SC",sans-serif`;
                    ctx.textAlign = 'center';
                    ctx.lineWidth = Math.max(3, size / 6);
                    ctx.globalAlpha = 1 - k * k;
                    const ty = py - 70 * u - k * 40 * u;
                    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
                    ctx.strokeText(f.text, px, ty);
                    ctx.fillStyle = f.color;
                    ctx.fillText(f.text, px, ty);
                    ctx.globalAlpha = 1;
                    break;
                }
            }
        }
    }

    /** 每条船此刻挂着哪几计：慢慢起来、快完时慢慢落下 */
    private collectShipSkillStatus(ships: readonly NavalShip[], poses: Map<number, ShipPose>): ShipSkillStatusItem[] {
        const sim = this.sim;
        if (!sim) return [];
        const now = performance.now(), out: ShipSkillStatusItem[] = [];
        const k = (left: number, since: number) => left <= 0 ? 0 : Math.min(1, left / 0.8, (now - since) / 600);
        for (const s of ships) {
            const p = poses.get(s.id);
            if (s.state !== 'alive' || s.routing || !p) continue;
            const at = this.skillSince[s.side], until = this.ambushShips.get(s.id) ?? 0;
            const shield = k(sim.skillShieldTimer[s.side], at.shield), panic = k(sim.skillPanicTimer[s.side], at.panic);
            const rush = s.boardingWith === null ? Math.min(1, Math.max(0, s.speed / 16))
                * Math.max(k(sim.skillFrenzyTimer[s.side], at.rush), k((until - now) / 1000, until - 12000)) : 0;
            if (shield > 0 || panic > 0 || rush > 0) out.push({ x: p.x, y: p.y, size: p.len, ang: p.deg * Math.PI / 180, shield, panic, rush, zid: s.id });
        }
        return out;
    }

    /** 船受了伤才显示细血条（接舷时加兵力条）；旗舰不再挂名字/兵力标签 */
    private drawShipBadge(ctx: CanvasRenderingContext2D, s: NavalShip, p: ShipPose, mapScale: number): void {
        if (s.state !== 'alive' || !this.init) return;
        const sim = this.sim;
        const routA = sim ? sim.routAlpha(s) : 1;
        if (routA <= 0.02) return;
        // 🔴 [2026-11-17 主人令「这两个船为什么显示信息，请去掉」] 乱入者/维序者代表船不再挂名牌血条，跟普通船一样受伤才显示细血条
        const coloredBar = !!sim && (sim.skillShieldTimer[s.side] > 0 || sim.skillPanicTimer[s.side] > 0);
        if (!coloredBar && (s.hp < s.maxHp - 0.5 || s.boardingWith !== null)) {
            ctx.save();
            ctx.globalAlpha *= routA;
            const w = Math.max(32, p.len * 0.45);
            const y = p.y - p.len * 0.42;
            const ratio = Math.max(0, Math.min(1, s.hp / s.maxHp));
            ctx.fillStyle = 'rgba(10,12,16,0.78)';
            ctx.fillRect(p.x - w / 2 - 1.5, y - 1.5, w + 3, 7.5);
            ctx.fillStyle = this.colors[s.side];
            ctx.fillRect(p.x - w / 2, y, w * ratio, 4.5);
            ctx.fillStyle = 'rgba(255,255,255,0.28)';
            ctx.fillRect(p.x - w / 2, y, w * ratio, 1.5);
            if (s.boardingWith !== null) {
                const cr = Math.max(0, Math.min(1, s.crew / s.maxCrew));
                ctx.fillStyle = 'rgba(10,12,16,0.72)';
                ctx.fillRect(p.x - w / 2 - 1, y + 6, w + 2, 4.5);
                ctx.fillStyle = '#f2e6c8';
                ctx.fillRect(p.x - w / 2, y + 6.5, w * cr, 3);
            }
            ctx.restore();
        }
        // 🔴 [2026-11-18 主人令「海战的时候，船上不要显示兵力势力等信息，和陆战保持一致」]
        //    旗舰下的武将名 / 军团名 / 兵力三行标签已删：陆战战术模式只有军旗，兵力看底部战斗面板
        void mapScale;
    }

    /** 右上角风向罗盘：海战独有的胜负变数，必须看得见 */
    private drawWindCompass(ctx: CanvasRenderingContext2D, vw: number): void {
        const sim = this.sim!;
        const R = 34;
        const cx = vw - 84, cy = 150;
        const g = ctx.createLinearGradient(0, cy - R - 12, 0, cy + R + 60);
        g.addColorStop(0, 'rgba(22,17,13,0.88)');
        g.addColorStop(1, 'rgba(12,9,7,0.92)');
        ctx.fillStyle = g;
        ctx.strokeStyle = 'rgba(212,175,55,0.45)';
        ctx.lineWidth = 1;
        const bx = cx - R - 40, by = cy - R - 14, bw = (R + 40) * 2, bh = R * 2 + 70;
        ctx.beginPath();
        ctx.roundRect?.(bx, by, bw, bh, 8);
        if (!ctx.roundRect) ctx.rect(bx, by, bw, bh);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(232,220,192,0.45)';
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
        ctx.font = "bold 12px 'Noto Serif SC','SimSun',serif";
        ctx.textAlign = 'center';
        ctx.fillStyle = '#e8dcc0';
        // 场面转过方向的（FleetSim.tilt），北字跟着转
        const tilt = sim instanceof FleetSim ? sim.tilt : 0;
        ctx.fillText('北', cx + Math.sin(tilt) * (R - 9), cy - Math.cos(tilt) * (R - 9) + 4);
        const ax = Math.cos(sim.windAng), ay = Math.sin(sim.windAng);
        ctx.strokeStyle = '#9fd4ff';
        ctx.fillStyle = '#9fd4ff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx - ax * R * 0.7, cy - ay * R * 0.7);
        ctx.lineTo(cx + ax * R * 0.5, cy + ay * R * 0.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + ax * R * 0.85, cy + ay * R * 0.85);
        ctx.lineTo(cx + ax * R * 0.42 - ay * R * 0.3, cy + ay * R * 0.42 + ax * R * 0.3);
        ctx.lineTo(cx + ax * R * 0.42 + ay * R * 0.3, cy + ay * R * 0.42 - ax * R * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.font = "bold 15px 'Noto Serif SC','SimSun',serif";
        ctx.fillStyle = '#f2e6c8';
        const wName = this.weatherKind && WEATHER_TEXT[this.weatherKind] ? ` · ${WEATHER_TEXT[this.weatherKind].name}` : '';
        ctx.fillText(windName(sim.windAng - tilt) + wName, cx, cy + R + 20);
        const ww = sim.windwardSide();
        if (ww && this.init) {
            ctx.font = "bold 12px 'Noto Serif SC','SimSun',serif";
            ctx.fillStyle = this.colors[ww];
            const name = this.init[ww].name;
            ctx.fillText(`上风 ${name.length > 5 ? name.slice(0, 5) : name}`, cx, cy + R + 40);
        }
    }
}

interface NavalNatureEntry {
    img: HTMLImageElement | null;
    meta: { frames: number; box_w: number; box_h: number; anchor_x: number; anchor_y: number } | null;
    loading: boolean;
}
const navalNatureBank = new Map<string, NavalNatureEntry>();

function resolveNavalNatureDir(name: string): string {
    const r = resolveNatureSprite(name);
    if (r && r[0] === 'NATURE') return r[1];
    return name;
}

function ensureNavalNatureLoaded(name: string): void {
    const dir = resolveNavalNatureDir(name);
    if (navalNatureBank.has(dir)) return;
    const entry: NavalNatureEntry = { img: null, meta: null, loading: true };
    navalNatureBank.set(dir, entry);
    void Promise.all([
        ensureCleanImage(`/SUCAI_NATURE/${dir}/frames.png`, null),
        fetch(`/SUCAI_NATURE/${dir}/_meta.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([img, meta]) => {
        entry.img = img;
        entry.meta = meta;
        entry.loading = false;
    });
}

function drawNavalDecorItem(
    ctx: CanvasRenderingContext2D,
    name: string,
    sx: number,
    sy: number,
    scale: number,
    variantSeed: number,
): void {
    const dir = resolveNavalNatureDir(name);
    const entry = navalNatureBank.get(dir);
    if (!entry?.img || !entry.meta || !entry.img.complete || !entry.img.naturalWidth) return;
    const m = entry.meta;
    const fr = variantSeed % Math.max(1, m.frames);
    ctx.drawImage(
        entry.img,
        fr * m.box_w, 0, m.box_w, m.box_h,
        sx - m.anchor_x * scale, sy - m.anchor_y * scale, m.box_w * scale, m.box_h * scale,
    );
}

interface ShipPose {
    x: number;
    y: number;
    dir: number;
    rot: number;
    deg: number;
    /** 船体缩放（贴图像素 → CSS 像素） */
    hs: number;
    /** 船长（CSS 像素） */
    len: number;
}
