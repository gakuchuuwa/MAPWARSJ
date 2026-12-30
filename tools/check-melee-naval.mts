/** 乱斗舰队遭遇回归。npm test -- melee-naval */
import assert from 'node:assert/strict';
import { LEVEL_2_CIV_62_LEGIONS } from '../src/data/level2Civ62Legions';
import { LEVEL_3_LEGION_NAMES } from '../src/data/level3CustomLegions';
import { NAVAL_BATTLE_PARAMS } from '../src/data/NavalBattleParams.generated';
import { NAVAL_TIME_LIMIT, NAVAL_WORLD_H, NAVAL_WORLD_W, type NavalSimInit } from '../src/naval/NavalBattleSim';
import { battleKey } from '../src/naval/fleet/layout';
import { fleetBattle } from '../src/naval/fleet/setup';
import { FLEETS } from '../src/naval/ships/fleets.mjs';

const init: NavalSimInit = {
    attacker: { factionId: 'a', troops: 64003, shipKey: '' },
    defender: { factionId: 'd', troops: 12671, shipKey: '' },
    attackerRight: true, seed: 'melee-naval', noTimeLimit: true,
};
const names = [...LEVEL_2_CIV_62_LEGIONS.map(l => l.name), ...LEVEL_3_LEGION_NAMES];
for (const name of names) {
    const battle = fleetBattle(null, init, { attacker: name, defender: name });
    assert.ok(battle, name);
    const { sim } = battle;
    for (const side of ['attacker', 'defender'] as const) {
        const ships = sim.ships.filter(s => s.side === side);
        assert.ok(ships.length >= 6 && ships.length <= 40, name);
        assert.deepEqual(ships.filter(s => s.role === 'flag').map(s => s.shipKey), [FLEETS[name].flag], name);
        assert.ok(ships.every(s => s.hp === s.maxHp && sim.isWaterHere(s.x, s.y)), name);
        assert.ok(ships.every(s => s.speed === 0 && sim.hullOf(s).spin === 0), `${name} 排阵后须静止`);
    }
    assert.ok(Math.abs(sim.getInitialHull('attacker') / sim.getInitialHull('defender') - init.attacker.troops / init.defender.troops) < 1e-6, name);
}

const legions = { attacker: '帝国时代朝鲜军团', defender: '帝国时代武家军团' };
const water: NonNullable<NavalSimInit['isWater']>[] = [
    () => true, (_, y) => y > NAVAL_WORLD_H / 2 - 150, x => Math.abs(x - NAVAL_WORLD_W / 2) < 100,
];
for (const [banks, isWater] of water.entries()) {
    const attackerRight = banks !== 1;
    // 两岸和单岸各测一次大兵力差，互换强弱，不能把弱方船力抬到固定下限。
    const attacker = { ...init.attacker, troops: banks === 1 ? 5000 : 150000 };
    const defender = { ...init.defender, troops: banks === 1 ? 150000 : 5000 };
    const { sim, stage } = fleetBattle(null, { ...init, attacker, defender, attackerRight, isWater }, legions)!;
    assert.ok(Math.abs(sim.getInitialHull('attacker') / sim.getInitialHull('defender') - attacker.troops / defender.troops) < 1e-6, '船力须保持实际兵力比');
    assert.equal([-310, 310].filter(y => stage.height(0, y) > 0).length, banks);
    assert.equal(sim.ships[0].x > NAVAL_WORLD_W / 2, attackerRight);
    assert.ok(!stage.tide && !stage.barriers && !stage.part && !stage.skiffs);
    assert.ok(sim.hulls.every(h => !h.tie && !h.brand));
    if (banks === 0) {
        sim.time = NAVAL_TIME_LIMIT;
        sim.step(1 / 30);
        assert.equal(sim.result, null, '不限时的海战不能到点判胜');
        continue;
    }
    while (!sim.result && sim.time < 1800) { sim.step(1 / 30); sim.drainEvents(); sim.drainFx(); }
    assert.ok(sim.result && sim.result.winnerStrength > 0 && sim.result.winnerStrength <= 1, '须自然收场并折算残兵');
}
// 全部 115 场史实海战与江湖水战均走新海战，含未手写专场的 79 场（如诺提姆之战 无_406）
for (const p of NAVAL_BATTLE_PARAMS) {
    const key = battleKey(p);
    const { sim } = fleetBattle(key, { ...init, attackerRight: true, windCode: p.windCode, weatherKind: p.weatherKind }, legions);
    assert.ok(sim.ships.length >= 12, `${key} (${p.name}) 船数异常`);
    assert.ok(sim.ships.every(s => sim.isWaterHere(s.x, s.y)), `${key} (${p.name}) 开局有船在岸上`);
}
// 未知场次与空军团名均自动兜底进入新海战，不再退回老场面
const fallback = fleetBattle('unknown', init, { attacker: '', defender: '不存在的军团' });
assert.ok(fallback.sim.ships.length >= 12, '未知场次与缺军团须兜底进入新海战');
assert.ok(fleetBattle('evt_0820', init, legions).stage.skiffs, '赤壁仍按专场布置火船和走舸');
assert.ok(fleetBattle('无_406', { ...init, isNightBattle: true }, legions).stage.night, '夜战标记须透传到新海战');
console.log(`海战全覆盖通过：${names.length} 支军团、${NAVAL_BATTLE_PARAMS.length} 场史实水海战、外海/近岸/海峡、兵力、朝向、收场及兜底。`);
// 旗舰沉了或被夺，武将就下阵：清空集气、不能再放计，剩下的船接着打；没有武将的一方不集气
for (const how of ['沉没', '被夺', '无将'] as const) {
    const side = (generalId: string | null) => ({ factionId: generalId ?? 'x', troops: 20000, shipKey: '', generalId });
    const { sim } = fleetBattle(null, { ...init, attacker: side(how === '无将' ? null : 'jiujiang_zhouyu'), defender: side('gen_julius_caesar') }, legions)!, S = sim as any;
    assert.deepEqual([sim.generalAfield('attacker'), sim.generalAfield('defender')], [how !== '无将', true], how);
    const flag = sim.flagship('attacker')!;
    sim.skillGauge.attacker = 80;
    if (how === '沉没') S.sink(flag); else if (how === '被夺') { flag.side = 'defender'; flag.role = 'main'; }
    sim.step(1 / 30);
    assert.deepEqual([sim.generalAfield('attacker'), sim.skillGauge.attacker], [false, 0], `${how}：还在集气`);
    for (let i = 0; i < 900 && !sim.result; i++) sim.step(1 / 30);
    assert.deepEqual([sim.skillCastSeq.attacker, sim.countAlive('attacker') > 0], [0, true], `${how}：还放了计，或余船没接着打`);
}
// 史实胜方的旗舰打不沉、夺不走；败方的照常沉
{
    const side = (generalId: string) => ({ factionId: generalId, troops: 20000, shipKey: '', generalId });
    const { sim } = fleetBattle(null, { ...init, noTimeLimit: false, isScriptMode: true, favored: 'attacker', attacker: side('jiujiang_zhouyu'), defender: side('gen_julius_caesar') }, legions)!, S = sim as any;
    S.sink(sim.flagship('attacker')); S.sink(sim.flagship('defender')); S.defectShips('defender', 'attacker', 1e9);
    assert.deepEqual([sim.generalAfield('attacker'), sim.generalAfield('defender')], [true, false], '史实胜方丢了旗舰，或败方旗舰沉了还在阵');
}
console.log('海战：旗舰沉没或被夺即下阵，不集气不放计，余船接着打');
