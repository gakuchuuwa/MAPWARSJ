/**
 * 海战场面 · 画面层（统一走新海战 FleetSim / FleetView）
 *
 * · 画面：WebGL2 立体海战画布（#naval-fleet-canvas，FleetView 绘船模、岸、海面、烟火、炮箭与六计），
 *   顶层透明 2D 覆盖画布（#naval-war-canvas）绘船尾势力旗（LegionFlagDrawer）、整屏天气与右上角风向罗盘。
 * · 生命周期与战术模式同一条路：GameAppCombatHooks 冻结战斗 + battleScene.enter()（暂停大地图），
 *   本层 start() → 每帧 tick() → 判出胜负调 onDecision（→ forceScene13Result 写回兵力）
 *   → 引擎结算 → battleScene.beginLingerAfterDefeat（残局停 3 秒）→ battleScene.exit() → 本层 stop()。
 */

import L from 'leaflet';
import { FLAG_POLE_RATIO } from '../ui/scene13/Scene13CombatMath';
import { LegionFlagDrawer } from '../map/legion/LegionFlagDrawer';
import { STRATEGIC_SHIP_SCALE } from '../map/strategicSpriteScale';
import { FactionTintSystem } from '../systems/tinting/FactionTintSystem';
import { CityAssetManager } from '../assets/CityAssetManager';
import { contrastColorFor, paintId } from '../data/AwayColors';
import { HISTORICAL_FACTION_COLORS } from '../data/HistoricalFactionColors';
import { TerrainSpeedSystem } from '../core/TerrainSpeedSystem';
import { LandSeaSystem } from '../world/land-sea/LandSeaSystem';
import { getNavalShipDrawScale } from '../types/NavalShipTiers';
import { audioManager } from '../audio/AudioManager';
import { isMeleeWorld } from '../events/meleeRandomOwners';
import type { MeleeLive } from '../player/MeleeCommentary';
import { speechAnnouncer } from '../audio/SpeechAnnouncer';
import { navalHiddenUnitIds, navalSceneFlags } from './navalSceneState';
import { syncTacticalWeatherAt, renderTacticalWeather, queryWeatherAt, type TacticalWeatherContext } from '../map/WeatherLayer';
import {
    NAVAL_WORLD_W, NAVAL_WORLD_H, windName, HIST_WIN_MULT, HIST_LOSE_MULT,
    type NavalSide, type NavalShip, type NavalEvent, type NavalPhase, type NavalWeatherKind, type NavalSimInit, type NavalFleetEra,
} from './NavalBattleSim';
import { findNavalBattleParam, isInlandWater, type NavalWindCode } from '../data/NavalBattleParams.generated';
import { fleetBattle } from './fleet/setup';
import { FleetView } from './fleet/FleetView';
import type { FleetSim } from './fleet/FleetSim';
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
import { getGeneralEra, FACTION_ERA } from '../data/FactionEra';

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
    /** 军团 / 精锐名 */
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
    /** 战场所在（战略地图坐标）：用于天气查询与临场遭遇海陆采样 */
    center?: { lat: number; lng: number } | null;
    /** 跟随军团在守方：守方舰队摆左边 */
    followedOnDefenderSide?: boolean;
    favored?: NavalSide | null;
    /** 是否历史/剧本模式（电脑放计 1.8 / 0.2） */
    isScriptMode?: boolean;
    title?: string | null;
    /** 不限时（乱斗），见 NavalSimInit.noTimeLimit */
    noTimeLimit?: boolean;
    /** 乱斗舰队临场相遇，取交战点海陆；经典战仍按场次布阵。 */
    meleeEncounter?: boolean;
    /** 核定海战参数的场次编号 */
    eventId?: string | null;
    /** 历史年份（公元前为负；供顶部玩家面板标题前缀展示） */
    battleYear?: number | null;
    /** 史实风向与天气 */
    windCode?: NavalWindCode | null;
    weatherKind?: import('../world/environment/weatherCatalog').WeatherKind | null;
    /** 编年史常规无特殊天气战：强制晴朗，不随机刷出风暴 */
    forceClearWeather?: boolean;
    /** 史实夜战：开启海战夜幕 */
    isNightBattle?: boolean;
    /** 剧本写死的胜方：结算一定按它，残兵也跟它走 */
    scriptedWinner?: NavalSide | null;
    /** 史载相持未决（黄天荡）：场面照打，收场报平，两边都留着残兵 */
    historicalDraw?: boolean;
    /** 战役战术过程播报（与陆战 Scene13WarLayer 口径一致：等战略播报念完后开口） */
    battleBriefing?: string | null;
    /** 战略地图上要藏起来的军团（参战舰队 + 随军玩家），免得同一支舰队画两份 */
    hiddenUnitIds?: string[];
    /** 年份读取（跨年刷新科技用） */
    getYear?: () => number;
}

