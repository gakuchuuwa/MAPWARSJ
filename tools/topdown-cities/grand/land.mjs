/** 大城图的地面笔触。仍在原有的地面/建筑两个高度场作画，真河流从两者之间通过。 */
import {hash,noise,sm,segDist,inPoly,sdPoly} from '../field.mjs';
import {FACE} from '../town.mjs';

const green=[[68,94,49],[114,125,58],[97,125,66],[53,85,47],[129,139,72]];
const olive=[[100,109,62],[98,113,58],[112,124,61],[86,101,52],[127,131,72]];
const water=[62,115,118];
const mul=(c,k)=>c.map(v=>v*k);

export function grove(T,x,y,r=2,n=4,spread=4,colors=green) {
    for(let i=0;i<n;i++){
        const a=hash(x*23,y*11,i)*6.283, d=i?Math.sqrt(hash(y*17,x*3,i))*spread:0;
        const X=x+Math.cos(a)*d, Y=y+Math.sin(a)*d*.78;
        T.tree(X,Y,r*(i?.37+hash(X*31,Y*11,i)*.58:1),colors[Math.floor(hash(X*9,Y*8,7)*colors.length)]);
    }
}

export function land(T,loop,{earth=[174,145,102],pave=[210,184,134],dry=false,gates=[],moat=0,
    verge=7,cover=1,exits=17,wild=0,edge=()=>true}={}) {
    T.loop=loop;
    T.setGates(gates);
    T.soil(earth,{wear:14,inner:.94-wild*.36,wild,pave});
    const seed=T.seed;
    // 把城外田沿打散，避免小缩放下出现整圈齐边的底板。
    T.F.ground((x,y)=>{
        const d=T.sd(x,y);
        if(d<.35||d>24||!edge(x,y))return null;
        const n=noise(x/6,y/5,seed)*.56+noise(x/1.85,y/2.1,77)*.32+noise(x*2,y*2,17)*.12;
        const band=1-sm(d+n*12,8,23),k=.78+n*.39;
        const c=n>(dry?.63:.5)?(dry?[167,147,86]:[141,142,71]):earth;
        return [c[0]*k,c[1]*k,c[2]*k,band*(.52+n*.24)];
    });
    if(exits)T.exits(pave,exits);
    if(moat)T.moat(2.8,moat,[66,113,107]);
    // 在墙外依边长断续画林丛，给城门和临水一侧留缺口。
    for(let i=0;i<loop.length;i++){
        const [x,y]=loop[i],[x2,y2]=loop[(i+1)%loop.length],dx=x2-x,dy=y2-y,L=Math.hypot(dx,dy);
        for(let t=hash(i,4,seed)*5;t<L;t+=3.9+hash(i,t,11)*4.7){
            if(hash(i,t,seed)>cover*.76)continue;
            const d=verge+hash(i,t,23)*4.8;
            const X=x+(dx*t+dy*d)/L,Y=y+(dy*t-dx*d)/L;
            if(Math.abs(X)>72||Math.abs(Y)>69||T.sd(X,Y)<verge-1||!edge(X,Y))continue;
            if(T.gates.some(g=>Math.abs((X-g.p[0])*g.n[1]-(Y-g.p[1])*g.n[0])<4.1))continue;
            grove(T,X,Y,1.53+hash(t,i,seed)*1.49,3+Math.floor(hash(t,i,6)*4),3.9,dry?olive:green);
        }
    }
}

