/**
 * 古典时代里的「先秦」：按势力定，不按武将定。
 *
 * 🔴 2026-12-29 主人令：「一个势力一个军团。」「战国前的势力用先秦军团，韩赵魏楚秦统一用古典军团。」
 *   · 春秋及更早立国的中原诸侯、卿族、戎狄之国 → 整家用三级「先秦军团」；
 *   · 韩、赵、魏、楚、秦 → 整家用本文化的古典时代军团；
 *   · 田齐前 386 年才立，张楚、西楚起于秦末，都在战国以后 → 古典时代军团；
 *   · 百越、西瓯这类部族一直延续到汉代，不算战国前的国 → 古典时代军团。
 *   · 义渠与战国秦相争，前 272 年才亡，又是骑马的戎人，不用中原战车 → 古典时代凉州军团（2026-12-29 主人「义渠的军团应该套古典河西吧」）。
 * 自检：tools/check-one-faction-one-legion.mts
 */
export const PRE_QIN_LEGION = '先秦军团';
/** 军情、编辑器用的时代写法 */
export const PRE_QIN_LABEL = '古典 · 先秦';

export const PRE_QIN_FACTIONS: ReadonlySet<string> = new Set([
    'shang', 'zhou', 'shen',                                // 殷商、姬周、申国
    'jin', 'fan_shi', 'zhonghang_shi', 'zhi_shi',           // 晋国与范、中行、智三卿
    'jiangqi', 'kong_d', 'yan', 'wei_guo', 'song_guo',      // 姜齐、鲁国、燕国、卫国、宋国
    'zheng_guo', 'cao_guo', 'cai_guo', 'chen_gui',          // 郑国、曹国、蔡国、妫陈
    'qi_guo_chunqiu', 'ju_guo', 'tan_guo', 'xu_guo',        // 杞国、莒国、郯国、徐国
    'wu', 'yue', 'ba', 'gushu',                             // 吴国、越国、巴国、蜀国
    'zhongshan', 'wuzhong', 'yun', 'dali_rong',             // 中山国、无终、允戎、大荔戎
]);

export const isPreQinFaction = (factionId: string | null | undefined): boolean => !!factionId && PRE_QIN_FACTIONS.has(factionId);
