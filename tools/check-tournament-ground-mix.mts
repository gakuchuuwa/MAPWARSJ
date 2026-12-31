/**
 * 战术战场核对。地面掺配（攻城、野战、晋级赛同一套）：每种主地面都有搭配、贴图都在、掺的比例与 DE 脚本一致、团块形状像 DE、不铺到水和要塞上；
 * 战场布局：每种都抽得到、两边各长各的（不许左右镜像）但水面林地高地一样多、出兵口能走通、河湖不压出兵口、岸线没有尖角；
 * 浅滩浅塘：画得出水、铺了湿砾石、蹚过去是浅滩的脚步，深水照旧慢，冰面不铺；
 * 要塞墙外一圈低于栅栏台面，三道墙隔出四级高低；
 * 坡面：山脊圆滑没有尖角，山坡山脚不沿格子出直线，水面、要塞台阶、整平过的地基不走样，兵站的高度就是画出来的坡面。
 * 要塞三道坡：坡边平顺不成锯齿、四个角是圆的、墙脚在台面上、山脚接得上四周地面，内城石砖不铺到坡上。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-tournament-ground-mix.mts
 */
import { existsSync } from 'node:fs';
import { groundMixChoices, growClumps, layGroundMix, paintDeGroundMix } from '../src/ui/scene13/Scene13DeGroundMix';
import { createRandom } from '../src/ui/scene13/Random';
import { fortFootprint, tournamentFortBuildings } from '../src/systems/tournamentFortLayout';
import { resolveDeOverlayMaskName, Scene13GroundLayerGL, TAC_TILE_H, TAC_TILE_W } from '../src/ui/scene13/Scene13GroundLayerGL';
import { fortPadRect, paintTournamentGround, prepareTournamentGround, rollTournamentGates, tournamentFortRadius, TOURNAMENT_TERRAIN_LIST } from '../src/ui/scene13/Scene13TournamentGround';

let bad = 0;
const check = (ok: boolean, what: string) => { if (!ok) { bad++; console.log('  ✗ ' + what); } };
console.info = () => {};

// 1. 搭配与素材
const BASES = 'des ds2 ds3 ds4 ds5 gr2 gr3 gr4 gr5 gr6 gr7 grs for fo2 underbrush_leaves pal pal1 qs rck gravel_default qs2 sh4 sno sn2 snf'.split(' ');
let kinds = 0;
for (const base of BASES) {
    const plans = groundMixChoices(base);
    kinds += plans.length;
    check(plans.length > 0, `${base} 没有搭配`);
    for (const t of new Set([base, ...plans.flatMap((p) => p.layers)])) {
        check(existsSync(`public/SUCAI_TERRAIN/${t}.png`), `缺贴图 ${t}`);
        check(existsSync(`public/SUCAI_TERRAIN/masks/${resolveDeOverlayMaskName(t, 'dirt')}`), `缺遮罩 ${t}`);
    }
    // 2. 空地上铺满后的比例
    for (const plan of plans) {
        const { cover } = layGroundMix(100, new Uint8Array(10000).fill(1), plan, createRandom(base + plan.recipe).next);
        const want = plan.ops.reduce((s, [, p]) => s + p, 0), got = cover.reduce((a, b) => a + b, 0) / 100;
        check(Math.abs(got - want) <= 2, `${base} ${plan.recipe} 应掺 ${want}%，实掺 ${got}%`);
    }
}
console.log(`${BASES.length} 种主地面共 ${kinds} 种「搭配 × 铺法」`);
// 江南、东北、孟加拉的草地要掺污泥，搭配得够抽；黄土、热带林地原先各只有 2 种
for (const base of ['grs', 'gr2', 'gr6']) check(groundMixChoices(base).filter((p) => p.layers.includes('gr4')).length >= 12, `${base} 掺污泥的搭配太少`);
for (const base of ['ds2', 'fo2']) check(groundMixChoices(base).length >= 30, `${base} 搭配太少`);

