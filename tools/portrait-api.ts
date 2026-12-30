/**
 * 立绘调校、选图、绑图的写盘接口。开发版（vite.config.ts）和直播版（tools/live-server/serve.mjs）共用这一份，
 * F2 在两边用法、存盘位置、冲突保护都一样。直播版由 node 直接加载，这里只能写可直接擦除的类型，不能用 enum 等语法。
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { execFile } from 'node:child_process';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { pinyin } from 'pinyin-pro';
import sharp from 'sharp';
import { keepReplacedValue, reconcileAndReport, recordManualSave, recordPaths } from './lib/portrait_adjust_ledger.mjs';

// Windows：sharp 默认按路径缓存打开的文件，源 webp 会被占住，绑定改名必报 EBUSY。
try { sharp.cache({ files: 0 }); } catch { /* 旧版 sharp 无此参数时忽略 */ }

export type PortraitApi = Record<string, (req: IncomingMessage, res: ServerResponse) => void>;

/** root＝项目根目录；onWrite＝写盘后通知（开发版用它压住整页刷新） */
export function createPortraitApi(root: string, onWrite: () => void = () => { }): PortraitApi {
    const api: PortraitApi = {};
    // ========================================================
    // [NEW 2026-06-13] 立绘显示调校 portrait_adjust.ts
    // ========================================================
    const portraitAdjustPath = path.resolve(root, 'src/data/portrait_adjust.ts');

    // 开调校页、开 F2、开战都会读这张表，顺便按账本核对（全库约 0.1 秒，20 秒内不重复）。
    let lastReconcileAt = 0;
    api['/api/portrait-adjust'] = (req, res) => {
        if (req.method !== 'GET') {
            res.statusCode = 405;
            res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
            return;
        }
        if (Date.now() - lastReconcileAt > 20_000) {
            lastReconcileAt = Date.now();
            reconcileAndReport(root, { beforeWrite: onWrite });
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
    };

    api['/api/portrait-catalog'] = (req, res) => {
        if (req.method !== 'GET') {
            res.statusCode = 405;
            res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
            return;
        }
        try {
            const catalog = serverBuildPortraitCatalog(path.resolve(root, 'public/assets'));
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(catalog));
        } catch (err: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: err.message }));
        }
    };

    // 调校页点 PNG 立绘 → 在原夹生成同名 .webp（765 宽，与立绘库一致）。原 PNG 不动不删。
    api['/api/convert-portrait-png'] = (req, res) => {
        if (req.method !== 'POST') {
            res.statusCode = 405;
            res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
            return;
        }
        const bodyChunks: Buffer[] = [];
        req.on('data', (chunk) => collectBodyChunk(bodyChunks, chunk));
        req.on('end', async () => {
            res.setHeader('Content-Type', 'application/json');
            try {
                const source = String(JSON.parse(Buffer.concat(bodyChunks).toString('utf-8')).path ?? '');
                if (!/^\/assets\/[^/]+\/[^/]+\.png$/i.test(source)) throw new Error(`非法 PNG 路径：${source}`);
                const assetsRoot = path.resolve(root, 'public/assets');
                const abs = serverWebPathToAbs(assetsRoot, source);
                const destAbs = abs.replace(/\.png$/i, '.webp');
                const destWeb = source.replace(/\.png$/i, '.webp');
                // 同名 webp 已在就直接用，绝不覆盖
                if (!fs.existsSync(destAbs)) {
                    const buf = await sharp(fs.readFileSync(abs))
                        .resize({ width: 765, withoutEnlargement: true })
                        .webp({ quality: 90, alphaQuality: 100, effort: 5 })
                        .toBuffer();
                    fs.writeFileSync(destAbs, buf);
                    onWrite();
                    console.log(`✅ [ConvertPortrait] ${source} → ${destWeb}`);
                }
                res.end(JSON.stringify({ ok: true, path: destWeb }));
            } catch (err: any) {
                console.error('❌ [ConvertPortrait] Failed:', err);
                res.statusCode = 500;
                res.end(JSON.stringify({ ok: false, error: err.message }));
            }
        });
    };

    // F2「对齐头部」：测一张图的眼睛位置和头脸大小。只读，不改图也不写调校表。
    api['/api/portrait-head-measure'] = (req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        const fail = (status: number, reason: string) => {
            res.statusCode = status;
            res.end(JSON.stringify({ ok: false, reason }));
        };
        if (req.method !== 'GET') { fail(405, 'Method not allowed'); return; }
        const web = new URL(req.url ?? '', 'http://x').searchParams.get('path') ?? '';
        if (!/^\/assets\/[^./\\][^/\\]*\/[^/\\]+\.(webp|png)$/i.test(web)) { fail(400, '非法图片路径'); return; }
        const abs = serverWebPathToAbs(path.resolve(root, 'public/assets'), web);
        const script = path.resolve(root, 'tools/PortraitAlign/align_one.py');
        execFile(process.platform === 'win32' ? 'py' : 'python3', ['-B', script, abs], { timeout: 20000, windowsHide: true }, (err, stdout, stderr) => {
            if (err) {
                console.error('❌ [PortraitHead] 测量失败:', stderr || err.message);
                fail(500, '测量程序出错');
                return;
            }
            res.end(stdout.trim());
        });
    };

    api['/api/portrait-thumb'] = (req, res) => {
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
        if (!/^\/assets\/[^/]+\/[^/]+\.(webp|png)$/i.test(q)) {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: '非法图片路径' }));
            return;
        }
        const abs = path.resolve(root, 'public', q.replace(/^\//, ''));
        if (!abs.startsWith(path.resolve(root, 'public', 'assets')) || !fs.existsSync(abs)) {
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
        const cacheDir = path.resolve(root, '.cache', 'portrait-thumbs');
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
    };

    api['/api/save-portrait-adjust'] = (req, res) => {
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
                // 不带此头的一律拒收：没先读盘就整份写，会把别处刚存的手调盖回旧值。
                const baseMtime = req.headers['x-adjust-base-mtime'];
                if (typeof baseMtime !== 'string' || baseMtime === '') throw new Error('没有先读取最新调校表，拒绝保存');
                if (fs.existsSync(portraitAdjustPath)) {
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
                // 存盘只能加和改，不能少：送来的数据缺了哪条，就保留盘上原来那条
                const disk = serverParsePortraitAdjustExport(fs.readFileSync(portraitAdjustPath, 'utf-8'));
                const before = (disk.images ?? {}) as Record<string, PortraitValue>;
                const images = { ...before, ...(data.images as Record<string, PortraitValue> | undefined) };
                for (const [web, v] of Object.entries(images)) {
                    const old = before[web];
                    images[web] = {
                        scale: Number.isFinite(v?.scale) ? v.scale : old?.scale ?? 1,
                        offsetX: Number.isFinite(v?.offsetX) ? v.offsetX : old?.offsetX ?? 0,
                        offsetY: Number.isFinite(v?.offsetY) ? v.offsetY : old?.offsetY ?? 0,
                    };
                }
                const content = serverFormatPortraitAdjustFile({
                    folders: { ...disk.folders, ...(data.folders as Record<string, unknown> | undefined) },
                    images,
                    folderGuides: { ...disk.folderGuides, ...(data.folderGuides as Record<string, unknown> | undefined) },
                });
                const backupFile = serverBackupPortraitAdjust(portraitAdjustPath);
                // 先记账再写表：万一写表失败，下次核对会按账本补上
                recordManualSave(root, before, images);

                serverSafeWriteFileSync(portraitAdjustPath, content);
                onWrite();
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
    };

    // 内容完全相同的立绘分组（供「调好一张，重复图自动跟随」）
    // 同一张图的正确缩放位移必然相同，所以同步是可证明正确的，不是启发式。
    api['/api/portrait-duplicates'] = (_req, res) => {
        const skip = new Set(['avg', 'chongfu', 'inbox', 'bgm_backup']);
        const assetsDir = path.resolve(root, 'public/assets');
        const byHash = new Map<string, string[]>();
        try {
            for (const d of fs.readdirSync(assetsDir, { withFileTypes: true })) {
                if (!d.isDirectory() || skip.has(d.name)) continue;
                for (const f of fs.readdirSync(path.join(assetsDir, d.name))) {
                    if (!/\.webp$/i.test(f)) continue;
                    const abs = path.join(assetsDir, d.name, f);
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
    };

    const publicAssetsRoot = path.resolve(root, 'public/assets');
    const factionGeneralsPath = path.resolve(root, 'src/data/FactionGenerals.ts');
    const portraitCanonicalPath = path.resolve(root, 'src/config/portrait_canonical.ts');

    api['/api/portrait-inbox'] = (req, res) => {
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
    };

    api['/api/portrait-picker-catalog'] = (req, res) => {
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
    };

    api['/api/bind-general-portrait'] = (req, res) => {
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
                onWrite();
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
    };

    // 调校页「删除」：把这一张移进回收站 .local/立绘回收站/<时间>/<文件夹>/<文件名>，不直接抹掉，可撤销。
    // 只动点名的这一张；调校表一个字不碰（图恢复后调校自动生效）。
    const portraitTrashRoot = path.resolve(root, '.local/立绘回收站');
    api['/api/delete-portrait'] = (req, res) => servePortraitTrash(req, res, 'DeletePortrait', (payload) => {
        const web = String(payload.path ?? '');
        if (!/^\/assets\/[^./\\][^/\\]*\/[^/\\]+\.(webp|png)$/i.test(web) || /^\/assets\/(UI|avg)\//i.test(web)) throw new Error(`非法立绘路径：${web}`);
        const abs = serverWebPathToAbs(publicAssetsRoot, web);
        if (!fs.existsSync(abs)) throw new Error(`文件已经不在了：${web}，请点「重新加载」`);
        const trashId = String(Date.now());
        const dest = path.join(portraitTrashRoot, trashId, web.slice('/assets/'.length));
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        onWrite();   // 先压住整页刷新再动文件
        serverRenameSafe(abs, dest);
        if (fs.existsSync(abs)) throw new Error('文件被其它程序占用，没有删掉，请稍后再试');
        return { path: web, trashId };
    });

    /** 撤销删除：从回收站放回原处；原处已有同名图就不覆盖 */
    api['/api/restore-portrait'] = (req, res) => servePortraitTrash(req, res, 'RestorePortrait', (payload) => {
        const trashId = String(payload.trashId ?? '');
        if (!/^\d+$/.test(trashId)) throw new Error('非法回收编号');
        const dir = path.join(portraitTrashRoot, trashId);
        // 网盘会往文件夹里塞 desktop.ini，只认子文件夹和图片
        const folder = fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).find((d) => d.isDirectory())?.name : undefined;
        const file = folder ? fs.readdirSync(path.join(dir, folder)).find((f) => /\.(webp|png)$/i.test(f)) : undefined;
        if (!folder || !file) throw new Error('回收站里找不到这张图');
        const web = `/assets/${folder}/${file}`;
        const abs = serverWebPathToAbs(publicAssetsRoot, web);
        if (fs.existsSync(abs)) throw new Error(`原位置已有同名图，没有覆盖：${web}`);
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        onWrite();
        serverRenameSafe(path.join(dir, folder, file), abs);
        return { path: web };
    });
    return api;
}

/** 删除／撤销两个接口共用的收包与报错 */
function servePortraitTrash(
    req: Parameters<PortraitApi[string]>[0],
    res: Parameters<PortraitApi[string]>[1],
    tag: string,
    run: (payload: { path?: unknown; trashId?: unknown }) => Record<string, unknown>,
): void {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (req.method !== 'POST') {
        res.statusCode = 405;
        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
        return;
    }
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => collectBodyChunk(chunks, chunk));
    req.on('end', () => {
        try {
            const result = run(JSON.parse(Buffer.concat(chunks).toString('utf-8')));
            console.log(`✅ [${tag}] ${result.path}`);
            res.end(JSON.stringify({ ok: true, ...result }));
        } catch (err: any) {
            console.error(`❌ [${tag}] Failed:`, err);
            res.statusCode = 500;
            res.end(JSON.stringify({ ok: false, error: err.message }));
        }
    });
}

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
export function collectBodyChunk(chunks: Buffer[], chunk: unknown): void {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf-8'));
}

export function serverSafeWriteFileSync(file: string, content: string): void {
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

type PortraitValue = { scale: number; offsetX: number; offsetY: number };

/** 写调校表前滚动备份：同一分钟只存首份，只留最近 120 份。更早的看账本和 git */
function serverBackupPortraitAdjust(portraitAdjustPath: string): string {
    const backupDir = path.join(path.dirname(portraitAdjustPath), 'portrait_adjust_backups');
    fs.mkdirSync(backupDir, { recursive: true });
    const ts = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12); // YYYYMMDDHHmm
    const backupFile = path.join(backupDir, `portrait_adjust_${ts}.ts`);
    if (!fs.existsSync(backupFile)) {
        fs.copyFileSync(portraitAdjustPath, backupFile);
        const stale = fs.readdirSync(backupDir).filter((f: string) => /^portrait_adjust_\d{12}\.ts$/.test(f)).sort().reverse().slice(120);
        for (const f of stale) fs.unlinkSync(path.join(backupDir, f));
    }
    return backupFile;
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

        const files = fs.readdirSync(dirPath);
        const webpNames = new Set(files.filter((f) => /\.webp$/i.test(f)).map((f) => f.toLowerCase()));
        for (const file of files) {
            // 还没生成同名 webp 的 PNG 也列出来，等调校页点选转换
            const pendingPng = /\.png$/i.test(file) && !webpNames.has(file.toLowerCase().replace(/\.png$/, '.webp'));
            if (!file.toLowerCase().endsWith('.webp') && !pendingPng) continue;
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

export function serverEscapeRegExp(text: string): string {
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

    const root = path.resolve(publicAssetsRoot, '../..');
    // 绑定后同步 portrait_adjust 调校数据：改名跟随迁移 + 源图调校 → 目标路径（防位置/缩放丢失）
    try {
        const portraitAdjustPath = path.resolve(path.dirname(factionGeneralsPath), 'portrait_adjust.ts');
        if (fs.existsSync(portraitAdjustPath)) {
            const adjText = fs.readFileSync(portraitAdjustPath, 'utf-8');
            const adjData = serverParsePortraitAdjustExport(adjText);
            adjData.images = adjData.images ?? {};
            let changed = false;
            // 文件改名（旧图转闲置 / 闲置图认领改名）→ 调校记录跟着新名字走：
            // 以前只复制源图调校，被顶掉的旧图调校留在死路径下成孤儿，下次选用该闲置图时位置丢失
            const migrated = new Set<string>();
            // 搬来的图从没调过，新名字上却压着别的图的旧数值：留底后让位，不能套到它头上
            const dropForeign = (web: string) => {
                const old = adjData.images![web];
                if (old === undefined) return;
                keepReplacedValue(root, web, old as PortraitValue);
                delete adjData.images![web];
                changed = true;
            };
            for (const mv of adjustMoves) {
                const v = adjData.images[mv.from];
                if (v === undefined) { dropForeign(mv.to); continue; }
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
                } else if (sourceWebPath !== destWeb) dropForeign(destWeb);
            }
            if (changed) {
                const content = serverFormatPortraitAdjustFile(adjData);
                serverBackupPortraitAdjust(portraitAdjustPath);
                recordPaths(root, adjData.images, [destWeb, ...adjustMoves.map((mv) => mv.to)]);
                serverSafeWriteFileSync(portraitAdjustPath, content);
            }
            reconcileAndReport(root);   // 源图以前在别的名字下调过，这里补上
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

/** 归一化立绘路径：反斜杠→正斜杠、去盘符/public 前缀、补前导斜杠 → 统一 /assets/.../x.png。
 *  兼容直接粘贴 Windows 路径（C:\...\public\assets\X\y.png、assets\X\y.png 等），防写坏 TS 文件。 */
export function serverNormalizePortraitPath(p: string): string {
    if (!p) return p;
    const s = p.replace(/\\/g, '/');
    const i = s.toLowerCase().indexOf('/assets/');
    if (i >= 0) return s.slice(i);
    const j = s.toLowerCase().indexOf('assets/');
    if (j >= 0) return '/' + s.slice(j);
    return s;
}
