/**
 * 生成 src/map/ancientLakes.generated.ts：欧亚大陆（含埃及）古今不同的湖泊与海岸。
 * 用法：npx tsx tools/build-ancient-lakes.mts
 * 要加：在 LAKES 里填各年代的轮廓或水位，并写出处；改完跑 tools/check-ancient-lakes.mts，不许淹到据点、战场和道路。
 */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const sharp = createRequire(import.meta.url)('sharp');

/**
 * 莫伊利斯湖（今加龙湖，水面约 -45 米）：
 * - 托勒密以前与尼罗河相通，水位随河（中王国约 +18～19 米）；希罗多德卷二 149 记为周回三千六百斯塔迪昂的大湖。
 *   卡顿-汤普森主张希罗多德时水位只有约 -5 米，此说与「托勒密初年才人工降水」的沉积证据不合，不取。
 * - 托勒密初年（前 3 世纪前期）截水垦田；2 世纪水位最高约 -7 米（Flower 等，加龙湖七千年水位重建）。
 * - 4 世纪起渠道失修，湖继续缩小；中世纪水位没有查到可靠数字，400 年以后用今天的岸线。
 *
 * 咸海（底图是 1960 年的满湖，约 53 米）：两千年里大幅退缩过两次，低到约 29 米，依据 Krivonogov 等《The fluctuating Aral Sea》2014 第 10 节：
 * - 前 150～499 年低水位；六世纪起回涨，十世纪前后约 52 米。
 * - 1221 年蒙古军毁玉龙杰赤水坝，阿姆河改流萨雷卡梅什；1417 年哈菲兹·阿布鲁记「此湖今已不存」；1573 年河归咸海，湖复满。
 *   碳十四显示退缩可能早到 1000～1100 年已开始，起点有争议，取史书有载的 1221 年。
 * - 高程数据测不到 29 米以下的湖底，低水位按 30.5 米取岸线（约等于 2000 年前后的湖面）。
 * 萨雷卡梅什湖（今湖是 1971 年后灌的，底图没有）：四五世纪、1221～1572 年受阿姆河水成大湖；
 *   溢出口 54 米；中世纪水位未有定论，取 50 米（维基所引 50～62 米的下限）。
 */
type Ring = [number, number][];
/** 从高程淹出：从 seed 往外淹到 level 米，不出 box；高程就是当年地形的盆地才用 */
interface Flood { seed: [number, number]; level: number; box: [number, number, number, number]; z: number; tol: number }
interface Stage {
    from: number; to: number;
    /** 不限年代的模式（乱斗、编辑器）用这一段；都没标就用现代底图 */
    timeless?: true;
    /** 先把圈里的现代水面抹成陆地 */
    drop?: Ring;
    /** 再画上当年的水面：手画轮廓（平原、海岸，今天的地面是后来淤的，高程不能用）或按水位淹 */
    fill?: (Ring | Flood)[];
    /** 是海不是湖：颜色与现代浅海接上 */
    sea?: true;
}
const box = (w: number, s: number, e: number, n: number): Ring => [[w, n], [e, n], [e, s], [w, s]];
const moeris = { seed: [30.62, 29.47] as [number, number], box: [30.0, 29.0, 31.25, 29.85] as Flood['box'], z: 10, tol: 0.0025 };
const aral = { seed: [59.5, 45.0] as [number, number], box: [57.6, 43.0, 62.6, 47.3] as Flood['box'], z: 8, tol: 0.01, level: 30.5 };
const saryk = { seed: [57.4, 41.9] as [number, number], box: [56.0, 40.8, 58.9, 43.0] as Flood['box'], z: 9, tol: 0.005, level: 50 };
const START = -9999, ALWAYS = 9998;

