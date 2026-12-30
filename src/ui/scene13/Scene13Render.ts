/**
 * 🔴 [2026-10-20 主人令「按功能模块拆分 Scene13WarLayer.ts，保证原有功能完全正常」]
 * 战术模式（Scene13）**每帧绘制**：render() —— 只画精灵、尸体、建筑、特效、旗帜等（读状态、基本不改战斗状态）。
 * 从 Scene13WarLayer.ts 原样搬出（逻辑一行未改）。写法同 Scene13CityLayout.ts：
 * 函数以 `this: Scene13WarLayer` 调用（类里用 `fn.call(this, …)`），函数体与原方法逐字一致。
 */
// 值导入（用到静态常量 Scene13WarLayer.ENTRY_WAIT_MAX_MS）；循环引用只在函数调用时取值，模块加载期不读
import { Scene13WarLayer } from '../Scene13WarLayer';
import {
    CASTER_TYPES, DEATH_ANIM, NO_ATTACK_ANIM, PROJ_ANGLE_OFFSET, PROJ_ARC_RATIO, PROJ_FLAT, PROJ_FRAME_DUR,
    PROJ_HIGH_ARC, PROJ_SCALE, PROJ_SCALE_OVERRIDE,
} from './Scene13ProjectilesAndFx';
import {
    CHARGE_CYCLE, FADE_IN, FLAG_FALL, FLEE_DUR, UNIT_PX, faceAngleDeg, isCavalryType,
} from './Scene13CombatMath';
import { LegionFlagDrawer } from '../../map/legion/LegionFlagDrawer';
import { renderTacticalWeather } from '../../map/WeatherLayer';
import { TAC_MAP_HALF_W, TAC_MAP_HALF_H, TAC_MAP_N, TAC_TILE_W, TAC_TILE_H } from './Scene13GroundLayerGL';
import { WAR_TYPES } from '../../data/WarTypes';
import { getGeneralRecordByGeneralId } from '../../data/FactionGenerals';
import { animalDeOf } from './Scene13Animals';
import { gunpowderTrailSprite, gunSmokeSprite } from './Scene13SpriteCache';
import { LOOP_WINDOW_IDLE_SEC, loopRate } from './Scene13UnitTables';
import { syncDeCityGround } from './Scene13CityLayout';
import { drawCityPlazas, drawDecorSprite, drawFlame, renderWadingRipples } from './Scene13DecorDraw';
import { drawBattleDust, drawCloudShade, drawFarHaze, drawFireSmoke, LOOK_CSS_FILTER } from './Scene13BattleLook';
import { siegeCrewSlotPos, siegeCrewSpec } from './Scene13SiegeCrew';
import { NIGHT_DARK, NIGHT_DARK_WET } from './Scene13FireLight';
import { isGroundCoverVegetation } from './DecorFit';
import { crossFade } from './Scene13Finale';
import {
    drawDizhanUnitContinuousDust,
    drawScene13SkillCastVfx,
    drawScene13SkillStatusVfx,
    drawUnitShield,
    getDizhanUnitEffectRatio,
    getShieldHitVisual,
    noteShieldHit,
    skillHold,
    stepSkillHold,
    syncScene13SkillCastMeta,
    type HazeTone,
} from './Scene13SkillVfx';
import type { DecorSprite, WarBank, WarBuilding, WarMan } from './Scene13Types';

/** 该动作的「整组（8 向）都到齐」判定：倒戈兵的本方染色素材是分批到的，整组齐了才换色，免得一队人花斑 */
/** 没露面的忍者画成半透明：观众看得出他在哪，敌方看不见（旗也不举） */
const UNSEEN_ALPHA = 0.42;

/** 乱入者 / 维序者名牌字体 */
const REP_TAG_FONT = "bold 13px 'Noto Serif SC','SimSun',serif";
/** 观众的兵刚上阵、镜头过去看的那几秒，名字放大，手机上也认得出 */
const FRESH_TAG_FONT = "bold 28px 'Noto Serif SC','SimSun',serif";
/** 将旗上方武将名的字体 */
const STD_NAME_FONT = "bold 16px 'Noto Serif SC','SimSun',serif";
const stdNames = new Map<string, string>();
function stdNameOf(id: string): string {
    let name = stdNames.get(id);
    if (name === undefined) stdNames.set(id, name = getGeneralRecordByGeneralId(id)?.generalName ?? '');
    return name;
}

// 加载只向各方向补帧，已补齐的数组可复用检查结果。
const completeSpriteSets = new WeakSet<CanvasImageSource[]>();

let repTagInk: OffscreenCanvasRenderingContext2D | null = null;

/** 名牌文字先画到小画布再按屏幕像素贴回，避免主画布画字时同步重算整页样式；镜头缩放时按同倍率写字，不会糊。 */
function drawRepTagText(ctx: CanvasRenderingContext2D, label: string, x: number, y: number, color: string, font = REP_TAG_FONT): void {
    if (!repTagInk) {
        ctx.font = font;
        ctx.strokeText(label, x, y);
        ctx.fillStyle = color;
        ctx.fillText(label, x, y);
        return;
    }
    const ink = repTagInk;
    ink.font = font;
    ink.textAlign = 'center';
    ink.textBaseline = 'bottom';
    const box = ink.measureText(label);
    // 主画布只有平移和等比缩放
    const cam = ctx.getTransform();
    const scale = cam.a;
    const px = x * scale + cam.e;
    const py = y * scale + cam.f;
    // 裁片以整数物理像素贴回，保留原文字坐标中的小数部分。
    const padding = Math.ceil(4 * Math.max(1, scale));
    const left = Math.floor(px - box.actualBoundingBoxLeft * scale) - padding;
    const top = Math.floor(py - box.actualBoundingBoxAscent * scale) - padding;
    const width = Math.ceil(px + box.actualBoundingBoxRight * scale) + padding - left;
    const height = Math.ceil(py + box.actualBoundingBoxDescent * scale) + padding - top;
    const canvas = ink.canvas;
    if (width > canvas.width || height > canvas.height) {
        canvas.width = Math.max(width, canvas.width);
        canvas.height = Math.max(height, canvas.height);
        ink.font = font;
        ink.textAlign = 'center';
        ink.textBaseline = 'bottom';
    }
    ink.clearRect(0, 0, width, height);
    ink.lineWidth = ctx.lineWidth;
    ink.strokeStyle = ctx.strokeStyle;
    ink.fillStyle = color;
    ink.setTransform(scale, 0, 0, scale, px - left, py - top);
    ink.strokeText(label, 0, 0);
    ink.fillText(label, 0, 0);
    ink.resetTransform();
    ctx.save();
    ctx.resetTransform();
    ctx.drawImage(canvas, 0, 0, width, height, left, top, width, height);
    ctx.restore();
}

function wholeSpriteSet(arr?: CanvasImageSource[]): arr is CanvasImageSource[] {
    if (!arr || arr.length < 8) return false;
    if (completeSpriteSets.has(arr)) return true;
    for (let d = 0; d < 8; d++) if (!arr[d]) return false;
    completeSpriteSets.add(arr);
    return true;
}

/**
 * 取某个动作某一向的帧图（[2026-10-24] 倒戈兵兜底，见 render 里的长说明）：
 * 本方整组齐 → 本方；否则对面整组齐 → 对面（同兵种两方素材完全一样、只差染色）；都没齐 → 沿用旧算法，本方这一向优先。
 */
function spriteFrameOf(b: WarBank | undefined, set: string, f: number, dir: number): CanvasImageSource | undefined {
    const mine = b?.sets[set]?.[f];
    const other = b?.sets[set]?.[1 - f];
    if (wholeSpriteSet(mine)) return mine[dir];
    if (wholeSpriteSet(other)) return other[dir];
    return mine?.[dir] ?? other?.[dir];
}

/** 这一刻播到第几帧、后面接哪一帧、走到两帧之间的几成。各动作帧数不同，按「每秒 8 相位」换算。结果共用一个对象，下次调用即覆盖 */
const frameNow = { fr: 0, next: 0, k: 0 };
function unitFrameAt(b: WarBank, set: string, phase: number, st: number | undefined): typeof frameNow {
    const n = b.frames[set] ?? 8;
    const loops = set !== 'die' && (set === 'move' || set === 'idle' || st === 0);
    const at = set === 'die' ? phase / DEATH_ANIM * n   // DEATH_ANIM 内播完，冻结末帧
        : loops ? phase * n * loopRate(b, set) / 8      // 移动/待命/走路：循环
            : phase * n / 8;                            // 出手：播满停末帧（ph=8 不溢出回第一帧）
    const whole = Math.floor(at);
    frameNow.fr = loops ? whole % n : Math.min(n - 1, whole);
    frameNow.next = loops ? (frameNow.fr + 1) % n : Math.min(n - 1, frameNow.fr + 1);
    frameNow.k = frameNow.next === frameNow.fr || at - whole < 0.02 ? 0 : at - whole;
    return frameNow;
}

/** 自己会发光的箭弹 */
const FIRE_PROJ = new Set(['PROJ_ARROW_FIRE', 'PROJ_FIRE', 'FLAMETHROWER_FLAME', 'PROJ_FIRE_LANCER']);

/** 夜里要用的火把、火苗素材：头一回入夜时才去取 */
function nightLamps(this: Scene13WarLayer): void {
    this.ensureFx('FX_FIRE_TORCH');
    this.ensureFx('FX_FIRE_SMALL');
    this.ensureNatureAsset('BATTLEFIELD:TORCH_A');
}

