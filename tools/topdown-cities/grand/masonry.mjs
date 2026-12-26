/** 砌筑构件。围墙用各城自己的折线与开口，列柱、台阶、檐口跟随建筑的主轴。 */
import {FACE,hash} from '../town.mjs';
import {H} from '../plan.mjs';
import {land,grove} from './land.mjs';

export const marble=[230,218,189],lime=[203,183,146],sand=[194,156,108],terracotta=[180,86,51],
    lead=[94,111,124],bronze=[77,128,119],gilt=[240,181,72],grey=[156,147,129];
export const V=Math.PI/2, tint=(c,k)=>c.map(v=>v*k);
export const villa=H('hip',6.12,4.02,[[terracotta,3],[[194,112,72],3],[[156,76,51],2],[[211,155,102],1]],marble,2.84,1.74);
export const adobe=H('flat',5.7,4.33,[[[211,179,127],3],[[194,151,109],2],[[223,193,152],3],[[178,132,91],1]],sand,3.01,1.21);
export const local=(x,y,r)=>(u,v)=>[x+u*Math.cos(r)-v*Math.sin(r),y+u*Math.sin(r)+v*Math.cos(r)];

export function ramparts(T,outline,gates,{color=lime,h=4.51,t=2.74,spacing=12.49,round=false,tile=null,
    skip,corner=false,gate='twin',...plain}={}){
    land(T,outline,{earth:[187,151,101],pave:[222,193,146],dry:true,cover:.61,gates:gates.map(p=>Math.atan2(p[1],p[0])),...plain});
    const fc=tint(color,.86),shape=round?'round':'square';
    T.walls({
        wall:{t,h,c:color,fc,c2:tint(color,.88)},
        tower:{every:spacing,corner,s:t+1.54,h:h+1.21,c:color,fc,shape,roof:tile?(round?'cone':'hip'):null,rc:tile,rk:.58,clear:7.5},
        gate:{w:6.53,d:4.47,h:h+.88,c:color,fc,kind:gate,shape,ts:4.83,th:1.39,troof:tile?(round?'cone':'hip'):null,roof:tile,rk:.72},skip
    });
}

export function terrace(T,x,y,w,d,r,h,c=marble,n=3){
    const face={c:tint(c,.89),p:FACE.brick};
    for(let i=0;i<n;i++)T.block(x,y,w-i*1.04,d-i*1.04,r,h*(i+1)/n,c,face,.07);
}

// 列柱神庙。基座石级、柱列、山墙、屋脊在缩小后仍有明暗分界。
export function sanctuary(T,x,y,w,d,r=0,{roof=terracotta,stone=marble,base=1.56,height=5.23}={}){
    const at=local(x,y,r),a=w/2,b=d/2;
    T.reserve(x,y,a+1.53,b+1.71,r);
    terrace(T,x,y,w+2.33,d+2.33,r,base,stone);
    T.block(x,y,w*.73,d*.65,r,base+height*.88,tint(stone,.96),{c:tint(stone,.62),p:FACE.gate},.2);
    T.block(x,y,w-.31,d-.31,r,base+height,stone,{c:stone,p:FACE.columns},.18);
    for(const s of [-1,1]){
        const count=Math.round(w/1.64);
        for(let i=0;i<=count;i++){
            const [X,Y]=at(-a+.37+(w-.74)*i/count,s*(b-.01));
            T.drum(X,Y,.35,base+height-.11,stone,{c:stone,p:0},.17);
        }
    }
    T.roof(x,y,w+.43,d+.3,r,base+height+.41,d*.245,roof,'gable',{c:stone,p:FACE.columns});
    for(const s of [-1,1]){
        const [X,Y]=at(s*(a-.13),0);
        T.roof(X,Y,d+.5,.49,r+V,base+height+.3,.43,stone,'hip');
        T.drum(X,Y,.41,base+height+d*.245+1.01,stone,{c:stone,p:0},.2);
    }
}

// 带内庭的宅院/修院。短边退让，四屋面在角部交接，院心可留作树池。
export function cloister(T,x,y,w,d,r=0,{tile=terracotta,face=marble,h=3.09,depth=3.04,tree=true,p=FACE.columns}={}){
    const at=local(x,y,r);
    T.plaza(x,y,w/2,d/2,r,[198,171,121],.95,2.22);
    for(const s of [-1,1]){
        T.roof(...at(0,s*(d-depth)/2),w,depth,r,h,depth*.46,tile,'hip',{c:face,p});
        T.roof(...at(s*(w-depth)/2,0),d-depth*.95,depth,r+V,h,depth*.46,tint(tile,.93), 'hip',{c:face,p});
    }
    if(tree)grove(T,...at(w*.062,-d*.05),1.63+hash(x,y)*.62,3,1.87);
}

export function pin(T,x,y,z,s=1,metal=gilt){
    T.drum(x,y,.22*s,z+3.14*s,metal,{c:metal,p:0},0);
    T.dome(x,y,s*.64,z+.47*s,metal,1);
    T.dome(x,y,.39*s,z+2.51*s,metal,1);
}

// 圆鼓座、肋穹顶、采光亭及尖顶分层搭接。颜色由各城选择。
export function cupola(T,x,y,r,z,skin,wall=marble,{rise=.88,lantern=true,ribs=16}={}){
    const h=z+r*rise;
    T.drum(x,y,r*1.04,z-.32,wall,{c:wall,p:FACE.arcade},.35);
    T.drum(x,y,r*1.09,z,tint(wall,.96),{c:wall,p:FACE.columns},.18);
    T.dome(x,y,r,z+.14,skin,rise,{c:skin,p:0},ribs);
    if(lantern){
        T.drum(x,y,r*.234,h+r*.3,wall,{c:wall,p:FACE.columns},.16);
        T.dome(x,y,r*.26,h+r*.3,skin,1.1,null,8);
        pin(T,x,y,h+r*.58,Math.min(1,r*.18));
    }else pin(T,x,y,h,Math.min(1,r*.19));
}
