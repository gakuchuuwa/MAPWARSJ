/**
 * BB 要的「828 场双方点名人物」CSV（2026-11-26）
 * 跑法：npx tsx --import ./tools/sim-preload.mjs tools/chronicle/export-bb-mainline-persons.mts
 *
 * 口径：一行一人物；每场至少含随行主将＋对方主将；再从战略／战术播报里按库内 generalName 最长匹配抽点名之人。
 * UTF-8 无 BOM，逗号分隔。
 */
(import.meta as { env?: unknown }).env ??= { DEV: false };
import { writeFileSync } from 'node:fs';
import { CHRONICLE_MAINLINE } from '../../src/data/chronicle/ChronicleMainline.generated.ts';
import { FACTION_GENERALS, getGeneralRecordByGeneralId } from '../../src/data/FactionGenerals.ts';
import { getBattlefieldCharacter } from '../../src/data/BattlefieldCharacters.ts';
import { GENERAL_LIFE_YEARS, getGeneralDebutYear } from '../../src/data/GeneralLifeYears.ts';
import { FACTIONS } from '../../src/data/factions.ts';

const OUT = '剧本模式/99_GG任务与交付/UU交付_BB用_828场双方点名人物_2026-11-26.csv';

const factionName = new Map(FACTIONS.map((f) => [f.id, f.name]));

type NameHit = { generalId: string; generalName: string; factionId: string };

/** 库内全部可点名武将（含战场人物兜底名） */
const nameIndex: NameHit[] = [];
const seenName = new Set<string>();
for (const [fid, raw] of Object.entries(FACTION_GENERALS as Record<string, unknown>)) {
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  for (const g of list as Array<{ generalId?: string; generalName?: string; factionId?: string }>) {
    if (!g?.generalId || !g.generalName) continue;
    const key = g.generalName;
    if (seenName.has(key)) continue;
    seenName.add(key);
    nameIndex.push({
      generalId: g.generalId,
      generalName: g.generalName,
      factionId: g.factionId || fid,
    });
  }
}
// 再补：主线里出现但只在战场人物表的
for (const ev of CHRONICLE_MAINLINE as any[]) {
  for (const gid of [ev.leadGeneralId, ev.battle?.enemyGeneralId, ev.battle?.generalId]) {
    if (!gid) continue;
    const rec = getGeneralRecordByGeneralId(gid) || getBattlefieldCharacter(gid);
    if (!rec?.generalName || seenName.has(rec.generalName)) continue;
    seenName.add(rec.generalName);
    nameIndex.push({
      generalId: gid,
      generalName: rec.generalName,
      factionId: (rec as any).factionId || '',
    });
  }
}
nameIndex.sort((a, b) => b.generalName.length - a.generalName.length);

function csvEscape(s: string): string {
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function life(gid: string) {
  const y = GENERAL_LIFE_YEARS[gid];
  return {
    birth: y ? String(y.birth) : '',
    death: y ? String(y.death) : '',
    debut: (() => {
      const d = getGeneralDebutYear(gid);
      return d == null ? '' : String(d);
    })(),
  };
}

function resolvePerson(gid: string | undefined | null): {
  generalId: string;
  generalName: string;
  factionId: string;
  factionName: string;
} | null {
  if (!gid) return null;
  const rec = getGeneralRecordByGeneralId(gid) || getBattlefieldCharacter(gid);
  const factionId = (rec as any)?.factionId || '';
  return {
    generalId: gid,
    generalName: (rec as any)?.generalName || gid,
    factionId,
    factionName: factionId ? factionName.get(factionId) || '' : '',
  };
}

type Row = {
  evt: string;
  act: string;
  year: string;
  side: string;
  generalName: string;
  alias: string;
  factionId: string;
  factionNameZh: string;
  birth: string;
  death: string;
  debut: string;
  isLead: string;
  namesInBroadcast: string;
  generalId: string;
};

const rows: Row[] = [];
let events = 0;

for (const ev of CHRONICLE_MAINLINE as any[]) {
  events++;
  const evt = String(ev.id);
  const act = String(ev.chapter?.act ?? '');
  const year = String(ev.year ?? '');
  const broadcast = [...(ev.strategic || []), ...(ev.tactical || [])].join('\n');

  // 播报人名串：最长匹配
  const foundNames: string[] = [];
  let rest = broadcast;
  const matchedHits: NameHit[] = [];
  for (const hit of nameIndex) {
    if (!hit.generalName || hit.generalName.length < 2) continue;
    if (rest.includes(hit.generalName)) {
      foundNames.push(hit.generalName);
      matchedHits.push(hit);
      // 避免短名重复吃长名残片：替换为占位
      rest = rest.split(hit.generalName).join('　'.repeat(hit.generalName.length));
    }
  }
  const namesInBroadcast = foundNames.join('；');

  const lead = resolvePerson(ev.leadGeneralId);
  const enemy = resolvePerson(ev.battle?.enemyGeneralId);
  const done = new Set<string>();

  const push = (
    p: NonNullable<ReturnType<typeof resolvePerson>>,
    side: string,
    isLead: boolean,
  ) => {
    if (done.has(p.generalId)) return;
    done.add(p.generalId);
    const L = life(p.generalId);
    rows.push({
      evt,
      act,
      year,
      side,
      generalName: p.generalName,
      alias: '',
      factionId: p.factionId,
      factionNameZh: p.factionName,
      birth: L.birth,
      death: L.death,
      debut: L.debut,
      isLead: isLead ? '是' : '否',
      namesInBroadcast,
      generalId: p.generalId,
    });
  };

  if (lead) push(lead, '本方', true);
  if (enemy) push(enemy, '对方', true);

  // 播报里点到、又不在双方主将里的库内人名
  for (const hit of matchedHits) {
    if (done.has(hit.generalId)) continue;
    const p = resolvePerson(hit.generalId) || {
      generalId: hit.generalId,
      generalName: hit.generalName,
      factionId: hit.factionId,
      factionName: factionName.get(hit.factionId) || '',
    };
    push(p, '播报点名', false);
  }

  // 若连主将都解析不出，仍留一行占位（极少）
  if (!lead && !enemy && matchedHits.length === 0) {
    rows.push({
      evt,
      act,
      year,
      side: '本方',
      generalName: ev.leadGeneralId || '',
      alias: '',
      factionId: '',
      factionNameZh: '',
      birth: '',
      death: '',
      debut: '',
      isLead: '是',
      namesInBroadcast,
      generalId: ev.leadGeneralId || '',
    });
  }
}

const header = [
  'evt_id',
  '幕',
  '年',
  '阵营',
  'generalName',
  '表字或别名',
  'factionId',
  '势力名',
  '生年',
  '卒年',
  '登场年',
  '本场是否为随行或出场主将',
  '播报人名串',
  'generalId',
];

const lines = [header.join(',')];
for (const r of rows) {
  lines.push(
    [
      r.evt,
      r.act,
      r.year,
      r.side,
      csvEscape(r.generalName),
      csvEscape(r.alias),
      r.factionId,
      csvEscape(r.factionNameZh),
      r.birth,
      r.death,
      r.debut,
      r.isLead,
      csvEscape(r.namesInBroadcast),
      r.generalId,
    ].join(','),
  );
}

writeFileSync(OUT, lines.join('\n') + '\n', 'utf8');
console.log(`events=${events} rows=${rows.length} wrote ${OUT}`);
