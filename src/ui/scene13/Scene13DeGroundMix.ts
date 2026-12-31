/**
 * 战术战场地面掺配（晋级赛、攻城、野战；史实专图除外）：照 DE 随机图脚本（gamedata_x2 目录下的 rms 与 inc）铺底图。
 *
 * 🔴 [2026-12-22 主人「底图是不是应该参杂着配置」「地图的生成模式一定要学习DE」「地图一定要多样性」]
 * DE 的做法：主地面铺底，再按 create_terrain 一层层撒杂地，每层写明用什么地面、占地百分比、分几团；
 * 杂地大多带 terrain_mask，不是整块盖住，而是透过一张斑驳遮罩撒在主地面上
 * （DE 本体 TerrainSolidLayer_ps 反汇编：颜色＝主地面×(1−遮罩)＋杂地×遮罩）。
 * 下面的搭配与铺法都抄自 DE 脚本，每场各随机抽一套。
 */
import { groundVariationFor } from './DecorFit';
import { createRandom } from './Random';
import { TAC_TILE_H, TAC_TILE_W, type Scene13GroundLayerGL } from './Scene13GroundLayerGL';
import { tournamentFortRadius } from './Scene13TournamentGround';

/** 一条 create_terrain：[第几种杂地, 占地百分比, 每 100×100 格分几团, 成团系数, 画法] */
type LayerOp = readonly [layer: number, percent: number, clumps: number, clumping: number, look: 'mask' | 'solid' | 'core'];
/** DE 地形成团系数默认 20；负数＝散碎 */
const CF = 20;

/** BASE_BLEND 体系的铺法，杂地全部带遮罩 */
const BLEND_RECIPES: Readonly<Record<string, readonly LayerOp[]>> = {
    // DE 这里第一层写的是 80（长成方块）；主人要边缘圆滑，取 30
    Arabia: [[0, 8, 4, 30, 'mask'], [0, 4, 6, CF, 'mask'], [1, 16, 24, CF, 'mask'], [2, 4, 24, CF, 'mask'], [3, 6, 24, CF, 'mask']],
    Graveyards: [[0, 12, 16, CF, 'mask'], [1, 6, 18, -10, 'mask'], [2, 8, 12, CF, 'mask'], [3, 4, 24, CF, 'mask']],
    Golden_Stream: [[0, 24, 64, CF, 'mask'], [1, 12, 12, -20, 'mask'], [2, 12, 16, CF, 'mask']],
    MountainRange: [[0, 8, 16, CF, 'mask'], [1, 4, 16, CF, 'mask'], [2, 12, 16, CF, 'mask']],
    Glacis: [[0, 8, 38, CF, 'mask'], [1, 4, 14, CF, 'mask'], [2, 4, 24, CF, 'mask'], [3, 6, 16, CF, 'mask'], [2, 2, 32, CF, 'mask'], [3, 2, 24, CF, 'mask']],
    Canals: [[0, 8, 16, CF, 'mask'], [1, 2, 12, -10, 'mask'], [2, 8, 12, CF, 'mask'], [3, 2, 24, CF, 'mask']],
};
/** 四季 LAYER 体系的铺法：第一种杂地是大团，外圈两格斑驳、中间实心 */
const LAYER_RECIPES: Readonly<Record<string, readonly LayerOp[]>> = {
    Mediterranean: [[0, 20, 16, CF, 'core'], [1, 5, 24, CF, 'solid'], [2, 2, 20, CF, 'mask'], [3, 1, 14, CF, 'mask']],
    Crater_Lake: [[0, 24, 36, CF, 'core'], [1, 5, 24, CF, 'mask'], [2, 2, 20, CF, 'mask'], [3, 1, 14, CF, 'mask']],
};
/** 雪地只用掺得少的铺法：DE 雪地战役图 13 张，雪占七成上下；掺多了就不像雪天 */
const SNOW_RECIPES = ['MountainRange', 'Glacis', 'Canals'] as const;
const SNOW_RE = /^(sno|sn2|snd|snf)$/;

/**
 * DE 脚本里「主地面 → 杂地」的全部搭配（BASE_BLEND_A～D），按脚本里的先后。
 * 去掉了：农田牧场贴图（我们的田是单独摆的）、草地和雪地上的橙土 des、ds4（太跳）、不下雪的地上的雪、
 * 雪地和沙漠里的嫩绿草（grs、gr2、gr3、gr6、fo2：下雪天、荒漠里冒青草对不上）。
 */
