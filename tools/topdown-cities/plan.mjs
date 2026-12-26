/** 一座城从头画到尾的顺序，以及「险要」的通用画法（两边山坡、前后两道关墙）。 */
import { rect, ring, blob, FACE, noise, sm } from './town.mjs';
const PI = Math.PI; const mul = (c, m) => c.map(v => v * m);
export const E = 0, S = PI / 2, W = PI, N = -PI / 2;

/** c：文化参数；o：这座城的城形与摆设，缺的用文化参数 */
export function std(T, c, o) {
    T.loop = o.loop ?? T.loop; T.setGates(o.gates ?? [S]); o.street?.(T);
    T.soil(o.soil ?? c.soil, { pave: o.pave ?? c.pave ?? null, wear: o.wear ?? 7, inner: o.inner ?? .95, wild: o.wild ?? 0 });
    if (o.exits !== false) T.exits(o.road ?? c.road ?? mul(c.soil, 1.06), o.exitLen ?? 17);
    if (o.moat) T.moat(...(Array.isArray(o.moat) ? o.moat : []));
    o.under?.(T); T.canals(o.canal);
    const walls = () => { if (o.wall !== null) T.walls({ wall: o.wall ?? c.wall, tower: o.tower === undefined ? c.tower : o.tower, gate: o.gate === undefined ? c.gate : o.gate, skip: o.skip }); };
    walls(); o.marks?.(T);
    if (o.fill !== null) for (const h of [].concat(o.house ?? c.house)) { const q = { ...(c.fill ?? {}), ...(o.fill ?? {}) }; T.fill(h, q); if (q.more !== 0) T.infill(h, q.more ?? [10, 22, 40, 60][T.rank], q.inset); }
    o.after?.(T);
    const t = o.trees === undefined ? c.trees : o.trees; if (t) for (const q of Array.isArray(t[0]?.[0]) || typeof t[0]?.[0] === 'object' ? t : [t]) T.trees(q[0], q[1], q[2] ?? 'round', q[3] ?? {});
}

/** 险要：山谷里一座关，谷口两头各一道关墙，墙两端都爬上两侧山坡。ax＝谷道走向（弧度）；
 * wet＝哪一侧临水（0 没有，-1、1 是 u 的正负）：那一侧不画石山，只有一道矮塬坡，墙沿水边连起来，河海照样露出来 */
