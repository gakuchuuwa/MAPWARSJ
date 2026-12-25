/**
 * 同文件夹内 MD5 完全相同的 PNG 只留一张。
 * 一文件夹 = 一文化/政权包；同夹不得有两张相同图（含 UUID 与专名重复）。
 * 保留优先级：① src 内被引用多 → ② 非 UUID/占位文件名 → ③ 字典序
 * 删除前同步改 FactionGenerals / UnitAssets / portrait_adjust 等引用。
 *
 * 用法：
 *   node scratch/dedupe_portraits_within_folder.mjs --audit   # 仅审计，违规 exit 1
 *   node scratch/dedupe_portraits_within_folder.mjs --dry-run  # 预览去重
 *   node scratch/dedupe_portraits_within_folder.mjs            # 执行去重
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const ROOT = path.resolve('public/assets');
const SRC = path.resolve('src');
const AUDIT = process.argv.includes('--audit');
const DRY = process.argv.includes('--dry-run');
const SKIP_TOP = new Set(['avg', 'portraits', 'UI']);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$/i;
const NUMERIC_ONLY = /^\d+\.png$/;
const GENERIC_PARENS = /^(guangzhou|wuzhou|dianmian) \(\d+\)\.png$/;

/** @type {Map<string, string>} */
const rewrites = new Map();

function webPath(abs) {
    const norm = abs.replace(/\\/g, '/');
    const i = norm.indexOf('/assets/');
    return i >= 0 ? norm.slice(i) : norm;
}

function isAnonymousName(name) {
    return UUID_RE.test(name)
        || NUMERIC_ONLY.test(name)
        || GENERIC_PARENS.test(name)
        || name === '143131.png'
        || name === '123123tiemuer.png';
}

function keeperScore(basename, fullWebPath, refs) {
    let s = (refs.get(fullWebPath) ?? 0) * 100;
    if (!isAnonymousName(basename)) s += 10;
    return s;
}

function collectSrcRefs() {
    /** @type {Map<string, number>} */
    const refs = new Map();
    function walk(dir) {
        for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
            const p = path.join(dir, ent.name);
            if (ent.isDirectory()) {
                walk(p);
            } else if (ent.name.endsWith('.ts') || ent.name.endsWith('.tsx') || ent.name.endsWith('.json')) {
                const text = fs.readFileSync(p, 'utf8');
                const re = /\/assets\/[^'"\s`]+\.png/g;
                let m;
                while ((m = re.exec(text))) {
                    refs.set(m[0], (refs.get(m[0]) ?? 0) + 1);
                }
            }
        }
    }
    walk(SRC);
    return refs;
}

function findDupGroups() {
    /** @type {{ dir: string, files: string[] }[]} */
    const groups = [];
    function scanDir(dir) {
        const pngs = fs.readdirSync(dir).filter(f => f.endsWith('.png'));
        const byHash = new Map();
        for (const f of pngs) {
            const fp = path.join(dir, f);
            const h = crypto.createHash('md5').update(fs.readFileSync(fp)).digest('hex');
            if (!byHash.has(h)) byHash.set(h, []);
            byHash.get(h).push(f);
        }
        for (const files of byHash.values()) {
            if (files.length > 1) groups.push({ dir, files: [...files].sort() });
        }
        for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
            if (!ent.isDirectory()) continue;
            if (dir === ROOT && SKIP_TOP.has(ent.name)) continue;
            scanDir(path.join(dir, ent.name));
        }
    }
    scanDir(ROOT);
    return groups;
}

function pickKeeper(group, refs) {
    const scored = group.files.map(f => {
        const full = webPath(path.join(group.dir, f));
        return { f, full, score: keeperScore(f, full, refs) };
    });
    scored.sort((a, b) => b.score - a.score || a.f.localeCompare(b.f));
    return scored[0];
}

function applyRewrites() {
    const files = [];
    function walk(dir) {
        for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
            const p = path.join(dir, ent.name);
            if (ent.isDirectory()) walk(p);
            else if (ent.name.endsWith('.ts') || ent.name.endsWith('.tsx') || ent.name.endsWith('.json') || ent.name.endsWith('.md')) files.push(p);
        }
    }
    walk(SRC);

    let touched = 0;
    for (const fp of files) {
        let text = fs.readFileSync(fp, 'utf8');
        let changed = false;
        for (const [from, to] of rewrites) {
            if (text.includes(from)) {
                text = text.split(from).join(to);
                changed = true;
            }
        }
        if (changed) {
            if (!DRY) fs.writeFileSync(fp, text);
            touched++;
        }
    }
    return touched;
}

const refs = collectSrcRefs();
const groups = findDupGroups();

if (AUDIT) {
    if (groups.length === 0) {
        console.log('✅ portrait folder audit: 同夹重复 0 组');
        process.exit(0);
    }
    console.error(`❌ portrait folder audit: 同夹重复 ${groups.length} 组（一夹一文化/政权，禁止相同 PNG）`);
    for (const g of groups) {
        const rel = path.relative(ROOT, g.dir).replace(/\\/g, '/');
        console.error(`  ${rel}: ${g.files.join(' | ')}`);
    }
    process.exit(1);
}

for (const g of groups) {
    const keeper = pickKeeper(g, refs);
    for (const f of g.files) {
        if (f === keeper.f) continue;
        rewrites.set(webPath(path.join(g.dir, f)), keeper.full);
    }
}

console.log(`同夹重复组: ${groups.length}，将删除 ${rewrites.size} 个文件`);
console.log(DRY ? '[dry-run]' : '[write]');

for (const g of groups) {
    const keeper = pickKeeper(g, refs);
    console.log(`\nKEEP ${keeper.full}`);
    for (const f of g.files) {
        if (f !== keeper.f) console.log(`  DEL ${webPath(path.join(g.dir, f))}`);
    }
}

const touched = applyRewrites();
console.log(`\n引用更新文件数: ${touched}`);

if (!DRY) {
    for (const oldWeb of rewrites.keys()) {
        const abs = path.join('public', oldWeb.replace(/^\//, '').replace(/\//g, path.sep));
        if (fs.existsSync(abs)) fs.unlinkSync(abs);
    }
}

console.log('done');
