import L from 'leaflet';
import type { CityType } from '../types/core';
import { isBlankRebelFaction } from '../data/RebelFaction';
import { BATTLEFIELDS } from '../data/Battlefields';
import { atlasLocationName, atlasYear, changedCitiesInYear, factionSpanSummary, slot } from './WorldAtlasHistory';
import { WorldAtlasTimeline, type AtlasClock } from './WorldAtlasTimeline';
import { records, recordsAt, recordTime, type AtlasRecord } from './WorldAtlasEvents';
import { atlasTint, computeBaseAtlasStyle, type NamedArea, WorldAtlasInfluence } from './WorldAtlasInfluence';
import { worldWarFactionName } from '../data/chronicle/WorldWarEvents';
import './world-atlas.css';

type Point = { lat: number; lng: number };
export type AtlasCity = Point & {
    id: string; name: string; color: string; type?: CityType; factionId?: string; faction?: string;
};
type Place = Point & { id?: string };
type Hit = { x: number; y: number; city: AtlasCity };

const ranks = { big_city: 3, medium_city: 2, small_city: 1, stockade: 0, pass: 0 };
const rank = (p: AtlasCity) => p.type ? ranks[p.type] : 0;
const coords = (p: Point) => Math.abs(p.lat).toFixed(2) + '°' + (p.lat < 0 ? 'S' : 'N') +
    '  ·  ' + Math.abs(p.lng).toFixed(2) + '°' + (p.lng < 0 ? 'W' : 'E');

/** 全屏总览有独立的中心、缩放与选择。只有 enter() 可以改变战略镜头。 */
export class WorldAtlas {
    private readonly root = document.createElement('dialog');
    private readonly map: L.Map;
    private readonly influenceCanvas: HTMLCanvasElement;
    private readonly lightCanvas: HTMLCanvasElement;
    private readonly canvas: HTMLCanvasElement;
    private readonly search: HTMLInputElement;
    private readonly list: HTMLElement;
    private readonly resize: ResizeObserver;
    private readonly timeline?: WorldAtlasTimeline;
    private previewSlot?: number;
    private refreshFrame = 0;
    private cities: AtlasCity[] = [];
    private hits: Hit[] = [];
    private pins: { x: number; y: number; record: AtlasRecord }[] = [];
    private activeRecord: AtlasRecord | null = null;
    private selectedFactionId: string | null = null;
    private dragging = false;
    private target: Place | null = null;
    private frame = 0;
    private lastRead = -Infinity;
    private lastDate = '';
    private showCities = true;
    private showInfluence = true;
    private influence?: WorldAtlasInfluence;
    private revision = 0;
    private whole = false;
    private get isSmall() { return this.root.clientWidth < 640; }
    get isOpen() { return this.root.open; }

