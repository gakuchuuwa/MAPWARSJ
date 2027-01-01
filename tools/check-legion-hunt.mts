/**
 * 军团追击自检：走真的行为树节点和真路网，在几百条直连道路上各摆一次「我军去打下一座城、敌军跟在后面」。
 *   · 只有跟随军团追：身后行军中的敌军，要掉头去打；别的军团照旧走自己的路；
 *   · 打不起来的不追：豁免行军的、经典战配好对手的、玩家的盟友、在跟第三方打的、兵力超我三倍的；
 *   · 追到一半对方变成打不起来的，当场放手，接着去打原来那座城；
 *   · 敌军照走自己的路，跟随军团掉头后碰得上；
 *   · 镜头中途换去跟别的军团，当场放手；
 *   · 附近没有敌军、刚打下的城又丢了：回头夺一次，走得到；过了半路、夺过一次、守军超三倍、没被跟随、盟友占的、历史模式都不回头。
 * 用法：npm test -- legion-hunt
 */
import assert from 'node:assert/strict';

const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { localStorage: store, window: globalThis });
const { CITIES_V2 } = await import('../src/data/cities_v2');
const { roadRegistry } = await import('../src/roads/RoadRegistry');
const { FindTarget, HasTarget, MoveToTarget } = await import('../src/ai/bt/LegionBehaviors');
const { LandSeaSystem } = await import('../src/world/land-sea');
const { setGameModeProvider, setGeneralOnStageProvider } = await import('../src/data/generalOnStage') as any;
LandSeaSystem.isSeaAt = () => false;   // Node 里没有 Image
let mode = 'melee';
setGameModeProvider(() => mode);
setGeneralOnStageProvider?.(() => true);
if (!roadRegistry.isInitialized()) roadRegistry.initialize(CITIES_V2 as never);

type P = { lat: number; lng: number };
const dist = (a: P, b: P): number => Math.hypot(a.lat - b.lat, a.lng - b.lng);
const cities = new Map<string, any>(CITIES_V2.map((c) => [c.id, { ...c, latitude: c.lat, longitude: c.lng, factionId: 'neutral', troops: 9000 }]));
const at = (id: string): P => ({ lat: cities.get(id).lat, lng: cities.get(id).lng });
let armies: any[] = [], followed = 'us';
const along = (line: P[], d: number): P => {
    for (let i = 1; i < line.length; i++) {
        const s = dist(line[i - 1], line[i]);
        if (d <= s) return { lat: line[i - 1].lat + (line[i].lat - line[i - 1].lat) * d / s, lng: line[i - 1].lng + (line[i].lng - line[i - 1].lng) * d / s };
        d -= s;
    }
    return { ...line[line.length - 1] };
};
const lm: any = {
    getArmies: () => armies, isCityBeingSieged: () => false, getActiveSiegeCityIdForArmy: () => null, isFollowedLegion: (a: any) => a.id === followed,
    getSpatialRegistry: () => ({ getArmiesInRadius: (lat: number, lng: number, r: number) => armies.filter((a) => dist(a.at, { lat, lng }) <= r) }),
    moveLegionToCity(a: any, id: string) {
        const p = roadRegistry.getFullPathToCity(a.at, id, roadRegistry.getNearestCityId(a.at.lat, a.at.lng) ?? undefined);
        if (p.length < 2) return false;
        a.path = p.slice(1).map((q) => ({ lat: q.lat, lng: q.lng }));
        return true;
    },
};
const general = 'han_d_liubang';
const army = (id: string, faction: string, pos: P, home: string): any => {
    const a: any = { id, name: id, type: 'legion', generalId: general, at: { ...pos }, path: [], troops: 20000, homeCityId: home, fighting: false, isScriptArmy: true, isDestroyed: false, target: null, retakenCityIds: new Set<string>(),
        getTroops: () => a.troops, getFactionId: () => faction, getHomeFactionId: () => faction, getSourceCityId: () => home, getPosition: () => a.at, getIsInCombat: () => a.fighting,
        setTargetCity: (c: any) => { a.target = c; }, getTargetCity: () => a.target, stopMovement: () => { a.path = []; }, isIdle: () => !a.path.length, isBlocked: () => false };
    return a;
};
const context = (a: any, goal: string): any => ({ army: a, cityManager: { getCity: (id: string) => cities.get(id), getCities: () => [...cities.values()] }, legionManager: lm,
    recentFailedTargets: new Map(), decisionLogCooldown: new Map(), moveFailureLogCooldown: new Map(), btLogThrottle: new Map(),
    strategicTargetCityId: goal, strategicTargetArmyId: null, targetCityId: null, targetPosition: null, huntBlockedSinceMs: null });
