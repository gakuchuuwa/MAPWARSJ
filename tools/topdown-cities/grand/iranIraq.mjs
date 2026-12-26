import {FACE,rect,ring,shift,hash} from '../town.mjs';
import {boat,bazaar,charbagh,minaret} from '../landmarks.mjs';
import {land,grove,districts,lineTrees,bridge,channel} from './land.mjs';
import {cupola,cloister,terrace,adobe,marble,lime,sand,V} from './masonry.mjs';

const blue=[54,141,157],lapis=[54,89,149],ochre=[193,134,79],brick=[190,146,99];

// 门洞的深浅与立面分开，弧线以逐列高度绘制。门框内沿为窄圈釉砖。
function portal(T,x,y,w,h,c,tile){
    T.block(x,y,w,3.07,0,h,c,{c:tile,p:FACE.brick},.39);
    const r=w*.314;
    T.F.box(x,y+1.92,r+.44,.44,0,u=>{
        const s=Math.abs(u)/r, z=h*(.45+.42*Math.sqrt(Math.max(0,1-s*s)));
        return [z+.48,...(s>1?tile:c)];
    },{c:[103,75,46],p:FACE.brick});
    T.F.box(x,y+2.39,r,.21,0,u=>[h*(.45+.42*Math.sqrt(Math.max(0,1-(u/r)**2))),...tile],{c:[49,37,27],p:0});
}

// 泰西封所在的两河都会群。西岸圆形设防城，东岸宫殿区；巨拱本体另有独立奇观坐标。
// https://www.iranicaonline.org/articles/beh-ardasir-mid/
export function ctesiphon(T){
    const loop=[[-51,-13],[-28,-35],[-4,-37],[21,-46],[38,-31],[48,-2],[53,18],[41,37],[11,44],[-13,30],[-40,23],[-53,9]];
    T.grid([-43,-28,-12,3,19,33],[-30,-13,2,17,32],1.16,-.24);
    townBanks(T,loop);
    const west=shift(ring(19.88,21.29,32),-29,-4.48);
    T.walls({wall:{t:2.61,h:4.78,c:[216,182,122],fc:[181,127,77]},tower:{every:9.37,s:4.36,h:5.22,c:lime,shape:'round'}},west,[]);
    T.rings({...adobe,k:'court',w:6.09,d:4.74},-29,-4.48,[[14.44,13]],{squash:1.04});
    cloister(T,-29.63,-4.3,16.88,15.35,.12,{tile:sand,face:lime,depth:3.52});
    T.dome(-30,-9.72,3.91,4.11,[199,148,92],1.11,{c:lime,p:FACE.arcade},12);
    const east=[[1,-31],[26,-40],[37,-26],[43,-4],[30,10],[12,7],[-2,-14]];
    T.walls({wall:{t:2.39,h:3.47,c:lime},tower:{s:4.2,h:4.75,c:sand,corner:true,shape:'round'}},east,[]);
    T.plaza(20,-14,15.56,16.39,0,[203,161,108],.97,2.43);
    terrace(T,19,-19,26.21,15.82,0,1.84,lime);
    for(const s of [-1,1]){
        T.block(19+s*8.58,-17.87,7.24,10.81,0,6.43,lime,{c:sand,p:FACE.arcade});
        for(let i=0;i<3;i++)T.dome(19+s*8.58,-21.09+3.1*i,1.77,6.5,[181,135,85],.69);
    }
    cupola(T,19,-19.86,5.27,8.55,[218,169,109],lime,{rise:.95,lantern:false});
    portal(T,19,-12.23,10.06,7.99,lime,ochre);
    for(const x of [10,28])lineTrees(T,[x,-9],[x,3],4,1.65);
    charbagh(T,36.41,16.32,14.17,12.43);
    for(const [x,y] of [[27,21],[11,-32],[8,10],[44,21],[-20,20]])grove(T,x,y,1.89,4,3.43);
    cloister(T,17.34,-32.37,11.61,8.73,-.28,{tile:[181,117,66],depth:2.37});
    for(const [x,y,r] of [[-4.39,-9,-.25],[3.78,11.94,-.14]]){
        bridge(T,x,y,12.79,3.42,r,{wood:true});
        for(let i=-2;i<=2;i++)boat(T,x+i*2.4,y+Math.sin(r)*i*2.4,6.54,r+V);
    }
    T.no=(x,y)=>y>19&&x>2&&Math.abs(x-y*1.12+13)<7;
    districts(T,{...adobe,w:5.04,d:3.52},{trees:32,fill:138,gap:.41});
}

