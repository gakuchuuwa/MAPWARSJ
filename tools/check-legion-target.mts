/**
 * 乱斗军团选目标自检：选出来的合不合情理。每家从首都出发连打 6 座，看每次选的目标：
 *   · 就是眼前打得到的那座，不隔着别的敌城；
 *   · 不会放着又近又弱得多的城不打。守军按城随机 2 千～6 万，军团 3 万；
 * 另报本文化占几成、眼前最近的敌城是本文化的占几成，只看不判。
 * 用法：npm test -- legion-target
 */
import assert from 'node:assert/strict';

const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { localStorage: store, window: globalThis });
const { buildMeleeRoster, fillMeleeOwners, rollMeleePassGuards, rollMeleeSeats } = await import('../src/events/meleeSeating');
const { CITIES_V2 } = await import('../src/data/cities_v2');
const { roadRegistry } = await import('../src/core/RoadRegistry');
const { TargetEvaluator } = await import('../src/ai/TargetEvaluator');
const { LandSeaSystem } = await import('../src/world/land-sea');
LandSeaSystem.isSeaAt = () => false;   // Node 里没有 Image
if (!roadRegistry.isInitialized()) roadRegistry.initialize(CITIES_V2 as never);

const roster = buildMeleeRoster(), seats = rollMeleeSeats(roster), owners = fillMeleeOwners(roster, seats, rollMeleePassGuards(roster, seats));
const base = CITIES_V2.map((c) => ({ ...c, latitude: c.lat, longitude: c.lng, factionId: owners.get(c.id) ?? 'panshu', troops: 2000 + Math.floor(Math.random() * 58000) }));
let picks = 0, kin = 0, nearestKin = 0, ms = 0;
const kms: number[] = [], homeKm: number[] = [];
for (const [f, seat] of seats) {
    const style = roster.factions.get(f)!.culture;
    const cities: any[] = base.map((c) => ({ ...c }));
    const by = new Map(cities.map((c) => [c.id, c]));
    let at = seat;
    for (let i = 0; i < 6; i++) {
        const km = roadRegistry.getRoadDistancesKmFrom(at);
        const reach = cities.filter((c) => c.factionId !== f && km.has(c.id)).map((c) => ({ targetId: c.id, distanceKm: km.get(c.id)! }))
            .sort((a, b) => a.distanceKm - b.distanceKm);
        if (!reach.length) break;
        const t = performance.now();
        const goal = TargetEvaluator.pickTarget(f, at, cities, 30000)!;
        ms += performance.now() - t;
        const first = roadRegistry.resolveFirstHostileCityOnPath(f, at, goal.targetId, (id) => by.get(id)?.factionId);
        assert.equal(first, goal.targetId, `${f} 的目标隔着别的敌城：${by.get(goal.targetId).name}`);
        const troopsOf = (id: string) => by.get(id).troops as number;
        const better = reach.find((s) => s.distanceKm * 1.5 < goal.distanceKm && troopsOf(s.targetId) <= troopsOf(goal.targetId)
            && roadRegistry.resolveFirstHostileCityOnPath(f, at, s.targetId, (id) => by.get(id)?.factionId) === s.targetId);
        assert.ok(!better, `${f} 放着又近又弱的 ${better && by.get(better.targetId).name} 不打，去打 ${by.get(goal.targetId).name}`);
        picks++;
        kms.push(goal.distanceKm);
        if (by.get(goal.targetId).buildingStyle === style) kin++;
        if (by.get(reach[0].targetId).buildingStyle === style) nearestKin++;
        by.get(goal.targetId).factionId = f;
        at = goal.targetId;
    }
    homeKm.push(roadRegistry.getRoadDistancesKmFrom(seat).get(at) ?? 0);
}
kms.sort((a, b) => a - b);
homeKm.sort((a, b) => a - b);
console.log(`选目标 ${picks} 次：本文化 ${(kin / picks * 100).toFixed(0)}%（最近的敌城本来就是本文化的占 ${(nearestKin / picks * 100).toFixed(0)}%）；`
    + `路程中位 ${kms[kms.length >> 1] | 0}、九成 ${kms[kms.length * 0.9 | 0] | 0}、最远 ${kms[kms.length - 1] | 0} km，超过 1000 km ${kms.filter((k) => k > 1000).length} 次；连打 6 座后离首都中位 ${homeKm[homeKm.length >> 1] | 0}、九成 ${homeKm[homeKm.length * 0.9 | 0] | 0} km；每次 ${(ms / picks).toFixed(2)} ms`);
