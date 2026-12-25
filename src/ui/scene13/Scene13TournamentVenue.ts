import { rollTournamentClimate, type TournamentClimateRoll } from '../../world/environment/cultureClimateAnchor';
import { resolveEnvironmentClimate } from './Scene13EnvironmentGenerator';

/** 观众看得出差别的几类主地面 */
const GROUND_KINDS: Readonly<Record<string, string>> = {
    grs: '草地', gr2: '草地', gr3: '草地', gr6: '草地', gr7: '干草地', gr5: '干草地',
    ds2: '泥土', ds3: '泥土', ds4: '泥土', gr4: '泥土', sno: '雪地', sn2: '雪地', snf: '雪地', snd: '雪地',
    ds5: '戈壁砾石', gravel_default: '戈壁砾石', rck: '戈壁砾石', for: '林地', fo2: '林地', underbrush_leaves: '林地',
    pal: '沙漠', des: '沙漠', qs: '沙漠', pal1: '沙漠', qs2: '沼泽', sh4: '沼泽',
};
export const tournamentGroundKind = (tile: string): string => GROUND_KINDS[tile] ?? tile;

/**
 * 晋级赛选主场。
 * 🔴 [2026-12-25 主人「这个比例要均衡一点吗？」→「请改」] 从守方自己的据点里抽两座（季节、天气各抽各的），用本届出现较少的那类地面，
 *    免得一连几场都是草地。两座都是守方的城，地面、天气仍是当地的，不硬拉平：江南不会打出沙漠仗。
 */
export function rollTournamentVenue(culture: string | undefined, seen: readonly string[], rnd: () => number = Math.random): TournamentClimateRoll {
    const first = rollTournamentClimate(culture, rnd), second = rollTournamentClimate(culture, rnd, first);
    const times = (roll: TournamentClimateRoll): number => {
        const kind = tournamentGroundKind(resolveEnvironmentClimate({
            lat: roll.lat, lng: roll.lng, calendarSeason: roll.calendarSeason, buildingStyle: culture, isSiege: false,
            snowfall: roll.weatherKind === 'SNOW' || roll.weatherKind === 'BLIZZARD',
        }).baseTerrain);
        return seen.filter((k) => k === kind).length;
    };
    return times(second) < times(first) ? second : first;
}
