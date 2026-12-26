import {rect,ring,shift,FACE,hash} from '../town.mjs';
import {boat} from '../landmarks.mjs';
import {timber,ink,slate,V,stone,clay,ochre} from './timber.mjs';
import {enclosure,compound,terrace,avenue,north,ochreWall,jade,gold,brick} from './walls.mjs';
import {basin,channel,bridge,districts,lineTrees,grove} from './land.mjs';

// 临淄大城西南隅嵌入小城，台榭集中于小城，东侧近淄水。
// https://www.sdxc.gov.cn/rdtj/202507/t20250712_16200152.htm
export function linzi(T,c){
    const {court,gate,roof,frame,hall}=timber(T);
    const outline=[[-42,-43],[-2,-48],[26,-42],[45,-32],[48,-4],[43,19],[31,31],[0,36],[-3,46],[-50,45],[-52,3],[-43,0]];
    T.grid([-32,-16,2,20,34],[-30,-15,0,16,30],1.42,-.11);
    enclosure(T,c,outline,[[-22,-47],[25,-42],[48,0],[28,32],[-18,45,true],[-51,24],[-43,-15]],
        {depth:3.61,height:4.67,moat:1.7,color:[194,157,102],earth:[175,141,91],dry:true,spacing:19,edge:(x,y)=>x<50});
    channel(T,[[49,-43],[53,-20],[54,4],[49,22],[43,38]],2.53,[70,115,111]);
    const inner=[[-50,3],[-35,3],[-35,-5],[-5,-5],[-5,44],[-50,44]];
    T.walls({wall:{t:2.37,h:3.61,c:[200,157,105],fc:[164,122,82]},tower:{s:3.4,h:4.4,c:ochreWall,corner:true}},inner,[]);
    T.plaza(-26.5,20,19.86,20.98,0,[196,164,112],.95);
    gate(-5,17.5,8.8,4.54,3.69,V);
    gate(-16,-5,9.13,4.53,3.73);
    // 夯土高台、台下紧凑的庭院，排水口沿城垣的斜折分布。
    terrace(T,-24.7,9.37,21.3,14.2,7.58,[91,94,88]);
    hall(-24.7,9.29,13.8,6.07,7.71,5.34,3.29,ink,2);
    for(const y of [12.41,27.57])court(-40.99,y,10.44,12.43,y);
    court(-15,28.23,13.21,16.32,37,true);
    roof(-29.54,28.93,7.99,4.9,3.65,1.78,slate);
    for(const x of [-37,-21,-9])grove(T,x,39.34,2.1,5,3);
    frame(5,-25,28,-7,1.09,1.95,[164,120,76]);
    for(const x of [9.67,16.61,23.44])for(const y of [-20.28,-12.4])roof(x,y,5.93,4.77,2.46,2.15,[135,115,84]);
    court(-30,-27.84,16.2,18.34,16,true);
    court(11.46,14.31,16.12,16.03,8);
    court(27.1,9.13,11.87,13.59,9);
    districts(T,{...north,roof:[[[107,108,99],3],[[137,115,82],3],[[87,94,88],2]]},{trees:77});
}

// 平城：北部宫苑、南郭里坊，西侧沿水，南郊的礼制空间独立于民宅。
// https://www.pingcheng.gov.cn/pcqrmzfz/sqglcyjj/202009/cae6a468831648afaa98662286b5667b.shtml
export function pingcheng(T,c){
    const {hall,court,gate,frame,plaza,roof,colonnade}=timber(T);
    const perimeter=[[-37,-48],[34,-48],[39,-28],[46,-17],[47,35],[37,41],[-41,41],[-47,30],[-47,-19],[-37,-28]];
    T.grid([-33,-18,0,18,34],[-21,-4,10,25],1.25);
    enclosure(T,c,perimeter,[[2,-48],[-47,-10],[-47,25],[47,-4],[47,24],[0,41,true]],
        {height:4.41,depth:3.45,color:ochreWall,earth:[163,143,104],moat:1.93,dry:true,cover:.73,corners:[[-37,-48],[34,-48]],edge:(x,y)=>Math.abs(x)>18||y<41});
    frame(-32.15,-42.31,31.04,-3.91,1.93,3.61,[173,130,84]);
    compound(T,0,-23.8,36.3,31.93,{tile:[62,87,96],paired:true,base:2.33});
    for(const s of [-1,1]){
        const x=s*24.35;
        terrace(T,x,-31.2,10.37,12.51,6.45,slate);
        hall(x,-14.15,9.34,5.9,1.41,3.53,2.66,[77,104,104]);
        colonnade(x,-7.88,11.48);
        for(const y of [-22,-17,-10])grove(T,s*29.68,y,1.76,3,1.64);
    }
    gate(0,-4.33,13.46,4.92,3.82,0,true);
    avenue(T,0,-1.4,39,6.52);
    for(const s of [-1,1])for(const [j,y] of [4.37,18.1,31.7].entries()){
        for(const [i,x] of [11.58,25.9,38.75].entries()){
            if(j===2&&i===2)continue;
            court(x*s,y,i===2?8.79:12.38,11.53,j*12+i+s*21,j===0&&i===1&&s>0);
        }
    }
    for(const y of [10.98,24.98])for(const s of [-1,1])lineTrees(T,[s*7,y],[s*40,y],7,1.09);
    // 南郭城门外留出礼制空间。
    for(const x of [-12,12])grove(T,x,52,2.67,6,4.68);
    for(const s of [-1,1]){
        plaza(s*36.28,32.58,7.37,6.3,[187,160,119]);
        roof(s*36.28,32.58,6.93,4.73,2.85,1.71,slate);
    }
    districts(T,north,{fill:21,trees:38,rows:1});
}