const step = (a: any, d: number): void => {
    while (d > 0 && a.path.length) {
        const s = dist(a.at, a.path[0]);
        if (s <= d) { a.at = a.path.shift(); d -= s; } else { a.at = { lat: a.at.lat + (a.path[0].lat - a.at.lat) * d / s, lng: a.at.lng + (a.path[0].lng - a.at.lng) * d / s }; d = 0; }
    }
};

let scenes = 0, hunted = 0, met = 0, retaken = 0;
const lostWay: string[] = [];
const missed: string[] = [], apart: string[] = [];
for (const c of CITIES_V2) {
    if (scenes >= 300) break;
    const next = roadRegistry.getConnectedCities(c.id).find((n: string) => cities.has(n) && dist(at(c.id), at(n)) > 0.9 && dist(at(c.id), at(n)) < 2);
    if (!next) continue;
    const road = roadRegistry.getFullPathToCity(at(c.id), next, c.id);
    if (road.length < 2) continue;
    // 我军刚打下 c，出城 0.6 度去打 next；敌军跟在后面 0.45 度
    cities.get(c.id).factionId = 'us'; cities.get(next).factionId = 'foe';
    const set = (): [any, any, any] => {
        const me = army('us', 'us', along(road, 0.6), c.id), foe = army('foe', 'foe', along(road, 0.15), next);
        armies = [me, foe];
        lm.moveLegionToCity(me, next); lm.moveLegionToCity(foe, c.id);
        return [me, foe, context(me, next)];
    };
    let [me, foe, ctx] = set();
    if (dist(me.at, foe.at) < 0.25) { cities.get(c.id).factionId = cities.get(next).factionId = 'neutral'; continue; }
    scenes++;
    HasTarget.tick(ctx);
    const label = `${c.name}→${cities.get(next).name}`;
    if (ctx.strategicTargetArmyId === 'foe') {
        hunted++;
        assert.equal(ctx.strategicTargetCityId, next, `${label} 追击把要打的城忘了`);
        const back = context(foe, c.id);
        HasTarget.tick(back);
        assert.equal(back.strategicTargetArmyId, null, `${label} 没被跟随的军团也去追了`);
        let ok = false;
        for (let i = 0; i < 1000 && !ok; i++) {
            for (const x of [ctx, back]) if (HasTarget.tick(x) === 'SUCCESS') MoveToTarget.tick(x);
            step(me, 0.01); step(foe, 0.01);
            ok = dist(me.at, foe.at) <= 0.2 || (!foe.path.length && dist(me.at, foe.at) < 0.25);   // 敌军到了城下就开打攻城，我军已在跟前
        }
        if (ok) met++; else apart.push(label);
    } else missed.push(label);

    const refuse = (why: string, patch: (m: any, f: any) => void): void => {
        followed = 'us';
        [me, foe, ctx] = set();
        patch(me, foe);
        HasTarget.tick(ctx);
        assert.equal(ctx.strategicTargetArmyId, null, `${label} 去追${why}`);
        followed = 'us';
        [me, foe, ctx] = set();
        ctx.strategicTargetArmyId = 'foe';
        if (why.includes('三倍')) return;   // 开追以后不再比兵力
        patch(me, foe);
        HasTarget.tick(ctx);
        assert.ok(ctx.strategicTargetArmyId === null && ctx.strategicTargetCityId === next, `${label} 追到一半不放手：${why}`);
    };
    refuse('豁免行军的', (_m, f) => { f.scriptMarchExempt = true; });
    refuse('别人（自己正豁免行军）', (m) => { m.scriptMarchExempt = true; });
    refuse('经典战配好对手的', (_m, f) => { f.isFirstBattleFieldEnemy = true; f.firstBattlePairHeroId = 'x'; });
    refuse('经典战攻城的敌军', (_m, f) => { f.isFirstBattleSiegeEnemy = true; });
    refuse('在跟第三方打的', (_m, f) => { f.fighting = true; });
    refuse('兵力超三倍的', (_m, f) => { f.troops = 60001; });
    (globalThis as any).game = { playerHero: { isAlliedPair: () => true } };
    refuse('盟友', () => {});
    delete (globalThis as any).game;
    refuse('敌军（镜头没跟着它）', () => { followed = 'other'; });
    followed = 'us';

    // 刚打下的 c 又叫人夺了去，附近没有敌军
    const len = road.slice(1).reduce((s, p, i) => s + dist(road[i], p), 0);
    const lose = (patch: (m: any) => void = () => {}, d = 0.3): any => {
        cities.get(c.id).factionId = 'foe';
        me = army('us', 'us', along(road, d), next); me.homeCityId = undefined; me.getSourceCityId = () => 'home'; cities.set('home', { id: 'home', name: '老家', latitude: 0, longitude: 0, factionId: 'us', troops: 9000 }); me.lastWonCityId = c.id;
        armies = [me]; lm.moveLegionToCity(me, next);
        patch(me);
        return ctx = context(me, next);
    };
    HasTarget.tick(lose());
    assert.equal(ctx.strategicTargetCityId, c.id, `${label} 刚打下的城丢了没回头`);
    let back = false;
    for (let i = 0; i < 1000 && !back; i++) { if (HasTarget.tick(ctx) === 'SUCCESS') MoveToTarget.tick(ctx); step(me, 0.01); back = dist(me.at, at(c.id)) < 0.3 && i > 0; }
    if (back) retaken++; else lostWay.push(label);
    cities.get(c.id).factionId = 'us'; ctx.strategicTargetCityId = next;
    HasTarget.tick(ctx);
    cities.get(c.id).factionId = 'foe';
    HasTarget.tick(ctx);
    assert.equal(ctx.strategicTargetCityId, next, `${label} 同一座城回头两次`);
    const stay = (why: string, patch?: (m: any) => void, d?: number): void => { HasTarget.tick(lose(patch, d)); assert.equal(ctx.strategicTargetCityId, next, `${label} ${why}还回头`); };
    if (dist(along(road, len * 0.8), at(c.id)) > dist(along(road, len * 0.8), at(next))) stay('过了半路', undefined, len * 0.8);
    stay('打不过', () => { cities.get(c.id).troops = 60001; }); cities.get(c.id).troops = 9000;
    stay('没被跟随', () => { followed = 'other'; }); followed = 'us';
    stay('正赶赴经典战', (m) => { m.scriptMarchExempt = true; });
    stay('历史模式', () => { mode = 'centenarian'; }); mode = 'melee';
    (globalThis as any).game = { playerHero: { isAlliedPair: () => true } }; stay('盟友占的'); delete (globalThis as any).game;
    lose(); ctx.strategicTargetCityId = null;
    FindTarget.tick(ctx);
    assert.equal(ctx.strategicTargetCityId, c.id, `${label} 重新选城时没去夺回`);
    cities.delete('home');
    cities.get(c.id).factionId = cities.get(next).factionId = 'neutral';
}
console.log(`回头夺城：${scenes} 处，走得到的 ${retaken}`);
if (lostWay.length) console.log(`走不到：${lostWay.slice(0, 12).join('、')}`);
assert.equal(lostWay.length, 0, '回头夺城却走不到');
console.log(`军团追击：${scenes} 处，掉头去打的 ${hunted}，碰得上的 ${met}`);
if (missed.length) console.log(`没掉头：${missed.slice(0, 12).join('、')}`);
if (apart.length) console.log(`碰不上：${apart.slice(0, 12).join('、')}`);
assert.ok(scenes >= 100, '场面太少');
assert.equal(missed.length, 0, '身后跟着敌军还往前走');
assert.equal(apart.length, 0, '掉头去打却碰不上');
process.exit(0);
