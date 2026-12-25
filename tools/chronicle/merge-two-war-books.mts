/**
 * 从《中国历代战争史》现代版 + 《中国军事通史》抽取战争事件，合并为一本。
 * 跑法：npx tsx tools/chronicle/merge-two-war-books.mts
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT_DIR = path.join(ROOT, '史料/两书战争事件合并');

type SourceTag = '历代战争史' | '军事通史' | '结构化表';

interface RawHit {
  name: string;
  source: SourceTag;
  volume: string;
  kind: '列表条目' | '专章标题' | '节标题';
  yearHint?: string;
  place?: string;
  attackers?: string;
  defenders?: string;
  generals?: string;
  troops?: string;
  method?: string;
  result?: string;
  detail?: string;
}

interface MergedEvent {
  id: number;
  name: string;
  yearHint?: string;
  place?: string;
  attackers?: string;
  defenders?: string;
  generals?: string;
  troops?: string;
  method?: string;
  result?: string;
  detail?: string;
  sources: { book: SourceTag; volume: string; kind: string }[];
}

const LIDAI_FILES: { volume: string; file: string }[] = [
  { volume: '第02册·战国秦', file: '史料/01秦朝/02战国秦朝战争史.txt' },
  { volume: '第03册·汉朝', file: '史料/中国历代战争史现代版/03汉朝战争史.txt' },
  { volume: '第04册·三国', file: '史料/中国历代战争史现代版/04三国战争史.txt' },
  { volume: '第05册·晋朝', file: '史料/中国历代战争史现代版/05晋朝战争史.txt' },
  { volume: '第06册·南北朝', file: '史料/中国历代战争史现代版/06南北朝战争史.txt' },
  { volume: '第07册·隋朝', file: '史料/中国历代战争史现代版/07隋朝战争史.txt' },
  { volume: '第08册·唐上', file: '史料/中国历代战争史现代版/08唐朝上战争史.txt' },
  { volume: '第09册·唐下', file: '史料/中国历代战争史现代版/09唐朝下战争史.txt' },
  { volume: '第10册·五代', file: '史料/中国历代战争史现代版/10五代战争史.txt' },
  { volume: '第11册·宋辽', file: '史料/中国历代战争史现代版/11宋辽战争史.txt' },
  { volume: '第12册·宋金', file: '史料/中国历代战争史现代版/12宋金战争史.txt' },
  { volume: '第13册·元朝', file: '史料/中国历代战争史现代版/13元朝战争史.txt' },
  { volume: '第14册·明朝', file: '史料/中国历代战争史现代版/14明朝战争史.txt' },
  { volume: '第15册·清上', file: '史料/中国历代战争史现代版/15清朝上战争史.txt' },
];

const TONGSHI_FILES: { volume: string; file: string }[] = [
  { volume: '第03卷·战国', file: '史料/中國軍事通史/03战国军事史.txt' },
  { volume: '第04卷·秦朝', file: '史料/中國軍事通史/04秦朝军事史.txt' },
  { volume: '第05卷·西汉', file: '史料/中國軍事通史/05西汉军事史.txt' },
  { volume: '第06卷·东汉', file: '史料/中國軍事通史/06东汉军事史.txt' },
  { volume: '第07卷·三国', file: '史料/中國軍事通史/07三国军事史.txt' },
  { volume: '第08卷·两晋南北朝', file: '史料/中國軍事通史/08两晋军事史.txt' },
  { volume: '第09卷·隋', file: '史料/中國軍事通史/09隋朝军事史.txt' },
  { volume: '第10卷·唐', file: '史料/中國軍事通史/10唐朝军事史.txt' },
  { volume: '第11卷·五代', file: '史料/中國軍事通史/11五代军事史.txt' },
  { volume: '第12卷·宋辽', file: '史料/中國軍事通史/12宋辽军事史.txt' },
  { volume: '第13卷·宋金', file: '史料/中國軍事通史/13宋金军事史.txt' },
  { volume: '第14卷·元', file: '史料/中國軍事通史/14元代军事史.txt' },
  { volume: '第15卷·明', file: '史料/中國軍事通史/15明朝军事史.txt' },
  { volume: '第16卷·清前', file: '史料/中國軍事通史/16清朝军事史.txt' },
  { volume: '第17卷·晚清', file: '史料/中國軍事通史/17晚清軍事史.txt' },
];

const STRUCT_LISTS: { volume: string; file: string; book: SourceTag }[] = [
  { volume: '楚汉—东汉列表', file: '史料/中国历代战争史现代版/03汉朝战争列表.txt', book: '结构化表' },
  { volume: '秦国战争表', file: '史料/01秦朝/秦国战争表.txt', book: '结构化表' },
  { volume: '秦统一列表前236–221', file: '史料/01秦朝/秦朝战争列表（公元前236年—公元前221年）.txt', book: '结构化表' },
];

/** 非战争专名（军制/形势/综述等） */
const SKIP_NAME =
  /军制|国防|武器|兵役|训练|后勤|思想|概论|形势|地理|人物|申论|绪论|目录|附图|示意图|兵种|编制|法规|简评|总说|结言|政情|国势|特色及地位|社会发展|基本特征/;

