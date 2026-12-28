/** 乱斗接力：先算分几批，头阵、保底、中间匀开；一批装得下几员就上几员，都败了下一员马上接。用法：npm test -- melee-relay */
import assert from 'node:assert/strict';

const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { window: globalThis, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
  document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null }, addEventListener() {}, removeEventListener() {}, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080,
  location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }) });
const { planGeneralWaves, poolPop, sharePool, waveCountOf } = await import('../src/ui/scene13/Scene13Relay');
const { Scene13WarLayer } = await import('../src/ui/Scene13WarLayer');
const { battleOrder, meleeLineup, pickCorpsStaff } = await import('../src/legion/MeleeCorps');
const { getGeneralProfile } = await import('../src/data/general-skills/profiles');
const { isFemaleGeneral } = await import('../src/data/GeneralFemale');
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
// 一员武将带五万：主将队只有一支一千人，其余四万九归九队，一个不少
{
    const w = ports(Array(10).fill(1), 500);
    sharePool([w], 100);
    assert.equal(w[9].pool, 100);
    assert.ok(poolPop(w) === 5000 && w.slice(0, 9).every((p) => p.pool >= 544 && p.pool <= 545));
    // 没有主将队的一方照旧九队平摊
    const g = ports(Array(9).fill(1), 500); sharePool([g], 100); assert.ok(g.every((p) => p.pool === 500));
}
// 先算全军分几批，再按「保底坐镇 → 头阵 → 中间均分」排武将上阵批次
{
    assert.deepEqual([waveCountOf(1000, 1000), waveCountOf(1250, 1000), waveCountOf(1251, 1000), waveCountOf(2250, 1000), waveCountOf(5000, 1000), waveCountOf(8000, 1000)], [1, 1, 2, 2, 5, 8]);
    assert.deepEqual(planGeneralWaves(1, 5), [4], '单将多波优先保底坐镇最后一波');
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

// 挑将与上场先后：3 名将、1 女将、1 普将，缺的用普将补；名将打头阵、名将保底
{
    const all = [...buildMeleeRoster().generals.keys()], famed = (id: string): boolean => getGeneralProfile(id)?.tier === 'famous';
    const kind = (id: string): string => isFemaleGeneral(id) ? '女' : famed(id) ? '名' : '普';
    const M = all.filter((id) => kind(id) === '名').slice(0, 7), W = all.filter((id) => kind(id) === '女' && !famed(id)).slice(0, 3), P = all.filter((id) => kind(id) === '普').slice(0, 7);
    const FW = all.find((id) => kind(id) === '女' && famed(id))!;
    assert.ok(M.length === 7 && W.length === 3 && P.length === 7 && FW);
    const corps = (lead: string, idle: string[]): string => battleOrder([lead, ...pickCorpsStaff(lead, idle)]).map(kind).join('');
    for (const [lead, idle, want] of [
        [M[0], [...M, ...W, ...P], '名女名普名'], [M[0], [M[1], ...W, ...P], '名女普普名'], [M[0], [...W, ...P], '名女普普普'], [M[0], [...M, ...P], '名普名普名'],
        [P[0], [...W, ...P], '普女普普普'], [P[0], [...M, ...W, ...P], '名女名普名'], [M[0], M, '名名名名名'], [M[0], [M[1]], '名名'], [M[0], [P[0]], '名普'], [P[0], [M[0]], '名普'], [M[0], [], '名'],
    ] as [string, string[], string][]) assert.equal(corps(lead, idle), want);
    assert.equal(battleOrder([M[2], M[0], W[0], P[0], M[1]])[0], M[2], '主将是名将却没打头阵');
    assert.deepEqual(battleOrder([M[0], FW, P[0], P[1]]), [M[0], P[0], P[1], FW], '只有一员名将时，有名的女将该保底');
    assert.deepEqual(battleOrder([P[2], P[0], P[1]]), [P[2], P[0], P[1]]);
    // 两支军团会战：合起来挑五员，不是谁先到谁上；一员不重
    const army = (ids: string[]): any => ({ factionId: 'x', getEntity: () => ({ generalId: ids[0], staffGeneralIds: ids.slice(1) }) });
    const both = meleeLineup([army([M[0], P[0], P[1], P[2]]), army([M[1], M[2], M[3], W[0]])], M[0], new Set(), new Set()).map((g: any) => g.generalId);
    assert.deepEqual([both[0], both.map(kind).join(''), new Set(both).size], [M[0], '名女名普名', 5]);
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
// 下一员的兵被计策抽光：剩下几员重新平分，照样有兵
{
    const s = scene(300);
    for (const p of [...s.spawns, ...s.relay.reserves[0][0].ports]) p.pool = 0;
    assert.deepEqual(leaders(s.relayBatch(0, [])), ['g2']);
    assert.ok(s.relay.reserves[0].every((w: any) => poolPop(w.ports) > 0));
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
// 保底坐镇：两将五万，哪怕头阵将 g1 早早战死、场上只剩 1 批以外的余兵，保底将 g2 仍留到最后一波才出场
{
    const waves = ['g1', 'g2'].map((g, i) => ports(Array(10).fill(1), i ? 0 : 500, g));
    sharePool(waves, 100, [], 1000);
    const s: any = Object.assign(Object.create(Scene13WarLayer.prototype), {
        deployT: 0, sideCap: 1000, batchSeq: [1, 0], men: [], spawns: [...waves[0]], tournament: null, sideGeneralId: ['g1', 'e1'], setCommand(f: 0 | 1, id: string) { this.sideGeneralId[f] = id; },
        relay: { pools: waves.flat(), reserves: [[{ generalId: 'g2', ports: waves[1], deployWave: 4 }], []], waveOut: [1, 1], heirs: [[], []], standing: [new Set(), new Set()], fallen: [['g1'], []], risen: [[], []] },
    });
    // 此时 g1 还剩 4000 兵（>1250），g2 必须按兵不动
    assert.deepEqual(leaders(s.relayBatch(0, [...s.spawns])), ['g1']);
    assert.equal(s.relay.reserves[0].length, 1, '余兵仍超一波时，保底将不能提前拉出');
    // 等 g1 余兵出光（或只剩不到 0.25 万），进入最后一波，保底将 g2 正式上阵
    for (const p of s.spawns) p.pool = 0;
    s.batchSeq[0] = 4;
    assert.deepEqual(leaders(s.relayBatch(0, [])), ['g2']);
    assert.equal(s.relay.reserves[0].length, 0);
}
// 照开局的真流程分兵、排批次，一批批出完：不论几员几万兵，头一批必有头阵将，最后一批必有保底将，一员不漏、一兵不少
for (const spent of [false, true]) for (const G of [2, 3, 4, 5]) for (const total of [500, 1000, 1260, 1600, 2000, 2300, 3000, 5000, 8000, 12000]) {
    const waves = Array.from({ length: G }, (_, g) => ports(Array(10).fill(1), g ? 0 : total / 10, `g${g + 1}`).map((p) => ({ ...p, key: 'militia', x: 0, y: p.lane * 300, row: 0, spawned: 0, slotN: 0 }))) as any[];
    sharePool(waves, 100, [], 1000);
    const sched = planGeneralWaves(G, waveCountOf(total, 1000));
    const s: any = Object.assign(Object.create(Scene13WarLayer.prototype), { men: [], spawns: [...waves[0]], tournament: null, viewerAid: null, viewerTroopSource: null, battleType: 'field', deCity: null, sideCap: 1000, trigger: 500, batchCd: 0, batchSeq: [0, 0], deployT: 1, marching: false, waveMarch: [false, false], adv: [0, 0], manSeq: 1, battleSec: 0,
        advanceVec: [{ x: 1, y: 0 }, { x: -1, y: 0 }], sideVec: [{ x: 0, y: 1 }, { x: 0, y: 1 }], enemyCen: [null, { x: 9000, y: 0 }], filesOfSide: () => 10, statsFor: () => ({ hp: 1 }), camera: { arrive() {} }, sideGeneralId: ['g1', null], setCommand(f: 0 | 1, id: string) { this.sideGeneralId[f] = id; },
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
    assert.ok(batches[0].includes('g1'), `头阵将没上：${tag}`);
    assert.ok(batches.at(-1)!.includes(`g${G}`), `保底将不在最后一批：${tag}`);
    assert.deepEqual([new Set(batches.flat()).size, batches.flat().length, s.men.length], [G, G, total], tag);
}
// 单将五万，对面没有武将：优先保底坐镇，前四批由九队先凑满一万出兵，第五批（最后一波）主将队压轴出场；打光主将队才败阵
{
    const w = Array.from({ length: 10 }, (_, i) => ({ f: 0, key: 'militia', x: 0, y: i * 300, row: 0, lane: i, pop: 1, pool: 500, spawned: 0, slotN: 0, commander: i === 9, leads: i === 9 ? 'g1' : undefined })) as any[];
    sharePool([w], 100);
    const s: any = Object.create(Scene13WarLayer.prototype);
    Object.assign(s, { men: [], spawns: w, tournament: null, viewerAid: null, viewerTroopSource: null, battleType: 'field', deCity: null, sideCap: 1000, trigger: 500, batchCd: 0, batchSeq: [0, 0], deployT: 1, marching: false, waveMarch: [false, false], adv: [0, 0], manSeq: 1, battleSec: 0,
        advanceVec: [{ x: 1, y: 0 }, { x: -1, y: 0 }], sideVec: [{ x: 0, y: 1 }, { x: 0, y: 1 }], enemyCen: [null, { x: 9000, y: 0 }], filesOfSide: () => 10, statsFor: () => ({ hp: 1 }), camera: { arrive() {} }, sideGeneralId: ['g1', null],
        relay: { pools: w, reserves: [[], []], waveOut: [1, 1], heirs: [[], []], standing: [new Set(), new Set()], fallen: [[], []], risen: [[], []] } });
    const wave = () => { s.batchCd = 0; const n = s.men.length; s.spawnTick(0.1); s.tickTournamentCommand(); return s.men.slice(n); };
    let sent = 0;
    for (let k = 0; k < 5; k++) {
        if (k > 0) for (const m of s.men) m.hp = 0;
        const next = wave(); s.deployT = 0; sent += next.length;
        const cmdCount = next.filter((m: any) => m.leads === 'g1').length;
        if (k < 4) {
            assert.equal(cmdCount, 0, `第 ${k + 1} 批不应提前派出保底主将队`);
            assert.ok(next.length >= 990 && next.length <= 1000, `第 ${k + 1} 批来了 ${next.length} 个`);
        } else {
            assert.equal(cmdCount, 100, '最后一波应派出保底主将队 100 人');
            assert.ok(next.length <= 1250, `最后一波来了 ${next.length} 个`);
            assert.ok(!s.generalsSpent(0));
            for (const m of s.men) if (m.leads) m.hp = 0;
            s.tickTournamentCommand();
            assert.deepEqual([s.relay.fallen[0], s.generalsSpent(0)], [['g1'], true], '主将队打光了还不败阵');
        }
    }
    assert.equal(sent, 5000, '有兵没上阵');
}
console.log('乱斗接力通过：按批均分武将、保底坐镇末波、一将一支主将队、平均分兵、员数、分批换将、接掌余部。');
process.exit(0);
