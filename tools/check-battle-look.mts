/**
 * 战场美化自检（全部战术战斗共用）：喂假坐标核战尘、调色分类和夜里的火光，不跑战斗、不开浏览器。
 * 用法：npm run -s battle:look-check
 */
import { splitUnitShade, UNIT_SHADE_ALPHA } from '../src/systems/tinting/MaskTintPixels';
import { crossFade } from '../src/ui/scene13/Scene13Finale';
import { existsSync, readFileSync } from 'node:fs';
import { FX_CFG } from '../src/ui/scene13/Scene13ProjectilesAndFx';
import sharp from 'sharp';
import {
    bakeMissingWallShadow, CLASH_DUST, CLOUD_SIZE, cloudSunMap, decorFilterOf,
    FIRE_SMOKE_MAX, FOOT_DUST, isTreeKeepSunSide, LOOK_CSS_FILTER, needsWallShadowCheck,
    setBattleLook, stepBattleDust, stepFireSmoke, battleLookOn,
} from '../src/ui/scene13/Scene13BattleLook';
import { BattleScarGround } from '../src/ui/scene13/Scene13BattleScars';
import { faceAngleDeg } from '../src/ui/scene13/Scene13CombatMath';
import { Scene13GroundLayerGL } from '../src/ui/scene13/Scene13GroundLayerGL';
import { pickCrewInfantryKey, siegeCrewSlotPos, siegeCrewSpec } from '../src/ui/scene13/Scene13SiegeCrew';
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
// 图放错一层文件夹，火把就只剩杆子
const lostFx = Object.values(FX_CFG).flatMap((c) => Array.from({ length: c.dirs }, (_, d) => `public/SUCAI_FX/${c.path}/${c.dirs > 1 ? `dir${String(d).padStart(2, '0')}/` : ''}`)).filter((p) => !existsSync(`${p}fly_0.png`) || !existsSync(`${p}_meta.json`));
ok(!lostFx.length, `火苗和特效的图都在（缺 ${lostFx.join('、') || '无'}）`);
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

// ── 统一右上/右下受光（山坡、要塞台地右坡亮左坡暗，乔木不镜像，无影城墙补朝左斜影） ──
{
    const N = 40;
    const ctxStub: any = new Proxy({}, {
        get: (_t, p: string) => /^[A-Z_0-9]+$/.test(p) ? 1 : (p === 'getShaderParameter' || p === 'getProgramParameter' ? () => true : p === 'getAttribLocation' ? () => 0 : () => ({})),
    });
    const gl: any = new (Scene13GroundLayerGL as any)(
        { width: 800, height: 600, getContext: () => ctxStub },
        { width: N, height: N, elev: new Float32Array(N * N), terrain: new Array(N * N).fill(0), speed: new Array(N * N).fill(100), header: {} },
        null, null, null, null,
    );
    const V = gl.N + 1, midC = gl.N >> 1;
    const eb = gl.editorBuffers();
    eb.water.fill(0);
    for (let y = 0; y <= gl.N; y++) for (let x = 0; x <= gl.N; x++) {
        eb.elev[y * V + x] = Math.max(0, 6 - Math.hypot(x - midC, y - midC) * 0.6);
    }
    gl.markEdited(true);
    gl.flushFoundation();
    const westSlopeLight = gl.cornerLight[midC * V + (midC - 5)];
    const eastSlopeLight = gl.cornerLight[midC * V + (midC + 5)];
    ok(eastSlopeLight > westSlopeLight + 0.15, `山坡右侧受光（东坡 ${eastSlopeLight.toFixed(2)} > 西坡 ${westSlopeLight.toFixed(2)}），与兵树自带朝左斜影一致`);

    gl.fort = {
        center: 10, foot: 8, step: 3,
        elev: (dx: number, dy: number) => Math.max(0, 6 - (Math.abs(dx) + Math.abs(dy))),
    };
    // 半坡腰 e = 1.5（非台面整数阶梯），比较要塞左右两侧坡腰明暗
    const fortWest = gl.fortShade(midC + 10 - 4.5, midC, 1.5);
    const fortEast = gl.fortShade(midC + 10 + 4.5, midC, 1.5);
    ok(!!fortEast && !!fortWest && fortEast[0] > fortWest[0] + 0.15, `要塞台地同样右坡受光（东坡 ${fortEast?.[0].toFixed(2)} > 西坡 ${fortWest?.[0].toFixed(2)}）`);
}

