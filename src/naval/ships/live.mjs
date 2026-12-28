/**
 * 进游戏用的船：外形跟出样图同一份，另给会动的部件记下怎么动，交给显卡去动。
 *   每个顶点 44 字节：位置 3f、法线 3×i8＋部件种类 i8、颜色 3×u8＋花样 u8、贴花 2f、动作参数 4f。
 *   部件种类：0 不动  1 桨  2 旗  3 人  4 插着的箭
 *   参数：桨＝(带舷别的离桨架距离, 拍子错开, 桨身斜率, 编号)；旗＝(旗杆 x, 旗杆 y, 离杆距离, 编号)；人＝(脚下 x, y, z, 编号)；箭＝(0,0,0, 先后)
 */
import { Ship } from './build.mjs';
import { Mesh, mul, rng } from './mesh.mjs';
import { SHIPS } from './types.mjs';
import { FLEETS, liveryOf } from './fleets.mjs';
import { fitted } from './arms.mjs';
export const STRIDE = 44, KIND = { still: 0, oar: 1, flag: 2, man: 3, arrow: 4 };
const PALE = [186, 154, 108], SPAR = [120, 90, 58], GOLD = [214, 170, 78], WHITE = [255, 255, 255];
const lerp = (a, b, t) => a + (b - a) * t, tagOf = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

/** 特殊水上器物（不进军团舰队谱，只在特定史实战役里出现，例如王濬西陵草人大筏） */
export const SPECIAL_SHIPS = {
    strawraft: {
        n: '草人大筏', y: [260, 320], w: ['ferry'], why: '《晋书·王濬传》：作大筏数十、方百余步，缚草为人，披甲持杖，顺流先下以带走江底铁锥',
        L: 27, B: 20, H: .9, D: .35, flag: 0,
        make(s) {
            const LOG = [146, 110, 68], TIE = [116, 88, 54], STRAW = [204, 176, 104], ARMOR = [96, 82, 68];
            for (let j = 0; j < 17; j++) { const y = (j - 8) * 1.18, e = 12.6 + Math.sin(j * 2.3) * .7; s.cyl([-e, y, .18], [e, y, .18], .52, j % 2 ? LOG : mul(LOG, .9), .48, 7, 1); }
            for (const x of [-10, -5, 0, 5, 10]) s.box(x, 0, .60, .6, 20, .24, TIE, 0, 1);
            for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) {
                const x = -9.6 + i * 3.9 + (j % 2) * .8, y = (j - 2) * 3.9;
                s.man(x, y, .80, 0, { c: (i + j) % 2 ? ARMOR : STRAW, leg: STRAW, skin: [212, 184, 116], hat: { k: 'cone', c: STRAW }, sp: true, k: 1.9 });
            }
        },
    },
    torchboat: {
        n: '火炬船', y: [260, 320], w: ['ferry'], why: '《晋书·王濬传》：作火炬，长十余丈，大数十围，灌以麻油，在船前，遇锁然炬烧之', L: 24, B: 6, H: 1.6, D: .5, flag: 0,
        make(s) {
            const W = [126, 92, 58], REED = [190, 158, 92], TIE = [84, 62, 42];
            s.box(-3, 0, -.4, 17, 5.6, 1.5, W, 0, 1); s.box(-3, 0, 1.1, 16, 5, .25, [168, 132, 88], 0, 2); s.box(6.4, 0, -.2, 2.6, 4, 1.4, mul(W, .9), 0, 1);
            for (const y of [-2.7, 2.7]) s.box(-3, y, 1.1, 17, .25, .8, mul(W, .8), 0, 1);
            s.cyl([-5, 0, 2.2], [16, 0, 5.4], 1.05, REED, 1.35, 10, 1); for (let i = 0; i < 7; i++) { const u = i / 6, x = -4 + u * 18.5, z = 2.35 + u * 2.85; s.cyl([x, 0, z], [x + .4, 0, z + .06], 1.22 + u * .28, TIE, 1.24 + u * .28, 10); }
            for (const y of [-1.3, 1.3]) { s.beam([3, y, 1.2], [3, y * .5, 3.4], .16, TIE); s.beam([-5, y, 1.2], [-5, y * .5, 2.4], .16, TIE); }
            for (let i = 0; i < 6; i++) s.man(-10 + i * 1.4, i % 2 ? 1.7 : -1.7, 1.3, 0, { c: [120, 84, 60], k: 1.2 });
        },
    },
};
export const specOf = id => SHIPS[id] ?? SPECIAL_SHIPS[id];

