/**
 * 码头：跟城同一套倾斜俯视、同一个方向的光。
 *   - 原点在岸线上，u 朝海、v 沿岸；方位 dir 0～15（0＝东，顺时针每档 22.5°，屏幕上看到的角度）。
 *   - 仓房的屋顶、墙色取自本文化的民居，码头形制和船按下面 STYLE 分地方。
 *   - 出一张图（岸上的地面和建筑合在一起），由 bake-ports.mjs 批量写到 public/SUCAI_CITY/port/。
 */
import { Field, FACE, YK, noise, sm, rng, strSeed, segDist } from './field.mjs';
import { Town } from './town.mjs';
import { CULTURES } from './cultures.mjs';
const PI = Math.PI, TAU = PI * 2, mul = (c, m) => c.map(v => v * m);
const PLANK = [152, 122, 82], DARK = [112, 84, 56], STONE = [176, 168, 150], SAND = [206, 188, 146], ROPE = [196, 176, 132];
export const PORT_DIM = { l: { W: 92, H: 88, hw: 23, len: 21 }, s: { W: 70, H: 68, hw: 15, len: 16 } };

// ── 船 ──
/** L 长、k 宽长比、h 船舷高、sheer 首尾翘起、hull/deck 色、stern 船尾宽（0 尖尾，1 方尾）、oars、castle 船楼、sails [[位置, 宽, 高, 样式, 色]] */
const SHIPS = {
    junk: { L: 14, k: .30, h: 1.5, sheer: 1.5, hull: [112, 78, 50], deck: [172, 138, 94], stern: .8, castle: 1.6, sails: [[.24, 5.2, 9.5, 'batten', [186, 138, 86]], [-.28, 4.0, 7.4, 'batten', [178, 130, 80]]] },
    matboat: { L: 11, k: .28, h: 1.2, sheer: .9, hull: [122, 88, 56], deck: [172, 140, 96], stern: .7, sails: [[.05, 4.6, 7.6, 'square', [206, 186, 140]]] },
    sampan: { L: 6.4, k: .30, h: .8, sheer: .6, hull: [118, 86, 54], deck: [166, 134, 92], stern: .7, awning: [136, 112, 72] },
    hanseon: { L: 12, k: .34, h: 1.6, sheer: .7, hull: [140, 104, 66], deck: [186, 152, 106], stern: .9, sails: [[.20, 4.2, 8.4, 'batten', [206, 178, 126]], [-.24, 3.4, 6.6, 'batten', [200, 170, 118]]] },
    wasen: { L: 12, k: .30, h: 1.4, sheer: 1.1, hull: [150, 114, 72], deck: [192, 160, 112], stern: .8, sails: [[.02, 5.6, 8.6, 'seam', [234, 228, 210]]] },
    jong: { L: 14, k: .28, h: 1.6, sheer: 1.7, hull: [104, 72, 48], deck: [166, 130, 88], stern: .5, castle: 1.1, sails: [[.22, 5.0, 8.4, 'tanja', [208, 176, 122]], [-.24, 4.2, 7.0, 'tanja', [196, 160, 108]]] },
    prahu: { L: 9, k: .20, h: .9, sheer: .9, hull: [110, 76, 50], deck: [160, 126, 84], stern: 0, outrigger: true, sails: [[.05, 4.0, 6.2, 'tanja', [214, 188, 138]]] },
    dhow: { L: 13, k: .30, h: 1.5, sheer: 1.2, hull: [124, 86, 54], deck: [178, 142, 96], stern: .7, castle: .8, sails: [[.10, 7.6, 10.5, 'lateen', [232, 224, 202]]] },
    trireme: { L: 17, k: .15, h: 1.1, sheer: 1.3, hull: [108, 66, 44], deck: [178, 142, 96], stern: .15, oars: 9, sails: [[.08, 4.8, 7.0, 'square', [226, 214, 186]]] },
    galley: { L: 17, k: .16, h: 1.2, sheer: 1.0, hull: [118, 70, 46], deck: [182, 146, 100], stern: .3, oars: 9, castle: .7, sails: [[.14, 7.2, 9.4, 'lateen', [232, 222, 198]]] },
    corbita: { L: 13, k: .36, h: 1.8, sheer: 1.4, hull: [120, 82, 52], deck: [182, 146, 98], stern: .4, castle: 1.0, sails: [[.05, 6.0, 9.0, 'square', [234, 226, 204]]] },
    cog: { L: 12, k: .38, h: 2.0, sheer: .9, hull: [104, 74, 50], deck: [172, 138, 94], stern: .8, castle: 2.0, sails: [[.02, 6.0, 9.4, 'square', [228, 218, 192]]] },
    carrack: { L: 16, k: .33, h: 2.3, sheer: 1.6, hull: [98, 66, 44], deck: [170, 134, 90], stern: .8, castle: 2.6, sails: [[.26, 4.6, 8.4, 'square', [236, 230, 210]], [-.04, 6.2, 11, 'square', [238, 232, 214]], [-.34, 4.6, 7.0, 'lateen', [230, 220, 196]]] },
    longship: { L: 15, k: .19, h: 1.0, sheer: 2.0, hull: [104, 72, 46], deck: [162, 128, 86], stern: 0, oars: 7, sails: [[.02, 5.6, 7.4, 'stripe', [222, 210, 184], [158, 58, 46]]] },
    rowboat: { L: 6, k: .30, h: .8, sheer: .5, hull: [116, 84, 54], deck: [168, 136, 94], stern: .5 },
    curragh: { L: 7, k: .30, h: .9, sheer: .7, hull: [78, 62, 48], deck: [140, 114, 80], stern: .4, sails: [[.05, 3.4, 5.6, 'square', [198, 172, 128]]] },
    canoe: { L: 8.4, k: .15, h: .7, sheer: .5, hull: [110, 78, 50], deck: [158, 122, 80], stern: 0 },
};
function ship(T, x, y, rot, name, { sail = true, k = 1 } = {}) {
    const o = SHIPS[name], L = o.L * k, w = L * o.k, R = L / 2, C = Math.cos(rot), S = Math.sin(rot), at = (u, v) => [x + u * C - v * S, y + u * S + v * C], F = T.F;
    if (o.oars) for (let i = 0; i < o.oars; i++) for (const s of [-1, 1]) { const u = (i / (o.oars - 1) - .5) * L * .66, [a, b] = at(u, s * (w / 2 + .9)); F.box(a, b, .11, 1.1, rot + s * .22, () => [.34, 176, 146, 100]); }
    if (o.outrigger) for (const s of [-1, 1]) { const [a, b] = at(0, s * (w / 2 + 1.5)); F.box(a, b, L * .32, .2, rot, () => [.5, 178, 150, 100]); for (const q of [-.18, .18]) { const [c, d] = at(q * L, s * (w / 2 + .8)); F.box(c, d, .12, .9, rot, () => [.6, 150, 120, 78]); } }
    F.box(x, y, R, w / 2, rot, (u, v) => {
        const t = u / R, half = w / 2 * (t > 0 ? Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.3))) : o.stern + (1 - o.stern) * Math.sqrt(Math.max(0, 1 - Math.pow(-t, 2.6)))), e = half - Math.abs(v); if (e < 0 || (t < -.97 && o.stern > 0)) return null;
        const h = o.h * (.92 + .08 * k) + o.sheer * t * t * (t < 0 ? 1.1 : 1), rim = e < .34 || t < -.90;
        if (rim) return [h, ...mul(o.hull, 1.18)];
        if (o.castle && t < -.56) return [h + o.castle * .6, ...mul(o.deck, .94)];
        if (o.awning && Math.abs(t) < .34) return [h + 1.0 * Math.sqrt(Math.max(0, 1 - (v / half) ** 2)), ...mul(o.awning, .9 + .2 * noise(u * 3, v * 3, 2))];
        const m = (Math.abs(((u * 1.5) % 1 + 1) % 1) < .22 ? .78 : 1) * (.94 + .1 * noise(u * 2, v * 2, 4)); return [h * .55, ...mul(o.deck, m)];
    }, { c: o.hull, p: FACE.plain });
    if (!o.sails) return;
    // 帆面大致朝南北，从南边斜看下来才认得出是船；停靠的只留桅杆和收起的帆
    const near = Math.atan2(Math.sin(rot + PI / 2), Math.cos(rot + PI / 2)), a0 = Math.abs(Math.cos(near)) > .72 ? near : (Math.cos(near) * Math.sin(near) >= 0 ? .62 : -.62);
    for (const [p, sw, sh, kind, c, c2] of o.sails) {
        const [mx, my] = at(p * L, 0), H = sh * k + o.h, W = sw * k;
        F.box(mx, my, .17, .17, 0, () => [H + .8, 104, 78, 52]);
        if (!sail) { F.box(mx, my, W * .5, .26, rot + (kind === 'lateen' ? .25 : PI / 2), u => [o.h + 1.5 + (kind === 'lateen' ? (u / W + .5) * 2.2 : 0), ...mul(c, .92)], { c: mul(c, .72), p: 0 }); continue; }
        F.box(mx + .1, my + .25, W / 2, .24, a0, u => {
            const t = u / (W / 2); let h = H, m = 1;
            if (kind === 'lateen') h = o.h + .6 + (H - o.h) * (t + 1) / 2; else if (kind === 'batten') h = H - 1.6 * (t + 1) / 2 * (t > 0 ? 1.2 : .4); else if (kind === 'tanja') h = H - 1.4 * (t + 1) / 2; else h = H - .35 * t * t;
            return [h, ...mul(c, m)];
        }, { c: kind === 'stripe' ? c2 : mul(c, 1.12), p: kind === 'batten' ? FACE.brick : FACE.plain });
        if (kind === 'stripe') for (const q of [-.34, 0, .34]) F.box(mx + .1 + Math.cos(a0) * q * W, my + .25 + Math.sin(a0) * q * W, W * .07, .30, a0, () => [H - .1, ...c], { c: mul(c, 1.12), p: 0 });
    }
}

