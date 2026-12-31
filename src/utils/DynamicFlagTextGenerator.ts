/**
 * DynamicFlagTextGenerator - 百家姓/复姓动态古风旗帜文字生成器
 * 动态在 Canvas 内存中绘制 128x240 尺寸、符合《三国志10》8朝向x4帧动画规范的文字遮罩雪碧图
 */
export class DynamicFlagTextGenerator {
    /**
     * 汉字区旗号（单字＋双字）显示层简→繁映射表（按国号/姓氏/地名传承字形逐字核对；
     * 如「范」「于」「里」「松」「蒙」「胡」「谷」等一简多繁字保留本字不误转）
     */
    private static readonly HANZI_TO_TRAD: Readonly<Record<string, string>> = {
        '万': '萬', '东': '東', '丰': '豐', '丽': '麗', '义': '義', '乌': '烏', '乔': '喬', '亚': '亞',
        '伦': '倫', '余': '餘', '儿': '兒', '党': '黨', '兰': '蘭', '兴': '興', '内': '內', '准': '準',
        '凉': '涼', '凯': '凱', '刘': '劉', '剑': '劍', '卢': '盧', '卧': '臥', '卫': '衛', '厌': '厭',
        '叙': '敘', '叶': '葉', '吕': '呂', '吴': '吳', '图': '圖', '圣': '聖', '处': '處', '复': '復',
        '头': '頭', '宁': '寧', '宝': '寶', '对': '對', '尔': '爾', '岛': '島', '师': '師', '广': '廣',
        '库': '庫', '庞': '龐', '弥': '彌', '当': '當', '恒': '恆', '护': '護', '无': '無', '晋': '晉',
        '杰': '傑', '条': '條', '树': '樹', '汉': '漢', '汤': '湯', '沧': '滄', '济': '濟', '满': '滿',
        '澜': '瀾', '湾': '灣', '热': '熱', '烧': '燒', '爱': '愛', '玛': '瑪', '瓯': '甌', '畲': '畬',
        '盖': '蓋', '盘': '盤', '砻': '礱', '硕': '碩', '禄': '祿', '红': '紅', '纳': '納', '织': '織',
        '终': '終', '维': '維', '缅': '緬', '罗': '羅', '联': '聯', '腊': '臘', '苏': '蘇', '荆': '荊',
        '萨': '薩', '华': '華', '达': '達', '辽': '遼', '选': '選', '逻': '邏', '郑': '鄭', '铲': '鏟',
        '铁': '鐵', '锡': '錫', '镇': '鎮', '长': '長', '门': '門', '闽': '閩', '阗': '闐', '阳': '陽',
        '陈': '陳', '韩': '韓', '韦': '韋', '顺': '順', '颇': '頗', '风': '風', '马': '馬', '骆': '駱',
        '骑': '騎', '骠': '驃', '鲁': '魯', '鲜': '鮮', '鹘': '鶻', '麦': '麥', '黄': '黃', '齐': '齊',
        '龟': '龜', '蛮': '蠻', '袄': '襖', '访': '訪', '诏': '詔', '诹': '諏', '诺': '諾', '贝': '貝',
        '贡': '貢', '贵': '貴', '贺': '賀', '贾': '賈', '赞': '贊', '赵': '趙', '车': '車', '辅': '輔',
        '辉': '輝', '许': '許', '鞑': '韃',
    };

    private static toTraditionalFlagText(text: string): string {
        return Array.from(text).map((ch) => DynamicFlagTextGenerator.HANZI_TO_TRAD[ch] ?? ch).join('');
    }

    /**
     * 根据输入文本动态生成旗帜文字雪碧图（Base64 PNG 格式）
     * @param text 势力名称（如 "秦"、"岳"、"诸葛" 等）
     * @param color 字体颜色（默认接近三国志10墨色的深炭黑 #1a1a1a）
     * @param strokeColor 描边颜色（默认半透明白边，与默认黑字配合用于浅色旗帜）
     */
    public static generate(text: string, color: string = '#1a1a1a', strokeColor: string = 'rgba(255, 255, 255, 0.7)'): string {
        return this.render(text, color, strokeColor).toDataURL('image/png');
    }

