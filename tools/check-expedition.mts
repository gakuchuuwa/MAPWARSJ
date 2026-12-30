/**
 * 远征模式：走真的开局、起兵、换目标、选路代码，把 69 个文化打一轮。
 *   · 只合并 16 家正统王朝，其余势力照旧；武将带的仍是本朝的兵；乱斗、远征来回切互不留痕；
 *   · 五员名将五万兵，不从城里抽；从最近的华夏据点出发；
 *   · 每个文化先打大城，再中城、小城、城寨、关隘；打下才换下一个；69 个都打过才从头轮；
 *   · 打光了换人再打同一座；首都丢了也不回头；沿路的敌城照打。
 *   · 远征已关闭（2026-12-30）：下拉没有、切不进去、远征存档不读；玩法照查，重开时能直接用。
 * 用法：npm test -- expedition
 */
import assert from 'node:assert/strict';

const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
let dialog: any = null;
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { window: globalThis, devicePixelRatio: 1, screen: { deviceXDPI: 1, logicalXDPI: 1 }, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
    document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: (id: string) => id === 'player-dialogue-overlay' && dialog ? node() : null }, addEventListener() {}, removeEventListener() {},
    location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }) });
const { PlayerQuestSystem, style62OfCity } = await import('../src/player/PlayerQuestSystem');
const { OPENING_PLAN, EXPEDITION_OPEN } = await import('../src/player/OpeningPlan');
const { setGameModeProvider } = await import('../src/data/generalOnStage');
const melee = await import('../src/events/meleeRandomOwners');
const { HUAXIA, HUAXIA_DYNASTIES, pickExpeditionTeam } = await import('../src/events/expedition');
const { getFactionIdOfGeneral, getGeneralOwnFactionId } = await import('../src/data/FactionGenerals');
const { getLegionNameOfGeneral } = await import('../src/types/CultureFormations');
const { FACTIONS } = await import('../src/data/factions');
const { CITIES_V2 } = await import('../src/data/cities_v2');
const { roadRegistry } = await import('../src/roads/RoadRegistry');
const { FindTarget, HasTarget, IsHomeUnderAttack, IsWeakLegion } = await import('../src/ai/bt/LegionBehaviors');

assert.equal(OPENING_PLAN, 'melee', '开局默认不是乱斗');
assert.equal(EXPEDITION_OPEN, false, '远征模式应当关闭');
{
    const { PlayerHero } = await import('../src/player/PlayerHero');
    const { GameSaveManager } = await import('../src/app/GameSaveManager');
    const h: any = { autoPlan: 'centenarian', travelPointLabel: null, emitChange() {} };
    PlayerHero.prototype.setAutoPlan.call(h, 'expedition');
    assert.equal(h.autoPlan, 'melee', '远征关闭后还能切进去');
    let touched = false;
    const app: any = new Proxy({}, { get: () => { touched = true; return undefined; } });
    assert.throws(() => new GameSaveManager(app).restore({ version: 1, melee: { expedition: true } } as never), /远征模式已关闭/);
    assert.ok(!touched, '拒读远征存档时已经动了眼前这局');
}
assert.equal(HUAXIA_DYNASTIES.size, 16);
for (const f of ['jianwen', 'wuzhou_d', 'hou_zhou', 'zhou', 'longwu', 'ming_zheng', 'shang', 'nanqi']) {
    assert.ok(!HUAXIA_DYNASTIES.has(f), `${f}应从华夏剔除`);
}
for (const f of HUAXIA_DYNASTIES) assert.ok(FACTIONS.some((x) => x.id === f), `没有这家势力：${f}`);

