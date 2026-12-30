/**
 * 军团沿路遇到敌城必打，走海路、折返、打平以后都一样：走真的行军规划代码（LegionRoadMarch、LegionManager.findHostileCityInZOC）。
 * 🔴 [2026-12-30 主人「怎么军团去目标城的时候，路过不开战呀」「不要留任何跳据点的逻辑，因为现在史实战役都直接去战场」]
 * 用法：npm test -- march-no-bypass
 */
import assert from 'node:assert/strict';

const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, insertBefore() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => node(), querySelectorAll: () => [] });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { window: globalThis, devicePixelRatio: 1, screen: {}, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
    document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null }, addEventListener() {}, removeEventListener() {},
    location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }) });
const { moveLegionToCity } = await import('../src/legion/march/LegionRoadMarch');
const { LegionManager } = await import('../src/legion/LegionManager');
const { roadRegistry } = await import('../src/roads/RoadRegistry');
const { nearestPointOnPolyline } = await import('../src/core/DistanceUtils');
const { GameConfig } = await import('../src/config/GameConfig');
const { CITIES_V2 } = await import('../src/data/cities_v2');

if (!roadRegistry.isInitialized()) roadRegistry.initialize(CITIES_V2 as never);
const cities = new Map<string, any>(CITIES_V2.map((c) => [c.id, { ...c, latitude: c.lat, longitude: c.lng, factionId: 'foe' }]));
const byName = (name: string): any => { const c = CITIES_V2.find((x) => x.name === name); assert.ok(c, `据点表里没有${name}`); return cities.get(c.id); };
const posOf = (c: any) => ({ lat: c.latitude, lng: c.longitude });
const cityManager: any = { getCity: (id: string) => cities.get(id), getCities: () => cities.values() };
const army = (home: any, over: any = {}): any => {
    const a: any = {
        id: 'a', name: '出征军', homeCityId: home.id, lastPath: [], target: null, route: null, isOnSea: false,
        pos: posOf(home), getPosition: () => a.pos, getFactionId: () => 'me', getHomeFactionId: () => 'me', getSourceCityId: () => a.homeCityId, hasSavedMarchState: () => false,
        setTargetCity: (t: any) => { a.target = t; }, getTargetCity: () => a.target, moveAlongPath: (p: any) => { a.route = p; }, isIdle: () => true, isPostBattleResting: () => false, stopMovement() {}, getTroops: () => 9000,
    };
    return Object.assign(a, over);
};
const deps: any = { cityManager, roadFailureLogCooldown: new Map(), marchDiagLogCooldown: new Map(), triggerSiege: () => {} };
const own = (...mine: any[]): void => { for (const c of cities.values()) c.factionId = 'foe'; for (const c of mine) c.factionId = 'me'; };
const RING = GameConfig.SIEGE.COMBAT_RADIUS;
const lm: any = Object.create(LegionManager.prototype);
lm.cityManager = cityManager;
// 一度一格的索引，跟游戏里一样只看附近几格，不逐城全扫
const grid = new Map<string, any[]>(), cell = (lat: number, lng: number): string => `${Math.floor(lat)},${Math.floor(lng)}`;
for (const c of cities.values()) { const k = cell(c.latitude, c.longitude); grid.set(k, [...grid.get(k) ?? [], c]); }
const nearby = (lat: number, lng: number): any[] => { const out: any[] = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push(...grid.get(cell(lat + i, lng + j)) ?? []); return out; };
lm.spatialRegistry = { getCitiesInRadius: (lat: number, lng: number, r: number) => nearby(lat, lng).filter((x) => Math.hypot(x.latitude - lat, x.longitude - lng) <= r) };
/** 照这一程一步步走，返回先打的城，和开打之前已经从攻城圈里走过去的敌城 */
const walk = (a: any): { fought: string | null; skipped: string[] } => {
    const STEP = 0.2, trail = [{ ...a.pos }];   // 每步 0.2 度，比最快的倍速一帧还远
    let fought: any = null;
    for (const p of a.route) {
        while (!fought) {
            const from = a.pos, d = Math.hypot(p.lat - from.lat, p.lng - from.lng);
            if (d < 1e-6) break;
            const k = Math.min(1, STEP / d);
            a.pos = { lat: from.lat + (p.lat - from.lat) * k, lng: from.lng + (p.lng - from.lng) * k };
            fought = lm.findHostileCityInZOC(a, from);
            trail.push(fought ? from : a.pos);
        }
        if (fought) break;
    }
    // 没进圈就走完了：停在目标城下，由抵达那一支开战
    if (!fought && a.target.factionId === 'foe' && Math.hypot(a.pos.lat - a.target.latitude, a.pos.lng - a.target.longitude) <= 0.2) fought = a.target;
    const skipped = trail.length < 2 ? [] : [...new Set(trail.flatMap((p) => nearby(p.lat, p.lng)))].filter((c) => c.factionId === 'foe' && c !== fought
        && (nearestPointOnPolyline(posOf(c), trail)?.distance ?? 9) <= RING - 0.005).map((c) => c.name);
    return { fought: fought?.name ?? null, skipped };
};

