/**
 * 战斗 UI 立绘 — 主人定（2026-11-20）两步制
 *
 * 1. 武将专图（FactionGenerals.portrait）—— 清单里有该文件就用
 * 2. 找不到 → 从该武将/势力所属 **69 文化夹**随机一张（同一 generalId 定死）
 *
 * 无武将据点守军：按势力文化夹随机，无势力图库时取据点文化夹。
 * 禁止：政权专夹优先、14 区池、panjun/中原 baodi 多层回落。
 */
import type { IBattleUnit } from '../core/CombatSystem';
import { CITIES_V2 } from '../data/cities_v2';
import { STARTING_CAPITALS } from '../data/StartingCapitals';
import {
    resolveCityCulture66,
    type CultureCombatRole,
} from '../systems/CultureRegion';
import { CULTURE_62_GROUPS, LAYER3_CUSTOM_GROUPS, toCulture66 } from '../systems/CultureHierarchy';
import { getFactionCultureAt } from '../data/FactionCulture';
import { GENERAL_CULTURE } from '../data/GeneralCulture';
import { getCityRegion, REGION_ORDER, type RegionType } from '../systems/RegionSystem';
import _allPortraitPaths from 'virtual:portrait-manifest';

/** PNG 内人物默认目视方向（未做 scaleX 时） */
export type PortraitSourceFacing = 'left' | 'right';

/** 全库立绘统一朝右 */
export const DEFAULT_PORTRAIT_SOURCE_FACING: PortraitSourceFacing = 'right';

export function resolvePortraitSourceFacing(
    _unit?: IBattleUnit,
    _portraitPath?: string,
): PortraitSourceFacing {
    return DEFAULT_PORTRAIT_SOURCE_FACING;
}

export function shouldMirrorPortraitForSide(
    side: 'attacker' | 'defender',
    sourceFacing: PortraitSourceFacing = DEFAULT_PORTRAIT_SOURCE_FACING,
): boolean {
    return side === 'attacker' ? sourceFacing === 'left' : sourceFacing === 'right';
}

export function getCulturePortraitRole(unit: IBattleUnit): CultureCombatRole {
    return unit.unitType === 'city' ? 'garrison' : 'field';
}

export function normalizePortraitWebPath(url: string): string {
    const idx = url.indexOf('/assets/');
    if (idx >= 0) return url.slice(idx);
    try {
        return new URL(url, 'http://local').pathname;
    } catch {
        return url;
    }
}

// ── 69 文化立绘夹（62 二级 + 7 三级；夹名＝文化键，与 public/assets/{key}/ 一一对应）──
/** 69 文化键（62 二级 + 7 三级；顺序同 CultureHierarchy） */
export const CULTURE66_KEYS: readonly string[] = (() => {
    const keys = [
        ...CULTURE_62_GROUPS.flatMap((g) => g.branches.map((b) => b.key)),
        ...LAYER3_CUSTOM_GROUPS.flatMap((g) => g.branches.map((b) => b.key)),
    ];
    return [...new Set(keys)];
})();

/** 69 文化 → 该文化唯一物理立绘夹 `/assets/{CULTURE66}/` 的 PNG 清单；湖广复用江南池。 */
export const CULTURE66_PORTRAIT_POOLS: Record<string, string[]> = Object.fromEntries(
    CULTURE66_KEYS.map((key) => [
        key,
        _allPortraitPaths.filter((p) => p.toLowerCase().startsWith(`/assets/${key.toLowerCase()}/`)),
    ]),
);
// 湖广为新增三级文化，原不另造立绘素材，按主人授权沿用原江南立绘池。
// 🔴 [2026-11-20] 归位后 /assets/HUGUANG/ 已自成一夹（湖广武将专图全部搬回本夹），
//   只有该夹为空时才回落到江南池——否则自己夹里的图取不到。
if ((CULTURE66_PORTRAIT_POOLS.HUGUANG?.length ?? 0) === 0) {
    CULTURE66_PORTRAIT_POOLS.HUGUANG = CULTURE66_PORTRAIT_POOLS.JIANGNAN;
}

// 埃及、巴比伦（2026-12-27 新增）的专图仍放在 /assets/ORIE/；自己的夹为空时，从里面挑属于本文化武将的
for (const key of ['EGYPT', 'BABYLON']) {
    if (CULTURE66_PORTRAIT_POOLS[key]?.length) continue;
    CULTURE66_PORTRAIT_POOLS[key] = CULTURE66_PORTRAIT_POOLS.ORIE.filter(
        (p) => GENERAL_CULTURE[p.slice(p.lastIndexOf('/') + 1).replace(/\.\w+$/, '')] === key,
    );
}

