/**
 * 一支军团上哪几员武将、按什么先后上场。乱斗（出征、守城、会战）和晋级赛共用这一份，不许另写第二套。
 *   · 挑将：3 名将、1 女将、1 普将；不满五员，依次用名将、女将、普将补。同一档里谁先谁后，由传进来的先后定，调用方先打乱。
 *   · 上场：名将打头阵、名将保底，其余插在中间，见 battleOrder。
 *   · 接掌：掌帅的败了阵，由在阵的名将接，见 nextCommander。
 * 🔴 [2026-12-29 主人令「正规的武将配比是3名将+1女将+1普将，如果不够了优先名将补，女将补，普将补」「晋级赛和这个保持一样，不要搞两套」]
 */
import { isFemaleGeneral } from '../data/GeneralFemale';
import { getGeneralProfile } from '../data/general-skills/profiles';

/** 一支军团最多几员武将 */
export const CORPS_MAX = 5;

type Seat = 'famous' | 'female' | 'plain';
/** 五员的编制，也是补缺的先后 */
const CORPS_SEATS: readonly (readonly [Seat, number])[] = [['famous', 3], ['female', 1], ['plain', 1]];

export const isFamousGeneral = (generalId: string): boolean => getGeneralProfile(generalId)?.tier === 'famous';

/** 每人只占一档，女将不论名气都占女将那一档 */
function seatOf(generalId: string): Seat {
    if (isFemaleGeneral(generalId)) return 'female';
    return isFamousGeneral(generalId) ? 'famous' : 'plain';
}

/**
 * 谁当主将：名将里随机一位，没有名将就在全部里随机。史实战役的主将由史书定，不走这里。
 * 🔴 [2026-12-27 主人令「主将为名将随机」；2026-12-29「应该随机。然后所有模式要统一」]
 */
export function pickLead<T extends { generalId: string }>(generals: readonly T[]): T | null {
    const famous = generals.filter((g) => isFamousGeneral(g.generalId)), pool = famous.length ? famous : generals;
    return pool[Math.floor(Math.random() * pool.length)] ?? null;
}

/**
 * 掌帅的败了阵，谁来接：已上场、主将队还有人的名将优先，几位名将按上场先后；没有名将才轮到别人，也按上场先后。
 * 掌帅的没败就不换，后到的名将不抢。大立绘、名牌、放什么计、集气快慢都跟着掌帅的走。
 * 🔴 [2026-12-29 主人「多武将同时登场的时候，有必要优先显示名将吗？」「做。」]
 */
export function nextCommander(arrived: readonly string[], standing: ReadonlySet<string>): string | undefined {
    const fit = arrived.filter((id) => standing.has(id));
    return fit.find(isFamousGeneral) ?? fit[0];
}

/** 在已定的几员后面接着挑，凑满五员为止 */
export function fillCorps(chosen: readonly string[], pool: readonly string[]): string[] {
    const corps = [...chosen];
    const fill = (seat: Seat, upTo: number): void => {
        for (const id of pool) {
            if (corps.length >= CORPS_MAX || corps.filter((c) => seatOf(c) === seat).length >= upTo) return;
            if (seatOf(id) === seat && !corps.includes(id)) corps.push(id);
        }
    };
    for (const [seat, count] of CORPS_SEATS) fill(seat, count);
    for (const [seat] of CORPS_SEATS) fill(seat, CORPS_MAX);
    return corps;
}

/**
 * 上场先后：头一员和最后一员都用名将，其余的名将插在中间，满编就是 名、女、名、普、名，几员凑一批时批批有名将。
 * 只有一员名将就打头阵；排第一的（主将）是名将就由他打头阵，不是就让名将先上。一员名将都没有，照原来的先后。
 * 🔴 [2026-12-28 主人令「军团的武将上阵的时候，优先名将头阵和保底」]
 */
export function battleOrder(generals: readonly string[]): string[] {
    // 有名的女将也算名将，但头阵、保底先尽着名将那一档
    const famed = generals.filter(isFamousGeneral).sort((a, b) => Number(isFemaleGeneral(a)) - Number(isFemaleGeneral(b)));
    if (!famed.length) return [...generals];
    const first = isFamousGeneral(generals[0]) ? generals[0] : famed[0];
    const last = famed.find((id) => id !== first);
    const rest = generals.filter((id) => id !== first && id !== last);
    const stars = rest.filter((id) => seatOf(id) === 'famous');
    const others = [...rest.filter((id) => seatOf(id) === 'female'), ...rest.filter((id) => seatOf(id) === 'plain')];
    const middle: string[] = [];
    while (stars.length || others.length) middle.push(...others.splice(0, 1), ...stars.splice(0, 1));
    return [first, ...middle, ...(last ? [last] : [])];
}
