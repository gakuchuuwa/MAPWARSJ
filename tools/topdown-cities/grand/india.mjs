import {FACE,hash,rect,shift,turn,star} from '../town.mjs';
import {H} from '../plan.mjs';
import {boat,tank,bazaar,charbagh,gopuram,shikhara,minaret} from '../landmarks.mjs';
import {land,grove,districts,lineTrees,bridge,channel} from './land.mjs';
import {ramparts,cloister,pin,terrace,marble,lime,gilt,V} from './masonry.mjs';

const red=[179,81,49],rust=[159,77,51],ivory=[245,236,213],honey=[204,161,103];
const roofs=H('flat',5.77,4.25,[[[208,151,98],3],[[221,182,136],3],[[180,110,67],1],[[236,207,165],2]],lime,3.39);

function bulb(T,x,y,r,z,color=ivory,face=color){
    T.drum(x,y,r*.84,z,face,{c:face,p:FACE.arcade},.16);
    T.drum(x,y,r*.92,z+r*.26,color,{c:face,p:FACE.columns},.19);
    T.F.box(x,y,r,r,0,(u,v)=>{
        const t=Math.hypot(u,v)/r;
        if(t>1)return null;
        const f=Math.sqrt(1-t*t)+.31*(1-t)**5;
        const k=(.98+.056*Math.cos(Math.atan2(v,u)*24))*(t<.19?.79:1);
        return [z+r*(.29+f),color[0]*k,color[1]*k,color[2]*k];
    },{c:color,p:FACE.brick});
    pin(T,x,y,z+1.58*r,Math.min(1.08,r*.27));
}

function chhatri(T,x,y,r,z,stone=red,tile=ivory){
    T.drum(x,y,r,z,stone,{c:stone,p:FACE.arcade});
    T.drum(x,y,r*1.21,z+.22,tile,{c:tile,p:FACE.columns},.12);
    T.dome(x,y,r*1.09,z+.53,tile,.99,null,12);
    pin(T,x,y,z+.57+1.11*r,r*.26);
}

function fort(T,p,corners){
    T.walls({wall:{t:2.67,h:5.18,c:red,fc:rust,c2:[201,115,70]},tower:{s:3.88,h:5.87,c:red,fc:rust,shape:'round',every:9.6}},p,[]);
    for(const k of corners){
        const [x,y]=p[k];
        T.drum(x,y,3.01,6.86,red,{c:rust,p:FACE.brick});
        chhatri(T,x,y,1.83,8.83);
    }
}

function arch(T,x,y,w,h,c=red,r=0){
    T.block(x,y,w,4.41,r,h,c,{c,p:FACE.arcade});
    const b=w*.23;
    T.F.box(x-Math.sin(r)*2.31,y+Math.cos(r)*2.31,b+.44,.27,r,u=>[h*(.58+.37*(1-(u/(b+.44))**2)),...ivory],{c:ivory,p:FACE.brick});
    T.F.box(x-Math.sin(r)*2.64,y+Math.cos(r)*2.64,b,.16,r,u=>[h*(.56+.34*(1-(u/b)**2)),...c],{c:[53,30,24],p:0});
}

