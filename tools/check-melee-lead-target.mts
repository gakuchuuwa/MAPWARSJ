/**
 * 乱斗跟随十六家时的出征目标：走真的选人、赶路、会面、起兵、换目标、选路代码。
 *   · 目标是 69 座城：每个文化先看城型，大城、中城同一档，其次小城；同档按武将多少加权抽，整局不变、读档不变，十六家自己的和海外领地不算；第一座从离首都最近的三座里随机挑、出发前不变，之后打离军团最近的；
 *   · 打下才换下一座；军团打光了，下一家接着打剩下的；69 个都打过从头轮；
 *   · 出征从离目标最近的自家据点出，兵和将仍是首都的；首都丢了先收复再出征；
 *   · 玩家不跟了，或跟的不是这十六家，军团照旧自己找仗打；远征、历史模式不受影响。
 * 用法：npm test -- lead-target
 */
import assert from 'node:assert/strict';

const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { window: globalThis, devicePixelRatio: 1, screen: {}, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
    document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null }, addEventListener() {}, removeEventListener() {},
    location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }) });
const { PlayerQuestSystem } = await import('../src/player/PlayerQuestSystem');
const { MELEE_LEAD_FACTIONS } = await import('../src/player/MeleeFactionPick');
const { setGameModeProvider } = await import('../src/data/generalOnStage');
const melee = await import('../src/events/meleeRandomOwners');
const { getFactionIdOfGeneral } = await import('../src/data/FactionGenerals');
const { buildMeleeRoster } = await import('../src/events/meleeSeating');
const { FACTIONS } = await import('../src/data/factions');
const { CITIES_V2 } = await import('../src/data/cities_v2');
const { roadRegistry } = await import('../src/roads/RoadRegistry');

setGameModeProvider(() => 'melee');
if (!roadRegistry.isInitialized()) roadRegistry.initialize(CITIES_V2 as never);
const noop = (): void => {}, nameOf = (id: string): string => FACTIONS.find((f) => f.id === id)?.name ?? id;
const cities = new Map<string, any>(CITIES_V2.map((c) => [c.id, { ...c, latitude: c.lat, longitude: c.lng, troops: 30000 }]));
const manager: any = {
    onOwnerChanged: null, getCities: () => [...cities.values()], getCity: (id: string) => cities.get(id), getFactionName: nameOf, updateCityLabel: noop,
    getCitiesByFaction: (f: string) => [...cities.values()].filter((c) => c.factionId === f),
    updateCity(id: string, patch: any) { const was = cities.get(id); cities.set(id, { ...was, ...patch }); if (patch.factionId && patch.factionId !== was.factionId) this.onOwnerChanged?.(id, was.factionId, patch.factionId); },
};
let now = 0;
melee.setMeleeTimeSource(() => now);
melee.syncMeleeRandomOwners(manager, 'melee');
for (const c of cities.values()) c.troops = 30000;
const start = new Map([...cities].map(([id, c]) => [id, c.factionId]));

let armies: any[] = [], hostId: string | null = null, me = { lat: 34.3, lng: 108.9 }, going: any = null, dialog: any = null, moved: any = null;
const lm: any = {
    getArmies: () => armies, getLegionById: (id: string) => armies.find((a) => a.id === id), isCityBeingSieged: () => false,
    getActiveGeneralIds: () => new Set(armies.filter((a) => !a.isDestroyed).flatMap((a) => [a.generalId, ...a.staffGeneralIds])),
    moveLegionToCity: (a: any, to: string, from?: string) => { moved = { id: a.id, to, from }; return true; },
    createLegion: (p: any, troops: number, f: string, name: string, _a: unknown, _t: unknown, home: string, g: string) => {
        const a: any = { id: `a${armies.length}`, name, troops, generalId: g, staffGeneralIds: [], homeCityId: home, expeditionCityId: null, isDestroyed: false, at: { ...p },
            getTroops: () => a.troops, setTroops: (n: number) => { a.troops = n; }, getFactionId: () => f, getPosition: () => a.at, setPosition: (lat: number, lng: number) => { a.at = { lat, lng }; }, getIsInCombat: () => false, getTargetCity: () => null };
        armies.push(a);
        return a;
    },
};
const hero: any = { autoPlan: 'melee', autoMode: true, getPosition: () => me, isAttached: () => hostId != null, getHostLegion: () => lm.getLegionById(hostId), joinFaction: noop, attachTo: (a: any) => { hostId = a.id; }, travelToArmy: () => false,
    travelToCity: (id: string, _k?: boolean, o?: any) => { going = { id, ...o }; return true; } };
