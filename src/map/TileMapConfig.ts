/**
 * TileMapConfig.ts
 * 地图坐标工具。战略地图没有本地底图瓦片，画面全程序生成（见 GameMap.applyMapPaneStyle）。
 */

import type { LatLng } from '../types/core';

// 瓦片坐标
export interface TileCoord {
    x: number;
    y: number;
    zoom: number;
}

export const TILE_CONFIG: {
    MAP_CENTER: LatLng;
    MERCATOR: { EARTH_RADIUS: number };
} = {
    // 地图初始中心点（长安 — 游戏起步地点）
    MAP_CENTER: {
        lat: 34.27,
        lng: 108.93
    },

    // Web墨卡托投影参数
    MERCATOR: {
        EARTH_RADIUS: 6378137
    }
};

/**
 * Convert latitude/longitude to a tile coordinate
 */
export function latLngToTile(lat: number, lng: number, zoom: number): TileCoord {
    const n = Math.pow(2, zoom);
    const latRad = lat * Math.PI / 180;

    const x = Math.floor((lng + 180) / 360 * n);
    const y = Math.floor((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * n);

    return { x, y, zoom };
}

/**
 * Haversine distance helper used by gameplay systems
 */
export function calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = TILE_CONFIG.MERCATOR.EARTH_RADIUS;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;

    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}