const SIM_STEP = 1 / 30;
/** 采样交战点周围海陆用的缩放与换算尺度 */
const NAVAL_SCENE_ZOOM = 9;
const U_REF = (72 / 64) * STRATEGIC_SHIP_SCALE * getNavalShipDrawScale(undefined) / 0.85;
const LAND_CELL = 50;
const LAND_MARGIN = 500;

/** 天气中文名（风向罗盘显示；数值见 NavalBattleSim.WEATHER_EFFECTS） */
const WEATHER_TEXT: Record<string, { name: string }> = {
    SEA_STORM: { name: '暴风雨' },
    MONSOON_SQUALL: { name: '骤雨' },
    DRIZZLE_MIST: { name: '烟雨' },
    SEA_FOG: { name: '海雾' },
    SNOW: { name: '大雪' },
    BLIZZARD: { name: '暴风雪' },
    SANDSTORM: { name: '风沙' },
    GALE: { name: '大风' },
    FREEZE: { name: '严寒' },
    HEATWAVE: { name: '酷暑' },
};
/** 天气强度低于这个就当晴天（气团边缘只是飘几滴） */
const WEATHER_MIN_STRENGTH = 0.15;
const DEFAULT_COLOR: Record<NavalSide, string> = { attacker: '#d94a3a', defender: '#3a7bd9' };

export class NavalWarLayer {
    /** 判出胜负时回调（必须在 start 前赋值） */
    public onDecision: ((winner: NavalSide | 'draw', survivors: { attacker: number; defender: number }) => void) | null = null;

    private canvas: HTMLCanvasElement | null = null;
    private ctx: CanvasRenderingContext2D | null = null;
    private coveredMap: { element: HTMLElement; visibility: string; priority: string } | null = null;
    private active = false;
    private lingering = false;
    private sim: FleetSim | null = null;
    private init: NavalWarInit | null = null;
    private fleetStage: FleetStage | null = null;
    private fleetView: FleetView | null = null;
    private fleetCanvas: HTMLCanvasElement | null = null;
    private acc = 0;
    public battleSpeed: 1 | 10 = 1;
    /** 上一帧实际倍速（受每帧预算限制） */
    private effSpeed = 1;
    private static readonly STEP_BUDGET_MS = 8;
    private decided = false;
    private colors: Record<NavalSide, string> = { ...DEFAULT_COLOR };
    /** 只供船身和军旗取色，船型、帆型和战斗归属仍用原势力。 */
    private paintFactions: Record<NavalSide, string> = { attacker: '', defender: '' };
    private wallT = 0;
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
    /** 战场中心经纬度与海陆采样格（供天气查询与临场遭遇岸形判定） */
    private centerLL: L.LatLng | null = null;
    private landGrid: Uint8Array | null = null;
    private landCols = 0;
    private landRows = 0;
    private weatherKind: string | null = null;
    /** 双方各撞中几回，乱斗解说用 */
    private rams: [number, number] = [0, 0];
    private weatherCheckAt = 0;
    private lastSkillBySide: [string, string] = ['', ''];
    /** 双方各放过几计 */
    private castSeq: [number, number] = [0, 0];
    private lastSix: [TacticalSixSet | null, TacticalSixSet | null] = [null, null];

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

