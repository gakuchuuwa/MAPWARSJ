/** 战场大石头自检：普通石头池里没有比树高的，地标大石一张图最多两座、不挡交战、出在该出的地方。用法：npx tsx --import ./tools/sim-preload.mjs tools/check-giant-rocks.mts */
import { GIANT_ROCKS, MAX_GIANT_ROCKS, groundDecorTable } from '../src/ui/scene13/DecorFit';
import { existsSync } from 'node:fs';

const store = { getItem: () => null, setItem() {}, removeItem() {} };
const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
Object.assign(globalThis, { window: globalThis, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
  document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null }, addEventListener() {}, removeEventListener() {}, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080,
  location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }) });
const { Scene13WarLayer } = await import('../src/ui/Scene13WarLayer');
const { decloneBattlefieldRocks } = await import('../src/ui/scene13/Scene13CityLayout') as any;

const errors: string[] = [], fail = (s: string) => errors.push(s);
for (const [base, set] of Object.entries(groundDecorTable())) {
    if (!set.solid.length || set.solid.some(a => GIANT_ROCKS.has(a))) fail(`${base} 的普通石头里混进了大石头，或一种都没有`);
    if (set.landmark?.some(a => !GIANT_ROCKS.has(a))) fail(`${base} 的地标大石没登记`);
    for (const a of [...set.solid, ...set.landmark ?? []]) if (!existsSync(`public/SUCAI_NATURE/${a}/frames.png`)) fail(`没有这种石头的图：${a}`);
}
const run = (baseTerrain: string, lat: number, lng: number, asset: string) => {
    const at = (i: number) => ({ asset, frame: i, x: 500 + (i % 8) * 1200, y: 300 + Math.floor(i / 8) * 900, lift: i % 5, flip: false });
    const L: any = {
        decorSprites: Array.from({ length: 40 }, (_, i) => at(i)), environmentPlan: { baseTerrain }, centerLat: lat, centerLng: lng, sceneSeason: 0,
        worldCX: 5000, worldCY: 2500, spawns: [{ f: 0, x: 2500, y: 2500 }, { f: 1, x: 7500, y: 2500 }],
        attackSpots: Scene13WarLayer.prototype.attackSpots, defenderCityRecord: () => undefined, ensureNatureAsset: () => undefined,
    };
    decloneBattlefieldRocks.call(L);
    const giants = L.decorSprites.filter((s: any) => GIANT_ROCKS.has(s.asset));
    if (L.decorSprites.length !== 40) fail(`石头少了：${baseTerrain}`);
    if (giants.length > MAX_GIANT_ROCKS) fail(`大石头太多：${baseTerrain} ${giants.length}`);
    if (giants.some((s: any) => s.x > 1800 && s.x < 8200 && Math.abs(s.y - 2500) * 1.5 < 700)) fail(`大石头立在交战线上：${baseTerrain}`);
    return giants.length;
};
if (run('des', 30, 45, 'ROCK_FORMATION3') !== MAX_GIANT_ROCKS) fail('沙漠里该留两座风蚀岩');
if (run('rck', 29, 110, 'ROCK_PILLAR') !== MAX_GIANT_ROCKS) fail('张家界一带该留两座石柱');
if (run('rck', 46, 8, 'ROCK_PILLAR') !== 0) fail('阿尔卑斯出了张家界的石柱');
console.log(errors.length ? errors.map(e => `✗ ${e}`).join('\n') : '全部合格');
process.exitCode = errors.length ? 1 : 0;
