/**
 * PlayerTourSpriteDrawer —— 玩家「环球旅行 / 环球航行」两套专属模型（商队车、商船）的绘制口。
 *
 * 🔴 [2026-11-06 主人令]「给项目中的玩家添加商队和商船模型，如果切换到环球旅行，和环球航行的模式的时候，
 *    就自动切换到商队和商船的模式。」
 *
 * 商队车：与「商贸交通层」`TradeTrafficLayer` 同一套素材 `public/SUCAI_TRADE/<DIR>/`（DE 原生像素、`_meta.json` 动态帧框、8 向）。
 * 商船：自己做的船模（`map/ships`），船型按所经据点的文化和当时年份取，跟军团战船同一把尺子、同一套水花。
 *
 * 只画**一个**精灵 + 玩家金牌（脚下光环）+ 头顶名牌；不画旗、不画方阵、不染势力色（商队/商船是原色）。
 * 素材还没加载完时 `draw()` 返回 false，调用方照旧退回人物兵模 —— 玩家任何时候都不会凭空消失。
 */
import { OrientationSystem } from '../../core/OrientationSystem';
import { CITIES_V2 } from '../../data/cities_v2';
import { playerTourCaravanDir, playerTourHull, playerTourMerchantShipDir } from '../TradeTrafficLayer';
import { drawShip, shipPixels, shipSprite, shipTop } from '../ships/ShipSprites';
import { drawWakes } from '../ships/ShipWakes';
import { shipMeters } from '../ships/shipChoice';
import { HeroSpriteDrawer } from './HeroSpriteDrawer';

type Pt = { lat: number; lng: number };

/** 玩家环球形态：陆路＝商队车，海上＝商船 */
export type PlayerTourKind = 'caravan' | 'ship';

/**
 * 玩家面板里可选的商队车／商船（🔴 [2026-11-06 主人令]「这些模型请可以在玩家面板中选择」）。
 * 商队目录与 `public/SUCAI_TRADE/` 一一对应；商船只是挑个路数，落到哪种船看当地和年份（`shipChoice.tradeHull`）。
 * 面板里的「随当地文化」＝不选，按所在地文化自动换。
 */
export const TOUR_CARAVAN_CHOICES: ReadonlyArray<{ dir: string; name: string }> = [
    { dir: 'TRADE_CART_ORIE', name: '丝路骆驼商车' },
    { dir: 'TRADE_CART_WEST', name: '欧洲四轮马车' },
    { dir: 'TRADE_CART_ASIA', name: '东亚黄牛货车' },
    { dir: 'TRADE_CART_AFRI', name: '南亚水牛车' },
    { dir: 'TRADE_CART_MESO', name: '美洲商车' },
    { dir: 'MULE_CART', name: '骡驴驮车' },
];

export const TOUR_SHIP_CHOICES: ReadonlyArray<{ dir: string; name: string }> = [
    { dir: 'JUNK', name: '中式帆船' },
    { dir: 'MERCHANT_SHIP', name: '三角帆商船' },
    { dir: 'TRADE_COG', name: '欧洲柯克船' },
    { dir: 'TRANSPORT_SHIP', name: '远洋渡运船' },
    { dir: 'CANOE', name: '独木舟' },
];

interface TourAsset {
    dir: string;
    dirs16: boolean;
    nDir: number;
    action: 'move' | 'idle';
    frames: number;
    dirs: Record<string, { fw: number; fh: number; hx: number; hy: number }>;
    sheets: (HTMLImageElement | null)[];
    ready: boolean;
}

/** 车/船行进动画帧率（与商贸交通层的 CART_ANIM_FPS 同频） */
const MOVE_ANIM_FPS = 18;
/**
 * 🔴 [2026-11-08 主人令「环球中，路上不要更换模型，我建议在经过据点的时候，可以跟换模型，这样更加真实」]
 * 经过据点判定半径（度，约 8.8km；略大于 PLAYER_CITY_ARRIVE_DIST=0.06°，确保沿路途经或抵达据点必中）。
 * 在路上/海上行进期间锁定上一次据点的文化车船模型，只有经过据点时才按该据点文化更换。
 */
