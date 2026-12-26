/** 东亚殿宇、院落。以地图上的一像素为一单位，屋檐、台基与地面分别受光。 */
import {FACE, noise, hash} from '../town.mjs';
import {Field, K, YK, ZK} from '../field.mjs';

export const pi=Math.PI, V=pi/2, m=(col,k)=>col.map(v=>v*k), ink=[75,94,99], slate=[100,107,108],
    red=[197,78,45], clay=[183,150,107], stone=[215,199,163], ochre=[198,165,113],
    trees=[[76,99,49],[104,121,54],[101,132,67],[61,87,47],[124,136,71]];
export const P=(x1,y1,x2,y2)=>[[x1,y1],[x2,y1],[x2,y2],[x1,y2]];

export function timber(T) {
    const F=T.F;
    const colour=(x,y)=>trees[Math.floor(hash(18*x,21*y,3)*trees.length)];
    const tree=(x,y,r=1.5)=>T.tree(x,y,r,colour(x,y));
    const plaza=(x,y,w,h,col,stroke=0)=>T.plaza(x,y,w/2,h/2,0,col,.97,stroke);
    const frame=(x1,y1,x2,y2,t,h,color,top='walk')=>T.walls({wall:{t,h,c:color,top,fc:m(color,.96)}},P(x1,y1,x2,y2),[]);

    // 细瓦垄、歇面脊线、檐口和鸱尾。色彩集中在朱柱和屋脊，不铺亮黄瓦。
    function roof(x,y,w,d,z,rise,col=ink,rot=0,trim=0,face=red){
        const a=w/2,b=d/2,j=Math.max(0,a-b*.79);
        F.box(x,y,a,b,rot,(u,v)=>{
            const l=a-Math.abs(u), f=b-Math.abs(v), e=Math.min(f,l/.79);
            const p=e/b, diag=Math.abs(f-l/.79);
            const corner=(Math.abs(u)/a)**4*(Math.abs(v)/b)**2;
            const ridge=Math.abs(v)<.22 && Math.abs(u)<j+.18;
            const hip=diag<.17;
            const tip=Math.max(0,1-Math.abs(Math.abs(u)-j)/.58)*Math.max(0,1-Math.abs(v)/.46);
            const h=z+rise*(.73*p+.27*p*p+.19*corner)+(ridge?.23:hip?.12:0)+tip*trim*.93;
            let k=1+.11*Math.sin(2*pi*(f<l/.79?u:v)/.54)+.07*(noise(x+u*2,y+v*2,77)-.5);
            let tint=col;
            if(e<.13)k*=.48;
            else if(e<.38){k*=1.32;if(trim===2)tint=[167,138,89];}
            if(ridge||hip) {k=ridge?1.37:1.14;tint=trim===2?[174,145,94]:m(col,1.20)}
            if(tip>.13&&trim>0){k=1.14;tint=trim===2?[233,177,76]:[124,136,122]}
            return [h,tint[0]*k,tint[1]*k,tint[2]*k];
        },{c:face,p:FACE.columns});
    }
    function hall(x,y,w,d,base,height,rise,col=ink,trim=1,rot=0){
        const face={c:[193,168,131],p:FACE.brick};
        T.block(x,y,w+1.2,d+1.1,rot,base,stone,face,.12);
        T.block(x,y,w+.45,d+.5,rot,base+.25,m(stone,1.08),face,.08);
        if(!rot&&base>=1.05)for(let i=0;i<4;i++)T.block(x,y+d/2+1.72-i*.32,w*.29,.42,0,.26+(base-.12)*i/4,stone,null,.02);
        if(trim===2){
            roof(x,y,w,d,base+height*.62,rise*.60,col,rot,1);
            roof(x,y-.27,w*.855,d*.74,base+height+.6,rise,m(col,1.14),rot,2);
        } else roof(x,y,w,d,base+height,rise,col,rot,trim);
    }
    function gate(x,y,w,d,z,rot=0,primary=false){
        // 门楼檐口退进台基，朝南的木门置于夯土墩台之间。
        const h=z+(primary?.72:.12), t=primary?1.75:.95;
        T.block(x,y,w+.55,d+t,rot,h,[212,187,143],{c:[199,166,121],p:FACE.brick},.18);
        if(rot===0){
            for(const a of (w>=11?[-1,0,1]:[0])){
                const xx=x+a*w*.245, yy=y+(d+t)/2;
                const halfWidth=Math.min(1.4,w*(a?.066:.093));
                F.box(xx,yy+.08,halfWidth+.22,.21,0,(u)=>[Math.min(h-.24,h*.74+.12),123,68,39],{c:[148,83,46],p:0});
                F.box(xx,yy+.26,halfWidth,.12,0,()=>[Math.min(h-.42,h*.68),96,59,37],{c:[29,21,17],p:0});
            }
        }
        roof(x,y,w,d,h+1.94,1.95,ink,rot,1);
        if(primary)roof(x,y-.32,w*.80,d*.67,h+3.98,2.36,m(ink,1.17),rot,2);
    }
    function colonnade(x,y,len,rot=0){roof(x,y,len,2.05,2.25,1.14,[85,97,99],rot,0,[165,75,52])}


    function court(cx,cy,w,h,k,official=false){
        const r=hash(k,77,512), dx=hash(k,13,9), warm=hash(k,4,1);
        const col=official?[77,92,98]:warm<.18?[137,115,82]:warm<.5?[101,103,99]:warm<.76?[112,115,114]:[87,95,96];
        const plaster=official?[178,78,48]:[197,170,131];
        const X=cx+w/2,Y=cy+h/2;
        plaza(cx,cy,w,h,[179+r*17,154+dx*13,107+r*9]);
        frame(cx-w/2,cy-h/2,X,Y,.53,.91,official?[180,106,73]:[169,136,90]);
        const depth=h*(.26+.09*dx),ht=official?3.45:1.86+.7*r;
        const north=cy-h/2+depth/2+.47;
        if(official)hall(cx,north+.47,w*.76,depth,.86,ht,2.55,ink,1);
        else T.roof(cx,north,w-.71,depth,0,ht,1.62,col,r>.5?'hip':'gable',{c:plaster,p:FACE.house});
        for(const s of [-1,1]){
            const bw=Math.min(3.37,w*.238), dd=h-depth-2.91;
            const sx=cx+s*(w/2-bw/2-.26),sy=Y-dd/2-1.86;
            if(r<.25&&s===1||r>.78&&s===-1)tree(sx,sy,1.69);
            else T.roof(sx,sy,dd,bw,V,ht*.81,1.38,m(col,.98+.13*dx),'gable',{c:plaster,p:FACE.house});
        }
        if(r>.33||official)T.roof(cx,Y-.78,w*(official?.44:.47),2.19,0,ht*.86,1.14,m(col,1.12),'hip',{c:plaster,p:FACE.columns});
        if(w>10.4&&h>9.6)tree(cx+(dx>.47?1:-1)*w*.13,cy+h*.13,1.19+r*.56);
    }
    // 以永宁寺的九层方塔为准。各层檐口单独投影，塔心仍在原高度场投下阴影。
    function pagoda(x,y,levels=9,size=1,body=red,tile=[94,117,123],octagon=false) {
        const towerSheets=T.eaves??=[];
        T.block(x,y,13.72*size,13.72*size,0,.78,[190,181,158],{c:[156,145,133],p:2});
        T.block(x,y,12.68*size,12.68*size,0,1.46,[228,209,174],{c:[196,181,162],p:2});
        // 用塔心投影，每层飞檐单独投到同一透视下，避免高度场把九层屋顶连成一道墙。
        for(let k=0;k<levels;k++){
            const half=(6.06-.394*k)*size, z=(5.08+3.07*k)*size;
            const floor=new Field(20,24), b=z-.24, eave=z-b;
            F.box(x,y,half*.752,half*.752,0,()=>[z+.63,94,73,58],{c:body===red?[206,78,40]:body,p:4});
            floor.box(0,0,half,half,0,(u,v)=>{
                const r=Math.max(Math.abs(u),Math.abs(v),octagon?(Math.abs(u)+Math.abs(v))/Math.SQRT2:0), s=half-r;
                if(s<0)return null;
                const rise=k===levels-1?2.03*size*s/half:.50*s;
                const edge=Math.abs(Math.abs(u)-Math.abs(v))<.19;
                const k0=edge?1.24:s<.14?1.18:.97+.11*Math.cos((Math.abs(u)>Math.abs(v)?v:u)*11);
                const col=s<.21?[213,168,98]:tile;
                return [eave+rise+.57*(u*v/half**2)**4+(edge?.12:0),...m(col,k0)];
            },{c:[170,99,51],p:FACE.columns});
            if(k<levels-1){
                const radius=(half-.394*size)*.79;
                floor.box(0,0,radius,radius,0,()=>[3.42*size,76,66,48],{c:body===red?[214,86,48]:body,p:FACE.columns});
            }else{
                floor.box(0,0,.16,.16,0,()=>[7.44*size,229,181,78],{c:[214,157,71],p:0});
                for(let j=0;j<5;j++){
                    const r=(j===4?.43:.97-.15*j)*size;
                    floor.box(0,0,r,r,0,(u,v)=>Math.hypot(u,v)>r?null:[(2.84+j*1.14)*size+.21*(1-Math.hypot(u,v)/r),245,182,63],{c:[239,166,55],p:0});
                }
            }
            const img=floor.render();
            towerSheets.push({input:img.build,raw:{width:img.w,height:img.h,channels:4},
                left:Math.round((F.W/2+x)*K-img.w/2),top:Math.round((F.cy+y*YK-b*ZK-floor.cy)*K)});
        }
    }
    return {roof,hall,gate,frame,colonnade,court,pagoda,tree,plaza};
}
