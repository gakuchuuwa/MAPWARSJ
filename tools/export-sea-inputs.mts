// @ts-nocheck
/** 海路重排输入导出：港口、陆路对、现有海路、知名商路海段（供 tools/rebuild-sea-network-near-first-2026-11-17.py 用） */
(import.meta as any).env = (import.meta as any).env ?? { DEV: false };
import { writeFileSync } from 'node:fs';
import { CITIES_V2 } from '../src/data/cities_v2.ts';
import { SEA_ROUTE_DATA } from '../src/data/VectorSeaRouteData.ts';
import { VECTOR_ROAD_DATA } from '../src/data/VectorRoadData.ts';
import { TOUR_CHAIN } from '../src/player/TourRoutes.ts';

const ports = CITIES_V2.filter((c) => c.isPort).map((c) => ({ id: c.id, name: c.name, type: c.type, lat: c.lat, lng: c.lng }));
const land = [];
for (const f of VECTOR_ROAD_DATA.features) { const p = f?.properties; if (p?.startConnection && p?.endConnection) land.push([p.startConnection, p.endConnection]); }
const sea = SEA_ROUTE_DATA.features.map((f) => ({ ...f.properties, coords: f.geometry.coordinates }));
const tourSea = [];
for (let i = 1; i < TOUR_CHAIN.length; i++) if (TOUR_CHAIN[i].by === 'sea') tourSea.push([TOUR_CHAIN[i - 1].id, TOUR_CHAIN[i].id]);
tourSea.push([TOUR_CHAIN[TOUR_CHAIN.length - 1].id, TOUR_CHAIN[0].id]);
writeFileSync(process.argv[2], JSON.stringify({ ports, land, sea, tourSea }));
console.log(ports.length, land.length, sea.length, tourSea.length);
