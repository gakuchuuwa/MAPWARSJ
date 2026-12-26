import {FACE} from '../town.mjs';
import {boat,circus,stoa,theatre,aqueduct,obelisk} from '../landmarks.mjs';
import {land,channel,bridge,districts,lineTrees,grove} from './land.mjs';
import {ramparts,terrace,sanctuary,cloister,local,marble,lime,sand,terracotta,bronze,villa,adobe,V} from './masonry.mjs';

// 迦太基：西面陆墙、比尔萨高地和东南港区。军港石造船坞的考古断代为前 3 世纪末至前 2 世纪初，
// 以约前 200 年分画，非确切落成年。英国考古团 https://www.cambridge.org/core/journals/antiquaries-journal/article/abs/excavations-at-carthage-19778-fourth-interim-report1/0CE50F90B3D6B5382B01A8D76A55DB63
export function carthage(T,naval){
    const loop=[[-55,11],[-52,-19],[-33,-42],[-12,-48],[9,-36],[17,-19],[22,8],[9,34],[-12,42],[-39,34]];
    T.grid([-42,-28,-11,3],[-32,-19,-6,9,21,35],1.21,.31);
    const onlyLand=(x,y)=>x>-3&&y>-29||y>31&&x>-38;
    ramparts(T,loop,[[-51,-19],[-53,11],[-37,33]],{color:[203,171,116],h:5.41,t:3.54,spacing:10.8,skip:onlyLand,edge:(x,y)=>x<-23&&y<26,exits:10,cover:.54});
    for(const x of [-49,-45.77])T.wallSeg([x+1,-17],[x-1,12],{t:1.68,h:2.81,c:lime});
    // 比尔萨山上的重台神殿，沿坡住宅为浅色平顶内院。
    T.plaza(-20.69,-12.73,14.66,12.52,.27,[202,166,112],.98);
    terrace(T,-20.69,-12.73,27.47,22.33,.27,4.72,lime,5);
    T.block(-20.69,-13.32,16.53,11.26,.27,10.23,marble,{c:[211,178,129],p:FACE.columns});
    T.block(-21,-14.3,13.67,8.36,.27,11.18,[207,152,86],{c:marble,p:FACE.arcade},.43);
    for(const s of [-1,1]){
        const x=-21.34+s*6.76,y=-7.4+s*1.82;
        T.block(x,y,2.63,2.57,.27,11.27,marble,{c:lime,p:FACE.brick});
        T.cone(x,y,1.43,11.35,2.47,[179,105,52]);
    }
    for(const [x,y,w,d] of [[-34,9,14.27,10.9],[-18,9.75,12.44,10.63],[-14,-33.31,14,10.8]]){
        cloister(T,x,y,w,d,.28,{tile:[201,155,101],face:lime,depth:2.87});
    }
    for(const [x,y] of [[-36,-22],[-34,-6],[-22,3],[-28,14],[-5,-31]])grove(T,x,y,2.03,4,3.54);
    T.wallSeg([-42,30],[-31,20],{t:2.76,h:2.4,c:lime,top:'walk'});
    if(naval){
        // 环形船坞围住独立的提督岛，南口接长港池；两圈放射形屋脊分别朝向水面。
        const cx=11.69,cy=-1.22;
        T.no=(x,y)=>y>15||(x>3&&y<-18);
        T.reserve(cx,cy,20.42,19.63);
        T.block(-18.81,22.37,21.78,12.5,.04,1.08,lime,{c:sand,p:FACE.brick},.07);
        for(const x of [-25.53,-18.08,-10.61])T.roof(x,21.48,9.53,6.18,V,4.84,2.05,[189,111,56],'gable',{c:marble,p:FACE.columns});
        T.wallSeg([-39,20],[-28,17],{t:3,h:1.14,c:lime,top:'walk'});
        T.wallSeg([-26,28.42],[-10,35.58],{t:2.92,h:1.68,c:lime,top:'walk'});
        T.wallSeg([19,-17],[8,-28],{t:2.61,h:3.05,c:lime,top:'cren'});
        T.disc(cx,cy,18.61,[53,112,121],1);
        T.drum(cx,cy,7.98,1.06,lime,{c:sand,p:FACE.brick},.09);
        for(const [n,r,L,d,w] of [[33,15.91,6.92,2.88,3.52],[15,6.13,4.14,2.46,2.61]]){
            for(let j=0;j<n;j++){
                const a=j/n*Math.PI*2;
                if(n===33&&Math.abs(a-V)<.24)continue;
                const x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r;
                T.block(x,y,L+.75,w,a,1.1,[202,177,128],{c:sand,p:FACE.brick},.1);
                T.roof(x,y,L,d,a,3.19,1.37,j%3?[183,94,51]:[204,132,69],'gable',{c:lime,p:FACE.arcade});
            }
        }
        T.drum(cx,cy,4.29,4.62,marble,{c:marble,p:FACE.columns});
        T.cone(cx,cy,4.31,4.87,3.91,terracotta);
        for(const [a,r] of [[.5,10.35],[2.74,10.2],[-.89,10.25]])boat(T,cx+Math.cos(a)*r,cy+Math.sin(a)*r,4.62,a+V);
        for(const x of [-7.46,27.49]){
            T.block(x,25.14,5.6,21.61,0,1.21,lime,{c:sand,p:FACE.brick},.18);
            for(const y of [20.73,26.08,31.43])T.roof(x,y,5.19,4.47,0,3.61,1.98,[167,89,49],'gable',{c:marble,p:FACE.columns});
        }
        T.wallSeg([-10,35.58],[20.93,35.58],{t:2.41,h:1.55,c:lime,top:'walk'});
        for(const [x,y,a] of [[2,24,V],[8,27,V],[17,24,V],[25,38,.52]])boat(T,x,y,8.24,a,{sail:[221,175,116]});
    }else{
        T.no=(x,y)=>x>2&&y>-20||x>-42&&y>14;
        T.wallSeg([4,7],[8,-12],{t:3.3,h:2.4,c:lime,top:'walk'});
        T.wallSeg([8,-12],[6,-29],{t:3.07,h:2.46,c:lime,top:'walk'});
        for(const y of [1,-7,-16])T.block(2,y,6.7,6.38,.09,4.14,[205,171,114],{c:lime,p:FACE.house});
        for(const [i,x] of [-35,-26,-17,-8,1].entries()){
            const y=13.9-i*.64;
            T.block(x,y,8.62,7.78,-.08,.81,lime,{c:sand,p:FACE.brick});
            T.roof(x,y-.83,7.77,4.32,-.08,3.87,1.86,terracotta,'gable',{c:marble,p:FACE.columns});
            T.wallSeg([x,y+3],[x+1,y+12.54],{t:1.55,h:1.22,c:[157,110,74],top:'none'});
            boat(T,x+3.3,y+9.84,7.23,V-.15);
        }
    }
    districts(T,{...adobe,w:5.29,d:4.17},{trees:32,fill:72,rows:2});
}

