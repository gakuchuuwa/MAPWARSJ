import {FACE,shift,ring} from '../town.mjs';
import {boat} from '../landmarks.mjs';
import {timber,ink,slate,V,stone,clay,ochre} from './timber.mjs';
import {enclosure,compound,terrace,avenue,north,ochreWall,jade} from './walls.mjs';
import {basin,channel,bridge,districts,lineTrees,grove} from './land.mjs';

// 东汉洛阳：南北二宫夹复道，东北角为太仓、武库，宫外分坊。
// 中国社科院考古所 https://www.cssn.cn/lsx/lsx_kgx/202210/t20221024_5552670.shtml
export function hanLuoyang(T,c){
    const {frame,gate,roof,court,colonnade}=timber(T);
    T.grid([-24,-11,5,24],[-32,-8,4,18,33],1.04);
    const perimeter=[[-41,-52],[42,-52],[42,48],[36,53],[-41,53]];
    enclosure(T,c,perimeter,[[0,-52],[-28,-52],[42,-32],[42,-8],[42,28],[26,53],[-4,53,true],[-26,53],[-41,33],[-41,15],[-41,-8],[-41,-32]],
        {corners:perimeter.slice(0,2),height:4.65,gateWidth:7.68,moat:2.09});
    compound(T,-5,-30,37,32,{tile:[80,97,95],wall:[171,111,71],paired:true});
    compound(T,-5,17.5,34,27,{tile:[88,98,100],wall:[173,117,76]});
    // 高架复道与下层御道，用连续廊檐把两宫连接起来。
    for(const x of [-6.83,-3.17])colonnade(x,-4.35,16.72,V);
    T.block(-5,-4.7,3.8,17.1,0,3.97,ochre,{c:clay,p:FACE.arcade});
    roof(-5,-4.7,17.72,3.8,5.33,1.47,slate,V);
    for(const y of [-10.33,2.2])roof(-5,y,6.45,3.78,6.3,2.09,ink,0,1);
    frame(16,-47,37,-14,1.32,2.45,[182,141,95]);
    for(const y of [-42.5,-35.3,-28.2,-20.9])for(const x of [21.5,31.28]){
        T.block(x,y,8.54,5.38,0,1.83,ochre,{c:clay,p:FACE.brick});
        roof(x,y,8.28,5.27,4,2,[137,116,84]);
    }
    gate(26.5,-14,7.7,3.6,2.59);
    for(const x of [-30.7,30.4])for(const [i,y] of [-21,-1.7,11.3,24,40.1].entries()){
        if(x>0&&i===0)continue;
        court(x,y,11.15,i===0?14:10.38,i+x,i===2&&x>0);
    }
    avenue(T,-5,33,50,5.67);
    for(const x of [-19.3,10.23])court(x,41.6,16.06,12.92,x);
    for(const x of [-14,4])terrace(T,x,36.99,5.11,5.05,4.37);
    districts(T,north,{trees:45,rows:1,fill:42});
}

// 隋唐洛阳：西北宫城，南向天街过洛水至定鼎门。洛阳考古研究院、天津桥遗址。
// https://www.ly.gov.cn/2025/04-21/548813.html
export function easternCapital(T,c,stonePiers){
    const {hall,gate,roof,court,frame,plaza}=timber(T);
    T.grid([-38,-25,-9,6,20,35],[-27,-14,0,20,33],1.22);
    T.street([-18,-12],[-18,46],3.68);
    const outline=[[-52,-43],[10,-43],[10,-39],[45,-39],[52,-32],[52,42],[45,47],[-52,47]];
    enclosure(T,c,outline,[[-18,-43],[24,-39],[52,-15],[52,33],[-18,47,true],[20,47],[-52,20],[-52,-14]],
        {height:4.51,corners:[[-52,-43],[52,42],[-52,47]],skip:(x,y)=>Math.abs(y-(5.7-.096*x))<5.35});
    compound(T,-19,-23.9,41,29.3,{tile:jade,paired:true});
    frame(-42.5,-40,7,-6,1.56,2.85,[193,146,91]);
    for(const s of [-1,1]){
        const x=-18+s*11.3;
        roof(x,-6.8,5.15,4.46,6.49,2.44,ink,0,1);
        roof(x,-3.95,4.26,5.58,5.38,1.97,slate,0,1);
    }
    gate(-18,-5.64,13.64,4.48,2.74,0,true);
    avenue(T,-18,-2.6,44,7.39);
    channel(T,[[-64,11],[-35,10],[-17,7.7],[7,4.45],[31,2.33],[64,1]],4.68,[62,119,119]);
    // 《元和郡县图志》卷五，贞观十四年改用石脚。之前以舟相连。
    bridge(T,-18,7.95,13.36,5.52,V,{wood:!stonePiers,rise:stonePiers?.81:.45});
    for(const y of [5.2,8.1,10.9]){
        if(stonePiers)for(const x of [-21.07,-14.93])T.block(x,y,1.18,1.96,0,1.58,stone,{c:clay,p:FACE.brick});
        else boat(T,-18,y,9.54,0,{k:.23});
    }
    for(const [x,y] of [[-52,10.65],[52,1.5]])for(const s of [-1,1])roof(x,y+s*5.82,5.43,4.36,6.82,1.93);
    // 洛北仓区与洛南里坊，东部沿通济渠留出漕运水口。
    for(const [i,x] of [14.8,27.1,39.4].entries()){
        court(x,-27.21,10.56,13.97,i+7,i===0);
        court(x,-11.65,10.45,13.65,i+9);
    }
    for(const [i,x] of [-41.62,-29.26,-6.26,7,21.2,37.7].entries()){
        const w=[11.9,10.3,10.9,13.2,12.24,15.3][i];
        for(const [j,y] of [21.89,36.7].entries())court(x,y,w,j?12.5:12.34,11+i*2+j,i===4&&!j);
    }
    for(const y of [14.2,29.57,43.6])lineTrees(T,[-45,y],[45,y],16,1.22);
    plaza(1,-15.5,6.19,11.87,ochre);
    hall(1,-17.01,5.18,4.25,.84,3.02,2.07,slate);
    districts(T,north,{fill:24,trees:37});
}

