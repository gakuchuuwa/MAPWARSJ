/**
 * 尸体：倒地、随河漂走、烙进地面。
 *
 * [2026-12-24 主人令整理 Scene13WarLayer.ts] 从主文件原样搬出，逻辑一行未改；写法同 Scene13Render.ts：
 * 函数以 `this: Scene13WarLayer` 调用，状态仍在战斗主类上。
 */
// 与主文件互相引用：只在函数调用时取值，模块加载期不读
import { Scene13WarLayer } from '../Scene13WarLayer';
import { WAR_TYPES } from '../../data/WarTypes';
import { FLEE_CONTAGION_MAX, FLEE_CONTAGION_R, FLEE_CONTAGION_SEC, FLEE_CONTAGION_STEP, FLEE_SPD, UNIT_PX, corpseKeepChance } from './Scene13CombatMath';
import { Scene13GroundLayerGL, TAC_MAP_HALF_H, TAC_MAP_HALF_W, TAC_TILE_H, TAC_TILE_W } from './Scene13GroundLayerGL';
import { DEATH_ANIM, SUICIDE_TYPES } from './Scene13ProjectilesAndFx';
import { CORPSE_SHADE_COLOR, CORPSE_SHADE_SCALE } from './Scene13BattleLook';
import type { WarCorpse, WarMan } from './Scene13Types';

/** 每帧最多烙进地面的尸体数（见 stepCorpses）：【败】一次几百具时分摊到后续几帧 */
const CORPSE_BAKE_PER_FRAME = 24;
const RIVER_CORPSE_DRIFT_LIMIT = 64;
const RIVER_CORPSE_DRIFT_INTERVAL = 2;
const RIVER_CORPSE_DRIFT_MIN_SEC = 10;
const RIVER_CORPSE_DRIFT_MAX_SEC = 15;
const RIVER_CORPSE_DRIFT_SPEED = 32;

const RIVER_CORPSE_AXES = Array.from({ length: 8 }, (_, i) => {
    const angle = i * Math.PI / 8;
    return { x: Math.cos(angle), y: Math.sin(angle) };
});

/** 兵阵亡去向：累加器裁定留尸体（死亡动画→烙地面）还是溃逃（反向移动渐隐）——主人 2026-08-16 */
export function pushCorpse(this: Scene13WarLayer, m: WarMan): void {
    // 死人打点：唯一的死亡入口，卡死检测（NO_KILL_SEC）就靠它。留尸/溃逃两条路都要记。
    // 各方阵亡人口（败战计、攻城器械也算：士气只看自己死了多少）
    this.deadPop[m.f] += Math.max(1, m.pop || 1);
    this.lastKillSec = this.battleSec;
    // 🔴 自爆单位（火焰骆驼/爆破兵）被击杀：满载火油炸药当场殉爆，绝不留四蹄站立的假尸体，永不逃跑
    if (SUICIDE_TYPES.has(m.key)) {
        this.explode('FX_PETARD', m.x, m.y);
        return;
    }
    const mk = m.key.toLowerCase();
    const isSiegeTower = mk.includes('siege_tower') || mk.includes('helepolis');
    const isSiegeMachine = m.siegeW || mk.includes('ram') || mk.includes('mangonel') || mk.includes('trebuchet') || mk.includes('scorpion') || mk.includes('onager') || mk.includes('cannon') || mk.includes('ballista') || isSiegeTower;
    if (mk.includes('elephant')) {
        this.playBattleSound('elephant_die', m.x, m.y);
    } else if (isSiegeMachine || mk.includes('wagon') || mk.includes('chariot')) {
        this.playBattleSound('siege_destroyed', m.x, m.y);
    }
    // 🔴 [DE 口径] 攻城器械（尤其攻城塔/赫勒波利斯）坍塌崩解：
    //    DE 原版建筑与高塔摧毁时，在原位瞬间爆发大团木构爆裂与冲天碎石烟尘（FX_TREBUCHET_SMOKE / FX_WALL_DUST）。
    //    🔴 [2026-10-30] 攻城塔倒塌过程由死亡帧自己播（SIEGETOWER / ANTIQUITY_SIEGE_TOWER 的 death_* 已按
    //    DE u_sie_siege_tower_deathA 重提，60 帧：塔身开裂→倒下→残骸堆）；烟尘只 0.45 秒，不挡倒塌。
    if (isSiegeTower) {
        this.spawnFx('FX_TREBUCHET_SMOKE', m.x, m.y - 48, 0);
        this.spawnFx('FX_WALL_DUST', m.x, m.y, 0);
    } else if (isSiegeMachine) {
        this.spawnFx('FX_WALL_DUST', m.x, m.y, 0);
    }
    // 🔴 [2026-09-15 主人定] 攻城武器阵亡不能逃跑，只能留下尸体（残骸），永不进 fleers 通道。
    if (m.siegeW || isSiegeMachine) {
        this.corpses.push({ x: m.x, y: m.y, f: m.f, key: m.key, dir: Math.floor(Math.random() * 8), t: 0 });
        return;
    }
    // 🔴 [2026-10-27 主人令「败战计改为全为尸体」] 被「败」计折损的兵一律留尸体，不走留尸累加器（取代 10-21「溃逃不留尸」）
    // 晋级赛一方最后一个兵必倒在原地，不许变成溃逃淡出：导播要给他特写。
    const forceCorpse = (m as WarMan & { forceCorpse?: boolean }).forceCorpse === true
        || (!!this.tournament && !this.troopPools.some(p => p.f === m.f && p.pool > 0)
            && !this.men.some(o => o !== m && o.f === m.f && o.hp > 0 && !o.siegeW && o.pop > 0));
    if (forceCorpse || this.takeCorpseSlot(m)) {
        if (!mk.includes('elephant') && !mk.includes('wagon') && !mk.includes('chariot') && Math.random() < 0.35) {
            this.playBattleSound(this.statsFor(m.key, m.f).cls === 'cav' ? 'death_horse' : 'death_infantry', m.x, m.y);
        }
        // 尸体朝向随机：每具倒向不同方向，避免全部同朝向呆板（主人 2026-08-21 定）
        this.corpses.push({ x: m.x, y: m.y, f: m.f, key: m.key, dir: Math.floor(Math.random() * 8), t: 0 });
        return;
    }
    const fw = this.fwdOf(m), uBack = { x: -fw.x, y: -fw.y };
    const uSide = this.sideOf(m);
    const jitter = (Math.random() - 0.5) * 0.4;
    const spd = FLEE_SPD * (0.9 + Math.random() * 0.2);
    const vx = (uBack.x + uSide.x * jitter) * spd;
    const vy = (uBack.y + uSide.y * jitter) * spd;
    this.fleers.push({
        x: m.x, y: m.y, f: m.f, key: m.key,
        dir: this.dir8(vx, vy),
        ph: Math.random() * 8, t: 0,
        vx, vy,
    });
}