// 沙贾汉纳巴德：东侧红堡，西出拉合尔门沿月光市场展开。贾玛清真寺 1656 年才完成。
// https://srdc.delhi.gov.in/en/srdc/1600-1700  顾特卜塔由原奇观层显示。
export function delhi(T,mosque){
    const loop=[[-55,-18],[-45,-36],[-21,-47],[-4,-43],[9,-12],[15,10],[26,31],[8,46],[-21,43],[-43,26],[-54,3]];
    T.grid([-43,-32,-18,-3,9],[-31,-19,-7,7,22,34],1.03,.13);
    T.street([-51,-12],[-15,-12],3.41);
    ramparts(T,loop,[[-42,-37],[-51,-12],[-49,15],[-26,41],[2,45]],{color:[188,122,79],round:true,t:2.66,h:3.93,spacing:12,edge:(x,y)=>x<y*.3-11,cover:.84,skip:(x,y)=>x>-4&&y<3});
    T.path([[-11,-52],[-2,-26],[7,5],[20,19],[42,48]],3.21,'canal');
    const p=[[-22,-30],[-16,-36],[-2,-35],[3,-27],[8,-5],[1,1],[-17,1],[-22,-4]];
    T.plaza(-9.48,-16.37,11.83,15.12,-.08,[200,146,92],.95);
    fort(T,p,[0,2,4,6]);
    charbagh(T,-10.09,-23.53,15.98,14.52);
    T.block(-8,-9.6,17.28,7.82,0,4.9,ivory,{c:ivory,p:FACE.arcade},.27);
    for(const x of [-14.98,-7.98,-.98])chhatri(T,x,-9.51,1.47,6.72,marble);
    arch(T,-22,-12,10.54,7.45,red,V);
    for(const y of [-17.45,-6.65])chhatri(T,-22,y,1.73,8.46);
    channel(T,[[-50,-12],[-23,-12]],.99);
    for(const y of [-14.28,-9.72])lineTrees(T,[-48.97,y],[-25.21,y],7,1.04);
    for(const y of [-17.67,-6.23])bazaar(T,[-46.54,y],[-26.19,y],3.63,[201,153,92]);
    if(mosque){
        T.plaza(-21,11.65,12.69,11.84,0,[204,150,105],.97,2.53);
        const court=shift(rect(12.39,11.43),-21,11.65);
        T.walls({wall:{t:1.34,h:2.61,c:red,fc:rust,f:FACE.arcade}},court,[]);
        T.block(-29.1,11.63,8.17,20.02,0,5.39,red,{c:rust,p:FACE.arcade});
        for(const [i,y] of [5.06,11.61,18.16].entries())bulb(T,-29,y,i===1?3.64:2.69,6.05,ivory,red);
        for(const y of [1.21,22.09]){
            minaret(T,-25.6,y,1.19,12.83,red,ivory);
            for(const z of [5.73,10.31,12.65])T.drum(-25.6,y,1.54,z,ivory,{c:marble,p:0},.09);
        }
        arch(T,-8.6,11.73,8.17,5.97,red,V);
        tank(T,-17.16,11.44,6.11,6.11,{rim:.16});
    }else{
        T.disc(-21.53,11.83,11.55,[186,142,87]);
        terrace(T,-23,11,15.69,12.46,0,1.69,red);
        for(const y of [7.52,14.48]){
            T.wallSeg([-29,y],[-18,y],{t:1.34,h:2.86,c:red,top:'walk'});
            for(const x of [-28,-24,-20])T.block(x,y,.65,.65,0,4.89,lime,{c:rust,p:0});
        }
        for(const x of [-23,-19])T.block(x,10.7,2.31,2.12,0,2.36,marble,{c:lime,p:FACE.brick});
        grove(T,-30,18,2.27,4,3);
    }
    for(const [x,y] of [[-35,-25],[-4,30],[8,19],[-37,23],[-18,31]])grove(T,x,y,2.29,5,3.39);
    districts(T,roofs,{trees:66,fill:90,gap:.38,skip:.05});
}

