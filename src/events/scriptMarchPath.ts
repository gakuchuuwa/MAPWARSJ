/**
 * 从路网外的点（战场）出发的一段路：游戏（PlayerQuestSystem）与战场事件编辑器（routeCheck）共用。
 *
 * 🔴 [2026-09-24 主人「推罗战役有问题吗……第一步是不是应该先查看行军路线啊。军团是怎么过来的」]
 *    `roadRegistry.findPathOnRoad` 把起点吸到**离它最近的那座城**。打完伊苏斯从战场开拔去推罗，
 *    最近的是身后的阿达纳（52 公里），而不是去路上的安提俄基亚（61 公里）——
 *    实测军团先往西北退回阿达纳，再掉头经伊苏斯往东，白绕约 100 公里。
 *    这里在最近几座城里挑「走到这座城 + 从它沿路到下一站」总路程最短的那座入路。
 *    起点本来就在城上时，最近那座城就是它自己（多走 0），结果与 findPathOnRoad 相同。
 *
 * 🔴 [2026-09-24 主人报「军团还没有抵达战场，就开始走直线啦」]
 *    `findPathOnRoad` 的**终点**也是吸到「离终点最近的那座城」，然后 append 一条「城 → 终点」的直线。
 *    战场离那座城多远，军团就要直走多远：伊苏斯 62 公里、乌克西亚隘口 58 公里、波斯门 151 公里 ——
 *    可路网里**本来就有路从战场边上过**（伊苏斯 3 公里、乌克西亚 0 公里、波斯门 2 公里），
 *    是「末段吸城」把这条路整个丢掉了。
 *    → 末段超过 `HOP_MAX_KM` 时，改走「**绕到那条路远端那座城**」的走法：整条路落进路径，
 *      再在**这条路上离终点最近的点**下路（阈值 `LEAVE_ROAD_KM`＝15 公里，与运行时
 *      `PlayerQuestSystem.leaveRoadNearest` 同一口径），末段就只剩几公里。
 */
import { roadRegistry } from '../roads/RoadRegistry';
import { LandSeaSystem } from '../world/land-sea';

type P = { lat: number; lng: number };

function lenDeg(path: readonly P[]): number {
    let s = 0;
    for (let i = 1; i < path.length; i++) {
        const cos = Math.cos(path[i].lat * Math.PI / 180);
        s += Math.hypot(path[i].lat - path[i - 1].lat, (path[i].lng - path[i - 1].lng) * cos);
    }
    return s;
}

/** 入路候选：最近几座城、多远以内 */
const ENTRY_CANDIDATES = 3;
/**
 * 🔴 [2026-09-25 主人令「先做甲」＝放宽入路半径] 2.5° → 3.0°。
 *   来由：第 16 场（前324 冬 科塞亚战役）的出发地＝上一场落点「马里斯」（木尔坦 30.198,71.468），
 *   实测该点离最近的**有路**据点拉合尔 **313 公里＝2.83°**，正好超出原来的 2.5°，于是「马里斯 → 任何一站」
 *   都铺不出路 → 编辑器报硬红「无路可达：军团走不过去，这一仗触发不了」（save 被置灰）。
 *   放到 3.0°（≈333 公里）后，军团可先直行到最近的路网城再沿路走 —— 与**终点**那一套兜底同一做法
 *   （`tryLeaveRoadNearTarget` / 编辑器 `buildLeg` 的 allowFallback）。
 *   影响面：入路候选是**按「到候选城的距离 + 沿路到终点」取最省**，只在原来一座候选都取不到（＝铺不出路）时
 *   才起作用；现有各场起点都在路网内或 2.5° 内，实测路线与提示数一格未变（见 scratch/_probe_route_all_legs.mjs）。
 */
const ENTRY_MAX_DEG = 3.0;

/**
 * 🔴 **「直行」这道闸 ＝ 40 公里，全文件**只此一个数**。** 它同时管两头，本来就是同一件事：
 *   ① **入路直行** —— 起点/入口那一段不走路网、直接怼过去的那一截；
 *   ② **末段直行** —— 离开路网、直奔终点那一截（编辑器里「离路直行」的控制范围也是这个数）。
 *   [2026-09-25 主人「该修复的修复」] 起因：第 3 场（前335 底比斯）实测 —— 军团从佩利昂出发，
 *   路径第 0→1 点是一条 **139.6 公里的直线**（40.731,20.863 → 40.760,22.519），即**横穿品都斯山直插佩拉**，
 *   再从佩拉沿路南下 ✗；史料是走吕恩克斯提斯—埃泽萨那条道（后来的埃格纳提亚道）。
 *   为什么原先入路放到 3.0°（≈333 公里）：第 20 场起点「马里斯」离最近有路据点 313 公里，不放宽就铺不出路；
 *   那条路后来已补（路网伸进木尔坦一带），故收回这道闸。超过 40 公里就不认这个入口，
 *   改从「沿离出发点最近那条路」走（与末段 `tryLeaveRoadNearTarget` 同一做法）。
 *
 * 🔴 [2026-10-03 主人报「第 76 路：哈马丹 ➜ 科塞亚，不按路走」] **这道闸原先被抄成了两份，其中一份漏了。**
 *   `findPathFromPoint` 的入路写了这道闸，`findPathToBattlefield` 的入路**又照抄了一遍却漏了它** ⇒
 *   开进战场那一段可以「直行 146 公里」当入路（哈马丹 3.0° 内只有 4 个已接路节点，
 *   其中就有战场自己 `bf_kesaiya` 146 公里 ⇒「入口＝终点」⇒ 2 点直线，丢开主人画的那条 232 公里真路）。
 *   **修法不是补第二份，而是把两份合成一份**：入路那段逻辑现在只有 `enterRoadNetwork` 一处，
 *   两个调用方共用 —— 闸漏在一份里、另一份修了也没用的这种事，从此不可能再发生。
 */
