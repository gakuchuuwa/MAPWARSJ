// 城墙锚点字典 + 围墙判断（共享模块）：主游戏 TerritorySystem.ts 与测试页 _citytest.html 都 import 此文件。
// 改一处两边自动同步 —— 🔴 [2026-09-11 主人定「根治」，杜绝两处复制漂移]。

/** 确定性字符串哈希（**全项目唯一一份**）：TerritorySystem / Scene13WarLayer / 评估页 _citytest.html 共用。
 *  🔴 [2026-10-02 主人令「请把 4 种全部用上，可以增加城寨的多样性」] 由 TerritorySystem 移入本共享模块：
 *     城寨栅栏材质要按据点 id 落定，**战略地图、攻城战场、评估页必须是同一个种子同一个结果**；
 *     各写一份哈希必然漂移（本仓血训：小城石墙名单三处各判一次 → 三处不同步）。 */
let CITY_STYLE_SESSION_SEED = '';

/**
 * 🔴 [2026-10-02 主人定「不要确定随机，要每局随机」]
 * 每局随机种子：开局时由 GameApp 生成随机值注入；deHashString 把种子拼进输入，
 * 于是同一座城每一局样式都可能不同（不再按 cityId 永远固定）。
 * 未注入时为空串 → 退回按 cityId 的确定性随机（离线脚本 / 评估页 _citytest.html 不受影响、稳定预览）。
 */
export function setCityStyleSessionSeed(seed: string): void {
    CITY_STYLE_SESSION_SEED = seed;
}

export function deHashString(s: string): number {
    const input = CITY_STYLE_SESSION_SEED ? `${CITY_STYLE_SESSION_SEED}|${s}` : s;
    let h = 0;
    for (let i = 0; i < input.length; i++) h = (h * 31 + input.charCodeAt(i)) | 0;
    return h >>> 0;
}

/** 城墙/城门部件锚点（pct = anchor/box×100，widthFactor = 尺寸权重） */
export interface WallAnchor {
    pctX: number;
    pctY: number;
    widthFactor: number;
    path: string;
}

// 各类栅栏/城门部件的精准锚点百分比与尺寸权重（提取自 DE _meta.json anchor_x / anchor_y）
// 栅栏比例进一步调至 0.165x（高度约 15px），角楼与栅栏比例平衡，彻底展现村落全景通透感
// 【非草原小城/村民围栏】用 DE「硬木栅栏」HARDWOOD_WALL_PALISADE（b_scen_wall_palisade_fortified 参差尖桩丛）。
// 草原营地（YURT 大/中/小城）另用 DE「栅栏」ARCHAIC_WALL_PALISADE（见 DE_ARCHAIC_PALISADE_ANCHORS）。
export const DE_PALISADE_ANCHORS: Record<string, { pctX: number; pctY: number; widthFactor: number; path: string }> = {
    NE: {
        pctX: 53.8,
        pctY: 74.1,
        widthFactor: 0.165,
        path: '/SUCAI_BUILDING/HARDWOOD_WALL_PALISADE_NE/preview.png',
    },
    SE: {
        pctX: 56.0,
        pctY: 77.8,
        widthFactor: 0.165,
        path: '/SUCAI_BUILDING/HARDWOOD_WALL_PALISADE_SE/preview.png',
    },
    POST: {
        pctX: 60.0,
        pctY: 75.0,
        widthFactor: 0.23, // 2026-09-10 主人定：加高栅栏木垛
        path: '/SUCAI_BUILDING/HARDWOOD_WALL_PALISADE_POST/preview.png',
    },
    GATE: {
        pctX: 58.6,
        pctY: 75.9,
        widthFactor: 0.34,
        path: '/SUCAI_BUILDING/DARK_GATE_PALISADE_NE/preview.png', // 另一朝向双塔木城门（主人 2026-08-26 指定，弃正南 SE 款）
    },
};

// 🔴 [2026-09-10 主人定] 草原营地套系 1：DE 经典原木尖桩栅栏 DARK_WALL_PALISADE（b_dark_wall_palisade，垂直尖原木桩，无横梁不对称反面）
export const DE_DARK_PALISADE_ANCHORS: Record<string, { pctX: number; pctY: number; widthFactor: number; path: string }> = {
    NE: {
        pctX: 50.0,
        pctY: 72.7,
        widthFactor: 0.165,
        path: '/SUCAI_BUILDING/DARK_WALL_PALISADE_NE/preview.png',
    },
    SE: {
        pctX: 52.2,
        pctY: 72.7,
        widthFactor: 0.165,
        path: '/SUCAI_BUILDING/DARK_WALL_PALISADE_SE/preview.png',
    },
    POST: {
        pctX: 56.3,
        pctY: 75.9,
        widthFactor: 0.27, // 2026-09-10 主人定：加高栅栏木垛
        path: '/SUCAI_BUILDING/DARK_WALL_PALISADE_POST/preview.png',
    },
    GATE: {
        pctX: 58.6,
        pctY: 75.9,
        widthFactor: 0.34,
        path: '/SUCAI_BUILDING/DARK_GATE_PALISADE_NE/preview.png',
    },
};

// 🔴 [2026-09-10 主人定] 草原营地套系 2：DE 横木平切栅栏 ARCHAIC_WALL_PALISADE（b_archaic_wall_palisade，两端平切口横木加固栅栏）
export const DE_ARCHAIC_PALISADE_ANCHORS: Record<string, { pctX: number; pctY: number; widthFactor: number; path: string }> = {
    NE: {
        pctX: 60.0,
        pctY: 80.8,
        widthFactor: 0.165,
        path: '/SUCAI_BUILDING/ARCHAIC_WALL_PALISADE_NE/preview.png',
    },
    SE: {
        pctX: 60.0,
        pctY: 80.8,
        widthFactor: 0.165,
        path: '/SUCAI_BUILDING/ARCHAIC_WALL_PALISADE_SE/preview.png',
    },
    POST: {
        pctX: 60.0,
        pctY: 75.0,
        widthFactor: 0.23, // 🔴 [2026-10-20 主人令] 换用强木栅栏的垛角（保持横木平切栅栏元素，只换垛角）
        path: '/SUCAI_BUILDING/HARDWOOD_WALL_PALISADE_POST/preview.png',
    },
    GATE: {
        pctX: 56.9,
        pctY: 73.0,
        widthFactor: 0.34,
        path: '/SUCAI_BUILDING/ARCHAIC_GATE_PALISADE_NE/preview.png',
    },
};

// 篱笆部件锚点（2026-09-03 主人定：城寨像小城一样围一圈，用 DE b_scen_fence 真·编织篱笆）
export const DE_FENCE_ANCHORS: Record<string, { pctX: number; pctY: number; widthFactor: number; path: string }> = {
    NE: {
        pctX: 58.3,
        pctY: 56.7,
        widthFactor: 0.13,
        path: '/SUCAI_BUILDING/FENCE_WALL_NE/preview.png',
    },
    SE: {
        pctX: 69.4,
        pctY: 65.6,
        widthFactor: 0.13,
        path: '/SUCAI_BUILDING/FENCE_WALL_SE/preview.png',
    },
    POST: {
        pctX: 68.8,
        pctY: 58.3,
        widthFactor: 0.08,
        path: '/SUCAI_BUILDING/FENCE_WALL_POST/preview.png',
    },
    GATE: {
        pctX: 53.7,
        pctY: 59.1,
        widthFactor: 0.26,
        path: '/SUCAI_BUILDING/FENCE_GATE_NE/preview.png',
    },
    // L形转角件（DE b_scen_fence f2）：无缝连接两段篱笆，放在四角替代单柱 f4
    CORNER: {
        pctX: 54.0,
        pctY: 58.3,
        widthFactor: 0.18,
        path: '/SUCAI_BUILDING/FENCE_CORNER/preview.png',
    },
};

export type StockadeFenceKey = 'HARDWOOD' | 'DARK' | 'ARCHAIC' | 'FENCE';

/* ============================================================================
 * 🔴 城寨曲线围栏（圆城 / 八角 / 椭圆）—— 唯一一份拼法（游戏 TerritorySystem 与评估页 _citytest.html 共用）
 *
 * 主人 2026-10-01 定「围栏三件套标准」（见 AGENTS.md §三之三）：
 *   · 一共三种件：**城门 GATE / 城垛 POST / 城墙 NE|SE**（城墙只有东北、东南两朝向，各含镜像）；
 *   · **城墙朝向一变就必须有一个城垛**；
 *   · **城门两边必须接城墙**（只开一扇，放在左下那条边上，正中）；
 *   · **城垛两边都必须是城墙**（两个城垛不许挨着，中间至少隔一段墙）。
 *
 * 🔴 2026-10-02 主人令「重设计下城寨的圆城，八角，椭圆」——实测病灶（真机量的）：
 *   圆城圈 105×61、八角圈 94×54，而直边形（正方/矩形）是 150×87；
 *   院里 9 栋仍按 0.32~0.42×baseSize 的圆环摆 → **圆城有 2 栋、八角有 5 栋顶到栏外**（椭圆只剩 1px 余量）。
 *   → 重设计：三个曲线形的圈**放大到与直边形同档**（圆城 144×85 / 八角 130×76 / 椭圆 150×57），
 *     件距同步放宽（1.12→1.5 格），件数仍与直边形同档（约 30~35 件），院内建筑留出 8px 以上余量。
 *   验收：`scratch/_measure_stockade_contain.mjs`（逐形制量「院内建筑全在栏内 + 最近余量」）、
 *        `scratch/verify_stockade_shape_parity.mts` 第 ⑦ 项（三件套逐条）、`scratch/_probe_stockade_game_render.mjs`。
 *
 * 「朝向一变就放城垛」的判定：沿轮廓等弧长取点 → 按走向定朝向（右上 NE／右下 SE／左下 SE 镜像／左上 NE 镜像），
 * 近水平、近竖直处（<0.3）沿用上一段朝向（否则曲线会被切成一堆碎朝向）→ 朝向变处放城垛。
 * ========================================================================== */
export type CorralXY = { x: number; y: number };
export interface StockadeRingPiece { x: number; y: number; type: 'NE' | 'SE' | 'POST' | 'GATE' | 'CORNER'; flipX?: boolean }
/** 险要 / 大城围墙件（比 `StockadeRingPiece` 多两种箭塔）。
 *  🔴 [M4 件表版 · 2026-10-11] **纯搬迁自 `TerritorySystem`**（原 `interface PalisadeGridPiece`，一字未改）——
 *     战术侧要拿「与战略地图同一份」的围墙件表，就必须直接调真函数，故与本文件同住。 */
export interface PalisadeGridPiece {
    x: number;
    y: number;
    type: 'NE' | 'SE' | 'POST' | 'GATE' | 'CORNER' | 'TOWER_AGE3' | 'TOWER_AGE4';
    /** 城门朝向（仅按格生成的墙圈用：DE 东北向 / 东南向各有一套城门素材，不靠镜像） */
    gateDir?: 'NE' | 'SE';
    /** 等轴镜像：素材只有右上(NE)/右下(SE)两种斜段，东南边/西南边须 scaleX(-1) 翻转成左下/左上段 */
    flipX?: boolean;
}

/* ── 直边形三款（正方 / 矩形 / 梯形）的拼法 ──────────────────────────────────
 * 与曲线三形一样收进共享模块：**六形制只有这一份**，游戏 / 评估页 / 围栏编辑器都调它。
 * （纯搬迁，逐行照搬原实现，不改一个数 —— 见 `scratch/_audit_stockade_page_vs_game.mjs` 逐件对账。） */

/** 绕城一圈：四角城垛 + 四条边（每边 AX−1 段）+ 中部城门（`fourGates` 时四边皆门）。
 *  小城 / 中城 / 大城 / 城寨「正方」都用它（S 不同）。 */
export function buildRingWallAndGate(baseSize: number, S: number = 5, fourGates: boolean = false, narrowGate: boolean = false): StockadeRingPiece[] {
    const stepX = baseSize * 0.075;
    const stepY = stepX * 0.58;
    const AX = 2 * S;
    const pieces: StockadeRingPiece[] = [];

    const westX = -AX * stepX;
    const eastX = AX * stepX;
    const northY = -AX * stepY;
    const southY = AX * stepY;

    // 四角木碉楼/角楼（城垛）
    pieces.push({ x: westX, y: 0, type: 'POST' });
    pieces.push({ x: 0, y: northY, type: 'POST' });
    pieces.push({ x: eastX, y: 0, type: 'POST' });
    pieces.push({ x: 0, y: southY, type: 'POST' });

    // 西北边：西角→北角（右上 = NE 段），k=S-1..S+1 让给城门（嵌墙中部）
    for (let k = 1; k < AX; k++) {
        if (narrowGate ? k === S : (k >= S - 1 && k <= S + 1)) continue;
        pieces.push({ x: westX + k * stepX, y: -k * stepY, type: 'NE' });
    }
    pieces.push({ x: westX + S * stepX, y: -S * stepY, type: 'GATE' });   // 西北墙中部城门

    // 东北边：北角→东角（右下 = SE 段），fourGates 为 true 时添加镜像城门
    for (let k = 1; k < AX; k++) {
        if (fourGates && (narrowGate ? k === S : (k >= S - 1 && k <= S + 1))) continue;
        pieces.push({ x: k * stepX, y: northY + k * stepY, type: 'SE' });
    }
    if (fourGates) {
        pieces.push({ x: S * stepX, y: northY + S * stepY, type: 'GATE', flipX: true });
    }

    // 东南边：东角→南门（左下 = SE 镜像），k=S-1..S+1 让给城门
    for (let k = 1; k < AX; k++) {
        if (narrowGate ? k === S : (k >= S - 1 && k <= S + 1)) continue;
        pieces.push({ x: eastX - k * stepX, y: k * stepY, type: 'SE', flipX: true });
    }
    pieces.push({ x: eastX - S * stepX, y: S * stepY, type: 'GATE' });    // 东南墙中部城门

    // 西南边：南门→西角（左上 = NE 镜像），fourGates 为 true 时添加镜像城门
    for (let k = 1; k < AX; k++) {
        if (fourGates && (narrowGate ? k === S : (k >= S - 1 && k <= S + 1))) continue;
        pieces.push({ x: -k * stepX, y: southY - k * stepY, type: 'NE', flipX: true });
    }
    if (fourGates) {
        pieces.push({ x: -S * stepX, y: southY - S * stepY, type: 'GATE', flipX: true });
    }

    return pieces;
}

/** 城寨「矩形围栏」：长 12 段 × 宽 8 段（3:2），两长边各一门居中，四角 L 形转角件（纯搬迁自 TerritorySystem）。 */
export function buildStockadeRectRing(baseSize: number): StockadeRingPiece[] {
    const sx = baseSize * 0.075;
    const sy = sx * 0.58;
    const L = 12, WSeg = 8;
    const P = (u: number, v: number) => ({ x: (u + v) * sx, y: (u - v) * sy });
    const P0 = P(-L / 2, -WSeg / 2);
    const P1 = P(L / 2, -WSeg / 2);
    const P2 = P(L / 2, WSeg / 2);
    const P3 = P(-L / 2, WSeg / 2);
    const cx = (P0.x + P1.x + P2.x + P3.x) / 4;
    const cy = (P0.y + P1.y + P2.y + P3.y) / 4;
    const pieces: StockadeRingPiece[] = [];
    const put = (p: CorralXY, type: StockadeRingPiece['type'], flipX?: boolean) =>
        pieces.push({ x: p.x - cx, y: p.y - cy, type, flipX: !!flipX });
    const lerp = (A: CorralXY, B: CorralXY, t: number) => ({ x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t });

    put(P0, 'CORNER'); put(P1, 'CORNER'); put(P2, 'CORNER'); put(P3, 'CORNER');

    const halfL = Math.floor(L / 2);
    for (let k = 1; k < L; k++) {
        if (k >= halfL - 1 && k <= halfL + 1) continue;
        put(lerp(P0, P1, k / L), 'SE');
    }
    put(lerp(P0, P1, halfL / L), 'GATE', true);
    for (let k = 1; k < L; k++) {
        if (k >= halfL - 1 && k <= halfL + 1) continue;
        put(lerp(P2, P3, k / L), 'NE', true);
    }
    put(lerp(P2, P3, halfL / L), 'GATE', true);
    for (let k = 1; k < WSeg; k++) put(lerp(P1, P2, k / WSeg), 'NE');
    for (let k = 1; k < WSeg; k++) put(lerp(P3, P0, k / WSeg), 'SE', true);
    return pieces;
}

/** 城寨「梯形隘口寨」：背窄前阔（背 6 段 / 前 12 段 / 两斜边各 8 段），正面长门，四角立垛（纯搬迁）。 */
export function buildStockadeTrapezoidRing(baseSize: number): StockadeRingPiece[] {
    const sx = baseSize * 0.075;
    const sy = sx * 0.58;
    const P = (u: number, v: number) => ({ x: (u + v) * sx, y: (u - v) * sy });
    const P_fl = P(-6, -4), P_fr = P(6, -4), P_br = P(3, 4), P_bl = P(-3, 4);
    const cx = (P_fl.x + P_fr.x + P_br.x + P_bl.x) / 4;
    const cy = (P_fl.y + P_fr.y + P_br.y + P_bl.y) / 4;
    const pieces: StockadeRingPiece[] = [];
    const put = (p: CorralXY, type: StockadeRingPiece['type'], flipX?: boolean) =>
        pieces.push({ x: p.x - cx, y: p.y - cy, type, flipX: !!flipX });
    const lerp = (A: CorralXY, B: CorralXY, t: number) => ({ x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t });

    put(P_fl, 'CORNER'); put(P_fr, 'CORNER'); put(P_br, 'CORNER'); put(P_bl, 'CORNER');

    const N_front = 12, halfF = Math.floor(N_front / 2);
    for (let k = 1; k < N_front; k++) {
        if (k >= halfF - 1 && k <= halfF + 1) continue;
        put(lerp(P_fl, P_fr, k / N_front), 'SE');
    }
    put(lerp(P_fl, P_fr, halfF / N_front), 'GATE', true);
    const N_back = 6;
    for (let k = 1; k < N_back; k++) put(lerp(P_br, P_bl, k / N_back), 'NE', true);
    const N_side = 8;
    for (let k = 1; k < N_side; k++) put(lerp(P_fr, P_br, k / N_side), 'NE');
    for (let k = 1; k < N_side; k++) put(lerp(P_bl, P_fl, k / N_side), 'SE', true);
    return pieces;
}

