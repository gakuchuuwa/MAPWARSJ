import L from 'leaflet';
import { CITY_WONDER, CITY_WONDER_EXTRA } from '../data/CityWonders';
import { isWonderFounded, getWonderGateYear } from '../data/wonderFoundedYears';
import { WONDER_NAME } from '../data/WonderNames';
import { WONDER_COORD } from '../data/WonderCoords';
import { CITIES_V2 } from '../data/cities_v2';
import { deHashString } from '../systems/cityWallShared';
import { DE_SPRITE_BOX_W } from '../systems/battlefield/deSpriteSizes';
import { STRATEGIC_WONDER_SCALE } from './strategicSpriteScale';
import { paintedCityLook } from './paintedCities';
import { cityTypeInYear } from '../data/cityTypeByEra';
import { getCityMarkerSizeClass } from '../config/city-marker-tokens';

/** 奇观 monument 数据（原 MonumentData 类型内联，野外奇观已全部转城内奇观挂靠据点） */
interface MonumentData {
    id: string;
    name: string;
    category: 'HOLY_SITE' | 'ANCIENT_WONDER' | 'HERITAGE_FORT' | 'SACRED_PAGODA';
    lat: number;
    lng: number;
    asset: string;
    /** SUCAI_BUILDING 素材目录名（建成年代闸门按它查 `WONDER_FOUNDED_YEAR`） */
    assetKey: string;
    scale?: number;
    description: string;
    /** 挂靠的据点：特殊建筑都和据点绑定，据点显示它才显示 */
    cityId: string;
}

/** [2026-08-29] 个别奇观素材底部带大段地面阴影（实心底边远高于精灵底边），常规「底边锚定」会把建筑抬高悬空。
 *  按该奇观实心底边改用 top 锚定到底座前角（参考其它奇观「实心底边≈精灵底边」的成熟做法）。
 *  键 = SUCAI_BUILDING 素材目录名；值 = top 像素（基准宽 90 下）。 */
const WONDER_GROUND_TOP: Record<string, number> = {
    'ORIE_WONDER_PERSIANS': 10,     // 泰西封巨拱：实心底边仅 65.5%（下方 34.5% 为地面阴影）→ 下移让其踏到底座前角
};
/** 摆进据点里的奇观最宽占城墙直径的几成：看得清，又留得出四周的街屋 */
const IN_CITY_SPAN = 0.6;

export class MonumentLayer {
    private map: L.Map;
    private layerGroup: L.LayerGroup;
    private markers: Map<string, L.Marker> = new Map();
    /** 每个已画奇观的摆法签名（城外原尺寸 / 城内按哪一档城收小），城级或开关变了就重建 */
    private markerFit: Map<string, string> = new Map();
    private browseMonuments: MonumentData[] = [];

    /** 行军解说与「查看奇观」共用同一批已建成、可见的史址。 */
    public get visibleMonuments(): readonly Readonly<MonumentData>[] {
        return this.map.hasLayer(this.layerGroup) ? this.browseMonuments : [];
    }

    private initialized = false;
    private labelLayoutScheduled = false;

    constructor(map: L.Map) {
        this.map = map;

        // [2026-09-15 主人定「特殊建筑应该在军团的下层」]：
        // 调整层级：据点(cityPane 610) < 特殊建筑(monumentPane 615) < 军团(unitsPane 620)
        if (!this.map.getPane('monumentPane')) {
            this.map.createPane('monumentPane');
            const pane = this.map.getPane('monumentPane');
            if (pane) {
                pane.style.zIndex = '615';
            }
        }

        this.layerGroup = L.layerGroup().addTo(this.map);
        // [2026-09-25] 首次绘制若外部未调 setCityFilter 则在微任务中兜底执行一次，避免无 filter 场景漏画
        queueMicrotask(() => {
            if (!this.initialized) {
                this.initialized = true;
                this.renderMonuments();
            }
        });

        this.map.on('zoomend', () => this.scheduleLabelLayout());
        this.scheduleLabelLayout();
    }

