import L from 'leaflet';
import { smoothRiverLine } from './RiverGeometry';
import { gameLog } from '../utils/GameLogger';
import { STRATEGIC_WATER_PALETTE } from './StrategicWaterMaterial';
// 矢量细河与近海浅水共用统一水色（coastalAzure），呈现河流自然奔流入海的融贯水感。
const VECTOR_RIVER_BASE = STRATEGIC_WATER_PALETTE.coastalAzure;
const VECTOR_RIVER_WATER_COLOR = `rgb(${VECTOR_RIVER_BASE.join(',')})`;
// 柔和河岸微阴影：从水体基色派生微暗半透明色，模拟细河嵌进地形的微河床边缘
const RIVER_BED_SHADOW_COLOR = `rgb(${VECTOR_RIVER_BASE.map(v => Math.round(v * 0.42)).join(',')})`;
// 河心微光/反光：针对主要宽河轻微提亮，取浅滩透底色
const VECTOR_RIVER_TONE_COLOR = `rgb(${STRATEGIC_WATER_PALETTE.shallowReef.join(',')})`;

/**
 * VectorRiverLayer —— 旧画法，只在侧栏关掉「写实江河湖海」时使用；默认由水面层（PaintedWater.ts）把河流与湖海画成一片
 * 
 * 使用 GeoJSON 矢量数据渲染真实的河流层。
 * 数据源: Natural Earth Rivers + Lake Centerlines (1:10m)

 * 
 * [ENHANCEMENT] 双层渲染 (Casing)
 * 为了模拟真实地图的"黑边"效果，我们使用两层 GeoJSON：
 * 1. 底层 (Border Layer): 深色，较宽 (Base + 2px)
 * 2. 顶层 (Water Layer): 浅蓝色，标准宽
 * 
 * [OPTIMIZATION] 预计算 + 双缓冲 (Pre-calculation & Double Buffering)
 * 为了解决缩放时的性能问题和"乱飞"现象，我们在初始化时就生成两套图层：
 * 1. WGS84 组 (Zoom 10+)
 * 2. GCJ02 组 (Zoom 8-9)
 * 运行时只需切换图层显示，无需任何计算。
 */
export class VectorRiverLayer extends L.FeatureGroup {
    private wgs84Group: L.FeatureGroup;
    private gcj02Group: L.FeatureGroup;
    private currentOffsetMode: boolean = false;
    /** 平滑后的两套源数据（带逐要素 bbox），裁剪时据此重建可见子集 */
    private sourceWgs84: any;
    private sourceGcj02: any;
    /** 上次裁剪所用的地图范围；视口没走出它就不重建 */
    private culledBounds: L.LatLngBounds | null = null;
    /** 上次裁剪时的 pane（重建子层要用） */
    private paneName?: string;
    /**
     * 裁剪外扩倍数：按当前视口的这么多倍向外取。
     * 1.0 = 上下左右各多留一个视口（共 3×3），跟拍走完一整屏才需要重建一次。
     * 太小 → 平移时频繁重建；太大 → 白留的几何又变多。
     */
    private static readonly CULL_PAD = 1.0;
    /** 上次设定样式用的 zoom 档位；换组时据此补刷新组 */
    private lastStyledZoom: number | null = null;
    /** 上次真正刷过样式的**档位**（getScaleMultiplier 的返回值）。同档位内换 zoom 值不必重设。 */
    private lastStyledMult: number | null = null;