/** 城寨六形制的统一入口（🔴 游戏 / 评估页 / 围栏编辑器**只许调这一个**）。 */
export const STOCKADE_SHAPE_KEYS = ['square', 'round', 'octagon', 'rect', 'oval', 'trapezoid'] as const;
export type StockadeShapeKey = typeof STOCKADE_SHAPE_KEYS[number];
export const STOCKADE_SHAPE_LABELS: Record<StockadeShapeKey, string> = {
    square: '正方', round: '圆城', octagon: '八角', rect: '矩形围栏', oval: '椭圆山脊堡', trapezoid: '梯形隘口寨',
};
export function buildStockadeShapeRing(shape: StockadeShapeKey, baseSize: number, material?: string | null): StockadeRingPiece[] {
    switch (shape) {
        case 'square': return buildRingWallAndGate(baseSize, 5);
        case 'rect': return buildStockadeRectRing(baseSize);
        case 'trapezoid': return buildStockadeTrapezoidRing(baseSize);
        case 'round': case 'octagon': case 'oval': return buildStockadeCurveRing(shape, baseSize, material);   // 篱笆套圆城/八角 = 主人原版
    }
}

/**
 * 🔴 [2026-10-02 主人令「圆城 / 八角 / 椭圆，除了篱笆的。其他三种栅栏外围**先停用**」]
 *
 * **弧形三种（圆城 / 八角 / 椭圆）只许配「木栏篱笆」（FENCE）材质**；另外三套材质一律换成直边形制。
 *
 * 为什么（实测，见 AGENTS.md §三之三「素材走向实测」）：
 *   · 四套材质里**只有木栏篱笆那一套有 L 形转角件**（`FENCE_CORNER`），它是唯一能把拐角画圆的件；
 *   · 硬木粗桩 / 原木尖桩 / 横木平切只有 `NE` / `SE` / `POST` 三个朝向的墙片，**没有一件弧形件**，
 *     拿它们拼弧 = 斜片硬拼 → 画出来是**扇状重叠、双层木栅**（真素材试拼页 `/scratch/_wall_dir_test.html` 可复现）。
 *
 * 换法（一一对应，不改据点的其它一切）：**圆城 → 正方 · 八角 → 矩形围栏 · 椭圆 → 梯形隘口寨**。
 * 游戏（`TerritorySystem`）、评估页（`_citytest.html`）、围栏编辑器三处**都调这两个函数**，不许各写各的。
 */
export const STOCKADE_FENCE_ONLY_SHAPES = ['round', 'octagon', 'oval'] as const;
export const STOCKADE_SHAPE_FALLBACK: Record<string, StockadeShapeKey> = {
    round: 'square', octagon: 'rect', oval: 'trapezoid',
};
/** 这个形制是不是「只许配木栏篱笆」的弧形三形之一 */
export function isFenceOnlyStockadeShape(shape: string): boolean {
    return (STOCKADE_FENCE_ONLY_SHAPES as readonly string[]).includes(shape);
}
/** 按材质把形制落定：材质不是木栏篱笆（FENCE）时，弧形三形自动换成对应直边形制；其余原样返回。 */
export function resolveStockadeShapeByFence(shape: string, fenceKey: string | null | undefined): StockadeShapeKey {
    if (!isFenceOnlyStockadeShape(shape)) return shape as StockadeShapeKey;
    if (fenceKey === 'FENCE') return shape as StockadeShapeKey;
    return STOCKADE_SHAPE_FALLBACK[shape] ?? 'square';
}

/* ============================================================================
 * 🔴 [2026-10-02 主人令] **直角多边形据点样式（九种）** —— 主人过目用
 *
 * 用一组 **(u,v) 整数顶点**描述外形，边必须**平行 u 轴或 v 轴**：
 *   u = 格点方向 (1,-1)、v = 格点方向 (1,1)（屏幕上 ±30.1°）—— 这两条走向**只有它们有能无缝拼接的素材**
 *   （见本节「素材走向实测」；横竖走向没有墙片，硬拼就是扇状重叠）。
 *   换算：i = u+v, j = v-u；x = i·stepX, y = j·stepY。
 *
 * 生成规则（与现役六形制同一套：转角必有城垛、直边是城墙、一扇门开在最靠下那条边的正中）。
 * ⚠️ **每条边至少 2 格**：1 格的小凸台会让两个拐角城垛挨在一起（违「城垛不许相邻」）。
 * ⚠️ 现在**只给评估页过目**，**还没并进 `STOCKADE_SHAPE_KEYS` / 据点哈希**（等主人点头再并）。
 * ========================================================================== */
export interface StockadePolygonLayout {
    key: string;
    label: string;
    note: string;
    verts: Array<[number, number]>;
}
export const STOCKADE_POLYGON_LAYOUTS: StockadePolygonLayout[] = [
    { key: 'poly_square', label: '方城（菱形底）', note: '通用城寨基准：地面上 6×6 的方形', verts: [[0, 0], [6, 0], [6, 6], [0, 6]] },
    { key: 'poly_long', label: '长条关城（两端塔）', note: '关隘 PASS —— 卡山口、卡渡口', verts: [[0, 0], [10, 0], [10, 3], [0, 3]] },
    { key: 'poly_l', label: 'L 形寨', note: '依山傍河、地形缺一角', verts: [[0, 0], [7, 0], [7, 3], [3, 3], [3, 7], [0, 7]] },
    { key: 'poly_u', label: '凹形（U 形）寨', note: '一面靠崖 / 靠河，缺口那面本来就不用墙', verts: [[0, 0], [8, 0], [8, 8], [5, 8], [5, 4], [3, 4], [3, 8], [0, 8]] },
    { key: 'poly_mamian', label: '四面马面（中段外凸敌台）', note: '防御等级高的寨 —— 正史最常见的加筑法', verts: [[-2, 2], [-2, 6], [0, 6], [0, 8], [3, 8], [3, 10], [7, 10], [7, 8], [10, 8], [10, 6], [12, 6], [12, 2], [10, 2], [10, 0], [7, 0], [7, -2], [3, -2], [3, 0], [0, 0], [0, 2]] },
    { key: 'poly_wengcheng', label: '瓮城（门外套方框）', note: '城门防御强化，前出可夹击', verts: [[0, 0], [3, 0], [3, -2], [7, -2], [7, 0], [10, 0], [10, 5], [0, 5]] },
    { key: 'poly_stairs', label: '阶梯寨（依山逐级）', note: '山坡地形，逐级而上', verts: [[0, 0], [9, 0], [9, 3], [7, 3], [7, 5], [5, 5], [5, 7], [5, 9], [0, 9]] },
    { key: 'poly_bar', label: '长墙带中段凸台', note: '隘口长墙 + 中段敌台', verts: [[0, 0], [3, 0], [3, -2], [7, -2], [7, 0], [10, 0], [10, 2], [7, 2], [7, 4], [3, 4], [3, 2], [0, 2]] },
    { key: 'poly_t', label: 'T 形（品字联堡）', note: '大营：正面长墙 + 后凸营堡', verts: [[0, 0], [10, 0], [10, 4], [7, 4], [7, 8], [3, 8], [3, 4], [0, 4]] },
];
export const STOCKADE_POLYGON_KEYS = STOCKADE_POLYGON_LAYOUTS.map((l) => l.key);
export const getStockadePolygonLayout = (key: string): StockadePolygonLayout | undefined =>
    STOCKADE_POLYGON_LAYOUTS.find((l) => l.key === key);

/** 城门开在「最靠下那一段墙」的正中（与现役六形制同一条规律）；那一段不足 3 件就不开（两边要各留一格墙）。 */
function putStockadeFrontGate(pieces: StockadeRingPiece[]): StockadeRingPiece[] {
    const n = pieces.length;
    const runs: number[][] = [];
    let cur: number[] = [];
    for (let k = 0; k < n; k++) {
        if (pieces[k].type !== 'NE' && pieces[k].type !== 'SE') { if (cur.length) runs.push(cur); cur = []; }
        else cur.push(k);
    }
    if (cur.length) runs.push(cur);
    if (runs.length > 1 && runs[0][0] === 0 && runs[runs.length - 1][runs[runs.length - 1].length - 1] === n - 1) {
        runs[0] = runs.pop()!.concat(runs[0]);                       // 首尾同段 → 合并
    }
    let best: number[] | null = null, bestY = -Infinity;
    for (const r of runs) {
        if (r.length < 3) continue;
        const my = r.reduce((s, i) => s + (pieces[i].y + pieces[(i + 1) % n].y) / 2, 0) / r.length;
        if (my > bestY) { bestY = my; best = r; }
    }
    if (best) { const mid = best[Math.floor(best.length / 2)]; pieces[mid].type = 'GATE'; pieces[mid].flipX = false; }
    return pieces;
}

/** 直角多边形样式的成品件表（评估页 / 编辑器 / 以后并进游戏都调这一个） */
export function buildStockadePolygonRing(layoutKey: string, baseSize: number): StockadeRingPiece[] {
    const L = getStockadePolygonLayout(layoutKey);
    if (!L) return [];
    const n = L.verts.length;
    const path: Array<{ u: number; v: number; corner: boolean }> = [];
    for (let k = 0; k < n; k++) {                                    // 逐边逐格走：每段起点 = 顶点 → 城垛
        const [u0, v0] = L.verts[k], [u1, v1] = L.verts[(k + 1) % n];
        const du = Math.sign(u1 - u0), dv = Math.sign(v1 - v0);
        const steps = Math.abs(u1 - u0) + Math.abs(v1 - v0);
        for (let s = 0; s < steps; s++) path.push({ u: u0 + du * s, v: v0 + dv * s, corner: s === 0 });
    }
    const stepX = baseSize * 0.075, stepY = stepX * 0.58;
    const raw: StockadeRingPiece[] = path.map((p, k) => {
        const q = path[(k + 1) % path.length];
        const di = (q.u - p.u) + (q.v - p.v), dj = (q.v - p.v) - (q.u - p.u);   // 格步（全是斜步）
        const type: StockadeRingPiece['type'] = p.corner ? 'POST' : (di > 0 ? (dj < 0 ? 'NE' : 'SE') : (dj > 0 ? 'SE' : 'NE'));
        return { x: (p.u + p.v) * stepX, y: (p.v - p.u) * stepY, type, flipX: !(di > 0) };
    });
    // 🔴 顶点表允许随便写（例：四面马面的 u 从 -2 到 12），**成品一律按包围盒居中** ——
    //    与现役六形制一样以容器中心为原点，围栏与地面裁切才对得齐。
    const xs = raw.map((p) => p.x), ys = raw.map((p) => p.y);
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    const pieces = raw.map((p) => ({ ...p, x: p.x - cx, y: p.y - cy }));
    return putStockadeFrontGate(pieces);
}

/** 曲线围栏的三种轮廓参数（唯一一份：游戏与评估页都从这里取，地面裁切也跟着这几个数） */
export interface StockadeCurveShape {
    /** 轮廓点（px，闭合环；顺序即环的走向） */
    loop: CorralXY[];
    /** 取点步距（px）——同时决定件数 */
    step: number;
    /** 城门在「左下那条边」上的位置（0~1，0.5 = 正中） */
    gateFrac: number;
    /** 地面裁切：椭圆半轴（px） */
    clipRx: number;
    clipRy: number;
}

/** 按形制+baseSize 生成曲线围栏的轮廓参数。**游戏与评估页必须都调这一个函数。** */
export function stockadeCurveShape(shape: 'round' | 'octagon' | 'oval', baseSize: number): StockadeCurveShape {
    const sx = baseSize * 0.075;
    const sy = sx * 0.58;
    const step = sx * 1.5;           // 件距（🔴 2026-10-02：圈放大后同步放宽，件数仍与直边形同档）
    if (shape === 'round') {
        // 圆城：等轴正圆（屏幕 1.72:1 的等轴椭圆）——圈 144×85px，与正方同档
        const Rx = 9.6 * sx, Ry = 9.6 * sx * 0.58;
        const loop: CorralXY[] = [];
        for (let i = 0; i < 96; i++) { const a = (-90 + i * 3.75) * Math.PI / 180; loop.push({ x: Rx * Math.cos(a), y: Ry * Math.sin(a) }); }
        return { loop, step, gateFrac: 0.5, clipRx: Rx * 0.94, clipRy: Ry * 0.94 };
    }
    if (shape === 'octagon') {
        // 八角：世界格切角八边形（半边 H、切角 c）——圈 130×76px
        const H = 5.2, c = 1.7;
        const P = (u: number, v: number) => ({ x: u * sx, y: v * sy });
        const loop = [P(-c, c - 2 * H), P(c, c - 2 * H), P(2 * H - c, -c), P(2 * H - c, c),
            P(c, 2 * H - c), P(-c, 2 * H - c), P(-2 * H + c, c), P(-2 * H + c, -c)];
        return { loop, step, gateFrac: 0.45, clipRx: 0, clipRy: 0 };
    }
    // 椭圆：山脊长椭圆（顺山脊走，能铺 7 栋）——圈 150×57px
    const Rx = 10.0 * sx, Ry = 6.6 * sy;
    const loop: CorralXY[] = [];
    for (let i = 0; i < 96; i++) { const a = (-90 + i * 3.75) * Math.PI / 180; loop.push({ x: Rx * Math.cos(a), y: Ry * Math.sin(a) }); }
    return { loop, step, gateFrac: 0.5, clipRx: Rx * 0.94, clipRy: Ry * 0.94 };
}

/* ────────────────────────────────────────────────────────────────────────────
 * 城寨「院内建筑位」三张表 —— 🔴 **只此一份**（2026-10-03 主人令「改为 9 个」时顺手并表）
 *
 * 为什么搬到这里：游戏侧（`TerritorySystem.buildDeStockadeStackHtml`）与评估页（`public/_citytest.html`）
 *   原来**各留一份**，2026-10-03 主人令把椭圆改成 9 栋时，评估页那份没跟着改，两边就不一致了
 *   （评估页仍画 7 栋）——与 2026-10-02 曲线围栏「各留一份 → 已经漂移过一次」是同一个坑。
 *   从此：**两份都从这里 import**，改只改这一处。
 *
 * 槽位 (u,v) → 屏幕 (x,y) = ((u+v)·sx, (u−v)·sy)，其中 sx = baseSize×0.075、sy = sx×0.58。
 * 椭圆（样式五）2026-10-03 由「中 1 ＋ 环周 6 ＝ 7 栋」改成「**中 1 ＋ 前后两排各 4 ＝ 9 栋**」：
 *   取 baseSize=100（sx=7.5、sy=4.35），两排 y=±13px（q=±2.99）、每排 x=±11.5 与 ±42.5px
 *   （p=±1.53、±5.67）；九个中心都在椭圆内（(p/9.4)²+(q/6.203)² ≤ 0.60，余量 ≥6px），
 *   同排相邻栋距 31px ＞ 建筑宽 25–34px 的中位 → 不叠。
 * ──────────────────────────────────────────────────────────────────────────── */
/** 矩形围栏（样式四）：两排各 4 栋（无中心栋）＝ 8 栋 */
export const RECT_STOCKADE_SLOTS: ReadonlyArray<readonly [number, number]> = [
    [-4.0, 2.0], [-1.8, 2.4], [-3.8, -1.9], [-1.6, -1.5],
    [1.6, 1.6], [3.8, 2.0], [1.8, -2.4], [4.0, -1.9],
];
/** 椭圆山脊堡（样式五）：中心 1 ＋ 前后两排各 4 ＝ **9 栋**（2026-10-03 主人令「改为 9 个」） */
export const OVAL_STOCKADE_SLOTS: ReadonlyArray<readonly [number, number]> = [
    [2.26, -0.73], [4.33, 1.34], [0.73, -2.26], [-1.34, -4.33],
    [-0.73, 2.26], [1.34, 4.33], [-2.26, 0.73], [-4.33, -1.34],
];
/** 梯形隘口寨（样式六）：后排 3 ＋ 前排 4 ＝ 7 栋 */
export const TRAPEZOID_STOCKADE_SLOTS: ReadonlyArray<readonly [number, number]> = [
    [-2.2, 1.8], [0, 1.8], [2.2, 1.8],
    [-3.8, -1.8], [-1.3, -1.8], [1.3, -1.8], [3.8, -1.8],
];

/** 沿轮廓等弧长取点 → 按走向定朝向 → **朝向一变就放城垛** → 左下边正中开一扇门（门两边各留墙）。
 *  返回的数组**按环的顺序**排列（验收脚本据此检查相邻关系）。 */
