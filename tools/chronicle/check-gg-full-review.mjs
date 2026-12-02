/**
 * 核对 GG「主线故事与行军全面检查」七幕交付（2026-11-17）。
 * 跑法：node tools/chronicle/check-gg-full-review.mjs [幕号…]（不写幕号＝七幕全查）
 * 依据：剧本模式/99_GG任务与交付/待查主线1022场故事与行军全面检查底表_2026-11-17.json（原文、字数上下限、年份季节）
 *       剧本模式/06_据点与建城年/路网节点表_据点与战场_含港口_2026-11-17.csv（points 地名）
 * 交付里同一场若另有 CC 修正，读 tools/chronicle/fix-gg-full-review-20261117.json（eventId → 覆盖 fix 的字段），查的是修正后的结果。
 */
import fs from 'node:fs';
const R = 'C:/MAPWARSJ/剧本模式/';
const DIR = R + '99_GG任务与交付/';
const base = Object.fromEntries(JSON.parse(fs.readFileSync(DIR + '待查主线1022场故事与行军全面检查底表_2026-11-17.json', 'utf8')).events.map((e) => [e.eventId, e]));
const nodes = new Set(fs.readFileSync(R + '06_据点与建城年/路网节点表_据点与战场_含港口_2026-11-17.csv', 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).slice(1).map((l) => l.split(',')[1]).filter(Boolean));
const FIX_FILE = 'C:/MAPWARSJ/tools/chronicle/fix-gg-full-review-20261117.json';
const ccFix = fs.existsSync(FIX_FILE) ? JSON.parse(fs.readFileSync(FIX_FILE, 'utf8')) : {};
const acts = process.argv.slice(2).map(Number).filter(Boolean);
const len = (s) => Array.from(s ?? '').length;
const D = { 〇: 0, 零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
function cnNum(s) {
  if (/十|百/.test(s)) { let n = 0, cur = 0; for (const ch of s) { if (ch === '百') { n += (cur || 1) * 100; cur = 0; } else if (ch === '十') { n += (cur || 1) * 10; cur = 0; } else cur = D[ch] ?? 0; } return n + cur; }
  return Number([...s].map((c) => D[c]).join(''));
}
const CLICHE = ['拉开帷幕', '就此打响', '震动', '震惊', '誓要', '势在必得', '大战将启', '令人瞩目', '严阵以待', '一触即发', '决战在即', '生死存亡', '一战定鼎', '彰显', '标志着', '改写了'];
const BAN = [[/王朝/, '用了「王朝」'], [/[0-9０-９]/, '有阿拉伯数字'], [/[（）()【】]/, '有括号'], [/你|您|玩家|观众|壮士/, '对观众说话'], [/回溯|先于此役|载之前/, '倒叙词'], [/[秦楚齐燕赵魏韩宋卫鲁郑陈蔡吴越晋周汉代](?:、[秦楚齐燕赵魏韩宋卫鲁郑陈蔡吴越晋周汉代])+(?![^「]*」)/, '单字国名用顿号并列（写势力全名，如「魏国、赵国」）']];

/** 一场合并后的结果：底表原文 + GG fix + CC 修正 */
export function resolved(r, raw = false) {
  const b = base[r.eventId];
  const f = { ...r.fix, ...(raw ? {} : ccFix[r.eventId] ?? {}) };
  return { b, f, strategic: f.strategic ?? b.strategic, tactical: f.tactical ?? b.tactical };
}
export function loadDeliveries(list = [1, 2, 3, 4, 5, 6, 7]) {
  const rows = [];
  for (const a of list) {
    const f = fs.readdirSync(DIR).find((x) => x.startsWith(`GG交付_主线故事与行军全面检查_第${a}幕`) && x.endsWith('.json'));
    if (!f) throw new Error(`缺第${a}幕交付`);
    for (const r of JSON.parse(fs.readFileSync(DIR + f, 'utf8'))) rows.push({ ...r, act: a });
  }
  return rows;
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('check-gg-full-review.mjs')) {
  const rows = loadDeliveries(acts.length ? acts : undefined);
  const errs = [], warns = [];
  const E = (id, m) => errs.push(`${id} ${m}`), W = (id, m) => warns.push(`${id} ${m}`);
  const seen = new Set();
  for (const r of rows) {
    const id = r.eventId;
    if (seen.has(id)) E(id, '重复交付'); seen.add(id);
    const { b, f, strategic: s, tactical: t } = resolved(r);
    if (!b) { E(id, '底表里没有这一场'); continue; }
    if (b.act !== r.act) E(id, `放错幕：在第${r.act}幕文件，实为第${b.act}幕`);
    if (f.strategic) {
      const tot = s.reduce((a, p) => a + len(p), 0);
      // 导入新路线后行军变短、按新时长压缩过的场次，只查上限（新时长下的上下限由 check-briefing-fits-march 管）
      const SHORTENED = ['evt_0122', 'evt_1307', 'evt_1708', 'evt_0095', 'evt_0166', 'evt_0148', 'evt_2281', 'evt_2012', 'evt_0001'];
      if ((tot < b.strategicMinChars && !SHORTENED.includes(id)) || tot > b.strategicMaxChars) E(id, `战略 ${tot} 字，应在 ${b.strategicMinChars}–${b.strategicMaxChars}`);
      s.forEach((p, i) => { if (len(p) > 144) E(id, `战略第${i + 1}屏 ${len(p)} 字 >144`); });
      const ms = [...s.join('').matchAll(/公元(前)?([〇零一二三四五六七八九十百]+)年(春|夏|秋|冬)?/g)];
      if (!ms.length) E(id, '战略播报没有公元纪年');
      else {
        const m = ms.at(-1); const y = (m[1] ? -1 : 1) * cnNum(m[2]);
        if (y !== b.year) E(id, `纪年写成 ${m[0]}，应为 ${b.year}`);
        else if (m[3] && m[3] !== b.season) E(id, `季节写成 ${m[3]}，应为 ${b.season}`);
      }
      const clauses = s.join('。').split(/[，。、；]/).map((c) => c.trim()).filter((c) => len(c) >= 7);
      const dup = new Set();
      for (let i = 0; i < clauses.length; i++) for (let j = i + 1; j < clauses.length; j++) {
        const [p, o] = len(clauses[i]) <= len(clauses[j]) ? [clauses[i], clauses[j]] : [clauses[j], clauses[i]];
        if (o.startsWith(p) || o.endsWith(p) || (len(p) >= 10 && o.includes(p)) || (len(p) >= 8 && p.slice(0, 8) === o.slice(0, 8))) dup.add(p);
      }
      const flat = Array.from(s.join('｜')); const s12 = new Map();
      for (let i = 0; i + 12 <= flat.length; i++) { const w = flat.slice(i, i + 12).join(''); if (/[，。、；｜]/.test(w)) continue; if (s12.has(w) && i - s12.get(w) >= 12) dup.add(w); else if (!s12.has(w)) s12.set(w, i); }
      if (dup.size) E(id, `战略分句重复：${[...dup].join(' ／ ')}`);
    }
    if (f.tactical !== undefined) { const n = len(t); if (n < 89 || n > 144) E(id, `战术 ${n} 字，应在 89–144`); }
    const changedText = (f.strategic ? s.join('') : '') + (f.tactical !== undefined ? t : '');
    if (changedText) {
      for (const [re, m] of BAN) if (re.test(changedText)) E(id, m);
      // GG 删套话后用来补字数的万能句（2026-11-17 第一次查出 29 场）
      const FILLER = ['摩拳擦掌准备迎击强敌', '源源不断向战场外围集结', '前哨骑兵已在边境原野接连交锋'];
      const fl = FILLER.filter((c) => changedText.includes(c));
      if (fl.length) E(id, `万能补字句：${fl.join('、')}`);
      // 为贴合陆路删掉史实上的渡海/水师（2026-11-17 第一次查出 51 场）：只提醒，由 CC 逐场判断
      const SEA = ['渡海', '横渡', '扬帆', '舰队', '浮海', '泛海', '登陆', '舟师', '水师', '水战', '战船'];
      const o = b.strategic.join('') + b.tactical;
      const lost = SEA.filter((w) => o.split(w).length > changedText.split(w).length + (f.strategic ? 0 : b.strategic.join('').split(w).length - 1));
      if (lost.length) W(id, `原文的「${lost.join('、')}」被删，确认不是为贴合陆路删了史实`);
      const cl = CLICHE.filter((c) => changedText.includes(c));
      if (cl.length) E(id, `套话：${cl.join('、')}`);
      const troops = [...changedText.matchAll(/[一二三四五六七八九两十百数]+余?[十百千]?余?[万千百]余?[^，。、]{0,4}/g)].map((m) => m[0])
        .filter((w) => !/^[一两]?[万千](里|户|民|国|载|世|古|难|分|秋|乘|年|丈|状|钧|众一心|辛|岁|方|象|人口)|千万人口|万里|千里|千载|千年|万世|万古|千秋|米|落|老幼|妇孺|十万火急|万户|百[年姓官工战]|数百年|[一二三四五六七八九十数]+百余?[年载里]|百余[年载里]|千余[年载里]|万余[里]|余[年载]$/.test(w));
      if (troops.length) E(id, `兵力/数量确数：${troops.join('、')}`);
      // 「」原话：底表原文里的引号原话必须原样保留在同一栏
      const q = (x) => [...x.matchAll(/「[^」]*」/g)].map((m) => m[0]);
      if (f.strategic) for (const x of q(b.strategic.join(''))) if (!s.join('').includes(x)) W(id, `战略原话 ${x} 被删改`);
      if (f.tactical !== undefined) for (const x of q(b.tactical)) if (!t.includes(x)) W(id, `战术原话 ${x} 被删改`);
    }
    if (f.points) {
      const P = f.points;
      if (P[0]?.role !== '出发' || P.at(-1)?.role !== '目的地') E(id, 'points 首尾不是出发/目的地');
      for (const p of P) {
        if (!nodes.has(p.name)) E(id, `「${p.name}」不在节点表`);
        for (const h of [...(p.seaHops ?? []), ...(p.landVia ?? [])]) if (!nodes.has(h)) E(id, `停靠/经过「${h}」不在节点表`);
        if (p.role !== '出发' && p.mode !== '陆' && p.mode !== '海') E(id, `「${p.name}」mode=${p.mode}`);
      }
      const names = P.map((p) => p.name); if (new Set(names).size !== names.length) E(id, `points 有重复地名：${names.join('→')}`);
    }
  }
  console.log(`交 ${rows.length} 场（战略 ${rows.filter((r) => r.fix.strategic).length}、战术 ${rows.filter((r) => r.fix.tactical !== undefined).length}、路线 ${rows.filter((r) => r.fix.points).length}）`);
  console.log(`错误 ${errs.length} 条${errs.length ? '：\n  ' + errs.join('\n  ') : ''}`);
  console.log(`提醒 ${warns.length} 条${warns.length ? '：\n  ' + warns.join('\n  ') : ''}`);
  process.exit(errs.length ? 2 : 0);
}
