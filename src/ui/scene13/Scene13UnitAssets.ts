/**
 * 兵模、抛射物、特效素材的懒加载与抠绿染色（填 bank / projBank / fxBank）。
 *
 * [2026-12-24 主人令整理 Scene13WarLayer.ts] 从主文件原样搬出，逻辑一行未改；写法同 Scene13Render.ts：
 * 函数以 `this: Scene13WarLayer` 调用，状态仍在战斗主类上。
 */
import type { Scene13WarLayer } from '../Scene13WarLayer';
import { SPRITE_PATHS } from '../../config/UnitAssets';
import { fetchSpriteMeta } from '../../assets/spriteMeta';
import { SpriteTinter } from '../../systems/tinting/SpriteTinter';
import DechromaWorker from '../../workers/DechromaWorker?worker';
import { FX_CFG, NO_ATTACK_ANIM, PROJ_ASSET_KEY } from './Scene13ProjectilesAndFx';
import { ensureCleanImage } from './Scene13SpriteCache';
import type { FxAsset, FxDir, WarBank } from './Scene13Types';
import { DE_DYN_DIRS, RANGED_TYPES } from './Scene13UnitTables';

/** 懒建抠绿 Worker。 */
function ensureDechromaWorker(this: Scene13WarLayer): Worker {
    if (this.dechromaWorker) return this.dechromaWorker;
    const w = new DechromaWorker();
    w.onmessage = (e: MessageEvent<{ id: number; dataUrl: string }>) => {
        const { id, dataUrl } = e.data;
        const cb = this.dechromaCallbacks.get(id);
        if (cb) {
            this.dechromaCallbacks.delete(id);
            cb(dataUrl);
        }
    };
    this.dechromaWorker = w;
    return w;
}

/** 抠绿 → dataUrl，全程在 Worker 里做（getImageData 回读 + 逐像素 + PNG 编码），主线程不阻塞。失败返回空串。 */
function dechromaToDataUrl(this: Scene13WarLayer, img: HTMLImageElement): Promise<string> {
    return createImageBitmap(img)
        .then((bitmap) => {
            const worker = ensureDechromaWorker.call(this);
            const id = this.dechromaMsgId++;
            return new Promise<string>((resolve) => {
                this.dechromaCallbacks.set(id, resolve);
                worker.postMessage({ id, bitmap }, [bitmap]);
            });
        })
        .catch(() => '');
}

/** 读 AoE2 DE 素材的 `_meta.json`（帧数 + 每方向 box 尺寸/hotspot 偏移），映射到 slot。 */
export async function loadDynMeta(this: Scene13WarLayer, dir: string): Promise<{ dyn: NonNullable<WarBank['dyn']>; frames: Record<string, number>; dur: Record<string, number> } | null> {
    // 命中缓存直接返回拷贝（见 dynMetaCache 头注：静态数据，跨战斗有效；拷贝防被调用方写污染）
    const cached = this.dynMetaCache.get(dir);
    if (cached) return { dyn: { ...cached.dyn }, frames: { ...cached.frames }, dur: { ...cached.dur } };
    try {
        const meta: any = await fetchSpriteMeta(dir);
        if (!meta) return null;
        const dyn: NonNullable<WarBank['dyn']> = {};
        const frames: Record<string, number> = {};
        const dur: Record<string, number> = {};
        // _meta.json 的 action 键 → slot；melee/charge 复用 attack 的元数据。
        const map: Record<string, string[]> = {
            idle: ['idle'], move: ['move'], attack: ['atk', 'melee', 'charge'], death: ['die'],
        };
        for (const [act, slots] of Object.entries(map)) {
            if (!meta[act]) continue;
            for (const slot of slots) {
                dyn[slot] = meta[act].dirs;
                frames[slot] = meta[act].frames;
                if (typeof meta[act].dur === 'number') dur[slot] = meta[act].dur;
            }
        }
        this.dynMetaCache.set(dir, { dyn, frames, dur });   // 只缓存成功结果，失败留给下次重试
        return { dyn: { ...dyn }, frames: { ...frames }, dur: { ...dur } };
    } catch { return null; }
}

