import {FACE,hash,turn,shift,rect} from '../town.mjs';
import {eiffel,ironwork} from './iron.mjs';
import {H} from '../plan.mjs';
import {boat,obelisk} from '../landmarks.mjs';
import {grove,districts,lineTrees,land,channel,bridge,basin} from './land.mjs';
import {local,cloister,cupola,pin,marble,lime,lead,bronze,gilt,grey,V} from './masonry.mjs';

const chalk=[218,205,178],slate=[86,95,110],wine=[152,77,52],copper=[67,124,110],brick=[177,119,85];
const row=H('gable',5.26,3.18,[[slate,3],[[115,113,113],2],[wine,2],[[176,104,65],1]],chalk,4.48,2.02);

// 多层街屋的女儿墙、屋脊、烟囱和山花。檐下开窗，光从西北侧擦过。
function range(T,x,y,w,d,r,h,col=slate,face=chalk){
    const at=local(x,y,r);
    T.reserve(x,y,w/2+.4,d/2+.4,r);
    T.block(x,y,w+.23,d+.24,r,h,chalk,{c:face,p:FACE.house},.22);
    T.roof(x,y,w,d,r,h+.28,d*.51,col,'hip',{c:chalk,p:FACE.house});
    const count=Math.floor(w/3.41);
    for(let i=0;i<count;i++){
        const u=(i-(count-1)/2)*3.21;
        T.roof(...at(u,d*.28),1.32,1.38,r+V,h+d*.32,.72,col,'gable',{c:face,p:FACE.house});
    }
    for(const s of [-1,1])T.block(...at(s*(w/2-1.57),-d*.18),.78,1.08,r,h+d*.54+.88,face,{c:brick,p:FACE.brick},.18);
}

function spire(T,x,y,w,h,roof=lead,tip=8){
    T.block(x,y,w,w,0,h,chalk,{c:chalk,p:FACE.house},.19);
    T.block(x,y,w+.37,w+.37,0,h+.42,marble,{c:marble,p:FACE.columns},.22);
    T.block(x,y,w*.86,w*.86,0,h+w*.62,chalk,{c:chalk,p:FACE.arcade},.2);
    T.cone(x,y,w*.62,h+w*.67,tip,roof,{c:chalk,p:FACE.columns});
    pin(T,x,y,h+w*.67+tip,.52);
}

function town(T,loop,edge,earth=[168,148,118]){
    land(T,loop,{earth,pave:[207,194,166],edge,cover:.64,verge:4.2});
}

