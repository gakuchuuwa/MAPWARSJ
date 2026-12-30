/**
 * 进战术模式门槛自检：野战、攻城同一条——双方都有武将、合计（连援军）各 5000。
 * 用法：npm test -- tactical-gate
 */
import assert from 'node:assert/strict';

const { meetsTacticalGate: gate } = await import('../src/combat/TacticalGate');
const legion = (troops: number, generalId?: string) => ({ troops, generalId, factionId: 'qin', unitType: 'legion' });
const city = (troops: number, guard?: string, factionId = 'zhao') => ({ troops, factionId, unitType: 'city', getEntity: () => ({ _siegeGarrisonGeneralId: guard }) });

assert.ok(gate([legion(5000, 'a')], [legion(5000, 'b')]), '野战双方有将各 5000 应进');
assert.ok(gate([legion(5000, 'a')], [city(5000, 'b')]), '攻城与野战同一门槛');
assert.ok(!gate([legion(5000, 'a')], [city(4999, 'b')]), '守方不足 5000 不进');
assert.ok(!gate([legion(4999, 'a')], [city(20000, 'b')]), '攻方不足 5000 不进');
assert.ok(!gate([legion(30000, 'a')], [city(30000)]), '守方无将不进');
assert.ok(!gate([legion(30000)], [city(30000, 'b')]), '攻方无将不进');
assert.ok(!gate([legion(30000, 'a')], [city(30000, 'b', 'panshu')]), '无主据点不进');
assert.ok(gate([legion(9000, 'a')], [city(3000), legion(2000, 'b')]), '援军的兵和武将都要算');
// 2026-12-30 主人令：打玩家随军的出征目标城，守军再少、没有武将也进；路上别的城照旧
const goer = (troops: number, goal: string) => ({ ...legion(troops, 'a'), getEntity: () => ({ expeditionCityId: goal }) });
assert.ok(gate([goer(3000, 'c1')], [{ ...city(800), id: 'c1' }]), '出征目标城没进战术模式');
assert.ok(!gate([goer(30000, 'c2')], [{ ...city(800), id: 'c1' }]), '不是目标的小城也进了战术模式');
assert.ok(!gate([goer(30000, 'c1')], [{ ...city(0), id: 'c1' }]), '空城没得打，不该进');
console.log('进战术模式门槛 11 项通过');

// 开局武将技会先增减兵：够不够格按到场兵力判，不许因为开局被削了兵就进不去
const g = globalThis as any;
g.window ??= g;
g.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { LandSeaSystem, LandTerrainSystem } = await import('../src/world/land-sea');
LandSeaSystem.isSeaAt = () => false;   // Node 里没有 Image
LandTerrainSystem.classifyAt = () => 'plain';
const { CombatSystem } = await import('../src/combat/CombatSystem');
const { FACTION_GENERALS } = await import('../src/data/FactionGenerals');
const ids = Object.values(FACTION_GENERALS).flat().map((x: any) => x.generalId as string).filter(Boolean);
const quiet = console.log;
let cut = 0, wrong = 0, leaked = 0;
const unit = (id: string, troops: number, generalId: string, factionId: string) => {
    const u: any = {
        id, name: id, troops, maxTroops: 99999, generalId, factionId, unitType: 'legion', isDestroyed: false,
        setTroops(n: number) { u.troops = n; }, getPosition: () => ({ lat: 35, lng: 110 }), getEntity: () => u,
        onVictory() {}, onDefeat() {}, showDamage() {},
    };
    return u;
};
console.log = () => {};
for (let i = 0; i < 400; i++) {
    const cs = new CombatSystem();
    const def = unit('d', 5200, ids[(i * 7 + 3) % ids.length], 'zhao');
    let seen = false;
    cs.onRegionalBattleStart = (_a, _d, _p, _q, _t, _x, _n, bf) => { seen = bf!.arrivedQualified; };
    const bf = cs.startRegionalBattle('qin', [unit('a', 12000, ids[(i * 13) % ids.length], 'qin')], 'zhao', [def]);
    if (def.troops < 5000) cut++;
    if (!seen) wrong++;
    if (bf.arrivedQualified) leaked++;
}
console.log = quiet;
assert.equal(wrong, 0, '到场够格的仗没有判成够格');
assert.equal(leaked, 0, '开战回调之后标记要清掉');
assert.ok(cut > 0, '样本里应当有开局被削到 5000 以下的');
console.log(`开局削兵：400 场守方 5200 人，${cut} 场开战前就被削到 5000 以下，全部照样进战术模式`);
