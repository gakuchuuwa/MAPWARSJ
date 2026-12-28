/**
 * 离线画战术攻城战的城池（不开游戏）：用游戏同一套排版函数生成城池，再拿素材拼成一张图。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/city-layout-preview.mts <输出.png> <据点id[:随机种子][@年份]> ...
 */
import sharp from 'sharp';
import { existsSync, readFileSync } from 'node:fs';
import { tintMaskPixels } from '../src/systems/tinting/MaskTintPixels.ts';
import { HISTORICAL_FACTION_COLORS } from '../src/data/HistoricalFactionColors.ts';
import { resolveSiegeModPrefix } from '../src/systems/siegeCityPlans.ts';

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
const { strategicCityHtmlNative } = await import('../src/ui/scene13/Scene13StrategicCity.ts');
const { CITIES_V2: CITIES } = await import('../src/data/cities_v2.ts');

const [out, ...specs] = process.argv.slice(2);
const S = 0.42;   // 出图比例
const grass = await sharp('public/SUCAI_TERRAIN/gr2.png').resize({ width: 220 }).toBuffer();
const cache = new Map<string, Promise<{ buf: Buffer; w: number; h: number }>>();
const art = (src: string, w: number, flip: boolean, color?: string) => {
    const key = `${src}|${w}|${flip}|${color ?? ''}`;
    let p = cache.get(key);
    if (!p) {
        p = (async () => {
            let im = sharp('public' + src);
            if (color) {
                // MOD 单帧 preview 与 frames 等大。只给遮罩内的饰边上色，保留墙体原色和明暗。
                const base = await im.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
                const mask = await sharp('public' + src.replace('/preview.png', '/frames.pc.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
                const { width, height } = base.info;
                if (width !== mask.info.width || height !== mask.info.height) throw new Error(`势力色遮罩尺寸不符：${src}`);
                const rgb = parseInt(color.slice(1), 16);
                tintMaskPixels(new Uint8ClampedArray(base.data.buffer, base.data.byteOffset, base.data.length),
                    new Uint8ClampedArray(mask.data.buffer, mask.data.byteOffset, mask.data.length),
                    { r: rgb >> 16, g: rgb >> 8 & 255, b: rgb & 255 }, 0, 0);
                im = sharp(base.data, { raw: { width, height, channels: 4 } });
            }
            im = im.resize({ width: Math.max(1, w) });
            if (flip) im = im.flop();
            const { data, info } = await im.png().toBuffer({ resolveWithObject: true });
            return { buf: data, w: info.width, h: info.height };
        })();
        cache.set(key, p);
    }
    return p;
};

const tiles: Array<{ buf: Buffer; w: number; h: number }> = [];
for (const spec of specs) {
    const [rest, yearStr] = spec.split('@');
    const [id, seed] = rest.split(':');
    const battleYear = yearStr !== undefined && yearStr !== '' ? Number(yearStr) : undefined;
    const city = (CITIES as any[]).find((c) => c.id === id);
    if (!city) { console.log('没有这个据点', id); continue; }
    const mod = resolveSiegeModPrefix(city.buildingStyle, battleYear);
    let s = Number(seed ?? 1) || 1;
    Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const c = strategicCityHtmlNative(city, { battleYear, tournamentFort: city.type === 'pass' && !!process.env.FORT })!;
    const root = /width:(\d+)px;height:(\d+)px/.exec(c.html)!;
    const W0 = +root[1], H0 = +root[2], W = Math.round(W0 * S), H = Math.round(H0 * S);
    const layers: Array<{ z: number; n: number; input: Buffer; left: number; top: number }> = [];
    let n = 0;
    // 城寨在游戏里不铺城内地面
    if (city.type !== 'stockade') for (const m of c.html.matchAll(/<div class="city-ground-base" style="([^"]*?)background-image:url\(([^)]+)\)([^>]*)>/g)) {
        const z = +(/z-index:(\d+)/.exec(m[1])?.[1] ?? 5);
        const size = /background-size:([\d.]+)px ([\d.]+)px/.exec(m[3]);
        const svg = decodeURIComponent(/svg\+xml;utf8,([^)]+)\)/.exec(m[0])![1]);
        const mask = await sharp(Buffer.from(svg.replace('<svg ', `<svg width="${W}" height="${H}" `))).resize(W, H, { fit: 'fill' }).png().toBuffer();
        const tile = await sharp('public' + m[2]).resize(Math.max(8, Math.round(+(size?.[1] ?? 400) * S)), Math.max(8, Math.round(+(size?.[2] ?? 232) * S)), { fit: 'fill' }).toBuffer();
        const ground = await sharp({ create: { width: W, height: H, channels: 4, background: '#0000' } })
            .composite([{ input: tile, tile: true }, { input: mask, blend: 'dest-in' }]).png().toBuffer();
        layers.push({ z, n: n++, input: ground, left: 0, top: 0 });
    }
    for (const m of c.html.matchAll(/<img src="([^"]+)"[^>]*?width:([\d.]+)px;transform:translate\(calc\(-([\d.]+)% \+ (-?[\d.]+)px\),\s*calc\(-([\d.]+)% \+ (-?[\d.]+)px\)\)([^;]*);z-index:(-?\d+)/g)) {
        if (!existsSync('public' + m[1])) { console.log('缺素材', m[1]); continue; }
        const w = Math.round(+m[2] * S);
        const color = mod && m[1].startsWith(`/SUCAI_BUILDING/${mod}_`) ? HISTORICAL_FACTION_COLORS[city.factionId] : undefined;
        const a = await art(m[1], w, /scaleX\(-1\)/.test(m[7]), color);
        layers.push({ z: +m[8], n: n++, input: a.buf, left: Math.round(W / 2 - a.w * +m[3] / 100 + +m[4] * S), top: Math.round(H / 2 - a.h * +m[5] / 100 + +m[6] * S) });
    }
    // 摆设：取素材第一帧
    for (const p of (/data-props="([^"]+)"/.exec(c.html)?.[1] ?? '').split(';').filter(Boolean)) {
        const [asset, i, j, scale, flip, flat] = p.split(',');
        const [kind, name] = asset.includes(':') ? asset.split(':') : ['NATURE', asset];
        const [dir, act] = name.split('/');
        const base = `public/SUCAI_${kind}/${dir}`, meta = JSON.parse(readFileSync(`${base}/_meta.json`, 'utf8'));
        const frame = act || kind !== 'NATURE' ? 0 : Math.floor(Math.abs(+i * 13.7 + +j * 7.3)) % (meta.frames ?? 1);
        const d = act ? meta.move.dirs[act.split('_')[1]] : null;
        const [bw, bh, ax, ay] = d ? [d.fw, d.fh, d.hx, d.hy] : [meta.box_w, meta.box_h, meta.anchor_x, meta.anchor_y];
        const k = S * +scale, w = Math.round(bw * k);
        let im = sharp(await sharp(`${base}/${act ?? 'frames'}.png`).extract({ left: frame * bw, top: 0, width: bw, height: bh }).png().toBuffer()).resize({ width: w });
        if (+flip) im = im.flop();
        const x = (+i - +j) * 48, y = (+i + +j) * 24;
        layers.push({ z: +flat ? 1 : Math.round(1200 + y), n: n++, input: await im.png().toBuffer(), left: Math.round(W / 2 + x * S - (+flip ? bw - ax : ax) * k), top: Math.round(H / 2 + y * S - ay * k) });
    }
    layers.sort((a, b) => a.z - b.z || a.n - b.n);
    let im = await sharp({ create: { width: W, height: H, channels: 4, background: '#5b6b35' } })
        .composite([{ input: grass, tile: true }, ...layers.map(({ input, left, top }) => ({ input, left, top }))]).png().toBuffer();
    if (c.mirror) im = await sharp(im).flop().png().toBuffer();
    const yearTag = battleYear !== undefined ? ` @${battleYear}` : '';
    const label = Buffer.from(`<svg width="${W}" height="34"><rect width="${W}" height="34" fill="#000a"/><text x="10" y="24" font-size="20" fill="#fff" font-family="Microsoft YaHei">${city.name} ${city.type} ${city.buildingStyle ?? ''} #${seed ?? 1}${yearTag}</text></svg>`);
    im = await sharp(im).composite([{ input: label, left: 0, top: 0 }]).png().toBuffer();
    tiles.push({ buf: im, w: W, h: H });
    console.log(city.name, city.type, city.buildingStyle, `${W0}×${H0}`, layers.length);
}
const cols = Math.min(3, tiles.length), cw = Math.max(...tiles.map((t) => t.w)), rows = Math.ceil(tiles.length / cols);
const rowH = Array.from({ length: rows }, (_, r) => Math.max(...tiles.slice(r * cols, r * cols + cols).map((t) => t.h)));
await sharp({ create: { width: cw * cols, height: rowH.reduce((a, b) => a + b, 0), channels: 3, background: '#222' } })
    .composite(tiles.map((t, k) => ({ input: t.buf, left: (k % cols) * cw + ((cw - t.w) >> 1), top: rowH.slice(0, Math.floor(k / cols)).reduce((a, b) => a + b, 0) })))
    .jpeg({ quality: 88 }).toFile(out);
