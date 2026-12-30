/**
 * 乱斗每季分兵自检：走真的 RecruitmentSystem.growMeleeGarrisons。
 *   · 首都、边境、在外军团平分，哪份用不完匀给另外两份，发出去的兵不多于出的兵；
 *   · 军团只补到出征时的兵力，一季最多补编制的一成；
 *   · 断粮、交战、回城解散、经典战、剧本军团、别家军团不补；
 *   · 断开的地盘各补各的；没有军团在外时，首都、边境照旧对半分。
 * 用法：npm test -- melee-refill
 */
import assert from 'node:assert/strict';

const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { localStorage: store, window: globalThis });
const { RecruitmentSystem } = await import('../src/ai/RecruitmentSystem');
const { setGameModeProvider } = await import('../src/data/generalOnStage');
const { meleeBoundFactionOf, meleeTraitCulture, setMeleeTimeSource, syncMeleeRandomOwners } = await import('../src/events/meleeRandomOwners');
const { CITIES_V2 } = await import('../src/data/cities_v2');
const { CITY_CONFIG } = await import('../src/config/CityConfig');
const { GameConfig } = await import('../src/config/GameConfig');
const { toCulture66 } = await import('../src/systems/CultureHierarchy');

setGameModeProvider(() => 'melee');
const cities = new Map<string, any>(CITIES_V2.map((c) => [c.id, { ...c, latitude: c.lat, longitude: c.lng, troops: 0 }]));
const manager: any = {
    getCities: () => [...cities.values()], getCity: (id: string) => cities.get(id), getFactionName: (id: string) => id, updateCityLabel() {},
    updateCity(id: string, patch: any) { Object.assign(cities.get(id), patch); },
};
setMeleeTimeSource(() => 0);
syncMeleeRandomOwners(manager, 'melee');

// 首都 — 边境 — 敌城；另有一座断开的飞地
const plain = (c: any): boolean => (GameConfig.CULTURE_COMBAT.RECRUIT_TABLE[toCulture66(c.buildingStyle)] ?? 1) === 1;
const all = [...cities.values()];
const capital = all.find((c) => c.type === 'big_city' && plain(c) && meleeBoundFactionOf(c.id) === c.factionId
    && !['SASANIAN', 'AMERICA', 'ORIE'].includes(meleeTraitCulture(c.factionId) ?? '') && !GameConfig.CULTURE_COMBAT.STEPPE_CULTURES.includes(meleeTraitCulture(c.factionId) ?? ''))!;
const us = capital.factionId as string;
const free = all.filter((c) => c.type === 'big_city' && c.id !== capital.id && plain(c) && !meleeBoundFactionOf(c.id));
const rest = free.length >= 2 ? free : all.filter((c) => c.type === 'big_city' && c.id !== capital.id && plain(c));
const [border, exclave] = rest;
const foe = all.find((c) => c.factionId !== us && ![capital, border, exclave].includes(c))!;
border.factionId = exclave.factionId = us;
const world = [capital, border, exclave, foe];
const roads: Record<string, string[]> = { [capital.id]: [border.id], [border.id]: [capital.id, foe.id], [exclave.id]: [foe.id], [foe.id]: [border.id, exclave.id] };

const legion = (at: any, now: number, full: number, more: any = {}): any => {
    const a: any = {
        type: 'legion', troops: now, isOnSea: false, timeSinceSupply: 0, getFactionId: () => us, getPosition: () => ({ lat: at.latitude, lng: at.longitude + 0.3 }),
        getTroops: () => a.troops, getMaxTroops: () => full, getIsInCombat: () => false, addTroops: (n: number) => { a.troops = Math.min(full, a.troops + n); }, ...more,
    };
    return a;
};
/** 跑一季，返回首都、边境、飞地各收多少 */
function season(armies: any[], troops: [number, number, number] = [0, 0, 0]): [number, number, number] {
    [capital, border, exclave].forEach((c, i) => { c.troops = troops[i]; });
    foe.troops = 1e6;
    const r: any = new RecruitmentSystem(manager, { getArmies: () => armies } as any);
    r.neighborCityIds = (id: string) => roads[id];
    r.growMeleeGarrisons(world);
    return [capital.troops - troops[0], border.troops - troops[1], exclave.troops - troops[2]];
}
const POOL = 2 * CITY_CONFIG.big_city.meleeRecruitPerSeason, ONE = POOL / 2;
const near = (a: number, b: number, what: string): void => assert.ok(Math.abs(a - b) <= 2, `${what}：${a}，应为 ${b}`);

let [c, b, e] = season([]);
near(c, ONE, '没有军团在外，首都'); near(b, ONE, '没有军团在外，边境'); near(e, ONE, '飞地自收自用');

let a = legion(border, 40000, 90000);
[c, b, e] = season([a]);
near(c, POOL / 3, '首都一份'); near(b, POOL / 3, '边境一份'); near(a.troops - 40000, POOL / 3, '军团一份');
assert.equal(c + b + a.troops - 40000, POOL, '发出去的兵与出的兵对不上');
near(e, ONE, '军团不在飞地旁边，飞地照旧');

a = legion(border, 89700, 90000);
[c, b] = season([a]);
assert.equal(a.troops, 90000, '只补到出征时的兵力');
assert.equal(c + b, POOL - 300, '军团用不完的匀给首都和边境');

a = legion(border, 5000, 9000);
season([a]);
assert.equal(a.troops, 5900, '一季最多补编制的一成');

a = legion(exclave, 40000, 90000);
[c, b, e] = season([a]);
near(a.troops - 40000, ONE / 2, '飞地旁边的军团用飞地的兵'); near(c + b, POOL, '本土的兵不去飞地');

for (const [what, more] of Object.entries({
    断粮: { timeSinceSupply: 15.1 }, 交战: { getIsInCombat: () => true }, 回城解散: { isRetreatingHome: true }, 史实战役: { classicBand: true },
    剧本: { isScriptArmy: true }, 别家: { getFactionId: () => foe.factionId }, 覆灭: { isDestroyed: true }, 满员: { getMaxTroops: () => 40000 },
})) {
    if (what === '别家') foe.troops = 1e6;
    a = legion(border, 40000, 90000, more);
    [c, b] = season([a]);
    if (what !== '别家') assert.equal(a.troops, 40000, `${what}的军团不该补兵`);
    assert.equal(c + b, POOL, `${what}的军团占了首都和边境的份`);
}
console.log('乱斗每季分兵：首都、边境、在外军团平分，各项通过');
