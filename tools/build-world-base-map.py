"""
把「任意经纬度 → 用哪张底图」烘成一张查找图，运行时一次采样即可。

为什么烘：判据要用到年降水、最冷月温、最暖季温、海拔、坡度五份栅格（几十 MB），
游戏里不可能带着这些跑。离线算完，只留一张百来 KB 的索引图。

产出 public/world/world-base.png（2160×1080，RGB 三通道 + 不透明 alpha）：
    R = 攻城战底图编号（非冬季）
    G = 野战底图编号（非冬季）
    B = 冬季状态标志：0=冬天不积雪  1=雪地  2=深雪  3=雪林地

🔴 绝不能把数据存进 alpha 通道！浏览器 canvas 的 getImageData 会做 **alpha 预乘**，
   alpha 值只有 1~24 时，RGB 会被乘以 alpha/255 直接毁掉，查出来全是 0。
   （踩过：atlas 里长安查出 pm1 牧场而不是 ds3，就是这么来的。）
   冬季底图由 B 通道的标志**推导**，不单独存：
     攻城冬 = 标志>0 ? 雪地地基 : 攻城非冬
     野战冬 = 标志==0 ? 野战非冬 : 标志==3 ? 雪林地 : 标志==2 ? 深雪 : 雪地
经纬度 → 像素： x = (lng+180)/360*2160,  y = (90-lat)/180*1080

── 结构原则 ──────────────────────────────────────────────
🔴 「雪原/冰原/雪林」不是地理类型，是**季节状态**。
   西伯利亚夏天是针叶林地、冬天才是雪原，同一个地方不该占两个类。
   把季节混进地理分类，冬天的类会把那些地方永久吃掉。
   所以：地理类型只管夏季原貌，冬季由一条替换规则统一处理。

🔴 底图只能是**纯地表材质**。森林是树的组合（第二层），不做底图；
   但「矮树丛」系列是森林里没有树的地面（林下落叶层），可以做底图。

数据源：WorldClim v2.1 10 arc-min，CC BY 4.0
        Fick & Hijmans 2017, Int J Climatol 37:4302-4315

跑法：py tools/build-world-base-map.py
"""
import json
import warnings
from pathlib import Path

import numpy as np
import tifffile
from PIL import Image

warnings.filterwarnings("ignore")

SRC = Path("scratch/climate")
OUT = Path("public/world")

# ── 攻城战底图（城郊被踩踏碾压的裸土。城必建在宜居处，故只有泥地类）──
SIEGE = [
    (1, "des", "泥地",          "极旱绿洲城 — 敦煌、和田、吐鲁番、巴格达"),
    (2, "ds2", "泥地 2",        "黄土城 — 黄土高原、河西、青藏河谷、中亚"),
    (3, "ds3", "泥地 3",        "温带城 — 中原、日本、朝鲜、欧洲"),
    (4, "ds4", "泥地 4",        "红土城 — 岭南、川蜀、滇缅、印度"),
    (5, "gr4", "泥地，污泥",     "黑土/水稻土城 — 江南、东北、乌克兰"),
    (6, "gr5", "泥地，大草原",   "草原城 — 蒙古、中亚草原"),
    (7, "snd", "雪地，地基",     "雪原城 — 终年雪线以上，及冬季长期积雪区"),
]

