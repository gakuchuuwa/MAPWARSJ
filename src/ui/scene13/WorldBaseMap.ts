/**
 * 世界底图查找表：任意经纬度 → 这一战用哪张地面贴图。
 *
 * 数据来自 public/world/world-base.png（2160×1080 RGB，167 KB），由
 * tools/build-world-base-map.py 按真实气候数据离线烘出来：
 *   R = 攻城战底图编号（非冬季）
 *   G = 野战底图编号（非冬季）
 *   B = 冬季状态标志：0=冬天不积雪  1=雪地  2=深雪  3=雪林地
 *
 * 🔴 数据绝不能放 alpha 通道！canvas 的 getImageData 会做 **alpha 预乘**——
 *    alpha 值只有 1~24 时 RGB 会被乘以 alpha/255 直接毁掉，查出来全是 0。
 *    （踩过：atlas 里长安查出 pm1 牧场而不是 ds3，就是这么来的。）
 *    所以冬季底图由 B 通道的标志**推导**，不单独存一层。
 *
 * 判据与分配的完整说明见 docs/02-design/climate-regions.md。三条要点：
 *   1. 底图只能是纯地表材质——森林是树的组合（第二层），不做底图；
 *      但「矮树丛」系列是森林里没树的地面（林下落叶层），可以做底图。
 *   2. 农田/道路/牧场是第二层配属，不是底图。
 *   3. 雪原/冰原不是地理类型而是**季节状态**，所以冬季单独一个通道，
 *      不占地理分类的位置（否则冬天的类会把西伯利亚这类地方永久吃掉）。
 *
 * 🔴 这里的编号→贴图名必须与 tools/build-world-base-map.py 里的 SIEGE / FIELD 表一致。
 *    改一边就要改另一边，否则查出来的地面会整体错位。
 */

/** 攻城战底图。编号 = PNG 的 R/G 通道值。 */
const SIEGE_TILES: Readonly<Record<number, string>> = {
    1: 'des',   // 泥地 —— 极旱绿洲城（敦煌、和田、吐鲁番、巴格达）
    2: 'ds2',   // 泥地 2 —— 黄土城（黄土高原、河西、青藏河谷、中亚）
    3: 'ds3',   // 泥地 3 —— 温带城（中原、日本、朝鲜、欧洲）
    4: 'ds4',   // 泥地 4 —— 红土城（印度、伊朗高原、澳洲）
    5: 'gr4',   // 泥地，污泥 —— 黑土/水稻土城（江南、东北、乌克兰）
    6: 'gr5',   // 泥地，大草原 —— 草原城（蒙古、中亚）
    7: 'snd',   // 雪地，地基 —— 雪原城 + 冬季长期积雪区
};

/** 野战底图。编号 = PNG 的 B/A 通道值。21~24 只会出现在冬季通道。 */
const FIELD_TILES: Readonly<Record<number, string>> = {
    1: 'grs',                // 草地 1 —— 湿润草地（西欧、日本、江南）
    2: 'gr2',                // 草地 2 —— 温带草地（中原、朝鲜、中欧）
    3: 'gr3',                // 草地 3 —— 半干草地（关中、东欧）
    4: 'gr6',                // 草，丛林 —— 丛林草地（岭南、东南亚）
    5: 'gr7',                // 草地，干枯 —— 干草原（蒙古、中亚）
    6: 'for',                // 矮树丛 —— 温带林地（中原山林、欧洲）
    7: 'fo2',                // 矮树丛，丛林 —— 热带林地（滇缅、南洋）
    8: 'underbrush_leaves',  // 矮树丛，叶子 —— 针叶林地（东北、西伯利亚）
    9: 'pal',                // 砂质沙漠（塔克拉玛干、阿拉伯）
    10: 'qs',                // 沙漠，流沙（沙漠腹地沙丘）
    11: 'pal1',              // 裂开的沙漠 —— 干涸盐湖（罗布泊、咸海）
    12: 'ds5',               // 沙砾，沙漠 —— 戈壁（哈密、蒙古南缘）
    13: 'gravel_default',    // 沙砾，默认 —— 高山砾石（青藏、帕米尔）
    14: 'ds2',               // 泥地 2 —— 黄土荒原
    15: 'ds4',               // 泥地 4 —— 红土荒原（德干、澳洲北）
    16: 'gr4',               // 泥地，污泥 —— 黑土荒原（东北、乌克兰）
    17: 'gr5',               // 泥地，大草原 —— 萨凡纳（东非、德干）
    18: 'qs2',               // 湿地，沼泽（云梦泽、三江平原）
    19: 'sh4',               // 湿地，浅滩（河口、湖滨）
    20: 'rck',               // 岩石 —— 陡峻山地露岩
    21: 'sno',               // 雪地 —— 冬季雪原
    22: 'sn2',               // 雪（松软）—— 冬季深雪（极地、高山）
    23: 'snf',               // 矮树丛，积雪 —— 冬季雪林地
    24: 'ice',               // 冰原 —— 冻结水面（水域层用，陆地不会出现）
};

interface WorldBaseData {
    width: number;
    height: number;
    /** RGBA，长度 = width*height*4 */
    pixels: Uint8ClampedArray;
}

let store: WorldBaseData | null = null;

