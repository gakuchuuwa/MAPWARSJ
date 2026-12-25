import { readFileSync } from 'node:fs';
import { resolveEnvironmentClimate } from '../src/ui/scene13/Scene13EnvironmentGenerator';
import {
    isNearStrategicRiver,
    setStrategicRiverProximityData,
} from '../src/map/StrategicRiverProximity';
import { CITIES_V2 } from '../src/data/cities_v2';

let failures = 0;
const ok = (message: string) => console.log(`  ✅ ${message}`);
const bad = (message: string) => { console.log(`  🔴 ${message}`); failures++; };

// 注入 window 季节桩（无头环境）
(globalThis as any).window ??= {};
(globalThis as any).window.dispatchEvent ??= () => true;

// 1. 临河据点攻防战气候与护城河水体判定（淡水色）
const riverPlan = resolveEnvironmentClimate({
    lat: 31.87,
    lng: 112.05,
    seed: 'siege-moat-river',
    isSiege: true,
    forceWaterKind: 'river',
    forceTheme: 'nearctic_temperate',
    forceBiome: 'temperate_forest',
    forceElevationBand: 'lowland',
    forceElevationM: 80,
    getCalendarSeason: () => 0,
});
if (riverPlan.waterKind === 'river' && riverPlan.groundTiles.moatWater && riverPlan.groundTiles.water === riverPlan.groundTiles.moatWater) {
    ok(`临河攻城水体一致（water=${riverPlan.groundTiles.water}，moatWater=${riverPlan.groundTiles.moatWater}）`);
} else {
    bad(`临河攻城水体异常：water=${riverPlan.groundTiles.water}, moatWater=${riverPlan.groundTiles.moatWater}`);
}

// 2. 沿海据点攻防战：外海用海水色，护城河保持淡水色（冬季结冰除外）
const seaPlan = resolveEnvironmentClimate({
    lat: 36.07,
    lng: 120.38,
    seed: 'siege-moat-sea',
    isSiege: true,
    forceWaterKind: 'sea',
    forceTheme: 'nearctic_temperate',
    forceBiome: 'temperate_forest',
    forceElevationBand: 'lowland',
    forceElevationM: 15,
    getCalendarSeason: () => 0,
});
if (seaPlan.waterKind === 'sea' && seaPlan.groundTiles.water && seaPlan.groundTiles.moatWater) {
    ok(`沿海攻城海水/护城河淡水分离正常（water=${seaPlan.groundTiles.water}，moatWater=${seaPlan.groundTiles.moatWater}）`);
} else {
    bad(`沿海攻城水体缺失：water=${seaPlan.groundTiles.water}, moatWater=${seaPlan.groundTiles.moatWater}`);
}

// 3. 战略矢量河流索引实测
const riverGeoJson = JSON.parse(readFileSync('public/data/ne_10m_rivers_lake_centerlines.geojson', 'utf-8'));
setStrategicRiverProximityData(riverGeoJson);
const namedCities = ['襄阳', '江陵', '开封'];
const found = namedCities.map((name) => CITIES_V2.find((city) => city.name === name)).filter(Boolean) as typeof CITIES_V2;
const near = found.filter((city) => isNearStrategicRiver(city.lat, city.lng, 25));
if (found.length === namedCities.length && near.length > 0) {
    ok(`战略矢量河流索引已实测：${near.map((city) => city.name).join('、')} 在 25km 内命中`);
} else if (found.length !== namedCities.length) {
    bad(`示例据点未全部找到：${found.map((city) => city.name).join('、')}`);
} else {
    bad('示例临河据点均未命中战略矢量河流索引');
}

console.log(failures === 0 ? '\n✅ 全部符合' : `\n🔴 ${failures} 项不符合`);
process.exit(failures === 0 ? 0 : 1);