export function preserveCompletedBank(this: Scene13WarLayer): void {
    // 仍有在途帧或延后动作时绝不入缓存：否则下一场会把“半套素材”误判为已经齐全。
    if (!this.assetsReadyOnce || this.pending !== 0 || this.deferredAssetLoads.length !== 0) return;
    if (Object.keys(this.bank).length === 0) return;
    this.completedBankCache = {
        // 与 start() 里的 bankCacheKey 同口径：按**显示势力**（panshu 占位侧按主将势力染色）
        key: [this.paintFaction(0), this.paintFaction(1)].join('|'),
        bank: this.bank,
        sides: this.bankSides,
    };
}

export function ensureType(this: Scene13WarLayer, key: string, side: 0 | 1): void {
    // 只准备实际出场方的染色；同兵种出现在双方时分别补齐，共享原图和元数据。
    let sides = this.bankSides.get(key);
    if (sides?.has(side)) return;
    if (!sides) { sides = new Set(); this.bankSides.set(key, sides); }
    sides.add(side);
    const gen = this.assetGen;
    const faction = this.paintFaction(side);
    try {
        const assets = (SPRITE_PATHS.UNIT_ASSETS as Record<string, any>)[key];
        if (!assets) { this.bank[key] = { realMelee: false, noAttackAnim: false, fh: 84, isDE: false, frames: {}, sets: { move: [[], []], atk: [[], []], die: [[], []], melee: [[], []], charge: [[], []], idle: [[], []] } }; return; }
        const existing = this.bank[key];
        const b: WarBank = existing ?? { realMelee: false, noAttackAnim: false, fh: 84, isDE: false, frames: {}, sets: { move: [[], []], atk: [[], []], die: [[], []], melee: [[], []], charge: [[], []], idle: [[], []] } };
        // 🔴 AoE2 DE 动态帧框：读 `_meta.json`（帧数 + hotspot 偏移），渲染走 hotspot 对齐。
        const _firstUrl: string = (assets.MOVE?.[0] ?? assets.ATTACK?.[0] ?? assets.IDLE?.[0] ?? assets.DEATH?.[0] ?? '') as string;
        const isDE = _firstUrl.includes('/SUCAI/') || DE_DYN_DIRS.some(dir => _firstUrl.includes(dir));
        b.isDE = isDE;
        if (isDE && !existing) {
            const dir = _firstUrl.substring(0, _firstUrl.lastIndexOf('/') + 1);
            this.pending++;
            this.loadDynMeta(dir).then(meta => {
                if (gen !== this.assetGen) return;
                if (meta) { b.dyn = meta.dyn; Object.assign(b.frames, meta.frames); b.dur = meta.dur; }
            }).finally(() => { if (gen === this.assetGen) this.pending--; });
        }
        const ranged = RANGED_TYPES.has(key);
        // 远程：atk = SHOOT（射击 +40），melee = ATTACK（近战 +8）；近战/骑兵：atk = ATTACK
        // 冲锋组：**象兵 637-644 / 弓骑 688-695**（2026-08-11 主人口述）。
        // 🔴 冲锋属于「进攻的一种」，所以攻击时在**攻击帧和冲锋帧之间来回切**，
        //    不是拿它当赶路动画（我一度把突骑赶路改成冲锋，被主人纠正）。
        const atkUrls = ranged ? (assets.SHOOT ?? assets.ATTACK ?? []) : (assets.ATTACK ?? []);
        const meleeUrls = ranged ? (assets.ATTACK ?? []) : [];
        // 两套图完全一样 = 没有真正的近战动作（DE 素材普遍如此），贴脸时就别切姿态掐弹丸
        b.realMelee = meleeUrls.length > 0 && meleeUrls.join('|') !== atkUrls.join('|');
        // 没有攻击动作的兵种（攻击帧与待命帧字节相同），清单由离线扫描生成，见 NO_ATTACK_ANIM
        b.noAttackAnim = NO_ATTACK_ANIM.has(key);
        const groups: [string, string[]][] = [
            ['move', assets.MOVE ?? []],
            ['atk', atkUrls],
            ['melee', meleeUrls],
            ['die', assets.DEATH ?? []],
            ['charge', assets.CHARGE ?? []],
            // 待命帧：战斗结束后的 5 秒残局用（全军待命，见 beginLinger）
            ['idle', assets.IDLE ?? []],
        ];
        for (const [slot, urls] of groups) {
            if (!urls.length) continue;
            for (let d = 0; d < 8; d++) {
                const url = urls[d % urls.length];
                if (!url) continue;
                // 🔴 [2026-10-24] 开场那轮只为 move/atk 冻画面（见下面长注释）；**开战之后**才补载的
                //    兵种（并战·夺兵倒戈来的敌方兵种就是这种）全套都按优先加载：本场的 deferred 补载
                //    队列可能有几百帧，排在队尾的话倒戈兵站桩用的 idle 帧十几秒都不到位 —— 人一直画不出来。
                const blocking = slot === 'move' || slot === 'atk' || this.assetsReadyOnce;
                const inc = blocking ? 1 : 0;
                /**
                 * 🔴 [2026-08-26 按标准「游戏合理」修·进场冻 7 秒] 只有**开场立刻要用**的
                 *    动作组才计入 pending。`pending > 0` 期间 tick() 整个 return（不推进不渲染），
                 *    探针实测 assetsReady 中位 7.3s / p90 20s —— 那就是进战斗「卡一下」。
                 *    开场画面只需要 move（列阵行军）和 atk（接敌出手）：
                 *      · die   第一个人倒下要几秒后
                 *      · melee 远程被贴身才用、charge 冲锋接敌才用
                 *      · idle  残局待命，30 秒后才可能出现
                 *    这四组照常异步加载，只是不再冻住画面（等它们到位的时间远短于用到它们的时间）。
                 *    ⚠️ 别把 move/atk 也移出去 —— 那才会出现「兵没图不显示」。
                 */
                const gen = this.assetGen;
                this.pending += inc;
                // 🔴 [2026-08-30] 取图统一走 ensureCleanImage：缓存命中 / 正在加载 / 全新加载
                //    三条路合一，**同一个 url 全场只加载+抠绿+解码一次**（见该函数注释）。
                // DE 素材（isDE）跳过抠绿：判据在透明 PNG 上恒不命中，纯浪费（见 ensureCleanImage 注释）
                const load = () => { void ensureCleanImage(url, isDE ? null : (img) => dechromaToDataUrl.call(this, img), blocking).then((clean) => {
                    if (!clean || gen !== this.assetGen) return;
                    // DE 动态帧框：帧数/hotspot 已由 loadDynMeta 的 _meta.json 填好，这里不再从宽高推（非正方形 box 会算错）。
                    if (!isDE) {
                        b.fh = clean.naturalHeight;
                        // [2026-08-15 全帧修复] 帧数 = 宽/高（每帧正方形），各动作独立：
                        //   S10DB 横排 8 帧不变；AoE2 武士/弓手 30~60 帧也正确切。
                        b.frames[slot] = clean.naturalWidth / clean.naturalHeight;
                    }
                    // 染色走 SpriteTinter 共用算法，后台线程处理像素并返回可直接绘制的位图：
                    // 🔴 不能自己「盖一层半透明势力色」——那会把贴图洗白、和素材底色混成脏色
                    //    （主人 2026-08-11 截图实锤「色不正」，一军发紫一军发黄）。
                    // SpriteTinter 限制在途位图数量，避免大批素材同时复制占满内存。
                    // 影子拆出来另画，见 Scene13UnitShade
                    return SpriteTinter.getTintedSpriteReady(clean, faction, blocking, isDE).then((tinted) => {
                        if (gen !== this.assetGen) return;
                        b.sets[slot][side][d] = tinted;
                    }).catch((e) => {
                        if (gen !== this.assetGen) return;
                        b.sets[slot][side][d] = clean;
                        console.warn('[Scene13WarLayer] 染色失败（回退原图）:', key, slot, d, e);
                    });
                }).catch((e) => {
                    console.warn('[Scene13WarLayer] 素材准备失败（回退空帧）:', key, slot, d, e);
                }).finally(() => {
                    // 🔴 pending 只减一次、且**任何**失败路径都要减：漏减 → tick 永久卡在
                    //    `pending > 0` → 演出冻结、战斗面板数字不动（2026-08-11 实锤过）。
                    //    但跨场的回调不许减（见 assetGen）：那一场的 pending 早已整体清零。
                    if (gen === this.assetGen) this.pending -= inc;
                }); };
                // 后用动作等开场素材齐全再加载，避免网络连接被死亡/残局动作占满。
                if (blocking || this.assetsReadyOnce) load();
                else this.deferredAssetLoads.push(load);
            }
        }
        this.bank[key] = b;
    } catch (e) {
        console.warn('[Scene13WarLayer] 素材加载失败（回退空帧）:', key, e);
        this.bank[key] = { realMelee: false, noAttackAnim: false, fh: 84, isDE: false, frames: {}, sets: { move: [[], []], atk: [[], []], die: [[], []], melee: [[], []], charge: [[], []], idle: [[], []] } };
    }
}

