/** 古今水面差异自检：当年的水面不许淹到据点、战场和道路。用法：npx tsx tools/check-ancient-lakes.mts */
import { ANCIENT_LAKES } from '../src/map/ancientLakes.generated';
import * as C from '../src/data/cities_v2';
import * as B from '../src/data/Battlefields';
import { VECTOR_ROAD_DATA } from '../src/data/VectorRoadData';

type Pt = { name: string; lat: number; lng: number };
const lists = (m: object): Pt[] => Object.values(m).filter((v): v is Pt[] => Array.isArray(v) && typeof v[0]?.lat === 'number' && typeof v[0]?.lng === 'number').flat();
const places = [...lists(C), ...lists(B)];
const inside = (r: readonly number[], x: number, y: number): boolean => {
    let odd = false;
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) odd = !odd;
    return odd;
};
console.log(`据点与战场 ${places.length} 处、道路 ${VECTOR_ROAD_DATA.features.length} 条`);
let bad = 0;
for (const l of ANCIENT_LAKES) for (const ring of l.rings) {
    const xs = ring.filter((_, i) => i % 2 === 0), ys = ring.filter((_, i) => i % 2 === 1);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    // 据点离岸不到约 3 公里也算淹到
    const wet = [...new Set(places.filter(p => [[0, 0], [0.03, 0], [-0.03, 0], [0, 0.03], [0, -0.03]].some(([a, b]) => inside(ring, p.lng + a, p.lat + b))).map(p => `${p.name}(${p.lng},${p.lat})`))];
    const roads: string[] = [];
    for (const f of VECTOR_ROAD_DATA.features as any[]) {
        if (/sea|海/.test(String(f.properties?.type ?? ''))) continue;
        let km = 0, at = '';
        for (const line of f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates) for (let i = 1; i < line.length; i++) {
            const [ax, ay] = line[i - 1], [bx, by] = line[i];
            if (Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(ay, by) < y0 || Math.min(ay, by) > y1) continue;
            const len = Math.hypot((bx - ax) * Math.cos(ay * Math.PI / 180), by - ay) * 111.3, n = Math.max(1, Math.ceil(len));
            for (let q = 0; q < n; q++) { const x = ax + (bx - ax) * (q + 0.5) / n, y = ay + (by - ay) * (q + 0.5) / n; if (inside(ring, x, y)) { km += len / n; at ||= `${x.toFixed(2)},${y.toFixed(2)}`; } }
        }
        if (km > 1) roads.push(`${f.properties?.name ?? '?'} ${km.toFixed(0)}公里@${at}`);
    }
    if (wet.length || roads.length) { bad++; console.log(`✗ ${l.name} ${l.from}~${l.to}${l.timeless ? ' 不限年代' : ''}：${wet.length ? `淹到 ${wet.join('、')}；` : ''}${roads.length ? `道路 ${roads.join('；')}` : ''}`); }
}
console.log(bad ? `有问题 ${bad} 处` : '全部通过');
process.exitCode = bad ? 1 : 0;
