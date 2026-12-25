/**
 * 中国缺原子场 → 批量写入 ChronicleWorldAtoms + 战场人物
 * 跑法：npx tsx tools/chronicle/fill-cn-world-atoms.mts
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '../..');

const FULL_JSON = path.join(ROOT, '剧本模式/01_事件与故事/战争事件编年史_全二十四卷_前550至1870年_2526场纯史实引擎全库.json');
const MAINLINE_TS = path.join(ROOT, 'src/data/chronicle/ChronicleMainline.generated.ts');
const ATOMS_OUT = path.join(ROOT, 'src/data/chronicle/ChronicleWorldAtoms.ts');
const CHARS_OUT = path.join(ROOT, 'src/data/chronicle/WorldAtomBattlefieldChars.generated.ts');
const PROGRESS = path.join(ROOT, 'scratch/_cn_atom_progress.json');
const CITIES_PATH = path.join(ROOT, 'src/data/cities_v2.ts');
const FACTIONS_PATH = path.join(ROOT, 'src/data/factions.ts');
const FG_PATH = path.join(ROOT, 'src/data/FactionGenerals.ts');

const CN_FACTION =
  /晋|楚|齐|燕|赵|魏|韩|秦|吴|越|鲁|宋|郑|卫|陈|蔡|中山|匈奴|鲜卑|羌|氐|乌桓|高句丽|百济|新罗|汉|蜀|吴|魏|晋|前赵|后赵|前燕|后燕|前秦|后秦|前凉|后凉|西凉|北凉|南凉|夏|宋|齐|梁|陈|北魏|东魏|西魏|北齐|北周|隋|唐|后梁|后唐|后晋|后汉|后周|辽|金|西夏|元|明|清|吐蕃|回纥|突厥|南诏|大理|蒙古|女真|契丹|党项|准噶尔|后金|太平天国|黄巢|赤眉|绿林|黄巾/;

type Atom = {
  id: string;
  attackerGeneralId: string;
  defenderGeneralId: string;
  attackerFactionId: string;
  defenderFactionId: string;
  attackerTroops: number;
  defenderTroops: number;
  fromCityId: string;
  routeVia: { name: string; lat: number; lng: number }[];
  warDurationSeasons: number;
  city?: { cityId: string; before: string; after: string };
  note: string;
};

type BfChar = { generalId: string; generalName: string; factionId: string; note: string };

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toR = (d: number) => (d * Math.PI) / 180;
  const dLat = toR(lat2 - lat1);
  const dLng = toR(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toR(lat1)) * Math.cos(toR(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function isChinaEvent(e: Record<string, unknown>): boolean {
  const lng = Number(e['经度lng']);
  const lat = Number(e['纬度lat']);
  if (!(lng >= 73 && lng <= 135 && lat >= 18 && lat <= 54)) return false;
  const s = `${e['攻击方势力']}|${e['防守方势力']}|${e['事件名称']}`;
  if (/波斯|米底|雅典|斯巴达|罗马|马其顿|埃及|巴比伦|吕底亚|伊奥尼亚|迦太基|拜占庭|奥斯曼|十字军/.test(s)) {
    return false;
  }
  return CN_FACTION.test(s);
}

function loadCities(): { id: string; name: string; lat: number; lng: number; factionId: string }[] {
  const src = fs.readFileSync(CITIES_PATH, 'utf8');
  const out: { id: string; name: string; lat: number; lng: number; factionId: string }[] = [];
  const re =
    /\{\s*id:\s*'([^']+)'\s*,\s*name:\s*'([^']+)'\s*,\s*factionId:\s*'([^']+)'\s*,\s*lat:\s*([-0-9.]+)\s*,\s*lng:\s*([-0-9.]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    out.push({ id: m[1], name: m[2], factionId: m[3], lat: +m[4], lng: +m[5] });
  }
  return out;
}

function loadFactionNameMap(): Map<string, string> {
  const src = fs.readFileSync(FACTIONS_PATH, 'utf8');
  const m = new Map<string, string>();
  const re = /\{\s*id:\s*'([^']+)'\s*,\s*name:\s*'([^']+)'/g;
  let x: RegExpExecArray | null;
  while ((x = re.exec(src))) {
    m.set(x[2], x[1]);
    m.set(x[2].replace(/国$/, ''), x[1]);
  }
  // 手工别名（全库中文势力名 → 库内 id）
  const aliases: Record<string, string> = {
    晋国: 'jin',
    晋国栾氏军: 'jin',
    楚国: 'chuguo',
    楚国与诸侯联军: 'chuguo',
    吴国: 'wu',
    吴国与徐国联军: 'wu',
    鲁国: 'kong_d',
    陈国: 'chen',
    齐国: 'jiangqi',
    姜齐: 'jiangqi',
    田齐: 'qi',
    燕国: 'yan',
    赵国: 'zhao',
    魏国: 'wei',
    韩国: 'han',
    秦国: 'qin',
    中山国: 'zhongshan',
    越国: 'yue',
    宋国: 'song_guo',
    郑国: 'zheng_guo',
    卫国: 'wei_guo',
    白狄: 'baidi',
    无终与群狄联军: 'baidi',
    肥国与鲜虞白狄: 'baidi',
    匈奴: 'xiongnu',
    鲜卑: 'xianbei',
    李唐: 'tang',
    唐朝: 'tang',
    大唐: 'tang',
    大明: 'ming_d',
    明朝: 'ming_d',
    大清: 'manzhou_d',
    清朝: 'manzhou_d',
    大元: 'menggu_d',
    元朝: 'menggu_d',
    赵宋: 'song',
    北宋: 'song',
    南宋: 'song',
    辽朝: 'liao_d',
    大辽: 'liao_d',
    金朝: 'houjin',
    女真: 'houjin',
    蒙古: 'menggu_d',
    吐蕃: 'tubo',
    西夏: 'xixia',
    蜀汉: 'shu',
    曹魏: 'caowei',
    孙吴: 'sunwu_d',
    东吴: 'sunwu_d',
    东汉: 'han_d',
    西汉: 'han_d',
    汉朝: 'han_d',
    前秦: 'fushi',
    苻秦: 'fushi',
    后秦: 'hou_qin',
    姚秦: 'hou_qin',
    前燕: 'murong',
    后燕: 'murong',
    北魏: 'tuoba',
    拓跋魏: 'tuoba',
    隋朝: 'sui',
    隋: 'sui',
    隋国: 'sui',
    黄巢: 'huangwang',
    大齐: 'huangwang',
    太平天国: 'taiping',
    太平: 'taiping',
    西夏: 'dangxiang',
    大夏: 'dangxiang',
    党项: 'dangxiang',
    莒国: 'ju_guo',
    蔡国: 'cai_guo',
    徐国: 'xu_guo',
    肥国: 'baidi',
    东晋: 'dongjin',
    司马晋: 'dongjin',
    西晋: 'jin',
    后赵: 'hou_zhao',
    石赵: 'hou_zhao',
    冲天义军: 'huangwang',
    魏韩赵三晋联军: 'zhao',
    韩赵魏合纵联军: 'zhao',
    韩赵魏联军: 'zhao',
    齐韩魏秦联军: 'qi',
    齐韩魏联军: 'qi',
    燕秦赵韩魏联军: 'yan',
    宋晋齐卫曹五国联军: 'song_guo',
    楚顿胡沈蔡陈许七国联军: 'chuguo',
    吴蔡唐三国联军: 'wu',
    月氏: 'dayueshi',
    大月氏: 'dayueshi',
    于阗国: 'yuchi',
    尉迟于阗: 'yuchi',
    胡夏: 'helian',
    赫连夏国: 'helian',
    北凉: 'juqu_d',
    高昌北凉: 'juqu_d',
    沮渠凉国: 'juqu_d',
    南陈: 'chen_nan',
    大宋: 'song',
    鲁公室军: 'kong_d',
    鲁三桓联军: 'kong_d',
    周西王军: 'zhou_wang',
    阳氏叛军: 'panshu',
    费邑叛军: 'panshu',
    中行氏与邯郸守军: 'jin',
    曹国: 'cao_guo',
    大荔戎国: 'dali_rong',
    杞国: 'qi_guo_chunqiu',
    郯国: 'tan_guo',
    蜀国: 'shu',
    允姓陆浑之戎: 'baidi',
    卫满流亡军: 'chaoxian',
    吴楚叛军: 'wu',
    广汉山君义军: 'panshu',
    大不列颠及爱尔兰联合王国: 'yingguo',
  };
  for (const [k, v] of Object.entries(aliases)) m.set(k, v);
  return m;
}

function loadExistingGeneralNames(): Map<string, string> {
  const map = new Map<string, string>();
  const fg = fs.readFileSync(FG_PATH, 'utf8');
  const re = /generalId:\s*'([^']+)'[^}]*?generalName:\s*'([^']+)'/gs;
  let m: RegExpExecArray | null;
  while ((m = re.exec(fg))) map.set(m[2], m[1]);
  // also reverse pattern
  const re2 = /generalName:\s*'([^']+)'[^}]*?generalId:\s*'([^']+)'/gs;
  while ((m = re2.exec(fg))) map.set(m[1], m[2]);
  return map;
}

function primaryName(raw: string): string {
  let s = String(raw ?? '').trim();
  s = s.split(/[、，,／/]/)[0].trim();
  s = s.replace(/^(吴王|楚王|晋侯|齐侯|鲁侯|秦王|赵王|魏王|韩王|燕王|宋公|卫侯|郑伯|陈侯|蔡侯|莒子)/, '');
  s = s.replace(/^(公子)/, '公子');
  if (s.length > 9) s = s.slice(0, 9);
  if (!s) s = '无名统帅';
  return s;
}

function slugId(factionId: string, name: string): string {
  const hex = [...name].map((c) => (c.codePointAt(0) ?? 0).toString(16)).join('');
  return `wa_${factionId}_${hex}`.slice(0, 48);
}

function resolveFaction(name: string, map: Map<string, string>): string {
  const n = String(name ?? '').trim();
  if (!n) return 'panshu';
  if (map.has(n)) return map.get(n)!;
  // 含关键字模糊
  for (const [k, v] of map) {
    if (n.includes(k) && k.length >= 2) return v;
  }
  // 取首段
  const head = n.split(/与|和|、|,/)[0].trim();
  if (map.has(head)) return map.get(head)!;
  for (const [k, v] of map) {
    if (head.includes(k) && k.length >= 2) return v;
  }
  return 'panshu';
}

function nearestCity(
  cities: { id: string; name: string; lat: number; lng: number; factionId: string }[],
  lat: number,
  lng: number,
  preferFaction?: string,
): { id: string; name: string; km: number } {
  let best: { id: string; name: string; km: number } | null = null;
  let bestPref: { id: string; name: string; km: number } | null = null;
  for (const c of cities) {
    const km = haversineKm(lat, lng, c.lat, c.lng);
    if (!best || km < best.km) best = { id: c.id, name: c.name, km };
    if (preferFaction && c.factionId === preferFaction) {
      if (!bestPref || km < bestPref.km) bestPref = { id: c.id, name: c.name, km };
    }
  }
  // 同势力城在 800km 内优先作出征点
  if (bestPref && bestPref.km <= 800) return bestPref;
  return best!;
}

function genOk(v: unknown): boolean {
  return /^[a-z][a-z0-9_]*$/i.test(String(v ?? '').trim());
}

// ── main ──
const raw = JSON.parse(fs.readFileSync(FULL_JSON, 'utf8')) as { events: Record<string, unknown>[] };
const cities = loadCities();
const facMap = loadFactionNameMap();
const nameToGid = loadExistingGeneralNames();

// 仅保留手写精品（evt_0002）；其余一律按最新别名重生成
let existingAtoms: Atom[] = [
  {
    id: 'evt_0002',
    attackerGeneralId: 'jin_luan_ying',
    defenderGeneralId: 'jin_shi_gai',
    attackerFactionId: 'jin',
    defenderFactionId: 'jin',
    attackerTroops: 10000,
    defenderTroops: 10000,
    fromCityId: 'city_quwo',
    routeVia: [],
    warDurationSeasons: 2,
    city: { cityId: 'city_quwo', before: 'jin', after: 'jin' },
    note: '《左传·襄公二十三年》：栾盈自曲沃帅甲入绛败退，晋人围曲沃杀盈；绛与曲沃同点并 city_quwo；内战双方均挂晋；兵力无明文取默认1万；夏入绛至冬克曲沃记2季',
  },
];
/** 已有推演补字段的事件（勿用默认原子覆盖） */
const enrichedSrc = fs.readFileSync(MAINLINE_TS, 'utf8');
const enrichedIds = new Set([...enrichedSrc.matchAll(/"id": "(evt_\d+)"/g)].map((m) => m[1]));
// 丢掉误写入的「已齐场」原子，只留真正缺场
existingAtoms = existingAtoms.filter((a) => !enrichedIds.has(a.id));
const keepIds = new Set(existingAtoms.map((a) => a.id));

