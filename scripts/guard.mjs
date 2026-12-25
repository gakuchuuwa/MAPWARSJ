#!/usr/bin/env node
/**
 * guard.mjs — MAPWAR 红线回归校验统一入口
 *
 * 把 AGENTS.md 里「改数据必跑」的红线校验收口成一条命令：
 *   npm run guard         数据红线组（改数据必跑，秒级）
 *   npm run guard:full    数据红线 + 素材/完整性（较慢）
 *   node scripts/guard.mjs --list   列出全部检查项
 *
 * 实现：逐条复用 package.json 已定义的 npm script（spawnSync 串行执行），
 *       任一 fatal 检查失败 → 汇总后 exit 1。
 */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

/** 数据红线组（默认；fatal: true = 失败即红） */
const DATA_CHECKS = [
  { id: 'faction:sync-audit',      label: '首都映射/5文件同步',   fatal: true },
  { id: 'general:identity-audit',  label: '全库人物唯一身份防重', fatal: true },
  { id: 'city:spacing',            label: '据点间距 ≥50km',        fatal: true },
  // 🔴 [2026-11-07 主人令] 远征番号系统已删，此处同步移除（expedition:triple-check / expedition:audit / expedition:coverage）
  { id: 'skeleton:audit',          label: '15区文化中心锚点',      fatal: true },
  { id: 'tier:check',              label: 'tier/旗号冲突',         fatal: true },
  { id: 'tactical:assign-audit',   label: '武将技归属/孤儿技',     fatal: true },
  { id: 'tactical:triclass',       label: '三势分离',              fatal: true },
  { id: 'flag-text:check',         label: '旗号黑白字(报告)',      fatal: false },
  { id: 'tactical:audit',          label: '战术技数据表(报告)',    fatal: false },
];

/** 素材/完整性组（--full 追加） */
const FULL_CHECKS = [
  { id: 'assets:case-check',        label: '资源文件名大小写',      fatal: true },
  { id: 'culture:audit',            label: '文化审计',              fatal: true },
  { id: 'bgm:audit',                label: 'BGM 审计',              fatal: true },
  { id: 'era:audit',                label: '武将年代',              fatal: true },
  { id: 'audit',                    label: '整体完整性',            fatal: true },
  { id: 'general:ecology-audit',    label: '武将生态',              fatal: true },
  { id: 'portrait:culture-folders', label: '立绘文化夹',            fatal: true },
  { id: 'portrait:folder-audit',    label: '立绘夹内去重',          fatal: true },
  { id: 'world:audit',              label: '世界就绪度',            fatal: true },
  { id: 'world:coords',             label: '全局坐标单测',          fatal: true },
];

function runCheck(entry) {
  process.stdout.write(`\n▶ [${entry.id}] ${entry.label}\n`);
  // shell:true + 完整命令字符串：跨平台可解析 npm；避免 .cmd 直接 spawn 的 EINVAL
  const r = spawnSync(`npm run ${entry.id}`, { cwd: root, shell: true, stdio: 'inherit' });
  if (r.error) {
    process.stdout.write(`  [spawn 失败] ${r.error.message}\n`);
    return { ...entry, code: 1, ok: false };
  }
  const code = r.status ?? 1;
  return { ...entry, code, ok: code === 0 };
}

const args = process.argv.slice(2);
const full = args.includes('--full');
const list = args.includes('--list');

const checks = [...DATA_CHECKS, ...(full ? FULL_CHECKS : [])];

if (list) {
  console.log('数据红线组（npm run guard）：');
  for (const c of DATA_CHECKS) console.log(`  ${c.id.padEnd(24)} ${c.label}${c.fatal ? '' : '  (报告，不计失败)'}`);
  console.log('\n素材/完整性组（npm run guard:full 追加）：');
  for (const c of FULL_CHECKS) console.log(`  ${c.id.padEnd(24)} ${c.label}`);
  process.exit(0);
}

console.log(`\n══ MAPWAR 红线回归校验 ${full ? '（全量 guard:full）' : '（数据红线组 guard）'} ══`);
console.log(`共 ${checks.length} 项检查\n`);

const results = checks.map(runCheck);

const failed = results.filter((r) => r.fatal && !r.ok);
const warned = results.filter((r) => !r.fatal && !r.ok);

console.log('\n════════ 汇总 ════════');
for (const r of results) {
  const status = r.fatal ? (r.ok ? 'PASS' : 'FAIL') : (r.ok ? 'INFO' : 'WARN');
  const tail = r.ok ? '' : `  (exit=${r.code})`;
  console.log(`  ${status}  ${r.id}  ${r.label}${tail}`);
}

console.log('\n──────────────────────');
console.log(`通过 ${results.filter((r) => r.ok).length}/${results.length}`);
if (failed.length) {
  console.log(`\n❌ 红线失败 ${failed.length} 项：`);
  for (const r of failed) console.log(`   - ${r.id}  (${r.label})`);
  process.exit(1);
}
if (warned.length) {
  console.log(`\n⚠ 报告类非零退出 ${warned.length} 项（不阻断）：`);
  for (const r of warned) console.log(`   - ${r.id}  (${r.label})`);
}
console.log('\n✅ 全部红线校验通过');