/** 手画轮廓都是按古籍、历史地图复原文字转写的大致范围，误差十公里上下，只求 ZOOM 9 上看着对 */
const LAKES: { name: string; stages: Stage[] }[] = [
    { name: '莫伊利斯湖', stages: [{ from: START, to: -281, fill: [{ ...moeris, level: 18 }] }, { from: -280, to: 399, timeless: true, fill: [{ ...moeris, level: -7 }] }] },
    { name: '咸海', stages: [[-150, 499], [1221, 1572]].map(([from, to]) => ({ from, to, drop: box(58.0, 43.1, 62.2, 47.0), fill: [aral] })) },
    { name: '萨雷卡梅什湖', stages: [[300, 499], [1221, 1572]].map(([from, to]) => ({ from, to, fill: [saryk] })) },

    // ── 中国 ──
    // 大野泽：《元和郡县志》巨野泽「南北三百里，东西百余里」；944 年河决滑州，水环梁山，成梁山泊；《金史·食货志》大定二十一年（1181）「黄河已移故道，梁山泺水退地甚广」；明初淤平
    { name: '大野泽', stages: [
        { from: START, to: 943, timeless: true, fill: [[[116.13, 35.80], [116.26, 35.78], [116.33, 35.66], [116.35, 35.52], [116.28, 35.44], [116.17, 35.45], [116.06, 35.50], [116.02, 35.62], [116.05, 35.73]]] },
        { from: 944, to: 1180, fill: [[[116.08, 35.90], [116.20, 35.88], [116.32, 35.77], [116.42, 35.64], [116.40, 35.48], [116.28, 35.42], [116.16, 35.45], [116.05, 35.51], [116.00, 35.62], [116.00, 35.78]]] },
        { from: 1181, to: 1400, fill: [[[116.10, 35.86], [116.22, 35.84], [116.28, 35.72], [116.24, 35.62], [116.12, 35.62], [116.04, 35.72]]] },
    ] },
    // 居延泽：《汉书·地理志》「居延泽在东北，古文以为流沙」；古湖在今东居延海东南的洼地，汉代约七百平方公里；明初黑城废弃前后干涸。今东居延海是后来改道形成的
    { name: '居延泽', stages: [{ from: START, to: 1372, timeless: true, fill: [[[101.50, 42.06], [101.62, 42.07], [101.74, 41.99], [101.86, 41.93], [101.91, 41.84], [101.84, 41.76], [101.72, 41.73], [101.58, 41.72], [101.49, 41.80], [101.52, 41.90], [101.46, 41.98]]] }] },
    // 云梦泽：谭其骧《云梦与云梦泽》：先秦在江陵以东、江汉之间；秦汉退到华容县南；南朝分割缩小，唐宋淤成平陆，只剩零星湖沼
    { name: '云梦泽', stages: [
        { from: START, to: -221, fill: [[[112.62, 30.42], [112.90, 30.50], [113.20, 30.44], [113.50, 30.42], [113.78, 30.36], [113.86, 30.22], [113.62, 30.08], [113.45, 29.95], [113.15, 29.98], [112.90, 30.02], [112.66, 30.10], [112.52, 30.26]]] },
        { from: -220, to: 420, timeless: true, fill: [[[112.80, 30.28], [113.05, 30.34], [113.35, 30.36], [113.62, 30.30], [113.72, 30.16], [113.52, 30.04], [113.28, 29.98], [113.02, 30.02], [112.84, 30.12]]] },
        { from: 421, to: 960, fill: [[[113.30, 30.24], [113.52, 30.28], [113.68, 30.20], [113.60, 30.08], [113.40, 30.04], [113.26, 30.12]], [[112.92, 30.20], [113.06, 30.22], [113.10, 30.13], [112.98, 30.08], [112.88, 30.13]]] },
    ] },
    // 鄱阳湖：谭其骧、张修桂《鄱阳湖演变的历史过程》：汉代松门山以南是鄡阳县平原，赣水穿行其间；南朝初湖水南侵，县废
    { name: '鄱阳湖南部', stages: [{ from: START, to: 420, timeless: true, drop: [[115.95, 29.22], [116.22, 29.20], [116.45, 29.32], [116.80, 29.32], [116.80, 28.45], [115.95, 28.45]] }] },
    // 高邮湖：隋唐以前是樊良湖等互不相连的小湖（津湖一带有三阿城和道路，不画）；明代筑高家堰、淮水南下以后才连成今天的大湖
    { name: '高邮诸湖', stages: [{ from: START, to: 1577, timeless: true,
        drop: [[119.0, 33.05], [119.25, 33.03], [119.26, 33.2], [119.42, 33.2], [119.47, 32.9], [119.46, 32.68], [119.55, 32.5], [119.6, 32.36], [119.45, 32.36], [119.3, 32.6], [119.1, 32.68], [119.0, 32.85]],
        fill: [[[119.27, 32.90], [119.35, 32.93], [119.41, 32.87], [119.39, 32.79], [119.31, 32.78]]] }] },
    // 射阳湖：汉代射陂，里下河最大的湖；黄河夺淮后淤积，明崇祯、清乾隆年间几成平陆
    { name: '射阳湖', stages: [{ from: START, to: 1640, timeless: true, fill: [[[119.43, 33.44], [119.56, 33.49], [119.70, 33.41], [119.75, 33.30], [119.66, 33.19], [119.52, 33.16], [119.45, 33.27]]] }] },
    // 洪泽湖：1194 年黄河夺淮后逐渐积水，1579 年潘季驯大筑高家堰成大湖；之前只有破釜塘、白水塘等小塘，淮河从中穿过
    { name: '洪泽湖', stages: [
        { from: START, to: 1193, timeless: true, drop: box(118.05, 32.98, 119.02, 33.72), fill: [[[118.58, 33.30], [118.66, 33.32], [118.71, 33.25], [118.66, 33.19], [118.58, 33.22]]] },
        { from: 1194, to: 1578, drop: box(118.05, 32.98, 119.02, 33.72), fill: [[[118.42, 33.38], [118.60, 33.44], [118.76, 33.38], [118.74, 33.22], [118.66, 33.14], [118.52, 33.16], [118.40, 33.26]]] },
    ] },
    // 南四湖：元明之际黄河淤高泗水、运河束水，先有昭阳湖，1567 年开南阳新河后诸湖连成一片；之前是泗水河谷
    { name: '南四湖', stages: [{ from: START, to: 1566, timeless: true, drop: [[116.40, 35.42], [116.75, 35.42], [117.45, 34.72], [117.45, 34.42], [116.95, 34.42], [116.40, 35.10]] }] },
    // 骆马湖：明代后期黄河倒灌才积成大湖
    { name: '骆马湖', stages: [{ from: START, to: 1600, timeless: true, drop: box(118.0, 33.95, 118.4, 34.25) }] },
    // 罗布泊：《汉书·西域传》蒲昌海「广袤三百里，其水亭居，冬夏不增减」；四世纪楼兰废弃后水少，湖移到西南的喀拉和顺。底图上的水面是现代钾盐矿的盐田
    { name: '罗布泊', stages: [
        { from: START, to: 330, timeless: true, drop: box(89.9, 39.7, 91.6, 41.0), fill: [[[90.12, 40.52], [90.34, 40.68], [90.60, 40.72], [90.82, 40.60], [90.97, 40.42], [90.98, 40.24], [90.82, 40.04], [90.55, 39.95], [90.28, 40.02], [90.12, 40.18], [90.06, 40.40]]] },
        { from: 331, to: ALWAYS, drop: box(89.9, 39.7, 91.6, 41.0), fill: [[[88.95, 39.62], [89.20, 39.70], [89.48, 39.74], [89.55, 39.66], [89.30, 39.56], [89.02, 39.53]]] },
    ] },
    // 苏北海岸：1024 年起筑的范公堤就在当时海边，经阜宁、盐城、东台、海安到吕四；1128 年黄河夺淮后海岸迅速东移。云台山（郁洲）原是海岛，1711 年前后才连陆
    { name: '苏北海岸', stages: [
        { from: START, to: 1193, timeless: true, sea: true, fill: [
            [[119.24, 34.80], [119.28, 34.60], [119.36, 34.44], [119.58, 34.28], [119.80, 34.12], [119.92, 33.92], [119.98, 33.70], [120.14, 33.48], [120.24, 33.28], [120.32, 33.02], [120.38, 32.78], [120.56, 32.60], [120.80, 32.50], [121.05, 32.40], [121.25, 32.28], [121.50, 32.20], [122.10, 32.20], [122.10, 33.20], [121.20, 34.20], [120.40, 34.75], [119.60, 34.95]],
        ] },
        { from: 1194, to: 1577, sea: true, fill: [
            [[119.24, 34.80], [119.30, 34.62], [119.44, 34.48], [119.72, 34.36], [120.02, 34.24], [120.16, 34.02], [120.24, 33.76], [120.34, 33.52], [120.44, 33.30], [120.56, 33.02], [120.66, 32.80], [120.84, 32.66], [121.05, 32.52], [121.35, 32.36], [121.60, 32.24], [122.10, 32.20], [122.10, 33.20], [121.20, 34.20], [120.40, 34.75], [119.60, 34.95]],
        ] },
    ] },
    // 长江口：唐以前南通一带是江海中的胡逗洲，海门、启东还在水里；五代末（958 年）置海门县时沙洲才连片
    { name: '长江口北岸', stages: [{ from: START, to: 957, timeless: true, sea: true, fill: [[[120.62, 32.02], [120.78, 32.14], [121.00, 32.20], [121.30, 32.20], [121.60, 32.14], [122.10, 32.20], [122.10, 31.60], [121.60, 31.64], [121.20, 31.80], [120.90, 31.92]]] }] },
    // 黄河三角洲：1855 年铜瓦厢决口、改走大清河后才淤出来；之前海岸在套尔河口、宁海以东、支脉沟口一线
    { name: '渤海湾南岸', stages: [{ from: START, to: 1854, timeless: true, sea: true, fill: [[[118.02, 38.20], [118.18, 38.06], [118.40, 37.96], [118.58, 37.84], [118.66, 37.70], [118.68, 37.54], [118.76, 37.40], [118.92, 37.28], [119.30, 37.24], [119.60, 37.60], [119.50, 38.00], [119.00, 38.40], [118.30, 38.40]]] }] },

    // ── 西亚、南亚 ──
    // 波斯湾头没有做：古岸线（喀拉塞一带）正压在巴士拉的三条道路上，道路只由主人画
    // 大沼泽（巴提哈）：萨珊末年底格里斯河决堤，瓦西特以下、巴士拉以上成大泽，十、十一世纪仍是割据之地
    { name: '巴提哈大沼泽', stages: [{ from: 628, to: 1400, fill: [[[46.30, 31.52], [46.62, 31.58], [46.95, 31.46], [47.25, 31.28], [47.42, 31.05], [47.40, 30.86], [47.05, 30.80], [46.72, 30.86], [46.42, 31.02], [46.26, 31.26]]] }] },
    // 阿米克湖（安条克湖）：古代即有，1950～1970 年代排干
    { name: '安条克湖', stages: [{ from: START, to: ALWAYS, timeless: true, fill: [[[36.24, 36.38], [36.32, 36.42], [36.42, 36.40], [36.43, 36.32], [36.36, 36.27], [36.27, 36.29]]] }] },
    // 卡奇沼泽：《红海周航记》第 40 节的埃里农湾，水浅可行船；中世纪前后淤成季节性盐滩
    { name: '卡奇湾北海', stages: [{ from: START, to: 1000, timeless: true, sea: true, fill: [[[68.40, 23.80], [68.75, 24.10], [69.20, 24.22], [69.80, 24.24], [70.40, 24.28], [70.95, 24.24], [71.00, 24.05], [70.50, 23.98], [70.00, 23.96], [69.50, 23.90], [69.00, 23.84], [68.70, 23.72]]] }] },

    // ── 欧洲 ──
    // 拉特莫斯湾：米利都原是海港，迈安德河淤塞海湾，罗马时代湾内只剩巴法湖
    // 以弗所—米利都的路穿过古湾，只做路以西
    { name: '拉特莫斯湾', stages: [{ from: START, to: 200, timeless: true, sea: true, fill: [[[27.16, 37.66], [27.27, 37.645], [27.315, 37.625], [27.295, 37.595], [27.262, 37.572], [27.16, 37.57]]] }] },
    // 塞尔迈湾：前五世纪佩拉是湾顶海港；罗马时代淤隔成卢迪阿斯湖，1930 年代排干。佩拉—迪翁的路从中穿过，水面分在两侧
    { name: '塞尔迈湾', stages: [
        { from: START, to: 400, timeless: true, sea: true, fill: [[[22.90, 40.60], [22.80, 40.66], [22.68, 40.685], [22.565, 40.685], [22.545, 40.62], [22.60, 40.54], [22.63, 40.46], [22.75, 40.44], [22.90, 40.48]]] },
        { from: START, to: ALWAYS, timeless: true, fill: [[[22.34, 40.68], [22.42, 40.695], [22.465, 40.67], [22.455, 40.61], [22.38, 40.595], [22.32, 40.63]]] },
    ] },
    // 马利亚湾：前 480 年温泉关前的路紧贴海边，斯佩尔凯奥斯河此后把海岸推出约九公里（Kraft 等 1987）；只做到温泉关的路以东
    { name: '马利亚湾', stages: [{ from: START, to: 200, timeless: true, sea: true, fill: [[[22.74, 38.80], [22.61, 38.80], [22.59, 38.83], [22.615, 38.865], [22.65, 38.882], [22.74, 38.87]]] }] },
    // 科派斯湖：斯特拉波卷九记其周长三百八十斯塔迪昂；1880～1931 年排干
    { name: '科派斯湖', stages: [{ from: START, to: ALWAYS, timeless: true, fill: [[[22.94, 38.47], [23.02, 38.50], [23.12, 38.50], [23.20, 38.49], [23.22, 38.45], [23.14, 38.42], [23.03, 38.42], [22.95, 38.43]]] }] },
    // 富奇诺湖：意大利第三大湖，克劳狄凿渠只排掉一部分，1862～1877 年排干
    { name: '富奇诺湖', stages: [{ from: START, to: ALWAYS, timeless: true, fill: [{ seed: [13.55, 41.99], level: 662, box: [13.3, 41.8, 13.8, 42.2], z: 11, tol: 0.002 }] }] },
    // 利古斯蒂努斯湖：瓜达尔基维尔河口的大潟湖（斯特拉波、阿维阿努斯），罗马帝国以后淤成沼泽
    { name: '利古斯蒂努斯湖', stages: [{ from: START, to: 400, timeless: true, sea: true, fill: [[[-6.39, 36.81], [-6.45, 36.88], [-6.50, 37.00], [-6.44, 37.14], [-6.30, 37.20], [-6.19, 37.16], [-6.19, 37.06], [-6.25, 36.98], [-6.33, 36.89]]] }] },
    // 须得海：1287 年圣露西亚洪水后成海湾；弗莱福兰、东北圩田是 1930～1968 年围垦的
    { name: '须得海', stages: [{ from: 1287, to: ALWAYS, timeless: true, sea: true, fill: [
        [[5.14, 52.34], [5.10, 52.44], [5.30, 52.56], [5.52, 52.66], [5.66, 52.84], [5.86, 52.84], [5.95, 52.72], [5.96, 52.60], [5.82, 52.54], [5.76, 52.42], [5.60, 52.34], [5.42, 52.27], [5.28, 52.30]],
        [[4.94, 52.78], [4.92, 52.90], [5.02, 52.94], [5.14, 52.90], [5.14, 52.78]],
    ] }] },
    // 哈勒姆湖：中世纪末挖泥炭成湖，1852 年排干
    { name: '哈勒姆湖', stages: [{ from: 1500, to: ALWAYS, fill: [[[4.62, 52.36], [4.72, 52.35], [4.74, 52.28], [4.66, 52.21], [4.57, 52.22], [4.56, 52.30]]] }] },
    // 波河三角洲：1604 年威尼斯改河口后才大片淤出；拉文纳在罗马时代是潟湖中的军港
    { name: '波河口', stages: [{ from: START, to: 1603, timeless: true, sea: true, fill: [[[12.33, 45.16], [12.32, 45.04], [12.34, 44.92], [12.30, 44.80], [12.60, 44.76], [12.62, 45.10]]] }] },

    // ── 日本 ──
    // 香取海：霞浦、北浦、印旛沼连成的内海，《常陆国风土记》称流海；1654 年利根川东迁后淤缩
    { name: '香取海', stages: [{ from: START, to: 1654, timeless: true, fill: [[[140.18, 35.90], [140.34, 35.96], [140.52, 35.99], [140.66, 35.93], [140.80, 35.80], [140.74, 35.77], [140.58, 35.86], [140.42, 35.88], [140.28, 35.84], [140.20, 35.80], [140.14, 35.84]]] }] },
    // 八郎潟：日本第二大湖，1957～1977 年围垦
    { name: '八郎潟', stages: [{ from: START, to: ALWAYS, timeless: true, fill: [[[139.96, 40.05], [140.04, 40.06], [140.07, 39.99], [140.06, 39.91], [140.00, 39.90], [139.95, 39.96]]] }] },
    // 河内湖：古坟时代大阪平原东部的湖，《日本书纪》仁德朝开难波堀江排水；此后渐成深野池等小池
    { name: '河内湖', stages: [{ from: START, to: 700, timeless: true, fill: [[[135.56, 34.75], [135.63, 34.75], [135.64, 34.69], [135.60, 34.66], [135.55, 34.69]]] }] },
];
let n = 1, TOL = 0;
type P = [number, number];
const X = (l: number) => (l + 180) / 360 * n * 256, Y = (l: number) => (1 - Math.asinh(Math.tan(l * Math.PI / 180)) / Math.PI) / 2 * n * 256;
const simplify = (pts: P[]): P[] => {
    const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const stack: [number, number][] = [[0, pts.length - 1]];
    while (stack.length) {
        const [a, b] = stack.pop()!; let best = 0, at = -1;
        const dx = pts[b][0] - pts[a][0], dy = pts[b][1] - pts[a][1], len = Math.hypot(dx, dy);
        for (let i = a + 1; i < b; i++) {
            const d = len < 1e-9 ? Math.hypot(pts[i][0] - pts[a][0], pts[i][1] - pts[a][1]) : Math.abs((pts[i][0] - pts[a][0]) * dy - (pts[i][1] - pts[a][1]) * dx) / len;
            if (d > best) { best = d; at = i; }
        }
        if (best > TOL) { keep[at] = 1; stack.push([a, at], [at, b]); }
    }
    return pts.filter((_, i) => keep[i]);
};
/** 手画轮廓的边太直：逐边中点错位，做出岸线的曲折（按坐标取随机，每次生成都一样） */
const rand = (a: P, b: P): number => { const s = Math.sin(a[0] * 127.1 + a[1] * 311.7 + b[0] * 74.7 + b[1] * 269.5) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
const rough = (a: P, b: P, out: P[]): void => {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    if (len < 0.022) { out.push(a); return; }
    const r = rand(a, b) * 0.27, m: P = [(a[0] + b[0]) / 2 - dy * r, (a[1] + b[1]) / 2 + dx * r];
    rough(a, m, out); rough(m, b, out);
};
const roughRing = (ring: Ring): P[] => { const out: P[] = []; ring.forEach((p, i) => rough(p, ring[(i + 1) % ring.length], out)); return out; };
const flat = (pts: readonly P[]): number[] => pts.flatMap(c => [+c[0].toFixed(4), +c[1].toFixed(4)]);
const areaOf = (pts: readonly P[]): number => { let s = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; s += p[0] * q[1] - q[0] * p[1]; }); return Math.abs(s) / 2 * 111.3 * 111.3 * Math.cos(pts[0][1] * Math.PI / 180); };

