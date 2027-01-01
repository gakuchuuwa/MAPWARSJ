/** 敌战计伏兵落点：离交战点 2000px 以内、始终在斜后方、不冒在敌兵堆里（远处后队、没现身的忍者各种摆法） */
import assert from 'node:assert/strict';
// 浏览器空壳：只为能载入战斗层模块
const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, {
    window: globalThis, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
    document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null },
    addEventListener() {}, removeEventListener() {}, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080,
    location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }),
});
const { ambushFlankAnchors } = await import('../src/ui/scene13/Scene13Skills');
let s=7;const R=()=>(s=(s*16807)%2147483647)/2147483647;Math.random=R;
const blk=(n:number,x:number,y:number,dx:number,dy:number,foe=false,o={})=>Array.from({length:n},()=>({f:1,hp:1,x:x+(R()-.5)*dx,y:y+(R()-.5)*dy,foe:foe?{}:null,...o}));
const sc:Record<string,()=>any[]>={
 '单团厮杀':()=>blk(500,150,0,400,1200,true),
 '大阵1600宽700深':()=>[...blk(300,100,0,150,1600,true),...blk(500,450,0,600,1600)],
 '宽阵3000':()=>[...blk(300,100,0,150,3000,true),...blk(500,450,0,600,3000)],
 '后队正后1500':()=>[...blk(400,150,0,400,1200,true),...blk(500,1700,0,400,1200)],
 '后队正后2500':()=>[...blk(400,150,0,400,1200,true),...blk(500,2700,0,400,1200)],
 '后队斜后1700':()=>[...blk(400,150,0,400,1200,true),...blk(250,1250,1250,400,500),...blk(250,1250,-1250,400,500)],
 '后队只在一侧斜后1700':()=>[...blk(400,150,0,400,1200,true),...blk(500,1250,1250,400,500)],
 '后队大宽阵后1600':()=>[...blk(400,150,0,400,1200,true),...blk(900,1700,0,500,2600)],
 '三路相隔1500':()=>[-1500,0,1500].flatMap(y=>blk(270,150,y,400,600,true)),
 '两路相隔3600':()=>[-1800,1800].flatMap(y=>blk(400,150,y,400,600,true)),
 '主阵外200人忍者溃兵远':()=>[...blk(400,150,0,400,1200,true),...blk(200,4000,1500,1500,1500)],
 '忍者没现身，正在落点上':()=>[...blk(400,150,0,400,1200,true),...blk(40,810,810,300,300,false,{unseen:true}),...blk(40,810,-810,300,300,false,{unseen:true})],
};
// 两侧斜后方都被后队占住时，2000px 以内没有更空的地方，只要求在敌弓射程（220）外
for (const [k, mk] of Object.entries(sc)) {
    let far = 0, room = Infinity, sum = 0;
    for (let t = 0; t < 60; t++) {
        const men = mk(), e = men.filter(m => m.foe), c = [e.reduce((a, m) => a + m.x, 0) / e.length, e.reduce((a, m) => a + m.y, 0) / e.length];
        const A = ambushFlankAnchors.call({ men, advanceVec: [{ x: 1, y: 0 }], sideVec: [{ x: 0, y: 1 }], sideFrontCentroid: () => c, fieldBound: (x: number, y: number) => [x, y], battleType: 'field', insideRing: () => false, inTournamentFort: () => false, isWaterAt: () => false } as any, 0, 9);
        assert.equal(A.length, 9, k + '：少了队');
        const x = A.reduce((a, q) => a + q.x, 0) / 9 - c[0], y = A.reduce((a, q) => a + q.y, 0) / 9 - c[1], d = Math.hypot(x, y);
        assert.ok(Math.abs(x - Math.abs(y)) < 1, k + '：不在斜后方');
        far = Math.max(far, d); sum += d;
        for (const m of men) if (!m.unseen) for (const q of A) room = Math.min(room, Math.hypot(q.x - m.x, q.y - m.y));
    }
    console.log(k, '离交战点均', Math.round(sum / 60), '最远', Math.round(far), '最近敌兵', Math.round(room));
    assert.ok(far <= 2001, k + '：太远'); assert.ok(room >= (['后队斜后1700', '后队大宽阵后1600'].includes(k) ? 220 : 400), k + '：冒在敌兵堆里');
}
// 敌方出兵口正压在斜后方两翼的默认落点上：仍留在斜后方、2000px 以内，改换距离避开敌方出兵口
{
    const men = blk(1, 0, 0, 1, 1, true), d = 880 * Math.SQRT1_2;
    const ports = [{ x: d, y: -d }, { x: d, y: d }];
    const A = ambushFlankAnchors.call({
        men, advanceVec: [{ x: 1, y: 0 }], sideVec: [{ x: 0, y: 1 }], sideFrontCentroid: () => [0, 0],
        fieldBound: (x: number, y: number) => [x, y], battleType: 'field', insideRing: () => false,
        inTournamentFort: () => false, isWaterAt: () => false, spawns: ports.map((p) => ({ f: 1, ...p })),
    } as any, 0, 9);
    assert.equal(A.length, 9, '敌方出兵口挡住默认落点时少了队');
    const x = A.reduce((a, q) => a + q.x, 0) / 9, y = A.reduce((a, q) => a + q.y, 0) / 9, dist = Math.hypot(x, y);
    assert.ok(Math.abs(x - Math.abs(y)) < 1, '避开敌方出兵口后不在斜后方');
    assert.ok(dist <= 2001, '避开敌方出兵口后超出 2000px');
    for (const p of A) for (const q of ports) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= 800, '伏兵仍落在敌方出兵口上');
    console.log('敌方出兵口避开', '离交战点', Math.round(dist));
}
console.log('全部合格');
