/**
 * RoadRegistry - 智能矢量路网引擎 (Smart Vector Road Engine)
 * 
 * 基于图论 (Graph) 的寻路系统，替代旧版六边格网格寻路。
 * 
 * 核心概念：
 * - Node: 城市 (City) 或道路交叉点
 * - Edge: 一条矢量道路 (VectorRoadFeature)
 * - 权重: 道路长度 (km)
 */
import { GameConfig } from '../config/GameConfig';
import { perfDoctor } from '../debug/PerfDoctor';
import {
    normalizeLongitude,
    shortestLongitudeDelta,
    unwrapLongitudeNear,
    unwrapLongitudePath,
} from '../utils/GeoLongitude';
import { ROAD_TERRAIN_COST } from '../data/RoadTerrainCost';
import { VECTOR_ROAD_DATA, VectorRoadFeature, ROAD_JUNCTIONS } from '../data/VectorRoadData';
import { SEA_ROUTE_DATA } from '../data/VectorSeaRouteData';
import { smoothRoad } from '../utils/GeometryUtils';
import { GridSystem } from '../systems/GridSystem';
import { getEuclideanDistance, joinStartToRoadPolyline, nearestPointOnPolyline } from '../core/DistanceUtils';
import { gameLog } from '../utils/GameLogger';
import { BATTLEFIELDS, battlefieldMergedCityId } from '../data/Battlefields';

// ===== 图论数据结构 =====

interface GraphNode {
    id: string;          // 城市ID 或 交叉点ID
    lat: number;
    lng: number;
    type: 'city' | 'junction';
}

interface GraphEdge {
    id: string;          // 道路ID
    from: string;        // 起点 node ID
    to: string;          // 终点 node ID
    /**
     * **寻路代价** = 真实里程 × 地形通行代价（见 src/data/RoadTerrainCost.ts）。
     * 🔴 不等于公里数！要真实里程用 `lengthKm`。
     *    青海道比河西走廊只近 1.2%，纯按里程寻路就永远走那条 3000~4000m 的高原路，
     *    所以边权必须带上「这条路好不好走」，否则地理真实性无从谈起。
     */
    weight: number;
    /** 真实里程 (km)，不含任何地形加权 */
    lengthKm: number;
    coordinates: [number, number][]; // [lng, lat][] 完整路径坐标
    roadFeature: VectorRoadFeature;  // 原始道路数据引用
    /**
     * 这条边是不是**海路**（来自 SEA_ROUTE_DATA）。
     * 🔴 [2026-09-01] 军团的陆军/海军形态就按它定 —— 见 Army.updateTerrainSpeed：
     *    形态跟着「走的是哪条路」走，而不是逐帧采样「脚下像不像海」。海路两端必是港口城，
     *    所以登船/上岸天然只发生在港口，段内恒定，海岸线锯齿再碎也抖不起来。
     *    反向边由 `{...edge}` 继承，不用另设。
     */
    isSea?: boolean;
}

interface PathResult {
    nodes: string[];           // 经过的节点ID序列
    edges: GraphEdge[];        // 经过的边序列
    totalDistance: number;      // 总距离 (km)
    coordinates: [number, number][]; // 完整路径坐标 [lng, lat][]
    /** 与 coordinates 一一对应：该点所属的边是不是海路（见 GraphEdge.isSea） */
    seaFlags: boolean[];
}

/** Dijkstra 小根堆（替代每轮 array.sort，避免 O(V² log V)） */
class DijkstraMinHeap {
    private items: { nodeId: string; dist: number }[] = [];

    get size(): number {
        return this.items.length;
    }

    push(item: { nodeId: string; dist: number }): void {
        this.items.push(item);
        this.bubbleUp(this.items.length - 1);
    }

    pop(): { nodeId: string; dist: number } | undefined {
        if (this.items.length === 0) return undefined;
        const top = this.items[0];
        const last = this.items.pop()!;
        if (this.items.length > 0) {
            this.items[0] = last;
            this.bubbleDown(0);
        }
        return top;
    }

    private bubbleUp(i: number): void {
        while (i > 0) {
            const parent = (i - 1) >> 1;
            if (this.items[parent].dist <= this.items[i].dist) break;
            [this.items[parent], this.items[i]] = [this.items[i], this.items[parent]];
            i = parent;
        }
    }

    private bubbleDown(i: number): void {
        const n = this.items.length;
        while (true) {
            let smallest = i;
            const left = 2 * i + 1;
            const right = 2 * i + 2;
            if (left < n && this.items[left].dist < this.items[smallest].dist) smallest = left;
            if (right < n && this.items[right].dist < this.items[smallest].dist) smallest = right;
            if (smallest === i) break;
            [this.items[smallest], this.items[i]] = [this.items[i], this.items[smallest]];
            i = smallest;
        }
    }
}

// ===== 主类 =====

export class RoadRegistry {
    private static instance: RoadRegistry;

    // 图结构
    private nodes: Map<string, GraphNode> = new Map();
    private edges: Map<string, GraphEdge> = new Map();
    private adjacencyList: Map<string, GraphEdge[]> = new Map(); // nodeId -> edges[]

    // 兼容层: 旧版回调
    private updateCallbacks: (() => void)[] = [];

    private cityAreaMap: Map<string, string> = new Map();

    // [RENDERER SUPPORT] Hex Cache
    private customRoadHexes: Set<string> = new Set();
    private cachedVectorHexes: Set<string> = new Set();
    // [METADATA SUPPORT] Metadata cache for rasterized roads
    private vectorHexMetadata: Map<string, { startYear?: number; endYear?: number }> = new Map();

    private constructor() {
        // 不再在构造函数中加载旧的 hex 数据
    }

    public static getInstance(): RoadRegistry {
        if (!RoadRegistry.instance) {
            RoadRegistry.instance = new RoadRegistry();
        }
        return RoadRegistry.instance;
    }

    // ===== 初始化 =====

    public initialize(cities: any[]): void {
        gameLog('startup', '🛤️ [RoadRegistry] Initializing Vector Road Graph...');

        // 1. 注册所有城市为图节点
        cities.forEach(city => {
            this.addNode({
                id: city.id,
                lat: city.lat,
                lng: city.lng,
                type: 'city'
            });
        });

        // 1b. 🔴 [2026-09-24 主人定「要给战场连路」] 战场也注册成图节点（type 'junction'），
        //     道路的 startConnection / endConnection 写 `bf_*` 就能接到战场上。
        //     只认 type === 'city' 的地方（吸附最近城 findNearestCityId、入路候选 getNearestCityPositions）
        //     一律跳过它 → AI 选目标、军团吸附都碰不到战场；没有路连到的战场节点就是孤立点，无任何作用。
        //     🔴 [2026-09-25] 离据点 ≤ BATTLEFIELD_MERGE_KM 的战场「归为一点」：不建节点，记别名 → 那座城。
        for (const bf of BATTLEFIELDS) {
            const merged = battlefieldMergedCityId(bf.id);
            if (merged) { this.nodeAlias.set(bf.id, merged); continue; }
            if (!this.nodes.has(bf.id)) this.addNode({ id: bf.id, lat: bf.lat, lng: bf.lng, type: 'junction' });
        }

        // 1c. 道路交叉点（`jn_*`，陆路编辑器「✚ 交叉点」添加）：同样是 type 'junction'，只作路口
        for (const jn of ROAD_JUNCTIONS) {
            if (!this.nodes.has(jn.id)) this.addNode({ id: jn.id, lat: jn.lat, lng: jn.lng, type: 'junction' });
        }

        // 2. 加载矢量道路为图边
        this.loadVectorRoads();
        this.loadSeaRoutes();

        // 3. 构建旧版兼容缓存
        this.buildCityAreaCache(cities);

        gameLog('startup', `🛤️ [RoadRegistry] Graph built: ${this.nodes.size} nodes, ${this.edges.size} edges`);
    }

    public isInitialized(): boolean {
        return this.nodes.size > 0;
    }

    // ===== 图操作 =====

    /** 路网别名：归为一点的战场 id → 它所归的据点 id（见 Battlefields.battlefieldMergedCityId） */
    private nodeAlias = new Map<string, string>();

    /** 端点 id 在路网里实际对应的节点（归为一点的战场 → 那座城；其余原样） */
    public resolveNodeId(id: string): string {
        return this.nodeAlias.get(id) ?? id;
    }

    private addNode(node: GraphNode): void {
        this.cityGrid = null;
        this.nodes.set(node.id, node);
        if (!this.adjacencyList.has(node.id)) {
            this.adjacencyList.set(node.id, []);
        }
    }

