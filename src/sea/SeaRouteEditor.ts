/**
 * SeaRouteEditor — 海路编辑器（独立于道路编辑器）
 *
 * 与 VectorRoadEditor 完全分离，专门编辑海上航线：
 *  - 路网底图：public/data/sea_routes.geojson（Natural Earth Ferry Route + 手工历史航线）
 *  - 点击两个港口城市 → 在海上航线上 Dijkstra 寻路 → 生成海路 → 保存到 VectorSeaRouteData.ts
 *  - 跨洋无既有航线时回退为「大圆航线（great-circle）」，供用户手动微调
 *
 * 不修改、不引用道路编辑器（VectorRoadEditor）的任何内部状态。
 */
import L from 'leaflet';
import { CityManager } from '../world/CityManager';
import { CITIES_V2 as CITIES } from '../data/cities_v2';
import { SEA_ROUTE_DATA, SeaRouteFeature } from '../data/VectorSeaRouteData';
import { VECTOR_ROAD_DATA } from '../data/VectorRoadData';
import { IEditor } from '../editors/UnifiedEditorManager';
import { unwrapLongitudePath } from '../utils/GeoLongitude';

interface SeaNode { id: number; lat: number; lng: number; }
/** weight = 选路代价（含远洋惩罚）；dist = 真实公里数（显示用，绝不带惩罚） */
interface SeaEdge { from: number; to: number; weight: number; dist: number; source: string; passage?: string | null; coords: [number, number][]; }

interface SeaRouteCandidate {
    label: string;
    coordinates: [number, number][];
    totalDistance: number;
    edgeKeys?: Set<string>;
}

/**
 * 🔴 [2026-08-25 主人「你来定」] 远洋航段的选路惩罚系数。
 *
 * 为什么要有：古代航海（罗盘之前）以**沿岸航行**为主 —— 白天看着陆地走、夜里靠岸抛锚，
 * 横渡只在地中海、爱琴海这种视野可及的短程发生。纯按距离算 Dijkstra 会让每条海路都挑
 * 远洋直线，不符合「符合历史」这条标准。给 marnet（远洋主干）的边乘一个 >1 的系数，
 * 沿岸(coastal)/接驳(stitch)不乘，距离接近时沿岸就会胜出。
 *
 * 为什么是 1.5（实测标定，不是拍脑袋。跑五条有史实参照的航线扫系数）：
 *   系数    广州→马六甲            亚历山大→印度        雅典→迦太基
 *   ×1.0   2990km 岸 0%          21407km 岸 0%       1299km 岸 0%
 *   ×1.5   3199km 岸44%          25840km 岸88%       1299km 岸 0%   ← 取这档
 *   ×2.0   4062km 岸79%          26527km 岸91%       1613km 岸39%
 * 依据三条：
 *   · 广州→马六甲 3199km —— 海上丝路沿中南半岛（经占城、真腊）走，史实航程约 3500km，对上了
 *   · 亚历山大→印度 25840km —— 与葡萄牙绕好望角航线量级相符；×2.0 的 26527km 偏长
 *   · 雅典→迦太基保持 1299km 直航 —— 这条史实上就是跳西西里岛链的相对直接航线，
 *     不该强行掰弯；×2.0 把它拉到 1613km 就绕过分了
 * ⚠️ 惩罚**只进 weight**，`totalDistance` 累加的是 dist（真实公里），
 *    否则面板上显示的航程会是个带系数的假数。
 */
const OPEN_SEA_PENALTY = 1.5;
/** 港口海路条数分级区间（大城 6–9、中城 3–6、小城与险要 2–6、城寨 2–4） */
const PORT_SEA_ROUTE_LIMITS: Record<string, { min: number; max: number; label: string }> = {
    big_city: { min: 6, max: 9, label: '大城' },
    medium_city: { min: 3, max: 6, label: '中城' },
    small_city: { min: 2, max: 6, label: '小城' },
    pass: { min: 2, max: 6, label: '险要' },
    stockade: { min: 2, max: 4, label: '城寨' },
};
const DEFAULT_PORT_SEA_ROUTE_LIMIT = { min: 2, max: 6, label: '据点' };

/**
 * 🔴 [2026-10-13 主人问「为什么道路编辑器中有的海路会横穿陆地」，授权全权修复]
 * 穿陆的来源（实测）：① 航线网 marnet/stitch 的长直边切过岛屿半岛；② 城→航线节点那段接驳直线
 * 从不查陆地（哈瓦那接到古巴南岸节点，横穿古巴 ~90km）。
 * 判据：public/world/land-mask-ne10m.png（Natural Earth 1:10m 陆地+湖泊，0.03°/格；tools/build-land-mask.py）。
 *       world-base.png（≈18.5km/格）会把濑户内海、马尔马拉海、里海当成陆地，不能用。
 * 🔴 算法与 tools/sea_route_core.py **完全同一套**（批量重生成海路用它），改一边必须改另一边：
 *   · 边代价 = 公里 ×（marnet 1.5）+ 穿陆公里 × LAND_KM_COST（只加代价不删边：窄海峡在掩膜上可能是陆）
 *   · 港口接驳（离城最近 PORT_POOL 个节点；接驳线水上部分 ≤ max(LINK_SEA_MAX_KM, 最近接驳点的 1.5 倍)）：
 *       港口城（出城连续陆地 ≤PORT_LAND_ALLOWANCE_KM、见水后不再上陆）→ 只许水路接驳；
 *       内陆城/河港 → 陆路段每公里按 INLAND_LAND_FACTOR 计，取总行程最合理的出海口
 *   · 起点接驳节点全作源点、终点接驳代价作终端代价，一次 Dijkstra 取总代价最小
 *   · 视线拉直：航线网段两点直线全在水上且 ≤SHORTCUT_MAX_KM 就去掉中间的点（沿岸网绕圈/折返处）
 */
export const LAND_MASK_PATH = 'world/land-mask-ne10m.png';
const LAND_KM_COST = 50;
const PORT_LAND_ALLOWANCE_KM = 25;
const INLAND_LAND_FACTOR = 10;
const PORT_POOL = 60;
const PORT_MAX_KM = 600;
const LINK_SEA_MAX_KM = 80;
const SAMPLE_KM = 1.0;
const SHORTCUT_MAX_KM = 150;

/** 海陆掩膜：1 位/格，1 = 陆地 */
let landMask: { w: number; h: number; res: number; bits: Uint8Array } | null = null;

/** 道路编辑器也用它判「陆路有没有跨海」 */
export async function loadLandMask(url: string): Promise<boolean> {
    if (landMask) return true;
    try {
        const res = await fetch(url);
        if (!res.ok) return false;
        const bmp = await createImageBitmap(await res.blob());
        const W = bmp.width, H = bmp.height;
        const bits = new Uint8Array(Math.ceil(W * H / 8));
        // 12000×6000 整张 getImageData 要 288MB，分条读
        const STRIP = 500;
        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = STRIP;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return false;
        for (let y0 = 0; y0 < H; y0 += STRIP) {
            const h = Math.min(STRIP, H - y0);
            ctx.clearRect(0, 0, W, STRIP);
            ctx.drawImage(bmp, 0, y0, W, h, 0, 0, W, h);
            const data = ctx.getImageData(0, 0, W, h).data;
            for (let k = 0, n = W * h; k < n; k++) {
                if (data[k * 4] > 127) {
                    const idx = y0 * W + k;
                    bits[idx >> 3] |= 1 << (idx & 7);
                }
            }
        }
        bmp.close();
        landMask = { w: W, h: H, res: 180 / H, bits };
        return true;
    } catch (e) {
        console.warn('[SeaRouteEditor] 海陆掩膜加载失败', e);
        return false;
    }
}

/** 跨 180° 经线时把 b 的经度换到 a 的同一侧，线性插值才不会绕地球一圈 */
function nearLng(bLng: number, aLng: number): number {
    if (bLng - aLng > 180) return bLng - 360;
    if (bLng - aLng < -180) return bLng + 360;
    return bLng;
}

export function isLand(lat: number, lng: number): boolean {
    if (!landMask) return false;
    const { w, h, res, bits } = landMask;
    const y = Math.min(h - 1, Math.max(0, Math.floor((90 - lat) / res)));
    const x = ((Math.floor((lng + 180) / res) % w) + w) % w;
    const idx = y * w + x;
    return (bits[idx >> 3] & (1 << (idx & 7))) !== 0;
}

// 海路参考层（海上航线网）颜色：白色虚线（海洋是蓝色，白线才跳得出）
// 已保存海路颜色：琥珀橙实线（暖色，蓝海与纸色陆地都高对比）
const ROUTE_COLOR = '#ff9800';

export class SeaRouteEditor implements IEditor {
    public name = '海路编辑器';
    public icon = '🚢';

    private map: L.Map;
    private cityManager: CityManager;
    private visible = false;

    // === 海上航线图 ===
    private seaNodes: SeaNode[] = [];
    private seaAdj: Map<number, SeaEdge[]> = new Map();
    private graphBuilt = false;
    private cachedGeoJSON: any = null;

    // === 参考层 ===
    private referenceLayer: L.GeoJSON | null = null;

    // === 城市选择状态 ===
    private startCityId: string | null = null;
    private endCityId: string | null = null;
    private startMarker: L.CircleMarker | null = null;
    private endMarker: L.CircleMarker | null = null;

