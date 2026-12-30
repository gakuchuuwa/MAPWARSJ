import { Bounds, LineUtil, Point } from 'leaflet';
import { findBattlefieldOfGeneralEvent, nearestBattlefieldId } from '../../data/Battlefields';
import { CITIES_V2 } from '../../data/cities_v2';
import { roadRegistry } from '../../roads/RoadRegistry';
import { REGION_TO_DE_STYLE } from '../../systems/cityDeStyle';
import { shortestLongitudeDelta } from '../../utils/GeoLongitude';
import type { Scene13GroundLayerGL } from './Scene13GroundLayerGL';
import type { Scene13ClimatePlan } from './Scene13EnvironmentGenerator';

const ROAD_SURFACES = {
    stone: 25,   // rd2
    earth: 42,   // ds4
    mud: 76,     // gr4
    grass: 41,   // gr5
    gravel: 102, // ds5
} as const;
const WET_GRAVEL_TERRAIN_ID = 108; // DE g_gravel_wet
const ROAD_EDGE_RADIUS = 1.15;
export const TACTICAL_ROAD_CORE_RADIUS = 0.55;

export interface TacticalDockSite {
    x: number;
    y: number;
    waterX: number;
    waterY: number;
    landX: number;
    landY: number;
}

/** 沿道路的出岸方向找交界，并确认前方是能泊船的天然水域。 */
export function findTacticalRoadDock(
    ground: Scene13GroundLayerGL,
    width: number,
    height: number,
    land: { x: number; y: number },
    dx: number,
    dy: number,
): TacticalDockSite | null {
    const length = Math.hypot(dx, dy);
    if (!length || ground.isIce) return null;
    const along = (distance: number) => ({ x: land.x + dx * distance / length, y: land.y + dy * distance / length });
    const landPoint = ground.cellToScreen(land.x, land.y, width, height);
    const size = ground.data.width;
    const inside = ({ x, y }: { x: number; y: number }) => x >= 0 && y >= 0 && x < size && y < size;
    for (let d = 0.25; d <= 1.5; d += 0.25) {
        const bank = along(d);
        if (!inside(bank)) break;
        const shore = ground.cellToScreen(bank.x, bank.y, width, height);
        if (ground.isMoatAt(shore.x, shore.y, width, height) || ground.isBridgeAt(shore.x, shore.y, width, height)) break;
        const depth = ground.getWaterDensityAt(bank.x, bank.y);
        if (depth < 0.24) continue;
        if (depth > 0.68) break;
        const wet = along(d + 2.5);
        if (!inside(wet) || ground.getWaterDensityAt(wet.x, wet.y) < 0.54) break;
        const water = ground.cellToScreen(wet.x, wet.y, width, height);
        if (ground.isMoatAt(water.x, water.y, width, height)) break;
        const approach = along(-1.25);
        const dry = inside(approach) && ground.getWaterDensityAt(approach.x, approach.y) < 0.14
            ? ground.cellToScreen(approach.x, approach.y, width, height)
            : landPoint;
        return { ...shore, waterX: water.x, waterY: water.y, landX: dry.x, landY: dry.y };
    }
    return null;
}

export type TacticalRoadSurface = keyof typeof ROAD_SURFACES;

