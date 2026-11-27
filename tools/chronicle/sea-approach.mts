/**
 * 海战纯水进场折线离线生成器（2026-11-22）。
 *
 * 背景：海战战场是海面坐标（NavalBattleParams.waterLat/waterLng），不在正式港口海路网（VectorSeaRouteData）中。
 * 此前 buildChronicleLeg 末段退回混合寻路 findPathFromPoint 并整段硬刷 sea:true，导致 32/38 场主线海战出现船走陆地。
 * 本模块在导表阶段（import-mainline.mts）用高精度海陆掩膜 land-mask-ne10m.png（0.03°/格）做局部水面 Dijkstra +
 * 零穿陆视线拉直，为每场海战算出「正式海路边切入点 → 海上战场」的纯水进场折线（SeaApproach），不污染港口海路网。
 */
import sharp from 'sharp';
import { CITIES_V2 } from '../../src/data/cities_v2';
import { roadRegistry } from '../../src/roads/RoadRegistry';
import type { SeaApproach } from '../../src/events/scriptMarchPath';

type LatLng = { lat: number; lng: number };

interface SeaEdgeRef {
    id: string;
    from: string;
    to: string;
    coords: [number, number][];
}

interface MaskGrid {
    w: number;
    h: number;
    ch: number;
    data: Buffer;
    oceanVal: number;
    landVal: number;
}

const round4 = (n: number) => Math.round(n * 10000) / 10000;

const kmBetween = (a: LatLng, b: LatLng) =>
    Math.hypot((a.lat - b.lat) * 111, (a.lng - b.lng) * 111 * Math.cos(((a.lat + b.lat) * 0.5 * Math.PI) / 180));

export class SeaApproachBuilder {
    private mask: MaskGrid;
    private seaEdges: SeaEdgeRef[];

    private constructor(mask: MaskGrid, seaEdges: SeaEdgeRef[]) {
        this.mask = mask;
        this.seaEdges = seaEdges;
    }

    public static async create(maskPath = 'public/world/land-mask-ne10m.png'): Promise<SeaApproachBuilder> {
        if (!roadRegistry.isInitialized()) {
            roadRegistry.initialize(CITIES_V2 as any);
        }
        const { data, info } = await sharp(maskPath).raw().toBuffer({ resolveWithObject: true });
        const w = info.width, h = info.height, ch = info.channels;
        const px = (lat: number, lng: number) => {
            const x = ((Math.floor(((lng + 180) / 360) * w) % w) + w) % w;
            const y = Math.min(h - 1, Math.max(0, Math.floor(((90 - lat) / 180) * h)));
            return data[(y * w + x) * ch];
        };
        const mask: MaskGrid = {
            w,
            h,
            ch,
            data,
            oceanVal: px(0, -150),
            landVal: px(45, 100),
        };

        const seaEdges: SeaEdgeRef[] = [];
        const seen = new Set<string>();
        for (const edges of roadRegistry.getAdjacencyList().values()) {
            for (const e of edges as Array<{ id: string; from: string; to: string; isSea?: boolean; coordinates: [number, number][] }>) {
                if (!e.isSea || e.id.endsWith('_rev') || seen.has(e.id)) continue;
                seen.add(e.id);
                seaEdges.push({ id: e.id, from: e.from, to: e.to, coords: e.coordinates });
            }
        }
        return new SeaApproachBuilder(mask, seaEdges);
    }

    private toXY(lat: number, lng: number): { x: number; y: number } {
        const { w, h } = this.mask;
        return {
            x: ((Math.floor(((lng + 180) / 360) * w) % w) + w) % w,
            y: Math.min(h - 1, Math.max(0, Math.floor(((90 - lat) / 180) * h))),
        };
    }

    private toLatLng(x: number, y: number): LatLng {
        const { w, h } = this.mask;
        return {
            lat: 90 - ((y + 0.5) / h) * 180,
            lng: ((x + 0.5) / w) * 360 - 180,
        };
    }

    private isWaterXY(x: number, y: number): boolean {
        const { w, h, ch, data, oceanVal, landVal } = this.mask;
        const wx = ((x % w) + w) % w;
        const wy = Math.min(h - 1, Math.max(0, y));
        const v = data[(wy * w + wx) * ch];
        return Math.abs(v - oceanVal) < Math.abs(v - landVal);
    }

    public isWater(lat: number, lng: number): boolean {
        const { x, y } = this.toXY(lat, lng);
        return this.isWaterXY(x, y);
    }

