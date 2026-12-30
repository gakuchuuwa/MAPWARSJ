/**
 * 立绘手调保护验收：在临时小项目里真跑存盘、绑图、改名、核对，再只读核对一遍现有数据。
 * 跑法：npx tsx tools/check-portrait-adjust-guard.mts
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { createPortraitApi } from './portrait-api';
import { migratePortraitAdjustKeys } from './lib/portrait_adjust_migrate.mjs';
import { contentId, loadLedger, parseTable, reconcilePortraitAdjust } from './lib/portrait_adjust_ledger.mjs';

let fail = 0;
const check = (name: string, ok: boolean, detail: unknown = '') => { console.log(`${ok ? '  ✅' : '  🔴'} ${name}${ok ? '' : `  实际：${JSON.stringify(detail)}`}`); if (!ok) fail++; };

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'portrait-guard-'));
const abs = (web: string) => path.join(root, 'public', web);
const put = (web: string, content: string) => { fs.mkdirSync(path.dirname(abs(web)), { recursive: true }); fs.writeFileSync(abs(web), content); };
const tableFile = path.join(root, 'src/data/portrait_adjust.ts');
const table = () => parseTable(fs.readFileSync(tableFile, 'utf8')).data.images as Record<string, { scale: number; offsetX: number; offsetY: number }>;
/** 模拟别的程序绕开调校页直接改表 */
const hack = (fn: (images: Record<string, unknown>) => void) => {
    const { data, head, tail } = parseTable(fs.readFileSync(tableFile, 'utf8'));
    fn(data.images);
    fs.writeFileSync(tableFile, `${head}${JSON.stringify(data, null, 4)}${tail}`);
};
const is = (web: string, s: number, x: number, y: number) => { const v = table()[web]; return !!v && v.scale === s && v.offsetX === x && v.offsetY === y; };

const A = '/assets/WEI/wei_zhangsan.webp', B = '/assets/WEI/__闲置__WEI_01.webp', C = '/assets/WEI/__闲置__WEI_02.webp';
put(A, '图甲'); put(B, '图乙-长一点'); put(C, '图丙-从没调过的新图');
fs.mkdirSync(path.join(root, 'src/data'), { recursive: true });
fs.mkdirSync(path.join(root, 'src/config'), { recursive: true });
fs.writeFileSync(path.join(root, 'src/data/FactionGenerals.ts'), `export const G = {\n    wei: [\n        { generalId: 'wei_zhangsan', generalName: '张三', portrait: '${A}' },\n    ],\n};\n`);
fs.writeFileSync(tableFile, 'export const DEFAULT_PORTRAIT_ADJUST: PortraitAdjustData = {\n    "folders": {},\n    "images": {},\n    "folderGuides": {}\n};\n');
fs.writeFileSync(path.join(root, 'src/data/portrait_adjust_ledger.json'), '{"rev":1,"images":{},"paths":{},"outside":[]}');

const api = createPortraitApi(root);
const call = (route: string, body?: unknown, headers: Record<string, string> = {}) => new Promise<{ status: number; headers: Record<string, string>; data: any }>((resolve) => {
    const req = Object.assign(Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]), { method: body === undefined ? 'GET' : 'POST', headers, url: route });
    const out: Record<string, string> = {};
    const res = { statusCode: 200, setHeader: (k: string, v: string) => { out[k.toLowerCase()] = v; }, end(text: string) { resolve({ status: this.statusCode, headers: out, data: JSON.parse(text) }); } };
    api[route](req as any, res as any);
});
const save = async (web: string, scale: number, offsetX: number, offsetY: number) => {
    const got = await call('/api/portrait-adjust');
    got.data.images[web] = { scale, offsetX, offsetY };
    return call('/api/save-portrait-adjust', got.data, { 'x-adjust-base-mtime': got.headers['x-adjust-mtime'] });
};
const bind = (sourcePath: string) => call('/api/bind-general-portrait', { generalId: 'wei_zhangsan', sourcePath });
const idleOf = (content: string) => fs.readdirSync(path.join(root, 'public/assets/WEI')).filter((f) => fs.readFileSync(abs(`/assets/WEI/${f}`), 'utf8') === content).map((f) => `/assets/WEI/${f}`);

