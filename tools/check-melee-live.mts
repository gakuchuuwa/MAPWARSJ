/**
 * 乱斗解说「真战斗」自检（离线，不开画面）：照真实开战布阵打一场，解说跟着念，看战场点数会不会动、念了哪些实况。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-melee-live.mts [siege|field] [种子] [--print] [--center-falls=秒] [--city=medium_city]
 *   --center-falls：打到这一秒，城中主建筑塌掉，仗要接着打到一方没兵（2026-12-29 主人令）
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CITIES_V2 } from '../src/data/cities_v2';
import { GameConfig } from '../src/config/GameConfig';
const noop = (): any => new Proxy(function () {}, { get: (_t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : noop(), apply: () => noop(), set: () => true });
const ctx = (): any => new Proxy({}, { get: (t: any, k) => k in t ? t[k] : () => ({ width: 10, addColorStop() {}, data: new Uint8ClampedArray(4) }), set: (t: any, k, v) => { t[k] = v; return true; } });
const node = (): any => ({ width: 1920, height: 1080, style: { setProperty() {}, removeProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, getContext: (k: string) => k === '2d' ? ctx() : null, appendChild() {}, append() {}, remove() {}, insertBefore() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ width: 1920, height: 1080, left: 0, top: 0 }) });
const boxOf = (url: string): any => JSON.parse(readFileSync('public' + url, 'utf8'));
/** 城池件表靠浏览器量尺寸：这里照每张图自己写的宽和偏移算 */
const div = (): any => ({ ...node(), innerHTML: '', getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }), firstElementChild: null, querySelectorAll(this: any, q: string) {
    const h: string = this.innerHTML, mirror = /scaleX\(-1\)/.test(h.slice(0, h.indexOf('<img')));
    return q !== 'img' ? [] : (h.match(/<img[^>]*>/g) ?? []).map((tag) => {
        const at = /width:([\d.]+)px;transform:translate\(calc\(-([\d.]+)% \+ (-?[\d.]+)px\),\s*calc\(-([\d.]+)% \+ (-?[\d.]+)px\)\)/.exec(tag), src = /src="([^"]+)"/.exec(tag)?.[1] ?? '', meta = src.replace('preview.png', '_meta.json');
        const w = at ? +at[1] : 0, b = at && existsSync('public' + meta) ? boxOf(meta) : null, hgt = b ? w * b.box_h / b.box_w : 0, left = at ? +at[3] - w * +at[2] / 100 : 0;
        return { ...el(tag), complete: true, getBoundingClientRect: () => ({ left: mirror ? -left - w : left, top: at ? +at[5] - hgt * +at[4] / 100 : 0, width: b ? w : 0, height: hgt }) };
    });
} });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { window: globalThis, Image: class { decode() { return new Promise(() => {}); } addEventListener() {} }, Audio: class { addEventListener() {} play() { return Promise.resolve(); } pause() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
    document: { ...node(), createElement: (k: string) => k === 'div' ? div() : node(), createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null },
    addEventListener() {}, removeEventListener() {}, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080, fetch: (url: string) => /_BUILDING\/.*_meta\.json$/.test(url) ? Promise.resolve({ ok: existsSync('public' + url), json: async () => boxOf(url) }) : new Promise(() => {}),
    location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) });
const styleOf = (tag: string): any => { const css = /style="([^"]*)"/.exec(tag)?.[1] ?? '', get = (k: string) => new RegExp('(?:^|;)\\s*' + k + ':([^;]*)').exec(css)?.[1]; return { width: get('width'), height: get('height'), top: get('top'), left: get('left'), transform: get('transform'), clipPath: get('clip-path') }; };
const el = (tag: string): any => ({ style: styleOf(tag), getAttribute: (k: string) => new RegExp(k + '="([^"]*)"').exec(tag)?.[1] ?? null, querySelector: () => null, querySelectorAll: () => [], remove() {} });
(globalThis as any).DOMParser = class { parseFromString(h: string) { return { body: { firstElementChild: el(/<div[^>]*>/.exec(h)![0]) }, querySelectorAll: (q: string) => q === 'img' ? (h.match(/<img[^>]*>/g) ?? []).map(el) : [], querySelector: () => null }; } };
const { Scene13WarLayer } = await import('../src/ui/Scene13WarLayer') as any;
const { MeleeCommentary } = await import('../src/player/MeleeCommentary');
const { getFactionIdOfGeneral } = await import('../src/data/FactionGenerals');