    /**
     * 🔴 [2026-09-23 主人定「特殊建筑都是和据点绑定的」「应该是随着据点的显现而恢复」]
     * 外部据点显示判据：挂靠据点不显示 → 它的特殊建筑也不显示。null = 全部显示。
     */
    private cityFilter: ((cityId: string) => boolean) | null = null;

    public setCityFilter(filter: ((cityId: string) => boolean) | null): void {
        this.cityFilter = filter;
        this.initialized = true;
        this.renderMonuments();
    }

    /**
     * 🔴 [2026-10-20 主人令「给所有的特殊建筑也设计一个建城年，和据点一样。不到时间不显示。」]
     * 上次重画时用的建成年代闸门年份 —— 年份（或模式）变了才重画，没变就不动：
     * 历史模式每跨一年、剧本每打完一场（事件年份前进）、切模式、开关编辑器时调用。
     */
    private foundedYearSnapshot: number | null | undefined = undefined;

    /** 按最新的建成年代闸门年份重画特殊建筑（判据见 `wonderFoundedYears.ts` 的 `isWonderFounded`） */
    public syncFoundedYear(): void {
        const year = getWonderGateYear();
        if (year === this.foundedYearSnapshot) return;
        this.foundedYearSnapshot = year;
        this.renderMonuments();
    }

    /** 据点显示范围变了（剧本进度 / 模式切换）→ 重画 */
    public refresh(): void {
        this.renderMonuments();
    }

    private renderMonuments(): void {
        // 据点决定归属和显隐，遗址经纬度决定地图标记与浏览落点。
        const cityById = new Map(CITIES_V2.map((c) => [c.id, c]));
        const wonderMonuments: MonumentData[] = Object.entries(CITY_WONDER)
            .map(([cityId, asset]): MonumentData | null => {
                const city = cityById.get(cityId);
                if (!city) return null;
                const wonderName = WONDER_NAME[asset] || city.name;
                const coord = WONDER_COORD[asset];
                const lat = coord?.lat ?? city.lat;
                const lng = coord?.lng ?? city.lng;
                const place = coord?.place ?? city.name;
                return {
                    id: `wonder_${cityId}`,
                    assetKey: asset,
                    name: wonderName,
                    category: 'ANCIENT_WONDER' as const,
                    lat,
                    lng,
                    asset: `/SUCAI_BUILDING/${asset}/preview.png`,
                    description: `${place}的文明奇观·${wonderName}`,
                    cityId,
                };
            })
            .filter((x): x is MonumentData => x !== null);

        const extraMonuments: MonumentData[] = Object.entries(CITY_WONDER_EXTRA)
            .flatMap(([cityId, extras]) => {
                const city = cityById.get(cityId);
                if (!city) return [];
                return extras.map((ex) => ({
                    id: `extra_${cityId}_${ex.asset}`,
                    assetKey: ex.asset,
                    name: ex.name,
                    category: ex.category ?? 'ANCIENT_WONDER',
                    lat: ex.lat ?? city.lat,
                    lng: ex.lng ?? city.lng,
                    asset: `/SUCAI_BUILDING/${ex.asset}/preview.png`,
                    description: ex.description,
                    cityId,
                }));
            });

        // 相邻建筑只避让名称，图标不再偏离史址。
        const founded = [...wonderMonuments, ...extraMonuments].filter((m) => isWonderFounded(m.assetKey));
        // 「查看奇观」只翻当前显示的
        this.browseMonuments = this.cityFilter ? founded.filter((m) => this.cityFilter!(m.cityId)) : founded;

        const visibleMonuments = new Map<string, MonumentData>();
        for (const mon of founded) {
            // 挂靠据点没显示时也不画它的奇观。
            if (this.cityFilter && !this.cityFilter(mon.cityId)) continue;
            visibleMonuments.set(mon.id, mon);
        }

        // 1. 移除不再显示的奇观
        for (const [id, marker] of this.markers) {
            if (!visibleMonuments.has(id)) {
                this.layerGroup.removeLayer(marker);
                this.markers.delete(id);
            }
        }

        // 2. 添加新出现的奇观（已存在的保持不动，避免重复渐显或闪烁）
        for (const [id, mon] of visibleMonuments) {
            const fit = this.inCityFit(mon), fitKey = fit ? `${fit.sizeClass}|${fit.span}` : '';
            const old = this.markers.get(id);
            if (old && this.markerFit.get(id) === fitKey) continue;
            if (old) this.layerGroup.removeLayer(old);
            this.markers.set(id, fit ? this.createInCityMarker(mon, fit) : this.createMonumentMarker(mon, false));
            this.markerFit.set(id, fitKey);
        }
        this.scheduleLabelLayout();
    }

