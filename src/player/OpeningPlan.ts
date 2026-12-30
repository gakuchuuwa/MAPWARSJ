import type { PlayerAutoPlan } from './PlayerHero';

/**
 * 战略地图开局走哪种模式：乱斗（2026-12-29 主人「默认模式改回乱斗」）。
 * 即时战斗、晋级赛页面和长平演示要按历史年表铺底，仍按历史模式开局。
 */
const query = new URLSearchParams(globalThis.location?.search ?? '');
export const OPENING_PLAN: PlayerAutoPlan = query.has('quickbattle') || query.get('demo') === 'changping' ? 'centenarian' : 'melee';

/**
 * 远征模式开不开放。2026-12-30 主人「先把远征模式关闭吧。用不到」：
 * 模式下拉不列、切不进去、远征存档不读；玩法代码留着，要重开改成 true 即可。
 */
export const EXPEDITION_OPEN: boolean = false;