    constructor(
        private readonly main: L.Map,
        tileUrl: string,
        private readonly release: () => void,
        private readonly readCities: () => AtlasCity[],
        private readonly player: () => Point | null,
        private readonly clock?: AtlasClock,
    ) {
        this.root.className = 'mw-atlas';
        this.root.setAttribute('aria-label', '世界地图');
        this.root.innerHTML = `
          <header>
            <button type="button" class="wa-back" autofocus>‹ 返回战略</button>
            <h2>世界地图</h2><span class="wa-date"></span>
            <div class="wa-search">
              <input type="search" placeholder="查找当年据点" aria-label="查找当年据点" autocomplete="off" maxlength="30">
              <div class="wa-list" hidden></div>
            </div>
          </header>
          <div class="wa-field">
            <div class="wa-map" aria-label="世界地图浏览区域"></div>
            <canvas class="wa-influence" aria-hidden="true"></canvas>
            <canvas class="wa-light" aria-hidden="true"></canvas>
            <canvas class="wa-overlay" aria-hidden="true"></canvas>
            <nav aria-label="地图控制">
              <button class="wa-global">全球</button>
              <button class="wa-home">战略视野</button>
              <button class="wa-cities" aria-pressed="true">据点</button>
              <button class="wa-colors" aria-pressed="true">势力</button>
            </nav>
            <div class="wa-color-key">据点势力分布 · 非疆界</div>
            <div class="wa-zoom">
              <button aria-label="放大地图">+</button>
              <button aria-label="缩小地图">−</button>
            </div>
            <article class="wa-record" hidden>
              <button class="wa-dismiss" aria-label="收起战事资料">×</button>
              <div class="wa-period"></div>
              <strong></strong>
              <div class="wa-sides"><div class="wa-attack"></div><div class="wa-defend"></div></div>
              <div class="wa-link"></div>
              <a class="wa-sample" href="?demo=changping" target="_blank" rel="noopener" hidden>长平自动开战 · 战术演示 ↗</a>
              <details><summary>史料与登记依据</summary><div class="wa-source"></div></details>
            </article>
            <div class="wa-credit">Esri · World Physical Map</div>
          </div>
          <section class="wa-time" hidden></section>
          <footer>
            <div class="wa-place" aria-live="polite">
              <div><strong></strong><span class="wa-faction"></span></div>
              <small></small>
            </div>
            <div class="wa-legend"><b></b>玩家</div>
            <div class="wa-coverage" hidden></div>
            <button class="wa-enter">进入战略 <span>ZOOM 9</span></button>
          </footer>`;
        document.body.appendChild(this.root);
        const field = this.find('.wa-map');
        this.influenceCanvas = this.root.querySelector('canvas.wa-influence')!;
        this.lightCanvas = this.root.querySelector('canvas.wa-light')!;
        this.canvas = this.root.querySelector('canvas.wa-overlay')!;
        this.search = this.root.querySelector('input')!;
        this.list = this.find('.wa-list');
        if (clock) {
            this.timeline = new WorldAtlasTimeline(this.find('.wa-time'), clock, () => {
                // 拖动中只读取最后一次选中的年度，不调用跳年或修改现场状态。
                if (this.refreshFrame) return;
                this.refreshFrame = requestAnimationFrame(() => {
                    this.refreshFrame = 0;
                    if (this.isOpen) this.refresh();
                });
            });
        }
        this.map = L.map(field, {
            zoomControl: false, attributionControl: false, keyboard: false,
            zoomSnap: 0, zoomDelta: 0.5, maxZoom: 8, minZoom: 0,
            zoomAnimation: false, fadeAnimation: false, worldCopyJump: true,
            maxBounds: [[-85.0511, -100000], [85.0511, 100000]], maxBoundsViscosity: 1,
            trackResize: false,
        });
        const tiles = L.tileLayer(tileUrl, { minZoom: 0, maxZoom: 8, keepBuffer: 1 });
        tiles.on('tileerror', e => this.fallbackTile(e as L.TileErrorEvent));
        tiles.addTo(this.map);
        this.map.on('move resize', this.redraw);
        this.map.on('dragstart', () => { this.dragging = true; });
        this.map.on('dragend', () => { this.dragging = false; this.redraw(); });
        this.map.on('click', (e: L.LeafletMouseEvent) => {
            const pin = this.pickPin(e.containerPoint);
            if (pin) { this.selectedFactionId = null; this.timeline?.pickRecord(pin); return; }
            const picked = this.pick(e.containerPoint);
            if (picked) {
                this.selectedFactionId = null;
                this.select(picked);
                return;
            }
            if (this.showInfluence && this.influence) {
                const w = this.map.getSize().x;
                const world = this.map.options.crs!.scale(this.map.getZoom());
                const o = this.map.latLngToContainerPoint({ lat: 0, lng: 0 });
                o.x += Math.round((w / 2 - o.x) / world) * world;
                const fid = this.influence.pickFactionAt(e.containerPoint.x, e.containerPoint.y, o);
                if (fid) {
                    this.selectedFactionId = this.selectedFactionId === fid ? null : fid;
                    this.timeline?.clearRecord();
                    const wrapped = e.latlng.wrap();
                    this.target = { lat: wrapped.lat, lng: wrapped.lng };
                    this.updatePlace();
                    this.redraw();
                    return;
                }
            }
            this.selectedFactionId = null;
            this.select(e.latlng.wrap());
        });
        this.map.on('mousemove', (e: L.LeafletMouseEvent) => {
            field.style.cursor = this.pickPin(e.containerPoint) || this.pick(e.containerPoint) ? 'pointer' : '';
        });
        this.find('.wa-dismiss').onclick = () => this.timeline?.clearRecord();
        this.find('.wa-back').onclick = () => this.close();
        this.find('.wa-enter').onclick = () => this.enter();
        this.find('.wa-global').onclick = () => this.globalView();
        this.find('.wa-colors').onclick = e => {
            this.showInfluence = !this.showInfluence;
            (e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(this.showInfluence));
            this.find('.wa-color-key').hidden = !this.showInfluence;
            this.redraw();
        };
        this.find('.wa-home').onclick = () => this.locateMain();
        this.find('.wa-cities').onclick = e => {
            this.showCities = !this.showCities;
            (e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(this.showCities));
            this.redraw();
        };
        this.find('.wa-zoom button:first-child').onclick = () => this.map.zoomIn(0.5);
        this.find('.wa-zoom button:last-child').onclick = () => this.map.zoomOut(0.5);
        this.search.oninput = this.search.onfocus = () => this.results();
        this.root.addEventListener('pointerdown', e => {
            if (!(e.target as Element).closest('.wa-search')) this.list.hidden = true;
        });
        // 不把检索文字和方向键传给底下的 WASD 镜头。
        this.root.addEventListener('keydown', e => {
            e.stopPropagation();
            if (e.key === 'Escape') {
                e.preventDefault();
                if (!this.list.hidden) this.list.hidden = true;
                else if (this.timeline?.preview) this.timeline.reset();
                else this.close();
            } else if (e.target === this.search && e.key === 'Enter' && !this.list.hidden) {
                e.preventDefault();
                this.list.querySelector('button')?.click();
            }
        });
        this.root.addEventListener('cancel', e => { e.preventDefault(); this.close(); });
        this.resize = new ResizeObserver(() => {
            if (this.isOpen) this.sizeMap();
        });
        this.resize.observe(field);
    }