// 3. 团块形状：DE 自己生成的地中海图（144 格）干草 5% 分 24 团，每团约 50 格，周长/同面积正方形周长 中位 1.47，一成到九成 1.27～1.70
const wiggle = (N: number, cells: number[]): number[] => {
    const own = new Set(cells), out: number[] = [];
    for (const s of cells) {
        if (!own.delete(s)) continue;
        const q = [s];
        const mine = new Set(q);
        for (let k = 0; k < q.length; k++) for (const j of [q[k] - 1, q[k] + 1, q[k] - N, q[k] + N]) if (own.delete(j)) { q.push(j); mine.add(j); }
        const edge = q.reduce((n, i) => n + [i - 1, i + 1, i - N, i + N].filter((j) => !mine.has(j)).length, 0);
        if (q.length >= 30 && q.length <= 80) out.push(edge / (4 * Math.sqrt(q.length)));
    }
    return out.sort((a, b) => a - b);
};
const shapes: number[] = [];
for (let k = 0; k < 20; k++) shapes.push(...wiggle(144, growClumps(144, new Uint8Array(144 * 144).fill(1), 144 * 144 * 0.05, 24, 20, createRandom('团' + k).next)));
shapes.sort((a, b) => a - b);
const mid = shapes[shapes.length >> 1];
console.log(`团块曲折度中位 ${mid.toFixed(2)}（DE 1.47），一成到九成 ${shapes[Math.floor(shapes.length * 0.1)].toFixed(2)}～${shapes[Math.floor(shapes.length * 0.9)].toFixed(2)}（DE 1.27～1.70）`);
check(mid > 1.3 && mid < 1.6, '团块形状偏离 DE');