export class LiveShip extends Ship {
    constructor(o, opt) { super(o, { ...opt, wind: 0, side: WHITE, phase: 0, clutter: opt?.clutter ?? 1, stuck: opt?.stuck ?? 30 }); this.tags = []; this.nOar = 0; this.nMan = 0; }
    tag(kind, from, fn) { this.tags.push([from, this.v.length, kind, fn]); }
    /** 桨搭成平伸入水的样子，前后划、出水由显卡算 */
    oars() {
        for (const q of this.o.oars ?? []) for (const side of [-1, 1]) for (let i = 0; i < q.n; i++) {
            const t = lerp(q.t0 ?? -.72, q.t1 ?? .66, q.n > 1 ? i / (q.n - 1) : .5), s = this.sOf(t, q.z), a = this.P(t, Math.max(.05, s), side, q.out ?? 0), c = q.c ?? PALE, z0 = q.z, tip = [a[0], a[1] + side * q.len, -.25], slope = (tip[2] - z0) / q.len, m1 = [a[0], a[1] + side * q.len * .8, z0 + slope * q.len * .8], id = tagOf(this.nOar++), w = q.bl ?? .16;
            if (q.out) this.box(a[0], side * (Math.abs(a[1]) - q.out / 2), z0 - .1, .14, q.out, .14, SPAR);
            const from = this.v.length; this.beam([a[0], a[1] - side * .1, z0], m1, .055, c, .05); this.beam(m1, tip, w, mul(c, .96), w * .9);
            this.tag(KIND.oar, from, (x, y) => [side * Math.max(.02, (y - a[1]) * side), (q.ph ?? 0) + (id - .5) * .22, slope, id]);
        }
    }
    man(x, y, z, face, o) { const from = this.v.length, id = tagOf(this.nMan++ * 1.7 + 3); super.man(x, y, z, face, o); this.tag(KIND.man, from, () => [x, y, z, id]); }
    cloth(x, y, from) { const id = tagOf(x * 3.1 + y); this.tag(KIND.flag, from, px => [x, y, Math.max(0, px - x), id]); }
    pennant(p, l) { if (!this.k.flag) return; const from = this.v.length; this.grid((u, v) => [p[0] + u * l, p[1], p[2] - v * l * .30 * (1 - u * .72) - u * l * .10], 8, 2, WHITE, 9); this.cloth(p[0], p[1], from); }
    banner(x, y, z, h, w = h * .62, fh = h * .42, c = WHITE, c2) {
        this.beam([x, y, z], [x, y, z + h], .07, [96, 70, 46], .05); this.ball(x, y, z + h + .1, .14, GOLD, 5); if (!this.k.flag) return; const from = this.v.length;
        this.grid((u, v) => [x + .05 + u * w, y, z + h - .1 - v * fh - u * u * w * .07], 8, 4, (u, v) => c2 && (u > .84 || v > .86 || v < .14) ? c2 : c, 9); this.cloth(x, y, from);
    }
    /** 插着的箭：越打越多，按先后一支支亮出来 */
    stuck(n) { for (let i = 0; i < n; i++) { const from = this.v.length; super.stuck(1); if (this.v.length > from) this.tag(KIND.arrow, from, () => [0, 0, 0, (i + .5) / n]); } }
}