export function corralPiecesFromLoop(loop: CorralXY[], step: number, gateFrac: number): StockadeRingPiece[] {
    const m = loop.length;
    const segLen: number[] = [];
    let total = 0;
    for (let i = 0; i < m; i++) { const a = loop[i], b = loop[(i + 1) % m]; const d = Math.hypot(b.x - a.x, b.y - a.y); segLen.push(d); total += d; }
    const n = Math.max(12, Math.round(total / step));
    const st = total / n;
    const samples: Array<CorralXY & { dx: number; dy: number; s: number }> = [];
    let seg = 0, segStart = 0;
    for (let k = 0; k < n; k++) {
        const s = k * st;
        while (seg < m - 1 && s >= segStart + segLen[seg] - 1e-9) { segStart += segLen[seg]; seg++; }
        const a = loop[seg], b = loop[(seg + 1) % m];
        const t = segLen[seg] > 0 ? (s - segStart) / segLen[seg] : 0;
        samples.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dx: b.x - a.x, dy: b.y - a.y, s });
    }
    // 朝向：0 右上(NE) 1 右下(SE) 2 左下(SE 镜像) 3 左上(NE 镜像)；近水平／近竖直（<0.3）不能定，沿用上一段
    const orient = (dx: number, dy: number): number | null => {
        const len = Math.hypot(dx, dy);
        if (len === 0 || Math.abs(dx) < 0.3 * len || Math.abs(dy) < 0.3 * len) return null;
        return dx > 0 ? (dy < 0 ? 0 : 1) : (dy > 0 ? 2 : 3);
    };
    const raw = samples.map((p) => orient(p.dx, p.dy));
    const f = raw.findIndex((v) => v !== null);
    let prev = raw[f] as number;
    const oo: number[] = new Array(n);
    for (let j = 0; j < n; j++) { const k = (f + j) % n; if (raw[k] !== null) prev = raw[k] as number; oo[k] = prev; }
    const KIND: Array<['NE' | 'SE', boolean]> = [['NE', false], ['SE', false], ['SE', true], ['NE', true]];
    let pieces: StockadeRingPiece[] = samples.map((p, k) => (oo[k] !== oo[(k - 1 + n) % n]
        ? { x: p.x, y: p.y, type: 'POST' as const, flipX: false }
        : { x: p.x, y: p.y, type: KIND[oo[k]][0], flipX: KIND[oo[k]][1] }));
    // 城门：左下（朝向 2）那一边，按 gateFrac 取位置；🔴 **门位固定占 3 个槽位**（1 扇门 + 左右各让 1 格），
    //   这样「件数」只由轮廓与件距决定，**与 baseSize 无关** —— 否则评估页（baseSize≈188）与游戏（=100）
    //   会因采样相位不同而差 1 件（实测 30/31/32 漂），两边永远对不齐。
    let first = -1, last = -1;
    for (let k = 0; k < n; k++) if (oo[k] === 2) { if (first < 0) first = k; last = k; }
    if (first >= 0) {
        const sg = samples[first].s + (samples[last].s - samples[first].s) * gateFrac;
        const pointAt = (s0: number) => {
            let acc = 0;
            for (let i = 0; i < m; i++) {
                if (s0 <= acc + segLen[i] + 1e-9) {
                    const t = segLen[i] > 0 ? (s0 - acc) / segLen[i] : 0;
                    const a = loop[i], b = loop[(i + 1) % m];
                    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
                }
                acc += segLen[i];
            }
            return { x: loop[0].x, y: loop[0].y };
        };
        // 门位：离 sg 最近的**墙件**槽位；若它左右第 2 件不是墙（是城垛/另一扇门），顺次往外挪，保证门两边接城墙
        let gi = -1;
        const isWallAt = (k: number) => { const p = pieces[((k % n) + n) % n]; return p.type === 'NE' || p.type === 'SE'; };
        let best = Infinity;
        for (let k = 0; k < n; k++) {
            if (!isWallAt(k)) continue;
            const d = Math.abs(samples[k].s - sg);
            if (d < best) {
                // 门占 k-1/k/k+1，门两侧最近的墙在 k-2 与 k+2
                let works = true;
                for (const off of [-2, 2]) if (!isWallAt(k + off)) works = false;
                if (works) { best = d; gi = k; }
            }
        }
        if (gi >= 0) {
            const gp = pointAt(samples[gi].s);
            const out: StockadeRingPiece[] = [];
            for (let k = 0; k < n; k++) {
                const off = ((k - gi) % n + n) % n;
                if (off === 0) { out.push({ x: gp.x, y: gp.y, type: 'GATE', flipX: false }); continue; }
                if (off === 1 || off === n - 1) continue;   // 门左右各让 1 格
                out.push(pieces[k]);
            }
            pieces = out;
        }
    }
    return pieces;
}

/** 🔴 [2026-10-02 主人令「AI 把我以前篱笆做的圆城、八角改坏了，只改篱笆的」] **篱笆（木栏篱笆 FENCE）这一套的圆城与八角，恢复主人 2026-09-08 手工做的原版**：
 *  圆城＝34 等分椭圆（Rx=7.0 格）、每 4 件一垛；八角＝四条直边 + 四个 3 垛过渡角（约 7.1 格）。几何逐行照原版，不套「三件套标准」。
 *  其余三套材质（硬木／原木／横木）仍走下面重设计过的拼法。 */
export function legacyFenceRoundWall(baseSize: number): StockadeRingPiece[] {
    const sx = baseSize * 0.075, sy = sx * 0.58;
    const Rx = 7.0 * sx, Ry = Rx * 0.58;
    const pieces: StockadeRingPiece[] = [];
    const N = 34;
    for (let i = 0; i < N; i++) {
        const angle = -90 + i * (360.0 / N);
        const rad = angle * Math.PI / 180;
        const x = Rx * Math.cos(rad);
        const y = Ry * Math.sin(rad);
        if (angle >= 50 && angle <= 75) {
            if (Math.abs(angle - 62.5) < 7) pieces.push({ x, y, type: 'GATE' });
            continue;
        }
        if (i % 4 === 0) pieces.push({ x, y, type: 'POST' });
        else if (angle > -90 && angle < 0) pieces.push({ x, y, type: 'SE' });
        else if (angle >= 0 && angle < 90) pieces.push({ x, y, type: 'SE', flipX: true });
        else if (angle >= 90 && angle < 180) pieces.push({ x, y, type: 'NE', flipX: true });
        else pieces.push({ x, y, type: 'NE' });
    }
    return pieces;
}

export function legacyFenceOctagonWall(baseSize: number): StockadeRingPiece[] {
    const sx = baseSize * 0.075, sy = sx * 0.58;
    const pieces: StockadeRingPiece[] = [];
    const N_seg = 5;
    for (let k = 0; k < N_seg; k++) { const t = k / (N_seg - 1); pieces.push({ x: (2.6 + t * 3.8) * sx, y: (-6.4 + t * 3.8) * sy, type: 'SE' }); }
    pieces.push({ x: 6.8 * sx, y: -1.2 * sy, type: 'POST' });
    pieces.push({ x: 7.1 * sx, y: 0, type: 'POST' });
    pieces.push({ x: 6.8 * sx, y: 1.2 * sy, type: 'POST' });
    for (let k = 0; k < N_seg; k++) {
        const t = k / (N_seg - 1);
        const x = (6.4 - t * 3.8) * sx, y = (2.6 + t * 3.8) * sy;
        if (k === 2) pieces.push({ x, y, type: 'GATE' });
        else pieces.push({ x, y, type: 'SE', flipX: true });
    }
    pieces.push({ x: 1.2 * sx, y: 6.8 * sy, type: 'POST' });
    pieces.push({ x: 0, y: 7.1 * sy, type: 'POST' });
    pieces.push({ x: -1.2 * sx, y: 6.8 * sy, type: 'POST' });
    for (let k = 0; k < N_seg; k++) { const t = k / (N_seg - 1); pieces.push({ x: (-2.6 - t * 3.8) * sx, y: (6.4 - t * 3.8) * sy, type: 'NE', flipX: true }); }
    pieces.push({ x: -6.8 * sx, y: 1.2 * sy, type: 'POST' });
    pieces.push({ x: -7.1 * sx, y: 0, type: 'POST' });
    pieces.push({ x: -6.8 * sx, y: -1.2 * sy, type: 'POST' });
    for (let k = 0; k < N_seg; k++) { const t = k / (N_seg - 1); pieces.push({ x: (-6.4 + t * 3.8) * sx, y: (-2.6 - t * 3.8) * sy, type: 'NE' }); }
    pieces.push({ x: -1.2 * sx, y: -6.8 * sy, type: 'POST' });
    pieces.push({ x: 0, y: -7.1 * sy, type: 'POST' });
    pieces.push({ x: 1.2 * sx, y: -6.8 * sy, type: 'POST' });
    return pieces;
}

/** 篱笆套圆城／八角的地面裁切椭圆（原版：圆城 6.6 格、八角 6.7 格，贴原版围栏内侧）。非篱笆套返回 null，走各自的新裁切。 */
export function legacyFenceClip(shape: 'round' | 'octagon' | 'oval', baseSize: number, material: string | null | undefined): { clipRx: number; clipRy: number } | null {
    if (material !== 'FENCE' || (shape !== 'round' && shape !== 'octagon')) return null;
    const sx = baseSize * 0.075, sy = sx * 0.58;
    const r = shape === 'round' ? 6.6 : 6.7;
    return { clipRx: r * sx, clipRy: r * sy };
}

/** 曲线围栏（圆城／八角／椭圆）成品：轮廓 + 拼法一步到位。游戏与评估页都调这一个。 */
export function buildStockadeCurveRing(shape: 'round' | 'octagon' | 'oval', baseSize: number, material?: string | null): StockadeRingPiece[] {
    if (material === 'FENCE' && shape === 'round') return legacyFenceRoundWall(baseSize);      // 篱笆套 = 主人原版
    if (material === 'FENCE' && shape === 'octagon') return legacyFenceOctagonWall(baseSize);
    const cfg = stockadeCurveShape(shape, baseSize);
    return corralPiecesFromLoop(cfg.loop, cfg.step, cfg.gateFrac);
}

/**
 * 🔴 **把一堆件按「环的顺序」串起来**（编辑器 / 校验器用）。
 *
 * 两条来源两把尺，**先看件表本身是不是环序**：
 *   ① **件表就是环序**（编辑器画出来的、曲线形制、下面的「直角多边形」样式，都是顺着环 push 的）→ **直接用件表顺序**；
 *   ② 件表不是环序（现成的直边形制是**先推四角、再逐边走**）→ 才退回**绕质心的方位角**排一圈。
 * 两种都查相邻两件的间距：哪一处超过 `5.5 × 中位间距`（且不小于 2.5 格）就算**断口**，如实报出来。
 *
 * ⚠️ 血训（2026-10-02，做「直角多边形」据点样式时踩到）：
 *   极角排序只对**凸且绕质心规整**的环靠得住。**凹多边形**（L 形 / 凹形 / 品字形）和**直边上的并列角**，
 *   它会把件排乱 → 校验器当场报一堆假「城墙朝向变了没城垛 / 两个城垛挨着」（实测 U 形 14 处、品字形 21 处全是假的）。
 *   所以**件表已经是环序时一律不许再排**。
 * ⚠️ 为什么不用「最近邻逐点走」：曲线形的门位一次让出 3~4 个采样，最近邻在那里就走不动了（假断口）。
 */
export function ringOrderOf(pieces: StockadeRingPiece[], baseSize: number = 100): { order: number[]; breakAt: number | null } {
    const n = pieces.length;
    if (n < 2) return { order: pieces.map((_, i) => i), breakAt: null };
    const scan = (order: number[]) => {
        const dists = order.map((idx, k) => {
            const a = pieces[idx], b = pieces[order[(k + 1) % n]];
            return Math.hypot(a.x - b.x, a.y - b.y);
        });
        const sorted = [...dists].sort((a, b) => a - b);
        const median = sorted[Math.floor(sorted.length / 2)] || 1;
        const limit = Math.max(median * 5.5, baseSize * 0.075 * 2.5);
        for (let k = 0; k < n; k++) if (dists[k] > limit) return { order, breakAt: order[k] as number | null };
        return { order, breakAt: null as number | null };
    };
    // ① 件表本身成环（无断口）→ 就是它
    const asIs = scan(pieces.map((_, i) => i));
    if (asIs.breakAt === null) return asIs;
    // ② 件表不成环 → 按方位角重排一遍，取没有断口的那一版
    const cx = pieces.reduce((s, p) => s + p.x, 0) / n;
    const cy = pieces.reduce((s, p) => s + p.y, 0) / n;
    const polar = scan(pieces.map((_, i) => i).sort((a, b) =>
        Math.atan2(pieces[a].y - cy, pieces[a].x - cx) - Math.atan2(pieces[b].y - cy, pieces[b].x - cx)));
    if (polar.breakAt === null) return polar;
    return asIs;   // 两把尺都断 → 报件表那一版（如实报断口）
}

/**
 * 🔴 **围栏三件套标准 · 唯一校验器**（AGENTS.md §三之三）—— 游戏、围栏编辑器、验收脚本共用这一份。
 *
 * 规矩（主人 2026-10-01 定）：
 *   ① 只有三种件：**城门 GATE / 城垛 POST / 城墙 NE·SE**（城墙只有东北、东南两朝向，各含镜像）；
 *   ② **城墙朝向一变就必须有城垛**；
 *   ③ **城门两边必须接城墙**（一个围栏只开一扇门）；
 *   ④ **城垛两边必须接城墙**，两个城垛不许挨着。
 * 件表**按环的顺序**检查（`corralPiecesFromLoop` 直接是环序；其它来源先用 `ringOrderOf` 串环）。
 * 返回违规清单（空数组 = 合格）；`baseSize` 给了就顺手查「环没断」。
 */
export function validateStockadeRing(pieces: StockadeRingPiece[], baseSize?: number): string[] {
    const errs: string[] = [];
    const n = pieces.length;
    if (n < 4) return [`件数太少（${n} 件）：围栏至少要 4 件`];
    const { order, breakAt } = ringOrderOf(pieces, baseSize || 100);
    if (breakAt !== null) {
        const p = pieces[breakAt];
        errs.push(`环在 (${p.x.toFixed(0)},${p.y.toFixed(0)}) 处**断口**：找不到下一件（或末件接不回首件）——围栏要闭合成环`);
    }
    const isWall = (p: StockadeRingPiece | undefined) => !!p && (p.type === 'NE' || p.type === 'SE');
    const kind = (p: StockadeRingPiece | undefined) => (p ? `${p.type}${p.flipX ? '~' : ''}` : '（空）');
    const ringOk = breakAt === null && order.length === n;
    const at = (i: number) => pieces[order[((i % n) + n) % n]];
    const gates = pieces.filter((p) => p.type === 'GATE').length;
    if (gates !== 1) errs.push(`城门 ${gates} 扇：一个围栏**只许开一扇**（放在左下边正中）`);
    if (!ringOk) return errs;   // 环断了就不再报逐件相邻关系（否则全是假警），先把它接成环
    for (let i = 0; i < n; i++) {
        const a = at(i), b = at(i + 1), pa = at(i - 1);
        if (a.type === 'POST' && b.type === 'POST') errs.push(`第${i}、${i + 1} 件：**两个城垛挨着**（中间至少要隔一段城墙）`);
        if (a.type === 'POST' && !(isWall(pa) && isWall(b))) errs.push(`第${i}件：**城垛两边不全是城墙**（左${kind(pa)}/右${kind(b)}）`);
        if (a.type === 'GATE' && !(isWall(pa) && isWall(b))) errs.push(`第${i}件：**城门两边不全是城墙**（左${kind(pa)}/右${kind(b)}）`);
        if (isWall(a) && isWall(b) && kind(a) !== kind(b)) {
            errs.push(`第${i}→${i + 1} 件：**城墙朝向变了（${kind(a)}→${kind(b)}）中间没有城垛**`);
        }
    }
    return errs;
}

/** 🔴 编辑器「自动补垛」：把每一处**朝向变了却没城垛**的接头补上城垛。
 *  落法按游戏拼法：**朝向在「新方向的第一件」处变** → 就把那一件换成城垛（整数格点上，不插半格）。
 *  ⚠️ 必须**按环序**走（`ringOrderOf`）：现成的直边形是「先四角、再逐边」的数组顺序，
 *     按数组走会把角垛旁边的墙也换成垛 → 补出「两个城垛挨着」。
 *  返回**新数组**（输入不改）；补完后仍不合规的，交给 `validateStockadeRing` 报。 */
export function autoInsertStockadePosts(pieces: StockadeRingPiece[]): StockadeRingPiece[] {
    const out = pieces.map((p) => ({ ...p }));
    const n = out.length;
    if (n < 3) return out;
    const { order, breakAt } = ringOrderOf(out, 100);
    if (breakAt !== null || order.length !== n) return out;   // 环断了先别补（补了也是错的）
    const isWall = (p: StockadeRingPiece) => p.type === 'NE' || p.type === 'SE';
    const kind = (p: StockadeRingPiece) => `${p.type}${p.flipX ? '~' : ''}`;
    const changes: number[] = [];
    for (let k = 0; k < n; k++) {
        const a = out[order[k]], b = out[order[(k + 1) % n]];
        if (isWall(a) && isWall(b) && kind(a) !== kind(b)) changes.push(order[(k + 1) % n]);
    }
    for (const i of changes) {
        out[i].type = 'POST';   // 新方向的第一件 → 城垛
        out[i].flipX = false;
    }
    return out;
}

