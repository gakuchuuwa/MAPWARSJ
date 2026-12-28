/**
 * 乱斗多将军团打经典战：主将率史实兵力去打，其余待命；战损从全军扣；打输主将带余部接着征战，还有史实战役先打史实。
 * 用法：npm test -- melee-classic
 */
import assert from 'node:assert/strict';

const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { window: globalThis, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
  document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null }, addEventListener() {}, removeEventListener() {}, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080,
  location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }) });
const { corpsTroops, detachForClassic, hasStandbyCorps, rejoinCorps } = await import('../src/legion/MeleeCorps');
const { LegionManager } = await import('../src/legion/LegionManager');
const { PlayerQuestSystem } = await import('../src/player/PlayerQuestSystem');
const { getNextClassicBattle } = await import('../src/data/GeneralFirstBattles');

const noop = (): void => {};
const fake = (id: string, troops: number, generalId: string, staff: string[] = []): any => ({
    id, troops, generalId, staffGeneralIds: staff, classicCorps: null,
    isDestroyed: false, wasDisbanded: false, isOnSea: false, homeCityId: 'home', name: id, combat: false,
    getTroops() { return this.troops; }, setTroops(n: number) { this.troops = Math.max(0, n); },
    getPosition: () => ({ lat: 55, lng: -3 }), setPosition: noop, getFactionId: () => 'yingelan', getSourceCityId: () => 'home',
    getIsInCombat() { return this.combat; }, destroy() { this.isDestroyed = true; }, disband() { this.isDestroyed = this.wasDisbanded = true; },
    clearExternalCombatState: noop, clearPostBattleRest: noop, stopMovement: noop, startPostBattleRest: noop, setVisualCombatPose: noop,
});

// 战损：五万人的军团派两万去打，剩 7100 → 会合 37100；八千人照史实打两万，扣到 0 为止
for (const [total, sent, left, want] of [[50000, 20000, 7100, 37100], [8000, 20000, 15000, 3000], [8000, 20000, 7100, 0], [50000, 20000, 0, 30000]]) {
    const a = fake('a', total, 'g1');
    detachForClassic(a, sent);
    assert.equal(a.troops, sent);
    assert.equal(corpsTroops(a), total, '没开打时全军一个不少');
    a.troops = left;
    rejoinCorps(a);
    assert.deepEqual([a.troops, a.classicCorps], [want, null]);
}

// 走真的收场代码，默认打输
function lose(total: number, staff: string[], opts: { destroyed: boolean; left?: number; follow?: boolean; won?: boolean; more?: { battleName: string; battleYear: number } }) {
    const host = fake('host', total, 'g1', staff);
    detachForClassic(host, 20000);
    host.isFirstBattleHero = true;
    host.troops = opts.left ?? 0;
    host.isDestroyed = opts.destroyed;
    const armies = [host], log: string[] = [];
    const lm: any = {
        getActiveGeneralIds: () => new Set(armies.filter((a) => !a.isDestroyed).flatMap((a) => [a.generalId, ...a.staffGeneralIds])),
        createLegion: (_p: unknown, troops: number, _f: string, _n: string, _a: unknown, _t: unknown, _c: string, g: string) => { const a = fake('next', troops, g); armies.push(a); return a; },
        getLegionById: (id: string) => armies.find((a) => a.id === id),
        moveLegionToCity: (a: any, id: string) => log.push(`${a.id}→${id}`),
        raiseStandbyCorps: (a: any) => LegionManager.prototype.raiseStandbyCorps.call(lm, a),
    };
    let hostId: string | null = opts.follow === false ? null : 'host';
    const home = { id: 'home', factionId: 'yingelan', troops: 5000, latitude: 51, longitude: 0 }, foe = { id: 'foe', name: '敌城', factionId: 'x', troops: 1, latitude: 55, longitude: -3 };
    const q: any = { kind: 'first_battle', cityId: 'home', cityName: '', factionId: 'yingelan', factionName: '英格兰', generalId: 'g1', generalName: '甲', legionId: 'host',
        firstBattle: { battleId: 'g1', battleName: '试', battleType: 'field', engaged: true, targetLat: 55, targetLng: -3 } };
    const self: any = Object.assign(Object.create(PlayerQuestSystem.prototype), {
        quest: q, changeListeners: new Set(), declinedGenerals: new Set(),
        deps: {
            legionManager: lm, notify: (m: string) => log.push(m), kickLegionAi: noop,
            cityManager: { getCity: (id: string) => (id === 'home' ? home : id === 'foe' ? foe : undefined) },
            hero: { getHostLegionId: () => hostId, setTravelPointLabel: noop, holdAfterDefeat: noop, addMerit: noop, detach: () => { hostId = null; } },
        },
        pickCampaignTarget: () => foe,
        recordJoinAndAttach: (_f: string, a: any) => { hostId = a.id; },
        finishQuest: () => { log.push('离队'); self.quest = null; hostId = null; },
        findNextGeneralNow: noop,
        nextClassicBattleForChaining: (id: string) => (id === 'g1' ? opts.more ?? null : null),
        startClassicChain: (cq: any, army: any, fb: any) => { log.push(`连战${fb.battleName}`); self.quest = cq; hostId = army.id; },
    });
    assert.equal(hasStandbyCorps(host), corpsTroops(host) > 0);
    if (opts.won) self.completeFirstBattleAndContinueCampaign(q, host);
    else self.failFirstBattle(q, host);
    return { armies, log, quest: self.quest, hostId, host };
}

