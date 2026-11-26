/**
 * 导入 GG 播报交付 JSON → 引擎全库（战术／战略），并登记 BROADCAST_GATE_EVENTS，再跑 import-mainline。
 *
 * 用法：
 *   npx tsx --import ./tools/sim-preload.mjs tools/chronicle/import-gg-broadcast.mts <交付.json> [--dry]
 *
 * --dry：只报会改哪些场，不落盘、不跑 import-mainline。
 * 正式导：等 CC 说「导」再去掉 --dry。
 *
 * 规则：
 * - 只写 json 里有的场次；写前备份全库到同目录 `.bak-YYYYMMDD-HHmmss`
 * - 战略 1 屏 → 引擎「战略锚点」写「开拔」（挂出发点）
 * - 交付含「挂点」数组 → 按数组写入「战略锚点」（分号分隔；多屏以交付为准）
 * - 写过的 eventId 追加进 import-mainline.mts 的 BROADCAST_GATE_EVENTS
 */
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const SRC = '剧本模式/01_事件与故事/战争事件编年史_全二十四卷_前550至1870年_2526场纯史实引擎全库.json';
const IMPORT_MAIN = 'tools/chronicle/import-mainline.mts';
const GATE_FILE = 'tools/chronicle/import-mainline.mts';

const args = process.argv.slice(2);
const DRY = args.includes('--dry');
const delPath = args.find((a) => !a.startsWith('-'));
if (!delPath) {
    console.error('用法: npx tsx --import ./tools/sim-preload.mjs tools/chronicle/import-gg-broadcast.mts <交付.json> [--dry]');
    process.exit(2);
}

const doc = JSON.parse(readFileSync(delPath, 'utf8')) as Record<string, unknown>;
const items: Array<{ id: string; tactical?: string; strategic?: string[]; anchors?: string }> = [];
const parseAnchors = (r: Record<string, unknown>): string | undefined => {
    const g = r['挂点'] ?? r['战略锚点'] ?? r.anchors;
    if (Array.isArray(g) && g.length) return g.map(String).join('；');
    if (typeof g === 'string' && g.trim()) return g.trim().replace(/[;；]/g, '；');
    return undefined;
};
const rawList = Array.isArray(doc)
    ? doc
    : Array.isArray(doc.events)
      ? doc.events
      : Array.isArray(doc['场次'])
        ? doc['场次']
        : null;
if (rawList) {
    for (const r of rawList as Record<string, unknown>[]) {
        const id = String(r.eventId ?? r.id ?? r['事件ID'] ?? '');
        if (!/^evt_\d+/.test(id)) continue;
        const tc = r['战术播报'] ?? r.tactical;
        const st = r['战略播报'] ?? r.strategic;
        const tactical = Array.isArray(tc) ? tc.map(String).join('\n') : typeof tc === 'string' ? tc : undefined;
        const strategic = Array.isArray(st)
            ? st.map(String)
            : typeof st === 'string'
              ? st.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
              : undefined;
        const anchors = parseAnchors(r);
        if (tactical || strategic?.length) items.push({ id, tactical, strategic, anchors });
    }
} else {
    for (const [k, v] of Object.entries(doc)) {
        if (!/^evt_\d+/.test(k) || !v || typeof v !== 'object') continue;
        const r = v as Record<string, unknown>;
        const tc = r['战术播报'] ?? r.tactical;
        const st = r['战略播报'] ?? r.strategic;
        const tactical = Array.isArray(tc) ? tc.map(String).join('\n') : typeof tc === 'string' ? tc : undefined;
        const strategic = Array.isArray(st)
            ? st.map(String)
            : typeof st === 'string'
              ? st.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
              : undefined;
        const anchors = parseAnchors(r);
        if (tactical || strategic?.length) items.push({ id: k, tactical, strategic, anchors });
    }
}