// 阿格拉：沿亚穆纳河弯分布的花园、红砂岩堡与陵园。主陵完成后才在南岸出现白色大穹顶。
// https://whc.unesco.org/en/list/252/
export function agra(T,taj){
    const loop=[[-49,-28],[-32,-41],[-7,-43],[22,-31],[41,-22],[53,9],[48,35],[32,46],[-11,44],[-41,28],[-53,3]];
    T.grid([-39,-27,-11,2,14,30,43],[-30,-15,1,13,29,40],1.12,.18);
    T.path([[-61,-33],[-25,-35],[-5,-36],[4,-7],[25,-3],[45,-2],[60,6]],4.07,'canal');
    land(T,loop,{dry:true,cover:.89,earth:[187,143,91],pave:[219,184,132],edge:(x,y)=>y> -22&&Math.abs(y)>10});
    const walls=[[-34,-17],[-22,-27],[-6,-25],[0,-6],[-1,12],[-21,15],[-34,6],[-38,-5]];
    T.plaza(-17,-5,15.97,16.83,-.21,[203,147,97],.96,1.41);
    fort(T,walls,[0,2,4,6]);
    arch(T,-24,12.42,11.82,7.89,red,-.27);
    for(const s of [-1,1])chhatri(T,-24+s*6.19,12.7-s*1.74,1.92,8.81);
    charbagh(T,-13.74,-15.84,13.59,11.47);
    cloister(T,-23.72,-2.88,14.84,14.26,-.18,{tile:red,face:lime,h:4.7});
    T.block(-7.6,1.16,9.11,13.33,0,4.41,marble,{c:ivory,p:FACE.arcade});
    for(const y of [-3.18,4.83])chhatri(T,-7.63,y,2.17,6.54,marble);
    for(const [x,y] of [[13,-19.13],[32,-15.97],[-35,18.36]])charbagh(T,x,y,14.12,12.84,{g:[122,137,68]});
    charbagh(T,24.61,26.68,26.13,24.38,{g:[92,126,68]});
    for(const s of [-1,1]){
        lineTrees(T,[24.61+s*2.62,18.7],[24.61+s*2.62,38],6,.93);
        lineTrees(T,[24.61+s*11.61,18],[24.61+s*11.61,37],5,1.42);
    }
    if(taj){
        const x=24.61,y=10.74;
        terrace(T,x,y,24,15.61,0,2.14,ivory);
        T.block(x,y,14.81,11.97,0,7.65,ivory,{c:marble,p:FACE.arcade});
        for(const s of [-1,1]){
            T.block(x+s*14.71,y,5,10.21,0,3.41,red,{c:rust,p:FACE.arcade});
            bulb(T,x+s*14.71,y,2.41,4.13);
            for(const b of [-1,1]){
                const X=x+s*10.65,Y=y+b*6.11;
                minaret(T,X,Y,.81,11.34,ivory,gilt);
                for(const z of [5.11,8.79,11.37])T.drum(X,Y,1.12,z,marble,{c:ivory,p:0},.18);
                chhatri(T,x+s*5.15,y+4.29*b,1.49,9.22,ivory);
            }
        }
        bulb(T,x,y,5.26,9.71);
        arch(T,x,y+4.88,6.42,8.46,ivory);
        arch(T,x,38.68,8.81,5.32);
    }else{
        cloister(T,24.46,10.33,19.7,9.89,0,{tile:[167,104,65],h:3.28,depth:2.6});
        for(const s of [-1,1])grove(T,24.37+12.41*s,10,2.36,5,3.66);
    }
    for(const [x,y] of [[-42,2],[-33,-22],[-9,24],[41,22],[-21,22],[17,-32]])grove(T,x,y,2.31,5,4.71);
    T.no=(x,y)=>y< -25&&x<12||x<7&&x> -2&&y< -4;
    districts(T,{...roofs,w:5.03,d:3.66},{trees:72,fill:115,gap:.4});
}

