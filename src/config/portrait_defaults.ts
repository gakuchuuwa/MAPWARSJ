/**
 * 战斗 UI 立绘 — **三级分配规则（AGENTS.md §十三，AI 必读）**
 *
 * ① **武将**：专属立绘（文件存在）→ 政权专夹 → 据点/出兵文化区夹。
 * ② **政权**（军团随机、无将城防等）：政权专夹 → 文化区夹。
 * ③ **14+1 文化圈**：每圈仅 **一个** 夹 `public/assets/{RegionType}/`；+1 叛军素材夹 `panjun/`（夹名沿用，不是势力）。禁止两夹并池。
 * ④ 政权专夹（litang/、yingqin/ 等）与文化区夹分离；映射表指向区夹的条目不算政权专夹。
 *
 * ⑤ **无武将据点 / 无专图武将**（2026-10-25 主人令）：
 *    · 无武将据点的守军：按据点自己的 **66 文化**（`buildingStyle`）夹随机（`getCityCulturePortraitPath`）；
 *    · 无专图武将：按他据点（`cityId`）的 66 文化夹兜底（`resolveGeneralPortraitPath` 的 `cityId`），
 *      同一武将仍按 `generalId` 定死一张。
 *    有专图 / 有武将的仍走 ①→②→③。
 *
 * 禁止：portraits/、avg/、REGION_FIELD_PORTRAIT。
 * 同夹禁重复：npm run portrait:folder-audit
 *
 * 素材约定：全部 PNG 未镜像时目视**右侧**。
 * CombatUI：左攻不 scaleX、右守 scaleX(-1)，二人相向中央。
 */
import type { IBattleUnit } from '../core/CombatSystem';
import { CITIES_V2 } from '../data/cities_v2';
import { STARTING_CAPITALS } from '../data/StartingCapitals';
import {
    resolveCityCulture66,
    resolveUnitCultureRegion,
    type CultureCombatRole,
} from '../systems/CultureRegion';
import { CULTURE_62_GROUPS, LAYER3_CUSTOM_GROUPS, toCulture66 } from '../systems/CultureHierarchy';
import { getFactionCultureAt } from '../data/FactionCulture';
import { getCityRegion, REGION_ORDER, type RegionType } from '../systems/RegionSystem';
import _allPortraitPaths from 'virtual:portrait-manifest';

/** PNG 内人物默认目视方向（未做 scaleX 时） */
export type PortraitSourceFacing = 'left' | 'right';

/** 全库立绘统一朝右 */
export const DEFAULT_PORTRAIT_SOURCE_FACING: PortraitSourceFacing = 'right';

/** 从 URL 或参战单位推断 PNG 目视方向（当前恒为朝右） */
export function resolvePortraitSourceFacing(
    _unit?: IBattleUnit,
    _portraitPath?: string,
): PortraitSourceFacing {
    return DEFAULT_PORTRAIT_SOURCE_FACING;
}

/** 左攻右守相向中央：攻方应朝右、守方应朝左 */
export function shouldMirrorPortraitForSide(
    side: 'attacker' | 'defender',
    sourceFacing: PortraitSourceFacing = DEFAULT_PORTRAIT_SOURCE_FACING,
): boolean {
    return side === 'attacker' ? sourceFacing === 'left' : sourceFacing === 'right';
}

export function getCulturePortraitRole(unit: IBattleUnit): CultureCombatRole {
    return unit.unitType === 'city' ? 'garrison' : 'field';
}

// ── 全库扫描 + 14 文化区打底池（夹名 = RegionType，与 cities_v2.region 一一对应）──
// 立绘路径清单来自 virtual:portrait-manifest（vite 插件 fs 扫描 public/assets，纯字符串数组）。
// 旧实现用 import.meta.glob('?url') 会把每张图字节也打包进 dist（700 张 hash 重复图 / +718MB）；
// 这里只需文件名列表，运行时仍走 /assets/.. 原图，故改纯清单，零字节打包。

/** 将 Vite ?url 结果规范为 `/assets/...`  web 路径 */
export function normalizePortraitWebPath(url: string): string {
    const idx = url.indexOf('/assets/');
    if (idx >= 0) return url.slice(idx);
    try {
        return new URL(url, 'http://local').pathname;
    } catch {
        return url;
    }
}

// [2026-08-19 收敛 18 大文化] 原有 GREEK→LATIN / NUERGAN→NORTHEAST 两条别名已删：
//   这两个区已并入拉丁/东北，城池的 region 字段本身就是 LATIN/NORTHEAST，不再需要转发。
//   表保留为空，是为了将来再出「没有独立立绘目录的支文化」时有地方挂。
// 🔴 [2026-08-29] 8-28 拆出的 DE 文明区尚无独立物理立绘夹，立绘仍在各自归属的大区夹
//    （武将专图早已正确归位到这些大区夹）。无别名时这些区的立绘池为空 →
//    无武将单位 fallback 到中原（帝卡尔出中原武将，血训）。别名让新区复用大区夹，
//    穿着与武将专图同源、合理；等主人为各区建立绘夹并搬图后再清空对应条目即可。
const REGION_FOLDER_ALIASES: Partial<Record<RegionType, RegionType>> = {
    // 美洲系 → AMERICA（玛雅/马普切/穆伊斯卡/图皮/安第斯，含 aztec/inca）
    MAYANS: 'AMERICA',
    MAPUCHE: 'AMERICA',
    MUISCA: 'AMERICA',
    TUPI: 'AMERICA',
    IROQUOIS: 'AMERICA',
    CHIMU: 'AMERICA',   // [2026-09-07 订正] 原写 'ANDE'，但 public/assets/ANDE/ 根本不存在，池子为空会导致破图直出
    TARASCAN: 'AMERICA',
    TAIRONA: 'AMERICA',   // [2026-09-07 订正] 原写 'MUISCA'，但 public/assets/MUISCA/ 根本不存在，池子为空会导致破图直出
    TEHUELCHE: 'AMERICA',   // [2026-09-07 订正] 原写 'MAPUCHE'，但 public/assets/MAPUCHE/ 根本不存在，池子为空会导致破图直出
    ANDE: 'AMERICA',
    // 日耳曼系 → GERMANIC（条顿/维京/凯尔特/马扎尔/波希米亚/勃艮第/不列颠）
    TEUTONS: 'GERMANIC',
    VIKINGS: 'GERMANIC',
    MAGYAR: 'GERMANIC',
    BOHEMIANS: 'GERMANIC',
    BURGUNDIANS: 'GERMANIC',
    BRITONS: 'GERMANIC',
    // 拉丁系 → LATIN（意大利/西西里/西班牙/葡萄牙/雅典/斯巴达/马其顿/哥特）
    ITALIANS: 'LATIN',
    SICILIANS: 'LATIN',
    PORTUGUESE: 'LATIN',
    GOTHS: 'LATIN',
    // 东欧 → SLAVIC（立陶宛/波兰）
    LITHUANIANS: 'SLAVIC',
    POLES: 'SLAVIC',
    // 草原 → STEPPE（匈人）
    HUNS: 'STEPPE',
    // 东非 → AFRICA（埃塞俄比亚）
    ETHIOPIANS: 'AFRICA',
    // 南亚 → INDIA（孟加拉/瞿折罗/补噜）
    BENGALIS: 'INDIA',
    GURJARAS: 'INDIA',
    // 高加索 → 中亚（亚美尼亚/格鲁吉亚）
    ARMENIANS: 'CENTRAL_ASIA',
    GEORGIANS: 'CENTRAL_ASIA',
    // 保加利亚武将专图在西亚夹（齐米斯基=拜占庭皇帝）
    BULGARIANS: 'WEST_ASIA',
    // 8-27 拆的大区（武将专图散在原大区夹，按多数派+史实归位）
    EAST: 'GERMANIC',        // 东欧 → 北欧/日耳曼（瑞典/约克/诺夫哥罗德多数）
    THRACIAN: 'SLAVIC',      // 色雷斯/保加利亚 → 南斯拉夫
    CUMAN: 'STEPPE',         // 库曼/钦察 → 草原游牧
    PURU: 'INDIA',           // 南印度 → 印度
    ORIE: 'WEST_ASIA',       // 阿拉伯 → 西亚
    EGYPT: 'WEST_ASIA',          // 埃及 → 西亚立绘池（古埃及将领图在WEST_ASIA）
    CARTHAGE: 'BERBER',          // 迦太基 → 柏柏尔立绘池（布匿/汉尼拔图在BERBER）
    BABYLON: 'WEST_ASIA',        // 巴比伦 → 西亚立绘池（两河将领图在WEST_ASIA）
    HITTITES: 'WEST_ASIA',       // 赫梯 → 西亚立绘池（赫梯将领图在WEST_ASIA）
    ASSYRIAN: 'WEST_ASIA',       // 亚述 → 西亚立绘池（亚述将领图在WEST_ASIA）
    SCYTHIANS: 'STEPPE',         // 斯基泰 → 草原立绘池（斯基泰骑兵将领图在STEPPE/LATIN）
    BYZANTINE: 'LATIN',          // 拜占庭 → 拉丁立绘池（拜占庭罗马将领图在LATIN）
    FRANKS: 'GERMANIC',          // 法兰克 → 日耳曼立绘池（西欧重装骑士图在GERMANIC）
    SASANIAN: 'PERSIAN',         // 萨珊 → 波斯立绘池（萨珊帝国将领图在PERSIAN/CENTRAL_ASIA）
    TURKS: 'STEPPE',             // 突厥 → 草原立绘池（突厥狼骑将领图在STEPPE）
    NANZHAO: 'MALAY',         // 南诏 → 东南亚立绘池（南诏统帅图）
    SRIVIJAYA: 'MALAY',          // 三佛齐 → 马来立绘池（室利佛逝南洋将领图在MALAY）
    KUSHAN: 'CENTRAL_ASIA',      // 贵霜 → 中亚立绘池（犍陀罗中亚将领图在CENTRAL_ASIA）
    KUSH: 'AFRICA',              // 库施 → 非洲立绘池（努比亚黑金字塔将领图在AFRICA）
};