const PRINT = process.argv.includes('--print'), [type = 'siege', seedArg = '7'] = process.argv.slice(2).filter(a => !a.startsWith('--'));
let seed = Number(seedArg);
Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
console.warn = () => {};
const TROOPS = type === 'siege' ? [16000, 11000] : [12000, 12000], L = new Scene13WarLayer();
Object.assign(L, { canvas: node(), ctx: ctx(), attach() {}, restoreStrategyMap() {}, prepareEntryFade() {} });
const A = ['gen_julius_caesar', 'menggu_d_chengjisihan'], D = ['ming_d_zhudi', 'hantawadi_mangyinglong'];
const wave = (ids: string[]) => ids.map(generalId => ({ generalId, factionId: getFactionIdOfGeneral(generalId)! }));
const c = CITIES_V2.find(x => x.type === (process.argv.find(a => a.startsWith('--city='))?.slice(7) ?? 'medium_city') && x.buildingStyle === 'WEI')!;
L.start({ attackerRegion: 'WEI', defenderRegion: 'WEI', attackerFactionId: wave(A)[0].factionId, defenderFactionId: wave(D)[0].factionId, attackerGeneralId: A[0], defenderGeneralId: D[0], attackerTroops: TROOPS[0], defenderTroops: TROOPS[1], battleType: type,
    relayLineups: [wave(A), wave(D)], defenderCityId: c.id, defenderCityType: c.type, defenderCityLat: c.lat, defenderCityLng: c.lng, centerLat: c.lat, centerLng: c.lng,
    attackerFromLat: c.lat, attackerFromLng: c.lng + 1, ...(type === 'field' ? { defenderFromLat: c.lat, defenderFromLng: c.lng - 1 } : {}), battleYear: 1450 });

