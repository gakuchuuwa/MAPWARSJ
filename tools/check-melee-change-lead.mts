/**
 * 点副将立绘换主将自检：走真的 changeLead 和 PlayerQuestSystem.changeArmyLead。
 *   · 人数不变、没有重复，原主将退为副将；立绘、军团名、任务条跟着换；
 *   · 下一场由新主将打头阵，打完那一场照旧轮换；连换几次只认最后一次；
 *   · 玩家自己起的军团名不动；交战中、外人、散了的军团不换；史实战役的任务条不动。
 * 用法：npm test -- change-lead
 */
import assert from 'node:assert/strict';

const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { window: globalThis, devicePixelRatio: 1, screen: {}, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
    document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null }, addEventListener() {}, removeEventListener() {},
    location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }) });
const { changeLead, armyGenerals, meleeLineup } = await import('../src/legion/MeleeCorps');
const { endDuty, isVanguard, rotatedOrder } = await import('../src/legion/CorpsLineup');
const { getGeneralRecordByGeneralId } = await import('../src/data/FactionGenerals') as any;
const { getLegionEliteLegionName } = await import('../src/data/ExpeditionLegions');
const { PlayerQuestSystem } = await import('../src/player/PlayerQuestSystem');

const team = ['qin_wangben', 'han_d_liubang', 'shanyue_sunce'];
for (const id of team) assert(getGeneralRecordByGeneralId(id), `武将表里没有 ${id}`);
const legion = (more: any = {}): any => {
    const a: any = { id: 'a1', generalId: team[0], staffGeneralIds: team.slice(1), isElite: true, isDestroyed: false, getIsInCombat: () => false, getFactionId: () => 'qin', getSourceCityId: () => null, ...more };
    a.name ??= getLegionEliteLegionName(a) ?? `${getGeneralRecordByGeneralId(a.generalId).generalName}部`;
    return a;
};

const a = legion();
assert(changeLead(a, team[2]));
assert.deepEqual(armyGenerals(a), [team[2], team[1], team[0]]);
assert.equal(a.portraitPath, getGeneralRecordByGeneralId(team[2]).portrait || undefined);
assert.equal(a.name, getLegionEliteLegionName(a) ?? `${getGeneralRecordByGeneralId(team[2]).generalName}部`);
assert(changeLead(a, team[0]));
assert.deepEqual(armyGenerals(a), team, '换回来应和原来一样');

for (let round = 0; round < 20; round++) for (const id of [team[1], team[2], team[0]]) {
    const b = legion({ staffGeneralIds: team.slice(1) });
    if (id !== team[1]) changeLead(b, team[1]);   // 先点一次别人，再改主意
    changeLead(b, id);
    const order = meleeLineup([{ factionId: 'qin', getEntity: () => b }], b.generalId, new Set(), new Set()).map((g) => g.generalId);
    assert.equal(order[0], id, '新主将没打头阵');
    assert.deepEqual([rotatedOrder(armyGenerals(b))[0], [...order].sort()], [id, [...team].sort()], '立绘栏和战场先后不一致，或人数不对');
    endDuty(order);
    assert(!team.some(isVanguard), '打完一场还占着头阵');
}

const own = legion({ name: '玩家自己起的名' });
assert(changeLead(own, team[1]));
assert.equal(own.name, '玩家自己起的名');

for (const [why, bad, id] of [['交战中', legion({ getIsInCombat: () => true }), team[1]], ['已散', legion({ isDestroyed: true }), team[1]], ['外人', legion(), 'nobody'], ['已是主将', legion(), team[0]]] as const) {
    assert(!changeLead(bad, id), why);
    assert.deepEqual(armyGenerals(bad), team, why);
}

const run = (kind: string, army: any): { q: any; said: string[]; synced: number } => {
    const out = { q: { kind, legionId: 'a1', generalId: team[0], generalName: '原主将' }, said: [] as string[], synced: 0 };
    const self: any = { quest: out.q, emitChange() {}, deps: { notify: (m: string) => out.said.push(m), hero: { getHostLegion: () => army, syncHostLead: () => out.synced++ } } };
    (PlayerQuestSystem.prototype as any).changeArmyLead.call(self, army, team[1]);
    return out;
};
const done = run('campaign', legion());
assert.equal(done.q.generalId, team[1]);
assert.equal(done.synced, 1);
assert.equal(run('first_battle', legion()).q.generalId, team[0]);
const busy = run('campaign', legion({ getIsInCombat: () => true }));
assert.equal(busy.q.generalId, team[0]);
assert.match(busy.said[0], /正在交战/);
console.log('换主将：全部通过');