    private addEdge(edge: GraphEdge): void {
        this.cityGrid = null;
        this.edges.set(edge.id, edge);

        // 双向边 (道路是双向的)
        if (!this.adjacencyList.has(edge.from)) {
            this.adjacencyList.set(edge.from, []);
        }
        if (!this.adjacencyList.has(edge.to)) {
            this.adjacencyList.set(edge.to, []);
        }
        this.adjacencyList.get(edge.from)!.push(edge);

        // 反向边
        const reverseEdge: GraphEdge = {
            ...edge,
            id: edge.id + '_rev',
            from: edge.to,
            to: edge.from,
            coordinates: [...edge.coordinates].reverse()
        };
        this.adjacencyList.get(edge.to)!.push(reverseEdge);
    }

    // ===== 加载矢量道路 =====

    /**
     * 把海路一并建进寻路图。
     *
     * 🔴 [2026-08-26 主人「你添加的航海线，和陆地的道路一样吗，能走军团吗」]
     *    改前：**不能**。`SEA_ROUTE_DATA` 只被两个编辑器读，寻路图只建 `VECTOR_ROAD_DATA`；
     *    而 `LegionRoadMarch` 找不到路径时直接 `return false`（军团根本不出发，不会走直线）。
     *    所以美洲与旧大陆之间军团永远过不去，画的航线对行军零作用。
     *
     *    海路 feature 与陆路**结构完全相同**（id / startConnection / endConnection / coordinates），
     *    直接 addEdge 即可。军团踩到海面后由 `Army.updateTerrainSpeed` 自动登船
     *    （换三船阵贴图 + SEA_SPEED_MULTIPLIER 统一海速），这套本来就有，不用另写。
     *
     *    ⚠️ 海路**不做 smoothRoad**：陆路平滑是为了消折角，而海路的每个顶点都取自
     *    sea_routes_combined 网格（航运实测航线），平滑会把顶点推离航道、甚至推上岸。
     */
    private loadSeaRoutes(): void {
        let added = 0;
        for (const feature of SEA_ROUTE_DATA.features) {
            if (!feature?.properties || !feature.geometry) continue;
            const props = feature.properties;
            const coords = feature.geometry.coordinates as [number, number][];
            if (!props.id || !props.startConnection || !props.endConnection || coords.length < 2) continue;

            // 端点吸附到城池坐标，与陆路同规矩
            const fromNode = this.nodes.get(props.startConnection);
            const toNode = this.nodes.get(props.endConnection);
            if (!fromNode || !toNode) {
                console.warn(`⚠️ [RoadRegistry] 海路 "${props.name}" 端点不是已知据点，跳过`);
                continue;
            }
            const path = unwrapLongitudePath(coords.map((c) => [c[0], c[1]] as [number, number]));
            path[0] = [fromNode.lng, fromNode.lat];
            // 🔴 [2026-10-13] 终点也要展开到前一点同侧：跨 180° 经线的海路（关岛→阿卡普尔科）展开后终点在 ~260°，
            //    直接写回城池的 -99.92° 会多出一段横跨 358° 的线 —— 军团走这条海路就绕地球一圈。
            path[path.length - 1] = [unwrapLongitudeNear(toNode.lng, path[path.length - 2][0]), toNode.lat];

            const seaLengthKm = this.calculatePathLength(path);
            this.addEdge({
                id: props.id,
                from: props.startConnection,
                to: props.endConnection,
                weight: seaLengthKm,   // 海路不吃陆地地形代价
                lengthKm: seaLengthKm,
                coordinates: path,
                roadFeature: feature as unknown as VectorRoadFeature,
                isSea: true,   // 军团走这条边 = 海军形态（见 GraphEdge.isSea）
            });
            added++;
        }
        gameLog('startup', `[RoadRegistry] 海路入图 ${added} 条（军团可跨海行军，踩海面自动登船）`);
    }

    private loadVectorRoads(): void {
        // [FIX] 启动时自动清理冗余重复路线（保留同起终点中最新的一条）
        const uniqueFeatures = new Map<string, any>();
        const validFeatures: any[] = [];
        
        for (const feature of VECTOR_ROAD_DATA.features) {
            if (!feature || !feature.properties || !feature.geometry) continue;
            const props = feature.properties;
            
            if (props.startConnection && props.endConnection) {
                // 统一键名格式，保证 start-end 和 end-start 相同
                const key = props.startConnection < props.endConnection 
                    ? `${props.startConnection}-${props.endConnection}`
                    : `${props.endConnection}-${props.startConnection}`;
                uniqueFeatures.set(key, feature);
            } else {
                validFeatures.push(feature); // 保留没有明确起终点的旧线
            }
        }

        // 用去重后的数据替换掉原始内存中的 features
        VECTOR_ROAD_DATA.features.length = 0;
        VECTOR_ROAD_DATA.features.push(...uniqueFeatures.values(), ...validFeatures);

        for (const feature of VECTOR_ROAD_DATA.features) {
            if (!feature || !feature.properties || !feature.geometry) continue;

            const props = feature.properties;
            const coords = feature.geometry.coordinates as [number, number][];

            if (!props.id) {
                console.warn(`⚠️ [RoadRegistry] Road "${props.name}" has no ID, skipping.`);
                continue;
            }

            // 确定起点和终点节点（归为一点的战场 → 换成它所归的那座城）
            let fromId = props.startConnection ? this.resolveNodeId(props.startConnection) : props.startConnection;
            let toId = props.endConnection ? this.resolveNodeId(props.endConnection) : props.endConnection;

            // 如果没有明确指定连接，尝试自动吸附到最近城市
            if (!fromId) {
                fromId = this.findNearestCityId(coords[0][1], coords[0][0], 0.15);
            }
            if (!toId) {
                toId = this.findNearestCityId(
                    coords[coords.length - 1][1],
                    coords[coords.length - 1][0],
                    0.15
                );
            }

            if (!fromId || !toId) {
                console.warn(`⚠️ [RoadRegistry] Road "${props.name}" has no valid endpoints, skipping.`);
                continue;
            }
            if (fromId === toId) continue;   // 战场与它所归的城之间的路（归并后首尾同点），不成边

            // 吸附: 强制端点坐标与城市坐标一致
            const fromNode = this.nodes.get(fromId);
            const toNode = this.nodes.get(toId);
            if (fromNode) {
                coords[0] = [fromNode.lng, fromNode.lat];
            }
            if (toNode) {
                coords[coords.length - 1] = [toNode.lng, toNode.lat];
            }

            // 含海路段的路（编辑器「水陆联运」出来的）不平滑：理由同 loadSeaRoutes —
            // 海上顶点取自航线网，平滑会把它推离航道甚至推上岸。
            const unwrapped = unwrapLongitudePath(coords);
            const smoothedCoords = (props as { hasSeaLeg?: boolean }).hasSeaLeg ? unwrapped : smoothRoad(unwrapped, 3);
            const lengthKm = this.calculatePathLength(smoothedCoords);
            // 地形通行代价：平原绿洲 1.0，高原与高山隘道最高约 2.5（见 RoadTerrainCost.ts 头注）
            const terrainCost = ROAD_TERRAIN_COST[props.id] ?? 1;

            this.addEdge({
                id: props.id,
                from: fromId,
                to: toId,
                weight: lengthKm * terrainCost,
                lengthKm,
                coordinates: smoothedCoords,
                roadFeature: feature
            });

            // [PERF] 启动时不打 per-road 日志（230 条 console.log 会让 DevTools 开着时卡数秒）
            // 如需调试单条道路，请在浏览器控制台直接查询 roadRegistry。
        }

        // [PERF] 道路光栅化（视觉，仅 RoadLayer 用，非寻路必需）推迟到首屏后执行，
        // 避免阻塞首屏。由 GameApp 在首屏渲染后调 rasterizeRoadsDeferred()。
    }

    // ===== 寻路 (Dijkstra) =====

    /** 单源最短路缓存：按起点 LRU 多条；多军团不同起点不再互相冲掉、反复重算 Dijkstra */
    // [2026-08-05] 寻路缓存扩容：游戏军团上限为 30 支，每支选目标时需要从脚下城和锚点城两个不同起点分别计算，
    // 因此需要至少 60 条缓存容量才能避免在同一帧内缓存打满并相互挤占。
    // 这是一种用内存换 CPU 的设计（每条缓存约 922 城的距离表 + 前驱表），对于推演速度至关重要。
    private static readonly DIJKSTRA_CACHE_MAX = 60;
    private dijkstraCache: Map<string, {
        distances: Map<string, number>;
        prev: Map<string, { nodeId: string; edge: GraphEdge }>;
    }> = new Map();

    /**
     * 每条边的「LatLng 坐标数组 + 包围盒」缓存（key = edge.id）。
     *
     * 🔴 [2026-08-31 修战略卡顿·实测根因] `findNearestRoadEntry` 原来对**每条边**都现算
     *    `edge.coordinates.map(([lng, lat]) => ({ lat, lng }))`。实测本图 **1491 条边 /
     *    323801 个坐标**，也就是**每调用一次就 new 出 32.3 万个对象**，单次 **31.7ms**，
     *    而且全是马上就扔的垃圾（顺带把 GC 压力也喂大了）。
     *    边的几何只有 rebuildGraph 时才变，完全可以缓存。
     */
    private edgeGeomCache: Map<string, {
        coords: { lat: number; lng: number }[];
        minLat: number; maxLat: number; minLng: number; maxLng: number;
    }> = new Map();

