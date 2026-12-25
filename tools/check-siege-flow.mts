/**
 * 攻城战流场与障碍索引自检：只算格子，不跑战斗。
 *   流场：城墙封死时进不去；开了缺口就能沿流场一步步走到中心，途中不穿墙；城内的人能走到门外。
 *   障碍索引：按格查到的障碍，必须包含逐个扫描时碰得到的每一件，先后也一样。
 * 用法：npx tsx tools/check-siege-flow.mts
 */
import assert from 'node:assert/strict';
import { buildFortifiedRectRingOnGrid } from '../src/systems/cityWallShared';
import { distAt, endpoint, Scene13SiegeFlow, stepsAt, waypoint } from '../src/ui/scene13/Scene13SiegeFlow';
import { ObstructionIndex } from '../src/ui/scene13/Scene13Obstruction';

const TW = 96, TH = 48, CX = 6000, CY = 3000;
let seed = 5;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const sprite = (x: number, y: number, h = 0.95): any => ({ asset: '', x, y, flip: false, obstruction: { x: h, y: h }, destroyed: false });

const HALF = 9;   // 城墙半边长（地块）
function city() {
    const scene = { worldCX: CX, worldCY: CY, decorSprites: [] as any[], wallBySprite: new Map<any, any>(), gateSpriteSet: new Set<any>() };
    const gates: any[] = [], walls: any[] = [];
    for (const p of buildFortifiedRectRingOnGrid(HALF, HALF, TW, TH).pieces as any[]) {
        const s = sprite(CX + p.x, CY + p.y), gate = p.type === 'GATE';
        const b = { f: 1, key: gate ? 'STONE_GATE' : 'STONE_WALL', x: s.x, y: s.y, hp: 1, sprite: s };
        const own = gate ? [s, ...[-3, -2, -1, 1, 2, 3].map((k) => sprite(s.x + k * 24, s.y + k * 12 * (p.gateDir === 'SE' ? 1 : -1)))] : [s];
        for (const o of own) { scene.decorSprites.push(o); scene.wallBySprite.set(o, b); if (gate) scene.gateSpriteSet.add(o); }
        (gate ? gates : walls).push(b);
    }
    const goal: any = { f: 1, key: 'BLD:CASTLE', x: CX, y: CY, hp: 1, sprite: sprite(CX, CY, 2) };
    scene.decorSprites.push(goal.sprite);
    return { scene, gates, walls, goal };
}
const never = () => false;
const outsidePts = Array.from({ length: 40 }, (_, i) => { const t = i / 40 * Math.PI * 2; return { x: CX + Math.cos(t) * 24 * TW / 1.4, y: CY + Math.sin(t) * 24 * TH / 1.4 }; });

