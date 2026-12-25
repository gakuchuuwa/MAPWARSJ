/** DE 英雄兵种 vs 项目武将名册：哪些英雄「有兵种、没人物」。`npm run hero:general-audit` */
import * as fs from 'fs';
import * as glob from 'fs';
const src = fs.readFileSync('src/legion-editor/main.ts', 'utf8');
const heroes = [...src.matchAll(/\{\s*id:\s*'([^']+)',\s*name:\s*'([^']+)',\s*category:\s*'hero'/g)]
    .map((m) => ({ id: m[1], name: m[2].replace('英雄·', '') }));
// 收全所有武将名
const names = new Set<string>();
const walk = (dir: string) => {
    for (const f of fs.readdirSync(dir)) {
        const p = dir + '/' + f;
        if (fs.statSync(p).isDirectory()) walk(p);
        else if (f.endsWith('.ts')) for (const m of fs.readFileSync(p, 'utf8').matchAll(/generalName:\s*'([^']+)'/g)) names.add(m[1]);
    }
};
walk('src/data');
/** 从兵种名里剥掉修饰语，取核心人名（「全甲战马圣女贞德」→「贞德」） */
const CORE = (n: string) => n.replace(/^(全甲战马|奥尔良少女|穿刺公|无畏的|好人|长腿|骑马|步战|皇帝|.*?将军)/, '')
    .replace(/(御驾战象|大帝|一世|二世|汗|酋长|指挥官)$/, '');
const miss = heroes.filter((h) => {
    const c = CORE(h.name);
    return ![...names].some((g) => g.includes(c) || c.includes(g) || g.includes(h.name) || h.name.includes(g));
});
console.log(`DE 英雄兵种 ${heroes.length} 个；项目武将名册 ${names.size} 人`);
console.log(`\n有兵种、名册里没这个人物的：${miss.length} 个`);
miss.forEach((h) => console.log(`   ${h.name.padEnd(14, '　')} ${h.id}`));
