/**
 * 合并「战术播报改写」一批交付的战术播报（2026-11-18）→ 引擎全库 战术播报 ＋ 主线61章定稿 战术播报。
 * 文字优先级：CC 修正表 tactical ＞ 交付。改前核对：全库/定稿现有文字必须等于底表原文（或已等于本次结果），否则拒绝覆盖。
 * 跑法：node tools/chronicle/merge-tactical-batch.mjs <底表.json> <交付.json> <CC修正表.json> [--dry]
 * 之后：npx tsx --import ./tools/sim-preload.mjs tools/chronicle/import-mainline.mts
 */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const [sheetPath, delPath, fixPath] = process.argv.slice(2).filter((a) => a !== '--dry');
const DRY = process.argv.includes('--dry');
const R = 'C:/MAPWARSJ/剧本模式/';
const LIB = R + '01_事件与故事/战争事件编年史_全二十四卷_前550至1870年_2526场纯史实引擎全库.json';
const FINAL = R + '02_播报文案/战争编年史_主线61章_定稿_2026-11-17.json';
const sheet = JSON.parse(fs.readFileSync(sheetPath, 'utf8')).events;
const del = new Map(JSON.parse(fs.readFileSync(delPath, 'utf8')).map((d) => [d.eventId, d]));
const fix = JSON.parse(fs.readFileSync(fixPath, 'utf8')).tactical ?? {};
const libRaw = fs.readFileSync(LIB, 'utf8'), lib = JSON.parse(libRaw);
const finRaw = fs.readFileSync(FINAL, 'utf8'), fin = JSON.parse(finRaw);
const L = new Map(lib.events.map((e) => [e['事件ID'], e])), F = new Map(fin.events.map((e) => [e.id, e]));
const errs = [];
let n = 0;
for (const s of sheet) {
  const want = String(fix[s.eventId] ?? del.get(s.eventId)?.战术播报 ?? '').trim();
  if (!want) { errs.push(`${s.eventId} 没有新文字`); continue; }
  const e = L.get(s.eventId), g = F.get(s.eventId);
  if (!e || !g) { errs.push(`${s.eventId} 全库或定稿里没有`); continue; }
  for (const [name, cur] of [['全库', e['战术播报']], ['定稿', g.战术播报]]) {
    // 已合过一次、之后 CC 又补了修正：现有文字等于交付原文也允许覆盖
    // 最后一场底表＝战术播报＋导入时接上的收官播报，定稿里只有前半段：以底表开头也算原文
    if (cur !== s.现在的战术播报 && !(cur && s.现在的战术播报.startsWith(cur)) && cur !== want && cur !== String(del.get(s.eventId)?.战术播报 ?? '').trim()) errs.push(`${s.eventId} ${name}战术播报已与底表不同，拒绝覆盖`);
  }
  if (e['战术播报'] !== want || g.战术播报 !== want) n++;
  e['战术播报'] = want;
  g.战术播报 = want;
}
if (errs.length) { console.error('合并失败：\n  ' + errs.join('\n  ')); process.exit(1); }
console.log(`战术播报改 ${n} 场`);
if (DRY) { console.log('（--dry，未写文件）'); process.exit(0); }
const write = (file, raw, obj, indent) => {
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  let s = JSON.stringify(obj, null, indent);
  if (eol === '\r\n') s = s.replace(/\n/g, '\r\n');
  const text = s + (raw.endsWith('\n') ? eol : '');
  try { fs.writeFileSync(file, text, 'utf8'); }
  catch (err) {
    // 剧本模式/ 在云盘同步目录里，Node 偶尔直接写失败（UNKNOWN -4094）：改写临时文件再覆盖
    const tmp = `${process.env.TEMP ?? '.'}/merge-tactical-${Date.now()}.json`;
    fs.writeFileSync(tmp, text, 'utf8');
    // 云盘锁住时等几秒重试，最后用 PowerShell 复制
    let ok = false;
    for (let i = 0; i < 8 && !ok; i++) {
      try { fs.copyFileSync(tmp, file); ok = true; }
      catch { execFileSync('powershell', ['-NoProfile', '-Command', 'Start-Sleep -Seconds 4']); }
    }
    if (!ok) execFileSync('powershell', ['-NoProfile', '-Command', `Copy-Item -LiteralPath '${tmp}' -Destination '${file}' -Force`]);
    fs.unlinkSync(tmp);
    console.log(`（直接写失败：${err.code}，已改用临时文件覆盖）`);
  }
};
write(LIB, libRaw, lib, 2);
write(FINAL, finRaw, fin, 1);
console.log(`已回写 ${LIB}\n已回写 ${FINAL}`);