/**
 * 注入查找图数据。浏览器侧从 <img>/fetch 解码后调用，Node 侧用 sharp 读 raw 后调用。
 * 模块本身不做加载，避免把浏览器 API 绑进只跑数据的路径里。
 */
export function setWorldBaseData(pixels: Uint8ClampedArray, width: number, height: number): void {
    if (pixels.length !== width * height * 4) {
        throw new Error(`world-base 数据长度不符：${pixels.length} vs ${width * height * 4}`);
    }
    store = { width, height, pixels };
}

export function hasWorldBaseData(): boolean {
    return store !== null;
}

/**
 * 🔴 [2026-08-29 修复·地中海冬天结冰] 从 URL 加载 world-base.png 并注入查找表。
 *
 *    此前 `setWorldBaseData` 定义了但**全项目零调用点**——`store` 恒为 null，
 *    `queryWinterSnow` 恒返回 null，`isSnowArea` 落回「纯纬度估算」兜底，
 *    把地中海（巴勒莫/罗得岛/克里特，最冷月 8~12°C 从不结冰）判成雪区，
 *    战术背景图冬天出了 ic2 结冰水面 + ice_beach 结冰海滩。此函数在启动时调用一次补上。
 *
 *    返回 true 表示数据已就绪；加载失败返回 false，调用方回退到纬度估算（配合
 *    isSnowArea 里的 mediterranean 兜底，地中海永不出冰）。
 */
export async function loadWorldBaseData(url: string): Promise<boolean> {
    if (store) return true;
    try {
        const resp = await fetch(url);
        if (!resp.ok) return false;
        const blob = await resp.blob();
        // createImageBitmap 优先（走 GPU 解码），老环境回退 <img>
        let bmp: ImageBitmap | null = null;
        try {
            bmp = await createImageBitmap(blob);
        } catch {
            bmp = null;
        }
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return false;
        let W: number, H: number;
        if (bmp) {
            W = bmp.width; H = bmp.height;
            canvas.width = W; canvas.height = H;
            ctx.drawImage(bmp, 0, 0);
        } else {
            const img = await new Promise<HTMLImageElement>((res, rej) => {
                const i = new Image();
                i.onload = () => res(i);
                i.onerror = () => rej(new Error('image decode failed'));
                i.src = url;
            });
            W = img.naturalWidth; H = img.naturalHeight;
            canvas.width = W; canvas.height = H;
            ctx.drawImage(img, 0, 0);
        }
        // 🔴 数据在 RGB 三通道，alpha 全 255，getImageData 的 alpha 预乘不改变 RGB。
        const imgData = ctx.getImageData(0, 0, W, H);
        setWorldBaseData(imgData.data, W, H);
        bmp?.close();
        return true;
    } catch (e) {
        console.warn('[WorldBaseMap] world-base.png 加载失败，冬季积雪回退纬度估算', e);
        return false;
    }
}

export interface WorldBaseQuery {
    lat: number;
    lng: number;
    /** 攻城战 = 城郊踩踏裸土；野战 = 荒野原貌 */
    isSiege: boolean;
    /** 冬季走另一套通道（长期积雪地区换雪地） */
    isWinter: boolean;
    /** 据点建筑风格（66 种二/三级风格或 16 种一级风格）：作为底图设计的第一层基调 */
    buildingStyle?: string;
}

/** 66 种二/三级建筑风格 → 16 种一级建筑风格母体映射（无 DOM 依赖，供 Worker 与战术层同源调用） */
const STYLE_TO_BASE16: Readonly<Record<string, string>> = {
    ASIA: 'ASIA', CENTRAL: 'ASIA', WEI: 'ASIA', BASHU: 'ASIA', JIANGNAN: 'ASIA',
    NORTHEAST: 'ASIA', KOREA: 'ASIA', JAPAN: 'ASIA', HEXI: 'ASIA', XIANBEI: 'ASIA', MONGOL: 'ASIA', YURT: 'ASIA',
    WEST: 'WEST', FRANKS: 'WEST', GERMANIC: 'WEST', BRITONS: 'WEST', CELTS: 'WEST',
    BURGUNDIANS: 'WEST', GOTHS: 'WEST', VIKINGS: 'WEST', SAXONS: 'WEST', DANES: 'WEST', VARANGIANS: 'WEST',
    EAST: 'EAST', BYZANTINE: 'EAST', ARMENIANS: 'EAST', GEORGIANS: 'EAST',
    SLAV: 'SLAV', SLAVIC: 'SLAV', POLES: 'SLAV', LITHUANIANS: 'SLAV', BOHEMIANS: 'SLAV', BULGARIANS: 'SLAV', MAGYAR: 'SLAV',
    MEDI: 'MEDI', LATIN: 'MEDI', SPANISH: 'MEDI', PORTUGUESE: 'MEDI', SICILIANS: 'MEDI', ROMA: 'MEDI', ITALIANS: 'MEDI',
    GREEK: 'GREEK', GREECE: 'GREEK', ATHENIANS: 'GREEK', SPARTANS: 'GREEK', MACEDONIAN: 'GREEK',
    THRACIAN: 'THRACIAN',
    ORIE: 'ORIE', EGYPT: 'ORIE', BABYLON: 'ORIE',
    PERSIAN: 'PERSIAN', SASANIAN: 'PERSIAN', ACHAEMENIDS: 'PERSIAN',
    CEAS: 'CEAS', WESTERN: 'CEAS', CENTRAL_ASIA: 'CEAS', CUMAN: 'CEAS', TURKS: 'CEAS', HUNS: 'CEAS',
    PURU: 'PURU', TIBET: 'PURU',
    INDI: 'INDI', INDIA: 'INDI', MUGHAL: 'INDI', BENGALIS: 'INDI', GURJARAS: 'INDI',
    SEAS: 'SEAS', VIETNAMESE: 'SEAS', BURMESE: 'SEAS', KHMER: 'SEAS', MALAY: 'SEAS',
    AFRI: 'AFRI', BERBER: 'AFRI', ETHIOPIANS: 'AFRI', AFRICA: 'AFRI',
    MESO: 'MESO', AMERICA: 'MESO', MAYANS: 'MESO',
    ANDE: 'ANDE', INCA: 'ANDE', MUISCA: 'ANDE', MAPUCHE: 'ANDE', TUPI: 'ANDE',
};