const BLEND_MIX: Readonly<Record<string, readonly string[]>> = {
    des: ['qs pal gr5', 'gr7 ds4 ds3', 'ds3 ds5', 'ds3 gr5 ds4', 'ds3 gr5 ds5'],
    ds3: ['grs gr3 gr2', 'grs gr7 for', 'underbrush_leaves gr7 for gr4', 'des grs ds5', 'ds2 grs ds5', 'grs gr3 gr2 gr7', 'grs gr3 gr2 ds5'],
    for: ['gr7 gr4', 'gr7 gr3 gr2', 'gr2 gr7 gr4'],
    gr2: ['for gr3', 'ds3 gr3 gr7', 'gr7 gr4 for ds3', 'for gr7 ds3', 'pal gr3', 'gr7 underbrush_leaves gr3', 'for gr7 gr3 gr4'],
    gr3: ['gr7 ds3', 'ds3 gr2 grs gr7', 'gr7 gr2 ds3', 'for gr7 gr4', 'ds3 gr2 grs', 'ds3 grs'],
    gr4: ['ds3 gr3', 'ds3 gr3 gr7', 'gr7 for gravel_default grs', 'gr7 gr3 for', 'gr7 gr2 for ds3', 'ds3 grs', 'grs gr6 for ds3', 'gr7 gr3 gravel_default'],
    gr5: ['ds3 des ds4', 'ds4 ds3 des grs', 'des ds4 ds3 grs', 'ds5 des ds3', 'des ds3 ds4', 'grs ds3 des', 'gr7 ds4 grs ds3'],
    gr6: ['fo2 gr7 gr3 for', 'fo2 gr4', 'ds3 gr3 gr4', 'grs for gr3', 'for fo2 ds3 grs', 'fo2 for gr2', 'for ds3 fo2 grs', 'grs gr3 gr2 for', 'gr2 fo2', 'gr4 grs fo2', 'grs for gr2 gr4', 'fo2 for gr3', 'gr4 for grs', 'grs gr7 fo2 for', 'for gr4 fo2', 'fo2 for', 'for gr7 fo2 grs', 'for fo2 grs ds3', 'fo2 grs gr4 for', 'ds3 grs'],
    gr7: ['gr6 grs gr3', 'gr4 ds3', 'gr2 gr4 for grs', 'gr4 ds3 for ds5', 'ds3 gr3 gr4', 'grs gr2 for', 'ds3 gr3 grs for', 'grs gr6 for ds3', 'gr3 gr2', 'grs gr4 for', 'gr4 grs gravel_default', 'gr4 underbrush_leaves gr3', 'gr3 gr4 for', 'grs gr6 for gr4', 'gr2 grs gr4', 'gr4 ds3 for', 'gr4 for', 'for underbrush_leaves gr3', 'for gr3', 'grs gr3 gr2 ds3', 'grs gr3 gr2'],
    grs: ['gr7 ds3', 'gr6 gr7 for', 'ds2 ds3 gr3', 'ds3 gr3 gr7 for', 'ds3 for gr4', 'underbrush_leaves gr7 for gr4', 'for gr7 gr4 ds5', 'gr2 gr3', 'gr6 gr4 for', 'gr7 gr2 ds3', 'gr3 gr2 gr7', 'ds3 gr4 ds5', 'for gr2', 'for gr4 gr7 gr2', 'ds3 gr2', 'gr7 for', 'gr7 gr3 for', 'for gr7 gr4', 'for gr7 gr3', 'for gr4 gr7', 'gr3 gr2 ds3'],
    pal: ['ds2 des', 'des ds3 qs', 'ds2 des qs', 'des qs', 'qs ds3 des', 'ds3 qs gr5', 'qs des ds5', 'qs ds5 des', 'qs des'],
    sn2: ['ds3 gr7 for'],
    sno: ['gr4 gr7'],
    // DE 掺配脚本不拿黄土、热带林地当主地面，这两行另有依据：
    // 黄土——前两条是脚本里黄土与别的杂地同场的搭配（Baltic 等四图、Arena），后五条是 DE 战役图里黄土最多的五张实际掺的（嫩绿草照上面的规矩去掉）；
    // 热带林地——脚本里它总与丛林草 gr6 同场，把两者主次对调（Arabia、Glade、Shoals、Baltic、Arena）
    ds2: ['des pal qs ds5', 'ds3 gr3', 'gr3 ds5 des gr7', 'des gr3 ds3 gr7', 'ds4 gr7 des ds3', 'ds3 des gr3', 'ds4 des ds5 gr3'],
    fo2: ['gr6 gr7 gr3 for', 'gr6 for gr2 gr7', 'gr6 for gr3', 'gr6 grs gr4 for', 'gr6 ds3 grs gr2', 'gr6 gr4 grs'],
};

