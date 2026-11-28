import { readFileSync, writeFileSync } from 'node:fs';

const OWN = 'src/data/chronicle/ChronicleCityOwnership.ts';
let s = readFileSync(OWN, 'utf8');

s = s.replace(/(city_yalishanda:\s*\[[^\n]*?)\[-30, 'luoma_diguo'\]/, "$1[-27, 'luoma_diguo']");
s = s.replace(/(city_brundisium:\s*\[[^\n]*?)\[-31, 'luoma_diguo'\],\s*/, '$1');

const y = (s.match(/city_yalishanda:[^\n]+/) || [''])[0];
const b = (s.match(/city_brundisium:[^\n]+/) || [''])[0];
if (y.includes("[-30, 'luoma_diguo']")) throw new Error('yalishanda still -30');
if (!y.includes("[-27, 'luoma_diguo']")) throw new Error('yalishanda missing -27');
if (b.includes("[-31, 'luoma_diguo']")) throw new Error('brundisium still -31');
const n27 = (b.match(/\[-27, 'luoma_diguo'\]/g) || []).length;
if (n27 !== 1) throw new Error(`brundisium -27 count=${n27}`);

writeFileSync(OWN, s, 'utf8');
console.log('OWN ok', { yHas27: true, b27: n27 });
