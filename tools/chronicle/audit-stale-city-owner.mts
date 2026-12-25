/**
 * 审计：历史模式里据点归属停在已灭亡势力上（2026-11-18）。
 * 回放：据点历年归属表 ＋ 主线各场战后易手（ChronicleDirector.chronicleOwnershipAt 同口径），
 * 某城某段归属的势力在 FACTION_SPAN 里已终止、却一直持续到下一次变更（或主线终点），就报出来。
 * 🔴 2026-11-30 起游戏里这些段自动归文化（主人「没有势力了，就归文化」，chronicleOwnershipAt 末段），本身不是错；
 *    只有史书记载这段时间该城另有统治者时，才要补表。
 * 跑法：npx tsx --import ./tools/sim-preload.mjs tools/chronicle/audit-stale-city-owner.mts [宽限年数=5]
 */
import { CHRONICLE_MAINLINE } from '../../src/data/chronicle/ChronicleMainline.generated';
import { CHRONICLE_CITY_OWNERSHIP as T } from '../../src/data/chronicle/ChronicleCityOwnership';
import { FACTION_SPAN } from '../../src/data/FactionLifeYears';
import { CITIES_V2 } from '../../src/data/cities_v2';
import { FACTIONS } from '../../src/data/factions';

const GRACE = Number(process.argv[2] ?? 5);
const END = CHRONICLE_MAINLINE[CHRONICLE_MAINLINE.length - 1].year;
const cName = new Map((CITIES_V2 as { id: string; name: string }[]).map((c) => [c.id, c.name]));
const fName = new Map(FACTIONS.map((f) => [f.id, f.name]));
const rew = new Map<string, { y: number; f: string; ev: string }[]>();
for (const ev of CHRONICLE_MAINLINE) {
    const b = ev.battle;
    if (!b) continue;   // 主线里有不打仗的事件
    for (const c of [...(b.chronicleCity ? [b.chronicleCity] : []), ...(b.chronicleCitiesAfter ?? [])]) {
        if (!rew.has(c.cityId)) rew.set(c.cityId, []);
        rew.get(c.cityId)!.push({ y: ev.year, f: c.after, ev: ev.id });
    }
}
const ids = new Set([...Object.keys(T), ...rew.keys()]);
const out: string[] = [];
for (const id of ids) {
    // 变更点：表项、改写；同年改写晚于表项（改写年份不早于表项才生效）
    const pts: { y: number; f: string; src: string; o: number }[] = [];
    for (const [y, f] of T[id] ?? []) pts.push({ y, f, src: '表', o: 0 });
    (rew.get(id) ?? []).forEach((r, i) => pts.push({ y: r.y, f: r.f, src: r.ev, o: 1 + i }));
    pts.sort((a, b) => a.y - b.y || a.o - b.o);
    for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (p.y > END) break;
        const next = i + 1 < pts.length ? Math.min(pts[i + 1].y, END) : END;
        const span = FACTION_SPAN[p.f];
        if (!span) { out.push(`${id} ${cName.get(id)} ${p.y} ${p.f} 势力表里没有`); continue; }
        if (span.end + GRACE < next) out.push(`${id}\t${cName.get(id)}\t自${p.y}年(${p.src})归 ${fName.get(p.f)}(${p.f})，该势力${span.end}年已终，一直到${next}${next === END ? '(主线终点)' : ''}`);
    }
}
console.log(out.sort().join('\n'));
console.log(`共 ${out.length} 处`);
