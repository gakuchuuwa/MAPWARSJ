/**
 * 战场持久地面留痕（BattleScarGround）：火炮/爆破/焚毁建筑留下的焦土坑斑，以及落地脱靶斜插泥土的残箭。
 *
 * 与 Scene13CorpseGround 同样的按需分块画布设计：
 *   · 画一次就烙进所在分块，平时每帧只把视口里看得见的 1～4 块贴回主画布，几乎不占每帧绘制时间；
 *   · 位于地面道路贴花之上、躺地尸体与活人之下；
 *   · 落地只管画上去，绝不为一支箭重画整块；每块隔几秒翻新一次，到期的、超出上限的在那时离场；
 *   · 🔴 [2026-12-27 主人「地上的弓箭是突然没的吗？为什么不改为渐隐？」] 离场一律渐隐：同一刻从本块擦掉、
 *     原样挪到一张离场画布上，逐帧降透明度到零，不许直接除名；收场 clear() 立即将画布宽高置零归还显存。
 */
import { GameConfig } from '../../config/GameConfig';

const CELL = 624;
const PAD = 96;
const SIZE = CELL + PAD * 2;
/** 残箭插在地上的时长（场景秒）：一半久留，另一半只留一小会儿，免得万箭齐发把地面涂满；到时再渐隐 */
const ARROW_KEEP_SEC = 110 * GameConfig.COMBAT.SCENE13_TIME_SCALE;
const ARROW_BRIEF_SEC = 10 * GameConfig.COMBAT.SCENE13_TIME_SCALE;
/** 焦土从落下起慢慢变淡，到这个时长淡尽（场景秒） */
const SCORCH_FADE_SEC = 210 * GameConfig.COMBAT.SCENE13_TIME_SCALE;
const REFRESH_SEC = 5 * GameConfig.COMBAT.SCENE13_TIME_SCALE;
/** 离场渐隐时长（场景秒）。必须短于 REFRESH_SEC：下次翻新前这一批已淡尽，每块最多一张离场画布 */
const LEAVE_SEC = 4.5 * GameConfig.COMBAT.SCENE13_TIME_SCALE;
/** 每块久留残箭的上限 */
const MAX_ARROWS_PER_CELL = 240;
const MAX_SCORCHES_PER_CELL = 64;

export type ScorchKind = 'fire' | 'crater';

interface ScarArrow {
    x: number;
    y: number;
    angle: number;
    fire: boolean;
    born: number;
    /** 插在地上多久后开始渐隐（场景秒） */
    keep: number;
}

interface ScarScorch {
    x: number;
    y: number;
    r: number;
    kind: ScorchKind;
    seed: number;
    born: number;
}

interface ScarCell {
    left: number;
    top: number;
    ctx: CanvasRenderingContext2D | null;
    scorches: ScarScorch[];
    arrows: ScarArrow[];
    at: number;
    /** 正在渐隐离场的那一批（已从 ctx 上擦掉），since 为开始渐隐的时刻 */
    leaving: { ctx: CanvasRenderingContext2D; since: number } | null;
}

let fireScorchStamp: HTMLCanvasElement | null = null;
let craterScorchStamp: HTMLCanvasElement | null = null;

function buildScorchStamp(kind: ScorchKind): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g = cv.getContext('2d');
    if (!g) return null;
    const core = kind === 'fire' ? '20,16,13' : '56,43,29';
    const rim = kind === 'fire' ? '52,38,25' : '82,65,45';
    const lobes = [
        [64, 64, 46, 0.50],
        [46, 60, 30, 0.32],
        [82, 67, 31, 0.30],
        [60, 49, 27, 0.28],
        [68, 79, 26, 0.26],
        [37, 72, 18, 0.20],
        [91, 55, 19, 0.20],
    ] as const;
    for (const [x, y, r, a] of lobes) {
        const grad = g.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, `rgba(${core},${a})`);
        grad.addColorStop(0.55, `rgba(${rim},${(a * 0.52).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${rim},0)`);
        g.fillStyle = grad;
        g.fillRect(0, 0, 128, 128);
    }
    return cv;
}

function makeSheet(): CanvasRenderingContext2D | null {
    if (typeof document === 'undefined') return null;
    const cv = document.createElement('canvas');
    cv.width = cv.height = SIZE;
    return cv.getContext('2d');
}

export class BattleScarGround {
    clock = 0;
    private readonly cells = new Map<string, ScarCell>();
    private arrowSampleSeq = 0;

    clear(): void {
        this.clock = 0;
        this.arrowSampleSeq = 0;
        for (const c of this.cells.values()) this.free(c);
        this.cells.clear();
    }

    get scorchCount(): number {
        let n = 0;
        for (const c of this.cells.values()) n += c.scorches.length;
        return n;
    }

    get arrowCount(): number {
        let n = 0;
        for (const c of this.cells.values()) n += c.arrows.length;
        return n;
    }