const HOP_MAX_KM = 40;
/** 下路阈值（公里）—— 与 `PlayerQuestSystem.leaveRoadNearest` 的 15 公里同一口径 */
const LEAVE_ROAD_KM = 15;
/** 为走这条路，允许整条路径最多比原方案长这么多倍。
 *  🔴 实测（2026-09-24）：乌克西亚隘口那一场，苏萨—波斯波利斯那条山路绕，沿路走到战场 102 公里、
 *     横穿只有 58 公里（1.76 倍）—— 可**史料就是沿这条路走的**（亚历山大自苏萨向波斯波利斯进军，
 *     在隘口被挡住）。宁可多走这段蜿蜒山路，也不要几十公里横穿山岭：取 2.5 倍为上限。 */
const MAX_ROAD_DETOUR = 2.5;

/** 点到线段最近点（返回公里距离与该点） */
function segNearest(p: P, a: P, b: P): { km: number; pt: P } {
    const dx = b.lng - a.lng, dy = b.lat - a.lat;
    const l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.lng - a.lng) * dx + (p.lat - a.lat) * dy) / l2)) : 0;
    const pt = { lat: a.lat + dy * t, lng: a.lng + dx * t };
    return { km: lenDeg([pt, p]) * 111, pt };
}

/** 路径上离目标最近的点（第几段、多远、在哪） */
function nearestPointOnPath(path: readonly P[], to: P): { i: number; km: number; pt: P } | null {
    let best: { i: number; km: number; pt: P } | null = null;
    for (let i = 0; i + 1 < path.length; i++) {
        const n = segNearest(to, path[i], path[i + 1]);
        if (!best || n.km < best.km) best = { i, km: n.km, pt: n.pt };
    }
    return best;
}

/**
 * 「离终点最近的那条路」的两端（各是一个路网节点的坐标）。
 * 用法：绕到远端那座城 → 整条路进路径 → 在这条路上离终点最近的点下路。
 */
/** 每条路坐标数组的外包框 [minLat, maxLat, minLng, maxLng]（路网重建会换新数组，自动失效） */
const roadBBoxCache = new WeakMap<[number, number][], [number, number, number, number]>();
function roadBBox(coords: [number, number][]): [number, number, number, number] {
    let bb = roadBBoxCache.get(coords);
    if (!bb) {
        bb = [Infinity, -Infinity, Infinity, -Infinity];
        for (const [lng, lat] of coords) {
            if (lat < bb[0]) bb[0] = lat;
            if (lat > bb[1]) bb[1] = lat;
            if (lng < bb[2]) bb[2] = lng;
            if (lng > bb[3]) bb[3] = lng;
        }
        roadBBoxCache.set(coords, bb);
    }
    return bb;
}

type RoadEdge = ReturnType<typeof roadRegistry.getAdjacencyList> extends Map<string, (infer E)[]> ? E : never;
export function nearestRoadSegment(to: P, accept?: (edge: RoadEdge, point: P) => boolean) {
    let bestKm = Infinity;
    let best: { edge: RoadEdge; index: number; point: P; km: number } | undefined;
    // 与 segNearest 同一度量（经度×cos(终点纬度)）：外包框离终点都不比当前最优近 → 整条路跳过。
    // 2026-12-01：原来每次全路网逐段扫，单次 100～190ms，历史模式出发、播报前那一下卡顿就是它。
    const cos = Math.cos(to.lat * Math.PI / 180);
    for (const edges of roadRegistry.getAdjacencyList().values()) {
        for (const e of edges) {
            const coords = e.coordinates;
            if (!coords || coords.length < 2) continue;
            const bb = roadBBox(coords);
            const dLat = to.lat < bb[0] ? bb[0] - to.lat : to.lat > bb[1] ? to.lat - bb[1] : 0;
            const dLng = to.lng < bb[2] ? bb[2] - to.lng : to.lng > bb[3] ? to.lng - bb[3] : 0;
            if (Math.hypot(dLat, dLng * cos) * 111 >= bestKm) continue;
            for (let i = 0; i + 1 < coords.length; i++) {
                const a = { lat: coords[i][1], lng: coords[i][0] };
                const b = { lat: coords[i + 1][1], lng: coords[i + 1][0] };
                const n = segNearest(to, a, b);
                if (n.km < bestKm && (!accept || accept(e, n.pt))) {
                    bestKm = n.km;
                    best = { edge: e, index: i, point: n.pt, km: n.km };
                }
            }
        }
    }
    return best;
}

