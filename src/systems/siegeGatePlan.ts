/**
 * 关隘的城内布局：长方形关城，55×31 格。
 *   · 前后两道关墙各开一座门，门里是瓮城（深九格，只有箭塔和守门的几间值房，留给两军厮杀），再过一道加固内墙才进关；
 *   · 一条关街从前门直通后门；街心一侧是关署，对面是校场，四座营房、马厩、靶场、铁匠铺沿街摆开；
 *   · 民居少而成排，靠着两侧墙根；粮仓、关市、祠庙各一处；
 *   · 箭塔集中在前后关墙、瓮城门边和关署两侧（外门、四角、内门与关署旁立四级高级箭塔 AGE4，其余立三级警戒塔 AGE3），两侧靠山临水，只在转角立塔。
 * 房屋按据点文化和年代换样式。坐标：u 顺着谷道，v 横着谷道，前后对称，攻方从哪头来都一样打。
 */
import { gateAB, type PassGate, GATE_HALF } from './passGate';
import { applySiegeModBuildings, type PlanBuilding, type PlanProp, type SiegeCityPlan } from './siegeCityPlans';
import { CITY_TOWERS, garrisonPlan } from './siegeGarrison';
import { siegeCultureLook } from './siegeMediumPlans';
import { YURT_GARRISON, YURTS } from './siegePassPlan';
import { planBuildingFootprint } from './siegePlanKit';

