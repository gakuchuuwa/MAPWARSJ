import { defineConfig } from 'vite';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as crypto from 'crypto';
import ts from 'typescript';
import { execFile, execSync } from 'child_process';
import { pinyin } from 'pinyin-pro';
import sharp from 'sharp';
import { replaceCultureSlots, replaceCultureValue } from './tools/culture-formation-save';
import { replaceUnitStats } from './tools/unit-stats-save';
// 🔴 [2026-10-16] 只许类型导入：静态 import 会把 src/data/WarTypes.ts 拉进「配置依赖」，
//   兵种改名/改属性一写 WarTypes.ts，Vite 就判定配置变了 → 整个 dev server 重启 → 所有页面慢刷新。
//   实际函数在请求时用 server.ssrLoadModule 加载（见 /api/battlefield-editor/save 与 /delete）。
import type { BattlefieldEventDraft } from './tools/battlefield-event-save';
// 🔴 [2026-10-02] 围栏编辑器存盘兜底校验要用「弧形三种」的原版几何（认形状用），与游戏/评估页同一份
// 🔴 [2026-10-16] 不许静态 import：cityWallShared → cityDeStyle → RegionSystem → cities_v2.ts，
//   会把 cities_v2.ts 拉进「配置依赖」，保存据点一写它 Vite 就重启整个 dev server（所有页面慢刷新）。
//   改为请求时 server.ssrLoadModule 加载（见 /api/stockade-wall-editor/save）。

// Windows：sharp 默认按路径缓存打开的文件。立绘页一出缩略图，源 webp 就被占住，
// 绑定改名必报 EBUSY。关掉文件句柄缓存。
try { sharp.cache({ files: 0 }); } catch { /* 旧版 sharp 无此参数时忽略 */ }

/** 中文名 → 立绘ID用拼音（与 batch-manager 的 toPinyinId 完全一致） */
function serverToPinyinId(chinese: string): string {
    return pinyin(chinese, { toneType: 'none', type: 'array' })
        .map((s) => s.replace(/\s+/g, ''))
        .join('')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
}

/**
 * 带重试的写盘（2026-07-31 加）
 * ------------------------------------------------------------------
 * Windows 上写 src/data/*.ts 偶发 `UNKNOWN: unknown error, open '...'`：
 * 文件刚被写过时，杀软扫描 / 编辑器 / git 都可能短暂持有句柄，此刻再写就撞上共享冲突。
 * 实测症状：同一次绑定请求，隔几分钟重试就成功（读始终正常，只有写会中招）。
 * 这类锁只持续几十到几百毫秒，退避重试即可，无需搞清具体是哪个进程占的。
 */
/**
 * 请求体按 Buffer 拼完再解码。
 *
 * 🔴 [2026-08-28 主人「路线编辑器总是保存失败」查出的第二个坑]
 *    原来是 `let body = ''; req.on('data', c => body += c)` —— 每个 chunk 各自 toString()。
 *    2.5MB 的 VectorRoadData.ts 会被拆成几十个 chunk，只要某个中文字的 3 个字节被切在
 *    chunk 边界上，两半就各自解码成 U+FFFD，落盘变成「���加勒斯特-特尔城」。
 *    实测存盘前的文件里已经有 28 处这种烂字。必须先 Buffer.concat 再整体解 utf-8。
 */
function collectBodyChunk(chunks: Buffer[], chunk: unknown): void {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf-8'));
}

function serverSafeWriteFileSync(file: string, content: string): void {
    const TRANSIENT = new Set(['EBUSY', 'EPERM', 'EACCES', 'UNKNOWN', 'EMFILE']);
    let lastErr: any;

    // [2026-08-30 重写·原子写] 原实现直接 writeFileSync 目标文件：打开文件需要
    // FILE_SHARE_WRITE 共享，杀软扫描/编辑器/ esbuild 一旦持有句柄就撞共享冲突
    // （UNKNOWN: unknown error, open）。而且 12 次 × ~1.5s 退避太短，杀软深度扫描
    // 200KB 文件往往超过 1.5s，连续失败。
    // 新方案：
    //   ① 先写同目录临时文件（新建文件，绝不会被任何进程占用，写内容这步稳如泰山）；
    //   ② 再 rename 原子替换目标——rename 只要求目标允许 FILE_SHARE_DELETE，
    //      绝大多数句柄（杀软扫描/编辑器预览/git）都允许，比 writeFileSync 容易成功得多；
    //   ③ rename 失败则指数退避重试，总窗口约 6s，覆盖杀软深度扫描时长。
    //   附带收益：原子替换杜绝了「写一半崩溃 → 文件损坏」。
    const tmp = `${file}.tmp-${process.pid}-${Date.now()}`;

    // ① 写临时文件（新建文件几乎不会失败，退避几次兜底）
    for (let i = 0; i < 6; i++) {
        try {
            fs.writeFileSync(tmp, content, 'utf-8');
            lastErr = undefined;
            break;
        } catch (e: any) {
            lastErr = e;
            if (!TRANSIENT.has(e?.code)) {
                try { fs.unlinkSync(tmp); } catch { /* 忽略 */ }
                throw e;
            }
            const until = Date.now() + 50 * (i + 1);
            while (Date.now() < until) { /* 同步阻塞：这些 API 本身就是同步流程 */ }
        }
    }
    if (lastErr) {
        try { fs.unlinkSync(tmp); } catch { /* 忽略 */ }
        throw new Error(
            `写入 ${path.basename(file)} 连续失败（${lastErr?.code}）：文件被其它程序占用。` +
            `常见原因是杀毒软件实时扫描或编辑器占用，稍后重试即可。原始错误：${lastErr?.message}`,
        );
    }

    // ② rename 原子替换，指数退避：50/100/200/400/800… 封顶 800ms，总窗口约 6s
    for (let i = 0; i < 20; i++) {
        try {
            fs.renameSync(tmp, file);
            if (i > 0) console.log(`  ↻ [SafeWrite] ${path.basename(file)} 第 ${i + 1} 次 rename 成功`);
            return;
        } catch (e: any) {
            lastErr = e;
            if (!TRANSIENT.has(e?.code)) {
                try { fs.unlinkSync(tmp); } catch { /* 忽略 */ }
                throw e;
            }
            // [2026-10-16] 实测 custom-names.json / legion-names.json 有句柄不给 FILE_SHARE_DELETE：
            //   rename 永远 EPERM，但直接覆写可以。rename 连败 3 次就回落直接覆写目标，免得改名卡 6 秒后失败。
            if (i >= 2) {
                try {
                    fs.writeFileSync(file, content, 'utf-8');
                    try { fs.unlinkSync(tmp); } catch { /* 忽略 */ }
                    console.log(`  ↻ [SafeWrite] ${path.basename(file)} rename 被占，已回落直接覆写`);
                    return;
                } catch { /* 继续退避重试 rename */ }
            }
            const delay = Math.min(50 * Math.pow(2, i), 800);
            const until = Date.now() + delay;
            while (Date.now() < until) { /* 同步阻塞 */ }
        }
    }

    try { fs.unlinkSync(tmp); } catch { /* 忽略 */ }
    throw new Error(
        `写入 ${path.basename(file)} 连续失败（${lastErr?.code}）：文件被其它程序占用。` +
        `常见原因是杀毒软件实时扫描或编辑器占用，稍后重试即可。原始错误：${lastErr?.message}`,
    );
}

/** 写前预检：能否真的写进去。用于在做破坏性改名之前提前失败，避免半途而废。 */
function serverAssertWritable(file: string): void {
    let fd: number | undefined;
    try {
        fd = fs.openSync(file, 'r+');
    } catch (e: any) {
        throw new Error(
            `${path.basename(file)} 当前不可写（${e?.code}），已中止绑定、未改动任何文件。` +
            `请关闭占用该文件的程序后重试。`,
        );
    } finally {
        if (fd !== undefined) fs.closeSync(fd);
    }
}

// F2 立绘写盘后短暂拦截 Vite 整页 full-reload（Esc 保存不打断对局）
let portraitDevSuppressReloadUntil = 0;
function markPortraitDevWrite(): void {
    portraitDevSuppressReloadUntil = Date.now() + 8000;
}

// 🔴 [2026-11-07 主人令] 远征番号系统已删，此处同步移除 save-elite
// batch-manager 连续写盘（batch-import → save-general）
// 期间抑制 Vite full-reload，防止后续 API 调用被页面刷新打断
let batchSaveSuppressReloadUntil = 0;
function markBatchSaveWrite(): void {
    batchSaveSuppressReloadUntil = Date.now() + 5000;
}

// 道路编辑器保存（/api/save-roads）：只拦不补——编辑道路时常连续保存，
// 每次整页刷新都会打断编辑（2026-08-04 GAKU 反馈「编辑道路时游戏突然刷新」）。
let roadSaveSuppressReloadUntil = 0;
function markRoadSaveWrite(): void {
    roadSaveSuppressReloadUntil = Date.now() + 8000;
}

// 据点保存（/api/save-city）：写 cities_v2.ts，而有 47 个文件依赖它，Vite 会把整页刷新推给开着的游戏页，
// 游戏重载很慢（2026-10-12 主人报「保存据点风格后，刷新很慢」）。同军团编辑器：只拦不补，需要时手动 F5。
let citySaveSuppressReloadUntil = 0;
function markCitySaveWrite(): void {
    citySaveSuppressReloadUntil = Date.now() + 8000;
}

// 军团编辑器保存（/api/save-culture-formations 与 /api/save-faction-compositions）
// 抑制整页刷新，防止用户编辑军团时页面突然重载重置当前选中的势力
let legionSaveSuppressReloadUntil = 0;
function markLegionSaveWrite(): void {
    legionSaveSuppressReloadUntil = Date.now() + 8000;
}


// ── 运行闸门（2026-08-03 主人定，取代 08-01 错定的「直播按钮」判据）─────────
// 推演正在运行 → 改文件不整页刷新（游戏在跑=可能正在直播，刷新会搅乱直播画面）；
// 推演暂停/未开播 → 说明主人正在修游戏，改文件立刻刷新，
// 并把闸门关着期间积压的那一次立即补上。状态由页面每 5 秒续期上报（src/dev/ReloadGate.ts）。
// 用「续期到期时间」而不是布尔值：页面关掉后没人续期，15 秒后自动开闸，
// 否则关掉浏览器就等于把 dev server 的刷新永久焊死。
//
// [2026-08-17 重做·根因「改了半天页面不刷新」] 原实现用一个布尔 runGateQueuedReload 记「欠一次刷新」，
// 有两条丢刷新的路径，两条都会让主人改完文件干等：
//   ① 心跳被浏览器节流：游戏窗口被编辑器盖住 / 最小化时 Chrome 把 setInterval 压到 ~1 次/分，
//      5 秒心跳撑不住 15 秒续期 → 闸门在页面还活着、推演还在跑的时候就到期了；
//   ② 闸门一到期，看门狗（每 2 秒）就把积压的那次刷新**丢掉**（08-10 为治「重启两遍」加的）。
//      ①+② 合起来：改动被拦下 → 15 秒后被丢弃 → 主人回到窗口暂停推演，什么也不会发生。
// 改成「时间戳比对」，不再存布尔队列：
//   服务端只记 lastReloadNeedAtMs（最近一次「本该整页刷新」的时刻）；
//   页面每次上报带自己的 loadedAt（本页加载时刻）。闸门开时若 lastReloadNeedAtMs > loadedAt，
//   说明这张页面确实是旧代码 → 刷；否则一定不刷。
// 这样：丢心跳不再丢刷新（下次上报照样比得出旧）；刚加载的新页面 loadedAt 更大，
// 天然不会被过期刷新补发（08-04 fresh 标志、08-10 看门狗都是在补这个洞，现已可删）。
let runGateUntil = 0;
let lastReloadNeedAtMs = 0;
function isRunGateClosed(): boolean {
    return Date.now() < runGateUntil;
}
/** 记一笔「此刻磁盘代码已比页面新」。页面下次上报且闸门开着时按时间戳决定补不补刷新。 */
function markReloadNeeded(): void {
    lastReloadNeedAtMs = Date.now();
}

// ============================================================
// [NEW 2026-05-29] 自动 git 备份: 一天 1 次
//   策略:
//     - vite 启动时立即检查 (你每天至少开一次 vite, 就能保证每天 1 commit)
//     - 持续运行时每小时再检查一次 (vite 不重启也安全)
//     - 距离上次 commit < 23 小时 → 静默跳过
//     - >= 23 小时 → git add -A + git commit
//   失败不影响 vite (git 没装/锁/无变化 等情况静默忽略)
// ============================================================
function dailyBackupCheck(): void {
    execFile('git', ['log', '-1', '--format=%ct'], { cwd: __dirname }, (err, stdout) => {
        if (err) {
            console.warn('[AutoBackup] git log 失败, 可能仓库未初始化:', err.message);
            return;
        }
        const lastCommitSec = parseInt(stdout.trim()) || 0;
        const nowSec = Math.floor(Date.now() / 1000);
        const hoursSince = (nowSec - lastCommitSec) / 3600;
        if (hoursSince < 23) {
            console.log(`[AutoBackup] 上次 commit ${hoursSince.toFixed(1)} 小时前, 跳过 (< 23 小时)`);
            return;
        }
        // 距离上次 commit >= 23 小时, 做一次
        const msg = `auto-daily: ${new Date().toISOString().slice(0, 10)}`;
        execFile('git', ['add', '-A'], { cwd: __dirname }, (addErr) => {
            if (addErr) { console.warn('[AutoBackup] git add failed:', addErr.message); return; }
            execFile('git', ['commit', '-m', msg, '--no-verify'], { cwd: __dirname }, (commitErr, out) => {
                if (commitErr) {
                    if (!commitErr.message.includes('nothing to commit')) {
                        console.warn('[AutoBackup] git commit failed:', commitErr.message);
                    } else {
                        console.log('[AutoBackup] 距上次 commit > 23h 但文件无变化, 跳过');
                    }
                } else {
                    console.log(`✅ [AutoBackup] 每日备份完成: ${msg}\n   ${out.split('\n')[0]}`);
                }
            });
        });
    });
}

export default defineConfig({
    // [PERF] Pre-bundle heavy deps eagerly so first page request isn't blocked
    // by on-demand prebundling of leaflet + pinyin-pro.
    optimizeDeps: {
        include: ['leaflet', 'pinyin-pro'],
    },
    server: {
        // 双栈监听（同时响应 IPv4 127.0.0.1 与 IPv6 ::1），防止 Windows 下浏览器按 IPv4 解析 localhost 超时打不开
        host: '::',
        port: 5173,
        // YouTube 单平台本地服务：官方聊天流、频道增长数据、待确认事件与持久账务。
        proxy: {
            '/live-api': { target: 'http://127.0.0.1:8787', rewrite: (path) => path.replace(/^\/live-api/, '') },
        },
        // 忽略 DE 战役导出的 1.5 万张静态精灵与拆包目录，以及本机直播账务写盘。
        watch: {
            ignored: [
                '**/public/de-maps/**', '**/scratch/**', '**/.local/**',
                '**/_待删隔离区*/**', '**/.cache/**', '**/.dd_check*/**', '**/.gg_tmp/**',
                // 剧本模式里备份 json 极多不监听，只放行世界推演读的「事件表_中国_*.json」，改完浏览器即生效
                /剧本模式[\\/](?!01_事件与故事(?:$|[\\/]事件表_中国_[^\\/]*\.json$))/, '**/史料/**', '**/音乐素材/**', '**/docs/**',
                // [2026-11-20 修复 5173 打不开] public 下共 9.2 万文件（SUCAI 系列 7.4 万张静态精灵），
                // chokidar 对每个文件单独建 fs.watch ⇒ 句柄 14 万 + 堆 3GB 且持续上涨，
                // dev server 主线程被监听器与 GC 占满，浏览器首屏几百个模块请求全部超时。
                // 这批图是成品静态资源、改图不需要 HMR，退出监听；HTTP 静态服务不受影响。
                '**/public/SUCAI*/**', '**/public/de-techtree/**',
                // 地图编辑器每画一笔就写盘，不能触发刷新
                '**/public/data/map-edits/**',
            ],
        },
        // 所有文件均由 Vite 监听；F2 写盘期间由 suppress-portrait-dev-hmr 插件短暂拦截全页刷新
        // [PERF] Warm up the most expensive modules on dev server start
        // so the browser's first request hits a ready cache.
        warmup: {
            clientFiles: [
                './src/main.ts',
                './src/app/GameApp.ts',
                './src/world/CityManager.ts',
                './src/roads/RoadRegistry.ts',
                './src/data/VectorRoadData.ts',
                './src/data/cities_v2.ts',
                './src/data/factions.ts',
            ],
        },
    },
    // [2026-11-12 主人令] 构建产物本地预览同样不许浏览器缓存：dist/assets 是哈希文件名不会旧，
    //   真正会旧的是 index.html ——它一被缓存就会一直引用上一版的哈希文件，F5 怎么刷都是旧页面。
    preview: {
        headers: {
            'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        },
    },
    plugins: [
        {
            // [2026-11-12 主人令] 开发服务器一律不给浏览器缓存：普通 F5 即等价于 Ctrl+F5。
            //   Vite 默认只发 Cache-Control: no-cache（允许缓存 + 复验），浏览器会带 If-None-Match 来问，
            //   服务端一旦回 304 就沿用旧代码 —— 这就是「改完必须 Ctrl+F5 才生效」的来源。
            //   这里把 cache-control 改成 no-store：浏览器根本不存，F5 必拿新响应。
            //   只放过图片/音频/模型/JSON/GeoJSON 等大体积资源（几百 MB 每次刷新重下会把页面拖慢），
            //   它们仍走 Vite 默认的 no-cache + ETag 复验，内容基于磁盘 stat，不会读到旧文件。
            name: 'dev-no-store',
            apply: 'serve',
            configureServer(server) {
                const heavyBinary = /\.(png|jpe?g|webp|gif|svg|ico|bmp|ogg|mp3|wav|m4a|mp4|webm|woff2?|ttf|otf|bin|glb|gltf|atlas|zip|json|geojson|aud)(\?|$)/i;
                server.middlewares.use((req, res, next) => {
                    const url = req.url || '';
                    if (heavyBinary.test(url)) {
                        next();
                        return;
                    }
                    // sirv / send / transform 三个中间件都会各自 setHeader('Cache-Control', ...)，
                    // 在它们之前把 setHeader 拦一层，凡是设 cache-control 的调用一律换成禁用缓存。
                    // （res.writeHead(status, headers) 内部也是逐项走 setHeader，同样被覆盖。）
                    const origSetHeader = res.setHeader.bind(res);
                    res.setHeader = ((name: string, value: any) => {
                        if (String(name).toLowerCase() === 'cache-control') {
                            return origSetHeader(name, 'no-store, no-cache, must-revalidate, max-age=0');
                        }
                        return origSetHeader(name, value);
                    }) as typeof res.setHeader;
                    origSetHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
                    origSetHeader('Pragma', 'no-cache');
                    origSetHeader('Expires', '0');
                    next();
                });
            },
        },
        {
            // 立绘清单虚拟模块：扫描 public/assets 生成「纯路径数组」供 portrait_defaults 用。
            // 取代旧的 import.meta.glob('?url')——后者会把每张图字节也打包一遍（dist 多出 700 张
            // hash 重复图 / +718MB 废重量），而代码只需文件名列表，运行时仍走 /assets/.. 原图。
            name: 'portrait-manifest',
            configureServer(server) {
                const assetsRoot = path.resolve(__dirname, 'public/assets');
                const virtualId = '\0virtual:portrait-manifest';
                let reloadTimer: ReturnType<typeof setTimeout> | null = null;
                const scheduleManifestReload = (file: string): void => {
                    const relative = path.relative(assetsRoot, path.resolve(file));
                    if (
                        !relative
                        || relative.startsWith('..')
                        || path.isAbsolute(relative)
                        || path.extname(relative).toLowerCase() !== '.webp'
                    ) {
                        return;
                    }
                    const manifestModule = server.moduleGraph.getModuleById(virtualId);
                    if (manifestModule) server.moduleGraph.invalidateModule(manifestModule);
                    if (reloadTimer) clearTimeout(reloadTimer);
                    reloadTimer = setTimeout(() => {
                        reloadTimer = null;
                        server.ws.send({ type: 'full-reload' });
                    }, 120);
                };
                server.watcher.on('add', scheduleManifestReload);
                server.watcher.on('unlink', scheduleManifestReload);
            },
            resolveId(id) {
                if (id === 'virtual:portrait-manifest') return '\0virtual:portrait-manifest';
                return null;
            },
            load(id) {
                if (id !== '\0virtual:portrait-manifest') return null;
                const root = path.resolve(__dirname, 'public/assets');
                const walk = (dir: string): string[] => {
                    const out: string[] = [];
                    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
                        const fp = path.join(dir, ent.name);
                        if (ent.isDirectory()) out.push(...walk(fp));
                        else if (ent.isFile() && ent.name.toLowerCase().endsWith('.webp')) {
                            out.push('/assets/' + path.relative(root, fp).split(path.sep).join('/'));
                        }
                    }
                    return out;
                };
                const paths = fs.existsSync(root) ? walk(root) : [];
                return `export default ${JSON.stringify(paths)};`;
            },
        },
        {
            name: 'bgm-manifest',
            configureServer(server) {
                const bgmRoot = path.resolve(__dirname, 'public/bgm');
                const virtualId = '\0virtual:bgm-manifest';
                let reloadTimer: ReturnType<typeof setTimeout> | null = null;
                const scheduleManifestReload = (file: string): void => {
                    const relative = path.relative(bgmRoot, path.resolve(file));
                    if (
                        !relative
                        || relative.startsWith('..')
                        || path.isAbsolute(relative)
                        || path.extname(relative).toLowerCase() !== '.aud'
                    ) {
                        return;
                    }
                    const manifestModule = server.moduleGraph.getModuleById(virtualId);
                    if (manifestModule) server.moduleGraph.invalidateModule(manifestModule);
                    if (reloadTimer) clearTimeout(reloadTimer);
                    reloadTimer = setTimeout(() => {
                        reloadTimer = null;
                        server.ws.send({ type: 'full-reload' });
                    }, 120);
                };
                server.watcher.on('add', scheduleManifestReload);
                server.watcher.on('unlink', scheduleManifestReload);
            },
            resolveId(id) {
                if (id === 'virtual:bgm-manifest') return '\0virtual:bgm-manifest';
                return null;
            },
            load(id) {
                if (id !== '\0virtual:bgm-manifest') return null;
                const root = path.resolve(__dirname, 'public/bgm');
                const pools: Record<string, string[]> = {};
                const srcMap: Record<string, string> = {};
                if (fs.existsSync(root)) {
                    for (const ent of fs.readdirSync(root, { withFileTypes: true })) {
                        if (ent.isFile() && ent.name.toLowerCase().endsWith('.aud')) {
                            const key = /_bgm\.aud$/i.test(ent.name)
                                ? ent.name.replace(/_bgm\.aud$/i, '')
                                : ent.name.replace(/\.aud$/i, '');
                            srcMap[key] = `/bgm/${ent.name}`;
                            continue;
                        }
                        if (!ent.isDirectory() || ent.name.startsWith('_')) continue;
                        const subdir = ent.name;
                        const dirPath = path.join(root, subdir);
                        const keys: string[] = [];
                        const files = fs.readdirSync(dirPath, { withFileTypes: true })
                            .filter((f) => f.isFile() && f.name.toLowerCase().endsWith('.aud'))
                            .map((f) => f.name)
                            .sort((a, b) => a.localeCompare(b));
                        for (const fileName of files) {
                            const key = /_bgm\.aud$/i.test(fileName)
                                ? fileName.replace(/_bgm\.aud$/i, '')
                                : fileName.replace(/\.aud$/i, '');
                            keys.push(key);
                            srcMap[key] = `/bgm/${subdir}/${fileName}`;
                        }
                        pools[subdir] = keys;
                    }
                }
                return `export default ${JSON.stringify({ pools, srcMap })};`;
            },
        },
        {
            // 给音频/OGG 文件设置正确 MIME，防止 IDM 等下载器拦截
            name: 'audio-mime-fix',
            configureServer(server) {
                server.middlewares.use((req, res, next) => {
                    if (req.url && (req.url.endsWith('.ogg') || req.url.includes('.ogg?'))) {
                        res.setHeader('Content-Type', 'audio/ogg');
                        res.setHeader('X-Content-Type-Options', 'nosniff');
                    }
                    next();
                });
            },
        },
        {
            name: 'suppress-portrait-dev-hmr',
            configureServer(server) {
                const origSend = server.ws.send.bind(server.ws);
                // [2026-07-17 主人裁定] 批量/编辑器保存的整页刷新改为「窗口内拦截 + 窗口结束自动补发一次」：
                //   - 窗口内仍拦截，保护连环写盘（batch-import → save-general）不被刷新打断；
                //     🔴 [2026-11-07 主人令] 远征番号系统已删，此处同步移除 save-elite
                //   - 窗口结束后自动补发 full-reload，编辑器改完即见，不再需要手动 F5；
                //   - 连续保存会顺延窗口，最终只补发一次；
                //   - 立绘 F2 窗口维持旧行为「只拦不补」：立绘调校常发生在追镜对局中，补刷会炸掉正在看的战斗。
                let pendingBatchReloadTimer: ReturnType<typeof setTimeout> | null = null;
                const sendQueuedFullReload = (): void => {
                    // 若任一抑制窗仍开着（期间又有保存顺延了窗口），继续等到全部关闭
                    const wait = Math.max(portraitDevSuppressReloadUntil, batchSaveSuppressReloadUntil, roadSaveSuppressReloadUntil, legionSaveSuppressReloadUntil, citySaveSuppressReloadUntil) - Date.now();
                    if (wait > 0) {
                        pendingBatchReloadTimer = setTimeout(sendQueuedFullReload, wait + 250);
                        return;
                    }
                    pendingBatchReloadTimer = null;
                    // 推演运行中则不补发，交给运行闸门：记一笔时间戳，等推演暂停时页面上报再刷
                    if (isRunGateClosed()) {
                        markReloadNeeded();
                        console.log('[HMR-Suppress] 批量保存窗口结束，但推演运行中 → 转由运行闸门（暂停即刷）');
                        return;
                    }
                    console.log('[HMR-Suppress] 批量保存窗口结束，自动补发整页刷新');
                    origSend({ type: 'full-reload' });
                };
                // 运行闸门：页面上报「现在能不能刷 + 我是什么时候加载的」。
                //   block=true  → 续期 15 秒（关闸）。
                //   block=false → 开闸；若磁盘代码比这张页面新（lastReloadNeedAtMs > loadedAt）就立刻刷。
                // 判据是时间戳而不是「有没有积压的那一次」，所以心跳被节流、页面被关、手动 F5
                // 这些情况都不会再把该刷的刷新弄丢，也不会把过期刷新补给刚加载的新页面。
                server.middlewares.use('/__dev/reload-gate', (req, res) => {
                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        let block = false;
                        let loadedAt = 0;
                        try {
                            const parsed = JSON.parse(body || '{}');
                            block = parsed.block === true;
                            loadedAt = typeof parsed.loadedAt === 'number' ? parsed.loadedAt : 0;
                        } catch {
                            // 上报体损坏时按「放行」处理，宁可多刷一次也别焊死闸门
                        }
                        if (block) {
                            runGateUntil = Date.now() + 15_000;
                        } else {
                            runGateUntil = 0;
                            // loadedAt=0（老页面/上报体损坏）时按 Date.now() 处理：不认为它是旧代码，
                            // 宁可少刷一次也别在没根据的情况下炸掉可能正在直播的页面。
                            const pageAt = loadedAt || Date.now();
                            if (lastReloadNeedAtMs > pageAt) {
                                lastReloadNeedAtMs = 0;
                                console.log('[HMR-Suppress] 推演已暂停且页面代码已过期 → 补发整页刷新');
                                origSend({ type: 'full-reload' });
                            }
                        }
                        res.statusCode = 204;
                        res.end();
                    });
                });

                server.ws.send = (payload: unknown) => {
                    if (
                        typeof payload === 'object'
                        && payload !== null
                        && (payload as { type?: string }).type === 'full-reload'
                    ) {
                        const now = Date.now();
                        const inPortrait = now < portraitDevSuppressReloadUntil;
                        const inBatch = now < batchSaveSuppressReloadUntil;
                        const inRoad = now < roadSaveSuppressReloadUntil;
                        const inLegion = now < legionSaveSuppressReloadUntil || now < citySaveSuppressReloadUntil;   // 据点保存与军团同口径：只拦不补
                        if (!inPortrait && !inBatch && !inRoad && !inLegion && isRunGateClosed()) {
                            markReloadNeeded();
                            console.log('[HMR-Suppress] 已拦截整页刷新（推演运行中；暂停推演即刷新）');
                            return;
                        }
                        if (inPortrait || inBatch || inRoad || inLegion) {
                            if (inBatch && !inPortrait && !inRoad && !inLegion) {
                                if (pendingBatchReloadTimer) clearTimeout(pendingBatchReloadTimer);
                                pendingBatchReloadTimer = setTimeout(sendQueuedFullReload, batchSaveSuppressReloadUntil - now + 250);
                                console.log('[HMR-Suppress] 已拦截写盘触发的整页刷新（批量窗口，结束后自动补发）');
                            } else {
                                console.log('[HMR-Suppress] 已拦截写盘触发的整页刷新（立绘/道路窗口，不补发）');
                            }
                            return;
                        }
                    }
                    origSend(payload);
                };
            },
            handleHotUpdate({ file }) {
                // 🔴 [2026-10-02 主人「编辑器不要自动刷新」] 军团编辑器源码变更时不推送
                //   HMR / full-reload，页面保持现状（AI 改编辑器代码时不再把用户正在看的页面刷掉），
                //   用户手动 F5 加载最新代码。其余文件照旧正常 HMR。
                const f = file.replace(/\\/g, '/');
                if (f.includes('/legion-editor/') || f.includes('/legion-panel/')) {
                    console.log('[HMR-Suppress] 军团编辑器源码变更，不自动刷新：' + path.basename(file) + '（手动 F5 加载）');
                    return [];
                }
                // F2 写盘期间（8 秒窗口）由 configureServer 的 ws.send 拦截器处理
                // 其余时刻所有文件变更正常触发 HMR / 全页刷新
            },
        },
        {
            name: 'save-roads-api',
            configureServer(server) {
                // [AutoBackup] vite 启动时立即检查 1 次, 之后每小时再检查
                // 实际只在距离上次 commit >= 23 小时时才真正 commit
                dailyBackupCheck();
                setInterval(dailyBackupCheck, 60 * 60 * 1000); // 每小时

                // 每次启动 dev server 自动重建 canonical 映射，防止改名/换图后旧映射残留
                try {
                    execSync('node scratch/build_portrait_canonical.mjs', {
                        cwd: __dirname,
                        stdio: 'pipe',
                        timeout: 30000,
                    });
                } catch (_) { /* 静默：png 未变时可能无输出，不影响启动 */ }

                // [2026-07-17] 启动耗时打点落盘：finishBoot POST 上来，写 scratch/boot_timing_latest.json
                // 供排查"启动要数分钟"到底慢在哪一阶段（任何窗口启动游戏都会覆盖写一份最新的）
                server.middlewares.use('/api/boot-timing', (req, res) => {
                    if (req.method !== 'POST') { res.statusCode = 405; res.end('{}'); return; }
                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        try {
                            fs.writeFileSync(path.resolve(__dirname, 'scratch/boot_timing_latest.json'), body, 'utf-8');
                            // [2026-07-17] 同时追加一行到 jsonl：多标签页各自的账单都留痕，便于分清真实 Chrome vs 预览
                            fs.appendFileSync(path.resolve(__dirname, 'scratch/boot_timing_log.jsonl'), body + '\n', 'utf-8');
                            console.log('[BootTiming] 已记录本次启动耗时 → scratch/boot_timing_latest.json (+log.jsonl)');
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true }));
                        } catch (err: any) {
                            res.statusCode = 500;
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // [2026-07-27] 缩放卡顿采样落盘：ZoomPerfProbe 每次缩放后 POST 一条，
                // 写 scratch/zoom_perf_latest.json + 追加 zoom_perf_log.jsonl。
                // 目的：主人只管玩，不必在控制台敲任何东西，排查方直接读文件。
                server.middlewares.use('/api/zoom-perf', (req, res) => {
                    if (req.method !== 'POST') { res.statusCode = 405; res.end('{}'); return; }
                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        try {
                            fs.writeFileSync(path.resolve(__dirname, 'scratch/zoom_perf_latest.json'), body, 'utf-8');
                            fs.appendFileSync(path.resolve(__dirname, 'scratch/zoom_perf_log.jsonl'), body + '\n', 'utf-8');
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true }));
                        } catch (err: any) {
                            res.statusCode = 500;
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // [2026-08-10 临时诊断] 13 编队状态探针落盘：GlobalUnitRenderer 每 2 秒 POST 一条，
                // 写 scratch/scene13_probe_latest.json + 追加 scene13_probe_log.jsonl。
                // 查「防守方整体不动 / 后排远程只有左右两格不动」用；结论出来后连同客户端探针一起删。
                // [2026-08-31] PerfDoctor 卡顿诊断报告落盘（给 AI 读，见 src/debug/PerfDoctor.ts）
                server.middlewares.use('/api/perf-doctor', (req, res) => {
                    if (req.method !== 'POST') { res.statusCode = 405; res.end('{}'); return; }
                    const chunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(chunks, chunk));
                    req.on('end', () => {
                        const body = Buffer.concat(chunks).toString('utf-8');
                        try {
                            fs.writeFileSync(path.resolve(__dirname, 'scratch/perf_doctor_latest.json'), body, 'utf-8');
                            fs.appendFileSync(
                                path.resolve(__dirname, 'scratch/perf_doctor_log.jsonl'),
                                JSON.stringify(JSON.parse(body)) + String.fromCharCode(10),
                                'utf-8',
                            );
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true }));
                        } catch (err: any) {
                            res.statusCode = 500;
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // [2026-09-01 卡死诊断] 军团静止看门狗落盘（src/debug/StuckLegionWatchdog.ts）：
                // 写 scratch/stuck_legion_latest.json + 追加 stuck_legion_log.jsonl，给 AI 直接读。
                server.middlewares.use('/api/stuck-legion', (req, res) => {
                    if (req.method !== 'POST') { res.statusCode = 405; res.end('{}'); return; }
                    const chunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(chunks, chunk));
                    req.on('end', () => {
                        const body = Buffer.concat(chunks).toString('utf-8');
                        try {
                            fs.writeFileSync(path.resolve(__dirname, 'scratch/stuck_legion_latest.json'), body, 'utf-8');
                            fs.appendFileSync(
                                path.resolve(__dirname, 'scratch/stuck_legion_log.jsonl'),
                                JSON.stringify(JSON.parse(body)) + String.fromCharCode(10),
                                'utf-8',
                            );
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true }));
                        } catch (err: any) {
                            res.statusCode = 500;
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                server.middlewares.use('/api/scene13-probe', (req, res) => {
                    if (req.method !== 'POST') { res.statusCode = 405; res.end('{}'); return; }
                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        try {
                            fs.writeFileSync(path.resolve(__dirname, 'scratch/scene13_probe_latest.json'), body, 'utf-8');
                            fs.appendFileSync(
                                path.resolve(__dirname, 'scratch/scene13_probe_log.jsonl'),
                                JSON.stringify(JSON.parse(body)) + '\n',
                                'utf-8',
                            );
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true }));
                        } catch (err: any) {
                            res.statusCode = 500;
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // ========================================================
                // 战场事件编辑器 /api/battlefield-editor/save（页面 /battlefield-editor.html）
                // 一场战役落在两个文件里，这里一次写两处，避免手写漏配：
                //   ① src/data/Battlefields.ts        战场（地名+坐标+scriptYear）
                //   ② src/data/HistoricalEventScript.ts 剧本（双方将/兵力/胜负/播报/航点）
                // 🔴 绝不整表重写（legion-editor 曾把 465 条洗成 1 条）：只按 id / 年份+坐标
                //    定位单个条目做替换或追加，并在写盘前校验条目数没有变少。
                // ========================================================
                server.middlewares.use('/api/battlefield-editor/save', (req, res) => {
                    res.setHeader('Content-Type', 'application/json; charset=utf-8');
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: '仅支持 POST' }));
                        return;
                    }
                    const chunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(chunks, chunk));
                    req.on('end', async () => {
                        try {
                            const draft = JSON.parse(Buffer.concat(chunks).toString('utf-8')) as BattlefieldEventDraft;
                            const { saveBattlefieldEvent } = await server.ssrLoadModule('/tools/battlefield-event-save.ts');
                            const out = saveBattlefieldEvent(__dirname, draft);
                            // 两个文件都算好、体检通过之后才落盘（原子替换）
                            for (const f of out.files) serverSafeWriteFileSync(f.file, f.content);
                            console.log(`[BattlefieldEditor] ✅ ${out.mode === 'insert' ? '新增' : '更新'}【${draft.title}】 战场 ${out.battlefields} 条 / 剧本 ${out.script} 条`);
                            res.end(JSON.stringify({ ok: true, mode: out.mode, battlefields: out.battlefields, script: out.script }));
                        } catch (err: any) {
                            console.error('[BattlefieldEditor] ❌ 保存失败:', err);
                            res.statusCode = 400;
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // ========================================================
                // 🔴 [2026-10-02 主人令「建立一个自助编辑器，让我自己安排城门/城垛/城墙，设计好后保存样式」]
                //   围栏编辑器 /api/stockade-wall-editor/save（页面 /stockade-wall-editor.html）
                //   一次写两处，免得手抄漏配：
                //     ① public/data/stockade_wall_styles.json —— 编辑器自己读回来接着改
                //     ② src/data/stockadeWallStyles.ts        —— **游戏 import 用**（构建期就带上）
                //   前端已按「围栏三件套标准」校验过（validateStockadeRing），服务端再兜一道：
                //   有违规就拒绝写盘，绝不让不合标准的样式进游戏。
                // ========================================================
                server.middlewares.use('/api/stockade-wall-editor/save', (req, res) => {
                    res.setHeader('Content-Type', 'application/json; charset=utf-8');
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: '仅支持 POST' }));
                        return;
                    }
                    const chunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(chunks, chunk));
                    req.on('end', async () => {
                        try {
                            const { buildStockadeShapeRing: buildStockadeShapeRingForSave } = await server.ssrLoadModule('/src/systems/cityWallShared.ts');
                            const body = JSON.parse(Buffer.concat(chunks).toString('utf-8')) as { styles?: any[] };
                            const styles = Array.isArray(body.styles) ? body.styles : [];
                            // ── 兜底校验（与 cityWallShared.validateStockadeRing 同规则）──
                            const KINDS = new Set(['NE', 'SE', 'POST', 'GATE', 'CORNER']);
                            for (const st of styles) {
                                if (!st || typeof st.key !== 'string' || !st.key) throw new Error('样式缺 key');
                                if (!Array.isArray(st.pieces) || st.pieces.length < 4) throw new Error(`样式「${st.name || st.key}」件数太少`);
                                const ps = st.pieces;
                                for (const p of ps) {
                                    if (!KINDS.has(p.type)) throw new Error(`样式「${st.name || st.key}」含非法件种 ${p.type}`);
                                    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) throw new Error(`样式「${st.name || st.key}」有非法坐标`);
                                }
                                const isWall = (p: any) => p.type === 'NE' || p.type === 'SE';
                                const kind = (p: any) => `${p.type}${p.flipX ? '~' : ''}`;
                                // 🔴 [2026-10-02 主人令「圆城 / 八角 / 椭圆，除了篱笆的。其他三种栅栏外围先停用」]
                                //    弧形三形只许配密编荆篱；这里**按几何认形状**（拿共享模块的三个弧形原版比件数 + 外形），
                                //    认出来又配了别的材质 → 拒收。前端（编辑器）已拦，这一道是防手改 JSON。
                                if (st.material && st.material !== 'FENCE') {
                                    for (const sk of ['round', 'octagon', 'oval'] as const) {
                                        const pre = buildStockadeShapeRingForSave(sk, 100);
                                        if (pre.length !== ps.length) continue;
                                        const bb = (arr: any[]) => {
                                            const xs = arr.map((p) => p.x), ys = arr.map((p) => p.y);
                                            return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
                                        };
                                        const a = bb(ps), b = bb(pre);
                                        if (Math.abs(a.w - b.w) <= 2 && Math.abs(a.h - b.h) <= 2) {
                                            throw new Error(`样式「${st.name || st.key}」是弧形（${sk}）：弧形三形只许配密编荆篱 FENCE，不许配 ${st.material}`);
                                        }
                                    }
                                }
                                const gates = ps.filter((p) => p.type === 'GATE').length;
                                if (gates !== 1) throw new Error(`样式「${st.name || st.key}」有 ${gates} 扇门（标准：只许一扇）`);
                                for (let i = 0; i < ps.length; i++) {
                                    const a = ps[i], b = ps[(i + 1) % ps.length], pa = ps[(i - 1 + ps.length) % ps.length];
                                    if (a.type === 'POST' && b.type === 'POST') throw new Error(`样式「${st.name || st.key}」第${i}件：两个城垛挨着`);
                                    if (a.type === 'POST' && !(isWall(pa) && isWall(b))) throw new Error(`样式「${st.name || st.key}」第${i}件：城垛两边不全是城墙`);
                                    if (a.type === 'GATE' && !(isWall(pa) && isWall(b))) throw new Error(`样式「${st.name || st.key}」第${i}件：城门两边不全是城墙`);
                                    if (isWall(a) && isWall(b) && kind(a) !== kind(b)) throw new Error(`样式「${st.name || st.key}」第${i}→${i + 1}件：城墙朝向变了却没城垛`);
                                }
                            }
                            // ── ① JSON（编辑器读）──
                            const jsonPath = path.resolve(__dirname, 'public/data/stockade_wall_styles.json');
                            serverSafeWriteFileSync(jsonPath, JSON.stringify({
                                generatedFrom: 'stockade-wall-editor.html',
                                rule: '围栏三件套标准：城门 / 城垛 / 城墙（NE·SE）—— 朝向一变必须有城垛、城门只一扇且两边接城墙、城垛两边接城墙',
                                baseSizeRef: 100,
                                styles,
                            }, null, 2) + '\n');
                            // ── ② TS（游戏 import）──
                            const tsLines: string[] = [];
                            tsLines.push('/**');
                            tsLines.push(' * ⚠️ **本文件由「围栏编辑器」生成**（页面 `/stockade-wall-editor.html`，接口 `/api/stockade-wall-editor/save`）。');
                            tsLines.push(' * **不要手改** —— 要改样式请回编辑器画好再存盘，这里会被整份覆盖。');
                            tsLines.push(' *');
                            tsLines.push(' * 坐标一律按 `baseSizeRef = 100` 存；游戏按据点实际 baseSize 等比缩放（见 TerritorySystem.buildDeStockadeStackHtml）。');
                            tsLines.push(' * 件种 = 围栏三件套标准：城墙 NE / SE（含镜像）· 城垛 POST · 城门 GATE（CORNER 只在密编荆篱材质下画得出）。');
                            tsLines.push(` * 生成时间：${new Date().toISOString()}`);
                            tsLines.push(' */');
                            tsLines.push('');
                            tsLines.push("export type StockadeWallPieceType = 'NE' | 'SE' | 'POST' | 'GATE' | 'CORNER';");
                            tsLines.push('');
                            tsLines.push('export interface StockadeWallStylePiece {');
                            tsLines.push('    x: number;');
                            tsLines.push('    y: number;');
                            tsLines.push('    type: StockadeWallPieceType;');
                            tsLines.push('    flipX?: boolean;');
                            tsLines.push('}');
                            tsLines.push('');
                            tsLines.push('export interface StockadeWallStyle {');
                            tsLines.push('    key: string;');
                            tsLines.push('    name: string;');
                            tsLines.push("    material: 'HARDWOOD' | 'DARK' | 'ARCHAIC' | 'FENCE';");
                            tsLines.push('    baseSizeRef: number;');
                            tsLines.push('    clipRx: number;');
                            tsLines.push('    clipRy: number;');
                            tsLines.push('    /** 指派到这些据点（cityId）：游戏里这些城寨就用这一套 */');
                            tsLines.push('    applyTo: string[];');
                            tsLines.push('    pieces: StockadeWallStylePiece[];');
                            tsLines.push('}');
                            tsLines.push('');
                            tsLines.push('export const STOCKADE_WALL_STYLES: StockadeWallStyle[] = [');
                            for (const st of styles) {
                                tsLines.push('    {');
                                tsLines.push(`        key: ${JSON.stringify(st.key)},`);
                                tsLines.push(`        name: ${JSON.stringify(st.name || st.key)},`);
                                tsLines.push(`        material: ${JSON.stringify(st.material || 'HARDWOOD')},`);
                                tsLines.push(`        baseSizeRef: ${Number(st.baseSizeRef) || 100},`);
                                tsLines.push(`        clipRx: ${Number(st.clipRx) || 0},`);
                                tsLines.push(`        clipRy: ${Number(st.clipRy) || 0},`);
                                tsLines.push(`        applyTo: ${JSON.stringify(Array.isArray(st.applyTo) ? st.applyTo : [])},`);
                                tsLines.push('        pieces: [');
                                for (const p of st.pieces) {
                                    tsLines.push(`            { x: ${Number(p.x)}, y: ${Number(p.y)}, type: '${p.type}'${p.flipX ? ', flipX: true' : ''} },`);
                                }
                                tsLines.push('        ],');
                                tsLines.push('    },');
                            }
                            tsLines.push('];');
                            tsLines.push('');
                            tsLines.push('/** 据点 → 自定义样式（同一个据点被多套样式指派时，以最后保存的那套为准） */');
                            tsLines.push('export const STOCKADE_WALL_STYLE_BY_CITY: Record<string, StockadeWallStyle> = (() => {');
                            tsLines.push('    const m: Record<string, StockadeWallStyle> = {};');
                            tsLines.push('    for (const s of STOCKADE_WALL_STYLES) for (const c of s.applyTo) m[c] = s;');
                            tsLines.push('    return m;');
                            tsLines.push('})();');
                            tsLines.push('');
                            tsLines.push('/** 这个据点有没有被指派自定义围栏（有 → 游戏优先用玩家的设计，不再走六形制哈希） */');
                            tsLines.push('export function pickStockadeWallStyle(cityId: string): StockadeWallStyle | null {');
                            tsLines.push('    return STOCKADE_WALL_STYLE_BY_CITY[cityId] ?? null;');
                            tsLines.push('}');
                            tsLines.push('');
                            const tsPath = path.resolve(__dirname, 'src/data/stockadeWallStyles.ts');
                            serverSafeWriteFileSync(tsPath, tsLines.join('\n'));
                            const assigned = styles.reduce((n: number, s: any) => n + (Array.isArray(s.applyTo) ? s.applyTo.length : 0), 0);
                            console.log(`[StockadeWallEditor] ✅ 保存 ${styles.length} 套样式（指派 ${assigned} 座据点）→ public/data/stockade_wall_styles.json + src/data/stockadeWallStyles.ts`);
                            res.end(JSON.stringify({ ok: true, styles: styles.length, assigned, files: 'stockade_wall_styles.json + stockadeWallStyles.ts' }));
                        } catch (err: any) {
                            console.error('[StockadeWallEditor] ❌ 保存失败:', err.message);
                            res.statusCode = 400;
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // 删除一场战役（战场表 + 剧本两处一起删，含条目上方的史料注释块）
                server.middlewares.use('/api/battlefield-editor/delete', (req, res) => {
                    res.setHeader('Content-Type', 'application/json; charset=utf-8');
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: '仅支持 POST' }));
                        return;
                    }
                    const chunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(chunks, chunk));
                    req.on('end', async () => {
                        try {
                            const d = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
                            const { deleteBattlefieldEvent } = await server.ssrLoadModule('/tools/battlefield-event-save.ts');
                            const out = deleteBattlefieldEvent(__dirname, d);
                            for (const f of out.files) serverSafeWriteFileSync(f.file, f.content);
                            console.log(`[BattlefieldEditor] 删除【${d.title || d.bfId}】 战场 ${out.battlefields} 条 / 剧本 ${out.script} 条`);
                            res.end(JSON.stringify({ ok: true, battlefields: out.battlefields, script: out.script }));
                        } catch (err: any) {
                            console.error('[BattlefieldEditor] 删除失败:', err);
                            res.statusCode = 400;
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // 战术地图编辑器（/scratch/_siege_preview.html）：一张图一份改动 → public/data/map-edits/<键>.json
                //   空改动＝删文件；只按文件名写单个文件，不碰别的图。
                // 读：新写的文件不在 Vite 启动时登记的 public 清单里（且该目录已退出监听），静态路径会回 index.html，所以走接口直读磁盘
                server.middlewares.use('/api/map-edits/get', (req, res) => {
                    res.setHeader('Content-Type', 'application/json; charset=utf-8');
                    const name = new URL(req.url || '', 'http://x').searchParams.get('name') || '';
                    const file = path.resolve(__dirname, 'public/data/map-edits', name + '.json');
                    if (!/^[\w.-]{1,120}$/.test(name) || !fs.existsSync(file)) { res.statusCode = 404; res.end('null'); return; }
                    res.end(fs.readFileSync(file, 'utf-8'));
                });
                server.middlewares.use('/api/map-edits/save', (req, res) => {
                    res.setHeader('Content-Type', 'application/json; charset=utf-8');
                    if (req.method !== 'POST') { res.statusCode = 405; res.end(JSON.stringify({ ok: false, error: '仅支持 POST' })); return; }
                    const chunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(chunks, chunk));
                    req.on('end', () => {
                        try {
                            const { name, edits } = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
                            if (typeof name !== 'string' || !/^[\w.-]{1,120}$/.test(name)) throw new Error('文件名不合法');
                            const file = path.resolve(__dirname, 'public/data/map-edits', name + '.json');
                            if (edits === null) {
                                if (fs.existsSync(file)) fs.unlinkSync(file);
                            } else {
                                if (!edits || edits.v !== 1 || typeof edits.field !== 'object' || typeof edits.elev !== 'object' || !Array.isArray(edits.add) || !Array.isArray(edits.del)) throw new Error('改动格式不对');
                                fs.mkdirSync(path.dirname(file), { recursive: true });
                                serverSafeWriteFileSync(file, JSON.stringify(edits));
                            }
                            res.end(JSON.stringify({ ok: true }));
                        } catch (err: any) {
                            res.statusCode = 400;
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                server.middlewares.use('/api/save-roads', (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }

                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        try {
                            const filePath = path.resolve(__dirname, 'src/data/VectorRoadData.ts');
                            // 🔴 [2026-08-28 主人「路线编辑器总是保存失败」] 必须走带退避重试的安全写。
                            //    实测报错：EPERM「The requested operation cannot be performed on a file
                            //    with a user-mapped section open」—— dev server 刚 transform 过这个 2.5MB
                            //    模块，esbuild 的内存映射还没释放，此刻 writeFileSync 直接抛，
                            //    前端 fetch 拿到 500 就弹「直接保存失败，已复制到剪贴板」。
                            //    映射几十到几百毫秒就放，退避重试一次就过。
                            serverSafeWriteFileSync(filePath, body);
                            // 2026-08-04：道路保存只拦不补——编辑道路时不整页刷新（刷新会丢编辑器状态）
                            markRoadSaveWrite();
                            const bytes = Buffer.byteLength(body, 'utf-8');
                            console.log(`✅ [SaveRoads] Saved ${bytes} bytes to ${filePath}`);
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true, bytes }));
                        } catch (err: any) {
                            console.error(`❌ [SaveRoads] Failed:`, err);
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // 海路编辑器「⚡ 一键连接海路」（/api/rebuild-sea-routes）：按港口分级上限＋先近后远＋保留跨洋商道＋去折返尖刺重算全图海路
                server.middlewares.use('/api/rebuild-sea-routes', (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    const tmpDir = os.tmpdir();
                    const stamp = Date.now();
                    const inpJson = path.join(tmpDir, `agy_sea_inputs_${stamp}.json`);
                    const outTs = path.join(tmpDir, `agy_sea_out_${stamp}.ts`);
                    const repJson = path.join(tmpDir, `agy_sea_rep_${stamp}.json`);
                    const cleanup = () => {
                        for (const p of [inpJson, outTs, repJson]) {
                            try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch { /* ignore */ }
                        }
                    };
                    const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
                    const pyCmd = process.platform === 'win32' ? 'py' : 'python3';
                    execFile(
                        npxCmd,
                        ['tsx', '--import', './tools/sim-preload.mjs', 'tools/export-sea-inputs.mts', inpJson],
                        { cwd: __dirname, shell: process.platform === 'win32', maxBuffer: 32 * 1024 * 1024 },
                        (err1, _stdout1, stderr1) => {
                            if (err1) {
                                cleanup();
                                res.statusCode = 500;
                                res.setHeader('Content-Type', 'application/json');
                                res.end(JSON.stringify({ ok: false, error: `导出港口输入失败: ${stderr1 || err1.message}` }));
                                return;
                            }
                            execFile(
                                pyCmd,
                                ['tools/rebuild-sea-network-near-first-2026-11-17.py', inpJson, outTs, repJson],
                                { cwd: __dirname, maxBuffer: 64 * 1024 * 1024 },
                                (err2, stdout2, stderr2) => {
                                    if (err2) {
                                        cleanup();
                                        res.statusCode = 500;
                                        res.setHeader('Content-Type', 'application/json');
                                        res.end(JSON.stringify({ ok: false, error: `海路重排失败: ${stderr2 || err2.message}` }));
                                        return;
                                    }
                                    try {
                                        const tsText = fs.readFileSync(outTs, 'utf-8');
                                        const idx = tsText.indexOf('export const SEA_ROUTE_DATA');
                                        const braceIdx = idx >= 0 ? tsText.indexOf('{', tsText.indexOf('=', idx)) : -1;
                                        const jsonStr = braceIdx >= 0 ? tsText.slice(braceIdx).trim().replace(/;\s*$/, '') : '';
                                        // 重排脚本输出的是 TS 对象字面量（键名无引号、单引号、尾逗号），不是 JSON；文件是本机脚本刚生成的，可直接求值
                                        const parsed = new Function(`return (${jsonStr});`)();
                                        const report = fs.existsSync(repJson) ? JSON.parse(fs.readFileSync(repJson, 'utf-8')) : null;
                                        cleanup();
                                        console.log(`✅ [RebuildSeaRoutes] Generated ${parsed.features?.length ?? 0} sea routes\n${stdout2}`);
                                        res.setHeader('Content-Type', 'application/json');
                                        res.end(JSON.stringify({ ok: true, features: parsed.features ?? [], report }));
                                    } catch (parseErr: any) {
                                        cleanup();
                                        res.statusCode = 500;
                                        res.setHeader('Content-Type', 'application/json');
                                        res.end(JSON.stringify({ ok: false, error: `解析生成海路失败: ${parseErr.message}` }));
                                    }
                                },
                            );
                        },
                    );
                });

                // 海路编辑器保存（/api/save-sea-routes）：写入 src/data/VectorSeaRouteData.ts
                server.middlewares.use('/api/save-sea-routes', (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        try {
                            const filePath = path.resolve(__dirname, 'src/data/VectorSeaRouteData.ts');
                            serverSafeWriteFileSync(filePath, body);   // 同 save-roads：躲开 dev server 的内存映射锁
                            const bytes = Buffer.byteLength(body, 'utf-8');
                            console.log(`✅ [SaveSeaRoutes] Saved ${bytes} bytes to ${filePath}`);
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true, bytes }));
                        } catch (err: any) {
                            console.error(`❌ [SaveSeaRoutes] Failed:`, err);
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // Also handle save-events API
                server.middlewares.use('/api/save-events', (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }

                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        try {
                            const filePath = path.resolve(__dirname, 'src/data/events.ts');
                            fs.writeFileSync(filePath, body, 'utf-8');
                            const bytes = Buffer.byteLength(body, 'utf-8');
                            console.log(`✅ [SaveEvents] Saved ${bytes} bytes to ${filePath}`);
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true, bytes }));
                        } catch (err: any) {
                            console.error(`❌ [SaveEvents] Failed:`, err);
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // [REMOVED 2026-05-29] /api/save-faction (单条保存) 废弃, 用 /api/batch-import 即可
                // ========================================================
                // [NEW 2026] /api/batch-import
                //   批量导入：粘贴文本 → 自动识别新建/修改 → 写5个文件
                //   每行格式: 势力，XXX，据点：XXX，坐标：XX, XX
                // ========================================================
                server.middlewares.use('/api/batch-import', (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }

                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        try {
                            const data = JSON.parse(body);
                            const results = batchImportFiles(data.entries);
                            const errCount = results.filter((r: any) => !r.ok).length;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: errCount === 0, results }));
                            console.log(`[BatchImport] ${data.entries.length} entries: ${results.length - errCount}/${results.length} OK`);
                        } catch (err: any) {
                            console.error(`❌ [BatchImport] Failed:`, err);
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // ========================================================
                // [NEW 2026-05-29] /api/batch-delete
                //   批量删除: 把指定 factionId 从 4 个注册表全删, cityId 从 cities_v2 删
                //   body: { targets: [{ factionId?: string, cityId?: string }, ...] }
                // ========================================================
                server.middlewares.use('/api/batch-delete', (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        try {
                            const data = JSON.parse(body);
                            const results = batchDeleteFiles(data.targets || []);
                            const errCount = results.filter((r: any) => !r.ok).length;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: errCount === 0, results }));
                            console.log(`[BatchDelete] ${data.targets.length} targets: ${results.length - errCount}/${results.length} OK`);
                        } catch (err: any) {
                            console.error(`❌ [BatchDelete] Failed:`, err);
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // ========================================================
                // [NEW 2026-07-01] /api/repair-missing-sc
                //   势力已有 city (cities_v2.factionId==factionId) 但 SC 里没映射,
                //   一键把这条 SC 补上
                //   body: { factionId: string, cityId: string }
                // ========================================================
                server.middlewares.use('/api/repair-missing-sc', (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        try {
                            const data = JSON.parse(body);
                            const fId = data.factionId;
                            const cId = data.cityId;
                            if (!fId || !cId) {
                                res.statusCode = 400;
                                res.end(JSON.stringify({ ok: false, error: 'factionId and cityId required' }));
                                return;
                            }
                            const scPath = path.resolve(__dirname, 'src/data/StartingCapitals.ts');
                            let scText = fs.readFileSync(scPath, 'utf-8');
                            if (scText.includes(`'${fId}':`)) {
                                res.setHeader('Content-Type', 'application/json');
                                res.end(JSON.stringify({ ok: true, operation: 'skip', reason: 'already present' }));
                                return;
                            }
                            const line = `'${fId}': '${cId}',`;
                            scText = serverInsertIntoStructure(scText, 'STARTING_CAPITALS', line, '    ');
                            markBatchSaveWrite();
                            fs.writeFileSync(scPath, scText, 'utf-8');
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true, operation: 'insert', line }));
                            console.log(`[RepairSC] ${fId} → ${cId} inserted`);
                        } catch (err: any) {
                            console.error(`❌ [RepairSC] Failed:`, err);
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // ========================================================
                // [NEW 2026-06-29] /api/entity-data
                //   读取所有实体数据 (势力/据点/旗号/武将/精锐) 并合并返回
                // ========================================================
                server.middlewares.use('/api/entity-data', (req, res) => {
                    if (req.method !== 'GET') { res.statusCode = 405; res.end('{}'); return; }
                    try {
                        const data = serverReadAllEntityData();
                        res.setHeader('Cache-Control', 'no-store');
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify(data));
                    } catch (err: any) {
                        res.statusCode = 500;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ error: err.message }));
                    }
                });

                // ========================================================
                // [2026-09-11 主人需求] /api/save-city
                //   据点编辑器单城保存：只改传入字段，其余原样保留；改坐标先过 50km 检查
                //   body: { id: 'city_xxx', fields: { name?, type?, region?, buildingStyle?, ... } }
                // ========================================================
                server.middlewares.use('/api/save-city', (req, res) => {
                    if (req.method !== 'POST') { res.statusCode = 405; res.end(JSON.stringify({ ok: false, error: 'Method not allowed' })); return; }
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        try {
                            const data = JSON.parse(Buffer.concat(bodyChunks).toString('utf-8'));
                            markCitySaveWrite();   // 必须在写盘前开窗：Vite 的文件监听在写盘后的下一轮事件循环就会触发整页刷新
                            const result = serverSaveCity(data);
                            res.setHeader('Content-Type', 'application/json');
                            res.statusCode = result.ok ? 200 : 400;
                            res.end(JSON.stringify(result));
                        } catch (err: any) {
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // ========================================================
                // [2026-11-15 主人需求] /api/save-battlefield-pos
                //   道路编辑器拖拽移动战场或据点坐标：只更新对应 bf_* / city_* 的 lat / lng，防整页刷新打断画路
                //   body: { id: 'bf_xxx' | 'city_xxx', lat: number, lng: number }
                // ========================================================
                server.middlewares.use('/api/save-battlefield-pos', (req, res) => {
                    if (req.method !== 'POST') { res.statusCode = 405; res.end(JSON.stringify({ ok: false, error: 'Method not allowed' })); return; }
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        res.setHeader('Content-Type', 'application/json');
                        try {
                            const data = JSON.parse(Buffer.concat(bodyChunks).toString('utf-8')) as { id?: string; lat?: number; lng?: number };
                            const id = String(data?.id ?? '').trim();
                            const lat = Number(data?.lat);
                            const lng = Number(data?.lng);
                            const isBf = /^bf_[a-z0-9_]+$/.test(id);
                            const isCity = /^city_[a-z0-9_]+$/.test(id);
                            if ((!isBf && !isCity) || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
                                res.statusCode = 400;
                                res.end(JSON.stringify({ ok: false, error: '参数无效：需要合法的 bf_ / city_ id 与经纬度' }));
                                return;
                            }
                            const targetPath = path.resolve(__dirname, isBf ? 'src/data/Battlefields.ts' : 'src/data/cities_v2.ts');
                            const raw = fs.readFileSync(targetPath, 'utf-8');
                            const idEsc = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                            const blockRe = new RegExp(`(\\{[^{}]*?\\bid\\s*:\\s*'${idEsc}'[^{}]*?\\})`, 's');
                            const m = blockRe.exec(raw);
                            if (!m) {
                                res.statusCode = 404;
                                res.end(JSON.stringify({ ok: false, error: `未找到据点 ${id}` }));
                                return;
                            }
                            const rLat = Number(lat.toFixed(4));
                            const rLng = Number(lng.toFixed(4));
                            const updatedBlock = m[1]
                                .replace(/(\blat\s*:\s*)-?\d+(?:\.\d+)?/, `$1${rLat}`)
                                .replace(/(\blng\s*:\s*)-?\d+(?:\.\d+)?/, `$1${rLng}`);
                            if (updatedBlock === m[1] && (!/\blat\s*:/.test(m[1]) || !/\blng\s*:/.test(m[1]))) {
                                res.statusCode = 500;
                                res.end(JSON.stringify({ ok: false, error: `据点 ${id} 缺少 lat/lng 字段` }));
                                return;
                            }
                            const nextRaw = raw.slice(0, m.index) + updatedBlock + raw.slice(m.index + m[1].length);
                            markRoadSaveWrite();
                            fs.writeFileSync(targetPath, nextRaw, 'utf-8');
                            res.statusCode = 200;
                            res.end(JSON.stringify({ ok: true, id, lat: rLat, lng: rLng }));
                        } catch (err: any) {
                            res.statusCode = 500;
                            res.end(JSON.stringify({ ok: false, error: err?.message ?? '保存失败' }));
                        }
                    });
                });

                // ========================================================
                // [NEW 2026-06-29] /api/save-general
                //   写 FactionGenerals.ts + GeneralSkills.ts
                // ========================================================
                server.middlewares.use('/api/save-general', (req, res) => {
                    if (req.method !== 'POST') { res.statusCode = 405; res.end('{}'); return; }
                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        try {
                            const data = JSON.parse(body);
                            const results = serverSaveGeneral(data);
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true, results }));
                        } catch (err: any) {
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // ========================================================
                // 🔴 [2026-11-07 主人令] 远征番号系统已删，此处同步移除
                //   原 /api/save-elite（把精锐番号写回各区域 ExpeditionLegions 文件）整段删除：
                //   区域番号文件已不存在，精锐番号只写在各武将条目的 eliteName/eliteTier（FactionGenerals）。
                // ========================================================

                // ========================================================
                // [NEW 2026-06-29] /api/validate-entities
                //   运行所有校验规则并返回问题列表
                // ========================================================
                server.middlewares.use('/api/validate-entities', async (req, res) => {
                    if (req.method !== 'GET') { res.statusCode = 405; res.end('{}'); return; }
                    try {
                        const { getFactionEmblemKey } = await server.ssrLoadModule('/src/data/FactionEmblems.ts');
                        const validation = serverValidateEntities(getFactionEmblemKey);
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ ok: true, ...validation }));
                    } catch (err: any) {
                        res.statusCode = 500;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ ok: false, error: err.message }));
                    }
                });

                // ========================================================
                // /api/check-skill-coverage
                //   当前攻防六槽 + 可分配战略技：每个技能都必须至少有一名武将佩戴
                // ========================================================
                server.middlewares.use('/api/check-skill-coverage', (req, res) => {
                    if (req.method !== 'GET') { res.statusCode = 405; res.end('{}'); return; }
                    try {
                        const report = serverCheckGeneralSkillCoverage();
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ ok: report.unusedTactical.length === 0 && report.unusedStrategic.length === 0, ...report }));
                    } catch (err: any) {
                        res.statusCode = 500;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ ok: false, error: err.message }));
                    }
                });

                // ========================================================
                // /api/skill-editor/* — 武将技编辑器（/skill-editor.html）
                // ========================================================
                server.middlewares.use('/api/skill-editor/list', (req, res) => {
                    if (req.method !== 'GET') { res.statusCode = 405; res.end('{}'); return; }
                    try {
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ ok: true, ...serverSkillEditorList() }));
                    } catch (err: any) {
                        res.statusCode = 500;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ ok: false, error: err.message }));
                    }
                });
                server.middlewares.use('/api/skill-editor/save', (req, res) => {
                    if (req.method !== 'POST') { res.statusCode = 405; res.end('{}'); return; }
                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        try {
                            const result = serverSkillEditorSave(JSON.parse(body));
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true, ...result }));
                        } catch (err: any) {
                            res.statusCode = 400;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });
                // 六槽：严格分步 API（一次只跑一步；①清别人在册 ②钉专属 ③不在册补缺 ④同格削峰 ⑤孤儿分发）
                // Return raw profiles data for six-slot editor
                server.middlewares.use('/api/skill-editor/profiles', (req, res) => {
                    if (req.method !== 'GET') { res.statusCode = 405; res.end('{}'); return; }
                    try {
                        const data = serverReadAllEntityData();
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify(data.profiles));
                    } catch (err: any) {
                        res.statusCode = 500;
                        res.end(JSON.stringify({ ok: false, error: err.message }));
                    }
                });

                // 六槽四步：1清空 2钉在册 3补不全(优先不在册) 4孤儿
                server.middlewares.use('/api/skill-editor/fix-six-slots', (req, res) => {
                    if (req.method !== 'POST') { res.statusCode = 405; res.end('{}'); return; }
                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        try {
                            let step = 0;
                            let parsed: any = null;
                            try {
                                if (body) parsed = JSON.parse(body);
                            } catch { /* ignore */ }
                            if (parsed && (parsed.all || parsed.steps || parsed.step === 'all')) {
                                res.statusCode = 400;
                                res.setHeader('Content-Type', 'application/json');
                                res.end(JSON.stringify({
                                    ok: false,
                                    error: '已改为严格分步：禁止一键全跑。请每次只传 step=1|2|3|4',
                                }));
                                return;
                            }
                            step = Number(parsed?.step);
                            if (![1, 2, 3, 4].includes(step)) {
                                res.statusCode = 400;
                                res.setHeader('Content-Type', 'application/json');
                                res.end(JSON.stringify({
                                    ok: false,
                                    error: '必须指定 step=1|2|3|4（①清空 ②钉在册 ③挂孤儿 ④补不全），禁止默认一键',
                                }));
                                return;
                            }
                            const scripts: Record<number, string> = {
                                1: 'node scratch/six_slot_step1_clear_all.mjs --write',
                                2: 'node scratch/six_slot_step1_pin_owners.mjs --write',
                                3: 'node scratch/six_slot_step4_orphan_place.mjs --write',
                                4: 'node scratch/six_slot_step2_fill_generic.mjs --write',
                            };
                            const cmd = scripts[step];
                            const out = execSync(cmd, {
                                cwd: path.resolve(__dirname),
                                encoding: 'utf-8',
                                timeout: 180000,
                            });
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true, step, log: out.slice(-2000) }));
                        } catch (err: any) {
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                server.middlewares.use('/api/skill-editor/create', (req, res) => {
                    if (req.method !== 'POST') { res.statusCode = 405; res.end('{}'); return; }
                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        try {
                            const result = serverSkillEditorCreate(JSON.parse(body));
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true, ...result }));
                        } catch (err: any) {
                            res.statusCode = 400;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // ========================================================
                // /api/check-proximity
                //   检查坐标与所有已有据点的50km间距
                // ========================================================
                server.middlewares.use('/api/check-proximity', (req, res) => {
                    if (req.method !== 'POST') { res.statusCode = 405; res.end('{}'); return; }
                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        try {
                            const { lat, lng, excludeCityId } = JSON.parse(body);
                            const citiesPath = path.resolve(__dirname, 'src/data/cities_v2.ts');
                            const citiesText = fs.readFileSync(citiesPath, 'utf-8');
                            const issues = serverCheckProximity(citiesText, lat, lng, excludeCityId || '');
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: issues.length === 0, issues }));
                        } catch (err: any) {
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });




                // ========================================================
                // 🔴 [2026-09-15 主人定「把这个分开，一个编辑势力归属，一个专门编辑军团」]
                //   /api/save-faction-legion   body: { factionId, legionName|null }
                //   **单条写入**：只改这一个势力的 legionName，其余条目一个字不碰。
                //   legionName=null → 删掉这条（该势力回落跟随文化区）。
                //   与整表覆盖的 /api/save-faction-compositions 彻底分开 ——
                //   2026-09-15 那次 465 条被洗成 1 条，就是整表覆盖干的。
                // ========================================================
                server.middlewares.use('/api/save-faction-legion', (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    const chunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(chunks, chunk));
                    req.on('end', () => {
                        try {
                            const data = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
                            const factionId = String(data?.factionId ?? '').trim();
                            if (!factionId) throw new Error('缺少势力 id');
                            const legionName: string | null =
                                data?.legionName == null ? null : String(data.legionName).trim();
                            markLegionSaveWrite();
                            const p = path.resolve(__dirname, 'src/data/FactionCompositions.ts');
                            const text = safeReadFileSync(p);
                            const before = (text.match(/legionName:/g) || []).length;
                            const out = serverWriteOneFactionLegion(text, factionId, legionName, data?.legionType);
                            const after = (out.match(/legionName:/g) || []).length;
                            if (Math.abs(after - before) > 1) {
                                throw new Error('条目数异常（' + before + ' → ' + after + '），已保护原文件不动');
                            }
                            safeWriteFileSync(p, out);
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true, entries: after }));
                            console.log('[FactionLegion] ✅ ' + factionId + ' → ' + (legionName ?? '(跟随文化区)'));
                        } catch (err: any) {
                            console.error('❌ [FactionLegion] Failed:', err);
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });
                // ========================================================
                // 🔴 [2026-09-15 主人定「添加一个军团改名」]
                //   /api/rename-legion   body: { oldName, newName }
                //   一个军团名在多个地方各存一份，改名必须**全部同改**，漏一处就裂成两支（另四处见下方 ④–⑦）：
                //     ① src/data/level3CustomLegions.ts / level2Civ62Legions.ts  `name: 'X'`  军团自己那条记录
                //     ② src/data/FactionCompositions.ts                          `legionName: "X"`  势力专属归属
                //     ③ src/types/CultureFormations.ts                           `REGION: 'X'`  文化区默认指针
                //   一级 16 母体是底座（与 delete-legion 同口径），不许改名；
                //   新名若已被别的军团占用一律拒绝 —— 一个军团名只能对应一种编制，
                //   撞名等于把两份不同编制并到一个名下，界面会开始弹「编制不一致」。
                //   每个文件都带**改动条数自检**：算出该改几处，实际改的对不上就整个回退不写。
                // ========================================================
                server.middlewares.use('/api/rename-legion', (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    const chunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(chunks, chunk));
                    req.on('end', () => {
                        try {
                            const data = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
                            const oldName = String(data?.oldName ?? '').trim();
                            const newName = String(data?.newName ?? '').trim();
                            if (!oldName || !newName) throw new Error('缺少军团名');
                            if (oldName === newName) throw new Error('新旧同名，不必改');
                            if (newName.length > 24) throw new Error('军团名过长，最多 24 字');
                            if (/[\'"`\n\r\\]/.test(newName)) throw new Error('军团名不能含引号、反斜杠或换行');
                            if (BASE_16_LEGION_TO_REGION[oldName]) throw new Error('一级 16 母体军团是底座，不可改名');
                            if (BASE_16_LEGION_TO_REGION[newName]) throw new Error('【' + newName + '】是一级 16 母体军团名，不能占用');

                            const p2 = path.resolve(__dirname, 'src/data/level2Civ62Legions.ts');
                            const p3 = path.resolve(__dirname, 'src/data/level3CustomLegions.ts');
                            const pf = path.resolve(__dirname, 'src/data/FactionCompositions.ts');
                            const pc = path.resolve(__dirname, 'src/types/CultureFormations.ts');
                            let t2 = safeReadFileSync(p2);
                            let t3 = safeReadFileSync(p3);
                            let tf = safeReadFileSync(pf);
                            let tc = safeReadFileSync(pc);

                            const selfOld2 = "name: '" + oldName + "'";
                            const selfOld3 = "name: '" + oldName + "'";
                            const in2 = t2.includes(selfOld2);
                            const in3 = t3.includes(selfOld3);
                            if (!in2 && !in3) throw new Error('二级/三级表里都没有【' + oldName + '】');
                            if (in2 && in3) throw new Error('【' + oldName + '】同时存在于二级和三级表，先清掉重复再改名');
                            // 撞名检查：新名不许已被任何一层占用
                            if (t2.includes("name: '" + newName + "'") || t3.includes("name: '" + newName + "'")) {
                                throw new Error('【' + newName + '】已被别的军团占用，一个军团名只能有一种编制');
                            }

                            const countOf = (text: string, needle: string) => text.split(needle).length - 1;
                            const selfFile = in2 ? p2 : p3;
                            let selfText = in2 ? t2 : t3;
                            const selfHits = countOf(selfText, selfOld2);
                            if (selfHits !== 1) throw new Error('军团自身记录命中 ' + selfHits + ' 条，应为 1 条，已中止');
                            selfText = selfText.split(selfOld2).join("name: '" + newName + "'");

                            // 势力专属归属：双引号与单引号两种写法都认
                            const fD = 'legionName: "' + oldName + '"';
                            const fS = "legionName: '" + oldName + "'";
                            const fHits = countOf(tf, fD) + countOf(tf, fS);
                            const fBefore = countOf(tf, 'legionName:');
                            tf = tf.split(fD).join('legionName: "' + newName + '"').split(fS).join("legionName: '" + newName + "'");
                            if (countOf(tf, 'legionName:') !== fBefore) throw new Error('势力表条目数变了，已中止');

                            // 文化区默认指针：只改 "冒号空格引号旧名引号" 这种值位置，别碰键名
                            const cV1 = ": '" + oldName + "'";
                            const cV2 = ': "' + oldName + '"';
                            const cHits = countOf(tc, cV1) + countOf(tc, cV2);
                            tc = tc.split(cV1).join(": '" + newName + "'").split(cV2).join(': "' + newName + '"');

                            // 🔴 [2026-10-26 主人报障「军团改名好像不够完整……只改了显示的名字，不改攻城武器的军团的名字」]
                            //    军团名还被另外四处当「键 / 指针」引用，原先没跟着改 → 改名后攻城退回母体配置、
                            //    武将挂的专属军团、三级军团的父级、细分标签军团全部指向一个已经不存在的名字：
                            //     ④ src/data/SiegeWeaponsByCulture.ts   `'X': {`            攻城武器发放表（按军团名查）
                            //     ⑤ src/data/FactionGenerals.ts         `legionName: 'X'`   武将自己挂的军团
                            //     ⑥ src/data/level3CustomLegions.ts     `parentLegion: 'X'` 三级军团的父级
                            //     ⑦ src/data/GeneralEraSubtags.ts       `: 'X'`             细分标签专属军团
                            const ps = path.resolve(__dirname, 'src/data/SiegeWeaponsByCulture.ts');
                            const pg = path.resolve(__dirname, 'src/data/FactionGenerals.ts');
                            const pt = path.resolve(__dirname, 'src/data/GeneralEraSubtags.ts');
                            let ts = safeReadFileSync(ps);
                            let tg = safeReadFileSync(pg);
                            let tt = safeReadFileSync(pt);
                            const sOld = "'" + oldName + "': {";
                            const sOldD = '"' + oldName + '": {';
                            if (ts.includes("'" + newName + "': {") || ts.includes('"' + newName + '": {')) {
                                throw new Error('攻城武器表里已有【' + newName + '】的配置，先清掉再改名');
                            }
                            const sHits = countOf(ts, sOld) + countOf(ts, sOldD);
                            if (sHits > 1) throw new Error('攻城武器表里【' + oldName + '】命中 ' + sHits + ' 条，应 ≤1，已中止');
                            ts = ts.split(sOld).join("'" + newName + "': {").split(sOldD).join('"' + newName + '": {');

                            const gS = "legionName: '" + oldName + "'";
                            const gD = 'legionName: "' + oldName + '"';
                            const gHits = countOf(tg, gS) + countOf(tg, gD);
                            tg = tg.split(gS).join("legionName: '" + newName + "'").split(gD).join('legionName: "' + newName + '"');

                            // 三级父级：自身若在三级表，就在 selfText 上改（同一个文件，别各改各的互相覆盖）
                            const pS = "parentLegion: '" + oldName + "'";
                            const pD = 'parentLegion: "' + oldName + '"';
                            let pHits = 0;
                            if (in3) {
                                pHits = countOf(selfText, pS) + countOf(selfText, pD);
                                selfText = selfText.split(pS).join("parentLegion: '" + newName + "'").split(pD).join('parentLegion: "' + newName + '"');
                            } else {
                                pHits = countOf(t3, pS) + countOf(t3, pD);
                                t3 = t3.split(pS).join("parentLegion: '" + newName + "'").split(pD).join('parentLegion: "' + newName + '"');
                            }

                            const tHits = countOf(tt, cV1) + countOf(tt, cV2);
                            tt = tt.split(cV1).join(": '" + newName + "'").split(cV2).join(': "' + newName + '"');

                            markLegionSaveWrite();
                            // 🔴 [2026-10-26 实测] 七个文件逐个写，中途某个被占用（EPERM）会只改一半，
                            //    军团当场裂成新旧两个名字 → 改成「全写成功才算数」：任何一个失败，已写的全部回退原文。
                            // 舰队表按军团名存（游戏读它配船），改名要一起换键
                            const pn = path.resolve(__dirname, 'src/data/LegionNavalFleets.generated.ts');
                            const tn = safeReadFileSync(pn);
                            const nOld = JSON.stringify(oldName) + ': {';
                            if (tn.includes(JSON.stringify(newName) + ': {')) throw new Error('舰队表里已有【' + newName + '】，先清掉再改名');
                            const nHits = countOf(tn, nOld);
                            const writes: Array<[string, string]> = [[selfFile, selfText]];
                            if (nHits > 0) writes.push([pn, tn.split(nOld).join(JSON.stringify(newName) + ': {')]);
                            if (fHits > 0) writes.push([pf, tf]);
                            if (cHits > 0) writes.push([pc, tc]);
                            if (sHits > 0) writes.push([ps, ts]);
                            if (gHits > 0) writes.push([pg, tg]);
                            if (pHits > 0 && !in3) writes.push([p3, t3]);
                            if (tHits > 0) writes.push([pt, tt]);
                            const originals = new Map(writes.map(([fp]) => [fp, safeReadFileSync(fp)] as [string, string]));
                            const written: string[] = [];
                            try {
                                for (const [fp, text] of writes) { safeWriteFileSync(fp, text); written.push(fp); }
                            } catch (werr: any) {
                                for (const fp of written.reverse()) {
                                    try { safeWriteFileSync(fp, originals.get(fp)!); } catch (rerr) { console.error('❌ [RenameLegion] 回退失败：' + fp, rerr); }
                                }
                                throw new Error('改名写盘失败，已全部回退、没有改动：' + (werr?.message ?? String(werr)));
                            }
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({
                                ok: true, layer: in2 ? '二级' : '三级',
                                factions: fHits, cultures: cHits,
                                siege: sHits, generals: gHits, parents: pHits, subtags: tHits, fleets: nHits,
                            }));
                            console.log('[RenameLegion] ✏️ 【' + oldName + '】→【' + newName + '】'
                                + '  自身 1 处 · 势力 ' + fHits + ' 处 · 文化区 ' + cHits + ' 处'
                                + ' · 攻城 ' + sHits + ' 处 · 武将 ' + gHits + ' 处 · 三级父级 ' + pHits + ' 处 · 细分标签 ' + tHits + ' 处 · 舰队 ' + nHits + ' 处');
                        } catch (err: any) {
                            console.error('❌ [RenameLegion] Failed:', err);
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });
                // ========================================================
                // 🔴 [2026-09-16 主人定「添加一个功能，新建军团。一律属于三级」]
                //   /api/create-legion
                //   body: { legionName, formationMode, slots, parentLegion, shipId, regions? }
                //   新建的军团**一律进三级表**（一级 16 母体与二级 62 文明是定数，只能改不能增）。
                //   ⚠️ 必须把 parentLegion / shipId 一起写进去：`Level3LegionDef` 里这两个是必填，
                //      少写一个 tsc 就红（原来 serverSaveOrCreateLegion 的兜底新建正是漏了它们）。
                // ========================================================
                server.middlewares.use('/api/create-legion', (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    const chunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(chunks, chunk));
                    req.on('end', () => {
                        try {
                            const data = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
                            const legionName: string = String(data?.legionName ?? '').trim();
                            if (!legionName) throw new Error('缺少军团名');
                            if (!Array.isArray(data?.slots) || data.slots.length !== 3) throw new Error('必须给前/中/后三排');
                            const total = data.slots.reduce((a: number, s: any) => a + Number(s?.count ?? 0), 0);
                            if (total !== 9) throw new Error('三排人数合计必须是 9，收到 ' + total);
                            const parentLegion: string = String(data?.parentLegion ?? '').trim();
                            if (!parentLegion) throw new Error('缺少归属军团 parentLegion');
                            const shipId: string = String(data?.shipId ?? '').trim();
                            if (!shipId) throw new Error('缺少战船 shipId');
                            // 撞名：三层都不许重（一个军团名只能有一种编制）
                            if (BASE_16_LEGION_TO_REGION[legionName]) throw new Error('【' + legionName + '】是一级 16 母体军团名，不能占用');
                            const p2 = path.resolve(__dirname, 'src/data/level2Civ62Legions.ts');
                            if (safeReadFileSync(p2).includes("name: '" + legionName + "'")) {
                                throw new Error('【' + legionName + '】已被二级 62 文明军团占用');
                            }
                            const p3 = path.resolve(__dirname, 'src/data/level3CustomLegions.ts');
                            const text = safeReadFileSync(p3);
                            if (text.includes("name: '" + legionName + "'")) {
                                throw new Error('三级表里已经有【' + legionName + '】了');
                            }
                            // 归属军团必须真实存在（一级 16 或二级 62），否则回落安置会指向空气
                            const parentOk = !!BASE_16_LEGION_TO_REGION[parentLegion]
                                || safeReadFileSync(p2).includes("name: '" + parentLegion + "'");
                            if (!parentOk) throw new Error('归属军团【' + parentLegion + '】不在一级 16 / 二级 62 里');
                            markLegionSaveWrite();
                            const at = text.lastIndexOf('];', text.indexOf('export const LEVEL_3_LEGION_MAP'));
                            if (at < 0) throw new Error('level3CustomLegions.ts 结构异常，无法新建军团');
                            const regions: string[] = Array.isArray(data?.regions) ? data.regions.map((r: any) => String(r)) : [];
                            const commanderUnit: string = String(data?.commanderUnit ?? '').trim();
                            const entry = [
                                '    {',
                                "        name: '" + legionName + "',",
                                "        formationMode: '" + String(data?.formationMode || 'square') + "',",
                                '        slots: [',
                                serverSlotLines(data.slots, '            '),
                                '        ],',
                                '        regions: [' + regions.map((r) => "'" + r + "'").join(', ') + '],',
                                "        parentLegion: '" + parentLegion + "',",
                                "        shipId: '" + shipId + "',",
                                ...(commanderUnit ? ["        commanderUnit: '" + commanderUnit + "',"] : []),
                                '    },',
                            ].join('\n') + '\n';
                            safeWriteFileSync(p3, text.slice(0, at) + entry + text.slice(at));
                            // 攻城配置照抄归属军团（否则「检查军团命名」⑤ 立刻报缺）
                            const siegeAdded = serverSyncLegionSiege('create', legionName, parentLegion);
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true, siegeAdded }));
                            console.log('[CreateLegion] ✅ 三级新建【' + legionName + '】← 归属 ' + parentLegion
                                + (siegeAdded ? ' · 攻城配置已照抄归属军团' : ' · ⚠️ 归属军团没有攻城配置可抄'));
                        } catch (err: any) {
                            console.error('❌ [CreateLegion] Failed:', err);
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });
                // ========================================================
                // 🔴 [2026-09-14 主人报障「这 12 支我都删除了」]
                //   /api/delete-legion   body: { legionName }
                //   删除**军团本身那条记录**。原来的删除只解开了势力和文化区的挂靠，
                //   军团记录还留在表里，于是「删了还在、还报无人套用」。
                //   一级 16 母体（底座）和二级 62（定数）不许删，只删三级。
                // ========================================================
                server.middlewares.use('/api/delete-legion', (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    const chunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(chunks, chunk));
                    req.on('end', () => {
                        try {
                            const data = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
                            const legionName: string = String(data?.legionName ?? '').trim();
                            if (!legionName) throw new Error('缺少军团名');
                            if (BASE_16_LEGION_TO_REGION[legionName]) throw new Error('一级 16 母体军团是底座，不可删除');
                            markLegionSaveWrite();
                            const p2 = path.resolve(__dirname, 'src/data/level2Civ62Legions.ts');
                            if (safeReadFileSync(p2).includes("name: '" + legionName + "'")) {
                                throw new Error('二级 62 文明军团是定数，不可删除');
                            }
                            const p3 = path.resolve(__dirname, 'src/data/level3CustomLegions.ts');
                            const text = safeReadFileSync(p3);
                            const at = text.indexOf("name: '" + legionName + "'");
                            if (at < 0) throw new Error('三级表里没有【' + legionName + '】');
                            const open = text.lastIndexOf('{', at);
                            let depth = 0, end = -1;
                            for (let j = open; j < text.length; j++) {
                                if (text[j] === '{') depth++;
                                else if (text[j] === '}') { depth--; if (depth === 0) { end = j; break; } }
                            }
                            if (end < 0) throw new Error('三级表结构异常，条目边界解析失败');
                            let tail = end + 1;
                            if (text[tail] === ',') tail++;
                            while (text[tail] === '\n' || text[tail] === '\r') tail++;
                            let headStart = open;
                            while (headStart > 0 && (text[headStart - 1] === ' ' || text[headStart - 1] === '\t')) headStart--;
                            safeWriteFileSync(p3, text.slice(0, headStart) + text.slice(tail));
                            const siegeRemoved = serverSyncLegionSiege('delete', legionName);
                            const pn = path.resolve(__dirname, 'src/data/LegionNavalFleets.generated.ts');
                            const tn = safeReadFileSync(pn);
                            const kept = tn.split('\n').filter((l) => !l.trimStart().startsWith(JSON.stringify(legionName) + ': {')).join('\n');
                            if (kept !== tn) safeWriteFileSync(pn, kept);
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true, siegeRemoved }));
                            console.log('[DeleteLegion] 🗑 【' + legionName + '】已从三级表删除' + (siegeRemoved ? ' · 攻城配置一并删除' : ''));
                        } catch (err: any) {
                            console.error('❌ [DeleteLegion] Failed:', err);
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });
                // ========================================================
                // 🔴 [2026-09-14 主人定「这个功能只有一个，就是保存编辑好的军团」]
                //   /api/save-legion-composition
                //   body: { legionName, formationMode, slots }
                //   干且只干一件事：把这支军团的编制写进**它自己那条记录**
                //   （一级 16 母体 / 二级 62 文明 / 三级自建，按名自动判层；
                //    名字是新的就在三级表里新建一条）。
                //   不碰文化区指针、不碰势力表、没有「全体同步」——
                //   编制只有一份，用它的势力自然跟着变，没有第二份要同步。
                // ========================================================
                server.middlewares.use('/api/save-legion-composition', (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    const chunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(chunks, chunk));
                    req.on('end', () => {
                        try {
                            const data = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
                            const legionName: string = String(data?.legionName ?? '').trim();
                            if (!legionName) throw new Error('缺少军团名');
                            if (!Array.isArray(data?.slots) || data.slots.length === 0) throw new Error('缺少三排兵种');
                            markLegionSaveWrite();
                            const file = serverSaveOrCreateLegion(legionName, data.slots, data.formationMode, data.commanderUnit);
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true, file: path.basename(file) }));
                            console.log('[SaveLegion] ✅ 【' + legionName + '】→ ' + path.basename(file));
                        } catch (err: any) {
                            console.error('❌ [SaveLegion] Failed:', err);
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });
                // ========================================================
                //   /api/save-legion-ship   body: { legionName, shipId }
                //   只改这一支军团的战船 shipId（二级 62 / 三级表；一级母体另走 BASE_16_TIERS_MAP）。
                // ========================================================
                server.middlewares.use('/api/save-legion-ship', (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    const chunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(chunks, chunk));
                    req.on('end', () => {
                        try {
                            const data = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
                            const legionName: string = String(data?.legionName ?? '').trim();
                            const shipId: string = String(data?.shipId ?? '').trim();
                            if (!legionName) throw new Error('缺少军团名');
                            if (!shipId) throw new Error('缺少战船 shipId');
                            markLegionSaveWrite();
                            let written = false;
                            // 一级母体：shipId 在 CultureFormations.ts 的 BASE_16_TIERS_MAP
                            const base16Region = BASE_16_LEGION_TO_REGION[legionName];
                            if (base16Region) {
                                const p = path.resolve(__dirname, 'src/types/CultureFormations.ts');
                                const out = serverReplaceBase16Ship(safeReadFileSync(p), base16Region, shipId);
                                if (out) { safeWriteFileSync(p, out); written = true; }
                            }
                            if (!written) {
                                for (const rel of ['src/data/level2Civ62Legions.ts', 'src/data/level3CustomLegions.ts']) {
                                    const p = path.resolve(__dirname, rel);
                                    const out = serverReplaceLegionShip(safeReadFileSync(p), legionName, shipId);
                                    if (out) { safeWriteFileSync(p, out); written = true; break; }
                                }
                            }
                            if (!written) throw new Error('军团【' + legionName + '】不在一级16 / 二级62 / 三级表里，无法保存战船');
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true }));
                            console.log('[SaveLegionShip] ✅ 【' + legionName + '】shipId → ' + shipId);
                        } catch (err: any) {
                            console.error('❌ [SaveLegionShip] Failed:', err);
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });
                // ========================================================
                // /api/naval-fleets/save — 舰队管理编辑器保存（写入 LegionNavalFleets.generated.ts）
                // ========================================================
                server.middlewares.use('/api/naval-fleets/save', (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    const chunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(chunks, chunk));
                    req.on('end', () => {
                        try {
                            const data = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
                            const rosters = data?.rosters as Record<string, {
                                flagShipKey: string; frontShipKey: string; mainShipKey: string; backShipKey: string; navalTier: string;
                            }> | undefined;
                            if (!rosters || typeof rosters !== 'object' || Object.keys(rosters).length === 0) {
                                throw new Error('缺少 rosters 数据');
                            }
                            const lines: string[] = [
                                '/**',
                                ' * 266 支军团 10 艘船模混编组合（自动生成，2026-11-16）',
                                ' * 依据：GG 收集的 266 支军团海军历史资料 + NavalShipTiers.ts 现有船模库',
                                ' * 结构：每支军团 10 艘船 = 旗舰(1) + 前排(3) + 中排(3) + 后排(3)',
                                ' */',
                                'export interface LegionNavalFleetRoster {',
                                '    readonly flagShipKey: string;',
                                '    readonly frontShipKey: string;',
                                '    readonly mainShipKey: string;',
                                '    readonly backShipKey: string;',
                                '    readonly navalTier: string;',
                                '}',
                                '',
                                'export const LEGION_NAVAL_FLEET_ROSTERS: Readonly<Record<string, LegionNavalFleetRoster>> = {',
                            ];
                            for (const [name, r] of Object.entries(rosters)) {
                                const safe = (s: string) => String(s || '').replace(/'/g, "\\'");
                                lines.push(
                                    `    ${JSON.stringify(name)}: { flagShipKey: '${safe(r.flagShipKey)}', frontShipKey: '${safe(r.frontShipKey)}', mainShipKey: '${safe(r.mainShipKey)}', backShipKey: '${safe(r.backShipKey)}', navalTier: ${JSON.stringify(String(r.navalTier || '近海与内河水师'))} },`,
                                );
                            }
                            lines.push('};', '');
                            lines.push('export function getLegionNavalFleetRoster(legionName?: string | null): LegionNavalFleetRoster | null {');
                            lines.push('    if (!legionName) return null;');
                            lines.push('    return LEGION_NAVAL_FLEET_ROSTERS[legionName] ?? null;');
                            lines.push('}');
                            const p = path.resolve(__dirname, 'src/data/LegionNavalFleets.generated.ts');
                            safeWriteFileSync(p, lines.join('\n') + '\n');
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true, count: Object.keys(rosters).length }));
                            console.log(`[NavalFleetsSave] ✅ 已保存 ${Object.keys(rosters).length} 支军团舰队编制`);
                        } catch (err: any) {
                            console.error('❌ [NavalFleetsSave] Failed:', err);
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });
                // ========================================================
                // [NEW 2026-06-01] /api/save-culture-formations
                //   保存某个文化的兵种阵型配置
                //   body: { culture: string, slots: any[] }
                // ========================================================
                server.middlewares.use('/api/save-culture-formations', (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        try {
                            const data = JSON.parse(body);
                            markLegionSaveWrite();
                            // 🔴 [2026-09-14] 文化表已删：编制写进该军团自己的表（一级16 / 二级62 / 三级），
                            //    文化区这边只更新「默认挂哪支军团」这个指针。
                            //    同名军团天然只有一份编制，不必再逐个 alsoCultures 覆盖编制。
                            const legionName: string = data.legionName;
                            if (!legionName) throw new Error('缺少 legionName，无法定位要保存的军团');
                            const filePath = path.resolve(__dirname, 'src/types/CultureFormations.ts');
                            // 🔴 [2026-09-14] CultureFormations.ts **只读一次、只写一次**。
                            //    原来一级母体军团会先写一次编制、紧接着再写一次指针，
                            //    两次写之间 Vite 正回读这个文件做 HMR，Windows 直接抛
                            //    「UNKNOWN: unknown error, open ...」——主人报的就是这个。
                            const saved = serverSaveLegionComposition(
                                legionName, data.slots, data.formationMode, safeReadFileSync(filePath),
                            );
                            const writtenFile = saved.file;
                            let text = saved.cultureFormationsText ?? safeReadFileSync(filePath);
                            text = serverReplaceCultureLegionName(text, data.culture, legionName);
                            // [2026-09-07 主人定]「重名就覆盖」：同名的其他文化区一并刷成同一份编制。
                            //   一个军团名只能有一种编制，否则每存一次就多留一份「同名不同编」，
                            //   界面弹「编制不一致」，军团越改越多。
                            for (const other of (data.alsoCultures || []) as string[]) {
                                text = serverReplaceCultureLegionName(text, other, legionName);
                            }
                            safeWriteFileSync(filePath, text);
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true }));
                            console.log('[SaveCulture] ✅ 【' + legionName + '】编制已写入 ' + path.basename(writtenFile));
                        } catch (err: any) {
                            console.error(`❌ [SaveCulture] Failed:`, err);
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // ========================================================
                // [NEW 2026-08-16] 势力军团方阵配置 FactionCompositions.ts
                // ========================================================
                const factionCompositionsPath = path.resolve(__dirname, 'src/data/FactionCompositions.ts');

                server.middlewares.use('/api/save-faction-compositions', (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        try {
                            const data = JSON.parse(body || '{}');
                            const prevText = fs.existsSync(factionCompositionsPath)
                                ? fs.readFileSync(factionCompositionsPath, 'utf-8') : '';
                            const formatted = serverPatchFactionCompositions(prevText, data.compositions || {});
                            markLegionSaveWrite();
                            serverSafeWriteFileSync(factionCompositionsPath, formatted);
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true }));
                            console.log(`[SaveFactionCompositions] ✅ 势力军团配置已写入 FactionCompositions.ts`);
                        } catch (err: any) {
                            console.error(`❌ [SaveFactionCompositions] Failed:`, err);
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // ========================================================
                // 军团「建筑文化」保存 /api/save-legion-building-style
                //   body: { legionName, layer: '二级' | '三级', buildingStyle }
                //   建筑文化是军团自己的属性（不是编制）：写进它那条记录即可，
                //   所有使用该军团的势力/文化区自动跟着变，不需要三处同步。
                //   二级 → src/data/level2Civ62Legions.ts；三级 → src/data/level3CustomLegions.ts
                //   一级 16 母体的风格由母体决定、四级剧本军团无此字段 —— 一律拒绝并说明原因。
                //   自检：军团名必须**恰好出现一次**，其后能取到 buildingStyle，且花括号平衡，否则整个不写。
                // ========================================================
                server.middlewares.use('/api/save-legion-building-style', (req, res) => {
                    res.setHeader('Content-Type', 'application/json; charset=utf-8');
                    if (req.method !== 'POST') { res.statusCode = 405; res.end(JSON.stringify({ ok: false, error: '仅支持 POST' })); return; }
                    const chunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(chunks, chunk));
                    req.on('end', () => {
                        try {
                            const { legionName, layer, buildingStyle } = JSON.parse(Buffer.concat(chunks).toString('utf-8') || '{}');
                            const name = String(legionName ?? '').trim();
                            const style = String(buildingStyle ?? '').trim();
                            if (!name || !style) {
                                res.statusCode = 400;
                                res.end(JSON.stringify({ ok: false, error: '缺少 legionName 或 buildingStyle' }));
                                return;
                            }
                            if (!/^[A-Z0-9_]{2,32}$/.test(style)) {
                                res.statusCode = 400;
                                res.end(JSON.stringify({ ok: false, error: `建筑文化 id 非法：${style}` }));
                                return;
                            }
                            const file = layer === '三级'
                                ? path.resolve(__dirname, 'src/data/level3CustomLegions.ts')
                                : layer === '二级'
                                    ? path.resolve(__dirname, 'src/data/level2Civ62Legions.ts')
                                    : '';
                            if (!file) {
                                res.statusCode = 400;
                                res.end(JSON.stringify({ ok: false, error: `${layer} 军团没有建筑文化字段（一级 16 母体由母体决定、四级剧本军团无此字段）` }));
                                return;
                            }
                            if (!fs.existsSync(file)) {
                                res.statusCode = 500;
                                res.end(JSON.stringify({ ok: false, error: '找不到军团表文件' }));
                                return;
                            }
                            const text = fs.readFileSync(file, 'utf-8');
                            const escName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                            const nameRe = new RegExp(`name:\\s*['"]${escName}['"]`, 'g');
                            const hits = text.match(nameRe) ?? [];
                            if (hits.length === 0) {
                                res.statusCode = 404;
                                res.end(JSON.stringify({ ok: false, error: `${layer}军团表里找不到【${name}】` }));
                                return;
                            }
                            if (hits.length > 1) {
                                res.statusCode = 409;
                                res.end(JSON.stringify({ ok: false, error: `${layer}军团表里【${name}】有 ${hits.length} 条同名记录，拒绝改（先消重）` }));
                                return;
                            }
                            const at = text.search(nameRe);
                            const rest = text.slice(at);
                            const styleRe = /buildingStyle:\s*'([A-Z0-9_]+)'/;
                            const sm = styleRe.exec(rest);
                            if (!sm) {
                                res.statusCode = 404;
                                res.end(JSON.stringify({ ok: false, error: `【${name}】这条记录没有 buildingStyle 字段` }));
                                return;
                            }
                            const oldStyle = sm[1];
                            if (oldStyle === style) {
                                res.end(JSON.stringify({ ok: true, unchanged: true, oldStyle, buildingStyle: style }));
                                return;
                            }
                            const cut = at + sm.index;
                            const next = text.slice(0, cut) + `buildingStyle: '${style}'` + text.slice(cut + sm[0].length);
                            const bal = (s: string): number => (s.match(/\{/g)?.length ?? 0) - (s.match(/\}/g)?.length ?? 0);
                            if (bal(next) !== bal(text)) throw new Error('替换后花括号不平衡，已放弃写入');
                            markLegionSaveWrite();
                            serverSafeWriteFileSync(file, next);
                            console.log(`[SaveLegionStyle] ✅ ${layer}【${name}】建筑文化 ${oldStyle} → ${style}`);
                            res.end(JSON.stringify({ ok: true, file: path.basename(file), oldStyle, buildingStyle: style }));
                        } catch (err: any) {
                            console.error('❌ [SaveLegionStyle] Failed:', err);
                            res.statusCode = 500;
                            res.end(JSON.stringify({ ok: false, error: err?.message ?? String(err) }));
                        }
                    });
                });

                // ========================================================
                // 兵种改名 /api/rename-unit
                // ========================================================
                const mainTsPath = path.resolve(__dirname, 'src/legion-editor/main.ts');
                const warTypesPath = path.resolve(__dirname, 'src/data/WarTypes.ts');
                const navalShipTiersPath = path.resolve(__dirname, 'src/types/NavalShipTiers.ts');

                // 🔴 [2026-10-15] 兵种改名后重生成 public/de-techtree/legion-names.json，
                // 保证 de-wiki.html 科技树与 legion-editor.html 兵种鉴赏永远同步。
                // 单一事实来源 = src/legion-editor/main.ts 的 DE_UNITS_CATALOG；
                // 映射生成逻辑只有一份在 tools/de-techtree-legion-names.py，这里只负责调用（不改逻辑）。
                const regenerateLegionNames = (): void => {
                    const scriptRel = 'tools/de-techtree-legion-names.py';
                    if (!fs.existsSync(path.resolve(__dirname, scriptRel))) return;
                    for (const py of ['python', 'python3']) {
                        try {
                            execSync(`${py} ${scriptRel}`, { cwd: __dirname, encoding: 'utf8', stdio: 'pipe' });
                            console.log('[RenameUnit] ♻️ legion-names.json 已重新生成');
                            return;
                        } catch { /* 换下一个解释器 */ }
                    }
                    console.warn('[RenameUnit] ⚠️ legion-names.json 重新生成失败（科技树可能仍显示旧名）');
                };

                server.middlewares.use('/api/save-unit-stats', (req, res) => {
                    res.setHeader('Content-Type', 'application/json; charset=utf-8');
                    if (req.method !== 'POST') { res.statusCode = 405; res.end(JSON.stringify({ ok: false, error: '仅支持POST' })); return; }
                    const chunks: Buffer[] = [];
                    req.on('data', chunk => collectBodyChunk(chunks, chunk));
                    req.on('end', () => {
                        try {
                            const { unitId, values, expected } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
                            const file = path.resolve(__dirname, 'src/data/WarTypes.ts');
                            const current = fs.readFileSync(file, 'utf8');
                            const updated = replaceUnitStats(current, unitId, values, expected);
                            if (updated !== current) serverSafeWriteFileSync(file, updated);
                            res.end(JSON.stringify({ ok: true, values }));
                        } catch (error: any) {
                            res.statusCode = 400;
                            res.end(JSON.stringify({ ok: false, error: error.message }));
                        }
                    });
                });

                server.middlewares.use('/api/rename-unit', (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        try {
                            const { unitId, newName } = JSON.parse(body || '{}');
                            if (!unitId || !newName || typeof newName !== 'string' || !newName.trim()) {
                                res.statusCode = 400;
                                res.setHeader('Content-Type', 'application/json');
                                res.end(JSON.stringify({ ok: false, error: '缺少 unitId 或 newName' }));
                                return;
                            }
                            const trimmedName = newName.trim();

                            // ── 事务式改名 [2026-10-16] ──────────────────────────────
                            // 以前是「边算边写」：WarTypes.ts 被占用（EPERM）时 main.ts 已经改完，
                            // 结果图鉴改名了、覆盖表没写 → 两边不一致。现在先把所有目标文件算好，
                            // 再统一写盘；任一文件失败就把已写的全部还原，绝不留下改一半的状态。
                            const queue: Array<{ file: string; next: string; orig: string }> = [];
                            const plan = (file: string, next: string): void => {
                                if (!fs.existsSync(file)) return;
                                const orig = fs.readFileSync(file, 'utf-8');
                                if (orig !== next) queue.push({ file, next, orig });
                            };

                            // 1. custom-names.json（显示层最关键，放最前）
                            const customNamesPath = path.resolve(__dirname, 'public/de-techtree/custom-names.json');
                            let customNames: Record<string, string> = {};
                            if (fs.existsSync(customNamesPath)) {
                                try { customNames = JSON.parse(fs.readFileSync(customNamesPath, 'utf-8')); } catch {}
                            }
                            customNames[unitId] = trimmedName;
                            const normKey = unitId.toLowerCase().replace(/[^a-z0-9]/g, '');
                            customNames[normKey] = trimmedName;
                            if (unitId.endsWith('_elite')) {
                                customNames['elite' + unitId.slice(0, -6).replace(/[^a-z0-9]/g, '')] = trimmedName;
                            }
                            const ALIASES: Record<string, string> = {
                                'camel_heavy': 'heavycamelrider',
                                'tiger_rider': 'tigercavalry',
                                'cav_archer': 'cavalryarcher',
                                'cav_archer_heavy': 'heavycavalryarcher',
                                'arbalest': 'arbalester',
                                'hei_kuang': 'heiguangcavalry',
                                'hei_kuang_heavy': 'heavyheiguangcavalry',
                                'gastraphetes': 'gastraphetoros',
                                'pattiyoda_longbowman': 'pattiyodhalongbowman',
                                'elite_pattiyoda_longbowman': 'elitepattiyodhalongbowman',
                                'mounted_crossbowman_heavy': 'heavymountedcrossbowman',
                                'demo_ship': 'demolitionship',
                                'heavy_demo_ship': 'heavydemolitionship',
                                'demo_raft': 'demolitionraft'
                            };
                            if (ALIASES[unitId]) {
                                customNames[ALIASES[unitId]] = trimmedName;
                            }
                            plan(customNamesPath, JSON.stringify(customNames, null, 2));

                            // 2. main.ts（兵种鉴赏的唯一事实来源）
                            if (fs.existsSync(mainTsPath)) {
                                const mainText = fs.readFileSync(mainTsPath, 'utf-8');
                                const reMain = new RegExp(`({\\s*id:\\s*['"]${unitId}['"],\\s*name:\\s*['"])([^'"]+)(['"])`);
                                if (reMain.test(mainText)) plan(mainTsPath, mainText.replace(reMain, `$1${trimmedName}$3`));
                            }
                            // 3. WarTypes.ts
                            //    ⚠️ 键必须整体匹配：早期写法 archer 会连带命中 fire_archer（2026-10-16 实测踩坑）
                            if (fs.existsSync(warTypesPath)) {
                                const warText = fs.readFileSync(warTypesPath, 'utf-8');
                                const reWar = new RegExp(`(^|[\\s{,])('?"?${unitId}'?"?\\s*:\\s*{\\s*name:\\s*['"])([^'"]+)(['"])`, 'm');
                                if (reWar.test(warText)) plan(warTypesPath, warText.replace(reWar, `$1$2${trimmedName}$4`));
                            }
                            // 4. NavalShipTiers.ts (若有对应战船)
                            if (fs.existsSync(navalShipTiersPath)) {
                                const navalText = fs.readFileSync(navalShipTiersPath, 'utf-8');
                                const reNaval = new RegExp(`(^|[\\s{,])('?"?${unitId.toUpperCase()}'?"?\\s*:\\s*['"])([^'"]+)(['"])`, 'm');
                                if (reNaval.test(navalText)) plan(navalShipTiersPath, navalText.replace(reNaval, `$1$2${trimmedName}$4`));
                            }

                            const written: Array<{ file: string; orig: string }> = [];
                            try {
                                for (const w of queue) {
                                    markLegionSaveWrite();
                                    serverSafeWriteFileSync(w.file, w.next);
                                    written.push({ file: w.file, orig: w.orig });
                                }
                            } catch (writeErr: any) {
                                for (const d of written.reverse()) {
                                    try { serverSafeWriteFileSync(d.file, d.orig); } catch { /* 回滚尽力而为 */ }
                                }
                                throw new Error(`写入失败，已回滚 ${written.length} 个文件：${writeErr?.message ?? writeErr}`);
                            }

                            // 5. ⛔ 不再改写 public/de-techtree/trees/*.json
                            //    [2026-10-16] 改名只需要 legion-names.json（de-wiki 渲染器按 byNorm/byId 取名）。
                            //    旧实现会把 62 个科技树 JSON 全部重新序列化 → 单次改名 21 万行 diff，且 name_zh 已不再参与取名。
                            //    科技树现在保持"DE 原始数据"不变，名称同步全部由 legion-names.json + custom-names.json 承担。

                            // 6. 重新生成 legion-names.json（科技树快照），保证改名永久同步
                            regenerateLegionNames();

                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true, unitId, newName: trimmedName }));
                            console.log(`[RenameUnit] ✅ 兵种 ${unitId} 改名为 "${trimmedName}"`);
                        } catch (err: any) {
                            console.error(`❌ [RenameUnit] Failed:`, err);
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // ========================================================
                // 兵种分类与时代更新 /api/update-unit-meta
                // ========================================================
                server.middlewares.use('/api/update-unit-meta', (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        try {
                            const { unitId, category, subcategory, age } = JSON.parse(body || '{}');
                            if (!unitId || typeof unitId !== 'string') {
                                res.statusCode = 400;
                                res.setHeader('Content-Type', 'application/json');
                                res.end(JSON.stringify({ ok: false, error: '缺少 unitId' }));
                                return;
                            }
                            if (fs.existsSync(mainTsPath)) {
                                let mainText = fs.readFileSync(mainTsPath, 'utf-8');
                                
                                // 1. 更新 DE_UNITS_CATALOG 中的 category 和 age
                                const reEntry = new RegExp(`({\\s*id:\\s*['"]${unitId}['"][^}]+})`);
                                const match = mainText.match(reEntry);
                                if (match) {
                                    let entryStr = match[1];
                                    if (category && typeof category === 'string') {
                                        entryStr = entryStr.replace(/category:\s*['"][^'"]+['"]/, `category: '${category.trim()}'`);
                                    }
                                    if (age && typeof age === 'string') {
                                        entryStr = entryStr.replace(/age:\s*['"][^'"]+['"]/, `age: '${age.trim()}'`);
                                    }
                                    mainText = mainText.replace(reEntry, entryStr);
                                }

                                // 2. 更新 UNIT_SUBCATEGORY
                                if (subcategory && typeof subcategory === 'string') {
                                    const trimmedSub = subcategory.trim();
                                    const reSub = new RegExp(`(\\b${unitId}:\\s*['"])([^'"]+)(['"])`);
                                    if (reSub.test(mainText)) {
                                        mainText = mainText.replace(reSub, `$1${trimmedSub}$3`);
                                    } else {
                                        const reSubMap = /(export const UNIT_SUBCATEGORY: Record<string, SubCategory> = \{)/;
                                        if (reSubMap.test(mainText)) {
                                            mainText = mainText.replace(reSubMap, `$1\n    ${unitId}: '${trimmedSub}',`);
                                        }
                                    }
                                }

                                markLegionSaveWrite();
                                serverSafeWriteFileSync(mainTsPath, mainText);
                            }

                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true, unitId, category, subcategory, age }));
                            console.log(`[UpdateUnitMeta] ✅ 兵种 ${unitId} 分类更新：category=${category}, subcategory=${subcategory}, age=${age}`);
                        } catch (err: any) {
                            console.error(`❌ [UpdateUnitMeta] Failed:`, err);
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // ========================================================
                // [NEW 2026-06-13] 立绘显示调校 portrait_adjust.ts
                // ========================================================
                const portraitAdjustPath = path.resolve(__dirname, 'src/data/portrait_adjust.ts');

                server.middlewares.use('/api/portrait-adjust', (req, res) => {
                    if (req.method !== 'GET') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    try {
                        // [2026-08-03 乐观锁] 先取 mtime 再读内容：万一两步之间有人写入，
                        // 客户端拿到的是「新内容+旧版本号」，保存时版本必然对不上 → 409 重试，安全方向。
                        const stat = fs.statSync(portraitAdjustPath);
                        const text = fs.readFileSync(portraitAdjustPath, 'utf-8');
                        const data = serverParsePortraitAdjustExport(text);
                        res.setHeader('Content-Type', 'application/json');
                        res.setHeader('X-Adjust-Mtime', String(stat.mtimeMs));
                        res.end(JSON.stringify(data));
                    } catch (err: any) {
                        res.statusCode = 500;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ ok: false, error: err.message }));
                    }
                });

                server.middlewares.use('/api/portrait-catalog', (req, res) => {
                    if (req.method !== 'GET') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    try {
                        const catalog = serverBuildPortraitCatalog(path.resolve(__dirname, 'public/assets'));
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify(catalog));
                    } catch (err: any) {
                        res.statusCode = 500;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ ok: false, error: err.message }));
                    }
                });

                server.middlewares.use('/api/portrait-thumb', (req, res) => {
                    if (req.method !== 'GET') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    // [2026-08-30 卡顿修复] 网格用原图(1.1MB)当缩略图 → 一个文件夹 75 张 = 82MB 全量解码。
                    // 这里按需生成 765px 原宽 WebP（约 70KB，缩 16 倍），磁盘缓存，原图更新后自动失效。
                    const parsedUrl = new URL(req.url ?? '', 'http://x');
                    const q = parsedUrl.searchParams.get('path') ?? '';
                    const hasContentTag = Boolean(parsedUrl.searchParams.get('v'));
                    if (!/^\/assets\/[^/]+\/[^/]+\.webp$/i.test(q)) {
                        res.statusCode = 400;
                        res.end(JSON.stringify({ ok: false, error: '非法图片路径' }));
                        return;
                    }
                    const abs = path.resolve(__dirname, 'public', q.replace(/^\//, ''));
                    if (!abs.startsWith(path.resolve(__dirname, 'public', 'assets')) || !fs.existsSync(abs)) {
                        res.statusCode = 404;
                        res.end(JSON.stringify({ ok: false, error: '文件不存在' }));
                        return;
                    }
                    // 🔴 [2026-11-07 主人报「立绘名字和文件夹中不同步」]
                    //   旧实现按 **文件 mtime** 判缓存新旧（cache.mtime >= png.mtime）。可是「换图」的两条主路径
                    //   都会保留被换上来那张图原本的老时间戳：绑定（serverBindGeneralPortrait 用 renameSync 认领
                    //   闲置图）、外部整文件覆盖/搬图（mtime 一起带过来）。于是新图 mtime 比缓存还老 →
                    //   缓存永远判「没过期」→ 网格里同名文件一直显示旧画面（实测：阿齐兹换图后缩略图仍是上一张）。
                    //   改为把「路径 + 文件大小 + mtime」一起算进缓存键：这三样任一变就换新键、重新生成，
                    //   同名换图一定跟得上；同样内容重复请求仍命中缓存。
                    const st = fs.statSync(abs);
                    const cacheDir = path.resolve(__dirname, '.cache', 'portrait-thumbs');
                    if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });
                    const cacheFile = path.join(
                        cacheDir,
                        crypto.createHash('md5').update(`${q}|${st.size}|${Math.round(st.mtimeMs)}`).digest('hex') + '.webp',
                    );
                    if (fs.existsSync(cacheFile)) {
                        res.setHeader('Content-Type', 'image/webp');
                        // 🔴 [2026-11-07] 网格 URL 只带 path，内容换了 URL 不变：若还发 max-age=3600，
                        //   浏览器会自己再缓存一小时，于是「服务端已经是新图、页面上还是旧脸」——
                        //   同一张卡上名字与画面对不上。开发工具一律 no-store，永远现取。
                        res.setHeader('Cache-Control', hasContentTag ? 'private, max-age=3600' : 'no-store');
                        fs.createReadStream(cacheFile).pipe(res);
                        return;
                    }
                    // 读进内存再交给 sharp。按路径打开会在 Windows 上一直占着源文件，绑定无法改名。
                    const input = fs.readFileSync(abs);
                    sharp(input)
                        .resize({ width: 765, withoutEnlargement: true })
                        .webp({ quality: 80 })
                        .toFile(cacheFile + '.tmp')
                        .then(() => {
                            fs.renameSync(cacheFile + '.tmp', cacheFile);
                            res.setHeader('Content-Type', 'image/webp');
                            res.setHeader('Cache-Control', hasContentTag ? 'private, max-age=3600' : 'no-store');
                            fs.createReadStream(cacheFile).pipe(res);
                        })
                        .catch((err: any) => {
                            // 生成失败（如被杀软占用）→ 回退原图，绝不 500 让网格白屏
                            console.warn(`⚠ [PortraitThumb] ${q} 生成失败，回退原图: ${err.message}`);
                            res.setHeader('Content-Type', 'image/webp');
                            res.end(fs.readFileSync(abs));
                        });
                });

                server.middlewares.use('/api/save-portrait-adjust', (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        // [2026-08-03] 保存计时：主人反馈"保存后要等会"，实测正常仅 ~9ms；
                        // 若控制台看到这里的毫秒数飙高（如杀毒/git 占用触发 SafeWrite 重试），即为卡顿元凶。
                        const saveT0 = Date.now();
                        try {
                            // [2026-08-03 乐观锁] 客户端把 GET 时拿到的 X-Adjust-Mtime 原样带回；
                            // 与当前文件 mtime 不符 = 读盘到写盘之间有别人（另一个标签页/F2）写过，
                            // 直接整份写会把对方的键顶掉 → 409 让客户端重拉重合并。
                            // 本回调内从校验到写盘全程同步无 await，同一事件循环 tick 内原子，不会误放行。
                            // 不带此头的旧客户端照旧放行（向后兼容）。
                            const baseMtime = req.headers['x-adjust-base-mtime'];
                            if (typeof baseMtime === 'string' && baseMtime !== '' && fs.existsSync(portraitAdjustPath)) {
                                const curMtime = String(fs.statSync(portraitAdjustPath).mtimeMs);
                                if (curMtime !== baseMtime) {
                                    res.statusCode = 409;
                                    res.setHeader('Content-Type', 'application/json');
                                    res.end(JSON.stringify({ ok: false, conflict: true, error: '保存冲突：文件在读盘后被其它页面改过，请重试（客户端会自动重拉合并）' }));
                                    return;
                                }
                            }
                            const payload = JSON.parse(body);
                            // backup 标志已废弃（兼容旧客户端仍剥离）：现在每次保存都滚动备份
                            const { backup: _legacyBackupFlag, ...data } = payload as { backup?: boolean; [k: string]: unknown };
                            const content = serverFormatPortraitAdjustFile(data);

                            // [2026-07-06 全量滚动备份] 写盘前先备份旧文件（防坏 payload 整份覆盖后无可回滚）；
                            // 同一分钟只存首份（保留该分钟起点状态）；只保留最近 30 份，旧的自动清理。
                            let backupFile: string | undefined;
                            const backupDir = path.resolve(__dirname, 'src/data/portrait_adjust_backups');
                            if (fs.existsSync(portraitAdjustPath)) {
                                if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
                                const ts = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12); // YYYYMMDDHHmm
                                backupFile = path.join(backupDir, `portrait_adjust_${ts}.ts`);
                                if (!fs.existsSync(backupFile)) {
                                    fs.copyFileSync(portraitAdjustPath, backupFile);
                                    console.log(`📦 [PortraitAdjust] Backup → ${backupFile}`);
                                    // [2026-08-03] 保留份数 30→120：主人手动逐张精调是主工作流，
                                    // 30 份在密集调校时只够半小时史。120 份 ≈ 21MB，白菜价保险。
                                    const stale = fs.readdirSync(backupDir)
                                        .filter((f: string) => /^portrait_adjust_\d{12}\.ts$/.test(f))
                                        .sort()
                                        .reverse()
                                        .slice(120);
                                    for (const f of stale) fs.unlinkSync(path.join(backupDir, f));
                                }
                            }

                            serverSafeWriteFileSync(portraitAdjustPath, content);
                            markPortraitDevWrite();
                            console.log(`✅ [PortraitAdjust] Saved to ${portraitAdjustPath} (${Date.now() - saveT0}ms)`);
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true, backupFile }));
                        } catch (err: any) {
                            console.error(`❌ [PortraitAdjust] Failed:`, err);
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });

                // 内容完全相同的立绘分组（供「调好一张，重复图自动跟随」）
                // 同一张图的正确缩放位移必然相同，所以同步是可证明正确的，不是启发式。
                server.middlewares.use('/api/portrait-duplicates', (_req, res) => {
                    const skip = new Set(['avg', 'chongfu', 'inbox', 'bgm_backup']);
                    const root = path.resolve(__dirname, 'public/assets');
                    const byHash = new Map<string, string[]>();
                    try {
                        for (const d of fs.readdirSync(root, { withFileTypes: true })) {
                            if (!d.isDirectory() || skip.has(d.name)) continue;
                            for (const f of fs.readdirSync(path.join(root, d.name))) {
                                if (!/\.webp$/i.test(f)) continue;
                                const abs = path.join(root, d.name, f);
                                const sha = crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex');
                                const web = `/assets/${d.name}/${f}`;
                                if (!byHash.has(sha)) byHash.set(sha, []);
                                byHash.get(sha)!.push(web);
                            }
                        }
                        const groups = [...byHash.values()].filter((g) => g.length > 1);
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify(groups));
                    } catch (e: any) {
                        res.statusCode = 500;
                        res.end(JSON.stringify({ error: e?.message }));
                    }
                });

                const publicAssetsRoot = path.resolve(__dirname, 'public/assets');
                const factionGeneralsPath = path.resolve(__dirname, 'src/data/FactionGenerals.ts');
                const portraitCanonicalPath = path.resolve(__dirname, 'src/config/portrait_canonical.ts');

                server.middlewares.use('/api/portrait-inbox', (req, res) => {
                    if (req.method !== 'GET') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    try {
                        const images = serverListPortraitInbox(publicAssetsRoot);
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ ok: true, images }));
                    } catch (err: any) {
                        res.statusCode = 500;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ ok: false, error: err.message }));
                    }
                });

                server.middlewares.use('/api/portrait-picker-catalog', (req, res) => {
                    if (req.method !== 'GET') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    try {
                        const catalog = serverBuildPortraitPickerCatalog(publicAssetsRoot);
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ ok: true, catalog }));
                    } catch (err: any) {
                        res.statusCode = 500;
                        res.setHeader('Content-Type', 'application/json');
                        res.end(JSON.stringify({ ok: false, error: err.message }));
                    }
                });

                server.middlewares.use('/api/bind-general-portrait', (req, res) => {
                    if (req.method !== 'POST') {
                        res.statusCode = 405;
                        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
                        return;
                    }
                    let body = '';
                    const bodyChunks: Buffer[] = [];
                    req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
                    req.on('end', () => {
                        body = Buffer.concat(bodyChunks).toString('utf-8');
                        try {
                            const payload = JSON.parse(body) as {
                                generalId?: string;
                                sourcePath?: string;
                                targetFolder?: string;
                            };
                            const generalId = payload.generalId?.trim();
                            const sourcePath = payload.sourcePath?.trim();
                            const targetFolder = payload.targetFolder?.trim();
                            if (!generalId || !sourcePath) {
                                throw new Error('缺少 generalId 或 sourcePath');
                            }
                            const result = serverBindGeneralPortrait(
                                publicAssetsRoot,
                                factionGeneralsPath,
                                portraitCanonicalPath,
                                generalId,
                                sourcePath,
                                targetFolder,
                            );
                            markPortraitDevWrite();
                            console.log(`✅ [BindPortrait] ${generalId} ← ${sourcePath} → ${result.portraitPath}`);
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: true, ...result }));
                        } catch (err: any) {
                            console.error(`❌ [BindPortrait] Failed:`, err);
                            res.statusCode = 500;
                            res.setHeader('Content-Type', 'application/json');
                            res.end(JSON.stringify({ ok: false, error: err.message }));
                        }
                    });
                });
            }
        }
    ]
});

// ============================================================
// [NEW 2026] 服务端文件写入辅助 (Node.js)
// [REMOVED 2026-05-29] saveFactionFiles / FactionData / InsertResult 已废弃
//                      单条流程整体迁移到 /api/batch-import (1 条也能用批量)
// ============================================================

/** 在文件中找 keyword 后的 = [ 或 = {，在其匹配的闭合括号前插入新行。
 *  自动匹配 CRLF / LF。同 FactionEditor.insertIntoStructure，但服务端版本。 */
function serverInsertIntoStructure(text: string, keyword: string, line: string, indent: string): string {
    const kwIdx = text.indexOf(keyword);
    if (kwIdx === -1) throw new Error(`文件中找不到关键字 "${keyword}"`);

    const lineEnding = text.includes('\r\n') ? '\r\n' : '\n';
    const eqArr = text.indexOf('= [', kwIdx);
    const eqObj = text.indexOf('= {', kwIdx);

    let openIdx: number, openCh: string, closeCh: string;
    if (eqArr !== -1 && (eqObj === -1 || eqArr < eqObj)) {
        openIdx = eqArr + 2; openCh = '['; closeCh = ']';
    } else if (eqObj !== -1) {
        openIdx = eqObj + 2; openCh = '{'; closeCh = '}';
    } else {
        throw new Error(`关键字 "${keyword}" 后找不到 '= [' 或 '= {'`);
    }

    let depth = 0, closeIdx = -1;
    for (let i = openIdx; i < text.length; i++) {
        if (text[i] === openCh) depth++;
        else if (text[i] === closeCh) {
            depth--;
            if (depth === 0) { closeIdx = i; break; }
        }
    }
    if (closeIdx === -1) throw new Error(`找不到匹配的 ${closeCh}`);

    let scan = closeIdx - 1;
    while (scan > 0 && /\s/.test(text[scan])) scan--;
    // 🔴 [2026-11-03] 最后一行带 `// 注释` 时，逗号要补在注释前面：原来补在行尾，逗号被吃进注释，
    //    StartingCapitals.ts 因此整份解析失败（`'wandan': 'city_wandan'  // 万丹…,`）。
    const lineStart = text.lastIndexOf('\n', scan) + 1;
    const commentAt = findLineCommentStart(text.slice(lineStart, scan + 1));
    let codeEnd = commentAt >= 0 ? lineStart + commentAt - 1 : scan;
    while (codeEnd > 0 && /\s/.test(text[codeEnd])) codeEnd--;
    const lastCh = text[codeEnd];
    const needsComma = lastCh !== ',' && lastCh !== openCh;
    const withComma = needsComma ? text.slice(0, codeEnd + 1) + ',' + text.slice(codeEnd + 1) : text;
    const insertAt = scan + 1 + (needsComma ? 1 : 0);
    return withComma.slice(0, insertAt) + `${lineEnding}${indent}${line}` + withComma.slice(insertAt);
}

/** 一行里 `//` 行注释的起点（跳过引号里的 `//`，如 URL）；没有返回 -1 */
function findLineCommentStart(lineText: string): number {
    let quote: string | null = null;
    for (let i = 0; i < lineText.length; i++) {
        const ch = lineText[i];
        if (quote) {
            if (ch === '\\') i++;
            else if (ch === quote) quote = null;
        } else if (ch === '\'' || ch === '"' || ch === '`') {
            quote = ch;
        } else if (ch === '/' && lineText[i + 1] === '/') {
            return i;
        }
    }
    return -1;
}

/**
 * 写盘前防线：拦截「对象闭合 } 后紧跟两个逗号」`},,` 这类会让整个 build 崩溃的畸形序列化。
 * [2026-07-13] 曾有一次性批量写入在 profiles.ts 留下 21 处 `},,`，导致 vite/tsx 全量解析失败。
 * 当前保存路径本身不产此错，但作为最后一道闸门，凡经此函数落盘的数据文件一律自愈 + 告警，
 * 避免任何来源（批量脚本 / 手工粘贴 / 未来改动）的双逗号畸形悄悄进入源文件。
 */
function guardSerializedDataText(text: string, label: string): string {
    // 匹配：} 后可含空白 + 逗号 + 空白 + 再一个逗号 → 收敛为单逗号；循环到稳定以吃掉 3+ 连逗号
    const re = /\}(\s*),(\s*),/g;
    let count = 0;
    let out = text;
    for (;;) {
        let hit = 0;
        const next = out.replace(re, (_m, s1, _s2) => { hit++; return `}${s1},`; });
        count += hit;
        if (hit === 0) break;
        out = next;
    }
    if (count > 0) {
        console.warn(`⚠ [写盘防线] ${label}: 检测并修复 ${count} 处畸形双逗号 "},," → "},"（畸形源非本保存路径，请排查最近的批量写入）`);
    }
    return out;
}

// ============================================================
// [NEW] 批量导入辅助 (供 /api/batch-import 使用)
// ============================================================

interface BatchEntry {
    factionName: string;
    flagText: string;
    cityName: string;
    lat: number;
    lng: number;
    factionId: string;
    cityId: string;
    region?: string;
    /** 🔴 [2026-09-18 主人定「据点只认建筑风格三级」] 一级 16 母体建筑风格，写进 cities_v2 的 buildingStyle。
     *  二/三层键（59+3）仍走 region —— 与 _citytest.html、/api/save-city 同一口径。
     *  ⚠️ 不传就**不写**该字段（老调用方行为不变）；传了就写，且重写整行时不会丢。 */
    buildingStyle?: string;
    /** 据点类型（表单选择）：small_city/medium_city/big_city/pass；未传则按名字自动判 */
    cityType?: string;
    /** 若需先删冲突据点再新建，传其 city_id */
    deleteExistingCityId?: string;
    /** 若为 true，强制添加（跳过50km邻近检查，新旧城都保留） */
    forceProximity?: boolean;
    /** 据点立绘镜像翻转 */
    mirror?: boolean;
}

/** [2026-05-29] 据点名后缀 → type + troops 自动检测 (3 大类)
 *
 *  ┌─ 关隘 pass (10000 兵) ───────────────────────────────────────────┐
 *  │  关 (山海关/玉门关)、口 (古北口/居庸口)、塞 (萧关/鸡鹿塞)、         │
 *  │  陉 (井陉)、径 (子午径)、隘、堡 (公主堡/赤金堡)                    │
 *  ├─ 中城 medium_city (10000 兵) ───────────────────────────────────┤
 *  │  府 (太宰府/黄龙府)、京 (北京/平安京)、都 (大都/上都/京都)         │
 *  ├─ 小城/要塞 small_city (5000 兵, 默认) ─────────────────────────┤
 *  │  城/寨/卫/戍/镇/屯/站 等其他后缀, 以及无明确后缀的               │
 *  └────────────────────────────────────────────────────────────────┘
 */
function detectCityType(name: string): { type: string; troops: number } {
    // 关隘 (要塞通道)
    const passSuffixes = ['关', '口', '塞', '陉', '径', '隘', '堡'];
    if (passSuffixes.some(s => name.endsWith(s))) {
        return { type: 'pass', troops: 10000 };
    }
    // 中城 (国都/府治/大都市)
    const mediumSuffixes = ['府', '京', '都'];
    if (mediumSuffixes.some(s => name.endsWith(s))) {
        return { type: 'medium_city', troops: 10000 };
    }
    // 小城/要塞 (默认)
    return { type: 'small_city', troops: 5000 };
}

interface BatchFileResult {
    file: string;
    ok: boolean;
    operation: 'insert' | 'replace' | 'skip' | 'delete-existing' | 'insert-after-delete';
    error?: string;
}

/** 批量导入入口：处理所有条目，逐文件执行 insert 或 replace */
function batchImportFiles(entries: BatchEntry[]): BatchFileResult[] {
    const lineEnding = '\n'; // writeFileSync 会统一
    const results: BatchFileResult[] = [];
    const filesToWrite: Array<{ file: string; text: string }> = [];

    console.log(`[BatchImport] __dirname = ${__dirname}`);
    console.log(`[BatchImport] Received ${entries.length} entries:`, JSON.stringify(entries, null, 2));

    // 读取所有5个文件的当前内容
    const factionPath = path.resolve(__dirname, 'src/data/factions.ts');
    const citiesPath = path.resolve(__dirname, 'src/data/cities_v2.ts');
    const startingCapitalsPath = path.resolve(__dirname, 'src/data/StartingCapitals.ts');
    const camPath = path.resolve(__dirname, 'src/assets/CityAssetManager.ts');
    const sdnPath = path.resolve(__dirname, 'src/data/SandboxDisplayNames.ts');

    console.log(`[BatchImport] factionPath = ${factionPath}`);
    console.log(`[BatchImport] citiesPath = ${citiesPath}`);

    let factionText = fs.readFileSync(factionPath, 'utf-8');
    let citiesText = fs.readFileSync(citiesPath, 'utf-8');
    let startingCapitalsText = fs.readFileSync(startingCapitalsPath, 'utf-8');
    let camText = fs.readFileSync(camPath, 'utf-8');
    let sdnText = fs.readFileSync(sdnPath, 'utf-8');

    // [2026-05-29 智能重排] REPLACE 先, NEW 后.
    //   现有城被 REPLACE (搬到新坐标) 必须先处理, 否则 NEW 条目 50km 检查会撞上 REPLACE 前的旧位置.
    //   例: "贵山城 搬走 + 忽毡 在原贵山城位置新加" - 必须先搬走贵山城, 忽毡 才不冲突.
    const initCitiesText = citiesText;
    const replaceEntries = entries.filter(e => initCitiesText.includes(`id: '${e.cityId}'`));
    const newEntries = entries.filter(e => !initCitiesText.includes(`id: '${e.cityId}'`));
    const orderedEntries = [...replaceEntries, ...newEntries];
    console.log(`[BatchImport] 智能重排: ${replaceEntries.length} REPLACE → ${newEntries.length} NEW (输入顺序 ${entries.length})`);

    for (const entry of orderedEntries) {
        const fId = entry.factionId;
        const cId = entry.cityId;
        const isNewCity = !citiesText.includes(`id: '${cId}'`);
        console.log(`[BatchImport] Entry ${entry.factionName}/${entry.cityName}: fId=${fId}, cId=${cId}, isNewCity=${isNewCity}, deleteExistingCityId=${entry.deleteExistingCityId}`);

        // ---- 先检查城操作是否能通过 ----
        // 如果城操作为新建且邻近检测不通过，跳过整个条目（不修改任何文本）
        if (isNewCity) {
            if (entry.deleteExistingCityId) {
                // 删除原城模式：验证目标城是否存在
                if (!citiesText.includes(`id: '${entry.deleteExistingCityId}'`)) {
                    results.push({ file: 'src/data/cities_v2.ts', ok: false, operation: 'skip',
                        error: `找不到要删除的据点: ${entry.deleteExistingCityId}` });
                    continue;
                }
            } else if (entry.forceProximity) {
                // 强制添加模式：跳过40km邻近检查，新旧城都保留
                console.log(`[BatchImport] 💪 Force add ${entry.cityName}, skipping proximity check`);
            } else {
                // 40km 邻近检查（在修改任何文件之前）
                const proximityIssues = serverCheckProximity(citiesText, entry.lat, entry.lng, cId);
                console.log(`[BatchImport] Proximity check for ${entry.cityName} (${entry.lat},${entry.lng}): ${proximityIssues.length} issues`, JSON.stringify(proximityIssues));
                if (proximityIssues.length > 0) {
                    results.push({ file: 'src/data/cities_v2.ts', ok: false, operation: 'skip',
                        error: `距 "${proximityIssues[0].name}" 仅 ${proximityIssues[0].km.toFixed(1)}km (< 40km)` });
                    console.log(`[BatchImport] ❌ SKIP ${entry.cityName}: proximity issue`);
                    continue; // 跳过整个条目，不修改任何文本
                }
            }
        }

        // ---- 所有检查通过，开始修改文件 ----
        const isNewFaction = !factionText.includes(`id: '${fId}'`);

        // factions.ts
        const factionLine = `{ id: '${fId}', name: '${entry.factionName}' },`;
        if (isNewFaction) {
            factionText = serverInsertIntoStructure(factionText, 'FACTIONS', factionLine, '    ');
            results.push({ file: 'src/data/factions.ts', ok: true, operation: 'insert' });
        } else {
            factionText = serverReplaceArrayBlock(factionText, 'FACTIONS', 'id', fId, factionLine);
            results.push({ file: 'src/data/factions.ts', ok: true, operation: 'replace' });
        }

        // cities_v2.ts — 类型优先用表单选择(entry.cityType)，未传则按名字自动判(默认小城)。
        //   兵力统一 20000：所有据点开局默认兵力都是 20000（用户定，不按类型区分）。
        const detected = detectCityType(entry.cityName);
        const cityType = entry.cityType || detected.type;
        const troops = 20000;
        const regionPart = entry.region ? `, region: '${entry.region}'` : '';
        const buildingStylePart = entry.buildingStyle ? `, buildingStyle: '${entry.buildingStyle}'` : '';
        const mirrorPart = entry.mirror ? `, mirror: true` : '';
        const cityLine = `{ id: '${cId}', name: '${entry.cityName}', factionId: '${fId}', lat: ${entry.lat}, lng: ${entry.lng}, type: '${cityType}', troops: ${troops}${regionPart}${buildingStylePart}${mirrorPart} },`;
        if (isNewCity) {
            if (entry.deleteExistingCityId) {
                try {
                    citiesText = serverDeleteCityBlock(citiesText, entry.deleteExistingCityId);
                    results.push({ file: 'src/data/cities_v2.ts', ok: true, operation: 'delete-existing' });
                } catch (e: any) {
                    results.push({ file: 'src/data/cities_v2.ts', ok: false, operation: 'skip',
                        error: `删除原据点失败: ${e.message}` });
                    continue;
                }
                citiesText = serverInsertIntoStructure(citiesText, 'CITIES_V2', cityLine, '    ');
                results.push({ file: 'src/data/cities_v2.ts', ok: true, operation: 'insert-after-delete' });
            } else {
                citiesText = serverInsertIntoStructure(citiesText, 'CITIES_V2', cityLine, '    ');
                results.push({ file: 'src/data/cities_v2.ts', ok: true, operation: 'insert' });
            }
        } else {
            citiesText = serverReplaceArrayBlock(citiesText, 'CITIES_V2', 'id', cId, cityLine);
            results.push({ file: 'src/data/cities_v2.ts', ok: true, operation: 'replace' });
        }

        // StartingCapitals.ts (STARTING_CAPITALS) — [FIX 2026-06-05] 不再写 GameApp.ts
        const capitalLine = `'${fId}': '${cId}',`;
        if (!startingCapitalsText.includes(`'${fId}':`)) {
            startingCapitalsText = serverInsertIntoStructure(startingCapitalsText, 'STARTING_CAPITALS', capitalLine, '    ');
        } else {
            startingCapitalsText = serverReplaceObjectLine(startingCapitalsText, 'STARTING_CAPITALS', fId, capitalLine);
        }
        results.push({ file: 'src/data/StartingCapitals.ts', ok: true, operation: startingCapitalsText.includes(`'${fId}':`) ? 'replace' : 'insert' });

        // CityAssetManager.ts (factionFlagMap) — 与 SandboxDisplayNames 同用旗号汉字，勿写 RANDOM
        const flagHan = entry.flagText.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        const flagLine = `'${fId}': '${flagHan}',`;
        if (!camText.includes(`'${fId}':`)) {
            camText = serverInsertIntoStructure(camText, 'factionFlagMap', flagLine, '        ');
            results.push({ file: 'src/assets/CityAssetManager.ts', ok: true, operation: 'insert' });
        } else {
            camText = serverReplaceObjectLine(camText, 'factionFlagMap', fId, flagLine);
            results.push({ file: 'src/assets/CityAssetManager.ts', ok: true, operation: 'replace' });
        }

        // SandboxDisplayNames.ts
        const sdnLine = `'${fId}': '${entry.flagText}',`;
        if (findObjectKeyIdx(sdnText, 0, fId) === -1) {
            sdnText = serverInsertIntoStructure(sdnText, 'SANDBOX_DISPLAY_NAMES', sdnLine, '    ');
            results.push({ file: 'src/data/SandboxDisplayNames.ts', ok: true, operation: 'insert' });
        } else {
            sdnText = serverReplaceObjectLine(sdnText, 'SANDBOX_DISPLAY_NAMES', fId, sdnLine);
            results.push({ file: 'src/data/SandboxDisplayNames.ts', ok: true, operation: 'replace' });
        }
    }

    // 检查是否有任何失败；若有失败则跳过写文件（防止 Vite HMR 刷新页面导致用户数据丢失）
    const anyFailure = results.some(r => !r.ok);
    console.log(`[BatchImport] anyFailure=${anyFailure}, results:`, JSON.stringify(results));
    if (!anyFailure) {
        try {
            markBatchSaveWrite();
            console.log(`[BatchImport] ✍️ Writing 5 files...`);
            fs.writeFileSync(factionPath, factionText, 'utf-8');
            console.log(`[BatchImport] ✅ factions.ts written`);
            fs.writeFileSync(citiesPath, citiesText, 'utf-8');
            console.log(`[BatchImport] ✅ cities_v2.ts written`);
            fs.writeFileSync(startingCapitalsPath, startingCapitalsText, 'utf-8');
            console.log(`[BatchImport] ✅ StartingCapitals.ts written`);
            fs.writeFileSync(camPath, camText, 'utf-8');
            console.log(`[BatchImport] ✅ CityAssetManager.ts written`);
            fs.writeFileSync(sdnPath, sdnText, 'utf-8');
            console.log(`[BatchImport] ✅ SandboxDisplayNames.ts written`);
        } catch (err: any) {
            console.log(`[BatchImport] ❌ Write failed: ${err.message}`);
            // 如果写入失败，标记所有已成功的操作为错误
            for (const r of results) r.ok = false;
            results.push({ file: 'WRITE_FAIL', ok: false, operation: 'skip', error: err.message });
        }
    } else {
        console.log(`[BatchImport] ❌ anyFailure=true, skipping all writes`);
        // 有跳过/失败的条目，丢弃所有内存中修改，不写入任何文件
        results.push({ file: '(skip write)', ok: true, operation: 'skip',
            error: '存在失败的条目，已跳过所有文件写入。请修正后重试。' });
    }

    return results;
}

/** 在数组格式中查找并替换指定 key=value 的块
 *  适用: factions.ts, cities_v2.ts (格式: { id: 'xxx', ... })
 *  [FIX 2026-05-29] cities_v2.ts 的 CITIES_V2 用 spread 拼接 T0/T1/T2/PERIPHERY/RESTORED,
 *  city_id 可能在 keyword 位置之前. 故先在 keyword 之后查; 找不到则全文回退查. */
function serverReplaceArrayBlock(text: string, keyword: string, keyName: string, targetValue: string, newLine: string): string {
    const kwIdx = text.indexOf(keyword);
    if (kwIdx === -1) throw new Error(`文件中找不到关键字 "${keyword}"`);

    const eqArr = text.indexOf('= [', kwIdx);
    if (eqArr === -1) throw new Error(`关键字 "${keyword}" 后找不到 '= ['`);

    const searchStr = `${keyName}: '${targetValue}'`;
    let idIdx = text.indexOf(searchStr, eqArr);
    if (idIdx === -1) {
        // [FIX] 回退: 在全文找 (cities_v2.ts 因 spread, id 块可能在 CITIES_V2 之前)
        idIdx = text.indexOf(searchStr);
    }
    if (idIdx === -1) throw new Error(`在 ${keyword} 中找不到 ${searchStr}`);

    // 向前找到块起始 {
    let start = idIdx;
    while (start > 0 && text[start] !== '{') start--;

    // 向后找到匹配的 }
    let balance = 0, end = -1;
    for (let i = start; i < text.length; i++) {
        if (text[i] === '{') balance++;
        else if (text[i] === '}') {
            balance--;
            if (balance === 0) { end = i + 1; break; }
        }
    }
    if (end === -1) throw new Error(`找不到匹配的 }`);

    // 吃掉后续的逗号和空白
    let realEnd = end;
    while (realEnd < text.length && /[ \t]/.test(text[realEnd])) realEnd++;
    if (text[realEnd] === ',') realEnd++;
    if (text[realEnd] === '\n') realEnd++;
    if (text[realEnd] === '\r') realEnd++;

    const lineEnding = text.includes('\r\n') ? '\r\n' : '\n';
    return text.slice(0, start) + newLine + lineEnding + text.slice(realEnd);
}

/** 在对象字面量格式中查找并替换指定 key 的行
 *  适用: GameApp.ts, CityAssetManager.ts, SandboxDisplayNames.ts (格式: 'key': 'value',)
 *  [BUGFIX 2026-05-29] 必须用 "'key':" 严格匹配 (带冒号), 否则像 'panjun' 这种
 *  字符串出现在 STARTING_CAPITALS 之后的代码里 (如 fallback 等), 会被误命中,
 *  导致改错位置. 案例: GameApp.ts 把 activeFactions.push('panjun') 改成了
 *  'panjun': 'city_xxx', 整文件语法崩. 加冒号能严格限定为对象 key. */
/** 定位对象 key 在文本中的起始下标, 支持两种写法:
 *   带引号 'key':  (StartingCapitals / SandboxDisplayNames)
 *   不带引号 key:  (FactionGenerals / GeneralSkills)
 *   🔴 [2026-11-07 主人令] 远征番号系统已删，此处同步移除（原 *ExpeditionLegions 已不存在）
 *  返回 key 字符本身的下标; 找不到返回 -1。 */
function findObjectKeyIdx(text: string, fromIdx: number, targetKey: string): number {
    const quoted = text.indexOf(`'${targetKey}':`, fromIdx);
    if (quoted !== -1) return quoted;
    // [FIX 2026-10-24] 有些表用双引号写 key（FactionCompositions.ts 的 "ryuzoji": {...}）；
    //   旧逻辑只认单引号/裸 key，删势力时这些条目永远漏删 → 成孤儿。
    const dquoted = text.indexOf(`"${targetKey}":`, fromIdx);
    if (dquoted !== -1) return dquoted;
    // 不带引号: 必须是真正的 key (前面是换行/空白/{/逗号, 后面是可选空白+冒号)
    let from = fromIdx;
    while (true) {
        const idx = text.indexOf(targetKey, from);
        if (idx === -1) return -1;
        const before = text[idx - 1];
        const after = text.slice(idx + targetKey.length).match(/^\s*:/);
        if ((before === '\n' || before === '\r' || before === ' ' || before === '\t' || before === '{' || before === ',') && after) {
            return idx;
        }
        from = idx + targetKey.length;
    }
}

/** 给定 key 起始下标, 返回该条目（含值, 可能是多行 { ... } 对象, 含尾随逗号与换行）末尾的下标。
 *  [BUGFIX 2026-06-29] 旧逻辑只取 key 所在那一行, 替换/删除多行对象条目时会留下孤儿 } 导致语法崩溃。 */
function findObjectEntryEnd(text: string, keyIdx: number): number {
    // 跳到 key 后的冒号
    let i = keyIdx;
    while (i < text.length && text[i] !== ':') i++;
    i++; // 越过冒号
    // 跳过冒号后的空白（值与 key 同行）
    while (i < text.length && (text[i] === ' ' || text[i] === '\t')) i++;
    // 若值是对象 { ... } 或数组 [ ... ]（多将池），做括号配对跳到匹配的收尾括号
    // [BUGFIX 2026-09-25] 旧逻辑只认 { }：数组条目（如 maqidun: [ {...}, {...} ]）只截到第一行，
    //   批量管理器保存一次就把数组开头换成单个对象、留下孤儿元素与 ] → FactionGenerals.ts 语法崩溃。
    //   配对时跳过字符串与 // 注释（注释里的 [2026-…] 不参与计数）。
    if (text[i] === '{' || text[i] === '[') {
        const open = text[i], close = open === '{' ? '}' : ']';
        let balance = 0;
        for (; i < text.length; i++) {
            const ch = text[i];
            if (ch === '/' && text[i + 1] === '/') { while (i < text.length && text[i] !== '\n') i++; continue; }
            if (ch === "'" || ch === '"' || ch === '`') {
                for (i++; i < text.length && text[i] !== ch; i++) if (text[i] === '\\') i++;
                continue;
            }
            if (ch === open) balance++;
            else if (ch === close) { balance--; if (balance === 0) { i++; break; } }
        }
    }
    // 走到当前行尾（覆盖尾随逗号、注释; 单行原始值也走到这里）
    while (i < text.length && text[i] !== '\n' && text[i] !== '\r') i++;
    if (text[i] === '\r') i++;
    if (text[i] === '\n') i++;
    return i;
}

function serverReplaceObjectLine(text: string, keyword: string, targetKey: string, newLine: string): string {
    const kwIdx = text.indexOf(keyword);
    if (kwIdx === -1) throw new Error(`文件中找不到关键字 "${keyword}"`);

    const keyIdx = findObjectKeyIdx(text, kwIdx, targetKey);
    if (keyIdx === -1) throw new Error(`在 ${keyword} 中找不到 key '${targetKey}':`);

    // 找到行首
    let lineStart = keyIdx;
    while (lineStart > 0 && text[lineStart - 1] !== '\n') lineStart--;

    // 找到条目末尾（正确跨越多行对象）
    const lineEnd = findObjectEntryEnd(text, keyIdx);

    const lineEnding = text.includes('\r\n') ? '\r\n' : '\n';
    return text.slice(0, lineStart) + newLine + lineEnding + text.slice(lineEnd);
}

/** 从对象结构中删除指定 key 的整条记录（含缩进与换行）；key 不存在则原样返回。 */
function serverRemoveObjectKey(text: string, keyword: string, targetKey: string): string {
    const kwIdx = text.indexOf(keyword);
    if (kwIdx === -1) throw new Error(`文件中找不到关键字 "${keyword}"`);
    // [FIX 2026-10-24] 有的表条目写在私有底表里、关键字（export const XXX = ..._FIXED）在其后
    //   （HistoricalFactionColors.ts）→ 关键字后找不到时退回全文找，否则永远漏删。
    let keyIdx = findObjectKeyIdx(text, kwIdx, targetKey);
    if (keyIdx === -1) keyIdx = findObjectKeyIdx(text, 0, targetKey);
    if (keyIdx === -1) return text;
    let lineStart = keyIdx;
    while (lineStart > 0 && text[lineStart - 1] !== '\n') lineStart--;
    const lineEnd = findObjectEntryEnd(text, keyIdx);
    return text.slice(0, lineStart) + text.slice(lineEnd);
}

/** 从 cities_v2.ts 中删除指定 city_id 的数据块 */
function serverDeleteCityBlock(text: string, targetId: string): string {
    const searchStr = `id: '${targetId}'`;
    const idx = text.indexOf(searchStr);
    if (idx === -1) throw new Error(`找不到 city_id: ${targetId}`);

    // 向前找块起始 {
    let start = idx;
    while (start > 0 && text[start] !== '{') start--;

    // 向后找匹配的 }
    let balance = 0, end = -1;
    for (let i = start; i < text.length; i++) {
        if (text[i] === '{') balance++;
        else if (text[i] === '}') {
            balance--;
            if (balance === 0) { end = i + 1; break; }
        }
    }
    if (end === -1) throw new Error('找不到匹配的 }');

    // 吃掉后续逗号、空白和换行
    let realEnd = end;
    while (realEnd < text.length && /[ ,\t\r\n]/.test(text[realEnd])) realEnd++;

    return text.slice(0, start) + text.slice(realEnd);
}

/** 删除对象字面量里指定 key 的整行: 'key': 'value',
 *  [BUGFIX 2026-05-29] 同 serverReplaceObjectLine, 必须带冒号严格匹配 */
function serverDeleteObjectLine(text: string, keyword: string, targetKey: string): string {
    const kwIdx = text.indexOf(keyword);
    if (kwIdx === -1) throw new Error(`找不到关键字 "${keyword}"`);
    const keyIdx = findObjectKeyIdx(text, kwIdx, targetKey);
    if (keyIdx === -1) throw new Error(`在 ${keyword} 中找不到 key '${targetKey}':`);
    let lineStart = keyIdx;
    while (lineStart > 0 && text[lineStart - 1] !== '\n') lineStart--;
    // 正确跨越多行对象条目
    const lineEnd = findObjectEntryEnd(text, keyIdx);
    return text.slice(0, lineStart) + text.slice(lineEnd);
}

/** 删除数组里指定 id 的 { ... } 块 (用于 factions.ts).
 *  跟 serverDeleteCityBlock 类似但限定在 keyword 范围内 (避免误删别处). */
function serverDeleteArrayBlock(text: string, keyword: string, keyName: string, targetValue: string): string {
    const kwIdx = text.indexOf(keyword);
    if (kwIdx === -1) throw new Error(`找不到关键字 "${keyword}"`);
    const searchStr = `${keyName}: '${targetValue}'`;
    let idx = text.indexOf(searchStr, kwIdx);
    if (idx === -1) idx = text.indexOf(searchStr);  // 回退: 全文搜
    if (idx === -1) throw new Error(`在 ${keyword} 中找不到 ${searchStr}`);
    let start = idx;
    while (start > 0 && text[start] !== '{') start--;
    let balance = 0, end = -1;
    for (let i = start; i < text.length; i++) {
        if (text[i] === '{') balance++;
        else if (text[i] === '}') { balance--; if (balance === 0) { end = i + 1; break; } }
    }
    if (end === -1) throw new Error('找不到匹配的 }');
    let realEnd = end;
    while (realEnd < text.length && /[ ,\t\r\n]/.test(text[realEnd])) realEnd++;
    return text.slice(0, start) + text.slice(realEnd);
}

interface DeleteTarget { factionId: string | null; cityId: string | null; }
interface DeleteResult { target: string; file: string; ok: boolean; error?: string; }

/** 批量删除入口. 全部成功才写文件 (跟 batchImportFiles 一样的原子性) */
function batchDeleteFiles(targets: DeleteTarget[]): DeleteResult[] {
    const factionPath = path.resolve(__dirname, 'src/data/factions.ts');
    const citiesPath = path.resolve(__dirname, 'src/data/cities_v2.ts');
    const startingCapitalsPath = path.resolve(__dirname, 'src/data/StartingCapitals.ts');
    const camPath = path.resolve(__dirname, 'src/assets/CityAssetManager.ts');
    const sdnPath = path.resolve(__dirname, 'src/data/SandboxDisplayNames.ts');
    // [2026-05-30 用户公理] 删城同时删引用该城的道路
    const roadsPath = path.resolve(__dirname, 'src/data/VectorRoadData.ts');
    // [FIX 2026-07-01] 删势力须同步删武将记录/档案/精锐, 否则成孤儿, 校验仍报错
    const factionGeneralsPath = path.resolve(__dirname, 'src/data/FactionGenerals.ts');
    // [2026-07-13 拆分] GENERAL_PROFILES 已拆到 general-skills/profiles.ts（GeneralSkills.ts 只是转发壳）
    const generalSkillsPath = path.resolve(__dirname, 'src/data/general-skills/profiles.ts');

    let factionText = fs.readFileSync(factionPath, 'utf-8');
    let citiesText = fs.readFileSync(citiesPath, 'utf-8');
    let startingCapitalsText = fs.readFileSync(startingCapitalsPath, 'utf-8');
    let camText = fs.readFileSync(camPath, 'utf-8');
    let sdnText = fs.readFileSync(sdnPath, 'utf-8');
    let roadsText = fs.readFileSync(roadsPath, 'utf-8');
    let factionGeneralsText = fs.readFileSync(factionGeneralsPath, 'utf-8');
    let generalSkillsText = fs.readFileSync(generalSkillsPath, 'utf-8');
    // 🔴 [FIX 2026-10-24 主人「龙造寺已经删除，可能是没有删除干净。应该是程序问题，请修复」]
    //   删势力连带以前只清 factions / StartingCapitals / 旗号 / 武将 / 档案 / 精锐，
    //   这几张登记表会留下孤儿（编辑器看不见、运行时按旧 id 兜底）：
    //     势力色 · 军团编制 · 立绘池 · 旗号图案（键＝factionId）
    //     武将时代 · 文化 · 生卒 · 本人首战块 · 战场人物块（键＝generalId）
    const factionColorsPath = path.resolve(__dirname, 'src/data/HistoricalFactionColors.ts');
    const compositionsPath = path.resolve(__dirname, 'src/data/FactionCompositions.ts');
    const portraitPoolsPath = path.resolve(__dirname, 'src/config/portrait_defaults.ts');
    const factionEmblemsPath = path.resolve(__dirname, 'src/data/FactionEmblems.ts');
    const generalCulturePath = path.resolve(__dirname, 'src/data/GeneralCulture.ts');
    const generalEraPath = path.resolve(__dirname, 'src/data/GeneralEra.ts');
    const generalLifeYearsPath = path.resolve(__dirname, 'src/data/GeneralLifeYears.ts');
    const firstBattlesPath = path.resolve(__dirname, 'src/data/GeneralFirstBattles.ts');
    const battlefieldCharsPath = path.resolve(__dirname, 'src/data/BattlefieldCharacters.ts');
    const readIfExists = (fp: string): string => (fs.existsSync(fp) ? fs.readFileSync(fp, 'utf-8') : '');
    let factionColorsText = readIfExists(factionColorsPath);
    let compositionsText = readIfExists(compositionsPath);
    let portraitPoolsText = readIfExists(portraitPoolsPath);
    let factionEmblemsText = readIfExists(factionEmblemsPath);
    let generalCultureText = readIfExists(generalCulturePath);
    let generalEraText = readIfExists(generalEraPath);
    let generalLifeYearsText = readIfExists(generalLifeYearsPath);
    let firstBattlesText = readIfExists(firstBattlesPath);
    let battlefieldCharsText = readIfExists(battlefieldCharsPath);
    // 🔴 [2026-11-07 主人令] 远征番号系统已删，此处同步移除（原 eliteEdits 精锐区文件累积表）

    const results: DeleteResult[] = [];
    // 只有真删过条目的附带文件才回写（没命中的不动，免得无谓触碰别的并行修改）
    const dirtyAttached = new Set<string>();

    /** 从对象表里删一个 key；文件/表/键任一不存在 = 无事可做，不算失败。 */
    const removeKeyFrom = (
        label: string,
        varName: string,
        getText: () => string,
        setText: (t: string) => void,
        key: string,
        target: string,
    ): void => {
        const text = getText();
        if (!text) return;
        const kwIdx = text.indexOf(varName);
        if (kwIdx === -1) return;
        // 有的表先写私有底表、最后才 `export const XXX = ..._FIXED`（HistoricalFactionColors.ts），
        //   条目在关键字**前面** → 先按关键字往后找，找不到再退回全文找。
        if (findObjectKeyIdx(text, kwIdx, key) === -1 && findObjectKeyIdx(text, 0, key) === -1) return;
        try {
            setText(serverRemoveObjectKey(text, varName, key));
            dirtyAttached.add(label);
            results.push({ target, file: label, ok: true });
        } catch (e: any) {
            results.push({ target, file: label, ok: false, error: e.message });
        }
    };

    for (const t of targets) {
        const fId = t.factionId;
        const cId = t.cityId;
        const tag = fId || cId || '?';

        if (fId) {
            // factions.ts (数组块) — [FIX 2026-07-01] 势力已不在则跳过(视为已删), 不算错,
            //   以便对「已删势力但残留孤儿」的情况补清武将/档案/精锐
            if (factionText.includes(`id: '${fId}'`)) {
                try { factionText = serverDeleteArrayBlock(factionText, 'FACTIONS', 'id', fId); results.push({ target: tag, file: 'factions.ts', ok: true }); }
                catch (e: any) { results.push({ target: tag, file: 'factions.ts', ok: false, error: e.message }); }
            }
            // StartingCapitals.ts (可能 factionId 没在 SC 注册, 不算错)
            if (startingCapitalsText.includes(`'${fId}':`)) {
                try { startingCapitalsText = serverDeleteObjectLine(startingCapitalsText, 'STARTING_CAPITALS', fId); results.push({ target: tag, file: 'StartingCapitals.ts', ok: true }); }
                catch (e: any) { results.push({ target: tag, file: 'StartingCapitals.ts', ok: false, error: e.message }); }
            }
            // CityAssetManager.ts factionFlagMap
            if (camText.includes(`'${fId}':`)) {
                try { camText = serverDeleteObjectLine(camText, 'factionFlagMap', fId); results.push({ target: tag, file: 'CityAssetManager.ts', ok: true }); }
                catch (e: any) { results.push({ target: tag, file: 'CityAssetManager.ts', ok: false, error: e.message }); }
            }
            // SandboxDisplayNames.ts
            if (sdnText.includes(`'${fId}':`)) {
                try { sdnText = serverDeleteObjectLine(sdnText, 'SANDBOX_DISPLAY_NAMES', fId); results.push({ target: tag, file: 'SandboxDisplayNames.ts', ok: true }); }
                catch (e: any) { results.push({ target: tag, file: 'SandboxDisplayNames.ts', ok: false, error: e.message }); }
            }
            // [FIX 2026-10-24] 势力级登记表：势力色 / 军团编制 / 立绘池 / 旗号图案
            removeKeyFrom('HistoricalFactionColors.ts', 'HISTORICAL_FACTION_COLORS', () => factionColorsText, (t) => { factionColorsText = t; }, fId, tag);
            removeKeyFrom('FactionCompositions.ts', 'FACTION_COMPOSITIONS', () => compositionsText, (t) => { compositionsText = t; }, fId, tag);
            removeKeyFrom('portrait_defaults.ts', 'FACTION_PORTRAIT_POOLS', () => portraitPoolsText, (t) => { portraitPoolsText = t; }, fId, tag);
            removeKeyFrom('FactionEmblems.ts', 'FACTION_EMBLEM', () => factionEmblemsText, (t) => { factionEmblemsText = t; }, fId, tag);

            // [FIX 2026-07-01] FactionGenerals.ts (武将记录, key=factionId)
            //   [FIX 2026-10-24] 一个势力可挂多位武将（数组形式），旧代码正则只取第 1 位 →
            //   其余武将的档案/文化/时代/生卒/首战全成孤儿。改为取出势力块内**全部** generalId，
            //   逐位清：GENERAL_PROFILES / GeneralCulture / GeneralEra / GeneralLifeYears / 本人首战块 / 战场人物块。
            const fgKwIdx = factionGeneralsText.indexOf('FACTION_GENERALS');
            if (fgKwIdx !== -1 && findObjectKeyIdx(factionGeneralsText, fgKwIdx, fId) !== -1) {
                const fgKeyIdx = findObjectKeyIdx(factionGeneralsText, fgKwIdx, fId);
                const fgBlockEnd = findObjectEntryEnd(factionGeneralsText, fgKeyIdx);
                const fgBlockText = factionGeneralsText.slice(fgKeyIdx, fgBlockEnd);
                const generalIds = [...fgBlockText.matchAll(/generalId:\s*'([^']+)'/g)].map((m) => m[1]);
                try {
                    factionGeneralsText = serverDeleteObjectLine(factionGeneralsText, 'FACTION_GENERALS', fId);
                    results.push({ target: tag, file: 'FactionGenerals.ts', ok: true });
                } catch (e: any) { results.push({ target: tag, file: 'FactionGenerals.ts', ok: false, error: e.message }); }
                for (const generalId of generalIds) {
                    removeKeyFrom('general-skills/profiles.ts', 'GENERAL_PROFILES', () => generalSkillsText, (t) => { generalSkillsText = t; }, generalId, tag);
                    removeKeyFrom('GeneralCulture.ts', 'GENERAL_CULTURE', () => generalCultureText, (t) => { generalCultureText = t; }, generalId, tag);
                    removeKeyFrom('GeneralEra.ts', 'GENERAL_ERA', () => generalEraText, (t) => { generalEraText = t; }, generalId, tag);
                    removeKeyFrom('GeneralLifeYears.ts', 'GENERAL_LIFE_YEARS', () => generalLifeYearsText, (t) => { generalLifeYearsText = t; }, generalId, tag);
                    removeKeyFrom('GeneralFirstBattles.ts', 'GENERAL_FIRST_BATTLES', () => firstBattlesText, (t) => { firstBattlesText = t; }, generalId, tag);
                    removeKeyFrom('BattlefieldCharacters.ts', 'BATTLEFIELD_CHARACTERS', () => battlefieldCharsText, (t) => { battlefieldCharsText = t; }, generalId, tag);
                }
                // 被删武将若还是**别将首战**的敌将（enemyGeneralId），那场首战会错挂别人的将；
                //   自动删别将首战属于删内容，交人工确认 → 这里只报警、不自动动。
                const stillReferenced = generalIds.filter((gid) => new RegExp(`enemyGeneralId:\\s*'${gid}'`).test(firstBattlesText));
                if (stillReferenced.length) {
                    console.log(`[BatchDelete] ⚠ ${fId} 的武将仍被他将首战引用：${stillReferenced.join(', ')}（未自动删，需人工处理）`);
                    results.push({ target: tag, file: `GeneralFirstBattles.ts（⚠ 他将首战仍引用：${stillReferenced.join('、')}，未自动删，需人工处理）`, ok: true });
                }
            }

            // 🔴 [2026-11-07 主人令] 远征番号系统已删，此处同步移除
            //   原「精锐区文件 (key=factionId), 14 区逐个查删, 累积到 eliteEdits」整段删除：
            //   区域番号文件已不存在，删势力不再有番号条目要清。
        }

        if (cId) {
            try { citiesText = serverDeleteCityBlock(citiesText, cId); results.push({ target: tag, file: 'cities_v2.ts', ok: true }); }
            catch (e: any) { results.push({ target: tag, file: 'cities_v2.ts', ok: false, error: e.message }); }

            // [2026-05-30] 同步删该城涉及的所有道路
            try {
                const before = roadsText.length;
                const { newText, deletedCount } = serverDeleteRoadsByCity(roadsText, cId);
                roadsText = newText;
                if (deletedCount > 0) {
                    results.push({ target: tag, file: `VectorRoadData.ts (${deletedCount} roads)`, ok: true });
                }
            } catch (e: any) {
                results.push({ target: tag, file: 'VectorRoadData.ts', ok: false, error: e.message });
            }
        }
    }

    const anyFailure = results.some(r => !r.ok);
    console.log(`[BatchDelete] anyFailure=${anyFailure}, ${results.length} ops`);
    if (!anyFailure) {
        try {
            markBatchSaveWrite();
            fs.writeFileSync(factionPath, factionText, 'utf-8');
            fs.writeFileSync(citiesPath, citiesText, 'utf-8');
            fs.writeFileSync(startingCapitalsPath, startingCapitalsText, 'utf-8');
            fs.writeFileSync(camPath, camText, 'utf-8');
            fs.writeFileSync(sdnPath, sdnText, 'utf-8');
            fs.writeFileSync(roadsPath, roadsText, 'utf-8'); // [2026-05-30]
            // [FIX 2026-07-01] 武将记录 / 档案 同步落盘
            fs.writeFileSync(factionGeneralsPath, factionGeneralsText, 'utf-8');
            fs.writeFileSync(generalSkillsPath, generalSkillsText, 'utf-8');
            // 🔴 [2026-11-07 主人令] 远征番号系统已删，此处同步移除（原精锐区文件回写）
            // [FIX 2026-10-24] 附带登记表：只在真删过条目时回写
            const writeAttached = (label: string, fp: string, text: string): void => {
                if (text && dirtyAttached.has(label)) fs.writeFileSync(fp, text, 'utf-8');
            };
            writeAttached('HistoricalFactionColors.ts', factionColorsPath, factionColorsText);
            writeAttached('FactionCompositions.ts', compositionsPath, compositionsText);
            writeAttached('portrait_defaults.ts', portraitPoolsPath, portraitPoolsText);
            writeAttached('FactionEmblems.ts', factionEmblemsPath, factionEmblemsText);
            writeAttached('GeneralCulture.ts', generalCulturePath, generalCultureText);
            writeAttached('GeneralEra.ts', generalEraPath, generalEraText);
            writeAttached('GeneralLifeYears.ts', generalLifeYearsPath, generalLifeYearsText);
            writeAttached('GeneralFirstBattles.ts', firstBattlesPath, firstBattlesText);
            writeAttached('BattlefieldCharacters.ts', battlefieldCharsPath, battlefieldCharsText);
            console.log(`[BatchDelete] ✅ 写入完成 (含 FactionGenerals/GeneralSkills + ${dirtyAttached.size} 附带表)`);
        } catch (err: any) {
            console.log(`[BatchDelete] ❌ 写入失败: ${err.message}`);
            for (const r of results) r.ok = false;
            results.push({ target: 'WRITE_FAIL', file: '?', ok: false, error: err.message });
        }
    } else {
        console.log('[BatchDelete] ❌ 有失败操作, 跳过所有写入');
        results.push({ target: '(skip write)', file: 'all', ok: false, error: '存在失败操作, 已跳过所有写入' });
    }
    return results;
}

/**
 * [2026-05-30] 删 VectorRoadData.ts 中引用指定城 ID 的所有道路
 * 逐 feature block 扫描, 检测 startConnection / endConnection 是否引用
 * 返回 { newText, deletedCount }
 */
function serverDeleteRoadsByCity(text: string, cityId: string): { newText: string; deletedCount: number } {
    if (!cityId) return { newText: text, deletedCount: 0 };

    const lines = text.split('\n');
    const outLines: string[] = [];
    let deletedCount = 0;

    // 状态机: 跟踪是否在 feature block 内
    let inBlock = false;
    let blockLines: string[] = [];
    let blockBraceDepth = 0;

    const refStart = `startConnection: "${cityId}"`;
    const refStart2 = `startConnection: '${cityId}'`;
    const refEnd = `endConnection: "${cityId}"`;
    const refEnd2 = `endConnection: '${cityId}'`;

    for (const line of lines) {
        if (!inBlock) {
            // feature block 开始: 行匹配 `^\s*\{$` (单独的 { 行)
            if (/^\s*\{\s*$/.test(line)) {
                inBlock = true;
                blockLines = [line];
                blockBraceDepth = 1;
            } else {
                outLines.push(line);
            }
        } else {
            blockLines.push(line);
            // 统计该行的 { 和 } 净变化
            for (const c of line) {
                if (c === '{') blockBraceDepth++;
                else if (c === '}') blockBraceDepth--;
            }
            if (blockBraceDepth === 0) {
                // block 结束 → 检查是否引用待删城
                const blockText = blockLines.join('\n');
                const referenced =
                    blockText.includes(refStart) || blockText.includes(refStart2) ||
                    blockText.includes(refEnd) || blockText.includes(refEnd2);
                if (referenced) {
                    deletedCount++;
                    // 不加入 outLines (跳过整块, 含末尾 `}` 和 `},`)
                } else {
                    outLines.push(...blockLines);
                }
                inBlock = false;
                blockLines = [];
            }
        }
    }

    return { newText: outLines.join('\n'), deletedCount };
}

interface ProximityCity {
    name: string;
    km: number;
}

/** 检查新据点是否与已有据点间距 >= 40km */
function serverCheckProximity(citiesText: string, lat: number, lng: number, excludeId: string): ProximityCity[] {
    const issues: ProximityCity[] = [];
    const lines = citiesText.split('\n');

    // 简易解析：逐行找 { id: 'xxx', 并提取坐标
    let currentBlock = '';
    for (const line of lines) {
        currentBlock += line + '\n';
        if (line.includes('id:')) {
            // 开始新的块
            currentBlock = line + '\n';
        }
        if (line.includes('},') || line.includes('}\n')) {
            // 块结束，解析
            const idMatch = currentBlock.match(/id:\s*'([^']+)'/);
            const nameMatch = currentBlock.match(/name:\s*'([^']+)'/);
            const latMatch = currentBlock.match(/lat:\s*([-\d.]+)/);
            const lngMatch = currentBlock.match(/lng:\s*([-\d.]+)/);

            if (idMatch && nameMatch && latMatch && lngMatch) {
                const id = idMatch[1];
                if (id === excludeId) continue;
                const name = nameMatch[1];
                const cLat = parseFloat(latMatch[1]);
                const cLng = parseFloat(lngMatch[1]);
                const km = haversineKm(lat, lng, cLat, cLng);
                if (km < 40) {
                    issues.push({ name, km });
                }
            }
            currentBlock = '';
        }
    }
    return issues.sort((a, b) => a.km - b.km);
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getBigrams(s: string): string[] {
    const result: string[] = [];
    for (let i = 0; i < s.length - 1; i++) result.push(s[i] + s[i + 1]);
    return result;
}

/** 序列化 FactionCompositions.ts */
/**
 * 增量写回 FactionCompositions.ts —— **只重写真正改动过的势力条目**。
 *
 * 🔴 为什么不能整份重新生成（旧 serverFormatFactionCompositions 的做法）：
 *    这个文件里有大量手写的中文考据注释（势力沿革、每个 slot 的「前卫抗线」「中军强力突破」等），
 *    整份重生成会把它们**一条不剩地抹掉**。2026-08-20 实测：479 行注释一次保存后只剩 1 行。
 *
 * 策略：逐条比对，内容没变的条目**连同它上面的注释原文照搬**；改过的只替换代码块、保留块前注释；
 *      编辑器里已删除的条目从文件移除；新增的追加到末尾。
 */
function serverPatchFactionCompositions(prevText: string, compositions: Record<string, any>): string {
    const NL = String.fromCharCode(10);
    // 🔴 [2026-09-15 事故] 编辑器曾提交过一份只剩 1 条的 compositions，
    //    这里照单全收，把 465 条势力归属整表清空（只剩那一条）。
    //    数据表**不许被一次提交砍掉大半** —— 少于现有条目 70% 直接拒绝，宁可保存失败。
    const prevCount = (prevText.match(/legionName:/g) || []).length;
    const nextCount = Object.values(compositions).filter((c: any) => c && c.legionName).length;
    if (prevCount >= 20 && nextCount < prevCount * 0.7) {
        throw new Error(
            '保存被拒绝：提交了 ' + nextCount + ' 条势力归属，而文件里现有 ' + prevCount
            + ' 条，差太多（疑似前端状态丢失）。已保护原文件不动。',
        );
    }
    const headIdx = prevText.indexOf('export const FACTION_COMPOSITIONS');
    if (headIdx < 0) return serverFormatFactionCompositions(compositions);
    const braceIdx = prevText.indexOf('{', headIdx);
    if (braceIdx < 0) return serverFormatFactionCompositions(compositions);

    const renderEntry = (fid: string, comp: any): string => {
        const out: string[] = [];
        // 🔴 [2026-09-14] 势力表只存指针。这里原来还写 formationMode + slots，
        //    于是编辑器每保存一次就把已删掉的 460 份编制副本整批写回来。
        out.push('    ' + JSON.stringify(fid) + ': {');
        out.push('        legionName: ' + JSON.stringify(comp.legionName) + ',');
        if (comp.legionType) out.push('        legionType: ' + JSON.stringify(comp.legionType) + ',');
        if (comp.navalFormation && comp.navalFormation !== 'auto') {
            out.push('        navalFormation: ' + JSON.stringify(comp.navalFormation) + ',');
        }
        out.push('    },');
        return out.join(NL);
    };

    /** 把一个条目的原文解析成可比较的形状（判断有没有真的改过） */
    const parseEntry = (text: string): any | null => {
        const ln = /legionName:\s*['"]([^'"]*)['"]/.exec(text);
        if (!ln) return null;
        const nf = /navalFormation:\s*['"]([^'"]+)['"]/.exec(text);
        const lt = /legionType:\s*['"]([^'"]+)['"]/.exec(text);
        return { legionName: ln[1], legionType: lt ? lt[1] : '', navalFormation: nf ? nf[1] : 'auto' };
    };

    const sameEntry = (a: any, b: any): boolean => {
        if (!a || !b) return false;
        if ((a.legionName || '') !== (b.legionName || '')) return false;
        if ((a.legionType || '') !== (b.legionType || '')) return false;
        if ((a.navalFormation || 'auto') !== (b.navalFormation || 'auto')) return false;
        return true;
    };

    // 扫描现有条目：括号配对定位每个 "fid": { ... },
    const body = prevText.slice(braceIdx + 1);
    const entries: { fid: string; text: string }[] = [];
    const keyRe = /(^|\n)[ \t]*["']?([A-Za-z0-9_]+)["']?\s*:\s*\{/g;
    let km: RegExpExecArray | null;
    while ((km = keyRe.exec(body)) !== null) {
        const fid = km[2];
        const openIdx = body.indexOf('{', km.index + km[1].length);
        let depth = 0, i = openIdx;
        for (; i < body.length; i++) {
            const ch = body[i];
            if (ch === '{') depth++;
            else if (ch === '}') { depth--; if (depth === 0) { i++; break; } }
        }
        if (body[i] === ',') i++;
        // 🔴 起点往前吃掉紧邻其上的注释行，否则重组时这些注释会整批消失（抹注释的同一个坑）
        let lineStart = km.index + km[1].length;
        while (lineStart > 0) {
            const prevNl = body.lastIndexOf(NL, lineStart - 2);
            const prevLine = body.slice(prevNl + 1, lineStart - 1);
            if (/^[ \t]*(\/\/|\*|\/\*)/.test(prevLine)) lineStart = prevNl + 1;
            else break;
        }
        entries.push({ fid, text: body.slice(lineStart, i) });
        keyRe.lastIndex = i;
    }

    const seen = new Set<string>();
    const pieces: string[] = [];
    for (const e of entries) {
        const comp = compositions[e.fid];
        seen.add(e.fid);
        if (!comp || !comp.legionName) continue;                     // 没挂军团 → 不写回
        if (sameEntry(parseEntry(e.text), comp)) {
            pieces.push(e.text.replace(/\s+$/, ''));                 // 没改 → 原文照搬，注释全保
        } else {
            const lead = /^((?:[ \t]*(?:\/\/[^\n]*|\/\*[\s\S]*?\*\/)[ \t]*\n)*)/.exec(e.text);
            pieces.push((lead && lead[1] ? lead[1] : '') + renderEntry(e.fid, comp));
        }
    }
    for (const [fid, comp] of Object.entries(compositions)) {
        if (seen.has(fid)) continue;
        if (!comp || !(comp as any).legionName) continue;
        pieces.push(renderEntry(fid, comp as any));
    }

    return prevText.slice(0, braceIdx + 1) + NL + pieces.join(NL) + NL + '};' + NL;
}

function serverFormatFactionCompositions(compositions: Record<string, any>): string {
    const lines: string[] = [];
    lines.push(`/**`);
    lines.push(` * 势力军团归属表 (Faction Legion Assignments)`);
    lines.push(` * 由独立军团编辑器 (http://localhost:5173/legion-editor.html) 生成与维护。`);
    lines.push(` *`);
    lines.push(` * 🔴 [2026-09-14 主人定] 本表**只存指针，不存编制**：一条只回答「这个势力挂哪支军团」。`);
    lines.push(` *   编制在三层军团表里，一支军团一份：`);
    lines.push(` *     一级 16 母体 → CultureFormations.ts 的 BASE_16_TIERS_MAP`);
    lines.push(` *     二级 62 文明 → level2Civ62Legions.ts`);
    lines.push(` *     三级 145 自建 → level3CustomLegions.ts`);
    lines.push(` *   不许再往这里写 slots / formationMode。`);
    lines.push(` */`);
    lines.push(``);
    lines.push(`import type { NavalFormationMode } from '../types/CultureFormations';`);
    lines.push(``);
    lines.push(`export interface CustomFactionLegion {`);
    lines.push(`    legionName?: string;`);
    lines.push(`    legionType?: 'region' | 'sub';`);
    lines.push(`    navalFormation?: NavalFormationMode;`);
    lines.push(`}`);
    lines.push(``);
    lines.push(`export const FACTION_COMPOSITIONS: Record<string, CustomFactionLegion> = {`);
    // 🔴 [2026-09-14 主人定「谁让你各存了，给我删了」] 势力表**只写指针**。
    //    编制一律写进三层军团表；这里再写一次就是把副本又造回来。
    for (const [fid, comp] of Object.entries(compositions)) {
        if (!comp || !comp.legionName) continue;
        lines.push(`    ${JSON.stringify(fid)}: {`);
        lines.push(`        legionName: ${JSON.stringify(comp.legionName)},`);
        if (comp.legionType) lines.push(`        legionType: ${JSON.stringify(comp.legionType)},`);
        if (comp.navalFormation && comp.navalFormation !== 'auto') {
            lines.push(`        navalFormation: ${JSON.stringify(comp.navalFormation)},`);
        }
        lines.push(`    },`);
    }
    lines.push(`};`);
    lines.push(``);
    return lines.join('\n');
}


/**
 * 🔴 [2026-09-14 主人定「文化表全部清除」] 按**军团名**把编制写进它自己的表：
 *   一级 16 母体 → `src/types/CultureFormations.ts` 的 `XXX_BASE_TIERS` + `BASE_16_TIERS_MAP`
 *   二级 62 文明 → `src/data/level2Civ62Legions.ts`
 *   三级 自建   → `src/data/level3CustomLegions.ts`
 * 原来是往 `CULTURE_TIERS_MAP` / `CULTURE_FORMATION_MODE` 里按文化区写，
 * 那两张表（连同 183 个 `XXX_TIERS`）已整体删除，再往那儿写就是写进空气。
 */

/**
 * 🔴 [2026-09-14 主人报障「点了保存还是出错：UNKNOWN: unknown error, open ...CultureFormations.ts」]
 *
 * Windows 上这不是代码逻辑错，是**文件正被别的进程占着**：保存写盘 → Vite 的文件监听
 * 立刻回读这个文件做 HMR（外加 Windows Defender 实时扫描、编辑器/备份进程），
 * 与我们紧接着的第二次写撞在同一瞬间，`open()` 就报 `UNKNOWN` / `EBUSY` / `EPERM`。
 * 文件越大、被 import 的地方越多，撞上的概率越高 —— 所以只有这个文件天天犯。
 *
 * 两手都要：
 *   ① **写临时文件再 rename**：rename 在同盘是原子操作，绝不会留下写了一半的源码。
 *   ② **撞上就重试**：退让 40/80/120…ms，最多 8 次，把瞬时占用扛过去。
 */
function safeWriteFileSync(filePath: string, text: string): void {
    const tmp = filePath + '.tmp' + process.pid;
    const transient = new Set(['UNKNOWN', 'EBUSY', 'EPERM', 'EACCES', 'EEXIST']);
    let lastErr: any = null;
    for (let attempt = 0; attempt < 8; attempt++) {
        try {
            fs.writeFileSync(tmp, text, 'utf-8');
            fs.renameSync(tmp, filePath);
            return;
        } catch (err: any) {
            lastErr = err;
            try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch { /* ignore */ }
            if (!transient.has(err?.code)) break;
            const until = Date.now() + 40 * (attempt + 1);
            while (Date.now() < until) { /* 同步退让：中间件里不能 await */ }
        }
    }
    // 🔴 [2026-10-26 实测] 大文件刚写完，Vite/索引器正在读它时，Windows 上「临时文件改名覆盖」会一直 EPERM
    //    （读者没开共享删除权限）；但直接覆写内容是允许的 → 改名路线失败后退一步直接写原文件。
    if (transient.has(lastErr?.code)) {
        for (let attempt = 0; attempt < 6; attempt++) {
            try {
                fs.writeFileSync(filePath, text, 'utf-8');
                return;
            } catch (err: any) {
                lastErr = err;
                if (!transient.has(err?.code)) break;
                const until = Date.now() + 150 * (attempt + 1);
                while (Date.now() < until) { /* 同步退让 */ }
            }
        }
    }
    throw new Error('写入 ' + path.basename(filePath) + ' 失败（文件被占用，已重试 8 次）：' + (lastErr?.message ?? lastErr));
}

/**
 * 🔴 [2026-10-26 主人报障「怎么老提示错误……把程序一起修好」]
 *    攻城武器发放表（SiegeWeaponsByCulture.ts）按**军团名**查，编辑器「检查军团命名」⑤ 要求每支二级/三级军团都有一条。
 *    原来新建军团不写这张表 → 每新建一支就报一次「没有攻城配置」。这里补上：
 *    · 新建：照抄归属军团的那条配置（父级是二级就抄同名键；父级是一级母体就抄「母体名_时代」键，时代按新军团名前缀）。
 *    · 删除：顺手删掉它那条，免得表里留下没人用的键。
 *    返回是否改了文件；找不到可抄的配置时不写、返回 false（编辑器检查会照常提示）。
 */
function serverSyncLegionSiege(op: 'create' | 'delete', legionName: string, parentLegion?: string): boolean {
    const ps = path.resolve(__dirname, 'src/data/SiegeWeaponsByCulture.ts');
    const text = safeReadFileSync(ps);
    const keyLine = (name: string) => "    '" + name + "': {";
    const blockOf = (name: string): { start: number; end: number } | null => {
        const start = text.indexOf(keyLine(name));
        if (start < 0) return null;
        const close = text.indexOf('\n    },', start);
        if (close < 0) return null;
        let end = close + '\n    },'.length;
        if (text[end] === '\r') end++;
        if (text[end] === '\n') end++;
        return { start, end };
    };
    if (op === 'delete') {
        const b = blockOf(legionName);
        if (!b) return false;
        safeWriteFileSync(ps, text.slice(0, b.start) + text.slice(b.end));
        return true;
    }
    if (blockOf(legionName)) return false;
    const AGE: Record<string, string> = { 古典时代: 'antiquity', 封建时代: 'feudal', 城堡时代: 'castle', 帝国时代: 'imperial' };
    const age = Object.entries(AGE).find(([k]) => legionName.startsWith(k))?.[1];
    const src = (parentLegion && blockOf(parentLegion)) || (parentLegion && age && blockOf(parentLegion + '_' + age)) || null;
    if (!src) return false;
    const srcText = text.slice(src.start, src.end);
    const copy = keyLine(legionName) + srcText.slice(srcText.indexOf('\n'));
    safeWriteFileSync(ps, text.slice(0, src.start) + copy + text.slice(src.start));
    return true;
}

/** 同理，读也可能撞上占用 */
function safeReadFileSync(filePath: string): string {
    const transient = new Set(['UNKNOWN', 'EBUSY', 'EPERM', 'EACCES']);
    let lastErr: any = null;
    for (let attempt = 0; attempt < 8; attempt++) {
        try {
            return fs.readFileSync(filePath, 'utf-8');
        } catch (err: any) {
            lastErr = err;
            if (!transient.has(err?.code)) break;
            const until = Date.now() + 40 * (attempt + 1);
            while (Date.now() < until) { /* 同步退让 */ }
        }
    }
    throw new Error('读取 ' + path.basename(filePath) + ' 失败（文件被占用，已重试 8 次）：' + (lastErr?.message ?? lastErr));
}

const BASE_16_LEGION_TO_REGION: Record<string, string> = {
    东亚军团: 'CENTRAL', 中亚军团: 'STEPPE', 印度军团: 'INDIA', 西欧军团: 'GERMANIC',
    普鲁军团: 'PURU', 中东军团: 'ORIE', 地中海军团: 'LATIN', 东北欧军团: 'SLAVIC',
    东南欧军团: 'EAST', 波斯军团: 'PERSIAN', 东南亚军团: 'MALAY', 希腊军团: 'GREEK',
    色雷斯军团: 'THRACIAN', 安第斯军团: 'ANDE', 中美军团: 'AMERICA', 非洲军团: 'AFRICA',
};

function serverSlotLines(slots: any[], indent: string): string {
    return slots.map((s: any) => indent + '{ type: ' + JSON.stringify(s.type).replace(/"/g, "'") + ', count: ' + s.count + ' },').join('\n');
}

/** 找到 fromIdx 之后第一个 `slots: [ ... ]` 的方括号范围 */
function serverFindSlotsArray(text: string, fromIdx: number): { open: number; close: number } | null {
    const sAt = text.indexOf('slots: [', fromIdx);
    if (sAt < 0) return null;
    const open = text.indexOf('[', sAt);
    let depth = 0;
    for (let j = open; j < text.length; j++) {
        if (text[j] === '[') depth++;
        else if (text[j] === ']') { depth--; if (depth === 0) return { open, close: j }; }
    }
    return null;
}

/** 在 name/slots 型条目表（level2 / level3）里替换某支军团的编制；未命中返回 null */
function serverReplaceLegionEntry(
    text: string,
    legionName: string,
    slots: any[],
    mode?: string,
    commanderUnit?: string | null,
): string | null {
    const at = text.indexOf("name: '" + legionName + "'");
    if (at < 0) return null;
    const range = serverFindSlotsArray(text, at);
    if (!range) return null;
    let out = text.slice(0, range.open + 1) + '\n' + serverSlotLines(slots, '            ') + '\n        ' + text.slice(range.close);
    if (mode) {
        const headEnd = out.indexOf('slots: [', at);
        const head = out.slice(at, headEnd);
        out = out.slice(0, at) + head.replace(/formationMode:\s*'[a-z_]+'/, "formationMode: '" + mode + "'") + out.slice(headEnd);
    }
    if (commanderUnit !== undefined) {
        const nextName = out.indexOf("name: '", at + 1);
        const cmdAt = out.indexOf("commanderUnit: '", at);
        const hasCmd = cmdAt >= 0 && (nextName < 0 || cmdAt < nextName);
        const trimmed = typeof commanderUnit === 'string' ? commanderUnit.trim() : '';
        if (trimmed) {
            if (hasCmd) {
                const valueStart = cmdAt + "commanderUnit: '".length;
                const valueEnd = out.indexOf("'", valueStart);
                if (valueEnd > 0) {
                    out = out.slice(0, valueStart) + trimmed + out.slice(valueEnd);
                }
            } else {
                const shipAt = out.indexOf("shipId: '", at);
                if (shipAt >= 0 && (nextName < 0 || shipAt < nextName)) {
                    const lineEnd = out.indexOf('\n', shipAt);
                    if (lineEnd > 0) {
                        const nl = out[lineEnd - 1] === '\r' ? '\r\n' : '\n';
                        out = out.slice(0, lineEnd + 1) + "        commanderUnit: '" + trimmed + "'," + nl + out.slice(lineEnd + 1);
                    }
                }
            }
        } else if (hasCmd) {
            const lineStart = out.lastIndexOf('\n', cmdAt) + 1;
            const lineEnd = out.indexOf('\n', cmdAt);
            if (lineEnd > 0) {
                out = out.slice(0, lineStart) + out.slice(lineEnd + 1);
            }
        }
    }
    return out;
}

/** 只替换一支军团的战船 shipId（二级 62 / 三级表；一级 16 母体的 shipId 在 BASE_16_TIERS_MAP，另走） */
function serverReplaceLegionShip(text: string, legionName: string, shipId: string): string | null {
    const at = text.indexOf("name: '" + legionName + "'");
    if (at < 0) return null;
    const shipAt = text.indexOf("shipId: '", at);
    if (shipAt < 0) return null;
    const nextName = text.indexOf("name: '", at + 1);
    if (nextName > 0 && shipAt > nextName) return null; // shipId 落在下一条军团，不属于本军团
    const valueStart = shipAt + "shipId: '".length;
    const valueEnd = text.indexOf("'", valueStart);
    if (valueEnd < 0) return null;
    return text.slice(0, valueStart) + shipId + text.slice(valueEnd);
}

/** 一级 16 母体的战船 shipId 在 CultureFormations.ts 的 BASE_16_TIERS_MAP */
function serverReplaceBase16Ship(text: string, region: string, shipId: string): string | null {
    const at = text.indexOf('    ' + region + ': {');
    if (at < 0) return null;
    const shipAt = text.indexOf("shipId: '", at);
    if (shipAt < 0) return null;
    const nextEntry = text.indexOf('\n    ', at + 1);
    if (nextEntry > 0 && shipAt > nextEntry) return null;
    const valueStart = shipAt + "shipId: '".length;
    const valueEnd = text.indexOf("'", valueStart);
    if (valueEnd < 0) return null;
    return text.slice(0, valueStart) + shipId + text.slice(valueEnd);
}


/**
 * 势力归属**单条**写入 `FactionCompositions.ts`：
 *   legionName 有值 → 改写/插入这一条；null → 删掉这一条（回落跟随文化区）。
 * 只动目标那一条的文本区间，其余原样保留（注释也保留）。
 */
function serverWriteOneFactionLegion(
    text: string,
    factionId: string,
    legionName: string | null,
    legionType?: string,
): string {
    const key = JSON.stringify(factionId) + ': {';
    const at = text.indexOf(key);

    const render = (): string => {
        const lines = ['    ' + JSON.stringify(factionId) + ': {'];
        lines.push('        legionName: ' + JSON.stringify(legionName) + ',');
        if (legionType) lines.push('        legionType: ' + JSON.stringify(legionType) + ',');
        lines.push('    },');
        return lines.join(String.fromCharCode(10));
    };

    if (at < 0) {
        if (legionName == null) return text;                       // 本来就没有，删了等于没删
        const head = text.indexOf('export const FACTION_COMPOSITIONS');
        const brace = text.indexOf('{', head);
        if (brace < 0) throw new Error('FactionCompositions.ts 结构异常');
        const NL = String.fromCharCode(10);
        return text.slice(0, brace + 1) + NL + render() + text.slice(brace + 1);
    }

    const open = text.indexOf('{', at);
    let depth = 0, end = -1;
    for (let j = open; j < text.length; j++) {
        if (text[j] === '{') depth++;
        else if (text[j] === '}') { depth--; if (depth === 0) { end = j; break; } }
    }
    if (end < 0) throw new Error('势力 ' + factionId + ' 条目边界解析失败');
    let tail = end + 1;
    if (text[tail] === ',') tail++;
    let headStart = at;
    while (headStart > 0 && (text[headStart - 1] === ' ' || text[headStart - 1] === '\t')) headStart--;

    if (legionName == null) {
        let cut = tail;
        while (text[cut] === '\r' || text[cut] === '\n') cut++;
        return text.slice(0, headStart) + text.slice(cut);
    }
    return text.slice(0, headStart) + render() + text.slice(tail);
}

/** 保存一支军团的编制；军团名不在三层表里就在**三级表**新建一条。返回被改动的文件路径 */
function serverSaveOrCreateLegion(legionName: string, slots: any[], mode?: string, commanderUnit?: string | null): string {
    try {
        const r = serverSaveLegionComposition(legionName, slots, mode, undefined, commanderUnit);
        // 🔴 [2026-09-15 修] 一级 16 母体那条分支**不自己写盘**（为了避免两次写同一个文件），
        //    它把改好的文本回给调用方。这里原来只取 .file 就返回了，文本被丢掉 ——
        //    于是保存一级文化军团时接口返回 ok，实际上一个字也没写进去。
        if (r.cultureFormationsText != null) {
            safeWriteFileSync(path.resolve(__dirname, 'src/types/CultureFormations.ts'), r.cultureFormationsText);
        }
        return r.file;
    } catch (err: any) {
        if (!String(err?.message ?? '').includes('不在一级16')) throw err;
    }
    const p = path.resolve(__dirname, 'src/data/level3CustomLegions.ts');
    const text = safeReadFileSync(p);
    const tail = '];';
    const at = text.lastIndexOf(tail, text.indexOf('export const LEVEL_3_LEGION_MAP'));
    if (at < 0) throw new Error('level3CustomLegions.ts 结构异常，无法新建军团');
    const cmdTrimmed = typeof commanderUnit === 'string' ? commanderUnit.trim() : '';
    const entry = [
        '    {',
        "        name: '" + legionName + "',",
        "        formationMode: '" + (mode || 'square') + "',",
        '        slots: [',
        serverSlotLines(slots, '            '),
        '        ],',
        '        regions: [],',
        ...(cmdTrimmed ? ["        commanderUnit: '" + cmdTrimmed + "',"] : []),
        '    },',
    ].join('\n') + '\n';
    safeWriteFileSync(p, text.slice(0, at) + entry + text.slice(at));
    return p;
}

/** 保存一支军团的编制（自动判层）。一级母体落在 CultureFormations.ts 上，
 *  为了不和随后的「指针更新」两次写同一个文件（正是 UNKNOWN 报错的来源），
 *  这一分支**不自己写盘**，而是把改好的文本回给调用方合并成一次写。 */
function serverSaveLegionComposition(
    legionName: string,
    slots: any[],
    mode?: string,
    cultureFormationsText?: string,
    commanderUnit?: string | null,
): { file: string; cultureFormationsText?: string } {
    const region = BASE_16_LEGION_TO_REGION[legionName];
    if (region) {
        const p = path.resolve(__dirname, 'src/types/CultureFormations.ts');
        let text = cultureFormationsText ?? safeReadFileSync(p);
        const at = text.indexOf('export const ' + region + '_BASE_TIERS: CompositionTier[] = [');
        if (at < 0) throw new Error('一级母体军团 ' + legionName + ' 找不到 ' + region + '_BASE_TIERS');
        const range = serverFindSlotsArray(text, at);
        if (!range) throw new Error(region + '_BASE_TIERS 的 slots 解析失败');
        text = text.slice(0, range.open + 1) + '\n' + serverSlotLines(slots, '        ') + '\n    ' + text.slice(range.close);
        if (mode || commanderUnit !== undefined) {
            const mapAt = text.indexOf('BASE_16_TIERS_MAP');
            const entryAt = text.indexOf('    ' + region + ': {', mapAt);
            if (entryAt > 0) {
                const endAt = text.indexOf('},', entryAt);
                let seg = text.slice(entryAt, endAt);
                if (mode) {
                    seg = seg.replace(/formationMode:\s*'[a-z_]+'/, "formationMode: '" + mode + "'");
                }
                if (commanderUnit !== undefined) {
                    const trimmed = typeof commanderUnit === 'string' ? commanderUnit.trim() : '';
                    const hasCmd = /commanderUnit:\s*'[^']*'/.test(seg);
                    if (trimmed) {
                        if (hasCmd) {
                            seg = seg.replace(/commanderUnit:\s*'[^']*'/, "commanderUnit: '" + trimmed + "'");
                        } else {
                            const nl = text.includes('\r\n') ? '\r\n' : '\n';
                            seg = seg.replace(/(\s*)$/, nl + "        commanderUnit: '" + trimmed + "',$1");
                        }
                    } else if (hasCmd) {
                        seg = seg.replace(/\r?\n\s*commanderUnit:\s*'[^']*',?/, '');
                    }
                }
                text = text.slice(0, entryAt) + seg + text.slice(endAt);
            }
        }
        return { file: p, cultureFormationsText: text };
    }
    for (const rel of ['src/data/level2Civ62Legions.ts', 'src/data/level3CustomLegions.ts']) {
        const p = path.resolve(__dirname, rel);
        const out = serverReplaceLegionEntry(safeReadFileSync(p), legionName, slots, mode, commanderUnit);
        if (out) { safeWriteFileSync(p, out); return { file: p }; }
    }
    throw new Error('军团【' + legionName + '】不在一级16 / 二级62 / 三级表里，无法保存编制');
}

/** 
 * [NEW] Replace a tier block in CultureFormations.ts 
 */
function serverReplaceTierBlock(text: string, culture: string, newSlots: any[]): string {
    return replaceCultureSlots(text, culture, newSlots);
}

function serverReplaceCultureLegionName(text: string, culture: string, name: string): string {
    return replaceCultureValue(text, 'CULTURE_LEGION_NAMES', culture, name);
}

function serverReplaceFormationMode(text: string, culture: string, mode: string): string {
    return replaceCultureValue(text, 'CULTURE_FORMATION_MODE', culture, mode);
}

/** 从 portrait_adjust.ts 解析 DEFAULT_PORTRAIT_ADJUST 对象 */
function serverParsePortraitAdjustExport(text: string): {
    folders?: Record<string, unknown>;
    images?: Record<string, unknown>;
    folderGuides?: Record<string, unknown>;
} {
    const marker = 'export const DEFAULT_PORTRAIT_ADJUST: PortraitAdjustData = ';
    const start = text.indexOf(marker);
    if (start === -1) throw new Error('DEFAULT_PORTRAIT_ADJUST not found');

    const open = text.indexOf('{', start);
    if (open === -1) throw new Error('DEFAULT_PORTRAIT_ADJUST object not found');

    let depth = 0;
    let end = -1;
    for (let i = open; i < text.length; i++) {
        if (text[i] === '{') depth++;
        else if (text[i] === '}') {
            depth--;
            if (depth === 0) {
                end = i + 1;
                break;
            }
        }
    }
    if (end === -1) throw new Error('Unclosed DEFAULT_PORTRAIT_ADJUST object');

    const objText = text.slice(open, end);
    return new Function(`return (${objText});`)() as {
        folders?: Record<string, unknown>;
        images?: Record<string, unknown>;
        folderGuides?: Record<string, unknown>;
    };
}

/** 将调校数据写回 portrait_adjust.ts（保留文件头注释与类型导出；F2 脸椭圆常量在 PortraitAdjust.ts） */
function serverFormatPortraitAdjustFile(data: {
    folders?: Record<string, unknown>;
    images?: Record<string, unknown>;
    folderGuides?: Record<string, unknown>;
}): string {
    const normalized = {
        folders: data.folders ?? {},
        images: data.images ?? {},
        folderGuides: data.folderGuides ?? {},
    };

    const body = JSON.stringify(normalized, null, 4);

    return `/**
 * 立绘显示调校：文件夹默认 + 单张覆盖 + 调校尺（样片/标线）
 * 由 PortraitTuner（/portrait-tuner.html）与游戏内 F2 校正器共同维护（均按立绘自身路径存单张覆盖）。
 * 读取见 PortraitAdjust.ts#resolvePortraitAdjust：自身路径 → canonical 兜底 → 文件夹默认。
 *
 * folders 键示例："/assets/daming/"
 * images 键示例："/assets/daming/daming (1).png"
 */
export interface PortraitAdjustValues {
    /** 相对缩放，默认 1 */
    scale?: number;
    /** 水平偏移（设计 px，CombatUI 会乘 COMBAT_UI_SCALE） */
    offsetX?: number;
    /** 垂直偏移（设计 px，正值向下） */
    offsetY?: number;
}

/** 全局默认：胸线水平位置（画布归一化 0–1，左→右） */
export const PORTRAIT_GUIDE_DEFAULT_CHEST_LINE_X = 0.5;
/** 全局默认：眼线垂直位置（画布归一化 0–1，顶→底） */
export const PORTRAIT_GUIDE_DEFAULT_EYE_LINE_Y = 0.24;

/** 调校工具专用：样片 + 眼线/胸线（CombatUI 不读取） */
export interface PortraitFolderGuide {
    /** 样片路径 */
    samplePath: string;
    /** 眼线 Y：768×1024 画布归一化 0–1（顶→底） */
    eyeLineY: number;
    /** 胸线 X：画布归一化 0–1（左→右） */
    chestLineX: number;
}

/** 文件夹未配置 guide 时的默认值 */
export const PORTRAIT_GUIDE_DEFAULT: PortraitFolderGuide = {
    samplePath: '',
    eyeLineY: PORTRAIT_GUIDE_DEFAULT_EYE_LINE_Y,
    chestLineX: PORTRAIT_GUIDE_DEFAULT_CHEST_LINE_X,
};

export interface PortraitAdjustData {
    folders?: Record<string, PortraitAdjustValues>;
    images?: Record<string, PortraitAdjustValues>;
    folderGuides?: Record<string, PortraitFolderGuide>;
}

export const DEFAULT_PORTRAIT_ADJUST: PortraitAdjustData = ${body};
`;
}

/** 立绘 MD5 缓存：按文件 mtimeMs + size 复用，避免每次重载/绑图都把全库 PNG 重新读盘 */
const portraitCatalogHashCache = new Map<string, { mtimeMs: number; size: number; hash: string }>();

/** 扫描 public/assets 生成立绘调校目录（开发服务器专用） */
function serverBuildPortraitCatalog(assetsRoot: string): { folder: string; label: string; images: { path: string; hash: string }[] }[] {
    const EXCLUDED = new Set(['UI', 'avg', 'inbox']);
    const byFolder = new Map<string, { path: string; hash: string }[]>();
    const seenAbs = new Set<string>();

    if (!fs.existsSync(assetsRoot)) return [];

    for (const entry of fs.readdirSync(assetsRoot, { withFileTypes: true })) {
        if (!entry.isDirectory() || EXCLUDED.has(entry.name)) continue;
        const dirPath = path.join(assetsRoot, entry.name);
        const folderKey = `/assets/${entry.name}/`;
        const images: { path: string; hash: string }[] = [];

        for (const file of fs.readdirSync(dirPath)) {
            if (!file.toLowerCase().endsWith('.webp')) continue;
            const fullPath = path.join(dirPath, file);
            seenAbs.add(fullPath);
            let hash = '';
            try {
                const st = fs.statSync(fullPath);
                const cached = portraitCatalogHashCache.get(fullPath);
                if (cached && cached.mtimeMs === st.mtimeMs && cached.size === st.size) {
                    hash = cached.hash;
                } else {
                    hash = crypto.createHash('md5').update(fs.readFileSync(fullPath)).digest('hex');
                    portraitCatalogHashCache.set(fullPath, { mtimeMs: st.mtimeMs, size: st.size, hash });
                }
            } catch (_) { /* ignore */ }
            images.push({ path: `${folderKey}${file}`, hash });
        }

        if (images.length > 0) {
            images.sort((a, b) => a.path.localeCompare(b.path, 'zh-CN'));
            byFolder.set(folderKey, images);
        }
    }

    for (const key of portraitCatalogHashCache.keys()) {
        if (!seenAbs.has(key)) portraitCatalogHashCache.delete(key);
    }

    return Array.from(byFolder.entries())
        .sort(([a], [b]) => a.localeCompare(b, 'zh-CN'))
        .map(([folder, images]) => ({
            folder,
            label: folder.replace('/assets/', '').replace(/\/$/, ''),
            images,
        }));
}

/** F2 选图器：含 inbox 在内的全部立绘夹（开发服；Tuner 仍用 serverBuildPortraitCatalog） */
function serverBuildPortraitPickerCatalog(
    assetsRoot: string,
): { folder: string; label: string; images: string[] }[] {
    const EXCLUDED = new Set(['UI', 'avg']);
    const entries: { folder: string; label: string; images: string[] }[] = [];

    if (!fs.existsSync(assetsRoot)) return [];

    for (const entry of fs.readdirSync(assetsRoot, { withFileTypes: true })) {
        if (!entry.isDirectory() || EXCLUDED.has(entry.name)) continue;
        const dirPath = path.join(assetsRoot, entry.name);
        const folderKey = `/assets/${entry.name}/`;
        const images: string[] = [];

        if (fs.existsSync(dirPath)) {
            for (const file of fs.readdirSync(dirPath)) {
                if (!file.toLowerCase().endsWith('.webp')) continue;
                images.push(`${folderKey}${file}`);
            }
            images.sort((a, b) => a.localeCompare(b, 'zh-CN'));
        }

        entries.push({
            folder: folderKey,
            label: entry.name,
            images,
        });
    }

    entries.sort((a, b) => {
        if (a.folder === '/assets/inbox/') return -1;
        if (b.folder === '/assets/inbox/') return 1;
        return a.label.localeCompare(b.label, 'zh-CN');
    });
    return entries;
}

/** F2 收件箱：待绑定立绘（仅 dev 服，兼容旧 API） */
function serverListPortraitInbox(assetsRoot: string): string[] {
    const row = serverBuildPortraitPickerCatalog(assetsRoot).find((c) => c.folder === '/assets/inbox/');
    return row?.images ?? [];
}

function serverNormalizeAssetFolderWeb(folder: string): string {
    let f = folder.replace(/\\/g, '/').trim();
    if (!f.startsWith('/assets/')) throw new Error(`非法文件夹：${folder}`);
    if (!f.endsWith('/')) f += '/';
    if (!/^\/assets\/[a-z0-9_-]+\/$/i.test(f)) throw new Error(`非法文件夹：${folder}`);
    return f;
}

function serverWebFolderToAbs(publicAssetsRoot: string, folderWeb: string): string {
    const rel = folderWeb.slice('/assets/'.length);
    const abs = path.resolve(publicAssetsRoot, rel);
    if (!abs.startsWith(publicAssetsRoot)) throw new Error('路径越界');
    return abs;
}

function serverWebPathToAbs(publicAssetsRoot: string, webPath: string): string {
    const normalized = webPath.replace(/\\/g, '/').trim();
    if (!normalized.startsWith('/assets/')) {
        throw new Error(`非法立绘路径：${webPath}`);
    }
    const rel = normalized.slice('/assets/'.length);
    const abs = path.resolve(publicAssetsRoot, rel);
    if (!abs.startsWith(publicAssetsRoot)) {
        throw new Error('路径越界');
    }
    return abs;
}

function serverEscapeRegExp(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** 在 FactionGenerals.ts 中按 generalId 更新 portrait 字段 */
function serverUpdateFactionGeneralPortraitFile(
    filePath: string,
    generalId: string,
    portraitPath: string,
): void {
    let text = fs.readFileSync(filePath, 'utf-8');
    const gid = serverEscapeRegExp(generalId);
    const blockRe = new RegExp(
        `(generalId\\s*:\\s*'${gid}'[\\s\\S]*?portrait\\s*:\\s*)'[^']*'`,
        'm',
    );
    if (!blockRe.test(text)) {
        throw new Error(`FactionGenerals.ts 中未找到 generalId: ${generalId}`);
    }
    text = text.replace(blockRe, `$1'${portraitPath}'`);
    serverSafeWriteFileSync(filePath, text);
}

/** 读取 FactionGenerals.ts 中当前绑定的 portrait 路径 */
function serverGetCurrentPortraitPath(filePath: string, generalId: string): string | null {
    const text = fs.readFileSync(filePath, 'utf-8');
    const gid = serverEscapeRegExp(generalId);
    const re = new RegExp(
        `generalId\\s*:\\s*'${gid}'[\\s\\S]*?portrait\\s*:\\s*'([^']*)'`,
        'm',
    );
    const m = text.match(re);
    return m?.[1] ?? null;
}

// 立绘分类改名的口径与 tools/rename_duplicate_idle_portraits.mjs 保持一致：
//   未引用 + 全库有同图（同夹/跨夹都算）→ __多余__；全库独一无二 → __闲置__
//   （2026-10-21 主人令：__暂留__ 与 __多余__ 合并，不再区分文件夹）
const PORTRAIT_SCAN_EXCLUDE_TOP = new Set(['avg', 'bgm_backup', 'inbox']);

/** 遍历 public/assets 下参与比对的立绘（排除 avg/bgm_backup/inbox 与 _prev_ 备份） */
function serverForEachPortraitFile(
    publicAssetsRoot: string,
    fn: (folder: string, file: string, abs: string) => void,
): void {
    for (const ent of fs.readdirSync(publicAssetsRoot, { withFileTypes: true })) {
        if (!ent.isDirectory() || PORTRAIT_SCAN_EXCLUDE_TOP.has(ent.name)) continue;
        const dir = path.join(publicAssetsRoot, ent.name);
        for (const f of fs.readdirSync(dir)) {
            if (!/\.webp$/i.test(f)) continue;
            if (/_prev_/i.test(f)) continue; // 备份不算重复来源
            fn(ent.name, f, path.join(dir, f));
        }
    }
}

/**
 * 全库内容重复检测：库内除自己外是否还有另一份字节完全相同的图。
 * 先按文件大小筛（重复必同尺寸），只对同尺寸的少数候选算 SHA-256，1200 张库 ≈ 几十毫秒。
 */
function serverDuplicateScope(
    publicAssetsRoot: string,
    fileAbs: string,
): 'same-folder' | 'cross-folder' | 'none' {
    try {
        const self = path.resolve(fileAbs);
        const selfDir = path.dirname(self);
        const size = fs.statSync(self).size;
        const candidates: Array<{ abs: string; sameFolder: boolean }> = [];
        serverForEachPortraitFile(publicAssetsRoot, (_folder, file, abs) => {
            if (path.resolve(abs) === self) return;
            // 留活口（2026-08-04）：同为 __多余__ 的副本不算"安全副本"——都标多余=主人批量清理时删绝。
            // 只有被引用正本 / __闲置__ / chongfu 对照能兜底，才允许把本张标成可删的 __多余__。
            if (/^__多余__/i.test(file)) return;
            try {
                if (fs.statSync(abs).size === size) {
                    candidates.push({ abs, sameFolder: path.dirname(path.resolve(abs)) === selfDir });
                }
            } catch { /* 扫描期文件消失，忽略 */ }
        });
        if (candidates.length === 0) return 'none';
        const selfSha = crypto.createHash('sha256').update(fs.readFileSync(self)).digest('hex');
        let hasCrossFolder = false;
        for (const candidate of candidates) {
            try {
                const sha = crypto.createHash('sha256').update(fs.readFileSync(candidate.abs)).digest('hex');
                if (sha !== selfSha) continue;
                if (candidate.sameFolder) return 'same-folder';
                hasCrossFolder = true;
            } catch { /* 同上 */ }
        }
        return hasCrossFolder ? 'cross-folder' : 'none';
    } catch (e) {
        console.warn('  ⚠ [BindPortrait] 重复检测失败，按「闲置」处理:', e);
        return 'none';
    }
}

/**
 * 取某夹下一个空闲的 __{前缀}__{夹名}_{NN}.png 名。
 * 编号取全库（同前缀 + 同 token）最大值 +1，保证跨夹不重名——与启动期分类脚本同一口径。
 * 🔴 [2026-10-21 主人令「__暂留__ 和 __多余__ 合并，不再区分文件夹」] 现在只有「多余 / 闲置」两档前缀；
 * NUM_RE 仍认旧 `__暂留__` 名，只为存量编号不撞号（存量会在下次 dev 启动被脚本改名）。
 */
function serverNextClassifiedName(
    publicAssetsRoot: string,
    dirAbs: string,
    prefix: '闲置' | '多余',
): string {
    const token = path.basename(dirAbs);
    const key = `${prefix}|${token.toLowerCase()}`;
    let maxNum = 0;
    const NUM_RE = /^__(闲置|暂留|多余)__(.+)_(\d+)\.webp$/i;
    serverForEachPortraitFile(publicAssetsRoot, (_folder, f) => {
        const m = f.match(NUM_RE);
        if (!m) return;
        if (`${m[1]}|${m[2].toLowerCase()}` !== key) return;
        const n = parseInt(m[3], 10);
        if (n > maxNum) maxNum = n;
    });
    let n = maxNum;
    let name: string;
    do {
        n++;
        name = `__${prefix}__${token}_${String(n).padStart(2, '0')}.webp`;
    } while (fs.existsSync(path.join(dirAbs, name)));
    return name;
}

/**
 * 被顶下来的旧立绘按重复范围分类（2026-10-21 合并后）：
 * 全库还有同图（同夹或跨夹都算）→ __多余__；全库无同图 → __闲置__。
 */
function serverNextDemotedName(publicAssetsRoot: string, dirAbs: string, fileAbs: string): string {
    const scope = serverDuplicateScope(publicAssetsRoot, fileAbs);
    const prefix = scope === 'none' ? '闲置' : '多余';
    return serverNextClassifiedName(publicAssetsRoot, dirAbs, prefix);
}

/** 读 portrait_canonical.ts，把某路径解析成它的内容代表键（无映射则返回自身） */
function serverResolveCanonicalPath(canonicalPath: string, webPath: string): string {
    try {
        if (!fs.existsSync(canonicalPath)) return webPath;
        const text = fs.readFileSync(canonicalPath, 'utf-8');
        const m = text.match(new RegExp(`"${serverEscapeRegExp(webPath)}"\\s*:\\s*"([^"]+)"`));
        return m?.[1] ?? webPath;
    } catch {
        return webPath;
    }
}

/** 缩略图若曾按路径打开立绘，句柄在 sharp 文件缓存里。绑定时先丢掉，否则 Windows 上 rename 一直 EBUSY。 */
function serverReleaseSharpFiles(): void {
    try { sharp.cache({ files: 0 }); } catch { /* ignore */ }
}

function serverTransientFs(e: { code?: string } | null | undefined): boolean {
    return e?.code === 'EBUSY' || e?.code === 'EPERM' || e?.code === 'EACCES' || e?.code === 'UNKNOWN';
}

function serverSpin(ms: number): void {
    const until = Date.now() + ms;
    while (Date.now() < until) { /* 同步退让：中间件里不能 await */ }
}

/**
 * 改名。本进程的 sharp 占着文件时先放句柄再改；
 * 外部程序仍占着则把内容复制到新名字，原文件能删就删。
 */
function serverRenameSafe(from: string, to: string): void {
    let last: { code?: string } | undefined;
    for (let i = 0; i < 8; i++) {
        try {
            fs.renameSync(from, to);
            return;
        } catch (e) {
            last = e as { code?: string };
            if (!serverTransientFs(last)) throw e;
            serverReleaseSharpFiles();
            serverSpin(Math.min(30 * (i + 1), 150));
        }
    }
    fs.writeFileSync(to, fs.readFileSync(from));
    for (let i = 0; i < 6; i++) {
        try {
            fs.unlinkSync(from);
            return;
        } catch (e) {
            const err = e as { code?: string };
            last = err;
            if (err?.code === 'ENOENT') return;
            if (!serverTransientFs(err)) break;
            serverReleaseSharpFiles();
            serverSpin(40 * (i + 1));
        }
    }
    console.warn(`  ⚠️  [BindPortrait] ${path.basename(from)} 仍被占用（${last?.code}），已复制为 ${path.basename(to)}`);
}

/** 把字节写到目标。目标被占时先放 sharp 句柄再覆盖，避免改名失败后绑定中断。 */
function serverWriteReplacing(dest: string, buf: Buffer): void {
    let last: { code?: string; message?: string } | undefined;
    for (let i = 0; i < 8; i++) {
        try {
            fs.writeFileSync(dest, buf);
            return;
        } catch (e) {
            last = e as { code?: string; message?: string };
            if (!serverTransientFs(last)) throw e;
            serverReleaseSharpFiles();
            serverSpin(Math.min(30 * (i + 1), 150));
        }
    }
    throw new Error(
        `无法写入 ${path.basename(dest)}（${last?.code}）：文件被其它程序占用。${last?.message ?? ''}`,
    );
}

/** 认领闲置图时删源文件。删不掉则留下，返回 false（调校键不要跟着迁走）。 */
function serverTryUnlink(file: string): boolean {
    for (let i = 0; i < 6; i++) {
        try {
            fs.unlinkSync(file);
            return true;
        } catch (e) {
            const err = e as { code?: string };
            if (err?.code === 'ENOENT') return true;
            if (!serverTransientFs(err)) return false;
            serverReleaseSharpFiles();
            serverSpin(40 * (i + 1));
        }
    }
    console.warn(`  ⚠️  [BindPortrait] 无法删除 ${path.basename(file)}，副本已留下`);
    return false;
}

/** 绑定：在目标文件夹内写入 {generalId}.png，并写 FactionGenerals.ts（不存在时回退 BattlefieldCharacters.ts） */
function serverBindGeneralPortrait(
    publicAssetsRoot: string,
    factionGeneralsPath: string,
    portraitCanonicalPath: string,
    generalId: string,
    sourceWebPath: string,
    targetFolderWeb?: string,
): { portraitPath: string; generalName: string; targetFolder: string } {
    // 源路径归一化：反斜杠/Windows 路径 → /assets/...（防其它入口传入非法路径）
    sourceWebPath = serverNormalizePortraitPath(sourceWebPath);
    if (!/^[a-z0-9_]+$/i.test(generalId)) {
        throw new Error(`非法 generalId：${generalId}`);
    }

    const battlefieldCharactersPath = path.resolve(path.dirname(factionGeneralsPath), 'BattlefieldCharacters.ts');

    const generalsTextPre = fs.readFileSync(factionGeneralsPath, 'utf-8');
    const inFactionGenerals = new RegExp(`generalId\\s*:\\s*'${serverEscapeRegExp(generalId)}'`).test(generalsTextPre);
    const bfCharsTextPre = !inFactionGenerals && fs.existsSync(battlefieldCharactersPath)
        ? fs.readFileSync(battlefieldCharactersPath, 'utf-8')
        : '';
    const inBattlefieldChars = !inFactionGenerals && Boolean(
        bfCharsTextPre && new RegExp(`generalId\\s*:\\s*'${serverEscapeRegExp(generalId)}'`).test(bfCharsTextPre),
    );

    if (!inFactionGenerals && !inBattlefieldChars) {
        throw new Error(`FactionGenerals.ts 中未找到 generalId: "${generalId}"，拒绝写盘`);
    }

    const srcAbs = serverWebPathToAbs(publicAssetsRoot, sourceWebPath);
    if (!fs.existsSync(srcAbs)) {
        throw new Error(`源文件不存在：${sourceWebPath}`);
    }

    const targetCodePath = inFactionGenerals ? factionGeneralsPath : battlefieldCharactersPath;
    // 写盘预检必须在任何改名之前：下面第 ①②③ 步会把旧立绘改名、把源图认领走，
    // 若等到最后写代码表时才失败，武将就还指着已被改名的旧路径 = 立绘丢失。
    serverAssertWritable(targetCodePath);

    const folderWeb = serverNormalizeAssetFolderWeb(
        targetFolderWeb || sourceWebPath.replace(/\/[^/]+$/i, '/'),
    );
    const folderAbs = serverWebFolderToAbs(publicAssetsRoot, folderWeb);
    fs.mkdirSync(folderAbs, { recursive: true });

    let baseName = generalId;
    let generalName = generalId;
    if (inFactionGenerals) {
        // 文件名 = 「势力key_名字拼音」：兼容单对象与多武将数组两种写法
        const entryMatch = new RegExp(
            `generalId\\s*:\\s*'${serverEscapeRegExp(generalId)}'\\s*,\\s*generalName\\s*:\\s*'([^']*)'`,
        ).exec(generalsTextPre);
        let factionKey = generalId.split('_')[0];
        const generalNameForFile = entryMatch?.[1] ?? '';
        if (entryMatch) {
            const before = generalsTextPre.slice(0, entryMatch.index);
            const fkMatches = [...before.matchAll(/^\s{4}(\w+)\s*:\s*(?:\{|\[)/gm)];
            if (fkMatches.length > 0) {
                factionKey = fkMatches[fkMatches.length - 1][1];
            }
        }
        baseName = generalNameForFile
            ? `${factionKey}_${serverToPinyinId(generalNameForFile)}`
            : generalId;
        generalName = generalNameForFile || generalId;
    } else if (inBattlefieldChars) {
        baseName = generalId;
        const nameMatch = bfCharsTextPre.match(
            new RegExp(`generalId\\s*:\\s*'${serverEscapeRegExp(generalId)}'[\\s\\S]*?generalName\\s*:\\s*'([^']*)'`),
        );
        generalName = nameMatch?.[1] ?? generalId;
    }

    const destAbs = path.join(folderAbs, `${baseName}.webp`);
    const destWeb = `${folderWeb}${baseName}.webp`;

    // 文件改名清单：调校记录（portrait_adjust images 键）随文件新名字迁移，不留孤儿
    const adjustMoves: Array<{ from: string; to: string }> = [];
    if (path.resolve(srcAbs) !== path.resolve(destAbs)) {
        // ① 旧绑定文件（可能在其他文件夹）→ 按同夹/跨夹/独有三档分类改名，不删不丢
        const oldPortraitWeb = serverGetCurrentPortraitPath(targetCodePath, generalId);
        if (oldPortraitWeb && oldPortraitWeb.startsWith('/assets/')) {
            const oldAbs = serverWebPathToAbs(publicAssetsRoot, oldPortraitWeb);
            if (
                fs.existsSync(oldAbs) &&
                path.resolve(oldAbs) !== path.resolve(destAbs) &&
                path.resolve(oldAbs) !== path.resolve(srcAbs)
            ) {
                const oldDir = path.dirname(oldAbs);
                const backupName = serverNextDemotedName(publicAssetsRoot, oldDir, oldAbs);
                serverRenameSafe(oldAbs, path.join(oldDir, backupName));
                adjustMoves.push({ from: oldPortraitWeb, to: oldPortraitWeb.replace(/\/[^/]+$/, '/') + backupName });
                console.log(`  🗂️  [BindPortrait] 旧立绘退役 → ${backupName}`);
            }
        }
        // ② 目标位置已有文件（同文件夹覆盖场景）→ 按内容分类改名（旧图不丢）
        if (fs.existsSync(destAbs)) {
            const backupName = serverNextDemotedName(publicAssetsRoot, folderAbs, destAbs);
            serverRenameSafe(destAbs, path.join(folderAbs, backupName));
            adjustMoves.push({ from: destWeb, to: `${folderWeb}${backupName}` });
            console.log(`  🗂️  [BindPortrait] 目标位置旧立绘退役 → ${backupName}`);
        }
        // ③ 源图内容写入目标（同夹，不跨文化区）。
        //    不靠 rename 盖到旧文件上：旧文件常被缩略图占着，rename 会 EBUSY。
        //    闲置/多余/暂留图写入成功后删源（认领，不留重复）；其它图只复制。
        const claimIdle = /^__(闲置|暂留|多余)__/.test(path.basename(srcAbs));
        serverWriteReplacing(destAbs, fs.readFileSync(srcAbs));
        if (claimIdle && serverTryUnlink(srcAbs)) {
            adjustMoves.push({ from: sourceWebPath, to: destWeb });
        }
    }

    // 绑定后同步 portrait_adjust 调校数据：改名跟随迁移 + 源图调校 → 目标路径（防位置/缩放丢失）
    try {
        const portraitAdjustPath = path.resolve(__dirname, 'src/data/portrait_adjust.ts');
        if (fs.existsSync(portraitAdjustPath)) {
            const adjText = fs.readFileSync(portraitAdjustPath, 'utf-8');
            const adjData = serverParsePortraitAdjustExport(adjText);
            adjData.images = adjData.images ?? {};
            let changed = false;
            // 文件改名（旧图转闲置 / 闲置图认领改名）→ 调校记录跟着新名字走：
            // 以前只复制源图调校，被顶掉的旧图调校留在死路径下成孤儿，下次选用该闲置图时位置丢失
            const migrated = new Set<string>();
            for (const mv of adjustMoves) {
                const v = adjData.images[mv.from];
                if (v === undefined) continue;
                adjData.images[mv.to] = v;
                delete adjData.images[mv.from];
                migrated.add(mv.from);
                changed = true;
                console.log(`  📐 [BindPortrait] 调校随改名迁移: ${mv.from} → ${mv.to}`);
            }
            // 源图自身路径优先；没有则回退到内容代表键 canonical（兼容仅 F2 调过、源非代表的情况）。
            // 源图若已随改名迁移到 destWeb（闲置认领场景），自身值即最优，不再用 canonical 覆盖。
            if (!migrated.has(sourceWebPath)) {
                const srcCanonical = serverResolveCanonicalPath(portraitCanonicalPath, sourceWebPath);
                const srcAdj = adjData.images[sourceWebPath] ?? adjData.images[srcCanonical];
                if (srcAdj !== undefined) {
                    adjData.images[destWeb] = { ...(srcAdj as object) };
                    changed = true;
                    console.log(`  📐 [BindPortrait] 已同步调校数据: ${sourceWebPath} → ${destWeb}`);
                }
            }
            if (changed) {
                const content = serverFormatPortraitAdjustFile(adjData);
                serverSafeWriteFileSync(portraitAdjustPath, content);
            }
        }
    } catch (e) {
        console.warn(`  ⚠ [BindPortrait] 无法同步调校数据:`, e);
    }

    serverUpdateFactionGeneralPortraitFile(targetCodePath, generalId, destWeb);

    // 绑定后清理 canonical 中指向目标文件的旧映射（防旧映射覆盖新绑定）
    serverCleanCanonicalForPortrait(portraitCanonicalPath, destWeb);

    return { portraitPath: destWeb, generalName, targetFolder: folderWeb };
}

/** 清理 portrait_canonical.ts 中 destWeb 作为源键的条目（新绑定后旧映射应失效） */
function serverCleanCanonicalForPortrait(canonicalPath: string, destWeb: string): void {
    if (!fs.existsSync(canonicalPath)) return;
    let text = fs.readFileSync(canonicalPath, 'utf-8');
    const escaped = serverEscapeRegExp(destWeb);
    // 匹配以 destWeb 为源键的 canonical 行并移除
    const re = new RegExp(`\\s*"${escaped}":\\s*"[^"]*",?\\r?\\n`, 'g');
    const before = text.length;
    text = text.replace(re, '');
    if (text.length !== before) {
        fs.writeFileSync(canonicalPath, text, 'utf-8');
        console.log(`  🧹 [BindPortrait] canonical 已清理旧映射: ${destWeb}`);
    }
}

// ============================================================
// [NEW 2026-06-29] 实体批量管理 — 读/写/校验
// ============================================================

// 🔴 [2026-11-07 主人令] 远征番号系统已删，此处同步移除
//   原 REGION_TO_ELITE_FILE（区域 → { ExpeditionLegions 区域文件, EXPEDITION_ELITE_LEGIONS 常量 } 映射表）整表删除：
//   各区域 *ExpeditionLegions.ts 已不存在，精锐番号只写在各武将条目的 eliteName/eliteTier（FactionGenerals）。

/**
 * 🔴 [2026-09-11 主人需求] 据点编辑器：按 id 精确改写 `cities_v2.ts` 里**一座**据点的字段。
 *
 * 设计原则（宁可少写，绝不误伤）：
 *   · **只动传入的字段**；note / buildingStyle / tier / mirror / 将来新增的字段一律原样保留
 *     （不走 batch-import —— 那条路会用 entry 重建整行，会把 buildingStyle 与 note 抹掉）；
 *   · 字段本来就有 → 原地替换；本来没有 → 按固定顺序补在条目末尾；
 *   · 传空串 / null 表示**删除**该字段（mirror=false、region='' 等）；
 *   · **改坐标要先过 50km 邻近检查**（AGENTS §2.1.1 铁律）：不通过就整条不写盘，并回是谁、差多少 km。
 */
function serverSaveCity(payload: {
    id?: string;
    fields?: Record<string, string | number | boolean | null | undefined>;
}): { ok: boolean; changed?: string[]; error?: string } {
    const id = String(payload?.id ?? '').trim();
    const fields = payload?.fields ?? {};
    if (!id) return { ok: false, error: '缺少据点 id' };

    const citiesPath = path.resolve(__dirname, 'src/data/cities_v2.ts');
    const text0 = fs.readFileSync(citiesPath, 'utf-8');
    const idIdx = text0.indexOf(`id: '${id}'`);
    if (idIdx < 0) return { ok: false, error: `cities_v2 里找不到据点 ${id}` };

    // 条目块：city 条目内无嵌套花括号（已实测 note 里也不含 { }），故取最近的一对 {} 即可
    const open = text0.lastIndexOf('{', idIdx);
    const close = text0.indexOf('}', idIdx);
    if (open < 0 || close < 0) return { ok: false, error: `据点 ${id} 条目边界解析失败` };
    let block = text0.slice(open, close + 1);

    // ── 坐标：改动前先做 40km 邻近检查（不含自己）──
    const curLat = parseFloat(block.match(/lat:\s*(-?[\d.]+)/)?.[1] ?? 'NaN');
    const curLng = parseFloat(block.match(/lng:\s*(-?[\d.]+)/)?.[1] ?? 'NaN');
    const newLat = fields.lat !== undefined ? Number(fields.lat) : curLat;
    const newLng = fields.lng !== undefined ? Number(fields.lng) : curLng;
    const moving = (fields.lat !== undefined || fields.lng !== undefined)
        && (Math.abs(newLat - curLat) > 1e-9 || Math.abs(newLng - curLng) > 1e-9);
    if (moving) {
        if (!Number.isFinite(newLat) || !Number.isFinite(newLng)) {
            return { ok: false, error: '坐标非法（必须是数字）' };
        }
        const near = serverCheckProximity(text0, newLat, newLng, id);
        if (near.length) {
            return { ok: false, error: `新坐标距「${near[0].name}」仅 ${near[0].km.toFixed(1)}km（<40km），整条未写盘` };
        }
    }

    const out: string[] = [];
    const esc = (s: string): string => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    /**
     * 在条目末尾**追加**一个字段（`setStr` / `setNum` / `setBool` 三处的「新增」分支共用这一份）。
     *
     * 🔴 [2026-10-03 主人报障「我点了下镜像保存，就多余那个逗号」] 病灶就在这里：
     *    原先三处各自写 `block.replace(/\s*\}$/, ', key: value }')` —— 可 cities_v2 里**多行条目的最后一行常带尾逗号**
     *    （如美山那条 `note: '美山；…制蓬峨驻防',` 后面再接 `}`），于是追加成
     *    `…驻防',` ＋ `, mirror: true }` = **`,,`** → 整份 `cities_v2.ts` 语法坏掉 → Vite 转译 500
     *    → 评估页脚本一行都不执行（页面空白、按钮点了没反应）。**一个标点写坏全站**，就是这么来的。
     * 规矩：追加前**先把 `}` 前那个孤立尾逗号规整掉**，再补 `, key: value`
     *    —— `note: 'x'` 与 `note: 'x',` 两种写法都吃得下，且结果一律是单逗号。
     */
    const appendField = (snippet: string): void => {
        block = block.replace(/,\s*\}$/, ' }').replace(/\s*\}$/, `, ${snippet} }`);
    };
    /** 字符串字段：有则替换，无则追加；值空串或 null => 删除该字段 */
    const setStr = (key: string, raw: unknown): void => {
        if (raw === undefined) return;
        if (raw === null) {
            const re0 = new RegExp(`${key}:\\s*'[^']*'`);
            if (re0.test(block)) {
                block = block.replace(new RegExp(`,\\s*${key}:\\s*'[^']*'`), '')
                    .replace(new RegExp(`${key}:\\s*'[^']*',\\s*`), '');
                out.push(key + '(删除)');
            }
            return;
        }
        const val = String(raw).trim();
        const re = new RegExp(`${key}:\\s*'[^']*'`);
        if (val === '') {
            if (re.test(block)) {
                block = block.replace(new RegExp(`,\\s*${key}:\\s*'[^']*'`), '')
                    .replace(new RegExp(`${key}:\\s*'[^']*',\\s*`), '');
                out.push(key + '(删除)');
            }
            return;
        }
        const next = `${key}: '${esc(val)}'`;
        const hit = block.match(re)?.[0];
        if (hit) {
            if (hit !== next) { block = block.replace(re, next); out.push(key); }
        } else {
            appendField(next);
            out.push(key + '(新增)');
        }
    };
    /** 数值字段：有则替换，无则追加；值空串或 null => 删除 */
    const setNum = (key: string, raw: unknown): void => {
        if (raw === undefined) return;
        if (raw === null) {
            const re0 = new RegExp(`,\\s*${key}:\\s*-?[\\d.]+`);
            if (re0.test(block)) { block = block.replace(re0, ''); out.push(key + '(删除)'); }
            return;
        }
        const s = String(raw).trim();
        if (s === '') {
            const re = new RegExp(`,\\s*${key}:\\s*-?[\\d.]+`);
            if (re.test(block)) { block = block.replace(re, ''); out.push(key + '(删除)'); }
            return;
        }
        const v = Number(s);
        if (!Number.isFinite(v)) return;
        const re = new RegExp(`${key}:\\s*-?[\\d.]+`);
        const next = `${key}: ${v}`;
        const hit = block.match(re)?.[0];
        if (hit) {
            if (hit !== next) { block = block.replace(re, next); out.push(key); }
        } else {
            appendField(next);
            out.push(key + '(新增)');
        }
    };
    /** 布尔字段（目前只有 mirror）：true 追加/保留，false 删除 */
    const setBool = (key: string, raw: unknown): void => {
        if (raw === undefined) return;
        const on = raw === true || raw === 'true' || raw === 1 || raw === '1';
        const re = new RegExp(`,\\s*${key}:\\s*(?:true|false)`);
        const has = re.test(block);
        if (on) {
            if (!has) { appendField(`${key}: true`); out.push(key + '(新增)'); }
        } else if (has) {
            block = block.replace(re, ''); out.push(key + '(删除)');
        }
    };

    // 白名单：只允许这几项（id 是主键，不许改）
    setStr('name', fields.name);
    setStr('factionId', fields.factionId);
    setStr('type', fields.type);
    setStr('region', fields.region);
    setStr('buildingStyle', fields.buildingStyle);
    setNum('troops', fields.troops);
    setNum('lat', fields.lat);
    setNum('lng', fields.lng);
    setNum('tier', fields.tier);
    setBool('mirror', fields.mirror);
    setStr('note', fields.note);

    if (!out.length) return { ok: true, changed: [] };
    const nextText = text0.slice(0, open) + block + text0.slice(close + 1);
    // 🔴 [2026-10-03 主人报障「点一下镜像保存就多一个逗号 → 页面全崩」] **写盘前语法自检**：
    //    今后任何写法 bug 都不许再落盘 —— 数据文件写坏一次就是全站白屏（Vite 转译 500）。
    //    自检不过 → 整条**不写盘**，把错处回报给调用方（前端有提示）。
    const parsed = ts.createSourceFile(citiesPath, nextText, ts.ScriptTarget.Latest, true);
    const diags = (parsed as unknown as { parseDiagnostics?: Array<{ messageText: unknown; start?: number }> }).parseDiagnostics ?? [];
    if (diags.length) {
        const d = diags[0];
        const lineOf = (pos?: number): number => (pos === undefined ? 0 : nextText.slice(0, pos).split('\n').length);
        return {
            ok: false,
            error: `写盘前语法自检不通过（**未写盘**）：第 ${lineOf(d.start)} 行 ${String(d.messageText)}`,
        };
    }
    fs.writeFileSync(citiesPath, nextText, 'utf-8');
    console.log(`[SaveCity] ${id}: ${out.join(', ')}`);
    return { ok: true, changed: out };
}

function serverReadAllEntityData() {    const factionText = fs.readFileSync(path.resolve(__dirname, 'src/data/factions.ts'), 'utf-8');
    const citiesText = fs.readFileSync(path.resolve(__dirname, 'src/data/cities_v2.ts'), 'utf-8');
    const sdnText = fs.readFileSync(path.resolve(__dirname, 'src/data/SandboxDisplayNames.ts'), 'utf-8');
    const scText = fs.readFileSync(path.resolve(__dirname, 'src/data/StartingCapitals.ts'), 'utf-8');
    const fgText = fs.readFileSync(path.resolve(__dirname, 'src/data/FactionGenerals.ts'), 'utf-8');
    // [2026-07-13 拆分] 档案在 general-skills/profiles.ts；战略技目录在 general-skills/catalogs.ts
    const gsText = fs.readFileSync(path.resolve(__dirname, 'src/data/general-skills/profiles.ts'), 'utf-8');
    const gsCatText = fs.readFileSync(path.resolve(__dirname, 'src/data/general-skills/catalogs.ts'), 'utf-8');
    const tscText = fs.readFileSync(path.resolve(__dirname, 'src/data/TacticalSkillCatalog.ts'), 'utf-8');

    // factions: { id, name }[] (ignore commented lines)
    const factions = factionText
        .split('\n')
        .filter(l => !l.trim().startsWith('//'))
        .flatMap(l => {
            const m = l.match(/\{\s*id:\s*'([^']+)',\s*name:\s*'([^']+)'/);
            return m ? [{ id: m[1], name: m[2] }] : [];
        });

    // cities: parse block by block
    // 🔴 [2026-09-11 主人需求「据点编辑器」] 除原有字段外，再带上 buildingStyle / tier / note，
    //    否则据点编辑器里没法显示与编辑「建筑风格」等属性（界面缺字段 = 看着像没这个属性）。
    const cities: Array<{
        id: string; name: string; factionId: string; lat: number; lng: number;
        type: string; troops: number; region?: string; mirror?: boolean;
        buildingStyle?: string; tier?: number; note?: string;
    }> = [];
    for (const m of citiesText.matchAll(/\{[^{}]*id:\s*'([^']+)'[^{}]*\}/g)) {
        const block = m[0];
        const id = m[1];
        const name = block.match(/name:\s*'([^']+)'/)?.[1] ?? '';
        const fId = block.match(/factionId:\s*'([^']+)'/)?.[1] ?? '';
        const lat = parseFloat(block.match(/lat:\s*([-\d.]+)/)?.[1] ?? '0');
        const lng = parseFloat(block.match(/lng:\s*([-\d.]+)/)?.[1] ?? '0');
        const type = block.match(/type:\s*'([^']+)'/)?.[1] ?? 'small_city';
        const troops = parseInt(block.match(/troops:\s*(\d+)/)?.[1] ?? '5000');
        const region = block.match(/region:\s*'([^']+)'/)?.[1];
        const mirror = /mirror:\s*true/.test(block) || undefined;
        const buildingStyle = block.match(/buildingStyle:\s*'([^']+)'/)?.[1];
        const tierRaw = block.match(/tier:\s*(\d+)/)?.[1];
        const note = block.match(/note:\s*'([^']*)'/)?.[1];
        if (name && fId) {
            cities.push({
                id, name, factionId: fId, lat, lng, type, troops, region, mirror,
                buildingStyle, tier: tierRaw != null ? parseInt(tierRaw) : undefined, note,
            });
        }
    }

    // 🔴 [2026-11-10 主人令「一键清扫，请修复」] 注释不是数据：删势力时留下的「原 'xxx': 'yyy' 已删」注释，
    //   会被下面三条正则当成真条目读进来（StartingCapitals 里 jianzhou 的删除注释因此被误报
    //   「势力 jianzhou 不在 factions.ts」）。三张登记表统一先剥掉行注释再解析，引号内的 // 由 findLineCommentStart 保护。
    const stripLineComments = (text: string): string =>
        text
            .split('\n')
            .map((line) => {
                const at = findLineCommentStart(line);
                return at >= 0 ? line.slice(0, at) : line;
            })
            .join('\n');
    const sdnClean = stripLineComments(sdnText);
    const scClean = stripLineComments(scText);

    // flags: { [factionId]: flagText } — keys may or may not be quoted
    const flags: Record<string, string> = {};
    for (const m of sdnClean.matchAll(/(?:'([^']+)'|(\w+)):\s*'([^']*)'/g)) {
        const key = m[1] || m[2];
        if (key) flags[key] = m[3];
    }

    // startingCapitals: { [factionId]: cityId } — keys may or may not be quoted
    const capitals: Record<string, string> = {};
    for (const m of scClean.matchAll(/(?:'([^']+)'|(\w+)):\s*'([^']+)'/g)) {
        const key = m[1] || m[2];
        if (key) capitals[key] = m[3];
    }

    // factionColors: { [factionId]: colorHex }
    const colorsText = fs.readFileSync(path.resolve(__dirname, 'src/data/HistoricalFactionColors.ts'), 'utf-8');
    const colorsClean = stripLineComments(colorsText);
    const factionColors: Record<string, string> = {};
    for (const m of colorsClean.matchAll(/(?:'([^']+)'|(\w+)):\s*'(#[0-9a-fA-F]{6})'/g)) {
        const key = m[1] || m[2];
        if (key) factionColors[key] = m[3];
    }

    // generals: { [factionId]: { generalId, generalName, portrait } } / allGenerals: 全部武将
    // 🔴 [FIX 2026-10-24 主人问「阿尔博雷亚／苻秦／袁绍 无武将，是程序问题还是项目问题」——是程序问题]
    //   病灶 1：归属只按**名单块键**算。但游戏侧 `FactionGenerals.buildFactionGeneralIndex` 是按
    //      **武将自己的 `factionId`** 算（2026-10-23 主人令「某势力有哪些武将按武将自己的 factionId 算」），
    //      所以挂在他家名单块里的将（阿尔博雷亚·埃莱奥诺拉、苻秦·王猛/苻融、后汉·刘知远/刘崇…）被漏报「无武将」。
    //   病灶 2：旧正则遇到空数组块（`hou_han: []`）会跨到**下一块**的 `]`，把下一块首将吞给空块
    //      （袁绍的麴义被算成后汉的 → 后汉"有将"、袁绍反被报"无武将"）。
    //   改法：先框定 FACTION_GENERALS 对象范围，再逐个顶层键用括号配对取整条（findObjectEntryEnd，
    //      支持对象/数组/多行/注释），逐条按 `factionId ?? 块键` 归属；`generals` 仍只存每势力首位。
    const generals: Record<string, { generalId: string; generalName: string; portrait: string; cityId?: string }> = {};
    const pickGeneral = (body: string) => {
        const gi = body.match(/generalId:\s*'([^']+)'/);
        if (!gi) return null;
        const gn = body.match(/generalName:\s*'([^']+)'/);
        const po = body.match(/portrait:\s*'([^']*)'/);
        return { generalId: gi[1], generalName: gn ? gn[1] : '', portrait: po ? po[1] : '' };
    };
    // 🔴 [2026-09-16 修「立绘调校面板缺多将势力的非首位武将」] allGenerals：**所有**武将，供 portrait-tuner 用。
    // 🔴 [2026-10-24] 补 cityId：`6.6 据点完整性` 判「势力有没有据点」要看武将挂的据点
    //    （主人 2026-10-24「据点和势力没有关系…据点只和武将有关系，势力看武将」——
    //     cities_v2.factionId 是**原主**，不等于势力；起义/土司/海寇这类「武将自带政权」的势力，
    //     名下据点只能从武将自己的 cityId 算，否则会被误报「0 据点」）。
    const allGenerals: Array<{ generalId: string; generalName: string; portrait: string; factionId: string; cityId: string }> = [];
    // 🔴 [2026-11-07 主人令] 远征番号系统已删，此处同步移除
    //   原「按 14 个区域 ExpeditionLegions 文件合并 elites」整段删除；精锐番号现只写在各武将条目的
    //   eliteName/eliteTier，这里按武将所属势力收一条（仅供「缺精锐」校验用，region 字段保形置空）。
    const elites: Record<string, { name: string; tier: number; region: string }> = {};
    {
        const fgClean = stripLineComments(fgText);
        const fgKwIdx = fgClean.indexOf('FACTION_GENERALS');
        const openIdx = fgKwIdx === -1 ? -1 : fgClean.indexOf('= {', fgKwIdx);
        let rangeEnd = -1;
        if (openIdx !== -1) {
            let depth = 0;
            for (let i = openIdx + 2; i < fgClean.length; i++) {
                if (fgClean[i] === '{') depth++;
                else if (fgClean[i] === '}') { depth--; if (depth === 0) { rangeEnd = i; break; } }
            }
        }
        const collectFactionBlock = (blockKey: string, blockText: string): void => {
            for (const gm of blockText.matchAll(/\{([^{}]*)\}/g)) {
                const body = gm[1];
                if (!body.includes('generalId:')) continue;
                const g = pickGeneral(body);
                if (!g) continue;
                // 武将自己的 factionId 才是势力归属（没写＝名单块所属势力）
                const explicitFid = body.match(/factionId:\s*'([^']+)'/)?.[1];
                const fid = explicitFid || blockKey;
                const gCityId = body.match(/cityId:\s*'([^']+)'/)?.[1] ?? '';
                allGenerals.push({ generalId: g.generalId, generalName: g.generalName, portrait: g.portrait, factionId: fid, cityId: gCityId });
                if (!generals[fid]) generals[fid] = { ...g, cityId: gCityId };
                // 🔴 [2026-11-07 主人令] 远征番号系统已删：精锐取自武将条目本身（同名可重复，取该势力首位带番号的将）
                const eliteName = body.match(/eliteName:\s*'([^']+)'/)?.[1];
                if (eliteName && !elites[fid]) {
                    const et = body.match(/eliteTier:\s*(\d)/)?.[1];
                    elites[fid] = { name: eliteName, tier: et ? parseInt(et) : 0, region: '' };
                }
            }
        };
        if (openIdx !== -1) {
            const keyRe = /(?:^ {4}|\],[ \t]+)(\w+):/gm;
            keyRe.lastIndex = openIdx + 2;
            let km: RegExpExecArray | null;
            while ((km = keyRe.exec(fgClean)) !== null) {
                if (rangeEnd !== -1 && km.index > rangeEnd) break;
                const keyStart = km.index + km[0].length - km[1].length - 1;
                const entryEnd = findObjectEntryEnd(fgClean, keyStart);
                collectFactionBlock(km[1], fgClean.slice(keyStart, entryEnd));
            }
        }
    }

    // battlefieldCharacters: 战场人物总表（2026-11-14 并入实体数据与防重校验，堵住跨表重名/重复人物漏检）
    const battlefieldCharacters: Array<{ generalId: string; generalName: string; portrait: string; factionId: string }> = [];
    {
        const bfPath = path.resolve(__dirname, 'src/data/BattlefieldCharacters.ts');
        if (fs.existsSync(bfPath)) {
            const bfClean = stripLineComments(fs.readFileSync(bfPath, 'utf-8'));
            const bfKwIdx = bfClean.indexOf('BATTLEFIELD_CHARACTERS');
            const bfOpenIdx = bfKwIdx === -1 ? -1 : bfClean.indexOf('= {', bfKwIdx);
            if (bfOpenIdx !== -1) {
                let depth = 0;
                let bfEnd = bfClean.length;
                for (let i = bfOpenIdx + 2; i < bfClean.length; i++) {
                    if (bfClean[i] === '{') depth++;
                    else if (bfClean[i] === '}') { depth--; if (depth === 0) { bfEnd = i; break; } }
                }
                const bfBlock = bfClean.slice(bfOpenIdx + 2, bfEnd);
                for (const bm of bfBlock.matchAll(/\{([^{}]*)\}/g)) {
                    const body = bm[1];
                    if (!body.includes('generalId:')) continue;
                    const g = pickGeneral(body);
                    if (!g) continue;
                    const fid = body.match(/factionId:\s*'([^']+)'/)?.[1] ?? '';
                    battlefieldCharacters.push({ generalId: g.generalId, generalName: g.generalName, portrait: g.portrait, factionId: fid });
                }
            }
        }
    }

    // generalProfiles: { [generalId]: { tier, tacticalSkillId, strategicSkillId? } }
    // [FIX 2026-07-08] 档案解析不再依赖字段顺序/单行格式：
    //   旧正则要求 strategicSkillId 紧跟 tacticalSkillId，三格(advantage/balance/disadvantage)插在中间
    //   或多行写法都会把战略技读丢 → 10 个名将被误报"缺战略技"。现按条目块逐字段提取。
    //   且只认 GENERAL_PROFILES 块内的条目——粘贴到别的对象里的档案运行时不生效，单独收集报错。
    const profileEntryField = (body: string, name: string): string | undefined =>
        body.match(new RegExp(`(?:^|[,{\\s])${name}:\\s*'([^']*)'`))?.[1] || undefined;
    const profilesBlockRange = (() => {
        const kwIdx = gsText.indexOf('GENERAL_PROFILES');
        if (kwIdx === -1) return null;
        const openIdx = gsText.indexOf('= {', kwIdx);
        if (openIdx === -1) return null;
        let depth = 0;
        for (let i = openIdx + 2; i < gsText.length; i++) {
            if (gsText[i] === '{') depth++;
            else if (gsText[i] === '}') { depth--; if (depth === 0) return { start: openIdx + 2, end: i }; }
        }
        return null;
    })();
    const profiles: Record<string, {
        tier: string; tacticalSkillId: string; strategicSkillId?: string;
        advantageSkillId?: string; balanceSkillId?: string; disadvantageSkillId?: string; aptitude?: string;
        atkAdvantageSkillId?: string; atkBalanceSkillId?: string; atkDisadvantageSkillId?: string;
        defAdvantageSkillId?: string; defBalanceSkillId?: string; defDisadvantageSkillId?: string;
        attackStyle?: string;
    }> = {};
    const misplacedProfiles: string[] = [];
    /** GENERAL_PROFILES 块内有条目但缺 tacticalSkillId → 运行时无武将技 */
    const malformedProfiles: string[] = [];
    /** 档案键 ≠ generalId 字段（批量脚本截断事故检出）：{ 键: 错误的generalId } */
    const profileIdMismatches: Record<string, string> = {};
    for (const m of gsText.matchAll(/(\w+):\s*\{([^{}]*)\}/g)) {
        const body = m[2];
        if (!body.includes('generalId:')) continue;
        const tier = profileEntryField(body, 'tier');
        const tacticalSkillId = profileEntryField(body, 'tacticalSkillId');
        const inBlock = profilesBlockRange && m.index! >= profilesBlockRange.start && m.index! < profilesBlockRange.end;
        if (!inBlock) {
            if (tier) misplacedProfiles.push(m[1]);
            continue;
        }
        if (!tier) continue;
        if (!tacticalSkillId) malformedProfiles.push(m[1]);
        const gidField = profileEntryField(body, 'generalId');
        if (gidField && gidField !== m[1]) profileIdMismatches[m[1]] = gidField;
        profiles[m[1]] = {
            tier, tacticalSkillId: tacticalSkillId ?? '',
            strategicSkillId: profileEntryField(body, 'strategicSkillId'),
            advantageSkillId: profileEntryField(body, 'advantageSkillId'),
            balanceSkillId: profileEntryField(body, 'balanceSkillId'),
            disadvantageSkillId: profileEntryField(body, 'disadvantageSkillId'),
            atkAdvantageSkillId: profileEntryField(body, 'atkAdvantageSkillId'),
            atkBalanceSkillId: profileEntryField(body, 'atkBalanceSkillId'),
            atkDisadvantageSkillId: profileEntryField(body, 'atkDisadvantageSkillId'),
            defAdvantageSkillId: profileEntryField(body, 'defAdvantageSkillId'),
            defBalanceSkillId: profileEntryField(body, 'defBalanceSkillId'),
            defDisadvantageSkillId: profileEntryField(body, 'defDisadvantageSkillId'),
            aptitude: profileEntryField(body, 'aptitude'),
            attackStyle: profileEntryField(body, 'attackStyle'),
        };
    }

    // 🔴 [2026-11-07 主人令] 远征番号系统已删，此处同步移除（原「elites: merged from 14 files」整段）

    // tactical/strategic skill catalogs for UI dropdowns
    // 战术技：ts_xxx 定义在 TacticalSkillCatalog.ts（非 GeneralSkills.ts）。
    // 名将 profile.tacticalSkillId 已全迁移为 ts_xxx；旧 tac_01–10 仅作兼容映射，不再展示。
    // grid 用 index 生成圈码字（①..㊿），仅作目录序号展示。
    const circledNum = (n: number): string => {
        if (n >= 1 && n <= 20) return String.fromCodePoint(0x2460 + n - 1);
        if (n >= 21 && n <= 35) return String.fromCodePoint(0x3251 + n - 21);
        if (n >= 36 && n <= 50) return String.fromCodePoint(0x32B1 + n - 36);
        return String(n);
        };
        // 分配层（TACTICAL_ASSIGN_TIER）：随机分配技能时只允许 common 档
    const assignTierById = new Map<string, string>();
    for (const m of tscText.matchAll(/(ts_\d+):\s*'(common|limited|ai_defensive|underdog|gamble|star_survival)'/g)) {
        assignTierById.set(m[1], m[2]);
    }
    // 三类 / 六计：与 getTacticalTriClass + 校验 11.12 同源。
    //   劣势覆盖：underdog condition / variance effect → tri=disadvantage、六计=败战计。
    //   窗口提取（字段顺序无关），勿再用 id→baseEffect,condition 紧邻正则（易漏）。
    const EFFECT_TO_TRI: Record<string, string> = {
        ally_power_mult: 'advantage', first_sortie_power_mult: 'advantage', enemy_mult_0_8: 'advantage',
        ally_add_troops_opening: 'advantage',
        enemy_sub_troops_opening: 'advantage', dual_sub_troops_opening: 'advantage', self_casualty_reduction: 'advantage',
        luck_variance_self: 'disadvantage', luck_variance_enemy: 'disadvantage', luck_lock_self: 'disadvantage',
        steal_enemy_skill: 'balance', negate_enemy_skill: 'balance', partial_negate_enemy_skill: 'balance',
        reflect_enemy_opening_cut: 'balance', nullify_enemy_opening_cut: 'balance',
        cancel_enemy_terrain_buff: 'balance', halve_enemy_terrain_buff: 'balance',
        win_casualty_reduction: 'balance', elite_casualty_reduction: 'balance', post_recovery_rate: 'balance',
        battle_duration_mult: 'balance',
        lose_enemy_casualty_boost: 'balance', recompute_comeback: 'disadvantage',
        lose_zero_enemy_recovery: 'disadvantage', ally_add_troops_comeback: 'disadvantage',
        first_sortie_comeback_mult: 'disadvantage',
    };
    const tacticalSkills: Array<{ id: string; grid: string; displayName: string; assignTier?: string; triClass?: string; sixClass?: string; ownerGeneralId?: string }> = [];
    {
        const idPositions: Array<{ id: string; idx: number }> = [];
        for (const m of tscText.matchAll(/id:\s*'(ts_\d+)'/g)) idPositions.push({ id: m[1], idx: m.index! });
        for (let i = 0; i < idPositions.length; i++) {
            const { id, idx } = idPositions[i];
            const end = i + 1 < idPositions.length ? idPositions[i + 1].idx : Math.min(idx + 800, tscText.length);
            const seg = tscText.slice(idx, end);
            const dn = seg.match(/displayName:\s*'([^']+)'/)?.[1];
            if (!dn) continue; // 无 displayName（非技能条目）跳过
            const index = seg.match(/index:\s*(\d+)/)?.[1] ?? '0';
            const eff = seg.match(/baseEffect:\s*'(\w+)'/)?.[1];
            const tri = eff ? EFFECT_TO_TRI[eff] : undefined;
            // 六计【只按 baseEffect】查表（AGENTS.md 铁律一）——condition 覆盖属三势轴，禁止改判六计。
            const six = eff ? SIX_CLASS_BY_EFFECT[eff]?.label : undefined;
            const oid = seg.match(/ownerGeneralId:\s*'([^']+)'/)?.[1];
            tacticalSkills.push({
                id, grid: circledNum(parseInt(index)), displayName: dn,
                assignTier: assignTierById.get(id), triClass: tri, sixClass: six,
                ownerGeneralId: oid,
            });
        }
    }
    const strategicSkills: Array<{ id: string; grid: string; displayName: string; effect: string; magnitude: number }> = [];
    // [2026-07-13 拆分] 战略技目录已在 general-skills/catalogs.ts（profiles.ts 里没有 str_ 条目）
    for (const m of gsCatText.matchAll(/(\w+):\s*\{\s*id:\s*'([^']+)',\s*grid:\s*'([^']+)',\s*displayName:\s*'([^']+)',\s*effect:\s*'([^']+)',\s*magnitude:\s*([\d.]+)/g)) {
        if (m[2].startsWith('str_')) strategicSkills.push({ id: m[2], grid: m[3], displayName: m[4], effect: m[5], magnitude: parseFloat(m[6]) });
    }

    const eraPath = path.resolve(__dirname, 'src/data/GeneralEra.ts');
    const eraText = fs.existsSync(eraPath) ? fs.readFileSync(eraPath, 'utf-8') : '';
    const eras: Record<string, string> = {};
    for (const m of eraText.matchAll(/'([^']+)':\s*'([^']+)'/g)) {
        eras[m[1]] = m[2];
    }

    return { factions, cities, flags, capitals, factionColors, generals, allGenerals, battlefieldCharacters, profiles, elites, eras, tacticalSkills, strategicSkills, misplacedProfiles, malformedProfiles, profileIdMismatches, regions: [] };
    // 🔴 [2026-11-07 主人令] 远征番号系统已删，此处同步移除（原 regions 取自区域番号映射表，现为空）
}

/** 人物名防重归一化：去空白、中点、连字符、引号与括注外壳（抓「耶律留哥」vs「耶律·留哥」这类异写重录） */
function serverNormalizePersonName(name: string): string {
    return (name ?? '').replace(/[\s·・\-—–_'’"“”()（）\[\]【】]/g, '');
}

/** 归一化立绘路径：反斜杠→正斜杠、去盘符/public 前缀、补前导斜杠 → 统一 /assets/.../x.png。
 *  兼容直接粘贴 Windows 路径（C:\...\public\assets\X\y.png、assets\X\y.png 等），防写坏 TS 文件。 */
function serverNormalizePortraitPath(p: string): string {
    if (!p) return p;
    const s = p.replace(/\\/g, '/');
    const i = s.toLowerCase().indexOf('/assets/');
    if (i >= 0) return s.slice(i);
    const j = s.toLowerCase().indexOf('assets/');
    if (j >= 0) return '/' + s.slice(j);
    return s;
}

function serverSaveGeneral(data: {
    oldGeneralId?: string;
    factionId: string;
    generalId: string;
    generalName: string;
    portrait: string;
    tier: string;
    era?: string;
    tacticalSkillId: string;
    strategicSkillId?: string;
    advantageSkillId?: string;
    balanceSkillId?: string;
    disadvantageSkillId?: string;
    atkAdvantageSkillId?: string;
    atkBalanceSkillId?: string;
    atkDisadvantageSkillId?: string;
    defAdvantageSkillId?: string;
    defBalanceSkillId?: string;
    defDisadvantageSkillId?: string;
    aptitude?: string;
    attackStyle?: 'attack' | 'defense' | 'balanced' | '';
    // 🔴 [2026-11-07 主人令] 远征番号系统已删：精锐番号随武将条目走，由本接口一并写入 FactionGenerals
    //   未传 = 保留旧值｜传空串 = 显式清除｜传值 = 覆盖
    eliteName?: string;
    eliteTier?: number;
}) {
    if (data.attackStyle !== undefined && data.attackStyle !== ''
        && !['attack', 'defense', 'balanced'].includes(data.attackStyle)) {
        throw new Error(`无效 attackStyle：${data.attackStyle}`);
    }
    // 立绘路径先归一化：反斜杠/Windows 路径 → /assets/.../x.png（根治粘贴 Windows 路径写坏 TS 文件）
    if (data.portrait) data.portrait = serverNormalizePortraitPath(data.portrait);
    // 立绘只允许 WebP（服务端强制，防客户端校验被绕过）；其他格式直接拒绝，不写任何盘
    if (data.portrait && !data.portrait.toLowerCase().endsWith('.webp')) {
        throw new Error(`立绘路径必须是 .webp：${data.portrait}`);
    }

    // 🔴 [2026-11-14 防重闸门] 写盘前拦截全库（FactionGenerals 全部条目 ＋ BattlefieldCharacters 战场人物）重复 ID / 重名 / 异写同名 / 泛指撞实名
    {
        const snapshot = serverReadAllEntityData();
        const editingOldId = (data.oldGeneralId || '').trim();
        const incomingName = (data.generalName || '').trim();
        const incomingNorm = serverNormalizePersonName(incomingName);
        const incomingStripped = incomingNorm.replace(/(首领|主将|守将|统帅|头目)$/, '');
        const incomingHasRoleSuffix = incomingStripped !== incomingNorm && incomingStripped.length >= 2;
        const allExisting = [
            ...snapshot.allGenerals.map((g) => ({ ...g, sourceLabel: '武将' })),
            ...snapshot.battlefieldCharacters.map((g) => ({ ...g, sourceLabel: '战场人物' })),
        ];
        for (const ex of allExisting) {
            if (editingOldId && ex.generalId === editingOldId) continue;
            if (ex.generalId === data.generalId) {
                throw new Error(`generalId "${data.generalId}" 已存在（${ex.sourceLabel} "${ex.generalName}" @ ${ex.factionId}），禁止重复录入`);
            }
            const exNorm = serverNormalizePersonName(ex.generalName);
            if (incomingNorm && exNorm && incomingNorm === exNorm) {
                throw new Error(`人物名 "${incomingName}" 与已有${ex.sourceLabel} "${ex.generalName}"(${ex.generalId} @ ${ex.factionId}) 重复，禁止提交`);
            }
            const exStripped = exNorm.replace(/(首领|主将|守将|统帅|头目)$/, '');
            const exHasRoleSuffix = exStripped !== exNorm && exStripped.length >= 2;
            if ((incomingHasRoleSuffix && incomingStripped === exNorm) || (exHasRoleSuffix && exStripped === incomingNorm)) {
                throw new Error(`人物 "${incomingName}" 与已有${ex.sourceLabel} "${ex.generalName}"(${ex.generalId} @ ${ex.factionId}) 属实名/泛指重复，禁止提交`);
            }
        }
    }

    const fgPath = path.resolve(__dirname, 'src/data/FactionGenerals.ts');
    // [2026-07-13 拆分] 档案写入目标 = general-skills/profiles.ts（GeneralSkills.ts 只是转发壳，勿写）
    const gsPath = path.resolve(__dirname, 'src/data/general-skills/profiles.ts');
    let fgText = fs.readFileSync(fgPath, 'utf-8');
    let gsText = fs.readFileSync(gsPath, 'utf-8');
    const results: string[] = [];

    // FactionGenerals.ts
    // 🔴 [2026-11-07 主人令] 远征番号系统已删：精锐番号现只写在各武将条目的 eliteName/eliteTier 上，
    //   所以保存武将必须「先读旧元素 → 合并」——旧实现整条只重写 generalId/generalName/portrait 三个字段，
    //   batch-manager 存一次就会把 cityId / factionId / legionName / eliteName / eliteTier 静默抹掉（毁数据）。
    const fgOldIdRe = serverEscapeRegExp(data.oldGeneralId || data.generalId);
    /** 在给定文本里取「generalId === 旧 id」的那个元素原文（含花括号） */
    const fgFindOldElement = (scope: string): string | undefined =>
        scope.match(new RegExp(`\\{[^{}]*generalId:\\s*'${fgOldIdRe}'[^{}]*\\}`))?.[0];
    /** 从元素原文里取字段值（单引号字符串或纯数字） */
    const fgElementField = (body: string, name: string): string | undefined => {
        const m = body.match(new RegExp(`(?:^|[,{\\s])${name}:\\s*(?:'([^']*)'|(\\d+))`));
        if (!m) return undefined;
        return m[1] !== undefined ? m[1] : m[2];
    };
    /** 档位只接受 0–4 的整数，其余一律视为「没传」 */
    const fgValidTier = (v: unknown): number | undefined => {
        const n = typeof v === 'number' ? v : parseInt(String(v ?? ''), 10);
        return Number.isInteger(n) && n >= 0 && n <= 4 ? n : undefined;
    };
    /** 用新值 + 旧元素合并出一条 FactionGenerals 条目（不含势力键、不带行尾逗号） */
    const fgBuildElement = (oldBody: string | undefined): string => {
        const parts: string[] = [
            `generalId: '${data.generalId}'`,
            `generalName: '${data.generalName}'`,
            `portrait: '${data.portrait}'`,
        ];
        // 旧元素里的据点／势力／军团原样保留（编辑面板不改这三项）
        for (const name of ['cityId', 'factionId', 'legionName']) {
            const v = oldBody ? fgElementField(oldBody, name) : undefined;
            if (v) parts.push(`${name}: '${v}'`);
        }
        // 精锐：未传(undefined)=保留旧值｜传空串=显式清除｜传值=覆盖（tier 缺省沿用旧值，再缺省 2）
        const oldName = oldBody ? fgElementField(oldBody, 'eliteName') : undefined;
        const oldTier = oldBody ? fgElementField(oldBody, 'eliteTier') : undefined;
        const eliteName = data.eliteName === undefined ? oldName : (String(data.eliteName).trim() || undefined);
        if (eliteName) {
            const tier = fgValidTier(data.eliteTier) ?? fgValidTier(oldTier) ?? 2;
            parts.push(`eliteName: '${eliteName}'`);
            parts.push(`eliteTier: ${tier}`);
        }
        return `{ ${parts.join(', ')} }`;
    };
    const fgPoolIdx = (() => {
        const kw = fgText.indexOf('FACTION_GENERALS');
        const k = kw === -1 ? -1 : findObjectKeyIdx(fgText, kw, data.factionId);
        if (k === -1) return -1;
        const m = fgText.slice(k).match(/^[^:]*:\s*/);
        return m && fgText[k + m[0].length] === '[' ? k : -1;
    })();
    if (fgPoolIdx !== -1) {
        // [BUGFIX 2026-09-25] 多将池（数组）：只换池里这一位武将那一个元素，其他武将原样保留
        const poolEnd = findObjectEntryEnd(fgText, fgPoolIdx);
        const pool = fgText.slice(fgPoolIdx, poolEnd);
        const elem = `${fgBuildElement(fgFindOldElement(pool))},`;
        const re = new RegExp(`\\{\\s*generalId:\\s*'${fgOldIdRe}'[^{}]*\\},?`);
        let newPool: string;
        if (re.test(pool)) {
            newPool = pool.replace(re, elem);
            results.push('FactionGenerals.ts: replaced (pool element)');
        } else {
            const closeIdx = pool.lastIndexOf(']');
            const nl = fgText.includes('\r\n') ? '\r\n' : '\n';
            newPool = pool.slice(0, closeIdx) + `    ${elem}${nl}    ` + pool.slice(closeIdx);
            results.push('FactionGenerals.ts: appended (pool element)');
        }
        fgText = fgText.slice(0, fgPoolIdx) + newPool + fgText.slice(poolEnd);
    } else if (fgText.includes(`${data.factionId}:`)) {
        // 单条：旧元素要先用「势力键 → 条目尾」框出来，才能按旧值合并（否则精锐/据点被抹）
        const fgKw = fgText.indexOf('FACTION_GENERALS');
        const fgKeyIdx = fgKw === -1 ? -1 : findObjectKeyIdx(fgText, fgKw, data.factionId);
        const oldElem = fgKeyIdx === -1
            ? undefined
            : fgFindOldElement(fgText.slice(fgKeyIdx, findObjectEntryEnd(fgText, fgKeyIdx)));
        const fgLine = `${data.factionId}: ${fgBuildElement(oldElem)},`;
        fgText = serverReplaceObjectLine(fgText, 'FACTION_GENERALS', data.factionId, `    ${fgLine}`);
        results.push('FactionGenerals.ts: replaced');
    } else {
        // 新增武将：传了 eliteName 就一并写进去
        const fgLine = `${data.factionId}: ${fgBuildElement(undefined)},`;
        fgText = serverInsertIntoStructure(fgText, 'FACTION_GENERALS', fgLine, '    ');
        results.push('FactionGenerals.ts: inserted');
    }

    // GeneralSkills.ts
    // [FIX 2026-07-08] 重写档案前先读出原条目里的三格/aptitude/行尾注释：
    //   旧实现整行重写只留 4 个字段，编辑面板保存一次就会把 advantage/balance/disadvantage/aptitude 静默抹掉。
    //   合并规则：编辑器传了新值用新值，没传保留旧值。
    const existingEntry = (() => {
        const mm = gsText.match(new RegExp(`(?:^|\\n)\\s*${data.generalId}:\\s*\\{([^{}]*)\\}(\\s*,?[ \\t]*(//[^\\n]*)?)`));
        if (!mm) return { comment: '' };
        const body = mm[1];
        const field = (name: string): string | undefined =>
            body.match(new RegExp(`(?:^|[,{\\s])${name}:\\s*'([^']*)'`))?.[1] || undefined;
        return {
            strategicSkillId: field('strategicSkillId'),
            advantageSkillId: field('advantageSkillId'),
            balanceSkillId: field('balanceSkillId'),
            disadvantageSkillId: field('disadvantageSkillId'),
            atkAdvantageSkillId: field('atkAdvantageSkillId'),
            atkBalanceSkillId: field('atkBalanceSkillId'),
            atkDisadvantageSkillId: field('atkDisadvantageSkillId'),
            defAdvantageSkillId: field('defAdvantageSkillId'),
            defBalanceSkillId: field('defBalanceSkillId'),
            defDisadvantageSkillId: field('defDisadvantageSkillId'),
            aptitude: field('aptitude'),
            attackStyle: field('attackStyle'),
            comment: mm[3] ?? '',
        };
    })();
    // 合并语义：字段未传(undefined)=保留旧值；传空串=显式清除；传值=覆盖
    const mergeField = (incoming: string | undefined, old: string | undefined): string | undefined =>
        incoming === undefined ? old : (incoming || undefined);
    const merged = {
        strategicSkillId: mergeField(data.strategicSkillId, existingEntry.strategicSkillId),
        advantageSkillId: mergeField(data.advantageSkillId, existingEntry.advantageSkillId),
        balanceSkillId: mergeField(data.balanceSkillId, existingEntry.balanceSkillId),
        disadvantageSkillId: mergeField(data.disadvantageSkillId, existingEntry.disadvantageSkillId),
        atkAdvantageSkillId: mergeField(data.atkAdvantageSkillId, existingEntry.atkAdvantageSkillId),
        atkBalanceSkillId: mergeField(data.atkBalanceSkillId, existingEntry.atkBalanceSkillId),
        atkDisadvantageSkillId: mergeField(data.atkDisadvantageSkillId, existingEntry.atkDisadvantageSkillId),
        defAdvantageSkillId: mergeField(data.defAdvantageSkillId, existingEntry.defAdvantageSkillId),
        defBalanceSkillId: mergeField(data.defBalanceSkillId, existingEntry.defBalanceSkillId),
        defDisadvantageSkillId: mergeField(data.defDisadvantageSkillId, existingEntry.defDisadvantageSkillId),
        aptitude: mergeField(data.aptitude, existingEntry.aptitude),
        attackStyle: mergeField(data.attackStyle, existingEntry.attackStyle),
    };
    const parts = [
        `generalId: '${data.generalId}'`,
        `tier: '${data.tier}'`,
        `tacticalSkillId: '${data.tacticalSkillId}'`,
    ];
    if (merged.advantageSkillId) parts.push(`advantageSkillId: '${merged.advantageSkillId}'`);
    if (merged.balanceSkillId) parts.push(`balanceSkillId: '${merged.balanceSkillId}'`);
    if (merged.disadvantageSkillId) parts.push(`disadvantageSkillId: '${merged.disadvantageSkillId}'`);
    if (merged.atkAdvantageSkillId) parts.push(`atkAdvantageSkillId: '${merged.atkAdvantageSkillId}'`);
    if (merged.atkBalanceSkillId) parts.push(`atkBalanceSkillId: '${merged.atkBalanceSkillId}'`);
    if (merged.atkDisadvantageSkillId) parts.push(`atkDisadvantageSkillId: '${merged.atkDisadvantageSkillId}'`);
    if (merged.defAdvantageSkillId) parts.push(`defAdvantageSkillId: '${merged.defAdvantageSkillId}'`);
    if (merged.defBalanceSkillId) parts.push(`defBalanceSkillId: '${merged.defBalanceSkillId}'`);
    if (merged.defDisadvantageSkillId) parts.push(`defDisadvantageSkillId: '${merged.defDisadvantageSkillId}'`);
    if (merged.strategicSkillId) parts.push(`strategicSkillId: '${merged.strategicSkillId}'`);
    if (merged.aptitude) parts.push(`aptitude: '${merged.aptitude}'`);
    if (merged.attackStyle) parts.push(`attackStyle: '${merged.attackStyle}'`);
    const gsLine = `${data.generalId}: { ${parts.join(', ')} },${existingEntry.comment ? ' ' + existingEntry.comment.trim().replace(/^,\s*/, '') : ''}`;
    if (gsText.includes(`${data.generalId}:`)) {
        gsText = serverReplaceObjectLine(gsText, 'GENERAL_PROFILES', data.generalId, `    ${gsLine}`);
        results.push('general-skills/profiles.ts: replaced');
    } else {
        gsText = serverInsertIntoStructure(gsText, 'GENERAL_PROFILES', gsLine, '    ');
        results.push('general-skills/profiles.ts: inserted');
    }

    // [换将清理] generalId 变了 → 删旧 generalId 的孤儿技能档，防 profile 残留
    if (data.oldGeneralId && data.oldGeneralId !== data.generalId) {
        try {
            gsText = serverDeleteObjectLine(gsText, 'GENERAL_PROFILES', data.oldGeneralId);
            results.push(`general-skills/profiles.ts: 清理旧档 ${data.oldGeneralId}`);
        } catch { /* 旧档不存在，忽略 */ }
    }

    // 检查立绘文件是否存在
    const portraitAbsPath = path.resolve(__dirname, 'public', data.portrait.replace(/^\//, ''));
    if (!fs.existsSync(portraitAbsPath)) {
        results.push(`⚠ 立绘文件不存在: ${data.portrait}`);
    }

    markBatchSaveWrite();
    fs.writeFileSync(fgPath, guardSerializedDataText(fgText, 'FactionGenerals.ts'), 'utf-8');
    fs.writeFileSync(gsPath, guardSerializedDataText(gsText, 'general-skills/profiles.ts'), 'utf-8');

    // [2026-09-17] 时代写入 GeneralEra.ts
    if (data.era && ['antiquity', 'feudal', 'castle', 'imperial'].includes(data.era)) {
        const eraPath = path.resolve(__dirname, 'src/data/GeneralEra.ts');
        if (fs.existsSync(eraPath)) {
            let eraText = fs.readFileSync(eraPath, 'utf-8');
            const eraLine = `'${data.generalId}': '${data.era}',`;
            if (eraText.includes(`'${data.generalId}':`)) {
                eraText = eraText.replace(new RegExp(`'${data.generalId}':\\s*'[^']*'`), `'${data.generalId}': '${data.era}'`);
                results.push('GeneralEra.ts: replaced');
            } else {
                eraText = serverInsertIntoStructure(eraText, 'GENERAL_ERA', eraLine, '    ');
                results.push('GeneralEra.ts: inserted');
            }
            if (data.oldGeneralId && data.oldGeneralId !== data.generalId) {
                eraText = eraText.replace(new RegExp(`\\n\\s*'${data.oldGeneralId}':\\s*'[^']*',?`), '');
            }
            fs.writeFileSync(eraPath, eraText, 'utf-8');
        }
    }

    return results;
}

// 🔴 [2026-11-07 主人令] 远征番号系统已删，此处同步移除
//   原 serverSaveEliteLegion（把精锐番号写回区域 ExpeditionLegions 文件：跨区清重 → 替换/插入 → 落盘）
//   整函数删除；区域番号文件已不存在，精锐番号只写在各武将条目的 eliteName/eliteTier（FactionGenerals）。

/**
 * batch-manager 中允许武将佩戴、且必须至少有一名武将佩戴的战略技。
 * str_11 长驱深入是远征默认能力；据险而守与守土继绝分别是关隘、文化中心系统技。
 * 三者均不纳入武将技能覆盖检查。
 */
const REQUIRED_STRATEGIC_SKILL_IDS = [
    'str_01', 'str_10', 'str_12',            // 加速
    'str_06', 'str_07', 'str_13', 'str_29',  // 续航
    'str_16',                                // 视野（神出鬼没）
    'str_19', 'str_20',                      // 威慑
    'str_22', 'str_23', 'str_24',            // 纵横
    // 防务四技 str_05/str_25/str_26/str_27 全部封存为储备技（2026-07-22 主人裁定）
    // 视野技 str_17 偃旗息鼓 / str_18 虚张声势 封存（2026-07-27 主人裁定）
] as const;

function serverCheckGeneralSkillCoverage(data = serverReadAllEntityData()) {
    const tacticalWearers = new Map<string, number>();

    for (const prof of Object.values(data.profiles)) {
        // 只认现行攻防六槽。tacticalSkillId 与旧三槽仅是兼容回退，不算实际覆盖。
        for (const id of [
            prof.atkAdvantageSkillId, prof.atkBalanceSkillId, prof.atkDisadvantageSkillId,
            prof.defAdvantageSkillId, prof.defBalanceSkillId, prof.defDisadvantageSkillId,
        ]) {
            if (id) tacticalWearers.set(id, (tacticalWearers.get(id) ?? 0) + 1);
        }
    }

    // 2026-08-03 名将战略技全随机：无档案佩戴概念，14 个活跃技全部在 ACTIVE_STRATEGIC_SKILL_POOL
    // 随机池中必然被使用（开局随机 + 攻城胜后随机换），覆盖检查恒满。
    const unusedStrategic: { id: string; displayName: string }[] = [];

    const unusedTactical = data.tacticalSkills
        .filter(s => s.ownerGeneralId && (tacticalWearers.get(s.id) ?? 0) === 0) // 仅检查在册技；不在册技走随机池不需要佩戴者
        .map(s => ({ id: s.id, displayName: s.displayName }));

    return {
        tactical: {
            total: data.tacticalSkills.filter(s => s.ownerGeneralId).length,
            used: data.tacticalSkills.filter(s => s.ownerGeneralId && (tacticalWearers.get(s.id) ?? 0) > 0).length,
        },
        strategic: {
            total: REQUIRED_STRATEGIC_SKILL_IDS.length,
            used: REQUIRED_STRATEGIC_SKILL_IDS.length,
        },
        unusedTactical,
        unusedStrategic,
    };
}

// ============================================================
// [NEW 2026-07-14] 武将技编辑器（/skill-editor.html）服务端
//   原则与 serverReadAllEntityData 相同：纯文本解析，不 import 目录模块
//   （import 会让 vite watch 数据文件，改一次技能就重启一次 dev server）。
//   写盘统一走 guardSerializedDataText 防线。
//   数值治理：magnitude 不接受自由数字，只接受"档位"，服务端查表写标准值
//   （四币平衡定稿唯一数值来源，见 docs/02-design/武将技-四币平衡定稿.md）。
// ============================================================

const SE_TSC_PATH = 'src/data/TacticalSkillCatalog.ts';
/** 定稿锁定值（百折不挠/兵不血刃），编辑器禁改档位 */
/** 档位锁定名单（2026-07-14 主人定：取消锁定，编辑器不再对任何技禁改档位/六计；数值本身不受影响）。
 *  留空 Set 即全部解锁；4 处引用（locked 标记 + 改六计/档位守卫）自动失效。 */
const SE_LOCKED_MAGNITUDE = new Set<string>([]);

/** baseEffect → 货币家族（决定档位下拉；不在表内 = 档位不可编辑，只能改元数据） */
const SE_FAMILY: Record<string, string> = {
    ally_power_mult: 'power', first_sortie_power_mult: 'power', first_sortie_comeback_mult: 'power',
    enemy_sub_troops_opening: 'pct', ally_add_troops_opening: 'pct', dual_sub_troops_opening: 'pct',
    negate_enemy_skill: 'negate', partial_negate_enemy_skill: 'negate',
    steal_enemy_skill: 'steal',
    luck_variance_self: 'luck', luck_variance_enemy: 'luck',
    win_casualty_reduction: 'casualty', elite_casualty_reduction: 'casualty',
    lose_enemy_casualty_boost: 'bite', post_recovery_rate: 'recovery',
    battle_duration_mult: 'duration',
};
/** 家族 → 档位（luck 家族写 [luckMin, luckMax]，其余写 magnitude）
 *  六计平衡定稿两档（2026-07-22 主人拍板，取代旧四币值）：在册取环强端、不在册取中端，
 *  每个战力型效果等效落 [0.8,1.2]、满值 ×1.2。此表 = 武将技数值【唯一标准源】，
 *  漂移校验（seCheckMagnitudeDrift）以本表为准。见 AGENTS.md「铁律零·战力环」。 */
const SE_TIERS: Record<string, Record<string, number | [number, number]>> = {
    power: { '不在册 ×1.1': 1.1, '在册 ×1.2': 1.2 },              // 加己战力
    pct: { '不在册 9%': 0.09, '在册 18%': 0.18, '旧在册 16.7%': 0.167 }, // 减敌兵：1/(1-x) ⇒ ×1.10 / ×1.20
    negate: { '不在册 40%': 0.4, '在册 80%': 0.8 },               // 否决概率
    steal: { '统一 50%': 0.5 },                                   // 夺技封顶 0.5（否决+复制双收益）
    luck: { '不在册 [0.7,1.3]': [0.7, 1.3], '在册 [0.6,1.4]': [0.6, 1.4] }, // 变随机，均值恒=1
    casualty: { '不在册 0.1': 0.1, '在册 0.2': 0.2, '定稿 0.25': 0.25 }, // 减己损（不改胜负）
    bite: { '不在册 1.25': 1.25, '在册 1.5': 1.5 },               // 咬人（放大敌损，>1）
    recovery: { '标准 0.5': 0.5 },
    duration: { '速战 ×0.7': 0.7, '拖延 ×1.4': 1.4 },
};
/** 从 SE_TIERS 反推每个家族的合法数值集合（漂移校验用）。luck 家族比对 [min,max] 元组。 */
function seFamilyAllowedValues(family: string): Set<string> {
    const tiers = SE_TIERS[family];
    const set = new Set<string>();
    if (!tiers) return set;
    for (const v of Object.values(tiers)) set.add(Array.isArray(v) ? `${v[0]},${v[1]}` : String(v));
    return set;
}
const SE_CONDITIONS = [
    'always', 'terrain_mountain', 'terrain_plain', 'terrain_sea',
    'battle_siege_attacker', 'battle_siege_defender', 'battle_field',
    'ratio_underdog', 'self_troops_reach_ten_thousand', 'enemy_different_culture',
    'enemy_famous_general', 'side_comeback', 'enemy_troops_below_pct',
    'self_troops_below_enemy_pct', 'lose_as_underdog', 'has_elite_legion',
    'first_sortie', 'siege_attacker_on_water',
];

/** baseEffect → 六类（效果大类）+ 规范三势 */
// ── 六计判据：从引擎权威表派生，不再手抄（2026-07-19 统一三份判据）──
// 曾经此处手抄一份 25 条的字面量，与引擎 EFFECT_TO_SIX_SET 漂移出 4 条冲突
// （first_sortie_comeback_mult/post_recovery_rate/battle_duration_mult 归计不一致 +
//   halve_enemy_terrain_buff 漏项），导致构建校验 39 违规 vs 引擎实判 66 违规两个数字打架。
// 现在唯一权威 = src/data/TacticalSkillCatalog.ts 的 EFFECT_TO_SIX_SET；此处仅做格式换算。
import {
    EFFECT_TO_SIX_SET as ENGINE_EFFECT_TO_SIX_SET,
    SIX_SET_LABEL as ENGINE_SIX_SET_LABEL,
    SIX_SET_TO_TRI_CLASS as ENGINE_SIX_SET_TO_TRI_CLASS,
} from './src/data/TacticalSkillCatalog';
const TRI_TO_CN: Record<string, string> = { advantage: '优势', balance: '均势', disadvantage: '劣势' };
const SIX_CLASS_BY_EFFECT: Record<string, { label: string; canonicalSituation: string }> =
    Object.fromEntries(
        Object.entries(ENGINE_EFFECT_TO_SIX_SET).map(([eff, set]) => [eff, {
            label: `${ENGINE_SIX_SET_LABEL[set]}计`,
            canonicalSituation: TRI_TO_CN[ENGINE_SIX_SET_TO_TRI_CLASS[set]],
        }]),
    );

function seReadTagTable(text: string, tableName: string): Record<string, string> {
    const out: Record<string, string> = {};
    const kw = text.indexOf(`const ${tableName}`);
    if (kw === -1) return out;
    const end = text.indexOf('\n};', kw);
    if (end === -1) return out;
    for (const m of text.slice(kw, end).matchAll(/(ts_\d+):\s*'([^']*)'/g)) out[m[1]] = m[2];
    return out;
}

function seEntryField(block: string, name: string): string | undefined {
    return block.match(new RegExp(`(?:^|[,{\\s])${name}:\\s*'([^']*)'`))?.[1] || undefined;
}
function seEntryNum(block: string, name: string): number | undefined {
    const m = block.match(new RegExp(`(?:^|[,{\\s])${name}:\\s*([\\d.]+)`));
    return m ? parseFloat(m[1]) : undefined;
}

function seFindEntryBlock(text: string, id: string): { start: number; end: number } {
    const idIdx = text.indexOf(`id: '${id}'`);
    if (idIdx === -1) throw new Error(`目录中找不到 ${id}`);
    let start = idIdx;
    while (start > 0 && text[start] !== '{') start--;
    let depth = 0, end = -1;
    for (let i = start; i < text.length; i++) {
        if (text[i] === '{') depth++;
        else if (text[i] === '}') { depth--; if (depth === 0) { end = i + 1; break; } }
    }
    if (end === -1) throw new Error(`${id} 条目括号不闭合`);
    return { start, end };
}

/** 字符串字段 upsert（value=null 删除字段）；新字段插在 id 之后保持可读 */
function seUpsertStr(block: string, field: string, value: string | null): string {
    const re = new RegExp(`\\s*${field}:\\s*'[^']*',?`);
    if (value === null) return re.test(block) ? block.replace(re, '') : block;
    if (/['\n\r]/.test(value)) throw new Error(`${field} 含非法字符（单引号/换行）`);
    if (re.test(block)) return block.replace(re, ` ${field}: '${value}',`);
    return block.replace(/(id:\s*'ts_\d+',)/, `$1 ${field}: '${value}',`);
}
/** 数值字段 upsert；新字段插在 magnitude 之后 */
function seUpsertNum(block: string, field: string, value: number): string {
    const re = new RegExp(`(${field}:\\s*)[\\d.]+`);
    if (re.test(block)) return block.replace(re, `$1${value}`);
    return block.replace(/(magnitude:\s*[\d.]+\s*,?)/, `$1 ${field}: ${value},`);
}
/** 从四张散表中移除 id（增量迁移：内联字段写入后散表条目退役） */
function seRemoveFromTagTables(text: string, id: string): string {
    let out = text;
    for (const table of ['SKILL_SITUATION_TAG', 'SKILL_USAGE_TAG', 'SKILL_EXCLUSIVE_TAG', 'SKILL_CHARACTER']) {
        const kw = out.indexOf(`const ${table}`);
        if (kw === -1) continue;
        const end = out.indexOf('\n};', kw);
        if (end === -1) continue;
        const seg = out.slice(kw, end).replace(new RegExp(`${id}:\\s*'[^']*',?\\s*`, 'g'), '');
        out = out.slice(0, kw) + seg + out.slice(end);
    }
    return out;
}

/** 全目录合并视图 + 佩戴实况 + 在册名录 */
function serverSkillEditorList() {
    const text = fs.readFileSync(path.resolve(__dirname, SE_TSC_PATH), 'utf-8');
    const data = serverReadAllEntityData();
    const UNDERDOG_CONDS = new Set(['ratio_underdog', 'self_troops_below_enemy_pct', 'side_comeback', 'lose_as_underdog']);
    const VARIANCE_EFFECTS = new Set(['luck_variance_self', 'luck_lock_self', 'recompute_comeback']);
    const wearers = new Map<string, string[]>();
    for (const [gid, prof] of Object.entries(data.profiles)) {
        for (const sid of [
            prof.atkAdvantageSkillId, prof.atkBalanceSkillId, prof.atkDisadvantageSkillId,
            prof.defAdvantageSkillId, prof.defBalanceSkillId, prof.defDisadvantageSkillId,
        ]) {
            if (!sid) continue;
            if (!wearers.has(sid)) wearers.set(sid, []);
            wearers.get(sid)!.push(gid);
        }
    }
    const gidInfo = new Map<string, { name: string; tier: string }>();
    // 🔴 [2026-10-25 主人报「程序里搜不到洪承畴」同类] 一个势力可挂多位武将：
    //    `data.generals` 只给每势力**第一位**（629 位），而全库 1500+ 位 —— 技能管理页的武将下拉/六槽面板
    //    因此搜不到洪承畴、于谦等非首位武将。改为优先走 `allGenerals`（一人一条），缺才退回旧表。
    const allGenList: Array<{ generalId: string; generalName: string }> =
        (data.allGenerals as any[] | undefined)?.length
            ? (data.allGenerals as any[]).map(g => ({ generalId: g.generalId, generalName: g.generalName }))
            : Object.values(data.generals).map(g => ({ generalId: g.generalId, generalName: g.generalName }));
    for (const g of allGenList) {
        gidInfo.set(g.generalId, { name: g.generalName, tier: data.profiles[g.generalId]?.tier ?? '?' });
    }
    const sitTable = seReadTagTable(text, 'SKILL_SITUATION_TAG');
    const useTable = seReadTagTable(text, 'SKILL_USAGE_TAG');
    const exTable = seReadTagTable(text, 'SKILL_EXCLUSIVE_TAG');
    const chTable = seReadTagTable(text, 'SKILL_CHARACTER');
    const triById = new Map(data.tacticalSkills.map(s => [s.id, s.triClass]));
    const TRI_CN: Record<string, string> = { advantage: '优势', balance: '均势', disadvantage: '劣势' };

    const skills: any[] = [];
    const seen = new Set<string>();
    for (const m of text.matchAll(/id:\s*'(ts_\d+)'/g)) {
        const id = m[1];
        if (seen.has(id)) continue;
        seen.add(id);
        const { start, end } = seFindEntryBlock(text, id);
        const block = text.slice(start, end);
        const inlineSit = seEntryField(block, 'situationTag');
        const inlineUse = seEntryField(block, 'usageTag');
        const ownerGeneralId = seEntryField(block, 'ownerGeneralId');
        const ownerName = seEntryField(block, 'ownerName') ?? (ownerGeneralId ? gidInfo.get(ownerGeneralId)?.name : undefined) ?? chTable[id];
        const baseEffect = seEntryField(block, 'baseEffect') ?? '';
        const condition = seEntryField(block, 'condition') ?? '';
        const wearerGids = wearers.get(id) ?? [];
        const situationTag = inlineSit ?? sitTable[id] ?? TRI_CN[triById.get(id) ?? ''] ?? '优势';
        const isUnderdog = UNDERDOG_CONDS.has(condition) || VARIANCE_EFFECTS.has(baseEffect);
        const sixEntry = SIX_CLASS_BY_EFFECT[baseEffect];
        // 六计【只按 baseEffect】（AGENTS.md 铁律一）；isUnderdog 只作用于三势期望值(劣势)，不改判六计
        const sixClass = sixEntry?.label ?? '';
        const expectedSit = sixEntry?.canonicalSituation ?? '';
        const sixClassMatch = sixEntry ? situationTag === expectedSit : false;
        skills.push({
            id,
            displayName: seEntryField(block, 'displayName') ?? '',
            sourceQuote: seEntryField(block, 'sourceQuote') ?? '',
            baseEffect,
            condition: seEntryField(block, 'condition') ?? '',
            phase: seEntryField(block, 'phase') ?? '',
            magnitude: seEntryNum(block, 'magnitude'),
            luckMin: seEntryNum(block, 'luckMin'),
            luckMax: seEntryNum(block, 'luckMax'),
            engineStatus: seEntryField(block, 'engineStatus') ?? '',
            note: seEntryField(block, 'note') ?? '',
            family: SE_FAMILY[baseEffect] ?? null,
            locked: SE_LOCKED_MAGNITUDE.has(id),
            situationTag,
            situationSource: inlineSit ? 'inline' : sitTable[id] ? 'table' : 'derived',
            usageTag: inlineUse ?? useTable[id] ?? '双行',
            usageSource: inlineUse ? 'inline' : useTable[id] ? 'table' : 'default',
            ownerGeneralId: ownerGeneralId ?? null,
            ownerName: ownerName ?? null,
            ownerSource: ownerGeneralId ? 'inline' : chTable[id] ? 'table' : null,
            exclusive: ownerGeneralId ? '专用' : (exTable[id] ?? '通行'),
            status: seEntryField(block, 'status') ?? 'active',
            sixClass,
            sixClassMatch,
            wearers: wearerGids.map(g => ({ gid: g, name: gidInfo.get(g)?.name ?? g, tier: gidInfo.get(g)?.tier ?? '?' })),
        });
    }
    const generals = [...gidInfo.entries()].map(([gid, v]) => ({ generalId: gid, name: v.name, tier: v.tier }));
    return { skills, generals, tiers: SE_TIERS, conditions: SE_CONDITIONS };
}

/** 保存一条：元数据内联写入 + 档位查表写数值 + 散表迁移退役 */
/** 六计 → 机制模板（专属/签名档口径；setSixClass 时服务端据此原子改 baseEffect+数值+条件+阶段）。
 *  luck 系写 [luckMin,luckMax] 并删 magnitude 语义歧义；其余写 magnitude。 */
const SE_SIX_TO_MECHANIC: Record<string, {
    baseEffect: string; magnitude?: number; luckMin?: number; luckMax?: number;
    condition: string; phase: string;
}> = {
    '攻战计': { baseEffect: 'ally_power_mult', magnitude: 1.1, condition: 'battle_field', phase: 'opening_roll' },
    '胜战计': { baseEffect: 'enemy_sub_troops_opening', magnitude: 0.09, condition: 'always', phase: 'pre_opening_troops' },
    '敌战计': { baseEffect: 'luck_variance_enemy', luckMin: 0.5, luckMax: 1.5, condition: 'always', phase: 'opening_roll' },
    '混战计': { baseEffect: 'negate_enemy_skill', magnitude: 0.7, condition: 'always', phase: 'opening_roll' },
    '并战计': { baseEffect: 'win_casualty_reduction', magnitude: 0.5, condition: 'always', phase: 'mid_battle_passive' },
    '败战计': { baseEffect: 'lose_enemy_casualty_boost', magnitude: 1.5, condition: 'ratio_underdog', phase: 'mid_battle_passive' },
};

function serverSkillEditorSave(body: {
    id: string; situationTag?: string; usageTag?: string;
    ownerGeneralId?: string | null; ownerName?: string | null;
    status?: string; tierLabel?: string;
    setSixClass?: string; sourceQuote?: string; note?: string;
    displayName?: string;
}): { warnings: string[] } {
    const warnings: string[] = [];
    if (!/^ts_\d+$/.test(body.id)) throw new Error('非法 id');
    if (body.situationTag && !['优势', '均势', '劣势'].includes(body.situationTag)) throw new Error('非法三势标签');
    if (body.usageTag && !['双行', '攻击', '防御'].includes(body.usageTag)) throw new Error('非法攻防标签');
    if (body.status && !['active', 'retired'].includes(body.status)) throw new Error('非法状态');
    if (body.displayName !== undefined) {
        if (!/^[\u4e00-\u9fff]{4}$/.test(body.displayName)) throw new Error('技名必须是四字汉语');
        // Check for duplicate
        const data = serverReadAllEntityData();
        if (data.tacticalSkills.some(s => s.id !== body.id && s.displayName === body.displayName))
            throw new Error(`技名「${body.displayName}」已存在，禁止同名`);
    }
    const data = serverReadAllEntityData();
    if (body.ownerGeneralId) {
        if (!data.profiles[body.ownerGeneralId]) throw new Error(`典故主 ${body.ownerGeneralId} 不在册（须为在册武将 generalId）`);
        if (!body.ownerName) throw new Error('指定典故主时须同时给 ownerName');
    }
    if (body.setSixClass && !SE_SIX_TO_MECHANIC[body.setSixClass]) throw new Error(`非法六计 ${body.setSixClass}`);
    const fp = path.resolve(__dirname, SE_TSC_PATH);
    let text = fs.readFileSync(fp, 'utf-8');
    const { start, end } = seFindEntryBlock(text, body.id);
    let block = text.slice(start, end);

    // rename
    if (body.displayName !== undefined) {
        block = block.replace(/(displayName:\s*)'[^']*'/, `$1'${body.displayName}'`);
    }

    // ── 六计重派：原子改 baseEffect + 数值 + 条件 + 阶段（走服务端串行写，杜绝 Edit 竞争回退）──
    if (body.setSixClass) {
        if (SE_LOCKED_MAGNITUDE.has(body.id)) throw new Error(`${body.id} 为定稿锁定值，禁改六计`);
        const m = SE_SIX_TO_MECHANIC[body.setSixClass];
        block = block.replace(/(baseEffect:\s*)'[^']*'/, `$1'${m.baseEffect}'`);
        block = block.replace(/(condition:\s*)'[^']*'/, `$1'${m.condition}'`);
        block = block.replace(/(phase:\s*)'[^']*'/, `$1'${m.phase}'`);
        // luck 系与 magnitude 系互斥：清掉不属于目标机制的字段
        if (m.luckMin !== undefined) {
            block = seUpsertNum(block, 'luckMin', m.luckMin);
            block = seUpsertNum(block, 'luckMax', m.luckMax!);
            block = block.replace(/\s*magnitude:\s*[\d.]+,?/, ' magnitude: 1,');
        } else {
            block = block.replace(/(magnitude:\s*)[\d.]+/, `$1${m.magnitude}`);
            block = block.replace(/\s*luckMin:\s*[\d.]+,?/, '');
            block = block.replace(/\s*luckMax:\s*[\d.]+,?/, '');
        }
    }
    if (body.sourceQuote !== undefined) {
        if (/['\n\r]/.test(body.sourceQuote)) throw new Error('出处含非法字符（单引号/换行，引号请用“”）');
        block = seUpsertStr(block, 'sourceQuote', body.sourceQuote);
    }
    if (body.note !== undefined) {
        if (/['\n\r]/.test(body.note)) throw new Error('备注含非法字符');
        block = seUpsertStr(block, 'note', body.note);
    }
    if (body.situationTag) block = seUpsertStr(block, 'situationTag', body.situationTag);
    if (body.usageTag) block = seUpsertStr(block, 'usageTag', body.usageTag);
    if (body.status) block = seUpsertStr(block, 'status', body.status);
    if (body.ownerGeneralId !== undefined) {
        // 有 ID → 专属；无 ID + 有名 → 待挂将（保留史料名）；皆空 → 通用（清掉两字段）
        if (body.ownerGeneralId) {
            block = seUpsertStr(block, 'ownerGeneralId', body.ownerGeneralId);
            block = seUpsertStr(block, 'ownerName', body.ownerName ?? null);
        } else {
            block = seUpsertStr(block, 'ownerGeneralId', null);
            block = seUpsertStr(block, 'ownerName', body.ownerName?.trim() ? body.ownerName.trim() : null);
        }
    }
    if (body.tierLabel) {
        if (SE_LOCKED_MAGNITUDE.has(body.id)) throw new Error(`${body.id} 为定稿锁定值，禁改档位`);
        const baseEffect = seEntryField(block, 'baseEffect') ?? '';
        const family = SE_FAMILY[baseEffect];
        if (!family) throw new Error(`效果 ${baseEffect} 不在可调档家族内`);
        const v = SE_TIERS[family]?.[body.tierLabel];
        if (v === undefined) throw new Error(`家族 ${family} 无档位「${body.tierLabel}」`);
        if (Array.isArray(v)) {
            block = seUpsertNum(block, 'luckMin', v[0]);
            block = seUpsertNum(block, 'luckMax', v[1]);
        } else {
            block = block.replace(/(magnitude:\s*)[\d.]+/, `$1${v}`);
        }
    }
    // ── 自动同步 situationTag：从 baseEffect 推导 ──
    // 注意：此处只改 block、不重组 text；text 的最终重组只在下方做唯一一次。
    // （历史 bug：曾在此处提前 text=slice+block+slice 组一次，下方又用旧 end 对已变长的 text 再组一次，
    //   旧 end 落入新 block 内部导致 block 尾巴被复制→ '}magnitude:...' 残尾。删掉提前重组即修复。）
    const curEffect = seEntryField(block, 'baseEffect') ?? '';
    const autoSit = SIX_CLASS_BY_EFFECT[curEffect]?.canonicalSituation;
    if (autoSit) {
        const curSit = seEntryField(block, 'situationTag');
        if (curSit !== autoSit) {
            if (curSit) {
                block = block.replace(new RegExp(`situationTag:\\\\s*'[^']*'`), `situationTag: '${autoSit}'`);
            } else {
                // 没有 situationTag 字段，在 displayName 之后插入
                block = block.replace(/(displayName:\s*'[^']*')/, `$1, situationTag: '${autoSit}'`);
            }
        }
    }
    text = text.slice(0, start) + block + text.slice(end);
    text = seRemoveFromTagTables(text, body.id);
    markBatchSaveWrite();
    fs.writeFileSync(fp, guardSerializedDataText(text, SE_TSC_PATH), 'utf-8');

    // 保存后即时体检（进门安检的"出门提示"）
    const quote = seEntryField(block, 'sourceQuote') ?? '';
    if (body.ownerGeneralId && body.ownerName && !quote.includes(body.ownerName)) {
        warnings.push(`出处未提到典故主「${body.ownerName}」，请人工核对史料`);
    }
    return { warnings };
}

/** 新增一条：四字技名 + 全局查重 + 自动 id + 档位写标准值 + 元数据必填 */
function serverSkillEditorCreate(body: {
    displayName: string; sourceQuote: string; baseEffect: string; condition: string;
    situationTag: string; usageTag: string; tierLabel: string;
    ownerGeneralId?: string | null; ownerName?: string | null; note?: string;
}): { id: string } {
    if (!/^[一-龥]{4}$/.test(body.displayName)) throw new Error('技名必须是四字汉语（定稿：技能名一律四字成语）');
    const family = SE_FAMILY[body.baseEffect];
    if (!family) throw new Error(`baseEffect ${body.baseEffect} 不在可新增家族内`);
    if (!SE_CONDITIONS.includes(body.condition)) throw new Error(`非法条件 ${body.condition}`);
    if (!['优势', '均势', '劣势'].includes(body.situationTag)) throw new Error('三势标签必填（优势/均势/劣势）');
    // 攻防标签已从编辑器 UI 移除（2026-07-19 三势×两计定稿：引擎不读 usageTag）；缺省补'双行'保持数据格式
    if (!body.usageTag) body.usageTag = '双行';
    else if (!['双行', '攻击', '防御'].includes(body.usageTag)) throw new Error(`非法攻防标签 ${body.usageTag}`);
    const v = SE_TIERS[family]?.[body.tierLabel];
    if (v === undefined) throw new Error(`档位必填且须属于家族 ${family}`);
    const data = serverReadAllEntityData();
    if (data.tacticalSkills.some(s => s.displayName === body.displayName)) throw new Error(`技名「${body.displayName}」已存在，禁止同名`);
    if (body.ownerGeneralId && !data.profiles[body.ownerGeneralId]) throw new Error(`典故主 ${body.ownerGeneralId} 不在册`);
    if (body.ownerGeneralId && !body.ownerName) throw new Error('指定典故主时须同时给 ownerName');
    for (const s of [body.sourceQuote, body.note ?? '', body.ownerName ?? '']) {
        if (/['\n\r]/.test(s)) throw new Error('文本字段不得含 ASCII 单引号/换行（引号请用“”）');
    }
    const fp = path.resolve(__dirname, SE_TSC_PATH);
    let text = fs.readFileSync(fp, 'utf-8');
    let maxIdx = 0;
    for (const m of text.matchAll(/id:\s*'ts_(\d+)'/g)) maxIdx = Math.max(maxIdx, parseInt(m[1], 10));
    const nextId = `ts_${maxIdx + 1}`;
    const series = family === 'power' ? 'enhance' : family === 'luck' ? 'fate'
        : (family === 'negate' || family === 'steal') ? 'counter'
        : (family === 'casualty' || family === 'bite' || family === 'recovery') ? 'casualty' : 'troop';
    const phase = family === 'pct' ? 'pre_opening_troops'
        : (family === 'casualty' || family === 'bite') ? 'mid_battle_passive'
        : family === 'recovery' ? 'post_battle' : 'opening_roll';
    const magnitude = Array.isArray(v) ? 1 : v;
    const luckPart = Array.isArray(v) ? ` luckMin: ${v[0]}, luckMax: ${v[1]},` : '';
    const ownerPart = body.ownerGeneralId ? ` ownerGeneralId: '${body.ownerGeneralId}', ownerName: '${body.ownerName}',` : '';
    const notePart = body.note ? ` note: '${body.note}',` : '';
    // 自动推导 situationTag（从六类）
    const autoSit = SIX_CLASS_BY_EFFECT[body.baseEffect]?.canonicalSituation ?? '均势';
    const line = `    { id: '${nextId}', layer: 'tactical', series: '${series}', index: ${maxIdx + 1}, displayName: '${body.displayName}', sourceQuote: '${body.sourceQuote}', baseEffect: '${body.baseEffect}', condition: '${body.condition}', phase: '${phase}', magnitude: ${magnitude},${luckPart} engineStatus: 'ready', situationTag: '${autoSit}', usageTag: '${body.usageTag}',${ownerPart} status: 'active',${notePart} },\\n`;
    const anchor = /\n\];\n\nexport const TACTICAL_SKILL_ENTRIES_V1/;
    if (!anchor.test(text)) throw new Error('找不到目录尾部插入锚点');
    text = text.replace(anchor, `\n${line}];\n\nexport const TACTICAL_SKILL_ENTRIES_V1`);
    markBatchSaveWrite();
    fs.writeFileSync(fp, guardSerializedDataText(text, SE_TSC_PATH), 'utf-8');
    return { id: nextId };
}

function serverValidateEntities(getFactionEmblemKey: (factionId: string) => string | null): {
    issues: Array<{ level: string; msg: string; factionId?: string }>;
    stats: {
        attackStyle: {
            registered: { covered: number; total: number };
            famous: { covered: number; total: number };
        };
    };
} {
    const data = serverReadAllEntityData();
    const issues: Array<{ level: string; msg: string; factionId?: string }> = [];

    const cityById = new Map(data.cities.map(c => [c.id, c]));
    const factionById = new Map(data.factions.map(f => [f.id, f]));
    const factionSet = new Set(data.factions.map(f => f.id));
    // 不参与「正规势力」检查的占位势力：
    //   · panshu＝叛军占位势力（🔴 2026-10-24 主人「叛军是旗帜上没有字、不能出征」；游戏机制里的无主状态，
    //     乱斗开局给「无将据点」兜底，**不是正规政权**，永远没有首府/旗号/势力色/武将/精锐，也不该报错——
    //     2026-10-24 主人「这个不算错，总是提示错误，看着麻烦」⇒ 校验整类跳过）
    //   · kesaiya / wukexiya＝纯历史剧本野战守方势力（无城市据点，不参与沙盒争霸）
    //   🔴 [2026-10-25 主人令「删除起义势力，哪有历史上哪有这个势力呀」] 原 panjun（「起义」占位势力）已删除，不再跳过任何起义占位。
    const skipFactions = new Set(['panshu', 'kesaiya', 'wukexiya']);
    const validAttackStyles = new Set(['attack', 'defense', 'balanced']);

    // P-01 影子字段审计：只按 FactionGenerals 在册名册检查，孤儿 profile 不参与。
    let attackStyleCovered = 0;
    let famousTotal = 0;
    let famousAttackStyleCovered = 0;
    for (const [fId, g] of Object.entries(data.generals)) {
        const prof = data.profiles[g.generalId];
        const style = prof?.attackStyle;
        const isFamous = prof?.tier === 'famous';
        if (isFamous) famousTotal++;
        if (style && validAttackStyles.has(style)) {
            attackStyleCovered++;
            if (isFamous) famousAttackStyleCovered++;
        } else if (!style) {
            issues.push({
                level: 'warn',
                msg: `武将 "${g.generalName}"(${g.generalId}) 缺 attackStyle 攻守风格`,
                factionId: fId,
            });
        } else {
            issues.push({
                level: 'error',
                msg: `武将 "${g.generalName}"(${g.generalId}) attackStyle 值无效：${style}`,
                factionId: fId,
            });
        }
    }

    // 1. 据点间距 < 40km
    for (let i = 0; i < data.cities.length; i++) {
        for (let j = i + 1; j < data.cities.length; j++) {
            const a = data.cities[i], b = data.cities[j];
            const km = haversineKm(a.lat, a.lng, b.lat, b.lng);
            if (km < 40) {
                issues.push({ level: 'error', msg: `据点 "${a.name}" 与 "${b.name}" 间距仅 ${km.toFixed(1)}km (< 40km)` });
            }
        }
    }

    // 2. 重复据点 ID
    const cityIdCount = new Map<string, number>();
    for (const c of data.cities) cityIdCount.set(c.id, (cityIdCount.get(c.id) ?? 0) + 1);
    cityIdCount.forEach((count, id) => {
        if (count > 1) issues.push({ level: 'error', msg: `据点 ID "${id}" 重复 ${count} 次` });
    });

    // 3. 重复势力 ID
    const fIdCount = new Map<string, number>();
    for (const f of data.factions) fIdCount.set(f.id, (fIdCount.get(f.id) ?? 0) + 1);
    fIdCount.forEach((count, id) => {
        if (count > 1) issues.push({ level: 'error', msg: `势力 ID "${id}" 重复 ${count} 次` });
    });

    // 4. 势力缺旗号
    for (const f of data.factions) {
        if (skipFactions.has(f.id)) continue;
        if (!data.flags[f.id] && !getFactionEmblemKey(f.id)) {
            issues.push({ level: 'warn', msg: `势力 "${f.name}" (${f.id}) 缺旗号`, factionId: f.id });
        }
    }

    // 4.5. 势力缺 HistoricalFactionColors 历史势力色
    for (const f of data.factions) {
        if (skipFactions.has(f.id)) continue;
        if (!data.factionColors?.[f.id]) issues.push({ level: 'warn', msg: `势力 "${f.name}" (${f.id}) 缺 HistoricalFactionColors 势力色`, factionId: f.id });
    }

    // 5. 势力缺 StartingCapitals
    for (const f of data.factions) {
        if (skipFactions.has(f.id)) continue;
        if (!data.capitals[f.id]) issues.push({ level: 'warn', msg: `势力 "${f.name}" (${f.id}) 缺 StartingCapitals`, factionId: f.id });
    }

    // 6. StartingCapitals 引用不存在的据点
    for (const [fId, cId] of Object.entries(data.capitals)) {
        if (!cityById.has(cId)) issues.push({ level: 'error', msg: `StartingCapitals: ${fId} → ${cId} (据点不存在)`, factionId: fId });
    }

    // 6.5. 🔴 [2026-10-24 主人令「不是错误，为什么要显示呢」]「首都城原主 ≠ 势力」**不进编辑器校验**：
    //      `STARTING_CAPITALS` 只是旧「一势力一据点」时期的**登记表**（编辑器提示/参考用），不作开局依据——
    //      乱斗开局分城走 `src/events/meleeRandomOwners.ts`（每城从「原主＋挂在这座城的武将政权」随机，保底每家至少一座），
    //      剧本走 `scriptHistoricalOwners / HISTORICAL_EVENT_SCRIPT`。同一座城做过多个朝代都城是史实
    //      （金陵=东晋/南梁/南齐/南唐，长安=后秦/唐，开封=后周/宋，成都=前蜀/蜀，安阳=袁绍/商），
    //      一张表只能登记一个原主，必然对不上 ⇒ **既不报 error，也不列 info**（校验页只列要处理的问题）。
    //      需要看这份史实对照时跑专用审计：`npm run faction:sync-audit`（scratch/audit_faction_capital_sync.mjs）。
    //      只有「首府指向不存在的城」（上面第 6 条）才算硬伤。

    // 6.6. 据点完整性（🔴 [2026-10-22 主人最新口径] 一个据点可多武将；一个武将＝一个势力＋一个军团＋一个精锐，可以重复；
    //      **一个势力可以拥有多个据点**，「一城一势力」旧规作废）：
    //      **正规势力必须有据点、不得为 0 据点**。
    //      🔴 [2026-10-24 主人：「叛军和起义军是两回事。叛军是游戏项目中的一种设定。」]
    //      🔴 [2026-10-25 主人令「删除起义势力，哪有历史上哪有这个势力呀」]「起义」占位势力 panjun 已删除：
    //      原挂在它名下的石柳邓、白彦虎、吴勉、包利、韦朝元、潘新简等起义首领各归自己的政权势力
    //      （qianhui/dongzu/shengmiao/buyi_d/shuizu/miaomin…），不再有「起义」这一家 ⇒ 无需任何 panjun 例外。
    const citiesByFactionMap = new Map<string, typeof data.cities>();
    for (const c of data.cities) {
        if (!citiesByFactionMap.has(c.factionId)) citiesByFactionMap.set(c.factionId, []);
        citiesByFactionMap.get(c.factionId)!.push(c);
    }
    // 🔴 [2026-10-24 主人「据点和势力没有关系…据点只和武将有关系，势力看武将」]
    //    武将自带政权（起义/土司/海寇等）的「据点」＝他挂的 cityId；cities_v2.factionId 只是**原主**，
    //    所以两种都算「有据点」，不能只按 cities_v2 判（否则这些势力会被误报 0 据点）。
    const factionsWithGeneralCity = new Set(
        data.allGenerals.filter((g) => !!g.cityId).map((g) => g.factionId),
    );
    for (const f of data.factions) {
        if (skipFactions.has(f.id)) continue;
        if (!citiesByFactionMap.has(f.id) && !factionsWithGeneralCity.has(f.id)) {
            issues.push({ level: 'error', msg: `势力 "${f.name}" (${f.id}) 没有据点（正规势力不得为 0 据点）`, factionId: f.id });
        }
    }

    // 7. StartingCapitals 引用不存在的势力
    for (const fId of Object.keys(data.capitals)) {
        if (!factionSet.has(fId)) issues.push({ level: 'error', msg: `StartingCapitals 中势力 "${fId}" 不在 factions.ts`, factionId: fId });
    }

    // 8. 缺武将
    for (const f of data.factions) {
        if (skipFactions.has(f.id)) continue;
        if (!data.generals[f.id]) issues.push({ level: 'info', msg: `势力 "${f.name}" (${f.id}) 无武将`, factionId: f.id });
    }

    // 9. 武将有记录但无有效武将技档案（缺 GENERAL_PROFILES 或缺战术技）
    const malformedSet = new Set(data.malformedProfiles ?? []);
    for (const [fId, g] of Object.entries(data.generals)) {
        if (malformedSet.has(g.generalId)) continue; // 9.1 已报「块内缺战术技」
        if (!data.profiles[g.generalId]) {
            issues.push({
                level: 'error',
                msg: `武将 "${g.generalName}" (${g.generalId}) 无武将技（缺 GENERAL_PROFILES 档案或缺 tacticalSkillId）`,
                factionId: fId,
            });
        }
    }

    // 9.1 GENERAL_PROFILES 块内条目有品阶但无战术技（解析器会跳过，等同无武将技）
    // 【主人定 2026-11-05】战术技能全随机，不需要设定，缺战术技不再报错（原 9.1 已删，勿再加）。

    // 10. 缺精锐
    for (const f of data.factions) {
        if (skipFactions.has(f.id)) continue;
        if (!data.elites[f.id]) issues.push({ level: 'info', msg: `势力 "${f.name}" (${f.id}) 无精锐番号`, factionId: f.id });
    }

    // 11. 立绘缺失/文件不存在
    //   注意空路径必须单判：path.resolve('public', '') = public 目录本身，existsSync 恒 true 会漏检
    for (const [fId, g] of Object.entries(data.generals)) {
        const faction = factionById.get(fId);
        const cityId = data.capitals[fId];
        const city = cityId ? cityById.get(cityId) : null;
        const loc = `势力 "${faction?.name ?? fId}" 据点 "${city?.name ?? (cityId ?? '未知')}"`;
        if (!g.portrait || !g.portrait.trim()) {
            issues.push({ level: 'error', msg: `${loc} 武将 "${g.generalName}" 立绘路径为空`, factionId: fId });
            continue;
        }
        const absPath = path.resolve(__dirname, 'public', g.portrait.replace(/^\//, ''));
        if (!fs.existsSync(absPath) || !fs.statSync(absPath).isFile()) {
            issues.push({ level: 'error', msg: `${loc} 武将 "${g.generalName}" 立绘不存在: ${g.portrait}`, factionId: fId });
        }
        // 立绘路径必须以 .webp 结尾
        if (!g.portrait.toLowerCase().endsWith('.webp')) {
            issues.push({ level: 'error', msg: `${loc} 武将 "${g.generalName}" 立绘路径不是 WebP: ${g.portrait}`, factionId: fId });
        }
    }

    // 11.5. 武将品阶与战略技匹配校验
    //   战术技不按品阶限制；名将与普将都按攻防六槽配置。
    //   此处仅额外校验名将必须具有战略技。
    for (const [fId, g] of Object.entries(data.generals)) {
        const prof = data.profiles[g.generalId];
        if (!prof) continue;
        // 【主人定 2026-11-05】战术技全随机，不查「缺战术技」。
        // 2026-08-03 名将战略技全随机：不再要求名将档案佩戴战略技（运行时随机池分配），
        // 仅保留「普将不得有战略技」防旧数据残留。
        if (prof.tier === 'ordinary' && prof.strategicSkillId) {
            issues.push({ level: 'warn', msg: `普将 "${g.generalName}"(${g.generalId}) 不应有战略技（普将仅战术技）`, factionId: fId });
        }
    }

    // 11.55. [NEW 2026-07-08] 武将档案粘贴错对象：条目在 GENERAL_PROFILES 块之外，运行时不生效
    for (const key of data.misplacedProfiles) {
        issues.push({
            level: 'error',
            msg: `武将档案 "${key}" 写在了 GENERAL_PROFILES 之外（疑似粘贴进 TACTICAL_SKILL_CATALOG 等其他对象），运行时不生效，请移入 GENERAL_PROFILES`,
        });
    }

    // 合法战略武将技白名单。str_11 是远征系统默认能力，不占武将战略格；
    // str_02/03/04/08/09 为已退役战斗乘区，不属于可分配战略技。
    // 【主人定 2026-07-22】防务四技 str_05 坚壁清野、str_25 足食足兵、str_26 招兵买马、str_27 屯兵经略：全部封存为储备技，暂不分配、暂不要求覆盖（以后有机会再用）。
    //   仍在白名单内 = 合法可佩戴；不入 REQUIRED 表 = 覆盖检查（11.8）不要求有人佩戴。
    //   注：str_25 封存时仍有 21 名武将沿用旧配置持有；封存只解除「必须覆盖」要求，未剥离持有者。若要真正腾空须另行改配（避免名将战略格落空）。
    const CANONICAL_STRATEGIC_IDS = new Set<string>([...REQUIRED_STRATEGIC_SKILL_IDS, 'str_05', 'str_25', 'str_26', 'str_27']);

    // 【主人定 2026-07-13】战略技允许跨势佩戴（武将 aptitude ≠ 技三势，符合历史即可），
    //   原「STRATEGIC_APTITUDE 三势对照表 + 跨势 warn」已删，勿再加此类校验。

    // 11.6. [NEW 2026-07-08] 武将技配置深检：全部技能格的悬空引用 + aptitude 缺失
    //   （原「三格类别错配」检查已按主人 2026-07-13 决定删除，见下方注释）
    {
        const tacIdSet = new Set(data.tacticalSkills.map(s => s.id));
        // 战略技合法性统一交规则 11.7 白名单校验，此处只查战术格悬空引用
        for (const [fId, g] of Object.entries(data.generals)) {
            const prof = data.profiles[g.generalId];
            if (!prof) continue;
            // 引用了技能目录中不存在的 ID（会导致战斗时查不到技）
            const refs: Array<[string, string | undefined, Set<string>]> = [
                ['战术技(通用)', prof.tacticalSkillId, tacIdSet],
                ['优势格', prof.advantageSkillId, tacIdSet],
                ['均势格', prof.balanceSkillId, tacIdSet],
                ['劣势格', prof.disadvantageSkillId, tacIdSet],
                ['攻·优势格', prof.atkAdvantageSkillId, tacIdSet],
                ['攻·均势格', prof.atkBalanceSkillId, tacIdSet],
                ['攻·劣势格', prof.atkDisadvantageSkillId, tacIdSet],
                ['守·优势格', prof.defAdvantageSkillId, tacIdSet],
                ['守·均势格', prof.defBalanceSkillId, tacIdSet],
                ['守·劣势格', prof.defDisadvantageSkillId, tacIdSet],
            ];
            for (const [label, id, set] of refs) {
                if (id && !set.has(id)) {
                    issues.push({ level: 'error', msg: `武将 "${g.generalName}"(${g.generalId}) ${label} ${id} 在技能目录中不存在`, factionId: fId });
                }
            }
            // 三势天赋缺失（技能格缺失已由规则 11.9 六技配齐统一报 error，此处不重复）
            if (!prof.aptitude) {
                issues.push({ level: 'warn', msg: `武将 "${g.generalName}"(${g.generalId}) 缺 aptitude三势`, factionId: fId });
            }
            // 【主人定 2026-07-13】格位与技能三类（优/均/劣）不要求匹配，符合历史即可：
            //   格位只决定"何时放"（攻守×兵力局），技能类别只是播报分类。实测六格约 40% 跨类，
            //   属正常配置。原「类别不符」warn 已删，勿再加格位×技类的匹配校验。
        }
    }

    // 11.7. 战略技白名单校验：名将佩戴的战略技必须在白名单内。
    // 技能是否至少有人使用统一交给规则 11.8，避免重复报错。
    {
        const strNameById = new Map(data.strategicSkills.map(s => [s.id, s.displayName]));
        const nameOf = (id: string) => strNameById.get(id) ?? id;

        // str_11 长驱深入（远征技）主人定：佩戴放行、不报错，也不参与覆盖检查。
        //   【主人定 2026-07-13】战略技允许跨势佩戴（武将 aptitude ≠ 技三势，只要符合历史即可）：
        //   不校验、不报 warn。勿再加"三势不符/跨势"类检查。
        const WEAR_EXEMPT_IDS = new Set(['str_11']);
        for (const [fId, g] of Object.entries(data.generals)) {
            const prof = data.profiles[g.generalId];
            if (!prof || prof.tier !== 'famous') continue;
            const sid = prof.strategicSkillId;
            if (!sid) continue; // 「名将缺战略技」已由规则 11.5 报，不重复
            if (WEAR_EXEMPT_IDS.has(sid)) continue; // 长驱深入除外：不报非法
            if (!CANONICAL_STRATEGIC_IDS.has(sid)) {
                issues.push({ level: 'error', msg: `名将 "${g.generalName}"(${g.generalId}) 佩戴的 ${sid}（${nameOf(sid)}）不是合法战略技，请改配白名单内的战略技`, factionId: fId });
            }
        }
    }

    // 11.8. 技能覆盖：当前攻防六槽中的每个 ts_* 都必须有人佩戴；战略技由随机池驱动（见 serverCheckGeneralSkillCoverage）。
    // 排除：长驱深入（远征）、据险而守（关隘）、守土继绝（文化中心）。
    // tacticalSkillId 与旧三槽只是兼容回退，不计作“有人使用”，避免废弃字段造成假通过。
    {
        const coverage = serverCheckGeneralSkillCoverage(data);
        for (const s of coverage.unusedTactical) {
            issues.push({ level: 'error', msg: `战术技 "${s.displayName}"(${s.id}) 未出现在任何武将的攻防六槽（所有战术技都必须有人使用）` });
        }
        for (const s of coverage.unusedStrategic) {
            issues.push({ level: 'error', msg: `战略技 "${s.displayName}"(${s.id}) 无任何武将佩戴（所有可分配战略技都必须有人使用）` });
        }
    }

    // 11.9.（已废弃 2026-08-30）攻防六槽不再驱动战斗选技，不校验是否配齐。
    // 当前选技由 getSituationalSkillPool 按三势从通用池与本人专属技中随机抽取。

    // 11.10. [NEW 2026-07-13] 档案键 ≠ generalId 字段（批量修复脚本截断事故的检出）
    //   GENERAL_PROFILES 的键与条目内 generalId 必须一致；不一致时读 profile.generalId 的逻辑全部错乱。
    for (const [key, gid] of Object.entries(data.profileIdMismatches ?? {})) {
        issues.push({ level: 'error', msg: `武将档案 "${key}" 的 generalId 字段是 '${gid}'，与键不一致（疑似批量脚本截断），请改回 '${key}'` });
    }

    // 11.11.（已废弃 2026-07-14）原校验：sourceQuote 含【武将名】的技，该武将六槽必须装它。
    //   与新典故主系统不兼容——典故主=归属（这技历史上属于谁），不要求该武将必装它；
    //   一将可拥有多个签名技（不同六计），但六槽只有 6 个、按六计各装一个，装不下的签名技只挂归属不出场。
    //   且它读的是旧的 sourceQuote【名字】而非现在权威的内联 ownerName，双重过时。故移除。

    // 11.12.（已废弃 2026-08-18）六槽六计齐全校验：六槽字段已废弃（铁律一 08-04），
    //   选技改走「不在册通用池 + 本人专属在册技」，武将专属技无需六计各一，故移除。

    // 11.13. [NEW 2026-07-22] 数值漂移：每条武将技的 magnitude / luck 区间必须命中 SE_TIERS 该家族的标准档。
    //   模板（SE_TIERS）= 武将技数值唯一标准源；杜绝手改 / 复制行 / 老数据留下带外值（曾攒出 93 条越带）。
    //   不在 SE_FAMILY 内的效果（reflect / nullify / recompute_comeback 等）无档位，跳过。luck 家族比对 [min,max]。
    {
        const tscForMag = fs.readFileSync(path.resolve(__dirname, 'src/data/TacticalSkillCatalog.ts'), 'utf-8');
        const entryRe = /\{\s*\n?\s*id:\s*'(ts_\d+)'[\s\S]*?\},?\s*\n/g;
        const seenMag = new Set<string>();
        let dm;
        while ((dm = entryRe.exec(tscForMag)) !== null) {
            const block = dm[0], sid = dm[1];
            if (seenMag.has(sid)) continue;
            seenMag.add(sid);
            const eff = (block.match(/baseEffect:\s*'(\w+)'/) || [])[1];
            if (!eff) continue;
            const family = SE_FAMILY[eff];
            if (!family) continue;
            const allow = seFamilyAllowedValues(family);
            if (allow.size === 0) continue;
            let actual: string;
            if (family === 'luck') {
                const lo = (block.match(/luckMin:\s*([\d.]+)/) || [])[1];
                const hi = (block.match(/luckMax:\s*([\d.]+)/) || [])[1];
                if (lo === undefined || hi === undefined) {
                    issues.push({ level: 'error', msg: `武将技 ${sid} 变随机缺 luckMin/luckMax` });
                    continue;
                }
                actual = `${parseFloat(lo)},${parseFloat(hi)}`;
            } else {
                const mg = (block.match(/magnitude:\s*(-?[\d.]+)/) || [])[1];
                if (mg === undefined) continue;
                actual = String(parseFloat(mg));
            }
            if (!allow.has(actual)) {
                issues.push({
                    level: 'error',
                    msg: `武将技 ${sid} 数值漂移：${eff}=${actual}，非 ${family} 家族标准档（${[...allow].join(' / ')}）；改档位走编辑器，勿手改/复制旧值。`,
                });
            }
        }
    }

    // 12. 据点名重复（仅完全同名）
    for (let i = 0; i < data.cities.length; i++) {
        for (let j = i + 1; j < data.cities.length; j++) {
            const ci = data.cities[i], cj = data.cities[j];
            if (ci.name.length < 2 || cj.name.length < 2) continue;
            if (ci.name === cj.name) {
                issues.push({ level: 'error', msg: `据点 "${ci.name}"(${ci.id}) 与 "${cj.name}"(${cj.id}) 完全同名`, factionId: ci.factionId });
            }
        }
    }

    // 13. 🔴 [2026-11-07 主人令] 远征番号系统已删，此处同步移除
    //   原「精锐名重复（仅完全同名）」检查依赖区域番号表；精锐番号现随武将（FactionGenerals.eliteName），
    //   主人 2026-10-25 已定「精锐可以重复」——番号重名不再是错误，本项检查随之删除。

    // 14. 势力名重复（仅完全同名）
    for (let i = 0; i < data.factions.length; i++) {
        for (let j = i + 1; j < data.factions.length; j++) {
            const fi = data.factions[i], fj = data.factions[j];
            if (fi.name.length < 2 || fj.name.length < 2) continue;
            if (fi.name === fj.name) {
                issues.push({ level: 'error', msg: `势力 "${fi.name}"(${fi.id}) 与 "${fj.name}"(${fj.id}) 势力名完全相同`, factionId: fi.id });
            }
        }
    }

    // 15. 势力名 vs 据点名（跨类型撞名）
    const cityNameMap = new Map(data.cities.map(c => [c.name, c]));
    for (const f of data.factions) {
        if (f.name.length < 2) continue;
        const clash = cityNameMap.get(f.name);
        if (clash && clash.factionId !== f.id) {
            issues.push({ level: 'warn', msg: `势力 "${f.name}"(${f.id}) 与据点 "${clash.name}"(${clash.id}/${clash.factionId}) 同名`, factionId: f.id });
        }
    }

    // 16 & 17. 🔴 [2026-11-14 修复重复人物漏检] 全库人物防重校验：
    //   旧实现只遍历 data.generals（每势力仅取第 1 位武将）且漏掉 BattlefieldCharacters.ts 战场人物，
    //   导致同势力多将、跨势力非首位将、以及「据点武将 ↔ 战场人物」之间的重复人物完全漏报。
    //   现统一扫描 data.allGenerals（FactionGenerals 全部条目）＋ data.battlefieldCharacters（战场人物总表）：
    //   (a) 同一 generalId 出现多次（同表重复或跨表重复）
    //   (b) 人物姓名完全相同，或去标点/空白/中点归一化后相同（如「耶律留哥」vs「耶律·留哥」）
    //   (c) 泛指条目（「XX首领/主将/守将/统帅/头目」）去掉后缀后与实名人物撞名（如「尼堪外兰首领」vs「尼堪外兰」）
    //   (d) 同一专图立绘路径被多个 generalId 共用
    //   (e) 人物各分表源码内同一键重复写多次（后者静默覆盖前者）
    {
        const allPeople = [
            ...data.allGenerals.map((g) => ({
                generalId: g.generalId,
                generalName: g.generalName,
                portrait: g.portrait,
                factionId: g.factionId,
                sourceLabel: '武将',
            })),
            ...(data.battlefieldCharacters ?? []).map((g) => ({
                generalId: g.generalId,
                generalName: g.generalName,
                portrait: g.portrait,
                factionId: g.factionId,
                sourceLabel: '战场人物',
            })),
        ].filter((p) => !skipFactions.has(p.factionId));

        // 17a. generalId 全局唯一
        const byGid = new Map<string, typeof allPeople>();
        for (const p of allPeople) {
            if (!p.generalId) continue;
            if (!byGid.has(p.generalId)) byGid.set(p.generalId, []);
            byGid.get(p.generalId)!.push(p);
        }
        for (const [gid, list] of byGid) {
            if (list.length > 1) {
                issues.push({
                    level: 'error',
                    msg: `人物 ID "${gid}" 重复出现 ${list.length} 次: ${list.map((x) => `${x.sourceLabel}"${x.generalName}"(${x.factionId})`).join(' 与 ')}`,
                    factionId: list[0].factionId,
                });
            }
        }

        // 16a & 16b. 精确同名 + 归一化同名
        const byNormName = new Map<string, typeof allPeople>();
        for (const p of allPeople) {
            const norm = serverNormalizePersonName(p.generalName);
            if (!norm) continue;
            if (!byNormName.has(norm)) byNormName.set(norm, []);
            byNormName.get(norm)!.push(p);
        }
        for (const [, list] of byNormName) {
            const distinctIds = new Set(list.map((x) => x.generalId));
            if (distinctIds.size > 1) {
                const exactSame = new Set(list.map((x) => x.generalName)).size === 1;
                issues.push({
                    level: 'error',
                    msg: exactSame
                        ? `人物 "${list[0].generalName}" 重名重复: ${list.map((x) => `${x.sourceLabel} ${x.factionId}(${x.generalId})`).join(' 与 ')}`
                        : `人物异写重复: ${list.map((x) => `${x.sourceLabel}"${x.generalName}"(${x.generalId}@${x.factionId})`).join(' 与 ')}`,
                    factionId: list[0].factionId,
                });
            }
        }

        // 16c. 泛指后缀（「XX首领/主将/守将/统帅/头目」）撞实名人物
        for (const p of allPeople) {
            const norm = serverNormalizePersonName(p.generalName);
            const stripped = norm.replace(/(首领|主将|守将|统帅|头目)$/, '');
            if (stripped === norm || stripped.length < 2) continue;
            const clashes = (byNormName.get(stripped) ?? []).filter((x) => x.generalId !== p.generalId);
            for (const c of clashes) {
                issues.push({
                    level: 'error',
                    msg: `泛指与实名重复: ${p.sourceLabel}"${p.generalName}"(${p.generalId}@${p.factionId}) 与 ${c.sourceLabel}"${c.generalName}"(${c.generalId}@${c.factionId})`,
                    factionId: p.factionId,
                });
            }
        }

        // 17b. 同一专图立绘路径被多个 generalId 共用
        const byPortrait = new Map<string, typeof allPeople>();
        for (const p of allPeople) {
            const pp = serverNormalizePortraitPath(p.portrait ?? '').trim().toLowerCase();
            if (!pp) continue;
            if (!byPortrait.has(pp)) byPortrait.set(pp, []);
            byPortrait.get(pp)!.push(p);
        }
        for (const [, list] of byPortrait) {
            const distinctIds = new Set(list.map((x) => x.generalId));
            if (distinctIds.size > 1) {
                issues.push({
                    level: 'error',
                    msg: `立绘 "${list[0].portrait}" 被多位人物共用: ${list.map((x) => `${x.sourceLabel}"${x.generalName}"(${x.generalId}@${x.factionId})`).join(' 与 ')}`,
                    factionId: list[0].factionId,
                });
            }
        }

        // 17c. 人物辅助分表内同一键重复声明（防后者静默覆盖前者）
        const auxKeyTables: Array<{ label: string; relPath: string; keyRe: RegExp }> = [
            { label: 'GeneralLifeYears.ts', relPath: 'src/data/GeneralLifeYears.ts', keyRe: /^\s*'?([A-Za-z0-9_]+)'?\s*:\s*[\[{]/ },
            { label: 'GeneralCenturies.ts', relPath: 'src/data/GeneralCenturies.ts', keyRe: /^\s*'?([A-Za-z0-9_]+)'?\s*:\s*-?\d+/ },
            { label: 'GeneralEra.ts', relPath: 'src/data/GeneralEra.ts', keyRe: /^\s*'?([A-Za-z0-9_]+)'?\s*:\s*'(?:antiquity|feudal|castle|imperial)'/ },
            { label: 'GeneralCulture.ts', relPath: 'src/data/GeneralCulture.ts', keyRe: /^\s*'?([A-Za-z0-9_]+)'?\s*:\s*'[A-Z0-9_]+'/ },
            { label: 'general-skills/profiles.ts', relPath: 'src/data/general-skills/profiles.ts', keyRe: /^\s*([A-Za-z0-9_]+)\s*:\s*\{\s*generalId:/ },
            { label: 'BattlefieldCharacters.ts', relPath: 'src/data/BattlefieldCharacters.ts', keyRe: /^\s*([A-Za-z0-9_]+)\s*:\s*\{\s*generalId:/ },
        ];
        for (const tbl of auxKeyTables) {
            const abs = path.resolve(__dirname, tbl.relPath);
            if (!fs.existsSync(abs)) continue;
            const lines = fs.readFileSync(abs, 'utf-8').split(/\r?\n/);
            const seenLines = new Map<string, number[]>();
            for (let i = 0; i < lines.length; i++) {
                const raw = lines[i];
                const cAt = findLineCommentStart(raw);
                const cleanLn = cAt >= 0 ? raw.slice(0, cAt) : raw;
                const m = cleanLn.match(tbl.keyRe);
                if (!m) continue;
                const k = m[1];
                if (!seenLines.has(k)) seenLines.set(k, []);
                seenLines.get(k)!.push(i + 1);
            }
            for (const [k, lns] of seenLines) {
                if (lns.length > 1) {
                    issues.push({
                        level: 'error',
                        msg: `${tbl.label} 存在重复键 "${k}"（第 ${lns.join(', ')} 行，后者会静默覆盖前者）`,
                    });
                }
            }
        }
    }

    return {
        issues,
        stats: {
            attackStyle: {
                registered: { covered: attackStyleCovered, total: Object.keys(data.generals).length },
                famous: { covered: famousAttackStyleCovered, total: famousTotal },
            },
        },
    };
}
