import assert from 'node:assert/strict';
import { getEuclideanDistance, minDistanceToPolyline } from '../src/core/DistanceUtils.ts';
import {
    interpolateLongitudeShortest,
    normalizeLongitude,
    shortestLongitudeDelta,
    unwrapLongitudePath,
} from '../src/utils/GeoLongitude.ts';
import { latLngToTilePixel } from '../src/world/land-sea/ElevationSampler.ts';
import { SpatialRegistry } from '../src/world/SpatialRegistry.ts';

assert.equal(normalizeLongitude(181), -179);
assert.equal(normalizeLongitude(-181), 179);
assert.equal(shortestLongitudeDelta(179, -179), 2);
assert.equal(shortestLongitudeDelta(-179, 179), -2);
assert.equal(interpolateLongitudeShortest(179, -179, 0.5), 180);
assert.deepEqual(unwrapLongitudePath([[179, 10], [-179, 10]]), [[179, 10], [181, 10]]);
assert.equal(getEuclideanDistance({ lat: 10, lng: 179 }, { lat: 10, lng: -179 }), 2);
assert.equal(minDistanceToPolyline(
    { lat: 10, lng: -180 },
    [{ lat: 10, lng: 179 }, { lat: 10, lng: -179 }]
), 0);
assert.deepEqual(latLngToTilePixel(10, 181), latLngToTilePixel(10, -179));

const spatial = SpatialRegistry.getInstance();
spatial.clearCityRegistry();
spatial.registerCity(10, -179.9, 'test_faction', 'test_city');
assert.equal(spatial.getCitiesInRadius(10, 179.9, 0.3)[0]?.id, 'test_city');
spatial.clearCityRegistry();

console.log('✅ 全球坐标回归通过：换日线距离、折线、瓦片和空间查询均走最短经度。');
