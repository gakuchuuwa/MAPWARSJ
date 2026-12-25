/**
 * 【无主据点（panshu）判定 · 单一真源】
 *
 * 🔴 [2026-11-20 主人令「把叛军删除，不设置叛军势力」]
 *   `panshu` 不再是势力：`FACTIONS` 里已无「叛军」这一条。它只剩**「无主据点」的内部标记**，
 *   用来表示「这里没有势力」（无武将、也没有史实归属）。
 *
 *   表现口径（2026-11-20 主人令「前550年，所有没有势力的据点，看文化，用文化旗帜」）：
 *   · 旗形、旗色、图案都按**该据点建筑文化**（见 `CityAssetManager.cityFlagClass`）；
 *   · 不征兵、不出征、不能作为交战方势力；
 *   · 势力名统一显示「无主」（`FactionManager.getFactionName`）。
 *
 * 用法：需要判断「这是不是无主据点」时一律调 `isBlankRebelFaction()`，不许在各处再写 `=== 'panshu'`。
 */

/** 无主据点（内部标记，不是势力） */
export const BLANK_REBEL_FACTION_ID = 'panshu';

/** 是不是无主据点（无字旗、无势力色、不出征的那种；不是历史起义政权） */
export function isBlankRebelFaction(factionId: string | null | undefined): boolean {
    return factionId === BLANK_REBEL_FACTION_ID;
}