// —— 主人截图那一种：赤间关出发打下大阪，再去寿春，沿来路折返，过了赤间关还有金石馆挡着 ——
own(byName('赤间关'), byName('松山'), byName('能岛城'), byName('大阪'));
{
    const osaka = byName('大阪'), guan = byName('赤间关'), a = army(osaka);
    a.lastPath = roadRegistry.getFullPathToCity(posOf(guan), osaka.id, guan.id);
    a.pos = { ...a.lastPath[a.lastPath.length - 2] };
    assert.ok(moveLegionToCity(deps, a, byName('寿春').id));
    const end = a.route[a.route.length - 1], shila = byName('金石馆');
    console.log(`大阪折返去寿春：这一程打【${a.target.name}】，路径终点 ${end.lat.toFixed(2)},${end.lng.toFixed(2)}`);
    assert.equal(a.target.name, '金石馆', '折返时越过了沿路的敌城');
    assert.ok(Math.hypot(end.lat - shila.latitude, end.lng - shila.longitude) <= 0.2, '路径没停在敌城下');
    assert.deepEqual(walk(a), { fought: '金石馆', skipped: [] });
}
// —— 全图抽样：随机出发、打下一座再去别处，不管直走还是折返，一程之内不许越过敌城 ——
{
    let seed = 7, turned = 0, legs = 0;
    const rnd = (n: number): number => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
    const all = CITIES_V2.map((c) => cities.get(c.id)), bad: string[] = [];
    while (legs < 150) {
        const from = all[rnd(all.length)], to = all[rnd(all.length)], near = all.filter((c) => c !== from && Math.hypot(c.latitude - from.latitude, c.longitude - from.longitude) < 6);
        if (from === to || !near.length || Math.hypot(to.latitude - from.latitude, to.longitude - from.longitude) > 40) continue;
        const via = near[rnd(near.length)];
        const lead = roadRegistry.getFullPathToCity(posOf(from), via.id, from.id);
        if (via === to || lead.length < 3) continue;
        own(from, via);
        // 来路上的城都已经打下
        for (const c of all) if ((nearestPointOnPolyline(posOf(c), lead)?.distance ?? 9) <= RING) c.factionId = 'me';
        if (to.factionId === 'me') continue;
        const a = army(via, { homeCityId: from.id, lastPath: lead, pos: { lat: lead[lead.length - 2].lat, lng: lead[lead.length - 2].lng } });
        if (Math.hypot(a.pos.lat - via.latitude, a.pos.lng - via.longitude) > 0.3) a.pos = { lat: via.latitude + 0.05, lng: via.longitude };
        const before = a.lastPath;
        if (!moveLegionToCity(deps, a, to.id) || !a.route) continue;
        legs++;
        if (a.lastPath !== before && a.lastPath.length && nearestPointOnPolyline(posOf(from), a.lastPath)!.distance < 0.05) turned++;
        const r = walk(a);
        if (r.skipped.length || !r.fought) bad.push(`${from.name}→${via.name}→${to.name}：这一程打${r.fought}，越过了${r.skipped.join('、')}`);
    }
    console.log(`抽 ${legs} 程，回头经过出发地的 ${turned} 程，越过敌城的 ${bad.length} 程`);
    assert.deepEqual(bad.slice(0, 8), []);
}
// —— 开进敌城范围就地攻城：船也一样，出征、回家、刚打平都不放过；倍速一帧跨过去也查得到 ——
{
    own(byName('大阪'));
    const c = byName('金石馆');
    const at = (dLng: number) => ({ lat: c.latitude, lng: c.longitude + dLng });
    const sail = (over: any): any => army(byName('大阪'), { isOnSea: true, isIdle: () => false, pos: at(-0.1), target: byName('寿春'), ...over });
    const met = (a: any, from = at(-0.12)) => lm.findHostileCityInZOC(a, from)?.name ?? null;
    assert.equal(met(sail({})), '金石馆', '船从敌港边上开过去，没打');
    assert.equal(met(sail({ isOnSea: false })), '金石馆', '陆路没打');
    assert.equal(met(sail({ target: byName('大阪') })), '金石馆', '回自家据点的船放过了敌港');
    assert.equal(met(sail({ lastDrawCityId: c.id })), '金石馆', '打平过的城被放过了');
    assert.equal(met(sail({ pos: at(0.25) }), at(-0.25)), '金石馆', '一帧跨过整个攻城圈，没查到');
    c.factionId = 'me';
    assert.equal(met(sail({})), null, '自己的城也拦');
}
console.log('沿路敌城必打通过');
process.exit(0);