// 4. 真布局上跑一遍：不许铺到水、林、要塞、已铺过的格
const N = 120, shares: number[] = [];
let slowest = 0;
for (let k = 0; k < 60; k++) {
    const buf = { N, field: new Uint8Array(N * N * 4), elev: new Float32Array((N + 1) ** 2), water: new Float32Array(N * N), forest: new Float32Array(N * N), paint: new Uint8Array(N * N * 4) };
    let blends = 0;
    const gl: any = {
        editorBuffers: () => buf, data: { terrain: new Array(N * N).fill(0), speed: new Array(N * N).fill(100) }, terrainSpeedAt: () => 1, markEdited() {}, flushFoundation() {},
        ensurePaintBlends: async (b: unknown[]) => { blends = b.length; return b.map((_, i) => i + 1); },
    };
    prepareTournamentGround(gl, { seed: '图' + k, forestCover: 0.6 });
    for (let i = 0; i < N; i++) buf.paint.set([15, 0, 0, 200], (60 * N + i) * 4);
    const t = performance.now();
    await paintDeGroundMix(gl, BASES[k % BASES.length], '图' + k);
    slowest = Math.max(slowest, performance.now() - t);
    check(blends > 0 && blends <= 9, `合成图 ${blends} 张，槽位不够`);
    let land = 0, mixed = 0;
    for (let i = 0; i < N * N; i++) {
        const x = (i % N + 0.5 - N / 2) * TAC_TILE_W, y = (Math.floor(i / N) + 0.5 - N / 2) * TAC_TILE_H, own = buf.paint[i * 4 + 3] > 0 && buf.paint[i * 4] !== 15;
        const dry = buf.water[i] < 0.1 && buf.forest[i] <= 0.2 && tournamentFortRadius(x, y) > 23.5;
        if (own && (!dry || Math.floor(i / N) === 60)) { check(false, `第 ${k} 图铺到了不该铺的格`); break; }
        if (dry) { land++; if (own) mixed += buf.paint[i * 4 + 3] / 255; }
    }
    shares.push((100 * mixed) / land);
}
shares.sort((a, b) => a - b);
console.log(`60 张晋级赛布局：空地掺了 ${shares[0].toFixed(0)}%～${shares[59].toFixed(0)}%，中位 ${shares[30].toFixed(0)}%；铺一场最慢 ${slowest.toFixed(0)} 毫秒（不含合成贴图）`);
check(shares[0] > 14 && shares[59] < 55, '掺的比例超出 DE 范围');
// 攻城、野战没有左右两座要塞：晋级赛要塞那两块地也要掺；同一个地点每次铺得一样，不同地点要抽得出不同搭配
{
    const lay = async (seed: string) => {
        const buf = { N, field: new Uint8Array(N * N * 4), elev: new Float32Array((N + 1) ** 2), water: new Float32Array(N * N), forest: new Float32Array(N * N), paint: new Uint8Array(N * N * 4) };
        for (let i = 0; i < N; i++) { buf.water[30 * N + i] = 1; buf.forest[40 * N + i] = 1; buf.field[(50 * N + i) * 4 + 3] = 200; buf.paint.set([15, 0, 0, 200], (60 * N + i) * 4); }
        let used = '';
        const gl: any = { editorBuffers: () => buf, markEdited() {}, flushFoundation() {}, ensurePaintBlends: async (b: unknown[]) => { used = JSON.stringify(b); return b.map((_, i) => i + 1); } };
        await paintDeGroundMix(gl, 'gr2', seed, false, false);
        return { paint: buf.paint, used };
    };
    const kinds = new Set<string>();
    for (let k = 0; k < 40; k++) {
        const { paint, used } = await lay('city_' + k);
        kinds.add(used);
        let fort = 0;
        for (let i = 0; i < N * N; i++) {
            const row = Math.floor(i / N), own = paint[i * 4 + 3] > 0 && paint[i * 4] !== 15;
            if (own && [30, 40, 50, 60].includes(row)) { check(false, '攻城野战铺到了水、林、泥地或道路'); break; }
            if (own && tournamentFortRadius((i % N + 0.5 - N / 2) * TAC_TILE_W, (row + 0.5 - N / 2) * TAC_TILE_H) <= 23.5) fort++;
        }
        check(fort > 0, '攻城野战还留着晋级赛要塞的空地');
    }
    check(Buffer.compare(Buffer.from((await lay('city_1')).paint), Buffer.from((await lay('city_1')).paint)) === 0, '同一座据点两次铺得不一样');
    console.log(`同一种绿草主地面，40 座据点抽到 ${kinds.size} 种地面搭配`);
    check(kinds.size >= 10, '攻城野战搭配太少');
}
// 5. 战场布局
/** 岸线（水位 0.45）上 1.25 格以内拐弯超过 80 度的点占几成 */
const sharpShore = (water: Float32Array): [points: number, sharp: number] => {
    const at = (x: number, y: number): number => {
        const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, i = Y * N + X;
        return (water[i] * (1 - u) + water[i + 1] * u) * (1 - v) + (water[i + N] * (1 - u) + water[i + N + 1] * u) * v;
    };
    const pts: number[][] = [];
    for (let y = 2; y < N - 3; y++) for (let x = 2; x < N - 3; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
        const a = water[y * N + x], b = water[(y + dy) * N + x + dx];
        if ((a >= 0.45) === (b >= 0.45)) continue;
        const px = x + dx * (0.45 - a) / (b - a), py = y + dy * (0.45 - a) / (b - a);
        const gx = at(px + 0.6, py) - at(px - 0.6, py), gy = at(px, py + 0.6) - at(px, py - 0.6), l = Math.hypot(gx, gy) || 1;
        pts.push([px, py, gx / l, gy / l]);
    }
    return [pts.length, pts.filter((p) => pts.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1.25 && p[2] * q[2] + p[3] * q[3] < 0.17)).length];
};
/** 各布局最差一场：两边的差、岸线比镜像平均错开几格（真镜像是 0）、尖角 */
const fair = new Map<string, { water: number; tree: number; high: number; skew: number; pts: number; sharp: number; ford: number }>();
const seen = new Map<string, number>();
const oasisGrove: number[] = [];
let apronMax = 0;
for (let k = 0; k < 240; k++) {
    const arid = k % 4 === 3;
    const buf = { N, field: new Uint8Array(N * N * 4), elev: new Float32Array((N + 1) ** 2), water: new Float32Array(N * N), forest: new Float32Array(N * N), paint: new Uint8Array(N * N * 4) };
    // 干旱区的地形底子是沙地 14，按规矩不长树
    const gl: any = { editorBuffers: () => buf, data: { terrain: new Array(N * N).fill(arid ? 14 : 0), speed: new Array(N * N).fill(100) }, terrainSpeedAt: () => 1, markEdited() {} };
    const { kind, fords } = prepareTournamentGround(gl, { seed: '局' + k, forestCover: 0.6, allowBorderForest: !arid });
    seen.set(kind, (seen.get(kind) ?? 0) + 1);
    const only = TOURNAMENT_TERRAIN_LIST.find((t) => t.kind === kind)!.only;
    check(!only || (only === 'arid') === arid, `${kind} 出现在不该出现的气候`);
    if (kind === 'oasis') {
        let grove = 0, barren = 0;
        for (let c = 0; c < N * N; c++) {
            const rim = Math.min(c % N, N - 1 - (c % N), Math.floor(c / N), N - 1 - Math.floor(c / N));
            if (rim > 9 && buf.forest[c] >= 0.35) { grove++; if (gl.data.terrain[c] !== 0) barren++; }
        }
        oasisGrove.push(grove);
        check(grove >= 60 && !barren, `绿洲湖边林地 ${grove} 格，其中 ${barren} 格还是不长树的沙地`);
    }
    // 要塞墙外：山脚一圈是平地，比栅栏台面（3 级）低 2.6 级以上（斜坡松弛会略抬）
    let apron = 0;
    for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) {
        const r = tournamentFortRadius((x - N / 2) * TAC_TILE_W, (y - N / 2) * TAC_TILE_H);
        if (r >= 23.5 && r <= 25) apron = Math.max(apron, buf.elev[y * (N + 1) + x]);
    }
    apronMax = Math.max(apronMax, apron);
    check(apron <= 0.4, `${kind} 要塞墙外高到 ${apron.toFixed(1)} 级`);
    // 公平：两边各长各的，只要水面、林地、高地一样多。只数两座要塞之间、墙外的地方，布局按格角取样
    const left = [0, 0, 0], right = [0, 0, 0];
    let wet = 0, same = 0, turned = 0, ford = 0;
    for (let i = 0; i < N * N; i++) {
        const cx = i % N, cy = Math.floor(i / N), x = (cx - N / 2) * TAC_TILE_W, y = (cy - N / 2) * TAC_TILE_H;
        if (buf.water[i] >= 0.45 && fords[i] >= 64) ford++;
        if (!x || Math.abs(x) > 2900 || Math.abs(y) > 2400 || tournamentFortRadius(x, y) < 25) continue;
        const side = x < 0 ? left : right;
        if (buf.water[i] >= 0.3) side[0]++;
        if (buf.forest[i] >= 0.35) side[1]++;
        side[2] += buf.elev[cy * (N + 1) + cx];
        if (buf.water[i] < 0.45) continue;
        wet++;
        if (buf.water[cy * N + N - cx] >= 0.45) same++;
        if (buf.water[(N - cy) * N + N - cx] >= 0.45) turned++;
    }
    // 河从上流到下，中间不许断（断过：河挪近出兵口，被净空切成三截）
    const rivers = kind === 'twin_rivers' ? 2 : kind === 'ford_river' || kind === 'opposed_slopes' ? 1 : 0;
    if (rivers) for (let y = 10; y <= N - 10; y++) {
        let runs = 0;
        for (let x = 20; x < N - 20; x++) if (buf.water[y * N + x] >= 0.45 && buf.water[y * N + x - 1] < 0.45) runs++;
        if (runs < rivers) { check(false, `${kind} 第 ${k} 场河在第 ${y} 行断了`); break; }
    }
    const gap = (n: number): number => Math.abs(left[n] - right[n]) / Math.max(20, (left[n] + right[n]) / 2);
    const [pts, sharp] = sharpShore(buf.water), f = fair.get(kind) ?? { water: 0, tree: 0, high: 0, skew: Infinity, pts: 0, sharp: 0, ford: Infinity };
    f.water = Math.max(f.water, gap(0)); f.tree = Math.max(f.tree, gap(1)); f.high = Math.max(f.high, gap(2));
    if (pts) f.skew = Math.min(f.skew, 2 * (wet - Math.max(same, turned)) / pts); f.pts += pts; f.sharp += sharp; f.ford = Math.min(f.ford, ford);
    fair.set(kind, f);
    // 走通：从左边出兵口漫出去，深水不算路、浅滩能蹚，右边出兵口都要到得了
    const cell = (x: number, y: number) => Math.floor(y / TAC_TILE_H + N / 2) * N + Math.floor(x / TAC_TILE_W + N / 2);
    const gates = rollTournamentGates(5, createRandom('门' + k).next);
    const from = cell(gates[0][0].x, gates[0][0].y), dist = new Int32Array(N * N).fill(-1), q = [from];
    dist[from] = 0;
    for (let h = 0; h < q.length; h++) for (const j of [q[h] - 1, q[h] + 1, q[h] - N, q[h] + N]) if (j >= 0 && j < N * N && Math.abs(j % N - q[h] % N) <= 1 && dist[j] < 0 && (buf.water[j] < 0.45 || fords[j] >= 64)) { dist[j] = dist[q[h]] + 1; q.push(j); }
    for (const side of gates) for (const g of side) {
        const c = cell(g.x, g.y), straight = Math.abs(c % N - from % N) + Math.abs(Math.floor(c / N) - Math.floor(from / N));
        check(buf.water[c] < 0.05, `${kind} 出兵口在水里`);
        check(dist[c] >= 0 && dist[c] <= straight + 80,   // 弯曲大河只有正中一处浅滩，最多绕六十来格
            `${kind} 出兵口走不通或绕太远（直线 ${straight} 格，要走 ${dist[c]} 格）`);
    }
}
check(seen.size === TOURNAMENT_TERRAIN_LIST.length, `有布局抽不到，只见到 ${seen.size} 种`);
for (const { kind, label } of TOURNAMENT_TERRAIN_LIST) {
    const f = fair.get(kind);
    if (!f) continue;
    const pct = (v: number): string => (100 * v).toFixed(0) + '%', bent = f.sharp / Math.max(1, f.pts);
    console.log(`  ${label}：两边最多差 水 ${pct(f.water)} 林 ${pct(f.tree)} 高地 ${pct(f.high)}` + (f.pts ? `；岸线比镜像错开 ${f.skew.toFixed(1)} 格；岸线尖角 ${(100 * bent).toFixed(1)}%；能蹚的水至少 ${f.ford} 格` : ''));
    check(f.water <= 0.25 && f.tree <= 0.25 && f.high <= 0.25, `${label} 两边不公平`);
    check(!f.pts || f.skew > 0.15, `${label} 河湖还是镜像`);
    check(bent < 0.05, `${label} 岸线有尖角`);
}
for (const kind of ['marsh_pools', 'ford_river', 'twin_rivers'] as const) check(fair.get(kind)!.ford >= 20, `${kind} 没有能蹚的浅水`);
console.log(`要塞墙外一圈最高 ${apronMax.toFixed(1)} 级（栅栏台面 3 级）`);
console.log(`绿洲湖边林地 ${Math.min(...oasisGrove)}～${Math.max(...oasisGrove)} 格`);
console.log(`240 场抽到 ${seen.size} 种战场布局：` + TOURNAMENT_TERRAIN_LIST.map((t) => `${t.label}${seen.get(t.kind) ?? 0}`).join(' '));
// 6. 坡面（2026-12-23 主人「高地上，有的有三角棱角，请圆滑」）：真地面层配假画布，核对建出来的网格
let kinkWas = 0, kinkNow = 0, slowMesh = 0;
for (let k = 0; k < 6; k++) {
    let mesh = new Float32Array(0), strip = new Uint32Array(0);
    const ctx: any = new Proxy({}, {
        get: (_t, p: string) => p === 'bufferData' ? (_a: number, d: Float32Array | Uint32Array) => { if (d instanceof Uint32Array) strip = d; else mesh = d; }
            : /^[A-Z_0-9]+$/.test(p) ? 1 : p === 'getShaderParameter' || p === 'getProgramParameter' ? () => true : p === 'getAttribLocation' ? () => 0 : () => ({}),
    });
    const data = { width: N, height: N, elev: new Float32Array(N * N), terrain: new Array(N * N).fill(0), speed: new Array(N * N).fill(100), header: {} };
    const g: any = new (Scene13GroundLayerGL as any)({ width: 1500, height: 900, getContext: () => ctx }, data, null, null, null, null);
    prepareTournamentGround(g, { seed: '坡' + k, forestCover: 0.6 });
    const V = N + 1, W = N * TAC_TILE_W, H = N * TAC_TILE_H, E: Float32Array = g.cornerElev;
    const at = (x: number, y: number): number => g.elevationLevelAt(x * TAC_TILE_W, y * TAC_TILE_H, W, H);
    const before = at(40.3, 50.6);   // 没建网时现算的，要与建网后查表的一致
    const pad = { x: 14 + k, y: 30 };   // 坡上给一栋房子整地
    g.levelCampGround(pad.x * TAC_TILE_W, pad.y * TAC_TILE_H, W, H, 3, 3, true);
    g.flushFoundation();
    const t = performance.now();
    g.rebuildBuffers();
    slowMesh = Math.max(slowMesh, performance.now() - t);
    check(Math.abs(at(40.3, 50.6) - before) < 0.05, `坡 ${k}：建网前后同一点高度差 ${Math.abs(at(40.3, 50.6) - before).toFixed(3)} 级`);

    let area = 0, off = 0, wet = 0, fort = 0;
    for (let i = 0; i + 2 < strip.length; i++) {
        const [a, b, c] = [strip[i] * 7, strip[i + 1] * 7, strip[i + 2] * 7];
        area += Math.abs((mesh[b + 2] - mesh[a + 2]) * (mesh[c + 3] - mesh[a + 3]) - (mesh[c + 2] - mesh[a + 2]) * (mesh[b + 3] - mesh[a + 3])) / 2;
    }
    check(Math.abs(area - N * N) < 0.5, `坡 ${k}：地面网格没有铺满，${area} / ${N * N} 格`);
    for (let o = 0; o < mesh.length; o += 7) if (mesh[o + 2] < N && mesh[o + 3] < N) off = Math.max(off, Math.abs(mesh[o + 5] - at(mesh[o + 2], mesh[o + 3])));
    check(off < 1e-3, `坡 ${k}：兵站的高度与画出来的坡面差 ${off} 级`);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        if (g.smoothWater[y * N + x] > 0.01) wet = Math.max(wet, ...[0.1, 0.5, 0.9].map((q) => Math.abs(at(x + q, y + q) - ((E[y * V + x] * (1 - q) + E[y * V + x + 1] * q) * (1 - q) + (E[(y + 1) * V + x] * (1 - q) + E[(y + 1) * V + x + 1] * q) * q))));
        const r = tournamentFortRadius((x + 0.5 - N / 2) * TAC_TILE_W, (y + 0.5 - N / 2) * TAC_TILE_H);
        for (const [lo, hi, want] of [[0, 8, 9], [11, 14, 6], [17, 20, 3]]) if (r > lo && r < hi) fort = Math.max(fort, Math.abs(at(x + 0.5, y + 0.5) - want));
        // 山脊的折角：原来每个角点一处硬折，现在要摊开
        if (x > 2 && y > 2 && x < N - 2 && y < N - 2) {
            let soft = true;
            for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) soft &&= g.softCorners()[(y + j) * V + x + i] === 1;
            if (!soft) continue;
            kinkWas = Math.max(kinkWas, Math.abs(E[(y - 1) * V + x] - 2 * E[y * V + x] + E[(y + 1) * V + x]) / 4);
            kinkNow = Math.max(kinkNow, Math.abs(at(x, y - 0.25) - 2 * at(x, y) + at(x, y + 0.25)));
        }
    }
    check(wet < 1e-3, `坡 ${k}：水面走样 ${wet.toFixed(3)} 级`);
    check(fort < 1e-3, `坡 ${k}：要塞台阶走样 ${fort.toFixed(3)} 级`);
    // 画出来的坡面要贴着公式走（按格子四角连会成锯齿）；山脚内外不许有台阶
    const F = g.fort, ring = (r: number, t: number, sx: number, sy: number): number => at(N / 2 + sx * (F.center - r * t), N / 2 + sy * r * (1 - t));
    let jag = 0, seam = 0;
    for (let r = 8; r <= F.foot; r += 0.1) for (let t = 0; t <= 1; t += 1 / (r * 4)) for (const sx of [-1, 1]) for (const sy of [-1, 1]) jag = Math.max(jag, Math.abs(ring(r, t, sx, sy) - F.elev(r * t, r * (1 - t))));
    for (let t = 0; t <= 1; t += 0.01) for (const sx of [-1, 1]) for (const sy of [-1, 1]) seam = Math.max(seam, Math.abs(ring(F.foot - 0.01, t, sx, sy) - ring(F.foot + 0.26, t, sx, sy)));
    check(jag < 0.5, `坡 ${k}：要塞坡边成锯齿，差 ${jag.toFixed(2)} 级`);
    for (const [wall, deck] of [[8.5, 9], [14.5, 6], [20.5, 3]]) {
        check(F.elev(0, wall) === deck && F.elev(wall, 0) === deck && F.elev(wall / 2, wall / 2) === deck, `坡 ${k}：离中心 ${wall} 格那道墙没站在 ${deck} 级台面上`);
        check(F.elev(0, wall + 1) < F.elev(wall / 2, wall / 2 + 1) - 0.3, `坡 ${k}：离中心 ${wall} 格那道台阶的角没磨圆`);
    }
    check(seam < 0.4, `坡 ${k}：要塞山脚接缝差 ${seam.toFixed(2)} 级`);
    check(F.elev(0, 0) === F.step * 3 && F.elev(0, F.foot) === 0 && F.elev(F.foot / 2, F.foot / 2) === 0, `坡 ${k}：要塞不是三道等高的坡，着色器分不清台和坡`);
    g.ensurePaintTerrain = async (id: number) => (id === 24 ? 3 : 5);
    await paintTournamentGround(g, new Uint8Array(N * N));
    const { paint } = g.editorBuffers();
    let brick = 0, spill = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        if (!paint[(y * N + x) * 4 + 3]) continue;
        const r = tournamentFortRadius((x + 0.5 - N / 2) * TAC_TILE_W, (y + 0.5 - N / 2) * TAC_TILE_H);
        if (r <= 9 + 1e-6) brick++; else spill++;
    }
    check(brick > 200 && !spill, `坡 ${k}：内城石砖 ${brick} 格，铺到坡上 ${spill} 格`);
    const level = at(pad.x, pad.y);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) check(Math.abs(at(pad.x + dx, pad.y + dy) - level) < 1e-3, `坡 ${k}：整平过的地基又斜了`);
}
console.log(`坡面 6 张：山脊最硬的折角 ${(kinkWas * 24).toFixed(1)} → ${(kinkNow * 24).toFixed(1)} 像素；建网最慢 ${slowMesh.toFixed(0)} 毫秒`);
check(kinkNow < kinkWas * 0.35, '山脊还有硬折角');