/** 希腊专用池：四类希腊据点统一读取 public/assets/GREEK，禁止串用其他文化立绘。 */
const GREEK_PORTRAIT_REGIONS: ReadonlySet<RegionType> = new Set([
    'GREEK',
]);

/** 西班牙专用池：西班牙据点统一读取 public/assets/SPANISH，禁止串用其他文化立绘。 */
const SPANISH_PORTRAIT_REGIONS: ReadonlySet<RegionType> = new Set(['SPANISH']);

/** 波斯专用池：波斯据点统一读取 public/assets/PERSIAN，禁止串用其他文化立绘。 */
const PERSIAN_PORTRAIT_REGIONS: ReadonlySet<RegionType> = new Set(['PERSIAN']);

/** 东南亚共享专用池：越南、高棉、马来、缅甸统一读取 public/assets/SOUTHEAST_ASIA。 */
const SOUTHEAST_ASIA_PORTRAIT_REGIONS: ReadonlySet<RegionType> = new Set([
    'VIETNAMESE',
    'KHMER',
    'MALAY',
    'BURMESE',
]);

/**
 * 🔴 [2026-11-20 主人报障「立绘显示错误」→ 拉德海战守方狄奥尼修斯画成 panjun 保底图]
 *    14 区夹名与磁盘实际夹名对不上的，在这里显式转发。名字对不上 = 该区池为空 =
 *    希腊/东南亚整片走到 `pickFactionThenCulturePath` 的「专用池为空只显示统一保底图」闸
 *    → 军团/守军一律画 `/assets/panjun/baodi.png`（中原女将），势力专属立绘全被吞掉。
 *    实测量（2026-11-20）：希腊系 37 家、东南亚系 48 家的军团级立绘全是 baodi。
 *    只写「名字确实不一样」的区；磁盘真有 `/assets/{RegionType}/` 的不要加进来。
 */
const REGION_PORTRAIT_FOLDER_OVERRIDES: Partial<Record<RegionType, string>> = {
    GREEK: '/assets/GREECE/',        // 磁盘夹是 GREECE（67 文化夹名），不是 GREEK
    VIETNAMESE: '/assets/VIETNAMESE/',
    KHMER: '/assets/KHMER/',
    MALAY: '/assets/MALAY/',
    BURMESE: '/assets/BURMESE/',
};

function collectRegionPortraitPool(region: RegionType): string[] {
    // Windows 文件系统不区分大小写，Vite glob 返回的路径大小写不确定
    // 例：HEXI 文件夹可能返回 /assets/hexi/ 或 /assets/HEXI/，用小写比较兜底
    const prefix = cultureCircleFolderPrefix(region).toLowerCase();
    let pool = _allPortraitPaths
        .filter((p) => p.toLowerCase().startsWith(prefix));
    if (pool.length === 0 && REGION_FOLDER_ALIASES[region]) {
        const aliasRegion = REGION_FOLDER_ALIASES[region]!;
        const aliasPrefix = cultureCircleFolderPrefix(aliasRegion).toLowerCase();
        pool = _allPortraitPaths.filter((p) => p.toLowerCase().startsWith(aliasPrefix));
    }
    if (pool.length === 0) {
        console.warn(`[Portrait] ⚠️ 文化区 ${region} 立绘池为空！检查 ${cultureCircleFolderPrefix(region)} 文件夹及 Vite glob 大小写`);
    }
    return pool;
}

/** 14 文化区 ↔ 唯一物理夹（与 RegionType 同名，禁止多夹并池；夹名不一致的见 REGION_PORTRAIT_FOLDER_OVERRIDES） */
export function cultureCircleFolderPrefix(region: RegionType): string {
    const override = REGION_PORTRAIT_FOLDER_OVERRIDES[region];
    if (override) return override;
    if (SOUTHEAST_ASIA_PORTRAIT_REGIONS.has(region)) return '/assets/SOUTHEAST_ASIA/';
    return `/assets/${region}/`;
}

/** +1 叛军素材夹（夹名 `panjun`，独立于 14 区；只是素材夹名，不是势力） */
export const PANJUN_CULTURE_FOLDER = '/assets/panjun/';

/** 14 文化区随机池：每区仅 `public/assets/{RegionType}/*.png` */
export const REGION_PORTRAIT_POOLS: Record<RegionType, string[]> = Object.fromEntries(
    REGION_ORDER.map((r) => [r, collectRegionPortraitPool(r)]),
) as Record<RegionType, string[]>;

// ── 67 文化立绘夹（62 二级 + 5 三级；夹名＝文化键，与 public/assets/{key}/ 一一对应）──
// 🔴 [2026-10-25 主人令「凡是没有武将的据点，看据点的文化，然后随机从该文化的文件夹里选立绘」]
//    上面那张表按旧 15/18 文化区（RegionType）分池，而 SOUTHAM_IMPERIAL、MANCHU、JURCHEN 这类
//    文化区根本没有物理立绘夹 → 无将据点的守军抽签落到 CENTRAL / panjun 池，
//    实测科马格雷（MUISCA 建筑、无武将）的守军立绘被抽成中原武将。故按文化夹另建一张池（2026-10-26 起 67 文化）。
/** 67 文化键（62 二级 + 5 三级；顺序同 CultureHierarchy） */
export const CULTURE66_KEYS: readonly string[] = (() => {
    const keys = [
        ...CULTURE_62_GROUPS.flatMap((g) => g.branches.map((b) => b.key)),
        ...LAYER3_CUSTOM_GROUPS.flatMap((g) => g.branches.map((b) => b.key)),
    ];
    return [...new Set(keys)];
})();

