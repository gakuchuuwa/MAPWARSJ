/**
 * 战场美化自检（全部战术战斗共用）：喂假坐标核战尘、调色分类和夜里的火光，不跑战斗、不开浏览器。
 * 用法：npm run -s battle:look-check
 */
import { CLASH_DUST, CLOUD_SIZE, cloudSunMap, decorFilterOf, FOOT_DUST, LOOK_CSS_FILTER, setBattleLook, stepBattleDust, battleLookOn } from '../src/ui/scene13/Scene13BattleLook';
import { resolveTimeOfDay } from '../src/ui/scene13/Scene13TimeOfDay';
import { bakeFireVeil, FIRE_CELL, FIRE_MAX, FireVeil, NIGHT_DARK, NIGHT_DARK_WET, type FireLight } from '../src/ui/scene13/Scene13FireLight';

const bad: string[] = [];
const ok = (cond: boolean, what: string) => { console.log(`${cond ? '合格' : '不合格'}  ${what}`); if (!cond) bad.push(what); };
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const men = Array.from({ length: 1000 }, (_, i) => ({ x: i, y: 470, fight: i < 500 }));
type D = Parameters<typeof stepBattleDust>[0];
type At = (m: typeof men[number]) => { x: number; y: number } | null;
const run = (sec: number, from: D, at: At, list = men, kind = FOOT_DUST) => {
    let dust = from, peak = 0;
    for (let i = 0; i < sec * 60; i++) { dust = stepBattleDust(dust, list, 1 / 60, kind, at, rnd); peak = Math.max(peak, dust.length); }
    return { dust, peak };
};

const fighters: At = (m) => m.fight ? m : null;
const battle = run(20, [], fighters);
ok(battle.dust.length > 100, `厮杀处有持续的底尘（${battle.dust.length} 团）`);
ok(battle.dust.every((d) => d.x < 500 + 22 + 22 * 3.3), '尘只从厮杀的兵脚下起，另一半待命的兵没有');
ok(battle.dust.every((d) => d.y < 470 + 12), '尘贴着地面，只会往上飘');
ok(run(20, [], (m) => m).peak <= FOOT_DUST.max, `底尘最多 ${FOOT_DUST.max} 团，不会越积越多`);
const clash = run(20, [], fighters, men, CLASH_DUST);
ok(clash.dust.length > 30 && clash.peak <= CLASH_DUST.max, `交战线小团尘有且不超 ${CLASH_DUST.max} 团（${clash.dust.length} 团）`);
ok(CLASH_DUST.r1 * 1.5 < 54, '盖在士兵上面的小团尘，散到最大也不超过一格宽');
ok(run(5, [], () => null).dust.length === 0, '没人厮杀就没有尘');
ok(run(4, battle.dust, (m) => m, []).dust.length === 0, '残局不再起新尘，旧尘自己散完');

const sun = cloudSunMap(), at = (x: number, y: number) => sun[y * CLOUD_SIZE + x];
const share = (f: (v: number) => boolean) => sun.reduce((n, v) => n + (f(v) ? 1 : 0), 0) / sun.length;
const lit = share((v) => v > 200), dark = share((v) => v < 55);
ok(lit > 0.15 && dark > 0.15, `明暗都有：阳光 ${(lit * 100).toFixed(0)}%，云影 ${(dark * 100).toFixed(0)}%`);
let seam = 0, inner = 0;
for (let i = 0; i < CLOUD_SIZE; i++) {
    seam = Math.max(seam, Math.abs(at(0, i) - at(CLOUD_SIZE - 1, i)), Math.abs(at(i, 0) - at(i, CLOUD_SIZE - 1)));
    for (let x = 1; x < CLOUD_SIZE; x++) inner = Math.max(inner, Math.abs(at(x, i) - at(x - 1, i)), Math.abs(at(i, x) - at(i, x - 1)));
}
ok(seam <= inner, `云影图四边接得上，飘过去看不出缝（接缝最大差 ${seam}，图内最大差 ${inner}）`);

const nature = decorFilterOf('OAK'), building = decorFilterOf('BUILDING:FEUDAL_WEST_HOUSE');
ok(nature !== building, '树和建筑分两档调色');
ok(['PINE', 'SNOW_AUTUMN_OAK', 'DECAL_PATH_1', 'GRASS_DRY', 'ROCK1'].every((a) => decorFilterOf(a) === nature), '树、草、石、路归自然一档');
ok(['BUILDINGANIM:STONE_GATE', 'BATTLEFIELD:FENCE_RUBBLE', 'BUILDING:ROCK_CHURCH'].every((a) => decorFilterOf(a) === building), '城门、栅栏、名字带 ROCK 的建筑归建筑一档');
ok(/^brightness\([\d.]+\) saturate/.test(LOOK_CSS_FILTER), '士兵滤镜的写法能接上进场淡入');
// 大夏旗底色 #D6D2CA 加褶皱高光约 240：过完滤镜不许到顶，否则一片死白
const gain = [...LOOK_CSS_FILTER.matchAll(/(brightness|contrast)\(([\d.]+)\)/g)]
    .reduce((v, [, fn, k]) => fn === 'brightness' ? v * +k : (v - 127.5) * +k + 127.5, 240);