/**
 * 这具尸体留不留？[2026-11-11 主人定：前期大多留尸、后期大多溃逃，按各方自己的损失比例] 取代 08-22 的固定 40%。
 * 用**累加器**而不是随机丢弃：每具加本方当时的留尸概率，攒够 1 才留一具 —— 均匀取样，
 * 随机丢弃会让尸体分布斑驳。
 */
export function takeCorpseSlot(this: Scene13WarLayer, m: WarMan): boolean {
    // 🔴 [2026-11-11 主人定] 留尸概率只看这一方自己的损失比例（见 corpseKeepChance），
    //    再按「逃跑传染」压低：附近刚有同袍溃逃，这个兵也更容易跑。
    const f = m.f as 0 | 1;
    let keep = corpseKeepChance(this.deadPop[f] / Math.max(1, this.initPool[f]));
    let near = 0;
    const r2 = FLEE_CONTAGION_R * FLEE_CONTAGION_R;
    for (const fl of this.fleers) {
        if (fl.f !== f || fl.t > FLEE_CONTAGION_SEC) continue;
        const dx = fl.x - m.x, dy = fl.y - m.y;
        if (dx * dx + dy * dy <= r2) near++;
    }
    keep = Math.max(0.25, keep - Math.min(FLEE_CONTAGION_MAX, near * FLEE_CONTAGION_STEP));
    // 累加器取样（不随机丢弃）：攒够 1 留一具，尸体分布均匀不斑驳
    this.corpseAcc[f] += keep;
    if (this.corpseAcc[f] < 1) return false;
    this.corpseAcc[f] -= 1;
    return true;
}

/** 地形未记录上下游，统一顺风向按「从左向右」（纯南北竖河取从上向下）确定全河流向。 */
function getRiverCorpseFlow(this: Scene13WarLayer, ground: Scene13GroundLayerGL): { x: number; y: number } {
    const cached = this.riverCorpseFlow.get(ground);
    if (cached) return cached;
    const { width, height } = ground.data;
    let count = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    for (let row = 0; row < height; row++) {
        for (let col = 0; col < width; col++) {
            if (ground.smoothWater[row * width + col] < 0.6) continue;
            const x = col * TAC_TILE_W, y = row * TAC_TILE_H;
            count++;
            sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
        }
    }
    const angle = Math.atan2(2 * (count * sxy - sx * sy), count * (sxx - syy) - sx * sx + sy * sy) / 2;
    const x = Math.cos(angle), y = Math.sin(angle);
    const sign = x < -1e-4 || (Math.abs(x) <= 1e-4 && y < 0) ? -1 : 1;
    const flow = { x: x * sign, y: y * sign };
    this.riverCorpseFlow.set(ground, flow);
    return flow;
}

