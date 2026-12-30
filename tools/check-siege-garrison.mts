/**
 * 攻城战城内房屋一半射箭、大小箭塔够数自检：用游戏同一套排版函数，大城全查、其余据点抽六分之一，各查三个年代。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-siege-garrison.mts
 */
const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { window: globalThis, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
    document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null },
    addEventListener() {}, removeEventListener() {}, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080, location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }) });
(globalThis as any).DOMParser = class { parseFromString() { return { body: { firstElementChild: null }, querySelectorAll: () => [] }; } };
const { strategicCityHtmlNative } = await import('../src/ui/scene13/Scene13StrategicCity.ts');

const { CITIES_V2 } = await import('../src/data/cities_v2.ts');
const { CITY_TOWERS, GREAT_TOWERS } = await import('../src/systems/siegeGarrison.ts');
const bad: string[] = []; let runs = 0, bare = 0;
for (const year of [-300, 700, 1450]) for (const c of CITIES_V2 as any[]) {
    const want = (CITY_TOWERS as Record<string, number>)[c.type];
    if (!want || c.type !== 'big_city' && Math.abs([...c.id].reduce((a: number, q: string) => a * 31 + q.charCodeAt(0) | 0, 7)) % 6) continue;
    const stack = strategicCityHtmlNative(c, { battleYear: year });
    if (!stack) continue;
    let great = 0, towers = 0, armed = 0, houses = 0, idleTowers = 0;
    for (const [, dir, rest] of stack.html.matchAll(/<img src="\/SUCAI_BUILDING\/([^/]+)\/preview\.png"([^>]*)/g)) {
        if (/_GATE_|WALL|PALISADE|FENCE/.test(dir)) continue;
        const idle = /data-decor-only/.test(rest);
        if (/TOWER|OUTPOST/.test(dir)) { towers++; if (/data-great/.test(rest)) great++; if (idle) idleTowers++; } else { houses++; if (!idle) armed++; }
    }
    const tag = `${c.name}@${year} ${c.type}`;
    runs++;
    if (Math.abs(armed - houses / 2) > 1) bad.push(`${tag} 射箭房屋 ${armed}/${houses}，不是一半`);
    if (idleTowers) bad.push(`${tag} 有 ${idleTowers} 座箭塔不射箭`);
    // 游牧营地本来就没有箭塔
    if (towers && great !== (GREAT_TOWERS as Record<string, number>)[c.type]) bad.push(`${tag} 大型箭塔 ${great} 座，应有 ${(GREAT_TOWERS as Record<string, number>)[c.type]} 座`);
    if (!towers) bare++; else if (towers < want) bad.push(`${tag} 箭塔 ${towers} 座，应有 ${want} 座`);
}
console.log(`查了 ${runs} 座次，无箭塔的营地 ${bare}，问题 ${bad.length}`);
for (const b of bad.slice(0, 40)) console.log(b);
process.exit(bad.length || !runs ? 1 : 0);
