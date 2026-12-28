// 舰队表自检：250 支军团一支不漏、船型都有定义、船的年代与军团时代对得上、没有画了不用的船。用法：node tools/ships/check.mjs
import fs from 'fs'; import { SHIPS, WAY } from '../../src/naval/ships/types.mjs'; import { FLEETS, liveryOf } from '../../src/naval/ships/fleets.mjs'; import { buildShip } from '../../src/naval/ships/build.mjs'; import { ARMS } from '../../src/naval/ships/arms.mjs';
const src = fs.readFileSync('src/data/LegionNavalFleets.generated.ts', 'utf8'), names = [...src.matchAll(/^\s+"([^"]+)": \{ flagShipKey/gm)].map(m => m[1]), bad = [], used = new Map();
const SPAN = { a: [-1300, 600], f: [500, 1130], c: [1000, 1550], i: [1450, 1900] };
for (const n of names) if (!FLEETS[n]) bad.push('没有舰队：' + n); for (const n in FLEETS) if (!names.includes(n)) bad.push('多出来的：' + n);
for (const [n, f] of Object.entries(FLEETS)) { if (!f.why) bad.push('没写依据：' + n); for (const r of ['flag', 'main', 'front', 'back']) { const s = SHIPS[f[r]]; if (!s) { bad.push(`${n} ${r} 没有这种船：${f[r]}`); continue; } used.set(f[r], (used.get(f[r]) ?? 0) + 1); const [a, b] = SPAN[f.age]; if (s.y[1] < a || s.y[0] > b) bad.push(`${n} ${s.n} 年代不对：${s.y}`); } if (!liveryOf(n)) bad.push('没有涂装：' + n); }
for (const k in SHIPS) { if (!used.has(k)) bad.push('画了没用上：' + SHIPS[k].n + ' ' + k); for (const w of SHIPS[k].w) if (!WAY[w]) bad.push(k + ' 打法写错：' + w); if (!SHIPS[k].why) bad.push(k + ' 没写依据'); }
// 说明里写了抛石、拍竿、火炮的，模型上就得真有；火药以前绝迹的船不许装炮；每种船都要登记甲板兵器
const PART = { stone: ['catapult', 'trebuchet'], pole: ['paigan'], head: ['bowguns'], side: ['guns'] };
for (const [k, s] of Object.entries(SHIPS)) { const x = (s.x ?? []).map(q => q[0]); for (const w of s.w) if (PART[w] && !PART[w].some(p => x.includes(p))) bad.push(`${k} ${s.n} 打法写了「${WAY[w]}」，模型上没有`); if (s.y[1] < 1300 && (x.includes('guns') || x.includes('bowguns'))) bad.push(`${k} ${s.n} 早于火炮，却装了炮`); if (!ARMS[k]) bad.push(`${k} ${s.n} 没登记甲板兵器（arms.mjs）`); }
for (const k in ARMS) if (!SHIPS[k]) bad.push('甲板兵器登记了不存在的船：' + k);
let faces = 0, big = ['', 0]; for (const [k, s] of Object.entries(SHIPS)) { const m = buildShip({ id: k, ...s }); faces += m.n; if (m.n > big[1]) big = [k, m.n]; if (m.v.some(q => typeof q !== 'number' || q !== q)) bad.push(k + ' 网格有坏值'); }
console.log(`军团 ${names.length}，舰队 ${Object.keys(FLEETS).length}，船型 ${Object.keys(SHIPS).length}，平均 ${Math.round(faces / Object.keys(SHIPS).length)} 面，最多 ${big.join(' ')} 面`); console.log(bad.length ? '有问题 ' + bad.length + '：\n' + bad.join('\n') : '有问题 0'); process.exitCode = bad.length ? 1 : 0;