// 古吉拉特：萨巴尔马蒂河东岸的巴德拉堡、三门与集市，内城住宅围成带树的小院。
// https://whc.unesco.org/en/list/1551/
export function ahmedabad(T){
    const loop=[[-44,-25],[-17,-44],[14,-46],[38,-33],[51,-12],[49,12],[32,37],[1,45],[-25,39],[-38,20],[-42,3]];
    T.grid([-30,-13,0,16,33],[-28,-14,1,16,31],1.13,-.14);
    T.street([-22,-3],[43,-3],2.49);
    ramparts(T,loop,[[-32,-36],[-9,-43],[28,-38],[49,-13],[46,19],[20,39],[-19,42],[-43,-12]],
        {color:[192,147,88],round:true,t:2.94,h:4.27,moat:0,edge:(x,y)=>x>-36,exits:0,cover:1.17});
    channel(T,[[-56,-44],[-50,-26],[-48,-9],[-45,8],[-39,27],[-27,51]],3.69,[67,120,115]);
    // 河畔城堡与东面的三拱门。
    const fort=shift(rect(10.52,13.32),-28,-6.3);
    T.plaza(-28,-6.3,10.38,13.21,0,[185,147,98],.97);
    T.walls({wall:{t:2.02,h:4.48,c:rust},tower:{corner:true,s:4.86,h:6.19,c:red,shape:'round'}},fort,[]);
    T.block(-29.22,-9.38,12.68,8.27,0,5.26,honey,{c:rust,p:FACE.arcade});
    for(const x of [-33,-25.44])chhatri(T,x,-9.33,2.39,6.3);
    arch(T,-17.63,-5.78,8.46,6.12,red,V);
    for(let i=-1;i<=1;i++)arch(T,-7.14,-4+i*4.09,4.08,i?4.48:5.73,honey,V);
    for(const y of [-8.02,.84])bazaar(T,[-3,y],[33,y],3.22,[188,136,75]);
    // 大清真寺的多排小圆顶和中央开敞水院。
    T.plaza(12.4,15.63,16.34,11.7,0,[208,177,129],.96,2.31);
    T.walls({wall:{t:1.76,h:2.76,c:honey,fc:[172,128,76],f:FACE.arcade}},shift(rect(16.42,11.74),12.4,15.63),[]);
    T.block(2.46,15.36,12,20.86,0,4.43,honey,{c:[168,118,65],p:FACE.arcade});
    for(let i=-1;i<=1;i++)for(let j=-2;j<=2;j++){
        const r=i===0&&!j?2.77:1.81;
        T.dome(2.4+i*3.92,15.36+j*3.94,r,4.72,marble,1.07,null,12);
    }
    for(const y of [10.42,20.11])minaret(T,8.55,y,1.22,10.28,honey,ivory);
    tank(T,17.26,15.36,7.43,7.68,{rim:.17});
    for(const [x,y] of [[-23,18],[25,-21],[-3,-20]])cloister(T,x,y,14.94,12.83,-.14,{tile:[158,86,48],face:[197,148,91],h:3.74,depth:2.91});
    for(const [x,y] of [[-32,12],[-18,-26],[15,-15],[37,5],[3,36]])grove(T,x,y,2.33,5,4.16);
    districts(T,H('gable',5.42,3.47,[[[168,91,50],3],[[190,120,70],4],[[142,90,60],3]],honey,3.24,1.83,FACE.timber),{trees:73,fill:130,gap:.34});
}