const make = (): any => Object.assign(Object.create(PlayerQuestSystem.prototype), {
    quest: null, changeListeners: new Set(), initialFaction: new Map(), declinedGenerals: new Set(), visited: new Set(), visitedGenerals: new Set(), visitedStyles: new Set(), joinedLegions: new Set(), joinedLeads: new Set(), beatenCultures: new Set(), firstTargets: new Map(),
    headingCulture: null, headingCultureTries: 0, headingLead: null, headingLeadTries: 0, headingTargetGeneralId: null, pendingFrontGeneralId: null, preferredLiveGeneralId: null, lastStyleAnchor: null, postDefeatHunt: false, leadHostId: null, borderMuster: null,
    chronicleDeparting: new Map(), pickOpeningQueueGeneral: () => null, hasPendingFirstBattle: () => null, emitChange: noop,
    deps: { legionManager: lm, cityManager: manager, hero, notify: noop, closeDialogue: noop, ensureUnpaused: noop, kickLegionAi: noop, showDialogue: (d: any) => { dialog = d; } },
});
const reset = (): void => { for (const [id, f] of start) if (cities.get(id).factionId !== f) manager.updateCity(id, { factionId: f }); for (const c of cities.values()) c.troops = 30000; armies = []; hostId = null; now += 1e7; };

// —— 目标是不是每个文化里最大那一档的城 ——
const count = new Map<string, number>(), weight = new Map<string, number>();
for (const id of buildMeleeRoster().generals.keys()) {
    const f = getFactionIdOfGeneral(id)!;
    count.set(f, (count.get(f) ?? 0) + 1);
    weight.set(f, (weight.get(f) ?? 0) + (melee.isMeleeFamous(id) ? 3 : 1));
}
const cultures = new Set([...count.keys()].filter((f) => melee.meleeSeatOf(f)).map((f) => melee.meleeCultureOfFaction(f)!));
assert.equal(cultures.size, 69);
const overseas = new Set(['西属美洲', '西属东印度', '葡萄牙帝国', '荷兰东印度公司', '荷兰西印度公司', '英属印度', '英属美洲', '法属美洲', '法国东印度公司']);
const SIZE: Record<string, number> = { stockade: 0, pass: 1, small_city: 2, medium_city: 3, big_city: 3 };
const sizeOf = (f: string): number => SIZE[cities.get(melee.meleeSeatOf(f)!).type];
for (const own of MELEE_LEAD_FACTIONS) {
    const seats = melee.meleeTargetSeats();
    assert.equal(seats.length, 69);
    assert.equal(new Set(seats.map((s) => s.culture)).size, 69, `${nameOf(own)}的目标不是 69 个文化`);
    for (const s of seats) {
        const f = melee.meleeBoundFactionOf(s.cityId)!;
        assert.ok(!overseas.has(nameOf(f)), `去打海外的${nameOf(f)}了`);
        assert.ok(!MELEE_LEAD_FACTIONS.includes(f), `选了十六家里的${nameOf(f)}`);
        assert.ok(s.culture === melee.meleeCultureOfFaction(f));
        for (const g of count.keys()) if (!MELEE_LEAD_FACTIONS.includes(g) && !overseas.has(nameOf(g)) && melee.meleeSeatOf(g) && melee.meleeCultureOfFaction(g) === s.culture) assert.ok(sizeOf(g) <= sizeOf(f), `${s.culture}该打${nameOf(g)}，却挑了${nameOf(f)}`);
    }
}
// —— 同档按武将多少加权：读档不变，换一局会变，抽中的次数与分量相符 ——
{
    const pick = (): string => melee.meleeTargetSeats().map((s) => s.cityId).join();
    const before = pick(), save = JSON.parse(JSON.stringify(melee.getMeleeSaveState())), owners = new Map([...cities].map(([id, c]) => [id, c.factionId]));
    save.seats = Object.fromEntries(Object.entries(save.seats).reverse());   // 存档里的先后不该影响结果
    melee.restoreMeleeWorld(manager, save);
    assert.deepEqual(before.split(',').sort(), pick().split(',').sort(), '读档以后目标城变了');
    let tied = 0, topped = 0, expected = 0;
    for (let i = 0; i < 30; i++) {
        melee.syncMeleeRandomOwners(manager, null);
        melee.syncMeleeRandomOwners(manager, 'melee');
        for (const s of melee.meleeTargetSeats()) {
            const same = [...count.keys()].filter((g) => !MELEE_LEAD_FACTIONS.includes(g) && !overseas.has(nameOf(g)) && melee.meleeSeatOf(g) && melee.meleeCultureOfFaction(g) === s.culture && sizeOf(g) === sizeOf(melee.meleeBoundFactionOf(s.cityId)!));
            if (same.length < 2) continue;
            const most = same.reduce((a, b) => (weight.get(b)! > weight.get(a)! ? b : a));
            tied++;
            expected += weight.get(most)! / same.reduce((n, g) => n + weight.get(g)!, 0);
            if (most === melee.meleeBoundFactionOf(s.cityId)) topped++;
        }
    }
    console.log(`同档不止一家的 ${tied} 次，抽中武将最多那家 ${(100 * topped / tied).toFixed(0)}%，按分量该有 ${(100 * expected / tied).toFixed(0)}%`);
    assert.ok(Math.abs(topped - expected) / tied < 0.06, '没按武将多少加权');
    melee.restoreMeleeWorld(manager, save);
    for (const [id, f] of owners) if (cities.get(id).factionId !== f) cities.set(id, { ...cities.get(id), factionId: f });
    for (const c of cities.values()) c.troops = 30000;
}

