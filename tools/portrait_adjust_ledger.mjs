/**
 * 立绘调校账本命令行。
 *   node tools/portrait_adjust_ledger.mjs           只查不改：列出跟账本对不上的图
 *   node tools/portrait_adjust_ledger.mjs --apply   按账本还原
 *   node tools/portrait_adjust_ledger.mjs --seed    从 git 历史和现状建账本（只在没有账本时用）
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseTable, reconcilePortraitAdjust, recordValue, saveLedger, scanContentIds } from './lib/portrait_adjust_ledger.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TABLE = 'src/data/portrait_adjust.ts';
const git = (args, input) => execFileSync('git', ['-c', 'core.quotepath=off', ...args], { cwd: ROOT, maxBuffer: 1 << 30, input });

function seed() {
    if (fs.existsSync(path.join(ROOT, 'src/data/portrait_adjust_ledger.json'))) throw new Error('账本已经有了，不重建');
    // 一次读完整段历史：每次提交里哪些图换了内容、调校表是哪一版
    const commits = [];
    for (const line of git(['log', '--reverse', '--raw', '--no-renames', '--no-abbrev', '--root', '--format=@%cI', '--', 'public/assets', TABLE]).toString().split('\n')) {
        if (line[0] === '@') { commits.push({ at: line.slice(1), files: [] }); continue; }
        const m = line.match(/^:\d+ \d+ \w+ (\w+) \w\t(.+)$/);
        if (m) commits.at(-1).files.push([m[2], m[1]]);
    }
    const ledger = { rev: 0, images: {}, paths: {}, outside: [] };
    const tree = {}, owner = {};
    const visit = (at, images) => {
        for (const [web, v] of Object.entries(images)) {
            const id = tree[web];
            if (!id) continue;
            const key = `${v.scale},${v.offsetX},${v.offsetY}`;
            // 数值没变只是图换了＝沿用旧图的数，不算给新图调过
            if (owner[web] !== key) { recordValue(ledger, id, web, v, at); owner[web] = key; }
        }
        for (const web of Object.keys(owner)) if (!images[web]) delete owner[web];
    };
    let images = {};
    for (const c of commits) {
        for (const [file, id] of c.files) {
            if (file === TABLE) {
                // 历史上有写坏的版本，跳过，接着用上一版
                try { images = parseTable(git(['cat-file', 'blob', id]).toString()).data.images; } catch { console.warn(`跳过写坏的一版：${c.at}`); }
            }
            else if (/^0+$/.test(id)) delete tree[file.slice(6)];
            else tree[file.slice(6)] = id;
        }
        visit(c.at, images);
    }
    const now = parseTable(fs.readFileSync(path.join(ROOT, TABLE), 'utf8')).data.images;
    for (const web of Object.keys(tree)) delete tree[web];
    Object.assign(tree, scanContentIds(ROOT));
    visit(new Date().toISOString(), now);
    // 主人眼下看到的就是认可的：沿用旧数值、又从没单独调过的图，也按现状记下
    ledger.paths = {};
    for (const [web, v] of Object.entries(now)) if (tree[web] && !ledger.images[tree[web]]) recordValue(ledger, tree[web], web, v);
    saveLedger(ROOT, ledger);
    console.log(`账本建好：${Object.keys(ledger.images).length} 张图有手调记录，读了 ${commits.length} 次备份`);
}

if (process.argv.includes('--seed')) seed();
const apply = process.argv.includes('--apply');
const { fixes } = reconcilePortraitAdjust(ROOT, { apply });
for (const f of fixes) console.log(`${f.path}  ${f.from ?? '无'} → ${f.to}（${f.reason}）`);
console.log(fixes.length ? `${apply ? '已还原' : '对不上'} ${fixes.length} 张` : '✅ 每张图的手调数值都和账本一致');
if (fixes.length && !apply) process.exitCode = 1;
