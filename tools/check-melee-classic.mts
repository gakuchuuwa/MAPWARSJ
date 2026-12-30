/**
 * 乱斗名将的史实战役：走真的起兵、收场代码，本局每位有史实战役的名将各打赢、打输一次。
 *   · 只他一员带 2 万人去打，对面也 2 万；这 2 万人不从势力里抽，打完就散；
 *   · 不论输赢都正式入伍，他从首都另点大军（配副将，最多五员），就在战场上集结；
 *   · 打下的城归他的势力，没打赢就照战前还回去；每位名将只有最出名的一场，打过不再触发；
 *   · 半路离队不拉回来；还没开打就离队，兵散城还；首都丢了，他在外的那支接着由他带；副将不单独开战。
 * 用法：npm test -- melee-classic
 */
import assert from 'node:assert/strict';

const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { window: globalThis, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
  document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null }, addEventListener() {}, removeEventListener() {}, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080,
  location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }) });
const { PlayerQuestSystem } = await import('../src/player/PlayerQuestSystem');
const { setGameModeProvider } = await import('../src/data/generalOnStage');
const { idleMeleeGenerals, meleeSeatOf, setMeleeTimeSource, syncMeleeRandomOwners } = await import('../src/events/meleeRandomOwners');
const { getPendingClassicBattle, clearCompletedFirstBattles } = await import('../src/data/GeneralFirstBattles');
const { getGeneralRecordByGeneralId, getFactionIdOfGeneral } = await import('../src/data/FactionGenerals');
const { CITIES_V2 } = await import('../src/data/cities_v2');

setGameModeProvider(() => 'melee');
const noop = (): void => {};
const cities = new Map<string, any>(CITIES_V2.map((c) => [c.id, { ...c, latitude: c.lat, longitude: c.lng, troops: 0 }]));
const manager: any = {
    getCities: () => [...cities.values()], getCity: (id: string) => cities.get(id), getFactionName: (id: string) => id, updateCityLabel: noop,
    updateCity: (id: string, patch: any) => { cities.set(id, { ...cities.get(id), ...patch }); },
};
setMeleeTimeSource(() => 0);
syncMeleeRandomOwners(manager, 'melee');
for (const c of cities.values()) c.troops = 40000;

let armies: any[] = [], hostId: string | null = null, merit = 0, log: string[] = [];
const army = (troops: number, factionId: string, homeCityId: string, generalId?: string, at = { lat: 0, lng: 0 }): any => ({
    id: `a${armies.length}`, type: 'legion', name: '军', troops, factionId, homeCityId, generalId, staffGeneralIds: [], classicBand: false, isDestroyed: false, wasDisbanded: false, isOnSea: false, at, combat: false,
    getTroops() { return this.troops; }, setTroops(n: number) { this.troops = n; }, getFactionId() { return this.factionId; }, getSourceCityId() { return this.homeCityId; },
    getPosition() { return this.at; }, setPosition(lat: number, lng: number) { this.at = { lat, lng }; }, getIsInCombat() { return this.combat; },
    disband() { this.isDestroyed = this.wasDisbanded = true; }, destroy() { this.isDestroyed = true; },
    stopMovement: noop, clearExternalCombatState: noop, clearPostBattleRest: noop, startPostBattleRest: noop, setVisualCombatPose: noop, isMarching: () => true, setCultureSlots: noop, setTargetCity: noop, setFormationMode: noop,
});
const lm: any = {
    getArmies: () => armies, getLegionById: (id: string) => armies.find((a) => a.id === id),
    getActiveGeneralIds: () => new Set(armies.filter((a) => !a.isDestroyed).flatMap((a) => [a.generalId, ...a.staffGeneralIds])),
    createLegion: (p: any, troops: number, f: string, _n: string, _a: unknown, _t: unknown, home: string, g: string) => { const a = army(troops, f, home, g, { ...p }); armies.push(a); return a; },
    moveLegionToCity: (_a: any, id: string) => log.push(`→${id}`),
};
const quests = (extra: any = {}): any => Object.assign(Object.create(PlayerQuestSystem.prototype), {
    quest: null, changeListeners: new Set(), declinedGenerals: new Set(), visitedGenerals: new Set(), initialFaction: new Map(), chronicleDeparting: new Map(),
    releaseDialoguePinnedArmy: noop, beginClassicStrategicBriefing: noop, marchHostToFirstBattle: noop, applyFirstBattleStandbyCombatPose: noop, clearJourneyBriefing: noop, findNextGeneralNow: () => log.push('另寻'),
    pickCampaignTarget: () => ({ id: 'foe', name: '敌城' }),
    recordJoinAndAttach: (_f: string, a: any) => { hostId = a.id; },
    deps: {
        legionManager: lm, cityManager: manager, notify: noop, closeDialogue: noop, ensureUnpaused: noop, kickLegionAi: noop,
        hero: { autoPlan: 'melee', getHostLegionId: () => hostId, isAttached: () => hostId != null, getHostLegion: () => lm.getLegionById(hostId), setTravelPointLabel: noop, addMerit: (n: number) => { merit += n; }, resetMerit: () => { merit = 0; }, detach: () => { hostId = null; }, cancelChase: noop, cancelTravel: noop },
    },
    ...extra,
});
const reset = (): void => { armies = []; hostId = null; merit = 300; log = []; clearCompletedFirstBattles(); };
const snapshot = (): Map<string, string> => new Map([...cities].map(([id, c]) => [id, `${c.factionId}|${c.troops}`]));
const changed = (was: Map<string, string>): string[] => [...cities].filter(([id, c]) => was.get(id) !== `${c.factionId}|${c.troops}`).map(([id]) => id);
const restore = (was: Map<string, string>): void => { for (const [id, s] of was) { const [f, n] = s.split('|'), c = cities.get(id); if (`${c.factionId}|${c.troops}` !== s) cities.set(id, { ...c, factionId: f, troops: +n }); } };

