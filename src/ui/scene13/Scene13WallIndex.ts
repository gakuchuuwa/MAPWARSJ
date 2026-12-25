/**
 * 墙件（城墙、栅栏、城门）的格子索引：只查附近的，不必每个兵把全表扫一遍。
 * 晋级赛两座木营共 600 段墙件，混战计让八九百兵乱跑时，逐兵全扫一帧要五十多万次（推演 4ms → 21ms）。
 * 换了数组或件数变了自动重建；原地挪墙件（地图编辑器的手工改动）之后要调 reset()。格内保持原表先后，结果与全扫一致。
 * 自检：npx tsx tools/check-wall-index.mts
 */
/** near() 保证给全的半径（像素）；调用方判的距离不得超过它 */
export const WALL_NEAR_REACH = 180;
const CELL = 180;
const cellKey = (gx: number, gy: number): number => (gx + 32768) * 65536 + (gy + 32768);

export class Scene13WallIndex<T extends { x: number; y: number; key: string }> {
    private src: readonly T[] | null = null;
    private count = -1;
    private readonly cells = new Map<number, T[]>();
    private gateList: T[] = [];
    private static readonly NONE: readonly never[] = [];

    /** 墙件被原地挪过：下次查询重建 */
    public reset(): void { this.src = null; }

    private refresh(walls: readonly T[]): void {
        if (this.src === walls && this.count === walls.length) return;
        this.src = walls;
        this.count = walls.length;
        this.cells.clear();
        this.gateList = walls.filter((w) => w.key === 'STONE_GATE');
        for (const w of walls) {
            const gx1 = Math.floor((w.x + WALL_NEAR_REACH) / CELL), gy1 = Math.floor((w.y + WALL_NEAR_REACH) / CELL);
            for (let gx = Math.floor((w.x - WALL_NEAR_REACH) / CELL); gx <= gx1; gx++) {
                for (let gy = Math.floor((w.y - WALL_NEAR_REACH) / CELL); gy <= gy1; gy++) {
                    const k = cellKey(gx, gy), list = this.cells.get(k);
                    if (list) list.push(w); else this.cells.set(k, [w]);
                }
            }
        }
    }

    /** (x, y) 周围 WALL_NEAR_REACH 以内的墙件：会多给几件远的，不会漏 */
    public near(walls: readonly T[], x: number, y: number): readonly T[] {
        this.refresh(walls);
        return this.cells.get(cellKey(Math.floor(x / CELL), Math.floor(y / CELL))) ?? Scene13WallIndex.NONE;
    }

    /** 全部城门 */
    public gates(walls: readonly T[]): readonly T[] {
        this.refresh(walls);
        return this.gateList;
    }
}