export function pass(T, c, ax, wet = 0) {
    const p = c.pass ?? {}, w0 = p.half ?? 15, D = p.depth ?? 17, F = T.F, CA = Math.cos(ax), SA = Math.sin(ax), sd = T.seed, hill = p.hill ?? c.hill ?? [122, 122, 78], rock = p.rock ?? [150, 138, 114];
    const uv = (x, y) => [-x * SA + y * CA, x * CA + y * SA], at = (u, v) => [-u * SA + v * CA, u * CA + v * SA]; // u 横过山谷，v 顺着谷道
    const H = (x, y) => { const [u, v] = uv(x, y), a = Math.abs(u) + (noise(x / 5, y / 5, sd) - .5) * 4, r = a - w0; if (r <= 0) return 0; if (u * wet > 0) return Math.min(1.5, r * .5) * (1 - sm(r, 5, 9)) * (1 - sm(Math.abs(v), D, D + 9)); const f = 1 - sm(Math.hypot(u, v * .92) + (noise(x / 4, y / 4, sd + 8) - .5) * 9, 33, 52); return f <= 0 ? 0 : Math.min(12, r * .85 * (.7 + .6 * noise(x / 6, y / 6, sd + 2)) + (noise(x / 2.2, y / 2.2, sd + 3) - .5) * Math.min(2.4, r * .4)) * f ** 1.9; };
    // 谷底
    T.loop = [at(-w0 - 1, -D), at(w0 + 1, -D), at(w0 + 1, D), at(-w0 - 1, D)]; T.gates = [-1, 1].map(s => ({ p: at(0, s * D), n: [s * CA, s * SA], r: ax + PI / 2 }));
    T.street(at(0, -44), at(0, 44), 1.2); const soil = p.soil ?? c.soil;
    F.ground((x, y) => { const [u, v] = uv(x, y), n = noise(x / 5, y / 5, sd) * .6 + noise(x / 1.8, y / 1.8, sd + 1) * .4, e = Math.max(Math.abs(u) - w0 - 1, 0), a = (1 - sm(Math.abs(v) + n * 8, D + 3, D + 15)) * (u * wet > 0 ? 1 - sm(e + n * 4, 5, 11) : e > 3 ? 0 : 1) * .92; return a > 0 ? [soil[0] * (.82 + .3 * n), soil[1] * (.82 + .3 * n), soil[2] * (.82 + .3 * n), a] : null; });
    T.exits(c.road ?? mul(soil, 1.06), 22);
    // 山坡
    F.box(0, 0, 60, 60, 0, (x, y) => { const h = H(x, y); if (h <= .06) return null; const [u, v] = uv(x, y), n = noise(x * .9, y * .9, sd + 4), n2 = noise(x * .3, y * .3, sd + 5), k = Math.min(1, Math.max(0, (n - .52) * 5)), al = sm(h, .06, 2.6), m = .84 + .3 * n; return [h, (hill[0] * (1 - k) + rock[0] * k) * m, (hill[1] * (1 - k) + rock[1] * k) * m, (hill[2] * (1 - k) + rock[2] * k) * m, al]; }, { c: mul(rock, .92), p: 0 });
    F.lift = H;
    const wall = { t: 3.2, h: 5.4, c: [170, 150, 116], ...c.wall, ...p.wall }, tw = { s: 4.4, h: 7.4, shape: 'square', ...(c.tower ?? {}), c: wall.c, fc: wall.fc, ...p.tower }, gate = { w: 8.6, d: 5.6, h: 6.4, ...(c.gate ?? { c: wall.c }), ...p.gate }; if (wall.top === 'bank') { wall.top = 'cren'; }
    const lay = ((a, b) => b)(0, p.lay);
    if (p.big) { const [u, v, fn] = p.big; T.reserve(...at(u, v), 1, 1); fn(T, ...at(u, v), ax); }
    // 两道关墙：从左山梁到右山梁
    const far = p.far ?? 31, shore = w0 + 4, end = u => u * wet > 0 ? shore : far; // 临水一侧墙到水边为止
    for (const s of [-1, 1]) {
        const P = []; for (let i = -8; i <= 8; i++) { const u = i / 8 * end(i), bow = Math.max(0, Math.abs(u) - w0) * .22; P.push(at(u, s * (D - bow))); }
        for (let i = 0; i < 16; i++) T.wallSeg(P[i], P[i + 1], wall);
        for (const u of [-far, -far * .70, -w0 * .80, w0 * .80, far * .70, far].flatMap(q => q * wet <= 0 ? [q] : Math.abs(q) === far ? [Math.sign(q) * shore] : [])) { const q = at(u, s * (D - Math.max(0, Math.abs(u) - w0) * .22)); T.tower(...q, tw.s * (Math.abs(u) === end(u) ? 1.15 : 1), tw.h * .92 + .4, { ...tw, rot: ax }); }
    }
    // 山脊上把两道墙连起来
    if (p.ridge !== false) for (const s of [-1, 1]) { const e = end(s), wetSide = s * wet > 0, v = D - (e - w0) * .22, n = 5; for (let i = 0; i < n; i++) T.wallSeg(at(s * e, -v + 2 * v * i / n), at(s * e, -v + 2 * v * (i + 1) / n), wetSide ? wall : { ...wall, t: wall.t * .7, h: wall.h * .55 }); if (wetSide) T.tower(...at(s * e, 0), tw.s, tw.h, { ...tw, rot: ax }); }
    for (const g of T.gates) T.gatehouse(g, gate);
    p.marks?.(T, at, ax);
    T.street(at(-w0 * .55, -D), at(-w0 * .55, D), .3); T.street(at(w0 * .55, -D), at(w0 * .55, D), .3);
    T.fill(p.house ?? [].concat(c.house)[0], { rows: 1, inset: 2.6, gap: .7, back: .8, ...(p.fill ?? {}) });
    const t = c.trees && (Array.isArray(c.trees[0]) ? c.trees[0] : c.trees); if (t && p.trees !== 0) { const r = T.rnd; for (let i = 0; i < (p.trees ?? 26); i++) { const u = (w0 + 3 + r() * 20) * (r() < .5 ? -1 : 1), v = (r() - .5) * 64, [x, y] = at(u, v); if (u * wet > 0 || Math.hypot(u, v) > 36 || F.zAt(x, y) > H(x, y) + .3) continue; T.tree(x, y, 1.1 + r() * .6, t[1], t[2] ?? 'round'); } }
}
/** 小村子：战场的标记（主人 2026-12-26「放个小房子就行。比城寨还小」）。一条弯土路、几间当地民居、几棵树，没有墙 */
export function village(T, c) {
    const h0 = [].concat(T.early ? c.hut ?? c.house : c.stone?.roof ? c.stone : c.house)[0] ?? c.pass.house, k = Math.min(1.4, 9 / h0.w), h = { ...h0, w: h0.w * k, d: h0.d * k, h0: h0.h0 * 1.2, rh: h0.rh * 1.3 }, r = T.rnd, a = [.25, -.35, .9][T.v % 3] + (r() - .5) * .3, C = Math.cos(a), Q = Math.sin(a), at = (u, v) => [u * C - v * Q, u * Q + v * C];
    T.loop = blob(15, 12.5, 11, .16, r); T.path([at(-19, 2.5), at(-7, -.8), at(5, .9), at(19, -2)], .7);
    T.soil(c.soil, { wear: 5, inner: .96, wild: .16 }); const road = c.road ?? mul(c.soil, 1.06);
    T.F.ground((x, y) => { const d = T.streetD(x, y) + (noise(x / 2, y / 2, 3) - .5) * .8, q = (1 - sm(d, -.2, .8)) * (1 - sm(Math.hypot(x, y), 10, 19)) * .85; return q > 0 ? [...road, q] : null; });
    T.fill(h, { rows: 1, inset: -.6, gap: 2, back: 1.4, skip: .1, limit: 3 + T.v % 2 }); if (T.v === 2) T.infill(h, 1, -.6);
    const t = c.trees && (Array.isArray(c.trees[0]) ? c.trees[0] : c.trees); if (t) for (let i = 0, n = 0; i < 90 && n < 5; i++) { const q = r() * PI * 2, d = 10 + r() * 8, x = Math.cos(q) * d, y = Math.sin(q) * d * .86; if (T.streetD(x, y) < 1.4 || [[0, 0], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]].some(([p, z]) => T.F.zAt(x + p, y + z) > .05)) continue; T.tree(x, y, 1.1 + r() * .6, t[1], t[2] ?? 'round'); n++; }
}
export { rect, ring, blob };

