/**
 * 新海战的着色程序。光、做旧、花样、海面的算法与出样图的 tools/ships/raster.mjs 一一对应，改一处两处都要改。
 *   坐标（米）：x 东、y 南、z 高。画面从南边斜着往下看：纵向压到 YK，高度按 ZK 抬；光从西北来。
 */
export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
uniform vec4 uCam; uniform float uT; uniform sampler2D uNoise;
const float YK=.74, ZK=.70, PI=3.14159265;
const vec3 SUN=vec3(-.643582,-.371572,.669131);
vec4 project(vec3 p){ float y=p.y-uCam.y; return vec4((p.x-uCam.x)*uCam.z, -(y*YK-p.z*ZK)*uCam.w, -(y*ZK+p.z*YK)/900., 1.); }
float nz(vec2 p,float s){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return texture(uNoise,(i+f+.5+vec2(s*37.,s*17.))/256.).r; }
float hs(vec2 i,float s){ return texelFetch(uNoise,ivec2(mod(i+vec2(s*37.,s*17.),256.)),0).r; }
float fbm(vec2 p,float s){ return nz(p,s)*.55+nz(p*2.1,s+1.)*.3+nz(p*4.4,s+2.)*.15; }
`;
/** 收色：天光亮部收一收、远处发灰、四角压暗，跟样图的 tone＋grade 一致。c 是 0～255 */
const GRADE = `
uniform vec2 uRes; uniform vec4 uGrade; uniform vec3 uHaze; uniform float uNight;
vec3 grade(vec3 c){
  c=max(c,0.); c=mix(c,176.+76.*(1.-exp(-(c-176.)/76.)),step(176.,c)); float lu=dot(c,vec3(.3,.59,.11)); c=lu+(c-lu)*.92;
  vec2 q=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes;
  float a=uGrade.y+(uGrade.x-uGrade.y)*pow(1.-q.y,1.6)+.10*(fbm(q*vec2(5.,6.),90.)-.5); c=mix(c,uHaze,a);
  float L=dot(c,vec3(.3,.59,.11)), e=length(vec2(q.x-.5,(q.y-.5)*.9))*1.42, v=1.-uGrade.z*e*e*e*1.5, hi=clamp((L-90.)/120.,0.,1.);
  c=((L+(c-L)*.86-112.)*1.10+uGrade.w)*v*vec3(1.+.05*hi,1.,1.03-.09*hi);
  c=mix(c,c*vec3(.34,.42,.66),uNight);
  return clamp(c/255.,0.,1.);
}
`;
const SHADOW = `
uniform sampler2DShadow uShadow; uniform vec4 uLA, uLB, uLC;
vec3 lightAt(vec3 p){ return vec3(dot(p,uLA.xyz)*uLA.w+uLB.w, dot(p,uLB.xyz)*uLA.w+uLC.w, .5-dot(p,SUN)/uLC.x); }
float lit(vec3 p,float bias,float r){ vec3 q=lightAt(p+SUN*bias); if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) return 1.; float d=r/2048.;
  return (texture(uShadow,vec3(q.xy+vec2(-d,-d*.4),q.z))+texture(uShadow,vec3(q.xy+vec2(d*.4,-d),q.z))+texture(uShadow,vec3(q.xy+vec2(d,d*.4),q.z))+texture(uShadow,vec3(q.xy+vec2(-d*.4,d),q.z)))*.25; }