const PASS_CITY_RADIUS_DEG = 0.08;
const PASS_CITY_RADIUS_SQ = PASS_CITY_RADIUS_DEG * PASS_CITY_RADIUS_DEG;

/**
 * 🔴 [2026-11-09 查掉帧] 原来每帧把 CITIES_V2 全部一千多座城逐一算到线段距离。玩家每帧只挪极小一段，
 *    改为按 1° 分格只查线段外包框（外扩判定半径）覆盖的格子；结果与全扫逐点一致（同公式、同「等距取数组靠后者」）。
 *    线段异常长（瞬移/跨日界线）时退回全扫。
 */
const PASS_GRID = new Map<string, number[]>();
function passGrid(): Map<string, number[]> {
    if (PASS_GRID.size === 0) {
        for (let i = 0; i < CITIES_V2.length; i++) {
            const c = CITIES_V2[i];
            const k = `${Math.floor(c.lat)},${((Math.floor(c.lng) % 360) + 360) % 360}`;
            let arr = PASS_GRID.get(k);
            if (!arr) { arr = []; PASS_GRID.set(k, arr); }
            arr.push(i);
        }
    }
    return PASS_GRID;
}

/** 检查本帧移动线段 from→to 是否正处于或穿过某座据点；在路上返回 null */
function findPassingCity(from: Pt, to: Pt): { id: string; lat: number; lng: number } | null {
    const abLat = to.lat - from.lat;
    const abLng = ((((to.lng - from.lng) % 360) + 540) % 360) - 180;
    const abLenSq = abLat * abLat + abLng * abLng;
    if (abLenSq > 4) return findPassingCityFullScan(from, to);
    const grid = passGrid();
    const r = PASS_CITY_RADIUS_DEG;
    const lat0 = Math.floor(Math.min(from.lat, from.lat + abLat) - r), lat1 = Math.floor(Math.max(from.lat, from.lat + abLat) + r);
    const lng0 = Math.floor(Math.min(from.lng, from.lng + abLng) - r), lng1 = Math.floor(Math.max(from.lng, from.lng + abLng) + r);
    let bestIdx = -1;
    let bestD2 = PASS_CITY_RADIUS_SQ;
    for (let la = lat0; la <= lat1; la++) {
        for (let lo = lng0; lo <= lng1; lo++) {
            const arr = grid.get(`${la},${((lo % 360) + 360) % 360}`);
            if (!arr) continue;
            for (const i of arr) {
                const c = CITIES_V2[i];
                const apLat = c.lat - from.lat;
                const apLng = ((((c.lng - from.lng) % 360) + 540) % 360) - 180;
                let t = 0;
                if (abLenSq > 1e-12) t = Math.max(0, Math.min(1, (apLat * abLat + apLng * abLng) / abLenSq));
                const dLat = apLat - t * abLat;
                const dLng = apLng - t * abLng;
                const d2 = dLat * dLat + dLng * dLng;
                // 与全扫同口径：`<=` 让数组里靠后的同距城胜出 → 等距时取下标更大的
                if (d2 < bestD2 || (d2 === bestD2 && i > bestIdx)) {
                    bestD2 = d2;
                    bestIdx = i;
                }
            }
        }
    }
    return bestIdx >= 0 ? CITIES_V2[bestIdx] : null;
}

/** 原全扫实现（线段过长时兜底，也是格网版的对照口径） */
function findPassingCityFullScan(from: Pt, to: Pt): { id: string; lat: number; lng: number } | null {
    const abLat = to.lat - from.lat;
    const abLng = ((((to.lng - from.lng) % 360) + 540) % 360) - 180;
    const abLenSq = abLat * abLat + abLng * abLng;
    let best: { id: string; lat: number; lng: number } | null = null;
    let bestD2 = PASS_CITY_RADIUS_SQ;
    for (const c of CITIES_V2) {
        const apLat = c.lat - from.lat;
        const apLng = ((((c.lng - from.lng) % 360) + 540) % 360) - 180;
        let t = 0;
        if (abLenSq > 1e-12) {
            t = Math.max(0, Math.min(1, (apLat * abLat + apLng * abLng) / abLenSq));
        }
        const dLat = apLat - t * abLat;
        const dLng = apLng - t * abLng;
        const d2 = dLat * dLat + dLng * dLng;
        if (d2 <= bestD2) {
            bestD2 = d2;
            best = c;
        }
    }
    return best;
}

