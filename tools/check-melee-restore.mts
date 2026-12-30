/**
 * 乱斗复国自检：走真的选人、赶路、到城、起兵代码。
 *   · 据点丢了、替别家守城的武将和别家一样能被选中；玩家到了城下，城换回本家旗，他当场带兵出征，城里留一成；
 *   · 城正被围攻、兵不够一支军团、武将都在歇，就不能去找，也不会复国；
 *   · 开局先把主人点名的几家各跟一次（MELEE_LEAD_FACTIONS），没跟成接着找同一家，一时找不到人的先放一放；
 *   · 半个地图都丢了，一轮仍能把 69 个文化各跟一次；手上还有任务时路过不复国。
 * 用法：npm test -- melee-restore
 */
import assert from 'node:assert/strict';

const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { window: globalThis, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
  document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null }, addEventListener() {}, removeEventListener() {}, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080,
  location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }) });
const { PlayerQuestSystem } = await import('../src/player/PlayerQuestSystem');
const { MELEE_LEAD_FACTIONS } = await import('../src/player/MeleeFactionPick');
const { setGameModeProvider } = await import('../src/data/generalOnStage');
const { captiveMeleeGenerals, meleeBoundFactionOf, meleeCultureOfFaction, meleeSeatOf, setMeleeTimeSource, syncMeleeRandomOwners } = await import('../src/events/meleeRandomOwners');
const { getFactionIdOfGeneral } = await import('../src/data/FactionGenerals');
const { CITIES_V2 } = await import('../src/data/cities_v2');

setGameModeProvider(() => 'melee');
// 这里不装路网，当作每座城都有路（没画路的城玩家不去，见 autoTravelToBestCity）
const { roadRegistry } = await import('../src/roads/RoadRegistry');
(roadRegistry as any).isNodeConnected = () => true;
const noop = (): void => {};
const cities = new Map<string, any>(CITIES_V2.map((c) => [c.id, { ...c, latitude: c.lat, longitude: c.lng, troops: 30000 }]));
const manager: any = {
    onOwnerChanged: null,
    getCities: () => [...cities.values()],
    getCity: (id: string) => cities.get(id),
    getFactionName: (id: string) => id,
    // 和游戏里一样：改一次就换一个新对象，旧的那份不再更新
    updateCity(id: string, patch: any) {
        const old = cities.get(id)!;
        cities.set(id, { ...old, ...patch });
        if (patch.factionId && old.factionId !== patch.factionId) this.onOwnerChanged?.(id, old.factionId, patch.factionId);
    },
    updateCityLabel: noop,
};
let now = 0;
setMeleeTimeSource(() => now);
syncMeleeRandomOwners(manager, 'melee');
for (const c of cities.values()) c.troops = 30000;

const besieged = new Set<string>(), restored: string[] = [], armies: any[] = [];
let arrivedAt: any = null, met: any = null, pos = { lat: 34, lng: 109 };
const lm: any = {
    getArmies: () => armies, getActiveGeneralIds: () => new Set(armies.flatMap((a) => [a.generalId, ...a.staffGeneralIds])),
    getLegionById: (id: string) => armies.find((a) => a.id === id), isCityBeingSieged: (id: string) => besieged.has(id), moveLegionToCity: () => true,
    createLegion: (_p: unknown, troops: number, factionId: string, _n: string, _a: unknown, _t: unknown, home: string, generalId: string) => {
        const a = { id: `a${armies.length}`, troops, factionId, homeCityId: home, generalId, staffGeneralIds: [] as string[], getFactionId: () => factionId, getTroops: () => a.troops, setTroops: (n: number) => { a.troops = n; } };
        armies.push(a);
        return a;
    },
};
const self: any = Object.assign(Object.create(PlayerQuestSystem.prototype), {
    quest: null, changeListeners: new Set(), initialFaction: new Map(), declinedGenerals: new Set(), visited: new Set(), visitedGenerals: new Set(), visitedStyles: new Set(), joinedLegions: new Set(),
    headingCulture: null, headingCultureTries: 0, joinedLeads: new Set(), beatenCultures: new Set(), firstTargets: new Map(), leadHostId: null, borderMuster: null, headingLead: null, headingLeadTries: 0, headingTargetGeneralId: null, pendingFrontGeneralId: null, lastStyleAnchor: null, preferredLiveGeneralId: null, postDefeatHunt: false, briefedBattlefields: new Set(),
    pickOpeningQueueGeneral: () => null, firstBattleFrontSpot: () => null, hasPendingFirstBattle: () => null, nearestDisplayedRealCity: () => null,
    pickCampaignTarget: (c: any) => [...cities.values()].find((x) => x.factionId !== c.factionId),
    deps: {
        cityManager: manager, legionManager: lm, notify: noop, closeDialogue: noop, ensureUnpaused: noop, kickLegionAi: noop,
        showDialogue: (d: any) => { met = d; },
        feed: { pushRestoration: (p: any) => restored.push(p.factionId) },
        hero: {
            isAttached: () => false, getPosition: () => pos, travelToArmy: () => false, joinFaction: noop, attachTo: noop,
            travelToCity: (id: string) => { arrivedAt = cities.get(id); return true; },
        },
    },
});