export function resolveTacticalRoadSurface(
    environment: Scene13ClimatePlan | null,
    culture: string | undefined,
    cityType?: string | null,
    year?: number,
): TacticalRoadSurface {
    const style = REGION_TO_DE_STYLE[culture ?? ''] ?? culture;
    const theme = environment?.deMapTheme ?? '';
    const isSteppeEnv = environment?.biome === 'cold_steppe' || theme.includes('steppe');
    const isNomadCulture = style === 'YURT'
        || /^(STEPPE|MONGOL|MOBEI_MONGOL|NOMAD|CUMAN|HUNS|SCYTHIANS|XIONGNU|ROURAN|KIPCHAK|KHAZARS|WUSUN)/.test(culture ?? '');

    // 1. 干旱荒漠与戈壁优先走碎砾道
    if (environment?.biome === 'desert' || theme.includes('desert')) return 'gravel';

    // 2. 游牧草原文化，或草原生态下的无城墙野战/木栅栏城寨，走草原草路
    if (isNomadCulture) return 'grass';
    // cold_steppe 生态会落到华北平原、波斯高原、意大利，必须同时是草原主题，且不是中原/地中海/西欧定居文化。
    if ((!cityType || cityType === 'stockade') && environment?.biome === 'cold_steppe' && theme.includes('steppe')
        && style !== 'MEDI' && style !== 'GREEK' && style !== 'WEST' && (style !== 'ASIA' || culture === 'XIANBEI')) return 'grass';
    if (!style && isSteppeEnv) return 'grass';

    // 3. 热带、沼泽、东南亚及中国湿润南方（江南/湖广/岭南）走泥路；不误伤中原/关中/日韩
    if (environment?.biome === 'tropical_rainforest' || /_tropical$|swamp/.test(theme)
        || style === 'SEAS' || /^(JIANGNAN|HUGUANG|LINGNAN)/.test(culture ?? '')) return 'mud';

    // 4. 木栅栏城寨绝不铺石板路；山地关隘走碎石或土路
    if (cityType === 'stockade') return 'earth';
    if (cityType === 'pass') {
        const band = environment?.elevationBand;
        const isRockyPass = band === 'mountain' || band === 'alpine' || band === 'high_alpine' || band === 'snow'
            || style === 'MEDI' || style === 'GREEK' || style === 'WEST' || style === 'EAST' || style === 'THRACIAN';
        return isRockyPass ? 'gravel' : 'earth';
    }

    // 5. 野外战场不铺城内方石板：地中海/希腊/罗马核心区走碎石古道，其余温带野战走土路
    if (!cityType) {
        if (style === 'MEDI' || style === 'GREEK' || style === 'EAST' || style === 'THRACIAN') {
            return 'gravel';
        }
        return 'earth';
    }

    // 6. 石墙城（大/中/小城）：西方/地中海/希腊/拜占庭/色雷斯铺石路，斯拉夫仅大城铺石路，其余东方/西亚/非美走土路
    const isStoneWalledCity = cityType === 'big_city' || cityType === 'medium_city' || cityType === 'small_city';
    if (isStoneWalledCity && (style === 'WEST' || style === 'MEDI' || style === 'GREEK' || style === 'EAST'
        || style === 'THRACIAN' || (style === 'SLAV' && cityType === 'big_city')
        || (!style && /europe|mediterranean/.test(theme)))) {
        return year !== undefined && year < -300 ? 'gravel' : 'stone';
    }
    return 'earth';
}

interface RoadProjection {
    center: { lat: number; lng: number };
    nodeId?: string | null;
    year?: number;
    diagonal: boolean;
    orient?: (east: number, south: number) => [number, number];
}

export function tacticalRoadNodeId(
    center: RoadProjection['center'],
    siteId: string | undefined,
    defenderCityId: string | null | undefined,
    year: number | undefined,
): string | null {
    // 独立战术预览不启动 GameApp，首次解析道路端点时从同一套据点表建图。
    if (!roadRegistry.isInitialized()) roadRegistry.initialize(CITIES_V2);
    if (defenderCityId) return defenderCityId;
    if (siteId?.startsWith('bf_') || siteId?.startsWith('city_')) return siteId;
    if (year !== undefined) {
        const battlefield = findBattlefieldOfGeneralEvent(year, center);
        if (battlefield) return battlefield.id;
    }
    const nearestId = nearestBattlefieldId(center.lat, center.lng);
    const nearest = nearestId && roadRegistry.getNodePos(nearestId);
    // 无同年战场记录的模板图，只在节点确实位于战术取景范围时按该节点取路。
    if (nearest && Math.hypot(nearest.lat - center.lat,
        shortestLongitudeDelta(center.lng, nearest.lng) * Math.cos(center.lat * Math.PI / 180)) < 0.0135) return nearestId;
    return null;
}

/** 地理骨架用 25 m/格。旧版取样先旋转 45°，然后才进行运行时海向校正。 */
export function projectTacticalRoads(size: number, frame: RoadProjection): Point[][] {
    const paths = clipStrategicRoads(size, frame);
    if (paths.length || !frame.nodeId?.startsWith('bf_')) return paths;
    const nodeId = roadRegistry.resolveNodeId(frame.nodeId);
    const center = nodeId !== frame.nodeId ? roadRegistry.getNodePos(nodeId) : null;
    // 归并战场的战术图不含共用据点时，沿用共用据点进场方向和附近折线。
    return center ? clipStrategicRoads(size, { ...frame, center, nodeId }) : paths;
}