    constructor(data: any, options?: L.LayerOptions) {
        super([], options); // Initialize empty FeatureGroup

        // Only visible watercourses need geometry. Round bends once at startup;
        // the adaptive sampler keeps detail near corners and fixes river endpoints.
        const drawableData = VectorRiverLayer.dropNeverDrawn(data);
        const smoothedData = VectorRiverLayer.smoothGeometry(drawableData);

        this.sourceWgs84 = smoothedData;
        // [PERFORMANCE] GCJ02 偏移在启动时算一次
        this.sourceGcj02 = VectorRiverLayer.applyGCJ02Offset(smoothedData);
        VectorRiverLayer.attachBBoxes(this.sourceWgs84);
        VectorRiverLayer.attachBBoxes(this.sourceGcj02);

        // 两组都先建成**空组**，真正的内容由视口裁剪按需填充（见 cullTo）。
        this.paneName = options?.pane;
        this.wgs84Group = new L.FeatureGroup();
        this.gcj02Group = new L.FeatureGroup();
        this.addLayer(this.wgs84Group);

        gameLog('startup', '[VectorRiverLayer] Initialized with adaptive river curves & dual-buffer ready.');
    }

    /** 扔掉样式上永远不绘制的要素（目前只有 Lake Centerline）。 */
    private static dropNeverDrawn(geojson: any): any {
        const feats: any[] = geojson?.features ?? [];
        if (!feats.length) return geojson;
        return {
            ...geojson,
            features: feats.filter((f) => f?.properties?.featurecla !== 'Lake Centerline'),
        };
    }

    /** 给每个要素挂一份 [minLng, minLat, maxLng, maxLat]，裁剪时只比这四个数。 */
    private static attachBBoxes(geojson: any): void {
        for (const f of geojson?.features ?? []) {
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            const scan = (c: any): void => {
                if (typeof c?.[0] === 'number') {
                    const x = c[0], y = c[1];
                    if (x < minX) minX = x; if (x > maxX) maxX = x;
                    if (y < minY) minY = y; if (y > maxY) maxY = y;
                    return;
                }
                if (Array.isArray(c)) for (const k of c) scan(k);
            };
            scan(f?.geometry?.coordinates);
            (f as any).__bbox = [minX, minY, maxX, maxY];
        }
    }

    /**
     * 🔴 视口裁剪（2026-08-31，本次性能修的**核心**）。
     *
     * 实测：zoom9 时屏幕里只有 **18 条**河（全库 2404 条），顶点占比 **0.2%**；
     * 而 Leaflet 每次 zoomend 会把**全部 985368 个顶点**重新投影 —— 99.8% 是白烧。
     * 实测缩放一次同步冻结 449ms，其中 **76~78% 是河流**（关掉河流后只剩 107ms）。
     *
     * 所以只把与「视口外扩 CULL_PAD 倍」相交的要素放进图层。
     * 视口仍在上次裁剪范围内就**什么都不做**，跟拍平移不会反复重建。
     */
    public cullTo(bounds: L.LatLngBounds): void {
        if (this.culledBounds && this.culledBounds.contains(bounds)) return;
        const padded = bounds.pad(VectorRiverLayer.CULL_PAD);
        this.culledBounds = padded;

        const src = this.currentOffsetMode ? this.sourceGcj02 : this.sourceWgs84;
        const west = padded.getWest(), east = padded.getEast();
        const south = padded.getSouth(), north = padded.getNorth();
        const visible = (src?.features ?? []).filter((f: any) => {
            const b = f.__bbox;
            if (!b) return true;                       // 没算出 bbox 的宁可画，不冒消失的险
            return b[0] <= east && b[2] >= west && b[1] <= north && b[3] >= south;
        });

        const group = this.currentOffsetMode ? this.gcj02Group : this.wgs84Group;
        group.clearLayers();
        this.fillRiverGroup(group, { ...src, features: visible }, this.paneName);
        this.styleLiveGroup();
        const map = (this as unknown as { _map?: L.Map })._map;
        if (map && this.paneName) installRendererPanSkip(map, this.paneName);
    }

