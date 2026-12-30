import { applySiegeModBuildings, type PlanBuilding, type SiegeCityPlan } from './siegeCityPlans';
import { garrisonPlan } from './siegeGarrison';
import { siegeCultureLook } from './siegeMediumPlans';
import { planBuildingFootprint } from './siegePlanKit';

/**
 * 攻城战的要塞（关隘是长方形关城，见 siegeGatePlan）：格位用晋级赛三圈要塞那一套（内圈加固墙、中圈石墙、外圈木栅），这里按文化和年份换建筑。
 * 漠北不筑城，不走这里。
 */
interface Slot { b: string; age: string; ci: number; cj: number; decorOnly?: boolean; great?: boolean }

/** 筑城而住毡帐的边镇：高阙塞、怀朔镇一带的鲜卑军户，顿河边的萨尔克尔 */
export const YURT_GARRISON = new Set(['XIANBEI', 'CUMAN']);
export const YURTS = ['YURT_E', 'YURT_F', 'YURT_G', 'YURT_I', 'YURT_J', 'YURT_K'];

export function siegePassBuildings(style: string, year: number | null, rnd: () => number, castle: string,
    inner: ReadonlyArray<readonly [string, string]>, outer: readonly Slot[]): { main: Array<[string, string]>; aux: Slot[] } {
    const { shrine } = siegeCultureLook(style, year);
    const plan: SiegeCityPlan = {
        seg: 0, props: [], aux: [],
        main: [[castle, 'AGE3'] as const, ...inner].map(([b, age]) => ({ b, age, a: 0, bb: 0 })),
        // 寺院的格位只有 3 格见方
        decor: outer.map((s) => ({
            b: s.b === 'MONASTERY' && planBuildingFootprint(shrine) <= 3 ? shrine
                : s.b === 'HOUSE' && YURT_GARRISON.has(style) && rnd() < 0.6 ? YURTS[Math.floor(rnd() * YURTS.length)]
                : s.b,
            age: s.age, a: s.ci, bb: s.cj,
        })),
    };
    garrisonPlan(applySiegeModBuildings(plan, style, year), 'pass');
    const slot = (p: PlanBuilding, decorOnly: boolean): Slot => ({ b: p.b, age: p.age, ci: p.a, cj: p.bb, decorOnly, great: p.great });
    return {
        main: plan.main.map((p) => [p.b, p.age]),
        aux: [...plan.aux.map((p) => slot(p, false)), ...plan.decor.map((p) => slot(p, true))],
    };
}