/** 🔴 [2026-10-01 主人定案] 16 大建筑风格与 4 套城寨栅栏材质历史军事分配表（4 × 4）
 *  - HARDWOOD（硬木粗桩）：东亚 (ASIA) / 印度 (INDI) / **普鲁 (PURU)** / 波斯 (PERSIAN) / 中东 (ORIE)
 *  - DARK（原木尖桩）：东北欧 (SLAV) / 西欧 (WEST) / 色雷斯 (THRACIAN)
 *  - ARCHAIC（横木平切）：地中海 (MEDI) / 希腊 (GREEK) / 东南欧 (EAST) / 中亚 (CEAS) / **草原营地 (YURT)**
 *  🔴 [2026-10-01 主人定「普鲁改成硬木粗桩，草原营地并入横木平切」]：PURU = 普鲁·南亚古典（旁遮普、阿托克一带，波鲁斯一脉），
 *     不是东北欧的普鲁士；南亚早期城栅史载用硬木立栅（华氏城木栅），与印度同类。YURT 属草原，随中亚用横木平切。
 *  - FENCE（木栏篱笆）：中美 (MESO) / 安第斯 (ANDE) / 非洲 (AFRI) / 东南亚 (SEAS)
 *
 * 🔴 [2026-10-18 主人令「这四种安排给 66 个建筑风格，不要分给 16 个。要符合真实的地理和历史。」]
 *     **真正生效的是下面 `STOCKADE_FENCE_OPTIONS`（69 文化候选表，按年代、当地木料挑）**；
 *     本 16 母体表只留作**兜底**（调用方拿不到二/三级风格时，如战场 `bf_*`、评估页未选分支）。
 */
export const STYLE_TO_STOCKADE_FENCE: Record<string, StockadeFenceKey> = {
    // ① 硬木粗桩（HARDWOOD）
    ASIA: 'HARDWOOD',
    INDI: 'HARDWOOD',
    PURU: 'HARDWOOD',   // 普鲁·南亚古典（原误归原木尖桩）
    PERSIAN: 'HARDWOOD',
    ORIE: 'HARDWOOD',
    // ② 原木尖桩（DARK）
    SLAV: 'DARK',
    WEST: 'DARK',
    THRACIAN: 'DARK',
    // ③ 横木平切（ARCHAIC）
    MEDI: 'ARCHAIC',
    GREEK: 'ARCHAIC',
    EAST: 'ARCHAIC',
    CEAS: 'ARCHAIC',
    YURT: 'ARCHAIC',    // 草原营地（蒙古包）并入横木平切
    // ④ 木栏篱笆（FENCE）
    MESO: 'FENCE',
    ANDE: 'FENCE',
    AFRI: 'FENCE',
    SEAS: 'FENCE',
};

/**
 * 🔴 [2026-12-07 主人令「四种栅栏给 67 个文化不真实，有的文化应该可以拥有更多种类的栅栏」「应该对应当地的植被」
 *     「请你根据网上的信息，按真实的历史进行设计」]
 * 每个文化列出历史上用过的几种栅栏（第一个＝首选，兜底用），开局按【年份】【当地木料】筛，再在剩下的里挑一种。
 * 四套按素材样子判（不看名字）：
 *   · HARDWOOD 粗桩：削尖粗原木立在木板箱座／土台上，带八角角楼 —— 木料要锯要运，国家级驻军工事；
 *   · DARK     尖桩：带皮原木削尖、参差密排在土埂上 —— 就地伐木；竹栅也是这个样子；
 *   · ARCHAIC  横木：削尖桩以两道横木绑扎、立在石砌墙基上 —— 石多木少、或石墙顶上加木栅；
 *   · FENCE    木栏：矮木桩加横杆的栏栅 —— 木料细小，草原、干旱、牧区。
 * 植被（timberAvailabilityAt）：林区 ≥0.35 用 粗桩/尖桩/横木；疏林 四种都行；旷野 <0.12 只用 横木/木栏，
 *   标 open 的选项在旷野也可用（帝国调运木料的粗桩；萨赫勒稀树草原的密桩）。
 * from/to＝该选项可用的年份（含）。依据逐行写在后面；定稿见 claudedocs/城寨栅栏_67文化对照表.md（埃及、巴比伦 2026-12-27 后加，只写在本表）。
 */
export interface StockadeFenceOption { key: StockadeFenceKey; from?: number; to?: number; open?: true }
const H = (o: Omit<StockadeFenceOption, 'key'> = {}): StockadeFenceOption => ({ key: 'HARDWOOD', ...o });
const D = (o: Omit<StockadeFenceOption, 'key'> = {}): StockadeFenceOption => ({ key: 'DARK', ...o });
const A = (o: Omit<StockadeFenceOption, 'key'> = {}): StockadeFenceOption => ({ key: 'ARCHAIC', ...o });
const F = (o: Omit<StockadeFenceOption, 'key'> = {}): StockadeFenceOption => ({ key: 'FENCE', ...o });
export const STOCKADE_FENCE_OPTIONS: Record<string, readonly StockadeFenceOption[]> = {
    // ── 东亚 ──
    CENTRAL: [H({ open: true, from: -475 }), D(), A({ to: 220 })],   // 史书屡见「立栅」「木栅」「鹿角」；汉代西北边塞亭障夯土加木（居延）
    BASHU: [H(), D()],                  // 蜀道山地林木多，沿山立营栅
    JIANGNAN: [H(), D()],               // 水网林地，竹木栅寨（竹栅形似尖桩）
    HUGUANG: [H(), D()],                // 湖湘、岭南竹木栅
    WEI: [H({ open: true }), D(), A()], // 太行燕山林区原木；坝上旷野边塞夯土石基
    NORTHEAST: [D(), H({ from: 1115 })], // 女真木栅城寨（《金史》）；金建国后规整城寨
    XIANBEI: [D(), F()],                // 大兴安岭—阴山森林草原原木；草原上围栏
    MONGOL: [A(), F()],                 // 游牧圈营（古列延，以车帐围圈），无原木城栅
    HEXI: [A(), F()],                   // 汉长城河西段芦苇红柳夹沙砾夯筑，缺大木
    WESTERN: [F(), A()],                // 塔里木绿洲胡杨红柳；楼兰、尼雅木柱加红柳编篱
    TIBET: [F(), A(), D()],             // 高原石砌（碉楼），藏东南林区原木
    JAPAN: [H(), D()],                  // 古代城柵（多賀城，8 世纪）材木塀
    KOREA: [H(), D(), A()],             // 山城石筑加木栅
    // ── 草原与中亚 ──
    HUNS: [A(), F()],                   // 草原车营
    CENTRAL_ASIA: [A(), F()],           // 草原车营与绿洲土坯
    CUMAN: [A(), F()],                  // 草原车营
    MAGYAR: [A(), F({ to: 1000 }), D({ from: 1000 })],   // 定居前车营；定居后土木堡 földvár（10–11 世纪）
    // ── 南亚 ──
    PURU: [A(), H({ from: -320 })],     // 犍陀罗—旁遮普城防先土垒后砾石泥浆石墙（巴里果德），比拉·希萨尔的木栅说已被否；孔雀帝国起有规整木栅（华氏城）
    GURJARAS: [H(), A()],               // 拉贾斯坦旷野石筑
    MUGHAL: [H({ open: true }), A()],   // 木石混合工事
    BENGALIS: [F(), D()],               // 三角洲竹木栅
    INDIA: [F(), D(), H({ from: 300 })], // 竹栅刺木；南印王国规整城寨
    // ── 西亚 ──
    PERSIAN: [H({ open: true }), A()],  // 希罗多德：普拉提亚战前马尔多尼奥斯在阿索波斯河边筑木城
    SASANIAN: [H({ open: true }), A()], // 帝国驻军木栅；旷野石基泥砖
    TURKS: [H({ open: true }), D()],    // palanka 木桩夹土堡，巴尔干林区
    ORIE: [A(), H({ open: true })],     // 新亚述营地（ušmannu）浮雕：墙体嵌木梁、上立塔楼，方形或圆形
    EGYPT: [A(), F()],                  // 卡迭石之战浮雕：营地以盾牌围栏；缺大木，泥砖矮墙加木栏
    BABYLON: [A(), H({ open: true })],  // 同上，亚述、巴比伦军营浮雕
    ARMENIANS: [D(), A()],              // 高加索山林；石作传统
    GEORGIANS: [D(), A()],
    // ── 地中海与欧洲 ──
    ROMA: [H({ open: true, from: -200 }), A()],   // 军团营地 vallum 插营桩（pila muralia），边墙早期木构
    BYZANTINE: [H({ open: true }), A()],
    GREECE: [D(), A()],                 // 波利比乌斯卷 18：希腊营桩为带枝大木桩；希腊多石少林
    ATHENIANS: [D(), A()],
    SPARTANS: [D(), A()],
    MACEDONIAN: [D(), A()],
    THRACIAN: [D(), A()],
    VIKINGS: [D(), H({ from: 950 })],   // 特瑞堡式环堡（约 980）土垒以木板护面
    DANES: [D(), H({ from: 950 })],
    VARANGIANS: [D(), H({ from: 950 })],
    SAXONS: [D(), H({ from: 880 })],    // 阿尔弗雷德 burh 设防城
    SLAVIC: [D(), H({ from: 800 })],    // 斯拉夫木城土垒内箱式木结构
    POLES: [D(), H({ from: 800 })],
    BOHEMIANS: [D(), H({ from: 800 })],
    BULGARIANS: [D(), A()],             // 普利斯卡土垒加木栅，后改石墙
    LITHUANIANS: [D(), H({ from: 1200 })],
    GOTHS: [D(), F()],                  // 日耳曼林区原木；阿德里安堡前以车营围营（阿米亚努斯）
    FRANKS: [H({ from: 950 }), D()],    // 土丘外廓城堡（10 世纪起）；早期原木栅
    GERMANIC: [H({ from: 950 }), D()],
    BURGUNDIANS: [H({ from: 950 }), D()],
    CELTS: [F(), D(), A()],             // 恺撒《高卢战记》卷 7：高卢墙木梁与石块交替砌筑
    BRITONS: [F(), D()],                // 山堡土垒加木栅
    SPANISH: [A(), H({ from: 1000 }), D()],   // 半岛多石旱地；收复失地期封建木堡；北部林区
    PORTUGUESE: [A(), H({ from: 1000 })],
    SICILIANS: [A(), H({ from: 1060 })],      // 诺曼入主后土木堡
    LATIN: [A(), H({ from: 950 })],
    // ── 非洲 ──
    ETHIOPIANS: [F(), A()],             // 高原石砌；灌木围栏
    BERBER: [F(), A()],                 // 山地石砌村寨
    AFRICA: [D({ open: true }), A()],   // 曼丁语 saosan＝密排木桩的栅寨；tata＝木料加夯土的设防城（Canós-Donnay）
    // ── 东南亚 ──
    VIETNAMESE: [F(), D()],             // 村落竹篱、刺竹栅
    KHMER: [F(), D()],
    BURMESE: [D(), H()],                // 第一次英缅战争（1824）缅军柚木栅寨
    MALAY: [F(), D()],
    // ── 美洲 ──
    MAYANS: [A(), D({ from: 700 })],    // 佩特克斯巴吞（约 760）：石砌防御墙顶上立木栅；其后小村也立木栅、壕沟
    AMERICA: [A()],                     // 阿兹特克以石墙土墙为主，查无木栅实证
    INCA: [A(), F()],                   // 山地石砌堡垒（pucara）
    MUISCA: [D(), F()],                 // 西班牙编年史：王者居所四周围以木栅（cercado）
    MAPUCHE: [D(), F()],                // 智利南部林区木栅寨
    TUPI: [D(), F()],                   // 施塔登（16 世纪）：图皮南巴村落围双重木栅
};

/** 各文化首选（候选表第一个）：战略地图静态据点、拿不到年份地点时用它 */
export const STOCKADE_FENCE_BY_STYLE66: Record<string, StockadeFenceKey> = Object.fromEntries(
    Object.entries(STOCKADE_FENCE_OPTIONS).map(([k, v]) => [k, v[0].key]),
);

/** 植被档：林区不用木栏；旷野只用横木、木栏与标 open 的选项 */
const TIMBER_FOREST = 0.35, TIMBER_OPEN = 0.12;

/**
 * 按年份与当地木料挑栅栏。ctx 不传＝首选。
 * seed 相同→结果相同（战略地图与战术攻城战同一座城传同一个 seed，画的是同一套）；给 rnd 则每次随机（野战营地）。
 * year 为 null＝不按年代筛；timber 为 null（植被掩膜未载入）＝按疏林。
 */
export function pickStockadeFenceKey(
    style: string | undefined | null,
    ctx?: { seed?: string; rnd?: () => number; year?: number | null; timber?: number | null },
): StockadeFenceKey {
    const opts = (style && STOCKADE_FENCE_OPTIONS[style]) || null;
    if (!opts) return (style && STYLE_TO_STOCKADE_FENCE[style]) || 'HARDWOOD';
    if (!ctx) return opts[0].key;
    const year = ctx.year ?? null, t = ctx.timber ?? null;
    const ok = opts.filter((o) => {
        if (year !== null && ((o.from !== undefined && year < o.from) || (o.to !== undefined && year > o.to))) return false;
        if (t === null) return true;
        if (t >= TIMBER_FOREST) return o.key !== 'FENCE';
        if (t < TIMBER_OPEN) return o.key === 'ARCHAIC' || o.key === 'FENCE' || !!o.open;
        return true;
    });
    if (!ok.length) return opts[0].key;
    const i = ctx.rnd ? Math.floor(ctx.rnd() * ok.length) : deHashString((ctx.seed ?? '') + '|stockade_fence') % ok.length;
    return ok[Math.min(ok.length - 1, i)].key;
}

/** 取某建筑风格的城寨栅栏材质：先查 69 文化候选表（给 ctx 按年代植被挑，不给取首选），再退回 16 母体表（兜底）。 */
export function getStockadeFenceKeyByStyle(
    style: string | undefined | null,
    ctx?: Parameters<typeof pickStockadeFenceKey>[1],
): StockadeFenceKey {
    return pickStockadeFenceKey(style, ctx);
}

export interface StockadeFenceSet {
    key: StockadeFenceKey;
    label: string;
    anchors: Record<string, { pctX: number; pctY: number; widthFactor: number; path: string }>;
}

export const STOCKADE_FENCE_SETS: Record<StockadeFenceKey, StockadeFenceSet> = {
    HARDWOOD: {
        key: 'HARDWOOD',
        label: '硬木粗桩',
        anchors: DE_PALISADE_ANCHORS,
    },
    DARK: {
        key: 'DARK',
        label: '原木尖桩',
        anchors: DE_DARK_PALISADE_ANCHORS,
    },
    ARCHAIC: {
        key: 'ARCHAIC',
        label: '横木平切',
        anchors: DE_ARCHAIC_PALISADE_ANCHORS,
    },
    FENCE: {
        key: 'FENCE',
        label: '木栏篱笆',
        anchors: DE_FENCE_ANCHORS,
    },
};

export function getStockadeFenceSetByStyle(
    style: string | undefined | null,
    ctx?: Parameters<typeof pickStockadeFenceKey>[1],
): StockadeFenceSet {
    return STOCKADE_FENCE_SETS[pickStockadeFenceKey(style, ctx)];
}

/** 小城（封建级木栅）的指定木栅：城寨首选是木栏篱笆的文化升格成木栅；城寨首选 12-07 改过的文化保持原小城样子 */
const SMALL_CITY_PALISADE_BY_STYLE: Record<string, 'HARDWOOD' | 'DARK' | 'ARCHAIC'> = {
    PURU: 'HARDWOOD',
    MUISCA: 'ARCHAIC',
    CELTS: 'DARK',
    BRITONS: 'DARK',
    TUPI: 'DARK',
    WESTERN: 'ARCHAIC',
    TIBET: 'HARDWOOD',
    ORIE: 'HARDWOOD',
    EGYPT: 'HARDWOOD',
    BABYLON: 'HARDWOOD',
    ETHIOPIANS: 'HARDWOOD',
    BERBER: 'HARDWOOD',
    AFRICA: 'HARDWOOD',
    BENGALIS: 'HARDWOOD',
    INDIA: 'HARDWOOD',
    VIETNAMESE: 'HARDWOOD',
    KHMER: 'HARDWOOD',
    BURMESE: 'HARDWOOD',
    MALAY: 'HARDWOOD',
};

/** 取非石墙小城的木栅材质（按 69 文化分配 HARDWOOD / DARK / ARCHAIC 三套木栅） */
export function getSmallCityPalisadeKeyByStyle(style: string | undefined | null): 'HARDWOOD' | 'DARK' | 'ARCHAIC' {
    if (style && SMALL_CITY_PALISADE_BY_STYLE[style]) return SMALL_CITY_PALISADE_BY_STYLE[style];
    const k = getStockadeFenceKeyByStyle(style);
    return k === 'FENCE' ? 'HARDWOOD' : k;
}

/** 取非石墙小城的木栅锚点表（战略与战术共用） */
export function getSmallCityPalisadeAnchors(style: string | undefined | null): Record<string, { pctX: number; pctY: number; widthFactor: number; path: string }> {
    return STOCKADE_FENCE_SETS[getSmallCityPalisadeKeyByStyle(style)].anchors;
}

export function normalizeStockadeCorner(pieces: Array<{ type: string }>, fenceKey: StockadeFenceKey): void {
    if (fenceKey !== 'FENCE') {
        for (const p of pieces) {
            if (p.type === 'CORNER') p.type = 'POST';
        }
    }
}