    private ensureCell(gx: number, gy: number): ScarCell {
        const col = Math.floor(gx / CELL), row = Math.floor(gy / CELL);
        const key = `${col},${row}`;
        let cell = this.cells.get(key);
        if (!cell) {
            cell = { left: col * CELL - PAD, top: row * CELL - PAD, ctx: makeSheet(), scorches: [], arrows: [], at: this.clock, leaving: null };
            this.cells.set(key, cell);
        }
        return cell;
    }

    /** 记录一处焦土或巨石泥坑（gx, gy 为相对战场左上角的地面坐标） */
    addScorch(gx: number, gy: number, radius: number, kind: ScorchKind = 'fire', seed = gx * 7 + gy * 13): void {
        if (!Number.isFinite(gx) || !Number.isFinite(gy) || radius <= 2) return;
        const cell = this.ensureCell(gx, gy);
        // 极近距离已有一块同级焦土时直接跳过，避免同点连环炮叠成死黑块
        for (let i = cell.scorches.length - 1; i >= Math.max(0, cell.scorches.length - 12); i--) {
            const o = cell.scorches[i];
            if ((o.x - gx) ** 2 + ((o.y - gy) * 1.6) ** 2 < (radius * 0.45) ** 2 && o.r >= radius * 0.85) return;
        }
        const s: ScarScorch = { x: gx, y: gy, r: radius, kind, seed, born: this.clock };
        cell.scorches.push(s);
        if (cell.ctx) this.paintScorch(cell.ctx, cell, s, 1);
    }

    /**
     * 记录一支落地的箭矢/标枪（gx, gy 为相对战场左上角的地面坐标）。
     * 每一支都插在地上：隔一支久留一支，另一支只留一小会儿就渐隐；火箭一律久留。
     */
    addArrow(gx: number, gy: number, angle: number, fire = false): void {
        if (!Number.isFinite(gx) || !Number.isFinite(gy)) return;
        const brief = (++this.arrowSampleSeq & 1) === 1 && !fire;
        const cell = this.ensureCell(gx, gy);
        // 火箭落点顺带在泥草上熏出一小点微焦印
        if (fire && (this.arrowSampleSeq % 3 === 0)) {
            this.addScorch(gx, gy, 14, 'fire', gx * 11 + gy * 5);
        }
        const a: ScarArrow = { x: gx, y: gy, angle, fire, born: this.clock, keep: brief ? ARROW_BRIEF_SEC : ARROW_KEEP_SEC };
        cell.arrows.push(a);
        if (cell.ctx) this.paintArrow(cell.ctx, cell, a);
    }

    step(dt: number): void {
        this.clock += dt;
        let oldestKey = '';
        let oldestAt = this.clock - REFRESH_SEC;
        for (const [k, c] of this.cells) {
            if (c.at <= oldestAt) { oldestAt = c.at; oldestKey = k; }
        }
        for (const c of this.cells.values()) {
            if (c.leaving && this.clock - c.leaving.since >= LEAVE_SEC) this.dropLeaving(c);
        }
        if (!oldestKey) return;
        const cell = this.cells.get(oldestKey);
        if (!cell) return;
        cell.at = this.clock;
        this.dropLeaving(cell);
        const goneScorches: ScarScorch[] = [];
        const goneArrows: ScarArrow[] = [];
        cell.scorches = cell.scorches.filter((s) => this.clock - s.born < SCORCH_FADE_SEC);   // 到期时本就淡尽
        if (cell.scorches.length > MAX_SCORCHES_PER_CELL) {
            goneScorches.push(...cell.scorches.splice(0, cell.scorches.length - MAX_SCORCHES_PER_CELL));
        }
        // 上限只管久留的（最旧的先离场）；短留的十来秒自己就走
        let over = -MAX_ARROWS_PER_CELL;
        for (const a of cell.arrows) if (a.keep === ARROW_KEEP_SEC) over++;
        cell.arrows = cell.arrows.filter((a) => {
            const squeezed = a.keep === ARROW_KEEP_SEC && over-- > 0;
            if (!squeezed && this.clock - a.born < a.keep) return true;
            goneArrows.push(a);
            return false;
        });
        if (cell.ctx && (goneScorches.length || goneArrows.length)) {
            const g = makeSheet();
            if (g) {
                for (const s of goneScorches) this.paintScorch(g, cell, s, this.scorchAlpha(s));
                for (const a of goneArrows) this.paintArrow(g, cell, a);
                cell.leaving = { ctx: g, since: this.clock };
            }
        }
        if (!cell.scorches.length && !cell.arrows.length && !cell.leaving) {
            this.free(cell);
            this.cells.delete(oldestKey);
            return;
        }
        // 残箭在场时不变样：没有焦土、也没有离场的，这块不用重画
        if (cell.scorches.length || goneArrows.length || goneScorches.length) this.redrawCell(cell);
    }

