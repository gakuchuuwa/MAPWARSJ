/**
 * 扫描 public/assets/{文化夹}/*.webp（仅一层子文件夹，不递归），
 * 按内容哈希分组，生成副本→代表路径的映射表。
 * 用法：npm run portrait:build-canonical
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = path.join(ROOT, 'public/assets');
const OUT = path.join(ROOT, 'src/config/portrait_canonical.ts');

// 只扫描 public/assets/{子夹}/*.webp，不递归更深层
function collectPngs() {
    const result = [];
    for (const folder of fs.readdirSync(ASSETS, { withFileTypes: true })) {
        if (!folder.isDirectory()) continue;
        const folderPath = path.join(ASSETS, folder.name);
        for (const file of fs.readdirSync(folderPath)) {
            if (file.endsWith('.webp') && !file.includes('_prev_')) {
                result.push(path.join(folderPath, file));
            }
        }
    }
    return result;
}

function toWebPath(abs) {
    return '/assets/' + path.relative(ASSETS, abs).split(path.sep).join('/');
}

const pngs = collectPngs();
console.log(`扫描 ${pngs.length} 张 WebP（public/assets/*/*.webp）…`);

const byHash = new Map();
for (const abs of pngs) {
    const h = crypto.createHash('md5').update(fs.readFileSync(abs)).digest('hex');
    const web = toWebPath(abs);
    if (!byHash.has(h)) byHash.set(h, []);
    byHash.get(h).push(web);
}

const canonicalMap = {};
let groups = 0;
let dupes = 0;
for (const paths of byHash.values()) {
    if (paths.length < 2) continue;
    groups++;
    const sorted = [...paths].sort();
    const canonical = sorted[0];
    for (const p of sorted.slice(1)) {
        canonicalMap[p] = canonical;
        dupes++;
    }
}

console.log(`发现 ${groups} 组重复图，生成 ${dupes} 条映射`);

const now = new Date().toLocaleString('zh-CN');
const out = `/**
 * 立绘内容去重映射：副本路径 → 代表路径（内容相同则共享同一调校记录）。
 * 由脚本自动生成，勿手动编辑。重新生成：npm run portrait:build-canonical
 * 生成时间：${now}（共 ${dupes} 条）
 */
export const PORTRAIT_CANONICAL_MAP: Readonly<Record<string, string>> = ${JSON.stringify(canonicalMap, null, 4)};
`;

fs.writeFileSync(OUT, out, 'utf8');
console.log(`✅ 已写入 ${OUT}`);
