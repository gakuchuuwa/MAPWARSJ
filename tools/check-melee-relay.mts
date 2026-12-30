/** 乱斗接力：先算分几批，头阵、保底、中间匀开；一批装得下几员就上几员，前面的都败了也不提前来，等自己那一批。用法：npm test -- melee-relay */
import assert from 'node:assert/strict';

const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { window: globalThis, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
  document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null }, addEventListener() {}, removeEventListener() {}, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080,
  location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }) });
const { planGeneralWaves, poolPop, sharePool, waveCountOf } = await import('../src/ui/scene13/Scene13Relay');
const { Scene13WarLayer } = await import('../src/ui/Scene13WarLayer');
const { battleOrder, endDuty, pickLead, rotatedOrder } = await import('../src/legion/CorpsLineup');
const { endMeleeDuty, meleeLineup, pickCorpsStaff } = await import('../src/legion/MeleeCorps');
const { getGeneralProfile } = await import('../src/data/general-skills/profiles');
const { getGeneralBirthYear } = await import('../src/data/GeneralLifeYears');
const { buildMeleeRoster } = await import('../src/events/meleeSeating');

const ports = (pops: number[], pool = 0, leads = 'g'): any[] => pops.map((pop, lane) => ({ f: 0, pop, pool, lane, commander: lane === 9 || undefined, leads: lane === 9 ? leads : undefined }));
const MIX = [1, 1, 2, 2, 3, 3, 1, 1, 1, 1];

// 平均分：一个不少，每员都有兵，主将队总有人，各员相差不过一个大块头
for (const pool of [3, 37, 400]) for (const n of [1, 3, 5]) {
    const waves = [ports(MIX, pool), ...Array.from({ length: n - 1 }, () => ports(MIX))], before = poolPop(waves[0]);
    sharePool(waves, 100);
    const each = waves.map(poolPop);
    assert.equal(each.reduce((a, b) => a + b), before);
    assert.ok(Math.max(...each) - Math.min(...each) <= 3 && waves.every((w) => w[9].pool > 0 && w[9].pool <= 100), `${pool} ${n}`);
}
// 兵先给主将队：最多一千人，也不超过这员武将名下的一半；其余九队平摊
for (const [men, n, want] of [[500, 1, 100], [100, 1, 50], [500, 5, 50], [300, 5, 30], [1000, 5, 100], [2000, 5, 100], [1000, 3, 100], [5000, 5, 100]]) {
    const waves = Array.from({ length: n }, (_, i) => ports(Array(10).fill(1), i ? 0 : men / 10));
    sharePool(waves, 100, [], 1000);
    assert.deepEqual([waves.map((w) => w[9].pool), waves.reduce((s, w) => s + poolPop(w), 0)], [Array(n).fill(want), men], `${n} 将 ${men * 10} 兵`);
    for (const w of waves) { const nine = w.slice(0, 9).map((p) => p.pool); assert.ok(Math.max(...nine) - Math.min(...nine) <= 1); }
}
// 一员武将带五万：主将队只有一支一千人，其余四万九归九队，一个不少
{
    const w = ports(Array(10).fill(1), 500);
    sharePool([w], 100);
    assert.equal(w[9].pool, 100);
    assert.ok(poolPop(w) === 5000 && w.slice(0, 9).every((p) => p.pool >= 544 && p.pool <= 545));
    // 没有主将队的一方照旧九队平摊
    const g = ports(Array(9).fill(1), 500); sharePool([g], 100); assert.ok(g.every((p) => p.pool === 500));
}
// 先算全军分几批，再按「头阵 → 保底坐镇 → 中间均分」排武将上阵批次
{
    assert.deepEqual([waveCountOf(1000, 1000), waveCountOf(1250, 1000), waveCountOf(1251, 1000), waveCountOf(2250, 1000), waveCountOf(5000, 1000), waveCountOf(8000, 1000)], [1, 1, 2, 2, 5, 8]);
    assert.deepEqual(planGeneralWaves(1, 5), [0], '单将多波打头阵');
    assert.deepEqual(planGeneralWaves(2, 5), [0, 4], '两将五波：头阵 + 保底末批');
    assert.deepEqual(planGeneralWaves(3, 5), [0, 2, 4], '三将五波：头阵 + 中间 + 保底');
    assert.deepEqual(planGeneralWaves(5, 8), [0, 2, 4, 5, 7], '五将八波：头阵 + 中间均分 + 保底末批');
    assert.deepEqual(planGeneralWaves(5, 2), [0, 0, 0, 1, 1], '将多波少：按批均摊，头尾有将');
    assert.deepEqual(planGeneralWaves(5, 1), [0, 0, 0, 0, 0], '全军一批：全员同波上阵');
    // 两将五万：按批权重分兵，g1 占 4 批（4000）、保底将 g2 占最后 1 批（1000）
    const w2 = ['g1', 'g2'].map((g, i) => ports(Array(10).fill(1), i ? 0 : 500, g));
    sharePool(w2, 100, [], 1000);
    assert.deepEqual(w2.map(poolPop), [4000, 1000]);
    // 五将八万：按 [0,2,4,5,7] 跨度 [2,2,1,2,1] 分兵，最后保底将刚好带 1 批（1000）
    const w5 = ['g1', 'g2', 'g3', 'g4', 'g5'].map((g, i) => ports(Array(10).fill(1), i ? 0 : 800, g));
    sharePool(w5, 100, [], 1000);
    assert.deepEqual(w5.map(poolPop), [2000, 2000, 1000, 2000, 1000]);
}