const assets = new Map<string, TourAsset>();
/** 每个玩家当前的皮肤（只在初始化或经过据点时按该据点文化更新，路上锁定不变） */
const picks = new Map<string, {
    kind: PlayerTourKind;
    dir: string;
    readyDir: string;
    anchor: Pt;
    cityId: string | null;
    /** 坐的哪种船：经过据点或手选变了才换，航行途中年份跨过去也不换 */
    hull?: { key: string; ship: string; legion: string };
}>();
/** 玩家商船眼下的船头方向：转弯划弧，每秒最多九十度 */
const courses = new Map<string, { deg: number; tick: number }>();
/** 每个玩家当前的朝向（迟滞用，换皮肤时重置） */
const headings = new Map<string, { asset: string; idx: number; deg: number }>();

/** 载入一套商贸素材（与 TradeTrafficLayer.loadAsset 同一套 _meta.json 约定） */
function ensureAsset(dir: string): TourAsset {
    const existed = assets.get(dir);
    if (existed) return existed;
    const asset: TourAsset = {
        dir, dirs16: false, nDir: 8, action: 'idle', frames: 1,
        dirs: {}, sheets: [], ready: false,
    };
    assets.set(dir, asset);
    const base = `/SUCAI_TRADE/${dir}`;
    fetch(`${base}/_meta.json`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`meta ${r.status}`))))
        .then((meta) => {
            asset.dirs16 = meta.dirs16 === true;
            asset.nDir = meta.nDir ?? (asset.dirs16 ? 16 : 8);
            const act = meta.move ? 'move' : 'idle';
            asset.action = act;
            asset.frames = meta[act]?.frames ?? 1;
            asset.dirs = meta[act]?.dirs ?? {};
            const nDir = asset.nDir;
            asset.sheets = new Array(nDir).fill(null);
            let loaded = 0;
            for (let d = 0; d < nDir; d++) {
                const img = new Image();
                img.onload = () => {
                    loaded++;
                    if (loaded === nDir) asset.ready = true;
                };
                img.onerror = () => {
                    loaded++;
                    if (loaded === nDir) asset.ready = true;
                };
                img.src = `${base}/${act}_${d}.png`;
                asset.sheets[d] = img;
            }
        })
        .catch((e) => console.warn(`[PlayerTourSprite] 加载 ${dir} 失败:`, e));
    return asset;
}

/**
 * 玩家当前该用哪套商队/商船皮肤：
 *   ① 面板里手选了就用手选的那套（`override`）；
 *   ② 否则只在「首次进入该形态」或「经过据点」时按据点文化更新，在路上/海上行进途中保持不变。
 */
export function resolvePlayerTourDir(
    kind: PlayerTourKind,
    lat: number,
    lng: number,
    key: string,
    override?: string | null,
    from?: Pt,
): string {
    const prev = picks.get(key);
    const passing = findPassingCity(from ?? { lat, lng }, { lat, lng });
    if (!prev || prev.kind !== kind) {
        const anchor = passing ? { lat: passing.lat, lng: passing.lng } : { lat, lng };
        const dir = kind === 'ship'
            ? playerTourMerchantShipDir(anchor.lat, anchor.lng)
            : playerTourCaravanDir(anchor.lat, anchor.lng);
        picks.set(key, { kind, dir, readyDir: dir, anchor, cityId: passing?.id ?? null });
    } else if (passing && passing.id !== prev.cityId) {
        const anchor = { lat: passing.lat, lng: passing.lng };
        const dir = kind === 'ship'
            ? playerTourMerchantShipDir(anchor.lat, anchor.lng)
            : playerTourCaravanDir(anchor.lat, anchor.lng);
        prev.dir = dir;
        prev.anchor = anchor;
        prev.cityId = passing.id;
    }
    if (override) return override;
    return picks.get(key)!.dir;
}

