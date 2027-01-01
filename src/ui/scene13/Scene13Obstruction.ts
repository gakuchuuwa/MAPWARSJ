/**
 * 障碍碰撞：把士兵推出树木、岩石、城墙、房屋的占地。
 *
 * [2026-12-24 主人令整理 Scene13WarLayer.ts] 从主文件原样搬出，逻辑一行未改；写法同 Scene13Render.ts：
 * resolveWorldObstructions 以 `this: Scene13WarLayer` 调用；ObstructionIndex 自带状态，不依赖战斗主类。
 */
import type { Scene13WarLayer } from '../Scene13WarLayer';
import { STUCK_IDLE_SEC } from './Scene13CombatMath';
import { TAC_TILE_H, TAC_TILE_W } from './Scene13GroundLayerGL';
import { WALL_PASS_TYPES } from './Scene13ProjectilesAndFx';
import { type DecorSprite, type WarMan, isNinja } from './Scene13Types';

const CELL = 192;
const LARGE_EXT = 2.5;
/** 墙在画面上是斜的（2:1），沿地图格的一条轴推出去，画面上就带了一截顺墙的位移：围门的兵被身后的人正面挤上墙，
 *  每秒顺着墙根滑二十来 px，滑出一百多 px 又绕回来（2026-12-30 主人报「走一点，又掉头反复」）。
 *  顺墙补 SQUARE_K 倍，推出的方向在画面上就正对墙面。陷得深的（出生压在墙里）照旧直推 */
const SQUARE_K = 0.6;
const WALL_SQUARE_MAX = 0.25;

/**
 * [性能 2026-11-23] 障碍物空间索引。实测攻城战「边界收口」每帧 4～8ms：每个兵对全场所有障碍物逐个算，最多四遍。
 * 一个障碍物只有在 |mapX| < limitX+0.15 且 |mapY| < limitY+0.15 时才会对这个兵产生任何作用（含标记接触），
 * 换成像素就是 |dx| < L×TILE_W 且 |dy| < L×TILE_H（L = 占地半径 + 兵身半径 + 0.15）。圈外的一律无作用 ⇒
 * 按格子分桶只取圈内候选，并按原数组下标升序交回，「最深穿透、并列取先出现者」的选法与逐个扫描完全相同。
 * 占地特别大的（或数值异常的）不进格子，每次都查。
 */
export class ObstructionIndex {
    private readonly cells = new Map<number, number[]>();
    private large: number[] = [];
    private maxExt = 0.58;
    private src: DecorSprite[] = [];
    private readonly hits: number[] = [];
    private readonly found: DecorSprite[] = [];

    rebuild(list: DecorSprite[]): void {
        this.cells.clear();
        this.large.length = 0;
        this.maxExt = 0.58;
        this.src = list;
        for (let i = 0; i < list.length; i++) {
            const o = list[i];
            // 城墙件按 0.58 算、其余按自身占地；这里取三者最大，谁是墙都不会算小
            const ext = Math.max(0.58, o.obstruction!.x, o.obstruction!.y);
            if (!(ext <= LARGE_EXT) || !Number.isFinite(o.x) || !Number.isFinite(o.y)) { this.large.push(i); continue; }
            if (ext > this.maxExt) this.maxExt = ext;
            const k = (Math.floor(o.x / CELL) + 32768) * 65536 + (Math.floor(o.y / CELL) + 32768);
            const arr = this.cells.get(k);
            if (arr) arr.push(i); else this.cells.set(k, [i]);
        }
    }