const cnGaps = raw.events
  .filter(isChinaEvent)
  .filter((e) => {
    const id = String(e['事件ID']);
    if (keepIds.has(id)) return false;
    if (enrichedIds.has(id)) return false; // 已有完整推演字段，跳过
    return true;
  })
  .sort(
    (a, b) =>
      Number(a['年份year']) - Number(b['年份year']) ||
      String(a['季节']).localeCompare(String(b['季节'])),
  );

const newChars: Record<string, BfChar> = {};
const atoms: Atom[] = [...existingAtoms];
const jsonIdPatches: { id: string; atk?: string; def?: string }[] = [];

function ensureGeneral(displayName: string, factionId: string, eventId: string, side: string): string {
  const name = primaryName(displayName);
  const existing = nameToGid.get(name);
  if (existing) return existing;
  const gid = slugId(factionId, name);
  if (!newChars[gid] && ![...nameToGid.values()].includes(gid)) {
    newChars[gid] = {
      generalId: gid,
      generalName: name,
      factionId,
      note: `世界推演原子 ${eventId} ${side}`,
    };
    nameToGid.set(name, gid);
  }
  return nameToGid.get(name) || gid;
}

for (const e of cnGaps) {
  const id = String(e['事件ID']);
  const lat = Number(e['纬度lat']);
  const lng = Number(e['经度lng']);
  const kind = String(e['战役属性'] ?? '野战');
  const atkFacName = String(e['攻击方势力'] ?? '');
  const defFacName = String(e['防守方势力'] ?? '');
  const atkFac = resolveFaction(atkFacName, facMap);
  const defFac = resolveFaction(defFacName, facMap);

  let atkG = genOk(e['攻方武将ID']) ? String(e['攻方武将ID']) : '';
  let defG = genOk(e['守方武将ID']) ? String(e['守方武将ID']) : '';
  if (!atkG) atkG = ensureGeneral(String(e['攻击方武将'] ?? '攻方统帅'), atkFac, id, '攻');
  else nameToGid.set(primaryName(String(e['攻击方武将'] ?? '')), atkG);
  if (!defG) defG = ensureGeneral(String(e['防守方武将'] ?? '守方统帅'), defFac, id, '守');
  else nameToGid.set(primaryName(String(e['防守方武将'] ?? '')), defG);

  const near = nearestCity(cities, lat, lng);
  const from = nearestCity(cities, lat, lng, atkFac);
  const winner = String(e['胜方阵营'] ?? '');
  const afterFac = winner === 'attacker' ? atkFac : winner === 'defender' ? defFac : defFac;

  const atom: Atom = {
    id,
    attackerGeneralId: atkG,
    defenderGeneralId: defG,
    attackerFactionId: atkFac,
    defenderFactionId: defFac,
    attackerTroops: 10000,
    defenderTroops: 10000,
    fromCityId: from.id,
    routeVia: [],
    warDurationSeasons: 1,
    note: `批量补齐：${e['事件名称']}；出征近城${from.name}(${Math.round(from.km)}km)；势力 ${atkFacName}→${atkFac} / ${defFacName}→${defFac}`,
  };

  if (kind === '攻城' || kind === '守城') {
    atom.city = { cityId: near.id, before: defFac, after: afterFac };
    if (near.km > 50) {
      atom.note += `；挂城${near.name}距${Math.round(near.km)}km>50待核`;
    }
  }

  atoms.push(atom);
  jsonIdPatches.push({ id, atk: atkG, def: defG });
}

