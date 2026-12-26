import {K,YK,ZK} from '../field.mjs';

// 开敞的铁桁架不能用实心高度场。三维杆件按原投影比例由远到近描出，和多层檐一样在出图时合入建筑层。
export function ironwork(T,x,y,draw){
    const parts=[];
    const project=([a,b,h])=>[a,b*YK-h*ZK];
    const rod=(a,b,width,c='#674435')=>{
        const [x1,y1]=project(a),[x2,y2]=project(b);
        parts.push(`<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${c}" stroke-width="${width}"/>`);
    };
    draw(rod);
    const input=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${K*56}" height="${K*60}" viewBox="-28 -43 56 60"><g fill="none" stroke-linecap="round">${parts.join('')}</g></svg>`);
    (T.eaves??=[]).push({input,left:Math.round((T.F.W/2+x-28)*K),top:Math.round((T.F.cy+y*YK-43)*K)});
}

export function eiffel(T,x,y){
    // 高度、内外半宽。四座拱脚以交叉杆组成，视线能穿过拱门。
    const bands=[[.5,8,5.53],[3.4,6.65,4.46],[7.2,5.17,3.38],[10,4.14,2.55],[13.42,3.06,1.68],
        [17,2.26,1.07],[20,1.78,.66],[24,1.38,.41],[28,1.07,.26],[32,.88,.16]];
    ironwork(T,x,y,rod=>{
        for(const side of [-1,1]){
            const color=side<0?'#513933':'#74462e';
            for(const s of [-1,1]){
                for(let i=1;i<bands.length;i++){
                    const [z,a,b]=bands[i-1],[h,c,d]=bands[i];
                    const p=(u,up)=>[s*u,side*u*.69,up];
                    rod(p(a,z),p(c,h),.59,color);
                    rod(p(b,z),p(d,h),.54,color);
                    rod(p(a,z),p(d,h),.28,'#a26439');
                    rod(p(b,z),p(c,h),.28,'#bb8450');
                    rod(p(c,h),p(d,h),.34,color);
                }
            }
            for(const [z,a] of [bands[2],bands[4],bands[9]]){
                const w=a+.5;
                rod([-w,side*a*.69,z],[w,side*a*.69,z],1.09,color);
                rod([-w,side*a*.69,z+.6],[w,side*a*.69,z+.6],.28,'#e0a05c');
                for(const s of [-1,1])rod([w*s,-a*.69,z],[w*s,a*.69,z],.81,color);
            }
        }
        for(let i=-5;i<5;i++){
            const at=q=>[q,3.23,2.03+4.97*Math.sqrt(1-(q/5)**2)];
            rod(at(i),at(i+1),.51);
        }
        rod([0,0,32],[0,0,36],.48);
    });
}
