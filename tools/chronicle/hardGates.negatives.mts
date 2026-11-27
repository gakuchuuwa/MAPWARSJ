/**
 * 🔴 [2026-11-27 第30轮] 五道硬门禁 · 负样本自测
 * 故意造错，断言每闸至少 1 条 ERROR；不改业务数据。
 *
 * 跑法：npx tsx --import ./tools/sim-preload.mjs tools/chronicle/hardGates.negatives.mts
 */
(import.meta as { env?: unknown }).env ??= { DEV: false };
import { writeFileSync } from 'node:fs';
import {
    checkDefendRemoteFromGate,
    checkFlagClaimBriefingGate,
    checkLeadFactionGate,
    checkMarchDetourGate,
    checkNavalParamsGate,
    checkSeaApproachNearEmptyCityGate,
    type GateHit,
} from './hardGates.mts';

interface CaseResult {
    gate: 1 | 2 | 3 | 4 | 5;
    name: string;
    ok: boolean;
    hits: GateHit[];
    expect: string;
}

const cases: CaseResult[] = [];

function run(
    gate: 1 | 2 | 3 | 4 | 5,
    name: string,
    hits: GateHit[],
    expectLevel: 'ERROR' = 'ERROR',
): void {
    const hit = hits.find((h) => h.gate === gate && h.level === expectLevel);
    cases.push({
        gate,
        name,
        ok: !!hit,
        hits,
        expect: `至少 1 条闸${gate} ${expectLevel}`,
    });
}

// ── 闸1：缺登记表（封章章）──
run(
    1,
    '缺登记表 leadFactionId（C01 封章）',
    checkLeadFactionGate({
        eventId: 'evt_NEG_GATE1_NOREG',
        leadFactionId: 'athens',
        leadGeneralId: 'athens_xanthippus',
        chapterNo: 1,
    }),
);

// ── 闸1b：待纠非易帜（用后幕存量 evt_0876；0142 已改回叙拉古清项）──
run(
    1,
    '待纠非易帜 evt_0876（封章章模拟硬拦）',
    checkLeadFactionGate({
        eventId: 'evt_0876',
        leadFactionId: 'luoma_diguo',
        leadGeneralId: 'paermila_gen_296',
        chapterNo: 2, // 模拟封章章 → ERROR
    }),
);

// ── 闸2：播报共举战旗 + 跨势 leadFaction ──
run(
    2,
    '播报「共举…战旗」且 lead≠档案势',
    checkFlagClaimBriefingGate({
        eventId: 'evt_NEG_GATE2',
        leadFactionId: 'lagoniya',
        leadGeneralId: 'syracuse_hermocrates',
        strategic: ['盟军共举斯巴达战旗，驶入大港。'],
        tactical: ['短兵相接。'],
        chapterNo: 2,
    }),
);

// ── 闸3a：wholeBacktrack ──
run(
    3,
    'wholeBacktrack 硬拦',
    checkMarchDetourGate({
        eventId: 'evt_NEG_GATE3_WB',
        chapterNo: 1,
        wholeBacktrack: true,
    }),
);

// ── 闸3b：封章章 detour>2× ──
run(
    3,
    '封章章 detour>2× 硬拦',
    checkMarchDetourGate({
        eventId: 'evt_NEG_GATE3_DET',
        chapterNo: 2,
        detourOver2x: true,
        detourRatio: 2.78,
    }),
);

// ── 闸4：守城非 relief 远距 from（非白名单）──
run(
    4,
    '守城非 relief 且 from≠目标（非白名单）',
    checkDefendRemoteFromGate({
        eventId: 'evt_NEG_GATE4',
        role: 'defender',
        relief: false,
        from: 'city_athens',
        targetCityId: 'city_syracuse',
        battleCategory: '守城',
    }),
);

// ── 闸5a：海战缺 NavalBattleParams ──
run(
    5,
    '海战缺 NavalBattleParams',
    checkNavalParamsGate({
        eventId: 'evt_NEG_GATE5_NAVAL',
        battleCategory: '海战',
    }),
);

// ── 闸5b：seaApproach 落入 -413 无在场将之城（圣赫勒拿：库内无锚定武将；禁再用叙拉古）──
run(
    5,
    'seaApproach 切入点落入无将城 9 km（-413 圣赫勒拿）',
    checkSeaApproachNearEmptyCityGate({
        eventId: 'evt_NEG_GATE5_SEA',
        year: -413,
        seaApproach: { coords: [{ lat: -15.96, lng: -5.71 }] },
    }),
);

const md: string[] = [
    '# UU 交付｜第30轮硬门禁负样本实测（2026-11-27）',
    '',
    '> 故意造错输入；每闸至少 1 条 ERROR 才算通过。不改业务数据。',
    '',
    '| 闸 | 用例 | 结果 | 命中摘要 |',
    '|---:|---|---|---|',
];

let fail = 0;
for (const c of cases) {
    if (!c.ok) fail++;
    const summary = c.hits.length
        ? c.hits.map((h) => `[${h.level}] ${h.message}`).join('；')
        : '（无命中）';
    md.push(`| ${c.gate} | ${c.name} | ${c.ok ? '✅' : '❌'} | ${summary} |`);
}

md.push('');
md.push(`合计 ${cases.length} 用例，失败 ${fail}。`);
md.push('');
md.push('## 原始 hits');
md.push('');
md.push('```json');
md.push(JSON.stringify(cases.map((c) => ({ gate: c.gate, name: c.name, ok: c.ok, hits: c.hits })), null, 2));
md.push('```');

const outMd = '剧本模式/99_GG任务与交付/UU交付_第30轮_硬门禁负样本_2026-11-27.md';
const outJson = '剧本模式/99_GG任务与交付/UU交付_第30轮_硬门禁负样本_2026-11-27.json';
writeFileSync(outMd, md.join('\n'), 'utf8');
writeFileSync(outJson, JSON.stringify({ generatedAt: new Date().toISOString(), fail, cases }, null, 2), 'utf8');

for (const c of cases) {
    const mark = c.ok ? 'PASS' : 'FAIL';
    console.log(`[闸${c.gate}] ${mark} ${c.name} → hits=${c.hits.length}`);
    for (const h of c.hits) console.log(`    ${h.level}: ${h.message}`);
}
console.log(`wrote ${outMd}`);
console.log(`wrote ${outJson}`);
if (fail) {
    console.error(`❌ 负样本未全绿：${fail}/${cases.length}`);
    process.exit(1);
}
console.log(`✅ 负样本全绿：${cases.length}/${cases.length}`);
