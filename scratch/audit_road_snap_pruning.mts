/** 验证包围盒剪枝不会漏掉本该吸附的路：新逻辑候选集必须覆盖旧逻辑（全扫）的全部命中。 */
import { VECTOR_ROAD_DATA } from '../src/data/VectorRoadData';

const feats = (VECTOR_ROAD_DATA as any).features;
const boxes: number[][] = feats.map((f: any) => {
  const c = f?.geometry?.coordinates;
  if (!c || !c.length) return [NaN, 0, 0, 0];
  let miLat = Infinity, miLng = Infinity, maLat = -Infinity, maLng = -Infinity;
  for (const [lng, lat] of c) {
    if (lat < miLat) miLat = lat; if (lat > maLat) maLat = lat;
    if (lng < miLng) miLng = lng; if (lng > maLng) maLng = lng;
  }
  return [miLat, miLng, maLat, maLng];
});

function segDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1, dy = y2 - y1;
  const L2 = dx * dx + dy * dy;
  let t = L2 ? ((px - x1) * dx + (py - y1) * dy) / L2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

let missed = 0, tested = 0, hits = 0;
for (const zoom of [8, 9, 10, 11, 12, 13]) {
  const degPerPx = 360 / (256 * Math.pow(2, zoom));
  const thrDeg = degPerPx * 15;          // 15px 吸附阈值（度）
  const pad = thrDeg * 2;                // 实现里的外扩量
  for (let s = 0; s < 600; s++) {
    const f = feats[(s * 89) % feats.length];
    const c = f?.geometry?.coordinates;
    if (!c || !c.length) continue;
    const [lng0, lat0] = c[(s * 17) % c.length];
    // 在顶点附近随机偏一点，模拟鼠标位置
    const lat = lat0 + (((s * 31) % 7) - 3) * thrDeg * 0.3;
    const lng = lng0 + (((s * 37) % 7) - 3) * thrDeg * 0.3;
    tested++;
    for (let i = 0; i < feats.length; i++) {
      const co = feats[i]?.geometry?.coordinates;
      if (!co || co.length < 2) continue;
      // 旧逻辑：全扫，找阈值内的段
      let oldHit = false;
      for (let j = 0; j < co.length - 1; j++) {
        if (segDist(lng, lat, co[j][0], co[j][1], co[j + 1][0], co[j + 1][1]) < thrDeg) { oldHit = true; break; }
      }
      if (!oldHit) continue;
      hits++;
      // 新逻辑：这条路能通过包围盒粗筛吗？
      const b = boxes[i];
      const pass = !Number.isNaN(b[0])
        && lat >= b[0] - pad && lat <= b[2] + pad
        && lng >= b[1] - pad && lng <= b[3] + pad;
      if (!pass) {
        missed++;
        if (missed <= 3) console.log(`  ✗ 漏掉 zoom${zoom} feature[${i}] 鼠标(${lat.toFixed(4)},${lng.toFixed(4)}) bbox=[${b.map((v) => v.toFixed(3)).join(',')}]`);
      }
    }
  }
}
console.log(`\n采样 ${tested} 个鼠标位置，旧逻辑命中 ${hits} 次`);
console.log(`新逻辑漏掉：${missed} 次`);
console.log(missed === 0 ? '\n✅ 剪枝不漏：凡是旧逻辑能吸附到的，新逻辑都留在候选里' : '\n✗ 有漏吸附，pad 需要放大');
process.exit(missed > 0 ? 1 : 0);