ok(isTreeKeepSunSide('OAK') && isTreeKeepSunSide('SNOW_PINE') && isTreeKeepSunSide('LUSH_BAMBOO'), '乔木树保持原图右受光不水平翻转');
ok(!isTreeKeepSunSide('ROCK1') && !isTreeKeepSunSide('FLOWER') && !isTreeKeepSunSide('BUILDING:ASIA_HOUSE_AGE3'), '岩石、贴地花草与建筑不走乔木禁翻判据');
ok(needsWallShadowCheck('BUILDING:AFRI_WALL_FORTIFIED_NE') && !needsWallShadowCheck('BUILDINGANIM:FOUNDATION_1X1_RUBBLE'), '立面城墙走补影检查，碎石残骸不走');

{
    const loadWallRgba = async (dir: string, padL: number) => {
        const meta = JSON.parse(readFileSync(`public/SUCAI_BUILDING/${dir}/_meta.json`, 'utf8'));
        const { data } = await sharp(`public/SUCAI_BUILDING/${dir}/preview.png`)
            .ensureAlpha().extract({ left: 0, top: 0, width: meta.box_w, height: meta.box_h })
            .raw().toBuffer({ resolveWithObject: true });
        const cw = meta.box_w + padL, ch = meta.box_h;
        const out = new Uint8ClampedArray(cw * ch * 4);
        for (let y = 0; y < ch; y++) {
            out.set(data.subarray(y * meta.box_w * 4, (y + 1) * meta.box_w * 4), (y * cw + padL) * 4);
        }
        return { out, cw, ch, ax: padL + meta.anchor_x };
    };
    const noSh = await loadWallRgba('AFRI_WALL_FORTIFIED_NE', 36);
    const added = bakeMissingWallShadow(noSh.out, noSh.cw, noSh.ch, 36);
    let shCnt = 0, shDxSum = 0;
    for (let y = 0; y < noSh.ch; y++) for (let x = 0; x < noSh.cw; x++) {
        const i = (y * noSh.cw + x) * 4, a = noSh.out[i + 3];
        if (a >= 20 && a < 200 && noSh.out[i] + noSh.out[i + 1] + noSh.out[i + 2] < 90) {
            shCnt++;
            shDxSum += x - noSh.ax;
        }
    }
    ok(added && shCnt > 400 && shDxSum / shCnt < -15, `无影城墙自动补齐朝左斜影（${shCnt} 像素，重心偏移 ${(shDxSum / Math.max(1, shCnt)).toFixed(1)}px）`);

    const hasSh = await loadWallRgba('AFRI_WALL_FORTIFIED_NE_D25', 36);
    ok(!bakeMissingWallShadow(hasSh.out, hasSh.cw, hasSh.ch, 36), '已自带影子的破损城墙不重复叠影');
}