// —— 每家：第一个目标在离首都最近的三座里随机、出发前不变；从离目标最近的自家据点出征，兵将都是首都的 ——
const firsts: string[] = [];
let fromBorder = 0;
for (const own of MELEE_LEAD_FACTIONS) {
    reset();
    const self = make(), seat = melee.meleeSeatOf(own)!, road = roadRegistry.getRoadDistancesKmFrom(seat);
    for (const f of MELEE_LEAD_FACTIONS) if (f !== own) self.joinedLeads.add(f);
    const want = self.leadTargetCity(own), near = melee.meleeTargetSeats().filter((s) => cities.get(s.cityId).factionId !== own && road.has(s.cityId)).sort((a, b) => road.get(a.cityId)! - road.get(b.cityId)!).slice(0, 3).map((s) => s.cityId);
    assert.ok(near.includes(want.id), `${nameOf(own)}的第一座不在离首都最近的三座里`);
    for (let i = 0; i < 20; i++) assert.equal(self.leadTargetCity(own).id, want.id, `${nameOf(own)}还没出发就换了目标`);
    const drawn = new Set(Array.from({ length: 200 }, () => make().leadTargetCity(own).id));
    assert.deepEqual([...drawn].sort(), [...near].sort(), `${nameOf(own)}的第一座不是三座随机`);
    self.autoTravelToBestCity();
    const back = roadRegistry.getRoadDistancesKmFrom(want.id), mine = manager.getCitiesByFaction(own);
    const edge = mine.reduce((a: any, b: any) => ((back.get(b.id) ?? Infinity) < (back.get(a.id) ?? Infinity) ? b : a));
    assert.equal(back.get(going.id), back.get(edge.id), `${nameOf(own)}没从离目标最近的自家据点出征`);
    if (going.id !== seat) { fromBorder++; assert.ok(going.allowNoGeneral, '边境城里没有武将，会走不过去'); }
    const border = cities.get(going.id), kept = border.troops;
    me = { lat: border.latitude, lng: border.longitude };
    dialog = null;
    self.onArrive(border);
    assert.ok(dialog?.options[0].label.includes(want.name), `${nameOf(own)}会面时没说去打${want.name}`);
    dialog.options[0].onPick();
    const a = hero.getHostLegion();
    assert.deepEqual([a.troops, a.homeCityId, a.getFactionId(), cities.get(seat).troops], [27000, seat, own, 3000], `${nameOf(own)}的兵不是从首都出的`);
    if (going.id !== seat) assert.deepEqual([a.at, border.troops, moved], [me, kept, { id: a.id, to: want.id, from: going.id }], `${nameOf(own)}没在边境集结`);
    assert.ok([a.generalId, ...a.staffGeneralIds].every((g) => getFactionIdOfGeneral(g) === own));
    self.tickLeadTarget();
    assert.equal(a.expeditionCityId, want.id);
    assert.ok(!self.firstTargets.has(own), '大军出发了，抽中的那座没作废');
    firsts.push(`${nameOf(own)}：${cities.get(seat).name}→${border.name}出兵→${want.name}`);
}