    /**
     * 创建河岸、水面与宽河内部的轻微色调层。
     * Reduces code duplication.
     */
    private fillRiverGroup(group: L.FeatureGroup, data: any, pane?: string): L.FeatureGroup {
        // 1. 轻微的同色系河岸过渡，避免深描边把河流画成绳索。
        const border = new L.GeoJSON(data, {
            style: (feature) => VectorRiverLayer.getBorderStyle(feature, 9),
            pane: pane,
            interactive: false,
        });
        (border as any).riverType = 'border';

        // 2. 河流主体从海、湖基色派生；窄河保持干净，不铺海浪纹理。
        const water = new L.GeoJSON(data, {
            style: (feature) => VectorRiverLayer.getWaterStyle(feature, 9),
            pane: pane,
            interactive: false,
        });
        (water as any).riverType = 'water';

        group.addLayer(border);
        group.addLayer(water);

        // 只为主要河流增加内部明暗，细支流不增加路径或纹理。
        const tone = new L.GeoJSON({
            ...data,
            features: data.features.filter((feature: any) => {
                const rank = feature.properties?.scalerank;
                return typeof rank === 'number' && Number.isFinite(rank) && rank <= 6;
            }),
        }, {
            style: (feature) => VectorRiverLayer.getToneStyle(feature, 9),
            pane,
            interactive: false,
        });
        (tone as any).riverType = 'tone';
        group.addLayer(tone);

        return group;
    }

    /**
     * [OPTIMIZED] 极速切换坐标系
     * 简单的图层移除/添加，无计算，无重建。
     * @param enable - true = GCJ02 (offset), false = WGS84 (standard)
     * @param force - force refresh even if mode hasn't changed
     */
    public setOffsetMode(enable: boolean, force: boolean = false) {
        if (!force && this.currentOffsetMode === enable) return;
        this.currentOffsetMode = enable;

        // [注意 2026-07-27] 这里并不是"零计算"。clearLayers + addLayer 会让 Leaflet
        // 把新组每条河的每个顶点重新投影并重建 SVG 路径，实测一次约 327ms。
        // 所以调用方必须避免在高频路径（行军↔战斗）上跨越坐标系分界。
        this.clearLayers(); // Remove current visible
        this.addLayer(enable ? this.gcj02Group : this.wgs84Group);
        // 换坐标系 = 换了一套源数据，上次的裁剪结果对新组无效，强制重裁。
        this.culledBounds = null;
        if (this._map) this.cullTo(this._map.getBounds());
        this.styleLiveGroup();
    }

    /**
     * Force refresh the layer rendering.
     * Call this after re-adding to the map to ensure proper layer order.
     */
    public refresh() {
        this.clearLayers();
        this.addLayer(this.currentOffsetMode ? this.gcj02Group : this.wgs84Group);
        this.culledBounds = null;
        if (this._map) this.cullTo(this._map.getBounds());
        this.styleLiveGroup();
    }

    /**
     * Update dynamic styles for BOTH groups (Background & Foreground)
     * 确保切换过去时样式也是正确的。
     */
    public updateStyle(zoom: number) {
        // 🔴 [2026-08-25 性能修·主人报「战略地图也卡」] 缓存必须按**档位**判，不能按 zoom 值判。
        //    样式只经 getScaleMultiplier 分 4 档：<=7→0.5 / 8~9→1.0 / 10~11→1.5 / >=12→2.0。
        //    旧写法 `lastStyledZoom === zoom` 是按具体 zoom 值缓存，于是 ZoomController 的
        //    行军 8↔9、战斗 10↔11 每次切档都判定"变了" → 全量 setStyle 约 2910 条 path，
        //    **而这两对 zoom 的 multiplier 完全相同、样式一模一样**，243ms 纯白花。
        //    实测（scratch/zoom_perf_log.jsonl 最近 3000 次缩放）：这个 handler 累计
        //    724982ms / 2980 次 = **243ms/次**，是全部监听器里最贵的一个。
        //    ZoomController 自动切档 ≥15s 一次，等于每十几秒白冻一次画面。
        const mult = VectorRiverLayer.getScaleMultiplier(zoom);
        this.lastStyledZoom = zoom;
        if (this.lastStyledMult === mult) return;   // 同档位：样式必然相同，一条都不用重设
        this.lastStyledMult = mult;
        // [PERF 2026-07-27] 原来对 wgs84/gcj02 两组都重设样式，其中一组根本不在地图上，
        // 白花一半时间（实测两组合计约 465ms）。改为只刷当前显示的那组，
        // 换组时由 setOffsetMode/refresh 补刷，视觉结果完全一致。
        this.styleLiveGroup();
    }

