/**
 * 地物绘制：装饰与建筑精灵、城内广场铺地、涉水涟漪。只由 Scene13Render.ts 每帧调用。
 *
 * [2026-12-24 主人令整理 Scene13WarLayer.ts] 从主文件原样搬出，逻辑一行未改；写法同 Scene13Render.ts：
 * 函数以 `this: Scene13WarLayer` 调用，状态仍在战斗主类上。
 */
import type { Scene13WarLayer } from '../Scene13WarLayer';
import { LegionFlagDrawer } from '../../map/legion/LegionFlagDrawer';
import { DE_FIRE_DELTAS } from './Scene13ProjectilesAndFx';
import { gradedDecorFrame, gradedWallSprite, isTreeKeepSunSide, type GradedDecorSprite, type LookViewBounds } from './Scene13BattleLook';
import { campfireLogs } from './Scene13FireLight';
import type { DecorSprite, WarBuilding } from './Scene13Types';
import { TOURNAMENT_FORT_X, TOURNAMENT_FORT_Y, fortPadRect, fortTierOf } from './Scene13TournamentGround';
import { passHasTerraces } from './Scene13CityLayout';
import { DE_BUILDING_FOOTPRINT } from '../../data/battlefield/deBuildingFootprint';
import { TAC_TILE_H, TAC_TILE_W } from './Scene13GroundLayerGL';