/** 网格 → 显卡用的顶点数据 */
export function packMesh(mesh) {
    const n = mesh.v.length / 12, buf = new ArrayBuffer(n * STRIDE), f = new Float32Array(buf), b = new Int8Array(buf), u = new Uint8Array(buf), v = mesh.v, tags = mesh.tags ?? []; let t = 0, zMax = 0;
    for (let i = 0; i < n; i++) {
        const q = i * 12, o = i * STRIDE, w = o >> 2; while (t < tags.length && q >= tags[t][1]) t++;
        const g = t < tags.length && q >= tags[t][0] ? tags[t] : null, a = g ? g[3](v[q], v[q + 1], v[q + 2]) : null;
        f[w] = v[q]; f[w + 1] = v[q + 1]; f[w + 2] = v[q + 2]; if (v[q + 2] > zMax) zMax = v[q + 2];
        for (let k = 0; k < 3; k++) { b[o + 12 + k] = Math.round(v[q + 3 + k] * 127); u[o + 16 + k] = Math.max(0, Math.min(255, Math.round(v[q + 6 + k]))); }
        b[o + 15] = g ? g[2] : 0; u[o + 19] = v[q + 11]; f[w + 5] = v[q + 9]; f[w + 6] = v[q + 10]; if (a) { f[w + 7] = a[0]; f[w + 8] = a[1]; f[w + 9] = a[2]; f[w + 10] = a[3]; }
    }
    return { data: buf, count: n, zMax };
}
/** 某军团某位置的船（id 可另指定船型）。桨帆船打仗时收帆 */
export function liveShip(legion, role = 'main', id, opt = {}) {
    const key = id ?? FLEETS[legion][role], spec = fitted(specOf(key), FLEETS[legion]?.age), ly = liveryOf(legion), oared = (spec.oars ?? []).length > 0;
    const s = new LiveShip({ id: key, ...spec }, { ...ly, seed: legion + role, sail: oared ? 0 : 1, pack: 1.15, ...opt }).build();
    return { ...packMesh(s), id: key, L: spec.L, B: spec.B, H: spec.H, oar: Math.max(0, ...(spec.oars ?? []).map(o => o.len)) };
}
/** 拦江的器物（每节沿 y 轴铺开，中心在原点）：浮桥斗楼、横江铁锁、木桩水栅、江底铁锥 */
export function barriers() {
    const one = f => { const m = new Mesh(); f(m); return packMesh(m); }, WOOD = [132, 94, 58], DARK = [92, 68, 46], IRON = [62, 66, 72], TOWER = [152, 106, 66];
    return {
        bridge: one(m => {
            // 两艘垫底浮舟＋厚桥面＋朝外斜伸的攒柱＋桥上斗楼女墙（荆门之战）
            for (const y of [-6.2, 6.2]) { m.box(0, y, -.4, 11.4, 3.8, 1.5, DARK, 0, 1); m.box(0, y, 1.1, 10.6, 3.2, .35, PALE, 0, 2); }
            m.box(0, 0, 1.35, 7.6, 22.4, .42, WOOD, 0, 2);
            for (let i = 0; i < 9; i++) { const y = -9.6 + i * 2.4; m.beam([3.4, y, .6], [6.6, y, 2.2], .18, DARK, .08); m.beam([-3.4, y, .6], [-5.2, y, 1.7], .15, DARK, .08); }
            m.box(-1.0, 0, 1.75, 4.4, 6.6, 4.4, TOWER, 0, 1); m.box(-1.0, 0, 6.15, 5.0, 7.4, .45, DARK, 0, 2);
            for (let i = 0; i < 6; i++) m.box(3.3, -9.5 + i * 3.8, 1.75, .45, 2.1, 1.35, mul(WOOD, 1.05), 0, 1);
            for (const y of [-2.4, 2.4]) m.beam([.9, y, 6.5], [.9, y, 10.2], .09, DARK, .06);
        }),
        chain: one(m => {
            // 横江大铁锁：两端系锁浮墩＋三条悬垂粗铁链（西陵之战）
            for (const y of [-10.5, 10.5]) { m.box(0, y, -.3, 3.2, 2.8, 1.9, DARK, 0, 1); m.cyl([0, y, 1.5], [0, y, 2.8], .55, IRON, .45, 7, 7); }
            for (const [dx, dz] of [[-1, 1.6], [0, 2.4], [1, 1.6]]) for (let i = 0; i < 10; i++) {
                const a = -10.5 + i * 2.1, b = a + 2.1, sag = u => -0.75 * Math.sin(Math.PI * ((u + 10.5) / 21));
                m.cyl([dx, a, dz + sag(a)], [dx, b, dz + sag(b)], .42, i % 2 ? IRON : mul(IRON, 1.35), .42, 6, 7);
            }
        }),
        boom: one(m => {
            // 木桩水栅：密排尖木桩＋横木绑缚＋拒马斜刺（左里、狼尾滩、湖口）
            for (let i = 0; i < 11; i++) { const y = -9.5 + i * 1.9; m.cyl([0, y, -.6], [0, y, 2.6 + (i % 3) * .35], .34, i % 2 ? WOOD : DARK, .14, 6, 1); }
            for (const z of [1.0, 2.0]) m.cyl([0, -10.2, z], [0, 10.2, z], .24, PALE, .24, 6, 1);
            for (let i = 0; i < 6; i++) { const y = -8.5 + i * 3.4; m.beam([-.8, y, .5], [3.6, y, 2.4], .18, DARK, .06); }
        }),
        stakes: one(m => {
            // 江底铁锥：黑铁长锥斜刺出水面（西陵之战）
            for (let i = 0; i < 7; i++) { const y = -7.8 + i * 2.6, ox = (i % 2 ? 1 : -1) * 1.4; m.cyl([ox - 1.4, y, -1.2], [ox + 2.2, y, 2.1], .36, IRON, .05, 6, 7); m.cyl([ox - .6, y + .6, -1.0], [ox + 1.6, y + .3, 1.5], .26, mul(IRON, .85), .04, 5, 7); }
        }),
    };
}
/** 连船用的零件：大索（长 1，画的时候按两船间距放大）、楼棚女墙（宽 10.9 米）、战楼外头蒙的布帐（宽 6 米） */
export function rigging() {
    const one = f => { const m = new Mesh(); f(m); return packMesh(m); }, P = [150, 116, 78], H = [172, 144, 98];
    return {
        rope: one(m => { for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1) / 6, z = u => -.16 * Math.sin(Math.PI * u); m.beam([a, 0, z(a)], [b, 0, z(b)], .022, H, .022); } }),
        wall: one(m => {   // 木板女墙后头搭一溜席棚，一截接一截连成城堞
            const W = 10.9, T = [112, 88, 60]; m.box(.1, 0, 0, .34, W, 3.4, P, 0, 1); for (let i = 0; i < 7; i++) m.box(.1, -W / 2 + .8 + i * 1.55, 3.4, .40, .85, .9, mul(P, .9), i, 1);
            m.grid((u, v) => [-.2 - v * 3.4, (u - .5) * W, 3.5 + Math.sin(v * Math.PI) * 1.1 - v * .7], 10, 5, (u, v) => mul(T, .85 + .3 * ((u * 23 | 0) % 2)), 9); for (let i = 0; i < 4; i++) m.beam([-3.4, -W / 2 + .5 + i * 3.3, 0], [-3.4, -W / 2 + .5 + i * 3.3, 2.9], .13, SPAR, .13);
        }),
        cloth: one(m => { m.box(-1.3, 0, 0, 2.6, 5.6, 3.6, mul(P, .8), 0, 1); m.grid((u, v) => [.35 + Math.sin(v * 3 + u * 9) * .10, (u - .5) * 6.2, 4.4 - v * 4], 12, 4, (u, v) => mul([206, 196, 172], .9 + .1 * Math.sin(u * 19 + v * 4)), 9); m.grid((u, v) => [.35 - v * 3.2, (u - .5) * 6.2, 4.4 - v * .5], 8, 3, [196, 186, 162], 9); }),
    };
}
/** 【胜】船舷上竖起来的一截盾牌：四面，宽 3.6 米、高近两米；板面、皮面、漆面混着用，铜盾心，两面插着箭 */
export function shields() {
    const m = new Mesh(), C = [[206, 164, 112], [178, 132, 90], [184, 74, 54], [214, 184, 134]];
    for (let i = 0; i < 4; i++) {
        const y = -1.35 + i * .9, h = 2.0 + (i % 2) * .16, x = .16 + (i % 2) * .12;
        m.box(x, y, -.1, .12, .84, h, C[i], i * .3, 1); m.box(x + .09, y, h * .46, .10, .30, .30, [232, 206, 140], 0, 7); m.box(x + .07, y, h - .18, .06, .84, .13, mul(C[i], .55), 0, 1); m.box(x + .07, y, .02, .06, .84, .12, mul(C[i], .55), 0, 1);
        if (i % 2) m.beam([x + .06, y + .14, h * .74], [x + .86, y + .22, h * .74 + .42], .035, [226, 214, 184]);
    }
    return packMesh(m);
}
/** 海上漂的东西：木板、断桨、木桶、落水的人 */
export function flotsam() {
    const one = f => { const m = new Mesh(); f(m, rng(7)); return packMesh(m); }, P = [170, 132, 88], S = [198, 150, 112];
    return [
        one(m => { m.box(0, 0, -.02, 2.6, .34, .14, P, 0, 1); m.box(.5, .5, -.03, 1.5, .22, .12, mul(P, .8), .5, 1); }),
        one(m => { m.beam([-2.1, 0, .06], [1.3, .1, .04], .06, PALE); m.beam([1.3, .1, .04], [2.2, .13, .02], .17, mul(PALE, .95)); }),
        one(m => { m.box(0, 0, -.04, 4.4, .9, .16, mul(P, .72), 0, 2); m.box(-.6, .2, .1, .3, 1.8, .12, mul(P, .9), .2, 1); m.box(1.2, -.3, .1, 1.1, .2, .5, mul(P, .85), .9, 1); }),
        one(m => { m.cyl([-.45, 0, .12], [.45, 0, .12], .36, [138, 98, 60], .36, 9, 1); m.cyl([-.2, 0, .12], [-.12, 0, .12], .38, [70, 72, 76], .38, 9); }),
        one(m => { m.ball(0, 0, .22, .25, S, 6); m.ball(-.1, 0, .31, .23, [64, 46, 36], 6); m.beam([.1, .22, .05], [.62, .5, .42], .075, S); m.beam([.05, -.25, .05], [.5, -.6, .2], .075, S); m.box(-.3, 0, -.1, .5, .5, .22, [150, 60, 50]); }),
    ];
}
