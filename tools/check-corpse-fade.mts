/**
 * 尸体渐隐自检：假画布数笔数，不开游戏。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-corpse-fade.mts
 */
let draws = 0;
const live = new Set<any>();
(globalThis as any).document = { createElement: () => {
    const cv: any = { width: 0, height: 0, getContext: () => new Proxy({ canvas: cv }, { get: (t: any, k) => k in t ? t[k] : k === 'drawImage' ? () => { draws++; } : () => undefined, set: (t: any, k, v) => { t[k] = v; return true; } }) };
    live.add(cv);
    return cv;
} };
const { CorpseGround, corpseAlpha } = await import('../src/ui/scene13/Scene13CorpseGround');
let bad = 0;
const ok = (c: boolean, what: string) => { console.log(`${c ? '合格' : '不合格'}  ${what}`); if (!c) bad++; };

const pct = [0, 60, 90, 120, 150, 180].map(s => Math.round(corpseAlpha(s * 1.7) * 100));
ok(pct[0] === 100 && pct[5] === 0 && pct.every((p, i) => !i || p < pct[i - 1]), `倒下后 0、60、90、120、150、180 秒，剩 ${pct.join('、')}（百分比）`);

const g = new CorpseGround(), dt = 1.7 / 60;
let worst = 0, sum = 0, n = 0, most = 0, cells = 0;
const sheets = () => [...live].reduce((t, c) => t + c.width * c.height * 4, 0) / 1048576;
for (let f = 0; f < 60 * 60 * 10; f++) {   // 十分钟大仗：每秒倒 5 具，扎堆在战线上
    draws = 0;
    if (f % 12 === 0) {
        const x = 5700 + (Math.random() - 0.5) * 4000 + Math.sin(f / 9000) * 2500, y = 2800 + (Math.random() - 0.5) * 2400;
        g.add({ stamp: {} as any, x: x - 40, y: y - 60, w: 80, h: 80, footX: x, footY: y, water: false, born: g.clock - 3 });
    }
    g.step(dt);
    worst = Math.max(worst, draws); sum += draws; n++;
    if (f % 60 === 0) { most = Math.max(most, g.count); cells = Math.max(cells, sheets()); }
}
ok(worst < 200, `十分钟大仗：地上最多同时 ${most} 具，重画每帧平均 ${(sum / n).toFixed(1)} 笔、最多 ${worst} 笔，尸体图最多占 ${Math.round(cells)} 兆（原来固定 ${Math.round((11424 * 5712 + 2856 * 1428) * 4 / 1048576)} 兆）`);
for (let f = 0; f < 60 * 195; f++) g.step(dt);
ok(g.count === 0 && sheets() === 0, '停战 195 秒后全部淡没，图也都放掉');
process.exit(bad ? 1 : 0);