/** 起兵：g 从自家首都出发去打他那一场 */
function start(generalId: string, own: any = null): { q: any; self: any; band: any; foe: any; fb: any; seat: any } {
    const fb = getPendingClassicBattle(generalId, null)!, seat = manager.getCity(meleeSeatOf(getFactionIdOfGeneral(generalId))), rec = getGeneralRecordByGeneralId(generalId)!, self = quests();
    self.startFirstBattle(seat, { generalId, generalName: rec.generalName, portrait: '' }, fb, own);
    const q = self.quest;
    return { q, self, band: lm.getLegionById(q.legionId), foe: lm.getLegionById(q.firstBattle.enemyArmyId), fb, seat };
}

const famous = [...cities.values()].filter((c) => c.factionId && meleeSeatOf(c.factionId) === c.id)
    .flatMap((c) => idleMeleeGenerals(c.id, new Set())).filter((id) => getPendingClassicBattle(id, null));
assert.ok(famous.length > 100, `本局只有 ${famous.length} 位名将有史实战役`);
const kinds = new Map<string, number>();
let withStaff = 0;
for (const g of famous) for (const won of [true, false]) {
    reset();
    const was = snapshot(), { q, self, band, foe, fb, seat } = start(g), who = `${q.generalName}【${fb.battleName}】${won ? '赢' : '输'}`;
    const f = q.firstBattle, siege = f.battleType === 'siege' ? f.targetCityId : null, home = seat.id;
    kinds.set(`${f.battleType} ${f.role}`, (kinds.get(`${f.battleType} ${f.role}`) ?? 0) + 1);
    assert.ok(band.classicBand && !band.staffGeneralIds.length, `${who}：只他一员去打`);
    assert.equal(band.troops + (f.role === 'defender' && siege ? manager.getCity(siege).troops : 0), 20000, `${who}：我方两万`);
    if (siege) assert.equal(foe ? foe.troops : manager.getCity(siege).troops, 20000, `${who}：对面两万`);
    assert.deepEqual(changed(was).filter((id) => id !== siege), [], `${who}：别处的城不该动`);
    assert.equal(getPendingClassicBattle(g, null), null, `${who}：只打一场`);
    // 打出结果
    if (!won) { band.troops = 0; band.isDestroyed = true; if (siege) manager.updateCity(siege, { factionId: f.enemyFactionId, troops: 7000 }); } else {
        band.troops = 6000;
        if (foe) { foe.troops = 0; foe.isDestroyed = true; }
        if (siege) manager.updateCity(siege, { factionId: q.factionId, troops: 900 });
        if (f.battleType === 'field') { f.enemySpawnPending = false; }
    }
    const at = { ...band.at };
    f.engaged = true;
    self.tickFirstBattle(q);
    const next = lm.getLegionById(hostId);
    assert.ok(band.isDestroyed && !foe?.combat, `${who}：打完就散`);
    assert.ok(next && next !== band && !next.classicBand, `${who}：打完要正式入伍`);
    assert.deepEqual([next.generalId, next.factionId, next.at, self.quest.kind, self.quest.legionId], [g, q.factionId, at, 'campaign', next.id], `${who}：他带大军在战场上集结`);
    const mates = idleMeleeGenerals(home, new Set([g])).length;
    assert.ok(next.staffGeneralIds.length <= 4 && (next.staffGeneralIds.length > 0 || !mates), `${who}：配副将`);
    if (next.staffGeneralIds.length) withStaff++;
    assert.equal(merit, won ? 800 : 300, `${who}：战功带进去`);
    assert.equal(next.troops, 36000, `${who}：首都四万出九成`);
    assert.equal(manager.getCity(home).troops, 4000, `${who}：首都留一成`);
    assert.ok(log.includes('→foe') && !log.includes('另寻'), who);
    if (siege && siege !== home) {
        const [f0, n0] = was.get(siege)!.split('|'), c = manager.getCity(siege);
        assert.equal(c.factionId, won ? q.factionId : f0, `${who}：城的归属`);
        if (c.factionId === f0) assert.equal(c.troops, +n0, `${who}：城兵照战前`);
        else assert.ok(c.troops >= 3000, `${who}：打下的城要有守军`);
    }
    assert.deepEqual(changed(was).filter((id) => id !== siege && id !== home), [], `${who}：别处的城不该动`);
    restore(was);
}
assert.ok(withStaff > famous.length, '多数名将该配得上副将');