async function flood(name: string, lake: Flood): Promise<P[]> {
    const Z = lake.z; n = 2 ** Z; TOL = lake.tol;
    const st = lake;
    const [w, s, e, no] = lake.box, tx0 = Math.floor(X(w) / 256), tx1 = Math.floor(X(e) / 256), ty0 = Math.floor(Y(no) / 256), ty1 = Math.floor(Y(s) / 256);
    const W = (tx1 - tx0 + 1) * 256, H = (ty1 - ty0 + 1) * 256, dem = new Float32Array(W * H);
    const lng = (x: number) => (x / 256 + tx0) / n * 360 - 180, lat = (y: number) => Math.atan(Math.sinh(Math.PI * (1 - 2 * (y / 256 + ty0) / n))) * 180 / Math.PI;
    await Promise.all(Array.from({ length: (tx1 - tx0 + 1) * (ty1 - ty0 + 1) }, async (_, q) => {
        const cx = q % (tx1 - tx0 + 1), cy = Math.floor(q / (tx1 - tx0 + 1));
        const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${tx0 + cx}/${ty0 + cy}.png`, { signal: AbortSignal.timeout(20000) });
        if (!r.ok) throw new Error(`高程下载失败 ${r.status}`);
        const d = await sharp(Buffer.from(await r.arrayBuffer())).removeAlpha().raw().toBuffer();
        for (let i = 0; i < 65536; i++) dem[(cy * 256 + (i >> 8)) * W + cx * 256 + (i & 255)] = d[i * 3] * 256 + d[i * 3 + 1] + d[i * 3 + 2] / 256 - 32768;
    }));
    const bx0 = X(w) - tx0 * 256, bx1 = X(e) - tx0 * 256, by0 = Y(no) - ty0 * 256, by1 = Y(s) - ty0 * 256;
    // 从湖心往外淹：只淹与湖相通、低于水位的地方；碰到范围边＝漏进了尼罗河谷，报错
    const wet = new Uint8Array(W * H), start = Math.floor(Y(lake.seed[1]) - ty0 * 256) * W + Math.floor(X(lake.seed[0]) - tx0 * 256), q = [start];
    wet[start] = 1; let area = 0, leak = 0;
    while (q.length) {
        const p = q.pop()!, x = p % W, y = (p - x) / W; area++;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const u = x + a, v = y + b, k = v * W + u;
            if (u < bx0 || u > bx1 || v < by0 || v > by1) { leak++; continue; }
            if (!wet[k] && dem[k] < st.level) { wet[k] = 1; q.push(k); }
        }
    }
    // 外圈：从最上一行起沿水陆边界走一圈（水在右手边），湖中小岛不要
    const at = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && wet[y * W + x] === 1;
    const first = wet.indexOf(1), sx = first % W, sy = (first - sx) / W, D = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    let x = sx, y = sy, d = 0; const pts: P[] = [];
    do {
        pts.push([lng(x), lat(y)]); x += D[d][0]; y += D[d][1];
        const L = [[0, -1], [0, 0], [-1, 0], [-1, -1]][d], R = [[0, 0], [-1, 0], [-1, -1], [0, -1]][d];
        if (at(x + L[0], y + L[1])) d = (d + 3) % 4; else if (!at(x + R[0], y + R[1])) d = (d + 1) % 4;
    } while (x !== sx || y !== sy);
    pts.push(pts[0]);
    const mid = Math.floor(pts.length / 2), ring = [...simplify(pts.slice(0, mid + 1)), ...simplify(pts.slice(mid)).slice(1)];
    const ringOut = ring.slice(0, -1);
    if (leak) throw new Error(`${name} 淹出范围，水位或范围不对`);
    console.log(`${name} 水位 ${st.level} 米，淹出 ${area} 格`);
    return ringOut;
}

const out: string[] = [], cache = new Map<Flood, P[]>();
for (const lake of LAKES) for (const st of lake.stages) {
    const rings: P[][] = [];
    for (const f of st.fill ?? []) {
        if (Array.isArray(f)) { rings.push(roughRing(f)); continue; }
        if (!cache.has(f)) cache.set(f, await flood(lake.name, f));
        rings.push(cache.get(f)!);
    }
    console.log(`${lake.name} ${st.from}~${st.to}${st.timeless ? ' 不限年代' : ''}${st.drop ? ' 抹去现代水面' : ''}：${Math.round(rings.reduce((a, r) => a + areaOf(r), 0))} 平方公里`);
    out.push(JSON.stringify({ name: lake.name, from: st.from, to: st.to, timeless: st.timeless, sea: st.sea, drop: st.drop && flat(st.drop), rings: rings.map(flat) }));
}
// 近代才有的河段：宽处在底图水面里也占着一片，光不画河线抹不掉；沿现代中线逐段抹去（半宽 half 度）
const CORRIDORS: { name: string; river: string; box: readonly [number, number, number, number]; to: number; timeless?: true; half: number }[] = [
    { name: '黄河今道·铜瓦厢以下', river: 'Yellow', box: [114.8, 34.9, 118.75, 37.8], to: 1854, timeless: true, half: 0.09 },
    { name: '黄河今道·郑州至兰考', river: 'Yellow', box: [113.94, 34.8, 114.8, 35.1], to: 1127, timeless: true, half: 0.14 },
    { name: '贾木纳河', river: 'Brahmaputra', box: [89.55, 24.0, 89.8, 25.1], to: 1786, timeless: true, half: 0.13 },
];
const rivers = JSON.parse(readFileSync('public/data/ne_10m_rivers_lake_centerlines.geojson', 'utf8')).features as any[];
for (const c of CORRIDORS) {
    let n = 0;
    for (const f of rivers) if (f.properties.name_en === c.river) for (const line of (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates) as P[][]) {
        const pts: P[] = [];
        for (const p of line) if (p[0] >= c.box[0] && p[1] >= c.box[1] && p[0] <= c.box[2] && p[1] <= c.box[3] && (!pts.length || Math.hypot(p[0] - pts[pts.length - 1][0], p[1] - pts[pts.length - 1][1]) > 0.08)) pts.push(p);
        for (let i = 0; i + 1 < pts.length; i++, n++) {
            const [a, b] = [pts[i], pts[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len * c.half, uy = (b[1] - a[1]) / len * c.half, e = 0.5;
            const drop: P[] = [[a[0] - ux * e - uy, a[1] - uy * e + ux], [b[0] + ux * e - uy, b[1] + uy * e + ux], [b[0] + ux * e + uy, b[1] + uy * e - ux], [a[0] - ux * e + uy, a[1] - uy * e - ux]];
            out.push(JSON.stringify({ name: c.name, from: START, to: c.to, timeless: c.timeless, drop: flat(drop), rings: [] }));
        }
    }
    console.log(`${c.name} ≤${c.to}：沿河抹去 ${n} 段`);
    if (!n) throw new Error(`${c.name}：底图里找不到这条河`);
}
writeFileSync('src/map/ancientLakes.generated.ts', `// 由 tools/build-ancient-lakes.mts 生成，不要手改；水位、轮廓与出处在脚本里。轮廓＝[经, 纬, 经, 纬, …]\nexport const ANCIENT_LAKES: readonly { name: string; from: number; to: number; timeless?: boolean; sea?: boolean; drop?: readonly number[]; rings: readonly (readonly number[])[] }[] = [\n${out.map(o => `    ${o},`).join('\n')}\n];\n`);
