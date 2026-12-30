/**
 * 乱斗随军镜头：入伍推到 ZOOM 10，离开军团回 ZOOM 9（2026-12-29 主人定）。
 * 只在入伍、离开那一下改一次，中间滚轮调到几级就停在几级；在同一刻换到另一支军团不算离开。
 * 历史模式行军远，不走这条，级别全由主人手动定。
 */
import type { Map as LeafletMap } from 'leaflet';
import { strategicZoomScale } from '../map/strategicSpriteScale';

export const JOINED_ZOOM = 10;
export const SOLO_ZOOM = 9;

/**
 * 9 级上，战场步速是地图行军速度的几成。战场步速按兵种表的步兵 38、骑兵 56 和战术时间 1.7 倍算，
 * 折到地图上的兵模大小；地图速度取各方向平均。步兵 0.455、骑兵 0.469，取 0.46。
 */
const BATTLEFIELD_PACE = 0.46;

/** 行军比战场步速快几成：和战场一样快主人嫌「有点慢了，快一点」。行军快慢只调这个数。 */
export const MARCH_OVER_BATTLE = 1.45;

/**
 * 推近以后行军放慢到几成（2026-12-29 主人「ZOOM级别改变后，难道速度不改吗？」「10的军团移动还是快」「有点慢了，快一点」）。
 * 推近了看得清脚步，人马在地图上只比战场上走得略快：10 级 0.45，11 级 0.28，12 级 0.17。
 * 9 级和更远是赶路，不变。地图上会走的都用它：军团、单骑、商队、商船、走兽、云团（主人「当ZOOM放大，所有速度都要降低吧？」）。
 */
export function marchPace(zoom: number): number {
    return zoom > SOLO_ZOOM ? BATTLEFIELD_PACE * MARCH_OVER_BATTLE * strategicZoomScale(zoom) / 2 ** (zoom - SOLO_ZOOM) : 1;
}

/** 行军长蛇到终点前多远展开成阵（公里），9 级和更远用这个数（2026-09-24 主人定） */
export const COLUMN_DEPLOY_KM = 40;

/**
 * 推近以后离终点更近才变阵（2026-12-29 主人「军团从行军阵型，变攻击阵型的距离是不是应该变近点，缩短？」）。
 * 照人马大小折算，各级看着离城一样远：10 级 27 公里，11 级 17 公里，12 级 10 公里。
 * 走这段路约 1.35 秒，最慢的后排归位约 1.1 秒，到阵位前刚好列完，不能再短。
 */
export function columnDeployKm(zoom: number): number {
    return zoom > SOLO_ZOOM ? COLUMN_DEPLOY_KM * strategicZoomScale(zoom) / 2 ** (zoom - SOLO_ZOOM) : COLUMN_DEPLOY_KM;
}

export class JoinLegionZoom {
    private joined = false;
    private target: number | null = null;

    /**
     * @param joined 正在乱斗里随军
     * @param ready 镜头跟着玩家，且战略地图没被战术画面盖住；没准备好就先记着，等能看见再推
     */
    public tick(map: Pick<LeafletMap, 'getZoom' | 'setZoom'>, joined: boolean, ready: boolean): void {
        if (joined !== this.joined) {
            this.joined = joined;
            this.target = joined ? JOINED_ZOOM : SOLO_ZOOM;
        }
        // 滚轮缩放的动画还没走完时，Leaflet 会把新的缩放直接吞掉，等它走完
        if (this.target === null || !ready || (map as { _animatingZoom?: boolean })._animatingZoom) return;
        const zoom = this.target;
        this.target = null;
        if (map.getZoom() !== zoom) map.setZoom(zoom);
    }
}
