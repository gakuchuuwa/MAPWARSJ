/**
 * 战略地图上自己画的码头：跟写实据点同一套画法、同一个开关（`isPaintedCitiesEnabled`）。
 *   - 图在 `public/SUCAI_CITY/port/`，由 `tools/topdown-cities/bake-ports.mjs` 画；
 *     朝向和离岸距离在 `paintedPorts.generated.ts`，由 `plan-ports.mts` 按真实海陆算好，两处都不要手改。
 *   - 只有历史港口（`isPort`）有；河边、湖边不放（主人 2026-11-10「一律放海边」）。
 *   - 岸线在城墙里面时码头贴着城墙外沿，岸线更远时码头落在岸线上；放大地图时跟着岸线走。
 */
import L from 'leaflet';
import { PAINTED_CITY_DIM, PAINTED_CITY_ERA } from '../data/paintedCitiesManifest.generated';
import { PAINTED_PORT_DIM, PAINTED_PORT_PLACES, PAINTED_PORT_SHEETS } from '../data/paintedPorts.generated';
import { cityTypeInYear } from '../data/cityTypeByEra';
import { getWonderGateYear } from '../data/wonderFoundedYears';
import type { CityType } from '../types/core';
import { PAINTED_CITY_DIR, type PaintedCitySource } from './paintedCities';
import { strategicZoomScale } from './strategicSpriteScale';

const LETTER: Record<CityType, string> = { big_city: 'b', medium_city: 'm', small_city: 's', stockade: 'c', pass: 'p' };
const PANE = 'cityPortPane';
/** 据点民生画布（568）之上、商队（570）和据点（610）之下：城墙压着码头靠岸的一边 */
const PANE_ZINDEX = 569;

export interface PaintedPortLook { key: string; src: string; w: number; h: number; /** 岸线中点离城心多少屏幕像素 */ dx: number; dy: number; cy: number }

/** 这座港口在某一级缩放下的码头；不是港口、没有画好的图时返回 null */
export function paintedPortLook(c: PaintedCitySource, year: number | null, zoom: number): PaintedPortLook | null {
    const place = PAINTED_PORT_PLACES[c.id]; if (!place) return null;
    const type = c.type === 'pass' || year === null ? c.type : cityTypeInYear(c.id, year) ?? c.type, culture = c.buildingStyle ?? '', [dir, coast] = place;
    const turn = PAINTED_CITY_ERA[culture], era = turn !== undefined && year !== null && year < turn ? 'e' : 'l', tier = type === 'big_city' || type === 'medium_city' ? 'l' : 's', other = tier === 'l' ? 's' : 'l';
    const key = [tier + era, `${tier}l`, `${tier}e`, other + era, `${other}l`, `${other}e`].map(k => `${culture}_${k}${dir}`).find(k => PAINTED_PORT_SHEETS.has(k)); if (!key) return null;
    const d = PAINTED_PORT_DIM[key.charAt(culture.length + 1)], a = dir / 8 * Math.PI, C = Math.cos(a), S = Math.sin(a), hx = PAINTED_CITY_DIM[LETTER[type]].span / 2, hy = hx * .88;
    // 岸线按地理投影走，城墙外沿与码头画幅按据点倍率走。
    const k = strategicZoomScale(zoom);
    const r = Math.max(coast * 2 ** (zoom - 9), (hx * hy / Math.hypot(hy * C, hx * S) - 2) * k);
    return { key, src: `${PAINTED_CITY_DIR}/port/${key}.webp`, w: d.w * k, h: d.h * k, cy: d.cy * k, dx: C * r, dy: S * r };
}

interface PortItem { marker: L.Marker; img: HTMLImageElement; sign: string; alpha: number; look: PaintedPortLook }
/** 视野里的码头。据点民生层每帧报一遍哪些该亮、多亮，没报到的撤掉 */
export class PaintedPortMarkers {
    private readonly items = new Map<string, PortItem>();
    private readonly seen = new Set<string>();
    private readonly pane: HTMLElement;

    constructor(private readonly map: L.Map) {
        this.pane = map.getPane(PANE) ?? map.createPane(PANE);
        this.pane.style.zIndex = String(PANE_ZINDEX);
        this.pane.style.pointerEvents = 'none';
    }

    begin(): void { this.seen.clear(); }

    /** 返回码头中点离城心的屏幕像素，没有码头时返回 null */
    show(c: PaintedCitySource, alpha: number): { dx: number; dy: number } | null {
        const year = getWonderGateYear(), zoom = this.map.getZoom(), sign = `${zoom}|${year}`;
        let it = this.items.get(c.id);
        if (!it || it.sign !== sign) {
            const look = paintedPortLook(c, year, zoom); if (!look) return null;
            if (!it) {
                const img = document.createElement('img'); img.alt = ''; img.draggable = false; img.decoding = 'async';
                img.style.cssText = 'position:absolute;max-width:none;pointer-events:none;opacity:0;';
                const box = document.createElement('div'); box.appendChild(img);
                const marker = L.marker([c.lat, c.lng], { icon: L.divIcon({ className: 'painted-port', html: box, iconSize: [0, 0] }), pane: PANE, interactive: false, keyboard: false }).addTo(this.map);
                it = { marker, img, sign, alpha: 0, look }; this.items.set(c.id, it);
            }
            if (!it.img.src.endsWith(look.src)) it.img.src = look.src;
            Object.assign(it.img.style, { width: `${look.w}px`, height: `${look.h}px`, left: `${(look.dx - look.w / 2).toFixed(1)}px`, top: `${(look.dy - look.cy).toFixed(1)}px` });
            it.sign = sign; it.look = look;
        }
        this.seen.add(c.id);
        if (Math.abs(alpha - it.alpha) > .015 || (alpha >= 1) !== (it.alpha >= 1)) { it.alpha = alpha; it.img.style.opacity = alpha >= .995 ? '1' : alpha.toFixed(2); }
        return it.look;
    }

    end(): void { for (const [id, it] of this.items) if (!this.seen.has(id)) { it.marker.remove(); this.items.delete(id); } }
    clear(): void { this.begin(); this.end(); }
    setOpacity(v: string): void { this.pane.style.opacity = v; }
}
