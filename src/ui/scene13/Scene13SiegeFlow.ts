/**
 * 攻城战流场：把战场切成小格，墙、门、房屋算障碍，算出每格到目的地要走几步；兵顺着步数递减的方向走，自然绕缺口、走城门。
 * 三种图：攻方进城（到中心建筑）、守方出城（每座城门一张）、守方出城总图（最近的出口，缺口也算）。
 * 战斗主类只管「谁该走哪张图」；格子换算、搜路、缓存都在这里。障碍件数没变就不重算，换场要调 reset()。
 * 小格坐标与 resolveWorldObstructions 同一套：a = x/TW + y/TH，b = y/TH − x/TW（以画布中心为原点），每个地块切 FLOW_SUB×FLOW_SUB 格。
 * 自检：npx tsx tools/check-siege-flow.mts
 */
import { FLOW_SUB as S } from './Scene13CombatMath';
import { TAC_MAP_HALF_H, TAC_MAP_HALF_W, TAC_TILE_H as TH, TAC_TILE_W as TW } from './Scene13GroundLayerGL';
import type { DecorSprite, WarBuilding } from './Scene13Types';

const R = (Math.ceil(TAC_MAP_HALF_W / TW + TAC_MAP_HALF_H / TH) + 2) * S;
const N = 2 * R + 1;
/** 走不通的格子记这个步数 */
const BLOCKED = 32767;

/** 一张流场：每格到目的地的步数 */
export type FlowField = Int16Array;
type Point = { x: number; y: number };
/** 画布中心的世界坐标（战斗主类本身就符合） */
export interface FlowOrigin { readonly worldCX: number; readonly worldCY: number }
/** 搜路要看的战场物件（战斗主类本身就符合） */
export interface FlowScene extends FlowOrigin {
    readonly decorSprites: readonly DecorSprite[];
    readonly wallBySprite: ReadonlyMap<DecorSprite, WarBuilding> | null;
    readonly gateSpriteSet: ReadonlySet<DecorSprite> | null;
}

const cellA = (o: FlowOrigin, x: number, y: number): number => Math.round(((x - o.worldCX) / TW + (y - o.worldCY) / TH) * S) + R;
const cellB = (o: FlowOrigin, x: number, y: number): number => Math.round(((y - o.worldCY) / TH - (x - o.worldCX) / TW) * S) + R;
const cellPoint = (o: FlowOrigin, a: number, b: number): Point => {
    const wa = (a - R) / S, wb = (b - R) / S;
    return { x: o.worldCX + (wa - wb) * (TW / 2), y: o.worldCY + (wa + wb) * (TH / 2) };
};

/** 这件东西现在还挡不挡路 */
const blocks = (sp: DecorSprite): boolean => !!sp.obstruction && !sp.obstructionDisabled && !sp.destroyed;

/** 哪些小格走不通；skip＝不算障碍的（自己能穿的城门、目的地本身） */
function blockedCells(o: FlowScene, skip: (sp: DecorSprite) => boolean): Uint8Array {
    const blocked = new Uint8Array(N * N);
    for (const sp of o.decorSprites) {
        const wallPart = o.wallBySprite?.get(sp);
        if (!blocks(sp) || skip(sp) || (wallPart?.campFence && wallPart.key === 'STONE_GATE')) continue;   // 营门算路：自家人进出，敌人到门前砍开
        const ob = sp.obstruction!, dx = sp.x - o.worldCX, dy = sp.y - o.worldCY;
        const ca = (dx / TW + dy / TH) * S, cb = (dy / TH - dx / TW) * S;
        const wall = !!wallPart;
        const ox = (wall ? 0.70 : ob.x + 0.25) * S, oy = (wall ? 0.70 : ob.y + 0.25) * S;   // 墙件用 0.70 格（相邻 1 格墙严封，险要双层墙 2 格夹道留出 3 小格通道）
        for (let a = Math.floor(ca - ox); a <= Math.ceil(ca + ox); a++) {
            for (let b = Math.floor(cb - oy); b <= Math.ceil(cb + oy); b++) {
                if (Math.abs(a - ca) >= ox || Math.abs(b - cb) >= oy) continue;
                if (a < -R || a > R || b < -R || b > R) continue;
                blocked[(a + R) * N + (b + R)] = 1;
            }
        }
    }
    return blocked;
}