    private clearDistanceCache(): void {
        this.dijkstraCache.clear();
        // 边几何随图一起作废（rebuildGraph 会调到这里）
        this.edgeGeomCache.clear();
    }

    /** 取某条边的坐标数组 + 包围盒（惰性构建，图不变期间只算一次）。 */
    private edgeGeom(edge: GraphEdge): {
        coords: { lat: number; lng: number }[];
        minLat: number; maxLat: number; minLng: number; maxLng: number;
    } | null {
        const hit = this.edgeGeomCache.get(edge.id);
        if (hit) return hit;
        if (edge.coordinates.length === 0) return null;
        const isSea = !!edge.isSea;
        const coords = edge.coordinates.map(([lng, lat]) => ({ lat, lng, sea: isSea }));
        let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
        for (const c of coords) {
            if (c.lat < minLat) minLat = c.lat;
            if (c.lat > maxLat) maxLat = c.lat;
            if (c.lng < minLng) minLng = c.lng;
            if (c.lng > maxLng) maxLng = c.lng;
        }
        const entry = { coords, minLat, maxLat, minLng, maxLng };
        this.edgeGeomCache.set(edge.id, entry);
        return entry;
    }

    /**
     * 点到包围盒的最短距离（度）。盒内为 0。
     * 用作 findNearestRoadEntry 的剪枝下界：盒距已经比当前最优还远，这条边不可能更近。
     */
    private static bboxDist(
        pos: { lat: number; lng: number },
        b: { minLat: number; maxLat: number; minLng: number; maxLng: number },
    ): number {
        const dLat = pos.lat < b.minLat ? b.minLat - pos.lat : (pos.lat > b.maxLat ? pos.lat - b.maxLat : 0);
        // 🔴 [2026-10-13] 跨 180° 经线的海路坐标已展开（关岛⇄阿卡普尔科 144°~260°），军团坐标在 [-180,180)：
        //    经度要连同 ±360° 的副本一起比，取最近 —— 否则太平洋东半边（-150°）的船被判成离这条航线 300 多度。
        let dLng = Infinity;
        for (const lng of [pos.lng - 360, pos.lng, pos.lng + 360]) {
            const d = lng < b.minLng ? b.minLng - lng : (lng > b.maxLng ? lng - b.maxLng : 0);
            if (d < dLng) dLng = d;
        }
        return Math.sqrt(dLat * dLat + dLng * dLng);
    }

    /** 取单源 Dijkstra 结果：命中 LRU 缓存则复用，否则计算并入缓存（路网不变期间结果确定） */
    private getDijkstraFrom(startNodeId: string): {
        distances: Map<string, number>;
        prev: Map<string, { nodeId: string; edge: GraphEdge }>;
    } | null {
        const hit = this.dijkstraCache.get(startNodeId);
        if (hit) {
            // LRU：命中后移到末尾标记为最近使用
            this.dijkstraCache.delete(startNodeId);
            this.dijkstraCache.set(startNodeId, hit);
            return hit;
        }
        const result = this.runDijkstra(startNodeId);
        if (!result) return null;
        const entry = { distances: result.dist, prev: result.prev };
        this.dijkstraCache.set(startNodeId, entry);
        if (this.dijkstraCache.size > RoadRegistry.DIJKSTRA_CACHE_MAX) {
            const oldest = this.dijkstraCache.keys().next().value;
            if (oldest !== undefined) this.dijkstraCache.delete(oldest);
        }
        return entry;
    }

    /**
     * 单源 Dijkstra：从 startNodeId 出发计算道路距离 (km)。
     * @param stopAtNodeId 若指定，到达该节点后提前结束（点对点寻路用）
     */
    private runDijkstra(
        startNodeId: string,
        stopAtNodeId?: string
    ): { dist: Map<string, number>; prev: Map<string, { nodeId: string; edge: GraphEdge }> } | null {
        if (!this.adjacencyList.has(startNodeId)) {
            return null;
        }

        const dist = new Map<string, number>();
        const prev = new Map<string, { nodeId: string; edge: GraphEdge }>();
        const visited = new Set<string>();
        const pq = new DijkstraMinHeap();

        dist.set(startNodeId, 0);
        pq.push({ nodeId: startNodeId, dist: 0 });

        while (pq.size > 0) {
            const entry = pq.pop()!;
            const current = entry.nodeId;

            if (visited.has(current)) continue;
            visited.add(current);

            if (stopAtNodeId && current === stopAtNodeId) break;

            const edges = this.adjacencyList.get(current) || [];
            for (const edge of edges) {
                if (visited.has(edge.to)) continue;

                const newDist = (dist.get(current) ?? Infinity) + edge.weight;
                if (newDist < (dist.get(edge.to) ?? Infinity)) {
                    dist.set(edge.to, newDist);
                    prev.set(edge.to, { nodeId: current, edge });
                    pq.push({ nodeId: edge.to, dist: newDist });
                }
            }
        }

        return { dist, prev };
    }

    private buildPathResult(
        startNodeId: string,
        endNodeId: string,
        dist: Map<string, number>,
        prev: Map<string, { nodeId: string; edge: GraphEdge }>
    ): PathResult | null {
        if (!prev.has(endNodeId) && startNodeId !== endNodeId) {
            return null;
        }

        const nodes: string[] = [];
        const edges: GraphEdge[] = [];
        let current = endNodeId;

        while (prev.has(current)) {
            nodes.unshift(current);
            const { nodeId: prevNode, edge } = prev.get(current)!;
            edges.unshift(edge);
            current = prevNode;
        }
        nodes.unshift(startNodeId);

        const coordinates: [number, number][] = [];
        const seaFlags: boolean[] = [];
        for (let i = 0; i < edges.length; i++) {
            const edgeCoords = edges[i].coordinates;
            const isSea = !!edges[i].isSea;
            const startIdx = i === 0 ? 0 : 1;
            for (let j = startIdx; j < edgeCoords.length; j++) {
                const [rawLng, lat] = edgeCoords[j];
                const lng = coordinates.length > 0 ? unwrapLongitudeNear(rawLng, coordinates[coordinates.length - 1][0]) : rawLng;
                coordinates.push([lng, lat]);
                seaFlags.push(isSea);   // 点归它所在的那条边（形态判定用，见 GraphEdge.isSea）
            }
        }

        return {
            nodes,
            edges,
            // 真实里程：Dijkstra 的 dist 是**代价**（含地形加权），不能直接当公里用
            totalDistance: edges.reduce((sum, e) => sum + e.lengthKm, 0),
            coordinates,
            seaFlags,
        };
    }

    /**
     * 从起点到所有可达节点的**通行代价**（量纲是 km，但高原/山路会被放大，见 GraphEdge.weight）。
     * 供 AI 目标评估等批量查询；同一起点在同帧内复用缓存。
     * 对 AI 来说这正是想要的：翻 4000m 高原才够得着的目标，本来就该判得比同里程的平原目标更远。
     */
    public getRoadDistancesKmFrom(startCityId: string): ReadonlyMap<string, number> {
        return this.getDijkstraFrom(startCityId)?.distances ?? new Map();
    }

    /**
     * 在图上寻找两个节点之间的最短路径
     */
    public findPath(startNodeId: string, endNodeId: string): PathResult | null {
        if (!this.adjacencyList.has(startNodeId)) {
            console.warn(`⚠️ [RoadRegistry] Start node not found: ${startNodeId}`);
            return null;
        }
        if (!this.adjacencyList.has(endNodeId)) {
            console.warn(`⚠️ [RoadRegistry] End node not found: ${endNodeId}`);
            return null;
        }

        const cached = this.getDijkstraFrom(startNodeId);
        if (!cached) return null;
        return this.buildPathResult(startNodeId, endNodeId, cached.distances, cached.prev);
    }

    /** 有海路相连的城（港口）。玩家「航行 / 环球」模式选目的地用。 */
    public getSeaPortIds(): string[] {
        const out: string[] = [];
        for (const [id, list] of this.adjacencyList) {
            if (this.nodes.get(id)?.type === 'city' && list.some((e) => e.isSea)) out.push(id);
        }
        return out;
    }

    /** 主海路网的港口：只取海路连通的最大一片（里海这类孤立湖区的港口排除在外）。 */
    public getMainSeaPortIds(): string[] {
        const ports = this.getSeaPortIds();
        const seen = new Set<string>();
        let best: string[] = [];
        for (const start of ports) {
            if (seen.has(start)) continue;
            const comp: string[] = [];
            const stack = [start];
            seen.add(start);
            while (stack.length > 0) {
                const cur = stack.pop()!;
                if (this.nodes.get(cur)?.type === 'city') comp.push(cur);
                for (const e of this.adjacencyList.get(cur) || []) {
                    if (!e.isSea || seen.has(e.to)) continue;
                    seen.add(e.to);
                    stack.push(e.to);
                }
            }
            if (comp.length > best.length) best = comp;
        }
        return best;
    }

