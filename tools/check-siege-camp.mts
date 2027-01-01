/**
 * 营寨与出兵点自检（离线跑真实的开战布阵 Scene13WarLayer.start，不开画面）：
 * 各级城池 × 八个来向 × 有无接力武将，核对五档外墙占地、首批兵与出兵点，营寨不许出图、不许压城。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-siege-camp.mts [份号 总份数]
 */
import assert from 'node:assert/strict';
import { CITIES_V2 } from '../src/data/cities_v2';
const noop = (): any => new Proxy(function () {}, { get: (_t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : noop(), apply: () => noop(), set: () => true });
const ctx = (): any => new Proxy({}, { get: (t: any, k) => k in t ? t[k] : () => ({ width: 10, addColorStop() {}, data: new Uint8ClampedArray(4) }), set: (t: any, k, v) => { t[k] = v; return true; } });
const node = (): any => ({ width: 1920, height: 1080, style: { setProperty() {}, removeProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, getContext: (k: string) => k === '2d' ? ctx() : null, appendChild() {}, append() {}, remove() {}, insertBefore() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [], getBoundingClientRect: () => ({ width: 1920, height: 1080, left: 0, top: 0 }) });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { window: globalThis, Image: class { decode() { return new Promise(() => {}); } addEventListener() {} }, Audio: class { addEventListener() {} play() { return Promise.resolve(); } pause() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
    document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null },
    addEventListener() {}, removeEventListener() {}, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080, fetch: () => new Promise(() => {}),
    location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) });
const styleOf = (tag: string): any => { const css = /style="([^"]*)"/.exec(tag)?.[1] ?? '', get = (k: string) => new RegExp('(?:^|;)\\s*' + k + ':([^;]*)').exec(css)?.[1]; return { width: get('width'), height: get('height'), top: get('top'), left: get('left'), transform: get('transform'), clipPath: get('clip-path') }; };
const el = (tag: string): any => ({ style: styleOf(tag), getAttribute: (k: string) => new RegExp(k + '="([^"]*)"').exec(tag)?.[1] ?? null, querySelector: () => null, querySelectorAll: () => [], remove() {} });
(globalThis as any).DOMParser = class { parseFromString(h: string) { return { body: { firstElementChild: el(/<div[^>]*>/.exec(h)![0]) }, querySelectorAll: (q: string) => q === 'img' ? (h.match(/<img[^>]*>/g) ?? []).map(el) : [], querySelector: () => null }; } };
const { Scene13WarLayer } = await import('../src/ui/Scene13WarLayer') as any;
const { hitBuilding } = await import('../src/ui/scene13/Scene13CityFight') as any;
const { getFactionIdOfGeneral } = await import('../src/data/FactionGenerals') as any;
const { marchDepthSpacingOf, marchSpacingOf } = await import('../src/ui/scene13/Scene13UnitTables') as any;
const { SPAWN_VIEW_HALF_W, planSpawns } = await import('../src/systems/battlefield/spawnPlan.mjs') as any;
const [part = 0, parts = 1] = process.argv.slice(2).map(Number);
console.warn = () => {};
let seed = 1; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// 攻方四种：象骑、蒙古骑射、罗马步兵、明军；接力时五员同上
const LEADS = ['hantawadi_mangyinglong', 'menggu_d_chengjisihan', 'gen_julius_caesar', 'ming_d_zhudi'].map((g) => [g, getFactionIdOfGeneral(g)]);
const L = new Scene13WarLayer();
Object.assign(L, { canvas: node(), ctx: ctx(), attach() {}, restoreStrategyMap() {}, prepareEntryFade() {} });
const bad = new Map<string, number>(), note = (k: string): void => { bad.set(k, (bad.get(k) ?? 0) + 1); };
/** 点在营寨菱形里的深度（格）：≤0 在外 */
const camps = (): { x: number; y: number; half: number }[] => { const c = L.decorSprites.filter((s: any) => s.campCorner), out: any[] = [];
    for (let i = 0; i + 4 <= c.length; i += 4) { const q = c.slice(i, i + 4); out.push({ x: q.reduce((a: number, s: any) => a + s.x, 0) / 4, y: q.reduce((a: number, s: any) => a + s.y, 0) / 4, half: (Math.max(...q.map((s: any) => s.x)) - Math.min(...q.map((s: any) => s.x))) / 192 }); }
    return out; };
