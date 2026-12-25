import { CITIES_V2 } from '../src/data/cities_v2.ts';
import { ROAD_JUNCTIONS, VECTOR_ROAD_DATA } from '../src/data/VectorRoadData.ts';
import { BATTLEFIELDS } from '../src/data/Battlefields.ts';
import { REGION_ORDER } from '../src/systems/RegionSystem.ts';
import { roadRegistry } from '../src/core/RoadRegistry.ts';
import { LEVEL_2_CIV_62_LEGIONS } from '../src/data/level2Civ62Legions.ts';

const cityIds = new Set(CITIES_V2.map(city => city.id));
// 🔴 [2026-10-24 主人「可以挂战场，战场也据点之一，不挂战场，怎么去战场？路通就行」
//    道路端点可以是据点，也可以是战场（bf_*）；战场不是「悬空」。只有既非据点又非战场的端点才算悬空。
const battlefieldIds = new Set(BATTLEFIELDS.map((b) => b.id));
// 路口交叉点（jn_*）也是合法端点
const validRoadEndpoints = new Set<string>([...cityIds, ...battlefieldIds, ...ROAD_JUNCTIONS.map((j) => j.id)]);
const factionCounts = new Map<string, number>();
const connectedCityIds = new Set<string>();
const invalidRoadEndpoints: string[] = [];
const datelineSegments: string[] = [];

for (const city of CITIES_V2) {
    factionCounts.set(city.factionId, (factionCounts.get(city.factionId) ?? 0) + 1);
}

for (const feature of VECTOR_ROAD_DATA.features) {
    const roadId = feature.properties.id ?? feature.properties.name ?? '未命名道路';
    const start = feature.properties.startConnection;
    const end = feature.properties.endConnection;
    if (start) {
        connectedCityIds.add(start);
        if (!validRoadEndpoints.has(start)) invalidRoadEndpoints.push(`${roadId}: start=${start}`);
    }
    if (end) {
        connectedCityIds.add(end);
        if (!validRoadEndpoints.has(end)) invalidRoadEndpoints.push(`${roadId}: end=${end}`);
    }
    const coords = feature.geometry.coordinates;
    for (let i = 1; i < coords.length; i++) {
        if (Math.abs(coords[i][0] - coords[i - 1][0]) > 180) {
            datelineSegments.push(`${roadId}#${i - 1}-${i}`);
        }
    }
}

const invalidCoordinates = CITIES_V2.filter(city =>
    !Number.isFinite(city.lat) || !Number.isFinite(city.lng) ||
    city.lat < -85.0511287798 || city.lat > 85.0511287798 ||
    city.lng < -180 || city.lng > 180
);
// 🔴 [2026-10-25 主人令「该修复的修复」] 「非法文化」按项目现行口径查：据点的 buildingStyle 必须是 66 文化之一
//    （region 是大区字段，旧数据里有 66 文化键遗留，运行时会走 getCityRegion 的旧名翻译/坐标兜底，不算非法）
const _cultureKeys = new Set(LEVEL_2_CIV_62_LEGIONS.map((l) => l.buildingStyle));
const invalidRegions = CITIES_V2.filter(city => !_cultureKeys.has((city as any).buildingStyle));
const zeroCityFactions = [...factionCounts.entries()].filter(([, count]) => count < 1);
// 连通性以 roadRegistry 为准：陆路 + 海路一起算。
// 只扫 VECTOR_ROAD_DATA 端点会把纯海路接入的港口城（里贝拉/萨尔瓦多/哈瓦那/特尔德/安格拉）
// 误报成孤儿城 —— 它们没有陆路，靠大西洋航线连入主网。
roadRegistry.initialize(CITIES_V2 as never);
const reachableCityIds = new Set<string>();
for (const city of CITIES_V2) {
    if (roadRegistry.getRoadDistancesKmFrom(city.id).size > 0) reachableCityIds.add(city.id);
}
const disconnectedCities = CITIES_V2.filter(city => !reachableCityIds.has(city.id));

const minBy = (key: 'lat' | 'lng') => CITIES_V2.reduce((a, b) => b[key] < a[key] ? b : a);
const maxBy = (key: 'lat' | 'lng') => CITIES_V2.reduce((a, b) => b[key] > a[key] ? b : a);
const regionCounts = [...CITIES_V2.reduce((map, city) => {
    map.set(city.region, (map.get(city.region) ?? 0) + 1);
    return map;
}, new Map<string, number>())].sort((a, b) => b[1] - a[1]);

console.log('=== 全球开放审计 ===');
console.log(`据点 ${CITIES_V2.length}｜势力 ${factionCounts.size}｜陆路 ${VECTOR_ROAD_DATA.features.length}｜接陆路据点 ${connectedCityIds.size}｜陆海可达据点 ${reachableCityIds.size}`);
console.log(`纬度 ${minBy('lat').name} ${minBy('lat').lat}° ～ ${maxBy('lat').name} ${maxBy('lat').lat}°`);
console.log(`经度 ${minBy('lng').name} ${minBy('lng').lng}° ～ ${maxBy('lng').name} ${maxBy('lng').lng}°`);
console.log(`南半球据点 ${CITIES_V2.filter(city => city.lat < 0).length}`);
console.log(`美洲候选经度区（lng < -20°）据点 ${CITIES_V2.filter(city => city.lng < -20).length}`);
console.log(`北半球现有文化：${regionCounts.map(([region, count]) => `${region}=${count}`).join('，')}`);
console.log(`跨日期变更线原始道路段 ${datelineSegments.length}`);

const failures = [
    ['非法坐标', invalidCoordinates.map(city => city.id)],
    ['非法文化', invalidRegions.map(city => city.id)],
    ['零据点势力异常', zeroCityFactions.map(([id, count]) => `${id}=${count}`)],
    ['未接道路据点', disconnectedCities.map(city => city.id)],
    ['悬空道路端点', invalidRoadEndpoints],
] as const;

let failed = false;
for (const [label, rows] of failures) {
    console.log(`${label}: ${rows.length}`);
    if (rows.length > 0) {
        failed = true;
        console.log(rows.slice(0, 20).join('\n'));
    }
}

if (failed) process.exitCode = 1;