/**
 * 合并 GG「主线故事与行军全面检查」七幕交付 + CC 修正（fix-gg-full-review-20261117.json）的播报文字（2026-11-17）→
 *   1. 引擎全库 剧本模式/01_事件与故事/…2526场纯史实引擎全库.json 的 战略播报 / 战术播报
 *   2. 定稿 剧本模式/02_播报文案/战争编年史_主线61章_定稿_2026-11-17.json 的 战略播报 / 战术播报
 * 只改有变的场次；改前先核对：全库现有文字必须等于底表原文，不等说明底表出来后有人改过，拒绝覆盖。
 * 路线（fix.points）不在这里，走 import-route-legs.mts。
 * 跑法：node tools/chronicle/merge-full-review.mjs [--dry]
 * 之后：npx tsx --import ./tools/sim-preload.mjs tools/chronicle/import-mainline.mts
 */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { loadDeliveries, resolved } from './check-gg-full-review.mjs';
const DRY = process.argv.includes('--dry');
const R = 'C:/MAPWARSJ/剧本模式/';
const LIB = R + '01_事件与故事/战争事件编年史_全二十四卷_前550至1870年_2526场纯史实引擎全库.json';
const FINAL = R + '02_播报文案/战争编年史_主线61章_定稿_2026-11-17.json';
const base = JSON.parse(fs.readFileSync(R + '99_GG任务与交付/待查主线1022场故事与行军全面检查底表_2026-11-17.json', 'utf8')).events;
const ccFix = JSON.parse(fs.readFileSync('C:/MAPWARSJ/tools/chronicle/fix-gg-full-review-20261117.json', 'utf8'));
const rows = Object.fromEntries(loadDeliveries().map((r) => [r.eventId, r]));

const libRaw = fs.readFileSync(LIB, 'utf8');
const lib = JSON.parse(libRaw);
const libById = new Map(lib.events.map((e) => [e['事件ID'], e]));
const finRaw = fs.readFileSync(FINAL, 'utf8');
const fin = JSON.parse(finRaw);
const finById = new Map(fin.events.map((e) => [e.id, e]));
const errs = [];
let nS = 0, nT = 0;
for (const b of base) {
  const r = rows[b.eventId];
  const cc = ccFix[b.eventId] ?? {};
  const x = r ? resolved(r) : { strategic: cc.strategic ?? b.strategic, tactical: cc.tactical ?? b.tactical, f: cc };
  const e0 = libById.get(b.eventId);
  const sChanged = (r?.fix.strategic || cc.strategic) && (JSON.stringify(x.strategic) !== JSON.stringify(b.strategic) || e0?.['战略播报'] !== x.strategic.join('\n'));
  const tChanged = (r?.fix.tactical !== undefined || cc.tactical !== undefined) && (x.tactical !== b.tactical || e0?.['战术播报'] !== x.tactical);
  if (!sChanged && !tChanged) continue;
  const e = libById.get(b.eventId), g = finById.get(b.eventId);
  if (!e || !g) { errs.push(`${b.eventId} 全库或定稿里没有`); continue; }
  if (sChanged) {
    // 全库现有文字＝底表原文（第一次合并）或＝本次结果（重跑）才写，否则说明有人另外改过
    const cur = e['战略播报'], want = x.strategic.join('\n');
    if (cur !== b.strategic.join('\n') && cur !== want && !ccFix[b.eventId]?.strategic) { errs.push(`${b.eventId} 全库战略播报已与底表不同，拒绝覆盖`); continue; }
    if (cur !== want) nS++;
    e['战略播报'] = want;
    g.战略播报 = x.strategic;
  }
  if (tChanged) {
    // 底表战术栏的末场（evt_2517）拼进了全书收官播报，所以只认全库原文
    if (b.eventId !== 'evt_2517' && e['战术播报'] !== b.tactical && e['战术播报'] !== x.tactical) { errs.push(`${b.eventId} 全库战术播报已与底表不同，拒绝覆盖`); continue; }
    if (e['战术播报'] !== x.tactical) { e['战术播报'] = x.tactical; g.战术播报 = x.tactical; nT++; }
  }
}
if (errs.length) { console.error('合并失败：\n  ' + errs.join('\n  ')); process.exit(1); }
console.log(`战略播报改 ${nS} 场，战术播报改 ${nT} 场`);
if (DRY) { console.log('（--dry，未写文件）'); process.exit(0); }
const write = (file, raw, obj, indent) => {
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  let s = JSON.stringify(obj, null, indent);
  if (eol === '\r\n') s = s.replace(/\n/g, '\r\n');
  const text = s + (raw.endsWith('\n') ? eol : '');
  try { fs.writeFileSync(file, text, 'utf8'); }
  catch (err) {
    // 剧本模式/ 在云盘同步目录里，云盘客户端偶尔让 Node 直接写失败（UNKNOWN -4094）：改为写临时文件再覆盖
    const tmp = `${process.env.TEMP ?? '.'}/merge-full-review-${Date.now()}.json`;
    fs.writeFileSync(tmp, text, 'utf8');
    try { fs.copyFileSync(tmp, file); }
    catch {
      // 云盘刚同步过的文件，Node 有时连复制也被拒（UNKNOWN -4094），Python 写同一个文件不受影响
      execFileSync('py', ['-c', 'import shutil,sys; shutil.copyfile(sys.argv[1], sys.argv[2])', tmp, file]);
    }
    fs.unlinkSync(tmp);
    console.log(`（直接写失败：${err.code}，已改用临时文件覆盖）`);
  }
};
write(LIB, libRaw, lib, 2);
write(FINAL, finRaw, fin, 1);
console.log(`已回写 ${LIB}\n已回写 ${FINAL}`);