    private segLandKm(a: LatLng, b: LatLng): number {
        const d = kmBetween(a, b);
        const steps = Math.max(2, Math.ceil(d / 0.8));
        let land = 0;
        for (let i = 1; i < steps; i++) {
            const t = i / steps;
            if (!this.isWater(a.lat + (b.lat - a.lat) * t, a.lng + (b.lng - a.lng) * t)) {
                land += d / steps;
            }
        }
        return land;
    }

    /**
     * 为海上战场 target 计算从正式海路边切入的纯水折线。
     * @param target 海上战场坐标
     * @param fromPortHint 可选，出发港/末停靠港 id；同等代价下优先选与之直连或更近的海路边，减少绕行
     * @param preferEdge 可选，只允许切入指定无向边（如 ['city_tiluo','city_miletus']），避免误选绕远边
     */
    public build(target: LatLng, fromPortHint?: string, preferEdge?: readonly [string, string]): SeaApproach | null {
        type CellHit = { from: string; to: string; pt: LatLng };
        const cellHits = new Map<string, CellHit[]>();

        const edgesToScan = (() => {
            if (!preferEdge) return this.seaEdges;
            const [a, b] = preferEdge;
            return this.seaEdges.filter((e) =>
                (e.from === a && e.to === b) || (e.from === b && e.to === a),
            );
        })();
        if (preferEdge && !edgesToScan.length) return null;

        for (const e of edgesToScan) {
            for (let i = 0; i + 1 < e.coords.length; i++) {
                const a = { lat: e.coords[i][1], lng: e.coords[i][0] };
                const b = { lat: e.coords[i + 1][1], lng: e.coords[i + 1][0] };
                if (Math.min(Math.abs(a.lat - target.lat), Math.abs(b.lat - target.lat)) > 3.2) continue;
                if (Math.min(Math.abs(a.lng - target.lng), Math.abs(b.lng - target.lng)) > 4.5) continue;
                const d = kmBetween(a, b);
                const n = Math.max(1, Math.ceil(d / 3));
                for (let s = 0; s <= n; s++) {
                    const t = s / n;
                    const lat = a.lat + (b.lat - a.lat) * t;
                    const lng = a.lng + (b.lng - a.lng) * t;
                    if (!this.isWater(lat, lng)) continue;
                    const xy = this.toXY(lat, lng);
                    const k = `${xy.x},${xy.y}`;
                    let arr = cellHits.get(k);
                    if (!arr) { arr = []; cellHits.set(k, arr); }
                    if (!arr.some((h) => h.from === e.from && h.to === e.to)) {
                        arr.push({ from: e.from, to: e.to, pt: { lat, lng } });
                    }
                }
            }
        }

        const txy = this.toXY(target.lat, target.lng);
        const cos = Math.cos((target.lat * Math.PI) / 180);
        const R = 110; // ~360km 搜索半径
        const dist = new Map<string, number>();
        const parent = new Map<string, string>();
        const heap: Array<{ k: string; x: number; y: number; d: number }> = [];
        const push = (it: { k: string; x: number; y: number; d: number }) => {
            heap.push(it);
            let i = heap.length - 1;
            while (i > 0) {
                const p = (i - 1) >> 1;
                if (heap[p].d <= heap[i].d) break;
                [heap[p], heap[i]] = [heap[i], heap[p]];
                i = p;
            }
        };
        const pop = () => {
            const top = heap[0];
            const last = heap.pop()!;
            if (heap.length) {
                heap[0] = last;
                let i = 0;
                while (true) {
                    let s = i;
                    const l = 2 * i + 1, r = 2 * i + 2;
                    if (l < heap.length && heap[l].d < heap[s].d) s = l;
                    if (r < heap.length && heap[r].d < heap[s].d) s = r;
                    if (s === i) break;
                    [heap[s], heap[i]] = [heap[i], heap[s]];
                    i = s;
                }
            }
            return top;
        };

        const startK = `${txy.x},${txy.y}`;
        dist.set(startK, 0);
        push({ k: startK, x: txy.x, y: txy.y, d: 0 });
        const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];

        let bestCellCost = Infinity;
        const candidates: Array<{ k: string; cost: number; hit: CellHit }> = [];