/** DE 四季脚本 F_seasons.inc 等处的搭配（LAYER_B、C、E、F） */
const LAYER_MIX: Readonly<Record<string, readonly string[]>> = {
    des: ['pal ds4 ds3 gr5', 'ds2 pal', 'pal ds2', 'pal ds4'],
    ds2: ['ds3 des'],
    ds3: ['pal des', 'for gr7 grs ds4', 'gr7 for grs ds4', 'gr4 pal gr7 ds4', 'grs gr7 for'],
    ds4: ['gr5 pal gr7 des', 'gr5 des pal1 pal', 'pal des gr5 qs', 'pal des gr5 gr7'],
    fo2: ['gr6 gr2 gr4 for'],
    for: ['ds3 grs', 'grs ds3', 'gr2 gr3', 'gr2 grs gr3', 'grs gr4 gr7 gr2', 'ds3 gr7 grs', 'gr4 fo2 grs gr6', 'grs gr2'],
    gr2: ['grs gr3', 'for gr3', 'gr3 grs', 'for grs gr3', 'grs gr3 for', 'gr3 grs ds3 gr4', 'gr4 gr7 for grs', 'fo2 gr6 gr4 for', 'gr3 grs ds3', 'gr3 gr7 ds3', 'for grs', 'gr3 gr7', 'grs for'],
    gr3: ['ds3 grs', 'gr2 for', 'for grs gr2', 'gr2 gr7 gr4 grs', 'gr7 ds5 gr4', 'ds5 gr7 gr4', 'grs gr7 for', 'ds3 gr2'],
    gr4: ['for grs gr7 gr2', 'fo2 gr6 gr2 for', 'gr6 gr2 for fo2', 'gr7 gr2 gr3 ds3'],
    gr5: ['ds4 des pal1 pal', 'gr7 ds4 pal1 qs', 'ds3 ds4 des gr7', 'des ds4 pal1 pal', 'ds4 des', 'ds4 gr3'],
    gr6: ['fo2 gr2 gr4 for', 'gr4 fo2 gr2 for', 'fo2 gr4 for', 'for gr2'],
    gr7: ['gr4 for gr2 grs', 'for ds3 grs ds4', 'ds4 ds3 grs for', 'ds4 gr5 pal qs', 'gr4 gr3 ds3', 'grs gr4 gr2 ds5', 'gr3 ds5 gr4', 'ds5 gr4 gr3', 'gr4 ds3 gr3 ds5', 'gr3 for gr4', 'ds5 gr3'],
    grs: ['gr2 gr3', 'gr3 ds3', 'for gr3', 'for gr2 gr3', 'for gr2 gr7 gr4', 'gr3 gr2 gr7 gr4', 'for gr2', 'gr3 gr2'],
    pal: ['des ds2', 'des ds4 ds3 gr5', 'gr5 des ds3 ds4', 'gr5 ds4 gr4 ds3', 'gr7 des qs ds4'],
    pal1: ['ds4 gr5 des pal'],
    sno: ['gr7 for', 'ds3 gr7 for'],
};

export interface GroundMixPlan { recipe: string; layers: readonly string[]; ops: readonly LayerOp[] }

