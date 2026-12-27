import {FACE,rect,shift,star,turn} from '../town.mjs';
import {boat,circus,stoa,obelisk,crossDome,minaret} from '../landmarks.mjs';
import {basin,channel,bridge,grove,districts} from './land.mjs';
import {ramparts,cloister,cupola,marble,lime,sand,terracotta,bronze,lead,villa,adobe,V} from './masonry.mjs';

// 伊斯坦布尔半岛的铅灰穹顶、半穹和铅笔形尖塔，中央大殿与前院分开。
function imperialMosque(T,x,y,w,towers){
    const h=w*.39;
    T.plaza(x,y-.19*w,.6*w,.76*w,0,[210,194,162],.96,1.69);
    T.block(x,y,w*.82,w*.73,0,h,marble,{c:lime,p:FACE.arcade});
    for(const s of [-1,1]){
        T.dome(x+s*.317*w,y,.22*w,h-.21,lead,.82,null,12);
        T.dome(x,y+s*.246*w,.2*w,h,lead,.76,null,12);
        for(const b of [-1,1])T.dome(x+s*w*.334,y+b*w*.281,w*.093,h,lead,.91);
        for(let i=0;i<3;i++)T.dome(x+s*.321*w,y-(.45+i*.17)*w,.104*w,2.55,lead,.96,{c:marble,p:FACE.arcade});
        for(const v of towers===6?[-.81,-.31,.34]:towers===4?[-.42,.34]:[-.39]){
            const X=x+s*.49*w,Y=y+v*w,H=w*.69+4.08;
            minaret(T,X,Y,w*.047,H,marble,lead);
            for(const u of [.63,.85])T.drum(X,Y,w*.073,H*u,marble,{c:lime,p:FACE.brick},.16);
        }
    }
    for(let i=-1;i<=1;i++)T.dome(x+i*w*.174,y-.79*w,.1*w,2.5,lead,.95,{c:marble,p:FACE.columns});
    cupola(T,x,y,w*.292,h+2.21,lead,marble,{rise:.9,lantern:false});
}

