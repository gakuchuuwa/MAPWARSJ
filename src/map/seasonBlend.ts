/** 地面、水面共用的换季状态：当前季、下一季、过渡系数（季末 5 秒内 0→1）。0春 1夏 2秋 3冬 */
export type Season4 = 0 | 1 | 2 | 3;
export interface SeasonBlend { season: Season4; next: Season4; blend: number }
const BLEND_SEC = 5.0;

export function displaySeasonBlend(): SeasonBlend {
    const ts = (window as any).game?.timeSystem;
    const rawSeason = ts?.getDisplaySeason?.();
    const season = (typeof rawSeason === 'number' ? (rawSeason & 3) : 1) as Season4;
    const rawNext = ts?.getDisplayNextSeason?.();
    const next = (typeof rawNext === 'number' ? (rawNext & 3) : ((season + 1) & 3)) as Season4;
    const remain = ts?.getDisplayTimeToNextSeason?.();
    if (typeof remain !== 'number' || remain >= BLEND_SEC) return { season, next, blend: 0 };
    const t = Math.min(1, Math.max(0, (BLEND_SEC - Math.max(0, remain)) / BLEND_SEC));
    return { season, next, blend: t * t * (3 - 2 * t) };
}
