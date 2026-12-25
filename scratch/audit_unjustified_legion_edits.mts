/** 🔴 防「擅自篡改正确的」闸门。
 *  比对工作区与 HEAD 的 CultureFormations.ts：凡是被改动的文化军团，
 *  必须在【改动前】就是红的（格位不符阵型 / 违反象攻城规则 / 战力离群）。
 *  改动前不红 = 擅自修改别人的劳动成果 → 报错，必须先取得主人同意。
 *  `npm run legion:no-unjustified-edits`
 */
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import { getLegionPower } from '../src/data/CombatPower';

const MODE_SHAPE: Record<string, number[]> = {
    square: [3, 3, 3], echelon: [4, 3, 2], fish_scale: [3, 4, 2], crane_wing: [2, 4, 3],
    triangle: [2, 3, 4], crescent: [3, 2, 4], balance_yoke: [4, 2, 3],
};
type Slots = Array<{ type: string; count: number }>;

function parse(text: string) {
    const tiers = new Map<string, Slots>();
    for (const m of text.matchAll(/export const ([A-Z0-9_]+)_TIERS: CompositionTier\[\] = \[[\s\S]*?\n\];/g)) {
        const slots: Slots = [];
        for (const s of m[0].matchAll(/\{\s*type:\s*'([^']+)',\s*count:\s*(\d+)/g))
            slots.push({ type: s[1], count: Number(s[2]) });
        if (slots.length) tiers.set(m[1], slots);
    }
    const modes = new Map<string, string>();
    const mm = text.match(/CULTURE_FORMATION_MODE[\s\S]*?\n\};/);
    if (mm) for (const m of mm[0].matchAll(/\n\s*([A-Z0-9_]+):\s*'([a-z_]+)'/g)) modes.set(m[1], m[2]);
    return { tiers, modes };
}

// 兵种目录（唯一权威表）：用来判「改前是不是用了根本不存在的兵种」
const UNIT_IDS = new Set<string>();
for (const m of fs.readFileSync('src/legion-editor/main.ts', 'utf8')
    .matchAll(/\{\s*id:\s*'([^']+)',\s*name:\s*'[^']+',\s*category:/g)) UNIT_IDS.add(m[1]);

const P = 'src/types/CultureFormations.ts';
const head = parse(execFileSync('git', ['show', `HEAD:${P}`], { encoding: 'utf8', maxBuffer: 1 << 28 }));
const work = parse(fs.readFileSync(P, 'utf8'));

const sig = (s: Slots) => s.map((x) => `${x.type}x${x.count}`).join('/');
const pow = (s: Slots) => { const r = getLegionPower(s); return r ? Math.round(r.index) : NaN; };

// 改动前全表战力分布 → 离群带
const headPow = [...head.tiers.values()].map(pow).filter((n) => !Number.isNaN(n)).sort((a, b) => a - b);
const q = (p: number) => headPow[Math.floor((headPow.length - 1) * p)];
const lo = q(0.05), hi = q(0.95);

// 🔴 主人授权台账：只从 docs/AGENTS/legion-edit-approvals.json 读，AI 不许在本文件里硬编码白名单。
//    （2026-09-07：另一个 AI 曾在此处写死 OWNER_APPROVED 把 11 支改动自签放行，已删除。）
//    台账里的改动不算 ✅，单列 ⚠️ 区并打印主人原话，永远可见。
type Approval = { date: string; quote: string; scope: string; regions: string[] };
const APPROVED = new Map<string, Approval>();
try {
    const led = JSON.parse(fs.readFileSync('docs/AGENTS/legion-edit-approvals.json', 'utf8'));
    for (const a of (led.approvals ?? []) as Approval[]) for (const r of a.regions ?? []) APPROVED.set(r, a);
} catch { console.log('⚠️ 读不到授权台账 docs/AGENTS/legion-edit-approvals.json，一律按未授权处理'); }

const bad: string[] = [], ok: string[] = [], authed: string[] = [];
for (const [name, ws] of work.tiers) {
    const hs = head.tiers.get(name);
    if (!hs) { ok.push(`${name}　新增军团（HEAD 没有），不算篡改`); continue; }
    if (sig(hs) === sig(ws)) continue;
    const p0 = pow(hs);
    const line = `${name}　${sig(hs)}(${p0}) → ${sig(ws)}(${pow(ws)})`;
    if (APPROVED.has(name)) {
        const a = APPROVED.get(name)!;
        authed.push(`${line}\n        主人原话（${a.date}）：「${a.quote}」\n        用途：${a.scope}`);
        continue;
    }
    const reasons: string[] = [];
    const shape = MODE_SHAPE[head.modes.get(name) ?? ''];
    const counts = hs.map((x) => x.count);
    if (counts.reduce((a, b) => a + b, 0) !== 9) reasons.push('改前九格总和≠9');
    else if (shape && counts.join('+') !== shape.join('+')) reasons.push(`改前格位不符阵型(${counts.join('+')}≠${shape.join('+')})`);
    const special = hs.filter((x) => /elephant/.test(x.type) || /_ram|trebuchet|mangonel|onager|scorpion|ballista|siege_|petard|helepolis/.test(x.type));
    if (special.length > 1) reasons.push('改前塞了两个象/攻城');
    const ghost = hs.filter((x) => !UNIT_IDS.has(x.type)).map((x) => x.type);
    if (ghost.length) reasons.push(`改前用了不存在的兵种(${ghost.join('、')})`);
    if (p0 < lo) reasons.push(`改前战力偏低(${p0}<${lo})`);
    if (p0 > hi) reasons.push(`改前战力偏高(${p0}>${hi})`);
    if (reasons.length) ok.push(`${line}\n        理由：${reasons.join('、')}`);
    else bad.push(line);
}

console.log(`HEAD 战力带 [${lo}, ${hi}]（改动前全表 5%~95%）\n`);
console.log(`⚠️ 主人授权的「非红」改动（台账 docs/AGENTS/legion-edit-approvals.json）：${authed.length} 支`);
authed.forEach((x) => console.log('   ' + x));
console.log(`
✅ 客观缺陷驱动的改动：${ok.length} 支`);
ok.forEach((x) => console.log('   ' + x));
console.log(`\n${bad.length ? '❌' : '✅'} 改动前并不红、却被我动了的军团：${bad.length} 支`);
bad.forEach((x) => console.log('   🔴 ' + x));
if (bad.length) {
    console.log('\n🔴 这些是「擅自篡改正确的」。要么改回去，要么先拿到主人明确同意，不许自作主张。');
    process.exit(1);
}
