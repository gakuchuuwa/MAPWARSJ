/**
 * 武将成名世纪表 + 势力时代表 校验闸门（2026-10-25 重写）
 *
 * 旧版 `scripts/audit_general_centuries.cjs` 读 `scratch/general_roster.json` 旧快照（该文件已不存在，脚本跑不起来），
 * 且「时代」在 2026-10-25「时代归势力」后已不由世纪推导。现改为**直接读现行数据**，不再依赖任何快照：
 *
 * 用法：npm run era:audit        （只报红线 + 情报）
 *       npm run era:todo         （另列待标清单：无世纪 / 无挂点）
 *
 * 红线（必须清零，非 0 退出）：
 *   ① 世纪表：键唯一、值为整数、无 0 世纪（0＝待标，进 todo）、范围 -30 ~ 21；
 *   ② 势力时代表：每家有段、段起点严格升序、时代只能是 4 种之一、首段必须 -9999
 *      （白名单：教皇国 756＝丕平献土，史实起点，允许非 -9999）；
 *   ③ 每将：势力 id 必须存在于 FACTIONS，且「势力时代 → GENERAL_ERA 兜底」能解出时代。
 *
 * 情报（不算错）：
 *   · 势力时代 ≠ GENERAL_ERA 原值的将数（2026-10-25「时代归势力」后这是设计）；
 *   · 世纪按旧界尺（古典 ≤476｜封建 476–1050｜城堡 1050–1500｜帝国 1500–1914）推的时代 ≠ 势力时代 的将数；
 *   · 无挂点武将（战场人物，用 GENERAL_ERA 兜底）。
 */
import { GENERAL_CENTURIES } from '../src/data/GeneralCenturies';
import { GENERAL_ERA, type GeneralEra } from '../src/data/GeneralEra';
import { FACTION_ERA, getGeneralEra } from '../src/data/FactionEra';
import { FACTION_GENERALS } from '../src/data/FactionGenerals';
import { FACTIONS } from '../src/data/factions';

const ERA_CN: Record<string, string> = { antiquity: '古典', feudal: '封建', castle: '城堡', imperial: '帝国' };
const ERAS: GeneralEra[] = ['antiquity', 'feudal', 'castle', 'imperial'];

const errors: string[] = [];
const infos: string[] = [];
const todoNoCentury: string[] = [];
const todoNoGeneral: string[] = [];

/* ── ① 世纪表 ───────────────────────────────────────── */
{
    const seen = new Set<string>();
    for (const [gid, c] of Object.entries(GENERAL_CENTURIES)) {
        if (seen.has(gid)) errors.push(`世纪表重复键：${gid}`);
        seen.add(gid);
        if (!Number.isInteger(c)) { errors.push(`世纪表 ${gid} 不是整数：${c}`); continue; }
        if (c === 0) { todoNoCentury.push(gid); continue; }
        if (c < -30 || c > 21) errors.push(`世纪表 ${gid} 越界：${c}（合理区间 -30 ~ 21，且无 0 世纪）`);
    }
}

/* ── ② 势力时代表 ───────────────────────────────────── */
const FIRST_SEG_NOT_MINUS_INF_OK = new Set(['jiaohuangguo']);   // 教皇国 756 丕平献土
const factionIds = new Set((FACTIONS as { id: string }[]).map((f) => f.id));
for (const [fid, segs] of Object.entries(FACTION_ERA)) {
    if (!Array.isArray(segs) || segs.length === 0) { errors.push(`势力时代 ${fid} 没有年份段`); continue; }
    let prev = -Infinity;
    for (const s of segs) {
        if (!(s.from > prev)) errors.push(`势力时代 ${fid} 段起点非升序：${s.from}`);
        prev = s.from;
        if (!ERAS.includes(s.era)) errors.push(`势力时代 ${fid} 非法时代：${s.era}`);
    }
    if (segs[0].from !== -9999 && !FIRST_SEG_NOT_MINUS_INF_OK.has(fid)) {
        errors.push(`势力时代 ${fid} 首段应 -9999（现 ${segs[0].from}）`);
    }
    if (!factionIds.has(fid)) errors.push(`势力时代 ${fid} 不在 FACTIONS 势力表里`);
}