    // === 已保存海路渲染 ===
    private routePolylines: Map<string, L.Polyline> = new Map();
    private selectedRouteId: string | null = null;

    // === 候选航线缓存与切换支持（与陆路编辑器一致） ===
    private pathCandidates: SeaRouteCandidate[] = [];
    private currentCandidateIdx = 0;
    private switchRouteBtn: HTMLButtonElement | null = null;

    // === UI ===
    private panel: HTMLElement | null = null;
    private statusLabel: HTMLElement | null = null;
    private routeSelect: HTMLSelectElement | null = null;
    private routeFilter: HTMLInputElement | null = null;
    private routeSort: HTMLSelectElement | null = null;
    private routeSortMode: 'len_desc' | 'len_asc' | 'new' | 'old' | 'name' = 'len_desc';

    private cityClickHandler: ((city: any, e?: any) => void) | null = null;

    /**
     * 嵌入宿主：设了就把面板挂进这个容器（非 fixed），没设就照旧自己浮在屏幕底部。
     * 🔴 [2026-08-25 主人定「把海图编辑器合并到道路编辑器中」] 合并后由 VectorRoadEditor
     *    托管，面板作为它的一行；这里保留独立浮窗兜底，便于单独调试海路。
     */
    private hostProvider: (() => HTMLElement | null) | null = null;

    constructor(map: L.Map, cityManager: CityManager) {
        this.map = map;
        this.cityManager = cityManager;
    }

    /** 由宿主（道路编辑器）调用：面板改挂到它的容器里 */
    public setHost(provider: (() => HTMLElement | null) | null): void {
        this.hostProvider = provider;
    }

    // ===== IEditor 接口 =====

    public show(): void {
        this.visible = true;
        this.createPanel();
        this.renderAllRoutes();
        this.loadSeaGraph().then(() => {
            this.enableCitySelection();
            console.log(`🚢 [SeaRouteEditor] Ready! ${this.seaNodes.length} sea graph nodes`);
        });
    }

    public hide(): void {
        this.visible = false;
        this.clearRouteLayers();
        this.removeReferenceLayer();
        this.clearCitySelection();
        this.disableCitySelection();
        if (this.panel) {
            this.panel.remove();
            this.panel = null;
            this.statusLabel = null;
            this.routeSelect = null;
            this.routeFilter = null;
            this.routeSort = null;
            this.switchRouteBtn = null;
        }
    }

    public isVisible(): boolean {
        return this.visible;
    }

    // ===== UI 面板 =====

    private createPanel(): void {
        if (this.panel) return;

        const host = this.hostProvider?.() ?? null;

        this.panel = document.createElement('div');
        this.panel.id = 'sea-route-editor-panel';
        // 嵌入宿主时：不脱离文档流，铺满宿主宽度（样式与道路面板的行保持一致）
        this.panel.style.cssText = host ? `
            background: rgba(10, 25, 45, 0.96);
            color: #d0e4f7;
            padding: 14px 20px;
            border-radius: 14px;
            display: flex;
            gap: 10px;
            align-items: center;
            font-family: 'Microsoft YaHei', sans-serif;
            font-size: 14px;
            border: 2px solid rgba(41,182,246,0.5);
            box-sizing: border-box;
            flex-wrap: nowrap;
            overflow-x: auto;
        ` : `
            position: fixed;
            bottom: 90px;
            left: 50%;
            transform: translateX(-50%);
            background: rgba(10, 25, 45, 0.96);
            color: #d0e4f7;
            padding: 14px 20px;
            border-radius: 14px;
            display: flex;
            gap: 10px;
            align-items: center;
            z-index: 10001;
            font-family: 'Microsoft YaHei', sans-serif;
            font-size: 14px;
            box-shadow: 0 8px 32px rgba(0,0,0,0.7);
            border: 2px solid rgba(41,182,246,0.5);
            max-width: 98vw;
            box-sizing: border-box;
            flex-wrap: wrap;
        `;

        this.statusLabel = document.createElement('span');
        // 🔴 [2026-09-01 修「保存 UI 总是来回移动」] 状态文字**必须定宽**。
        //    原来是 min-width:220px，而文案从「🚢 请点击第一个港口城市（起点）」变到
        //    「✅ 罗马城-卡利亚里 (527km, 40点) | 记得点 💾 保存」再到「✅ 已保存到
        //    VectorSeaRouteData.ts (123456 字节)」，长度差一倍多 —— 面板整体宽度跟着变，
        //    而面板是 left:50% + translateX(-50%) 居中的，于是整排按钮左右横跳。
        //    定宽 + 单行省略号后，无论文案多长面板尺寸都不动；全文挂 title 上，鼠标悬停可看。
        this.statusLabel.style.cssText =
            'color:#4fc3f7;font-weight:bold;flex:0 0 320px;width:320px;'
            + 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
        this.statusLabel.textContent = '🚢 请点击第一个港口城市（起点）';

        this.routeFilter = document.createElement('input');
        this.routeFilter.type = 'text';
        this.routeFilter.placeholder = '🔍 搜索海路...';
        this.routeFilter.style.cssText = `background:#0f2a40;color:#d0e4f7;border:1px solid #2b5a7a;border-radius:6px;padding:8px 12px;font-size:13px;flex:0 0 130px;width:130px;outline:none;`;
        this.routeFilter.addEventListener('input', () => this.updateRouteSelect());

        this.routeSort = document.createElement('select');
        this.routeSort.style.cssText = `background:#0f2a40;color:#80deea;border:1px solid #2b5a7a;border-radius:6px;padding:8px 10px;font-size:13px;flex-shrink:0;font-weight:bold;`;
        this.routeSort.title = '已有海路排行/排序方式（长度排行、新建在前、最旧在前、按名称）';
        for (const [value, label] of [
            ['len_desc', '📏 长度排行(长→短)'],
            ['len_asc', '📐 长度排行(短→长)'],
            ['new', '🆕 新建在前'],
            ['old', '🕰️ 最旧在前'],
            ['name', '🔤 按名称'],
        ] as const) {
            const opt = document.createElement('option');
            opt.value = value;
            opt.textContent = label;
            this.routeSort.appendChild(opt);
        }
        this.routeSort.value = this.routeSortMode;
        this.routeSort.addEventListener('change', () => {
            const sel = this.routeSort!;
            this.routeSortMode = sel.value as 'len_desc' | 'len_asc' | 'new' | 'old' | 'name';
            this.updateRouteSelect();
            const shown = this.routeSelect ? this.routeSelect.options.length - 1 : 0;
            this.setStatus(`🔀 海路排行：${sel.options[sel.selectedIndex]?.textContent ?? ''}（共 ${shown} 条）`);
        });

        this.routeSelect = document.createElement('select');
        // 定宽同理：海路名长短不一（「卡塔赫纳-圣多明各」vs「阿卡-塞浦路斯」），
        // 用 min-width 会被选中项撑开，面板又跟着横跳。
        this.routeSelect.style.cssText = `background:#0f2a40;color:#4fc3f7;border:1px solid #2b5a7a;border-radius:6px;padding:8px 12px;font-size:13px;flex:0 0 220px;width:220px;font-weight:bold;`;
        this.updateRouteSelect();
        this.routeSelect.addEventListener('change', () => this.selectRoute(this.routeSelect!.value, true));

        const prevRouteBtn = this.createButton('◀', '#5e35b1', () => this.selectAdjacentRoute(-1));
        prevRouteBtn.title = '在当前排行列表中选上一条海路';
        prevRouteBtn.style.padding = '8px 10px';
        const nextRouteBtn = this.createButton('▶', '#5e35b1', () => this.selectAdjacentRoute(1));
        nextRouteBtn.title = '在当前排行列表中选下一条海路';
        nextRouteBtn.style.padding = '8px 10px';

        this.switchRouteBtn = this.createButton('🔀 切换线路', '#009688', () => this.cycleCandidates());
        // 🔴 [2026-11-17 主人「按钮不要总是移动」] 用 visibility 占位 + 定宽，出现/消失、文字(1/3)变长都不挤动后面的按钮
        this.switchRouteBtn.style.visibility = 'hidden';
        this.switchRouteBtn.style.width = '210px';
        this.switchRouteBtn.style.flexShrink = '0';
        this.switchRouteBtn.title = '在多条候选海路之间切换（沿岸/海峡主航线、备选绕行航道、远洋直航、大圆弧线）';

        const refToggle = document.createElement('label');
        refToggle.style.cssText = 'display:flex;align-items:center;gap:4px;cursor:pointer;font-size:13px;';
        const refCheck = document.createElement('input');
        refCheck.type = 'checkbox';
        refCheck.checked = true;
        refCheck.addEventListener('change', () => {
            if (refCheck.checked) this.showReferenceLayer();
            else this.removeReferenceLayer();
        });
        refToggle.appendChild(refCheck);
        refToggle.appendChild(document.createTextNode('🌊 航线网'));

        this.panel.appendChild(this.statusLabel);
        this.panel.appendChild(this.routeFilter);
        this.panel.appendChild(this.routeSort);
        this.panel.appendChild(this.routeSelect);
        this.panel.appendChild(prevRouteBtn);
        this.panel.appendChild(nextRouteBtn);
        this.panel.appendChild(this.switchRouteBtn);
        this.panel.appendChild(refToggle);
        this.panel.appendChild(this.createButton('🔄 重选', '#ff5722', () => {
            this.selectRoute('');
            this.clearCitySelection();
            this.setStatus('🚢 请点击第一个港口城市（起点）');
        }));
        this.panel.appendChild(this.createButton('📋 导出', '#2196f3', () => this.exportToClipboard()));
        this.panel.appendChild(this.createButton('💾 保存', '#4caf50', () => this.saveToFile()));
        this.panel.appendChild(this.createButton('🗑️ 删除', '#f44336', () => this.deleteSelectedRoute()));
        this.panel.appendChild(this.createButton('⚡ 一键连接海路', '#7c4dff', () => this.autoConnectAllSeaRoutes()));
        this.panel.appendChild(this.createButton('🔍 海路审查', '#00bcd4', () => this.showAuditModal()));

        (host ?? document.body).appendChild(this.panel);
    }

