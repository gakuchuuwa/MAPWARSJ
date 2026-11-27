/**
 * 🔴 [2026-11-27 第30轮] 硬门禁范围配置
 *
 * 封章策略（AA）：已封章章号硬拦；未封章后幕存量 WARN／白名单，清到哪章扩哪章。
 * 当前先开第 1 幕 C01–C02（chapter.no = 1｜2）。
 */

/** 已开封章硬拦的章号（随封章进度追加） */
export const SEALED_CHAPTER_NOS: ReadonlySet<number> = new Set([1, 2, 3]);

/**
 * 守城非 relief 且 from≠目标城：存量白名单（逐章清零时删 id）。
 * 新改场次不得加入；不在白名单 → 硬拦。
 * 生成自 2026-11-27 现库扫描（35 场）。
 */
export const DEFENDER_REMOTE_FROM_WHITELIST: ReadonlySet<string> = new Set([
    'evt_0131', 'evt_0395', 'evt_0402', 'evt_0403', 'evt_0431', 'evt_0437', 'evt_0444',
    'evt_0546', 'evt_0547', 'evt_0555', 'evt_0747', 'evt_0790', 'evt_0844', 'evt_0846',
    'evt_0855', 'evt_0875', 'evt_0907', 'evt_0929', 'evt_0998', 'evt_1016', 'evt_1156',
    'evt_1330', 'evt_1358', 'evt_1396', 'evt_1545', 'evt_1662', 'evt_1663', 'evt_1777',
    'evt_1784', 'evt_1794', 'evt_1817', 'evt_1831', 'evt_2210', 'evt_2325', 'evt_2327',
]);

/** 播报「共举／挂旗」违史措辞 */
export const FLAG_CLAIM_RE =
    /共举[^。；\n]{0,12}战旗|高举[^。；\n]{0,12}战旗|挂上?[^。；\n]{0,8}旗|改挂[^。；\n]{0,8}旗/;

export function isSealedChapter(chapterNo: number | undefined | null): boolean {
    return chapterNo != null && SEALED_CHAPTER_NOS.has(chapterNo);
}

/**
 * 封章章 detour>2× 路网固有绕远白名单（禁动陆路；中希腊雅典↔底比斯等段比虚高）。
 * 清路网后逐条删除。
 */
export const SEALED_MARCH_DETOUR_WHITELIST: ReadonlySet<string> = new Set([
    'evt_0082', // 雅典→萨拉米斯海进场短段 2.177×；全程 237.98/124=1.919×；非陆路绕远
    'evt_0102', // 雅典→底比斯 112.6/52.0=2.168；路网必经底比斯，非自加绕远
    'evt_0112', // 雅典→卡尔基斯海路 143.7/54.7=2.595；海路固有
    'evt_0118', // 提洛→萨摩斯海路 315.2/150.4=2.096；海路固有
    'evt_0128', // 科林斯→普拉提亚经底比斯 202.9/49.1=4.131；路网固有
    'evt_0180', // 雅典→底比斯 112.6/52.0=2.168；路网必经底比斯
    'evt_0196', // 上一战场→科林斯 191.6/59.4=3.225；路网固有
    'evt_0210', // 上一战场→奥林索斯 297.2/133.0=2.236；路网固有
]);

