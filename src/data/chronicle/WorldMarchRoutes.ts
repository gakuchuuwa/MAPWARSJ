import { GameTime } from '../../app/GameTime';
import { PLAYER_SPEED_TIERS } from '../../config/GameConfig';
import { getEuclideanDistance } from '../../core/DistanceUtils';
import { nearestRoadSegment, straightCrossesSea } from '../../events/scriptMarchPath';
import { roadRegistry } from '../../roads/RoadRegistry';
import { startSlot, type WorldWarEvent } from './WorldWarEvents';

export type Point = { lat: number; lng: number; sea?: boolean };
export type Route = { path: Point[]; seconds: number };
type Meeting = {
    edgeId?: string;
    roadPoint?: Point;
    field: Point;
    approaches: { node: string; tail: Point[] }[];
    gapKm: number;
};
export type Plan = Meeting & {
    event: WorldWarEvent; attacker: Route; defender: Route;
    departure: number; begin: number; end: number;
    /** 出征据点不在路网上（如上一场的战场）。只有连战接上一场时才成立，否则排队时判失败 */
    unrouted: ('attacker' | 'defender')[];
};

export const WORLD_MARCH_LAND_MASK = 'world/land-mask-ne10m.png';
type LandMask = { width: number; height: number; cell: (point: Point) => number; water: (cell: number) => boolean };
let landMask: LandMask | undefined;

function packMaskRows(cells: Uint8Array, data: ArrayLike<number>, channels: number, offset: number) {
    for (let i = 0; i < data.length; i += channels, offset++) {
        if (data[i] < 128) cells[offset >> 3] |= 1 << (offset & 7);
    }
}

export function setWorldMarchLandMask(data: ArrayLike<number>, width: number, height: number, channels: number) {
    const cells = new Uint8Array(Math.ceil(width * height / 8));
    packMaskRows(cells, data, channels, 0);
    setLandMaskCells(cells, width, height);
}

function setLandMaskCells(cells: Uint8Array, width: number, height: number) {
    landMask = {
        width, height,
        cell: ({lat, lng}) => {
            const x = ((Math.floor((lng + 180) / 360 * width) % width) + width) % width;
            const y = Math.max(0, Math.min(height - 1, Math.floor((90 - lat) / 180 * height)));
            return y * width + x;
        },
        water: index => !!(cells[index >> 3] & (1 << (index & 7))),
    };
}

/** 掩膜也把湖画成水。战场落在封闭湖面时，仅允许直达段进入该片内陆水域。 */
function seaCheckForField(field: Point): ((p: Point) => boolean) | undefined {
    const mask = landMask;
    if (!mask) return;
    const {width, height, cell, water} = mask;
    const target = cell(field);
    let lake: Set<number> | undefined;
    if (water(target)) {
        const seen = new Set([target]);
        const queue = [target];
        // 只确认能在有限搜索内封闭的湖，面积过大的连通水域按海处理。
        for (let i = 0; i < queue.length && queue.length < 4096; i++) {
            const index = queue[i], x = index % width;
            const neighbors = [
                x > 0 ? index - 1 : index + width - 1,
                x < width - 1 ? index + 1 : index - width + 1,
                index - width, index + width,
            ];
            for (const next of neighbors) {
                if (next < 0 || next >= width * height || seen.has(next) || !water(next)) continue;
                seen.add(next);
                queue.push(next);
            }
        }
        if (queue.length < 4096) lake = seen;
    }
    return p => {
        const index = cell(p);
        return water(index) && !lake?.has(index);
    };
}

export async function loadWorldMarchLandMask() {
    if (landMask) return;
    const res = await fetch(import.meta.env.BASE_URL + WORLD_MARCH_LAND_MASK);
    if (!res.ok) throw new Error('行军海陆掩膜读取失败 ' + res.status);
    const bitmap = await createImageBitmap(await res.blob());
    try {
        const canvas = document.createElement('canvas');
        const {width, height} = bitmap;
        canvas.width = width;
        canvas.height = 64;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('无法解码行军海陆掩膜');
        const cells = new Uint8Array(Math.ceil(width * height / 8));
        for (let y = 0; y < height; y += canvas.height) {
            const rows = Math.min(canvas.height, height - y);
            ctx.drawImage(bitmap, 0, y, width, rows, 0, 0, width, rows);
            packMaskRows(cells, ctx.getImageData(0, 0, width, rows).data, 4, y * width);
        }
        setLandMaskCells(cells, width, height);
    } finally {
        bitmap.close();
    }
}