// 圣保罗的穹顶 1710 年完成；老伦敦桥先拆除房屋，1831 年改用新桥。
// https://www.stpauls.co.uk/wren-office-drawings  https://www.londonmuseum.org.uk/collections/london-stories/london-bridge/
export function london(T,year){
    const loop=[[-55,1],[-43,-23],[-24,-37],[12,-42],[43,-27],[54,-5],[53,17],[32,27],[4,39],[-32,43],[-49,31]];
    const thames=[[-69,13],[-43,9],[-24,16],[-11,12],[6,-1],[18,-4],[37,.73],[55,-.4],[70,.93]];
    T.grid([-42,-26,-9,8,21,35],[-31,-20,-8,3,22,33],1.06,-.16);
    T.street([-44,1.53],[22,-27.19],1.42);
    T.path([[-52,3],[-25,9],[-14,5],[6,-9],[24,-11],[52,-7]],.9);
    town(T,loop,(x,y)=>Math.abs(y-6+x*.2)>11,[166,144,114]);
    channel(T,thames,5.19,[62,105,112]);
    const stone=year>=1831;
    // 伦敦桥。早期保留桥上联排商铺，后期桥面清空。
    bridge(T,12,-2,15.53,stone?5.16:5.83,1.43,{rise:stone?1.1:.67});
    if(year<1762){
        for(const s of [-1,1])for(const i of [-2,-1,0,1,2]){
            if(i===0&&s<0)continue;
            const x=12+s*2.1+i*.37,y=-2+i*2.71;
            T.roof(x,y,2.51,2.23,1.43,3.47+hash(i,s)*1.52,1.78,i%2?wine:slate,'gable',{c:chalk,p:FACE.timber});
        }
    }
    const x=-10.23,y=-13.23;
    T.plaza(x,y,12.41,9.05,-.1,[199,186,156],.96,2.04);
    if(year>=1710){
        range(T,x,y,21.4,6.77,-.1,6.27,lead);
        range(T,x+1.27,y,14.68,5.63,V-.1,6.37,lead);
        cupola(T,x+1.41,y,5.36,10.58,[111,126,135],marble,{rise:1.14,ribs:22});
        for(const s of [-1,1])spire(T,x-9.61,y+1.04+s*3.03,2.74,8.21,lead,3.84);
    }else{
        T.block(x,y,19.41,6.5,-.1,2.74,chalk,{c:lime,p:FACE.arcade});
        for(const a of [-7,-3,1,5,9])T.block(x+a,y+2.67,.69,.66,0,6.18,lime);
    }
    // 塔丘石垣与白塔。东侧码头临河。
    const keep=shift(rect(10.27,8.52,2.16),32.69,-16.91);
    T.walls({wall:{t:1.68,h:3.18,c:grey},tower:{s:3.47,h:4.22,c:chalk,shape:'round',corner:true}},keep,[]);
    T.block(32.69,-16.91,10.11,8.68,0,8.88,chalk,{c:marble,p:FACE.house},.62);
    for(const s of [-1,1]){
        range(T,32.69,-16.91+s*2.14,9.89,3.6,0,8.63,lead);
        for(const u of [-1,1]){
            const X=32.69+4.65*s,Y=-16.91+u*4.11;
            T.drum(X,Y,1.58,11.91,marble,{c:chalk,p:FACE.house});
            T.dome(X,Y,1.66,12.05,slate,1.08,null,8);
            pin(T,X,Y,13.91,.45);
        }
    }
    if(year>=1894){
        // 塔桥两端悬链、中央开合桥和双层通道。初建时钢件为棕色。
        // https://www.towerbridge.org.uk/stories/top-facts-of-tower-bridge
        const x=48.45,y=.16,r=1.17,at=local(x,y,r);
        bridge(T,x,y,25.02,4.25,r,{rise:.63});
        for(const dir of [-1,1]){
            const a=dir*5.36,[tx,ty]=at(a,0);
            T.block(tx,ty,4.28,7.66,r,2.06,grey,{c:grey,p:FACE.brick});
            T.block(tx,ty,3.76,6.71,r,8.98,chalk,{c:chalk,p:FACE.arcade},.16);
            T.roof(tx,ty,6.43,3.42,r+V,9.07,3.69,lead,'hip',{c:marble,p:FACE.columns});
            for(const s of [-1,1]){
                const [a1,b1]=at(a,2.9*s);
                T.block(a1,b1,3.87,1.54,r,9.71,marble,{c:chalk,p:FACE.house});
                for(const sign of [-1,1]){
                    const [X,Y]=at(a+sign*1.26,s*2.89);
                    T.cone(X,Y,.82,9.97,2.86,slate,{c:chalk,p:FACE.brick});
                    pin(T,X,Y,12.83,.27);
                }
            }
        }
        ironwork(T,x,y,rod=>{
            const p=(u,v,z)=>[u*Math.cos(r)-v*Math.sin(r),u*Math.sin(r)+v*Math.cos(r),z];
            for(const side of [-1,1]){
                const v=side*1.84;
                rod(p(-3.54,v,7.86),p(3.54,v,7.86),.94,'#654234');
                rod(p(-3.54,v,8.37),p(3.54,v,8.37),.38,'#cb9b6d');
                for(const dir of [-1,1]){
                    const link=i=>p(dir*(7.04+i*.92),v,2.1+5.86*(1-i/6)**2);
                    for(let i=0;i<6;i++){
                        rod(link(i),link(i+1),.42,'#653d30');
                        if(i)rod(link(i),p(dir*(7.04+i*.92),v,1.47),.19,'#906244');
                    }
                }
            }
        });
    }
    if(year>=1750)bridge(T,-43,9.28,14.72,3.51,1.8);
    if(year>=1769)bridge(T,-9,10.54,15.07,3.63,.99);
    for(const [x,y,r] of [[-39,-5,-.34],[-13,-30,-.08],[1,20,-.27],[30,17,.08],[-21,29,-.04]])range(T,x,y,15.22,5.34,r,4.48,r<-.2?wine:slate);
    for(const [x,y] of [[-32,-13],[8,-23],[25,13]])spire(T,x,y,3.37,7.43,slate,6.52);
    for(const [x,y,r] of [[-34,12,.1],[-18,15,-.38],[1,2,-.58],[21,-3,.22],[32,.85,.21],[year>=1894?57.9:50,2,-.1]])boat(T,x,y,6.48,r,{sail:marble});
    districts(T,{...row,wall:brick},{trees:47,fill:144,inset:1.21,gap:.32,skip:.02});
}

