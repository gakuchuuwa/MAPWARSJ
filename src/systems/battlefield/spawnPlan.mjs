/**
 * 16∶9 开局远景里的四角。野战两军各占一个对角，攻城守方在城心。
 * 格坐标以 (60,60) 为中心，与 Scene13WarLayer.start 的换算一致。
 */
export const VERSION_SPAWN = 1;
const CELLS = 120, TW = 96, TH = 48;
// 底图是 2∶1，开场按高度铺满，左右各有一截在屏幕外。给营栅留 7 格，上下还要容纳斜阵两翼和旗杆。
export const SPAWN_VIEW_HALF_W = CELLS * TH / 2 * 16 / 9;
const CORNER_X = SPAWN_VIEW_HALF_W - 8 * TW;
const CORNER_Y = (CELLS / 2 - 16) * TH;
export const SPAWN_DIST_FROM_CENTER_PX = Math.hypot(CORNER_X, CORNER_Y);
export const SPAWN_GAP_PX = 2 * SPAWN_DIST_FROM_CENTER_PX;
export const LAND_WAR_ALL_PASSABLE = true;
const DIRS8 = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

/** 经纬度 → 八方向（从战场中心指向来处） */
export function bearing8(lat0, lng0, lat1, lng1) {
  const dN = (lat1 - lat0) * 111320;
  const dE = (lng1 - lng0) * 111320 * Math.cos((lat0 * Math.PI) / 180);
  const deg = (Math.atan2(dE, dN) * 180 / Math.PI + 360) % 360;   // 0=北，顺时针
  const idx = Math.round(deg / 45) % 8;
  return { dir: DIRS8[idx], deg: +deg.toFixed(1), idx };
}

/** 正东、西、南、北来时，用守方来向选另一轴。双方同向也保持对角。 */
export function planSpawns(o) {
  const C = o.cells ?? CELLS, c = C / 2;
  const A = bearing8(o.center.lat, o.center.lng, o.attackerFrom.lat, o.attackerFrom.lng);
  const siege = o.battleType === 'siege';
  const D = !siege && o.defenderFrom ? bearing8(o.center.lat, o.center.lng, o.defenderFrom.lat, o.defenderFrom.lng) : null;
  const ax = o.attackerFrom.lng - o.center.lng, ay = o.center.lat - o.attackerFrom.lat;
  const sx = Math.sign(ax) || (D && Math.sign(o.center.lng - o.defenderFrom.lng)) || (ay > 0 ? -1 : 1);
  const sy = Math.sign(ay) || (D && Math.sign(o.defenderFrom.lat - o.center.lat)) || sx;
  const corner = sx > 0 ? (sy > 0 ? 3 : 1) : (sy > 0 ? 5 : 7);
  const notes = [];
  let initial;
  // 陆战默认全图可走。传了地形判定时，两边一起换角或内收，仍然保持对角。
  for (const offset of [0, 2, -2, 4]) {
    const idx = (corner + offset + 8) % 8;
    for (const scale of [1, 0.85, 0.7, 0.55]) {
      const dx = (idx < 4 ? 1 : -1) * CORNER_X / TW * C / CELLS * scale;
      const dy = (idx === 1 || idx === 7 ? -1 : 1) * CORNER_Y / TH * C / CELLS * scale;
      const attacker = { x: c + dx, y: c + dy, dir: DIRS8[idx], deg: A.deg };
      const defender = { x: siege ? c : c - dx, y: siege ? c : c - dy,
        dir: DIRS8[(idx + 4) % 8], deg: D?.deg ?? null, atCenter: siege };
      initial ??= { attacker, defender, notes };
      if (o.walkableAt && (!o.walkableAt(attacker.x, attacker.y) || (!siege && !o.walkableAt(defender.x, defender.y)))) continue;
      if (offset || scale !== 1) notes.push(`原阵地不可走，改从 ${attacker.dir} 进场`);
      return { attacker, defender, notes };
    }
  }
  // 所有候选都被地形排除时保留原阵位，避免两军同时出现在地图中心。
  return initial;
}