    /**
     * 奇观落在自己画的据点里（离城心不到半座城）时按城墙直径收小，仍锚在原坐标；
     * 离得远的、关掉「写实据点」时，仍按原尺寸独立摆放。
     */
    private inCityFit(mon: MonumentData): { sizeClass: string; span: number; labelTop: number } | null {
        const c = CITIES_V2.find((x) => x.id === mon.cityId);
        if (!c) return null;
        const year = getWonderGateYear();
        const type = c.type === 'pass' || year === null ? c.type : cityTypeInYear(c.id, year) ?? c.type;
        const look = paintedCityLook({ id: c.id, type, lat: c.lat, lng: c.lng, buildingStyle: c.buildingStyle });
        if (!look) return null;
        const a = this.map.project([c.lat, c.lng], 9), b = this.map.project([mon.lat, mon.lng], 9);
        if (Math.hypot(a.x - b.x, a.y - b.y) > look.span / 2) return null;
        return { sizeClass: getCityMarkerSizeClass(type), span: look.span, labelTop: look.southEdge };
    }

    private createInCityMarker(mon: MonumentData, fit: { sizeClass: string; span: number; labelTop: number }): L.Marker {
        const w = Math.round(Math.min((DE_SPRITE_BOX_W[mon.assetKey] ?? 480) * STRATEGIC_WONDER_SCALE, fit.span * IN_CITY_SPAN));
        const mirror = (deHashString(mon.id + '|mirror') & 1) === 1;
        const html = `
            <div class="wilderness-monument-container monument-in-city ${fit.sizeClass}" data-city="${mon.cityId}" style="position: relative; width: ${w}px; height: ${w}px; cursor: pointer;">
                <div class="monument-art" style="width: 100%; height: 100%; display: flex; align-items: center; justify-content: center;">
                    <img src="${mon.asset}" style="width: ${w}px; height: auto; max-width: none; flex: none;${mirror ? ' transform: scaleX(-1);' : ''} filter: drop-shadow(0 2px 3px rgba(0,0,0,0.5));" />
                </div>
                ${this.labelHtml(mon.name, `top: calc(${w / 2 + 22}px + ${fit.labelTop}px * var(--strategic-scale, 1));`)}
            </div>`;
        // 随据点缩放，中心保持在遗址坐标。
        return L.marker([mon.lat, mon.lng], {
            icon: L.divIcon({ className: 'monument-icon', html, iconSize: [w, w], iconAnchor: [w / 2, w / 2] }),
            interactive: true,
            pane: 'monumentPane',
        }).addTo(this.layerGroup);
    }

    private labelHtml(name: string, position: string): string {
        return `<div class="monument-label" style="
                    position: absolute;
                    ${position}
                    left: 50%;
                    transform: translateX(-50%);
                    white-space: nowrap;
                    background: linear-gradient(180deg, rgba(20, 24, 30, 0.95) 0%, rgba(10, 12, 16, 0.98) 100%);
                    border: 1px solid rgba(212, 175, 55, 0.85);
                    border-radius: 3px;
                    padding: 1px 5px;
                    color: #f7e6a1;
                    font-size: 11px;
                    font-weight: bold;
                    text-shadow: 0 1px 2px rgba(0,0,0,0.9);
                    box-shadow: 0 2px 4px rgba(0,0,0,0.6);
                    z-index: 3;
                    pointer-events: none;
                ">${name}</div>`;
    }