export function siegeGatePlan(o: { gate: PassGate; style: string; year: number | null; rnd: () => number; castle: string }): SiegeCityPlan {
    const { gate, rnd } = o, { shrine, trees, paved } = siegeCultureLook(o.style, o.year);
    const plan: SiegeCityPlan = { seg: 0, main: [], aux: [], decor: [], props: [] };
    const taken: Array<[u0: number, u1: number, v0: number, v1: number]> = [];
    // 关署在街的哪一侧：随机；四座军营随机换位
    const s = rnd() < 0.5 ? 1 : -1;
    const clear = (u0: number, u1: number, v0: number, v1: number): boolean => taken.every(([a, b, c, d]) => u0 >= b || u1 <= a || v0 >= d || v1 <= c);
    const put = (list: PlanBuilding[], b: string, u: number, v: number, age = 'AGE3'): boolean => {
        const h = planBuildingFootprint(b) / 2, snap = (x: number): number => h % 1 ? Math.floor(x) + 0.5 : Math.round(x), cu = snap(u), cv = snap(v);
        if (!clear(cu - h, cu + h, cv - h, cv + h)) return false;
        taken.push([cu - h, cu + h, cv - h, cv + h]);
        const [a, bb] = gateAB(gate, cu, cv);
        list.push({ b, age, a, bb });
        return true;
    };
    const prop = (asset: string, u: number, v: number, scale = 1, more: Partial<PlanProp> = {}): void => {
        const [a, bb] = gateAB(gate, u, v);
        plan.props.push({ asset, a, bb, scale, ...more });
    };
    const rect = (u0: number, u1: number, v0: number, v1: number): string => {
        const [a0, b0] = gateAB(gate, u0, v0), [a1, b1] = gateAB(gate, u1, v1);
        return `<rect x="${Math.min(a0, a1)}" y="${Math.min(b0, b1)}" width="${Math.abs(a1 - a0)}" height="${Math.abs(b1 - b0)}" fill="#fff"/>`;
    };
    // 关街六格宽；街心对着关署的是校场
    taken.push([-GATE_HALF.along, GATE_HALF.along, -3, 3], [-6.5, 6.5, Math.min(s * -3, s * -10), Math.max(s * -3, s * -10)]);
    const roads = [rect(-GATE_HALF.along, GATE_HALF.along, -1.9, 1.9), rect(-6, 6, s * -1.5, s * -9.6),
        rect(-GATE_HALF.inner + 1, GATE_HALF.inner - 1, 9.75, 10.85), rect(-GATE_HALF.inner + 1, GATE_HALF.inner - 1, -9.75, -10.85)];

    put(plan.main, o.castle, 0, s * 5.5);
    const camps = ['BARRACKS', 'BARRACKS', 'STABLE', 'ARCHERY_RANGE'];
    for (let k = 3; k > 0; k--) { const r = Math.floor(rnd() * (k + 1)); [camps[k], camps[r]] = [camps[r], camps[k]]; }
    const e = rnd() < 0.5 ? 1 : -1;
    put(plan.main, camps[0], 6.5, s * 4.5);
    put(plan.main, camps[1], -6.5, s * 4.5);
    put(plan.main, camps[2], 9.5, s * -4.5);
    put(plan.main, camps[3], -9.5, s * -4.5);
    put(plan.main, 'BLACKSMITH', e * 13.5, s * -4.5);
    put(plan.main, 'MARKET', e * 12, s * 5);
    put(plan.main, 'MILL', -e * 11, s * 4);
    put(plan.main, planBuildingFootprint(shrine) <= 4 ? shrine : 'MONASTERY', 0, s * 12.5);
    // 关署两侧一对高级箭塔，镇守中军与关街心
    for (const f of [-1, 1]) put(plan.aux, 'TOWER', f * 3.5, s * 4.5, 'AGE4');
    for (const f of [-1, 1]) for (const w of [-1, 1]) {
        // 瓮城：外门两侧、四角立高级箭塔（AGE4），墙中段立警戒箭塔（AGE3），两间值房
        put(plan.aux, 'TOWER', f * 25.5, w * 3.5, 'AGE4');
        put(plan.aux, 'TOWER', f * 25.5, w * 8.5);
        put(plan.aux, 'TOWER', f * 25.5, w * 13.5, 'AGE4');
        put(plan.decor, 'HOUSE', f * 21, w * 13);
        // 瓮城内墙里侧：门边一对高级箭塔（AGE4），墙根一对警戒箭塔（AGE3；排在最后供 garrisonPlan 补塔沿用 AGE3）
        put(plan.aux, 'TOWER', f * 16.5, w * 3.5, 'AGE4');
        put(plan.aux, 'TOWER', f * 16.5, w * 13.5);
    }
    // 民居：沿街后一排，侧墙根一排，隔几户留一口空地
    for (const w of [-1, 1]) for (const v of [8, 12, 14]) for (let u = -16; u <= 16; u += 2) {
        if (u % 6 === 2 && v !== 8) continue;
        put(plan.decor, YURT_GARRISON.has(o.style) && rnd() < 0.6 ? YURTS[Math.floor(rnd() * YURTS.length)] : 'HOUSE', u, w * v, rnd() < 0.5 ? 'AGE2' : 'AGE3');
    }
    // 摆设：校场的火把和箭靶边的木桶，瓮城里的辎重，街角的树
    for (const f of [-1, 1]) {
        prop('BATTLEFIELD:TORCH_A', f * 5.6, s * -3.6);
        prop('BATTLEFIELD:TORCH_A', f * 5.6, s * -9);
        prop('BARRELS', f * 22.5, s * f * 10.4, 0.9);
        for (const w of [-1, 1]) for (const [u, v] of [[14.6, 7.2], [10.4, 10.4], [4.6, 10.4], [15.8, 10.4]] as const) {
            if (rnd() < 0.7 && clear(f * u - 0.5, f * u + 0.5, w * v - 0.5, w * v + 0.5)) prop(trees[Math.floor(rnd() * trees.length)], f * u, w * v, 0.75 + rnd() * 0.2);
        }
    }
    plan.paths = [{ tile: paved ? 'rd1' : 'ds5', svg: roads.join('') }];
    return garrisonPlan(applySiegeModBuildings(plan, o.style, o.year), CITY_TOWERS.pass);
}