ok(gain < 255, `白旗的高光不冲成纯白（${gain.toFixed(0)}）`);

// ── 夜里的火光：384×216 格就是 4K 画布 ──
const W = 384, H = 216, cam = { scale: 1, ox: 0, oy: 0 }, out = new Uint8ClampedArray(W * H * 4), sum = new Float32Array(W * H);
const mid: FireLight = { x: W * FIRE_CELL / 2, y: H * FIRE_CELL / 2, r: 200, k: 1.2, seed: 1 };
const veil = (lights: FireLight[], night = 1, glow = 0, dark = NIGHT_DARK) => bakeFireVeil(out, sum, W, H, lights, cam, 0, night, dark, glow);
/** 盖上火光层以后，一块中灰（120）变成什么颜色 */
const seen = (px: number, py: number) => {
    const o = (Math.floor(py / FIRE_CELL) * W + Math.floor(px / FIRE_CELL)) * 4, a = out[o + 3] / 255;
    return [0, 1, 2].map((c) => 120 * (1 - a) + out[o + c] * a);
};
const lum = (c: number[]) => c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;
veil([mid]);
const under = seen(mid.x, mid.y), away = seen(100, 100);
ok(lum(under) > 105, `灯下亮回来（中灰 120 → ${lum(under).toFixed(0)}）`);
ok(under[0] - under[2] > 12, `灯下偏暖（红 ${under[0].toFixed(0)}、蓝 ${under[2].toFixed(0)}）`);
ok(away[2] > away[0] && lum(away) > 52 && lum(away) < 74, `没有火光的地方是压暗的冷蓝，仍看得清兵（中灰 120 → ${lum(away).toFixed(0)}）`);
ok(lum(seen(mid.x + 120, mid.y)) < lum(under) && lum(seen(mid.x + 120, mid.y)) > lum(away), '光圈由亮到暗慢慢过渡');
ok(NIGHT_DARK_WET < NIGHT_DARK, '夜里又下雨，少压一点');
veil([]);
const edge = [...out];
veil([{ ...mid, x: -900 }, { ...mid, y: 99999 }]);
ok(edge.every((v, i) => v === out[i]), '镜头外的灯不影响画面');
veil([], 0);
ok(out.every((v, i) => i % 4 !== 3 || v === 0), '白天没有火就全透明，画面原样');
veil([mid], 0, 0.08);
ok(seen(100, 100).every((v) => v === 120) && lum(seen(mid.x, mid.y)) - 120 < 12, '阴雨天着火处只微微泛暖，别处不动');
const lamps = new FireVeil() as unknown as { begin(o: boolean): void; add(x: number, y: number, r: number, k: number): void; lights: FireLight[] };
lamps.begin(true);
for (let i = 0; i < FIRE_MAX * 3; i++) lamps.add(i * 7, i * 3, 200, 1);
ok(lamps.lights.length === FIRE_MAX, `一帧最多点 ${FIRE_MAX} 盏`);
lamps.begin(false);
lamps.add(1, 1, 200, 1);
ok(lamps.lights.length === 0, '晴朗白天和关着美化时一盏都不收');
const many = Array.from({ length: FIRE_MAX }, () => ({ x: rnd() * W * FIRE_CELL, y: rnd() * H * FIRE_CELL, r: 250, k: 1, seed: rnd() * 9 }));
const t0 = performance.now();
for (let i = 0; i < 60; i++) veil(many);
const ms = (performance.now() - t0) / 60;
ok(ms < 6, `4K 画布点满 ${FIRE_MAX} 盏，一帧算 ${ms.toFixed(1)} 毫秒`);

// 昼夜不抽签：不是史实夜战就一定是白天（12-25 晋级赛野战抽中过黑夜）
ok(resolveTimeOfDay({}).phase === 'day' && resolveTimeOfDay({ weatherKind: 'SEA_STORM' }).phase === 'day', '不是史实夜战，晴天雨天都是白天');
ok(resolveTimeOfDay({ forceNight: true }).phase === 'night', '史实夜战照旧入夜');

setBattleLook(false);
ok(!battleLookOn(), '开关能关');

if (bad.length) { console.error(`\n${bad.length} 项不合格`); process.exit(1); }
console.log('\n全部合格');