/** DE 级涉水动态交互：涉水士兵移动与落水尸体产生向外扩散淡出的等距椭圆涟漪与水花 */
export function renderWadingRipples(this: Scene13WarLayer, ctx: CanvasRenderingContext2D, t: number, view?: LookViewBounds): void {
    if (!this.useGroundGL || !this.groundLayerGL || this.solidIce()) return;
    const gl = this.groundLayerGL, W = this.worldCX * 2, H = this.worldCY * 2;
    const isWater = (x: number, y: number) => gl.isWaterAt(x, y, W, H) && !gl.isBridgeAt(x, y, W, H);

    ctx.save();

    // 1. 活人涉水过河：产生双重交错向外荡漾扩散的 2:1 等距椭圆水圈与涉水激浪微光
    for (let i = 0; i < this.men.length; i++) {
        const m = this.men[i];
        if (m.hp <= 0) continue;
        if (view && (m.x < view.minX - 24 || m.x > view.maxX + 24)) continue;
        if (!isWater(m.x, m.y)) continue;

        const drawY = m.y - this.elevationLiftAt(m.x, m.y);
        if (view && (drawY < view.minY - 24 || drawY > view.maxY + 24)) continue;

        // 双层同心外扩涟漪（放缓扩散周期，水纹更舒缓平滑）
        const cycle1 = (t * 0.65 + (i * 0.17)) % 1.0;
        const cycle2 = (cycle1 + 0.5) % 1.0;

        const r1 = 3 + cycle1 * 14;
        const a1 = (1 - cycle1) * 0.42;
        const r2 = 3 + cycle2 * 14;
        const a2 = (1 - cycle2) * 0.42;

        // 绘制第 1 圈外扩水波
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = `rgba(220, 245, 255, ${a1.toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(m.x, drawY + 1, r1, r1 * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();

        // 绘制第 2 圈外扩水波
        ctx.strokeStyle = `rgba(180, 230, 255, ${a2.toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(m.x, drawY + 1, r2, r2 * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();

        // 脚下涉水微小水花泛光
        ctx.fillStyle = `rgba(255, 255, 255, ${((1 - cycle1) * 0.32).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(m.x, drawY + 2, 2.5, 1.2, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    // 2. 阵亡落水尸体（微弱静水缓波涟漪，同样放缓）
    for (let i = 0; i < Math.min(this.corpses.length, 30); i++) {
        const c = this.corpses[i];
        if (view && (c.x < view.minX - 20 || c.x > view.maxX + 20)) continue;
        if (!isWater(c.x, c.y)) continue;

        const drawY = c.y - this.elevationLiftAt(c.x, c.y);
        if (view && (drawY < view.minY - 20 || drawY > view.maxY + 20)) continue;
        const cycle = (t * 0.35 + (i * 0.25)) % 1.0;
        const r = 5 + cycle * 10;
        const a = (1 - cycle) * 0.25;

        ctx.lineWidth = 1.2;
        ctx.strokeStyle = `rgba(200, 235, 255, ${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(c.x, drawY, r, r * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
    }

    ctx.restore();
}

/** 画单个装饰精灵（按 anchor 对齐树基/岩心，支持水平翻转） */
/** 战略地图同款「建筑脚下地基底图」贴图：按城型取（与 TerritorySystem 逐一对应）。毡帐营地（YURT）无地基。 */
function cityPlazaTile(this: Scene13WarLayer): string | null {
    if (this.buildingStyleFor(1) === 'YURT') return null;
    switch (this.defenderCityType) {
        case 'stockade': return 'pm1_plaza';
        case 'small_city': return 'sr2_plaza';
        case 'medium_city': return 'rd2_plaza';
        case 'big_city': return 'rd1_plaza';
        case 'pass': return 'rck_plaza';
        default: return null;
    }
}

/** 三圈要塞一栋建筑脚下的碎石垫地：la × lb 格的等轴方块，圆角，边缘按砖块参差散开。同贴图同大小共用一张 */
function fortPad(this: Scene13WarLayer, tile: string, la: number, lb: number): HTMLCanvasElement | null {
    const key = `${tile}|${la.toFixed(1)}|${lb.toFixed(1)}`;
    const cached = this.plazaMasks[key];
    if (cached) return cached;
    let img = this.plazaImgs[tile];
    if (!img) {
        img = new Image();
        img.src = '/SUCAI_TERRAIN/' + tile + '.png';
        this.plazaImgs[tile] = img;
    }
    if (!img.complete || !img.naturalWidth) return null;
    const W = Math.ceil((la + lb) * TAC_TILE_W / 2), H = Math.ceil((la + lb) * TAC_TILE_H / 2);
    const cv = document.createElement('canvas'), mask = document.createElement('canvas');
    cv.width = mask.width = W;
    cv.height = mask.height = H;
    const g = cv.getContext('2d'), mg = mask.getContext('2d');
    if (!g || !mg) return null;
    for (let y = 0; y < H; y += 218) for (let x = 0; x < W; x += 435) g.drawImage(img, x, y, 435, 218);
    const px = mg.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        // 画布左上角换算到方块里：u + v 是离 a0 边几格，v - u 是离 b0 边几格
        const u = x / TAC_TILE_W - lb / 2, v = y / TAC_TILE_H;
        const da = 0.9 - (la / 2 - Math.abs(u + v - la / 2)), db = 0.9 - (lb / 2 - Math.abs(v - u - lb / 2));
        const h = Math.sin(Math.floor(x / 9) * 12.9898 + Math.floor(y / 5) * 78.233) * 43758.5453;
        const out = Math.hypot(Math.max(0, da), Math.max(0, db)) + (h - Math.floor(h) - 0.5) * 0.36;   // 离边不到 0.9 格开始散
        const t = Math.min(1, Math.max(0, (0.86 - out) / 0.6));
        px.data[(y * W + x) * 4 + 3] = 235 * t * t * (3 - 2 * t);
    }
    mg.putImageData(px, 0, 0);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(mask, 0, 0);
    this.plazaMasks[key] = cv;
    return cv;
}

const siegePlazaPairCache = new WeakMap<object, { n: number; spawns: unknown; sn: number; pairs: DecorSprite[] }>();

/** 🔴 [2026-10-11 主人「底图让战略地图和战术地图一致」] 新战术模式（WebGL 地面）里，守方每栋建筑脚下垫战略地图同款
 *  `*_plaza.png` 地基底图：宽 = 建筑宽 × 2.3、高 = 宽 × 0.58，与建筑同中心（同 TerritorySystem 的 bGroundW / bGroundH）。
 *  竞赛要塞和三圈险要另算：每栋只垫脚下一块，范围见 fortPadRect，不上坡、不到城门口。 */
export function drawCityPlazas(this: Scene13WarLayer, ctx: CanvasRenderingContext2D, view?: LookViewBounds): void {
    if (this.tournament || (this.deCity && passHasTerraces.call(this))) {
        for (const d of this.decorSprites) {
            if (d.campTentSide !== undefined) continue;
            if (!d.asset.startsWith('BUILDING:') || /GATE|WALL|PALISADE|FENCE|RUBBLE|DESTR/.test(d.asset)) continue;
            if (view && (d.x < view.minX - 240 || d.x > view.maxX + 240)) continue;
            const fx = this.worldCX + (!this.tournament ? 0 : d.x < this.worldCX ? -TOURNAMENT_FORT_X : TOURNAMENT_FORT_X);
            const fy = this.worldCY + (this.tournament ? TOURNAMENT_FORT_Y : 0);
            const u = (d.x - fx) / TAC_TILE_W, v = (d.y - fy) / TAC_TILE_H;
            let [fa, fb] = DE_BUILDING_FOOTPRINT[d.asset.slice(9)] ?? [2, 2];
            if (d.flip) [fa, fb] = [fb, fa];
            const rect = fortPadRect(u + v, v - u, fa, fb);
            if (!rect) continue; // 仅城内要塞三层建筑放底图，野外建筑不放
            const [a0, a1, b0, b1] = rect;
            const py = fy + (a0 + b0) * TAC_TILE_H / 2 - this.elevationLiftAt(d.x, d.y);
            if (view && (py < view.minY - 220 || py > view.maxY + 220)) continue;
            const tier = fortTierOf(u + v, v - u);
            let pad = fortPad.call(this, tier === 0 ? 'rd1' : tier === 1 ? 'rd2' : 'sr2', a1 - a0, b1 - b0);   // 内城石板、中城铺石、外城碎石
            if (!pad) continue;
            if (this.battleLook) pad = gradedDecorFrame(pad, 'DECAL_PLAZA', 0, 0, pad.width, pad.height) ?? pad;
            // 画布左上角：最左是 (a0, b1)，最上是 (a0, b0)
            ctx.drawImage(pad, fx + (a0 - b1) * TAC_TILE_W / 2, py);
        }
        return;
    }
    if (this.battleType !== 'siege' || this.deCity) return;   // 战略同款城池自带地基层
    const tile = cityPlazaTile.call(this);
    if (!tile) return;
    let img = this.plazaImgs[tile];
    if (!img) { img = new Image(); img.src = '/SUCAI_TERRAIN/' + tile + '.png'; this.plazaImgs[tile] = img; }
    if (!img.complete || !img.naturalWidth) return;
    let cached = siegePlazaPairCache.get(this.decorSprites);
    if (!cached || cached.n !== this.decorSprites.length || cached.spawns !== this.spawns || cached.sn !== this.spawns.length) {
        const spawns = this.spawns.filter((sp) => sp.f === 1 && !sp.commander);
        const used = new Set<DecorSprite>();
        const pairs: DecorSprite[] = [];
        for (const sp of spawns) {
            let best: DecorSprite | null = null, bestD = 60 * 60;
            for (const d of this.decorSprites) {
                if (used.has(d) || !d.asset.startsWith('BUILDING:') || /GATE|TOWER|WALL/.test(d.asset)) continue;
                const dd = (d.x - sp.x) ** 2 + (d.y - sp.y) ** 2;
                if (dd < bestD) { bestD = dd; best = d; }
            }
            if (best) { used.add(best); pairs.push(best); }
        }
        cached = { n: this.decorSprites.length, spawns: this.spawns, sn: this.spawns.length, pairs };
        siegePlazaPairCache.set(this.decorSprites, cached);
    }
    for (const best of cached.pairs) {
        const na = this.natureCache[best.asset];
        if (!na || !na.meta) continue;
        const k = best.scale ?? 1;
        const bW = na.meta.box_w * k;
        const cx = best.x - na.meta.anchor_x * k * (best.flip ? -1 : 1) + (best.flip ? -1 : 1) * bW / 2;
        const cy = best.y - na.meta.anchor_y * k + na.meta.box_h * k / 2 - this.elevationLiftAt(best.x, best.y);
        const gw = bW * 2.3, gh = gw * 0.58;
        if (view && (cx + gw / 2 < view.minX || cx - gw / 2 > view.maxX || cy + gh / 2 < view.minY || cy - gh / 2 > view.maxY)) continue;
        ctx.drawImage(img, cx - gw / 2, cy - gh / 2, gw, gh);
    }
}

/** 一朵小火苗，(x, y) 是火苗根部 */
export function drawFlame(this: Scene13WarLayer, ctx: CanvasRenderingContext2D, x: number, y: number, k: number, seed: number, type = 'FX_FIRE_TORCH'): void {
    const fd = this.fxBank[type]?.dirs[0];
    if (!fd?.img || !fd.fw || !fd.n) return;
    const fr = Math.floor(this.battleSec * 18 + Math.abs(seed) * 7) % fd.n;
    ctx.drawImage(fd.img, fr * fd.fw, 0, fd.fw, fd.fh, x - fd.hx * k, y - fd.hy * k, fd.fw * k, fd.fh * k);
}

export function drawDecorSprite(this: Scene13WarLayer, g: CanvasRenderingContext2D, s: DecorSprite, drawY: number, building?: WarBuilding): void {
    if (s.campFlagSide !== undefined) {
        const host = s.flagHost;
        if (host && (host.obstructionDisabled || host.collapse || host.destroyed || host.asset.includes('RUBBLE'))) return;
        drawY -= s.campFlagHeight ?? 0;
        const shown = LegionFlagDrawer.drawCampFlag(
            g, { x: s.x, y: drawY }, s.scale ?? 1, this.battleSec * 1000, this.paintFaction(s.campFlagSide), this.flagYear,
        );
        // 夜里插旗的门塔、城角和营寨各点一盆火：火盆挨着旗杆，光往下照着城墙
        if (this.fireVeil.open && this.timeOfDay.isNight) {
            drawFlame.call(this, g, s.x + 9, drawY + 2, 0.95, s.x);
            this.fireVeil.add(s.x, drawY + 30, 100, 0.62, s.x);
        }
        if (shown) return;
    }
    const na = this.natureCache[s.asset];
    if (!na || !na.img || !(na.img.complete || na.img instanceof HTMLCanvasElement) || !na.meta) return;
    let img = s.campTentSide !== undefined
        ? this.campTentImages[s.campTentSide].get(s.asset) ?? na.img
        : na.img;
    const m = na.meta;
    // 🔴 建筑/城门倒塌动画：collapse 状态存在时按 t/dur 推进帧（播完由 step 切 rubble、清状态）。
    //    AoE2 DE 素材中，民房(HOUSE)等建筑包含 3 种造型变体（每个变体 100 帧，共 300 帧）。
    //    战场建筑平时显示款式 0（变体 0）；倒塌时若拿 300 帧推进，会导致同一栋房子在 8 秒内连续「塌了又复原」3 遍，
    //    且播放速度异常加快 3 倍，末帧更会超 64K/32K 纹理采样上限。
    //    因此多变体建筑倒塌动画按单变体 100 帧播放，平滑过渡并完美衔接切入第 0 帧残骸。
    let fr: number;
    if (s.collapse) {
        const p = Math.min(1, s.collapse.t / s.collapse.dur);
        const animFrames = m.frames >= 200 ? 100 : m.frames;
        fr = Math.min(animFrames - 1, Math.floor(p * animFrames));
    } else if ((s.asset.startsWith('ANIMAL:') || s.asset.startsWith('TRADE:')) && m.frames > 1) {
        // 🔴 [2026-10-13 主人令「动物要会动」]
        //    动物（鹿/狼/野猪/猛兽/牛羊/飞鸟等）与受惊奔逃的牛车/马车/货郎按 DE 原生节奏推进动作帧，
        //    叠加 s.frame 随机相位避免群体动物机械同步；其他植物/岩石/建筑保持静态。
        // 🔴 [2026-10-15 主人令「加快移动频率」] 移动（walk/run/move）帧率提到 24fps 匹配提速后的奔跑，
        //    idle 仍按 15fps（吃草/甩尾慢节奏）。
        // 🔴 2026-10-31 主人报「尼斯湖水怪动作太快」：素材是**降采样**的（DE 原生 180 帧 → 每 2 帧抽 1 存 90 帧），
        //    直接按 15fps 播等于 2 倍速，所以按 frames/src_frames 把速度还原成 DE 原速
        //    （水怪 90/180 → 7.5fps，一个完整的浮出—巡游—下潜循环 12 秒，与 DE 一致）。
        // 🔴 2026-10-31 主人问「尼斯湖水怪的动画帧数对吗」：降采样素材**走动/游动也不许走 24fps 那条加速规则**，
        //    否则同一套帧在 walk/run 下变成 12fps（循环 7.5 秒，比 DE 快 1.6 倍）——一律 15fps × 降采样比。
        const act = s.asset.split('/')[1]?.split('_')[0];
        const srcFrames = m.src_frames ?? m.frames;
        const downsampled = srcFrames > m.frames;
        const baseFps = downsampled ? 15 : ((act === 'walk' || act === 'run' || act === 'move') ? 24 : 15);
        const speedFactor = downsampled ? m.frames / srcFrames : 1;
        const fps = baseFps * speedFactor;
        fr = Math.floor(this.battleSec * fps + s.frame) % m.frames;
    } else if (s.asset.startsWith('RESOURCE:') && /FISH|TURTLES|DOLPHIN|WHALE/.test(s.asset) && m.frames > 1) {
        // 🔴 [2026-10-30] 水生资源（近岸鱼群跃水 / 海龟游弋 / 海豚与巨鲸巡游）按 DE 15fps 循环播放，s.frame 作随机相位
        fr = Math.floor(this.battleSec * 15 + s.frame) % m.frames;
    } else if (s.asset === 'JUNGLE' && m.frames === 39) {
        // DE n_tree_jungle 条带 0..20 与 24..26 帧为林下低矮蕨丛/树桩，21..23 与 27..38 共 15 帧为高大热带乔木
        const idx = Math.abs(s.frame) % 15;
        fr = idx < 3 ? (21 + idx) : (24 + idx);
    } else if (s.asset === 'RAINFOREST' && m.frames === 69) {
        // DE n_tree_rainforest 条带 0..20 与 24..26 帧为低矮灌丛/树桩，21..23 与 27..68 共 45 帧为高大雨林乔木
        const idx = Math.abs(s.frame) % 45;
        fr = idx < 3 ? (21 + idx) : (24 + idx);
    } else {
        fr = m.frames > 0 ? (s.frame % m.frames) : 0;
    }
    const sw = m.box_w, sh = m.box_h;
    // 多行网格素材（_meta.cols，如 BOX_TURTLES 30×6）按行列取帧；其余单行横条 cols 缺省 → sy = 0，与原逻辑逐像素一致
    const gridCols = (m as { cols?: number }).cols ?? 0;
    let sx = gridCols > 0 ? (fr % gridCols) * sw : fr * sw;
    let sy = gridCols > 0 ? Math.floor(fr / gridCols) * sh : 0;
    // 乔木自带右面受光与左上斜影，开启美化时不水平翻转，保持树影方向一致
    const useFlip = this.battleLook && isTreeKeepSunSide(s.asset) ? false : !!s.flip;
    // scale 未设置 = 原尺寸原路径（其余装饰逐像素不变）；设置时尺寸与锚点等比缩放，脚点仍落在 (s.x, drawY)
    const k = s.scale ?? 1;
    const bld = building && !s.collapse && !s.destroyed && !s.asset.includes('_RUBBLE') ? building : undefined;
    // 🔴 [2026-10-16 主人令「攻城武器，打栅栏？和打城墙说75%，50%，25%就可以通行，一致吗？有残垣断壁的感觉吗？」「请执行」]
    //    木栅栏 / 强木栅栏 / 篱笆在受损或 75%/50%/25% 破口时，垫碎木/碎石底座并按 4 竖条参差截断上部桩尖，呈现高低犬牙交错的断桩残垣。
    let woodKeepH = 1;
    const woodEffRatio = bld ? this.wallLookRatio(bld) : 1;
    if (bld && bld.key === 'WOOD_WALL') {
        if (woodEffRatio <= 0.25) woodKeepH = 0.34;
        else if (woodEffRatio <= 0.50) woodKeepH = 0.54;
        else if (woodEffRatio <= 0.75) woodKeepH = 0.76;
    }
    // 战场美化：静止图使用预调色缓存（无影城墙自动补烘朝左上斜影并固化翻转）；倒塌动画过渡帧不挂实时 ctx.filter，消除坍塌卡帧尖峰
    let wallGraded: GradedDecorSprite | null = null;
    if (this.battleLook && !s.collapse && !s.flagHost && s.campFlagSide === undefined && !/^(ANIMAL|TRADE):|FISH|TURTLES|DOLPHIN|WHALE/.test(s.asset)) {
        if (woodKeepH >= 1) {
            wallGraded = gradedWallSprite(img, s.asset, sx, sy, sw, sh, m.anchor_x, m.anchor_y, useFlip);
        }
        if (!wallGraded) {
            const graded = gradedDecorFrame(img, s.asset, sx, sy, sw, sh);
            if (graded) { img = graded; sx = 0; sy = 0; }
        }
    }
    if (woodKeepH < 1) {
        const isFence = s.asset.includes('FENCE');
        const rubKey = isFence ? 'BATTLEFIELD:FENCE_RUBBLE' : 'BUILDINGANIM:FOUNDATION_1X1_RUBBLE';
        const rubNa = this.natureCache[rubKey];
        if (rubNa?.img?.complete && rubNa.meta) {
            const rm = rubNa.meta;
            const rFr = isFence ? (s.asset.includes('CORNER') ? 2 : (s.asset.includes('POST') || s.asset.endsWith('_N')) ? 4 : s.asset.endsWith('_SE') ? 1 : 0) : 0;
            const rx = (rFr % Math.max(1, rm.frames)) * rm.box_w;
            const rubble = !this.battleLook ? null : gradedDecorFrame(rubNa.img, rubKey, rx, 0, rm.box_w, rm.box_h);
            g.drawImage(rubble ?? rubNa.img, rubble ? 0 : rx, 0, rm.box_w, rm.box_h, s.x - rm.anchor_x * k, drawY - rm.anchor_y * k, rm.box_w * k, rm.box_h * k);
        }
        const jag = [-0.09, 0.07, -0.06, 0.08] as const;
        g.save();
        g.translate(s.x, drawY);
        g.scale(useFlip ? -k : k, k);
        for (let i = 0; i < 4; i++) {
            const x0 = Math.round((sw * i) / 4);
            const x1 = Math.round((sw * (i + 1)) / 4);
            const sliceW = x1 - x0;
            if (sliceW <= 0) continue;
            const kH = Math.max(0.20, Math.min(0.92, woodKeepH + jag[i]));
            const cropY = Math.max(0, Math.min(m.anchor_y - 4, Math.round(m.anchor_y * (1 - kH))));
            g.drawImage(img, sx + x0, cropY, sliceW, sh - cropY, -m.anchor_x + x0, -m.anchor_y + cropY, sliceW, sh - cropY);
        }
        g.restore();
    } else if (wallGraded) {
        const wcv = wallGraded.cv;
        g.drawImage(wcv, 0, 0, wcv.width, wcv.height, s.x - wallGraded.ax * k, drawY - wallGraded.ay * k, wcv.width * k, wcv.height * k);
    } else if (useFlip) {
        g.save();
        g.translate(s.x, drawY);
        g.scale(-k, k);
        g.drawImage(img, sx, sy, sw, sh, -m.anchor_x, -m.anchor_y, sw, sh);
        g.restore();
    } else if (k !== 1) {
        g.drawImage(img, sx, sy, sw, sh, s.x - m.anchor_x * k, drawY - m.anchor_y * k, sw * k, sh * k);
    } else {
        g.drawImage(img, sx, sy, sw, sh, s.x - m.anchor_x, drawY - m.anchor_y, sw, sh);
    }
    const litNight = this.fireVeil.open && this.timeOfDay.isNight;
    if ((litNight || 'cityInterior' in s) && !s.collapse && !s.destroyed) {
        if (s.asset.startsWith('BATTLEFIELD:TORCH_')) {
            // 城内火把昼夜都有火苗，夜里才照亮周围。
            this.ensureFx('FX_FIRE_TORCH');
            drawFlame.call(this, g, s.x, drawY - (m.anchor_y - 8) * k, 0.7 * k, s.x + s.y);
            if (litNight) this.fireVeil.add(s.x, drawY - 20 * k, 110, 0.65, s.x + s.y);
        } else if (litNight && s.campTentSide !== undefined && Math.abs(Math.round(s.x + s.y)) % 2 === 0) {
            // 隔一顶帐篷生一堆营火
            const fx = s.x + 34 * k, fy = drawY + 22 * k, wood = campfireLogs();
            g.drawImage(wood, fx - wood.width / 2, fy - wood.height / 2);
            drawFlame.call(this, g, fx, fy + 2, 0.55, s.x + s.y, 'FX_FIRE_SMALL');
            this.fireVeil.add(fx, fy - 6, 165, 1.05, s.x + s.y);
        }
    }
    // 🔴 [2026-10-15 严格复刻 DE empires2_x2_p1.dat damage_graphics + particles/fire_*.json]
    //    1) 尺寸：DE fire_*.json 统一规定 "Scale": 0.5（图集为 2× 分辨率），故按 fk = 0.5 * k 绘制；
    //    2) 速度：DE fire_*.json 统一规定 "ImageCount": 60, "Duration1": 2.9, "Duration2": 3.1（60 帧播 3.0 秒 ≈ 20fps）；
    //    3) 档位与坐标：按 DE empires2_x2_p1.dat 各建筑 damage_graphics (apply_mode=0) 实测 deltas 偏移 (ox, oy) 挂在建筑锚点 (s.x, drawY) 上：
    //       Damage1(掉血≥25%) 全为小火 Fire Small；Damage2(掉血≥50%) 升级为中火 Fire Medium；Damage3(掉血≥75%) 加入大火 Fire Large。
    if (bld) {
        const isFence = s.asset.includes('FENCE');
        const fireRatio = (bld.key === 'WOOD_WALL' && s.obstructionDisabled)
            ? (isFence ? 1 : (woodEffRatio >= 0.50 ? woodEffRatio : 1))
            : (bld.hp > 0 ? woodEffRatio : 1);
        if (fireRatio > 0 && fireRatio <= 0.75) {
            const tierIdx = fireRatio <= 0.25 ? 2 : (fireRatio <= 0.50 ? 1 : 0);
            const bName = bld.bld?.name ?? s.asset;
            // 营地栅墙／营门／角柱（BLD:WOOD_WALL:*，2026-12-07 登记成建筑）与城里木栅同一套火位：门用 GATE，墙与柱用 OUTPOST
            const campWood = bld.key.startsWith('BLD:WOOD_WALL:');
            let kind = ((bld.key === 'STONE_GATE' || (campWood && bName.includes('GATE'))) && !isFence) ? 'GATE'
                : ((bld.key === 'WOOD_WALL' || isFence || campWood) ? 'OUTPOST' : 'HOUSE');
            if (bld.bld && !campWood) {
                for (const kName of ['CASTLE', 'WONDER', 'ARCHERY_RANGE', 'SIEGE_WORKSHOP', 'TOWN_CENTER', 'BARRACKS', 'BLACKSMITH', 'UNIVERSITY', 'MONASTERY', 'MARKET', 'STABLE', 'MILL', 'TOWER', 'OUTPOST']) {
                    if (bName.includes(kName)) { kind = kName; break; }
                }
            }
            const deltas = (DE_FIRE_DELTAS[kind] ?? DE_FIRE_DELTAS.HOUSE)[tierIdx];
            // DE fire_*.json: Scale = 0.5；StartMode = "Fade", StartDuration = 0.75
            const fk = 0.5 * k;
            const dropY = woodKeepH < 1 ? Math.round((1 - woodKeepH) * 18) : 0;
            const seed = Math.abs(Math.round(s.x * 7 + s.y * 13));
            const fadeIn = bld.hitAt !== undefined ? Math.min(1, (this.battleSec - bld.hitAt) / 0.75) : 1;
            if (fadeIn < 0.99) { g.save(); g.globalAlpha *= Math.max(0.05, fadeIn); }
            for (let i = 0; i < deltas.length; i++) {
                const [fxKey, ox, oy] = deltas[i];
                const fx = this.fxBank[fxKey]?.dirs[0];
                if (!fx?.img || !fx.fw || !fx.n) continue;
                const fxX = s.x + (s.flip ? -ox : ox) * k;
                const fxY = drawY + (oy + dropY) * k;
                // DE Duration1=2.9 ~ Duration2=3.1s 播 60 帧 ⇒ 约 19.3 ~ 20.7 fps，完整一轮循环 3.0 秒
                const rate = 19.3 + (i % 3) * 0.7;
                const fr = Math.floor(this.battleSec * rate + i * 11 + (seed % 60)) % fx.n;
                g.drawImage(fx.img, fr * fx.fw, 0, fx.fw, fx.fh, fxX - fx.hx * fk, fxY - fx.hy * fk, fx.fw * fk, fx.fh * fk);
            }
            if (fadeIn < 0.99) g.restore();
            // 着火的房子照亮一片街巷，墙和木栅的火小，只照脚下
            const small = kind === 'OUTPOST' || kind === 'GATE';
            this.fireVeil.add(s.x, drawY - (small ? 14 : 34) * k, (small ? 80 : 155) + tierIdx * (small ? 18 : 45), (small ? 0.55 : 0.9) * (1 + 0.25 * tierIdx) * fadeIn, seed);
        }
    }
}