    /** 只给当前挂在地图上的那一组重设样式 */
    private styleLiveGroup(): void {
        const zoom = this.lastStyledZoom;
        if (zoom === null) return;
        const group = this.currentOffsetMode ? this.gcj02Group : this.wgs84Group;
        group.eachLayer((layer: any) => {
            if (layer.riverType === 'border') {
                layer.setStyle((feature: any) => VectorRiverLayer.getBorderStyle(feature, zoom));
            } else if (layer.riverType === 'water') {
                layer.setStyle((feature: any) => VectorRiverLayer.getWaterStyle(feature, zoom));
            } else if (layer.riverType === 'tone') {
                layer.setStyle((feature: any) => VectorRiverLayer.getToneStyle(feature, zoom));
            }
        });
    }

    // --- Styling Logic ---

    /** 按数据的显示等级分配线宽；scalerank 不是实测河宽，不用于海陆或通行判断。 */
    private static getWaterWeight(feature: any, zoom: number): number {
        const rank = feature?.properties?.scalerank;
        const rankScale = typeof rank === 'number' && Number.isFinite(rank)
            ? 1.55 - (Math.max(1, Math.min(10, rank)) - 1) * 0.095
            : 1;
        // 连续等级梯度替代额外分段加宽，减小相邻等级河段的粗细跳变。
        const base = Math.max(2.8 * VectorRiverLayer.getScaleMultiplier(zoom), 1.4) * 1.45;
        return Math.max(1.6, base * rankScale);
    }

    /**
     * 🔴 [2026-09-12 主人「只优化 ZOOM9 可以吗，游戏大部分都是在 ZOOM9 运行」] **只在 zoom ≤9 把河画圆滑**。
     *
     * 原理与代价（都有案例实测背书，见 `docs/03-runtime/lag-casebook.md` 案例 D）：
     *   · `smoothFactor` 是 Leaflet 投影顶点时的**抽稀容差**：值越小 → 保留顶点越多 → 折线越圆滑。
     *   · 该层的成本已经被"**视口裁剪**"治过（只重建/重投影**可见子集**，全库 985,368 点里 99.8% 的屏外点不再参与）
     *     → 所以"只让 zoom 9 更圆滑"**只多花 zoom 9 可见部分的钱**，其它档位一分不多花 ✓。
     *   · 档位跟随 `getScaleMultiplier` 的**分档**（≤7 / 8~9 / 10~11 / ≥12）而不是精确 zoom 值 ——
     *     因为样式只在**跨档**时重建（同档内换 zoom 值不重设），跟档位走才能保证 8↔9 切换时新值生效 ✓。
     * ⚠️ 若 zoom 9 平移变卡，把 ZOOM9_SMOOTH 调回 1.0（Leaflet 默认）即可回到原状。
     */
    private static readonly ZOOM9_SMOOTH = 0.18;
    private static smoothFactorFor(zoom: number): number {
        return VectorRiverLayer.getScaleMultiplier(zoom) === 1.0 ? VectorRiverLayer.ZOOM9_SMOOTH : 1.0;
    }

    // 河床微阴影描边：为矢量河流底层提供微弱的凹陷半透明接触阴影，使细河自然嵌进地表沙土中
    private static getBorderStyle(feature: any, zoom: number): L.PolylineOptions {
        const featureCla = feature?.properties?.featurecla;
        if (featureCla === 'Lake Centerline') {
            return {
                stroke: false,
                opacity: 0
            };
        }

        const waterWeight = VectorRiverLayer.getWaterWeight(feature, zoom);
        return {
            color: RIVER_BED_SHADOW_COLOR,
            weight: waterWeight + 2.2,
            opacity: 0.56,
            lineCap: 'round',
            lineJoin: 'round',
            smoothFactor: VectorRiverLayer.smoothFactorFor(zoom),
            className: 'vector-river-border'
        };
    }