try {
    console.log('场景验收：');
    await save(A, 1.2, 3, -4);
    await save(B, 0.9, 7, 8);
    check('调校页存盘，表里有数', is(A, 1.2, 3, -4) && is(B, 0.9, 7, 8), table());

    await bind(B);
    const oldA = idleOf('图甲')[0];
    check('换上新图：新图带着自己的数值', is(A, 0.9, 7, 8), table()[A]);
    check('换下的旧图：数值跟着去了闲置名', !!oldA && is(oldA, 1.2, 3, -4), { oldA, t: table() });

    await bind(oldA);
    check('旧图再换回来：还是当初调的数值', is(A, 1.2, 3, -4), table()[A]);

    hack((t) => { delete t[A]; });
    reconcilePortraitAdjust(root);
    check('别的程序删掉一条：自动补回', is(A, 1.2, 3, -4), table()[A]);

    hack((t) => { t[A] = { scale: 2, offsetX: 99, offsetY: 99 }; });
    reconcilePortraitAdjust(root);
    check('别的程序直接改数值：自动还原', is(A, 1.2, 3, -4), table()[A]);
    check('被还原的改动有留底', loadLedger(root).outside.some((o: any) => o.from?.[0] === 2));

    put(A, '图丁-原地覆盖的新图'); hack((t) => { delete t[A]; });
    reconcilePortraitAdjust(root);
    check('原地覆盖成没调过的新图：不硬塞旧图数值', !table()[A], table()[A]);
    put('/assets/HAN/随便什么名字.webp', '图甲');
    reconcilePortraitAdjust(root);
    check('旧图以后换了名字、换了文件夹再放回来：数值自动跟上', is('/assets/HAN/随便什么名字.webp', 1.2, 3, -4), table());

    hack((t) => { for (let i = 1; i < 10; i++) t[`/assets/WEI/__闲置__WEI_0${i}.webp`] ??= { scale: 1.9, offsetX: 1, offsetY: 1 }; });
    put(A, '图戊-也没调过'); hack((t) => { delete t[A]; });
    fs.rmSync(abs('/assets/HAN/随便什么名字.webp'));
    await bind(C);
    const e = idleOf('图戊-也没调过')[0];
    check('没调过的图换下来：不会套上编号里残留的别人数值', !!e && !table()[e], { e, v: table()[e] });

    await save(A, 1.11, 1, 1);
    const stale = await call('/api/save-portrait-adjust', { images: { [A]: { scale: 3, offsetX: 0, offsetY: 0 } } });
    check('没先读盘就整份写：拒收', stale.status !== 200 && is(A, 1.11, 1, 1), stale);
    const n = Object.keys(table()).length, got = await call('/api/portrait-adjust');
    await call('/api/save-portrait-adjust', { images: { [A]: { scale: 1.12, offsetX: null, offsetY: 1 } } }, { 'x-adjust-base-mtime': got.headers['x-adjust-mtime'] });
    check('送来的数据缺了别的条目：盘上原有的保留；空值不落盘', Object.keys(table()).length === n && is(A, 1.12, 1, 1), table());

    hack((t) => { t[A] = { scale: 1.12, offsetX: null, offsetY: 1 }; });
    const before = Object.keys(table()).length;
    migratePortraitAdjustKeys(root, [{ fromWeb: B, toWeb: '/assets/WEI/x.webp' }, { fromWeb: Object.keys(table()).find((k) => k !== A)!, toWeb: '/assets/WEI/y.webp' }]);
    check('启动改名时遇到空值条目：不会整条丢掉', Object.keys(table()).length === before && !!table()[A], table());

    fs.writeFileSync(path.join(root, 'src/data/portrait_adjust_ledger.json'), '坏了');
    check('账本正本坏了：用本机副本', loadLedger(root).images[contentId(Buffer.from('图甲'))]?.at(-1)[0] === 1.2);
} finally { fs.rmSync(root, { recursive: true, force: true }); }

console.log('\n现有数据：');
const { fixes } = reconcilePortraitAdjust(path.resolve(import.meta.dirname, '..'), { apply: false });
check(`每张图的手调数值都和账本一致`, fixes.length === 0, fixes.slice(0, 10));
console.log(fail ? `\n🔴 ${fail} 项不符` : '\n✅ 全部符合');
process.exit(fail ? 1 : 0);