`;
const WAVE_AT = `
uniform sampler2D uWave; uniform vec4 uWaveBox; uniform float uChop;
vec4 waveAt(vec2 g){ return texture(uWave,(g-uWaveBox.xy)/uWaveBox.zw); }
`;

/** 船、岸、漂浮物共用：一份模型、许多条船 */
export const SHIP_MOVE = `
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aNrm; layout(location=2) in vec4 aCol; layout(location=3) in vec2 aUv; layout(location=4) in vec4 aAn;
layout(location=5) in vec4 i0; layout(location=6) in vec4 i1; layout(location=7) in vec4 i2; layout(location=8) in vec4 i3; layout(location=9) in vec4 i4;
uniform float uWindA;
vec3 tint; vec3 lpos;
vec3 turn(vec3 v){ float cr=cos(i1.x),sr=sin(i1.x),cp=cos(i1.y),sp=sin(i1.y),cy=cos(i0.w),sy=sin(i0.w); vec3 a=vec3(v.x,v.y*cr-v.z*sr,v.y*sr+v.z*cr); vec3 b=vec3(a.x*cp-a.z*sp,a.y,a.x*sp+a.z*cp); return vec3(b.x*cy-b.y*sy,b.x*sy+b.y*cy,b.z); }
vec3 moved(){
  vec3 p=aPos; int kind=int(floor(aNrm.w*127.+.5)); tint=vec3(1.);
  if(kind==1){ float sd=sign(aAn.x), r=abs(aAn.x), broke=sd<0.?i2.x:i2.y;
    if(aAn.w<broke){ float cut=.16+aAn.w*.35; p-=vec3(0.,sd,aAn.z)*r*(1.-cut); p.z-=r*cut*.25; }
    else { float ph=i1.z+aAn.y, sw=.34*cos(ph), up=max(0.,sin(ph))*.16; p+=vec3(r*sin(sw),sd*r*(cos(sw)-1.),r*up); } }
  else if(kind==2){ float a=aAn.z, big=step(1.5,i4.w), w=mix(2.1,9.5,big), d=uWindA-i0.w; vec2 q=p.xy-aAn.xy; q.y+=sin(a*w-uT*5.2+aAn.w*6.28+i3.w*40.)*a*.13; q.y+=sin(a*w*2.1-uT*8.3+i3.w*17.)*a*.04; p.xy=aAn.xy+vec2(q.x*cos(d)-q.y*sin(d),q.x*sin(d)+q.y*cos(d)); tint=i3.rgb; }
  else if(kind==3){ if(aAn.w>i1.w) p=aAn.xyz; else { float h=p.z-aAn.z, s=uT*(1.6+aAn.w*1.7)+aAn.w*40.; p.xy+=vec2(sin(s),cos(s*1.3))*.07*h; } }
  else if(kind==4){ if(aAn.w>i2.w) p=vec3(0.); }
  lpos=p; return turn(p*i4.w)+i0.xyz;
}
`;
export const SHIP_VS = HEAD + SHIP_MOVE + `
out vec3 vW; out vec3 vN; out vec3 vC; out vec2 vUv; out vec3 vL; flat out int vM; flat out vec4 vI; flat out vec4 vH;
void main(){ vec3 p=moved(); vW=p; vN=turn(aNrm.xyz); float k=.86+fract(i3.w*7.31)*.24, w=1.+(fract(i3.w*3.7)-.5)*.08; vC=aCol.rgb*255.*tint*(aCol.a*255.>8.5&&aCol.a*255.<9.5?vec3(1.):vec3(k*w,k,k/w)); vUv=aUv; vL=lpos; vM=int(aCol.a*255.+.5); vI=vec4(i2.z,i3.w,i4.w,i2.w); vH=i4; gl_Position=project(p); }`;
export const SHADE_VS = HEAD + SHIP_MOVE + `
uniform vec4 uLA, uLB, uLC;
void main(){ vec3 p=moved(); gl_Position=vec4((dot(p,uLA.xyz)*uLA.w+uLB.w)*2.-1.,(dot(p,uLB.xyz)*uLA.w+uLC.w)*2.-1.,(.5-dot(p,SUN)/uLC.x)*2.-1.,1.); }`;
export const SHADE_FS = `#version 300 es
precision mediump float; void main(){}`;
/** 战略地图小图用：船在水面上投的影子，压短一半，免得桅杆影子拖太长 */
export const CAST_VS = HEAD + SHIP_MOVE + `
void main(){ vec3 p=moved(); p.z=max(p.z,0.); vec4 q=project(vec3(p.xy-SUN.xy/SUN.z*p.z*.5,0.)); gl_Position=vec4(q.xy,0.,1.); }`;
export const CAST_FS = `#version 300 es
precision mediump float; out vec4 o; void main(){ o=vec4(.02,.04,.05,.34); }`;
export const SHIP_FS = HEAD + GRADE + SHADOW + WAVE_AT + `
uniform float uOld;
in vec3 vW; in vec3 vN; in vec3 vC; in vec2 vUv; in vec3 vL; flat in int vM; flat in vec4 vI; flat in vec4 vH; out vec4 o;
float pat(int m,vec2 q){ float u=q.x,v=q.y;
  if(m==1){ float r=v*2.6,row=floor(r); return (r-row<.13?.70:1.)*(.88+.20*nz(vec2(u*.7+row*7.3,v*9.),3.))*(fract(u*.16+row*.37)<.012?.78:1.); }
  if(m==2){ float r=v*2.4,row=floor(r); return (r-row<.14?.76:1.)*(.88+.22*hs(vec2(row,floor(u*.22+row*.31)),5.)); }
  if(m==3||m==11) return (fract(u)<.03?.90:1.)*(.94+.10*nz(vec2(u*2.4,v*1.4),8.));
  if(m==4) return (fract(v)<.085?.52:1.)*(.90+.16*nz(vec2(u*9.,v*3.),9.));
  if(m==5) return (.80+.30*hs(floor(q*9.),6.))*(fract(v*1.1)<.10?.80:1.);
  if(m==6) return (fract(u*2.2)<.28?.74:1.)*(.90+.16*nz(q*3.,4.));
  if(m==7) return .86+.30*nz(q*3.,2.);
  if(m==8) return .84+.14*nz(q*1.7,12.)+.10*nz(q*6.,16.);
  if(m==10){ float a=u*.9,b=v*1.04,i=floor(b),hf=mod(i,2.)*.5,x=fract(a+hf)-.5,y=fract(b)-.5,d=max(abs(x),abs(x)*.5+abs(y)*.9); return d>.43?.55:.92+.34*(.43-d)+.10*hs(vec2(floor(a+hf),i),4.); }
  return 1.; }