/** 坡面沿格子方向的折痕最长连成几格（2026-12-25 主人「两边的山体坡度，是直线。请优化」）。要塞的墙和坡本来就是直的，不算 */
const straightCrease = (mesh: Float32Array): number => {
    const S = 4, V = N * S + 1, e = (x: number, y: number): number => mesh[(y * V + x) * 7 + 5];
    let longest = 0;
    for (const down of [true, false]) for (let a = 2; a < V - 2; a++) for (let b = 0, run = 0; b < V; b++) {
        const gx = (down ? a : b) / S - N / 2, gy = (down ? b : a) / S - N / 2;
        const bend = (k: number): number => down ? Math.abs(e(a + k + 1, b) - 2 * e(a + k, b) + e(a + k - 1, b)) : Math.abs(e(b, a + k + 1) - 2 * e(b, a + k) + e(b, a + k - 1));
        const inside = Math.abs(gx) < 34 && Math.abs(gy) < 46 && tournamentFortRadius(gx * TAC_TILE_W, gy * TAC_TILE_H) > 25;
        // 只有这一条线上突然折一下，左右两条都平顺，才叫折痕
        run = inside && bend(0) > 0.18 && bend(0) > 1.6 * Math.max(bend(-1), bend(1)) ? run + 1 : 0;
        longest = Math.max(longest, run / S);
    }
    return longest;
};

