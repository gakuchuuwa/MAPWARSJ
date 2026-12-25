/** DE 英雄提取与接线覆盖率。`npm run hero:audit` */
import * as fs from 'fs';
import * as path from 'path';
const G = 'C:/Program Files (x86)/Steam/steamapps/common/AoE2DE/resources/_common/drs/graphics';
const de = new Set<string>();
try {
    for (const f of fs.readdirSync(G)) {
        const m = /^u_[a-z]+_hero_(.+?)_(attack|death|decay|idle|walk|task|convert|stand|move|charge|shoot)[a-z]?_x1\.sld$/i.exec(f);
        if (m) de.add(m[1].toLowerCase());
    }
} catch { console.log('⚠️ 读不到 DE 安装目录，跳过 DE 侧统计'); }
const dirs = fs.readdirSync('public/SUCAI').filter((d) => fs.statSync(path.join('public/SUCAI', d)).isDirectory());
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const nd = dirs.map((d) => [d, norm(d)] as const);
// DE 里同一位英雄的别名/拼写差异，目录名与 sld 名对不上，但素材是齐的：
//   alexander_mounted → MOUNTED_ALEXANDER（词序反了）
//   artimisia         → HERO_ARTEMISIA（DE 把 Artemisia 拼成了 artimisia）
const ALIAS: Record<string, string> = { alexander_mounted: 'MOUNTED_ALEXANDER', artimisia: 'HERO_ARTEMISIA' };
const miss = [...de].filter((n) => {
    const a = ALIAS[n];
    if (a && dirs.includes(a)) return false;
    return !nd.some(([, x]) => x.includes(norm(n)) || norm(n).includes(x));
});
const src = fs.readFileSync('src/legion-editor/main.ts', 'utf8');
const cat = [...src.matchAll(/\{\s*id:\s*'([^']+)',\s*name:\s*'([^']+)',\s*category:\s*'hero'/g)].map((m) => m[1]);
const ua = fs.readFileSync('src/config/UnitAssets.ts', 'utf8');
const wired = cat.filter((k) => ua.includes(`'${k}': {`));
console.log(`DE 英雄 ${de.size} 个，素材未落盘 ${miss.length} 个${miss.length ? '：' + miss.join('、') : ''}`);
console.log(`catalog 英雄 ${cat.length} 个，其中 UnitAssets 已接线 ${wired.length} 个，未接线 ${cat.length - wired.length} 个`);