/** 多年综述／附图总题：有「战」字但不是单场战役专名 */
const OVERVIEW_NAME =
  /初期之战|六十|诸战役|准备大举|年间之战|余年之战|争霸战争|阶段之作战|战争诸|两国间.*之战|全般|混战间|扩张战[一二三四五六七八九十]|战争史/;

function readText(rel: string): string | null {
  const p = path.join(ROOT, rel);
  if (!fs.existsSync(p)) return null;
  return fs.readFileSync(p, 'utf8');
}

function cleanName(s: string): string {
  return s
    .replace(/[（(]\s*\d+\s*[)）]/g, '')
    .replace(/[·•…\t\*]+/g, '')
    .replace(/\s+/g, '')
    .replace(/[-—–]+/g, '—')
    .replace(/^[一二三四五六七八九十百零〇\d]+[、.．]/, '')
    .trim();
}

function normalizeKey(name: string): string {
  return cleanName(name)
    .replace(/會/g, '会')
    .replace(/戰/g, '战')
    .replace(/國/g, '国')
    .replace(/與/g, '与')
    .replace(/對/g, '对')
    .replace(/[（(].*$/, '') // 括号说明不参与去重键
    .toLowerCase();
}

/** 章/节标题用：严格战役专名 */
function pickBattlePhrase(raw: string): string | null {
  let s = cleanName(raw);
  if (!s || s.length < 3 || s.length > 36) return null;
  if (SKIP_NAME.test(s) || OVERVIEW_NAME.test(s)) return null;
  if (/[。；;：:]/.test(s)) return null;
  if (/擅长|压迫|以后|以及|因此|但是|所谓|详见|参见|附图|示意图|战争形态|事详|可知|前经|旋即|误敌|施行|序战—|主持|采取|消耗|三分敝/.test(s))
    return null;
  if (/^(公元|距|又|其|此|该|本|为|而|如|至|亦|事|第|二章|三章|四章|五章|王为|曹操于|主持)/.test(s)) return null;
  if (/第[+＋]/.test(s)) return null;
  s = s
    .replace(/^第[一二三四五六七八九十百千零〇\d]+[章节篇卷]/, '')
    .replace(/^[一二三四五六七八九十]+[、.．]/, '')
    .replace(/^[（(][上下][)）]/, '')
    .replace(/（上）|（下）|\(上\)|\(下\)/g, '')
    .replace(/^[一二三四五六七八九十]+阶段/, '')
    .replace(/^—+/, '')
    .trim();
  // 章题里常见「吴楚战争二——鸡父之战」：只取破折号后战役名
  if (/[—-]/.test(s) && /(?:之战|会战|战役)$/.test(s)) {
    const tail = s.split(/[—-]+/).pop();
    if (tail && /(?:之战|会战|战役)$/.test(tail)) s = tail;
  }
  if (!/(之战|会战|战役)$/.test(s)) return null;
  if (s.length < 3 || s.length > 28) return null;
  if (SKIP_NAME.test(s) || OVERVIEW_NAME.test(s)) return null;
  // 纯「之战」无专名
  if (/^(之战|会战|战役)$/.test(s)) return null;
  return s;
}

/** 结构化战争表：允许「攻坚战／再战／大决战」等表内专名 */
function pickListBattleName(raw: string): string | null {
  let s = cleanName(raw)
    .replace(/\*+/g, '')
    .replace(/（含[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .trim();
  if (!s || s.length < 3 || s.length > 40) return null;
  if (SKIP_NAME.test(s) || OVERVIEW_NAME.test(s)) return null;
  if (/[。；;：:]/.test(s)) return null;
  const strict = pickBattlePhrase(s);
  if (strict) return strict;
  // 表内放宽：以「战」收尾且含交战意味
  if (/(攻坚战|再战|大决战|扫荡战|机动作战)$/.test(s) || /.+之战（/.test(raw)) {
    s = s.replace(/（.*$/, '').trim();
    if (s.length >= 4 && /战$/.test(s)) return s;
  }
  // 「汉楚宛叶之战（…）」类
  const m = raw.match(/([\u4e00-\u9fff]{2,24}(?:之战|会战|战役|攻坚战|再战|大决战))/);
  if (m) {
    const n = pickBattlePhrase(m[1]) || cleanName(m[1]);
    if (n && n.length >= 3 && /战$/.test(n) && !OVERVIEW_NAME.test(n)) return n;
  }
  return null;
}

function extractYearHint(text: string): string | undefined {
  const m =
    text.match(/前\s*\d{2,4}\s*年/) ||
    text.match(/公元\s*\d{1,4}\s*年/) ||
    text.match(/（前\d{2,4}）/) ||
    text.match(/公元前\s*\d{2,4}\s*年/) ||
    text.match(/\d{3,4}\s*年/);
  return m?.[0]?.replace(/\s+/g, '');
}

/** 是否为两书「专章／节」标题行（标准门槛） */
function isChapterOrSectionLine(line: string): boolean {
  const t = line.trim();
  if (!t || t.length > 120) return false;
  if (/^附图|^附困|^目录|^目次/.test(t)) return false;
  if (/^第[一二三四五六七八九十百千零〇\d]+章/.test(t)) return true;
  if (/^第[一二三四五六七八九十百千零〇\d]+节/.test(t)) return true;
  // 通史常见「一、 长勺之战」
  if (/^[一二三四五六七八九十]+[、.．]\s*\S{0,4}[\u4e00-\u9fff]{0,20}(?:之战|会战|战役)/.test(t)) return true;
  // 正文重出的章题（无「第×章」）：如「吴楚战争二--鸡父之战」
  if (
    t.length <= 40 &&
    /[-—]{1,2}.+(?:之战|会战|战役)\s*\d*$/.test(t) &&
    !/参见|附图|经过图|略图/.test(t)
  ) {
    return true;
  }
  return false;
}

/** 从正文只抽专章／节标题里的战争名（不扫正文叙述句） */
function extractTitles(text: string, source: SourceTag, volume: string): RawHit[] {
  const hits: RawHit[] = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!isChapterOrSectionLine(line)) continue;
    if (!/战/.test(line)) continue;
    const kind: RawHit['kind'] = /^第.+节/.test(line) || /^[一二三四五六七八九十]+[、.．]/.test(line)
      ? '节标题'
      : '专章标题';
    const names = new Set<string>();
    // 章题整段（含「——鸡父之战」）
    const whole = pickBattlePhrase(line);
    if (whole) names.add(whole);
    for (const part of line.split(/[和与及、,，]/)) {
      const name = pickBattlePhrase(part);
      if (name) names.add(name);
    }
    for (const m of line.matchAll(/([\u4e00-\u9fff「」『』]{2,24}(?:之战|会战|战役))/g)) {
      const name = pickBattlePhrase(m[1]);
      if (name) names.add(name);
    }
    // 年份：从本标题起扫到下一章／本节内，取最早出现的年（避免 TOC 无年）
    let end = Math.min(lines.length, i + 80);
    for (let j = i + 1; j < Math.min(lines.length, i + 200); j++) {
      if (/^第[一二三四五六七八九十百千零〇\d]+章/.test(lines[j].trim()) && j > i) {
        end = j;
        break;
      }
    }
    const window = lines.slice(i, end).join(' ');
    const yh = extractYearHint(window);
    for (const name of names) {
      hits.push({ name, source, volume, kind, yearHint: yh });
    }
  }
  return hits;
}

/** 解析 03汉朝战争列表 体例 */
function parseNumberedList(text: string, volume: string): RawHit[] {
  const hits: RawHit[] = [];
  const blocks = text.split(/\n(?=\d+\.\s+)/);
  for (const b of blocks) {
    const m = b.match(/^\d+\.\s*(.+)/);
    if (!m) continue;
    const titleLine = m[1].split(/\n/)[0].trim();
    const name = pickListBattleName(titleLine);
    if (!name) continue;
    const get = (label: string) => {
      const r = b.match(new RegExp(`${label}[:：]\\s*(.+)`));
      return r?.[1]?.trim();
    };
    hits.push({
      name,
      source: '结构化表',
      volume,
      kind: '列表条目',
      place: get('地点'),
      yearHint: get('时间') || extractYearHint(b),
      attackers: get('战斗方势力'),
      generals: get('主要将领'),
      troops: get('兵力'),
      method: get('战法'),
      result: get('结果'),
      detail: b.slice(0, 800).trim(),
    });
  }
  return hits;
}

/** 解析秦国战争表体例 */
function parseQinTable(text: string, volume: string): RawHit[] {
  const hits: RawHit[] = [];
  const chunks = text.split(/\n(?=秦[军国].{0,40}\n|秦.+之战)/);
  for (const c of chunks) {
    const lines = c.trim().split(/\n/).map((x) => x.trim()).filter(Boolean);
    if (lines.length < 2) continue;
    let title = lines.find((l) => /之战|攻占/.test(l)) || lines[0];
    title = title.replace(/^秦军攻占[^，,]+[，,]?\s*/, '');
    const name = pickListBattleName(title);
    if (!name) continue;
    const get = (label: string) => {
      const r = c.match(new RegExp(`${label}[:：]\\s*(.+)`));
      return r?.[1]?.trim();
    };
    hits.push({
      name,
      source: '结构化表',
      volume,
      kind: '列表条目',
      yearHint: get('时间'),
      place: get('地点'),
      generals: get('将领'),
      result: get('详细经过与结果') || get('结果'),
      detail: c.slice(0, 600).trim(),
    });
  }
  return hits;
}

function extractDocxPlain(docxPath: string): string {
  const abs = path.resolve(docxPath);
  const script = path.join(ROOT, 'tools/chronicle/_extract-docx.ps1');
  try {
    return execSync(`powershell -NoProfile -File "${script}" -DocxPath "${abs}"`, {
      encoding: 'utf8',
      maxBuffer: 80 * 1024 * 1024,
    });
  } catch (e) {
    console.warn('docx fail', docxPath, e instanceof Error ? e.message : e);
    return '';
  }
}

/** 解析「战役名称：」体例（秦统一列表） */
function parseCampaignNameBlocks(text: string, volume: string): RawHit[] {
  const hits: RawHit[] = [];
  const blocks = text.split(/(?=战役名称[:：])/);
  for (const b of blocks) {
    const m = b.match(/战役名称[:：]\s*(.+)/);
    if (!m) continue;
    const title = m[1].split(/\n/)[0].replace(/\*+/g, '').trim();
    const name = pickListBattleName(title);
    if (!name) continue;
    const get = (label: string) => {
      const r = b.match(new RegExp(`\\*?\\*?${label}\\*?\\*?[:：]\\s*(.+)`));
      return r?.[1]?.replace(/\*+/g, '').replace(/。\s*$/, '').trim();
    };
    hits.push({
      name,
      source: '结构化表',
      volume,
      kind: '列表条目',
      yearHint: get('时间'),
      place: get('地点'),
      attackers: get('战斗方势力'),
      generals: get('主要将领'),
      troops: get('兵力'),
      method: get('战法'),
      result: get('结果'),
      detail: b.replace(/\*+/g, '').slice(0, 800).trim(),
    });
  }
  return hits;
}

function mergeHits(all: RawHit[]): MergedEvent[] {
  const map = new Map<string, MergedEvent>();
  for (const h of all) {
    const key = normalizeKey(h.name);
    if (!key) continue;
    let e = map.get(key);
    if (!e) {
      e = {
        id: 0,
        name: h.name,
        yearHint: h.yearHint,
        place: h.place,
        attackers: h.attackers,
        defenders: h.defenders,
        generals: h.generals,
        troops: h.troops,
        method: h.method,
        result: h.result,
        detail: h.detail,
        sources: [],
      };
      map.set(key, e);
    } else {
      // 补缺字段；详情优先保留已有结构化
      if (!e.yearHint && h.yearHint) e.yearHint = h.yearHint;
      if (!e.place && h.place) e.place = h.place;
      if (!e.attackers && h.attackers) e.attackers = h.attackers;
      if (!e.generals && h.generals) e.generals = h.generals;
      if (!e.troops && h.troops) e.troops = h.troops;
      if (!e.method && h.method) e.method = h.method;
      if (!e.result && h.result) e.result = h.result;
      if ((!e.detail || e.detail.length < 80) && h.detail) e.detail = h.detail;
      // 名称取较短且含「之战」者
      if (/之战|会战/.test(h.name) && h.name.length < e.name.length) e.name = h.name;
    }
    const sig = `${h.source}|${h.volume}|${h.kind}`;
    if (!e.sources.some((s) => `${s.book}|${s.volume}|${s.kind}` === sig)) {
      e.sources.push({ book: h.source, volume: h.volume, kind: h.kind });
    }
  }
  const arr = [...map.values()];
  arr.sort((a, b) => {
    const ya = a.yearHint || '';
    const yb = b.yearHint || '';
    if (ya !== yb) return ya.localeCompare(yb, 'zh');
    return a.name.localeCompare(b.name, 'zh');
  });
  arr.forEach((e, i) => {
    e.id = i + 1;
  });
  return arr;
}

function yearSortKey(y?: string): number {
  if (!y) return 99999;
  // 「公元前765年至前716年间」取最早年
  const bcRange = y.match(/前\s*(\d{1,4})\s*年?\s*至/);
  if (bcRange) return -Number(bcRange[1]);
  const bc = y.match(/前\s*(\d{1,4})/);
  if (bc) return -Number(bc[1]);
  const ad = y.match(/(?:公元)?\s*(\d{1,4})\s*年/);
  if (ad) return Number(ad[1]);
  return 99999;
}

const STATE_PREFIX =
  /^(吴|越|楚|齐|秦|晋|燕|赵|魏|韩|宋|鲁|郑|卫|陈|蔡|曹|邾|莒|滕|薛|许|中山|蜀|巴|汉|匈|唐|宋|元|明|清|后唐|后梁|后晋|后汉|后周|西夏|辽|金|蒙古|吐蕃|南诏|大理)+/;

/** 从战役名或地点字段抽出「地」键：同时同地合并用 */
function placeKeyOf(e: MergedEvent): string | null {
  if (e.place) {
    let p = e.place
      .split(/[、,，／/；;]/)[0]
      .replace(/（[^）]*）/g, '')
      .replace(/\([^)]*\)/g, '')
      .replace(/今[^，,、]*/g, '')
      .replace(/\s+/g, '')
      .trim();
    // 「元里（…）」已剥；取 2–6 字地名
    p = p.replace(/[县市镇乡村省]$/, '');
    if (p.length >= 1 && p.length <= 12) return p;
  }
  let s = cleanName(e.name)
    .replace(/(之战|会战|战役|攻坚战|再战|大决战)$/, '')
    .replace(/的/g, '')
    .replace(/国/g, '');
  if (!s) return null;
  // 「吴、齐艾陵」→「艾陵」
  if (/[、，]/.test(s)) s = s.split(/[、，]/).pop() || s;
  // 「吴伐越横李」「越伐吴夫椒」「吴破楚入郢」「吴大破越夫椒」
  // 取最后一个作战动词之后的地名，并剥国名
  const op = s.match(/(?:伐|攻|破|入|灭)([\u4e00-\u9fff]{1,12})$/);
  if (op) {
    let rest = op[1];
    rest = rest.replace(STATE_PREFIX, '').replace(STATE_PREFIX, '');
    // 「破楚入郢」→ 上一轮 rest=楚入郢 剥楚 → 入郢；再取入后
    const nest = rest.match(/(?:伐|攻|破|入|灭)([\u4e00-\u9fff]{1,8})$/);
    if (nest) rest = nest[1].replace(STATE_PREFIX, '');
    if (rest.length >= 1 && rest.length <= 8) return rest;
  }
  s = s.replace(STATE_PREFIX, '').replace(STATE_PREFIX, '');
  if (s.length >= 1 && s.length <= 8) return s;
  return null;
}