/** 67 文化 → 该文化唯一物理立绘夹 `/assets/{CULTURE66}/` 的 PNG 清单；湖广复用江南池。 */
export const CULTURE66_PORTRAIT_POOLS: Record<string, string[]> = Object.fromEntries(
    CULTURE66_KEYS.map((key) => [
        key,
        _allPortraitPaths.filter((p) => p.toLowerCase().startsWith(`/assets/${key.toLowerCase()}/`)),
    ]),
);
// 湖广为新增三级文化，原不另造立绘素材，按主人授权沿用原江南立绘池。
// 🔴 [2026-11-20] 归位后 /assets/HUGUANG/ 已自成一夹（湖广武将专图全部搬回本夹），
//   只有该夹为空时才回落到江南池——否则自己夹里的图取不到。
if ((CULTURE66_PORTRAIT_POOLS.HUGUANG?.length ?? 0) === 0) {
    CULTURE66_PORTRAIT_POOLS.HUGUANG = CULTURE66_PORTRAIT_POOLS.JIANGNAN;
}

// Windows 大小写不敏感：统一转小写存储，查找时也转小写
const KNOWN_PORTRAIT_PATHS = new Set(
    _allPortraitPaths
        .map((p) => p.toLowerCase())
        .filter((p) => !/^\/assets\/inbox\//i.test(p)),
);

// 启动诊断：检测 glob 共扫描多少文件，以及各文化区池大小
{
    const total = _allPortraitPaths.length;
    const hexiSize = REGION_PORTRAIT_POOLS.HEXI?.length ?? 0;
    const centralSize = REGION_PORTRAIT_POOLS.CENTRAL?.length ?? 0;
    console.log(`[Portrait] 清单扫描: ${total} 张 | HEXI池: ${hexiSize} | CENTRAL池: ${centralSize}`);
    if (hexiSize === 0) {
        // 打印前5个清单路径帮助诊断格式
        const sample = _allPortraitPaths.slice(0, 5);
        console.warn(`[Portrait] HEXI池为空！清单样本:`, sample);
    }
}

/** 旧拼音夹名 → 文化区池（政权 FACTION 映射仍引用这些变量，物理文件已迁入区名夹） */
const _zhongyuanPortraitPool = REGION_PORTRAIT_POOLS.CENTRAL;
const _shuguoPortraitPool = REGION_PORTRAIT_POOLS.CENTRAL;
const _dianmianPortraitPool = REGION_PORTRAIT_POOLS.CENTRAL;
const _xiyuPortraitPool = REGION_PORTRAIT_POOLS.WESTERN;
const _hexiPortraitPool = REGION_PORTRAIT_POOLS.HEXI;
const _tuboPortraitPool = REGION_PORTRAIT_POOLS.TIBET;
const _caoyuanPortraitPool = REGION_PORTRAIT_POOLS.STEPPE;
const _dongbeiPortraitPool = REGION_PORTRAIT_POOLS.NORTHEAST;
const _chaoxianPortraitPool = REGION_PORTRAIT_POOLS.KOREA;
const _ribenPortraitPool = REGION_PORTRAIT_POOLS.JAPAN;
const _zhongyaPortraitPool = REGION_PORTRAIT_POOLS.CENTRAL_ASIA;
const _jiangnanPortraitPool = REGION_PORTRAIT_POOLS.JIANGNAN;
const _lingnanPortraitPool = REGION_PORTRAIT_POOLS.CENTRAL;
const _guangzhouPortraitPool = REGION_PORTRAIT_POOLS.CENTRAL;
const _beifangPortraitPool = REGION_PORTRAIT_POOLS.NORTH;

// ── 政权专属立绘（夹名保持政权/史料专夹，不走 14 区重命名）──
// 均从全量清单按夹名前缀过滤（旧实现是各开一个 import.meta.glob('?url')，会重复打包字节）。

/** 政权专夹池：从全量清单筛 `/assets/{folder}/` 下的 PNG */
function _folderPool(folder: string): string[] {
    const prefix = `/assets/${folder}/`.toLowerCase();
    return _allPortraitPaths.filter((p) => p.toLowerCase().startsWith(prefix));
}

const _wuzhouPortraitPool = _folderPool('wuzhou');     // 武周
const _litangPortraitPool = _folderPool('litang');     // 李唐
const _damingPortraitPool = _folderPool('daming');     // 大明
const _manqingPortraitPool = _folderPool('manqing');   // 满清
const _xianqinPortraitPool = _folderPool('xianqin');   // 殷商
const _liuhanPortraitPool = _folderPool('liuhan');     // 汉国（南郑）
const _zhaosongPortraitPool = _folderPool('zhaosong'); // 赵宋（临安）
const _qinPortraitPool = _folderPool('yingqin');       // 秦国
const _panjunPortraitPool = _folderPool('panjun');     // 叛军
/** 广州政权专夹已并入 LINGNAN 区夹；政权映射仍用 _guangzhouPortraitPool 别名 */

/** 14 区 + panjun 的 web 路径前缀清单（审计/文档用） */
export const CULTURE_CIRCLE_FOLDERS: readonly string[] = [
    ...REGION_ORDER.map((r) => cultureCircleFolderPrefix(r)),
    PANJUN_CULTURE_FOLDER,
];

function isCultureCircleAssetPath(path: string): boolean {
    const p = normalizePortraitWebPath(path);
    return REGION_ORDER.some((region) => p.startsWith(cultureCircleFolderPrefix(region)));
}

/** 池内是否含政权专夹路径（非 14 区、非 panjun 的 /assets/ 子夹） */
function poolIsFactionOnly(pool: string[]): boolean {
    return pool.some((raw) => {
        const p = normalizePortraitWebPath(raw);
        if (!p.startsWith('/assets/')) return false;
        if (p.startsWith(PANJUN_CULTURE_FOLDER)) return false;
        return !isCultureCircleAssetPath(p);
    });
}

function assertCultureCirclePoolsSingleFolder(): void {
    // import.meta.env 在命令行 tsx（模拟器/审计脚本）下不存在 → 可选链兜底，非 DEV 直接跳过自检
    if (!import.meta.env?.DEV) return;
    for (const region of REGION_ORDER) {
        const prefix = cultureCircleFolderPrefix(region);
        // 别名夹是合法池来源：本区夹为空时 collectRegionPortraitPool 会用别名夹（当前别名表为空）
        const aliasPrefix = REGION_FOLDER_ALIASES[region]
            ? cultureCircleFolderPrefix(REGION_FOLDER_ALIASES[region]!)
            : null;
        for (const p of REGION_PORTRAIT_POOLS[region]) {
            const n = normalizePortraitWebPath(p).toLowerCase();
            const ok = n.startsWith(prefix.toLowerCase())
                || (aliasPrefix != null && n.startsWith(aliasPrefix.toLowerCase()));
            if (!ok) {
                console.warn(`[portrait] 文化区 ${region} 池混入非本夹路径: ${p}`);
            }
        }
    }
    for (const p of _panjunPortraitPool) {
        const n = normalizePortraitWebPath(p);
        if (!n.startsWith(PANJUN_CULTURE_FOLDER)) {
            console.warn(`[portrait] panjun 池混入非 panjun 夹路径: ${n}`);
        }
    }
}
assertCultureCirclePoolsSingleFolder();

const _factionCultureRegionCache = new Map<string, RegionType | undefined>();

/** 势力专属立绘池（factionId → 图片路径数组） */
const FACTION_PORTRAIT_POOLS: Record<string, string[]> = {
    // 🔴 [2026-10-24] 恢复 2026-10-23 归并时被并入占位势力的各家政权（立绘池沿用归并前映射）
    'qiufu': _jiangnanPortraitPool,
    'chendiaoyan': _guangzhouPortraitPool,
    'yezongliu': _jiangnanPortraitPool,
    'qianhui': _shuguoPortraitPool,
    'miaomin': _lingnanPortraitPool,
    'zhongxiang': _shuguoPortraitPool,
    'yang_bozhou': _shuguoPortraitPool,
    'she': _shuguoPortraitPool,
    'tan_d': _shuguoPortraitPool,
    'wumeng': _shuguoPortraitPool,
    'boren': _shuguoPortraitPool,
    'sou': _shuguoPortraitPool,
    'qiong': _dianmianPortraitPool,
    'dongzu': _lingnanPortraitPool,
    'shengmiao': _lingnanPortraitPool,
    'buyi_d': _lingnanPortraitPool,
    'shuizu': _lingnanPortraitPool,
    'haikou': _jiangnanPortraitPool,
    'liuzhen': _zhongyuanPortraitPool,
    'qin': _qinPortraitPool,
    'wuzhou_d': _wuzhouPortraitPool,
    'tang': _litangPortraitPool,
    'ming_d': _damingPortraitPool,
    // 岭南全境套用广州
    'ryukyu': _ribenPortraitPool,
    'nanyue': _guangzhouPortraitPool,
    'dengmaoqi': _guangzhouPortraitPool,
    'longwu': _guangzhouPortraitPool,
    'paiwan': _guangzhouPortraitPool,
    'shu': _shuguoPortraitPool,
    // 川蜀全境 43 势力套用蜀国
    'daxi_ming': _shuguoPortraitPool,
    'ba': _shuguoPortraitPool,
    'cheng': _shuguoPortraitPool,
    'chenghan': _shuguoPortraitPool,
    'di': _shuguoPortraitPool,
    'quan': _shuguoPortraitPool,
    'qiuchi': _shuguoPortraitPool,
    'jinchuan_x': _shuguoPortraitPool,
    'qiao_d': _shuguoPortraitPool,
    'tu': _shuguoPortraitPool,
    'bandun': _shuguoPortraitPool,
    'pengshi': _shuguoPortraitPool,
    'xin2': _shuguoPortraitPool,
    // 滇缅全境 25 势力
    'ailao': _dianmianPortraitPool,
    'dali': _dianmianPortraitPool,
    'nanzhao': _dianmianPortraitPool,
    'pagan': _dianmianPortraitPool,
    'siam': _dianmianPortraitPool,
    'thonburi': _dianmianPortraitPool,   // 吞武里王国（随siam）
    'chenla': _dianmianPortraitPool,
    'ava': _dianmianPortraitPool,
    'dongxu': _dianmianPortraitPool,
    'pyu': _dianmianPortraitPool,
    'mon': _dianmianPortraitPool,
    'bayinnaung': _dianmianPortraitPool,
    'dai': _dianmianPortraitPool,
    'taiyuan': _dianmianPortraitPool,
    'luohu': _dianmianPortraitPool,
    'luchuan': _dianmianPortraitPool,
    'cuanshi': _dianmianPortraitPool,
    'dianguo': _dianmianPortraitPool,
    'konbaung': _dianmianPortraitPool,
    // 北方 28 势力
    'erzhu': _zhongyuanPortraitPool,
    'gaoqi_d': _zhongyuanPortraitPool,
    'ranwei_d': _zhongyuanPortraitPool,
    'tuoba': _caoyuanPortraitPool,
    'daiguo': _caoyuanPortraitPool,   // 代国（随tuoba）
    'yan': _xianqinPortraitPool,
    'yang_aner': _zhongyuanPortraitPool,
    // 西域 22 势力
    'duerbote': _caoyuanPortraitPool,
    'pishan': _xiyuPortraitPool,
    'qiemo': _xiyuPortraitPool,
    'qiuci': _xiyuPortraitPool,
    'shache': _xiyuPortraitPool,
    'tuerhute': _caoyuanPortraitPool,
    'weili': _xiyuPortraitPool,
    'weitou': _xiyuPortraitPool,
    'weiwuer': _xiyuPortraitPool,
    'wensu': _xiyuPortraitPool,
    'xibo_d': _dongbeiPortraitPool,
    'xiye': _xiyuPortraitPool,
    'yanqi': _xiyuPortraitPool,
    'yarkand': _xiyuPortraitPool,
    'yuchi': _xiyuPortraitPool,
    'yumi': _xiyuPortraitPool,
    // 河西 22 势力
    'dada_ming': _caoyuanPortraitPool,
    'dangxiang': _hexiPortraitPool,
    'guiyi': _hexiPortraitPool,
    'helian': _hexiPortraitPool,
    'juqu_d': _hexiPortraitPool,
    // 吐蕃 53 势力
    'anding_wei': _tuboPortraitPool,
    'bailang': _tuboPortraitPool,
    // 🔴 [2026-11-04] 'daca' 已并入甘丹颇章，立绘池登记删除
    // 🔴 [2026-11-04] 'dalung' 已并入甘丹颇章，立绘池登记删除
    // 🔴 [2026-11-10 主人令「删除这个势力」] 'dong'（囊谦土司）已删，立绘池登记删除
    'galangdiba': _tuboPortraitPool,
    'ganden': _tuboPortraitPool,
    'gar_kham': _tuboPortraitPool,
    'gling': _tuboPortraitPool,
    'golog': _tuboPortraitPool,
    'hor': _tuboPortraitPool,
    'jinchuan_g': _tuboPortraitPool,
    'karmapa': _tuboPortraitPool,
    'khon': _tuboPortraitPool,
    'khoshut': _tuboPortraitPool,
    'kongsa': _tuboPortraitPool,
    'ladakh': _tuboPortraitPool,
    'lang_clan': _tuboPortraitPool,
    'qifu_d': _tuboPortraitPool,
    'ruoqiang': _tuboPortraitPool,
    'shaodang': _tuboPortraitPool,
    'supi': _tuboPortraitPool,
    'tsangpa': _tuboPortraitPool,
    'tubo': _tuboPortraitPool,
    'guge': _tuboPortraitPool,   // 古格（随tubo）
    'tufa_d': _tuboPortraitPool,
    'xiadun': _tuboPortraitPool,
    'xiangxiong': _tuboPortraitPool,
    'xianlingqiang': _tuboPortraitPool,
    'xiaobolu': _tuboPortraitPool,
    // 草原 61 势力
    'chagatai': _caoyuanPortraitPool,
    'duolu': _caoyuanPortraitPool,
    'gaoche': _caoyuanPortraitPool,
    'hongirad': _caoyuanPortraitPool,

    'huihu': _caoyuanPortraitPool,

    'gaochang_huihu': _caoyuanPortraitPool,   // 高昌回鹘（随huihu）

    'ganzhou_huihu': _caoyuanPortraitPool,   // 甘州回鹘（随huihu）
    'kaerka': _caoyuanPortraitPool,
    'kereyid': _caoyuanPortraitPool,
    'liao_d': _caoyuanPortraitPool,
    'dongliao': _caoyuanPortraitPool,   // 东辽（随liao_d）
    'xiliao': _caoyuanPortraitPool,   // 西辽（随liao_d）
    'menggu_d': _caoyuanPortraitPool,
    'murong': _caoyuanPortraitPool,
    'naiman': _caoyuanPortraitPool,
    'oirat_ming': _caoyuanPortraitPool,
    'zhunge': _caoyuanPortraitPool,   // 准噶尔（随oirat_ming）
    'ongut': _caoyuanPortraitPool,
    'rouran': _caoyuanPortraitPool,
    'shatuo': _caoyuanPortraitPool,
    'shiwei': _caoyuanPortraitPool,
    'sunite': _caoyuanPortraitPool,
    'tatar': _caoyuanPortraitPool,
    'tujue': _caoyuanPortraitPool,
    'tumed': _caoyuanPortraitPool,
    'tuoming': _caoyuanPortraitPool,
    'wala': _caoyuanPortraitPool,
    'wuhuan': _caoyuanPortraitPool,
    'wuzhumuqin': _caoyuanPortraitPool,
    'xiongnu': _caoyuanPortraitPool,
    'xueyantuo': _caoyuanPortraitPool,
    'yiwu': _xiyuPortraitPool,
    'yuan_d': _caoyuanPortraitPool,
    'yuwen': _caoyuanPortraitPool,
    'zhadalan': _caoyuanPortraitPool,
    'zhuerqi': _caoyuanPortraitPool,
    // 东北 32 势力
    'bohai': _dongbeiPortraitPool,
    'dajin': _dongbeiPortraitPool,
    'dongxia': _dongbeiPortraitPool,
    'fuyu': _dongbeiPortraitPool,
    'gongsun_d': _dongbeiPortraitPool,
    'haixi_nvzhen': _dongbeiPortraitPool,
    'keerqin': _dongbeiPortraitPool,
    'manzhou_d': _manqingPortraitPool,
    'houjin': _manqingPortraitPool,   // 后金（随manzhou_d）
    'shuidada': _dongbeiPortraitPool,
    'suolun': _dongbeiPortraitPool,

    'wuji': _dongbeiPortraitPool,
    'wure': _dongbeiPortraitPool,
    'xianbei': _dongbeiPortraitPool,
    'yeren_nvzhen': _dongbeiPortraitPool,
    'yilou': _dongbeiPortraitPool,
    // 朝鲜 21 势力
    'baiji': _chaoxianPortraitPool,
    'danluo': _chaoxianPortraitPool,
    'gaogouli': _chaoxianPortraitPool,
    'goryeo': _chaoxianPortraitPool,
    'hui': _chaoxianPortraitPool,
    'joseon': _chaoxianPortraitPool,
    'tunggiya': _manqingPortraitPool,
    'xingliao': _chaoxianPortraitPool,
    'xinluo': _chaoxianPortraitPool,
    // 日本 25 势力
    'ashikaga': _ribenPortraitPool,
    'chosokabe': _ribenPortraitPool,
    'gaya': _chaoxianPortraitPool,
    'iga_d': _ribenPortraitPool,
    'kakizaki': _ribenPortraitPool,
    'so': _ribenPortraitPool,
    'yizhi': _ribenPortraitPool,
    // 中亚 31 势力
    'an': _zhongyaPortraitPool,
    'badakhshan': _zhongyaPortraitPool,
    'dayuan': _zhongyaPortraitPool,
    'geluolu': _caoyuanPortraitPool,
    'kala': _zhongyaPortraitPool,
    'kazakh': _zhongyaPortraitPool,
    'keerkezi': _zhongyaPortraitPool,
    'khoja': _zhongyaPortraitPool,
    'kokand': _zhongyaPortraitPool,
    'saman': _zhongyaPortraitPool,
    'seljuq': _zhongyaPortraitPool,
    'shi_clan': _zhongyaPortraitPool,
    'shule': _zhongyaPortraitPool,
    'sogdian': _zhongyaPortraitPool,
    'tiemuer': _zhongyaPortraitPool,
    'tujishi': _zhongyaPortraitPool,
    'wusun': _zhongyaPortraitPool,
    'xijue': _zhongyaPortraitPool,
    'yanda': _zhongyaPortraitPool,
    'guishuang': _zhongyaPortraitPool,
    'zhaowu': _zhongyaPortraitPool,
    // 中原 66 势力
    'baibo': _zhongyuanPortraitPool,
    'bailian': _zhongyuanPortraitPool,
    'chimei': _zhongyuanPortraitPool,
    'dashun': _zhongyuanPortraitPool,
    'fu': _zhongyuanPortraitPool,
    'han': _xianqinPortraitPool,
    'han_d': _liuhanPortraitPool, // 汉国·刘邦；与绿林/新国共用 liuhan 随机池
    'han_dadian': _zhongyuanPortraitPool,
    'hongguang': _zhongyuanPortraitPool,
    'jin': _xianqinPortraitPool,
    'kong_d': _zhongyuanPortraitPool,
    'dixiang': _liuhanPortraitPool, // 新国·王莽；与汉/绿林共用 liuhan 随机池
    'qi': _xianqinPortraitPool,
    'jiangqi': _xianqinPortraitPool,   // 姜齐（随qi）
    'qiang': _zhongyuanPortraitPool,
    // 'qin': _zhongyuanPortraitPool,  // qin 有专属池
    'shang': _xianqinPortraitPool,
    'shen': _zhongyuanPortraitPool,
    'tianxiong': _zhongyuanPortraitPool,
    'huaixi': _zhongyuanPortraitPool,
    'gengshi': _zhongyuanPortraitPool,
    'shierShijun': _zhongyuanPortraitPool,
    'xishan': _zhongyuanPortraitPool,
    'malla': _zhongyuanPortraitPool,
    // 🔴 [2026-11-04 主人令「按历史修复」] 'shangdu'／'wistahm' 势力已删，立绘池登记一并删除
    'mihran': _zhongyuanPortraitPool,
    // 🔴 [2026-11-05 按A执行] 'dongyang'（会稽义军）已并入隋国，立绘池登记删除
    'wei': _xianqinPortraitPool,
    'caowei': _zhongyuanPortraitPool,
    'xiezhou': _zhongyuanPortraitPool,
    'zhao': _xianqinPortraitPool,
    'zhou': _xianqinPortraitPool,
    // 江南 47 势力
    'daxing': _jiangnanPortraitPool,
    'fangla': _jiangnanPortraitPool,
    'linshihong': _jiangnanPortraitPool,
    'lujian': _jiangnanPortraitPool,
    'min': _lingnanPortraitPool,
    'ming_zheng': _lingnanPortraitPool,
    'ouyue': _jiangnanPortraitPool,
    'pu': _jiangnanPortraitPool,
    'she_ethnic': _lingnanPortraitPool,
    'shuntian': _jiangnanPortraitPool,
    'song': _zhaosongPortraitPool,
    'sui': _jiangnanPortraitPool,
    'sunwu_d': _jiangnanPortraitPool,
    'ting': _jiangnanPortraitPool,
    'wu': _xianqinPortraitPool,
    'xushouhui': _jiangnanPortraitPool,
    'yue': _xianqinPortraitPool,
    'zhangshicheng': _jiangnanPortraitPool,
    // 岭南补充 36 势力
    'cen_d': _lingnanPortraitPool,
    'champa': _lingnanPortraitPool,
    'chen': _lingnanPortraitPool,
    'dacheng': _lingnanPortraitPool,
    'dayue': _lingnanPortraitPool,
    'houli': _lingnanPortraitPool,   // 后黎（随dayue）
    'gouding': _lingnanPortraitPool,

    'liren': _lingnanPortraitPool,
    'luodian': _lingnanPortraitPool,
    'luoyue': _lingnanPortraitPool,
    'nongzhigao': _lingnanPortraitPool,
    'panyao': _lingnanPortraitPool,
    'taiping': _lingnanPortraitPool,
    'trinh': _lingnanPortraitPool,
    'xiou': _lingnanPortraitPool,
    'yelang': _lingnanPortraitPool,
    'yongli': _lingnanPortraitPool,
    // 边缘 15 划归各区
    'chaoer': _dongbeiPortraitPool,
    'eluoke': _dongbeiPortraitPool,
    'jilimi': _dongbeiPortraitPool,
    'buriat': _caoyuanPortraitPool,
    'fujiwara': _ribenPortraitPool,
    'gurkha': _tuboPortraitPool,
    'huarazim': _zhongyaPortraitPool,
    'qiepantuo': _zhongyaPortraitPool,
    'qincha': _zhongyaPortraitPool,
    'yettishar': _zhongyaPortraitPool,
    'hou_han': _zhongyuanPortraitPool,
    'yuan_shao': _zhongyuanPortraitPool,
    'hou_jin': _zhongyuanPortraitPool,
    'hou_zhao': _zhongyuanPortraitPool,
    'da_yan': _zhongyuanPortraitPool,
    'hou_liang': _zhongyuanPortraitPool,
    'han_zhao': _zhongyuanPortraitPool,
    'dongjin': _jiangnanPortraitPool,
    'nan_liang': _jiangnanPortraitPool,
    'hou_qin': _zhongyuanPortraitPool,
    'yiqu': _zhongyuanPortraitPool,
    'hou_zhou': _zhongyuanPortraitPool,
    'lvbu': _zhongyuanPortraitPool,
    'chengjia': _shuguoPortraitPool,
    'qianshu': _shuguoPortraitPool,
    'chuguo': _jiangnanPortraitPool,
    'liusong': _jiangnanPortraitPool,
    'nanqi': _jiangnanPortraitPool,
    'yangwu': _jiangnanPortraitPool,
    'nantang': _jiangnanPortraitPool,
    'machu': _jiangnanPortraitPool,
    'nanhan': _jiangnanPortraitPool,
    'fangguozhen': _jiangnanPortraitPool,
    'liang_shuofang': _jiangnanPortraitPool,   // 鸣凤（萧铣，江陵）
    'liangshidu': _caoyuanPortraitPool,        // 永隆（梁师都，朔方统万城）
    'qianliang': _hexiPortraitPool,
    'dangchang_guo': _tuboPortraitPool,
    'sanada': _ribenPortraitPool,
    'tokugawa': _ribenPortraitPool,
    'amago': _ribenPortraitPool,
    'shimazu': _ribenPortraitPool,
    'mori': _ribenPortraitPool,
    'uesugi': _ribenPortraitPool,
    'takeda': _ribenPortraitPool,
    'toyotomi': _ribenPortraitPool,
    'utsunomiya': _ribenPortraitPool,
    'nanchou': _ribenPortraitPool,
    'nanbu_shi': _ribenPortraitPool,
    'shoni': _ribenPortraitPool,
    'heishi': _ribenPortraitPool,
    'imagawa': _ribenPortraitPool,
    'oda': _ribenPortraitPool,
    'hojo': _ribenPortraitPool,
    'mahan': _chaoxianPortraitPool,
    'daquyue': _lingnanPortraitPool,
    'yuenan': _lingnanPortraitPool,
};

/** 据势力首都解析文化区（BattleUnitFactory / 守城立绘 resolve 用） */
export function getFactionCultureRegion(factionId: string): RegionType | undefined {
    if (_factionCultureRegionCache.has(factionId)) {
        return _factionCultureRegionCache.get(factionId);
    }
    const capId = STARTING_CAPITALS[factionId];
    const city = (capId ? CITIES_V2.find(c => c.id === capId) : undefined)
        ?? CITIES_V2.find(c => c.factionId === factionId);
    if (!city) {
        _factionCultureRegionCache.set(factionId, undefined);
        return undefined;
    }
    // 优先取据点 67 建筑文化 buildingStyle，再回退 region / 坐标多边形判定
    const candidate = city.buildingStyle || city.region;
    const region = candidate && REGION_ORDER.includes(candidate as RegionType)
        ? (candidate as RegionType)
        : (city.region && REGION_ORDER.includes(city.region as RegionType)
            ? (city.region as RegionType)
            : getCityRegion({
                latitude: city.lat,
                longitude: city.lng,
                region: city.region,
            }));
    _factionCultureRegionCache.set(factionId, region);
    return region;
}

/** 仅政权专属池（路径须在政权专夹；映射到区夹的条目不算，交给文化区一步） */
function getFactionPortraitPool(factionId: string | null | undefined): string[] | undefined {
    if (!factionId || factionId === 'panjun') return undefined;
    const pool = FACTION_PORTRAIT_POOLS[factionId];
    if (!pool?.length || !poolIsFactionOnly(pool)) return undefined;
    return pool;
}

/**
 * 🔴 [2026-11-20 主人定「应该是 67 个文化、67 个文件夹，+ 一个 panjun」]
 *    立绘分配的主干改成 **67 文化夹**：政权专夹 → 势力所属 67 文化夹 → panjun → 常量兜底。
 *    旧的 14 区夹（REGION_PORTRAIT_POOLS）降为「势力文化查不到时」的遗留回落，不再是主干。
 *    依据：67 个文化键与 public/assets 下的 67 个文件夹一一对应（2026-11-20 实测补齐后全齐；
 *    只剩 STORY 一个夹不对应文化键，里面全是 `__闲置__` 旧图），而 14 区里有 111 个区没有同名夹，
 *    走区池必然掉进中原/panjun——「军团换了势力却还是中原脸」就是这么来的。
 */
function getFactionCulturePortraitPool(factionId: string | null | undefined): string[] | undefined {
    if (!factionId) return undefined;
    const fc = getFactionCultureAt(factionId, undefined);
    if (!fc) return undefined;
    const pool = CULTURE66_PORTRAIT_POOLS[toCulture66(fc)];
    return pool?.length ? pool : undefined;
}

/** 政权专夹 → 势力 67 文化夹 → 14 区单夹（遗留） → 中原单夹 → panjun 单夹 → 常量兜底（禁止全库乱抽） */
function pickFactionThenCulturePath(
    factionId: string | null | undefined,
    cultureRegion: RegionType,
    exclude?: string,
    stableKey?: string,
): string {
    if (factionId === 'panjun') {
        // 叛军：自己的素材夹在就用（`/assets/panjun/`），不在就按中原夹随机，绝不返回空图。
        const fromPanjun = _panjunPortraitPool.length ? pickExisting(_panjunPortraitPool, exclude, stableKey) : undefined;
        if (fromPanjun) return normalizePortraitWebPath(fromPanjun);
        const fromCentral = pickExisting(REGION_PORTRAIT_POOLS.CENTRAL, exclude, stableKey);
        if (fromCentral) return normalizePortraitWebPath(fromCentral);
        return BATTLE_PORTRAIT_FALLBACK;
    }

    const factionPool = getFactionPortraitPool(factionId);
    if (factionPool?.length) {
        const fromFaction = pickExisting(factionPool, exclude, stableKey);
        if (fromFaction) return normalizePortraitWebPath(fromFaction);
    }

    // 67 文化夹（主人定稿的主干）：势力文化 → 该文化夹
    const culturePool = getFactionCulturePortraitPool(factionId);
    if (culturePool?.length) {
        const fromCulture = pickExisting(culturePool, exclude, stableKey);
        if (fromCulture) return normalizePortraitWebPath(fromCulture);
    }

    const regionPool = REGION_PORTRAIT_POOLS[cultureRegion];
    const fromRegion = regionPool ? pickExisting(regionPool, exclude, stableKey) : undefined;
    if (fromRegion) return normalizePortraitWebPath(fromRegion);

    // 🔴 [2026-11-20 主人令「保底采用对应文化的文件夹随机」]
    //    走到这里说明：政权专夹、该势力 67 文化夹、遗留区夹都取不到图。
    //    不再返回固定保底图，改为：叛军素材夹（存在才用）→ 中原夹随机 → 才算彻底没图（常量只在极端情况下兜一下）。
    //    这样即使某个文化夹暂时为空，也不会出现「空白立绘」。
    const fromPanjun = _panjunPortraitPool.length ? pickExisting(_panjunPortraitPool, exclude, stableKey) : undefined;
    if (fromPanjun) return normalizePortraitWebPath(fromPanjun);

    const fromCentral = pickExisting(REGION_PORTRAIT_POOLS.CENTRAL, exclude, stableKey);
    if (fromCentral) return normalizePortraitWebPath(fromCentral);

    return BATTLE_PORTRAIT_FALLBACK;
}

/** 无专图武将的回落立绘：generalId → 首次定下的那张（见 resolveGeneralPortraitPath） */
const _generalFallbackPortraits = new Map<string, string>();

/** 武将无专图时的兜底池：优先按所属势力文化（FactionCulture → 66 文化夹），否则回落据点建筑文化 */
function getGeneralCulturePool(cityId: string | null | undefined, factionId?: string): string[] | undefined {
    if (factionId) {
        const fc = getFactionCultureAt(factionId, undefined);
        if (fc) {
            const fPool = CULTURE66_PORTRAIT_POOLS[toCulture66(fc)];
            if (fPool?.length) return fPool;
        }
    }
    if (!cityId) return undefined;
    const pool = CULTURE66_PORTRAIT_POOLS[resolveCityCulture66({ id: cityId })];
    return pool?.length ? pool : undefined;
}

/**
 * 武将立绘：专图已登记则直接使用；无专图（或专图文件已不在）时**按武将据点的 66 文化夹兜底**。
 *
 * 🔴 [2026-10-25 主人令「把『无专图武将』也一并按据点文化夹兜底」]
 *    武将文化＝他据点的 `buildingStyle`（66 之一），所以无专图时从 `/assets/{该文化}/` 随机取一张，
 *    不再落到旧文化区池（SOUTHAM_IMPERIAL / MANCHU 这类没有实体夹的会掉到中原）或 panjun 池。
 *    仍按 generalId 定死一张（哈希 + 首次结果缓存），同一武将不会每场换脸。
 */
export function resolveGeneralPortraitPath(
    dedicatedPath: string | undefined,
    options?: {
        factionId?: string;
        region?: RegionType;
        exclude?: string;
        generalId?: string;
        /** 武将据点 cityId（无专图时按该据点的 66 文化夹兜底；2026-10-25 主人令） */
        cityId?: string | null;
    },
): string {
    const cultureRegion = (options?.region
        ?? (options?.factionId ? getFactionCultureRegion(options.factionId) : undefined)
        ?? 'CENTRAL') as RegionType;
    const culturePoolMissing = (REGION_PORTRAIT_POOLS[cultureRegion]?.length ?? 0) === 0;
    if (
        dedicatedPath?.trim()
        && (portraitAssetExists(dedicatedPath) || culturePoolMissing)
    ) {
        return normalizePortraitWebPath(dedicatedPath);
    }
    // 🔴 [2026-10-20 主人令「项目中有的人，立绘总是换来换去的。请修复。」]
    //    无专图的武将原先每取一次就从池里 Math.random 抽一张 → 信息栏、战斗、会面各取各的，图来回换。
    //    现按 generalId 定死：同一武将同一池永远取同一张（哈希定位），且首次结果记住，
    //    之后不论哪个入口、带什么 region/势力上下文来取，都还是这一张（图被删了才重取）。
    const generalId = options?.generalId;
    const culturePool = getGeneralCulturePool(options?.cityId, options?.factionId);
    if (!generalId) {
        const fromCulture = culturePool ? pickExisting(culturePool, options?.exclude) : undefined;
        if (fromCulture) return normalizePortraitWebPath(fromCulture);
        return pickFactionThenCulturePath(options?.factionId, cultureRegion, options?.exclude);
    }
    const cached = _generalFallbackPortraits.get(generalId);
    const cachedValid = !!cached && (cached === BATTLE_PORTRAIT_FALLBACK || portraitAssetExists(cached));
    if (cachedValid && !(options?.exclude && portraitUrlsEqual(cached!, options.exclude))) return cached!;
    // 🔴 [2026-10-25 主人令] 无专图武将：据点 66 文化夹优先
    if (culturePool) {
        const fromCulture = pickExisting(culturePool, options?.exclude, generalId);
        if (fromCulture) {
            const normalized = normalizePortraitWebPath(fromCulture);
            if (!cachedValid) _generalFallbackPortraits.set(generalId, normalized);
            return normalized;
        }
    }
    const picked = pickFactionThenCulturePath(options?.factionId, cultureRegion, options?.exclude, generalId);
    if (!cachedValid) _generalFallbackPortraits.set(generalId, picked);
    return picked;
}


/** @deprecated 内部兼容；请用 getFactionPortraitPool + pickFactionThenCulturePath */
function resolvePortraitPool(
    factionId: string | null | undefined,
    region?: RegionType,
): string[] | undefined {
    const factionPool = getFactionPortraitPool(factionId);
    if (factionPool?.length) return factionPool;
    const cultureRegion = region ?? (factionId ? getFactionCultureRegion(factionId) : undefined);
    if (cultureRegion) {
        const pool = REGION_PORTRAIT_POOLS[cultureRegion];
        if (pool?.length) return pool;
    }
    return undefined;
}

/** 从候选池中随机取一张磁盘上存在的立绘 */
function pickRandom(arr: string[], exclude?: string): string {
    if (exclude) {
        const filtered = arr.filter(p => !portraitUrlsEqual(p, exclude));
        if (filtered.length > 0) return filtered[Math.floor(Math.random() * filtered.length)];
    }
    return arr[Math.floor(Math.random() * arr.length)];
}

/** 有 stableKey（generalId）→ 按哈希定位，同一人同一池永远同一张；否则随机 */
function pickExisting(pool: string[], exclude?: string, stableKey?: string): string | undefined {
    const existing = pool
        .map(normalizePortraitWebPath)
        .filter(p => portraitAssetExists(p));
    if (!existing.length) return undefined;
    if (!stableKey) {
        if (exclude) {
            const filtered = existing.filter(p => !portraitUrlsEqual(p, exclude));
            if (filtered.length > 0) return filtered[Math.floor(Math.random() * filtered.length)];
            return undefined;
        }
        return pickRandom(existing, exclude);
    }
    let arr = [...new Set(existing)].sort();
    if (exclude && arr.length > 1) {
        const filtered = arr.filter(p => !portraitUrlsEqual(p, exclude));
        if (filtered.length > 0) arr = filtered;
    }
    let h = 2166136261;
    for (let i = 0; i < stableKey.length; i++) {
        h ^= stableKey.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return arr[(h >>> 0) % arr.length];
}

function extractPortraitBaseName(url: string): string {
    const trimmed = url.trim().split(/[?#]/)[0] || '';
    let decoded = trimmed;
    try {
        decoded = decodeURIComponent(trimmed);
    } catch {
        // ignore decode error
    }
    return (decoded.split('/').pop() || decoded).toLowerCase();
}

/** 比较两个立绘路径是否指向同一文件（浏览器 src 可能带完整 URL 或 ?v= 缓存参数；支持 | 分隔多排除项） */
export function portraitUrlsEqual(a: string, b: string): boolean {
    if (!a || !b) return false;
    if (a === b) return true;
    if (a.includes('|')) {
        return a.split('|').some(part => part.trim() && portraitUrlsEqual(part.trim(), b));
    }
    if (b.includes('|')) {
        return b.split('|').some(part => part.trim() && portraitUrlsEqual(a, part.trim()));
    }
    const aName = extractPortraitBaseName(a);
    const bName = extractPortraitBaseName(b);
    return !!aName && aName === bName;
}

/**
 * 无武将据点的守军立绘：只看**据点自己的 66 文化**，从该文化夹随机抽一张。
 *
 * 🔴 [2026-10-25 主人令「凡是没有武将的据点，看据点的文化，然后随机从该文化的文件夹里选立绘」]
 *    文化由 `resolveCityCulture66` 取（据点 `buildingStyle`，66 选 1），与占城势力、旗号无关；
 *    66 个文化各有一个物理夹，夹为空（理论上不会有）才返回 undefined 交给调用方走旧回落链。
 *    有武将的据点**不走这里**，仍是三级规则（专图 → 政权夹 → 文化区夹）。
 */
export function getCityCulturePortraitPath(
    city: { id?: string; buildingStyle?: string; region?: string } | null | undefined,
    options?: { exclude?: string },
): string | undefined {
    const culture = resolveCityCulture66(city);
    const pool = CULTURE66_PORTRAIT_POOLS[culture];
    if (!pool?.length) return undefined;
    return pickExisting(pool, options?.exclude);
}

/** 文化区 / 势力立绘池随机一张（无 unit 时的全局缺省） */
export function getRandomRegionPortraitPath(
    region: RegionType = 'CENTRAL',
    options?: { factionId?: string; exclude?: string },
): string {
    return resolvePortraitAssetPath(undefined, {
        factionId: options?.factionId,
        region,
        exclude: options?.exclude,
    });
}

/**
 * 战斗 UI 最终兜底（禁止 img.src 为空）。
 *
 * 【2026-07-19 修】原指向 /assets/panjun/panjun.png —— 该文件早在 2026-06-13
 * 「整理闲置立绘」提交中被删除，导致兜底一旦被用到就是**空白立绘**（实测
 * naturalWidth=0）。守方城池驻军偶发无立绘即由此而来。
 * 换成主人指定的专用保底图 baodi.png；此路径被代码引用后，
 * 闲置改名工具会自动跳过它，不会再被改名或误判为闲置。
 *
 * 🔴 [2026-11-20] panjun 夹已并入 CENTRAL（磁盘上 /assets/panjun/ 不存在），
 *    保底图实际位置是 /assets/CENTRAL/baodi.png —— 常量跟着真实位置走，避免 404 出空白。
 *    正常战斗早已不靠它：立绘一律先取「该势力/该据点所属 67 文化夹」的随机图，见 pickFactionThenCulturePath。
 */
export const BATTLE_PORTRAIT_FALLBACK = '/assets/CENTRAL/baodi.png';

export function portraitAssetExists(path: string | undefined): boolean {
    if (!path) return false;
    return KNOWN_PORTRAIT_PATHS.has(normalizePortraitWebPath(path).toLowerCase());
}

/** F2 绑定新立绘后调用：把运行时复制的文件路径注入内存缓存，无需重启 dev server */
export function registerPortraitPathRuntime(path: string, generalId?: string): void {
    if (!path) return;
    const normalized = normalizePortraitWebPath(path.split('?')[0]).toLowerCase();
    if (normalized) KNOWN_PORTRAIT_PATHS.add(normalized);
    if (generalId) _generalFallbackPortraits.delete(generalId);
}

/**
 * 立绘加载失败时调用：把该路径从内存清单剔除。
 *
 * 【2026-07-19 主人工况】主人是「边玩边发现问题、边改边删立绘」，而立绘清单由
 * vite 插件在 dev server 启动时扫盘生成、之后不再更新 —— 运行期删掉的图仍留在
 * 抽签池里，抽中即 404，表现为守方城池驻军偶发空白立绘。
 * 剔除后 pickExisting 会按 portraitAssetExists 自动跳过它（所有文化区池、
 * 政权专夹池共用同一份清单，故一处剔除全局生效），**无需重启 dev server**。
 * 与 registerPortraitPathRuntime 对称。
 */
export function unregisterPortraitPathRuntime(path: string): void {
    if (!path) return;
    // 去掉 ?v= 之类的缓存串再规范化
    const normalized = normalizePortraitWebPath(path.split('?')[0]).toLowerCase();
    if (normalized) KNOWN_PORTRAIT_PATHS.delete(normalized);
}

/**
 * 立绘路径 fallback：
 * 有 requested 且已登记 → 直接用；文化池尚未刷新时先尝试明确路径；
 * 否则 政权专夹 → 文化区夹 → 全局兜底。
 */
export function resolvePortraitAssetPath(
    requested: string | undefined,
    options?: {
        factionId?: string;
        region?: string;
        role?: CultureCombatRole;
        exclude?: string;
    },
): string {
    const { factionId, region, exclude } = options ?? {};
    const cultureRegion = (region as RegionType | undefined)
        ?? (factionId ? getFactionCultureRegion(factionId) : undefined)
        ?? 'CENTRAL';
    const culturePoolMissing = (REGION_PORTRAIT_POOLS[cultureRegion]?.length ?? 0) === 0;

    if (
        requested?.trim()
        && !(exclude && portraitUrlsEqual(requested, exclude))
        && (portraitAssetExists(requested) || culturePoolMissing)
    ) {
        return normalizePortraitWebPath(requested);
    }

    return pickFactionThenCulturePath(factionId, cultureRegion, exclude);
}

/**
 * 为势力军队随机选取一张立绘。
 * 在 Army 创建时调用一次（存入 portraitPath），之后固定不变。
 */
export function getRandomFactionPortrait(
    factionId: string,
    region?: RegionType,
): string | undefined {
    const cultureRegion = region ?? getFactionCultureRegion(factionId) ?? 'CENTRAL';
    return pickFactionThenCulturePath(factionId, cultureRegion);
}

/** 保证返回可加载路径（军团/城防兜底，禁止空串）：政权专夹 → 文化区夹 */
export function ensureFactionPortraitPath(
    factionId: string,
    options?: { exclude?: string; region?: RegionType },
): string {
    const region = options?.region ?? getFactionCultureRegion(factionId) ?? 'CENTRAL';
    return pickFactionThenCulturePath(factionId, region, options?.exclude);
}

/** 按参战单位选立绘：有固定 portraitPath 则先校验；否则 政权 → 文化（文化区取据点/出兵地） */
export function getCombatPortraitPath(unit: IBattleUnit, excludePath?: string): string {
    const region = resolveUnitCultureRegion(unit);
    const resolveOpts = { factionId: unit.factionId ?? undefined, region, exclude: excludePath };

    if (unit.portraitPath?.trim() && !(excludePath && portraitUrlsEqual(unit.portraitPath, excludePath))) {
        return resolvePortraitAssetPath(unit.portraitPath, resolveOpts);
    }
    // 🔴 [2026-10-25 主人令] 据点守军（unitType='city'）：按据点自己的 66 文化夹随机取一张，
    //    不再按势力/文化区池乱抽（旧链会落到 CENTRAL/panjun）。有将时前面已命中，不会走到这里。
    if (unit.unitType === 'city') {
        const cityCulturePortrait = getCityCulturePortraitPath(
            unit.getEntity?.() as { id?: string; buildingStyle?: string; region?: string } | undefined,
            { exclude: excludePath },
        );
        if (cityCulturePortrait) return cityCulturePortrait;
    }
    return pickFactionThenCulturePath(unit.factionId, region, excludePath);
}
