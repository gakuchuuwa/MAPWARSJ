/**
 * 战术地图手工改动（地图编辑器 /scratch/_siege_preview.html 里画的）。
 * 每张图一份：地形格 RGBA（水/沙/林/泥）、角点高程、加的物件、删的物件。
 * 生成完地形与植被后叠加上去（Scene13GroundSetup 收尾），游戏与预览页同一入口。
 * 存在项目文件 public/data/map-edits/<键>.json（dev 写盘接口 /api/map-edits/save）。
 */
import type { DecorSprite } from './Scene13Types';
import type { Scene13GroundLayerGL } from './Scene13GroundLayerGL';
import { DE_TERRAIN_MANIFEST } from '../../data/battlefield/deTerrainData';

export interface MapEditObject { asset: string; x: number; y: number; flip: boolean; frame: number; scale?: number }
export interface MapEdits {
    v: 1;
    /** 地形格下标 → [水, 沙, 林, 泥] 0–255 */
    field: Record<string, number[]>;
    /** 地形格下标 → [DE 地形 id, 覆盖度 0–255]（手绘 DE 地形，盖在生成的地面上） */
    paint?: Record<string, number[]>;
    /** 角点下标 → 高程级 */
    elev: Record<string, number>;
    add: MapEditObject[];
    /** 删掉的原有物件：[素材, x, y] */
    del: Array<[string, number, number]>;
    /** 挪动的原有物件（建筑、石头、树等）：[素材, 原 x, 原 y, 新 x, 新 y] */
    move?: Array<[string, number, number, number, number]>;
    /** 镜像过的原有物件（按原位认）：[素材, 原 x, 原 y]；先镜像再挪动 */
    flip?: Array<[string, number, number]>;
}

const LEGACY_PREFIX = 'mapwar.mapEdits.v1.';

export const emptyMapEdits = (): MapEdits => ({ v: 1, field: {}, elev: {}, add: [], del: [] });

/** 一张图的标识：攻城按据点，野战按主线事件（没有事件就按坐标） */
export function mapEditKeyOf(o: { battleType: string; defenderCityId: string | null; battleEventId?: string | null; centerLat?: number | null; centerLng?: number | null }): string {
    if (o.battleType === 'siege') return `siege:${o.defenderCityId ?? ''}`;
    if (o.battleEventId) return `field:${o.battleEventId}`;
    return `field:${(o.centerLat ?? 0).toFixed(3)}_${(o.centerLng ?? 0).toFixed(3)}`;
}

/** 存档文件名（不含 .json） */
export const mapEditFileName = (key: string): string => key.replace(/[^\w.-]/g, '_');

const isEmpty = (e: MapEdits) => !Object.keys(e.paint ?? {}).length && !Object.keys(e.field).length && !Object.keys(e.elev).length && !e.add.length && !e.del.length && !(e.move ?? []).length && !(e.flip ?? []).length;

export async function loadMapEdits(key: string): Promise<MapEdits | null> {
    try {
        const name = mapEditFileName(key);
        // dev 走接口直读磁盘；上线（没有接口）读静态文件
        let r = await fetch(`/api/map-edits/get?name=${name}`, { cache: 'no-store' }).catch(() => null);
        if (!r || r.status !== 200 || !(r.headers.get('content-type') || '').includes('json')) r = await fetch(`/data/map-edits/${name}.json`, { cache: 'no-store' });
        if (!r.ok) return null;
        const e = await r.json();   // 没有文件时 dev 可能回 index.html，解析失败走 catch
        return e && e.v === 1 ? e : null;
    } catch { return null; }
}

/** 写盘；失败抛错（编辑器显示出来） */
export async function saveMapEdits(key: string, e: MapEdits | null): Promise<void> {
    const r = await fetch('/api/map-edits/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: mapEditFileName(key), edits: e && !isEmpty(e) ? e : null }),
    });
    const j = await r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }));
    if (!j.ok) throw new Error(j.error || '保存失败');
}

/** 第一版存在浏览器里的改动：读出来交给编辑器搬进文件，搬完删掉 */
export function takeLegacyLocalEdits(key: string): MapEdits | null {
    try {
        const ls = globalThis.localStorage, k = LEGACY_PREFIX + key;
        const s = ls?.getItem(k);
        if (!s) return null;
        const e = JSON.parse(s);
        return e && e.v === 1 ? e : null;
    } catch { return null; }
}
export function dropLegacyLocalEdits(key: string): void { globalThis.localStorage?.removeItem(LEGACY_PREFIX + key); }

export function makeEditSprite(o: MapEditObject): DecorSprite {
    return {
        asset: o.asset, frame: o.frame, x: o.x, y: o.y, flip: o.flip, layer: 'world', z: 0, scale: o.scale,
        lift: 0, densityHash: o.frame, obstruction: undefined,
        obstructionContactSec: 0, obstructionTouched: false, obstructionDisabled: true,
    };
}

