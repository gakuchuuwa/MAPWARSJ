/**
 * 导出 GG「战术播报改写＋战后据点易手史料」底表（2026-11-18）。
 * 主人原话：「让GG收集历史资料，把战术播报也优化下，战术播报主要描述战争经过」
 *          「两份资料请一起收集，改写战术播报，是战术内容，不是战略内容。还有战后据点获得的资料。」
 * 每场带：现有两段播报、现有战后据点易手、战场 80km 内的游戏据点（含按主线推算的战前归属）。
 * 跑法：npx tsx --import ./tools/sim-preload.mjs tools/chronicle/export-tactical-city-sheet.mts <幕> <起章> <止章> <输出文件> [--split <单场文件夹>]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { GameConfig } from '../../src/config/GameConfig';
import { CHRONICLE_MAINLINE } from '../../src/data/chronicle/ChronicleMainline.generated';
import { FACTION_GENERALS } from '../../src/data/FactionGenerals';
import { BATTLEFIELD_CHARACTERS } from '../../src/data/BattlefieldCharacters';
import { FACTIONS } from '../../src/data/factions';
import { CITIES_V2 } from '../../src/data/cities_v2';
import { CHRONICLE_CITY_OWNERSHIP } from '../../src/data/chronicle/ChronicleCityOwnership';

const [actArg, fromArg, toArg, out] = process.argv.slice(2).filter((a, i, all) => a !== '--split' && all[i - 1] !== '--split');
if (!out) { console.error('用法：<幕> <起章> <止章> <输出文件>'); process.exit(1); }
const ACT = Number(actArg), FROM = Number(fromArg), TO = Number(toArg);
const RADIUS_KM = 80;

const fName = new Map(FACTIONS.map((f) => [f.id, f.name]));
const gen = new Map<string, { name: string; faction: string }>();
for (const [fk, e] of Object.entries(FACTION_GENERALS))
    for (const g of (Array.isArray(e) ? e : [e]) as { generalId: string; generalName?: string; factionId?: string }[])
        gen.set(g.generalId, { name: g.generalName ?? g.generalId, faction: g.factionId || fk });
for (const c of Object.values(BATTLEFIELD_CHARACTERS)) gen.set(c.generalId, { name: c.generalName ?? c.generalId, faction: c.factionId });
const facLabel = (id?: string) => (id ? `${fName.get(id) ?? id}（${id}）` : '');

const cities = (CITIES_V2 as { id: string; name: string; factionId: string; lat: number; lng: number }[]);
const km = (a: number, b: number, c: number, d: number) => {
    const R = 6371, r = Math.PI / 180;
    const x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
};

// 与 ChronicleDirector.chronicleOwnershipAt 同口径：开局基线当年生效，其余年表变更次年生效，已结算战事按当年改写。
const owner = new Map<string, { f: string; year: number }>();
const ownerAt = (cityId: string, year: number, fallback: string): string => {
    let hit: readonly [number, string] | undefined;
    const history = CHRONICLE_CITY_OWNERSHIP[cityId] ?? [];
    for (const row of history) {
        if (row[0] < year || (row === history[0] && row[0] === year && year <= GameConfig.TIME.TIMELINE_START_YEAR)) hit = row;
    }
    const o = owner.get(cityId);
    if (o && (!hit || o.year >= hit[0])) return o.f;
    return hit ? hit[1] : fallback;
};
const rows: unknown[] = [];
for (const ev of CHRONICLE_MAINLINE) {
    const b = ev.battle;
    if (!b) continue;   // 主线里有不打仗的事件
    const inBatch = ev.chapter?.act === ACT && ev.chapter.no >= FROM && ev.chapter.no <= TO;
    if (inBatch) {
        const lead = gen.get(ev.leadGeneralId);
        const leadFaction = lead?.faction;
        const [attF, defF] = b.role === 'attacker' ? [leadFaction, b.enemyFactionId] : [b.enemyFactionId, leadFaction];
        const near = cities
            .map((c) => ({ c, d: km(ev.place.lat, ev.place.lng, c.lat, c.lng) }))
            .filter((x) => x.d <= RADIUS_KM)
            .sort((x, y) => x.d - y.d)
            .slice(0, 12)
            .map(({ c, d }) => ({ cityId: c.id, 名称: c.name, 距战场km: Math.round(d), 战前归属: facLabel(ownerAt(c.id, ev.year, c.factionId)) }));
        rows.push({
            eventId: ev.id,
            章: `第${ev.chapter!.no}章 ${ev.chapter!.title}`,
            year: ev.year,
            season: ev.season,
            title: ev.title,
            战斗类型: b.battleType === 'siege' ? '攻城战' : '野战',
            战场: ev.place.name,
            攻方: `${facLabel(attF)}${b.role === 'attacker' ? '，主将 ' + (lead?.name ?? ev.leadGeneralId) : ''}`,
            守方: `${facLabel(defF)}${b.role === 'defender' ? '，主将 ' + (lead?.name ?? ev.leadGeneralId) : ''}`,
            史载胜方: ev.winner === 'attacker' ? '攻方' : ev.winner === 'defender' ? '守方' : '不分胜负',
            现在的战略播报: ev.strategic,
            现在的战术播报: ev.tactical.join(''),
            现在的战术播报字数: [...ev.tactical.join('').replace(/\s/g, '')].length,
            现在的战后据点易手: b.chronicleCity
                ? [(() => {
                    const c0 = cities.find((c) => c.id === b.chronicleCity!.cityId);
                    return { cityId: b.chronicleCity!.cityId, 名称: c0?.name, 距战场km: c0 ? Math.round(km(ev.place.lat, ev.place.lng, c0.lat, c0.lng)) : null, 战前: facLabel(b.chronicleCity!.before), 战后: facLabel(b.chronicleCity!.after) };
                })()]
                : [],
            战场附近据点: near,
        });
    }
    for (const c of [
        ...(b.chronicleCity ? [b.chronicleCity] : []),
        ...(b.chronicleCitiesAfter ?? []),
        ...(b.chronicleOccupyAfter ? [b.chronicleOccupyAfter] : []),
    ]) owner.set(c.cityId, { f: c.after, year: ev.year });
}
// --split <文件夹>：另外每场单独写一个小文件（AA 一次读整份会被截断，2026-11-18）
const splitIdx = process.argv.indexOf('--split');
if (splitIdx > 0) {
    const dir = process.argv[splitIdx + 1];
    mkdirSync(dir, { recursive: true });
    rows.forEach((r: any, i) => {
        const safe = String(r.title).replace(/[\\/:*?"<>|\s]/g, '');
        writeFileSync(`${dir}/${String(i + 1).padStart(2, '0')}_${r.eventId}_${safe}.json`, JSON.stringify(r, null, 2) + '\n', 'utf8');
    });
    console.log(`拆出 ${rows.length} 个单场文件 → ${dir}`);
}
writeFileSync(out, JSON.stringify({
    说明: `第${ACT}幕第${FROM}至${TO}章，共 ${rows.length} 场。战场附近据点＝战场 ${RADIUS_KM}km 内的游戏据点（最多 12 个），战前归属＝游戏历史模式里这一年实际显示的归属（据点历年归属表＋主线前面各场的战后易手）。`,
    total: rows.length,
    events: rows,
}, null, 2) + '\n', 'utf8');
console.log(`写出 ${rows.length} 场 → ${out}`);
