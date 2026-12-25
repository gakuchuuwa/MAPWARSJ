/**
 * 晋级赛攻城路线自检：敌方要塞三圈墙全立着时，寻路必须过三道城门、不撞墙段、不绕城；自家兵出城走自家门（允许擦到一段自家墙）。
 * 只用寻路器和真实墙圈排布算几何，不跑游戏。用法：npx tsx --import ./tools/sim-preload.mjs tools/check-tournament-siege-route.mts
 */
import assert from 'node:assert/strict';
import { TerrainRouter } from '../src/ui/scene13/Scene13TerrainRouter';
import { buildFortifiedRectRingOnGrid, buildCornerGateRectRingOnGrid, PASS_SQUARE_RINGS } from '../src/systems/cityWallShared';
import { fortFootprint, tournamentFortBuildings } from '../src/systems/tournamentFortLayout';
import { createRandom } from '../src/ui/scene13/Random';

const TW = 96, TH = 48, HALF_W = 5712, HALF_H = 2856;
const FX = 38 * TW, FY = -TH / 2;   // 右方要塞中心（见 tournamentFortCenter）
type P = { x: number; y: number; r: number };
const walls: P[] = [], gates: P[] = [], gateMain: P[] = [];
const seg = PASS_SQUARE_RINGS.inner.segI;
const rings = [
    buildFortifiedRectRingOnGrid(seg, seg, TW, TH),
    buildCornerGateRectRingOnGrid(seg + 6, seg + 6, TW, TH),
    buildFortifiedRectRingOnGrid(seg + 12, seg + 12, TW, TH),
];
for (const ring of rings) for (const p of ring.pieces) {
    const x = FX + p.x, y = FY + p.y;
    if (p.type !== 'GATE') { walls.push({ x, y, r: 40 }); continue; }
    gateMain.push({ x, y, r: 40 });
    const s = (p as { gateDir?: string }).gateDir === 'SE' ? 1 : -1;
    for (let k = -3; k <= 3; k++) gates.push({ x: x + k * 24, y: y + k * 12 * s, r: 40 });   // 同 registerWallGatePiece
}

// 城内建筑照真实格位表摆，四种朝向都走一遍（2026-12-23 中层夹道曾被当成堵死，出城的兵全堵在城门外）
const layouts = Array.from({ length: 24 }, (_, k) => tournamentFortBuildings(createRandom(`路${k}`).next, k % 2 === 1)
    .map((p) => ({ b: p.b, x: FX + (p.a - p.bb) * TW / 2, y: FY + (p.a + p.bb + 1) * TH / 2, r: fortFootprint(p.b) / 2 * TH, building: true })));
const facing = new Map(layouts.map((l) => { const m = l.find((p) => p.b === 'MARKET')!; return [`${Math.round(m.x)},${Math.round(m.y)}`, l] as const; }));
assert.equal(facing.size, 4, '24 次没抽全四种朝向');

/** 从 (x,y) 一路按 steer 走到目标，返回总路程与途中压到的墙段 / 城门数 */
function walk(router: TerrainRouter, x: number, y: number, gx: number, gy: number): { len: number; wall: number; gate: number } {
    const near = (list: P[]): P | undefined => list.find((p) => Math.abs(p.x - x) / TW + Math.abs(p.y - y) / TH < 0.6);
    const hitW = new Set<P>(), hitG = new Set<number>();
    let len = 0, sec = 0;
    let wp: { x: number; y: number } | null | undefined = null;
    while (Math.hypot(gx - x, gy - y) > 60 && len < 30000) {
        const d = Math.hypot(gx - x, gy - y);
        wp = d >= 290 ? router.steer(x, y, gx, gy, sec++, !!wp) : null;
        const tx = wp ? wp.x : gx, ty = wp ? wp.y : gy, td = Math.hypot(tx - x, ty - y) || 1;
        x += (tx - x) / td * 16; y += (ty - y) / td * 16; len += 16;
        const w = near(walls), g = near(gates);
        if (g) hitG.add(gateMain.findIndex((m) => Math.hypot(m.x - g.x, m.y - g.y) < 100));
        else if (w) hitW.add(w);
    }
    return { len, wall: hitW.size, gate: hitG.size };
}

const starts: [string, number, number][] = [
    ['正面', 0, 0], ['正面偏上', 600, -900], ['正面偏下', 600, 900], ['上方', FX, -2500], ['下方', FX, 2500], ['斜上', 2125, -1575], ['斜下', 2125, 1575],
];
const atk = new TerrainRouter(-HALF_W, -HALF_H, HALF_W * 2, HALF_H * 2, () => 1);
const own = new TerrainRouter(-HALF_W, -HALF_H, HALF_W * 2, HALF_H * 2, atk);
// 与 Scene13WarLayer.terrainRouterNow 同一口径：墙门都按 r=40 挡路，门线另按 r=4 标价
const gateLine = gates.map((g) => ({ ...g, r: 4 }));
let bad = 0;
for (const houses of facing.values()) {
atk.setBlockers([...walls, ...gates, ...houses], [], gateLine);
own.setBlockers([...walls, ...gates, ...houses], gateLine);
for (const [name, sx, sy] of starts) {
    const direct = Math.hypot(FX - sx, FY - sy);
    for (const [who, r, a] of [['攻城', atk, [sx, sy, FX, FY]], ['出城', own, [FX, FY, sx, sy]]] as const) {
        const w = walk(r, a[0], a[1], a[2], a[3]);
        const ok = w.wall <= (r === own ? 1 : 0) && w.gate === 3 && w.len < direct * 1.6;   // 含绕开中层民居的一小段
        if (!ok) bad++;
        console.log(`${ok ? '✓' : '✗'} ${who} ${name}：直线 ${direct.toFixed(0)}，实走 ${w.len}，过门 ${w.gate}，压墙段 ${w.wall}`);
    }
}
}
assert.equal(bad, 0, `${bad} 条路线不走城门`);
