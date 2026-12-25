export const STRATEGIC_MIN_ZOOM = 5;
export const STRATEGIC_MAX_ZOOM = 13;

/** zoom ≤ 7：宏观视图（柔边势力晕染 + 大国号 + 重点据点；隐藏军队/树木/道路/微据点） */
export const FACTION_ONLY_MAX_ZOOM = 7;

/** zoom ≤ 7：宏观视图；zoom 8 为淡出过渡层；zoom 9–13 为纯净写实战略沙盘 */
export const MACRO_VIEW_MAX_ZOOM = 7;
export const MACRO_FADE_ZOOM = 8;

/** zoom = 6：文化区界城环线（RegionBoundaryLayer） */
export const REGION_BOUNDARY_ZOOM = 6;

export function isRegionBoundaryZoom(zoom: number): boolean {
    return Math.floor(zoom) === REGION_BOUNDARY_ZOOM;
}

export function isFactionOnlyZoom(zoom: number): boolean {
    return Math.floor(zoom) <= FACTION_ONLY_MAX_ZOOM;
}

export function isMacroMapZoom(zoom: number): boolean {
    return Math.floor(zoom) <= MACRO_VIEW_MAX_ZOOM;
}

/** @deprecated 使用 isFactionOnlyZoom */
export function isStrategicMapZoom(zoom: number): boolean {
    return isFactionOnlyZoom(zoom);
}

/** zoom ≤ 7 时隐藏：军队、河流、植被、战斗特效等 */
export const MACRO_HIDDEN_INFRA_PANES = [
    'npcPane',
    'siege-battle-pane',
    'field-battle-pane',
    'player-pane',
    'markerPane',
    'popupPane',
    'tooltipPane',
    'unitsPane',
    'unitsLowPane',
    'effectsPane',
    'vectorRiverPane',
    'treePane',
    'monumentPane',
    'battlefieldPane',
    'battlefieldLabelPane',
] as const;

/** 仅 zoom ≤ 7 时额外隐藏据点与城名 */
export const FACTION_ONLY_HIDDEN_PANES = [
    'cityGroundPane',
    'cityPane',
    'cityFlagPane',
    'labelsPane',
] as const;