# ── 野战底图（荒野原貌）。编号即通道值，0 = 无数据 ──
FIELD = [
    (1,  "grs",               "草地 1",         "湿润草地 — 西欧、日本、江南"),
    (2,  "gr2",               "草地 2",         "温带草地 — 中原、朝鲜、中欧"),
    (3,  "gr3",               "草地 3",         "半干草地 — 关中、东欧"),
    (4,  "gr6",               "草，丛林",       "丛林草地 — 岭南、东南亚"),
    (5,  "gr7",               "草地，干枯",     "干草原 — 蒙古、中亚"),
    (6,  "for",               "矮树丛",         "温带林地 — 中原山林、欧洲"),
    (7,  "fo2",               "矮树丛，丛林",   "热带林地 — 滇缅、南洋、亚马逊"),
    (8,  "underbrush_leaves", "矮树丛，叶子",   "针叶林地 — 东北、西伯利亚"),
    (9,  "pal",               "砂质沙漠",       "砂质沙漠 — 塔克拉玛干、阿拉伯"),
    (10, "qs",                "沙漠，流沙",     "流沙 — 沙漠腹地沙丘"),
    (11, "pal1",              "裂开的沙漠",     "干涸盐湖 — 罗布泊、咸海"),
    (12, "ds5",               "沙砾，沙漠",     "戈壁 — 哈密、蒙古南缘"),
    (13, "gravel_default",    "沙砾，默认",     "高山砾石 — 青藏、帕米尔"),
    (14, "ds2",               "泥地 2",         "黄土荒原 — 黄土高原、河西"),
    (15, "ds4",               "泥地 4",         "红土荒原 — 印度、澳洲"),
    (16, "gr4",               "泥地，污泥",     "黑土荒原 — 东北、乌克兰"),
    (17, "gr5",               "泥地，大草原",   "萨凡纳 — 东非、德干"),
    (18, "qs2",               "湿地，沼泽",     "沼泽 — 云梦泽、三江平原"),
    (19, "sh4",               "湿地，浅滩",     "浅滩湿地 — 河口、湖滨"),
    (20, "rck",               "岩石",           "裸岩 — 陡坡山地"),
    # ── 以下是冬季状态，不由地理判定，只由季节规则替换进来 ──
    (21, "sno",               "雪地",           "冬季雪原"),
    (22, "sn2",               "雪（松软）",     "冬季深雪 — 极地、高山"),
    (23, "snf",               "矮树丛，积雪",   "冬季雪林地 — 林区冬季"),
    # 冰原不在这张陆地查找图里——它是**水面**冬季冻结的状态，由水域层处理。
    (24, "ice",               "冰原",           "冻结水面（水域层用，不占陆地格）"),
]

# 深色土带（黑土 + 水稻土）。靠气候判不出来——黑土取决于草原腐殖质千年累积，
# 水稻土取决于千年淹水耕作，同纬度的森林土/旱地就不是深色的。只能按真实地理点名。
DARK_SOIL = [
    (42.0, 50.5, 122.0, 135.0),    # 中国东北：松嫩平原 + 三江平原（黑土）
    (46.0, 55.0, 26.0, 50.0),      # 乌克兰 — 俄罗斯南部黑土带
    (36.0, 50.0, -104.0, -88.0),   # 北美大平原（黑土）
    (-38.0, -30.0, -64.0, -57.0),  # 南美潘帕斯（黑土）
    (28.0, 33.5, 111.0, 122.5),    # 江南：长江中下游水稻土，长期淹水呈青黑
    (30.0, 34.0, 118.0, 121.0),    # 江淮水田
]

# 大沼泽（低洼积水，气候判不出来，点名）
MARSH = [
    (28.0, 31.5, 111.0, 115.0),   # 云梦泽 / 洞庭湖平原
    (45.0, 48.5, 130.0, 135.0),   # 三江平原
    (21.5, 25.0, 88.0, 92.5),     # 恒河—布拉马普特拉三角洲
    (51.0, 53.5, 26.0, 31.0),     # 普里皮亚季沼泽
    (-20.0, -16.0, -58.5, -55.0), # 潘塔纳尔
    (5.0, 10.0, 28.0, 33.0),      # 苏德沼泽
    (25.0, 29.0, -82.5, -80.0),   # 佛罗里达大沼泽
    (58.0, 63.0, 68.0, 82.0),     # 西西伯利亚瓦休甘沼泽
]

# 世界黄土带（风成粉砂堆积）。
# 🔴 黄土是特定的地质产物，不是气候能判出来的——「海拔>1000m 且降水<700mm」
#    会把蒙古草原、青藏东缘一起吃掉（实测上都、锡林郭勒都被判成黄土城），
#    但那些地方是栗钙土/高寒草甸，不是黄土。跟黑土一样只能按真实地理点名。
LOESS = [
    # 中国黄土高原本体：陇东—陕北—晋西。东界收到 112°E——
    # 再往东是伊洛盆地、华北平原（洛阳 112.45°E 曾被误圈成黄土城）。
    (34.5, 41.0, 102.0, 112.0),
    (47.0, 51.0, 30.0, 40.0),     # 东欧黄土带（乌克兰—俄罗斯南）
    (37.0, 42.0, -98.0, -88.0),   # 北美密西西比黄土
    (-34.0, -30.0, -64.0, -60.0), # 南美潘帕斯黄土
]

# 内流盆地干涸盐湖（无外流、极旱，地表龟裂盐壳）
SALT_FLAT = [
    (38.5, 41.5, 88.0, 92.5),     # 罗布泊
    (43.5, 47.0, 58.0, 62.0),     # 咸海
    (33.0, 36.5, 52.0, 58.0),     # 卡维尔盐漠（伊朗）
    (-24.0, -19.0, -69.0, -66.5), # 乌尤尼盐沼
    (39.0, 42.5, -114.0, -112.0), # 大盐湖沙漠
]