    /**
     * 只走陆路边的最短路（环球模式：绝对优先陆路，不上船）。不通返回 null。
     * 🔴 [2026-11-05 主人令「环球模式优先陆路」] 最短路会为了省权重而改走海路（例：大阪→姬路走海 96km，陆路 127km），
     *    环球的陆路段必须用本方法；海峡、大洋才允许走 findSeaOnlyPath。
     */
    public findLandOnlyPath(startNodeId: string, endNodeId: string): PathResult | null {
        if (!this.adjacencyList.has(startNodeId) || !this.adjacencyList.has(endNodeId)) return null;
        const dist = new Map<string, number>([[startNodeId, 0]]);
        const prev = new Map<string, { nodeId: string; edge: GraphEdge }>();
        const visited = new Set<string>();
        const pq = new DijkstraMinHeap();
        pq.push({ nodeId: startNodeId, dist: 0 });
        while (pq.size > 0) {
            const { nodeId: cur } = pq.pop()!;
            if (visited.has(cur)) continue;
            visited.add(cur);
            if (cur === endNodeId) break;
            for (const edge of this.adjacencyList.get(cur) || []) {
                if (edge.isSea || visited.has(edge.to)) continue;
                const nd = (dist.get(cur) ?? Infinity) + edge.weight;
                if (nd < (dist.get(edge.to) ?? Infinity)) {
                    dist.set(edge.to, nd);
                    prev.set(edge.to, { nodeId: cur, edge });
                    pq.push({ nodeId: edge.to, dist: nd });
                }
            }
        }
        if (!dist.has(endNodeId)) return null;
        return this.buildPathResult(startNodeId, endNodeId, dist, prev);
    }

    /** 只走海路边的最短路（航行模式：不上陆地）。起终点须是港口，不通返回 null。 */
    public findSeaOnlyPath(startNodeId: string, endNodeId: string): PathResult | null {
        if (!this.adjacencyList.has(startNodeId) || !this.adjacencyList.has(endNodeId)) return null;
        const dist = new Map<string, number>([[startNodeId, 0]]);
        const prev = new Map<string, { nodeId: string; edge: GraphEdge }>();
        const visited = new Set<string>();
        const pq = new DijkstraMinHeap();
        pq.push({ nodeId: startNodeId, dist: 0 });
        while (pq.size > 0) {
            const { nodeId: cur } = pq.pop()!;
            if (visited.has(cur)) continue;
            visited.add(cur);
            if (cur === endNodeId) break;
            for (const edge of this.adjacencyList.get(cur) || []) {
                if (!edge.isSea || visited.has(edge.to)) continue;
                const nd = (dist.get(cur) ?? Infinity) + edge.weight;
                if (nd < (dist.get(edge.to) ?? Infinity)) {
                    dist.set(edge.to, nd);
                    prev.set(edge.to, { nodeId: cur, edge });
                    pq.push({ nodeId: edge.to, dist: nd });
                }
            }
        }
        return this.buildPathResult(startNodeId, endNodeId, dist, prev);
    }

    /**
     * 两个节点之间**直接连着的那条路**（剧本行军专用）。
     * 最短路会为了省几公里绕开主人新画的直连路（例：兹拉卡塔—比斯塔姆 176 公里 < 经达姆甘 158 公里，寻路永远不走它）；
     * 剧本的相邻路标若本来就有直连的路，就该走这条路。没有直连返回 null，乱斗与 AI 行军不使用本方法。
     */
    public findDirectEdgePath(startNodeId: string, endNodeId: string, wantSea?: boolean): PathResult | null {
        let best: GraphEdge | null = null;
        for (const e of this.edges.values()) {
            if (!((e.from === startNodeId && e.to === endNodeId) || (e.from === endNodeId && e.to === startNodeId))) continue;
            if (wantSea !== undefined && !!e.isSea !== wantSea) continue;
            if (!best || e.lengthKm < best.lengthKm) best = e;
        }
        if (!best) return null;
        const forward = best.from === startNodeId;
        const coords = forward ? best.coordinates : [...best.coordinates].reverse();
        return {
            nodes: [startNodeId, endNodeId],
            edges: [best],
            totalDistance: best.lengthKm,
            coordinates: coords,
            seaFlags: coords.map(() => !!best!.isSea),
        };
    }

    /**
     * 将路径坐标转为 {lat, lng}[] 格式 (Leaflet 兼容)
     */
    public pathToLatLngs(path: PathResult): { lat: number; lng: number; sea?: boolean }[] {
        return path.coordinates.map(([lng, lat], i) => ({ lat, lng, sea: path.seaFlags[i] }));
    }

    // ===== 旧版兼容接口 =====

    /**
     * 在矢量图上寻路，返回 {lat, lng}[]。
     *
     * 注意：当前仍被「历史事件野战」(MultiLegionFieldBattle) 用于赶赴战场，并非死代码。
     * 与沙盒 AI 主行军链 (getFullPathToCity) 不同：本接口用 1.0° 内最近城作起终点，
     * 且在两端各额外插入「当前位置→起点城」「终点城→目标点」的直线段。
     * 沙盒 AI 行军请用 getFullPathToCity（会就近贴最近道路点，离路斜线最短）。
     */
    public findPathOnRoad(
        startPos: { lat: number; lng: number },
        endPos: { lat: number; lng: number }
    ): { lat: number; lng: number }[] | null {
        const startId = this.findNearestCityId(startPos.lat, startPos.lng, 1.0);
        const endId = this.findNearestCityId(endPos.lat, endPos.lng, 1.0);

        if (!startId || !endId) {
            console.warn('⚠️ [RoadRegistry] No nearby city for path endpoints');
            return null;
        }

        const path = this.findPath(startId, endId);
        if (!path) {
            console.warn(`⚠️ [RoadRegistry] No path from ${startId} to ${endId}`);
            return null;
        }

        const latLngs = this.pathToLatLngs(path);

        const finalPath: { lat: number; lng: number }[] = [];
        finalPath.push(startPos);

        const startNode = this.nodes.get(startId);
        if (startNode) {
            finalPath.push({ lat: startNode.lat, lng: startNode.lng });
        }

        finalPath.push(...latLngs);

        const endNode = this.nodes.get(endId);
        if (endNode) {
            finalPath.push({ lat: endNode.lat, lng: endNode.lng });
        }

        finalPath.push(endPos);

        const deduped: { lat: number; lng: number }[] = [];
        for (const p of finalPath) {
            if (deduped.length === 0) {
                deduped.push(p);
            } else {
                const last = deduped[deduped.length - 1];
                if (Math.abs(last.lat - p.lat) > 0.0001 || Math.abs(last.lng - p.lng) > 0.0001) {
                    deduped.push(p);
                }
            }
        }

        return deduped.length >= 2 ? deduped : null;
    }

    /**
     * 获取到城市的完整路径（贴路行军）。
     *
     * 默认从最近的「已接入路网的城市」跑 Dijkstra，并把当前位置接到该城-城折线上。
     * 但当军队离这条折线较远（离路首段 > JOIN_EPS，多见于野战后落在野外）时，
     * 改为投影到**整个路网几何最近的道路点**进入，把"离路斜线"压到几何最短，
     * 然后全程沿道路行军。两种方案取离路首段更短者。
     */
    public getFullPathToCity(
        startPos: { lat: number; lng: number },
        targetCityId: string,
        sourceCityId?: string
    ): { lat: number; lng: number }[] {
        const __t0 = import.meta.env?.DEV ? performance.now() : 0;
        const r = this.getFullPathToCityInner(startPos, targetCityId, sourceCityId);
        if (import.meta.env?.DEV) {
            // [2026-09-03 查「偏远地区/海上行军一顿一顿」] 记重算路径的**频率**。
            //   主人报的现象是「四周没有据点反而顿」，与「东西多所以慢」正好相反，
            //   所以怀疑点在这里：buildCityAnchoredPath 需要 0.5° 内有城（findNearestCityId），
            //   偏远/海上找不到 → 每次都掉进 buildPathViaNearestRoad 的全网扫描分支。
            //   若 calls/秒 很高，说明是在**每帧重算**，那才是顿的根源。
            perfDoctor.note('RoadRegistry.getFullPathToCity(重算路径)',
                performance.now() - __t0, 'src/roads/RoadRegistry.ts:getFullPathToCity');
        }
        return r;
    }