    /**
     * ⚠️ [2026-09-10 实测] 这条异步路单张恒定 **1010ms**（同页面同步 generate 只要 5~9ms），
     * 代价在 toBlob + FileReader 本身，不是主线程忙。旗号生成已全部改回同步 generate，
     * 此函数无调用方，勿用来「优化卡顿」——用它等于让旗号一秒只出一张。
     */
    public static async generateAsync(text: string, color: string = '#1a1a1a', strokeColor: string = 'rgba(255, 255, 255, 0.7)'): Promise<string> {
        const canvas = this.render(text, color, strokeColor);
        const blob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(value => value ? resolve(value) : reject(new Error('旗号 PNG 编码失败')), 'image/png');
        });
        return new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = () => reject(reader.error ?? new Error('旗号 PNG 读取失败'));
            reader.readAsDataURL(blob);
        });
    }

    private static render(text: string, color: string, strokeColor: string): HTMLCanvasElement {
        // 使用 4 倍超高分辨率渲染 Canvas，彻底解决拉近放大后的字体马赛克/模糊问题
        const renderScale = 4;
        const canvas = document.createElement('canvas');
        canvas.width = 128 * renderScale;
        canvas.height = 240 * renderScale;
        // 这张画布只用于导出 PNG，直接使用 CPU 画布，避免编码快照时同步回读 GPU。
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
        
        // 缩放上下文，这样后续的所有绘图坐标（如 32, 40）和字号都不需要修改，自动按高分屏渲染
        ctx.scale(renderScale, renderScale);

        // 三国志10文字格式：4列（动画帧），6行（可用朝向，朝向 3 和 7 在渲染端是不显示文字的）
        const frameWidth = 32;
        const frameHeight = 40;
        const cols = 4;
        const rows = 6;

        // 截取前两个字进行展示（兼容单字与双字复姓，防止超长字符导致排版崩溃）
        const rawText = text.trim().slice(0, 2);
        if (!rawText) return canvas;
        // 单字与双字汉字旗号统一做显示层繁化（数据表/UI/存档保持简体不动）
        const cleanText = DynamicFlagTextGenerator.toTraditionalFlagText(rawText);

        // 使用美观的古风楷体/宋体（优雅回退）
        const fontName = 'STKaiti, KaiTi, "Kaiti SC", "Microsoft YaHei", serif';

        // 循环绘制每一行每一列
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                ctx.save();

                // 1. 计算当前小格子的位置
                const x = col * frameWidth;
                const y = row * frameHeight;

                // 2. 模拟风吹效果的微幅简谐位移（4帧周期运动）
                // 振幅横向 1.2px，纵向 0.8px，产生自然的水波纹摇曳感
                const windX = Math.sin(col * (Math.PI / 2)) * 1.2;
                const windY = Math.cos(col * (Math.PI / 2)) * 0.8;

                // 3. 将原点移到小格子的真实中心（微调避开左侧旗杆）
                // 经测试，x+13 和 y+14 是文字在旗帜布面上最完美的视觉正中心
                const centerX = x + 13 + windX;
                const centerY = y + 14 + windY;
                ctx.translate(centerX, centerY);

                // 4. 根据不同朝向（行数）给文字施加物理倾斜（切变），增强立体贴合感
                // 既然现在是 4 倍高清渲染，抗锯齿足够好，我们可以安全地加回 3D 变形，让字看起来是“印”在飘动的布上的
                // 🔴 [2026-10-27 主人「单字也可以像图标一样偏移一点点」] 单字旗的倾斜与图案旗（emblem-flags）同向：
                //    图案旗在烘焙时已改成与原规则相反、合计约 ∓0.16（见 scratch/_bake_emblem_sprites.py 的 EXTRA_SHEAR）；
                //    单字旗试过同量 0.16，主人说太多，回到 0.11。双字旗保持原规则（±0.15）不动。
                const single = cleanText.length === 1;
                const sx = single ? 0.11 : 0.15;   // 主人「偏移的太多了，回一点点」：单字 0.16 → 0.11
                const sy = 0.02;
                const dir = single ? -1 : 1;   // 单字：方向取反，与图案旗一致
                let skewX = 0;
                let skewY = 0;
                if (row === 1 || row === 2) {
                    skewX = -sx * dir; // 迎风面的透视切变
                    skewY = -sy * dir;
                } else if (row === 4 || row === 5) {
                    skewX = sx * dir;
                    skewY = sy * dir;
                }
                ctx.transform(1, skewY, skewX, 1, 0, 0);

                // 5. 绘字排版逻辑
                // 文字/描边颜色由调用方决定（按旗帜亮度自适应）, 旗帜浅 → 黑字白边, 旗帜深 → 白字黑边
                ctx.globalAlpha = 1.0;
                ctx.fillStyle = color;
                ctx.lineWidth = 1.6;

                if (cleanText.length === 1) {
                    // 【单字排版】字号 11px
                    ctx.font = `bold 11px ${fontName}`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    
                    // 先画白边，再画黑字
                    ctx.strokeStyle = strokeColor;
                    ctx.strokeText(cleanText, 0, 0); 
                    ctx.fillText(cleanText, 0, 0); 
                } else {
                    // 【双字复姓排版】字号 8px
                    ctx.font = `bold 8px ${fontName}`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';

                    ctx.strokeStyle = strokeColor;
                    ctx.strokeText(cleanText[0], 0, -4.2);
                    ctx.strokeText(cleanText[1], 0, 4.2);
                    
                    ctx.fillText(cleanText[0], 0, -4.2);
                    ctx.fillText(cleanText[1], 0, 4.2);
                }

                ctx.restore();
            }
        }

        return canvas;
    }
}
