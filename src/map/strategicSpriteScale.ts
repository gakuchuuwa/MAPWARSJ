/**
 * 战略地图素材的 9 级基准尺寸。据点和军团在绘制时再乘 strategicZoomScale，地理坐标仍按地图投影。
 *
 * 视觉层级与铁律（ZOOM 9 下成 1 : 4 : 8 整比）：
 *   1. 据点城墙内单栋建筑（STRATEGIC_CITY_BUILDING_SCALE = 0.10）：
 *      - 平时为 0.10 × DE 原生像素（boxW）；放大 4 倍后即 0.40，与城外统一素材 100% 同大。
 *   1b. 特殊建筑/奇观名胜与树木（STRATEGIC_WONDER_SCALE = STRATEGIC_TREE_SCALE = 0.20）：
 *      - 特殊建筑（奇观/名胜）及自然树木与伴生树统一为 0.20 × DE 原生像素（即统一素材的 1/2、据点城墙内单栋建筑的 2 倍）。
 *      - 写实山林地貌开着时（默认），野外的树不用这个系数，大小一律按 PaintedTerrain.paintedTreeHeight；0.20 只管关掉时的大树和林场伴生树。
 *   2. 战略地图统一素材（STRATEGIC_SPRITE_SCALE = 0.40）：
 *      - 城外生产建筑（磨坊、房屋、船坞、牧栏、毡帐、营地）、农田/水田/牧场地块、灌木、渔船、商队/商船、采集果丛/矿石、战损尸骸残骸，
 *        共用系数 0.40 × DE 原生像素（boxW × boxH）。
 *      （农田、牧场、渔船等生产方式 ZOOM 11 起才显示，见 CityLifeAmbientLayer.PRODUCTION_ZOOM）
 *   2b. 生产方式人物、家畜、野生动物、空中飞鸟与海洋生物（STRATEGIC_ACTOR_SCALE = 0.60）：
 *      - 🔴 [2026-11-02 主人令「既然陆地动物是0.6，那么所有陆地，空中，海洋动物都应该是0.6」]
 *        村民（农夫/牧人/猎人/樵夫/矿工）、家畜/猎物、陆地野生动物、高空飞鸟与海洋生物（海豚/海龟/鱼群/鲸鱼/海怪）全部统一为 0.60 × DE 原生像素。
 *   3. 出征军团（STRATEGIC_ARMY_SCALE = 0.60）：
 *      - 🔴 [2026-12-26 主人令「改，就按 0.60」] 据点和山河重画后士兵显大，军团收到 0.60 × DE 原生像素，与人物动物同一比例。
 *        阵型间距、行军纵队、两军对阵距离、玩家人物都跟着这个系数走。
 *   3b. 战船（STRATEGIC_SHIP_SCALE = 0.80）：自己做的船模，按真实船长定大小再乘这个系数（`ships/ShipSprites.shipPixels`），海战场面同一把尺子。
 *   3c. 军团旗（STRATEGIC_FLAG_SCALE = 0.80）：不跟士兵缩，和据点旗差不多高，旗号才看得清。
 */
export const STRATEGIC_SPRITE_SCALE = 0.40;
/** 据点城墙内单栋建筑平时比例（= STRATEGIC_SPRITE_SCALE / 4 = 0.10；放大 4 倍后即 0.40，与城外建筑 100% 同大） */
export const STRATEGIC_CITY_BUILDING_SCALE = STRATEGIC_SPRITE_SCALE / 4;
/** 战略地图特殊建筑（奇观/名胜）与城外生产建筑比例（= STRATEGIC_SPRITE_SCALE / 2 = 0.20） */
export const STRATEGIC_WONDER_SCALE = STRATEGIC_SPRITE_SCALE / 2;
/** 战略地图大树比例；写实山林地貌开着时野外的树改按 PaintedTerrain.paintedTreeHeight（= STRATEGIC_SPRITE_SCALE / 2 = 0.20，与城外生产建筑同尺） */
export const STRATEGIC_TREE_SCALE = STRATEGIC_SPRITE_SCALE / 2;
/** 生产方式人物、家畜与野生动物比例（0.60） */
export const STRATEGIC_ACTOR_SCALE = 0.60;
/** 陆军军团与玩家人物比例 */
export const STRATEGIC_ARMY_SCALE = 0.60;
/** 战船比例（战略地图与海战场面共用） */
export const STRATEGIC_SHIP_SCALE = 0.80;
/** 军团旗比例（陆军、船队同大） */
export const STRATEGIC_FLAG_SCALE = 0.80;

/** 据点、军阵及其屏幕间距共用。8～12 级依次为 0.75、1、1.35、1.7、2 倍，连续缩放时线性过渡。 */
export function strategicZoomScale(zoom: number): number {
    if (zoom <= 8) return 0.75;
    if (zoom < 9) return 1 + (zoom - 9) * 0.25;
    if (zoom <= 11) return 1 + (zoom - 9) * 0.35;
    return Math.min(2, 1.7 + (zoom - 11) * 0.3);
}