// —— 李唐一路打下去，中途打光，换别家接着打，69 个都轮到 ——
reset();
const self = make(), order: string[] = [], turns = [...MELEE_LEAD_FACTIONS];
const enlist = (own: string): any => {
    if (cities.get(melee.meleeSeatOf(own)!).factionId !== own) manager.updateCity(melee.meleeSeatOf(own)!, { factionId: own });
    const p = cities.get(melee.meleeSeatOf(own)!), a = lm.createLegion({ lat: p.latitude, lng: p.longitude }, 27000, own, own, 0, 0, p.id, 'x');
    hostId = a.id;
    self.tickLeadTarget();
    return a;
};
let army = enlist(turns.shift()!), hops = 0;
const done = new Set<string>();   // 打下的目标，沿路顺手打下的也算
for (let i = 0; done.size < 69; i++) {
    assert.ok(i < 90, `打不完一轮，还差 ${[...cultures].filter((c) => !done.has(c))}`);
    const own = army.getFactionId(), goal = cities.get(army.expeditionCityId), road = roadRegistry.getRoadDistancesKmFrom(roadRegistry.getNearestCityId(army.at.lat, army.at.lng, 30)!);
    for (const s of melee.meleeTargetSeats()) if (!self.beatenCultures.has(s.culture) && cities.get(s.cityId).factionId !== own) assert.ok(road.get(s.cityId)! >= road.get(goal.id)!, `${nameOf(own)}没先打近的`);
    if (i % 8 === 5 && turns.length) {   // 打光了，换下一家
        army.isDestroyed = true;
        const before = [...self.beatenCultures];
        army = enlist(turns.shift()!);
        assert.deepEqual([...self.beatenCultures], before, '换了一家，打过的文化忘了');
        continue;
    }
    if (i === 3) manager.updateCity(melee.meleeSeatOf(own)!, { factionId: 'other' });   // 半路首都丢了：不回头
    for (let hop = 0; cities.get(goal.id).factionId !== own; hop++) {
        assert.ok(hop < 200, `打不到${goal.name}`);
        self.tickLeadTarget();
        assert.equal(army.expeditionCityId, goal.id, '没打下就换了目标');
        const at = roadRegistry.getNearestCityId(army.at.lat, army.at.lng, 30)!;
        const next = at === goal.id ? at : roadRegistry.resolveFirstHostileCityOnPath(own, at, goal.id, (id) => cities.get(id)?.factionId) ?? goal.id;
        manager.updateCity(next, { factionId: own });
        army.at = { lat: cities.get(next).lat, lng: cities.get(next).lng };
        hops++;
    }
    const culture = melee.meleeCultureOfFaction(melee.meleeBoundFactionOf(goal.id))!;
    assert.ok(!done.has(culture), `${culture}一轮里打了两次`);
    order.push(culture);
    for (const s of melee.meleeTargetSeats()) if (cities.get(s.cityId).factionId === own) done.add(s.culture);
    self.tickLeadTarget();
}
assert.ok(army.expeditionCityId && cities.get(army.expeditionCityId).factionId !== army.getFactionId(), '一轮打完没有接着轮');

// —— 存读档、离队、别家、首都没了 ——
self.beatenCultures.add('ROMA');
const again = make();
again.restoreMeleeFollowState(JSON.parse(JSON.stringify(self.getMeleeFollowState())));
assert.deepEqual([...again.beatenCultures], [...self.beatenCultures], '读档后忘了打过哪些文化');
const old = army;
hostId = null;
self.tickLeadTarget();
assert.equal(old.expeditionCityId, null, '玩家走了，军团还奔着那座城');
assert.equal(self.leadTargetCity('luoma'), null);
const other = enlist([...count.keys()].find((f) => !MELEE_LEAD_FACTIONS.includes(f) && melee.meleeSeatOf(f))!);
assert.equal(other.expeditionCityId, null, '不是这十六家也按这一套出征');
{
    const own = 'song', seat = melee.meleeSeatOf(own)!, a = enlist(own);
    a.expeditionCityId = null;
    manager.updateCity(seat, { factionId: 'other' });
    self.tickLeadTarget();
    assert.equal(a.expeditionCityId, null, '首都在别家手里，没先收复');
    manager.updateCity(seat, { factionId: own });
    self.quest = { kind: 'first_battle' };
    self.tickLeadTarget();
    assert.equal(a.expeditionCityId, null, '史实战役没打完就奔别处');
    self.quest = null;
    self.tickLeadTarget();
    assert.ok(a.expeditionCityId);
}
melee.syncMeleeRandomOwners(manager, 'expedition');
assert.equal(self.leadTargetCity('tang'), null, '远征也用了这一套');
console.log(`十六家出征目标通过：69 个文化一轮打了 ${hops} 座城；十六家里 ${fromBorder} 家从边境出兵\n${firsts.join('\n')}`);
console.log(`先后：${order.join(' → ')}`);
process.exit(0);