function endsOfNearestRoad(to: P): P[] {
    const coords = nearestRoadSegment(to)?.edge.coordinates;
    if (!coords) return [];
    return [coords[0], coords[coords.length - 1]].map(([lng, lat]) => ({ lat, lng }));
}

/** 绕到「离终点最近那条路」的远端，再在这条路上离终点最近的点下路（末段只剩几公里） */
function tryLeaveRoadNearTarget(from: P, to: P): P[] | null {
    const ends = endsOfNearestRoad(to);
    if (!ends.length) return null;
    let bestAlt: P[] | null = null;
    let bestCost = Infinity;
    for (const end of ends) {
        const leg = roadRegistry.findPathOnRoad(from, end) as P[] | null;
        if (!leg || leg.length < 2) continue;
        const cut = nearestPointOnPath(leg, to);
        if (!cut || cut.km > LEAVE_ROAD_KM) continue;
        const alt = [...leg.slice(0, cut.i + 1), cut.pt, to];
        const cost = lenDeg(alt);
        if (cost < bestCost) { bestCost = cost; bestAlt = alt; }
    }
    return bestAlt;
}

/**
 * 🔴 [2026-09-24 主人报「从格拉尼库斯战场返回特洛伊的时候，会出现舰队」]
 *    入路那段是**不走路的直线**（起点 → 候选城）。实测格拉尼库斯阵位 → 羊河那条直线横跨赫勒斯滂 45 公里，
 *    再坐「羊河-特洛伊」海路回到亚洲一侧 —— 只因总长比「走 14 公里到格拉尼库斯城、再陆路到特洛伊」短一两公里就被选中。
 *    AGENTS「渡海必须坐船：陆路不得画过海面」→ 入路直线穿过海面的候选一律不要。
 *    判据：沿线约每 2 公里采一次海陆（LandSeaSystem.isSeaAt）；瓦片没到时 isSeaAt 回 false（当陆），
 *    只会少挡、不会误挡，与改前行为一致。
 */
export function straightCrossesSea(a: P, b: P, isSea = (p: P) => LandSeaSystem.isSeaAt(p)): boolean {
    const km = lenDeg([a, b]) * 111;
    const n = Math.max(1, Math.ceil(km / 2));
    let sea = 0;
    for (let i = 1; i < n; i++) {
        const t = i / n;
        if (isSea({ lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t })) {
            if (++sea >= 2) return true;   // 连一个像素的河口都算就太严：至少两个采样点落海
        }
    }
    return false;
}

/**
 * 预先拉取「从 from 入路」那几条直线上的海陆瓦片（isSeaAt 查不到会后台排队下载）。
 * 军团抵达战场阵位时调用：一场仗打完再开拔，入路判定（straightCrossesSea）就有瓦片可用，
 * 不会因为瓦片没到而把横跨海峡的那条当成陆地。
 */
export function prefetchEntrySea(from: P): void {
    for (const c of roadRegistry.getNearestCityPositions(from.lat, from.lng, ENTRY_CANDIDATES, ENTRY_MAX_DEG)) {
        straightCrossesSea(from, c);
    }
}

/**
 * **入路 —— 从路网外的点（或路网上任一点）沿路网走到某个已接入路网的节点**（唯一一份，两个调用方共用）。
 *
 * 入口＝from 附近**已接入路网**的节点里挑一个（城与连了路的战场都算：上一场的阵位就在上一处战场的支线上），
 * 取「直线走到入口 ＋ 沿路到 target」总长最省、且入口直行不跨海、不超 `HOP_MAX_KM`（40 公里）的那一条。
 * 挑不出（附近 40 公里内没有任何已接路节点）→ null，由调用方决定怎么办（绝不在这里自造近道）。
 *
 * 🔴 **为什么只许有一份**（2026-10-03 主人报「第 76 路不按路走」）：这段逻辑原先在 `findPathFromPoint`
 *    与 `findPathToBattlefield` 里**各写了一遍**，40 公里的闸只加在其中一份上，另一份照抄时漏掉了 ⇒
 *    开进战场那一段能把「直行 146 公里」当成入路（入口＝战场自己）。**两份＝必定漂移**，已合成这一份。
 *
 * @param targetId 要走到的路网节点 id（已接入路网的城／战场；调用方先自己 resolve 好）
 * @param tail     还要接上去的终点坐标（沿路之外的那一小截直行），没有就传 null
 * @returns 从 from 起、到 tail（若有）止的整条折线；挑不出 → null
 */
