/**
 * 战场地势核对：拿战略地图那份高程瓦片，核各地平不平、陡不陡、山在哪边。
 * 瓦片下载后存在 .cache/terrarium，只读公开地形数据。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-real-relief.mts [--all] [--sheet 出图路径.png]   （--all 统计全部据点，瓦片多，约两分钟）
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { CITIES_V2 } from '../src/data/cities_v2';
import { buildRealRelief, type RealRelief } from '../src/world/environment/landform';
import { Scene13GroundLayerGL, TAC_TILE_H, TAC_TILE_W } from '../src/ui/scene13/Scene13GroundLayerGL';
import { latLngToTilePixel } from '../src/world/land-sea/ElevationSampler';

const DIR = '.cache/terrarium';
mkdirSync(DIR, { recursive: true });
const tiles = new Map<string, Uint8Array | null>();
async function need(x: number, y: number): Promise<void> {
    const id = `${x}_${y}`, file = `${DIR}/9_${id}.png`;
    if (tiles.has(id)) return;
    tiles.set(id, null);
    if (!existsSync(file)) {
        const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/9/${x}/${y}.png`, { signal: AbortSignal.timeout(20000) }).catch(() => null);
        if (!r?.ok) return;
        writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    }
    tiles.set(id, new Uint8Array(await sharp(readFileSync(file)).removeAlpha().raw().toBuffer()));
}
const elevAt = (lat: number, lng: number): number | null => {
    const p = latLngToTilePixel(lat, lng), t = tiles.get(`${p.tileX}_${p.tileY}`);
    if (!t) return null;
    const i = (p.pixelY * 256 + p.pixelX) * 3;
    return t[i] * 256 + t[i + 1] + t[i + 2] / 256 - 32768;
};
const tilesOf = (lat: number, lng: number): Array<[number, number]> => {
    const out = new Map<string, [number, number]>();
    for (const a of [-0.075, 0.075]) for (const b of [-0.075, 0.075]) {
        const p = latLngToTilePixel(lat + a, lng + b / Math.max(0.2, Math.cos(lat * Math.PI / 180)));
        out.set(`${p.tileX}_${p.tileY}`, [p.tileX, p.tileY]);
    }
    return [...out.values()];
};
async function loadAll(list: Array<[number, number]>): Promise<void> {
    const q = [...list];
    await Promise.all(Array.from({ length: 24 }, async () => { for (let t = q.pop(); t; t = q.pop()) await need(...t); }));
}
const relief = (lat: number, lng: number): RealRelief | null => buildRealRelief(elevAt, lat, lng, 120);

let bad = 0;
const check = (ok: boolean, what: string) => { if (!ok) { bad++; console.log('  ✗ ' + what); } };
/** 该平的平、该陡的陡（坐标取据点一带） */
const SPOTS: Array<[string, number, number, string[]]> = [
    ['开封', 34.79, 114.35, ['plain']], ['扬州', 32.39, 119.42, ['plain', 'rolling']], ['巴格达', 33.31, 44.37, ['plain']],
    ['呼伦贝尔草原', 48.7, 117.2, ['plain', 'rolling', 'hills']], ['米兰', 45.46, 9.19, ['plain']], ['华氏城', 25.6, 85.13, ['plain']],
    ['剑门关', 32.21, 105.57, ['mountains', 'hills']], ['大理', 25.69, 100.16, ['mountains']], ['拉萨', 29.65, 91.12, ['mountains']],
    ['居庸关', 40.29, 116.07, ['mountains']], ['重庆', 29.56, 106.58, ['hills', 'mountains']], ['格拉纳达', 37.18, -3.6, ['hills', 'mountains']],
    ['德尔斐', 38.48, 22.5, ['mountains']], ['库斯科', -13.52, -71.97, ['mountains']],
];
await loadAll(SPOTS.flatMap(([, a, b]) => tilesOf(a, b)));
for (const [name, lat, lng, want] of SPOTS) {
    const r = relief(lat, lng);
    if (!r) { check(false, `${name} 取不到高程`); continue; }
    const V = r.n + 1, side = (f: (x: number, y: number) => boolean) => { let s = 0, c = 0; for (let y = 0; y < V; y++) for (let x = 0; x < V; x++) if (f(x, y)) { s += r.levels[y * V + x]; c++; } return (s / c).toFixed(1); };
    console.log(`${name}：高差 ${r.reliefM.toFixed(0)} 米 ${r.kind} 最高 ${r.maxLevel.toFixed(1)} 级；北 ${side((_, y) => y < 40)} 南 ${side((_, y) => y > 80)} 西 ${side((x) => x < 40)} 东 ${side((x) => x > 80)}`);
    check(want.includes(r.kind), `${name} 判成 ${r.kind}，应为 ${want.join('或')}`);
}
// 大理：西有苍山、东有洱海，西边必须明显高
{
    const r = relief(25.69, 100.16);
    if (r) { let w = 0, e = 0; for (let y = 0; y < 121; y++) { w += r.levels[y * 121 + 12]; e += r.levels[y * 121 + 90]; } check(w > e * 1.5, '大理西边的苍山没有显出来'); }
}
// 让真正的造丘代码各跑一遍攻城、野战：平原真的平、山地真的高、城里和营盘是平的、没有断崖
{
    const N = 120, V = N + 1, W = N * TAC_TILE_W, H = N * TAC_TILE_H;
    const lay = (r: RealRelief, name: string, siege: boolean): Float32Array => {
        const g: any = Object.create(Scene13GroundLayerGL.prototype);
        Object.assign(g, { N, data: { header: {}, objects: [], terrain: new Array(N * N).fill(0) }, origElev: new Uint8Array(N * N), cornerElev: new Float32Array(V * V), cornerLight: new Float32Array(V * V), cornerSlope: new Float32Array(V * V), smoothWater: new Float32Array(N * N), smoothForest: new Float32Array(N * N), moatCells: new Set(), bridgeCells: new Set(), hardCorner: null, realRelief: null, noiseOff: [0, 0] });
        // 成片树林，看平原会不会给每片林子垫土
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (Math.sin(x * 0.35) + Math.cos(y * 0.31) > 1.2) g.smoothForest[y * N + x] = 0.8;
        g.applyRealRelief(r);
        if (siege) g.flattenMediumSmallCityTerrain(W / 2, H / 2, W, H, name, 20, 'medium_city');
        else g.generateFieldBattleTerrain(W, H, name, [{ x: W / 2 - 1200, y: H / 2, r: 4 }, { x: W / 2 + 1200, y: H / 2, r: 4 }], r.kind === 'hills' || r.kind === 'mountains');
        return g.cornerElev;
    };
    const sheet = process.argv.indexOf('--sheet'), tilesOut: Array<{ e: Float32Array }> = [];
    for (const [name, lat, lng] of SPOTS) {
        const r = relief(lat, lng);
        if (!r) continue;
        for (const siege of [true, false]) {
            const e = lay(r, name, siege), high = e.filter((v) => v >= 0.8).length / e.length, top = e.reduce((a, b) => Math.max(a, b), 0);
            let cliff = 0;
            for (let y = 0; y < V; y++) for (let x = 0; x < N; x++) { cliff = Math.max(cliff, Math.abs(e[y * V + x] - e[y * V + x + 1]), y < N ? Math.abs(e[y * V + x] - e[(y + 1) * V + x]) : 0); }
            console.log(`  ${name} ${siege ? '攻城' : '野战'}：高地占 ${(high * 100).toFixed(0)}%，最高 ${top.toFixed(1)} 级，最陡一格 ${cliff.toFixed(2)} 级`);
            if (r.kind === 'plain') check(high < 0.3 && top <= 2.2, `${name} 是平原却满地高坡`);
            if (r.kind === 'mountains') check(high > 0.2 && top >= 4, `${name} 是山地却不够高`);
            check(cliff < 1.6, `${name} 有断崖`);
            check(siege ? e[60 * V + 60] === 0 : e[60 * V + 48] === 0, `${name} 城里或营盘不平`);
            tilesOut.push({ e });
        }
    }
    if (sheet > 0) {   // 每处一列，上攻城下野战；越亮越高
        const cols = tilesOut.length / 2, px = Buffer.alloc(cols * 125 * 250 * 3, 40);
        tilesOut.forEach(({ e }, k) => { for (let y = 0; y < V; y++) for (let x = 0; x < V; x++) { const v = Math.min(9, e[y * V + x]) / 9, o = ((((k % 2) * 125 + y) * cols * 125) + (k >> 1) * 125 + x) * 3; px[o] = 60 + 195 * v; px[o + 1] = 110 + 120 * v; px[o + 2] = 60 + 150 * v; } });
        await sharp(px, { raw: { width: cols * 125, height: 250, channels: 3 } }).png().toFile(process.argv[sheet + 1]);
    }
}
if (process.argv.includes('--all')) {
    const t0 = Date.now();
    await loadAll([...new Map(CITIES_V2.flatMap((c) => tilesOf(c.lat, c.lng)).map((t) => [t.join('_'), t])).values()]);
    const kinds: Record<string, number> = {};
    for (const c of CITIES_V2) { const k = relief(c.lat, c.lng)?.kind ?? '取不到'; kinds[k] = (kinds[k] ?? 0) + 1; }
    console.log(`全部 ${CITIES_V2.length} 座据点`, kinds, `${((Date.now() - t0) / 1000).toFixed(0)} 秒`);
}
console.log(bad ? `${bad} 处不合格` : '全部合格');
process.exit(bad ? 1 : 0);