// 亚历山大城：北面法罗斯岛，长堤分东西二港；堤南按海岸走向铺设正交路网。
// https://www.cealex.org/promotion-and-dissemination/exhibitions/the-harbours-of-alexandria/harbours-antiquity/
export function alexandria(T){
    const angle=-.44;
    const outline=[[-51,22],[-19,7],[-6,3],[3,-6],[29,-17],[40,-27],[51,-19],[57,9],[44,26],[16,36],[-18,54],[-39,52]];
    T.grid([-47,-33,-19,-4,12,29,44],[8,20,32,44],.89,angle);
    T.street([-54,43],[56,-8],2.48);
    ramparts(T,outline,[[-43,44],[4,44],[55,5]],{h:4.49,t:2.53,color:lime,skip:(x,y)=>y<13-.46*x,spacing:13.67,edge:(x,y)=>y>34-.42*x&&x>0,exits:0});
    // 长堤的桥孔、水上两翼与岛岸。只把堤和岛的实体放在海面以上。
    T.wallSeg([-16,10],[-32,-28],{t:4.47,h:1.11,c:lime,top:'walk',fc:sand,f:FACE.arcade});
    T.wallSeg([-43,-21],[5,-43],{t:6.72,h:1.66,c:lime,fc:sand,top:'bank'});
    for(const [x,y] of [[-39,-23],[-29,-28],[-17,-33],[-7,-38]]){
        T.block(x,y,9.83,5.81,angle,1.87,lime,{c:sand,p:FACE.brick},.18);
        T.roof(x,y,7.53,3.45,angle,4,1.47,terracotta,'gable',{c:marble,p:FACE.house});
    }
    // 方座、八棱中段、圆形上段与顶端火室，轮廓从海面升起。
    const x=4,y=-42;
    terrace(T,x,y,17.71,14.86,angle,3.48,lime);
    T.F.box(x,y,5.36,5.36,angle,(u,v)=>{
        const d=Math.max(Math.abs(u),Math.abs(v));
        return [d<4.06?14.35:3.49+(5.36-d)*8.27,223,208,170];
    },{c:marble,p:FACE.house});
    T.block(x,y,9.6,9.6,angle,18.33,marble,{c:marble,p:FACE.arcade},.52);
    T.F.box(x,y,3.52,3.52,angle,(u,v)=>Math.abs(u)+Math.abs(v)>4.98?null:[27.47,230,219,194],{c:marble,p:FACE.house});
    T.drum(x,y,3.6,27.63,marble,{c:lime,p:FACE.brick});
    T.drum(x,y,2.46,33.96,marble,{c:marble,p:FACE.columns});
    T.cone(x,y,2.73,34.08,2.26,bronze);
    T.drum(x,y,.34,38.41,[221,187,111]);
    for(const [a,b] of [[[4,-35],[14,-30]],[[32,-16],[25,-24]],[[-41,19],[-51,4]]])
        T.wallSeg(a,b,{t:1.83,h:1.17,c:lime,top:'walk'});
    for(const [x,y,r] of [[-41,-7,-.4],[-34,3,.9],[0,-14,angle],[15,-17,-.83]])boat(T,x,y,8.28,r,{sail:[234,222,183]});
    for(const [x,y,w] of [[-29,16,20],[-5,5,22],[19,-8,27],[38,-18,16]]){
        T.block(x,y,w,4.92,angle,1.51,lime,{c:sand,p:FACE.brick},.25);
        stoa(T,x,y+.37,w-.46,3.44,angle,{roof:[187,102,61]});
    }
    sanctuary(T,-15,32,16.17,8.62,angle,{height:6.66,roof:[171,86,51]});
    cloister(T,7,15,17.84,13.49,angle,{tile:[198,135,76]});
    sanctuary(T,27,6.61,18.42,9.38,angle,{roof:[175,118,76],base:2.27});
    theatre(T,38.41,15.24,7.22,-2.11);
    for(const [x,y] of [[-28,30],[9,29],[40,-4]])grove(T,x,y,2.14,4,3.97);
    districts(T,{...villa,w:5.33,d:3.26},{fill:60,trees:30,gap:.52,rows:2});
}

