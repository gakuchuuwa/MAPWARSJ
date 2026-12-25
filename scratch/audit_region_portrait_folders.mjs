/**
 * 文化圈立绘夹审计：每圈只能有一个物理文件夹，禁止旧拼音夹与新区夹并存。
 *
 *   node scratch/audit_region_portrait_folders.mjs
 *   npm run portrait:culture-folders
 */
import fs from 'fs';
import path from 'path';

const ASSETS = path.resolve('public/assets');

/** RegionType → 唯一合法夹名（须与 src/systems/RegionSystem.ts 的 REGION_ORDER 逐字一致） */
const REGION_FOLDERS = [
    'SLAVIC', 'GERMANIC', 'LATIN',
    'CENTRAL', 'NORTH', 'JIANGNAN', 'LINGNAN',
    'BASHU', 'DIANQIAN', 'HEXI', 'WESTERN', 'TIBET',
    'STEPPE', 'NORTHEAST', 'KOREA', 'JAPAN', 'CENTRAL_ASIA',
    'WEST_ASIA',
];

/** 已废止的旧拼音/别名夹 → 应并入的 RegionType 夹 */
const DEPRECATED_ALIASES = {
    zhongyuan: 'CENTRAL',
    beifang: 'NORTH',
    jiangnan: 'JIANGNAN',
    nanfang: 'JIANGNAN',
    lingnan: 'LINGNAN',
    guangzhou: 'LINGNAN',
    shuguo: 'BASHU',
    bashu: 'BASHU',
    dianmian: 'DIANQIAN',
    dianqian: 'DIANQIAN',
    xiyu: 'WESTERN',
    hexi: 'HEXI',
    tubo: 'TIBET',
    TUBO: 'TIBET',
    caoyuan: 'STEPPE',
    CAOYUAN: 'STEPPE',
    dongbei: 'NORTHEAST',
    chaoxian: 'KOREA',
    riben: 'JAPAN',
    zhongya: 'CENTRAL_ASIA',
};

const PANJUN_FOLDER = 'panjun';

/** 政权/史料专夹（不计入文化区，允许多个） */
const FACTION_ONLY_FOLDERS = new Set([
    'wuzhou', 'litang', 'daming', 'pugan', 'manqing',
    'xianqin', 'liuhan', 'zhaosong', 'yingqin',
    // india：FactionGenerals 直接引用 /assets/india/*.png，AudioManager 也有专属曲
    'india',
]);

const SKIP_TOP = new Set(['avg', 'portraits', 'UI', 'inbox']);

function countPng(dir) {
    if (!fs.existsSync(dir)) return 0;
    return fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.png')).length;
}

function main() {
    const issues = [];
    const entries = fs.readdirSync(ASSETS, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name);

    const regionSet = new Set(REGION_FOLDERS);

    for (const region of REGION_FOLDERS) {
        const matches = entries.filter((d) => d.toLowerCase() === region.toLowerCase());
        if (matches.length === 0) {
            issues.push(`❌ 文化区 ${region} 缺少唯一夹 public/assets/${region}/`);
        } else if (matches.length > 1) {
            issues.push(`❌ 文化区 ${region} 对应多个夹：${matches.join(', ')}`);
        } else if (matches[0] !== region) {
            issues.push(
                `❌ 文化区 ${region} 夹名须为 ${region}，当前为 ${matches[0]}（请重命名）`,
            );
        }
    }

    for (const [alias, target] of Object.entries(DEPRECATED_ALIASES)) {
        if (!entries.includes(alias)) continue;
        const n = countPng(path.join(ASSETS, alias));
        if (n > 0) {
            issues.push(
                `❌ 废止夹 public/assets/${alias}/ 仍有 ${n} 张 PNG，应迁入 public/assets/${target}/`,
            );
        }
    }

    if (!fs.existsSync(path.join(ASSETS, PANJUN_FOLDER))) {
        issues.push(`❌ 叛军 +1 圈缺少 public/assets/${PANJUN_FOLDER}/`);
    }

    for (const name of entries) {
        if (SKIP_TOP.has(name)) continue;
        if (regionSet.has(name)) continue;
        if (name === PANJUN_FOLDER) continue;
        if (FACTION_ONLY_FOLDERS.has(name)) continue;
        if (DEPRECATED_ALIASES[name]) continue;

        const n = countPng(path.join(ASSETS, name));
        if (n > 0) {
            issues.push(
                `⚠️ 未登记夹 public/assets/${name}/ 含 ${n} 张 PNG（非文化区/政权专夹/panjun）`,
            );
        }
    }

  const summary = REGION_FOLDERS.map((r) => {
        const n = countPng(path.join(ASSETS, r));
        return `  ${r}: ${n} PNG`;
    }).join('\n');
    const panjunN = countPng(path.join(ASSETS, PANJUN_FOLDER));

    console.log(`── ${REGION_FOLDERS.length}+1 文化圈立绘夹审计 ──\n`);
    console.log(summary);
    console.log(`  panjun (+1): ${panjunN} PNG\n`);

    if (issues.length) {
        for (const msg of issues) console.log(msg);
        console.log(`\n违规 ${issues.length} 项 → exit 1`);
        process.exit(1);
    }

    console.log('✅ 每文化圈仅一个物理夹，无废止别名夹残留');
}

main();