// ── 码头构件（都用 u 朝海、v 沿岸的局部坐标） ──
class Harbor extends Town {
    constructor(tier, seed, dir) {
        super('stockade', seed); const d = PORT_DIM[tier]; this.F = new Field(d.W, d.H, .54); this.tier = tier; this.hw = d.hw; this.len = d.len;
        const a = dir / 16 * TAU; this.th = Math.atan2(Math.sin(a) / YK, Math.cos(a)); this.C = Math.cos(this.th); this.S = Math.sin(this.th);
    }
    at(u, v) { return [u * this.C - v * this.S, u * this.S + v * this.C]; }
    uv(x, y) { return [x * this.C + y * this.S, -x * this.S + y * this.C]; }
    /** 岸上的场地，边上慢慢淡掉，跟地图的土接上 */
    yard(c, back, a0 = .92) { const hw = this.hw; this.F.ground((x, y) => { const [u, v] = this.uv(x, y); if (u > 2.4) return null; const n = noise(x / 3, y / 3, 6), a = a0 * sm(u, -back - 3 + n * 4, -back + 2 + n * 2) * (1 - sm(Math.abs(v) + n * 4, hw - 3, hw + 3)); return a > .01 ? [...mul(c, .84 + .26 * noise(x / 1.6, y / 1.6, 3)), a] : null; }); }
    /** 直立的岸壁：石砌或木桩 */
    quay(c, { wood = false, h = 1.1, u0 = -2.6, u1 = 2.4, step = 0 } = {}) {
        const hw = this.hw - 1.5, [x, y] = this.at((u0 + u1) / 2, 0);
        this.F.box(x, y, (u1 - u0) / 2, hw, this.th, (p, v, X, Y) => {
            const e = Math.min((u1 - u0) / 2 - p, hw - Math.abs(v)), n = noise(X * 1.5, Y * 1.5, 4); if (hw - Math.abs(v) < 1.6 * (1 - (p + 2.5) / 5) * n) return null;
            const nk = step && Math.abs(((v + 60) % step) - step / 2) < 1.5 ? Math.max(.12, 1 - Math.max(0, p - (u1 - u0) / 2 + 2.2) * .5) : 1;
            const line = wood ? (((v * 1.3) % 1 + 1) % 1 < .2 ? .74 : 1) : ((((v * .62) % 1 + 1) % 1 < .12 || ((p * .62) % 1 + 1) % 1 < .12) ? .84 : 1);
            return [h * nk, ...mul(c, (e < .5 ? 1.14 : .95) * line * (.90 + .2 * n))];
        }, { c: mul(c, .82), p: wood ? FACE.stake : FACE.brick });
    }
    /** 台阶伸进水里（印度河埠、恒河阶） */
    ghat(c, hw, n = 5) { for (let i = 0; i < n; i++) { const u = -1 + i * 1.15, [x, y] = this.at(u, 0); this.F.box(x, y, .62, hw - i * .5, this.th, (p, v) => [1.9 - i * .36, ...mul(c, (p > .3 ? 1.12 : .94) * (.93 + .12 * noise(v, i, 2)))], { c: mul(c, .8), p: 0 }); } }
    /** 栈桥：木板横铺、桥桩露出水面 */
    pier(v, u0, u1, w = 2.6, c = PLANK, { head = 0, h = 1.15 } = {}) {
        const seg = (cu, cv, hu, hv) => { const [x, y] = this.at(cu, cv); this.F.box(x, y, hu, hv, this.th, (p, q, X, Y) => { const e = hv - Math.abs(q), pl = (((p * 1.35) % 1 + 1) % 1) < .2 ? .70 : 1; return [h, ...mul(c, (e < .28 ? .78 : pl) * (.86 + .28 * noise(X * 2.2, Y * 2.2, 5)))]; }, { c: mul(c, .62), p: FACE.stake }); };
        seg((u0 + u1) / 2, v, (u1 - u0) / 2, w / 2); if (head) seg(u1 - w / 2, v, w / 2, head);
        for (let u = u0 + 2; u <= u1; u += 3.4) for (const s of [-1, 1]) { const [x, y] = this.at(u, v + s * (w / 2 + .1)); this.F.box(x, y, .26, .26, 0, () => [h + .8, ...DARK]); }
    }
    /** 防波堤：沿折线垒石；rough 为抛石，否则为砌石堤面 */
    mole(P, w, c, { h = 1.5, rough = false, arcade = false } = {}) {
        const Q = P.map(([u, v]) => this.at(u, v)), xs = Q.map(q => q[0]), ys = Q.map(q => q[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        this.F.box(cx, cy, (Math.max(...xs) - Math.min(...xs)) / 2 + w, (Math.max(...ys) - Math.min(...ys)) / 2 + w, 0, (a, b, x, y) => {
            let d = 1e9; for (let i = 0; i + 1 < Q.length; i++) d = Math.min(d, segDist(x, y, Q[i], Q[i + 1])); const n = noise(x * 1.3, y * 1.3, 7), e = w / 2 + (rough ? (n - .5) * 1.8 : 0) - d; if (e < 0) return null;
            if (rough) return [h * Math.min(1, .35 + e * .7) * (.7 + .6 * n), ...mul(c, .72 + .5 * n)];
            return [h + (e < .4 ? .45 : 0), ...mul(c, (e < .4 ? 1.12 : .94) * (.90 + .2 * n) * ((((x + y) * .5 % 1) + 1) % 1 < .1 ? .88 : 1))];
        }, { c: mul(c, .84), p: rough ? 0 : arcade ? FACE.arcade : FACE.brick });
    }
    arc(r, a0, a1, uc = 0, vc = 0, n = 9) { return Array.from({ length: n }, (_, i) => { const a = a0 + (a1 - a0) * i / (n - 1); return [uc + Math.cos(a) * r, vc + Math.sin(a) * r]; }); }
    light(u, v, s, c, h) { const [x, y] = this.at(u, v); this.block(x, y, s * 1.5, s * 1.5, 0, h * .34, c, { c: mul(c, .92), p: FACE.brick }); this.block(x, y, s, s, 0, h * .72, mul(c, 1.04), { c: mul(c, .96), p: FACE.brick }); this.drum(x, y, s * .34, h, c, { c: mul(c, .9), p: 0 }); this.dome(x, y, s * .26, h + .2, [246, 176, 72], 1.2); }
    store(u, v, w, d, h, q, along = true) { const [x, y] = this.at(u, v); this.house(x, y, w, d, this.th + (along ? PI / 2 : 0), h, q); }
    /** 船棚：一排窄长的坡屋顶，从岸上伸到水里（希腊、迦太基的战船坞；北欧的船屋） */
    sheds(n, u0, u1, w, col, wall, v0 = 0) { for (let i = 0; i < n; i++) { const [x, y] = this.at((u0 + u1) / 2, v0 + (i - (n - 1) / 2) * w); this.roof(x, y, u1 - u0, w * .94, this.th, 1.9, 1.3, mul(col, i % 2 ? .95 : 1.03), 'gable', { c: wall, p: FACE.columns }); } }
    crane(u, v) { const [x, y] = this.at(u, v), [a, b] = this.at(u + 2.4, v); this.block(x, y, 3.2, 3.0, this.th, 3.4, [128, 98, 66], { c: [120, 90, 60], p: FACE.timber }); this.roof(x, y, 3.8, 3.4, this.th, 3.6, 2.2, [122, 92, 66], 'gable', { c: [120, 90, 60], p: FACE.timber }); this.wallSeg([x, y], [a, b], { t: .4, h: 6.6, c: [96, 72, 48], top: 'none', f: 0 }); }
    goods(n, c = [[176, 138, 88], [150, 110, 70], [196, 180, 140]]) { for (let i = 0; i < n; i++) { const [x, y] = this.at(-1.8 + this.rnd() * 3.2, (this.rnd() - .5) * 2 * (this.hw - 4)); if (this.F.zAt(x, y) > 1.4) continue; const s = .8 + this.rnd() * .7; this.F.box(x, y, s / 2, s / 2, this.rnd(), () => [2.0, ...c[i % c.length]]); } }
    boat(name, u, v, turnBy = 0, o) { const [x, y] = this.at(u, v); ship(this, x, y, this.th + turnBy, name, o); }
}

// ── 各地样式 ──
/** ships：靠岸的、泊在外面张着帆的、小船。early 换成同文化早期的船 */
const STYLE = {
    /** 中原、江南、湖广、东北、越南：条石埠头带踏步，木栈桥，硬帆船 */
    cn: (H, k) => { H.yard([184, 168, 132], 9); H.quay([170, 162, 146], { step: 9 }); const n = k.big ? 3 : 2; for (let i = 0; i < n; i++) H.pier((i - (n - 1) / 2) * H.hw * .72, 2, H.len - (i % 2) * 4, 2.4, PLANK, { head: i % 2 ? 0 : 3 }); H.row(k, n + 1); if (k.big) H.watch(-6, H.hw - 4); H.goods(9); const s = H.early ? 'matboat' : 'junk'; H.moor(n, s, H.early ? 'matboat' : 'sampan'); H.offing(k, s); H.small(k, 'sampan'); },
    /** 日本：抛石筑岛做波止，木栈桥，白墙仓 */
    jp: (H, k) => { H.yard([190, 176, 142], 9); H.quay([150, 148, 140], { h: .9 }); H.mole(H.arc(H.len * .95, -1.18, -.30, 0, 0), 3.4, [142, 142, 136], { rough: true, h: 1.8 }); H.pier(H.hw * .18, 2, H.len - 3, 2.3, PLANK, { head: 2.8 }); if (k.big) H.pier(-H.hw * .32, 2, H.len - 9, 2.1); H.row(k, k.big ? 4 : 3, { k: 'gable', w: 6.4, d: 4.4, roof: [[[96, 100, 104], 1]], wall: [228, 224, 214], h0: 2.6, rh: 1.6 }); H.goods(7); H.boat('wasen', H.len * .5, H.hw * .18 + 4, 0, { sail: false }); H.boat('sampan', H.len * .4, H.hw * .18 - 3.2, .1); H.offing(k, 'wasen'); H.small(k, 'sampan'); },
    /** 朝鲜半岛：阶梯石砌船艙，平底船 */
    kr: (H, k) => { H.yard([192, 172, 134], 9); H.quay([182, 176, 162], { step: 7 }); H.mole([[1, -H.hw + 3], [H.len * .62, -H.hw + 5]], 3.4, [174, 168, 154]); H.pier(H.hw * .2, 2, H.len - 3, 2.3); H.row(k, k.big ? 4 : 3); H.goods(6); H.boat('hanseon', H.len * .5, H.hw * .2 + 4.4, 0, { sail: false }); H.boat('sampan', H.len * .5, H.hw * .2 - 3.2, 0); H.offing(k, 'hanseon'); H.small(k, 'sampan'); },
    /** 南洋、缅、高棉、孟加拉：竹栈道串着水上高脚屋，斜桁帆船 */
    sea: (H, k) => { H.yard(SAND, 7, .8); const n = k.big ? 3 : 2; for (let i = 0; i < n; i++) { const v = (i - (n - 1) / 2) * H.hw * .8, L = H.len - 3 - (i % 2) * 4; H.pier(v, -2, L, 1.7, [176, 148, 100], { h: 1.0 }); for (let j = 0; j < (k.big ? 3 : 2); j++) H.store(4 + j * 5.2, v + (j % 2 ? 3.4 : -3.4), 5, 4, { ...k.house, h0: 2.6 }, .5, false); } H.row(k, 3); H.boat('prahu', H.len - 3, H.hw * .1, .2, { sail: false }); H.offing(k, 'jong'); H.small(k, 'prahu'); },
    /** 印度：石阶河埠，岸上小神龛，三角帆船 */
    ind: (H, k) => { H.yard([204, 178, 132], 9); H.ghat([200, 176, 136], H.hw * .62); H.pier(H.hw * .74, 0, H.len - 3, 2.4, PLANK, { head: 2.8 }); H.row(k, 4); const [x, y] = H.at(-4.6, 0); H.block(x, y, 4.2, 4.2, 0, 2.6, [206, 180, 138], { c: [190, 162, 120], p: FACE.columns }); H.cone(x, y, 1.9, 2.8, 4.4, [198, 170, 126]); H.boat('dhow', H.len * .5, H.hw * .74 - 4.2, 0, { sail: false }); H.boat('rowboat', 8.5, -4, 1.3); H.offing(k, 'dhow'); H.small(k, 'rowboat'); },
    /** 西亚、北非、埃及、波斯、突厥：石岸平顶仓，三角帆 */
    arab: (H, k) => { H.yard([208, 184, 138], 10); H.quay([198, 178, 140]); H.mole(H.arc(H.len * .92, .32, 1.15), 3.2, [194, 174, 138]); const [x, y] = H.at(...H.arc(H.len * .92, .32, 1.15)[0]); H.tower(x, y, 4, 5, { c: [200, 178, 140], shape: H.early ? 'square' : 'round' }); H.pier(-H.hw * .30, 2, H.len - 4, 2.4); H.row(k, k.big ? 5 : 3); H.goods(9); const s = H.early ? 'corbita' : 'dhow'; H.boat(s, H.len * .48, -H.hw * .30 - 4.6, 0, { sail: false }); H.boat('rowboat', H.len * .4, -H.hw * .30 + 3.2, 0); H.offing(k, s); H.small(k, 'rowboat'); },
    /** 希腊诸邦：双臂防波堤合抱，成排船棚停三列桨战船 */
    gr: (H, k) => { H.yard([206, 190, 152], 9); H.quay([200, 188, 160]); const c = [196, 184, 158], r = H.len * 1.02, A = H.arc(r, .34, 1.32), B = H.arc(r, -.34, -1.32); H.mole(A, 3, c); if (k.big) H.mole(B, 3, c); for (const P of k.big ? [A, B] : [A]) { const [x, y] = H.at(...P[0]); H.tower(x, y, 3.8, 4.6, { c: [206, 194, 166], shape: 'round' }); } const n = k.big ? 6 : 4; H.sheds(n, -2.4, 8, 3.7, [178, 98, 66], [206, 192, 162], k.big ? 0 : -H.hw * .22); H.row(k, k.big ? 4 : 3); H.boat('trireme', 12.5, k.big ? -1.8 : -H.hw * .4, 0, { sail: false, k: k.big ? .9 : .72 }); H.offing(k, 'trireme'); H.small(k, 'rowboat'); },
    /** 罗马：混凝土石堤带拱洞、灯塔、长排谷仓、圆腹商船 */
    ro: (H, k) => { H.yard([200, 184, 148], 9); H.quay([190, 180, 158]); const P = [[1, H.hw - 3], [H.len * .74, H.hw - 4], [H.len, H.hw * .42]]; H.mole(P, 3.4, [190, 178, 154], { h: 2.1, arcade: true }); if (k.big) H.light(H.len, H.hw * .40, 3.6, [206, 194, 168], 13); else { const [x, y] = H.at(H.len, H.hw * .42); H.tower(x, y, 3.8, 5, { c: [200, 188, 162] }); } H.pier(-H.hw * .36, 2, H.len - 4, 3, [182, 172, 150], { h: 1.3 }); H.row(k, 3, { ...k.house, w: k.big ? 11 : 8, d: 4.8 }); H.goods(10); H.boat('corbita', H.len * .46, -H.hw * .36 + 5, 0, { sail: false }); H.boat('rowboat', H.len * .5, -H.hw * .36 - 3.4, 0); H.offing(k, 'corbita'); H.small(k, 'rowboat'); },
    /** 中世纪意大利、西西里、拜占庭：石堤配锁链塔，桨帆船 */
    it: (H, k) => { H.yard([198, 182, 146], 9); H.quay([188, 178, 156]); const A = H.arc(H.len * .98, .30, 1.2); H.mole(A, 3.2, [186, 176, 154], { h: 1.8 }); const [x, y] = H.at(...A[0]); H.tower(x, y, 4.6, 7.4, { c: [198, 184, 154], shape: 'round' }); H.pier(-H.hw * .36, 2, H.len - 3, 2.6, [182, 172, 150], { h: 1.3 }); H.row(k, k.big ? 5 : 3); H.goods(9); H.boat('galley', H.len * .52, -H.hw * .36 + 4.4, 0, { sail: false, k: k.big ? 1 : .82 }); H.boat('rowboat', H.len * .4, -H.hw * .36 - 3.2, 0); H.offing(k, H.early ? 'corbita' : 'galley'); H.small(k, 'rowboat'); },
    /** 伊比利亚与海外据点：石岸木栈桥，吊架，远洋帆船 */
    ib: (H, k) => { H.yard([204, 182, 140], 9); H.quay([190, 176, 146]); H.pier(H.hw * .34, 2, H.len - 2, 2.8, PLANK, { head: 3.2 }); if (k.big) H.pier(-H.hw * .42, 2, H.len - 7, 2.4); H.row(k, k.big ? 5 : 3); const [x, y] = H.at(1, -H.hw + 3.4); H.tower(x, y, 5, 6.4, { c: [206, 188, 150], shape: H.early ? 'square' : 'round' }); H.goods(9); const s = H.early ? 'corbita' : 'carrack'; H.boat(s, H.len * .52, H.hw * .34 - 5, 0, { sail: false, k: .92 }); H.boat('rowboat', H.len * .45, H.hw * .34 + 3.6, 0); H.offing(k, s); H.small(k, 'rowboat'); },
    /** 西欧、北德、波罗的海：木桩岸壁，山墙朝水的货栈，踏轮吊，柯克船 */
    no: (H, k) => { H.yard([172, 154, 118], 9); H.quay([146, 118, 82], { wood: true }); H.pier(H.hw * .30, 2, H.len - 3, 2.6, [140, 112, 78], { head: 3 }); if (k.big) H.pier(-H.hw * .40, 2, H.len - 6, 2.4, [140, 112, 78]); const n = k.big ? 7 : 5; for (let i = 0; i < n; i++) H.store(-6, (i - (n - 1) / 2) * 4.5, 7, 4.1, { ...k.house, k: k.house.k === 'round' ? 'round' : 'gable', h0: 2.8, rh: 2.4 }, H.rnd(), false); if (!H.early) H.crane(.4, -H.hw * .08); H.goods(8); const s = H.early ? 'rowboat' : 'cog'; H.boat(H.early ? 'longship' : 'cog', H.len * .5, H.hw * .30 - 5, 0, { sail: false }); H.boat('rowboat', H.len * .4, H.hw * .30 + 3.3, 0); H.offing(k, H.early ? 'longship' : 'cog'); H.small(k, s === 'cog' ? 'rowboat' : s); },
    /** 北欧：木栈桥，草皮顶船屋，长船拉上滩 */
    vk: (H, k) => { H.yard([156, 146, 112], 8, .8); const n = k.big ? 3 : 2; for (let i = 0; i < n; i++) H.pier((i - (n - 1) / 2) * H.hw * .8 + 2, -1, H.len - 4 - (i % 2) * 3, 2.2, [142, 116, 82]); H.sheds(k.big ? 3 : 2, -7, 3.6, 5.4, [116, 124, 74], [122, 94, 64], -H.hw * .18); H.row(k, 2); H.boat('longship', H.len * .5, (k.big ? 2 : H.hw * .4 - 2.4) + 0, 0, { sail: false, k: .9 }); H.offing(k, 'longship'); H.small(k, 'rowboat'); },
    /** 凯尔特、不列颠早期：卵石滩，皮艇 */
    ce: (H, k) => { H.yard([176, 170, 148], 7, .85); H.mole([[0, H.hw - 5], [H.len * .56, H.hw - 7]], 3, [150, 150, 142], { rough: true }); H.pier(-1, -1, H.len - 5, 2.1, [140, 114, 80]); H.row(k, 3); H.boat('curragh', H.len * .45, -5, 0, { sail: false }); H.boat('curragh', .6, 6, .3, { sail: false }); H.offing(k, 'curragh'); H.small(k, 'rowboat'); },
    /** 美洲：沙滩、圆木短栈，独木舟 */
    am: (H, k) => { H.yard([216, 200, 158], 8, .88); H.pier(H.hw * .1, -1, H.len - 7, 2, [150, 122, 84]); H.row(k, 3); for (let i = 0; i < 4; i++) H.boat('canoe', 1.6 + (i % 2) * 1.4, -H.hw * .55 + i * 2.5 - (i > 1 ? -H.hw * .55 : 0), .1 * (i - 1.5)); H.boat('canoe', H.len * .55, H.hw * .1 + 3, .1); H.small(k, 'canoe'); H.small(k, 'canoe', -1); },
};
Object.assign(Harbor.prototype, {
    row(k, n, h) { const q = h ?? k.house, w = Math.min(q.w * 1.12, (this.hw * 2 - 5) / n - .8); for (let i = 0; i < n; i++) this.store(-6.4 - (i % 2) * .5, (i - (n - 1) / 2) * ((this.hw * 2 - 5) / n), w, q.d * 1.05, q, .25 + this.rnd() * .5); },
    watch(u, v) { const [x, y] = this.at(u, v); this.tower(x, y, 3.8, 6.4, { c: [168, 148, 114], f: FACE.timber, roof: 'hip', rc: [96, 98, 98] }); },
    moor(n, a, b) { for (let i = 0; i < n; i++) { const v = (i - (n - 1) / 2) * this.hw * .72; this.boat(i % 2 ? b : a, this.len * .5, v + 3.9, 0, { sail: false, k: .9 }); if (i % 2 === 0) this.boat(b, this.len * .42, v - 3.0, 0); } },
    offing(k, s) { const side = this.rnd() > .5 ? 1 : -1, big = k.big; this.boat(s, this.len + 6, side * this.hw * .34, side * (.9 + this.rnd() * .7), { k: big ? 1 : .86 }); if (big) this.boat(s, this.len + 5, -side * this.hw * .72, -side * (1.2 + this.rnd() * .6), { k: .84 }); },
    small(k, s, d = 1) { const v = d * (this.hw - 1.5) * (this.rnd() > .5 ? 1 : -1); this.boat(s, 7 + this.rnd() * 5, v, .6 + this.rnd()); if (k.big) this.boat(s, 9 + this.rnd() * 6, -v, 2 + this.rnd()); },
});
export const PORT_STYLE = {
    CENTRAL: 'cn', WEI: 'cn', JIANGNAN: 'cn', HUGUANG: 'cn', NORTHEAST: 'cn', BASHU: 'cn', VIETNAMESE: 'cn', JAPAN: 'jp', KOREA: 'kr',
    MALAY: 'sea', KHMER: 'sea', BURMESE: 'sea', BENGALIS: 'sea', INDIA: 'ind', GURJARAS: 'ind', PURU: 'ind', MUGHAL: 'ind',
    ORIE: 'arab', EGYPT: 'arab', BABYLON: 'arab', BERBER: 'arab', PERSIAN: 'arab', SASANIAN: 'arab', TURKS: 'arab', ETHIOPIANS: 'arab', AFRICA: 'arab', ARMENIANS: 'it', GEORGIANS: 'it',
    GREECE: 'gr', ATHENIANS: 'gr', SPARTANS: 'gr', MACEDONIAN: 'gr', THRACIAN: 'gr', ROMA: 'ro', LATIN: 'it', SICILIANS: 'it', BYZANTINE: 'it', BULGARIANS: 'it',
    SPANISH: 'ib', PORTUGUESE: 'ib', FRANKS: 'no', BRITONS: 'no', GERMANIC: 'no', SAXONS: 'no', GOTHS: 'no', DANES: 'vk', VIKINGS: 'vk', VARANGIANS: 'vk', BURGUNDIANS: 'no', POLES: 'no', SLAVIC: 'no', LITHUANIANS: 'no', BOHEMIANS: 'no', CELTS: 'ce',
    TUPI: 'am', MAYANS: 'am', MAPUCHE: 'am', AMERICA: 'am', INCA: 'am', MUISCA: 'am',
};
/** 民居样子不适合当货栈的（圆屋、帐篷、院落），换成同色的长屋 */
const storeHouse = h => { const plain = ['hip', 'gable', 'saddle', 'curved', 'flat', 'domed', 'long', 'round'].includes(h.k); return { ...h, k: plain ? h.k : 'gable', w: Math.max(6, Math.min(8, h.w)), d: Math.max(4, Math.min(5, h.d)) }; };
export function drawPort({ culture, tier, dir, early = false }) {
    const H = new Harbor(tier, `${culture}|${tier}|${dir}|${early ? 'e' : 'l'}`, dir), c = CULTURES[culture]; H.early = early; H.v = dir % 4;
    const house = storeHouse((early && c.earlyHouse) || c.house || (typeof c.camp === 'object' && c.camp.house) || { k: 'gable', w: 7, d: 4.6, roof: [[[150, 120, 80], 1]], wall: [170, 140, 100], h0: 2.2, rh: 1.6 });
    (STYLE[PORT_STYLE[culture] ?? 'no'])(H, { big: tier === 'l', house });
    const r = H.F.render(), o = Buffer.alloc(r.w * r.h * 4), g = r.ground, b = r.build;
    for (let i = 0; i < o.length; i += 4) { const A = b[i + 3] / 255, G = g[i + 3] / 255 * (1 - A), a = A + G; if (a <= 0) continue; for (let q = 0; q < 3; q++) o[i + q] = (b[i + q] * A + g[i + q] * G) / a; o[i + 3] = a * 255; }
    return { data: o, w: r.w, h: r.h };
}