/** 让玩家自动选一家、走到城下 */
function hunt(): { city: any; target: string | null; before: string } {
    arrivedAt = met = null;
    self.autoTravelToBestCity();
    assert.ok(arrivedAt, '没选出去处');
    const target = self.headingTargetGeneralId, before = arrivedAt.factionId, id = arrivedAt.id;
    pos = { lat: arrivedAt.latitude, lng: arrivedAt.longitude };
    self.onArrive(arrivedAt);
    return { city: cities.get(id), target, before };
}
const join = (): any => { const n = armies.length; met.options.find((o: any) => o.accent).onPick(); assert.equal(armies.length, n + 1, '没能起兵'); return armies.at(-1); };

// 开局谁都没丢城：不许有复国。先把点名的几家各跟一次，先后随机
{
    const order: string[] = [];
    cities.get(meleeSeatOf('tang')!).troops = 100;   // 李唐兵不够：先跟别家，兵养够了再去
    for (let i = 0; i < MELEE_LEAD_FACTIONS.length; i++) {
        if (i === MELEE_LEAD_FACTIONS.length - 1) cities.get(meleeSeatOf('tang')!).troops = 30000;
        const { city, target } = hunt(), own = getFactionIdOfGeneral(target)!;
        assert.equal(city.factionId, own);
        if (!i) assert.equal(getFactionIdOfGeneral(hunt().target), own, '还没跟成，就换了一家');
        join();
        order.push(own);
        self.quest = null;
    }
    assert.deepEqual([[...order].sort(), order.at(-1)], [[...MELEE_LEAD_FACTIONS].sort(), 'tang'], '开局没先把点名的几家各跟一次');
    assert.deepEqual(restored, []);
    const s = self.getMeleeFollowState();
    self.restoreMeleeFollowState(JSON.parse(JSON.stringify(s)));
    assert.deepEqual(self.getMeleeFollowState(), s, '读档后跟随进度不对');
    self.restoreMeleeFollowState();
    const firsts = new Set(Array.from({ length: 40 }, () => { self.headingLead = null; return getFactionIdOfGeneral(self.pickMeleeTarget().generalId); }));
    assert.ok(firsts.size > 5 && [...firsts].every((f) => MELEE_LEAD_FACTIONS.includes(f!)), `重开一局，头一家不在名单里或总是那几家：${[...firsts]}`);
    self.restoreMeleeFollowState(s);
}