// Windows 大小写不敏感：统一转小写存储，查找时也转小写
const KNOWN_PORTRAIT_PATHS = new Set(
    _allPortraitPaths
        .map((p) => p.toLowerCase())
        .filter((p) => !/^\/assets\/inbox\//i.test(p)),
);

{
    const total = _allPortraitPaths.length;
    const sampleKey = CULTURE66_KEYS[0];
    const sampleSize = CULTURE66_PORTRAIT_POOLS[sampleKey]?.length ?? 0;
    console.log('[Portrait] 清单扫描: ' + total + ' 张 | 69文化键: ' + CULTURE66_KEYS.length + ' | 样本 ' + sampleKey + ': ' + sampleSize);
}

const _factionCultureRegionCache = new Map<string, RegionType | undefined>();

/** 据势力首都解析文化区（BattleUnitFactory / 守城立绘 resolve 用） */
export function getFactionCultureRegion(factionId: string): RegionType | undefined {
    if (_factionCultureRegionCache.has(factionId)) {
        return _factionCultureRegionCache.get(factionId);
    }
    const capId = STARTING_CAPITALS[factionId];
    const city = (capId ? CITIES_V2.find(c => c.id === capId) : undefined)
        ?? CITIES_V2.find(c => c.factionId === factionId);
    if (!city) {
        _factionCultureRegionCache.set(factionId, undefined);
        return undefined;
    }
    const candidate = city.buildingStyle || city.region;
    const region = candidate && REGION_ORDER.includes(candidate as RegionType)
        ? (candidate as RegionType)
        : (city.region && REGION_ORDER.includes(city.region as RegionType)
            ? (city.region as RegionType)
            : getCityRegion({
                latitude: city.lat,
                longitude: city.lng,
                region: city.region,
            }));
    _factionCultureRegionCache.set(factionId, region);
    return region;
}

/** 无专图武将的回落立绘：generalId → 首次定下的那张 */
const _generalFallbackPortraits = new Map<string, string>();

/** 69 文化夹：势力文化优先，否则据点 buildingStyle */
function getCulture67Pool(factionId?: string | null, cityId?: string | null): string[] | undefined {
    if (factionId) {
        const fc = getFactionCultureAt(factionId, undefined);
        if (fc) {
            const fPool = CULTURE66_PORTRAIT_POOLS[toCulture66(fc)];
            if (fPool?.length) return fPool;
        }
    }
    if (cityId) {
        const pool = CULTURE66_PORTRAIT_POOLS[resolveCityCulture66({ id: cityId })];
        if (pool?.length) return pool;
    }
    return undefined;
}

/** 从 69 文化夹取一张；有 stableKey 则同人同图 */
function pickCulture67Path(
    factionId: string | null | undefined,
    exclude?: string,
    stableKey?: string,
    cityId?: string | null,
): string {
    const pool = getCulture67Pool(factionId, cityId);
    const picked = pool ? pickExisting(pool, exclude, stableKey) : undefined;
    return picked ? normalizePortraitWebPath(picked) : '';
}

/**
 * 武将立绘两步制：
 * 1) 专图在清单里 → 用专图
 * 2) 否则 → 69 文化夹随机（按 generalId 定死）
 */
export function resolveGeneralPortraitPath(
    dedicatedPath: string | undefined,
    options?: {
        factionId?: string;
        region?: RegionType;
        exclude?: string;
        generalId?: string;
        cityId?: string | null;
    },
): string {
    if (dedicatedPath?.trim() && portraitAssetExists(dedicatedPath)) {
        return normalizePortraitWebPath(dedicatedPath);
    }
    const generalId = options?.generalId;
    if (!generalId) {
        return pickCulture67Path(options?.factionId, options?.exclude, undefined, options?.cityId);
    }
    const cached = _generalFallbackPortraits.get(generalId);
    const cachedValid = !!cached && portraitAssetExists(cached);
    if (cachedValid && !(options?.exclude && portraitUrlsEqual(cached!, options.exclude))) {
        return cached!;
    }
    const picked = pickCulture67Path(options?.factionId, options?.exclude, generalId, options?.cityId);
    if (picked && !cachedValid) _generalFallbackPortraits.set(generalId, picked);
    return picked;
}

/** 有 stableKey（generalId）→ 按哈希定位；否则随机 */
function pickExisting(pool: string[], exclude?: string, stableKey?: string): string | undefined {
    const existing = pool
        .map(normalizePortraitWebPath)
        .filter(p => portraitAssetExists(p));
    if (!existing.length) return undefined;
    if (!stableKey) {
        if (exclude) {
            const filtered = existing.filter(p => !portraitUrlsEqual(p, exclude));
            if (filtered.length > 0) return filtered[Math.floor(Math.random() * filtered.length)];
            return undefined;
        }
        return existing[Math.floor(Math.random() * existing.length)];
    }
    let arr = [...new Set(existing)].sort();
    if (exclude && arr.length > 1) {
        const filtered = arr.filter(p => !portraitUrlsEqual(p, exclude));
        if (filtered.length > 0) arr = filtered;
    }
    let h = 2166136261;
    for (let i = 0; i < stableKey.length; i++) {
        h ^= stableKey.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return arr[(h >>> 0) % arr.length];
}

function extractPortraitBaseName(url: string): string {
    const trimmed = url.trim().split(/[?#]/)[0] || '';
    let decoded = trimmed;
    try {
        decoded = decodeURIComponent(trimmed);
    } catch {
        // ignore
    }
    const slash = decoded.lastIndexOf('/');
    return (slash >= 0 ? decoded.slice(slash + 1) : decoded).toLowerCase();
}

export function portraitUrlsEqual(a: string, b: string): boolean {
    if (!a || !b) return false;
    if (a === b) return true;
    if (a.includes('|')) {
        return a.split('|').some(part => part.trim() && portraitUrlsEqual(part.trim(), b));
    }
    if (b.includes('|')) {
        return b.split('|').some(part => part.trim() && portraitUrlsEqual(a, part.trim()));
    }
    const aName = extractPortraitBaseName(a);
    const bName = extractPortraitBaseName(b);
    return !!aName && aName === bName;
}

/** 无将守军优先用当前势力图库，无对应图库时用据点文化 */
export function getCityCulturePortraitPath(
    city: { id?: string; buildingStyle?: string; region?: string } | null | undefined,
    options?: { factionId?: string; exclude?: string },
): string | undefined {
    const pool = getCulture67Pool(options?.factionId) ?? CULTURE66_PORTRAIT_POOLS[resolveCityCulture66(city)];
    if (!pool?.length) return undefined;
    return pickExisting(pool, options?.exclude);
}

/** 势力 → 69 文化夹随机一张 */
export function getRandomRegionPortraitPath(
    _region: RegionType = 'CENTRAL',
    options?: { factionId?: string; exclude?: string },
): string {
    return pickCulture67Path(options?.factionId, options?.exclude);
}

export function portraitAssetExists(path: string | undefined): boolean {
    if (!path) return false;
    return KNOWN_PORTRAIT_PATHS.has(normalizePortraitWebPath(path).toLowerCase());
}

export function registerPortraitPathRuntime(path: string, generalId?: string): void {
    if (!path) return;
    const normalized = normalizePortraitWebPath(path.split('?')[0]).toLowerCase();
    if (normalized) KNOWN_PORTRAIT_PATHS.add(normalized);
    if (generalId) _generalFallbackPortraits.delete(generalId);
}

export function unregisterPortraitPathRuntime(path: string): void {
    if (!path) return;
    const normalized = normalizePortraitWebPath(path.split('?')[0]).toLowerCase();
    if (normalized) KNOWN_PORTRAIT_PATHS.delete(normalized);
}

/** 专图（清单有）→ 否则 69 文化夹 */
export function resolvePortraitAssetPath(
    requested: string | undefined,
    options?: {
        factionId?: string;
        region?: string;
        role?: CultureCombatRole;
        exclude?: string;
        cityId?: string | null;
    },
): string {
    const { factionId, exclude, cityId } = options ?? {};
    if (
        requested?.trim()
        && !(exclude && portraitUrlsEqual(requested, exclude))
        && portraitAssetExists(requested)
    ) {
        return normalizePortraitWebPath(requested);
    }
    return pickCulture67Path(factionId, exclude, undefined, cityId);
}

export function getRandomFactionPortrait(
    factionId: string,
    _region?: RegionType,
): string | undefined {
    const path = pickCulture67Path(factionId);
    return path || undefined;
}

export function ensureFactionPortraitPath(
    factionId: string,
    options?: { exclude?: string; region?: RegionType },
): string {
    return pickCulture67Path(factionId, options?.exclude);
}

/** 参战单位：有 portraitPath 且清单有 → 用；否则优先用势力文化夹 */
export function getCombatPortraitPath(unit: IBattleUnit, excludePath?: string): string {
    if (unit.portraitPath?.trim() && !(excludePath && portraitUrlsEqual(unit.portraitPath, excludePath))) {
        if (portraitAssetExists(unit.portraitPath)) {
            return normalizePortraitWebPath(unit.portraitPath);
        }
    }
    if (unit.unitType === 'city') {
        const cityCulturePortrait = getCityCulturePortraitPath(
            unit.getEntity?.() as { id?: string; buildingStyle?: string; region?: string } | undefined,
            { factionId: unit.factionId ?? undefined, exclude: excludePath },
        );
        if (cityCulturePortrait) return cityCulturePortrait;
    }
    return pickCulture67Path(unit.factionId, excludePath);
}
