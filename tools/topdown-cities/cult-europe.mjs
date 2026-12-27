/** 欧洲 */
import { rect, ring, blob, turn, shift, star, FACE, noise, hash } from './town.mjs';
import * as L from './landmarks.mjs';
import { inPoly } from './field.mjs';
import { std, E, S, W, N, H, R, inner, fillIn, pond, plot, TILE, THATCH, REDT, ORANGE, SLATE, MUD, WOOD, WHITE } from './plan.mjs';
import { land, grove, channel, basin, bridge, districts, lineTrees } from './grand/land.mjs';
import { ramparts, terrace, sanctuary, cloister, cupola, marble, lime, villa, lead, local, terracotta } from './grand/masonry.mjs';
const PI = Math.PI, TAU = PI * 2, mul = (c, m) => c.map(v => v * m);
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const STONE = [186, 178, 160], stake = { t: 1.2, h: 3.4, c: [134, 104, 70], top: 'stake' }, bank = { t: 4.6, h: 3.6, c: [140, 116, 78], c2: [108, 122, 62], top: 'bank' };
const stakeGate = { w: 5.4, d: 3.4, h: 4, c: [130, 100, 66], fc: [116, 88, 58], roof: [152, 122, 76], kind: 'gable' };
const oval = (rx, ry, n = 32) => ring(rx, ry, n);