// ── 写文化参数时常用的小工具 ──
export const TILE = [112, 112, 108], THATCH = [160, 130, 80], REDT = [168, 92, 62], ORANGE = [192, 112, 70], SLATE = [92, 108, 122], MUD = [200, 170, 122], WOOD = [126, 98, 68], WHITE = [230, 224, 210];
/** 民居：类型、面宽、进深、屋顶色表、墙色、檐高、屋面高、立面花样 */
export const H = (k, w, d, roof, wall, h0 = 2, rh = 1.4, p) => ({ k, w, d, roof: Array.isArray(roof[0]) ? roof : [[roof, 1]], wall, h0, rh, ...(p === undefined ? {} : { p }) });
/** 城里再套一圈墙 */
export function inner(T, loop, o, angles) { const g = angles.map(a => T.gateAt(a, loop)).filter(Boolean); const cx = loop.reduce((s, p) => s + p[0], 0) / loop.length, cy = loop.reduce((s, p) => s + p[1], 0) / loop.length; if (o.center !== false && (Math.abs(cx) > 1 || Math.abs(cy) > 1)) { const L0 = loop.map(([x, y]) => [x - cx, y - cy]); g.length = 0; for (const a of angles) { const q = T.gateAt(a, L0); if (q) g.push({ ...q, p: [q.p[0] + cx, q.p[1] + cy] }); } } T.walls(o, loop, g); return g; }
export const R = (T, a, b) => a + (b - a) * T.rnd();
export const fillIn = (T, loop, col, a = .95) => { const xs = loop.map(p => p[0]), ys = loop.map(p => p[1]); T.F.ground((x, y) => { let s = false; for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) if ((loop[i][1] > y) !== (loop[j][1] > y) && x < (loop[j][0] - loop[i][0]) * (y - loop[i][1]) / (loop[j][1] - loop[i][1]) + loop[i][0]) s = !s; const m = .92 + .14 * noise(x, y, 4); return s ? [col[0] * m, col[1] * m, col[2] * m, a] : null; }, (Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, (Math.max(...xs) - Math.min(...xs)) / 2 + 1, (Math.max(...ys) - Math.min(...ys)) / 2 + 1); };
/** 池塘、湖：中心、半径、不规则程度；占地并留白 */
export function pond(T, x, y, rx, ry, col = [70, 112, 112], irr = .22) { T.reserve(x, y, rx + .6, ry + .6); T.F.ground((X, Y) => { const u = (X - x) / rx, v = (Y - y) / ry, d = Math.hypot(u, v) + (noise(X / 3 + x, Y / 3 + y, 12) - .5) * irr * 2; if (d > 1) return null; return d > .90 ? [col[0] + 46, col[1] + 32, col[2] - 10, .9] : [col[0], col[1], col[2], .95]; }, x, y, rx * 1.3, ry * 1.3); }
/** 菜地、果园小块 */
export function plot(T, x, y, w, d, rot, col = [112, 122, 62], strip = 1.2) { T.reserve(x, y, w / 2, d / 2, rot); const C = Math.cos(rot), Q = Math.sin(rot); T.F.ground((X, Y) => { const u = (X - x) * C + (Y - y) * Q, v = -(X - x) * Q + (Y - y) * C; if (Math.abs(u) > w / 2 || Math.abs(v) > d / 2) return null; const m = ((v / strip % 1) + 1) % 1 < .4 ? .82 : 1.05; return [col[0] * m, col[1] * m, col[2] * m, .9]; }, x, y, (w + d) / 2, (w + d) / 2); }