// 狄奥多西陆墙、金角湾与海墙夹出的三角半岛。圣索菲亚由奇观层独立呈现。
// 苏莱曼清真寺 1557 https://fatih.gov.tr/suleymaniye-camii
// 苏丹艾哈迈德清真寺 1616 https://www.ktb.gov.tr/EN-113785/sultanahmet-blue-mosque.html
export function constantinople(T,year){
    const ottoman=year>=1540;
    const loop=[[-36,-43],[-12,-32],[7,-23],[26,-20],[37,-15],[34,-5],[19,2],[5,6],[-14,16],[-40,29],[-52,27],[-49,5],[-43,-16]];
    T.path([[-47,21],[-30,8],[-14,0],[4,-4],[23,-6]],1.88);
    T.path([[-36,-36],[-28,-17],[-14,0]],1.36);
    T.grid([-32,-18,-4,12],[-24,-11,3,15],.86,-.32);
    ramparts(T,loop,[[-48,4],[-42,-18],[-20,19],[20,2]],{color:[204,164,126],t:2.66,h:4.11,spacing:10.76,cover:.5,exits:0,edge:(x,y)=>x< -38&&y<8});
    // 西面复墙与壕沟。金角湾北岸只留一个小港区，南方不向海上铺树。
    const landwall=[[-41,-42],[-48,-17],[-54,5],[-57,26]];
    for(let i=1;i<landwall.length;i++)T.wallSeg(landwall[i-1],landwall[i],{t:2.36,h:3.33,c:[197,157,119]});
    for(const [x,y] of [[-41,-42],[-45,-29],[-49,-14],[-52,-5],[-55,9],[-57,22]])T.tower(x,y,4.19,4.97,{shape:'square',c:lime,rot:.24});
    // 金角湾自西北向东渐宽，在半岛东端与海峡交汇。对岸屋檐后退，留出水面。
    basin(T,[[-43,-53],[-34,-56],[-22,-52],[-11,-47],[0,-42],[9,-39],[20,-36],[26,-36],[34,-32],[38,-35],
        [43,-29],[41,-21],[46,-14],[43,-6],[37,1],[29,4],[22,8],[13,14],[5,13],[19,2],[34,-5],[37,-15],
        [26,-20],[7,-23],[-12,-32],[-36,-43]],[47,105,128],25);
    for(const [x,y,a] of [[-22,-46,.41],[-3,-37,.45],[13,-30,.17],[35,-21,.38],[9,11,-.43],[-12,24,-.59]])boat(T,x,y,7.04,a,{sail:[215,179,126]});
    for(const [x,y] of [[-7,-50],[3,-54],[11,-51],[23,-46]])grove(T,x,y,2.12,4,3.1);
    // 加拉塔岸埠。
    for(const [x,y] of [[2,-47],[9,-44],[16,-42],[23,-40]]){
        T.block(x,y,7.18,6.59,.32,.77,lime,{c:sand,p:FACE.brick});
        T.roof(x,y,6.58,4.25,.32,3.89,1.93,terracotta,'hip',{c:marble,p:FACE.house});
    }
    if(!ottoman){
        circus(T,8,-6.74,21.97,8.17,-1.05,{c:marble});
        obelisk(T,8,-6.74,.87,7.27,[194,131,91]);
        cloister(T,21,-9.11,14.13,11.86,-.26,{tile:terracotta,depth:2.42});
        crossDome(T,-23.57,-11.46,14.26,{});
        stoa(T,-14,-3.42,18.74,2.61,-.23);
        T.drum(-29,5.31,1.49,8.95,[188,125,89],{c:sand,p:FACE.brick});
        T.drum(-29,5.31,1.93,9.41,marble);
        for(const x of [-38.41,-27.38])cloister(T,x,14.23,9.44,8.36,-.36,{depth:2.14});
    }else{
        T.tower(15.84,-43.25,5.26,10.17,{c:lime,shape:'round',roof:'cone',rc:lead,rk:.91});
        cloister(T,23,-10.55,14.75,11.51,-.12,{tile:lead,depth:2.48,tree:false});
        for(const x of [18.25,27.73])T.cone(x,-6.75,1.41,4.81,3.46,bronze,{c:marble,p:FACE.columns});
        imperialMosque(T,-31.36,-16.7,14.21,2);
        if(year>=1557)imperialMosque(T,-12.42,-12.35,15.37,4);
        else cloister(T,-13,-15,13.4,10.47,0,{tile:terracotta,depth:2.49});
        if(year>=1616)imperialMosque(T,6.13,-4.08,13.88,6);
        else T.plaza(5.97,-6.61,4.4,10.36,.52,lime,.96,2);
        obelisk(T,.15,-1.43,.74,6.27,sand);
        for(const [x,y] of [[-36,8],[-19,5]])for(let i=0;i<4;i++){
            const a=x+i*3.11;
            T.block(a,y,3.04,7.73,-.08,3.04,lime,{c:marble,p:FACE.arcade});
            for(const b of [-2,1.71])T.dome(a,y+b,1.59,3.21,lead,.74);
        }
    }
    for(const [x,y] of [[-38,-26],[-32,-6],[-40,17],[28,-12],[-4,-17]])grove(T,x,y,1.82,4,2.69);
    districts(T,{...villa,w:4.97,d:3.12},{trees:36,fill:92,gap:.47});
}

// 科尔多瓦哈里发时期。大清真寺横向多脊、北侧庭院与方形宣礼塔，南临瓜达尔基维尔河。
// 采用清真寺扩建后的城市样貌，不绘基督教时期嵌入的十字堂。
export function cordoba(T){
    const loop=[[-54,-19],[-45,-44],[-20,-57],[9,-57],[33,-47],[43,-30],[26,-15],[6,-2],[-17,10],[-45,17],[-55,5]];
    T.grid([-35,-23,-9,6,23,36],[-32,-17,-4,11,24],1.09,-.21);
    ramparts(T,loop,[[-44,-44],[-13,-57],[29,-50],[-53,-5],[-11,7]],{color:[204,171,113],h:4.82,t:2.93,spacing:10.87,exits:0,edge:(x,y)=>y<4-.47*x});
    const r=-.19,x=-9.31,y=-16.38;
    const at=(u,v)=>[x+Math.cos(r)*u-Math.sin(r)*v,y+Math.sin(r)*u+Math.cos(r)*v];
    T.plaza(x,y,16.33,17.49,r,[218,192,140],.97,2.25);
    const mosque=shift(turn(rect(16.23,17.4),r),x,y);
    T.walls({wall:{t:1.42,h:3.64,c:lime},tower:{s:1.94,h:4.01,c:sand,every:5.25}},mosque,[]);
    for(let i=0;i<9;i++){
        const [X,Y]=at((i-4)*3.32,6);
        T.roof(X,Y,21.36,3.26,r+V,5.28+(i===4?.72:0),1.74,i%2?terracotta:[187,104,63],'gable',{c:marble,p:FACE.arcade});
    }
    for(const [u,v] of [[-4,11],[0,11],[4,11]])T.dome(...at(u,v),1.86,6.94,[187,137,71],.81);
    for(const i of [-2,-1,0,1,2])for(const v of [-12.41,-7.35])grove(T,...at(i*4.93,v),1.69,2,1.05);
    minaret(T,...at(-9.42,-16.84),2.05,12.71,marble,[155,94,48],true);
    cloister(T,-35.71,-3.58,15.46,16.54,r,{tile:[178,102,57],h:4.21});
    for(const [i,j] of [[-42,2],[-29,-12],[-41,-11]])T.tower(i,j,4.37,6.24,{c:lime,shape:'square'});
    // 罗马桥在河道南北两岸之间倾斜延伸。
    channel(T,[[-60,24],[-41,19],[-18,13],[-5,6],[6,.68],[27,-11],[48,-30]],3.72,[62,115,118]);
    bridge(T,-4.73,12.14,20.21,4.49,1.1,{rise:1.37});
    T.block(.1,21.25,7.54,4.83,-.34,3.2,lime,{c:sand,p:FACE.gate});
    for(const a of [-2.86,3.06])T.tower(a,21.29-a*.35,3.17,4.92,{c:lime,shape:'square'});
    for(const [x,y] of [[-15,22],[9,17],[12,20],[18,12],[23,7],[-29,24],[-40,27]])grove(T,x,y,1.97,4,3.26);
    cloister(T,14.83,-31,15.28,13.71,r,{tile:sand,face:lime});
    cloister(T,-28.17,-43.4,12.69,10.42,r,{tile:terracotta,depth:2.53});
    for(const [x,y] of [[-46,6],[-40,-22],[17,-20],[4,-44]])grove(T,x,y,2.04,5,3.68);
    districts(T,{...adobe,k:'court',w:6.34,d:5.25,h0:2.88,yard:[88,109,57]},{trees:39,fill:83,gap:.38});
}