// 毗奢耶那伽罗：通加巴德拉河南岸石丘，北部神庙市街，南面王城和阶梯水池。
// https://whc.unesco.org/en/list/241/  独立奇观仍由地图在城心显示。
export function hampi(T,early){
    const loop=[[-54,-7],[-35,-28],[-13,-34],[23,-39],[47,-31],[55,4],[42,36],[10,49],[-34,44],[-50,20]];
    if(!early)T.path([[-47,-6],[-19,-11],[16,-17],[45,-27]],1.62);
    T.path([[-34,-9],[-24,6],[2,21],[29,16],[46,31]],early?.78:1.34);
    land(T,loop,{earth:[181,135,87],pave:[217,179,122],dry:true,wild:early?.51:0,cover:.81,edge:(x,y)=>y>8-x*.43});
    T.path(early?[[-49,7],[-29,0],[-14,-2],[18,-13],[37,-34]]:[[-56,10],[-35,-5],[-17,-10],[21,-23],[40,-38]],4.09,'canal');
    // 花岗岩巨石随山脊错开，分别以局部高光、块面与暗缝勾边。
    for(const [j,[x,y]] of [[-43,18],[-27,34],[3,41],[36,28],[45,8],[39,-12],[-21,-27],[21,-38],[2,-27]].entries()){
        for(let i=0;i<13;i++){
            const a=hash(i,j,4)*6.28,r=Math.sqrt(hash(j,i,2))*9.32;
            const X=x+Math.cos(a)*r,Y=y+Math.sin(a)*r*.69,s=1.31+3.61*hash(i,5,j),h=(10.97-r)*.42+s*.49;
            T.F.box(X,Y,s,s*.74,a,(u,v)=>{
                const q=Math.max(Math.abs(u)/s,Math.abs(v)/(s*.74),(Math.abs(u)+Math.abs(v))/(1.37*s));
                if(q>1)return null;
                const k=.83+hash(i,j,3)*.27-(q>.79?.14:0);
                return [h*(1-q*.61+.14*u/s),199*k,144*k,92*k];
            },{c:[141,94,66],p:0});
        }
    }
    // 建都前只留沿河岩丘和疏落的居民点，不画后来的石庙和宫城。
    // https://hwhama.tpa.gov.in/sites/hwhama.tpa.gov.in/files/MASTER%20PLAN%20_%20HAMPI_compressed%20%281%29.pdf
    if(early){
        for(const [x,y] of [[-26,7],[21,-6],[-8,16],[21,22],[-34,-10],[12,-11]])grove(T,x,y,2.85,6,4.76);
        T.fill(H('hip',7.3,4.7,[[[165,103,54],2],[[193,137,63],4],[[208,164,92],1]],honey,2.11,2.31),{rows:1,gap:2.05,skip:.4});
        T.trees(48,[101,111,48],'round',{r:1.96});
        return;
    }
    const royal=[[-28,5],[-8,7],[4,2],[31,2],[34,30],[9,39],[-14,34],[-29,22]];
    T.walls({wall:{t:2.38,h:3.38,c:[189,148,102],fc:[155,111,74]},tower:{s:3.45,h:4.11,c:honey,corner:true}},royal,[]);
    terrace(T,-13,20.61,18.64,15.72,.06,5.38,[200,160,109],6);
    tank(T,7.21,25.08,15.36,14.44,{c:lime,rim:.33});
    for(let i=0;i<7;i++){
        const x=6.31+i*3.83;
        T.block(x,8,3.77,6.97,0,4.04,honey,{c:lime,p:FACE.arcade});
        T.dome(x,8,1.78,4.18,i%2?lime:marble,1.05,null,10);
    }
    // 维鲁巴克沙寺塔门和两侧石柱集市，台层逐级收分。
    const px=-23,py=-1.6;
    T.plaza(px,py,10.62,8.36,0,[209,170,114]);
    T.walls({wall:{t:1.54,h:2.66,c:lime}},shift(rect(10.62,8.36),px,py),[]);
    shikhara(T,-26.43,py,8.99,{c:honey});
    for(let j=0;j<8;j++){
        const w=11.12-j*.91,d=7.15-j*.55;
        T.block(-13.28,py,w,d,V,3.59+j*1.78,j%2?marble:honey,{c:j%2?lime:[211,168,98],p:FACE.columns},.35);
    }
    for(const i of [-1,0,1])T.dome(-13.28,py+i*1.41,.78,16.41,gilt);
    for(const s of [-1,1])for(let i=0;i<6;i++){
        const x=-5.34+i*5.34,y=-1.46-i*1.56+s*2.78;
        T.block(x,y,4.74,2.66,-.26,2.65,lime,{c:honey,p:FACE.columns},.14);
    }
    gopuram(T,27,-9.33,8.82,V,marble);
    for(const [x,y] of [[-31,9],[21,32],[13,16],[34,-3],[-6,31]])grove(T,x,y,2.58,6,5.18);
    districts(T,H('gable',4.73,3.33,[[[165,95,55],2],[[190,126,65],4]],honey,2.41,1.51),{trees:43,fill:40,rows:2});
}

// 19 世纪印度港城的柱廊、山花、宽屋檐与两翼。
function portico(T,x,y,w,d,h){
    terrace(T,x,y,w+1.41,d+1.21,0,1.21,lime);
    T.block(x,y,w,d,0,h,ivory,{c:marble,p:FACE.house},.34);
    T.roof(x,y-.91,w-.72,d-2.09,0,h+.25,1.69,[142,99,81],'hip',{c:marble,p:FACE.house});
    T.block(x,y+d*.45,w*.63,2.4,0,h+.42,marble,{c:ivory,p:FACE.columns},.13);
    T.roof(x,y+d*.39,w*.61,3.01,0,h+.54,1.46,marble,'hip',{c:ivory,p:FACE.columns});
    for(let i=0;i<4;i++)T.block(x,y+d*.5+2.18-.32*i,w*.4,.42,0,.3+i*.26,marble,null,.01);
}

