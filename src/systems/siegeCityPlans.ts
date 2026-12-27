/**
 * 战术攻城战守方据点的城内布局（大城 / 中城 / 城寨 / 游牧营地）。
 *
 * 🔴 [2026-12-27 主人令「优化下战术模式中，守方的城寨，小城，中城，大城，险要的样式。位置依然在中间」
 *    「要符合历史。注意游牧」「设计的一定要大，感觉整个地图都是攻城战」]
 *   · 大城＝外郭套内城：衙署、城堡在内城，街坊、市场、寺院在外郭；东亚内城偏北，其余居中；
 *   · 中城＝一圈城墙，城堡带前庭居中，四角分市场、寺院、军营、作坊；
 *   · 小城＝一圈城墙，按文化各有各的城市格局，见 siegeTownPlans；
 *   · 城寨＝一圈木栅，十字街交在中间的空场，四片里房屋成排，寨主屋、营房、马圈、粮仓各在一片，寨外插拒马；
 *   · 游牧＝大帐居中，毡帐一圈圈围着，圈里留空地；半游牧城一半街坊、一半帐圈。
 *   险要另用晋级赛三层要塞（tournamentFortLayout）。
 *
 * 坐标是等轴格、相对圈心：a 朝右下、b 朝左下。占地单数的建筑中心落在 .5，双数的落在整数。
 * main 前 9 栋是出兵口（第 1 栋在城心）；aux 是会射箭、可攻打的塔和房；decor 只做画面。
 */
export type SiegePlanKind = 'big_city' | 'medium_city' | 'stockade';
export interface PlanBuilding { b: string; age: string; a: number; bb: number }
/** 摆设：素材名与战场装饰同一套前缀（BATTLEFIELD: / RESOURCE: / TRADE:） */
export interface PlanProp { asset: string; a: number; bb: number; scale: number; flip?: boolean; flat?: boolean }
export interface SiegeCityPlan {
    /** 外圈每段墙格数（角到角 2·seg + 5） */
    seg: number;
    /** 内城：每段墙格数与圈心偏移（格） */
    inner?: { seg: number; a: number; bb: number };
    main: PlanBuilding[];
    aux: PlanBuilding[];
    decor: PlanBuilding[];
    props: PlanProp[];
    /** 城内地面底图，缺省用该文化通用的 */
    ground?: string;
    /** 街道、广场、菜园：贴图名与格坐标的 SVG 图形（x＝a，y＝bb） */
    paths?: Array<{ tile: string; svg: string }>;
}

export const SIEGE_CITY_SEG: Readonly<Record<SiegePlanKind, number>> = { big_city: 23, medium_city: 21, stockade: 17 };
/** 大城内城每段墙格数（角到角 21 格） */
const BIG_CITY_INNER_SEG = 8;

/** 占地边长（格），同 DE */
export function planFootprint(b: string): number {
    if (/TOWER|OUTPOST/.test(b)) return 1;
    if (/^(CASTLE|TOWN_CENTER|DARK_TOWN_CENTER_AGE1|MARKET|UNIVERSITY|SIEGE_WORKSHOP)$/.test(b)) return 4;
    if (/^YURT_[HL]$|^(BARRACKS|STABLE|ARCHERY_RANGE|BLACKSMITH|MONASTERY|SETTLEMENT|CAMP_\w+|DARK_BARRACKS_AGE1|DARK_SETTLEMENT_AGE1|GREEK_WAR_TENT)$/.test(b)) return 3;
    return 2;
}

interface PlanOptions {
    kind: SiegePlanKind;
    rnd: () => number;
    /** 城心建筑：CASTLE＝该文化城堡 */
    center: string;
    /** 东亚城：内城偏北（画面上方） */
    northCourt?: boolean;
    /** settled＝定居；mixed＝半街坊半毡帐；nomad＝全毡帐 */
    life: 'settled' | 'mixed' | 'nomad';
    /** 街坊横平竖直（东亚里坊、希腊罗马方格街）；否则街屋疏密不齐 */
    regular?: boolean;
    /** 城寨屋舍：本文化 / 棚屋的完整素材名 */
    huts?: readonly string[];
}

const TENTS = ['YURT_E', 'YURT_F', 'YURT_G', 'YURT_I', 'YURT_J', 'YURT_K'];