/**
 * 将 world-base.png 中因 18km 网格山麓落差产生的 `rck`（编号 20，岩石配属图不当底色）
 * 与低海拔河谷误判的 `gravel_default`（编号 13）还原为真实气候底图（由同像素 R 通道 siegeCode 推导）。
 */
function resolveRawFieldTile(siegeCode: number, fieldCode: number, lat: number, lng: number): string | null {
    const inLoessOrHexi = lat >= 33.5 && lat <= 41.5 && lng >= 99.5 && lng <= 112.0;
    const inCoreTibet = lat >= 27.5 && lat <= 36.6 && lng >= 76.0 && lng <= 101.0;

    // 1. rck（编号 20）只做陡坡配属斑块，绝不当整场主底图（2026-08-23 主人定）
    if (fieldCode === 20) {
        switch (siegeCode) {
            case 1: return inLoessOrHexi ? 'ds2' : 'ds5'; // 极旱山麓（姑臧/高阙塞→黄土 ds2；石头城/巴里坤/佩特拉→戈壁沙砾 ds5）
            case 2: return 'ds2';                         // 半干旱黄土山麓（赤乌堡/伏俟城/大散关/汶山城/索格狄亚那岩→黄土荒原 ds2）
            case 3: return 'gr3';                         // 温带山林关隘（兴势山/库尔泰亚→半干草地 gr3）
            case 4: return (lat >= 20 && lat <= 30 && lng >= 95 && lng <= 106) ? 'gr2' : 'gr6'; // 亚热带山地（永昌/马丘比丘）
            case 5: return 'gr4';                         // 黑土/湿润河谷
            case 6: return 'gr7';                         // 草原山麓（碎叶/赤谷城/居鲁士城/尼沙布尔/大马士革→干草原 gr7）
            case 7: return 'sno';                         // 终年积雪高山
            default: return 'ds2';
        }
    }

    // 2. gravel_default（编号 13，高山砾石）若落在河西/陇右/黄土河谷（非青藏高原核心区），还原为黄土河谷 ds2
    if (fieldCode === 13 && siegeCode === 2 && inLoessOrHexi && !inCoreTibet) {
        return 'ds2';
    }

    return FIELD_TILES[fieldCode] ?? null;
}

/**
 * 这一带的草地里露不露污泥（黑土、水稻土）：气候图是污泥的地方，加上孟加拉。
 * 江南、湖广、江淮、东北、孟加拉、斯拉夫的主底图都是草地，污泥只当杂地掺进去（2026-12-25 主人「请改」）。
 */
export function isMudGroundAt(lat: number, lng: number, buildingStyle?: string): boolean {
    return buildingStyle?.toUpperCase() === 'BENGALIS' || queryBaseTile({ lat, lng, isSiege: false, isWinter: false }) === 'gr4';
}

/**
 * 按据点文化微调底图。
 *
 * 🔴 [2026-12-25 主人「请改」] **野战地面以当地气候为准**，这里只纠正气候图明显不对的地方
 *    （日本、华北、巴蜀不是干草原；中亚、西域的沙地收成戈壁或绿洲土等），别的一律原样返回。
 *    不许再写「某文化一律用某一张」：印加、穆伊斯卡、东南亚、海外据点都因此铺错过地。
 *    攻城那张是城下踩出来的裸土，仍按文化定。
 */