    private find(selector: string) { return this.root.querySelector<HTMLElement>(selector)!; }

    open(eventId?: string): void {
        if (this.isOpen) return;
        this.root.showModal();
        const first = !this.target;
        this.sizeMap();
        if (first) this.locateMain();
        this.lastRead = -Infinity;
        this.refresh();
        const event = eventId && records.find(r => r.id === eventId);
        if (event && this.clock?.read().historical) this.timeline?.pickRecord(event);
    }

    close(): void {
        this.dragging = false;
        this.selectedFactionId = null;
        this.list.hidden = true;
        this.timeline?.reset();
        this.previewSlot = undefined;
        this.showRecord(null);
        this.map.stop();
        this.root.close();
    }

    destroy(): void {
        cancelAnimationFrame(this.frame);
        cancelAnimationFrame(this.refreshFrame);
        this.timeline?.destroy();
        this.resize.disconnect();
        this.map.remove();
        this.root.remove();
    }

    private sizeMap(): void {
        this.map.invalidateSize({ animate: false });
        // 宽度正好一周，避免全图档出现第二份大陆。
        const min = Math.min(8, Math.max(0, Math.log2(this.map.getSize().x / 256)));
        this.map.setMinZoom(min);
        if (this.whole) this.globalView();
        this.redraw();
    }

    private globalView(): void {
        this.map.setView([22, 0], this.map.getMinZoom(), { animate: false });
        this.whole = true;
    }

    private locateMain(): void {
        const p = this.main.getCenter().wrap();
        this.map.setView(p, Math.min(8, this.map.getMinZoom() + 2.7), { animate: false });
        this.whole = false;
        this.select(p);
    }

    private enter(): void {
        if (!this.target || this.timeline?.preview) return;
        const { lat, lng } = this.target;
        const near = lng + 360 * Math.round((this.main.getCenter().lng - lng) / 360);
        this.release();
        this.main.setView([lat, near], this.main.getZoom(), { animate: false });
        this.close();
    }

    private pick(p: L.Point): AtlasCity | undefined {
        let d = this.isSmall ? 18 : 11, hit: AtlasCity | undefined;
        for (const h of this.hits) {
            const r = Math.hypot(h.x - p.x, h.y - p.y);
            if (r < d) { d = r; hit = h.city; }
        }
        return hit;
    }

    private pickPin(p: L.Point): AtlasRecord | undefined {
        return this.pins.find(h => Math.hypot(h.x - p.x, h.y - p.y) < (this.isSmall ? 16 : 10))?.record;
    }

    private select(p: Place): void {
        this.timeline?.clearRecord();
        this.target = { lat: p.lat, lng: p.lng, id: p.id };
        this.updatePlace();
        this.redraw();
    }

