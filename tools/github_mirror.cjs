/**
 * GitHub 异地备份：把当前提交做成一份快照，接在 GitHub master 现有历史的后面再推上去。
 *
 * 不直接推本地分支：本地历史在 2026-12-06、12-08 各重建过一次，和 GitHub 没有共同祖先，
 * 直接推会一直被拒（备份从 12-07 停到 12-25 没人发现）；强推又会冲掉 GitHub 上的旧历史，本地已没有那份备份。
 * 快照只往后接，永远是快进，本地历史怎么重建都不影响。
 *
 * 用法：auto_backup.cjs 每天调一次；手动跑 `npm run github:push`。
 */
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
/** 仓库是公开的，这些只留本地：没发表的书稿、别人做的模组素材（只有本机军团编辑器和战术战斗用） */
const PRIVATE_PATHS = ['书籍与自媒体', 'public/rome-at-war', 'public/SUCAI/ROMEMOD_*',
    ...['EGYPT', 'BABYLON', 'ROMAN', 'CELTIC'].map((set) => `public/SUCAI_BUILDING/${set}_*`)];
const TEMP_INDEX = path.join(ROOT, '.git', 'index.github-mirror');

function git(args, { timeout = 60_000, env } = {}) {
    return new Promise((resolve, reject) => {
        execFile('git', args, { cwd: ROOT, timeout, maxBuffer: 16 * 1024 * 1024, env: { ...process.env, ...env } },
            (error, stdout, stderr) => (error ? reject(new Error(`git ${args[0]} 失败：${(stderr || error.message).trim()}`)) : resolve(stdout.trim())));
    });
}

/** @returns {Promise<string>} 推上去的提交号；GitHub 已是最新时返回空串 */
async function pushSnapshot() {
    await git(['fetch', '--no-tags', 'origin', 'master'], { timeout: 5 * 60_000 });
    const parent = await git(['rev-parse', 'FETCH_HEAD']);
    // 用单独的暂存区拼快照，不碰主人的工作区和正式暂存区
    const env = { GIT_INDEX_FILE: TEMP_INDEX };
    let tree;
    try {
        await git(['read-tree', 'HEAD'], { env });
        await git(['rm', '-r', '-f', '-q', '--cached', '--ignore-unmatch', '--', ...PRIVATE_PATHS], { env });
        tree = await git(['write-tree'], { env });
    } finally {
        fs.rmSync(TEMP_INDEX, { force: true });
    }
    if (tree === await git(['rev-parse', `${parent}^{tree}`])) return '';
    const commit = await git(['commit-tree', tree, '-p', parent, '-m', `Backup snapshot: ${new Date().toLocaleString('sv')}`]);
    const branch = await git(['branch', '--show-current']);
    const refs = [...new Set(['master', branch || 'master'])].map((name) => `${commit}:refs/heads/${name}`);
    await git(['push', 'origin', ...refs], { timeout: 20 * 60_000 });
    return commit;
}

module.exports = { pushSnapshot };

if (require.main === module) {
    pushSnapshot().then(
        (commit) => console.log(commit ? `已推到 GitHub：${commit.slice(0, 10)}` : 'GitHub 已是最新，不用推。'),
        (error) => { console.error(error.message); process.exitCode = 1; },
    );
}