    private getFullPathToCityInner(
        startPos: { lat: number; lng: number },
        targetCityId: string,
        sourceCityId?: string
    ): { lat: number; lng: number }[] {
        const start = { lat: startPos.lat, lng: startPos.lng };

        const { route: cityRoute, offRoadDist: cityLeg } = this.buildCityAnchoredPath(
            start,
            targetCityId,
            sourceCityId
        );

        // 已经贴在道路上（含正常沿路行军）：直接返回，避免每次都全网扫描
        if (cityRoute.length >= 2 && cityLeg <= GameConfig.ROAD.JOIN_EPS) {
            return cityRoute;
        }

        // 离路较远：尝试投影到全网最近道路点进入，取离路首段更短的方案
        const net = this.buildPathViaNearestRoad(start, targetCityId);
        if (net && net.route.length >= 2) {
            if (cityRoute.length < 2 || net.offRoadDist + 1e-4 < cityLeg) {
                return net.route;
            }
        }

        return cityRoute;
    }

    /** 从最近接入路网的城市跑 Dijkstra，再把当前位置接到该折线上，并返回接入前的真实脱路距离 */
    private buildCityAnchoredPath(
        startPos: { lat: number; lng: number },
        targetCityId: string,
        sourceCityId?: string
    ): { route: { lat: number; lng: number }[]; offRoadDist: number } {
        const startId =
            sourceCityId ||
            this.findNearestCityId(startPos.lat, startPos.lng, 0.5) ||
            this.findNearestCityId(startPos.lat, startPos.lng, 5.0);
        if (!startId) return { route: [], offRoadDist: Infinity };

        const path = this.findPath(startId, targetCityId);
        if (!path) return { route: [], offRoadDist: Infinity };

        const latLngs = this.pathToLatLngs(path);
        if (latLngs.length === 0) return { route: [], offRoadDist: Infinity };

        const d0 = getEuclideanDistance(startPos, latLngs[0]);
        const offRoadDist =
            d0 <= GameConfig.ROAD.JOIN_EPS
                ? d0
                : (nearestPointOnPolyline(startPos, latLngs)?.distance ?? d0);

        const route = joinStartToRoadPolyline(
            { lat: startPos.lat, lng: startPos.lng },
            latLngs,
            GameConfig.ROAD.JOIN_EPS
        );
        return { route, offRoadDist };
    }

    /**
     * 投影到整个路网几何最近的道路点（任意一条边上的最近投影点）。
     * 仅在离路较远的冷路径调用，遍历全部边一次。
     */
    private findNearestRoadEntry(
        pos: { lat: number; lng: number },
        maxDistDeg: number
    ): {
        fromNodeId: string;
        toNodeId: string;
        coords: { lat: number; lng: number; sea?: boolean }[];
        projPoint: { lat: number; lng: number; sea?: boolean };
        segmentIndex: number;
        distance: number;
    } | null {
        let best: {
            fromNodeId: string;
            toNodeId: string;
            coords: { lat: number; lng: number; sea?: boolean }[];
            projPoint: { lat: number; lng: number; sea?: boolean };
            segmentIndex: number;
            distance: number;
        } | null = null;

        // [2026-08-31] PerfDoctor 采样：记录本次真正逐点扫描了多少坐标。
        //   这个数字就是 2026-08-31 抓到根因的关键 —— 修之前是 323801（全量），修之后剪枝到几千。
        const __t0 = performance.now();
        let __scanned = 0;
        for (const edge of this.edges.values()) {
            const geom = this.edgeGeom(edge);
            if (!geom) continue;
            // 🔴 包围盒剪枝：盒距已经不小于当前最优（或超出 maxDistDeg）→ 这条边不可能更近，
            //    连 nearestPointOnPolyline 都不用跑。实测把逐点扫描从 32.3 万个坐标降到几千。
            const lower = RoadRegistry.bboxDist(pos, geom);
            if (lower > maxDistDeg) continue;
            if (best !== null && lower >= best.distance) continue;
            const coords = geom.coords;
            __scanned += coords.length;
            const np = nearestPointOnPolyline(pos, coords);
            if (!np) continue;
            if (best === null || np.distance < best.distance) {
                best = {
                    fromNodeId: edge.from,
                    toNodeId: edge.to,
                    coords,
                    // 投影点是新造的点，得继承所在边的海路标记，否则「归队那一段」丢形态
                    projPoint: { ...np.point, sea: !!edge.isSea },
                    segmentIndex: np.segmentIndex,
                    distance: np.distance,
                };
            }
        }

        if (import.meta.env?.DEV) {
            perfDoctor.note('RoadRegistry.findNearestRoadEntry', performance.now() - __t0,
                'src/roads/RoadRegistry.ts:findNearestRoadEntry', __scanned);
        }
        if (!best || best.distance > maxDistDeg) return null;
        return best;
    }

    /**
     * 从全网最近道路点进入，经较近的一端节点 Dijkstra 到目标城，
     * 拼成「当前位置 → 投影点(短直线归队) → 沿道路 → 目标」的折线。
     */
    private buildPathViaNearestRoad(
        startPos: { lat: number; lng: number },
        targetCityId: string
    ): { route: { lat: number; lng: number }[]; offRoadDist: number } | null {
        const entry = this.findNearestRoadEntry(startPos, 2.0);
        if (!entry) return null;

        const { coords, segmentIndex, projPoint, fromNodeId, toNodeId } = entry;

        // 朝 to 端：投影点 → coords[seg+1 .. 末尾(=to 节点)]
        const forwardPartial = [projPoint, ...coords.slice(segmentIndex + 1)];
        // 朝 from 端：投影点 → coords[seg .. 起点(=from 节点)]（反向）
        const backwardPartial = [projPoint, ...coords.slice(0, segmentIndex + 1).reverse()];

        const viaTo = this.composeRouteFromNode(toNodeId, targetCityId, forwardPartial);
        const viaFrom = this.composeRouteFromNode(fromNodeId, targetCityId, backwardPartial);

        let chosen: { lat: number; lng: number }[] | null = null;
        if (viaTo && viaFrom) {
            chosen = this.polylineLengthDeg(viaTo) <= this.polylineLengthDeg(viaFrom) ? viaTo : viaFrom;
        } else {
            chosen = viaTo ?? viaFrom;
        }
        if (!chosen || chosen.length === 0) return null;

        return {
            route: this.dedupeRoute([startPos, ...chosen]),
            offRoadDist: entry.distance,
        };
    }

    /** 拼接「边上投影点→端节点」的局部段 + 该端节点到目标城的 Dijkstra 折线 */
    private composeRouteFromNode(
        nodeId: string,
        targetCityId: string,
        partialToNode: { lat: number; lng: number }[]
    ): { lat: number; lng: number }[] | null {
        const path = this.findPath(nodeId, targetCityId);
        if (!path) return null;
        const roadLatLngs = this.pathToLatLngs(path); // 首点 = nodeId 坐标
        // partialToNode 末点已是 nodeId 坐标，拼接时跳过 roadLatLngs[0] 防重复
        const merged = [...partialToNode];
        for (let i = 1; i < roadLatLngs.length; i++) {
            const pt = roadLatLngs[i];
            const prevLng = merged.length > 0 ? merged[merged.length - 1].lng : pt.lng;
            merged.push({ ...pt, lng: unwrapLongitudeNear(pt.lng, prevLng) });
        }
        return this.dedupeRoute(merged);
    }

    private polylineLengthDeg(route: { lat: number; lng: number }[]): number {
        let total = 0;
        for (let i = 1; i < route.length; i++) {
            total += getEuclideanDistance(route[i - 1], route[i]);
        }
        return total;
    }

    private dedupeRoute(route: { lat: number; lng: number }[]): { lat: number; lng: number }[] {
        const out: { lat: number; lng: number }[] = [];
        for (const p of route) {
            if (out.length === 0) {
                out.push(p);
                continue;
            }
            const last = out[out.length - 1];
            if (Math.abs(last.lat - p.lat) > 0.0001 || Math.abs(last.lng - p.lng) > 0.0001) {
                out.push(p);
            }
        }
        return out;
    }

    // ===== 城市连接查询 =====

    /**
     * 获取一个城市直接连接的所有城市ID
     */
    public getConnectedCities(cityId: string): string[] {
        const edges = this.adjacencyList.get(cityId) || [];
        const connected = new Set<string>();
        for (const edge of edges) {
            if (edge.to !== cityId) connected.add(edge.to);
        }
        return Array.from(connected);
    }

