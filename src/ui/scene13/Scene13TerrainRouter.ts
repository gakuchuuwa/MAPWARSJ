/**
 * 🔴 [2026-12-21 主人「水域会减速。士兵不是会绕道吗，怎么还往水里走？能绕就绕，除非走水更快，才下水」]
 * 野战地形代价寻路：全图按 64px 方格记「每像素耗时」（1 / 地形移速：水 0.35、林 0.7、沼 0.8、平地 1），
 * 对每个目标块（3×3 格）反向跑一次 Dijkstra 得到「从任一格走到目标的最短耗时」。
 * 兵要去某点时，比较「直线蹚过去的耗时」和「最快路线的耗时」：绕路更快才绕，否则照直走（含直接下水）。
 * 地形不变，结果整场缓存；墙门塌了（挡路件变了）由调用方重建。
 */
const CELL = 64;                 // 一格 64px：96px 时窄渡口两岸格都算成水，路线看不见渡口
const BLOCK = 3;                 // 目标按 3×3 格（192px）归块共用一张图
const MAX_FIELDS = 128;          // 最多缓存这么多张图（每张约 64KB）
const FIELDS_PER_FRAME = 1;      // 每帧最多新算一张（一张 2～5ms）；轮不到的兵保持原方向下一帧再算
const DETOUR_GAIN = 0.97;        // 绕路至少省 3% 才绕，免得为一点点树林来回拐
const LOOKAHEAD = 3;             // 沿最快路线往前看几格作为本段航点（看太远会抄近道切过湖角）
const WALL_COST = 60;            // 立着的墙段：绕远也别去撞
// 🔴 [2026-12-23 主人「这些士兵卡在城门这里出不来了」] 建筑单独定低价：一格 64px 比墙与民居之间的夹道还宽，建筑和墙同价时夹道整条算堵死 ⇒ 全队不走中圈城门、直奔中墙。建筑有碰撞，擦着边会自己滑开
const BUILDING_COST = 6;
const GATE_COST = 4;             // 敌方立着的城门：要砍一阵，但比哪段墙都便宜 ⇒ 攻城路线直奔最近的门

export class TerrainRouter {
    private readonly cols: number;
    private readonly rows: number;
    private readonly base: Float32Array;
    private readonly cost: Float32Array;
    private readonly fields = new Map<number, Float32Array>();
    private budget = FIELDS_PER_FRAME;
    private budgetSec = NaN;
    private readonly heapIdx: Int32Array;
    private readonly heapKey: Float64Array;

