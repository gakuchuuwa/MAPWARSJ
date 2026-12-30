/**
 * 一支军团上哪几员武将、按什么先后上场。乱斗（出征、守城、会战）和晋级赛共用这一份，不许另写第二套。
 *   · 挑将：一律名将，男女不分，名将不够五员才用普将补；名将里、普将里都先挑和主将同一代的（生年相差 30 年内），再由近到远，见 fillCorps。
 *     同一档里谁先谁后，由传进来的先后定，调用方先打乱。
 *   · 上场：头阵、坐镇先尽名将，其余插在中间，见 battleOrder；乱斗、远征里这两个位置打完一场就换人，见 rotatedOrder。
 *   · 接掌：掌帅的败了阵，由在阵的名将接，见 nextCommander。
 * 🔴 [2026-12-30 主人令「改回一律名将，优先名将，然后才是年龄」；2026-12-29「晋级赛和这个保持一样，不要搞两套」]
 */
import { getGeneralProfile } from '../data/general-skills/profiles';
import { getGeneralBirthYear, getGeneralDebutYear } from '../data/GeneralLifeYears';

/** 一支军团最多几员武将 */
export const CORPS_MAX = 5;

/** 生年相差这么多年以内，算同一代 */
export const PEER_YEARS = 30;

export const isFamousGeneral = (generalId: string): boolean => getGeneralProfile(generalId)?.tier === 'famous';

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

/** 生年；没有生年的按登场年倒推 20 年 */
function bornOf(generalId: string): number | null {
    const debut = getGeneralDebutYear(generalId);
    return getGeneralBirthYear(generalId) ?? (debut == null ? null : debut - 20);
}

/**
 * 在已定的几员后面接着挑，凑满五员为止。年龄跟领头的比（已定的第一员；一员都没定，就是池子里第一位名将）：
 * 先名将后普将；同是名将或同是普将，同一代的先挑，再挑年龄最近的。查不到年份的排最后。
 */
export function fillCorps(chosen: readonly string[], pool: readonly string[]): string[] {
    const fresh = [...new Set(pool)].filter((id) => !chosen.includes(id));
    const lead = chosen[0] ?? fresh.find(isFamousGeneral) ?? fresh[0], born = lead ? bornOf(lead) : null;
    const rank = new Map(fresh.map((id) => {
        const own = bornOf(id);
        const apart = born == null || id === lead ? 0 : own == null ? 1e6 : Math.max(PEER_YEARS, Math.abs(own - born)) - PEER_YEARS;
        return [id, { apart, plain: Number(!isFamousGeneral(id)) }];
    }));
    fresh.sort((a, b) => rank.get(a)!.plain - rank.get(b)!.plain || rank.get(a)!.apart - rank.get(b)!.apart);
    return [...chosen, ...fresh].slice(0, Math.max(CORPS_MAX, chosen.length));
}

/** 头阵、坐镇各是谁；只有一员武将就没有坐镇的 */
type Posts = readonly [first: string, last?: string];

/** 按传进来的先后定头阵、坐镇，名将优先。晋级赛用：名单每场重抽，先后本来就不固定 */
function postsAsListed(generals: readonly string[]): Posts {
    const famed = generals.filter(isFamousGeneral);
    const first = isFamousGeneral(generals[0]) ? generals[0] : famed[0];
    return [first, famed.find((id) => id !== first)];
}

/**
 * 上场先后：头阵、坐镇由 posts 定，其余的名将插在普将中间，几员凑一批时批批有名将。
 * 🔴 [2026-12-28 主人令「军团的武将上阵的时候，优先名将头阵和保底」]
 */
export function battleOrder(generals: readonly string[], posts?: Posts): string[] {
    if (generals.length < 2 || (!posts && !generals.some(isFamousGeneral))) return [...generals];
    const [first, last] = posts ?? postsAsListed(generals);
    const rest = generals.filter((id) => id !== first && id !== last);
    const stars = rest.filter(isFamousGeneral), others = rest.filter((id) => !isFamousGeneral(id));
    const middle: string[] = [];
    while (stars.length || others.length) middle.push(...others.splice(0, 1), ...stars.splice(0, 1));
    return [first, ...middle, ...(last ? [last] : [])];
}

/** 各员上一次担任头阵或坐镇：turn 越小歇得越久，没担任过的是 0 到 1 的随机数 */
const duty = new Map<string, { turn: number; first?: boolean }>();
let dutyClock = 0;

function dutyOf(generalId: string): { turn: number; first?: boolean } {
    let d = duty.get(generalId);
    if (!d) duty.set(generalId, d = { turn: Math.random() });
    return d;
}

/**
 * 乱斗、远征的上场先后：头阵、坐镇随机，打完一场换下，不固定一个人，主将也不例外。
 *   · 名将优先；名将多于两员，歇得最久的上，一样久的随机。
 *   · 名将只有两员就两位都上，下一场对调；只有一员，场场由他打头阵，坐镇由其余的人轮；没有名将，全员轮。
 *   · 玩家刚点立绘换上的主将例外：下一场一定由他打头阵，不论名将普将，打完这一场照旧轮换，见 designateVanguard。
 * 一场仗打完（endDuty）之前，问多少次都是同一个先后：立绘栏、战场、解说取到的是同一批人。
 * 🔴 [2026-12-30 主人令「请让担任这两个位置的武将随机，打完一场换下。但是要优先名将担当。远征都是名将的话，就随机担任。不要固定一个人」；同日「名将应该优先头阵，其次坐镇」]
 */
export function rotatedOrder(generals: readonly string[]): string[] {
    if (generals.length < 2) return [...generals];
    const byRest = (a: string, b: string): number => dutyOf(a).turn - dutyOf(b).turn;
    const van = generals.find(isVanguard);
    if (van) {
        const last = generals.filter((id) => id !== van)
            .sort((a, b) => Number(isFamousGeneral(b)) - Number(isFamousGeneral(a)) || byRest(a, b))[0];
        return battleOrder(generals, [van, last]);
    }
    const pair = [...generals]
        .sort((a, b) => Number(isFamousGeneral(b)) - Number(isFamousGeneral(a)) || byRest(a, b))
        .slice(0, 2) as [string, string];
    if (isFamousGeneral(pair[0]) && !isFamousGeneral(pair[1])) return battleOrder(generals, pair);
    const [rested, recent] = pair.sort(byRest);
    // 上回坐镇的这回打头阵，上回打头阵的这回坐镇
    const [first, last] = dutyOf(recent).first === false ? [recent, rested] : [rested, recent];
    return battleOrder(generals, [first, last]);
}

/** 玩家点名下一场打头阵的 */
const vanguards = new Set<string>();

export const isVanguard = (generalId: string): boolean => vanguards.has(generalId);

/**
 * 点名这支军团下一场由谁打头阵；同军里先前点的作废，不传人就是全作废。
 * 🔴 [2026-12-30 主人令「换了主将，下一场就让他打头阵」]
 */
export function designateVanguard(team: readonly string[], generalId?: string): void {
    for (const id of team) vanguards.delete(id);
    if (generalId) vanguards.add(generalId);
}

/** 一场打完，这一方打头阵的和坐镇的都换下 */
export function endDuty(order: readonly string[]): void {
    designateVanguard(order);
    if (order.length < 2) return;
    dutyClock++;
    duty.set(order[0], { turn: dutyClock + Math.random(), first: true });
    duty.set(order[order.length - 1], { turn: dutyClock + Math.random(), first: false });
}
