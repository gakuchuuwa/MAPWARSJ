import type { AtlasCity } from './WorldAtlas';

type Point = { x: number; y: number };
type Rgb = readonly [number, number, number];

export type FactionStyleKind = 'dark' | 'light' | 'chromatic';

export type FactionAtlasStyle = {
    kind: FactionStyleKind;
    h: number;
    sFill: number;
    lFill: number;
    origL: number;
    fillAlpha: number;
    fillRgb: Rgb;
    fillHex: string;
    borderRgb: Rgb;
    labelHex: string;
    dotHex: string;
    hatch: boolean;
};

export type NamedArea = Point & {
    city: AtlasCity;
    areaPx: number;
    style: FactionAtlasStyle;
    snapped: boolean;
};

const MASK_W = 4096, MASK_H = 2048;

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
    const rn = r / 255, gn = g / 255, bn = b / 255;
    const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
    const l = (max + min) / 2;
    if (max === min) return [0, 0, l];
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h = 0;
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): Rgb {
    const hn = ((h % 360) + 360) % 360;
    if (s <= 0) {
        const v = Math.round(clamp(l, 0, 1) * 255);
        return [v, v, v];
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hue2rgb = (t: number) => {
        let tn = t;
        if (tn < 0) tn += 1;
        if (tn > 1) tn -= 1;
        if (tn < 1 / 6) return p + (q - p) * 6 * tn;
        if (tn < 1 / 2) return q;
        if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
        return p;
    };
    const hk = hn / 360;
    return [
        Math.round(clamp(hue2rgb(hk + 1 / 3), 0, 1) * 255),
        Math.round(clamp(hue2rgb(hk), 0, 1) * 255),
        Math.round(clamp(hue2rgb(hk - 1 / 3), 0, 1) * 255),
    ];
}

function rgbToHex(rgb: Rgb): string {
    return '#' + rgb.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
}

function hueDistance(a: number, b: number): number {
    const d = Math.abs(((a - b) % 360 + 360) % 360);
    return Math.min(d, 360 - d);
}

function buildChromaticStyle(
    h: number, sFill: number, lFill: number, origL: number, hatch: boolean,
): FactionAtlasStyle {
    const fillRgb = hslToRgb(h, sFill, lFill);
    const rawBorder = hslToRgb(h, Math.min(0.66, sFill + 0.08), Math.max(0.24, lFill - 0.14));
    const borderRgb: Rgb = [
        Math.round(rawBorder[0] * 0.55 + 35 * 0.45),
        Math.round(rawBorder[1] * 0.55 + 27 * 0.45),
        Math.round(rawBorder[2] * 0.55 + 19 * 0.45),
    ];
    const labelRgb = hslToRgb(h, clamp(sFill * 0.90, 0.12, 0.46), clamp(lFill * 0.42, 0.14, 0.22));
    const dotRgb = hslToRgb(h, clamp(sFill + 0.08, 0.28, 0.58), clamp(lFill, 0.34, 0.52));
    return {
        kind: 'chromatic',
        h,
        sFill,
        lFill,
        origL,
        fillAlpha: 0.46,
        fillRgb,
        fillHex: rgbToHex(fillRgb),
        borderRgb,
        labelHex: rgbToHex(labelRgb),
        dotHex: rgbToHex(dotRgb),
        hatch,
    };
}

/** 全部势力共用的 HSL 色彩转换规则：保留色相身份，压缩荧光饱和度，妥善处理尚黑与尚白。 */
export function computeBaseAtlasStyle(color: string): FactionAtlasStyle {
    const hex = /^#[\da-f]{6}$/i.test(color) ? color : '#8f8574';
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const [h, s, l] = rgbToHsl(r, g, b);
    const chroma = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;

    if (s < 0.14 && l < 0.28) {
        const hUse = s < 0.03 ? 34 : h;
        const sFill = clamp(s, 0.05, 0.12);
        const lFill = 0.24 + (l / 0.28) * 0.08;
        const fillRgb = hslToRgb(hUse, sFill, lFill);
        return {
            kind: 'dark',
            h: hUse,
            sFill,
            lFill,
            origL: l,
            fillAlpha: 0.44,
            fillRgb,
            fillHex: rgbToHex(fillRgb),
            borderRgb: hslToRgb(hUse, clamp(sFill, 0.06, 0.14), 0.16),
            labelHex: '#181613',
            dotHex: '#3a3632',
            hatch: false,
        };
    }

    if (chroma < 0.12 && l > 0.72) {
        const hUse = 210;
        const sFill = 0.14;
        const lFill = 0.95;
        const fillRgb = hslToRgb(hUse, sFill, lFill);
        return {
            kind: 'light',
            h: hUse,
            sFill,
            lFill,
            origL: l,
            fillAlpha: 0.26,
            fillRgb,
            fillHex: rgbToHex(fillRgb),
            borderRgb: hslToRgb(215, 0.18, 0.32),
            labelHex: '#2b2824',
            dotHex: '#eaeef2',
            hatch: true,
        };
    }

    const sFill = 0.42 + 0.24 * Math.pow(Math.min(1, s / 0.85), 0.75);
    const lFill = 0.38 + clamp((l - 0.14) / 0.58, 0, 1) * 0.20;
    return buildChromaticStyle(h, sFill, lFill, l, false);
}

/** 供战事卡片攻守色条复用的历史地图集校准色。 */
export function atlasTint(color: string): string {
    return computeBaseAtlasStyle(color).fillHex;
}

/** 按当前年份/格局自动识别地理相邻且色相接近（ΔH ≤ 48°）的势力，分配明度阶梯与铜版斜纹。 */
export function resolveRevisionStyles(cities: AtlasCity[]): Map<string, FactionAtlasStyle> {
    const styles = new Map<string, FactionAtlasStyle>();
    const byFaction = new Map<string, AtlasCity[]>();
    const buckets = new Map<string, AtlasCity[]>();

    for (const city of cities) {
        if (!city.factionId || city.factionId === 'panshu') continue;
        let list = byFaction.get(city.factionId);
        if (!list) {
            list = [];
            byFaction.set(city.factionId, list);
            styles.set(city.factionId, computeBaseAtlasStyle(city.color));
        }
        list.push(city);
        const cellLat = Math.floor((city.lat + 90) / 5);
        const cellLng = Math.floor((city.lng + 180) / 5);
        const key = `${cellLat},${cellLng}`;
        let bucket = buckets.get(key);
        if (!bucket) { bucket = []; buckets.set(key, bucket); }
        bucket.push(city);
    }

    const adj = new Map<string, Set<string>>();
    const addEdge = (a: string, b: string) => {
        let sa = adj.get(a);
        if (!sa) { sa = new Set(); adj.set(a, sa); }
        sa.add(b);
        let sb = adj.get(b);
        if (!sb) { sb = new Set(); adj.set(b, sb); }
        sb.add(a);
    };

    const maxDistSq = 520 * 520;
    for (const [fid, list] of byFaction) {
        const styleA = styles.get(fid)!;
        if (styleA.kind !== 'chromatic') continue;
        for (const a of list) {
            const cLat = Math.floor((a.lat + 90) / 5);
            const cLng = Math.floor((a.lng + 180) / 5);
            for (let dLat = -1; dLat <= 1; dLat++) {
                for (let dLng = -1; dLng <= 1; dLng++) {
                    const neighborBucket = buckets.get(`${cLat + dLat},${cLng + dLng}`);
                    if (!neighborBucket) continue;
                    for (const b of neighborBucket) {
                        const fidB = b.factionId;
                        if (!fidB || fidB === fid || fidB === 'panshu') continue;
                        if (adj.get(fid)?.has(fidB)) continue;
                        const styleB = styles.get(fidB);
                        if (!styleB || styleB.kind !== 'chromatic') continue;
                        if (hueDistance(styleA.h, styleB.h) > 48) continue;
                        let dLngDeg = Math.abs(a.lng - b.lng);
                        if (dLngDeg > 180) dLngDeg = 360 - dLngDeg;
                        const avgLatRad = ((a.lat + b.lat) * 0.5) * Math.PI / 180;
                        const dy = (a.lat - b.lat) * 111.32;
                        const dx = dLngDeg * 111.32 * Math.cos(avgLatRad);
                        if (dx * dx + dy * dy <= maxDistSq) addEdge(fid, fidB);
                    }
                }
            }
        }
    }

    const visited = new Set<string>();
    for (const fid of adj.keys()) {
        if (visited.has(fid)) continue;
        const component: string[] = [];
        const queue = [fid];
        visited.add(fid);
        while (queue.length) {
            const cur = queue.shift()!;
            component.push(cur);
            for (const nxt of adj.get(cur) ?? []) {
                if (!visited.has(nxt)) {
                    visited.add(nxt);
                    queue.push(nxt);
                }
            }
        }
        if (component.length < 2) continue;
        component.sort((a, b) => {
            const diff = styles.get(a)!.origL - styles.get(b)!.origL;
            return Math.abs(diff) > 1e-4 ? diff : a.localeCompare(b);
        });

        component.forEach((id, idx) => {
            const base = styles.get(id)!;
            let lShift = 0, sShift = 0, hatch = false;
            if (component.length === 2) {
                if (idx === 0) { lShift = -0.07; hatch = false; }
                else { lShift = 0.08; hatch = true; }
            } else {
                const mod = idx % 3;
                if (mod === 0) { lShift = -0.08; sShift = 0.03; hatch = false; }
                else if (mod === 1) { lShift = 0.00; sShift = -0.02; hatch = true; }
                else { lShift = 0.10; sShift = -0.04; hatch = false; }
            }
            const lFill = clamp(base.lFill + lShift, 0.30, 0.64);
            const sFill = clamp(base.sFill + sShift, 0.38, 0.68);
            styles.set(id, buildChromaticStyle(base.h, sFill, lFill, base.origL, hatch));
        });
    }

    return styles;
}

function blendOver(pixels: Uint8ClampedArray, offset: number, rgb: Rgb, alpha: number): void {
    const dstA = pixels[offset + 3] / 255;
    if (dstA <= 0) {
        pixels[offset] = rgb[0];
        pixels[offset + 1] = rgb[1];
        pixels[offset + 2] = rgb[2];
        pixels[offset + 3] = alpha;
        return;
    }
    const srcA = alpha / 255;
    const outA = srcA + dstA * (1 - srcA);
    if (outA <= 0) return;
    pixels[offset] = Math.round((rgb[0] * srcA + pixels[offset] * dstA * (1 - srcA)) / outA);
    pixels[offset + 1] = Math.round((rgb[1] * srcA + pixels[offset + 1] * dstA * (1 - srcA)) / outA);
    pixels[offset + 2] = Math.round((rgb[2] * srcA + pixels[offset + 2] * dstA * (1 - srcA)) / outA);
    pixels[offset + 3] = Math.round(outA * 255);
}

function hash2(ix: number, iy: number): number {
    let n = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483647.5 - 1;
}

function geoNoise(x: number, y: number): number {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const n00 = hash2(xi, yi);
    const n10 = hash2(xi + 1, yi);
    const n01 = hash2(xi, yi + 1);
    const n11 = hash2(xi + 1, yi + 1);
    const nx0 = n00 + (n10 - n00) * u;
    const nx1 = n01 + (n11 - n01) * u;
    return nx0 + (nx1 - nx0) * v;
}

export type DistributionGrid = {
    ownerGrid: Int32Array;
    ownerVal: Float32Array;
    factionIds: string[];
};

/** 屏幕上的邻近据点分布：有机势场融合 + 经纬度曲线扰动 + 严格单侧量化细边线 + 聚焦高亮 + 超大帝国分段标名。 */
export function distribution(
    cities: AtlasCity[],
    styles: Map<string, FactionAtlasStyle>,
    project: (c: AtlasCity) => Point,
    origin: Point,
    world: number,
    w: number,
    h: number,
    step: number,
    land: Uint8Array,
    multiplyPixels: Uint8ClampedArray,
    lightColorPixels: Uint8ClampedArray,
    overlayPixels: Uint8ClampedArray,
    focusFactions?: ReadonlySet<string> | null,
    outGrid?: DistributionGrid,
): NamedArea[] {
    // 海陆掩膜双线性取样、噪声按连续经度取：原来按掩膜格（约 10km）取整，拉近后海岸和横向国界成台阶方块
    const col0 = new Int32Array(w), col1 = new Int32Array(w);
    const colT = new Float32Array(w), colLng = new Float32Array(w);
    for (let i = 0; i < w; i++) {
        const u = ((i + 0.5) * step - origin.x) / world + 0.5;
        const uf = u - Math.floor(u);
        colLng[i] = (uf - 0.5) * 360;
        const fx = uf * MASK_W - 0.5;
        const x0 = Math.floor(fx);
        colT[i] = fx - x0;
        col0[i] = (x0 + MASK_W) % MASK_W;
        col1[i] = (x0 + 1) % MASK_W;
    }

    const total = w * h;
    const isLand = new Uint8Array(total);
    const warpX = new Float32Array(total);
    const warpY = new Float32Array(total);
    for (let j = 0; j < h; j++) {
        const yNorm = ((j + 0.5) * step - origin.y) / world;
        if (Math.abs(yNorm) > 0.5) continue;
        const latRad = Math.atan(Math.sinh(-2 * Math.PI * yNorm));
        const lat = latRad * 180 / Math.PI;
        const fy = (0.5 - latRad / Math.PI) * MASK_H - 0.5;
        const y0 = Math.max(0, Math.floor(fy));
        const y1 = Math.min(MASK_H - 1, y0 + 1);
        const ty = Math.min(1, Math.max(0, fy - y0));
        const r0 = y0 * MASK_W, r1 = y1 * MASK_W;
        for (let i = 0; i < w; i++) {
            const k = j * w + i;
            const tx = colT[i];
            const top = land[r0 + col0[i]] * (1 - tx) + land[r0 + col1[i]] * tx;
            const bot = land[r1 + col0[i]] * (1 - tx) + land[r1 + col1[i]] * tx;
            if (top * (1 - ty) + bot * ty < 128) continue;
            isLand[k] = 1;
            const lng = colLng[i];
            warpX[k] = 0.68 * geoNoise(lng * 0.58, lat * 0.58) + 0.32 * geoNoise(lng * 1.48 + 17.3, lat * 1.48 - 9.1);
            warpY[k] = 0.68 * geoNoise(lng * 0.58 + 31.7, lat * 0.58 + 12.4) + 0.32 * geoNoise(lng * 1.48 - 5.2, lat * 1.48 + 23.8);
        }
    }

    const points = cities.map(project);
    const factionIds: string[] = [];
    const factionIndex = new Map<string, number>();
    const factionCityIdx: number[][] = [];
    const unownedIdx: number[] = [];

    cities.forEach((city, idx) => {
        const fidStr = city.factionId && city.factionId !== 'panshu' ? city.factionId : undefined;
        if (!fidStr) {
            unownedIdx.push(idx);
            return;
        }
        let fid = factionIndex.get(fidStr);
        if (fid === undefined) {
            fid = factionIds.length;
            factionIds.push(fidStr);
            factionIndex.set(fidStr, fid);
            factionCityIdx.push([]);
        }
        factionCityIdx[fid].push(idx);
    });

    const bestFid = new Int32Array(total).fill(-1);
    const bestVal = new Float32Array(total);
    const fField = new Float32Array(total);
    const span = world / step;

    const accumulateGroup = (indices: number[], fid: number) => {
        if (!indices.length) return;
        let boxL = w, boxR = -1, boxT = h, boxB = -1;
        for (const idx of indices) {
            const city = cities[idx];
            const point = points[idx];
            const radius = world * 2.65 / (360 * step * Math.max(0.2, Math.cos(city.lat * Math.PI / 180)));
            const pad = radius * 1.32;
            const cy = point.y / step - 0.5;
            if (cy + pad < 0 || cy - pad >= h) continue;
            const base = point.x / step - 0.5;
            const invR2 = 1 / (radius * radius);
            const top = Math.max(0, Math.ceil(cy - pad));
            const bottom = Math.min(h - 1, Math.floor(cy + pad));
            for (let cx = base - span; cx <= base + span; cx += span) {
                if (cx + pad < 0 || cx - pad >= w) continue;
                const left = Math.max(0, Math.ceil(cx - pad));
                const right = Math.min(w - 1, Math.floor(cx + pad));
                if (left > right || top > bottom) continue;
                if (left < boxL) boxL = left;
                if (right > boxR) boxR = right;
                if (top < boxT) boxT = top;
                if (bottom > boxB) boxB = bottom;
                for (let j = top; j <= bottom; j++) {
                    const dy0 = j - cy;
                    for (let i = left; i <= right; i++) {
                        const k = j * w + i;
                        if (!isLand[k]) continue;
                        const dx0 = i - cx;
                        const r2raw = (dx0 * dx0 + dy0 * dy0) * invR2;
                        if (r2raw > 1.74) continue;
                        const att = r2raw >= 0.14 ? 1 : r2raw / 0.14;
                        const wAmp = radius * 0.28 * att;
                        const dx = dx0 + warpX[k] * wAmp;
                        const dy = dy0 + warpY[k] * wAmp;
                        const r2 = (dx * dx + dy * dy) * invR2;
                        if (r2 >= 1) continue;
                        const t = 1 - r2;
                        const wVal = t * t * t;
                        if (wVal > fField[k]) fField[k] = wVal;
                    }
                }
            }
        }
        if (boxL > boxR || boxT > boxB) return;
        for (let j = boxT; j <= boxB; j++) {
            for (let i = boxL; i <= boxR; i++) {
                const k = j * w + i;
                const v = fField[k];
                if (v <= 0) continue;
                fField[k] = 0;
                if (v > bestVal[k]) {
                    bestVal[k] = v;
                    bestFid[k] = fid;
                }
            }
        }
    };

    for (let fid = 0; fid < factionIds.length; fid++) {
        accumulateGroup(factionCityIdx[fid], fid);
    }
    accumulateGroup(unownedIdx, -2);

    const factionStyles: FactionAtlasStyle[] = factionIds.map(id => styles.get(id)!);
    const repCity: (AtlasCity | undefined)[] = new Array(factionIds.length);
    for (let fid = 0; fid < factionIds.length; fid++) {
        for (const idx of factionCityIdx[fid]) {
            if (cities[idx].faction) { repCity[fid] = cities[idx]; break; }
        }
    }
    const sumX = new Float64Array(factionIds.length);
    const sumY = new Float64Array(factionIds.length);
    const countPx = new Uint32Array(factionIds.length);
    const hasFocus = Boolean(focusFactions && focusFactions.size > 0);
    const isFocused = new Uint8Array(factionIds.length);
    if (hasFocus) {
        for (let fid = 0; fid < factionIds.length; fid++) {
            if (focusFactions!.has(factionIds[fid])) isFocused[fid] = 1;
        }
    }
    const focusBorderRgb: Rgb = [245, 214, 138];

    for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
            const k = j * w + i;
            if (!isLand[k]) continue;
            const fid = bestFid[k];
            const v1 = bestVal[k];
            if (fid < 0 || v1 <= 0.03) continue;
            const style = factionStyles[fid];
            const u = clamp((v1 - 0.03) / 0.16, 0, 1);
            const decay = Math.pow(u * u * (3 - 2 * u), 0.85);
            const focused = isFocused[fid] === 1;
            const alphaMult = !hasFocus ? 1 : focused ? 1.12 : 0.38;
            const borderMult = !hasFocus ? 1 : focused ? 1.15 : 0.45;

            if (v1 >= 0.06) {
                const px = (i + 0.5) * step;
                const py = (j + 0.5) * step;
                countPx[fid]++;
                sumX[fid] += px;
                sumY[fid] += py;
            }

            const a = 4 * k;
            if (style.kind === 'light') {
                const colorStrength = !hasFocus ? 0.88 : focused ? 0.92 : 0.42;
                lightColorPixels[a] = style.fillRgb[0];
                lightColorPixels[a + 1] = style.fillRgb[1];
                lightColorPixels[a + 2] = style.fillRgb[2];
                lightColorPixels[a + 3] = Math.round(colorStrength * 255 * decay);

                let r = 247, g = 249, b = 252;
                let alpha = Math.min(200, Math.round(style.fillAlpha * 255 * decay * alphaMult));
                if (style.hatch && ((i + j) % 8 === 0)) {
                    r = Math.round(r * 0.88);
                    g = Math.round(g * 0.88);
                    b = Math.round(b * 0.88);
                    alpha = Math.min(180, alpha + Math.round(24 * decay * alphaMult));
                }
                overlayPixels[a] = r;
                overlayPixels[a + 1] = g;
                overlayPixels[a + 2] = b;
                overlayPixels[a + 3] = alpha;
            } else {
                const isHatchLine = style.hatch && ((i + j) % 7 === 0);
                let r = style.fillRgb[0], g = style.fillRgb[1], b = style.fillRgb[2];
                let alpha = Math.min(220, Math.round(style.fillAlpha * 255 * decay * alphaMult));
                if (isHatchLine) {
                    r = Math.round(r * 0.85);
                    g = Math.round(g * 0.85);
                    b = Math.round(b * 0.85);
                    alpha = Math.min(200, Math.round((style.fillAlpha * 255 + 34) * decay * alphaMult));
                }
                multiplyPixels[a] = r;
                multiplyPixels[a + 1] = g;
                multiplyPixels[a + 2] = b;
                multiplyPixels[a + 3] = alpha;
            }

            if (focused) {
                const touchesOutside =
                    (i + 1 >= w || isLand[k + 1] !== 1 || bestFid[k + 1] !== fid || bestVal[k + 1] <= 0.03) ||
                    (i - 1 < 0 || isLand[k - 1] !== 1 || bestFid[k - 1] !== fid || bestVal[k - 1] <= 0.03) ||
                    (j + 1 >= h || isLand[k + w] !== 1 || bestFid[k + w] !== fid || bestVal[k + w] <= 0.03) ||
                    (j - 1 < 0 || isLand[k - w] !== 1 || bestFid[k - w] !== fid || bestVal[k - w] <= 0.03);
                if (touchesOutside) {
                    const focusAlpha = Math.round(205 * Math.min(1, decay * 1.35));
                    if (focusAlpha > 0) blendOver(overlayPixels, a, focusBorderRgb, focusAlpha);
                }
            }

            const diffR = i + 1 < w && isLand[k + 1] === 1 && bestFid[k + 1] >= 0 && bestFid[k + 1] !== fid && bestVal[k + 1] > 0.03;
            const diffD = j + 1 < h && isLand[k + w] === 1 && bestFid[k + w] >= 0 && bestFid[k + w] !== fid && bestVal[k + w] > 0.03;
            if (diffR || diffD) {
                const edgeFade = Math.min(1, decay * 1.3);
                const edgeAlpha = Math.min(210, Math.round(150 * edgeFade * borderMult));
                if (edgeAlpha > 0) {
                    blendOver(overlayPixels, a, style.borderRgb, edgeAlpha);
                }
            } else if (style.kind === 'light') {
                const touchesEmptyLand =
                    (i + 1 < w && isLand[k + 1] === 1 && (bestFid[k + 1] < 0 || bestVal[k + 1] <= 0.03)) ||
                    (i > 0 && isLand[k - 1] === 1 && (bestFid[k - 1] < 0 || bestVal[k - 1] <= 0.03)) ||
                    (j + 1 < h && isLand[k + w] === 1 && (bestFid[k + w] < 0 || bestVal[k + w] <= 0.03)) ||
                    (j > 0 && isLand[k - w] === 1 && (bestFid[k - w] < 0 || bestVal[k - w] <= 0.03));
                if (touchesEmptyLand) {
                    const edgeAlpha = Math.round(92 * Math.min(1, decay * 1.4) * borderMult);
                    if (edgeAlpha > 0) blendOver(overlayPixels, a, style.borderRgb, edgeAlpha);
                }
            }
        }
    }

    if (outGrid) {
        outGrid.ownerGrid = bestFid;
        outGrid.ownerVal = bestVal;
        outGrid.factionIds = factionIds;
    }

    const pushAreaLabel = (fid: number, cx: number, cy: number, areaPx: number, city: AtlasCity, out: NamedArea[]) => {
        const gi = Math.round(cx / step - 0.5);
        const gj = Math.round(cy / step - 0.5);
        if (gi >= 0 && gi < w && gj >= 0 && gj < h && bestFid[gj * w + gi] === fid) {
            out.push({ x: cx, y: cy, areaPx, city, style: factionStyles[fid], snapped: false });
            return;
        }
        let best = Infinity, bx = cx, by = cy, bestCity = city;
        for (const idx of factionCityIdx[fid]) {
            const p = points[idx];
            if (p.x < 0 || p.x >= w * step || p.y < 0 || p.y >= h * step) continue;
            const d = (p.x - cx) ** 2 + (p.y - cy) ** 2;
            if (d < best) { best = d; bx = p.x; by = p.y; bestCity = cities[idx]; }
        }
        out.push({ x: bx, y: by, areaPx, city: bestCity, style: factionStyles[fid], snapped: true });
    };

    const names: NamedArea[] = [];
    for (let fid = 0; fid < factionIds.length; fid++) {
        const count = countPx[fid];
        const areaPx = count * step * step;
        const city = repCity[fid];
        if (!count || areaPx < 550 || !city) continue;

        pushAreaLabel(fid, sumX[fid] / count, sumY[fid] / count, areaPx, city, names);
    }
    return names.sort((a, b) => b.areaPx - a.areaPx);
}