// 邺北城与南城共用一段城墙；三台沿北城西垣排列，南城以朱明门为中轴。
// https://www.hbswwkg.com/2021-04/16/content_8466360.html
export function ye(T,c){
    const {court,gate,hall,frame,colonnade}=timber(T);
    const loop=[[-43,-49],[44,-49],[44,-9],[49,-5],[49,35],[39,49],[-35,49],[-48,37],[-48,-3],[-43,-9]];
    T.grid([-29,-14,4,22,35],[-32,-17,-9,8,27],1.06);
    enclosure(T,c,loop,[[-16,-49],[25,-49],[44,-25],[49,10],[49,30],[4,49,true],[-48,29],[-48,9]],
        {height:4.55,color:[192,158,108],moat:2.12,corners:[[44,-49],[39,49],[-35,49]],edge:(x,y)=>x>-46||y>-8});
    T.wallSeg([-44,-9],[44,-9],{t:2.69,h:4.3,c:ochreWall,fc:clay});
    for(const x of [-24,4,29])gate(x,-9,8.3,4.27,4.51);
    for(const [i,y] of [-42.24,-28.92,-15.91].entries()){
        const h=i===1?9.03:6.74,w=i===1?15.67:12.08;
        terrace(T,-43.42,y,w,10.44,h,i===1?jade:ink);
        if(i===1)hall(-43.42,y,10.18,5.14,h,5.71,3.18,jade,2);
    }
    for(const y of [-36.27,-23.55])T.block(-43.42,y,2.83,4.65,0,5.45,stone,{c:clay,p:FACE.arcade});
    compound(T,-5,-29.23,36.49,28.94,{tile:[81,94,103],wall:[171,112,74]});
    for(const x of [20.43,33.53])for(const y of [-37.56,-21.6])court(x,y,11.77,13.33,x+y);
    basin(T,shift(ring(4.5,10.53,16),-29.6,-33.16));
    for(const y of [-43,-37,-31,-26,-19])grove(T,-32.6,y,1.96,3,2.1);
    compound(T,4,7.25,36.61,24.11,{tile:jade,paired:true});
    for(const x of [-9.23,17.23])colonnade(x,22.32,8.56);
    avenue(T,4,21.28,46,7.54);
    frame(-20,-6.1,27,26.4,1.49,2.77,[173,125,80]);
    gate(4,26.4,11.63,4.12,2.96);
    for(const [i,x] of [-35.13,-22.64,-8.76,16.42,30.5].entries()){
        court(x,36.72,11.52,13.76,i+8,i===3);
        if(i===0||i===4)for(const [j,y] of [2.71,18.93].entries())court(i?36.15:x,y,i?14.27:15.74,13.65,i*2+j+1);
    }
    districts(T,north,{trees:52,fill:36});
}

