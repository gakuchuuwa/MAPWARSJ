/** 逐场海战表自检：npx tsx --import ./tools/sim-preload.mjs tools/ships/check-battles.mts */
import fs from 'node:fs';
import * as N from '../../src/data/NavalBattleParams.generated';
import { ARRAYS, deploy, showCount } from '../../src/naval/ships/array.mjs'; import { BATTLES, RIVER, WATER } from '../../src/naval/ships/battles.mjs'; import { SHIPS } from '../../src/naval/ships/types.mjs';
const P: any[] = Object.values(N).find(v => Array.isArray(v)) as any, keyOf = (p: any) => p.eventId !== '无' ? p.eventId : p.year < 0 ? `无_${-p.year}` : `无${p.year}`; const bad: string[] = [], seen = new Set<string>(), used: Record<string, number> = {}, sure: Record<string, number> = {};
const row = (k: string, name: string, r: any[]) => { const [a, d, w, how, turn, src, s] = r; for (const q of [a, d]) { if (!(ARRAYS as any)[q]) bad.push(`${name} 没有这个阵：${q}`); used[q] = (used[q] ?? 0) + 1; } if (!(WATER as any)[w]) bad.push(`${name} 没有这种水面：${w}`); if (!how || !turn || !src) bad.push(`${name} 缺内容`); if (!['核', '载', '推'].includes(s)) bad.push(`${name} 把握写错：${s}`); sure[s] = (sure[s] ?? 0) + 1; };
for (const p of P) { const k = keyOf(p), r = (BATTLES as any)[k] ?? (RIVER as any)[k]?.r; seen.add(k); if (!r) { bad.push(`缺：${k} ${p.year} ${p.name}`); continue; } row(k, p.name, r); const [a, d] = r[7]?.show ?? showCount(p.attShips, p.defShips); if (a < 1 || d < 1 || a > 44 || d > 44) bad.push(`${p.name} 上场船数 ${a} 对 ${d}`); if (p.attShips && p.defShips && Math.sign(Math.round(Math.log(p.attShips / p.defShips) * 3)) * Math.sign(a - d) < 0) bad.push(`${p.name} 船多船少反了`); }
for (const k in BATTLES) if (!seen.has(k)) bad.push(`多出来的场次：${k}`); for (const k in RIVER) if (!seen.has(k)) bad.push(`江湖水战未入海战表：${k}`);
// 打得到的场次：开战时场上每条船，那一年都得真有（年代见 types.mjs 的 y，替船表见 array.mjs 的 STAND）
{
    const file = 'scratch/naval-rollout/legions.json', L = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}; await import('../../src/config/GameConfig'); const { fleetBattle } = await import('../../src/naval/fleet/setup');
    if (!Object.keys(L).length) bad.push(`没有 ${file}，船的年代没核`);
    for (const k of Object.keys(L)) {
        const side = { factionId: 'x', troops: 20000, shipKey: '' }, { sim, stage } = fleetBattle(k, { attacker: side, defender: side, seed: 'year', favored: null }, { attacker: L[k].att, defender: L[k].def });
        for (const t of new Set([...sim.ships.map((q) => sim.hullOf(q).type), ...[stage.attacker.scout, stage.defender.scout].filter((q) => q !== undefined)])) { const q = (SHIPS as any)[t], y = L[k].year; if (q && (y < q.y[0] || y > q.y[1])) bad.push(`${L[k].name}（${y}）用了当年没有的船：${q.n} ${q.y.join('～')}`); }
    }
}
// 每个阵：不同船数都摆得开，船身不许压在一起
const box = (q: any) => { const c = Math.cos(q.rot), s = Math.sin(q.rot), h = q.L * .47, w = (SHIPS as any)[q.id].B * .42; return [[h, w], [h * .5, w], [h * .5, -w], [h, -w], [-h, -w], [-h, w]].map(([x, y]) => [q.x + x * c - y * s, q.y + x * s + y * c]); }, sep = (A: number[][], B: number[][]) => [A, B].some(p => p.some((v, i) => { const u = p[(i + 1) % p.length], nx = u[1] - v[1], ny = v[0] - u[0], f = (q: number[][]) => q.map(z => z[0] * nx + z[1] * ny), a = f(A), b = f(B); return Math.max(...a) <= Math.min(...b) || Math.max(...b) <= Math.min(...a); }));
for (const k in ARRAYS) for (const id of ['trireme', 'liner', 'panokseon', 'longship', 'louchuan']) for (const n of [6, 13, 24, 40]) { const q = deploy(Array(n).fill(id), k), b = q.map(box); let m = 0; for (let i = 0; i < n; i++) { if (!isFinite(q[i].x + q[i].y + q[i].rot)) bad.push(`${k} 坏坐标`); for (let j = 0; j < i; j++) if (!sep(b[i], b[j])) m++; } if (m) bad.push(`${(ARRAYS as any)[k].n} ${id} ${n} 条：${m} 对船身压着`); }
console.log(`海战 ${Object.keys(BATTLES).length} 场，江湖水战 ${Object.keys(RIVER).length} 场，阵 ${Object.keys(ARRAYS).length} 种；把握 ${JSON.stringify(sure)}；没用到的阵：${Object.keys(ARRAYS).filter(k => !used[k]).map(k => (ARRAYS as any)[k].n).join('、') || '无'}`); console.log('有问题', bad.length); bad.slice(0, 60).forEach(b => console.log(' ', b));
