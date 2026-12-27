/** 非洲、美洲 */
import { rect, ring, blob, turn, shift, FACE, noise, hash } from './town.mjs';
import * as L from './landmarks.mjs';
import { std, E, S, W, N, H, R, inner, fillIn, pond, plot, THATCH } from './plan.mjs';
import { land, grove, channel, basin, bridge, districts, lineTrees } from './grand/land.mjs';
import { ramparts, terrace, sanctuary, cloister, marble, lime, villa, adobe } from './grand/masonry.mjs';
const PI = Math.PI, TAU = PI * 2, mul = (c, m) => c.map(v => v * m);
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const stake = { t: 1.2, h: 3.6, c: [138, 106, 70], top: 'stake' }, stakeGate = { w: 5, d: 3.2, h: 4, c: [134, 102, 66], fc: [118, 90, 60], roof: [160, 130, 80], kind: 'gable' };

// 柏柏尔、迦太基：红土卡斯巴收分角塔、绿瓦清真寺方宣礼塔；早期（700 年以前）大城有圆形军港
const BERBER = {
    era: 700, soil: [204, 154, 108], road: [220, 176, 130], hill: [162, 136, 90], wall: { t: 3.2, h: 5.4, c: [198, 128, 86], fc: [174, 104, 68], c2: [184, 118, 80] }, tower: { every: 12, s: 4.4, h: 6.4, c: [200, 130, 88], fc: [172, 102, 66] }, gate: { w: 8, d: 5.4, h: 7, c: [200, 130, 88], fc: [176, 106, 70], kind: 'twin', shape: 'square', ts: 4.4 }, house: { ...H('court', 6.8, 6, [[[206, 146, 102], 5], [[222, 176, 132], 3], [[234, 214, 182], 2]], [190, 124, 84], 2.4), yard: [92, 118, 56] }, trees: [24, [86, 116, 52], 'palm'],
    pun: { wall: { t: 3.4, h: 6, c: [224, 208, 176], fc: [200, 180, 146], c2: [206, 188, 152] }, tower: { every: 13, s: 5, h: 7.4, c: [226, 210, 178], fc: [198, 178, 144] }, gate: { w: 7, d: 5, h: 7.2, c: [226, 210, 178], fc: [198, 178, 144], kind: 'twin', shape: 'square', ts: 5 }, house: H('flat', 6, 5, [[[232, 216, 184], 5], [[212, 178, 132], 3]], [226, 206, 170], 2.6) },
    town(T, c, rx, ry, k) { const q = T.v % 2 ? -1 : 1, p = T.early ? c.pun : {}; std(T, c, { ...p, loop: T.v % 3 === 1 ? rect(rx - 3, ry - 2, 6) : blob(rx, ry, 14, .08, T.rnd), gates: [S, N, E, W], street: T => T.organic([0, 5], [S, N, E, W, .7, 2.4], 7, .75), marks: T => { if (T.early) { if (k > 1.05) { L.cothon(T, 27, 22, 9.4); T.water([[27, 30], [33, 30], [34, 48], [26, 48]], [64, 112, 124]); T.reserve(30, 38, 4, 9); } L.acropolis(T, -8 * k * q, -14 * k, 14 * k, 8.6 * k); L.temple(T, 14 * k * q, -6 * k, 11 * k, 0, { roof: [214, 178, 132] }); return; } L.mosqueCourt(T, -4 * k * q, -9 * k, 20 * k, { c: [224, 202, 164], roof: [84, 136, 98], gable: true, dome: [84, 136, 98], tip: [84, 136, 98], mh: 12 }); L.kasbah(T, 22 * k * q, -15 * k, 11 * k); L.bazaar(T, [-20 * k, 10 * k], [6 * k, 12 * k], 3, [200, 140, 96]); } }); },
    big(T, c) { c.town(T, c, 53, 47, 1.12); },
    mid(T, c) {
        const red=[181,98,61], green=[65,121,88], palm=[79,115,54];
        if(T.early){
            // 迦太基的中城年代已入罗马时期。比尔萨高地的广场、浴场与南侧圆港分开布置。
            const loop=[[-42,-16],[-23,-34],[4,-37],[31,-26],[38,-3],[36,18],[22,32],[-5,38],[-31,29],[-43,8]];
            T.grid([-30,-16,-1,13,25],[-23,-10,4,18,29],1.06,.21);
            ramparts(T,loop,[[-42,-3],[-12,-36],[-6,37],[36,1]],{color:[190,156,112],earth:[190,157,108],
                h:4.22,edge:(x,y)=>x<18&&y<28,exits:0,skip:(x,y)=>x>17&&y>8});
            basin(T,[[11,-36],[31,-26],[38,-3],[36,18],[22,32],[-5,38],[-28,42],[-3,53],[53,42],[59,-37]],[55,113,129],24);
            terrace(T,-9,-12,29,19,.16,2.58,lime);
            T.reserve(-9,-12,15.21,10.43,.16);
            sanctuary(T,-9,-13,18.8,9.73,.16,{roof:[181,105,65],base:3.64});
            L.stoa(T,-10,2,24,3.61,.16);
            L.arena(T,-18,15,18.88,13.64,.2,{c:marble,h:4.36});
            cloister(T,18,-11,17.76,16.32,.17,{depth:3.42,tile:red,tree:false});
            for(const x of [15,21])T.dome(x,-11,2.84,3.48,[196,143,99],.82,{c:marble,p:FACE.arcade});
            const oldLift=T.F.lift;
            T.F.lift=(x,y)=>y>20&&Math.abs(x-20)<2.74?-4:0;
            L.cothon(T,20,14,10.63);
            T.F.lift=oldLift;
            basin(T,[[17.32,21],[22.68,21],[23,25],[27,25],[32,31],[15,35],[15,26],[17.32,26]],[56,111,127]);
            T.reserve(23,29,8.47,6.61);
            for(const [x,y,a] of [[22,29,1.22],[32,29,-.61],[42,16,1.28],[44,3,.24]])L.boat(T,x,y,7.66,a,{sail:marble});
            lineTrees(T,[-7,23],[5,19],4,1.74);
            districts(T,{...villa,w:5.42,d:3.84},{fill:46,trees:32,rows:2,inset:2.64});
        } else {
            const ochre=T.v===1;
            const loop=ochre?[[-44,-17],[-30,-35],[-5,-37],[26,-33],[42,-15],[43,12],[27,30],[-8,37],[-33,30],[-44,4]]:blob(47,42,15,.104,T.rnd);
            T.organic([-5,4],[N,S,E,W,.71,-.58,-2.44,2.63],10,.92);
            ramparts(T,loop,[[-4,36],[42,5],[-9,-36],[-43,-2]],{color:ochre?[181,100,61]:[206,165,112],
                earth:ochre?[187,124,74]:[191,153,106],h:4.88,t:2.73,spacing:10.42,cover:ochre?.35:.54,
                edge:(x,y)=>ochre?y> -6||x< -41&&y> -24:x< -42&&y<10||x< -19&&y>37,skip:(x,y)=>!ochre&&Math.abs(x-10-y*.13)<3.35});
            if(ochre){
                L.kasbah(T,18,-13,19.32,{c:red});
                T.block(18,-13,12.62,11.03,0,4.13,[146,74,44],{c:red,p:FACE.arcade},.22);
                for(const y of [-18,-8])T.roof(18,y,14,3.24,0,5.42,1.08,[151,66,37],'hip',{c:lime,p:FACE.arcade});
                for(const x of [12,24])T.roof(x,-13,7.11,3.07,S,5.42,1.05,[161,77,43],'hip',{c:lime,p:FACE.arcade});
                T.block(18,-13,5.43,2.96,0,4.3,[79,139,125]);
                L.mosqueCourt(T,-11,-12,21.84,{c:[211,161,105],gable:true,roof:[163,76,43],dome:[197,131,65],mh:14.51});
                L.marketSquare(T,-4,10,13.96,7.68,-.09,[211,154,90]);
                L.bazaar(T,[-25,-4],[-22,17],3.38,[159,81,46]);
                L.bazaar(T,[-15,21],[7,21],3.14,[149,71,43]);
                T.plaza(21,11,7.7,9.06,0,[124,137,64]);
                basin(T,[[18,6],[24,6],[24,16],[18,16]],[67,125,108]);
                for(const x of [15,27])for(const y of [5,11,17])T.tree(x,y,2.13,palm,'palm');
            } else {
                channel(T,[[3,-55],[6,-23],[10,-4],[11,18],[17,49]],2.18,[69,118,101]);
                for(const [x,y] of [[7,-17],[10,2],[12,20]])bridge(T,x,y,8.89,3.03,-.21);
                L.mosqueCourt(T,-11,-8,25.53,{c:marble,gable:true,roof:green,dome:green,tip:green,mh:13.94});
                cloister(T,22,-8,14.14,17.43,-.12,{tile:[88,134,83],depth:2.81});
                L.bazaar(T,[-27,9],[4,12],3.35,[161,105,62]);
                L.marketSquare(T,-8,20,9.67,5.53,.07,c.road);
                L.kasbah(T,24,13,12.48,{c:[183,123,72]});
            }
            districts(T,{...adobe,w:5.62,d:4.39,roof:ochre?[[[181,100,64],4],[[212,144,91],4],[[204,167,119],2]]:adobe.roof},
                {fill:68,trees:27,rows:2,inset:2.88,gap:.57,skip:.04});
        }
    },
    small(T, c) { c.town(T, c, 37, 33, .8); },
    camp(T, c) { std(T, c, { loop: blob(26, 22, 9, .12, T.rnd), gates: [S], street: T => T.organic([0, 4], [S, E, W], 3, .75), marks: T => { L.kasbah(T, -8, -6, 10); L.kasbah(T, 8, -8, 7.4); } }); },
    pass: { trees: 5, marks: (T, at) => L.kasbah(T, ...at(8, 0), 7) },
};
// 埃塞俄比亚：成排方尖碑、岩凿十字教堂、圆草屋、石围
const ETHIOPIANS = {
    era: 1000, soil: [190, 146, 102], road: [208, 168, 122], hill: [136, 132, 72], wall: { t: 2, h: 3.4, c: [174, 154, 126], fc: [146, 126, 100], c2: [156, 136, 108], top: 'walk' }, tower: null, gate: { w: 5.4, d: 4, h: 4.6, c: [176, 156, 128], fc: [146, 126, 100], roof: [164, 134, 80], kind: 'gable' }, house: H('round', 5.8, 5.8, [[[168, 138, 82], 5], [[150, 122, 74], 3]], [186, 152, 112], 2, 1.9), trees: [24, [92, 116, 54]],
    town(T, c, rx, ry, k) { const q = T.v % 2 ? -1 : 1; std(T, c, { loop: blob(rx, ry, 14, .1, T.rnd), gates: [S, E, W], street: T => T.organic([0, 6], [S, E, W, N, 2.4], 5, .85), marks: T => { T.plaza(-9 * k * q, -14 * k, 11 * k, 5 * k, 0, [204, 172, 126]); T.res.pop(); T.reserve(-9 * k * q, -14 * k, 11 * k, 6 * k); [13, 10, 8, 6.4, 5].forEach((h, i) => L.obelisk(T, (-9 * q - 8 + i * 4) * k, -14 * k + (i & 1) * 2, 1.5, h * k + 1)); L.columnHall(T, -12 * k * q, 5 * k, 11 * k, { c: [196, 170, 134] }); if (!T.early) { L.rockChurch(T, 14 * k * q, -6 * k, 13 * k); L.rockChurch(T, 18 * k * q, 12 * k, 8 * k); } } }); },
    big(T, c) { c.town(T, c, 50, 45, 1.2); }, mid(T, c) { c.town(T, c, 46, 40, 1.1); }, small(T, c) { c.town(T, c, 36, 32, .92); },
    camp(T, c) { std(T, c, { loop: blob(27, 24, 12, .1, T.rnd), gates: [S], street: T => T.organic([0, 2], [S, E, W], 3, .75), marks: T => { L.obelisk(T, 0, -9, 1.4, 9); L.obelisk(T, 5, -8, 1.2, 6); T.reserve(2, -9, 5, 3); if (!T.early) L.rockChurch(T, -11, -2, 8); } }); },
};
// 非洲苏丹带与班图：泥砖大清真寺带木桩、圆锥谷仓、圆院落
const AFRICA = {
    era: 1000, soil: [204, 158, 108], road: [218, 180, 130], hill: [164, 142, 86], wall: { t: 2.6, h: 4.2, c: [196, 146, 96], fc: [174, 124, 78], c2: [186, 138, 90] }, tower: { every: 15, s: 4.4, h: 5, c: [198, 148, 98], fc: [172, 122, 76], shape: 'round', roof: 'cone', rc: [190, 142, 92], rk: .7 }, gate: { w: 6, d: 4.4, h: 5.4, c: [198, 148, 98], fc: [172, 122, 76], kind: 'twin', ts: 3.8, troof: 'cone', roof: [190, 142, 92] }, house: H('flat', 6, 5, [[[206, 156, 104], 5], [[190, 140, 92], 3]], [186, 136, 88], 2.3), hut: H('round', 5.2, 5.2, [[[172, 140, 82], 1]], [190, 142, 94], 2, 1.7), trees: [16, [104, 122, 58], 'round', { r: 1.8 }],
    town(T, c, rx, ry, k) { const q = T.v % 2 ? -1 : 1; std(T, c, { loop: blob(rx, ry, 14, .09, T.rnd), gates: [S, E, W], house: T.early ? c.hut : c.house, street: T => T.organic([0, 6], [S, E, W, N, 2.4], 6, .85), marks: T => { if (T.early) { inner(T, shift(ring(9 * k, 8 * k, 18), -4 * q, -9 * k), { wall: { ...c.wall, t: 1.4, h: 3.4 } }, []); T.house(-4 * q, -9 * k, 9 * k, 9 * k, 0, { ...c.hut, rh: 2.6 }, .5); T.reserve(-4 * q, -9 * k, 10 * k, 9 * k); } else { L.mudMosque(T, -2 * q, -9 * k, 21 * k); T.plaza(-2 * q, 3 * k, 9 * k, 4.4 * k, 0, [218, 180, 130]); } for (let i = 0; i < 6; i++) L.granary(T, (17 + (i % 3) * 3.6) * k * q, (12 + (i / 3 | 0) * 3.8) * k, 1.4); T.reserve(20.6 * k * q, 14 * k, 6 * k, 4 * k); } }); },
    big(T, c) { c.town(T, c, 50, 45, 1.2); }, mid(T, c) { c.town(T, c, 46, 41, 1.1); }, small(T, c) { c.town(T, c, 36, 32, .92); },
    camp(T, c) { std(T, c, { loop: ring(26, 24, 24), gates: [S], wall: { ...stake, h: 2.4 }, tower: null, gate: null, street: T => T.street([0, 0], [0, 30], 1), fill: null, marks: T => { L.corral(T, 0, 0, 7.4, { n: 15 }); T.rings(c.hut, 0, 0, [[13, 10], [20.5, 17]], { open: S, squash: .94 }); for (let i = 0; i < 3; i++) L.granary(T, 31 + (i & 1) * 3, -8 + i * 4, 1.4); } }); },
};
// 墨西哥谷地：湖心岛城、堤道、双庙金字塔、浮园；寨子是易洛魁长屋木栅
const AMERICA = {
    soil: [204, 188, 152], road: [226, 214, 186], hill: [124, 130, 72], wall: null, tower: null, gate: null, house: { ...H('court', 6.6, 5.8, [[[232, 222, 200], 5], [[214, 178, 138], 3]], [226, 212, 184], 2.1), yard: [96, 122, 56] }, trees: [16, [82, 116, 52]],
    town(T, c, r, k) { const lake = r * 1.32; std(T, c, { loop: rect(r * .92, r * .84, 7), gates: [S, N, E, W], wall: null, wear: 1, exits: false, street: T => { T.grid([-r * .46, 0, r * .46], [-r * .42, 0, r * .42], .9, 0, 1.6); T.street([-r * .70, -r], [-r * .68, r], 1.0, 'canal'); T.street([r * .70, -r], [r * .68, r], 1.0, 'canal'); T.street([-r, r * .62], [r, r * .6], 1.0, 'canal'); }, under: T => { const P = rect(r * .92, r * .84, 7); T.F.ground((x, y) => { let inP = T.sd(x, y) < .8, d = Math.hypot(x / lake, y / (lake * .94)) + (noise(x / 9, y / 9, 5) - .5) * .16; if (inP || d > 1) return null; if (Math.abs(x) < 1.5 || Math.abs(y) < 1.5) return [214, 200, 166, .98]; return d > .96 ? [150, 150, 104, .8] : [74, 124, 126, .94]; }); }, marks: T => { const w = r * .38; T.plaza(0, 0, w, w * .9, 0, [230, 220, 194]); const P = rect(w, w * .9); for (let i = 0; i < 4; i++) T.wallSeg(P[i], P[(i + 1) % 4], { t: 1, h: 1.7, c: [224, 212, 184], top: 'walk' }); T.res.length = 0; T.reserve(0, 0, w + 1, w + 1); L.stepPyramid(T, 0, -w * .28, w * 1.04, { twin: true, h: 9.4 * k, n: 4 }); L.stepPyramid(T, -w * .72, w * .40, w * .34, { h: 3.6, n: 3 }); L.stepPyramid(T, w * .72, w * .40, w * .34, { h: 3.6, n: 3 }); L.ballcourt(T, 0, w * .66, w * .60, 0); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) L.chinampas(T, x * r * 1.02, y * r * .52, 13 * k, 15 * k); L.boat(T, r * .9, r * 1.0, 5, .4); L.boat(T, -r * .6, -r * 1.02, 5, -.2); } }); },
    big(T, c) { c.town(T, c, 47, 1.1); },
    mid(T, c) {
        // 特诺奇提特兰，三条堤道通北、西、南。圣区东侧的双殿各有一道台阶。
        // https://lugares.inah.gob.mx/es/fut-cultura/6527
        const water=[56,119,124], stone=[210,198,165], white=[235,223,195];
        const loop=[[-39,-14],[-35,-27],[-12,-33],[3,-35],[20,-31],[37,-21],[40,-4],[36,18],[26,28],[3,35],[-21,32],[-37,21]];
        T.grid([-32,-17,0,17,32],[-25,-16,2,17,25],.95,0,1.49);
        land(T,loop,{earth:c.soil,pave:c.road,gates:[N,W,S],cover:0,exits:0,edge:()=>false});
        channel(T,[[-25,-33],[-24,0],[-25,35]],1.8,water);
        channel(T,[[25,-33],[25,33]],1.83,water);
        channel(T,[[-43,-20],[41,-20]],1.5,water);
        channel(T,[[-44,20],[41,20]],1.73,water);
        T.F.ground((x,y)=>{
            const d=T.sd(x,y);
            if(d<=0||d>23)return null;
            const k=.86+.22*noise(x*.45,y*3,16)+.06*Math.cos(x*.3+y*4);
            const fade=Math.min(1,Math.max(0,(22-d-4*noise(x/4,y/5,7))*.093));
            return [water[0]*k,water[1]*k,water[2]*k,fade*.98];
        });
        for(const [x,y,a] of [[0,-41,S],[0,41,S],[-46,1,0]]){
            bridge(T,x,y,19.32,4.43,a,{rise:.23,col:stone});
            for(const q of [-1,1])T.tree(x*.76+(a?q*3.28:0),y*.73+(a?0:q*3.24),1.34,[93,124,61]);
        }
        for(const y of [-20,20])for(const x of [-15,0,16])bridge(T,x,y,6.79,2.73,S,{wood:true});
        for(const x of [-24,25])for(const y of [-10,1,13])bridge(T,x,y,7.39,2.97,0,{wood:true});
        for(const [x,y,w,d] of [[-41,-14,10.3,10.32],[-40,15,13,15.46],[40,-12,10.4,15.46],[40,13,10.4,10.32],[-16,35,15.56,10.3],[15,35,13,10.33]]){
            L.chinampas(T,x,y,w,d);
            T.reserve(x,y,w*.51,d*.51);
            for(let i=0;i<3;i++)T.tree(x-w*.5+1.54+i*2.59,y-d*.5+2.34,1.27,[79,119,61]);
        }
        T.plaza(0,-1,19.19,15.47,0,white,.96,2.1);
        T.walls({wall:{t:1.08,h:1.71,c:stone,top:'walk'},skip:(x,y)=>Math.abs(x)<2.56||Math.abs(y-1)<2.53},shift(rect(19,15),0,-1),[]);
        for(let i=0;i<4;i++)T.block(8,-2,16.83-2.74*i,21.2-2.91*i,0,(i+1)*2.18,
            [207+i*6,189+i*7,151+i*9],{c:[183,149,109],p:FACE.brick},.28);
        for(const [y,color] of [[-5.27,[51,110,148]],[1.29,[168,53,36]]]){
            for(let i=0;i<16;i++)T.block(-5.83+i*.63,y,.75,4.36,0,.51+i*.55,i%2?marble:stone);
            T.block(8,y,6.34,4.79,0,11.28,white,{c:marble,p:FACE.gate},.12);
            T.roof(8,y,6.71,5.18,0,11.54,1.72,color,'hip',{c:color,p:0});
            T.block(8,y,4.04,.54,0,13.44,white);
        }
        L.ballcourt(T,-12,0,14.47,S);
        for(const x of [-32,32])for(const y of [-13,11]){
            T.reserve(x,y,3.87,5.94);
            T.block(x,y,7.53,10.71,0,1.86,[193,161,108],{c:stone,p:FACE.brick},.26);
            for(const dy of [-2.51,2.51])T.roof(x,y+dy,6.43,4.69,0,2.35,1.77,[169,116,64],'hip',{c:stone,p:FACE.house});
        }
        L.stepPyramid(T,-5,-11,6.21,{h:3.49,n:3});
        L.stepPyramid(T,-4,9,6.05,{h:3.27,n:3});
        for(const [x,y] of [[-32,-23],[-32,24],[28,-24],[29,24]]){
            T.block(x,y,4.51,3.62,0,1.92,[212,169,118],{c:stone,p:FACE.house},.17);
            T.tree(x-2.1,y+1.27,1.4,[77,103,41]);
        }
        for(const [x,y,a] of [[-41,7,1.28],[-28,-34,-.38],[-10,-40,.32],[30,-30,.42],[45,2,1.4],[33,30,-.86],[-29,32,.45]])L.boat(T,x,y,6.41,a,{k:.18});
        districts(T,{...c.house,w:5.59,d:4.42,h0:2.22},{trees:38,fill:66,rows:2,gap:.65,skip:.05,inset:1.12});
    },
    small(T, c) { c.town(T, c, 34, .82); },
    camp(T, c) { std(T, c, { soil: [160, 134, 94], loop: blob(29, 25, 14, .08, T.rnd), gates: [S], wall: stake, gate: stakeGate, street: T => T.street([0, 0], [0, 32], 1), fill: null, marks: T => { inner(T, blob(26, 22, 14, .05, T.rnd), { wall: { ...stake, h: 3 } }, []); const lh = H('long', 16, 5, [[[176, 146, 100], 4], [[156, 128, 90], 3]], [152, 120, 82], 2, 2.6); for (const [x, y, w, a] of [[-11, -11, 17, .12], [10, -11, 15, -.1], [-12, -1, 15, .05], [11, 0, 17, .08], [-9, 9, 15, -.08], [11, 11, 12, .1]]) T.house(x, y, w, 5, a, lh, .5); plot(T, 38, 8, 9, 13, .1, [132, 140, 66]); plot(T, -38, -6, 9, 13, -.1, [142, 138, 70]); }, trees: [10, [74, 106, 48]] }); },
};
// 玛雅：阶梯金字塔带顶冠、球场、白路、丛林里没有城墙
const MAYANS = {
    soil: [192, 178, 140], road: [234, 226, 204], hill: [72, 106, 48], wall: null, tower: null, gate: null, house: H('oval', 5.6, 4, [[[172, 142, 86], 6], [[154, 126, 76], 3]], [206, 188, 150], 1.4, 1.4), trees: [110, [58, 100, 42], 'round', { r: 1.9 }],
    town(T, c, r, k) { const q = T.v % 2 ? -1 : 1; std(T, c, { loop: blob(r, r * .92, 13, .12, T.rnd), gates: [S, N, E, W], wall: null, inner: .62, wild: .35, exits: false, street: T => { T.path([[0, 0], [r * .8 * q, -r * .42]], 1.3); T.path([[0, 4], [-r * .7 * q, r * .5]], 1.3); T.path([[0, 0], [2, r * .8]], 1.3); }, fill: null, under: T => T.F.ground((x, y) => { let d = 1e9; for (const s of T.streets) { const ex = s.b[0] - s.a[0], ey = s.b[1] - s.a[1], t = Math.max(0, Math.min(1, ((x - s.a[0]) * ex + (y - s.a[1]) * ey) / (ex * ex + ey * ey))); d = Math.min(d, Math.hypot(x - s.a[0] - ex * t, y - s.a[1] - ey * t)); } return d < 1.3 ? [236, 228, 206, .95] : null; }), marks: T => { T.plaza(0, -2 * k, 15 * k, 11 * k, 0, [228, 218, 192]); T.res.pop(); T.reserve(0, -4 * k, 16 * k, 14 * k); L.stepPyramid(T, 0, -15 * k, 18 * k, { n: 6, h: 12 * k, comb: true, c: [214, 202, 174] }); L.stepPyramid(T, -13 * k, 0, 8 * k, { n: 4, h: 5, c: [214, 202, 174] }); T.block(13 * k, -1, 5 * k, 13 * k, 0, 2.6, [218, 206, 178], { c: [204, 188, 156], p: FACE.gate }); L.ballcourt(T, 1, 5 * k, 11 * k, 0); L.stepPyramid(T, r * .82 * q, -r * .44, 11 * k, { n: 5, h: 8 * k, comb: true, c: [214, 202, 174] }); L.stepPyramid(T, -r * .72 * q, r * .52, 9 * k, { n: 4, h: 5.4, c: [214, 202, 174] }); T.scatter(c.house, 24 * k | 0, { inset: 1, pad: 1.4 }); } }); },
    big(T, c) { c.town(T, c, 53, 1.25); }, mid(T, c) { c.town(T, c, 48, 1.12); }, small(T, c) { c.town(T, c, 38, .92); },
    camp(T, c) { std(T, c, { loop: blob(28, 25, 12, .12, T.rnd), gates: [S], wall: stake, gate: stakeGate, street: T => T.street([0, 0], [0, 30], 1), fill: null, marks: T => { L.stepPyramid(T, 0, -8, 12, { n: 4, h: 6, c: [214, 202, 174] }); T.scatter(c.house, 16, { inset: 2, pad: 1 }); }, trees: [30, [58, 100, 42], 'round', { r: 1.6 }] }); },
};
// 印加：梯田环抱、锯齿巨石墙、坎查院落、梯形广场、山顶太阳庙
const INCA = {
    soil: [178, 154, 112], road: [200, 178, 136], hill: [130, 132, 76], wall: { t: 2.2, h: 4.4, c: [184, 176, 158], fc: [156, 148, 130], c2: [166, 156, 134], top: 'walk' }, tower: null, gate: { w: 5.4, d: 4, h: 5.4, c: [186, 178, 160], fc: [156, 148, 130], roof: [168, 138, 80], kind: 'hip', rh: 2.4 }, house: null, trees: [10, [96, 118, 56]],
    town(T, c, r, k) { std(T, c, { loop: blob(r, r * .90, 12, .08, T.rnd), gates: [S, E, W], wall: null, inner: .84, wild: .12, street: T => { T.street([0, 0], [0, 60], 1.2); T.street([0, 2], [60, 8], 1); T.street([0, 2], [-60, 8], 1); }, fill: null, marks: T => { L.andenes(T, 0, -r * .18, r * 1.10, r * .92, 5, -PI + .1, -.1); L.zigzag(T, -r * .52, r * .52, -r * .46, 5, { rows: 2 }); T.F.ground((x, y) => { const v = (y - 3 * k) / (8 * k), u = x / ((11 + v * 3) * k); return Math.abs(v) > 1 || Math.abs(u) > 1 ? null : [222, 202, 158, .97]; }); T.reserve(0, 3 * k, 14 * k, 8.4 * k); L.rotunda(T, 0, -r * .26, 3.6 * k, { h: 3, k: .5, c: [196, 188, 168], dome: [214, 172, 84] }); T.block(0, 3 * k, 4, 3, 0, 1.6, [206, 196, 172]); const sp = 11.6 * k; for (let i = -3; i <= 3; i++) for (let j = -1; j <= 3; j++) { const x = i * sp + (j & 1 ? 1.6 : 0), y = -r * .14 + j * sp * .92; if (T.sd(x, y) > -5.4 * k || T.reserved(x, y) || Math.abs(x) < 2.5 && y > 8 || T.F.zAt(x, y) > .1 || T.reserved(x, y - 4 * k) || T.reserved(x + 4 * k, y) || T.reserved(x - 4 * k, y)) continue; L.kancha(T, x, y, 10 * k, 9.2 * k); } } }); },
    big(T, c) { c.town(T, c, 50, 1.1); },
    mid(T, c) {
        // 库斯科，北侧折墙之下用石围院串联广场，南侧保留弧形基座和茅顶。
        const loop=[[-42,-10],[-32,-27],[-11,-37],[12,-36],[36,-23],[42,-5],[33,15],[18,32],[1,39],[-19,28],[-36,12]];
        T.path([[-36,-17],[0,1],[31,29]],1.72);
        T.path([[29,-16],[0,1],[-32,23]],1.63);
        T.street([1,1],[-7,39],1.45);
        land(T,loop,{earth:c.soil,pave:c.road,gates:[-2.6,-.62,.72,2.58],cover:.63,verge:7,wild:.14});
        // 台地沿脊线折转，东西坡长度、层数都不同，两端压低接回地面。
        T.F.box(-2,-24,59,31,0,(u,v,x,y)=>{
            const k=noise(x/5,y/4,3), h=noise(x/12,y/8,9);
            const dx=(u+4.3*Math.sin(v*.17))/47,dy=(v+3.6*Math.sin(u*.12)+u*.12)/19;
            const d=Math.hypot(dx,dy)+.084*(k-.5)+.12*(h-.54);
            if(d>1||y> -9.2+.042*x+2.31*Math.sin(.17*x)+k)return null;
            const q=(1-d)*5.74, cut=q-Math.floor(q)<.18;
            const m=.81+.27*noise(x,y,12);
            const color=cut?[179,158,115]:q%2>1?[142,141,69]:[111,129,64];
            return [Math.min(3.12,.48+Math.floor(q)*.64),...mul(color,m)];
        },{c:[149,129,89],p:FACE.brick});
        const previous=T.F.lift;
        T.F.lift=(x,y)=>1.47+1.62*Math.max(0,1-Math.abs(x)/28);
        L.zigzag(T,-25,21,-28.2,6,{rows:3,c:[164,157,132]});
        T.F.lift=previous;
        for(const [x,y] of [[-39,-12],[-35,-22],[-24,-36],[17,-40],[30,-33],[37,-24],[35,-12]])grove(T,x,y,2.34,4,4.04);
        for(const [x,y,w,d,a] of [[-20,-10,15,11,.26],[0,-13,19,10.36,-.08],[20,-11,15.16,11.22,-.26],[-27,3,13,10,.31],
            [26,2,14,11,-.28],[-19,15,15.8,10.97,.31],[-7,25,12,9.3,.5],[19,15,12.39,10.76,-.33]]){
            L.kancha(T,x,y,w,d,a,{roof:y>7?[169,122,62]:[153,105,51],c:[152,143,119]});
        }
        T.plaza(-1,3,14.62,7.27,-.03,[206,174,113],.95,2.93);
        for(const x of [-11,-5,4,10])T.roof(x,-5,5.61,3.18,-.07,2.81,1.57,[178,122,55],'hip',{c:lime,p:FACE.brick});
        L.kancha(T,3,32,10.33,7.51,-.41);
        L.kancha(T,-35,-5,11.56,8.22,.32);
        terrace(T,-1,3,5.92,4.86,-.06,1.92,[168,150,120],2);
        for(const [x,y,h] of [[-10,6,4.11],[6,5,4.27]])L.pole(T,x,y,h,[157,94,43]);
        T.reserve(6,21,6.47,9.87,-.22);
        T.drum(6,24,5.36,4.21,[169,152,115],{c:[153,139,115],p:FACE.brick},.36);
        T.block(5,19,10.44,10.76,-.24,4.41,[192,161,105],{c:[154,142,117],p:FACE.brick},.24);
        T.roof(5,18,13.76,8.91,-.24,6.35,3.52,[180,125,51],'hip',{c:lime,p:FACE.brick});
        T.roof(5,18,11.81,1.24,-.24,9.71,.69,[220,165,65],'hip');
        lineTrees(T,[-34,9],[-18,24],5,1.81);
        lineTrees(T,[32,11],[18,28],5,1.63);
        grove(T,-36,-4,2.34,5,4);
        grove(T,35,-6,1.93,5,3.5);
    },
    small(T, c) { c.town(T, c, 37, .84); }, camp(T, c) { c.town(T, c, 28, .70); },
    pass: { trees: 5, house: H('gable', 6.4, 4.2, [[[168, 138, 80], 1]], [184, 172, 148], 2, 2.2), marks: (T, at) => L.rotunda(T, ...at(8, 0), 3.4, { h: 3, k: .5, c: [196, 188, 168], dome: [214, 172, 84] }) },
};
// 穆伊斯卡：两圈高桩木栅、圆草屋、太阳神庙、圆湖
const MUISCA = {
    soil: [174, 146, 100], road: [196, 168, 122], hill: [90, 120, 60], wall: { ...stake, h: 5, t: 1.4, c: [170, 136, 92] }, tower: { every: 20, s: 2.4, h: 8, c: [150, 116, 74], f: 0 }, gate: { ...stakeGate, h: 5 }, house: H('round', 6.4, 6.4, [[[180, 148, 86], 5], [[160, 130, 78], 3]], [196, 162, 112], 2, 2.4), trees: [26, [74, 110, 50]],
    town(T, c, r, k) { const q = T.v % 2 ? -1 : 1; std(T, c, { loop: ring(r, r * .92, 34), gates: [E, W, S], street: T => T.radial(3, S, [], .9, 9 * k), fill: null, marks: T => { inner(T, ring(12 * k, 11 * k, 20), { wall: { ...c.wall, h: 4 }, gate: { ...c.gate, w: 4 } }, [S]); T.house(0, -1, 15 * k, 15 * k, 0, { ...c.house, rh: 4.6, roof: [[[204, 164, 86], 1]] }, .6); T.F.box(0, -1, .5, .5, 0, () => [12 * k, 236, 190, 80]); T.reserve(0, 0, 13 * k, 12 * k); L.obelisk(T, 0, 16 * k, .8, 5); T.scatter(c.house, 28 * k | 0, { inset: 3, pad: .9 }); const x = r * 1.24 * q, y = -r * .5; T.F.ground((X, Y) => { const d = Math.hypot(X - x, Y - y); return d > 8 * k ? null : d > 6.6 * k ? [118, 132, 74, .9] : [58, 116, 118, .96]; }, x, y, 9, 9); L.boat(T, x, y, 4.4, .2); for (let i = 0; i < 2; i++) plot(T, -r * 1.22 * q, -6 + i * 12, 9, 9, .1 * i, [120, 136, 64]); } }); },
    big(T, c) { c.town(T, c, 48, 1.3); }, mid(T, c) { c.town(T, c, 43, 1.15); }, small(T, c) { c.town(T, c, 35, 1); }, camp(T, c) { c.town(T, c, 26, .74); },
};
// 马普切：散开的大椭圆草屋、马蹄形祭场、壕沟山寨
const MAPUCHE = {
    soil: [152, 134, 88], road: [178, 156, 106], hill: [84, 114, 56], wall: null, tower: null, gate: null, house: H('oval', 9.4, 6.4, [[[162, 134, 80], 5], [[140, 116, 72], 4]], [150, 122, 76], 1.6, 2.2), trees: [44, [62, 96, 46], 'pine', { r: 1.8 }],
    camp(T, c, k = 1) { std(T, c, { loop: blob(29 * k, 26 * k, 12, .1, T.rnd), gates: [E], wall: null, inner: .5, wild: .4, exits: false, street: T => T.path([[0, 4], [20 * k, 8], [40 * k, 6]], .9), fill: null, marks: T => { const x = 3, y = 5; T.disc(x, y, 7.4 * k, [190, 164, 112]); for (let i = 0; i < 13; i++) { const a = .7 + i / 12 * (TAU - 1.4); T.house(x + Math.cos(a) * 8.6 * k, y + Math.sin(a) * 8 * k, 3, 2.2, a + PI / 2, { ...c.house, h0: 1, rh: .9 }, .4); } L.pole(T, x, y, 6.4, [150, 104, 66]); T.scatter(c.house, 8 * k | 0, { inset: 2, pad: 2.6 }); if (T.v % 2 === 0) { const P = shift(blob(11, 9, 11, .08, T.rnd), -24 * k, -22 * k); T.moat(1, 2, [120, 98, 64], P, false); inner(T, P, { wall: stake, gate: stakeGate }, [S]); T.house(-24 * k, -22 * k, 9, 6, .2, c.house, .5); } plot(T, 27 * k, -14 * k, 9, 10, .3, [128, 138, 64]); plot(T, -26 * k, 18 * k, 10, 8, -.2, [138, 138, 70]); } }); },
    small(T, c) { c.camp(T, c, 1.25); }, mid(T, c) { c.camp(T, c, 1.5); }, big(T, c) { c.camp(T, c, 1.6); },
};
// 图皮：几座巨大的弧形长屋围着中央广场，两圈木栅，林子里开出来的地
const TUPI = {
    soil: [186, 140, 92], road: [204, 160, 110], hill: [58, 102, 44], wall: { ...stake, h: 3.8 }, tower: null, gate: stakeGate, house: H('oval', 20, 7, [[[166, 136, 80], 5], [[148, 122, 74], 3]], [150, 120, 74], 1.8, 2.6), trees: null,
    camp(T, c, k = 1) { const n = k > 1.2 ? 8 : 4 + T.v % 3; std(T, c, { loop: ring(27 * k, 25 * k, 32), gates: [S, N], wear: 9, street: T => T.street([0, -40 * k], [0, 40 * k], 1.1), fill: null, marks: T => { const o = ring(30.4 * k, 28.4 * k, 34); T.walls({ wall: { ...stake, h: 3 } }, o, [S, N].map(a => T.gateAt(a, o))); T.disc(0, 0, 8 * k, [208, 166, 116]); L.pole(T, 0, 0, 5); const r = 16.4 * k, w = TAU * r / n * .78; for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU - PI / 2; T.house(Math.cos(a) * r, Math.sin(a) * r * .94, Math.min(w, 21 * k), 7 * k, a + PI / 2, c.house, .5); } for (let i = 0; i < 34; i++) { const a = i / 34 * TAU, q = (34 + 5 * hash(i, 2, T.seed)) * k; if (Math.abs(Math.cos(a)) < .2) continue; T.tree(Math.cos(a) * q, Math.sin(a) * q * .94, 2 + hash(i, 5), [66 + 14 * hash(i, 8), 96 + 16 * hash(i, 7), 48]); } } }); },
    small(T, c) { c.camp(T, c, 1.22); },
    mid(T, c) {
        // 瓜纳巴拉湾。大草顶公共长屋围合空场，外侧木栅留出通向岸边的路。
        const loop=[[-49,-10],[-35,-28],[-15,-33],[4,-28],[20,-15],[22,5],[16,24],[-5,34],[-29,30],[-44,18]];
        T.path([[-38,23],[-24,13],[-10,0],[6,-12],[22,-14]],1.21);
        land(T,loop,{earth:[162,124,78],pave:c.road,gates:[-.57,W-.57],exits:0,wild:.17,cover:1.26,verge:7.47,edge:(x,y)=>x< -33&&y<31});
        T.walls({wall:{...stake,t:1.31,h:4.22},gate:stakeGate});
        const outer=loop.map(([x,y])=>[x*1.089,y*1.1]);
        T.walls({wall:{...stake,t:1,h:2.93},skip:(x,y)=>Math.abs(y+x*.64)<4.19},outer,[]);
        basin(T,[[9,-35],[23,-21],[26,-2],[24,13],[19,27],[-3,39],[-12,48],[30,52],[55,29],[51,-25]],[55,115,118],26);
        L.jetty(T,[22,-12],[30,-15],1.32,[148,98,54]);
        for(const [x,y,a] of [[29,-19,1.21],[31,-2,1.62],[32,11,-.93],[26,24,-.72],[13,34,-.43]])L.boat(T,x,y,9.02,a,{k:.17});
        // 里约地区图皮南巴人的长屋是拱草顶、矩形平面，四面向着公共庭场。
        // https://revista.sabnet.org/ojs/index.php/sab/article/download/99/614/1557
        T.plaza(-11,4,14.76,10.51,-.07,[191,144,88]);
        for(const [x,y,w,d,a] of [[-14,-13,33.55,10.14,-.06],[-11,21,30.43,9.38,.026],[-35,2,26.51,10.72,1.48],[10,4,24.82,9.54,1.48]]){
            const straw=y>4?[151,111,56]:[174,130,67], side=x+y>0?-1:1;
            T.F.box(x,y,w/2,d/2,a,(u,v)=>{
                const e=Math.abs(v*2/d),k=noise(u*2,v*.93,13);
                const cord=Math.abs(u%5.74)<.22||Math.abs(v)<.26;
                const shade=(cord?.7:.92+.17*k)*(.94+.09*Math.sin(v*5.6));
                return [.36+6.96*Math.sqrt(1-e*e)+k*.21,...mul(straw,shade)];
            },{c:[121,85,43],p:FACE.thatch});
            for(const u of [-w*.3,0,w*.3]){
                const v=d*.52*(a>1?-side:side);
                T.roof(x+u*Math.cos(a)-v*Math.sin(a),y+u*Math.sin(a)+v*Math.cos(a),2.76,2.27,a,2.04,1.07,
                    straw,'hip',{c:[99,61,29],p:FACE.gate});
            }
        }
        for(const [x,y] of [[-13,4],[-5,0],[-20,11]]){
            T.disc(x,y,1.93,[105,74,52]);
            for(const q of [-1,1])T.block(x,y+q*.46,3.2,.52,.29*q,.57,[103,65,34]);
        }
        for(const [x,y] of [[-43,4],[-29,-21],[-15,-20],[-23,-24],[5,-14],[3,14],[-26,20],[-18,28]])T.tree(x,y,2.55,[60,104,53],'palm');
        for(const [x,y] of [[-36,-31],[-45,-23],[-52,6],[-30,33],[-21,37],[-11,34]])grove(T,x,y,3.11,6,5.84);
    },
    big(T, c) { c.camp(T, c, 1.5); },
};
export default { BERBER, ETHIOPIANS, AFRICA, AMERICA, MAYANS, INCA, MUISCA, MAPUCHE, TUPI };
