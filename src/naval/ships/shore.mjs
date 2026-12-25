/**
 * 岸：地形高度场、林子、营寨。出样图和进游戏用同一份，只管三角面。
 */
import { mul, noise, fbm, clamp as cl, step as sm } from './mesh.mjs';
const jit = (r, k) => (r() - .5) * k;
/** 岸：高度场 h(x,y)，大于 0 是陆地；沙滩、草坡、岩壁、林子一层层上去 */
export function land(mesh, h, box, r, { cell = 5, trees = 1, sand = [176, 156, 116], grass = [116, 124, 68], rock = [128, 118, 100], tree = [86, 104, 54] } = {}) {
    const nx = Math.ceil((box[2] - box[0]) / cell), ny = Math.ceil((box[3] - box[1]) / cell), H = new Float32Array((nx + 1) * (ny + 1)), at = (i, j) => H[Math.min(ny, Math.max(0, j)) * (nx + 1) + Math.min(nx, Math.max(0, i))];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) H[j * (nx + 1) + i] = h(box[0] + i * cell, box[1] + j * cell);
    const P = (i, j) => [box[0] + i * cell, box[1] + j * cell, Math.max(-1.5, at(i, j))], N = (i, j) => { const a = at(i + 1, j) - at(i - 1, j), b = at(i, j + 1) - at(i, j - 1), l = Math.hypot(a, b, 2 * cell); return [-a / l, -b / l, 2 * cell / l]; };
    const col = (i, j) => { const z = at(i, j), n = N(i, j), [x, y] = P(i, j), q = fbm(x * .05, y * .05, 41), a = sm(1.2, 4.2, z + (q - .5) * 3), s = sm(.80, .62, n[2] + (q - .5) * .16); const m = k => { const g = sand[k] * (1 - a) + grass[k] * a; return (g * (1 - s) + rock[k] * s) * (.80 + .42 * q); }; return [m(0), m(1), m(2)]; };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if (Math.max(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)) < -.6) continue; const c = [col(i, j), col(i + 1, j), col(i + 1, j + 1), col(i, j + 1)], p = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], n = [N(i, j), N(i + 1, j), N(i + 1, j + 1), N(i, j + 1)]; mesh.tri(p[0], p[1], p[2], c[0], 8, n[0], n[1], n[2], [i * 3, j * 3], [i * 3 + 3, j * 3], [i * 3 + 3, j * 3 + 3], c[1], c[2]); mesh.tri(p[0], p[2], p[3], c[0], 8, n[0], n[2], n[3], [i * 3, j * 3], [i * 3 + 3, j * 3 + 3], [i * 3, j * 3 + 3], c[2], c[3]); }
    const T = Math.round(nx * ny * .11 * trees); for (let k = 0; k < T; k++) { const x = box[0] + r() * (box[2] - box[0]), y = box[1] + r() * (box[3] - box[1]), z = h(x, y); if (z < 3.4 || fbm(x * .022, y * .022, 44) < .47) continue; const s = 3.0 + r() * 3.2, c = mul(tree, .74 + r() * .55); mesh.ball(x, y, z + s * .62, s * .62, c, 7, 8, .92); mesh.ball(x + jit(r, s * .7), y + s * .28, z + s * .40, s * .46, mul(c, .86), 6, 8, .9); }
}
/** 岸上营寨：木栅、望楼、帐篷 */
export function camp(mesh, h, x, y, w, d, r, c = [196, 176, 134], flag = [150, 40, 34], palis = true) { for (let i = 0; i < w * d / 130; i++) { const a = x + jit(r, w), b = y + jit(r, d), z = h(a, b); if (z < 1) continue; const s = 3.4 + r() * 1.6, k = mul(c, .82 + r() * .3); for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const p = [a + (u - v) * s * .5, b + (v + u) * s * .5, z], q = [a + (u + v) * s * .5, b + (v - u) * s * .5, z]; mesh.tri(p, q, [a, b, z + s * .85], k, 3, 0, 0, 0, [0, 0], [4, 0], [2, 4]); } } if (palis) for (let i = 0; i < w; i += 1.6) { const a = x - w / 2 + i, b = y + d / 2 + 5, z = h(a, b); if (z > .4) mesh.beam([a, b, z], [a, b, z + 3.2 + r()], .42, [104, 78, 52], .3); } for (let i = 0; i < 4; i++) { const a = x + (i - 1.5) * w / 3.4, b = y + d / 2 + 2, z = h(a, b); if (z < .4) continue; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) mesh.beam([a + u * 1.8, b + v * 1.8, z], [a + u * 1.3, b + v * 1.3, z + 9], .25, [98, 74, 50]); mesh.box(a, b, z + 9, 4, 4, 1.4, [124, 94, 62], 0, 1); mesh.beam([a, b, z + 9], [a, b, z + 17], .14, [90, 68, 46]); mesh.quad([a, b, z + 16.6], [a + 5, b + .6, z + 16.2], [a + 5, b + .6, z + 13.4], [a, b, z + 13.6], flag, 9); } }
export const smooth = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); }, rough = (x, y, k = 1) => (fbm(x * .012, y * .012, 47) - .5) * 60 * k + (fbm(x * .05, y * .05, 48) - .5) * 10 * k;
/** 距岸 d 米（正＝陆上）→ 高度：先缓后陡 */
export const rise = (d, top, run) => d < 0 ? Math.max(-3, d * .12) : Math.min(1.2, d * .12) + top * smooth(4, run, d);