// 大兴、长安：朱雀大街为界，东西市为成组的肆廛，东南曲江。唐高宗迁御大明宫后北墙外另起宫垣。
// 西安市地方志办公室 https://xadfz.xa.gov.cn/xadq/rwxa/1960625284585664514.html
export function changan(T,c,daming){
    const {frame,court,hall,roof,gate,plaza,colonnade}=timber(T);
    const L=56,N=daming?-36:-42,S=45;
    const loop=[[-L,N],[L,N],[L,S],[-L,S]];
    T.grid([-39,-20,0,20,39],[N+15,-7,9,26],1.08);
    T.street([0,-8],[0,45],4.64);
    enclosure(T,c,loop,[[-39,N],[0,N],[-L,-19],[-L,-7],[-L,26],[L,-19],[L,-7],[L,26],[-39,S],[0,S,true],[39,S]],
        {corners:loop,height:4.33,depth:2.84,moat:2.23,edge:(x,y)=>!(daming&&y<-36&&x>12&&x<52)});
    avenue(T,0,-7,43,8.56);
    compound(T,0,(N-9)/2,37,-N-9,{tile:[71,106,112],wall:[183,95,63],paired:true});
    frame(-20,N+1,20,-6.66,1.52,2.7,clay);
    gate(0,-6.68,14.18,5,3.27,0,true);
    for(const s of [-1,1]){
        // 九格市肆，中间十字街，四周留树与沿街铺面。
        const cx=s*29.57;
        plaza(cx,6.8,16.8,24.31,[204,172,126],2.06);
        frame(cx-8.43,-5.11,cx+8.43,18.91,.86,1.5,[170,127,83]);
        for(const row of [-1,0,1])for(const col of [-1,0,1]){
            const x=cx+col*5.15,y=6.8+row*7.15;
            if(!row&&!col)hall(x,y,4.33,3.99,.74,3.33,2.05,jade);
            else for(const off of [-1,1])roof(x,y+off*1.65,4.36,2.65,2.49,1.31,off>0?slate:ink,0,0,[169,108,69]);
        }
        for(const x of [cx-7.93,cx+7.93])for(const y of [1.56,12.41])grove(T,x,y,1.48,2,1);
        for(const j of [0,1]){
            const y1=N+3+j*(-N-11)*.5,y2=N+2.04+(j+1)*(-N-11)*.5;
            for(const x of [29.55,45.93])court(x*s,(y1+y2)/2,x<40?16.7:11.62,y2-y1,j+3*x*s,j===1&&x<40);
        }
        for(const [k,y] of [1.27,17.6,34.62].entries()){
            court(12.48*s,y,11.91,k===2?13.87:13.28,k+s*9);
            if(s<0||k!==2)court(46.53*s,y,11.39,13.06,k+s*15);
        }
        court(cx,26.13,16.36,10.34,7+s,true);
        if(s<0)court(cx,37.29,16.17,9.49,3);
        for(const x of [20,39])lineTrees(T,[s*x,-5],[s*x,s>0&&x>30?26:41],8,1.14);
    }
    basin(T,[[25,36],[31,33],[37,34],[40,27],[46,26.6],[50,31],[48,38],[42,41.52],[31,40.6]],[66,120,111]);
    for(const [x,y] of [[25,37],[35,32],[39,39.5],[44,25],[48,39]])grove(T,x,y,1.99,5,3.25);
    roof(44.76,34.1,4.68,4.16,3.22,2.25,ink);
    if(daming){
        const p=[[13,-36],[13,-55],[17,-62],[38,-62],[48,-52],[48,-36]];
        T.plaza(30,-46,16.68,9.39,0,[192,156,105],.99,2);
        T.plaza(29,-56.72,11.83,4.48,0,[166,157,91],.95);
        T.walls({wall:{t:1.93,h:3.68,c:ochreWall,fc:[183,131,83]}},p,[]);
        basin(T,shift(ring(6.5,2.91),29.7,-57.61));
        for(const x of [18.18,41.9]){
            colonnade(x,-46.09,15.06,V);
            for(const y of [-52.82,-44,-38.8])grove(T,x+1.1,y,1.61,3,1.91);
        }
        hall(30,-49,14.57,6.5,2.51,4.87,3.29,[76,114,112],2);
        for(const s of [-1,1]){
            hall(30+s*9.73,-43.04,4.78,4.4,2.28,3.55,2.37,ink);
            colonnade(30+s*8.9,-46.78,6.2,V);
        }
        gate(30,-36,13.4,4.79,3.25,0,true);
    }
}