export function siegeCityPlan(o: PlanOptions): SiegeCityPlan {
    if (o.kind === 'stockade') return stockadePlan(o);
    const { rnd, kind } = o;
    const seg = SIEGE_CITY_SEG[kind], half = seg + 2.5;
    const plan: SiegeCityPlan = { seg, main: [], aux: [], decor: [], props: [] };
    const placed: Array<{ a0: number; a1: number; b0: number; b1: number }> = [];
    const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)];
    const shuffle = <T>(list: readonly T[]): T[] => {
        const out = [...list];
        for (let k = out.length - 1; k > 0; k--) { const r = Math.floor(rnd() * (k + 1)); [out[k], out[r]] = [out[r], out[k]]; }
        return out;
    };
    const age = kind === 'big_city' ? 'AGE4' : 'AGE3';
    const houseAge = 'AGE3';
    const tent = (): string => pick(TENTS);

    // 内城墙圈：墙线两侧各留一格半通道，内城四门正对的街也空着
    const inner = kind === 'big_city' && o.life !== 'nomad'
        ? { seg: BIG_CITY_INNER_SEG, a: o.northCourt ? -8 : 0, bb: o.northCourt ? -8 : 0 }
        : undefined;
    plan.inner = inner;
    const innerHalf = inner ? inner.seg + 2.5 : 0;

    /** 能不能放：离外墙两格、不占四门大街、不压内城墙和它的门前街、不与别的建筑重叠 */
    const free = (a: number, bb: number, size: number, gap = 0, street = 2): boolean => {
        const h = size / 2, a0 = a - h, a1 = a + h, b0 = bb - h, b1 = bb + h;
        if (Math.max(Math.abs(a0), Math.abs(a1), Math.abs(b0), Math.abs(b1)) > half - 2) return false;
        if (a0 < street && a1 > -street || b0 < street && b1 > -street) {
            // 内城里的城堡、殿宇可以坐在轴线上
            if (!inner || Math.max(Math.abs(a - inner.a), Math.abs(bb - inner.bb)) + h > innerHalf - 1.5) return false;
        }
        if (inner) {
            const da0 = a0 - inner.a, da1 = a1 - inner.a, db0 = b0 - inner.bb, db1 = b1 - inner.bb;
            const outside = da0 >= innerHalf + 1.5 || da1 <= -innerHalf - 1.5 || db0 >= innerHalf + 1.5 || db1 <= -innerHalf - 1.5;
            const within = da0 >= -innerHalf + 1.5 && da1 <= innerHalf - 1.5 && db0 >= -innerHalf + 1.5 && db1 <= innerHalf - 1.5;
            if (!outside && !within) return false;
            if (da0 < 2 && da1 > -2 || db0 < 2 && db1 > -2) {
                const centre = Math.abs(a - inner.a) < 0.1 && Math.abs(bb - inner.bb) < 0.1;
                if (!centre) return false;
            }
        }
        return placed.every(p => a0 >= p.a1 + gap || a1 <= p.a0 - gap || b0 >= p.b1 + gap || b1 <= p.b0 - gap);
    };
    const put = (list: PlanBuilding[], b: string, a: number, bb: number, bAge = age, force = false, gap = 0): boolean => {
        const size = planFootprint(b);
        if (!force && !free(a, bb, size, gap)) return false;
        const h = size / 2;
        placed.push({ a0: a - h, a1: a + h, b0: bb - h, b1: bb + h });
        list.push({ b, age: bAge, a, bb });
        return true;
    };
    /** 建筑中心吸附到格：单数占地落 .5，双数落整数 */
    const snap = (v: number, size: number): number => size % 2 ? Math.floor(v) + 0.5 : Math.round(v);
    /** 就近找空位放大建筑 */
    const settle = (list: PlanBuilding[], b: string, a: number, bb: number, gap = 1): void => {
        const size = planFootprint(b);
        const spots: Array<[number, number, number]> = [];
        for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) spots.push([i, j, Math.hypot(i, j)]);
        spots.sort((p, q) => p[2] - q[2]);
        for (const [i, j] of spots) if (put(list, b, snap(a + i, size), snap(bb + j, size), age, false, gap)) return;
    };

    const corners = shuffle([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const);

    if (o.life === 'nomad') {
        nomadCamp(0, 0, half - 3, true);
        return plan;
    }

    // ── 城心 ──
    const heartA = inner?.a ?? 0, heartB = inner?.bb ?? 0;
    put(plan.main, o.center, heartA, heartB, age, true);

    // ── 官署、军营、市场、寺院 ──
    if (kind === 'big_city') {
        // 内城：城堡两侧是大学（官学）和兵营，四角箭塔
        const [ia, ib] = [inner!.a, inner!.bb];
        const side = rnd() < 0.5 ? 1 : -1;
        put(plan.main, 'UNIVERSITY', ia + side * 6, ib - 6, age);
        put(plan.main, 'BARRACKS', ia - side * 5.5, ib - 5.5, age);
        put(plan.main, 'STABLE', ia + side * 5.5, ib + 5.5, age);
        put(plan.main, 'BLACKSMITH', ia - side * 5.5, ib + 5.5, age);
        for (const s of [-1, 1]) for (const t of [-1, 1]) put(plan.aux, 'TOWER', ia + s * 8.5, ib + t * 8.5, age, true);
        // 外郭：市场临十字街，寺院、作坊、城镇中心各占一坊
        const far = half - 9;
        const wards = o.northCourt
            ? shuffle([[1, 1, 7], [1, 1, 16], [-1, 1, 14], [1, -1, 14]])
            : corners.map(([sa, sb]) => [sa, sb, far]);
        ['MARKET', 'MONASTERY', 'TOWN_CENTER', 'SIEGE_WORKSHOP'].forEach((b, k) => settle(plan.main, b, wards[k][0] * wards[k][2], wards[k][1] * wards[k][2]));
    } else {
        for (const [k, b] of ['MARKET', 'MONASTERY', 'BARRACKS', 'BLACKSMITH'].entries()) settle(plan.main, b, corners[k][0] * 7, corners[k][1] * 7);
        for (const [k, b] of ['TOWN_CENTER', 'UNIVERSITY', 'STABLE', 'ARCHERY_RANGE'].entries()) settle(plan.main, b, corners[k][0] * 14, corners[k][1] * 14);
    }
    if (o.life === 'mixed') {
        // 半游牧城：靠一边两坊住毡帐，帐圈中间是牲口空地
        const r = kind === 'big_city' ? 5.6 : 5;
        const at = half - 2 - r;
        const north = [[-1, 1], [1, -1]];
        for (const [sa, sb] of north) nomadCamp(sa * at, sb * at, r, false);
    }
    fillMain();

    // ── 箭塔：外郭四门内两侧、四角 ──
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
        put(plan.aux, 'TOWER', s * (half - 3), t * 2.5, houseAge, true);
        put(plan.aux, 'TOWER', t * 2.5, s * (half - 3), houseAge, true);
        put(plan.aux, 'TOWER', s * (half - 3), t * (half - 3), houseAge, true);
    }

    streets();
    return plan;

    /** 出兵口凑满 9 个：不够的用临街民居、毡帐补 */
    function fillMain(): void {
        const extra = ['MILL', 'HOUSE', 'HOUSE', 'HOUSE', 'HOUSE'];
        for (let k = 0; plan.main.length < 9 && k < 12; k++) {
            const [sa, sb] = corners[k % 4];
            const at = half - 5;
            settle(plan.main, extra[k % extra.length], sa * at, sb * (k % 2 ? 4 : at), 0);
        }
        plan.main.length = Math.min(9, plan.main.length);
    }

    /** 民居：两排背靠背成一条街坊，坊与坊之间留两格巷子 */
    function streets(): void {
        const reach = Math.floor(half - 3), full = o.regular ? 0.94 : 0.8;
        // 街坊沿哪条轴排，每个象限随机一次
        const alongA = [rnd() < 0.5, rnd() < 0.5, rnd() < 0.5, rnd() < 0.5];
        for (let q = 0; q < 4; q++) {
            const sa = q & 1 ? 1 : -1, sb = q & 2 ? 1 : -1;
            const lane = o.regular ? alongA[0] : alongA[q];
            for (let row = 3; row <= reach; row += 6) for (const back of [0, 2]) {
                for (let u = 3; u <= reach; u += 2) {
                    // 每四户一条横巷
                    if ((u - 3) % 10 === 8) continue;
                    const v = row + back;
                    if (v > reach || rnd() > full) continue;
                    const a = sa * (lane ? u : v), bb = sb * (lane ? v : u);
                    const facing = Math.min(Math.abs(a), Math.abs(bb)) === 3;
                    // 临大街的民居隔几户驻弓手，其余只做画面
                    const armed = facing && (u - 3) % 8 === 0;
                    put(armed ? plan.aux : plan.decor, 'HOUSE', a, bb, houseAge);
                }
            }
        }
    }

    /** 毡帐圈：中间空地，帐门朝里一圈圈围着，四面留出入口 */
    function nomadCamp(ca: number, cb: number, radius: number, whole: boolean): void {
        if (whole) put(plan.main, 'YURT_L', 0.5, 0.5, 'AGE3', true);
        else {
            const size = 3;
            put(plan.main, 'YURT_H', snap(ca, size), snap(cb, size), houseAge);
        }
        const rings: number[] = [];
        for (let r = radius - 1; r >= (whole ? 6 : 4); r -= whole ? 4.6 : 3.4) rings.push(r);
        if (!rings.length) rings.push(radius - 1);
        rings.reverse().forEach((r, ri) => {
            const count = Math.floor(2 * Math.PI * r / (whole ? 3.4 : 3));
            const phase = rnd() * 0.3;
            for (let k = 0; k < count; k++) {
                const t = (k + phase) / count * Math.PI * 2;
                const big = whole && ri === 0 && k % Math.max(1, Math.floor(count / 4)) === 0;
                const b = big ? 'YURT_H' : tent(), size = planFootprint(b);
                const a = snap(ca + Math.cos(t) * r, size), bb = snap(cb + Math.sin(t) * r, size);
                const isPort = plan.main.length < 9 && (whole ? k % Math.max(1, Math.floor(count / 4)) === 0 : k === 0);
                put(isPort ? plan.main : k % 5 === 2 && whole ? plan.aux : plan.decor, b, a, bb, 'AGE3');
            }
        });
    }
}