function clipStrategicRoads(size: number, frame: RoadProjection): Point[][] {
    const network = roadRegistry.getAdjacencyList();
    const adjacent = frame.nodeId ? network.get(roadRegistry.resolveNodeId(frame.nodeId)) ?? [] : null;
    const routes = adjacent ? [adjacent] : network.values();
    const seen = new Set<string>();
    const paths: Point[][] = [];
    const cellsPerDegree = 111320 / 25;
    const eastScale = cellsPerDegree * Math.cos(frame.center.lat * Math.PI / 180);
    const half = size / 2;
    const footprint = new Bounds([0, 0], [size, size]);

    for (const edges of routes) {
        for (const edge of edges) {
            const { id, hasSeaLeg, startYear, endYear } = edge.roadFeature.properties;
            if (edge.isSea || hasSeaLeg || seen.has(id) || edge.coordinates.length < 2) continue;
            if (frame.year !== undefined && ((startYear !== undefined && frame.year < startYear)
                || (endYear !== undefined && frame.year > endYear))) continue;
            seen.add(id);
            const firstLng = edge.coordinates[0][0];
            const lngOffset = shortestLongitudeDelta(frame.center.lng, firstLng) - firstLng;
            const toCell = ([lng, lat]: [number, number]) => {
                const east = (lng + lngOffset) * eastScale;
                const south = (frame.center.lat - lat) * cellsPerDegree;
                let x = east, y = south;
                if (frame.diagonal) {
                    x = (east + south) * Math.SQRT1_2;
                    y = (south - east) * Math.SQRT1_2;
                }
                if (frame.orient) [x, y] = frame.orient(x, y);
                return new Point(half + x, half + y);
            };

            let last = toCell(edge.coordinates[0]);
            let run: Point[] = [];
            for (let i = 1; i < edge.coordinates.length; i++) {
                const current = toCell(edge.coordinates[i]);
                const clipped = LineUtil.clipSegment(last, current, footprint);
                last = current;
                if (!clipped || clipped[0].equals(clipped[1])) continue;
                const [start, end] = clipped;
                if (!run.at(-1)?.equals(start)) {
                    run = [start];
                    paths.push(run);
                }
                run.push(end);
            }
        }
    }
    return paths;
}

/** 城外只在接近城门时顺接既有道路，外段仍沿战略路网的进场方向。 */
function joinCityRoad(path: Point[], center: Point, outlets: readonly Point[]): Point[] {
    if (!outlets.length || path[0].distanceTo(center) > 1) return path;
    const spliceRadius = Math.max(...outlets.map(p => p.distanceTo(center))) + 5;
    const outside = path.findIndex(p => p.distanceTo(center) >= spliceRadius);
    if (outside < 1) return [];
    const from = path[outside - 1], to = path[outside];
    let lo = 0, hi = 1;
    for (let step = 0; step < 10; step++) {
        const t = (lo + hi) / 2;
        const p = from.add(to.subtract(from).multiplyBy(t));
        if (p.distanceTo(center) < spliceRadius) lo = t;
        else hi = t;
    }
    const join = from.add(to.subtract(from).multiplyBy(hi));
    const outlet = outlets.reduce((best, p) => p.distanceTo(join) < best.distanceTo(join) ? p : best);
    const tip = outlet.add(outlet.subtract(center).multiplyBy(2.5 / Math.max(1, outlet.distanceTo(center))));
    const connector = [outlet];
    for (let i = 1; i < 8; i++) {
        const t = i / 8;
        connector.push(outlet.multiplyBy((1 - t) ** 2).add(tip.multiplyBy(2 * t * (1 - t))).add(join.multiplyBy(t ** 2)));
    }
    return [...connector, join, ...path.slice(outside)];
}

/**
 * 大山贴图（MOUNTAIN_*）占的地面格：山脚椭圆与清散石同一口径（心在锚点下 12×scale，半轴 395×235×scale 像素），
 * 再往上叠一个同样大小、上移 200×scale 的椭圆盖住山体挡住的地面，四周外扩 80 像素留出路宽。
 */
export function inMountainFootprint(px: number, py: number, m: { x: number; y: number; scale?: number }): boolean {
    const s = m.scale ?? 1, rx = 395 * s + 80, ry = 235 * s + 80;
    const dx = (px - m.x) / rx;
    const base = (py - m.y - 12 * s) / ry, body = (py - m.y + 188 * s) / ry;
    return dx * dx + Math.min(base * base, body * body) < 1;
}

