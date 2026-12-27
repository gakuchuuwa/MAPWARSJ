/** 东亚、内亚 */
import { rect, ring, blob, turn, shift, FACE, noise, hash } from './town.mjs';
import * as L from './landmarks.mjs';
import { std, E, S, W, N, H, R, inner, fillIn, pond, plot, TILE, THATCH, MUD, WOOD, WHITE } from './plan.mjs';
import { timber, ink, slate } from './grand/timber.mjs';
import { enclosure, compound, terrace, avenue, north, south, ochreWall, brick } from './grand/walls.mjs';
import { land, channel, bridge, districts, lineTrees, grove } from './grand/land.mjs';
import { local, ramparts, cloister, adobe, cupola } from './grand/masonry.mjs';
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
    mid(T, c) {
        const {court, hall, frame, gate, roof} = timber(T);
        // 共用图保留土垣、台榭和坊院，不把特定都城的寺塔带到更早的年代。
        if (T.v === 2) {
            // 东周的子母城。西南台城与东北工坊错接，外郭顺地势转折。
            const outline = [[-40,-30],[-22,-39],[20,-40],[40,-31],[46,-12],[44,19],[30,32],[-4,33],[-5,40],[-46,39],[-47,1],[-40,1]];
            T.grid([-26,-9,8,26],[-26,-12,2,19,29],1.04,-.09);
            enclosure(T,c,outline,[[-17,-40],[45,-6],[22,34],[-18,40,true],[-47,18],[-40,-14]],{height:4.18,moat:1.85,spacing:17,cover:.78,color:[192,155,106],earth:[173,137,89]});
            frame(-43,2,-6,37,1.77,3.1,ochreWall,'cren');
            gate(-6,20,7.3,3.53,3.54,S);
            T.plaza(-24,19,17,16,0,[191,155,99]);
            terrace(T,-24,12,19,12,5.75);
            for(const x of [-34,-16])court(x,28,13,11,x);
            for(const x of [-38,-11])grove(T,x,11,2.15,5,3.4);
            court(19,-21,23,17,12,true);
            for(const x of [10,18,26])for(const y of [7,14])roof(x,y,6.4,4.2,2.37,1.75,[144,112,76]);
            frame(5,3,31,18,.95,1.49,[178,139,93]);
            districts(T,{...north,roof:[[[135,111,76],3],[[96,98,92],3],[ink,1]]},{trees:43,fill:48});
            return;
        }
        const side = T.v === 1, w = side ? 46 : 43, h = side ? 36 : 39;
        T.grid(side ? [-30,-13,5,22,34] : [-28,-16,0,16,28],side ? [-22,-5,12,25] : [-22,-6,7,23],.98,0,1.97);
        enclosure(T,c,rect(w,h,side ? 5 : 0),side ? [[5,h,true],[w,11],[-13,-h],[-w,-5]] : [[0,h,true],[w,7],[0,-h],[-w,7]],
            {height:4.5,moat:2.46,spacing:14,cover:.89,corners:side ? [] : rect(w,h).map(([x,y])=>[x,y,5.2]),color:ochreWall});
        if(side){
            compound(T,-13,-19,32,24,{tile:[77,98,104],paired:true});
            T.street([5,-31],[5,35],2.45);
            avenue(T,5,-29,32,4.12);
            for(const x of [-34,-19,-6,16,31])court(x,22,x===-34?12:11,16,x);
            for(const x of [16,30])court(x,-19,12,19,x,true);
            grove(T,-34,-18,2.7,8,4);
            for(const x of [-32,-22,-12])hall(x,4,8.6,4.06,.6,2.5,1.5,slate,0);
            gate(-13,-6,9,3.62,2.12);
            lineTrees(T,[11,8],[36,8],6,1.24);
        } else {
            compound(T,0,-20.5,31,26.8,{tile:[72,99,103],paired:true});
            avenue(T,0,-4.55,34.8,5.7);
            for(const s of [-1,1]){
                for(const [x,y,a,b] of [[24,-26,12.2,15],[34,-9,10,13],[13,1,12,10],[30,16,17,12],[12,26,12,14],[30,29,17,10]])court(s*x,y,a,b,x+3*s+y,x===13);
                for(const y of [-28,-15,3,13,28])grove(T,s*(y>10?19:26),y,1.4,4,2.1);
            }
            hall(-12,15,11.9,6.1,1.13,3.3,2.05,ink);
            hall(12,15,10.3,5,.8,3,1.85,slate);
        }
        districts(T,north,{trees:45,fill:52,gap:.81});
    },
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
    mid(T, c) {
        const {court,hall,gate,frame} = timber(T), east = T.v === 1;
        const w = east ? 42 : 46, h = east ? 39 : 34;
        T.grid(east ? [-28,-15,0,16,29] : [-28,-11,6,22,34],[-21,-4,12,25],1.03,0,1.8);
        enclosure(T,c,rect(w,h),[[0,h,true],[w,11],[0,-h],[-w,-4]],
            {height:5.39,depth:3.46,spacing:10.5,moat:2.41,corners:rect(w,h),color:brick,earth:c.soil,cover:.72});
        if(east){
            compound(T,0,-21,27,24,{tile:[79,109,99],base:1.81});
            avenue(T,0,-5,h-5,5.3);
            for(const x of [-29,27]){
                court(x,-22,17.2,21,32+x,x<0);
                court(x,-1,17,14,13+x);
                court(x,24,19.2,18,14+x);
            }
            for(const x of [-11,11])for(const y of [2,23])court(x,y,10.55,14,x-y);
            for(const x of [-24,24])grove(T,x,10,2.36,7,3.3);
        } else {
            for(const x of [-33,-21,-9])terrace(T,x,-20,10.8,12,x===-21?5.82:4.1,slate);
            compound(T,17,-16,24,19);
            court(-23,9,21,16,44,true);
            court(16,12,19,11,22);
            hall(1,18,9.87,5.31,1,2.5,2);
        }
        frame(-7,h-11,7,h-2,1.52,3.65,brick,'cren');
        gate(0,h-11,8.3,3.7,3.69);
        districts(T,{...c.house,w:7.42,d:6.35},{trees:52,fill:41,gap:.81});
    },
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
    mid(T, c) {
        const {hall,court,roof,pagoda} = timber(T);
        if(T.early){
            // 早段的江东城采用土垣、台基和木构，水道沿城内低地穿过。
            const loop = [[-40,-25],[-14,-38],[19,-35],[37,-24],[45,-7],[39,18],[24,37],[-11,38],[-35,26],[-46,5]];
            T.grid([-27,-9,9,25],[-20,1,20],1,-.15);
            enclosure(T,c,loop,[[7,38,true],[-44,-3],[36,-24],[41,10]],{color:[176,144,100],earth:[159,140,93],moat:2.51,cover:1.06,height:3.8,spacing:21});
            channel(T,[[-47,19],[-25,11],[-6,8],[13,3],[30,6],[49,21]],2.55);
            bridge(T,-23,11,8,3.45,S-.27,{wood:true});
            bridge(T,11,4,8.68,3.78,S-.21,{wood:true});
            terrace(T,-4,-15,23,14,4.8,[88,91,76]);
            court(18,-15,13,13,2);
            court(-7,23,16,13,8,true);
            for(const [x,y] of [[-24,-15],[29,-2],[25,18],[-28,20]])grove(T,x,y,2.24,6,4.4);
            districts(T,{...north,roof:[[slate,3],[[152,117,78],4],[ink,2]]},{fill:54,trees:56});
            return;
        }
        // 《平江图》所见的平行河街与跨河支巷。两版分别突出横塘和纵向水巷。
        const long = T.v===1;
        const loop = long ? [[-31,-36],[-9,-44],[17,-42],[31,-26],[39,0],[35,27],[19,42],[-13,43],[-34,30],[-39,1]] :
            [[-42,-24],[-30,-36],[20,-37],[40,-31],[45,-7],[43,19],[27,35],[-10,38],[-34,32],[-47,12]];
        T.grid(long ? [-23,-6,10,25] : [-32,-12,4,21,33],long ? [-27,-8,8,23] : [-22,-6,10,25],.92);
        enclosure(T,c,loop,long ? [[9,42,true],[-37,8],[34,-7],[-6,-43]] : [[4,38,true],[-46,-5],[44,10],[-12,-38]],
            {moat:2.95,height:4.06,depth:2.48,earth:c.soil,pave:[201,188,152],cover:.96,spacing:17});
        if(long){
            channel(T,[[-15,-48],[-14,-24],[-15,8],[-11,22],[-10,48]],2.37);
            channel(T,[[-20,13],[9,14],[26,12],[44,5]],1.49);
            for(const [x,y] of [[-14,-24],[-15,0],[-12,18],[-11,30]])bridge(T,x,y,7.65,3.14);
            for(const x of [0,19])bridge(T,x,13.2,5.93,2.55,S);
            compound(T,3,-25,22,17,{wall:[135,127,111]});
            T.plaza(21,-7,7,7,0,[191,179,142]);
            pagoda(21,-5,5,.68,[174,97,70],ink,true);
            pond(T,-25,12,6,8);
            court(7,26,19,13,27);
            lineTrees(T,[-19,-30],[-18,21],8,1.33);
            for(const [x,y] of [[-30,7],[-24,19],[28,-7],[17,5]])grove(T,x,y,2.18,6,2.9);
        } else {
            channel(T,[[-52,3],[-31,3],[15,3],[48,0]],2.53);
            for(const x of [-22,14])channel(T,[[x,-43],[x,-9],[x+1,38]],1.72);
            for(const x of [-31,-9,4,29])bridge(T,x,x===29?1.7:3,8.05,3.16,S);
            for(const x of [-22,14])for(const y of [-19,15,25])bridge(T,x+(y>0?.62:0),y,6.09,2.63);
            compound(T,-4,-21,23,18,{tile:ink,wall:[142,128,103]});
            T.plaza(27,-16,7.5,8.2,0,[192,172,128]);
            hall(27,-21,11.87,4.55,.75,2.7,1.83);
            roof(27,-13,8.7,4.73,3.99,2.11,slate);
            pond(T,-6,19,9,7);
            for(const [x,y] of [[-5,11],[-13,23],[1,22],[21,-9]])grove(T,x,y,2.15,6,3);
            lineTrees(T,[-35,7],[33,7],11,1.19);
            L.boat(T,7,2.7,5.3,.09);
        }
        districts(T,south,{fill:67,rows:2,trees:55,gap:.78});
    },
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
    mid(T, c) {
        const {hall,gate,roof} = timber(T), a = T.v ? .31 : -.29, at = local(0,0,a);
        // 平原上的相连两城顺水倾斜，山城一版以曲墙和沿坡退台组织街坊。
        const outline = T.v ? [[-44,-5],[-36,-31],[-16,-40],[13,-39],[36,-25],[46,-5],[40,21],[21,34],[-4,40],[-36,23]] : turn(rect(42,32,6),a);
        T.grid([-29,-13,3,21,33],[-19,-3,13,25],1,a);
        enclosure(T,c,outline,[[...at(1,39),true],at(43,-4),at(-44,-3),at(2,-38)],
            {moat:T.v?1.7:2.87,earth:[170,140,94],height:4.22,cover:1.13,color:[179,139,102],edge:(x,y)=>!T.v||x< -42&&y> -13||y< -35&&x< -6||y< -26&&x>34});
        if(T.v){
            channel(T,[[-56,19],[-41,26],[-25,33],[-11,39],[-2,42],[9,43],[20,41],[32,35],[43,27],[54,22]],3.83);
            bridge(T,-11.4,38.5,11.1,3.57,S+.35,{wood:true});
            for(const [x,y,w,h] of [[-13,-18,23,4],[14,-15,16,2.6],[-18,3,15,1.6]]){
                T.reserve(x,y,w*.54,6.2,a);
                T.block(x,y,w,10.4,a,h,[188,145,105],{c:[150,114,78],p:FACE.brick});
                hall(x,y,w*.83,6.7,h+.22,3.87,2.85,ink,1,a);
            }
            grove(T,26,-11,2.6,8,6);
        } else {
            const loop = turn(box(-39,-27,-7,23),a);
            T.walls({wall:{t:1.57,h:3.11,c:[181,140,101],top:'walk'}},loop,[]);
            gate(...at(-7,8),8.5,3.43,3.34,a+S);
            T.plaza(...at(-23,-11),13,10,a,[202,171,124],.98,3);
            hall(...at(-23,-13),19,7.7,1.45,4.42,2.86,[81,98,101],2,a);
            for(const x of [-33,-14])roof(...at(x,-4),8,3.36,2.8,1.48,slate,S+a);
            channel(T,turn([[10,-42],[9,-15],[12,10],[18,39]],a),1.95);
            for(const [x,y] of [[9,-15],[11,0],[14,19]])bridge(T,...at(x,y),7.56,3.19,a,{wood:true});
            L.hall(T,...at(24,7),14,{rot:a,roof:[90,88,74]});
        }
        for(const [x,y] of [[-24,12],[-33,6],[17,19],[24,-13],[3,-23]])grove(T,...at(x,y),2.2,8,3.7);
        districts(T,{...c.house,w:5.88,d:3.61},{trees:69,fill:52});
    },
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
    mid(T, c) {
        const river=T.v===1, {hall,court,roof}=timber(T);
        const loop=river?[[-44,-19],[-33,-36],[-3,-38],[27,-31],[44,-20],[44,22],[31,34],[-30,38],[-45,19]]:rect(43,37,12);
        T.grid(river?[-28,-11,6,24]:[-29,-12,4,20,31],[-20,-4,11,25],.95,.04);
        enclosure(T,c,loop,[[4,39,true],[45,9],[-45,-5],[-10,-40]],
            {color:[178,137,103],height:4.37,moat:2.9,spacing:16,cover:1.09,earth:[161,134,96],
             edge:(x,y)=>T.v?x< -45&&y<14||y< -32&&x<41||y>40&&x<9:Math.abs(x)>49&&y>=0&&y<20||y< -31&&Math.abs(x)>26});
        if(river){
            channel(T,[[-51,23],[-25,15],[2,13],[24,14],[49,8]],2.21);
            for(const [x,y] of [[-27,16],[4,13],[26,13.5]])bridge(T,x,y,7.2,3.07,S);
            compound(T,-13,-16,25,21,{tile:[85,84,76]});
            pond(T,23,-11,12,8);
            hall(24,-21,13,5,1.12,3,1.92,slate,1);
            L.boat(T,-11,14,5.24,-.05);
            for(const [x,y] of [[12,-16],[18,-4],[30,-3],[-27,10]])grove(T,x,y,2.4,6,4.1);
        } else {
            pond(T,-21,-13,13,10,[63,108,105]);
            L.terraces3(T,14,-22,8.3,{roof:[99,77,64]});
            hall(13,-21.86,8.8,5.17,4.66,3.81,2.46,ink,1);
            for(const x of [-27,-12,16,29])court(x,18,11.3,15.2,x,x===16);
            for(const [x,y] of [[-33,-19],[-25,-2],[-15,-20],[-10,-8]])grove(T,x,y,2.42,7,3.88);
            roof(-21,-24,9.36,4.64,3.7,2,ink);
            lineTrees(T,[-34,6],[28,6],11,1.52);
        }
        districts(T,{...c.house,w:6.51,d:3.26},{trees:52,fill:51});
    },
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
    mid(T, c) {
        // 夯筑外垣顺水而曲，内城以重门和院落相接。水塘与民居之间留土路。
        const loop=[[-43,-8],[-28,-34],[6,-39],[34,-29],[46,-11],[41,19],[24,35],[-9,40],[-37,26]];
        T.organic([3,6],[N,E,S,W,2.34,-.66],6,.89);
        land(T,loop,{earth:[165,132,84],pave:[202,160,104],cover:1.2,moat:3.26,gates:[S,N,E,W+.12],edge:(x,y)=>y>8||x< -33});
        T.walls({wall:{...c.wall,t:3.75},gate:c.gate});
        inner(T,[[-22,-24],[10,-28],[23,-21],[24,2],[11,16],[-16,15],[-26,2]],{wall:{...c.wall,t:2.5,h:3.28},gate:{...c.gate,w:6.9,d:3.68}},[S,E,W]);
        const {roof} = timber(T);
        T.plaza(-2,-6,13.23,14.12,0,[190,147,91],.96,1.88);
        for(const [y,w,h] of [[-15,13,3.2],[-7,19,4.84],[3,11.6,2.77]])roof(-2,y,w,w*.42,h,2.83,[156,66,45],0,1,[161,94,57]);
        for(const x of [-13.7,9.7])roof(x,-5,21,3.63,3.22,1.87,[139,74,49],S);
        pond(T,-29,12,6.92,5.11,[76,125,111]);
        pond(T,29,-9,5.9,8,[69,117,98]);
        c.dinh(T,14,23,12.6);
        for(const [x,y] of [[-30,-9],[-23,18],[14,-12],[31,1],[23,18],[-8,25],[-16,-22]])grove(T,x,y,2.3,6,3.58);
        districts(T,{...viHouse,w:5.55,d:3.78},{trees:43,fill:53});
        T.trees(18,[64,96,44],'palm',{r:1.47,inside:false,band:6});
    },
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
    mid(T, c) {
        const {hall,roof,court,gate} = timber(T), w=T.early?34:36, h=T.early?42:43;
        T.grid([-19,0,18],[-23,-8,7,24],1.08,0,1.85);
        land(T,rect(w,h),{gates:[N,S,E],earth:[191,154,101],pave:[223,187,131],dry:true,cover:.24});
        T.walls({wall:{...c.wall,t:3.85},tower:{...c.tower,every:14,clear:9},gate:c.gate});
        avenue(T,0,-10,35,4.5);
        if(T.early){
            // 早期城障保留夯土角台、成列仓房，不设佛塔。
            terrace(T,0,-26,20,12,4.76,[115,103,85]);
            for(const x of [-24,24]){
                for(const y of [-29,-21,-13])roof(x,y,11.1,5.11,2.81,1.76,[148,114,68]);
                T.reserve(x,-21,6.15,11.4);
            }
            L.corral(T,-18,20,8.54);
            court(17,23,16,14,11);
            for(const x of [-w,w])for(const y of [-h,h])roof(x,y,6.75,5.24,8.3,2.11,[113,98,73]);
        } else {
            compound(T,0,-26,27,20,{tile:[83,109,101],wall:[182,118,76]});
            T.plaza(18,18,9.31,11.4,0,[216,187,136]);
            hall(18,11,13.25,5.64,.78,3.6,1.98,[97,112,98]);
            for(const [x,y,k] of [[12,22,4.15],[18,21,5.82],[24,22,4.15]])L.chorten(T,x,y,k);
            court(-17,18,16,17,4,true);
            gate(0,-12,9.6,4.55,2.37);
            for(const y of [-19,8,22,29])grove(T,-26,y,1.92,4,2.6);
        }
        for(const y of [-29,-12,24])L.towerHouse(T,-w-6,y,3.6,4.28,[179,136,82]);
        lineTrees(T,[-w-8,-6],[-w-8,16],5,1.42);
        districts(T,{...c.house,w:5.52,d:4.12,roof:adobe.roof},{fill:51,trees:17});
    },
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
    mid(T, c) {
        const {court,roof} = timber(T);
        const outline = [[-42,-33],[1,-40],[37,-36],[44,-6],[38,29],[18,35],[-32,37],[-45,20]];
        T.grid([-29,-12,7,24],[-21,-5,10,24],1,.085);
        enclosure(T,c,outline,[[4,36,true],[40,-4],[-8,-41],[-44,11]],{color:[162,148,118],moat:1.88,cover:.58,spacing:17,earth:[155,128,91]});
        compound(T,-4,-20,30,23,{tile:[69,92,87],wall:[152,97,65]});
        for(const x of [-23,-8,16])court(x,16,13,15,24+x,x===16);
        for(const y of [-26,-18,-10])roof(25,y,13,5.13,2.7,1.88,[135,102,64]);
        for(const [x,y] of [[-14,-47],[-40,-40],[38,-35],[46,20],[24,37],[-37,38],[-46,-18]]){
            for(let k=0;k<6;k++)T.tree(x+hash(x,k)*7-3,y+hash(y,k)*6-3,1.54+hash(k,x)*1.45,[55,82,44],'pine');
        }
        districts(T,{...c.house,w:6.08,d:3.89,roof:[[[141,112,70],3],[[178,147,89],3],[[85,96,88],3]]},{trees:45,fill:52});
    },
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
    mid(T, c) {
        const {hall,gate,court,frame} = timber(T);
        if(T.early){
            // 筑上京之前的聚落不提前出现皇城。
            const loop=blob(47,41,17,.11,T.rnd);
            T.organic([-5,3],[E,S,W,N,2.49,-.85],4,1.25);
            land(T,loop,{earth:c.soil,pave:c.road,gates:[E,S,W],cover:.46,wild:.32});
            T.walls({wall:{...c.wall,top:'bank',h:2.42},gate:{...c.gate,w:6,h:3.77,roof:[129,106,74]}});
            L.ger(T,-9,-11,13.4,{band:[123,75,48]});
            for(const [x,y,s] of [[-23,-13,7.5],[-15,-24,6.6],[7,-13,8],[21,-20,7.9],[21,-7,6.2],[13,16,8.32],[24,21,7]])L.ger(T,x,y,s);
            L.corral(T,-19,16,10);
            T.scatter(yurt,24,{inset:3.6,pad:1.47});
            for(const [x,y] of [[-31,1],[-16,30],[2,-23],[31,-2],[7,26]])grove(T,x,y,1.6,3,2.02);
            for(const [x,y] of [[-21,-10],[16,-14],[14,7]])L.wagon(T,x,y,-.4,{cover:[147,111,78]});
            for(const [x,y] of [[-31,16],[-27,24],[23,11],[29,19]])L.pole(T,x,y,2.68);
            for(const x of [-6,0,5])L.wagon(T,x,24+x*.17,.19,{cover:[187,151,104]});
            return;
        }
        // 辽上京南北两城，北城宫门和庭院东向。https://csca.pku.edu.cn/info/1008/1262.htm
        const loop=[[-40,-40],[36,-40],[36,3],[32,3],[32,42],[-33,42],[-33,3],[-40,3]];
        T.grid([-18,0,18],[11,26],.84);
        T.street([-13,-17],[40,-17],2.48);
        enclosure(T,c,loop,[[36,-17,true],[-40,-17],[0,42],[32,25],[-33,11]],
            {color:[189,157,105],height:4.21,cover:.47,spacing:16,earth:c.soil,moat:0});
        T.wallSeg([-39,3],[35,3],{...c.wall,t:2.56,h:3.65});
        gate(0,3,10,4.79,4.19);
        T.plaza(-16,-18,16.5,15.16,0,[194,163,115]);
        frame(-33,-34,1,-2,1.44,3.1,[163,99,66]);
        hall(-22,-18,19.43,9.11,1.59,4.44,3,[70,111,100],2,S);
        for(const y of [-30,-6])hall(-12,y,15,4.87,.76,2.67,1.84,slate);
        gate(1,-17,10,4.52,3.23,S);
        for(const x of [10,23])for(const y of [-29,-7])L.ger(T,x,y,7.9);
        for(const x of [-23,21])court(x,17,12.8,15,x,true);
        for(const y of [-22,-12])lineTrees(T,[5,y],[29,y],5,1.37);
        T.reserve(0,-17,38,17);
        districts(T,{...c.house,w:5.5,d:3.35},{fill:52,trees:34});
    },
    big(T, c) { c.twin(T, c, 45, 49, .10); },
    small(T, c) { c.twin(T, c, 31, 36, .06); },
    camp(T, c) { std(T, c, { loop: T.v % 2 ? rect(22, 20) : ring(25, 22, 20), gates: [E], wall: T.v % 2 ? { ...c.wall, t: 2.4, h: 3 } : { t: 1, h: 1.8, c: [136, 106, 68], top: 'stake' }, tower: null, gate: { w: 5, d: 3, h: 3.4, c: [170, 146, 104], kind: 'flat' }, street: T => T.street([0, 0], [40, 0], 1), fill: null, marks: T => { L.ger(T, -4, 0, 10, { band: [150, 52, 40] }); T.scatter(yurt, 22, { inset: 2, pad: 1 }); L.corral(T, 9, 34, 5.5, { n: 9 }); for (let i = 0; i < 4; i++) L.wagon(T, -31, -9 + i * 5, 1.4, { cover: [206, 192, 160] }); }, trees: null }); },
    pass: { trees: 14, house: yurt, marks: (T, at) => L.ger(T, ...at(0, 6), 7) },
};
// 蒙古：古列延。大帐居中，毡帐一圈圈围着，马圈、敖包、勒勒车；城只有低土墙
const MONGOL = {
    soil: [160, 146, 96], road: [178, 160, 108], hill: [124, 128, 72], wall: { t: 2.8, h: 2.8, c: [176, 154, 110], fc: [156, 132, 92], c2: [162, 142, 100], top: 'walk' }, tower: { corner: true, s: 5, h: 4.2, c: [178, 156, 112], fc: [154, 130, 90] },
    gate: { w: 7, d: 4.4, h: 4, c: [170, 148, 106], fc: [150, 126, 88], roof: [72, 124, 96], kind: 'hip' }, house: { ...yurt, w: 5.8, d: 5.8 }, trees: null,
    mid(T, c) {
        // 低土垣内按道路分出毡帐群、作坊和畜栏，南北各留一片空场。
        T.grid([-21,0,23],[0,19],1.03,0,2.02);
        land(T,[[-44,-30],[-20,-39],[31,-37],[42,-28],[44,35],[11,42],[-41,34]],{earth:c.soil,pave:c.road,gates:[N,S,E,W],cover:.19,wild:.24});
        T.walls({wall:c.wall,gate:c.gate,tower:c.tower});
        L.ger(T,-17,-14,15.3,{band:[69,104,122]});
        for(const [x,y,r] of [[-30,-21,7.42],[-16,-28,6.67],[-6,-25,6.1],[-30,-8,6.7],[12,13,9.47],[29,24,8.8],[9,28,7.33]])L.ger(T,x,y,r);
        L.corral(T,-22,17,11.27,{n:17});
        L.corral(T,50,13,6.87);
        for(const x of [12,27]){
            for(const y of [-26,-18,-10])T.house(x,y,11,5.84,0,H('gable',11,5.84,[[[146,103,64],3],[[104,105,89],3]],[174,138,88],2.21,1.72,FACE.log),T.rnd());
        }
        for(const [x,y] of [[-29,4],[-24,3],[-19,4],[5,-11],[5,-17],[5,-23]])L.wagon(T,x,y,x<0?.08:S,{cover:[197,153,99]});
        T.scatter(yurt,26,{inset:3.46,pad:1.57});
        for(const [x,y] of [[-22,-34],[-35,-14],[24,-32],[18,27],[-12,30]])L.wagon(T,x,y,.3);
        for(const x of [10,14,21,25,29])L.granary(T,x,-4,1.19,[152,115,76]);
        for(const [x,y] of [[34,-18],[-36,10],[-6,24],[23,31]])grove(T,x,y,1.95,5,3.1);
    },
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
    mid(T, c) {
        const capital=T.v===1,{hall,court,gate,frame,roof} = timber(T);
        const outline=capital?[[-43,-5],[-33,-23],[-26,-34],[-7,-42],[13,-37],[21,-30],[40,-23],[46,7],[29,21],[18,37],[-14,39],[-23,25],[-38,21]] :
            [[-45,2],[-39,-20],[-19,-35],[15,-40],[31,-28],[44,-15],[44,16],[34,31],[6,38],[-29,34],[-41,17]];
        T.street([-1,-8],[-1,41],1.98);
        T.path([[-46,4],[-22,4],[0,7],[25,5],[45,2]],1.4);
        T.grid([-26,-13,12,27],[-20,-7,18,27],.86,.03);
        enclosure(T,c,outline,[[0,41,true],[47,3],[-6,-43],[-44,4]],{moat:0,depth:2.45,spacing:21.6,color:[177,172,148],cover:1.03,edge:(x,y)=>y<6||x> -34});
        if(capital){
            compound(T,-8,-19,26,23,{tile:[71,109,107],base:1.45});
            court(18,-14,15,14,24,true);
            channel(T,[[-51,0],[-25,2],[-3,6],[23,8],[49,8]],1.44);
            for(const [x,y] of [[-24,2],[-1,6],[22,8]])bridge(T,x,y,5.72,3.24,S);
            avenue(T,-1,10,32,4);
            pond(T,-15,-13,3.12,2.85);
            for(const x of [-23,19])court(x,17,13,11.55,x);
        } else {
            // 石台、木殿、曲池，保留院墙到水边的一段空地。
            frame(-25,-27,16,-6,1.32,2.7,[159,143,112]);
            T.plaza(-7,-16,16,9,0,[197,161,113]);
            hall(-7,-17,18,8.23,1.42,4.3,2.54,[75,103,102],2);
            gate(-6,-6,9.21,4,2.77);
            for(const x of [-20,7])roof(x,-17,15.65,4.76,3.68,2.23,slate,S);
            pond(T,25,-8,8.56,11,[69,114,107]);
            hall(24,-19,9.76,4.31,.8,2.4,1.63,slate);
            court(-18,16,14,14,14,true);
            for(const x of [10,21]){
                T.reserve(x,14,3.62,4.4);
                T.block(x,14,6.6,6.6,0,1.49,[191,186,166],{c:[162,150,129],p:FACE.brick},.19);
                for(let k=0;k<3;k++){
                    const w=5.27-k*.79;
                    T.block(x,14,w*.55,w*.55,0,3.3+k*2.21,[179,175,162]);
                    T.roof(x,14,w,w,0,3.37+k*2.21,.83,[204,202,188],'hip',{c:[147,143,125],p:0});
                }
                T.drum(x,14,.44,9.82,[178,166,137]);
            }
            for(const [x,y] of [[19,-14],[30,2],[32,-10],[-29,-5]])grove(T,x,y,2.16,6,3.5);
        }
        districts(T,{...c.house,w:5.47,d:3.67,roof:[[[161,132,85],3],[slate,3],[[194,161,107],2],[ink,2]]},{fill:68,trees:47});
        T.trees(25,[53,84,44],'pine',{inside:false,r:1.74,band:5});
    },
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
    mid(T, c) {
        const {hall,gate,roof,court,pagoda,frame} = timber(T);
        const tile=[76,88,98], plaster=[232,224,207];
        const machiya=H('gable',5.58,3.29,[[tile,4],[[120,96,69],3],[[112,111,104],2]],[185,152,113],2.42,1.72,FACE.timber);
        if(T.early){
            T.grid([-31,-17,0,16,30],[-24,-11,3,16,29],.94,0,2.5);
            land(T,[[-41,-25],[-29,-38],[6,-41],[37,-36],[44,-6],[40,22],[27,38],[-9,42],[-35,34],[-44,6]],{gates:[S,E,W],earth:c.soil,pave:[206,174,130],cover:.76,wild:.12,edge:(x,y)=>x<23&&y< -14||x>32&&y>25});
            frame(-15,-36,14,-11,1.26,2.56,[198,183,151]);
            T.plaza(0,-23,12.5,10.72,0,[196,169,130],.95,2.71);
            hall(0,-27,19.53,7.7,1.22,3.8,2.85,[134,86,52]);
            for(const x of [-11,11])roof(x,-21,15.8,3.45,2.51,1.56,tile,S,0,plaster);
            gate(0,-11,10,4.92,3.12);
            avenue(T,0,-8,37,4.7);
            for(const [x,y] of [[-24,-16],[23,-22],[-22,23],[23,9],[31,22]])court(x,y,11.61,11.5,x+y);
            T.plaza(-24,4,7.72,7.73,0,[190,167,121]);
            pagoda(-24,6,5,.73,[175,70,41],tile);
            pond(T,22,-5,7,5);
            for(const x of [-30,-18,15,27])grove(T,x,-3,1.98,7,3.17);
        } else {
            const east=T.v===1;
            T.grid(east?[-32,-21,4,18,30]:[-34,-22,-9,7,21,36],[-30,-19,-4,11,24,35],.84);
            land(T,blob(49,44,16,.088,T.rnd),{gates:[S,E,W],earth:c.soil,cover:1.03,wild:.13,
                edge:(x,y)=>east?x>31&&y<32||x< -18&&y>36:y< -30&&x<22});
            const p=east?[[-30,-23],[-19,-30],[6,-30],[6,-22],[16,-21],[15,7],[1,8],[1,16],[-20,16],[-20,9],[-30,7]]:
                [[-19,-26],[15,-26],[15,-20],[28,-20],[28,2],[18,2],[18,12],[-13,12],[-13,6],[-19,6]];
            T.path(p,4.86,'canal',true);
            T.moat(1.51,3.33,[58,106,109],p,false);
            fillIn(T,p,[187,166,122]);
            T.walls({wall:{...c.stone,t:3,h:3.2,c:[158,151,131],top:'bank'}},p,[]);
            T.walls({wall:{...c.wall,t:1.16,h:4.02,c:tile,fc:plaster,top:'none'}},p,[]);
            for(const i of [0,2,5,8]){
                const [x,y]=p[i];
                roof(x,y,6.77,5.69,5.72,2.25,tile,0,1,plaster);
                if(i===0||i===5)roof(x,y,5.4,4.74,8.27,1.8,tile,S,1,plaster);
            }
            if(east){
                T.reserve(-8,-6,21,21);
                frame(-23,-23,2,3,1.67,3.88,plaster);
                T.block(-14,-12,14.44,13.8,0,3.03,[156,149,135],{c:[129,121,110],p:FACE.brick});
                for(let k=0;k<4;k++){
                    const w=14-k*2.36;
                    roof(-14,-12,w,w*.85,5.27+3.32*k,2.18,tile,k%2?S:0,1,plaster);
                }
                for(const y of [-18,-4])roof(-4,y,8,4.23,3.45,2.09,tile,0,1,plaster);
                grove(T,-18,-2,1.76,4,2.14);
                for(const y of [-14,-6,2])roof(8,y,10,5.14,3.68,1.84,tile,0,0,plaster);
                hall(-9,9,16,5.2,.67,3.17,2.12,tile);
                bridge(T,-9,19,8.63,3.8,S,{wood:true});
                channel(T,[[42,-51],[34,-39],[25,-19],[26,2],[32,17],[38,36],[46,46]],2.41);
                for(const [x,y] of [[28,-24],[25,-4],[29,11]])bridge(T,x,y,8.43,2.96);
            } else {
                T.reserve(4,-7,21,18);
                for(const [x,y,w,d] of [[-5,-15,18,7.7],[12,-11,13,6.76],[2,-3,16.5,5.66],[-6,5,9,4.11]])hall(x,y,w,d,1,3.6,2.12,tile);
                pond(T,11,5,4.77,3.41);
                bridge(T,-5,15,8.37,3.65,S,{wood:true});
                grove(T,6,7,1.63,5,3.12);
                channel(T,[[-57,12],[-41,18],[-21,24],[14,24],[41,19],[54,26]],1.92);
                for(const x of [-21,5,24])bridge(T,x,x===24?22:24,6.8,3,S);
            }
            for(const [x,y] of p.filter((_,i)=>i%3===0))grove(T,x*.72,y*.78,1.83,4,2.97);
        }
        districts(T,machiya,{trees:52,fill:71,rows:2,gap:.64});
        T.trees(16,[57,84,47],'pine',{r:1.57});
    },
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
    mid(T, c) {
        // 山上红白相间的多层院堡，山下绕寺成街。
        T.path(shift(ring(17,13,22),6,12),1.18,'road',true);
        T.organic([6,12],[E,.71,S,2.43,W,-.48],5,.94);
        land(T,blob(48,42,16,.109,T.rnd),{gates:[E,W,S],earth:c.soil,pave:c.road,dry:true,cover:.32,wild:.31});
        c.crag(T,-9,-20,26,15.2,6.71);
        // 白台逐级退进，赭红檐带在小比例下分开相邻墙面。
        const white=[229,218,195], red=[142,57,42], gold=[221,158,60];
        for(const [x,y,w,d,h] of [[-22,-18,11,8,13.25],[-9,-22,15.5,10,15.15],[4,-21,8,8,12.1],[-17,-11,13,5.7,9.78],[-3,-11,10,5.2,10.28]]){
            const color=h>14?red:white;
            T.block(x,y,w,d,0,h,color,{c:color,p:FACE.tibet},.16);
            T.block(x,y,w+.24,d+.12,0,h+.51,red,{c:red,p:0},.11);
            T.block(x,y,w-1.02,d-.92,0,h+.76,color,{c:white,p:FACE.tibet},.22);
        }
        for(const [x,y,h,w] of [[-12,-22,18.4,5.54],[-5,-22,18.4,5.1],[-22,-19,15.22,4.2],[4,-21,14.32,3.65]]){
            T.roof(x,y,w,w*.8,0,h,1.35,gold,'hip',{c:red,p:FACE.columns});
            T.dome(x,y,.43,h+1.58,[238,183,88],1.47);
        }
        for(const x of [-6,-3,0])for(let i=0;i<8;i++)T.block(x,-3-i*.76,2.8,.8,0,1.04+i*.81,[182,155,116],null,.04);
        for(const [x,y,w,d,h] of [[-31,-15,7,8,5.2],[-23,-9,9,6,8.63],[4,-11,8,5,8.26],[13,-18,6,9,5.74]]){
            T.block(x,y,w,d,0,h,[227,218,196],{c:[217,208,191],p:FACE.tibet},.32);
            T.block(x,y,w-.68,d-.68,0,h+.52,[144,63,47],{c:[134,54,42],p:0},.19);
        }
        T.plaza(6,12,12,8.92,0,[199,169,116],.96,2.42);
        L.dzong(T,6,11,18,{gold:true});
        for(const x of [-4,16])T.roof(x,11,13.53,2.7,S,3.28,1.28,[190,127,58],'hip',{c:[179,75,44],p:FACE.columns});
        for(const x of [-31,-25,-19])L.chorten(T,x,5.23,x===-25?6.11:4.28);
        pond(T,26,-12,7.64,5.5,[62,112,110]);
        for(const [x,y] of [[-28,15],[-34,-8],[19,-10],[31,-5],[12,24]])grove(T,x,y,1.68,5,3.33);
        districts(T,{...tibHouse,w:5.75,d:4.3},{trees:26,fill:51});
    },
    small(T, c) { std(T, c, { loop: blob(38, 34, 12, .14, T.rnd), gates: [S, E], wall: null, inner: .7, wild: .2, street: T => T.organic([0, 9], [S, E, W, -.4], 4, .8), marks: T => { c.crag(T, T.v % 2 ? -8 : 8, -17, 19, 12, 6); L.chorten(T, T.v % 2 ? 20 : -20, 6, 6); } }); },
    camp(T, c) { std(T, c, { loop: blob(29, 26, 12, .16, T.rnd), gates: [S], wall: null, inner: .5, wild: .4, exits: false, street: T => { if (T.v % 3 === 0) T.organic([0, 6], [S, E, W], 3, .7); }, fill: T.v % 3 === 0 ? { rows: 2 } : null, marks: T => { if (T.v % 3 === 0) { c.crag(T, 0, -12, 15, 10, 5); return; } T.scatter(black, 13, { inset: 1, pad: 2.2, rot: .2 }); L.corral(T, 22, 20, 5.5, { n: 10 }); if (!T.early && T.v % 3 === 1) L.chorten(T, -19, -17, 6); else L.ovoo(T, -19, -17, 2.4); for (let i = 0; i < 12; i++) { const a = hash(i, 2, T.seed) * 6.28, q = 24 + hash(i, 4, T.seed) * 10; T.F.box(Math.cos(a) * q, Math.sin(a) * q * .9, .8, .4, a, () => [1.1, 56, 46, 40]); } }, trees: null }); },
    pass: { trees: 3, rock: [164, 148, 120], marks: (T, at) => L.dzong(T, ...at(0, 0), 12) },
};
// 西域：绿洲圆城、泥平顶、方座佛塔、白杨与葡萄田
const WESTERN = {
    era: 1000, soil: [208, 182, 136], road: [220, 196, 150], hill: [176, 150, 110], wall: { t: 3.6, h: 4.8, c: [214, 186, 138], fc: [194, 164, 116], c2: [202, 174, 126], top: 'walk' }, tower: { every: 13, s: 5, h: 5.8, c: [214, 186, 138], fc: [192, 162, 114], shape: 'round' }, gate: { w: 7.4, d: 5, h: 5.6, c: [210, 182, 134], fc: [190, 160, 112], kind: 'flat' },
    house: H('flat', 6, 5, [[[214, 188, 142], 5], [[204, 174, 126], 3]], [200, 170, 122], 2.1), trees: [[20, [96, 124, 58], 'cypress', { r: 1.2 }], [12, [104, 126, 60]]],
    holy(T, x, y, s) { if (T.early) L.stupa(T, x, y, s, { sq: true, c: [224, 208, 172], tip: [196, 150, 84] }); else { L.tomb(T, x, y, s * .9, { c: [214, 190, 146], dome: [84, 148, 138] }); L.minaret(T, x + s * .8, y, 1.1, 9, [210, 180, 130], [84, 148, 138]); } },
    oasis(T, x, y) { for (let i = 0; i < 4; i++) plot(T, x + (i & 1) * 8, y + (i >> 1) * 6.4, 7, 5.4, 0, i % 3 ? [112, 132, 62] : [140, 142, 72], .9); },
    mid(T, c) { c.small(T, c, 45, 42); },
    small(T, c, rx = 35, ry = 33) { std(T, c, { loop: T.v % 3 === 1 ? blob(rx, ry, 11, .1, T.rnd) : ring(rx, ry, 30), gates: T.v % 2 ? [S, N] : [E, W, S], street: T => { T.path(ring(rx * .5, ry * .5, 20), .7, 'road', true); T.radial(6, .3, [], .75, rx * .2); }, marks: T => { c.holy(T, 0, 0, 11); c.oasis(T, rx * .98, ry * .72); } }); },
    camp(T, c) { std(T, c, { loop: T.v % 2 ? rect(19, 18) : ring(21, 19, 22), gates: [S], tower: { corner: T.v % 2 === 1, every: T.v % 2 ? 0 : 15, s: 4.4, h: 5.6, c: c.wall.c, fc: c.wall.fc, shape: 'round' }, gate: { ...c.gate, w: 6, d: 4 }, street: T => T.grid([0], [-6, 7], .8), marks: T => { c.oasis(T, 24, 5); if (T.v % 3 === 0) c.holy(T, -28, 13, 7); }, trees: [14, [96, 124, 58], 'cypress'] }); },
    pass: { trees: 3, rock: [190, 160, 118], marks: (T, at) => WESTERN.holy(T, ...at(8, 0), 6) },
};
// 河中：三重城（堡、内城、外城）。早期粟特土堡，伊斯兰化后松石蓝圆顶与高门
const CENTRAL_ASIA = {
    era: 750, soil: [198, 170, 126], road: [212, 186, 142], hill: [160, 140, 98], wall: { t: 3.4, h: 5, c: [206, 176, 130], fc: [184, 152, 108], c2: [192, 162, 118] }, tower: { every: 10, s: 4, h: 5.8, c: [206, 176, 130], fc: [182, 150, 106], shape: 'round' }, gate: { w: 7, d: 5, h: 7, c: [206, 176, 130], fc: [186, 156, 112], kind: 'twin', ts: 4 },
    house: { ...H('court', 7.4, 6.6, [[[208, 180, 134], 5], [[194, 166, 122], 3]], [194, 162, 116], 2.2), yard: [104, 124, 62] }, trees: [18, [92, 118, 56]],
    ark(T, x, y, r) { L.citadelTell(T, x, y, r, { c: [204, 172, 126] }); },
    big(T, c) { c.mid(T, c); },
    mid(T, c) {
        const silk=T.v===1;
        const loop=T.early ? [[-40,-22],[-22,-36],[26,-35],[43,-15],[42,16],[25,35],[-16,37],[-45,15]] :
            silk ? blob(48,43,17,.091,T.rnd) : [[-43,-28],[-12,-39],[31,-38],[44,-20],[42,26],[21,35],[-27,39],[-44,23]];
        T.organic([4,6],[S,E,W,N,.88,2.47,-2.33],6,.95);
        ramparts(T,loop,[[3,43],[44,0],[-47,4],[5,-43]],{color:[200,164,112],round:true,spacing:11.4,cover:.45,h:4.65,earth:[179,141,91]});
        if(T.early){
            c.ark(T,-20,-15,13);
            cloister(T,13,-13,22,17,0,{tile:[156,107,63],face:[208,163,105]});
            L.stupa(T,15,14,14.35,{sq:true,c:[224,198,149]});
            L.marketSquare(T,-7,8,9,5);
            L.bazaar(T,[-21,17],[1,19],3.9);
            for(const x of [-24,3,23])grove(T,x,24,1.93,6,3.75);
        } else {
            // 土垒内堡、庭院与成片土坯屋。市街绕过院门，避免穿过穹顶。
            c.ark(T,silk?-23:20,-15,12.5);
            const x=silk?9:-12;
            if(!silk){
                T.walls({wall:{t:1.49,h:3.48,c:[191,144,87],top:'walk'}},box(6,-31,37,-1),[]);
                channel(T,[[-57,24],[-32,21],[-27,6],[-29,-14],[-22,-46]],1.54,[75,126,113]);
                for(const y of [-14,2,14])bridge(T,y===2?-27:-29,y,5.62,2.7,0,{wood:true});
            }
            L.mosqueIwan(T,x,-10,22.4,{c:[207,169,113]});
            T.plaza(x,6,11.4,4.36,0,[227,196,142],.96,2.32);
            for(const u of [x-9,x+9])L.minaret(T,u,2,1.13,8.92,[200,152,91],[53,127,153]);
            if(silk){
                L.bazaar(T,[-19,14],[19,14],4.68,[174,120,75]);
                for(const a of [-16,1,16])cupola(T,a,14,2.32,4.42,[73,148,150],undefined,{lantern:false});
                L.tank(T,-18,1,13,9,{rim:.18});
                lineTrees(T,[-24,7],[-12,7],4,1.5);
            } else {
                L.bazaar(T,[13,0],[13,23],4.74,[180,129,76]);
                L.tomb(T,-13,19,13.2,{dome:[61,137,155],c:[207,165,107]});
                L.charbagh(T,0,19,10,10);
            }
            for(const [x,y] of [[-29,13],[29,7],[5,26],[-10,-28]])grove(T,x,y,1.8,6,3.44);
        }
        T.fill({...c.house,w:6.53,d:5.6},{rows:2,gap:.79});
        districts(T,adobe,{fill:57,trees:28,rows:1});
    },
    small(T, c) { std(T, c, { loop: T.v % 2 ? rect(35, 32, 6) : blob(37, 33, 13, .08, T.rnd), gates: T.v % 2 ? [S, N] : [S, E, W], street: T => T.organic([2, 4], [S, E, W, N], 6, .8), marks: T => { c.ark(T, T.v % 2 ? 19 : -19, -14, 8.6); if (T.early) L.fireTemple(T, 4, 0, 9); else L.mosqueIwan(T, 4, 2, 15, { c: [208, 178, 130] }); } }); },
    camp(T, c) { std(T, c, { loop: rect(20, 20), gates: [E], wall: { ...c.wall, t: 3, h: 5.6, f: FACE.columns, fc: [206, 176, 130] }, tower: { corner: true, every: 13, s: 4, cs: 6, h: 6.4, ch: 8, c: c.wall.c, fc: c.wall.fc, shape: 'round' }, gate: { ...c.gate, w: 5 }, street: T => T.grid([-2], [0], 1.2), marks: T => { L.keepSquare(T, 0, -8, 9, { c: [210, 180, 132], h: 7, shape: 'round' }); T.scatter(H('yurt', 5, 5, [[[224, 214, 192], 1]], null), 0); } }); },
    pass: { trees: 4, marks: (T, at) => L.keepSquare(T, ...at(8, 0), 7, { c: [208, 178, 130], h: 7 }) },
};
export default { CENTRAL, WEI, JIANGNAN, BASHU, HUGUANG, VIETNAMESE, HEXI, NORTHEAST, XIANBEI, MONGOL, KOREA, JAPAN, TIBET, WESTERN, CENTRAL_ASIA };
