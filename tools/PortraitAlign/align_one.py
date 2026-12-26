"""
单张立绘的头部和腰部测量：给一张图，量出眼睛、下巴、胯部的高低（左右不测）。只读，不写任何数据。
供 F2「对齐头部」按钮调用（tools/portrait-api.ts 的 /api/portrait-head-measure 启动本脚本）。
缩放和位移怎么算，只在 src/config/portraitAutoFit.ts 的 computePortraitHeadAlign 一处。

🔴 2026-12-26 主人：只许一张一张来，不许做成全库批量。

用法:
    python align_one.py <图片绝对路径>
输出（stdout 一行 JSON，坐标都是占图宽、图高的比例）:
    {"ok":true,"eyeY":0.257,"faceH":0.11,"waistY":0.77,"waistScore":0.74,"bottomY":1.0}
    {"ok":false,"reason":"未检测到人脸"}

模型（都在 models/）:
    face_detection_yunet_2023mar.onnx     眼、嘴
    rtmpose_m_halpe26_256x192.onnx        胯部。53MB，不进 git；丢了从这里下载，解压出 end2end.onnx 改名：
    https://download.openmmlab.com/mmpose/v1/projects/rtmposev1/onnx_sdk/rtmpose-m_simcc-body7_pt-body7-halpe26_700e-256x192-4d3e73dd_20230605.zip
"""
import json
import os
import sys

import numpy as np
import cv2

# 与 detect.py 同目录
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from detect import detect_face   # noqa: E402

POSE_MODEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models", "rtmpose_m_halpe26_256x192.onnx")
PELVIS = 19                       # Halpe26 关键点序号
POSE_W, POSE_H = 192, 256
POSE_PAD = 1.1                    # 四周留一点边，贴边的身体认得更准


def body_points(img):
    """RTMPose 人体关键点，返回 26 行 (x, y, 置信度)，x、y 占图宽、图高的比例。"""
    import onnxruntime as ort
    H, W = img.shape[:2]
    alpha = img[:, :, 3:4].astype(np.float32) / 255.0
    rgb = (img[:, :, :3].astype(np.float32) * alpha + 128.0 * (1 - alpha))
    s = POSE_H / (max(H, W * POSE_H / POSE_W) * POSE_PAD)
    tx, ty = POSE_W / 2 - W / 2 * s, POSE_H / 2 - H / 2 * s
    x = cv2.warpAffine(rgb, np.array([[s, 0, tx], [0, s, ty]], np.float32), (POSE_W, POSE_H),
                       flags=cv2.INTER_AREA, borderValue=(128, 128, 128))[:, :, ::-1]
    x = (x - [123.675, 116.28, 103.53]) / [58.395, 57.12, 57.375]
    sess = ort.InferenceSession(POSE_MODEL, providers=["CPUExecutionProvider"])
    px, py = sess.run(None, {sess.get_inputs()[0].name: x.transpose(2, 0, 1)[None].astype(np.float32)})
    # 输出是横、竖两条概率曲线，精度为半个像素
    return np.stack([
        (px[0].argmax(1) / 2 - tx) / s / W,
        (py[0].argmax(1) / 2 - ty) / s / H,
        np.minimum(px[0].max(1), py[0].max(1)),
    ], axis=1)


def measure(path):
    if not os.path.exists(path):
        return {"ok": False, "reason": "文件不存在"}
    if not os.path.exists(POSE_MODEL):
        return {"ok": False, "reason": "缺少人体识别模型，下载地址见 align_one.py 开头"}
    img = cv2.imdecode(np.fromfile(path, np.uint8), cv2.IMREAD_UNCHANGED)
    if img is None or img.ndim != 3 or img.shape[2] != 4:
        return {"ok": False, "reason": "图片没有透明底"}
    r = detect_face(path)
    if r is None:
        return {"ok": False, "reason": "未检测到人脸"}

    eye_y = float(r["eye_mid"][1])
    mouth_y = float((r["mouthR"][1] + r["mouthL"][1]) / 2)
    # 眼→下巴 = 1.8 × 眼→嘴（嘴下方 0.8 倍"眼→嘴"距离外推下巴，见 metric_head.py）
    face_h = 1.8 * (mouth_y - eye_y)
    if face_h <= 1e-4:
        return {"ok": False, "reason": "眼嘴距离异常，无法度量"}

    kp = body_points(img)
    rows = np.where((img[:, :, 3] > 40).sum(axis=1) >= 3)[0]
    return {
        "ok": True,
        "eyeY": round(eye_y, 5),
        "faceH": round(face_h, 5),
        "waistY": round(float(kp[PELVIS, 1]), 5),
        "waistScore": round(float(kp[PELVIS, 2]), 3),
        "bottomY": round(float(rows[-1] + 1) / img.shape[0], 5),
    }


def main():
    # 输出只用 ASCII 转义：Windows 管道默认不是 UTF-8，直接写中文会乱码
    if len(sys.argv) < 2:
        print(json.dumps({"ok": False, "reason": "缺少图片路径"}))
        return
    print(json.dumps(measure(sys.argv[1])))


if __name__ == "__main__":
    main()