export function mountainFootprintMask(
    ground: Scene13GroundLayerGL,
    worldWidth: number,
    worldHeight: number,
    mountains: ReadonlyArray<{ x: number; y: number; scale?: number }>,
): Uint8Array | null {
    if (!mountains.length) return null;
    const size = ground.data.width;
    const mask = new Uint8Array(size * size);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const p = ground.cellToScreen(x + 0.5, y + 0.5, worldWidth, worldHeight);
            if (mountains.some(m => inMountainFootprint(p.x, p.y, m))) mask[y * size + x] = 1;
        }
    }
    return mask;
}

/**
 * 战略路只定大方向与终点；中段若翻过高地（丘陵、山峰、关隘两翼山岭）或穿过大山贴图，按高程寻路绕到低处走，不翻山、不钻山。
 * · 允许高度＝起点（城门接点 / 图心）高度 +0.5 级；高出部分每级 ×6、坡度 ×10 计代价，过水另加，偏离原路轻微加价；大山占地不可走。
 * · 原路在图边出图时，出图点可沿图边挪动：50° 内每偏 1° 加 0.4，50°～90° 每度再加 2；前方整片山岭（关隘侧翼）时顺山谷出图，否则挑最低的山口。
 * · 偏离原路超过 40 格不走，保住大方向。
 */
export function routeAroundHills(
    line: Point[],
    from: number,
    elev: Float32Array,
    water: Float32Array,
    size: number,
    blocked: Uint8Array | null = null,
): Point[] {
    if (line.length - from < 2) return line;
    const V = size + 1;
    const clampCell = (v: number) => Math.max(0, Math.min(size - 1, Math.floor(v)));
    const heightAt = (x: number, y: number) =>
        (elev[y * V + x] + elev[y * V + x + 1] + elev[(y + 1) * V + x] + elev[(y + 1) * V + x + 1]) / 4;
    const start = line[from], end = line[line.length - 1];
    const sx = clampCell(start.x), sy = clampCell(start.y), ex = clampCell(end.x), ey = clampCell(end.y);
    const allowed = heightAt(sx, sy) + 0.5;
    let crossesHill = false;
    for (let i = from + 1; i < line.length && !crossesHill; i++) {
        const a = line[i - 1], b = line[i];
        const steps = Math.max(1, Math.ceil(a.distanceTo(b) * 2));
        for (let s = 0; s <= steps; s++) {
            const cx = clampCell(a.x + (b.x - a.x) * s / steps), cy = clampCell(a.y + (b.y - a.y) * s / steps);
            if (heightAt(cx, cy) > allowed || blocked?.[cy * size + cx]) {
                crossesHill = true;
                break;
            }
        }
    }
    if (!crossesHill) return line;

    const total = size * size;
    const segs = line.slice(from);
    const devCache = new Float32Array(total).fill(-1);
    const deviation = (x: number, y: number) => {
        const n = y * size + x;
        if (devCache[n] >= 0) return devCache[n];
        const p = new Point(x + 0.5, y + 0.5);
        let best = Infinity;
        for (let i = 1; i < segs.length; i++) best = Math.min(best, LineUtil.pointToSegmentDistance(p, segs[i - 1], segs[i]));
        return (devCache[n] = best);
    };
    // 出图点：原路止于图边时，图边上原方向左右 90° 内的格都可作终点，按偏角加价；否则只认原终点。
    const goalPenalty = new Float32Array(total).fill(-1);
    const onEdge = (x: number, y: number) => x === 0 || y === 0 || x === size - 1 || y === size - 1;
    if (onEdge(ex, ey)) {
        const bearing = Math.atan2(end.y - start.y, end.x - start.x);
        for (let i = 0; i < size; i++) {
            for (const [x, y] of [[i, 0], [i, size - 1], [0, i], [size - 1, i]]) {
                let diff = Math.abs(Math.atan2(y + 0.5 - start.y, x + 0.5 - start.x) - bearing) * 180 / Math.PI;
                if (diff > 180) diff = 360 - diff;
                // 50° 内每度 0.4；50°～90° 每度再加 2，只有前方整片是山岭时才转去山谷口出图。
                if (diff <= 90 && !blocked?.[y * size + x]) goalPenalty[y * size + x] = 0.4 * diff + 2 * Math.max(0, diff - 50);
            }
        }
    }
    goalPenalty[ey * size + ex] = 0;
    const cost = new Float64Array(total).fill(Infinity);
    const prev = new Int32Array(total).fill(-1);
    const heap: number[] = [], prio: number[] = [];
    const push = (node: number, p: number) => {
        let i = heap.length;
        heap.push(node); prio.push(p);
        while (i > 0) {
            const up = (i - 1) >> 1;
            if (prio[up] <= p) break;
            heap[i] = heap[up]; prio[i] = prio[up];
            i = up;
        }
        heap[i] = node; prio[i] = p;
    };
    const pop = () => {
        const top = heap[0];
        const lastNode = heap.pop()!, lastPrio = prio.pop()!;
        if (heap.length) {
            let i = 0;
            for (;;) {
                let child = 2 * i + 1;
                if (child >= heap.length) break;
                if (child + 1 < heap.length && prio[child + 1] < prio[child]) child++;
                if (prio[child] >= lastPrio) break;
                heap[i] = heap[child]; prio[i] = prio[child];
                i = child;
            }
            heap[i] = lastNode; prio[i] = lastPrio;
        }
        return top;
    };
    // 多终点用 Dijkstra：所有可出图格连到一个虚拟汇点（代价＝出图偏角加价），汇点出队即最优。
    const sink = total;
    const done = new Uint8Array(total + 1);
    let goal = -1, sinkCost = Infinity;
    cost[sy * size + sx] = 0;
    push(sy * size + sx, 0);
    while (heap.length) {
        const node = pop();
        if (node === sink) break;
        if (done[node]) continue;
        done[node] = 1;
        if (goalPenalty[node] >= 0 && cost[node] + goalPenalty[node] < sinkCost) {
            sinkCost = cost[node] + goalPenalty[node];
            goal = node;
            push(sink, sinkCost);
        }
        const x = node % size, y = (node - x) / size, h = heightAt(x, y);
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                const nx = x + dx, ny = y + dy;
                if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
                const n = ny * size + nx;
                if (done[n] || blocked?.[n]) continue;
                const dev = deviation(nx, ny);
                if (dev > 70) continue;
                const nh = heightAt(nx, ny), w = water[n];
                const step = Math.hypot(dx, dy);
                const next = cost[node] + step * (1 + 6 * Math.max(0, nh - allowed) + 10 * Math.abs(nh - h))
                    + (w >= 0.42 ? 4 : w >= 0.20 ? 0.5 : 0) + 0.04 * dev;
                if (next >= cost[n]) continue;
                cost[n] = next;
                prev[n] = node;
                push(n, next);
            }
        }
    }
    if (goal < 0) return line;
    const cells: Point[] = [];
    for (let n = goal; n >= 0; n = prev[n]) cells.push(new Point(n % size + 0.5, Math.floor(n / size) + 0.5));
    cells.reverse();
    // 八向格路折角生硬：隔格取点再做一遍 Chaikin 圆角；出图点贴回图边。
    const coarse = cells.filter((_, i) => i % 3 === 0 || i === cells.length - 1);
    const smooth: Point[] = [coarse[0]];
    for (let i = 1; i < coarse.length; i++) {
        const a = coarse[i - 1], b = coarse[i];
        smooth.push(a.multiplyBy(0.75).add(b.multiplyBy(0.25)), a.multiplyBy(0.25).add(b.multiplyBy(0.75)));
    }
    const last = cells[cells.length - 1];
    const exit = goal === ey * size + ex ? end : new Point(
        last.x < 1 ? 0 : last.x > size - 1 ? size : last.x,
        last.y < 1 ? 0 : last.y > size - 1 ? size : last.y,
    );
    return [...line.slice(0, from + 1), ...smooth.slice(1), exit];
}