// 上几员只看有几员武将，和兵数无关
const unit = (n: number): any => ({ factionId: 'x', getEntity: () => ({ staffGeneralIds: Array.from({ length: n - 1 }, (_, i) => `s${i}`), generalId: 'lead' }) });
for (const [n, want] of [[1, 1], [3, 3], [7, 5]]) assert.equal(meleeLineup([unit(n)], 'lead', new Set(), new Set()).length, want);

// 挑将与上场先后：先名将，名将里先同一代，不分男女；头阵、坐镇先尽名将
{
    const all = [...buildMeleeRoster().generals.keys()], famed = (id: string): boolean => getGeneralProfile(id)?.tier === 'famous';
    const kind = (id: string): string => famed(id) ? '名' : '普';
    const born = (id: string): number => getGeneralBirthYear(id) ?? -9999;
    const peers = all.filter((id) => Math.abs(born(id) - 170) <= 15);   // 汉末这一代
    const M = peers.filter((id) => kind(id) === '名').slice(0, 7), P = peers.filter((id) => kind(id) === '普').slice(0, 7);
    assert.ok(M.length === 7 && P.length === 7 && famed('tujia_d_qinliangyu'));
    const corps = (lead: string, idle: string[]): string => battleOrder([lead, ...pickCorpsStaff(lead, idle)]).map(kind).join('');
    for (const [lead, idle, want] of [
        [M[0], [...P, ...M], '名名名名名'], [M[0], [...P, M[1], M[2], M[3]], '名普名名名'], [M[0], [...P, M[1], M[2]], '名普名普名'], [M[0], [M[1], ...P], '名普普普名'], [M[0], P, '名普普普普'],
        [P[0], P, '普普普普普'], [P[0], [...M, ...P], '名普名名名'], [M[0], [M[1]], '名名'], [M[0], [P[0]], '名普'], [P[0], [M[0]], '名普'], [M[0], [], '名'],
    ] as [string, string[], string][]) assert.equal(corps(lead, idle), want);
    // 隔代的名将先于同代的普将；同是名将，由近到远挑
    const far = (gap: number): string => all.find((id) => famed(id) && Math.abs(born(id) - born(M[0]) - gap) <= 20)!;
    const near = far(150), later = far(600);
    assert.ok(near && later);
    assert.deepEqual(pickCorpsStaff(M[0], [later, near, ...P.slice(0, 4)]), [near, later, P[0], P[1]], '同代的普将挤掉了名将');
    assert.deepEqual(pickCorpsStaff(M[0], [later, near, P[0], M[1]]), [M[1], near, later, P[0]], '名将没由近到远挑');
    // 乱斗、远征：头阵、坐镇打完一场就换人，名将优先，不固定一个人
    const fight = (ids: string[], rounds: number): [string, string][] => Array.from({ length: rounds }, () => {
        const order = rotatedOrder(ids);
        assert.deepEqual([...order].sort(), [...ids].sort(), '上场的人多了或少了');
        for (let i = 0; i < 5; i++) assert.deepEqual(rotatedOrder(ids), order, '一场没打完，先后就变了');
        endDuty(order);
        return [order[0], order.at(-1)!];
    });
    const swapped = (posts: [string, string][]): void => posts.slice(1).forEach(([a, b], i) => assert.ok(a !== posts[i][0] && b !== posts[i][1], '同一位置连着两场是同一个人'));
    {   // 五员都是名将（远征）：上一场的两位下一场都不上，个个轮得到，两个位置都坐过
        const five = M.slice(0, 5), posts = fight(five, 60);
        posts.slice(1).forEach((p, i) => assert.ok(!p.some((id) => posts[i].includes(id)), '打完一场没换下'));
        for (const at of [0, 1]) assert.equal(new Set(posts.map((p) => p[at])).size, 5, '有人一直轮不到');
        assert.ok(new Set(posts.map((p) => p.join())).size > 6, '轮来轮去就那几对');
    }
    {   // 三员名将加两普：两个位置都是名将，同一位置不连任，三员都轮到
        const posts = fight([M[0], M[1], M[2], P[0], P[1]], 40);
        swapped(posts);
        assert.deepEqual([posts.flat().every((id) => M.includes(id)), new Set(posts.map((p) => p[0])).size, new Set(posts.map((p) => p[1])).size], [true, 3, 3]);
    }
    {   // 两员名将：每场都是这两位，前后对调；一员名将：场场他打头阵，坐镇其余的人轮；没有名将：全员轮
        const two = fight([M[0], M[1], P[0], P[1]], 6), one = fight([M[3], P[0], P[1], P[2]], 12), none = fight(P.slice(0, 5), 30);
        for (const posts of [two, none]) swapped(posts);
        assert.ok(two.every((p) => p.every((id) => M.includes(id))) && one.every((p, i) => p[0] === M[3] && p[1] !== one[i - 1]?.[1]));
        assert.deepEqual([new Set(one.flat()).size, new Set(none.map((p) => p[0])).size, new Set(none.map((p) => p[1])).size], [4, 5, 5]);
    }
    assert.deepEqual([rotatedOrder([M[0]]), rotatedOrder([])], [[M[0]], []]);
    // 主将：有名将就在名将里随机，个个有份；没有名将才在普将里随机
    const leads = (ids: string[]): string[] => [...new Set(Array.from({ length: 400 }, () => pickLead(ids.map((generalId) => ({ generalId })))!.generalId))].sort();
    assert.deepEqual([leads([...P, ...M]), leads(P), pickLead([])], [[...M].sort(), [...P].sort(), null]);
    // 两支军团会战：合起来挑五员，不是谁先到谁上；一员不重
    const army = (ids: string[]): any => ({ factionId: 'x', getEntity: () => ({ generalId: ids[0], staffGeneralIds: ids.slice(1) }) });
    const both = meleeLineup([army([M[0], P[0], P[1], P[2]]), army([M[1], M[2], M[3], P[3]])], M[0], new Set(), new Set()).map((g: any) => g.generalId);
    assert.deepEqual([both.includes(M[0]), both.map(kind).join(''), new Set(both).size], [true, '名普名名名', 5]);
    assert.deepEqual(meleeLineup([], null, new Set(), new Set()), []);
}

