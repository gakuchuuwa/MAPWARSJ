import { GameTime } from '../../app/GameTime';
import type { QueuedWar } from './WorldWarQueue';
import { GameConfig } from '../../config/GameConfig';
import { CHRONICLE_CITY_OWNERSHIP, OWNERSHIP_START_SEASON } from './ChronicleCityOwnership';
import { seasonSlot, startSlot, worldWarEvents } from './WorldWarEvents';

type Change = { end:number; nominal:number; owner:string; before?:string };
const changes = new Map<string, Change[]>();

// 普通史表查询保持原年季。世界推演运行期间，现场和时间轴使用同一份排队结算时刻。
export function setSettlementTimes(plans: readonly QueuedWar[]) {
    const ends = new Map(plans.map(p => [p.event.id, p.end / GameTime.SEASON_DURATION]));
    changes.clear();
    for (const e of worldWarEvents) {
        if (!e.transfer) continue;
        const { cityId, after, before } = e.transfer;
        const list = changes.get(cityId) ?? [];
        const nominal = startSlot(e) + e.duration;
        list.push({ nominal, end:ends.get(e.id) ?? nominal, owner:after, before });
        changes.set(cityId, list);
    }
    for (const list of changes.values()) list.sort((a,b) => a.end - b.end);
}
setSettlementTimes([]);
export const ownershipCities = new Set([...Object.keys(CHRONICLE_CITY_OWNERSHIP), ...changes.keys()]);

export function annualRow(id: string, year: number) {
    const rows = CHRONICLE_CITY_OWNERSHIP[id];
    if (!rows) return;
    for (let i = rows.length - 1; i >= 0; i--) {
        if (rows[i][0] < year || (!i && rows[i][0] === year && year === GameConfig.TIME.TIMELINE_START_YEAR)) return rows[i];
    }
}

/** 年表记录次年春生效，事件在结算季生效。后来生效的年度记录接管旧战果。 */
export function ownerAt(id: string, year: number, season = 0) {
    const early = OWNERSHIP_START_SEASON[id];
    const row = annualRow(id, early && early[0] === year && season >= early[1] ? year + 1 : year);
    let owner = row?.[1];
    const now = seasonSlot(year, season);
    for (const change of changes.get(id) ?? []) {
        if (change.end > now) {
            // 年表可能在跨年时先写入同一战果，连战未打完时先保留战前方。
            if (change.nominal <= now && owner === change.owner && change.before) owner = change.before;
            continue;
        }
        if (!row || change.end >= seasonSlot(row[0], 0) + 4) owner = change.owner;
    }
    return owner;
}