export function refineBaseTileWithBuildingStyle(
    rawTile: string,
    buildingStyle: string | undefined,
    lat: number,
    lng: number,
    isSiege: boolean,
    isWinter: boolean,
): string {
    // 冬季已进入积雪贴图（sno/sn2/snf/snd）时，保持积雪状态（攻城踩实雪地基 snd，野战保留原雪地）
    if (isWinter && (rawTile === 'sno' || rawTile === 'sn2' || rawTile === 'snf' || rawTile === 'snd')) {
        return isSiege ? 'snd' : rawTile;
    }
    if (!buildingStyle) return rawTile;

    const sub = buildingStyle.toUpperCase();
    const base16 = STYLE_TO_BASE16[sub] ?? sub;
    // 湖广（荆襄、鄂东、湘西）照当地气候；水稻土上长满草，主底图用湿润草地 grs
    if (sub === 'HUGUANG') return !isSiege && rawTile === 'gr4' ? 'grs' : rawTile;
    const isAridRaw = rawTile === 'pal' || rawTile === 'des' || rawTile === 'ds5' || rawTile === 'qs' || rawTile === 'pal1';
    /** 沙漠原样保留；流沙不当整场主底图，换砂质沙漠 */
    const desertTile = rawTile === 'qs' ? 'pal' : rawTile;
    /** 热带雨林与丛林草地：欧洲、阿拉伯人在美洲、非洲、印度洋的据点落在这里，照当地铺 */
    const isTropicalRaw = rawTile === 'gr6' || rawTile === 'fo2';
    if (isTropicalRaw && /^(WEST|EAST|SLAV|MEDI|GREEK|ORIE)$/.test(base16)) return isSiege ? 'ds4' : rawTile;

    switch (base16) {
        case 'ASIA': {
            if (sub === 'HEXI') {
                // 河西走廊 / 西夏塞上（lng < 106.5）：西段极旱绿洲（敦煌/玉门关/阳关/赤金堡）用戈壁沙砾 ds5/des，中东段（姑臧/赤乌堡/张掖/皋兰/枹罕/伏俟城）用西北黄土荒原 ds2（与东亚温带 gr2/ds3 严格区分）
                if (lng < 106.5) {
                    if (isSiege) return (lng < 99.5 || isAridRaw) ? 'des' : 'ds2';
                    return (lng < 99.5 || isAridRaw) ? 'ds5' : 'ds2';
                }
                // 辽西 / 燕北契丹（临潢/大定）：塞外干草原 gr7 / 草原泥地 gr5
                return isSiege ? 'gr5' : (isAridRaw ? 'ds5' : 'gr7');
            }
            if (sub === 'XIANBEI') {
                // 漠南鲜卑 / 阴山河套：塞外干草原 gr7（毛乌素/高阙塞干旱缘用戈壁沙砾 ds5），攻城用草原地 gr5（与东亚 gr2/ds3 严格区分）
                if (isSiege) return isAridRaw ? 'ds2' : 'gr5';
                return isAridRaw ? 'ds5' : 'gr7';
            }
            if (sub === 'MONGOL' || sub === 'YURT') {
                // 漠北蒙古：蒙古干枯大草原 gr7 与大戈壁 ds5，攻城用草原牧场 gr5（绝不用东亚农耕 gr2/ds3）
                if (isSiege) return isAridRaw ? 'ds5' : 'gr5';
                return isAridRaw ? 'ds5' : 'gr7';
            }
            if (sub === 'NORTHEAST') {
                // 白山黑水：温带草地、林地、针叶林地、干草原照当地气候；黑土上长满草，主底图用 gr2，gr4 只当杂地
                if (isSiege) return 'gr4';
                return (rawTile === 'gr4' || isAridRaw) ? 'gr2' : rawTile;
            }
            if (sub === 'JAPAN' || sub === 'KOREA') {
                // 日本 / 朝鲜：温带湿润绿草 gr2 / grs；琉球是亚热带，照当地
                if (isSiege) return 'ds3';
                return (rawTile === 'grs' || rawTile === 'gr2' || rawTile === 'for' || rawTile === 'underbrush_leaves' || isTropicalRaw) ? rawTile : 'gr2';
            }
            if (sub === 'JIANGNAN') {
                // 江南水乡（lat >= 27.5）湿润草地 grs，水田的黑泥 gr4 只当杂地；岭南闽浙台（lat < 27.5）亚热带丛林草 gr6/gr2
                if (lat >= 27.5) {
                    if (isSiege) return 'gr4';
                    return (rawTile === 'gr2' || rawTile === 'for' || rawTile === 'qs2' || rawTile === 'sh4') ? rawTile : 'grs';
                }
                if (isSiege) return 'ds4';
                return (rawTile === 'gr6' || rawTile === 'fo2' || rawTile === 'grs') ? rawTile : 'gr6';
            }
            if (sub === 'BASHU') {
                // 秦岭/陇南关隘（lat >= 32.5）用温带草地 gr2/gr3、黄土 ds2；巴蜀盆地与云贵用绿草 gr2、红壤 ds4
                if (lat >= 32.5) {
                    if (isSiege) return 'ds2';
                    return (rawTile === 'ds2' || rawTile === 'gr3' || rawTile === 'gr2' || rawTile === 'for') ? rawTile : 'gr3';
                }
                if (isSiege) return 'ds4';
                return (rawTile === 'gr2' || rawTile === 'grs' || rawTile === 'gr6' || rawTile === 'fo2' || rawTile === 'ds4') ? rawTile : 'gr2';
            }
            // CENTRAL / WEI（中原、关中、陇右、华北）：黄土高原段用 ds2，中原华北与关中平原用温带草地 gr2/gr3 + 攻城 ds3
            const inLoessPlateau = lng < 111.5 && lat >= 34.2 && lat <= 42 && (rawTile === 'ds2' || rawTile === 'gr7' || isAridRaw || lng < 107.2);
            if (inLoessPlateau) return 'ds2';
            if (isAridRaw) return isSiege ? 'ds2' : desertTile;   // 漠北的博尔巴任
            if (isSiege) return 'ds3';
            // 淮河以南是水田，用湿润草地 grs；淮北、南阳盆地北缘用温带绿草 gr2。气候图上的污泥 gr4 只当杂地
            if (rawTile === 'gr4') return lat < 33 ? 'grs' : 'gr2';
            return (rawTile === 'gr2' || rawTile === 'gr3' || rawTile === 'grs') ? rawTile : 'gr2';
        }

        case 'CEAS': {
            if (sub === 'WESTERN') {
                // 西域：塔里木、吐鲁番盆地沙海里的绿洲用 des，罗布泊盐壳用 pal1；七河、热海、大宛是干草原 gr7，帕米尔是高山砾石；其余戈壁 ds5。攻城用极旱沙土 des
                if (rawTile === 'pal1') return isSiege ? 'des' : 'pal1';
                if (isSiege) return 'des';
                if (rawTile === 'pal' || rawTile === 'des' || rawTile === 'qs') return 'des';
                return (rawTile === 'gr7' || rawTile === 'gravel_default') ? rawTile : 'ds5';
            }
            if (sub === 'CUMAN' || sub === 'TURKS' || sub === 'HUNS') {
                // 钦察-哈萨克大草原：干草原 gr7；西缘（多瑙河、安纳托利亚）半干草地 gr3
                if (isSiege) return 'gr5';
                return isAridRaw ? 'ds5' : rawTile === 'gr3' ? 'gr3' : 'gr7';
            }
            // CENTRAL_ASIA（河中/呼罗珊/七河/阿富汗）：沙漠用 des/ds5，绿洲与河谷草原用 ds2/gr7/gr3；喀山在林带，照当地
            if (isAridRaw) return isSiege ? 'des' : 'ds5';
            if (isSiege) return 'ds2';
            return (rawTile === 'ds2' || rawTile === 'gr7' || rawTile === 'gr3' || rawTile === 'underbrush_leaves') ? rawTile : 'gr7';
        }

        case 'PURU': {
            if (sub === 'TIBET') {
                // 吐蕃：高原面用高山砾石 gravel_default；柴达木是戈壁 ds5 与盐壳 pal1；
                // 青海湖南的草原、藏东南与喜马拉雅南坡的低谷（墨脱、廷布、加德满都、迭部）照当地。攻城一律砾石
                if (rawTile === 'pal1') return 'pal1';
                if (isSiege) return 'gravel_default';
                if (isAridRaw) return 'ds5';
                return (rawTile === 'gr7' || rawTile === 'gr3' || rawTile === 'grs' || rawTile === 'ds4' || rawTile === 'underbrush_leaves') ? rawTile : 'gravel_default';
            }
            // PURU：旁遮普、健驮逻是干草原 gr7 / 黄土 ds2，信德、马克兰是沙漠，照当地
            if (isSiege) return 'ds2';
            return desertTile;
        }

        case 'ORIE': {
            // 中东（阿拉伯/两河/埃及/黎凡特）：
            // - 沙漠底图用 pal/des/pal1/ds5；
            // - 西奈—内盖夫—加沙滨海沙原门户（lat <= 31.65, lng 31.5~35.1，含加沙/拉菲亚/阿里什）：史载深沙沙丘海岸平原，
            //   避免被 18km 粗网格的 gr7 拖成偏绿温带草坪，野战用砂质沙原 pal、攻城用沙土 des；
            // - 黎凡特内陆及美索不达米亚半干旱干原（耶路撒冷/大马士革/亚述/哈特拉等，排除黎巴嫩—叙利亚北岸地中海绿岸）收敛为 DE 中东干沙土 ds2，
            //   同样避免 gr7→gr3 偏绿草坪。
            const isSinaiGazaSand = lat >= 29.0 && lat <= 31.65 && lng >= 31.5 && lng <= 35.1;
            if (isSinaiGazaSand) {
                return isSiege ? 'des' : 'pal';
            }
            if (isSiege) return isAridRaw ? 'des' : 'ds2';
            if (isAridRaw) return rawTile === 'pal1' ? 'pal1' : (rawTile === 'ds5' ? 'ds5' : 'pal');
            const isLevantWetCoast = lat >= 32.8 && lat <= 36.5 && lng >= 34.8 && lng <= 36.5;
            if (rawTile === 'gr7' && lng >= 34.0 && lng <= 48.0 && lat <= 37.0 && !isLevantWetCoast) {
                return 'ds2';
            }
            // gr5：索马里海岸与也门高地
            return (rawTile === 'ds2' || rawTile === 'gr7' || rawTile === 'gr3' || rawTile === 'gr5') ? rawTile : 'ds2';
        }

        case 'PERSIAN': {
            // 波斯（伊朗高原/帕提亚/两河东麓）：卡维尔/卢特盐漠保留 pal1，极旱荒漠用戈壁沙砾 ds5，
            // 伊朗高原及半干旱山地草原收敛为干褐高原土 gr5（副地表 des/ds2），避免落入 gr7→gr3 的偏绿温带草坪；
            // 小亚细亚西岸地中海缘（lng < 38，如达斯基利翁）保留 gr7，大高加索湿润林带（lat >= 40）保留原温带草。
            if (rawTile === 'pal1') return isSiege ? 'des' : 'pal1';
            if (isSiege) return isAridRaw ? 'des' : 'ds2';
            if (isAridRaw) return 'ds5';
            if (lng < 38) return rawTile === 'ds2' ? 'ds2' : 'gr7';
            if (lat >= 40 && (rawTile === 'gr3' || rawTile === 'gr2' || rawTile === 'for')) return rawTile;
            return 'gr5';
        }

        case 'INDI': {
            if (sub === 'BENGALIS') {
                // 孟加拉、阿萨姆：丛林草 gr6，水田的污泥 gr4 只当杂地；河口沼泽照当地
                if (isSiege) return 'gr4';
                return (rawTile === 'ds4' || rawTile === 'gr4') ? 'gr6' : rawTile;
            }
            if (sub === 'GURJARAS') {
                return isSiege ? 'ds2' : (isAridRaw ? 'ds5' : rawTile);
            }
            if (isSiege) return 'ds4';
            // 恒河中游是冲积平原，不是红土：气候图把华氏城、瓦拉纳西一带也算成了红土
            if (rawTile === 'ds4' && lat >= 24.6 && lng >= 79 && lng <= 89) return 'gr2';
            // 德干高原内陆才是红土；马拉巴尔、孔坎、羯陵伽海岸是热带林地，照当地
            if (rawTile === 'fo2' && lat >= 11 && lat <= 20 && lng >= 75.5 && lng <= 80) return 'ds4';
            return rawTile === 'for' ? 'gr2' : desertTile;
        }

        case 'SEAS': {
            // 东南亚：雨林 fo2 与丛林草地 gr6 照当地；缅甸中部干燥带（蒲甘、因瓦）是稀树草原 gr5；
            // 滇缅、越北的红壤山地长满草木，用 gr6。攻城一律用热带红壤 ds4
            if (isSiege) return 'ds4';
            return rawTile === 'ds4' || rawTile === 'gr4' ? 'gr6' : rawTile;
        }

        case 'WEST': {
            // 西欧与北欧：温带绿草 gr2 / grs / gr3、林地 for；普罗旺斯、黎凡特、开普敦是地中海干草 gr7，魁北克、拉多加是针叶林地
            if (isSiege) return 'ds3';
            return (isAridRaw || rawTile === 'ds2' || rawTile === 'gr4') ? 'gr2' : rawTile;
        }

        case 'EAST': {
            // 东南欧（拜占庭/亚美尼亚/格鲁吉亚）：温带半干草地 gr3 / gr2
            if (isSiege) return 'ds3';
            return (rawTile === 'gr3' || rawTile === 'gr2' || rawTile === 'grs' || rawTile === 'gr7' || rawTile === 'for') ? rawTile : 'gr3';
        }

        case 'SLAV': {
            // 东北欧（斯拉夫/波兰/立陶宛/波西米亚/保加利亚/马扎尔）：半干草林 gr3；干草原 gr7 只在多瑙河下游与乌拉尔以东。
            // 黑土上长满草，gr4 只当杂地：北纬 50 度以北、顿河以西是林地草原相间，用绿草 gr2；以南以东用半干草地 gr3
            if (isSiege) return rawTile === 'gr4' ? 'gr4' : 'ds3';
            if (rawTile === 'gr7' && (lat < 45 || lng >= 45)) return 'gr7';
            if (rawTile === 'gr4') return lat >= 50 && lng < 42 ? 'gr2' : 'gr3';
            return (rawTile === 'gr3' || rawTile === 'gr2' || rawTile === 'grs' || rawTile === 'for' || rawTile === 'underbrush_leaves') ? rawTile : 'gr3';
        }

        case 'MEDI':
        case 'GREEK': {
            // 地中海 & 希腊：本土多是夏旱草地 gr7 / gr3 / ds2；埃及、秘鲁、非洲、巴西的海外据点照当地。
            // 高卢、波河平原、多瑙河的林地早已开垦成田，用温带绿草 gr2；污泥（拉普拉塔、顿河口）用半干草地 gr3
            if (isSiege) return 'ds2';
            if (rawTile === 'for') return Math.abs(lat) >= 42 ? 'gr2' : 'gr7';
            return rawTile === 'gr4' ? 'gr3' : desertTile;
        }

        case 'THRACIAN': {
            // 色雷斯：巴尔干半干草地 gr3
            if (isSiege) return 'ds3';
            return (rawTile === 'gr3' || rawTile === 'gr2' || rawTile === 'gr7') ? rawTile : 'gr3';
        }

        case 'AFRI': {
            if (sub === 'BERBER') {
                // 北非马格里布与撒哈拉绿洲：撒哈拉腹地用 pal/des，马格里布海岸高原用 ds2/gr7
                if (lat < 26.0 || isAridRaw) return isSiege ? 'des' : 'pal';
                return isSiege ? 'ds2' : ((rawTile === 'ds2' || rawTile === 'gr7' || rawTile === 'gr3') ? rawTile : 'ds2');
            }
            // 撒哈拉以南非洲（埃塞俄比亚/西非/东非）：萨凡纳稀树草原 gr5 或丛林草 gr6；廷巴克图、麦罗埃在沙漠里
            if (isSiege) return rawTile === 'gr6' ? 'ds4' : 'gr5';
            if (isAridRaw) return desertTile;
            return (rawTile === 'gr5' || rawTile === 'gr6' || rawTile === 'fo2' || rawTile === 'gr7') ? rawTile : 'gr5';
        }

        case 'MESO': {
            // 中美：玛雅低地是雨林 fo2 / 丛林草 gr6；墨西哥高原与北美照当地
            if (sub === 'MAYANS' || lat < 18.5) {
                return isSiege ? 'ds4' : rawTile === 'fo2' ? 'fo2' : 'gr6';
            }
            if (isSiege) return 'ds3';
            return rawTile === 'for' ? 'gr2' : desertTile;
        }

        case 'ANDE': {
            if (sub === 'TUPI') {
                return isSiege ? 'ds4' : rawTile === 'fo2' ? 'fo2' : 'gr6';   // 大西洋沿岸雨林
            }
            if (isSiege) return 'ds2';
            // 巴塔哥尼亚是砾石荒漠，不是沙漠
            if (sub === 'MAPUCHE') return isAridRaw ? 'ds5' : rawTile;
            if (sub === 'INCA') {
                // 高原面（库斯科、的的喀喀湖）是黄草 gr7，不是砾石；高山谷地（昆卡、安达瓦伊拉斯）是草地，只有东坡马丘比丘一带才是云雾林
                if (rawTile === 'gravel_default') return 'gr7';
                if (rawTile === 'gr6' && lng < -73) return 'gr2';
            }
            // 波哥大高原湿草地、加勒比岸丛林、秘鲁海岸沙漠、阿塔卡马盐漠都照当地
            return desertTile;
        }

        default:
            return rawTile;
    }
}