// ── 兵的影子拆出来另画：兵身一个像素不动，影子一个不剩；特写两帧过渡时浓度不起伏 ──
{
    const { data, info } = await sharp('public/SUCAI/HALBERDIER/death_2.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const px = new Uint8ClampedArray(data), before = new Uint8ClampedArray(data);
    const cut = splitUnitShade(px, info.width, info.height);
    let bodyChanged = 0, shadeLeft = 0, shadeBefore = 0;
    for (let i = 0; i < px.length; i += 4) {
        const wasShade = before[i + 3] > 0 && before[i + 3] < 205 && !before[i] && !before[i + 1] && !before[i + 2];
        if (wasShade) { shadeBefore++; if (px[i + 3]) shadeLeft++; }
        else if (px[i + 3] !== before[i + 3] || px[i] !== before[i]) bodyChanged++;
    }
    ok(!!cut && shadeBefore > 500 && !shadeLeft && !bodyChanged, `影子全部拆出（${shadeBefore} 像素），兵身未动`);
    const s = UNIT_SHADE_ALPHA / 255, old: number[] = [], now: number[] = [];
    for (let k = 0; k < 1; k += 0.05) {
        const [a, b] = crossFade(1, k);
        old.push(1 - (1 - a * s) * (1 - b * s));
        now.push(s * Math.min(1, (1 - k) + k));
    }
    const swing = (v: number[]) => (Math.max(...v) - Math.min(...v)) * 100;
    ok(swing(now) < 0.5 && swing(old) > 15, `特写两帧过渡，影子浓度起伏 ${swing(old).toFixed(0)}% → ${swing(now).toFixed(0)}%`);
}

// ── 起火顺风黑烟（严格顺全局风向从左向右 vx > 0、向上升腾 vy < 0） ──
{
    const fireSrc = [
        { x: 300, y: 400, tier: 2 as const, spread: 24 },
        { x: 420, y: 390, tier: 1 as const, spread: 20 },
    ];
    let smoke = [] as ReturnType<typeof stepFireSmoke>;
    for (let i = 0; i < 6 * 60; i++) smoke = stepFireSmoke(smoke, fireSrc, 1 / 60, rnd);
    ok(smoke.length > 20 && smoke.length <= FIRE_SMOKE_MAX, `起火处持续冒黑烟且不超上限 ${FIRE_SMOKE_MAX}（当前 ${smoke.length}）`);
    const moved = smoke.filter((s) => s.t > 0.25);
    ok(moved.length > 10 && moved.every((s) => s.vx > 0 && s.vy < 0 && s.x > 280 && s.y < 405), '黑烟与火星一律顺风向右上方飘升');
    for (let i = 0; i < 6 * 60; i++) smoke = stepFireSmoke(smoke, [], 1 / 60, rnd);
    ok(smoke.length === 0, '火灭后黑烟自然飘散干净');
    const many = Array.from({ length: 40 }, (_, i) => ({ x: i * 1000, y: 400, tier: 2 as const, spread: 24 }));
    const smoked = new Set<number>();
    for (let i = 0; i < 10 * 60; i++) {
        smoke = stepFireSmoke(smoke, many, 1 / 60, rnd);
        if (i > 300) for (const s of smoke) smoked.add(Math.round(s.x / 1000));
    }
    ok(smoked.size === 40 && smoke.length <= FIRE_SMOKE_MAX, `四十处一起着火，处处都冒烟（${smoked.size} 处，共 ${smoke.length} 团）`);
}

// ── 地面持久残箭与焦土（画一次留地上，到时渐隐） ──
{
    const scars = new BattleScarGround();
    scars.addScorch(500, 420, 26, 'fire');
    scars.addScorch(502, 421, 26, 'fire'); // 极近同级炮点防叠死黑
    scars.addScorch(610, 420, 22, 'crater');
    ok(scars.scorchCount === 2, `焦土与弹坑记录准确且同点不叠黑（${scars.scorchCount} 处）`);
    for (let i = 0; i < 10; i++) scars.addArrow(400 + i * 8, 360, 0.4, i === 0);
    ok(scars.arrowCount === 10, `落地的箭每支都插在地上，不当场消失（10 支留 ${scars.arrowCount} 支）`);
    // 箭落得再多，也不许为一支箭重画整块
    let redraws = 0;
    const watched = scars as unknown as { redrawCell(c: unknown): void };
    const redraw = watched.redrawCell;
    watched.redrawCell = function (c) { redraws++; redraw.call(this, c); };
    for (let i = 0; i < 600; i++) scars.addArrow(420, 360, 0.4);
    ok(redraws === 0, `箭落得再多也不为一支箭重画整块（重画 ${redraws} 次）`);
    scars.step(20);
    ok(redraws === 1 && scars.arrowCount <= 240, `翻新时短留的和超出上限的一起离场（留 ${scars.arrowCount} 支，重画 ${redraws} 次）`);
    scars.step(400);
    scars.step(20);
    ok(scars.scorchCount === 0 && scars.arrowCount === 0, '焦土与残箭超时后自动清空释放分块');
}

// ── 无人攻城器配推车士兵（自带炮手、战象、骆驼、单兵不重配） ──
{
    const unmanned = ['battering_ram', 'antiquity_siege_ram', 'mangonel', 'traction_trebuchet', 'scorpion', 'siege_tower', 'helepolis', 'rocket_cart', 'flamethrower'];
    const mannedOrCreature = ['bombard_cannon', 'houfnice', 'organ_gun', 'siege_ballista', 'petard', 'flaming_camel', 'armored_elephant', 'ballista_elephant', 'mounted_trebuchet'];
    ok(unmanned.every((k) => siegeCrewSpec(k) !== null), '全部无人木制攻城器均已配随行推车兵');
    ok(mannedOrCreature.every((k) => siegeCrewSpec(k) === null), '自带炮手的火炮/风琴炮/弩炮及单兵战象绝不重配推车人');
    const spec = siegeCrewSpec('battering_ram')!;
    let allBehind = true;
    for (let dir = 0; dir < 8; dir++) {
        const rad = faceAngleDeg(dir) * (Math.PI / 180);
        const fx = Math.cos(rad), fy = -Math.sin(rad);
        for (const slot of [0, 1] as const) {
            const p = siegeCrewSlotPos(100, 100, dir, spec, slot);
            if ((p.x - 100) * fx + (p.y - 100) * fy >= -5) allBehind = false;
        }
    }
    ok(allBehind, '八个朝向下两名推车兵始终对称站在器械车尾后方');
    ok(pickCrewInfantryKey(['light_cavalry', 'monk', 'battering_ram', 'pikeman']) === 'pikeman', '推车兵只挑本军团步兵，跳过骑兵、法师与器械');
}

setBattleLook(false);
ok(!battleLookOn(), '开关能关');
setBattleLook(true);

if (bad.length) { console.error(`\n${bad.length} 项不合格`); process.exit(1); }
console.log('\n全部合格');