    /**
     * 判断坐标点 pos 是否落在与 cityId 直连的某条道路上（距离折线 ≤ maxDistDeg），
     * 若命中则返回该直连道路的对端据点 ID（neighborCityId）及点到折线距离。
     * 只遍历 cityId 的邻接边（通常 2~6 条），O(1) 开销。
     */
    public findConnectedRoadNeighborForPoint(
        cityId: string,
        pos: { lat: number; lng: number },
        maxDistDeg: number = 0.25
    ): { neighborCityId: string; distance: number } | null {
        const edges = this.adjacencyList.get(cityId);
        if (!edges || edges.length === 0) return null;
        let best: { neighborCityId: string; distance: number } | null = null;

        const checkEdge = (edge: GraphEdge, targetCityId: string) => {
            const geom = this.edgeGeom(edge);
            if (!geom) return;
            const lower = RoadRegistry.bboxDist(pos, geom);
            if (lower > maxDistDeg) return;
            if (best !== null && lower >= best.distance) return;
            const np = nearestPointOnPolyline(pos, geom.coords);
            if (!np || np.distance > maxDistDeg) return;
            if (best === null || np.distance < best.distance) {
                best = { neighborCityId: targetCityId, distance: np.distance };
            }
        };

        for (const edge of edges) {
            if (edge.to === cityId) continue;
            const toNode = this.nodes.get(edge.to);
            if (toNode?.type === 'city') {
                checkEdge(edge, edge.to);
            } else if (toNode?.type === 'junction') {
                const subEdges = this.adjacencyList.get(edge.to) || [];
                for (const sub of subEdges) {
                    if (sub.to === cityId) continue;
                    if (this.nodes.get(sub.to)?.type === 'city') {
                        checkEdge(edge, sub.to);
                        checkEdge(sub, sub.to);
                    }
                }
            }
        }
        return best;
    }

    /** 两城之间的道路距离 (km)；无连通路径时返回 null */
    public getRoadDistanceKm(startCityId: string, endCityId: string): number | null {
        if (!startCityId || !endCityId) return null;
        if (startCityId === endCityId) return 0;
        const km = this.getRoadDistancesKmFrom(startCityId).get(endCityId);
        return km !== undefined ? km : null;
    }

    /**
     * 寻找城市之间的路径 (返回城市ID序列)
     */
    public findCityPath(startId: string, endId: string): string[] | null {
        if (!this.adjacencyList.has(startId) || !this.adjacencyList.has(endId)) {
            return null;
        }

        const cached = this.getDijkstraFrom(startId);
        if (!cached) return null;
        if (startId === endId) return [startId];
        if (!cached.prev.has(endId)) return null;

        const nodes: string[] = [endId];
        let current = endId;
        while (current !== startId) {
            const predecessor = cached.prev.get(current);
            if (!predecessor) return null;
            current = predecessor.nodeId;
            nodes.push(current);
        }
        nodes.reverse();
        return nodes;
    }

    /**
     * 路上逐城排查：从 start 到 end 的城市链上，返回第一个非己方据点。
     * 仅与 army 同 factionId 的据点可穿过（含叛军 panshu / 敌方 / 他势力，一律须先打）。
     */
    public resolveFirstHostileCityOnPath(
        factionId: string,
        startCityId: string,
        endCityId: string,
        getFaction: (cityId: string) => string | undefined
    ): string {
        if (!startCityId || !endCityId) return endCityId;

        const nodePath = this.findCityPath(startCityId, endCityId);
        if (!nodePath || nodePath.length === 0) return endCityId;

        for (const cityId of nodePath) {
            // 出发城不算行军目标：军团正站在这里，路径为 0 点会被误判「无路」；
            // 站在敌城 ZOC 内的情况由 LegionManager 的 ZOC 检查就地触发攻城
            if (cityId === startCityId) continue;
            const cityFaction = getFaction(cityId);
            if (cityFaction === undefined) continue;
            if (cityFaction !== factionId) return cityId;
        }
        return endCityId;
    }

    /**
     * 从 start 出发一路不隔着别的敌城就能到的敌城。逐城结果与 resolveFirstHostileCityOnPath 相同，
     * 全图一次算完：每个节点「前面有没有敌城」只算一次，不必为每座城回溯整条路。
     */
    public getFrontierCityIds(startCityId: string, isHostile: (cityId: string) => boolean): Set<string> {
        const front = new Set<string>();
        const prev = this.adjacencyList.has(startCityId) ? this.getDijkstraFrom(startCityId)?.prev : undefined;
        if (!prev) return front;
        /** 走到这个节点（含它自己）为止，路上有没有敌城 */
        const met = new Map<string, boolean>([[startCityId, false]]);
        for (const id of prev.keys()) {
            const chain: string[] = [];
            let at: string | undefined = id;
            while (at !== undefined && !met.has(at)) {
                chain.push(at);
                at = prev.get(at)?.nodeId;
            }
            let seen = at === undefined ? true : met.get(at)!;
            for (let i = chain.length - 1; i >= 0; i--) {
                const hostile = isHostile(chain[i]);
                if (hostile && !seen) front.add(chain[i]);
                seen = seen || hostile;
                met.set(chain[i], seen);
            }
        }
        return front;
    }

    /** 查找距坐标最近、且已接入路网的城市节点 */
    public getNearestCityId(lat: number, lng: number, maxDistDeg: number = 0.5): string | undefined {
        return this.findNearestCityId(lat, lng, maxDistDeg);
    }

    /**
     * 路线上每个点各自最近的接路据点，口径与 getNearestCityId 完全一致（逐点结果相同）。
     * 🔴 [2026-11-03 修「战略地图上移动有点卡」] 环球每规划一段，要对路线上**每个点**找最近据点；
     *    逐点调 getNearestCityId = 点数 × 全部节点，无头 Profile 一次长帧里占 443ms。
     *    这里先扫一遍节点、按路线外包框（外扩 maxDistDeg）筛出候选并分格，再逐点只比邻格候选。
     *    距离公式不变，并列时按原遍历序取先者，所以选中的也是同一个
     *    （无头实测 300 条真实路线 / 180 万个点逐点 0 差异）。
     *    外包框跨日界线时退回逐点全扫。
     */
    public getNearestCityIdsAlongPath(
        points: ReadonlyArray<{ lat: number; lng: number }>, maxDistDeg: number,
    ): Array<string | undefined> {
        if (points.length === 0) return [];
        let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity, maxAbsLat = 0;
        for (const p of points) {
            if (p.lat < minLat) minLat = p.lat;
            if (p.lat > maxLat) maxLat = p.lat;
            if (p.lng < minLng) minLng = p.lng;
            if (p.lng > maxLng) maxLng = p.lng;
            if (Math.abs(p.lat) > maxAbsLat) maxAbsLat = Math.abs(p.lat);
        }
        const lngPad = maxDistDeg / Math.max(Math.cos(maxAbsLat * Math.PI / 180), 1e-6);
        if (maxLng - minLng > 180 || minLng - lngPad < -180 || maxLng + lngPad > 180) {
            return points.map((p) => this.findNearestCityId(p.lat, p.lng, maxDistDeg));
        }
        // 候选再按 maxDistDeg × lngPad 分格：够得着的据点一定在点所在格的 3×3 邻格里。
        // 记下原遍历序号，等距时取序号小的 = 与逐点全扫「先遇到的胜出」一致。
        const originLat = minLat - maxDistDeg, originLng = minLng - lngPad;
        const cellOf = (la: number, ln: number) =>
            `${Math.floor((la - originLat) / maxDistDeg)},${Math.floor((ln - originLng) / lngPad)}`;
        const grid = new Map<string, Array<{ id: string; node: GraphNode; order: number }>>();
        let order = 0;
        for (const [id, node] of this.nodes) {
            if (node.type !== 'city') continue;
            if (node.lat < minLat - maxDistDeg || node.lat > maxLat + maxDistDeg) continue;
            if (node.lng < minLng - lngPad || node.lng > maxLng + lngPad) continue;
            const edges = this.adjacencyList.get(id);
            if (!edges || edges.length === 0) continue;
            const key = cellOf(node.lat, node.lng);
            let cell = grid.get(key);
            if (!cell) { cell = []; grid.set(key, cell); }
            cell.push({ id, node, order: order++ });
        }
        return points.map(({ lat, lng }) => {
            let nearest: string | undefined;
            let minDist = Infinity;
            let minOrder = Infinity;
            const ci = Math.floor((lat - originLat) / maxDistDeg);
            const cj = Math.floor((lng - originLng) / lngPad);
            for (let di = -1; di <= 1; di++) {
                for (let dj = -1; dj <= 1; dj++) {
                    const cell = grid.get(`${ci + di},${cj + dj}`);
                    if (!cell) continue;
                    for (const c of cell) {
                        const dLat = c.node.lat - lat;
                        const dLng = shortestLongitudeDelta(lng, c.node.lng) * Math.cos(lat * Math.PI / 180);
                        const dist = Math.sqrt(dLat * dLat + dLng * dLng);
                        if (dist >= maxDistDeg) continue;
                        if (dist < minDist || (dist === minDist && c.order < minOrder)) {
                            minDist = dist;
                            minOrder = c.order;
                            nearest = c.id;
                        }
                    }
                }
            }
            return nearest;
        });
    }

