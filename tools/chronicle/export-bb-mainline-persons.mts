/**
 * BB 要的「828 场双方点名人物」CSV（2026-11-26）
 * 跑法：npx tsx --import ./tools/sim-preload.mjs tools/chronicle/export-bb-mainline-persons.mts
 *
 * UU20 口径：
 * - 播报人名串用顿号「、」隔开；「播报点名」桶只认一整段与 generalName 完全相等
 * - evt_1777／evt_2348 年份以 CC盘点_九幕v3逐场现状_2026-11-26.json 为准
 * - evt_0432／0592／2206 人名串空时，照导演编排表补随行主将＋对方主将名
 *
 * UTF-8 无 BOM，逗号分隔。
 */
(import.meta as { env?: unknown }).env ??= { DEV: false };
import { readFileSync, writeFileSync } from 'node:fs';
import { CHRONICLE_MAINLINE } from '../../src/data/chronicle/ChronicleMainline.generated.ts';
import { FACTION_GENERALS, getGeneralRecordByGeneralId } from '../../src/data/FactionGenerals.ts';
import { getBattlefieldCharacter } from '../../src/data/BattlefieldCharacters.ts';
import { GENERAL_LIFE_YEARS, getGeneralDebutYear } from '../../src/data/GeneralLifeYears.ts';
import { FACTIONS } from '../../src/data/factions.ts';

const OUT = '剧本模式/99_GG任务与交付/UU交付_BB用_828场双方点名人物_2026-11-26.csv';

/** UU20：年份以 CC盘点为准（任务单写明） */
const YEAR_FROM_CC: Record<string, number> = {
  evt_1777: 1127,
  evt_2348: 1662,
};

/** UU20：人名串空 → 照导演编排补双方主将 */
const FORCE_LEAD_ENEMY_NAMES = new Set(['evt_0432', 'evt_0592', 'evt_2206']);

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
  const yearNum = YEAR_FROM_CC[evt] ?? ev.year;
  const year = String(yearNum ?? '');
  const broadcast = [...(ev.strategic || []), ...(ev.tactical || [])].join('\n');

  // 先按库内名最长匹配抽串，再用顿号拼接；「播报点名」只认顿号隔开的整段全等
  const foundNames: string[] = [];
  let rest = broadcast;
  for (const hit of nameIndex) {
    if (!hit.generalName || hit.generalName.length < 2) continue;
    if (rest.includes(hit.generalName)) {
      foundNames.push(hit.generalName);
      rest = rest.split(hit.generalName).join('　'.repeat(hit.generalName.length));
    }
  }

  const lead = resolvePerson(ev.leadGeneralId);
  const enemy = resolvePerson(ev.battle?.enemyGeneralId);

  if (FORCE_LEAD_ENEMY_NAMES.has(evt) && foundNames.length === 0) {
    if (lead?.generalName) foundNames.push(lead.generalName);
    if (enemy?.generalName && enemy.generalName !== lead?.generalName) foundNames.push(enemy.generalName);
  }

  const namesInBroadcast = foundNames.join('、');
  const exactSegments = new Set(namesInBroadcast.split('、').filter(Boolean));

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

  // 播报点名：顿号整段 === generalName
  for (const hit of nameIndex) {
    if (!exactSegments.has(hit.generalName)) continue;
    if (done.has(hit.generalId)) continue;
    const p = resolvePerson(hit.generalId) || {
      generalId: hit.generalId,
      generalName: hit.generalName,
      factionId: hit.factionId,
      factionName: factionName.get(hit.factionId) || '',
    };
    push(p, '播报点名', false);
  }

  if (!lead && !enemy && exactSegments.size === 0) {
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
  'side',
  'generalName',
  'alias',
  'factionId',
  'factionName',
  'birth',
  'death',
  'debut',
  'isLead',
  '播报人名串',
  'generalId',
];

const lines = [
  header.join(','),
  ...rows.map((r) =>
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
  ),
];

writeFileSync(OUT, lines.join('\n') + '\n', 'utf8');
console.log(`已写 ${OUT}：${events} 场 → ${rows.length} 行`);

// 自检：CC 年份覆盖 + 三场强制人名
try {
  const cc = JSON.parse(readFileSync('剧本模式/99_GG任务与交付/CC盘点_九幕v3逐场现状_2026-11-26.json', 'utf8')) as Array<{ id: string; 年: number }>;
  for (const [id, y] of Object.entries(YEAR_FROM_CC)) {
    const row = cc.find((x) => x.id === id);
    if (row && row.年 !== y) console.warn(`⚠ YEAR_FROM_CC ${id}=${y} 与盘点 ${row.年} 不一致`);
  }
} catch { /* ignore */ }
for (const id of FORCE_LEAD_ENEMY_NAMES) {
  const sample = rows.find((r) => r.evt === id);
  console.log(`强制人名 ${id}: 「${sample?.namesInBroadcast || ''}」`);
}
