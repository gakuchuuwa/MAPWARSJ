/**
 * 清理 portrait_adjust.ts 中已无对应文件的孤立调校记录。
 * 只处理 /assets/{子夹}/*.png 格式的 key，其他路径格式的 key 一律跳过不动。
 * 用法：npm run portrait:adjust-cleanup
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = path.join(ROOT, 'public/assets');
const ADJUST_FILE = path.join(ROOT, 'src/data/portrait_adjust.ts');

const content = fs.readFileSync(ADJUST_FILE, 'utf8');

const imagesStart = content.indexOf('"images": {');
if (imagesStart === -1) {
    console.log('portrait_adjust.ts 中没有 images 节，无需清理。');
    process.exit(0);
}

let depth = 0;
let i = imagesStart + '"images": '.length;
let imagesEnd = -1;
for (; i < content.length; i++) {
    if (content[i] === '{') depth++;
    else if (content[i] === '}') {
        depth--;
        if (depth === 0) { imagesEnd = i + 1; break; }
    }
}
if (imagesEnd === -1) { console.error('无法找到 images 节结束，终止。'); process.exit(1); }

let imagesObj;
try {
    imagesObj = JSON.parse(content.slice(imagesStart + '"images": '.length, imagesEnd));
} catch (e) {
    console.error('JSON 解析失败：', e.message); process.exit(1);
}

const total = Object.keys(imagesObj).length;
let removed = 0;
let skipped = 0;

// key 格式必须是 /assets/{单层子文件夹}/{文件名}.png
const VALID_KEY = /^\/assets\/[^/]+\/[^/]+\.png$/;

for (const key of Object.keys(imagesObj)) {
    if (!VALID_KEY.test(key)) {
        // 格式不符的 key（旧的 /public/ 前缀、多层路径等）跳过，不删
        skipped++;
        continue;
    }
    const diskPath = path.join(ASSETS, key.replace(/^\/assets\//, ''));
    if (!fs.existsSync(diskPath)) {
        delete imagesObj[key];
        removed++;
    }
}

if (removed === 0) {
    console.log(`✅ 全部有效，无需清理（共 ${total} 条，跳过格式不符 ${skipped} 条）。`);
    process.exit(0);
}

const newContent =
    content.slice(0, imagesStart + '"images": '.length) +
    JSON.stringify(imagesObj, null, 8) +
    content.slice(imagesEnd);

fs.writeFileSync(ADJUST_FILE, newContent, 'utf8');
console.log(`✅ 已清理 ${removed} 条孤立记录，剩余 ${total - removed} 条（跳过格式不符 ${skipped} 条）。`);
