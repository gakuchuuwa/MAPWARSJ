/**
 * 战术地图动物核对：每座据点、每张会战专图、晋级赛每种布局，夏冬两季都要有野生动物和飞鸟，
 * 补的只能是当地物种、有素材、不落在水里城里，战场中部也看得到。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-battle-animals.mts
 */
import { existsSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { CITIES_V2 } from '../src/data/cities_v2';
import { animalDeOf, animalLivesByWater, animalNativeAt, animalNearField, wildAnimalsToAdd } from '../src/ui/scene13/Scene13Animals';
import { resolveEnvironmentClimate } from '../src/ui/scene13/Scene13EnvironmentGenerator';
import { resolveNatureSprite, TAC_TILE_H, TAC_TILE_W } from '../src/ui/scene13/Scene13GroundLayerGL';
import { prepareTournamentGround, tournamentFortRadius } from '../src/ui/scene13/Scene13TournamentGround';
import { setWorldBaseData } from '../src/ui/scene13/WorldBaseMap';

// 命令行没有浏览器：海拔瓦片不下载
Object.assign(globalThis, { window: globalThis, location: { search: '' }, Image: class {}, fetch: async () => { throw new Error('离线'); } });
console.info = console.warn = () => {};
const world = await sharp('public/world/world-base.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
setWorldBaseData(new Uint8ClampedArray(world.data), world.info.width, world.info.height);

const N = 120, DIR = 'public/battlefields/', WATER = new Set([1, 4, 15, 22, 23, 58, 95, 96]);
let bad = 0;
const check = (ok: boolean, what: string) => { if (!ok && ++bad <= 40) console.log('  ✗ ' + what); };

interface GroundMap { animals: Array<[string, number, number]>; wet: Uint8Array }
const maps = new Map<string, GroundMap | null>();
const readMap = (file: string): GroundMap | null => {
    if (!maps.has(file)) {
        let m: GroundMap | null = null;
        if (existsSync(DIR + file)) {
            const d = JSON.parse(readFileSync(DIR + file, 'utf8'));
            const animals: GroundMap['animals'] = [];
            // 游戏里地图横竖对调（transposeMapData）
            for (const o of d.objects ?? []) { const r = resolveNatureSprite(o.name); if (r?.[0] === 'ANIMAL') animals.push([r[1], o.y - 0.5, o.x - 0.5]); }
            const wet = new Uint8Array(N * N);
            for (let i = 0; i < N * N; i++) if (WATER.has(d.terrain?.[i])) wet[(i % N) * N + Math.floor(i / N)] = 1;
            m = { animals, wet };
        }
        maps.set(file, m);
    }
    return maps.get(file)!;
};

const stats = { maps: 0, emptyBefore: 0, filled: 0, added: 0, least: 1e9 };
const run = (name: string, m: GroundMap, lat: number, lng: number, winter: boolean, baseTerrain: string, blocked: (gx: number, gy: number) => boolean) => {
    const dry = (gx: number, gy: number) => gx >= 0 && gy >= 0 && gx < N && gy < N && !m.wet[Math.floor(gy) * N + Math.floor(gx)];
    const kept = m.animals.filter(([sp, gx, gy]) => animalNativeAt(sp, lat, lng, baseTerrain, winter)
        && (animalDeOf(sp).kind === 'bird' ? !blocked(gx, gy) : (dry(gx, gy) || animalLivesByWater(sp)) && (animalDeOf(sp).kind === 'livestock' || !blocked(gx, gy))));
    const birds = kept.filter(([sp]) => animalDeOf(sp).kind === 'bird'), wild = kept.filter(([sp]) => !/bird|livestock/.test(animalDeOf(sp).kind));
    const free = (gx: number, gy: number) => gx > 5 && gy > 5 && gx < 115 && gy < 115 && dry(gx, gy) && !blocked(gx, gy);
    const add = wildAnimalsToAdd({ lat, lng, winter, baseTerrain, seed: name, wild: wild.length, near: wild.filter(([, x, y]) => animalNearField(x, y)).length, birds: birds.length, free });
    const addWild = add.filter((a) => animalDeOf(a.species).kind !== 'bird');
    for (const a of add) {
        const act = animalDeOf(a.species).kind === 'bird' ? 'fly' : 'idle';
        check(animalNativeAt(a.species, lat, lng, baseTerrain, winter), `${name} 补了外地的 ${a.species}`);
        check(existsSync(`public/SUCAI_ANIMAL/${a.species}/${act}_0.png`) || existsSync(`public/SUCAI_ANIMAL/${a.species}/${act}_0.webp`), `${a.species} 没有 ${act} 素材`);
        if (act === 'idle') check(free(a.gx, a.gy), `${name} 的 ${a.species} 放到了不该放的地方`);
    }
    const total = wild.length + addWild.length;
    stats.maps++;
    if (!wild.length) stats.emptyBefore++;
    if (add.length) stats.filled++;
    stats.added += addWild.length;
    stats.least = Math.min(stats.least, total);
    check(total >= 6, `${name}${winter ? '（冬）' : ''} 野生动物只有 ${total} 只`);
    check(birds.length + add.length - addWild.length > 0, `${name}${winter ? '（冬）' : ''} 没有飞鸟`);
};
const report = (what: string) => {
    console.log(`${what} ${stats.maps} 场：原先没有野生动物 ${stats.emptyBefore} 场；补过 ${stats.filled} 场，共补 ${stats.added} 只；现在最少 ${stats.least} 只`);
    Object.assign(stats, { maps: 0, emptyBefore: 0, filled: 0, added: 0, least: 1e9 });
};
const climate = (lat: number, lng: number, winter: boolean, style?: string) => resolveEnvironmentClimate({ lat, lng, seed: '核对', calendarSeason: (winter === lat >= -5 ? 3 : 1), isSiege: false, buildingStyle: style } as any);
/** 城圈按最大的城算：城宽 2000、高 1200，外扩 500 */
const inCity = (gx: number, gy: number) => ((gx - 60) * TAC_TILE_W / 1500) ** 2 + ((gy - 60) * TAC_TILE_H / 1100) ** 2 <= 1;

for (const c of CITIES_V2 as any[]) for (const winter of [false, true]) {
    const env = climate(c.lat, c.lng, winter, c.buildingStyle);
    const m = readMap(`site_${c.id}.json`) ?? readMap(`theme_${env.deMapTheme}.json`);
    if (m) run(c.name, m, c.lat, c.lng, winter, env.baseTerrain, inCity); else check(false, `${c.name} 没有地图`);
}
report('据点');

const index = readFileSync('src/ui/scene13/Scene13GroundSetup.ts', 'utf8').match(/BAKED_EVENT_SITE_IDS = new Set\(\[([^\]]+)/)![1].match(/evt_\d+/g)!;
for (const id of [...index, 'bf_bosimen', 'bf_fcam7_3', 'bf_haidasipaisihe', 'bf_wenquanguan', 'bf_xierhe', 'bf_changping', 'bf_kanni']) {
    const file = `site_${id}.json`, sk = existsSync(DIR + file) ? JSON.parse(readFileSync(DIR + file, 'utf8')).header?.skeleton : null;
    if (typeof sk?.lat !== 'number') { console.log(`  （${id} 图里没写坐标，跳过）`); continue; }
    for (const winter of [false, true]) run(id, readMap(file)!, sk.lat, sk.lng, winter, climate(sk.lat, sk.lng, winter).baseTerrain, (gx, gy) => Math.hypot(gx - 60, gy - 60) < 5);
}
report('会战专图');

// 晋级赛：每个文化抽一座城，布局轮着来；水面是现挖的，两座要塞占两边
const homes = new Map<string, any>();
for (const c of CITIES_V2 as any[]) homes.set(`${c.buildingStyle}|${homes.has(c.buildingStyle + '|0') ? 1 : 0}`, c);
let k = 0;
for (const c of homes.values()) {
    const winter = k++ % 2 === 1, env = climate(c.lat, c.lng, winter, c.buildingStyle);
    const buf = { N, field: new Uint8Array(N * N * 4), elev: new Float32Array((N + 1) ** 2), water: new Float32Array(N * N), forest: new Float32Array(N * N), paint: new Uint8Array(N * N * 4) };
    prepareTournamentGround({ editorBuffers: () => buf, data: { terrain: new Array(N * N).fill(0), speed: new Array(N * N).fill(100) }, terrainSpeedAt: () => 1, markEdited() {}, flushFoundation() {} } as any, { seed: '动物' + k, forestCover: 0.6 });
    const m = readMap(`theme_${env.deMapTheme}.json`);
    if (!m) { check(false, `晋级赛 ${c.name} 没有地图`); continue; }
    run(`晋级赛 ${c.name}`, { animals: m.animals, wet: Uint8Array.from(buf.water, (v) => (v > 0.45 ? 1 : 0)) }, c.lat, c.lng, winter, env.baseTerrain,
        (gx, gy) => tournamentFortRadius((gx - 60) * TAC_TILE_W, (gy - 60) * TAC_TILE_H) <= 23.8);
}
report('晋级赛');

console.log(bad ? `不合格 ${bad} 处` : '全部合格');
process.exit(bad ? 1 : 0);