    // 水流主体：延续海湖基色，赋予轻度水体透光通透度（0.92），融入底图水面质感。
    private static getWaterStyle(feature: any, zoom: number): L.PolylineOptions {
        const featureCla = feature?.properties?.featurecla;
        if (featureCla === 'Lake Centerline') {
            return {
                stroke: false,
                opacity: 0
            };
        }

        return {
            color: VECTOR_RIVER_WATER_COLOR,
            weight: VectorRiverLayer.getWaterWeight(feature, zoom),
            opacity: 0.92,
            lineCap: 'round',
            lineJoin: 'round',
            smoothFactor: VectorRiverLayer.smoothFactorFor(zoom),
            className: 'vector-river-water'
        };
    }

    // 河心微光/明暗：为主要宽河增加浅滩反光过渡，与栅格水面柔和呼应。
    private static getToneStyle(feature: any, zoom: number): L.PolylineOptions {
        const weight = VectorRiverLayer.getWaterWeight(feature, zoom);
        return {
            stroke: feature?.properties?.featurecla !== 'Lake Centerline' && weight >= 3.6,
            color: VECTOR_RIVER_TONE_COLOR,
            weight: Math.max(1.0, weight * 0.45),
            opacity: 0.52,
            lineCap: 'round',
            lineJoin: 'round',
            smoothFactor: VectorRiverLayer.smoothFactorFor(zoom),
            className: 'vector-river-tone',
        };
    }

    private static getScaleMultiplier(zoom: number): number {
        if (zoom >= 12) return 2.0;
        else if (zoom >= 10) return 1.5;
        else if (zoom <= 7) return 0.5;
        return 1.0;
    }