function scene(pool: number, men: any[] = []): any {
    const waves = ['g1', 'g2', 'g3', 'g4', 'g5'].map((g, i) => ports(MIX, i ? 0 : pool, g)), [first] = waves;
    if (pool) sharePool(waves, 100);
    const reserves = waves.slice(1).map((ports, i) => ({ generalId: `g${i + 2}`, ports }));
    return Object.assign(Object.create(Scene13WarLayer.prototype), {
        deployT: 0, sideCap: 1000, batchSeq: [0, 0], men, spawns: [...first], tournament: null, sideGeneralId: ['g1', 'e1'], setCommand(f: 0 | 1, id: string) { this.sideGeneralId[f] = id; },
        relay: { pools: waves.flat(), reserves: [reserves, []], waveOut: [1, 1], heirs: [[], []], standing: [new Set(), new Set()], fallen: [[], []], risen: [[], []] },
    });
}
const leaders = (list: any[]): string[] => list.filter((p) => p.commander && p.pool > 0).map((p) => p.leads);
const man = (lane: number, leads?: string): any => ({ f: 0, hp: 1, lane, leads, x: lane, y: 0, pop: 1 });

// 全军一万（粟特那一仗）：开场五员一起上，各领两千
{
    const s = scene(62), all = poolPop(s.relay.pools), out = s.relayBatch(0, [...s.spawns]);
    assert.deepEqual([leaders(out), poolPop(out), s.relay.waveOut[0], s.relay.heirs[0]], [['g1', 'g2', 'g3', 'g4', 'g5'], all, 5, ['g2', 'g3', 'g4', 'g5']]);
}
// 全军约两万：一批装得下三员，先三员、后两员
{
    const s = scene(120), out = s.relayBatch(0, [...s.spawns]);
    assert.deepEqual(leaders(out), ['g1', 'g2', 'g3']);
    for (const p of out) p.pool = 0;
    assert.deepEqual(leaders(s.relayBatch(0, [])), ['g4', 'g5']);
}
// 全军两万八（每员五千六）：两员凑一批，不许只上半批
assert.deepEqual(leaders(((s) => s.relayBatch(0, [...s.spawns]))(scene(175))), ['g1', 'g2']);
// 全军五万以上：一批一员；前一员兵没出完就败了，剩下的归下一员
{
    const s = scene(400);
    assert.deepEqual(leaders(s.relayBatch(0, [...s.spawns])), ['g1']);
    const rest = poolPop(s.spawns), own = poolPop(s.relay.reserves[0][0].ports), all = poolPop(s.relay.pools);
    s.relay.fallen[0].push('g1');
    const out = s.relayBatch(0, [...s.spawns]);
    assert.deepEqual([leaders(out), poolPop(out), poolPop(s.relay.pools), s.relay.waveOut[0]], [['g2'], rest + own, all, 2]);
}
// 下一员的兵被计策抽光：剩下四员重新分三批，头一批两员，照样有兵
{
    const s = scene(300);
    for (const p of [...s.spawns, ...s.relay.reserves[0][0].ports]) p.pool = 0;
    assert.deepEqual(leaders(s.relayBatch(0, [])), ['g2', 'g3']);
    assert.ok(s.relay.reserves[0].every((w: any) => poolPop(w.ports) > 0));
    assert.deepEqual(s.relay.reserves[0].map((w: any) => w.deployWave), [1, 2]);
}
// 名下都没有兵了：主将还在就不换；他败了，余下四员依次接过一队，直到五员上完
{
    const men = [...Array.from({ length: 4 }, () => man(9, 'g1')), ...[0, 1, 2, 3, 4].flatMap((l) => Array.from({ length: 10 - l }, () => man(l)))];
    const s = scene(0, men);
    s.tickTournamentCommand();
    assert.equal(s.relayBatch(0, []).length, 0);
    assert.equal(s.relay.reserves[0].length, 4, '主将还在，不换');
    for (const [now, next] of [['g1', 'g2'], ['g2', 'g3'], ['g3', 'g4'], ['g4', 'g5']]) {
        for (const m of men) if (m.leads === now) m.hp = 0;
        s.tickTournamentCommand();
        s.relayBatch(0, []);
        s.tickTournamentCommand();
        assert.equal(s.sideGeneralId[0], next);
        assert.equal(men.filter((m) => m.hp > 0 && m.leads === next && m.std).length, 1, `${next} 有且只有一面将旗`);
    }
    assert.deepEqual([s.relay.fallen[0], s.relay.risen[0], s.relay.waveOut[0]], [['g1', 'g2', 'g3', 'g4'], ['g2', 'g3', 'g4', 'g5'], 5]);
}
// 保底坐镇：两将五万，不论头阵将 g1 还在还是已败阵，只要前面余兵超一波，保底将 g2 都留到最后一波再上
for (const beaten of [false, true]) {
    const waves = ['g1', 'g2'].map((g, i) => ports(Array(10).fill(1), i ? 0 : 500, g));
    sharePool(waves, 100, [], 1000);
    const s: any = Object.assign(Object.create(Scene13WarLayer.prototype), {
        deployT: 0, sideCap: 1000, batchSeq: [1, 0], men: [], spawns: [...waves[0]], tournament: null, sideGeneralId: ['g1', 'e1'], setCommand(f: 0 | 1, id: string) { this.sideGeneralId[f] = id; },
        relay: { pools: waves.flat(), reserves: [[{ generalId: 'g2', ports: waves[1], deployWave: 4 }], []], waveOut: [1, 1], heirs: [[], []], standing: [new Set(beaten ? [] : ['g1']), new Set()], fallen: [beaten ? ['g1'] : [], []], risen: [[], []] },
    });
    // 此时 g1 还剩 4000 兵（>1250），无论 g1 是否已败阵，g2 都必须按兵不动
    assert.deepEqual(leaders(s.relayBatch(0, [...s.spawns])), ['g1']);
    assert.equal(s.relay.reserves[0].length, 1, '余兵仍超一波时，保底将不能提前拉出');
    // 等 g1 余兵出光（或只剩不到 0.25 万），进入最后一波，保底将 g2 正式上阵
    for (const p of s.spawns) p.pool = 0;
    s.batchSeq[0] = 4;
    assert.deepEqual(leaders(s.relayBatch(0, [])), ['g2']);
    assert.equal(s.relay.reserves[0].length, 0);
}
// 照开局的真流程分兵、排批次，一批批出完：不论几员几万兵、前面武将败不败阵，头一批必有头阵将、最后一批必有保底将，一员不漏、一兵不少
for (const spent of [false, true]) for (const G of [2, 3, 4, 5]) for (const total of [500, 1000, 1260, 1600, 2000, 2300, 3000, 4000, 5000, 6000, 8000, 9000, 10000, 12000]) {
    const waves = Array.from({ length: G }, (_, g) => ports(Array(10).fill(1), g ? 0 : total / 10, `g${g + 1}`).map((p) => ({ ...p, key: 'militia', x: 0, y: p.lane * 300, row: 0, spawned: 0, slotN: 0 }))) as any[];
    sharePool(waves, 100, [], 1000);
    const sched = planGeneralWaves(G, waveCountOf(total, 1000));
    const s: any = Object.assign(Object.create(Scene13WarLayer.prototype), { men: [], spawns: [...waves[0]], tournament: null, viewerAid: null, viewerTroopSource: null, battleType: 'field', deCity: null, sideCap: 1000, trigger: 500, batchCd: 0, batchSeq: [0, 0], deployT: 1, marching: false, waveMarch: [false, false], adv: [0, 0], manSeq: 1, battleSec: 0,
        advanceVec: [{ x: 1, y: 0 }, { x: -1, y: 0 }], sideVec: [{ x: 0, y: 1 }, { x: 0, y: 1 }], enemyCen: [null, { x: 9000, y: 0 }], filesOfSide: () => 10, radiusOf: () => 10, spawnBases: [{ x: 0, y: 0 }, { x: 9000, y: 0 }], statsFor: () => ({ hp: 1 }), camera: { arrive() {} }, sideGeneralId: ['g1', null], setCommand(f: 0 | 1, id: string) { this.sideGeneralId[f] = id; },
        relay: { pools: waves.flat(), reserves: [waves.slice(1).map((ports, i) => ({ generalId: `g${i + 2}`, ports, deployWave: sched[i + 1] })), []], waveOut: [1, 1], heirs: [[], []], standing: [new Set(), new Set()], fallen: [[], []], risen: [[], []] } });
    const batches: string[][] = [];
    for (let k = 0; k < 30; k++) {
        s.batchCd = 0;
        const n = s.men.length;
        s.spawnTick(0.1); s.deployT = 0;
        const fresh = s.men.slice(n);
        if (!fresh.length) break;
        assert.ok(fresh.length <= 1250, `一批来了 ${fresh.length} 个`);
        batches.push([...new Set<string>(fresh.map((m: any) => m.leads).filter(Boolean))]);
        s.tickTournamentCommand();
        for (const m of s.men) if (spent || !m.leads) m.hp = 0;   // spent：每批连主将队一起打光；否则主将队一直活着
        s.tickTournamentCommand();
    }
    const tag = `${G} 将 ${total * 10} 兵 ${JSON.stringify(batches)}`;
    // 主人 12-30 给的上场表：实际出兵要和它逐格相同，前面的武将败不败阵都一样
    const table: Record<number, number[]> = { 1000: [1, 1, 1, 1, 1], 2000: [1, 1, 1, 2, 2], 4000: [1, 1, 2, 3, 4], 5000: [1, 2, 3, 4, 5], 6000: [1, 2, 4, 5, 6], 8000: [1, 3, 5, 6, 8], 9000: [1, 3, 5, 7, 9], 10000: [1, 3, 6, 8, 10] };
    if (G === 5 && table[total]) assert.deepEqual([[1, 2, 3, 4, 5].map((g) => batches.findIndex((b) => b.includes(`g${g}`)) + 1), batches.length], [table[total], table[total][4]], `和上场表不符：${tag}`);
    assert.ok(batches[0].includes('g1'), `头阵将没上：${tag}`);
    assert.ok(batches.at(-1)!.includes(`g${G}`), `保底将不在最后一批：${tag}`);
    assert.deepEqual([new Set(batches.flat()).size, batches.flat().length, s.men.length], [G, G, total], tag);
}
// 乱斗严格按「一批一万、余 5000 后再出下一批一万」：即便头阵将已败阵，只要场上还有 ≥5000 兵就绝不提前出第二批
{
    const waves = ['g1', 'g2', 'g3', 'g4', 'g5'].map((g, i) => ports(Array(10).fill(1), i ? 0 : 500, g).map((p) => ({ ...p, key: 'militia', x: 0, y: p.lane * 300, row: 0, spawned: 0, slotN: 0 }))) as any[];
    sharePool(waves, 100, [], 1000);
    const sched = planGeneralWaves(5, waveCountOf(5000, 1000));
    const s: any = Object.assign(Object.create(Scene13WarLayer.prototype), { men: [], spawns: [...waves[0]], tournament: null, viewerAid: null, viewerTroopSource: null, battleType: 'field', deCity: null, sideCap: 1000, trigger: 500, batchCd: 0, batchSeq: [0, 0], deployT: 1, marching: false, waveMarch: [false, false], adv: [0, 0], manSeq: 1, battleSec: 0,
        advanceVec: [{ x: 1, y: 0 }, { x: -1, y: 0 }], sideVec: [{ x: 0, y: 1 }, { x: 0, y: 1 }], enemyCen: [null, { x: 9000, y: 0 }], filesOfSide: () => 10, radiusOf: () => 10, spawnBases: [{ x: 0, y: 0 }, { x: 9000, y: 0 }], statsFor: () => ({ hp: 1 }), camera: { arrive() {} }, sideGeneralId: ['g1', null], setCommand(f: 0 | 1, id: string) { this.sideGeneralId[f] = id; },
        relay: { pools: waves.flat(), reserves: [waves.slice(1).map((ports, i) => ({ generalId: `g${i + 2}`, ports, deployWave: sched[i + 1] })), []], waveOut: [1, 1], heirs: [[], []], standing: [new Set(), new Set()], fallen: [[], []], risen: [[], []] } });
    s.spawnTick(0.1); s.deployT = 0; s.tickTournamentCommand();
    assert.equal(s.men.length, 1000, '首波应出一万兵');
    // 主将队死光，但场上仍剩 9000 兵（≥5000）：不得提前出第二批
    for (const m of s.men) if (m.leads) m.hp = 0;
    s.tickTournamentCommand();
    assert.equal(s.noGeneralLeft(0), true);
    s.batchCd = 0;
    s.spawnTick(0.1);
    assert.equal(s.men.length, 1000, '场上仍有 ≥5000 兵时，武将败阵也不能提前出第二批');
    // 打到场上剩余不足 5000 兵（4990 兵）：立刻出第二批一万兵，并由下一将上阵
    let alive = s.men.filter((m: any) => m.hp > 0);
    for (let i = 0; i < alive.length - 499; i++) alive[i].hp = 0;
    s.batchCd = 0;
    s.spawnTick(0.1);
    const wave2 = s.men.slice(1000);
    assert.equal(wave2.length, 1000, '余不足 5000 后应再出一万兵');
    assert.ok(wave2.some((m: any) => m.leads === 'g2'), '第二批应由第二将领兵上阵');
    // 满 1 分钟（60s）时已出过 2 波不重复出；满 2 分钟（120s）时即便场上兵力仍远超 5000，也要必出第 3 波一万兵；战术一场限时 10 分钟（600s）
    assert.equal(s.getRemainingSec(), 600, '战术模式限时应为 10 分钟（600 秒）');
    s.battleSec = 60; s.batchCd = 0; s.spawnTick(0.1);
    assert.equal(s.men.length, 2000, '已出过 2 波，满 1 分钟不应重复多出');
    s.battleSec = 120; s.batchCd = 0; s.spawnTick(0.1);
    assert.equal(s.men.length, 3000, '满 2 分钟应强制再出第 3 波一万兵');
}
// 单将五万，对面没有武将：主将队打头阵，以后四批由九队凑满一万；主将队打光就败阵、不再放计，余下的兵接着上
{
    const w = Array.from({ length: 10 }, (_, i) => ({ f: 0, key: 'militia', x: 0, y: i * 300, row: 0, lane: i, pop: 1, pool: 500, spawned: 0, slotN: 0, commander: i === 9, leads: i === 9 ? 'g1' : undefined })) as any[];
    sharePool([w], 100);
    const s: any = Object.create(Scene13WarLayer.prototype);
    Object.assign(s, { men: [], spawns: w, tournament: null, viewerAid: null, viewerTroopSource: null, battleType: 'field', deCity: null, sideCap: 1000, trigger: 500, batchCd: 0, batchSeq: [0, 0], deployT: 1, marching: false, waveMarch: [false, false], adv: [0, 0], manSeq: 1, battleSec: 0,
        advanceVec: [{ x: 1, y: 0 }, { x: -1, y: 0 }], sideVec: [{ x: 0, y: 1 }, { x: 0, y: 1 }], enemyCen: [null, { x: 9000, y: 0 }], filesOfSide: () => 10, radiusOf: () => 10, spawnBases: [{ x: 0, y: 0 }, { x: 9000, y: 0 }], statsFor: () => ({ hp: 1 }), camera: { arrive() {} }, sideGeneralId: ['g1', null],
        relay: { pools: w, reserves: [[], []], waveOut: [1, 1], heirs: [[], []], standing: [new Set(), new Set()], fallen: [[], []], risen: [[], []] } });
    const tick = (): void => { s.tickTournamentCommand(); };
    const wave = () => { s.batchCd = 0; const n = s.men.length; s.spawnTick(0.1); tick(); return s.men.slice(n); };
    // 主将队没出阵：气攒满了也不放，也不再集气；出了阵才放
    const cast: number[] = [];
    Object.assign(s, { triggerScene13Skill: (f: number) => cast.push(f), resolveAutoNextSkill: () => 'gongzhan', stepSkillKills() {}, over: false, engagedQuietSec: 0, historyTilt: false, rallyCd: 0, rallyCheckT: 1, playerSixPanicMaxTimer: 0,
        skillFrenzyTimer: [0, 0], skillShieldTimer: [0, 0], skillPanicTimer: [0, 0], skillRatePerSec: [1, 0], skillGauge: [0, 0], queuedSkill: [null, null], ensureType() {} });
    Object.defineProperty(s, 'effSpeed', { value: 1 });
    const skills = (gauge: number): [number, number] => { cast.length = 0; Object.assign(s, { skillGauge: [gauge, 0], skillCastCooldown: 0, skillCastWallUntil: -1 }); s.tickScene13Skills(1, false); return [cast.length, s.skillGauge[0]]; };
    assert.deepEqual([s.generalAfield(0), skills(0), skills(100)], [false, [0, 0], [0, 100]], '主将还没出阵就集气放计');
    let sent = 0;
    for (let k = 0; k < 5; k++) {
        if (k > 0) for (const m of s.men) m.hp = 0;
        const next = wave(); s.deployT = 0; sent += next.length;
        const cmdCount = next.filter((m: any) => m.leads === 'g1').length;
        assert.equal(cmdCount, k ? 0 : 100, `第 ${k + 1} 批主将队 ${cmdCount} 人`);
        assert.ok(next.length >= 990 && next.length <= 1250, `第 ${k + 1} 批来了 ${next.length} 个`);
        if (k === 0) {
            assert.deepEqual([s.generalAfield(0), skills(0), skills(100)], [true, [0, 1], [1, 0]], '主将出了阵却不集气放计');
            assert.ok(!s.generalsSpent(0));
        } else assert.deepEqual([s.relay.fallen[0], s.generalsSpent(0), skills(100)], [['g1'], true, [0, 0]], '主将队打光了还不败阵、还放计');
    }
    assert.equal(sent, 5000, '有兵没上阵');
}
// 掌帅的败了，在阵的名将优先接掌；在任的没败，后到的名将不抢；没有名将才按上场先后轮到别人；没轮到就败了的跳过
{
    const star = ['oirat_ming_gaerdan', 'wala_yexian'], plain = ['zhunge_gen_727', 'oirat_ming_gen_686'], t: any = { heirs: [[plain[0], star[0], plain[1], star[1]], []], standing: [new Set(), new Set()], fallen: [[], []] };
    const s: any = Object.create(Scene13WarLayer.prototype);
    Object.assign(s, { relay: t, tournament: null, sideGeneralId: ['头阵', null], skillGauge: [0, 0], skillRateMult: [1, 1], skillRatePerSec: [1, 1], sideIsFamous: [false, false], sideEliteTier: [null, null], plannedSkill: [null, null], queuedSkill: [null, null],
        men: ['头阵', plain[0], star[0], plain[1], star[1]].map(leads => ({ f: 0, hp: 1, leads })) });
    const lead = (...gone: string[]): string => { for (const m of s.men) if (gone.includes(m.leads)) m.hp = 0; s.tickTournamentCommand(); return s.sideGeneralId[0]; };
    assert.equal(lead(), '头阵', '在任的没败就换了将');
    assert.equal(lead('头阵'), star[0], '名将在阵，却让普将接掌');
    assert.equal(lead(star[1]), star[0], '别人败阵，帅旗跟着动了');
    assert.equal(lead(star[0]), plain[0], '没有名将时该轮到先上场的');
    assert.equal(lead(plain[0]), plain[1], '普将接着接掌');
    assert.deepEqual(new Set(t.fallen[0]), new Set(['头阵', ...star, plain[0]]), '败阵的没记全');
    // 普将先接了掌，名将后到不抢
    s.men.push({ f: 0, hp: 1, leads: 'zhunge_gen_727x' }, { f: 0, hp: 1, leads: star[0] }); t.heirs[0].push(star[0]);
    assert.equal(lead(), plain[1], '后到的名将抢了在任的');
}
console.log('乱斗接力通过：按批均分武将、保底坐镇末波、一将一支主将队、平均分兵、员数、分批换将、接掌余部。');
process.exit(0);