// 巴黎：塞纳河双汊环抱西岱岛，巴黎圣母院西立面双塔，右岸卢浮宫连接杜伊勒里花园。
// 法国国家图书馆 1734–1739 年图尔戈巴黎图 https://gallica.bnf.fr/selections/fr/html/cartographier-paris-plans-generaux-de-la-capitale-jusqua-la-fin-du-xviiie-siecle
export function paris(T,expo){
    const outline=[[-55,-10],[-42,-28],[-15,-43],[18,-45],[44,-27],[53,-7],[48,21],[20,44],[-12,46],[-40,30],[-51,9]];
    T.grid([-39,-26,-9,8,24,38],[-32,-17,-3,11,24,34],1.22,.18);
    T.path([[-34,24],[-12,13],[2,0],[13,-18],[41,-29]],1.82);
    T.path([[-49,13],[-43,32],[-20,39],[9,39],[40,21],[45,-7],[28,-33],[4,-37],[-22,-30]],1.42);
    town(T,outline,(x,y)=>x> -32&&(y<4||x<18));
    channel(T,[[-68,-6],[-34,2],[-19,-4],[-12,-9],[2,-7],[15,-2],[28,13],[44,20],[59,24]],3.41);
    channel(T,[[-20,-4],[-11,4],[0,8],[11,13],[28,13]],3.13);
    // 岛岸下保留水道，两侧埠头用一道浅色石沿压住。
    const island=[[-16,-2],[-9,-6],[3,-4],[13,2],[20,10],[8,9],[-4,4]];
    T.walls({wall:{t:1.28,h:1.08,c:marble,top:'walk'}},island,[]);
    T.block(1,1.42,26.74,9.3,.38,1.11,[208,191,157],{c:lime,p:FACE.brick},.13);
    for(const [x,y,r,w] of [[-30,1,V,10],[-14,-1,1.16,16],[0,-7,1.8,10],[5,10,1.9,10],[15,-1,2.13,11],[23,15,1.54,10],[38,18,1.83,12]])bridge(T,x,y,w,2.85,r);
    // 双钟楼、十字中殿与一圈扶壁，平面长轴指向东。
    const at=local(7.67,3.65,.31);
    for(const s of [-1,1])for(let i=-1;i<4;i++){
        const [x,y]=at(i*1.78,3.33*s);
        T.block(x,y,.66,2.22,.31,4.75,chalk,{c:lime,p:FACE.brick});
    }
    T.roof(...at(.53,0),14.78,5.62,.31,7.63,3.96,slate,'gable',{c:chalk,p:FACE.arcade});
    T.roof(...at(1.26,0),9.12,3.04,V+.31,7.57,3.48,slate,'gable',{c:chalk,p:FACE.arcade});
    T.cone(...at(6.51,0),2.88,7.63,3.52,slate,{c:chalk,p:FACE.arcade});
    for(const s of [-1,1]){
        const [x,y]=at(-5.73,s*2.43);
        T.block(x,y,3.66,3.63,.31,9.75,chalk,{c:marble,p:FACE.house},.18);
        T.block(x,y,3.47,3.44,.31,13.13,[181,164,131],{c:marble,p:FACE.arcade},.49);
        T.block(x,y,2.47,2.51,.31,13.35,lead);
    }
    T.cone(...at(1.31,0),.74,10.58,5.76,lead);
    range(T,-6.33,-1.36,8.21,4.63,.37,5.14,slate);
    // 宫院与花园。
    cloister(T,-6.14,-21.99,16.8,13.56,-.12,{tile:slate,h:5.02,depth:3.64,tree:false});
    range(T,-22.27,-14.48,18.73,4.74,-.24,5.03);
    range(T,-14.89,-22.37,12.77,4.27,V-.08,5.29);
    T.plaza(-32.44,-19.18,9.67,5.8,-.28,[143,152,79],.98,3.37);
    for(const y of [-19.84,-13.7])lineTrees(T,[-40.74,y],[-24.54,y-5],7,1.32);
    for(const [x,y,r] of [[17,-22,.37],[35,-7,1.33],[-15,25,-.37],[13,29,.13]])range(T,x,y,16.17,4.88,r,4.64);
    if(expo){
        // 1889 年后战神广场的铁塔，四个收束的格构支脚托两层平台。
        const x=-33,y=16;
        T.plaza(x,y,9.99,9.27,0,[158,153,105],.95,3.2);
        eiffel(T,x,y);
        for(const a of [-8,8])lineTrees(T,[x+a,y-7],[x+a,y+7],5,1.24);
    }else {
        T.disc(-32,16,8.16,[144,153,88]);
        lineTrees(T,[-38,20],[-26,11],6,1.59);
    }
    for(const [x,y] of [[10,-30],[30,-16],[35,9],[-25,27],[-8,16]])grove(T,x,y,1.98,4,3.19);
    districts(T,{...row,k:'hip',roof:[[slate,4],[[121,128,132],3],[[146,102,82],1]]},{inset:1.43,fill:140,trees:52,skip:.03,gap:.29});
}

