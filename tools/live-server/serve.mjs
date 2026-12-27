/**
 * 晋级赛直播版的网页服务：发打包好的程序和 public 里的素材，把 /live-api 转给弹幕服务，并接 F2 立绘校正的读写。
 * 不带 Vite、不监听文件、不会让页面刷新；由 start.mjs 拉起，崩了自动重启。
 * 用法：node serve.mjs <打包目录> <public 目录>
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream';
import { fileURLToPath } from 'node:url';

// 与开发版同一个地址：浏览器按「地址＋端口」存晋级赛进度和音量，换端口就全没了
export const PORT = 5173;
export const HOME = '/?quickbattle=1';
const LIVE_API = { host: '127.0.0.1', port: 8787 };
const ROOTS = process.argv.slice(2, 4).map((dir) => path.resolve(dir));
const PROJECT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const TYPES = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
    '.geojson': 'application/geo+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
    '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
    '.ttf': 'font/ttf', '.otf': 'font/otf', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.mp4': 'video/mp4',
    '.wasm': 'application/wasm',
};

function proxyLiveApi(req, res) {
    const up = http.request({ ...LIVE_API, method: req.method, path: req.url.replace(/^\/live-api/, '') || '/', headers: req.headers }, (r) => {
        res.writeHead(r.statusCode || 502, r.headers);
        pipeline(r, res, () => { /* 任一头断开都由 pipeline 收尾 */ });
    });
    up.on('error', () => {
        if (!res.headersSent) res.writeHead(502, { 'cache-control': 'no-store' });
        res.end();
    });
    // 页面关掉要立刻断开上游，否则弹幕服务会一直认为旧页面还在记账，新页面接不上
    res.on('close', () => up.destroy());
    req.pipe(up);
}

/** F2 立绘校正：与开发版共用 tools/portrait-api.ts，第一次用到才加载；加载失败只影响 F2，不影响直播 */
let portraitApi = null;
async function servePortraitApi(pathname, req, res) {
    portraitApi ??= import('../portrait-api.ts').then((m) => m.createPortraitApi(PROJECT));
    let api;
    try { api = await portraitApi; } catch (error) { portraitApi = null; throw error; }
    const run = Object.hasOwn(api, pathname) ? api[pathname] : null;
    // 会改文件的请求只认本页发来的，别的网站借浏览器发来的不收
    const origin = req.headers.origin;
    if (!run || (req.method !== 'GET' && origin && origin !== `http://${req.headers.host}`)) { res.writeHead(run ? 403 : 404); res.end(); return; }
    res.setHeader('cache-control', 'no-store');
    run(req, res);
}

/** 军团战绩：每场一行，只往后加。读走下面 GET 同名文件，与开发版同一个地址 */
const RECORDS = path.join(PROJECT, '.local/battle-records.jsonl');
async function saveRecords(req, res) {
    const origin = req.headers.origin;
    if (req.method !== 'POST' || (origin && origin !== `http://${req.headers.host}`)) { res.writeHead(req.method === 'POST' ? 403 : 405); res.end(); return; }
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
        if ((size += chunk.length) > 8e6) { res.writeHead(413); res.end(); return; }
        chunks.push(chunk);
    }
    let list;
    try { list = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { list = null; }
    if (!Array.isArray(list) || !list.length || list.some((r) => !r?.id || !Array.isArray(r.pairs))) { res.writeHead(400); res.end(); return; }
    await fs.promises.mkdir(path.dirname(RECORDS), { recursive: true });
    await fs.promises.appendFile(RECORDS, list.map((r) => `${JSON.stringify(r)}\n`).join(''));
    res.writeHead(200, { 'cache-control': 'no-store' });
    res.end('saved');
}

/** 先找打包目录，再找 public；越出目录或不是文件都算没有 */
async function findFile(pathname) {
    for (const root of ROOTS) {
        const file = path.join(root, pathname);
        if (!file.startsWith(root + path.sep)) continue;
        const stat = await fs.promises.stat(file).catch(() => null);
        if (stat?.isFile()) return { file, stat };
    }
    return null;
}

async function handle(req, res) {
    if (!LOOPBACK.has(req.socket.remoteAddress || '')) { res.writeHead(403); res.end(); return; }
    const url = new URL(req.url || '/', 'http://localhost');
    if (url.pathname.startsWith('/live-api/')) { proxyLiveApi(req, res); return; }
    if (url.pathname === '/__live-health') { res.writeHead(200, { 'cache-control': 'no-store' }); res.end('mapwar-live'); return; }
    if (url.pathname === '/api/battle-records') { await saveRecords(req, res); return; }
    if (url.pathname === '/.local/battle-records.jsonl') {
        const text = await fs.promises.readFile(RECORDS).catch(() => '');
        res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }); res.end(text); return;
    }
    if (url.pathname.startsWith('/api/')) { await servePortraitApi(url.pathname, req, res); return; }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(404); res.end(); return; }
    if ((url.pathname === '/' && !url.search) || url.pathname === '/quick-battle.html') {
        res.writeHead(302, { location: HOME, 'cache-control': 'no-store' }); res.end(); return;
    }
    let pathname;
    try { pathname = decodeURIComponent(url.pathname); } catch { res.writeHead(400); res.end(); return; }
    const found = await findFile(pathname === '/' ? '/index.html' : pathname);
    if (!found) { res.writeHead(404, { 'cache-control': 'no-store' }); res.end(); return; }

    const { file, stat } = found;
    const ext = path.extname(file).toLowerCase();
    const etag = `W/"${stat.size}-${stat.mtimeMs}"`;
    const headers = { etag, 'cache-control': ext === '.html' ? 'no-store' : 'no-cache', 'accept-ranges': 'bytes' };
    if (TYPES[ext]) headers['content-type'] = TYPES[ext];
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); res.end(); return; }

    let start = 0, end = stat.size - 1, status = 200;
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range && (range[1] || range[2])) {
        if (range[1]) { start = Number(range[1]); if (range[2]) end = Math.min(end, Number(range[2])); }
        else start = Math.max(0, stat.size - Number(range[2]));
        if (start > end) { res.writeHead(416, { 'content-range': `bytes */${stat.size}` }); res.end(); return; }
        status = 206;
        headers['content-range'] = `bytes ${start}-${end}/${stat.size}`;
    }
    headers['content-length'] = Math.max(0, end - start + 1);
    res.writeHead(status, headers);
    if (req.method === 'HEAD' || stat.size === 0) { res.end(); return; }
    pipeline(fs.createReadStream(file, { start, end }), res, () => { /* 浏览器中途取消是常事 */ });
}

const server = http.createServer((req, res) => {
    handle(req, res).catch((error) => {
        console.error('[直播版] 请求出错：', req.url, error);
        if (!res.headersSent) res.writeHead(500);
        res.end();
    });
});
server.keepAliveTimeout = 65_000;
// start.mjs 没了就跟着退，不留一个占着 5173 的旧版本
process.on('disconnect', () => process.exit(0));
server.on('error', (error) => { console.error('[直播版] 网页服务起不来：', error.message); process.exit(1); });
// 与 Vite 一样占住双栈地址：直播时再开开发版，Vite 会自动让到 5174；别的电脑来访由 LOOPBACK 挡掉
server.listen(Number(process.env.MAPWAR_LIVE_PORT) || PORT, '::', () => console.log(`[直播版] 网页服务已启动：http://localhost:${PORT}${HOME}`));
