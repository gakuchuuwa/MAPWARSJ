import {FACE,hash} from '../town.mjs';
import {H} from '../plan.mjs';
import {timber,ink,slate,V,m,stone,clay} from './timber.mjs';
import {bridge,land,grove,lineTrees} from './land.mjs';

export const ochreWall=[195,168,123],brick=[158,156,146],gold=[219,149,49],jade=[68,111,103];
export const north=H('gable',6.2,3.62,[[[93,103,104],4],[[120,119,110],2],[[133,113,85],1],[ink,2]],[198,171,128],2.29,1.57);
export const south=H('gable',5.6,3.26,[[[80,91,96],4],[[102,111,113],3],[[128,123,114],1],[[70,82,83],1]],[229,221,193],2.7,1.56);

// 坐标给出城门相对城心的方向。沿真实墙段的法向筑门楼和过壕桥。
export function enclosure(T,c,loop,entries,{color=c.wall.c,height=4.8,depth=2.9,moat=2.55,
    corners=[],skip,spacing=15,gateWidth=9,...ground}={}){
    const {gate,roof}=timber(T);
    land(T,loop,{moat,gates:entries.map(([x,y])=>Math.atan2(y,x)),...ground});
    const face=m(color,.86);
    T.walls({
        wall:{t:depth,h:height,c:color,fc:face,c2:m(color,.91)},
        tower:{every:spacing,s:depth+1.03,h:height+.46,c:color,fc:face,clear:7.4},skip
    });
    for(const [x,y,size=5.58] of corners){
        T.block(x,y,size+.42,size+.42,0,height+1.27,color,{c:face,p:FACE.brick});
        roof(x,y,size,size*.91,height+3.22,2.53,ink,0,1);
    }
    for(const [i,g] of T.gates.entries()){
        const [x,y]=g.p,[u,v]=g.n, major=entries[i][2];
        const r=Math.abs(Math.sin(g.r))<.001?0:g.r;
        gate(x,y,major?13.6:gateWidth,major?5.97:4.54,height+.3,r,major);
        if(moat)bridge(T,x+u*(2.96+moat*.5),y+v*(2.96+moat*.5),moat+2.67,major?5:3.58,r+V,{rise:.32});
    }
}

// 以开间尺度画院落。庑殿与廊下留出明庭，门前做一段踏道。
export function compound(T,x,y,w,d,{tile=ink,wall=[171,80,54],base=1.65,paired=false}={}){
    const {hall,gate,frame,plaza,colonnade,tree}=timber(T);
    const a=w/2,b=d/2;
    plaza(x,y,w,d,[200,177,134],2.86);
    frame(x-a,y-b,x+a,y+b,1.18,2.54,wall,'cren');
    hall(x,y-b*.33,w*.59,d*.277,base,4.47,3.19,tile,2);
    for(const s of [-1,1]){
        const X=x+s*(a-1.66);
        colonnade(X,y,d-2.26,V);
        colonnade(x+s*w*.292,y+b-1.22,w*.32);
        if(paired)hall(x+s*w*.332,y+b*.36,w*.184,4.1,.78,2.55,1.9,slate);
        else for(const k of [-.67,.32,.68])tree(x+s*(a-4),y+b*k,1.51+hash(x*s,y,k)*.54);
        tree(x+s*(a-3.97),y-b+2.14,1.61);
    }
    if(d>23)hall(x,y-b+3.08,w*.44,4.64,.72,2.99,1.9,m(tile,1.14));
    plaza(x,y+b*.42,w*.25,d*.37,stone,1.7);
    gate(x,y+b,Math.min(12,w*.46),4.12,2.53,0,w>=31);
}

// 长街两边的行树与车辙线。
export function avenue(T,x,top,bottom,w){
    const y=(top+bottom)/2,h=bottom-top;
    T.plaza(x,y,w/2,h/2,0,[216,185,131],.98);
    for(const s of [-1,1]){
        const X=x+s*(w/2-.55);
        T.plaza(X,y,.17,h/2,0,[170,131,85]);
        lineTrees(T,[X+s*1.12,top],[X+s*1.12,bottom],Math.max(2,Math.floor(h/5.1)),1.23);
    }
}

export function terrace(T,x,y,w,d,h,tile=ink){
    const {roof}=timber(T);
    for(let j=0;j<3;j++)T.block(x,y,w-j*1.52,d-j*1.26,0,(j+1)*h/3,[197,171,130],{c:clay,p:FACE.brick},.23);
    for(let j=0;j<7;j++)T.block(x,y+d/2+2.1-j*.54,w*.24,.59,0,h*(j+1)/8,stone,null,.08);
    roof(x,y,w-3,d-2.8,h+3.51,2.67,tile,0,1);
    for(const s of [-1,1])grove(T,x+s*(w*.5-1.54),y+d/2+1.18,1.62,3,1.81);
}