console.log(`交付 ${delPath}：${items.length} 场${DRY ? '（空跑，不落盘）' : ''}`);
const plan: string[] = [];
for (const it of items) {
    const bits: string[] = [];
    if (it.tactical) bits.push(`战术 ${it.tactical.length} 字`);
    if (it.strategic?.length) {
        bits.push(`战略 ${it.strategic.length} 屏`);
        if (it.anchors) bits.push(`锚点→${it.anchors}`);
        else if (it.strategic.length === 1) bits.push('锚点→开拔');
    }
    plan.push(`${it.id} ${bits.join('；')}`);
}
console.log(plan.slice(0, 20).join('\n') + (plan.length > 20 ? `\n… 共 ${plan.length} 场` : ''));

if (DRY) {
    console.log(`\n空跑结束：将改 ${items.length} 场，加进 BROADCAST_GATE_EVENTS，再跑 import-mainline。等 CC 说「导」再正式导。`);
    process.exit(0);
}

const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 15);
const bak = SRC.replace(/\.json$/, `.bak-${stamp}.json`);
copyFileSync(SRC, bak);
console.log('备份', bak);

const raw = JSON.parse(readFileSync(SRC, 'utf8')) as { events: Record<string, unknown>[] };
const byId = new Map(raw.events.map((e) => [String(e['事件ID']), e]));
let written = 0;
const ids: string[] = [];
for (const it of items) {
    const e = byId.get(it.id);
    if (!e) {
        console.warn('跳过（全库无此场）', it.id);
        continue;
    }
    if (it.tactical) e['战术播报'] = it.tactical;
    if (it.strategic?.length) {
        e['战略播报'] = it.strategic.join('\n');
        if (it.anchors) e['战略锚点'] = it.anchors;
        else if (it.strategic.length === 1) e['战略锚点'] = '开拔';
    }
    written++;
    ids.push(it.id);
}
writeFileSync(SRC, JSON.stringify(raw, null, 2), 'utf8');
console.log(`已写全库 ${written} 场`);

// 追加门禁：交付含战略 → 全锁；仅战术 → 只锁战术（避免旧战略字数卡死 import-mainline）
const hasStrategic = items.some((it) => (it.strategic?.length ?? 0) > 0);
const hasTactical = items.some((it) => !!it.tactical);
let gateSrc = readFileSync(GATE_FILE, 'utf8');
const gateMarker = hasStrategic
    ? 'const BROADCAST_GATE_EVENTS: ReadonlySet<string> = new Set(['
    : 'const BROADCAST_GATE_TACTICAL_ONLY: ReadonlySet<string> = new Set([';
const gateLabel = hasStrategic ? 'BROADCAST_GATE_EVENTS' : 'BROADCAST_GATE_TACTICAL_ONLY';
const mi = gateSrc.indexOf(gateMarker);
if (mi < 0) throw new Error(`找不到 ${gateLabel}`);
const open = gateSrc.indexOf('[', mi);
const close = gateSrc.indexOf(']);', open);
const block = gateSrc.slice(open, close + 1);
const existing = new Set([...block.matchAll(/'(evt_\d+)'/g)].map((m) => m[1]));
const add = ids.filter((id) => !existing.has(id));
if (add.length) {
    const insertAt = close;
    const comment = `\n    // GG 播报导入 ${stamp}（${delPath.replace(/\\/g, '/')}）${hasStrategic ? '' : ' · 仅战术'}\n`;
    const lines = add.map((id) => `    '${id}',`).join('\n');
    gateSrc = gateSrc.slice(0, insertAt) + comment + lines + '\n' + gateSrc.slice(insertAt);
    writeFileSync(GATE_FILE, gateSrc, 'utf8');
    console.log(`${gateLabel} 新增 ${add.length}${hasTactical && !hasStrategic ? '（仅锁战术）' : ''}`);
} else {
    console.log(`${gateLabel} 无新增（均已在表）`);
}

const r = spawnSync(
    'npx',
    ['tsx', '--import', './tools/sim-preload.mjs', IMPORT_MAIN],
    { stdio: 'inherit', shell: true },
);
if (r.status !== 0) {
    console.error('import-mainline 失败，全库已写；可用备份回滚：', bak);
    process.exit(r.status ?? 1);
}
console.log('完成');