/** 读 DE 抛射物 `_meta.json`（帧数 + 帧框 + hotspot）。 */
async function loadProjMeta(this: Scene13WarLayer, dir: string): Promise<{ frames: number; box_w: number; box_h: number; anchor_x: number; anchor_y: number } | null> {
    // 同 loadDynMeta：静态数据跨战斗缓存（投射物与特效都走这里）。返回拷贝，调用方只读数值也不留隐患。
    const cached = this.projMetaCache.get(dir);
    if (cached) return { ...cached };
    try {
        const res = await fetch(`${dir}_meta.json`);
        if (!res.ok) return null;
        const meta = await res.json();
        if (meta && typeof meta.frames === 'number') this.projMetaCache.set(dir, meta);
        return meta;
    } catch { return null; }
}

/** 按需加载 DE 抛射物素材（透明底 fly_0.png，不抠绿不染色——箭/标枪/飞斧 DE 里无玩家色）。 */
export function ensureProj(this: Scene13WarLayer, key: string): void {
    if (key === 'PROJ_MAGIC' || this.projBank[key]) return;
    // 抛射物素材目录：投石索 PROJ_SLING 已提取真实小石弹素材（2026-08-18，此前误复用大炮弹 PROJ_BALL）
    const dir = `/SUCAI/${PROJ_ASSET_KEY[key] ?? key}/`;
    // 占位先立（img=null），防同一 key 重复加载；渲染时 img 未就绪就跳过不画。
    // 🔴 [2026-12-22] 弹道图、特效图**不计入 pending**：开场用不上，缺图也只是跳过不画。
    //    原来计入，又以低优先级排在几 MB 一张的建筑倒塌动画后面 ⇒ 刷新网页后的第一场晋级赛常卡在「差 7 张」
    //    （要塞着火图 8 种，战略地图已载 1 种），满 30 秒被判平重赛（探针 27 次超时里 16 次恰好差 7）。
    this.projBank[key] = { img: null, n: 8, fw: 0, fh: 0, hx: 0, hy: 0 };
    void loadProjMeta.call(this, dir).then(meta => {
        if (meta) {
            this.projBank[key].n = meta.frames;
            this.projBank[key].fw = meta.box_w;
            this.projBank[key].fh = meta.box_h;
            this.projBank[key].hx = meta.anchor_x;
            this.projBank[key].hy = meta.anchor_y;
        }
        const im = new Image();
        im.fetchPriority = 'high';   // 一两 KB 的小图，先到先用，第一轮放箭就画得出来
        im.onload = () => { this.projBank[key].img = im; };
        im.src = `${dir}fly_0.png`;
    });
}