/** 一支插在地上或举在手里的火把：杆、火苗，外加一盏灯。(x, y) 是杆脚，k 是大小（1＝DE 原尺寸，杆高约一人半） */
function drawNightTorch(this: Scene13WarLayer, ctx: CanvasRenderingContext2D, x: number, y: number, k: number, r: number, bright: number, seed: number): void {
    const pole = this.natureCache['BATTLEFIELD:TORCH_A'], m = pole?.meta;
    if (pole?.img && m) ctx.drawImage(pole.img, 0, 0, m.box_w, m.box_h, x - m.anchor_x * k, y - m.anchor_y * k, m.box_w * k, m.box_h * k);
    drawFlame.call(this, ctx, x, y - 60 * k, 0.4 + 0.3 * k, seed);
    this.fireVeil.add(x, y - 16 * k, r, bright, seed);
}

export function render(this: Scene13WarLayer): void {
    const ctx = this.ctx, cv = this.canvas;
    if (!ctx || !cv) return;
    // 战场美化的力度：夜战本来就暗，光斑和雾都减半
    this.timeOfDay.nightMode = this.battleLook ? 'lit' : 'flat';
    const night = this.battleLook ? this.timeOfDay.nightAmount(performance.now()) : 0;
    const look = !this.battleLook ? 0 : 1 - 0.5 * night;
    this.timeOfDay.dayCssFilter = look ? LOOK_CSS_FILTER : '';
    // 夜里每处火都照亮四周；白天只有阴雨天着火处微微泛暖，晴天看不出来就不算
    const fireGlow = look ? 0.10 * this.lookOvercast * (1 - night) : 0;
    this.fireVeil.begin(night > 0 || fireGlow > 0.01);
    if (night > 0) nightLamps.call(this);
    // 🔴 [2026-10-03 主人「先刷建筑再刷兵，一起更好吗」→「请修复」] 战场与军队**一起**出现：
    //    原来第一帧画出来（地形/建筑，素材还在加载）就淡入，士兵要等素材就绪才开始渐显，中间是个空战场
    //    （实测 3 秒；真机约 1~1.5 秒）。现在等素材就绪（士兵同一刻开始部署渐显）再淡入，
    //    最多等 ENTRY_WAIT_MAX_MS，超时就让战场先淡入。
    //    地面还没生成好一律不淡入，否则兵站在战略地图上（地面自己最多等 GL_GROUND_WAIT_MS）。
    if (this.entryFadePending && !this.groundLoading
        && (this.assetsReadyOnce || performance.now() - this.entryStartedAt > Scene13WarLayer.ENTRY_WAIT_MAX_MS)) {
        this.beginEntryFade(cv);
    }
    const _tFrameStart = performance.now();
    let _tGL = 0, _tCull = 0, _tSort = 0, _tDrawDecor = 0, _tDrawUnits = 0;
    // [性能 2026-11-23] 逐个物体的分项计时每帧要调四千来次 performance.now()；只在 perfStatsDetail 打开时才做
    const perfDetail = this.perfStatsDetail === true;
    // 🔴 [2026-10-08 主人「请给战术模式添加用鼠标滚轴可以使战场画面缩放功能」]
    const zoom = this.tacticalZoom;
    const hasZoom = Math.abs(zoom - 1) > 0.001;
    const hasPan = Math.abs(this.tacticalPanX) > 0.5 || Math.abs(this.tacticalPanY) > 0.5;
    const cx = cv.width / 2;
    const cy = cv.height / 2;
    // 世界中心开战时定死（worldCX/CY）；窗口缩放后它和画布中心不再重合，也要做变换
    const hasShift = Math.abs(this.worldCX - cx) > 0.5 || Math.abs(this.worldCY - cy) > 0.5;
    const hasTransform = hasZoom || hasPan || hasShift;
    if (hasTransform) {
        ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.save();
        ctx.translate(cx + this.tacticalPanX, cy + this.tacticalPanY);
        ctx.scale(zoom, zoom);
        ctx.translate(-this.worldCX, -this.worldCY);
    }

    const vMargin = 320;
    const vMinX = (0 - cx - this.tacticalPanX) / zoom + this.worldCX - vMargin;
    const vMaxX = (cv.width - cx - this.tacticalPanX) / zoom + this.worldCX + vMargin;
    const vMinY = (0 - cy - this.tacticalPanY) / zoom + this.worldCY - vMargin;
    const vMaxY = (cv.height - cy - this.tacticalPanY) / zoom + this.worldCY + vMargin;
    const viewBounds = { minX: vMinX, maxX: vMaxX, minY: vMinY, maxY: vMaxY };

    if (this.useGroundGL && this.groundLayerGL) {
        const _tgl0 = performance.now();
        const camZoom = zoom;
        const camX = cv.width / 2 + this.tacticalPanX - TAC_MAP_HALF_W * camZoom;
        const camY = cv.height / 2 + this.tacticalPanY - TAC_MAP_HALF_H * camZoom;
        this.groundLayerGL.setCamera({ x: camX, y: camY, zoom: camZoom });
        // 夜战压色与冷光月光先写入地面层，再画 GL（与下方 2D 精灵 multiply/screen 同一套参数）
        const _now = performance.now();
        this.groundLayerGL.setNightLighting(
            this.timeOfDay.active ? this.timeOfDay.getNightMultiply01(_now) : null,
            this.timeOfDay.active ? this.timeOfDay.getNightScreen01(_now) : null,
        );
        this.groundLayerGL.look = look;
        this.groundLayerGL.overcast = this.lookOvercast;
        this.groundLayerGL.wet = this.lookWet;
        this.groundLayerGL.render();
        _tGL = performance.now() - _tgl0;
        if (!hasTransform) {
            ctx.save();
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, cv.width, cv.height);
            ctx.restore();
        }
        // 🔴 DE 涉水水波交互 (Wading Ripples)：涉水行军与倒在水中的士兵产生微弱同心水圈
        drawCityPlazas.call(this, ctx, viewBounds);
        syncDeCityGround.call(this);
        renderWadingRipples.call(this, ctx, performance.now() * 0.001, viewBounds);
    } else if (!hasTransform) {
        ctx.clearRect(0, 0, cv.width, cv.height);   // GL 地面还没就绪：只清屏，不画任何旧地面
    }

    // [PERF 2026-08-29] 对象池复用：原来每帧 new 700+ 个临时对象（vis 数组 + 每个元素），加剧 GC。
    const vis = this.visPool;
    let vi = 0;
    const take = () => {
        let it = vis[vi];
        if (!it) { it = { kind: 'unit', y: 0, x: 0, f: 0, key: '', dir: 0, set: '', fr: 0, a: 1, z: 0, zid: 0, sprite: null }; vis[vi] = it; }
        vi++;
        return it;
    };
    // DE 式世界对象：树木、岩石、资源等不再烙进背景，按脚点 y 与单位共同排序。
    const _tcull0 = performance.now();
    const cullDecor = this.useGroundGL;
    let decorDrawnCount = 0;
    for (const sprite of this.decorSprites) {
        if (sprite.destroyed) continue;   // 城墙/城门已破：不再绘制
        const drawY = sprite.y - (sprite.lift !== undefined ? sprite.lift : this.elevationLiftAt(sprite.x, sprite.y));
        if (cullDecor && (sprite.x < vMinX || sprite.x > vMaxX || drawY < vMinY || drawY > vMaxY)) continue;
        if (sprite.layer === 'world' || (this.useGroundGL && sprite.layer === 'ground')) {
            const it = take();
            it.kind = 'environment';
            it.y = drawY;
            it.sortY = it.y - 12;   // 环境对象等效排序 y 上提 12px（严格传递序：近墙 12px 内恒保证人压在墙前，消除非传递 3-cycle 抖动）
            // 🔴 [2026-12-07 主人报「旗子被挡住了」] 插在门塔/墙/角柱上的旗，排序一律紧跟在宿主之后：
            //    旗脚离宿主锚点几十 px，两处地面抬升不同，单靠脚点 y 会排到门楼前面被垛尖盖住。
            const host = sprite.flagHost;
            if (host) {
                const hostSortY = host.y - (host.lift !== undefined ? host.lift : this.elevationLiftAt(host.x, host.y)) - 12;
                if (it.sortY <= hostSortY) it.sortY = hostSortY + 0.5;
            }
            // 🔴 [2026-10-31 主人令「这些植被应该在士兵脚下，下层，不要遮挡士兵」]
            // 🔴 [2026-11-04 主人令「道路应该在尸体下方，应该和地图融合，有渐变。」]
            //    贴地道路（DECAL_PATH_*）走最底层（z=-12），贴地植被（草 / 花丛 / 灌丛 / 蕨 / 芦苇 / 落叶）走地面层（z=-10），
            //    与农田/弹坑（z=-6）共同归入 aFlat(z<=-5)，在躺下的尸体（this.corpseGround）与倒地尸体（this.corpses）之前先画，
            //    保证道路永远在尸体与士兵下方。
            it.z = /^DECAL_PATH_/.test(sprite.asset)
                ? -12
                : ((sprite.layer === 'ground' || isGroundCoverVegetation(sprite.asset)) ? -10 : sprite.z);
            it.zid = 0;
            it.sprite = sprite;
            decorDrawnCount++;
        }
    }
    _tCull = performance.now() - _tcull0;
    this.perfStats.decorTotal = this.decorSprites.length;
    this.perfStats.decorDrawn = decorDrawnCount;
    this.perfStats.decorCulled = this.decorSprites.length - decorDrawnCount;
    // 留下的尸体：逐帧画死亡动画，以及河中漂行时的死亡末帧（屏幕外的提前剔除不入 vis.sort）。
    for (const c of this.corpses) {
        const cy0 = c.y - this.elevationLiftAt(c.x, c.y);
        if (!this.perfNoCull && (c.x < vMinX - 160 || c.x > vMaxX + 160 || cy0 < vMinY - 160 || cy0 > vMaxY + 160)) continue;
        const it = take();
        it.kind = 'unit';
        it.y = cy0; it.sortY = it.y; it.x = c.x; it.f = c.f; it.key = c.key; it.dir = c.dir; it.set = 'die';
        it.fr = c.t;
        it.a = this.isWaterAt(c.x, c.y) ? (1 - 0.62 * Math.min(1, c.t / DEATH_ANIM)) : 1;
        it.st = undefined; it.dizhan = 0; it.shPulse = 0; it.shArrow = false; it.z = 0; it.zid = 0; it.sprite = null;
    }
    // 溃逃兵：跑动帧 + 反向移动 + 渐隐（主人 2026-08-16）
    for (const f of this.fleers) {
        const fy0 = f.y - this.elevationLiftAt(f.x, f.y);
        if (!this.perfNoCull && (f.x < vMinX - 160 || f.x > vMaxX + 160 || fy0 < vMinY - 160 || fy0 > vMaxY + 160)) continue;
        const it = take();
        it.kind = 'unit';
        it.y = fy0; it.sortY = it.y; it.x = f.x; it.f = f.f; it.key = f.key; it.dir = f.dir; it.set = 'move';
        it.fr = f.ph;
        it.a = Math.max(0, 1 - f.t / FLEE_DUR);
        it.st = undefined; it.dizhan = 0; it.shPulse = 0; it.shArrow = false; it.z = 0; it.zid = 0; it.sprite = null;
    }
    const nowSecForUnits = _tFrameStart * 0.001;
    syncScene13SkillCastMeta(this.skillVfx, nowSecForUnits);
    stepSkillHold([this.getScene13SkillVisualState(0), this.getScene13SkillVisualState(1)], nowSecForUnits);
    const shieldUp: readonly [number, number] = [skillHold(0).shield, skillHold(1).shield], panicUp: readonly [number, number] = [skillHold(0).panic, skillHold(1).panic];
    const hazeTone: HazeTone = this.groundLayerGL?.snowGround ? 'snow' : this.lookWet > 0.5 ? 'mist' : 'dust';
    const groundTone = (x: number, y: number): HazeTone =>
        hazeTone !== 'mist' && !this.groundLayerGL?.isIce && this.isWaterAt(x, y) ? 'mist' : hazeTone;
    // 并战计：只让阵前换边的兵从原朝向转到当前朝向。后备兵照常入场。
    const turn = this.skillVfx.find(v => !v.kind && v.six === 'bingzhan' && v.points.length && _tFrameStart - v.startMs < 1000);
    const turnSec = turn ? (_tFrameStart - turn.startMs) * 0.001 : 0;
    const oldFacing = turn && new Map<WarMan, number>();
    if (turn && oldFacing) for (let i = 0; i < turn.points.length; i++) {
        const m = turn.targets[i], p = turn.points[i];
        if (m.f === turn.side && m.hp > 0) oldFacing.set(m, this.dir8(p.x, p.y));
    }
    // 旗杆和旗面共用同一个角度。旧旗向右落，新旗由肩头挑起，冲锋时向前压。
    const flagSway = (m: WarMan): number => {
        const { f, fo } = m;
        if (panicUp[f] > 0.01) return panicUp[f] * (0.42 * Math.sin(nowSecForUnits * 3.1 + fo * 1.7) + 0.2 * Math.sin(nowSecForUnits * 5.3 + fo));
        if (oldFacing?.has(m)) {
            const t = Math.min(1, Math.max(0, (turnSec - 0.17 - fo * 0.00018) / 0.65));
            return -1.08 * (1 - t) ** 2 * Math.cos(t * Math.PI);
        }
        const rush = skillHold(f).frenzy;
        if (rush <= 0.01 || m.idlePose) return 0;
        const lean = m.st === 0 || m.rideShot ? 0.26 : 0.10;
        return rush * (Math.cos(faceAngleDeg(m.dir) * Math.PI / 180) * lean + 0.045 * Math.sin(nowSecForUnits * 10 + fo * 0.01));
    };
    let dizhanActiveCount = 0;
    let unitsCulled = 0;
    const manFade = (m: { fadeT: number; fadeMax: number }): number => {
        if (m.fadeT <= 0) return 1;
        const t = Math.max(0, Math.min(1, 1 - m.fadeT / (m.fadeMax || FADE_IN)));
        return t * t * (3 - 2 * t);
    };
    for (const m of this.men) {
        const bank = this.bank[m.key];
        const sets = bank?.sets;
        const hasIdle = !!sets?.idle?.[m.f]?.length;
        // 有冲锋组的兵种（象兵/弓骑）两处用冲锋帧（主人 2026-08-12 拍板「两者都要」）：
        //   ① 移动时**逐轮交替**：一轮移动、一轮冲锋（见 CHARGE_CYCLE）；
        //   ② 攻击时按出手轮次与攻击帧交替（m.atkFlip 每轮出手翻转）。
        // 其余兵种不受影响：赶路一律移动帧、攻击固定攻击帧。白刃（st=2）用近战帧。
        const hasChg = !!sets?.charge?.[m.f]?.length;
        let set: string;
        // 残局待命 / 开场列阵待命：全军播待命帧（没有待命素材的退回移动帧，绝不留静止画面）。
        // 🔴 [2026-08-30 修·滑步] 部署期（deployT>0）step 的 deploying 分支对**所有**兵 continue（静止）、
        //    marchTick 也 return，所以部署期全军（含列阵兵、攻城武器）都静止，应统一播 idle。
        //    之前误加 !m.march && !m.siegeW，让静止的列阵兵播走路帧 = 原地踏步/滑步。
        //    攻城武器真正开动是 deployT 归零后开打阶段，由下面 !m.siegeW 单独管。
        // 战术场最后一个兵倒下：正在挥刀拉弓的把这一下做完再收势，慢动作里不突然立正
        const followThrough = this.lingering && this.finale.fallen && m.st !== 0 && m.ph < 8 && !m.rideShot;
        if ((this.lingering && !followThrough) || this.deployT > 0) {
            set = hasIdle ? 'idle' : 'move';
        }
        // 🔴 [2026-10-13 主人令「现在所有都改为开局就动」] 原「攻城战开战前 30 秒守方播待机帧」那条分支
        //    （判据 `battleType === 'siege' && m.f === 1 && defenderHolding`）随待命期一并删除；
        //    守方不动的判据只剩上面的 deployT / lingering，以及下面按 `stuckT` / `idlePose` 的结果判。
        // 🔴 [2026-08-17] 站着不动的兵播待命帧（远程让位、被挤住、走不动，全算在内）。
        //    采用 step 中带双阈值迟滞结算的 m.idlePose，杜绝贴墙/贴队友微幅推挤时在 idle 与 move 间逐帧闪烁。
        //    原地驻守的兵一律待命帧；晋级赛第五批警戒岗（sentry）会上前迎敌、走回岗位，走/站同普通兵一样只认 idlePose（2026-12-23 主人报滑步）
        else if (!m.march && (m.idlePose === true
            || (m.st === 0 && !!m.guardPost && !m.guardPost.sentry))
            && hasIdle) {
            set = 'idle';
        }
        else if (m.st === 0) {
            set = hasChg && Math.floor(m.ph / CHARGE_CYCLE) % 2 === 1 ? 'charge' : 'move';
        }
        // 🔴 [2026-11-23 主人令] 骑射（边走边射）：人在跑、箭照射 ⇒ 播跑动帧（马在跑），不播站着拉弓的攻击帧，
        //    否则就是「站着射箭的姿势贴地滑」。帧号用 ridePh（见下方 it.fr）。
        else if (m.rideShot) set = 'move';
        // 🔴 [2026-08-17] 攻击动作播完、还在等装填 → 回待命姿势，别定格在最后一帧。
        //    DE 的做法就是这样：攻击动画只播一遍，播完回 idle 站姿，装填走它自己的计时。
        //    不加这条的话，长装填兵种会**保持挥/举的姿势僵住好几秒**：
        //    动作固定 1.5s 播完，而火炮装填 6.5s（僵 5s）、牵引投石机 11s（僵 9.5s）。
        //    （短装填兵种 reload≈2s 只僵 0.5s，本来就看不出来。）
        //    没有 idle 素材的兵种退回原样定格末帧 —— 绝不退回 move，站着原地迈腿更假。
        else if (m.ph >= 8 && (m.lock ?? 0) > 0 && hasIdle) {
            set = 'idle';
        }
        else if (m.st === 2) set = 'melee';
        else if (m.atkFlip && hasChg) set = 'charge';
        else if (CASTER_TYPES.has(m.key) && (bank?.noAttackAnim || NO_ATTACK_ANIM.has(m.key))) {
            // 🔴 [2026-10-19 主人令「没有施法动作的兵模，一律采用原地移动的动作替代施法动作」]
            set = 'move';
        }
        else set = 'atk';
        // 🔴 [2026-10-11 主人令] 法师类／无攻击动作的兵种：**攻击帧集为空时退回待命帧**。
        //    否则渲染层取不到图会 `if (!img) continue` —— 整个兵模被跳过，一出手就闪没（诸葛亮/布塞法洛斯原来就是这样）。
        if ((set === 'atk' || set === 'melee' || set === 'charge') && !sets?.[set]?.[m.f]?.length) {
            set = (CASTER_TYPES.has(m.key) && (bank?.noAttackAnim || NO_ATTACK_ANIM.has(m.key)))
                ? 'move'
                : (hasIdle ? 'idle' : 'move');
        }
        const before = oldFacing?.get(m);
        const fade = before === undefined ? manFade(m) : 1;
        const drawY = m.y - this.elevationLiftAt(m.x, m.y);
        const mPanicked = (((this as any).skillPanicTimer?.[m.f] ?? 0) > 0 || (m.playerPanicTimer ?? 0) > 0) && !m.hero && !m.siegeW;
        const inDizhanView = m.x >= vMinX - 60 && m.x <= vMaxX + 60 && drawY >= vMinY - 60 && drawY <= vMaxY + 60;
        // 残影从杀出一直跟到时限到，交手时也不断（2026-12-27 主人报「敌战计的残影特效没有了」）
        const dzRatio = mPanicked || !inDizhanView ? 0 : getDizhanUnitEffectRatio(m, nowSecForUnits);
        // 屏幕外且无敌战计残影的士兵提前剔除，不塞进 vis 数组与 vis.sort
        if (!this.perfNoCull && dzRatio <= 0.01 && (m.x < vMinX - 180 || m.x > vMaxX + 180 || drawY < vMinY - 180 || drawY > vMaxY + 180)) {
            unitsCulled++;
            continue;
        }
        const it = take();
        it.kind = 'unit';
        // 排序深度 sortY 带 1.8px 迟滞死区：当士兵贴墙或与队友并排受软推挤产生 ±1px 微抖时，sortY 锁定不动
        if (m.sortY === undefined || Math.abs(drawY - m.sortY) > 1.8) {
            m.sortY = drawY;
        }
        it.y = drawY; it.sortY = m.sortY; it.x = m.x; it.f = m.f; it.key = m.key; it.dir = m.dir; it.set = set; it.a = m.unseen ? fade * UNSEEN_ALPHA : fade; it.st = m.st;
        if (before !== undefined && before !== m.dir && turnSec < 0.48) {
            // 沿最短的八向弧转身，只换显示帧，不改索敌和攻击朝向。
            const t = Math.max(0, Math.min(1, (turnSec - m.fo * 0.00015) / 0.38));
            const delta = (m.dir - before + 12) % 8 - 4;
            const steps = delta === -4 && (m.zid & 1) ? 4 : delta;
            it.dir = (before + Math.round(steps * t * t * (3 - 2 * t)) + 8) % 8;
        }
        // 骑射跑动帧按 ridePh 推（与走路同节奏）；ph 此刻是攻击计时、每轮出手归零，拿来推马腿会一卡一卡
        it.fr = (m.rideShot && m.st !== 0 && set === 'move') ? (m.ridePh ?? m.ph) : m.ph;
        it.dizhan = dzRatio;
        if (dzRatio > 0.01) dizhanActiveCount++;
        if (shieldUp[m.f] > 0.02) {
            if (m.hurtAt !== undefined && this.battleSec - m.hurtAt < 0.35) {
                const rangedHit = m.cutAt === undefined || m.hurtAt > m.cutAt + 0.02;
                noteShieldHit(m, nowSecForUnits, rangedHit, m.hurtAt);
            }
            const shv = getShieldHitVisual(m, nowSecForUnits);
            it.shPulse = shv.pulse;
            it.shArrow = shv.arrowed;
        } else {
            it.shPulse = 0;
            it.shArrow = false;
        }
        it.z = 0; it.zid = m.zid; it.sprite = null;

        // 无人攻城器械（冲车/投石车/弩炮/攻城塔/火箭车/猛火油柜）：车尾两侧各配 1 名本军团步兵随行推车操器
        if (m.siegeW && look > 0 && m.hp > 0) {
            const crewSpec = siegeCrewSpec(m.key);
            if (crewSpec) {
                const crewKey = this.siegeCrewKeyFor(m.f);
                const crewBank = this.bank[crewKey];
                const crewHasIdle = !!crewBank?.sets?.idle?.[m.f]?.length;
                // 器械停下时推车兵守在车旁：不播攻击动作（那是对着空气挥刀），待命动作自己走时，不跟器械的出手计时一顿一顿
                const crewMoving = set === 'move' || set === 'charge';
                const crewSet = crewMoving || !crewHasIdle ? 'move' : 'idle';
                const crewFr = crewMoving ? it.fr : crewHasIdle ? this.battleSec * 8 / LOOP_WINDOW_IDLE_SEC : 0;
                for (const slot of [0, 1] as const) {
                    const cp = siegeCrewSlotPos(m.x, m.y, it.dir, crewSpec, slot);
                    const cy = cp.y - this.elevationLiftAt(cp.x, cp.y);
                    const cit = take();
                    cit.kind = 'unit';
                    cit.x = cp.x;
                    cit.y = cy;
                    cit.sortY = cy;
                    cit.f = m.f;
                    cit.key = crewKey;
                    cit.dir = it.dir;
                    cit.set = crewSet;
                    cit.fr = crewFr + slot * 1.8;
                    cit.a = it.a;
                    cit.st = 0;
                    cit.dizhan = 0;
                    cit.shPulse = 0;
                    cit.shArrow = false;
                    cit.z = 0;
                    cit.zid = m.zid * 4 + slot + 1;
                    cit.sprite = null;
                }
            }
        }
    }
    vis.length = vi;
    const _tsort0 = performance.now();
    // 严格满足传递性（Transitive Total Order）的 Z 轴排序：
    // 原比较器同时用 `aEnv !== bEnv && |dy| < 12` 与 `|dy| < 4 -> a.zid - b.zid`（非传递关系），
    // 在士兵贴墙且旁边有队友时形成 A < B < W < A 循环，导致 TimSort 每帧随机颠倒遮挡次序闪烁。
    // 现统一使用带迟滞的 sortY（环境已预设 sortY = y - 12），同高度时按固定 z / zid 决胜，100% 确定且无循环。
    vis.sort((a, b) => {
        const aFlat = a.z <= -5 ? 0 : 1;
        const bFlat = b.z <= -5 ? 0 : 1;
        if (aFlat !== bFlat) return aFlat - bFlat;
        if (aFlat === 0 && a.z !== b.z) return a.z - b.z;
        const dy = (a.sortY ?? a.y) - (b.sortY ?? b.y);
        if (Math.abs(dy) > 0.01) return dy;
        const dz = a.z - b.z;
        if (dz !== 0) return dz;
        return a.zid - b.zid;
    });
    // 🔴 [2026-10-13 主人令「飞鸟应该显示在建筑上层」] 飞鸟在空中：排序后整体挪到队尾，最后画 ⇒ 压在建筑、塔、士兵之上
    {
        let w = 0;
        const birds: typeof vis = [];
        for (let i = 0; i < vis.length; i++) {
            const v = vis[i];
            const a = v.kind === 'environment' && v.sprite ? v.sprite.asset : '';
            if (a.startsWith('ANIMAL:') && animalDeOf(a.slice(7, a.indexOf('/'))).kind === 'bird') birds.push(v);
            else vis[w++] = v;
        }
        for (const b of birds) vis[w++] = b;
    }
    _tSort = performance.now() - _tsort0;

    // 攻城时按精灵查受损建筑，避免每棵树和每块贴花都扫一遍守方建筑与城门。
    let buildingsBySprite: Map<DecorSprite, WarBuilding> | undefined;
    if (this.battleType === 'siege' || this.deCampaignMapId || this.tournament || this.campWalls.length) {
        buildingsBySprite = new Map();
        for (const building of this.defBuildings) {
            if (!buildingsBySprite.has(building.sprite)) buildingsBySprite.set(building.sprite, building);
        }
        for (const gate of [...this.wallGates, ...this.campWalls]) {
            if ((gate.key === 'STONE_GATE' || gate.key === 'WOOD_WALL') && !buildingsBySprite.has(gate.sprite)) {
                buildingsBySprite.set(gate.sprite, gate);
            }
        }
    }

    // 1) 先画所有地面贴花层（z <= -5：道路 DECAL_PATH_*、贴地花草、农田、弹坑裂隙），确保道路等永远在尸体下方
    let flatEndIdx = 0;
    while (flatEndIdx < vis.length && vis[flatEndIdx].kind === 'environment' && vis[flatEndIdx].z <= -5) {
        const _td0 = perfDetail ? performance.now() : 0;
        const { sprite, y } = vis[flatEndIdx];
        drawDecorSprite.call(this, ctx, sprite!, y, buildingsBySprite?.get(sprite!));
        if (perfDetail) _tDrawDecor += performance.now() - _td0;
        flatEndIdx++;
    }

    // 1b) 持久地面战痕（焦土弹坑与斜插残箭）：压在道路贴花之上、躺地尸体与活人之下
    if (look > 0) {
        this.scarGround.draw(ctx, this.worldCX - TAC_MAP_HALF_W, this.worldCY - TAC_MAP_HALF_H, viewBounds, look);
    }

    // 2) 再画躺在地上的尸体（压在道路、农田、地面贴花之上，且在所有活人、立面建筑、树木之下）
    this.corpseGround.draw(ctx, this.worldCX - TAC_MAP_HALF_W, this.worldCY - TAC_MAP_HALF_H, viewBounds, look);

    // 慢动作特写：画面当中的兵补上两帧之间的过渡，动作放慢了也不一跳一跳
    const slowMotion = this.finale.slow;
    const focusX = this.worldCX - this.tacticalPanX / zoom, focusY = this.worldCY - this.tacticalPanY / zoom;
    const blendsFrames = (x: number, y: number): boolean => slowMotion && Math.abs(x - focusX) < 320 && Math.abs(y - focusY) < 220;

    // 2b) 全场兵的影子合成一层铺在地上，见 Scene13UnitShade
    this.unitShade.begin(cv.width, cv.height, ctx.getTransform());
    for (let i = flatEndIdx; i < vis.length; i++) {
        const v = vis[i];
        if (v.kind !== 'unit' || v.a <= 0.004) continue;
        const b = this.bank[v.key];
        let set = v.set, img = spriteFrameOf(b, set, v.f, v.dir);
        if (!img) { set = 'move'; img = spriteFrameOf(b, set, v.f, v.dir); }
        const shade = (img as { shade?: ImageBitmap } | undefined)?.shade, dm = b?.dyn?.[set]?.[v.dir];
        if (!shade || !dm) continue;
        const s = UNIT_PX * (WAR_TYPES[v.key]?.sz ?? 1) / 64;
        const x = v.x - dm.hx * s, y = v.y - dm.hy * s, w = dm.fw * s, h = dm.fh * s;
        if (x > vMaxX || x + w < vMinX || y > vMaxY || y + h < vMinY) continue;
        const { fr, next, k } = unitFrameAt(b, set, v.fr, v.st);
        const then = blendsFrames(v.x, v.y) ? k : 0;
        this.unitShade.add(shade, fr * dm.fw, dm.fw, dm.fh, x, y, w, h, v.a * (1 - then));
        if (then) this.unitShade.add(shade, next * dm.fw, dm.fw, dm.fh, x, y, w, h, v.a * then);
    }
    this.unitShade.flush(ctx);

    // 脚下的底尘：盖在地面和尸体上、活人之下
    const snowGround = this.groundLayerGL?.snowGround ?? false;
    drawBattleDust(ctx, this.battleDust, snowGround, viewBounds);

    // 伏兵出场的尘头铺在兵和旗下面，脚踝前的薄尘随每个兵单独画。
    const lift = (x: number, y: number) => this.elevationLiftAt(x, y), skillView = viewBounds;
    drawScene13SkillStatusVfx(ctx, this.men, 'ground', lift, nowSecForUnits, groundTone, skillView);
    drawScene13SkillCastVfx(ctx, this.skillVfx, 'ground', lift, performance.now(), groundTone);

    // ── [2026-09-05 玩家] 受控编队脚下标记环（画在人之下）：攻击=绿 / 待命=蓝；玩家脚下金环 ──
    if (this.playerSetup && this.playerCtlLanes.size) {
        ctx.save();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = this.playerCmd === 'hold' ? 'rgba(120,180,255,0.75)' : 'rgba(120,235,140,0.7)';
        for (const m of this.men) {
            if (m.hp <= 0 || m.hero || !this.playerCtlLanes.has(m.lane)) continue;
            const fa = manFade(m);
            if (fa <= 0.005) continue;
            const r = this.radiusOf(m.key) * 0.9;
            if (fa < 1) ctx.globalAlpha = fa;
            ctx.beginPath();
            ctx.ellipse(m.x, m.y - this.elevationLiftAt(m.x, m.y) + 1, r, r * 0.5, 0, 0, Math.PI * 2);
            ctx.stroke();
            if (fa < 1) ctx.globalAlpha = 1;
        }
        ctx.restore();
    }
    if (this.heroMan && this.heroMan.hp > 0) {
        const h = this.heroMan;
        const fa = manFade(h);
        if (fa > 0.005) {
            ctx.save();
            if (fa < 1) ctx.globalAlpha = fa;
            ctx.lineWidth = 2;
            ctx.strokeStyle = 'rgba(255,210,122,0.95)';
            ctx.beginPath();
            ctx.ellipse(h.x, h.y - this.elevationLiftAt(h.x, h.y) + 1, 22, 11, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
    }

    // ── 旗杆：画在士兵层**之下**（主人 2026-08-12「只改旗杆，放到士兵层下面」）──
    // 与大地图同序：GlobalUnitRenderer 先 drawPole（Behind Soldiers）、后 drawFlag（On Top）。
    // 只画不等：LegionFlagDrawer 没预加载完时自己 return，绝不在 13 里 await。
    const flagTick = performance.now(), flagWave = flagTick - this.slowLagMs;   // 慢动作时旗也飘得慢
    for (const m of this.men) {
        if (!m.flag || m.unseen) continue;
        if (!this.perfNoCull && (m.x < vMinX - 80 || m.x > vMaxX + 80)) continue;
        const poleY = m.y - this.elevationLiftAt(m.x, m.y);
        if (!this.perfNoCull && (poleY < vMinY - 40 || poleY > vMaxY + 180)) continue;
        const fa = manFade(m);
        if (fa <= 0.005) continue;
        if (fa < 1) ctx.globalAlpha = fa;
        // 🔴 [2026-10-26] 旗杆也用**显示势力**：panshu 占位侧（史实内战经典战）要举主将自己的旗，不再是叛军无字旗。
        const sway = flagSway(m);
        if (sway) { ctx.save(); ctx.translate(m.x, poleY); ctx.rotate(sway); }
        this.drawOnePole(ctx, sway ? 0 : m.x, sway ? 0 : poleY, m.f, m.std);
        if (sway) ctx.restore();
        if (fa < 1) ctx.globalAlpha = 1;
    }

    // 敌战计伏兵身后的纵深残影：8 层由远及近，正后列与半步交错列铺开 168px，看上去后面跟着一大队人。
    // 2026-12-27 主人报「敌战计的残影特效没有了」：减到 2 层、最浓 0.21 就等于没有，层数和浓度不许再砍。
    const DIZHAN_GHOSTS: ReadonlyArray<{ back: number; side: number; alpha: number; frStep: number }> = [
        { back: 168, side: -13, alpha: 0.28, frStep: 0.87 },
        { back: 148, side: 3, alpha: 0.36, frStep: 0.75 },
        { back: 128, side: 14, alpha: 0.43, frStep: 0.63 },
        { back: 108, side: -3, alpha: 0.50, frStep: 0.51 },
        { back: 88, side: -14, alpha: 0.58, frStep: 0.39 },
        { back: 68, side: 4, alpha: 0.65, frStep: 0.28 },
        { back: 48, side: 13, alpha: 0.72, frStep: 0.17 },
        { back: 28, side: -2, alpha: 0.78, frStep: 0.08 },
    ];

    for (let vi2 = flatEndIdx; vi2 < vis.length; vi2++) {
        const v = vis[vi2];
        if (v.kind === 'environment') {
            const _td0 = perfDetail ? performance.now() : 0;
            const sprite = v.sprite!;
            drawDecorSprite.call(this, ctx, sprite, v.y, buildingsBySprite?.get(sprite));
            if (perfDetail) _tDrawDecor += performance.now() - _td0;
            continue;
        }
        const _tu0 = perfDetail ? performance.now() : 0;
        const b = this.bank[v.key];
        if (!b) continue;
        // 🔴 [2026-10-24 主人报障「并战计夺兵，施展后背叛的兵不显示」]
        //    ① 兵模按「兵种 × 阵营」分别染色加载；倒戈兵保留敌方兵种，我方那套帧集是倒戈时才补载的
        //       （见 Scene13WarLayer.triggerScene13Skill）——同兵种两方素材完全一样、只差染色，
        //       所以本方没齐时先借对面那一份顶上，染色到位后自然换回（取图见 spriteFrameOf）。
        //    ② 所选动作两边都还没这一向（idle/melee 是开战后异步补的，倒戈兵刚落地正站桩用的就是 idle）
        //       ⇒ 退回**最先就绪的 move 帧**，宁可姿态差一下，也绝不让兵模整队隐形。
        //       ⚠ 帧数 / dyn 帧框必须跟着实际用的动作一起换（不同动作的帧数与 hotspot 不同，混用会切错帧框）。
        let drawSet = v.set;
        let img = spriteFrameOf(b, drawSet, v.f, v.dir);
        if (!img) { drawSet = 'move'; img = spriteFrameOf(b, drawSet, v.f, v.dir); }
        if (!img) continue;
        const wt = WAR_TYPES[v.key];
        // [2026-08-15 全帧修复] 各动作帧数不同（S10DB=8，AoE2=30~60），
        // 帧宽按该动作实际帧数算、帧号按「每秒 8 相位」换算，循环节奏与原 8 帧素材一致。
        const n = b.frames[drawSet] ?? 8;
        const { fr, next, k: between } = unitFrameAt(b, drawSet, v.fr, v.st);
        const dm = b.dyn?.[drawSet]?.[v.dir];
        // 🔴 DE 素材 meta 未就绪：跳过本帧，S10DB 正方形假设（fh=84）会切错 DE 非正方形 strip（144px 等）
        if (!dm && b.isDE) continue;

        const dizhanRatio = v.dizhan ?? 0;
        // 剔除和实际绘制使用同一个目标矩形。
        const unitSize = UNIT_PX * (wt?.sz ?? 1);
        const scale = unitSize / 64;
        const px = unitSize * (b.fh / 64);
        const drawX = dm ? v.x - dm.hx * scale : v.x - px / 2;
        const drawY = dm ? v.y - dm.hy * scale : v.y - px * 0.9;
        const drawWidth = dm ? dm.fw * scale : px;
        const drawHeight = dm ? dm.fh * scale : px;
        // [性能 2026-11-23] 屏幕外的兵不画：贴图目标矩形整个落在可见区（已含 vMargin 余量）之外 ⇒ 这次 drawImage 本来就不出任何像素，跳过。
        //    带敌战计残影/尘土的兵（dizhanRatio>0）不剔除，照原样画。镜头只看半个战场时，可省掉一半左右的士兵绘制。
        if (!this.perfNoCull && !(dizhanRatio > 0.01)) {
            if (drawX > vMaxX || drawX + drawWidth < vMinX || drawY > vMaxY || drawY + drawHeight < vMinY) {
                unitsCulled++;
                continue;
            }
        }
        let dizhanFwdX = 0;
        let dizhanFwdY = 0;
        let dizhanSideX = 0;
        let dizhanSideY = 0;
        let dizhanTone = hazeTone;
        const drawDizhanGhostRank = dizhanRatio > 0.01 ? (g: number) => {
            const gh = DIZHAN_GHOSTS[g];
            const sideFlip = v.zid % 2 === 0 ? 1 : -1;
            const jitter = Math.sin(nowSecForUnits * 7.5 + v.zid * 0.7 + g * 1.6) * 1.4;
            const sideOff = gh.side * sideFlip + jitter;
            const gx = v.x - dizhanFwdX * gh.back + dizhanSideX * sideOff;
            const gy = v.y - dizhanFwdY * gh.back + dizhanSideY * sideOff;
            const gFr = (fr + n - Math.max(1, Math.floor(n * gh.frStep))) % n;
            ctx.globalAlpha = v.a * dizhanRatio * gh.alpha;
            if (dm) {
                ctx.drawImage(img, gFr * dm.fw, 0, dm.fw, dm.fh, gx - dm.hx * scale, gy - dm.hy * scale, drawWidth, drawHeight);
            } else {
                ctx.drawImage(img, gFr * b.fh, 0, b.fh, b.fh, gx - px / 2, gy - px * 0.9, px, px);
            }
        } : null;
        const denseDizhan = dizhanActiveCount > 48;
        // 伏兵多时每人隔层画 4 层，相邻的兵错开，合起来仍是一整片
        const ghostStep = denseDizhan ? 2 : 1;
        const ghostStart = denseDizhan ? (v.zid & 1) : 0;
        if (drawDizhanGhostRank) {
            const rad = faceAngleDeg(v.dir) * (Math.PI / 180);
            dizhanFwdX = Math.cos(rad);
            dizhanFwdY = -Math.sin(rad);
            dizhanSideX = -dizhanFwdY;
            dizhanSideY = dizhanFwdX;
            dizhanTone = groundTone(v.x, v.y);
            drawDizhanUnitContinuousDust(ctx, v.x, v.y, dizhanFwdX, dizhanFwdY, v.zid, nowSecForUnits, dizhanRatio * v.a, 'under', dizhanTone, denseDizhan);
            // 朝下冲时先画身后的残影。
            if (dizhanFwdY >= 0) {
                for (let g = ghostStart; g < DIZHAN_GHOSTS.length; g += ghostStep) {
                    drawDizhanGhostRank(g);
                }
                ctx.globalAlpha = 1;
            }
        }

        // 胜战计：人人举盾。脸朝上的盾在身后，先画盾；其余后画。骑兵的盾举在马背上；战象（护甲类 5）、攻城器械（20）没处举
        const shieldK = v.zid > 0 && v.set !== 'die' && !wt?.armorTags?.some((t) => t === 5 || t === 20) ? shieldUp[v.f as 0 | 1] * v.a : 0;
        const shieldY = v.y - (wt && isCavalryType(wt) && wt.spd >= 48 ? 15 * unitSize / 64 : 0);
        let shX = 0, shY = 0;
        if (shieldK > 0.02) {
            const rad = faceAngleDeg(v.dir) * (Math.PI / 180);
            shX = Math.cos(rad); shY = -Math.sin(rad);
            if (shY < -0.3) drawUnitShield(ctx, v.x, shieldY, shX, shY, v.zid, shieldK, unitSize / 64, v.shPulse ?? 0, v.shArrow === true);
        }

        if (v.a > 0.004) {
            if (v.a < 1) ctx.globalAlpha = v.a;
            if (dm) {
                // 🔴 AoE2 DE 动态帧框（hotspot 对齐，2026-08-15 定稿）：
                //   游戏里 hotspot = canvas 中心，渲染时 hotspot 对齐单位位置，脚底随动作浮动（倒地时大幅下移）。
                //   这里把 box 里的 hotspot(dm.hx/dm.hy) 对齐 v.x/v.y，统一缩放 s —— 站立帧/横躺帧都完整，无裁切。
                // 🔴 [2026-10-11 检查回滚] 上一版把这里改成 `s = 1.0`（顺手删掉 size 乘数 sz），已恢复：
                //   UNIT_PX = 64 ⇒ 基准缩放本来就是 1.0（DE 原生），`sz` 是**兵种之间的相对尺子**
                //   （骑兵 1.15~1.2、战象 0.7~0.8、法师 0.55，共 25 支），删掉它等于把战象凭空放大 25~43%。
                const k = blendsFrames(v.x, v.y) ? between : 0;
                if (!k) ctx.drawImage(img, fr * dm.fw, 0, dm.fw, dm.fh, drawX, drawY, drawWidth, drawHeight);
                else {
                    const [now, then] = crossFade(v.a, k);
                    ctx.globalAlpha = now;
                    ctx.drawImage(img, fr * dm.fw, 0, dm.fw, dm.fh, drawX, drawY, drawWidth, drawHeight);
                    ctx.globalAlpha = then;
                    ctx.drawImage(img, next * dm.fw, 0, dm.fw, dm.fh, drawX, drawY, drawWidth, drawHeight);
                    ctx.globalAlpha = 1;
                }
            } else {
                // S10DB 正方形帧（原逻辑不变）
                ctx.drawImage(img, fr * b.fh, 0, b.fh, b.fh, drawX, drawY, drawWidth, drawHeight);
            }
            if (v.a < 1) ctx.globalAlpha = 1;
        }
        if (shieldK > 0.02 && shY >= -0.3) drawUnitShield(ctx, v.x, shieldY, shX, shY, v.zid, shieldK, unitSize / 64, v.shPulse ?? 0, v.shArrow === true);

        if (drawDizhanGhostRank) {
            // 朝上冲时身后的残影在近处。
            if (dizhanFwdY < 0) {
                for (let g = DIZHAN_GHOSTS.length - 1 - ghostStart; g >= 0; g -= ghostStep) {
                    drawDizhanGhostRank(g);
                }
                ctx.globalAlpha = 1;
            }
            drawDizhanUnitContinuousDust(ctx, v.x, v.y, dizhanFwdX, dizhanFwdY, v.zid, nowSecForUnits, dizhanRatio * v.a, 'over', dizhanTone, denseDizhan);
        }
        if (perfDetail) _tDrawUnits += performance.now() - _tu0;
    }

    // 战场美化：交战线上的小团尘、起火建筑的顺风黑烟，再让兵、树、建筑跟着地面的云影略暗；旗面在后面画，不许跟着暗（12-23 试过，土黄旗会化进地里）
    if (look) {
        drawBattleDust(ctx, this.clashDust, snowGround, viewBounds);
        if (this.useGroundGL && this.lookOvercast < 1) drawCloudShade(ctx, this.worldCX - TAC_MAP_N * TAC_TILE_W / 2, this.worldCY - TAC_MAP_N * TAC_TILE_H / 2,
            TAC_MAP_N * TAC_TILE_W, TAC_MAP_N * TAC_TILE_H, performance.now() * 0.001, look * (1 - this.lookOvercast), viewBounds);
        drawFireSmoke(ctx, this.fireSmoke, viewBounds);
    }

    // ── 旗面：画在所有人之上（旗杆已在士兵层之下画过）──
    // 🔴 必须**单开一趟、不参与 y 排序**：排序看的是脚底 y，而旗杆比人高得多，
    //    混进 vis 会让前排的人盖住后排的旗面 —— 旗帜作为「穿透人群的信息层」就废了一半。
    // 🔴 只画不等：LegionFlagDrawer 没预加载完时 drawFlag 自己 return（不崩、只是暂时没旗）。
    //    绝不在 13 里 await 旗帜加载 —— 启动慢那次（89s→11s）就是全屏 24 面旗 await 阻塞。
    const standards: WarMan[] = [];
    const drawManFlag = (m: WarMan): void => {
        if (!this.perfNoCull && (m.x < vMinX - 80 || m.x > vMaxX + 80)) return;
        const flagY = m.y - this.elevationLiftAt(m.x, m.y);
        if (!this.perfNoCull && (flagY < vMinY - 40 || flagY > vMaxY + 180)) return;
        const fa = manFade(m);
        if (fa <= 0.005) return;
        if (fa < 1) ctx.globalAlpha = fa;
        const sway = flagSway(m);
        if (sway) { ctx.save(); ctx.translate(m.x, flagY); ctx.rotate(sway); this.drawOneFlag(ctx, 0, 0, m.f, flagWave + m.fo, m.std); ctx.restore(); }
        else this.drawOneFlag(ctx, m.x, flagY, m.f, flagWave + m.fo, m.std);
        // 夜里掌旗兵身边举一支火把，照着自己这一队
        if (night > 0) drawNightTorch.call(this, ctx, m.x + 13, flagY + 3, 0.5, 105, 0.62, m.zid);
        if (fa < 1) ctx.globalAlpha = 1;
    };
    for (const m of this.men) {
        if (!m.flag || m.unseen) continue;
        if (m.std) standards.push(m); else drawManFlag(m);
    }
    for (const m of standards) drawManFlag(m);   // 将旗最后画，不被普通旗挡住
    // 倒下的军旗：前半程转倒 90°，全程淡出。
    // 这里**杆和旗面一起**画在旋转变换里 —— 倒下的是整面旗，杆不能留在原地竖着。
    for (const ff of this.fallenFlags) {
        const p = ff.t / FLAG_FALL;
        ctx.save();
        ctx.translate(ff.x, ff.y - this.elevationLiftAt(ff.x, ff.y));
        ctx.rotate(Math.PI / 2 * Math.min(1, p * 2));
        ctx.globalAlpha = 1 - p;
        this.drawOnePole(ctx, 0, 0, ff.f, ff.std);
        this.drawOneFlag(ctx, 0, 0, ff.f, flagWave + ff.fo, ff.std);
        ctx.restore();
    }

    // ── [2026-09-05 → 2026-11-07 乱入者 VS 维序者] 双方代表头顶名牌 + 血条 ──
    const drawRepTag = (rep: typeof this.heroMan, label: string, textColor: string, barColor: string, font = REP_TAG_FONT) => {
        if (!rep || rep.hp <= 0) return;
        const fa = manFade(rep);
        if (fa <= 0.005) return;
        const maxHp = (rep.hero ? this.heroMaxHp(rep.key, rep.f) : this.statsFor(rep.key, rep.f).hp) || 1;
        const sx = rep.x;
        const sy = rep.y - this.elevationLiftAt(rep.x, rep.y) - UNIT_PX * 1.25;
        if (fa < 1) ctx.globalAlpha = fa;
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.8)';
        drawRepTagText(ctx, label, sx, sy, textColor, font);
        const bw = 40, bh = 4;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(sx - bw / 2, sy + 2, bw, bh);
        ctx.fillStyle = barColor;
        ctx.fillRect(sx - bw / 2, sy + 2, bw * Math.max(0, Math.min(1, rep.hp / maxHp)), bh);
        if (fa < 1) ctx.globalAlpha = 1;
    };
    const heroTag = !!this.playerSetup && !!this.heroMan && this.heroMan.hp > 0;
    const keeperTag = !!this.keeperMan && this.keeperMan.hp > 0;
    // 观众出的兵：每队领头那个兵（倒了就换下一个）头上写观众名和斩敌数（阵营被策反的不写）
    const troopTags = new Map<object, WarMan>();
    if (this.viewerAid) for (const m of this.men) if (m.vt && m.hp > 0 && m.f === m.vt.side && !troopTags.has(m.vt)) troopTags.set(m.vt, m);
    // 将旗上方写武将名，所有陆战同一套（2026-12-28 主人「怎么又和晋级赛不一样呢，请统一」）。只有一员武将的仗，兵身上不记 leads，就写本方主将
    const stdName = (m: WarMan): string => stdNameOf(m.leads ?? (this.lineup ? '' : this.sideGeneralId[m.f] ?? ''));
    const namedStds = standards.filter(stdName);
    if (heroTag || keeperTag || troopTags.size || namedStds.length) {
        if (!repTagInk && typeof OffscreenCanvas !== 'undefined') {
            repTagInk = new OffscreenCanvas(256, 32).getContext('2d');
        }
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.8)';
        for (const m of namedStds) {
            const fa = manFade(m);
            if (fa <= 0.005) continue;
            ctx.globalAlpha = fa;
            drawRepTagText(ctx, stdName(m), m.x, m.y - this.elevationLiftAt(m.x, m.y) - LegionFlagDrawer.STD_POLE_TOP - 2, m.f === 0 ? '#ffd27a' : '#7ae0ff', STD_NAME_FONT);
        }
        ctx.globalAlpha = 1;
        // 晋级赛两名代表兵头顶写两队文明名（repTagNames 按 [攻方, 守方]），与「发 1／发 2」对应
        if (heroTag) drawRepTag(this.heroMan, this.repTagNames?.[this.heroMan!.f] ?? (this.playerSetup!.heroName || '乱入者'), '#ffd27a', '#e04a3a');
        if (keeperTag) drawRepTag(this.keeperMan, this.repTagNames?.[this.keeperMan!.f] ?? '维序者', '#7ae0ff', '#3a9ee0');
        for (const m of troopTags.values()) drawRepTag(m, m.vt!.kills ? `${m.vt!.viewer} 斩敌${m.vt!.kills}` : `${m.vt!.viewer} 领兵`, m.f === 0 ? '#ffd27a' : '#7ae0ff', m.f === 0 ? '#e04a3a' : '#3a9ee0', this.camera.isFresh(m.vt!.uid) ? FRESH_TAG_FONT : REP_TAG_FONT);
        ctx.restore();
    }

    // 箭矢与火器弹丸画在人上面。🔴 2026-08-22 对齐 DE 本体：火药兵种（火枪手/苏丹亲兵/征服者/风琴炮）增加 DE 原版白烟弹线 (Unit 1648 Trail Smoke) 与枪口硝烟
    if (this.arrows.length) {
        ctx.save();
        for (const a of this.arrows) {
            const delay = a.delay ?? 0;
            if (a.t < delay) continue;          // 连发尚未射出
            const p = (a.t - delay) / a.dur;
            const d = a.len * p;
            // 高抛（炮弹/手榴弹）弧高翻倍；有 DE 实值的弹丸按其 projectile_arc；平直弹丸无弧。
            const arcRatio = PROJ_ARC_RATIO[a.proj] ?? (PROJ_HIGH_ARC.has(a.proj) ? 0.5 : 0.3);
            const arcH = Math.min(a.len * arcRatio, PROJ_HIGH_ARC.has(a.proj) ? 160 : 100);
            const flatFlight = !!a.towerFlight || PROJ_FLAT.has(a.proj);
            const arc = flatFlight ? 0 : 4 * arcH * p * (1 - p);
            const x = a.x + a.dx * d;
            const groundY = a.y + a.dy * d;
            const flightLift = a.towerFlight
                ? a.towerFlight.startLift + (a.towerFlight.endLift - a.towerFlight.startLift) * p
                : this.elevationLiftAt(x, groundY);
            const y = groundY - flightLift - arc;
            if (!this.perfNoCull && (x < vMinX - 90 || x > vMaxX + 90 || y < vMinY - 90 || y > vMaxY + 90)) continue;
            if (FIRE_PROJ.has(a.proj)) this.fireVeil.add(x, y, 58, 0.6, a.x);

            // ── 💨 火枪/宋火铳/胡斯火铳车白烟弹线 (Unit 1648 Trail Smoke) ──
            const isGunpowder = a.proj === 'PROJ_GUNPOWDER'
                || a.proj === 'PROJ_FIRE_LANCER'
                || a.proj === 'PROJ_HUSSITE_WAGON';

            if (isGunpowder) {
                const maxTrail = a.proj === 'PROJ_FIRE_LANCER' ? 56 : 85;
                const trailLen = Math.min(d, maxTrail);
                if (trailLen > 2) {
                    const tailX = x - a.dx * trailLen;
                    const tailY = y - a.dy * trailLen;

                    // [PERF 2026-08-29] 白烟弹线改预渲染 sprite：save/restore 隔离变换，视觉与渐变线一致
                    const trailAngle = Math.atan2(a.dy, a.dx);
                    ctx.save();
                    ctx.translate(tailX, tailY);
                    ctx.rotate(trailAngle);
                    ctx.drawImage(gunpowderTrailSprite(), 0, 0, 90, 4, 0, -2, trailLen, 4);
                    ctx.restore();
                }
            }

            if (a.proj === 'PROJ_MAGIC') {
                // 🔴 [2026-10-18 主人定] 简单魔法系弹道：短流光尾迹 + 青白/淡金双层微光法球，干净克制不遮挡战场
                const tailLen = Math.min(d, 22);
                const tailX = x - a.dx * tailLen;
                const tailY = y - a.dy * tailLen;
                ctx.save();
                ctx.strokeStyle = a.f === 0 ? 'rgba(130, 225, 255, 0.55)' : 'rgba(255, 215, 130, 0.55)';
                ctx.lineWidth = 2.6;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(tailX, tailY);
                ctx.lineTo(x, y);
                ctx.stroke();

                ctx.fillStyle = a.f === 0 ? 'rgba(100, 215, 255, 0.38)' : 'rgba(255, 200, 100, 0.38)';
                ctx.beginPath();
                ctx.arc(x, y, 6.2, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = a.f === 0 ? 'rgba(195, 245, 255, 0.92)' : 'rgba(255, 238, 175, 0.92)';
                ctx.beginPath();
                ctx.arc(x, y, 3.6, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(x, y, 1.8, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
                continue;
            }

            if (a.proj === 'PROJ_FIRE' || a.proj === 'FLAMETHROWER_FLAME') {
                // 猛火油柜、希腊火喷出的火舌：同一套火苗，火尖朝着喷的方向，出口细、越远越大，到头散掉
                this.ensureFx('FX_FIRE_LARGE');
                ctx.save();
                ctx.globalAlpha *= Math.min(1, p * 8, (1 - p) * 5);
                ctx.translate(x, y);
                ctx.rotate(Math.atan2(a.dy, a.dx) + Math.PI / 2);
                ctx.scale(0.8, 1.15);
                drawFlame.call(this, ctx, 0, 16, 0.3 + 0.4 * p, a.x + a.y, 'FX_FIRE_LARGE');
                ctx.restore();
                continue;
            }

            const pa = this.projBank[a.proj];
            if (!pa?.img || !pa.fw) continue;   // 素材未就绪（加载中跳过）

            // 🔴 [2026-08-16 修复向北及全向弹道切线角]
            const vx = a.dx * a.len;
            const vy = a.dy * a.len - (flatFlight ? 0 : 4 * arcH * (1 - 2 * p))
                - (a.towerFlight ? a.towerFlight.endLift - a.towerFlight.startLift : 0);
            const angle = Math.atan2(vy, vx) + (PROJ_ANGLE_OFFSET[a.proj] ?? 0);

            const S = PROJ_SCALE * (PROJ_SCALE_OVERRIDE[a.proj] ?? 1);
            let fr = 0;
            const isChakram = a.proj === 'PROJ_CHAKRAM' || a.proj === 'PROJ_CHAKRAM_ELITE';
            if (isChakram) {
                // DE 原素材：16 个飞行方向 × 每方向 10 帧旋转动画，方向组连续排列。
                const normalizedAngle = ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
                const direction = Math.round(normalizedAngle / (Math.PI * 2) * 16) % 16;
                fr = direction * 10 + Math.floor(p * 20) % 10;
            } else if (a.proj === 'PROJ_THROWING_AXE') {
                // 飞斧空中 360° 旋转
                fr = Math.floor(p * 24) % pa.n;
            } else if (PROJ_FRAME_DUR[a.proj]) {
                fr = Math.floor((a.t - delay) / PROJ_FRAME_DUR[a.proj]) % pa.n;
            } else if (pa.n > 1) {
                // 箭矢/标枪/飞镖取正水平基准帧，由 rotate(angle) 切线角精确控制全 360° 俯仰与起伏
                fr = Math.floor(pa.n / 2);
            }

            ctx.translate(x, y);
            // 飞轮的 16 向角度已经画在 DE 原帧里；其他弹丸仍旋转水平基准帧。
            if (!isChakram) ctx.rotate(angle);
            ctx.drawImage(pa.img, fr * pa.fw, 0, pa.fw, pa.fh, -pa.hx * S, -pa.hy * S, pa.fw * S, pa.fh * S);
            if (!isChakram) ctx.rotate(-angle);
            ctx.translate(-x, -y);
        }
        ctx.restore();
    }

    // ── 火枪/宋火铳枪口硝烟残留（独立于弹丸，顺风从左向右缓慢飘散淡出）──
    if (this.gunSmokes.length) {
        const smImg = gunSmokeSprite();
        ctx.save();
        for (const sm of this.gunSmokes) {
            const p = Math.min(1, sm.t / sm.dur);
            const r = sm.r0 + (sm.r1 - sm.r0) * Math.sqrt(p);
            if (!this.perfNoCull && (sm.x + r < vMinX || sm.x - r > vMaxX || sm.y + r < vMinY || sm.y - r > vMaxY)) continue;
            // 前 15% 快速显形，随后平滑淡出，避免突兀切入
            const fadeIn = p < 0.15 ? p / 0.15 : 1;
            const fadeOut = (1 - p) * (1 - p);
            ctx.globalAlpha = sm.alpha * fadeIn * fadeOut;
            ctx.drawImage(smImg, sm.x - r, sm.y - r, r * 2, r * 2);
        }
        ctx.restore();
    }

    // ── 云：画在**所有东西之上**（士兵/旗帜/箭矢之后），半透明横向飘过 ──
    // 🔴 这是全场唯一"盖在人上面"的装饰层。
    //    以中心为锚点，各自按 c.scale 缩放绘制。
    for (const c of this.clouds) {
        if (!c.img) continue;
        const iw = c.img.naturalWidth * c.scale, ih = c.img.naturalHeight * c.scale;
        if (!iw || !ih) continue;
        ctx.globalAlpha = c.alpha;
        if (c.flip) {
            ctx.save();
            ctx.translate(c.x, c.y);
            ctx.scale(-1, 1);
            ctx.drawImage(c.img, -iw / 2, -ih / 2, iw, ih);
            ctx.restore();
        } else {
            ctx.drawImage(c.img, c.x - iw / 2, c.y - ih / 2, iw, ih);
        }
        ctx.globalAlpha = 1;
    }

    // ── 白刃战刀光剑影（锥形弯月斩击弧刃 & 破空突刺枪芒 & 命中十字星芒）──
    if (this.slashes.length) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const s of this.slashes) {
            const p = Math.min(1, s.t / s.dur);
            drawMeleeSlashEffect(ctx, s.x, s.y, s.angle, s.radius, s.kind, s.color, s.flip, p);
        }
        ctx.restore();
    }

    // ── 兵刃交锋火花（金属飞溅火星）──
    if (this.sparks.length) {
        ctx.save();
        for (const s of this.sparks) {
            const alpha = Math.max(0, 1 - s.t / s.dur) * 0.9;
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = s.color;
            ctx.lineWidth = s.size;
            ctx.lineCap = 'round';

            // 沿速度反方向拉出火星尾迹线
            const tailScale = 0.024;
            const tailX = s.x - s.vx * tailScale;
            const tailY = s.y - s.vy * tailScale;

            ctx.beginPath();
            ctx.moveTo(s.x, s.y);
            ctx.lineTo(tailX, tailY);
            ctx.stroke();

            // 火星头部亮点
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.size * 0.5, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    // ── DE 攻击特效（爆炸/炮口焰，画在火花之上）──
    if (this.fxs.length) {
        for (const f of this.fxs) {
            const fx = this.fxBank[f.type];
            if (!fx) continue;
            const fd = fx.dirs[f.dir % fx.dirs.length];
            if (!fd?.img || !fd.fw) continue;   // 素材未就绪跳过
            const p = Math.min(1, f.t / f.dur);
            const fr = Math.min(fd.n - 1, Math.floor(p * fd.n));
            const s = f.scale;
            if (!this.perfNoCull && (f.x + fd.fw * s < vMinX || f.x - fd.fw * s > vMaxX || f.y + fd.fh * s < vMinY || f.y - fd.fh * s > vMaxY)) continue;
            if (/EXPLOSION|PETARD/.test(f.type)) this.fireVeil.add(f.x, f.y, 210, 1.5 * (1 - p));
            else if (/MUZZLE/.test(f.type)) this.fireVeil.add(f.x, f.y, 90, 0.9 * (1 - p));
            ctx.drawImage(fd.img, fr * fd.fw, 0, fd.fw, fd.fh, f.x - fd.hx * s, f.y - fd.hy * s, fd.fw * s, fd.fh * s);
        }
    }

    // 六计盖在人上面的：混战计的烟尘、败战计的火箭与火
    drawScene13SkillStatusVfx(ctx, this.men, 'top', lift, flagTick * 0.001, hazeTone, skillView);
    drawScene13SkillCastVfx(ctx, this.skillVfx, 'top', lift, flagTick, hazeTone, (x, y, k, seed, alpha) => {
        ctx.globalAlpha = alpha;
        drawFlame.call(this, ctx, x, y, k, seed, 'FX_FIRE_SMALL');
        this.fireVeil.add(x, y - 10, 90, 0.7 * alpha);
    });
    ctx.globalAlpha = 1;
    if (hasTransform) ctx.restore();
    if (look) drawFarHaze(ctx, cv.width, cv.height, snowGround, look);
    this.coverStrategyMap();

    // [2026-09-03 / 2026-11-26] 夜战色调：直接挂在 2D 精灵画布 CSS style.filter 上由 GPU 合成器零拷贝压暗（不再每帧双拷贝整屏画布）
    if (!this.entryFadePending && !this.entryFadeActive) {
        const tintOn = this.timeOfDay.active && this.useGroundGL;
        const _tt0 = import.meta.env.DEV && tintOn ? performance.now() : 0;
        this.timeOfDay.syncCanvasFilter(cv, tintOn, performance.now());
        if (import.meta.env.DEV && tintOn) {
            this.perfTint.push(performance.now() - _tt0);
            if (this.perfTint.length > 1800) this.perfTint.shift();
        }
    }
    // 战略↔战术天气同步层：复用战略地图 WeatherLayer 同一气团与零 GC 粒子池，按战场真实气候与季节绘制雨雪风沙与闪电
    if (this.useGroundGL) {
        renderTacticalWeather(ctx, cv.width, cv.height, this.getTacticalWeatherContext());
    }
    // 火光层最后盖一次：地面、城、兵、旗、雨雪一起入夜，火光照到的地方一起亮回来
    this.fireVeil.draw(ctx,
        { scale: zoom, ox: cx + this.tacticalPanX - this.worldCX * zoom, oy: cy + this.tacticalPanY - this.worldCY * zoom },
        performance.now() * 0.001, night, NIGHT_DARK + (NIGHT_DARK_WET - NIGHT_DARK) * this.lookOvercast, fireGlow);
    this.perfStats.tGL = +_tGL.toFixed(2);
    this.perfStats.tCull = +_tCull.toFixed(2);
    this.perfStats.tSort = +_tSort.toFixed(2);
    this.perfStats.tDrawDecor = +_tDrawDecor.toFixed(2);
    this.perfStats.tDrawUnits = +_tDrawUnits.toFixed(2);
    this.perfStats.unitsCulled = unitsCulled;
    this.perfStats.tTotal = +(performance.now() - _tFrameStart).toFixed(2);
}

/** 陆战与海战接舷战共用的白刃战斩击 / 突刺绘制（保留弧形刀光与突刺枪芒，去除十字星芒与扩散圆环） */
export function drawMeleeSlashEffect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    radius: number,
    kind: 'slash' | 'thrust',
    color: string,
    flip: boolean,
    p: number,
): void {
    const alpha = Math.max(0, 1 - p * p) * 0.94;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha = alpha;

    if (kind === 'slash') {
        const halfLen = radius * (0.62 + p * 0.16);
        const bend = (flip ? -1 : 1) * radius * 0.44;
        const thick = (radius * 0.28) * (1 - p * 0.72);
        const dir = flip ? -1 : 1;

        ctx.beginPath();
        ctx.moveTo(-dir * halfLen * 0.15, -halfLen);
        ctx.quadraticCurveTo(bend + dir * thick, 0, -dir * halfLen * 0.15, halfLen);
        ctx.quadraticCurveTo(bend - dir * thick * 0.65, 0, -dir * halfLen * 0.15, -halfLen);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(-dir * halfLen * 0.08, -halfLen * 0.78);
        ctx.quadraticCurveTo(bend + dir * thick * 0.45, 0, -dir * halfLen * 0.08, halfLen * 0.78);
        ctx.quadraticCurveTo(bend - dir * thick * 0.25, 0, -dir * halfLen * 0.08, -halfLen * 0.78);
        ctx.closePath();
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
    } else {
        const len = radius * (0.95 + p * 0.45);
        const halfW = Math.max(1.2, radius * 0.14 * (1 - p * 0.75));
        const startX = -len * 0.25;
        const tipX = len * 0.85;

        ctx.beginPath();
        ctx.moveTo(tipX, 0);
        ctx.lineTo(startX + len * 0.22, -halfW);
        ctx.lineTo(startX, 0);
        ctx.lineTo(startX + len * 0.22, halfW);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(tipX * 0.92, 0);
        ctx.lineTo(startX + len * 0.28, -halfW * 0.48);
        ctx.lineTo(startX + len * 0.12, 0);
        ctx.lineTo(startX + len * 0.28, halfW * 0.48);
        ctx.closePath();
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
    }
    ctx.restore();
}