// 城内河道和各城的运河。整条路径一次着色，折处不留拼缝。
export function channel(T,path,width,col=water,bank=[180,165,131]) {
    T.path(path,width+.42,'canal');
    const xs=path.map(p=>p[0]),ys=path.map(p=>p[1]);
    const ends=[[path[0],path[1]],[path.at(-1),path.at(-2)]].filter(([[x,y]])=>T.sd(x,y)>5)
        .map(([[x,y],[u,v]])=>[x,y,(u-x)/Math.hypot(u-x,v-y),(v-y)/Math.hypot(u-x,v-y)]);
    const l=Math.min(...xs),r=Math.max(...xs),a=Math.min(...ys),b=Math.max(...ys);
    T.F.ground((x,y)=>{
        let d=Infinity;
        for(let i=1;i<path.length;i++)d=Math.min(d,segDist(x,y,path[i-1],path[i]));
        const e=width-d;
        if(e<-.52)return null;
        const outside=T.sd(x,y);
        let fade=1-sm(outside+noise(x/4,y/4,3)*2,3,16);
        for(const [u,v,dx,dy] of ends)if(outside>3&&Math.hypot(x-u,y-v)<width+8)
            fade*=1-sm(outside,3,7)*(1-sm((x-u)*dx+(y-v)*dy,-width,6));
        const k=.86+.23*noise(x*.34,y*2.7,8)+.055*Math.cos(x*.4+y*5);
        if(e<0)return [...mul(bank,k),fade*.97];
        return [col[0]*k,col[1]*k,col[2]*k,fade*.99];
    },(l+r)/2,(a+b)/2,(r-l)/2+width+1,(b-a)/2+width+1);
}

// 池、湖、港湾，水面压在游戏河道下面。岸边一线浅滩，向地图的水色淡出。
export function basin(T,poly,col=water,reach=0) {
    if(!reach)T.water(poly,col,.97);
    else T.F.ground((x,y)=>{
        const d=sdPoly(x,y,poly);
        if(d>5)return null;
        // 城内水边有铺石的硬岸。城外临水的一端沿岸线渐隐，避免直切出一块水色。
        const outside=T.sd(x,y),shore=sm(outside,2,9),n=noise(x/5,y/4,23);
        const edge=1-sm(d+(n-.5)*3.74*shore,-.21-2.3*shore,.12+3.06*shore);
        if(!edge)return null;
        const fade=(1-sm(outside+5*n,reach*.38,reach))*edge;
        const k=.92+.13*noise(x*.34,y*2.9,9)+.07*noise(x/6,y/4,19);
        const bank=d>-.64?1-shore:0;
        return [col[0]*k+37*bank,col[1]*k+19*bank,col[2]*k,.95*fade];
    });
    const old=T.no;
    T.no=(x,y)=>inPoly(x,y,poly)||old?.(x,y);
}

export function bridge(T,x,y,length,width,rot=0,{wood=false,rise=1.1,col=wood?[168,115,69]:[218,205,176]}={}) {
    const a=length/2,b=width/2;
    T.reserve(x,y,a,b+.5,rot);
    T.F.box(x,y,a,b,rot,(u,v)=>{
        const t=1-(u/a)**2,rail=b-Math.abs(v)<.34;
        const post=rail&&Math.cos(u*Math.PI*2/1.72)>.74;
        const h=.45+t*rise+(post?1.27:rail?.76:0);
        const k=post?1.23:rail?1.09:.92+.09*Math.sin(u*(wood?11:5.8));
        return [h,col[0]*k,col[1]*k,col[2]*k];
    },{c:mul(col,.74),p:wood?FACE.columns:FACE.arcade});
}

export function lineTrees(T,a,b,n,r=1.5,col=green){
    for(let i=0;i<n;i++){
        const t=(i+.5)/n,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t;
        T.tree(x,y,r*(.76+.46*hash(i,13,x)),col[Math.floor(hash(x*13,y*5,37)*col.length)]);
    }
}

// 公共建筑和河道占地先画。按本城街道的方向留出巷子，最后填少量小屋与院树。
export function districts(T,house,{inset=2.65,trees=55,fill=80,rows=3,gap=.66,skip=.07}={}){
    T.fill(house,{rows,inset,gap,skip,back:.87,set:.55});
    T.infill({...house,w:house.w*.81,d:house.d*.83,h0:house.h0*.92},fill,inset);
    const r=T.rnd;
    for(let i=0,n=0;i<trees*40&&n<trees;i++){
        const x=r()*112-56,y=r()*104-52;
        if(T.sd(x,y)>-inset||T.F.zAt(x,y)>.25||T.reserved(x,y)||T.streetD(x,y)<.2||T.no?.(x,y))continue;
        T.tree(x,y,.8+r()*1.26,green[Math.floor(r()*green.length)]);
        n++;
    }
}