function enterRoadNetwork(from: P, targetId: string, tail: P | null): Array<P & { sea?: boolean }> | null {
    let best: Array<P & { sea?: boolean }> | null = null;
    let bestCost = Infinity;
    for (const c of roadRegistry.getNearestRoadNodes(from.lat, from.lng, ENTRY_CANDIDATES + 2, ENTRY_MAX_DEG)) {
        if (c.dist * 111 > HOP_MAX_KM) continue;                              // 入路直行 ≤40 公里
        if (c.dist * 111 > 0.5 && straightCrossesSea(from, c)) continue;      // 入路直行不许横穿海面
        let leg: Array<P & { sea?: boolean }>;
        if (c.id === targetId) {
            leg = [{ lat: c.lat, lng: c.lng }];
        } else {
            const r = roadRegistry.findPath(c.id, targetId);
            if (!r) continue;
            leg = roadRegistry.pathToLatLngs(r);
        }
        if (!leg.length) continue;
        const cost = c.dist + lenDeg(leg) + (tail ? lenDeg([leg[leg.length - 1], tail]) : 0);
        if (cost < bestCost - 1e-9) {
            bestCost = cost;
            const head = leg[0];
            const startsAtFrom = !!head && Math.hypot(head.lat - from.lat, head.lng - from.lng) < 1e-6;
            best = [{ lat: from.lat, lng: from.lng }, ...(startsAtFrom ? leg.slice(1) : leg)];
            if (tail) best.push({ lat: tail.lat, lng: tail.lng });
        }
    }
    return best && best.length >= 2 ? best : null;
}

export function findPathFromPoint(from: P, to: P): Array<P & { sea?: boolean }> | null {
    // 🔴 [2026-09-30 主人令「那你到是用呀」] 相邻两个路标若是**直接连着的一条路**，就走这条路（不让最短路绕开主人画的直连路）。
    const fromId = roadRegistry.getNearestCityId(from.lat, from.lng, 0.02);
    const toId = roadRegistry.getNearestCityId(to.lat, to.lng, 0.02);
    if (fromId && toId && fromId !== toId) {
        const direct = roadRegistry.findDirectEdgePath(fromId, toId);
        if (direct && direct.coordinates.length >= 2) {
            return direct.coordinates.map(([lng, lat], i) => ({ lat, lng, sea: direct.seaFlags[i] }));
        }
    }
    let best = roadRegistry.findPathOnRoad(from, to) as Array<P & { sea?: boolean }> | null;
    if (best && best.length >= 2 && straightCrossesSea(from, best[1])) best = null;
    // 入路那一步直行了多远：超过 40 公里就不认这条路（与末段同一道闸）
    if (best && best.length >= 2 && lenDeg([from, best[1]]) * 111 > HOP_MAX_KM) best = null;
    let bestCost = best && best.length >= 2 ? lenDeg(best) : Infinity;
    // 🔴 这一段**不是**冗余，实测留着（2026-10-03 试删验证）：它是**按「城」入路 + 沿路投影**的老走法
    //    （`findPathOnRoad` 两端都投影到路上），与下面按「路网节点」入路的 `enterRoadNetwork` **不是同一套**。
    //    试删后拿 1450 对据点路径逐对比指纹 → **71 对不一样**（例：`city_salonica→city_hamadan`、
    //    `city_wupusala→city_pusikefu`）⇒ 它还在兜住一批走法，**必须留**。删掉的只是那份**照抄的入路循环**。
    for (const c of roadRegistry.getNearestCityPositions(from.lat, from.lng, ENTRY_CANDIDATES, ENTRY_MAX_DEG)) {
        if (c.dist * 111 > HOP_MAX_KM) continue;   // 入路直行不许超过 40 公里
        if (straightCrossesSea(from, c)) continue;   // 入路直线不许横穿海面
        if (Math.hypot(c.lat - to.lat, c.lng - to.lng) < 0.05) {
            const cost = c.dist;
            if (cost < bestCost - 1e-9) {
                bestCost = cost;
                best = [{ lat: from.lat, lng: from.lng }, { lat: to.lat, lng: to.lng }];
            }
            continue;
        }
        const leg = roadRegistry.findPathOnRoad(c, to) as Array<P & { sea?: boolean }> | null;
        if (!leg || leg.length < 2) continue;
        const cost = c.dist + lenDeg(leg);
        if (cost < bestCost - 1e-9) {
            bestCost = cost;
            best = [{ lat: from.lat, lng: from.lng }, ...leg];
        }
    }

    // 🔴 [2026-09-25 收闸后补] **入口不一定是城，也可以是路上任意一点。**
    //    起因：第 13 场起点「波斯门战场」正落在苏萨—波斯波利斯那条路上，可它离最近的城 151 公里 ——
    //    只认「城」当入口时，40 公里那道闸把候选全挡掉，当场报「无路可达」✗。
    //    故再按**路网节点**找一遍入口（与 `findPathToBattlefield` **共用同一个 `enterRoadNetwork`**），
    //    仍受 40 公里上限约束。
    const targetNode = roadRegistry.getNearestRoadNodes(to.lat, to.lng, 1, ENTRY_MAX_DEG)[0];
    if (targetNode) {
        const viaNode = enterRoadNetwork(from, targetNode.id, to);
        if (viaNode) {
            const cost = lenDeg(viaNode);
            if (cost < bestCost - 1e-9) { bestCost = cost; best = viaNode; }
        }
    }

    // 🔴 末段吸城吸得太远（> 40 公里）→ 改走「沿那条离终点最近的路走到边上再下路」
    const hopKm = best && best.length >= 2 ? lenDeg([best[best.length - 2], to]) * 111 : Infinity;
    if (!best || hopKm > HOP_MAX_KM) {
        const alt = tryLeaveRoadNearTarget(from, to);
        if (alt && (!best || lenDeg(alt) <= lenDeg(best) * MAX_ROAD_DETOUR)) return alt;
    }
    return best;
}