// 安条克夹在奥龙特斯河与西尔皮乌斯山之间。长街两侧作有顶列柱廊，河岛与东南山坡各有一层城墙。
export function antioch(T){
    const outline=[[-52,21],[-36,-6],[-9,-28],[22,-45],[36,-41],[40,-25],[53,-6],[45,7],[52,19],[34,20],[24,39],[0,37],[-13,48],[-29,40],[-48,42]];
    const angle=-.59,at=local(0,2,angle);
    T.grid([-43,-26,-11,6,24,40],[-13,1,13,28],1.14,angle);
    ramparts(T,outline,[[-44,39],[-35,-8],[34,-36],[48,-12],[23,39]],{color:[205,181,133],spacing:10.23,t:2.73,h:4.47,cover:.71,skip:(x,y)=>y< -16-.67*x});
    channel(T,[[-59,20],[-42,-2],[-25,-25],[-14,-38],[10,-44],[31,-48]],2.83);
    channel(T,[[-42,-2],[-25,-6],[-10,-16],[1,-31],[10,-44]],2.36);
    T.walls({wall:{t:1.43,h:2.78,c:lime}},[[-35,-6],[-14,-34],[2,-39],[-12,-19]],[]);
    cloister(T,-16.8,-21.62,15.46,9.67,-.93,{depth:2.23});
    bridge(T,-11.4,-16.42,9.16,3.18,.79,{rise:.89});
    bridge(T,-30,-6,8.15,2.57,1.19);
    bridge(T,-18,-30,9.83,3.18,.76);
    // 连续柱廊分段给横街让路，东端接城门。
    T.plaza(0,2,51.93,4.67,angle,[220,198,160],.98,1.73);
    for(const s of [-1,1])for(const u of [-42,-28,-14,0,14,28,42]){
        stoa(T,...at(u,s*4.21),12.37,2.51,angle,{roof:[185,111,69]});
    }
    for(const s of [-1,1])for(const k of [-1,1]){
        const [x,y]=at(s*6.94,k*3.22);
        T.drum(x,y,.85,7.66,marble,{c:marble,p:FACE.columns});
        T.drum(x,y,1.15,8.41,marble);
    }
    sanctuary(T,-15.16,28.61,16.11,8.48,angle);
    theatre(T,26.33,10.69,10.17,-2.12);
    T.plaza(3.71,27.31,6.45,6.31,angle,marble,.95,1.62);
    obelisk(T,3.71,27.31,1.47,8.95,[182,128,79]);
    stoa(T,1.11,22.71,11.82,2.68,angle);
    cloister(T,17.89,-25.41,14.82,11.64,angle,{tree:false});
    aqueduct(T,[29,34],[38,11],4.63,lime);
    for(const [x,y] of [[40,0],[36,15],[19,27],[22,34],[-19,39]])grove(T,x,y,2.19,5,4.42);
    districts(T,villa,{fill:76,trees:41,rows:2,gap:.39});
}