function preferEventName(a: string, b: string): string {
  // 优先短名、且以地名为核的「○之战」
  const score = (n: string) => {
    let s = 0;
    if (/(之战|会战|战役)$/.test(n)) s += 2;
    if (n.length <= 8) s += 3;
    else if (n.length <= 12) s += 1;
    if (/大破|伐吴|伐越|联军/.test(n)) s -= 1;
    return s - n.length * 0.01;
  };
  return score(a) >= score(b) ? a : b;
}

function absorbEvent(into: MergedEvent, from: MergedEvent) {
  into.name = preferEventName(into.name, from.name);
  if (!into.yearHint && from.yearHint) into.yearHint = from.yearHint;
  if (!into.place && from.place) into.place = from.place;
  if (!into.attackers && from.attackers) into.attackers = from.attackers;
  if (!into.defenders && from.defenders) into.defenders = from.defenders;
  if (!into.generals && from.generals) into.generals = from.generals;
  if (!into.troops && from.troops) into.troops = from.troops;
  if (!into.method && from.method) into.method = from.method;
  if (!into.result && from.result) into.result = from.result;
  if ((!into.detail || into.detail.length < 80) && from.detail) into.detail = from.detail;
  for (const s of from.sources) {
    const sig = `${s.book}|${s.volume}|${s.kind}`;
    if (!into.sources.some((x) => `${x.book}|${x.volume}|${x.kind}` === sig)) {
      into.sources.push(s);
    }
  }
}