// 7. 浅滩（2026-12-25 主人「为什么下雨河床还会干涸？」→「请改」）：真地面层上铺好，逐点问脚步
let creaseMax = 0;
for (const { kind, label } of TOURNAMENT_TERRAIN_LIST) {
    const dryLand = !fair.get(kind)?.pts;
    (globalThis as any).window = { location: { search: '?tourTerrain=' + kind } };
    for (const ice of dryLand ? [false] : [false, true]) {
        let mesh = new Float32Array(0);
        const ctx: any = new Proxy({}, { get: (_t, p: string) => p === 'bufferData' ? (_a: number, d: Float32Array | Uint32Array) => { if (d instanceof Float32Array) mesh = d; } : /^[A-Z_0-9]+$/.test(p) ? 1 : p === 'getShaderParameter' || p === 'getProgramParameter' ? () => true : p === 'getAttribLocation' ? () => 0 : () => ({}) });
        const data = { width: N, height: N, elev: new Float32Array(N * N), terrain: new Array(N * N).fill(0), speed: new Array(N * N).fill(100), header: {} };
        const g: any = new (Scene13GroundLayerGL as any)({ width: 1500, height: 900, getContext: () => ctx }, data, null, null, null, null);
        const edge = prepareTournamentGround(g, { seed: '滩', forestCover: 0.6, allowBorderForest: kind !== 'oasis' });
        if (!ice) {
            g.flushFoundation();
            g.rebuildBuffers();
            const crease = straightCrease(mesh);
            creaseMax = Math.max(creaseMax, crease);
            check(crease < 1, `${label} 山坡沿格子折出 ${crease.toFixed(1)} 格长的直线`);
        }
        if (dryLand) continue;
        g.isIce = ice;
        g.ensurePaintTerrain = async (id: number) => (id === 24 ? 3 : 5);
        await paintTournamentGround(g, edge.fords);
        const { paint, water } = g.editorBuffers(), W = N * TAC_TILE_W, H = N * TAC_TILE_H;
        let gravel = 0, shallow = 0, deep = 0, wrong = 0, dry = 0;
        for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) {
            const i = y * N + x;
            if (paint[i * 4 + 3] && paint[i * 4] === 5) gravel++;
            if (ice || Math.min(water[i], water[i + 1], water[i + N], water[i + N + 1]) < 0.45) {
                // 浅滩格里不许有露底的干地：四周都是浅滩，自己却画不出水
                if (!ice && edge.fords[i] === 255 && [1, -1, N, -N].every((d) => water[i + d] >= 0.45) && water[i] < 0.45) dry++;
                continue;
            }
            const speed = g.terrainSpeedAt((x + 0.5) * TAC_TILE_W, (y + 0.5) * TAC_TILE_H, W, H);
            if (edge.fords[i] >= 64) { shallow++; if (speed !== 0.68) wrong++; } else { deep++; if (speed !== 0.35) wrong++; }
        }
        if (ice) { check(!gravel, `${label} 冰面上铺了 ${gravel} 格湿砾石`); continue; }
        console.log(`  ${label}：浅水 ${shallow} 格，深水 ${deep} 格`);
        check(!wrong && !dry, `${label} 有 ${wrong} 格脚步不对、${dry} 格露底`);
    }
}
delete (globalThis as any).window;
console.log(`16 种布局：山坡沿格子的直线折痕最长 ${creaseMax.toFixed(1)} 格`);