/** 按需加载 DE 攻击特效（单组 1 向 / 炮口焰 8 向，各方向 box/anchor 独立）。不计入 pending，理由见 ensureProj。 */
export function ensureFx(this: Scene13WarLayer, type: string): void {
    if (this.fxBank[type]) return;
    const cfg = FX_CFG[type];
    if (!cfg) return;
    const asset: FxAsset = { dirs: [] };
    this.fxBank[type] = asset;   // 占位先立，防同一 type 重复加载
    const base = `/SUCAI_FX/${cfg.path}/`;
    for (let d = 0; d < cfg.dirs; d++) {
        const sub = cfg.dirs > 1 ? `dir${String(d).padStart(2, '0')}/` : '';
        const fd: FxDir = { img: null, n: 0, fw: 0, fh: 0, hx: 0, hy: 0 };
        asset.dirs.push(fd);
        void loadProjMeta.call(this, `${base}${sub}`).then(meta => {
            if (meta) {
                fd.n = meta.frames; fd.fw = meta.box_w; fd.fh = meta.box_h;
                fd.hx = meta.anchor_x; fd.hy = meta.anchor_y;
            }
            const im = new Image();
            im.onload = () => { fd.img = im; };
            im.src = `${base}${sub}fly_0.png`;
        });
    }
}