/**
 * 主人定：同时 + 同地 = 同一事件（有年、有地键才并；无年不靠地名瞎并）
 */
function mergeSameTimePlace(events: MergedEvent[]): MergedEvent[] {
  const groups = new Map<string, MergedEvent>();
  const orphans: MergedEvent[] = [];
  for (const e of events) {
    const y = yearSortKey(e.yearHint);
    const place = placeKeyOf(e);
    if (y === 99999 || !place) {
      orphans.push(e);
      continue;
    }
    const key = `${y}|${place}`;
    const cur = groups.get(key);
    if (!cur) groups.set(key, { ...e, sources: [...e.sources] });
    else absorbEvent(cur, e);
  }
  // 无年条目：若与某已并条同地且名称地键相同，仍不并（缺「同时」）；保持独立
  return [...groups.values(), ...orphans];
}

/** 开端年：只要前550及以后（含公元） */
const FROM_YEAR = -550;

function isFrom550On(e: MergedEvent): boolean {
  const y = yearSortKey(e.yearHint);
  if (y !== 99999) return y >= FROM_YEAR;
  // 无年：夏商西周、春秋（多在前550前）剔除；战国及以后卷保留
  const vols = e.sources.map((s) => s.volume).join(' ');
  if (/夏商西周/.test(vols)) return false;
  if (/春秋/.test(vols) && !/战国|秦朝|汉|三国|晋|南北|隋|唐|五代|宋|元|明|清|晚清|楚汉|秦国|秦统一/.test(vols)) {
    return false;
  }
  return true;
}

