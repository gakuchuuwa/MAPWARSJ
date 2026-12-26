/**
 * 批量出图：读 jobs.json，写 public/SUCAI_CITY/{名}_g.webp（地面层，每个地图像素 3 点）与 {名}_b.webp（建筑层，4 点）。
 * 攻城、军团停驻时据点放大 2.3～3.4 倍，点数再少就糊。
 * 用法：node tools/topdown-cities/bake.mjs [--all] [名字前缀 …]
 *   不带 --all 只补缺的；带前缀只画这些（总是重画）。改了画法后用 --all 全部重画。
 */
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import sharp from 'sharp';
import { drawCity } from './cultures.mjs';
const OUT = new URL('../../public/SUCAI_CITY/', import.meta.url);
if (!isMainThread) {
    sharp.concurrency(1);
    parentPort.on('message', async job => {
        try {
            const r = drawCity(job), raw = { raw: { width: r.w, height: r.h, channels: 4 } }, file = l => decodeURIComponent(new URL(`${job.name}_${l}.webp`, OUT).pathname).replace(/^\/([A-Za-z]:)/, '$1');
            if (job.type === 'village') { await sharp(r.ground, raw).composite([{ input: r.build, ...raw }]).webp({ quality: 82, alphaQuality: 88, effort: 5 }).toFile(file('b')); parentPort.postMessage({ name: job.name }); return; } // 小村子两层合成一张
            const buildings = sharp(r.build, raw);
            if (r.eaves) buildings.composite(r.eaves); // 多层塔檐按楼层投影，仍只交付一张建筑层
            await buildings.webp({ quality: 82, alphaQuality: 88, effort: 5 }).toFile(file('b'));
            await sharp(r.ground, raw).resize(Math.round(r.w * .75), Math.round(r.h * .75)).webp({ quality: 78, alphaQuality: 80, effort: 5 }).toFile(file('g'));
            parentPort.postMessage({ name: job.name });
        } catch (e) { parentPort.postMessage({ name: job.name, err: String(e.stack) }); }
    });
} else {
    const args = process.argv.slice(2), all = args.includes('--all'), pre = args.filter(a => a !== '--all'); mkdirSync(OUT, { recursive: true });
    const jobs = JSON.parse(readFileSync(new URL('jobs.json', import.meta.url), 'utf8')).filter(j => pre.length ? pre.some(p => j.name.startsWith(p)) : all || !existsSync(new URL(`${j.name}_b.webp`, OUT)) || j.type !== 'village' && !existsSync(new URL(`${j.name}_g.webp`, OUT)));
    let next = 0, bad = 0; const t0 = Date.now();
    await Promise.all(Array.from({ length: Math.min(6, jobs.length) }, () => new Promise(done => {
        const w = new Worker(new URL(import.meta.url)), go = () => { if (next < jobs.length) w.postMessage(jobs[next++]); else { w.terminate(); done(); } };
        w.on('message', m => { if (m.err) { bad++; console.log(m.name, m.err); } go(); }); go();
    })));
    const files = readdirSync(OUT), mb = files.reduce((s, f) => s + statSync(new URL(f, OUT)).size, 0) / 1048576;
    console.log(`画了 ${jobs.length} 座，出错 ${bad}，用时 ${((Date.now() - t0) / 1000).toFixed(0)} 秒；目录共 ${files.length} 个文件 ${mb.toFixed(1)} MB`);
}