    near(px: number, py: number, unitTileRadius: number, list: DecorSprite[]): DecorSprite[] {
        if (list !== this.src) return list;   // 没建索引（或换了表）就照旧全查
        const L = this.maxExt + unitTileRadius + 0.15;
        const hx = L * TAC_TILE_W + 1, hy = L * TAC_TILE_H + 1;
        const idx = this.hits;
        idx.length = 0;
        const gx0 = Math.floor((px - hx) / CELL), gx1 = Math.floor((px + hx) / CELL);
        const gy0 = Math.floor((py - hy) / CELL), gy1 = Math.floor((py + hy) / CELL);
        if (!(gx1 - gx0 < 64 && gy1 - gy0 < 64)) return list;   // 坐标异常（NaN/无穷）时不冒险
        for (let gx = gx0; gx <= gx1; gx++) {
            for (let gy = gy0; gy <= gy1; gy++) {
                const arr = this.cells.get((gx + 32768) * 65536 + (gy + 32768));
                if (arr) for (let i = 0; i < arr.length; i++) idx.push(arr[i]);
            }
        }
        for (let i = 0; i < this.large.length; i++) idx.push(this.large[i]);
        idx.sort((a, b) => a - b);
        const out = this.found;
        out.length = idx.length;
        for (let i = 0; i < idx.length; i++) out[i] = list[idx[i]];
        return out;
    }
}

/** 这件挡路的是不是第 f 方自家的房屋 */
function isOwnBuilding(this: Scene13WarLayer, object: DecorSprite, f: number): boolean {
    return this.defBuildings.some((b) => b.sprite === object && b.f === f);
}

/**
 * 把单位推出 DE 地图对象的占地矩形。碰撞尺寸来自 DAT 的地图格口径，
 * 在 2:1 投影中先还原为地图坐标，沿较浅穿透轴推出，因而会沿树/岩石边缘滑行。
 */
