/**
 * 城墙锚点覆盖审计 —— 防「改了 REGION_TO_DE_STYLE 却漏登记锚点表」导致整局崩溃。
 * 崩溃原型（2026-09-08）：GREEK/THRACIAN 从挂 MEDI 改回本套，只补了 STONE 表、
 * 漏了 FORTIFIED 表 → 大城渲染 DE_FORTIFIED_ANCHORS_BY_STYLE[style] 为 undefined
 * → `undefined['POST']` → 城池易主重绘时「游戏加载失败」。
 */
import fs from 'fs';
import path from 'path';

const wallSrc = fs.readFileSync('src/systems/cityWallShared.ts', 'utf-8');
const styleSrc = fs.readFileSync('src/systems/cityDeStyle.ts', 'utf-8');

function tableKeys(name: string): Map<string, string[]> {
    const i = wallSrc.indexOf('const ' + name);
    if (i < 0) throw new Error('找不到 ' + name);
    const j = wallSrc.indexOf('\n};', i);
    const body = wallSrc.slice(i, j);
    const out = new Map<string, string[]>();
    const re = /^    ([A-Z_]+): \{([\s\S]*?)^    \},/gm;
    let m: RegExpExecArray | null;
    while ((m = re.exec(body))) {
        out.set(m[1], [...m[2].matchAll(/^\s+([A-Z]+): \{/gm)].map(x => x[1]));
    }
    return out;
}

function mappedStyles(): Set<string> {
    const i = styleSrc.indexOf('const REGION_TO_DE_STYLE');
    const j = styleSrc.indexOf('\n};', i);
    const body = styleSrc.slice(i, j)
        // 🔴 [2026-10-24 修] 只取**映射值**（右侧的 DE 风格）：先去掉注释，避免把注释里提到的
        //    `'CELTS'`/`'STEPPE'`/`'XIANBEI'`/`'GREECE'`/`'VIETNAMESE'` 这类「键/文化名」当成 DE 风格
        //    误报「缺锚点表」。真正的 DE 风格是 REGION_TO_DE_STYLE 的值（WEST/SEAS/ASIA/GREEK…）。
        .replace(/\/\/[^\n]*/g, '');
    return new Set([...body.matchAll(/[A-Za-z_][A-Za-z_0-9]*\s*:\s*'([A-Z_]+)'/g)].map((m) => m[1]));
}

const stone = tableKeys('DE_STONE_ANCHORS_BY_STYLE');
const fort = tableKeys('DE_FORTIFIED_ANCHORS_BY_STYLE');
const used = mappedStyles();
const REQUIRED = ['NE', 'SE', 'POST', 'GATE'];
// YURT 走独立的栅栏营地分支，不用锚点表
const EXEMPT = new Set(['YURT']);

let fail = 0;
for (const style of [...used].sort()) {
    if (EXEMPT.has(style)) continue;
    for (const [label, tbl] of [['STONE 中城', stone], ['FORTIFIED 大城', fort]] as const) {
        const keys = tbl.get(style);
        if (!keys) { console.log(`  ✗ ${label} 表缺 style: ${style}  → 该风格的城一渲染就崩`); fail++; continue; }
        const miss = REQUIRED.filter(k => !keys.includes(k));
        if (miss.length) { console.log(`  ✗ ${label} ${style} 缺键: ${miss.join(',')}`); fail++; }
    }
}

// 素材存在性
let assetFail = 0;
for (const [tbl, kind] of [[stone, 'STONE'], [fort, 'FORTIFIED']] as const) {
    for (const [style] of tbl) {
        for (const p of [
            `${style}_WALL_${kind}_NE`, `${style}_WALL_${kind}_SE`,
            `${style}_WALL_${kind}_POST`, `${style}_GATE_${kind}_NE`,
        ]) {
            const f = path.join('public/SUCAI_BUILDING', p.replace('_WALL_STONE_POST', '_WALL_POST'), 'preview.png');
            if (!fs.existsSync(f)) { console.log(`  ✗ 素材缺失 ${f}`); assetFail++; }
        }
    }
}

console.log(`\nREGION_TO_DE_STYLE 用到的风格 ${used.size} 个（豁免 ${[...EXEMPT].join(',')}）`);
console.log(`锚点表覆盖缺口：${fail} 处`);
console.log(`素材缺失：${assetFail} 处`);
if (fail === 0 && assetFail === 0) console.log('\n✅ 每个风格在中城/大城两套锚点表里都齐全');
process.exit(fail + assetFail > 0 ? 1 : 0);
