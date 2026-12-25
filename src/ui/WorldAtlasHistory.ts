import { ownerAt } from '../data/chronicle/WorldOwnership';
import { GameConfig } from '../config/GameConfig';
import { CITIES_V2 } from '../data/cities_v2';
import { CITY_DISPLAY_NAMES } from '../data/cityDisplayNames';
import { cityNameInYear } from '../data/cityNameByEra';
import { CHRONICLE_CITY_OWNERSHIP } from '../data/chronicle/ChronicleCityOwnership';
import { FACTIONS } from '../data/factions';
import { FACTION_SPAN } from '../data/FactionLifeYears';
import { FACTION_GENERALS } from '../data/FactionGenerals';
import { getCentenarianStageWindow } from '../data/generalOnStage';
import { isBlankRebelFaction } from '../data/RebelFaction';
import { cityExistsInYear } from '../events/cityInYear';
import { resolveEffectiveCityType } from '../events/cityFoundedTypeSync';
import type { AtlasCity } from './WorldAtlas';

export type AtlasDate = { year: number; season: number };
const { TIMELINE_START_YEAR: first, TIMELINE_END_YEAR: last } = GameConfig.TIME;
// 连续年序只给滑块和季序用。年表、输入、地图和游戏始终使用真实纪年。
export const ordinal = (year: number) => year < 0 ? year : year - 1;
export const yearAt = (n: number) => n < 0 ? n : n + 1;
export const minYear = ordinal(first);
export const maxYear = ordinal(last);
export const slot = (d: AtlasDate) => ordinal(d.year) * 4 + d.season;
export function atSlot(value: number): AtlasDate {
    const i = Math.max(minYear * 4, Math.min(maxYear * 4 + 3, Math.round(value)));
    const y = Math.floor(i / 4);
    return { year: yearAt(y), season: i - y * 4 };
}

export function parseYear(text: string): number | null {
    const match = /^(公元前|前|-|公元)?([0-9]{1,4})年?$/.exec(text.normalize('NFKC').replace(/\s/g, ''));
    if (!match) return null;
    const y = Number(match[2]) * (match[1] && match[1] !== '公元' ? -1 : 1);
    return y !== 0 && y >= first && y <= last ? y : null;
}

export const recordedOwner = ownerAt;

/** 时间轴柱高只统计年表内相邻记录的归属变更，不推断战役数量。 */
export function ownershipChanges(): Uint32Array {
    const totals = new Uint32Array(maxYear - minYear + 1);
    for (const rows of Object.values(CHRONICLE_CITY_OWNERSHIP)) {
        for (let i = 1; i < rows.length; i++) {
            const [year, id] = rows[i];
            const index = ordinal(year) + 1 - minYear;
            if (id !== rows[i - 1][1] && index >= 0 && index < totals.length) totals[index]++;
        }
    }
    return totals;
}

const displayNames = new Map(CITY_DISPLAY_NAMES.map(c => [c.cityId, c.displayName]));
const names = new Map(FACTIONS.map(f => [f.id, f.name]));

/** 事件表挂靠的地名有时早于据点上图年代，查名字不改变它的显示条件。 */
export function atlasLocationName(id: string, year: number): string | undefined {
    return cityNameInYear(id, year) ?? displayNames.get(id) ?? CITIES_V2.find(c => c.id === id)?.name;
}

/** 与实时旗色口径相同：有存续表按起止年，未登记的势力查武将窗口。 */
function unlistedOnStage(year: number): Set<string> {
    const active = new Set<string>();
    for (const [anchor, item] of Object.entries(FACTION_GENERALS)) {
        for (const g of Array.isArray(item) ? item : [item]) {
            const id = g.factionId ?? anchor;
            if (FACTION_SPAN[id] || active.has(id)) continue;
            const w = getCentenarianStageWindow(g.generalId);
            if (w && year >= w.from && year <= w.to) active.add(id);
        }
    }
    return active;
}

const EMPTY_SET: ReadonlySet<string> = new Set();
let changedCitiesCache: Map<number, Set<string>> | null = null;

/** 查询指定年份在年表中有归属变更记录的据点集合。 */
export function changedCitiesInYear(year: number): ReadonlySet<string> {
    if (!changedCitiesCache) {
        changedCitiesCache = new Map();
        for (const [cityId, rows] of Object.entries(CHRONICLE_CITY_OWNERSHIP)) {
            for (let i = 1; i < rows.length; i++) {
                const [y, id] = rows[i];
                if (id !== rows[i - 1][1]) {
                    let set = changedCitiesCache.get(y);
                    if (!set) { set = new Set(); changedCitiesCache.set(y, set); }
                    set.add(cityId);
                }
            }
        }
    }
    return changedCitiesCache.get(year) ?? EMPTY_SET;
}

/** 查询势力存续年代区间，无括号纯中文格式。 */
export function factionSpanSummary(factionId: string): string {
    if (!factionId || isBlankRebelFaction(factionId)) return '';
    const span = FACTION_SPAN[factionId];
    if (!span || span.start <= -9000 || span.end >= 9000) return '';
    const fmt = (y: number) => (y < 0 ? '前' + Math.abs(y) : String(y));
    if (span.start === span.end) return `${fmt(span.start)} 年`;
    return `${fmt(span.start)} 至 ${fmt(span.end)} 年`;
}

/** 读取选定年的底表，不引用现场军团、临时改旗和进行中事件。叠加截至所选季节的战果。 */
export function atlasYear(year: number, color: (id: string) => string, season = 0): AtlasCity[] {
    const unlisted = unlistedOnStage(year);
    const result: AtlasCity[] = [];
    for (const c of CITIES_V2) {
        if (!cityExistsInYear(c.id, year)) continue;
        const owner = recordedOwner(c.id, year, season);
        const span = owner && FACTION_SPAN[owner];
        const factionId = owner && !isBlankRebelFaction(owner) &&
            (span ? span.start <= year && year <= span.end : unlisted.has(owner)) ? owner : undefined;
        result.push({
            id: c.id, lat: c.lat, lng: c.lng,
            name: cityNameInYear(c.id, year) ?? displayNames.get(c.id) ?? c.name,
            type: resolveEffectiveCityType(c.id, c.type, 'centenarian', year),
            factionId, faction: factionId ? names.get(factionId) : undefined,
            color: factionId ? color(factionId) : '#999999',
        });
    }
    return result;
}
