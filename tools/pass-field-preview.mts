/**
 * 离线画关隘的整个战场（不开游戏）：真实的开战布阵、山水轮廓、地形高程、关城排版，拼成一张俯视图；树木、大山模型、村落不画。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/pass-field-preview.mts <输出.png> <据点id[@年份][:敌军从哪个方位来，度，正北 0 顺时针]> ...
 * 输出写成 check 时不出图，把 58 座关隘 × 八个来向都布一遍阵，核对阵位、营寨、水面、出图。
 */
import sharp from 'sharp';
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
const { Scene13GroundLayerGL } = await import('../src/ui/scene13/Scene13GroundLayerGL') as any;
const { strategicCityHtmlNative } = await import('../src/ui/scene13/Scene13StrategicCity');
const { passGateOf, GATE_HALF } = await import('../src/systems/passGate');
const { getFactionIdOfGeneral } = await import('../src/data/FactionGenerals') as any;
console.warn = () => {}; console.info = () => {};
let seed = 1; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const L = new Scene13WarLayer();
Object.assign(L, { canvas: node(), ctx: ctx(), attach() {}, restoreStrategyMap() {}, prepareEntryFade() {} });
const N = 120, V = N + 1, VIEW_W = 5120, VIEW_H = 2856;
const begin = (c: any, year: number, deg: number): void => {
    const t = deg * Math.PI / 180;
    L.start({ attackerRegion: 'WEI', defenderRegion: 'WEI', attackerFactionId: getFactionIdOfGeneral('ming_d_zhudi'), defenderFactionId: 'song', attackerGeneralId: 'ming_d_zhudi', attackerTroops: 30000, defenderTroops: 28000, battleType: 'siege',
        defenderCityId: c.id, defenderCityType: c.type, defenderCityLat: c.lat, defenderCityLng: c.lng, centerLat: c.lat, centerLng: c.lng, attackerFromLat: c.lat + Math.cos(t), attackerFromLng: c.lng + Math.sin(t), battleYear: year });
};
/** 高程：只借游戏的地形函数，不建画布 */
const terrain = (c: any): { elev: Float32Array; wet: Float32Array } => {
    const S = L.gateShape, g = Object.create(Scene13GroundLayerGL.prototype), wet = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) wet[y * N + x] = S.water(x + 0.5 - 60, y + 0.5 - 60) <= 0 ? 1 : 0;
    Object.assign(g, { N, cornerElev: new Float32Array(V * V), smoothWater: wet, data: { elev: new Float32Array(N * N) }, applySeedNoiseOffset() {}, updateCornerLight() {} });
    g.flattenGateValley(S, c.id, L.defenderPassRoadDir, L.passGate.low, GATE_HALF.cross * Math.SQRT1_2);
    return { elev: g.cornerElev, wet };
};
const [out, ...specs] = process.argv.slice(2);
if (out === 'check') {
    const bad = new Map<string, number>(), note = (k: string): void => { bad.set(k, (bad.get(k) ?? 0) + 1); };
    const all = (CITIES_V2 as any[]).filter((c) => passGateOf(c.id)); let runs = 0, worst = 0, gap = Infinity, small = 0; const steep: number[] = [];
    for (const c of all) for (let d = 0; d < 8; d++) {
        seed = 3 + runs++; begin(c, 1450, d * 45);
        const tag = c.name, S = L.gateShape, X = L.worldCX, Y = L.worldCY;
        if (!L.siegeCamp || !S) { note(tag + ' 没排出两处阵地'); continue; }
        if (L.siegeCamp.half < 7) small++;
        const wetAt = (x: number, y: number): boolean => S.water((x - X) / 96, (y - Y) / 48) <= 1, edge = (x: number, y: number): number => S.edge((x - X) / 96, (y - Y) / 48);
        for (const m of L.men) {
            if (Math.abs(m.x - X) > VIEW_W || Math.abs(m.y - Y) > VIEW_H) note(tag + ' 首批兵出远景');
            if (wetAt(m.x, m.y)) note(tag + ' 首批兵在水里');
            if (m.f === 0 && edge(m.x, m.y) > 0) note(tag + ' 攻方首批在山上');
            const a = (m.x - X) / 96 + (m.y - Y) / 48, b = (m.y - Y) / 48 - (m.x - X) / 96;
            if (Math.abs(a) < L.deCity.halfA + 0.5 && Math.abs(b) < L.deCity.halfB + 0.5) note(tag + ' 首批兵压在城里');
        }
        const turns = L.spawns.find((p: any) => p.f === 0).sites.map((t: any) => t.turn), D = [0, 1].map((k) => L.defOutsideBase(k));
        for (const k of [0, 1]) { gap = Math.min(gap, Math.hypot(D[k].x - turns[k].base.x, D[k].y - turns[k].base.y)); steep.push(Math.abs(Math.asin(turns[k].fwd.y)) * 180 / Math.PI); if (wetAt(turns[k].base.x, turns[k].base.y)) note(tag + ' 攻方阵心在水里'); }
        const cp = L.siegeCamp; for (const [i, j] of [[1, 0], [-1, 0], [0, 0.5], [0, -0.5]]) if (wetAt(X + cp.x + i * cp.half * 96, Y + cp.y + j * cp.half * 96)) note(tag + ' 营寨泡水');
        for (const k of [0, 1]) if ((cp.x + X - turns[k].base.x) * turns[k].fwd.x + (cp.y + Y - turns[k].base.y) * turns[k].fwd.y > 1000) note(tag + ' 营寨挡在两军中间');
        if (L.men.some((m: any) => Math.abs(m.x - X - cp.x) / 96 + Math.abs(m.y - Y - cp.y) / 48 < cp.half + 0.3)) note(tag + ' 首批兵在营里');
        if (Math.abs(cp.x) + cp.half * 96 > VIEW_W || Math.abs(cp.y) + cp.half * 48 > VIEW_H) note(tag + ' 营寨出远景');
        let wet = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (S.water(x - 59.5, y - 59.5) <= 0) wet++;
        worst = Math.max(worst, wet / N / N);
        for (let u = -27; u <= 27; u += 3) for (let v = -15; v <= 15; v += 3) { const [a, b] = L.passGate.axis === 'a' ? [u, v] : [v, u]; if (S.edge((a - b) / 2, (a + b) / 2) > 0) note(tag + ' 城墙压到山或水'); }
    }
    console.log(`${all.length} 座 × 8 向 ${runs} 场；两军阵心最近 ${gap.toFixed(0)}px；阵向最陡 ${Math.max(...steep).toFixed(0)} 度；水面最多占 ${(worst * 100).toFixed(0)}%；扎小营 ${small} 场；问题 ${bad.size} 类`);
    for (const [q, n] of [...bad].slice(0, 40)) console.log(q, '×' + n);
    process.exit(bad.size ? 1 : 0);
}
const K = 0.16, W = Math.round(VIEW_W * 2 * K), H = Math.round(VIEW_H * 2 * K), ELEV = 24;
const tile = async (f: string) => { const { data, info } = await sharp('public/SUCAI_TERRAIN/' + f + '.png').removeAlpha().raw().toBuffer({ resolveWithObject: true }); return (x: number, y: number, k: number): number => data[((Math.floor(y) % info.height + info.height) % info.height * info.width + (Math.floor(x) % info.width + info.width) % info.width) * info.channels + k]; };
const grass = await tile('gr2'), rock = await tile('ds5'), sheets: Buffer[] = [];
for (const spec of specs) {
    const [rest, deg = '270'] = spec.split(':'), [id, year = '1450'] = rest.split('@'), c = (CITIES_V2 as any[]).find((q) => q.id === id);
    begin(c, +year, +deg);
    const { elev } = terrain(c), S = L.gateShape, buf = Buffer.alloc(W * H * 3, 20);
    const at = (gx: number, gy: number): number => { const x = Math.max(0, Math.min(N - 0.001, gx)), y = Math.max(0, Math.min(N - 0.001, gy)), i = Math.floor(x), j = Math.floor(y), s = x - i, t = y - j, o = j * V + i; return (elev[o] * (1 - s) + elev[o + 1] * s) * (1 - t) + (elev[o + V] * (1 - s) + elev[o + V + 1] * s) * t; };
    for (let px = 0; px < W; px++) for (let py = -40; py < H + 60; py += 0.5) {
        const wx = px / K - VIEW_W, wy = py / K - VIEW_H, gx = wx / 96 + 60, gy = wy / 48 + 60, e = at(gx, gy), sy = Math.round(py - e * ELEV * K);
        if (sy < 0 || sy >= H) continue;
        const d = S.water(gx - 60, gy - 60), hill = Math.min(1, e / 7), slope = (at(gx + 0.5, gy) - at(gx - 0.5, gy)) * 0.30 + (at(gx, gy + 0.5) - at(gx, gy - 0.5)) * -0.22, light = Math.max(0.5, Math.min(1.4, 1 + slope + e * 0.02));
        for (let k = 0; k < 3; k++) buf[(sy * W + px) * 3 + k] = d <= 0 ? [46, 92, 112][k] + (Math.sin(wx / 90 + wy / 40) * 4) : d <= 1 ? [186, 170, 126][k] : Math.min(255, (grass(wx, wy * 2, k) * (1 - hill * 0.6) + rock(wx, wy * 2, k) * hill * 0.6) * light);
    }
    const html = strategicCityHtmlNative({ ...c, latitude: c.lat, longitude: c.lng }, { battleYear: +year })!.html, layers: any[] = [], C = L.deCityCenter;
    const pieces = (html.match(/<img[^>]*>/g) ?? []).flatMap((t) => { const src = /src="(\/SUCAI_BUILDING[^"]*)"/.exec(t)?.[1], w = /width:([\d.]+)px/.exec(t)?.[1], m = /translate\(calc\(-([\d.]+)% \+ (-?[\d.]+)px\),\s*calc\(-([\d.]+)% \+ (-?[\d.]+)px\)\)/.exec(t); return src && w && m ? [{ src, w: +w, px: +m[1], x: +m[2], py: +m[3], y: +m[4], flip: /scaleX\(-1\)/.test(t) }] : []; }).sort((p, q) => p.y - q.y);
    const g = L.passGate, [ha, hb] = [L.deCity.halfA, L.deCity.halfB], P = (a: number, b: number): string => `${((C.x - L.worldCX + (a - b) * 48 + VIEW_W) * K).toFixed(1)},${((C.y - L.worldCY + (a + b) * 24 + VIEW_H) * K).toFixed(1)}`;
    const sv = (body: string): any => ({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${body}</svg>`), left: 0, top: 0 });
    layers.push(sv(`<polygon points="${P(ha, hb)} ${P(-ha, hb)} ${P(-ha, -hb)} ${P(ha, -hb)}" fill="#a08a66" fill-opacity=".85"/>`));
    for (const p of pieces) {
        const w = Math.max(1, Math.round(p.w * K)); let im = sharp('public' + p.src).resize({ width: w }); if (p.flip) im = im.flop();
        const { data, info } = await im.png().toBuffer({ resolveWithObject: true });
        const wx = C.x - L.worldCX + p.x, wy = C.y - L.worldCY + p.y;
        const left = Math.round((wx + VIEW_W) * K - w * p.px / 100), top = Math.round((wy + VIEW_H - at(wx / 96 + 60, wy / 48 + 60) * ELEV) * K - info.height * p.py / 100);
        if (left >= 0 && top >= 0 && left + info.width <= W && top + info.height <= H) layers.push({ input: data, left, top });
    }
    const X = (x: number): string => ((x - L.worldCX + VIEW_W) * K).toFixed(1), Y = (y: number): string => ((y - L.worldCY + VIEW_H) * K).toFixed(1), cp = L.siegeCamp, first = L.sitePick;
    const block = (B: any, f: number, on: boolean): string => { const ps = L.spawns.filter((p: any) => p.f === f), xs = ps.map((p: any) => f ? [p.outFwd, p.outSide] : (() => { const T = p.sites[0]; return [(T.x - T.turn.base.x) * T.turn.fwd.x + (T.y - T.turn.base.y) * T.turn.fwd.y, (T.x - T.turn.base.x) * T.turn.side.x + (T.y - T.turn.base.y) * T.turn.side.y]; })()); const a1 = Math.max(...xs.map((q: any) => q[0])) + 40, a0 = Math.min(...xs.map((q: any) => q[0])) - 200, l1 = Math.max(...xs.map((q: any) => Math.abs(q[1]))) + 160;
        return `<polygon points="${[[a1, l1], [a1, -l1], [a0, -l1], [a0, l1]].map(([a, l]) => X(B.x + B.fwd.x * a + B.side.x * l) + ',' + Y(B.y + B.fwd.y * a + B.side.y * l)).join(' ')}" fill="${f ? '#2c6fd6' : '#d63a2c'}" fill-opacity="${on ? 0.6 : 0.22}" stroke="#fff" stroke-width="1.5"/>`; };
    let body = ''; for (const k of [0, 1]) { const T = L.spawns.find((p: any) => p.f === 0).sites[k].turn, D = L.defOutsideBase(k), to = L.siegeLanes[k].to; body += `<line x1="${X(T.base.x)}" y1="${Y(T.base.y)}" x2="${X(to.x)}" y2="${Y(to.y)}" stroke="#fff" stroke-width="2" stroke-dasharray="8 6"/>` + block({ x: T.base.x, y: T.base.y, fwd: T.fwd, side: T.side }, 0, k === first) + block(D, 1, k === first); }
    if (cp) { const r = cp.half * 96, x = L.worldCX + cp.x, y = L.worldCY + cp.y; body += `<polygon points="${X(x - r)},${Y(y)} ${X(x)},${Y(y - r / 2)} ${X(x + r)},${Y(y)} ${X(x)},${Y(y + r / 2)}" fill="#6b4a1f" fill-opacity=".8" stroke="#fff" stroke-width="1.5"/>`; }
    body += `<rect width="250" height="34" fill="#000" fill-opacity=".6"/><text x="10" y="24" font-size="20" fill="#fff" font-family="Microsoft YaHei">${c.name}　公元 ${year} 年</text>`;
    layers.push(sv(body));
    sheets.push(await sharp(buf, { raw: { width: W, height: H, channels: 3 } }).composite(layers).png().toBuffer());
    console.log(c.name, g, '阵地', !!cp, '城件', pieces.length);
}
await sharp({ create: { width: W, height: (H + 8) * sheets.length, channels: 3, background: '#111' } }).composite(sheets.map((input, i) => ({ input, left: 0, top: i * (H + 8) }))).png().toFile(out);
process.exit(0);