export function resolveWorldObstructions(this: Scene13WarLayer, m: WarMan, activeObstructions: typeof this.decorSprites): void {
    if (isNinja(m.key)) return;   // 忍者：城墙、城门、栅栏、房屋一概不挡（占地只挂在这几样上）
    let px = m.x, py = m.y;
    const unitTileRadius = this.radiusOf(m.key) / 40;
    // 🔴 [2026-10-12] 占地按 DE 原生一格（96×48）换算：物件素材按原生像素画，原用旧网格 64×32 ⇒ 碰撞框只有画面的 2/3
    const TILE_W = TAC_TILE_W, TILE_H = TAC_TILE_H;
    this.ensureGateInfo();
    const isPanicked = this.unitHasPanic(m);
    // 被自家墙挡满 OWN_WALL_PASS_SEC（5 秒，见 step 里 ownWallStuckT 那段）：可穿自家的墙和房屋；敌方的墙不在此列，照旧要砍开（混乱中不穿）
    const ghost = !isPanicked && (m.wallGhostT ?? 0) > 0;
    // 每轮按「最大穿透深度」优先解算：当士兵沿共线相邻墙段（W1→W2）贴墙滑行时，
    // 先由正对的墙面（penX 较小但 min(penX,penY) 最大）把士兵推出墙外表面，此时已不再与 W2 重叠；
    // 避免先碰到 W2 的内部接缝侧边（penY 极小 < penX）而被沿墙面反向弹回，造成贴墙移动时在接缝处高频卡顿闪动。
    const hitCamp = this.campWalls.length > 0;
    for (let pass = 0; pass < 4; pass++) {
        let bestObj: (typeof activeObstructions)[number] | null = null;
        let bestDepth = 0;
        let bestMapX = 0, bestMapY = 0, bestLimitX = 0, bestLimitY = 0;
        for (const object of this.obstructionIndex.near(px, py, unitTileRadius, activeObstructions)) {
            if (!isPanicked && this.gateSpriteSet?.has(object) && (this.tournament ? this.wallBySprite?.get(object)?.f === m.f : m.f === 1)) continue;   // 🔴 [2026-10-12] 守方从自己城门进出（混乱中不可穿墙/门）；晋级赛各走各的要塞门
            if (!isPanicked && WALL_PASS_TYPES.has(m.key) && (this.wallBySprite?.has(object) || this.gateSpriteSet?.has(object))) continue;   // 🔴 [2026-10-13 主人令] 穿墙特种兵可以穿墙（混乱中不穿墙）
            const obstruction = object.obstruction!;
            const isWallObj = this.wallBySprite?.has(object);
            if (hitCamp && isWallObj && !isPanicked) {   // 营门同城门：自家人随便进出，敌人得砍开
                const w = this.wallBySprite!.get(object)!;
                if (w.campFence && w.key === 'STONE_GATE' && w.f === m.f) continue;
            }
            const dx = px - object.x, dy = py - object.y;
            const mapX = dx / TILE_W + dy / TILE_H;
            const mapY = dy / TILE_H - dx / TILE_W;
            const limitX = (isWallObj ? 0.58 : obstruction.x) + unitTileRadius;
            const limitY = (isWallObj ? 0.58 : obstruction.y) + unitTileRadius;
            if (ghost && (isWallObj ? this.wallBySprite!.get(object)!.f === m.f : isOwnBuilding.call(this, object, m.f))) {
                if (pass === 0 && Math.abs(mapX) < limitX && Math.abs(mapY) < limitY) m.wallGhostT = Math.max(m.wallGhostT!, 0.3);   // 还在墙件里：穿完再收
                continue;
            }
            if (pass === 0 && Math.abs(mapX) < limitX + 0.15 && Math.abs(mapY) < limitY + 0.15) {
                if (object.obstructionReleaseAfterSec !== undefined) object.obstructionTouched = true;
                // 单位已贴在墙/建筑碰撞边界（<= limit + 0.08）站桩攻击而不再产生穿透时，持续续期接触时间戳，防 0.35s / 1.5s 周期性断锁闪抖
                if (Math.abs(mapX) <= limitX + 0.08 && Math.abs(mapY) <= limitY + 0.08) {
                    const wbTouch = this.wallBySprite?.get(object);
                    if (wbTouch && wbTouch.f !== m.f && (m.blockedBy === wbTouch || m.foe === wbTouch)) {
                        m.blockedBy = wbTouch;
                        m.blockedAt = this.battleSec;
                    }
                    if (m.lastObsSprite === object || (m.foe && 'sprite' in m.foe && (m.foe.sprite === object || m.foe.extraSprites?.includes(object)))) {
                        m.lastObsSprite = object;
                        m.lastObsAt = this.battleSec;
                    }
                }
            }
            if (Math.abs(mapX) >= limitX || Math.abs(mapY) >= limitY) continue;
            const penX = limitX - Math.abs(mapX);
            const penY = limitY - Math.abs(mapY);
            const depth = Math.min(penX, penY);
            if (depth > bestDepth) {
                bestDepth = depth;
                bestObj = object;
                bestMapX = mapX;
                bestMapY = mapY;
                bestLimitX = limitX;
                bestLimitY = limitY;
            }
        }
        if (!bestObj) break;
        let mapX = bestMapX, mapY = bestMapY;
        const prevDx = m.prevX - bestObj.x, prevDy = m.prevY - bestObj.y;
        const prevMapX = prevDx / TILE_W + prevDy / TILE_H;
        const prevMapY = prevDy / TILE_H - prevDx / TILE_W;
        const penX = bestLimitX - Math.abs(mapX);
        const penY = bestLimitY - Math.abs(mapY);
        const stableSign = (m.zid & 1) ? 1 : -1;
        const signX = Math.abs(prevMapX) > 0.02 ? Math.sign(prevMapX) : (Math.abs(mapX) > 0.01 ? Math.sign(mapX) : stableSign);
        const signY = Math.abs(prevMapY) > 0.02 ? Math.sign(prevMapY) : (Math.abs(mapY) > 0.01 ? Math.sign(mapY) : stableSign);
        const wb = this.wallBySprite?.get(bestObj);
        const enteredFromX = Math.abs(prevMapX) >= bestLimitX - 0.05 && Math.abs(prevMapY) < bestLimitY - 0.05;
        const enteredFromY = Math.abs(prevMapY) >= bestLimitY - 0.05 && Math.abs(prevMapX) < bestLimitX - 0.05;
        if (enteredFromX || (!enteredFromY && penX < penY)) {
            const d = signX * bestLimitX - mapX;
            mapX += d;
            if (wb && Math.abs(d) < WALL_SQUARE_MAX) mapY += d * SQUARE_K;
        } else {
            const d = signY * bestLimitY - mapY;
            mapY += d;
            if (wb && Math.abs(d) < WALL_SQUARE_MAX) mapX += d * SQUARE_K;
        }
        if (wb && wb.f !== m.f) {
            m.blockedBy = wb;
            m.blockedAt = this.battleSec;
        } else if (wb || (m.stuckT > STUCK_IDLE_SEC && isOwnBuilding.call(this, bestObj, m.f))) {   // 自家房屋：正面顶死了才算，擦着边滑过去不算
            m.ownWallAt = this.battleSec;
        }
        // 「碰到什么」单独计时：blockedAt 只给敌方城墙/城门用（blockedWall 靠它判「墙还挡着」），碰树碰房不许刷新它
        m.lastObsSprite = bestObj;
        m.lastObsAt = this.battleSec;
        px = bestObj.x + (mapX - mapY) * (TILE_W / 2);
        py = bestObj.y + (mapX + mapY) * (TILE_H / 2);
    }
    // 营寨栅栏同城墙：敌兵被人群挤着也不许跨过还立着的栅栏
    for (const r of this.campRings) {
        if (r.f === m.f || WALL_PASS_TYPES.has(m.key)) continue;
        const inside = (x: number, y: number): boolean => { const [a, b] = this.tileAB(x, y); return a > r.a0 && a < r.a1 && b > r.b0 && b < r.b1; };
        if (inside(m.prevX, m.prevY) === inside(px, py)) continue;
        const mx = (px + m.prevX) / 2, my = (py + m.prevY) / 2;
        let open = false, shut = false;
        for (const w of this.campWalls) {
            if (w.f !== r.f) continue;
            for (const s of w.extraSprites ? [w.sprite, ...w.extraSprites] : [w.sprite]) {
                if ((mx - s.x) ** 2 + (my - s.y) ** 2 >= 82 * 82) continue;
                if (this.wallStanding(w)) shut = true; else open = true;
            }
        }
        if (shut && !open) {
            px = m.prevX;
            py = m.prevY;
            m.lastObsAt = this.battleSec;
            if (m.panicAng !== undefined) m.panicAng += Math.PI + (Math.random() - 0.5) * 0.6;
        }
    }
    // 有城墙时严禁混乱士兵（或被推挤的士兵）穿墙瞬移进出城内
    // 晋级赛：两座要塞各三圈，任一圈线被跨过都按同一套判（推挤把兵挤过墙件碰撞框中线时，碰撞会把他推到墙另一侧）
    if ((this.ringBox || this.tournament) && this.wallGates.length > 0) {
        let crossed: boolean;
        if (this.ringBox) {
            const r = this.ringBox;
            const [pa, pb] = this.tileAB(m.prevX, m.prevY);
            const [ca, cb] = this.tileAB(px, py);
            const prevIn = pa > r.a0 && pa < r.a1 && pb > r.b0 && pb < r.b1;
            const curIn = ca > r.a0 && ca < r.a1 && cb > r.b0 && cb < r.b1;
            crossed = prevIn !== curIn;
        } else {
            crossed = this.tournamentRingOf(0, m.prevX, m.prevY) !== this.tournamentRingOf(0, px, py)
                || this.tournamentRingOf(1, m.prevX, m.prevY) !== this.tournamentRingOf(1, px, py);
        }
        if (crossed) {
            let blockedCross = false;
            if (isPanicked) {
                blockedCross = this.wallGates.some((w) => this.wallStanding(w));
            } else if (!WALL_PASS_TYPES.has(m.key)) {
                // 🔴 [2026-11-04 主人报「守军攻击的时候，会卡在城门」] 原判据：跨墙线时离**任何**立着的墙段 < 95px 就弹回。
                //    城门碰撞体沿门线只跨 ±80px，紧挨的墙段离门中心约 107px ⇒ 守军偏离门中线 30px 左右就离墙段 < 95px，
                //    被当成「穿墙」弹回，只剩正中一条缝过得去 ⇒ 全挤在门口。
                //    改为：看跨线处**离哪一件最近**——最近的是本方城门（守方能过）就放行；最近的是墙段且 < 95px 才挡。
                // 🔴 [2026-11-07 主人报「战术模式，险要攻城战中，防守军有的士兵会被卡在城门」]
                //    上一版只把「**还立着**的墙/门」放进候选：门一破就不再是候选，可破门口离两侧仍立着的墙只有 86~90px
                //    （险要的墙件间距约 107px，碰撞点沿门线只跨 ±72px）⇒ 破门口也被判成「穿墙」，整帧退回 prev。
                //    实测（探针 scratch/_probe_gate_stuck.mjs，居庸关破门后反攻）：113 个守军各被退回上千次、累计 6.3 万帧回弹，
                //    每帧「推出去 → 弹回来」，人全部堆在破门口不动 —— 就是主人看到的「卡在城门」。
                //    现改为：候选放进**所有**墙/门（塌的也算），最后看离得最近的那一件**还立着没有**：
                //      · 最近的是已破的门 / 已塌的墙段（都是洞）⇒ 放行（走洞不是穿墙）；
                //      · 最近的是还立着的墙段 ⇒ 照旧挡；
                //      · 最近的是还立着的城门 ⇒ 只有守方能过（攻方照旧挡）。
                const mx = (px + m.prevX) / 2, my = (py + m.prevY) / 2;
                const PASS_R2 = 82 * 82;
                let onOpenPass = false;
                let nearStandingWall = false;
                for (const w of this.wallGates) {
                    const standing = this.wallStanding(w);
                    const isPassable = !standing || (w.key === 'STONE_GATE' && (this.tournament ? w.f === m.f : m.f === 1))
                        || (ghost && w.f === m.f);
                    const pts = w.extraSprites ? [w.sprite, ...w.extraSprites] : [w.sprite];
                    for (const s of pts) {
                        const d2 = (mx - s.x) ** 2 + (my - s.y) ** 2;
                        if (d2 < PASS_R2) {
                            if (isPassable) { onOpenPass = true; break; }
                            nearStandingWall = true;
                        }
                    }
                    if (onOpenPass) break;
                }
                blockedCross = !onOpenPass && nearStandingWall;
                // 🔴 [2026-11-04 主人报「守军刷新出来会刷到墙里，不动的时候一直在闪」] 上一帧本就嵌在墙件碰撞框里的守军
                //    （出生点压在墙上），被推出墙时可能跨过墙线 ⇒ 若照样弹回，就每帧「推出→弹回」卡在墙里闪。这种情况放行。
                if (blockedCross && (m.f === 1 || this.tournament)) {
                    for (const object of activeObstructions) {
                        if (!this.wallBySprite?.has(object)) continue;
                        if (this.tournament && this.wallBySprite.get(object)!.f !== m.f) continue;   // 晋级赛只放行嵌在自家墙里的兵
                        const ob = object.obstruction!;
                        const dx = m.prevX - object.x, dy = m.prevY - object.y;
                        if (Math.abs(dx / TILE_W + dy / TILE_H) < ob.x + unitTileRadius && Math.abs(dy / TILE_H - dx / TILE_W) < ob.y + unitTileRadius) {
                            blockedCross = false;
                            break;
                        }
                    }
                }
            }
            if (blockedCross) {
                const hitOwnRing = this.tournament
                    ? this.tournamentRingOf(m.f as 0 | 1, m.prevX, m.prevY) !== this.tournamentRingOf(m.f as 0 | 1, px, py)
                    : m.f === 1;
                px = m.prevX;
                py = m.prevY;
                m.lastObsAt = this.battleSec;
                if (hitOwnRing) m.ownWallAt = this.battleSec;
                if (m.panicAng !== undefined) {
                    m.panicAng += Math.PI + (Math.random() - 0.5) * 0.6;
                }
            }
        }
    }
    m.x = px;
    m.y = py;
}
