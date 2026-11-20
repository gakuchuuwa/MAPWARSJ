/**
 * 导出 GG「开局据点势力归属查证（公元前550年）」底表（2026-11-20）。
 * 针对历史模式开局年（公元前550年）各据点势力归属倒挂、缺失的问题，
 * 导出全库各据点在 -550 年的建城状态、当前归属现状、及周边同期（-550年）存续合法势力候选，供 GG 考证史实并交付。
 *
 * 跑法：npx tsx tools/chronicle/export-start-city-owner-sheet.mts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { CITIES_V2 } from '../../src/data/cities_v2';
import { CHRONICLE_CITY_OWNERSHIP } from '../../src/data/chronicle/ChronicleCityOwnership';
import { CITY_FOUNDED_YEAR } from '../../src/data/cityFoundedYears';
import { FACTIONS } from '../../src/data/factions';
import { FACTION_SPAN } from '../../src/data/FactionLifeYears';

const OUT_DIR = '剧本模式/99_GG任务与交付';
const START_YEAR = -550;
const NEAR_KM = 800; // 附近同期势力搜寻半径

const fMap = new Map(FACTIONS.map((f) => [f.id, f.name]));
const lab = (fid: string) => `${fMap.get(fid) ?? fid}（${fid}）`;

// 在 -550 年存续的势力
const alive550 = new Map<string, { start: number; end: number; name: string }>();
for (const f of FACTIONS) {
    const s = FACTION_SPAN[f.id];
    if (s && START_YEAR >= s.start && START_YEAR <= s.end) {
        alive550.set(f.id, { start: s.start, end: s.end, name: f.name });
    }
}

// 距离函数
const km = (a: number, b: number, c: number, d: number) => {
    const r = Math.PI / 180;
    const x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(x));
};

// 大区划分
function getRegion(c: { lat: number; lng: number }): string {
    if ((c.lat < 0 && c.lng < 60) || c.lng < -30) return '远洋与美洲';
    if (c.lng >= 95) {
        // 东亚细分核心中原与边陲
        if (c.lng >= 102 && c.lng <= 123 && c.lat >= 22 && c.lat <= 42) return '东亚核心';
        return '东亚边陲';
    }
    if (c.lng >= 60) return '中亚南亚';
    if (c.lng >= 25 || (c.lat < 37 && c.lng >= -20)) return '西亚北非';
    return '欧洲';
}

const cities = CITIES_V2 as { id: string; name: string; lat: number; lng: number; factionId: string; buildingStyle: string }[];

// 收集每座城已有的归属和 -550 年状态
interface CityExportRow {
    cityId: string;
    名称: string;
    地区: string;
    纬度: number;
    经度: number;
    建筑风格: string;
    建城年份: number | string;
    开局状态: '前550年已建城' | '前550年未建城(降为城寨)' | '建城年份未注';
    历年表已有前550年归属: string | null;
    当前默认fallback势力: string;
    附近前550年存续候选势力: string[];
}

const rows: CityExportRow[] = [];

for (const c of cities) {
    const fYear = CITY_FOUNDED_YEAR[c.id];
    const rows550 = CHRONICLE_CITY_OWNERSHIP[c.id];
    let hit: [number, string] | null = null;
    if (rows550) {
        for (const r of rows550) {
            if (r[0] <= START_YEAR) hit = [r[0], r[1]];
        }
    }

    const reg = getRegion(c);
    let state: CityExportRow['开局状态'] = '建城年份未注';
    if (fYear !== undefined) {
        state = fYear <= START_YEAR ? '前550年已建城' : '前550年未建城(降为城寨)';
    }

    // 搜索附近存续势力
    const candFactions = new Set<string>();
    for (const c2 of cities) {
        if (km(c.lat, c.lng, c2.lat, c2.lng) <= NEAR_KM) {
            if (alive550.has(c2.factionId)) candFactions.add(c2.factionId);
            const r2 = CHRONICLE_CITY_OWNERSHIP[c2.id];
            if (r2) {
                for (const item of r2) {
                    if (item[0] <= START_YEAR && alive550.has(item[1])) candFactions.add(item[1]);
                }
            }
        }
    }

    const candList = [...candFactions].map((fid) => {
        const inf = alive550.get(fid)!;
        return `${lab(fid)} [${inf.start}～${inf.end}]`;
    });

    rows.push({
        cityId: c.id,
        名称: c.name,
        地区: reg,
        纬度: c.lat,
        经度: c.lng,
        建筑风格: c.buildingStyle,
        建城年份: fYear ?? '未注',
        开局状态: state,
        历年表已有前550年归属: hit ? `${hit[0]}年起归 ${lab(hit[1])}` : null,
        当前默认fallback势力: lab(c.factionId),
        附近前550年存续候选势力: candList,
    });
}

mkdirSync(OUT_DIR, { recursive: true });

// 1. 导出前550年存续势力清单
const aliveList = [...alive550.entries()].map(([id, s]) => ({
    factionId: id,
    名称: s.name,
    起: s.start,
    止: s.end,
}));
aliveList.sort((a, b) => a.起 - b.起 || a.名称.localeCompare(b.名称, 'zh-Hans-CN'));
writeFileSync(
    `${OUT_DIR}/开局前550年存续势力总表_2026-11-20.json`,
    JSON.stringify(
        {
            说明: '公元前550年游戏势力库中存续的全部合法政权/部族（共 ' + aliveList.length + ' 个），外加中立无主 panshu（叛军无字旗）',
            total: aliveList.length,
            factions: aliveList,
        },
        null,
        2
    ) + '\n',
    'utf8'
);

// 2. 按批次导出
const REGION_ORDER = ['西亚北非', '欧洲', '中亚南亚', '东亚核心', '东亚边陲', '远洋与美洲'];
const batchMap: Record<string, CityExportRow[]> = {};
for (const r of REGION_ORDER) batchMap[r] = [];
for (const row of rows) {
    batchMap[row.地区].push(row);
}

let batchIdx = 1;
for (const r of REGION_ORDER) {
    const list = batchMap[r];
    if (!list || list.length === 0) continue;
    // 排序：建城早于前550年的排前面，接着按经度
    list.sort((a, b) => {
        const aEarly = a.开局状态 === '前550年已建城' ? 0 : 1;
        const bEarly = b.开局状态 === '前550年已建城' ? 0 : 1;
        if (aEarly !== bEarly) return aEarly - bEarly;
        return a.经度 - b.经度;
    });

    const alreadyDone = list.filter((x) => x.历年表已有前550年归属 !== null).length;
    const needCheck = list.length - alreadyDone;
    const filename = `待查开局据点归属_第${batchIdx}批_${r}_2026-11-20.json`;

    writeFileSync(
        `${OUT_DIR}/${filename}`,
        JSON.stringify(
            {
                说明: `第 ${batchIdx} 批【${r}】，共 ${list.length} 座城。其中已有前550年记录供复核 ${alreadyDone} 座，缺少开局归属待补 ${needCheck} 座。`,
                批次: batchIdx,
                地区: r,
                total: list.length,
                已有记录数: alreadyDone,
                待补记录数: needCheck,
                cities: list,
            },
            null,
            2
        ) + '\n',
        'utf8'
    );
    console.log(`生成: ${filename} (总 ${list.length} 城, 待补 ${needCheck} 城)`);
    batchIdx++;
}

console.log(`\n导出完毕！全库共 ${rows.length} 座据点。`);