// 陆战在最近可用的道路投影点下路，双方最后一段走到同一战场坐标。
function meetingFor(event: WorldWarEvent): Meeting | undefined {
    const siege = event.category === '攻城';
    const field = siege ? roadRegistry.getNodePos(event.cityId) : { lat: event.lat, lng: event.lng };
    if (!field) return;
    const seaBattle = event.category === '海战';
    const node = siege && roadRegistry.isNodeConnected(event.cityId)
        ? event.cityId
        : roadRegistry.getNearestRoadNodes(field.lat, field.lng, 1, 1e-7)[0]?.id;
    if (node) return { field, approaches: [{ node, tail: [] }], gapKm: 0 };
    const isSea = seaBattle ? undefined : seaCheckForField(field);
    if (isSea?.(field)) return;
    const hit = nearestRoadSegment(field, seaBattle ? undefined
        : (edge, point) => !edge.isSea && !straightCrossesSea(point, field, isSea));
    if (!hit) return;
    const { edge, index, point, km } = hit;
    const pts = edge.coordinates.map(([lng, lat]) => ({ lat, lng, sea: edge.isSea }));
    return {
        field: seaBattle ? point : field, roadPoint: point, gapKm: km, edgeId: edge.id,
        approaches: [
            { node: edge.from, tail: [...pts.slice(0, index + 1), point] },
            { node: edge.to, tail: [...pts.slice(index + 1).reverse(), point] },
        ],
    };
}

export function roadRoute(points: Point[]): Route {
    const path = [points[0]];
    let length = 0;
    for (const p of points.slice(1)) {
        const step = getEuclideanDistance(path[path.length - 1], p);
        if (step < 1e-9) continue;
        length += step;
        path.push(p);
    }
    return { path, seconds: length / PLAYER_SPEED_TIERS.UNIFIED_MARCH_SPEED };
}

export function routeFromCity(id: string, meeting: Meeting): Route | undefined {
    const from = roadRegistry.getNodePos(id);
    if (!from) return;
    // 已在战场的守军原地待战，即使该战场没有接入路网。
    if (getEuclideanDistance(from, meeting.field) < 1e-9) return roadRoute([from]);
    let best: Route | undefined;
    for (const { node, tail } of meeting.approaches) {
        const result = roadRegistry.findPath(id, node);
        if (!result) continue;
        const route = roadRoute([from, ...roadRegistry.pathToLatLngs(result), ...tail, meeting.field]);
        if (!best || route.seconds < best.seconds) best = route;
    }
    return best;
}

/** 自上一战位置折回道路。两战共用同一条道路时，只沿路走两投影点之间的折线。 */
export function routeBetweenFields(from: Meeting, to: Meeting): Route | undefined {
    if (getEuclideanDistance(from.field, to.field) < 1e-9) return roadRoute([from.field]);
    if (from.roadPoint && to.roadPoint && from.edgeId && from.edgeId === to.edgeId) {
        const a = from.approaches[0];
        const b = to.approaches.find(p => p.node === a.node);
        if (b) {
            const i = a.tail.length - 1, j = b.tail.length - 1;
            const middle = i < j ? b.tail.slice(i,j) : a.tail.slice(j,i).reverse();
            return roadRoute([from.field, from.roadPoint, ...middle, to.roadPoint, to.field]);
        }
    }
    let best: Route | undefined;
    for (const { node, tail } of from.approaches) {
        const rest = routeFromCity(node, to);
        if (!rest) continue;
        const route = roadRoute([from.field, ...[...tail].reverse(), ...rest.path]);
        if (!best || route.seconds < best.seconds) best = route;
    }
    return best;
}

export function planWar(event: WorldWarEvent): Plan | undefined {
    const meeting = meetingFor(event);
    if (!meeting) return;
    const unrouted: Plan['unrouted'] = [];
    // 连战一方从上一场战场接着走，出征据点可能不在路网上；先原地占位，由排队换成战场间道路
    const route = (side: 'attacker' | 'defender') => routeFromCity(event[side].from, meeting)
        ?? (unrouted.push(side), roadRoute([meeting.field]));
    const attacker = route('attacker'), defender = route('defender');
    const begin = startSlot(event) * GameTime.SEASON_DURATION;
    const departure = begin - Math.max(attacker.seconds, defender.seconds);
    return { event, ...meeting, attacker, defender, departure, begin, end: begin + event.duration * GameTime.SEASON_DURATION, unrouted };
}