// 中城石墙（STONE_WALL）部件锚点：按建筑风格取各自素材与锚点（2026-08-27 从 DE _meta.json 提取，pct = anchor/box×100）
// 每个风格用自己风格的城墙/城门素材（非统一 ASIA），锚点各风格独立（否则错位）
export const DE_STONE_ANCHORS_BY_STYLE: Record<string, Record<string, { pctX: number; pctY: number; widthFactor: number; path: string }>> = {
    AFRI: {
        NE: { pctX: 58.9, pctY: 75.5, widthFactor: 0.16, path: '/SUCAI_BUILDING/AFRI_WALL_STONE_NE/preview.png' },
        SE: { pctX: 57.5, pctY: 76.0, widthFactor: 0.16, path: '/SUCAI_BUILDING/AFRI_WALL_STONE_SE/preview.png' },
        POST: { pctX: 65.1, pctY: 82.4, widthFactor: 0.18, path: '/SUCAI_BUILDING/AFRI_WALL_POST/preview.png' },
        GATE: { pctX: 58.1, pctY: 73.2, widthFactor: 0.34, path: '/SUCAI_BUILDING/AFRI_GATE_STONE_NE/preview.png' },
        TOWER_AGE3: { pctX: 72.2, pctY: 87.9, widthFactor: 0.26, path: '/SUCAI_BUILDING/AFRI_TOWER_AGE3/preview.png' },
        TOWER_AGE4: { pctX: 72.7, pctY: 89.4, widthFactor: 0.26, path: '/SUCAI_BUILDING/AFRI_TOWER_AGE4/preview.png' },
    },
    ANDE: {
        NE: { pctX: 60.2, pctY: 78.5, widthFactor: 0.16, path: '/SUCAI_BUILDING/ANDE_WALL_STONE_NE/preview.png' },
        SE: { pctX: 57.3, pctY: 75.0, widthFactor: 0.16, path: '/SUCAI_BUILDING/ANDE_WALL_STONE_SE/preview.png' },
        POST: { pctX: 64.9, pctY: 85.2, widthFactor: 0.18, path: '/SUCAI_BUILDING/ANDE_WALL_POST/preview.png' },
        GATE: { pctX: 57.7, pctY: 75.0, widthFactor: 0.34, path: '/SUCAI_BUILDING/ANDE_GATE_STONE_NE/preview.png' },
        TOWER_AGE3: { pctX: 65.3, pctY: 85.5, widthFactor: 0.26, path: '/SUCAI_BUILDING/ANDE_TOWER_AGE3/preview.png' },
        TOWER_AGE4: { pctX: 66.0, pctY: 86.6, widthFactor: 0.26, path: '/SUCAI_BUILDING/ANDE_TOWER_AGE4/preview.png' },
    },
    ASIA: {
        NE: { pctX: 60.6, pctY: 78.0, widthFactor: 0.16, path: '/SUCAI_BUILDING/ASIA_WALL_STONE_NE/preview.png' },
        SE: { pctX: 61.0, pctY: 78.5, widthFactor: 0.16, path: '/SUCAI_BUILDING/ASIA_WALL_STONE_SE/preview.png' },
        POST: { pctX: 66.9, pctY: 84.4, widthFactor: 0.18, path: '/SUCAI_BUILDING/ASIA_WALL_POST/preview.png' },
        GATE: { pctX: 58.8, pctY: 74.3, widthFactor: 0.34, path: '/SUCAI_BUILDING/ASIA_GATE_STONE_NE/preview.png' },
        TOWER_AGE3: { pctX: 66.7, pctY: 88.1, widthFactor: 0.26, path: '/SUCAI_BUILDING/ASIA_TOWER_AGE3/preview.png' },
        TOWER_AGE4: { pctX: 66.1, pctY: 87.1, widthFactor: 0.26, path: '/SUCAI_BUILDING/ASIA_TOWER_AGE4/preview.png' },
    },
    CEAS: {
        // 🔴 [2026-09-11 主人令「全部修复」] NE/SE 0.16 → 0.20：真机量「墙身区透背景」由 4px 归 0（垛口以上不计）。
        NE: { pctX: 60.0, pctY: 77.6, widthFactor: 0.20, path: '/SUCAI_BUILDING/CEAS_WALL_STONE_NE/preview.png' },
        SE: { pctX: 59.6, pctY: 77.6, widthFactor: 0.20, path: '/SUCAI_BUILDING/CEAS_WALL_STONE_SE/preview.png' },
        POST: { pctX: 68.6, pctY: 85.5, widthFactor: 0.18, path: '/SUCAI_BUILDING/CEAS_WALL_POST/preview.png' },
        GATE: { pctX: 59.6, pctY: 75.1, widthFactor: 0.34, path: '/SUCAI_BUILDING/CEAS_GATE_STONE_NE/preview.png' },
        TOWER_AGE3: { pctX: 72.3, pctY: 87.9, widthFactor: 0.26, path: '/SUCAI_BUILDING/CEAS_TOWER_AGE3/preview.png' },
        TOWER_AGE4: { pctX: 72.9, pctY: 89.2, widthFactor: 0.26, path: '/SUCAI_BUILDING/CEAS_TOWER_AGE4/preview.png' },
    },
    EAST: {
        NE: { pctX: 60.7, pctY: 77.2, widthFactor: 0.16, path: '/SUCAI_BUILDING/EAST_WALL_STONE_NE/preview.png' },
        SE: { pctX: 60.2, pctY: 78.0, widthFactor: 0.16, path: '/SUCAI_BUILDING/EAST_WALL_STONE_SE/preview.png' },
        POST: { pctX: 68.5, pctY: 86.0, widthFactor: 0.18, path: '/SUCAI_BUILDING/EAST_WALL_POST/preview.png' },
        GATE: { pctX: 59.9, pctY: 75.6, widthFactor: 0.34, path: '/SUCAI_BUILDING/EAST_GATE_STONE_NE/preview.png' },
        TOWER_AGE3: { pctX: 71.2, pctY: 88.5, widthFactor: 0.26, path: '/SUCAI_BUILDING/EAST_TOWER_AGE3/preview.png' },
        TOWER_AGE4: { pctX: 68.5, pctY: 88.1, widthFactor: 0.26, path: '/SUCAI_BUILDING/EAST_TOWER_AGE4/preview.png' },
    },
    INDI: {
        NE: { pctX: 60.7, pctY: 78.0, widthFactor: 0.16, path: '/SUCAI_BUILDING/INDI_WALL_STONE_NE/preview.png' },
        SE: { pctX: 60.9, pctY: 78.2, widthFactor: 0.16, path: '/SUCAI_BUILDING/INDI_WALL_STONE_SE/preview.png' },
        POST: { pctX: 67.8, pctY: 84.6, widthFactor: 0.18, path: '/SUCAI_BUILDING/INDI_WALL_POST/preview.png' },
        GATE: { pctX: 59.1, pctY: 74.3, widthFactor: 0.34, path: '/SUCAI_BUILDING/INDI_GATE_STONE_NE/preview.png' },
        TOWER_AGE3: { pctX: 71.2, pctY: 89.1, widthFactor: 0.26, path: '/SUCAI_BUILDING/INDI_TOWER_AGE3/preview.png' },
        TOWER_AGE4: { pctX: 73.6, pctY: 89.1, widthFactor: 0.26, path: '/SUCAI_BUILDING/INDI_TOWER_AGE4/preview.png' },
    },
    MEDI: {
        NE: { pctX: 62.1, pctY: 79.8, widthFactor: 0.16, path: '/SUCAI_BUILDING/MEDI_WALL_STONE_NE/preview.png' },
        SE: { pctX: 62.1, pctY: 79.8, widthFactor: 0.16, path: '/SUCAI_BUILDING/MEDI_WALL_STONE_SE/preview.png' },
        POST: { pctX: 69.7, pctY: 85.5, widthFactor: 0.18, path: '/SUCAI_BUILDING/MEDI_WALL_POST/preview.png' },
        GATE: { pctX: 59.8, pctY: 75.4, widthFactor: 0.34, path: '/SUCAI_BUILDING/MEDI_GATE_STONE_NE/preview.png' },
        TOWER_AGE3: { pctX: 70.2, pctY: 87.0, widthFactor: 0.26, path: '/SUCAI_BUILDING/MEDI_TOWER_AGE3/preview.png' },
        TOWER_AGE4: { pctX: 72.0, pctY: 87.5, widthFactor: 0.26, path: '/SUCAI_BUILDING/MEDI_TOWER_AGE4/preview.png' },
    },
    MESO: {
        NE: { pctX: 59.0, pctY: 76.3, widthFactor: 0.16, path: '/SUCAI_BUILDING/MESO_WALL_STONE_NE/preview.png' },
        SE: { pctX: 59.8, pctY: 76.5, widthFactor: 0.16, path: '/SUCAI_BUILDING/MESO_WALL_STONE_SE/preview.png' },
        POST: { pctX: 67.7, pctY: 84.8, widthFactor: 0.18, path: '/SUCAI_BUILDING/MESO_WALL_POST/preview.png' },
        GATE: { pctX: 59.5, pctY: 75.1, widthFactor: 0.34, path: '/SUCAI_BUILDING/MESO_GATE_STONE_NE/preview.png' },
        TOWER_AGE3: { pctX: 69.2, pctY: 86.6, widthFactor: 0.26, path: '/SUCAI_BUILDING/MESO_TOWER_AGE3/preview.png' },
        TOWER_AGE4: { pctX: 66.7, pctY: 84.1, widthFactor: 0.26, path: '/SUCAI_BUILDING/MESO_TOWER_AGE4/preview.png' },
    },
    ORIE: {
        NE: { pctX: 61.0, pctY: 78.5, widthFactor: 0.16, path: '/SUCAI_BUILDING/ORIE_WALL_STONE_NE/preview.png' },
        SE: { pctX: 62.6, pctY: 77.7, widthFactor: 0.16, path: '/SUCAI_BUILDING/ORIE_WALL_STONE_SE/preview.png' },
        POST: { pctX: 69.9, pctY: 86.4, widthFactor: 0.18, path: '/SUCAI_BUILDING/ORIE_WALL_POST/preview.png' },
        GATE: { pctX: 60.5, pctY: 75.4, widthFactor: 0.34, path: '/SUCAI_BUILDING/ORIE_GATE_STONE_NE/preview.png' },
        TOWER_AGE3: { pctX: 69.1, pctY: 87.1, widthFactor: 0.26, path: '/SUCAI_BUILDING/ORIE_TOWER_AGE3/preview.png' },
        TOWER_AGE4: { pctX: 66.7, pctY: 90.3, widthFactor: 0.26, path: '/SUCAI_BUILDING/ORIE_TOWER_AGE4/preview.png' },
    },
    PERSIAN: {
        // 🔴 [2026-09-11 主人令「全部修复」] NE/SE 0.16 → 0.19：真机量「墙身区透背景」由 8px 归 0。
        NE: { pctX: 63.3, pctY: 79.7, widthFactor: 0.19, path: '/SUCAI_BUILDING/PERSIAN_WALL_STONE_NE/preview.png' },
        SE: { pctX: 60.8, pctY: 80.3, widthFactor: 0.19, path: '/SUCAI_BUILDING/PERSIAN_WALL_STONE_SE/preview.png' },
        POST: { pctX: 66.7, pctY: 84.4, widthFactor: 0.18, path: '/SUCAI_BUILDING/PERSIAN_WALL_POST/preview.png' },
        GATE: { pctX: 58.9, pctY: 74.6, widthFactor: 0.34, path: '/SUCAI_BUILDING/PERSIAN_GATE_STONE_NE/preview.png' },
        TOWER_AGE3: { pctX: 70.2, pctY: 86.4, widthFactor: 0.26, path: '/SUCAI_BUILDING/PERSIAN_TOWER_AGE3/preview.png' },
        TOWER_AGE4: { pctX: 69.0, pctY: 86.8, widthFactor: 0.26, path: '/SUCAI_BUILDING/PERSIAN_TOWER_AGE4/preview.png' },
    },
    PURU: {
        NE: { pctX: 60.9, pctY: 77.2, widthFactor: 0.16, path: '/SUCAI_BUILDING/PURU_WALL_STONE_NE/preview.png' },
        SE: { pctX: 60.4, pctY: 77.2, widthFactor: 0.16, path: '/SUCAI_BUILDING/PURU_WALL_STONE_SE/preview.png' },
        POST: { pctX: 68.3, pctY: 86.2, widthFactor: 0.18, path: '/SUCAI_BUILDING/PURU_WALL_POST/preview.png' },
        GATE: { pctX: 57.9, pctY: 76.2, widthFactor: 0.34, path: '/SUCAI_BUILDING/PURU_GATE_STONE_NE/preview.png' },
        TOWER_AGE3: { pctX: 69.6, pctY: 85.5, widthFactor: 0.26, path: '/SUCAI_BUILDING/PURU_TOWER_AGE3/preview.png' },
        TOWER_AGE4: { pctX: 72.7, pctY: 88.1, widthFactor: 0.26, path: '/SUCAI_BUILDING/PURU_TOWER_AGE4/preview.png' },
    },
    SEAS: {
        NE: { pctX: 56.1, pctY: 77.4, widthFactor: 0.16, path: '/SUCAI_BUILDING/SEAS_WALL_STONE_NE/preview.png' },
        SE: { pctX: 57.6, pctY: 76.6, widthFactor: 0.16, path: '/SUCAI_BUILDING/SEAS_WALL_STONE_SE/preview.png' },
        POST: { pctX: 67.3, pctY: 85.9, widthFactor: 0.18, path: '/SUCAI_BUILDING/SEAS_WALL_POST/preview.png' },
        GATE: { pctX: 59.0, pctY: 76.4, widthFactor: 0.34, path: '/SUCAI_BUILDING/SEAS_GATE_STONE_NE/preview.png' },
        TOWER_AGE3: { pctX: 68.0, pctY: 87.3, widthFactor: 0.26, path: '/SUCAI_BUILDING/SEAS_TOWER_AGE3/preview.png' },
        TOWER_AGE4: { pctX: 69.8, pctY: 88.7, widthFactor: 0.26, path: '/SUCAI_BUILDING/SEAS_TOWER_AGE4/preview.png' },
    },
    SLAV: {
        NE: { pctX: 62.8, pctY: 80.0, widthFactor: 0.16, path: '/SUCAI_BUILDING/SLAV_WALL_STONE_NE/preview.png' },
        SE: { pctX: 62.6, pctY: 80.9, widthFactor: 0.16, path: '/SUCAI_BUILDING/SLAV_WALL_STONE_SE/preview.png' },
        POST: { pctX: 67.5, pctY: 86.7, widthFactor: 0.18, path: '/SUCAI_BUILDING/SLAV_WALL_POST/preview.png' },
        GATE: { pctX: 59.7, pctY: 77.3, widthFactor: 0.34, path: '/SUCAI_BUILDING/SLAV_GATE_STONE_NE/preview.png' },
        TOWER_AGE3: { pctX: 65.4, pctY: 89.4, widthFactor: 0.26, path: '/SUCAI_BUILDING/SLAV_TOWER_AGE3/preview.png' },
        TOWER_AGE4: { pctX: 68.5, pctY: 89.0, widthFactor: 0.26, path: '/SUCAI_BUILDING/SLAV_TOWER_AGE4/preview.png' },
    },
    WEST: {
        NE: { pctX: 60.7, pctY: 78.0, widthFactor: 0.16, path: '/SUCAI_BUILDING/WEST_WALL_STONE_NE/preview.png' },
        SE: { pctX: 60.6, pctY: 78.0, widthFactor: 0.16, path: '/SUCAI_BUILDING/WEST_WALL_STONE_SE/preview.png' },
        POST: { pctX: 68.1, pctY: 85.7, widthFactor: 0.18, path: '/SUCAI_BUILDING/WEST_WALL_POST/preview.png' },
        GATE: { pctX: 59.9, pctY: 75.6, widthFactor: 0.34, path: '/SUCAI_BUILDING/WEST_GATE_STONE_NE/preview.png' },
        TOWER_AGE3: { pctX: 70.8, pctY: 87.5, widthFactor: 0.26, path: '/SUCAI_BUILDING/WEST_TOWER_AGE3/preview.png' },
        TOWER_AGE4: { pctX: 69.6, pctY: 87.7, widthFactor: 0.26, path: '/SUCAI_BUILDING/WEST_TOWER_AGE4/preview.png' },
    },
    GREEK: {
        // 🔴 [2026-09-11 主人令「全部修复」] 希腊石墙 NE/SE 0.16 → 0.20：
        //    希腊素材的画身只占自己框的 ~73%（东亚 77%），同样 0.16 下墙片偏小，按 0.075 步长平铺时
        //    墙身会露出背景（真机量：33px 缝 → 0.20 时 7px、且肉眼已是连续墙）。锚点数值未动。
        NE: { pctX: 60.6, pctY: 78.8, widthFactor: 0.20, path: '/SUCAI_BUILDING/GREEK_WALL_STONE_NE/preview.png' },
        SE: { pctX: 60.0, pctY: 78.1, widthFactor: 0.20, path: '/SUCAI_BUILDING/GREEK_WALL_STONE_SE/preview.png' },
        POST: { pctX: 66.7, pctY: 84.4, widthFactor: 0.18, path: '/SUCAI_BUILDING/GREEK_WALL_POST/preview.png' },
        GATE: { pctX: 59.7, pctY: 74.1, widthFactor: 0.34, path: '/SUCAI_BUILDING/GREEK_GATE_STONE_NE/preview.png' },
        TOWER_AGE3: { pctX: 68.4, pctY: 86.4, widthFactor: 0.26, path: '/SUCAI_BUILDING/GREEK_TOWER_AGE3/preview.png' },
        TOWER_AGE4: { pctX: 69.0, pctY: 86.8, widthFactor: 0.26, path: '/SUCAI_BUILDING/GREEK_TOWER_AGE4/preview.png' },
    },
    THRACIAN: {
        NE: { pctX: 55.8, pctY: 72.9, widthFactor: 0.16, path: '/SUCAI_BUILDING/THRACIAN_WALL_STONE_NE/preview.png' },
        SE: { pctX: 57.4, pctY: 74.0, widthFactor: 0.16, path: '/SUCAI_BUILDING/THRACIAN_WALL_STONE_SE/preview.png' },
        POST: { pctX: 64.1, pctY: 83.3, widthFactor: 0.18, path: '/SUCAI_BUILDING/THRACIAN_WALL_POST/preview.png' },
        GATE: { pctX: 57.2, pctY: 73.3, widthFactor: 0.34, path: '/SUCAI_BUILDING/THRACIAN_GATE_STONE_NE/preview.png' },
        TOWER_AGE3: { pctX: 70.8, pctY: 87.3, widthFactor: 0.26, path: '/SUCAI_BUILDING/THRACIAN_TOWER_AGE3/preview.png' },
        TOWER_AGE4: { pctX: 71.2, pctY: 87.7, widthFactor: 0.26, path: '/SUCAI_BUILDING/THRACIAN_TOWER_AGE4/preview.png' },
    },
};