    // GCJ-02 Offset Logic (Mars Coordinates)
    private static applyGCJ02Offset(geojson: any): any {
        const PI = 3.1415926535897932384626;
        const ee = 0.00669342162296594323;
        const a = 6378245.0;

        const transformLat = (x: number, y: number) => {
            let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
            ret += (20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0 / 3.0;
            ret += (20.0 * Math.sin(y * PI) + 40.0 * Math.sin(y / 3.0 * PI)) * 2.0 / 3.0;
            ret += (160.0 * Math.sin(y / 12.0 * PI) + 320 * Math.sin(y * PI / 30.0)) * 2.0 / 3.0;
            return ret;
        };

        const transformLon = (x: number, y: number) => {
            let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
            ret += (20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0 / 3.0;
            ret += (20.0 * Math.sin(x * PI) + 40.0 * Math.sin(x / 3.0 * PI)) * 2.0 / 3.0;
            ret += (150.0 * Math.sin(x / 12.0 * PI) + 300.0 * Math.sin(x / 30.0 * PI)) * 2.0 / 3.0;
            return ret;
        };

        const wgs2gcj = (lng: number, lat: number): [number, number] => {
            if (lng < 103.0 || lng > 115.0 || lat < 29.0 || lat > 39.0) {
                return [lng, lat];
            }
            let dLat = transformLat(lng - 105.0, lat - 35.0);
            let dLon = transformLon(lng - 105.0, lat - 35.0);
            const radLat = lat / 180.0 * PI;
            let magic = Math.sin(radLat);
            magic = 1 - ee * magic * magic;
            const sqrtMagic = Math.sqrt(magic);
            dLat = (dLat * 180.0) / ((a * (1 - ee)) / (magic * sqrtMagic) * PI);
            dLon = (dLon * 180.0) / (a / sqrtMagic * Math.cos(radLat) * PI);
            return [lng + dLon, lat + dLat];
        };

        const newData = JSON.parse(JSON.stringify(geojson));

        if (newData.type === 'FeatureCollection') {
            for (const feature of newData.features) {
                if (feature.geometry && feature.geometry.coordinates) {
                    const traverse = (arr: any[]) => {
                        if (arr.length >= 2 && typeof arr[0] === 'number') {
                            const [lng, lat] = wgs2gcj(arr[0], arr[1]);
                            arr[0] = lng;
                            arr[1] = lat;
                        } else {
                            arr.forEach(item => traverse(item));
                        }
                    };
                    traverse(feature.geometry.coordinates);
                }
            }
        }
        return newData;
    }

    /** Render-only curves; the original GeoJSON remains the geography source. */
    private static smoothGeometry(geojson: any): any {
        if (!geojson) return geojson;
        const newData = JSON.parse(JSON.stringify(geojson));

        if (newData.type === 'FeatureCollection' && Array.isArray(newData.features)) {
            for (const feature of newData.features) {
                if (feature.geometry && feature.geometry.coordinates) {
                    const geomType = feature.geometry.type;
                    if (geomType === 'LineString') {
                        feature.geometry.coordinates = smoothRiverLine(feature.geometry.coordinates);
                    } else if (geomType === 'MultiLineString') {
                        feature.geometry.coordinates = feature.geometry.coordinates.map((line: any) => smoothRiverLine(line));
                    }
                }
            }
        }
        return newData;
    }
}

/**
 * 🔴 [2026-11-10 主人令「平时战略地图移动，掉帧优化」] 河流 SVG 渲染器：镜头只是平移、视口还在上次画好的范围里时，不重做。
 *
 * Leaflet 的渲染器挂在 `moveend` 上，每次都重算范围、挪 SVG 容器、给**每一条**河流路径重新裁剪并重设 `d` 属性。
 * 跟拍时 moveend 约每 100ms 一次：有头浏览器实测 6 秒内河流路径属性被改 4400 次、SVG 资源失效 3300 次，
 * 主人局落盘里这个监听器平均 2.9ms/次、最长 132ms。
 * 渲染器本来就比视口大一圈（padding，默认上下左右各 10%），视口没走出这一圈时已画好的内容完全够用。
 * 这里只在「缩放级别没变、像素原点没变、视口仍在已画范围内」时跳过；走出范围 / 缩放 / 重置视图照常整套重做。
 * DEV 对照：`window.__riverNoPanSkip = true` 退回每次都重做。
 */
function installRendererPanSkip(map: L.Map, pane: string): void {
    type R = { _update: () => void; _bounds?: L.Bounds; _zoom?: number; _map?: L.Map; __panSkip?: boolean };
    const r = (map as unknown as { _paneRenderers?: Record<string, R> })._paneRenderers?.[pane];
    if (!r || r.__panSkip || typeof r._update !== 'function') return;
    r.__panSkip = true;
    const orig = r._update;
    let origin: L.Point | null = null;
    r._update = function (this: R): void {
        const m = this._map;
        const off = import.meta.env.DEV && (window as unknown as { __riverNoPanSkip?: boolean }).__riverNoPanSkip;
        if (!off && m && this._bounds && origin && this._zoom === m.getZoom()
            && !(m as unknown as { _animatingZoom?: boolean })._animatingZoom) {
            const po = m.getPixelOrigin();
            if (po.x === origin.x && po.y === origin.y) {
                const tl = m.containerPointToLayerPoint([0, 0]);
                const br = tl.add(m.getSize());
                const b = this._bounds;
                if (b.min && b.max && tl.x >= b.min.x && tl.y >= b.min.y && br.x <= b.max.x && br.y <= b.max.y) return;
            }
        }
        orig.call(this);
        if (m) origin = m.getPixelOrigin();
    };
    // 渲染器上图时已经把**原来的** _update 登记给了 moveend（getEvents 当时取的引用），
    // 只换实例属性不够，得把监听也换成新函数；之后下图 / 再上图走 getEvents，拿到的就是新函数。
    map.off('moveend', orig, r);
    map.on('moveend', r._update, r);
}
