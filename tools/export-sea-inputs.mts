// @ts-nocheck
/** 海路重排输入导出：港口、陆路对、现有海路、知名商路海段（供 tools/rebuild-sea-network-near-first-2026-11-17.py 用） */
(import.meta as any).env = (import.meta as any).env ?? { DEV: false };
import { writeFileSync } from 'node:fs';
import { CITIES_V2 } from '../src/data/cities_v2.ts';
import { SEA_ROUTE_DATA } from '../src/data/VectorSeaRouteData.ts';
import { VECTOR_ROAD_DATA } from '../src/data/VectorRoadData.ts';
import { TOUR_CHAIN } from '../src/player/TourRoutes.ts';
import { CHRONICLE_MAINLINE } from '../src/data/chronicle/ChronicleMainline.generated.ts';

const ports = CITIES_V2.filter((c) => c.isPort).map((c) => ({ id: c.id, name: c.name, type: c.type, lat: c.lat, lng: c.lng }));
const land = [];
for (const f of VECTOR_ROAD_DATA.features) { const p = f?.properties; if (p?.startConnection && p?.endConnection) land.push([p.startConnection, p.endConnection]); }
// 「旧线」固定取 11-17 重排前的原始海路（856 条，史实长线的年份、折线都出自这里）：
// 若取当前海路，上一轮新生成的线没有年份，下一轮会被误当成「查过年份的史实长线」不限长度保留，越排越歪
import { existsSync, readFileSync } from 'node:fs';
const BASELINE = 'tools/data/sea-routes-baseline-before-2026-11-17.json';
const sea = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8'))
    : SEA_ROUTE_DATA.features.map((f) => ({ ...f.properties, coords: f.geometry.coordinates }));
const tourSea = [];
for (let i = 1; i < TOUR_CHAIN.length; i++) if (TOUR_CHAIN[i].by === 'sea') tourSea.push([TOUR_CHAIN[i - 1].id, TOUR_CHAIN[i].id]);
tourSea.push([TOUR_CHAIN[TOUR_CHAIN.length - 1].id, TOUR_CHAIN[0].id]);
// 编年史 GG 分段核校的海路段：相邻停靠港两两成对（出发点/下一站本身是港的也算进来），当作史实航线
const portSet = new Set(ports.map((p) => p.id));
// 与 buildChronicleLeg 同口径：本身是港（0.05°内）取本港，否则 150km 内最近的港上船
const nearestPortWithin = (p, deg) => { let best = null, bd = deg; for (const q of ports) { const d = Math.hypot(q.lat - p.lat, (q.lng - p.lng) * Math.cos((p.lat * Math.PI) / 180)); if (d < bd) { bd = d; best = q.id; } } return best; };
const embarkPort = (p) => nearestPortWithin(p, 0.05) ?? nearestPortWithin(p, 150 / 111);
const exactPort = (p) => nearestPortWithin(p, 0.05);
const ggSea = new Map();
for (const e of CHRONICLE_MAINLINE) {
    const b = e.battle; if (!b) continue; const from = CITIES_V2.find((c) => c.id === b.chronicleFrom); if (!from) continue;
    let prev = { lat: from.lat, lng: from.lng };
    for (const s of [...(b.routeVia ?? []), { lat: b.targetLat, lng: b.targetLng, leg: b.routeFinalLeg }]) {
        if (s.leg?.mode === 'sea') {
            const chain = []; const push = (id) => { if (id && portSet.has(id) && chain[chain.length - 1] !== id) chain.push(id); };
            push(embarkPort(prev)); for (const h of s.leg.hops) push(h.id); push(exactPort(s));
            for (let i = 1; i < chain.length; i++) { const k = [chain[i - 1], chain[i]].sort().join('|'); const o = ggSea.get(k) ?? { pair: [chain[i - 1], chain[i]], events: [] }; o.events.push(e.id); ggSea.set(k, o); }
        }
        prev = s;
    }
}
const ggSeaPairs = [...ggSea.values()];
// 当前海路的折线（含手工修过的绕岬弧线）：重排时同一对港口优先沿用这份几何，选线与年份仍按基线
const curSea = SEA_ROUTE_DATA.features.map((f) => ({ startConnection: f.properties.startConnection, endConnection: f.properties.endConnection, coords: f.geometry.coordinates }));
writeFileSync(process.argv[2], JSON.stringify({ ports, land, sea, curSea, tourSea, ggSeaPairs }));
console.log('编年史史实海路段', ggSeaPairs.length, '对');
console.log(ports.length, land.length, sea.length, tourSea.length);