    private createMonumentMarker(mon: MonumentData, fadeIn = false): L.Marker {
        // [2026-08-28 主人要求「奇观和所有建筑一样随机镜像」]：会话级随机左右镜像，与 CityBuildingMirror.rollSessionCityMirror 一致
        // 🔴 [2026-10-03 主人令「所有特殊建筑也要随机镜像」] 与据点／战场**同一套掷签**：
        //    改前是 `Math.random() < 0.5`（每建一次 marker 掷一次）—— 奇观被撤下再放回（剧本期显隐、
        //    据点显隐切换）就会换个方向；改后按 `deHashString(id + '|mirror')` 落定
        //    （带每局会话种子，见 GameApp 的 `setCityStyleSessionSeed`）→ **每局随机、局内稳定、按 id 可复现**。
        const mirror = (deHashString(mon.id + '|mirror') & 1) === 1;
        const w = (DE_SPRITE_BOX_W[mon.assetKey] ?? 480) * STRATEGIC_WONDER_SCALE;
        const h = w;
        const groundW = w * 1.6;
        const groundH = groundW * 0.58;

        // 自然野外地基：根据名胜类型选择岩石/泥地/石板底座
        const plazaSrc = mon.category === 'HERITAGE_FORT'
            ? '/SUCAI_TERRAIN/rck_plaza.png'
            : (mon.category === 'ANCIENT_WONDER' ? '/SUCAI_TERRAIN/rd2_plaza.png' : '/SUCAI_TERRAIN/pm1_plaza.png');

        const containerH = h + 30;
        // 底座菱形中心设在 62%，底边前角在 ~74%（加 0.238*groundH）
        // 建筑以底部地基为基准锚定（bottom: bottomOffset），使建筑地基完美踏在底座菱形中心，彻底解决悬空错位
        const plazaCenterY = containerH * 0.62;
        const plazaFrontY = plazaCenterY + 0.238 * groundH;
        const bottomOffset = Math.max(16, Math.round(containerH - plazaFrontY));

        // [2026-08-29] 素材名 + 实心底边锚定：个别底部带地面阴影的奇观（泰西封巨拱）用 top 锚定实心底边，其余走原底边锚定
        const assetName = mon.asset.split('/').filter(Boolean).slice(-2)[0] ?? '';
        const groundTop = WONDER_GROUND_TOP[assetName];
        const anchorStyle = groundTop != null ? `top: ${Math.round(groundTop * (w / 90))}px;` : `bottom: ${bottomOffset}px;`;
        const animClass = fadeIn ? ' map-fade-in' : '';

        const html = `
            <div class="wilderness-monument-container${animClass}" style="
                position: relative;
                width: ${w}px;
                height: ${containerH}px;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                transform: scale(1);
                transform-origin: 50% 50%;
            ">
                <!-- 2.5D 自然羽化底座 -->
                <img src="${plazaSrc}" style="
                    position: absolute;
                    left: 50%;
                    top: ${plazaCenterY}px;
                    width: ${groundW.toFixed(1)}px;
                    height: ${groundH.toFixed(1)}px;
                    transform: translate(-50%, -50%);
                    z-index: 1;
                    opacity: 0.88;
                    pointer-events: none;
                " />
                <!-- 名胜建筑立绘：默认按精灵底边锚定到底座前角；底部带大段地面阴影的奇观改用 top 锚定实心底边，避免抬高悬空 -->
                <img src="${mon.asset}" style="
                    position: absolute;
                    left: 50%;
                    ${anchorStyle}
                    width: ${w.toFixed(1)}px;
                    transform: translateX(-50%)${mirror ? ' scaleX(-1)' : ''};
                    transform-origin: 50% 100%;
                    z-index: 2;
                    filter: drop-shadow(0 3px 6px rgba(0,0,0,0.6));
                    transition: transform 0.2s ease;
                " onmouseover="this.style.transform='translateX(-50%) scale(1.08)${mirror ? ' scaleX(-1)' : ''}'" onmouseout="this.style.transform='translateX(-50%) scale(1.0)${mirror ? ' scaleX(-1)' : ''}'" />
                <!-- 金色名胜标牌（🔴 2026-09-14 修复据点名与特殊建筑名重叠：下移至 -32px，形成清晰双行排版） -->
                ${this.labelHtml(mon.name, 'bottom: -32px;')}
            </div>
        `;

        const icon = L.divIcon({
            className: 'monument-icon',
            html: html,
            iconSize: [w, containerH],
            iconAnchor: [w / 2, plazaCenterY]
        });

        const marker = L.marker([mon.lat, mon.lng], {
            icon: icon,
            interactive: true,
            pane: 'monumentPane'
        }).addTo(this.layerGroup);

        return marker;
    }

