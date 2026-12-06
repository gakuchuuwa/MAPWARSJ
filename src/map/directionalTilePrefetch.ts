/**
 * 跟拍行军：沿行进方向多预取几圈瓦片，减少「镜头先到、底图后到」的露边。
 *
 * Leaflet GridLayer 只按当前视口拉新瓦片，keepBuffer 只管离开后不立刻卸。
 * 高速 panBy 时前缘永远要等新块下载 —— 这里把 `_getTiledPixelBounds` 在行进方向加宽，
 * 让 `_update` / move 节流更新自然多请求前方瓦片；静止时 hint≈0，行为与改前一致。
 */
import type L from 'leaflet';

/** 沿行进方向多预取的瓦片圈数（与 tileSize 相乘） */
const AHEAD_TILES = 2;
/** 平滑后平移量低于此值视为无明确方向 */
const DIR_EPS_PX = 0.5;

let panHintX = 0;
let panHintY = 0;

/** 由跟拍 `panByThrottledMoveEnd` 写入：与 Leaflet panBy 同号（+x 露东、+y 露南） */
export function noteMapPanHint(dx: number, dy: number): void {
    panHintX = panHintX * 0.7 + dx * 0.3;
    panHintY = panHintY * 0.7 + dy * 0.3;
}

export function getMapPanHint(): { x: number; y: number } {
    return { x: panHintX, y: panHintY };
}

/**
 * DEM / 水域预取用：把视口经纬框沿行进方向加宽 aheadTiles 圈（zoom 级瓦片）。
 * 返回新的 north/south/west/east；无方向时原样返回。
 */
export function expandBoundsByPanHint(
    north: number,
    south: number,
    west: number,
    east: number,
    zoom: number,
    aheadTiles = AHEAD_TILES,
): { north: number; south: number; west: number; east: number } {
    const tileDeg = 360 / Math.pow(2, zoom);
    const ahead = aheadTiles * tileDeg;
    let n = north, s = south, w = west, e = east;
    if (panHintX > DIR_EPS_PX) e += ahead;
    else if (panHintX < -DIR_EPS_PX) w -= ahead;
    // 屏幕 +y 向下 = 向南；南纬更小
    if (panHintY > DIR_EPS_PX) s -= ahead;
    else if (panHintY < -DIR_EPS_PX) n += ahead;
    return { north: n, south: s, west: w, east: e };
}

type GridLayerInternal = L.GridLayer & {
    _getTiledPixelBounds(center: L.LatLngExpression): L.Bounds;
    getTileSize(): L.Point;
    __dirPrefetchInstalled?: boolean;
};

/** 给底图 / 晕渲等 GridLayer 装方向加宽（只装一次） */
export function installDirectionalPrefetchOnLayer(layer: L.GridLayer): void {
    const gl = layer as GridLayerInternal;
    if (gl.__dirPrefetchInstalled) return;
    gl.__dirPrefetchInstalled = true;
    const orig = gl._getTiledPixelBounds.bind(gl);
    gl._getTiledPixelBounds = function (this: GridLayerInternal, center: L.LatLngExpression) {
        const bounds = orig(center);
        const ts = this.getTileSize().x;
        const ahead = AHEAD_TILES * ts;
        if (!bounds.min || !bounds.max) return bounds;
        if (panHintX > DIR_EPS_PX) bounds.max.x += ahead;
        else if (panHintX < -DIR_EPS_PX) bounds.min.x -= ahead;
        if (panHintY > DIR_EPS_PX) bounds.max.y += ahead;
        else if (panHintY < -DIR_EPS_PX) bounds.min.y -= ahead;
        return bounds;
    };
}
