/**
 * 【无主据点（panshu）判定 · 单一真源】
 *
 * 🔴 [2026-11-20 主人令「把叛军删除，不设置叛军势力」]
 *   `panshu` 不再是势力：`FACTIONS` 里已无「叛军」这一条。它只剩**「无主据点」的内部标记**，
 *   用来表示「这里没有势力」（无武将、也没有史实归属）。
 *
 *   表现口径（2026-11-20 主人令「前550年，所有没有势力的据点，看文化，用文化旗帜」）：
 *   · 旗面不挂势力色，贴**该据点建筑文化**的文化符号（见 `CityAssetManager.isCultureFallbackFlag`）；
 *   · 不征兵、不出征、不能作为交战方势力；
 *   · 势力名统一显示「无主」（`FactionManager.getFactionName`）。
 *
 * ⚠️ 旧「叛军无字随机旗」（S10QZ 7–58，`.flag-rebel-*`）已不再使用；相关素材与
 *    `CityAssetManager` 里的旧代码保留只为兼容旧存档，勿再往新逻辑里接。
 *    旧占位势力 `panjun`（势力名「起义」）已于 2026-10-25 删除。
 *
 * 用法：需要判断「这是不是无主据点」时一律调 `isBlankRebelFaction()`，不许在各处再写 `=== 'panshu'`。
 */

/** 无主据点（内部标记，不是势力） */
export const BLANK_REBEL_FACTION_ID = 'panshu';

/** 是不是无主据点（无字旗、无势力色、不出征的那种；不是历史起义政权） */
export function isBlankRebelFaction(factionId: string | null | undefined): boolean {
    return factionId === BLANK_REBEL_FACTION_ID;
}
