/**
 * 一键开晋级赛直播版（双击「直播晋级赛.bat」）：
 *   1. 源码有改动就重新打包，没改动直接用上次的；打包失败就用上一次成功的那份，不耽误开播。
 *   2. 拉起网页服务和 YouTube 弹幕服务，谁崩了 1 秒内重启。页面不带 Vite，服务重启也不会刷新。
 *   3. 不跑自动备份和自动部署：部署要上传几个 GB，会和推流抢上行带宽。
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { reconcileAndReport } from '../lib/portrait_adjust_ledger.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const PUBLIC = path.join(ROOT, 'public');
const LOCAL = path.join(ROOT, '.local');
const BUILD = path.join(LOCAL, 'live-build');
const NEXT = path.join(LOCAL, 'live-build-next');
const STAMP = 'live-stamp.txt';
const LOG = path.join(LOCAL, 'live-server.log');
const SITE = 'http://localhost:5173';
const HOME = `${SITE}/?quickbattle=1`;
/** 进打包结果的全部来源；public 其余素材直接从磁盘发，不进包 */
const SOURCES = ['src', 'index.html', 'style.css', 'vite.config.ts', 'package.json', 'public/assets', 'public/bgm', '剧本模式/01_事件与故事', 'scratch/ethnic_homeland_audit.json',
    'scratch/regime_capital_audit.json', 'scratch/family_state_audit.json', 'scratch/county_seat_audit.json'];

const say = (text) => console.log(`[直播版] ${text}`);
function log(text) {
    say(text);
    try { fs.mkdirSync(LOCAL, { recursive: true }); fs.appendFileSync(LOG, `${new Date().toLocaleString()} ${text}\n`); } catch { /* 日志写不了不影响直播 */ }
}

function sourceStamp() {
    const hash = createHash('sha1');
    const visit = (rel) => {
        const stat = fs.statSync(path.join(ROOT, rel), { throwIfNoEntry: false });
        if (!stat) return;
        if (!stat.isDirectory()) { hash.update(`${rel}|${stat.size}|${stat.mtimeMs}\n`); return; }
        for (const name of fs.readdirSync(path.join(ROOT, rel)).sort()) if (name !== 'portrait_adjust_backups') visit(`${rel}/${name}`);
    };
    SOURCES.forEach(visit);
    return hash.digest('hex');
}

async function buildIfNeeded() {
    reconcileAndReport(ROOT);   // 打包前按账本核对立绘手调，直播画面不带走样的立绘
    const stamp = sourceStamp();
    const built = path.join(BUILD, STAMP);
    if (fs.existsSync(built) && fs.readFileSync(built, 'utf8') === stamp) { say('程序没有改动，直接用上次打包好的。'); return; }
    say('正在打包最新的程序，请稍等……');
    const t0 = Date.now();
    try {
        const { build } = await import('vite');
        await build({ root: ROOT, mode: 'live', logLevel: 'error', build: { outDir: NEXT, emptyOutDir: true, copyPublicDir: false, reportCompressedSize: false } });
        fs.writeFileSync(path.join(NEXT, STAMP), stamp);
        fs.rmSync(BUILD, { recursive: true, force: true });
        fs.renameSync(NEXT, BUILD);
        say(`打包完成，用了 ${Math.round((Date.now() - t0) / 1000)} 秒。`);
    } catch (error) {
        log(`打包失败：${error?.message || error}`);
        if (!fs.existsSync(path.join(BUILD, 'index.html'))) throw new Error('还没有可用的旧版本，这次开不了。把上面这段发给 CC。');
        log('先用上一次打包成功的版本开播，最新改动这次不会出现。');
    }
}

async function get(url) {
    try {
        const r = await fetch(url, { signal: AbortSignal.timeout(2000), redirect: 'manual' });
        return { status: r.status, text: await r.text() };
    } catch { return null; }
}

let closing = false;
const children = new Set();
/** 拉起一个服务，退出就重启；ready 先返回 true 表示已有别处在跑，这次不用自己开 */
async function keepAlive(name, args, ready) {
    while (!closing) {
        if (ready && await ready()) { await new Promise((r) => setTimeout(r, 3000)); continue; }
        const child = spawn(process.execPath, args, { cwd: ROOT, stdio: ['inherit', 'inherit', 'inherit', 'ipc'] });
        children.add(child);
        const code = await new Promise((resolve) => { child.once('exit', resolve); child.once('error', resolve); });
        children.delete(child);
        if (closing) return;
        log(`${name}退出（代码 ${code}），马上重启。`);
        await new Promise((r) => setTimeout(r, 500));
    }
}
function shutdown() {
    closing = true;
    for (const child of children) child.kill();
    process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// 固定开 Edge：晋级赛进度和音量存在 Edge 里，解说的云健也只有 Edge 能连上
const openBrowser = () => {
    if (!process.argv.includes('--no-open')) spawn('cmd', ['/c', 'start', '', 'msedge', HOME], { stdio: 'ignore', windowsHide: true });
};

const health = await get(`${SITE}/__live-health`);
if (health?.text === 'mapwar-live') {
    say('直播版已经开着了，直接打开网页。');
    openBrowser();
} else if (health) {
    say('开发版（MAPWAR 启动）正开着，占用了 5173。请先关掉那个黑窗口，再双击直播晋级赛。');
    process.exitCode = 1;
} else {
    try {
        await buildIfNeeded();
        void keepAlive('网页服务', [path.join(HERE, 'serve.mjs'), BUILD, PUBLIC]);
        void keepAlive('弹幕服务', [path.join(ROOT, 'tools/youtube-live/server.mjs')], async () => (await get('http://127.0.0.1:8787/health'))?.status === 200);
        for (let i = 0; i < 50 && (await get(`${SITE}/__live-health`))?.text !== 'mapwar-live'; i++) await new Promise((r) => setTimeout(r, 200));
        openBrowser();
        say('可以开播了。这个黑窗口直播时不要关，关掉就停。');
    } catch (error) {
        say(String(error?.message || error));
        process.exitCode = 1;
    }
}
