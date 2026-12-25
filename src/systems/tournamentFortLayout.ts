/**
 * 晋级赛三层要塞的城内建筑格位。
 *
 * 🔴 [2026-12-25 主人「要塞内建筑布局需要优化吗」→「改布局，空置的地方，是不是可以放置一些其他建筑……可以放箭塔吗」]
 *   · 城门正对的门道一律空着：内圈、栅栏各四门在轴线上，中圈八门在离轴 7 格处，门道宽 4 格；
 *   · 民居挨着成排，不再一栋一栋散放（照 DE 战役图：81 座围墙城里九成民居挨着）；
 *   · 中层四角是市场、寺院、攻城厂和一组民居；下层四角各有一座军营、一条民居街；磨坊全城只留一座；
 *   · 箭塔：上层四座在军营旁，中层四座守石门，下层四角各一座、四座栅栏门内两侧各一座。
 *
 * 坐标是等轴格、相对圈心：a 朝右下、b 朝左下，三圈墙在 8.5 / 14.5 / 20.5。占地单数的建筑中心落在 .5，双数的落在整数。
 * 整张图每场随机转 0 / 90 / 180 / 270 度；挡在进攻路上的八段一律是 2×2 民居，怎么转都一样好打。
 */
export interface FortBuilding { b: string; age: 'AGE2' | 'AGE3'; a: number; bb: number; layer: 0 | 1 | 2 }

/** 圈心在城市格网里的位置（城堡占 [-1, 2]，中心 0.5） */
export const FORT_RING_CENTER = 0.5;

/** 占地边长（格），同 DE */
export function fortFootprint(b: string): number {
    return b === 'TOWER' ? 1 : b === 'HOUSE' || b === 'MILL' ? 2 : b === 'MARKET' || b === 'SIEGE_WORKSHOP' ? 4 : 3;
}

/** 上层的城堡、箭塔、军营由险要通用排版负责，这里只排民居和中下两层。swapInner：上层军营沿 b 轴排开时，民居跟着换轴 */
export function tournamentFortBuildings(rnd: () => number, swapInner: boolean): FortBuilding[] {
    const out: FortBuilding[] = [];
    const military = ['BARRACKS', 'STABLE', 'ARCHERY_RANGE', 'BLACKSMITH'];
    for (let k = military.length - 1; k > 0; k--) {
        const r = Math.floor(rnd() * (k + 1));
        [military[k], military[r]] = [military[r], military[k]];
    }
    const turns = Math.floor(rnd() * 4);
    const put = (layer: 0 | 1 | 2, corner: number, b: string, a: number, bb: number): void => {
        for (let k = (corner + turns) % 4; k > 0; k--) [a, bb] = [-bb, a];
        out.push({ b, age: layer === 2 ? 'AGE2' : 'AGE3', a, bb, layer });
    };
    // 上层：民居两两成排，靠在城堡两侧，不占门道
    for (const s of [-1, 1]) for (const u of [5, 7]) out.push({ b: 'HOUSE', age: 'AGE3', a: s * (swapInner ? 3 : u), bb: s * (swapInner ? u : 3), layer: 0 });

    // 中层四角
    put(1, 0, 'MARKET', 12, 12);
    put(1, 0, 'TOWER', 12.5, 9.5);
    put(1, 1, 'TOWER', 12.5, 12.5);
    put(1, 1, 'HOUSE', 12, 10);
    put(1, 1, 'HOUSE', 10, 12);
    put(1, 2, 'SIEGE_WORKSHOP', 12, 12);
    put(1, 2, 'TOWER', 12.5, 9.5);
    put(1, 3, 'MONASTERY', 12.5, 12.5);
    put(1, 3, 'TOWER', 9.5, 12.5);
    put(1, 3, 'HOUSE', 12, 10);

    for (let corner = 0; corner < 4; corner++) {
        for (const side of [-4, 4]) {
            put(1, corner, 'HOUSE', 12, side);
            put(2, corner, 'HOUSE', 18, side);
        }
        // 下层：一条民居街、一座军营带一户民居、角上一座箭塔、栅栏门内一对箭塔
        for (const b of [10, 12, 14]) put(2, corner, corner === 0 && b === 14 ? 'MILL' : 'HOUSE', 18, b);
        put(2, corner, military[corner], 10.5, 18.5);
        put(2, corner, 'HOUSE', 13, 18);
        put(2, corner, 'TOWER', 18.5, 18.5);
        for (const side of [-2.5, 2.5]) put(2, corner, 'TOWER', 17.5, side);
    }
    return out;
}
