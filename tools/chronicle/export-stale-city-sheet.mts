/**
 * 导出 GG「据点历年归属补全」底表（2026-11-18）。
 * 主人原话：「每个势力都有存在的时间，时间结束后，据点就变成无势力据点了。还有军团行军路过都会把无本势力武将的据点占领，视为过路战。」
 * 列出历史模式里据点停在已灭亡势力上（即变成无色）的时段，交 GG 查这段时间史实上归哪个政权，只能填游戏里有的势力代号。
 * 跑法：npx tsx --import ./tools/sim-preload.mjs tools/chronicle/export-stale-city-sheet.mts <输出文件夹> [每批场数=120]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { CHRONICLE_MAINLINE } from '../../src/data/chronicle/ChronicleMainline.generated';
import { CHRONICLE_CITY_OWNERSHIP as T } from '../../src/data/chronicle/ChronicleCityOwnership';
import { FACTION_SPAN } from '../../src/data/FactionLifeYears';
import { CITIES_V2 } from '../../src/data/cities_v2';
import { FACTIONS } from '../../src/data/factions';

const [outDir, per = '120'] = process.argv.slice(2);
const PER = Number(per), GRACE = 5, NEAR_KM = 400;
const END = CHRONICLE_MAINLINE[CHRONICLE_MAINLINE.length - 1].year;
const cities = CITIES_V2 as { id: string; name: string; lat: number; lng: number; factionId: string }[];
const C = new Map(cities.map((c) => [c.id, c]));
const fName = new Map(FACTIONS.map((f) => [f.id, f.name]));
const lab = (f: string) => `${fName.get(f) ?? f}（${f}）`;
const km = (a: number, b: number, c: number, d: number) => {
    const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(x));
};
const rew = new Map<string, { y: number; f: string; ev: string; t: string }[]>();
for (const ev of CHRONICLE_MAINLINE) {
    const b = ev.battle;
    if (!b) continue;   // 主线里有不打仗的事件
    for (const c of [...(b.chronicleCity ? [b.chronicleCity] : []), ...(b.chronicleCitiesAfter ?? [])]) {
        if (!rew.has(c.cityId)) rew.set(c.cityId, []);
        rew.get(c.cityId)!.push({ y: ev.year, f: c.after, ev: ev.id, t: ev.title });
    }
}
// 每座城出现过的势力（表＋改写＋默认），供「附近政权」候选
const seen = new Map<string, Set<string>>();
for (const c of cities) seen.set(c.id, new Set([c.factionId, ...(T[c.id] ?? []).map((r) => r[1]), ...(rew.get(c.id) ?? []).map((r) => r.f)]));
const region = (c: { lat: number; lng: number }) =>
    c.lng >= 95 ? '东亚' : c.lng >= 60 ? '中亚南亚' : c.lng >= 25 || (c.lat < 37 && c.lng >= -20) ? '西亚北非' : '欧洲';
const rows: any[] = [];
for (const id of new Set([...Object.keys(T), ...rew.keys()])) {
    const city = C.get(id);
    if (!city) continue;
    const pts: { y: number; f: string; src: string; o: number }[] = [];
    for (const [y, f] of T[id] ?? []) pts.push({ y, f, src: '历年归属表', o: 0 });
    (rew.get(id) ?? []).forEach((r, i) => pts.push({ y: r.y, f: r.f, src: `主线 ${r.ev} ${r.t}`, o: 1 + i }));
    pts.sort((a, b) => a.y - b.y || a.o - b.o);
    const segs: any[] = [];
    for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (p.y > END) break;
        const next = i + 1 < pts.length ? Math.min(pts[i + 1].y, END) : END;
        const span = FACTION_SPAN[p.f];
        if (!span || span.end + GRACE >= next) continue;
        const from = span.end + 1, to = next;
        // 候选：这段时间里存续、且在 400km 内据点出现过的势力
        const cand = new Set<string>();
        for (const c2 of cities) if (km(city.lat, city.lng, c2.lat, c2.lng) <= NEAR_KM) for (const f of seen.get(c2.id)!) {
            const s = FACTION_SPAN[f];
            if (s && f !== 'panshu' && s.start <= to && s.end >= from) cand.add(f);
        }
        segs.push({
            无色时段: `${from} 至 ${to}${to === END ? '（主线终点）' : ''}`,
            起: from, 止: to,
            原因: `${p.y} 年起归 ${lab(p.f)}（来自${p.src}），该势力 ${span.end} 年终结`,
            附近同期势力: [...cand].map((f) => `${lab(f)} ${FACTION_SPAN[f].start}–${FACTION_SPAN[f].end}`),
        });
    }
    if (!segs.length) continue;
    rows.push({
        cityId: id, 名称: city.name, 地区: region(city), 纬度: city.lat, 经度: city.lng,
        现在的归属时间线: pts.filter((p) => p.y <= END).map((p) => `${p.y} ${lab(p.f)}【${p.src}】`),
        要补的时段: segs,
    });
}
const ORDER = ['东亚', '中亚南亚', '西亚北非', '欧洲'];
rows.sort((a, b) => ORDER.indexOf(a.地区) - ORDER.indexOf(b.地区) || a.经度 - b.经度);
mkdirSync(outDir, { recursive: true });
const batches: any[][] = [];
for (const r of ORDER) {
    const g = rows.filter((x) => x.地区 === r);
    for (let i = 0; i < g.length; i += PER) batches.push(g.slice(i, i + PER));
}
batches.forEach((b, i) => {
    const name = `待补据点归属_第${i + 1}批_${b[0].地区}_2026-11-18.json`;
    writeFileSync(`${outDir}/${name}`, JSON.stringify({ 说明: `第 ${i + 1} 批，${b.length} 座城，${b.reduce((n, x) => n + x.要补的时段.length, 0)} 个时段`, total: b.length, cities: b }, null, 2) + '\n', 'utf8');
    console.log(name, b.length, '城', b.reduce((n, x) => n + x.要补的时段.length, 0), '段');
});
console.log('合计', rows.length, '城', rows.reduce((n, x) => n + x.要补的时段.length, 0), '段');