// 那不勒斯：古城三条东西向干道，西部西班牙街区，圣埃尔莫堡在山上，临海新堡立圆塔。
export function naples(T){
    const loop=[[-43,7],[-44,-15],[-29,-28],[-14,-44],[8,-47],[41,-40],[51,-24],[53,-8],[31,7],[8,10],[-6,18],[-19,29],[-35,28]];
    T.grid([-30,-19,-7,6,19,32,44],[-37,-28,-17,-6,4,15,23],.97,-.08);
    for(const y of [-30,-18,-7])T.street([-17,y],[52,y-5],1.64);
    T.street([-9,-36],[-21,24],2.31);
    ramparts(T,loop,[[5,-46],[46,-34],[-32,-25]],{color:[178,159,115],h:3.61,t:2.44,spacing:12.48,round:true,edge:(x,y)=>y<-22&&x<28,exits:0,skip:(x,y)=>y>7-.32*x});
    const fort=shift(star(7.68,6,1.4,.17),-35,-9);
    T.disc(-35,-9,10.58,[167,148,99]);
    T.walls({wall:{t:2.32,h:4.53,c:lime,fc:[151,133,98]}},fort,[]);
    T.block(-35,-9,8.22,6.35,-.28,4.16,sand,{c:lime,p:FACE.house});
    const castle=shift(turn(rect(8.2,5.42),-.26),-5.7,9.39);
    T.block(-5.74,9.41,21.61,15.76,-.26,1.29,[178,161,129],{c:lime,p:FACE.brick});
    T.plaza(-5.7,9.39,10.1,7.94,-.26,[185,167,129],.97);
    T.walls({wall:{t:2.36,h:5.42,c:[174,147,111]}},castle,[]);
    for(const [x,y] of [...castle,[-6.27,15.23]])T.tower(x,y,5.44,8.29,{c:[165,142,109],shape:'round'});
    T.block(-9.04,15.04,3.56,2.88,-.24,7.31,marble,{c:marble,p:FACE.gate});
    for(const [x,y] of [[14,-19.84],[31,-31.71],[-25,9.43]]){
        T.roof(x,y,13.82,6.53,-.06,5.93,2.51,terracotta,'gable',{c:marble,p:FACE.house});
        cupola(T,x+1.38,y,4.01,8.36,x===14?bronze:[183,113,61]);
    }
    cloister(T,6.8,-32.31,13.3,11.5,-.09,{h:4.3});
    T.wallSeg([1,11],[7,30],{t:2.81,h:.97,c:lime,top:'walk'});
    T.wallSeg([7,30],[22,24],{t:2.44,h:1.14,c:lime,top:'walk'});
    for(const [x,y,a] of [[-.55,25,.3],[13.78,21,-.62],[12,34,.81]])boat(T,x,y,7.38,a,{sail:marble});
    for(const [x,y] of [[-32,3],[-20,-18],[8,-8],[34,-8]])grove(T,x,y,1.8,4,3.34);
    districts(T,{...villa,k:'gable',w:5.17,d:3.48,h0:4.14},{trees:31,fill:140,gap:.28,skip:.01});
}