    private showRecord(record: AtlasRecord | null): void {
        if (record === this.activeRecord) return;
        this.activeRecord = record;
        this.find('.wa-record').hidden = !record;
        if (!record) return;
        const { row, lat, lng } = record;
        const location = (id: string) => {
            const city = this.cities.find(c => c.id === id);
            if (city) return city.name;
            const field = BATTLEFIELDS.find(b => b.id === id);
            if (field) return field.name;
            const name = atlasLocationName(id, record.year);
            return name ? name + ' · 当年未上图' : '名称待核';
        };
        this.map.setView([lat, lng], Math.max(7, this.map.getZoom()), { animate: false });
        this.target = { lat, lng };
        this.find('.wa-period').textContent = recordTime(record) + ' · ' + row.类型;
        this.find('.wa-record strong').textContent = row.名称;
        const side = (selector: string, role: string, team: typeof row.攻方 | typeof row.守方) => {
            const part = this.find(selector);
            part.textContent = role + '　' + [worldWarFactionName(team?.势力id), team?.主将名].filter(Boolean).join(' · ');
            part.style.borderLeftColor = team?.势力id && this.clock ? atlasTint(this.clock.color(team.势力id)) : '#999999';
        };
        side('.wa-attack', '攻', row.攻方);
        side('.wa-defend', '守', row.守方);
        this.find('.wa-sample').hidden = record.id !== 'evt_0308';
        this.find('.wa-link').textContent = '关联据点　' + location(record.cityId) +
            '\n登记结果　' + row.胜方 + '方胜' +
            (row.战后易主 ? '\n登记易主　' + location(row.战后易主.据点) : ' · 未登记易主');
        this.root.querySelector<HTMLDetailsElement>('.wa-record details')!.open = false;
        this.find('.wa-source').textContent = row.出处 + '\n季节依据　' + row.依据?.季;
    }

    private updatePlace(): void {
        const p = this.target;
        if (!p) return;
        const city = p.id ? this.cities.find(c => c.id === p.id) : null;
        const preview = this.timeline?.preview;
        let content: [string, string, string];
        if (!city && !this.activeRecord && this.selectedFactionId) {
            const fCities = this.cities.filter(c => c.factionId === this.selectedFactionId);
            const fName = fCities[0]?.faction ?? this.selectedFactionId;
            const span = factionSpanSummary(this.selectedFactionId);
            const warCount = preview ? records.filter(r => r.year === preview.year &&
                (r.row.攻方?.势力id === this.selectedFactionId || r.row.守方?.势力id === this.selectedFactionId)).length : 0;
            const parts = [span, '在场据点 ' + fCities.length + ' 座', warCount ? '本年登记战事 ' + warCount + ' 场' : ''].filter(Boolean);
            content = [fName, parts.join(' · '), coords(p) + ' · 再次点击取消高亮'];
        } else {
            content = [this.activeRecord?.row.战场名 ?? city?.name ?? (preview && p.id ? '当年未显示该据点' : '选定位置'),
                city?.factionId && !isBlankRebelFaction(city.factionId) ? city.faction ?? '' :
                    preview && city ? '未标势力' : '', coords(p)];
        }
        ['.wa-place strong', '.wa-faction', '.wa-place small'].forEach((s, i) => {
            const el = this.find(s);
            if (el.textContent !== content[i]) el.textContent = content[i];
        });
    }

    private results(): void {
        const term = this.search.value.trim();
        this.list.hidden = !term;
        this.list.replaceChildren();
        if (!term) return;
        const rows = this.cities.filter(c => c.name.includes(term))
            .sort((a, b) => a.name.length - b.name.length).slice(0, 6);
        if (!rows.length) this.list.textContent = '无匹配据点';
        for (const city of rows) {
            const b = document.createElement('button');
            b.textContent = city.name + '　' + coords(city);
            b.onclick = () => {
                this.list.hidden = true;
                this.search.value = '';
                this.map.setView(city, Math.max(6, this.map.getZoom()), { animate: false });
                this.select(city);
            };
            this.list.appendChild(b);
        }
    }

