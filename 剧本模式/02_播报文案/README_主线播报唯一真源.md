# 主线播报：唯一真源（2026-11-20 · A1·B2·C1）

> 给日后 AI / 协作者：**不要再平行维护多套正文。**

## 改播报改哪里

| 要改什么 | 改哪个文件 | 然后 |
|---|---|---|
| 战略 / 战术 / 年份 / 季节 / 坐标 | **引擎全库** `01_事件与故事/战争事件编年史_全二十四卷_…引擎全库.json` | `npx tsx --import ./tools/sim-preload.mjs tools/chronicle/import-mainline.mts` |
| 随行、from、route、胜负、兵力 | `src/data/chronicle/ChronicleDirectorScript.ts` | 同上 import |
| 屏数 / 挂点 | 引擎全库各场的「战略锚点」字段（屏数＝挂点数）；每屏 89–144 字含标点，由 import 门禁检查 | 同上 import |
| 公历决战日 | `编年史主线1022场_史实日期表_2026-11-16.json`（只存史实日期，不存秒数与字数） | 同上 import |

## 禁手改（只读产物）

- `src/data/chronicle/ChronicleMainline.generated.ts`
- `战争编年史_主线61章_定稿_2026-11-17.json`（B2：由 import 自动导出的审读快照）

## 写入链（唯一）

`GG 增量补丁 JSON → CC 写入引擎全库 → import-mainline → generated + 61章定稿快照`

已废止：七幕全量交付经 `merge-61-chapters` 回写正文；人工手改定稿；以连读本 / 旧 63 章为入库依据。

## 不是游戏真源

- `01_事件与故事/战争编年史_主线全卷连读本_*` → 通读长文，头已声明「非游戏真源·通读用」。

## 统计预期差

- `evt_2517` 天京之战：generated 末场 `tactical` 会多一段全书收官播报（import 故意追加），**不是漂移 bug**。
