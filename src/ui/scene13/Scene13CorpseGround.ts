import { GameConfig } from '../../config/GameConfig';
import { CORPSE_SHADE_COLOR, CORPSE_SHADE_SCALE, drawCorpseShade } from './Scene13BattleLook';

/**
 * 倒在地上的尸体：整片战场分成小块，每块一张图，每帧只贴看得见的几块。
 * 🔴 [2026-12-25 主人「给每个尸体设计一个180秒的渐隐」] 每具从倒下起 180 秒慢慢淡没，取代原来的一直留到收场。
 * 淡得很慢，不必每帧重画：每帧至多翻新最久没动的一块；整块都淡没了就把图放掉。
 */

/** 从倒下到淡没，场景秒（观众看到的 180 秒） */
const FADE_SEC = 180 * GameConfig.COMBAT.SCENE13_TIME_SCALE;
/** 小块边长；四周留白要装得下最大的兵模（战象、长枪方阵约 170 像素） */
const CELL = 624, PAD = 200, SIZE = CELL + PAD * 2;
/** 一块隔多久翻新一次（场景秒）：这么久最多淡掉百分之二 */
const REFRESH_SEC = 3;
/** 沉在水里的只透出这么多 */
const WATER_ALPHA = 0.38;

export interface LaidCorpse {
    stamp: HTMLCanvasElement;
    /** 贴图左上角与尺寸，战场图左上角为原点 */
    x: number; y: number; w: number; h: number;
    /** 脚下位置，定它归哪一块 */
    footX: number; footY: number;
    water: boolean;
    /** 倒下的时刻 */
    born: number;
}

interface Cell { left: number; top: number; img: CanvasRenderingContext2D; shade: CanvasRenderingContext2D; laid: LaidCorpse[]; at: number }

/** 倒下 age 场景秒后还剩几成。先慢后快：头一分钟几乎看不出，最后一分钟才明显淡下去 */
export function corpseAlpha(age: number): number {
    const u = Math.min(1, Math.max(0, age / FADE_SEC));
    return 1 - u * u;
}

function sheet(size: number): CanvasRenderingContext2D {
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    return cv.getContext('2d')!;
}

export class CorpseGround {
    /** 本场走过的场景秒，残局也照走 */
    clock = 0;
    private readonly cells = new Map<string, Cell>();

    clear(): void {
        this.clock = 0;
        for (const cell of this.cells.values()) this.free(cell);
        this.cells.clear();
    }

    get count(): number { let n = 0; for (const cell of this.cells.values()) n += cell.laid.length; return n; }

    add(c: LaidCorpse): void {
        const col = Math.floor(c.footX / CELL), row = Math.floor(c.footY / CELL), key = `${col},${row}`;
        let cell = this.cells.get(key);
        if (!cell) {
            cell = { left: col * CELL - PAD, top: row * CELL - PAD, img: sheet(SIZE), shade: sheet(SIZE * CORPSE_SHADE_SCALE), laid: [], at: this.clock };
            this.cells.set(key, cell);
        }
        cell.laid.push(c);
        this.lay(cell, c);
        this.tone(cell);
    }

    /** 走时，并翻新最久没动的一块 */
    step(dt: number): void {
        this.clock += dt;
        let key = '', oldest = this.clock - REFRESH_SEC;
        for (const [k, cell] of this.cells) if (cell.at <= oldest) { oldest = cell.at; key = k; }
        const cell = this.cells.get(key);
        if (!cell) return;
        cell.at = this.clock;
        cell.laid = cell.laid.filter(c => this.clock - c.born < FADE_SEC);
        if (!cell.laid.length) { this.free(cell); this.cells.delete(key); return; }
        cell.img.clearRect(0, 0, SIZE, SIZE);
        cell.shade.clearRect(0, 0, SIZE, SIZE);
        for (const c of cell.laid) this.lay(cell, c);
        this.tone(cell);
    }

    /** left、top 是战场图左上角；look 是战场美化的强度，0 就不压暗 */
    draw(ctx: CanvasRenderingContext2D, left: number, top: number, view: { minX: number; maxX: number; minY: number; maxY: number }, look: number): void {
        const seen: Cell[] = [];
        for (const cell of this.cells.values()) {
            const x = left + cell.left, y = top + cell.top;
            if (x > view.maxX || y > view.maxY || x + SIZE < view.minX || y + SIZE < view.minY) continue;
            seen.push(cell);
            ctx.drawImage(cell.img.canvas, x, y);
        }
        if (look) for (const cell of seen) drawCorpseShade(ctx, cell.shade.canvas, left + cell.left, top + cell.top, look);
    }

    private lay(cell: Cell, c: LaidCorpse): void {
        const alpha = corpseAlpha(this.clock - c.born), x = c.x - cell.left, y = c.y - cell.top, g = cell.img;
        if (c.water) {
            // 🔴 [2026-10-15 主人令「尸体能做成在水下吗」] 先擦掉同一处的旧尸体，免得叠死把水面盖住；再半透明画上，水色透出来
            g.globalCompositeOperation = 'destination-out';
            g.drawImage(c.stamp, x, y, c.w, c.h);
            g.globalCompositeOperation = 'source-over';
        }
        g.globalAlpha = alpha * (c.water ? WATER_ALPHA : 1);
        g.drawImage(c.stamp, x, y, c.w, c.h);
        g.globalAlpha = 1;
        if (c.water) return;
        const s = cell.shade, k = CORPSE_SHADE_SCALE;
        s.globalAlpha = alpha;
        s.drawImage(c.stamp, x * k, y * k, c.w * k, c.h * k);
        s.globalAlpha = 1;
    }

    /** 剪影统一成一个颜色，见 Scene13BattleLook.drawCorpseShade */
    private tone(cell: Cell): void {
        const s = cell.shade;
        s.globalCompositeOperation = 'source-atop';
        s.fillStyle = CORPSE_SHADE_COLOR;
        s.fillRect(0, 0, SIZE, SIZE);
        s.globalCompositeOperation = 'source-over';
    }

    private free(cell: Cell): void {
        cell.img.canvas.width = cell.shade.canvas.width = 0;   // 立刻还掉显存，不等回收
    }
}