    /**
     * 🔴 [2026-09-16 主人报障「无路可达【波斯门战役】」]
     * 取离目标最近的路网据点**坐标**（找不到返回 null）。
     * 用途：战场不在路网上（见 Battlefields.ts），像波斯门那样深在扎格罗斯山里、
     * 最近的波斯波利斯都有 167km，`findPathOnRoad` 的 1.0° 判据够不着，直接判无路。
     * 调用方拿它当**锚点**：先沿路网走到这座城，最后一段再直奔战场。
     */
    public getNearestCityPos(
        lat: number, lng: number, maxDistDeg: number = 0.5,
    ): { lat: number; lng: number } | null {
        const id = this.findNearestCityId(lat, lng, maxDistDeg);
        if (!id) return null;
        const node = this.nodes.get(id);
        return node ? { lat: node.lat, lng: node.lng } : null;
    }

    /**
     * 离某点最近的 k 座已接入路网的据点坐标（近 → 远），限 maxDistDeg 以内。
     * 用途：从路网外的点（战场）出发时，别只吸到最近那座城 —— 见 `scriptMarchPath.findPathFromPoint`。
     */
    public getNearestCityPositions(
        lat: number, lng: number, k: number, maxDistDeg: number,
    ): Array<{ lat: number; lng: number; dist: number }> {
        const out: Array<{ lat: number; lng: number; dist: number }> = [];
        const cos = Math.cos(lat * Math.PI / 180);
        for (const [id, node] of this.nodes) {
            if (node.type !== 'city') continue;
            const edges = this.adjacencyList.get(id);
            if (!edges || edges.length === 0) continue;
            const dLat = node.lat - lat;
            const dLng = shortestLongitudeDelta(lng, node.lng) * cos;
            const dist = Math.sqrt(dLat * dLat + dLng * dLng);
            if (dist < maxDistDeg) out.push({ lat: node.lat, lng: node.lng, dist });
        }
        return out.sort((a, b) => a.dist - b.dist).slice(0, k);
    }

    /**
     * 🔴 [2026-09-25] 离某点最近的 k 个**已接入路网**的节点（据点 + 连了路的战场），带 id。
     * 用途：剧本行军沿路开进战场（scriptMarchPath.findPathToBattlefield）—— 上一场的阵位在上一处战场的支线上，
     * 入口必须能选到那个战场节点，只看城会绕到别处入路。AI 不用它（AI 走 findNearestCityId，只认城）。
     */
    public getNearestRoadNodes(
        lat: number, lng: number, k: number, maxDistDeg: number,
    ): Array<{ id: string; lat: number; lng: number; dist: number }> {
        const out: Array<{ id: string; lat: number; lng: number; dist: number }> = [];
        const cos = Math.cos(lat * Math.PI / 180);
        for (const [id, node] of this.nodes) {
            const edges = this.adjacencyList.get(id);
            if (!edges || edges.length === 0) continue;
            const dLat = node.lat - lat;
            const dLng = shortestLongitudeDelta(lng, node.lng) * cos;
            const dist = Math.sqrt(dLat * dLat + dLng * dLng);
            if (dist < maxDistDeg) out.push({ id, lat: node.lat, lng: node.lng, dist });
        }
        return out.sort((a, b) => a.dist - b.dist).slice(0, k);
    }

    /** 节点坐标（没有这个节点返回 null） */
    public getNodePos(id: string): { lat: number; lng: number } | null {
        const n = this.nodes.get(id);
        return n ? { lat: n.lat, lng: n.lng } : null;
    }

    /** 节点是否接入了路网（至少连着一条路） */
    public isNodeConnected(id: string): boolean {
        return (this.adjacencyList.get(id)?.length ?? 0) > 0;
    }

    // ===== 道路CRUD =====

    /**
     * 获取所有矢量道路
     */
    public getVectorRoads(): VectorRoadFeature[] {
        return VECTOR_ROAD_DATA.features;
    }

    /**
     * 添加一条新的矢量道路
     */
    public addVectorRoad(feature: VectorRoadFeature): void {
        VECTOR_ROAD_DATA.features.push(feature);
        // 重建图
        this.rebuildGraph();
        this.notifyRoadsUpdated();
    }

    /**
     * [PERF] 批量添加道路 - 只重建图 + 触发渲染**一次**
     * 用于 batchAutoConnect 等场景。比单个 addVectorRoad 循环快 N 倍。
     */
    public addVectorRoadsBatch(features: VectorRoadFeature[]): void {
        if (features.length === 0) return;
        for (const f of features) {
            VECTOR_ROAD_DATA.features.push(f);
        }
        // 全部加完后，统一重建一次图 + 通知一次
        this.rebuildGraph();
        this.notifyRoadsUpdated();
    }

    /**
     * 更新图节点坐标（供道路编辑器移动据点/战场后同步内存图）
     */
    public updateNodePosition(id: string, lat: number, lng: number): void {
        const node = this.nodes.get(id);
        if (!node) return;
        node.lat = lat;
        node.lng = lng;
        this.cityGrid = null;
        this.clearDistanceCache();
    }

    /** 道路编辑器新加交叉点（`jn_*`）后注册进内存图，之后画到它的路才能成边 */
    public addJunctionNode(id: string, lat: number, lng: number): void {
        if (this.nodes.has(id)) { this.updateNodePosition(id, lat, lng); return; }
        this.addNode({ id, lat, lng, type: 'junction' });
        this.clearDistanceCache();
    }

    /** 道路编辑器删掉交叉点：调用方须先确认已没有路连着它 */
    public removeJunctionNode(id: string): void {
        if (this.nodes.get(id)?.type !== 'junction') return;
        this.nodes.delete(id);
        this.adjacencyList.delete(id);
        this.cityGrid = null;
        this.clearDistanceCache();
    }

    /**
     * 更新一条矢量道路的坐标
     */
    public updateVectorRoadCoordinates(roadId: string, coordinates: [number, number][]): void {
        const feature = VECTOR_ROAD_DATA.features.find(f => f.properties.id === roadId);
        if (feature) {
            feature.geometry.coordinates = coordinates;
            this.rebuildGraph();
            this.notifyRoadsUpdated();
        }
    }

    /**
     * 删除一条矢量道路
     */
    public removeVectorRoad(roadId: string): void {
        const idx = VECTOR_ROAD_DATA.features.findIndex(f => f.properties.id === roadId);
        if (idx >= 0) {
            VECTOR_ROAD_DATA.features.splice(idx, 1);
            this.rebuildGraph();
            this.notifyRoadsUpdated();
        }
    }

    /**
     * 重建整个图
     */
    private rebuildGraph(): void {
        this.cityGrid = null;
        this.clearDistanceCache();
        this.edges.clear();
        this.adjacencyList.clear();

        // 重新注册所有节点的邻接表
        for (const [id] of this.nodes) {
            this.adjacencyList.set(id, []);
        }

        this.loadVectorRoads();
        this.loadSeaRoutes();
    }

    // ===== 工具方法 =====

    /**
     * 🔴 [2026-11-09 主人报「特别卡」，DD 实测 findNearestCityId 281ms/8s] 接路据点 1° 格网（惰性建，路网一改即作废）。
     *    order = 在 this.nodes 里的遍历序，等距时取序小者，与全扫「先遇到者胜（严格 <）」一致。
     */
    private cityGrid: { key: string; cells: Map<number, Array<{ id: string; node: GraphNode; order: number }>> } | null = null;
    private getCityGrid() {
        const key = `${this.nodes.size}|${this.edges.size}`;   // 兜底：万一有别处改了图而没置 null
        if (this.cityGrid && this.cityGrid.key === key) return this.cityGrid.cells;
        const cells = new Map<number, Array<{ id: string; node: GraphNode; order: number }>>();
        let order = 0;
        for (const [id, node] of this.nodes) {
            const o = order++;
            if (node.type !== 'city') continue;
            const edges = this.adjacencyList.get(id);
            if (!edges || edges.length === 0) continue;
            const k = RoadRegistry.gridKey(Math.floor(node.lat), Math.floor(node.lng));
            let arr = cells.get(k);
            if (!arr) { arr = []; cells.set(k, arr); }
            arr.push({ id, node, order: o });
        }
        this.cityGrid = { key, cells };
        return cells;
    }
    private static gridKey(latCell: number, lngCell: number): number {
        return (latCell + 100) * 1000 + (((lngCell % 360) + 360) % 360);
    }

