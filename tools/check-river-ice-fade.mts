/**
 * 江河换季封冻的逐帧重画自检（离线，假时钟、假画布，不开画面）：
 *   ① 换季走完必须停下；② 同一时刻只许有一条逐帧循环；③ 战术画面盖住地图时不许画；④ 每帧限时；⑤ 停下时每块瓦片都画到了位。
 * 起因：2026-12-29 查出换季循环停不下来、越开越多、战斗中也照画，见 docs/03-runtime/lag-casebook.md 案例 U。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-river-ice-fade.mts
 */
let now = 0, rafSeq = 0;
let rafs = new Map<number, () => void>();
const timers: { fn: () => void; every: number; next: number }[] = [];
let paints = 0, PAINT_MS = 0.4;
const paint = (): void => { paints++; now += PAINT_MS; };
const ctx2d = (): any => ({ clearRect() {}, putImageData: paint, drawImage: paint, globalAlpha: 1 });
const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {} }, getContext: ctx2d, appendChild() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, isConnected: true });
const g = globalThis as any;
Object.defineProperty(g, 'navigator', { value: { userAgent: '', platform: '' }, configurable: true });
Object.defineProperty(g, 'performance', { value: { now: () => now }, configurable: true });
Object.assign(g, {
    window: g, screen: {}, devicePixelRatio: 1, location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] },
    addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), Image: class {},
    Worker: class { postMessage() {} terminate() {} }, ImageData: class {}, createImageBitmap: async () => ({ close() {} }),
    requestAnimationFrame: (fn: () => void) => { rafs.set(++rafSeq, fn); return rafSeq; }, cancelAnimationFrame: (id: number) => { rafs.delete(id); },
    setInterval: (fn: () => void, every: number) => { timers.push({ fn, every, next: now + every }); return timers.length; }, clearInterval() {},
});
const { RiverOverlayLayer } = await import('../src/map/RiverOverlayLayer');

// 假的季节钟：一季 15 秒，只有战略地图在走时才前进
let clock = 0; const DUR = 15;
const container = node();
g.game = { timeSystem: { getYear: () => 0, getDisplaySeason: () => Math.floor(clock / DUR) & 3, getDisplayNextSeason: () => (Math.floor(clock / DUR) + 1) & 3, getDisplayTimeToNextSeason: () => DUR - clock % DUR } };
const layer = new RiverOverlayLayer({ painted: true }) as any;
layer._map = { getContainer: () => container };
layer._tiles = Object.fromEntries(Array.from({ length: 80 }, (_, i) => [i, { coords: { x: i, y: 100, z: 9 }, el: Object.assign(node(), { _waterEntry: { imgData: {}, winter: {}, waves: null, ripples: null } }) }]));
layer.startPaintedWatch();

let worstMs = 0, worstLoops = 0;
/** 走 sec 秒画面；run = 战略时钟是否在走 */
async function play(sec: number, run: boolean, fps = 30): Promise<{ paints: number; worstMs: number; loops: number }> {
    const from = paints; let ms = 0, loops = 0;
    for (let n = 0; n < sec * fps; n++) {
        const start = now;
        if (run) clock += 1 / fps;
        for (const t of timers) if (now >= t.next) { t.next = now + t.every; t.fn(); }
        const due = [...rafs.values()]; rafs = new Map();
        loops = Math.max(loops, due.length);
        for (const fn of due) fn();
        ms = Math.max(ms, now - start);
        now = Math.max(now, start + 1000 / fps);
        await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
    }
    worstMs = Math.max(worstMs, ms); worstLoops = Math.max(worstLoops, loops);
    return { paints: paints - from, worstMs: ms, loops };
}
const bad: string[] = [];
const say = (name: string, r: { paints: number; worstMs: number; loops: number }): void => console.log(`${name}：画了 ${r.paints} 次，单帧最多 ${r.worstMs.toFixed(0)} 毫秒，同时 ${r.loops} 条循环`);
say('春夏秋（不结冰）', await play(39, true));
say('秋→冬换季 6 秒', await play(6.5, true));
const winter = await play(8, true); say('入冬以后 8 秒（应为 0）', winter);
if (winter.paints) bad.push('换季走完还在重画');
clock = 57.5; await play(0.3, true);                       // 冬→春换到一半时开战
container.style.visibility = 'hidden';
const battle = await play(20, false); say('换季半途开战，地图被盖住 20 秒（应为 0）', battle);
if (battle.paints) bad.push('战术画面盖住地图还在重画');
container.style.visibility = '';
say('打完回来', await play(4, true));
const spring = await play(20, true); say('开春以后 20 秒（应为 0）', spring);
if (spring.paints) bad.push('打完回来停不下来');
const off = Object.values(layer._tiles as Record<string, any>).filter(t => t.el._iceAt !== 0).length;
if (off) bad.push(`停下时还有 ${off} 块瓦片没画到位`);
if (worstLoops > 1) bad.push(`同时开了 ${worstLoops} 条循环`);
if (worstMs > 6) bad.push(`单帧重画 ${worstMs.toFixed(0)} 毫秒，超过限时`);
console.log(bad.length ? `不合格：${bad.join('；')}` : '全部合格');
process.exit(bad.length ? 1 : 0);
