/**
 * 审计：战斗赢了、战场所在据点却仍是敌方的「战后归属缺失」（2026-12-02 主人令）。
 *
 * 据点归属分两种：
 *   ① 年代归属：`ChronicleCityOwnership` 的历年表——按项目口径「史载年 + 次年生效」（次年才翻）；
 *   ② 战后归属：战斗收场时按史载结果改写（`chronicleCity` / `chronicleCitiesAfter`），当日即翻。
 *
 * 本脚本只查「随行主将取胜、且战场关联据点在开战时归敌方」的场次：
 *   A. 没有战后归属（打完当日仍归敌方）→ 报；
 *   B. 有战后归属，但年代归属到了次年仍是敌方 → 报；
 *   其余（战后归属已翻、年代归属次年接上）视为通过。
 * 关联据点取全库「关联据点」字段；不是库内据点时，取战场坐标 25 km 内最近据点。
 *
 * 跑法：npx tsx --import ./tools/sim-preload.mjs tools/chronicle/audit-battle-site-owner.mts
 */
(import.meta as { env?: unknown }).env ??= { DEV: false };
import { existsSync, readFileSync } from 'node:fs';
import { CHRONICLE_MAINLINE } from '../../src/data/chronicle/ChronicleMainline.generated';
import { CHRONICLE_CITY_OWNERSHIP as T } from '../../src/data/chronicle/ChronicleCityOwnership';
import { CITIES_V2 } from '../../src/data/cities_v2';
import { FACTIONS } from '../../src/data/factions';

const SRC = '剧本模式/01_事件与故事/战争事件编年史_全二十四卷_前550至1870年_2526场纯史实引擎全库.json';
const raw = JSON.parse(readFileSync(SRC, 'utf-8')) as { events: Record<string, string>[] };
const byId = new Map(raw.events.map((e) => [e['事件ID'], e]));
const cityByName = new Map(CITIES_V2.map((c) => [c.name, c]));
const fName = new Map(FACTIONS.map((f) => [f.id, f.name]));
const R_KM = 25;

/** 白名单（TT 回稿核查过：只是附近城 / 收场无本场易手 / 属国降附） */
const WHITELIST = 'tools/chronicle/whitelist-battle-site-owner.json';
const whitelisted = new Set<string>();
if (existsSync(WHITELIST)) {
    const wl = JSON.parse(readFileSync(WHITELIST, 'utf-8')) as { entries?: Array<{ eventId: string; cityId: string }> };
    for (const e of wl.entries ?? []) whitelisted.add(`${e.eventId}|${e.cityId}`);
}

const havKm = (a: { lat: number; lng: number }, b: { lat: number; lng: number }): number => {
    const r = Math.PI / 180;
    const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2
        + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
};

/** 年代归属：只查表，取严格早于该年的最后一行（次年生效口径） */
const tableOwnerAt = (cityId: string, year: number): string | null => {
    let hit: string | null = null;
    for (const [y, f] of T[cityId] ?? []) if (y < year) hit = f;
    return hit;
};

/** 本场战后归属：该场 chronicleCity / chronicleCitiesAfter 里这座城的 after */
const battleFlip = (ev: (typeof CHRONICLE_MAINLINE)[number], cityId: string): string | null => {
    const b = ev.battle;
    if (!b) return null;
    const all = [...(b.chronicleCity ? [b.chronicleCity] : []), ...(b.chronicleCitiesAfter ?? [])];
    const hit = [...all].reverse().find((c) => c.cityId === cityId);
    return hit?.after ?? null;
};

const issues: string[] = [];
for (const ev of CHRONICLE_MAINLINE) {
    const b = ev.battle;
    if (!b) continue;
    if (ev.winner !== (b.role ?? 'attacker')) continue;   // 只看随行方取胜
    const meta = byId.get(ev.id);
    const anchorName = meta?.['关联据点'] ?? '';
    let city = cityByName.get(anchorName);
    if (!city) {
        const target = { lat: b.targetLat, lng: b.targetLng };
        let best: (typeof CITIES_V2)[number] | undefined;
        let bestKm = R_KM;
        for (const c of CITIES_V2) {
            const km = havKm(target, { lat: c.lat, lng: c.lng });
            if (km <= bestKm) { bestKm = km; best = c; }
        }
        city = best;
    }
    if (!city) continue;
    if (whitelisted.has(`${ev.id}|${city.id}`)) continue;
    const enemy = b.enemyFactionId;
    const pre = tableOwnerAt(city.id, ev.year);
    if (pre !== enemy) continue;                          // 开战时本就不在敌方手里，不查
    const flip = battleFlip(ev, city.id);
    if (flip === null || flip === enemy) {
        issues.push(`[A 缺战后归属] ${ev.id} ${ev.title}｜${city.name}(${city.id})｜${ev.year} 仍归 ${fName.get(enemy) ?? enemy}｜年代归属次年=${fName.get(tableOwnerAt(city.id, ev.year + 1) ?? '') ?? '—'}`);
        continue;
    }
    const next = tableOwnerAt(city.id, ev.year + 1);
    if (next === enemy) {
        issues.push(`[B 年代归属次年未跟上] ${ev.id} ${ev.title}｜${city.name}(${city.id})｜战后归 ${fName.get(flip) ?? flip}，但年代归属 ${ev.year + 1} 仍 ${fName.get(enemy) ?? enemy}`);
    }
}
console.log(issues.sort().join('\n'));
console.log(`共 ${issues.length} 处`);
