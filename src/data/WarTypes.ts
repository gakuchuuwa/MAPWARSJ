/**
 * 13 战术战斗的兵种属性表（WAR_TYPES）。
 *
 * 2026-09-06 从 Scene13WarLayer.ts 原样搬来，一个字节没改：那边挂着音频/Worker/canvas,
 * 军团编辑器只想读数值却会被整层拖进来。这里是纯数据叶子模块，谁都能安全 import。
 * 数值来源仍是本机 empires2_x2_p1.dat（genieutils 实测抽取），改数值请照旧对 DE 本体核。
 */

// ── 兵种属性 ──
//   全面套用 AoE2 DE 真实数据（2026-08-16 主人定）：五维 = 血 hp / 攻 atk / 防(近防+远防) / 射程 rng / 射速 reload。
//   数值来自本机 empires2_x2_p1.dat（genieutils 实测抽取，非精锐基础档）。
//   相克废弃旧 C=1.8 全局系数，改用 DE 加成伤害（bonus）+ 近/远防减法自然涌现。
//   移速 spd 也取自 DE（DE speed 格/秒 × 40 = px/秒，与 rng / collision_size 同一把尺）。
//   🔴 [2026-11-04] 表里仍按「1 格 = 40px」记数（÷40 即 DE 原值）；战术层在 statsFor 里统一乘 DE_RULER_K
//      换到地图尺（1 格 = 53.67px，见 Scene13CombatMath）。重装剑士 45→38、骑士高级 56→54 已改回 DE 值。
//   🔴 [2026-10-09 主人令「唯一目标就是完美复刻 DE 的战术模式」] 此前 spd 是四个职业档常数
//      （cav 130 / melee 55 / ranged 50 / 攻城象 40），实测比 DE 真值快 1.3~2.3 倍
//      （骑兵 130 vs DE 中位 56，快 2.32 倍）——骑兵因此像瞬移包抄。现已全表对齐 DE。
export interface WarType {
    name: string;
    /** 近战 / 骑兵 / 远程（决定移动速度组、风筝等行为；伤害类型看 dmgType） */
    cls: 'melee' | 'cav' | 'ranged';
    /**
     * 尺寸倍率（象兵大、骑兵略大）；**只作用于渲染缩放，不参与战斗/碰撞结算**。
     * 🔴 [2026-10-09 主人令「所有战略，战术，所有兵模显示的比例都应该一致」]
     *    两个模式同源：13 战术 `Scene13WarLayer`（UNIT_PX × sz / 64）与战略地图方阵
     *    `LegionPhalanxDrawer`（SPRITE_BASE_H × 地图倍率 × slot比例 × sz / 64）都乘它。
     *    改前地图侧漏乘，战象在地图上比 13 里大 1.25~1.8 倍、骑兵小 13%。
     * 🔴 [2026-09-09 主人定] 攻城器械一律 sz=1：素材本身的车身尺寸就是它该有的大小，
     *    额外倍率会让攻城塔在 30 秒攻城阶段比同队冲车/投石机大出一圈（原 1.4 已改回 1）。
     */
    sz: number;
    /** 范围伤（象兵） */
    aoe?: boolean;
    /** 放风筝距离（弓骑） */
    kite?: number;
    /** 血（DE hit_points） */
    hp: number;
    /** 攻（DE displayed_attack，基础攻击） */
    atk: number;
    /** 近防（DE melee armor） */
    meleeArmor: number;
    /** 远防（DE pierce armor） */
    pierceArmor: number;
    /** 射程（px = DE max_range × 40；0 = 贴身白刃） */
    rng: number;
    /** 装填时间（秒，DE reload_time，即射速） */
    reload: number;
    /** 伤害类型（DE attack class：3=pierce / 4=melee） */
    dmgType: 'melee' | 'pierce';
    /** 移动速度（px/秒，保留原值） */
    spd: number;
    /** 加成伤害（DE attacks 非 3/4 类）：护甲类 → 额外攻击 */
    bonus?: Record<number, number>;
    /** 自身护甲类（DE armors 非 3/4 类，供被加成伤害命中判定） */
    armorTags?: number[];
}

