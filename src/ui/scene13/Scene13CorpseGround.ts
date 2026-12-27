import { GameConfig } from '../../config/GameConfig';
import { CORPSE_SHADE_COLOR, CORPSE_SHADE_SCALE, drawCorpseShade } from './Scene13BattleLook';

/**
 * 倒在地上的尸体：整片战场分成小块，每块一张图，每帧只贴看得见的几块。
 * 🔴 [2026-12-25 主人「给每个尸体设计一个180秒的渐隐」] 每具从倒下起 180 秒慢慢淡没，取代原来的一直留到收场。
 * 淡得很慢，不必每帧重画：每帧至多翻新最久没动的一块；整块都淡没了就把图放掉。
 * 🔴 [2026-12-26 主人「倒地的尸体立马就变黑，这样不好看……倒地后，尸体过会再变黑」] 刚躺下的先单独逐帧画：
 * 原色留 4 秒，再用 6 秒慢慢暗下去，暗透了才并进小块。收场慢动作里走不完这 4 秒，最后倒下的那个始终是原色。
 */

/** 从倒下到淡没，场景秒（观众看到的 180 秒） */
const FADE_SEC = 180 * GameConfig.COMBAT.SCENE13_TIME_SCALE;
/** 躺下后先保持原色多久、再用多久暗到底，场景秒（观众看到的 4 秒、6 秒） */
const FRESH_SEC = 4 * GameConfig.COMBAT.SCENE13_TIME_SCALE;
const DARKEN_SEC = 6 * GameConfig.COMBAT.SCENE13_TIME_SCALE;
/** 小块边长；四周留白要装得下最大的兵模（战象、长枪方阵约 170 像素） */
const CELL = 624, PAD = 200, SIZE = CELL + PAD * 2;
/** 一块隔多久翻新一次（场景秒）：这么久最多淡掉百分之二 */
const REFRESH_SEC = 3;
/** 沉在水里的只透出这么多 */
const WATER_ALPHA = 0.38;

export interface LaidCorpse {
    /** 暗下去以后的样子 */
    stamp: HTMLCanvasElement;
    /** 刚倒下时的原色 */
    fresh: HTMLCanvasElement;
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

/** 躺下 age 场景秒后暗到几成，0 是原色，1 是暗透 */
export function corpseDarkness(age: number): number {
    const u = Math.min(1, Math.max(0, (age - FRESH_SEC) / DARKEN_SEC));
    return u * u * (3 - 2 * u);
}

/** 单具尸体的缩小剪影，同一张图只做一次 */
const shadeStamps = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
function shadeStamp(stamp: HTMLCanvasElement): HTMLCanvasElement {
    let cv = shadeStamps.get(stamp);
    if (cv) return cv;
    cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(stamp.width * CORPSE_SHADE_SCALE));
    cv.height = Math.max(1, Math.round(stamp.height * CORPSE_SHADE_SCALE));
    const g = cv.getContext('2d')!;
    g.drawImage(stamp, 0, 0, cv.width, cv.height);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = CORPSE_SHADE_COLOR;
    g.fillRect(0, 0, cv.width, cv.height);
    shadeStamps.set(stamp, cv);
    return cv;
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
    /** 刚躺下、还没暗透的，按躺下先后排 */
    private fresh: { c: LaidCorpse; at: number }[] = [];

    clear(): void {
        this.clock = 0;
        this.fresh = [];
        for (const cell of this.cells.values()) this.free(cell);
        this.cells.clear();
    }

    get count(): number { let n = this.fresh.length; for (const cell of this.cells.values()) n += cell.laid.length; return n; }

    add(c: LaidCorpse): void { this.fresh.push({ c, at: this.clock }); }

    /** 暗透了，并进所在的小块 */
    private settle(c: LaidCorpse): void {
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
        let done = 0;
        while (done < this.fresh.length && this.clock - this.fresh[done].at >= FRESH_SEC + DARKEN_SEC) this.settle(this.fresh[done++].c);
        if (done) this.fresh.splice(0, done);
        let key = '', oldest = this.clock - REFRESH_SEC;
        for (const [k, cell] of this.cells) if (cell.at <= oldest) { oldest = cell.at; key = k; }
        const cell = this.cells.get(key);
        if (!cell) return;
        cell.at = this.clock;
        cell.laid = cell.laid.filter(c => this.clock - c.born < FADE_SEC);
        if (!cell.laid.length) { this.free(cell); this.cells.delete(key); return; }
        const ss = Math.round(SIZE * CORPSE_SHADE_SCALE);
        cell.img.clearRect(0, 0, SIZE, SIZE);
        cell.shade.clearRect(0, 0, ss, ss);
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
        for (const { c, at } of this.fresh) {
            const x = left + c.x, y = top + c.y;
            if (x > view.maxX || y > view.maxY || x + c.w < view.minX || y + c.h < view.minY) continue;
            const dark = corpseDarkness(this.clock - at), alpha = corpseAlpha(this.clock - c.born) * (c.water ? WATER_ALPHA : 1);
            ctx.save();
            // 水里的本来就半透明，两张要此消彼长；地上的原色垫底，暗的一张盖上来
            ctx.globalAlpha = c.water ? alpha * (1 - dark) : alpha;
            ctx.drawImage(c.fresh, x, y, c.w, c.h);
            if (dark > 0) {
                ctx.globalAlpha = alpha * dark;
                ctx.drawImage(c.stamp, x, y, c.w, c.h);
                if (look && !c.water) drawCorpseShade(ctx, shadeStamp(c.stamp), x, y, look * alpha * dark, c.w, c.h);
            }
            ctx.restore();
        }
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
        const s = cell.shade, ss = Math.round(SIZE * CORPSE_SHADE_SCALE);
        s.globalCompositeOperation = 'source-atop';
        s.fillStyle = CORPSE_SHADE_COLOR;
        s.fillRect(0, 0, ss, ss);
        s.globalCompositeOperation = 'source-over';
    }

    private free(cell: Cell): void {
        cell.img.canvas.width = cell.shade.canvas.width = 0;   // 立刻还掉显存，不等回收
    }
}