/** 关隘：大路从图心顺着谷道往两头出图，穿过前后关门。真实道路的方位和斜着排的城墙差着角度，照搬会翻过两边的山 */
export function valleyRoads(size: number, axis: 'a' | 'b'): Point[][] {
    const c = size / 2, sx = axis === 'a' ? 1 : -1;
    return [1, -1].map(end => [0, 0.5, 1].map(t => new Point(c + sx * end * c * t, c + end * c * t)));
}

/**
 * 要塞、漠北大营的山谷对准战略路（关隘的谷道见 passGate）：取各条路的出图方向（图心 → 离图心最远的端点），
 * 两条以上时挑最接近一条直线的两条，山谷沿这条线开；只有一条路就顺着它。返回格空间弧度，没有路返回 null。
 */
export function passValleyAxisFromRoads(paths: ReadonlyArray<ReadonlyArray<{ x: number; y: number }>>, size: number): number | null {
    const c = size / 2;
    const angles: number[] = [];
    for (const path of paths) {
        let far: { x: number; y: number } | null = null, farD = size * 0.3;
        for (const p of path) {
            const d = Math.hypot(p.x - c, p.y - c);
            if (d > farD) { far = p; farD = d; }
        }
        if (far) angles.push(Math.atan2(far.y - c, far.x - c));
    }
    if (!angles.length) return null;
    if (angles.length === 1) return angles[0];
    let best = angles[0], bestErr = Infinity;
    for (let i = 0; i < angles.length; i++) {
        for (let j = i + 1; j < angles.length; j++) {
            let diff = Math.abs(angles[i] - angles[j]) % (2 * Math.PI);
            if (diff > Math.PI) diff = 2 * Math.PI - diff;
            const err = Math.PI - diff;
            if (err >= bestErr) continue;
            bestErr = err;
            const back = diff < Math.PI / 2 ? angles[j] : angles[j] + Math.PI;   // 两条路一来一去取 a 与 b+π 的圆周平均；都朝同一侧走就取两条的中间，山谷不能横过来
            best = Math.atan2(Math.sin(angles[i]) + Math.sin(back), Math.cos(angles[i]) + Math.cos(back));
        }
    }
    return best;
}

