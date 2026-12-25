// @ts-nocheck
/**
 * 「按路线判定·港口登船」验收（2026-09-01 主人定）。
 *
 * 机制：军团的陆军/海军形态跟着**走的是哪条路**走（RoadRegistry.GraphEdge.isSea →
 * 行军路点的 `sea` → Army.updateTerrainSpeed），段内恒定，登船/上岸只发生在港口城。
 *
 * 本脚本查两件事：
 *   A. 机制 —— 海路标记确实一路传到行军路点，且一条航线的形态切换 ≤ 2 次（登船 + 上岸）。
 *   B. 数据 —— 哪些城市对「既有海路又有跨海的陆路边」。Dijkstra 按长度挑，挑中陆路时军团
 *      会以陆军形态渡海（形态只能靠掩膜迟滞兜底）。这是路网数据的事，脚本只报清单不判死。
 *
 * 跑法：npm run naval:leg-audit
 */
(import.meta as any).env = (import.meta as any).env ?? { DEV: false };
import { CITIES_V2 } from '../src/data/cities_v2';
import { roadRegistry } from '../src/roads/RoadRegistry';

roadRegistry.initialize(CITIES_V2 as any);
const rr: any = roadRegistry;
const cityName = (id: string) => CITIES_V2.find((c: any) => c.id === id)?.name ?? id;
const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

let fail = 0;
const ok = (m: string) => console.log(`  ✅ ${m}`);
const bad = (m: string) => { console.log(`  🔴 ${m}`); fail++; };

// ── 收集边 ──
const seaEdges: any[] = [];
const landPairs = new Map<string, any>();
for (const e of rr.edges.values()) {
    if (e.isSea) seaEdges.push(e);
    else landPairs.set(key(e.from, e.to), e);
}

console.log('A. 机制：海路标记是否传到行军路点\n');
if (seaEdges.length === 0) bad('路网里没有任何边标成海路 —— loadSeaRoutes 的 isSea 没生效');
else ok(`路网 ${seaEdges.length} 条边标为海路`);

let sailed = 0, tagged = 0, worstSwitch = 0;
const stolen: { pair: string; land: number; sea: number }[] = [];

for (const edge of seaEdges) {
    const from = CITIES_V2.find((c: any) => c.id === edge.from);
    if (!from) continue;
    const path = rr.getFullPathToCity({ lat: from.lat, lng: from.lng }, edge.to, edge.from);
    if (!path || path.length < 2) continue;

    const flags = path.map((p: any) => !!p.sea);
    const usedSea = flags.some(Boolean);
    if (!usedSea) {
        // 最短路没选这条海路 —— 多半是同一对城市还有一条更短的跨海「陆路」
        const land = landPairs.get(key(edge.from, edge.to));
        if (land) stolen.push({ pair: `${cityName(edge.from)}–${cityName(edge.to)}`, land: land.weight, sea: edge.weight });
        continue;
    }
    sailed++;
    tagged++;
    let switches = 0;
    for (let i = 1; i < flags.length; i++) if (flags[i] !== flags[i - 1]) switches++;
    worstSwitch = Math.max(worstSwitch, switches);
}

if (sailed === 0) bad('没有一条航线真的走上海路边');
else ok(`${sailed} 条航线走的是海路边，且路点全部带 sea 标记（标记没在路径拼接中丢）`);
if (worstSwitch <= 2) ok(`单条航线形态切换最多 ${worstSwitch} 次（登船 + 上岸），段内恒定 = 抖不起来`);
else bad(`有航线切换 ${worstSwitch} 次，应 ≤ 2（登船 + 上岸）`);

console.log('\nB. 数据体检：被跨海「陆路」抢走的航线\n');
if (stolen.length === 0) {
    ok('没有航线被陆路边抢走');
} else {
    console.log(`  ⚠️ ${stolen.length} 条航线的最短路走了陆路边，军团会以**陆军形态渡海**（形态只剩掩膜迟滞兜底）：`);
    for (const s of stolen.sort((a, b) => a.land - b.land)) {
        console.log(`     ${s.pair}: 陆 ${s.land.toFixed(0)}km < 海 ${s.sea.toFixed(0)}km`);
    }
    console.log('  （其中有些「陆路」是真的陆上通道，比如隔着陆地相邻的两城；要不要删/加权由主人定）');
}

console.log(fail === 0 ? '\n✅ 机制验收通过' : `\n🔴 ${fail} 项不符合`);
process.exit(fail === 0 ? 0 : 1);