// ① 封死：城外谁都到不了中心；把立着的门当可通行，就都到得了
{
    const { scene, goal } = city(), flow = new Scene13SiegeFlow();
    flow.rebuildToCenter(scene, goal, never);
    for (const p of outsidePts) assert.equal(distAt(scene, flow.toCenter!, p.x, p.y, 4), Infinity, '墙没破却进得去');
    flow.rebuildToCenter(scene, goal, () => true);
    for (const p of outsidePts) assert.ok(Number.isFinite(distAt(scene, flow.toCenter!, p.x, p.y, 4)), '门当可通行后仍到不了');
}
// ② 塌一段墙：城外的人沿流场走到中心，途中不踩还立着的墙；障碍没变不重算，变了才重算
{
    const { scene, walls, goal } = city(), flow = new Scene13SiegeFlow();
    flow.rebuildToCenter(scene, goal, never);
    const sealed = flow.toCenter;
    flow.rebuildToCenter(scene, goal, never);
    assert.equal(flow.toCenter, sealed, '障碍没变却重算了');
    const gap = walls[Math.floor(walls.length / 3)];
    for (const w of walls) if (Math.hypot(w.x - gap.x, (w.y - gap.y) * 2) < 150) w.sprite.destroyed = true;
    flow.rebuildToCenter(scene, goal, never);
    assert.notEqual(flow.toCenter, sealed, '墙塌了却没重算');
    const field = flow.toCenter!, standing = walls.filter((w) => !w.sprite.destroyed);
    for (const p of outsidePts) {
        let { x, y } = p, left = distAt(scene, field, x, y, 4);
        assert.ok(Number.isFinite(left), '有缺口还是进不去');
        for (let i = 0; i < 400; i++) {
            const w = waypoint(scene, field, x, y, 6, 2, 4);
            if (!w) break;
            ({ x, y } = w);
            const d = distAt(scene, field, x, y);
            assert.ok(d < left, '没有越走越近'); left = d;
            assert.ok(standing.every((s) => Math.max(Math.abs((x - s.x) / TW + (y - s.y) / TH), Math.abs((y - s.y) / TH - (x - s.x) / TW)) >= 0.58), '穿墙了');
        }
        assert.ok(left <= 8, `没走到中心，还差 ${left} 步`);
        const e = endpoint(scene, field, p.x, p.y);
        assert.ok(e && Math.hypot(e.x - CX, e.y - CY) < TW, '终点不在中心');
    }
    flow.reset();
    assert.ok(!flow.toCenter && !flow.toGate && !flow.toExit, '换场没清干净');
}
// ③ 守军：城里每一处都走得到每座门外
{
    const { scene, gates } = city(), flow = new Scene13SiegeFlow(), R = HALF + 1;
    flow.rebuildGates(scene, { a0: -R, a1: R, b0: -R, b1: R }, gates, (g) => {
        const l = Math.hypot(g.x - CX, (g.y - CY) * 2);
        return { x: g.x + (g.x - CX) / l * 150, y: g.y + (g.y - CY) / l * 150 };
    });
    assert.equal(flow.toGate!.size, gates.length);
    for (let i = 0; i < 60; i++) {
        const a = (rnd() - 0.5) * 12, b = (rnd() - 0.5) * 12, x = CX + (a - b) * TW / 2, y = CY + (a + b) * TH / 2;
        if (Math.max(Math.abs(a), Math.abs(b)) < 2.5) continue;   // 中心城堡
        for (const f of flow.toGate!.values()) assert.ok(Number.isFinite(stepsAt(scene, f, x, y)), '有守军走不到门外');
        assert.ok(stepsAt(scene, flow.toExit!, x, y) <= Math.min(...[...flow.toGate!.values()].map((f) => stepsAt(scene, f, x, y))) + 1, '最近出口反而比城门远');
    }
}
// ④ 障碍索引：与逐个扫描一致
{
    const list = Array.from({ length: 900 }, () => sprite(CX + (rnd() - 0.5) * 9000, CY + (rnd() - 0.5) * 4500, rnd() < 0.02 ? 3 + rnd() : 0.2 + rnd() * 2));
    const index = new ObstructionIndex();
    index.rebuild(list);
    let hits = 0;
    for (let i = 0; i < 20000; i++) {
        const x = CX + (rnd() - 0.5) * 9000, y = CY + (rnd() - 0.5) * 4500, r = 0.2 + rnd() * 0.6;
        const touch = (s: any) => {
            const dx = x - s.x, dy = y - s.y, reach = Math.max(0.58, s.obstruction.x) + r + 0.15;
            return Math.abs(dx / TW + dy / TH) < reach && Math.abs(dy / TH - dx / TW) < reach;
        };
        const want = list.filter(touch), got = index.near(x, y, r, list).filter(touch);
        assert.ok(want.length === got.length && want.every((s, k) => s === got[k]), '索引漏了障碍或先后不对');
        hits += want.length;
    }
    assert.ok(hits > 1000, '没测到碰撞');
    const other = [sprite(0, 0)];
    assert.equal(index.near(0, 0, 0.3, other), other, '换了表应照旧全查');
}
console.log('全部合格');
