/**
 * 战术攻城战守方据点的城内布局公共类型、城寨布局与本机 MOD 建筑套系解析。
 *
 * 🔴 [2026-12-27 主人令「优化下战术模式中，守方的城寨，小城，中城，大城，险要的样式。位置依然在中间」
 *    「要符合历史。注意游牧」「设计的一定要大，感觉整个地图都是攻城战」]
 *   · 中城＝按 69 文化分置，见 siegeMediumPlans；
 *   · 小城＝一圈城墙，按文化各有各的城市格局，见 siegeTownPlans；
 *   · 城寨＝一圈木栅，十字街交在中间的空场，四片里房屋成排，寨主屋、营房、马圈、粮仓各在一片，寨外插拒马；
 *   · 游牧＝大帐居中，毡帐一圈圈围着，圈里留空地；半游牧城一半街坊、一半帐圈。
 *   险要沿用三层要塞的内城与中圈，外栅按险要尺寸排。漠北险要用同尺寸的单圈毡帐营。
 *
 * 坐标是等轴格、相对圈心：a 朝右下、b 朝左下。占地单数的建筑中心落在 .5，双数的落在整数。
 * main 前 9 栋是出兵口（第 1 栋在城心）；main、aux 会射箭、打得坏；decor 不射箭、打不坏。两边各占一半，排完由 siegeGarrison 统一分。
 */
import { DE_SPRITE_BOX_W } from './battlefield/deSpriteSizes';

export type SiegePlanKind = 'big_city' | 'medium_city' | 'pass' | 'small_city' | 'stockade';
/** great＝大型箭塔：同一张塔图放大，占两格见方，见 siegeGarrison */
export interface PlanBuilding { b: string; age: string; a: number; bb: number; great?: boolean }
/** 摆设：素材名与战场装饰同一套前缀（BATTLEFIELD: / RESOURCE: / TRADE:） */
export interface PlanProp { asset: string; a: number; bb: number; scale: number; flip?: boolean; flat?: boolean }
export interface SiegeCityPlan {
    /** 外圈每段墙格数（角到角 2·seg + 5） */
    seg: number;
    /** 内城墙圈：每段墙格数与圈心偏移（格，必须为整数）；大城可有几圈 */
    inners?: Array<{ seg: number; segJ?: number; a: number; bb: number }>;
    main: PlanBuilding[];
    aux: PlanBuilding[];
    decor: PlanBuilding[];
    props: PlanProp[];
    /** 城内地面底图，缺省用该文化通用的 */
    ground?: string;
    /** 不铺城内整片地面底图（纯游牧营地） */
    noGround?: boolean;
    /** 外墙改用木栅（纯游牧漠北大营） */
    palisadeWall?: boolean;
    /** 城里没建房、没铺路、没有水的空地；战术按当地植被和季节在这里补树、堆货 */
    spots?: Array<[a: number, bb: number]>;
    /** 街道、广场、菜园、水道：贴图名与格坐标的 SVG 图形（x＝a，y＝bb） */
    paths?: Array<{ tile: string; svg: string }>;
}

/** 在空地里随机挑几处，互相隔开，离桥头远一些 */
export function planFreeSpots(
    plan: SiegeCityPlan, rnd: () => number, edge: number,
    clear: (x0: number, x1: number, y0: number, y1: number) => boolean,
    world: (x: number, y: number) => [number, number],
): Array<[number, number]> {
    const out: Array<[number, number]> = [];
    const bridges = plan.props.filter((p) => p.asset.startsWith('BRIDGE:'));
    for (let k = 0; k < 1600 && out.length < 44; k++) {
        const x = (rnd() * 2 - 1) * (edge - 1), y = (rnd() * 2 - 1) * (edge - 1);
        if (!clear(x - 0.6, x + 0.6, y - 0.6, y + 0.6)) continue;
        const [a, bb] = world(x, y);
        if (out.some(([p, q]) => Math.hypot(p - a, q - bb) < 2.4)) continue;
        if (bridges.some((p) => Math.hypot(p.a - a, p.bb - bb) < 3.2)) continue;
        out.push([a, bb]);
    }
    return out;
}

/** 战术据点最外圈每段墙格数。角到角 2 × seg + 5，五档边长依次为 55、47、45、43、39 格。 */
export const SIEGE_CITY_SEG: Readonly<Record<SiegePlanKind, number>> = {
    big_city: 25, medium_city: 21, pass: 20, small_city: 19, stockade: 17,
};

