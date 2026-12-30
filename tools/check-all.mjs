/**
 * 一条命令把所有只查不改的自检跑一遍：`npm test`（约一分钟）。
 *   npm test -- 解说          只跑名字里带「解说」或匹配该正则的
 *   npm test -- --full        连一分钟以上的慢检查一起跑
 * 每项的完整输出在 scratch/_check/ 里。新写的 tools/audit-*.mts、tools/check-*.mts 会自动算进来
 * （check-gg-* 要指定交付文件，不算）。
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const args = process.argv.slice(2), full = args.includes('--full');
const word = args.find((a) => !a.startsWith('--')), only = word ? new RegExp(word) : null;
const LOGS = 'scratch/_check', LIMIT_MS = 150_000;
/** 跑一次要一分半，还会改写导出的 json */
const SLOW = ['tools/chronicle/audit-route-claim-stuck.mts'];

/** 一口气跑不完的拆成几份，用法都是「份号 总份数」 */
const SPLIT = { 'tools/check-siege-camp.mts': 3 };

const TSX = 'node --import tsx --import ./tools/sim-preload.mjs ';
const scripts = JSON.parse(fs.readFileSync('package.json', 'utf8')).scripts;
const jobs = Object.entries(scripts)
    .filter(([k]) => /audit|check$|-check|coverage|coords|spacing|no-|triclass|nine-lanes/.test(k) && !/^sim|bench|dedupe$|cleanup|^guard/.test(k))
    .map(([k, cmd]) => ({ name: k, cmd: cmd.replace(/^(?:npx )?tsx /, 'node --import tsx ') }));
const listed = jobs.map((j) => j.cmd).join('\n');
for (const dir of ['tools', 'tools/chronicle']) for (const f of fs.readdirSync(dir)) {
    const file = `${dir}/${f}`;
    if (/^(?:audit|check(?!-gg)|verify-general)-.*\.mts$/.test(f) && !listed.includes(file) && (full || !SLOW.includes(file))) {
        const n = SPLIT[file];
        if (n) for (let i = 0; i < n; i++) jobs.push({ name: `${file} ${i + 1}／${n}`, cmd: `${TSX}${file} ${i} ${n}` });
        else jobs.push({ name: file, cmd: TSX + file });
    }
}
jobs.push({ name: '类型检查', cmd: 'node node_modules/typescript/bin/tsc --noEmit -p .' });

const todo = jobs.filter((j) => !only || only.test(j.name)), bad = [];
fs.mkdirSync(LOGS, { recursive: true });
const began = Date.now();
let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
    while (next < todo.length) {
        const { name, cmd } = todo[next++], log = `${LOGS}/${name.replace(/[:/ ／]/g, '_')}.log`, out = fs.openSync(log, 'w'), t = Date.now();
        const code = await new Promise((done) => {
            const p = spawn(cmd, { shell: true, stdio: ['ignore', out, out] });
            const timer = setTimeout(() => { if (process.platform === 'win32') spawn('taskkill', ['/T', '/F', '/PID', String(p.pid)]); else p.kill(); }, LIMIT_MS);
            p.on('exit', (c) => { clearTimeout(timer); done(c ?? '超时'); });
        });
        fs.closeSync(out);
        if (code !== 0) { bad.push(name); console.log(`✗ ${name}（${Math.round((Date.now() - t) / 1000)} 秒，退出 ${code}）→ ${log}`); }
    }
}));
console.log(`\n共 ${todo.length} 项，通过 ${todo.length - bad.length}，不过 ${bad.length}，用时 ${Math.round((Date.now() - began) / 1000)} 秒`);
process.exit(bad.length ? 1 : 0);