    /** 复用小地图的定时器。视野框和玩家点跟随战略现场，但不改变总览中心。 */
    refresh(): void {
        this.timeline?.sync();
        const now = performance.now(), d = this.clock?.read();
        const preview = this.timeline?.preview;
        const placeholder = d && !d.historical ? '查找据点' : '查找当年据点';
        if (this.search.placeholder !== placeholder) {
            this.search.placeholder = placeholder;
            this.search.setAttribute('aria-label', placeholder);
        }
        const stamp = d ? (preview ? '现在 ' : '') + (d.year < 0 ? '公元前 ' : '公元 ') + Math.abs(d.year) + ' 年 · ' + '春夏秋冬'[d.season] : '';
        const dateChanged = stamp !== this.lastDate;
        if (dateChanged) {
            this.lastDate = stamp;
            this.find('.wa-date').textContent = stamp;
        }
        const previewSlot = preview ? slot(preview) : undefined;
        const switched = previewSlot !== this.previewSlot;
        if (switched || (!preview && (now - this.lastRead >= 1500 || dateChanged))) {
            this.previewSlot = previewSlot;
            this.root.classList.toggle('wa-preview', !!preview);
            const enter = this.root.querySelector<HTMLButtonElement>('.wa-enter')!;
            enter.disabled = !!preview;
            enter.hidden = !!preview;
            this.find('.wa-legend').hidden = !!preview;
            this.find('.wa-home').hidden = !!preview;
            this.lastRead = now;
            const prev = this.cities;
            const marks = preview && this.clock ? atlasYear(preview.year, this.clock.color, preview.season) : this.readCities();
            this.cities = marks.filter(c => Number.isFinite(c.lat) && Number.isFinite(c.lng))
                .sort((a, b) => rank(b) - rank(a));
            if (prev.length !== this.cities.length || prev.some((p, i) => {
                const q = this.cities[i];
                return p.id !== q.id || p.factionId !== q.factionId || p.color !== q.color || p.faction !== q.faction;
            })) this.revision++;
            const coverage = this.find('.wa-coverage');
            coverage.hidden = !preview;
            if (preview) {
                const known = this.cities.filter(c => c.factionId).length;
                coverage.textContent = '按年记录 · 已标势力 ' + known + ' / ' + this.cities.length + ' 个据点';
            }
            this.hits = [];
            if (this.selectedFactionId && !this.cities.some(c => c.factionId === this.selectedFactionId)) {
                this.selectedFactionId = null;
            }
            if (!this.list.hidden && (prev.length !== this.cities.length || prev.some((c,i) => c.name !== this.cities[i].name))) this.results();
        }
        const record = this.timeline?.record ?? null;
        this.showRecord(record);
        this.updatePlace();
        this.redraw();
    }

    private readonly redraw = (): void => {
        if (this.frame || !this.isOpen) return;
        this.frame = requestAnimationFrame(() => {
            this.frame = 0;
            if (this.isOpen) this.draw();
        });
    };

