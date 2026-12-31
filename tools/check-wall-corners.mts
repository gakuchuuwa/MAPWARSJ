/**
 * 城角归段自检：用游戏同一套排版函数排出真实城池（各类城 × 各种建筑样式，外加晋级赛要塞），按素材锚点算出每节墙的位置，走真实的 bindWallSections。
 *   · 城角、城垛都归进挨着的那段城墙；砍城角就是砍这段墙；门破了它跟着一起塌、放行；不连累别的墙段。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-wall-corners.mts
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// 浏览器空壳：只为能载入排版模块
const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, {
    window: globalThis, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
    document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null },
    addEventListener() {}, removeEventListener() {}, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080,
    location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }),
});
(globalThis as any).DOMParser = class { parseFromString() { return { body: { firstElementChild: null }, querySelectorAll: () => [] }; } };
(globalThis as any).DOMParser = class { parseFromString() { return { body: { firstElementChild: null }, querySelectorAll: () => [] }; } };
const { strategicCityHtmlNative, pieceKind } = await import('../src/ui/scene13/Scene13StrategicCity.ts');
const { Scene13WarLayer } = await import('../src/ui/Scene13WarLayer') as any;
const { hitBuilding, bindWallSections } = await import('../src/ui/scene13/Scene13CityFight') as any;
const { WALL_GATE_STATS } = await import('../src/ui/scene13/Scene13UnitTables');
const { CITIES_V2 } = await import('../src/data/cities_v2.ts');
const isPost = (b: any): boolean => /_POST|CORNER/.test(b.sprite.asset);
const metas = new Map<string, any>(), metaOf = (d: string): any => { if (!metas.has(d)) metas.set(d, JSON.parse(readFileSync(`public/SUCAI_BUILDING/${d}/_meta.json`, 'utf8'))); return metas.get(d); };

const picks = new Map<string, any>();
for (const c of CITIES_V2 as any[]) {
    const k = `${c.type}${c.branch === '险要关隘' ? '·关隘' : ''}`;
    picks.has(`${k} ${c.buildingStyle}`) || picks.set(`${k} ${c.buildingStyle}`, [c, false]);
    if (c.type === 'pass') picks.has(`晋级赛要塞 ${c.buildingStyle}`) || picks.set(`晋级赛要塞 ${c.buildingStyle}`, [c, true]);
}
const sum = new Map<string, { 城: number; 城角: number; 没归段: number; 实塌: number }>(), wrong = new Map<string, string>();
const miss = (what: string, who: string): void => { wrong.has(what) || wrong.set(what, who); };
let seed = 5;
Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
for (const [tag, [c, fort]] of picks) {
    const C = strategicCityHtmlNative(c, { battleYear: 1200, tournamentFort: fort });
    if (!C) continue;
    const L = new Scene13WarLayer(), kind = tag.split(' ')[0];
    Object.assign(L, { battleType: 'siege', defenderCityType: c.type, playBattleSound() {}, spawnFx() {}, camera: { focus() {} }, userInteractingTimer: 1 });
    for (const m of C.html.matchAll(/<img src="\/SUCAI_BUILDING\/([^"\/]+)\/[^"]*"([^>]*?)width:([\d.]+)px;transform:translate\(calc\(-([\d.]+)% \+ (-?[\d.]+)px\),\s*calc\(-([\d.]+)% \+ (-?[\d.]+)px\)\)([^;]*);/g)) {
        const [dir, w] = [m[1], +m[3]], pk = pieceKind(dir);
        if (pk === 'building' || /data-wing="1"/.test(m[0])) continue;
        const meta = metaOf(dir), k = w / meta.box_w, flip = /scaleX\(-1\)/.test(m[8]), left = -w * +m[4] / 100 + +m[5], top = -meta.box_h * k * +m[6] / 100 + +m[7];
        const x = (left + (flip ? w - meta.anchor_x * k : meta.anchor_x * k)) * (C.mirror ? -1 : 1), y = top + meta.anchor_y * k;
        const wood = /PALISADE|FENCE/.test(dir), key = pk === 'gate' ? 'STONE_GATE' : wood ? 'WOOD_WALL' : dir.includes('FORTIFIED') ? 'FORTIFIED_WALL' : 'STONE_WALL';
        const hp = WALL_GATE_STATS[pk === 'gate' && wood ? 'WOOD_WALL' : pk === 'gate' && dir.includes('FORTIFIED') ? 'FORTIFIED_GATE' : key].hp;
        L.wallGates.push({ f: 1, key, x: L.worldCX + x, y: L.worldCY + y, hp, maxHp: hp, claims: 0, claimsNext: 0, atkNext: 0, atkers: 0, linked: true, rubbleAsset: 'X_RUBBLE', sprite: { asset: 'BUILDING:' + dir, x: L.worldCX + x, y: L.worldCY + y, obstruction: { x: 0.95, y: 0.95 }, obstructionDisabled: false } });
    }
    bindWallSections.call(L);
    const posts = L.wallGates.filter(isPost), loose = posts.filter((b: any) => !b.section), q = sum.get(kind) ?? { 城: 0, 城角: 0, 没归段: 0, 实塌: 0 };
    q.城++; q.城角 += posts.length; q.没归段 += loose.length; sum.set(kind, q);
    if (!L.wallGates.some((b: any) => b.key === 'STONE_GATE')) miss('没认出城门', tag);
    if (loose.length) miss('城角没归段', `${tag} ${c.id} ${loose.length}/${posts.length}`);
    for (const sec of new Set<any>(posts.map((b: any) => b.section).filter(Boolean))) {
        const own = sec.members.filter(isPost), others = L.wallGates.filter((b: any) => b.section !== sec && b.hp > 0);
        const before = sec.gate.hp;
        L.battleSec += 1; hitBuilding.call(L, own[0], 1); L.battleSec += 2; hitBuilding.call(L, own[0], 50);   // 头一下有保底时间，不掉血
        if (sec.gate.hp >= before) miss('砍城角没扣到这段墙的血', tag);
        L.battleSec += 300; hitBuilding.call(L, own[0], 1e9);
        if (sec.gate.hp > 0 || own.some((b: any) => !b.sprite.obstructionDisabled || b.hp > 0)) miss('门破了城角没一起塌', tag);
        if (own.some((b: any) => !L.pendingWallFalls.some((p: any) => p.b === b))) miss('城角没排进倒塌', tag);
        if (others.some((b: any) => b.hp <= 0)) miss('连累了别的墙段', tag);
        q.实塌 += own.length;
    }
}
for (const [k, q] of sum) console.log(k, JSON.stringify(q));
console.log([...wrong].map(([k, w]) => `${k}：${w}`).join('\n'));
assert.ok([...sum.values()].reduce((n, q) => n + q.城角, 0) > 100, '没量到城角，量具有问题');
assert.equal(wrong.size, 0);
console.log('全部合格');
