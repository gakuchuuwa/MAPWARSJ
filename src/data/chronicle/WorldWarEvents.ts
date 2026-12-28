import { FACTIONS } from '../factions';
import { GameConfig } from '../../config/GameConfig';

/** 唯一输入为各批事件表。资料目录保留原文，日程只收满足起兵条件的记录。 */
type PartyRow = {
    势力id: string | null;
    主将名: string | null; 主将id: string | null;
    出征据点: string | null; 兵力: number | null; 去向: string | null;
};

type EventRow = {
    事件ID: string; 登记结论: string; 名称: string; 年: number; 季: string; 季内序?: number | null; 时长月: number;
    纬度: number | null; 经度: number | null; 所在据点: string | null; 战场名: string;
    类型: '攻城' | '野战' | '守城' | '海战'; 胜方: '攻' | '守' | '平';
    攻方: PartyRow; 守方: PartyRow;
    战后易主: { 据点: string; 前: string | null; 后: string | null } | null;
    势力灭亡: string | null; 依据: Record<string, string>; 出处: string;
};
type Batch = { 事件: EventRow[] };

function readBatches(): Batch[] {
    // Vite 与 Node/tsx 读取同一批文件。Node 不支持 import.meta.glob。
    if (typeof process !== 'undefined' && process.versions?.node && !process.versions.electron) {
        const fs = process.getBuiltinModule('node:fs');
        const directory = new URL('../../../剧本模式/01_事件与故事/', import.meta.url);
        return fs.readdirSync(directory).filter(name => /^事件表_中国_第.*批_.*\.json$/.test(name)).sort()
            .map(name => JSON.parse(fs.readFileSync(new URL(name, directory), 'utf8').replace(/^\uFEFF/, '')));
    }
    return Object.values(import.meta.glob<Batch>('../../../剧本模式/01_事件与故事/事件表_中国_第*批_*.json',
        { eager: true, import: 'default' }));
}

export type WorldWarSide = {
    factionId: string; factionName: string; generalId?: string; name: string;
    from: string; troops: number; destination: string | null;
};

export type WorldWarEvent = {
    id: string; title: string; year: number; season: 0 | 1 | 2 | 3; order?: number; duration: number; months: number; recordedDuration?: boolean;
    lat: number; lng: number; cityId: string; category: EventRow['类型'];
    winner: 'attacker' | 'defender' | 'draw';
    attacker: WorldWarSide; defender: WorldWarSide;
    transfer?: { cityId: string; before?: string; after: string };
};

// 势力名不进事件表，一律按势力 id 取势力表的名字（主人 12-13「所有都只有一个信息」）
const factionNames = new Map(FACTIONS.map(f => [f.id, f.name]));
export const worldWarFactionName = (id: string | null | undefined) => (id && factionNames.get(id)) || id || '';

function side(team: PartyRow, from: string): WorldWarSide {
    const factionName = worldWarFactionName(team.势力id);
    return {
        factionId: team.势力id!, factionName,
        generalId: team.主将id ?? undefined, name: team.主将名 || factionName,
        from, troops: GameConfig.COMBAT.CLASSIC_BATTLE_TROOPS,   // 双方一样多；事件表的兵力只作史料
        // 败方由胜负结果判定原地解散。去向另记主将战死、被俘或全军覆没。
        destination: team.去向?.trim().startsWith('无') ? team.去向.trim() : null,
    };
}

// 目录要素12：同一武将连续事件不设出征点，接着上一场走（有名主将才连战，「某国武将」不连）
const chained = (team?: PartyRow) => !team?.出征据点 && !!team?.主将id && !/_wujiang(?:_\d+)?$/.test(team.主将id);