    /** 准备期尚未结束时返回剩余秒数，已开战返回 0（供 ViewerLive 封盘用） */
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
        if (this.finalTroops) return { ...this.finalTroops };
        const hp: Record<NavalSide, number> = { attacker: 0, defender: 0 };
        for (const s of this.sim.ships) {
            if (s.state === 'alive' || s.state === 'fled') hp[s.side] += Math.max(0, s.hp);
        }
        const sim = this.sim;
        const live = (side: NavalSide) => Math.round(this.init![side].troops * hp[side] / (sim.getInitialHull(side) || 1));
        return { attacker: live('attacker'), defender: live('defender') };
    }

    /** 乱斗解说用的战况快照（势力名由 MeleeNarrator 补）；没在打就是 null */
    public getMeleeLive(): Omit<MeleeLive, 'names' | 'city'> & { cityId: string | null } | null {
        const troops = this.getLiveTroops(), sim = this.sim, init = this.init;
        if (!troops || !sim || !init) return null;
        const afloat = (side: NavalSide) => sim.ships.filter((s) => s.side === side && s.state === 'alive').length;
        const flagDown = (side: NavalSide) => !sim.ships.some((s) => s.side === side && s.role === 'flag' && (s.state === 'alive' || s.state === 'fled'));
        const up = sim.windwardSide(), a = init.attacker, d = init.defender;
        const tell = (n: (side: NavalSide) => number): [number, number] => [n('attacker'), n('defender')];
        const count = (ok: (s: NavalShip, side: NavalSide) => boolean) => tell(side => sim.ships.filter(s => ok(s, side)).length);
        const flagHp = (side: NavalSide): number => { const s = sim.ships.find(x => x.side === side && x.role === 'flag' && x.state === 'alive'); return s ? s.hp / Math.max(1, s.maxHp) : 1; };
        return {
            key: `sea${init.seed}`,
            sea: true,
            cityId: null,
            mine: this.getPlayerSide(),
            deployLeft: 0,
            blooded: sim.phase !== 'approach',
            over: this.decided || !this.active,
            troops: [troops.attacker, troops.defender],
            initial: [a.troops, d.troops],
            factionIds: [a.factionId, d.factionId],
            lead: [a.generalId ?? null, d.generalId ?? null],
            lineup: [a.generalId ? [a.generalId] : [], d.generalId ? [d.generalId] : []],
            out: [1, 1],
            fallen: [a.generalId && !sim.generalAfield('attacker') ? [a.generalId] : [], d.generalId && !sim.generalAfield('defender') ? [d.generalId] : []],
            gate: false,
            casts: [...this.castSeq],
            lastSix: [...this.lastSix],
            lastSkill: [this.lastSkillBySide[0] || '', this.lastSkillBySide[1] || ''],
            weather: this.weatherKind as MeleeLive['weather'],
            rows: [[], []],
            engines: [0, 0],
            fleet: { phase: sim.phase, ships: [afloat('attacker'), afloat('defender')], flagDown: [flagDown('attacker'), flagDown('defender')], upwind: up === null ? null : up === 'attacker' ? 0 : 1,
                sunk: count((s, side) => s.side === side && (s.state === 'sinking' || s.state === 'sunk')),
                taken: count((s, side) => s.captured && s.side === side && s.origSide !== side),
                afire: count((s, side) => s.side === side && s.state === 'alive' && s.burnT > 0),
                locked: Math.floor(sim.ships.filter(s => s.state === 'alive' && s.boardingWith !== null).length / 2),
                flagHp: tell(flagHp),
                rams: [...this.rams],
                broken: sim.routSide === null ? null : sim.routSide === 'attacker' ? 0 : 1,
            },
        };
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
        this.finalTroops = shown;
        try { this.onDecision?.('draw', survivors); } catch (e) { console.error('[NavalWar] 平局写回失败', e); }
    }

    public getSideTechs(): { attacker: MilitaryTech[]; defender: MilitaryTech[] } | null {
        if (!this.isActive() || !this.init) return null;
        return { attacker: this.techsOf(this.init, 'attacker'), defender: this.techsOf(this.init, 'defender') };
    }

    /** 本方军团科技：与陆战 Scene13WarLayer 同一口径 */
    private techsOf(init: NavalWarInit, side: NavalSide): MilitaryTech[] {
        const s = init[side];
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
            const last = sim.lastCastSkill[side], down = !sim.generalAfield(side);   // 旗舰沉了或被夺，武将下阵
            return {
                fallen: down && sInit.generalId ? [sInit.generalId] : [],
                spent: down,
                absent: down,
                hasGeneral: !!(sInit.generalId || sInit.generalName || sInit.isFamous),
                generalId: sInit.generalId ?? null,
                isFamous: !!sInit.isFamous,
                eliteTier,
                rateMult: sim.skillRateMult[side],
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
        const map0 = this.getMap();
        navalSceneFlags.hideAllUnits = true;
        this.setupGeography(map0, init.center ?? null);
        this.closeFleet();
        this.sim = this.makeSim(init);
        this.rams = [0, 0];
        this.weatherKind = null;
        this.weatherCheckAt = 0;
        const wq = this.weatherQuery();
        if (wq) {
            try { syncTacticalWeatherAt(wq); } catch { /* 天气失败不影响海战 */ }
        }
        this.applyWeather();
        const attacker = init.attacker.factionId, defender = init.defender.factionId;
        const attOwn = FactionTintSystem.getTintHex(attacker) ?? HISTORICAL_FACTION_COLORS[attacker];
        const defOwn = FactionTintSystem.getTintHex(defender) ?? HISTORICAL_FACTION_COLORS[defender];
        const attColor = attOwn ?? DEFAULT_COLOR.attacker;
        const defColor = defOwn ?? DEFAULT_COLOR.defender;
        // 乱入者一方保留本色，撞色时对手换反差色（不看攻守；无乱入者时默认攻方保留本色）
        const awaySide: NavalSide = init.followedOnDefenderSide ? 'attacker' : 'defender';
        const keptColor = awaySide === 'defender' ? attColor : defColor;
        const awayColor = awaySide === 'defender' ? defColor : attColor;
        const awayOwn = awaySide === 'defender' ? defOwn : attOwn;
        const contrast = contrastColorFor(keptColor, awayColor);
        this.colors = {
            attacker: awaySide === 'attacker' && contrast ? contrast : attColor,
            defender: awaySide === 'defender' && contrast ? contrast : defColor,
        };
        const repaint = !!(contrast && awayOwn);   // 对手是无主据点：没有势力色，船色照换，文化旗不动
        this.paintFactions = {
            attacker: awaySide === 'attacker' && repaint ? paintId(attacker, contrast!) : attacker,
            defender: awaySide === 'defender' && repaint ? paintId(defender, contrast!) : defender,
        };
        if (repaint) void CityAssetManager.dyeFactionFlagNow(this.paintFactions[awaySide]).catch(e => console.error('[NavalWar] 反差色旗没染出来', e));
        this.openFleet();
        this.acc = 0;
        this.battleSpeed = 1;
        this.effSpeed = 1;
        this.decided = false;
        this.lastSkillBySide = ['', ''];
        this.wallT = 0;
        this.sfxAt = {};
        this.contactSfxOn = false;
        this.contactQuietSec = 0;
        this.sailSfxOn = false;
        audioManager.stopSceneLoop('naval_battle_loop');
        audioManager.stopSceneLoop('naval_march_loop');
        const [bgmSide, bgmFoe] = init.followedOnDefenderSide ? [init.defender, init.attacker] : [init.attacker, init.defender];
        const navalGid = bgmSide.generalId || getFactionGeneral(bgmSide.factionId)?.generalId;
        const navalCulture = (navalGid ? getGeneralCulture(navalGid) : undefined)
            || bgmSide.region || bgmFoe.region;
        audioManager.enterScene13Bgm(navalCulture);
        if (!init.battleBriefing && (isMeleeWorld() || (!speechAnnouncer.isSTierBusy() && !audioManager.isSpeechDucking()))) {
            audioManager.play('naval_horn', { fadeInMs: 120 });
        }
        this.lastPhase = 'approach';
        this.castSeq = [0, 0];
        this.lastSix = [null, null];
        this.finalTroops = null;
        this.errorLogged = false;
        this.active = true;
        this.lingering = false;
        navalHiddenUnitIds.clear();
        for (const id of init.hiddenUnitIds ?? []) if (id) navalHiddenUnitIds.add(id);
        if (this.canvas) this.canvas.style.display = 'block';
        this.coverStrategyMap();
        document.body.classList.add('naval-war-active');
        (window as any).game?.combatUI?.applyScene13Layout?.(true);
        (window as any).game?.combatUI?.syncNavalWarStart?.(
            init.title || `${init.attacker.name} 迎战 ${init.defender.name}`,
            init.battleYear ?? null,
        );
        this.cancelBattleBriefing();
        const briefingText = init.battleBriefing?.trim();
        if (briefingText) this.startBattleBriefing(briefingText);
        this.render();
    }

    private makeSim(init: NavalWarInit): FleetSim {
        const tierOf = (s: NavalWarSideInit) => {
            const cfg = getGeneralEliteConfig(s.generalId ?? undefined) ?? getFactionEliteConfig(s.factionId);
            return cfg ? cfg.tier : null;
        };
        const hasGenOf = (s: NavalWarSideInit) => !!(s.generalId || s.generalName || s.isFamous);
        const eraOf = (s: NavalWarSideInit): NavalFleetEra | null => {
            const byGen = getGeneralEra(s.generalId ?? null, s.factionId);
            if (byGen) return byGen;
            return (s.factionId ? FACTION_ERA[s.factionId] : undefined) ?? null;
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
            meleeEncounter: init.meleeEncounter,
            favored: init.favored ?? null,
            isScriptMode: init.isScriptMode,
            attackerRight: !!init.followedOnDefenderSide,
            isWater: (x, y) => this.isWaterAt(x, y),
            windCode: init.windCode ?? null,
            weatherKind: (init.weatherKind as NavalWeatherKind | null | undefined) ?? null,
            isNightBattle: init.isNightBattle === true,
        };
        const legions = { attacker: init.attacker.fleetLegion ?? '', defender: init.defender.fleetLegion ?? '' };
        const f = fleetBattle(init.eventId ?? null, simInit, legions);
        this.fleetStage = f.stage;
        return f.sim;
    }

    private openFleet(): void {
        if (!this.fleetStage || !this.sim) return;
        const cv = document.createElement('canvas');
        cv.id = 'naval-fleet-canvas';
        cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:400;pointer-events:none;';
        document.body.appendChild(cv);
        this.fleetCanvas = cv;
        try {
            this.fleetView = new FleetView(cv, this.sim, this.fleetStage, this.colors);
            void LegionFlagDrawer.preloadCampFlags(Object.values(this.paintFactions).filter(Boolean)).catch(() => { /* 没备好就先用灰布旗 */ });
        } catch (e) {
            console.error('[NavalWar] 新海战 WebGL2 画面启动失败', e);
            this.reportFleet('openFailed', { error: String(e) });
            this.closeFleet();
        }
    }

    private closeFleet(): void {
        this.fleetView?.destroy();
        this.fleetView = null;
        this.fleetStage = null;
        this.fleetCanvas?.remove();
        this.fleetCanvas = null;
    }

    /** 开发期把这一场的帧时间写进 scratch/scene13_probe_log.jsonl（why=navalFleet） */
    private reportFleet(stage: string, extra: Record<string, unknown> = {}): void {
        if (!import.meta.env.DEV) return;
        const body = { at: new Date().toISOString(), why: 'navalFleet', stage, eventId: this.init?.eventId ?? null, title: this.init?.title ?? null, dpr: window.devicePixelRatio, screen: `${window.innerWidth}x${window.innerHeight}`, ...(this.fleetView?.report() ?? {}), ...extra };
        void fetch('/api/scene13-probe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => { /* 诊断落盘失败不影响对战 */ });
    }

    /** 判完胜负后的残局：船继续漂、火继续烧，等场景退场 */
    public beginLinger(): void {
        if (!this.active) return;
        this.active = false;
        this.lingering = true;
        this.stopContactSfx();
    }

    public stop(): void {
        this.cancelBattleBriefing();
        this.stopContactSfx();
        if (this.active || this.lingering || this.sim) audioManager.exitScene13Bgm();
        this.restoreStrategyMap();
        this.closeFleet();
        if (!this.active && !this.lingering && !this.sim) return;
        this.active = false;
        this.lingering = false;
        this.sim = null;
        this.lastSkillBySide = ['', ''];
        navalHiddenUnitIds.clear();
        document.body.classList.remove('naval-war-active');
        navalSceneFlags.hideAllUnits = false;
        navalSceneFlags.unitScaleOverride = null;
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
        const realDt = Math.max(0, Math.min(0.1, dt));
        this.wallT += realDt;
        if (this.active && !this.decided) {
            this.acc += realDt * this.battleSpeed;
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
            this.sim.drift(realDt);
            for (const s of this.sim.ships) {
                if (s.state === 'sinking' && this.sim.time - s.sinkAt > 6) s.state = 'sunk';
            }
        }
        if (this.active && !this.decided && this.wallT >= this.weatherCheckAt) {
            this.weatherCheckAt = this.wallT + 1;
            this.applyWeather();
        }
        this.tickContactSfx(realDt);
        if (this.fleetView) {
            this.fleetView.frame(realDt * (this.active && !this.decided ? this.effSpeed : 1), this.active && !this.decided ? this.acc : 0);
        }
        this.render();
    }

    /** 史载天气；半路才起风的场次（弘安之役的台风），起风之前是晴的 */
    private recordedWeather(): NonNullable<NavalWarInit['weatherKind']> | null {
        const waiting = !!this.sim?.stage.storm && this.sim.gale < .08;
        return waiting ? null : this.init?.weatherKind ?? null;
    }

    private weatherQuery(): TacticalWeatherContext | null {
        const forceKind = this.recordedWeather();
        const forceClear = !forceKind && (this.init?.forceClearWeather === true || !!this.init?.weatherKind);
        if (this.centerLL) return { lat: this.centerLL.lat, lng: this.centerLL.lng, isSea: true, forceKind, forceClear };
        const c = this.init?.center;
        return c ? { lat: c.lat, lng: c.lng, isSea: true, forceKind, forceClear } : null;
    }

    /** 天气 → 海战：同一团天气决定航速 / 射程 / 命中 / 火攻 */
    private applyWeather(): void {
        const sim = this.sim;
        const q = this.weatherQuery();
        if (!sim || !q) return;
        const forced = this.recordedWeather();
        if (forced) {
            try { syncTacticalWeatherAt(q); } catch { /* 天气失败不影响海战 */ }
        }
        let w: ReturnType<typeof queryWeatherAt> = null;
        try { w = queryWeatherAt(q); } catch { w = null; }
        const kind = forced ?? (w && w.strength >= WEATHER_MIN_STRENGTH && WEATHER_TEXT[w.kind] ? w.kind : null);
        sim.setWeather(kind, forced ? 1 : (w?.strength ?? 0));
        if (kind && w && !this.init?.windCode) {
            const xs = Math.sin(w.windAngle);
            if (Math.abs(xs) > 0.02) sim.setWindFromWeather(Math.sign(xs));
        }
        this.weatherKind = kind;
    }

    private decide(): void {
        if (this.decided || !this.sim?.result || !this.init) return;
        this.decided = true;
        if (this.fleetView) this.reportFleet('decided', { sec: +this.wallT.toFixed(1), winner: this.isDraw() ? 'draw' : this.sim.result.winner });
        if (this.isDraw()) { this.settleDraw(); return; }
        const r = this.sim.result;
        const winSide: NavalSide = this.init.scriptedWinner ?? r.winner;
        const loseSide: NavalSide = winSide === 'attacker' ? 'defender' : 'attacker';
        const strength = Math.max(0.05, Math.min(1, winSide === r.winner ? r.winnerStrength : r.loserStrength));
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

    // ─────────────────────────── 地理采样（天气 + 临场遭遇岸形） ───────────────────────────

    private worldToRefPx(x: number, y: number, base: L.Point): L.Point {
        return L.point(base.x + (x - NAVAL_WORLD_W / 2) * U_REF, base.y + (y - NAVAL_WORLD_H / 2) * U_REF);
    }

    private setupGeography(map: L.Map | null, center: { lat: number; lng: number } | null): void {
        this.landGrid = null;
        this.centerLL = null;
        if (!map) return;
        const c0 = center ? L.latLng(center.lat, center.lng) : map.getCenter();
        const Z = NAVAL_SCENE_ZOOM;
        const p0 = map.project(c0, Z);
        const local = this.init?.meleeEncounter || !this.init?.eventId;
        const seaAt = (p: L.Point): boolean => {
            try {
                const ll = map.unproject(p, Z);
                // 未到的瓦片不能算作两岸，否则外海会被判成海峡。
                if (local) return LandSeaSystem.probeLandSea(ll.lat, ll.lng) !== 'land';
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
        let best = p0, bestScore = Infinity, bestFrac = local ? 0 : landFrac(p0);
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
                if (bestFrac <= 0.25) break;
            }
        }
        this.centerLL = map.unproject(best, Z);
        if (bestFrac > 0.55) return;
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

    private isWaterAt(x: number, y: number): boolean {
        const g = this.landGrid;
        if (!g) return true;
        const i = Math.round((x + LAND_MARGIN) / LAND_CELL);
        const j = Math.round((y + LAND_MARGIN) / LAND_CELL);
        if (i < 0 || j < 0 || i >= this.landCols || j >= this.landRows) return true;
        return g[j * this.landCols + i] === 1;
    }

    // ─────────────────────────── 事件 → 音效 / 六计通知 ───────────────────────────

    private handleEvents(events: NavalEvent[]): void {
        for (const e of events) {
            switch (e.type) {
                case 'fire': {
                    if (e.weapon === 'cannon') {
                        this.playNavalSound('naval_cannon_fire', e.x, e.y, 0.35);
                    } else if (e.weapon === 'arrow' || e.weapon === 'javelin') {
                        this.playNavalSound('naval_arrow_fire', e.x, e.y, 0.45);
                    } else if (e.weapon === 'musket') {
                        this.playNavalSound('gun_fire', e.x, e.y, 0.16);
                    } else if (e.weapon === 'trebuchet' || e.weapon === 'bolt') {
                        this.playNavalSound('siege_launch', e.x, e.y, 0.75);
                    } else if (e.weapon === 'greekfire') {
                        this.playNavalSound('flamethrower_fire', e.x, e.y, 0.65);
                    }
                    break;
                }
                case 'impact':
                    if (e.hit) {
                        // 石弹、铁弹、拍竿砸在船板上；火罐碎了着起来
                        if (e.weapon === 'trebuchet' || e.weapon === 'pole' || e.weapon === 'cannon') this.playNavalSound('siege_impact', e.x, e.y, 0.6);
                        else if (e.weapon === 'pot') this.playNavalSound('flamethrower_fire', e.x, e.y, 1.4);
                    } else if (e.weapon === 'trebuchet' || e.weapon === 'cannon' || e.weapon === 'greekfire') {
                        this.playNavalSound('naval_cannon_splash', e.x, e.y, 0.4);
                    }
                    break;
                case 'ignite':
                    this.playNavalSound('flamethrower_fire', e.x, e.y, 1.2);
                    break;
                case 'ram':
                    this.rams[e.side === 'attacker' ? 0 : 1]++;
                    this.playNavalSound('naval_ram', e.x, e.y, 0.55);
                    break;
                case 'boardStart':
                    this.playNavalSound('sword_clank', e.x, e.y, 0.65);
                    break;
                case 'sink':
                    this.playNavalSound('naval_sink', e.x, e.y, 0.25);
                    if (e.explode) this.playNavalSound('explosion', e.x, e.y, 0.25);
                    break;
                case 'phase':
                    if (e.phase !== this.lastPhase) this.lastPhase = e.phase;
                    break;
                case 'sixSkill': {
                    const sideIdx: 0 | 1 = e.side === 'attacker' ? 0 : 1;
                    const skillName = this.pickSkillName(e.side, e.six);
                    this.lastSkillBySide[sideIdx] = skillName;
                    this.castSeq[sideIdx]++;
                    this.lastSix[sideIdx] = e.six;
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
        const pickedEntry = gid ? (() => {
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
        if (pickedEntry) return pickedEntry.displayName;
        const six6 = THIRTY_SIX_BY_SET[six];
        const fresh = six6.filter((n) => n !== this.lastSkillBySide[sideIdx]);
        const pool = fresh.length > 0 ? fresh : six6;
        return pool[Math.floor(Math.random() * pool.length)];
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

    /** 播放海战战术过程播报（与陆战 Scene13WarLayer 口径一致） */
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

    /** 海战双层动态音景：航行/远射期铺海浪船声（naval_march_loop），近距交战/接舷平滑切接战音景（naval_battle_loop）。 */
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

    /** 海战单发音效按与镜头距离衰减，并带方位参数 */
    private playNavalSound(key: string, worldX: number, worldY: number, minGap: number): void {
        const last = this.sfxAt[key] ?? -99;
        if (this.wallT - last < minGap) return;
        this.sfxAt[key] = this.wallT;
        const vw = window.innerWidth, vh = window.innerHeight;
        const p = this.fleetView?.toScreen(worldX, worldY) ?? { x: vw / 2, y: vh / 2 };
        const dx = 2 * p.x / vw - 1, dy = 2 * p.y / vh - 1;
        const volumeScale = Math.max(0.35, 1 / Math.max(1, Math.abs(dx), Math.abs(dy)));
        try { audioManager.play(key as any, { pan: Math.max(-1, Math.min(1, dx)), volumeScale }); } catch { /* 音效失败不影响演出 */ }
    }

    // ─────────────────────────── 覆盖层绘制（势力旗 / 天气 / 风向罗盘） ───────────────────────────

    private render(): void {
        const cv = this.canvas, ctx = this.ctx, sim = this.sim;
        if (!cv || !ctx || !sim) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const vw = window.innerWidth, vh = window.innerHeight;
        const cw = Math.round(vw * dpr), ch = Math.round(vh * dpr);
        if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, vw, vh);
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
            const id = this.paintFactions[f.side] || 'panshu', scale = f.h / LegionFlagDrawer.FLAG_HEIGHT;
            ctx.save();
            ctx.globalAlpha *= f.alpha;
            ctx.translate(f.x, f.y);
            ctx.rotate(f.lean);
            LegionFlagDrawer.drawPole(ctx, { x: 0, y: 0 }, scale, id, FLAG_POLE_RATIO);
            LegionFlagDrawer.drawFlag(ctx, { x: 0, y: 0 }, 0, scale, now + f.phase * 600, id, init.battleYear ?? undefined, FLAG_POLE_RATIO);
            ctx.restore();
        }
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
        const tilt = sim.tilt;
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