        while (heap.length) {
            const cur = pop();
            if (cur.d > (dist.get(cur.k) ?? Infinity)) continue;
            // 找到首个正式海路格后，多放宽 5 格（约 16km）以优先挑到与出发港直连/顺路的边
            if (cur.d > bestCellCost + 5) break;
            const hits = cellHits.get(cur.k);
            if (hits) {
                if (cur.d < bestCellCost) bestCellCost = cur.d;
                for (const hit of hits) candidates.push({ k: cur.k, cost: cur.d, hit });
                if (!fromPortHint) break;
            }
            for (const [dx, dy] of dirs) {
                const nx = cur.x + dx, ny = cur.y + dy;
                if (Math.abs(nx - txy.x) > R || Math.abs(ny - txy.y) > R) continue;
                const water = this.isWaterXY(nx, ny);
                // 陆地施以 40x 重惩罚（只加代价不删边，避免 1–3km 窄海峡在 0.03° 栅格上被封死）
                let pen = water ? 1 : 40;
                if (water && dx !== 0 && dy !== 0 && (!this.isWaterXY(cur.x + dx, cur.y) || !this.isWaterXY(cur.x, cur.y + dy))) {
                    pen = 6;
                }
                const nd = cur.d + Math.hypot(dx * cos, dy) * pen;
                const nk = `${nx},${ny}`;
                if (nd < (dist.get(nk) ?? Infinity)) {
                    dist.set(nk, nd);
                    parent.set(nk, cur.k);
                    push({ k: nk, x: nx, y: ny, d: nd });
                }
            }
        }

        if (!candidates.length) return null;

        // 🔴 [2026-11-27 evt_0084] preferEdge 时已只扫该边；再剔切入点落在端点城／伊卡里亚 9 km 内者，避免登陆港误翻
        let pool = candidates;
        if (preferEdge) {
            if (!pool.length) return null;
            const avoidIds = new Set<string>([preferEdge[0], preferEdge[1], 'city_ikaria']);
            const avoidCities = CITIES_V2.filter((c) => avoidIds.has(c.id));
            const safe = pool.filter((c) =>
                avoidCities.every((city) => kmBetween(c.hit.pt, { lat: city.lat, lng: city.lng }) > 9),
            );
            if (!safe.length) return null;
            // 在安全点中取离战场最近（cost 最小），保证尾段尽量短且不贴港
            safe.sort((x, y) => x.cost - y.cost || kmBetween(x.hit.pt, target) - kmBetween(y.hit.pt, target));
            pool = safe;
        }

        // 综合「切入短段代价 + 若有 fromPortHint 时的纯海路顺路程度」挑最佳切入边
        let chosen = pool[0];
        if (fromPortHint && !preferEdge) {
            let bestScore = Infinity;
            for (const c of pool) {
                // 每格约 3.3km，把切入短段折算成公里，再叠加上从 fromPortHint 到该边近端点的纯海路距离
                const approachKm = c.cost * 3.3;
                let seaKm = 0;
                if (c.hit.from !== fromPortHint && c.hit.to !== fromPortHint) {
                    const p1 = roadRegistry.findSeaOnlyPath(fromPortHint, c.hit.from)?.totalDistance ?? Infinity;
                    const p2 = roadRegistry.findSeaOnlyPath(fromPortHint, c.hit.to)?.totalDistance ?? Infinity;
                    seaKm = Math.min(p1, p2);
                }
                const score = Number.isFinite(seaKm) ? seaKm + approachKm * 2 : Infinity;
                if (score < bestScore) {
                    bestScore = score;
                    chosen = c;
                }
            }
        }

        // 回溯：从海路切入点 → 海上战场
        const rawPts: LatLng[] = [chosen.hit.pt];
        let ck: string | undefined = parent.get(chosen.k);
        while (ck && ck !== startK) {
            const [sx, sy] = ck.split(',').map(Number);
            rawPts.push(this.toLatLng(sx, sy));
            ck = parent.get(ck);
        }
        rawPts.push(target);

        // 零增穿陆视线拉直：保持绝对不增加穿陆，同时压掉多余栅格锯齿
        const smooth: LatLng[] = [rawPts[0]];
        let i = 0;
        while (i < rawPts.length - 1) {
            let bestJ = i + 1;
            for (let j = rawPts.length - 1; j > i + 1; j--) {
                if (this.segLandKm(rawPts[i], rawPts[j]) === 0) {
                    bestJ = j;
                    break;
                }
            }
            smooth.push(rawPts[bestJ]);
            i = bestJ;
        }

        return {
            edge: [chosen.hit.from, chosen.hit.to],
            coords: smooth.map((p) => ({ lat: round4(p.lat), lng: round4(p.lng) })),
        };
    }
}