// 开封：外城、里城、宫城。御街过州桥；汴河向东南出水门，金代不再画北宋的满河漕船。
// 故宫博物院《北宋东京开封府城的形制布局》https://img.dpm.org.cn/Uploads/File/2019/11/25/u5ddbb7e042505.pdf
export function kaifeng(T,c,jin){
    const {court,hall,gate,roof,frame,plaza,colonnade}=timber(T);
    const loop=[[-48,-38],[-23,-44],[31,-45],[49,-39],[54,5],[51,40],[44,46],[-15,46],[-50,39],[-53,6]];
    T.grid([-39,-25,-13,0,14,27,39],[-34,-20,-8,8,22,32],1.14);
    T.street([0,0],[0,46],3.36);
    const by=x=>x<0?10.5+.27*x:10.5+.22*x;
    const skip=(x,y)=>Math.abs(y-by(x))<4.69;
    enclosure(T,c,loop,[[-34,-42],[2,-45],[50,-19],[52,4],[51,32],[26,46],[0,46,true],[-32,43],[-51,20],[-50,-20]],
        {skip,height:4.32,depth:2.62,moat:2.26,gateWidth:8.66,color:[187,158,118],spacing:13.64});
    avenue(T,0,.8,43,6.86);
    // 汴河岸两列沿街铺不是封闭的里坊，河面留出一条连续的船路。
    const river=[[-64,-6.4],[-43,-1.11],[-32,1.44],[-18,5.63],[0,10.5],[16,12.98],[35,18.37],[62,24.13]];
    channel(T,river,jin?2.62:3.84,jin?[92,113,96]:[63,118,116]);
    T.walls({wall:{t:2,h:3.32,c:ochreWall,fc:clay},tower:{s:2.74,h:3.84,c:ochreWall,every:11.16},skip},[[-32,-32],[30,-32],[32,31],[-31,31]],[]);
    for(const [x,y] of [[-31,-18],[31,-15],[31,5],[-31,18]])gate(x,y,6.75,3.54,3.4,V);
    for(const [x,y] of [[0,31],[0,-32]])gate(x,y,10.74,4.54,3.61);
    for(const x of [-51.9,-31.2,31.6,52.23]){
        for(const s of [-1,1])roof(x,by(x)+s*4.96,4.11,3.23,5.1,1.69,ink,V);
        T.block(x,by(x),1.53,9.1,-.15,2.37,clay,{c:[151,113,78],p:FACE.arcade},.12);
    }
    bridge(T,0,10.52,12.2,6.04,V,{rise:1.19});
    bridge(T,-18,5.76,11.64,3.29,1.78,{wood:true,rise:1.26});
    bridge(T,38.21,19.09,11.39,3.53,1.88,{wood:true,rise:1.75});
    if(!jin){
        for(const [x,a] of [[-44,.22],[-35,.26],[-23,.22],[-8,.26],[9,.14],[20,.24],[27,.28],[45,.16]])
            boat(T,x,by(x)+hash(x,5)*1.85-1.12,5.62+hash(x,4),a,{k:.31,sail:[223,191,127]});
    }
    plaza(0,-15.5,33,27.6,[190,162,119]);
    frame(-16.5,-29.3,16.5,-1.68,1.46,3.29,[168,82,53]);
    for(const s of [-1,1]){
        colonnade(s*14.6,-16.8,21.57,V);
        for(const y of [-21.41,-11.47])hall(s*11.16,y,5.59,4.3,.9,2.62,1.98,slate);
        roof(s*9.9,-2.16,5.57,4.41,5.23,2.06,jade,0,1);
        grove(T,s*15.26,-5.7,1.71,3,2);
    }
    hall(0,-25,13.9,4.51,.97,3.4,2.18,ink);
    hall(0,-15.7,15.63,8.44,1.86,5.25,3.31,[76,118,108],2);
    gate(0,-1.71,14.16,4.7,3.14,0,true);
    for(const [i,x,y] of [[1,-23.38,-19.72],[2,23.4,-20.1],[3,23.34,-5.04],[4,-21.99,20.96],[5,12.23,23.12]])court(x,y,11.47,i===4?11.16:12.91,i,i===3);
    for(const s of [-1,1])for(const i of [0,1,2]){
        const x=s*(7.69+i*6.59);
        roof(x,by(x)-6.52,5.74,3.21,2.69,1.51,i===0?slate:ink,.21);
    }
    districts(T,{...north,w:5.3,d:3.22},{trees:72,fill:88,gap:.44,skip:.04});
}