// 维也纳：棱堡与斜堤环绕老城，拆城改筑环城大道后留出两列行树。
// https://www.wien.info/en/art-culture/ringstrasse/construction-of-ringstrasse-343606
export function vienna(T,bastions){
    const loop=[[-45,-12],[-31,-34],[-13,-42],[2,-37],[24,-17],[38,-3],[40,15],[19,38],[-4,44],[-28,37],[-43,22]];
    T.grid([-33,-20,-8,8,21,33],[-28,-17,-5,8,19,30],.94,.31);
    T.path([[-38,-13],[-18,-8],[1,0],[17,17],[22,34]],1.37);
    town(T,loop,(x,y)=>x<y+22,[175,152,121]);
    const rim=loop.map(([x,y])=>[x*1.15,y*1.15]);
    if(bastions){
        const p=[];
        for(let i=0;i<loop.length;i++){
            const [x,y]=loop[i],[u,v]=loop[(i+1)%loop.length];
            p.push([x*1.23,y*1.23],[x*.98+u*.16,y*.98+v*.16],[x*.85+u*.13,y*.85+v*.13],[x*.13+u*.85,y*.13+v*.85],[x*.16+u*.98,y*.16+v*.98]);
        }
        T.walls({wall:{t:3.14,h:3.05,c:[172,152,116],fc:[151,121,89],c2:[132,142,78],top:'walk'}},p,[]);
        T.moat(1.54,2.03,[127,141,79],p,false);
    }else{
        // 环城大道从 1865 年通行，沿旧墙的绿带围成半环。
        for(let i=0;i<rim.length;i++){
            const p=rim[i],q=rim[(i+1)%rim.length];
            if(i>1&&i<5)continue;
            T.wallSeg(p,q,{t:4.64,h:.16,c:[198,187,161],top:'none'});
            lineTrees(T,p,q,7,1.56);
            lineTrees(T,[p[0]*.91,p[1]*.91],[q[0]*.91,q[1]*.91],6,1.25);
        }
    }
    // 圣斯蒂芬南塔和黄、绿、深色釉面瓦的折线拼花。
    const x=6.81,y=-2.27,r=-.27;
    T.plaza(x,y,14.21,8.67,r,chalk,.97,1.87);
    T.block(x,y,22.81,9.76,r,6.49,chalk,{c:marble,p:FACE.arcade});
    T.F.box(x,y,11.16,4.56,r,(u,v)=>{
        const t=1-Math.abs(v)/4.56,b=Math.floor((Math.abs((u+16)%5.33-2.665)+Math.abs(v)*1.19)*1.28)%5;
        const color=b===0?[205,172,78]:b===1?[97,133,109]:b===3?[206,192,126]:slate;
        return [6.51+t*7.62,...color];
    },{c:chalk,p:FACE.house});
    for(const s of [-1,1])spire(T,-3.13,y+2.57+s*3.88,3.04,7.91,lead,4.91);
    spire(T,10.66,y+3.54,4.73,12.76,copper,13.82);
    // 霍夫堡的几进宫院。
    cloister(T,-19.93,8.66,20.12,16.82,.44,{depth:4.2,h:5.24,tile:[168,91,63],tree:false});
    range(T,-16.11,20.77,21.23,5.32,.39,5.07,copper);
    range(T,-10.97,-7.49,14.45,4.7,.42,4.73,wine);
    range(T,9.97,24.04,16.48,5.29,-.18,5.31,[171,89,57]);
    for(const [X,Y] of [[-17,-18],[24,8],[-1,16]])spire(T,X,Y,3.33,6.21,copper,6.42);
    for(const [X,Y] of [[-33,-10],[8,33],[-26,22],[-9,-28]])grove(T,X,Y,1.98,4,3.19);
    districts(T,{...row,k:'hip',roof:[[wine,4],[[165,96,74],2],[slate,2],[copper,1]]},{inset:bastions?2.24:.63,fill:136,trees:41,gap:.32,skip:.03});
}