setGameModeProvider(() => 'melee');
if (!roadRegistry.isInitialized()) roadRegistry.initialize(CITIES_V2 as never);
const noop = (): void => {};
const cities = new Map<string, any>(CITIES_V2.map((c) => [c.id, { ...c, latitude: c.lat, longitude: c.lng, troops: 20000 }]));
const manager: any = {
    onOwnerChanged: null, getCities: () => [...cities.values()], getCity: (id: string) => cities.get(id), getFactionName: (id: string) => FACTIONS.find((f) => f.id === id)?.name ?? id,
    getCitiesByFaction: (f: string) => [...cities.values()].filter((c) => c.factionId === f), updateCityLabel: noop,
    updateCity(id: string, patch: any) { const was = cities.get(id); cities.set(id, { ...was, ...patch }); if (patch.factionId && patch.factionId !== was.factionId) this.onOwnerChanged?.(id, was.factionId, patch.factionId); },
};
let now = 0;
melee.setMeleeTimeSource(() => now);
const owners = (): Set<string> => new Set([...cities.values()].map((c) => c.factionId));

// —— 乱斗 → 远征 → 乱斗 → 远征：各是各的 ——
melee.syncMeleeRandomOwners(manager, 'melee');
assert.ok(!melee.isExpedition() && !owners().has(HUAXIA) && owners().has('tang'));
assert.equal(getFactionIdOfGeneral('han_d_liubang'), 'han_d');
melee.syncMeleeRandomOwners(manager, 'expedition');
assert.ok(melee.isExpedition() && melee.isMeleeWorld() && owners().has(HUAXIA));
melee.syncMeleeRandomOwners(manager, 'melee');
assert.ok(!owners().has(HUAXIA) && owners().has('tang') && getFactionIdOfGeneral('han_d_liubang') === 'han_d', '切回乱斗还留着华夏');
melee.syncMeleeRandomOwners(manager, 'expedition');
for (const f of HUAXIA_DYNASTIES) assert.ok(!owners().has(f) && !melee.meleeSeatOf(f), `${f}没有并进华夏`);
for (const f of ['jianwen', 'wuzhou_d', 'hou_zhou', 'zhou', 'longwu', 'ming_zheng', 'shang', 'nanqi']) {
    assert.ok(melee.meleeSeatOf(f), `${f}剔除后没有独立成立`);
}
assert.ok(owners().size > 850, `登场的势力只有 ${owners().size} 家`);
const huaxiaCities = manager.getCitiesByFaction(HUAXIA).length, capital = melee.meleeSeatOf(HUAXIA)!;
assert.ok(huaxiaCities > 60 && huaxiaCities < 200, `华夏开局 ${huaxiaCities} 座城`);
assert.equal(melee.meleeCapitalOf(HUAXIA), capital);
assert.deepEqual([getFactionIdOfGeneral('han_d_liubang'), getGeneralOwnFactionId('han_d_liubang')], [HUAXIA, 'han_d']);
assert.equal(getLegionNameOfGeneral(HUAXIA, 'han_d_liubang'), getLegionNameOfGeneral('han_d', 'han_d_liubang'), '刘邦带的不是汉军');
const famous = melee.idleExpeditionGenerals(new Set());
assert.ok(famous.length > 150 && famous.every((g) => melee.isMeleeFamous(g) && HUAXIA_DYNASTIES.has(getGeneralOwnFactionId(g)!)), `华夏名将 ${famous.length} 位`);
for (const g of famous) assert.equal(getLegionNameOfGeneral(HUAXIA, g), getLegionNameOfGeneral(getGeneralOwnFactionId(g)!, g), `${g}并进华夏后换了兵`);