    private draw(): void {
        const map = this.map, { x: w, y: h } = map.getSize(), z = map.getZoom();
        if (!w || !h || !this.target) return;
        this.whole = Math.abs(z - map.getMinZoom()) < .001 && Math.abs(map.getCenter().lng) < 0.01;
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        const tw = Math.round(w * ratio), th = Math.round(h * ratio);
        const infCanvas = this.influenceCanvas;
        if (infCanvas.width !== tw || infCanvas.height !== th) {
            infCanvas.width = tw;
            infCanvas.height = th;
        }
        const infCtx = infCanvas.getContext('2d')!;
        infCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
        infCtx.clearRect(0, 0, w, h);

        const lightCanvas = this.lightCanvas;
        if (lightCanvas.width !== tw || lightCanvas.height !== th) {
            lightCanvas.width = tw;
            lightCanvas.height = th;
        }
        const lightCtx = lightCanvas.getContext('2d')!;
        lightCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
        lightCtx.clearRect(0, 0, w, h);

        const canvas = this.canvas;
        if (canvas.width !== tw || canvas.height !== th) {
            canvas.width = tw;
            canvas.height = th;
        }
        const c = canvas.getContext('2d')!;
        c.setTransform(ratio, 0, 0, ratio, 0, 0);
        c.clearRect(0, 0, w, h);
        const world = map.options.crs!.scale(z);
        const project = (p: Point) => {
            const v = map.latLngToContainerPoint(p);
            v.x += Math.round((w / 2 - v.x) / world) * world;
            return v;
        };
        if (this.showInfluence && !this.influence) this.influence = new WorldAtlasInfluence(this.landMask(), this.redraw);
        let focusFactions: Set<string> | null = null;
        if (this.activeRecord) {
            const ids = [this.activeRecord.row.攻方?.势力id, this.activeRecord.row.守方?.势力id]
                .filter((id): id is string => Boolean(id && !isBlankRebelFaction(id)));
            if (ids.length) focusFactions = new Set(ids);
        } else if (this.selectedFactionId) {
            focusFactions = new Set([this.selectedFactionId]);
        }
        const names: NamedArea[] = this.showInfluence
            ? this.influence!.draw(
                infCtx, lightCtx, c, this.cities, project, project({ lat: 0, lng: 0 }),
                world, w, h, this.revision, focusFactions, this.dragging,
            )
            : [];
        const t = project(this.target);
        const selected = this.cities.find(city => city.id === this.target?.id);
        const boxes: number[][] = [];
        const plateLabel = (s: string, x: number, y: number) => {
            c.font = 'bold 15px "Noto Serif SC", "Songti SC", "Microsoft YaHei", serif';
            const half = c.measureText(s).width / 2 + 8;
            if (x < half || x > w - half || y < 14 || y > h - 14 ||
                boxes.some(([l, u, r, b]) => x + half > l && x - half < r && y + 11 > u && y - 11 < b)) return;
            boxes.push([x - half, y - 11, x + half, y + 11]);
            c.fillStyle = '#241d14eb';
            c.beginPath(); c.roundRect(x - half, y - 11, half * 2, 22, 4); c.fill();
            c.lineWidth = 1; c.strokeStyle = '#dfb972'; c.stroke();
            c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillStyle = '#fae9be';
            c.fillText(s, x, y + 0.5);
        };
        const cityLabel = (s: string, x: number, y: number) => {
            c.font = '600 12.5px "Noto Serif SC", "Songti SC", "Microsoft YaHei", serif';
            const half = c.measureText(s).width / 2 + 4;
            if (x < half || x > w - half || y < 12 || y > h - 12 ||
                boxes.some(([l, u, r, b]) => x + half > l && x - half < r && y + 8 > u && y - 8 < b)) return;
            boxes.push([x - half, y - 8, x + half, y + 8]);
            c.save();
            c.textAlign = 'center'; c.textBaseline = 'middle';
            c.lineJoin = 'round';
            c.lineWidth = 3;
            c.strokeStyle = 'rgba(248, 242, 228, 0.88)';
            c.strokeText(s, x, y);
            c.fillStyle = '#241c13';
            c.fillText(s, x, y);
            c.restore();
        };
        const factionLabel = (area: NamedArea) => {
            const text = area.city.faction;
            if (!text) return;
            const size = area.areaPx >= 180000 ? 29 : area.areaPx >= 48000 ? 24 : area.areaPx >= 14000 ? 19 : 15;
            const spacing = text.length <= 1 ? 0 : area.areaPx >= 180000 ? 12 : area.areaPx >= 48000 ? 8 : area.areaPx >= 14000 ? 5 : 2.8;
            const strokeW = area.areaPx >= 180000 ? 5.2 : area.areaPx >= 48000 ? 4.6 : area.areaPx >= 14000 ? 3.8 : 3.2;
            c.font = `700 ${size}px "Noto Serif SC", "Songti SC", SimSun, serif`;
            const chars = Array.from(text);
            const widths = chars.map(ch => c.measureText(ch).width);
            const totalW = widths.reduce((a, b) => a + b, 0) + Math.max(0, chars.length - 1) * spacing;
            const halfW = totalW / 2 + 6;
            const halfH = size * 0.55;
            const lx = area.x;
            const ly = area.snapped ? area.y - 16 : area.y;
            if (lx < halfW || lx > w - halfW || ly < halfH + 6 || ly > h - halfH - 6) return;
            if (lx - halfW < 360 && ly - halfH < 74) return;
            if (lx - halfW < 70 && ly + halfH > h - 110) return;
            if (this.activeRecord && lx + halfW > w - 320 && ly - halfH < 300) return;
            if (boxes.some(([l, u, r, b]) => lx + halfW > l && lx - halfW < r && ly + halfH > u && ly - halfH < b)) return;
            boxes.push([lx - halfW, ly - halfH, lx + halfW, ly + halfH]);

            c.save();
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.lineJoin = 'round';
            c.lineWidth = strokeW;
            const isFocusedLabel = Boolean(area.city.factionId && focusFactions?.has(area.city.factionId));
            c.strokeStyle = isFocusedLabel ? 'rgba(255, 245, 214, 0.96)' : 'rgba(249, 243, 228, 0.92)';
            c.fillStyle = area.style.labelHex;
            c.shadowColor = 'rgba(26, 20, 12, 0.16)';
            c.shadowBlur = 3;
            c.shadowOffsetY = 1;
            let cursor = lx - totalW / 2;
            for (let i = 0; i < chars.length; i++) {
                const cx = cursor + widths[i] / 2;
                c.strokeText(chars[i], cx, ly);
                c.fillText(chars[i], cx, ly);
                cursor += widths[i] + spacing;
            }
            c.restore();
        };
        const dot = (x: number, y: number, r: number, color: string, edge: string, lineWidth = 1.4) => {
            c.beginPath(); c.arc(x, y, r, 0, 2 * Math.PI);
            c.fillStyle = color; c.fill(); c.strokeStyle = edge; c.lineWidth = lineWidth; c.stroke();
        };
        const cityDot = (x: number, y: number, rRank: number, fillHex: string, hasFaction: boolean) => {
            const rad = rRank === 3 ? (z < 4 ? 4.0 : 5.5)
                : rRank === 2 ? (z < 4 ? 3.2 : 4.2)
                    : rRank === 1 ? (z < 4 ? 2.4 : 3.1)
                        : (z < 4 ? 1.9 : 2.3);
            if (rRank === 3) {
                c.beginPath(); c.arc(x, y, rad + 1.1, 0, 2 * Math.PI);
                c.strokeStyle = '#241b12'; c.lineWidth = 1.1; c.stroke();
                dot(x, y, rad, fillHex, '#f7eed6', 1.6);
                c.beginPath(); c.arc(x, y, 1.6, 0, 2 * Math.PI);
                c.fillStyle = '#faf0d4'; c.fill();
            } else if (rRank === 2) {
                c.beginPath(); c.arc(x, y, rad + 0.9, 0, 2 * Math.PI);
                c.strokeStyle = '#241b12'; c.lineWidth = 1.0; c.stroke();
                dot(x, y, rad, fillHex, '#f5e8c8', 1.3);
            } else {
                const edge = this.showInfluence && hasFaction
                    ? (rRank === 1 ? 'rgba(246, 236, 212, 0.72)' : 'rgba(242, 232, 206, 0.62)')
                    : '#2a2118';
                dot(x, y, rad, fillHex, edge, rRank === 1 ? 1.1 : 0.9);
            }
        };
        if (selected) plateLabel(selected.name, t.x, t.y - 25);
        const preview = this.timeline?.preview;
        this.pins = [];
        if (preview) {
            const entries = this.activeRecord?.start === null ? [this.activeRecord] : recordsAt(preview);
            for (const record of entries) {
                const { x, y } = project(record);
                if (x < 0 || x >= w || y < 0 || y >= h) continue;
                this.pins.push({ x, y, record });
                plateLabel(record.row.战场名!, x, y - 26);
            }
        }
        const paintNames: (() => void)[] = [];
        for (const area of names) {
            if (!area.city.faction) continue;
            paintNames.push(() => factionLabel(area));
        }
        this.hits = [];
        const changedCities = preview ? changedCitiesInYear(preview.year) : null;
        const paintCities: (() => void)[] = [];
        if (this.showCities) {
            const occupied = new Set<number>();
            const cell = z < 4 ? 13 : z < 6 ? 9 : 1;
            for (const city of this.cities) {
                const { x, y } = project(city);
                if (x < 0 || y < 0 || x >= w || y >= h) continue;
                const k = Math.floor(y / cell) * 100000 + Math.floor(x / cell);
                if (occupied.has(k)) continue;
                occupied.add(k);
                const r = rank(city);
                const linked = this.activeRecord?.cityId === city.id;
                const isChanged = Boolean((changedCities && changedCities.has(city.id)) || this.activeRecord?.row.战后易主?.据点 === city.id);
                if (isChanged) {
                    const ringRad = r === 3 ? (z < 4 ? 4.0 : 5.5) : r === 2 ? (z < 4 ? 3.2 : 4.2) : r === 1 ? (z < 4 ? 2.4 : 3.1) : (z < 4 ? 1.9 : 2.3);
                    c.beginPath(); c.arc(x, y, ringRad + 4.4, 0, 2 * Math.PI);
                    c.strokeStyle = 'rgba(210, 82, 48, 0.36)'; c.lineWidth = 2.6; c.stroke();
                    c.beginPath(); c.arc(x, y, ringRad + 3.8, 0, 2 * Math.PI);
                    c.strokeStyle = 'rgba(238, 174, 78, 0.90)'; c.lineWidth = 1.6; c.stroke();
                }
                if (linked) dot(x, y, 10, '#ffdf7633', '#fff0a9');
                const hasFaction = Boolean(city.factionId && city.factionId !== 'panshu');
                const fillHex = hasFaction
                    ? (this.showInfluence
                        ? this.influence!.getStyle(city.factionId, city.color).dotHex
                        : computeBaseAtlasStyle(city.color).dotHex)
                    : '#8c8272';
                cityDot(x, y, r, fillHex, hasFaction);
                this.hits.push({ x, y, city });
                if (city.id !== selected?.id && z >= 4 && (z >= 7 || r >= Math.ceil(7 - z))) {
                    if (linked) {
                        // 战场就在据点城下时只留战场名一块牌子，不叠两个名字
                        const bp = project(this.activeRecord!);
                        if (Math.hypot(bp.x - x, bp.y - y) >= 12) plateLabel(city.name, x, y + 19);
                    }
                    else paintCities.push(() => cityLabel(city.name, x, y - 15));
                }
            }
        }
        for (const paint of paintNames) paint();
        for (const paint of paintCities) paint();
        const player = this.timeline?.preview ? null : this.player();
        if (player) {
            const p = project(player);
            dot(p.x, p.y, 5, '#77f1e1', '#123839');
        }
        dot(t.x, t.y, 9, '#fff1c311', '#441b0f');
        dot(t.x, t.y, 7, '#fff1c322', '#ffe5a3');
        dot(t.x, t.y, 3, '#b74220', '#fff1bc');
        for (const { x, y, record } of this.pins) {
            c.save();
            c.shadowColor = 'rgba(18, 13, 8, 0.55)';
            c.shadowBlur = 5;
            c.beginPath(); c.moveTo(x, y - 10); c.lineTo(x + 8, y);
            c.lineTo(x, y + 10); c.lineTo(x - 8, y); c.closePath();
            c.fillStyle = record.start === null ? '#544637' : '#9c2f1e';
            c.fill(); c.lineWidth = 2; c.strokeStyle = '#f2d28b'; c.stroke();
            c.restore();
            if (record.start === null) {
                c.fillStyle = '#f2d28b'; c.font = 'bold 12px sans-serif';
                c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', x, y);
            } else {
                c.beginPath(); c.arc(x, y, 1.8, 0, 2 * Math.PI);
                c.fillStyle = '#fae3a2'; c.fill();
            }
        }
    }