if (type === 'field') {   // 史实战役没给名单，照样同一套：主将队打光就败阵、清空集气、不能放计，余下的兵还在
    const S = new Scene13WarLayer();
    Object.assign(S, { canvas: node(), ctx: ctx(), attach() {}, restoreStrategyMap() {}, prepareEntryFade() {} });
    S.start({ attackerRegion: 'WEI', defenderRegion: 'WEI', attackerFactionId: wave(A)[0].factionId, defenderFactionId: wave(D)[0].factionId, attackerGeneralId: A[0], defenderGeneralId: D[0], attackerTroops: 20000, defenderTroops: 20000, battleType: 'field', historicalWinner: 'attacker',
        centerLat: c.lat, centerLng: c.lng, attackerFromLat: c.lat, attackerFromLng: c.lng + 1, defenderFromLat: c.lat, defenderFromLng: c.lng - 1, battleYear: 1450 });
    const sides = () => [0, 1].map(f => S.generalAfield(f));
    for (let i = 0; i < 5; i++) S.step(1 / 30);
    assert.deepEqual([sides(), S.men.filter((m: any) => m.leads === A[0]).length > 0], [[true, true], true], '史实战役主将没上阵');
    S.skillGauge = [80, 80]; for (const m of S.men) if (m.leads === A[0]) m.hp = 0;
    for (let i = 0; i < 400; i++) S.step(1 / 30);
    assert.deepEqual([sides()[0], S.generalsSpent(0), S.skillGauge[0], S.skillCastSeq[0]], [false, true, 0, 0], '史实战役主将队打光了还在集气放计');
    assert.ok(S.men.some((m: any) => m.f === 0 && m.hp > 0), '余下的兵没接着打');
    console.log('史实战役：主将队打光即败阵，不再集气放计，余部接着打');
}
await L.deCityPiecesReady;
if (type === 'siege') console.log(`城池：墙门 ${L.wallGates.length} 件（门 ${L.wallGates.filter((b: any) => b.key === 'STONE_GATE').length}）、守方建筑 ${L.defBuildings.filter((b: any) => b.f === 1).length} 座`);
const SCALE = GameConfig.COMBAT.SCENE13_TIME_SCALE, DT = 1 / 30;
let ms = 0, busy = 0, done: (() => void) | null = null, quietFrom = 0, quiet = 0;
const spoken: { sec: number; text: string; tag: string | null; end: number }[] = [];
let closingAt = NaN, tail: string[] = [];
const voice = new MeleeCommentary({
    ready: () => ms >= busy, prefetch: () => {},
    speak: (text, tone, end) => { quiet = Math.max(quiet, ms - quietFrom); busy = ms + 600 + text.length * 215 / (tone.pace ?? tone.rate); spoken.push({ sec: ms / 1000, text, tag: voice.lastTag, end: busy / 1000 }); quietFrom = busy; done = end; },
}, id => ({ [wave(A)[0].factionId]: '罗马', [wave(D)[0].factionId]: '明朝' })[id] ?? null, () => ms, Math.random);
const seen = { clash: 0, wings: [] as string[], front: [] as number[], gate: [] as number[], atGate: 0, inside: 0, towers: [] as number[], regroup: new Set<string>(), flank: 0, hunt: 0, slain: 0, guard: [Infinity, Infinity] };
const FALL = Number(process.argv.find(a => a.startsWith('--center-falls='))?.split('=')[1] ?? NaN);
let fell: number[] | null = null;
const strength = (): [number, number] => { const n: [number, number] = [0, 0]; for (const s of L.troopPools) n[s.f as 0 | 1] += Math.max(0, s.pool) * s.pop; for (const m of L.men) if (m.hp > 0 && !m.siegeW) n[m.f as 0 | 1] += m.pop; return n; };
const T0 = performance.now(); let steps = 0;
for (let t = 0; !L.over && t < 420 * SCALE; t += DT) {
    L.step(DT); steps++;
    ms = t / SCALE * 1000;
    if (type === 'siege' && !fell && ms >= FALL * 1000 && L.centerBld && !L.over) { L.centerBld.hp = 0; L.collapseToRubble(L.centerBld.sprite, L.centerBld.bld.name); fell = strength(); }
    if (steps % Math.round(0.4 * SCALE / DT)) continue;
    if (ms >= busy && done) { const f = done; done = null; f(); }
    const raw = L.getMeleeLive(); if (!raw) continue;
    const { cityId, ...rest } = raw, r = raw.report;
    if (r.clash[0]) seen.clash = Math.max(seen.clash, r.clash[0].men);
    if (r.wings && steps % 200 < 20) seen.wings.push(r.wings.map((x: number) => x.toFixed(2)).join('/'));
    if (r.front !== null) seen.front.push(r.front);
    if (r.walls) { seen.gate.push(r.walls.gate); seen.atGate = Math.max(seen.atGate, r.walls.atGate); seen.inside = Math.max(seen.inside, r.walls.inside); if (seen.towers.at(-1) !== r.walls.towers) seen.towers.push(r.walls.towers); if (!raw.gate) assert.ok(r.walls.gate > 0, '城门没破却报血量为零'); }
    for (const f of [0, 1] as const) { if (r.regroup[f]) seen.regroup.add(f + r.regroup[f]!); seen.flank = Math.max(seen.flank, r.flank[f]); seen.hunt = Math.max(seen.hunt, r.hunt[f]); if (raw.lead[f] && r.guard[f]) seen.guard[f] = Math.min(seen.guard[f], r.guard[f]); seen.slain = Math.max(seen.slain, r.slain[f][0]?.men ?? 0); }
    const n = raw.troops as [number, number];
    if (raw.closing && Number.isNaN(closingAt)) closingAt = ms / 1000;
    if (Math.min(...n) < 1500) tail.push(`${(ms / 1000).toFixed(1)}秒 ${n.join('：')}`);
    for (const f of [0, 1] as const) assert.ok(Object.values(r.corps[f]).reduce((a: number, b) => a + (b as number), 0) <= n[f] * 1.03 + 200, `场上兵比总兵力还多：${JSON.stringify(r.corps[f])} / ${n[f]}`);
    voice.update({ hush: false, classic: null, seek: null, host: null, goal: null, near: [], around: [], capital: null, fighting: true, live: { ...rest, city: cityId ? { id: c.id, name: c.name } : null, names: ['罗马', '明朝'] } });
}
const kinds = new Map<string, number>();
for (const s of spoken) kinds.set(s.tag ?? "军情", (kinds.get(s.tag ?? "军情") ?? 0) + 1);
console.log(`${type}：打了 ${(ms / 1000).toFixed(0)} 秒，${L.over ? '分出胜负' : '没打完'}，推演 ${((performance.now() - T0) / 1000).toFixed(0)} 秒、每步 ${((performance.now() - T0) / steps).toFixed(1)} 毫秒；念 ${spoken.length} 句，最长静默 ${(quiet / 1000).toFixed(0)} 秒`);
console.log('点数：', JSON.stringify({ ...seen, front: [seen.front[0], Math.min(...seen.front), Math.max(...seen.front), seen.front.at(-1)].map(x => x == null ? x : +x.toFixed(2)), gate: [seen.gate[0], seen.gate.at(-1)], regroup: [...seen.regroup] }));
console.log('念了：', [...kinds].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}${n}`).join('、'));
// 镜头推近时（一方只剩三个兵以内），还在念的、新开口的都列出来
console.log(`收场特写：第 ${closingAt.toFixed(1)} 秒起，第 ${(ms / 1000).toFixed(1)} 秒分出胜负；残局 ${tail.filter((_, i) => i % 4 === 0).join('，')}`);
for (const s of spoken) if (s.end > closingAt - 8) console.log(`  ${s.sec.toFixed(1)}～${s.end.toFixed(1)} ${s.text}`);
if (PRINT) for (const s of spoken) console.log(`${s.sec.toFixed(0).padStart(4)} ${(s.tag ?? "军情").padEnd(9)} ${s.text}`);
if (!Number.isNaN(FALL)) {
    const left = strength();
    console.log(`主建筑第 ${FALL} 秒塌，当时 ${fell}；收场 ${left}`);
    assert.ok(fell && fell[0] > 0 && fell[1] > 0, '主建筑塌的时候仗已经打完了，把秒数调早');
    assert.ok(L.over && Math.min(...left) <= 0, '主建筑塌了，仗没打到一方没兵');
}
assert.ok(seen.clash > 300, '谁在打谁没数到');
process.exit(0);
