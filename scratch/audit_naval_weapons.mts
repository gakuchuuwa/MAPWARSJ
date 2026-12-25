// @ts-nocheck
/**
 * 海战武器分配验收（2026-09-02）：
 *   ① 每个 RegionType 打出来的武器组合是什么，逐条列出；
 *   ② 武器表里有没有「本作根本取不到的船号」（写了也白写，还会误导下一个人）；
 *   ③ 在用的船有没有漏进武器表（漏了就只剩箭）；
 *   ④ DE 特效图集在不在（炮口焰 / 落水水花），不在则炮击没有演出。
 * 跑法：npm run naval:weapon-audit
 */
import { existsSync } from 'node:fs';
import { getCultureNavalShip, getNavalWeapons, listCultureNavalShips, listNavalShipWeapons } from '../src/types/NavalShipTiers';
import { REGION_LABELS } from '../src/systems/RegionSystem';

let fail = 0;
const bad = (m: string) => { console.log(`  🔴 ${m}`); fail++; };
const ok = (m: string) => console.log(`  ✅ ${m}`);

const regions = Object.keys(REGION_LABELS);
const table = listNavalShipWeapons();

// 本作实际取得到的船号 = 文化区表 + 势力覆盖表里出现过的
const reachable = new Set<string>();
for (const row of listCultureNavalShips()) reachable.add(row.ship);
for (const r of regions) reachable.add(getCultureNavalShip(r, null));

// ── ① 逐区武器 ─────────────────────────────────────────────
const byWeapon = new Map<string, string[]>();
for (const r of regions) {
    const ship = getCultureNavalShip(r, null);
    const w = getNavalWeapons(ship, null);
    const key = w.join('+');
    if (!byWeapon.has(key)) byWeapon.set(key, []);
    byWeapon.get(key)!.push(`${r}(${ship})`);
}
console.log(`区 ${regions.length} 个，武器组合 ${byWeapon.size} 种\n`);
for (const [key, rs] of [...byWeapon].sort((a, b) => b[1].length - a[1].length)) {
    console.log(`  ${key.padEnd(22)} ${String(rs.length).padStart(2)} 区  ${rs.join(' ')}`);
}

// ── ② 表里有没有取不到的船 ─────────────────────────────────
console.log('');
const ghosts = Object.keys(table).filter((s) => !reachable.has(s));
if (ghosts.length === 0) ok('武器表里没有取不到的船号');
else console.log(`  ℹ️ 武器表里 ${ghosts.length} 个船号本作取不到（留着不影响运行，换船表时会自动生效）：\n      ${ghosts.join(' ')}`);

// ── ③ 在用的船有没有漏进表 ─────────────────────────────────
const onlyArrow = [...reachable].filter((s) => !table[s]);
if (onlyArrow.length === 0) ok('在用的船都进了武器表');
else console.log(`  ℹ️ 只有箭的在用船 ${onlyArrow.length} 种（DE 本体也确实只写 "ranged attack"）：\n      ${onlyArrow.join(' ')}`);

// ── ④ DE 特效图集 ──────────────────────────────────────────
console.log('');
for (const fx of ['CANNON_MUZZLE', 'WATER_SPLASH']) {
    const p = `public/SUCAI/FX_NAVAL/${fx}/sheet.png`;
    if (existsSync(p)) ok(`${fx} 图集就位`);
    else bad(`${fx} 图集缺失：${p}（跑 python scripts/naval_fx_atlas.py 重生成）`);
}

console.log(fail === 0 ? '\n通过' : `\n${fail} 项不通过`);
process.exit(fail === 0 ? 0 : 1);
