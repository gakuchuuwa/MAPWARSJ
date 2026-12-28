/** 攻城战守军在迎敌的两座城门前列阵，攻方营寨和出兵口由 Scene13CampSite 排在来向那一边。 */
import { TAC_TILE_H, TAC_TILE_W } from './Scene13GroundLayerGL';

type Vec = { x: number; y: number };

/** 朝外的四面城墙：fwd 朝外、side 沿墙 */
export const WALL_FACES: ReadonlyArray<{ fwd: Vec; side: Vec }> = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sy]) => {
    const n = Math.hypot(TAC_TILE_W, TAC_TILE_H);
    return { fwd: { x: sx * TAC_TILE_H / n, y: sy * TAC_TILE_W / n }, side: { x: -sy * TAC_TILE_W / n, y: sx * TAC_TILE_H / n } };
});

/** 最正对 toward 的两面墙：城门开在每面墙正中，守方城外两个出兵口各在一座门前 */
export function outsideFaces(toward: Vec): [{ fwd: Vec; side: Vec }, { fwd: Vec; side: Vec }] {
    const [a, b] = [...WALL_FACES].sort((p, q) => q.fwd.x * toward.x + q.fwd.y * toward.y - p.fwd.x * toward.x - p.fwd.y * toward.y);
    return [a, b];
}