// 大城帝国时代加固墙（垛墙）锚点：2026-08-27 主人定「大城城墙用垛墙」，素材 WALL_FORTIFIED_* / GATE_FORTIFIED_NE
// 锚点从 _meta.json 提取（全文化标准关闭状态双塔大城门 closed + corner，widthFactor: 0.34，各风格独立锚点）
export const DE_FORTIFIED_ANCHORS_BY_STYLE: Record<string, Record<string, { pctX: number; pctY: number; widthFactor: number; path: string }>> = {
    AFRI: {
        NE: { pctX: 62.4, pctY: 79.5, widthFactor: 0.16, path: '/SUCAI_BUILDING/AFRI_WALL_FORTIFIED_NE/preview.png' },
        SE: { pctX: 62.1, pctY: 79.5, widthFactor: 0.16, path: '/SUCAI_BUILDING/AFRI_WALL_FORTIFIED_SE/preview.png' },
        POST: { pctX: 66.7, pctY: 85.1, widthFactor: 0.20, path: '/SUCAI_BUILDING/AFRI_WALL_FORTIFIED_POST/preview.png' },
        GATE: { pctX: 59.5, pctY: 75.7, widthFactor: 0.34, path: '/SUCAI_BUILDING/AFRI_GATE_FORTIFIED_NE/preview.png' },
    },
    ANDE: {
        NE: { pctX: 59.4, pctY: 77.2, widthFactor: 0.16, path: '/SUCAI_BUILDING/ANDE_WALL_FORTIFIED_NE/preview.png' },
        SE: { pctX: 59.0, pctY: 78.3, widthFactor: 0.16, path: '/SUCAI_BUILDING/ANDE_WALL_FORTIFIED_SE/preview.png' },
        POST: { pctX: 65.9, pctY: 85.1, widthFactor: 0.20, path: '/SUCAI_BUILDING/ANDE_WALL_FORTIFIED_POST/preview.png' },
        GATE: { pctX: 59.1, pctY: 75.6, widthFactor: 0.34, path: '/SUCAI_BUILDING/ANDE_GATE_FORTIFIED_NE/preview.png' },
    },
    ASIA: {
        NE: { pctX: 60.0, pctY: 77.9, widthFactor: 0.16, path: '/SUCAI_BUILDING/ASIA_WALL_FORTIFIED_NE/preview.png' },
        SE: { pctX: 59.5, pctY: 77.9, widthFactor: 0.16, path: '/SUCAI_BUILDING/ASIA_WALL_FORTIFIED_SE/preview.png' },
        POST: { pctX: 66.7, pctY: 85.4, widthFactor: 0.20, path: '/SUCAI_BUILDING/ASIA_WALL_FORTIFIED_POST/preview.png' },
        GATE: { pctX: 60.1, pctY: 75.7, widthFactor: 0.34, path: '/SUCAI_BUILDING/ASIA_GATE_FORTIFIED_NE/preview.png' },
    },
    CEAS: {
        NE: { pctX: 63.4, pctY: 81.0, widthFactor: 0.16, path: '/SUCAI_BUILDING/CEAS_WALL_FORTIFIED_NE/preview.png' },
        SE: { pctX: 62.8, pctY: 81.0, widthFactor: 0.16, path: '/SUCAI_BUILDING/CEAS_WALL_FORTIFIED_SE/preview.png' },
        POST: { pctX: 68.3, pctY: 85.4, widthFactor: 0.20, path: '/SUCAI_BUILDING/CEAS_WALL_FORTIFIED_POST/preview.png' },
        GATE: { pctX: 60.1, pctY: 76.3, widthFactor: 0.34, path: '/SUCAI_BUILDING/CEAS_GATE_FORTIFIED_NE/preview.png' },
    },
    EAST: {
        NE: { pctX: 60.9, pctY: 77.7, widthFactor: 0.16, path: '/SUCAI_BUILDING/EAST_WALL_FORTIFIED_NE/preview.png' },
        SE: { pctX: 61.7, pctY: 77.7, widthFactor: 0.16, path: '/SUCAI_BUILDING/EAST_WALL_FORTIFIED_SE/preview.png' },
        POST: { pctX: 67.4, pctY: 84.3, widthFactor: 0.20, path: '/SUCAI_BUILDING/EAST_WALL_FORTIFIED_POST/preview.png' },
        GATE: { pctX: 60.0, pctY: 76.2, widthFactor: 0.34, path: '/SUCAI_BUILDING/EAST_GATE_FORTIFIED_NE/preview.png' },
    },
    GREEK: {
        // 🔴 [2026-09-11 主人令「全部修复」] 这三行原是**美地（MEDI）的占位值**（69.8/85.4 恰是 MEDI 的值），
        //    与希腊自家素材热点不符（自家应为 61.8/78.8、61.8/79.4、64.3/82.6，POST 差 5.5%）。
        //    现按自家素材 _meta.json 的 anchor/box 还原。真机量：改前改后大城墙身缝均为 0px，无回退。
        NE: { pctX: 61.8, pctY: 78.8, widthFactor: 0.16, path: '/SUCAI_BUILDING/GREEK_WALL_FORTIFIED_NE/preview.png' },
        SE: { pctX: 61.8, pctY: 79.4, widthFactor: 0.16, path: '/SUCAI_BUILDING/GREEK_WALL_FORTIFIED_SE/preview.png' },
        POST: { pctX: 64.3, pctY: 82.6, widthFactor: 0.20, path: '/SUCAI_BUILDING/GREEK_WALL_FORTIFIED_POST/preview.png' },
        GATE: { pctX: 58.9, pctY: 73.7, widthFactor: 0.34, path: '/SUCAI_BUILDING/GREEK_GATE_FORTIFIED_NE/preview.png' },
    },
    INDI: {
        NE: { pctX: 60.0, pctY: 79.7, widthFactor: 0.16, path: '/SUCAI_BUILDING/INDI_WALL_FORTIFIED_NE/preview.png' },
        SE: { pctX: 60.7, pctY: 79.7, widthFactor: 0.16, path: '/SUCAI_BUILDING/INDI_WALL_FORTIFIED_SE/preview.png' },
        POST: { pctX: 65.8, pctY: 84.4, widthFactor: 0.19, path: '/SUCAI_BUILDING/INDI_WALL_FORTIFIED_POST/preview.png' },
        GATE: { pctX: 58.4, pctY: 75.2, widthFactor: 0.34, path: '/SUCAI_BUILDING/INDI_GATE_FORTIFIED_NE/preview.png' },
    },
    MEDI: {
        NE: { pctX: 61.8, pctY: 76.9, widthFactor: 0.16, path: '/SUCAI_BUILDING/MEDI_WALL_FORTIFIED_NE/preview.png' },
        SE: { pctX: 61.5, pctY: 78.7, widthFactor: 0.16, path: '/SUCAI_BUILDING/MEDI_WALL_FORTIFIED_SE/preview.png' },
        POST: { pctX: 69.8, pctY: 85.4, widthFactor: 0.20, path: '/SUCAI_BUILDING/MEDI_WALL_FORTIFIED_POST/preview.png' },
        GATE: { pctX: 60.8, pctY: 76.1, widthFactor: 0.34, path: '/SUCAI_BUILDING/MEDI_GATE_FORTIFIED_NE/preview.png' },
    },
    MESO: {
        NE: { pctX: 58.9, pctY: 78.9, widthFactor: 0.16, path: '/SUCAI_BUILDING/MESO_WALL_FORTIFIED_NE/preview.png' },
        SE: { pctX: 58.1, pctY: 78.9, widthFactor: 0.16, path: '/SUCAI_BUILDING/MESO_WALL_FORTIFIED_SE/preview.png' },
        POST: { pctX: 68.3, pctY: 85.4, widthFactor: 0.20, path: '/SUCAI_BUILDING/MESO_WALL_FORTIFIED_POST/preview.png' },
        GATE: { pctX: 59.4, pctY: 76.0, widthFactor: 0.34, path: '/SUCAI_BUILDING/MESO_GATE_FORTIFIED_NE/preview.png' },
    },
    ORIE: {
        NE: { pctX: 61.9, pctY: 78.4, widthFactor: 0.16, path: '/SUCAI_BUILDING/ORIE_WALL_FORTIFIED_NE/preview.png' },
        SE: { pctX: 61.5, pctY: 78.8, widthFactor: 0.16, path: '/SUCAI_BUILDING/ORIE_WALL_FORTIFIED_SE/preview.png' },
        POST: { pctX: 69.2, pctY: 84.4, widthFactor: 0.19, path: '/SUCAI_BUILDING/ORIE_WALL_FORTIFIED_POST/preview.png' },
        GATE: { pctX: 60.1, pctY: 75.4, widthFactor: 0.34, path: '/SUCAI_BUILDING/ORIE_GATE_FORTIFIED_NE/preview.png' },
    },
    PERSIAN: {
        NE: { pctX: 63.6, pctY: 80.5, widthFactor: 0.16, path: '/SUCAI_BUILDING/PERSIAN_WALL_FORTIFIED_NE/preview.png' },
        SE: { pctX: 64.1, pctY: 81.1, widthFactor: 0.16, path: '/SUCAI_BUILDING/PERSIAN_WALL_FORTIFIED_SE/preview.png' },
        POST: { pctX: 68.2, pctY: 83.7, widthFactor: 0.20, path: '/SUCAI_BUILDING/PERSIAN_WALL_FORTIFIED_POST/preview.png' },
        GATE: { pctX: 59.4, pctY: 74.2, widthFactor: 0.34, path: '/SUCAI_BUILDING/PERSIAN_GATE_FORTIFIED_NE/preview.png' },
    },
    PURU: {
        NE: { pctX: 59.2, pctY: 78.3, widthFactor: 0.16, path: '/SUCAI_BUILDING/PURU_WALL_FORTIFIED_NE/preview.png' },
        SE: { pctX: 60.3, pctY: 79.3, widthFactor: 0.16, path: '/SUCAI_BUILDING/PURU_WALL_FORTIFIED_SE/preview.png' },
        POST: { pctX: 65.9, pctY: 85.1, widthFactor: 0.20, path: '/SUCAI_BUILDING/PURU_WALL_FORTIFIED_POST/preview.png' },
        GATE: { pctX: 58.0, pctY: 75.5, widthFactor: 0.34, path: '/SUCAI_BUILDING/PURU_GATE_FORTIFIED_NE/preview.png' },
    },
    SEAS: {
        NE: { pctX: 60.0, pctY: 81.2, widthFactor: 0.16, path: '/SUCAI_BUILDING/SEAS_WALL_FORTIFIED_NE/preview.png' },
        SE: { pctX: 59.7, pctY: 80.6, widthFactor: 0.16, path: '/SUCAI_BUILDING/SEAS_WALL_FORTIFIED_SE/preview.png' },
        POST: { pctX: 67.4, pctY: 86.8, widthFactor: 0.20, path: '/SUCAI_BUILDING/SEAS_WALL_FORTIFIED_POST/preview.png' },
        GATE: { pctX: 59.7, pctY: 77.5, widthFactor: 0.34, path: '/SUCAI_BUILDING/SEAS_GATE_FORTIFIED_NE/preview.png' },
    },
    SLAV: {
        NE: { pctX: 65.0, pctY: 81.6, widthFactor: 0.16, path: '/SUCAI_BUILDING/SLAV_WALL_FORTIFIED_NE/preview.png' },
        SE: { pctX: 64.2, pctY: 81.6, widthFactor: 0.16, path: '/SUCAI_BUILDING/SLAV_WALL_FORTIFIED_SE/preview.png' },
        POST: { pctX: 66.0, pctY: 86.9, widthFactor: 0.21, path: '/SUCAI_BUILDING/SLAV_WALL_FORTIFIED_POST/preview.png' },
        GATE: { pctX: 59.3, pctY: 79.2, widthFactor: 0.34, path: '/SUCAI_BUILDING/SLAV_GATE_FORTIFIED_NE/preview.png' },
    },
    THRACIAN: {
        // 🔴 [2026-09-11 主人令「全部修复」] 同希腊：这三行原是美地（MEDI）占位值，
        //    按色雷斯自家素材 _meta.json 还原（自家应为 61.8/80.6、60.6/81.3、67.4/84.8）。
        NE: { pctX: 61.8, pctY: 80.6, widthFactor: 0.16, path: '/SUCAI_BUILDING/THRACIAN_WALL_FORTIFIED_NE/preview.png' },
        SE: { pctX: 60.6, pctY: 81.3, widthFactor: 0.16, path: '/SUCAI_BUILDING/THRACIAN_WALL_FORTIFIED_SE/preview.png' },
        POST: { pctX: 67.4, pctY: 84.8, widthFactor: 0.20, path: '/SUCAI_BUILDING/THRACIAN_WALL_FORTIFIED_POST/preview.png' },
        GATE: { pctX: 58.5, pctY: 75.2, widthFactor: 0.34, path: '/SUCAI_BUILDING/THRACIAN_GATE_FORTIFIED_NE/preview.png' },
    },
    WEST: {
        NE: { pctX: 62.7, pctY: 79.0, widthFactor: 0.16, path: '/SUCAI_BUILDING/WEST_WALL_FORTIFIED_NE/preview.png' },
        SE: { pctX: 62.6, pctY: 80.5, widthFactor: 0.16, path: '/SUCAI_BUILDING/WEST_WALL_FORTIFIED_SE/preview.png' },
        POST: { pctX: 69.8, pctY: 85.1, widthFactor: 0.20, path: '/SUCAI_BUILDING/WEST_WALL_FORTIFIED_POST/preview.png' },
        GATE: { pctX: 60.4, pctY: 75.9, widthFactor: 0.34, path: '/SUCAI_BUILDING/WEST_GATE_FORTIFIED_NE/preview.png' },
    },
};

/** 小城是否套用石墙（中城同款）：默认硬木栅栏；中原/北方/江南/希腊/中东文明古国套石墙。
 *  🔴 [2026-09-03 主人] 中原/北方/江南；[2026-09-11 主人] 加希腊。
 *  🔴 [2026-09-12 主人「中东的小城，也应该是石墙，对吧」→ 对，史实如此] 加**中东近东（ORIE 建筑风格）**：
 *     黎凡特/两河的大城，城防自青铜时代起就是**石构或土坯砖**（耶路撒冷/哈措尔/美吉多的巨石城墙与护坡、
 *     巴比伦的砖石城墙、推罗那座高约 45 m 的海岛石墙）；**木栅栏**只属于村落围栏、营地与行军木栅，
 *     本地区木材稀缺，主城防不可能用栅栏。
 *  ⚠️ 判据按**建筑风格**、不逐个 region 列名单：凡解析到 ORIE / PERSIAN 的 region 一律套石墙，
 *     以后新增中东/波斯 region 不必再来改这里（耶路撒冷 HEBREWS、阿尔贝拉 ASSYRIAN、波斯波利斯 ACHAEMENIDS
 *     全靠这条自动覆盖）。
 *  🔴 [2026-09-12 主人「好的」] 再加**波斯（PERSIAN 建筑风格）**：波斯本土城市同样是砖石城防
 *     （波斯波利斯/苏萨的砖石台地与城墙），木栅栏同样不对。 */