    private createButton(text: string, bg: string, onClick: () => void): HTMLButtonElement {
        const btn = document.createElement('button');
        btn.textContent = text;
        btn.style.cssText = `background:${bg};color:white;border:none;border-radius:8px;padding:8px 16px;cursor:pointer;font-weight:bold;font-size:13px;`;
        btn.addEventListener('click', onClick);
        return btn;
    }

    private setStatus(text: string): void {
        if (!this.statusLabel) return;
        this.statusLabel.textContent = text;
        this.statusLabel.title = text;   // 定宽截断后靠 title 看全文
    }

    private updateRouteSelect(): void {
        if (!this.routeSelect) return;
        const filterText = (this.routeFilter?.value || '').toLowerCase().trim();
        const prevVal = this.routeSelect.value || this.selectedRouteId || '';
        this.routeSelect.innerHTML = '<option value="">-- 已有海路 --</option>';

        const stampOf = (id: string): number => {
            const m = /_(\d{10,})$/.exec(id || '');
            return m ? Number(m[1]) : 0;
        };
        const mode = this.routeSortMode;
        const indexed = SEA_ROUTE_DATA.features.map((f, i) => ({
            f,
            i,
            km: f?.geometry?.coordinates ? Math.round(this.calculatePathLength(f.geometry.coordinates)) : 0,
        }));
        indexed.sort((a, b) => {
            const idA = a.f?.properties?.id ?? '';
            const idB = b.f?.properties?.id ?? '';
            switch (mode) {
                case 'len_desc':
                    return b.km - a.km || (b.f?.geometry?.coordinates?.length || 0) - (a.f?.geometry?.coordinates?.length || 0);
                case 'len_asc':
                    return a.km - b.km || (a.f?.geometry?.coordinates?.length || 0) - (b.f?.geometry?.coordinates?.length || 0);
                case 'new': {
                    const sA = stampOf(idA), sB = stampOf(idB);
                    if (sA !== sB) return (sB || 0) - (sA || 0);
                    return b.i - a.i;
                }
                case 'old': {
                    const sA = stampOf(idA) || a.i, sB = stampOf(idB) || b.i;
                    return sA - sB;
                }
                case 'name':
                    return String(a.f?.properties?.name ?? '').localeCompare(String(b.f?.properties?.name ?? ''), 'zh-Hans');
                default:
                    return b.km - a.km;
            }
        });

        for (const { f, km } of indexed) {
            if (!f || !f.properties || !f.geometry) continue;
            const name = (f.properties.name || '未命名').toLowerCase();
            const id = (f.properties.id || '').toLowerCase();
            if (filterText && !name.includes(filterText) && !id.includes(filterText)) continue;
            const opt = document.createElement('option');
            opt.value = f.properties.id;
            let when = '';
            if (mode === 'new' || mode === 'old') {
                const ms = stampOf(f.properties.id || '');
                if (ms) {
                    const d = new Date(ms);
                    const p = (x: number) => String(x).padStart(2, '0');
                    when = ` · ${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
                }
            }
            opt.textContent = `${f.properties.name || '未命名'} (${km}km · ${f.geometry.coordinates.length}点${when})`;
            this.routeSelect.appendChild(opt);
        }
        if (prevVal && Array.from(this.routeSelect.options).some(o => o.value === prevVal)) {
            this.routeSelect.value = prevVal;
        }
    }

    /** 在当前排序/过滤后的海路下拉列表中循环切换上/下一条 */
    private selectAdjacentRoute(delta: number): void {
        if (!this.routeSelect) return;
        const opts = Array.from(this.routeSelect.options).filter(o => o.value);
        if (opts.length === 0) {
            this.setStatus('⚠️ 当前列表中没有海路');
            return;
        }
        const curIdx = opts.findIndex(o => o.value === (this.selectedRouteId || this.routeSelect!.value));
        const nextIdx = curIdx < 0 ? (delta >= 0 ? 0 : opts.length - 1) : (curIdx + delta + opts.length) % opts.length;
        const targetId = opts[nextIdx].value;
        this.routeSelect.value = targetId;
        this.selectRoute(targetId, true);
    }

    // ===== 城市选择 =====

    private enableCitySelection(): void {
        this.cityClickHandler = (city: any, _e?: any) => {
            if (!this.visible) return;
            const cityId = city.id || city.name;
            const cityData = CITIES.find(c => c.id === cityId);
            if (!cityData) return;
            if (!cityData.isPort) {
                this.setStatus(`⚠️ ${cityData.name} 不是历史港口（未标 isPort），不可连接海路`);
                return;
            }

            if (!this.startCityId) {
                this.startCityId = cityId;
                this.startMarker = L.circleMarker([cityData.lat, cityData.lng], {
                    radius: 10, color: '#00e676', fillColor: '#00e676', fillOpacity: 0.8, weight: 3
                }).addTo(this.map);
                this.startMarker.bindTooltip(`起港: ${cityData.name}`, { permanent: true, direction: 'top' });
                this.setStatus(`✅ 起港: ${cityData.name} | 请点击第二个港口城市（终点）`);
            } else if (!this.endCityId) {
                if (cityId === this.startCityId) return;
                this.endCityId = cityId;
                this.endMarker = L.circleMarker([cityData.lat, cityData.lng], {
                    radius: 10, color: '#ff1744', fillColor: '#ff1744', fillOpacity: 0.8, weight: 3
                }).addTo(this.map);
                this.endMarker.bindTooltip(`终港: ${cityData.name}`, { permanent: true, direction: 'top' });
                const startName = CITIES.find(c => c.id === this.startCityId)?.name || this.startCityId;
                this.setStatus(`⏳ 正在海上寻路: ${startName} → ${cityData.name}...`);
                setTimeout(() => this.generateSeaPath(), 100);
            }
        };
        this.cityManager.setOnCityClick(this.cityClickHandler);
    }

    private disableCitySelection(): void {
        this.cityManager.setOnCityClick(() => { });
    }

    private clearCitySelection(): void {
        this.startCityId = null;
        this.endCityId = null;
        if (this.startMarker) { this.map.removeLayer(this.startMarker); this.startMarker = null; }
        if (this.endMarker) { this.map.removeLayer(this.endMarker); this.endMarker = null; }
    }

    // ===== 海上航线图构建 =====

    private async loadSeaGraph(): Promise<void> {
        if (this.graphBuilt) {
            if (this.cachedGeoJSON) this.showReferenceLayerFromData(this.cachedGeoJSON);
            return;
        }
        this.setStatus('⏳ 加载海上航线网...');
        try {
            const basePath = import.meta.env.BASE_URL || '/';
            // ⚓ [2026-08-25] 换成 MARNET 烘出来的年代正确版（tools/build-sea-routes-marnet.py）。
            //    旧的 sea_routes.geojson 是 314 条现代渡轮 + 239 条商业航线，而且**图是碎的**：
            //    152 个连通分量、主网只占 34.8% —— 两个港口落在不同分量就直接找不到路。
            //    新数据是 C 方案的合并成品（tools/build-sea-routes-combined.py）：
            //      · marnet  远洋主干，100% 连通，已剔苏伊士/巴拿马/西北航道（游戏年代都不存在）
            //      · coastal 沿岸航路，离岸 36km 绕每块陆地一圈，古代贴岸航海的主力
            //      · stitch  571 条接驳边（沿岸点到最近主干点，≤120km），没有它两张图不通
            //    实测 328 座沿海城**全部**落在主网上；剩下的碎片是南北极和无城的太平洋孤岛。
            //    旧文件保留在 public/assets/ 未删，要对照随时能切回来。
            const res = await fetch(`${basePath}data/sea_routes_combined.geojson`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const geojson = await res.json();
            if (!(await loadLandMask(`${basePath}${LAND_MASK_PATH}`))) {
                console.warn('[SeaRouteEditor] 海陆掩膜加载失败，本次不做穿陆检查');
            }
            this.cachedGeoJSON = geojson;
            this.buildGraphFromGeoJSON(geojson);
            this.graphBuilt = true;
            this.showReferenceLayerFromData(geojson);
            this.setStatus('🚢 请点击第一个港口城市（起点）');
            console.log(`🚢 [SeaRouteEditor] Graph built: ${this.seaNodes.length} nodes`);
        } catch (err) {
            const reason = err instanceof Error ? err.message : String(err);
            console.error('[SeaRouteEditor] Failed to load sea routes:', err);
            this.setStatus(`❌ 加载航线网失败：${reason}`);
        }
    }

    private buildGraphFromGeoJSON(geojson: any): void {
        const SNAP = 0.05; // ~5km 容差
        const nodeMap = new Map<string, number>();
        // 航线网在 180° 经线断成 +180 / -180 两头：合成同一个点，太平洋才连得通
        const snapKey = (lat: number, lng: number): string =>
            `${Math.round(lat / SNAP)}_${(Math.round(lng / SNAP) + 3600) % 7200 - 3600}`;

        const getNode = (lat: number, lng: number): number => {
            const k = snapKey(lat, lng);
            const existing = nodeMap.get(k);
            if (existing !== undefined) return existing;
            const id = this.seaNodes.length;
            this.seaNodes.push({ id, lat, lng });
            this.seaAdj.set(id, []);
            nodeMap.set(k, id);
            return id;
        };

        const addEdge = (a: number, b: number, coords: [number, number][], source: string, passage?: string | null): void => {
            if (a === b) return;
            const d = this.calculatePathLength(coords);
            if (!isFinite(d) || d < 0.01) return;
            // 咽喉海峡（passage：麦哲伦/博斯普鲁斯/达达尼尔/曼德等）水道窄于 0.03° 掩膜网格，按真实水路计价，不加远洋与掩膜误伤惩罚
            const w = passage
                ? d
                : (source === 'marnet' ? d * OPEN_SEA_PENALTY : d)
                    + this.landKm(coords[0], coords[coords.length - 1]) * LAND_KM_COST;
            this.seaAdj.get(a)!.push({ from: a, to: b, weight: w, dist: d, source, passage, coords });
            this.seaAdj.get(b)!.push({ from: b, to: a, weight: w, dist: d, source, passage, coords: [...coords].reverse() as [number, number][] });
        };

        for (const f of geojson.features || []) {
            const g = f?.geometry;
            if (!g || !g.coordinates) continue;
            const source: string = f?.properties?.source ?? 'marnet';
            const passage: string | null = f?.properties?.passage ?? null;
            const lines = g.type === 'MultiLineString' ? g.coordinates : [g.coordinates];
            for (const line of lines) {
                if (!line || line.length < 2) continue;
                for (let i = 0; i < line.length - 1; i++) {
                    const [lng1, lat1] = line[i];
                    const [lng2, lat2] = line[i + 1];
                    addEdge(getNode(lat1, lng1), getNode(lat2, lng2), [line[i], line[i + 1]], source, passage);
                }
            }
        }
    }

    // ===== 参考层 =====

    private showReferenceLayerFromData(geojson: any): void {
        if (this.referenceLayer) return;
        this.referenceLayer = L.geoJSON(geojson, {
            pane: 'overlayPane',
            // 着色：普通航段淡白；**海峡（passage）高亮青色加粗** —— 直布罗陀/博斯普鲁斯/
            // 达达尼尔/曼德/霍尔木兹/马六甲/巽他/好望角/合恩角/白令这些咽喉是画海路时的关键节点，
            // 一眼能认出来才好判断走向。（旧数据的 laneType/ferry 分级已随数据源一起废弃。）
            style: (feature: any) => {
                const p = feature?.properties || {};
                // 海峡咽喉最显眼（画海路时的关键节点）
                if (p.passage) return { color: '#26c6da', weight: 4, opacity: 0.95 };
                // 沿岸航路：古代主力，给暖色实线，和远洋虚线一眼分得开
                if (p.source === 'coastal') return { color: '#ffb74d', weight: 1.8, opacity: 0.75 };
                // 接驳边：只是把沿岸接上主干，画淡一点别喧宾夺主
                if (p.source === 'stitch') return { color: '#9575cd', weight: 1, opacity: 0.35 };
                // 远洋主干
                return { color: '#ffffff', weight: 1.4, opacity: 0.45, dashArray: '5 5' };
            },
            onEachFeature: (feature: any, layer: L.Layer) => {
                const pass = feature?.properties?.passage;
                if (pass) layer.bindTooltip(`\u{1F30A} ${pass}`, { sticky: true });
            }
        });
        this.referenceLayer.addTo(this.map);
    }

    private showReferenceLayer(): void {
        if (this.referenceLayer || !this.cachedGeoJSON) return;
        this.showReferenceLayerFromData(this.cachedGeoJSON);
    }

    private removeReferenceLayer(): void {
        if (this.referenceLayer) {
            this.map.removeLayer(this.referenceLayer);
            this.referenceLayer = null;
        }
    }

    // ===== 寻路 =====

    /** a→b（[lng,lat]）直线压在陆地上的公里数，约每 SAMPLE_KM 采一点 */
    private landKm(a: [number, number], b: [number, number]): number {
        const d = this.haversine(a[1], a[0], b[1], b[0]);
        b = [nearLng(b[0], a[0]), b[1]];
        const n = Math.max(2, Math.ceil(d / SAMPLE_KM));
        let k = 0;
        for (let i = 1; i < n; i++) {
            const t = i / n;
            if (isLand(a[1] + (b[1] - a[1]) * t, a[0] + (b[0] - a[0]) * t)) k++;
        }
        return k * d / n;
    }

    /** 城→节点（[lng,lat]）接驳线：[出城那段连续陆地公里, 见水之后又压上陆地的公里] */
    private linkLandKm(city: [number, number], node: [number, number]): [number, number] {
        const d = this.haversine(city[1], city[0], node[1], node[0]);
        node = [nearLng(node[0], city[0]), node[1]];
        const n = Math.max(2, Math.ceil(d / SAMPLE_KM));
        let first = 0, later = 0, leftLand = false;
        for (let i = 1; i < n; i++) {
            const t = i / n;
            const onLand = isLand(city[1] + (node[1] - city[1]) * t, city[0] + (node[0] - city[0]) * t);
            if (!leftLand && onLand) first++;
            else if (onLand) later++;
            else leftLand = true;
        }
        return [first * d / n, later * d / n];
    }

    /** 港口接驳：节点 id → [接驳代价, 真实公里]（规则见文件头 LAND_MASK_PATH 那段说明） */
    private portLinks(lat: number, lng: number): Map<number, [number, number]> {
        const all = this.seaNodes.map(n => ({ id: n.id, dist: this.haversine(lat, lng, n.lat, n.lng) }))
            .sort((x, y) => x.dist - y.dist);
        let pool = all.slice(0, PORT_POOL).filter(c => c.dist <= PORT_MAX_KM);
        if (pool.length === 0) pool = all.slice(0, 1);
        const land = new Map<number, [number, number]>();
        const sea = new Map<number, number>();
        for (const c of pool) {
            const n = this.seaNodes[c.id];
            const lk = this.linkLandKm([lng, lat], [n.lng, n.lat]);
            land.set(c.id, lk);
            sea.set(c.id, c.dist - lk[0] - lk[1]);
        }
        const clean = pool.filter(c => land.get(c.id)![0] <= PORT_LAND_ALLOWANCE_KM && land.get(c.id)![1] < 3);
        let cands = clean.length > 0 ? clean : pool;
        // 航线网稀疏的海湾（如巴拿马湾）最近的节点也远：上限放宽到最近那个的 1.5 倍
        const cap = Math.max(LINK_SEA_MAX_KM, 1.5 * Math.min(...cands.map(c => sea.get(c.id)!)));
        cands = cands.filter(c => sea.get(c.id)! <= cap);
        const out = new Map<number, [number, number]>();
        for (const c of cands) {
            const [first, later] = land.get(c.id)!;
            // 港口城只许水路接驳；内陆城/河港陆路段按 INLAND_LAND_FACTOR 计
            const cost = clean.length > 0 ? c.dist : c.dist + (first + later) * (INLAND_LAND_FACTOR - 1);
            out.set(c.id, [cost, c.dist]);
        }
        return out;
    }

    private edgeKey(a: number, b: number): string {
        return a < b ? `${a}_${b}` : `${b}_${a}`;
    }

    /** 城→城海路（含两端城坐标）与真实公里；航线网上不连通返回 null */
    private route(
        lat1: number,
        lng1: number,
        lat2: number,
        lng2: number,
        opts?: { openSeaFactor?: number; penalizedEdges?: Set<string>; penaltyFactor?: number }
    ): { coordinates: [number, number][]; totalDistance: number; edgeKeys: Set<string> } | null {
        const starts = this.portLinks(lat1, lng1);
        const ends = this.portLinks(lat2, lng2);
        const dist = new Map<number, number>();
        const prev = new Map<number, number>();
        const visited = new Set<number>();
        const heap: { nodeId: number; dist: number }[] = [];
        const push = (item: { nodeId: number; dist: number }) => {
            heap.push(item);
            let i = heap.length - 1;
            while (i > 0) {
                const p = (i - 1) >> 1;
                if (heap[p].dist <= heap[i].dist) break;
                [heap[p], heap[i]] = [heap[i], heap[p]];
                i = p;
            }
        };
        const pop = (): { nodeId: number; dist: number } | undefined => {
            if (heap.length === 0) return undefined;
            const top = heap[0];
            const last = heap.pop()!;
            if (heap.length > 0) {
                heap[0] = last;
                let i = 0;
                while (true) {
                    let s = i;
                    const l = 2 * i + 1, r = 2 * i + 2;
                    if (l < heap.length && heap[l].dist < heap[s].dist) s = l;
                    if (r < heap.length && heap[r].dist < heap[s].dist) s = r;
                    if (s === i) break;
                    [heap[i], heap[s]] = [heap[s], heap[i]];
                    i = s;
                }
            }
            return top;
        };

        for (const [id, [w]] of starts) {
            dist.set(id, w);
            push({ nodeId: id, dist: w });
        }
        const openSeaFactor = opts?.openSeaFactor;
        const penalized = opts?.penalizedEdges;
        const penaltyMult = opts?.penaltyFactor ?? 3.5;

        let bestCost = Infinity;
        let bestEnd: number | null = null;
        while (heap.length > 0) {
            const cur = pop()!;
            if (visited.has(cur.nodeId)) continue;
            if (cur.dist >= bestCost) break;
            visited.add(cur.nodeId);
            const end = ends.get(cur.nodeId);
            if (end && cur.dist + end[0] < bestCost) {
                bestCost = cur.dist + end[0];
                bestEnd = cur.nodeId;
            }
            for (const e of this.seaAdj.get(cur.nodeId) || []) {
                let ew = e.weight;
                if (openSeaFactor !== undefined && e.source === 'marnet' && !e.passage) {
                    ew = Math.max(e.dist, e.weight - e.dist * (OPEN_SEA_PENALTY - openSeaFactor));
                }
                if (penalized && penalized.has(this.edgeKey(e.from, e.to))) {
                    ew *= penaltyMult;
                }
                const nd = cur.dist + ew;
                if (nd < (dist.get(e.to) ?? Infinity)) {
                    dist.set(e.to, nd);
                    prev.set(e.to, cur.nodeId);
                    push({ nodeId: e.to, dist: nd });
                }
            }
        }
        if (bestEnd === null) return null;

        const ids = [bestEnd];
        const edgeKeys = new Set<string>();
        let c = bestEnd;
        while (prev.has(c)) {
            const p = prev.get(c)!;
            edgeKeys.add(this.edgeKey(c, p));
            c = p;
            ids.push(c);
        }
        ids.reverse();
        const r5 = (v: number) => Math.round(v * 1e5) / 1e5;
        const pts: [number, number][] = [[r5(lng1), r5(lat1)]];
        for (const id of ids) pts.push([r5(this.seaNodes[id].lng), r5(this.seaNodes[id].lat)]);
        pts.push([r5(lng2), r5(lat2)]);
        const ded: [number, number][] = [pts[0]];
        for (const p of pts.slice(1)) {
            const q = ded[ded.length - 1];
            if (p[0] !== q[0] || p[1] !== q[1]) ded.push(p);
        }
        // 🔴 显示的航程必须是**真实公里**（选路代价带远洋/穿陆惩罚，不能拿来当航程）
        const coordinates = this.straighten(ded);
        return { coordinates, totalDistance: this.calculatePathLength(coordinates), edgeKeys };
    }

    /**
     * 消除港口接驳或航线网拼接产生的反折尖刺（与 tools/sea_route_core.py 同算法，不增加穿陆）：
     *  1) 折角 cos < -0.75 且直接连前后的穿陆采样点不增 → 剔除多余回折顶点；
     *  2) 剩余绕岬针尖角（cos < -0.80）若存在纯水双点倒角 → 替换为平顺双点弧。
     */
    private straighten(coords: [number, number][]): [number, number][] {
        const cs: [number, number][] = coords.map(p => [p[0], p[1]]);
        if (cs.length < 3 || !landMask) return cs;
        for (let k = 1; k < cs.length; k++) {
            if (Math.abs(cs[k][0] - cs[k - 1][0]) > 180) return cs;
        }
        const cosAt = (p0: [number, number], p1: [number, number], p2: [number, number]): number => {
            const cosLat = Math.max(0.2, Math.cos((p1[1] * Math.PI) / 180));
            const v1x = (nearLng(p1[0], p0[0]) - p0[0]) * cosLat;
            const v1y = p1[1] - p0[1];
            const v2x = (nearLng(p2[0], p1[0]) - p1[0]) * cosLat;
            const v2y = p2[1] - p1[1];
            const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
            if (l1 < 1e-4 || l2 < 1e-4) return -1;
            return (v1x * v2x + v1y * v2y) / (l1 * l2);
        };
        const segLandPts = (a: [number, number], b: [number, number]): number => {
            const dl = nearLng(b[0], a[0]) - a[0];
            const dlat = b[1] - a[1];
            const steps = Math.max(24, Math.ceil(Math.hypot(dl, dlat) / 0.012));
            let bad = 0;
            for (let k = 1; k < steps; k++) {
                const t = k / steps;
                if (isLand(a[1] + dlat * t, a[0] + dl * t)) bad++;
            }
            return bad;
        };
        const r5 = (v: number) => Math.round(v * 1e5) / 1e5;
        for (let guard = 0; guard < 30 && cs.length >= 3; guard++) {
            let did = false;
            for (let i = 1; i < cs.length - 1; i++) {
                if (cosAt(cs[i - 1], cs[i], cs[i + 1]) < -0.75) {
                    const oldBad = segLandPts(cs[i - 1], cs[i]) + segLandPts(cs[i], cs[i + 1]);
                    const newBad = segLandPts(cs[i - 1], cs[i + 1]);
                    if (newBad <= oldBad) {
                        cs.splice(i, 1);
                        did = true;
                        break;
                    }
                }
            }
            if (!did) break;
        }
        for (let i = 1; i < cs.length - 1; i++) {
            if (cosAt(cs[i - 1], cs[i], cs[i + 1]) < -0.80) {
                const p0 = cs[i - 1], p1 = cs[i], p2 = cs[i + 1];
                const oldBad = segLandPts(p0, p1) + segLandPts(p1, p2);
                for (const t of [0.22, 0.32, 0.14, 0.08]) {
                    const a: [number, number] = [r5(p1[0] + (nearLng(p0[0], p1[0]) - p1[0]) * t), r5(p1[1] + (p0[1] - p1[1]) * t)];
                    const b: [number, number] = [r5(p1[0] + (nearLng(p2[0], p1[0]) - p1[0]) * t), r5(p1[1] + (p2[1] - p1[1]) * t)];
                    if (isLand(a[1], a[0]) || isLand(b[1], b[0])) continue;
                    const nb = segLandPts(p0, a) + segLandPts(a, b) + segLandPts(b, p2);
                    if (nb <= oldBad && cosAt(p0, a, b) > -0.55 && cosAt(a, b, p2) > -0.55) {
                        cs.splice(i, 1, a, b);
                        i++;
                        break;
                    }
                }
            }
        }
        return cs;
    }

    /** 生成两港之间的多条候选海路（沿岸/海峡主航线、备选航道、远洋直航、大圆弧线），自动去重 */
    private buildRouteCandidates(lat1: number, lng1: number, lat2: number, lng2: number): SeaRouteCandidate[] {
        const out: SeaRouteCandidate[] = [];
        const isSameRoute = (a: [number, number][], b: [number, number][]): boolean => {
            if (a.length === b.length && a.every((p, i) => Math.abs(p[0] - b[i][0]) < 1e-4 && Math.abs(p[1] - b[i][1]) < 1e-4)) {
                return true;
            }
            const midA = a[Math.floor(a.length / 2)];
            const midB = b[Math.floor(b.length / 2)];
            const dMid = this.haversine(midA[1], midA[0], midB[1], midB[0]);
            const dLen = Math.abs(this.calculatePathLength(a) - this.calculatePathLength(b));
            return dLen < 12 && dMid < 18;
        };
        const pushUnique = (cand: SeaRouteCandidate | null) => {
            if (!cand || cand.coordinates.length < 2) return;
            if (out.some(x => isSameRoute(x.coordinates, cand.coordinates))) return;
            out.push(cand);
        };

        if (this.graphBuilt && this.seaNodes.length > 0) {
            // 1. 沿岸/海峡主航线（默认：贴岸与咽喉海峡优先）
            const primary = this.route(lat1, lng1, lat2, lng2);
            if (primary) {
                pushUnique({
                    label: '🌊 沿岸/海峡主航线',
                    coordinates: primary.coordinates,
                    totalDistance: primary.totalDistance,
                    edgeKeys: primary.edgeKeys,
                });
                // 2. 备选航道（惩罚首条中间 70% 的航段，自动找出绕合恩角/另一海峡的第二通道）
                if (primary.edgeKeys.size > 2) {
                    const allEdges = Array.from(primary.edgeKeys);
                    const trim = Math.max(1, Math.floor(allEdges.length * 0.15));
                    const midEdges = new Set(allEdges.slice(trim, Math.max(trim + 1, allEdges.length - trim)));
                    const alt1 = this.route(lat1, lng1, lat2, lng2, { penalizedEdges: midEdges, penaltyFactor: 4.5 });
                    if (alt1) {
                        pushUnique({
                            label: '🔀 备选航道',
                            coordinates: alt1.coordinates,
                            totalDistance: alt1.totalDistance,
                            edgeKeys: alt1.edgeKeys,
                        });
                    }
                }
            }
            // 3. 远洋直航（远洋主干 marnet 不加 1.5 倍惩罚）
            const openSea = this.route(lat1, lng1, lat2, lng2, { openSeaFactor: 1.0 });
            if (openSea) {
                pushUnique({
                    label: '⚓ 远洋直航',
                    coordinates: openSea.coordinates,
                    totalDistance: openSea.totalDistance,
                    edgeKeys: openSea.edgeKeys,
                });
            }
        }

        // 4. 球面大圆弧线兜底（供跨洋或微调对比）
        const gcCoords = this.greatCirclePath(lat1, lng1, lat2, lng2, 32);
        pushUnique({
            label: '🌐 大圆弧线',
            coordinates: gcCoords,
            totalDistance: this.calculatePathLength(gcCoords),
        });

        return out;
    }

    private syncSwitchRouteBtn(): void {
        if (!this.switchRouteBtn) return;
        if (this.pathCandidates.length > 1 && this.selectedRouteId) {
            this.switchRouteBtn.style.visibility = 'visible';
            this.switchRouteBtn.textContent = `🔀 切换线路 (${this.currentCandidateIdx + 1}/${this.pathCandidates.length})`;
        } else {
            this.switchRouteBtn.style.visibility = 'hidden';
        }
    }

    /** 在候选海路间循环切换（与陆地编辑器 cycleCandidates 体验一致） */
    private cycleCandidates(): void {
        if (!this.selectedRouteId || this.pathCandidates.length <= 1) {
            this.setStatus('⚠️ 当前海路没有其他可切换的候选路线');
            return;
        }
        const feat = SEA_ROUTE_DATA.features.find(f => f.properties.id === this.selectedRouteId);
        if (!feat) return;

        this.currentCandidateIdx = (this.currentCandidateIdx + 1) % this.pathCandidates.length;
        const cand = this.pathCandidates[this.currentCandidateIdx];
        feat.geometry.coordinates = cand.coordinates.map(([lng, lat]) => [lng, lat] as [number, number]);

        this.renderRoute(this.selectedRouteId);
        this.updateRouteSelect();
        this.syncSwitchRouteBtn();
        this.setStatus(
            `🔀 [${this.currentCandidateIdx + 1}/${this.pathCandidates.length}] ${cand.label} | ` +
            `${feat.properties.name} (${cand.totalDistance.toFixed(0)}km, ${cand.coordinates.length}点) | 记得点 💾 保存`
        );
    }

    private generateSeaPath(): void {
        if (!this.startCityId || !this.endCityId) return;
        const startCity = CITIES.find(c => c.id === this.startCityId);
        const endCity = CITIES.find(c => c.id === this.endCityId);
        if (!startCity || !endCity) { this.setStatus('❌ 找不到城市数据'); return; }

        if (!this.graphBuilt || this.seaNodes.length === 0) {
            this.setStatus('⚠️ 航线网未加载完成，请稍后再试');
            this.clearCitySelection();
            return;
        }

        const cands = this.buildRouteCandidates(startCity.lat, startCity.lng, endCity.lat, endCity.lng);
        const best = cands[0];
        const finalCoords = best.coordinates;
        const distStr = `${best.totalDistance.toFixed(0)}km · ${best.label}`;

        // 创建/覆盖两港之间的既有海路
        const dupIds = SEA_ROUTE_DATA.features
            .filter(f =>
                (f.properties.startConnection === this.startCityId && f.properties.endConnection === this.endCityId) ||
                (f.properties.startConnection === this.endCityId && f.properties.endConnection === this.startCityId))
            .map(f => f.properties.id);
        for (const id of dupIds) {
            SEA_ROUTE_DATA.features.splice(SEA_ROUTE_DATA.features.findIndex(f => f.properties.id === id), 1);
            this.removeRouteLayer(id);
        }

        const routeName = `${startCity.name}-${endCity.name}`;
        const routeId = `sea_${this.startCityId}_${this.endCityId}_${Date.now()}`;
        const newFeature: SeaRouteFeature = {
            type: 'Feature',
            properties: {
                name: routeName,
                type: 'sea',
                id: routeId,
                startConnection: this.startCityId!,
                endConnection: this.endCityId!
            },
            geometry: { type: 'LineString', coordinates: finalCoords }
        };

        SEA_ROUTE_DATA.features.push(newFeature);
        this.selectedRouteId = routeId;
        this.pathCandidates = cands;
        this.currentCandidateIdx = 0;
        this.updateRouteSelect();
        this.renderRoute(routeId);
        this.syncSwitchRouteBtn();

        const switchHint = cands.length > 1 ? ` · 可点 🔀 切换(${cands.length}条)` : '';
        this.setStatus(`✅ ${routeName} (${distStr}, ${finalCoords.length}点)${switchHint} | 记得点 💾 保存`);
        this.clearCitySelection();
    }

    /**
     * 大圆航线：两点间最短球面路径的离散采样（标准球面几何，非启发式）。
     * 用于跨洋无既有航线时生成一条自然的弧形海路，供手动微调。
     */
    private greatCirclePath(lat1: number, lng1: number, lat2: number, lng2: number, steps: number): [number, number][] {
        const toRad = (d: number) => d * Math.PI / 180;
        const toDeg = (r: number) => r * 180 / Math.PI;
        const φ1 = toRad(lat1), λ1 = toRad(lng1);
        const φ2 = toRad(lat2), λ2 = toRad(lng2);
        const Δλ = λ2 - λ1;
        const δ = Math.acos(
            Math.sin(φ1) * Math.sin(φ2) + Math.cos(φ1) * Math.cos(φ2) * Math.cos(Δλ)
        );
        const out: [number, number][] = [];
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const A = Math.sin((1 - t) * δ) / Math.sin(δ);
            const B = Math.sin(t * δ) / Math.sin(δ);
            const x = A * Math.cos(φ1) * Math.cos(λ1) + B * Math.cos(φ2) * Math.cos(λ2);
            const y = A * Math.cos(φ1) * Math.sin(λ1) + B * Math.cos(φ2) * Math.sin(λ2);
            const z = A * Math.sin(φ1) + B * Math.sin(φ2);
            const lat = Math.atan2(z, Math.sqrt(x * x + y * y));
            const lng = Math.atan2(y, x);
            out.push([toDeg(lng), toDeg(lat)]);
        }
        return out;
    }

    // ===== 海路渲染 =====

    private renderAllRoutes(): void {
        this.clearRouteLayers();
        for (const f of SEA_ROUTE_DATA.features) {
            if (f && f.properties && f.geometry) this.renderRoute(f.properties.id);
        }
    }

    private renderRoute(routeId: string): void {
        const feature = SEA_ROUTE_DATA.features.find(f => f.properties.id === routeId);
        if (!feature) return;
        this.removeRouteLayer(routeId);
        const isSelected = this.selectedRouteId === routeId;
        // 跨 180° 经线的海路先展开经度（与 RoadRegistry.loadSeaRoutes 同），否则会画成横贯全图的一条线
        // 地图开了 worldCopyJump（环游世界）：再在左右两个世界副本各画一份，拖过日期线后航线不断档
        const unwrapped = unwrapLongitudePath(feature.geometry.coordinates);
        const latLngs = [-360, 0, 360].map(off => unwrapped.map(([lng, lat]) => [lat, lng + off] as [number, number]));
        const polyline = L.polyline(latLngs, {
            color: isSelected ? '#00e5ff' : ROUTE_COLOR,
            weight: isSelected ? 4.5 : 2.5,
            opacity: isSelected ? 1.0 : 0.9,
            dashArray: isSelected ? undefined : '10 6',
            lineCap: 'round',
            lineJoin: 'round'
        }).addTo(this.map);
        const km = Math.round(this.calculatePathLength(feature.geometry.coordinates));
        polyline.bindTooltip(`${feature.properties.name} (${km}km · ${feature.geometry.coordinates.length}点)`, { sticky: true });
        polyline.on('click', (e: L.LeafletMouseEvent) => {
            L.DomEvent.stopPropagation(e);
            if (this.routeSelect) this.routeSelect.value = routeId;
            this.selectRoute(routeId, false);
        });
        this.routePolylines.set(routeId, polyline);
    }

    private removeRouteLayer(routeId: string): void {
        const p = this.routePolylines.get(routeId);
        if (p) { this.map.removeLayer(p); this.routePolylines.delete(routeId); }
    }

    private clearRouteLayers(): void {
        for (const [id, p] of this.routePolylines) this.map.removeLayer(p);
        this.routePolylines.clear();
    }

    private selectRoute(routeId: string, panToRoute: boolean = false): void {
        const prevId = this.selectedRouteId;
        this.selectedRouteId = routeId || null;
        if (prevId && prevId !== this.selectedRouteId) this.renderRoute(prevId);
        if (!this.selectedRouteId) {
            this.pathCandidates = [];
            this.currentCandidateIdx = 0;
            this.syncSwitchRouteBtn();
            return;
        }
        this.renderRoute(this.selectedRouteId);
        const feat = SEA_ROUTE_DATA.features.find(f => f.properties.id === this.selectedRouteId);
        if (!feat) return;

        // 为选中的既有海路计算可切换候选路线（保留原路线在第 1 位以便对比切换）
        const sc = CITIES.find(c => c.id === feat.properties.startConnection);
        const ec = CITIES.find(c => c.id === feat.properties.endConnection);
        if (sc && ec && this.graphBuilt) {
            const cands = this.buildRouteCandidates(sc.lat, sc.lng, ec.lat, ec.lng);
            const curKm = this.calculatePathLength(feat.geometry.coordinates);
            const matchIdx = cands.findIndex(c =>
                Math.abs(c.totalDistance - curKm) < 12 && c.coordinates.length === feat.geometry.coordinates.length
            );
            if (matchIdx >= 0) {
                this.pathCandidates = cands;
                this.currentCandidateIdx = matchIdx;
            } else {
                this.pathCandidates = [
                    { label: '📌 当前已存路线', coordinates: feat.geometry.coordinates.map(([x, y]) => [x, y] as [number, number]), totalDistance: curKm },
                    ...cands,
                ];
                this.currentCandidateIdx = 0;
            }
        } else {
            this.pathCandidates = [];
            this.currentCandidateIdx = 0;
        }
        this.syncSwitchRouteBtn();

        if (panToRoute && feat.geometry.coordinates.length > 0) {
            const unwrapped = unwrapLongitudePath(feat.geometry.coordinates);
            const latLngs = unwrapped.map(([lng, lat]) => [lat, lng] as [number, number]);
            // 只平移不缩放：缩放后陆路图层不跟着重算，会对不上
            this.map.panTo(L.latLngBounds(latLngs).getCenter());
        }
        const km = Math.round(this.calculatePathLength(feat.geometry.coordinates));
        const switchHint = this.pathCandidates.length > 1 ? ` · 可点 🔀 切换线路(${this.pathCandidates.length}条)` : '';
        this.setStatus(`📌 ${feat.properties.name} (${km}km, ${feat.geometry.coordinates.length}点)${switchHint}`);
    }

    // ===== 保存 / 导出 / 删除 =====

    private async saveToFile(): Promise<void> {
        const content = this.generateTypeScriptContent();
        try {
            const res = await fetch('/api/save-sea-routes', {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain' },
                body: content
            });
            const result = await res.json();
            if (result.ok) {
                this.setStatus(`✅ 已保存到 VectorSeaRouteData.ts (${result.bytes} 字节)`);
            } else {
                throw new Error(result.error || '保存失败');
            }
        } catch (err) {
            console.error('[SaveSeaRoutes] Dev API failed, fallback to clipboard:', err);
            await navigator.clipboard.writeText(content);
            this.setStatus('⚠️ 直接保存失败，已复制到剪贴板。请手动粘贴到 src/data/VectorSeaRouteData.ts');
            alert('直接保存失败！\n\n内容已复制到剪贴板，请手动粘贴替换:\nsrc/data/VectorSeaRouteData.ts');
        }
    }

    private exportToClipboard(): void {
        const content = this.generateTypeScriptContent();
        navigator.clipboard.writeText(content).then(() => this.setStatus('📋 已复制到剪贴板！'));
    }

    private deleteSelectedRoute(): void {
        let routeId = this.selectedRouteId;
        if (!routeId && this.routeSelect && this.routeSelect.value) routeId = this.routeSelect.value;
        if (!routeId) { this.setStatus('⚠️ 请先从下拉列表选择要删除的海路'); return; }
        this.deleteRoute(routeId);
    }

    /** 删一条海路（确认后只改内存，记得点 💾 保存）；返回是否真删了 */
    private deleteRoute(routeId: string): boolean {
        const idx = SEA_ROUTE_DATA.features.findIndex(f => f.properties.id === routeId);
        if (idx < 0) return false;
        const name = SEA_ROUTE_DATA.features[idx].properties.name || '未命名海路';
        if (!confirm(`确定要删除海路 "${name}" 吗？删除后记得点保存。`)) return false;
        SEA_ROUTE_DATA.features.splice(idx, 1);
        this.removeRouteLayer(routeId);
        if (this.selectedRouteId === routeId) this.selectedRouteId = null;
        if (this.routeSelect) this.routeSelect.value = '';
        this.updateRouteSelect();
        this.setStatus(`🗑️ 已删除 "${name}"，请点击保存以持久化`);
        return true;
    }

    /** ⚡ 一键连接全图海路：调用后端单一口径重排引擎，生成后直接刷新地图预览，确认后点 💾 保存落盘 */
    private async autoConnectAllSeaRoutes(): Promise<void> {
        const msg = [
            '确定要按现行规则【一键重新连接全图海路】吗？',
            '',
            '· 分级条数：大城 6–9、中城 3–6、小城与险要 2–6、城寨 2–4（先连近港，满不了不拿远线硬凑）',
            '· 史实保留：完整保留跨洋商道、知名航海链与编年史史实航线，禁穿苏伊士/巴拿马运河',
            '· 拓扑约束：315 座 isPort 港口全球单连通、0 陆海重复、自动消除 180° 折返尖刺',
            '',
            '生成后将先在地图上更新预览（约需 8–15 秒），确认满意再点「💾 保存」写入文件。',
        ].join('\n');
        if (!confirm(msg)) return;
        this.setStatus('⏳ 正在全图自动连接海路（按港口分级＋保留跨洋商道＋去折返尖刺），约需 8–15 秒...');
        try {
            const res = await fetch('/api/rebuild-sea-routes', { method: 'POST' });
            const data = await res.json();
            if (!data?.ok || !Array.isArray(data.features)) {
                throw new Error(data?.error || '重排接口未返回有效海路数据');
            }
            SEA_ROUTE_DATA.features.splice(0, SEA_ROUTE_DATA.features.length, ...data.features);
            this.selectedRouteId = null;
            this.clearCitySelection();
            this.renderAllRoutes();
            this.updateRouteSelect();
            const rep = data.report;
            const summary = rep
                ? `${rep.ports ?? '?'} 港 · ${data.features.length} 条海路 · 连通分量 ${JSON.stringify(rep.components ?? [])}`
                : `${data.features.length} 条海路`;
            this.setStatus(`⚡ 一键连接完成（${summary}）｜请预览检查，确认后点 💾 保存`);
        } catch (err: any) {
            console.error('[SeaRouteEditor] 一键连接海路失败:', err);
            this.setStatus(`❌ 一键连接失败：${err?.message || err}`);
            alert(`一键连接海路失败：\n${err?.message || err}`);
        }
    }

    // ===== 海路审查 =====

    /** 两城之间已有陆路、又画了海路 → 海路多余 */
    private findLandSeaDuplicates(): Array<{ routeId: string; name: string; aName: string; bName: string }> {
        const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
        const landPairs = new Set<string>();
        for (const f of VECTOR_ROAD_DATA.features) {
            const p = f?.properties;
            if (p?.startConnection && p?.endConnection) landPairs.add(key(p.startConnection, p.endConnection));
        }
        const out: Array<{ routeId: string; name: string; aName: string; bName: string }> = [];
        for (const f of SEA_ROUTE_DATA.features) {
            const p = f?.properties;
            if (!p?.startConnection || !p?.endConnection) continue;
            if (!landPairs.has(key(p.startConnection, p.endConnection))) continue;
            out.push({
                routeId: p.id, name: p.name || '未命名海路',
                aName: this.cityName(p.startConnection), bName: this.cityName(p.endConnection),
            });
        }
        return out;
    }

    /** 海路连到了非港口据点（未标 isPort: true） */
    private findNonPortRoutes(): Array<{ routeId: string; name: string; nonPortNames: string[] }> {
        const portIds = new Set(CITIES.filter(c => c.isPort).map(c => c.id));
        const out: Array<{ routeId: string; name: string; nonPortNames: string[] }> = [];
        for (const f of SEA_ROUTE_DATA.features) {
            const p = f?.properties;
            if (!p?.startConnection || !p?.endConnection) continue;
            const nonPortNames: string[] = [];
            if (!portIds.has(p.startConnection)) nonPortNames.push(this.cityName(p.startConnection));
            if (!portIds.has(p.endConnection)) nonPortNames.push(this.cityName(p.endConnection));
            if (nonPortNames.length === 0) continue;
            out.push({
                routeId: p.id,
                name: p.name || '未命名海路',
                nonPortNames,
            });
        }
        return out;
    }

    /** 港口 = cities_v2.ts 显式标 isPort: true 的据点；海路条数按城型分级检查（大城 6–9、中城 3–6、小城与险要 2–6、城寨 2–4） */
    private findPortsWithBadRouteCount(): Array<{ cityId: string; name: string; typeLabel: string; min: number; max: number; count: number }> {
        const counts = new Map<string, number>();
        for (const f of SEA_ROUTE_DATA.features) {
            for (const id of [f?.properties?.startConnection, f?.properties?.endConnection]) {
                if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
            }
        }
        const out: Array<{ cityId: string; name: string; typeLabel: string; min: number; max: number; count: number }> = [];
        for (const c of CITIES) {
            if (!c.isPort) continue;
            const count = counts.get(c.id) ?? 0;
            const lim = PORT_SEA_ROUTE_LIMITS[c.type] ?? DEFAULT_PORT_SEA_ROUTE_LIMIT;
            if (count >= lim.min && count <= lim.max) continue;
            out.push({ cityId: c.id, name: c.name, typeLabel: lim.label, min: lim.min, max: lim.max, count });
        }
        const diff = (p: { count: number; min: number; max: number }) =>
            p.count < p.min ? p.min - p.count : p.count - p.max;
        return out.sort((a, b) => diff(b) - diff(a) || b.count - a.count);
    }

    private cityName(id: string): string {
        return CITIES.find(c => c.id === id)?.name ?? id;
    }

    private locateCity(cityId: string): void {
        const c = CITIES.find(x => x.id === cityId);
        if (c) this.map.setView([c.lat, c.lng], 9);
    }

    private locateRoute(routeId: string): void {
        const f = SEA_ROUTE_DATA.features.find(x => x.properties.id === routeId);
        if (!f || f.geometry.coordinates.length === 0) return;
        const latLngs = f.geometry.coordinates.map(([lng, lat]) => [lat, lng] as [number, number]);
        this.map.panTo(L.latLngBounds(latLngs).getCenter());
        this.selectRoute(routeId);
        if (this.routeSelect) this.routeSelect.value = routeId;
    }

    private showAuditModal(): void {
        document.querySelectorAll('#sea-audit-modal').forEach(el => el.remove());
        const dups = this.findLandSeaDuplicates();
        const nonPortRoutes = this.findNonPortRoutes();
        const badPorts = this.findPortsWithBadRouteCount();
        const portTotal = CITIES.filter(c => c.isPort).length;

        const overlay = document.createElement('div');
        overlay.id = 'sea-audit-modal';
        overlay.style.cssText = `
            position: fixed; inset: 0; background: rgba(0,0,0,0.7); z-index: 20000;
            display: flex; align-items: center; justify-content: center;
            font-family: 'Microsoft YaHei', sans-serif;
        `;
        const ok = dups.length === 0 && nonPortRoutes.length === 0 && badPorts.length === 0;
        const rowStyle = (color: string) => `padding:8px 12px;border-left:3px solid ${color};margin:4px 0;background:rgba(255,255,255,0.03);border-radius:4px;display:flex;align-items:center;gap:8px;`;
        const btnStyle = (bg: string) => `background:${bg};color:#fff;border:none;border-radius:4px;padding:3px 10px;cursor:pointer;font-size:12px;`;
        const dupRows = dups.map(d => `
            <div style="${rowStyle('#e91e63')}">
                <span style="flex:1;"><b>${d.aName}</b> ↔ <b>${d.bName}</b> 已有陆路，海路 <b style="color:#ff80a0">${d.name}</b> 重复 <span style="color:#666;font-size:11px;">[${d.routeId}]</span></span>
                <button class="sea-audit-route" data-id="${d.routeId}" style="${btnStyle('#00bcd4')}">👁 看</button>
                <button class="sea-audit-del" data-id="${d.routeId}" style="${btnStyle('#f44336')}">🗑 删海路</button>
            </div>`).join('');
        const nonPortRows = nonPortRoutes.map(r => `
            <div style="${rowStyle('#f44336')}">
                <span style="flex:1;">海路 <b style="color:#ff8a80">${r.name}</b> 连到了非港口据点：<b>${r.nonPortNames.join('、')}</b> <span style="color:#666;font-size:11px;">[${r.routeId}]</span></span>
                <button class="sea-audit-route" data-id="${r.routeId}" style="${btnStyle('#00bcd4')}">👁 看</button>
                <button class="sea-audit-del" data-id="${r.routeId}" style="${btnStyle('#f44336')}">🗑 删海路</button>
            </div>`).join('');
        const portRows = badPorts.map(p => `
            <div style="${rowStyle('#ff9800')}">
                <span style="flex:1;"><b>${p.name}</b>（${p.typeLabel}，需 ${p.min}–${p.max} 条） · 海路 <b style="color:#ffb74d">${p.count}</b> 条 ${p.count < p.min ? '太少' : '太多'} <span style="color:#666;font-size:11px;">[${p.cityId}]</span></span>
                <button class="sea-audit-city" data-id="${p.cityId}" style="${btnStyle('#00bcd4')}">👁 看</button>
            </div>`).join('');
        const section = (title: string, color: string, count: number, rows: string) => count === 0 ? '' : `
            <div style="margin-bottom:18px;">
                <div style="font-size:15px;font-weight:bold;color:${color};margin-bottom:6px;">${title}
                    <span style="background:${color};color:#000;border-radius:10px;padding:1px 8px;font-size:12px;margin-left:6px;">${count}</span></div>
                ${rows}
            </div>`;

        overlay.innerHTML = `
            <div style="background:#0f1e2e;color:#d0e4f7;width:80vw;max-width:900px;max-height:80vh;border-radius:14px;
                        border:2px solid rgba(41,182,246,0.5);display:flex;flex-direction:column;overflow:hidden;">
                <div style="padding:16px 22px;border-bottom:1px solid rgba(41,182,246,0.3);display:flex;justify-content:space-between;align-items:center;">
                    <div>
                        <div style="font-size:19px;font-weight:bold;color:${ok ? '#4caf50' : '#ff9800'};">${ok ? '✅' : '⚠'} 海路审查</div>
                        <div style="font-size:13px;color:#9ab;margin-top:4px;">海路 ${SEA_ROUTE_DATA.features.length} 条 · 登记港口 ${portTotal} 座 · 非港口连线 ${nonPortRoutes.length} · 陆海重复 ${dups.length} · 港口分级条数不符 ${badPorts.length}（大城6–9 / 中城3–6 / 小城·险要2–6 / 城寨2–4）</div>
                    </div>
                    <button class="sea-audit-close" style="background:rgba(255,255,255,0.1);color:#d0e4f7;border:none;padding:8px 16px;border-radius:6px;cursor:pointer;">✕ 关闭</button>
                </div>
                <div style="flex:1;overflow-y:auto;padding:14px 22px;font-size:13px;line-height:1.6;">
                    ${ok ? `<div style="text-align:center;padding:40px;color:#4caf50;font-size:16px;">✓ 无非港口连线 ✓ 无陆海重复 ✓ 全部 ${portTotal} 座港口海路数符合分级标准（大城6–9 / 中城3–6 / 小城·险要2–6 / 城寨2–4）</div>` : ''}
                    ${section('⛔ 非港口连线：海路端点未标 isPort: true', '#f44336', nonPortRoutes.length, nonPortRows)}
                    ${section('🔁 陆海重复：两城已有陆路，海路多余', '#e91e63', dups.length, dupRows)}
                    ${section('⚓ 港口海路数不符分级标准（大城6–9 / 中城3–6 / 小城·险要2–6 / 城寨2–4）', '#ff9800', badPorts.length, portRows)}
                    ${(dups.length || nonPortRoutes.length) ? '<div style="color:#9ab;font-size:12px;margin-top:8px;">删完记得点 💾 保存。删海路会让港口海路数变少，删后列表会自动重算。</div>' : ''}
                </div>
            </div>`;
        document.body.appendChild(overlay);

        const close = () => overlay.remove();
        overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
        overlay.querySelector('.sea-audit-close')?.addEventListener('click', close);
        overlay.querySelectorAll<HTMLElement>('.sea-audit-route').forEach(b => b.addEventListener('click', () => {
            close();
            this.locateRoute(b.dataset.id || '');
        }));
        overlay.querySelectorAll<HTMLElement>('.sea-audit-city').forEach(b => b.addEventListener('click', () => {
            close();
            this.locateCity(b.dataset.id || '');
        }));
        overlay.querySelectorAll<HTMLElement>('.sea-audit-del').forEach(b => b.addEventListener('click', () => {
            if (this.deleteRoute(b.dataset.id || '')) this.showAuditModal();   // 删完重开，计数跟着更新
        }));
    }

    private generateTypeScriptContent(): string {
        let ts = `export interface SeaRouteFeature {\n`;
        ts += `    type: 'Feature';\n`;
        ts += `    properties: {\n`;
        ts += `        name: string;\n`;
        ts += `        type: 'sea';\n`;
        ts += `        color?: string;\n`;
        ts += `        id: string;\n`;
        ts += `        startYear?: number;\n`;
        ts += `        endYear?: number;\n`;
        ts += `        startConnection?: string;\n`;
        ts += `        endConnection?: string;\n`;
        ts += `    };\n`;
        ts += `    geometry: {\n`;
        ts += `        type: 'LineString';\n`;
        ts += `        coordinates: [number, number][];\n`;
        ts += `    };\n`;
        ts += `}\n\n`;
        ts += `export const SEA_ROUTE_DATA: { type: 'FeatureCollection', features: SeaRouteFeature[] } = {\n`;
        ts += `    type: 'FeatureCollection',\n`;
        ts += `    features: [\n`;
        for (const f of SEA_ROUTE_DATA.features) {
            const p = f.properties;
            ts += `        {\n`;
            ts += `            type: "Feature",\n`;
            ts += `            properties: {\n`;
            ts += `                name: "${p.name}",\n`;
            ts += `                type: "sea",\n`;
            ts += `                id: "${p.id}"`;
            if (p.startConnection) ts += `,\n                startConnection: "${p.startConnection}"`;
            if (p.endConnection) ts += `,\n                endConnection: "${p.endConnection}"`;
            if (p.startYear !== undefined) ts += `,\n                startYear: ${p.startYear}`;
            if (p.endYear !== undefined) ts += `,\n                endYear: ${p.endYear}`;
            ts += `\n            },\n`;
            ts += `            geometry: {\n`;
            ts += `                type: "LineString",\n`;
            ts += `                coordinates: [\n`;
            for (const c of f.geometry.coordinates) ts += `                    [${c[0]}, ${c[1]}],\n`;
            ts += `                ]\n`;
            ts += `            }\n`;
            ts += `        },\n`;
        }
        ts += `    ]\n`;
        ts += `};\n`;
        return ts;
    }

    // ===== 工具 =====

    private calculatePathLength(coords: [number, number][]): number {
        let total = 0;
        for (let i = 1; i < coords.length; i++) {
            total += this.haversine(coords[i - 1][1], coords[i - 1][0], coords[i][1], coords[i][0]);
        }
        return total;
    }

    private haversine(lat1: number, lng1: number, lat2: number, lng2: number): number {
        const R = 6371;
        const toRad = (d: number) => d * Math.PI / 180;
        const dLat = toRad(lat2 - lat1);
        const dLng = toRad(lng2 - lng1);
        const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
}