// 北京：1553 年外城接于内城之南，北海、中海、南海在紫禁城西侧。天坛由原来的奇观层绘制。
// https://ghzrzyw.beijing.gov.cn/zhengwuxinxi/zxzt/wsghs/2021dyj/d3j/202102/t20210203_2252076.html
export function beijing(T,c,outer){
    const {roof,frame,gate,hall,plaza,court}=timber(T);
    const N=outer?-47:-46,S=outer?22:43,R=outer?45:50,sy=outer?-13:0;
    const p=outer?[[-45,N],[45,N],[45,22],[55,22],[55,49],[-55,49],[-55,22],[-45,22]]:rect(50,44.5).map(([x,y])=>[x,y-1.5]);
    const gates=[[-R,-26],[R,-26],[-R,8],[R,8],[-26,N],[26,N]];
    if(outer)gates.push([-55,36],[55,36],[-27,49],[0,49,true],[27,49]);
    else gates.push([-29,S],[0,S,true],[29,S]);
    T.grid([-32,-20,0,20,32],[-34,-22,-10,2,15,26,38],1.17);
    enclosure(T,c,p,gates,{corners:[[-R,N],[R,N],[-R,S],[R,S]],height:5.39,color:brick,depth:3.37,moat:2.9,spacing:17.4});
    // 内城南垣、正阳门瓮城。
    if(outer){
        T.wallSeg([-R,S],[R,S],{t:3.25,h:5.45,c:brick,fc:[123,122,118]});
        for(const x of [-28,28])gate(x,S,9.8,4.57,5.39);
        for(const x of [-7.22,7.22])T.wallSeg([x,S],[x,S+6],{t:1.62,h:3.88,c:brick});
        T.wallSeg([-7.22,S+6],[7.22,S+6],{t:1.62,h:3.88,c:brick});
        gate(0,S+6,9.2,3.9,4.78);
        gate(0,S,14.12,6.16,5.57,0,true);
        for(const x of [-43,-31,-18,18,31,43])court(x,35.74,10.52,15.74,x);
    }
    const y=sy;
    for(const [a,b,w,d] of [[-22,-16,6.7,7.32],[-20,-6,5.7,7.28],[-19,5,5.67,8.7]])basin(T,shift(ring(w,d,19),a,y+b),[68,119,123]);
    for(const [a,b] of [[-28,-15],[-23,2],[-15,10],[-25,-20],[-14,-16],[-20,-11]])grove(T,a,y+b,1.98,5,3.3);
    bridge(T,-20,y-10.2,12.22,2.69,-.13,{rise:.65});
    avenue(T,0,y+16.6,S-2.32,7.25);
    frame(-29,y-23,23,y+22,1.39,3.09,[171,77,47]);
    plaza(0,y,25.22,35.67,[198,166,120],2.21);
    T.moat(.44,1.61,[67,119,113],shift(rect(12.73,18.74),0,y),false);
    frame(-12.17,y-18.57,12.17,y+18.57,1.52,3.79,[179,70,44]);
    for(const x of [-12.23,12.23])for(const b of [-18.6,18.6])roof(x,y+b,4.2,4.11,6.14,2.51,gold,0,2);
    // 三重台基与黄瓦大殿；丹陛两侧为庑廊，靠南留出金水桥前庭。
    for(const [i,b,w,d,h] of [[0,-13.6,12.74,5.21,3.7],[1,-6.64,8.25,4.51,3.47],[2,1.33,16.27,7.1,5.73]]){
        hall(0,y+b,w,d,i===2?2.55:1.47,h,2.84,gold,i===1?1:2);
    }
    for(const s of [-1,1]){
        roof(s*9.64,y,28.41,2.73,3.64,1.73,[207,135,46],V,1);
        if(s>0)for(const b of [-15,-6,3,12])hall(18,y+b,6.53,4.54,.86,3.26,2.05,jade);
        else hall(-21,y+16.46,9.27,4.11,.79,3.11,2.27,slate);
        for(const x of [3.31,6.25])bridge(T,s*x,y+11.36,3.65,1.29,V,{rise:.76});
        lineTrees(T,[s*7.64,y+23],[s*7.64,S-4],3);
    }
    roof(0,y+9.11,12.59,4.14,4.7,2.57,gold,0,2);
    T.block(0,y+18.71,13.87,5.96,0,4.61,[189,82,51],{c:[165,61,38],p:FACE.gate});
    roof(0,y+18.71,13.86,5.74,7.3,2.75,gold,0,2);
    for(const [i,b] of [-27.43,-33.1].entries())hall(0,y+b,8.87-i*1.49,4.57,2.56,4.34,2.33,ink,2);
    for(const s of [-1,1])for(const [i,b] of (outer?[-36,-25,-14,-3,8,16]:[-35,-24,-13,-2,9,20,31]).entries()){
        if(outer&&i===5)continue;
        court(s*(outer?35.51:38.3),b,outer?11.47:14.62,9.65,i+s*7);
    }
    districts(T,north,{fill:70,trees:53});
}
