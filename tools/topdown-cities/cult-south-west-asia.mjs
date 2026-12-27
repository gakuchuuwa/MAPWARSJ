/** 南亚、东南亚、西亚 */
import { rect, ring, blob, turn, shift, star, FACE, noise, hash } from './town.mjs';
import * as L from './landmarks.mjs';
import { std, E, S, W, N, H, R, inner, fillIn, pond, plot, TILE, THATCH, REDT, MUD, WOOD, WHITE } from './plan.mjs';
import { land, grove, channel, basin, bridge, districts, lineTrees } from './grand/land.mjs';
import { ramparts, terrace, sanctuary, cloister, cupola, marble, lime, adobe, villa, lead, gilt } from './grand/masonry.mjs';
const PI = Math.PI, mul = (c, m) => c.map(v => v * m);
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const squares = (T, list, c, o = {}) => { for (const h of list) { const P = rect(h, h * (o.k ?? 1)); for (let i = 0; i < 4; i++) T.street(P[i], P[(i + 1) % 4], o.w ?? .9); } };

// 南印度：同心方院神庙居中，四面高塔门，街道一圈圈绕着神庙，水池
const INDIA = {
    era: 600, soil: [196, 134, 92], road: [212, 156, 112], hill: [126, 128, 66], wall: { t: 3, h: 5, c: [188, 160, 122], fc: [164, 134, 98], c2: [176, 144, 106] }, tower: { every: 13, s: 5, h: 5.8, c: [190, 162, 124], fc: [162, 132, 96], shape: 'round' },
    gate: { w: 8.4, d: 5.4, h: 6, c: [196, 162, 116], fc: [168, 136, 98], roof: [196, 144, 92], kind: 'hip' }, house: H('hip', 6.6, 4.6, [[[176, 100, 66], 5], [[168, 134, 82], 4], [[206, 178, 138], 2]], [220, 196, 158], 1.9, 1.5), trees: [[22, [70, 110, 48], 'palm'], [14, [82, 114, 50]]],
    holy(T, x, y, s) { if (T.early) { L.stupa(T, x, y, s * .52, { c: [206, 176, 134] }); for (const [a, b] of [[-1, 0], [1, 0]]) L.vihara(T, x + a * s * .44, y, s * .22, { c: [186, 128, 86] }); } else L.dravida(T, x, y, s); },
    big(T, c) { std(T, c, { loop: rect(50, 46), gates: [S, N, E, W], moat: [2.4, 2.4], street: T => { squares(T, [24, 35], c, { k: .94 }); T.grid([0], [0], 1, 0, 1.7); }, marks: T => { c.holy(T, 0, 0, T.early ? 40 : 38); L.tank(T, 30, 29, 10, 8); L.tank(T, -30, -28, 8, 7); } }); },
    mid(T, c) {
        // 早期阿努拉德，白色覆钵、寺院和蓄水池；其余按街市、水池与塔门组织。
        const house={...c.house,w:5.59,d:3.76,roof:[[[172,91,59],4],[[195,125,79],3],[[184,150,88],2],[[227,191,136],1]]};
        if(T.early){
            const loop=[[-42,-21],[-23,-38],[23,-36],[39,-26],[45,-5],[36,23],[6,37],[-31,32],[-45,11]];
            T.organic([3,6],[N,S,W,E,-.8,2.4],6,1.15);
            land(T,loop,{earth:[186,138,90],pave:[227,183,131],gates:[N,S,W,E],cover:1.12,moat:2.16});
            T.walls({wall:{...c.wall,t:2.37,h:3.18,top:'walk'},gate:{...c.gate,h:3.82}});
            T.disc(-12,-10,15.86,[212,170,117]);
            L.stupa(T,-12,-10,22.8,{c:[239,231,208],k:.91});
            for(const [x,y,r] of [[20,-17,11.8],[9,18,9.6],[-28,8,6.36]])L.stupa(T,x,y,r,{c:[222,186,139],sq:true});
            cloister(T,13,0,17.43,12.64,.04,{tile:[160,79,45],face:[194,131,80],depth:2.33});
            pond(T,-13,18,10.4,6.31,[72,117,99]);
            grove(T,-22,14,3.62,10,5);
            lineTrees(T,[-5,6],[-4,24],5,1.8);
        } else if(T.v===0){
            squares(T,[19,29],c,{k:.93,w:1.11});
            T.grid([0],[0],1,0,1.92);
            ramparts(T,rect(42,37,7),[[0,38],[0,-38],[43,0],[-43,0]],{color:[188,143,100],earth:c.soil,cover:.84,dry:false,h:4.24,gate:'arch',
                edge:(x,y)=>x>46&&y>3&&y<21});
            T.plaza(0,0,16.46,15.92,0,[221,176,117],.98,2.43);
            terrace(T,0,0,30.61,30.61,0,.49,[207,175,119],2);
            L.dravida(T,0,0,28.7);
            L.gopuram(T,0,14.31,8,0,[218,168,103]);
            L.tank(T,-26,15,13.7,15.8,{rim:.21});
            T.block(23,-10,11.92,17.83,0,.41,[218,177,126],{c:lime,p:FACE.brick},.08);
            L.marketSquare(T,23,-10,6,9,0,[220,181,132]);
            for(const x of [-21,23])cloister(T,x,-25,14.32,10,0,{tile:[156,74,46],depth:2.51});
            T.block(0,22,22.12,4.41,0,.4,[167,152,84],{c:lime,p:FACE.brick},.09);
            lineTrees(T,[-10,22],[11,22],6,1.4);
            bridge(T,0,18.35,7.24,3.12,S,{rise:.35,col:lime});
        } else if(T.v===1){
            T.organic([-2,5],[S,E,W,N,2.5,-.89],8,1.04);
            ramparts(T,blob(47,43,16,.097,T.rnd),[[6,43],[47,-4],[-49,6],[-6,-44]],{color:[164,129,96],round:true,dry:false,cover:.78,earth:[183,130,82]});
            // 不同年代的共用图以蓄水、列廊和园院为主。
            T.plaza(-8,-11,17.68,13.54,0,[210,168,105]);
            cloister(T,-8,-11,34,25,0,{tile:[160,80,51],face:[201,163,119],depth:3.67,h:3.93,tree:false});
            L.tank(T,-8,-10,20,11.69,{rim:.2});
            T.block(19,-12,13.6,14.9,0,4.43,[218,187,137],{c:[194,158,114],p:FACE.arcade});
            cupola(T,19,-12,5.72,5.26,[223,198,155],[201,164,113],{lantern:false});
            for(const x of [-19,0,21])grove(T,x,8,2.23,6,3.24);
            L.marketSquare(T,2,17,11,4.5,.1);
            L.tank(T,-23,16,10,9);
        } else {
            // 印度东岸。水边短墙圈守仓院，红瓦市街沿河湾延伸。
            const loop=[[-39,-29],[-17,-37],[18,-37],[33,-19],[31,11],[39,28],[5,39],[-33,28],[-42,-3]];
            T.grid([-26,-12,4,21],[-20,-4,11,24],.94,.12);
            land(T,loop,{earth:[186,131,80],gates:[N,S,W],pave:[219,166,119],cover:1.12,edge:(x,y)=>x< -4||x<14&&y< -35});
            basin(T,[[36,-49],[52,-40],[54,42],[46,49],[34,22],[34,8],[38,-16]],[60,116,122],20);
            channel(T,[[-50,8],[-26,10],[7,13],[39,8]],1.98);
            for(const x of [-24,4,22])bridge(T,x,x===4?12.7:10.6,7.1,2.96,S);
            const fort=shift(turn(star(13.79,4,1.2,PI/4),.11),15,-10);
            T.walls({wall:{t:2.32,h:3.62,c:[196,160,120]}},fort,[]);
            cloister(T,15,-10,16,12.5,.11,{tile:[162,83,56],depth:2.67});
            L.dravida(T,-18,-10,19);
            L.tank(T,-14,20,12.5,8.2,{rim:.18});
            L.boat(T,40,-6,8.1,S+.06,{sail:[219,190,139]});
        }
        districts(T,house,{trees:47,fill:53,rows:2,gap:.72});
        if(T.v===2){
            for(const [x,y] of [[-37,17],[-27,26],[-12,-33],[21,-28],[9,31],[-29,-26]])T.tree(x,y,2.3,[60,106,51],'palm');
        } else T.trees(19,[63,107,52],'palm',{r:1.68,inside:T.v===0&&!T.early,band:6});
    },
    small(T, c) { std(T, c, { loop: rect(35, 32, 5), gates: [S, E, W], street: T => { squares(T, [14, 25], c, { k: .92 }); T.grid([0], [0], .9, 0, 1.2); }, marks: T => { c.holy(T, 0, -1, 23); L.tank(T, 22, 19, 8, 6.4); } }); },
    camp(T, c) { std(T, c, { loop: blob(27, 24, 12, .1, T.rnd), gates: [S], wall: { ...c.wall, t: 2.4, h: 4.2 }, street: T => T.grid([0], [4], .8), marks: T => { c.holy(T, 0, -8, 13); L.tank(T, 13, 11, 6, 5); } }); },
    pass: { trees: 24, marks: (T, at) => L.tank(T, ...at(8, 4), 6, 5) },
};
// 印度北部：红砂岩墙、八角棱堡、四分花园、白穹顶；更早是木栅土城和窣堵坡
const MUGHAL = {
    era: 1200, soil: [196, 158, 118], road: [212, 178, 138], hill: [138, 136, 84], wall: { t: 3.4, h: 6, c: [184, 96, 74], fc: [160, 76, 58], c2: [172, 104, 82] }, tower: { every: 13, s: 5.4, h: 7, c: [186, 98, 76], fc: [156, 74, 56], shape: 'round', roof: 'dome', rc: [232, 226, 212] },
    gate: { w: 8, d: 5.4, h: 8, c: [186, 98, 76], fc: [160, 76, 58], kind: 'twin', ts: 4.8, troof: 'dome', roof: [232, 226, 212] }, house: { ...H('court', 7.4, 6.6, [[[214, 186, 150], 5], [[200, 162, 126], 3]], [204, 166, 128], 2.2), yard: [92, 120, 56] }, trees: [26, [78, 112, 52]],
    dress(T, o) { return T.early ? { wall: { t: 3.6, h: 4.6, c: [176, 124, 86], fc: [152, 100, 68], c2: [160, 122, 80], top: 'walk' }, tower: { every: 13, s: 4.4, h: 6.6, c: [138, 104, 70], f: FACE.timber, roof: 'hip', rc: [156, 118, 72] }, gate: { w: 8, d: 5, h: 5.4, c: [168, 118, 82], roof: [156, 118, 72], kind: 'gable' }, moat: [2.4, 3], house: H('gable', 6.6, 4.6, [[[164, 128, 76], 5], [[176, 104, 70], 3]], [178, 134, 94], 1.9, 1.7), ...o } : o; },
    big(T, c) { std(T, c, c.dress(T, { loop: rect(50, 45, 12), gates: [S, N, E, W], street: T => { T.grid([-34, -14, 8, 30], [-8, 8, 26], .9); T.street([-60, 8], [60, 8], 1.7); }, marks: T => { if (T.early) { L.palace(T, -10, -25, 26, { roof: [156, 118, 72], wall: [150, 100, 66], terrace: [186, 146, 104] }); L.stupa(T, 25, -20, 15); L.vihara(T, -30, 24, 10); L.pole(T, 10, -8, 8, [214, 196, 160]); return; } const F = box(-46, -40, 0, -6); T.walls({ wall: { ...c.wall, t: 2.4 }, tower: { ...c.tower, corner: true, every: 12, s: 4.4 } }, F, []); L.charbagh(T, -23, -24, 26, 20); L.columnHall(T, -39, -23, 9, { c: [214, 142, 108] }); L.mosqueIwan(T, 25, -20, 20, { c: [196, 110, 84], dome: [236, 230, 216] }); L.tomb(T, 28, 26, 15, { min: true }); } })); },
    mid(T, c) {
        const old=T.early, river=T.v===1;
        const outline=old ? [[-45,-17],[-32,-31],[8,-37],[37,-32],[46,-16],[46,17],[21,31],[-30,35],[-45,19]] :
            river ? [[-43,-24],[-16,-37],[21,-37],[35,-19],[29,9],[34,29],[9,39],[-29,33],[-44,6]] : rect(43,37,11);
        T.grid([-29,-13,6,22],[-21,-4,12,24],1.08,old?-.11:0);
        T.street([-43,6],[40,6],1.87);
        const style=c.dress(T,{});
        land(T,outline,{earth:old?[175,128,85]:c.soil,pave:[222,185,137],gates:[S,E,W,N],moat:old?3:river?0:2.42,cover:.82,edge:x=>!river||x<27});
        T.walls(old ? style : {wall:c.wall,tower:{...c.tower,s:5.81,every:16.6,roof:null},gate:{...c.gate,troof:null}});
        if(!old)for(const g of [T.gates[0],T.gates[2]]){
            const [x,y]=g.p;
            for(const a of [-4.4,4.4])T.dome(x+Math.cos(g.r)*a+g.n[0]*.8,y+Math.sin(g.r)*a+g.n[1]*.8,1.71,10.17,[225,183,146],.86);
        }
        if(old){
            const fort=box(-31,-24,0,1);
            T.walls({wall:{...style.wall,t:1.65,h:2.82}},fort,[]);
            L.palace(T,-16,-11,22.41,{roof:[133,81,52],wall:[159,94,52],terrace:[204,164,119]});
            L.stupa(T,19,-12,17.31,{sq:true,c:[213,178,129]});
            L.tank(T,18,16,14,10,{rim:.19});
            for(const x of [-25,-16,-7])L.hall(T,x,16,8,{kind:'gable',roof:[159,93,54]});
            for(const x of [-34,-30,30])grove(T,x,3,2.23,6,3.15);
            districts(T,{...style.house,w:5.82,d:3.54},{fill:64,trees:42});
            return;
        }
        if(river){
            basin(T,[[43,-48],[53,-29],[49,1],[51,37],[36,44],[35,28],[29,9],[35,-19]],[66,116,113],19);
            for(let j=0;j<4;j++)T.block(27+j*.98,4,2.33,17.17,S*.036,2.17-.47*j,[196,137,91],null,.06);
            L.boat(T,35,7,7.3,1.53);
            L.shikhara(T,14,-13,19,{c:[215,157,94]});
            L.shikhara(T,15,3,12,{c:[228,192,131]});
            L.citadelTell(T,-21,-13,12.6,{c:[192,129,78]});
            L.charbagh(T,-11,16,22,15);
            L.bazaar(T,[-7,-7],[-6,9],3.49);
        } else {
            const fort=box(-35,-29,3,1);
            T.walls({wall:{...c.wall,h:4.75,t:2.17},tower:{...c.tower,every:23,corner:true,s:4.37,h:5.62,rc:[216,157,112]}},fort,[]);
            L.charbagh(T,-16,-13,29,21);
            L.columnHall(T,-25,-14,10.84,{c:[236,212,181]});
            T.plaza(20,-10,11.2,12.33,0,[203,137,91],.99,1.92);
            L.tomb(T,20,-13,16.2,{c:[187,96,72],dome:[244,230,202],min:true});
            cupola(T,20,-13,4.48,6.71,[233,220,199],[196,113,80],{rise:1.14,lantern:false});
            L.bazaar(T,[-29,12],[3,12],4.4,[184,108,75]);
            L.tank(T,17,18,15.47,10.6,{rim:.19});
            lineTrees(T,[-29,7],[27,7],11,1.35);
        }
        T.fill({...c.house,w:6.02,d:5.28},{rows:2,gap:.71});
        districts(T,adobe,{trees:33,fill:51});
    },
    small(T, c) { const q = T.v % 2 ? -1 : 1; std(T, c, c.dress(T, { loop: rect(35, 31, 8), gates: T.v % 2 ? [S, N] : [S, E, W], street: T => T.grid([-15, 2, 19], [-10, 8], .85, 0, 1.3), marks: T => { if (T.early) L.stupa(T, 10 * q, -14, 13); else { L.tomb(T, 12 * q, -14, 13); L.charbagh(T, -14 * q, 17, 11, 9); } } })); },
    camp(T, c) { std(T, c, c.dress(T, { loop: rect(22, 20, 6), gates: [S], moat: null, street: T => T.grid([0], [2], .9), marks: T => T.early ? L.stupa(T, 0, -9, 8) : L.tomb(T, 0, -9, 9) })); },
    pass: { trees: 20, marks: (T, at) => T.early ? L.stupa(T, ...at(8, 0), 7) : L.tomb(T, ...at(8, 0), 7) },
};
// 孟加拉：到处是水塘，弯脊草屋；十字大寺方院
const beHouse = H('curved', 6.4, 4.6, [[[170, 140, 84], 6], [[176, 96, 64], 2]], [186, 142, 96], 1.6, 1.7);
const BENGALIS = {
    era: 750, soil: [158, 132, 90], road: [184, 154, 108], hill: [82, 112, 56], wall: { t: 4, h: 4.2, c: [186, 108, 78], fc: [162, 86, 60], c2: [138, 128, 72] }, tower: { every: 20, s: 5.4, h: 5, c: [188, 110, 80], fc: [158, 84, 58], shape: 'round' }, gate: { w: 8, d: 5.4, h: 5.6, c: [186, 108, 78], fc: [160, 84, 58], roof: [170, 94, 64], kind: 'gable' }, house: beHouse, trees: [[26, [70, 114, 48], 'palm'], [20, [78, 116, 50]]],
    holy(T, x, y, s) { T.early ? L.stupa(T, x, y, s * .5, { sq: true, c: [190, 116, 82], tip: [214, 170, 110] }) : L.vihara(T, x, y, s); },
    town(T, c, w, h, s, ponds) { std(T, c, { loop: rect(w, h, 5), gates: [S, N, E, W], moat: [2.2, 4.2, [66, 116, 104]], street: T => T.organic([0, h * .3], [S, N + .3, E, W, 2.3], 6, .8), under: T => { for (const p of ponds) pond(T, ...p, [72, 124, 104], .12); }, marks: T => { c.holy(T, w * -.08, h * -.22, s); } }); },
    big(T, c) { c.town(T, c, 50, 45, 32, [[-36, 26, 7, 5], [34, -26, 7, 6], [34, 22, 6, 5], [-36, -28, 5, 5], [8, 34, 6, 4]]); },
    mid(T, c) {
        // 曲檐砖屋与池塘，低地的水渠连到城壕。
        T.organic([0,6],[N+.3,S,E,W,.79,2.4],7,.86);
        land(T,rect(42,36,7),{earth:[164,124,79],pave:c.road,moat:4.23,cover:1.17,verge:8.37,gates:[S,N,E,W]});
        T.walls({wall:{...c.wall,t:3.2},tower:c.tower,gate:c.gate});
        for(const [x,y,w,d] of [[-28,14,8,6],[27,-18,7,10],[19,24,8,5],[-29,-21,6,4]])pond(T,x,y,w,d,[68,119,97]);
        channel(T,[[-47,9],[-21,15],[1,14],[21,9],[48,8]],1.64);
        for(const [x,y] of [[-20,15],[1,14],[22,9]])bridge(T,x,y,5.48,3.15,S,{wood:true});
        T.plaza(-4,-11,14.2,13.67,0,[183,116,74],.98,2.33);
        T.walls({wall:{t:1.18,h:2.18,c:[152,79,53],top:'walk'}},box(-18,-24,10,2),[]);
        for(const q of [-1,0,1]){
            T.block(-4+q*7.06,-16,7.31,9.3,0,4.34,[185,92,62],{c:[165,77,49],p:FACE.arcade});
            cupola(T,-4+q*7.06,-16,q?2.88:3.67,q?4.8:5.67,[128,127,109],[177,97,62],{lantern:false,rise:.79});
        }
        L.tank(T,-4,-5,10.4,5.42,{rim:.13});
        for(const [x,y] of [[-34,0],[-20,20],[7,26],[23,-7],[32,14]])grove(T,x,y,2.12,6,3.34);
        districts(T,{...c.house,w:5.77,d:3.46},{trees:62,fill:52});
        T.trees(24,[65,105,51],'palm',{inside:false,band:6});
    },
    small(T, c) { c.town(T, c, 35, 31, 21, [[-24, 17, 5, 4], [24, -14, 5, 5], [20, 18, 5, 3.6]]); },
    camp(T, c) { std(T, c, { loop: blob(29, 25, 11, .16, T.rnd), gates: [S], wall: null, inner: .7, wild: .3, street: T => T.organic([0, 0], [S, N, E], 3, .7), under: T => { pond(T, -13, 8, 6, 5, [72, 124, 104]); pond(T, 14, -9, 6, 4.6, [72, 124, 104]); pond(T, 10, 14, 4.4, 3.4, [72, 124, 104]); }, marks: T => c.holy(T, -8, -11, 9) }); },
};
// 古吉拉特：锡卡拉塔庙群、阶梯水池、带收分石塔的墙、街坊成团
const GURJARAS = {
    era: 500, soil: [206, 174, 130], road: [220, 190, 148], hill: [156, 144, 92], wall: { t: 3, h: 5.4, c: [212, 176, 124], fc: [190, 150, 100], c2: [198, 162, 114] }, tower: { every: 10, s: 5, h: 6.4, c: [214, 178, 126], fc: [188, 148, 98], shape: 'round' }, gate: { w: 7, d: 5, h: 7.4, c: [212, 176, 124], fc: [188, 148, 98], kind: 'twin', ts: 4.8, roof: [214, 178, 126] },
    house: { ...H('court', 7, 6.4, [[[214, 180, 130], 4], [[190, 118, 82], 3]], [204, 164, 114], 2.3), yard: [96, 120, 56] }, trees: [18, [92, 116, 54]],
    holy(T, x, y, s) { T.early ? L.stupa(T, x, y, s * .8, { c: [216, 186, 140] }) : L.shikhara(T, x, y, s); },
    town(T, c, loop, k) { std(T, c, { loop, gates: [S, N, E, W], street: T => T.organic([2, 6], [S, E, N, W, .8, 2.5, -.8], 7, .75), marks: T => { c.holy(T, -8 * k, -15 * k, 17 * k); c.holy(T, 12 * k, -19 * k, 12 * k); if (k > .8) c.holy(T, -27 * k, 4 * k, 11 * k); L.tank(T, 23 * k, 9 * k, 15 * k, 11 * k); if (k > .8) L.tank(T, -16 * k, 27 * k, 5, 12, { rim: .42 }); } }); },
    big(T, c) { c.town(T, c, blob(52, 47, 15, .08, T.rnd), 1.12); },
    mid(T, c) {
        // 萨巴尔马蒂河岸、城塞和内向的街坊。西印度另版围绕阶井、庙塔和商道。
        const river=T.v===0, loop=river?[[-35,-20],[-14,-38],[12,-38],[36,-27],[45,-6],[40,19],[23,33],[-9,37],[-34,22],[-29,0]]:blob(48,40,14,.105,T.rnd);
        T.organic([5,8],[N,E,S,W,.82,2.38,-.82],7,.88);
        ramparts(T,loop,[[38,9],[-34,-6],[2,38],[4,-39]],{color:[201,152,94],round:true,spacing:12.35,edge:(x,y)=>river?x> -29:x>16||y<0,earth:[193,149,98]});
        if(river){
            basin(T,[[-48,-43],[-36,-27],[-35,-20],[-29,0],[-34,22],[-25,39],[-44,41],[-50,28],[-46,1],[-53,-22]],[73,119,110],18);
            L.castle(T,-16,-12,18,{c:[178,112,68],shape:'round'});
            L.mosqueCourt(T,12,-10,20.65,{c:[209,161,94],dome:[219,188,133],mh:8.2});
            for(const x of [6,12,18])cupola(T,x,-5.7,2.73,x===12?5.8:4.4,[220,184,131],lime,{lantern:false,rise:.77});
            L.bazaar(T,[-20,5],[21,5],3.42,[189,113,71]);
            L.marketSquare(T,1,13,10,4.2);
            L.shikhara(T,22,19,12);
        } else {
            L.shikhara(T,-13,-12,20,{c:[226,187,132]});
            L.shikhara(T,10,-17,13.42);
            L.tank(T,17,8,19.34,13.4,{rim:.28});
            for(let i=0;i<7;i++){
                T.block(-20,5+i*3.23,9.18-i*.65,3.46,0,1.84-i*.235,[215,180,123],{c:[162,119,68],p:FACE.brick},.15);
                for(const x of [-25,-15])T.block(x,5+i*3.23,1.7,2.59,0,2.2,[197,138,83]);
            }
            L.tank(T,-20,0,9,8.16,{rim:.17});
            lineTrees(T,[6,17],[28,17],5,1.79);
        }
        T.fill({...c.house,w:6.32,d:5.28},{gap:.82,rows:2});
        districts(T,{...adobe,roof:c.house.roof},{trees:35,fill:51});
    },
    small(T, c) { c.town(T, c, blob(37, 33, 13, .1, T.rnd), .78); },
    camp(T, c) { std(T, c, { loop: blob(26, 23, 12, .1, T.rnd), gates: [S], street: T => T.organic([0, 2], [S, E, W], 3, .7), marks: T => { c.holy(T, -3, -9, 12); L.tank(T, 12, 8, 8, 6); } }); },
};
// 五河流域：锡尔卡普式长条格网、圆大窣堵坡、平顶泥砖；伊斯兰化后白圆顶高墓
const PURU = {
    era: 1000, soil: [198, 164, 120], road: [214, 182, 138], hill: [150, 134, 90], wall: { t: 3.4, h: 5, c: [196, 156, 112], fc: [172, 130, 90], c2: [182, 146, 104] }, tower: { every: 11, s: 5, h: 5.8, c: [196, 156, 112], fc: [170, 128, 88] }, gate: { w: 7.6, d: 5.4, h: 6, c: [196, 156, 112], fc: [170, 128, 88], kind: 'flat' }, house: { ...H('court', 7.4, 5.6, [[[206, 170, 124], 5], [[190, 150, 106], 3]], [190, 148, 104], 2.2), yard: [96, 122, 58] }, trees: [16, [88, 116, 54]],
    holy(T, x, y, s) { T.early ? L.stupa(T, x, y, s, { c: [224, 208, 176] }) : L.tomb(T, x, y, s * .9, { c: [200, 130, 92], wall: [186, 112, 78], dome: [236, 230, 216] }); },
    town(T, c, w, h, k) { std(T, c, { loop: [[-w, -h], [w * .8, -h], [w, -h * .6], [w, h * .7], [w * .7, h], [-w * .9, h]], gates: [N, S, E], street: T => { T.street([0, -80], [0, 80], 1.9); for (let y = -h + 8; y < h; y += 11.5) T.street([-w, y], [w, y], .7); }, marks: T => { c.holy(T, w * .46, -h * .52, 14 * k); L.temple(T, -w * .46, -h * .3, 11 * k, PI / 2, { c: [214, 190, 146], roof: [196, 160, 112] }); if (k > .9) c.holy(T, -w * 1.45, h * .3, 13 * k); }, fill: { rows: 5 } }); },
    big(T, c) { c.mid(T, c); },
    mid(T, c) {
        const early=T.early;
        const loop=early?[[-35,-40],[22,-41],[35,-29],[35,17],[25,41],[-30,42]]:[[-43,-24],[-16,-40],[18,-37],[39,-25],[42,20],[21,36],[-29,36],[-44,9]];
        T.grid(early?[-18,0,19]:[-28,-11,6,23],early?[-28,-13,4,21,32]:[-23,-6,11,25],1,early?0:-.11,1.85);
        ramparts(T,loop,[[0,44],[37,4],[0,-44],[-42,-8]],{color:early?[193,152,95]:[175,103,75],round:!early,spacing:14,h:4.82,cover:.6});
        if(early){
            T.plaza(8,-15,16,14,0,[213,184,141],.97,2.4);
            L.stupa(T,8,-15,20.8,{c:[230,218,193],sq:true});
            for(const x of [-3,19])for(const y of [-24,-5])L.stupa(T,x,y,5.39,{c:[216,191,147]});
            cloister(T,-15,14,18,18,0,{tile:[172,109,62]});
            L.tank(T,14,20,14,11);
            lineTrees(T,[3,27],[23,27],6,1.42);
            L.columnHall(T,-20,-16,13,{c:[205,172,118]});
        } else {
            const fort=box(-29,-26,3,-4);
            T.walls({wall:{t:2.53,h:4.11,c:[182,107,72],fc:[145,77,46]},tower:{s:4.2,h:5,corner:true,shape:'round',c:[169,89,62]}},fort,[]);
            L.charbagh(T,-13,-15,24,15);
            L.columnHall(T,-21,-15,8.9,{c:[215,188,148]});
            L.mosqueCourt(T,17,2,17.7,{c:[197,131,87],dome:marble});
            for(const x of [11,17,23])cupola(T,x,5,x===17?3.54:2.53,5.24,[231,211,183],lime,{lantern:false});
            L.bazaar(T,[-22,9],[1,6],4.6,[177,120,77]);
            L.tank(T,-5,19,13.4,9.4);
            lineTrees(T,[-19,25],[11,24],7,1.46);
        }
        T.fill({...c.house,w:6.4,d:5.2},{rows:2,gap:.86});
        districts(T,adobe,{trees:31,fill:52});
    },
    small(T, c) { c.town(T, c, 27, 36, .82); },
    camp(T, c) { std(T, c, { loop: rect(20, 21), gates: [S], street: T => T.grid([0], [-6, 6], .85), marks: T => c.holy(T, 8, -10, 8) }); },
    pass: { trees: 6, marks: (T, at) => PURU.holy(T, ...at(8, 0), 7) },
};
// 高棉：宽方壕加堤道、梅花五塔、大水库、高脚屋；802 年以前是圆壕村寨与砖塔
const khHouse = H('gable', 6.4, 4.4, [[[166, 134, 80], 6], [[176, 96, 62], 2]], [120, 88, 58], 2.4, 1.9, FACE.timber);
const KHMER = {
    era: 802, soil: [170, 134, 92], road: [196, 160, 114], hill: [74, 106, 50], wall: { t: 2.2, h: 4, c: [160, 146, 120], fc: [136, 122, 98], c2: [146, 134, 108], top: 'walk' }, tower: null, gate: { w: 6, d: 5, h: 5, c: [164, 150, 124], fc: [140, 126, 102], roof: [158, 146, 120], kind: 'hip', rh: 4 }, house: khHouse, trees: [[24, [66, 112, 46], 'palm'], [34, [64, 104, 44]]],
    baray(T, x, y, w, d) { T.reserve(x, y, w / 2 + 1, d / 2 + 1); T.F.ground((X, Y) => { const e = Math.min(w / 2 - Math.abs(X - x), d / 2 - Math.abs(Y - y)); return e < 0 ? null : e < .9 ? [176, 158, 118, .95] : [66, 110, 112, .96]; }, x, y, w / 2 + 1, d / 2 + 1); L.angkor(T, x, y, 4.4); },
    town(T, c, w, s) { if (T.early) { std(T, c, { loop: ring(w, w * .92, 30), gates: [S, N, E], moat: [2, 5, [66, 110, 108]], wall: { t: 4, h: 2.6, c: [148, 126, 80], c2: [112, 126, 62], top: 'bank' }, gate: { w: 5, d: 4, h: 3.6, c: [126, 92, 60], roof: THATCH, kind: 'gable' }, street: T => T.radial(5, S, [w * .5], .8, 6), marks: T => { for (const x of [-7, 0, 7]) { T.block(x, -5, 5, 5, 0, 1, [178, 110, 80]); for (let i = 0; i < 4; i++) T.block(x, -5, 4 - i * .9, 4 - i * .9, 0, 3 + i * 1.6, [190, 112, 80]); } T.reserve(0, -5, 12, 5); } }); return; } std(T, c, { loop: rect(w, w * .92), gates: [S, N, E, W], moat: [1.6, 5.4, [64, 108, 110]], street: T => { squares(T, [w * .78], c, { k: .92, w: .7 }); T.grid([0], [0], 1, 0, 1.6); if (w > 40) squares(T, [w * .55], c, { k: .92, w: .7 }); }, marks: T => { L.angkor(T, 0, 0, s); for (const q of [-1, 1]) c.baray(T, q * w * .72, -w * .62, w * .32, w * .26); } }); },
    big(T, c) { c.mid(T, c); },
    mid(T, c) {
        const island = T.v===1;
        const loop=island?[[-42,-13],[-32,-28],[9,-37],[35,-29],[45,-8],[39,22],[28,29],[-5,34],[-36,23]]:rect(41,35);
        T.grid(island?[-28,-11,8,26]:[-24,0,24],island?[-18,-3,14,24]:[-22,0,21],1.05,island?-.09:0,1.85);
        land(T,loop,{earth:[164,130,84],pave:[203,166,116],gates:[N,S,E,W],moat:island?0:4.76,cover:island?.35:1.1,verge:island?12.4:9.63,exits:island?0:17});
        T.walls({wall:{...c.wall,c:island?[185,147,112]:c.wall.c},gate:c.gate});
        if(island){
            // 阿瑜陀耶水环城岛，渠巷相接。https://whc.unesco.org/en/list/576/
            T.moat(1.36,6.7,[62,110,109],loop,false);
            channel(T,[[-56,11],[-32,10],[-3,8],[21,7],[56,4]],2.13);
            channel(T,[[13,-48],[14,-13],[19,40]],1.67);
            for(const [x,y] of [[-28,10],[-6,8],[27,6]])bridge(T,x,y,6.14,2.72,S,{wood:true});
            for(const y of [-17,19])bridge(T,y<0?14:17,y,5.66,2.38,0,{wood:true});
            T.plaza(-7,-12,15.54,10.67,0,[199,146,92],.95,2.11);
            for(const x of [-16,-7,2])L.zedi(T,x,-14,9.22,{c:[229,218,178],base:[177,111,71]});
            for(const x of [-16,-5])L.hall(T,x,-5,10,{roof:[170,68,37],rh:3.12});
            L.angkor(T,26,-8,12.43,{c:[197,171,129]});
            for(const [x,y,a] of [[-27,31,.34],[9,36.34,-.15],[40,-27,1.12],[-18,9,-.1]])L.boat(T,x,y,6.4,a);
            for(const [x,y] of [[-28,-7],[-21,19],[22,-20],[29,13],[4,-24]])grove(T,x,y,2.38,7,3.54);
        } else {
            // 水库、引道、石质塔群按不同尺度分层，木屋围绕石院分布。
            T.plaza(0,1,14.17,14.24,0,[177,151,109],.99,2.67);
            L.angkor(T,0,1,24.77,{c:[171,155,123]});
            T.walls({wall:{t:1.39,h:2.57,c:[153,135,107],top:'walk'}},rect(16,16),[]);
            for(const [x,y,a] of [[0,-16,0],[16,0,S],[0,16,0],[-16,0,S]])L.gopuram(T,x,y,5.37,a,[155,137,113]);
            for(const x of [-26,26]){
                c.baray(T,x,-20,16.7,11.46);
                pond(T,x,16,7.24,4.2,[67,109,99],.08);
                for(const y of [-8,6])grove(T,x,y,2.22,7,3.55);
            }
            T.plaza(0,25,2.41,8.45,0,[203,181,144]);
            for(const x of [-4.6,4.6])lineTrees(T,[x,19],[x,31],4,1.41);
            for(const g of T.gates)bridge(T,g.p[0]+g.n[0]*5.1,g.p[1]+g.n[1]*5.1,8.1,4,g.r+S,{rise:.49});
        }
        districts(T,{...c.house,w:5.36,d:3.43},{fill:62,trees:59,gap:.73});
        T.trees(18,[64,108,47],'palm',{r:1.72});
    },
    small(T, c) { c.town(T, c, 32, 25); },
    camp(T, c) { std(T, c, { loop: blob(29, 25, 10, .14, T.rnd), gates: [S], wall: null, inner: .7, wild: .3, street: T => T.organic([0, 0], [S, N, E, W], 3, .7), under: T => pond(T, 12, 10, 7, 5, [66, 110, 108], .1), marks: T => T.early ? L.hall(T, -6, -9, 9, { roof: THATCH, wall: [128, 92, 60] }) : L.angkor(T, -6, -9, 11) }); },
};
// 缅甸：四方壕城、每面多座带尖顶的门、满城金塔、红褐砖墙
const BURMESE = {
    era: 400, soil: [176, 120, 84], road: [198, 144, 104], hill: [96, 116, 58], wall: { t: 2.8, h: 4.8, c: [182, 104, 78], fc: [158, 82, 60], c2: [168, 110, 80] }, tower: { every: 13, s: 4, h: 5.4, c: [182, 104, 78], fc: [156, 80, 58], roof: 'hip', rc: [150, 76, 52], rk: 1 }, gate: { w: 7, d: 5, h: 5.2, c: [182, 104, 78], fc: [156, 80, 58], roof: [148, 72, 50], kind: 'hip', rh: 4.4, hall: 2 }, house: H('gable', 6.4, 4.4, [[[154, 116, 70], 5], [[166, 86, 58], 3]], [128, 92, 60], 2.3, 1.9, FACE.timber), trees: [[14, [72, 112, 48], 'palm'], [22, [78, 110, 50]]],
    town(T, c, w, k, n) { std(T, c, { loop: T.v % 2 && w < 40 ? ring(w * 1.08, w, 30) : rect(w, w * .92), gates: w > 38 ? [S, N, E, W, S - .5, S + .5, N - .5, N + .5] : [S, N, E, W], moat: [2.2, 4, [70, 112, 112]], street: T => T.grid([-w * .5, 0, w * .5], [-w * .42, 0, w * .42], .85, 0, 1.4), marks: T => { L.palace(T, 0, -w * .22, 20 * k, { roof: [150, 74, 50], wall: [196, 142, 62] }); if (T.early) return; L.zedi(T, w * .62, w * .44, 13 * k); for (let i = 0; i < n; i++) { const a = hash(i, 3, T.seed) * 6.28, q = w * (.35 + .45 * hash(i, 5, T.seed)), x = Math.cos(a) * q, y = Math.sin(a) * q * .85; if (!T.reserved(x, y) && T.F.zAt(x, y) < .05) L.zedi(T, x, y, 5.6 + 2 * hash(i, 9), { c: i % 3 ? [226, 178, 70] : [234, 228, 214] }); } } }); },
    big(T, c) { c.mid(T, c); },
    mid(T, c) {
        const court=T.v===1;
        const loop=court?rect(41,37):[[-34,-26],[-8,-38],[28,-32],[42,-11],[43,15],[19,35],[-19,36],[-40,21],[-42,3]];
        if(court)T.grid([-27,-12,0,13,27],[-23,-5,12,25],1.09,0,1.89);
        else T.organic([1,4],[S,E,W,N,.88,-.9,2.14],6,.96);
        land(T,loop,{earth:[174,117,75],pave:[218,159,99],gates:court?[N,S,E,W,S-.61,S+.61]:[E,S,N,W],moat:court?3.83:1.62,cover:court?.95:.57,dry:!court,verge:7.48});
        T.walls({wall:{...c.wall,h:4.19},tower:{...c.tower,every:17.67,s:3.88,h:4.69},gate:c.gate});
        if(court){
            T.plaza(-5,-11,17.64,14.66,0,[190,144,88]);
            T.walls({wall:{t:1.43,h:2.45,c:[158,87,54],top:'walk'}},box(-23,-26,13,4),[]);
            for(const x of [-16,-5,6]){
                for(let i=0;i<(x===-5?5:3);i++)T.roof(x,-13,11-i*1.65,10-i*1.54,0,3.86+i*2.38,2.26,i%2?[183,114,42]:[147,64,43],'hip',{c:[205,145,51],p:FACE.columns});
                T.cone(x,-13,.55,x===-5?15.46:10.72,2.56,gilt);
            }
            for(const y of [-22,-3])L.hall(T,-5,y,14.7,{roof:[153,70,52]});
            L.zedi(T,24,14,13.93);
            L.zedi(T,25,-14,8.56,{c:marble});
            L.tank(T,-17,18,17,12,{rim:.19});
            lineTrees(T,[-25,27],[-9,27],5,1.53);
        } else {
            // 蒲甘一带的砖塔与寺院，高低不同，塔前留僧院、土路和成丛的树。
            for(const [x,y,k] of [[-12,-12,18],[16,8,15],[23,-16,8.23],[-21,17,9.54],[1,22,6.77]]){
                T.plaza(x,y,k*.61,k*.61,0,[193,135,81],.99,2.72);
                L.zedi(T,x,y,k,{c:k>14?[217,145,58]:[184,97,56],base:[150,73,45]});
                for(let j=0;j<4;j++){
                    const a=k*(.274-.042*j), z=k*(.34+.063*j);
                    T.drum(x,y,a,z,[231,165,69],{c:[200,127,50],p:0},.13);
                    T.cone(x,y,a,z+.11,k*.31,[221,151,56]);
                }
                for(const side of [-1,1])for(const t of [-1,1]){
                    const a=x+side*k*.372,b=y+t*k*.372;
                    T.drum(a,b,.078*k,k*.27,[202,137,78]);
                    T.cone(a,b,.079*k,k*.27,.21*k,[214,147,62]);
                }
                T.cone(x,y,.65,k*1.04,1.9,gilt);
            }
            for(const [x,y] of [[9,-18],[-17,4],[28,-3]])L.hall(T,x,y,11.42,{roof:[140,74,45],wall:[177,95,57],rh:2.76});
            for(const [x,y] of [[-27,-5],[-17,25],[6,14],[27,16],[9,-29],[-1,-24]])grove(T,x,y,2.25,6,3.47);
        }
        districts(T,{...c.house,w:5.68,d:3.52},{fill:42,trees:37,gap:.92});
        T.trees(18,[75,108,47],'palm',{r:1.7});
    },
    small(T, c) { c.town(T, c, 32, .75, 6); },
    camp(T, c) { std(T, c, { loop: blob(27, 24, 12, .1, T.rnd), gates: [S], wall: { t: 1.2, h: 3.2, c: [140, 104, 66], top: 'stake' }, tower: null, gate: { w: 5, d: 3, h: 3.6, c: [136, 100, 64], roof: [150, 74, 50], kind: 'gable' }, street: T => T.organic([0, 0], [S, N, E, W], 3, .7), marks: T => { if (!T.early) { L.zedi(T, 3, -9, 10); L.zedi(T, -10, -10, 5); } } }); },
    pass: { trees: 40, marks: (T, at) => { if (!T.early) L.zedi(T, ...at(8, 0), 6.5); } },
};
// 马来群岛：水边高脚鞍形屋、阶梯坛城石庙、木栅、椰林、船
const maHouse = H('saddle', 7.6, 4.2, [[[150, 118, 72], 6], [[116, 88, 60], 3]], [128, 90, 58], 2.6, 2.3, FACE.timber);
const MALAY = {
    era: 750, soil: [176, 148, 104], road: [200, 172, 126], hill: [62, 102, 46], wall: { t: 1.4, h: 3.6, c: [134, 100, 64], top: 'stake' }, tower: { every: 24, s: 3.8, h: 6, c: [128, 94, 60], f: FACE.timber, roof: 'hip', rc: [140, 110, 68] }, gate: { w: 6, d: 4, h: 5, c: [186, 100, 70], fc: [160, 80, 56], roof: [140, 108, 66], kind: 'hip', rh: 3 }, house: maHouse, trees: [[46, [66, 116, 46], 'palm', { r: 1.6 }], [16, [62, 104, 42]]],
    town(T, c, rx, ry, s) { const s0 = T.v % 2 ? 1 : -1; std(T, c, { loop: blob(rx, ry, 13, .1, T.rnd), gates: [S, N, E, W], street: T => { T.organic([0, 0], [S, N, E, W], 5, .85); T.street([-rx * .85, ry * .2], [rx * .85, ry * .2], 1.6, 'canal'); }, marks: T => { if (T.early) L.hall(T, 0, -ry * .4, s * .8, { roof: [140, 108, 66], wall: [128, 90, 58], kind: 'saddle' }); else L.candi(T, s0 * rx * .30, -ry * .42, s); L.hall(T, -s0 * rx * .36, -ry * .32, s * .8, { roof: [150, 116, 70], wall: [128, 90, 58], kind: 'saddle', rh: 3.4 }); for (let i = 0; i < 4; i++) L.boat(T, -rx * .5 + i * rx * .33, ry * .2, 5.4, .06, { sail: i & 1 ? [214, 190, 146] : undefined }); } }); },
    big(T, c) { c.mid(T, c); },
    mid(T, c) {
        const port=T.v===1;
        const loop=port?turn(rect(39,37,5),-.09):blob(47,40,14,.091,T.rnd);
        if(port)T.grid([-27,-12,2,16,29],[-20,-6,11,24],1.13,-.09);
        else T.organic([0,3],[S,E,N,W,-.87,2.27],6,.97);
        land(T,loop,{earth:[167,127,78],pave:c.road,gates:[S,E,W],cover:1.07,edge:(x,y)=>port?y> -25:x> -20&&y< -21||x>45&&y<10});
        if(port){
            T.moat(1.7,2.55,[63,111,107],loop);
            T.walls({wall:{t:2.15,h:3.51,c:[175,142,103]},gate:{...c.gate,c:[172,130,78]}});
            basin(T,[[-53,-54],[46,-53],[46,-42],[5,-35],[-36,-32]],[62,119,124],18);
            channel(T,[[-17,-48],[-15,-25],[-10,21],[-9,49]],2.32);
            channel(T,[[-51,15],[-13,12],[16,9],[50,7]],1.68);
            for(const [x,y] of [[-14,-21],[-13,-7],[-11,22],[-10,31]])bridge(T,x,y,7.31,2.69,-.07,{wood:true});
            for(const x of [-26,4,21])bridge(T,x,10-x*.073,5.94,2.84,S-.09,{wood:true});
            L.castle(T,4,-23,15.67,{wings:true,c:[197,160,112],rot:-.09,roof:[165,79,46]});
            for(const x of [-26,8,23])L.jetty(T,[x,-34],[x-1,-43],1.73);
            for(const x of [-20,12,29])L.boat(T,x,-41,8.44,S-.11,{sail:[230,204,149]});
            L.clothHall(T,12,-2,16,5.51,-.09,{roof:[160,72,46]});
        } else {
            T.walls({wall:c.wall,tower:c.tower,gate:c.gate});
            channel(T,[[-53,2],[-29,4],[-5,11],[12,10],[28,6],[55,4]],3.22,[66,116,109]);
            for(const [x,y] of [[-24,5],[4,10],[24,7]])bridge(T,x,y,9.18,3.14,S,{wood:true});
            for(const [x,y] of [[-14,9],[14,9],[34,6]])L.boat(T,x,y,6.7,-.07,{sail:[236,199,143]});
            L.candi(T,-17,-13,19,{c:[183,104,70]});
            for(const [x,y,w] of [[9,-18,18],[20,-6,14],[-14,20,15]])L.hall(T,x,y,w,{roof:[135,77,42],wall:[118,71,47],kind:'saddle',rh:3.97});
            grove(T,-3,-8,2.7,8,4.48);
        }
        districts(T,{...c.house,w:5.97,d:3.57},{fill:41,trees:45,rows:2,skip:.14});
        T.trees(23,[69,106,42],'palm',{r:1.71});
    },
    small(T, c) { c.town(T, c, 37, 33, 16); },
    camp(T, c) { std(T, c, { loop: blob(29, 24, 11, .15, T.rnd), gates: [S], wall: T.v % 2 ? { ...c.wall, t: 1.1, h: 2.8 } : null, tower: null, gate: null, inner: .72, wild: .3, street: T => { T.street([-34, 2], [34, 2], 1.0); T.street([-34, -13], [34, -13], .7); T.street([-26, 15], [26, 15], 1.6, 'canal'); }, marks: T => { L.jetty(T, [0, 9], [0, 19]); L.boat(T, -9, 15, 6, 0); L.boat(T, 9, 15, 6, 0, { sail: [214, 190, 146] }); }, fill: { rows: 1 } }); },
};
// 波斯：长方大广场加蓝顶清真寺；古时是高台上的列柱殿
const PERSIAN = {
    era: 651, soil: [204, 176, 132], road: [218, 192, 150], hill: [166, 142, 102], wall: { t: 3.4, h: 5.2, c: [208, 178, 130], fc: [186, 154, 108], c2: [194, 164, 118] }, tower: { every: 11, s: 4.6, h: 6, c: [208, 178, 130], fc: [184, 152, 106], shape: 'round' }, gate: { w: 7.4, d: 5, h: 7, c: [208, 178, 130], fc: [186, 154, 108], kind: 'twin', ts: 4.6 },
    house: { ...H('domed', 5.8, 5.2, [[[212, 182, 134], 5], [[200, 168, 120], 3]], [196, 164, 116], 2.1), dome: [218, 190, 144] }, trees: [22, [84, 114, 54], 'cypress', { r: 1.3 }],
    maidan(T, x, y, w, d) { T.plaza(x, y, w / 2, d / 2, 0, [224, 202, 160]); for (const [a, b, ww, r] of [[-w / 2 - 1, 0, d, PI / 2], [w / 2 + 1, 0, d, PI / 2], [0, d / 2 + 1, w, 0]]) { T.block(x + a, y + b, ww, 2.2, r, 2.6, [208, 178, 130], { c: [196, 164, 116], p: FACE.arcade }, .3); T.reserve(x + a, y + b, ww / 2, 1.3, r); } },
    big(T, c) { std(T, c, { loop: blob(53, 47, 16, .07, T.rnd), gates: [S, N, E, W], street: T => { T.organic([0, 4], [S, N, E, W, .7, 2.4, -2.4], 6, .8); }, marks: T => { if (T.early) { T.block(-6, -14, 46, 28, 0, 2.6, [210, 190, 150], { c: [188, 166, 128], p: FACE.brick }, .3); T.reserve(-6, -14, 24, 15); const o = T.F.lift; T.F.lift = () => 2.4; L.columnHall(T, -16, -16, 17); L.columnHall(T, 6, -15, 12); T.F.lift = o; L.charbagh(T, 30, 14, 16, 13); L.fireTemple(T, -28, 20, 9); return; } c.maidan(T, 6, 0, 18, 36); L.mosqueIwan(T, 6, -30, 23, { dome: [60, 150, 168] }); L.mosqueDome(T, 24, 0, 9, { c: [214, 186, 138], dome: [214, 190, 140] }); L.columnHall(T, -12, 0, 10); L.charbagh(T, -29, 0, 18, 15); L.bazaar(T, [6, 21], [2, 37], 3.2); } }); },
    mid(T, c) {
        const blue=[42,128,145], sand=[198,151,91];
        if(T.early){
            // 苏萨早期，台地、柱厅和内庭，西边近水。https://whc.unesco.org/en/list/1455/
            const loop=[[-38,-28],[-13,-39],[14,-32],[30,-36],[43,-9],[37,25],[19,34],[-20,35],[-35,17],[-32,1]];
            T.grid([-21,-5,12,26],[-20,-5,12,25],1.07,-.17);
            ramparts(T,loop,[[15,36],[40,-3],[-7,-38],[-34,8]],{color:[184,142,85],earth:[173,133,81],edge:x=>x>-32,cover:.46});
            basin(T,[[-50,-48],[-39,-30],[-33,1],[-36,17],[-28,35],[-45,47],[-54,18],[-48,3]],[74,119,110],19);
            terrace(T,-12,-16,26,21,-.12,2.21,sand);
            T.reserve(-12,-16,13.6,10.9,-.12);
            T.roof(-12,-16,21,15,-.12,7.44,1.28,[187,153,96],'hip',{c:[160,100,58],p:FACE.columns});
            for(let i=0;i<8;i++){
                const x=-21+i*2.73;
                T.drum(x,-6.95-(x+12)*.12,.52,7.68,[210,194,151],{c:marble,p:0});
                T.block(x,-6.95-(x+12)*.12,1.41,.96,-.12,7.98,[74,109,129]);
            }
            cloister(T,14,-12,19.54,20,-.12,{tile:[165,100,56],face:sand,depth:3.94});
            L.columnHall(T,-15,13,14.63,{c:[194,165,116]});
            L.marketSquare(T,9,9,9,5,-.1);
            lineTrees(T,[-25,24],[14,20],8,1.57);
        } else {
            const square = T.v===1;
            const outline=square?rect(42,37,5):blob(48,43,15,.102,T.rnd);
            if(square)T.grid([-25,-8,10,25],[-20,-4,11,25],1.14);
            else T.organic([-5,6],[N,S,E,W,.7,-.87,2.51],8,.92);
            ramparts(T,outline,[[3,41],[-44,3],[42,5],[-12,-39]],{color:[208,166,113],spacing:13,round:true,cover:.5,earth:[183,146,100]});
            if(square){
                L.mosqueIwan(T,-14,-12,23,{dome:[47,117,161]});
                L.charbagh(T,17,-13,18.27,21);
                L.tomb(T,17,-14,9.15,{dome:blue,c:[193,143,87]});
                L.bazaar(T,[-28,9],[23,9],4.48,[173,116,75]);
                for(const x of [-21,0,20])cupola(T,x,9,2.87,4.04,[182,146,98],lime,{lantern:false});
                L.tank(T,-3,21,17,7.6,{rim:.18});
                for(const x of [-14,8])lineTrees(T,[x,16],[x,26],3,1.37);
            }else{
                L.citadelTell(T,-23,-12,11.97,{c:sand});
                L.mosqueIwan(T,10,-9,23.67,{dome:blue});
                T.plaza(10,10,11.63,6.07,0,[213,176,118],.96,2.35);
                L.tank(T,10,10,5.58,7.26,{rim:.16});
                for(const x of [1,19])lineTrees(T,[x,5],[x,17],4,1.44);
                L.bazaar(T,[-27,14],[-4,7],4.86);
                L.charbagh(T,-8,22,15,10.4);
            }
            T.fill({...c.house,w:5.39,d:4.26},{rows:1,gap:1.16});
        }
        districts(T,adobe,{fill:72,trees:33,gap:.75});
        T.trees(11,[69,95,48],'cypress',{r:1.43});
    },
    small(T, c) { std(T, c, { loop: T.v % 3 === 0 ? rect(34, 31, 6) : blob(37, 33, 13, .09, T.rnd), gates: T.v % 2 ? [S, N] : [S, E, W], street: T => T.organic([0, 4], [S, N, E, W, 2.3], 6, .8), marks: T => { if (T.early) { T.v % 2 ? L.fireTemple(T, 0, -10, 11) : L.columnHall(T, 0, -12, 13); } else L.mosqueIwan(T, 0, -9, 17, { dome: [60, 150, 168] }); } }); },
    camp(T, c) { std(T, c, { loop: T.v % 2 ? rect(20, 20) : ring(22, 20, 24), gates: [S], wall: { ...c.wall, t: 3, h: 6 }, tower: { corner: T.v % 2 === 1, every: 12, s: 4.6, cs: 6, h: 7, ch: 8, c: c.wall.c, fc: c.wall.fc, shape: 'round' }, gate: { ...c.gate, w: 5 }, street: T => T.grid([0], [0], .9), marks: T => { if (T.v % 2) L.fireTemple(T, 0, -9, 7); } }); },
    pass: { trees: 5, marks: (T, at) => L.fireTemple(T, ...at(8, 0), 6) },
};
// 萨珊：正圆城、双重墙、放射街道、中央高塔与拱顶火坛
const SASANIAN = {
    era: 651, soil: [200, 170, 124], road: [216, 188, 142], hill: [160, 136, 98], wall: { t: 3.4, h: 5.6, c: [196, 164, 116], fc: [172, 138, 94], c2: [182, 150, 104] }, tower: { every: 9, s: 4.4, h: 6.4, c: [198, 166, 118], fc: [170, 136, 92], shape: 'round' }, gate: { w: 6.4, d: 5, h: 7.4, c: [198, 166, 118], fc: [172, 138, 94], kind: 'twin', ts: 5 },
    house: { ...H('domed', 5.8, 4.8, [[[208, 176, 128], 1]], [188, 154, 108], 2.1), dome: [214, 184, 136] }, trees: [18, [84, 114, 54]],
    city(T, c, r, n) { std(T, c, { loop: ring(r, r, 40), gates: [E, S, W, N], moat: [5.2, 2.6], street: T => T.radial(n, 0, [r * .40, r * .64, r * .84], .85, 8), marks: T => { T.walls({ wall: { ...c.wall, t: 1.6, h: 3 } }, ring(r + 4.6, r + 4.6, 44), [E, S, W, N].map(a => T.gateAt(a, ring(r + 4.6, r + 4.6, 44)))); T.disc(0, 0, r * .28, [214, 190, 146]); steps3(T, 0, 0, r * .16); if (T.early) L.fireTemple(T, r * .52, -r * .30, r * .24); else L.mosqueCourt(T, r * .50, -r * .26, r * .30); L.columnHall(T, -r * .52, -r * .28, r * .24, { c: [206, 176, 130] }); } }); },
    big(T, c) { c.city(T, c, 50, 12); },
    mid(T, c) {
        const old=T.early, market=T.v===1;
        const outline=old?blob(45,41,12,.087,T.rnd):market?blob(49,42,16,.09,T.rnd):rect(43,39,8);
        if(old)T.radial(7,.11,[17,29],1.12,4.82);
        else if(market)T.organic([4,1],[N,E,S,W,-.64,2.63],8,.88);
        else T.grid([-30,-12,4,22],[-25,-8,9,23],1,.02);
        ramparts(T,outline,[[5,43],[45,4],[-44,-3],[-6,-40]],{color:[195,153,95],earth:[180,142,91],round:!old,spacing:12.68,cover:.52,moat:old?1.51:0});
        if(old){
            L.citadelTell(T,-13,-13,14.01,{c:[178,132,82]});
            L.columnHall(T,13,-9,15.1,{c:[218,186,142]});
            cloister(T,5,14,21.12,14.4,.1,{tile:[150,95,53],depth:2.68});
            L.tank(T,-19,14,10.23,7.89);
            grove(T,23,8,1.85,5,3.47);
        } else if(market){
            // 大不里士，几条有顶市廊在穹顶下相接。https://whc.unesco.org/en/list/1346/
            for(const [x,y,w,d] of [[-18,-12,18,13],[13,-13,17,12],[-14,15,18,13],[15,13,13,10]])
                cloister(T,x,y,w,d,-.07,{tile:[162,87,55],face:[183,114,72],depth:2.56});
            L.bazaar(T,[-35,4],[34,-1],5.63,[174,102,64]);
            L.bazaar(T,[-4,-28],[0,27],4.88,[195,136,81]);
            for(const [x,y,r] of [[-2,1.5,4.13],[25,-.4,2.73],[-22,3,2.65],[-3,-18,2.63],[0,22,2.6]])cupola(T,x,y,r,4.41,[182,103,56],[198,134,84],{rise:.69,lantern:false});
            L.tomb(T,27,-13,9.61,{c:[173,120,80],dome:[64,139,147]});
            for(const [x,y] of [[19,22],[-23,24],[8,-24],[-27,-4]])grove(T,x,y,1.81,5,3.51);
        } else {
            L.citadelTell(T,-21,-17,13.74,{c:[191,151,99]});
            L.mosqueCourt(T,14,-12,20.7,{c:[182,134,79],dome:[113,137,125],roof:[198,161,115]});
            L.tomb(T,20,16,14.26,{c:[172,101,57],dome:[199,155,103]});
            L.tank(T,-15,13,15.11,9.4,{rim:.23});
            L.bazaar(T,[-10,-1],[1,21],4.1);
            lineTrees(T,[-25,20],[-7,20],5,1.68);
        }
        T.fill({...c.house,w:5.36,d:4.09},{gap:1.02,rows:1});
        districts(T,adobe,{trees:32,fill:52});
    },
    small(T, c) { c.city(T, c, 32, 8); },
    camp(T, c) { std(T, c, { loop: ring(22, 22, 28), gates: [S, N], street: T => T.radial(6, 0, [12], .8, 5), marks: T => L.fireTemple(T, 0, 0, 9) }); },
    pass: { trees: 4, marks: (T, at) => L.fireTemple(T, ...at(8, 0), 7) },
}; const steps3 = (T, x, y, s) => { T.reserve(x, y, s, s); for (let i = 0; i < 5; i++) T.block(x, y, s * (1.6 - i * .26), s * (1.6 - i * .26), 0, 2 + i * 2.4, [206 + i * 3, 172 + i * 3, 122 + i * 3], { c: [180, 146, 100], p: FACE.brick }, .2); };
// 黎凡特、两河、埃及：圆丘上的堡、庭院平顶屋、椰枣；上古塔庙，636 年后是带方塔的大清真寺
const ORIE = {
    era: 636, soil: [206, 178, 134], road: [220, 194, 150], hill: [176, 156, 112], wall: { t: 3.2, h: 5.2, c: [214, 188, 142], fc: [192, 164, 118], c2: [200, 172, 126] }, tower: { every: 12, s: 4.6, h: 6.2, c: [214, 188, 142], fc: [190, 162, 116] }, gate: { w: 7.6, d: 5.4, h: 6.6, c: [214, 188, 142], fc: [190, 162, 116], kind: 'twin', shape: 'square', ts: 4.6 },
    house: { ...H('court', 7, 6.2, [[[216, 190, 146], 5], [[204, 174, 128], 3], [[226, 206, 168], 2]], [204, 176, 132], 2.2), yard: [96, 124, 58] }, trees: [[20, [84, 118, 54], 'palm'], [8, [92, 116, 56]]],
    holy(T, x, y, s) { T.early ? L.ziggurat(T, x, y, s) : L.mosqueCourt(T, x, y, s, { c: [220, 198, 156], dome: [150, 156, 150] }); },
    big(T, c) { const rnd = T.v % 2; std(T, c, { loop: rnd ? rect(50, 45, 8) : blob(53, 47, 15, .08, T.rnd), gates: [S, N, E, W], street: T => { T.street([-60, 6], [60, 4], 1.6); T.organic([0, 6], [S, N, .7, 2.4, -.7, -2.4], 7, .75); }, marks: T => { L.citadelTell(T, -27, -17, 13); c.holy(T, 11, -14, 24); L.bazaar(T, [-20, 12], [18, 10], 3.4); if (T.early) L.temple(T, 28, 22, 12, 0, { c: [220, 200, 160], roof: [206, 176, 130] }); else L.mosqueDome(T, 28, 24, 9, { dome: [120, 156, 140] }); } }); },
    mid(T, c) {
        const stone=[215,185,135], tile=[160,81,46], palm=[76,108,53];
        if(T.early && T.v===1){
            // 塔德莫尔的主轴由西北折向东南，长柱街一端收进庙院。https://whc.unesco.org/en/list/23/
            const loop=[[-47,-10],[-35,-27],[-18,-38],[9,-35],[34,-22],[43,-4],[45,21],[32,32],[6,36],[-25,29],[-42,11]];
            T.grid([-26,-10,11,29],[-22,-8,9,22],.88,.32);
            T.path([[-49,-16],[-15,-6],[7,1],[31,13],[48,20]],2.42,'road');
            ramparts(T,loop,[[-43,-14],[43,19],[-3,-37],[5,36]],{color:stone,h:3.28,spacing:16,cover:.32});
            for(const [x,y,a,n] of [[-26,-9.6,.30,9],[-3,-2.1,.31,9],[13,4,.45,4]]){
                T.plaza(x,y,n*1.23,3.24,a,marble);
                for(const s of [-1,1]){
                    const X=x-s*Math.sin(a)*2.75, Y=y+s*Math.cos(a)*2.75;
                    for(let i=0;i<n;i++){
                        const u=(i-(n-1)/2)*2.48;
                        T.drum(X+u*Math.cos(a),Y+u*Math.sin(a),.43,4.95,marble,{c:marble,p:0});
                    }
                    T.block(X,Y,(n-1)*2.48+.94,.87,a,5.24,marble,{c:marble,p:FACE.columns});
                }
            }
            cloister(T,28,13,20,22,.09,{tile:stone,depth:2.14,tree:false});
            sanctuary(T,28,13,11.34,7.8,.09,{roof:[193,146,84],stone:marble,height:5.42});
            L.theatre(T,0,13,8.61,-1.23);
            L.marketSquare(T,-18,9,8,5,.31,stone);
            sanctuary(T,4,-20,15,8,.31,{roof:[199,143,79]});
            for(const [x,y] of [[-26,19],[-19,20],[-14,23],[12,23],[15,22]])T.tree(x,y,2.43,palm,'palm');
        } else if(T.early){
            // 早期多城共用，以砖台、柱厅和蓄水池为主，留出南北向的仪道。
            T.grid([-29,-14,0,15,30],[-25,-10,5,20],1.18);
            ramparts(T,[[-43,-25],[-26,-37],[32,-37],[43,-24],[42,26],[29,37],[-35,34],[-44,16]],
                [[0,36],[42,5],[0,-37],[-43,5]],{color:[189,146,88],corner:true,h:4.86,t:2.91,cover:.48});
            terrace(T,-4,-15,30,24,0,3.33,stone);
            T.reserve(-4,-15,15.4,12.55);
            T.block(-4,-17,21,13,0,7.12,[183,128,66],{c:stone,p:FACE.brick},.63);
            T.block(-4,-18,16,9,0,9.56,[225,190,121],{c:[123,87,63],p:FACE.columns},.41);
            for(const x of [-14,6])T.block(x,-9,4.33,4,0,8.46,stone,{c:[166,102,62],p:FACE.brick},.49);
            for(let k=0;k<6;k++)T.block(-4,-2.1-k*.69,6.4,1,0,.63+k*.64,marble);
            L.columnHall(T,24,-15,13,{c:stone});
            L.marketSquare(T,0,15,10,6,0,stone);
            L.tank(T,-23,11,12,16);
            for(const x of [-31,-15])for(const y of [4,11,18])T.tree(x,y,2.24,palm,'palm');
            cloister(T,24,15,15,14,0,{tile:[184,133,74],depth:2.87});
        } else if(T.v===0){
            // 西亚城丘与长市，主街由堡门通向市场和礼拜院。https://whc.unesco.org/en/list/21/
            T.organic([0,6],[S,N,E,W,.62,2.5,-.63,-2.66],8,.96);
            ramparts(T,blob(47,42,15,.103,T.rnd),[[2,40],[44,6],[-9,-40],[-43,7]],
                {color:stone,round:true,spacing:14,h:4.75,earth:c.soil,cover:.37});
            L.citadelTell(T,14,-13,15.8,{c:[193,154,107]});
            bridge(T,10,3,9,3.5,1.88,{rise:2.44,col:stone});
            L.mosqueCourt(T,-14,-8,23,{c:marble,dome:[78,132,123],roof:[185,155,111]});
            L.bazaar(T,[-27,12],[10,7],3.51,[169,124,76]);
            L.bazaar(T,[10,7],[5,28],3,[200,156,102]);
            cloister(T,22,14,13,15,.11,{tile:[189,138,79],depth:2.53});
            L.marketSquare(T,-10,21,8.6,5,-.14,marble);
        } else if(T.v===1){
            const loop=[[-42,-19],[-20,-36],[9,-38],[36,-26],[44,3],[38,22],[19,31],[-13,35],[-38,26],[-46,7]];
            T.organic([-2,5],[S,N,E,W,-.66,2.7,-2.52],7,1.04);
            ramparts(T,loop,[[0,33],[43,2],[-4,-37],[-45,6]],{color:[201,164,105],earth:c.soil,edge:(x,y)=>y<22,exits:0});
            channel(T,[[-55,24],[-39,31],[-13,41],[20,37],[45,25],[55,6]],4.11,[64,116,112]);
            bridge(T,1,40,16,3.84,1.46);
            L.mosqueCourt(T,-9,-4,30,{gable:true,c:marble,roof:tile,dome:[159,134,90]});
            cloister(T,19,-13,18,16,-.18,{tile:[178,109,64],depth:3.26});
            L.bazaar(T,[12,2],[12,19],3.15,stone);
            L.tank(T,23,9,10,8);
            for(const y of [3,10,16])T.tree(30,y,2.32,palm,'palm');
            L.marketSquare(T,-11,23,9,4,0,marble);
        } else {
            const loop=[[-44,-9],[-23,-32],[6,-40],[33,-29],[45,-7],[40,16],[29,30],[9,38],[-15,36],[-41,16]];
            T.organic([-7,8],[S,N,E,W,2.59,-.78,-2.6],6,1.02);
            ramparts(T,loop,[[-8,36],[42,5],[5,-38],[-42,-6]],{color:[188,125,78],h:5.02,cover:.54,earth:[196,149,96]});
            terrace(T,4,-13,44,24,-.06,2.13,[193,135,86]);
            cloister(T,4,-13,41,21,-.06,{face:stone,tile:[153,80,45],depth:4.16,h:4.96,tree:false});
            T.block(4,-13,22,6.6,-.06,2.36,marble);
            T.block(4,-13,20,4.83,-.06,2.41,[61,131,127]);
            for(const [x,y,s,h] of [[-15,-21,6,9.6],[23,-23,7,11.1],[-15,-3,5,8],[24,-5,6,9.5]])L.towerHouse(T,x,y,s,h,[193,116,70]);
            for(const x of [-9,17])for(const y of [-16,-11,-7])T.tree(x,y,1.72,palm,'cypress');
            L.mosqueCourt(T,-15,14,15,{c:stone,roof:[199,146,84]});
            L.bazaar(T,[-1,6],[2,26],3.1,[179,111,67]);
            cloister(T,19,14,16,14,.04,{tile,depth:2.76});
        }
        districts(T,{...adobe,w:5.74,d:4.36},{fill:64,trees:26,gap:.76,rows:2,skip:.05,inset:3.08});
    },
    small(T, c) { const q = T.v % 2 ? -1 : 1; std(T, c, { loop: T.v % 3 === 1 ? rect(34, 31) : blob(37, 33, 12, .1, T.rnd), gates: T.v % 2 ? [S, N] : [S, E, W], street: T => T.organic([0, 5], [S, N, E, W], 6, .8), marks: T => { c.holy(T, 6 * q, -8, 16); if (T.v % 2) L.citadelTell(T, -18 * q, -11, 8); } }); },
    camp(T, c) { std(T, c, { loop: rect(20, 20), gates: [S], tower: { corner: true, every: 14, s: 4.4, cs: 6, h: 6.4, ch: 7.4, c: c.wall.c, fc: c.wall.fc, shape: T.v % 2 ? 'round' : 'square' }, gate: { ...c.gate, w: 5, ts: 4 }, street: T => T.grid([0], [2], 1.1), marks: T => { pond(T, 0, -1, 3, 2.4); if (!T.early) L.tomb(T, -9, -10, 6, { c: [220, 198, 156], dome: [220, 206, 176] }); }, trees: [10, [84, 118, 54], 'palm'] }); },
    pass: { trees: 3, marks: (T, at) => L.keepSquare(T, ...at(8, 0), 7, { c: [214, 188, 142], h: 7 }) },
};
// 古埃及神庙：泥砖围墙，南门一对塔门、方尖碑，往北是列柱院、柱厅、圣所，一路变矮；旁边一方圣湖。https://whc.unesco.org/en/list/87/
const NILE = { c: [226, 204, 160], fc: [204, 178, 132], mud: [184, 144, 100] };
function pylonTemple(T, x, y, w, d, { lake = 0, avenue = 0 } = {}) {
    const s = d / 2, n = y + s, P = [[x - w / 2 - 2.4, n + 1.2], [x - w / 2 - 2.4, y - s - 2], [x + w / 2 + 2.4, y - s - 2], [x + w / 2 + 2.4, n + 1.2]];
    T.reserve(x, y, w / 2 + 3.2, s + 2.8); T.plaza(x, y, w / 2 + 2, s + 1, 0, [214, 190, 146]);
    for (const [a, b] of [[0, 1], [1, 2], [2, 3]]) T.wallSeg(P[a], P[b], { t: 1.6, h: 3.8, c: NILE.mud });
    T.block(x, y - s * .72, w * .46, d * .22, 0, 4.4, tint8(NILE.c, .95), { c: NILE.fc, p: FACE.brick }, .2);          // 圣所
    T.block(x, y - s * .28, w * .72, d * .30, 0, 6.2, NILE.c, { c: NILE.c, p: FACE.columns }, .3);                       // 柱厅
    T.block(x, y - s * .28, w * .22, d * .30, 0, 7.4, tint8(NILE.c, 1.04), { c: NILE.c, p: FACE.columns }, .3);          // 中廊抬高
    for (const q of [-1, 1]) { T.block(x + q * w * .34, y + s * .38, w * .09, d * .34, 0, 4.2, NILE.c, { c: NILE.c, p: FACE.columns }, .15); }
    for (const q of [-1, 1]) {
        for (let k = 0; k < 4; k++) T.block(x + q * w * .27, n - .6, w * .42 - k * .5, 3.6 - k * .5, 0, 5.4 + k * 1.3, tint8(NILE.c, .94 + k * .04), { c: k === 3 ? [196, 104, 64] : NILE.c, p: FACE.brick }, .2);
        L.obelisk(T, x + q * w * .17, n + 2.6, 1.9, 9.4, [222, 176, 140]);
        T.block(x + q * w * .40, n + 1.9, .35, .35, 0, 10.4, [188, 62, 48], { c: [150, 96, 60], p: 0 });               // 旗杆
    }
    for (let i = 0; i < avenue; i++) for (const q of [-1, 1]) T.block(x + q * 2.7, n + 5.4 + i * 2.5, 1.0, 1.7, 0, 1.7, [222, 200, 158], { c: NILE.fc, p: 0 });
    if (avenue) T.street([x, n], [x, n + 5 + avenue * 2.5], 2.0);
    if (lake) L.tank(T, x + lake * (w / 2 + 7.5), y - s * .2, 8, 10.5, { rim: .16 });
}
const tint8 = (c, k) => c.map(v => Math.min(255, v * k));
const EGYPT = {
    ...ORIE, era: 641, soil: [206, 176, 128], road: [222, 198, 152],
    wall: { t: 3.2, h: 4.8, c: [206, 168, 120], fc: [184, 144, 98], c2: [192, 154, 106] }, tower: { every: 13, s: 4.6, h: 5.8, c: [206, 168, 120], fc: [182, 142, 96] },
    house: { ...H('flat', 5.8, 4.6, [[[226, 206, 166], 5], [[206, 172, 124], 3], [[236, 224, 196], 3]], [222, 200, 158], 2.5) }, trees: [[26, [84, 118, 54], 'palm'], [8, [96, 122, 58]]],
    holy(T, x, y, s) { T.early ? pylonTemple(T, x, y, s * .72, s * 1.15, { lake: x > 0 ? 1 : -1 }) : ORIE.holy(T, x, y, s); },
    big(T, c) { c.mid(T, c); },
    mid(T, c) {
        if (!T.early) return ORIE.mid(T, ORIE);
        // 孟菲斯：普塔大庙占城南正中，北面高台是王宫，尼罗河在城东，引水进港。https://whc.unesco.org/en/list/86/
        const loop = [[-40, -30], [-22, -38], [20, -38], [36, -31], [39, -8], [38, 18], [31, 34], [-8, 38], [-34, 33], [-42, 10]];
        T.grid([-30, -17, 17, 29], [-20, -4, 14, 27], 1);
        ramparts(T, loop, [[0, 37], [39, 4], [0, -38], [-42, 4]], { color: [214, 182, 136], h: 4.4, t: 2.9, corner: true, spacing: 13, cover: .5 });
        channel(T, [[52, -52], [47, -26], [49, 0], [46, 24], [50, 52]], 5.4, [70, 120, 112]);
        pylonTemple(T, -1, 4, 22, 27, { lake: -1, avenue: 4 });
        terrace(T, 2, -26, 26, 15, 0, 3.2, NILE.mud); T.reserve(2, -26, 14, 8.6);
        T.block(2, -27.5, 20, 9, 0, 7, [236, 224, 196], { c: [232, 216, 184], p: FACE.columns }, .4); T.block(2, -28, 9, 7, 0, 8.8, [226, 200, 150], { c: [196, 112, 72], p: FACE.brick }, .4);
        pylonTemple(T, 26, 12, 9, 13); L.marketSquare(T, -27, 20, 6, 4.6, 0, [220, 196, 150]);
        for (const y of [-24, -14, 0, 9, 24]) T.tree(43 + (y & 1), y, 2.2, [76, 112, 52], 'palm');
        districts(T, { ...c.house, w: 5.4, d: 4.1 }, { fill: 70, trees: 0, gap: .7, rows: 2, skip: .05, inset: 3 });
        T.trees(26, [84, 118, 54], 'palm');
    },
    small(T, c) {
        if (!T.early) return ORIE.small(T, ORIE);
        const q = T.v % 2 ? -1 : 1;
        std(T, c, { loop: T.v % 2 ? rect(33, 31, 4) : rect(36, 29, 6), gates: T.v % 2 ? [S, N] : [S, E, W], street: T => T.grid([-22 * q, 0, 18 * q], [-16, 8, 20], .85), marks: T => {
            pylonTemple(T, 4 * q, -8, 14 - T.v % 2 * 2, 20, { lake: q, avenue: 3 }); if (T.v % 3 !== 1) L.marketSquare(T, -20 * q, 15, 5, 4, 0, [220, 196, 150]);
        } });
    },
    camp(T, c) {
        if (!T.early) return ORIE.camp(T, ORIE);
        // 第二瀑布的布亨、阿斯旺一带的方堡：泥砖厚墙，密排墩台。
        std(T, c, { loop: rect(21, 18), gates: T.v % 2 ? [S, N] : [S], wall: { ...c.wall, t: 3.6, h: 5.6 }, tower: { ...c.tower, every: 8, corner: true, s: 4.4, h: 6.8 }, street: T => T.grid([0], [3], 1.1), marks: T => pylonTemple(T, -8, -5, 8, 11) });
    },
};
// 上古两河：泥砖城，方正围院里的塔庙，彩釉砖的蓝色雉堞；637 年以后同近东
const LAPIS = [58, 96, 158], BRICK = [204, 166, 114];
function towerTemple(T, x, y, s, { n = 5, court = 0 } = {}) {
    T.reserve(x, y, s * .6 + court, s * .6 + court);
    if (court) { T.plaza(x, y, s * .56 + court, s * .56 + court, 0, [216, 188, 140]); const r = s * .56 + court, P = [[x - r, y + r], [x - r, y - r], [x + r, y - r], [x + r, y + r]]; for (let i = 0; i < 4; i++) T.wallSeg(P[i], P[(i + 1) % 4], { t: 1.7, h: 3.8, c: BRICK }); for (const q of [-1, 1]) T.tower(x + q * 2.8, y + r, 2.6, 5.4, { c: LAPIS, fc: mul(LAPIS, .9) }); }
    const col = [[206, 168, 116], [190, 146, 98], [214, 178, 128], [196, 152, 104], [208, 172, 122]];
    for (let i = 0; i < n; i++) T.block(x, y, s * (1 - i * .165), s * (1 - i * .165), 0, 2.5 * (i + 1), col[i % 5], { c: mul(col[i % 5], .92), p: FACE.brick }, .35);
    T.block(x, y, s * .2, s * .18, 0, 2.5 * n + 3, LAPIS, { c: mul(LAPIS, 1.05), p: FACE.gate }, .4);
    T.F.box(x, y + s * .56, s * .05, s * .24, 0, (u, v) => [.5 + 7 * (.5 - v / (s * .48)), 226, 198, 148], { c: BRICK, p: 0 });
    for (const q of [-1, 1]) T.F.box(x + q * s * .27, y + s * .53, s * .23, s * .035, 0, u => [.5 + 4.6 * (1 - Math.abs(u + q * s * .02) / (s * .25)) , 222, 192, 142], { c: BRICK, p: 0 });
}
const BABYLON = {
    ...ORIE, era: 637, soil: [204, 170, 122], road: [222, 194, 146],
    wall: { t: 3.6, h: 6, c: [212, 174, 122], fc: [190, 150, 100], c2: [198, 160, 108] }, tower: { every: 9, s: 4.6, h: 7.2, c: [212, 174, 122], fc: [186, 146, 96] }, gate: { ...ORIE.gate, c: [206, 168, 116], fc: [184, 144, 94] },
    house: { ...H('court', 6.8, 6, [[[216, 184, 134], 5], [[198, 160, 110], 4], [[226, 200, 154], 2]], [200, 164, 114], 2.4), yard: [110, 122, 62] }, trees: [[24, [84, 118, 54], 'palm'], [6, [98, 122, 60]]],
    holy(T, x, y, s) { T.early ? towerTemple(T, x, y, s * .8, { n: 4 }) : ORIE.holy(T, x, y, s); },
    big(T, c) { c.mid(T, c); },
    mid(T, c) {
        if (!T.early) return ORIE.mid(T, ORIE);
        // 巴比伦：幼发拉底河穿城，仪仗大道自北面蓝釉的伊什塔尔门直下塔庙大院，南宫贴着门内西侧。https://whc.unesco.org/en/list/278/
        const loop = [[-41, -35], [39, -35], [41, 34], [-39, 35]];
        T.grid([-30, 6, 20, 31], [-22, -8, 8, 22], 1);
        T.path([[6, -48], [6, 44]], 2.3, 'road');
        ramparts(T, loop, [[6, 35], [40, 6], [6, -35], [-40, 8]], { color: [212, 174, 122], h: 5.6, t: 3.2, corner: true, spacing: 8.6, cover: .5, exits: 0 });
        channel(T, [[-20, -56], [-15, -36], [-18, -10], [-14, 14], [-18, 36], [-13, 56]], 4.6, [78, 124, 116]);
        bridge(T, -16, 8, 15, 3.4, 0, { rise: 1.2, col: BRICK });
        for (const q of [-1, 1]) { T.tower(6 + q * 4.4, -36, 5.6, 9.4, { c: LAPIS, fc: mul(LAPIS, .92) }); T.tower(6 + q * 3.7, -30.6, 4.2, 7.6, { c: LAPIS, fc: mul(LAPIS, .92) }); }
        T.block(6, -36, 4.6, 3.2, 0, 7, LAPIS, { c: LAPIS, p: FACE.gate }, .5);
        cloister(T, -3.8, -25, 12, 13, 0, { tile: [214, 182, 130], face: LAPIS, depth: 2.9, h: 4.6, p: FACE.brick, tree: false });
        towerTemple(T, -2, 2, 15, { n: 6, court: 2.4 });
        cloister(T, -3, 22, 14, 11, 0, { tile: [206, 170, 118], face: BRICK, depth: 2.6, h: 4.4, p: FACE.brick, tree: false });
        T.block(24, -26, 9, 7, 0, 5, [214, 180, 128], { c: LAPIS, p: FACE.brick }, .5); L.marketSquare(T, 25, 15, 5.4, 4.4, 0, [218, 190, 142]);
        for (const y of [-26, -14, 0, 20, 28]) T.tree(-24 + (y & 3), y, 2.1, [76, 112, 52], 'palm');
        districts(T, { ...c.house, w: 5.6, d: 4.9 }, { fill: 66, trees: 0, gap: .7, rows: 2, skip: .04, inset: 3.2 }); T.trees(22, [84, 118, 54], 'palm');
    },
    small(T, c) {
        if (!T.early) return ORIE.small(T, ORIE);
        // 乌尔、乌鲁克、亚述城：城墙依土丘成卵形，塔庙大院在城中偏北，城边有河港
        const q = T.v % 2 ? -1 : 1;
        std(T, c, { loop: T.v % 2 ? rect(34, 30, 6) : blob(37, 32, 14, .07, T.rnd), gates: T.v % 2 ? [S, N] : [S, E, W], street: T => T.organic([0, 8], [S, N, E, W, .7], 6, .85), marks: T => {
            towerTemple(T, 5 * q, -8, 13.5, { n: 4, court: 2 }); cloister(T, -17 * q, -8, 11, 11, 0, { tile: [210, 176, 124], face: BRICK, depth: 2.5, h: 4, p: FACE.brick, tree: false }); L.marketSquare(T, 8 * q, 17, 5, 3.8, 0, [218, 190, 142]);
        } });
    },
    camp(T, c) {
        if (!T.early) return ORIE.camp(T, ORIE);
        // 亚述军营浮雕：椭圆或方形的墙，密排塔楼，十字街
        std(T, c, { loop: T.v % 2 ? rect(21, 18) : blob(23, 19, 14, .03, T.rnd), gates: [S, N], tower: { ...c.tower, every: 7.5, s: 3.8, h: 6.6 }, street: T => T.grid([0], [1], 1.2), marks: T => towerTemple(T, 8, -7, 7, { n: 3 }) });
    },
};
// 安纳托利亚：红瓦、灰铅大穹顶配细尖塔、多小穹顶巴扎；1071 年以前是石城、狮门、神庙
const TURKS = {
    era: 1071, soil: [184, 160, 120], road: [200, 178, 138], hill: [140, 134, 88], wall: { t: 3, h: 5.2, c: [190, 176, 148], fc: [162, 148, 122], c2: [172, 156, 128] }, tower: { every: 12, s: 5, h: 6.6, c: [192, 178, 150], fc: [160, 146, 120], shape: 'round' }, gate: { w: 7.4, d: 5, h: 7, c: [190, 176, 148], fc: [160, 146, 120], kind: 'twin', shape: 'square', ts: 5 },
    house: H('hip', 6, 5, [[[186, 100, 66], 6], [[168, 88, 60], 3]], [214, 194, 160], 2.3, 1.3, FACE.timber), trees: [26, [74, 100, 50], 'cypress', { r: 1.3 }],
    stone: H('flat', 6.2, 5, [[[200, 176, 136], 5], [[182, 152, 110], 3]], [178, 160, 128], 2.1),
    old(T, c, k) { inner(T, shift(blob(17 * k, 13 * k, 9, .1, T.rnd), -4 * k, -17 * k), { wall: { ...c.wall, t: 2.2, h: 6 }, tower: { ...c.tower, every: 10, s: 3.8, h: 7, shape: 'square' }, gate: { ...c.gate, w: 5 } }, [S]); L.columnHall(T, -4 * k, -18 * k, 13 * k, { c: [196, 180, 148] }); L.temple(T, 23 * k, -6 * k, 13 * k); },
    big(T, c) { c.mid(T, c); },
    mid(T, c) {
        const loop=[[-45,-9],[-31,-31],[-3,-39],[18,-37],[39,-22],[46,3],[36,24],[12,39],[-14,36],[-36,23]];
        T.organic([-4,5],[N,S,E,W,.63,-.82,-2.62,2.45],9,1.02);
        ramparts(T,loop,[[-3,38],[44,4],[-6,-38],[-43,6]],{color:c.wall.c,earth:c.soil,dry:false,round:true,h:4.34,cover:.92});
        if(T.early)c.old(T,c,1.05);
        else {
            // 布尔萨、埃迪尔内。集中的铅灰穹顶与西侧商旅庭院分成两组。
            L.mosqueDome(T,6,-9,26,{c:marble,dome:lead});
            cloister(T,-21,-10,18.2,17,.13,{tile:[140,138,125],depth:3.7,face:lime});
            T.block(-21,-10,4,4,.13,.54,marble);
            T.dome(-21,-10,1.9,.57,lead,.69);
            L.bazaar(T,[-23,4],[-14,22],4.78,[147,144,127]);
            L.bazaar(T,[-14,22],[8,23],4.22,[144,138,118]);
            T.plaza(18,13,7.54,6.46,-.2,lime);
            for(const x of [14,18,22])for(const y of [10,15]){
                T.block(x,y,4,4.98,0,3.3,marble,{c:lime,p:FACE.arcade},.18);
                T.dome(x,y,1.95,3.37,[104,124,134],.73);
            }
            L.marketSquare(T,-2,13,7,4.7,.01);
            for(const [x,y] of [[-9,-22],[-11,-16],[-10,-10],[23,-11],[23,-5],[24,1],[9,11]])T.tree(x,y,1.43,[57,90,47],'cypress');
        }
        districts(T,T.early?c.stone:{...c.house,w:5.44,d:4.1,h0:2.71},{fill:61,trees:47,rows:2});
    },
    small(T, c) { std(T, c, { loop: blob(37, 33, 13, .11, T.rnd), gates: T.v % 2 ? [S, N, E] : [S, E, W], street: T => T.organic([0, 5], [S, N, E, W, 2.4], 6, .8), house: T.early ? c.stone : c.house, marks: T => { if (T.early) c.old(T, c, .78); else { L.mosqueDome(T, 2, -9, 16); if (T.v % 2) L.tomb(T, -20, 10, 7, { c: [206, 196, 176], dome: [86, 150, 150] }); } } }); },
    camp(T, c) { std(T, c, { loop: blob(24, 21, 10, .1, T.rnd), gates: [S], street: T => T.organic([0, 2], [S, E, W], 3, .75), house: T.early ? c.stone : c.house, marks: T => T.early ? L.columnHall(T, 0, -8, 9, { c: [196, 180, 148] }) : L.mosqueDome(T, 0, -6, 9) }); },
    pass: { trees: 14 },
};
// 亚美尼亚：三角岬角城、南面双重墙，粉黑凝灰岩，十字锥顶教堂
const ARMENIANS = {
    era: 301, soil: [178, 146, 116], road: [196, 166, 134], hill: [142, 130, 86], wall: { t: 3, h: 5.6, c: [196, 150, 122], fc: [166, 120, 96], c2: [150, 120, 104] }, tower: { every: 8.5, s: 5, h: 7, c: [198, 152, 124], fc: [162, 116, 92], shape: 'round' }, gate: { w: 7, d: 5, h: 7.4, c: [196, 150, 122], fc: [120, 96, 88], kind: 'twin', ts: 5.4 },
    house: H('flat', 6.2, 5, [[[196, 158, 128], 4], [[156, 126, 108], 3], [[180, 144, 104], 2]], [178, 134, 108], 2.2), trees: [14, [88, 108, 54]],
    holy(T, x, y, s) { T.early ? L.temple(T, x, y, s, PI / 2, { c: [186, 178, 164], roof: [160, 150, 134] }) : L.crossDome(T, x, y, s, { c: [204, 146, 116], roof: [168, 118, 96] }); },
    tri(T, c, w, h, k) { const a = T.v % 2 ? PI : 0; std(T, c, { loop: turn([[-w, h], [-w * .98, h * .55], [-w * .52, -h * .22], [-w * .12, -h], [w * .16, -h * .96], [w * .62, -h * .20], [w, h * .5], [w * .98, h]], a), gates: [a + S, a + S - .55, a + N], street: T => T.organic([0, 4], [a + S, a + N, a + .3, a + PI - .3], 6, .8), marks: T => { const q = a ? -1 : 1, P = turn([[-w * 1.02, h + 5], [w * 1.02, h + 5]], a); T.wallSeg(P[0], P[1], { ...c.wall, t: 1.8, h: 3.4 }); c.holy(T, 2, 0, 16 * k); c.holy(T, -18 * k * q, 13 * k * q, 10 * k); c.holy(T, 21 * k * q, 15 * k * q, 9 * k); L.keepSquare(T, 1, -h * .70 * q, 9 * k, { c: [150, 116, 100], h: 7 }); } }); },
    big(T, c) { c.mid(T, c); },
    mid(T, c) {
        const stone=[180,122,93], tile=[101,88,80];
        if(T.early){
            // 提格拉诺塞塔，早期宫城和剧场。
            T.grid([-24,-8,9,26],[-22,-5,10,24],1.08,-.15);
            const loop=[[-45,-13],[-28,-32],[16,-39],[36,-26],[43,2],[36,25],[16,34],[-13,37],[-37,22]];
            ramparts(T,loop,[[4,36],[43,2],[-12,-34],[-40,11]],{color:stone,h:5.56,spacing:10.65,earth:c.soil,cover:.64});
            terrace(T,-6,-14,33,19,-.14,2.5,[201,159,126]);
            T.reserve(-6,-14,17.1,10.37,-.14);
            T.roof(-6,-15,25,12,-.14,7,3.12,[134,81,60],'hip',{c:marble,p:FACE.columns});
            for(const s of [-1,1])T.block(-6+s*14,-8-s*2,5.26,6,-.14,8.22,[192,145,109],{c:stone,p:FACE.brick},.6);
            sanctuary(T,18,-7,16,8,-.12,{roof:tile});
            L.theatre(T,-17,15,10.2,-1.14,{c:[209,176,144]});
            L.marketSquare(T,9,14,9,6,-.13);
            L.stoa(T,10,23,21.57,3.55,-.13,{roof:[158,91,61]});
        } else {
            // 阿尼的岬角向南收尖，北面平缓处设双墙。https://whc.unesco.org/en/list/1518/
            const loop=[[-42,-25],[-16,-33],[23,-32],[43,-22],[38,-1],[23,16],[11,35],[-3,43],[-23,27],[-31,7],[-44,-5]];
            T.organic([0,0],[N,E,S,W,-.81,-2.38,2.1],7,.94);
            ramparts(T,loop,[[0,-33],[-39,-4],[34,4]],{color:stone,h:5.9,spacing:9.7,round:true,earth:c.soil,cover:.5,edge:(x,y)=>x<28-y*.47&&y>-30});
            const outer=[[-45,-28],[-15,-39],[-3.5,-39],[3.5,-39],[24,-38],[46,-27]];
            for(const i of [0,1,3,4])T.wallSeg(outer[i],outer[i+1],{...c.wall,t:1.83,h:3.88,c:[160,106,81]});
            for(const p of [...outer,[-31,-33],[35,-33]])T.tower(...p,4.1,5.44,{...c.tower,shape:'round'});
            channel(T,[[48,-33],[46,-6],[30,15],[18,35],[3,51]],2.66,[70,108,105]);
            T.plaza(10,-6,12,10,0,[190,150,116]);
            L.crossDome(T,10,-5,21,{c:[206,135,96],roof:tile});
            L.crossDome(T,-18,-15,12.6,{c:marble,roof:[149,82,61]});
            L.crossDome(T,28,-16,10.1,{c:[197,157,129],roof:[100,80,70]});
            L.citadelTell(T,-3,25,10.31,{c:[169,115,86]});
            L.marketSquare(T,-12,4,6.8,4.67,.19);
            L.bazaar(T,[-2,-24],[-4,-9],2.8,[154,94,68]);
        }
        districts(T,{...c.house,w:5.56,d:4.22,h0:2.89},{fill:56,trees:26,gap:.7,rows:2,inset:3.04});
    },
    small(T, c) { c.tri(T, c, 36, 31, .80); },
    camp(T, c) { std(T, c, { loop: blob(24, 21, 9, .12, T.rnd), gates: [S], street: T => T.organic([0, 2], [S, E, W], 3, .75), marks: T => c.holy(T, 0, -7, 10) }); },
    pass: { trees: 8, marks: (T, at) => ARMENIANS.holy(T, ...at(8, 0), 8) },
};
// 格鲁吉亚：家家一座石碉楼、锥顶教堂、临河山堡
const GEORGIANS = {
    era: 330, soil: [164, 148, 116], road: [186, 168, 134], hill: [102, 120, 70], wall: { t: 2.6, h: 5.2, c: [182, 172, 150], fc: [152, 142, 122], c2: [164, 152, 128] }, tower: { every: 15, s: 4.4, h: 8, c: [184, 174, 152], fc: [150, 140, 120] }, gate: { w: 6.6, d: 5, h: 6.4, c: [182, 172, 150], fc: [150, 140, 120], roof: [168, 92, 64], kind: 'hip' }, house: H('gable', 6.4, 4.8, [[[172, 96, 66], 4], [[128, 124, 118], 4]], [184, 172, 148], 2.4, 1.4), trees: [22, [74, 106, 52]],
    town(T, c, rx, ry, k) { std(T, c, { loop: blob(rx, ry, 12, .13, T.rnd), gates: [S, E, W], street: T => T.organic([0, 4], [S, E, W, N, 2.4], 6, .8), marks: T => { if (T.early) L.keepSquare(T, 0, -12 * k, 13 * k, { c: [182, 172, 150] }); else L.crossDome(T, 0, -11 * k, 17 * k, { c: [214, 190, 146], roof: [120, 130, 122] }); const n = 7 + 5 * k; for (let i = 0; i < n; i++) { const a = i / n * 6.28 + .3, q = .55 + .26 * hash(i, 4, T.seed), x = Math.cos(a) * rx * q, y = Math.sin(a) * ry * q; if (!T.reserved(x, y) && T.streetD(x, y) > 1) { L.towerHouse(T, x, y, 2.9, 9.5, [190, 180, 158]); T.roof(x, y, 3.2, 3.2, 0, 10.2, .9, [128, 124, 118], 'hip'); } } } }); },
    big(T, c) { c.mid(T, c); },
    mid(T, c) {
        // 第比利斯。河湾上的桥头接低城，南面的城堡沿山脊伸展。
        const loop=[[-42,-20],[-25,-34],[-7,-37],[7,-24],[18,-6],[36,5],[42,19],[22,32],[-8,38],[-29,25],[-44,8]];
        T.organic([-5,-3],[N,S,W,E,-2.38,.83,2.42],7,1.02);
        ramparts(T,loop,[[-42,-6],[11.6,-16.6],[29,1],[8,35]],
            {color:c.wall.c,h:4.45,earth:c.soil,dry:false,edge:(x,y)=>x<14+y*.72||y>23,exits:0});
        channel(T,[[-12,-51],[10,-34],[25,-12],[44,1],[54,23]],5.23,[59,115,110]);
        bridge(T,19,-21,19.3,3.5,-.56,{wood:true});
        grove(T,32,-23,2.41,8,5.12);
        grove(T,40,-13,2.34,6,5.23);
        T.plaza(-5,-8,11,9,0,[191,164,129]);
        if(T.early)L.keepSquare(T,-5,-8,13,{c:lime});
        else {
            L.crossDome(T,-5,-8,19.73,{c:[222,188,138],roof:[86,115,112]});
            L.crossDome(T,-25,3,11.7,{c:lime,roof:[128,86,64]});
            L.crossDome(T,24,12,11,{c:marble,roof:[145,95,73]});
        }
        L.citadelTell(T,-8,20,12.75,{c:[180,146,98]});
        T.wallSeg([-3,22],[17,17],{...c.wall,t:2.21,h:4.96});
        for(const [x,y] of [[7,20],[17,17],[-28,14],[12,-3],[-23,-17]]){
            L.towerHouse(T,x,y,4.1,8.42,[189,162,122]);
            T.roof(x,y,4.75,4.75,0,8.76,1.59,[116,83,68],'hip');
        }
        L.marketSquare(T,8,8,6.2,4,-.25);
        districts(T,{...villa,w:5.1,d:3.91,h0:2.91},{fill:58,trees:42,rows:2});
    },
    small(T, c) { c.town(T, c, 37, 32, .8); }, camp(T, c) { c.town(T, c, 27, 23, .5); },
    pass: { trees: 20, marks: (T, at) => { for (const q of [-9, 9]) L.towerHouse(T, ...at(q, 3), 3, 10, [190, 180, 158]); } },
};
// 拜占庭：半岛城，陆上三重墙，大穹顶教堂、赛车场，砖石相间
const BYZANTINE = {
    era: 330, soil: [182, 158, 124], road: [200, 178, 144], pave: [190, 178, 154], hill: [112, 122, 72], wall: { t: 3, h: 6, c: [206, 184, 148], fc: [186, 128, 98], c2: [186, 150, 118] }, tower: { every: 10, s: 4.8, h: 7.6, c: [208, 186, 150], fc: [184, 126, 96] }, gate: { w: 7, d: 5, h: 7.6, c: [222, 208, 178], fc: [196, 146, 114], kind: 'twin', shape: 'square', ts: 5 },
    house: H('hip', 6.4, 4.8, [[[188, 102, 70], 6], [[170, 92, 64], 3]], [214, 184, 148], 2.4, 1.3, FACE.arcade), trees: [22, [70, 98, 50], 'cypress', { r: 1.3 }],
    triple(T, c, x, y0, y1) { for (const [d, t, h] of [[5, 2.0, 4.4], [9.4, 1.2, 2.2]]) { T.wallSeg([x - d, y0], [x - d, y1], { ...c.wall, t, h }); if (h > 3) for (let y = y0 + 4; y < y1; y += 10) T.tower(x - d, y, 3.6, 5.6, c.tower); } T.F.ground((X, Y) => Math.abs(X - (x - 12.2)) < 1.3 && Y > y0 && Y < y1 ? [64, 104, 108, .94] : null); },
    big(T, c) { std(T, c, { loop: [[-40, -44], [-10, -38], [22, -28], [46, -12], [53, 2], [44, 15], [20, 28], [-8, 38], [-40, 44]], gates: [W, W + .5, W - .5, N + .5, S - .5], street: T => { T.path([[-60, 0], [-10, 2], [20, 2], [48, 2]], 1.8); T.path([[-60, 28], [-20, 20], [6, 3]], 1.1); T.path([[-60, -28], [-20, -18], [6, 2]], 1.1); T.grid([-28, -14, 0, 14], [], .8); }, marks: T => { c.triple(T, c, -40, -44, 44); if (T.early) { L.acropolis(T, 36, -2, 11, 9); L.temple(T, 10, -9, 11); } else { L.byzDome(T, 34, -7, 18); L.byzDome(T, -8, -17, 11); } L.circus(T, 26, 10, 22, 9, -.35); T.disc(6, 2, 4, [222, 210, 184]); L.pole(T, 6, 2, 8, [214, 180, 150]); L.palace(T, 41, 7, 9, { roof: [188, 102, 70], wall: [224, 214, 192] }); L.aqueduct(T, [-34, -26], [-12, -22]); } }); },
    mid(T, c) {
        // 君士坦丁堡。西面陆墙分段让开城门，东端海墙随金角湾转折，圣索菲亚留给奇观层。
        const loop=[[-33,-39],[-14,-31],[5,-24],[26,-21],[40,-14],[43,-7],[35,1],[13,10],[-5,21],[-26,33],[-44,34],[-40,5],[-36,-18]];
        T.path([[-43,22],[-19,8],[-6,0],[9,-5],[30,-9]],1.61);
        T.path([[-38,-20],[-21,-8],[-6,0]],1.36);
        T.grid([-28,-14,1,15],[-22,-9,4,18],.98,-.33);
        ramparts(T,loop,[[-42,22],[-39,-15],[-5,21],[15,-23]],{color:[194,153,119],t:2.72,h:4.74,spacing:10.22,
            earth:c.soil,dry:false,exits:0,cover:.88,edge:(x,y)=>x< -40&&y<30});
        const west=[[-38,-39],[-44,-18],[-45,-12],[-49,18],[-50,25],[-50,33]];
        for(const i of [0,2,4])T.wallSeg(west[i],west[i+1],{...c.wall,h:3.34,t:2});
        for(const p of [...west,[-41,-28],[-46,-2],[-48,8]])T.tower(...p,3.8,4.99,{...c.tower,rot:.18});
        basin(T,[[-38,-50],[-11,-46],[10,-38],[32,-35],[53,-30],[58,-1],[38,16],[-8,43],[-35,46],[-47,35],
            ...loop.slice(0,10).reverse()],[46,106,129],22);
        for(const [x,y,r] of [[-15,-36,.4],[5,-30,.28],[27,-26,.36],[42,3,-.56],[6,20,-.51],[-18,34,-.46]])L.boat(T,x,y,6.6,r,{sail:[239,207,148]});
        T.F.ground((x,y)=>{
            const u=x*.938+(y+42)*.346, v=-x*.346+(y+42)*.938;
            const d=Math.hypot(u/19,v/6.1)+.18*noise(x/4,y/3,7);
            return d<1.24?[163,149,97,Math.min(.98,(1.24-d)*2.85)]:null;
        },0,-42,24,15);
        for(const [x,y] of [[-8,-45],[-1,-41],[6,-40],[10,-41]]){
            T.roof(x,y,6.29,4.53,.33,2.53+hash(x,y)*1.14,1.63,[168,89,51],'hip',{c:marble,p:FACE.house});
            grove(T,x-2,y-3,2.25,4,3.07);
        }
        L.circus(T,11,-4,23.75,9.31,-1.03,{c:marble});
        cloister(T,25,-7.5,13.8,12.55,-.22,{depth:2.65});
        L.stoa(T,-8,3,19.47,3.36,-.43,{roof:[180,90,58]});
        T.plaza(-6,-6,5.31,4.56,-.4,marble);
        T.drum(-6,-6,1.33,8.31,[166,100,71],{c:[178,109,85],p:FACE.brick});
        T.drum(-6,-6,1.83,8.73,marble);
        T.dome(-6,-6,.98,9.05,gilt,1.21);
        cloister(T,-22,-14,18.55,16,-.21,{depth:2.65,tree:false});
        T.roof(-22,-14,13.65,6.31,-.21,5.74,2.06,[148,76,47],'gable',{c:marble,p:FACE.arcade});
        cloister(T,-24,15,16.7,12.06,-.39,{depth:2.77});
        districts(T,{...c.house,w:5.5,d:3.93},{fill:53,trees:32,rows:2,inset:2.71,gap:.71});
    },
    small(T, c, rx = 37, ry = 32, k = 1) { std(T, c, { loop: T.v % 2 ? rect(rx - 2, ry - 1, 5) : blob(rx, ry, 11, .1, T.rnd), gates: T.v % 2 ? [S, N, E, W] : [S, E, W], street: T => T.v % 2 ? T.grid([-14, 0, 14], [-10, 6, 20], .85, 0, 1.4) : T.organic([0, 4], [S, N, E, W, 2.4], 6, .85), marks: T => { if (T.early) L.temple(T, 0, -12 * k, 14 * k); else L.byzDome(T, 0, -11 * k, 15 * k); L.stoa(T, -14 * k, 14, 10, 3.4, 0); } }); },
    camp(T, c) { std(T, c, { loop: rect(21, 19), gates: [S, N], tower: { ...c.tower, corner: true }, street: T => T.grid([0], [3], 1), marks: T => T.early ? L.hall(T, 0, -9, 9, { roof: [188, 102, 70] }) : L.byzDome(T, -8, -8, 9) }); },
    pass: { trees: 16, marks: (T, at) => { if (!T.early) L.byzDome(T, ...at(8, 0), 8); } },
};
export default { INDIA, MUGHAL, BENGALIS, GURJARAS, PURU, KHMER, BURMESE, MALAY, PERSIAN, SASANIAN, ORIE, EGYPT, BABYLON, TURKS, ARMENIANS, GEORGIANS, BYZANTINE };
