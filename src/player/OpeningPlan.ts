import type { PlayerAutoPlan } from './PlayerHero';

/**
 * 战略地图开局走哪种模式：乱斗（2026-12-27 主人「把项目的默认模式改为乱斗」）。
 * 即时战斗、晋级赛页面和长平演示要按历史年表铺底，仍按历史模式开局。
 */
const query = new URLSearchParams(globalThis.location?.search ?? '');
export const OPENING_PLAN: PlayerAutoPlan = query.has('quickbattle') || query.get('demo') === 'changping' ? 'centenarian' : 'melee';