/** 搜路排队用的数组，每张图共用一份（约 1MB，用到才建） */
let queue: Int32Array | null = null;

/** 从 seeds 这些格往外一圈圈数步数；只在 [a0,a1]×[b0,b1] 里搜 */
function flood(blocked: Uint8Array, seeds: readonly number[], a0 = 0, a1 = N - 1, b0 = 0, b1 = N - 1): FlowField {
    const q = queue ??= new Int32Array(N * N);
    const dist = new Int16Array(N * N).fill(BLOCKED);
    let qh = 0, qt = 0;
    for (const n of seeds) { dist[n] = 0; q[qt++] = n; }
    while (qh < qt) {
        const c = q[qh++];
        const ca = (c / N) | 0, cb = c % N;
        const nd = dist[c] + 1;
        for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) {
            if (!da && !db) continue;
            const a2 = ca + da, b2 = cb + db;
            if (a2 < a0 || a2 > a1 || b2 < b0 || b2 > b1) continue;
            const n = a2 * N + b2;
            if (blocked[n] || dist[n] <= nd) continue;
            if (da && db && (blocked[(ca + da) * N + cb] || blocked[ca * N + cb + db])) continue;   // 斜穿墙角不行
            dist[n] = nd; q[qt++] = n;
        }
    }
    return dist;
}

/** 某点的步数，取周围 reach 圈里最小的（贴墙站的兵脚下是膨胀障碍格）；不通 = Infinity */
export function stepsAt(o: FlowOrigin, field: FlowField, x: number, y: number, reach = 2): number {
    const a = cellA(o, x, y), b = cellB(o, x, y);
    let best = BLOCKED;
    for (let da = -reach; da <= reach; da++) for (let db = -reach; db <= reach; db++) {
        const a2 = a + da, b2 = b + db;
        if (a2 < 0 || a2 >= N || b2 < 0 || b2 >= N) continue;
        const v = field[a2 * N + b2];
        if (v < best) best = v;
    }
    return best >= BLOCKED ? Infinity : best;
}

/** 同 stepsAt，但脚下那格走得通就只认脚下；出了战场 = Infinity */
export function distAt(o: FlowOrigin, field: FlowField, x: number, y: number, escape = 0): number {
    const a = cellA(o, x, y), b = cellB(o, x, y);
    if (a < 0 || a >= N || b < 0 || b >= N) return Infinity;
    const d = field[a * N + b];
    if (d < BLOCKED) return d;
    return escape > 0 ? stepsAt(o, field, x, y, escape) : Infinity;
}

/** 顺着流场一路走到终点（步数 0 处），返回终点世界坐标；不通 = null */
export function endpoint(o: FlowOrigin, field: FlowField, x: number, y: number): Point | null {
    let a = cellA(o, x, y), b = cellB(o, x, y);
    if (a < 1 || a >= N - 1 || b < 1 || b >= N - 1) return null;
    for (let i = 0; i < 800; i++) {
        const cur = field[a * N + b];
        if (cur === 0) break;
        let bd = cur, ba = a, bb = b;
        for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) {
            if (!da && !db) continue;
            const a2 = a + da, b2 = b + db;
            if (a2 < 0 || a2 >= N || b2 < 0 || b2 >= N) continue;
            const d = field[a2 * N + b2];
            if (d < bd) { bd = d; ba = a2; bb = b2; }
        }
        if (bd >= cur) { if (cur >= BLOCKED) return null; break; }
        a = ba; b = bb;
    }
    return cellPoint(o, a, b);
}

/** 从 (x,y) 直线走到小格 (a,b)，中途会不会压到走不通的格子；起步时脚下那一段膨胀带不算 */
function straight(o: FlowOrigin, f: FlowField, x: number, y: number, a: number, b: number): boolean {
    const fa = ((x - o.worldCX) / TW + (y - o.worldCY) / TH) * S + R, fb = ((y - o.worldCY) / TH - (x - o.worldCX) / TW) * S + R;
    const n = Math.ceil(Math.max(Math.abs(a - fa), Math.abs(b - fb)) * 2);
    let left = false;
    for (let i = 0; i < n; i++) {
        const free = f[Math.round(fa + (a - fa) * i / n) * N + Math.round(fb + (b - fb) * i / n)] < BLOCKED;
        if (free) left = true; else if (left) return false;
    }
    return true;
}