/** 切到环球/航行前预热素材（不阻塞；没预热完就先用人物兵模顶着） */
export function preloadPlayerTourModels(
    lat: number,
    lng: number,
    caravanDir?: string | null,
    shipDir?: string | null,
): void {
    ensureAsset(caravanDir || playerTourCaravanDir(lat, lng));
    const h = playerTourHull(lat, lng, shipDir);
    shipSprite(h.ship, h.legion, null, shipMeters(h.ship));
}

export interface PlayerTourDrawOptions {
    kind: PlayerTourKind;
    /** 状态 key（玩家军团 id）：朝向迟滞与皮肤缓存按它分账 */
    key: string;
    center: { x: number; y: number };
    /** 上一帧坐标（算朝向） */
    from: Pt;
    /** 本帧坐标（算朝向、选文化） */
    to: Pt;
    moving: boolean;
    /** 战略军团基准（strategicArmyScale，zoom9 时 0.80） */
    scale: number;
    tick: number;
    name: string;
    /** 玩家面板手选的素材目录；null/缺省 = 按所在地文化自动 */
    overrideDir?: string | null;
    /** 权威屏幕罗盘角（0=北，顺时针，度；来自 navalHeadingRad / unitVisualAngles，优先于单帧位移差） */
    headingCompassDeg?: number;
    /** 水迹世界坐标 ↔ 屏幕坐标投影（与军团舰队同一套） */
    projection: {
        toWorld(point: { x: number; y: number }): { x: number; y: number };
        toScreen(point: { x: number; y: number }): { x: number; y: number };
    };
}

export class PlayerTourSpriteDrawer {
    /** 画玩家商队/商船；素材没就绪返回 false（调用方退回人物兵模） */
    public static draw(ctx: CanvasRenderingContext2D, o: PlayerTourDrawOptions): boolean {
        const targetDir = resolvePlayerTourDir(o.kind, o.to.lat, o.to.lng, o.key, o.overrideDir ?? null, o.from);
        if (o.kind === 'ship') return this.drawShip(ctx, o);
        let dir = targetDir;
        let asset = ensureAsset(dir);
        const state = picks.get(o.key);
        if (!asset.ready && state && state.readyDir !== dir) {
            const fallbackAsset = ensureAsset(state.readyDir);
            if (fallbackAsset.ready) {
                dir = state.readyDir;
                asset = fallbackAsset;
            }
        }
        if (!asset.ready) return false;
        if (state) state.readyDir = dir;

        const d = this.dirIndex(asset, o.key, o.from, o.to, o.headingCompassDeg);
        // 帧框与贴图必须同一向：个别素材缺某向时退回 0 向，两处一起退，别拿 A 向的框去切 B 向的图
        const idx = asset.dirs[String(d.idx)] ? d.idx : 0;
        const box = asset.dirs[String(idx)];
        const sheet = asset.sheets[idx];
        if (!box || !sheet || !sheet.complete || !sheet.naturalWidth) return false;

        const px = o.scale;
        const animating = o.moving && asset.action === 'move' && asset.frames > 1;
        const frame = animating ? Math.floor(o.tick / 1000 * MOVE_ANIM_FPS) % asset.frames : 0;

        const w = box.fw * px;
        const h = box.fh * px;
        const ax = o.center.x - box.hx * px;
        const ay = o.center.y - box.hy * px;

        // 1. 玩家金牌（脚下光环）垫在最底，商队也照旧认人
        HeroSpriteDrawer.drawAura(ctx, o.center, o.scale, o.tick);

        ctx.drawImage(sheet, frame * box.fw, 0, box.fw, box.fh, ax, ay, w, h);

        // 2. 头顶名牌（模型变高时名牌跟着抬高，别压在车顶上）
        const lift = Math.max(0, box.hy * px - HeroSpriteDrawer.labelLift(o.scale));
        HeroSpriteDrawer.drawLabel(ctx, { x: o.center.x, y: o.center.y - lift }, o.name, o.scale);
        return true;
    }