const five = lose(50000, ['g2', 'g3', 'g4', 'g5'], { destroyed: true });
const next = five.armies[1];
assert.deepEqual([next.troops, next.generalId, next.staffGeneralIds], [30000, 'g1', ['g2', 'g3', 'g4', 'g5']], '待命三万还由原来的主将带，副将一个不换');
assert.deepEqual([five.quest.kind, five.quest.legionId, five.quest.generalId, five.hostId], ['campaign', 'next', 'g1', 'next'], '玩家照旧跟着这位主将');
assert.deepEqual([five.host.staffGeneralIds, five.host.corpsCarriedOn], [[], true], '副将不在败军名单里，败军不标名字、主将不歇');
assert.ok(five.log.includes('next→foe') && !five.log.includes('离队'));

// 主将还有没打的史实战役：打输打赢都先打史实
for (const won of [false, true]) {
    const more = lose(50000, ['g2'], { destroyed: !won, left: won ? 7100 : 0, won, more: { battleName: '下一场', battleYear: -200 } });
    assert.ok(more.log.includes('连战下一场') && !more.log.some((l) => l.endsWith('→foe')), '还有史实战役却先去打别处');
    assert.deepEqual([more.quest.generalId, more.quest.legionId, more.hostId], ['g1', won ? 'host' : 'next', won ? 'host' : 'next']);
}

const stuck = lose(50000, ['g2'], { destroyed: false, left: 17000 });
assert.deepEqual([stuck.armies.length, stuck.host.troops, stuck.quest.generalId, stuck.hostId], [1, 47000, 'g1', 'host'], '到点未克：原班人马接着打');

const alone = lose(50000, ['g2'], { destroyed: true, follow: false });
assert.deepEqual([alone.armies[1].troops, alone.quest, alone.hostId], [30000, null, null], '中途离队的玩家不拉回来，军团照样接着打');

const gone = lose(8000, [], { destroyed: true });
assert.deepEqual([gone.armies.length, gone.quest], [1, null], '没有待命的兵才算覆灭');
assert.ok(gone.log.includes('离队'));

const win = lose(50000, ['g2', 'g3', 'g4', 'g5'], { destroyed: false, left: 7100, won: true });
assert.deepEqual([win.host.troops, win.host.staffGeneralIds.length, win.quest.kind, win.hostId], [37100, 4, 'campaign', 'host'], '打赢会合，五将继续出征');

const spent = lose(8000, [], { destroyed: false, left: 7100, won: true });
assert.deepEqual([spent.host.wasDisbanded, spent.quest, spent.hostId], [true, null, null], '赢了但全军扣光，军团解散');

// 他正给别人当副将：史实战役留着，等他自己当主将再打
const lead = 'baizanting_belisarius';
assert.ok(getNextClassicBattle(lead, null), '换一位有史实战役的名将来测');
for (const afield of [false, true]) {
    const self: any = Object.assign(Object.create(PlayerQuestSystem.prototype), { isStaffAfield: () => afield });
    assert.equal(!!self.hasPendingFirstBattle(lead), !afield);
}

console.log('乱斗经典战通过：分兵、会合、扣到零为止，打输主将带余部续征、玩家跟随，还有史实先打史实，未克续征，全军覆灭离队，副将不单独开战。');
