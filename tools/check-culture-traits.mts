/**
 * 文化特长自检：
 *   · 69 个文化一个文化恰好一条；
 *   · 行军的本事跟势力走，换了城照样有，占了别人的城也不会学来；
 *   · 舟楫之利：海上、沿江 ×1.25，离了江海没有；来去如风：断粮慢，武将战败歇半年；
 *   · 真用得上：各家从绑定据点照真实选目标连打 3 座，量路上有几成能触发。
 * 用法：npm test -- culture-traits
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';

const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { localStorage: store, window: globalThis, dispatchEvent: () => true });
const { GameConfig } = await import('../src/config/GameConfig');

const { CITIES_V2 } = await import('../src/data/cities_v2');
const ALL_CULTURES = [...new Set(CITIES_V2.map((c) => c.buildingStyle).filter(Boolean) as string[])];
const { buildMeleeRoster, fillMeleeOwners, rollMeleePassGuards, rollMeleeSeats } = await import('../src/events/meleeSeating');
const { roadRegistry } = await import('../src/core/RoadRegistry');
const { TargetEvaluator } = await import('../src/ai/TargetEvaluator');
const { setStrategicRiverProximityData, isNearStrategicRiver } = await import('../src/map/StrategicRiverProximity');
const { envZoneAt } = await import('../src/world/environment/envZones');
const march = await import('../src/legion/march/MarchAttritionSystem');
const melee = await import('../src/events/meleeRandomOwners');
setStrategicRiverProximityData(JSON.parse(fs.readFileSync('public/data/ne_10m_rivers_lake_centerlines.geojson', 'utf8')));
roadRegistry.initialize(CITIES_V2 as never);

const cfg = GameConfig.CULTURE_COMBAT;
const lists: Record<string, readonly string[]> = {
    来去如风: cfg.STEPPE_CULTURES, 舟楫之利: cfg.BOAT_CULTURES, 翻山越岭: cfg.MOUNTAIN_MARCH_IMMUNE_CULTURES, 平原疾行: cfg.PLAIN_SPEED_BONUS_CULTURES,
    沃野千里: Object.keys(cfg.RECRUIT_TABLE), 深沟高垒: Object.keys(cfg.CITY_TROOP_CAP_TABLE), 专属: Object.keys(cfg.MELEE_TRAITS),
};
assert.equal(ALL_CULTURES.length, 69);
for (const c of ALL_CULTURES) {
    const has = Object.keys(lists).filter((k) => lists[k].includes(c));
    assert.equal(has.length, 1, `${c} 应当恰好一条特长，现在是 ${has.join('、') || '没有'}`);
}
assert.equal(Object.values(lists).flat().length, 69);

const roster = buildMeleeRoster();
const factionOf = (culture: string): string => [...roster.factions].find(([, f]) => f.culture === culture)![0];
const cityOf = (style: string): string => CITIES_V2.find((c) => c.buildingStyle === style)!.id;
const army = (culture: string, home: string, lat: number, lng: number, isOnSea = false): any =>
    ({ getFactionId: () => factionOf(culture), homeCityId: cityOf(home), isOnSea, getPosition: () => ({ lat, lng }) });
const YANGTZE = [30.6, 114.3] as const, DRY = [40.1, 93.0] as const;
assert.equal(march.getArmyBoatSpeedMultiplier(army('JIANGNAN', 'CENTRAL', ...YANGTZE)), 1.25, '江南的军团沿江快');
assert.equal(march.getArmyBoatSpeedMultiplier(army('JIANGNAN', 'JIANGNAN', ...DRY)), 1, '离了江海没有');
assert.equal(march.getArmyBoatSpeedMultiplier(army('ATHENIANS', 'GREECE', 38, 25, true)), 1.25, '海上快');
assert.equal(march.getArmyBoatSpeedMultiplier(army('CENTRAL', 'JIANGNAN', ...YANGTZE)), 1, '中原势力占了江南的城学不来');
assert.ok(march.isArmyCultureMountainMarchImmune(army('BASHU', 'CENTRAL', 31, 104)), '巴蜀势力搬了城照样会走山路');
assert.equal(march.getArmyCulturePlainSpeedMultiplier(army('NORTHEAST', 'CENTRAL', 40, 116)), 1.25);
assert.equal(march.getMarchAttritionChunkSec(army('MONGOL', 'CENTRAL', 45, 100)), 60);
assert.equal(march.getMarchAttritionChunkSec(army('MONGOL', 'JAPAN', 34, 130, true)), 30);
assert.equal(march.getMarchAttritionChunkSec(army('MALAY', 'MALAY', 0, 105, true)), 120);

// 武将战败：来去如风歇半年，别家歇一年
let now = 0;
melee.setMeleeTimeSource(() => now);
const cities = new Map<string, any>(CITIES_V2.map((c) => [c.id, { ...c, latitude: c.lat, longitude: c.lng, troops: 30000 }]));
melee.syncMeleeRandomOwners({
    onOwnerChanged: null, getCities: () => [...cities.values()], getCity: (id: string) => cities.get(id), updateCityLabel() {},
    updateCity(id: string, p: any) { cities.set(id, { ...cities.get(id), ...p }); },
} as never, 'melee');
const restOf = (culture: string): number => {
    const f = factionOf(culture), id = roster.factions.get(f)!.generals[0].id, seat = melee.meleeSeatOf(f)!, owner = cities.get(seat).factionId;
    cities.get(seat).factionId = 'other';
    now = 0;
    melee.restMeleeGenerals([id]);
    while (!melee.captiveMeleeGenerals(seat).includes(id) && now < 100) now++;
    cities.get(seat).factionId = owner;
    return now;
};
assert.equal(restOf('MONGOL'), 30);
assert.equal(restOf('CENTRAL'), 60);

// 真用得上：沿江海、热荒漠、自家百里
const uses: Record<string, (s: { lat: number; lng: number; sea: boolean; toHomeKm: number }) => boolean> = {
    ...Object.fromEntries(cfg.BOAT_CULTURES.map((c) => [c, (s: any) => s.sea || isNearStrategicRiver(s.lat, s.lng, cfg.BOAT_RIVER_KM)])),
    ORIE: (s) => !s.sea && envZoneAt(s.lat, s.lng) === 'HDS',
    PERSIAN: (s) => !s.sea && s.toHomeKm <= cfg.MELEE_TRAITS.PERSIAN.homeRoadKm,
};
const hit = new Map<string, [number, number]>();
for (let roll = 0; roll < 3; roll++) {
    const seats = rollMeleeSeats(roster), owners = fillMeleeOwners(roster, seats, rollMeleePassGuards(roster, seats));
    const map: any[] = CITIES_V2.map((c) => ({ ...c, latitude: c.lat, longitude: c.lng, factionId: owners.get(c.id) ?? 'panshu', troops: 5000 + Math.floor(Math.random() * 35000) }));
    const by = new Map(map.map((c) => [c.id, c]));
    for (const [f, seat] of seats) {
        const culture = roster.factions.get(f)!.culture, use = uses[culture];
        if (!use) continue;
        const sum = hit.get(culture) ?? [0, 0], taken: [any, string][] = [];
        hit.set(culture, sum);
        let at = seat;
        for (let i = 0; i < 3; i++) {
            const goal = TargetEvaluator.pickTarget(f, at, map, 30000);
            if (!goal) break;
            const path = roadRegistry.findPath(at, goal.targetId)!, from = by.get(at);
            for (let k = 1; k < path.coordinates.length; k++) {
                const [x0, y0] = path.coordinates[k - 1], [x1, y1] = path.coordinates[k];
                const dx = ((x1 - x0 + 540) % 360) - 180, len = Math.hypot(dx, y1 - y0), n = Math.max(1, Math.ceil(len / 0.1));
                for (let j = 0; j < n; j++) {
                    const lat = y0 + (y1 - y0) * (j + 0.5) / n, lng = x0 + dx * (j + 0.5) / n;
                    sum[1] += len / n;
                    if (use({ lat, lng, sea: path.seaFlags[k], toHomeKm: Math.hypot(lat - from.lat, lng - from.lng) * 111 })) sum[0] += len / n;
                }
            }
            const c = by.get(goal.targetId);
            taken.push([c, c.factionId]);
            c.factionId = f;
            at = goal.targetId;
        }
        for (const [c, old] of taken) c.factionId = old;
    }
}
const share = [...hit].map(([c, [a, b]]) => [c, Math.round(a / b * 100)] as const).sort((a, b) => b[1] - a[1]);
console.log(`路上用得上的占几成：${share.map(([c, p]) => `${c} ${p}%`).join('、')}`);
for (const [c, p] of share) assert.ok(p >= 10, `${c} 的特长路上只有 ${p}% 用得上，等于没有`);
console.log('文化特长自检通过');