import { REGION_TO_DE_STYLE } from './cityDeStyle';
/** 🔴 [2026-10-02 主人定「城型即时代：城寨＝古典、小城＝封建、中城＝城堡、大城＝帝国」，小城围墙按**封建时代（公元 400~1050 年）**算]
 *  小城围墙是石墙还是木栅，**按建筑风格（16 母体）定**，战略地图与战术模式都调这一个函数（不再按「区域」）。
 *  判据：封建时代该文明的小城聚落，主流是夯土／砖石／土坯（→ 石墙）还是土垒木栅／原木栅（→ 木栅）。夯土、土坯归入石墙大类（素材只有石墙与木栅两种）。
 *  ✅ 石墙：东亚 ASIA · 东南欧（拜占庭／高加索）EAST · 地中海 MEDI · 中东 ORIE · 印度 INDI · 普鲁 PURU（封建＝达罗毗荼，朱罗花岗岩石构）· 东南亚 SEAS（大陆：高棉／蒲甘／越南）· 中美 MESO · 非洲 AFRI · 波斯 PERSIAN · 希腊 GREEK · 色雷斯 THRACIAN · **西欧 WEST（2026-10-05 改，见下）**
 *  🌲 木栅：东北欧 SLAV（原木堡寨）· 中亚 CEAS（游牧车阵木栅）· 安第斯 ANDE（原住民原木围栅）· 毡帐营地 YURT（营地自带栅栏，不走这里）
 *  例外（按二三级风格／区域压过母体）：日本 JAPAN、东北 NORTHEAST、蒙古 MONGOL／漠北蒙古 MOBEI_MONGOL、库曼 CUMAN、马来群岛 MALAY、**维京 VIKINGS、凯尔特 CELTS** → 木栅；西域 WESTERN、印加 INCA → 石墙。
 *  ⚠️ 斯巴达「不筑城墙」按木栅归（素材只有两种）。历史依据与逐文明考证见 AGENTS.md「三之四」。
 *
 *  🔴 [2026-10-05 主人令「WEST 这一档一刀切判木栅，不符合历史……按历史修复」→ 最小、最贴史实的一刀]
 *    **WEST 由木栅改判石墙**，同时把 **VIKINGS / CELTS 补进木栅例外**（它们的城防传统是土垒木栅／环堡，与大陆石墙城不是一回事）。
 *    史实依据：大陆中世纪西欧（法兰西／德意志／英格兰／低地）诸城，封建时代主流城防是**石／砖墙**——
 *      布鲁日（1127 特许状即提石墙）、不莱梅（1229 石墙）、牛津（12 世纪）、科隆与美因茨（罗马旧墙续用并加固）、
 *      图尔／纳博讷（罗马石墙）、约克（罗马石墙）、乌得勒支、什切青、海牙等皆为砖石城防；
 *      而「土丘木栅（motte-and-bailey）／环形堡」是**维京**与**凯尔特**的传统形制 —— 那两档在库里已有自己的二三级风格键，
 *      故木栅的典型归它们，WEST 这一档留石墙。
 *    实测影响（`scratch/_audit_west_wall_flip.mts`，本次改动 vs 改前判据）：**木栅→石墙 24 座、石墙→木栅 0 座**。
 *      母体落在 WEST 的小城 30 座 → **石墙 24 / 木栅 6**（木栅＝VIKINGS 2 ＋ CELTS 3 ＋ 拉赫修院 1）。
 *    ⚠️ **BRITONS 那 3 座**（温彻斯特/格洛斯特有罗马石墙、坎佩尔是木栅）主人指定本次不动；
 *      但它们的 deStyle 就是 WEST，随母体一并转石墙（现判：温彻斯特石、格洛斯特石、坎佩尔石）—— 逐座给依据后再定。 */
export const SMALL_CITY_STONE_BY_STYLE: Record<string, boolean> = {
    ASIA: true, EAST: true, MEDI: true, ORIE: true, INDI: true, PURU: true, SEAS: true, MESO: true, AFRI: true, PERSIAN: true, GREEK: true, THRACIAN: true,
    // 🔴 [2026-10-05 主人令] WEST：false → true（西欧大陆诸城史实是石／砖墙）
    WEST: true, SLAV: false, CEAS: false, ANDE: false, YURT: false,
};
// 🔴 [2026-10-19 主人令「日本、斯拉夫、波兰、立陶宛、白山黑水、马来 他们的小城依然保持栅栏。其他都是石墙。」]
//     小城木栅只保留这 6 个风格；其余一律石墙，不再按母体/其他例外判。
// 🔴 [2026-10-19 主人令「不要动漠北。这是独立系统。」] 漠北蒙古（MONGOL / MOBEI_MONGOL）不参与这条，
//     保持其独立系统的木栅口径，不能被顺手改成石墙。
const SMALL_CITY_WOOD_OVERRIDE = new Set(['JAPAN', 'SLAVIC', 'POLES', 'LITHUANIANS', 'NORTHEAST', 'MALAY', 'MONGOL', 'MOBEI_MONGOL']);

// 🔴 [2026-11-02 主人令「太宰府改为有石墙，类型不变」] **逐城石墙例外**：木栅风格里的个别城按史实给石墙。
//   太宰府（city_taizaifu，buildingStyle=JAPAN、城型仍是 small_city）＝大宰府政厅与观世音寺一带的条坊都市，
//   外围有大野城/基肄城石垒与水城土堤，按主人令改石墙；只改材质，不改城型。其余日本小城照旧木栅。
const SMALL_CITY_STONE_BY_CITY = new Set(['city_taizaifu']);

export function smallCityUsesStoneWall(
    deStyle: string | undefined | null,
    rawStyle?: string | null,
    region?: string | null,
    /** 据点 id（逐城例外用；不传则退化为按风格/区域判，行为与加此参数前一致） */
    cityId?: string | null,
): boolean {
    // 逐城例外优先（目前只有太宰府）
    if (cityId && SMALL_CITY_STONE_BY_CITY.has(cityId)) return true;
    // 🔴 [2026-10-19 主人令] 只看建筑风格：只有 JAPAN/SLAVIC/POLES/LITHUANIANS/NORTHEAST/MALAY 用木栅，其余全石墙。
    if (rawStyle) return !SMALL_CITY_WOOD_OVERRIDE.has(rawStyle);
    // 无 rawStyle 的旧调用（战场等）沿用母体规则
    return !!deStyle && SMALL_CITY_STONE_BY_STYLE[deStyle] === true;
}

export function shouldUseStoneWall(region: string | undefined | null): boolean {
    if (!region) return false;
    // 🔴 [主人定 2026-10-02] 小城城墙按「城防材质历史传统」判：
    //   非木构（石 / 砖 / 夯土 / 土坯 / 巨石）→ 石墙；真木构（木栅 / 木墙 / 竹木）→ 木栅栏。
    // ① 明确石墙（木栅母体内的例外）：西域绿洲城邦 = 土坯/夯土城（交河、高昌、于阗、龟兹），非游牧木栅
    if (region === 'WESTERN') return true;
    // ② 明确木栅（石墙母体内的例外）：日本（中世馆 = 土垒+木栅）、蒙古/草原（毡帐木栅）、
    //    马来（满剌加木石水寨）、南美非安第斯核心（图皮/穆伊斯卡/马普切 = 木/土）
    if (region === 'JAPAN' || region === 'MONGOL' || region === 'MONGOLS' || region === 'MALAY') return false;
    if (region === 'TUPI' || region === 'MUISCA' || region === 'MAPUCHE') return false;
    if (region.includes('STEPPE') || region.includes('MOBEI_MONGOL')) return false;
    const style = (REGION_TO_DE_STYLE as Record<string, string>)[region];
    // ③ 木栅母体：中亚游牧(CEAS) / 西欧日耳曼(WEST) / 东北欧斯拉夫(SLAV) / 色雷斯(THRACIAN) / 草原毡帐(YURT)
    if (style === 'CEAS' || style === 'WEST' || style === 'SLAV' || style === 'THRACIAN' || style === 'YURT') return false;
    // ④ 其余母体（东亚中国系 ASIA / 印度 INDI / 普鲁 PURU / 中东 ORIE / 地中海 MEDI / 波斯 PERSIAN /
    //    希腊 GREEK / 中美 MESO / 安第斯 ANDE / 东南欧 EAST / 非洲 AFRI / 东南亚 SEAS）→ 石墙
    return true;
}

export interface TacticalWallSetup {
    wallMat: 'FORTIFIED' | 'STONE' | 'HARDWOOD' | 'DARK' | 'ARCHAIC' | 'FENCE' | 'NONE';
    wBase: string;
    gBase: string;
    wallPost: string;
}

/**
 * 战术攻城战斗围墙材质与部件基名解析（100% 对齐战略地图据点围墙）：
 * 保证战略地图上用哪种围墙，战术模式攻城战中就用哪种围墙。
 */
export function resolveTacticalWallSetup(
    cityType: string | undefined | null,
    buildingStyle: string,
    regionCulture: string | undefined | null,
    cityId: string | undefined | null,
    rawBuildingStyle?: string | null,   // 据点原始建筑风格（二三级，如 JAPAN／NORTHEAST），小城石木判据要用
    stockadeFenceKey?: StockadeFenceKey | null,   // 城寨：已按战略地图同一顺序定好的栅栏材质（见 resolveStockadeFenceKey），有就用它
): TacticalWallSetup {
    const isYurt = buildingStyle === 'YURT';
    const isStockade = cityType === 'stockade';

    if (isYurt) {
        if (cityType === 'pass') {
            return { wallMat: 'NONE', wBase: '', gBase: '', wallPost: '' };
        }
        if (isStockade) {
            return {
                wallMat: 'ARCHAIC',
                wBase: 'ARCHAIC_WALL_PALISADE',
                gBase: 'ARCHAIC_GATE_PALISADE',
                wallPost: 'DARK_WALL_PALISADE_POST',
            };
        }
        // 草原营地大/中/小城两套栅栏（DARK 或 ARCHAIC，按 cityId 确定性哈希，两端绝对同步）
        const palisadeVariant = (deHashString((cityId || 'yurt') + '|palisade_variant') & 1) === 0 ? 'DARK' : 'ARCHAIC';
        if (palisadeVariant === 'DARK') {
            return {
                wallMat: 'DARK',
                wBase: 'DARK_WALL_PALISADE',
                gBase: 'DARK_GATE_PALISADE',
                wallPost: 'DARK_WALL_PALISADE_POST',
            };
        } else {
            return {
                wallMat: 'ARCHAIC',
                wBase: 'ARCHAIC_WALL_PALISADE',
                gBase: 'ARCHAIC_GATE_PALISADE',
                wallPost: 'DARK_WALL_PALISADE_POST',
            };
        }
    }

    if (isStockade) {
        // 🔴 [2026-10-18 主人令「四种材质按 66 个建筑风格分配」] 优先用 66 风格的原始 buildingStyle；
        //    没有就按 rawBuildingStyle / 16 母体兜底。
        const fenceKey = stockadeFenceKey || getStockadeFenceKeyByStyle(rawBuildingStyle || buildingStyle);
        switch (fenceKey) {
            case 'FENCE':
                return {
                    wallMat: 'FENCE',
                    wBase: 'FENCE_WALL',
                    gBase: 'FENCE_GATE',
                    wallPost: 'FENCE_WALL_POST',
                };
            case 'HARDWOOD':
                return {
                    wallMat: 'HARDWOOD',
                    wBase: 'HARDWOOD_WALL_PALISADE',
                    gBase: 'DARK_GATE_PALISADE',
                    wallPost: 'HARDWOOD_WALL_PALISADE_POST',
                };
            case 'DARK':
                return {
                    wallMat: 'DARK',
                    wBase: 'DARK_WALL_PALISADE',
                    gBase: 'DARK_GATE_PALISADE',
                    wallPost: 'DARK_WALL_PALISADE_POST',
                };
            case 'ARCHAIC':
                return {
                    wallMat: 'ARCHAIC',
                    wBase: 'ARCHAIC_WALL_PALISADE',
                    gBase: 'ARCHAIC_GATE_PALISADE',
                    wallPost: 'DARK_WALL_PALISADE_POST',
                };
        }
    }

    if (cityType === 'small_city') {
        // 传 cityId：逐城石墙例外（见 SMALL_CITY_STONE_BY_CITY，目前＝太宰府 2026-11-02）
        if (smallCityUsesStoneWall(buildingStyle, rawBuildingStyle, regionCulture, cityId)) {
            return {
                wallMat: 'STONE',
                wBase: `${buildingStyle}_WALL_STONE`,
                gBase: `${buildingStyle}_GATE_STONE`,
                wallPost: `${buildingStyle}_WALL_POST`,
            };
        }
        // 非石墙小城：按 69 文化分配三套木栅（HARDWOOD / DARK / ARCHAIC）
        const palKey = getSmallCityPalisadeKeyByStyle(rawBuildingStyle || buildingStyle);
        if (palKey === 'DARK') {
            return {
                wallMat: 'DARK',
                wBase: 'DARK_WALL_PALISADE',
                gBase: 'DARK_GATE_PALISADE',
                wallPost: 'DARK_WALL_PALISADE_POST',
            };
        }
        if (palKey === 'ARCHAIC') {
            return {
                wallMat: 'ARCHAIC',
                wBase: 'ARCHAIC_WALL_PALISADE',
                gBase: 'ARCHAIC_GATE_PALISADE',
                wallPost: 'HARDWOOD_WALL_PALISADE_POST',
            };
        }
        return {
            wallMat: 'HARDWOOD',
            wBase: 'HARDWOOD_WALL_PALISADE',
            gBase: 'DARK_GATE_PALISADE',
            wallPost: 'HARDWOOD_WALL_PALISADE_POST',
        };
    }

    if (cityType === 'medium_city') {
        const isFortified = !!cityId && ((deHashString(cityId + '|medium_wall_style') % 3) === 2);
        if (isFortified) {
            return {
                wallMat: 'FORTIFIED',
                wBase: `${buildingStyle}_WALL_FORTIFIED`,
                gBase: `${buildingStyle}_GATE_FORTIFIED`,
                wallPost: `${buildingStyle}_WALL_FORTIFIED_POST`,
            };
        }
        return {
            wallMat: 'STONE',
            wBase: `${buildingStyle}_WALL_STONE`,
            gBase: `${buildingStyle}_GATE_STONE`,
            wallPost: `${buildingStyle}_WALL_POST`,
        };
    }

    if (cityType === 'big_city') {
        return {
            wallMat: 'FORTIFIED',
            wBase: `${buildingStyle}_WALL_FORTIFIED`,
            gBase: `${buildingStyle}_GATE_FORTIFIED`,
            wallPost: `${buildingStyle}_WALL_FORTIFIED_POST`,
        };
    }

    if (cityType === 'pass') {
        return {
            wallMat: 'STONE',
            wBase: `${buildingStyle}_WALL_STONE`,
            gBase: `${buildingStyle}_GATE_STONE`,
            wallPost: `${buildingStyle}_WALL_POST`,
        };
    }

    // 默认兜底
    return {
        wallMat: 'FORTIFIED',
        wBase: `${buildingStyle}_WALL_FORTIFIED`,
        gBase: `${buildingStyle}_GATE_FORTIFIED`,
        wallPost: `${buildingStyle}_WALL_FORTIFIED_POST`,
    };
}

/* ==========================================================================
 * 险要 / 大城的围墙件表（🔴 [M4 件表版 · 2026-10-11] **纯搬迁自 `TerritorySystem`，逐行照搬、一字未改**）
 *   搬迁缘由：战术模式要把城池摆到地图正中、且形制与战略地图**同一份**，
 *   就必须直接调真函数（不许复刻一份，本仓血训：小城石墙名单三处各判一次 → 三处不同步）。
 *   `TerritorySystem` 侧改成 import 回来（名字无 alias）⇒ **调用点一个字不用改**。
 * ========================================================================== */

/** 险要矩形城墙：长 = LSeg 个 SE 段+门，宽 = WSeg 个 NE 段，两门朝外一致、四角箭塔随机洗牌（2026-08 主人定矩形城样式，2026-09-08 主人定四角箭塔随机分布） */
/**
 * 矩形险要围墙拓扑。
 * @param extraGateTower 🔴 [2026-09-11 主人定] 日本 / 青藏 险要：城堡 + **5** 座箭塔（比通用险要多一座门楼箭塔）。
 *   城门所在长边（底边）的 k=halfL±1 两个槽位本来就是给门留的**空位**，正好放这座门楼箭塔，不动任何墙段。
 */
export function computeRectWall(baseSize: number, LSeg: number, WSeg: number, rnd?: () => number, extraGateTower = false): PalisadeGridPiece[] {
    const sx = baseSize * 0.075, sy = sx * 0.58;
    const P0 = { x: 0, y: 0 };
    const P1 = { x: LSeg * sx, y: LSeg * sy };
    const P2 = { x: (LSeg + WSeg) * sx, y: (LSeg - WSeg) * sy };
    const P3 = { x: WSeg * sx, y: -WSeg * sy };
    const cx = (P0.x + P1.x + P2.x + P3.x) / 4, cy = (P0.y + P1.y + P2.y + P3.y) / 4;
    const pieces: PalisadeGridPiece[] = [];
    const put = (x: number, y: number, type: 'NE' | 'SE' | 'POST' | 'GATE' | 'TOWER_AGE3' | 'TOWER_AGE4', flipX?: boolean) =>
        pieces.push({ x: x - cx, y: y - cy, type, flipX: !!flipX });

    // 四角随机洗牌放置 2 大型箭塔 + 2 警戒箭塔，位置不再固定（2026-09-08 主人定）
    const towerPool: ('TOWER_AGE3' | 'TOWER_AGE4')[] = ['TOWER_AGE4', 'TOWER_AGE4', 'TOWER_AGE3', 'TOWER_AGE3'];
    if (rnd) {
        for (let i = towerPool.length - 1; i > 0; i--) {
            const j = Math.floor(rnd() * (i + 1));
            [towerPool[i], towerPool[j]] = [towerPool[j], towerPool[i]];
        }
    }
    put(P0.x, P0.y, towerPool[0]);
    put(P1.x, P1.y, towerPool[1]);
    put(P2.x, P2.y, towerPool[2]);
    put(P3.x, P3.y, towerPool[3]);
    const halfL = Math.floor(LSeg / 2);
    // 底边 P0→P1（右下=SE）长边+门
    for (let k = 1; k < LSeg; k++) { if (k >= halfL - 1 && k <= halfL + 1) continue; put(P0.x + k * sx, P0.y + k * sy, 'SE'); }
    put(P0.x + halfL * sx, P0.y + halfL * sy, 'GATE', true);
    // 🔴 [2026-09-11 主人定] 日本 / 青藏 险要额外加第 5 座箭塔（门楼箭塔，占城门右侧那个本来就空着的槽位）
    if (extraGateTower) put(P0.x + (halfL + 1) * sx, P0.y + (halfL + 1) * sy, 'TOWER_AGE4');
    // 右边 P1→P2（右上=NE）短边纯墙
    for (let k = 1; k < WSeg; k++) put(P1.x + k * sx, P1.y - k * sy, 'NE');
    // 顶边 P2→P3（左上=NE镜像）长边+门（与底门同翻转=朝外一致）
    for (let k = 1; k < LSeg; k++) { if (k >= halfL - 1 && k <= halfL + 1) continue; put(P2.x - k * sx, P2.y - k * sy, 'NE', true); }
    put(P2.x - halfL * sx, P2.y - halfL * sy, 'GATE', true);
    // 左边 P3→P0（左下=SE镜像）短边纯墙
    for (let k = 1; k < WSeg; k++) put(P3.x - k * sx, P3.y + k * sy, 'SE', true);
    return pieces;
}