    constructor(
        private readonly x0: number,
        private readonly y0: number,
        width: number,
        height: number,
        /** 地形移速采样；传另一台寻路器则直接借它的地形底图（同一张图，晋级赛双方各一台、只是挡路件不同） */
        speedAt: ((x: number, y: number) => number) | TerrainRouter,
    ) {
        this.cols = Math.max(1, Math.ceil(width / CELL));
        this.rows = Math.max(1, Math.ceil(height / CELL));
        const n = this.cols * this.rows;
        this.base = speedAt instanceof TerrainRouter ? speedAt.base : new Float32Array(n);
        if (typeof speedAt === 'function') for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < this.cols; c++) {
                const x = x0 + (c + 0.5) * CELL, y = y0 + (r + 0.5) * CELL;
                // 格心加四角取最慢的：贴着水边的格也算慢，路线离岸留出一格，兵不会擦着湖边下水
                const h = CELL * 0.45;
                const v = Math.min(speedAt(x, y), speedAt(x - h, y - h), speedAt(x + h, y - h), speedAt(x - h, y + h), speedAt(x + h, y + h));
                this.base[r * this.cols + c] = 1 / Math.max(0.05, v);
            }
        }
        this.cost = this.base.slice();
        // 每格最多被 8 个邻格各压一次，外加起点
        this.heapIdx = new Int32Array(n * 8 + 1);
        this.heapKey = new Float64Array(n * 8 + 1);
    }

    /**
     * 挡路件（还立着的墙门、挂了碰撞的建筑 building）所在格：不是不可通行，只是代价高，路线优先绕开。换一批就清掉缓存的图。
     * open：这一方走得过的门（晋级赛自家要塞门），所在格恢复地形原价，盖过两侧墙件压到的格，路线就从门里穿。
     * 🔴 [2026-12-22 主人「士兵攻城的时候，不打城门，绕着城走」] enemyGates：敌方立着的门单独定低价。
     *    原来门和墙同价，路线挑「格子最薄的一段墙」钻 ⇒ 兵绕着城找那一段，一条都不走门（见 tools/check-tournament-siege-route.mts）。
     */
    setBlockers(
        list: ReadonlyArray<{ x: number; y: number; r: number; building?: boolean }>,
        open: ReadonlyArray<{ x: number; y: number; r: number }> = [],
        enemyGates: ReadonlyArray<{ x: number; y: number; r: number }> = [],
    ): void {
        this.cost.set(this.base);
        const each = (b: { x: number; y: number; r: number }, fn: (i: number) => void): void => {
            const c0 = Math.max(0, Math.floor((b.x - b.r - this.x0) / CELL)), c1 = Math.min(this.cols - 1, Math.floor((b.x + b.r - this.x0) / CELL));
            const r0 = Math.max(0, Math.floor((b.y - b.r - this.y0) / CELL)), r1 = Math.min(this.rows - 1, Math.floor((b.y + b.r - this.y0) / CELL));
            for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) fn(r * this.cols + c);
        };
        for (const b of list) each(b, (i) => { this.cost[i] = Math.max(this.cost[i], b.building ? BUILDING_COST : WALL_COST); });
        for (const b of enemyGates) each(b, (i) => { this.cost[i] = GATE_COST; });
        for (const b of open) each(b, (i) => { this.cost[i] = this.base[i]; });
        this.fields.clear();
    }

    private cellOf(x: number, y: number): number {
        const c = Math.min(this.cols - 1, Math.max(0, Math.floor((x - this.x0) / CELL)));
        const r = Math.min(this.rows - 1, Math.max(0, Math.floor((y - this.y0) / CELL)));
        return r * this.cols + c;
    }

    /** 直线走过去的耗时（像素 × 每像素耗时，按半格采样） */
    straightCost(ax: number, ay: number, bx: number, by: number): number {
        const d = Math.hypot(bx - ax, by - ay);
        const n = Math.max(1, Math.ceil(d / (CELL / 2)));
        let sum = 0;
        for (let i = 0; i < n; i++) {
            const t = (i + 0.5) / n;
            sum += this.cost[this.cellOf(ax + (bx - ax) * t, ay + (by - ay) * t)];
        }
        return sum * d / n;
    }

    /** 目标块的最短耗时图；本帧算图名额用完返回 null */
    private fieldFor(bx: number, by: number, sec: number): Float32Array | null {
        const g = this.cellOf(bx, by);
        const gc = g % this.cols, gr = (g / this.cols) | 0;
        const bc = Math.floor(gc / BLOCK), br = Math.floor(gr / BLOCK);
        const key = br * 4096 + bc;
        const hit = this.fields.get(key);
        if (hit) {
            this.fields.delete(key);
            this.fields.set(key, hit);   // 最近用过的挪到末尾（LRU）
            return hit;
        }
        if (sec !== this.budgetSec) { this.budgetSec = sec; this.budget = FIELDS_PER_FRAME; }
        if (this.budget <= 0) return null;
        this.budget--;
        const seedC = Math.min(this.cols - 1, bc * BLOCK + 1), seedR = Math.min(this.rows - 1, br * BLOCK + 1);
        const f = this.dijkstra(seedR * this.cols + seedC);
        if (this.fields.size >= MAX_FIELDS) this.fields.delete(this.fields.keys().next().value!);
        this.fields.set(key, f);
        return f;
    }

    // 🔴 距离与堆键一律双精度、每格只出堆一次：曾用 Float32 存距离，回读值比新算的双精度略大 ⇒ 同一格反复入堆、成倍增殖，堆溢出死循环（敌军压到要塞墙下时卡死）
    private dijkstra(seed: number): Float32Array {
        const { cols, rows, cost, heapIdx: hi, heapKey: hk } = this;
        const dist = new Float64Array(cols * rows).fill(Infinity);
        const done = new Uint8Array(cols * rows);
        let size = 0;
        const push = (i: number, k: number): void => {
            let p = size++;
            while (p > 0) {
                const q = (p - 1) >> 1;
                if (hk[q] <= k) break;
                hi[p] = hi[q]; hk[p] = hk[q]; p = q;
            }
            hi[p] = i; hk[p] = k;
        };
        const pop = (): number => {
            const top = hi[0];
            const li = hi[--size], lk = hk[size];
            let p = 0;
            for (;;) {
                let c = 2 * p + 1;
                if (c >= size) break;
                if (c + 1 < size && hk[c + 1] < hk[c]) c++;
                if (hk[c] >= lk) break;
                hi[p] = hi[c]; hk[p] = hk[c]; p = c;
            }
            hi[p] = li; hk[p] = lk;
            return top;
        };
        dist[seed] = 0;
        push(seed, 0);
        const D = CELL * Math.SQRT2;
        while (size > 0) {
            const k = hk[0];
            const i = pop();
            if (done[i]) continue;
            done[i] = 1;
            const c = i % cols, r = (i / cols) | 0;
            for (let dr = -1; dr <= 1; dr++) {
                const nr = r + dr;
                if (nr < 0 || nr >= rows) continue;
                for (let dc = -1; dc <= 1; dc++) {
                    if (!dr && !dc) continue;
                    const nc = c + dc;
                    if (nc < 0 || nc >= cols) continue;
                    const j = nr * cols + nc;
                    if (done[j]) continue;
                    const nd = k + (dr && dc ? D : CELL) * (cost[i] + cost[j]) * 0.5;
                    if (nd < dist[j]) { dist[j] = nd; push(j, nd); }
                }
            }
        }
        return Float32Array.from(dist);   // 缓存按单精度存，省一半内存；steer 只比大小
    }

    /**
     * 从 A 去 B：直线不经慢地形、或直线本来就最快 ⇒ 返回 null（照直走）；
     * 绕路更快 ⇒ 返回沿最快路线前方几格的航点；本帧没名额算图 ⇒ 返回 undefined（调用方用旧办法）。
     * detouring：这个兵正在绕路 ⇒ 只要绕路不比直走慢就继续绕，免得两条路差不多快时每次重算都换一条、来回转身。
     */
    steer(ax: number, ay: number, bx: number, by: number, sec: number, detouring = false): { x: number; y: number } | null | undefined {
        const d = Math.hypot(bx - ax, by - ay);
        const straight = this.straightCost(ax, ay, bx, by);
        if (straight <= d * 1.001) return null;   // 一路平地
        const f = this.fieldFor(bx, by, sec);
        if (!f) return undefined;
        const c0 = this.cellOf(ax, ay);
        let ci = c0;
        // 起点到所在格中心的那一小段也要算上，免得格内取整把直线判输
        const cx = this.x0 + (ci % this.cols + 0.5) * CELL, cy = this.y0 + (((ci / this.cols) | 0) + 0.5) * CELL;
        const best = f[ci] + Math.hypot(cx - ax, cy - ay) * this.cost[ci];
        if (!(best < straight * (detouring ? 1 : DETOUR_GAIN))) return null;
        const { cols, rows, cost } = this;
        const D = CELL * Math.SQRT2;
        for (let s = 0; s < LOOKAHEAD; s++) {
            const c = ci % cols, r = (ci / cols) | 0;
            let next = -1, nv = Infinity;
            for (let dr = -1; dr <= 1; dr++) {
                const nr = r + dr;
                if (nr < 0 || nr >= rows) continue;
                for (let dc = -1; dc <= 1; dc++) {
                    if (!dr && !dc) continue;
                    const nc = c + dc;
                    if (nc < 0 || nc >= cols) continue;
                    const j = nr * cols + nc;
                    const v = f[j] + (dr && dc ? D : CELL) * (cost[ci] + cost[j]) * 0.5;
                    if (f[j] < f[ci] && v < nv) { nv = v; next = j; }   // 只往更接近目标的格走
                }
            }
            if (next < 0) break;
            // 直奔那一格会蹭到墙（比沿路线走贵出一大截）⇒ 停在前一格，拐过去再看
            if (s > 0 && this.straightCost(ax, ay, this.x0 + (next % cols + 0.5) * CELL, this.y0 + (((next / cols) | 0) + 0.5) * CELL) > f[c0] - f[next] + CELL * 4) break;
            ci = next;
        }
        return { x: this.x0 + (ci % cols + 0.5) * CELL, y: this.y0 + (((ci / cols) | 0) + 0.5) * CELL };
    }
}