export class WorldAtlasInfluence {
    private multiplySurface = document.createElement('canvas');
    private lightColorSurface = document.createElement('canvas');
    private overlaySurface = document.createElement('canvas');
    private land?: Uint8Array;
    private key = '';
    private styleRevision = -1;
    private styles = new Map<string, FactionAtlasStyle>();
    private names: NamedArea[] = [];
    private ownerGrid?: Int32Array;
    private ownerVal?: Float32Array;
    private factionIds: string[] = [];
    private cachedWorld = 0;
    private cachedOriginX = 0;
    private cachedOriginY = 0;
    private cachedStep = 2;
    private cachedW = 0;
    private cachedH = 0;
    private cachedWidth = 0;
    private cachedHeight = 0;
    private cachedRevision = -1;
    private cachedFocusKey = '';

    constructor(mask: Promise<ImageBitmap>, redraw: () => void) {
        mask.then(bitmap => {
            const cv = document.createElement('canvas');
            cv.width = MASK_W; cv.height = MASK_H;
            const c = cv.getContext('2d')!;
            c.drawImage(bitmap, 0, 0, MASK_W, MASK_H);
            const rgba = c.getImageData(0, 0, MASK_W, MASK_H).data;
            this.land = new Uint8Array(MASK_W * MASK_H);
            for (let i = 0; i < this.land.length; i++) this.land[i] = rgba[i * 4];
            redraw();
        }).catch(() => { /* 缺海陆数据时仅显示已有据点，不能向海域填色。 */ });
    }