/* ── ③ 每将：势力存在 + 能解出时代 ───────────────────── */
const genFaction = new Map<string, string>();
for (const [block, entry] of Object.entries(FACTION_GENERALS)) {
    const list = Array.isArray(entry) ? entry : [entry];
    for (const g of list as { generalId?: string; factionId?: string }[]) {
        if (!g?.generalId || genFaction.has(g.generalId)) continue;
        genFaction.set(g.generalId, g.factionId ?? block);
    }
}
for (const [gid, fid] of genFaction) {
    if (!factionIds.has(fid)) errors.push(`武将 ${gid} 的势力不存在：${fid}`);
    if (!getGeneralEra(gid)) errors.push(`武将 ${gid} 解不出时代（势力时代无段且 GENERAL_ERA 无值）`);
}
for (const gid of genFaction.keys()) if (!(gid in GENERAL_CENTURIES)) todoNoCentury.push(gid);

const factionNoSeg: string[] = [];
for (const fid of new Set(genFaction.values())) if (!FACTION_ERA[fid]) factionNoSeg.push(fid);

/* ── 情报 ───────────────────────────────────────────── */
const eraOfCentury = (c: number): GeneralEra | null => {
    if (c < 0) return 'antiquity';
    if (c <= 5) return 'antiquity';   // 世纪 5 按 476 逐将精化
    if (c <= 10) return 'feudal';
    if (c <= 15) return 'castle';
    return 'imperial';
};
let eraDiff = 0, centuryDiff = 0;
const centuryDiffList: string[] = [];
for (const [gid, fid] of genFaction) {
    const raw = GENERAL_ERA[gid];
    const cur = getGeneralEra(gid);
    if (raw && cur && raw !== cur) eraDiff++;
    const c = GENERAL_CENTURIES[gid];
    const want = c != null && c !== 0 ? eraOfCentury(c) : null;
    if (want && cur && want !== cur) {
        centuryDiff++;
        if (centuryDiffList.length < 12) centuryDiffList.push(`${gid}（${c} 世纪→${ERA_CN[want]}，势力时代 ${ERA_CN[cur]}）`);
    }
}
for (const gid of Object.keys(GENERAL_ERA)) if (!genFaction.has(gid)) todoNoGeneral.push(gid);

console.log(`世纪表 ${Object.keys(GENERAL_CENTURIES).length} 条｜势力时代表 ${Object.keys(FACTION_ERA).length} 家｜挂点武将 ${genFaction.size} 位`);
console.log(`\n【情报】势力时代 ≠ GENERAL_ERA 原值：${eraDiff} 将（2026-10-25「时代归势力」后属设计，不是错误）`);
console.log(`【情报】世纪按旧界尺推的时代 ≠ 势力时代：${centuryDiff} 将（势力时代优先，不按世纪）`);
if (centuryDiffList.length) console.log('       例：' + centuryDiffList.join('；'));
console.log(`【情报】无挂点武将（战场人物，用 GENERAL_ERA 兜底）：${todoNoGeneral.length} 位`);
console.log(`【情报】有将但无势力时代段（用 GENERAL_ERA 兜底）：${factionNoSeg.length} 家${factionNoSeg.length ? '：' + factionNoSeg.join(',') : ''}`);
console.log(`【待标】世纪表 0 值或缺世纪：${todoNoCentury.length} 位`);

if (process.argv.includes('--todo')) {
    if (todoNoCentury.length) {
        console.log('\n── 待标世纪 ──');
        for (const gid of todoNoCentury.slice(0, 200)) console.log('  ' + gid);
        if (todoNoCentury.length > 200) console.log(`  …另有 ${todoNoCentury.length - 200} 条`);
    }
    if (todoNoGeneral.length) {
        console.log('\n── 无挂点武将（战场人物）──');
        for (const gid of todoNoGeneral.slice(0, 200)) console.log('  ' + gid);
        if (todoNoGeneral.length > 200) console.log(`  …另有 ${todoNoGeneral.length - 200} 条`);
    }
}

if (errors.length) {
    console.log('\n❌ 红线（必须清零）');
    for (const e of errors.slice(0, 60)) console.log('  ' + e);
    if (errors.length > 60) console.log(`  …另有 ${errors.length - 60} 条`);
    process.exitCode = 1;
} else {
    console.log('\n✅ 无红线问题');
}