/** 这种主地面能抽到的全部「搭配 × 铺法」 */
export function groundMixChoices(baseTile: string): GroundMixPlan[] {
    const snow = SNOW_RE.test(baseTile);
    const src = snow && !BLEND_MIX[baseTile] ? 'sno' : baseTile;
    const plans: GroundMixPlan[] = [];
    const add = (lists: readonly string[], recipes: Readonly<Record<string, readonly LayerOp[]>>, names: readonly string[]) => {
        for (const list of lists) for (const recipe of names) plans.push({ recipe, layers: list.split(' '), ops: recipes[recipe] });
    };
    if (snow) add([...(BLEND_MIX[src] ?? []), ...(LAYER_MIX[src] ?? [])], BLEND_RECIPES, SNOW_RECIPES);
    else {
        add(BLEND_MIX[src] ?? [], BLEND_RECIPES, Object.keys(BLEND_RECIPES));
        add(LAYER_MIX[src] ?? [], LAYER_RECIPES, Object.keys(LAYER_RECIPES));
    }
    // DE 脚本里没有可用搭配的（流沙、砾石、裸岩等）：用同色系变体表，铺法照旧
    if (!plans.length && groundVariationFor(src).length) add([groundVariationFor(src).join(' ')], BLEND_RECIPES, Object.keys(BLEND_RECIPES));
    return plans;
}

/**
 * 按一条 create_terrain 长出杂地：先撒种子（彼此隔开一个团的半径），各团轮流吞下代价最低的邻格，
 * 代价＝随机(0～99) − 成团系数×四邻里本团的格数。free 的格子才能长；返回长到的格子，已从 free 里划走。
 */
export function growClumps(N: number, free: Uint8Array, target: number, clumps: number, clumping: number, rnd: () => number): number[] {
    const cand: number[] = [];
    for (let i = 0; i < free.length; i++) if (free[i]) cand.push(i);
    target = Math.min(Math.round(target), cand.length);
    const owner = new Map<number, number>();
    const edge: [number, number][][] = [];
    const near = (i: number): number[] => {
        const x = i % N, out: number[] = [];
        if (x > 0) out.push(i - 1);
        if (x < N - 1) out.push(i + 1);
        if (i >= N) out.push(i - N);
        if (i < free.length - N) out.push(i + N);
        return out;
    };
    const take = (i: number, c: number): void => {
        free[i] = 0;
        owner.set(i, c);
        for (const j of near(i)) {
            if (!free[j]) continue;
            edge[c].push([rnd() * 100 - clumping * near(j).filter((k) => owner.get(k) === c).length, j]);
        }
    };
    const apart = Math.sqrt(target / clumps / Math.PI);
    const seeds: number[] = [];
    for (let tries = 0; tries < clumps * 30 && seeds.length < Math.min(clumps, target); tries++) {
        const i = cand[Math.floor(rnd() * cand.length)];
        if (!free[i] || seeds.some((s) => Math.max(Math.abs(s % N - i % N), Math.abs(Math.floor(s / N) - Math.floor(i / N))) <= apart)) continue;
        edge.push([]);
        take(i, seeds.push(i) - 1);
    }
    for (let grew = true; grew && owner.size < target;) {
        grew = false;
        for (let c = 0; c < edge.length && owner.size < target; c++) {
            const e = edge[c];
            while (e.length) {
                let m = 0;
                for (let k = 1; k < e.length; k++) if (e[k][0] < e[m][0]) m = k;
                const j = e[m][1];
                e[m] = e[e.length - 1];
                e.pop();
                if (!free[j]) continue;
                take(j, c);
                grew = true;
                break;
            }
        }
    }
    return [...owner.keys()];
}

/**
 * 在空地上铺一套杂地：ids＝每格用第几张合成图（−1＝仍是主地面，编号见 mixTexture），cover＝该格盖多厚（0～1）。
 * 团块是一格格长的，直接铺会露出直线和直角，所以边缘按邻格加权压薄、再抖一点，着色器插值后就是圆的。
 */