    draw(
        ctx: CanvasRenderingContext2D,
        left: number,
        top: number,
        view: { minX: number; maxX: number; minY: number; maxY: number },
        strength: number,
    ): void {
        if (strength <= 0.01 || !this.cells.size) return;
        ctx.save();
        const base = Math.min(1, strength);
        for (const cell of this.cells.values()) {
            if (!cell.ctx) continue;
            const x = left + cell.left, y = top + cell.top;
            if (x > view.maxX || y > view.maxY || x + SIZE < view.minX || y + SIZE < view.minY) continue;
            ctx.globalAlpha = base;
            ctx.drawImage(cell.ctx.canvas, x, y);
            if (!cell.leaving) continue;
            const u = Math.min(1, (this.clock - cell.leaving.since) / LEAVE_SEC);
            if (u >= 1) continue;
            ctx.globalAlpha = base * (1 - u * u * (3 - 2 * u));
            ctx.drawImage(cell.leaving.ctx.canvas, x, y);
        }
        ctx.restore();
    }

    private redrawCell(cell: ScarCell): void {
        const g = cell.ctx;
        if (!g) return;
        g.clearRect(0, 0, SIZE, SIZE);
        for (const s of cell.scorches) this.paintScorch(g, cell, s, this.scorchAlpha(s));
        for (const a of cell.arrows) this.paintArrow(g, cell, a);
    }

    private scorchAlpha(s: ScarScorch): number {
        const u = Math.min(1, Math.max(0, (this.clock - s.born) / SCORCH_FADE_SEC));
        return 1 - u * u;
    }

    private paintScorch(g: CanvasRenderingContext2D, cell: ScarCell, s: ScarScorch, alpha: number): void {
        if (alpha <= 0.02) return;
        const stamp = s.kind === 'fire'
            ? (fireScorchStamp ??= buildScorchStamp('fire'))
            : (craterScorchStamp ??= buildScorchStamp('crater'));
        if (!stamp) return;
        const lx = s.x - cell.left, ly = s.y - cell.top;
        const rx = s.r, ry = s.r * 0.54;
        g.save();
        g.globalAlpha = alpha;
        g.translate(lx, ly);
        g.scale(1, 0.54);
        g.rotate((s.seed % 628) * 0.01);
        g.drawImage(stamp, -rx, -rx, rx * 2, rx * 2);
        g.restore();
        // 周围零星炭屑小点
        if (s.kind === 'fire' && s.r >= 20) {
            g.save();
            g.fillStyle = `rgba(24,20,17,${(0.35 * alpha).toFixed(3)})`;
            for (let i = 0; i < 4; i++) {
                const ang = s.seed * 1.7 + i * 1.57;
                const d = s.r * (0.55 + ((i * 37 + Math.abs(Math.round(s.seed))) % 10) * 0.035);
                g.fillRect(lx + Math.cos(ang) * d, ly + Math.sin(ang) * ry * (d / s.r), 2, 1.5);
            }
            g.restore();
        }
    }

    private paintArrow(g: CanvasRenderingContext2D, cell: ScarCell, a: ScarArrow): void {
        const lx = a.x - cell.left, ly = a.y - cell.top;
        // 箭尖扎入土中，露出尾端约 12px（略带入土仰角压短水平投影）
        const shaftLen = 11.5;
        const bx = -Math.cos(a.angle) * shaftLen;
        const by = -Math.sin(a.angle) * shaftLen * 0.82 - 2.2;
        g.save();
        g.lineCap = 'round';
        // 1) 朝左上方的微细接地暗影（与全场右下太阳一致）
        g.strokeStyle = 'rgba(12,12,10,0.30)';
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(lx, ly);
        g.lineTo(lx - 5.5, ly - 2.6);
        g.stroke();
        // 2) 木质箭杆
        g.strokeStyle = a.fire
            ? 'rgba(62,44,30,0.86)'
            : 'rgba(116,88,54,0.84)';
        g.lineWidth = 1.35;
        g.beginPath();
        g.moveTo(lx, ly);
        g.lineTo(lx + bx, ly + by);
        g.stroke();
        // 3) 尾端箭羽亮点
        g.strokeStyle = a.fire
            ? 'rgba(168,84,42,0.82)'
            : 'rgba(216,208,192,0.80)';
        g.lineWidth = 1.7;
        g.beginPath();
        g.moveTo(lx + bx * 0.76, ly + by * 0.76);
        g.lineTo(lx + bx, ly + by);
        g.stroke();
        g.restore();
    }

    private dropLeaving(cell: ScarCell): void {
        if (!cell.leaving) return;
        cell.leaving.ctx.canvas.width = 0;
        cell.leaving.ctx.canvas.height = 0;
        cell.leaving = null;
    }

    private free(cell: ScarCell): void {
        this.dropLeaving(cell);
        if (cell.ctx) {
            cell.ctx.canvas.width = 0;
            cell.ctx.canvas.height = 0;
        }
    }
}