const into = (c: any, x: number, y: number): number => c.half - Math.max(Math.abs((x - c.x) / 96 + (y - c.y) / 48), Math.abs((y - c.y) / 48 - (x - c.x) / 96));
// 险要在这里只试要塞；长方形关隘的阵位另有 tools/pass-field-preview.mts check
const cities = ['stockade', 'small_city', 'medium_city', 'big_city', 'pass'].map((t) => (CITIES_V2 as any[]).find((c) => c.type === t && c.buildingStyle === 'WEI' && c.branch !== '险要关隘') ?? (CITIES_V2 as any[]).find((c) => c.type === t && c.branch !== '险要关隘'));
// 去掉建筑栈留给角楼的边距，核对最外圈墙的实际边长。通用布局的大城、漠北险要和晋级赛要塞分开测。
if (part === 0) {
    const { strategicCityHtmlNative } = await import('../src/ui/scene13/Scene13StrategicCity');
    const { hasSiegeBigPlan } = await import('../src/systems/siegeBigPlans');
    const generic = CITIES_V2.find(c => c.type === 'big_city' && !hasSiegeBigPlan(c.id, 1450));
    const nomad = CITIES_V2.find(c => c.type === 'pass' && c.buildingStyle === 'MONGOL');
    const cases: [any, number, boolean?][] = [
        [cities[3], 55], [generic, 55], [cities[2], 47], [cities[4], 45], [nomad, 45],
        [cities[1], 43], [cities[0], 39], [cities[4], 41, true],
    ];
    for (const [city, side, tournamentFort] of cases) {
        assert.ok(city, '缺少要验证的据点');
        const stack = strategicCityHtmlNative(city, { battleYear: 1450, tournamentFort });
        assert.ok(stack, city.id);
        assert.equal((stack.width - 400) / 96, side, city.id + ' 外墙横向跨度');
        assert.equal((stack.height - 648) / 48, side, city.id + ' 外墙纵向跨度');
    }
}
/** 两边各一处阵地、离守方城外两处够远；再一批批往下打，看攻方两边、守方城外两处都用到，只有最后一批、且守方兵力不比攻方多时才在城里 */
const last = { 出阵: 0, 守城: 0 };
/** 攻方每个后续批次有没有换门（1＝换了） */
const turns: number[] = [];
const used = { 攻左: 0, 攻右: 0, 守门一: 0, 守门二: 0, 城里: 0 } as Record<string, number>, gaps: [number, string][] = [], near: [number, string][] = [];
function sites(tag: string, relay: boolean): void {
    const ports = L.spawns.filter((p: any) => p.f === 0), out = [0, 1].map((q) => { const B = L.defOutsideBase(q); return L.spawns.filter((p: any) => p.f === 1).map((p: any) => ({ x: B.x + B.fwd.x * p.outFwd + B.side.x * p.outSide, y: B.y + B.fwd.y * p.outFwd + B.side.y * p.outSide })); });
    if (!L.siegeCamp || ports.some((p: any) => p.sites?.length !== 2)) { note(tag + ' 没排出两处出兵口'); return; }
    const c = { x: L.worldCX + L.siegeCamp.x, y: L.worldCY + L.siegeCamp.y }, [a, b] = [0, 1].map((q) => ports[0].sites[q].turn.base), cross = (p: any): number => (p.x - L.worldCX) * (c.y - L.worldCY) - (p.y - L.worldCY) * (c.x - L.worldCX);
    if (cross(a) * cross(b) >= 0) note(tag + ' 两处阵地在营寨同一边');
    let g = Infinity; for (const p of ports) for (const t of p.sites) for (const o of out) for (const q of o) g = Math.min(g, Math.hypot(t.x - q.x, t.y - q.y));
    gaps.push([Math.round(g), tag]); if (g < 700) note(tag + ' 两军离得太近');
    // 🔴 [2026-12-28 主人令「攻方要冲着城门行军，守方的出兵口要在城门前列阵」「阵型可以摆正点吗，攻守双方，正冲着」]
    for (const [q, base] of [a, b].entries()) {
        const { fwd } = ports[0].sites[q].turn, D = L.defOutsideBase(q), gate = L.siegeLanes[q].to, off = Math.abs((gate.x - base.x) * -fwd.y + (gate.y - base.y) * fwd.x);
        if (off > 60) note(tag + ' 攻方没正冲城门');
        const foot = D.fwd.x * (D.x - gate.x) + D.fwd.y * (D.y - gate.y), aside = Math.abs((D.x - gate.x) * -D.fwd.y + (D.y - gate.y) * D.fwd.x);
        if (foot < 0 || aside > 60) note(tag + ' 守方没在城门前列阵');
        if (fwd.x * D.fwd.x + fwd.y * D.fwd.y > -0.999) note(tag + ' 攻守没正冲着');
        if (Math.abs(fwd.y) > Math.sin(30 * Math.PI / 180)) note(tag + ' 阵型太斜');
    }
    near.push([Math.round(Math.hypot(a.x - b.x, a.y - b.y)), tag]);
    const live = (f: number) => L.troopPools.reduce((n: number, p: any) => n + (p.f === f ? p.pool : 0), 0);
    L.deployT = 0; L.marching = false;
    const where = (m: any): void => { const near = (q: any) => (m.x - q.x) ** 2 + (m.y - q.y) ** 2; if (m.f === 0) used[near(a) < near(b) ? '攻左' : '攻右']++; else if (m.outside1) used[near(L.defOutsideBase(0)) < near(L.defOutsideBase(1)) ? '守门一' : '守门二']++; else { used.城里++; if (L.ringBox && !L.insideRing(m.x, m.y)) note(tag + ' 城里那批站到了城外'); } };
    L.men.forEach(where);
    // 🔴 [2026-12-28 主人「攻守双方的出兵口怎么对不上了」][2026-12-29 主人「第一批采用相对的出兵口，以后的几批，采用随机」]
    //    首批两军同一座门；以后攻方每批随机，守方跟着攻方最新一批；同一座门最多连着两批
    const gateOf = (list: any[]): number => { const n = [0, 0]; for (const m of list) { const [p, q] = [0, 1].map((k) => { const B = L.defOutsideBase(k); return (m.x - B.x) ** 2 + (m.y - B.y) ** 2; }); n[p <= q ? 0 : 1]++; } return n[0] >= n[1] ? 0 : 1; };
    const same = (when: string): void => { const A = L.men.filter((m: any) => m.f === 0), D = L.men.filter((m: any) => m.f === 1 && m.outside1); if (A.length > 20 && D.length > 20 && gateOf(A) !== gateOf(D)) note(tag + ' ' + when + '两军不在同一座门'); };
    same('首批');
    const pools = L.troopPools.map((p: any) => p.pool), first = L.men, spawns = L.spawns.slice(), waiting = L.relay?.reserves.map((w: any) => w.slice());
    for (const f of [1, 0]) {   // 先试守方：攻方还没换门，守方补兵应当仍在首批那座门
        const stay = first.filter((m: any) => m.f !== f);
        if (stay.length < 21 || live(f) * 1 < 400) continue;
        L.men = stay.slice(); L.batchCd = 0; L.spawnTick(0.1);
        const fresh = L.men.filter((m: any) => m.f === f && !stay.includes(m) && (f === 0 || m.outside1));
        if (fresh.length > 20 && gateOf(fresh) !== L.sitePick) note(tag + (f ? ' 守方补兵没跟着攻方' : ' 攻方补兵没去抽中的门'));
        L.troopPools.forEach((p: any, q: number) => { p.pool = pools[q]; });
        L.spawns = spawns.slice(); if (L.relay) L.relay.reserves = waiting.map((w: any) => w.slice());   // 试出的一批连武将名单一起还原
    }
    L.men = first; L.useSite(L.defPost); L.siteRun = 1;
    let door = L.sitePick, run = 1;
    for (let i = 0; i < 12 && live(0) + live(1) > 0; i++) {
        const before = live(1);
        for (const m of L.men) m.hp = 0;
        // 一半场次让攻方只剩零头，守方兵多
        if (k % 2) for (const p of L.troopPools) if (p.f === 0) p.pool = Math.min(p.pool, 3);
        const all = (f: number): number => L.troopPools.reduce((n: number, p: any) => n + (p.f === f ? p.pool * p.pop : 0), 0), ahead = all(1) > all(0);
        // 维序者人在城里时补兵：守军仍要在城门前列阵，不许整批被甩到攻方身后（2027-01-01 主人报）
        const keeper = L.keeperMan; L.keeperMan = { f: 1, hp: 1, key: 'militia', x: L.deCityCenter.x, y: L.deCityCenter.y };
        L.batchCd = 0; L.men = []; L.spawnTick(0.1); L.men.forEach(where); same('同时补兵');
        if (L.men.some((m: any) => m.f === 1 && m.outside1) && (L.keeperMan?.x !== L.deCityCenter.x || L.keeperMan?.y !== L.deCityCenter.y)) note(tag + ' 守军补兵把城里的维序者也算进贴墙校正');
        L.keeperMan = keeper;
        if (L.men.some((m: any) => m.f === 0)) { turns.push(L.sitePick === door ? 0 : 1); run = L.sitePick === door ? run + 1 : 1; door = L.sitePick; if (run > 2) note(tag + ' 攻方连着三批走同一座门'); }
        const d = L.men.filter((m: any) => m.f === 1), city = d.filter((m: any) => !m.outside1).length, rest = live(1);
        if (city && city !== d.length) note(tag + ' 同一批守军里外都有');
        if (before && city && rest > 260) note(tag + ' 还没到最后一批就出在城里');
        if (before && !city && !rest && !ahead) note(tag + ' 最后一批没出在城里');
        if (city && ahead) note(tag + ' 守方兵多，最后一批还守在城里');
        if (before && !rest) last[ahead ? '出阵' : '守城']++;
        const at = new Map<string, number>(); for (const m of d) if (!m.outside1) { const q = Math.round(m.x) + ',' + Math.round(m.y); at.set(q, (at.get(q) ?? 0) + 1); }
        const pile = [...at.values()].filter((n) => n > 1).reduce((n, q) => n + q, 0); if (pile > 40) note(tag + ' 城里那批叠在一起');
    }
}
/** 野战：中路、两翼三条路都排得出、错得开、两军面对面；首批走中路；以后谁先补兵谁挑路，另一方去同一条，同一条最多连着两批 */
const lanesUsed = [0, 0, 0];
function fieldRoads(tag: string): void {
    const ports = [0, 1].map((f) => L.spawns.filter((p: any) => p.f === f));
    if (L.fieldLanes !== 3 || ports.flat().some((p: any) => p.sites?.length !== 3)) { note(tag + ' 没排出三条路'); return; }
    const mids = [0, 1, 2].map((q) => {
        const [A, D] = ports.map((ps) => ps[0].sites[q].turn), dx = D.base.x - A.base.x, dy = D.base.y - A.base.y, far = Math.hypot(dx, dy);
        if (A.fwd.x * D.fwd.x + A.fwd.y * D.fwd.y > -0.999 || (dx * A.fwd.x + dy * A.fwd.y) / far < (q ? 0.999 : 0.97)) note(tag + ' 两军没面对面');
        return { x: (A.base.x + D.base.x) / 2, y: (A.base.y + D.base.y) / 2 };
    });
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) if (Math.hypot(mids[a].x - mids[b].x, mids[a].y - mids[b].y) < 1200) note(tag + ' 两条路挨得太近');
    if (ports.flat().some((p: any) => Math.hypot(p.x - p.sites[0].x, p.y - p.sites[0].y) > 1)) note(tag + ' 首批没走中路');
    L.deployT = 0; L.marching = false;
    const live = (f: number): number => L.troopPools.reduce((n: number, p: any) => n + (p.f === f ? p.pool : 0), 0);
    /** 这批兵实际站在哪条路的阵位上 */
    const roadOf = (f: number, ms: any[]): number => { const x = ms.reduce((n, m) => n + m.x, 0) / ms.length, y = ms.reduce((n, m) => n + m.y, 0) / ms.length, d = [0, 1, 2].map((q) => { const t = ports[f][0].sites[q].turn; return Math.hypot(x - t.base.x, y - t.base.y); }); return d.indexOf(Math.min(...d)); };
    // 轮着让一方先补：先补的挑路，后补的跟
    let road = 0, run = 1;
    for (let i = 0; i < 10 && live(0) + live(1) > 0; i++) {
        const first = i % 2, went: number[] = [];
        for (const f of [first, 1 - first]) {
            const foe = L.men.filter((m: any) => m.f !== f), pad = foe.length ? foe : [];
            L.men = pad; L.batchCd = 0;
            const keep = L.troopPools.map((p: any) => p.pool); if (foe.length < 500) for (const p of L.troopPools) if (p.f !== f) p.pool = 0;   // 这一下只许本方补
            L.spawnTick(0.1); L.troopPools.forEach((p: any, q: number) => { if (p.f !== f) p.pool = keep[q]; });
            const fresh = L.men.filter((m: any) => m.f === f); if (fresh.length > 60) went.push(roadOf(f, fresh)); else { went.length = 0; break; }
        }
        if (went.length < 2) break;
        if (went[0] !== went[1]) note(tag + ' 后补的一方没去同一条路');
        lanesUsed[went[0]]++; run = went[0] === road ? run + 1 : 1; road = went[0];
        if (run > 2) note(tag + ' 同一条路连着三批');
    }
}
// 地形筛不出落脚点时，也要给同向来军保留对角行军距离。
const from = { lat: 1, lng: 1 };
const blocked = planSpawns({ center: { lat: 0, lng: 0 }, attackerFrom: from, defenderFrom: from, walkableAt: () => false });
assert.ok(blocked.attacker.x > 60 && blocked.attacker.y < 60 && blocked.defender.x < 60 && blocked.defender.y > 60);
let k = 0, runs = 0; const far: [number, string][] = [], small: string[] = [];
for (const type of ['siege', 'field']) for (const c of cities) for (let d = 0; d < 8; d++) for (const [gi, [gid, fid]] of LEADS.entries()) for (const corps of [0, 73500, 10000, 20000]) {
    const relay = corps > 0;
    if (k++ % parts !== part || (type === 'field' && c !== cities[0]) || (corps > 0 && corps < 30000 && d % 2)) continue;
    seed = 7 + k; runs++;
    const a = d * Math.PI / 4, b = ((d + [0, 1, 2, 4][gi]) % 8) * Math.PI / 4, tag = `${type === 'siege' ? c.type : '野战'} ${'东,东北,北,西北,西,西南,南,东南'.split(',')[d]}`;
    const wave = LEADS.slice(gi).concat(LEADS.slice(0, gi)).map(([generalId, factionId]) => ({ generalId, factionId }));
    if (relay) wave.push({ generalId: 'kuman_tugorkan', factionId: getFactionIdOfGeneral('kuman_tugorkan') });
    L.start({ attackerRegion: 'WEI', defenderRegion: 'WEI', attackerFactionId: fid, defenderFactionId: 'song', attackerGeneralId: gid, attackerTroops: corps || 30000, defenderTroops: corps && corps < 30000 ? corps : 28000, battleType: type,
        ...(relay ? { relayLineups: [wave, wave] } : {}), defenderCityId: c.id, defenderCityType: c.type, defenderCityLat: c.lat, defenderCityLng: c.lng, centerLat: c.lat, centerLng: c.lng,
        attackerFromLat: c.lat + Math.sin(a), attackerFromLng: c.lng + Math.cos(a),
        ...(type === 'field' ? { defenderFromLat: c.lat + Math.sin(b), defenderFromLng: c.lng + Math.cos(b) } : {}), battleYear: 1450 });
    assert.equal(L.canvas.width / (2 * L.tacticalZoom), SPAWN_VIEW_HALF_W, '16∶9 开局首帧与布阵宽度不符');
    assert.ok(Math.hypot(L.tacticalPanX, L.tacticalPanY) < 0.01, '开局首帧未居中');
    // 几员同一批上阵：主将队并排，满编一千人（一员名下不到两千时占一半）；各队之间不许压着
    if (relay && corps < 30000) for (const f of [0, 1]) {
        const squads = new Map<string, any[]>(); for (const m of L.men) if (m.f === f && !m.hero) { const q = m.leads ?? 'n' + m.lane; (squads.get(q) ?? squads.set(q, []).get(q)!).push(m); }
        const leads = [...squads].filter(([q]) => !q.startsWith('n')), want = corps === 10000 ? 5 : 3;
        if (leads.length !== want) note(`${tag} ${corps} 兵首批主将队 ${leads.length} 支`);
        if (leads.some(([, q]) => q.reduce((s, m) => s + m.pop, 0) < 95)) note(`${tag} ${corps} 兵主将队没满编`);
        // 逐人量：主将队的兵和别的队的兵离得不到半个身位，就是两队压在一起
        let press = 0; for (const [q, ms] of leads) for (const [o, os] of squads) if (o !== q) for (const m of ms) if (os.some((n) => Math.hypot(n.x - m.x, n.y - m.y) < 12)) press++;
        if (press > 5) note(`${tag} ${f ? '守' : '攻'}方 ${corps} 兵主将队压到别的队`);
    }
    const cs = camps();
    if (type === 'siege' && cs[0]) { const u = L.advanceVec[0], ms = L.men.filter((m: any) => m.f === 0); if (cs[0].half < 6.9) small.push(tag); far.push([Math.round(Math.min(...ms.map((m: any) => Math.hypot(m.x - cs[0].x, m.y - cs[0].y)))), tag]); }
    if (cs.length !== (type === 'siege' ? 1 : 2)) { note(tag + ' 营寨没建出来'); continue; }
    if (type === 'field') {
        if ((cs[0].x - L.worldCX) * (cs[1].x - L.worldCX) >= 0 || (cs[0].y - L.worldCY) * (cs[1].y - L.worldCY) >= 0) note(tag + ' 野战两营不在对角');
        const att = L.men.filter((m: any) => m.f === 0), def = L.men.filter((m: any) => m.f === 1);
        let minD2 = Infinity; for (const p of att) for (const q of def) { const d2 = (q.x - p.x) ** 2 + (q.y - p.y) ** 2; if (d2 < minD2) minD2 = d2; }
        if (Math.sqrt(minD2) < 4500) note(tag + ' 野战开局两军太近');
    }
    for (const [f, cp] of cs.entries()) {
        const men = L.men.filter((m: any) => m.f === f), inside = men.filter((m: any) => into(cp, m.x, m.y) > -0.5).length;
        if (inside) note(`${tag} ${relay ? '接力' : '单将'} 首批兵在营里`);
        if (men.some((m: any) => Math.abs(m.x - L.worldCX) > SPAWN_VIEW_HALF_W || Math.abs(m.y - L.worldCY) > 2856)) note(tag + ' 首批兵出远景');
        const all = [...L.spawns.filter((p: any) => p.f === f), ...(L.relay?.reserves[f].flatMap((w: any) => w.ports) ?? [])];
        if (all.flatMap((p: any) => p.sites ? p.sites.map((t: any) => ({ ...p, ...t })) : [p]).some((p: any) => { const files = L.filesOfSide(p.key, f), ranks = Math.ceil(Math.min(p.pool + p.spawned || Infinity, 100 / p.pop) / files), u = p.turn?.fwd ?? L.advanceVec[f], dep = (ranks - 1) * marchDepthSpacingOf(p.key);
            const hw = (files - 1) / 2 * marchSpacingOf(p.key), v = p.turn?.side ?? L.sideVec[f];
            for (const e of [0, 1]) {
                const X = p.x - L.worldCX - u.x * dep * e, Y = p.y - L.worldCY - u.y * dep * e;
                if (Math.abs(X) + Math.abs(v.x) * hw > SPAWN_VIEW_HALF_W || Math.abs(Y) + Math.abs(v.y) * hw > 2856) note(tag + ' 阵地出远景');
            }
            return [0, .25, .5, .75, 1].some((t) => into(cp, p.x - u.x * dep * t, p.y - u.y * dep * t) > -0.3); })) note(`${tag} ${relay ? '接力' : '单将'} 出兵点在营里`);
        if (Math.abs(cp.x - L.worldCX) + cp.half * 96 > SPAWN_VIEW_HALF_W || Math.abs(cp.y - L.worldCY) + cp.half * 48 > 2856) note(tag + ' 营寨出远景');
        if (type === 'siege') { const ring = (L.deCity.width - 400) / 192; if (Math.max(Math.abs((cp.x - L.worldCX) / 96) + Math.abs((cp.y - L.worldCY) / 48)) < ring + cp.half + 3) note(tag + ' 营寨压城'); }
    }
    // 在靠边的后排口模拟一段水面，原来的上岸逻辑会把出兵口后方的整排兵推到画面外。
    if (relay && (type === 'field' || c === cities[3]) && gi === 0) {
        const dist = (p: any) => Math.hypot(p.x - L.worldCX, p.y - L.worldCY);
        // 分两处城门出兵的口实际站位在 sites 上；同批几员并排时兵站在口旁边 shift 那么远，量兵实际站的地方
        const stands = L.spawns.filter((p: any) => p.f === 0 && p.row === 1).flatMap((p: any) => (p.sites ?? [p]).map((site: any) => ({ p, site })));
        const { p: port, site: rear } = stands.sort((a: any, b: any) => dist(b.site) - dist(a.site))[0];
        const stand = () => { const u = rear.turn?.fwd ?? L.advanceVec[0], v = rear.turn?.side ?? L.sideVec[0], sh = port.shift ?? { side: 0, back: 0 }; return { x: rear.x + v.x * sh.side - u.x * sh.back, y: rear.y + v.y * sh.side - u.y * sh.back }; };
        const { x, y } = stand();
        L.groundLayerGL = { isIce: false, isWaterAt: (u: number, v: number) => Math.hypot(u - x, v - y) < 360, isBridgeAt: () => false };
        L.nudgeSpawnsOntoLand();
        const at = stand();
        if (L.isWaterAt(at.x, at.y)) note(tag + ' 出兵口未上岸');
        if (L.men.some((m: any) => m.f === 0 && (Math.abs(m.x - L.worldCX) > SPAWN_VIEW_HALF_W || Math.abs(m.y - L.worldCY) > 2856
            || into(cs[0], m.x, m.y) > -0.5))) note(tag + ' 上岸后阵尾出画或压营');
        L.groundLayerGL = null;
    }
    if (type === 'siege') sites(tag, relay); else fieldRoads(tag);
}
// 一将一支主将队：单将、五将、单将史实战都走真实开战；对面城里没有武将，也照样一员员上，守方九队
if (part === 0) {
    const c = cities[0], roster = LEADS.map(([generalId, factionId]) => ({ generalId, factionId }));
    for (const type of ['siege', 'field']) for (const [n, lineups] of [[1, [roster.slice(0, 1), []]], [roster.length, [roster, []]], [1, undefined]] as const) {
        L.start({ attackerRegion: 'WEI', defenderRegion: 'WEI', attackerFactionId: LEADS[0][1], defenderFactionId: 'song', attackerGeneralId: LEADS[0][0], attackerEliteName: '试', attackerTroops: 50000, defenderTroops: 28000, battleType: type,
            ...(lineups ? { relayLineups: lineups } : {}), defenderCityId: c.id, defenderCityType: c.type, defenderCityLat: c.lat, defenderCityLng: c.lng, centerLat: c.lat, centerLng: c.lng, attackerFromLat: c.lat, attackerFromLng: c.lng + 1, defenderFromLat: c.lat, defenderFromLng: c.lng - 1, battleYear: 1450 });
        const tag = `${type} ${lineups ? '接力' : '单将'} ${n} 员`, squad = L.sideCap / 10;
        const all = [...L.spawns, ...(L.relay?.reserves.flat().flatMap((w: any) => w.ports) ?? [])], live = L.getLiveTroops();
        const lead = all.filter((p: any) => p.commander), out = L.men.filter((m: any) => m.f === 0 && L.spawns[m.lane]?.commander && !m.hero);
        if (lead.length !== n || lead.some((p: any) => p.f !== 0)) note(`${tag} 主将队 ${lead.length} 支`);
        if (out.reduce((s: number, m: any) => s + m.pop, 0) > squad || lead.some((p: any) => p.pool * p.pop > squad)) note(`${tag} 主将队不止一批`);
        // 不论几员武将，头一员的主将队首批就上
        if (!out.length || L.spawns.some((p: any) => p.f === 0 && p.commander && p.pool > 0)) note(`${tag} 主将队上场先后不对`);
        if (Math.abs(live.attacker - 50000) > 500 || Math.abs(live.defender - 28000) > 500) note(`${tag} 兵力不对 ${live.attacker}/${live.defender}`);
        if (!L.men.some((m: any) => m.f === 1) || L.spawns.filter((p: any) => p.f === 1).length !== 9) note(`${tag} 无将一方没出兵或不是九队`);
        if (lineups && L.relay.reserves[0].length !== n - 1) note(`${tag} 后面候着 ${L.relay.reserves[0].length} 员`);
    }
}
// 栅栏挡路：用真实 step 推演。① 敌兵从栅墙、营门都冲不进去，自家兵走得了营门；砍开一段，门和这一边的栅墙一起倒，敌兵才进得去；② 隔着栅栏追营里的人，会绕门或砍开栅栏，不会一直干站；③ 营里的自家兵出得来
if (part === 0) {
    const c = cities[0], cul = { isIce: false, isWaterAt: () => false, isBridgeAt: () => false, terrainSpeedAt: () => 1, elevationLevelAt: () => 0, elevationLiftAt: () => 0 };
    const begin = (campFence = 'HARDWOOD'): any => { L.start({ attackerRegion: 'WEI', defenderRegion: 'WEI', attackerFactionId: 'ming_d', defenderFactionId: 'song', attackerGeneralId: 'ming_d_zhudi', attackerTroops: 30000, defenderTroops: 30000, battleType: 'field', campFence, centerLat: c.lat, centerLng: c.lng, attackerFromLat: c.lat, attackerFromLng: c.lng + 1, defenderFromLat: c.lat, defenderFromLng: c.lng - 1, battleYear: 1450 });
        Object.assign(L, { groundLayerGL: cul, stepEffects() {}, tickScene13Skills() {}, spawnTick() {}, checkEnd() {}, deployT: 0, marching: false, battleSec: 30 }); return camps()[0]; };
    const cp = begin(), proto = L.men.find((m: any) => m.f === 1 && L.statsFor(m.key, 1).rng <= 65 && L.radiusOf(m.key) <= 10), at = (cx: number, u: number, v: number): { x: number; y: number } => ({ x: cp.x + (u - v) * 48 + cx, y: cp.y + (u + v) * 24 });
    const act = (key: string) => L.men.find((m: any) => m.key === key);
    assert.ok(proto && act(proto.key), '没有近战兵可试');
    const man = (f: number, x: number, y: number, i: number, hp = 1e6): any => ({ ...proto, f, zid: 90000 + i, lane: -1, x, y, tx: x, ty: y, prevX: x, prevY: y, anchorX: x, anchorY: y, y0: y, hp, march: false, port: null, foe: null, aimFoe: null, reservedFoe: null, fadeT: 0, guardPost: undefined, outside1: undefined, hero: undefined, leads: undefined, flag: false, slotY: 0, dep: 0, blockedBy: undefined });
    L.ensureGateInfo();
    const list = L.decorSprites.filter((o: any) => o.obstruction && !o.obstructionDisabled); L.obstructionIndex.rebuild(list);
    /** 沿 a 轴从营外往营里硬走，走到离中心 5 格算进了营 */
    const push = (f: number, b: number): boolean => { const p = at(0, 11, b), m = man(f, p.x, p.y, 0); for (let i = 0; i < 400; i++) { m.prevX = m.x; m.prevY = m.y; m.x -= 48 / 24; m.y -= 24 / 24; L.resolveWorldObstructions(m, list); if (into(cp, m.x, m.y) > 2) return true; } return false; };
    const wall = [-5, -4, -3, 3, 4, 5].filter((b) => push(1, b)).length;
    if (wall) note(`敌兵从栅墙正面穿进了营（${wall} 处）`);
    if (push(1, 0)) note('营门挡不住敌兵');
    if (!push(0, 0)) note('自家兵走不了营门');
    const run = (men: any[], sec: number, done: () => boolean): number => { L.men = men; const t0 = L.battleSec; while (L.battleSec - t0 < sec) { L.step(1 / 30); if (done()) return L.battleSec - t0; } return -1; };
    { const foe = Object.assign(at(0, 0, 4)), prey = man(0, foe.x, foe.y, 1, 200), hunters = Array.from({ length: 6 }, (_, i) => { const p = at(0, 10, 4 + i * 0.4); return man(1, p.x, p.y, 10 + i); });
        const t = run([prey, ...hunters], 90, () => prey.hp <= 0); console.log('营外 6 个敌兵追营里 1 人：', t < 0 ? '90 秒没追到' : t.toFixed(0) + ' 秒打倒'); if (t < 0) note('敌兵被栅栏挡住干站'); }
    // 四种栅栏：每座营寨四段，砍栅墙扣的是整段的血，血尽整段放行，别的三段不动
    for (const kind of ['HARDWOOD', 'DARK', 'ARCHAIC', 'FENCE']) {
        begin(kind); L.ensureGateInfo();
        const mine = L.campWalls.filter((b: any) => b.f === 0), secs = [...new Set(mine.map((b: any) => b.section).filter(Boolean))] as any[];
        if (secs.length !== 4 || secs.some((q) => q.gate.key !== 'STONE_GATE' || q.members.length < 9) || mine.filter((b: any) => !b.section).length !== 4) { note(kind + ' 营寨墙段没绑好'); continue; }
        const live = () => L.decorSprites.filter((o: any) => o.obstruction && !o.obstructionDisabled);
        let obs = live(); L.obstructionIndex.rebuild(obs);
        const go = (f: number, a: number, b: number): boolean => { const p = at(0, a > 0 ? 11 : -11, b), m = man(f, p.x, p.y, 0), d = a > 0 ? -1 : 1; for (let i = 0; i < 400; i++) { m.prevX = m.x; m.prevY = m.y; m.x += d * 2; m.y += d; L.resolveWorldObstructions(m, obs); if (into(cp, m.x, m.y) > 2) return true; } return false; };
        const rows = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5];
        const leak = rows.filter((b) => go(1, 1, b) || go(1, -1, b)); if (leak.length) note(kind + ' 栅栏漏人 ' + leak.join());
        if (!go(0, 1, 0) || !go(0, -1, 0)) note(kind + ' 自家兵走不了营门');
        const side = (q: any) => (q.gate.x - cp.x) + (q.gate.y - cp.y) * 2, hit = secs.reduce((p, q) => side(q) > side(p) && Math.abs((q.gate.x - cp.x)) > 0 ? q : p), wall = hit.members.find((b: any) => b.key !== 'STONE_GATE');
        const t0 = L.battleSec; hitBuilding.call(L, wall, 1); L.battleSec = t0 + 2; hitBuilding.call(L, wall, 100); if (hit.gate.hp >= hit.gate.maxHp || !L.wallStanding(hit.gate)) note(kind + ' 砍栅墙没扣到门上');
        L.battleSec = t0 + 60; hitBuilding.call(L, wall, 1e6);
        if (hit.members.some((b: any) => L.wallStanding(b))) note(kind + ' 门倒了栅墙没一起倒');
        if (secs.some((q) => q !== hit && !q.members.every((b: any) => L.wallStanding(b)))) note(kind + ' 连累了别的墙段');
        obs = live(); L.obstructionIndex.rebuild(obs);
        console.log(kind, '每段', secs.map((q) => q.members.length).join('/'), '件，血', hit.gate.maxHp, '；倒了一段后敌兵能进', rows.filter((b) => go(1, 1, b)).length + '/11', '另一边', rows.filter((b) => go(1, -1, b)).length + '/11');
        if (!rows.some((b) => go(1, 1, b))) note(kind + ' 破了口还进不去');
    }
    begin();
    { const own = Array.from({ length: 12 }, (_, i) => { const p = at(0, -1 + i % 4 * 0.6, -4 + (i >> 2) * 0.6); return man(0, p.x, p.y, 30 + i); }), q = at(0, 16, -3), foe = man(1, q.x, q.y, 60);
        const out = (): boolean => own.every((m) => into(cp, m.x, m.y) < 0), t = run([...own, foe], 60, out); console.log('营里 12 个自家兵出营：', t < 0 ? '60 秒没出完' : t.toFixed(0) + ' 秒'); if (t < 0) note('自家兵出不了营'); }
    // 栅栏推演临时关掉了补兵，后续城心站位检查要使用真实出兵逻辑。
    delete L.spawnTick;
}
// 城里那个出兵口：离线没有图片量不出城墙，按真实布局表把城墙、城门、房屋立起来，看最后一批站在哪儿
if (part === parts - 1) {
    const { siegeBigPlan } = await import('../src/systems/siegeBigPlans'), { siegeMediumPlan } = await import('../src/systems/siegeMediumPlans'), { siegeTownPlan } = await import('../src/systems/siegeTownPlans'), { siegeCityPlan } = await import('../src/systems/siegeCityPlans');
    const { planBuildingFootprint } = await import('../src/systems/siegePlanKit'), { buildFortifiedRectRingOnGrid } = await import('../src/systems/cityWallShared');
    const rnd = () => Math.random(), o = { style: 'WEI', rnd, year: 1450, castle: 'CASTLE' };
    const plans: [any, any][] = [[cities[0], siegeCityPlan({ kind: 'stockade', rnd, center: 'DARK_TOWN_CENTER_AGE1' } as any)], [cities[1], siegeTownPlan(o)], [cities[2], siegeMediumPlan({ cityId: 'c', ...o } as any)], [cities[3], siegeBigPlan({ cityId: 'city_beijing', ...o })]];
    for (const [c, P] of plans) {
        L.start({ attackerRegion: 'WEI', defenderRegion: 'WEI', attackerFactionId: 'ming_d', defenderFactionId: 'song', attackerGeneralId: 'ming_d_zhudi', attackerTroops: 30000, defenderTroops: 28000, battleType: 'siege', defenderCityId: c.id, defenderCityType: c.type, defenderCityLat: c.lat, defenderCityLng: c.lng, centerLat: c.lat, centerLng: c.lng, attackerFromLat: c.lat, attackerFromLng: c.lng + 1, battleYear: 1450 });
        const C = L.deCityCenter, W = (a: number, b: number) => ({ x: C.x + (a - b) * 48, y: C.y + (a + b) * 24 });
        const solid = (x: number, y: number, h: number): any => { const q = { asset: '', x, y, flip: false, layer: 'world', obstruction: { x: h, y: h }, obstructionContactSec: 0, obstructionTouched: false, obstructionDisabled: false }; L.decorSprites.push(q); return q; };
        const houses = [...P.main, ...P.aux].map((q: any) => { const w = W(q.a, q.bb); return solid(w.x, w.y, planBuildingFootprint(q.b) / 2 * 0.9); });
        for (const r of [{ seg: P.seg, segJ: P.seg, a: 0, bb: 0 }, ...(P.inners ?? [])]) for (const q of buildFortifiedRectRingOnGrid(r.seg, r.segJ ?? r.seg, 96, 48).pieces as any[]) {
            const w = W(r.a, r.bb), x = w.x + q.x, y = w.y + q.y, gate = q.type === 'GATE', d = q.gateDir === 'SE' ? 1 : -1;
            L.wallGates.push({ f: 1, key: gate ? 'STONE_GATE' : 'STONE_WALL', x, y, hp: 1e9, maxHp: 1e9, claims: 0, claimsNext: 0, atkNext: 0, atkers: 0, linked: true, sprite: solid(x, y, 0.95), extraSprites: gate ? [-3, -2, -1, 1, 2, 3].map((k) => solid(x + k * 24, y + k * 12 * d, 0.95)) : undefined });
        }
        L.gateSpriteSet = null; L.ringBox = undefined; L.deployT = 0; L.marching = false;
        for (const p of L.spawns) if (p.f === 1) p.pool = Math.min(p.pool, 50); else p.pool = 0;
        L.batchCd = 0; L.men = []; L.citySpots = null;
        for (const p of L.spawns) p.pool = Math.round((p.f === 1 ? 100 : 200) / p.pop);   // 攻方兵多，守方才守城
        L.spawnTick(0.1);
        const men = L.men.filter((m: any) => m.f === 1), out = men.filter((m: any) => !L.insideRing(m.x, m.y)).length, at = new Set(men.map((m: any) => Math.round(m.x) + ',' + Math.round(m.y)));
        const hit = men.filter((m: any) => houses.some((h: any) => { const [a, b] = L.tileAB(m.x, m.y), [ha, hb] = L.tileAB(h.x, h.y); return Math.max(Math.abs(a - ha), Math.abs(b - hb)) < h.obstruction.x; })).length;
        const d = men.map((m: any) => Math.hypot(m.x - C.x, (m.y - C.y) * 2)).sort((p: number, q: number) => p - q);
        console.log(`${c.type} 城里 ${men.length} 人，空地 ${L.citySpots?.length} 处；在墙外 ${out}、压房屋 ${hit}、与人重叠 ${men.length - at.size}；离城心（格）中位 ${(d[d.length >> 1] / 96).toFixed(1)} 最远 ${(d[d.length - 1] / 96).toFixed(1)}`);
        const lanes = [...new Set(men.map((m: any) => m.lane))].map((l) => { const q = men.filter((m: any) => m.lane === l); return { x: q.reduce((n: number, m: any) => n + m.x, 0) / q.length, y: q.reduce((n: number, m: any) => n + m.y, 0) / q.length, far: q.map((m: any) => Math.hypot(m.x - q[0].x, (m.y - q[0].y) * 2)).sort((p: number, r: number) => p - r)[Math.floor(q.length * 0.9)] / 96 }; });
        // 🔴 [2026-12-29 主人「守方的城中出兵口，可以分散一些」] 各队各占一处，彼此至少隔四格；一队自己不许散开
        let nearest = Infinity; lanes.forEach((p, i) => lanes.slice(i + 1).forEach((q) => { nearest = Math.min(nearest, Math.max(Math.abs((p.x - q.x) / 96 + (p.y - q.y) / 48), Math.abs((p.y - q.y) / 48 - (p.x - q.x) / 96))); }));
        console.log(`  ${lanes.length} 队，最近两队相距 ${nearest.toFixed(1)} 格，一队最散 ${Math.max(...lanes.map((q) => q.far)).toFixed(1)} 格`);
        if (nearest < 4) note(c.type + ' 城里两队挤在一处');
        if (process.env.DUMP) (await import('node:fs')).writeFileSync(`${process.env.DUMP}/${c.type}.json`, JSON.stringify({ cx: C.x, cy: C.y, seg: P.seg, houses: houses.map((h: any) => [h.x, h.y, h.obstruction.x]), walls: L.wallGates.map((g: any) => [g.x, g.y]), men: men.map((m: any) => [m.x, m.y, m.lane]) }));
        if (!men.length || out || hit || men.length - at.size > 20) note(c.type + ' 城里那批站位不对');
        // 守军还在另一座门前：攻方各队先打自己这座门，不横穿过去；守军过来了就转身迎敌
        const D = [0, 1].map((q) => L.defOutsideBase(q)), at0 = L.siegeLanes[0].to, foes = men.map((m: any) => ({ ...m, guardPost: undefined, outside1: true }));
        const own = L.men.filter((m: any) => m.f === 0 && m.lane >= 0), move = (ms: any[], q: number, back: number): void => ms.forEach((m, i) => { m.x = D[q].x + D[q].fwd.x * back + i % 20 * 8; m.y = D[q].y + D[q].fwd.y * back + (i % 13) * 8; });
        const aims = (): any[] => { L.laneTargets.clear(); for (let i = 0; i < 3; i++) L.updateLaneTargets(); return [...new Set(own.map((m: any) => m.lane))].map((l) => L.laneTargets.get(l)); };
        L.men = [...own, ...foes]; move(own, 0, 700); move(foes, 1, 0);
        if (aims().some((t) => t?.targetBld?.key !== 'STONE_GATE' || Math.hypot(t.x - at0.x, t.y - at0.y) > 200)) note(c.type + ' 守军在另一座门，攻方没打眼前这座');
        move(foes, 0, 0);
        if (aims().some((t) => t?.targetLane === undefined && t?.targetBld === undefined) || !aims().some((t) => t?.targetLane !== undefined)) note(c.type + ' 守军赶到门前，攻方没迎敌');
    }
}
far.sort((a, b) => b[0] - a[0]); console.log('扎小营', small.length, '场', [...new Set(small)].join('、')); console.log('营寨中心离最近的兵（px）：最远', far.slice(0, 3).map((q) => q.join(' ')).join('、'), '；中位', far[far.length >> 1]?.[0]);
gaps.sort((p, q) => p[0] - q[0]); near.sort((p, q) => q[0] - p[0]); console.log('两军最近', gaps.slice(0, 2).map((q) => q.join(' ')).join('、'), '；攻方两处阵心相距', near[near.length >> 1]?.[0], '最远', near[0]?.join(' ')); console.log('各口出兵', JSON.stringify(used));
// 两种情形按场次单双轮着试：分成双数份时一份只轮到一种，查不了；要查就分单数份
if (parts % 2 && (!last.出阵 || !last.守城)) note('最后一批出阵、守城没都试到');
console.log('野战后续各批走 中路／一翼／二翼', lanesUsed.join('／')); if (lanesUsed.some((n) => n < 3)) note('野战三条路没都用上');
const swap = turns.filter(Boolean).length / (turns.length || 1); console.log(`攻方后续 ${turns.length} 批，换门 ${(swap * 100).toFixed(0)}%`);
if (turns.length > 100 && (swap < 0.4 || swap > 0.85)) note('攻方换门不像随机');
console.log(`最后一批：出阵 ${last.出阵} 次，守城 ${last.守城} 次`);
console.log(`跑了 ${runs} 场，问题 ${bad.size} 类`);
for (const [q, n] of [...bad].slice(0, 80)) console.log(q, '×' + n);
process.exit(bad.size ? 1 : 0);