const portHouses=H('hip',5.76,3.72,[[[176,96,59],3],[[154,86,61],2],[[129,115,100],1],[[196,138,83],2]],marble,3.62,1.7);

// 孟买狭长半岛和东岸的防波堤、仓房。19 世纪 60 年代拆去堡墙，1888 年才出现车站穹顶。
// https://whc.unesco.org/en/list/945/
export function bombay(T,year){
    const loop=[[-20,-45],[15,-54],[31,-42],[26,-30],[10,-17],[10,8],[2,24],[-8,44],[-17,37],[-13,10],[-19,-15],[-27,-28]];
    T.grid([-17,-8,2,12,22],[-44,-34,-24,-15,-5,5,15,26],1.19,.13);
    land(T,loop,{earth:[183,151,105],pave:[218,187,145],edge:(x,y)=>x> -9&&y< -42});
    // 南段是伸入海中的岛链和堤道，实体地基严格限在街区、船坞与岸边。
    const p=[[-16,-25],[-5,-30],[12,-25],[14,-8],[10,10],[-3,19],[-15,11],[-21,-8]];
    for(const [x,y,w,d,r] of [[-4,-13,30,21,.05],[-4,3,25,12,.07],[-5,11,16,8,.07],[-10,25,10,21,.31],[-14,37,9,10,.32]]){
        T.block(x,y,w,d,r,.85,[182,164,125],{c:[149,125,86],p:FACE.brick},.09);
    }
    if(year===1855){
        T.walls({wall:{t:2.33,h:3.42,c:[171,137,93],fc:[149,105,77]}},p,[]);
        for(const [i,[x,y]] of p.entries()){
            const r=i*.71;
            T.block(x,y,6.52,6.41,r,4.14,honey,{c:[144,109,76],p:FACE.brick},.51);
        }
    }else{
        for(let i=0;i<3;i++)lineTrees(T,p[7-i],p[(8-i)%8],5,1.61);
        for(const [x,y] of [[-10,-14],[-12,6],[7,9]])cloister(T,x,y,9.62,8.69,.07,{tile:red,depth:2.33,face:marble,h:4.28});
    }
    // 市政厅和城堡仓港。
    portico(T,2.82,-5.11,13.47,7.21,5.16);
    for(const x of [-9.86,-4.21,2.8])T.roof(x,-15.1,5.11,5.25,.23,4.02,1.98,x>0?rust:[117,107,90],'hip',{c:marble,p:FACE.house});
    for(const [x,y] of [[-11,-18],[7,-21],[-3,-10],[-10,1],[-14,27],[-8,16]])grove(T,x,y,1.86,4,2.61);
    for(const [x,y] of [[-5,-22],[-11,-6],[-4,4.31],[-7,11.58],[-9,21.53],[-12,30.54],[-14,36.74]]){
        T.roof(x,y,8.21,5.12,y>16?.36:.08,4.83,2.12,y<0?red:[142,87,56],'hip',{c:marble,p:FACE.house});
    }
    T.wallSeg([10,-19],[28,-10],{t:2.44,h:1.46,c:lime,top:'walk'});
    T.wallSeg([28,-10],[21,12],{t:2.01,h:1.34,c:lime,top:'walk'});
    for(let i=0;i<3;i++){
        const y=-11+i*8.36;
        T.block(13.63,y,10.57,5.24,0,1.36,honey,{c:lime,p:FACE.brick});
        T.roof(13.53,y,9.33,4.06,0,3.74,2.13,rust,'gable',{c:marble,p:FACE.arcade});
        boat(T,20.63,y+2.66,7.31,V+.15,{sail:ivory});
    }
    for(const [x,y] of [[-29,-7],[-25,18],[8,31],[33,4]])boat(T,x,y,8.9,V+.27,{sail:ivory});
    T.no=(x,y)=>y> -24||x< -13;
    if(year>=1888){
        T.block(5,-29,23.36,8.33,-.11,6.34,lime,{c:[166,116,76],p:FACE.arcade},.35);
        T.roof(5,-29,23.29,5.89,-.11,6.86,3.6,[114,101,103],'hip',{c:honey,p:FACE.house});
        for(const x of [-5.83,-.67,10.67,15.83])T.cone(x,-28.4,1.96,8.72,4.23,[97,113,119],{c:marble,p:FACE.house});
        T.drum(5,-28.89,4.72,11.62,marble,{c:honey,p:FACE.arcade});
        T.dome(5,-28.89,4.33,11.62,[83,122,119],1.13,null,8);
        pin(T,5,-28.89,16.53,.93);
    }
    districts(T,portHouses,{trees:38,fill:76,inset:1.24,gap:.41});
    for(const [x,y] of [[-6,-35],[6,-45],[15,-39],[-11,-18],[-6,14]])grove(T,x,y,1.73,4,2.57);
}

