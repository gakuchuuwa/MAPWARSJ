// @ts-nocheck
/**
 * 船只素材体检（2026-09-01 主人「很多船的模型有问题」）。
 * 只查能客观判定的：缺帧 / 缺遮罩 / 图片尺寸与 _meta.json 声明不符 / 文件过小疑似空图。
 * 不猜动作含义（帧布局权威见 docs/03-runtime/s10db-frame-layout.md）。
 * 跑法：npm run naval:sprite-audit
 */
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';

const SUCAI = 'public/SUCAI';
/** 读 PNG 头拿宽高（IHDR 在固定偏移） */
function pngSize(p: string): { w: number; h: number } | null {
    try {
        const b = readFileSync(p);
        if (b.length < 24 || b.readUInt32BE(0) !== 0x89504e47) return null;
        return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    } catch { return null; }
}

const ships = readdirSync(SUCAI, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(`${SUCAI}/${d.name}/_meta.json`))
    .map((d) => d.name)
    .filter((n) => {
        try { return !!JSON.parse(readFileSync(`${SUCAI}/${n}/_meta.json`, 'utf-8')).dirs16; } catch { return false; }
    });

const SHIP_HINT = /GALLEY|GALLEON|SHIP|BOAT|CANOE|CARAVEL|CARRACK|HULK|DROMON|TRIREME|BIREME|MONOREME|LEMBOS|THIRISADAI|LONGBOAT|LOU_CHUAN|RAFT/;
const ROWS: string[] = [];
let problems = 0;

for (const name of ships.filter((n) => SHIP_HINT.test(n)).sort()) {
    const dir = `${SUCAI}/${name}`;
    let meta: any;
    try { meta = JSON.parse(readFileSync(`${dir}/_meta.json`, 'utf-8')); } catch { continue; }
    const issues: string[] = [];

    for (const act of ['idle', 'move', 'attack', 'death']) {
        if (!meta[act]) continue;
        const missing: number[] = [];
        const sizeBad: string[] = [];
        const noMask: number[] = [];
        const tiny: number[] = [];
        for (let d = 0; d < 16; d++) {
            const f = `${dir}/${act}_${d}.png`;
            if (!existsSync(f)) { missing.push(d); continue; }
            if (!existsSync(`${dir}/${act}_${d}.pc.png`)) noMask.push(d);
            const st = statSync(f);
            if (st.size < 600) tiny.push(d);
            // 🔴 每个 `{动作}_{方向}.png` 是**该方向整条动画横向拼接**的雪碧图，
            //    渲染层按 `sx = 帧序号 × fw` 切（LegionPhalanxDrawer）。
            //    所以正确的校验是：图宽 == fw × frames，图高 == fh。
            const sz = pngSize(f);
            const decl = meta[act].dirs?.[String(d)];
            const nf = meta[act].frames ?? 1;
            if (sz && decl) {
                const expW = decl.fw * nf;
                if (sz.w !== expW || sz.h !== decl.fh) {
                    sizeBad.push(`d${d} 实${sz.w}x${sz.h} 应${expW}x${decl.fh}(fw${decl.fw}×${nf}帧)`);
                }
            }
        }
        if (missing.length) issues.push(`${act} 缺帧 ${missing.length} 张`);
        if (noMask.length) issues.push(`${act} 缺 .pc 遮罩 ${noMask.length} 张`);
        if (tiny.length) issues.push(`${act} 疑似空图(<600B) ${tiny.length} 张`);
        if (sizeBad.length) issues.push(`${act} 图宽≠fw×帧数 ${sizeBad.length}/16 张 [${sizeBad.slice(0, 2).join(' ; ')}]`);
    }
    // 无 death 单独统计，不算「模型有问题」
    const noDeath = !meta.death;

    if (issues.length) { problems++; ROWS.push(`  🔴 ${name}: ${issues.join(' | ')}`); }
    else ROWS.push(`  ✅ ${name}${noDeath ? '（无 death 动作）' : ''}`);
}

console.log(`船只素材 ${ROWS.length} 套，有问题 ${problems} 套\n`);
ROWS.forEach((r) => console.log(r));