// 罗马：以台伯河、卡庇托利欧、广场与大竞技场组织画面。斗兽场、凯旋门只由奇观层绘制。
// 万神殿圆顶 https://www.visitpantheon.it/en/church-santa-maria-ad-martyres-pantheon/
// 奥勒良城墙 https://www.turismoroma.it/en/places/aurelian-walls
export function rome(T,period){
    const late=period==='walled',imperial=period!=='republic';
    const loop=[[-30,-33],[-10,-46],[10,-51],[28,-42],[34,-35],[48,-30],[48,-17],[56,2],[49,21],[32,35],[19,48],[-6,44],[-23,37],[-37,25],[-42,6],[-36,-14]];
    T.grid([-30,-16,2,20,34],[-34,-19,-5,11,24,38],.92,.37);
    T.path([[4,-49],[3,-23],[11,-12],[11,0],[18,19],[30,38]],1.41);
    T.path([[-27,33],[-17,14],[0,-4],[21,-19],[46,-30]],1.29);
    if(late){
        ramparts(T,loop,[[9,-50],[31,-38],[50,-10],[47,22],[26,39],[-13,42],[-38,20],[-35,-17]],
            {color:[188,129,90],h:4.85,t:2.79,spacing:8.97,edge:(x,y)=>(x>-24||y<24)&&(y>-37||Math.abs(x-6)>7),skip:(x,y)=>x<-18&&y>32||x>-4&&x<5&&y<-38});
    }else{
        // 共和时期的塞尔维乌斯城墙不围入西岸和整个战神广场。
        land(T,loop,{earth:[184,147,101],pave:[220,189,146],dry:true,cover:.64,edge:(x,y)=>(x>-24||y<24)&&(y>-37||Math.abs(x-6)>7)});
        const old=[[0,-13],[6,-26],[23,-37],[36,-23],[43,-4],[39,16],[36,33],[24,41],[4,39],[-8,24],[-3,5]];
        T.walls({wall:{h:imperial?1.67:3.56,t:2.28,c:lime},skip:(x,y)=>x<6||imperial&&y>1},old,[]);
    }
    // 地图自带台伯河。桥位沿实际河道，在两岸之间留出水色。
    T.path([[3,-50],[.6,-25],[-6,-15],[-6,19],[-13,32],[-33,38]],3.56,'canal');
    for(const [x,y,a] of [[-1,-26,.07],[-6,-9,-.07],[-6.5,12,.11],[-8.4,27,.4]])bridge(T,x,y,11.5,3.24,a,{rise:1.38});
    T.plaza(12.7,-7.24,13.43,6.4,.33,marble,.92,2.21);
    sanctuary(T,9.52,-17.18,15.25,8.4,.29,{base:2.65,roof:[193,95,51],height:6.52});
    sanctuary(T,22.57,-7.56,11.86,6.63,.37,{height:4.36,roof:[175,116,68]});
    stoa(T,11.72,-2.83,18.56,3.39,.32);
    for(const [x,y] of [[5,-6.03],[9,-5.02],[15,-9.25]])T.drum(x,y,.76,5.94,marble,{c:marble,p:FACE.brick});
    // 大竞技场以低阶席位、长轴与中脊区别于圆形剧场。
    circus(T,14.58,24.51,35.8,13.17,.51,{c:marble,ob:imperial});
    if(imperial){
        obelisk(T,12.96,23.61,1.42,9.35,[176,102,65]);
        cloister(T,24.7,9.84,18.96,13.33,.47,{tile:[186,87,48],h:4.12});
        // 低矮筒壁、阶梯形圆肩、天窗和朝北的柱廊。
        const x=-15.38,y=-21.48;
        T.reserve(x,y-2,8.41,11.16);
        T.drum(x,y,7.66,5.88,[211,172,125],{c:[190,129,84],p:FACE.arcade});
        T.drum(x,y,7.44,6.34,marble);
        T.F.box(x,y,6.91,6.91,0,(u,v)=>{
            const r=Math.hypot(u,v);
            if(r>6.91)return null;
            if(r<1.07)return [10.47,45,39,37];
            const k=r<1.34?1.4:.95+.07*Math.cos(Math.atan2(v,u)*24);
            return [6.58+Math.sqrt(48-r*r)*.65+(r<1.34?.23:r>5?.14*Math.sin(r*9):0),167*k,160*k,139*k];
        },{c:lime,p:FACE.brick});
        stoa(T,x,y-7.76,11.73,5.55,.02,{roof:bronze});
        theatre(T,-20.15,4.82,8.98,.74);
    }else{
        cloister(T,-16,-19.64,13.92,12.83,.02,{tile:[181,110,77]});
        cloister(T,25.71,9.47,15.8,11.82,.47);
        T.disc(-20.72,6.32,9.41,[141,148,79]);
        lineTrees(T,[-27,8],[-18,2],5,1.54);
    }
    aqueduct(T,[46.8,32.6],[33.27,13.56],5.57,lime);
    aqueduct(T,[33.27,13.56],[32.57,2.83],5.57,lime);
    for(const [x,y] of [[-26,-7],[22,-27],[6,10],[38,-12],[-15,17],[6,36]])grove(T,x,y,2.04,5,3.87);
    districts(T,{...villa,w:5.19,d:3.23},{inset:late?2.73:.91,trees:54,fill:149,gap:.35,skip:.025});
}
