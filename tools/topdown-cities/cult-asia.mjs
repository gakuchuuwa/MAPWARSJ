/** 东亚、内亚 */
import { rect, ring, blob, turn, shift, FACE, noise, hash } from './town.mjs';
import * as L from './landmarks.mjs';
import { std, E, S, W, N, H, R, inner, fillIn, pond, plot, TILE, THATCH, MUD, WOOD, WHITE } from './plan.mjs';
const PI = Math.PI, mul = (c, m) => c.map(v => v * m);
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const redWall = (T, P, h = 3.4, t = 1.6, c = [178, 96, 70]) => { for (let i = 0; i < 4; i++) T.wallSeg(P[i], P[(i + 1) % 4], { t, h, c, top: 'walk' }); };

// 中原：方正夯土城、宫城居北、里坊成格、护城河；乡下是土围子
const CENTRAL = {
    soil: [178, 154, 112], road: [190, 166, 122], hill: [138, 130, 82],
    wall: { t: 3.4, h: 5.2, c: [186, 160, 116], fc: [170, 142, 100], c2: [172, 146, 104] }, tower: { every: 11, s: 4.2, h: 5.8, c: [186, 160, 116], fc: [168, 140, 98] },
    gate: { w: 9, d: 6, h: 5.8, c: [178, 152, 110], fc: [160, 132, 94], roof: [96, 98, 98], kind: 'hip' },
    house: H('gable', 7, 4.6, [[TILE, 5], [[152, 124, 76], 3], [[96, 98, 98], 2]], [198, 176, 140], 2.0, 1.5), trees: [26, [86, 104, 52]],
    big(T, c) { const q = T.v % 2 ? 1 : -1; std(T, c, { loop: rect(50, 46), gates: [S, N, E, W], moat: [2.6, 2.6], street: T => T.grid([-34, -17, 0, 17, 34], [-28, -8, 8, 24, 38], 1.0, 0, 1.9), marks: T => { T.reserve(0, -24, 20, 18); fillIn(T, box(-19, -41, 19, -8), [206, 194, 166]); redWall(T, box(-19, -41, 19, -8)); L.palace(T, 0, -26, 27); T.gatehouse({ p: [0, -8], n: [0, 1], r: 0 }, { ...c.gate, w: 8, h: 4.2 }); L.drumTower(T, -26, 16, 9); L.drumTower(T, 26, 16, 9); L.hall(T, 35 * q, -32, 12); } }); },
    mid(T, c) { std(T, c, { loop: rect(44, 40), gates: [S, N, E, W], moat: [2.6, 2.4], street: T => T.grid([-26, 0, 26], [-20, 4, 22], 1.0, 0, 1.7), marks: T => { const x = T.v % 2 ? -14 : 14; redWall(T, box(x - 12, -36, x + 12, -14)); L.palace(T, x, -25, 18); L.drumTower(T, 0, 4, 8); } }); },
    small(T, c) { const g = [[S, N], [S, N, E, W], [S, E, W]][T.v % 3]; std(T, c, { loop: rect(R(T, 32, 36), R(T, 29, 33)), gates: g, moat: [2.4, 2.0], street: T => T.grid([-17, 0, 17], [-14, 2, 17], .9, 0, 1.4), marks: T => { L.hall(T, T.v % 2 ? -8 : 0, -19, 15); if (T.v % 3) L.drumTower(T, 0, 2, 7.5); if (T.v % 4 === 3) pond(T, 24, 22, 5, 4); } }); },
    camp(T, c) { std(T, c, { loop: rect(R(T, 21, 24), R(T, 19, 23)), gates: T.v % 2 ? [S] : [S, N], wall: { ...c.wall, t: 2.8, h: 3.8, top: 'walk' }, tower: { corner: true, s: 3.6, h: 5, c: c.wall.c, ch: 6 }, gate: { ...c.gate, w: 6.4, d: 4.4, h: 4 }, street: T => T.grid([0], [-8, 6], .9), marks: T => L.hall(T, -9, -13, 11), house: H('gable', 6, 4.2, [[[160, 130, 80], 4], [TILE, 1]], [190, 164, 122]) }); },
    pass: { marks: (T, at) => L.hall(T, ...at(-8, 0), 10) },
};
// 河北：青砖厚墙、密排马面、瓮城、四合院，西北角三座高台
const WEI = {
    soil: [170, 154, 124], road: [184, 168, 138], pave: [172, 164, 148], hill: [126, 128, 84],
    wall: { t: 4.2, h: 6.0, c: [150, 148, 142], fc: [126, 124, 120], c2: [138, 134, 126] }, tower: { every: 8, s: 4.4, h: 6.6, c: [156, 154, 148], fc: [124, 122, 118] },
    gate: { w: 10, d: 6.4, h: 6.8, c: [150, 148, 142], fc: [122, 120, 116], roof: [86, 100, 92], kind: 'hip', barbican: true },
    house: { ...H('siheyuan', 9.5, 8.4, [[[108, 110, 110], 4], [[124, 122, 116], 2]], [172, 156, 134], 2.0, 1.4), yard: [92, 112, 56] }, trees: [22, [78, 100, 54]],
    big(T, c) { std(T, c, { loop: rect(50, 41), gates: [S, E, W, N], moat: [6.2, 2.4], street: T => { T.street([-60, 0], [60, 0], 2.2); T.grid([-30, -10, 10, 30], [], .9); T.grid([], [16, 30], .9); }, marks: T => { L.terraces3(T, -34, -30, 10, { roof: [92, 104, 96] }); redWall(T, box(-14, -37, 24, -5), 3.6, 1.6, [150, 84, 66]); L.palace(T, 5, -22, 27, { roof: [84, 104, 90] }); L.drumTower(T, 0, 0, 9); } }); },
    mid(T, c) { std(T, c, { loop: rect(43, 38), gates: [S, N, E, W], moat: [6, 2.2], street: T => { T.grid([-20, 0, 20], [-18, 0, 18], .9, 0, 1.7); }, marks: T => { L.palace(T, 0, -24, 20, { roof: [84, 104, 90] }); L.drumTower(T, 0, 0, 8.5); L.hall(T, -30, 26, 12); } }); },
    small(T, c) { std(T, c, { loop: rect(R(T, 31, 34), R(T, 29, 32)), gates: T.v % 2 ? [S, N] : [S, E, W], moat: T.v % 3 ? [5.6, 1.8] : null, street: T => T.grid([-16, 0, 16], [-13, 4, 18], .8, 0, 1.4), marks: T => { L.hall(T, 0, -20, 15, { roof: [88, 100, 96] }); L.drumTower(T, 0, 4, 7.5); }, house: { ...c.house, w: 8.6, d: 7.6 } }); },
    camp(T, c) { std(T, c, { loop: rect(22, 21), gates: [S], wall: { ...c.wall, t: 3, h: 5 }, tower: { corner: true, every: 14, s: 4, cs: 5.4, h: 6.4, c: c.wall.c, fc: c.wall.fc, ch: 7.6, roof: 'hip', rc: [96, 98, 98] }, gate: { ...c.gate, w: 7, d: 4.6, h: 5.4, barbican: false }, street: T => T.grid([-8, 8], [4], .8), marks: T => L.hall(T, 0, -11, 12), house: { ...c.house, w: 8, d: 7 } }); },
    pass: { half: 14, marks: (T, at) => L.drumTower(T, ...at(0, 0), 7) },
};
// 江南：水城。城内河道成网、白墙黑瓦、塔、园池
const jnHouse = H('gable', 6.8, 4.4, [[[74, 78, 80], 5], [[92, 94, 94], 2]], [226, 220, 208], 2.2, 1.6);
const JIANGNAN = {
    era: 250, soil: [158, 150, 120], road: [178, 168, 138], pave: [176, 170, 152], hill: [96, 116, 66],
    wall: { t: 2.8, h: 4.8, c: [166, 162, 150], fc: [140, 136, 126], c2: [150, 144, 130] }, tower: { every: 13, s: 3.8, h: 5.4, c: [166, 162, 150], fc: [138, 134, 124] },
    gate: { w: 8, d: 5, h: 5.4, c: [162, 158, 146], fc: [136, 132, 122], roof: [70, 74, 76], kind: 'hip', rh: 2.1 }, house: jnHouse, trees: [34, [82, 116, 58]],
    canal(T, us, vs, w = 1.5) { const Q = T.R * 1.25; for (const u of us) T.street([u, -Q], [u + 2, Q], w, 'canal'); for (const v of vs) T.street([-Q, v], [Q, v - 2], w, 'canal'); },
    temple(T, x, y, s) { if (T.early) L.hall(T, x, y, s * 1.6, { roof: [150, 120, 76] }); else L.pagoda(T, x, y, s, { n: 6, c: [82, 84, 84], wall: [186, 98, 66] }); },
    big(T, c) { std(T, c, { loop: T.v % 2 ? blob(53, 47, 14, .10, T.rnd) : rect(50, 45, 13), gates: [S, N, E, W], moat: [2.4, 3.4], street: T => { c.canal(T, [-27, -2, 25], [-16, 14], 1.8); T.grid([-14, 11, 37], [0, 30, -32], .8); }, marks: T => { L.palace(T, 11, -27, 20, { roof: [74, 78, 80] }); c.temple(T, -36, 22, 9); pond(T, -15, 34, 7, 4.5); L.hall(T, -14, 24, 9, { roof: [74, 78, 80] }); } }); },
    mid(T, c) { std(T, c, { loop: blob(48, 41, 13, .12, T.rnd), gates: [S, N, E, W], moat: [2.2, 3.2], street: T => { c.canal(T, [-18, 14], [-10, 14], 1.7); T.grid([-32, -2, 29], [2, 26, -24], .8); }, marks: T => { L.hall(T, -2, -26, 18, { roof: [74, 78, 80] }); c.temple(T, 28, -20, 8.5); pond(T, -30, 12, 6, 5); } }); },
    small(T, c) { std(T, c, { loop: blob(38, R(T, 30, 35), 12, .12, T.rnd), gates: T.v % 2 ? [S, N, W] : [S, E, W], moat: [2, 2.8], street: T => { c.canal(T, [R(T, -8, 8)], [R(T, -4, 6)], 1.6); T.grid([-20, 20], [-16, 18], .75); }, marks: T => { L.hall(T, T.v % 2 ? 11 : -12, -15, 13, { roof: [74, 78, 80] }); if (T.v % 2) c.temple(T, -20, 14, 7.5); else pond(T, 18, 13, 5, 4); } }); },
    camp(T, c) { std(T, c, { loop: blob(29, 24, 11, .2, T.rnd), gates: [S, N], wall: null, inner: .8, wild: .3, street: T => { c.canal(T, [0], [0], 1.7); T.grid([-12, 12], [-12, 12], .6); }, marks: T => { L.hall(T, -8, -9, 10, { roof: [74, 78, 80] }); L.boat(T, 14, -.3, 6, .05); L.boat(T, 1, 15, 6, PI / 2); }, trees: [40, [78, 114, 56]] }); },
    pass: { trees: 40, marks: (T, at) => c0(T, at) },
}; const c0 = (T, at) => JIANGNAN.temple(T, ...at(8, 0), 6);
// 巴蜀：整城斜轴、大城套少城、深色木构、竹林
const BASHU = {
    soil: [160, 128, 96], road: [178, 146, 110], hill: [92, 112, 60],
    wall: { t: 3, h: 4.8, c: [178, 128, 98], fc: [152, 104, 78], c2: [160, 118, 90] }, tower: { every: 14, s: 4, h: 5.6, c: [178, 128, 98], fc: [148, 100, 74] },
    gate: { w: 8, d: 5, h: 5.2, c: [172, 124, 94], fc: [146, 100, 76], roof: [86, 82, 76], kind: 'hip', rh: 2.3, hall: 2 }, house: H('gable', 7.2, 4.8, [[[98, 92, 84], 5], [[120, 98, 70], 3]], [150, 108, 74], 2.2, 1.9, FACE.timber), trees: [[46, [104, 132, 58], 'round', { r: 1.1 }], [12, [70, 96, 48]]],
    big(T, c) { const a = -.42; std(T, c, { loop: turn([[-24, -36], [50, -36], [50, 36], [-24, 36]], a), gates: [a, a + S, a + N], moat: [2.4, 2.6], street: T => { T.grid([-10, 6, 22, 38], [-20, 0, 18], .9, a, 1.6); T.grid([-40], [10], .8, a); }, under: T => { const P = turn(box(-54, -24, -26, 32), a); T.soil(c.soil, { wear: 1 }); T.shao = P; fillIn(T, P, c.soil); }, marks: T => { T.walls({ wall: c.wall, tower: c.tower, gate: c.gate }, T.shao, []); const at = (u, v) => [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)]; L.hall(T, ...at(-40, -6), 17, { rot: a, roof: [88, 84, 78] }); L.hall(T, ...at(14, -28), 13, { rot: a, roof: [88, 84, 78] }); L.pagoda(T, ...at(40, 24), 7, { n: 4, c: [90, 86, 78] }); const lp = T.loop; T.loop = T.shao; T.fill(c.house, { rows: 2 }); T.loop = lp; } }); },
    mid(T, c) { const a = T.v % 2 ? .5 : -.4; std(T, c, { loop: turn(rect(43, 34, 6), a), gates: [a, a + S, a + PI], moat: [2.4, 2.6], street: T => T.grid([-26, -8, 10, 28], [-16, 2, 18], .9, a, 1.5), marks: T => { L.hall(T, 0, -18, 16, { rot: a, roof: [88, 84, 78] }); L.drumTower(T, 6, 6, 7.5, { roof: [88, 84, 78] }); } }); },
    small(T, c) { const a = [-.45, .35, .7, -.2][T.v % 4]; std(T, c, { loop: turn(blob(36, 29, 9, .14, T.rnd), a), gates: [a, a + S, a + PI], street: T => T.grid([-14, 4, 20], [-10, 8], .85, a, 1.2), marks: T => { L.hall(T, -4, -13, 13, { rot: a, roof: [88, 84, 78] }); } }); },
    camp(T, c) { const a = R(T, -.5, .5); std(T, c, { loop: blob(27, 23, 9, .18, T.rnd), gates: [S, N], wall: { t: 1.4, h: 3.2, c: [138, 106, 70], top: 'stake' }, tower: { every: 26, s: 3.4, h: 5.6, c: [128, 98, 66], f: FACE.timber, roof: 'hip', rc: [104, 90, 72] }, gate: { w: 5.4, d: 3.2, h: 3.6, c: [134, 102, 68], fc: [116, 86, 58], roof: [98, 90, 78], kind: 'gable' }, street: T => T.grid([0], [-9, 7], .8, a), marks: T => L.hall(T, 8, -10, 10, { rot: a, roof: [96, 88, 76] }) }); },
    pass: { trees: 46, half: 13, wall: { c: [150, 142, 126], fc: [126, 118, 104], c2: [138, 130, 114] } },
};
// 湖广：切角城、城内湖、三级高台，梳子一样的排屋配半月塘
const HUGUANG = {
    soil: [170, 132, 98], road: [188, 150, 112], hill: [100, 112, 60],
    wall: { t: 3.4, h: 4.6, c: [186, 134, 98], fc: [160, 108, 78], c2: [168, 124, 92] }, tower: { every: 16, s: 4.4, h: 5.4, c: [186, 134, 98], fc: [156, 104, 74], roof: 'hip', rc: [84, 62, 52] },
    gate: { w: 9, d: 5.4, h: 5, c: [178, 128, 94], fc: [150, 100, 72], roof: [78, 60, 52], kind: 'hip', rh: 2.2, hc: [150, 48, 36] }, house: H('gable', 8.4, 3.8, [[[104, 82, 66], 5], [[86, 74, 66], 3], [[146, 116, 72], 2]], [196, 156, 120], 2.0, 1.5), trees: [30, [84, 112, 54]],
    comb(T, x0, x1, y0, y1, a = 0) { for (let x = x0; x <= x1; x += 8.6) T.street([x, y0], [x, y1], .55); },
    big(T, c) { std(T, c, { loop: rect(51, 44, 14), gates: [S, N, E, W], moat: [2.6, 3], street: T => T.grid([-32, -10, 12, 34], [-14, 6, 24], .9), under: T => { pond(T, -27, -20, 14, 11, [66, 110, 112]); pond(T, 32, 30, 9, 6); }, marks: T => { L.terraces3(T, 18, -28, 11, { roof: [84, 62, 52] }); L.palace(T, 12, -6, 22, { roof: [84, 62, 52], wall: [156, 46, 34] }); L.hall(T, -27, -20, 6, { roof: [84, 62, 52] }); } }); },
    mid(T, c) { std(T, c, { loop: rect(44, 38, 12), gates: [S, N, E, W], moat: [2.4, 2.8], street: T => T.grid([-24, -4, 16, 34], [-12, 8, 24], .85), under: T => pond(T, T.v % 2 ? 25 : -25, -16, 11, 9), marks: T => { const q = T.v % 2 ? -1 : 1; L.terraces3(T, 14 * q, -24, 8, { roof: [84, 62, 52] }); L.hall(T, 4 * q, -4, 14, { roof: [84, 62, 52], wall: [156, 46, 34] }); } }); },
    small(T, c) { std(T, c, { loop: rect(36, R(T, 29, 32), 9), gates: T.v % 2 ? [S, E, W] : [S, N], moat: [2.2, 2.2], street: T => T.grid([-22, -7, 8, 23], [-10, 8], .75), under: T => pond(T, T.v % 2 ? -18 : 18, 15, 8, 6), marks: T => L.hall(T, 0, -18, 15, { roof: [84, 62, 52], wall: [156, 46, 34] }) }); },
    camp(T, c) { std(T, c, { loop: [[-26, -20], [26, -20], [26, 12], [-26, 12]], gates: [S], wall: { t: 1.0, h: 2.4, c: [196, 156, 120], top: 'walk' }, tower: { corner: true, s: 4, h: 5.6, c: [186, 144, 108], roof: 'hip', rc: [90, 72, 60] }, gate: { w: 6, d: 3.4, h: 3.2, c: [186, 144, 108], roof: [84, 62, 52], kind: 'hip' }, street: T => c.comb(T, -21.5, 21.6, -26, 14), under: T => { T.reserve(0, 24, 14, 9); T.F.ground((x, y) => { const d = Math.hypot(x / 18, (y - 15.5) / 11); return y < 15.5 || d > 1 ? null : d > .92 || y < 16.1 ? [184, 170, 136, .95] : [68, 110, 112, .95]; }); }, marks: T => L.hall(T, 0, 2, 9, { roof: [84, 62, 52] }), house: H('gable', 6.6, 4.2, [[[104, 82, 66], 5], [[146, 116, 72], 3]], [200, 160, 124]), fill: { rows: 1, inset: 1.2, set: .2 } }); },
    pass: { trees: 40 },
};
// 越南：古螺城，三重不规则土垒绕成螺旋，城里水塘莲叶、茅屋长堂
const viHouse = H('hip', 7, 4.4, [[[166, 134, 80], 5], [[168, 88, 58], 3]], [140, 104, 68], 1.6, 2.2, FACE.timber);
const VIETNAMESE = {
    soil: [166, 130, 88], road: [186, 146, 100], hill: [80, 108, 52],
    wall: { t: 5, h: 4, c: [152, 128, 82], c2: [112, 122, 62], top: 'bank' }, tower: null, gate: { w: 7, d: 5.4, h: 4.6, c: [160, 104, 76], fc: [140, 84, 60], roof: [164, 82, 54], kind: 'hip', rh: 2 }, house: viHouse, trees: [[24, [64, 110, 48], 'palm'], [22, [76, 112, 50]]],
    dinh(T, x, y, s) { T.reserve(x, y, s * .6, s * .4); T.block(x, y, s, s * .55, 0, .7, [190, 160, 126]); T.roof(x, y, s * .96, s * .50, 0, 2.6, 3.4, [164, 76, 50], 'saddle', { c: [120, 66, 44], p: FACE.columns }); },
    co(T, c, list, o) { std(T, c, { loop: blob(...list[0], 13, .12, T.rnd), gates: [S, N, E], moat: [2, 3], street: T => T.organic([0, 2], [S, N, E, W + .3], 5, .9), under: T => { for (const p of o.ponds) pond(T, ...p, [82, 122, 96]); }, marks: T => { for (const [rx, ry, dx, dy] of list.slice(1)) inner(T, shift(blob(rx, ry, 9, .08, T.rnd), dx, dy), { wall: { ...c.wall, t: 4, h: 3.6 }, gate: { ...c.gate, w: 6, d: 4.4 } }, [S]); o.m(T); } }); },
    mid(T, c) { c.co(T, c, [[49, 43], [30, 26, 3, 2], [14, 12, 5, 0]], { ponds: [[-34, 14, 7, 5], [26, -28, 6, 4], [-18, -29, 6, 4]], m: T => L.palace(T, 5, 0, 14, { roof: [164, 76, 50] }) }); },
    small(T, c) { c.co(T, c, [[38, 33], [19, 16, 2, -2]], { ponds: [[-24, 14, 6, 4], [22, 17, 5, 4]], m: T => c.dinh(T, 2, -3, 15) }); },
    camp(T, c) { std(T, c, { loop: blob(28, 25, 12, .14, T.rnd), gates: [S], wall: { t: 3, h: 3.2, c: [98, 126, 58], c2: [80, 110, 46], top: 'bank' }, gate: { w: 5, d: 2.8, h: 4, c: [196, 170, 134], roof: [164, 82, 54], kind: 'gable' }, street: T => T.organic([0, 0], [S, N, W], 3, .7), under: T => pond(T, 9, 10, 6, 5, [82, 122, 96]), marks: T => c.dinh(T, -4, -8, 13), trees: [[16, [64, 110, 48], 'palm'], [20, [84, 122, 52]]] }); },
    pass: { wall: { t: 3, h: 4.6, c: [150, 140, 120], c2: null, top: 'cren' }, trees: 50, marks: (T, at) => VIETNAMESE.dinh(T, ...at(-7, 0), 9) },
};
// 河西：南北狭长的厚黄土城、角墩、烽燧、平土顶、白塔一排
const HEXI = {
    era: 400, soil: [206, 180, 134], road: [218, 194, 148], hill: [170, 144, 104],
    wall: { t: 4.6, h: 5.4, c: [214, 186, 136], fc: [196, 164, 114], c2: [202, 174, 124], top: 'walk' }, tower: { every: 17, s: 5, h: 6, c: [214, 186, 136], fc: [194, 162, 112], corner: true, cs: 7.4, ch: 7.4 },
    gate: { w: 8.6, d: 6, h: 6, c: [208, 180, 130], fc: [190, 158, 110], roof: [118, 108, 92], kind: 'hip', barbican: true }, house: H('flat', 6.6, 5, [[[214, 186, 138], 5], [[202, 172, 124], 3]], [198, 168, 120], 2.2), trees: [22, [92, 116, 58], 'cypress', { r: 1.2 }],
    beacon(T, x, y) { T.block(x, y, 4.6, 4.6, 0, 5.4, [206, 176, 126], { c: [190, 158, 110], p: FACE.brick }); T.F.box(x, y, .7, .7, 0, () => [6.6, 86, 66, 50]); for (let i = 1; i < 5; i++) T.block(x + 4 + i * 1.7, y + 1.5, 1.1, 1.1, 0, 1.2, [200, 170, 122]); },
    stupas(T, x, y, n, s) { for (let i = 0; i < n; i++) L.chorten(T, x + i * s * 1.2, y, s, { tip: [180, 160, 120] }); },
    mid(T, c) { std(T, c, { loop: rect(31, 46), gates: [S, N, E], moat: null, street: T => T.grid([-15, 0, 15], [-26, -8, 10, 27], .9, 0, 1.6), marks: T => { L.hall(T, 0, -30, 17, { roof: [120, 108, 90] }); L.drumTower(T, 0, 1, 8.5, { base: [196, 166, 118] }); if (!T.early) c.stupas(T, 9, 34, 3, 5); c.beacon(T, 47, -34); c.beacon(T, -46, 24); } }); },
    small(T, c) { std(T, c, { loop: rect(R(T, 24, 27), 36), gates: T.v % 2 ? [S, N] : [S, E], street: T => T.grid([-12, 2, 15], [-20, -4, 14], .85, 0, 1.4), marks: T => { L.hall(T, 0, -25, 14, { roof: [120, 108, 90] }); if (!T.early) L.chorten(T, 12, 24, 7.5); c.beacon(T, T.v % 2 ? 37 : -37, -20); } }); },
    camp(T, c) { std(T, c, { loop: rect(17, 19), gates: [S], tower: { corner: true, s: 4.6, cs: 6, h: 5.6, ch: 6.8, c: c.wall.c, fc: c.wall.fc }, gate: { ...c.gate, w: 6, d: 4.4, h: 5, roof: null, kind: 'flat' }, street: T => T.grid([0], [-7, 7], .9), marks: T => { c.beacon(T, 29, -16); if (T.v % 2 && !T.early) c.stupas(T, -31, -14, 1, 6); }, trees: [8, [92, 116, 58], 'cypress'] }); },
    pass: { trees: 4, rock: [186, 160, 118], marks: (T, at) => { T.block(...at(9, 0), 7, 7, 0, 7, [208, 178, 128], { c: [190, 158, 110], p: FACE.brick }); T.roof(...at(9, 0), 5, 5, 0, 9, 2, [118, 108, 92], 'hip', { c: [134, 58, 44], p: FACE.columns }); } },
};
// 东北：山城。双圈木栅（早）或土石墙，井干木屋，松林
const NORTHEAST = {
    soil: [146, 124, 90], road: [166, 142, 104], hill: [92, 102, 62],
    wall: { t: 3.4, h: 4.4, c: [152, 146, 130], fc: [124, 118, 104], c2: [140, 130, 108] }, tower: { every: 18, s: 5, h: 5.6, c: [156, 150, 134], fc: [122, 116, 102] },
    gate: { w: 8, d: 5, h: 5.2, c: [150, 144, 128], fc: [122, 116, 102], roof: [110, 86, 62], kind: 'hip' }, house: H('gable', 7.4, 5, [[[158, 130, 92], 5], [[178, 148, 102], 3]], [150, 116, 80], 1.9, 2.0, FACE.log), trees: [44, [52, 76, 46], 'pine', { r: 1.6 }],
    big(T, c) { c.mid(T, c); },
    mid(T, c) { std(T, c, { loop: blob(48, 41, 15, .10, T.rnd), gates: [S, N, E], street: T => T.grid([-28, -10, 8, 26], [-14, 4, 21], .9, .12), marks: T => { const p = shift(rect(17, 12), 0, -22); inner(T, p, { wall: { ...c.wall, t: 2, h: 3.4 }, gate: { ...c.gate, w: 6, d: 3.6, h: 4 } }, [S]); L.hall(T, 0, -23, 17, { roof: [104, 100, 92] }); } }); },
    small(T, c) { std(T, c, { loop: blob(37, 32, 13, .14, T.rnd), gates: T.v % 2 ? [S, N] : [S, E], street: T => T.organic([0, 0], [S, N, E, W], 5, .8), marks: T => { L.hall(T, -4, -16, 14, { roof: [112, 92, 68] }); T.tower(18, 12, 4.4, 8, { c: [128, 98, 66], f: FACE.log, roof: 'hip', rc: [120, 96, 66] }); } }); },
    camp(T, c) { const st = { t: 1.3, h: 3.4, c: [130, 100, 66], top: 'stake' }; std(T, c, { loop: blob(29, 26, 14, .08, T.rnd), gates: [S], wall: st, tower: null, gate: { w: 5, d: 3, h: 3.8, c: [122, 94, 62], roof: [128, 104, 72], kind: 'gable' }, street: T => T.organic([0, 0], [S, E, W], 3, .7), marks: T => { inner(T, blob(15, 13, 10, .06, T.rnd), { wall: st, gate: { w: 4, d: 2.6, h: 3.4, c: [122, 94, 62], roof: [128, 104, 72], kind: 'gable' } }, [S]); T.house(0, -3, 11, 6.4, 0, c.house, .9); T.reserve(0, -3, 6, 4); T.tower(20, -10, 3.6, 7.4, { c: [122, 94, 62], f: FACE.timber, roof: 'hip', rc: [128, 104, 72] }); } }); },
    pass: { trees: 60 },
};
// 鲜卑、契丹：「日」字南北两城，北住毡帐、南住汉屋，八角白塔
const yurt = H('yurt', 5.6, 5.6, [[[232, 226, 210], 5], [[208, 196, 170], 2]], null, 2, 1.8);
const XIANBEI = {
    era: 907, soil: [168, 152, 106], road: [184, 166, 118], hill: [128, 128, 74],
    wall: { t: 3.6, h: 4.2, c: [176, 152, 108], fc: [156, 130, 90], c2: [162, 140, 98], top: 'walk' }, tower: { every: 13, s: 4.4, h: 5, c: [178, 154, 110], fc: [154, 128, 88] },
    gate: { w: 8, d: 5, h: 5, c: [170, 146, 104], fc: [148, 124, 86], roof: [96, 116, 88], kind: 'hip' }, house: H('gable', 6.6, 4.4, [[TILE, 3], [[156, 128, 78], 4]], [186, 158, 116]), trees: [14, [98, 112, 56]],
    twin(T, c, w, h, k) { const y0 = -h * k; std(T, c, { loop: rect(w, h), gates: [S, N, E, W], street: T => { T.street([0, y0], [0, h + 10], 1.6); T.street([-w - 8, h * .42], [w + 8, h * .42], 1.1); T.street([-w * .52, y0], [-w * .52, h], .8); T.street([w * .52, y0], [w * .52, h], .8); }, fill: null, marks: T => { T.wallSeg([-w, y0], [w, y0], { ...c.wall, t: 2.8 }); T.gatehouse({ p: [0, y0], n: [0, 1], r: 0 }, { ...c.gate, w: 7, h: 4.6 }); L.ger(T, 0, y0 - (h + y0) * .52, w > 40 ? 12 : 9); if (!T.early) L.pagoda(T, w * .72, h * .74, w > 40 ? 9 : 7, { n: 5, c: [218, 210, 194], wall: [230, 224, 210], step: 1.7 }); else L.hall(T, w * .3, h * .72, 11); const lp = T.loop; T.loop = box(-w, y0 + 1, w, h); T.fill(c.house, { rows: 3 }); T.loop = box(-w, -h, w, y0 - 1); T.scatter(yurt, w > 40 ? 30 : 18, { inset: 2.6, pad: 1 }); T.loop = lp; } }); },
    mid(T, c) { c.twin(T, c, 41, 45, .10); },
    big(T, c) { c.twin(T, c, 45, 49, .10); },
    small(T, c) { c.twin(T, c, 31, 36, .06); },
    camp(T, c) { std(T, c, { loop: T.v % 2 ? rect(22, 20) : ring(25, 22, 20), gates: [E], wall: T.v % 2 ? { ...c.wall, t: 2.4, h: 3 } : { t: 1, h: 1.8, c: [136, 106, 68], top: 'stake' }, tower: null, gate: { w: 5, d: 3, h: 3.4, c: [170, 146, 104], kind: 'flat' }, street: T => T.street([0, 0], [40, 0], 1), fill: null, marks: T => { L.ger(T, -4, 0, 10, { band: [150, 52, 40] }); T.scatter(yurt, 22, { inset: 2, pad: 1 }); L.corral(T, 9, 34, 5.5, { n: 9 }); for (let i = 0; i < 4; i++) L.wagon(T, -31, -9 + i * 5, 1.4, { cover: [206, 192, 160] }); }, trees: null }); },
    pass: { trees: 14, house: yurt, marks: (T, at) => L.ger(T, ...at(0, 6), 7) },
};
// 蒙古：古列延。大帐居中，毡帐一圈圈围着，马圈、敖包、勒勒车；城只有低土墙
const MONGOL = {
    soil: [160, 146, 96], road: [178, 160, 108], hill: [124, 128, 72], wall: { t: 2.8, h: 2.8, c: [176, 154, 110], fc: [156, 132, 92], c2: [162, 142, 100], top: 'walk' }, tower: { corner: true, s: 5, h: 4.2, c: [178, 156, 112], fc: [154, 130, 90] },
    gate: { w: 7, d: 4.4, h: 4, c: [170, 148, 106], fc: [150, 126, 88], roof: [72, 124, 96], kind: 'hip' }, house: { ...yurt, w: 5.8, d: 5.8 }, trees: null,
    mid(T, c) { std(T, c, { loop: rect(46, 42), gates: [S, N, E, W], street: T => T.grid([0], [0], 1.1, 0, 1.6), fill: null, marks: T => { const p = box(-38, 8, -8, 36); T.walls({ wall: { ...c.wall, t: 1.8, h: 2.6 } }, p, []); L.palace(T, -23, 21, 20, { roof: [70, 128, 100] }); L.ger(T, -14, 13, 7); const lp = T.loop; T.street([-30, -12], [40, -12], .8); T.street([16, -40], [16, 40], .8); T.loop = box(2, -26, 32, 2); T.fill(H('gable', 6, 4.2, [[TILE, 4], [THATCH, 2]], [186, 158, 116]), { rows: 2 }); T.loop = lp; L.chorten(T, 32, -30, 7); T.scatter(yurt, 40, { inset: 3, pad: 1 }); L.corral(T, 58, 24, 6.5); } }); },
    small(T, c) { std(T, c, { loop: rect(34, 31), gates: [S, E], street: T => T.grid([0], [4], 1, 0, 1.3), fill: null, marks: T => { L.palace(T, 0, -15, 17, { roof: [70, 128, 100] }); T.scatter(yurt, 30, { inset: 3, pad: 1 }); L.corral(T, 47, 16, 6); L.ovoo(T, -45, -22, 2.6); } }); },
    camp(T, c) { const o = R(T, .9, 2.2); std(T, c, { loop: ring(30, 27, 24), gates: [S], wall: null, inner: .62, wild: .35, wear: 5, exits: false, street: T => T.street([0, 0], [Math.cos(o) * 34, Math.sin(o) * 34], 1), fill: null, marks: T => { L.ger(T, 0, 0, 11, { band: [44, 96, 156] }); L.pole(T, 6.4, 3, 9); L.pole(T, -6.4, 3, 9); T.rings(yurt, 0, 0, T.v % 2 ? [[12.5, 9], [20, 15], [27.5, 22, .92]] : [[14, 10], [23, 18]], { squash: .9, open: o }); const a = o + 1.4; L.corral(T, Math.cos(a) * 38, Math.sin(a) * 34, 6, { n: 12 }); L.ovoo(T, Math.cos(o + 3) * 37, Math.sin(o + 3) * 34, 2.2); for (let i = 0; i < 5; i++) { const b = o - 1 - i * .16; L.wagon(T, Math.cos(b) * 35, Math.sin(b) * 32, b + PI / 2, { cover: i & 1 ? [206, 192, 160] : undefined }); } } }); },
    pass: { trees: 0, house: yurt, marks: (T, at) => L.ger(T, ...at(0, 7), 7) },
};
// 朝鲜：顺山势的石城、北边宫殿成一轴、灰瓦与茅草、松树
const KOREA = {
    soil: [178, 158, 122], road: [194, 174, 136], hill: [104, 114, 70],
    wall: { t: 2.6, h: 4.8, c: [184, 178, 162], fc: [152, 146, 132], c2: [164, 154, 132] }, tower: { every: 22, s: 5, h: 5.4, c: [184, 178, 162], fc: [150, 144, 130], roof: 'hip', rc: [92, 104, 104] },
    gate: { w: 8.6, d: 5.4, h: 5.2, c: [182, 176, 160], fc: [150, 144, 130], roof: [88, 102, 104], kind: 'hip', rh: 2.4, hall: 2.2, hc: [52, 118, 96] }, house: { ...H('hip', 6.8, 4.4, [[[182, 152, 96], 5], [[104, 114, 114], 3]], [206, 186, 152], 1.7, 1.9) }, trees: [36, [60, 88, 52], 'pine', { r: 1.4 }],
    big(T, c) { c.mid(T, c); },
    mid(T, c) { std(T, c, { loop: blob(48, 44, 18, .07, T.rnd), gates: [S, N, E, W], street: T => { T.street([0, -8], [0, 60], 1.8); T.path([[-60, 4], [-20, 7], [20, 6], [60, 2]], 1.4); T.organic([0, 6], [2.4, .6, -.5, -2.6], 5, .75); }, marks: T => { for (const [y, s] of [[-31, 13], [-21, 17], [-11, 14]]) L.hall(T, 0, y, s, { roof: [88, 102, 104], wall: [160, 62, 46] }); T.walls({ wall: { t: 1, h: 2.4, c: [172, 120, 92], top: 'walk' } }, box(-13, -38, 13, -4), []); L.pagoda(T, 26, -18, 6, { n: 3, c: [190, 184, 168], wall: [196, 190, 174] }); } }); },
    small(T, c) { std(T, c, { loop: blob(37, 32, 16, .09, T.rnd), gates: T.v % 2 ? [S, N, E] : [S, E, W], street: T => { T.street([0, -10], [0, 50], 1.3); T.organic([0, 4], [E + .1, W - .1, 2.4, .7], 4, .7); }, marks: T => { L.hall(T, 0, -18, 15, { roof: [88, 102, 104], wall: [160, 62, 46] }); } }); },
    camp(T, c) { std(T, c, { loop: blob(28, 22, 14, .12, T.rnd), gates: [S], tower: { ...c.tower, every: 40 }, gate: { ...c.gate, w: 6, d: 4, h: 4.2 }, street: T => T.organic([0, 0], [S, N + .5, W], 3, .7), marks: T => L.hall(T, 3, -9, 10, { roof: [88, 102, 104], wall: [160, 62, 46] }) }); },
    pass: { trees: 50, marks: (T, at) => L.hall(T, ...at(-8, 0), 10, { roof: [88, 102, 104], wall: [160, 62, 46] }) },
};
// 日本：天守居中，折角石垣与水壕一重重套着（1576 年以后）；此前是京城条坊与馆
const jpHouse = H('gable', 7, 4.6, [[[92, 100, 106], 4], [[122, 98, 70], 4], [[150, 122, 76], 2]], [190, 168, 136], 1.9, 1.8, FACE.timber);
const kinked = (w, h, k) => [[-w, -h], [-k, -h], [-k, -h + k * .5], [w, -h + k * .5], [w, h - k], [w - k * .8, h - k], [w - k * .8, h], [-w + k * .5, h], [-w + k * .5, k * .4], [-w, k * .4]];
const JAPAN = {
    era: 1576, soil: [168, 150, 116], road: [186, 166, 128], hill: [82, 104, 58], stone: { t: 2.2, h: 4.2, c: [232, 226, 214], fc: [150, 146, 136], c2: [150, 146, 136], top: 'walk' },
    wall: { t: 2.2, h: 4, c: [226, 220, 206], fc: [148, 144, 134], c2: [150, 146, 136], top: 'walk' }, tower: { corner: true, s: 5, h: 5.4, c: [230, 224, 212], fc: [214, 208, 194], roof: 'hip', rc: [84, 94, 102] },
    gate: { w: 7, d: 4.4, h: 4.8, c: [226, 220, 206], fc: [150, 146, 136], roof: [84, 94, 102], kind: 'hip' }, house: jpHouse, trees: [34, [56, 88, 48], 'pine', { r: 1.4 }],
    castle(T, c, k) { const P = kinked(26 * k, 21 * k, 9 * k), Q = shift(kinked(13 * k, 10.5 * k, 5 * k), -2 * k, -2 * k); T.moat(1.4, 3.6 * k, [62, 104, 108], P, false); fillIn(T, P, [186, 174, 142]); T.walls({ wall: { ...c.stone, h: 4.4 }, tower: c.tower }, P, []); inner(T, P, { center: false, wall: { t: .1, h: .1, c: [0, 0, 0] }, gate: c.gate }, [S, E]); fillIn(T, Q, [198, 186, 156]); T.walls({ wall: { ...c.stone, h: 6, t: 2 }, tower: { ...c.tower, s: 4, h: 6.6 } }, Q, []); T.reserve(0, 0, 30 * k, 25 * k); L.tenshu(T, -5 * k, -4 * k, 10 * k + 2); T.roof(5 * k, 3 * k, 9 * k, 5 * k, 0, 3, 2, [84, 94, 102], 'hip', { c: [214, 204, 184], p: FACE.columns }); for (let i = 0; i < 9; i++) T.tree((-20 + i * 5) * k, (16 - (i % 3) * 2) * k, 1.3, [54, 84, 46], 'pine'); },
    kyo(T, c, w, h) { std(T, c, { loop: rect(w, h), gates: [S], wall: null, inner: .7, street: T => T.grid([-w * .66, -w * .33, 0, w * .33, w * .66], [-h * .4, -h * .1, h * .2, h * .5, h * .8], .9, 0, 2.2), marks: T => { redWall(T, box(-w * .32, -h, w * .32, -h * .42), 2.6, 1.2, [206, 196, 176]); L.palace(T, 0, -h * .68, w * .44, { roof: [118, 92, 66], wall: [170, 70, 48] }); L.pagoda(T, w * .5, h * .35, 7, { n: 5, c: [96, 88, 78], wall: [170, 70, 48] }); L.torii(T, -w * .5, h * .1, 6); L.hall(T, -w * .5, -h * .05, 9, { roof: [118, 92, 66] }); }, trees: [30, [56, 88, 48], 'pine'] }); },
    big(T, c) { if (T.early) return c.kyo(T, c, 49, 48); std(T, c, { loop: blob(53, 50, 14, .1, T.rnd), gates: [S, E, W, N], wall: null, inner: .72, street: T => { T.grid([-44, -34, 34, 44], [-40, -31, 31, 41], .8); }, marks: T => { c.castle(T, c, 1.02); L.torii(T, 40, 26, 6); L.pagoda(T, 39, 17, 6, { n: 5, c: [96, 88, 78], wall: [170, 70, 48] }); }, fill: { rows: 2 } }); },
    mid(T, c) { if (T.early) return c.kyo(T, c, 42, 40); std(T, c, { loop: blob(47, 43, 13, .1, T.rnd), gates: [S, E, W, N], wall: null, inner: .72, street: T => T.grid([-38, -29, 29, 38], [-34, -26, 26, 35], .8), marks: T => { c.castle(T, c, .86); L.torii(T, -34, 18, 5.6); }, fill: { rows: 2 } }); },
    small(T, c) { if (T.early) return c.yakata(T, c, 34, 30); std(T, c, { loop: blob(38, 34, 12, .1, T.rnd), gates: [S, E], wall: null, inner: .7, street: T => T.grid([-30, 25, 33], [-26, 22, 30], .75), marks: T => c.castle(T, c, .70), fill: { rows: 1 } }); },
    yakata(T, c, w, h) { std(T, c, { loop: rect(w, h), gates: [S, E], wall: null, inner: .55, wild: .3, street: T => { T.grid([-w * .85, w * .85], [h * .8, -h * .85], .7); }, marks: T => { const P = rect(w * .56, h * .54); T.moat(1.2, 2.4, [66, 106, 106], P, false); inner(T, P, { center: false, wall: { t: 1.6, h: 2.6, c: [196, 176, 136], c2: [150, 122, 78], top: 'walk' }, gate: { ...c.gate, w: 5, d: 3, h: 3.4, roof: [122, 98, 70] }, tower: { corner: true, s: 3.6, h: 5.6, c: [128, 98, 66], f: FACE.timber, roof: 'hip', rc: [126, 100, 70] } }, [S]); T.reserve(0, 0, w * .62, h * .6); L.hall(T, 0, -h * .16, w * .5, { roof: [128, 102, 72], wall: [150, 110, 74] }); T.roof(w * .28, h * .2, 7, 4.4, PI / 2, 2, 1.8, [128, 102, 72], 'gable', { c: [150, 110, 74], p: FACE.timber }); L.torii(T, -w * .74, h * .3, 5); } }); },
    camp(T, c) { if (!T.early && T.v % 2) { std(T, c, { loop: blob(28, 26, 11, .1, T.rnd), gates: [S], wall: null, inner: .6, street: T => T.grid([-23, 24], [23], .7), marks: T => c.castle(T, c, .56), fill: { rows: 1 } }); return; } c.yakata(T, c, 28, 26); },
    pass: { trees: 60, half: 13, wall: { t: 2.2, h: 4.6 }, tower: { roof: 'hip', s: 5 }, marks: (T, at) => { if (!T.early) L.tenshu(T, ...at(7, 0), 8); else L.hall(T, ...at(7, 0), 10, { roof: [128, 102, 72], wall: [150, 110, 74] }); } },
};
// 吐蕃：没有城墙；山脊上白墙红檐的宗堡、平顶白屋、金顶寺；牧区是黑牦牛帐
const tibHouse = H('flat', 6.4, 5.2, [[[214, 200, 172], 5], [[196, 178, 146], 3]], [234, 228, 214], 2.6, 0, FACE.tibet), black = H('tent', 7, 5.6, [[[62, 54, 48], 5], [[78, 66, 56], 2]], null, 1, 1.7);
const TIBET = {
    era: 640, soil: [170, 152, 116], road: [188, 168, 128], hill: [140, 126, 90], wall: { t: 2.6, h: 5, c: [226, 220, 206], fc: [222, 214, 198], f: FACE.tibet, c2: [186, 170, 140], top: 'walk' }, tower: { s: 5, h: 8, c: [224, 218, 204], fc: [220, 212, 196], f: FACE.tibet }, gate: { w: 7, d: 5, h: 7, c: [226, 220, 206], fc: [220, 212, 196], roof: [214, 168, 70], kind: 'hip' }, house: tibHouse, trees: [12, [110, 124, 66]],
    crag(T, x, y, rx, ry, h) { const F = T.F; T.reserve(x, y, rx, ry); F.box(x, y, rx, ry, 0, (u, v, X, Y) => { const e = Math.hypot(u / rx, v / ry) + (noise(X / 3, Y / 3, 7) - .5) * .28; if (e > 1) return null; const n = noise(X * .8, Y * .8, 3), k = Math.min(1, (1 - e) / .55); return [h * k * k * (3 - 2 * k) + n * .8 * k, 150 * (.8 + .35 * n), 134 * (.8 + .35 * n), 106 * (.8 + .35 * n), Math.min(1, (1 - e) * 9)]; }, { c: [134, 118, 92], p: 0 }); const old = F.lift; F.lift = () => h * .92; L.dzong(T, x, y, rx * 1.35, { gold: !T.early }); F.lift = old; },
    mid(T, c) { std(T, c, { loop: blob(48, 42, 14, .12, T.rnd), gates: [S, E, W], wall: null, inner: .74, wild: .2, street: T => { T.path(ring(18, 14, 20).map(([x, y]) => [x + 2, y + 14]), 1.1, 'road', true); T.organic([2, 14], [S, E, W, -.5, -2.6], 4, .8); }, marks: T => { c.crag(T, -6, -24, 24, 15, 7); L.dzong(T, 2, 14, 14, { gold: true }); L.chorten(T, -30, 6, 6); L.chorten(T, 32, -6, 6); } }); },
    small(T, c) { std(T, c, { loop: blob(38, 34, 12, .14, T.rnd), gates: [S, E], wall: null, inner: .7, wild: .2, street: T => T.organic([0, 9], [S, E, W, -.4], 4, .8), marks: T => { c.crag(T, T.v % 2 ? -8 : 8, -17, 19, 12, 6); L.chorten(T, T.v % 2 ? 20 : -20, 6, 6); } }); },
    camp(T, c) { std(T, c, { loop: blob(29, 26, 12, .16, T.rnd), gates: [S], wall: null, inner: .5, wild: .4, exits: false, street: T => { if (T.v % 3 === 0) T.organic([0, 6], [S, E, W], 3, .7); }, fill: T.v % 3 === 0 ? { rows: 2 } : null, marks: T => { if (T.v % 3 === 0) { c.crag(T, 0, -12, 15, 10, 5); return; } T.scatter(black, 13, { inset: 1, pad: 2.2, rot: .2 }); L.corral(T, 22, 20, 5.5, { n: 10 }); if (!T.early && T.v % 3 === 1) L.chorten(T, -19, -17, 6); else L.ovoo(T, -19, -17, 2.4); for (let i = 0; i < 12; i++) { const a = hash(i, 2, T.seed) * 6.28, q = 24 + hash(i, 4, T.seed) * 10; T.F.box(Math.cos(a) * q, Math.sin(a) * q * .9, .8, .4, a, () => [1.1, 56, 46, 40]); } }, trees: null }); },
    pass: { trees: 3, rock: [164, 148, 120], marks: (T, at) => L.dzong(T, ...at(0, 0), 12) },
};
// 西域：绿洲圆城、泥平顶、方座佛塔、坎儿井一串井口、白杨与葡萄田
const WESTERN = {
    era: 1000, soil: [208, 182, 136], road: [220, 196, 150], hill: [176, 150, 110], wall: { t: 3.6, h: 4.8, c: [214, 186, 138], fc: [194, 164, 116], c2: [202, 174, 126], top: 'walk' }, tower: { every: 13, s: 5, h: 5.8, c: [214, 186, 138], fc: [192, 162, 114], shape: 'round' }, gate: { w: 7.4, d: 5, h: 5.6, c: [210, 182, 134], fc: [190, 160, 112], kind: 'flat' },
    house: H('flat', 6, 5, [[[214, 188, 142], 5], [[204, 174, 126], 3]], [200, 170, 122], 2.1), trees: [[20, [96, 124, 58], 'cypress', { r: 1.2 }], [12, [104, 126, 60]]],
    holy(T, x, y, s) { if (T.early) L.stupa(T, x, y, s, { sq: true, c: [224, 208, 172], tip: [196, 150, 84] }); else { L.tomb(T, x, y, s * .9, { c: [214, 190, 146], dome: [84, 148, 138] }); L.minaret(T, x + s * .8, y, 1.1, 9, [210, 180, 130], [84, 148, 138]); } },
    oasis(T, x, y) { for (let i = 0; i < 4; i++) plot(T, x + (i & 1) * 8, y + (i >> 1) * 6.4, 7, 5.4, 0, i % 3 ? [112, 132, 62] : [140, 142, 72], .9); },
    mid(T, c) { c.small(T, c, 45, 42); },
    small(T, c, rx = 35, ry = 33) { std(T, c, { loop: T.v % 3 === 1 ? blob(rx, ry, 11, .1, T.rnd) : ring(rx, ry, 30), gates: T.v % 2 ? [S, N] : [E, W, S], street: T => { T.path(ring(rx * .5, ry * .5, 20), .7, 'road', true); T.radial(6, .3, [], .75, rx * .2); }, marks: T => { c.holy(T, 0, 0, 11); L.karez(T, [-rx - 4, -ry * .8], [-rx * 1.5, -ry * 1.35], 5); c.oasis(T, rx * .98, ry * .72); } }); },
    camp(T, c) { std(T, c, { loop: T.v % 2 ? rect(19, 18) : ring(21, 19, 22), gates: [S], tower: { corner: T.v % 2 === 1, every: T.v % 2 ? 0 : 15, s: 4.4, h: 5.6, c: c.wall.c, fc: c.wall.fc, shape: 'round' }, gate: { ...c.gate, w: 6, d: 4 }, street: T => T.grid([0], [-6, 7], .8), marks: T => { c.oasis(T, 24, 5); L.karez(T, [-24, -14], [-40, -24], 5); if (T.v % 3 === 0) c.holy(T, -28, 13, 7); }, trees: [14, [96, 124, 58], 'cypress'] }); },
    pass: { trees: 3, rock: [190, 160, 118], marks: (T, at) => WESTERN.holy(T, ...at(8, 0), 6) },
};
// 河中：三重城（堡、内城、外城）。早期粟特土堡，伊斯兰化后松石蓝圆顶与高门
const CENTRAL_ASIA = {
    era: 750, soil: [198, 170, 126], road: [212, 186, 142], hill: [160, 140, 98], wall: { t: 3.4, h: 5, c: [206, 176, 130], fc: [184, 152, 108], c2: [192, 162, 118] }, tower: { every: 10, s: 4, h: 5.8, c: [206, 176, 130], fc: [182, 150, 106], shape: 'round' }, gate: { w: 7, d: 5, h: 7, c: [206, 176, 130], fc: [186, 156, 112], kind: 'twin', ts: 4 },
    house: { ...H('court', 7.4, 6.6, [[[208, 180, 134], 5], [[194, 166, 122], 3]], [194, 162, 116], 2.2), yard: [104, 124, 62] }, trees: [18, [92, 118, 56]],
    ark(T, x, y, r) { L.citadelTell(T, x, y, r, { c: [204, 172, 126] }); },
    big(T, c) { c.mid(T, c); },
    mid(T, c) { std(T, c, { loop: blob(48, 43, 16, .08, T.rnd), gates: [S, E, W, N], street: T => { T.organic([4, 4], [S, E, W, N, .8, 2.4], 6, .8); }, marks: T => { inner(T, shift(blob(27, 24, 12, .06, T.rnd), 3, -2), { wall: { ...c.wall, t: 2.4, h: 4.4 }, tower: { ...c.tower, every: 9, s: 3.2 }, gate: { ...c.gate, w: 5.6 } }, [S, E, W]); c.ark(T, -29, -17, 11); if (T.early) { L.fireTemple(T, 6, -8, 10); L.stupa(T, 26, 24, 7, { sq: true, c: [220, 200, 160] }); } else { for (const [a, b, r] of [[-9, 0, 0], [9, 0, 0]]) L.mosqueIwan(T, 4 + a, -2, 14, { c: [208, 178, 130] }); T.plaza(4, 11, 6, 4, 0, [214, 190, 150]); L.tomb(T, 28, 22, 9, { dome: [58, 154, 160], c: [210, 180, 132], wall: [120, 160, 150] }); L.bazaar(T, [-2, 24], [16, 26], 3.4); } } }); },
    small(T, c) { std(T, c, { loop: T.v % 2 ? rect(35, 32, 6) : blob(37, 33, 13, .08, T.rnd), gates: T.v % 2 ? [S, N] : [S, E, W], street: T => T.organic([2, 4], [S, E, W, N], 6, .8), marks: T => { c.ark(T, T.v % 2 ? 19 : -19, -14, 8.6); if (T.early) L.fireTemple(T, 4, 0, 9); else L.mosqueIwan(T, 4, 2, 15, { c: [208, 178, 130] }); } }); },
    camp(T, c) { std(T, c, { loop: rect(20, 20), gates: [E], wall: { ...c.wall, t: 3, h: 5.6, f: FACE.columns, fc: [206, 176, 130] }, tower: { corner: true, every: 13, s: 4, cs: 6, h: 6.4, ch: 8, c: c.wall.c, fc: c.wall.fc, shape: 'round' }, gate: { ...c.gate, w: 5 }, street: T => T.grid([-2], [0], 1.2), marks: T => { L.keepSquare(T, 0, -8, 9, { c: [210, 180, 132], h: 7, shape: 'round' }); T.scatter(H('yurt', 5, 5, [[[224, 214, 192], 1]], null), 0); } }); },
    pass: { trees: 4, marks: (T, at) => L.keepSquare(T, ...at(8, 0), 7, { c: [208, 178, 130], h: 7 }) },
};
export default { CENTRAL, WEI, JIANGNAN, BASHU, HUGUANG, VIETNAMESE, HEXI, NORTHEAST, XIANBEI, MONGOL, KOREA, JAPAN, TIBET, WESTERN, CENTRAL_ASIA };