/** 没有陆路也没有城门道路时，在据点近旁铺一条止于本地的便道。 */
export function localSettlementRoad(
    ground: Scene13GroundLayerGL,
    worldWidth: number,
    worldHeight: number,
    worldOutlets: ReadonlyArray<{ x: number; y: number }>,
    worldTargets: ReadonlyArray<{ x: number; y: number }>,
): Point[] {
    const center = new Point(ground.data.width / 2, ground.data.height / 2);
    const toGrid = ({ x, y }: { x: number; y: number }) => {
        const cell = ground.screenToCell(x, y, worldWidth, worldHeight);
        return cell ? new Point(cell.gx, cell.gy) : null;
    };
    const outlets = worldOutlets.map(toGrid).filter((p): p is Point => !!p);
    const targets = worldTargets.map(toGrid).filter((p): p is Point => !!p);
    const directions = outlets.length ? outlets.map(p => p.subtract(center)) : [
        ...targets.map(p => p.subtract(center)),
        ...Array.from({ length: 8 }, (_, i) => new Point(Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4))),
    ];
    let best: Point[] = [];
    for (const [i, vector] of directions.entries()) {
        const length = Math.hypot(vector.x, vector.y);
        if (length < 0.5) continue;
        const direction = vector.divideBy(length);
        const sideways = new Point(-direction.y, direction.x);
        const start = outlets[i] ?? center.add(direction.multiplyBy(2));
        const route: Point[] = [];
        const reach = !outlets.length && i < targets.length ? Math.min(10, length - 2) : 8;
        if (reach < 2) continue;
        for (let distance = 0; distance <= reach; distance += 0.5) {
            const bend = 0.6 * Math.sin(Math.PI * distance / reach);
            const p = start.add(direction.multiplyBy(distance)).add(sideways.multiplyBy(bend));
            if (p.x < 0 || p.y < 0 || p.x >= ground.data.width || p.y >= ground.data.height
                || ground.getWaterDensityAt(p.x, p.y) >= 0.20) break;
            route.push(p);
        }
        if (!outlets.length && i < targets.length && length <= 12 && route.length >= Math.floor(reach * 2) + 1) return route;
        if (route.length > best.length) best = route;
    }
    return best.length >= 5 ? best : [];
}