    /** 玩家的商船 */
    private static drawShip(ctx: CanvasRenderingContext2D, o: PlayerTourDrawOptions): boolean {
        const pick = picks.get(o.key), anchor = pick?.anchor ?? o.to, key = `${pick?.cityId ?? ''}|${o.overrideDir ?? ''}|${anchor.lat.toFixed(2)},${anchor.lng.toFixed(2)}`;
        let hull = pick?.hull;
        if (!hull || hull.key !== key) {
            const next = { key, ...playerTourHull(anchor.lat, anchor.lng, o.overrideDir) };
            // 新船还没画好就先坐着旧船，不让人凭空消失
            if (!hull || shipSprite(next.ship, next.legion, null, shipMeters(next.ship))) { hull = next; if (pick) pick.hull = next; }
        }
        const sprite = shipSprite(hull.ship, hull.legion, null, shipMeters(hull.ship));
        if (!sprite) return false;
        const was = courses.get(o.key), moved = Math.abs(o.to.lat - o.from.lat) > 1e-7 || Math.abs(o.to.lng - o.from.lng) > 1e-7;
        let deg = was?.deg ?? 90;
        const want = typeof o.headingCompassDeg === 'number' && Number.isFinite(o.headingCompassDeg) ? o.headingCompassDeg : moved ? OrientationSystem.getScreenCompassDeg(o.from, o.to) : deg;
        if (!was) deg = want;
        else {
            const off = ((want - deg + 540) % 360 + 360) % 360 - 180, most = 90 * Math.min(.25, Math.max(0, (o.tick - was.tick) / 1000));
            deg += Math.max(-most, Math.min(most, off));
        }
        courses.set(o.key, { deg, tick: o.tick });
        const len = shipPixels(sprite.length, o.scale * 1.1);
        HeroSpriteDrawer.drawAura(ctx, o.center, o.scale, o.tick);
        drawWakes(ctx, `playerTour:${o.key}`, [{ x: o.center.x, y: o.center.y, deg, len }], o.tick, o.moving, o.projection);
        drawShip(ctx, sprite, o.center.x, o.center.y, deg, len, { beat: o.moving ? o.tick / 1900 * sprite.beats : 0, roll: Math.sin(o.tick * .0024) * .02, dy: Math.sin(o.tick * .003) * 1.4 * o.scale });
        const lift = Math.max(0, shipTop(sprite, deg, len) - HeroSpriteDrawer.labelLift(o.scale));
        HeroSpriteDrawer.drawLabel(ctx, { x: o.center.x, y: o.center.y - lift }, o.name, o.scale);
        return true;
    }

    /**
     * 朝向量化（与 TradeTrafficLayer.dirIndex 同一套：屏幕轴角度 + 扇区中心迟滞死区）。
     * 玩家站着不动（两个坐标一样且无权威航向）时沿用上一次朝向，不许原地转头。
     */
    private static dirIndex(
        asset: TourAsset,
        key: string,
        from: Pt,
        to: Pt,
        headingCompassDeg?: number,
    ): { idx: number; deg: number } {
        const last = headings.get(key);
        const moved = Math.abs(to.lat - from.lat) > 1e-7 || Math.abs(to.lng - from.lng) > 1e-7;
        const hasHeading = typeof headingCompassDeg === 'number' && Number.isFinite(headingCompassDeg);
        if (!moved && !hasHeading) {
            if (last && last.asset === asset.dir) return { idx: last.idx, deg: last.deg };
            const deg = 0;
            const idx = OrientationSystem.get8DirectionFromAngle(deg);
            headings.set(key, { asset: asset.dir, idx, deg });
            return { idx, deg };
        }
        const compassDeg = hasHeading
            ? (headingCompassDeg as number)
            : OrientationSystem.getScreenCompassDeg(from, to);
        const mathDeg = moved
            ? OrientationSystem.getScreenAngleDeg(from, to)
            : OrientationSystem.compassToMathDeg(compassDeg);
        const idx = last && last.asset === asset.dir
            ? OrientationSystem.get8DirectionWithHysteresis(last.idx, mathDeg, 5)
            : OrientationSystem.get8DirectionFromAngle(mathDeg);
        headings.set(key, { asset: asset.dir, idx, deg: mathDeg });
        return { idx, deg: mathDeg };
    }
}

/** 对照测试用（格网版 vs 全扫版逐点一致），不在游戏逻辑里调用 */
export const __passingCityForTest = { findPassingCity, findPassingCityFullScan };