// 说好要找谁就一直找谁：行程断了不另抽一位；他的城在玩家赶路时不自行起兵
{
    self.lastHuntId = null; self.lastHuntTries = 0;
    const s = self.getMeleeFollowState();
    self.restoreMeleeFollowState();
    armies.length = 0;
    cities.get(meleeSeatOf('shu')!).troops = 30000;   // 前面跟过一次，兵已带走
    for (let i = 0; i < 30; i++) {
        self.lastHuntId = null; self.lastHuntTries = 0; self.headingLead = 'shu'; self.headingLeadTries = 0;
        self.autoTravelToBestCity();
        const first = self.headingTargetGeneralId;
        assert.equal(getFactionIdOfGeneral(first), 'shu');
        self.headingTargetGeneralId = null;
        self.autoTravelToBestCity();
        assert.equal(self.headingTargetGeneralId, first, '行程断了一下，就另找了一位');
    }
    // 他成了别人的副将，才换人
    const gone = self.headingTargetGeneralId, seat = meleeSeatOf('shu')!;
    armies.push({ id: 'x', isDestroyed: false, generalId: 'x', staffGeneralIds: [gone], getTroops: () => 9000, getFactionId: () => 'shu' });
    self.autoTravelToBestCity();
    assert.notEqual(self.headingTargetGeneralId, gone, '已随别人出征，还去找他');
    armies.length = 0;
    const { RecruitmentSystem } = await import('../src/ai/RecruitmentSystem');
    const { setAwaitedCityProvider } = await import('../src/legion/LegionSpawnTier');
    const rs: any = Object.assign(Object.create(RecruitmentSystem.prototype), { legionManager: lm, cityManager: manager, siegeManager: null, isCityGarrisonCommitted: () => false });
    const spawns = (): boolean => rs.collectSpawnCandidates([cities.get(seat)]).length > 0;
    cities.get(seat).troops = 30000;
    assert.ok(spawns(), '平时该能起兵');
    setAwaitedCityProvider(() => seat);
    assert.ok(!spawns(), '玩家正赶来，城里却先起兵了');
    setAwaitedCityProvider(() => null);
    self.restoreMeleeFollowState(s);
}

// 赵宋占了大半个地图
const took = [...cities.values()].filter((c, i) => i % 5 && c.factionId !== 'song' && c.id !== meleeSeatOf('song'));
for (const c of took) manager.updateCity(c.id, { factionId: 'song' });
const lost = took.filter((c) => meleeBoundFactionOf(c.id)).map((c) => c.id);
assert.ok(lost.length > 500);
assert.ok(lost.every((id) => !self.meleeRebelsAt(id).length), '刚丢城，武将还在歇，不能找');
now = 1e6;
assert.ok(lost.filter((id) => self.meleeRebelsAt(id).length).length > 500, '歇好了就该能找');

// 围城、兵少、手上有任务，都不能复国
{
    const id = lost.find((x) => self.meleeRebelsAt(x).length)!, c = cities.get(id);
    besieged.add(id);
    assert.deepEqual(self.meleeRebelsAt(id), [], '正被围攻的城不能复国');
    besieged.clear();
    c.troops = 4000;
    self.onArrive(c);
    assert.equal(cities.get(id).factionId, 'song', '兵不够一支军团却复国了');
    c.troops = 30000;
    self.quest = { kind: 'campaign', targetCityName: '' };
    self.onArrive(c);
    assert.equal(cities.get(id).factionId, 'song', '手上还有任务却复国了');
    self.quest = null;
}

// 跟满一轮
self.visitedStyles.clear();
self.lastStyleAnchor = null;
armies.length = 0;
const cultures = new Set<string>();
let back = 0;
for (let i = 0; i < 69; i++) {
    const n = restored.length, { city, target, before } = hunt(), own = getFactionIdOfGeneral(target)!;
    assert.equal(city.factionId, own, `${city.name}没换回${own}的旗`);
    assert.equal(restored.length - n, before === own ? 0 : 1, '复国的次数不对');
    if (before !== own) {
        back++;
        assert.equal(before, 'song');
        assert.ok(met.text.includes('据城举义') && met.factionName === own, `复国时说的话不对：${met.text}`);
        assert.deepEqual(captiveMeleeGenerals(city.id), []);
    }
    const a = join();
    assert.deepEqual([a.generalId, a.factionId, a.homeCityId, a.troops, cities.get(city.id).troops], [target, own, city.id, 27000, 3000], `${city.name}起兵不对`);
    assert.ok(a.staffGeneralIds.length <= 4 && a.staffGeneralIds.every((g: string) => getFactionIdOfGeneral(g) === own));
    cultures.add(meleeCultureOfFaction(own)!);
    self.quest = null;
}
assert.equal(cultures.size, 69, '一轮没把 69 个文化各跟一次');
assert.ok(back > 25, `八成据点都丢了，一轮只复国 ${back} 家`);
console.log(`乱斗复国通过：丢城 ${lost.length} 家，一轮跟满 ${cultures.size} 个文化，其中 ${back} 次是玩家找上门复国`);
process.exit(0);