/**
 * 查一个经纬度该用哪张底图。数据未注入或落在海面上时返回 null，
 * 调用方负责回退（不要在这里编一个默认值——那会掩盖数据缺失）。
 */
export function queryBaseTile(q: WorldBaseQuery): string | null {
    if (!store) return null;
    const { width: W, height: H, pixels } = store;

    const fx = ((q.lng + 180) / 360) * W;
    const fy = ((90 - q.lat) / 180) * H;
    const x0 = ((Math.floor(fx) % W) + W) % W;
    const y0 = Math.max(0, Math.min(H - 1, Math.floor(fy)));

    // 城常建在河口/海岸，正中那一格可能落在海面（无数据）。
    // 向外找最近的有效格，最多 4 圈（≈70km），再远就不是采样误差了。
    for (let r = 0; r <= 4; r++) {
        for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
                if (r > 0 && Math.max(Math.abs(dy), Math.abs(dx)) !== r) continue;
                const y = y0 + dy;
                if (y < 0 || y >= H) continue;
                const x = ((x0 + dx) % W + W) % W;
                const i = (y * W + x) * 4;
                const siegeCode = pixels[i];
                const fieldCode = pixels[i + 1];
                const winterFlag = resolveEffectiveWinterFlag(siegeCode, fieldCode, pixels[i + 2], q.lat, q.lng);
                if (siegeCode === 0 && fieldCode === 0) continue;   // 海面，继续往外找

                // 🔴 标志 4 = 零星残雪（最冷月 -3~+2°C，会下雪但存不住）：
                //    **底图不换**，仍用非冬季那张；雪由引擎在上面铺少量斑块表现。
                //    见 climate-regions.md §5.6.17。
                if (q.isWinter && winterFlag > 0 && winterFlag !== 4) {
                    // 3=雪林地（林区）  2=深雪（极寒/终年冰冻）  1=雪地
                    const code = winterFlag === 3 ? 23 : winterFlag === 2 ? 22 : 21;
                    const snowTile = FIELD_TILES[code] ?? null;
                    return snowTile && q.buildingStyle
                        ? refineBaseTileWithBuildingStyle(snowTile, q.buildingStyle, q.lat, q.lng, q.isSiege, true)
                        : snowTile;
                }
                const rawTile = resolveRawFieldTile(siegeCode, fieldCode, q.lat, q.lng);
                if (!rawTile) return null;
                return q.buildingStyle
                    ? refineBaseTileWithBuildingStyle(rawTile, q.buildingStyle, q.lat, q.lng, q.isSiege, false)
                    : rawTile;
            }
        }
    }
    return null;
}