atoms.sort((a, b) => a.id.localeCompare(b.id));

// 写原子表
const atomsBody = atoms
  .map((a) => {
    const city = a.city
      ? `,\n        city: { cityId: '${a.city.cityId}', before: '${a.city.before}', after: '${a.city.after}' }`
      : '';
    const via = JSON.stringify(a.routeVia ?? []);
    return `    {
        id: '${a.id}',
        attackerGeneralId: '${a.attackerGeneralId}',
        defenderGeneralId: '${a.defenderGeneralId}',
        attackerFactionId: '${a.attackerFactionId}',
        defenderFactionId: '${a.defenderFactionId}',
        attackerTroops: ${a.attackerTroops},
        defenderTroops: ${a.defenderTroops},
        fromCityId: '${a.fromCityId}',
        routeVia: ${via},
        warDurationSeasons: ${a.warDurationSeasons}${city},
        note: ${JSON.stringify(a.note)},
    }`;
  })
  .join(',\n');

const atomsFile = `/**
 * 世界推演 · 事件原子补全表（自动＋手写）
 * 生成：tools/chronicle/fill-cn-world-atoms.mts
 * 任务单：剧本模式/99_GG任务与交付/中国战争事件原子补齐_任务单_2026-12-10.md
 */
export interface ChronicleWorldAtom {
    id: string;
    attackerGeneralId: string;
    defenderGeneralId: string;
    attackerFactionId: string;
    defenderFactionId: string;
    attackerTroops: number;
    defenderTroops: number;
    fromCityId: string;
    routeVia?: ReadonlyArray<{ name: string; lat: number; lng: number }>;
    warDurationSeasons?: number;
    city?: { cityId: string; before: string; after: string };
    note: string;
}

export const CHRONICLE_WORLD_ATOMS: readonly ChronicleWorldAtom[] = [
${atomsBody}
];

export const CHRONICLE_WORLD_ATOMS_BY_ID: ReadonlyMap<string, ChronicleWorldAtom> = new Map(
    CHRONICLE_WORLD_ATOMS.map((a) => [a.id, a]),
);
`;
fs.writeFileSync(ATOMS_OUT, atomsFile, 'utf8');

