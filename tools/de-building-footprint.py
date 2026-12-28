"""
从 DE 本体 dat 导出建筑真实占地格数 → src/data/battlefield/deBuildingFootprint.ts（地图编辑器对齐格子用）。
对应关系：SUCAI_BUILDING/<目录>/_meta.json 的 sld_source ＝ dat 里某个图像的 file_name（去掉 _x1/_x2）；
         用到这个图像（站立/受损/死亡图及其拼件 deltas）的建筑，collision_size（半径，格）×2 ＝ 占地格数。
用法：py tools/de-building-footprint.py
"""
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

from genieutils.datfile import DatFile

DAT = r"C:\Program Files (x86)\Steam\steamapps\common\AoE2DE\resources\_common\dat\empires2_x2_p1.dat"
SUCAI = Path("public/SUCAI_BUILDING")
OUT = Path("src/data/battlefield/deBuildingFootprint.ts")

# sld_source 可能带帧号或「+ 拼件」（如 "b_afri_gate_stone_ne_closed + b_afri_gate_stone_corner"）：取主件名
norm = lambda s: re.sub(r"_x[12]$", "", re.split(r"[ +]", (s or "").strip().lower())[0].removesuffix(".sld"))

d = DatFile.parse(DAT)
by_file = defaultdict(Counter)   # 图像名 → Counter[(格x, 格y)]
by_scen = defaultdict(Counter)   # 场景摆件没有建筑类型，只按自己的站立图匹配


def graphic_ids(gid, seen):
    if gid is None or gid < 0 or gid in seen or gid >= len(d.graphics) or not d.graphics[gid]:
        return
    seen.add(gid)
    for dl in d.graphics[gid].deltas or []:
        graphic_ids(dl.graphic_id, seen)


for civ in d.civs:
    for u in civ.units:
        if not u or u.type not in (10, 80):
            continue
        size = (max(1, round(u.collision_size_x * 2)), max(1, round(u.collision_size_y * 2)))
        if u.type == 10:
            if u.collision_size_x > 0 and u.collision_size_y > 0:
                for gid in u.standing_graphic:
                    if gid is not None and 0 <= gid < len(d.graphics) and d.graphics[gid]:
                        by_scen[norm(d.graphics[gid].file_name)][size] += 1
            continue
        ids = set()
        for gid in list(u.standing_graphic) + [u.dying_graphic, u.undead_graphic] + [dg.graphic_id for dg in (u.damage_graphics or [])]:
            graphic_ids(gid, ids)
        for gid in ids:
            by_file[norm(d.graphics[gid].file_name)][size] += 1

found, miss = {}, []
for folder in sorted(p.name for p in SUCAI.iterdir() if p.is_dir()):
    meta = SUCAI / folder / "_meta.json"
    sld = norm(json.loads(meta.read_text(encoding="utf-8")).get("sld_source")) if meta.exists() else ""
    hit = by_file.get(sld) if sld else None
    if not hit and sld and folder.startswith("SCEN_"):
        hit = by_scen.get(sld)
    if not hit:   # 废墟/残骸/破损档与原建筑同占地：按去掉后缀的原建筑查
        base = re.sub(r"_(RUBBLE|DESTR|DAMAGED)$", "", folder)
        bm = SUCAI / base / "_meta.json"
        if base != folder and bm.exists():
            bsld = norm(json.loads(bm.read_text(encoding="utf-8")).get("sld_source"))
            hit = by_file.get(bsld) if bsld else None
    if not hit:
        miss.append(folder)
        continue
    nx, ny = hit.most_common(1)[0][0]
    # 城门素材＝门体 + 两头门墩拼成一张（sld_source 带「+ …corner」）：dat 里门体单位只算中间 2 格，两头各再占 1 格
    raw = json.loads(meta.read_text(encoding="utf-8")).get("sld_source", "") if meta.exists() else ""
    if "+" in raw and "corner" in raw:
        nx, ny = (nx + 2, ny) if nx >= ny else (nx, ny + 2)
    found[folder] = (nx, ny)

# 仍找不到的（本项目自建风格如 HUGUANG_CASTLE_AGE3）：同类建筑（去掉风格前缀）在 DE 里的多数占地
kind = lambda f: re.sub(r"^[A-Z0-9]+_", "", f)
by_kind = defaultdict(Counter)
for f, v in found.items():
    by_kind[kind(f)][v] += 1
still = []
for f in miss:
    own = json.loads((SUCAI / f / "_meta.json").read_text(encoding="utf-8")).get("footprint") if (SUCAI / f / "_meta.json").exists() else None
    if own:   # 模组单件地标自带占地
        found[f] = tuple(own)
        continue
    if by_kind.get(kind(f)):
        found[f] = by_kind[kind(f)].most_common(1)[0][0]
    else:
        still.append(f)
miss = still
rows = [f"  {json.dumps(f)}: [{v[0]}, {v[1]}]," for f, v in sorted(found.items())]

OUT.write_text(
    "/**\n"
    " * DE 建筑真实占地格数 [x, y]（地图编辑器「对齐格子」用），键＝public/SUCAI_BUILDING 目录名。\n"
    " * 🔴 自动生成：py tools/de-building-footprint.py（取 DE 本体 empires2_x2_p1.dat 的 collision_size×2），勿手改。\n"
    f" * 本表 {len(rows)} 条；{len(miss)} 个素材在 dat 里找不到对应建筑（编辑器按图宽估）。\n"
    " */\n"
    "export const DE_BUILDING_FOOTPRINT: Record<string, [number, number]> = {\n" + "\n".join(rows) + "\n};\n",
    encoding="utf-8",
)
print("写入", len(rows), "条；找不到", len(miss), "个：", miss)