/**
 * 尸体推进：死亡动画播完后，部分河中尸体先漂行，再烙进地面。
 * 🔴 [2026-10-27 主人报「释放败战计，就是减兵，会卡一下」] 【败】同一帧折损几百人且全部留尸 ⇒ 3 秒后几百具同帧播完、
 *    同帧 bakeCorpse（每具一次带 filter 的 drawImage）⇒ 一帧卡住。每帧最多烙 CORPSE_BAKE_PER_FRAME 具，
 *    其余照旧按死亡末帧逐帧画着（Scene13Render 里 fr ≥ DEATH_ANIM 冻结末帧），下几帧再烙，画面不变。
 */
export function stepCorpses(this: Scene13WarLayer, dt: number): void {
    let baked = 0;
    let drifting = 0;
    const gl = this.groundLayerGL;
    const river = gl && !gl.isIce && this.environmentPlan?.waterKind === 'river' ? gl : null;
    const w = this.worldCX * 2, h = this.worldCY * 2;
    const hasCurrent = (x: number, y: number): boolean => {
        if (!river) return false;
        const cell = river.screenToCell(x, y, w, h);
        return !!cell && river.getWaterDensityAt(cell.gx, cell.gy) >= 0.6
            && river.isWaterAt(x, y, w, h) && !river.isMoatAt(x, y, w, h) && !river.isBridgeAt(x, y, w, h);
    };
    for (const c of this.corpses) {
        const previousAge = c.t;
        c.t += dt;
        if (c.keep === true || c.t < DEATH_ANIM) continue;

        if (c.drift === undefined) {
            c.drift = false;
            if (river && hasCurrent(c.x, c.y) && ++this.riverCorpseCount % RIVER_CORPSE_DRIFT_INTERVAL === 0
                && drifting < RIVER_CORPSE_DRIFT_LIMIT) {
                const driftIndex = this.riverCorpseCount / RIVER_CORPSE_DRIFT_INTERVAL - 1;
                const duration = RIVER_CORPSE_DRIFT_MIN_SEC + driftIndex % (RIVER_CORPSE_DRIFT_MAX_SEC - RIVER_CORPSE_DRIFT_MIN_SEC + 1);
                const stopAge = DEATH_ANIM + duration;
                // 局部方向贴合河弯，但始终取与全河流向一致的一端。
                const flow = getRiverCorpseFlow.call(this, river);
                let bestLength = 1;
                let bestAlignment = 0;
                for (const axis of RIVER_CORPSE_AXES) {
                    const dot = axis.x * flow.x + axis.y * flow.y;
                    const alignment = Math.abs(dot);
                    if (alignment < 0.5) continue;
                    const sign = Math.sign(dot);
                    const x = axis.x * sign, y = axis.y * sign;
                    if (flow.x > 0.15 && x < -0.05) continue;
                    if (!hasCurrent(c.x + x * 24, c.y + y * 24)) continue;
                    let length = 0;
                    for (const probeSide of [-1, 1]) {
                        for (let distance = 24; distance <= 720; distance += 48) {
                            if (!hasCurrent(c.x + probeSide * x * distance, c.y + probeSide * y * distance)) break;
                            length++;
                        }
                    }
                    if (length > bestLength || (length === bestLength && alignment > bestAlignment)) {
                        bestLength = length;
                        bestAlignment = alignment;
                        c.drift = { x, y, stopAge };
                    }
                }
            }
        }

        if (c.drift) {
            const { stopAge } = c.drift;
            const distance = Math.max(0, Math.min(c.t, stopAge) - Math.max(previousAge, DEATH_ANIM)) * RIVER_CORPSE_DRIFT_SPEED;
            const x = c.x + c.drift.x * distance, y = c.y + c.drift.y * distance;
            if (hasCurrent(x, y)) {
                c.x = x;
                c.y = y;
                if (c.t < stopAge) {
                    drifting++;
                    continue;
                }
            }
            c.drift = false;
        }

        if (baked < CORPSE_BAKE_PER_FRAME) {
            if (bakeCorpse.call(this, c)) { c.keep = true; baked++; }   // 烙成功才标记；DE meta 未就绪返回 false，下帧重试
        }
    }
    if (baked > 0) this.corpses = this.corpses.filter(c => c.keep !== true);
}