// 写战场人物
const charEntries = Object.values(newChars)
  .map(
    (c) =>
      `    ${c.generalId}: { generalId: '${c.generalId}', generalName: ${JSON.stringify(c.generalName)}, factionId: '${c.factionId}', note: ${JSON.stringify(c.note)} }`,
  )
  .join(',\n');

fs.writeFileSync(
  CHARS_OUT,
  `/* 自动生成：世界推演中国原子补将（战场人物，不进城掷将） */\n` +
    `import type { BattlefieldCharacter } from '../BattlefieldCharacters';\n\n` +
    `export const WORLD_ATOM_BATTLEFIELD_CHARS: Readonly<Record<string, BattlefieldCharacter>> = {\n${charEntries}\n};\n`,
  'utf8',
);

// 补全库 JSON 将 ID
let patched = 0;
for (const p of jsonIdPatches) {
  const ev = raw.events.find((x) => x['事件ID'] === p.id);
  if (!ev) continue;
  if (p.atk && !genOk(ev['攻方武将ID'])) {
    ev['攻方武将ID'] = p.atk;
    patched++;
  }
  if (p.def && !genOk(ev['守方武将ID'])) {
    ev['守方武将ID'] = p.def;
    patched++;
  }
}
fs.writeFileSync(FULL_JSON, JSON.stringify(raw, null, 2) + '\n', 'utf8');

// 进度
fs.writeFileSync(
  PROGRESS,
  JSON.stringify(
    {
      total: atoms.length,
      done: atoms.length,
      newChars: Object.keys(newChars).length,
      jsonIdPatched: patched,
      updated: new Date().toISOString().slice(0, 10),
      batch: 'A–J 全中国缺场批量',
    },
    null,
    2,
  ),
  'utf8',
);

console.log(
  JSON.stringify(
    {
      atoms: atoms.length,
      newBattlefieldChars: Object.keys(newChars).length,
      jsonIdPatched: patched,
      keptHandwritten: existingAtoms.length,
      newlyFilled: cnGaps.length,
    },
    null,
    2,
  ),
);