/** 沿流场往前看 look 格（看到直线会切过墙角、房角为止，免得在门边斜着顶墙），返回该走向的世界坐标；离终点只剩 stop 步以内 / 无路 = null */
export function waypoint(o: FlowOrigin, f: FlowField, x: number, y: number, stop: number, look: number, escape: number): Point | null {
    let a = cellA(o, x, y), b = cellB(o, x, y);
    if (a < 1 || a >= N - 1 || b < 1 || b >= N - 1) return null;
    const cur = (): number => f[a * N + b];
    const best = (): [number, number, number] => {
        let bd = cur(), ba = a, bb = b;
        for (let da = -1; da <= 1; da++) for (let db = -1; db <= 1; db++) {
            if (!da && !db) continue;
            const d = f[(a + da) * N + (b + db)];
            if (d < bd) { bd = d; ba = a + da; bb = b + db; }
        }
        return [bd, ba, bb];
    };
    if (cur() >= BLOCKED) {   // 站在被膨胀的障碍格里：先挪到相邻可走格
        const [bd, ba, bb] = best();
        if (bd < BLOCKED) { a = ba; b = bb; }
        else {
            // 🔴 [2026-10-14] 贴墙站着的兵（离墙中心正好「墙厚＋半径」）脚下与紧邻一圈都在膨胀带里 ⇒ 往外 escape 圈找最近的可走格
            //    （实测险要卡住的守军 6/8 就是这样：退回直线走门 → 又顶回墙上）。escape 只给到 1 地块，够不着墙另一侧
            let e2 = Infinity, ea = -1, eb = -1;
            for (let da = -escape; da <= escape; da++) for (let db = -escape; db <= escape; db++) {
                const a2 = a + da, b2 = b + db;
                if (a2 < 0 || a2 >= N || b2 < 0 || b2 >= N || f[a2 * N + b2] >= BLOCKED) continue;
                const q = da * da + db * db;
                if (q < e2 || (q === e2 && f[a2 * N + b2] < f[ea * N + eb])) { e2 = q; ea = a2; eb = b2; }
            }
            if (ea < 0) return null;
            a = ea; b = eb;
        }
    }
    if (cur() <= stop) return null;   // 已到终点附近，交还正常索敌
    const minStop = Math.max(0, stop);
    for (let i = 0; i < look; i++) {
        const [bd, ba, bb] = best();
        if (bd >= cur() || (i > 0 && !straight(o, f, x, y, ba, bb))) break;
        a = ba; b = bb;
        if (bd <= minStop) break;
    }
    const p = cellPoint(o, a, b);
    // 若推算出的流场点就在自己脚下（< 18px），直接交还真实目标，避免绕脚下点每帧 180° 翻转
    if ((p.x - x) * (p.x - x) + (p.y - y) * (p.y - y) < 18 * 18) return null;
    return p;
}

export class Scene13SiegeFlow {
    /** 攻方进城：到中心建筑；塌了仍通到那里；null = 本场没有 */
    toCenter: FlowField | null = null;
    /** 🔴 [2026-10-14] 守方出城：每座城门一张，终点在门外（城门对守方不算障碍） */
    toGate: Map<WarBuilding, FlowField> | null = null;
    /** 🔴 [2026-10-20 主人令「守军破墙后仍绕城门」] 守方出城总图：城墙圈外所有可走格都是终点（城门、缺口都算出口） */
    toExit: FlowField | null = null;

    private centerSig = -1;
    private centerGoal: WarBuilding | null = null;
    private direct: FlowField | null = null;
    private viaGate: FlowField | null = null;
    private gateSig = -1;

    /** 换场 / 重摆地物 */
    reset(): void {
        this.toCenter = this.toExit = this.direct = this.viaGate = this.centerGoal = null;
        this.toGate = null;
        this.centerSig = this.gateSig = -1;
    }

    /** 还挡路的障碍件数：墙、门塌一处就变，拿来判断要不要重算 */
    private static signature(o: FlowScene): number {
        let sig = 0;
        for (const sp of o.decorSprites) if (blocks(sp)) sig++;
        return sig;
    }

