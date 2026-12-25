/** 岸、林子、营寨、岸上列阵的人马、观战高座合成一个模型 */
import { Mesh, mul, rng } from '../ships/mesh.mjs';
import { land, camp } from '../ships/shore.mjs';
import { packMesh, type PackedMesh } from '../ships/live.mjs';
import type { NavalSide } from '../NavalBattleSim';
import type { FleetStage } from './stages';

const GOLD = [196, 158, 82], WOOD = [118, 88, 58], PURPLE = [96, 36, 74], RUG = [146, 46, 40];
/** 高座：木台、金座、紫色华盖，两边站着卫士和记事的书吏（希罗多德卷八 90：谁打得好，书吏当场记下船长名字） */
function seat(m: Mesh, h: FleetStage['height'], x: number, y: number): void {
    const z = h(x, y) + .2, t = z + 2.6;
    m.box(x, y, z - 2, 17, 11, 4.6, WOOD, 0, 1); m.box(x, y, t, 15, 9, .15, RUG); m.box(x, y - 1, t, 5, 4, .9, WOOD, 0, 1);
    m.box(x, y - 1.6, t + .9, 1.9, 1.7, 1.2, GOLD); m.box(x, y - 2.3, t + .9, 1.9, .4, 3.4, GOLD);
    for (const a of [-1, 1]) for (const b of [-1, 1]) m.beam([x + a * 4.8, y - 2.1 + b * 2.7, t], [x + a * 4.8, y - 2.1 + b * 2.7, t + 6.2], .2, GOLD);
    // 华盖：紫底、四边镶金（波斯波利斯浮雕里大王头上就是这种带边饰的华盖）
    const roof = (x0: number, x1: number, v0: number, v1: number, c: number[]) => {
      const at = (v: number): [number, number] => v < .5 ? [y - 5 + v * 5.6, t + 6.2 + v * 2.4] : [y - 2.2 + (v - .5) * 6, t + 7.4 - (v - .5) * 2.4];
      const [ya, za] = at(v0), [yb, zb] = at(v1);
      m.quad([x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb], c, 3);
    };
    for (const [a, b, c, d, col] of [[-5.4, 5.4, 0, .1, GOLD], [-5.4, 5.4, .9, 1, GOLD], [-5.4, -4.8, .1, .5, GOLD], [-5.4, -4.8, .5, .9, GOLD], [4.8, 5.4, .1, .5, GOLD], [4.8, 5.4, .5, .9, GOLD], [-4.8, 4.8, .1, .5, PURPLE], [-4.8, 4.8, .5, .9, PURPLE]] as [number, number, number, number, number[]][]) roof(x + a, x + b, c, d, col);
    m.beam([x, y - 1.5, t + 2.1], [x, y - 1.5, t + 3.3], .42, PURPLE); m.ball(x, y - 1.5, t + 3.7, .34, [176, 128, 92], 6);
    for (let i = 0; i < 10; i++) { const a = x - 6.8 + (i % 5) * 3.4, b = y + (i < 5 ? 3.9 : -4.4); m.beam([a, b, t], [a, b, t + 1.35], .34, i % 2 ? [150, 118, 58] : [70, 92, 112]); m.ball(a, b, t + 1.65, .25, [172, 126, 92], 5); m.beam([a + .5, b, t], [a + .5, b, t + 2.7], .05, [150, 120, 80]); }
}
/** 完颜亮的高台：对植绛旗二、绣旗二，中建黄屋，亮踞坐其下（《宋史·虞允文传》） */
function jinSeat(m: Mesh, h: FleetStage['height'], x: number, y: number): void {
    const z = Math.max(1, h(x, y)) - .5, t = z + 8.4, EARTH = [142, 116, 80], YEL = [222, 172, 52], RED = [168, 34, 30], POLE = [92, 66, 44];
    m.box(x, y, z - 3, 24, 17, 6.6, EARTH, 0, 1); m.box(x, y, z + 3.6, 18, 13, 4.8, mul(EARTH, 1.08), 0, 1); m.box(x, y + 9.4, z - 1, 5, 5, 3, WOOD, 0, 1); m.box(x, y + 7.4, z + 2, 5, 4, 3.4, WOOD, 0, 1);
    for (const a of [-1, 1]) for (const b of [-1, 1]) m.beam([x + a * 4.2, y - 1 + b * 2.8, t], [x + a * 4.2, y - 1 + b * 2.8, t + 5], .22, RED);
    for (const s of [-1, 1]) m.quad([x - 5.6, y - 1 + s * 4.4, t + 4.6], [x + 5.6, y - 1 + s * 4.4, t + 4.6], [x + 3.6, y - 1, t + 8], [x - 3.6, y - 1, t + 8], YEL, 3);
    for (const s of [-1, 1]) m.tri([x + s * 5.6, y - 5.4, t + 4.6], [x + s * 5.6, y + 3.4, t + 4.6], [x + s * 3.6, y - 1, t + 8], mul(YEL, .86), 3);
    m.box(x, y - .6, t, 2, 1.6, 1.1, WOOD); m.beam([x, y - .4, t + 1.1], [x, y - .4, t + 2.5], .5, GOLD); m.ball(x, y - .4, t + 3, .4, [176, 128, 92], 6);
    for (const [dx, c] of [[-8, RED], [8, RED], [-6.4, [196, 92, 48]], [6.4, [196, 92, 48]]] as [number, number[]][]) { const b = y + 4.6 - (c === RED ? 0 : 2.6); m.beam([x + dx, b, t], [x + dx, b, t + 13], .18, POLE); m.quad([x + dx, b, t + 12.8], [x + dx + 4.6, b + .5, t + 12.4], [x + dx + 4.6, b + .5, t + 7.6], [x + dx, b, t + 7.8], c, 9); }
    for (let i = 0; i < 8; i++) { const a = x - 7.7 + i * 2.2, b = y + 5.8; m.beam([a, b, t], [a, b, t + 1.4], .4, i % 2 ? [92, 88, 86] : [132, 60, 44]); m.ball(a, b, t + 1.75, .27, [150, 146, 140], 5); m.beam([a + .5, b, t], [a + .5, b, t + 3], .06, [150, 120, 80]); }
}
/** 岸上列阵：一排排步兵持枪举旗，或是骑兵沿江压着走 */
function troops(m: Mesh, h: FleetStage['height'], q: NonNullable<FleetStage['troops']>[number], c: number[]): void {
    const gx = q.horse ? 5.4 : 2.7, gy = q.horse ? 4.6 : 3, face = q.x > 0 ? -1 : 1, K = 1.35, SK = [172, 126, 92], IRON = [128, 126, 124], HORSE = [[104, 72, 46], [74, 54, 40], [138, 104, 70], [62, 58, 56]];
    for (let i = 0; i * gx < q.w; i++) for (let j = 0; j * gy < q.d; j++) {
        const x = q.x - q.w / 2 + i * gx + Math.sin(i * 7.3 + j * 3.1) * .5, y = q.y - q.d / 2 + j * gy + Math.sin(i * 2.9 + j * 5.7) * .5, z = h(x, y); if (z < .7) continue; const coat = mul(c, .72 + .3 * ((i * 5 + j * 3) % 4) / 3), at = q.horse ? z + 1.5 * K : z;
        if (q.horse) { const b = HORSE[(i * 3 + j) % 4]; m.box(x, y, z + .8 * K, 1.9 * K, .56 * K, .7 * K, b); for (const u of [-1, 1]) for (const v of [-1, 1]) m.beam([x + u * .75 * K, y + v * .2 * K, z], [x + u * .7 * K, y + v * .2 * K, z + .9 * K], .16, mul(b, .8)); m.beam([x + face * .85 * K, y, z + 1.3 * K], [x + face * 1.35 * K, y, z + 2.05 * K], .36, b, .3); m.beam([x + face * 1.3 * K, y, z + 2.05 * K], [x + face * 1.8 * K, y, z + 1.75 * K], .26, b, .2); }
        else m.box(x, y, z, .3 * K, .4 * K, .7 * K, [92, 76, 60]);
        m.box(x, y, at + (q.horse ? 0 : .7 * K), .36 * K, .54 * K, .68 * K, coat); const hd = at + (q.horse ? .86 : 1.56) * K; m.ball(x, y, hd, .19 * K, SK, 5); m.cyl([x, y, hd + .06], [x, y, hd + .3 * K], .24 * K, IRON, .04, 6);
        m.beam([x + face * .4, y + .4, at], [x + face * .7, y + .4, at + 2.9 * K], .07, [150, 122, 84]);
        if (j === 0 && i % 6 === 3) { m.beam([x, y, at], [x, y, at + 9], .13, [92, 68, 46]); m.quad([x, y, at + 8.8], [x + 3.6, y + .4, at + 8.5], [x + 3.6, y + .4, at + 6], [x, y, at + 6.2], c, 9); }
    }
}
/** 岸上火力阵地：炮台（缺省）、回回巨炮（trebuchet）、岸上投火栅垒（fire） */
function fort(m: Mesh, h: FleetStage['height'], f: NonNullable<FleetStage['forts']>[number]): void {
    const z = Math.max(1, h(f.x, f.y)), EARTH = [134, 112, 80], face = f.side === 'defender' ? 0 : Math.PI, c = Math.cos(face);
    if (f.kind !== 'fire') for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; m.box(f.x + Math.cos(a) * 11, f.y + Math.sin(a) * 9, z - 2, 5.4, 4.6, i % 2 ? 4.6 : 4, EARTH, a); }
    if (f.kind === 'trebuchet') {
        for (let i = 0; i < f.n; i++) {
            const y = f.y + (i - (f.n - 1) / 2) * 5.2, fx = f.x + c * 2;
            for (const s of [-1, 1]) { m.beam([fx - 2.6, y + s * 1.4, z], [fx, y + s * .8, z + 7.2], .26, WOOD); m.beam([fx + 2.6, y + s * 1.4, z], [fx, y + s * .8, z + 7.2], .26, WOOD); }
            m.beam([fx - c * 4.2, y, z + 3.2], [fx + c * 5.8, y, z + 9.4], .24, [152, 114, 70], .14);
            m.box(fx - c * 3.4, y, z + 1.8, 2.2, 2.2, 2.2, [110, 96, 80]);
        }
        return;
    }
    if (f.kind === 'fire') {
        for (let i = 0; i < 9; i++) { const y = f.y + (i - 4) * 2.2; m.beam([f.x + c * 6, y, z], [f.x + c * 6, y, z + 3.6], .34, WOOD, .24); }
        for (let i = 0; i < Math.min(4, f.n); i++) { const y = f.y + (i - 1.5) * 4.5; m.box(f.x + c * 3, y, z, 1.4, 1.4, 1.3, [76, 70, 66]); m.ball(f.x + c * 3, y, z + 1.6, .65, [224, 118, 42], 6); }
        return;
    }
    for (let i = 0; i < f.n; i++) { const y = f.y + (i - (f.n - 1) / 2) * 4; m.beam([f.x + c * 5, y, z + 2.6], [f.x + c * 13, y, z + 3.1], .5, [60, 60, 64]); m.box(f.x + c * 6, y, z, 4, 1.8, 2.2, WOOD); }
}
/** colors＝两边的旗色（0～1）：营寨、岸上人马按攻守挂各自的颜色，攻方在 x＞0 一侧 */
export function shoreModel(s: FleetStage, colors?: Record<NavalSide, readonly number[]>): PackedMesh {
    const m = new Mesh(), r = rng(71), [x, y, w, h] = s.world, flag = (at: number) => colors ? colors[at > 40 ? 'attacker' : 'defender'].map((v) => v * 235) : [150, 40, 34];
    land(m, s.height, [x, y, x + w, y + h], r, { cell: 5, trees: .7 });
    for (const [cx, cy, cw, cd] of s.camps) camp(m, s.height, cx, cy, cw, cd, r, undefined, flag(cx));
    for (const q of s.troops ?? []) troops(m, s.height, q, flag(q.x));
    for (const f of s.forts ?? []) fort(m, s.height, f);
    if (s.seat) (s.seatOf === 'jin' ? jinSeat : seat)(m, s.height, ...s.seat);
    return packMesh(m);
}