export function layGroundMix(N: number, ground: Uint8Array, plan: GroundMixPlan, rnd: () => number): { ids: Int8Array; cover: Float32Array } {
    const free = ground.slice();
    const out = new Int8Array(N * N).fill(-1);
    const room = free.reduce((a, b) => a + b, 0);
    for (const [slot, percent, clumps, clumping, look] of plan.ops) {
        const layer = slot % plan.layers.length;   // 搭配里杂地不够四种就轮着用，总量不变
        const cells = growClumps(N, free, (room * percent) / 100, Math.max(1, Math.round((clumps * room) / 10000)), clumping, rnd);
        const own = new Set(cells);
        // 大团外圈两格是斑驳过渡（DE：spacing_to_other_terrain_types 2 之内改叠主地面）
        const inner = (i: number): boolean => {
            const x = i % N, y = Math.floor(i / N);
            for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
                const X = x + dx, Y = y + dy;
                if (X >= 0 && Y >= 0 && X < N && Y < N && !own.has(Y * N + X)) return false;
            }
            return true;
        };
        for (const i of cells) out[i] = layer * 3 + (look === 'mask' ? 0 : look === 'solid' || inner(i) ? 1 : 2);
    }
    const ids = out.slice(), cover = new Float32Array(N * N);
    for (let i = 0; i < out.length; i++) {
        if (!ground[i]) continue;
        const x = i % N, y = Math.floor(i / N);
        let sum = 0, best = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const X = x + dx, Y = y + dy;
            if (X < 0 || Y < 0 || X >= N || Y >= N || out[Y * N + X] < 0) continue;
            const w = dx || dy ? (dx && dy ? 1 : 2) : 8;
            sum += w;
            if (out[i] < 0 && w > best) { best = w; ids[i] = out[Y * N + X]; }
        }
        cover[i] = sum === 0 || sum === 20 ? sum / 20 : Math.min(1, Math.max(0.01, sum / 20 + (rnd() - 0.5) * 0.3));
    }
    return { ids, cover };
}

/** 编号 → 合成图怎么叠：0 杂地透过遮罩撒在主地面上，1 整块杂地，2 主地面透过遮罩撒在杂地上（大团外圈） */
export function mixTexture(baseTile: string, plan: GroundMixPlan, id: number): { under: string; over: string | null } {
    const tile = plan.layers[Math.floor(id / 3)];
    return id % 3 === 0 ? { under: baseTile, over: tile } : id % 3 === 1 ? { under: tile, over: null } : { under: tile, over: baseTile };
}

/** 开场给主地面掺上抽到的杂地。muddy＝当地是黑土、水稻土，只抽掺污泥的搭配；forts＝晋级赛，避开左右两座要塞。只动贴图，不影响行军速度与胜负 */
export async function paintDeGroundMix(gl: Scene13GroundLayerGL, baseTile: string, seed: string, muddy = false, forts = true): Promise<void> {
    const rnd = createRandom(`${seed}|地面掺配`).next;
    const all = groundMixChoices(baseTile);
    const mud = muddy && !SNOW_RE.test(baseTile) ? all.filter((p) => p.layers.includes('gr4')) : [];
    const choices = mud.length ? mud : all;
    if (!choices.length) return;
    const plan = choices[Math.floor(rnd() * choices.length)];
    const { N, field, water, forest, paint } = gl.editorBuffers();
    const free = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const k = j * N + i;
        const wet = Math.max(water[k], i ? water[k - 1] : 0, i < N - 1 ? water[k + 1] : 0, j ? water[k - N] : 0, j < N - 1 ? water[k + N] : 0);
        // 水边、岸沙、林地、踩出的泥地、道路田地、要塞山坡都不掺
        if (wet > 0.1 || forest[k] > 0.2 || paint[k * 4 + 3] || (field && (field[k * 4 + 1] > 40 || field[k * 4 + 3] > 50))) continue;
        if (forts && tournamentFortRadius((i + 0.5 - N / 2) * TAC_TILE_W, (j + 0.5 - N / 2) * TAC_TILE_H) <= 23.5) continue;
        free[k] = 1;
    }
    const { ids, cover } = layGroundMix(N, free, plan, rnd);
    const used = [...new Set(ids)].filter((id) => id >= 0);
    const slots = await gl.ensurePaintBlends(used.map((id) => mixTexture(baseTile, plan, id)));
    const slotOf = new Map(used.map((id, n) => [id, slots[n]]));
    for (let k = 0; k < ids.length; k++) {
        const slot = slotOf.get(ids[k]) ?? -1;
        if (slot >= 0) paint.set([slot, 0, 0, Math.round(cover[k] * 255)], k * 4);
    }
    gl.markEdited(false);
    gl.flushFoundation();
    console.info(`[Scene13WarLayer] 🌱 地面掺配：${baseTile} 掺 ${plan.layers.join('、')}，铺法 ${plan.recipe}`);
}
