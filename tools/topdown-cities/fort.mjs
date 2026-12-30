/**
 * 堡垒要塞（险要的第二支）的通用画法。和关隘（plan.mjs 的 pass：两山夹一谷、前后两道关墙）分开：
 * 要塞是一座独立据守的堡：占一个山头或一块平地，整圈城防，里面一圈高过一圈，主楼最高；山上走盘山道，平地挖壕沟。
 * 光、颜色、画幅、山石画法都和关隘相同，各文化的形制在 fort-styles.mjs。
 */
import { noise, sm, blob, FACE } from './town.mjs';
import { sdPoly, segDist } from './field.mjs';
const PI = Math.PI, mul = (c, m) => c.map(v => v * m);
const DIR = [[0, -1], [.71, -.71], [1, 0], [.71, .71], [0, 1], [-.71, .71], [-1, 0], [-.71, -.71]]; // 临水方向：北起顺时针

/** env：site 'h' 山上 | 'f' 平地；water 0 没有，1～8 临水方向（北起顺时针）。o：形制 */
export function fort(T, c, o, env) {
    const F = T.F, sd = T.seed, p = c.pass ?? {}, up = env.site === 'h', wet = env.water ? DIR[env.water - 1] : null;
    const hill = p.hill ?? c.hill ?? [122, 122, 78], rock = o.rock ?? p.rock ?? [150, 138, 114], soil = o.soil ?? c.soil, road = o.road ?? c.road ?? mul(soil, 1.06);
    const loop = T.loop = o.loop, base = up ? o.h ?? 9 : o.flatH ?? 0, slope = o.slope ?? 13, tiers = o.tiers ?? [], rings = o.rings ?? [];
    T.setGates(o.gates ?? [PI / 2]); o.street?.(T);
    // 上山的路：出门先直下，再折一个弯；平地就是一条直路
    const ways = T.gates.map(({ p: [x, y], n: [a, b] }, i) => { const s = (T.v + i) % 2 ? -1 : 1, at = (u, v) => [x + a * u - b * v * s, y + b * u + a * v * s]; return up ? [at(-1, 0), at(4, 0), at(7, 8), at(11, 9), at(15, 0), at(27, -3)] : [at(-1, 0), at(12, 0), at(24, 2 * s)]; });
    const wayD = (x, y) => { let d = 1e9; for (const P of ways) for (let i = 1; i < P.length; i++) d = Math.min(d, segDist(x, y, P[i - 1], P[i])); return d; };
    const steep = (x, y) => { if (!wet) return slope; const k = (x * wet[0] + y * wet[1]) / (Math.hypot(x, y) || 1); return slope + (4 - slope) * sm(k, .35, .8); };
    // 地形高度先算成一张表，后面的墙、塔、屋都垫在上面
    const HM = new Float32Array(F.n), D = new Float32Array(F.n), tierD = tiers.map(() => new Float32Array(F.n));
    for (let j = 0; j < F.h; j++) for (let i = 0; i < F.w; i++) {
        const x = (i + .5) / 8 - F.W / 2, y = (j + .5) / 8 + F.top, q = j * F.w + i, d = D[q] = sdPoly(x, y, loop); let z = 0;
        if (base) { const w = steep(x, y), e = d - 2.6 + (noise(x / 5, y / 5, sd + 2) - .5) * Math.min(6, Math.max(0, d - 2.6)); z = e <= 0 ? base : e >= w ? 0 : base * (1 - e / w) ** 1.25 * (.72 + .56 * noise(x / 3.2, y / 3.2, sd + 3) * Math.min(1, e / 2) + .28 * (1 - Math.min(1, e / 2))); }
        if (o.bowl && d < 3) z += o.bowl * sm(d, -10, -1); // 抱谷：四周山脊高、中间低
        for (const [k, h, w = 1.9] of rings) if (Math.abs(d - k) < w && !(wayD(x, y) < 1.7)) z += h * (1 - Math.abs(d - k) / w) ** .8;
        tiers.forEach((t, m) => { const e = tierD[m][q] = sdPoly(x, y, t.loop); z += t.rise * (1 - sm(e, 1.9, 3.1)); });
        HM[q] = z;
    }
    const at = (A, x, y) => { const q = F.ix(x, y); return q < 0 ? 0 : A[q]; }, H = (x, y) => at(HM, x, y);
    // 地面：堡里的土、门外的路、壕沟
    F.ground((x, y) => { const d = at(D, x, y), n = noise(x / 5, y / 5, sd) * .6 + noise(x / 1.8, y / 1.8, sd + 1) * .4, e = up ? d - steep(x, y) + 3 : d, k = wet && x * wet[0] + y * wet[1] > 12 ? 3 : 6, a = e < 0 ? .95 : (1 - sm(e + n * 4, 1, k)) * .7, m = .82 + .3 * n; return a > 0 ? [soil[0] * m, soil[1] * m, soil[2] * m, a] : null; });
    const roadA = (x, y, w) => (1 - sm(wayD(x, y) + (noise(x / 2, y / 2, 3) - .5) * .8, w, w + .9)) * (1 - sm(at(D, x, y), 17, 27));
    F.ground((x, y) => { const a = roadA(x, y, .8) * .85; return a > 0 ? [...road, a] : null; });
    if (!up && o.moat !== null) for (const m of Array.isArray(o.moat?.[0]) ? o.moat : [o.moat ?? [3, 2.4, 'dry']]) T.moat(m[0], m[1], m[2] === 'dry' ? mul(soil, .62) : [64, 102, 106]);
    // 山体与台地。堡里露土，墙外是草坡和石头
    const paint = (x, y) => { const d = at(D, x, y), n = noise(x * .9, y * .9, sd + 4), m = .84 + .3 * n; if (d < 1.6 && !o.wildTop) { const s = T.streetD(x, y) < 0 ? road : soil; return mul(s, .84 + .26 * noise(x / 2, y / 2, sd)); } const k = Math.min(1, Math.max(0, (n - (o.crag ?? .48)) * 5)), g = hill.map((v, i) => (v * (1 - k) + rock[i] * k) * m), r = roadA(x, y, .7); return g.map((v, i) => v * (1 - r) + road[i] * r); };
    F.box(0, 0, 68, 80, 0, (x, y) => { const z = H(x, y); return z <= .06 ? null : [z, ...paint(x, y), sm(z, .06, base ? 2.2 : .5)]; }, { c: mul(rock, .92), p: 0 });
    tiers.forEach((t, m) => t.face !== null && F.box(0, 0, 60, 60, 0, (x, y) => { const e = at(tierD[m], x, y); return e > 3.0 ? null : [H(x, y) + .02, ...(e > 1.7 ? mul(t.face ?? mul(rock, 1.02), .95) : paint(x, y))]; }, { c: t.face ?? rock, p: t.fp ?? FACE.brick }));
    F.lift = H;
    // 屋子只许摆在平处，不许骑在坎上
    T.canPlace = (x, y, w, d, rot, inset) => { const C = Math.cos(rot), S = Math.sin(rot); let lo = 1e9, hi = -1e9; for (const [a, b] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) { const X = x + a * w / 2 * C - b * d / 2 * S, Y = y + a * w / 2 * S + b * d / 2 * C, z = H(X, Y); lo = Math.min(lo, z); hi = Math.max(hi, z); if (F.zAt(X, Y) > z + .06 || at(D, X, Y) > -inset || T.reserved(X, Y) || T.streetD(X, Y) < .05) return false; } return hi - lo < (o.bowl ? 2.4 : .4); };
    const wall = o.wall === null ? null : { t: 2.6, h: 4.8, c: rock, ...c.wall, ...o.wall }, tower = o.tower === null ? null : { s: 4.6, h: 6.6, c: wall?.c, fc: wall?.fc, ...c.tower, ...o.tower }, gate = o.gate === null ? null : { w: 6.4, d: 4.6, h: 6, c: wall?.c, fc: wall?.fc, ...c.gate, ...o.gate };
    if (wall) T.walls({ wall, tower, gate });
    for (const t of tiers) if (t.wall !== null) { const w = { ...wall, ...t.wall }, X = t.loop.reduce((s, q) => s + q[0], 0) / t.loop.length, Y = t.loop.reduce((s, q) => s + q[1], 0) / t.loop.length, L0 = t.loop.map(([x, y]) => [x - X, y - Y]), gs = (t.gates ?? [PI / 2]).map(a => T.gateAt(a, L0)).filter(Boolean).map(g => ({ ...g, p: [g.p[0] + X, g.p[1] + Y] })); T.walls({ wall: w, tower: t.tower === null ? null : { ...tower, ...t.tower }, gate: t.gate === null ? null : { ...gate, w: 5, d: 3.6, barbican: false, ...t.gate } }, t.loop, gs); }
    o.keep?.(T);
    const h = o.house ?? [].concat(c.house)[0]; if (h && o.fill !== null) { const k = { rows: 1, inset: 3.2, gap: .7, back: .8, limit: 14, ...o.fill }; T.fill(h, k); if (k.more) T.infill(h, k.more, k.inset); }
    o.after?.(T);
    // 坡上的树，平地就散在壕外
    const t = c.trees && (Array.isArray(c.trees[0]) ? c.trees[0] : c.trees), n = o.trees ?? p.trees ?? 24, r = T.rnd; if (t) for (let i = 0, k = 0; i < n * 8 && k < n * (up ? 1 : .45); i++) { const a = r() * PI * 2, e = 24 + r() * 20, x = Math.cos(a) * e, y = Math.sin(a) * e, d = at(D, x, y); if (d < (up ? 5 : 8) || d > (up ? 13 : 13) || wayD(x, y) < 2.4 || wet && x * wet[0] + y * wet[1] > 10 || F.zAt(x, y) > H(x, y) + .3) continue; T.tree(x, y, 1.1 + r() * .6, t[1], t[2] ?? 'round'); k++; }
}
export { blob };
