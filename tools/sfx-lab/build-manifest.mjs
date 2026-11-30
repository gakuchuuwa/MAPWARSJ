/**
 * 音效试听台（public/sfx-lab.html）的清单生成器（2026-11-30）。
 * 扫 public/sfx 下全部音效文件，按用途分类，写出：
 *   · public/sfx-lab/manifest.json —— 每个文件的名字、地址、分类、是否循环、大小
 *   · public/sfx-lab/usage.json    —— 每个文件在 AudioManager 里有没有注册、注册的音效键有没有被代码调用
 * 新增或替换音效文件后重跑一次即可，不要手改这两个 json。
 *
 * 跑法：node tools/sfx-lab/build-manifest.mjs
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';

const SFX_DIR = 'public/sfx';
const OUT_DIR = 'public/sfx-lab';
const AUDIO_EXT = new Set(['.aud', '.wav', '.ogg', '.mp3', '.m4a']);

/** 分类：先命中先得（顺序即试听台上的排列顺序，页面里的 ORDER 与此一致） */
const GROUPS = [
    ['战斗音景（循环）', (k) => ['battle_loop', 'land_contact', 'naval_battle_loop'].includes(k)],
    ['六计', (k) => k.startsWith('skill_')],
    ['武将技与法术', (k) => k === 'general_skill' || k.startsWith('monk_')],
    ['近战与死亡', (k) => /^(melee_|sword_|death_)/.test(k)],
    ['弓弩箭矢', (k) => /arrow/.test(k)],
    ['火器与爆炸', (k) => /^(gun_|explosion)/.test(k)],
    ['攻城与建筑', (k) => /^(siege_|building_|wall_)/.test(k)],
    ['大象与火攻', (k) => /^(elephant_|flamethrower_)/.test(k)],
    ['行军（循环）', (k) => /march_loop/.test(k)],
    ['海战', (k) => k.startsWith('naval_')],
    ['胜负与号角', (k) => ['battle_victory', 'battle_defeat', 'battle_horn'].includes(k)],
    ['天气', (k) => k.startsWith('weather_')],
];
const FALLBACK_GROUP = '未接入与测试';

const keyOf = (name) => name.slice(0, -extname(name).length).replace(/_\d+$/, '');
const groupOf = (key) => GROUPS.find(([, hit]) => hit(key))?.[0] ?? FALLBACK_GROUP;

// AudioManager 的注册表：音效键 → 文件名（sound('类', '文件', …) / sounds('类', ['文件1', …], …)）
const am = readFileSync('src/audio/AudioManager.ts', 'utf8');
const fileToKey = new Map();
for (const m of am.matchAll(/(\w+):\s*sounds?\(\s*'\w+'\s*,\s*(\[[^\]]*\]|'[^']*')/g)) {
    for (const f of m[2].matchAll(/'([^']+)'/g)) fileToKey.set(f[1], m[1]);
}

// 音效键有没有被调用：除注册行、类型联合（| 'key'）以外，全 src 里还出现过 'key'
function walk(dir, out = []) {
    for (const n of readdirSync(dir)) {
        const p = join(dir, n);
        if (statSync(p).isDirectory()) walk(p, out);
        else if (/\.(ts|tsx|js|mjs)$/.test(n)) out.push(p);
    }
    return out;
}
const srcLines = walk('src').flatMap((p) => readFileSync(p, 'utf8').split(/\r?\n/));
const calledKeys = new Set();
for (const key of new Set(fileToKey.values())) {
    const needle = `'${key}'`;
    if (srcLines.some((l) => l.includes(needle) && !/^\s*\|/.test(l) && !new RegExp(`^\\s*${key}:\\s*sounds?\\(`).test(l))) {
        calledKeys.add(key);
    }
}

const manifest = [];
const usage = {};
for (const name of readdirSync(SFX_DIR).sort((a, b) => a.localeCompare(b))) {
    if (!AUDIO_EXT.has(extname(name).toLowerCase())) continue;
    const base = name.slice(0, -extname(name).length);
    const key = keyOf(name);
    manifest.push({
        name,
        url: `/sfx/${encodeURIComponent(name)}`,
        key,
        group: groupOf(key),
        loop: /loop/.test(key) || key === 'land_contact',
        bytes: statSync(join(SFX_DIR, name)).size,
    });
    const regKey = fileToKey.get(base) ?? '';
    usage[name] = { used: !!regKey, registered: !!regKey, called: !!regKey && calledKeys.has(regKey), key: regKey };
}

writeFileSync(join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 4) + '\n');
writeFileSync(join(OUT_DIR, 'usage.json'), JSON.stringify(usage, null, 1) + '\n');
const count = {};
for (const it of manifest) count[it.group] = (count[it.group] ?? 0) + 1;
console.log(`共 ${manifest.length} 个文件`, count);
console.log('未接入：', manifest.filter((it) => !usage[it.name].registered).map((it) => it.name).join('、'));