    getStyle(factionId?: string, fallbackColor?: string): FactionAtlasStyle {
        if (factionId) {
            const hit = this.styles.get(factionId);
            if (hit) return hit;
        }
        return computeBaseAtlasStyle(fallbackColor ?? '#8f8574');
    }

    /** O(1) 点选势力拾取：根据屏幕坐标与当前投影原点返回所属势力 ID。 */
    pickFactionAt(x: number, y: number, origin: Point): string | undefined {
        if (!this.ownerGrid || !this.ownerVal || !this.cachedStep) return undefined;
        const dx = origin.x - this.cachedOriginX;
        const dy = origin.y - this.cachedOriginY;
        const gi = Math.floor((x - dx) / this.cachedStep);
        const gj = Math.floor((y - dy) / this.cachedStep);
        if (gi < 0 || gi >= this.cachedW || gj < 0 || gj >= this.cachedH) return undefined;
        const k = gj * this.cachedW + gi;
        const fid = this.ownerGrid[k];
        if (fid >= 0 && this.ownerVal[k] > 0.03) return this.factionIds[fid];
        return undefined;
    }

    draw(
        multiplyCtx: CanvasRenderingContext2D,
        lightColorCtx: CanvasRenderingContext2D,
        overlayCtx: CanvasRenderingContext2D,
        cities: AtlasCity[],
        project: (c: AtlasCity) => Point,
        origin: Point,
        world: number,
        width: number,
        height: number,
        revision: number,
        focusFactions?: ReadonlySet<string> | null,
        deferRecompute = false,
    ): NamedArea[] {
        if (revision !== this.styleRevision) {
            this.styles = resolveRevisionStyles(cities);
            this.styleRevision = revision;
        }
        if (!this.land) return [];
        const focusKey = focusFactions && focusFactions.size ? Array.from(focusFactions).sort().join(',') : '';

        if (
            deferRecompute &&
            this.key !== '' &&
            world === this.cachedWorld &&
            revision === this.cachedRevision &&
            width === this.cachedWidth &&
            height === this.cachedHeight &&
            focusKey === this.cachedFocusKey
        ) {
            const dx = origin.x - this.cachedOriginX;
            const dy = origin.y - this.cachedOriginY;
            const sw = this.cachedW * this.cachedStep;
            const sh = this.cachedH * this.cachedStep;
            const blit = (ctx: CanvasRenderingContext2D, surface: HTMLCanvasElement) => {
                ctx.drawImage(surface, dx, dy, sw, sh);
                if (dx > 0) ctx.drawImage(surface, dx - world, dy, sw, sh);
                else if (dx < 0) ctx.drawImage(surface, dx + world, dy, sw, sh);
            };
            blit(multiplyCtx, this.multiplySurface);
            blit(lightColorCtx, this.lightColorSurface);
            blit(overlayCtx, this.overlaySurface);
            return this.names.map(n => ({ ...n, x: n.x + dx, y: n.y + dy }));
        }

        const key = [revision, world, origin.x, origin.y, width, height, focusKey].join('/');
        const step = Math.max(1, Math.min(2, Math.ceil(Math.sqrt(width * height / 1200000))));
        const w = Math.ceil(width / step), h = Math.ceil(height / step);
        if (key !== this.key) {
            this.multiplySurface.width = w; this.multiplySurface.height = h;
            this.lightColorSurface.width = w; this.lightColorSurface.height = h;
            this.overlaySurface.width = w; this.overlaySurface.height = h;
            const mCtx = this.multiplySurface.getContext('2d')!;
            const lCtx = this.lightColorSurface.getContext('2d')!;
            const oCtx = this.overlaySurface.getContext('2d')!;
            const mImg = mCtx.createImageData(w, h);
            const lImg = lCtx.createImageData(w, h);
            const oImg = oCtx.createImageData(w, h);
            const gridState: DistributionGrid = {
                ownerGrid: new Int32Array(0),
                ownerVal: new Float32Array(0),
                factionIds: [],
            };
            this.names = distribution(
                cities, this.styles, project, origin, world, w, h, step,
                this.land, mImg.data, lImg.data, oImg.data, focusFactions, gridState,
            );
            mCtx.putImageData(mImg, 0, 0);
            lCtx.putImageData(lImg, 0, 0);
            oCtx.putImageData(oImg, 0, 0);
            this.key = key;
            this.ownerGrid = gridState.ownerGrid;
            this.ownerVal = gridState.ownerVal;
            this.factionIds = gridState.factionIds;
            this.cachedWorld = world;
            this.cachedOriginX = origin.x;
            this.cachedOriginY = origin.y;
            this.cachedStep = step;
            this.cachedW = w;
            this.cachedH = h;
            this.cachedWidth = width;
            this.cachedHeight = height;
            this.cachedRevision = revision;
            this.cachedFocusKey = focusKey;
        }
        multiplyCtx.drawImage(this.multiplySurface, 0, 0, w * step, h * step);
        lightColorCtx.drawImage(this.lightColorSurface, 0, 0, w * step, h * step);
        overlayCtx.drawImage(this.overlaySurface, 0, 0, w * step, h * step);
        return this.names;
    }
}
