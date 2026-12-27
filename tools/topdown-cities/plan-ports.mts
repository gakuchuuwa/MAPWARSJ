/**
 * 给每座历史港口（isPort）定码头：朝哪边、离城心多远，写出：
 *   - tools/topdown-cities/ports.json                  给 bake-ports.mjs 用
 *   - src/data/paintedPorts.generated.ts               给游戏摆放用
 * 海面用游戏同一份数据判（ESRI 水面掩膜且海拔不高于 0），所以河、湖边不会冒出码头（主人 2026-11-10「不要在河上放港口，一律放海边」）。
 * 用法：npm run port:paint-plan（瓦片存在系统临时目录，第二次跑不再下载）；接着 npm run port:paint 出图。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { GameConfig } from '../../src/config/GameConfig';
import { CITIES_V2 } from '../../src/data/cities_v2';
import { CITY_FOUNDED_YEAR } from '../../src/data/cityFoundedYears';
import { CITY_TYPE_BY_ERA } from '../../src/data/cityTypeByEra';
import { PAINTED_CITY_DIM } from '../../src/data/paintedCitiesManifest.generated';
import { isOpenOcean } from '../../src/world/land-sea/openOcean';
import { buildWaterMask } from '../../src/world/land-sea/WaterMask';
// @ts-ignore 画图脚本没有类型声明
import { CULTURES } from './cultures.mjs';
// @ts-ignore 同上
import { PORT_DIM } from './harbor.mjs';

const LETTER: Record<string, string> = { big_city: 'b', medium_city: 'm', small_city: 's', stockade: 'c', pass: 'p' };
const tierOf = (type: string) => type === 'big_city' || type === 'medium_city' ? 'l' : 's';
const CACHE = join(tmpdir(), 'mapwar-port-tiles'); mkdirSync(CACHE, { recursive: true });
const toPx = (lat: number, lng: number): [number, number] => { const s = Math.sin(lat * Math.PI / 180); return [(lng + 180) / 360 * 131072, (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 131072]; };
const ports = CITIES_V2.filter(c => c.isPort && c.buildingStyle !== 'MONGOL').map(c => ({ c, p: toPx(c.lat, c.lng) })), all = CITIES_V2.map(c => ({ c, p: toPx(c.lat, c.lng) }));

// ── 海面瓦片 ──
const WIN = 170, need = new Set<string>(), sea = new Map<string, Uint8Array>();
for (const { p } of ports) for (let y = Math.floor((p[1] - WIN) / 256); y <= Math.floor((p[1] + WIN) / 256); y++) for (let x = Math.floor((p[0] - WIN) / 256); x <= Math.floor((p[0] + WIN) / 256); x++) need.add(`${(x + 512) % 512}/${y}`);
const load = async (kind: string, x: string, y: string) => {
    const f = join(CACHE, `${kind}_${x}_${y}`), url = kind === 'dem' ? `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/9/${x}/${y}.png` : `https://server.arcgisonline.com/ArcGIS/rest/services/World_Shaded_Relief/MapServer/tile/9/${y}/${x}`;
    if (!existsSync(f)) for (let t = 0; ; t++) { try { const r = await fetch(url, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(String(r.status)); writeFileSync(f, Buffer.from(await r.arrayBuffer())); break; } catch (e) { if (t >= 3) throw e; } }
    return new Uint8ClampedArray(await sharp(readFileSync(f)).ensureAlpha().raw().toBuffer());
};
const queue = [...need]; let failed = 0;
await Promise.all(Array.from({ length: 12 }, async () => { for (let k = queue.pop(); k; k = queue.pop()) { const [x, y] = k.split('/'); try { const [d, w] = await Promise.all([load('dem', x, y), load('water', x, y)]), m = buildWaterMask(w, 65536), o = new Uint8Array(65536); for (let i = 0; i < 65536; i++) o[i] = m[i] && d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768 <= 0 ? 1 : 0; sea.set(k, o); } catch { failed++; } } }));
const isSea = (x: number, y: number) => { x = ((Math.floor(x) % 131072) + 131072) % 131072; y = Math.floor(y); const t = sea.get(`${x >> 8}/${y >> 8}`); return !!t && t[(y & 255) * 256 + (x & 255)] === 1; };

// ── 逐座选方位 ──
interface Placed { dir: number; coast: number; start: number; sea: number }
const wallR = (span: number, a: number) => { const x = span / 2, y = span / 2 * .88; return x * y / Math.hypot(y * Math.cos(a), x * Math.sin(a)); };
/** narrow：海湾、水道窄的港口（卑尔根、厦门这类）放宽一档再找 */
function place(c: (typeof ports)[0]['c'], p: [number, number], narrow = false): Placed | null {
    if (!isOpenOcean(c.lat, c.lng)) return null;
    const span = PAINTED_CITY_DIM[LETTER[c.type]].span, D = PORT_DIM[tierOf(c.type)], near = all.filter(o => o.c.id !== c.id && Math.abs(o.p[0] - p[0]) < 190 && Math.abs(o.p[1] - p[1]) < 190);
    let best: Placed | null = null, cost = Infinity;
    for (let dir = 0; dir < 16; dir++) {
        const a = dir / 16 * Math.PI * 2, C = Math.cos(a), S = Math.sin(a), at = (u: number, v = 0) => isSea(p[0] + C * u - S * v, p[1] + S * u + C * v), wr = wallR(span, a);
        // 从城心往外走，到「往后二十来像素全是海」的地方就是岸线
        const run = narrow ? 9 : 22; let coast = -1; for (let r = 0; r <= wr + 48; r++) { let n = 0; for (let k = 1; k <= run; k++) if (at(r + k)) n++; if (at(r) && n >= run - 1) { coast = r; break; } } if (coast < 0) continue;
        const start = Math.max(coast, wr - 2); let wet = 0, tot = 0, dry = 0, dt = 0;
        for (let u = 3; u <= D.len + 8; u += 2) for (let v = -D.hw; v <= D.hw; v += 2) { tot++; if (at(start + u, v)) wet++; }
        if (start - 8 > wr) for (let u = -9; u <= -2; u++) for (let v = -D.hw + 2; v <= D.hw - 2; v += 2) { dt++; if (!at(start + u, v)) dry++; }
        const f = wet / tot, land = dt ? dry / dt : 1; if (f < (narrow ? .26 : .42)) continue;
        let q = (start - wr) * .9 + (1 - f) * 90 + (1 - land) * 34;
        q += Math.max(0, S - .5) * 16;                                  // 正南压着城名
        if (C > -.2 && S < -.55) q += 7;                                 // 正北、东北被旗子挡住
        const mx = p[0] + C * (start + D.len / 2), my = p[1] + S * (start + D.len / 2); for (const o of near) { const d = Math.hypot(o.p[0] - mx, o.p[1] - my) - PAINTED_CITY_DIM[LETTER[o.c.type]].span / 2 - D.len; if (d < 0) q += -d * 2.5; }
        if (q < cost) { cost = q; best = { dir, coast, start, sea: f }; }
    }
    return best;
}
const rows: string[] = [], jobs = new Map<string, object>(), none: string[] = [], thin: string[] = [];
for (const { c, p } of ports) {
    const r = place(c, p) ?? place(c, p, true); if (!r) { none.push(c.name); continue; } if (r.sea < .7) thin.push(`${c.name}${Math.round(r.sea * 100)}`);
    rows.push(`    ${c.id}: [${r.dir}, ${r.coast}],`);
    const cul = c.buildingStyle ?? '', turn = CULTURES[cul]?.era as number | undefined, spans = CITY_TYPE_BY_ERA[c.id] ?? [], use = new Set<string>();
    use.add(tierOf(c.type) + 'l');
    // 与城图一致，首段城级之前已显示的据点也要备齐原城级的早期码头。
    const start = Math.max(GameConfig.TIME.TIMELINE_START_YEAR, CITY_FOUNDED_YEAR[c.id]);
    if (turn !== undefined && (!spans.length || (start < turn && start < spans[0][0]))) use.add(tierOf(c.type) + 'e');
    spans.forEach(([from, t], i) => { if (turn !== undefined && from < turn) use.add(tierOf(t) + 'e'); if (turn === undefined || (spans[i + 1]?.[0] ?? Infinity) > turn) use.add(tierOf(t) + 'l'); });
    for (const u of use) { const name = `${cul}_${u}${r.dir}`; jobs.set(name, { name, culture: cul, tier: u[0], early: u[1] === 'e', dir: r.dir }); }
}
const dim = JSON.stringify(Object.fromEntries(Object.entries(PORT_DIM as Record<string, { W: number; H: number }>).map(([k, d]) => [k, { w: d.W, h: d.H, cy: +(d.H * .54).toFixed(2) }]))).replace(/"/g, '');
writeFileSync('src/data/paintedPorts.generated.ts', `/* 由 tools/topdown-cities/plan-ports.mts 生成，不要手改。 */\n/** 码头图的画布大小（zoom 9 像素）；cy＝岸线中点在画布里的纵坐标。l＝大城、中城，s＝其余 */\nexport const PAINTED_PORT_DIM: Record<string, { w: number; h: number; cy: number }> = ${dim};\n/** 据点 → [朝海方位 0～15（0＝东，顺时针每档 22.5°）, 城心到岸线的 zoom 9 像素] */\nexport const PAINTED_PORT_PLACES: Record<string, readonly [number, number]> = {\n${rows.join('\n')}\n};\n/** 画好的图：文化_档次＋时代＋方位 */\nexport const PAINTED_PORT_SHEETS: ReadonlySet<string> = new Set(${JSON.stringify([...jobs.keys()].join(' '))}.split(' '));\n`);
writeFileSync('tools/topdown-cities/ports.json', JSON.stringify([...jobs.values()]));
console.log(`历史港口 ${ports.length}，定好码头 ${rows.length}，要画 ${jobs.size} 张；瓦片 ${need.size}，失败 ${failed}\n附近没有海、不放码头 ${none.length}：${none.join(' ')}\n水面偏窄 ${thin.length}：${thin.join(' ')}`);