function townBanks(T,loop){
    T.path([[-22,-51],[-14,-35],[-9,-18],[2,5],[2,18],[15,23],[40,53]],3.67,'canal');
    land(T,loop,{dry:true,cover:.51,earth:[194,154,96],pave:[224,188,132],edge:(x,y)=>Math.abs(x-y*.55)>14});
}

// 曼苏尔圆城在底格里斯河西岸。四条放射御道、两重同心垣、中央金门宫与清真寺，东岸为鲁萨法。
export function baghdad(T){
    const cx=-21,cy=7;
    const loop=[[-60,-16],[-43,-31],[-13,-37],[15,-44],[35,-35],[44,-13],[47,11],[41,31],[15,40],[-6,48],[-39,44],[-60,25]];
    const at=(a,r)=>[cx+Math.cos(a)*r,cy+Math.sin(a)*r];
    T.grid([14,25,37],[-34,-22,-8,7,21],1.13,-.38);
    const angles=[-.82,.75,2.32,3.89];
    for(const a of angles)T.street([cx,cy],at(a,39),2.06);
    townBanks(T,loop);
    // 外墙的塔位依圆周节奏展开，门前留出弯折前庭。
    for(const [r,t,h] of [[36.9,2.94,5.37],[30.31,1.64,3.43],[15.5,1.07,1.67]]){
        const p=shift(ring(r,r,56),cx,cy);
        T.walls({wall:{t,h,c:r>31?lime:sand,fc:brick,c2:[194,148,93]}},p,[]);
    }
    for(let i=0;i<28;i++){
        const a=i*Math.PI/14+.03;
        if(angles.some(q=>Math.cos(a-q)>.982))continue;
        T.tower(...at(a,37.28),3.37,6.08,{shape:'round',c:lime,fc:brick});
    }
    for(const a of angles){
        const [x,y]=at(a,37);
        T.gatehouse({p:[x,y],n:[Math.cos(a),Math.sin(a)],r:a+V},{w:7.73,d:4.84,h:7.08,c:lime,shape:'round',kind:'twin',ts:4.26,th:1.23});
        T.dome(x,y,2.66,7.49,[116,138,99],.9,{c:lime,p:FACE.columns},12);
        const [X,Y]=at(a,30.15);
        T.block(X,Y,6.02,3.33,a+V,4.16,brick,{c:lime,p:FACE.gate});
        for(let i=1;i<7;i++){
            const u=a+i*Math.PI/14;
            for(const [r,w,d] of [[20.21,3.79,5.69],[26.48,4.97,5.08]]){
                const [x,y]=at(u,r);
                T.house(x,y,w,d,u+V,adobe,hash(i,r,a));
            }
        }
    }
    T.reserve(cx,cy,31.55,31.55);
    T.disc(cx,cy,14.65,[191,163,113]);
    T.block(cx,cy-3.21,16.49,12.31,0,4.36,lime,{c:sand,p:FACE.arcade});
    cupola(T,cx,cy-3.21,5.71,8.47,[66,131,99],marble,{lantern:false,rise:1.13});
    portal(T,cx,cy+2.69,6.86,5.48,[219,176,87],ochre);
    for(const x of [-6.81,-3.44,0,3.44,6.81])T.roof(cx+x,cy+8.24,6.36,3.21,V,3.16,1.23,sand,'gable',{c:lime,p:FACE.arcade});
    for(const x of [-11.49,11.49])for(const y of [-6,1,7])grove(T,cx+x,cy+y,1.62,3,1.8);
    charbagh(T,15,-26.49,18.27,18.65);
    cloister(T,30.18,-8.42,17.36,14.33,-.28,{tile:ochre,depth:3.05});
    bridge(T,14.41,20.01,12.72,3.22,-.69,{wood:true,rise:.47});
    for(const x of [10,13,16,19])boat(T,x,20.17-(x-14.41)*.81,6.22,.91);
    districts(T,adobe,{trees:45,fill:108,gap:.47});
}