// —— 起兵、换目标 ——
let armies: any[] = [], hostId: string | null = null, me = { lat: cities.get(capital).lat, lng: cities.get(capital).lng }, going: string | null = null;
const lm: any = {
    getArmies: () => armies, getLegionById: (id: string) => armies.find((a) => a.id === id), isCityBeingSieged: () => false, getActiveSiegeCityIdForArmy: () => null,
    getActiveGeneralIds: () => new Set(armies.filter((a) => !a.isDestroyed).flatMap((a) => [a.generalId, ...a.staffGeneralIds])), getArmiesInRadius: () => [],
    createLegion: (p: any, troops: number, f: string, name: string, _a: unknown, _t: unknown, home: string, g: string) => {
        const a: any = { id: `a${armies.length}`, type: 'legion', name, troops, generalId: g, staffGeneralIds: [], homeCityId: home, expeditionCityId: null, isDestroyed: false, at: { ...p },
            getTroops: () => a.troops, getFactionId: () => f, getHomeFactionId: () => f, getSourceCityId: () => home, getPosition: () => a.at, getIsInCombat: () => false, setTargetCity: noop, getTargetCity: () => null, stopMovement: noop, disband() { a.isDestroyed = true; } };
        armies.push(a);
        return a;
    },
    moveLegionToCity: () => true,
};
const hero: any = { autoPlan: 'expedition', getPosition: () => me, isAttached: () => hostId != null, travelToCity: (id: string) => { going = id; return true; }, travelToArmy: (id: string) => { going = id; return true; }, joinFaction: noop, attachTo: (a: any) => { hostId = a.id; } };
const make = (): any => Object.assign(Object.create(PlayerQuestSystem.prototype), {
    quest: null, changeListeners: new Set(), declinedGenerals: new Set(), visitedGenerals: new Set(), visited: new Set(), visitedStyles: new Set(), joinedLegions: new Set(), joinedLeads: new Set(), beatenCultures: new Set(), firstTargets: new Map(), leadHostId: null, borderMuster: null, headingLead: null, headingLeadTries: 0, initialFaction: new Map(),
    lastStyleAnchor: null, expeditionCityId: null, emitChange: noop,
    deps: { legionManager: lm, cityManager: manager, hero, notify: noop, closeDialogue: () => { dialog = null; }, ensureUnpaused: noop, kickLegionAi: noop, showDialogue: (d: any) => { dialog = d; } },
});
const self = make();
const launch = (): any => {
    going = dialog = null;
    self.autoTravelToBestCity();
    const from = cities.get(going!);
    assert.equal(from?.factionId, HUAXIA, '不是从华夏据点出发');
    const road = roadRegistry.getRoadDistancesKmFrom(roadRegistry.getNearestCityId(me.lat, me.lng, 30)!);
    assert.ok(manager.getCitiesByFaction(HUAXIA).every((c: any) => (road.get(c.id) ?? Infinity) >= road.get(from.id)!), '不是最近的华夏据点');
    const men = from.troops;
    self.onArrive(from);
    const asked = dialog;
    going = null;
    self.autoTravelToBestCity();
    assert.ok(going === null && dialog === asked, '对话开着又去找城，倒计时会一直重来');
    dialog.options[0].onPick();
    const a = lm.getLegionById(hostId);
    assert.deepEqual([a.troops, a.getFactionId(), a.staffGeneralIds.length, cities.get(from.id).troops], [50000, HUAXIA, 4, men], '不是五员名将五万兵，或动了城里的兵');
    const squad = [a.generalId, ...a.staffGeneralIds];
    assert.ok(squad.every((g: string) => melee.isMeleeFamous(g)), '有不是名将的');
    assert.equal(new Set(squad.map((g: string) => getGeneralOwnFactionId(g))).size, 1, '有够 5 名将的王朝时没优先同势力五人队');
    return a;
};
const context = (a: any): any => ({ army: a, cityManager: manager, legionManager: lm, recentFailedTargets: new Map(), decisionLogCooldown: new Map(), moveFailureLogCooldown: new Map(), btLogThrottle: new Map(), strategicTargetCityId: null, strategicTargetArmyId: null, targetCityId: null, targetPosition: null, huntBlockedSinceMs: null, postBattleFoeArmyId: null });
const RANKS = ['big_city', 'medium_city', 'small_city', 'stockade', 'pass'];
const best = (culture: string): number => Math.min(...[...cities.values()].filter((c) => c.factionId !== HUAXIA && style62OfCity(c) === culture).map((c) => RANKS.indexOf(c.type)));