/**
 * 修正内陆温带极旱雨影盆地（塔里木盆地、吐鲁番—哈密盆地、罗布泊、河西走廊西段及巴丹吉林—腾格里—乌兰布和沙漠）的冬季积雪标志：
 * - 真实地理与气候史：天山以南、昆仑—祁连以北的极旱荒漠盆地（BWk）年降水量仅 7~50mm，冬季（12~2月）总降水量仅 1~5mm；
 *   虽冬季气温低于 0°C，但因极端干燥无法形成连续稳定积雪原（sno），地表仍为大漠流沙/戈壁砾石/盐壳，仅偶有零星残雪（flag=4）。
 * - 天山北麓与准噶尔南缘（lat >= 43.25°N，如迪化城、务涂城/北庭、巴里坤）、天山分水岭山口（达坂城）以及帕米尔高原（lng < 75.5°E，
 *   如石头城、公主堡、休循）、昆仑/祁连高寒山带（fieldCode === 13，如阿什库尔、大斗拔谷、浩门）与天山河谷草原（碎叶、赤谷、鹰娑川）
 *   受西风带高空湿气流及高山地形抬升影响，冬季保留真实积雪（flag=1/2/3）。
 */
function resolveEffectiveWinterFlag(
    siegeCode: number,
    fieldCode: number,
    rawWinterFlag: number,
    lat: number,
    lng: number,
): number {
    if (rawWinterFlag === 5) return 0;   // 偶尔下雪、不积雪，只有天气要用（queryRareWinterSnow）
    if (rawWinterFlag !== 1 && rawWinterFlag !== 2 && rawWinterFlag !== 3) return rawWinterFlag;
    // 天山以北（>=43.25°N）及帕米尔高原主体（<75.5°E）保留冬雪
    if (lat >= 43.25 || lat < 36.5 || lng < 75.5 || lng > 106.8) return rawWinterFlag;
    // 高山砾石寒漠带（编号 13，海拔 >3200m：昆仑山口、帕米尔、祁连山高寒带、青藏高原）保留冬雪
    if (fieldCode === 13 || siegeCode === 7) return rawWinterFlag;

    // 1. 塔里木盆地与罗布泊（lat 36.5~43.25°N, lng 75.5~89.2°E）及吐鲁番—哈密—河西西段（lat 38.6~43.25°N, lng 88.5~101.5°E，不含柴达木盆地）：
    //    凡属砂质沙漠(9)、流沙(10)、干涸盐湖(11)、干旱戈壁(12)或塔里木盆地极旱绿洲山麓(siegeCode=1 & fieldCode=20)，冬季为大漠零星残雪(4)
    const inTarimBasin = lat >= 36.5 && lng >= 75.5 && lng < 89.2;
    const inTurpanHamiHexiWest = lat >= 38.6 && lng >= 88.5 && lng <= 101.5;
    if (inTarimBasin || inTurpanHamiHexiWest) {
        if (fieldCode === 9 || fieldCode === 10 || fieldCode === 11 || fieldCode === 12) return 4;
        if (siegeCode === 1 && fieldCode === 20 && lat >= 38.5) return 4; // 库车(它乾城)、若羌(卡克里克)等盆地内缘极旱绿洲
    }

    // 2. 河西东段—阿拉善—乌兰布和沙漠腹地纯沙海/流沙/盐漠（fieldCode ∈ {9, 10, 11} 且 siegeCode === 1，如鸡鹿塞）：冬季同样不覆连片白雪
    if (lat >= 38.5 && lng > 101.5 && lng <= 106.8 && siegeCode === 1 && (fieldCode === 9 || fieldCode === 10 || fieldCode === 11)) {
        return 4;
    }

    return rawWinterFlag;
}

