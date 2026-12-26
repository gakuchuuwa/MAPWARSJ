import fs from 'node:fs';
import path from 'node:path';

/** 游戏、响度审计和时长表共用同一份曲库。根目录是通用曲，只收一层文化目录，跳过 _paused 等停用目录。 */
export function readBgmManifest(root) {
    const pools = {};
    const srcMap = {};
    const keyOf = name => name.replace(/(?:_bgm)?\.aud$/i, '');
    if (!fs.existsSync(root)) return { pools, srcMap };
    for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
        if (entry.isFile() && /\.aud$/i.test(entry.name)) {
            srcMap[keyOf(entry.name)] = '/bgm/' + entry.name;
            continue;
        }
        if (!entry.isDirectory() || entry.name.startsWith('_')) continue;
        const files = fs.readdirSync(path.join(root, entry.name), { withFileTypes: true })
            .filter(file => file.isFile() && /\.aud$/i.test(file.name))
            .map(file => file.name)
            .sort((a, b) => a.localeCompare(b));
        pools[entry.name] = files.map(name => {
            const key = keyOf(name);
            srcMap[key] = `/bgm/${entry.name}/${name}`;
            return key;
        });
    }
    return { pools, srcMap };
}
