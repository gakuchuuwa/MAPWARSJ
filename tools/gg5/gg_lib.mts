import { readFileSync } from 'node:fs';
export const ERA_CN: Record<string, string> = { '古典': 'antiquity', '封建': 'feudal', '城堡': 'castle', '帝国': 'imperial' };
export function parseCsv(path: string): string[][] {
  const txt = readFileSync(path, 'utf8').replace(/^\uFEFF/, '');
  const rows: string[][] = []; let cur: string[] = [], f = '', q = false;
  for (let i = 0; i < txt.length; i++) { const c = txt[i];
    if (q) { if (c === '"') { if (txt[i+1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { cur.push(f); f = ''; } else if (c === '\n') { cur.push(f.replace(/\r$/, '')); rows.push(cur); cur = []; f = ''; } else f += c; }
  if (f || cur.length) { cur.push(f); rows.push(cur); }
  return rows;
}
export function loadGG() {
  const rows = parseCsv('docs/AGENTS/势力全表-GG核定结果-2026-11-11.csv'); const H = rows.shift()!;
  const ix = (n: string) => H.findIndex(h => h.startsWith(n));
  const gg = new Map<string, any>();
  for (const r of rows) if (r[0]) gg.set(r[0], { id: r[0], name: r[1], kind: r[ix('GG:定性')], act: r[ix('GG:处理')], s: Number(r[ix('GG:新起始年')]), e: Number(r[ix('GG:新结束年')]), era: r[ix('GG:新时代')], fix: r[ix('GG:挂错')] ?? '', src: r[ix('GG:史料出处')] ?? '', conf: r[ix('GG:确证')] ?? '', oldS: r[4], oldE: r[5] });
  const move = new Map<string, string>(), gap = new Map<string, string>(), life = new Map<string, [number, number]>();
  for (const [fid, v] of gg) {
    for (const m of v.fix.matchAll(/([a-z][a-z0-9_]*)\s*→\s*([a-z][a-z0-9_]*)/g)) move.set(m[1], m[2]);
    for (const m of v.fix.matchAll(/史实缺口[：:]\s*([a-z][a-z0-9_]*)([^；;]*)/g)) gap.set(m[1], fid + '｜' + m[2]);
    for (const m of v.fix.matchAll(/([a-z][a-z0-9_]*)\s+(-?\d+)\s*\/\s*(-?\d+)/g)) life.set(m[1], [Number(m[2]), Number(m[3])]);
  }
  const root = (fid: string) => { let x = fid; for (let i = 0; i < 6; i++) { const m = (gg.get(x)?.act ?? '').match(/并入\s*([a-z][a-z0-9_]*)/); if (!m) break; x = m[1]; } return x; };
  return { gg, move, gap, life, root };
}
