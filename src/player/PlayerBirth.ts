import { getEuclideanDistance } from '../core/DistanceUtils';
import { roadRegistry } from '../roads/RoadRegistry';

/**
 * 据点城外的一处落脚点：随机挑一条陆路，沿路走到离城 distDeg 度的地方。
 * 没有陆路的（海岛）就落在据点上，不把人放到海里。
 */
export function spotOutsideCity(
    city: { id: string; latitude: number; longitude: number },
    distDeg: number,
): { lat: number; lng: number } {
    const home = { lat: city.latitude, lng: city.longitude };
    const roads = (roadRegistry.isInitialized() ? roadRegistry.getAdjacencyList().get(city.id) : undefined)
        ?.filter((e) => !e.isSea && e.coordinates && e.coordinates.length > 1) ?? [];
    if (!roads.length) return home;
    let prev = home, prevDist = 0;
    for (const [lng, lat] of roads[Math.floor(Math.random() * roads.length)].coordinates!.slice(1)) {
        const cur = { lat, lng }, dist = getEuclideanDistance(home, cur);
        if (dist >= distDeg) {
            const t = (distDeg - prevDist) / (dist - prevDist);
            return { lat: prev.lat + (lat - prev.lat) * t, lng: prev.lng + (lng - prev.lng) * t };
        }
        prev = cur;
        prevDist = dist;
    }
    return prev;
}