/**
 * 这个坐标冬天积不积雪。0=不积雪 1=雪地 2=深雪 3=雪林地 **4=零星残雪**；查不到返回 null。
 *
 * 🔴 [2026-08-24] 判积雪只认这一份数据，别再自己按纬度估。
 *    旧的 `isSnowArea` 对「温带中高纬」一律返回 true，于是**罗得岛、克里特岛、
 *    底比斯这些爱琴海城冬天结了冰**——地中海从不结冰，是硬伤。
 *    这里的标志来自 WorldClim 实测气温，和底图同源，一处真相。
 */
export function queryWinterSnow(lat: number, lng: number): number | null {
    const hit = winterCellAt(lat, lng);
    return hit && resolveEffectiveWinterFlag(hit[0], hit[1], hit[2], lat, lng);
}

/** 冬天偶尔飘雪、平时下雨的地方（最冷月最低温 0.5~3°C：马德里、巴黎、君士坦丁堡、长沙） */
export function queryRareWinterSnow(lat: number, lng: number): boolean {
    return winterCellAt(lat, lng)?.[2] === 5;
}

/** 冬天河湖封不封冻，与战略水面 riverIce.ts 同一口径：看气温原值。塔里木、敦煌冬天不积雪，河照样封。查不到返回 null */
export function queryWinterFreeze(lat: number, lng: number): boolean | null {
    const hit = winterCellAt(lat, lng);
    return hit && hit[2] >= 1 && hit[2] <= 3;
}