function main() {
  const all: RawHit[] = [];
  const stats: Record<string, number> = {};

  const add = (hits: RawHit[], label: string) => {
    stats[label] = (stats[label] || 0) + hits.length;
    all.push(...hits);
  };

  for (const f of LIDAI_FILES) {
    const t = readText(f.file);
    if (!t) {
      console.warn('missing', f.file);
      continue;
    }
    add(extractTitles(t, '历代战争史', f.volume), `历代:${f.volume}`);
  }

  for (const f of TONGSHI_FILES) {
    const t = readText(f.file);
    if (!t) {
      console.warn('missing', f.file);
      continue;
    }
    add(extractTitles(t, '军事通史', f.volume), `通史:${f.volume}`);
  }

  // 春秋 / 夏商西周 仅有 docx
  const docxSpring = path.join(ROOT, '史料/中國軍事通史/02[中國軍事通史第二卷.—.春秋軍事史].罗琨.张永山.扫描版.docx');
  const docxXia = path.join(ROOT, '史料/中國軍事通史/01[中國軍事通史第一卷.—.夏商西周軍事史].罗琨.张永山.扫描版.docx');
  if (fs.existsSync(docxSpring)) {
    const t = extractDocxPlain(docxSpring);
    if (t) add(extractTitles(t, '军事通史', '第02卷·春秋'), '通史:春秋docx');
  }
  if (fs.existsSync(docxXia)) {
    const t = extractDocxPlain(docxXia);
    if (t) add(extractTitles(t, '军事通史', '第01卷·夏商西周'), '通史:夏商docx');
  }

  for (const f of STRUCT_LISTS) {
    const t = readText(f.file);
    if (!t) continue;
    if (f.file.includes('秦国战争表')) add(parseQinTable(t, f.volume), `表:${f.volume}`);
    else if (f.file.includes('秦朝战争列表')) add(parseCampaignNameBlocks(t, f.volume), `表:${f.volume}`);
    else add(parseNumberedList(t, f.volume), `表:${f.volume}`);
  }

  let merged = mergeHits(all)
    .filter(isFrom550On)
    .filter((e) => !OVERVIEW_NAME.test(e.name) && !SKIP_NAME.test(e.name))
    .filter((e) => {
      // 列表条目须至少有时间或结果（证明有作战过程可核）
      const onlyList = e.sources.every((s) => s.kind === '列表条目');
      if (!onlyList) return true;
      return !!(e.yearHint || e.result || e.place);
    });
  // 同时＋同地 → 一条（异名不重复）
  merged = mergeSameTimePlace(merged);
  merged.sort((a, b) => {
    const d = yearSortKey(a.yearHint) - yearSortKey(b.yearHint);
    if (d !== 0) return d;
    return a.name.localeCompare(b.name, 'zh');
  });
  merged.forEach((e, i) => {
    e.id = i + 1;
  });

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const standardMd = `# 两书战争事件收录标准

来源书：
- 《中国历代战争史》（台湾三军大学·现代版）
- 《中国军事通史》（罗琨、张永山等）

## 收

1. 任一书「第×章／第×节」标题，或「一、…之战」类节题中的**战役专名**（以「之战／会战／战役」收尾；章题「……——××之战」只取战役专名）。
2. 书中**结构化战争表／战役列表**条目，能抽出战役专名，且具时间或地点或结果之一。
3. 两书皆有或仅一书有，均收；同名去重，来源并列。
4. 时间窗：开端年 ≥ 前550；无年且仅见于夏商西周／春秋卷者剔除。
5. **同时＋同地＝一条**：年键相同且地名键相同（从地点字段或战役名抽出）则合并，保留较短通行战名，来源并列；无年者不靠地名单并。

## 不收

- 军制、国防、武器、训练、后勤、思想、概论
- 形势、地理、政情、申论、简评、总说
- 多年战争综述、附图总题（如「六十余年之战争」「诸战役经过图」）
- 正文叙述中顺带提及、无专章／节／表条目者
- 无战役专名的政变、宫廷事件
- 纯外交合纵连横叙述、无对应「之战」专节者

## 一条一场

以书中立名的那场为准；一书把「丹阳、蓝田」写成同一节则先收为一条。
`;
  fs.writeFileSync(path.join(OUT_DIR, '收录标准.md'), standardMd, 'utf8');

  const jsonPath = path.join(OUT_DIR, '两书战争事件合并.json');
  fs.writeFileSync(jsonPath, JSON.stringify({ total: merged.length, generatedAt: new Date().toISOString(), events: merged }, null, 2), 'utf8');

  const lines: string[] = [];
  lines.push('# 两书战争事件合并本');
  lines.push('');
  lines.push('来源：《中国历代战争史》（台湾三军大学·现代版）＋《中国军事通史》（罗琨、张永山）');
  lines.push('收录标准（现行）：');
  lines.push('1. 任一书「第×章／第×节」或「一、…之战」节题中的战役专名（之战／会战／战役）；');
  lines.push('2. 或书中结构化战争表条目（须能抽出战役专名）；');
  lines.push('3. 不收：军制／国防／武器／训练／后勤／思想／形势／地理／申论／政情；多年战争综述与附图总题；正文顺带提及；无战役专名的政变。');
  lines.push('4. 同时＋同地＝一条（异名合并，来源并列）；无年不靠地名单并。');
  lines.push('时间窗：从前550年起（更早剔除；无年且仅属夏商西周／春秋卷亦剔）。');
  lines.push('去重：同名＋同时同地。OCR 噪声未人工逐条审。');
  lines.push(`合计：${merged.length} 场`);
  lines.push('');
  lines.push('---');
  lines.push('');

  for (const e of merged) {
    lines.push(`## ${e.id}. ${e.name}`);
    if (e.yearHint) lines.push(`时间：${e.yearHint}`);
    if (e.place) lines.push(`地点：${e.place}`);
    if (e.attackers) lines.push(`势力：${e.attackers}`);
    if (e.generals) lines.push(`将领：${e.generals}`);
    if (e.troops) lines.push(`兵力：${e.troops}`);
    if (e.method) lines.push(`战法：${e.method}`);
    if (e.result) lines.push(`结果：${e.result}`);
    lines.push(`来源：${e.sources.map((s) => `${s.book}/${s.volume}（${s.kind}）`).join('；')}`);
    if (e.detail && e.sources.some((s) => s.kind === '列表条目')) {
      // 结构化条目已有字段，不重复贴长 detail
    }
    lines.push('');
  }

  const mdPath = path.join(OUT_DIR, '两书战争事件合并.md');
  fs.writeFileSync(mdPath, lines.join('\n'), 'utf8');

  const summary = {
    rawHits: all.length,
    merged: merged.length,
    bothBooks: merged.filter((e) => {
      const books = new Set(e.sources.map((s) => s.book));
      return books.has('历代战争史') && books.has('军事通史');
    }).length,
    structuredOnly: merged.filter((e) => e.sources.every((s) => s.book === '结构化表')).length,
    bySourceHit: stats,
  };
  fs.writeFileSync(path.join(OUT_DIR, '_summary.json'), JSON.stringify(summary, null, 2), 'utf8');
  console.log(JSON.stringify(summary, null, 2));
  console.log('wrote', mdPath);
  console.log('wrote', jsonPath);
}

main();
