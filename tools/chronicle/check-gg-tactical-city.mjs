/**
 * 检查「战术播报改写＋战后据点易手史料」交付（2026-11-18）。
 * 跑法：node tools/chronicle/check-gg-tactical-city.mjs <底表.json> <交付.json 或 单场交付文件夹> [CC修正表.json]
 * 卡：场数对齐、字数 89–144、阿拉伯数字、括号、兵力确数、查证笔记口吻、地形套话开头、战后政治收尾、
 *     万能句、分句重复、对观众说话；易手 cityId 必须在底表、势力代号必须是这一场攻守双方。
 */
import fs from 'node:fs';
import path from 'node:path';

const [sheetPath, delPath, fixPath] = process.argv.slice(2);
const fixT = fixPath ? (JSON.parse(fs.readFileSync(fixPath, 'utf8')).tactical ?? {}) : {};
const sheet = JSON.parse(fs.readFileSync(sheetPath, 'utf8')).events;
const readDel = (p) => {
  if (fs.statSync(p).isDirectory()) {
    return fs.readdirSync(p).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(p, f), 'utf8')));
  }
  return JSON.parse(fs.readFileSync(p, 'utf8'));
};
const del = readDel(delPath);
const byId = new Map(del.map((d) => [d.eventId, d]));
const L = (s) => [...String(s ?? '').replace(/\s/g, '')].length;
const errs = [], warns = [];
const E = (id, m) => errs.push(`${id} ${m}`), W = (id, m) => warns.push(`${id} ${m}`);

const META = /史料|记载|史载|据载|所载|未详|不详|播报|战后行动|学者|一说|或说|相传/;
const TERRAIN_OPEN = /^[^，。]{0,14}(坐落|地处|位于|三面环水|依山傍水|背山面|地势险要)/;
const TERRAIN_ANY = /三面环水|依山傍水|背山面水|背山面海|地势险要/;
const AFTERMATH = /至此覆灭|从此|自此|纳入霸权|称霸|迁往|远迁|签约|和约|割让|改立|就此灭亡|宣告|标志着|彰显/;
const FILLER = /激烈厮杀|奋勇杀敌|喊杀声|摩拳擦掌|血战就此|杀声震天|殊死搏斗|一场血战|英勇无畏/;
const TROOPS = /[一二三四五六七八九十百千万两数几]+[十百千万]+(?:名|人|骑|兵|艘|乘|众|甲|卒)|十余万|数十万|数万|数千|上万/;
const YOU = /你|您|玩家|观众|壮士/;

for (const s of sheet) {
  const d = byId.get(s.eventId);
  if (!d) { E(s.eventId, '缺交付'); continue; }
  const t = String(fixT[s.eventId] ?? d.战术播报 ?? '');
  const n = L(t);
  if (n < 89 || n > 144) (n < 89 ? W : E)(s.eventId, `战术 ${n} 字（89–144）${n < 89 ? '，看存疑说明：' + (d.存疑说明 || '无') : ''}`);
  if (d.战术播报字数 !== undefined && d.战术播报字数 !== n) W(s.eventId, `自报字数 ${d.战术播报字数}，实际 ${n}`);
  if (/[0-9０-９]/.test(t)) E(s.eventId, '阿拉伯数字');
  if (/[（(［\[〔【]/.test(t)) E(s.eventId, '括号');
  const m = t.match(TROOPS); if (m) E(s.eventId, `兵力数字「${m[0]}」`);
  const mm = t.match(META); if (mm) E(s.eventId, `查证口吻「${mm[0]}」`);
  if (TERRAIN_OPEN.test(t)) E(s.eventId, `地形开头「${t.slice(0, 16)}」`);
  else if (TERRAIN_ANY.test(t)) W(s.eventId, `地形套话「${t.match(TERRAIN_ANY)[0]}」`);
  const ma = t.match(AFTERMATH); if (ma) W(s.eventId, `可能写了战后事「${ma[0]}」`);
  const mf = t.match(FILLER); if (mf) E(s.eventId, `万能句「${mf[0]}」`);
  if (YOU.test(t)) E(s.eventId, '对观众说话');
  const parts = t.split(/[，。；！？、]/).map((x) => x.trim()).filter((x) => x.length >= 4);
  const dup = parts.find((x, i) => parts.indexOf(x) !== i); if (dup) E(s.eventId, `分句重复「${dup}」`);
  for (let i = 0; i + 8 <= t.length; i++) { const g = t.slice(i, i + 8); if (t.indexOf(g, i + 1) > i) { W(s.eventId, `八字重复「${g}」`); break; } }
  if (!String(d.战术依据 ?? '').trim()) E(s.eventId, '缺战术依据');
  // 和战略播报重复（12 字以上同串）
  const strat = s.现在的战略播报.join('');
  for (let i = 0; i + 12 <= t.length; i++) if (strat.includes(t.slice(i, i + 12))) { W(s.eventId, `与战略播报重复「${t.slice(i, i + 12)}」`); break; }

  // 易手
  const okCity = new Set([...s.战场附近据点.map((c) => c.cityId), ...s.现在的战后据点易手.map((c) => c.cityId)]);
  const fac = new Set([...(s.攻方 + s.守方).matchAll(/（([a-z0-9_]+)）/g)].map((x) => x[1]));
  const list = Array.isArray(d.据点易手) ? d.据点易手 : (E(s.eventId, '据点易手不是数组'), []);
  for (const c of list) {
    if (!okCity.has(c.cityId)) E(s.eventId, `易手据点 ${c.cityId} 不在底表`);
    for (const k of ['战前归属', '战后归属']) if (!fac.has(c[k])) E(s.eventId, `易手 ${c.cityId} ${k}「${c[k]}」不是本场攻守势力代号`);
    if (c.战前归属 === c.战后归属) W(s.eventId, `易手 ${c.cityId} 前后同一势力`);
    if (!String(c.依据 ?? '').trim()) E(s.eventId, `易手 ${c.cityId} 缺依据`);
  }
  const concl = String(d.现有易手结论 ?? '');
  if (!/^(对|错|无设定且应无易手|无设定但应有易手|存疑)(?=$|[：:，。])/.test(concl)) W(s.eventId, `易手结论「${concl}」不在五选一`);
  if (/^无设定但应有易手/.test(concl) && !list.length) E(s.eventId, '结论说应有易手，但据点易手为空');
  if (/^无设定且应无易手/.test(concl) && list.length) E(s.eventId, '结论说无易手，但据点易手不为空');
}
for (const d of del) if (!sheet.some((s) => s.eventId === d.eventId)) E(d.eventId, '底表里没有这一场');

console.log(`交付 ${del.length} 场；错 ${errs.length}，提醒 ${warns.length}`);
if (errs.length) console.log('── 错 ──\n' + errs.join('\n'));
if (warns.length) console.log('── 提醒 ──\n' + warns.join('\n'));