// 8. 要塞建筑脚下的碎石垫地（2026-12-25 主人「城门口有一个道路铺垫，这个不要放这里，因为这里是山坡」）：不上坡、不出墙，门边民居的垫地不到门道
{
    let slope = 0, count = 0;
    for (const size of [1, 2, 3, 4]) for (let a = -20; a <= 20; a += 0.5) for (let b = -20; b <= 20; b += 0.5) {
        const r = Math.max(Math.abs(a), Math.abs(b)), rect = fortPadRect(a, b, size, size);
        const tier = r <= 8 ? [0, 9] : r >= 11 && r <= 13.5 ? [10, 15] : r >= 17 && r <= 19.5 ? [16, 21] : null;
        if (!tier || !rect) continue;
        count++;
        const [a0, a1, b0, b1] = rect, far = Math.max(-a0, a1, -b0, b1);
        // 方块里离圈心最近的一点
        const near = Math.max(Math.max(a0, -a1, 0), Math.max(b0, -b1, 0));
        if (far > tier[1] || near < tier[0]) slope++;
    }
    check(!slope, `要塞垫地有 ${slope} 处爬到坡上或出了墙`);
    // 城内建筑（2026-12-25 主人「改布局」）：互不重叠，都在本层台面上，门道空着，垫地不到城门口
    let overlap = 0, off = 0, lane = 0, mouth = 0;
    for (let k = 0; k < 64; k++) {
        const plan = tournamentFortBuildings(createRandom(`塞${k}`).next, k % 2 === 1).map((p) => ({ ...p, h: fortFootprint(p.b) / 2 }));
        const all = [...plan, { b: 'CASTLE', a: 0, bb: 0, h: 2, layer: 0 }];
        for (const [i, p] of all.entries()) {
            if (all.some((q, j) => j < i && Math.abs(p.a - q.a) < p.h + q.h && Math.abs(p.bb - q.bb) < p.h + q.h)) overlap++;
            const r = Math.max(Math.abs(p.a), Math.abs(p.bb)), [lo, hi] = [[0, 8], [10, 14], [16, 20]][p.layer];
            if (r + p.h > hi || (p.layer > 0 && r - p.h < lo)) off++;
            if (p.b === 'CASTLE') continue;
            // 门道：内圈、栅栏的门在轴线上，中圈的门离轴 7 格，都是 4 格宽，从门口通到上一层坡脚
            const along = Math.min(Math.abs(p.a), Math.abs(p.bb));
            if (along - p.h < 2 || (p.layer > 0 && Math.abs(along - 7) - p.h < 2)) lane++;
            const pad = fortPadRect(p.a, p.bb, p.h * 2, p.h * 2)!;
            for (const [g, at, wide] of [[8.5, 0, 0], [14.5, 7, 1], [14.5, -7, 1], [20.5, 0, 2]] as const) for (const [a, b] of [[g, at], [-g, at], [at, g], [at, -g]]) {
                if (wide === p.layer && pad[1] > a - 1 && pad[0] < a + 1 && pad[3] > b - 1 && pad[2] < b + 1) mouth++;
            }
        }
    }
    check(!overlap && !off && !lane && !mouth, `要塞建筑：重叠 ${overlap}，出台面 ${off}，占门道 ${lane}，垫地到门口 ${mouth}`);
    console.log(`要塞垫地：${count} 个位置都在本层台面上`);
}

console.log(bad ? `不合格 ${bad} 处` : '全部合格');
process.exit(bad ? 1 : 0);