// 罗马：营寨格网、斗兽场、水道、广场神庙；600 年以后多了教堂钟楼
const ROMA = {
    era: 600, soil: [188, 168, 134], road: [202, 186, 156], pave: [198, 186, 160], hill: [122, 128, 72], wall: { t: 3, h: 5.6, c: [194, 164, 126], fc: [172, 122, 88], c2: [180, 154, 118] }, tower: { every: 11, s: 4.4, h: 7, c: [196, 166, 128], fc: [168, 118, 84] }, gate: { w: 7.4, d: 5, h: 7, c: [214, 202, 176], fc: [204, 190, 160], kind: 'twin', ts: 4.6 },
    house: { ...H('court', 7.2, 6.4, [[[186, 104, 72], 6], [[168, 92, 64], 3]], [214, 190, 152], 2.6, 1.3, FACE.arcade), yard: [90, 112, 56] }, trees: [18, [62, 92, 48], 'cypress', { r: 1.4 }],
    forum(T, x, y, k) { T.plaza(x, y, 8 * k, 6 * k, 0, [226, 216, 192]); L.temple(T, x, y - 8.6 * k, 12 * k, PI / 2, { roof: [182, 108, 76] }); L.stoa(T, x - 9.6 * k, y, 13 * k, 3 * k, PI / 2); L.stoa(T, x + 9.6 * k, y, 13 * k, 3 * k, PI / 2); L.stoa(T, x, y + 7.6 * k, 15 * k, 3 * k, 0); },
    big(T, c) { std(T, c, { loop: blob(54, 49, 17, .10, T.rnd), gates: [S, N, E, W, S + .7, N - .7], street: T => { T.organic([0, 4], [S, N, E, W, S + .7, N - .7, .5], 8, .85); }, under: T => T.water([[-60, -14], [-40, -18], [-32, -6], [-36, 10], [-28, 24], [-32, 60], [-36, 60], [-32, 26], [-41, 10], [-37, -4], [-44, -13], [-60, -9]]), marks: T => { L.arena(T, 14, 8, 20, 16, .3); L.circus(T, -8, 24, 30, 10, .35); c.forum(T, -4, -4, .95); L.rotunda(T, -18, -20, 6, { porch: true }); L.temple(T, -14, -2, 9, 0); L.aqueduct(T, [48, -10], [18, -14], 4.6); L.aqueduct(T, [40, 26], [18, 20], 4.4); L.palace(T, -2, 12, 9, { roof: [186, 104, 72], wall: [226, 214, 190] }); if (!T.early) { L.church(T, 24, -26, 13, { roof: [186, 104, 72] }); L.church(T, 10, 33, 11, { roof: [186, 104, 72] }); } } }); },
    mid(T, c) {
        const terrene=[187,155,114], brick=[179,119,82];
        if(T.early){
            // 罗马与阿奎莱亚的早期共用图。突出市政广场、柱廊与河运，不借用后世斗兽场。
            T.grid([-26,-12,3,19,31],[-22,-7,8,22],1.02,-.09,1.66);
            const loop=[[-40,-21],[-24,-36],[8,-39],[32,-31],[43,-8],[39,18],[23,34],[-11,37],[-36,23],[-43,4]];
            ramparts(T,loop,[[-41,3],[-1,-38],[41,-1],[3,36]],{color:c.wall.c,earth:c.soil,exits:0,edge:(x,y)=>x> -38&&y< -11&&Math.abs(x)>14});
            channel(T,[[-39,-46],[-45,-21],[-49,4],[-42,26],[-19,46]],3.78,[62,115,106]);
            bridge(T,-49,3,13.51,3.57,.06,{wood:true});
            T.plaza(-4,-5,12.5,15.77,-.09,marble,.96,2.55);
            sanctuary(T,-5,-15,15.8,9.47,-.09);
            for(const s of [-1,1])L.stoa(T,-4+s*11.5,-1-s,23.43,3.65,S-.09,{roof:terracotta});
            L.stoa(T,-3,11,20,4.09,-.09);
            for(const x of [-7,0])T.drum(x,2,.71,5.52,lime,{c:marble,p:FACE.columns},.22);
            cloister(T,22,-11,16.04,17.77,-.09,{depth:3.79,tile:[148,76,44]});
            L.theatre(T,18,13,9.02,-.82);
            L.marketSquare(T,-22,12,5,5.71,-.09,c.pave);
            L.aqueduct(T,[28,-24],[48,-34],4.74,lime);
        } else {
            const river=T.v===1;
            T.organic([-1,6],[S,N,E,W,.66,2.64,-.72,-2.32],7,.87);
            ramparts(T,blob(47,42,15,.085,T.rnd),[[0,41],[46,5],[-10,-39],[-45,6]],
                {earth:terrene,color:brick,h:4.36,spacing:14,cover:.73,round:true,edge:(x,y)=>!river||y< -11&&x<34&&Math.abs(x+18-y*.19)>7&&Math.abs(x)>12,
                    skip:(x,y)=>river&&Math.abs(x+18-y*.19)<5.61});
            if(river){
                channel(T,[[-29,-55],[-25,-24],[-21,-10],[-17,6],[-14,21],[-8,55]],4.46,[62,114,114]);
                for(const [x,y] of [[-23,-17],[-17,6],[-13,24]])bridge(T,x,y,13.94,3.71,-.21);
                L.church(T,-31,2,11.5,{roof:lead,rot:-.24});
                cloister(T,23,11,15.7,16.33,.19,{depth:3.23});
                T.plaza(4,-10,13.71,9.73,0,c.pave);
                T.roof(-1,-10,18.53,8.55,0,5.44,2.27,terracotta,'gable',{c:marble,p:FACE.arcade});
                T.roof(7,-10,16.42,6.52,S,5.85,1.66,terracotta,'gable',{c:marble,p:FACE.arcade});
                cupola(T,7,-10,5.72,9.17,lead);
            } else {
                L.cathedral(T,1,-11,23,{roof:terracotta,c:marble,rot:-.19,tw:true,butt:true});
                cloister(T,-22,-4,15.11,17.8,.29,{depth:2.91});
                L.belfry(T,22,6,6.81,{roof:[155,71,49],tip:[72,108,93]});
                L.castle(T,-17,16,12,{c:lime,wings:true,rot:-.27,troof:null});
            }
            L.marketSquare(T,1,11,9.4,6.26,-.08,marble);
            L.clothHall(T,3,20,17,4.07,-.08,{roof:terracotta,c:marble});
            lineTrees(T,[12,23],[23,19],4,1.82);
        }
        districts(T,{...villa,w:5.49,d:3.95},{fill:61,rows:2,gap:.65,trees:39,inset:2.81});
    },
    small(T, c) { const q = T.v % 2 ? -1 : 1; std(T, c, { loop: rect(34, 30, 5), gates: [S, N, E, W], street: T => T.grid([-18, 0, 18], [-14, 4, 18], .85, 0, 1.5), marks: T => { c.forum(T, 0, -7, .8); T.v % 3 ? L.theatre(T, 20 * q, 15, 6.6, S) : L.arena(T, 20 * q, 15, 13, 10); if (!T.early) L.church(T, -20 * q, -18, 11, { roof: [186, 104, 72] }); } }); },
    camp(T, c) { std(T, c, { loop: rect(24, 20, 4), gates: [S, N, E, W], moat: [2, 1.8, [120, 98, 66]], wall: { t: 1.8, h: 3.4, c: [150, 120, 80], c2: [132, 116, 72], top: 'stake' }, tower: { corner: true, every: 14, s: 3.6, h: 5.6, c: [140, 108, 72], f: FACE.timber }, gate: { w: 5.6, d: 3.6, h: 4.6, c: [146, 114, 76], kind: 'twin', shape: 'square', ts: 3.4 }, street: T => T.grid([0], [-2], 1.2), marks: T => { L.hall(T, 0, -8, 8, { roof: [186, 104, 72], wall: [226, 214, 190] }); }, house: H('tent', 5.4, 3.6, [[[222, 208, 178], 3], [[190, 160, 120], 2]], null, 1, 1.7), trees: null, fill: { gap: .7 } }); },
    pass: { trees: 16, marks: (T, at) => L.temple(T, ...at(8, 0), 8, PI / 2) },
};
// 意大利城邦：星形棱堡、红色大穹顶、贝壳广场、贵族塔楼；1000 年以前是罗马旧城
const LATIN = {
    era: 1000, soil: [188, 166, 132], road: [206, 188, 156], pave: [200, 184, 154], hill: [116, 126, 70], wall: { t: 3.6, h: 5, c: [198, 148, 112], fc: [176, 118, 86], c2: [120, 128, 72] }, tower: null, gate: { w: 7, d: 5, h: 6, c: [206, 190, 160], fc: [190, 172, 142], roof: [184, 98, 66], kind: 'hip' }, house: H('hip', 6.4, 5, [[[186, 100, 66], 6], [[172, 90, 60], 3], [[196, 120, 80], 2]], [218, 190, 148], 2.8, 1.1), trees: [20, [60, 90, 46], 'cypress', { r: 1.4 }],
    old(T, c, k) { const q = T.v % 2 ? -1 : 1; std(T, c, { loop: rect(44 * k, 39 * k, 7), gates: [S, N, E, W], tower: { every: 11, s: 4.4, h: 7, c: [196, 166, 128], fc: [168, 118, 84] }, wall: ROMA.wall, gate: ROMA.gate, house: ROMA.house, street: T => T.grid([-24 * k, -8 * k, 8 * k, 24 * k], [-20 * k, -4 * k, 12 * k, 26 * k], .8, 0, 1.4), marks: T => { ROMA.forum(T, 0, -5 * k, .85 * k); L.arena(T, 26 * k * q, 20 * k, 15 * k, 12 * k); L.temple(T, -26 * k * q, -20 * k, 11 * k); } }); },
    tow(T, n, r) { for (let i = 0; i < n; i++) { const a = hash(i, 5, T.seed) * TAU, q = r * (.35 + .45 * hash(i, 6, T.seed)), x = Math.cos(a) * q, y = Math.sin(a) * q; if (!T.reserved(x, y) && T.streetD(x, y) > .8) L.towerHouse(T, x, y, 2.4, 9 + 5 * hash(i, 7), [196, 136, 100], [188, 128, 92]); } },
    town(T, c, r, k, n) { const q = T.v % 2 ? -1 : 1; std(T, c, { loop: star(r, n, 1.24, S + PI / n), gates: n > 6 ? [S, S + TAU * 2 / n, S - TAU * 3 / n, S + TAU * 4 / n] : [S, S + TAU / n * 2, S - TAU / n * 2], moat: [1.4, 3.4], street: T => { T.radial(n, S, [r * .42, r * .70], .85, 9 * k); }, marks: T => { L.duomo(T, -3 * q, -14 * k, 22 * k); T.disc(2, 5 * k, 7 * k, [214, 160, 124]); L.belfry(T, 2, 14.5 * k, 4.6 * k, { roof: [184, 98, 66], c: [204, 146, 108], tip: [196, 176, 146] }); c.tow(T, 5 + 3 * k | 0, r); L.church(T, -20 * k * q, 10 * k, 11 * k, { roof: [184, 98, 66], c: [220, 200, 166] }); } }); },
    big(T, c) { T.early ? c.old(T, c, 1.12) : c.town(T, c, 46, 1.15, 9); },
    mid(T, c) {
        const brick=[181,117,77], roof=[147,64,41];
        if(T.early){
            // 罗马时代的米兰，西部的赛场紧邻宫区，保留城墙的多边形转角。
            T.grid([-30,-15,1,15,29],[-23,-11,3,16,28],1,-.11);
            const loop=[[-44,-14],[-28,-34],[4,-37],[30,-29],[43,-11],[41,14],[24,32],[-11,39],[-37,27],[-44,3]];
            ramparts(T,loop,[[-40,10],[3,36],[43,-5],[-6,-36]],{color:[196,149,103],earth:c.soil,moat:1.63,round:true,spacing:10.74});
            L.circus(T,-28,-2,37,11.86,1.51,{c:marble});
            cloister(T,-7,-11,21.72,23.03,-.09,{depth:4.62,tree:false});
            L.stoa(T,-7,-23,19.58,4.91,-.09,{roof});
            L.marketSquare(T,15,-6,7.31,9.34,-.08,marble);
            L.stoa(T,25,-7,20.12,4.61,1.5);
            L.stoa(T,15,-17,13.75,3.74,-.08);
            L.theatre(T,-5,15,8.35,-1.15);
            L.church(T,14,17,14.06,{roof:terracotta,rot:-.12});
        } else if(T.v===1){
            // 那不勒斯由南面临湾，沿岸新堡的五座圆塔与旧城平行街区错开。
            const loop=[[-44,-9],[-33,-26],[-10,-38],[17,-34],[40,-17],[44,6],[36,23],[19,18],[-4,24],[-21,33],[-40,24]];
            T.grid([-29,-15,0,14,28],[-21,-9,3,15],1.04,-.17);
            ramparts(T,loop,[[-42,6],[-16,-35],[42,-4],[9,21]],{color:brick,earth:c.soil,h:4.72,round:true,edge:(x,y)=>y<11,exits:0});
            basin(T,[[-48,23],[-21,33],[-4,24],[19,18],[36,23],[46,6],[61,24],[35,44],[-20,58],[-48,47]],[44,109,130],24);
            for(const [x,y,r] of [[-16,38,-.32],[8,29,-.21],[28,28,.19],[40,28,-.84]])L.boat(T,x,y,7.02,r,{sail:[228,205,174]});
            for(const x of [11,18,24])L.jetty(T,[x,19.53],[x+2,25],1.44);
            L.cathedral(T,11,-13,22.61,{roof:terracotta,rot:-.19,butt:true,c:marble});
            cloister(T,-13,-13,18.8,15.63,-.18,{depth:3.51,tile:roof});
            L.marketSquare(T,12,6,8.03,4.35,-.17);
            const fort=[[-23,8],[-9,5],[-5,18],[-20,22],[-24,15]];
            T.reserve(-15,14,12.16,9.72,-.24);
            T.walls({wall:{c:[148,126,105],t:2.69,h:5.91}},fort,[]);
            for(const p of fort)T.tower(...p,5.73,8.17,{c:[156,140,113],shape:'round'});
            T.roof(-13,10,10.02,4.73,-.26,5.53,1.88,roof,'gable',{c:marble,p:FACE.arcade});
            cupola(T,28,2,3.63,6.52,[89,131,115],marble,{lantern:false});
        } else {
            // 共用的城邦中城，用钟楼、街市、石桥和塔宅，给各城专属地标留出区别。
            T.organic([0,-2],[S,N,E,W,-.83,.57,2.41,-2.38],9,.89);
            const loop=[[-47,-7],[-36,-27],[-15,-38],[9,-37],[31,-30],[45,-14],[44,9],[32,26],[9,38],[-14,36],[-39,22]];
            ramparts(T,loop,[[1,37],[45,-2],[-6,-37],[-45,4]],{color:brick,earth:c.soil,spacing:10.12,t:2.42,cover:.84,
                edge:(x,y)=>y< -23&&x<14,skip:(x,y)=>Math.abs(y-12+x*.12)<4.76});
            channel(T,[[-55,19],[-30,16],[1,12],[33,8],[56,5]],3.45,[60,115,113]);
            for(const x of [-24,2,25])bridge(T,x,12-x*.12,11.8,3.54,1.44);
            T.plaza(-5,-3,10.68,8.42,-.12,marble,.98,2.22);
            terrace(T,-5,-3,21.64,16.42,-.12,.44,[224,208,170],2);
            for(const [x,y] of [[-24,12],[2,8],[25,5],[-24,19],[2,15],[25,12]])
                T.block(x,y,6.11,4.23,-.12,.51,lime,{c:lime,p:FACE.brick},.11);
            L.cathedral(T,-6,-18,20.06,{roof:roof,c:marble,rot:-.11,chev:true});
            L.towerHouse(T,8,-16,4.84,13.71,marble,[129,75,52]);
            L.clothHall(T,15,-3,15,5,.92,{c:lime,roof});
            for(const [x,y,h] of [[-23,-11,12],[-29,-5,7],[-22,2,9],[24,-14,9.55],[25,-8,12],[11,19,8.82]])
                L.towerHouse(T,x,y,4.07,h,[189,132,84]);
            cloister(T,-7,25,16.23,11.27,-.11,{depth:2.95,tile:roof});
        }
        districts(T,{...c.house,w:5.46,d:4.17,h0:3.02},{trees:36,fill:64,rows:2,inset:2.81,gap:.63});
    },
    small(T, c) { T.early ? c.old(T, c, .80) : T.v % 2 ? c.hillTown(T, c) : c.town(T, c, 31, .78, 6); },
    hillTown(T, c) { std(T, c, { loop: blob(37, 31, 12, .12, T.rnd), gates: [S, E, W], wall: { ...c.wall, t: 2.4, h: 5.4 }, tower: { every: 13, s: 4.2, h: 7, c: [200, 150, 114], fc: [174, 116, 84] }, street: T => T.organic([0, 3], [S, E, W, N, 2.4], 6, .85), marks: T => { L.duomo(T, 0, -13, 17); T.disc(3, 3, 5, [214, 160, 124]); c.tow(T, 9, 34); } }); },
    camp(T, c) { std(T, c, { loop: rect(20, 18), gates: [S], tower: { corner: true, s: 5, h: 7, c: [200, 150, 114], fc: [174, 116, 84] }, street: T => T.grid([0], [3], .9), marks: T => L.church(T, -8, -8, 9, { roof: [184, 98, 66] }) }); },
    pass: { trees: 24, marks: (T, at) => T.early ? L.temple(T, ...at(8, 0), 8, PI / 2) : L.towerHouse(T, ...at(8, 0), 3.4, 11, [196, 136, 100]) },
};
// 西西里：诺曼—阿拉伯红小穹顶、回廊柑橘园、黑火山石墙；1072 年以前是希腊城
const SICILIANS = {
    era: 1072, soil: [196, 168, 126], road: [212, 188, 148], hill: [142, 138, 78], wall: { t: 3, h: 5.4, c: [112, 106, 102], fc: [88, 84, 82], c2: [146, 128, 104] }, tower: { every: 13, s: 5, h: 7, c: [118, 112, 108], fc: [86, 82, 80] }, gate: { w: 7, d: 5, h: 7, c: [206, 184, 144], fc: [186, 162, 122], kind: 'twin', shape: 'square', ts: 4.6 }, house: H('flat', 6.2, 5, [[[218, 192, 146], 5], [[186, 106, 72], 3], [[232, 216, 184], 2]], [222, 198, 156], 2.4), trees: [[22, [84, 112, 46]], [10, [66, 96, 48], 'cypress']],
    town(T, c, rx, ry, k) { const q = T.v % 2 ? -1 : 1; std(T, c, { loop: blob(rx, ry, 12, .12, T.rnd), gates: [S, E, W], street: T => T.early ? T.grid([-24 * k, -8 * k, 8 * k, 24 * k], [-10 * k, 10 * k], .85, .1) : T.organic([0, 4], [S, E, W, N, 2.4], 6, .85), marks: T => { if (T.early) { L.acropolis(T, -12 * q * k, -20 * k, 13 * k, 8 * k); L.theatre(T, 22 * k * q, 10 * k, 8.5 * k, S); T.plaza(0, 2 * k, 6 * k, 4 * k, 0, [226, 212, 180]); L.stoa(T, 0, -4 * k, 13 * k, 3, 0); } else { L.squinchDomes(T, -8 * k * q, -13 * k, 18 * k); L.cloister(T, 12 * k * q, -11 * k, 13 * k); L.castle(T, 23 * k * q, 13 * k, 12 * k, { c: [122, 116, 112], troof: null, keep: false }); L.squinchDomes(T, -20 * k * q, 14 * k, 9 * k); } } }); },
    mid(T, c) {
        const rock=[130,115,96], rust=[172,74,44], sea=[49,111,130];
        if(T.early){
            // 锡拉库萨与早期巴勒莫共用港城，院宅、仓廊和内港沿岸展开。
            const loop=[[-43,-18],[-18,-38],[12,-34],[34,-22],[42,-7],[23,2],[26,15],[41,24],[15,35],[-17,34],[-40,15]];
            T.grid([-30,-16,-1,14,28],[-20,-6,8,22],.96,.16);
            ramparts(T,loop,[[-43,-3],[-8,-36],[4,35],[25,10]],{color:[169,144,108],earth:c.soil,edge:(x,y)=>x< -36&&y> -16,exits:0});
            basin(T,[[18,-37],[35,-23],[42,-7],[23,2],[26,15],[41,24],[15,35],[11,50],[65,42],[63,-29] ],sea,23);
            for(const y of [4,11])L.jetty(T,[24,y],[34,y-.5],1.6);
            for(const [x,y,a] of [[32,7,.05],[40,3,.24],[32,16,.2],[48,15,-.26]])L.boat(T,x,y,7.5,a,{sail:marble});
            T.plaza(-4,-7,12.63,12.17,.14,marble,.94,2.6);
            L.stoa(T,-2,-17,25.24,5.44,.14,{roof:rust});
            L.stoa(T,-16,-7,19.5,4.47,1.71,{roof:[171,107,61]});
            L.marketSquare(T,-2,-6,7.3,5.4,.14);
            cloister(T,-16,14,19,16.5,.16,{depth:3.54});
            for(const x of [10,16])L.stoa(T,x,9,18.7,4.32,1.47,{roof:[191,128,77]});
            L.keepSquare(T,19,-12,8.23,{c:lime,h:6.84,rot:.13});
        } else if(T.v===1){
            // 墨西拿镰形港口，沿湾的街巷与港口外侧的防御塔。
            const loop=[[-42,-12],[-32,-31],[-10,-41],[15,-34],[25,-20],[15,-6],[11,8],[23,22],[13,35],[-16,34],[-36,19]];
            T.grid([-27,-13,0,15],[-23,-9,4,17,29],1.08,-.13);
            ramparts(T,loop,[[-7,-40],[-40,4],[12,7],[2,35]],{color:rock,earth:c.soil,round:true,edge:(x,y)=>x< -32&&y> -18,exits:0});
            basin(T,[[12,-36],[26,-20],[15,-6],[11,8],[23,22],[13,35],[25,43],[50,25],[58,-21],[35,-40]],sea,41);
            const hook=[[18,28],[30,23],[41,11],[43,-4],[38,-16]];
            for(let i=1;i<hook.length;i++){
                T.wallSeg(hook[i-1],hook[i],{c:[187,154,99],t:5.46,h:.62,top:'none'});
                T.wallSeg(hook[i-1],hook[i],{c:rock,t:1.45,h:2.65});
            }
            for(const p of [hook[1],hook[3],hook[4]])T.tower(...p,6.01,5.74,{shape:'round',c:lime});
            for(const [x,y,a] of [[23,-7,-.87],[29,3,.15],[21,11,.72],[37,-3,1.32]])L.boat(T,x,y,7.87,a,{sail:marble});
            for(const y of [-2,4,9])L.jetty(T,[12,y],[19,y+1],1.31);
            L.cathedral(T,-9,-14,21.36,{roof:rust,c:marble,rot:-.13,tw:false});
            L.belfry(T,9,-18,4.95,{roof:rust,tip:[78,127,107]});
            L.marketSquare(T,-5,1,8.2,5.71,-.16);
            cloister(T,-15,16,17.15,14.1,-.1,{depth:2.88});
            L.keepRound(T,5,21,8.33,{c:lime});
        } else {
            // 诺曼时期的巴勒莫，红色小穹顶、带果园的回廊与靠海的低城。
            T.organic([-1,2],[S,E,N,W,-2.43,2.6,.72],7,.99);
            const loop=[[-41,-18],[-15,-36],[14,-38],[38,-19],[41,0],[33,24],[8,37],[-24,31],[-43,11]];
            ramparts(T,loop,[[6,36],[40,-6],[-2,-36],[-41,9]],{color:rock,earth:c.soil,edge:(x,y)=>x< -32&&y> -18,exits:0});
            basin(T,[[19,-39],[38,-19],[41,0],[33,24],[57,13],[62,-38]],sea,19);
            for(const [x,y] of [[43,-18],[48,-7],[43,10]])L.boat(T,x,y,6.4,1.2,{sail:marble});
            L.castle(T,-18,-9,17.43,{c:[183,147,96],rot:-.11,wings:true,troof:null,keep:false});
            T.plaza(7,-11,12,9.3,0,c.road);
            T.block(7,-11,20,11,0,5.15,[207,166,114],{c:marble,p:FACE.arcade},.38);
            for(const [x,y] of [[0,-11],[7,-11],[14,-11]])T.dome(x,y,3.12,5.27,rust,.91);
            for(const y of [-15,-7])T.tower(-2,y,4,7.13,{c:lime});
            cloister(T,14,12,20.81,18.51,.06,{tile:[181,118,67],depth:3.22,tree:false});
            for(const x of [10,14,18])for(const y of [9,14])T.tree(x,y,1.85,[82,110,51]);
            L.marketSquare(T,-10,12,10,5.61,.1);
        }
        districts(T,{...c.house,w:5.63,d:4.15,h0:2.76},{fill:54,rows:2,trees:35,gap:.68});
    },
    big(T, c) { c.town(T, c, 52, 46, 1.1); }, small(T, c) { c.town(T, c, 37, 32, .8); }, camp(T, c) { std(T, c, { loop: blob(24, 21, 9, .1, T.rnd), gates: [S], street: T => T.organic([0, 2], [S, E, W], 3, .75), marks: T => T.early ? L.temple(T, 0, -8, 11) : L.squinchDomes(T, 0, -8, 10) }); },
};
// 法兰克：蓝灰石板陡顶、双塔大教堂、圆塔锥顶、河中岛；500 年以前是高卢堡寨与罗马城
const FRANKS = {
    era: 500, soil: [172, 154, 124], road: [192, 174, 142], pave: [184, 172, 148], hill: [104, 122, 66], wall: { t: 2.8, h: 5.4, c: [200, 192, 172], fc: [172, 162, 142], c2: [178, 166, 142] }, tower: { every: 13, s: 4.8, h: 6.8, c: [202, 194, 174], fc: [170, 160, 140], shape: 'round', roof: 'cone', rc: SLATE, rk: .95 }, gate: { w: 6.4, d: 5, h: 6.4, c: [202, 194, 174], fc: [170, 160, 140], kind: 'twin', ts: 5, troof: 'cone', roof: SLATE, rk: .95 },
    house: H('gable', 6, 4.6, [[SLATE, 5], [[112, 120, 126], 3], [[150, 96, 72], 2]], [214, 200, 170], 2.6, 2.2, FACE.timber), hut: H('gable', 6.6, 4.8, [[[164, 134, 80], 6], [[148, 120, 72], 3]], [176, 146, 102], 1.7, 2.2), trees: [24, [82, 110, 50]],
    old(T, c, rx, ry, k) { std(T, c, { loop: blob(rx, ry, 14, .1, T.rnd), gates: [S, E, W], wall: { t: 4, h: 4.6, c: [152, 128, 92], fc: [150, 132, 104], c2: [118, 122, 66], f: FACE.timber, top: 'walk' }, tower: { every: 22, s: 4.6, h: 6.4, c: [138, 108, 72], f: FACE.timber }, gate: { w: 7, d: 5, h: 5.4, c: [142, 112, 76], fc: [130, 100, 66], roof: [156, 126, 78], kind: 'gable' }, house: c.hut, street: T => T.organic([0, 3], [S, E, W, N, 2.4], 6, .85), marks: T => { T.disc(2, 2 * k, 5 * k, [198, 176, 138]); L.temple(T, 0, -13 * k, 13 * k, 0, { roof: [176, 100, 70], c: [214, 200, 172] }); if (T.v % 2) L.theatre(T, 22 * k, 10 * k, 8 * k, PI); else L.hall(T, -20 * k, 8 * k, 13 * k, { roof: [150, 122, 74], wall: [150, 116, 78], rh: 4 }); } }); },
    big(T, c) { if (T.early) return c.old(T, c, 52, 46, 1.2); std(T, c, { loop: blob(53, 47, 20, .06, T.rnd), gates: [S, N, E, N + .7, S - .7, W + .5], moat: [2, 2.4], street: T => { T.radial(9, S, [16, 30, 43], .85, 10); }, under: T => { T.F.ground((x, y) => { const c0 = 3 * Math.sin(x / 15), d = Math.abs(y - c0), isl = Math.hypot(x / 15, (y - c0) / 4.6) < 1, w = 4 + 5 * Math.exp(-((x / 15) ** 2)); if (d > w || isl) return null; const k = .96 * (1 - Math.max(0, Math.min(1, (T.sd(x, y) - 1) / 13))); return d > w - .7 ? [170, 160, 138, k] : [66, 106, 112, k]; }); T.no = (x, y) => { const c0 = 3 * Math.sin(x / 15), d = Math.abs(y - c0); return d < 5 + 5 * Math.exp(-((x / 15) ** 2)); }; }, marks: T => { L.cathedral(T, 1, 0, 20, { spire: 4 }); for (const x of [-26, -9, 11, 28]) T.wallSeg([x, 3 * Math.sin(x / 15) - 9], [x, 3 * Math.sin(x / 15) + 9], { t: 1.4, h: 1.6, c: [206, 196, 172], top: 'walk', f: FACE.arcade }); L.castle(T, -32, -20, 14, { c: [206, 198, 178], roof: SLATE, wings: true, keep: false }); L.keepRound(T, 26, -24, 8); L.church(T, 20, 26, 13, { roof: SLATE }); L.church(T, -20, 26, 12, { roof: SLATE }); } }); },
    mid(T, c) {
        if(T.early)return c.old(T,c,47,41,1);
        const coast=T.v===1, slate=[76,92,112], ash=[194,184,161];
        T.organic([0,-3],[N,E,W,S,.76,2.52,-.71,-2.37],8,.92);
        if(coast){
            const loop=[[-44,-11],[-25,-34],[6,-39],[31,-25],[44,-5],[39,17],[17,24],[-12,33],[-36,24]];
            ramparts(T,loop,[[-6,-37],[43,2],[-42,2],[6,27]],{color:ash,earth:c.soil,h:4.72,round:true,tile:slate,dry:false,
                edge:(x,y)=>y<14,cover:.87,exits:0});
            basin(T,[[-54,11],[-35,24],[-12,33],[17,24],[39,17],[53,-7],[60,37],[8,64],[-53,51]],[58,107,117],24);
            L.castle(T,-19,9,17.37,{c:marble,rot:.27,wings:true,roof:slate,troof:'cone',rc:slate});
            L.cathedral(T,3,-14,24.66,{c:marble,roof:slate,rot:-.27,spire:8.2,tipk:6.32});
            terrace(T,13,5,16.07,12.11,-.26,.41,c.pave,2);
            L.marketSquare(T,13,5,8.17,6,-.26,c.pave);
            L.clothHall(T,14,14,19.68,4.73,-.28,{roof:[160,73,54]});
            cloister(T,-19,-14,13.88,12.09,.19,{tile:slate,depth:2.77});
            for(const [x,y,a] of [[-3,31,.28],[9,27,.28],[24,22,.28]])L.jetty(T,[x,y],[x+a*9,y+8.54],1.94);
            for(const [x,y,a] of [[-17,40,.36],[5,36,1.28],[18,31,-.31],[34,25,-.36]])L.boat(T,x,y,8.52,a,{sail:marble});
        } else {
            // 环城墙在河口断开，两座桥穿过中洲，南北岸的街区各有主楼。
            const island=[[-25,6],[-13,2],[1,-1],[17,0],[24,4],[11,9],[-4,11],[-18,10]];
            ramparts(T,blob(47,43,17,.09,T.rnd),[[-9,-39],[44,-7],[10,41],[-43,-7]],
                {color:ash,earth:c.soil,moat:1.88,h:4.57,round:true,tile:slate,dry:false,spacing:12.75,cover:.82,
                 edge:(x,y)=>y< -12&&Math.abs(x)>20||x< -32&&y>19,skip:(x,y)=>Math.abs(y-6+x*.09)<5.63});
            channel(T,[[-59,11],[-32,9],[-15,-2],[4,-5],[20,-3],[31,3],[58,.5]],3.18);
            channel(T,[[-59,11],[-32,9],[-16,14],[-4,15],[15,12],[31,3],[58,.5]],3.16);
            T.F.ground((x,y)=>inPoly(x,y,island)?[196,178,137,.94]:null,0,6,25,10);
            T.reserve(.5,5.7,22.74,6.27,-.09);
            for(const [x,y] of [[-11,-2.6],[-11,14.3],[13,-3.5],[13,12.4]])bridge(T,x,y,10.76,3.44,1.48);
            L.cathedral(T,2,5,16.54,{c:marble,roof:slate,tipk:0,spire:5.22,rot:-.09});
            L.keepSquare(T,-15,6.7,5.61,{c:marble,h:6.63,troof:'cone',rc:slate});
            L.castle(T,-20,-14,13.65,{wings:true,c:marble,roof:slate,troof:'cone',rc:slate,rot:-.14});
            terrace(T,4,-18,15.89,10.39,0,.42,c.pave,2);
            L.marketSquare(T,4,-18,8,5,0,c.pave);
            L.clothHall(T,4,-26,17,4,0,{c:marble,roof:[143,78,55]});
            L.church(T,-3,26,15.1,{c:marble,roof:slate,rot:-.1});
        }
        districts(T,{...c.house,w:5.23,d:3.79,h0:2.96},{fill:66,rows:2,gap:.57,skip:.04,inset:2.67,trees:38});
    },
    small(T, c) { if (T.early) return c.old(T, c, 37, 32, .8); const q = T.v % 2 ? -1 : 1; std(T, c, { loop: blob(37, 33, 14, .09, T.rnd), gates: T.v % 2 ? [S, N, E] : [S, E, W], moat: T.v % 3 === 0 ? [2, 2] : null, street: T => T.radial(6, S, [15, 26], .8, 7), marks: T => { L.cathedral(T, -1, -9, 18, { spire: T.v % 2 ? 4 : 0, butt: T.v % 3 !== 1 }); if (T.v % 2) L.castle(T, 21 * q, 10, 11, { c: [206, 198, 178], roof: SLATE }); else L.marketSquare(T, 3, 8, 6, 4); } }); },
    camp(T, c) { if (T.early) return c.old(T, c, 28, 24, .55); std(T, c, { loop: blob(27, 23, 10, .1, T.rnd), gates: [S], wall: stake, tower: null, gate: stakeGate, street: T => T.organic([0, 3], [S, E, W], 3, .75), marks: T => { L.castle(T, 2, -7, 15, { c: [206, 198, 178], roof: SLATE, moat: true }); } }); },
    pass: { trees: 30, marks: (T, at) => T.early ? 0 : L.keepRound(T, ...at(8, 0), 7) },
};
// 不列颠：土墩—外院城堡、方石塔、木骨架屋、中塔教堂；1066 年以前是土垒圆屋与罗马营城
const BRITONS = {
    era: 1066, soil: [158, 144, 106], road: [182, 166, 126], hill: [96, 122, 64], wall: { t: 2.6, h: 5, c: [186, 180, 164], fc: [156, 150, 134], c2: [166, 158, 138] }, tower: { every: 15, s: 4.6, h: 6.4, c: [188, 182, 166], fc: [154, 148, 132], shape: 'round' }, gate: { w: 6.4, d: 5, h: 6.8, c: [188, 182, 166], fc: [154, 148, 132], kind: 'twin', ts: 4.8 }, house: H('gable', 6.4, 4.6, [[[132, 88, 68], 4], [[152, 122, 76], 4], [[112, 102, 94], 2]], [230, 218, 190], 2.3, 2.0, FACE.timber), hut: H('gable', 7, 4.6, [[[158, 130, 80], 1]], [160, 130, 90], 1.5, 2.2), round: H('round', 5.6, 5.6, [[[162, 134, 82], 1]], [170, 140, 100], 2, 1.6), trees: [26, [74, 106, 48]],
    big(T, c) { if (T.early) return c.fort(T, c, 1.35); std(T, c, { loop: [[-54, -26], [-26, -40], [16, -40], [46, -28], [56, 2], [54, 14], [-56, 14]], gates: [W, N - .5, N + .4, N + 1.1, S], street: T => { T.path([[-60, -2], [-20, -6], [20, -6], [60, -2]], 1.4); T.path([[-60, 8], [0, 7], [60, 8]], 1); T.grid([-40, -24, -8, 8, 24, 40], [], .75); T.street([-40, 32], [40, 32], 1); }, under: T => { T.F.ground((x, y) => { const c0 = 19 + 1.5 * Math.sin(x / 18), d = Math.abs(y - c0); return Math.abs(x) > 74 ? null : d > 5.4 ? null : d > 4.8 ? [168, 156, 126, .9] : [82, 108, 104, .96 * (1 - Math.max(0, (Math.abs(x) - 58) / 16))]; }); }, marks: T => { L.keepSquare(T, 44, 3, 9, { c: [226, 220, 204], h: 8, troof: 'dome', rc: [112, 122, 128] }); T.walls({ wall: { ...c.wall, t: 1.6, h: 4 } }, box(36, -5, 52, 11), []); L.cathedral(T, -14, -14, 24, { roof: [132, 138, 136], mid: 9, spire: 8, c: [214, 206, 184], tw: false }); L.cathedral(T, -48, 5, 12, { roof: [132, 138, 136] }); T.wallSeg([12, 11], [12, 29], { t: 2.4, h: 2.4, c: [196, 186, 162], top: 'walk', f: FACE.arcade }); for (let i = 0; i < 5; i++) T.roof(12, 13.4 + i * 3.4, 2.6, 2.4, 0, 4, 1.4, [132, 88, 68], 'gable', { c: [230, 218, 190], p: FACE.timber }); const lp = T.loop; T.loop = blob(46, 9, 9, .1, T.rnd).map(([x, y]) => [x * .8, y + 34]); T.fill(c.house, { rows: 2, inset: .5 }); T.loop = lp; } }); },
    fort(T, c, k) { std(T, c, { loop: oval(28 * k, 24 * k), gates: [E, W], wall: bank, tower: null, gate: stakeGate, street: T => T.street([-50, 0], [50, 0], 1.1), fill: null, marks: T => { const o = oval(28 * k + 6, 24 * k + 6); T.walls({ wall: { ...bank, t: 3.4, h: 2.6 } }, o, [E, W].map(a => T.gateAt(a, o))); T.reserve(0, 0, 8 * k, 6 * k); T.disc(0, 0, 5 * k, [190, 168, 126]); L.hall(T, 0, -8 * k, 12 * k, { roof: [158, 130, 80], wall: [150, 118, 80], rh: 3.6 }); T.scatter(c.round, 26 * k | 0, { inset: 4, pad: .8 }); } }); },
    small(T, c) { if (T.early) return c.fort(T, c, 1); const q = T.v % 2 ? -1 : 1; std(T, c, { loop: blob(37, 32, 13, .1, T.rnd), gates: [S, N, E, W], street: T => { T.path([[-50, 3], [0, 5], [50, 2]], 1.3); T.path([[0, -50], [2, 5], [-2, 50]], 1.2); T.organic([0, 5], [.7, 2.4], 3, .75); }, marks: T => { T.v % 3 ? L.motte(T, 19 * q, -13, 9, { sq: T.v % 2 }) : L.keepSquare(T, 19 * q, -12, 12, { c: [206, 200, 184], h: 9 }); L.cathedral(T, -14 * q, -11, 17, { roof: [132, 138, 136], mid: 9, tw: false, butt: false }); L.marketSquare(T, -2 * q, 10, 5, 3.6); } }); },
    mid(T, c) {
        if(T.early)return c.fort(T,c,1.23);
        // 旧伦敦桥上两列屋舍，东南角白塔。保留旧圣保罗的方形中塔。
        const loop=[[-46,-3],[-37,-24],[-13,-35],[9,-33],[30,-26],[43,-10],[44,12],[34,19],[12,17],[-10,20],[-35,27],[-44,16]];
        T.grid([-31,-18,-5,9,21,34],[-21,-9,4,15],1,-.1);
        T.street([-42,6],[42,-4],1.64);
        ramparts(T,loop,[[-43,-10],[4,-34],[39,-15],[8,18]],{color:c.wall.c,earth:c.soil,h:4.31,dry:false,round:true,
            edge:(x,y)=>y<11,exits:0,skip:(x,y)=>y>14&&x> -35&&x<26});
        basin(T,[[-52,20],[-35,27],[-10,20],[12,17],[34,19],[49,14],[63,28],[33,36],[10,35],[-9,39],[-43,47],[-58,40]],[56,101,112],29);
        L.cathedral(T,-15,-8,22.61,{roof:lead,c:marble,tw:true,tipk:0,mid:9.28,rot:-.1});
        L.church(T,-25,11,12.26,{roof:[95,91,78],rot:-.2});
        L.marketSquare(T,6,-5,6.49,5.64,-.1,c.road);
        L.clothHall(T,6,-13,15.88,4.28,-.1,{roof:[157,76,56]});
        T.reserve(29,6,11.82,10.76);
        T.walls({wall:{c:STONE,t:1.9,h:3.65},tower:{c:STONE,shape:'round',s:3.52,every:8.5,corner:true,h:5.42}},shift(rect(10.15,9.06,2.2),29,6),[]);
        L.keepSquare(T,29,6,11.45,{c:[225,220,197],h:8.97,shape:'round',troof:'cone',rc:lead,rk:.73});
        bridge(T,9,27,22.65,8.79,1.51,{rise:.83});
        for(const s of [-1,1])for(const y of [21.8,26.4,31.2,35]){
            const x=9+s*3.08+(y-27)*.06;
            T.roof(x,y,3.77,2.76,1.51,3.8+hash(x,y)*1.47,1.36,s>0?[143,70,48]:lead,'gable',{c:marble,p:FACE.timber});
        }
        for(const [x,y] of [[-23,26],[-16,22],[-8,20],[1,19],[18,17.5]])L.jetty(T,[x,y],[x+1.18,y+5.48],1.28);
        for(const [x,y,r] of [[-26,34,-.26],[-11,30,.11],[-1,26,1.32],[23,25,-.17],[37,25,-.29]])L.boat(T,x,y,7.38,r,{sail:marble});
        T.F.ground((x,y)=>{
            const d=Math.hypot((x-8)/27,(y-41+x*.08)/6)+noise(x/3,y/3,3)*.15;
            if(d>1.25)return null;
            return [160,145,101,Math.min(.98,(1.25-d)*2.63)];
        },8,40,35,12);
        for(const [x,y] of [[-8,40],[-1,40],[4,41],[16,39],[23,38]]){
            T.roof(x,y,5.43,4.21,-.13,3.29+hash(x,y),2.06,x%2?lead:[146,85,61],'gable',{c:marble,p:FACE.timber});
            grove(T,x,y+3,1.64,3,2.64);
        }
        districts(T,{...c.house,w:5.14,d:3.78,h0:3.36,rh:2.03},{fill:69,rows:2,trees:31,inset:2.58,gap:.53,skip:.03});
    },
    camp(T, c) { if (T.early) return c.fort(T, c, .82); std(T, c, { loop: shift(oval(20, 17), 0, 9), gates: [S], wall: stake, tower: null, gate: stakeGate, street: T => T.street([0, -4], [0, 40], 1), marks: T => { L.motte(T, 0, -15, 10); T.scatter(c.hut, 0); L.church(T, 9, 5, 9, { roof: [132, 138, 136], sp: 2 }); }, house: c.hut }); },
    pass: { trees: 24, marks: (T, at) => T.early ? 0 : L.keepSquare(T, ...at(8, 0), 7.5, { c: [206, 200, 184] }) },
};
// 凯尔特：三重圆土堡、圆草屋；1100 年以后石城与圆塔
const CELTS = {
    era: 1100, soil: [146, 134, 94], road: [172, 156, 114], hill: [92, 118, 66], wall: { t: 2.6, h: 5, c: [160, 158, 150], fc: [130, 128, 120], c2: [142, 138, 124] }, tower: { every: 16, s: 5, h: 7, c: [162, 160, 152], fc: [128, 126, 118], shape: 'round' }, gate: { w: 6.4, d: 5, h: 6.4, c: [162, 160, 152], fc: [128, 126, 118], kind: 'twin', ts: 5 }, house: H('round', 6, 6, [[[166, 138, 84], 5], [[146, 118, 72], 3]], [172, 144, 104], 2, 1.8), stone: H('gable', 6.4, 4.6, [[[122, 122, 122], 5], [[156, 128, 78], 4]], [176, 170, 156], 2, 2), trees: [20, [72, 106, 50]],
    fort(T, c, k) { std(T, c, { loop: oval(33 * k, 28 * k), gates: [E, W + .3], wall: { ...bank, c: [146, 132, 100], c2: [104, 124, 62] }, tower: null, gate: stakeGate, street: T => T.street([0, 0], [60, 0], 1.1), fill: null, marks: T => { for (const [d, h] of [[5.6, 2.8], [10.4, 2.2]]) { if (k > 1 && d > 6) continue; const o = oval(33 * k + d, 28 * k + d); T.walls({ wall: { ...bank, t: 3, h } }, o, [T.gateAt(E, o), T.gateAt(W + .3, o)]); } T.house(0, 0, 13 * k, 13 * k, 0, { ...c.house, rh: 3.4 * k }, .6); T.reserve(0, 0, 7.5 * k, 7.5 * k); T.scatter(c.house, 24 * k | 0, { inset: 4, pad: .8 }); } }); },
    mid(T, c) {
        if(T.early){
            // 利菲河南岸，浅滩和支流的深潭。早期都柏林不放后来的石堡。
            const loop=[[-44,1],[-33,-20],[-12,-29],[12,-26],[30,-16],[35,-1],[27,22],[5,35],[-19,31],[-37,17]];
            T.organic([-7,3],[S,W,N,-2.31,.55,-.11],5,.97);
            land(T,loop,{gates:[N-.41,W,S+.37,.52],earth:c.soil,pave:c.road,cover:1.15,verge:6.47,edge:(x,y)=>y> -18&&x<31,exits:0,wild:.23});
            T.walls({wall:{...bank,t:3.71,h:2.57,c2:[107,122,60]},gate:stakeGate});
            channel(T,[[-55,-25],[-27,-30],[-5,-36],[23,-31],[49,-20]],5.53,[57,101,109]);
            channel(T,[[34,41],[37,16],[41,-3],[34,-27]],2.97);
            basin(T,[[31,-11],[41,-16],[47,-8],[47,5],[35,10],[30,4]],[46,88,96],18);
            bridge(T,-13,-34,16.85,2.84,1.33,{wood:true,rise:.41});
            grove(T,-21,-43,2.04,5,4.16);
            grove(T,-9,-44,2.37,4,3.62);
            L.jetty(T,[32,0],[39,0],1.7);
            L.boat(T,41,-5,7.67,-1.09);
            const precinct=shift(oval(14.26,11.68,21),-10,-7);
            T.walls({wall:{...stake,t:1.14,h:2.09}},precinct,[]);
            T.reserve(-10,-7,14.5,12.04);
            T.roof(-11,-9,14.77,7.41,.12,3.56,3.86,[165,128,69],'gable',{c:[148,124,85],p:FACE.log});
            for(const x of [-16,-11,-6])T.tree(x,-1,2.06,[82,111,59]);
            T.house(13,3,11.21,11.21,0,{...c.house,rh:3.48},.6);
            T.reserve(13,3,6.74,6.74);
            L.corral(T,-13,17,6.14);
            districts(T,{...c.house,w:6.31,d:6.31},{fill:31,trees:41,inset:3.28,rows:1,gap:1.31,skip:.15});
        } else {
            const loop=[[-45,-10],[-28,-28],[2,-38],[24,-29],[41,-13],[46,6],[35,22],[11,35],[-16,34],[-42,17]];
            T.path([[-48,9],[-13,2],[8,-1],[45,-6]],1.85);
            T.organic([4,0],[N,S,.64,-.72,2.42,-2.48],6,.88);
            ramparts(T,loop,[[-42,9],[4,-37],[43,-5],[6,35]],{color:c.wall.c,round:true,tile:lead,earth:c.soil,cover:1,dry:false,
            moat:1.82,edge:(x,y)=>y>32&&x<34||x< -38&&y> -5});
            L.citadelTell(T,-21,-7,14.06,{c:[145,140,119]});
            L.keepSquare(T,-22,-9,9.21,{c:[179,177,155],h:10.72,rot:-.31});
            L.cathedral(T,9,-11,19.5,{c:STONE,roof:lead,tw:false,mid:9.85,rot:-.13});
            L.marketSquare(T,4,7,8.68,4.55,-.17);
            L.clothHall(T,5,14,20,4.12,-.16,{c:marble,roof:[127,78,59]});
            L.church(T,-13,17,12.31,{roof:lead,rot:-.21});
            for(const [x,y] of [[24,3],[19,16],[28,-6]])L.towerHouse(T,x,y,3.8,7.11,STONE,lead);
            districts(T,{...c.stone,w:5.49,d:4.01,h0:3.45},{fill:65,trees:46,rows:2,inset:2.77,gap:.59});
        }
    },
    big(T, c) { c.mid(T, c); }, small(T, c) { T.early ? c.fort(T, c, .98) : c.town(T, c, 36, 31, .8); },
    town(T, c, rx, ry, k) { std(T, c, { loop: blob(rx, ry, 12, .12, T.rnd), gates: [S, E, W], house: c.stone, street: T => T.organic([0, 5], [S, E, W, N], 5, .85), marks: T => { L.castle(T, -16 * k, -14 * k, 17 * k, { c: [168, 166, 158], troof: null, kshape: 'round', kroof: 'cone', roof: [110, 112, 112] }); T.tower(14 * k, -12 * k, 3.4, 13, { c: [186, 182, 170], shape: 'round', roof: 'cone', rc: [140, 138, 130], rk: 1.1 }); T.reserve(14 * k, -12 * k, 2.4, 2.4); L.church(T, 22 * k, -7 * k, 11 * k, { roof: [122, 122, 122], c: [186, 182, 170] }); } }); },
    camp(T, c) { T.early || T.v % 2 ? c.fort(T, c, .72) : std(T, c, { loop: blob(25, 21, 10, .12, T.rnd), gates: [S], house: c.stone, street: T => T.organic([0, 3], [S, E, W], 3, .75), marks: T => L.keepSquare(T, 0, -7, 11, { c: [168, 166, 158], h: 8.4, troof: 'cone', shape: 'round', rc: [110, 112, 112] }) }); },
    pass: { trees: 20 },
};
// 日耳曼：陡红屋顶、木骨架、集市广场、方形骑士堡；大一些的城有半环运河；800 年以前是木栅长屋村
const GERMANIC = {
    era: 800, soil: [170, 150, 116], road: [194, 174, 138], pave: [186, 170, 142], hill: [88, 114, 60], wall: { t: 2.8, h: 5.2, c: [178, 122, 96], fc: [152, 92, 70], c2: [166, 126, 98] }, tower: { every: 14, s: 4.6, h: 7, c: [180, 124, 98], fc: [150, 90, 68], roof: 'hip', rc: [150, 72, 52], rk: 1 }, gate: { w: 7, d: 5, h: 7, c: [180, 124, 98], fc: [150, 90, 68], roof: [150, 72, 52], kind: 'gable', rh: 3.4 }, house: H('gable', 6, 4.8, [[[176, 82, 58], 6], [[158, 76, 56], 3], [[128, 84, 66], 2]], [232, 220, 192], 2.5, 2.7, FACE.timber), long: H('long', 9.4, 4.8, [[[150, 122, 74], 5], [[130, 108, 68], 3]], [140, 110, 74], 1.7, 2.2), trees: [26, [70, 104, 46]],
    old(T, c, k) { std(T, c, { loop: blob(32 * k, 28 * k, 14, .08, T.rnd), gates: [S, N + .4], wall: stake, tower: null, gate: stakeGate, inner: .8, street: T => T.path([[-40 * k, 8], [0, 3], [40 * k, -6]], 1), fill: null, marks: T => { T.disc(0, 0, 5 * k, [184, 160, 118]); T.scatter(c.long, 18 * k | 0, { inset: 3, pad: 1.6, rot: .15 }); for (let i = 0; i < 2; i++) plot(T, 40 * k + 4, -8 + i * 11, 9, 8, .2, [140, 140, 70]); L.kurgan(T, -40 * k, 14, 3.4); }, trees: [34, [70, 104, 46]] }); },
    big(T, c) { if (T.early) return c.old(T, c, 1.4); std(T, c, { loop: blob(53, 48, 22, .05, T.rnd), gates: [S, N, E, W, S + .8, N - .8], moat: [2, 3], street: T => T.radial(10, S, [18, 31, 43], .85, 12), marks: T => { L.cathedral(T, 4, -13, 27, { roof: [116, 150, 128], c: [186, 172, 148], spire: 6, tipk: 7 }); L.marketSquare(T, 3, 7, 9, 6); L.clothHall(T, -14, 6, 5, 12, 0, { roof: [150, 72, 52] }); L.castle(T, -30, -20, 14, { c: [196, 180, 152], roof: [168, 80, 58], wings: true }); L.church(T, 26, 22, 13, { roof: [168, 80, 58], tip: [116, 150, 128], sp: 5 }); L.church(T, -24, 26, 12, { roof: [168, 80, 58], tip: [116, 150, 128], sp: 5 }); } }); },
    mid(T, c) {
        if(T.early)return c.old(T,c,1.25);
        const copper=[64,111,99], brick=[166,90,59];
        if(T.v===1){
            // 阿姆斯特丹环城运河。市街与运河都顺内港向南展开。https://whc.unesco.org/en/list/1349/
            const loop=[[-42,-26],[-20,-30],[1,-26],[23,-30],[41,-26],[46,-7],[42,14],[28,31],[8,40],[-16,39],[-35,26],[-46,4]];
            for(const a of [.21,.76,1.53,2.32,2.95])T.street([0,-10],[58*Math.cos(a),-10+58*Math.sin(a)],1.15);
            T.street([-5,-30],[4,38],1.12);
            land(T,loop,{earth:c.soil,pave:c.pave,exits:0,gates:[E,W,S],moat:3.41,edge:(x,y)=>y>17||x< -36&&y> -12,cover:.82,verge:8.6});
            T.walls({wall:{...c.wall,h:2.94,t:2.1},tower:{c:brick,h:4.57,s:4.61,shape:'round',every:13},
                gate:{...c.gate,c:brick},skip:(x,y)=>y< -20});
            for(const r of [22,34]){
                const arc=Array.from({length:17},(_,i)=>[r*Math.cos(i*PI/16),-10+r*Math.sin(i*PI/16)]);
                channel(T,[[r,-35],...arc,[-r,-35]],2.08);
                for(const a of [.19,.78,1.54,2.36,2.95])bridge(T,r*Math.cos(a),-10+r*Math.sin(a),6.58,2.69,a);
                for(const s of [-1,1])bridge(T,r*s,-18,6.54,2.55,0,{wood:true});
            }
            channel(T,[[-5,-34],[-4,-22],[-2,-9],[0,1]],1.49);
            basin(T,[[-57,-46],[-54,-19],[-42,-26],[-20,-30],[1,-26],[23,-30],[41,-26],[57,-16],[58,-50]],[55,104,121],25);
            L.marketSquare(T,-.5,1,6.02,4.1,.01,c.pave);
            L.belfry(T,9,-11,7.07,{c:marble,tip:copper,roof:lead});
            L.church(T,-12,-10,13.31,{roof:lead,rot:S});
            for(const x of [-28,-16,-10,7,16,28])L.jetty(T,[x,-28],[x+1,-35.47],1.24);
            for(const x of [-32,-23,-6,12,23,35])L.boat(T,x,-37+hash(x,7)*4,6.53+hash(x,2)*1.61,.84+hash(x,6)*.86,{sail:marble});
            for(const [x,y] of [[-49,0],[48,0],[0,44]])bridge(T,x,y,10.52,3.58,x?0:S);
            districts(T,{...c.house,w:5.76,d:3.25,h0:3.94,rh:1.84},{rows:3,inset:2.09,gap:.39,skip:.02,fill:93,trees:37});
        } else {
            const loop=[[-44,-17],[-35,-22],[-29,-33],[-10,-35],[-3,-42],[14,-35],[32,-33],[37,-19],[46,-11],[41,5],[45,14],
                [31,24],[26,34],[8,34],[-4,41],[-17,35],[-33,31],[-36,19],[-47,9],[-42,-3]];
            T.organic([1,2],[S,N,E,W,-.85,-2.39,.57,2.59],8,.97);
            ramparts(T,loop,[[-3,40],[43,2],[1,-37],[-43,4]],{earth:c.soil,color:[162,119,92],h:3.8,cover:.82,dry:false,moat:2.21,spacing:16.32,
                edge:(x,y)=>y< -10&&x< -15||Math.abs(x)>49&&Math.abs(y)<9||y>39&&x>7});
            L.castle(T,-19,-12,15.3,{c:lime,wings:true,rot:-.24,roof:terracotta,troof:'cone',rc:lead});
            L.cathedral(T,8,-11,22.83,{roof:[77,93,102],rot:.18,tw:false,spire:10.28,tip:copper,c:marble});
            L.marketSquare(T,1,7,9.71,6.44,0,c.pave);
            L.clothHall(T,0,17,19.83,5.13,-.03,{c:marble,roof:terracotta});
            L.belfry(T,21,10,5.67,{tip:copper,roof:terracotta});
            L.church(T,-20,12,12.91,{roof:[153,75,49],rot:-.14});
            districts(T,{...c.house,w:5.4,d:3.94,h0:3.35},{rows:2,trees:42,fill:69,gap:.58,skip:.03});
        }
    },
    small(T, c) { if (T.early) return c.old(T, c, 1); const q = T.v % 2 ? -1 : 1; std(T, c, { loop: T.v % 3 === 1 ? oval(37, 31, 26) : blob(37, 33, 14, .08, T.rnd), gates: T.v % 2 ? [S, N, E] : [S, E, W], moat: T.v % 2 ? [2, 2.2] : null, street: T => T.radial(7, S, [16, 26], .8, 9), marks: T => { L.marketSquare(T, 1, 3, 7, 5); L.church(T, -2, -8, 15, { roof: [168, 80, 58], tip: [116, 150, 128], sp: 6, th: 8 }); if (T.v % 2) L.castle(T, 21 * q, -13, 12, { c: [178, 106, 82], roof: [160, 76, 56], wings: true, shape: 'square' }); else L.clothHall(T, 13, 4, 8, 4, PI / 2, { roof: [150, 72, 52] }); } }); },
    camp(T, c) { if (T.early) return c.old(T, c, .85); std(T, c, { loop: rect(20, 19), gates: [S], moat: [2, 2.4], tower: { ...c.tower, corner: true, every: 0 }, street: T => T.grid([0], [9], .9), marks: T => L.castle(T, 0, -4, 17, { c: [178, 106, 82], roof: [160, 76, 56], wings: true, shape: 'square', keep: false }) }); },
};
// 萨克森：两河夹着的椭圆岛城、双尖塔砖教堂绿铜顶、大长厅；早期是环形土垒
const SAXONS = {
    era: 1150, soil: [160, 138, 106], road: [186, 164, 128], pave: [176, 156, 128], hill: [90, 116, 58], wall: { t: 2.6, h: 5, c: [166, 92, 70], fc: [142, 72, 54], c2: [152, 100, 78] }, tower: { every: 15, s: 4.8, h: 7, c: [168, 94, 72], fc: [140, 70, 52], shape: 'round', roof: 'cone', rc: [104, 146, 124], rk: 1.1 }, gate: { w: 6, d: 5, h: 7.4, c: [168, 94, 72], fc: [140, 70, 52], kind: 'twin', ts: 5.4, troof: 'cone', roof: [96, 104, 108], rk: 1.5 }, house: H('gable', 7.2, 4.4, [[[170, 86, 62], 5], [[150, 78, 58], 3], [[190, 112, 80], 2]], [214, 160, 124], 2.7, 2.6), long: H('long', 10, 5.4, [[[146, 120, 74], 1]], [140, 110, 74], 1.8, 2.6), trees: [22, [70, 104, 48]],
    ringfort(T, c, k) { std(T, c, { loop: ring(27 * k, 25 * k, 30), gates: [S, N], moat: [2.4, 2.4], wall: { ...bank, t: 5.4, h: 4.4 }, tower: null, gate: stakeGate, street: T => T.radial(2, S, [15 * k], .9), fill: null, marks: T => { for (let i = 0; i < 9 * k; i++) { const a = i / (9 * k) * TAU + .3, x = Math.cos(a) * 15 * k, y = Math.sin(a) * 14 * k; if (Math.abs(x) > 5) T.house(x, y, 9, 4.8, a + PI / 2, c.long, .5); } L.hall(T, 0, 0, 12, { roof: [146, 120, 74], wall: [140, 110, 74], rh: 4 }); }, trees: [26, [70, 104, 48]] }); },
    mid(T, c) {
        if(T.early)return c.ringfort(T,c,1.4);
        // 汉堡。北部水面经运河入港，仓屋把窄山墙朝向河岸。
        const brick=[151,83,58], copper=[61,118,110], water=[58,107,116];
        const loop=[[-42,-14],[-25,-33],[-7,-37],[16,-35],[35,-24],[45,-3],[34,21],[13,27],[-3,35],[-28,25],[-43,10]];
        T.grid([-32,-17,0,14,29],[-21,-6,7,20],.89,.11);
        ramparts(T,loop,[[43,2],[-36,-21],[29,-27],[-38,12]],{earth:c.soil,color:brick,h:3.47,moat:2.08,dry:false,
            cover:.84,exits:0,edge:(x,y)=>y<14&&(Math.abs(x)>15||y> -25),skip:(x,y)=>(Math.abs(x)<12&&y< -31)||y>19});
        channel(T,[[-1,-28],[-5,2],[-4,15],[6,36]],2.45,water);
        channel(T,[[12,-3],[11,10],[20,35]],2.08,water);
        channel(T,[[-21,-4],[-18,11],[-10,31]],2.21,water);
        basin(T,[[-15,-48],[14,-52],[13,-33],[8,-20],[0,-14],[-9,-18],[-14,-34]],water,23);
        basin(T,[[-54,6],[-31,19],[2,28],[29,20],[48,2],[56,24],[5,56],[-31,45]],water,25);
        for(const [x,y] of [[-4,-8],[-4,6],[0,21],[12,5],[15,16],[-18,10]])bridge(T,x,y,8.33,3.02,-.16);
        L.cathedral(T,-22,-13,17.53,{roof:copper,c:brick,tw:false,spire:8.86,rot:.18});
        L.church(T,21,-14,15.04,{roof:copper,c:[177,92,66],rot:.17});
        L.belfry(T,4,-6,4.85,{c:marble,roof:lead,tip:copper});
        L.marketSquare(T,4,3,4.08,4.11,.1);
        for(const [x,y,a] of [[-29,10,-.19],[-24,12,-.19],[-11,14,-.17],[5,15,-.21],[24,12,.29],[29,10,.3]]){
            T.reserve(x,y,2.36,5.75,a);
            T.roof(x,y,10.37,3.94,S+a,4.43+hash(x,y)*1.26,2.31,hash(x,y,5)>.54?lead:brick,'gable',{c:lime,p:FACE.timber});
        }
        for(const [x,y,a] of [[-28,24,.24],[-17,27,.45],[-1,33,.16],[13,30,-.17],[29,26,-.31],[38,19,-.61]])L.boat(T,x,y,8.14,a,{sail:marble});
        districts(T,{...c.house,w:5.24,d:3.68,h0:3.42},{fill:58,trees:30,inset:2.64,gap:.49,rows:2});
    },
    big(T, c) { c.mid(T, c); }, small(T, c) { T.early ? c.ringfort(T, c, 1.15) : c.isle(T, c, 28, 36, .8); },
    isle(T, c, rx, ry, k) { std(T, c, { loop: turn(oval(rx, ry, 30), .12), gates: [S, N, E + .3, W - .3], moat: [2, 6, [72, 106, 106]], street: T => { T.street([-7 * k, -60], [-3 * k, 60], 1.1); T.street([8 * k, -60], [12 * k, 60], 1.1); for (let y = -ry + 10; y < ry; y += 12 * k) T.street([-60, y], [60, y + 4], .7); }, marks: T => { L.cathedral(T, 2, -7 * k, 19 * k, { roof: [150, 72, 54], c: [172, 98, 74], tip: [108, 156, 130], tipk: 9, butt: false }); L.marketSquare(T, 2, 5 * k, 6 * k, 4 * k); L.church(T, -8 * k, 24 * k, 11 * k, { roof: [150, 72, 54], c: [172, 98, 74], tip: [108, 156, 130], sp: 8 }); L.church(T, 9 * k, -28 * k, 11 * k, { roof: [150, 72, 54], c: [172, 98, 74], tip: [108, 156, 130], sp: 8 }); for (const y of [-18, -4, 12]) L.boat(T, -(rx + 5) + y * .1, y * k, 6, PI / 2, { sail: [226, 214, 188] }); } }); },
    camp(T, c) { c.ringfort(T, c, .88); },
};
// 维京：半圆土垒贴着水、草皮长屋、船形石阵、码头长船
const longh = H('long', 10.4, 4.8, [[[118, 126, 66], 5], [[134, 118, 72], 4]], [120, 92, 62], 1.6, 2.3);
const VIKINGS = {
    era: 1050, soil: [148, 130, 92], road: [176, 156, 114], hill: [92, 112, 66], wall: { ...bank, c: [138, 114, 76] }, tower: null, gate: stakeGate, house: longh, trees: [22, [54, 82, 48], 'pine', { r: 1.5 }],
    town(T, c, r, k, o = {}) { const a = [W, S, E, N][T.v % 4], P = turn([...Array.from({ length: 16 }, (_, i) => { const q = -PI / 2 + PI * i / 15; return [Math.cos(q) * r * 1.1 - r * .35, Math.sin(q) * r * .96]; })], a); std(T, c, { loop: P, gates: [a, a + .8, a - .8], wall: null, exits: false, street: T => { for (const u of [-.18, .12, .42]) T.path(turn([[u * r, -r], [u * r * 1.4, 0], [u * r, r]], a), .85); T.path(turn([[-r * .3, 0], [r * 1.3, 0]], a), 1.1); }, under: T => { const w = turn([[-r * .36, -r * 1.0], [-r * .95, -r * .8], [-r * 1.05, 0], [-r * .95, r * .8], [-r * .36, r * 1.0]], a); T.water(w, [70, 106, 114], .9); }, marks: T => { const n = P.length; for (let i = 0; i < n - 1; i++) T.wallSeg(P[i], P[i + 1], c.wall); T.gatehouse(T.gates[0], c.gate); for (const v of [-.45, 0, .45]) { const p = turn([[-r * .30, v * r], [-r * .72, v * r]], a); L.jetty(T, p[0], p[1]); const b = turn([[-r * .60, v * r + 3]], a)[0]; L.boat(T, ...b, 9 * k, a, { k: .22, sail: [186, 62, 48] }); } T.house(...turn([[r * .28, 0]], a)[0], 15 * k, 6.4 * k, a + PI / 2, longh, .9); T.reserve(...turn([[r * .28, 0]], a)[0], 4 * k, 8 * k, a); if (!T.early) L.church(T, ...turn([[r * .48, r * .34]], a)[0], 11 * k, { roof: [96, 78, 62], c: [120, 88, 62], sp: 5 }); else L.pole(T, ...turn([[r * .5, r * .3]], a)[0], 6); L.shipSetting(T, ...turn([[r * 1.06, -r * .55]], a)[0], 13 * k, a + .4); L.kurgan(T, ...turn([[r * 1.06, r * .55]], a)[0], 4 * k, {}); }, fill: { rows: 1, more: 6 } }); },
    mid(T, c) {
        // 斯德哥尔摩的桥间岛。两端设木桥，长屋沿着东岸的泊位排布。
        const loop=[[-38,-9],[-32,-23],[-5,-36],[18,-31],[32,-17],[38,2],[29,23],[12,35],[-12,32],[-32,17]];
        T.path([[-5,-40],[-2,-14],[5,10],[7,39]],1.71);
        T.street([-36,-6],[39,2],1.46);
        for(const x of [-23,-12,13,24])T.street([x-4,-31],[x+4,32],.9);
        land(T,loop,{earth:[150,130,90],pave:c.road,gates:[-1.72,1.37,.04,W+.12],cover:0,exits:0});
        T.walls({wall:{...bank,t:3.42,h:2.92},gate:stakeGate,skip:(x,y)=>x>26&&y<17});
        T.F.ground((x,y)=>{
            const d=T.sd(x,y);
            if(d<0||d>23)return null;
            const k=.89+.23*noise(x*.42,y*3,8)+.04*Math.sin(x*.5+y*5);
            return [55*k,104*k,116*k,Math.min(.99,Math.max(0,(22-d-5*noise(x/5,y/4,22))*.09))];
        });
        for(const [x,y] of [[-7,-42],[8,40]]){
            const bankY=y*1.24;
            T.F.ground((X,Y)=>{
                const d=Math.hypot((X-x)/16.54,(Y-bankY)/6.7)+.24*noise(X/4,Y/3,14);
                return d<1.2?[138,136,85,Math.min(.99,(1.2-d)*2.93)]:null;
            },x,bankY,23,10);
            bridge(T,x,y,18.74,3.64,1.39,{wood:true,rise:.56});
            grove(T,x-7,y*1.23,2.68,5,4.41);
            grove(T,x+6,y*1.24,2.31,5,4.55);
        }
        for(const [x,y,a] of [[33,-14,.54],[36,-6,.06],[36,3,-.2],[32,13,-.34]])L.jetty(T,[x,y],[x+9.51,y+a*4],1.97);
        for(const [x,y,a] of [[40,-19,.89],[43,-10,.21],[46,-2,.04],[42,8,-.21],[36,18,-.71],[-44,1,1.23]])L.boat(T,x,y,9.23,a,{sail:[195,125,76],k:.24});
        T.plaza(-10,-7,14.23,9.76,-.09,[183,151,102]);
        T.house(-10,-9,23.92,8.54,-.09,{...longh,rh:4.17,h0:3.65,roof:[[[146,94,61],4]]},.21);
        T.roof(-11,1,13.53,3.7,-.17,2.32,1.6,[160,126,77],'gable',{c:WOOD,p:FACE.log});
        L.marketSquare(T,12,1,6.1,5.65,.14,c.road);
        for(const [x,y,a] of [[-17,14,.11],[11,-16,-.21],[11,19,.09],[23,-9,.27]]){
            T.reserve(x,y,7.63,3.81,a);
            T.house(x,y,14.19,6.13,a,{...c.house,h0:2.41,rh:3.21,roof:x===11?[[[154,111,65],1]]:c.house.roof},.39);
        }
        districts(T,{...c.house,w:8.57,d:4.12},{fill:35,rows:2,trees:38,inset:3.12,gap:.83});
    },
    big(T, c) { c.mid(T, c); }, small(T, c) { c.town(T, c, 35, .88); }, camp(T, c) { c.town(T, c, 26, .72); },
    pass: { trees: 40, wall: { t: 3, h: 4.6, c: [150, 144, 128], c2: null, top: 'cren' } },
};
// 丹麦：特瑞堡式正圆土堡，四门、四象限里长屋围成方院；城是红砖堡与运河
const DANES = {
    era: 1200, soil: [156, 136, 98], road: [184, 162, 120], hill: [96, 118, 62], wall: { ...bank, t: 5.4, h: 4.4, c: [142, 118, 78] }, tower: null, gate: stakeGate, house: H('gable', 6.4, 4.4, [[[164, 74, 54], 6], [[150, 122, 74], 3]], [214, 150, 96], 2.3, 2.3, FACE.timber), trees: [18, [76, 106, 50]],
    trel(T, c, r) { std(T, c, { loop: ring(r, r, 40), gates: [S, N, E, W], moat: [2.4, 2.4], street: T => { T.grid([0], [0], 1.2, 0, 1.4); T.path(ring(r - 4, r - 4, 30), .5, 'road', true); }, fill: null, trees: null, marks: T => { const q = r * .39, l = r * .60; for (const a of [-1, 1]) for (const b of [-1, 1]) for (const [u, v, rot] of [[0, -1, 0], [0, 1, 0], [-1, 0, PI / 2], [1, 0, PI / 2]]) T.house(a * q + u * l * .37, b * q + v * l * .37, l * .92, l * .27, rot, { ...longh, roof: [[[158, 130, 80], 1]] }, .5); } }); },
    mid(T, c) {
        const sea=[57,108,117], brick=[162,83,58];
        if(T.early){
            // 早期哥本哈根只是临水聚落，避开 1167 年以后的石堡。
            const loop=[[-42,-5],[-31,-24],[-10,-34],[15,-32],[38,-16],[43,3],[29,18],[9,27],[-16,29],[-37,15]];
            T.street([-45,3],[43,-3],1.51);
            T.path([[5,-35],[0,-7],[-3,16],[1,30]],1.16);
            land(T,loop,{earth:c.soil,pave:c.road,gates:[W,N+.14,.03],cover:1.27,exits:0,wild:.16,edge:(x,y)=>y<8&&x<3&&x> -39});
            T.walls({wall:{...bank,h:2.88,t:3.55},gate:stakeGate,skip:(x,y)=>y>13});
            basin(T,[[-56,8],[-37,15],[-16,29],[9,27],[29,18],[43,3],[56,-2],[60,31],[4,57],[-44,42]],sea,24);
            for(const [x,y] of [[-31,19],[-23,24],[-12,28],[1,27],[14,24],[27,18]])L.jetty(T,[x,y],[x+2,y+9.5],1.91);
            for(const [x,y,a] of [[-32,28,1.03],[-15,36,.87],[-3,36,1.1],[9,33,1.26],[23,28,1.16],[35,21,.28]])L.boat(T,x,y,8.83,a,{k:.23});
            T.plaza(-6,-10,14.73,8.95,-.09,c.road);
            T.house(-7,-11,23.04,9.72,-.09,{...longh,h0:3.44,rh:3.83},.73);
            L.corral(T,17,-12,7.56);
            L.marketSquare(T,3,9,8.71,4.86,-.08,c.road);
            for(const [x,y] of [[-24,10],[19,10],[27,5]]){
                T.reserve(x,y,3.7,6.19,-.24);
                T.roof(x,y,11.26,5.72,1.33,2.47,2.88,[149,94,57],'gable',{c:WOOD,p:FACE.log});
            }
            districts(T,{...longh,w:8.73,d:4.56},{fill:32,trees:43,rows:2,gap:1.14,skip:.12,inset:3.46});
        } else {
            const loop=[[-43,-9],[-31,-29],[-19,-27],[-8,-38],[9,-35],[24,-38],[35,-17],[28,-3],[41,16],[27,28],[14,27],[-3,38],[-22,30],[-28,18],[-40,14]];
            T.grid([-29,-15,0,16,29],[-23,-10,4,18,29],.94,-.33);
            ramparts(T,loop,[[-39,-15],[-11,-35],[-19,30],[30,-10]],{color:[155,121,81],t:3.37,h:3.57,dry:false,moat:2.49,
                earth:c.soil,edge:(x,y)=>x<16&&y<28,exits:0,skip:(x,y)=>x>29||x>5&&y>19});
            channel(T,[[-6,24],[13,29],[37,21]],2.43,sea);
            channel(T,[[-7,40],[-6,11],[6,2],[29,-5],[42,-7]],3.42,sea);
            basin(T,[[30,-39],[38,-18],[28,-3],[32,14],[20,21],[7,26],[-15,46],[24,55],[58,29],[61,-31]],sea,28);
            bridge(T,-6,15,10.82,3.36,-.04);
            bridge(T,12,.06,10.54,3.46,1.26);
            L.castle(T,11,14,15.11,{wings:true,c:brick,roof:lead,troof:'cone',rc:[62,110,92],rot:-.11});
            L.cathedral(T,-10,-12,19.8,{roof:[71,117,101],c:brick,rot:-.33,tw:false,spire:9.3});
            L.belfry(T,13,-16,6.07,{roof:brick,tip:[68,119,99]});
            L.marketSquare(T,-20,4,7,5.31,-.31);
            for(const [x,y] of [[29,-21],[28,-12],[25,6],[20,16]])L.jetty(T,[x,y],[x+9.6,y-1.42],1.75);
            for(const [x,y,a] of [[39,-15,1.27],[35,-5,-.36],[40,5,.73],[32,15,.04],[24,23,-.6],[11,32,-.32]])L.boat(T,x,y,8.8,a,{sail:marble});
            districts(T,{...c.house,w:5.79,d:3.61,h0:3.01},{fill:60,trees:36,rows:2,gap:.54});
        }
    },
    small(T, c) { c.trel(T, c, 33); }, big(T, c) { c.mid(T, c); }, camp(T, c) { c.trel(T, c, 25); },
};
// 瓦良格：两河汇口的三角木石堡、井干木屋、河边古墓丘
const VARANGIANS = {
    soil: [152, 130, 94], road: [178, 154, 112], hill: [92, 112, 58], wall: { t: 2.6, h: 5, c: [158, 150, 132], fc: [130, 122, 106], c2: [136, 104, 68] }, tower: { every: 14, s: 5, h: 7.4, c: [162, 154, 136], fc: [128, 120, 104], shape: 'round', roof: 'cone', rc: [134, 104, 70], rk: 1 }, gate: { w: 5.6, d: 4, h: 5.4, c: [160, 152, 134], fc: [126, 118, 102], roof: [134, 104, 70], kind: 'gable' }, house: H('gable', 6.8, 4.8, [[[168, 138, 94], 5], [[146, 120, 84], 4]], [152, 118, 80], 2, 2.1, FACE.log), trees: [22, [52, 80, 46], 'pine', { r: 1.5 }],
    camp(T, c, k = 1) { const f = T.v % 2 ? -1 : 1; std(T, c, { loop: [[-23 * f * k, -16 * k], [20 * f * k, -12 * k], [25 * f * k, -2 * k], [4 * f * k, 21 * k], [-20 * f * k, 16 * k]], gates: [N], street: T => T.organic([0, 0], [N, .4, 2.6], 3, .75), marks: T => { L.church(T, -6 * f * k, 2, 9 * k, { roof: [130, 102, 70], c: [214, 206, 188], onion: true, tip: [130, 140, 140] }); T.house(8 * f * k, -4 * k, 11, 5.4, 0, longh, .8); T.reserve(8 * f * k, -4 * k, 6, 3.2); for (let i = 0; i < 3; i++) L.kurgan(T, (-29 - i * 2) * f * k, (2 + i * 9) * k, 3.4 - i * .4); L.jetty(T, [16 * f * k, 16 * k], [22 * f * k, 23 * k]); L.boat(T, 26 * f * k, 20 * k, 8, 1, { k: .22, sail: [186, 62, 48] }); } }); },
    small(T, c) { c.camp(T, c, 1.35); }, mid(T, c) { c.camp(T, c, 1.75); }, big(T, c) { c.camp(T, c, 1.9); },
};
// 斯拉夫：克里姆林（红墙或白墙）、金洋葱顶、木屋、放射加环路；988 年以前是木城与神像
const SLAVIC = {
    era: 988, soil: [160, 138, 102], road: [188, 166, 126], hill: [98, 118, 60], wall: { t: 3, h: 4.6, c: [172, 136, 92], fc: [158, 122, 82], c2: [150, 118, 78], f: FACE.log, top: 'walk' }, tower: { every: 16, s: 4.6, h: 7, c: [168, 132, 90], fc: [156, 120, 80], f: FACE.log, roof: 'hip', rc: [124, 98, 66], rk: 1.2 }, gate: { w: 7, d: 5, h: 6, c: [148, 114, 74], fc: [136, 102, 66], roof: [124, 98, 66], kind: 'hip', rh: 3 }, house: H('gable', 6.6, 4.8, [[[172, 140, 96], 5], [[148, 122, 88], 4], [[186, 156, 104], 2]], [160, 124, 84], 1.9, 2.1, FACE.log), trees: [[16, [72, 104, 48]], [16, [54, 82, 46], 'pine', { r: 1.4 }]],
    kremlin(T, c, x, y, s, white) { const w = white ? { c: [232, 226, 212], fc: [214, 206, 190] } : { c: [176, 78, 58], fc: [152, 62, 46] }, P = shift([[-s * .55, s * .42], [-s * .42, -s * .34], [s * .10, -s * .50], [s * .56, -s * .20], [s * .46, s * .44]], x, y); fillIn(T, P, [196, 180, 146]); inner(T, P, { wall: { t: 1.8, h: 5.2, ...w }, tower: { corner: true, every: 11, s: 3.8, cs: 4.6, h: 6.6, ch: 8, ...w, roof: 'cone', rc: white ? [120, 124, 122] : [92, 128, 98], rk: 1.4 }, gate: { w: 5, d: 4, h: 7, ...w, roof: white ? [120, 124, 122] : [92, 128, 98], kind: 'hip', rh: 4 } }, [S]); T.reserve(x, y, s * .52, s * .46); L.onionChurch(T, x - s * .10, y + s * .02, s * .34); L.onionChurch(T, x + s * .22, y + s * .10, s * .20, { dome: [70, 110, 150] }); L.pole(T, x + s * .10, y - s * .16, 13, [238, 232, 220]); T.dome(x + s * .10, y - s * .16, 1.3, 12, [226, 178, 70], 1.6); },
    pagan(T, x, y, s) { L.hall(T, x, y, s, { roof: [132, 104, 70], wall: [138, 104, 68], p: FACE.log, rh: 4 }); T.disc(x + s * .95, y + 1, s * .24, [178, 156, 116]); L.pole(T, x + s * .95, y + 1, 7); for (let i = 0; i < 6; i++) L.pole(T, x + s * .95 + Math.cos(i) * s * .19, y + 1 + Math.sin(i) * s * .19, 2.6); },
    big(T, c) { std(T, c, { loop: blob(53, 48, 22, .05, T.rnd), gates: [S, N, E, W, .8, 2.4], street: T => T.radial(9, .2, [22, 35, 46], .9, 15), marks: T => { if (T.early) { inner(T, blob(18, 15, 11, .08, T.rnd), { wall: { ...c.wall, t: 2.4 }, tower: c.tower, gate: c.gate }, [S]); c.pagan(T, -3, -4, 16); return; } c.kremlin(T, c, 0, -2, 33, T.v % 2); L.onionChurch(T, 26, 16, 9, { dome: [84, 132, 92] }); L.onionChurch(T, -28, 14, 8.6); L.onionChurch(T, -14, -34, 8, { dome: [70, 110, 150] }); L.onionChurch(T, 16, 33, 8); } }); },
    mid(T, c) {
        const white=T.v===1, color=white?[185,176,148]:[171,103,74];
        if(white)T.grid([-29,-15,1,17,29],[-25,-13,0,14,26],.96,.22);
        else T.radial(9,.24,[[23,21],[34,31]],.96,13);
        const loop=white?turn(rect(41,36,13),.16):blob(47,42,18,.07,T.rnd);
        ramparts(T,loop,[[11,40],[45,9],[-5,-41],[-45,4]],{color,earth:c.soil,dry:false,t:2.58,h:4.55,round:white,
            spacing:12.4,cover:.87,moat:white?2.66:0,tile:white?lead:[79,104,77],edge:(x,y)=>white||y< -34&&x> -30||x>43&&y<0});
        if(T.early){
            inner(T,blob(16,13,10,.08,T.rnd),{wall:{...c.wall,t:2.2},gate:c.gate},[S]);
            c.pagan(T,-3,-3,13);
        } else if(white){
            c.kremlin(T,c,-11,-8,28.7,true);
            L.onionChurch(T,15,1,14.72,{dome:[64,119,139]});
            L.marketSquare(T,-4,15,9.26,5.19,.16);
            L.clothHall(T,-4,23,18.27,4.4,.16,{roof:[142,77,56]});
            cloister(T,17,-18,14.02,12.72,.12,{tile:lead,depth:2.87});
        } else {
            // 河湾内的红墙内城、金顶和外郭放射街市，避免套用某一座晚期地标。
            channel(T,[[-52,17],[-37,31],[-13,44],[14,44],[36,31],[53,26]],4.04,[62,108,114]);
            bridge(T,12,44,13.86,3.6,1.48,{wood:true});
            c.kremlin(T,c,-5,-5,34.67,false);
            L.onionChurch(T,20,4,10.73,{dome:[78,124,105]});
            L.marketSquare(T,1,18,10.71,4.4,-.13,c.road);
            L.clothHall(T,4,25,20.35,4.18,-.15,{roof:[137,75,53],c:marble});
            L.church(T,-25,14,10.09,{roof:lead});
        }
        districts(T,{...c.house,w:5.79,d:4.1,h0:2.51},{trees:46,rows:2,fill:54,inset:2.85,gap:.65});
    },
    small(T, c) { const q = T.v % 2 ? -1 : 1; std(T, c, { loop: T.v % 3 === 1 ? [[-34, 10], [-28, -22], [2, -32], [32, -18], [36, 8], [14, 28], [-16, 28]] : blob(37, 33, 14, .1, T.rnd), gates: T.v % 2 ? [S, N, E] : [S, E, W], street: T => T.organic([0, 6], [S, N, E, W, 2.4], 6, .85), marks: T => { if (T.early) c.pagan(T, -5, -10, 14); else if (T.v % 2) c.kremlin(T, c, 4 * q, -10, 22, T.v % 4 === 1); else { L.onionChurch(T, 0, -10, 12); L.onionChurch(T, 19 * q, 7, 7.4, { dome: [70, 110, 150] }); } } }); },
    camp(T, c) { std(T, c, { loop: blob(27, 23, 12, .12, T.rnd), gates: [S], wall: stake, tower: { every: 28, s: 4, h: 6.4, c: [142, 108, 72], f: FACE.log, roof: 'hip', rc: [124, 98, 66] }, gate: stakeGate, street: T => T.organic([0, 2], [S, E, W, N], 3, .75), marks: T => T.early ? c.pagan(T, -5, -8, 9) : L.onionChurch(T, 0, -8, 8, { c: [150, 118, 80], dome: [128, 134, 130] }) }); },
    pass: { trees: 34, wall: { t: 3, h: 5.2 }, marks: (T, at) => T.early ? 0 : L.onionChurch(T, ...at(8, 0), 7) },
};
// 波兰：棋盘格大集市广场加布匹大厅、圆形瓮堡；1250 年以前是环形木土城
const POLES = {
    era: 1250, soil: [168, 146, 110], road: [194, 172, 134], pave: [188, 174, 146], hill: [98, 120, 60], wall: { t: 2.6, h: 5.4, c: [178, 104, 80], fc: [152, 82, 62], c2: [166, 122, 96] }, tower: { every: 11, s: 4.4, h: 7.4, c: [180, 106, 82], fc: [150, 80, 60], shape: 'round', roof: 'cone', rc: [126, 72, 56], rk: 1.1 }, gate: { w: 6.6, d: 5, h: 7.4, c: [180, 106, 82], fc: [150, 80, 60], roof: [126, 72, 56], kind: 'hip', rh: 3.6 }, house: H('gable', 5.6, 5, [[[172, 88, 60], 5], [[156, 78, 56], 3], [[132, 92, 72], 2]], [234, 210, 158], 3, 2), trees: [30, [72, 108, 46]],
    gord(T, c, k) { std(T, c, { loop: ring(30 * k, 27 * k, 28), gates: [E], moat: [2.4, 2.4], wall: { t: 5, h: 5, c: [146, 114, 76], fc: [132, 100, 66], f: FACE.log, c2: [118, 122, 64], top: 'walk' }, tower: null, gate: stakeGate, house: SLAVIC.house, street: T => T.radial(5, 0, [16 * k], .8, 8), marks: T => SLAVIC.pagan(T, -4, -3, 11) }); },
    town(T, c, rx, ry, k) { std(T, c, { loop: blob(rx, ry, 20, .05, T.rnd), gates: [S, N, E, W], moat: [2, 2.4], street: T => { const m = 13 * k; T.grid([-m, m, -m - 12 * k, m + 12 * k], [-m, m, -m - 11 * k, m + 11 * k], .85); }, marks: T => { L.marketSquare(T, 0, 0, 12 * k, 12 * k); L.clothHall(T, 0, 0, 5 * k, 15 * k, 0, { roof: [160, 80, 58] }); L.church(T, 18.5 * k, -17 * k, 15 * k, { roof: [160, 80, 58], c: [184, 108, 84], tip: [112, 146, 122], sp: 8, th: 9 }); T.block(-7.5 * k, 7 * k, 3, 3, 0, 9, [184, 108, 84], { c: [180, 106, 82], p: FACE.house }); T.cone(-7.5 * k, 7 * k, 1.8, 9, 4, [112, 146, 122]); L.keepRound(T, 0, -ry - 1.5, 8 * k, { c: [180, 106, 82], h: 5.4, rc: [126, 72, 56], rk: .3 }); L.castle(T, -24 * k, 20 * k, 11 * k, { c: [214, 200, 174], roof: [160, 80, 58], wings: true }); } }); },
    big(T, c) { T.early ? c.gord(T, c, 1.6) : c.town(T, c, 52, 47, 1.1); },
    mid(T, c) {
        if(T.early)return c.gord(T,c,1.4);
        // 华沙。维斯瓦河在东侧，老城街区朝正方形市集收拢，王城偏东南。
        const loop=[[-43,-10],[-30,-30],[-4,-40],[21,-34],[36,-19],[36,5],[32,25],[12,35],[-19,32],[-37,19]];
        T.grid([-27,-15,5,18,29],[-21,-12,7,18,27],.96,.08);
        ramparts(T,loop,[[-17,32],[-27,-30],[34,4],[-41,4]],{color:c.wall.c,earth:c.soil,round:true,tile:[133,69,42],
            h:4.51,t:2.49,dry:false,spacing:10.54,edge:x=>x<23,exits:0,cover:.92});
        channel(T,[[35,-48],[43,-18],[42,8],[37,28],[31,49]],5.21,[61,113,120]);
        L.marketSquare(T,-5,-2,9.36,8.83,.08,c.pave);
        for(const [x,y,a] of [[-17,-3,S+.08],[-5,-14,.08],[7,-1,S+.08],[-6,10,.08]]){
            const at=local(x,y,a);
            for(let i=-2;i<=2;i++){
                const [u,v]=at(i*3.88,0), tile=[terracotta,lead,[153,75,47]][(i+2)%3];
                T.reserve(u,v,1.91,2.51,a);
                T.roof(u,v,5.16,3.56,S+a,3.53+hash(u,v)*1.74,2.3,tile,'gable',{c:marble,p:FACE.house});
            }
        }
        L.castle(T,16,15,15.18,{c:[187,112,74],wings:true,roof:lead,troof:'cone',rc:lead,rot:.25,keep:false});
        L.church(T,17,-15,15.1,{c:c.wall.c,roof:terracotta,tip:[66,114,96],th:9.8,sp:7.12,rot:.23});
        L.belfry(T,-10,20,6.55,{roof:terracotta,tip:[67,108,87]});
        L.keepRound(T,-25,-22,6.41,{c:c.wall.c,roof:[148,65,42]});
        districts(T,{...c.house,w:5.46,d:3.83,h0:3.32},{rows:2,fill:68,gap:.61,skip:.04,trees:30,inset:2.78});
    },
    small(T, c) { T.early ? c.gord(T, c, 1.12) : c.town(T, c, 37, 34, .8); }, camp(T, c) { c.gord(T, c, .84); },
};
// 立陶宛：湖心岛红砖堡、木长桥、橡树圣林；1320 年以前是木堡土墩
const LITHUANIANS = {
    era: 1320, soil: [156, 136, 98], road: [184, 160, 118], hill: [82, 110, 56], wall: { t: 2.6, h: 5.6, c: [180, 88, 64], fc: [156, 70, 50], c2: [164, 104, 80] }, tower: { corner: true, s: 5, h: 7.6, c: [182, 90, 66], fc: [152, 68, 48], shape: 'round', roof: 'cone', rc: [160, 74, 52], rk: 1 }, gate: { w: 6, d: 4.6, h: 7.4, c: [182, 90, 66], fc: [152, 68, 48], roof: [160, 74, 52], kind: 'hip', rh: 3 }, house: H('gable', 6.8, 4.8, [[[146, 118, 76], 5], [[126, 102, 70], 4]], [136, 104, 70], 1.9, 2.3, FACE.log), trees: [40, [66, 98, 42], 'round', { r: 1.9 }],
    town(T, c, r, k) { std(T, c, { loop: blob(r, r * .92, 14, .08, T.rnd), gates: [S], wall: null, inner: .86, wild: .1, exits: true, street: T => { T.street([0, 6 * k], [0, 60], 1.2); T.path([[-r, r * .62], [0, r * .66], [r, r * .6]], .9); T.path([[-r * .92, r * .34], [-r * .7, -r * .3]], .8); T.path([[r * .92, r * .34], [r * .72, -r * .3]], .8); }, under: T => { pond(T, 0, -r * .16, r * .60, r * .56, [72, 112, 118], .10); T.res.pop(); T.reserve(0, -r * .16, r * .60, r * .54); T.disc(0, -r * .16, r * .35, [150, 140, 92]); }, marks: T => { if (T.early) { const P = shift(oval(r * .28, r * .24, 16), 0, -r * .16); inner(T, P, { wall: { ...stake, h: 4.6, t: 1.8 }, gate: stakeGate, tower: { every: 13, s: 4, h: 7, c: [142, 108, 72], f: FACE.log, roof: 'hip', rc: [124, 98, 66] } }, [S]); L.hall(T, 0, -r * .17, 11 * k, { roof: [146, 118, 76], wall: [136, 104, 70], p: FACE.log, rh: 4 }); } else L.castle(T, 0, -r * .17, r * .44, { c: [184, 90, 66], roof: [160, 74, 52], wings: true }); L.jetty(T, [0, r * .10], [0, r * .46], 1.8); for (let i = 0; i < 9; i++) T.tree(-r * .82 + (i % 3) * 3.6, -r * .58 + (i / 3 | 0) * 3.4, 2, [62, 96, 40]); L.pole(T, -r * .72, -r * .48, 3); }, fill: { rows: 2, inset: 1.2 } }); },
    big(T, c) { c.mid(T, c); }, mid(T, c) { c.town(T, c, 46, 1.1); }, small(T, c) { c.town(T, c, 37, .92); }, camp(T, c) { c.town(T, c, 29, .76); },
};
// 波希米亚：长条城堡山、老城广场双尖塔；1200 年以前是土木寨，寨子是胡斯车阵
const BOHEMIANS = {
    era: 1200, soil: [170, 146, 112], road: [194, 172, 136], pave: [186, 170, 142], hill: [96, 118, 62], wall: { t: 2.8, h: 5.4, c: [194, 176, 142], fc: [166, 148, 116], c2: [178, 156, 122] }, tower: { every: 14, s: 4.6, h: 7.2, c: [196, 178, 144], fc: [164, 146, 114], roof: 'hip', rc: [108, 88, 76], rk: 1.3 }, gate: { w: 6.4, d: 5, h: 8, c: [170, 150, 120], fc: [140, 122, 96], roof: [84, 82, 82], kind: 'hip', rh: 4.4 }, house: H('gable', 6, 5, [[[184, 88, 58], 6], [[166, 80, 56], 3]], [232, 208, 160], 2.8, 2.1), trees: [30, [72, 108, 48]],
    town(T, c, rx, ry, k) { std(T, c, { loop: blob(rx, ry, 16, .08, T.rnd), gates: [S, E, W], street: T => { T.organic([4 * k, 10 * k], [S, E, W, .7, 2.5], 6, .85); T.path([[-rx, -ry * .26], [rx, -ry * .22]], 1); }, marks: T => { const P = shift(rect(rx * .66, ry * .20, 4), 0, -ry * .58); fillIn(T, P, [178, 160, 124]); inner(T, P, { wall: { ...c.wall, t: 1.8, h: 6 }, tower: { ...c.tower, every: 13, s: 3.6, shape: 'round', roof: 'cone' }, gate: { ...c.gate, w: 5, h: 6.4 } }, [S]); T.reserve(0, -ry * .58, rx * .68, ry * .22); L.cathedral(T, -2, -ry * .58, 17 * k, { roof: [92, 104, 104], tip: [86, 92, 92], spire: 5 }); T.roof(rx * .42, -ry * .58, 13 * k, 4, 0, 3.4, 2, [184, 88, 58], 'gable', { c: [232, 208, 160], p: FACE.house }); T.roof(-rx * .46, -ry * .58, 10 * k, 4, 0, 3.4, 2, [184, 88, 58], 'gable', { c: [232, 208, 160], p: FACE.house }); L.marketSquare(T, 4 * k, 9 * k, 8 * k, 5.4 * k); L.cathedral(T, 17 * k, 9 * k, 11 * k, { rot: PI, roof: [92, 88, 86], tip: [60, 60, 64], tipk: 7, butt: false }); L.belfry(T, -7 * k, 12 * k, 4 * k, { roof: [92, 88, 86] }); } }); },
    big(T, c) { T.early ? POLES.gord(T, POLES, 1.6) : c.town(T, c, 52, 47, 1.1); },
    mid(T, c) {
        const water=[60,112,115], timber=[128,90,52];
        if(T.early){
            // 早期聚落在河曲内侧，木栅内外的屋舍朝同一条通往渡口的小径展开。
            const loop=[[-44,-12],[-24,-31],[11,-34],[31,-19],[32,4],[17,26],[-7,37],[-30,26],[-42,6]];
            T.organic([-4,6],[E,S,W,N,-.84,2.28],5,.87);
            land(T,loop,{earth:[157,133,92],pave:c.road,gates:[S,W,.04],cover:1.13,edge:(x,y)=>x<22&&y<35,wild:.22,exits:0});
            T.walls({wall:{...bank,h:3.68,t:4.72},gate:stakeGate});
            channel(T,[[24,-50],[37,-27],[39,3],[25,29],[1,46],[-29,47]],4.85,water);
            L.jetty(T,[30,2],[39,3],2.04);
            L.boat(T,41,-3,6.81,1.42);
            const court=shift(turn(rect(22.4,10.54,5),-.13),-7,-11);
            T.walls({wall:{...stake,h:3.7}},court,[]);
            T.reserve(-7,-11,22.61,10.88,-.13);
            T.roof(-10,-12,26.33,9.5,-.12,4.52,4.24,[144,104,59],'gable',{c:timber,p:FACE.log});
            T.roof(8,-12,12.73,5.49,1.37,2.81,2.16,[155,130,73],'gable',{c:timber,p:FACE.log});
            L.corral(T,-14,14,6.41);
            L.marketSquare(T,7,9,6.73,4.23,-.17,[169,140,92]);
            districts(T,{...GERMANIC.long,w:7.91,d:4.19},{rows:2,fill:38,inset:3.72,trees:50,gap:1.03});
        } else {
            // 伏尔塔瓦河西岸的长堡通过石桥与东岸老城相连。
            const loop=[[-45,-8],[-38,-26],[-14,-35],[8,-33],[26,-27],[42,-8],[40,15],[19,33],[-4,37],[-32,28],[-42,12]];
            T.organic([17,3],[E,N,S,W,-.79,2.25],8,.87);
            T.street([-40,5],[39,-3],1.64);
            ramparts(T,loop,[[-41,6],[39,-4],[26,27],[-24,-31]],{earth:c.soil,color:c.wall.c,dry:false,h:4.36,tile:terracotta,cover:.95,
                skip:(x,y)=>Math.abs(x-(y>0?-6:1))<6,edge:(x,y)=>Math.abs(x)>11,round:true});
            channel(T,[[11,-53],[1,-33],[-1,-15],[-7,3],[-9,21],[-6,36],[6,55]],5.3,water);
            bridge(T,-7,2,20,4.61,-.11,{rise:1.29});
            for(const [x,y] of [[-16,3],[2,1]]){
                T.block(x,y,3.47,5.53,-.11,6.73,STONE,{c:[154,138,113],p:FACE.gate},.31);
                T.roof(x,y,6.26,4.32,1.46,7.06,3.63,lead,'hip');
                T.reserve(x,y,2.32,3.65);
            }
            const court=shift(turn(rect(15.58,8.24,2.1),-.23),-23,-14);
            T.walls({wall:{...c.wall,h:4.26,t:1.84},tower:{...c.tower,s:3.01,h:5.71,every:9.18,rc:terracotta}},court,[]);
            T.reserve(-23,-14,15.91,8.64,-.23);
            L.cathedral(T,-22,-14,17.93,{roof:lead,spire:7.55,rot:-.23,tipk:5.04,c:marble});
            L.marketSquare(T,16,4,8.36,5.67,-.16,c.pave);
            L.cathedral(T,16,-9,16.4,{c:lime,roof:terracotta,tip:lead,tipk:7.7,rot:-.16});
            L.belfry(T,16,18,6.42,{c:marble,tip:[67,110,96],roof:terracotta});
            cloister(T,-24,15,14.62,12.92,-.11,{depth:2.72});
            districts(T,{...c.house,w:5.25,d:3.72,h0:3.14},{trees:35,rows:2,fill:61,gap:.56,inset:2.71});
        }
    },
    small(T, c) { T.early ? POLES.gord(T, POLES, 1.12) : c.town(T, c, 37, 34, .8); },
    camp(T, c) { if (T.early) return POLES.gord(T, POLES, .84); std(T, c, { loop: rect(24, 20, 5), gates: [S], wall: null, inner: .5, wild: .3, street: T => T.street([0, 0], [0, 30], 1), fill: null, marks: T => { for (const [rr, n] of [[25, 26], [20, 20]]) L.wagonRing(T, 0, 0, rr, n, { open: S, sq: .84, cover: rr > 22 ? [206, 194, 164] : undefined }); T.scatter(H('tent', 5, 4, [[[222, 208, 178], 3], [[188, 74, 54], 1]], null, 1, 1.8), 12, { inset: 7, pad: 1 }); L.pole(T, 0, -2, 9); T.F.box(1.7, -2, 1.6, .16, 0, () => [8.6, 232, 226, 210]); } }); },
};
// 勃艮第：彩色菱纹琉璃屋顶、钟楼、阶梯山墙、运河；1200 年以前是高卢石寨
const BURGUNDIANS = {
    era: 1200, soil: [172, 152, 120], road: [194, 174, 140], pave: [184, 172, 148], hill: [104, 122, 64], wall: { t: 2.8, h: 5.2, c: [202, 188, 158], fc: [172, 156, 126], c2: [184, 168, 138] }, tower: { every: 13, s: 5, h: 6.8, c: [204, 190, 160], fc: [170, 154, 124], shape: 'round', roof: 'cone', rc: [156, 84, 56], rk: 1.1 }, gate: { w: 6.4, d: 5, h: 7, c: [204, 190, 160], fc: [170, 154, 124], kind: 'twin', ts: 5, troof: 'cone', roof: [82, 104, 92], rk: 1.1 }, house: H('gable', 5.6, 5, [[[160, 86, 60], 4], [[92, 104, 112], 3], [[186, 142, 70], 2], [[96, 124, 92], 2]], [206, 146, 104], 3, 2), trees: [22, [78, 110, 50]],
    diamond(T, x, y, w, d) { T.reserve(x, y, w / 2 + .4, d / 2 + .4); const cs = [[196, 148, 62], [150, 62, 44], [66, 98, 74], [40, 44, 46]]; T.F.box(x, y, w / 2, d / 2, 0, (u, v) => { const e = d / 2 - Math.abs(v), t = Math.min(1, e / (d / 2)), k = Math.floor(((u + v) / 1.9 % 4 + 4) % 4), m = Math.floor(((u - v) / 1.9 % 4 + 4) % 4), c = cs[(k + m) % 4]; return [3.4 + 3 * t, ...c]; }, { c: [216, 200, 166], p: FACE.arcade }); T.cone(x + w * .30, y, 1.5, 6.4, 5, [66, 98, 74]); },
    town(T, c, rx, ry, k) { const q = T.v % 2 ? -1 : 1; std(T, c, { loop: blob(rx, ry, 18, .06, T.rnd), gates: [S, N, E, W], moat: [2, 2.6], street: T => { T.radial(7, S, [17 * k, 30 * k], .85, 9); T.path([[-rx, 6], [-rx * .3, 11], [rx * .3, 9], [rx, 15]], 1.5, 'canal'); }, marks: T => { if (T.early) { L.temple(T, 0, -10 * k, 13 * k, 0, { roof: [176, 100, 70] }); return; } c.diamond(T, -14 * k * q, -12 * k, 19 * k, 8 * k); c.diamond(T, -21 * k * q, -2 * k, 8 * k, 6 * k); L.belfry(T, 6 * k * q, -3 * k, 5 * k, { c: [206, 146, 104], roof: [92, 104, 112] }); L.marketSquare(T, 6 * k * q, 3 * k, 6 * k, 3 * k); L.cathedral(T, 17 * k * q, -17 * k, 15 * k, { spire: 6 }); L.boat(T, 0, 10.4, 5, 0); } }); },
    big(T, c) { c.town(T, c, 52, 47, 1.1); },
    mid(T, c) {
        if(T.early){
            // 里尔早期仅用低地水道、土垒、木厅与草顶。钟楼和彩瓦留在后期。
            const loop=[[-42,-11],[-27,-29],[-4,-34],[24,-27],[40,-10],[36,16],[12,34],[-17,30],[-36,17]];
            T.organic([1,3],[W,E,S,N,-.8,2.34],6,.91);
            land(T,loop,{earth:[151,133,92],pave:c.road,gates:[W-.13,.13,S-.21],cover:1.19,verge:7.91,moat:3.67,exits:0,wild:.25});
            T.walls({wall:{...bank,t:3.94,h:2.94},gate:stakeGate});
            for(const [x,y,a] of [[-44,6,0],[42,5,.08],[8,36,1.46]])bridge(T,x,y,12.44,3.26,a,{wood:true});
            const p=shift(oval(16.01,12.1),-10,-8);
            T.walls({wall:{...stake,h:3.17}},p,[]);
            T.reserve(-10,-8,16.37,12.57);
            T.roof(-11,-10,19.75,8.52,-.21,3.52,3.89,[146,94,53],'gable',{c:WOOD,p:FACE.log});
            for(const x of [-16,-11,-6])T.tree(x,-1,1.9,[77,105,47]);
            L.corral(T,15,-12,6.58);
            L.marketSquare(T,3,11,6.37,4.15,.17);
            districts(T,{...FRANKS.hut,w:7.77,d:4.48},{fill:39,trees:51,rows:2,gap:.97,inset:3.08});
        } else {
            const loop=[[-44,-7],[-29,-30],[-11,-37],[18,-34],[36,-20],[43,4],[29,29],[10,38],[-18,32],[-39,15]];
            T.grid([-31,-16,0,17,29],[-24,-11,3,16,27],1.04,-.09);
            ramparts(T,loop,[[-42,4],[42,-3],[1,-36],[4,36]],{color:c.wall.c,h:4.57,round:true,tile:lead,earth:c.soil,dry:false,cover:.94,
                edge:(x,y)=>Math.abs(x+19-y*.19)>5,skip:(x,y)=>Math.abs(x+19-y*.19)<4.75});
            channel(T,[[-29,-51],[-22,-22],[-20,0],[-13,31],[-8,55]],3.21);
            for(const [x,y] of [[-22,-18],[-19,3],[-15,22]])bridge(T,x,y,11.42,3.56,-.12);
            T.plaza(4,2,13,11,0,c.pave);
            L.marketSquare(T,4,4,8.18,4.95,.04,marble);
            c.diamond(T,4,-9,21,7.21);
            L.belfry(T,3,-17,8.28,{c:marble,tip:[67,113,101],roof:lead});
            L.church(T,23,-7,13.57,{roof:lead,c:[184,105,69],sp:8.74,th:10,rot:1.37});
            L.clothHall(T,3,14,20,5.11,0,{c:lime,roof:terracotta});
            for(const x of [-9,17])L.towerHouse(T,x,3,3.71,7.65,marble,lead);
            districts(T,{...c.house,w:5.33,d:3.71,h0:3.48},{trees:33,fill:65,rows:2,inset:2.74,gap:.61});
        }
    },
    small(T, c) { c.town(T, c, 37, 33, .8); }, camp(T, c) { std(T, c, { loop: blob(24, 21, 10, .1, T.rnd), gates: [S], street: T => T.organic([0, 3], [S, E, W], 3, .75), marks: T => T.early ? 0 : c.diamond(T, 0, -8, 13, 6) }); },
    pass: { trees: 24, marks: (T, at) => T.early ? 0 : BURGUNDIANS.diamond(T, ...at(8, 0), 9, 5) },
};
// 保加利亚：里外两重方城、角上圆塔、圆形金教堂、粗石大块墙
const BULGARIANS = {
    era: 865, soil: [176, 152, 114], road: [196, 174, 134], hill: [118, 126, 70], wall: { t: 3.4, h: 5.6, c: [210, 198, 170], fc: [184, 170, 142], c2: [192, 178, 148] }, tower: { corner: true, every: 15, s: 4.4, cs: 6.4, h: 6.6, ch: 7.8, c: [212, 200, 172], fc: [182, 168, 140], shape: 'round' }, gate: { w: 6.6, d: 5.4, h: 6.8, c: [212, 200, 172], fc: [182, 168, 140], kind: 'twin', shape: 'square', ts: 4.8 }, house: H('hip', 6.4, 5, [[[178, 98, 66], 5], [[158, 128, 80], 4]], [220, 200, 160], 2.1, 1.7), trees: [22, [80, 110, 50]],
    town(T, c, w, h, k) { std(T, c, { loop: rect(w, h), gates: [S, N, E, W], street: T => { T.grid([0], [0], 1, 0, 1.3); const P = rect(w * .74, h * .74); for (let i = 0; i < 4; i++) T.street(P[i], P[(i + 1) % 4], .7); }, marks: T => { const P = rect(w * .50, h * .48); inner(T, P, { center: false, wall: { ...c.wall, t: 2.2, h: 6 }, tower: { ...c.tower, every: 0, cs: 5, ch: 7.6 }, gate: { ...c.gate, w: 5 } }, [S, N]); T.reserve(0, 0, w * .53, h * .52); L.hall(T, -w * .20, -h * .16, 13 * k, { roof: [178, 98, 66], wall: [220, 200, 160] }); if (T.early) L.kurgan(T, w * .22, 0, 5 * k, { ring: true }); else L.rotunda(T, w * .20, -h * .02, 6.4 * k, { dome: [222, 176, 74], rib: 12 }); T.roof(-w * .18, h * .22, 12 * k, 4, 0, 2.2, 1.6, [178, 98, 66], 'gable', { c: [220, 200, 160], p: FACE.arcade }); } }); },
    big(T, c) { c.town(T, c, 47, 43, 1.2); }, mid(T, c) { c.town(T, c, 42, 38, 1.1); }, small(T, c) { c.town(T, c, 33, 31, .9); }, camp(T, c) { std(T, c, { loop: rect(20, 19), gates: [S], street: T => T.grid([0], [2], .9), marks: T => T.early ? 0 : L.rotunda(T, 0, -9, 4.4, { dome: [222, 176, 74], rib: 12 }) }); },
    pass: { trees: 24, marks: (T, at) => T.early ? 0 : L.rotunda(T, ...at(8, 0), 4, { dome: [222, 176, 74], rib: 12 }) },
};
// 马扎尔：纺锤形城，中间宽街集市，山头王堡，草原甩杆井；1000 年以前毡帐与罗马旧墙
const MAGYAR = {
    era: 1000, soil: [180, 154, 108], road: [202, 176, 128], hill: [136, 134, 70], wall: { t: 2.8, h: 5.2, c: [204, 190, 158], fc: [176, 160, 130], c2: [188, 170, 134] }, tower: { every: 14, s: 5, h: 6.8, c: [206, 192, 160], fc: [174, 158, 128], shape: 'round', roof: 'cone', rc: [168, 84, 58], rk: .9 }, gate: { w: 7, d: 5, h: 6.6, c: [206, 192, 160], fc: [174, 158, 128], roof: [168, 84, 58], kind: 'hip', rh: 2.8 }, house: H('gable', 7, 4.4, [[[176, 88, 60], 5], [[162, 132, 80], 4]], [234, 224, 198], 2.1, 1.9), trees: [18, [84, 112, 50]],
    well(T, x, y) { T.drum(x, y, 1, .8, [176, 164, 140], null, .2); L.pole(T, x + 2, y, 4.4); T.F.box(x + .6, y, 2.4, .16, 0, u => [4.2 - u * .5, 130, 98, 64]); },
    town(T, c, rx, ry, k) { const a = [.25, -.3, PI / 2 - .2][T.v % 3], P = turn(Array.from({ length: 24 }, (_, i) => { const q = i / 24 * TAU; return [Math.cos(q) * rx, Math.sin(q) * ry * (1 - .34 * Math.abs(Math.cos(q)) ** 2.4)]; }), a); std(T, c, { loop: P, gates: [a, a + PI, a + S], house: T.early ? H('yurt', 5.4, 5.4, [[[222, 210, 184], 1]], null, 2, 1.8) : c.house, street: T => { T.path(turn([[-rx, 0], [-rx * .5, -ry * .24], [0, -ry * .30], [rx * .5, -ry * .24], [rx, 0]], a), .9); T.path(turn([[-rx, 0], [-rx * .5, ry * .24], [0, ry * .30], [rx * .5, ry * .24], [rx, 0]], a), .9); T.path(turn([[-rx * .7, -ry * .52], [0, -ry * .72], [rx * .7, -ry * .52]], a), .7); T.path(turn([[-rx * .7, ry * .52], [0, ry * .72], [rx * .7, ry * .52]], a), .7); }, marks: T => { L.marketSquare(T, 0, 0, rx * .34, ry * .20, a); if (T.early) L.ger(T, ...turn([[-rx * .56, 0]], a)[0], 8); else { L.church(T, 0, 0, 13 * k, { rot: a, roof: [168, 84, 58], tip: [108, 140, 120], sp: 5 }); L.castle(T, ...turn([[rx * .66, 0]], a)[0], 11 * k, { rot: a, c: [206, 192, 160], roof: [168, 84, 58], wings: true, keep: false }); } c.well(T, ...turn([[rx * .3, ry * 1.18]], a)[0]); L.corral(T, ...turn([[-rx * .5, ry * 1.12]], a)[0], 5, { n: 9 }); } }); },
    big(T, c) { c.town(T, c, 55, 42, 1.1); },
    mid(T, c) {
        if(T.early)return c.town(T,c,50,38,1);
        // 布达的堡山向东俯瞰佩斯。河面用传统浮桥，保留两岸各自的城廓。
        const roof=[157,75,48], stone=[192,164,124];
        const loop=[[-45,-5],[-35,-28],[-14,-39],[12,-37],[34,-25],[45,-7],[40,16],[22,33],[-8,39],[-30,29],[-44,12]];
        T.grid([-33,-21,-10,4,18,31],[-24,-11,2,15,26],1.02,-.12);
        ramparts(T,loop,[[-42,5],[39,6],[17,-34],[12,34]],{h:4.51,color:c.wall.c,earth:c.soil,dry:false,tile:roof,round:true,
            edge:(x,y)=>Math.abs(x-.14*y)>12,skip:(x,y)=>Math.abs(x-.14*y)<8.26});
        channel(T,[[-12,-56],[-6,-35],[-4,-12],[-2,5],[4,26],[8,53]],7.02,[54,110,124]);
        for(const x of [-9,-5.7,-2.4,.9,4.2])L.boat(T,x,4-x*.1,6.47,1.42,{k:.33});
        bridge(T,-2,4,19,2.83,-.1,{wood:true,rise:.41});
        const fort=shift(turn(rect(9.84,21.9,4.13),.21),-23,-2);
        T.walls({wall:{...c.wall,t:2.03,h:5.47},tower:{c:stone,s:3.48,h:6.32,every:9.13,shape:'round',roof:'cone',rc:roof}},fort,[]);
        T.reserve(-23,-2,10.34,22.41,.21);
        L.church(T,-20,-14,13.42,{c:marble,roof:terracotta,tip:lead,sp:7.57,th:9.13,rot:.14});
        cloister(T,-25,6,14.06,16.71,.19,{tile:roof,depth:3.67,h:5.02});
        L.keepSquare(T,-21,13,6.95,{c:stone,h:8.61,rot:.18});
        L.marketSquare(T,20,4,8.68,6.12,-.12,c.road);
        L.cathedral(T,19,-11,18.17,{roof:terracotta,c:marble,tip:[91,122,104],rot:-.15});
        L.clothHall(T,20,14,17.77,5.21,-.11,{roof:roof});
        districts(T,{...c.house,w:5.79,d:3.91,h0:2.98},{fill:52,trees:38,gap:.62,inset:2.78,rows:2});
    },
    small(T, c) { c.town(T, c, 40, 30, .85); }, camp(T, c) { if (T.early) std(T, c, { loop: ring(26, 23, 20), gates: [S], wall: null, inner: .55, wild: .3, exits: false, street: T => T.street([0, 0], [0, 30], 1), fill: null, marks: T => { L.ger(T, 0, 0, 10, { band: [150, 52, 40] }); T.rings(H('yurt', 5.6, 5.6, [[[222, 210, 184], 1]], null, 2, 1.8), 0, 0, [[13, 9], [22, 16]], { open: S }); L.corral(T, 33, -10, 5.5); } }); else c.town(T, c, 29, 23, .62); },
};
// 匈人：双层木栅宫、大木厅、石浴场、帐篷与大车
const HUNS = {
    soil: [162, 140, 92], road: [186, 162, 112], hill: [124, 128, 68], wall: stake, tower: { every: 20, s: 4, h: 6.6, c: [140, 106, 70], f: FACE.timber, roof: 'hip', rc: [152, 122, 76] }, gate: stakeGate, house: H('yurt', 5.8, 5.8, [[[214, 196, 160], 4], [[178, 150, 110], 3]], null, 2, 1.9), trees: null,
    camp(T, c, k = 1) { std(T, c, { loop: oval(28 * k, 25 * k, 28), gates: [S], street: T => T.street([0, 0], [0, 50], 1.2), fill: null, marks: T => { inner(T, oval(13 * k, 11 * k, 18), { wall: { ...stake, h: 4.2 }, tower: { ...c.tower, every: 17 }, gate: stakeGate }, [S]); T.reserve(0, 0, 13 * k, 11.5 * k); L.hall(T, 0, -2, 13 * k, { roof: [152, 122, 76], wall: [150, 114, 74], rh: 4.4, terrace: [160, 124, 82] }); T.scatter(c.house, 18 * k | 0, { inset: 2.4, pad: 1 }); L.byzDome(T, 17 * k, 11 * k, 6.5, { c: [206, 196, 172], dome: [196, 184, 158] }); for (let i = 0; i < 7; i++) L.wagon(T, -32 * k + (i % 2) * 3, -14 * k + i * 4.4, 1.5 + (i % 3) * .2, { cover: i & 1 ? [206, 188, 150] : undefined }); L.corral(T, 33 * k, -12 * k, 5.5, { n: 12 }); } }); },
    small(T, c) { c.camp(T, c, 1.3); }, mid(T, c) { c.camp(T, c, 1.6); }, big(T, c) { c.camp(T, c, 1.75); },
};
// 库曼、可萨：古墓丘上立石人、车阵毡帐；城是白砖矩形堡
const cuYurt = H('yurt', 5.6, 5.6, [[[206, 184, 144], 3], [[228, 216, 190], 3], [[164, 96, 70], 1]], null, 2, 1.8);
const CUMAN = {
    soil: [168, 148, 92], road: [190, 168, 110], hill: [132, 132, 68], wall: { t: 3, h: 5.4, c: [226, 216, 194], fc: [208, 192, 164], c2: [206, 192, 162] }, tower: { corner: true, every: 14, s: 4.6, h: 6.6, c: [228, 218, 196], fc: [206, 190, 162] }, gate: { w: 6.4, d: 5, h: 6.6, c: [228, 218, 196], fc: [206, 190, 162], kind: 'twin', shape: 'square', ts: 4.4 }, house: cuYurt, trees: null,
    small(T, c, k = 1) { std(T, c, { loop: rect(33 * k, 25 * k), gates: [N, S], street: T => { T.street([4 * k, -40], [4 * k, 40], 1.1); }, fill: null, marks: T => { T.wallSeg([-9 * k, -25 * k], [-9 * k, 25 * k], { ...c.wall, t: 1.8 }); L.keepSquare(T, -22 * k, -10 * k, 10 * k, { c: [228, 218, 196], h: 8 }); const lp = T.loop; T.street([-30 * k, 8 * k], [-10 * k, 8 * k], .8); T.loop = box(-33 * k, -25 * k, -10 * k, 25 * k); T.fill(H('gable', 6.4, 4.4, [[[170, 92, 64], 1]], [222, 206, 176]), { rows: 2 }); T.loop = lp; T.scatter(cuYurt, 22 * k | 0, { inset: 2.6, pad: 1 }); for (let i = 0; i < 2; i++) L.kurgan(T, 44 * k, (-12 + i * 18) * k, 4.6, { stone: true }); } }); },
    mid(T, c) { c.small(T, c, 1.25); }, big(T, c) { c.small(T, c, 1.4); },
    camp(T, c) { std(T, c, { loop: ring(26, 24, 24), gates: [S], wall: null, inner: .55, wild: .3, exits: false, street: T => T.street([0, 0], [0, 32], 1), fill: null, marks: T => { L.wagonRing(T, 0, 0, 25, 28, { open: S, cover: [206, 186, 146] }); L.ger(T, 0, -1, 9, { c: [216, 196, 156], band: [170, 62, 46] }); T.rings(cuYurt, 0, -1, [[11.5, 8], [18.5, 13]], { open: S }); for (const [x, y, r] of [[-37, -14, 5.4], [-39, 0, 4], [36, -18, 4.6]]) L.kurgan(T, x, y, r, { stone: true }); L.corral(T, 35, 12, 5, { n: 10 }); } }); },
    pass: { trees: 6 },
};
// 哥特：修补过的罗马残墙、狄奥多里克圆陵、巴西利卡、城里长屋菜地
const GOTHS = {
    soil: [170, 150, 112], road: [190, 170, 130], hill: [108, 122, 66], wall: { t: 3, h: 5.2, c: [196, 176, 142], fc: [172, 136, 104], c2: [178, 156, 122] }, tower: { every: 14, s: 5, h: 6.6, c: [198, 178, 144], fc: [168, 132, 100], shape: 'round' }, gate: { w: 7, d: 5, h: 6.4, c: [200, 180, 146], fc: [172, 136, 104], kind: 'twin', shape: 'square', ts: 4.8 }, house: H('long', 8.4, 4.8, [[[156, 128, 78], 6], [[176, 98, 68], 3]], [190, 160, 116], 1.8, 2.1), trees: [18, [78, 108, 50]],
    basil(T, x, y, s) { T.reserve(x, y, s * .6, s * .34); T.block(x, y, s, s * .54, 0, 2.4, [186, 104, 72], { c: [206, 176, 136], p: FACE.arcade }, .2); T.roof(x, y, s, s * .26, 0, 4.6, 1.6, [186, 104, 72], 'gable', { c: [206, 176, 136], p: FACE.arcade }); T.cone(x + s * .5, y, s * .14, 3, 1.4, [186, 104, 72], { c: [206, 176, 136], p: 0 }); T.tower(x - s * .36, y - s * .42, s * .17, 9, { c: [196, 136, 100], shape: 'round', roof: 'cone', rc: [186, 104, 72], rk: .4 }); },
    town(T, c, w, h, k) { std(T, c, { loop: rect(w, h, 9), gates: [S, N, E, W], street: T => T.grid([-w * .45, 0, w * .45], [-h * .36, h * .1, h * .55], .85, 0, 1.3), marks: T => { c.basil(T, -2 * k, -12 * k, 17 * k); L.rotunda(T, w + 8, -h * .55, 5 * k, { h: 4.2, k: .42, c: [226, 220, 204], dome: [222, 216, 200] }); L.hall(T, 20 * k, 11 * k, 12 * k, { roof: [156, 128, 78], wall: [150, 116, 78], rh: 3.6 }); plot(T, -20 * k, 18 * k, 12 * k, 8 * k, 0, [122, 132, 66]); plot(T, 22 * k, -16 * k, 9 * k, 8 * k, 0, [142, 136, 70]); } }); },
    small(T, c) { c.town(T, c, 35, 31, 1); }, mid(T, c) { c.town(T, c, 44, 39, 1.2); }, big(T, c) { c.town(T, c, 49, 44, 1.3); },
    camp(T, c) { std(T, c, { loop: blob(27, 23, 12, .1, T.rnd), gates: [S], wall: stake, tower: null, gate: stakeGate, street: T => T.organic([0, 2], [S, E, W], 3, .8), marks: T => { L.hall(T, 0, -7, 13, { roof: [156, 128, 78], wall: [150, 116, 78], rh: 4 }); L.wagonRing(T, 0, 0, 32, 34, { open: S, cover: undefined, sq: .88 }); } }); },
};
// 西班牙：阿维拉式一圈密集半圆塔、主广场拱廊、大教堂；1100 年以前罗马旧城与摩尔城
const SPANISH = {
    era: 1100, soil: [198, 164, 116], road: [214, 184, 138], pave: [206, 184, 146], hill: [156, 142, 88], wall: { t: 3, h: 6, c: [206, 178, 134], fc: [180, 148, 106], c2: [190, 162, 118] }, tower: { every: 7.6, s: 4.6, h: 7, c: [208, 180, 136], fc: [176, 144, 102], shape: 'round' }, gate: { w: 6, d: 5, h: 8, c: [208, 180, 136], fc: [178, 146, 104], kind: 'twin', ts: 5 }, house: { ...H('court', 6.8, 6, [[[196, 116, 74], 6], [[208, 136, 88], 3]], [226, 200, 152], 2.5, 1.2), yard: [98, 118, 58] }, trees: [18, [96, 112, 60]],
    town(T, c, loop, k) { const q = T.v % 2 ? -1 : 1; std(T, c, { loop, gates: T.v % 2 ? [S, N, E, W] : [S, E, W], street: T => T.organic([0, 5], [S, N, E, W, .7, 2.4], 6, .8), marks: T => { if (T.early) { L.mosqueCourt(T, -9 * k * q, -10 * k, 17 * k, { c: [214, 186, 140], roof: [190, 116, 76], gable: true }); L.theatre(T, 19 * k * q, 10 * k, 8 * k, S); L.aqueduct(T, [44 * k, -26 * k], [12 * k, -20 * k], 4.6); return; } L.cathedral(T, -10 * k * q, -13 * k, 22 * k, { roof: [196, 116, 74], c: [222, 198, 154], tip: [214, 188, 142], mid: 7, tipk: 3 }); T.plaza(9 * k * q, 6 * k, 7 * k, 5.4 * k, 0, [226, 204, 160], .97, 1.4); for (const [a, b, w, r] of [[0, -6.8, 17, 0], [0, 6.8, 17, 0], [-8.4, 0, 12, PI / 2], [8.4, 0, 12, PI / 2]]) L.stoa(T, 9 * k * q + a * k, 6 * k + b * k, w * k, 3, r, { roof: [196, 116, 74], c: [226, 200, 152] }); L.castle(T, 24 * k * q, -15 * k, 12 * k, { c: [208, 180, 136], troof: null }); if (k > .9) L.church(T, -24 * k * q, 13 * k, 11 * k, { roof: [196, 116, 74], c: [222, 198, 154] }); } }); },
    big(T, c) { c.town(T, c, blob(53, 47, 14, .08, T.rnd), 1.12); },
    mid(T, c) {
        const sand=[195,151,95], roof=[178,87,50];
        if(T.early){
            // 11 世纪塞维利亚。沿河旧墙与庭院宫室，未用后来的希拉尔达塔。
            const loop=[[-36,-15],[-22,-34],[4,-39],[28,-29],[41,-9],[39,14],[21,32],[-4,37],[-29,27],[-40,5]];
            T.organic([-4,-1],[S,N,E,W,.72,-.83,2.26,-2.53],9,.91);
            ramparts(T,loop,[[-38,3],[0,-37],[41,4],[-4,36]],{color:sand,earth:c.soil,exits:0,h:5,spacing:10.61,edge:x=>x> -28});
            channel(T,[[-33,-49],[-40,-21],[-46,4],[-36,34],[-12,46]],5.08,[72,121,109]);
            L.mosqueCourt(T,-10,-11,22.03,{roof:[161,98,59],gable:true,c:marble,dome:[184,139,87]});
            L.bazaar(T,[6,-22],[7,0],3.33,[185,124,73]);
            cloister(T,9,13,26.29,17.82,-.13,{depth:3.6,tile:roof,face:marble,tree:false});
            basin(T,[[1,12],[16,10],[17,14],[1,16]],[58,133,123]);
            for(const x of [0,8,15])for(const y of [9,17])T.tree(x,y-(x-8)*.13,1.53,[77,109,45],'cypress');
            L.keepSquare(T,21,-9,10.4,{c:[187,128,67],h:6.53,rot:.08});
            L.marketSquare(T,-16,12,6.29,5.57,0,c.pave);
            for(const [x,y] of [[-29,4],[-28,11],[-22,20]])T.tree(x,y,2.11,[96,121,61],'palm');
        } else if(T.v===1){
            T.grid([-28,-13,0,13,28],[-23,-9,5,20],1.31,-.12);
            const loop=[[-42,-20],[-32,-33],[23,-38],[40,-23],[43,6],[38,18],[16,32],[-21,36],[-40,20]];
            ramparts(T,loop,[[-41,3],[-4,-36],[43,-1],[5,33]],{color:[192,163,116],earth:c.soil,round:true,h:4.47,
                exits:0,cover:0,edge:(x,y)=>x< -34||y<8&&x<42});
            basin(T,[[-29,49],[-20,36],[16,32],[38,18],[49,3],[65,32],[0,58]],[53,117,130],21);
            terrace(T,-2,1,21.34,16.74,-.1,.49,[223,202,164],2);
            L.marketSquare(T,-2,1,11.16,8.52,-.1,marble);
            L.clothHall(T,-4,-12,23.28,6.01,-.11,{roof,c:marble});
            for(const x of [-17,13])L.stoa(T,x,1-x*.12,18.5,4.63,1.46,{roof:[175,110,62],c:marble});
            cloister(T,23,-13,13.44,16.54,-.12,{tile:terracotta,depth:3.22});
            cloister(T,-21,18,17.91,14.38,-.12,{tile:[196,123,71],depth:3.61});
            L.keepSquare(T,23,13,9.45,{c:lime,h:6.1,rot:-.19});
            for(const x of [-8,-2,4,10])T.tree(x,19-.1*x,2.12,[96,121,56],'palm');
            L.jetty(T,[4,33],[5,40],2.08);
            L.boat(T,13,38,8.03,-.22);
        } else {
            T.organic([-3,2],[S,W,E,N,-.63,2.28,-2.68,.81],8,1.05);
            ramparts(T,blob(47,42,14,.067,T.rnd),[[0,41],[-46,8],[7,-42],[45,4]],{color:c.wall.c,earth:c.soil,h:5.13,t:2.76,round:true,spacing:8.94,
                edge:(x,y)=>x< -36&&y<33});
            L.castle(T,19,-11,15.38,{c:[192,147,88],wings:true,roof,rot:.17,troof:null,keep:false});
            T.plaza(-7,4,13.46,10.01,-.04,marble);
            terrace(T,-6,4,21.44,14.26,-.04,.39,c.pave,2);
            L.marketSquare(T,-6,4,8.92,6.11,-.04,c.pave);
            for(const x of [-19,6])L.stoa(T,x,4,18.05,3.56,1.53,{roof,c:marble});
            L.clothHall(T,-7,15,23.54,4.51,-.04,{roof,c:marble});
            L.cathedral(T,-10,-14,20.31,{c:lime,roof:terracotta,tipk:1.66,tw:false,rot:-.04});
            L.towerHouse(T,1,-11,5.35,10.73,lime,roof);
            cloister(T,20,13,15.31,15.66,.19,{depth:3.68});
        }
        districts(T,{...c.house,w:6.27,d:5.21,h0:2.71},{trees:35,rows:2,fill:52,gap:.68,inset:2.87});
    },
    small(T, c) { c.town(T, c, T.v % 2 ? [[-37, -24], [30, -31], [38, -10], [34, 26], [-30, 28], [-38, 10]] : blob(37, 33, 11, .1, T.rnd), .8); },
    camp(T, c) { std(T, c, { loop: rect(20, 19), gates: [S], street: T => T.grid([0], [3], .9), marks: T => T.early ? L.keepSquare(T, 0, -8, 10, { c: [208, 180, 136] }) : L.castle(T, 0, -6, 14, { c: [208, 180, 136], troof: null }) }); },
    pass: { trees: 10, marks: (T, at) => L.keepSquare(T, ...at(8, 0), 7, { c: [208, 180, 136] }) },
};
// 葡萄牙：白墙橙瓦、箭头形星堡；1500 年以前是圆石屋山寨与方堡
const PORTUGUESE = {
    era: 1500, soil: [192, 162, 120], road: [210, 184, 144], pave: [214, 202, 176], hill: [110, 124, 68], wall: { t: 4.2, h: 4.8, c: [206, 192, 162], fc: [182, 164, 132], c2: [122, 134, 72] }, tower: null, gate: { w: 7, d: 5, h: 5.8, c: [230, 222, 202], fc: [214, 200, 172], roof: [200, 110, 64], kind: 'hip' }, house: H('hip', 6.2, 5, [[[204, 112, 66], 7], [[190, 104, 64], 3]], [242, 238, 226], 2.3, 1.3), trees: [22, [84, 110, 52]],
    old(T, c, rx, ry, k) { std(T, c, { loop: blob(rx, ry, 12, .12, T.rnd), gates: [S, E, W], wall: { t: 2.8, h: 5.4, c: [178, 170, 152], fc: [150, 142, 124], c2: [162, 152, 130] }, tower: { every: 15, s: 5, h: 7, c: [180, 172, 154], fc: [148, 140, 122] }, gate: { w: 6.4, d: 5, h: 6.6, c: [180, 172, 154], fc: [148, 140, 122], kind: 'twin', shape: 'square', ts: 4.6 }, house: [H('round', 5.4, 5.4, [[[164, 134, 82], 1]], [186, 176, 156], 2, 1.5), c.house], street: T => T.organic([0, 4], [S, E, W, N], 5, .85), marks: T => { L.keepSquare(T, -10 * k, -14 * k, 12 * k, { c: [184, 176, 158], h: 9 }); L.church(T, 13 * k, -8 * k, 12 * k, { roof: [204, 112, 66], c: [196, 188, 170], sp: 2 }); } }); },
    town(T, c, r, k) { const q = T.v % 2 ? -1 : 1; std(T, c, { loop: star(r, 5 + T.v % 2, 1.32, N), gates: [S, S + 1.6, S - 1.6], moat: [1.6, 2.4, [126, 122, 76]], tower: { corner: true, s: .1, cs: 1.8, h: 0, ch: 6.4, c: [236, 230, 214], shape: 'round', roof: 'dome', rc: [232, 226, 210] }, street: T => T.organic([0, 4], [S, N, .3, 2.8, 2.2], 6, .85), marks: T => { L.church(T, -4 * q * k, -12 * k, 18 * k, { roof: [204, 112, 66], c: [242, 238, 226], sp: 2.4, th: 8 }); T.plaza(2, 3 * k, 7 * k, 5 * k, 0, [226, 218, 198], .97, 1.1); L.obelisk(T, 2, 3 * k, .8, 5, [232, 226, 210]); L.castle(T, 17 * k * q, -10 * k, 9 * k, { c: [206, 192, 162], troof: null, keep: false }); } }); },
    big(T, c) { c.mid(T, c); },
    mid(T, c) {
        if(T.early)return c.old(T,c,46,41,1);
        const ocean=[49,109,127], roof=[192,94,48], white=[236,222,195];
        if(T.v===1){
            // 面向外港的坡城，王堡居高，白墙修院与货栈一前一后。
            const loop=[[-45,-6],[-33,-25],[-12,-33],[11,-39],[31,-30],[45,-7],[40,16],[15,24],[-11,27],[-34,21],[-44,11]];
            T.organic([0,7],[S,N,E,W,.67,-.69,-2.34,2.46],9,.98);
            ramparts(T,loop,[[-43,6],[43,0],[0,-35],[7,25]],{color:c.wall.c,earth:c.soil,h:4.31,spacing:12.69,
                edge:(x,y)=>y<8,cover:0,exits:0,skip:(x,y)=>y>18&&x<26&&x> -32});
            basin(T,[[-56,3],[-34,21],[-11,27],[15,24],[40,16],[53,-2],[61,34],[12,57],[-42,48]],ocean,27);
            L.castle(T,12,-17,17.41,{c:[193,158,111],wings:true,roof,rot:-.26,keep:true,troof:null});
            cloister(T,-17,-10,22.21,15.6,.12,{tile:roof,depth:3.23,face:white,tree:false});
            L.church(T,-19,-1,16.42,{roof:[173,83,45],th:9.13,c:white,rot:.11});
            terrace(T,2,9,16.51,12.14,-.1,.51,[222,207,171],2);
            L.marketSquare(T,2,9,8.22,6.16,-.1,marble);
            for(const [x,y,a] of [[-17,16,.16],[3,20,-.04],[22,14,-.28]]){
                L.clothHall(T,x,y,15.76,4.8,a,{c:white,roof});
                L.jetty(T,[x,y+2.5],[x+2,33-y*.14],1.93);
            }
            L.keepSquare(T,-30,21,6.97,{c:marble,h:7.27,rot:.35});
            for(const [x,y,r] of [[-29,30,.49],[-13,36,.98],[-4,31,.23],[13,34,-.13],[26,27,-.49],[37,22,.68]])L.boat(T,x,y,8.62,r,{sail:white});
        } else {
            const loop=[[-44,-8],[-32,-29],[-6,-38],[18,-31],[39,-11],[35,8],[17,24],[-7,36],[-33,22],[-45,6]];
            T.grid([-28,-14,-1,15,28],[-25,-11,1,16,27],1.03,-.32);
            ramparts(T,loop,[[-40,-13],[-10,-37],[33,-17],[16,24]],{earth:c.soil,color:c.wall.c,h:4.58,round:true,
                edge:(x,y)=>y< -33&&x> -28,exits:0,skip:(x,y)=>x+y>37});
            channel(T,[[-37,44],[-14,41],[-3,41],[19,31],[36,16],[46,-6],[46,-32]],6.42,ocean);
            L.cathedral(T,-12,-13,21.66,{roof,tipk:1.64,c:white,rot:-.32});
            cloister(T,10,-10,16.9,17.28,-.34,{tile:[166,82,44],face:white,depth:3.46});
            terrace(T,-7,5,19.75,10.74,-.31,.41,c.pave,2);
            L.marketSquare(T,-7,5,9.86,5.34,-.31,c.pave);
            L.belfry(T,-25,6,5.32,{c:white,roof,tip:lead});
            L.clothHall(T,7,18,17.97,5.12,-.58,{c:white,roof});
            L.keepRound(T,26,3,7.2,{c:c.wall.c,roof});
            for(const [x,y] of [[-6,36],[8,29],[21,20],[34,9]])L.jetty(T,[x,y],[x+4.5,y+6.68],1.83);
            for(const [x,y,a] of [[-12,40,-.27],[6,38,-.41],[21,30,-.67],[34,19,-.73],[43,0,-1.31]])L.boat(T,x,y,8.11,a,{sail:marble});
        }
        districts(T,{...c.house,w:5.58,d:4.11,h0:3.14},{fill:59,trees:36,rows:2,gap:.59,skip:.05,inset:2.86});
    },
    small(T, c) { T.early ? c.old(T, c, 37, 32, .8) : c.town(T, c, 32, .8); },
    camp(T, c) { if (T.early) return c.old(T, c, 26, 23, .55); std(T, c, { loop: star(20, 4, 1.42, PI / 4), gates: [S], moat: [1.4, 2.2, [126, 122, 76]], street: T => T.grid([0], [3], .9), marks: T => L.church(T, 0, -7, 10, { roof: [204, 112, 66], c: [242, 238, 226], sp: 2 }) }); },
    pass: { trees: 20 },
};
// 希腊化世界的通用民居与神庙色
const grHouse = { ...H('court', 6.2, 5.6, [[[190, 116, 80], 5], [[206, 144, 102], 3], [[222, 206, 172], 2]], [230, 214, 182], 2.1, 1.1), yard: [104, 118, 66] };
const OLIVE = [112, 122, 74];
// 雅典：卫城帕特农、半圆剧场，长墙双线一直伸到海边
const ATHENIANS = {
    soil: [202, 178, 136], road: [218, 198, 158], hill: [156, 146, 96], wall: { t: 2.6, h: 5, c: [220, 206, 174], fc: [194, 178, 146], c2: [204, 188, 152] }, tower: { every: 13, s: 4.4, h: 6.4, c: [222, 208, 176], fc: [192, 176, 144] }, gate: { w: 6.6, d: 5, h: 6.4, c: [222, 208, 176], fc: [192, 176, 144], kind: 'twin', shape: 'square', ts: 4.6 }, house: grHouse, trees: [30, OLIVE],
    town(T, c, rx, ry, k) { const f = T.v % 2 ? 1 : -1; std(T, c, { loop: blob(rx, ry, 14, .1, T.rnd), gates: [S, N, E, W], street: T => T.organic([0, -7 * k], [S, N, E, W, .7, 2.4], 7, .8), marks: T => { for (const o of [-3.6, 3.6]) { const a = f < 0 ? PI - .62 : .62, g = T.gateAt(a), q = [g.p[0] - Math.sin(a) * o, g.p[1] + Math.cos(a) * o]; T.wallSeg(q, [q[0] + Math.cos(a) * 34, q[1] + Math.sin(a) * 34], { ...c.wall, t: 1.8, h: 3.8 }); } L.acropolis(T, 3 * k, 11 * k, 18 * k, 10 * k); L.theatre(T, 12 * k, 25 * k, 7 * k, S); T.plaza(-8 * k, -10 * k, 7 * k, 5 * k, -.15, [228, 214, 180]); L.stoa(T, -8 * k, -17 * k, 15 * k, 3, -.15); L.stoa(T, 1.6 * k, -10 * k, 11 * k, 3, PI / 2 - .15); L.temple(T, -22 * k, -12 * k, 11 * k, 0); } }); },
    big(T, c) { c.town(T, c, 50, 44, 1.1); },
    mid(T, c) {
        // 雅典。卫城在市集东南，剧场贴南坡，通往比雷埃夫斯的长墙向西南出城。
        const loop=[[-46,-7],[-35,-24],[-13,-36],[15,-37],[36,-23],[44,0],[37,22],[18,33],[-9,38],[-30,30],[-40,11]];
        T.organic([-9,-7],[N,S,E,W,.8,-.76,-2.54,2.33],7,1);
        const a=2.56;
        T.street([-10,1],[-59,39],1.44);
        ramparts(T,loop,[[-43,5],[-37,24],[-6,-36],[41,-6],[18,32]],{color:c.wall.c,earth:c.soil,spacing:13.5,
            t:2.32,cover:.81,h:4.36,edge:(x,y)=>x>16||y< -30});
        const g=T.gateAt(a);
        T.wallSeg(g.p,[g.p[0]-11.7,g.p[1]+7.71],{t:8.16,h:.41,c:[178,155,109],top:'none'});
        for(const o of [-3.38,3.38]){
            const x=g.p[0]-Math.sin(a)*o,y=g.p[1]+Math.cos(a)*o;
            T.wallSeg([x,y],[x-11.83,y+7.76],{...c.wall,h:3.34,t:1.57});
            T.tower(x-11.84,y+7.72,3.42,4.12,{c:lime,rot:a});
        }
        L.acropolis(T,7,6,20.66,12.51);
        sanctuary(T,10.17,8,16.81,7.96,0,{roof:[220,201,160],stone:[237,225,201],height:5.11,base:6.08});
        L.theatre(T,11,22,8.24,S,{c:marble});
        T.plaza(-13,-11,11.43,10.35,-.23,c.road);
        L.stoa(T,-14,-20,21.55,4.38,-.2);
        L.stoa(T,-3,-13,14.93,3.27,1.34);
        sanctuary(T,-22,-8,11.53,6.23,-.18,{height:3.93});
        L.marketSquare(T,-10,-10,5.09,4.46,-.19,marble);
        cloister(T,18,-15,15.47,13.19,.1,{depth:2.87});
        lineTrees(T,[-23,13],[-10,19],5,1.75);
        districts(T,{...c.house,w:5.8,d:4.89},{fill:53,trees:32,rows:2,gap:.68,inset:2.72});
    },
    small(T, c) { c.town(T, c, 36, 32, .8); },
    camp(T, c) { std(T, c, { loop: blob(26, 22, 11, .12, T.rnd), gates: [S], street: T => T.organic([0, 4], [S, E, W], 3, .75), marks: T => { L.temple(T, 0, -8, 13); L.theatre(T, 13, 7, 5, S); } }); },
};
// 斯巴达：没有城墙，五个村子散在橄榄林里，中间是练兵场与神庙
const SPARTANS = {
    soil: [190, 164, 118], road: [214, 190, 144], hill: [138, 138, 84], wall: null, tower: null, gate: null, house: H('gable', 6, 4.4, [[[182, 104, 70], 6], [[162, 132, 82], 2]], [226, 210, 176], 2, 1.3), trees: [60, OLIVE, 'round', { r: 1.6 }],
    town(T, c, r, k) { std(T, c, { loop: blob(r, r * .92, 14, .08, T.rnd), gates: [S, N, E, W], wall: null, inner: .42, wild: .3, street: T => { for (let i = 0; i < 5; i++) { const a = -PI / 2 + i / 5 * TAU; T.street([0, 0], [Math.cos(a) * r * .74, Math.sin(a) * r * .70], .9); } }, fill: null, marks: T => { T.plaza(0, 2 * k, 11 * k, 7 * k, 0, [222, 198, 150]); L.stoa(T, 0, -7 * k, 20 * k, 3, 0, { roof: [182, 104, 70] }); L.temple(T, 0, -15 * k, 12 * k); L.theatre(T, 16 * k, 6 * k, 6 * k, PI); const lp = T.loop, st = T.streets; for (let i = 0; i < 5; i++) { const a = -PI / 2 + i / 5 * TAU + .35, x = Math.cos(a) * r * .66, y = Math.sin(a) * r * .62; T.loop = blob(11 * k, 10 * k, 9, .1, T.rnd).map(([u, v]) => [u + x, v + y]); T.F.ground((X, Y) => { const d = Math.hypot(X - x, Y - y) / (11 * k); return d > 1 ? null : [206, 180, 134, .8 * Math.min(1, (1 - d) * 4)]; }, x, y, 12 * k, 12 * k); T.streets = [{ a: [x - 10 * k, y], b: [x + 10 * k, y + 1], w: .7, kind: 'road' }]; T.fill(c.house, { rows: 2, inset: .2 }); } T.loop = lp; T.streets = st; } }); },
    big(T, c) { c.town(T, c, 52, 1.1); },
    mid(T, c) {
        // 这张中城用于塔兰托。临外海的台地在西，内港与码头在北。
        const loop=[[-48,-4],[-32,-13],[-11,-16],[7,-31],[29,-34],[43,-16],[46,7],[29,30],[2,26],[-20,15],[-44,12]];
        T.grid([-31,-15,1,16,31],[-21,-10,2,14,23],.96,.16);
        ramparts(T,loop,[[2,-27],[45,0],[29,30],[-37,-9]],{color:[203,181,134],h:4.21,earth:c.soil,exits:0,spacing:14,
            edge:(x,y)=>x>17&&x+y>18});
        basin(T,[[31,-34],[7,-31],[-11,-16],[-32,-13],[-48,-4],[-44,12],[-20,15],[2,26],[29,30],[27,55],[-42,41],
            [-69,16],[-65,-37],[32,-57]],[47,113,128],24);
        terrace(T,-25,1,23.44,15.2,.1,2.73,lime);
        sanctuary(T,-25,1,16.92,8.43,.1,{base:3.17,roof:[177,90,50]});
        T.plaza(7,2,11.15,9.83,.14,marble);
        L.stoa(T,8,-8,21.71,4.21,.14,{roof:[164,80,46]});
        L.stoa(T,-4,2,16.17,3.08,1.71);
        L.marketSquare(T,8,4,7.26,4.83,.14);
        L.theatre(T,27,-8,9.23,2.66,{c:marble});
        cloister(T,24,15,15.26,12.78,.13,{depth:2.77});
        for(const x of [-32,-22,-13])L.jetty(T,[x,-13.7],[x-1,-22],1.75);
        for(const [x,y,r] of [[-38,-17,-.82],[-28,-20,1.14],[-18,-22,-.24],[-2,-29,-.67],[-23,22,.28]])L.boat(T,x,y,8.16,r,{sail:marble});
        districts(T,{...c.house,w:5.52,d:4.09},{fill:53,trees:33,rows:2,gap:.71,inset:2.56});
    },
    small(T, c) { c.town(T, c, 37, .8); }, camp(T, c) { c.town(T, c, 29, .62); },
};
// 马其顿：希波达穆斯格网、列柱院宫、大古冢；大城海角上有灯塔
const MACEDONIAN = {
    soil: [194, 168, 126], road: [212, 190, 150], pave: [210, 194, 160], hill: [128, 132, 74], wall: { t: 3, h: 5.6, c: [216, 196, 156], fc: [190, 168, 130], c2: [198, 176, 138] }, tower: { every: 12, s: 4.8, h: 7, c: [218, 198, 158], fc: [188, 166, 128] }, gate: { w: 7, d: 5, h: 7, c: [218, 198, 158], fc: [188, 166, 128], kind: 'twin', ts: 5 }, house: { ...grHouse, w: 7, d: 6 }, trees: [18, [70, 98, 50], 'cypress', { r: 1.3 }],
    pal(T, x, y, s) { T.reserve(x, y, s * .55, s * .5); L.cloister(T, x, y, s * .86, { roof: [186, 104, 72], c: [234, 222, 194] }); },
    big(T, c) { std(T, c, { loop: rect(53, 37, 9), gates: [E, W, S, N], street: T => { T.grid([-40, -26, -12, 12, 26, 40], [-24, -10, 12, 25], .8); T.street([-70, 0], [70, 0], 2.2); T.street([0, -50], [0, 50], 2.0); }, marks: T => { c.pal(T, 19, -17, 17); T.plaza(0, 0, 6, 5, 0, [230, 216, 184]); L.theatre(T, 33, 17, 8, N); L.temple(T, -19, -17, 13); L.rotunda(T, -33, 18, 5, { dome: [214, 202, 174] }); L.stoa(T, 19, -5, 20, 2.6, 0); for (const [s, h] of [[7, 6], [5, 11], [3, 15]]) T.block(62, -28, s, s, 0, h, [234, 226, 206], { c: [226, 214, 188], p: FACE.house }); T.dome(62, -28, 1, 15.6, [236, 170, 70], 2); L.jetty(T, [44, -36], [60, -30], 2.4, [206, 190, 158]); } }); },
    mid(T, c) {
        // 佩拉、亚历山大共用。以棋盘路、连廊市集、宫廷内院为主，不放只属于一城的灯塔。
        const loop=[[-45,-18],[-26,-28],[-9,-25],[7,-31],[36,-34],[46,-15],[43,18],[28,31],[-17,35],[-41,21]];
        T.grid([-30,-16,-1,14,29],[-21,-9,4,17,28],1.06,-.073);
        T.street([-47,8],[48,1],1.73);
        ramparts(T,loop,[[-43,8],[-4,-27],[46,2],[3,33]],{color:c.wall.c,earth:c.soil,spacing:12.01,t:2.34,
            h:4.46,edge:(x,y)=>y>11&&x>19,exits:0});
        basin(T,[[-53,-5],[-45,-18],[-26,-28],[-9,-25],[7,-31],[36,-34],[49,-19],[53,-43],[3,-58],[-54,-50]],[54,111,126],25);
        for(const x of [-26,-13,8,23])L.jetty(T,[x,x<0?-27:-31],[x-2,x<0?-40:-43],1.77);
        for(const [x,y,r] of [[-33,-34,-.47],[-19,-38,.13],[0,-38,-.22],[16,-42,.28]])L.boat(T,x,y,8,r,{sail:marble});
        T.plaza(-5,-3,11.56,9.34,-.073,marble,.98,2.27);
        L.stoa(T,-6,-14,26.12,4.18,-.073,{roof:[154,73,46]});
        L.stoa(T,-17,-3,18.18,3.57,1.5);
        L.stoa(T,7,-4,18.61,3.57,1.5);
        terrace(T,-5,-3,19.42,15.38,-.073,.55,[223,209,172],2);
        L.marketSquare(T,-5,-3,6.93,5.56,-.073);
        cloister(T,23,-11,20.84,19.25,-.073,{depth:4.09,tile:terracotta,face:marble,tree:false});
        T.block(23,-11,7.22,6.62,-.073,.41,[111,150,134]);
        sanctuary(T,-10,17,17.92,8.88,-.073);
        L.theatre(T,17,14,8.72,-1.66,{c:marble});
        T.block(-25,14.51,4.53,16.1,-.13,.39,[163,148,83],{c:lime,p:FACE.brick},.12);
        lineTrees(T,[-26,7],[-24,22],5,1.73);
        districts(T,{...c.house,w:6.12,d:5.16,h0:2.48},{trees:30,rows:2,fill:56,inset:2.49,gap:.62});
    },
    small(T, c) { std(T, c, { loop: rect(35, 30, 6), gates: [S, N, E, W], street: T => T.grid([-18, 0, 18], [-14, 1, 16], .8, 0, 1.5), marks: T => { c.pal(T, 9, -14, 14); L.temple(T, -9, -14, 11); T.plaza(-9, 8, 5, 4, 0, [230, 216, 184]); L.kurgan(T, T.v % 2 ? 47 : -47, 10, 6, { door: true }); L.kurgan(T, T.v % 2 ? 46 : -46, -6, 4, { door: true }); } }); },
    camp(T, c) { std(T, c, { loop: rect(21, 19, 4), gates: [S], street: T => T.grid([0], [2], 1), marks: T => { L.temple(T, 0, -9, 10); L.kurgan(T, 32, -8, 5, { door: true }); } }); },
};
// 希腊城邦：随地势弯的城墙、神庙、柱廊广场、半圆剧场；400 年以后换成砖石圆顶教堂
const GREECE = {
    era: 400, soil: [200, 176, 132], road: [218, 198, 156], hill: [148, 142, 88], wall: { t: 2.6, h: 5, c: [212, 196, 162], fc: [184, 166, 134], c2: [194, 176, 140] }, tower: { every: 14, s: 4.8, h: 6.6, c: [214, 198, 164], fc: [182, 164, 132] }, gate: { w: 6.4, d: 5, h: 6.4, c: [214, 198, 164], fc: [182, 164, 132], kind: 'twin', shape: 'square', ts: 4.6 }, house: grHouse, trees: [[24, OLIVE], [10, [68, 96, 50], 'cypress', { r: 1.3 }]],
    town(T, c, rx, ry, k) { const q = T.v % 2 ? -1 : 1; std(T, c, { loop: blob(rx, ry, T.v % 3 === 2 ? 8 : 12, .16, T.rnd), gates: T.v % 2 ? [S, N, E] : [S, E, W], street: T => T.v % 3 === 1 ? T.grid([-22 * k, -8 * k, 8 * k, 22 * k], [-8 * k, 10 * k], .8, .16 * q) : T.organic([0, 4], [S, N, E, W, 2.4], 6, .8), marks: T => { if (T.early) { T.v % 2 ? L.acropolis(T, -12 * k * q, -13 * k, 14 * k, 8.4 * k) : L.temple(T, -10 * k * q, -14 * k, 16 * k, .1); L.theatre(T, 17 * k * q, -11 * k, 8.4 * k, S); T.plaza(4 * k * q, 6 * k, 6 * k, 4.4 * k, 0, [230, 216, 182]); L.stoa(T, 4 * k * q, .4 * k, 13 * k, 2.8, 0); L.stoa(T, -3.4 * k * q, 6 * k, 9 * k, 2.8, PI / 2); } else { L.byzDome(T, -9 * k * q, -13 * k, 14 * k, { c: [206, 156, 118], dome: [178, 104, 72] }); L.byzDome(T, 17 * k * q, 9 * k, 9 * k, { c: [206, 156, 118], dome: [178, 104, 72] }); T.plaza(4 * k * q, 5 * k, 5 * k, 4 * k, 0, [230, 216, 182]); L.castle(T, 19 * k * q, -13 * k, 11 * k, { c: [212, 196, 162], troof: null, keep: false }); } } }); },
    big(T, c) { c.town(T, c, 52, 46, 1.15); },
    mid(T, c) {
        if(T.early){
            // 佩尔加蒙、以弗所。上城用层台，剧场顺坡而下，柱廊夹住下城的长街。
            const loop=[[-45,3],[-37,-21],[-20,-34],[11,-40],[32,-23],[42,-6],[36,22],[13,37],[-16,31],[-36,22]];
            T.grid([-26,-12,2,16,29],[-17,-3,11,24],.98,-.28);
            T.path([[-42,19],[-14,12],[8,5],[35,-13]],1.56);
            ramparts(T,loop,[[-41,16],[4,-39],[40,-8],[6,36]],{color:c.wall.c,earth:c.soil,h:4.1,cover:.71,edge:(x,y)=>x> -21||y< -32});
            terrace(T,7,-16,32.33,17.28,-.24,3.46,[185,163,119],4);
            T.reserve(7,-16,16.74,9.16,-.24);
            sanctuary(T,7,-16,19.61,8.66,-.24,{roof:[203,156,99],height:5.47,base:4.55});
            L.theatre(T,-14,-5,12.07,1.95,{c:marble});
            T.plaza(10,12,13.3,8.36,-.27,c.road);
            L.stoa(T,9,3,29.84,4.42,-.27,{roof:terracotta});
            L.stoa(T,13,20,22.31,4.61,-.27);
            L.marketSquare(T,10,12,7.32,4.84,-.27,marble);
            L.stoa(T,-22,17,16.51,3.92,-.28);
            lineTrees(T,[-30,12],[-28,-11],7,1.81);
        } else {
            T.organic([-4,6],[S,W,N,E,.82,-2.35,-.66],8,.95);
            ramparts(T,blob(47,42,13,.115,T.rnd),[[8,38],[-44,6],[-12,-40],[39,-8]],{color:lime,earth:c.soil,spacing:10.58,h:4.94,edge:(x,y)=>y>33&&x> -24||x>38&&y< -16});
            L.citadelTell(T,17,-13,13.4,{c:[181,155,119]});
            cloister(T,-12,-8,24.77,20.72,.07,{depth:3.05,tree:false});
            L.byzDome(T,-12,-8,13.68,{c:marble,dome:[161,94,62]});
            L.marketSquare(T,0,12,9.16,5.79,-.13);
            L.stoa(T,1,21,21.67,4.13,-.13,{roof:terracotta});
            L.crossDome(T,20,10,11.88,{c:marble,roof:[152,75,47]});
            L.church(T,-22,10,12.02,{roof:[176,86,50],rot:.13});
        }
        districts(T,{...c.house,w:5.88,d:4.97,h0:2.46},{trees:35,fill:62,rows:2,inset:2.62,gap:.66});
    },
    small(T, c) { c.town(T, c, R(T, 35, 38), R(T, 31, 34), .8); },
    camp(T, c) { std(T, c, { loop: blob(26, 22, 10, .15, T.rnd), gates: [S], street: T => T.organic([0, 4], [S, E, W], 3, .75), marks: T => T.early ? L.temple(T, T.v % 2 ? 4 : -4, -8, 12) : L.byzDome(T, 0, -8, 10, { c: [206, 156, 118], dome: [178, 104, 72] }) }); },
    pass: { trees: 14, marks: (T, at) => T.early ? L.temple(T, ...at(8, 0), 8, PI / 2) : L.byzDome(T, ...at(8, 0), 7, { dome: [178, 104, 72] }) },
};
// 色雷斯：石墙山城、草顶大屋，城外一片蜂巢古冢
const THRACIAN = {
    soil: [168, 146, 104], road: [190, 166, 122], hill: [106, 122, 64], wall: { t: 3.4, h: 4.8, c: [184, 172, 144], fc: [154, 142, 116], c2: [148, 118, 80] }, tower: { every: 17, s: 5, h: 6.4, c: [186, 174, 146], fc: [152, 140, 114] }, gate: { w: 6.6, d: 5, h: 5.8, c: [186, 174, 146], fc: [152, 140, 114], roof: [158, 128, 78], kind: 'gable' }, house: H('apsed', 6.6, 4.6, [[[160, 130, 78], 5], [[142, 116, 70], 3]], [196, 166, 122], 1.8, 1.9), trees: [24, [78, 108, 50]],
    town(T, c, rx, ry, k) { const q = T.v % 2 ? -1 : 1; std(T, c, { loop: blob(rx, ry, 11, .13, T.rnd), gates: [S, -.4 * q + (q > 0 ? 0 : PI)], street: T => T.organic([0, 3], [S, E, W, N, 2.4], 5, .85), marks: T => { L.columnHall(T, -4 * q, -12 * k, 14 * k, { c: [196, 182, 152] }); T.disc(12 * k * q, 2, 4 * k, [206, 184, 138]); T.F.box(12 * k * q, 2, 1, 1, 0, (u, v) => Math.hypot(u, v) < 1 ? [1.2, 214, 200, 168] : null); for (const [x, y, r] of [[-46, 14, 7], [-50, -4, 5], [-41, 28, 4.4], [47, -20, 5.4], [50, -6, 3.8]]) L.kurgan(T, x * k * q * 1.05, y * k, r * k, { door: true, ring: true }); } }); },
    big(T, c) { c.town(T, c, 50, 44, 1.2); }, mid(T, c) { c.town(T, c, 44, 39, 1.1); }, small(T, c) { c.town(T, c, 34, 30, 1); }, camp(T, c) { c.town(T, c, 24, 21, .72); },
};
export default { ROMA, LATIN, SICILIANS, FRANKS, BRITONS, CELTS, GERMANIC, SAXONS, VIKINGS, DANES, VARANGIANS, SLAVIC, POLES, LITHUANIANS, BOHEMIANS, BURGUNDIANS, BULGARIANS, MAGYAR, HUNS, CUMAN, GOTHS, SPANISH, PORTUGUESE, ATHENIANS, SPARTANS, MACEDONIAN, GREECE, THRACIAN };
