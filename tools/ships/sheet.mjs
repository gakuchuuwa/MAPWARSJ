// 图鉴：船型谱（132 种船）与舰队谱（250 支军团，每支四种船）。
//   node tools/ships/sheet.mjs types <页 0～3> <输出.jpg>      船型谱，按最早用到它的时代分页
//   node tools/ships/sheet.mjs fleets <a|f|c|i> <输出.jpg>     舰队谱，按时代分页
import sharp from 'sharp'; import { SHIPS, WAY } from '../../src/naval/ships/types.mjs'; import { FLEETS, liveryOf } from '../../src/naval/ships/fleets.mjs'; import { buildShip } from '../../src/naval/ships/build.mjs'; import { render, makeSea, YK } from './raster.mjs'; import { Mesh, mix } from '../../src/naval/ships/mesh.mjs';
const AGE = { a: '古典时代', f: '封建时代', c: '城堡时代', i: '帝国时代' }, FT = 'Microsoft YaHei', esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'), yr = y => y < 0 ? '前' + -y : '' + y;
const ROT = .30, WIND = .75;
/** 一条船的小图：带透明底，连影子 */
async function chip(id, legion, w, h, px) {
    const s = SHIPS[id], ly = legion ? liveryOf(legion) : undefined, sh = buildShip({ id, ...s }, { ...(ly ?? {}), side: ly?.liv.TRIM, wind: WIND - ROT, seed: id, phase: 1 }), m = new Mesh().add(sh, { rot: ROT });
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < m.v.length; i += 12) { if (m.v[i + 2] < 0) continue; const x = m.v[i], y = m.v[i + 1] * YK - m.v[i + 2] * .70; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const sc = Math.min(px ?? 1e9, (w - 14) / (x1 - x0), (h - 12) / (y1 - y0)), r = render(m, { w, h, scale: sc, cx: (x0 + x1) / 2, cy: 0, lift: -(y0 + y1) / 2 * sc, ss: 2, shadow: 900 }, { layer: true, old: .8, gain: 1.16, outline: .22 });
    for (let j = 0, o = 3; j < h; j++) for (let i = 0; i < w; i++, o += 4) if (r.data[o] < 90) r.data[o] *= Math.min(1, Math.min(i, j, w - 1 - i, h - 1 - j) / 26); // 影子到小图边上淡掉，不留方块
    return sharp(r.data, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}
/** 海面底图 */
function sea(W, H, sc = 9) { const s = makeSea({ deep: [30, 66, 88], light: [58, 112, 132], chop: .55, wind: 1.1 }), b = Buffer.alloc(W * H * 3); for (let j = 0, o = 0; j < H; j++) for (let i = 0; i < W; i++, o += 3) { const c = s.c(i / sc, j / sc / YK); b[o] = c[0]; b[o + 1] = c[1]; b[o + 2] = c[2]; } return b; }
async function page(W, H, title, sub, comps, svg, file) {
    const head = `<rect width="${W}" height="96" fill="rgba(14,16,20,.72)"/><text x="36" y="64" font-family="${FT}" font-weight="700" font-size="46" fill="#fff4d2">${esc(title)}</text><text x="${W - 36}" y="60" text-anchor="end" font-family="${FT}" font-size="26" fill="#d9d2bd">${esc(sub)}</text>`;
    await sharp(sea(W, H), { raw: { width: W, height: H, channels: 3 } }).composite([...comps, { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${head}${svg.join('')}</svg>`), left: 0, top: 0 }]).jpeg({ quality: 90 }).toFile(file);
}
const T = (x, y, s, size, fill = '#fff4d2', w = 400, a = 'start') => `<text x="${x}" y="${y}" font-family="${FT}" font-weight="${w}" font-size="${size}" fill="${fill}" text-anchor="${a}" style="paint-order:stroke;stroke:rgba(10,14,18,.75);stroke-width:4;stroke-linejoin:round">${esc(s)}</text>`;
const [kind, key, file] = process.argv.slice(2), t0 = performance.now();
if (kind === 'types') {
    const first = {}, user = {}; for (const [n, f] of Object.entries(FLEETS)) for (const r of ['flag', 'main', 'front', 'back']) { const k = f[r], o = 'afci'.indexOf(f.age); if (first[k] === undefined || o < first[k]) first[k] = o; (user[k] ??= []).push([n, r]); }
    const pg = +key, ids = Object.keys(SHIPS).filter(k => first[k] === pg).sort((a, b) => SHIPS[a].y[0] - SHIPS[b].y[0]), C = 6, cw = 600, ch = 372, W = C * cw, H = 96 + Math.ceil(ids.length / C) * ch, comps = [], svg = [];
    for (const [i, k] of ids.entries()) { const x = i % C * cw, y = 96 + Math.floor(i / C) * ch, s = SHIPS[k], u = user[k].find(q => 'afci'[pg] === FLEETS[q[0]].age && q[1] === 'main') ?? user[k].find(q => 'afci'[pg] === FLEETS[q[0]].age); comps.push({ input: await chip(k, u[0], cw - 20, 268, 11.5), left: x + 10, top: y + 6 }); svg.push(`<rect x="${x + .5}" y="${y + .5}" width="${cw}" height="${ch}" fill="none" stroke="rgba(230,220,190,.20)"/><rect x="${x}" y="${y + 282}" width="${cw}" height="90" fill="rgba(12,16,22,.55)"/>`, T(x + 20, y + 320, s.n, 31, '#fff4d2', 700), T(x + cw - 20, y + 318, `${yr(s.y[0])}～${yr(s.y[1])} 年`, 23, '#cfe0ea', 400, 'end'), T(x + 20, y + 356, `长 ${s.L} 米`, 23, '#d9d2bd'), T(x + cw - 20, y + 356, s.w.map(w => WAY[w]).join('、'), 23, '#ffcfae', 400, 'end')); }
    await page(W, H, `船型谱 · ${AGE['afci'[pg]]}起用`, `${ids.length} 种 · 全部按真实长短同一比例画，最长的几种略缩`, comps, svg, file); console.log('船型', pg, ids.length, '种');
} else {
    const L = Object.entries(FLEETS).filter(([, f]) => f.age === key), C = 5, cw = 768, ch = 214, W = C * cw, H = 96 + Math.ceil(L.length / C) * ch, comps = [], svg = [], memo = new Map();
    for (const [i, [n, f]] of L.entries()) { const x = i % C * cw, y = 96 + Math.floor(i / C) * ch, w = [230, 178, 166, 166]; let u = x + 12; svg.push(`<rect x="${x + .5}" y="${y + .5}" width="${cw}" height="${ch}" fill="none" stroke="rgba(230,220,190,.24)"/>`, T(x + 16, y + 34, n, 26, '#fff4d2', 700));
        for (const [j, r] of ['flag', 'main', 'front', 'back'].entries()) { const id = f[r], mk = `${n}|${id}|${w[j]}`, b = memo.get(mk) ?? await chip(id, n, w[j], 132, 6.2); memo.set(mk, b); comps.push({ input: b, left: u, top: y + 44 }); svg.push(T(u + w[j] / 2, y + 200, SHIPS[id].n, 19, ['#ffe08a', '#e8e2d0', '#e8e2d0', '#e8e2d0'][j], 400, 'middle')); u += w[j] + 1; } }
    await page(W, H, `舰队谱 · ${AGE[key]}`, `${L.length} 支军团 · 每支从左到右：旗舰、主力、前锋、后队 · 最长的船略缩`, comps, svg, file); console.log('舰队', key, L.length, '支');
}
console.log(((performance.now() - t0) / 1000).toFixed(1), '秒');
