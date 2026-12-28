/** 离线自检用的浏览器空壳：只为能载入带界面、地图的模块。放在第一行 import。 */
const node = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, getContext: () => null, appendChild() {}, append() {}, remove() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, {
    window: globalThis, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
    document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null },
    addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080,
    location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }),
});
