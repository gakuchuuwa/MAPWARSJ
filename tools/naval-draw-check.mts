/**
 * 史载相持未决的水战（黄天荡）收场自检：真的 BattleField 走一遍平局结算，两边都要留着残兵、不解散、不分胜方。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/naval-draw-check.mts
 */
import assert from 'node:assert/strict';
import { BattleField } from '../src/combat/BattleField';
import { findNavalBattleParam } from '../src/data/NavalBattleParams.generated';
import { fleetBattle } from '../src/naval/fleet/setup';

(globalThis as { Image?: unknown }).Image ??= class {};   // 只算结算，不取高程瓦片
const unit = (id: string, factionId: string, troops: number) => {
    const army = { inCombat: true, scriptMarchExempt: false, weakCheckAfterBattle: true, isDestroyed: false, clearExternalCombatState() { this.inCombat = false; }, setCombatState(v: boolean) { this.inCombat = v; } };
    const u = {
        id, name: id, factionId, unitType: 'legion', troops, isDestroyed: false, army,
        setTroops(n: number) { u.troops = n; }, getPosition: () => ({ lat: 32.21, lng: 119.35 }), getEntity: () => army,
        destroy() { u.isDestroyed = true; }, onBattleEnd() { throw new Error('平局不该报胜负'); },
    };
    return u;
};
const a = unit('韩', 'song', 20000), d = unit('金', 'dajin', 20000);
const bf = new BattleField('song', [a] as never, 'dajin', [d] as never);
let done: string | null = null;
bf.onBattleComplete = (w) => { done = w; };
bf.forceFieldDraw({ attacker: 7000, defender: 14000 });
assert.deepEqual([a.troops, d.troops], [7000, 14000]);
assert.ok(bf.isOver && bf.type === 'field' && bf.isDraw && bf.winnerFactionId === null && done === '');
for (const u of [a, d]) assert.ok(!u.isDestroyed && !u.army.inCombat && u.army.scriptMarchExempt && !u.army.weakCheckAfterBattle);
bf.forceFieldDraw({ attacker: 1, defender: 1 });
assert.equal(a.troops, 7000, '收过场的不许再结一次');

assert.equal(findNavalBattleParam('evt_1780', null)?.winner, 'draw');
const L = { attacker: '城堡时代江南军团', defender: '城堡时代女真军团' };
// 场面：收手的时候两边都还有像样的船
for (let i = 0; i < 6; i++) {
    const side = (factionId: string) => ({ factionId, troops: 20000, shipKey: '' });
    const { sim } = fleetBattle('evt_1780', { attacker: side('song'), defender: side('dajin'), seed: `draw-${i}`, favored: null, isScriptMode: false, attackerRight: i % 2 === 0 } as never, L)!;
    while (!sim.result) sim.step(1 / 30);
    const left = (s: string) => sim.ships.filter((x) => x.side === s && x.state === 'alive').length;
    console.log(`第 ${i + 1} 遍 ${(sim.time / 1.7).toFixed(0)} 秒收手 宋船 ${left('attacker')}/12 金船 ${left('defender')}/40 船力 ${sim.result.loserStrength.toFixed(2)} 对 ${sim.result.winnerStrength.toFixed(2)}`);
    assert.ok(left('attacker') >= 3 && left('defender') >= 15);
}
console.log('平局收场：合格');
process.exit(0);
