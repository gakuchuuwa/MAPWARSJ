import { planFootprint, type PlanBuilding, type SiegeCityPlan } from './siegeCityPlans';

/**
 * 攻城战城里哪些房屋驻弓手、箭塔立几座。
 * 🔴 [2026-12-28 主人令「城中房屋建筑，一半为可以射箭，可以被摧毁的。只有射箭的设计为可以被摧毁的。城中多放箭塔」]
 *   · 房屋（箭塔另算）正好一半进 main、aux：会射箭，也打得坏；另一半进 decor：不射箭，也打不坏。
 *     主楼、官署、营房先驻兵，民居补足到一半，隔户挑，全城都有。
 *   · 大型箭塔先挑地方：占整户民居的地，大街边优先，互相尽量离远，也不贴着主楼。
 *   · 小箭塔从民居里腾地方：每次挑离现有箭塔最远的一户，大街边的优先。本来就没有箭塔的游牧营地不加。
 */
export const CITY_TOWERS = { big_city: 36, medium_city: 30, pass: 28, small_city: 24, stockade: 20 } as const;

/** 其中的大型箭塔几座（2026-12-30 主人「城中添加一些大型箭塔」）：高大壮实、占两格见方、射得远、箭多、耐打。总塔数不变 */
export const GREAT_TOWERS = { big_city: 8, medium_city: 6, pass: 6, small_city: 4, stockade: 3 } as const;
export const GREAT_TOWER_SCALE = 1.5;

const TOWER_RE = /TOWER|OUTPOST/;
const HOME_RE = /HOUSE|HUT|YURT/;

export function garrisonPlan(plan: SiegeCityPlan, type: keyof typeof CITY_TOWERS): SiegeCityPlan {
    addGreatTowers(plan, GREAT_TOWERS[type]);
    addTowers(plan, CITY_TOWERS[type]);
    const yard = [...plan.aux, ...plan.decor], sites = yard.filter((p) => !TOWER_RE.test(p.b));
    const isMain = plan.main.filter((p) => !TOWER_RE.test(p.b)).length;
    let need = Math.round((isMain + sites.length) / 2) - isMain;
    const armed = new Set<PlanBuilding>(yard.filter((p) => TOWER_RE.test(p.b)));
    for (const group of [sites.filter((p) => !HOME_RE.test(p.b)), sites.filter((p) => HOME_RE.test(p.b))]) {
        const n = Math.max(0, Math.min(need, group.length));
        // 按四格一条来回走，等距抽，左邻右舍一家驻兵一家不驻
        const lane = (p: PlanBuilding): number => Math.floor(p.a / 4);
        group.sort((p, q) => lane(p) - lane(q) || (lane(p) % 2 ? q.bb - p.bb : p.bb - q.bb) || p.a - q.a);
        for (let k = 0; k < n; k++) armed.add(group[Math.floor((k + 0.5) * group.length / n)]);
        need -= n;
    }
    plan.aux = yard.filter((p) => armed.has(p));
    plan.decor = yard.filter((p) => !armed.has(p));
    return plan;
}

function addGreatTowers(plan: SiegeCityPlan, want: number): void {
    const standing = [...plan.main, ...plan.aux, ...plan.decor].filter((p) => TOWER_RE.test(p.b));
    const kind = standing[standing.length - 1];
    if (!kind) return;
    // 石塔用最壮实的一级；城寨的木塔、哨楼照原样放大
    const stone = kind.age !== 'AGE2' && !/OUTPOST|_AGE2$/.test(kind.b);
    const look = stone ? { b: kind.b.replace(/_AGE3$/, '_AGE4'), age: 'AGE4' } : { b: kind.b, age: kind.age };
    const placed: PlanBuilding[] = [];
    for (let n = 0; n < want; n++) {
        let best: PlanBuilding | undefined, score = 0;
        for (const h of [...plan.aux, ...plan.decor]) {
            if (!HOME_RE.test(h.b) || planFootprint(h.b) !== 2) continue;
            const gap = Math.min(...[...placed, plan.main[0]].map((t) => Math.hypot(t.a - h.a, t.bb - h.bb)));
            const s = gap + (Math.min(Math.abs(h.a), Math.abs(h.bb)) < 5 ? 4 : 0);
            if (gap >= 5 && s > score) { score = s; best = h; }
        }
        if (!best) return;
        for (const list of [plan.aux, plan.decor]) { const i = list.indexOf(best); if (i >= 0) list.splice(i, 1); }
        const tower = { ...look, a: best.a, bb: best.bb, great: true };
        placed.push(tower);
        plan.aux.unshift(tower);   // 排在最前：addTowers 照最后一座小塔的样式补
    }
}

function addTowers(plan: SiegeCityPlan, want: number): void {
    const all = [...plan.main, ...plan.aux, ...plan.decor], standing = all.filter((p) => TOWER_RE.test(p.b));
    const kind = standing.filter((p) => !p.great).pop();   // 城墙根那几座排在最后，照它们的样式
    if (!kind) return;
    const homes = [...plan.aux, ...plan.decor].filter((p) => HOME_RE.test(p.b));
    const gap = homes.map((h) => Math.min(...standing.map((t) => Math.hypot(t.a - h.a, t.bb - h.bb))));
    for (let n = standing.length; n < want; n++) {
        let best = -1, score = 3;   // 两座箭塔至少隔三格
        homes.forEach((h, k) => {
            const s = gap[k] + (gap[k] > 3 && Math.min(Math.abs(h.a), Math.abs(h.bb)) < 4.5 ? 1.5 : 0);
            if (s > score) { score = s; best = k; }
        });
        if (best < 0) return;
        const h = homes[best];
        // 民居占两格，中心落整数；箭塔占一格，中心落 .5
        const at = { a: Math.floor(h.a) + 0.5, bb: Math.floor(h.bb) + 0.5 };
        for (const list of [plan.aux, plan.decor]) { const i = list.indexOf(h); if (i >= 0) list.splice(i, 1); }
        plan.aux.push({ b: kind.b, age: kind.age, ...at });
        gap[best] = -1;
        homes.forEach((q, k) => { if (gap[k] >= 0) gap[k] = Math.min(gap[k], Math.hypot(at.a - q.a, at.bb - q.bb)); });
    }
}