const field = famous.find((g) => getPendingClassicBattle(g, null)?.battleType === 'field')!, attack = famous.find((g) => { const fb = getPendingClassicBattle(g, null); return fb?.battleType === 'siege' && fb.role !== 'defender'; })!;
reset();
const was = snapshot();

// 还没开打就离队：兵散，城照旧
{
    const { self, band } = start(attack);
    self.leaveHost();
    assert.deepEqual([band.wasDisbanded, self.quest, hostId, changed(was)], [true, null, null, []], '没开打就离队，兵散城还');
}
// 正打着离队：打完自行散去，不拉回来
reset();
{
    const { q, self, band } = start(field);
    band.combat = true;
    self.leaveHost();
    assert.ok(!band.isDestroyed && self.quest === q && hostId === null);
    band.combat = false;
    self.finishClassicBattle(q, band, true);
    assert.deepEqual([band.wasDisbanded, self.quest, hostId, armies.filter((a) => !a.isDestroyed).length, changed(was)], [true, null, null, 0, []], '半路离队不拉回来');
}
// 他正带着大军在外：先撤回，兵回城，打完重新点兵；首都丢了撤不回去，就还带那一支
for (const lost of [false, true]) {
    reset();
    const f0 = getFactionIdOfGeneral(field)!, seat = meleeSeatOf(f0)!, mate = idleMeleeGenerals(seat, new Set([field]))[0], out = army(30000, f0, seat, field, { lat: 33, lng: 44 });
    if (mate) out.staffGeneralIds = [mate];
    armies.push(out);
    if (lost) manager.updateCity(seat, { factionId: 'someone_else' });
    const before = manager.getCity(seat).troops, { q, self, band } = start(field, out);
    assert.deepEqual([out.isDestroyed, band.at, manager.getCity(seat).troops], [true, { lat: 33, lng: 44 }, before + (lost ? 0 : 30000)], '在外的那支先撤');
    self.finishClassicBattle(q, band, false);
    const next = lm.getLegionById(hostId);
    if (lost) assert.deepEqual([next.troops, next.staffGeneralIds, self.quest.targetCityId, manager.getCity(seat).troops], [30000, out.staffGeneralIds, seat, before], '首都丢了，带原来那支打回去');
    else assert.equal(next.troops, Math.floor((before + 30000) * 0.9));
    restore(was);
}
// 历史模式打完就辞别
reset();
{
    const { q, self, band } = start(field);
    self.deps.hero.autoPlan = 'centenarian';
    self.finishClassicBattle(q, band, true);
    assert.deepEqual([self.quest, hostId, log], [null, null, ['另寻']]);
}
// 他正给别人当副将：史实战役留着，等他自己当主将再打
reset();
for (const afield of [false, true]) assert.equal(!!quests({ isStaffAfield: () => afield }).hasPendingFirstBattle(field), !afield);