/**
 * 城寨，39 格见方。
 * 定居的寨子中间不放建筑：特瑞堡式环堡是两条路在正中相交、房屋分四片；比斯库平是沿墙一圈路、房屋成排，也没有首领大屋。
 * 全毡帐的漠北营地照古列延：大帐居中，毡帐一圈圈围着，最外一圈是大车，四角圈养牲口。
 */
function stockadePlan(o: PlanOptions): SiegeCityPlan {
    const { rnd } = o;
    const seg = SIEGE_CITY_SEG.stockade, half = seg + 2.5;
    const plan: SiegeCityPlan = { seg, main: [], aux: [], decor: [], props: [] };
    const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)];
    const taken: Array<[number, number, number]> = [];
    const clear = (a: number, bb: number, h: number): boolean => taken.every(([x, y, r]) => Math.abs(a - x) >= h + r || Math.abs(bb - y) >= h + r);
    const put = (list: PlanBuilding[], b: string, a: number, bb: number): boolean => {
        const h = planFootprint(b) / 2;
        if (!clear(a, bb, h)) return false;
        taken.push([a, bb, h]);
        list.push({ b, age: 'AGE1', a, bb });
        return true;
    };
    const prop = (asset: string, a: number, bb: number, scale = 1, more: Partial<PlanProp> = {}): void => { plan.props.push({ asset, a, bb, scale, ...more }); };
    /** 牲口圈：4×4 围栏草场 */
    const pasture = (a: number, bb: number): void => { taken.push([a, bb, 2]); prop('RESOURCE:PASTURE_SUMMER', a, bb, 1, { flat: true }); };
    /** 寨外拒马：沿寨墙外两格半一排，四门正对的路空着 */
    const stakes = (): void => {
        for (const s of [-1, 1]) for (let u = -half; u <= half; u += 1.5) {
            if (Math.abs(u) < 4 || rnd() < 0.12) continue;
            const off = s * (half + 2.6 + rnd() * 0.5);
            prop('BATTLEFIELD:STAKE_BARRICADE', off, u, 1);
            prop('BATTLEFIELD:STAKE_BARRICADE', u, off, 1, { flip: true });
        }
    };

    if (o.life === 'nomad') {
        const cell = (v: number, size: number): number => size % 2 ? Math.floor(v) + 0.5 : Math.round(v);
        put(plan.main, 'YURT_L', 0.5, 0.5);
        // 近卫四帐，再往外两圈部众；四门正对的路空着
        const ring = (r: number, count: number, tents: readonly string[], lane: number, ports: number): void => {
            const phase = 0.5;
            for (let k = 0; k < count; k++) {
                const t = (k + phase) / count * Math.PI * 2;
                const b = pick(tents), size = planFootprint(b);
                const a = cell(Math.cos(t) * r, size), bb = cell(Math.sin(t) * r, size);
                if (Math.min(Math.abs(a), Math.abs(bb)) < lane) continue;
                const port = plan.main.length < 9 && k % Math.max(1, Math.round(count / ports)) === 0;
                put(port ? plan.main : k % 3 === 1 ? plan.aux : plan.decor, b, a, bb);
            }
        };
        ring(5.6, 4, ['YURT_H'], 2, 4);
        ring(9, 20, TENTS, 2, 4);
        ring(12.2, 28, TENTS, 2, 4);
        ring(15.3, 36, TENTS, 2, 0);
        // 大车首尾相接围成一圈
        for (let k = 0; k < 44; k++) {
            const t = (k + 0.5) / 44 * Math.PI * 2, a = Math.cos(t) * 17.4, bb = Math.sin(t) * 17.4;
            if (Math.min(Math.abs(a), Math.abs(bb)) < 2.4) continue;
            // 车头顺着圆周走
            const sx = (-Math.sin(t) - Math.cos(t)) * 2, sy = Math.cos(t) - Math.sin(t);
            const dir = ((Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) % 8) + 8) % 8;
            prop(`TRADE:TRADE_CART_ORIE_EMPTY/move_${(dir + 6) % 8}`, a, bb, 1);
        }
        for (const s of [-1, 1]) for (const t of [-1, 1]) pasture(s * 15.5, t * 15.5);
        return plan;
    }

    const huts = o.huts ?? ['HUT_A'];
    // 每片由五行五列房位拼成，5～7、11～13 是巷子；靠近中央的一格让给空场
    const lines = [4, 8, 10, 14, 16];
    const themes = o.life === 'mixed' ? ['hall', 'tents', 'horse', 'tents'] : ['hall', 'camp', 'horse', 'grain'];
    if (o.life !== 'mixed') for (let k = 3; k > 0; k--) { const r = Math.floor(rnd() * (k + 1)); [themes[k], themes[r]] = [themes[r], themes[k]]; }
    else if (rnd() < 0.5) themes.push(themes.shift()!);
    const quarters = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
    const each = (theme: string, run: (at: (list: PlanBuilding[], b: string, u: number, v: number) => boolean, sa: number, sb: number) => void): void =>
        quarters.forEach(([sa, sb], k) => { if (themes[k] === theme) run((list, b, u, v) => put(list, b, sa * u, sb * v), sa, sb); });
    each('hall', (at) => { at(plan.main, o.center, 9, 9); if (o.life === 'mixed') at(plan.main, 'CAMP_BARRACKS', 15.5, 15.5); });
    each('camp', (at, sa, sb) => {
        at(plan.main, 'CAMP_BARRACKS', 9.5, 9.5);
        at(plan.main, 'CAMP_ARCHERY_RANGE', 15.5, 15.5);
        prop('BARRELS', sa * 12, sb * 8);
    });
    each('horse', (at, sa, sb) => {
        at(plan.main, 'CAMP_STABLE', 9.5, 9.5);
        pasture(sa * 15, sb * 15);
        pasture(sa * 9, sb * 15);
    });
    each('grain', (at, sa, sb) => {
        at(plan.main, 'DARK_MILL_AGE1', 8, 8);
        prop('BARRELS', sa * 10, sb * 8);
        prop('BARRELS', sa * 8.4, sb * 10);
        prop('BARRELS', sa * 10.3, sb * 10.2);
        taken.push([sa * 10, sb * 9, 1.9]);
    });
    // 帐圈：头人大帐居中，毡帐围两圈
    each('tents', (at) => {
        at(plan.main, 'YURT_H', 10.5, 10.5);
        for (const [r, count] of [[4.4, 9], [7.2, 16]]) for (let k = 0; k < count; k++) {
            const t = (k + 0.3) / count * Math.PI * 2;
            const u = Math.round(10.5 + Math.cos(t) * r), v = Math.round(10.5 + Math.sin(t) * r);
            if (Math.min(u, v) < 3 || Math.max(u, v) > 16 || (u < 6 && v < 6)) continue;
            at(k % 4 === 0 && plan.main.length < 7 ? plan.main : plan.decor, pick(TENTS), u, v);
        }
    });
    quarters.forEach(([sa, sb], k) => {
        // 门里两侧、寨角的哨楼
        for (const [u, v] of [[17.5, 2.5], [2.5, 17.5], [17.5, 17.5]]) put(plan.aux, 'OUTPOST', sa * u, sb * v);
        if (themes[k] === 'tents') return;
        for (const u of lines) for (const v of lines) {
            if (u === 4 && v === 4) continue;
            // 临空场的几户是出兵口，临大街的隔一户驻弓手，其余只做画面
            const front = Math.min(u, v) === 4;
            const list = front && Math.max(u, v) === 8 && plan.main.length < 9 ? plan.main : front && Math.max(u, v) % 4 === 0 ? plan.aux : plan.decor;
            if (list === plan.decor && rnd() < 0.1) continue;
            put(list, pick(huts), sa * u, sb * v);
        }
    });
    // 空场四角的火把
    for (const s of [-1, 1]) for (const t of [-1, 1]) prop('BATTLEFIELD:TORCH_A', s * 5, t * 5);
    stakes();
    return plan;
}
