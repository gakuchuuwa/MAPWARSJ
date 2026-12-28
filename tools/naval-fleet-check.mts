/**
 * 新海战离线验算：同一场多个种子，看时长、谁赢、该出现的动静出没出现、有没有船搁在岸上。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/naval-fleet-check.mts [场数] [场次编号] [细看第几个种子]
 */
import { GameConfig } from '../src/config/GameConfig';
import { fleetBattle } from '../src/naval/fleet/setup';
import type { NavalSide } from '../src/naval/NavalBattleSim';
import { findNavalBattleParam } from '../src/data/NavalBattleParams.generated';
import fs from 'node:fs';

const N = Number(process.argv[2] ?? 40), key = process.argv[3] ?? 'evt_0082', look = process.argv[4] === undefined ? -1 : Number(process.argv[4]), SCALE = GameConfig.COMBAT.SCENE13_TIME_SCALE;
// 各场实际用哪两支军团，由 scratch/naval-rollout/legions.mts 从史实战役名单导出
const file = 'scratch/naval-rollout/legions.json', L = (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {})[key] ?? { att: '古典时代法尔斯军团', def: '古典时代雅典军团' }, P = findNavalBattleParam(key), favored = (P?.winner === 'attacker' || P?.winner === 'defender' ? P.winner : null) as NavalSide | null;
const t0 = Date.now(), T: number[] = [], win: Record<NavalSide, number> = { attacker: 0, defender: 0 }, tally: Record<string, number> = {}, seen: Record<string, number> = {}, left: number[] = [], lost: number[] = [], first: number[] = [];
const ground: Record<string, number[]> = {};
let land = 0, steps = 0, cost = 0;
for (let i = look < 0 ? 0 : look; i < (look < 0 ? N : look + 1); i++) {
    const { sim } = fleetBattle(key, { attacker: { factionId: 'a', troops: 20000, shipKey: '' }, defender: { factionId: 'd', troops: 20000, shipKey: '' }, seed: `fleet-${i}`, favored, isScriptMode: favored !== null, attackerRight: i % 2 === 0, windCode: P?.windCode ?? undefined, weatherKind: P?.weatherKind ?? undefined }, { attacker: L.att, defender: L.def })!;
    if (T.length === 0) console.log(`${key} ${L.name ?? ''} 船 ${sim.ships.filter((s) => s.side === 'attacker').length} 对 ${sim.ships.filter((s) => s.side === 'defender').length} 应胜 ${favored}`);
    const had = new Set<string>(); let g = 0, ram = -1, next = 0;
    while (!sim.result && g++ < 20000) {
        const c0 = performance.now(); sim.step(1 / 30); cost += performance.now() - c0; steps++;
        for (const f of sim.drainFx()) { const k = f.k === 'volley' ? f.arm : f.k; tally[k] = (tally[k] ?? 0) + 1; had.add(k); if (f.k === 'ram' && ram < 0) ram = sim.time; }
        for (const e of sim.drainEvents()) { const k = e.type === 'sixSkill' ? '计' : e.type === 'capture' ? '夺船' : e.type === 'rout' ? '溃散' : e.type === 'ignite' ? '着火' : ''; if (k) { tally[k] = (tally[k] ?? 0) + 1; had.add(k); } }
        if (g % 30 === 0) for (const s of sim.ships) if (s.state === 'alive' && !sim.isWaterHere(s.x, s.y)) { land++; if (look >= 0) { const k = `${s.id}${s.side[0]}${s.routing ? '逃' : ''}`; (ground[k] ??= [sim.time | 0, Math.round(s.x / 4 - 350), Math.round(s.y / 4 - 200), 0])[3]++; } }
        if (look >= 0 && sim.time >= next) {
            next += 8; const S = sim.ships, m = (side: NavalSide) => { const a = S.filter((s) => s.side === side && s.state === 'alive'); return `${a.length} 条 士气 ${sim.morale(side).toFixed(2)} x ${(a.reduce((p, s) => p + s.x, 0) / Math.max(1, a.length) / 4 - 350).toFixed(0)} 退 ${a.filter((s) => sim.hullOf(s).quit).length}`; };
            console.log(`${sim.time.toFixed(0)}s 攻 ${m('attacker')} ｜ 守 ${m('defender')} ｜ 撞 ${tally.ram ?? 0} 扫桨 ${tally.oars ?? 0} 自撞 ${tally.clash ?? 0} 跳帮 ${tally.grapple ?? 0} 沉 ${tally.sink ?? 0} 夺 ${tally['夺船'] ?? 0} 着火 ${tally['着火'] ?? 0} ${sim.phase}`);
        }
    }
    for (const k of had) seen[k] = (seen[k] ?? 0) + 1;
    if (!sim.result) { console.log('没打完', i); continue; }
    T.push(sim.time / SCALE); first.push(ram / SCALE); win[sim.result.winner]++; left.push(sim.result.winnerStrength); lost.push(sim.result.loserStrength);
}
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
console.log(`${key} ${T.length} 场 · 真实时长 平均 ${avg(T).toFixed(0)}s 最短 ${Math.min(...T).toFixed(0)}s 最长 ${Math.max(...T).toFixed(0)}s · 头一撞 ${avg(first).toFixed(0)}s · 攻方胜 ${win.attacker} 守方胜 ${win.defender} · 胜方余 ${(avg(left) * 100).toFixed(0)}% 败方余 ${(avg(lost) * 100).toFixed(0)}% · 船在岸上 ${land} 船次 · 每步 ${(cost / steps).toFixed(3)}ms · 共 ${((Date.now() - t0) / 1000).toFixed(0)}s`);
console.log(Object.entries(tally).map(([k, v]) => `${k} 平均 ${(v / Math.max(1, T.length)).toFixed(1)}（${seen[k] ?? 0} 场有）`).join('　'));
if (look >= 0 && land) console.log('压岸的船（几号哪边：第几秒、x、y、多少次）', JSON.stringify(ground));