let army = launch();
const first = army.expeditionCityId, team = [army.generalId, ...army.staffGeneralIds].sort();
// 打光了：换五员，还打这一座
army.isDestroyed = true; hostId = null; self.quest = null;
melee.restMeleeGenerals([army.generalId, ...army.staffGeneralIds]);
army = launch();
assert.equal(army.expeditionCityId, first, '打光以后换了目标');
assert.ok([army.generalId, ...army.staffGeneralIds].every((g: string) => !team.includes(g)), '没换人');
// 离队再回来：不另起一支
hostId = null; self.quest = null; going = null;
self.autoTravelToBestCity();
assert.equal(going, army.id, '军团还在，应回军中');
hostId = army.id;

const order: string[] = [], types: Record<string, number> = {};
let steps = 0;
for (let i = 0; i < 69; i++) {
    const goal = cities.get(army.expeditionCityId), culture = style62OfCity(goal)!;
    assert.notEqual(goal.factionId, HUAXIA);
    assert.equal(RANKS.indexOf(goal.type), best(culture), `${culture}没挑最大的城：${goal.name}`);
    types[goal.type] = (types[goal.type] ?? 0) + 1;
    order.push(culture);
    // 首都告急、丢了、兵少，都照奔目标
    const ctx = context(army);
    if (i === 3) { manager.updateCity(capital, { factionId: 'other' }); army.troops = 3000; lm.isCityBeingSieged = (id: string) => id === army.homeCityId; army.weakCheckAfterBattle = true; }
    if (i === 3) {
        assert.deepEqual([IsHomeUnderAttack.tick(ctx), IsWeakLegion.tick(ctx)], ['FAILURE', 'FAILURE'], '远征军回头守城或撤退了');
        army.expeditionCityId = null;
        assert.equal(IsHomeUnderAttack.tick(ctx), 'SUCCESS', '这条检查没造出守城的局面');
        army.expeditionCityId = goal.id;
    }
    HasTarget.tick(ctx); FindTarget.tick(ctx);
    assert.equal(ctx.strategicTargetCityId, goal.id, `没奔着${goal.name}去`);
    if (i === 3) { manager.updateCity(capital, { factionId: HUAXIA }); army.troops = 50000; lm.isCityBeingSieged = () => false; }
    // 一步一步打过去
    for (let hop = 0; cities.get(goal.id).factionId !== HUAXIA; hop++) {
        assert.ok(hop < 200, `打不到${goal.name}`);
        const at = roadRegistry.getNearestCityId(army.at.lat, army.at.lng, 30)!;
        const next = at === goal.id ? at : roadRegistry.resolveFirstHostileCityOnPath(HUAXIA, at, goal.id, (id) => cities.get(id)?.factionId) ?? goal.id;
        self.tickExpedition();
        assert.equal(army.expeditionCityId, goal.id, '没打下就换了目标');
        manager.updateCity(next, { factionId: HUAXIA });
        army.at = { lat: cities.get(next).lat, lng: cities.get(next).lng };
        steps++;
    }
    self.tickExpedition();
}
assert.equal(new Set(order).size, 69, `一轮只打了 ${new Set(order).size} 个文化`);
assert.ok(army.expeditionCityId && cities.get(army.expeditionCityId).factionId !== HUAXIA, '一轮打完没有接着轮');
assert.notEqual(style62OfCity(cities.get(army.expeditionCityId)), order[68], '新一轮头一个又是刚打完的文化');

