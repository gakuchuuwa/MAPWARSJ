#!/usr/bin/env python3
"""
把「Rome at War」模组的 UHD（_x2）兵模精缩转成游戏用的全套标准 x1 动作：
public/SUCAI/ROMEMOD_<名>/{idle,move,attack,death}_{0-7}.png
＋ 同名 .pc.png（玩家色遮罩）＋ _meta.json（帧框与脚底）。格式与其余 DE 兵模相同，见 docs/士兵素材-帝国决定.md。

用法：py tools/import-rome-mod-units.py <模组 x2 graphics 目录> <兵名,兵名,...> [待命时长.json]
  模组原文件不在工作区里，在本地 Git 历史中：
    git ls-tree -r c0343df54a "downloads/Rome-at-War/Rome_at_War_UHD_Graphics.1/Rome at War UHD Graphics/resources/_common/drs/graphics/"
  取出其中 u_*_x2.sld / u_*_x2.smx 放进一个目录即可。
  从 x2 原图经预乘 Alpha Lanczos 缩回标准 x1，并对人物本体做 DE 风格明暗对齐与轻度锐化（零额外内存开销）。
模组素材是别人做的，只在本机用：ROMEMOD_ 前缀已写进 .vercelignore 与 tools/github_mirror.cjs，不上线、不推公开仓库。
"""
import json
import os
import re
import runpy
import struct
import sys
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
# 游戏 8 向 → DE 16 向里的第几向
DIRS = [14, 0, 2, 4, 6, 8, 10, 12]
ACTIONS = {'idle': 'idle', 'move': 'walk', 'attack': 'attack', 'death': 'death'}

@lru_cache(None)
def de():
    return runpy.run_path(str(ROOT / 'tools/de-campaign-build.py'))


@lru_cache(None)
def palette(key):
    """key＝调色板文件名，或 smx 帧头里的调色板编号"""
    folder = de()['DE_ROOT'] / 'palettes'
    if isinstance(key, int):
        conf = (folder / 'palettes.conf').read_text().splitlines()
        key = next(l.split(',', 1)[1].strip() for l in conf if l.startswith(f'{key},'))
    return np.array([[*map(int, l.split()[:3])] for l in (folder / key).read_text().splitlines()[3:] if l.strip()], np.uint8)


def smx_frames(path, keep=None):
    """逐帧给出 [(rgba, 遮罩, 左, 上)]：先阴影后主图，坐标相对脚底。keep 指定要解码的帧索引集合。"""
    data = path.read_bytes()
    assert data[:4] == b'SMPX', path
    count, = struct.unpack_from('<H', data, 6)
    off = 32
    for idx in range(count):
        flags, pal_id, _ = struct.unpack_from('<BBI', data, off)
        off += 6
        decode = keep is None or idx in keep
        layers = {}
        for bit in (1, 2, 4):
            if not flags & bit:
                continue
            w, h, hx, hy = struct.unpack_from('<HHhh', data, off)
            edges = off + 16
            p = edges + 4 * h
            cmd_n, = struct.unpack_from('<I', data, p)
            col_n = struct.unpack_from('<I', data, p + 4)[0] if bit == 1 else 0
            cmds = p + (8 if bit == 1 else 4)
            cols = cmds + cmd_n
            off = cols + col_n
            if decode and bit != 4 and w and h:
                table = palette(pal_id) if bit == 1 else None
                layers[bit] = (*smx_layer(data, w, h, edges, cmds, cols, table, flags & 8), -hx, -hy)
        yield [layers[b] for b in (2, 1) if b in layers] if decode else None