    private findNearestCityId(lat: number, lng: number, maxDistDeg: number): string | undefined {
        // 格网只服务常用小半径；大半径 / 近极点（经向外扩太宽）退回全扫，结果口径不变
        const cosLat = Math.cos(lat * Math.PI / 180);
        const lngPad = cosLat > 1e-6 ? maxDistDeg / cosLat : Infinity;
        if (maxDistDeg <= 10 && lngPad <= 60 && !(import.meta.env?.DEV && (globalThis as { __nearestCityFullScan?: boolean }).__nearestCityFullScan)) {
            const cells = this.getCityGrid();
            let best: { id: string; order: number } | undefined;
            let minDist = Infinity;
            const la0 = Math.floor(lat - maxDistDeg), la1 = Math.floor(lat + maxDistDeg);
            const lo0 = Math.floor(lng - lngPad), lo1 = Math.floor(lng + lngPad);
            for (let la = la0; la <= la1; la++) {
                for (let lo = lo0; lo <= lo1; lo++) {
                    const arr = cells.get(RoadRegistry.gridKey(la, lo));
                    if (!arr) continue;
                    for (const c of arr) {
                        const dLat = c.node.lat - lat;
                        const dLng = shortestLongitudeDelta(lng, c.node.lng) * cosLat;
                        const dist = Math.sqrt(dLat * dLat + dLng * dLng);
                        if (dist >= maxDistDeg) continue;
                        if (dist < minDist || (dist === minDist && best && c.order < best.order)) {
                            minDist = dist;
                            best = c;
                        }
                    }
                }
            }
            return best?.id;
        }
        return this.findNearestCityIdFullScan(lat, lng, maxDistDeg);
    }

    /** 原全扫实现（大半径兜底；也是格网版的对照口径） */
    private findNearestCityIdFullScan(lat: number, lng: number, maxDistDeg: number): string | undefined {
        let nearest: string | undefined;
        let minDist = Infinity;

        for (const [id, node] of this.nodes) {
            if (node.type !== 'city') continue;
            // 跳过未接入道路的节点
            const edges = this.adjacencyList.get(id);
            if (!edges || edges.length === 0) continue;
            const dLat = node.lat - lat;
            const dLng = shortestLongitudeDelta(lng, node.lng) * Math.cos(lat * Math.PI / 180);
            const dist = Math.sqrt(dLat * dLat + dLng * dLng);
            if (dist < minDist && dist < maxDistDeg) {
                minDist = dist;
                nearest = id;
            }
        }

        return nearest;
    }

    private calculatePathLength(coords: [number, number][]): number {
        let total = 0;
        for (let i = 1; i < coords.length; i++) {
            total += this.haversineDistance(
                coords[i - 1][1], coords[i - 1][0],
                coords[i][1], coords[i][0]
            );
        }
        return total;
    }

    private haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
        const R = 6371; // km
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = shortestLongitudeDelta(lon1, lon2) * Math.PI / 180;
        const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) ** 2;
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    // ===== 旧版兼容 =====

    private buildCityAreaCache(cities: any[]): void {
        this.cityAreaMap.clear();
        cities.forEach(city => {
            this.cityAreaMap.set(city.id, city.id);
        });
    }

    public onRoadsUpdated(callback: () => void): void {
        this.updateCallbacks.push(callback);
    }

    public notifyRoadsUpdated(): void {
        this.updateCallbacks.forEach(cb => cb());
    }



    // ===== 渲染器接口 (Renderer API) =====

    /**
     * 更新自定义（手动绘制）的道路格子
     */
    public updateCustomRoadHexes(hexes: Set<string>): void {
        this.customRoadHexes = hexes;
    }

    public getCustomRoadHexes(): Set<string> {
        return this.customRoadHexes;
    }

    public getDisabledRoadHexes(): Set<string> {
        return new Set(); // Dummy for now
    }

    /**
     * 获取所有需要渲染的格子 (Custom + Vector Rasterized)
     * RoadLayer 使用此方法决定绘制哪些区域
     */
    public getAllRenderableHexes(): Set<string> {
        const result = new Set<string>();
        // Add Custom
        this.customRoadHexes.forEach(h => result.add(h));
        // Add Vectors
        this.cachedVectorHexes.forEach(h => result.add(h));
        return result;
    }

    /**
     * 将所有矢量道路光栅化为六边形格子
     * Simple line interpolation
     */
    /** 首屏后延迟调用：光栅化道路 hex 供 RoadLayer 渲染，完成后通知重绘 */
    public rasterizeRoadsDeferred(): void {
        this.rasterizeVectorRoads();
        this.notifyRoadsUpdated();
    }

    private rasterizeVectorRoads(): void {
        this.cachedVectorHexes.clear();
        this.vectorHexMetadata.clear(); // Clear old metadata maps
        const edges = Array.from(this.edges.values());

        // Rasterize each edge
        for (const edge of edges) {
            const coords = edge.coordinates;
            // Cache metadata if available
            const meta = (edge.roadFeature.properties.startYear !== undefined || edge.roadFeature.properties.endYear !== undefined)
                ? { startYear: edge.roadFeature.properties.startYear, endYear: edge.roadFeature.properties.endYear }
                : undefined;

            for (let i = 0; i < coords.length - 1; i++) {
                const p1 = { lat: coords[i][1], lng: coords[i][0] };
                const p2 = { lat: coords[i + 1][1], lng: coords[i + 1][0] };

                // Interpolate
                const dLng = shortestLongitudeDelta(p1.lng, p2.lng);
                const dist = Math.sqrt(Math.pow(p1.lat - p2.lat, 2) + dLng * dLng);
                const steps = Math.ceil(dist / 0.05); // 0.05 deg step (approx 1/3 hex radius)

                for (let s = 0; s <= steps; s++) {
                    const t = s / steps;
                    const lat = p1.lat + (p2.lat - p1.lat) * t;
                    const lng = p1.lng + dLng * t;

                    const hex = GridSystem.latLngToAxial(lat, normalizeLongitude(lng));
                    const key = `${hex.q},${hex.r}`;
                    this.cachedVectorHexes.add(key);

                    if (meta) {
                        // Store metadata for this hex (last writer wins, acceptable for overlapping roads)
                        this.vectorHexMetadata.set(key, meta);
                    }
                }
            }
        }
        // console.log(`[RoadRegistry] Rasterized ${this.cachedVectorHexes.size} hexes from vectors.`);
    }

    /**
     * [NEW] Get metadata for a specific road hex or segment
     */
    public getRoadMetadata(key: string): { startYear?: number; endYear?: number } | undefined {
        // Return metadata stored during rasterization
        return this.vectorHexMetadata.get(key);
    }

    // ===== 公共查询 =====

    // public getNodes(): Map<string, GraphNode> { return this.nodes; }
    // public getEdges(): Map<string, GraphEdge> { return this.edges; }
    public getAdjacencyList(): Map<string, GraphEdge[]> { return this.adjacencyList; }
    // ===== 几何计算 =====
    /**
     * [NEW] Find the nearest point on any road to a given location
     * Used for snapping field battles to roads
     */
    public findNearestRoadPoint(lat: number, lng: number, maxDistanceKm: number = 50): { lat: number, lng: number, distance: number } | null {
        let bestPoint: { lat: number, lng: number, distance: number } | null = null;
        let minDistance = Infinity;

        const allEdges = Array.from(this.edges.values());

        for (const edge of allEdges) {
            const coords = edge.coordinates;
            for (let i = 0; i < coords.length - 1; i++) {
                const p1 = { lat: coords[i][1], lng: coords[i][0] };
                const p2 = { lat: coords[i + 1][1], lng: coords[i + 1][0] };

                const closest = this.getClosestPointOnSegment(lat, lng, p1.lat, p1.lng, p2.lat, p2.lng);
                const dist = this.haversineDistance(lat, lng, closest.lat, closest.lng);

                if (dist < minDistance && dist <= maxDistanceKm) {
                    minDistance = dist;
                    bestPoint = { ...closest, distance: dist };
                }
            }
        }

        return bestPoint;
    }

    private getClosestPointOnSegment(lat: number, lng: number, lat1: number, lng1: number, lat2: number, lng2: number) {
        const x = lat, y = lng;
        const x1 = lat1, y1 = lng1;
        const x2 = lat2, y2 = lng2;

        const A = x - x1;
        const B = y - y1;
        const C = x2 - x1;
        const D = y2 - y1;

        const dot = A * C + B * D;
        const len_sq = C * C + D * D;
        let param = -1;

        if (len_sq !== 0) // in case of 0 length line
            param = dot / len_sq;

        let xx, yy;

        if (param < 0) {
            xx = x1;
            yy = y1;
        } else if (param > 1) {
            xx = x2;
            yy = y2;
        } else {
            xx = x1 + param * C;
            yy = y1 + param * D;
        }

        return { lat: xx, lng: yy };
    }

    /**
     * Check if a location is on a road (vector or custom)
     */
    public isOnRoad(lat: number, lng: number): boolean {
        const hex = GridSystem.latLngToAxial(lat, lng);
        const key = `${hex.q},${hex.r}`;
        return this.cachedVectorHexes.has(key) || this.customRoadHexes.has(key);
    }

    public isHexOnRoad(q: number, r: number): boolean {
        const key = `${q},${r}`;
        return this.cachedVectorHexes.has(key) || this.customRoadHexes.has(key);
    }

    public isPassable(q: number, r: number): boolean {
        return this.isHexOnRoad(q, r);
    }

}

export const roadRegistry = RoadRegistry.getInstance();
