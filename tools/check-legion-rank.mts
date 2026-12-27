/** 军团战力榜自检：记账口径、算法能不能认出真强真弱、存盘来回不丢不重。用法：npx tsx tools/check-legion-rank.mts */
import { LegionTally, type BattleRecord } from '../src/ui/scene13/LegionTally';
// @ts-expect-error 网页直接加载的纯 JS，没有类型
import { rankLegions, parseRecords, MIN_BATTLES } from '../public/legion-rank-math.js';

const errors: string[] = [], fail = (s: string) => errors.push(s);
const legion = (f: 0 | 1, name: string) => ({ f, legion: name, generalId: name, factionId: 'x', general: name, faction: 'x' });

// 记账：观众的兵不算，倒戈后砍自己人不算，按兵数折算
{
    const t = new LegionTally(), a = t.add(legion(0, '甲')), b = t.add(legion(1, '乙')), c = t.add(legion(0, '丙'));
    t.kill(a, b, 2); t.kill(b, a, 1); t.kill(undefined, b, 9); t.kill(a, undefined, 9); t.kill(a, c, 9);
    const r = t.record('晋级赛', '试', 'attacker', [100, 0], 20)!;
    if (JSON.stringify(r.pairs) !== '[[0,1,40,20]]') fail(`记账不对：${JSON.stringify(r.pairs)}`);
    if (new LegionTally().record('晋级赛', '空', 'draw', [0, 0], 20)) fail('没打起来的也存了一场');
    const line = `${JSON.stringify(r)}\n`;
    if (parseRecords(`${line}${line}{"id":"残`, [r]).length !== 1) fail('重复或写坏的行没处理好');
}
// 算法：定好 40 支军团的真实强弱，强的专打强的、弱的专打弱的，看排出来的次序对不对
{
    const N = 40, truth = (i: number) => 1.8 ** ((i - N / 2) / (N / 2)), records: BattleRecord[] = [];
    let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let g = 0; g < 900; g++) {
        const i = Math.floor(rnd() * N), j = Math.max(0, Math.min(N - 1, i + Math.round((rnd() - 0.5) * 12)));
        if (i === j) continue;
        const p = truth(i) / (truth(i) + truth(j)) + (rnd() - 0.5) * 0.2, ab = Math.round(16000 * p);
        records.push({ id: `${g}`, at: `${g}`, kind: '晋级赛', title: '', winner: p > 0.5 ? 'attacker' : 'defender', left: [0, 0], legions: [legion(0, `L${i}`), legion(1, `L${j}`)], pairs: [[0, 1, ab, 16000 - ab]] });
    }
    records.push({ ...records[0], id: 'x', kind: '野战', legions: [legion(0, '野战军'), legion(1, 'L0')] });
    const rows = rankLegions(records).filter((r: { battles: number }) => r.battles >= MIN_BATTLES) as { name: string; power: number; battles: number; kills: number; losses: number }[];
    const at = rows.map(r => +r.name.slice(1)), n = at.length;
    const rank = at.slice().sort((a, b) => b - a), rho = 1 - 6 * at.reduce((s, v, k) => s + (k - rank.indexOf(v)) ** 2, 0) / (n * (n * n - 1));
    if (rows.some(r => r.name === '野战军')) fail('非晋级赛的也进了排名');
    if (rho < 0.95) fail(`排出来的次序和真实强弱对不上：相关 ${rho.toFixed(3)}`);
    if (at[0] < N - 4 || at[n - 1] > 3) fail(`最强最弱认错：L${at[0]}、L${at[n - 1]}`);
    if (rows.reduce((s, r) => s + r.kills - r.losses, 0) !== 0) fail('斩敌总数和折损总数对不上');
    console.log(`40 支假军团：次序相关 ${rho.toFixed(3)}，最强 ${rows[0].name} 战力 ${rows[0].power.toFixed(0)}（真 ${(100 * truth(at[0])).toFixed(0)}），最弱 ${rows[n - 1].name} 战力 ${rows[n - 1].power.toFixed(0)}（真 ${(100 * truth(at[n - 1])).toFixed(0)}）`);
}
console.log(errors.length ? errors.map(e => `✗ ${e}`).join('\n') : '全部合格');
process.exitCode = errors.length ? 1 : 0;