/** 大城加固城墙与双塔门楼体系：
 *  加固城门采用 AoE2 DE 标准关闭状态双塔城门（closed + gate corner），左右自带门塔，
 *  在西北与东南墙段中部各设一门（k = S-1..S+1 留空让给双塔门楼），两端城墙严丝合缝咬入门塔外壁。 */
export function computeFortifiedWallAndGate(baseSize: number, S: number = 7, narrowGate: boolean = false): PalisadeGridPiece[] {
    const stepX = baseSize * 0.075;
    const stepY = stepX * 0.58;
    const AX = 2 * S;
    const pieces: PalisadeGridPiece[] = [];

    const westX = -AX * stepX;
    const eastX = AX * stepX;
    const northY = -AX * stepY;
    const southY = AX * stepY;

    // 四角加固角楼
    pieces.push({ x: westX, y: 0, type: 'POST' });
    pieces.push({ x: 0, y: northY, type: 'POST' });
    pieces.push({ x: eastX, y: 0, type: 'POST' });
    pieces.push({ x: 0, y: southY, type: 'POST' });

    // 西北边：西角→北角（NE右上走向），k=S-1..S+1 让给城门（嵌墙中部）
    for (let k = 1; k < AX; k++) {
        if (narrowGate ? k === S : (k >= S - 1 && k <= S + 1)) continue;
        pieces.push({ x: westX + k * stepX, y: -k * stepY, type: 'NE' });
    }
    pieces.push({ x: westX + S * stepX, y: -S * stepY, type: 'GATE' });   // 西北墙中部双塔加固城门（原门，东北西南走向）

    // 东北边：北角→东角（SE右下走向），[2026-09-08 主人定] 添加西北东南走向城门（镜像）
    for (let k = 1; k < AX; k++) {
        if (narrowGate ? k === S : (k >= S - 1 && k <= S + 1)) continue;
        pieces.push({ x: k * stepX, y: northY + k * stepY, type: 'SE' });
    }
    pieces.push({ x: S * stepX, y: northY + S * stepY, type: 'GATE', flipX: true }); // 东北墙中部双塔加固城门（镜像门）

    // 东南边：东角→南角（SE左下走向，带镜像），k=S-1..S+1 让给城门
    for (let k = 1; k < AX; k++) {
        if (narrowGate ? k === S : (k >= S - 1 && k <= S + 1)) continue;
        pieces.push({ x: eastX - k * stepX, y: k * stepY, type: 'SE', flipX: true });
    }
    pieces.push({ x: eastX - S * stepX, y: S * stepY, type: 'GATE' });    // 东南墙中部双塔加固城门（原门，东北西南走向）

    // 西南边：南角→西角（NE左上走向，带镜像），[2026-09-08 主人定] 添加西北东南走向城门（镜像）
    for (let k = 1; k < AX; k++) {
        if (narrowGate ? k === S : (k >= S - 1 && k <= S + 1)) continue;
        pieces.push({ x: -k * stepX, y: southY - k * stepY, type: 'NE', flipX: true });
    }
    pieces.push({ x: -S * stepX, y: southY - S * stepY, type: 'GATE', flipX: true }); // 西南墙中部双塔加固城门（镜像门）

    return pieces;
}

/**
 * 🔴 [2026-10-12 主人「是不是应该先计算下，四个城门，四个城垛，八段城墙，每段多少个城墙？」]
 * 战术侧大城的加固墙圈，**按 DE 格子逐格生成**（不按比例缩放）。
 *   格坐标 (i, j)：格心在整数点，屏幕 x = (i − j)·tileW/2、y = (i + j)·tileH/2。
 *   一边 = 角楼 + 墙 seg 格 + 城门 4 格 + 墙 seg 格 + 角楼 ⇒ 角到角 L = 2·seg + 5 步；
 *   城门 4 格（门 2 + 门塔 2，DE DAT：门本体 2×1 格）⇒ 门心在两格之间（半整数点），两侧墙段等长。
 *   墙圈占 i, j ∈ [a, a + L]，a = −⌊L/2⌋（四个角楼都在格心上；圈心在 (a + L/2, a + L/2)）。
 * 🔴 [2026-10-12 主人「为什么只有巴黎这里缺一块」] **一律不镜像**：等轴素材的侧面、阴影按单一朝向绘制，镜像顶替会让门塔接墙处错位。
 *    DE 东北向、东南向的墙段与城门各有一套素材 ⇒ 左上边、右下边（走向 ↗↙）用 NE；右上边、左下边（走向 ↘↖）用 SE。
 */
export function buildFortifiedRingOnGrid(seg: number, tileW: number, tileH: number, gateEdges: readonly boolean[] = [true, true, true, true]): { pieces: PalisadeGridPiece[]; L: number; a: number } {
    const r = buildFortifiedRectRingOnGrid(seg, seg, tileW, tileH, gateEdges);
    return { pieces: r.pieces, L: r.Li, a: r.ai };
}

/**
 * 🔴 [2026-10-20 主人令「东方很多险要应该都是矩形的，不是方形的……先做个样子」]
 * 方形加固墙圈的**矩形泛化**（只给「险要矩形形制」用；方形仍走上面的 `buildFortifiedRingOnGrid`，两者输出逐件一致）：
 *   · 两个方向分别算边长：i 向（屏幕 ↘）边长 `Li = 2·segI + 5`，j 向（屏幕 ↗）边长 `Lj = 2·segJ + 5`；
 *   · 一角的城垛 + 该边墙段 + 城门 4 格 + 墙段 + 下一角城垛；城门居中 ⇒ 每条边按**自己那条边**的 seg 算门位：
 *       j 向的两条边（W→N、E→S）用 segJ，i 向的两条边（N→E、S→W）用 segI；
 *   · 圈心恒在 (0.5, 0.5)：`ai = −⌊Li/2⌋`、`aj = −⌊Lj/2⌋`，Li/Lj 都是奇数 ⇒ 圈心屏幕坐标恒为 (0, +tileH/2)，
 *     与 `buildDeCityGridHtml` 的容器/铺装中心同源；
 *   · 每件坐标仍用 at(i,j) = ((i−j)·tileW/2, (i+j)·tileH/2)，与方形同一套格坐标。
 */
export function buildFortifiedRectRingOnGrid(
    segI: number, segJ: number, tileW: number, tileH: number,
    gateEdges: readonly boolean[] = [true, true, true, true],
): { pieces: PalisadeGridPiece[]; Li: number; Lj: number; ai: number; aj: number } {
    const Li = 2 * segI + 5, Lj = 2 * segJ + 5;
    const ai = -Math.floor(Li / 2), aj = -Math.floor(Lj / 2);
    const hx = tileW / 2, hy = tileH / 2;
    const at = (i: number, j: number) => ({ x: (i - j) * hx, y: (i + j) * hy });
    const pieces: PalisadeGridPiece[] = [];
    const N = { i: ai, j: aj }, E = { i: ai + Li, j: aj }, S = { i: ai + Li, j: aj + Lj }, W = { i: ai, j: aj + Lj };
    for (const c of [W, N, E, S]) pieces.push({ ...at(c.i, c.j), type: 'POST' });
    // 四条边：起点角、每步增量、墙段 / 城门朝向（DE 两套素材，不镜像）、这条边的 seg（城门居中 + 两侧墙段等长）
    const edges: Array<{ from: { i: number; j: number }; di: number; dj: number; dir: 'NE' | 'SE'; seg: number }> = [
        { from: W, di: 0, dj: -1, dir: 'NE', seg: segJ },   // 左上边：西角 → 北角（屏幕 ↗）
        { from: N, di: 1, dj: 0, dir: 'SE', seg: segI },    // 右上边：北角 → 东角（屏幕 ↘）
        { from: E, di: 0, dj: 1, dir: 'NE', seg: segJ },    // 右下边：东角 → 南角（屏幕 ↙，与 ↗ 同一走向）
        { from: S, di: -1, dj: 0, dir: 'SE', seg: segI },   // 左下边：南角 → 西角（屏幕 ↖，与 ↘ 同一走向）
    ];
    edges.forEach((e, k) => {
        const hasGate = gateEdges[k] !== false;   // 不开门的边整边是墙（中城普通双门款：只开左上、右下两边）
        const seg = e.seg;
        const len = e.di === 0 ? Lj : Li;         // 这条边从起点角到终点角的总步数（= 2·seg + 5）
        const gateMid = seg + 2.5;                // 从起点角楼数，门心所在的步数（半整数）
        const isWall = (t: number) => t <= seg || t >= seg + 5;   // t = 1 … len−1
        for (let t = 1; t <= len - 1; t++) {
            if (hasGate && !isWall(t)) continue;
            pieces.push({ ...at(e.from.i + e.di * t, e.from.j + e.dj * t), type: e.dir });
        }
        if (hasGate) pieces.push({ ...at(e.from.i + e.di * gateMid, e.from.j + e.dj * gateMid), type: 'GATE', gateDir: e.dir });
    });
    return { pieces, Li, Lj, ai, aj };
}

/**
 * 🔴 [2026-10-12 主人令「险要外围再套一圈普通石墙，四门，错开，用正南北东西朝向的城门」]
 * 外圈墙：与 `buildFortifiedRingOnGrid` 同一套格坐标与走向（圈心同在 (a + L/2, a + L/2)），但**门不开在边中间，开在菱形四个顶点**
 *（屏幕正西 W / 正北 N / 正东 E / 正南 S），与内圈边中间的门自然错开。
 *   · 每个顶点：照常放城垛（两条边的墙在城垛处转角，同内圈）；🔴 [2026-10-12 主人报「下方的这个城门和城墙对不上」]
 *     原先门塔直接坐在顶点上、另一条边的墙从垂直方向顶到门塔，接不上 ⇒ 门沿「以它为起点的那条边」开，城垛与门之间隔一段墙（见下）；
 *   · 上一条边的墙一直接到该顶点的城垛（t = L−1）。
 *   · DE 门素材只有 NE / SE 两种走向（无真正朝正向的门），所以每个顶点的门只能顺着一条边开。
 */
export function buildCornerGateRingOnGrid(seg: number, tileW: number, tileH: number): { pieces: PalisadeGridPiece[]; L: number; a: number } {
    const r = buildCornerGateRectRingOnGrid(seg, seg, tileW, tileH);
    return { pieces: r.pieces, L: r.Li, a: r.ai };
}

/**
 * 🔴 [2026-10-20 主人令「东方险要改矩形」] 外圈墙的**矩形泛化**（方形仍走上面的 `buildCornerGateRingOnGrid`，输出逐件一致）：
 *   · 外圈比内圈再大一圈：i 向 `Li = 2·segI + 5`、j 向 `Lj = 2·segJ + 5`；
 *   · 每条边两道门（8 门），门位按这条边的长度取 ~26% / ~74%（方形 L=25 时正好回到原来的 6.5 / 18.5，8 门间距均匀）；
 *   · 门的 4 格 = 门本体 2 + 两侧门塔各 1，故门的格位 = |t − 门心| < 2；
 *   · 圈心同样恒在 (0.5, 0.5)，坐标仍用 at(i,j)。
 */
export function buildCornerGateRectRingOnGrid(
    segI: number, segJ: number, tileW: number, tileH: number,
): { pieces: PalisadeGridPiece[]; Li: number; Lj: number; ai: number; aj: number } {
    const Li = 2 * segI + 5, Lj = 2 * segJ + 5;
    const ai = -Math.floor(Li / 2), aj = -Math.floor(Lj / 2);
    const hx = tileW / 2, hy = tileH / 2;
    const at = (i: number, j: number) => ({ x: (i - j) * hx, y: (i + j) * hy });
    const pieces: PalisadeGridPiece[] = [];
    const N = { i: ai, j: aj }, E = { i: ai + Li, j: aj }, S = { i: ai + Li, j: aj + Lj }, W = { i: ai, j: aj + Lj };
    const edges: Array<{ from: { i: number; j: number }; di: number; dj: number; dir: 'NE' | 'SE'; len: number }> = [
        { from: W, di: 0, dj: -1, dir: 'NE', len: Lj },
        { from: N, di: 1, dj: 0, dir: 'SE', len: Li },
        { from: E, di: 0, dj: 1, dir: 'NE', len: Lj },
        { from: S, di: -1, dj: 0, dir: 'SE', len: Li },
    ];
    for (const c of [W, N, E, S]) pieces.push({ ...at(c.i, c.j), type: 'POST' });
    for (const e of edges) {
        // 🔴 [2026-10-20 主人令「8 个城门挨得有点近，分开一些，让 8 个城门间距差不多」]
        //    L=25 时原为 6.5 / 18.5（≈26% / 74%）；矩形两边长度不同，门位按各自边长取同样的比例 ⇒ 8 门沿环均匀。
        const t1 = Math.floor(e.len * 0.26) + 0.5;
        const t2 = Math.floor(e.len * 0.74) + 0.5;
        const gateCells = [t1, t2];
        const seq: Array<{ t: number; gate: boolean }> = [];
        for (let t = 1; t <= e.len - 1; t++) {
            if (gateCells.some((g) => Math.abs(t - g) < 2)) continue;   // 门的 4 格让给城门
            seq.push({ t, gate: false });
        }
        seq.push({ t: t1, gate: true }, { t: t2, gate: true });
        seq.sort((a, b) => a.t - b.t);   // 与方形原实现同序（墙…门…墙…门…墙）
        for (const s of seq) {
            pieces.push({
                ...at(e.from.i + e.di * s.t, e.from.j + e.dj * s.t),
                type: s.gate ? 'GATE' : e.dir,
                ...(s.gate ? { gateDir: e.dir } : {}),
            });
        }
    }
    return { pieces, Li, Lj, ai, aj };
}

/**
 * 🔴 [2026-10-20 主人令「东方很多险要应该都是矩形的，不是方形的……先做个样子我看看」]
 * 险要（pass）双圈形制参数 —— **一处定义**，`TerritorySystem` 摆城与 `Scene13GroundLayerGL` 台地平整共用：
 *   · 方形（现状）：内圈 17×17 步、外圈 25×25 步；
 *   · 矩形（新，2:1）：内圈 21×13 步、外圈 29×21 步。两边周长与方形**完全相同**
 *     （内 2·(21+13)=68 = 2·(17+17)，外 100 = 100）⇒ 墙/门件总数不变，只把形状拉长。
 */
export const PASS_SQUARE_RINGS = {
    inner: { segI: 6, segJ: 6 },    // Li 17 × Lj 17
    outer: { segI: 8, segJ: 8 },    // Li 21 × Lj 21（紧挨内套，间距 2 格）
} as const;
export const PASS_RECT_RINGS = {
    inner: { segI: 8, segJ: 4 },    // Li 21 × Lj 13（长轴沿 i：屏幕 ↘）
    outer: { segI: 10, segJ: 6 },   // Li 25 × Lj 17（紧挨内套，间距 2 格）
} as const;
/** 🔴 [2026-10-20 主人令「再做一个镜像的矩形」] 矩形镜像：长轴换到 j 方向（屏幕 ↙），
 *  即把上面长/短轴对调（内 13×21、外 21×29）；周长、件数、9 栋塔位规则完全同矩形，只是整体镜像过去。 */
export const PASS_RECT_MIRROR_RINGS = {
    inner: { segI: 4, segJ: 8 },    // Li 13 × Lj 21
    outer: { segI: 6, segJ: 10 },   // Li 17 × Lj 25（紧挨内套，间距 2 格）
} as const;

export interface PassRingHalfExtents {
    /** 内圈 i / j 方向半边长（格） */
    innerHalfI: number; innerHalfJ: number;
    /** 外圈 i / j 方向半边长（格） */
    outerHalfI: number; outerHalfJ: number;
}

/** 险要形制（square＝现状；rect＝矩形；rect_mirror＝矩形镜像） */
export type PassShapeMode = 'square' | 'rect' | 'rect_mirror';

/** 形制镜像：rect ↔ rect_mirror，square 不变。
 *  🔴 [2026-10-20 主人令「据点的有镜像的，请随机」] 险要镜像走每局随机的 `city.mirror`：
 *     视觉形制 = 镜像后的形制；建筑栈本身还要按镜像再反一次（外面还有一层 scaleX(-1) 外壳）。 */
export function mirrorPassShape(mode: PassShapeMode): PassShapeMode {
    return mode === 'rect' ? 'rect_mirror' : mode === 'rect_mirror' ? 'rect' : 'square';
}

/** 取险要双圈的半边长（格）；`Scene13GroundLayerGL.flattenPassTerraces` 的矩形分支用它算台地边界。
 *  兼容旧调用：传 boolean（true＝矩形 / false＝方形）仍可用。 */
export function passRingHalfExtents(shape: PassShapeMode | boolean): PassRingHalfExtents {
    const r = typeof shape === 'boolean'
        ? (shape ? PASS_RECT_RINGS : PASS_SQUARE_RINGS)
        : shape === 'rect' ? PASS_RECT_RINGS
            : shape === 'rect_mirror' ? PASS_RECT_MIRROR_RINGS
                : PASS_SQUARE_RINGS;
    return {
        innerHalfI: (2 * r.inner.segI + 5) / 2,
        innerHalfJ: (2 * r.inner.segJ + 5) / 2,
        outerHalfI: (2 * r.outer.segI + 5) / 2,
        outerHalfJ: (2 * r.outer.segJ + 5) / 2,
    };
}