// 涅瓦河大转弯处的彼得保罗要塞、冬宫、海军部三叉街。海港使用原有独立图层。
// https://whc.unesco.org/en/list/540/
export function petersburg(T){
    const loop=[[-41,-3],[-35,-25],[-13,-44],[15,-46],[43,-27],[54,0],[48,30],[22,47],[-17,48],[-35,27]];
    T.grid([-28,-14,0,14,28,42],[-32,-19,-5,12,26,38],.92,-.23);
    for(const p of [[54,6],[45,36],[8,50]])T.street([-15,12],p,2.05);
    town(T,loop,(x,y)=>x>5&&Math.abs(y-x*.44+22)>6,[173,160,125]);
    channel(T,[[-59,23],[-27,5],[-8,-9],[11,-15],[27,-13],[43,1],[59,19]],5.21,[56,104,122]);
    channel(T,[[-38,-7],[-27,-28],[-6,-34],[9,-28],[20,-14]],2.89,[70,121,124]);
    channel(T,[[19,-14],[27,9],[19,29],[-3,37],[-31,35],[-46,43]],1.73);
    const f=shift(turn([[-20,0],[-16,-6],[-7,-6],[-2,-9],[5,-6],[15,-6],[19,0],[15,6],[5,6],[0,9],[-6,6],[-15,6]],-.32),-12.35,-20.83);
    T.block(-12.35,-20.83,31,12.11,-.32,1.21,[161,163,101],{c:grey,p:FACE.brick});
    T.walls({wall:{t:2.24,h:3.16,c:[188,161,124],c2:[124,147,82],fc:grey}},f,[]);
    range(T,-11,-21,13.81,4.47,-.31,4.69,copper,marble);
    spire(T,-17.39,-18.94,3.06,9.74,gilt,15.89);
    cupola(T,-7.62,-22.51,2.87,6.42,gilt);
    bridge(T,4.88,-28.42,10.13,2.83,-.14);
    // 冬宫与宫前广场。薄荷绿立面和白柱列围合内院。
    const mint=[132,183,150],roof=[81,131,109];
    T.plaza(6.65,7.29,14.47,10.33,-.29,[206,190,157],.95,2.39);
    const at=local(4.21,.12,-.24);
    for(const s of [-1,1]){
        range(T,...at(0,4.86*s),22.63,3.93,-.24,6.42,roof,mint);
        range(T,...at(9.35*s,0),9.73,3.82,V-.24,6.33,roof,mint);
        for(let i=-4;i<5;i++)T.drum(...at(i*2.31,6.76*s),.29,7.32,marble,{c:marble,p:0});
    }
    obelisk(T,8.18,11.77,1.09,9.52,[151,85,63]);
    range(T,-14.64,12.22,20.24,4.86,-.49,4.87,copper,[214,168,85]);
    spire(T,-14.64,12.22,3.66,8.61,gilt,11.16);
    for(const [x,y,a] of [[26,-30,.47],[37,-19,.57],[38,18,-.04],[-11,28,.13],[20,37,-.13]])range(T,x,y,14.72,4.86,a,4.8,roof);
    for(const [x,y,a] of [[26,10,-.12],[15,31,1.22],[-10,36,V]])bridge(T,x,y,7.4,2.36,a);
    for(const [x,y,r] of [[-31,6,-.24],[-14,-4,-.58],[15,-14,-.06],[40,-2,.71]])boat(T,x,y,7.73,r,{sail:marble});
    for(const [x,y] of [[-6,19],[11,20],[2,25],[20,10],[19,-24],[-8,42],[39,32],[31,-5]])grove(T,x,y,2.18,4,3.82);
    T.no=(x,y)=>x< -25&&y> -20||x< -29;
    districts(T,{...row,k:'hip',wall:[222,197,155],roof:[[roof,4],[slate,3],[wine,1]]},{trees:46,fill:108,inset:1.38,gap:.4});
}