// 直接奔赴战场，在战场触发：不论攻城／守城／野战、不论本城离战场多近、不论主将是否率军在外
{
    const defend = famous.find((g) => { const fb = getPendingClassicBattle(g, null); return fb?.battleType === 'siege' && fb.role === 'defender'; })!;
    for (const gid of [field, attack, defend]) {
        reset();
        const fb = getPendingClassicBattle(gid, null)!, f0 = getFactionIdOfGeneral(gid)!, seatId = meleeSeatOf(f0)!, seat = manager.getCity(seatId);
        // 即使主将正率军在外，也直接奔赴战场而不去追军团
        const out = army(25000, f0, seatId, gid, { lat: 10, lng: 20 });
        armies.push(out);
        let travelCity: string | null = null, travelPoint: any = null, travelArmy = false, dialogue: any = null;
        const self = quests({
            headingTargetGeneralId: null, pendingFrontGeneralId: null, frontBriefedGeneralId: null, chaseCityId: null, borderMuster: null,
            visited: new Set(), visitedStyles: new Set(), joinedLegions: new Set(), joinedLeads: new Set(), beatenCultures: new Set(), firstTargets: new Map(),
            pickOpeningQueueGeneral: () => null,
            pickMeleeTarget: () => ({ city: seat, generalId: gid, rebel: false }),
            deps: {
                legionManager: lm, cityManager: manager, notify: noop, closeDialogue: noop, ensureUnpaused: noop, kickLegionAi: noop,
                showDialogue: (d: any) => { dialogue = d; },
                hero: {
                    autoPlan: 'melee', getHostLegionId: () => hostId, isAttached: () => hostId != null, getHostLegion: () => lm.getLegionById(hostId),
                    getPosition: () => ({ lat: 0, lng: 0 }), setTravelPointLabel: noop, addMerit: noop, detach: noop, cancelChase: noop, cancelTravel: noop,
                    travelToCity: (id: string) => { travelCity = id; return true; },
                    travelToPoint: (pt: any, _label: string, onArrive?: () => void) => { travelPoint = { ...pt, onArrive }; return true; },
                    travelToArmy: () => { travelArmy = true; return true; },
                },
            },
        });
        self.autoTravelToBestCity();
        assert.equal(travelArmy, false, `${fb.battleName}：有史实战役时不应先追野外军团`);
        assert.equal(self.pendingFrontGeneralId, gid, `${fb.battleName}：未登记奔赴战场`);
        if (fb.battleType === 'siege') {
            assert.equal(travelCity, fb.targetCityId, `${fb.battleName}：攻守城应直奔目标城`);
            self.onArrive(manager.getCity(fb.targetCityId!));
        } else {
            assert.ok(travelPoint && travelPoint.lat === fb.targetLat && travelPoint.lng === fb.targetLng, `${fb.battleName}：野战应直奔战场坐标`);
            travelPoint.onArrive();
        }
        assert.ok(dialogue, `${fb.battleName}：抵达战场应弹出史实战役对话`);
        dialogue.options.find((o: any) => o.accent).onPick();
        const band = lm.getLegionById(self.quest.legionId);
        const expectPos = fb.battleType === 'siege'
            ? { lat: manager.getCity(fb.targetCityId!).latitude, lng: manager.getCity(fb.targetCityId!).longitude }
            : { lat: fb.targetLat, lng: fb.targetLng };
        const dist = Math.hypot(band.at.lat - expectPos.lat, band.at.lng - expectPos.lng);
        assert.ok(dist <= 0.12, `${fb.battleName}：应在战场就地开战（当前偏离 ${dist.toFixed(3)}°）`);
        assert.equal(out.isDestroyed, true, `${fb.battleName}：开战前应撤回在外的旧军团`);
        restore(was);
    }
}

console.log(`乱斗史实战役通过：${famous.length} 位名将各打赢、打输一次（${[...kinds].map(([k, n]) => `${k} ${n / 2}`).join('，')}），2 万对 2 万、打完就散、不论输赢都入伍点大军，城池照战前还，每人只一场，全部直接奔赴战场触发。`);
process.exit(0);