const isStructure = (a: string) => a === '' || a.startsWith('BUILDING') || a.startsWith('ANIMAL:');

/** 建筑在城墙城门 / 守城建筑 / 箭塔 / 城内建筑表里另有一份记录（坐标、开火），挪、删精灵时一并处理 */
export type LinkedBuildingLists = Array<Array<{ sprite?: DecorSprite; x?: number; y?: number; extraSprites?: DecorSprite[] }> | undefined>;

export function moveSprite(sp: DecorSprite, nx: number, ny: number, linked: LinkedBuildingLists = []): void {
    const dx = nx - sp.x, dy = ny - sp.y;
    for (const list of linked) for (const b of list ?? []) {
        if (b.sprite !== sp) continue;
        if (typeof b.x === 'number') b.x += dx;
        if (typeof b.y === 'number') b.y += dy;
    }
    sp.x = nx; sp.y = ny;
}

/** 删一个物件：建筑连同它在各表里的记录、附属的阻挡精灵（城门门扇等）一起拿掉；返回新的物件表 */
export function removeSprite(decor: DecorSprite[], sp: DecorSprite, linked: LinkedBuildingLists = []): DecorSprite[] {
    const gone = new Set<DecorSprite>([sp]);
    for (const list of linked) {
        if (!list) continue;
        for (let i = list.length - 1; i >= 0; i--) {
            if (list[i].sprite !== sp) continue;
            for (const x of list[i].extraSprites ?? []) gone.add(x);
            list.splice(i, 1);
        }
    }
    return decor.filter((s) => !gone.has(s));
}

/** 物件脚下抬升按当前高程重算（改高度后调用） */
export function refreshDecorLift(decor: DecorSprite[], gl: Scene13GroundLayerGL, VW: number, VH: number): void {
    for (const sp of decor) if (!isStructure(sp.asset)) sp.lift = gl.elevationLiftAt(sp.x, sp.y, VW, VH);
}

/** DE 地形是不是水（与地面层判水同一口径） */
export function isDeWaterTerrain(tid: number): boolean {
    const m = DE_TERRAIN_MANIFEST[tid];
    return !!(m && ((m.is_water && (m.is_water & 7)) || m.overlay_mask_name === 'water.png'));
}

/** 叠加一份改动；返回新的物件表 */
export async function applyMapEdits(
    e: MapEdits, gl: Scene13GroundLayerGL, decor: DecorSprite[], VW: number, VH: number,
    ensureAsset: (a: string) => void,
    linked: LinkedBuildingLists = [],
): Promise<DecorSprite[]> {
    const b = gl.editorBuffers();
    const paint = e.paint ?? {};
    const slotOf = new Map<number, number>();
    for (const k in paint) {
        const tid = paint[k][0];
        if (!slotOf.has(tid)) slotOf.set(tid, await gl.ensurePaintTerrain(tid));
    }
    for (const k in paint) {
        const i = +k, [tid, cov] = paint[k], slot = slotOf.get(tid) ?? -1;
        if (!(i >= 0 && i < b.N * b.N) || slot < 0) continue;
        b.paint.set([slot, isDeWaterTerrain(tid) ? 255 : 0, 0, cov], i * 4);
    }
    if (b.field) {
        for (const k in e.field) {
            const i = +k, v = e.field[k];
            if (!(i >= 0 && i < b.N * b.N) || v.length !== 4) continue;
            for (let c = 0; c < 4; c++) b.field[i * 4 + c] = v[c];
            b.water[i] = v[0] / 255;
            b.forest[i] = v[2] / 255;
        }
    }
    for (const k in e.elev) {
        const i = +k;
        if (i >= 0 && i < b.elev.length) b.elev[i] = e.elev[k];
    }
    gl.markEdited(Object.keys(e.elev).length + Object.keys(e.field).length > 0);   // 改了水面，岸边坡面也要重算
    gl.flushFoundation();
    let out = decor.slice();
    for (const [a, x, y] of e.del) {
        const sp = out.find((s) => s.asset === a && Math.abs(s.x - x) < 1 && Math.abs(s.y - y) < 1);
        if (sp) out = removeSprite(out, sp, linked);
    }
    for (const [a, x, y] of e.flip ?? []) {
        const sp = out.find((s) => s.asset === a && Math.abs(s.x - x) < 1 && Math.abs(s.y - y) < 1);
        if (sp) sp.flip = !sp.flip;
    }
    for (const [a, ox, oy, nx, ny] of e.move ?? []) {
        const sp = out.find((s) => s.asset === a && Math.abs(s.x - ox) < 1 && Math.abs(s.y - oy) < 1);
        if (sp) moveSprite(sp, nx, ny, linked);
    }
    for (const o of e.add) { ensureAsset(o.asset); out.push(makeEditSprite(o)); }
    refreshDecorLift(out, gl, VW, VH);
    return out;
}