    /**
     * 重算攻方进城图。stranded(图)＝攻方是不是一个都走不到：
     * 🔴 [2026-10-15 主人报「攻方打破城门后，不往里面走。都拥挤在城墙这里」] 险要有内外两圈：外圈破了、内圈门墙还全立着
     *    ⇒ 城外到中心建筑无路，兵直线奔中心、顶在外圈墙上。这时把还立着的城门当「可通行」再算一遍：
     *    兵从缺口进外圈、走到内圈门前，被门挡住就打门（见 search 攻方士兵段）。
     * 🔴 [2026-10-20 主人令「攻方流场每秒重算」] 障碍件数与中心建筑都没变就用上次的；「门当可通行」那张同样缓存，障碍一变一起作废。
     */
    rebuildToCenter(o: FlowScene, goal: WarBuilding, stranded: (field: FlowField) => boolean): void {
        const search = (gateOpen: boolean): FlowField => {
            const blocked = blockedCells(o, (sp) => sp === goal.sprite || (gateOpen && !!o.gateSpriteSet?.has(sp)));
            const ga = cellA(o, goal.x, goal.y), gb = cellB(o, goal.x, goal.y);
            for (let a = ga - 4 * S; a <= ga + 4 * S; a++) for (let b = gb - 4 * S; b <= gb + 4 * S; b++) {
                if (a >= 0 && a < N && b >= 0 && b < N) blocked[a * N + b] = 0;   // 目标周围留空，才搜得出来
            }
            return flood(blocked, [ga * N + gb]);
        };
        const sig = Scene13SiegeFlow.signature(o);
        if (sig !== this.centerSig || goal !== this.centerGoal || !this.direct) {
            this.centerSig = sig;
            this.centerGoal = goal;
            this.direct = search(false);
            this.viaGate = null;
        }
        this.toCenter = stranded(this.direct) ? (this.viaGate ??= search(true)) : this.direct;
    }

    /**
     * 重算守方出城图（障碍没变就不动）。outside(门)＝这座门外的终点。
     * 🔴 [2026-10-14 主人报「守军有的会走城门，有的会拥挤在城角」→「全改」] 守方出城原是直线走向门外那一点，门不在直线上就顶墙，
     *    城内约 45~90 个近战守军贴着墙堆着不动；去哪座门照旧（gateExit 选门），只把「直线走过去」换成沿流场绕过去。
     */
    rebuildGates(o: FlowScene, ring: { a0: number; a1: number; b0: number; b1: number }, gates: readonly WarBuilding[], outside: (g: WarBuilding) => Point): void {
        const sig = Scene13SiegeFlow.signature(o);
        if (this.toGate && sig === this.gateSig) return;
        this.gateSig = sig;
        const blocked = blockedCells(o, (sp) => !!o.gateSpriteSet?.has(sp));
        // 只在城墙外圈 ±6 地块内搜（守军只在城里用这张图）：实测险要 8 门全图搜一次 44ms，墙一塌就卡一帧
        const a0 = Math.max(0, Math.floor((ring.a0 - 6) * S) + R), a1 = Math.min(N - 1, Math.ceil((ring.a1 + 6) * S) + R);
        const b0 = Math.max(0, Math.floor((ring.b0 - 6) * S) + R), b1 = Math.min(N - 1, Math.ceil((ring.b1 + 6) * S) + R);
        const toGate = new Map<WarBuilding, FlowField>();
        for (const g of gates) {
            const p = outside(g), ga = cellA(o, p.x, p.y), gb = cellB(o, p.x, p.y);
            const seeds: number[] = [];
            for (let a = Math.max(0, ga - S); a <= Math.min(N - 1, ga + S); a++) for (let b = Math.max(0, gb - S); b <= Math.min(N - 1, gb + S); b++) {
                if (!blocked[a * N + b]) seeds.push(a * N + b);
            }
            toGate.set(g, flood(blocked, seeds, a0, a1, b0, b1));
        }
        this.toGate = toGate;
        // 总图：终点 = 城墙圈外 1 地块以外的所有可走格；只在有缺口时由 gateExit 拿来和走城门比路程
        const seeds: number[] = [];
        for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) {
            const ta = (a - R) / S, tb = (b - R) / S;
            if (ta > ring.a0 - 1 && ta < ring.a1 + 1 && tb > ring.b0 - 1 && tb < ring.b1 + 1) continue;
            if (!blocked[a * N + b]) seeds.push(a * N + b);
        }
        this.toExit = flood(blocked, seeds, a0, a1, b0, b1);
    }
}