def smx_layer(data, w, h, edges, ci, cols, table, packed):
    px = np.zeros((h, w, 4), np.uint8)
    mask = np.zeros((h, w), np.uint8)
    player = palette('playercolor_red.pal')
    k = 0
    for y in range(h):
        x, right = struct.unpack_from('<HH', data, edges + 4 * y)
        if x == 0xffff or right == 0xffff:
            continue
        while True:
            c = data[ci]
            ci += 1
            op, n = c & 3, (c >> 2) + 1
            if op == 3:
                break
            if op == 0:
                x += n
                continue
            for _ in range(n):
                if table is None:                       # 阴影：命令流里直接是浓度
                    px[y, x, 3] = data[ci]
                    ci += 1
                else:
                    if packed:
                        p, odd = cols + (k // 2) * 5, k & 1
                        if odd:
                            idx, sec = (data[p + 1] >> 2) | ((data[p + 2] & 3) << 6), (data[p + 2] >> 2) & 3
                        else:
                            idx, sec = data[p], data[p + 1] & 3
                    else:
                        p, n4 = cols + (k // 4) * 5, k & 3
                        idx, sec = data[p + n4], (data[p + 4] >> (n4 * 2)) & 3
                    if op == 2:                         # 玩家色：主图存灰度，染色时亮度乘 2.2 还原（MaskTintPixels）
                        v = round(int(player[idx].max()) / 2.2)
                        px[y, x] = (v, v, v, 255)
                        mask[y, x] = 255
                    else:
                        px[y, x] = (*table[idx + 256 * sec], 255)
                    k += 1
                x += 1
    # 模组作者抠图留下的洋红毛边：红、蓝同时高出绿的那一截去掉
    rgb = px[..., :3].astype(int)
    spill = np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1]
    spill[(spill < 12) | (mask > 0)] = 0
    px[..., 0] -= spill.astype(np.uint8)
    px[..., 2] -= spill.astype(np.uint8)
    return px, mask


def sld_frames(path, keep=None):
    r = de()['SldFile'](path)
    for i in range(len(r.frames)):
        hx, hy, main, shadow, color = r.frame(i)
        r.done.clear()
        if keep is not None and i not in keep:
            yield None
            continue
        out = []
        if shadow:
            a, w, h, x, y = shadow
            px = np.zeros((h, w, 4), np.uint8)
            px[..., 3] = np.frombuffer(bytes(a), np.uint8).reshape(h, w)
            out.append((px, np.zeros((h, w), np.uint8), x - hx, y - hy))
        if main:
            b, w, h, x, y = main
            px = np.frombuffer(bytes(b), np.uint8).reshape(h, w, 4).copy()
            m = np.frombuffer(bytes(color[0]), np.uint8).reshape(h, w).copy() if color else np.zeros((h, w), np.uint8)
            m[px[..., 3] == 0] = 0
            out.append((px, m, x - hx, y - hy))
        yield out


def frame_count(path):
    if path.suffix == '.smx':
        return struct.unpack_from('<H', path.read_bytes(), 6)[0]
    return len(de()['SldFile'](path).frames)


def downsample_frame(layers, x0, y0, fw2, fh2, is_smx):
    """把单帧 x2（阴影＋主图）做预乘 Alpha Lanczos 缩回 x1，并对齐 DE 光影反差与轻度锐化。"""
    canvas = Image.new('RGBA', (fw2, fh2), (0, 0, 0, 0))
    mask2 = np.zeros((fh2, fw2), np.uint8)
    for px, m, x, y in layers:
        layer_im = Image.fromarray(px)
        canvas.alpha_composite(layer_im, (x - x0, y - y0))
        if m.any():
            ys, xs = np.nonzero(px[..., 3] > 0)
            mask2[ys + y - y0, xs + x - x0] = m[ys, xs]

    fw, fh = fw2 // 2, fh2 // 2
    arr2 = np.array(canvas, dtype=np.float32)
    a2 = arr2[..., 3:4] / 255.0
    pm2 = arr2.copy()
    pm2[..., :3] *= a2

    pm1 = np.array(
        Image.fromarray(np.clip(pm2, 0, 255).astype(np.uint8)).resize((fw, fh), Image.LANCZOS),
        dtype=np.float32,
    )
    a1 = pm1[..., 3:4] / 255.0
    rgb1 = np.where(a1 > 0.01, np.clip(pm1[..., :3] / np.maximum(a1, 1e-5), 0, 255), 0.0)
    a_u8 = np.clip(pm1[..., 3], 0, 255).astype(np.uint8)

    m1 = np.array(Image.fromarray(mask2).resize((fw, fh), Image.LANCZOS))
    m1[a_u8 <= 16] = 0

    # 仅对人物本体（非脚底阴影、非半透明边缘）做 DE 风格明暗对齐与轻度锐化
    is_solid = a_u8 > 180
    is_body = is_solid & (m1 < 128)
    is_pc = is_solid & (m1 >= 128)

    rgb_n = rgb1 / 255.0
    out_rgb = rgb1.copy()
    if is_body.any():
        out_rgb[is_body] = np.clip(np.power(np.clip(rgb_n[is_body], 0.0, 1.0), 1.12) * 1.05 * 255.0, 0, 255)
    if is_pc.any():
        if is_smx:
            # SMX 256色调色板玩家色暗部偏浅、高光截断在 116：压深阴影褶皱、保留亮部
            out_rgb[is_pc] = np.clip(np.power(np.clip(rgb_n[is_pc] / 0.46, 0.0, 1.0), 1.32) * 0.46 * 255.0, 0, 255)
        else:
            out_rgb[is_pc] = np.clip(np.power(np.clip(rgb_n[is_pc], 0.0, 1.0), 1.08) * 1.02 * 255.0, 0, 255)

    out_u8 = out_rgb.astype(np.uint8)
    sharp_u8 = np.array(Image.fromarray(out_u8).filter(ImageFilter.UnsharpMask(radius=0.85, percent=85, threshold=5)))
    final_px = np.zeros((fh, fw, 4), np.uint8)
    final_px[..., :3] = np.where(is_solid[..., None], sharp_u8, out_u8)
    final_px[..., 3] = a_u8
    return final_px, m1


def convert(job):
    unit, action, path = job
    path = Path(path)
    is_smx = path.suffix == '.smx'
    total = frame_count(path)
    fpc = total // 16                                   # 16 向全存；个别文件末尾多一帧空的
    keep = {angle * fpc + f for angle in DIRS for f in range(fpc)}
    frames = list((smx_frames if is_smx else sld_frames)(path, keep=keep))
    out = ROOT / 'public/SUCAI' / f'ROMEMOD_{unit.upper()}'
    out.mkdir(parents=True, exist_ok=True)
    dirs = {}
    for d, angle in enumerate(DIRS):
        seq = frames[angle * fpc:(angle + 1) * fpc]
        box = []
        for layers in seq:
            for px, _, x, y in layers:
                ys, xs = np.nonzero(px[..., 3] > 0)
                if len(xs):
                    box.append((x + xs.min(), y + ys.min(), x + xs.max() + 1, y + ys.max() + 1))
        # 偶数对齐 x2 帧框，缩回 x1 时 hotspot 严格落在整数像素上，帧间零抖动
        x0 = (int(min(b[0] for b in box)) // 2) * 2
        y0 = (int(min(b[1] for b in box)) // 2) * 2
        x1 = ((int(max(b[2] for b in box)) + 1) // 2) * 2
        y1 = ((int(max(b[3] for b in box)) + 1) // 2) * 2
        fw2, fh2 = x1 - x0, y1 - y0
        fw, fh = fw2 // 2, fh2 // 2
        sheet = np.zeros((fh, fw * fpc, 4), np.uint8)
        mask = np.zeros((fh, fw * fpc, 4), np.uint8)
        for f, layers in enumerate(seq):
            px1, m1 = downsample_frame(layers, x0, y0, fw2, fh2, is_smx)
            sheet[:, f * fw:(f + 1) * fw] = px1
            has_m = m1 > 0
            mask[:, f * fw:(f + 1) * fw, :3][has_m] = 255
            mask[:, f * fw:(f + 1) * fw, 3] = m1
        Image.fromarray(sheet).save(out / f'{action}_{d}.png', optimize=True)
        Image.fromarray(mask).save(out / f'{action}_{d}.pc.png', optimize=True)
        dirs[str(d)] = dict(fw=fw, fh=fh, hx=-x0 // 2, hy=-y0 // 2)
    return unit, action, dict(frames=fpc, dirs=dirs)


def main():
    src, units = Path(sys.argv[1]), sys.argv[2].split(',')
    files = {p.name.lower(): p for p in src.iterdir()}
    dur = json.loads(Path(sys.argv[3]).read_text()) if len(sys.argv) > 3 else {}   # 待命一轮几秒（模组数据文件）
    jobs = []
    for u in units:
        for a, word in ACTIONS.items():
            hit = [p for n, p in sorted(files.items()) if re.fullmatch(rf'u_(arc|cav|inf)_{u}_{word}a?_x2\.(sld|smx)', n)]
            assert hit, f'{u} 缺 x2 {word}'
            jobs.append((u, a, str(hit[0])))
    metas = {}
    workers = min(8, os.cpu_count() or 6)
    with ProcessPoolExecutor(workers) as ex:
        for u, a, m in ex.map(convert, jobs):
            if a == 'idle':
                m['dur'] = dur.get(u, 3)
            metas.setdefault(u, {'source': 'Rome at War mod (x2->x1)'})[a] = m
    for u, m in metas.items():
        (ROOT / 'public/SUCAI' / f'ROMEMOD_{u.upper()}' / '_meta.json').write_text(json.dumps(m))
        print(u, {a: v['frames'] for a, v in m.items() if a in ACTIONS})


if __name__ == '__main__':
    main()
