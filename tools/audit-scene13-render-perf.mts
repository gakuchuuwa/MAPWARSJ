/**
 * 战斗画面每帧都要跑的代码里，不许出现几种特别贵的画法（防回归）。
 *
 * 起因是 2026-08-25 主人报「战斗模式有点卡」：动态水面每帧重建纹理、按整张画布铺三遍，
 * 一加进来帧率就从五十掉到三十。那套水面后来整个撤了，水只在开场烘进地面；
 * 这里守住的是「别再把同类开销加回每帧」。
 *
 * 跑法：npx tsx tools/audit-scene13-render-perf.mts
 */
import { readFileSync } from 'node:fs';

/** 每帧都会执行的绘制文件（开场烘图、换场淡出的不算；写成「??=」的只在头一次建，也不算） */
const PER_FRAME = ['Scene13Render', 'Scene13ProjectilesAndFx'];
const COSTLY: [RegExp, string][] = [
    [/\.createPattern\(/, '每帧重建纹理图案'],
    [/\.getImageData\(/, '每帧从显卡读回像素'],
    [/\.toDataURL\(/, '每帧编码图片'],
    [/\b(?:ctx|g|c)\.filter = /, '每帧用画布滤镜'],
    [/document\.createElement\('canvas'\)/, '每帧新建画布'],
];

let fail = 0;
for (const name of PER_FRAME) {
    const lines = readFileSync(`src/ui/scene13/${name}.ts`, 'utf8').split('\n');
    const hits = lines.flatMap((line, i) => /^\s*(?:\*|\/\/)|\?\?=/.test(line) ? [] : COSTLY.filter(([re]) => re.test(line)).map(([, what]) => `${name}.ts:${i + 1} ${what}：${line.trim().slice(0, 100)}`));
    if (hits.length) { fail += hits.length; hits.forEach((h) => console.log(`  🔴 ${h}`)); }
    else console.log(`  ✅ ${name}.ts 没有昂贵画法`);
}
if (fail) { console.log(`\n🔴 ${fail} 处`); process.exit(1); }
console.log('\n✅ 全部符合');