// —— 选将：5 同势力 → 4+1 → 3+2 → 兜底 ——
{
    const fac = (id: string) => id.split('_')[0];
    const counts = (ids: string[]) => [...ids.reduce((m, id) => m.set(fac(id), (m.get(fac(id)) ?? 0) + 1), new Map<string, number>()).values()].sort((a, b) => b - a);
    // 5 同势力优先
    assert.deepEqual(counts(pickExpeditionTeam(['a_1', 'a_2', 'a_3', 'a_4', 'b_1', 'c_1', 'c_2', 'c_3', 'c_4', 'c_5'], fac)), [5]);
    // 4+1 优先配恰好 1 人的势力
    const t41 = pickExpeditionTeam(['a_1', 'a_2', 'a_3', 'a_4', 'b_1', 'b_2', 'b_3', 'd_1'], fac);
    assert.deepEqual(counts(t41), [4, 1]);
    assert.ok(t41.includes('d_1'), '4+1 没优先配 1 人势力');
    // 3+2 优先配恰好 2 人的势力
    const t32 = pickExpeditionTeam(['a_1', 'a_2', 'a_3', 'b_1', 'b_2', 'b_3', 'c_1', 'c_2'], fac);
    assert.deepEqual(counts(t32), [3, 2]);
    assert.ok(t32.filter((x) => fac(x) === 'c').length === 2, '3+2 没优先配 2 人势力');
    // 只有 <=2 人势力时按人数从多到少凑满
    assert.deepEqual(counts(pickExpeditionTeam(['a_1', 'a_2', 'b_1', 'b_2', 'c_1', 'd_1'], fac)), [2, 2, 1]);
}

// —— 头阵、坐镇：每打完一场（赢、输、打平都算）就换人 ——
{
    const { BattleField } = await import('../src/combat/BattleField'), { meleeSideLineups } = await import('../src/legion/MeleeCorps');
    const unit = (id: string, f: string, ent: any): any => ({ id, name: id, factionId: f, generalId: ent.generalId, unitType: 'army', troops: 50000, isDestroyed: false, getEntity: () => ent, getPosition: () => me,
        setTroops(n: number) { this.troops = n; }, destroy: noop });
    const us = [army.generalId, ...army.staffGeneralIds], posts: string[][] = [];
    for (let i = 0; i < 12; i++) {
        const a = unit('us', HUAXIA, { generalId: us[0], staffGeneralIds: us.slice(1) }), d = unit('foe', 'x', { generalId: us[0], staffGeneralIds: [] });
        const names = (): string[] => meleeSideLineups({ attackers: [a], defenders: [d] }, [us[0], null], new Set())![0].map((g) => g.generalId);
        const before = names(), field = new BattleField(HUAXIA, [a], 'x', [d]) as any;
        assert.deepEqual(names(), before, '仗还没打完，先后就变了');
        if (i % 3 === 2) field.forceScene13Draw(); else field.forceScene13Result(i % 3 ? 'defender' : 'attacker', 30000);
        posts.push([before[0], before[4]]);
    }
    posts.slice(1).forEach((p, i) => assert.ok(!p.some((g) => posts[i].includes(g)), `第 ${i + 1} 场打完没换下`));
    assert.equal(new Set(posts.flat()).size, 5, '五员里有人一直没轮到');
}

// —— 存读档 ——
{
    const save = JSON.parse(JSON.stringify({ w: melee.getMeleeSaveState(), f: self.getMeleeFollowState() })), again = make();
    melee.restoreMeleeWorld(manager, save.w);
    again.restoreMeleeFollowState(save.f);
    assert.ok(melee.isExpedition() && melee.meleeSeatOf(HUAXIA) === capital, '读档后不是远征');
    again.tickExpedition();
    assert.equal(again.expeditionCityId, army.expeditionCityId, '读档后目标变了');
}
console.log(`远征通过：华夏开局 ${huaxiaCities} 座城，首都${cities.get(capital).name}，名将 ${famous.length} 位；一轮 69 个文化打了 ${steps} 座城，目标 ${JSON.stringify(types)}`);
console.log(`这一轮的先后：${order.join(' → ')}`);
process.exit(0);
