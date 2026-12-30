/**
 * 立绘调校账本：每张图「按画面内容」记一份主人手调的缩放和位置（2026-12-30）。
 *
 * portrait_adjust.ts 只按文件路径记数。图被改名、换夹、原地覆盖，或者表被别的程序直接改写，数值就会丢或套错图。
 * 账本补上这一层：同一张图不管叫什么名字、放在哪个夹，都认得出它最后一次手调的数值。
 *
 *   src/data/portrait_adjust_ledger.json      正本，随自动备份进 git
 *   .local/portrait_adjust_ledger.json        本机副本；正本坏了、被改回旧版时用它
 *
 *   images[图号] = 历次手调 [缩放, X, Y, 时间, 当时路径]，最新的在最后，只增不删
 *   paths[路径]  = [图号, 缩放, X, Y]，这个路径上的数值是给哪张图调的
 *   outside      = 没走调校页／F2 的改动，已被还原；留底备查
 *
 * 图号就是 git 的 blob 号：旧图文件被覆盖后，`git cat-file blob <图号>` 能原样取回。
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const TABLE = 'src/data/portrait_adjust.ts';
const LEDGER = 'src/data/portrait_adjust_ledger.json';
const LOCAL_COPY = '.local/portrait_adjust_ledger.json';
const ID_CACHE = '.cache/portrait-content-ids.json';
const MARKER = 'export const DEFAULT_PORTRAIT_ADJUST: PortraitAdjustData = ';

/** 先写临时文件再替换，写一半断电也不会坏档 */
function writeAtomic(file, text) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp-${process.pid}`;
    fs.writeFileSync(tmp, text, 'utf8');
    for (let i = 0; ; i++) {
        try { fs.renameSync(tmp, file); return; } catch (e) {
            if (i < 20) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50); continue; }
            fs.rmSync(tmp, { force: true });
            throw e;
        }
    }
}

export function contentId(buf) {
    return crypto.createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');
}

const toArray = (v) => [v.scale ?? 1, v.offsetX ?? 0, v.offsetY ?? 0];
const toValue = ([scale, offsetX, offsetY]) => ({ scale, offsetX, offsetY });
const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

export function parseTable(text) {
    const open = text.indexOf('{', text.indexOf(MARKER));
    const close = text.lastIndexOf('}');
    if (!text.includes(MARKER) || close < open) throw new Error('portrait_adjust.ts 格式不对，找不到调校数据');
    const data = JSON.parse(text.slice(open, close + 1));
    data.images ??= {};
    return { data, head: text.slice(0, open), tail: text.slice(close + 1) };
}

function readLedgerFile(file) {
    try {
        const ledger = JSON.parse(fs.readFileSync(file, 'utf8'));
        return ledger.images && ledger.paths ? ledger : null;
    } catch { return null; }
}

/** 两份里取较新的；同样新时信本机副本，因为别的程序只会碰到 src 里那份 */
export function loadLedger(root) {
    const main = readLedgerFile(path.join(root, LEDGER));
    const local = readLedgerFile(path.join(root, LOCAL_COPY));
    const ledger = local && (!main || local.rev >= main.rev) ? local : main;
    if (!ledger) throw new Error('立绘调校账本读不出来（两份都坏了或不见了），请叫 AI 检查，先不要继续调图');
    return ledger;
}

/** 一条一行，自动备份的改动记录才看得清 */
export function saveLedger(root, ledger) {
    ledger.rev = (ledger.rev ?? 0) + 1;
    const block = (o) => Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n');
    const text = `{"rev":${ledger.rev},\n"images":{\n${block(ledger.images)}\n},\n"paths":{\n${block(ledger.paths)}\n},\n"outside":[\n${(ledger.outside ?? []).map((o) => JSON.stringify(o)).join(',\n')}\n]}\n`;
    writeAtomic(path.join(root, LOCAL_COPY), text);
    writeAtomic(path.join(root, LEDGER), text);
}

/** 记一笔手调 */
export function recordValue(ledger, id, web, value, at = new Date().toISOString()) {
    const v = toArray(value);
    const history = ledger.images[id] ??= [];
    if (!history.length || !same(history.at(-1), v)) history.push([...v, at, web]);
    ledger.paths[web] = [id, ...v];
}

/** 全库图号：大小和修改时间没变就用缓存，平时只要几十毫秒 */
export function scanContentIds(root) {
    const assets = path.join(root, 'public/assets');
    const cacheFile = path.join(root, ID_CACHE);
    let cache = {};
    try { cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); } catch { /* 首次运行，全部重算 */ }
    const next = {}, ids = {};
    let hashed = 0;
    for (const dir of fs.readdirSync(assets, { withFileTypes: true })) {
        if (!dir.isDirectory()) continue;
        for (const file of fs.readdirSync(path.join(assets, dir.name))) {
            if (!/\.webp$/i.test(file)) continue;
            const abs = path.join(assets, dir.name, file);
            const web = `/assets/${dir.name}/${file}`;
            try {
                const st = fs.statSync(abs);
                const old = cache[web];
                if (old && old[0] === st.size && old[1] === st.mtimeMs && old[2] === st.ctimeMs) next[web] = old;
                else { next[web] = [st.size, st.mtimeMs, st.ctimeMs, contentId(fs.readFileSync(abs))]; hashed++; }
                ids[web] = next[web][3];
            } catch { /* 正在被改名或写入，下次再认 */ }
        }
    }
    if (hashed || Object.keys(cache).length !== Object.keys(next).length) writeAtomic(cacheFile, JSON.stringify(next));
    return ids;
}

/** 调校页／F2 存盘：before → after 之间变了的就是主人这次调的 */
export function recordManualSave(root, before, after) {
    const changed = Object.keys(after).filter((k) => !before[k] || !same(toArray(before[k]), toArray(after[k])));
    recordPaths(root, after, changed);
}

/** 把这几个路径现在的数值记成主人认可的（存盘、绑图后调用） */
export function recordPaths(root, images, webs) {
    const ledger = loadLedger(root);
    let n = 0;
    for (const web of new Set(webs)) {
        if (!images[web]) continue;
        const abs = path.join(root, 'public', web);
        if (!fs.existsSync(abs)) continue;
        recordValue(ledger, contentId(fs.readFileSync(abs)), web, images[web]);
        n++;
    }
    if (n) saveLedger(root, ledger);
}

/** 路径上原有的数值不属于现在这张图，要让位时先留底 */
export function keepReplacedValue(root, web, value) {
    const ledger = loadLedger(root);
    (ledger.outside ??= []).push({ at: new Date().toISOString(), path: web, from: toArray(value), to: null });
    saveLedger(root, ledger);
}

/**
 * 拿账本核对调校表，不一致的还原。
 * 从没调过的新图不动，账本里也不记，等主人调了再记。
 */
export function reconcilePortraitAdjust(root, { apply = true, beforeWrite = () => {} } = {}) {
    const ledger = loadLedger(root);
    const ids = scanContentIds(root);
    const tablePath = path.join(root, TABLE);
    const text = fs.readFileSync(tablePath, 'utf8');
    const { data, head, tail } = parseTable(text);
    const fixes = [];
    let ledgerChanged = false;
    for (const [web, id] of Object.entries(ids)) {
        const now = data.images[web] && toArray(data.images[web]);
        const known = ledger.paths[web]?.[0] === id ? ledger.paths[web].slice(1) : null;
        const history = ledger.images[id];
        if (!known && !history) continue;
        // 同一张图有过几个数值（两个夹里各调各的）时，现值只要是其中之一就不动
        const want = known ?? (now && history.some((h) => same(h, now)) ? now : history.at(-1).slice(0, 3));
        if (!now || !same(now, want)) {
            fixes.push({ path: web, from: now ?? null, to: want, reason: !now ? '数值丢了' : known ? '没走调校页的改动' : '套了别的图的数值' });
            data.images[web] = toValue(want);
        }
        if (!known) { ledger.paths[web] = [id, ...want]; ledgerChanged = true; }
    }
    if (!apply || (!fixes.length && !ledgerChanged)) return { fixes };
    if (fixes.length) {
        const at = new Date().toISOString();
        (ledger.outside ??= []).push(...fixes.filter((f) => f.from).map((f) => ({ at, path: f.path, from: f.from, to: f.to })));
        const backup = path.join(root, 'src/data/portrait_adjust_backups', `portrait_adjust_${at.replace(/[-:T]/g, '').slice(0, 12)}.ts`);
        fs.mkdirSync(path.dirname(backup), { recursive: true });
        if (!fs.existsSync(backup)) fs.copyFileSync(tablePath, backup);
        beforeWrite();
        writeAtomic(tablePath, `${head}${JSON.stringify(data, null, 4)}${tail}`);
    }
    saveLedger(root, ledger);
    return { fixes };
}

/** 核对并在黑窗口里报一声；出错只报不拦，绝不耽误启动 */
export function reconcileAndReport(root, options) {
    try {
        const { fixes } = reconcilePortraitAdjust(root, options);
        if (fixes.length) console.log(`🛡️ [立绘账本] 还原 ${fixes.length} 张的手调数值：\n${fixes.slice(0, 20).map((f) => `   ${f.path}  ${f.from ?? '无'} → ${f.to}（${f.reason}）`).join('\n')}`);
        return fixes;
    } catch (e) {
        console.error(`❌ [立绘账本] 核对没有完成：${e?.message ?? e}`);
        return [];
    }
}