// 下曼哈顿：半岛顺东北方向展开，百老汇斜切仓街。东河大桥只在 1883 年之后出现。
// https://www.nyc.gov/html/dot/html/infrastructure/brooklyn-bridge.shtml
export function newYork(T,brooklyn){
    const angle=.34,at=local(2,0,angle);
    const loop=shift(turn([[-27,-48],[21,-49],[25,-36],[22,-14],[23,7],[19,22],[5,42],[-1,50],[-12,44],[-21,29],[-25,3]],angle),2,0);
    T.grid([-21,-12,-3,6,15,24],[-41,-32,-23,-14,-4,5,14,23,32,41],.89,angle);
    T.path([at(-8,41),at(-5,12),at(0,-6),at(-6,-49)],1.83);
    town(T,loop,()=>false,[166,145,120]);
    // 沿西、东两岸把河口的浅水色接到堤外，仍在真水系下方。
    basin(T,[[-52,-72],[-8,-74],[-27,-39],[-25,3],[-21,29],[-12,44],[-1,50],[-19,82],[-51,62]].map(p=>at(...p)),[60,107,118],24);
    basin(T,[[21,-49],[12,-77],[56,-67],[55,21],[30,66],[-21,82],[-1,49],[5,42],[19,22],[23,7],[22,-14],[25,-36]].map(p=>at(...p)),[60,107,118],26);
    // 石砌堤岸和垂直排列的木栈桥。整条河不盖底，沿水只放房基与码头。
    T.walls({wall:{t:1.49,h:1.23,c:[153,134,110],top:'walk'},skip:(x,y)=>y< -36},loop,[]);
    for(const s of [-1,1]){
        for(let i=0;i<10;i++){
            const y=-39+i*7.39,x=s*(s<0?25.8-Math.max(0,y)*.18:23.5-Math.max(0,y-8)*.28);
            if(brooklyn&&s>0&&i===5)continue;
            const p=at(x,y),q=at(x+s*(5.14+hash(i,s)*5.03),y+.12);
            T.wallSeg(p,q,{t:1.89,h:.92,c:[151,112,74],top:'walk',fc:[105,83,64]});
            const X=x-s*3.96;
            T.block(...at(X,y),7.52,6.61,angle,1.24,[171,155,129],{c:grey,p:FACE.brick},.05);
            if(i%4===1)T.roof(...at(X,y),6.86,4.47,angle+V,3.43,1.89,[126,115,100],'gable',{c:brick,p:FACE.arcade});
            else range(T,...at(X,y-.36),6.49,4.33,angle,3.47+hash(i,s)*2.61,i%3?wine:slate,brick);
            if(i%3===1)boat(T,...at(x+4.61*s,y+3.35),6.77,angle,{sail:marble});
        }
    }
    // 南端炮台花园，西侧三一堂和北端市政厅。
    T.drum(...at(-3.67,39.5),7.83,1.18,[128,145,77],{c:grey,p:FACE.brick});
    T.drum(...at(-8,41),3.17,3.15,[167,126,83],{c:brick,p:FACE.arcade});
    for(const [u,v] of [[-4,40],[-.1,42],[-7,34],[3,36]])grove(T,...at(u,v),1.61,3,2.47);
    range(T,...at(-9,13),13.28,5.81,angle+V,6.13,slate,[155,122,88]);
    spire(T,...at(-8.63,18),3.96,10.01,slate,13.81);
    T.plaza(...at(0,-20),11.68,9.68,angle,[163,161,104]);
    range(T,...at(0,-20),16.87,5.06,angle,5.84,lead,marble);
    cupola(T,...at(0,-20),2.48,8.23,bronze,marble);
    for(const s of [-1,1])lineTrees(T,at(-10,-20+s*5.38),at(10,-20+s*5.38),6,1.29);
    for(const [x,y] of [[-10,-34],[6,-32],[6,-5],[-10,-4],[5,12],[1,24]]){
        T.block(...at(x,y),8.13,7.71,angle,1.12,[160,136,115],{c:grey,p:FACE.brick});
        for(const k of [-1,1])range(T,...at(x,y+1.79*k),7.88,3.25,angle,5.31+hash(x,k)*1.94,k>0?slate:wine,brick);
    }
    if(brooklyn){
        const x=26.8,y=5.17;
        bridge(T,x,y,34.12,3.41,.11,{rise:2.04});
        for(const s of [-1,1]){
            const X=x+7.26*s,Y=y+.81*s;
            for(const k of [-1,1])T.block(X,Y+k*1.93,2.48,1.38,.11,11.08,grey,{c:lime,p:FACE.brick});
            T.block(X,Y,2.34,5.33,.11,11.58,grey,{c:lime,p:FACE.arcade});
        }
        ironwork(T,x,y,rod=>{
            for(const s of [-1,1]){
                const p=a=>[a,a*.11+s*1.65,Math.abs(a)<7.3?5.67+.106*a*a:11.28-(Math.abs(a)-7.26)*.93];
                for(let i=-14;i<14;i++){
                    rod(p(i),p(i+1),.27,'#61503b');
                    rod(p(i),[i,i*.11+s*1.65,2.36],.14,'#59534d');
                }
            }
        });
    }
    districts(T,{...row,w:4.26,d:2.69,h0:4.83,wall:brick},{inset:1.14,fill:128,trees:32,gap:.27,skip:.01});
}