// ════════════════════════════════════════════════════════════════════════════
// 🔴 [2026-09-25 主人「不然我连线干什么，你能不能一步到位」] 沿主人画的战场支线开进战场
//
//   战场连了路（或归为一点并入了某座城）→ 军团**沿路网一直走向战场节点**，
//   在离战场 BATTLE_STAND_KM（沿路量）处停下，那一点就是本方阵位；对手阵位隔着战场与之对称
//   （见 HistoricalEventManager.startBattlefieldBattle）。游戏与战场事件编辑器共用这里。
//   没连路的战场照旧走 findPathFromPoint（兜底）。
// ════════════════════════════════════════════════════════════════════════════

/** 阵位离战场（沿路）多少公里 —— 与原先固定对阵位 BATTLE_OFFSET 0.14°（约 12–15 公里）同一量级 */
export const BATTLE_STAND_KM = 15;

/** 战场在路网里的节点：归为一点的 → 那座城；独立且连了路的 → 战场自己；没连路 → null */
export function battlefieldRoadNode(bfId: string): { id: string; lat: number; lng: number } | null {
    const id = roadRegistry.resolveNodeId(bfId);
    if (!roadRegistry.isNodeConnected(id)) return null;
    const pos = roadRegistry.getNodePos(id);
    return pos ? { id, ...pos } : null;
}

/**
 * 从 from 沿路网走到战场节点的整条路（阵位再往前截 `BATTLE_STAND_KM`，见 `cutPathBeforeEnd`）。
 * 入路那一段**就一句**：`enterRoadNetwork(from, 战场节点, null)` —— 与 `findPathFromPoint`
 * 走的是同一份入路逻辑（挑入口、40 公里闸、不跨海、入口＝终点时直着过去几十公里都在这一个函数里）。
 *
 * 🔴 [2026-10-03 主人报「第 76 路：哈马丹 ➜ 科塞亚，不按路走」] 这一支原先**自己抄了一份入路循环**，
 *   而且抄的时候**漏了 40 公里那道闸**：哈马丹 3.0° 内已接入路网的节点只有 4 个 ——
 *   `city_hamadan`(0 km)、**`bf_kesaiya`(146 km)**、`city_zanzhan`(208)、`city_jiaziwen`(212)；
 *   候选池里既然有**战场自己**，`c.id === node.id` 那一支就成立 ⇒ 总代价＝「直行 146 公里」，
 *   比真路还便宜（真路：`road_city_hamadan_bf_kesaiya_1790954910426`＝37 个坐标点 / 232 公里）
 *   ⇒ 军团**丢开主人画的那条路，横穿扎格罗斯山走了一条 2 点直线**。同一个病还有第 15 场
 *   （居鲁士城 → 锡尔河战场，2 点 / 67 公里直线）。**已删掉这份抄件，改为共用 `enterRoadNetwork`。**
 * 战场没连路（`battlefieldRoadNode` 为 null）或入路挑不出来 → null，
 * 交回调用方的 `findPathFromPoint` 兜底（它自带 `tryLeaveRoadNearTarget`），绝不在这里自造近道。
 */
export function findPathToBattlefield(from: P, bfId: string): Array<P & { sea?: boolean }> | null {
    const node = battlefieldRoadNode(bfId);
    if (!node) return null;
    return enterRoadNetwork(from, node.id, null);
}

/**
 * 把一条通往战场的路截到「离终点沿路 standKm」处：返回截后的路与阵位点。
 * 路本身不够长（出发点就在战场跟前）→ 阵位 = 出发点。
 */
export function cutPathBeforeEnd<T extends P>(path: readonly T[], standKm: number): { path: T[]; stand: P } {
    let remain = standKm;
    for (let i = path.length - 1; i > 0; i--) {
        const seg = lenDeg([path[i - 1], path[i]]) * 111;
        if (seg >= remain) {
            const t = seg > 0 ? (seg - remain) / seg : 0;   // 从 i-1 往 i 走 t
            const a = path[i - 1], b = path[i];
            const stand = { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t };
            return { path: [...path.slice(0, i), { ...b, ...stand } as T], stand };
        }
        remain -= seg;
    }
    const s0 = path[0];
    return { path: [s0], stand: { lat: s0.lat, lng: s0.lng } };
}

/** 史载途经点「顺路已过」半径：主人 2026-11-17 定「50KM 以内算一个点」 */
export const ROUTE_STOP_ON_WAY_KM = 50;