# 冬季长期稳定积雪的门槛。
# 判据 = 最冷月均温。气候学上**稳定积雪**（积雪期 60+ 天）的界限约 -3°C。
# 🔴 两次放宽的账：
#    -12 太严：莫斯科最冷月 -10.4°C、雪期四个月，却判不出雪 → 放宽到 -8。
#    -8 仍太严：**乌普萨拉(瑞典) -3.4°C 判成无雪**，整个斯堪的纳维亚、
#    北海道、东北欧都卡在 -3~-8 之间，那些地方冬天明明积雪 → 放宽到 -3。
# 🔴 南方冬天不下雪的地方绝不能换——江南 0.6°C、岭南 9.9°C、川蜀 2.3°C、
#    雅典 10°C、罗马 8°C，都在 -3 以上，放宽后依然安全。
# 🔴🔴 `t_cold` = **bio6 = Min Temperature of Coldest Month（最冷月的最低温）**，
#    **不是最冷月均温**！我一直当均温用，注释里也写错了（"莫斯科最冷月 -10.4" 其实是 bio6，
#    莫斯科一月均温是 -6.5）。于是阈值偏暖：-3 相当于均温 +1~2°C，
#    把洛阳（bio6 -5，冬天大部分时间地面是土）判成了雪原。
#    按「什么最多」重定：真雪区 = 地面大部分冬天被雪盖 → bio6 < -7。
WINTER_SNOW_TC = -7.0
# 🔴 [2026-08-24 主人提：「冬天是不是应该给其他背景添加一点雪地地基作为二层？」]
#    -3 ~ +2°C 这一档：**会下雪但存不住**——江南北部、华北南部、地中海北岸、中欧、
#    日本西南、朝鲜南部。这些地方冬季地面不是纯土也不是雪原，是**零星残雪**。
#    此前只有「有雪／无雪」两态，这一带被判成完全无雪，冬天和夏天一个样，不真实。
#    标志位 4：底图仍用非冬季那张，但引擎会在上面铺少量雪斑（见 §5.6.17）。
SPARSE_SNOW_TC = 0.5
RARE_SNOW_TC = 3.0
# 深雪只给终年冰冻的极地与高山。
# 🔴 -25°C 太宽，会把整个西伯利亚和加拿大北部判成深雪（实测占陆地 48%），
#    那些地方冬天是普通积雪，深雪应当罕见。
DEEP_SNOW_TC = -38.0


def read(name):
    a = tifffile.imread(SRC / name).astype(np.float32)
    a[a < -1e30] = np.nan
    return a


def boxes_mask(boxes, lat, lng):
    m = np.zeros(lat.shape, dtype=bool)
    for (la0, la1, lo0, lo1) in boxes:
        m |= (lat >= la0) & (lat <= la1) & (lng >= lo0) & (lng <= lo1)
    return m