/** 把一具尸体的死亡末帧永久烙进地面图（留不留已由 takeCorpseSlot 裁定） */
function bakeCorpse(this: Scene13WarLayer, c: WarCorpse): boolean {
    this.lastBakeCorpseAt = performance.now();
    const g = this.groundCtx;
    if (!g) return false;
    const b = this.bank[c.key];
    if (!b) return false;
    const img = b.sets.die?.[c.f]?.[c.dir];
    if (!img) return false;
    const wt = WAR_TYPES[c.key];
    const dieN = b.frames.die ?? 8;
    const drawY = c.y - this.elevationLiftAt(c.x, c.y);
    const dm = b.dyn?.die?.[c.dir];
    // 🔴 DE 素材 meta 未就绪：延迟烙尸，等 dyn 到位再画，绝不走 S10DB 正方形 fallback 切出错位碎片
    if (!dm && b.isDE) return false;

    const inWater = this.isWaterAt(c.x, c.y);
    const srcW = dm ? dm.fw : b.fh;
    const srcH = dm ? dm.fh : b.fh;
    if (srcW <= 0 || srcH <= 0) return false;

    let pair = Scene13WarLayer.corpseBakeStampCache.get(img);
    if (!pair) {
        pair = [undefined, undefined];
        Scene13WarLayer.corpseBakeStampCache.set(img, pair);
    }
    const slotIdx = inWater ? 1 : 0;
    let stamp = pair[slotIdx];
    if (!stamp) {
        stamp = document.createElement('canvas');
        stamp.width = srcW;
        stamp.height = srcH;
        const sctx = stamp.getContext('2d')!;
        sctx.filter = inWater
            ? 'sepia(35%) hue-rotate(165deg) saturate(160%) brightness(62%) contrast(90%)'
            : 'brightness(80%) contrast(95%)';
        sctx.drawImage(img, (dieN - 1) * srcW, 0, srcW, srcH, 0, 0, srcW, srcH);
        pair[slotIdx] = stamp;
    }

    const gx = c.x - (this.worldCX - TAC_MAP_HALF_W);
    const gy = drawY - (this.worldCY - TAC_MAP_HALF_H);
    let dx: number, dy: number, dw: number, dh: number;
    if (dm) {
        // 🔴 AoE2 DE 动态帧框（2026-08-15 修复「尸体一个都留不下」）：
        //   这里与渲染循环同一套 hotspot 对齐 + 动态帧框。
        // 🔴 [2026-10-11 检查回滚] 尸体尺寸必须与兵模同一把尺子（UNIT_PX * sz / 64）。
        const s = UNIT_PX * (wt?.sz ?? 1) / 64;
        dx = gx - dm.hx * s;
        dy = gy - dm.hy * s;
        dw = dm.fw * s;
        dh = dm.fh * s;
    } else {
        // S10DB 正方形帧（原逻辑不变）
        const px = UNIT_PX * (wt?.sz ?? 1) * (b.fh / 64);
        dx = gx - px / 2;
        dy = gy - px * 0.9;
        dw = px;
        dh = px;
    }

    if (inWater) {
        // 🔴 [2026-10-15 主人令「尸体能做成在水下吗」] 水域尸体沉入水下：
        //   ① 先用 destination-out 擦除同位置旧尸体的重叠不透明度，防止密集叠死把水面叠成 100% 不透明；
        //   ② 再以水下蓝青滤镜 + 0.38 半透明烙入，让蓝色水体透出，视觉上呈沉入水底效果。
        g.save();
        g.globalCompositeOperation = 'destination-out';
        g.globalAlpha = 1.0;
        g.drawImage(stamp, 0, 0, srcW, srcH, dx, dy, dw, dh);
        g.globalCompositeOperation = 'source-over';
        g.globalAlpha = 0.38;
        g.drawImage(stamp, 0, 0, srcW, srcH, dx, dy, dw, dh);
        g.restore();
    } else {
        // [环境融入] 仅做轻微压暗。去除 sepia（战场底色因地貌多变），保持 100% 不透明
        g.drawImage(stamp, 0, 0, srcW, srcH, dx, dy, dw, dh);
        bakeCorpseShade.call(this, stamp, dx, dy, dw, dh);
    }
    this.groundHasContent = true;
    return true;
}

/** 同一具尸体再烙一份纯色低清剪影，见 Scene13BattleLook.drawCorpseShade */
function bakeCorpseShade(this: Scene13WarLayer, stamp: HTMLCanvasElement, dx: number, dy: number, dw: number, dh: number): void {
    if (!this.corpseShade) {
        this.corpseShade = document.createElement('canvas');
        this.corpseShade.width = Math.ceil(TAC_MAP_HALF_W * 2 * CORPSE_SHADE_SCALE);
        this.corpseShade.height = Math.ceil(TAC_MAP_HALF_H * 2 * CORPSE_SHADE_SCALE);
    }
    const g = this.corpseShade.getContext('2d');
    if (!g) return;
    g.save();
    g.scale(CORPSE_SHADE_SCALE, CORPSE_SHADE_SCALE);
    g.drawImage(stamp, dx, dy, dw, dh);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = CORPSE_SHADE_COLOR;
    g.fillRect(dx, dy, dw, dh);
    g.restore();
}