export async function carveStrategicRoads(
    ground: Scene13GroundLayerGL,
    worldWidth: number,
    worldHeight: number,
    paths: Point[][],
    surface: TacticalRoadSurface,
    cityOutlets: ReadonlyArray<{ x: number; y: number }>,
    isCurrent: () => boolean,
    allowFords = false,
    localLines: ReadonlyArray<ReadonlyArray<{ x: number; y: number }>> = [],
    mountains: ReadonlyArray<{ x: number; y: number; scale?: number }> = [],
): Promise<{ cells: ReadonlySet<number>; lines: Point[][]; docks: TacticalDockSite[] }> {
    const roadCells = new Set<number>();
    const docks: TacticalDockSite[] = [];
    if (!paths.length && !localLines.length) return { cells: roadCells, lines: [], docks };
    const [slot, fordSlot] = await Promise.all([
        ground.ensurePaintTerrain(ROAD_SURFACES[surface]),
        allowFords && !ground.isIce ? ground.ensurePaintTerrain(WET_GRAVEL_TERRAIN_ID) : -1,
    ]);
    if (slot < 0 || !isCurrent()) return { cells: roadCells, lines: [], docks };
    const { N: size, paint, water, elev } = ground.editorBuffers();
    const center = new Point(size / 2, size / 2);
    const outlets = cityOutlets.flatMap(({ x, y }) => {
        const cell = ground.screenToCell(x, y, worldWidth, worldHeight);
        return cell ? [new Point(cell.gx, cell.gy)] : [];
    });
    const blocked = mountainFootprintMask(ground, worldWidth, worldHeight, mountains);
    const lines = [
        ...paths.map(path => {
            const joined = joinCityRoad(path, center, outlets);
            // 城门顺接段（8 点弧线）已避开城墙，只从接点往外绕山。
            return routeAroundHills(joined, joined === path ? 0 : Math.min(8, joined.length - 1), elev, water, size, blocked);
        }),
        ...localLines.map(line => line.flatMap(({ x, y }) => {
            const cell = ground.screenToCell(x, y, worldWidth, worldHeight);
            return cell ? [new Point(cell.gx, cell.gy)] : [];
        })),
    ];
    const cityDocks: TacticalDockSite[] = [];
    for (const [lineIdx, route] of lines.entries()) {
        if (route.length < 2) continue;
        const samples: Point[] = [];
        for (let i = 1; i < route.length; i++) {
            const start = route[i - 1], end = route[i];
            const steps = Math.max(1, Math.ceil(start.distanceTo(end) * 2));
            for (let step = 0; step < steps; step++) {
                samples.push(start.add(end.subtract(start).multiplyBy(step / steps)));
            }
        }
        const final = route[route.length - 1];
        samples.push(new Point(final.x, final.y));
        for (const point of samples) {
            point.x = Math.max(0, Math.min(size - 0.001, point.x));
            point.y = Math.max(0, Math.min(size - 0.001, point.y));
        }
        const levels = samples.map(({ x, y }) => water[Math.floor(y) * size + Math.floor(x)]);
        const fordSamples = new Set<number>();
        if (fordSlot >= 0) {
            for (let wetStart = 0; wetStart < samples.length; wetStart++) {
                if (levels[wetStart] < 0.20) continue;
                let wetEnd = wetStart + 1;
                let wetLength = wetStart > 0 ? samples[wetStart - 1].distanceTo(samples[wetStart]) : 0;
                let waterLength = 0;
                while (wetEnd < samples.length && levels[wetEnd] >= 0.20) {
                    const step = samples[wetEnd - 1].distanceTo(samples[wetEnd]);
                    wetLength += step;
                    if (levels[wetEnd - 1] >= 0.45 || levels[wetEnd] >= 0.45) waterLength += step;
                    wetEnd++;
                }
                // 岸边势场会向外渐隐，渡口宽度按水面主体算，另限制整段湿岸长度。
                if (wetStart > 0 && wetEnd < samples.length
                    && wetLength + samples[wetEnd - 1].distanceTo(samples[wetEnd]) <= 10
                    && waterLength > 0 && waterLength <= 6) {
                    const crossing = samples.slice(wetStart, wetEnd);
                    const onMoatOrBridge = crossing.some(({ x, y }) => {
                        const p = ground.cellToScreen(x, y, worldWidth, worldHeight);
                        return ground.isMoatAt(p.x, p.y, worldWidth, worldHeight)
                            || ground.isBridgeAt(p.x, p.y, worldWidth, worldHeight);
                    });
                    if (!onMoatOrBridge) {
                        for (let i = wetStart; i < wetEnd; i++) fordSamples.add(i);
                    }
                }
                wetStart = wetEnd - 1;
            }
        }
        if (!ground.isIce) {
            for (let i = 1; i < samples.length; i++) {
                const previousWet = levels[i - 1] >= 0.20;
                if (previousWet === (levels[i] >= 0.20)) continue;
                const wetIdx = previousWet ? i - 1 : i;
                if (fordSamples.has(wetIdx)) continue;
                const land = samples[previousWet ? i : i - 1];
                const wet = samples[wetIdx];
                const dock = findTacticalRoadDock(ground, worldWidth, worldHeight, land, wet.x - land.x, wet.y - land.y);
                if (dock) (lineIdx < paths.length ? docks : cityDocks).push(dock);
            }
            if (lineIdx >= paths.length && levels[levels.length - 1] < 0.20) {
                const tail = samples[samples.length - 1], previous = samples[samples.length - 2];
                const dock = findTacticalRoadDock(ground, worldWidth, worldHeight, tail, tail.x - previous.x, tail.y - previous.y);
                if (dock) cityDocks.push(dock);
            }
        }
        // 草路（gr5）、土路（ds4）贴图自带草斑，一两格宽铺在草地上会碎成零散土斑；踏道压色让整条路成一条连续的深土带。
        const trackFlag = surface === 'grass' || surface === 'earth' ? 255 : 0;
        for (const [i, { x, y }] of samples.entries()) {
            const inFord = fordSamples.has(i);
            const inWater = levels[i] >= 0.42;
            if (inWater && !inFord) continue;
            if (!inFord && levels[i] >= 0.20) continue;
            const gx = Math.floor(x), gy = Math.floor(y);
            for (let row = Math.max(0, gy - 1); row <= Math.min(size - 1, gy + 1); row++) {
                for (let col = Math.max(0, gx - 1); col <= Math.min(size - 1, gx + 1); col++) {
                    const cell = row * size + col;
                    const cellWater = water[cell] >= 0.42;
                    if (cellWater && !inFord) continue;
                    if (!inFord && water[cell] >= 0.20) continue;
                    const distance = Math.hypot(col + 0.5 - x, row + 0.5 - y);
                    const edgeR = cellWater ? ROAD_EDGE_RADIUS + 0.25 : ROAD_EDGE_RADIUS;
                    const coverage = Math.round(255 * Math.max(0, Math.min(1,
                        (edgeR - distance) / (edgeR - TACTICAL_ROAD_CORE_RADIUS))));
                    if (!cellWater && distance < 0.85) roadCells.add(cell);
                    const offset = cell * 4;
                    if (coverage <= paint[offset + 3]) continue;
                    paint.set([
                        cellWater ? fordSlot : slot,
                        cellWater ? 255 : 0,
                        cellWater ? 255 : trackFlag,
                        coverage,
                    ], offset);
                }
            }
            if (!inWater) {
                const point = ground.cellToScreen(x, y, worldWidth, worldHeight);
                ground.carveFoundation(point.x, point.y, worldWidth, worldHeight, 0.95, surface === 'grass' ? 0.35 : 0.85, true);
            }
        }
    }
    if (roadCells.size > 0) {
        ground.markEdited(false);
        ground.flushFoundation();
    }
    const connectedDocks = [...cityDocks, ...docks].filter(dock => {
        const bank = ground.screenToCell(dock.x, dock.y, worldWidth, worldHeight);
        const wet = ground.screenToCell(dock.waterX, dock.waterY, worldWidth, worldHeight);
        if (!bank || !wet || ground.getWaterDensityAt(wet.gx, wet.gy) < 0.54) return false;
        for (let y = Math.max(0, Math.floor(bank.gy) - 2); y <= Math.min(size - 1, Math.floor(bank.gy) + 2); y++) {
            for (let x = Math.max(0, Math.floor(bank.gx) - 2); x <= Math.min(size - 1, Math.floor(bank.gx) + 2); x++) {
                if (!roadCells.has(y * size + x)) continue;
                const dx = x + 0.5 - bank.gx, dy = y + 0.5 - bank.gy;
                const facingWater = dx * (wet.gx - bank.gx) + dy * (wet.gy - bank.gy) > 0;
                if (!facingWater && Math.hypot(dx, dy) <= ROAD_EDGE_RADIUS + 0.45) return true;
            }
        }
        return false;
    });
    return { cells: roadCells, lines: roadCells.size ? lines : [], docks: connectedDocks };
}

export function roadsideTreeCandidates(
    lines: ReadonlyArray<ReadonlyArray<{ x: number; y: number }>>,
    spacing: number,
): Array<{ edge: Point; tree: Point }> {
    const points: Array<{ edge: Point; tree: Point }> = [];
    for (const [lineIndex, line] of lines.entries()) {
        let gap = 3 + (lineIndex * 7 % 4);
        let step = lineIndex;
        for (let i = 1; i < line.length; i++) {
            const a = new Point(line[i - 1].x, line[i - 1].y);
            const delta = new Point(line[i].x - a.x, line[i].y - a.y);
            const length = Math.hypot(delta.x, delta.y);
            while (gap < length) {
                const edge = a.add(delta.multiplyBy(gap / length));
                const sidedOffset = (step % 2 ? -1 : 1) * (2 + (step * 7 % 11) / 11);
                const tree = edge.add(new Point(-delta.y, delta.x).multiplyBy(sidedOffset / length));
                points.push({ edge, tree });
                gap += spacing * (0.7 + (step * 17 % 19) / 32);
                step++;
            }
            gap -= length;
        }
    }
    return points;
}
