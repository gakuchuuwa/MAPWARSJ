/**
 * 批量出码头图：读 ports.json，写 public/SUCAI_CITY/port/{名}.webp（每个地图像素 3 点）。
 * 用法：npm run port:paint（只补缺的）；npm run port:paint -- --all 全部重画；后面带名字前缀则只重画这些。
 */
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { drawPort } from './harbor.mjs';
const OUT = new URL('../../public/SUCAI_CITY/port/', import.meta.url), file = n => fileURLToPath(new URL(`${n}.webp`, OUT));
if (!isMainThread) {
    sharp.concurrency(1);
    parentPort.on('message', async job => {
        try { const r = drawPort(job); await sharp(r.data, { raw: { width: r.w, height: r.h, channels: 4 } }).resize(Math.round(r.w * .75), Math.round(r.h * .75)).webp({ quality: 84, alphaQuality: 88, effort: 5 }).toFile(file(job.name)); parentPort.postMessage({ name: job.name }); }
        catch (e) { parentPort.postMessage({ name: job.name, err: String(e.stack) }); }
    });
} else {
    const args = process.argv.slice(2), all = args.includes('--all'), pre = args.filter(a => a !== '--all'); mkdirSync(OUT, { recursive: true });
    const jobs = JSON.parse(readFileSync(new URL('ports.json', import.meta.url), 'utf8')).filter(j => pre.length ? pre.some(p => j.name.startsWith(p)) : all || !existsSync(file(j.name)));
    let next = 0, bad = 0; const t0 = Date.now();
    await Promise.all(Array.from({ length: Math.min(6, jobs.length) }, () => new Promise(done => {
        const w = new Worker(new URL(import.meta.url)), go = () => { if (next < jobs.length) w.postMessage(jobs[next++]); else { w.terminate(); done(); } };
        w.on('message', m => { if (m.err) { bad++; console.log(m.name, m.err); } go(); }); go();
    })));
    const files = readdirSync(OUT), mb = files.reduce((s, f) => s + statSync(new URL(f, OUT)).size, 0) / 1048576;
    console.log(`画了 ${jobs.length} 张码头，出错 ${bad}，用时 ${((Date.now() - t0) / 1000).toFixed(0)} 秒；目录共 ${files.length} 个文件 ${mb.toFixed(1)} MB`);
}
