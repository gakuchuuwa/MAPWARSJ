import { worldWarRows } from '../data/chronicle/WorldWarEvents';
import { atSlot, slot, type AtlasDate } from './WorldAtlasHistory';

// 只读目录。沿用登记表 ID，未定稿的季节不参与季序、持续期或排序。
export const records = worldWarRows.filter(row =>
    (row.登记结论 === '登记' || row.登记结论 === '拆出') &&
    Number.isFinite(row.纬度) && Number.isFinite(row.经度) && Number.isInteger(row.年)).map(row => {
    const season = row.季 && !row.依据?.季?.trim().startsWith('待定') ? '春夏秋冬'.indexOf(row.季!) : -1;
    const start = season < 0 ? null : slot({ year: row.年, season });
    return {
        id: row.事件ID, year: row.年, start, duration: Math.ceil(row.时长月! / 3),
        lat: row.纬度!, lng: row.经度!, cityId: row.所在据点!, row,
    };
}).sort((a, b) => a.year - b.year || (a.start ?? Infinity) - (b.start ?? Infinity));

export type AtlasRecord = typeof records[number];
export const yearLabel = (year: number) => year < 0 ? '前' + Math.abs(year) : String(year);

export function recordTime(record: AtlasRecord): string {
    const year = yearLabel(record.year) + ' 年';
    if (record.start === null) return year + ' · 季节待考';
    const first = year + ' ' + record.row.季;
    if (record.duration === 1) return first;
    const end = atSlot(record.start + record.duration - 1);
    return first + '至' + (end.year === record.year ? '' : yearLabel(end.year) + ' 年 ') + '春夏秋冬'[end.season];
}

export function recordsAt(date: AtlasDate): AtlasRecord[] {
    const n = slot(date);
    return records.filter(r => r.start !== null && n >= r.start && n < r.start + r.duration);
}