function pointToPolylineKm(p: P, line: readonly P[]): number {
    const kx = 111 * Math.cos((p.lat * Math.PI) / 180), ky = 111;
    let best = Infinity;
    for (let i = 1; i < line.length; i++) {
        const ax = (line[i - 1].lng - p.lng) * kx, ay = (line[i - 1].lat - p.lat) * ky;
        const bx = (line[i].lng - p.lng) * kx, by = (line[i].lat - p.lat) * ky;
        const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
        const t = len2 > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
        best = Math.min(best, Math.hypot(ax + dx * t, ay + dy * t));
    }
    return line.length === 1 ? Math.hypot((line[0].lng - p.lng) * kx, (line[0].lat - p.lat) * ky) : best;
}

/**
 * 🔴 [2026-11-17 主人「军团在历史剧本中走真实的行军道路，是不是应该较少走回头路」] 史载途经点顺路判定。
 *
 * 途经点由 GG 按史料给出，游戏把它当路标逐站走。可史料里的点常是岬角、海域、战场或某港，
 * 军团照单「到此一游」就会拐进去再原路退回（实测主线 1022 场里 108 场是这种回头路）。
 * 按主人「50KM 以内算一个点」，两条同时成立才免掉这个途经点：
 *   ① 经它走（当前位置→它→下一站）会走回头路（同一段路来回走）；
 *   ② 从当前位置直接走向下一站的路，本身就从它 50km 内经过。
 * 不会造成回头路的途经点一律照走——只看 ② 会让最短路整个改道（石亭之战免掉柴桑后不走长江改走潜山陆路）。
 * 顺序不变、不加点、不改路网，只免掉绕进去再退出来的那一截。
 *
 * 游戏（PlayerQuestSystem.marchHostToFirstBattle）使用。
 */
function hasBacktrack(line: readonly P[]): boolean {
    const seen = new Set<string>();
    for (let i = 0; i < line.length; i++) {
        const k = `${line[i].lat.toFixed(4)},${line[i].lng.toFixed(4)}`;
        if (i > 0 && k === `${line[i - 1].lat.toFixed(4)},${line[i - 1].lng.toFixed(4)}`) continue;
        if (seen.has(k)) return true;
        seen.add(k);
    }
    return false;
}

export function pruneRouteStopsOnTheWay<T extends P>(from: P, stops: readonly T[], target: P & { leg?: ChronicleLeg }): { kept: T[]; passed: T[] } {
    const kept: T[] = [], passed: T[] = [];
    let cur: P = from;
    for (let i = 0; i < stops.length; i++) {
        const w = stops[i];
        // GG 核校过的点也照此判定（主人 2026-11-17「大方向对就行，不走回头路」）：按各段走法拼路再判回头路
        const next: P & { leg?: ChronicleLeg } = stops[i + 1] ?? target;
        const legOf = (a: P, b: P & { leg?: ChronicleLeg }) => (b.leg && buildChronicleLeg(a, b, b.leg)) || findPathFromPoint(a, b) || [a, b];
        const legA = legOf(cur, w as P & { leg?: ChronicleLeg });
        const legB = legOf(w, next);
        if (!hasBacktrack([...legA, ...legB.slice(1)])) {
            kept.push(w);
            cur = w;
            continue;
        }
        const direct = legOf(cur, next);
        if (pointToPolylineKm(w, direct) <= ROUTE_STOP_ON_WAY_KM) {
            passed.push(w);
            continue;
        }
        kept.push(w);
        cur = w;
    }
    return { kept, passed };
}

/** GG 分段核校（2026-11-17）给每一段标的走法：陆 = 只走陆路，海 = 港到港只走海路 */
export type ChronicleLegMode = 'land' | 'sea';
export interface ChronicleLegHop { id: string; name: string; lat: number; lng: number }
/** 海战终点或跨海抢滩登陆陆地战场专用的离线纯水进场折线（由 import-mainline.mts 经 land-mask-ne10m 预烘焙，避免船走陆地或误绕邻港） */
export interface SeaApproach {
    /** 切入的那条正式海路两端港口（运行时挑顺路的一端进入，沿该边截断到切入点） */
    edge: [string, string];
    /** 切入点（位于 edge 上）到战场终点的纯水折线 */
    coords: P[];
    /** true = 跨海抢滩登陆的滨海陆地战场（水上航行、末点上岸记 sea:false，不视为纯海战） */
    landing?: boolean;
}
/** 一段的走法：mode ＋ 依次经过的节点（海＝停靠港，陆＝经过的城） */
export interface ChronicleLeg { mode: ChronicleLegMode; hops: ChronicleLegHop[]; seaApproach?: SeaApproach }

function nodeIdNear(p: P): string | undefined {
    return roadRegistry.getNearestCityId(p.lat, p.lng, 0.05) ?? roadRegistry.getNearestRoadNodes(p.lat, p.lng, 1, 0.05)[0]?.id;
}

function isPortNode(id: string): boolean {
    return (roadRegistry.getAdjacencyList().get(id) ?? []).some((e) => e.isSea);
}

/** 海路段出发点不是港时，就近上船的最大距离 */
export const EMBARK_MAX_KM = 150;

