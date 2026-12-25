/**
 * 模拟器预加载 hook：把 Vite 专用的导入（立绘清单、音乐清单、?worker）换成空桩，
 * 使命令行 tsx 能加载 src/data、src/live（其间接 import 这些模块）。
 * 仅命令行模拟器使用；不影响 vite 构建（构建时由 vite 插件提供真实内容）。
 */
import { registerHooks } from 'node:module';

const STUBS = {
    'virtual:portrait-manifest': 'export default [];',
    'virtual:bgm-manifest': 'export default { srcMap: {}, pools: {} };',
    'virtual:worker': 'export default class { postMessage() {} addEventListener() {} terminate() {} }',
};

registerHooks({
    resolve(specifier, context, nextResolve) {
        const id = specifier.endsWith('?worker') ? 'virtual:worker' : specifier;
        if (Object.hasOwn(STUBS, id)) return { url: id, shortCircuit: true };
        return nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
        if (Object.hasOwn(STUBS, url)) return { format: 'module', source: STUBS[url], shortCircuit: true };
        const r = nextLoad(url, context);
        // Vite 才有 import.meta.env：命令行下给个空的
        if (r.source && url.includes('/src/') && !url.includes('/node_modules/')) {
            const code = String(r.source);
            if (code.includes('import.meta.env')) r.source = `import.meta.env ??= {};${code}`;
        }
        return r;
    },
});