def main():
    precip = read("wc2.1_10m_bio_12.tif")
    t_cold = read("wc2.1_10m_bio_6.tif")
    t_warm = read("wc2.1_10m_bio_10.tif")
    p_seas = read("wc2.1_10m_bio_15.tif")   # 降水季节性：区分常年湿润 vs 干湿分明
    elev = tifffile.imread(SRC / "wc2.1_10m_elev.tif").astype(np.float32)
    elev[elev < -1000] = np.nan

    land = ~np.isnan(precip)
    H, W = precip.shape
    lat = (90.0 - (np.arange(H) + 0.5) * (180.0 / H))[:, None] * np.ones((1, W))
    lng = (-180.0 + (np.arange(W) + 0.5) * (360.0 / W))[None, :] * np.ones((H, 1))

    # 地形起伏度：相邻格的高差（米）。
    # 🔴 不要换算成坡度角——18km 的网格会把真实坡度平均掉，
    #    arctan(500m/18500m)=1.5°，再陡的山也判不出来，「岩石」会一张都用不上。
    #    直接用高差。阈值 250m 太松——18km 网格下但凡靠山的城都中招（实测占城池 9.9%）；
    #    收到 400m，只留真正的陡峻山地。
    gy, gx = np.gradient(np.nan_to_num(elev))
    relief = np.nan_to_num(np.hypot(gx, gy))

    dark = boxes_mask(DARK_SOIL, lat, lng)
    loess_box = boxes_mask(LOESS, lat, lng)
    marsh_box = boxes_mask(MARSH, lat, lng)
    salt_box = boxes_mask(SALT_FLAT, lat, lng)

    # ══ 野战底图：地理类型（夏季原貌）══════════════════════
    f = np.zeros((H, W), dtype=np.uint8)

    def put(mask, code):
        m = land & (f == 0) & mask
        f[m] = code

    # 判定顺序 = 优先级。极端地形优先，再干湿，最后温度带。
    put((relief > 400) & (elev > 1000), 20)                        # 裸岩：陡峻山地露岩
    put(marsh_box & (precip > 700) & (elev < 200), 18)             # 沼泽
    put(salt_box & (precip < 200), 11)                             # 干涸盐湖
    put((elev > 3200) & (t_warm < 16), 13)                         # 高山砾石
    put((precip < 100) & (elev < 1000), 10)                        # 流沙：极旱低地沙丘
    put(precip < 150, 9)                                           # 砂质沙漠
    put((precip < 250) & (elev > 800), 12)                         # 戈壁：干旱高原砾质
    put(precip < 250, 9)                                           # 其余极旱 → 砂质沙漠
    put(dark & (precip >= 300), 16)                                # 黑土/水稻土荒原
    # 湿热区：先全判丛林草地，稍后由 mix 分 40% 给热带林地。
    # 🔴 别反过来先判林地——那样「草，丛林」会一张都用不上（实测过）。
    # 热带界限取最冷月 >12°C（Köppen A 组是 18°C，但那太严——
    # 蒲甘 14.2°C 明明是热带季风区，用 18 会掉进「温带草地」）。
    put((t_cold > 12) & (precip > 900), 4)                         # 丛林草地：湿热区先占
    # 红土荒原限定在**有明显旱季**的湿热区（德干、澳洲北、非洲），
    # 🔴 原判据只看降水>900，把常年湿润的岭南/南洋也吃了，丛林草地只剩 0.6%。
    put((t_cold > 0) & (precip > 900) & (np.abs(lat) < 32) & (p_seas > 75), 15)
    # 萨凡纳：热带的半干旱区。用最冷月而非纬度判——纬度会把温带高原也算进去。
    put((t_cold > 12) & (precip < 900), 17)                        # 萨凡纳（含蒲甘这类热带季风旱区）
    put((precip < 500) & (np.abs(lat) < 30), 17)
    put(precip < 500, 5)                                           # 干草原
    put((t_cold < -12) & (t_warm < 19), 8)                         # 针叶林地
    put(loess_box & (precip < 800), 14)                            # 黄土荒原（限黄土带）
    # 地中海野外：夏枯冬绿的硬叶灌丛，地表是干黄的半裸土
    put((p_seas > 35) & (t_cold > 0) & (t_cold < 12) & (np.abs(lat) > 28) & (np.abs(lat) < 48), 5)
    put(precip > 1000, 1)                                          # 湿润草地
    put(precip > 600, 2)                                           # 温带草地
    put(land, 3)                                                   # 其余 → 半干草地

    # 温带/热带的一部分改判林地：真实荒野里森林与草地共存，
    # 🔴 [2026-09-18 主人令] 消除原 ((lat * 7.13 + lng * 3.71) % 10) 产生的一维斜向平行条道道。
    # 改用基于 2D 坐标域扭曲（Domain Warping）的多尺度各向同性自然斑块算法：
    # 1. 坐标域双向非线性扰动，彻底打破任何轴向与平行倾斜走势；
    # 2. 宏观尺度（波长 3~6 度）控制斑块聚散与大片开阔留白；
    # 3. 中观尺度（波长 1~2 度）塑造大小不一的自然有机斑块，有的连起来、有的断开；
    # 4. 微观尺度（波长 0.3~0.5 度）让边缘松散、参差不齐；
    # 5. 内部草色穿孔（Perforation）：在斑块内部镂空透出底色，掺回草色，消除死板实心色块。
    w_lat = lat + 0.35 * np.sin(lat * 1.3) * np.cos(lng * 1.1)
    w_lng = lng + 0.35 * np.cos(lat * 1.1) * np.sin(lng * 1.3)

    macro = np.cos(w_lat * 0.75) * np.cos(w_lng * 0.75) + \
            0.5 * np.cos(w_lat * 1.5 + w_lng * 1.1) * np.cos(w_lat * 1.1 - w_lng * 1.5)
    mid = np.sin(w_lat * 2.2) * np.cos(w_lng * 2.2) + \
          0.5 * np.cos(w_lat * 3.1) * np.sin(w_lng * 3.1)
    micro = np.sin(lat * 5.3) * np.sin(lng * 5.3)

    combined = macro * 0.52 + mid * 0.36 + micro * 0.12
    perforate = np.sin(lat * 7.9) * np.cos(lng * 7.9)

    # 自然斑块门控判定（边缘松散、内部掺草色，覆盖率约 20%~35%）
    patch_temp = (combined > 0.20) & (perforate < 0.60)     # 温带林地斑块 (~25%)
    patch_moist = (combined > 0.30) & (perforate < 0.65)    # 湿润林地斑块 (~18%)
    patch_jungle = (combined > 0.08) & (perforate < 0.70)   # 热带林地斑块 (~35%)
    patch_marsh = (combined > 0.22) & (perforate < 0.60)    # 浅滩湿地斑块 (~24%)

    f[(f == 2) & patch_temp] = 6          # 温带草地 → 自然有机斑块温带林地
    f[(f == 1) & patch_moist] = 6         # 湿润草地 → 自然有机斑块温带林地
    f[(f == 4) & patch_jungle] = 7        # 丛林草地 → 自然有机斑块热带林地
    f[(f == 18) & patch_marsh] = 19       # 沼泽 → 自然有机斑块浅滩湿地

    # ══ 野战底图：冬季替换 ══════════════════════════════
    fw = f.copy()
    winter = land & (t_cold < WINTER_SNOW_TC)
    fw[winter & np.isin(f, [6, 7, 8])] = 23      # 林地 → 雪林地
    fw[winter & ~np.isin(f, [6, 7, 8, 20])] = 21 # 其余 → 雪原
    fw[land & (t_cold < DEEP_SNOW_TC)] = 22      # 极寒 → 深雪
    fw[land & (t_warm < 5)] = 22                 # 终年冰冻 → 深雪

    # ══ 攻城战底图 ══════════════════════════════════════
    s = np.zeros((H, W), dtype=np.uint8)

    def puts(mask, code):
        m = land & (s == 0) & mask
        s[m] = code

    puts(t_warm < 5, 7)                                            # 终年雪原城
    puts(dark & (precip >= 300), 5)                                # 黑土/水稻土城
    puts(marsh_box & (precip > 700), 5)                            # 沼泽区城同样深色
    puts((t_cold > 0) & (precip > 800) & (np.abs(lat) < 35), 4)    # 红土城
    # 极旱界限 200mm（Köppen 的 BW 量级）。150 太严——巴格达 153mm
    # 明明是两河绿洲，却掉进半干旱档。
    puts(precip < 200, 1)                                          # 极旱绿洲城
    puts(precip < 300, 2)                                          # 半干旱城
    puts(elev > 3200, 2)                                           # 高原河谷（土偏黄少草）
    puts(loess_box & (precip < 800), 2)                            # 黄土城（黄土高原等黄土带）
    puts(precip < 500, 6)                                          # 草原城
    # 🔴 地中海气候（冬雨夏干）：土是石灰岩风化的红棕土 terra rossa，
    #    跟常年湿润的温带褐土完全两回事。判据看**降水的季节分配**而不是总量——
    #    罗马 760mm / 不莱梅 679mm 总量相近，但季节性 41 vs 16，土色差很远。
    #    曾漏掉这条，整个地中海沿岸（非斯、底比斯、罗马、雅典）全判成温带褐土。
    puts((p_seas > 35) & (t_cold > 0) & (t_cold < 12) & (np.abs(lat) > 28) & (np.abs(lat) < 48), 4)
    # 中高原（1500~3200m）半湿润：火山灰土/高原褐土，色偏黄暗（墨西哥高原、安纳托利亚）
    puts((elev > 1500) & (precip < 900), 2)
    # 极端季风冲积平原（季节性 >100）：印度河/恒河的浅黄冲积土
    puts(p_seas > 100, 2)
    puts(land, 3)                                                  # 温带城

    sw = s.copy()
    sw[land & (t_cold < WINTER_SNOW_TC)] = 7                       # 冬季长期积雪 → 雪地地基

    # 冬季状态标志（B 通道）
    wflag = np.zeros((H, W), dtype=np.uint8)
    snowy = land & (t_cold < WINTER_SNOW_TC)
    wflag[snowy] = 1                                  # 雪地
    wflag[snowy & np.isin(f, [6, 7, 8])] = 3          # 林区 → 雪林地
    wflag[land & ((t_cold < DEEP_SNOW_TC) | (t_warm < 5))] = 2   # 极寒 → 深雪
    # 4 = 零星残雪：会下雪但存不住，底图不换、只在上面铺少量雪斑
    wflag[land & (t_cold >= WINTER_SNOW_TC) & (t_cold < SPARSE_SNOW_TC)] = 4

    # 内陆温带极旱雨影盆地（塔里木、吐鲁番—哈密、罗布泊、河西西段与巴丹吉林—乌兰布和沙漠）：
    # 年降水量仅 7~50mm，冬季极干，存不住连续积雪原，统一降为 4（零星残雪/底图保持沙漠戈壁）
    in_tarim = (lat >= 36.5) & (lat < 42.3) & (lng >= 75.5) & (lng <= 89.2) & (s == 1) & (f != 13)
    in_turpan_hami_hexi_west = (lat >= 38.6) & (lat < 43.25) & (lng >= 88.5) & (lng <= 101.5) & ((s == 1) | np.isin(f, [9, 10, 11, 12])) & (f != 13)
    in_hexi_badain = (lat >= 38.5) & (lat < 42.6) & (lng > 101.5) & (lng <= 106.6) & (s == 1) & np.isin(f, [9, 10, 11])
    hyper_arid_rain_shadow = land & (s != 7) & (f != 13) & (in_tarim | in_turpan_hami_hexi_west | in_hexi_badain)
    wflag[hyper_arid_rain_shadow & (wflag > 0)] = 4
    # 5 = 偶尔飘雪：冬天以雨为主，一年也下几场雪（马德里、巴黎、长沙）。只有天气用，地面按不积雪
    wflag[land & (wflag == 0) & (t_cold >= SPARSE_SNOW_TC) & (t_cold < RARE_SNOW_TC)] = 5

    rgb = np.zeros((H, W, 3), dtype=np.uint8)
    rgb[:, :, 0] = s        # 攻城战（非冬季）
    rgb[:, :, 1] = f        # 野战（非冬季）
    rgb[:, :, 2] = wflag    # 冬季状态标志
    OUT.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgb, mode="RGB").save(OUT / "world-base.png", optimize=True)

    (OUT / "world-base.json").write_text(json.dumps({
        "note": "任意经纬度 → 底图查找图。R=攻城战(非冬) G=野战(非冬) B=冬季状态(0无雪/1雪地/2深雪/3雪林/4零星残雪/5偶尔飘雪)。"
                "⚠ 数据不能放 alpha 通道——canvas getImageData 的 alpha 预乘会毁掉 RGB。"
                "经纬度→像素：x=(lng+180)/360*2160, y=(90-lat)/180*1080。"
                "数据源 WorldClim v2.1 (CC BY 4.0)。",
        "width": W, "height": H,
        "siege": [{"code": c, "tile": t, "name": n, "use": u} for c, t, n, u in SIEGE],
        "field": [{"code": c, "tile": t, "name": n, "use": u} for c, t, n, u in FIELD],
        "winterSnowThresholdC": WINTER_SNOW_TC,
        "deepSnowThresholdC": DEEP_SNOW_TC,
    }, ensure_ascii=False, indent=1), encoding="utf-8")

    total = int(land.sum())
    print(f"陆地格 {total}\n")
    print("野战底图：")
    print(f"  {'编号':<4}{'名称':<16}{'夏季':>8}{'冬季':>8}   {'用在哪'}")
    for c, t, n, u in FIELD:
        a = int((f == c).sum()); b = int((fw == c).sum())
        if a == 0 and b == 0:
            print(f"  {c:<4}{n:<16}{'—':>8}{'—':>8}   ⚠ 未使用   {u}")
        else:
            print(f"  {c:<4}{n:<16}{100.0*a/total:>7.2f}%{100.0*b/total:>7.2f}%   {u}")
    print(f"\n攻城战底图：")
    print(f"  {'编号':<4}{'名称':<16}{'非冬季':>8}{'冬季':>8}")
    for c, t, n, u in SIEGE:
        a = int((s == c).sum()); b = int((sw == c).sum())
        print(f"  {c:<4}{n:<16}{100.0*a/total:>7.2f}%{100.0*b/total:>7.2f}%")
    print(f"\n未覆盖陆地格：野战 {int((land&(f==0)).sum())}  攻城 {int((land&(s==0)).sum())}")
    kb = (OUT / 'world-base.png').stat().st_size // 1024
    print(f"→ {OUT/'world-base.png'}  ({kb} KB)")


if __name__ == "__main__":
    main()
