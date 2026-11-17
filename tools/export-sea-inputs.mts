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
const sea = SEA_ROUTE_DATA.features.map((f) => ({ ...f.properties, coords: f.geometry.coordinates }));
const tourSea = [];
for (let i = 1; i < TOUR_CHAIN.length; i++) if (TOUR_CHAIN[i].by === 'sea') tourSea.push([TOUR_CHAIN[i - 1].id, TOUR_CHAIN[i].id]);
tourSea.push([TOUR_CHAIN[TOUR_CHAIN.length - 1].id, TOUR_CHAIN[0].id]);
// 编年史 GG 分段核校的海路段：相邻停靠港两两成对（出发点/下一站本身是港的也算进来），当作史实航线
const portSet = new Set(ports.map((p) => p.id));
const nearestPort = (p) => { let best = null, bd = 0.05; for (const q of ports) { const d = Math.hypot(q.lat - p.lat, (q.lng - p.lng) * Math.cos((p.lat * Math.PI) / 180)); if (d < bd) { bd = d; best = q.id; } } return best; };
const ggSea = new Map();
for (const e of CHRONICLE_MAINLINE) {
    const b = e.battle; if (!b) continue; const from = CITIES_V2.find((c) => c.id === b.chronicleFrom); if (!from) continue;
    let prev = { lat: from.lat, lng: from.lng };
    for (const s of [...(b.routeVia ?? []), { lat: b.targetLat, lng: b.targetLng, leg: b.routeFinalLeg }]) {
        if (s.leg?.mode === 'sea') {
            const chain = []; const push = (id) => { if (id && portSet.has(id) && chain[chain.length - 1] !== id) chain.push(id); };
            push(nearestPort(prev)); for (const h of s.leg.hops) push(h.id); push(nearestPort(s));
            for (let i = 1; i < chain.length; i++) { const k = [chain[i - 1], chain[i]].sort().join('|'); const o = ggSea.get(k) ?? { pair: [chain[i - 1], chain[i]], events: [] }; o.events.push(e.id); ggSea.set(k, o); }
        }
        prev = s;
    }
}
const ggSeaPairs = [...ggSea.values()];
writeFileSync(process.argv[2], JSON.stringify({ ports, land, sea, tourSea, ggSeaPairs }));
console.log('编年史史实海路段', ggSeaPairs.length, '对');
console.log(ports.length, land.length, sea.length, tourSea.length);