// 胡格利河东岸：威廉堡八面设防、东侧大草场，总督府居北。
// https://rajbhavankolkata.gov.in/writereaddata/PDF/CHAPTERI.pdf
export function calcutta(T){
    const loop=[[-4,-49],[18,-51],[39,-38],[46,-12],[50,22],[30,46],[-2,44],[-20,34],[-23,18],[-8,5],[2,-14]];
    T.grid([-6,8,19,31,44],[-40,-28,-16,-3,11,24,38],1.13,-.11);
    land(T,loop,{earth:[177,153,107],pave:[199,189,155],edge:(x,y)=>x>15});
    channel(T,[[-4,-63],[0,-34],[1,-20],[-2,-5],[-7,6],[-22,13],[-36,14],[-48,21]],3.13,[74,115,114]);
    T.path([[4,-46],[6,-25],[5,-6],[-2,7],[-17,17]],1.84);
    // 棱堡压低，大草场留白，建筑集中在北、东两侧。
    T.plaza(15,17.33,12.84,19.43,.15,[130,151,77],.91);
    for(const x of [7,24])lineTrees(T,[x+3,2],[x-3,37],9,1.62);
    const f=shift(turn(star(11.62,8,1.32),.14),-6,21.16);
    T.disc(-6,21.16,13.37,[169,159,100]);
    T.walls({wall:{t:2.39,h:2.66,c:[181,148,98],fc:[145,103,69],top:'walk',c2:[127,141,82]}},f,[]);
    T.moat(1.09,1.62,[64,116,107],f,false);
    cloister(T,-6,21.16,13.37,10.27,.14,{h:3.19,tile:rust,face:marble,depth:2.58});
    // 总督府主楼与四角翼楼。
    T.plaza(18,-11.36,12.38,11.46,0,[139,153,84],.95);
    portico(T,18,-11.36,13.29,9.01,5.77);
    T.dome(18,-11.36,3.35,6.91,[133,156,137],.83,null,12);
    for(const a of [-1,1])for(const b of [-1,1]){
        const x=18+a*8.54,y=-11.36+b*6.86;
        T.block(x,y,5.24,5.31,.1,4.26,marble,{c:ivory,p:FACE.arcade});
        grove(T,x+a*1.38,y+b*2.53,1.62,3,1.64);
    }
    tank(T,17,-29.11,10.67,7.53,{rim:.11});
    portico(T,17,-37.48,20.78,5.75,4.23);
    T.roof(24,32.65,12.57,4.65,-.16,5.29,2.79,[135,101,86],'gable',{c:ivory,p:FACE.arcade});
    T.cone(22,32.65,1.76,8.52,7.92,marble,{c:marble,p:FACE.house});
    for(const [x,y] of [[-1.53,-36],[1.11,-17],[-2.1,-2],[-15,9.4],[-27,13.51]])boat(T,x,y,6.29,x< -9?-.27:V+.23,{sail:marble});
    for(const [x,y] of [[33,-22],[37,-7],[35,8],[36,23]]){
        for(const off of [-1,1])T.roof(x,y+off*3.06,10.71,4.27,-.11,4.77,2.29,off>0?rust:[158,96,61],'hip',{c:marble,p:FACE.house});
    }
    lineTrees(T,[3.9,-36],[3.89,-13],6,1.49);
    for(const x of [8,15,28,37])grove(T,x,38,1.87,5,4.1);
    districts(T,portHouses,{trees:43,fill:117,gap:.44,inset:1.12});
}