    public setVisible(visible: boolean): void {
        if (visible) {
            if (!this.map.hasLayer(this.layerGroup)) {
                this.map.addLayer(this.layerGroup);
            }
            this.scheduleLabelLayout();
        } else {
            if (this.map.hasLayer(this.layerGroup)) {
                this.map.removeLayer(this.layerGroup);
            }
        }
    }

    private scheduleLabelLayout(): void {
        if (this.labelLayoutScheduled) return;
        this.labelLayoutScheduled = true;
        requestAnimationFrame(() => {
            this.labelLayoutScheduled = false;
            if (!this.map.getPane('monumentPane')) return;
            this.relayoutLabels();
        });
    }

    /**
     * 🔴 [2026-11-08 主人令「据点标注不要重叠」]
     * 奇观标注（.monument-label）自动避让据点标注（.city-label-content）及其他奇观标注。
     */
    private relayoutLabels(): void {
        const pane = this.map.getPane('monumentPane');
        if (!pane || pane.style.display === 'none') return;
        interface LabelBox { el: HTMLElement; w: number; h: number; x: number; y: number }
        const boxes: LabelBox[] = [];
        for (const marker of this.markers.values()) {
            const el = marker.getElement()?.querySelector<HTMLElement>('.monument-label');
            if (!el) continue;
            el.style.transform = 'translateX(-50%)';
            boxes.push({ el, w: 0, h: 0, x: 0, y: 0 });
        }
        for (const b of boxes) {
            const r = b.el.getBoundingClientRect();
            b.w = r.width; b.h = r.height; b.x = r.left; b.y = r.top;
        }
        const GAP = 2;
        const placed: LabelBox[] = [];
        const labelsPane = this.map.getPane('labelsPane');
        if (labelsPane && labelsPane.style.display !== 'none') {
            for (const el of labelsPane.querySelectorAll<HTMLElement>('.city-label-content')) {
                const r = el.getBoundingClientRect();
                if (r.width >= 1 && r.height >= 1) {
                    placed.push({ el, w: r.width, h: r.height, x: r.left, y: r.top });
                }
            }
        }
        const blocked = (x: number, y: number, w: number, h: number): boolean =>
            placed.some((p) => x < p.x + p.w + GAP && x + w + GAP > p.x && y < p.y + p.h + GAP && y + h + GAP > p.y);
        for (const b of boxes) {
            if (b.w < 1 || b.h < 1) continue;
            const row = b.h + GAP * 2;
            const col = b.w + GAP * 2;
            const cands: Array<[number, number]> = [[0, 0]];
            for (let ring = 1; ring <= 6; ring++) {
                cands.push(
                    [0, ring * row], [0, -ring * row],
                    [ring * col, 0], [-ring * col, 0],
                    [ring * col, ring * row], [-ring * col, ring * row],
                    [ring * col, -ring * row], [-ring * col, -ring * row],
                );
            }
            let dx = 0, dy = 0, found = false;
            for (const [cx, cy] of cands) {
                if (!blocked(b.x + cx, b.y + cy, b.w, b.h)) { dx = cx; dy = cy; found = true; break; }
            }
            placed.push({ el: b.el, w: b.w, h: b.h, x: b.x + dx, y: b.y + dy });
            if (found && (dx !== 0 || dy !== 0)) {
                b.el.style.transform = 'translate(calc(-50% + ' + dx.toFixed(1) + 'px), ' + dy.toFixed(1) + 'px)';
            }
        }
    }

    public focusMonument(index: number): { index: number; total: number; name: string } | null {
        const total = this.browseMonuments.length;
        if (total === 0) return null;
        const normalizedIndex = ((index % total) + total) % total;
        const monument = this.browseMonuments[normalizedIndex];
        this.map.panTo([monument.lat, monument.lng], { animate: false });
        return { index: normalizedIndex, total, name: monument.name };
    }
}
