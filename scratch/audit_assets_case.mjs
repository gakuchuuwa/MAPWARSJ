/**
 * audit_assets_case.mjs
 * 检查 public/assets/ 下各子文件夹的大小写是否与预期一致。
 *
 * 规则：
 *   - 14 个文化区文件夹必须全大写（与 RegionType 枚举完全一致）
 *   - 政权专属夹（非 RegionType）允许小写
 *   - 不允许同一名称出现大小写两个版本（如同时有 jiangnan/ 和 JIANGNAN/）
 *
 * 用法：
 *   node scratch/audit_assets_case.mjs
 *   （或 npx tsx scratch/audit_assets_case.mjs）
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.resolve(__dirname, '../public/assets');

// 20 个文化区（必须大写；2026-08-04 补 SLAVIC/GERMANIC/LATIN/WEST_ASIA；2026-08-21 补 INDIA/BERBER）
const CULTURE_REGIONS = new Set([
    'CENTRAL', 'NORTH', 'JIANGNAN', 'BASHU',
    'HEXI', 'LINGNAN', 'STEPPE', 'JAPAN',
    'CENTRAL_ASIA', 'NORTHEAST', 'TIBET', 'WESTERN',
    'KOREA', 'DIANQIAN', 'SLAVIC', 'GERMANIC', 'LATIN', 'WEST_ASIA',
    'INDIA', 'BERBER', 'AMERICA', 'AFRICA', 'MALAY', 'ANDE', 'PURU', 'ORIE',
    'EAST', 'GREEK', 'THRACIAN',
]);

// 已知的非文化区顶层夹（小写，属政权/功能夹，白名单）
const KNOWN_LOWERCASE = new Set([
    'avg', 'UI', 'inbox', 'portraits', 'bgm',
    'daming', 'guangzhou', 'india', 'litang', 'liuhan', 'manqing',
    'panjun', 'pugan', 'wuzhou', 'xianqin', 'yingqin', 'zhaosong',
]);

let errors = 0;
let warnings = 0;

const entries = fs.readdirSync(ASSETS_DIR, { withFileTypes: true })
    .filter(e => e.isDirectory())
    .map(e => e.name);

// 1. 检查大小写冲突（同名不同大小写同时存在）
const lowerMap = new Map(); // lowercase → [actual, ...]
for (const name of entries) {
    const key = name.toLowerCase();
    if (!lowerMap.has(key)) lowerMap.set(key, []);
    lowerMap.get(key).push(name);
}
for (const [key, names] of lowerMap) {
    if (names.length > 1) {
        console.error(`❌ [冲突] 同名文件夹有多个大小写版本：${names.join(', ')}`);
        errors++;
    }
}

// 2. 检查文化区文件夹必须大写
for (const name of entries) {
    const upper = name.toUpperCase();
    if (CULTURE_REGIONS.has(upper)) {
        if (name !== upper) {
            console.error(`❌ [文化区大小写错误] ${name} 应为 ${upper}`);
            errors++;
        }
        // 同时检查 BGM 文件是否存在（2026-08-04 起集中到 public/assets/bgm/，不再散落各文化夹）
        const bgm = path.join(ASSETS_DIR, 'bgm', `${upper}_bgm.aud`);
        if (!fs.existsSync(bgm)) {
            console.warn(`⚠️  [BGM缺失] ${name}/ 下缺少 ${upper}_bgm.aud`);
            warnings++;
        }
    }
}

// 3. 检查是否有文化区文件夹不在白名单也不是 CULTURE_REGIONS
for (const name of entries) {
    const upper = name.toUpperCase();
    if (!CULTURE_REGIONS.has(upper) && !KNOWN_LOWERCASE.has(name) && !KNOWN_LOWERCASE.has(name.toLowerCase())) {
        console.warn(`⚠️  [未知文件夹] ${name}（不在文化区列表也不在政权白名单，请确认是否应添加到白名单）`);
        warnings++;
    }
}

console.log(`\n共 ${entries.length} 个顶层文件夹`);
if (errors === 0 && warnings === 0) {
    console.log('✅ 全部通过，无大小写问题。');
} else {
    if (errors > 0) console.log(`❌ 错误 ${errors} 个（必须修复）`);
    if (warnings > 0) console.log(`⚠️  警告 ${warnings} 个（建议确认）`);
}
process.exit(errors > 0 ? 1 : 0);
