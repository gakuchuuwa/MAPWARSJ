/**
 * 墙件格子索引自检：结果必须与全表扫描逐件一致（含先后），并给出混战计那种量级的耗时对比。
 * 用法：npx tsx tools/check-wall-index.mts
 */
import { Scene13WallIndex, WALL_NEAR_REACH } from '../src/ui/scene13/Scene13WallIndex';

type Wall = { x: number; y: number; key: string; sprite: { destroyed: boolean; asset: string } };
let seed = 1;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const wall = (x: number, y: number, key = 'STONE_WALL'): Wall => ({ x, y, key, sprite: { destroyed: rnd() < 0.1, asset: 'BUILDING:' + key } });

// 两座要塞各三圈菱形墙，共 600 段，坐标跨正负
const walls: Wall[] = [];
for (const cx of [-1900, 1900]) for (const [r, n] of [[8.5, 60], [14.5, 100], [20.5, 140]] as const) for (let i = 0; i < n; i++) {
    const t = i / n * 4, side = Math.floor(t), k = t - side, e = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 0]];
    walls.push(wall(cx + (e[side][0] * (1 - k) + e[side + 1][0] * k) * r * 96, (e[side][1] * (1 - k) + e[side + 1][1] * k) * r * 48, i % 25 ? undefined : 'STONE_GATE'));
}
const index = new Scene13WallIndex<Wall>();
const inReach = (list: readonly Wall[], x: number, y: number, r: number) => list.filter((w) => (w.x - x) ** 2 + (w.y - y) ** 2 < r * r);
const assertSame = (when: string) => {
    for (let i = 0; i < 20000; i++) {
        const x = (rnd() - 0.5) * 9000, y = (rnd() - 0.5) * 4000;
        const a = inReach(walls, x, y, WALL_NEAR_REACH), b = inReach(index.near(walls, x, y), x, y, WALL_NEAR_REACH);
        if (a.length !== b.length || a.some((w, j) => w !== b[j])) throw new Error(`${when}：(${x.toFixed(0)}, ${y.toFixed(0)}) 查得 ${b.length} 件，全扫 ${a.length} 件`);
    }
    const g = walls.filter((w) => w.key === 'STONE_GATE');
    if (g.length !== index.gates(walls).length || g.some((w, j) => w !== index.gates(walls)[j])) throw new Error(`${when}：城门表不一致`);
};
assertSame('初建');
walls.push(wall(0, 0, 'STONE_GATE'));
assertSame('加了一件');
for (const w of walls) w.x += 37;
index.reset();
assertSame('挪过之后');

const men = Array.from({ length: 855 }, () => { const w = walls[Math.floor(rnd() * walls.length)]; return { x: w.x + (rnd() - 0.5) * 1500, y: w.y + (rnd() - 0.5) * 800 }; });
const FRAMES = 200;
const time = (near: (m: { x: number; y: number }) => readonly Wall[]) => {
    let hits = 0;
    const run = () => { for (const m of men) for (const w of near(m)) {
        if (w.sprite.destroyed || w.sprite.asset.includes('_RUBBLE')) continue;
        if ((w.x - m.x) ** 2 + (w.y - m.y) ** 2 < 72 * 72) { hits++; break; }
    } };
    for (let i = 0; i < 30; i++) run();
    const t0 = performance.now();
    for (let i = 0; i < FRAMES; i++) run();
    return { ms: (performance.now() - t0) / FRAMES, hits };
};
const full = time(() => walls), grid = time((m) => index.near(walls, m.x, m.y));
if (full.hits !== grid.hits) throw new Error(`撞墙次数不一致：全扫 ${full.hits}，索引 ${grid.hits}`);
console.log(`结果一致。855 人 × ${walls.length} 段，每帧：全扫 ${full.ms.toFixed(2)}ms → 查附近 ${grid.ms.toFixed(2)}ms`);