    // 与现有小地图使用同一底图。单块瓦片在断网时按本地 Natural Earth 海陆掩膜补绘。
    private mask?: Promise<ImageBitmap>;
    private landMask(): Promise<ImageBitmap> {
        return this.mask ??= fetch('/world/land-mask-ne10m.png')
            .then(r => r.blob()).then(blob => createImageBitmap(blob, { resizeWidth: 4096, resizeHeight: 2048 }));
    }
    private async fallbackTile(e: L.TileErrorEvent): Promise<void> {
        const tile = e.tile;
        if (!(tile instanceof HTMLImageElement) || tile.src.startsWith('data:')) return;
        try {
            const mask = await this.landMask();
            if (!tile.isConnected) return;
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 256;
            const ctx = canvas.getContext('2d')!;
            const { x,y,z } = e.coords, count = 2 ** z;
            const left = ((x % count) + count) % count * mask.width / count;
            for (let row = 0; row < 256; row++) {
                const lat = this.map.unproject([0, y * 256 + row + .5], z).lat;
                ctx.drawImage(mask, left, (90 - lat) / 180 * mask.height, mask.width / count, 1, 0, row, 256, 1);
            }
            const data = ctx.getImageData(0, 0, 256, 256);
            for (let i = 0; i < data.data.length; i += 4) {
                const land = data.data[i] >= 128;
                data.data[i] = land ? 209 : 100;
                data.data[i+1] = land ? 197 : 147;
                data.data[i+2] = land ? 154 : 161;
            }
            ctx.putImageData(data, 0, 0);
            tile.src = canvas.toDataURL();
        } catch { /* 无底图时仍保留据点和定位功能 */ }
    }
}