/** 本机「Rome at War」模组建筑前缀：只在战术预览/本机使用，严禁写入线上战略表 */
export type SiegeModPrefix = 'EGYPT' | 'BABYLON' | 'ROMAN' | 'CELTIC';

const MOTHER_DEFAULT_CASTLES = new Set(['ORIE_CASTLE_AGE3', 'PERSIAN_CASTLE_AGE3', 'MEDI_CASTLE_AGE3']);

/** 按文化与年份决定使用的本机 MOD 建筑前缀（单一口径） */
export function resolveSiegeModPrefix(buildingStyle?: string, year?: number | null): SiegeModPrefix | null {
    if (buildingStyle === 'EGYPT' && (year == null || year < 640)) return 'EGYPT';
    if (buildingStyle === 'BABYLON' && (year == null || year < 640)) return 'BABYLON';
    if (buildingStyle === 'ROMA' && (year == null || year < 600)) return 'ROMAN';
    if (buildingStyle === 'CELTS' && (year == null || year < 1100)) return 'CELTIC';
    return null;
}

/** 仅当原城堡为母体默认城堡时，替换为对应的 MOD 专属城堡 */
export function resolveSiegeCastle(
    buildingStyle: string | undefined,
    year: number | null | undefined,
    fallbackCastle: string | null,
): string | null {
    if (!fallbackCastle) return null;
    const mod = resolveSiegeModPrefix(buildingStyle, year);
    if (!mod || !MOTHER_DEFAULT_CASTLES.has(fallbackCastle)) return fallbackCastle;
    const dir = `${mod}_CASTLE_AGE3`;
    return DE_SPRITE_BOX_W[dir] ? dir : fallbackCastle;
}

/** 将计划中的通用建筑名替换为对应本机 MOD 完整目录名（存在才替换；已带时代后缀的不动） */
export function applySiegeModBuildings(
    plan: SiegeCityPlan,
    buildingStyle?: string,
    year?: number | null,
): SiegeCityPlan {
    const mod = resolveSiegeModPrefix(buildingStyle, year);
    if (!mod) return plan;
    const replaceList = (list: PlanBuilding[]): void => {
        for (const p of list) {
            if (/_AGE[1234]$/.test(p.b)) continue;
            const exact = `${mod}_${p.b}_${p.age}`;
            if (DE_SPRITE_BOX_W[exact]) { p.b = exact; continue; }
            if (mod === 'CELTIC') {
                const age2 = `${mod}_${p.b}_AGE2`;
                if (DE_SPRITE_BOX_W[age2]) p.b = age2;
            }
        }
    };
    replaceList(plan.main);
    replaceList(plan.aux);
    replaceList(plan.decor);
    return plan;
}

/** 占地边长（格），同 DE */
export function planFootprint(b: string): number {
    if (/TOWER|OUTPOST/.test(b)) return 1;
    if (/^(CASTLE|TOWN_CENTER|DARK_TOWN_CENTER_AGE1|MARKET|UNIVERSITY|SIEGE_WORKSHOP)$/.test(b)) return 4;
    if (/^YURT_[HL]$|^(BARRACKS|STABLE|ARCHERY_RANGE|BLACKSMITH|MONASTERY|SETTLEMENT|CAMP_\w+|DARK_BARRACKS_AGE1|DARK_SETTLEMENT_AGE1|GREEK_WAR_TENT)$/.test(b)) return 3;
    return 2;
}

interface PlanOptions {
    kind: 'stockade';
    rnd: () => number;
    /** 城心建筑：CASTLE＝该文化城堡 */
    center: string;
    /** settled＝定居；mixed＝半街坊半毡帐；nomad＝全毡帐 */
    life: 'settled' | 'mixed' | 'nomad';
    /** 城寨屋舍：本文化 / 棚屋的完整素材名 */
    huts?: readonly string[];
}

const TENTS = ['YURT_E', 'YURT_F', 'YURT_G', 'YURT_I', 'YURT_J', 'YURT_K'];

export function siegeCityPlan(o: PlanOptions): SiegeCityPlan {
    return stockadePlan(o);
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
                put(port ? plan.main : plan.decor, b, a, bb);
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
            // 临空场的几户是出兵口
            const list = Math.min(u, v) === 4 && Math.max(u, v) === 8 && plan.main.length < 9 ? plan.main : plan.decor;
            if (list === plan.decor && rnd() < 0.1) continue;
            put(list, pick(huts), sa * u, sb * v);
        }
    });
    // 空场四角的火把
    for (const s of [-1, 1]) for (const t of [-1, 1]) prop('BATTLEFIELD:TORCH_A', s * 5, t * 5);
    stakes();
    return plan;
}