vec3 aged(int m,vec2 q,vec3 p,float z,float n,vec3 c){ float k=uOld,u=q.x,v=q.y,mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),L=dot(c,vec3(.3,.59,.11));
  if(m<=2){ bool paint=mx>1.&&(mx-mn)/mx>.60&&c.r>1., up=n>.75; float s=m==0?fbm(p.xy*.8+vec2(p.z,p.z*1.7),70.):fbm(vec2(u*.42,v*.55),70.);
    if(paint){ float ch=m==0?nz(p.xy*2.3+vec2(p.z*1.1,p.z*3.),71.):nz(vec2(u*1.5,v*3.4),71.)*.6+nz(vec2(u*4.1,v*8.),72.)*.4; c=mix(c,L*vec3(1.,.97,.92),.20*k); c=mix(c,vec3(92.,78.,62.),.75*k*step(.60,ch)); c*=1.-.16*k; }
    else { c=mix(c,L*vec3(1.,.965,.89),.50*k); c*=1.-(up?.36:.30)*k; }
    c*=1.+(s-.5)*.95*k;
    if(up&&m!=0){ c=mix(c,vec3(46.,40.,34.),.62*k*smoothstep(.54,.74,fbm(vec2(u*.55+9.,v*.7),73.))); c=mix(c,vec3(120.,116.,106.),.22*k*smoothstep(.62,.8,nz(vec2(u*1.4,v*.5),74.))); }
    else if(!up&&m!=0) c=mix(c,vec3(34.,29.,25.),.58*k*smoothstep(.52,.74,nz(vec2(u*2.4,z*.28),75.)*.7+nz(vec2(u*6.5,z*.5),76.)*.3)); }
  else if(m==3||m==11){ c=mix(c,vec3(172.,156.,124.),.30*k); c*=(1.+(fbm(vec2(u*.30,v*.34),80.)-.55)*.75*k)*vec3(.94,.93,.90); c=mix(c,vec3(84.,72.,56.),.55*k*smoothstep(.60,.80,fbm(vec2(u*.55+4.,v*.42),81.))); }
  else if(m==4||m==5){ c=mix(c,L*vec3(1.,.95,.84),.34*k); c*=(1.-.20*k)*(1.+(fbm(q*.5,83.)-.5)*.8*k); c=mix(c,vec3(60.,52.,42.),.5*k*smoothstep(.60,.78,nz(vec2(u*.8,v*.6),84.))); }
  else if(m==6){ c*=(1.+(fbm(q*.6,85.)-.5)*.7*k)*vec3(.92,.94,.90); c=mix(c,vec3(84.,92.,62.),.45*k*smoothstep(.58,.76,nz(vec2(u*.9,v*1.1),86.))); }
  else if(m==7||m==10){ c=mix(c,vec3(104.,74.,52.),.55*k*smoothstep(.50,.78,nz(p.xy*2.1+vec2(p.z,p.z*2.),87.))); c*=.84; }
  else { c*=.90; c=mix(c,L*vec3(.8,.78,.72),.22*k); }
  if(n<.6&&z<2.&&m!=3&&m!=11&&m!=9&&m!=8){ float w=nz(vec2(p.x*1.1+p.y*.9,z*2.4),88.); c=mix(c,vec3(196.,194.,182.),.26*k*smoothstep(.5,.72,w)*smoothstep(.5,.8,z)*(1.-smoothstep(1.1,1.8,z))); c=mix(c,vec3(52.,64.,44.),.62*k*(1.-smoothstep(.18,.62,z+(w-.5)*.3))); c=mix(c,vec3(26.,24.,24.),.5*k*(1.-smoothstep(.4,1.15,z))); }
  return c; }