// 数值一律来自本机 empires2_x2_p1.dat（genieutils 实测抽取），非精锐基础档。
// 相克不再用全局 C=1.8：改用 DE 加成伤害（bonus：护甲类 → 额外攻击）+ 近/远防减法。
// bonus / armorTags 的键 = DE 护甲类（armor class）编号。常用：1=步兵 3=基础穿刺 4=基础近战
//   5=战象 8=骑兵 11=建筑 13=石质防御 15=射手 16=船 17=冲车 19=独特单位 20=攻城武器
//   21=标准建筑 22=城墙 26=城堡 27=长枪 28=弓骑 29=鹰勇士 30=骆驼 31=有机。
//   ⚠️ 21 是「标准建筑」不是步兵（步兵是 1）——希腊雇佣重步兵 bonus{21:2} 是对建筑加成，非反步兵。
// 移速 spd = DE speed（格/秒）× 40。有 DE id 映射的走真值，其余按同类 DE 中位
//   （步兵 38 / 骑兵 56 / 远程 38 / 象与攻城 32）。改动脚本 scratch/_de_spd_apply.mjs。
// rng = DE max_range × 40（px）；0 = 贴身白刃。
export const WAR_TYPES: Record<string, WarType> = {
    ji_infantry: { name: '华夏戟兵', cls: 'melee', sz: 1, hp: 55, atk: 4, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 3.0, spd: 40, dmgType: 'melee', bonus: { 5: 25, 8: 22, 16: 16, 21: 1, 29: 1, 30: 18, 35: 7 }, armorTags: [27, 1, 31] },
    ji_infantry_elite: { name: '华夏戟兵精锐', cls: 'melee', sz: 1, hp: 60, atk: 6, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 3.0, spd: 40, dmgType: 'melee', bonus: { 5: 28, 8: 32, 16: 17, 21: 1, 29: 1, 30: 26, 35: 7 }, armorTags: [27, 1, 31] },
    aztec_raider: { name: '阿兹特克突袭者高级', cls: 'cav', sz: 1, hp: 100, atk: 10, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 1.8, spd: 54, dmgType: 'melee', armorTags: [8, 31] },

    manatarms: { name: '武装剑士', cls: 'melee', sz: 1, hp: 45, atk: 6, meleeArmor: 0, pierceArmor: 1, rng: 0, reload: 2.0, spd: 38, dmgType: 'melee', bonus: { 21: 2, 29: 2 }, armorTags: [1, 31] },
    sunda_royal_fighter: { name: '爪哇巽他皇家战士高级', cls: 'melee', sz: 1, hp: 90, atk: 15, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2.0, spd: 48, dmgType: 'melee', bonus: { 29: 2, 21: 1 }, armorTags: [1, 31] },
    envoy: { name: '英雄 柏朗嘉宾 意大利', cls: 'cav', sz: 1, hp: 250, atk: 12, meleeArmor: 3, pierceArmor: 3, rng: 0, reload: 2.0, spd: 60, dmgType: 'melee', armorTags: [8, 31] },
    scout_cavalry: { name: '斥候骑兵', cls: 'cav', sz: 1, hp: 45, atk: 3, meleeArmor: 0, pierceArmor: 2, rng: 0, reload: 2.0, spd: 48, dmgType: 'melee', bonus: { 25: 6 }, armorTags: [8, 31] },
    light_cavalry: { name: '轻骑兵', cls: 'cav', sz: 1, hp: 60, atk: 7, meleeArmor: 0, pierceArmor: 2, rng: 0, reload: 2.0, spd: 60, dmgType: 'melee', bonus: { 25: 10 }, armorTags: [8, 31] },
    frankish_paladin: { name: '中世纪枪骑兵', cls: 'cav', sz: 1, hp: 150, atk: 16, meleeArmor: 2, pierceArmor: 3, rng: 0, reload: 2.0, spd: 58, dmgType: 'melee', armorTags: [8, 31] },
    siege_ballista: { name: '古典波斯攻城弩炮', cls: 'ranged', sz: 1, hp: 40, atk: 11, meleeArmor: 0, pierceArmor: 7, rng: 280, reload: 3.6, spd: 26, dmgType: 'pierce', bonus: { 1: 1, 5: 7, 11: 3, 17: 1 }, armorTags: [20, 31] },

    tarantine_cavalry: { name: '塔兰托骑兵特殊', cls: 'cav', sz: 1, hp: 60, atk: 4, meleeArmor: 0, pierceArmor: 0, rng: 240, reload: 2.7, spd: 54, dmgType: 'pierce', bonus: { 1: 3, 15: 4, 27: 4, 28: 2 }, armorTags: [15, 8, 28, 19, 31, 38] },
    varangian_jarl: { name: '瓦良格首领', cls: 'cav', sz: 1, hp: 65, atk: 9, meleeArmor: 2, pierceArmor: 1, rng: 160, reload: 2, spd: 56, dmgType: 'pierce', bonus: { 1: 3, 39: -3 }, armorTags: [15, 8, 28, 19, 31, 38] },   // DE 本体数值，2026-10-05 补
    elite_varangian_jarl: { name: '瓦良格首领精锐', cls: 'cav', sz: 1, hp: 75, atk: 10, meleeArmor: 2, pierceArmor: 1, rng: 200, reload: 2, spd: 56, dmgType: 'pierce', bonus: { 1: 4, 39: -3 }, armorTags: [15, 8, 28, 19, 31, 38] },   // DE 本体数值，2026-10-05 补
    light_infantry: { name: '轻步兵', cls: 'melee', sz: 1, hp: 40, atk: 4, meleeArmor: 0, pierceArmor: 1, rng: 0, reload: 2.0, spd: 36, dmgType: 'melee', armorTags: [1, 31] },
    // 🔴 [2026-09-05 玩家] 原为乱入者（借用关羽 DE 素材）。⚠️ 估值：本机 scratch 里没有该英雄的 dat 抽取数据，
    //    按 DE 英雄骑兵档估（血厚、攻高、装填快、骑速）；主人若从 DE 本体核出真值直接改这一行。
    // 🔴 [2026-10-22 主人「该修复的修复」] 玩家早已不用这个素材（2026-09-09 主人令「玩家任何时候都不许显示成关羽」，
    //    见 PlayerConfig.heroKeyForRank），名字还挂着「乱入者」是旧账；按素材本身改名，与其他英雄同一写法
    guanyu: { name: '英雄 关羽 巴蜀', cls: 'cav', sz: 1, hp: 400, atk: 15, meleeArmor: 3, pierceArmor: 3, rng: 0, reload: 2.0, spd: 60, dmgType: 'melee', bonus: { 1: 4, 8: 4 }, armorTags: [8, 31] },
    heavy_infantry: { name: '重步兵', cls: 'melee', sz: 1, hp: 75, atk: 7, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2.0, spd: 38, dmgType: 'melee', armorTags: [1, 31] },
    shield: { name: '欧洲近卫兵高级', cls: 'melee', sz: 1, hp: 70, atk: 14, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2.0, spd: 38, dmgType: 'melee', bonus: { 21: 4, 29: 8 }, armorTags: [1, 31] },
    spear: { name: '青州兵', cls: 'melee', sz: 1, hp: 55, atk: 4, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 3.0, spd: 40, dmgType: 'melee', bonus: { 5: 25, 8: 22, 16: 16, 21: 1, 29: 1, 30: 18, 35: 7 }, armorTags: [27, 1, 31] },
    axe: { name: '蛮族兵', cls: 'melee', sz: 1, hp: 54, atk: 12, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2.0, spd: 42, dmgType: 'melee', bonus: { 21: 2, 29: 2 }, armorTags: [1, 19, 31] },
    armored: { name: '藤甲兵', cls: 'melee', sz: 1, hp: 60, atk: 9, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2.0, spd: 38, dmgType: 'melee', bonus: { 21: 3, 29: 6 }, armorTags: [1, 31] },
    samurai: { name: '日本武士', cls: 'melee', sz: 1, hp: 70, atk: 10, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 1.9, spd: 40, dmgType: 'melee', bonus: { 19: 10, 21: 2, 29: 2 }, armorTags: [1, 19, 31] },
    ronin: { name: '浪人', cls: 'melee', sz: 1, hp: 70, atk: 10, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 1.9, spd: 40, dmgType: 'melee', bonus: { 19: 10, 21: 2, 29: 2 }, armorTags: [1, 19, 31] },
    samurai_elite: { name: '日本武士精锐', cls: 'melee', sz: 1, hp: 80, atk: 12, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 1.9, spd: 40, dmgType: 'melee', bonus: { 19: 12, 21: 3, 29: 3 }, armorTags: [1, 19, 31] },
    elephant: { name: '南亚战象', cls: 'melee', sz: 1, aoe: true, hp: 450, atk: 15, meleeArmor: 1, pierceArmor: 2, rng: 0, reload: 2.0, spd: 32, dmgType: 'melee', bonus: { 11: 30, 13: 30 }, armorTags: [5, 8, 19, 31] },
    eastern_swordsman: { name: '穆斯林东方剑士特殊', cls: 'melee', sz: 1, hp: 60, atk: 9, meleeArmor: 0, pierceArmor: 1, rng: 0, reload: 2.0, spd: 36, dmgType: 'melee', bonus: { 29: 6 }, armorTags: [1, 31] },
    hei_kuang: { name: '南北朝黑光铠骑兵', cls: 'cav', sz: 1, hp: 60, atk: 11, meleeArmor: 4, pierceArmor: 3, rng: 0, reload: 1.8, spd: 54, dmgType: 'melee', armorTags: [8, 31] },
    fire_archer: { name: '吴火焰弓箭手', cls: 'ranged', sz: 1, hp: 35, atk: 5, meleeArmor: 0, pierceArmor: 0, rng: 360, reload: 3.5, spd: 38, dmgType: 'pierce', bonus: { 16: 3, 20: 1, 21: 4, 27: 2 }, armorTags: [15, 19, 31] },
    iron_pagoda: { name: '女真铁浮屠', cls: 'cav', sz: 1, hp: 115, atk: 12, meleeArmor: 1, pierceArmor: 3, rng: 0, reload: 2.15, spd: 56, dmgType: 'melee', armorTags: [8, 19, 31] },
    kipchak: { name: '库曼钦察弓骑', cls: 'cav', sz: 1, kite: 70, hp: 40, atk: 4, meleeArmor: 0, pierceArmor: 0, rng: 160, reload: 2.2, spd: 56, dmgType: 'pierce', bonus: { 27: 1 }, armorTags: [28, 15, 8, 19, 31] },
    longbowman_elite: { name: '不列颠长弓兵精锐', cls: 'ranged', sz: 1, hp: 40, atk: 7, meleeArmor: 0, pierceArmor: 1, rng: 240, reload: 2.0, spd: 38, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [15, 19, 31] },
    pikeman: { name: '长枪兵', cls: 'melee', sz: 1, hp: 55, atk: 4, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 3.0, spd: 40, dmgType: 'melee', bonus: { 5: 25, 8: 22, 16: 16, 21: 1, 29: 1, 30: 18, 35: 7 }, armorTags: [27, 1, 31] },
    cav_archer: { name: '骑射手', cls: 'cav', sz: 1, kite: 70, hp: 50, atk: 6, meleeArmor: 0, pierceArmor: 0, rng: 160, reload: 2.0, spd: 56, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [28, 15, 8, 31] },
    chukonu: { name: '中国诸葛弩', cls: 'ranged', sz: 1, hp: 45, atk: 8, meleeArmor: 0, pierceArmor: 0, rng: 160, reload: 3.0, spd: 38, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [15, 19, 31] },
    white_feather_guard: { name: '蜀白毦兵', cls: 'melee', sz: 1, hp: 95, atk: 7, meleeArmor: 0, pierceArmor: 2, rng: 0, reload: 2.0, spd: 38, dmgType: 'melee', bonus: { 5: 8, 8: 8, 21: 2, 29: 4, 30: 6 }, armorTags: [1, 19, 31] },
    elite_white_feather_guard: { name: '蜀白毦兵精锐', cls: 'melee', sz: 1, hp: 100, atk: 8, meleeArmor: 0, pierceArmor: 3, rng: 0, reload: 2.0, spd: 38, dmgType: 'melee', bonus: { 5: 8, 8: 8, 21: 2, 29: 4, 30: 7 }, armorTags: [1, 19, 31] },
    rattan_archer: { name: '越南藤弓兵', cls: 'ranged', sz: 1, hp: 40, atk: 6, meleeArmor: 0, pierceArmor: 4, rng: 160, reload: 2.0, spd: 44, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [15, 19, 31] },
    elite_fire_lancer: { name: '南宋火矛手高级', cls: 'melee', sz: 1, hp: 85, atk: 10, meleeArmor: 2, pierceArmor: 1, rng: 0, reload: 2.0, spd: 38, dmgType: 'melee', bonus: { 5: 15, 8: 15, 16: 12, 21: 1, 30: 12 }, armorTags: [29, 1, 31, 23] },
    elite_fire_archer: { name: '吴火焰弓箭手精锐', cls: 'ranged', sz: 1, hp: 40, atk: 6, meleeArmor: 0, pierceArmor: 0, rng: 400, reload: 3.5, spd: 38, dmgType: 'pierce', bonus: { 16: 4, 20: 1, 21: 4, 27: 2 }, armorTags: [15, 19, 31] },
    elite_chukonu: { name: '中国诸葛弩精锐', cls: 'ranged', sz: 1, hp: 50, atk: 10, meleeArmor: 0, pierceArmor: 0, rng: 160, reload: 3.0, spd: 38, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [15, 19, 31] },
    tarkan: { name: '匈奴答剌罕骑兵', cls: 'cav', sz: 1, hp: 100, atk: 8, meleeArmor: 1, pierceArmor: 3, rng: 0, reload: 1.9, spd: 56, dmgType: 'melee', bonus: { 11: 8, 13: 12, 22: 8, 26: 10 }, armorTags: [8, 19, 31] },
    elite_tarkan: { name: '匈奴答剌罕骑兵精锐', cls: 'cav', sz: 1, hp: 150, atk: 11, meleeArmor: 1, pierceArmor: 4, rng: 0, reload: 1.9, spd: 56, dmgType: 'melee', bonus: { 11: 10, 13: 12, 22: 10, 26: 10 }, armorTags: [8, 19, 31] },
    elite_guardsman: { name: '古典长戟兵', cls: 'melee', sz: 1, hp: 60, atk: 6, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 3.0, spd: 40, dmgType: 'melee', bonus: { 5: 28, 8: 32, 16: 17, 21: 1, 29: 1, 30: 26, 35: 7 }, armorTags: [27, 1, 31] },
    steppe_lancer: { name: '草原枪骑兵', cls: 'cav', sz: 1, hp: 60, atk: 9, meleeArmor: 0, pierceArmor: 1, rng: 40, reload: 2.0, spd: 58, dmgType: 'melee', armorTags: [8, 31] },
    // 🔴 [2026-08-19 主人定] 忍者 spd 55→115：全表骑兵统一 130、近战 40~55，原来的 55 是步兵档，
    //    绕后奇袭要走很长一段才接敌，慢得看不出突击感。取 115 = 骑兵的 88%，「比骑兵慢一点」。
    //    与 DE 原型也对得上：AoE2 的 Ninja 速度 1.5，比骑士 1.35 还快，本来就是高机动刺客。
    ninja: { name: '日本忍者特殊', cls: 'melee', sz: 1, hp: 50, atk: 9, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 1.8, spd: 55, dmgType: 'melee', bonus: { 21: 2, 29: 2, 36: 9 }, armorTags: [1, 31] },
    liao_dao: { name: '契丹辽刀手', cls: 'melee', sz: 1, hp: 75, atk: 9, meleeArmor: 3, pierceArmor: 1, rng: 0, reload: 2.4, spd: 40, dmgType: 'melee', bonus: { 21: 2, 29: 2 }, armorTags: [1, 19, 31] },
    elite_liao_dao: { name: '契丹辽刀手精锐', cls: 'melee', sz: 1, hp: 85, atk: 13, meleeArmor: 3, pierceArmor: 1, rng: 0, reload: 2.4, spd: 40, dmgType: 'melee', bonus: { 21: 3, 29: 3 }, armorTags: [1, 19, 31] },
    fire_lancer: { name: '南宋火矛手', cls: 'melee', sz: 1, hp: 65, atk: 9, meleeArmor: 1, pierceArmor: 0, rng: 0, reload: 2.0, spd: 38, dmgType: 'melee', bonus: { 5: 5, 8: 5, 16: 4, 21: 1, 30: 4 }, armorTags: [29, 1, 31, 23] },
    swordsman: { name: '剑士', cls: 'melee', sz: 1, hp: 45, atk: 6, meleeArmor: 0, pierceArmor: 1, rng: 0, reload: 2.0, spd: 38, dmgType: 'melee', bonus: { 21: 2, 29: 2 }, armorTags: [1, 31] },
    kamayuk: { name: '印加枪兵长', cls: 'melee', sz: 1, hp: 70, atk: 7, meleeArmor: 1, pierceArmor: 0, rng: 40, reload: 2.0, spd: 40, dmgType: 'melee', bonus: { 5: 20, 8: 8, 30: 6 }, armorTags: [1, 19, 31] },
    xianbei_raider: { name: '鲜卑掠骑兵', cls: 'cav', sz: 1, kite: 70, hp: 30, atk: 5, meleeArmor: 0, pierceArmor: 0, rng: 160, reload: 1.8, spd: 56, dmgType: 'pierce', bonus: { 1: 1, 27: 3 }, armorTags: [28, 15, 8, 19, 31] },
    tiger_rider: { name: '魏虎骑兵', cls: 'cav', sz: 1, hp: 110, atk: 11, meleeArmor: 0, pierceArmor: 4, rng: 0, reload: 1.9, spd: 54, dmgType: 'melee', bonus: { 15: 6 }, armorTags: [8, 19, 31] },
    jian_swordsman: { name: '华夏步兵', cls: 'melee', sz: 1, hp: 70, atk: 8, meleeArmor: 0, pierceArmor: 5, rng: 0, reload: 2.0, spd: 40, dmgType: 'melee', bonus: { 15: 4, 21: 2 }, armorTags: [1, 31, 29, 19] },
    imperial_skirmisher: { name: '越南掷矛手高级', cls: 'ranged', sz: 1, hp: 35, atk: 4, meleeArmor: 0, pierceArmor: 5, rng: 200, reload: 3.0, spd: 38, dmgType: 'pierce', bonus: { 15: 5, 27: 4, 28: 3, 35: 3 }, armorTags: [15, 31, 38] },
    war_elephant: { name: '波斯战象', cls: 'melee', sz: 1, aoe: true, hp: 450, atk: 15, meleeArmor: 1, pierceArmor: 2, rng: 0, reload: 2.0, spd: 32, dmgType: 'melee', bonus: { 11: 30, 13: 30 }, armorTags: [5, 8, 19, 31] },
    karambit_warrior: { name: '马来爪刀勇士', cls: 'melee', sz: 1, hp: 30, atk: 7, meleeArmor: 0, pierceArmor: 1, rng: 0, reload: 2.0, spd: 48, dmgType: 'melee', bonus: { 29: 2 }, armorTags: [1, 19, 31] },
    karambit_warrior_elite: { name: '马来爪刀勇士精锐', cls: 'melee', sz: 1, hp: 40, atk: 8, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2.0, spd: 48, dmgType: 'melee', bonus: { 21: 1, 29: 2 }, armorTags: [1, 19, 31] },
    arambai: { name: '缅甸飞镖骑兵', cls: 'cav', sz: 1, hp: 60, atk: 12, meleeArmor: 0, pierceArmor: 1, rng: 200, reload: 2.0, spd: 52, dmgType: 'pierce', bonus: { 17: 2 }, armorTags: [19, 28, 15, 8, 31] },
    mangudai: { name: '蒙古突骑', cls: 'cav', sz: 1, kite: 70, hp: 60, atk: 6, meleeArmor: 0, pierceArmor: 0, rng: 160, reload: 2.1, spd: 56, dmgType: 'pierce', bonus: { 20: 3, 27: 1 }, armorTags: [28, 15, 8, 19, 31] },
    keshik: { name: '鞑靼怯薛军', cls: 'cav', sz: 1, hp: 120, atk: 9, meleeArmor: 1, pierceArmor: 2, rng: 0, reload: 1.9, spd: 56, dmgType: 'melee', armorTags: [8, 19, 31] },
    boyar: { name: '斯拉夫贵族铁骑', cls: 'cav', sz: 1, hp: 100, atk: 12, meleeArmor: 4, pierceArmor: 2, rng: 0, reload: 1.9, spd: 52, dmgType: 'melee', armorTags: [8, 19, 31] },
    savar: { name: '萨珊波斯萨瓦兰骑兵高级', cls: 'cav', sz: 1, hp: 145, atk: 14, meleeArmor: 3, pierceArmor: 4, rng: 0, reload: 1.8, spd: 54, dmgType: 'melee', bonus: { 15: 2 }, armorTags: [8, 31] },
    elite_kipchak: { name: '库曼钦察弓骑精锐', cls: 'cav', sz: 1, kite: 70, hp: 45, atk: 5, meleeArmor: 0, pierceArmor: 0, rng: 160, reload: 2.2, spd: 56, dmgType: 'pierce', bonus: { 27: 1 }, armorTags: [28, 15, 8, 19, 31] },
    elite_composite_bowman: { name: '亚美尼亚复合弓手精锐', cls: 'ranged', sz: 1, hp: 50, atk: 4, meleeArmor: 2, pierceArmor: 0, rng: 160, reload: 2.0, spd: 38, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [15, 19, 31] },
    camel_heavy: { name: '骆驼骑兵高级', cls: 'cav', sz: 1, hp: 120, atk: 7, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2.0, spd: 58, dmgType: 'melee', bonus: { 8: 18, 16: 9, 30: 9, 35: 7 }, armorTags: [30, 31, 39] },
    cav_archer_heavy: { name: '骑射手高级', cls: 'cav', sz: 1, kite: 70, hp: 60, atk: 7, meleeArmor: 1, pierceArmor: 0, rng: 160, reload: 2.0, spd: 56, dmgType: 'pierce', bonus: { 27: 4 }, armorTags: [28, 15, 8, 31] },
    composite_bowman: { name: '亚美尼亚复合弓手', cls: 'ranged', sz: 1, hp: 40, atk: 4, meleeArmor: 1, pierceArmor: 0, rng: 160, reload: 2.0, spd: 38, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [15, 19, 31] },
    elite_steppe_lancer: { name: '草原枪骑兵高级', cls: 'cav', sz: 1, hp: 80, atk: 11, meleeArmor: 0, pierceArmor: 2, rng: 40, reload: 2.0, spd: 58, dmgType: 'melee', armorTags: [8, 31] },
    throwing_axeman: { name: '法兰克掷斧兵', cls: 'ranged', sz: 1, hp: 60, atk: 7, meleeArmor: 0, pierceArmor: 0, rng: 120, reload: 2.0, spd: 40, dmgType: 'melee', bonus: { 21: 1, 29: 1 }, armorTags: [1, 19, 31] },
    champion: { name: '冠军剑士', cls: 'melee', sz: 1, hp: 70, atk: 14, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2.0, spd: 38, dmgType: 'melee', bonus: { 21: 4, 29: 8 }, armorTags: [1, 31] },
    crossbowman: { name: '劲弩手', cls: 'ranged', sz: 1, hp: 35, atk: 5, meleeArmor: 0, pierceArmor: 0, rng: 200, reload: 2.0, spd: 38, dmgType: 'pierce', bonus: { 27: 3 }, armorTags: [15, 31] },
    paladin: { name: '欧洲游侠高级', cls: 'cav', sz: 1, hp: 160, atk: 14, meleeArmor: 2, pierceArmor: 3, rng: 0, reload: 1.9, spd: 54, dmgType: 'melee', armorTags: [8, 31] },
    coustillier: { name: '勃艮第马上轻骑', cls: 'cav', sz: 1, hp: 115, atk: 8, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 1.9, spd: 54, dmgType: 'melee', armorTags: [8, 19, 31] },
    heavy_pikeman: { name: '欧洲重装长枪兵特殊', cls: 'melee', sz: 1, hp: 75, atk: 4, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 3.0, spd: 40, dmgType: 'melee', bonus: { 5: 25, 8: 22, 16: 16, 21: 1, 29: 1, 30: 18, 35: 7 }, armorTags: [27, 1, 31] },
    arbalest: { name: '劲弩手高级', cls: 'ranged', sz: 1, hp: 40, atk: 6, meleeArmor: 0, pierceArmor: 0, rng: 200, reload: 2.0, spd: 38, dmgType: 'pierce', bonus: { 27: 3 }, armorTags: [15, 31] },
    hei_kuang_heavy: { name: '南北朝黑光铠骑兵高级', cls: 'cav', sz: 1, hp: 90, atk: 12, meleeArmor: 4, pierceArmor: 3, rng: 0, reload: 1.8, spd: 54, dmgType: 'melee', bonus: { 1: 1 }, armorTags: [8, 31] },
    mangudai_elite: { name: '蒙古突骑精锐', cls: 'cav', sz: 1, kite: 70, hp: 60, atk: 8, meleeArmor: 1, pierceArmor: 0, rng: 160, reload: 2.1, spd: 56, dmgType: 'pierce', bonus: { 20: 5, 27: 1 }, armorTags: [28, 15, 8, 19, 31] },
    pattiyoda_longbowman: { name: '帕提尤达长弓兵', cls: 'ranged', sz: 1, hp: 50, atk: 7, meleeArmor: 0, pierceArmor: 0, rng: 160, reload: 2.2, spd: 36, dmgType: 'pierce', bonus: { 5: 4, 27: 2 }, armorTags: [15, 19, 31] },
    elite_pattiyoda_longbowman: { name: '帕提尤达长弓兵精锐', cls: 'ranged', sz: 1, hp: 60, atk: 8, meleeArmor: 2, pierceArmor: 0, rng: 160, reload: 2.2, spd: 36, dmgType: 'pierce', bonus: { 5: 4, 27: 2 }, armorTags: [15, 19, 31] },
    battle_elephant: { name: '战斗象', cls: 'melee', sz: 1, aoe: true, hp: 250, atk: 12, meleeArmor: 1, pierceArmor: 2, rng: 0, reload: 2.0, spd: 36, dmgType: 'melee', bonus: { 11: 4, 13: 4 }, armorTags: [5, 8, 31] },
    armored_elephant: { name: '装甲攻城战象', cls: 'melee', sz: 1, aoe: true, hp: 250, atk: 12, meleeArmor: 1, pierceArmor: 2, rng: 0, reload: 2.0, spd: 36, dmgType: 'melee', bonus: { 11: 90, 20: 25 }, armorTags: [5, 8, 20, 17, 31] },
    elite_armored_elephant: { name: '装甲攻城战象高级', cls: 'melee', sz: 1, aoe: true, hp: 220, atk: 4, meleeArmor: -2, pierceArmor: 150, rng: 0, reload: 3.0, spd: 24, dmgType: 'melee', bonus: { 11: 105, 20: 35 }, armorTags: [5, 8, 20, 17, 31] },
    ballista_elephant: { name: '高棉弩炮战象', cls: 'ranged', sz: 1, hp: 250, atk: 9, meleeArmor: 0, pierceArmor: 3, rng: 200, reload: 2.5, spd: 32, dmgType: 'pierce', bonus: { 11: 2, 13: 3, 16: 8, 18: 100, 21: 3 }, armorTags: [8, 19, 5, 20, 31, 37] },
    elephant_archer: { name: '象弓骑兵', cls: 'ranged', sz: 1, hp: 230, atk: 6, meleeArmor: 0, pierceArmor: 2, rng: 160, reload: 2.0, spd: 36, dmgType: 'pierce', armorTags: [15, 8, 5, 28, 31] },
    bayinnaung_elephant: { name: '莽应龙御驾战象', cls: 'melee', sz: 1, aoe: true, hp: 400, atk: 18, meleeArmor: 1, pierceArmor: 3, rng: 0, reload: 2.0, spd: 30, dmgType: 'melee', bonus: { 11: 10, 13: 10 }, armorTags: [5, 8, 19, 31, 36] },
    dagnajan_elephant: { name: '达格纳詹御驾战象', cls: 'ranged', sz: 1, hp: 930, atk: 12, meleeArmor: 1, pierceArmor: 7, rng: 160, reload: 2.5, spd: 36, dmgType: 'pierce', bonus: { 21: 4, 13: 4 }, armorTags: [15, 8, 19, 5, 28, 31, 36] },
    porus_elephant: { name: '波鲁斯王战象', cls: 'melee', sz: 1, aoe: true, hp: 530, atk: 16, meleeArmor: 1, pierceArmor: 5, rng: 0, reload: 2.5, spd: 36, dmgType: 'melee', bonus: { 21: 4, 13: 4 }, armorTags: [5, 8, 19, 31, 36] },
    rattan_archer_elite: { name: '越南藤弓兵精锐', cls: 'ranged', sz: 1, hp: 45, atk: 7, meleeArmor: 0, pierceArmor: 6, rng: 200, reload: 2.0, spd: 44, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [15, 19, 31] },
    legionary: { name: '罗马军团步兵', cls: 'melee', sz: 1, hp: 75, atk: 12, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2.0, spd: 36, dmgType: 'melee', bonus: { 21: 2, 29: 2 }, armorTags: [1, 31] },
    lancer: { name: '古典枪骑兵', cls: 'cav', sz: 1, hp: 60, atk: 7, meleeArmor: 0, pierceArmor: 2, rng: 0, reload: 2.0, spd: 60, dmgType: 'melee', bonus: { 25: 10 }, armorTags: [8, 31] },
    heavy_cavalry: { name: '欧洲重骑兵重装', cls: 'cav', sz: 1, hp: 100, atk: 10, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 1.8, spd: 54, dmgType: 'melee', armorTags: [8, 31] },
    general_cavalry: { name: '华夏虎豹骑高级', cls: 'cav', sz: 1, hp: 110, atk: 11, meleeArmor: 0, pierceArmor: 4, rng: 0, reload: 1.9, spd: 54, dmgType: 'melee', bonus: { 15: 6 }, armorTags: [8, 19, 31] },
    horse_archer: { name: '突骑兵', cls: 'cav', sz: 1, kite: 70, hp: 50, atk: 6, meleeArmor: 0, pierceArmor: 0, rng: 160, reload: 2.0, spd: 56, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [28, 15, 8, 31] },
    archer: { name: '步弓手', cls: 'ranged', sz: 1, hp: 30, atk: 4, meleeArmor: 0, pierceArmor: 0, rng: 160, reload: 2.0, spd: 38, dmgType: 'pierce', bonus: { 27: 3 }, armorTags: [15, 31] },
    ballista: { name: '华夏元戎弩高级', cls: 'ranged', sz: 1, hp: 40, atk: 11, meleeArmor: 0, pierceArmor: 7, rng: 280, reload: 3.6, spd: 26, dmgType: 'pierce', bonus: { 1: 1, 5: 7, 11: 3, 17: 1 }, armorTags: [20, 31] },
    amazon_archer: { name: '亚马逊女弓手特殊', cls: 'ranged', sz: 1, hp: 45, atk: 5, meleeArmor: 0, pierceArmor: 1, rng: 160, reload: 1.9, spd: 44, dmgType: 'pierce', bonus: { 1: 1, 27: 2 }, armorTags: [15, 31] },
    amazon_warrior: { name: '亚马逊女战士特殊', cls: 'melee', sz: 1, hp: 45, atk: 8, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2.0, spd: 44, dmgType: 'melee', bonus: { 21: 2, 29: 2 }, armorTags: [1, 31] },
    bactrian_archer: { name: '巴克特里亚弓手特殊', cls: 'ranged', sz: 1, hp: 60, atk: 6, meleeArmor: 3, pierceArmor: 1, rng: 200, reload: 1.8, spd: 38, dmgType: 'pierce', bonus: { 8: 5, 27: 2 }, armorTags: [15, 31] },
    battering_ram: { name: '轻型攻城槌', cls: 'melee', sz: 1, hp: 175, atk: 2, meleeArmor: -3, pierceArmor: 180, rng: 0, reload: 5.0, spd: 24, dmgType: 'melee', bonus: { 11: 150, 20: 40 }, armorTags: [17, 20, 31] },
    berserk: { name: '维京狂战士', cls: 'melee', sz: 1, hp: 54, atk: 12, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2.0, spd: 42, dmgType: 'melee', bonus: { 21: 2, 29: 2 }, armorTags: [1, 19, 31] },
    blackwood_archer: { name: '图皮黑木弓箭手', cls: 'ranged', sz: 1, hp: 20, atk: 4, meleeArmor: 0, pierceArmor: 0, rng: 200, reload: 1.5, spd: 44, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [15, 19, 31] },
    bolas_rider: { name: '马普切套索骑兵', cls: 'cav', sz: 1, hp: 55, atk: 5, meleeArmor: 0, pierceArmor: 1, rng: 160, reload: 2.0, spd: 60, dmgType: 'pierce', bonus: { 8: 2, 17: 2, 30: 2 }, armorTags: [19, 28, 15, 8, 31] },
    bombard_cannon: { name: '手推攻城火炮', cls: 'ranged', aoe: true, sz: 1, hp: 80, atk: 40, meleeArmor: 2, pierceArmor: 5, rng: 480, reload: 6.5, spd: 28, dmgType: 'melee', bonus: { 11: 200, 13: 40, 16: 40, 20: 20, 37: 40 }, armorTags: [20, 23, 31] },
    camel_archer: { name: '柏柏尔骆驼弓骑', cls: 'cav', sz: 1, kite: 70, hp: 55, atk: 7, meleeArmor: 0, pierceArmor: 1, rng: 160, reload: 2.0, spd: 56, dmgType: 'pierce', bonus: { 28: 4 }, armorTags: [19, 28, 30, 15, 31, 39] },
    camel_raider: { name: '阿拉伯骆驼突袭者特殊', cls: 'cav', sz: 1, hp: 90, atk: 10, meleeArmor: 0, pierceArmor: 1, rng: 0, reload: 2.0, spd: 60, dmgType: 'melee', bonus: { 8: 18, 16: 9, 30: 9, 35: 7 }, armorTags: [30, 31, 39] },
    camel_rider: { name: '骆驼骑兵', cls: 'cav', sz: 1, hp: 100, atk: 6, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2.0, spd: 58, dmgType: 'melee', bonus: { 8: 9, 16: 5, 30: 5 }, armorTags: [30, 31, 39] },
    camel_scout: { name: '古吉拉特骆驼斥候', cls: 'cav', sz: 1, hp: 70, atk: 2, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2.0, spd: 48, dmgType: 'melee', armorTags: [30, 31, 39] },
    capped_ram: { name: '中型攻城槌高级', cls: 'melee', sz: 1, hp: 200, atk: 3, meleeArmor: -2, pierceArmor: 190, rng: 0, reload: 5.0, spd: 24, dmgType: 'melee', bonus: { 11: 160, 20: 50 }, armorTags: [17, 20, 31] },
    cataphract: { name: '拜占庭圣骑兵', cls: 'cav', sz: 1, hp: 110, atk: 9, meleeArmor: 2, pierceArmor: 1, rng: 0, reload: 1.8, spd: 54, dmgType: 'melee', bonus: { 1: 9 }, armorTags: [8, 19, 31] },
    centurion: { name: '罗马百夫长', cls: 'cav', sz: 1, hp: 110, atk: 13, meleeArmor: 2, pierceArmor: 3, rng: 0, reload: 1.9, spd: 54, dmgType: 'melee', armorTags: [8, 19, 31] },
    chakram_thrower: { name: '古吉拉特飞轮掷手', cls: 'ranged', sz: 1, hp: 40, atk: 3, meleeArmor: 1, pierceArmor: 0, rng: 200, reload: 2.0, spd: 46, dmgType: 'melee', bonus: { 21: 1, 29: 1 }, armorTags: [1, 19, 31] },
    companion_cavalry: { name: '马其顿伙伴骑兵', cls: 'cav', sz: 1, hp: 90, atk: 11, meleeArmor: 1, pierceArmor: 3, rng: 0, reload: 1.9, spd: 56, dmgType: 'melee', bonus: { 19: 5 }, armorTags: [8, 31, 19] },
    elite_companion_cavalry: { name: '马其顿伙伴骑兵精锐', cls: 'cav', sz: 1, hp: 120, atk: 13, meleeArmor: 1, pierceArmor: 4, rng: 0, reload: 1.9, spd: 56, dmgType: 'melee', bonus: { 19: 7 }, armorTags: [8, 31, 19] },
    condottiero: { name: '意大利佣兵高级', cls: 'melee', sz: 1, hp: 80, atk: 10, meleeArmor: 1, pierceArmor: 0, rng: 0, reload: 1.9, spd: 48, dmgType: 'melee', bonus: { 21: 2, 23: 10 }, armorTags: [1, 19, 31, 32] },
    conquistador: { name: '西班牙征服者', cls: 'cav', sz: 1, hp: 55, atk: 16, meleeArmor: 2, pierceArmor: 1, rng: 240, reload: 2.9, spd: 52, dmgType: 'pierce', bonus: { 17: 4 }, armorTags: [15, 8, 19, 23, 28, 31] },
    cretan_archer: { name: '克里特弓手特殊', cls: 'ranged', sz: 1, hp: 45, atk: 8, meleeArmor: 0, pierceArmor: 1, rng: 240, reload: 2.1, spd: 36, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [15, 19, 31] },
    eagle_scout: { name: '鹰斥候', cls: 'melee', sz: 1, hp: 50, atk: 4, meleeArmor: 0, pierceArmor: 2, rng: 0, reload: 2.0, spd: 44, dmgType: 'melee', bonus: { 20: 3, 25: 8 }, armorTags: [29, 1, 31] },
    eagle_warrior: { name: '鹰勇士', cls: 'melee', sz: 1, hp: 55, atk: 7, meleeArmor: 0, pierceArmor: 3, rng: 0, reload: 2.0, spd: 46, dmgType: 'melee', bonus: { 8: 3, 16: 1, 20: 3, 25: 8, 30: 2 }, armorTags: [29, 1, 31] },
    ekdromos: { name: '希腊轻装突击兵特殊', cls: 'melee', sz: 1, hp: 80, atk: 13, meleeArmor: 1, pierceArmor: 3, rng: 0, reload: 2.0, spd: 36, dmgType: 'melee', bonus: { 21: 3, 29: 6 }, armorTags: [1, 31] },
    elite_arambai: { name: '缅甸飞镖骑兵精锐', cls: 'cav', sz: 1, hp: 65, atk: 14, meleeArmor: 0, pierceArmor: 2, rng: 200, reload: 2.0, spd: 52, dmgType: 'pierce', bonus: { 17: 2 }, armorTags: [19, 28, 15, 8, 31] },
    elite_ballista_elephant: { name: '高棉弩炮战象精锐', cls: 'ranged', sz: 1, aoe: true, hp: 280, atk: 10, meleeArmor: 0, pierceArmor: 3, rng: 200, reload: 2.5, spd: 32, dmgType: 'pierce', bonus: { 11: 4, 13: 4, 16: 8, 18: 100, 21: 4 }, armorTags: [8, 19, 5, 20, 31, 37] },
    elite_battle_elephant: { name: '战斗象高级', cls: 'melee', sz: 1, aoe: true, hp: 300, atk: 14, meleeArmor: 1, pierceArmor: 3, rng: 0, reload: 2.0, spd: 36, dmgType: 'melee', bonus: { 11: 7, 13: 7 }, armorTags: [5, 8, 31] },
    elite_berserk: { name: '维京狂战士精锐', cls: 'melee', sz: 1, hp: 62, atk: 14, meleeArmor: 2, pierceArmor: 1, rng: 0, reload: 2.0, spd: 42, dmgType: 'melee', bonus: { 21: 3, 29: 3 }, armorTags: [1, 19, 31] },
    elite_blackwood_archer: { name: '图皮黑木弓箭手精锐', cls: 'ranged', sz: 1, hp: 25, atk: 4, meleeArmor: 0, pierceArmor: 0, rng: 200, reload: 1.5, spd: 44, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [15, 19, 31] },
    elite_bolas_rider: { name: '马普切套索骑兵高级', cls: 'cav', sz: 1, hp: 65, atk: 6, meleeArmor: 0, pierceArmor: 2, rng: 200, reload: 2.0, spd: 60, dmgType: 'pierce', bonus: { 8: 3, 17: 2, 30: 3 }, armorTags: [19, 28, 15, 8, 31] },
    elite_boyar: { name: '斯拉夫贵族铁骑精锐', cls: 'cav', sz: 1, hp: 130, atk: 14, meleeArmor: 8, pierceArmor: 3, rng: 0, reload: 1.9, spd: 52, dmgType: 'melee', armorTags: [8, 19, 31] },
    elite_camel_archer: { name: '柏柏尔骆驼弓骑精锐', cls: 'cav', sz: 1, kite: 70, hp: 60, atk: 8, meleeArmor: 1, pierceArmor: 1, rng: 160, reload: 2.0, spd: 56, dmgType: 'pierce', bonus: { 28: 6 }, armorTags: [19, 28, 30, 15, 31, 39] },
    elite_cataphract: { name: '拜占庭圣骑兵精锐', cls: 'cav', sz: 1, hp: 150, atk: 12, meleeArmor: 2, pierceArmor: 1, rng: 0, reload: 1.7, spd: 54, dmgType: 'melee', bonus: { 1: 12 }, armorTags: [8, 19, 31] },
    elite_centurion: { name: '罗马百夫长精锐', cls: 'cav', sz: 1, hp: 155, atk: 15, meleeArmor: 3, pierceArmor: 3, rng: 0, reload: 1.9, spd: 54, dmgType: 'melee', armorTags: [8, 19, 31] },
    elite_chakram_thrower: { name: '古吉拉特飞轮掷手精锐', cls: 'ranged', sz: 1, hp: 50, atk: 4, meleeArmor: 1, pierceArmor: 0, rng: 240, reload: 2.0, spd: 46, dmgType: 'melee', bonus: { 1: 1, 21: 2, 29: 2 }, armorTags: [1, 19, 31] },
    elite_champi_warrior: { name: '蔷琵战士', cls: 'melee', sz: 1, hp: 65, atk: 11, meleeArmor: 0, pierceArmor: 4, rng: 0, reload: 2.0, spd: 44, dmgType: 'melee', bonus: { 20: 3, 21: 3, 29: 1 }, armorTags: [1, 31] },
    elite_conquistador: { name: '西班牙征服者精锐', cls: 'cav', sz: 1, hp: 70, atk: 19, meleeArmor: 2, pierceArmor: 2, rng: 240, reload: 2.9, spd: 52, dmgType: 'pierce', bonus: { 11: 2, 17: 6 }, armorTags: [15, 8, 19, 23, 28, 31] },
    elite_coustillier: { name: '勃艮第马上轻骑精锐', cls: 'cav', sz: 1, hp: 145, atk: 11, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 1.9, spd: 54, dmgType: 'melee', armorTags: [8, 19, 31] },
    elite_eagle_warrior: { name: '鹰战士', cls: 'melee', sz: 1, hp: 60, atk: 9, meleeArmor: 0, pierceArmor: 4, rng: 0, reload: 2.0, spd: 52, dmgType: 'melee', bonus: { 8: 4, 16: 2, 20: 5, 25: 10, 30: 3 }, armorTags: [29, 1, 31] },
    elite_elephant_archer: { name: '象弓骑兵高级', cls: 'ranged', sz: 1, hp: 280, atk: 7, meleeArmor: 0, pierceArmor: 2, rng: 160, reload: 2.0, spd: 36, dmgType: 'pierce', armorTags: [5, 8, 15, 28, 31] },
    elite_gbeto: { name: '马里格贝托女兵精锐', cls: 'ranged', sz: 1, hp: 50, atk: 13, meleeArmor: 0, pierceArmor: 0, rng: 240, reload: 2.0, spd: 50, dmgType: 'melee', bonus: { 29: 1 }, armorTags: [1, 19, 31] },
    elite_genitour: { name: '标枪骑兵高级', cls: 'cav', sz: 1, hp: 55, atk: 4, meleeArmor: 0, pierceArmor: 4, rng: 160, reload: 3.0, spd: 54, dmgType: 'pierce', bonus: { 15: 5, 27: 3, 28: 2, 35: 2 }, armorTags: [15, 8, 28, 19, 31, 38] },
    elite_genoese_crossbowman: { name: '意大利热那亚弩手精锐', cls: 'ranged', sz: 1, hp: 50, atk: 6, meleeArmor: 1, pierceArmor: 0, rng: 160, reload: 2.0, spd: 38, dmgType: 'pierce', bonus: { 5: 7, 8: 7, 16: 5, 30: 6 }, armorTags: [15, 19, 31] },
    elite_ghulam: { name: '印度斯坦古拉姆精锐', cls: 'melee', sz: 1, hp: 70, atk: 11, meleeArmor: 0, pierceArmor: 6, rng: 0, reload: 2.0, spd: 48, dmgType: 'melee', bonus: { 15: 6, 21: 2, 29: 2 }, armorTags: [1, 19, 31] },
    elite_guecha_warrior: { name: '穆伊斯卡格查勇士精锐', cls: 'ranged', sz: 1, hp: 60, atk: 8, meleeArmor: 0, pierceArmor: 5, rng: 160, reload: 3.0, spd: 46, dmgType: 'pierce', bonus: { 15: 4, 27: 2, 28: 2 }, armorTags: [15, 31, 38, 19] },
    elite_huskarl: { name: '哥特近卫军精锐', cls: 'melee', sz: 1, hp: 70, atk: 12, meleeArmor: 0, pierceArmor: 8, rng: 0, reload: 2.0, spd: 42, dmgType: 'melee', bonus: { 15: 10, 21: 3, 29: 3 }, armorTags: [1, 19, 31] },
    hearth_troop: { name: '撒克逊扈从部队', cls: 'melee', sz: 1, hp: 75, atk: 9, meleeArmor: 1, pierceArmor: 4, rng: 0, reload: 2, spd: 38, dmgType: 'melee', bonus: { 29: 1, 21: 1 }, armorTags: [1, 19, 31] },   // DE 本体数值，2026-10-05 补
    elite_hearth_troop: { name: '撒克逊扈从部队精锐', cls: 'melee', sz: 1, hp: 85, atk: 12, meleeArmor: 1, pierceArmor: 4, rng: 0, reload: 2, spd: 38, dmgType: 'melee', bonus: { 29: 1, 21: 2 }, armorTags: [1, 19, 31] },   // DE 本体数值，2026-10-05 补
    jomsviking: { name: '丹麦约姆斯维京', cls: 'melee', sz: 1, hp: 70, atk: 8, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 1.8, spd: 38, dmgType: 'melee', bonus: { 8: 10, 30: 8, 5: 10, 21: 6, 29: 2 }, armorTags: [1, 19, 31] },   // DE 本体数值，2026-10-05 补
    elite_jomsviking: { name: '丹麦约姆斯维京精锐', cls: 'melee', sz: 1, hp: 75, atk: 9, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 1.8, spd: 38, dmgType: 'melee', bonus: { 8: 15, 30: 12, 5: 15, 21: 9, 29: 2 }, armorTags: [1, 19, 31] },   // DE 本体数值，2026-10-05 补
    varangian_guard: { name: '瓦良格卫队', cls: 'melee', sz: 1, hp: 70, atk: 13, meleeArmor: 2, pierceArmor: 1, rng: 0, reload: 2, spd: 38, dmgType: 'melee', bonus: { 21: 2, 29: 2 }, armorTags: [1, 19, 31] },   // DE 本体数值，2026-10-05 补
    elite_varangian_guard: { name: '瓦良格卫队高级', cls: 'melee', sz: 1, hp: 80, atk: 17, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 38, dmgType: 'melee', bonus: { 21: 3, 29: 3 }, armorTags: [1, 19, 31] },   // DE 本体数值，2026-10-05 补
    elite_hussite_wagon: { name: '波希米亚胡斯战车精锐', cls: 'ranged', sz: 1, hp: 230, atk: 13, meleeArmor: 1, pierceArmor: 10, rng: 240, reload: 3.45, spd: 32, dmgType: 'pierce', bonus: { 11: 2, 17: 3 }, armorTags: [20, 19, 23, 31, 37] },
    elite_ibirapema_warrior: { name: '图皮战棍勇士高级', cls: 'melee', sz: 1, hp: 90, atk: 11, meleeArmor: 2, pierceArmor: 1, rng: 0, reload: 2.0, spd: 40, dmgType: 'melee', bonus: { 21: 2, 29: 3 }, armorTags: [1, 19, 31] },
    elite_iron_pagoda: { name: '女真铁浮屠精锐', cls: 'cav', sz: 1, hp: 140, atk: 13, meleeArmor: 2, pierceArmor: 3, rng: 0, reload: 2.15, spd: 56, dmgType: 'melee', armorTags: [8, 19, 31] },
    elite_jaguar_warrior: { name: '阿兹特克豹勇士精锐', cls: 'melee', sz: 1, hp: 75, atk: 19, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2.0, spd: 40, dmgType: 'melee', bonus: { 1: 6, 21: 2, 29: 2 }, armorTags: [1, 19, 31] },
    elite_janissary: { name: '土耳其苏丹亲兵精锐', cls: 'ranged', sz: 1, hp: 40, atk: 22, meleeArmor: 2, pierceArmor: 0, rng: 320, reload: 3.45, spd: 38, dmgType: 'pierce', bonus: { 17: 3 }, armorTags: [15, 19, 23, 31] },
    elite_kamayuk: { name: '印加枪兵长精锐', cls: 'melee', sz: 1, hp: 80, atk: 8, meleeArmor: 1, pierceArmor: 1, rng: 40, reload: 2.0, spd: 40, dmgType: 'melee', bonus: { 5: 20, 8: 12, 30: 10 }, armorTags: [1, 19, 31] },
    elite_keshik: { name: '鞑靼怯薛军精锐', cls: 'cav', sz: 1, hp: 145, atk: 11, meleeArmor: 1, pierceArmor: 3, rng: 0, reload: 1.9, spd: 56, dmgType: 'melee', armorTags: [8, 19, 31] },
    elite_kona: { name: '马普切科纳勇士精锐', cls: 'cav', sz: 1, hp: 145, atk: 11, meleeArmor: 0, pierceArmor: 5, rng: 0, reload: 2.0, spd: 62, dmgType: 'melee', bonus: { 23: 5 }, armorTags: [8, 19, 31] },
    elite_konnik: { name: '保加利亚骑兵精锐', cls: 'cav', sz: 1, hp: 120, atk: 14, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2.4, spd: 54, dmgType: 'melee', armorTags: [8, 19, 31] },
    elite_konnik_foot: { name: '锤炼兵高级', cls: 'melee', sz: 1, hp: 50, atk: 13, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2.4, spd: 36, dmgType: 'melee', bonus: { 21: 4 }, armorTags: [1, 19, 31] },
    elite_leitis: { name: '立陶宛列提斯精锐', cls: 'cav', sz: 1, hp: 130, atk: 16, meleeArmor: 2, pierceArmor: 1, rng: 0, reload: 1.9, spd: 56, dmgType: 'melee', armorTags: [8, 19, 31] },
    elite_magyar_huszar: { name: '马扎尔骠骑兵精锐', cls: 'cav', sz: 1, hp: 90, atk: 11, meleeArmor: 0, pierceArmor: 2, rng: 0, reload: 1.8, spd: 60, dmgType: 'melee', bonus: { 17: 2, 20: 8 }, armorTags: [8, 19, 31] },
    elite_mameluke: { name: '萨拉森马穆鲁克精锐', cls: 'cav', sz: 1, hp: 80, atk: 10, meleeArmor: 1, pierceArmor: 0, rng: 120, reload: 2.0, spd: 56, dmgType: 'melee', bonus: { 8: 12 }, armorTags: [35, 30, 19, 31, 39] },
    elite_monaspa: { name: '格鲁吉亚莫纳斯帕精锐', cls: 'cav', sz: 1, hp: 80, atk: 14, meleeArmor: 5, pierceArmor: 2, rng: 0, reload: 1.8, spd: 56, dmgType: 'melee', armorTags: [8, 19, 31] },
    elite_obuch: { name: '波兰奥布奇战锤兵精锐', cls: 'melee', sz: 1, hp: 95, atk: 10, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2.0, spd: 36, dmgType: 'melee', bonus: { 21: 6, 29: 3 }, armorTags: [1, 19, 31] },
    elite_organ_gun: { name: '葡萄牙风琴炮精锐', cls: 'ranged', sz: 1, hp: 70, atk: 8, meleeArmor: 2, pierceArmor: 6, rng: 280, reload: 3.45, spd: 34, dmgType: 'pierce', bonus: { 1: 2, 11: 1, 17: 1, 38: 2 }, armorTags: [20, 19, 23, 31] },
    elite_plumed_archer: { name: '玛雅羽箭手精锐', cls: 'ranged', sz: 1, hp: 65, atk: 5, meleeArmor: 0, pierceArmor: 2, rng: 200, reload: 1.9, spd: 48, dmgType: 'pierce', bonus: { 1: 2, 27: 2 }, armorTags: [15, 19, 31] },
    elite_ratha_melee: { name: '孟加拉拉塔战车高级', cls: 'cav', sz: 1, hp: 115, atk: 12, meleeArmor: 3, pierceArmor: 3, rng: 0, reload: 2.0, spd: 52, dmgType: 'melee', armorTags: [8, 15, 19, 28, 31] },
    elite_ratha_ranged: { name: '孟加拉拉塔弓战车精锐', cls: 'cav', sz: 1, hp: 115, atk: 6, meleeArmor: 3, pierceArmor: 3, rng: 160, reload: 2.0, spd: 52, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [8, 15, 19, 28, 31] },
    elite_scythian_horse_archer: { name: '斯基泰骑射手高级', cls: 'cav', sz: 1, kite: 70, hp: 60, atk: 8, meleeArmor: 0, pierceArmor: 1, rng: 240, reload: 2.0, spd: 56, dmgType: 'pierce', bonus: { 27: 4 }, armorTags: [28, 15, 8, 31] },
    elite_serjeant: { name: '西西里军士长精锐', cls: 'melee', sz: 1, hp: 85, atk: 11, meleeArmor: 6, pierceArmor: 3, rng: 0, reload: 2.0, spd: 38, dmgType: 'melee', bonus: { 21: 3, 29: 3 }, armorTags: [1, 19, 31] },
    elite_shotel_warrior: { name: '埃塞俄比亚弯刀勇士精锐', cls: 'melee', sz: 1, hp: 50, atk: 18, meleeArmor: 0, pierceArmor: 1, rng: 0, reload: 2.0, spd: 48, dmgType: 'melee', bonus: { 21: 1, 29: 2 }, armorTags: [1, 19, 31, 39] },
    elite_shrivamsha_rider: { name: '什里瓦姆沙骑手高级', cls: 'cav', sz: 1, hp: 70, atk: 11, meleeArmor: 0, pierceArmor: 1, rng: 0, reload: 1.9, spd: 64, dmgType: 'melee', armorTags: [8, 19, 31] },
    elite_skirmisher: { name: '掷矛手高级', cls: 'ranged', sz: 1, hp: 35, atk: 3, meleeArmor: 0, pierceArmor: 4, rng: 200, reload: 3.0, spd: 38, dmgType: 'pierce', bonus: { 15: 4, 27: 4, 28: 2, 35: 2 }, armorTags: [15, 31, 38] },
    elite_temple_guard: { name: '穆伊斯卡神庙守卫高级', cls: 'melee', sz: 1, hp: 115, atk: 14, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2.0, spd: 38, dmgType: 'melee', bonus: { 5: 8, 8: 8, 16: 6, 21: 2, 30: 6 }, armorTags: [1, 19, 31, 29] },
    elite_teutonic_knight: { name: '条顿武士精锐', cls: 'melee', sz: 1, hp: 110, atk: 17, meleeArmor: 10, pierceArmor: 2, rng: 0, reload: 2.0, spd: 32, dmgType: 'melee', bonus: { 21: 4, 29: 4 }, armorTags: [1, 19, 31] },
    elite_throwing_axeman: { name: '法兰克掷斧兵精锐', cls: 'ranged', sz: 1, hp: 70, atk: 8, meleeArmor: 1, pierceArmor: 0, rng: 160, reload: 2.0, spd: 40, dmgType: 'melee', bonus: { 21: 2, 29: 2 }, armorTags: [1, 19, 31] },
    elite_tiger_cavalry: { name: '魏虎骑兵精锐', cls: 'cav', sz: 1, hp: 125, atk: 13, meleeArmor: 0, pierceArmor: 5, rng: 0, reload: 1.9, spd: 54, dmgType: 'melee', bonus: { 15: 7 }, armorTags: [8, 19, 31] },
    elite_urumi_swordsman: { name: '达罗毗荼软剑士精锐', cls: 'melee', sz: 1, hp: 65, atk: 11, meleeArmor: 1, pierceArmor: 0, rng: 0, reload: 2.0, spd: 44, dmgType: 'melee', bonus: { 21: 2, 29: 3 }, armorTags: [1, 19, 31] },
    elite_war_chariot: { name: '双轮战车高级', cls: 'cav', sz: 1, hp: 125, atk: 10, meleeArmor: 2, pierceArmor: 1, rng: 0, reload: 2.0, spd: 54, dmgType: 'melee', bonus: { 1: 8 }, armorTags: [8, 19, 31] },
    elite_war_dog: { name: '战犬高级', cls: 'melee', sz: 1, hp: 55, atk: 12, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 1.7, spd: 42, dmgType: 'melee', armorTags: [29, 31] },
    elite_war_elephant: { name: '波斯战象精锐', cls: 'melee', sz: 1, aoe: true, hp: 600, atk: 20, meleeArmor: 1, pierceArmor: 3, rng: 0, reload: 2.0, spd: 32, dmgType: 'melee', bonus: { 11: 30, 13: 30 }, armorTags: [5, 8, 19, 31] },
    elite_war_wagon: { name: '高丽战车精锐', cls: 'cav', sz: 1, hp: 200, atk: 9, meleeArmor: 0, pierceArmor: 4, rng: 200, reload: 2.5, spd: 48, dmgType: 'pierce', bonus: { 21: 2 }, armorTags: [15, 8, 19, 28, 31] },
    elite_woad_raider: { name: '凯尔特靛蓝突袭者精锐', cls: 'melee', sz: 1, hp: 85, atk: 15, meleeArmor: 0, pierceArmor: 1, rng: 0, reload: 2.0, spd: 47, dmgType: 'melee', bonus: { 21: 3, 29: 3 }, armorTags: [1, 19, 31] },
    flaming_camel: { name: '鞑靼火焰骆驼', cls: 'melee', sz: 1, hp: 55, atk: 20, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 52, dmgType: 'melee', bonus: { 5: 130, 8: 50, 11: 200, 20: 25, 30: 50 }, armorTags: [19, 30, 31, 39] },
    flemish_pikeman: { name: '勃艮第佛兰德民兵', cls: 'melee', sz: 1, hp: 40, atk: 5, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2.0, spd: 38, dmgType: 'melee', bonus: { 5: 6, 8: 6, 16: 4, 29: 2, 30: 4 }, armorTags: [1, 19, 31] },
    flemish_pikeman_f: { name: '勃艮第佛兰德民兵高级', cls: 'melee', sz: 1, hp: 40, atk: 5, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2.0, spd: 38, dmgType: 'melee', bonus: { 5: 6, 8: 6, 16: 4, 29: 2, 30: 4 }, armorTags: [1, 19, 31] },
    gbeto: { name: '马里格贝托女兵', cls: 'ranged', sz: 1, hp: 40, atk: 10, meleeArmor: 0, pierceArmor: 0, rng: 200, reload: 2.0, spd: 50, dmgType: 'melee', bonus: { 29: 1 }, armorTags: [1, 19, 31] },
    genitour: { name: '标枪骑兵', cls: 'cav', sz: 1, hp: 50, atk: 3, meleeArmor: 0, pierceArmor: 4, rng: 160, reload: 3.0, spd: 54, dmgType: 'pierce', bonus: { 15: 4, 27: 3, 35: 2 }, armorTags: [15, 8, 28, 19, 31, 38] },
    genoese_crossbowman: { name: '意大利热那亚弩手', cls: 'ranged', sz: 1, hp: 50, atk: 10, meleeArmor: 1, pierceArmor: 4, rng: 240, reload: 4.2, spd: 36, dmgType: 'pierce', bonus: { 27: 6 }, armorTags: [15, 31] },
    ghulam: { name: '印度斯坦古拉姆', cls: 'melee', sz: 1, hp: 60, atk: 9, meleeArmor: 0, pierceArmor: 3, rng: 0, reload: 2.0, spd: 46, dmgType: 'melee', bonus: { 15: 5, 21: 2, 29: 2 }, armorTags: [1, 19, 31] },
    greek_noble_cavalry: { name: '希腊贵族骑兵特殊', cls: 'cav', sz: 1, hp: 150, atk: 10, meleeArmor: 3, pierceArmor: 4, rng: 0, reload: 1.9, spd: 54, dmgType: 'melee', armorTags: [8, 31] },
    grenadier: { name: '掷弹兵', cls: 'ranged', sz: 1, hp: 40, atk: 12, meleeArmor: 1, pierceArmor: 1, rng: 240, reload: 3.45, spd: 38, dmgType: 'pierce', bonus: { 1: 9, 17: 3, 21: 4, 27: 1 }, armorTags: [15, 19, 31, 23] },
    guecha_warrior: { name: '穆伊斯卡格查勇士', cls: 'ranged', sz: 1, hp: 55, atk: 6, meleeArmor: 0, pierceArmor: 3, rng: 120, reload: 3.0, spd: 46, dmgType: 'pierce', bonus: { 15: 3, 27: 2, 28: 2 }, armorTags: [15, 31, 38, 19] },
    hand_cannoneer: { name: '火枪手', cls: 'ranged', sz: 1, hp: 40, atk: 17, meleeArmor: 1, pierceArmor: 0, rng: 280, reload: 3.45, spd: 38, dmgType: 'pierce', bonus: { 1: 10, 17: 2, 27: 1 }, armorTags: [15, 23, 31] },
    heavy_rocket_cart: { name: '重型火箭车精锐', cls: 'ranged', aoe: true, sz: 1, hp: 65, atk: 5, meleeArmor: 0, pierceArmor: 8, rng: 320, reload: 5.35, spd: 24, dmgType: 'melee', bonus: { 11: 12, 20: 2, 22: 7, 26: 7, 37: 5 }, armorTags: [20, 31, 23] },
    heavy_scorpion: { name: '中型弩炮高级', cls: 'ranged', sz: 1, hp: 60, atk: 14, meleeArmor: 1, pierceArmor: 8, rng: 280, reload: 3.6, spd: 26, dmgType: 'pierce', bonus: { 1: 2, 5: 10, 11: 6, 17: 2 }, armorTags: [20, 31] },
    hill_tribesman: { name: '中亚山地部落民特殊', cls: 'melee', sz: 1, hp: 55, atk: 9, meleeArmor: 2, pierceArmor: 1, rng: 0, reload: 2.0, spd: 42, dmgType: 'melee', bonus: { 21: 5, 29: 6 }, armorTags: [1, 19, 31] },
    hippeus: { name: '斯巴达三百', cls: 'melee', sz: 1, hp: 90, atk: 9, meleeArmor: 2, pierceArmor: 4, rng: 0, reload: 2.0, spd: 34, dmgType: 'melee', bonus: { 21: 4 }, armorTags: [1, 19, 31] },
    elite_hippeus: { name: '斯巴达三百精锐', cls: 'melee', sz: 1, hp: 100, atk: 11, meleeArmor: 2, pierceArmor: 5, rng: 0, reload: 2.0, spd: 34, dmgType: 'melee', bonus: { 21: 5 }, armorTags: [1, 19, 31] },
    hoplite: { name: '希腊步兵', cls: 'melee', sz: 1, hp: 55, atk: 10, meleeArmor: 1, pierceArmor: 1, rng: 20, reload: 2.0, spd: 36, dmgType: 'melee', bonus: { 21: 2 }, armorTags: [1, 19, 31] },
    elite_hoplite: { name: '希腊步兵高级', cls: 'melee', sz: 1, hp: 70, atk: 12, meleeArmor: 2, pierceArmor: 1, rng: 20, reload: 2.0, spd: 36, dmgType: 'melee', bonus: { 21: 2 }, armorTags: [1, 19, 31] },
    houfnice: { name: '手推榴弹炮', cls: 'ranged', aoe: true, sz: 1, hp: 90, atk: 50, meleeArmor: 2, pierceArmor: 6, rng: 480, reload: 6.5, spd: 28, dmgType: 'melee', bonus: { 11: 250, 13: 50, 16: 50, 20: 20, 37: 50 }, armorTags: [20, 23, 31] },
    huskarl: { name: '哥特近卫军', cls: 'melee', sz: 1, hp: 60, atk: 10, meleeArmor: 0, pierceArmor: 6, rng: 0, reload: 2.0, spd: 42, dmgType: 'melee', bonus: { 15: 6, 21: 2, 29: 2 }, armorTags: [1, 19, 31] },
    hussar: { name: '骠骑兵', cls: 'cav', sz: 1, hp: 75, atk: 7, meleeArmor: 0, pierceArmor: 2, rng: 0, reload: 1.9, spd: 60, dmgType: 'melee', bonus: { 25: 12 }, armorTags: [8, 31] },
    hussite_wagon: { name: '波希米亚胡斯战车', cls: 'ranged', sz: 1, hp: 160, atk: 10, meleeArmor: 0, pierceArmor: 7, rng: 240, reload: 3.45, spd: 32, dmgType: 'pierce', bonus: { 11: 1, 17: 3 }, armorTags: [20, 19, 23, 31, 37] },
    ibirapema_warrior: { name: '图皮战棍勇士', cls: 'melee', sz: 1, hp: 80, atk: 8, meleeArmor: 2, pierceArmor: 1, rng: 0, reload: 2.0, spd: 40, dmgType: 'melee', bonus: { 21: 1, 29: 2 }, armorTags: [1, 19, 31] },
    immortal: { name: '波斯长生军', cls: 'melee', sz: 1, hp: 50, atk: 10, meleeArmor: 0, pierceArmor: 3, rng: 0, reload: 1.8, spd: 44, dmgType: 'melee', armorTags: [15, 19, 31, 1] },
    elite_immortal: { name: '波斯长生军精锐', cls: 'melee', sz: 1, hp: 60, atk: 12, meleeArmor: 1, pierceArmor: 3, rng: 0, reload: 1.8, spd: 44, dmgType: 'melee', armorTags: [15, 19, 31, 1] },
    immortal_ranged: { name: '波斯长生军弓手', cls: 'ranged', sz: 1, hp: 50, atk: 5, meleeArmor: 0, pierceArmor: 3, rng: 160, reload: 1.8, spd: 44, dmgType: 'pierce', armorTags: [15, 19, 31, 1] },
    elite_immortal_ranged: { name: '波斯长生军弓手高级', cls: 'ranged', sz: 1, hp: 60, atk: 6, meleeArmor: 1, pierceArmor: 3, rng: 200, reload: 1.8, spd: 44, dmgType: 'pierce', armorTags: [15, 19, 31, 1] },
    imperial_camel_rider: { name: '印度斯坦帝王骆驼兵高级', cls: 'cav', sz: 1, hp: 140, atk: 8, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2.0, spd: 58, dmgType: 'melee', bonus: { 8: 18, 16: 9, 30: 9, 35: 7 }, armorTags: [30, 31, 39] },
    imperial_centurion: { name: '罗马帝国百夫长特殊', cls: 'cav', sz: 1, hp: 150, atk: 12, meleeArmor: 2, pierceArmor: 1, rng: 0, reload: 1.7, spd: 54, dmgType: 'melee', bonus: { 1: 12 }, armorTags: [8, 19, 31] },
    indian_tribesman: { name: '印度部落民特殊', cls: 'melee', sz: 1, hp: 70, atk: 7, meleeArmor: 0, pierceArmor: 2, rng: 0, reload: 2.5, spd: 36, dmgType: 'melee', bonus: { 5: 20, 8: 8, 21: 1, 29: 1 }, armorTags: [27, 1, 31] },
    iroquois_warrior: { name: '易洛魁战士特殊', cls: 'melee', sz: 1, hp: 65, atk: 8, meleeArmor: 0, pierceArmor: 1, rng: 0, reload: 2.0, spd: 48, dmgType: 'melee', bonus: { 21: 2, 29: 2 }, armorTags: [1, 19, 31] },
    jaguar_warrior: { name: '阿兹特克豹勇士', cls: 'melee', sz: 1, hp: 65, atk: 15, meleeArmor: 1, pierceArmor: 2, rng: 0, reload: 2.0, spd: 40, dmgType: 'melee', bonus: { 1: 5, 21: 2, 29: 2 }, armorTags: [1, 19, 31] },
    janissary: { name: '土耳其苏丹亲兵', cls: 'ranged', sz: 1, hp: 35, atk: 17, meleeArmor: 1, pierceArmor: 0, rng: 280, reload: 3.45, spd: 38, dmgType: 'pierce', bonus: { 17: 2 }, armorTags: [15, 19, 23, 31] },
    knight: { name: '骑士', cls: 'cav', sz: 1, hp: 100, atk: 10, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 1.8, spd: 54, dmgType: 'melee', armorTags: [8, 31] },
    kona: { name: '马普切科纳勇士', cls: 'cav', sz: 1, hp: 125, atk: 9, meleeArmor: 0, pierceArmor: 3, rng: 0, reload: 2.0, spd: 62, dmgType: 'melee', bonus: { 23: 5 }, armorTags: [19, 8, 31] },
    konnik: { name: '保加利亚骑兵', cls: 'cav', sz: 1, hp: 100, atk: 12, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2.4, spd: 54, dmgType: 'melee', armorTags: [8, 19, 31] },
    konnik_foot: { name: '锤炼兵', cls: 'melee', sz: 1, hp: 45, atk: 12, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2.4, spd: 36, dmgType: 'melee', bonus: { 21: 4 }, armorTags: [1, 19, 31] },
    leitis: { name: '立陶宛列提斯', cls: 'cav', sz: 1, hp: 100, atk: 13, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 1.9, spd: 56, dmgType: 'melee', armorTags: [8, 19, 31] },
    longbowman: { name: '不列颠长弓兵', cls: 'ranged', sz: 1, hp: 35, atk: 6, meleeArmor: 0, pierceArmor: 0, rng: 200, reload: 2.0, spd: 38, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [15, 19, 31] },
    magyar_huszar: { name: '马扎尔骠骑兵', cls: 'cav', sz: 1, hp: 80, atk: 10, meleeArmor: 0, pierceArmor: 2, rng: 0, reload: 1.8, spd: 60, dmgType: 'melee', bonus: { 17: 1, 20: 5 }, armorTags: [8, 19, 31] },
    mameluke: { name: '萨拉森马穆鲁克', cls: 'cav', sz: 1, hp: 80, atk: 8, meleeArmor: 0, pierceArmor: 0, rng: 120, reload: 2.0, spd: 56, dmgType: 'melee', bonus: { 8: 9 }, armorTags: [35, 30, 19, 31, 39] },
    mangonel: { name: '轻型投石车', cls: 'ranged', aoe: true, sz: 1, hp: 50, atk: 40, meleeArmor: 0, pierceArmor: 6, rng: 280, reload: 6.0, spd: 24, dmgType: 'melee', bonus: { 11: 35, 20: 12, 37: 40 }, armorTags: [20, 31] },
    mercenary_hoplite: { name: '希腊雇佣重装步兵特殊', cls: 'melee', sz: 1, hp: 55, atk: 10, meleeArmor: 2, pierceArmor: 1, rng: 12, reload: 2.0, spd: 36, dmgType: 'melee', bonus: { 21: 2 }, armorTags: [1, 19, 31] },
    militia: { name: '武装民兵', cls: 'melee', sz: 1, hp: 40, atk: 4, meleeArmor: 0, pierceArmor: 1, rng: 0, reload: 2.0, spd: 36, dmgType: 'melee', armorTags: [1, 31] },
    monaspa: { name: '格鲁吉亚莫纳斯帕', cls: 'cav', sz: 1, hp: 70, atk: 12, meleeArmor: 3, pierceArmor: 2, rng: 0, reload: 1.8, spd: 56, dmgType: 'melee', armorTags: [8, 19, 31] },
    mounted_trebuchet: { name: '沙漠骆驼投石机高级', cls: 'cav', sz: 1, hp: 75, atk: 30, meleeArmor: 2, pierceArmor: 4, rng: 400, reload: 6.5, spd: 32, dmgType: 'melee', bonus: { 11: 10, 20: 30, 37: 30 }, armorTags: [20, 31, 19, 37, 30, 39] },
    obuch: { name: '波兰奥布奇战锤兵', cls: 'melee', sz: 1, hp: 80, atk: 8, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2.0, spd: 36, dmgType: 'melee', bonus: { 21: 4, 29: 2 }, armorTags: [1, 19, 31] },
    onager: { name: '中型投石车高级', cls: 'ranged', aoe: true, sz: 1, hp: 60, atk: 50, meleeArmor: 0, pierceArmor: 7, rng: 320, reload: 6.0, spd: 24, dmgType: 'melee', bonus: { 11: 45, 20: 12, 37: 50 }, armorTags: [20, 31] },
    organ_gun: { name: '葡萄牙风琴炮', cls: 'ranged', sz: 1, hp: 50, atk: 6, meleeArmor: 2, pierceArmor: 4, rng: 280, reload: 3.45, spd: 34, dmgType: 'pierce', bonus: { 1: 2, 17: 1, 38: 2 }, armorTags: [20, 19, 23, 31] },
    petard: { name: '爆破工兵', cls: 'melee', sz: 1, hp: 50, atk: 25, meleeArmor: 0, pierceArmor: 2, rng: 0, reload: 2, spd: 32, dmgType: 'melee', bonus: { 11: 500, 20: 60, 22: 900, 26: 100 }, armorTags: [31] },
    // 🔴 [2026-09-12 主人令「拒马（已做）+ 方阵反骑 +6→+22 一起上」]
    //    **反骑兵(护甲类 8) 6 → 22**：与 DE 长枪兵同档。这是一次**有意偏离 dat 真值**的改动，理由：
    //      ① 史料——萨里沙长枪阵（4.5–6.4m，前五排平举）的作用就是正面拒马，亚历山大以方阵为「砧」；
    //         DE 的 +6 与「长枪阵」这个身份对不上（普通长枪兵都是 +22）；
    //      ② 实测——13 规则模拟器：方阵 vs 同数量伙伴骑兵，改前 0/8 胜；+22 且配上「迎面拒马」后翻盘
    //         （长枪兵同条件 8/8）。算式：方阵→骑兵 27/2.5s = 10.8dps（杀一骑 8.3s）
    //         vs 骑兵→方阵 15/1.9s = 7.9dps（拒马生效后 3.95dps，杀一方阵 12.7s）。
    //    ⚠️ 其余五维（血 50 / 攻 6 / 装填 2.5 / 移速 50 / 远近防）一律保持 dat 真值，不动。
    phalangite: { name: '马其顿方阵步兵', cls: 'melee', sz: 1, hp: 50, atk: 6, meleeArmor: 1, pierceArmor: 0, rng: 72, reload: 2.5, spd: 36, dmgType: 'melee', bonus: { 5: 20, 8: 22, 30: 4 }, armorTags: [1, 19, 31] },
    elite_phalangite: { name: '马其顿方阵步兵高级', cls: 'melee', sz: 1, hp: 65, atk: 8, meleeArmor: 2, pierceArmor: 0, rng: 72, reload: 2.5, spd: 36, dmgType: 'melee', bonus: { 5: 20, 8: 26, 30: 6 }, armorTags: [1, 19, 31] },
    plumed_archer: { name: '玛雅羽箭手', cls: 'ranged', sz: 1, hp: 50, atk: 5, meleeArmor: 0, pierceArmor: 1, rng: 160, reload: 1.9, spd: 48, dmgType: 'pierce', bonus: { 1: 1, 27: 2 }, armorTags: [15, 19, 31] },
    qizilbash_warrior: { name: '波斯红头战士特殊', cls: 'cav', sz: 1, hp: 100, atk: 8, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2.0, spd: 58, dmgType: 'melee', bonus: { 15: 2 }, armorTags: [8, 31] },
    ratha_melee: { name: '孟加拉拉塔战车', cls: 'cav', sz: 1, hp: 100, atk: 10, meleeArmor: 3, pierceArmor: 1, rng: 0, reload: 2.0, spd: 52, dmgType: 'melee', armorTags: [8, 15, 19, 28, 31] },
    ratha_ranged: { name: '孟加拉拉塔弓战车', cls: 'cav', sz: 1, hp: 100, atk: 5, meleeArmor: 3, pierceArmor: 1, rng: 160, reload: 2.0, spd: 52, dmgType: 'pierce', bonus: { 27: 1 }, armorTags: [8, 15, 19, 28, 31] },
    rhodian_slinger: { name: '罗得岛投石手特殊', cls: 'ranged', sz: 1, hp: 40, atk: 1, meleeArmor: 0, pierceArmor: 0, rng: 200, reload: 2.0, spd: 39, dmgType: 'pierce', bonus: { 1: 15, 27: 1 }, armorTags: [15, 19, 31] },
    rhomphaia_warrior: { name: '色雷斯长刃斩手', cls: 'melee', sz: 1, hp: 60, atk: 8, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2.0, spd: 44, dmgType: 'melee', bonus: { 8: 14, 21: 6, 29: 2, 30: 12 }, armorTags: [1, 19, 31] },
    elite_rhomphaia_warrior: { name: '色雷斯长刃斩手精锐', cls: 'melee', sz: 1, hp: 60, atk: 10, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2.0, spd: 44, dmgType: 'melee', bonus: { 8: 22, 21: 8, 29: 2, 30: 18 }, armorTags: [1, 19, 31] },
    rocket_cart: { name: '火箭车', cls: 'ranged', aoe: true, sz: 1, hp: 45, atk: 5, meleeArmor: 0, pierceArmor: 6, rng: 280, reload: 5.5, spd: 24, dmgType: 'melee', bonus: { 11: 7, 20: 2, 22: 6, 26: 7, 37: 5 }, armorTags: [20, 31, 23] },
    royal_janissary: { name: '奥斯曼皇家亲兵特殊', cls: 'ranged', sz: 1, hp: 55, atk: 22, meleeArmor: 2, pierceArmor: 0, rng: 320, reload: 3.45, spd: 38, dmgType: 'pierce', bonus: { 17: 3 }, armorTags: [15, 19, 23, 31] },
    sacred_band: { name: '底比斯圣队特殊', cls: 'melee', sz: 1, hp: 65, atk: 13, meleeArmor: 3, pierceArmor: 1, rng: 20, reload: 2.0, spd: 36, dmgType: 'melee', bonus: { 21: 2 }, armorTags: [1, 19, 31] },
    sannahya: { name: '桑纳亚战象', cls: 'melee', sz: 1, aoe: true, hp: 300, atk: 10, meleeArmor: 1, pierceArmor: 3, rng: 0, reload: 2.0, spd: 32, dmgType: 'melee', bonus: { 13: 4, 21: 4 }, armorTags: [5, 8, 31, 19] },
    elite_sannahya: { name: '桑纳亚战象高级', cls: 'melee', sz: 1, aoe: true, hp: 400, atk: 12, meleeArmor: 2, pierceArmor: 4, rng: 0, reload: 2.0, spd: 32, dmgType: 'melee', bonus: { 13: 4, 21: 4 }, armorTags: [5, 8, 31, 19] },
    scorpion: { name: '轻型弩炮机', cls: 'ranged', sz: 1, hp: 40, atk: 11, meleeArmor: 0, pierceArmor: 7, rng: 280, reload: 3.6, spd: 26, dmgType: 'pierce', bonus: { 1: 1, 5: 7, 11: 3, 17: 1 }, armorTags: [20, 31] },
    scythian_axe_cavalry: { name: '斯基泰斧骑兵特殊', cls: 'cav', sz: 1, hp: 130, atk: 10, meleeArmor: 2, pierceArmor: 3, rng: 0, reload: 1.9, spd: 60, dmgType: 'melee', armorTags: [8, 31] },
    scythian_horse_archer: { name: '斯基泰骑射手特殊', cls: 'cav', sz: 1, kite: 70, hp: 50, atk: 6, meleeArmor: 0, pierceArmor: 0, rng: 200, reload: 2.0, spd: 56, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [28, 15, 8, 31] },
    serjeant: { name: '西西里军士长', cls: 'melee', sz: 1, hp: 50, atk: 5, meleeArmor: 2, pierceArmor: 1, rng: 0, reload: 2.0, spd: 38, dmgType: 'melee', bonus: { 21: 2, 29: 2 }, armorTags: [1, 19, 31] },
    shotel_warrior: { name: '埃塞俄比亚弯刀勇士', cls: 'melee', sz: 1, hp: 45, atk: 16, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2.0, spd: 48, dmgType: 'melee', bonus: { 29: 2 }, armorTags: [1, 19, 31, 39] },
    shrivamsha_rider: { name: '什里瓦姆沙骑手', cls: 'cav', sz: 1, hp: 55, atk: 8, meleeArmor: 0, pierceArmor: 1, rng: 0, reload: 2.0, spd: 64, dmgType: 'melee', armorTags: [8, 19, 31] },
    sickle_warrior: { name: '赫梯镰刀战士特殊', cls: 'melee', sz: 1, hp: 60, atk: 6, meleeArmor: 0, pierceArmor: 2, rng: 0, reload: 1.33, spd: 44, dmgType: 'melee', bonus: { 29: 2 }, armorTags: [1, 19, 31, 39] },
    siege_onager: { name: '重型投石车高级', cls: 'ranged', aoe: true, sz: 1, hp: 70, atk: 75, meleeArmor: 0, pierceArmor: 8, rng: 320, reload: 6.0, spd: 24, dmgType: 'melee', bonus: { 11: 60, 20: 12, 37: 50 }, armorTags: [20, 31] },
    siege_ram: { name: '重型攻城槌高级', cls: 'melee', sz: 1, hp: 270, atk: 4, meleeArmor: -1, pierceArmor: 195, rng: 0, reload: 5.0, spd: 24, dmgType: 'melee', bonus: { 11: 200, 20: 65 }, armorTags: [17, 20, 31] },
    skirmisher: { name: '掷矛手', cls: 'ranged', sz: 1, hp: 30, atk: 2, meleeArmor: 0, pierceArmor: 3, rng: 160, reload: 3.0, spd: 38, dmgType: 'pierce', bonus: { 15: 3, 27: 3, 35: 2 }, armorTags: [15, 31, 38] },
    slinger: { name: '投石兵', cls: 'ranged', sz: 1, hp: 35, atk: 4, meleeArmor: 0, pierceArmor: 0, rng: 200, reload: 2.0, spd: 38, dmgType: 'pierce', bonus: { 1: 4, 20: 3, 25: 4, 27: 1 }, armorTags: [15, 31, 38] },
    sogdian_cataphract: { name: '粟特甲胄骑兵特殊', cls: 'cav', sz: 1, hp: 110, atk: 12, meleeArmor: 0, pierceArmor: 5, rng: 0, reload: 2.0, spd: 58, dmgType: 'melee', bonus: { 15: 6 }, armorTags: [8, 19, 31] },
    sparabara: { name: '波斯持盾兵特殊', cls: 'melee', sz: 1, hp: 70, atk: 7, meleeArmor: 1, pierceArmor: 2, rng: 0, reload: 2.0, spd: 48, dmgType: 'melee', bonus: { 21: 1, 29: 2 }, armorTags: [1, 19, 31, 36] },
    spearman: { name: '长矛兵', cls: 'melee', sz: 1, hp: 45, atk: 3, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 3.0, spd: 40, dmgType: 'melee', bonus: { 5: 15, 8: 15, 16: 9, 21: 1, 29: 1, 30: 12 }, armorTags: [27, 1, 31] },
    strategos: { name: '雅典将军卫队', cls: 'melee', sz: 1, hp: 60, atk: 15, meleeArmor: 1, pierceArmor: 0, rng: 0, reload: 2.0, spd: 36, dmgType: 'melee', armorTags: [1, 19, 31] },
    elite_strategos: { name: '雅典将军卫队精锐', cls: 'melee', sz: 1, hp: 65, atk: 18, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2.0, spd: 36, dmgType: 'melee', armorTags: [1, 19, 31] },
    sakan_axeman: { name: '塞种斧兵特殊', cls: 'melee', sz: 1, hp: 80, atk: 9, meleeArmor: 1, pierceArmor: 3, rng: 0, reload: 2.0, spd: 42, dmgType: 'melee', bonus: { 21: 3, 29: 6 }, armorTags: [1, 19, 31, 36] },
    temple_guard: { name: '穆伊斯卡神庙守卫', cls: 'melee', sz: 1, hp: 100, atk: 12, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2.0, spd: 38, dmgType: 'melee', bonus: { 5: 5, 8: 5, 16: 4, 30: 4 }, armorTags: [1, 19, 31, 29] },
    teutonic_knight: { name: '条顿武士', cls: 'melee', sz: 1, hp: 90, atk: 14, meleeArmor: 7, pierceArmor: 2, rng: 0, reload: 2.0, spd: 32, dmgType: 'melee', bonus: { 21: 4, 29: 4 }, armorTags: [1, 19, 31] },
    thracian_peltast: { name: '色雷斯雇佣轻盾兵特殊', cls: 'ranged', sz: 1, hp: 40, atk: 7, meleeArmor: 0, pierceArmor: 3, rng: 160, reload: 3.0, spd: 44, dmgType: 'pierce', bonus: { 27: 3, 28: 3 }, armorTags: [15, 31, 38] },
    traction_trebuchet: { name: '华夏牵引投石机重装', cls: 'ranged', sz: 1, hp: 115, atk: 50, meleeArmor: 1, pierceArmor: 8, rng: 560, reload: 11.0, spd: 23, dmgType: 'melee', bonus: { 11: 230 }, armorTags: [17, 20, 31] },
    two_handed_swordsman: { name: '双手剑士', cls: 'melee', sz: 1, hp: 65, atk: 12, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2.0, spd: 38, dmgType: 'melee', bonus: { 21: 4, 29: 8 }, armorTags: [1, 31] },
    urumi_swordsman: { name: '达罗毗荼软剑士', cls: 'melee', sz: 1, hp: 55, atk: 9, meleeArmor: 1, pierceArmor: 0, rng: 0, reload: 2.0, spd: 44, dmgType: 'melee', bonus: { 21: 1, 29: 2 }, armorTags: [1, 19, 31] },
    war_chariot: { name: '双轮战车', cls: 'cav', sz: 1, hp: 100, atk: 8, meleeArmor: 1, pierceArmor: 0, rng: 0, reload: 2.0, spd: 54, dmgType: 'melee', bonus: { 1: 5 }, armorTags: [8, 19, 31] },
    // 🔴 [2026-09-17 主人定 / 2026-10-08 改定] 先秦军团战车射程恢复为 240
    war_chariot_ranged: { name: '先秦远程战车', cls: 'cav', sz: 1, hp: 65, atk: 8, meleeArmor: 0, pierceArmor: 5, rng: 240, reload: 6.5, spd: 52, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [8, 20, 19, 31, 37] },
    war_dog: { name: '战犬', cls: 'melee', sz: 1, hp: 50, atk: 9, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 1.7, spd: 42, dmgType: 'melee', armorTags: [29, 31] },
    war_wagon: { name: '高丽战车', cls: 'cav', sz: 1, hp: 150, atk: 9, meleeArmor: 0, pierceArmor: 2, rng: 160, reload: 2.5, spd: 48, dmgType: 'pierce', bonus: { 21: 2 }, armorTags: [15, 8, 19, 28, 31] },
    warrior_priest: { name: '亚美尼亚修士战士高级', cls: 'melee', sz: 1, hp: 80, atk: 11, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2.0, spd: 34, dmgType: 'melee', armorTags: [1, 25, 19, 31] },
    winged_hussar: { name: '翼骑兵高级', cls: 'cav', sz: 1, hp: 80, atk: 9, meleeArmor: 1, pierceArmor: 2, rng: 0, reload: 1.9, spd: 60, dmgType: 'melee', bonus: { 23: 4, 25: 14 }, armorTags: [8, 31] },
    woad_raider: { name: '凯尔特靛蓝突袭者', cls: 'melee', sz: 1, hp: 70, atk: 11, meleeArmor: 0, pierceArmor: 1, rng: 0, reload: 2.0, spd: 47, dmgType: 'melee', bonus: { 21: 2, 29: 2 }, armorTags: [1, 19, 31] },
    xolotl_warrior: { name: '阿兹特克索洛特尔骑兵高级', cls: 'cav', sz: 1, hp: 100, atk: 10, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 1.8, spd: 54, dmgType: 'melee', armorTags: [8, 31] },
    longswordsman: {name:"重装剑士",cls:"melee",sz:1,hp:60,atk:9,meleeArmor:1,pierceArmor:1,rng:0,reload:2,spd:38,dmgType:"melee",bonus:{29:6,21:3},armorTags:[1,31]},
    champi_warrior: { name: '蔷琵勇士',cls:"melee",sz:1,hp:55,atk:9,meleeArmor:0,pierceArmor:3,rng:0,reload:2,spd: 44,dmgType:"melee",bonus:{29:1,21:2,20:3},armorTags:[1,31]},
    champi_runner: { name: '蔷琵飞毛腿',cls:"melee",sz:1,hp:40,atk:5,meleeArmor:0,pierceArmor:2,rng:0,reload:2,spd: 44,dmgType:"melee",bonus:{29:1,20:2},armorTags:[1,31]},
    champi_scout: { name: '蔷琵斥候',cls:"melee",sz:1,hp:35,atk:3,meleeArmor:0,pierceArmor:2,rng:0,reload:2,spd: 44,dmgType:"melee",bonus:{29:3,8:1,30:1,20:2},armorTags:[1,31]},
    jian_swordman_unshielded: {name:"华夏双手步兵",cls:"melee",sz:1,hp:70,atk:11,meleeArmor:0,pierceArmor:2,rng:0,reload:2.0,spd: 38,dmgType:"melee",bonus:{21:2,15:4},armorTags:[1,19,29,31]},
    cavalier: {name:"骑士高级",cls:"cav",sz:1,hp:120,atk:12,meleeArmor:2,pierceArmor:2,rng:0,reload:1.8,spd: 54,dmgType:"melee",armorTags:[8,31]},
    flamethrower: { name: '华夏喷火车特殊',cls:"ranged",sz:1,aoe:true,hp:160,atk:4,meleeArmor:2,pierceArmor:2,rng:200,reload:0.25,spd: 24,dmgType:"melee",bonus:{11:4,13:10},armorTags:[20,31]},
    // 🔴 [2026-11-19 主人定] 赫勒波利斯亦改近战砸墙（全部攻城塔统一近战）
    helepolis: { name: '希腊破城塔特殊', cls: 'melee', sz: 1, hp: 350, atk: 4, meleeArmor: -2, pierceArmor: 100, rng: 0, reload: 5.0, spd: 30, dmgType: 'melee', bonus: { 11: 200, 20: 65 }, armorTags: [17, 20, 31] },
    // 🔴 [2026-11-19 主人定] 攻城塔＝近战攻城武器，贴城打墙（同冲车口径）；非 DE 运输塔/非远程射弩
    siege_tower: { name: '攻城塔', cls: 'melee', sz: 1, hp: 220, atk: 3, meleeArmor: -2, pierceArmor: 100, rng: 0, reload: 5.0, spd: 24, dmgType: 'melee', bonus: { 11: 160, 20: 50 }, armorTags: [17, 20, 31] },
    halberdier: { name: '长戟兵', cls: 'melee', sz: 1, hp: 60, atk: 6, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 3.0, spd: 40, dmgType: 'melee', bonus: { 5: 28, 8: 32, 16: 17, 21: 1, 29: 1, 30: 26, 35: 7 }, armorTags: [27, 1, 31] },
    norse_warrior: { name: '维京北欧战士特殊', cls: 'melee', sz: 1, hp: 60, atk: 9, meleeArmor: 0, pierceArmor: 1, rng: 0, reload: 2.0, spd: 36, dmgType: 'melee', bonus: { 29: 6 }, armorTags: [1, 31] },
    sosso_guard: { name: '西非索索禁卫高级', cls: 'melee', sz: 1, hp: 95, atk: 15, meleeArmor: 1, pierceArmor: 2, rng: 0, reload: 2.0, spd: 42, dmgType: 'melee', bonus: { 21: 1, 29: 2 }, armorTags: [1, 19, 31, 36] },
    levy: { name: '古典民兵', cls: 'melee', sz: 1, hp: 35, atk: 3, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2.0, spd: 38, dmgType: 'melee', armorTags: [1, 31] },
    gastraphetes: { name: '腹弩兵', cls: 'ranged', sz: 1, hp: 45, atk: 8, meleeArmor: 0, pierceArmor: 0, rng: 200, reload: 3.5, spd: 38, dmgType: 'pierce', bonus: { 27: 4 }, armorTags: [15, 31] },
    laminated_bowman: { name: '复合弓手', cls: 'ranged', sz: 1, hp: 40, atk: 4, meleeArmor: 0, pierceArmor: 0, rng: 200, reload: 2.0, spd: 38, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [15, 19, 31] },
    recurve_bowman: { name: '反曲长弓手', cls: 'ranged', sz: 1, hp: 35, atk: 6, meleeArmor: 0, pierceArmor: 0, rng: 240, reload: 2.0, spd: 38, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [15, 19, 31] },
    paragon: { name: '荣誉剑士', cls: 'melee', sz: 1, hp: 80, atk: 15, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2.0, spd: 38, dmgType: 'melee', bonus: { 21: 4, 29: 8 }, armorTags: [1, 19, 31] },
    shock_cavalry: { name: '古典枪骑兵高级', cls: 'cav', sz: 1, hp: 120, atk: 15, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 1.8, spd: 56, dmgType: 'melee', bonus: { 1: 8 }, armorTags: [8, 19, 31] },
    imperial_cavalry: { name: '具装枪骑兵高级', cls: 'cav', sz: 1, hp: 130, atk: 12, meleeArmor: 3, pierceArmor: 2, rng: 0, reload: 1.8, spd: 56, dmgType: 'melee', bonus: { 1: 10 }, armorTags: [8, 19, 31] },
    equites: { name: '罗马伴随骑士高级', cls: 'cav', sz: 1, hp: 90, atk: 9, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 1.8, spd: 56, dmgType: 'melee', armorTags: [8, 31] },
    sarmatian: { name: '萨尔马提亚骑兵', cls: 'cav', sz: 1, hp: 140, atk: 13, meleeArmor: 3, pierceArmor: 3, rng: 0, reload: 1.9, spd: 56, dmgType: 'melee', armorTags: [8, 19, 31] },
    elite_peltast: { name: '色雷斯标枪手高级', cls: 'ranged', sz: 1, hp: 40, atk: 4, meleeArmor: 0, pierceArmor: 4, rng: 200, reload: 3.0, spd: 38, dmgType: 'pierce', bonus: { 15: 4, 27: 4, 28: 2, 35: 2 }, armorTags: [15, 31, 38] },
    bowman: { name: '古典弓手', cls: 'ranged', sz: 1, hp: 30, atk: 4, meleeArmor: 0, pierceArmor: 0, rng: 200, reload: 2.0, spd: 39, dmgType: 'pierce', bonus: { 27: 3 }, armorTags: [15, 31] },
    crusader_knight: { name: '欧洲十字军骑士特殊', cls: 'cav', sz: 1, hp: 100, atk: 18, meleeArmor: 4, pierceArmor: 4, rng: 0, reload: 2.0, spd: 48, dmgType: 'melee', armorTags: [8, 31] },
    raider: { name: '掠骑兵', cls: 'cav', sz: 1, hp: 60, atk: 7, meleeArmor: 0, pierceArmor: 2, rng: 0, reload: 2.0, spd: 60, dmgType: 'melee', armorTags: [8, 31] },
    guardsman: { name: '近卫步兵', cls: 'melee', sz: 1, hp: 60, atk: 6, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 3.0, spd: 40, dmgType: 'melee', bonus: { 5: 18, 8: 20, 16: 10, 21: 1, 29: 1, 30: 15 }, armorTags: [27, 1, 31] },
    antiquity_skirmisher: { name: '古典掷矛手', cls: 'ranged', sz: 1, hp: 30, atk: 2, meleeArmor: 0, pierceArmor: 3, rng: 160, reload: 3.0, spd: 38, dmgType: 'pierce', bonus: { 15: 3, 27: 3, 35: 2 }, armorTags: [15, 31, 38] },
    elite_antiquity_skirmisher: { name: '古典掷矛手高级', cls: 'ranged', sz: 1, hp: 35, atk: 3, meleeArmor: 0, pierceArmor: 4, rng: 200, reload: 3.0, spd: 38, dmgType: 'pierce', bonus: { 15: 4, 27: 4, 28: 2, 35: 2 }, armorTags: [15, 31, 38] },
    antiquity_cavalry_archer: { name: '古典骑射手', cls: 'cav', sz: 1, kite: 70, hp: 50, atk: 6, meleeArmor: 0, pierceArmor: 0, rng: 160, reload: 2.0, spd: 56, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [28, 15, 8, 31] },
    antiquity_heavy_cavalry_archer: { name: '古典骑射手高级', cls: 'cav', sz: 1, kite: 70, hp: 60, atk: 7, meleeArmor: 1, pierceArmor: 0, rng: 160, reload: 2.0, spd: 56, dmgType: 'pierce', bonus: { 27: 4 }, armorTags: [28, 15, 8, 31] },
    antiquity_light_cavalry: { name: '古典轻骑兵', cls: 'cav', sz: 1, hp: 60, atk: 7, meleeArmor: 0, pierceArmor: 2, rng: 0, reload: 2.0, spd: 60, dmgType: 'melee', bonus: { 25: 10 }, armorTags: [8, 31] },
    antiquity_scout_cavalry: { name: '古典斥候', cls: 'cav', sz: 1, hp: 45, atk: 3, meleeArmor: 0, pierceArmor: 2, rng: 0, reload: 2.0, spd: 48, dmgType: 'melee', bonus: { 25: 6 }, armorTags: [8, 31] },
    antiquity_spearman: { name: '古典长矛兵', cls: 'melee', sz: 1, hp: 45, atk: 3, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 3.0, spd: 40, dmgType: 'melee', bonus: { 5: 15, 8: 15, 16: 9, 21: 1, 29: 1, 30: 12 }, armorTags: [27, 1, 31] },
    antiquity_battering_ram: { name: '古典轻型攻城槌', cls: 'melee', sz: 1, hp: 175, atk: 2, meleeArmor: -3, pierceArmor: 180, rng: 0, reload: 5.0, spd: 24, dmgType: 'melee', bonus: { 11: 150, 20: 40 }, armorTags: [17, 20, 31] },
    antiquity_capped_ram: { name: '古典中型攻城槌高级', cls: 'melee', sz: 1, hp: 200, atk: 3, meleeArmor: -2, pierceArmor: 190, rng: 0, reload: 5.0, spd: 24, dmgType: 'melee', bonus: { 11: 160, 20: 50 }, armorTags: [17, 20, 31] },
    antiquity_scorpion: { name: '古典轻型弩炮机', cls: 'ranged', sz: 1, hp: 40, atk: 11, meleeArmor: 0, pierceArmor: 7, rng: 280, reload: 3.6, spd: 26, dmgType: 'pierce', bonus: { 1: 1, 5: 7, 11: 3, 17: 1 }, armorTags: [20, 31] },
    antiquity_heavy_scorpion: { name: '古典中型弩炮高级', cls: 'ranged', sz: 1, hp: 60, atk: 14, meleeArmor: 1, pierceArmor: 8, rng: 280, reload: 3.6, spd: 26, dmgType: 'pierce', bonus: { 1: 2, 5: 10, 11: 6, 17: 2 }, armorTags: [20, 31] },
    antiquity_mangonel: { name: '古典轻型投石车', cls: 'ranged', sz: 1, aoe: true, hp: 50, atk: 40, meleeArmor: 0, pierceArmor: 6, rng: 280, reload: 6.0, spd: 24, dmgType: 'melee', bonus: { 11: 35, 20: 12, 37: 40 }, armorTags: [20, 31] },
    antiquity_onager: { name: '古典中型投石车高级', cls: 'ranged', sz: 1, aoe: true, hp: 60, atk: 50, meleeArmor: 0, pierceArmor: 7, rng: 320, reload: 6.0, spd: 24, dmgType: 'melee', bonus: { 11: 45, 20: 12, 37: 50 }, armorTags: [20, 31] },
    antiquity_siege_onager: { name: '古典重型投石车高级', cls: 'ranged', sz: 1, aoe: true, hp: 70, atk: 75, meleeArmor: 0, pierceArmor: 8, rng: 320, reload: 6.0, spd: 24, dmgType: 'melee', bonus: { 11: 60, 20: 12, 37: 50 }, armorTags: [20, 31] },
    antiquity_siege_ram: { name: '古典重型攻城槌高级', cls: 'melee', sz: 1, hp: 270, atk: 4, meleeArmor: -1, pierceArmor: 195, rng: 0, reload: 5.0, spd: 24, dmgType: 'melee', bonus: { 11: 200, 20: 65 }, armorTags: [17, 20, 31] },
    // 🔴 [2026-11-19 主人定] 古典攻城塔＝近战攻城武器，贴城打墙（同冲车口径）
    antiquity_siege_tower: { name: '古典攻城塔', cls: 'melee', sz: 1, hp: 220, atk: 3, meleeArmor: -2, pierceArmor: 100, rng: 0, reload: 5.0, spd: 24, dmgType: 'melee', bonus: { 11: 160, 20: 50 }, armorTags: [17, 20, 31] },
    // ── 英雄单位（2026-09-06 补）──
    // 数值 = DE 本体 empires2_x2_p1.dat 实测抽取（血/攻/近防/远防/射程/装填/加成/护甲类）。
    // 只有一处按本表既有口径改写：射程不足 2 格的记 0（贴身白刃）。移速见文件头（DE speed × 40）。
    // 4 个「海军英雄」（地米斯托克利/阿尔特米西亚/狄奥尼索斯/埃伊纳指挥官）本体是旗舰船，走 NavalShipTiers，不在此表。
    // 🔴 [2026-09-07] 补提的 DE 英雄。数值一律取自 DE dat（scratch/de_ref.json），
    //    换算与既有英雄同口径：hp/atk/护甲 1:1，射程 ×40（DE 6.0 格 = 240），移速 DE 1.40 → 56。
    //    ⚠️ 其中 4 位 DE 原值 atk=0（非战斗英雄），照抄不改，别看着别扭就补一个。
    hero_jadwiga: { name: '英雄 雅德维加 波兰', cls: 'cav', sz: 1, hp: 250, atk: 15, meleeArmor: 2, pierceArmor: 3, rng: 240, reload: 2.0, spd: 54, dmgType: 'pierce', armorTags: [8, 31, 36] },   // DE JADWIGA id=1715；波兰女王 1373–1399。🔴 [2026-10-18 主人定] 非攻击性英雄统一设为简单魔法形态，威力与其他英雄对齐
    hero_tamar: { name: '英雄 塔玛尔 格鲁吉亚', cls: 'cav', sz: 1, hp: 260, atk: 15, meleeArmor: 2, pierceArmor: 3, rng: 240, reload: 2.0, spd: 54, dmgType: 'pierce', armorTags: [8, 31, 36] },   // DE TAMAR id=1822；格鲁吉亚女王 1160–1213。🔴 [2026-10-18 主人定] 非攻击性英雄统一设为简单魔法形态，威力与其他英雄对齐
    hero_zhugeliang: { name: '英雄 诸葛亮 巴蜀', cls: 'ranged', sz: 1, hp: 240, atk: 15, meleeArmor: 2, pierceArmor: 3, rng: 240, reload: 2.0, spd: 40, dmgType: 'pierce', armorTags: [15, 31, 36] },   // DE HZHUGELIANG id=2036；蜀汉丞相 181–234。🔴 [2026-10-18 主人定] 法术形态英雄，远程法球攻击
    hero_bucephalus: { name: '英雄 布塞法洛斯 马其顿', cls: 'cav', sz: 1, hp: 150, atk: 12, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 1.0, spd: 56, dmgType: 'melee', armorTags: [8, 31, 36] },   // DE Bucephalus id=2525；亚历山大的战马，前 355–326。DE 本体无攻击动作、atk=0；🔴 [2026-10-11] **马不进法师类**（马无法施法）：保持近战，攻击时走"无攻击动作"的替代演出（渲染兜底退回待命帧，不再闪没）
    hero_alaric: { name: '英雄 亚拉里克 哥特', cls: 'cav', sz: 1, hp: 350, atk: 14, meleeArmor: 1, pierceArmor: 6, rng: 0, reload: 2, spd: 48, dmgType: 'melee', bonus: { 11: 2, 15: 3, 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_algirdas: { name: '英雄 阿尔吉尔达斯 立陶宛', cls: 'cav', sz: 1, hp: 240, atk: 18, meleeArmor: 4, pierceArmor: 2, rng: 0, reload: 2, spd: 56, dmgType: 'melee', bonus: { 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_arariboiamelee: { name: '英雄 阿拉里博亚 图皮', cls: 'cav', sz: 1, hp: 230, atk: 14, meleeArmor: 1, pierceArmor: 2, rng: 0, reload: 2, spd: 44, dmgType: 'melee', bonus: { 8: 0, 11: 2, 30: 0 }, armorTags: [1, 15, 31, 36] },
    hero_friartuck: { name: '英雄 塔克修士 不列颠', cls: 'melee', sz: 1, hp: 220, atk: 14, meleeArmor: 2, pierceArmor: 4, rng: 220, reload: 2.0, spd: 38, dmgType: 'pierce', bonus: {}, armorTags: [8, 31, 36] },   // DE 原值 hp60 atk0（僧侣）；🔴 [2026-10-18 主人定] 非攻击性英雄统一设为简单魔法形态，威力与其他英雄对齐
    hero_imam: { name: '英雄 伊玛目 萨拉森', cls: 'melee', sz: 1, hp: 220, atk: 14, meleeArmor: 2, pierceArmor: 4, rng: 220, reload: 2.0, spd: 38, dmgType: 'pierce', bonus: {}, armorTags: [8, 31, 36] },   // DE 原值 hp45 atk0（僧侣）；🔴 [2026-10-18 主人定] 非攻击性英雄统一设为简单魔法形态，威力与其他英雄对齐
    hero_chandbardai: { name: '英雄 昌德 菩达一 瞿折罗', cls: 'melee', sz: 1, hp: 220, atk: 14, meleeArmor: 2, pierceArmor: 4, rng: 220, reload: 2.0, spd: 38, dmgType: 'pierce', bonus: {}, armorTags: [8, 31, 36] },   // DE 原值 hp70 atk0（诗人，僧侣类）；🔴 [2026-10-18 主人定] 非攻击性英雄统一设为简单魔法形态，威力与其他英雄对齐
    hero_belaiv: { name: '英雄 贝拉四世国王 马扎尔', cls: 'melee', sz: 1, hp: 250, atk: 14, meleeArmor: 2, pierceArmor: 3, rng: 220, reload: 2.0, spd: 44, dmgType: 'pierce', bonus: {}, armorTags: [8, 31, 36] },   // DE 原值 hp75 atk0（国王）；🔴 [2026-10-18 主人定] 非攻击性英雄统一设为简单魔法形态，威力与其他英雄对齐
    hero_shahking: { name: '英雄 沙阿王 波斯', cls: 'melee', sz: 1, hp: 250, atk: 14, meleeArmor: 2, pierceArmor: 3, rng: 220, reload: 2.0, spd: 44, dmgType: 'pierce', bonus: {}, armorTags: [8, 31, 36] },   // DE 原值 hp75 atk0（国王）；🔴 [2026-10-18 主人定] 非攻击性英雄统一设为简单魔法形态，威力与其他英雄对齐
    hero_jayanegara: { name: '英雄 贾亚纳加拉 马来', cls: 'melee', sz: 1, hp: 250, atk: 14, meleeArmor: 2, pierceArmor: 3, rng: 220, reload: 2.0, spd: 44, dmgType: 'pierce', bonus: {}, armorTags: [8, 31, 36] },   // DE 原值 hp75 atk0（国王）；🔴 [2026-10-18 主人定] 非攻击性英雄统一设为简单魔法形态，威力与其他英雄对齐
    hero_harald: { name: '英雄 哈拉尔 哈德拉达（青年） 维京', cls: 'ranged', sz: 1, hp: 225, atk: 13, meleeArmor: 3, pierceArmor: 3, rng: 200, reload: 3, spd: 38, dmgType: 'pierce', bonus: { 21: 2, 29: 2 }, armorTags: [8, 31, 36] },   // DE 本体数值，2026-10-05 补
    hero_ulf: { name: '英雄 乌尔夫 奥斯帕克松 维京', cls: 'melee', sz: 1, hp: 250, atk: 18, meleeArmor: 2, pierceArmor: 4, rng: 0, reload: 1.8, spd: 38, dmgType: 'melee', bonus: { 21: 2, 29: 2 }, armorTags: [8, 31, 36] },   // DE 本体数值，2026-10-05 补
    hero_halldor: { name: '英雄 哈尔多尔 斯诺拉松 维京', cls: 'melee', sz: 1, hp: 350, atk: 12, meleeArmor: 4, pierceArmor: 2, rng: 0, reload: 3.5, spd: 38, dmgType: 'melee', bonus: { 21: 2, 29: 2, 25: 10 }, armorTags: [8, 31, 36] },   // DE 本体数值，2026-10-05 补
    hero_tostig: { name: '英雄 托斯蒂格 葛温森 撒克逊', cls: 'cav', sz: 1, hp: 330, atk: 16, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 1.8, spd: 56, dmgType: 'melee', bonus: { 38: 2, 39: -3, 19: 12 }, armorTags: [8, 31, 36] },   // DE 本体数值，2026-10-05 补
    hero_themistocles_hoplite: { name: '英雄 地米斯托克利（步战） 雅典', cls: 'melee', sz: 1, hp: 320, atk: 18, meleeArmor: 2, pierceArmor: 3, rng: 0, reload: 2, spd: 40, dmgType: 'melee', bonus: {}, armorTags: [8, 31, 36] },   // DE 本体数值，2026-10-05 补
    hero_arariboiaranged: { name: '英雄 阿拉里博亚（弓手） 图皮', cls: 'ranged', sz: 1, hp: 230, atk: 10, meleeArmor: 1, pierceArmor: 2, rng: 200, reload: 2, spd: 44, dmgType: 'pierce', bonus: { 27: 3, 1: 2 }, armorTags: [8, 31, 36] },   // DE 本体数值，2026-10-05 补
    hero_aristagoras: { name: '英雄 阿里斯塔哥拉斯 希腊', cls: 'cav', sz: 1, hp: 200, atk: 12, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 56, dmgType: 'melee', bonus: { 31: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_aristides: { name: '英雄 阿里斯提德 雅典', cls: 'cav', sz: 1, hp: 250, atk: 14, meleeArmor: 2, pierceArmor: 4, rng: 12, reload: 2, spd: 40, dmgType: 'melee', bonus: { 8: 0, 15: 0, 21: 4, 29: 0, 30: 0 }, armorTags: [1, 19, 31] },
    hero_artaphernes: { name: '英雄 阿尔塔弗涅斯 阿契美尼德', cls: 'cav', sz: 1, hp: 280, atk: 12, meleeArmor: 2, pierceArmor: 1, rng: 200, reload: 2, spd: 56, dmgType: 'pierce', bonus: { 17: 0, 21: 0, 27: 6, 39: -3 }, armorTags: [8, 15, 28, 31] },
    hero_ataulf: { name: '英雄 阿陶尔夫 哥特', cls: 'cav', sz: 1, hp: 320, atk: 12, meleeArmor: 2, pierceArmor: 4, rng: 0, reload: 2, spd: 36, dmgType: 'melee', bonus: { 8: 0, 11: 2, 15: 10, 30: 0 }, armorTags: [1, 31, 36] },
    hero_attila: { name: '英雄 阿提拉 匈人', cls: 'cav', sz: 1, hp: 350, atk: 13, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 48, dmgType: 'melee', bonus: { 11: 3, 20: 0, 24: 40, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_basileus: { name: '英雄 皇帝巴西琉斯 拜占庭', cls: 'cav', sz: 1, hp: 350, atk: 10, meleeArmor: 5, pierceArmor: 2, rng: 0, reload: 1.8, spd: 54, dmgType: 'melee', bonus: { 8: 0, 15: 0, 16: 0, 20: 0, 21: 0, 25: 0, 30: 0 }, armorTags: [1, 19, 31] }, // 2026-10-05 主人令：原 hp40 atk4 meleeArmor0 pierceArmor1（DE 本体里「巴西琉斯」只是剧情刷出单位 hp-100 atk0，无战斗数值）不合理，改 hp300 atk14 护甲3/3，对齐同为步战的步战亚历山大（hp300 atk14）
    hero_bernardarmagnac: { name: '英雄 贝尔纳 德 阿马尼亚克 法兰克', cls: 'cav', sz: 1, hp: 220, atk: 18, meleeArmor: 4, pierceArmor: 2, rng: 0, reload: 2, spd: 58, dmgType: 'melee', bonus: { 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_bohemond: { name: '英雄 博希蒙德 西西里', cls: 'cav', sz: 1, hp: 250, atk: 14, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 56, dmgType: 'melee', bonus: { 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_brasidas: { name: '英雄 巴西达斯 斯巴达', cls: 'cav', sz: 1, hp: 500, atk: 9, meleeArmor: 5, pierceArmor: 5, rng: 20, reload: 1.8, spd: 46, dmgType: 'melee', bonus: { 8: 0, 15: 0, 16: 0, 20: 0, 21: 2, 25: 0, 30: 0 }, armorTags: [1, 19, 31] },
    hero_caocao: { name: '英雄 曹操 中原', cls: 'cav', sz: 1, hp: 475, atk: 14, meleeArmor: 3, pierceArmor: 3, rng: 0, reload: 2, spd: 52, dmgType: 'melee', bonus: { 11: 0, 15: 3, 20: 0, 38: 0, 39: -3 }, armorTags: [8, 19, 31, 36] },
    hero_cleitus: { name: '英雄 克雷图斯 马其顿', cls: 'cav', sz: 1, hp: 350, atk: 14, meleeArmor: 4, pierceArmor: 2, rng: 0, reload: 2, spd: 56, dmgType: 'melee', bonus: { 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_cumanchief: { name: '英雄 巴奇曼 库曼', cls: 'cav', sz: 1, hp: 180, atk: 12, meleeArmor: 1, pierceArmor: 2, rng: 0, reload: 2, spd: 58, dmgType: 'melee', bonus: { 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_cunhambebe: { name: '英雄 昆汉贝贝 图皮', cls: 'cav', sz: 1, hp: 350, atk: 20, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2, spd: 38, dmgType: 'melee', bonus: { 8: 0, 21: 2, 23: 0, 29: 2, 30: 0 }, armorTags: [1, 31, 36] },
    hero_cusiyupanqui: { name: '英雄 帕查库特克（早年） 印加', cls: 'cav', sz: 1, hp: 255, atk: 12, meleeArmor: 1, pierceArmor: 3, rng: 0, reload: 2, spd: 46, dmgType: 'melee', bonus: { 8: 3, 15: 0, 16: 1, 20: 3, 21: 0, 25: 8, 30: 2 }, armorTags: [1, 29, 31, 36] },
    hero_dafyddapgruffydd: { name: '英雄 戴菲德 凯尔特', cls: 'cav', sz: 1, hp: 200, atk: 14, meleeArmor: 4, pierceArmor: 2, rng: 0, reload: 2, spd: 40, dmgType: 'melee', bonus: { 1: 10, 8: 0, 11: 2, 15: 0, 30: 0 }, armorTags: [1, 19, 31, 36] },
    hero_datis: { name: '英雄 达提斯 阿契美尼德', cls: 'cav', sz: 1, hp: 300, atk: 10, meleeArmor: 1, pierceArmor: 5, rng: 0, reload: 2, spd: 60, dmgType: 'melee', bonus: { 11: 0, 15: 0, 21: 0, 25: 0, 31: 0, 38: 0, 39: -3 }, armorTags: [8, 31] },
    hero_dinhle: { name: '英雄 丁礼 越南', cls: 'cav', sz: 1, hp: 300, atk: 19, meleeArmor: 2, pierceArmor: 3, rng: 0, reload: 2, spd: 52, dmgType: 'melee', bonus: { 8: 0, 15: 0, 20: 0, 21: 4, 38: 0, 39: -3 }, armorTags: [8, 31, 36] }, // 2026-10-05 主人令按 DE 核对（HDINHLE id=1184）：原 hp400 atk18 护甲4/4 → DE hp300 atk19 护甲2/3
    hero_dismounted_alexander: { name: '英雄 步战亚历山大 马其顿', cls: 'melee', sz: 1, hp: 300, atk: 14, meleeArmor: 3, pierceArmor: 4, rng: 0, reload: 2, spd: 40, dmgType: 'melee', bonus: { 8: 0, 15: 0, 21: 5, 29: 0, 30: 0 }, armorTags: [1, 31, 36] },
    hero_mounted_alexander: { name: '英雄 骑马亚历山大 马其顿', cls: 'cav', sz: 1, hp: 500, atk: 18, meleeArmor: 3, pierceArmor: 4, rng: 0, reload: 2, spd: 56, dmgType: 'melee', bonus: { 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_edwardlongshanks: { name: '英雄 长腿爱德华 不列颠', cls: 'cav', sz: 1, hp: 200, atk: 16, meleeArmor: 3, pierceArmor: 3, rng: 0, reload: 2, spd: 54, dmgType: 'melee', bonus: { 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_gajahmada: { name: '英雄 加查 马达 马来', cls: 'cav', sz: 1, hp: 425, atk: 20, meleeArmor: 2, pierceArmor: 0, rng: 0, reload: 2, spd: 36, dmgType: 'melee', bonus: { 8: 0, 15: 0, 21: 4, 29: 8, 30: 0 }, armorTags: [1, 31, 36] },
    hero_galvarino: { name: '英雄 加尔瓦里诺 马普切', cls: 'cav', sz: 1, hp: 190, atk: 13, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 1.3, spd: 46, dmgType: 'melee', bonus: { 8: 0, 21: 1, 23: 5, 29: 2, 30: 0 }, armorTags: [1, 19, 31, 36] },
    hero_generalaraiyan: { name: '英雄 拉贾拉贾一世 达罗毗荼', cls: 'cav', sz: 1, hp: 290, atk: 19, meleeArmor: 4, pierceArmor: 2, rng: 0, reload: 2, spd: 56, dmgType: 'melee', bonus: { 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_gidajan: { name: '英雄 吉达扬 埃塞俄比亚', cls: 'cav', sz: 1, hp: 300, atk: 18, meleeArmor: 4, pierceArmor: 2, rng: 0, reload: 2, spd: 44, dmgType: 'melee', bonus: { 8: 0, 15: 0, 21: 2, 29: 2, 30: 0 }, armorTags: [1, 31, 36] },
    hero_gilbertdeclare: { name: '英雄 吉尔伯特 不列颠', cls: 'cav', sz: 1, hp: 150, atk: 11, meleeArmor: 3, pierceArmor: 3, rng: 0, reload: 2, spd: 54, dmgType: 'melee', bonus: { 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_girgenkhan: { name: '英雄 吉尔根汗 库曼', cls: 'cav', sz: 1, hp: 170, atk: 10, meleeArmor: 3, pierceArmor: 3, rng: 240, reload: 2, spd: 56, dmgType: 'pierce', bonus: { 15: 0, 17: 0, 21: 0, 27: 2, 38: 0, 39: -3 }, armorTags: [8, 15, 28, 31, 36] },
    hero_guacolda: { name: '英雄 瓜科尔达 马普切', cls: 'cav', sz: 1, hp: 120, atk: 5, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 40, dmgType: 'melee', bonus: { 8: 0, 29: 2, 30: 0 }, armorTags: [31, 36] }, // 2026-10-05 主人令：原 hp120 atk5（DE 值，村女型）不合理，改 hp190 atk12，对齐同族加尔瓦里诺（DE hp190）
    hero_guanyu: { name: '英雄 关羽 河朔', cls: 'cav', sz: 1, hp: 400, atk: 15, meleeArmor: 3, pierceArmor: 3, rng: 0, reload: 2, spd: 60, dmgType: 'melee', bonus: { 20: 0, 36: 15, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_ivaylo: { name: '英雄 骑马伊瓦伊洛 保加利亚', cls: 'cav', sz: 1, hp: 180, atk: 14, meleeArmor: 1, pierceArmor: 2, rng: 0, reload: 1.9, spd: 54, dmgType: 'melee', bonus: { 11: 0, 15: 0, 20: 0, 21: 0, 38: 0, 39: -3 }, armorTags: [8, 19, 31, 36] },
    hero_ivaylofoot: { name: '英雄 步战伊瓦伊洛 保加利亚', cls: 'melee', sz: 1, hp: 120, atk: 13, meleeArmor: 0, pierceArmor: 1, rng: 0, reload: 2, spd: 36, dmgType: 'melee', bonus: { 8: 0, 15: 0, 21: 4, 29: 0, 30: 0 }, armorTags: [1, 31, 36] },
    hero_janzizka: { name: '英雄 扬 杰式卡 波希米亚', cls: 'cav', sz: 1, hp: 230, atk: 16, meleeArmor: 4, pierceArmor: 1, rng: 0, reload: 2, spd: 56, dmgType: 'melee', bonus: { 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_joanofarc: { name: '英雄 贞德（骑马） 法兰克', cls: 'cav', sz: 1, hp: 200, atk: 17, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 58, dmgType: 'melee', bonus: { 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_joanthemaid: { name: '英雄 贞德（步战） 法兰克', cls: 'melee', sz: 1, hp: 100, atk: 4, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2, spd: 36, dmgType: 'melee', bonus: { 8: 0, 15: 0, 30: 0 }, armorTags: [31, 36] }, // 2026-10-05 主人令：原 hp100 atk4（DE 村女贞德）不合理，改 hp200 atk12 护甲2/2，对齐 DE 圣女贞德 hp200 护甲2/2
    hero_jogaila: { name: '英雄 雅盖沃 波兰', cls: 'cav', sz: 1, hp: 240, atk: 13, meleeArmor: 2, pierceArmor: 1, rng: 0, reload: 2, spd: 56, dmgType: 'melee', bonus: { 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_johnthefearless: { name: '英雄 无畏的约翰 勃艮第', cls: 'cav', sz: 1, hp: 140, atk: 12, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 56, dmgType: 'melee', bonus: { 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_kestutis: { name: '英雄 科斯图提斯 立陶宛', cls: 'cav', sz: 1, hp: 220, atk: 16, meleeArmor: 3, pierceArmor: 3, rng: 0, reload: 2, spd: 52, dmgType: 'melee', bonus: { 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_kotyankhan: { name: '英雄 忽炭汗 库曼', cls: 'cav', sz: 1, hp: 250, atk: 20, meleeArmor: 1, pierceArmor: 4, rng: 160, reload: 2, spd: 60, dmgType: 'pierce', bonus: { 11: 5, 15: 0, 17: 5, 38: 0, 39: -3 }, armorTags: [1, 8, 15, 31, 36] },
    hero_kushluk: { name: '英雄 屈出律 鞑靼', cls: 'cav', sz: 1, hp: 275, atk: 17, meleeArmor: 4, pierceArmor: 2, rng: 0, reload: 2, spd: 58, dmgType: 'melee', bonus: { 15: 0, 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_lautaro: { name: '英雄 劳塔罗 马普切', cls: 'cav', sz: 1, hp: 300, atk: 18, meleeArmor: 0, pierceArmor: 4, rng: 0, reload: 2, spd: 60, dmgType: 'melee', bonus: { 20: 0, 23: 3, 38: 0, 39: -3 }, armorTags: [8, 31, 32, 36] },
    hero_leloi: { name: '英雄 黎利 越南', cls: 'cav', sz: 1, hp: 350, atk: 22, meleeArmor: 2, pierceArmor: 4, rng: 0, reload: 2, spd: 40, dmgType: 'melee', bonus: { 8: 0, 15: 0, 30: 0 }, armorTags: [31, 36] },
    hero_liubei: { name: '英雄 刘备 巴蜀', cls: 'cav', sz: 1, hp: 425, atk: 15, meleeArmor: 3, pierceArmor: 3, rng: 0, reload: 2, spd: 36, dmgType: 'melee', bonus: { 11: 0, 15: 0, 20: 0, 29: 3, 38: 0 }, armorTags: [1, 19, 31, 36] },
    hero_llywelynapgruffydd: { name: '英雄 卢埃林 凯尔特', cls: 'cav', sz: 1, hp: 250, atk: 14, meleeArmor: 2, pierceArmor: 6, rng: 0, reload: 2, spd: 40, dmgType: 'melee', bonus: { 8: 0, 11: 2, 15: 5, 30: 0 }, armorTags: [1, 19, 31, 36] },
    hero_lubu: { name: '英雄 吕布 河朔', cls: 'cav', sz: 1, hp: 425, atk: 18, meleeArmor: 4, pierceArmor: 3, rng: 200, reload: 2, spd: 76, dmgType: 'pierce', bonus: { 8: 2, 20: 0, 30: 1, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },   // 🔴 [2026-10-11 主人令]「**英雄·吕布射程 200，吕布的攻击动作是射箭**，这个记下来，别又给我改坏了。」——DE#2032 的吕布是纯近战(rng 0)，**本条的 rng=200 是主人特意保留的例外**，任何自动对齐都不许改；LUBU 素材 attack 60 帧＝弓射，射程 200 才对得上。已进 scratch/_de_align_all.mjs 的 EXCEPTIONS，并由 scratch/_check_lubu_range.mts 看守。
    hero_lysander: { name: '英雄 吕山德 斯巴达', cls: 'cav', sz: 1, hp: 350, atk: 14, meleeArmor: 2, pierceArmor: 6, rng: 0, reload: 2, spd: 40, dmgType: 'melee', bonus: { 8: 0, 15: 0, 21: 5, 29: 0, 30: 0 }, armorTags: [1, 19, 31] },
    hero_macedonian_commander: { name: '英雄 腓力二世 马其顿', cls: 'cav', sz: 1, hp: 300, atk: 13, meleeArmor: 5, pierceArmor: 5, rng: 0, reload: 2, spd: 34, dmgType: 'melee', bonus: { 38: 0 }, armorTags: [1, 31, 36] },
    hero_osman: { name: '英雄 奥斯曼一世 奥斯曼', cls: 'cav', sz: 1, hp: 180, atk: 10, meleeArmor: 2, pierceArmor: 2, rng: 200, reload: 2, spd: 56, dmgType: 'pierce', bonus: { 15: 0, 17: 0, 21: 10, 27: 6, 38: 0, 39: -3 }, armorTags: [8, 15, 28, 31, 36] },
    hero_pacanchique: { name: '英雄 帕坎奇克 穆伊斯卡', cls: 'cav', sz: 1, hp: 240, atk: 16, meleeArmor: 2, pierceArmor: 3, rng: 0, reload: 2, spd: 46, dmgType: 'melee', bonus: { 8: 3, 16: 1, 20: 3, 21: 0, 25: 8, 30: 2 }, armorTags: [1, 31, 36] },
    hero_pachacuti: { name: '英雄 帕查库特克 印加', cls: 'cav', sz: 1, hp: 230, atk: 10, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 38, dmgType: 'melee', bonus: { 8: 16, 15: 0, 30: 13 }, armorTags: [1, 31, 36] },
    hero_parmenion: { name: '英雄 帕曼纽 马其顿', cls: 'cav', sz: 1, hp: 350, atk: 14, meleeArmor: 2, pierceArmor: 6, rng: 0, reload: 2, spd: 40, dmgType: 'melee', bonus: { 8: 0, 15: 0, 21: 5, 29: 0, 30: 0 }, armorTags: [1, 31, 36] },
    hero_perdiccas: { name: '英雄 佩尔狄卡斯 马其顿', cls: 'cav', sz: 1, hp: 400, atk: 16, meleeArmor: 2, pierceArmor: 3, rng: 0, reload: 2, spd: 54, dmgType: 'melee', bonus: { 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_philipthegood: { name: '英雄 好人菲利普 勃艮第', cls: 'cav', sz: 1, hp: 175, atk: 14, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 54, dmgType: 'melee', bonus: { 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_prithviraj: { name: '英雄 普里特维拉杰（骑马） 瞿折罗', cls: 'cav', sz: 1, hp: 180, atk: 10, meleeArmor: 2, pierceArmor: 0, rng: 160, reload: 2, spd: 56, dmgType: 'pierce', bonus: { 15: 0, 17: 0, 21: 10, 27: 6, 38: 0, 39: -3 }, armorTags: [8, 15, 28, 31, 36] },
    hero_qutlugh: { name: '英雄 忽都鲁 鞑靼', cls: 'cav', sz: 1, hp: 200, atk: 18, meleeArmor: 3, pierceArmor: 3, rng: 200, reload: 2, spd: 58, dmgType: 'pierce', bonus: { 11: 0, 15: 0, 17: 0, 20: 3, 38: 0, 39: -3 }, armorTags: [8, 15, 28, 31, 36] },
    hero_rajendrachola: { name: '英雄 拉金德拉一世 达罗毗荼', cls: 'cav', sz: 1, hp: 350, atk: 15, meleeArmor: 3, pierceArmor: 3, rng: 0, reload: 2, spd: 56, dmgType: 'melee', bonus: { 15: 0, 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_robertguiscard: { name: '英雄 罗贝尔 吉斯卡尔 西西里', cls: 'cav', sz: 1, hp: 200, atk: 14, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 54, dmgType: 'melee', bonus: { 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_rogerbosso: { name: '英雄 罗杰一世 西西里', cls: 'cav', sz: 1, hp: 220, atk: 12, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 54, dmgType: 'melee', bonus: { 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_sforza: { name: '英雄 斯福尔扎 意大利', cls: 'cav', sz: 1, hp: 200, atk: 12, meleeArmor: 1, pierceArmor: 3, rng: 0, reload: 1.9, spd: 40, dmgType: 'melee', bonus: { 8: 0, 15: 0, 21: 2, 23: 12, 30: 0 }, armorTags: [1, 19, 31, 36] },
    hero_shahismail: { name: '英雄 伊斯玛仪一世 波斯', cls: 'cav', sz: 1, hp: 300, atk: 16, meleeArmor: 2, pierceArmor: 4, rng: 0, reload: 2, spd: 60, dmgType: 'melee', bonus: { 15: 10, 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_subotai: { name: '英雄 速不台 漠北蒙古', cls: 'cav', sz: 1, hp: 250, atk: 12, meleeArmor: 2, pierceArmor: 2, rng: 200, reload: 2, spd: 66, dmgType: 'pierce', bonus: { 11: 5, 15: 0, 17: 5, 39: -3 }, armorTags: [8, 15, 31, 36] },
    hero_sumanguru: { name: '英雄 苏曼古鲁 马里', cls: 'cav', sz: 1, hp: 340, atk: 15, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 48, dmgType: 'melee', bonus: { 11: 3, 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_sunce: { name: '英雄 孙策 江南', cls: 'cav', sz: 1, hp: 430, atk: 13, meleeArmor: 4, pierceArmor: 4, rng: 0, reload: 2, spd: 62, dmgType: 'melee', bonus: { 8: 2, 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_sundjata: { name: '英雄 松迪亚塔 马里', cls: 'cav', sz: 1, hp: 290, atk: 14, meleeArmor: 2, pierceArmor: 3, rng: 0, reload: 2, spd: 60, dmgType: 'melee', bonus: { 20: 0, 25: 10, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_sunjian: { name: '英雄 孙坚 江南', cls: 'cav', sz: 1, hp: 400, atk: 15, meleeArmor: 4, pierceArmor: 4, rng: 0, reload: 2, spd: 62, dmgType: 'melee', bonus: { 11: 0, 15: 0, 20: 0, 38: 0, 39: -3 }, armorTags: [8, 19, 31, 36] },
    hero_sunquan: { name: '英雄 孙权 江南', cls: 'cav', sz: 1, hp: 280, atk: 20, meleeArmor: 2, pierceArmor: 2, rng: 160, reload: 6, spd: 58, dmgType: 'pierce', bonus: { 15: 0, 21: 0, 27: 2, 39: -3 }, armorTags: [8, 15, 28, 31, 36] },
    hero_tariqibnziyad: { name: '英雄 塔里克 柏柏尔', cls: 'cav', sz: 1, hp: 170, atk: 15, meleeArmor: 0, pierceArmor: 1, rng: 160, reload: 3, spd: 54, dmgType: 'pierce', bonus: { 15: 5, 17: 0, 21: 0, 38: 0, 39: -3 }, armorTags: [8, 15, 31, 36, 38] },
    hero_thoros: { name: '英雄 托罗斯二世 亚美尼亚', cls: 'cav', sz: 1, hp: 275, atk: 14, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 52, dmgType: 'melee', bonus: { 15: 3, 20: 0, 21: 2, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_thracian_chieftain: { name: '英雄 塞乌特斯三世 色雷斯', cls: 'cav', sz: 1, hp: 300, atk: 10, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 48, dmgType: 'melee', bonus: { 11: 3, 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_tsarkonstantin: { name: '英雄 君士坦丁沙皇 保加利亚', cls: 'cav', sz: 1, hp: 300, atk: 14, meleeArmor: 3, pierceArmor: 3, rng: 0, reload: 1.9, spd: 56, dmgType: 'melee', bonus: { 11: 0, 15: 0, 20: 0, 21: 0, 38: 0, 39: -3 }, armorTags: [8, 19, 31, 36] },
    hero_ulrichvonjungingen: { name: '英雄 容金根 条顿', cls: 'cav', sz: 1, hp: 350, atk: 17, meleeArmor: 8, pierceArmor: 6, rng: 0, reload: 2, spd: 52, dmgType: 'melee', bonus: { 20: 0, 38: 0, 39: -3 }, armorTags: [8, 31, 36] },
    hero_vladdracula: { name: '英雄 弗拉德三世 斯拉夫', cls: 'cav', sz: 1, hp: 210, atk: 16, meleeArmor: 6, pierceArmor: 2, rng: 0, reload: 1.9, spd: 54, dmgType: 'melee', bonus: { 15: 0, 20: 0, 38: 0, 39: -3 }, armorTags: [8, 19, 31, 36] },
    hero_williamwallace: { name: '英雄 华莱士 凯尔特', cls: 'melee', sz: 1, hp: 400, atk: 20, meleeArmor: 5, pierceArmor: 5, rng: 0, reload: 2, spd: 40, dmgType: 'melee', bonus: { 8: 0, 15: 0, 30: 0 }, armorTags: [31, 36] },
    hero_yodit: { name: '英雄 尤迪特 埃塞俄比亚', cls: 'cav', sz: 1, hp: 170, atk: 17, meleeArmor: 0, pierceArmor: 0, rng: 240, reload: 2, spd: 52, dmgType: 'pierce', bonus: { 8: 0, 15: 0, 21: 0, 29: 1, 30: 0 }, armorTags: [1, 19, 31, 36] },
    hero_zhangfei: { name: '英雄 张飞 巴蜀', cls: 'cav', sz: 1, hp: 300, atk: 18, meleeArmor: 5, pierceArmor: 3, rng: 0, reload: 2, spd: 48, dmgType: 'melee', bonus: { 5: 22, 8: 15, 15: 0, 21: 0, 30: 12 }, armorTags: [1, 31, 36] },
    hero_vytautasthegreat: { name: '英雄 维陶塔斯 立陶宛', cls: 'cav', sz: 1, hp: 220, atk: 15, meleeArmor: 4, pierceArmor: 5, rng: 0, reload: 2, spd: 60, dmgType: 'melee', armorTags: [8, 19, 31] }, // DE 未匹配到，取骑马英雄中位数兜底 // 2026-10-05 主人令按 DE 核对（HVYTAU id=1281）：原为中位数兜底值 hp275 atk14 护甲2/2 → DE hp220 atk15 护甲4/5

    // ── 战船与旗舰英雄（2026-09-06 补）──
    // 数值 = DE 本体 empires2_x2_p1.dat 的 class 22 战船实测抽取。
    // ⚠️ 2026-11-16 起已有海战场面（NavalWarLayer）；此处战船条目仍供兵种鉴赏／DE 数值查阅，对 Scene13 陆战惰性（WAR_TYPES 只按 id 点查）。
    // 移速换算：与全表同口径 —— DE speed（格/秒）× 40。
    incendiary_ship: { name: '燃烧战船', cls: 'melee', sz: 1, hp: 60, atk: 80, meleeArmor: 0, pierceArmor: 3, rng: 0, reload: 2.0, spd: 64, dmgType: 'melee', bonus: { 11: 220, 16: 0, 17: 0 }, armorTags: [16, 31] },
    heavy_incendiary_ship: { name: '重型燃烧战船', cls: 'melee', sz: 1, hp: 70, atk: 100, meleeArmor: 0, pierceArmor: 5, rng: 0, reload: 2.0, spd: 64, dmgType: 'melee', bonus: { 11: 280, 16: 0, 17: 0 }, armorTags: [16, 31] },
    elite_caravel: { name: '卡拉维尔帆船高级', cls: 'ranged', sz: 1, hp: 150, atk: 7, meleeArmor: 0, pierceArmor: 6, rng: 280, reload: 3.0, spd: 54, dmgType: 'pierce', bonus: { 11: 11, 16: 0, 17: 4, 60: 6 }, armorTags: [16, 19, 31, 60] },
    elite_longboat: { name: '维京长船高级', cls: 'ranged', sz: 1, hp: 130, atk: 7, meleeArmor: 1, pierceArmor: 6, rng: 280, reload: 3.0, spd: 58, dmgType: 'pierce', bonus: { 11: 0, 16: 0, 17: 2, 60: 1 }, armorTags: [16, 19, 31, 60] },
    turtle_ship: { name: '龟船', cls: 'ranged', sz: 1, hp: 275, atk: 9, meleeArmor: 2, pierceArmor: 7, rng: 240, reload: 2.0, spd: 40, dmgType: 'pierce', bonus: { 11: 7, 20: 2, 37: 2, 26: 7, 22: 6, 16: 0 }, armorTags: [2, 16, 19, 23, 31, 60] },
    elite_turtle_ship: { name: '龟船高级', cls: 'ranged', sz: 1, hp: 350, atk: 13, meleeArmor: 3, pierceArmor: 12, rng: 280, reload: 2.0, spd: 40, dmgType: 'pierce', bonus: { 11: 7, 20: 3, 37: 3, 26: 7, 22: 6, 16: 0 }, armorTags: [2, 16, 19, 23, 31, 60] },
    dragon_ship: { name: '龙头战舰', cls: 'ranged', sz: 1, hp: 150, atk: 4, meleeArmor: 2, pierceArmor: 8, rng: 120, reload: 0.25, spd: 66, dmgType: 'pierce', bonus: { 16: 4, 2: 4, 11: 4, 21: 4, 13: 4 }, armorTags: [16, 31, 41] },
    thirisadai: { name: '孟加拉楼船', cls: 'ranged', sz: 1, hp: 250, atk: 10, meleeArmor: 2, pierceArmor: 11, rng: 280, reload: 3.45, spd: 50, dmgType: 'pierce', bonus: { 11: 7, 16: 0, 17: 4, 60: 7 }, armorTags: [2, 16, 19, 31, 60] },
    catapult_ship: { name: '投石舰', cls: 'ranged', sz: 1, hp: 140, atk: 35, meleeArmor: 1, pierceArmor: 6, rng: 280, reload: 7.0, spd: 40, dmgType: 'pierce', bonus: { 11: 15, 16: 0, 17: 0 }, armorTags: [16, 31, 60] },
    onager_ship: { name: '中型投石舰', cls: 'ranged', sz: 1, hp: 150, atk: 50, meleeArmor: 2, pierceArmor: 7, rng: 320, reload: 6.0, spd: 40, dmgType: 'pierce', bonus: { 11: 20, 16: 0, 17: 0 }, armorTags: [16, 31, 60] },
    monoreme: { name: '单列桨座战船', cls: 'melee', sz: 1, hp: 100, atk: 5, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2.0, spd: 54, dmgType: 'melee', bonus: { 11: 2, 16: 0, 17: 3, 60: 0 }, armorTags: [16, 31] },
    bireme: { name: '双列桨座战船', cls: 'melee', sz: 1, hp: 120, atk: 10, meleeArmor: 3, pierceArmor: 4, rng: 0, reload: 2.0, spd: 54, dmgType: 'melee', bonus: { 11: 3, 16: 0, 17: 3, 60: 0 }, armorTags: [16, 31] },
    trireme: { name: '三列桨座战船', cls: 'melee', sz: 1, hp: 140, atk: 14, meleeArmor: 4, pierceArmor: 5, rng: 0, reload: 2.0, spd: 54, dmgType: 'melee', bonus: { 11: 5, 16: 0, 17: 3, 60: 0 }, armorTags: [16, 31] },
    lembos: { name: '希腊轻型伦博斯', cls: 'melee', sz: 1, hp: 80, atk: 2, meleeArmor: 0, pierceArmor: 4, rng: 40, reload: 3.2, spd: 58, dmgType: 'melee', bonus: { 11: 0, 16: 0, 17: 3, 60: 2 }, armorTags: [16, 31] },
    war_lembos: { name: '希腊战型伦博斯高级', cls: 'ranged', sz: 1, hp: 90, atk: 4, meleeArmor: 0, pierceArmor: 5, rng: 80, reload: 2.5, spd: 60, dmgType: 'pierce', bonus: { 11: 0, 16: 0, 17: 3, 60: 4 }, armorTags: [16, 31] },
    elite_lembos: { name: '希腊旗舰伦博斯重装', cls: 'ranged', sz: 1, hp: 120, atk: 10, meleeArmor: 0, pierceArmor: 6, rng: 120, reload: 2.5, spd: 64, dmgType: 'pierce', bonus: { 11: 0, 16: 0, 17: 3, 60: 10 }, armorTags: [16, 31] },
    heavy_lembos: { name: '希腊重型伦博斯重装', cls: 'ranged', sz: 1, hp: 100, atk: 8, meleeArmor: 0, pierceArmor: 5, rng: 120, reload: 2.5, spd: 60, dmgType: 'pierce', bonus: { 11: 0, 16: 0, 17: 3, 60: 8 }, armorTags: [16, 31] },
    dromon: { name: '德罗蒙战舰', cls: 'ranged', sz: 1, hp: 125, atk: 8, meleeArmor: 1, pierceArmor: 6, rng: 480, reload: 8.0, spd: 46, dmgType: 'pierce', bonus: { 11: 34, 20: 2, 22: 15, 26: 9 }, armorTags: [16, 31, 60] },
    hulk: { name: '霍克船', cls: 'melee', sz: 1, hp: 90, atk: 4, meleeArmor: 4, pierceArmor: 1, rng: 40, reload: 1.75, spd: 57, dmgType: 'melee', bonus: { 11: 0, 16: 0, 21: -3, 41: 1 }, armorTags: [16] },
    war_hulk: { name: '霍克船高级', cls: 'melee', sz: 1, hp: 115, atk: 4, meleeArmor: 5, pierceArmor: 1, rng: 40, reload: 1.5, spd: 57, dmgType: 'melee', bonus: { 11: 0, 16: 0, 21: -3, 41: 1 }, armorTags: [16] },
    carrack: { name: '克拉克帆船', cls: 'melee', sz: 1, hp: 135, atk: 4, meleeArmor: 6, pierceArmor: 1, rng: 40, reload: 1.5, spd: 61, dmgType: 'melee', bonus: { 11: 0, 16: 0, 21: -3, 41: 1 }, armorTags: [16] },
    incendiary_raft: { name: '燃烧木筏', cls: 'melee', sz: 1, hp: 45, atk: 70, meleeArmor: 0, pierceArmor: 2, rng: 0, reload: 2.0, spd: 60, dmgType: 'melee', bonus: { 11: 180, 16: 0, 17: 0 }, armorTags: [16, 31] },
    canoe: { name: '美洲独木舟特殊', cls: 'ranged', sz: 1, hp: 70, atk: 7, meleeArmor: 0, pierceArmor: 6, rng: 200, reload: 3.0, spd: 60, dmgType: 'pierce', bonus: { 11: 7, 16: 9, 17: 4 }, armorTags: [16, 19, 31, 60] },
    merchant_ship: { name: '商船', cls: 'melee', sz: 1, hp: 80, atk: 10, meleeArmor: 0, pierceArmor: 6, rng: 0, reload: 2.0, spd: 66, dmgType: 'melee', armorTags: [16, 31] },
    junk: { name: '中式帆船', cls: 'ranged', sz: 1, hp: 140, atk: 8, meleeArmor: 0, pierceArmor: 7, rng: 260, reload: 3.0, spd: 82, dmgType: 'pierce', bonus: { 11: 6, 16: 0, 17: 3, 60: 6 }, armorTags: [16, 31, 60] },
    trade_cog: { name: '柯克货船', cls: 'melee', sz: 1, hp: 105, atk: 5, meleeArmor: 4, pierceArmor: 1, rng: 0, reload: 1.75, spd: 83, dmgType: 'melee', bonus: { 11: 0, 16: 0, 21: -3, 41: 1 }, armorTags: [16] },
    transport_ship: { name: '运输船', cls: 'ranged', sz: 1, hp: 95, atk: 4, meleeArmor: 0, pierceArmor: 4, rng: 200, reload: 3.0, spd: 92, dmgType: 'pierce', bonus: { 11: 4, 16: 0, 17: 2, 60: 3 }, armorTags: [16, 31] },
    leviathan: { name: '利维坦', cls: 'ranged', sz: 1, hp: 180, atk: 60, meleeArmor: 2, pierceArmor: 8, rng: 520, reload: 8.0, spd: 44, dmgType: 'pierce', bonus: { 11: 225, 16: 0, 17: 0 }, armorTags: [16, 31, 60] },
    hero_artemisia: { name: '英雄 阿尔特米西亚 阿契美尼德', cls: 'melee', sz: 1, hp: 700, atk: 18, meleeArmor: 6, pierceArmor: 9, rng: 0, reload: 3.0, spd: 57, dmgType: 'melee', bonus: { 11: 8, 16: 11, 17: 4 }, armorTags: [16, 31] },
    hero_dionysus: { name: '英雄 狄奥尼索斯 希腊', cls: 'ranged', sz: 1, hp: 400, atk: 12, meleeArmor: 3, pierceArmor: 8, rng: 320, reload: 2.5, spd: 52, dmgType: 'pierce', bonus: { 11: 20, 16: 0, 17: 0 }, armorTags: [16, 31, 60] },
    hero_stoertebeker: { name: '英雄 斯托尔特贝克 条顿', cls: 'ranged', sz: 1, hp: 220, atk: 10, meleeArmor: 2, pierceArmor: 6, rng: 240, reload: 2.5, spd: 80, dmgType: 'pierce', bonus: { 11: 5, 16: 5 }, armorTags: [16, 31, 60] },   // DE HSTOER id=114（本体攻击 0、立绘沿用重型爆破船），2026-10-05 主人令补攻击并登记
    hero_dreki: { name: '英雄 龙船 维京', cls: 'ranged', sz: 1, hp: 350, atk: 14, meleeArmor: 2, pierceArmor: 8, rng: 320, reload: 2.8, spd: 90, dmgType: 'pierce', bonus: { 11: 7, 16: 10, 20: 4 }, armorTags: [16, 31, 60] },   // DE HLNGS id=2728，2026-10-05 补
    galley: { name: '桨帆船', cls: 'ranged', sz: 1, hp: 110, atk: 6, meleeArmor: 0, pierceArmor: 3, rng: 200, reload: 3.0, spd: 54, dmgType: 'pierce', bonus: { 11: 6, 16: 0, 17: 3, 60: 5 }, armorTags: [16, 31, 60] },
    war_galley: { name: '大战舰', cls: 'ranged', sz: 1, hp: 125, atk: 7, meleeArmor: 0, pierceArmor: 4, rng: 240, reload: 3.0, spd: 54, dmgType: 'pierce', bonus: { 11: 6, 16: 0, 17: 3, 60: 5 }, armorTags: [16, 31, 60] },
    galleon: { name: '盖伦帆船', cls: 'ranged', sz: 1, hp: 155, atk: 9, meleeArmor: 0, pierceArmor: 6, rng: 280, reload: 3.0, spd: 54, dmgType: 'pierce', bonus: { 11: 6, 16: 0, 17: 3, 60: 9 }, armorTags: [16, 31, 60] },
    ant_galley: { name: '古典桨帆船', cls: 'ranged', sz: 1, hp: 120, atk: 6, meleeArmor: 0, pierceArmor: 6, rng: 200, reload: 3.0, spd: 57, dmgType: 'pierce', bonus: { 11: 6, 16: 8, 17: 3 }, armorTags: [16, 31, 60] },
    ant_war_galley: { name: '古典大战舰', cls: 'ranged', sz: 1, hp: 135, atk: 7, meleeArmor: 0, pierceArmor: 6, rng: 240, reload: 3.0, spd: 57, dmgType: 'pierce', bonus: { 11: 7, 16: 9, 17: 4 }, armorTags: [16, 31, 60] },
    ant_elite_galley: { name: '古典桨帆船高级', cls: 'ranged', sz: 1, hp: 165, atk: 8, meleeArmor: 0, pierceArmor: 8, rng: 280, reload: 3.0, spd: 57, dmgType: 'pierce', bonus: { 11: 8, 16: 11, 17: 4 }, armorTags: [16, 31, 60] },
    fire_galley: { name: '喷火桨帆船', cls: 'ranged', sz: 1, hp: 110, atk: 2, meleeArmor: 1, pierceArmor: 4, rng: 100, reload: 0.25, spd: 54, dmgType: 'pierce', bonus: { 11: 1, 16: 0, 2: 0, 60: 1 }, armorTags: [16, 31, 41] },
    fire_ship: { name: '喷火船', cls: 'ranged', sz: 1, hp: 120, atk: 3, meleeArmor: 2, pierceArmor: 4, rng: 100, reload: 0.25, spd: 59, dmgType: 'pierce', bonus: { 11: 2, 16: 0, 2: 0, 60: 1 }, armorTags: [16, 31, 41] },
    fast_fire_ship: { name: '快速喷火船', cls: 'ranged', sz: 1, hp: 140, atk: 4, meleeArmor: 3, pierceArmor: 7, rng: 100, reload: 0.25, spd: 62, dmgType: 'pierce', bonus: { 11: 3, 16: 0, 2: 0, 60: 1 }, armorTags: [16, 31, 41] },
    cannon_galleon: { name: '炮舰', cls: 'ranged', sz: 1, hp: 120, atk: 50, meleeArmor: 0, pierceArmor: 5, rng: 520, reload: 10.0, spd: 42, dmgType: 'pierce', bonus: { 11: 200, 20: 25 }, armorTags: [16, 23, 31, 60] },
    elite_cannon_galleon: { name: '炮舰高级', cls: 'ranged', sz: 1, hp: 150, atk: 60, meleeArmor: 0, pierceArmor: 6, rng: 600, reload: 10.0, spd: 42, dmgType: 'pierce', bonus: { 11: 275, 20: 25 }, armorTags: [16, 23, 31, 60] },
    caravel: { name: '卡拉维尔帆船', cls: 'ranged', sz: 1, hp: 130, atk: 4, meleeArmor: 0, pierceArmor: 5, rng: 240, reload: 3.0, spd: 54, dmgType: 'pierce', bonus: { 11: 11, 16: 0, 17: 4, 60: 4 }, armorTags: [16, 19, 31, 60] },
    demo_ship: { name: '爆破舰', cls: 'melee', sz: 1, hp: 50, atk: 95, meleeArmor: 1, pierceArmor: 0, rng: 0, reload: 2.0, spd: 61, dmgType: 'melee', bonus: { 11: 220 }, armorTags: [16, 31] },
    heavy_demo_ship: { name: '重型爆破舰', cls: 'melee', sz: 1, hp: 70, atk: 120, meleeArmor: 2, pierceArmor: 0, rng: 0, reload: 2.0, spd: 61, dmgType: 'melee', bonus: { 11: 280 }, armorTags: [16, 31] },
    longboat: { name: '维京长船', cls: 'ranged', sz: 1, hp: 125, atk: 5, meleeArmor: 0, pierceArmor: 3, rng: 240, reload: 3.0, spd: 58, dmgType: 'pierce', bonus: { 11: 0, 16: 0, 17: 2, 60: 1 }, armorTags: [16, 19, 31, 60] },
    catapult_galleon: { name: '投石盖伦船', cls: 'ranged', sz: 1, hp: 140, atk: 30, meleeArmor: 0, pierceArmor: 6, rng: 480, reload: 6.0, spd: 40, dmgType: 'pierce', bonus: { 11: 130, 20: 10 }, armorTags: [16, 31, 60] },
    demo_raft: { name: '爆破木筏', cls: 'melee', sz: 1, hp: 40, atk: 75, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2.0, spd: 57, dmgType: 'melee', bonus: { 11: 180 }, armorTags: [16, 31] },
    lou_chuan: { name: '中国楼船', cls: 'ranged', sz: 1, hp: 175, atk: 25, meleeArmor: 0, pierceArmor: 9, rng: 520, reload: 5.5, spd: 44, dmgType: 'pierce', bonus: { 11: 230, 20: 10 }, armorTags: [16, 31, 60] },
    hero_themistocles: { name: '英雄 地米斯托克利 雅典', cls: 'melee', sz: 1, hp: 425, atk: 18, meleeArmor: 6, pierceArmor: 8, rng: 0, reload: 4.0, spd: 53, dmgType: 'melee', bonus: { 11: 8, 16: 11, 17: 4 }, armorTags: [16, 31] },
    hero_aeginetan: { name: '英雄 波利克里托斯 希腊', cls: 'ranged', sz: 1, hp: 500, atk: 90, meleeArmor: 2, pierceArmor: 6, rng: 360, reload: 7.0, spd: 48, dmgType: 'pierce', bonus: { 11: 0, 16: 0, 17: 0 }, armorTags: [16, 31, 60] },
    // ── 2026-10-14 补 6 个 DE 官方战斗兵种（属性照 DE dat：displayed_attack/armour/max_range/reload_time/speed）──
    maceman: { name: '古典钉锤兵', cls: 'melee', sz: 1, hp: 45, atk: 6, meleeArmor: 0, pierceArmor: 1, rng: 0, reload: 2.0, spd: 38, dmgType: 'melee', bonus: { 29: 3, 21: 2 }, armorTags: [1, 31] },
    mounted_crossbowman: { name: '骑马弩兵', cls: 'cav', sz: 1, kite: 70, hp: 45, atk: 7, meleeArmor: 2, pierceArmor: 0, rng: 160, reload: 2.5, spd: 50, dmgType: 'pierce', bonus: { 27: 1 }, armorTags: [28, 15, 8, 31] },
    mounted_crossbowman_heavy: { name: '骑马弩兵高级', cls: 'cav', sz: 1, kite: 70, hp: 55, atk: 8, meleeArmor: 2, pierceArmor: 0, rng: 160, reload: 2.5, spd: 50, dmgType: 'pierce', bonus: { 27: 1 }, armorTags: [28, 15, 8, 31] },
    polemarch: { name: '军事执政官', cls: 'melee', sz: 1, hp: 40, atk: 4, meleeArmor: 0, pierceArmor: 1, rng: 20, reload: 2.0, spd: 42, dmgType: 'melee', bonus: {}, armorTags: [19, 1, 31] },

    // ── 2026-10-16 补 9 个未收录兵种的战术属性（同样取自 DE dat）──
    bandit: { name: '强盗特殊', cls: 'melee', sz: 1, hp: 75, atk: 10, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 1, spd: 38, dmgType: 'melee', armorTags: [31, 36] },
    heavy_crossbowman: { name: '欧洲重装弩手特殊', cls: 'ranged', sz: 1, hp: 50, atk: 10, meleeArmor: 1, pierceArmor: 4, rng: 240, reload: 4.2, spd: 36, dmgType: 'pierce', bonus: { 27: 6 }, armorTags: [15, 31] },
    heavy_swordsman: { name: '欧洲古典剑士特殊', cls: 'melee', sz: 1, hp: 75, atk: 7, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 38, dmgType: 'melee', armorTags: [1, 31] },
    imperial_legionary: { name: '罗马帝国军团兵特殊', cls: 'melee', sz: 1, hp: 75, atk: 12, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 36, dmgType: 'melee', bonus: { 21: 2, 29: 2 }, armorTags: [1, 31] },
    khan: { name: '蒙古可汗特殊', cls: 'cav', sz: 1, kite: 70, hp: 160, atk: 12, meleeArmor: 2, pierceArmor: 2, rng: 160, reload: 2.1, spd: 58, dmgType: 'pierce', bonus: { 20: 5, 27: 1, 39: -3 }, armorTags: [8, 15, 19, 28, 31] },
    mounted_samurai: { name: '倭寇骑士特殊', cls: 'cav', sz: 1, hp: 130, atk: 14, meleeArmor: 3, pierceArmor: 5, rng: 0, reload: 1.75, spd: 54, dmgType: 'melee', bonus: { 19: 12, 39: -3 }, armorTags: [8, 19, 31] },
    lysander_raider: { name: '斯巴达吕山德掠夺者特殊', cls: 'melee', sz: 1, hp: 70, atk: 10, meleeArmor: 3, pierceArmor: 1, rng: 12, reload: 2, spd: 36, dmgType: 'melee', bonus: { 21: 4 }, armorTags: [1, 19, 31] },
    outlaw: { name: '亡命之徒特殊', cls: 'ranged', sz: 1, hp: 15, atk: 4, meleeArmor: 0, pierceArmor: 0, rng: 160, reload: 1.8, spd: 29, dmgType: 'pierce', armorTags: [31] },
    // ── 2026-10-19 主人令「全部解析……不能缺少任何单位」：补入的 DE 单位（tools/de-add-missing-units.mjs 生成）──
    missionary: { name: '传教士', cls: 'ranged', sz: 1, hp: 30, atk: 14, meleeArmor: 0, pierceArmor: 0, rng: 220, reload: 2.0, spd: 44, dmgType: 'pierce', armorTags: [25, 8, 19, 31] },   // [2026-10-19 补入] DE 本体数值（dat#775 MONKY） 🔴 [2026-10-19 主人令「所有传教士，祭祀，僧侣，异教徒都是法术」「法术属于远程中的一类」] 法术：攻击照法术英雄口径（DE 原值 atk0）
    fishing_ship: { name: '渔船', cls: 'melee', sz: 1, hp: 50, atk: 0, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2, spd: 50, dmgType: 'melee', armorTags: [34, 31, 16] },   // [2026-10-19 补入] DE 本体数值（dat#13 FSHSP）
    monk: { name: '僧侣', cls: 'ranged', sz: 1, hp: 30, atk: 14, meleeArmor: 0, pierceArmor: 0, rng: 220, reload: 2.0, spd: 28, dmgType: 'pierce', armorTags: [25, 31] },   // [2026-10-19 补入] DE 本体数值（dat#125 MONKX） 🔴 [2026-10-19 主人令「所有传教士，祭祀，僧侣，异教徒都是法术」「法术属于远程中的一类」] 法术：攻击照法术英雄口径（DE 原值 atk0）
    priestess: { name: '女祭司', cls: 'ranged', sz: 1, hp: 30, atk: 14, meleeArmor: 0, pierceArmor: 0, rng: 220, reload: 2.0, spd: 28, dmgType: 'pierce', armorTags: [25, 31] },   // [2026-10-19 补入] DE 本体数值（dat#125 MONKX） 🔴 [2026-10-19 主人令「所有传教士，祭祀，僧侣，异教徒都是法术」「法术属于远程中的一类」] 法术：攻击照法术英雄口径（DE 原值 atk0）
    trade_cart: { name: '贸易车', cls: 'melee', sz: 1, hp: 70, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 50, dmgType: 'melee', armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#204 TCARTF）
    trebuchet_packed: { name: '巨型投石机（打包）', cls: 'ranged', sz: 1, hp: 150, atk: 200, meleeArmor: 2, pierceArmor: 8, rng: 640, reload: 10, spd: 32, dmgType: 'pierce', bonus: { 11: 250 }, armorTags: [20, 31] },   // [2026-10-19 补入] DE 本体数值（dat#331 PTREB）
    villager: { name: '村民', cls: 'melee', sz: 1, hp: 25, atk: 3, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 32, dmgType: 'melee', bonus: { 11: 3, 13: 6 }, armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#1810 SVMBAS）
    hero_aethelfrith: { name: '英雄 艾特尔弗里思 撒克逊', cls: 'melee', sz: 1, hp: 140, atk: 8, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 41, dmgType: 'melee', bonus: { 11: 2 }, armorTags: [1, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#169 HAETH）
    archbishop: { name: '大主教', cls: 'melee', sz: 1, hp: 220, atk: 14, meleeArmor: 2, pierceArmor: 3, rng: 220, reload: 2, spd: 28, dmgType: 'pierce', armorTags: [31, 36] },   // [2026-10-19 补入] DE 原值 hp70 atk0；🔴 [2026-10-18 主人定] 非攻击性英雄统一设为简单魔法形态，威力与其他英雄对齐
    archer_of_the_eyes: { name: '神眼步弓手', cls: 'ranged', sz: 1, hp: 55, atk: 7, meleeArmor: 0, pierceArmor: 0, rng: 200, reload: 2, spd: 40, dmgType: 'pierce', bonus: { 17: 2 }, armorTags: [15, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#686 HAOE）
    bad_neighbor: { name: '坏邻居', cls: 'ranged', sz: 1, hp: 300, atk: 200, meleeArmor: 2, pierceArmor: 8, rng: 800, reload: 10, spd: 0, dmgType: 'pierce', bonus: { 11: 250 }, armorTags: [31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#682 HBNB）
    hero_belisarius: { name: '英雄 贝利撒留 拜占庭', cls: 'cav', sz: 1, hp: 210, atk: 9, meleeArmor: 2, pierceArmor: 1, rng: 0, reload: 2, spd: 54, dmgType: 'melee', bonus: { 1: 6 }, armorTags: [8, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#167 HBELIS）
    hero_charlemagne: { name: '英雄 查理曼 法兰克', cls: 'ranged', sz: 1, hp: 200, atk: 7, meleeArmor: 0, pierceArmor: 0, rng: 120, reload: 2, spd: 36, dmgType: 'melee', bonus: { 11: 2 }, armorTags: [1, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#165 HCHARL）
    hero_charlesmartel: { name: '英雄 查理马特 法兰克', cls: 'ranged', sz: 1, hp: 180, atk: 13, meleeArmor: 1, pierceArmor: 0, rng: 240, reload: 1, spd: 36, dmgType: 'melee', bonus: { 11: 3 }, armorTags: [1, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#424 HCMAR）
    hero_constablerichemont: { name: '英雄 康斯塔伯理察蒙 法兰克', cls: 'cav', sz: 1, hp: 250, atk: 15, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 58, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#646 HRICH）
    hero_dukedalencon: { name: '英雄 阿朗松公爵 法兰克', cls: 'cav', sz: 1, hp: 150, atk: 16, meleeArmor: 2, pierceArmor: 3, rng: 0, reload: 2, spd: 58, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#638 HALEN）
    hero_elcid: { name: '英雄 熙德（步战） 西班牙', cls: 'melee', sz: 1, hp: 330, atk: 13, meleeArmor: 2, pierceArmor: 1, rng: 0, reload: 2, spd: 36, dmgType: 'melee', bonus: { 11: 3 }, armorTags: [1, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#198 HELCID）
    emperor_in_a_barrel: { name: '装在桶里的皇帝', cls: 'melee', sz: 1, hp: 100, atk: 0, meleeArmor: 2, pierceArmor: 3, rng: 0, reload: 2, spd: 40, dmgType: 'melee', armorTags: [31, 36] },   // [2026-10-19 补入] DE 原值 hp100 atk0（非战斗单位）；借用西欧贸易车兵模
    hero_erikthered: { name: '英雄 红胡子艾里克 维京', cls: 'melee', sz: 1, hp: 440, atk: 9, meleeArmor: 0, pierceArmor: 1, rng: 0, reload: 2, spd: 36, dmgType: 'melee', bonus: { 11: 2 }, armorTags: [1, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#171 HERIK）
    hero_gawain: { name: '英雄 高文爵士 不列颠', cls: 'cav', sz: 1, hp: 180, atk: 12, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 52, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#175 HGAWA）
    hero_genghiskhan: { name: '英雄 成吉思汗 漠北蒙古', cls: 'cav', sz: 1, hp: 300, atk: 25, meleeArmor: 2, pierceArmor: 2, rng: 200, reload: 2, spd: 58, dmgType: 'pierce', bonus: { 20: 3 }, armorTags: [15, 8, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#731 HKHAN）
    gods_own_sling: { name: '神之弓', cls: 'ranged', sz: 1, hp: 300, atk: 200, meleeArmor: 2, pierceArmor: 8, rng: 800, reload: 10, spd: 0, dmgType: 'pierce', bonus: { 11: 250 }, armorTags: [31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#683 HGOS）
    hero_guyjosselyne: { name: '英雄 盖佐斯尔立 法兰克', cls: 'cav', sz: 1, hp: 190, atk: 14, meleeArmor: 3, pierceArmor: 3, rng: 0, reload: 2, spd: 58, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#648 HJOSS）
    hero_hrolftheganger: { name: '英雄 首领罗夫 维京', cls: 'melee', sz: 1, hp: 140, atk: 20, meleeArmor: 4, pierceArmor: 4, rng: 0, reload: 1, spd: 28, dmgType: 'melee', bonus: { 11: 3 }, armorTags: [-1, 1, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#428 HHRTG）
    hunting_wolf: { name: '猎狼', cls: 'melee', sz: 1, hp: 100, atk: 8, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 40, dmgType: 'melee', armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#700 HWOLF）
    hero_jeanbureau: { name: '英雄 让 彼罗 法兰克', cls: 'ranged', sz: 1, aoe: true, hp: 60, atk: 40, meleeArmor: 0, pierceArmor: 2, rng: 440, reload: 6, spd: 30, dmgType: 'melee', bonus: { 11: 80, 13: 25, 16: 40, 30: 1 }, armorTags: [31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#650 HBURE）
    hero_jeandelorrain: { name: '英雄 让 德 洛兰 法兰克', cls: 'ranged', sz: 1, aoe: true, hp: 75, atk: 100, meleeArmor: 5, pierceArmor: 10, rng: 560, reload: 6, spd: 30, dmgType: 'melee', bonus: { 11: 100, 13: 100, 16: 100, 30: 1 }, armorTags: [31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#644 HLORR）
    hero_kingarthur: { name: '英雄 亚瑟王 不列颠', cls: 'melee', sz: 1, hp: 270, atk: 13, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 36, dmgType: 'melee', bonus: { 11: 3 }, armorTags: [1, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#173 HKARTH）
    hero_kitabatake: { name: '英雄 北畠显家 日本', cls: 'melee', sz: 1, hp: 350, atk: 8, meleeArmor: 1, pierceArmor: 0, rng: 0, reload: 2, spd: 36, dmgType: 'melee', bonus: { 11: 2, 19: 5 }, armorTags: [1, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#195 HKITA）
    hero_lahire: { name: '英雄 拉海尔 法兰克', cls: 'melee', sz: 1, hp: 200, atk: 18, meleeArmor: 2, pierceArmor: 1, rng: 0, reload: 2, spd: 36, dmgType: 'melee', bonus: { 11: 3 }, armorTags: [31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#640 HHIRE）
    hero_lancelot: { name: '英雄 兰斯洛特 不列颠', cls: 'cav', sz: 1, hp: 240, atk: 14, meleeArmor: 2, pierceArmor: 3, rng: 0, reload: 2, spd: 52, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#174 HLANCE）
    hero_lorddegraville: { name: '英雄 格拉维尔领主 法兰克', cls: 'ranged', sz: 1, hp: 60, atk: 6, meleeArmor: 0, pierceArmor: 0, rng: 200, reload: 3, spd: 40, dmgType: 'pierce', bonus: { 17: 1 }, armorTags: [15, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#642 HGRAV）
    master_of_the_templar: { name: '圣殿骑士团', cls: 'cav', sz: 1, hp: 250, atk: 15, meleeArmor: 2, pierceArmor: 3, rng: 0, reload: 2, spd: 53, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#680 HMOT）
    hero_minamoto: { name: '英雄 源赖朝 日本', cls: 'melee', sz: 1, hp: 200, atk: 8, meleeArmor: 1, pierceArmor: 0, rng: 0, reload: 2, spd: 36, dmgType: 'melee', bonus: { 11: 2, 19: 5 }, armorTags: [1, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#196 HMINA）
    hero_mordred: { name: '英雄 莫特列德 不列颠', cls: 'cav', sz: 1, hp: 240, atk: 14, meleeArmor: 4, pierceArmor: 5, rng: 0, reload: 2, spd: 52, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#176 HMORD）
    ornlu_the_wolf: { name: '灰狼欧鲁', cls: 'melee', sz: 1, hp: 400, atk: 20, meleeArmor: 0, pierceArmor: 2, rng: 0, reload: 2, spd: 30, dmgType: 'melee', armorTags: [31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#707 HORNL）
    hero_reynalddechatillon: { name: '英雄 沙蒂永的雷纳德 法兰克', cls: 'cav', sz: 1, hp: 250, atk: 16, meleeArmor: 2, pierceArmor: 3, rng: 0, reload: 2, spd: 53, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#678 HREY）
    hero_richardthelionheart: { name: '英雄 狮心王理查 不列颠', cls: 'cav', sz: 1, hp: 220, atk: 14, meleeArmor: 2, pierceArmor: 3, rng: 0, reload: 2, spd: 52, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#160 HRLION）
    hero_robinhood: { name: '英雄 罗宾汉 不列颠', cls: 'ranged', sz: 1, hp: 110, atk: 11, meleeArmor: 0, pierceArmor: 1, rng: 200, reload: 2, spd: 38, dmgType: 'pierce', armorTags: [15, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#200 HROBN）
    hero_roland: { name: '英雄 罗兰 法兰克', cls: 'cav', sz: 1, hp: 150, atk: 10, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 52, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#166 HROLAN）
    saboteur: { name: '破坏者', cls: 'melee', sz: 1, hp: 45, atk: 100, meleeArmor: 1, pierceArmor: 3, rng: 0, reload: 2, spd: 54, dmgType: 'melee', bonus: { 11: 500, 13: 500 }, armorTags: [16, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#706 HDSQD）
    hero_sheriffofnottingham: { name: '英雄 诺丁安的郡长 不列颠', cls: 'melee', sz: 1, hp: 90, atk: 9, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 36, dmgType: 'melee', bonus: { 11: 2 }, armorTags: [1, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#164 HSHERN）
    hero_siegfried: { name: '英雄 齐格菲 条顿', cls: 'melee', sz: 1, hp: 240, atk: 13, meleeArmor: 1, pierceArmor: 0, rng: 0, reload: 2, spd: 36, dmgType: 'melee', bonus: { 11: 3 }, armorTags: [1, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#170 HSIEG）
    hero_sieurbertrand: { name: '英雄 伯特兰爵士 法兰克', cls: 'cav', sz: 1, hp: 120, atk: 12, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 58, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#636 HBERT）
    hero_sieurdemetz: { name: '英雄 德 梅斯爵士 法兰克', cls: 'cav', sz: 1, hp: 120, atk: 15, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 58, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#634 HMETZ）
    hero_sirjohnfastolf: { name: '英雄 约翰法斯托夫爵士 不列颠', cls: 'cav', sz: 1, hp: 200, atk: 17, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 58, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#652 HFALS）
    hero_tamerlane: { name: '英雄 帖木儿 鞑靼', cls: 'cav', sz: 1, hp: 350, atk: 6, meleeArmor: 1, pierceArmor: 1, rng: 160, reload: 2, spd: 56, dmgType: 'pierce', bonus: { 20: 3 }, armorTags: [15, 8, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#172 HTAME）
    hero_theblackprince: { name: '英雄 黑太子 不列颠', cls: 'cav', sz: 1, hp: 370, atk: 12, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 52, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#161 HBLACK）
    hero_theodoricthegoth: { name: '英雄 狄奥多里克 哥特', cls: 'melee', sz: 1, hp: 450, atk: 10, meleeArmor: 2, pierceArmor: 4, rng: 0, reload: 2, spd: 36, dmgType: 'melee', bonus: { 11: 2, 15: 3 }, armorTags: [1, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#168 HTHEOD）
    hero_admiralyisunshin: { name: '英雄 李舜臣将军 高丽', cls: 'ranged', sz: 1, hp: 600, atk: 10, meleeArmor: 6, pierceArmor: 6, rng: 400, reload: 1, spd: 48, dmgType: 'pierce', bonus: { 11: 7, 16: 7, 20: 3, 22: 6, 26: 7, 37: 3 }, armorTags: [16, 31, 36, 60] },   // [2026-10-19 补入] DE 本体数值（dat#844 HYI）
    hero_alexandernevski: { name: '英雄 亚历山大 涅夫斯基 斯拉夫', cls: 'cav', sz: 1, hp: 230, atk: 12, meleeArmor: 8, pierceArmor: 6, rng: 0, reload: 2, spd: 52, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#197 HWILL）
    hero_bledathehun: { name: '英雄 布莱达 匈人', cls: 'cav', sz: 1, hp: 210, atk: 13, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 48, dmgType: 'melee', bonus: { 11: 3 }, armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#779 HBLEDA）
    hero_elcidcampeador: { name: '英雄 熙德（骑马） 西班牙', cls: 'cav', sz: 1, hp: 430, atk: 15, meleeArmor: 2, pierceArmor: 3, rng: 0, reload: 2, spd: 53, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#824 HELCIDC）
    hero_henryv: { name: '英雄 亨利五世 不列颠', cls: 'cav', sz: 1, hp: 240, atk: 16, meleeArmor: 5, pierceArmor: 4, rng: 0, reload: 2, spd: 52, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#847 HENRY）
    hero_kingalfonso: { name: '英雄 阿方索国王 西班牙', cls: 'melee', sz: 1, hp: 250, atk: 14, meleeArmor: 2, pierceArmor: 3, rng: 220, reload: 2, spd: 53, dmgType: 'pierce', armorTags: [31, 36] },   // [2026-10-19 补入] DE 原值 hp75 atk0；🔴 [2026-10-18 主人定] 非攻击性英雄统一设为简单魔法形态，威力与其他英雄对齐
    hero_kingsancho: { name: '英雄 桑丘国王 西班牙', cls: 'melee', sz: 1, hp: 250, atk: 14, meleeArmor: 2, pierceArmor: 3, rng: 220, reload: 2, spd: 53, dmgType: 'pierce', armorTags: [31, 36] },   // [2026-10-19 补入] DE 原值 hp75 atk0；🔴 [2026-10-18 主人定] 非攻击性英雄统一设为简单魔法形态，威力与其他英雄对齐
    hero_nobunaga: { name: '英雄 织田信长 日本', cls: 'melee', sz: 1, hp: 190, atk: 8, meleeArmor: 1, pierceArmor: 0, rng: 0, reload: 0.5, spd: 36, dmgType: 'melee', bonus: { 11: 2, 19: 5 }, armorTags: [1, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#845 HNOB）
    hero_popeleoi: { name: '英雄 教皇利奥一世 罗马', cls: 'melee', sz: 1, hp: 220, atk: 14, meleeArmor: 2, pierceArmor: 3, rng: 220, reload: 2, spd: 28, dmgType: 'pierce', armorTags: [31, 36] },   // [2026-10-19 补入] DE 原值 hp60 atk0；🔴 [2026-10-18 主人定] 非攻击性英雄统一设为简单魔法形态，威力与其他英雄对齐
    scythian_scout: { name: '斯基泰斥候', cls: 'cav', sz: 1, hp: 90, atk: 10, meleeArmor: 2, pierceArmor: 8, rng: 0, reload: 2, spd: 60, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#852 HSCOUT）
    scythian_wild_woman: { name: '斯基泰野女人', cls: 'melee', sz: 1, hp: 100, atk: 4, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2, spd: 36, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#783 HWITCH）
    hero_williamtheconqueror: { name: '英雄 征服者威廉 法兰克', cls: 'cav', sz: 1, hp: 250, atk: 15, meleeArmor: 4, pierceArmor: 4, rng: 0, reload: 2, spd: 53, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#849 HWIL）
    hero_cuauhtemoc: { name: '英雄 瓜特穆斯 阿兹特克', cls: 'melee', sz: 1, hp: 100, atk: 18, meleeArmor: 2, pierceArmor: 6, rng: 0, reload: 2, spd: 52, dmgType: 'melee', bonus: { 8: 4, 16: 2, 20: 5, 25: 10, 30: 3 }, armorTags: [29, 1, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#307 HCUAUT）
    hero_franciscodeorellana: { name: '英雄 弗朗西斯科 德 奥雷利亚纳 西班牙', cls: 'cav', sz: 1, hp: 170, atk: 22, meleeArmor: 2, pierceArmor: 2, rng: 280, reload: 2.9, spd: 56, dmgType: 'pierce', bonus: { 11: 2, 17: 6 }, armorTags: [15, 8, 19, 23, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#425 HFORE）
    hero_frederickbarbarossa: { name: '英雄 腓特烈 巴巴罗萨 条顿', cls: 'melee', sz: 1, hp: 170, atk: 19, meleeArmor: 10, pierceArmor: 2, rng: 0, reload: 2, spd: 30, dmgType: 'melee', bonus: { 21: 4, 29: 4 }, armorTags: [1, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#429 HBARBA）
    hero_gonzalopizarro: { name: '英雄 贡萨洛 皮萨罗 西班牙', cls: 'cav', sz: 1, hp: 150, atk: 20, meleeArmor: 2, pierceArmor: 3, rng: 240, reload: 2.9, spd: 56, dmgType: 'pierce', bonus: { 11: 2, 17: 6 }, armorTags: [15, 8, 19, 23, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#427 HGPIZ）
    norse_chieftain: { name: '北欧酋长', cls: 'cav', sz: 1, hp: 140, atk: 18, meleeArmor: 1, pierceArmor: 1, rng: 160, reload: 2.1, spd: 52, dmgType: 'melee', bonus: { 11: 5, 13: 6, 22: 5, 26: 5 }, armorTags: [8, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#931 JARL）
    hero_khosrau: { name: '英雄 霍斯劳 波斯', cls: 'cav', sz: 1, hp: 370, atk: 14, meleeArmor: 0, pierceArmor: 4, rng: 160, reload: 2.5, spd: 36, dmgType: 'pierce', bonus: { 13: 4, 21: 4 }, armorTags: [15, 8, 19, 5, 28, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#930 HKOSHRAU）
    hero_prithvi: { name: '英雄 普里特维拉杰（步战） 瞿折罗', cls: 'ranged', sz: 1, hp: 90, atk: 7, meleeArmor: 1, pierceArmor: 0, rng: 160, reload: 2, spd: 38, dmgType: 'pierce', bonus: { 27: 3 }, armorTags: [15, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#926 HPRIT）
    queen: { name: '皇后', cls: 'melee', sz: 1, hp: 250, atk: 14, meleeArmor: 2, pierceArmor: 3, rng: 220, reload: 2, spd: 48, dmgType: 'pierce', armorTags: [31, 36] },   // [2026-10-19 补入] DE 原值 hp75 atk0；🔴 [2026-10-18 主人定] 非攻击性英雄统一设为简单魔法形态，威力与其他英雄对齐
    hero_saladin: { name: '英雄 萨拉丁 萨拉森', cls: 'cav', sz: 1, hp: 150, atk: 12, meleeArmor: 1, pierceArmor: 0, rng: 120, reload: 2, spd: 56, dmgType: 'melee', bonus: { 8: 12 }, armorTags: [15, 35, 30, 19, 31, 36, 39] },   // [2026-10-19 补入] DE 本体数值（dat#929 HSALAD）
    hero_sanyogita: { name: '英雄 姗悦姬妲 瞿折罗', cls: 'melee', sz: 1, hp: 250, atk: 14, meleeArmor: 2, pierceArmor: 3, rng: 220, reload: 2, spd: 48, dmgType: 'pierce', armorTags: [31, 36] },   // [2026-10-19 补入] DE 原值 hp75 atk0；🔴 [2026-10-18 主人定] 非攻击性英雄统一设为简单魔法形态，威力与其他英雄对齐
    hero_abrahaelephant: { name: '英雄 阿布拉哈战象 埃塞俄比亚', cls: 'cav', sz: 1, aoe: true, hp: 750, atk: 25, meleeArmor: 1, pierceArmor: 3, rng: 0, reload: 2, spd: 28, dmgType: 'melee', bonus: { 11: 15, 13: 15 }, armorTags: [5, 8, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1071 HABRAHA）
    hero_babur: { name: '英雄 巴布尔 印度斯坦', cls: 'cav', sz: 1, hp: 300, atk: 15, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 58, dmgType: 'melee', bonus: { 8: 18, 16: 9, 30: 9, 35: 7 }, armorTags: [30, 31, 36, 39] },   // [2026-10-19 补入] DE 本体数值（dat#1070 HBABUR）
    hero_guglielmoembriaco: { name: '英雄 古列尔莫 安布里科 意大利', cls: 'ranged', sz: 1, hp: 170, atk: 16, meleeArmor: 1, pierceArmor: 1, rng: 160, reload: 2, spd: 38, dmgType: 'pierce', bonus: { 5: 10, 8: 10, 16: 7, 21: 2, 30: 7 }, armorTags: [15, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1072 HGUGLIE）
    hero_henryii: { name: '英雄 亨利二世 不列颠', cls: 'melee', sz: 1, hp: 120, atk: 16, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 40, dmgType: 'melee', bonus: { 21: 4, 29: 8 }, armorTags: [1, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1040 HHENRYII）
    hero_huaynacapac: { name: '英雄 瓦伊纳 卡帕克 印加', cls: 'ranged', sz: 1, hp: 190, atk: 10, meleeArmor: 0, pierceArmor: 0, rng: 200, reload: 2, spd: 38, dmgType: 'pierce', bonus: { 1: 10, 17: 1, 27: 1 }, armorTags: [15, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1075 HHUAYNA）
    hero_itzcoatl: { name: '英雄 伊兹科阿图 阿兹特克', cls: 'melee', sz: 1, hp: 300, atk: 18, meleeArmor: 2, pierceArmor: 1, rng: 0, reload: 2, spd: 40, dmgType: 'melee', bonus: { 1: 15, 21: 2, 29: 2 }, armorTags: [1, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1067 HITZCOATL）
    hero_littlejohn: { name: '英雄 小约翰 不列颠', cls: 'melee', sz: 1, hp: 120, atk: 7, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 3, spd: 40, dmgType: 'melee', bonus: { 5: 15, 8: 15, 16: 9, 21: 1, 29: 1, 30: 12 }, armorTags: [27, 1, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1077 HLJOHN）
    hero_miklostoldi: { name: '英雄 米克罗斯 陶笛 马扎尔', cls: 'cav', sz: 1, hp: 285, atk: 14, meleeArmor: 2, pierceArmor: 4, rng: 0, reload: 1.8, spd: 60, dmgType: 'melee', bonus: { 17: 2, 20: 8 }, armorTags: [8, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1076 HMIKLOS）
    hero_musaibnnusayr: { name: '英雄 穆萨 伊本 奴萨尔 萨拉森', cls: 'cav', sz: 1, hp: 230, atk: 18, meleeArmor: 1, pierceArmor: 1, rng: 160, reload: 2, spd: 56, dmgType: 'pierce', bonus: { 1: 1, 17: 1, 28: 5 }, armorTags: [19, 28, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1034 HMUSA）
    hero_mustafapasha: { name: '英雄 穆斯塔法帕夏 奥斯曼', cls: 'ranged', sz: 1, hp: 180, atk: 25, meleeArmor: 2, pierceArmor: 0, rng: 320, reload: 3.45, spd: 38, dmgType: 'pierce', bonus: { 17: 3 }, armorTags: [15, 19, 23, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1068 HPASHA）
    hero_pacalii: { name: '英雄 帕柯二世 玛雅', cls: 'ranged', sz: 1, hp: 190, atk: 8, meleeArmor: 0, pierceArmor: 2, rng: 200, reload: 1.9, spd: 48, dmgType: 'pierce', bonus: { 1: 2, 27: 2 }, armorTags: [15, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1069 HPACAL）
    hero_princessyodit: { name: '英雄 尤迪特（公主） 埃塞俄比亚', cls: 'melee', sz: 1, hp: 250, atk: 14, meleeArmor: 2, pierceArmor: 3, rng: 220, reload: 2, spd: 48, dmgType: 'pierce', armorTags: [31, 36] },   // [2026-10-19 补入] DE 原值 hp75 atk0；🔴 [2026-10-18 主人定] 非攻击性英雄统一设为简单魔法形态，威力与其他英雄对齐
    hero_richarddeclare: { name: '英雄 理查 德 克莱尔伯爵 不列颠', cls: 'cav', sz: 1, hp: 200, atk: 10, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 60, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1037 HRDCLARE）
    hero_sudingfang: { name: '英雄 苏定方 中原', cls: 'ranged', sz: 1, hp: 200, atk: 14, meleeArmor: 0, pierceArmor: 0, rng: 200, reload: 3, spd: 38, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [15, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1073 HSUDING）
    hero_tristan: { name: '英雄 崔士坦爵士 不列颠', cls: 'cav', sz: 1, hp: 140, atk: 14, meleeArmor: 0, pierceArmor: 2, rng: 0, reload: 1.8, spd: 60, dmgType: 'melee', bonus: { 17: 2, 20: 8 }, armorTags: [8, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1038 HTRISTAN）
    hero_yekunoamlak: { name: '英雄 耶库诺 阿姆拉克 埃塞俄比亚', cls: 'melee', sz: 1, hp: 120, atk: 20, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2, spd: 56, dmgType: 'melee', bonus: { 21: 6, 29: 2 }, armorTags: [1, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1064 HSHOTEL）
    hero_zawiszatheblack: { name: '英雄 黑衣扎维沙 波兰', cls: 'cav', sz: 1, hp: 240, atk: 17, meleeArmor: 1, pierceArmor: 5, rng: 0, reload: 1.9, spd: 60, dmgType: 'melee', bonus: { 25: 12 }, armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1078 HZAWISZA）
    hero_buibi: { name: '英雄 裴备 越南', cls: 'melee', sz: 1, hp: 220, atk: 14, meleeArmor: 2, pierceArmor: 3, rng: 220, reload: 2, spd: 32, dmgType: 'pierce', armorTags: [31, 36] },   // [2026-10-19 补入] DE 原值 hp55 atk0；🔴 [2026-10-18 主人定] 非攻击性英雄统一设为简单魔法形态，威力与其他英雄对齐
    hero_jayaviravarman: { name: '英雄 阇耶毗罗跋摩 高棉', cls: 'melee', sz: 1, hp: 250, atk: 12, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 48, dmgType: 'melee', bonus: { 21: 1, 29: 2 }, armorTags: [1, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1164 HJAYA）
    hero_lelai: { name: '英雄 黎来 越南', cls: 'melee', sz: 1, hp: 350, atk: 22, meleeArmor: 2, pierceArmor: 4, rng: 0, reload: 2, spd: 40, dmgType: 'melee', armorTags: [31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1179 HLELAIDISGUISED）
    hero_letrien: { name: '英雄 李篆 越南', cls: 'melee', sz: 1, hp: 460, atk: 24, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 40, dmgType: 'melee', armorTags: [31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1181 HLETRIEN）
    hero_luunhanchu: { name: '英雄 刘仁澍 越南', cls: 'ranged', sz: 1, hp: 60, atk: 12, meleeArmor: 0, pierceArmor: 2, rng: 200, reload: 2, spd: 40, dmgType: 'pierce', bonus: { 17: 2 }, armorTags: [15, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1182 HLUUNHANCHU）
    hero_radenwijaya: { name: '英雄 拉登甲亮 马来', cls: 'cav', sz: 1, hp: 250, atk: 18, meleeArmor: 3, pierceArmor: 3, rng: 0, reload: 1.8, spd: 54, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1159 HRADEN）
    hero_suryavarmani: { name: '英雄 苏耶跋摩一世 高棉', cls: 'cav', sz: 1, aoe: true, hp: 400, atk: 16, meleeArmor: 1, pierceArmor: 3, rng: 0, reload: 2, spd: 30, dmgType: 'melee', bonus: { 11: 10, 13: 10 }, armorTags: [5, 8, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1162 HSURYA）
    hero_tabinshwehti: { name: '英雄 莽瑞体 缅甸', cls: 'cav', sz: 1, hp: 450, atk: 15, meleeArmor: 0, pierceArmor: 3, rng: 200, reload: 2.5, spd: 32, dmgType: 'pierce', bonus: { 13: 4, 21: 4 }, armorTags: [15, 8, 19, 5, 28, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1166 UELEA）
    hero_udayadityavarmani: { name: '英雄 乌达雅迭耶跋摩一世 高棉', cls: 'melee', sz: 1, hp: 250, atk: 14, meleeArmor: 2, pierceArmor: 3, rng: 220, reload: 2, spd: 53, dmgType: 'pierce', armorTags: [31, 36] },   // [2026-10-19 补入] DE 原值 hp75 atk0；🔴 [2026-10-18 主人定] 非攻击性英雄统一设为简单魔法形态，威力与其他英雄对齐
    hero_wangtong: { name: '英雄 王通 中原', cls: 'cav', sz: 1, hp: 350, atk: 18, meleeArmor: 2, pierceArmor: 3, rng: 0, reload: 2, spd: 48, dmgType: 'melee', bonus: { 11: 3 }, armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1185 HTRANTRI）
    hero_henrythelion: { name: '英雄 狮子亨利 撒克逊', cls: 'cav', sz: 1, hp: 200, atk: 12, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 58, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#418 HHLION）
    hero_leiferikson: { name: '英雄 莱夫 埃里克松 维京', cls: 'ranged', sz: 1, hp: 320, atk: 11, meleeArmor: 2, pierceArmor: 8, rng: 280, reload: 3, spd: 62, dmgType: 'pierce', bonus: { 11: 8, 16: 11, 17: 4 }, armorTags: [16, 36, 31, 60] },   // [2026-10-19 补入] DE 本体数值（dat#106 HLEIF）
    the_middlebrook: { name: '米德尔布鲁克', cls: 'ranged', sz: 1, hp: 350, atk: 40, meleeArmor: 2, pierceArmor: 8, rng: 560, reload: 5, spd: 62, dmgType: 'pierce', bonus: { 11: 100, 16: 11, 17: 4 }, armorTags: [16, 36, 31] },   // [2026-10-19 补入] DE 本体数值（dat#1631 HMBRK）
    hero_tokhtamyshkhan: { name: '英雄 脱脱迷失汗 鞑靼', cls: 'cav', sz: 1, hp: 230, atk: 19, meleeArmor: 7, pierceArmor: 3, rng: 0, reload: 1.9, spd: 56, dmgType: 'melee', armorTags: [8, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1262 EKESHIK）
    hero_topayupanqui: { name: '英雄 托巴 尤潘基 印加', cls: 'melee', sz: 1, hp: 250, atk: 14, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 40, dmgType: 'melee', bonus: { 1: 11, 21: 2, 29: 2 }, armorTags: [1, 36, 31] },   // [2026-10-19 补入] DE 本体数值（dat#703 HTOPA）
    hero_uruskhan: { name: '英雄 兀鲁思汗 鞑靼', cls: 'cav', sz: 1, hp: 200, atk: 10, meleeArmor: 3, pierceArmor: 3, rng: 160, reload: 2, spd: 56, dmgType: 'pierce', bonus: { 27: 1 }, armorTags: [28, 15, 8, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1276 HURUSK）
    hero_vascodagama: { name: '英雄 瓦斯科 达 伽马 葡萄牙', cls: 'ranged', sz: 1, hp: 350, atk: 18, meleeArmor: 0, pierceArmor: 8, rng: 280, reload: 3.45, spd: 60, dmgType: 'pierce', bonus: { 11: 9, 16: 4, 17: 4 }, armorTags: [16, 36, 31, 60] },   // [2026-10-19 补入] DE 本体数值（dat#203 HVASCO）
    hero_jacquelineofhainaut: { name: '英雄 埃诺的杰奎琳 勃艮第', cls: 'melee', sz: 1, hp: 250, atk: 14, meleeArmor: 2, pierceArmor: 3, rng: 220, reload: 2, spd: 36, dmgType: 'pierce', armorTags: [31, 36] },   // [2026-10-19 补入] DE 原值 hp100 atk0；🔴 [2026-10-18 主人定] 非攻击性英雄统一设为简单魔法形态，威力与其他英雄对齐
    warwolf_trebuchet: { name: '战狼号巨型投石机', cls: 'ranged', sz: 1, hp: 300, atk: 300, meleeArmor: 0, pierceArmor: 200, rng: 800, reload: 10, spd: 0, dmgType: 'pierce', bonus: { 11: 500 }, armorTags: [17, 20, 31] },   // [2026-10-19 补入] DE 本体数值（dat#1690 TREBU）
    hero_dmitryofmoscow: { name: '英雄 莫斯科的德米特里 斯拉夫', cls: 'cav', sz: 1, hp: 350, atk: 20, meleeArmor: 6, pierceArmor: 2, rng: 0, reload: 2, spd: 52, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1730 DMITRY）
    hero_emperorsigismund: { name: '英雄 西吉斯蒙德皇帝 条顿', cls: 'cav', sz: 1, hp: 200, atk: 18, meleeArmor: 4, pierceArmor: 2, rng: 0, reload: 2, spd: 53, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1729 SIGISMUND）
    hero_mikhailoftver: { name: '英雄 特维尔亲王米哈伊尔 斯拉夫', cls: 'cav', sz: 1, hp: 200, atk: 14, meleeArmor: 3, pierceArmor: 3, rng: 0, reload: 2, spd: 52, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1731 MIKHAIL）
    hero_youngjadwiga: { name: '英雄 雅德维加（青年） 波兰', cls: 'melee', sz: 1, hp: 80, atk: 3, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 40, dmgType: 'melee', armorTags: [31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1732 YOUNGJADWIGA）
    hero_amoghavarsha: { name: '英雄 阿目佉跋沙 达罗毗荼', cls: 'melee', sz: 1, hp: 250, atk: 22, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 40, dmgType: 'melee', bonus: { 8: 10, 30: 10 }, armorTags: [1, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1763 AMOGHAVARSHA）
    hero_ibrahimlodi: { name: '英雄 洛迪 印度斯坦', cls: 'cav', sz: 1, hp: 220, atk: 12, meleeArmor: 2, pierceArmor: 2, rng: 200, reload: 2.1, spd: 58, dmgType: 'pierce', armorTags: [28, 15, 8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1771 HKHAN）
    hero_mihirabhoja: { name: '英雄 迷企罗 波阇 瞿折罗', cls: 'cav', sz: 1, hp: 280, atk: 16, meleeArmor: 2, pierceArmor: 5, rng: 0, reload: 2, spd: 56, dmgType: 'melee', bonus: { 15: 10 }, armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1762 MIHIRA）
    hero_shaybanikhan: { name: '英雄 昔班尼汗 鞑靼', cls: 'cav', sz: 1, hp: 400, atk: 18, meleeArmor: 3, pierceArmor: 3, rng: 200, reload: 2, spd: 56, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [28, 15, 8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1772 HGKHAN）
    hero_youngbabur: { name: '英雄 巴布尔（青年） 印度斯坦', cls: 'cav', sz: 1, hp: 140, atk: 12, meleeArmor: 4, pierceArmor: 2, rng: 0, reload: 2, spd: 58, dmgType: 'melee', bonus: { 8: 18, 16: 9, 30: 9, 35: 7 }, armorTags: [30, 31, 36, 39] },   // [2026-10-19 补入] DE 本体数值（dat#1768 YOUNGBABUR）
    hero_ismail: { name: '英雄 伊斯玛仪一世（幼年） 波斯', cls: 'cav', sz: 1, hp: 120, atk: 8, meleeArmor: 1, pierceArmor: 3, rng: 0, reload: 2, spd: 60, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1819 ISMAIL）
    hero_ivane: { name: '英雄 伊万 格鲁吉亚', cls: 'cav', sz: 1, hp: 230, atk: 16, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 56, dmgType: 'melee', bonus: { 1: 12 }, armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1825 IVANE）
    hero_mleh: { name: '英雄 姆莱 亚美尼亚', cls: 'melee', sz: 1, hp: 165, atk: 12, meleeArmor: 1, pierceArmor: 0, rng: 0, reload: 2, spd: 36, dmgType: 'melee', bonus: { 21: 2 }, armorTags: [31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1828 MLEH）
    hero_selimthegrim: { name: '英雄 冷酷者塞利姆 奥斯曼', cls: 'cav', sz: 1, hp: 330, atk: 17, meleeArmor: 3, pierceArmor: 4, rng: 0, reload: 1.8, spd: 56, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1820 SELIM）
    hero_stephan: { name: '英雄 斯蒂芬 亚美尼亚', cls: 'melee', sz: 1, hp: 200, atk: 18, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 44, dmgType: 'melee', bonus: { 21: 3 }, armorTags: [1, 25, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1827 STEPHAN）
    hero_yury: { name: '英雄 尤里 斯拉夫', cls: 'cav', sz: 1, hp: 200, atk: 14, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 40, dmgType: 'melee', armorTags: [1, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1824 YURY）；[2026-10-29 主人令] 兵模为骑兵，cls 改为 cav
    hero_zakare: { name: '英雄 扎卡雷 格鲁吉亚', cls: 'melee', sz: 1, hp: 250, atk: 10, meleeArmor: 2, pierceArmor: 2, rng: 0, reload: 2, spd: 34, dmgType: 'melee', armorTags: [1, 25, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#1826 ZAKARE）
    hero_dongzhuo: { name: '英雄 董卓 河西', cls: 'cav', sz: 1, hp: 525, atk: 9, meleeArmor: 3, pierceArmor: 4, rng: 0, reload: 2, spd: 50, dmgType: 'melee', armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#2045 HDONGZHUO）
    emperor_in_a_litter: { name: '乘舆中的皇帝', cls: 'melee', sz: 1, hp: 75, atk: 0, meleeArmor: 2, pierceArmor: 3, rng: 0, reload: 2, spd: 32, dmgType: 'melee', armorTags: [] },   // [2026-10-19 补入] DE 原值 hp75 atk0（非战斗单位）；肩舆中的皇帝
    hero_liubiao: { name: '英雄 刘表 江南', cls: 'cav', sz: 1, hp: 180, atk: 8, meleeArmor: 1, pierceArmor: 1, rng: 160, reload: 6, spd: 54, dmgType: 'pierce', bonus: { 1: 5 }, armorTags: [8, 20, 31, 36, 37] },   // [2026-10-19 补入] DE 本体数值（dat#2049 HLIUBIAO）
    hero_whitetigeryan: { name: '英雄 严白虎 江南', cls: 'cav', sz: 1, hp: 310, atk: 17, meleeArmor: 3, pierceArmor: 3, rng: 0, reload: 2, spd: 60, dmgType: 'melee', bonus: { 15: 2 }, armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#2048 HWHITETIGERYAN）
    hero_yuji: { name: '英雄 于吉 江南', cls: 'melee', sz: 1, hp: 220, atk: 14, meleeArmor: 2, pierceArmor: 3, rng: 220, reload: 2, spd: 28, dmgType: 'pierce', armorTags: [31, 36] },   // [2026-10-19 补入] DE 原值 hp120 atk0；🔴 [2026-10-18 主人定] 非攻击性英雄统一设为简单魔法形态，威力与其他英雄对齐
    hero_yuanshao: { name: '英雄 袁绍 河朔', cls: 'cav', sz: 1, hp: 250, atk: 15, meleeArmor: 2, pierceArmor: 1, rng: 200, reload: 2, spd: 58, dmgType: 'pierce', bonus: { 27: 2 }, armorTags: [28, 15, 8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#2046 HYUANSHAO）
    hero_zhangjue: { name: '英雄 张角 中原', cls: 'melee', sz: 1, hp: 220, atk: 14, meleeArmor: 2, pierceArmor: 3, rng: 220, reload: 2, spd: 28, dmgType: 'pierce', armorTags: [31, 36] },   // [2026-10-19 补入] DE 原值 hp150 atk0；🔴 [2026-10-18 主人定] 非攻击性英雄统一设为简单魔法形态，威力与其他英雄对齐
    hero_zhaoyun: { name: '英雄 赵云 巴蜀', cls: 'cav', sz: 1, hp: 290, atk: 17, meleeArmor: 1, pierceArmor: 2, rng: 0, reload: 2, spd: 60, dmgType: 'melee', bonus: { 5: 21, 8: 14, 30: 11 }, armorTags: [8, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#2051 HZHAOYUN）
    hero_zhouyu: { name: '英雄 周瑜 江南', cls: 'ranged', sz: 1, hp: 160, atk: 12, meleeArmor: 1, pierceArmor: 0, rng: 280, reload: 2, spd: 38, dmgType: 'pierce', bonus: { 16: 5, 21: 5 }, armorTags: [15, 19, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#2044 HZHOUYU）
    hero_einarpaunchshaker: { name: '英雄 神射手埃纳尔 维京', cls: 'ranged', sz: 1, hp: 210, atk: 19, meleeArmor: 1, pierceArmor: 1, rng: 280, reload: 2, spd: 32, dmgType: 'pierce', bonus: { 25: 15, 27: 2 }, armorTags: [15, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#2727 HEINAR）
    hero_finnarnason: { name: '英雄 芬恩 阿纳森 维京', cls: 'melee', sz: 1, hp: 250, atk: 11, meleeArmor: 3, pierceArmor: 2, rng: 0, reload: 3, spd: 42, dmgType: 'melee', bonus: { 5: 25, 8: 22, 16: 16, 21: 2, 29: 2, 30: 18, 35: 7 }, armorTags: [1, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#2725 HFINN）
    hero_kalfarnason: { name: '英雄 卡尔夫 阿纳森 维京', cls: 'melee', sz: 1, hp: 200, atk: 17, meleeArmor: 2, pierceArmor: 1, rng: 0, reload: 2, spd: 42, dmgType: 'melee', bonus: { 21: 2, 29: 2, 36: 25 }, armorTags: [1, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#2726 HKALF）
    hero_cleon: { name: '英雄 克里昂 雅典', cls: 'melee', sz: 1, hp: 450, atk: 5, meleeArmor: 4, pierceArmor: 4, rng: 0, reload: 2, spd: 36, dmgType: 'melee', armorTags: [1, 19, 31] },   // [2026-10-19 补入] DE 本体数值（dat#2346 Cleon）
    hero_darius: { name: '英雄 大流士 阿契美尼德', cls: 'cav', sz: 1, hp: 400, atk: 16, meleeArmor: 2, pierceArmor: 1, rng: 0, reload: 1.8, spd: 54, dmgType: 'melee', bonus: { 1: 8 }, armorTags: [8, 19, 31] },   // [2026-10-19 补入] DE 本体数值（dat#2347 Darius）
    hero_leonidas: { name: '英雄 列奥尼达 斯巴达', cls: 'melee', sz: 1, hp: 400, atk: 20, meleeArmor: 5, pierceArmor: 5, rng: 0, reload: 2, spd: 32, dmgType: 'melee', bonus: { 21: 5 }, armorTags: [1, 19, 31] },   // [2026-10-19 补入] DE 本体数值（dat#2316 Leonidas）
    hero_miltiades: { name: '英雄 米太亚德 雅典', cls: 'melee', sz: 1, hp: 350, atk: 10, meleeArmor: 5, pierceArmor: 2, rng: 0, reload: 1.8, spd: 54, dmgType: 'melee', armorTags: [1, 31] },   // [2026-10-19 补入] DE 本体数值（dat#2314 Miltiades）
    hero_flagshipofnearchos: { name: '英雄 尼阿库斯旗舰 马其顿', cls: 'ranged', sz: 1, hp: 500, atk: 20, meleeArmor: 2, pierceArmor: 8, rng: 520, reload: 4, spd: 42, dmgType: 'pierce', bonus: { 11: 50 }, armorTags: [16, 31] },   // [2026-10-19 补入] DE 本体数值（dat#2442 Flagship of Nearchos moveable）
    hero_hephaistion: { name: '英雄 赫菲斯提昂 马其顿', cls: 'melee', sz: 1, hp: 150, atk: 10, meleeArmor: 2, pierceArmor: 6, rng: 0, reload: 2, spd: 40, dmgType: 'melee', bonus: { 21: 5 }, armorTags: [1, 36, 31] },   // [2026-10-19 补入] DE 本体数值（dat#2402 Hephaistion）
    hero_nearchos: { name: '英雄 尼阿库斯 马其顿', cls: 'melee', sz: 1, hp: 200, atk: 8, meleeArmor: 0, pierceArmor: 1, rng: 0, reload: 2, spd: 38, dmgType: 'melee', armorTags: [1, 31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#2404 Nearchos）
    // ── 2026-10-19 主人令「全部解析……不能缺少任何单位」：补入的 DE 单位（tools/de-add-missing-units.mjs 生成）──
    hero_haraldhardrada: { name: '英雄 哈拉尔 哈德拉达 维京', cls: 'ranged', sz: 1, hp: 150, atk: 13, meleeArmor: 3, pierceArmor: 3, rng: 200, reload: 1, spd: 53, dmgType: 'melee', armorTags: [31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#426 HHAHA）
    // ── 2026-10-19 主人令「全部解析……不能缺少任何单位」：补入的 DE 单位（tools/de-add-missing-units.mjs 生成）──
    alfred_the_alpaca: { name: '羊驼阿弗瑞德', cls: 'cav', sz: 1, hp: 120, atk: 120, meleeArmor: 20, pierceArmor: 20, rng: 0, reload: 2, spd: 40, dmgType: 'melee', bonus: { 13: 100, 21: 100 }, armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#934 ALFRED）
    alpaca: { name: '羊驼', cls: 'melee', sz: 1, hp: 35, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 40, dmgType: 'melee', armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#2614 ALPACA）
    bactrian_camel: { name: '双峰骆驼', cls: 'melee', sz: 1, hp: 50, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 48, dmgType: 'melee', armorTags: [8, 31] },   // [2026-10-19 补入] DE 本体数值（dat#1237 DROME）
    camel: { name: '骆驼', cls: 'melee', sz: 1, hp: 50, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 48, dmgType: 'melee', armorTags: [8, 31] },   // [2026-10-19 补入] DE 本体数值（dat#897 CAMEL）
    cart: { name: '推车', cls: 'melee', sz: 1, hp: 70, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 40, dmgType: 'melee', armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#1338 CARTF）
    cobra_car: { name: '眼镜蛇跑车', cls: 'ranged', sz: 1, hp: 500, atk: 10, meleeArmor: 10, pierceArmor: 10, rng: 400, reload: 0.25, spd: 180, dmgType: 'melee', bonus: { 11: 10 }, armorTags: [20, 31] },   // [2026-10-19 补入] DE 本体数值（dat#748 COBRA）
    dire_wolf: { name: '恶狼', cls: 'melee', sz: 1, hp: 50, atk: 4, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 28, dmgType: 'melee', armorTags: [14, 31] },   // [2026-10-19 补入] DE 本体数值（dat#89 DWOLF）
    donkey: { name: '毛驴', cls: 'melee', sz: 1, hp: 70, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 35, dmgType: 'melee', armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#846 TDONK）
    dummy_target: { name: '假人目标', cls: 'melee', sz: 1, hp: 200, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 0, dmgType: 'melee', armorTags: [] },   // [2026-10-19 补入] DE 本体数值（dat#1956 DUMMY）
    furious_the_monkey_boy: { name: '狂暴猴孩', cls: 'melee', sz: 1, hp: 9, atk: 99, meleeArmor: 99, pierceArmor: 99, rng: 0, reload: 0.9, spd: 40, dmgType: 'melee', bonus: { 21: 999 }, armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#860 mkyby）
    horse: { name: '马', cls: 'melee', sz: 1, hp: 50, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 48, dmgType: 'melee', armorTags: [8, 31] },   // [2026-10-19 补入] DE 本体数值（dat#814 HORSE）
    iron_boar: { name: '铁甲野猪', cls: 'melee', sz: 1, hp: 350, atk: 12, meleeArmor: 3, pierceArmor: 3, rng: 0, reload: 2, spd: 32, dmgType: 'melee', armorTags: [24, 31] },   // [2026-10-19 补入] DE 本体数值（dat#810 HEROBOAR）
    king: { name: '国王', cls: 'melee', sz: 1, hp: 75, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 53, dmgType: 'melee', armorTags: [31, 36] },   // [2026-10-19 补入] DE 本体数值（dat#434 KINGX）
    merchant: { name: '商人', cls: 'melee', sz: 1, hp: 75, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 40, dmgType: 'melee', armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#1572 MERCHANT）
    monkey: { name: '猴子', cls: 'melee', sz: 1, hp: 5, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 29, dmgType: 'melee', armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#2096 WMONKEY）
    nessie: { name: '尼西', cls: 'melee', sz: 1, hp: 1, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 20, dmgType: 'melee', armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#1973 NESSIE）
    ox_cart: { name: '牛推车', cls: 'melee', sz: 1, hp: 70, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 40, dmgType: 'melee', armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#1271 OXCART）
    ox_wagon: { name: '牛战车', cls: 'melee', sz: 1, hp: 140, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 40, dmgType: 'melee', armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#1273 OXWAGON）
    pagan_priest: { name: '异教祭司', cls: 'ranged', sz: 1, hp: 30, atk: 14, meleeArmor: 0, pierceArmor: 0, rng: 220, reload: 2.0, spd: 28, dmgType: 'pierce', armorTags: [25, 31] },   // [2026-10-19 补入] DE 本体数值（dat#1940 PGPRIEST） 🔴 [2026-10-19 主人令「所有传教士，祭祀，僧侣，异教徒都是法术」「法术属于远程中的一类」] 法术：攻击照法术英雄口径（DE 原值 atk0）
    penguin: { name: '企鹅', cls: 'melee', sz: 1, hp: 5, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 29, dmgType: 'melee', armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#2097 WPENGUI）
    photonman: { name: '装备激光武器的人', cls: 'ranged', sz: 1, hp: 80, atk: 30, meleeArmor: 2, pierceArmor: 2, rng: 400, reload: 2, spd: 48, dmgType: 'pierce', bonus: { 21: 5 }, armorTags: [15, 19, 23, 31] },   // [2026-10-19 补入] DE 本体数值（dat#1577 PHOTON）
    priest: { name: '祭司', cls: 'ranged', sz: 1, hp: 30, atk: 14, meleeArmor: 0, pierceArmor: 0, rng: 220, reload: 2.0, spd: 28, dmgType: 'pierce', armorTags: [25, 31] },   // [2026-10-19 补入] DE 本体数值（dat#1023 PRIEST） 🔴 [2026-10-19 主人令「所有传教士，祭祀，僧侣，异教徒都是法术」「法术属于远程中的一类」] 法术：攻击照法术英雄口径（DE 原值 atk0）
    rabid_wolf: { name: '狂暴之狼', cls: 'melee', sz: 1, hp: 20, atk: 3, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 28, dmgType: 'melee', armorTags: [14, 31] },   // [2026-10-19 补入] DE 本体数值（dat#202 WOLF2）
    relic_cart: { name: '圣物推车', cls: 'melee', sz: 1, hp: 75, atk: 0, meleeArmor: 10000, pierceArmor: 10000, rng: 0, reload: 2, spd: 26, dmgType: 'melee', armorTags: [] },   // [2026-10-19 补入] DE 本体数值（dat#159 ARTCT）
    repairer: { name: '修理工', cls: 'melee', sz: 1, hp: 25, atk: 3, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 32, dmgType: 'melee', bonus: { 11: 3, 13: 6 }, armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#156 VMREP）
    sharkatzor: { name: '骑鲨圣猫', cls: 'ranged', sz: 1, hp: 600, atk: 33, meleeArmor: 1, pierceArmor: 0, rng: 400, reload: 2.1, spd: 80, dmgType: 'pierce', bonus: { 20: 5 }, armorTags: [20, 31] },   // [2026-10-19 补入] DE 本体数值（dat#1222 SHARKATZOR）
    stormy_dog: { name: '风暴犬', cls: 'melee', sz: 1, hp: 1, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 53, dmgType: 'melee', armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#862 storm）
    treasure_chest: { name: '宝藏箱', cls: 'melee', sz: 1, hp: 1, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 0, dmgType: 'melee', armorTags: [] },   // [2026-10-19 补入] DE 本体数值（dat#2289 Treasure Chest）
    war_penguin: { name: '战争企鹅', cls: 'melee', sz: 1, hp: 64, atk: 16, meleeArmor: 4, pierceArmor: 4, rng: 0, reload: 2, spd: 36, dmgType: 'melee', bonus: { 13: 8, 21: 8 }, armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#639 PENGUI）
    wheeled_ship: { name: '轮式船', cls: 'melee', sz: 1, hp: 100, atk: 0, meleeArmor: 1, pierceArmor: 1, rng: 0, reload: 2, spd: 40, dmgType: 'melee', armorTags: [] },   // [2026-10-19 补入] DE 本体数值（dat#2730 Wheeled Ship）
    wild_alpaca: { name: '野羊驼', cls: 'melee', sz: 1, hp: 5, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 29, dmgType: 'melee', armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#2615 WALPACA）
    wild_bactrian_camel: { name: '野双峰骆驼', cls: 'melee', sz: 1, hp: 5, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 29, dmgType: 'melee', armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#1247 HORSW）
    wild_camel: { name: '野骆驼', cls: 'melee', sz: 1, hp: 5, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 29, dmgType: 'melee', armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#884 HORSW）
    wild_horse: { name: '野马', cls: 'melee', sz: 1, hp: 5, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 29, dmgType: 'melee', armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#835 HORSW）
    goat: { name: '山羊', cls: 'melee', sz: 1, hp: 7, atk: 0, meleeArmor: 0, pierceArmor: 0, rng: 0, reload: 2, spd: 28, dmgType: 'melee', armorTags: [31] },   // [2026-10-19 补入] DE 本体数值（dat#1060 GOAT）
    spy: { name: '间谍', cls: 'melee', sz: 1, hp: 100, atk: 6, meleeArmor: 0, pierceArmor: 1, rng: 0, reload: 2, spd: 40, dmgType: 'melee', bonus: { 8: 60, 21: 60, 29: 60 }, armorTags: [1, 31] },   // [2026-10-19 补入] DE 本体数值（dat#138 Spy）
};