function straightKm(a: P, b: P): number {
    return Math.hypot((a.lat - b.lat) * 111, (a.lng - b.lng) * 111 * Math.cos((a.lat * Math.PI) / 180));
}

function nearestPortId(p: P): string | undefined {
    const cand = roadRegistry.getNearestRoadNodes(p.lat, p.lng, 40, EMBARK_MAX_KM / 111);
    return cand.find((c) => isPortNode(c.id))?.id;
}

/**
 * 海转陆续行：从海上战场沿 `seaApproach` 反折回切入点，再走正式海路进登陆港（末点 sea:false）。
 * 实现＝`attachToSeaEdge` 正路径的逆序；要求起点贴战场末点（≤25 km）。
 */
function detachFromSeaEdge(
    toPortId: string,
    approach: SeaApproach,
    fromWater: P,
): Array<P & { sea?: boolean }> | null {
    const field = approach.coords[approach.coords.length - 1];
    if (!field || straightKm(fromWater, field) > 25) return null;
    const forward = attachToSeaEdge(toPortId, approach);
    if (!forward || forward.length < 2) return null;
    const tip = forward[forward.length - 1];
    if (straightKm(tip, field) > 25) return null;
    const rev = [...forward].reverse().map((p, i, arr) => ({
        lat: i === 0 ? fromWater.lat : p.lat,
        lng: i === 0 ? fromWater.lng : p.lng,
        // 末点＝登陆港上岸；其余全程坐船
        sea: i === arr.length - 1 ? false : true,
    }));
    return rev.length >= 2 ? rev : null;
}

/**
 * 从当前港口沿纯海路顺路驶入 `approach.edge`，在切入点下海路并沿纯水折线抵达海上战场。
 * 分别试两个方向（fromPort→u→v 与 fromPort→v→u），并在路径上离切入点最近处截断（避免绕过头再回头），取总长最短者。
 */
function attachToSeaEdge(fromPortId: string, approach: SeaApproach): Array<P & { sea?: boolean }> | null {
    const [u, v] = approach.edge;
    const entryPt = approach.coords[0];
    if (!entryPt) return null;

    let best: Array<P & { sea?: boolean }> | null = null;
    let bestCost = Infinity;

    for (const [a, b] of [[u, v], [v, u]] as const) {
        const edgeRes = roadRegistry.findDirectEdgePath(a, b, true);
        if (!edgeRes || edgeRes.coordinates.length < 2) continue;
        const edgePts = roadRegistry.pathToLatLngs(edgeRes);

        let fullSea: Array<P & { sea?: boolean }>;
        if (fromPortId === a) {
            fullSea = edgePts;
        } else {
            const preRes = roadRegistry.findSeaOnlyPath(fromPortId, a);
            if (!preRes || preRes.coordinates.length < 2) continue;
            const prePts = roadRegistry.pathToLatLngs(preRes);
            fullSea = [...prePts, ...edgePts.slice(1)];
        }

        const cut = nearestPointOnPath(fullSea, entryPt);
        if (!cut) continue;
        const trunk: Array<P & { sea?: boolean }> = [
            ...fullSea.slice(0, cut.i + 1),
            { lat: cut.pt.lat, lng: cut.pt.lng, sea: true },
        ];
        const tail: Array<P & { sea?: boolean }> = approach.coords.map((p, idx) => ({
            lat: p.lat,
            lng: p.lng,
            sea: approach.landing && idx === approach.coords.length - 1 ? false : true,
        }));
        // 截断点与切入点极近时去重
        const tailStart = straightKm(cut.pt, tail[0]) < 1 ? 1 : 0;
        const merged = [...trunk, ...tail.slice(tailStart)];
        const cost = lenDeg(merged);
        if (cost < bestCost) {
            bestCost = cost;
            best = merged;
        }
    }
    return best && best.length >= 2 ? best : null;
}

/**
 * 🔴 [2026-11-17 主人「军团在历史剧本中走真实的行军道路」] 按 GG 史实核校的走法拼一段路：from → to。
 *   海：先走到第一个停靠港（若 from 不是港，保持陆路不标 sea），港与港之间**只走海路**（findSeaOnlyPath）；
 *       终点若带 `seaApproach`（海上战场），从末港顺路沿纯海路切入后走纯水折线；
 *       终点为陆地（如跨海登陆打陆战）则先纯海路到最近登陆港再走陆路上岸（绝不给陆路强刷 sea:true）。
 *   陆：经过的城之间**只走陆路**（findLandOnlyPath），两头接入走一般寻路。
 * 港间或城间在路网里不通时，这一小段退回一般寻路（findPathFromPoint），不让军团卡住。
 * 游戏（PlayerQuestSystem.marchHostToFirstBattle）使用。
 */