void main(){
  float sz=0.; if(vW.z<2.2){ sz=waveAt(vW.xy).r*.62*uChop; if(vW.z<sz) discard; }
  if(vM==11&&nz(vUv*.75,61.)*.8+nz(vUv*2.6,62.)*.2>.735) discard;
  vec3 n=normalize(vN); if(n.y*ZK+n.z*YK<0.) n=-n;
  bool cloth=vM==3||vM==4||vM==9||vM==11; float z=vW.z-sz, nl=dot(n,SUN), sh=lit(vW+n*.10,.16,1.1);
  float di=(cloth?max(.34+.5*nl,nl):max(0.,nl))*(1.-.74*(1.-sh)), fillL=.20*max(0.,n.y*.8+n.z*.3)+.10*max(0.,-n.x*.4+n.y*.5), hem=.66+.34*n.z, wet=z<.5?.72+.56*z:1.;
  vec3 c=vC, ld=vL+vec3(vI.y*61.,vI.y*37.,0.);
  if(vH.z>0.&&vM==1&&vL.y*vH.y>0.){ float e=length(vec2((vL.x-vH.x)*.62,vL.z-.55))/vH.z+(nz(vL.xz*2.3,55.)-.5)*.9; c*=mix(.10,1.,smoothstep(.75,1.0,e)); c=mix(c,vec3(190.,158.,112.),.55*smoothstep(.95,1.05,e)*(1.-smoothstep(1.05,1.35,e))); }
  if(vI.x>0.&&vM!=9){ float q=fbm(ld.xy*.33,57.)+(1.-clamp(vL.z*.12,0.,1.))*.05; c=mix(c,vec3(26.,23.,22.),.88*smoothstep(0.,.30,vI.x*1.35-q)); }
  c=aged(vM,vUv,ld,z,n.z,c)*pat(vM,vUv)*wet;
  c=c*(vec3(.56,.62,.70)*hem+vec3(1.16,1.06,.90)*di*.80+vec3(1.,1.,.94)*fillL);
  if(vM==7||vM==10) c+=pow(max(0.,dot(n,normalize(SUN+vec3(0.,ZK,YK)))),24.)*sh*46.*vec3(1.,1.,.8);
  if(vM==9) c*=1.18;
  o=vec4(grade(c*1.16),1.); }`;

const QUAD = `
const vec2 QV[6]=vec2[6](vec2(-1.,-1.),vec2(1.,-1.),vec2(1.,1.),vec2(-1.,-1.),vec2(1.,1.),vec2(-1.,1.));
`;
/** 浪高图：先用小一号的图算好浪高和坡度，海面和船的水线都来取 */
export const WAVE_VS = HEAD + QUAD + `
uniform vec4 uWaveBox; out vec2 vG; void main(){ vec2 q=QV[gl_VertexID]; vG=uWaveBox.xy+(q*.5+.5)*uWaveBox.zw; gl_Position=vec4(q,0.,1.); }`;
export const WAVE_FS = HEAD + `
uniform vec2 uSea; in vec2 vG; out vec4 o;
float ridge(vec2 p,float s){ return 1.-abs(nz(p,s)*2.-1.); }
float hh(vec2 g){ vec2 p=g*uSea.y; p+=5.*vec2(nz(p*.05,21.),nz(p*.05,22.)); float C=cos(uSea.x),S=sin(uSea.x),u=p.x*C+p.y*S,v=-p.x*S+p.y*C,a=ridge(vec2(u*.070-uT*.22,v*.022),1.),b=ridge(vec2(u*.19-uT*.46,v*.055),2.),c=ridge(vec2(u*.46-uT*.85,v*.17),3.); return a*a*.80+b*b*.46+c*c*.20-.62; }
void main(){ const float e=.30; float a=hh(vG); o=vec4(a,(hh(vG+vec2(e,0.))-a)/e/uSea.y,(hh(vG+vec2(0.,e))-a)/e/uSea.y,1.); }`;

/** 海面：贴在 z＝0 的一整张，画在船后头，船挡住的地方不用算 */
export const SEA_VS = HEAD + QUAD + `
out vec2 vG; void main(){ vec2 q=QV[gl_VertexID]; vG=vec2(uCam.x+q.x/uCam.z,uCam.y-q.y/uCam.w/YK); gl_Position=vec4(q,-((vG.y-uCam.y)*ZK)/900.,1.); }`;
export const SEA_FS = HEAD + GRADE + SHADOW + WAVE_AT + `
uniform vec3 uDeep,uLight; uniform sampler2D uFoam,uShore; uniform vec4 uWorld; in vec2 vG; out vec4 o;
void main(){
  vec4 W=waveAt(vG); vec2 g=vG; float x=g.x,y=g.y,a=W.r;
  float rp=(nz(vec2(x*1.5+uT*.8,y*2.6),13.)-.5)*.16+(nz(vec2(x*3.4,y*5.4+uT*1.5),14.)-.5)*.10, dx=W.g*uChop*1.15+rp, dy=W.b*uChop*1.15+rp*.8;
  float big=nz(vec2(x*.010+uT*.004,y*.013),7.)*.7+nz(vec2(x*.034,y*.045),17.)*.3, k=clamp(.22+a*.62*uChop+(big-.5)*.62,0.,1.); vec3 n=normalize(vec3(-dx,-dy,1.)), c=mix(uDeep,uLight,k);
  vec2 wu=(g-uWorld.xy)/uWorld.zw; float land=texture(uShore,wu).r*8.-6.; c=mix(c,vec3(uLight.r*1.10+14.,uLight.g*1.08+8.,uLight.b*.96),smoothstep(-2.6,.1,land)*.55);
  c*=.58+.62*dot(n,SUN); c+=pow(max(0.,dot(n,normalize(SUN+vec3(0.,ZK,YK)))),90.)*52.*vec3(1.,1.,.94);
  float br=nz(vec2(x*1.1,y*1.9),11.)*.5+nz(vec2(x*3.1,y*4.9),12.)*.3+nz(vec2(x*7.,y*11.),15.)*.2, f=min(.58,max(0.,a*min(1.1,uChop)-.43)*3.*max(0.,br-.49)*3.4);
  vec2 fm=texture(uFoam,wu).rg; float tide=land+sin(uT*.7+nz(g*.03,33.)*9.)*.16, surf=tide>-.9&&tide<.35?(1.-abs(tide+.28)/.65)*(.35+.5*nz(g*.25,77.)):0., q=max(max(fm.r,fm.g),surf);
  f=max(f,min(.94,q*(.55+.9*max(0.,br-.22)))); c=mix(c,vec3(222.,236.,240.),f);
  float s=.76+.24*lit(vec3(g,.05),.2,3.2); c*=vec3(s,s+.02,s+.05);
  o=vec4(grade(c),1.); }`;

/** 泡沫图：红＝留在水上慢慢散的尾迹，绿＝船身边当下翻起的浪花 */
export const FADE_VS = `#version 300 es
precision highp float;` + QUAD + `
out vec2 vU; void main(){ vec2 q=QV[gl_VertexID]; vU=q*.5+.5; gl_Position=vec4(q,0.,1.); }`;
export const FADE_FS = `#version 300 es
precision highp float; uniform sampler2D uPrev; uniform vec4 uFade; in vec2 vU; out vec4 o;
void main(){ vec2 e=uFade.xy; float c=texture(uPrev,vU).r, b=(texture(uPrev,vU+vec2(e.x,0.)).r+texture(uPrev,vU-vec2(e.x,0.)).r+texture(uPrev,vU+vec2(0.,e.y)).r+texture(uPrev,vU-vec2(0.,e.y)).r)*.25; o=vec4(max(0.,mix(c,b,uFade.w)*uFade.z-.0022),0.,0.,1.); }`;
export const STAMP_VS = HEAD + QUAD + `
layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; uniform vec4 uWorld; out vec2 vP; flat out vec4 vS; flat out float vV;
void main(){ float R=a1.z<0.?a1.x*1.2:a1.x*1.7+12.; vec2 q=QV[gl_VertexID]*vec2(R*(a1.z<0.?1.:1.6),a1.z<0.?R:R*.62), w; if(a1.z>=0.) q.x-=R*.6; vP=q; vS=a1; vV=a0.w; w=a0.xy+vec2(q.x*cos(a0.z)-q.y*sin(a0.z),q.x*sin(a0.z)+q.y*cos(a0.z)); vec2 u=(w-uWorld.xy)/uWorld.zw; gl_Position=vec4(u*2.-1.,0.,1.); }`;
export const STAMP_FS = HEAD + `
in vec2 vP; flat in vec4 vS; flat in float vV; out vec4 o;
void main(){
  if(vS.z<0.){ float e=length(vP)/vS.x; o=vec4(vS.w*(1.-smoothstep(.25,1.,e+(nz(vP*.6,31.)-.5)*.8)),0.,0.,1.); return; }
  float L=vS.x*.5,B=vS.y*.5,v=vV,lx=vP.x,ly=abs(vP.y),t=lx/L,hb=abs(t)<1.?B*pow(1.-t*t*t*t,.6)*.86:0.,f=0.,g=0.;
  if(abs(t)<1.02){ float d=max(0.,ly-hb); g=exp(-d*d/(.5+v*.9))*(.22+.5*v); f=exp(-d*d/(.35+v*.5))*(.02+.42*v)*smoothstep(-1.,.9,t); }
  if(t<1.&&v>.08){ float back=L-lx,arm=max(hb,B*.8*smoothstep(-.3,-1.,t))+.3+back*.20,w=.5+back*.035,e=(ly-arm)/w; g=max(g,exp(-e*e)*v*exp(-back/(L*1.7))*1.1); }
  if(t<-.9&&v>.08){ float d=-lx-L*.9,w=B*.55+d*.10; g=max(g,(1.-smoothstep(w*.35,w,ly))*v*exp(-d/(L*1.1))*smoothstep(-.9,-1.12,t)*(.45+.6*nz(vec2(lx*.5,ly*2.2),31.))); if(d<4.) f=max(f,(1.-smoothstep(B*.3,B*.8,ly))*v*.80); }
  if(vS.z>.1&&v>.08&&t>-.78&&t<.74){ float oy=ly-(B+vS.z*.78); g=max(g,exp(-oy*oy*.9)*(.25+.75*pow(abs(sin(lx*1.9)),4.))*.62*v); f=max(f,exp(-oy*oy*.9)*.13*v); }
  o=vec4(f*vS.w,g*vS.w,0.,1.); }`;

/** 烟、水花、火舌 */
export const PUFF_VS = HEAD + QUAD + `
layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec4 a2; out vec2 vP; flat out vec4 vC; flat out vec4 vK;
void main(){ vec2 q=QV[gl_VertexID]; vP=vec2(q.x,-q.y); vC=a1; vK=a2; vec4 c=project(a0.xyz); bool fl=a2.y>.5&&a2.y<1.5; vec2 R=fl?vec2(a0.w*2.2,a2.z*.62):vec2(a0.w); if(fl) c.y+=a2.z*.5*uCam.w; c.xy+=q*R*uCam.zw; c.z-=R.x*.5/900.; gl_Position=c; }`;
export const PUFF_FS = HEAD + GRADE + `
in vec2 vP; flat in vec4 vC; flat in vec4 vK; out vec4 o;
void main(){ float s=vK.x; vec2 p=vP;
  if(vK.y>1.5){ float g=clamp(1.-length(p),0.,1.); g*=g; vec3 c=mix(vC.rgb,vec3(255.,248.,222.),smoothstep(.30,.72,g))/255.; o=vec4(c*min(1.,g*2.2)*vC.a,g*vC.a); return; }
  if(vK.y>.5){ float H=vK.z,q=(1.-p.y)*.5*1.24-.06,lean=vK.w,u=p.x*2.2-lean*(q*1.5-.5),l=1.-u*u; float gl=pow(clamp(1.-length(p*vec2(1.,.9)),0.,1.),2.)*.34; vec3 c=vec3(200.,88.,20.)/255.*gl; float al=0.;
    if(l>0.&&q>-.02){ float n=fbm(vec2(u*2.1+s*3.,q*3.1*H/6.+s*1.7+u*.3-uT*1.9),50.),foot=smoothstep(-.02,.20,q-(nz(vec2(u*5.+s,s+uT*.6),52.)-.3)*.16-u*u*.10),I=(l*(1.12-q*1.35)+(n-.52)*2.2*(.35+q*.9))*foot;
      if(I>.08){ vec3 k=I<.30?mix(vec3(96.,34.,20.),vec3(206.,78.,26.),(I-.08)/.22):I<.52?mix(vec3(206.,78.,26.),vec3(246.,138.,44.),(I-.30)/.22):I<.78?mix(vec3(246.,138.,44.),vec3(255.,196.,88.),(I-.52)/.26):mix(vec3(255.,196.,88.),vec3(255.,238.,178.),min(1.,(I-.78)/.27)); al=smoothstep(.08,.46,I)*(.94-q*.3); c=mix(c,k/255.,al); } }
    o=vec4(c*vC.a,al*vC.a); return; }
  float e=length(p); if(e>=1.) discard; float n=fbm(p*2.2+vec2(s*3.1,s+uT*vK.w),40.),k=smoothstep(1.,.15,e+(n-.5)*.9)*smoothstep(1.,.62,e)*vC.a; if(k<.004) discard;
  vec3 c=vC.rgb*(.80+.60*(n-.5)-.26*(p.x*.55+p.y*.75)); o=vec4(grade(c)*k,k); }`;

/**
 * 飞着的东西，编号见 FleetGL 的 DART_KIND。长的（箭、标枪、重弩箭、铁弹拖影、木屑）沿抛物线画一小段，圆的（石头、火罐）画个球。
 * 粗细按米给，太细时按画布宽托住一个最小值，远看也看得见。
 */
export const DART_VS = HEAD + QUAD + `
layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec4 a2; uniform vec2 uRes; out vec2 vQ; flat out float vF;
vec3 at(float t){ return mix(a0.xyz,a1.xyz,t)+vec3(0.,0.,4.*a2.x*t*(1.-t)); }
void main(){ float u=(uT-a0.w)/a1.w; if(u<0.||u>1.){ gl_Position=vec4(2.,2.,2.,1.); return; } float k=a2.z,px=uCam.z*uRes.x*.5; vec2 q=QV[gl_VertexID]; vF=k; vQ=q;
  if(k>4.5&&k<6.5){ vec4 c=project(at(u)); c.xy+=q*max(a2.w*px,uRes.x*.0014)/uRes; gl_Position=c; return; }
  float l=a2.y/max(1.,distance(a0.xyz,a1.xyz)),w=k<.5?.00062:k<1.5?.0008:k<2.5?.0012:k<3.5?.00085:k<4.5?.0012:.0006; vec4 A=project(at(u)),B=project(at(u+l)); vec2 d=(B.xy-A.xy)*uRes; d/=max(1e-4,length(d)); vec4 c=mix(A,B,q.x*.5+.5);
  float s=q.x*.5+.5, fat=k<1.5?(s<.3?1.7:1.):1.; c.xy+=vec2(-d.y,d.x)/uRes*q.y*max(a2.w*px,uRes.x*w)*fat; gl_Position=c; }`;
export const DART_FS = HEAD + GRADE + `
in vec2 vQ; flat in float vF; out vec4 o;
void main(){ float s=vQ.x*.5+.5,v=abs(vQ.y); vec3 c;
  if(vF<1.5){ c=s<.3?vec3(228.,222.,206.):s>.9?vec3(156.,156.,158.):vec3(92.,70.,50.); if(vF>.5&&s>.62){ o=vec4(mix(vec3(1.,.55,.16),vec3(1.,.93,.62),1.-v),1.); return; } }
  else if(vF<2.5){ if(v>.35+.65*s) discard; c=mix(vec3(120.,118.,114.),vec3(30.,28.,28.),smoothstep(.35,.7,s)); }
  else if(vF<3.5){ if(s>.84){ if(v>(1.-s)*6.25) discard; c=vec3(196.,198.,202.); } else { if(v>.62) discard; c=vec3(186.,150.,102.)*(1.-.35*v); } }
  else if(vF<4.5){ if(s>.86){ if(v>(1.-s)*7.1) discard; c=vec3(178.,180.,186.); } else { if(v>(s<.24?1.:.52)) discard; c=s<.24?vec3(206.,176.,120.):vec3(126.,90.,56.); } }
  else if(vF<6.5){ float r=dot(vQ,vQ); if(r>1.) discard; float l=clamp(.62-.34*vQ.x+.40*vQ.y,0.,1.)*(1.-.35*r); if(vF>5.5){ o=vec4(mix(vec3(.62,.20,.06),vec3(1.,.86,.46),clamp(1.1-r+.3*vQ.y,0.,1.)),1.); return; } c=mix(vec3(70.,68.,66.),vec3(198.,192.,180.),l); }
  else if(vF<7.5){ if(v>s) discard; o=vec4(mix(vec3(.72,.62,.44),vec3(1.,.95,.76),s),1.); return; }
  else { if(v>1.-abs(s-.5)*1.4) discard; c=mix(vec3(206.,168.,116.),vec3(126.,92.,58.),v); }
  o=vec4(grade(c),1.); }`;