export const worldWarRows: readonly EventRow[] = readBatches().flatMap(batch => batch.事件);
const missing: Record<string, number> = {};
const calendar: WorldWarEvent[] = [];
const byId = new Map<string, WorldWarEvent>();
for (const row of worldWarRows) {
    const season = ['春', '夏', '秋', '冬'].indexOf(row.季);
    const siege = row.类型 === '攻城';
    // 逐方补核的依据优先于较早的合并备注。兵力空值按任务单默认值处理。
    const known = (key: string, common = key) =>
        !String(row.依据?.[key] ?? row.依据?.[common] ?? '').trim().startsWith('待定');
    const conditions = {
        登记结论不符: row.登记结论 === '登记' || row.登记结论 === '拆出',
        年: Number.isInteger(row.年) && row.年 !== 0 && known('年'),
        季: season >= 0 && known('季'),
        时长月: Number.isInteger(row.时长月) && row.时长月 > 0 && known('时长月'),
        战场坐标: Number.isFinite(row.纬度) && Number.isFinite(row.经度) && known('坐标') && known('纬度') && known('经度'),
        攻方势力: !!row.攻方?.势力id && known('攻方势力', '势力'),
        守方势力: !!row.守方?.势力id && known('守方势力', '势力'),
        攻方出征据点: chained(row.攻方) || (!!row.攻方?.出征据点 && known('攻方出征据点', '出征据点')),
        守方出征据点: siege || chained(row.守方) || (!!row.守方?.出征据点 && known('守方出征据点', '出征据点')),
        攻城所在据点: !siege || (!!row.所在据点 && known('所在据点')),
    };
    // 每条资料可能缺多项，保留各项的独立计数。
    let eligible = true;
    for (const [key, ok] of Object.entries(conditions)) {
        if (ok) continue;
        missing[key] = (missing[key] ?? 0) + 1;
        eligible = false;
    }
    if (!eligible) continue;

    const transfer = row.战后易主;
    // 目录规则7：书上有本地点起止按书，没写的野战、海战1个月，攻城、守城3个月
    const recordedDuration = [row.依据?.时长月, row.依据?.时长]
        .some(basis => basis?.trim().startsWith('史载'));
    const event: WorldWarEvent = {
        id: row.事件ID, title: row.名称, year: row.年, season: season as WorldWarEvent['season'],
        order: Number.isFinite(row.季内序) ? row.季内序! : undefined, duration: Math.ceil(row.时长月 / 3), months: recordedDuration ? row.时长月 : siege || row.类型 === '守城' ? 3 : 1, lat: row.纬度!, lng: row.经度!, cityId: row.所在据点 ?? '', category: row.类型,
        recordedDuration,
        winner: row.胜方 === '攻' ? 'attacker' : row.胜方 === '守' ? 'defender' : 'draw',
        attacker: side(row.攻方, row.攻方.出征据点 ?? ''),
        defender: side(row.守方, siege ? row.所在据点! : row.守方.出征据点 ?? ''),
        transfer: transfer?.后 && transfer.据点 ? { cityId: transfer.据点, before: transfer.前 ?? undefined, after: transfer.后 } : undefined,
    };
    calendar.push(event);
    byId.set(event.id, event);
}

/** 同季有序号的先按序号，缺失或同号再按事件编号。 */
export function compareWars(a: WorldWarEvent, b: WorldWarEvent): number {
    return a.year - b.year || a.season - b.season ||
        (a.order ?? Infinity) - (b.order ?? Infinity) || a.id.localeCompare(b.id);
}
export const worldWarEvents: readonly WorldWarEvent[] = calendar.sort(compareWars);
export const worldWarAudit = {
    total: worldWarRows.length, eligible: calendar.length, reference: worldWarRows.length - calendar.length, missing,
};

export function getWorldWarEvent(id: string): WorldWarEvent | undefined {
    return byId.get(id);
}

/** 公元前 1 年冬与公元 1 年春相邻。 */
export const seasonSlot = (year: number, season: number) => (year < 0 ? year : year - 1) * 4 + season;
export const startSlot = (e: WorldWarEvent) => seasonSlot(e.year, e.season);
export function dateAtSlot(slot: number) {
    const y = Math.floor(slot / 4);
    return { year: y < 0 ? y : y + 1, season: slot - y * 4 };
}