export function buildChronicleLeg(from: P, to: P, leg: ChronicleLeg): Array<P & { sea?: boolean }> | null {
    const want = leg.mode === 'sea';
    const fromId = nodeIdNear(from);
    // 🔴 [2026-11-27] 纯海战接陆战：起点在海上战场、leg 带 landing 海段 → 反折 seaApproach 坐船进登陆港（不直线跨海）
    if (want && leg.seaApproach?.landing && !fromId) {
        const landingPort =
            leg.hops.map((h) => h.id).find((id) => isPortNode(id))
            ?? (() => { const id = nodeIdNear(to); return id && isPortNode(id) ? id : undefined; })()
            ?? nearestPortId(to);
        if (landingPort) {
            const departed = detachFromSeaEdge(landingPort, leg.seaApproach, from);
            if (departed && departed.length >= 2) {
                const portPos = roadRegistry.getNodePos(landingPort);
                if (portPos && straightKm(portPos, to) <= 5) return departed;
                if (portPos) {
                    const landTail = findPathFromPoint(portPos, to);
                    if (landTail && landTail.length >= 2) {
                        return [...departed, ...landTail.slice(1)];
                    }
                }
                return departed;
            }
        }
    }
    // 海战终点（带 seaApproach）本身是海上坐标，即使离岸港 < 0.05°（如叙拉古大港）也不得吸附成港口城而跳过海面进场
    const toId = want && leg.seaApproach && !leg.seaApproach.landing ? undefined : nodeIdNear(to);
    const chain: string[] = [];
    const push = (id: string | undefined) => { if (id && chain[chain.length - 1] !== id) chain.push(id); };
    if (fromId && (!want || isPortNode(fromId))) push(fromId);
    // 海路段的出发点不是港（如阿达纳离海约 50km）：到 EMBARK_MAX_KM 内最近的港上船，全程走海路，不横穿陆地去远处第一个停靠港
    else if (want) push(nearestPortId(from));
    for (const h of leg.hops) push(roadRegistry.resolveNodeId(h.id));
    if (toId && (!want || isPortNode(toId))) push(toId);
    if (chain.length === 0) return null;

    const out: Array<P & { sea?: boolean }> = [];
    const append = (seg: Array<P & { sea?: boolean }> | null | undefined, a: P, b: P) => {
        const s = seg && seg.length >= 2 ? seg : (findPathFromPoint(a, b) ?? [{ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng }]);
        out.push(...(out.length ? s.slice(1) : s));
    };
    // 🔴 [2026-11-27 UU27] 去掉 getNodePos(id)! 非空断言，缺节点则跳过该段
    const pos = (id: string) => roadRegistry.getNodePos(id);

    if (!fromId || fromId !== chain[0]) {
        const p0 = pos(chain[0]);
        if (!p0) return null;
        append(findPathFromPoint(from, p0), from, p0);
    } else out.push({ lat: from.lat, lng: from.lng });
    for (let i = 1; i < chain.length; i++) {
        const a = chain[i - 1], b = chain[i];
        const pa = pos(a), pb = pos(b);
        if (!pa || !pb) continue;
        let r = want ? roadRegistry.findSeaOnlyPath(a, b) : roadRegistry.findLandOnlyPath(a, b);
        // 海路段两港之间路网没有直连海路（多因两城已有陆路、按「陆海不重复」不连海路，如科林斯—帕特雷），
        // 只走海路要绕整个半岛（982km 对 108km）：有直连陆路就下船走这条陆路，不绕
        if (want && r && r.totalDistance > 1.6 * straightKm(pa, pb) + 30) {
            const land = roadRegistry.findDirectEdgePath(a, b, false);
            if (land && land.totalDistance < r.totalDistance) r = land;
        }
        append(r ? roadRegistry.pathToLatLngs(r) : null, pa, pb);
    }
    const last = chain[chain.length - 1];
    if (!toId || toId !== last) {
        if (want && leg.seaApproach) {
            // 🔴 [2026-11-22] 海战终点：沿正式海路纯海航行至切入点，再沿预烘焙纯水折线进入海上战场（杜绝走陆路强刷 sea:true）
            const approached = attachToSeaEdge(last, leg.seaApproach);
            if (approached) {
                const plast = pos(last);
                if (!plast) return out.length >= 2 ? out : null;
                append(approached, plast, to);
                return out.length >= 2 ? out : null;
            }
        }
        const plast = pos(last);
        if (!plast) return out.length >= 2 ? out : null;
        if (want) {
            // 跨海远征打陆地战场（或未烘焙 seaApproach 的海路段）：先纯海路航行至离终点最近的登陆港，再上岸走陆路（绝不给陆路强刷 sea:true）
            const destPort = nearestPortId(to);
            if (destPort && destPort !== last) {
                const pPort = pos(destPort);
                const seaToPort = roadRegistry.findSeaOnlyPath(last, destPort);
                if (pPort && seaToPort && seaToPort.coordinates.length >= 2) {
                    append(roadRegistry.pathToLatLngs(seaToPort), plast, pPort);
                    append(findPathFromPoint(pPort, to), pPort, to);
                    return out.length >= 2 ? out : null;
                }
            }
            append(findPathFromPoint(plast, to), plast, to);
        } else {
            append(findPathFromPoint(plast, to), plast, to);
        }
    }
    return out.length >= 2 ? out : null;
}
