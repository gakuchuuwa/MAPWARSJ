/**
 * 赤壁走舸自检：每条火船后头一条走舸，人都接下来、都解了缆、最后系回自家大船，或赶不上就在战场后头歇着；中途不上岸、不从别的船身上穿过去。
 * 跑法：npx tsx --import ./tools/sim-preload.mjs tools/naval-skiff-check.mts [场数]
 */
import { fleetBattle } from '../src/naval/fleet/setup';
import { Skiffs } from '../src/naval/fleet/skiffs';
import { M } from '../src/naval/fleet/FleetSim';
import { NAVAL_WORLD_H, NAVAL_WORLD_W } from '../src/naval/NavalBattleSim';
import { findNavalBattleParam } from '../src/data/NavalBattleParams.generated';

const N = Number(process.argv[2] ?? 8), KEY = 'evt_0820', CX = NAVAL_WORLD_W / 2, CY = NAVAL_WORLD_H / 2, p = findNavalBattleParam(KEY)!; let bad = 0;
for (let seed = 0; seed < N; seed++) {
    const f = fleetBattle(KEY, { attacker: { factionId: 'a', troops: 30000, shipKey: '' }, defender: { factionId: 'd', troops: 30000, shipKey: '' }, seed: 'fleet-' + seed, favored: p.winner, isScriptMode: true, attackerRight: seed % 2 === 1, windCode: p.windCode, weatherKind: p.weatherKind } as any, { attacker: '古典时代吴越军团', defender: '古典时代华夏军团' })!;
    const sim = f.sim, set = new Skiffs(sim), at = (id: number) => { const s = sim.ships[id]; return { x: s.x, y: s.y, rot: s.heading }; }, cut = new Map<number, number>(), home = new Map<number, number>(); let hit = 0, shore = 0, lit = 0, t = 0;
    while (!sim.result && t < 400) {
        sim.step(1 / 30); sim.drainEvents(); sim.drainFx(); set.step(1 / 30, at); t += 1 / 30;
        for (const k of set.all) {
            if (k.host < 0 && !cut.has(k.from)) { cut.set(k.from, t); if (sim.hullOf(sim.ships[k.from]).blaze > 0) lit++; }
            if (k.stage === 'back' && !home.has(k.from)) home.set(k.from, t);
            if (k.host >= 0) continue;
            if (!sim.isWaterHere(CX + k.x * M, CY + k.y * M)) shore++;
            for (const o of sim.ships) { if (o.state !== 'alive' || (o.id === k.from && t - cut.get(k.from)! < 3)) continue; const dx = k.x - (o.x - CX) / M, dy = k.y - (o.y - CY) / M, c = Math.cos(o.heading), n = Math.sin(o.heading), h = sim.hullOf(o); if (Math.abs(dx * c + dy * n) < h.L / M / 2 && Math.abs(dy * c - dx * n) < h.B / M / 2) hit++; }
        }
    }
    const rest = set.all.filter((k) => k.stage === 'row' && k.rest).length;
    const span = (m: Map<number, number>) => m.size ? `${Math.min(...m.values()).toFixed(0)}～${Math.max(...m.values()).toFixed(0)} 秒` : '无', ok = set.all.length === 8 && cut.size === 8 && home.size + rest === 8 && home.size >= 3 && !shore && hit < 30; if (!ok) bad++;
    console.log(`${ok ? '合格' : '不合格'}  种子 ${seed}：走舸 ${set.all.length}，解缆 ${cut.size}（${span(cut)}，火船已着 ${lit}），回到大船 ${home.size}（${span(home)}），在后头歇着 ${rest}，穿船身 ${(hit / 30).toFixed(1)} 船秒，上岸 ${shore}，全场 ${t.toFixed(0)} 秒`);
}
console.log(bad ? `有问题 ${bad}` : '全部合格'); process.exit(bad ? 1 : 0);
