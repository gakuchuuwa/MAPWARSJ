/** 自查用总览图：node sheet.mjs 输出.jpg 列数 比例 文化:城级[:变体[:e]] … */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import sharp from 'sharp';
import { drawCity } from './cultures.mjs';
if (!isMainThread) { parentPort.on('message', async m => { const t = Date.now(); try { const r = drawCity(m.job); parentPort.postMessage({ i: m.i, w: r.w, h: r.h, ground: r.ground, build: r.build, ms: Date.now() - t }); } catch (e) { parentPort.postMessage({ i: m.i, err: String(e.stack) }); } }); }
else {
    const [out, cols, scale, ...jobs] = process.argv.slice(2), S = +scale, C = +cols, cell = 176, px = Math.round(cell * S), SHORT = { b: 'big_city', m: 'medium_city', s: 'small_city', c: 'stockade', p: 'pass' };
    const list = jobs.map(j => { const [culture, t, v = 0, e] = j.split(':'); return { culture, type: SHORT[t], v: +v, axis: +v, early: e === 'e', label: j }; }), res = [];
    await new Promise(done => { let next = 0, left = list.length; for (let k = 0; k < Math.min(8, list.length); k++) { const w = new Worker(new URL(import.meta.url)); const go = () => { if (next < list.length) { const i = next++; w.postMessage({ i, job: list[i] }); } else w.terminate(); }; w.on('message', m => { res[m.i] = m; if (m.err) console.log(list[m.i].label, m.err); if (!--left) done(); go(); }); go(); } });
    const rows = Math.ceil(list.length / C), comp = [], bgs = { green: [128, 134, 84], tan: [178, 158, 116] };
    for (let i = 0; i < list.length; i++) { const m = res[i], x = (i % C) * px, y = (i / C | 0) * px; if (!m || m.err) continue; const W = Math.round(m.w / 4 * S), H = Math.round(m.h / 4 * S); for (const L of ['ground', 'build']) comp.push({ input: await sharp(Buffer.from(m[L]), { raw: { width: m.w, height: m.h, channels: 4 } }).resize(W, H).png().toBuffer(), left: x + ((px - W) >> 1), top: y + ((px - H) >> 1) }); comp.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="20"><text x="4" y="14" font-size="13" font-family="Arial" fill="#fff" stroke="#000" stroke-width="2.4" paint-order="stroke">${list[i].label} ${m.ms}ms</text></svg>`), left: x, top: y }); }
    const w = C * px, h = rows * px, bg = Buffer.alloc(w * h * 3); const { noise } = await import('./field.mjs'); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = noise(x / 46 / S, y / 46 / S, 1) * .6 + noise(x / 9 / S, y / 9 / S, 2) * .4, k = noise(x / 160 / S, y / 160 / S, 9), o = (y * w + x) * 3, m = .84 + .3 * n; for (let q = 0; q < 3; q++) bg[o + q] = (bgs.green[q] * (1 - k) + bgs.tan[q] * k) * m; }
    await sharp(bg, { raw: { width: w, height: h, channels: 3 } }).composite(comp).jpeg({ quality: 90 }).toFile(out); console.log(out, w, h);
}