// 伊斯法罕：长方的王广场、拱廊、东西两馆与朝向麦加而转折的主清真寺。西接四园大道。
// https://whc.unesco.org/en/list/115/
export function isfahan(T){
    T.grid([-39,-23,-11,6,23,37],[-38,-26,-9,8,24,39],1.11);
    T.street([-23,-29],[-23,47],3.43);
    const loop=[[-44,-25],[-20,-43],[4,-46],[23,-40],[45,-28],[52,-6],[42,18],[28,28],[24,40],[-19,49],[-48,29],[-51,1]];
    land(T,loop,{earth:[183,143,93],pave:[217,182,127],cover:.63,dry:true,edge:(x,y)=>y<26});
    channel(T,[[-63,25],[-34,36],[-13,40],[14,37],[54,25]],3.45,[65,116,115]);
    bridge(T,-22.62,37.36,18.87,4.45,V,{rise:1.79});
    for(const x of [-25.12,-20.12]){
        T.wallSeg([x,28.01],[x,46.67],{t:.87,h:2.78,c:lime,top:'walk',f:FACE.arcade});
        lineTrees(T,[x,-25],[x,26],13,1.64);
    }
    for(const [x,y] of [[-35.77,-13.85],[-35.77,7.98]])charbagh(T,x,y,15.44,16.86);
    for(const [x,y] of [[-18,46],[-27,44],[3,43],[24,38],[33,28],[-38,30],[-46,26]])grove(T,x,y,2,5,3.27);
    // 双层连续拱廊和开敞场地，不画后来的大喷泉。
    const q=shift(rect(14.24,21.61),7,-4.84);
    T.plaza(7,-4.84,14.23,21.56,0,[202,172,117],.98);
    T.walls({wall:{t:3.43,h:4.83,c:lime,fc:brick,f:FACE.arcade,top:'walk'}},q,[]);
    for(const x of [-4.32,18.33])lineTrees(T,[x,-24],[x,13.08],10,1.19);
    for(const y of [-21.8,11.41])for(const x of [3.81,10.19])T.drum(x,y,.31,2.07,marble);
    // 阿里卡普门楼、谢赫洛特芙拉清真寺、北端巴扎。
    T.block(-8.42,-4.62,7.92,11.42,0,8.77,ochre,{c:[187,117,71],p:FACE.house});
    T.block(-5.57,-4.6,5.28,10.87,0,10.48,[161,101,58],{c:lime,p:FACE.columns});
    T.block(24.66,-4.32,9.64,10.21,0,4.17,brick,{c:lime,p:FACE.arcade});
    cupola(T,24.72,-4.3,5.29,6.07,[211,159,89],lapis,{rise:1.17,lantern:false,ribs:24});
    portal(T,7,-26.64,8.83,7.48,brick,lapis);
    bazaar(T,[-7.42,-31],[20.59,-31],4.12,lime);
    bazaar(T,[7,-32],[16,-40.52],4.13,lime);
    // 南端穹顶与轩门以两对细塔框起。
    T.block(2.42,24.04,18.41,14.18,.43,4.04,lime,{c:brick,p:FACE.arcade});
    cupola(T,2.31,25.58,6.8,8.11,blue,lapis,{rise:1.29,ribs:24,lantern:false});
    portal(T,7,16.52,10.41,8.72,blue,lapis);
    for(const x of [.82,13.18])minaret(T,x,16.51,.96,12.94,blue,lapis);
    for(const x of [-5.52,11.18])minaret(T,x,25.13,1.09,11.06,lapis,blue);
    for(const s of [-1,1])for(const k of [0,1,2])T.dome(7+s*9.11,18.41+2.28*k,1.55,4.15,blue,.78);
    for(const [x,y] of [[-12,-23],[-12,9],[36,-29],[26,14],[9,-37],[-27,25]])grove(T,x,y,2.23,5,2.89);
    districts(T,{...adobe,k:'court',w:6.51,d:5.86},{fill:115,trees:57,gap:.43});
}