function winterCellAt(lat: number, lng: number): readonly [number, number, number] | null {
    if (!store) return null;
    const { width: W, height: H, pixels } = store;
    const fx = ((lng + 180) / 360) * W;
    const fy = ((90 - lat) / 180) * H;
    const x0 = ((Math.floor(fx) % W) + W) % W;
    const y0 = Math.max(0, Math.min(H - 1, Math.floor(fy)));
    // 与 queryBaseTile 同一套「向外找最近有效格」，否则海岸城会查空
    for (let r = 0; r <= 4; r++) {
        for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
                if (r > 0 && Math.max(Math.abs(dy), Math.abs(dx)) !== r) continue;
                const y = y0 + dy;
                if (y < 0 || y >= H) continue;
                const x = ((x0 + dx) % W + W) % W;
                const i = (y * W + x) * 4;
                if (pixels[i] === 0 && pixels[i + 1] === 0) continue;   // 海面
                return [pixels[i], pixels[i + 1], pixels[i + 2]];
            }
        }
    }
    return null;
}

/** 调试用：把编号表暴露出去，便于工具打印「这一格是什么」 */
export function baseTileTables(): { siege: Readonly<Record<number, string>>; field: Readonly<Record<number, string>> } {
    return { siege: SIEGE_TILES, field: FIELD_TILES };
}

