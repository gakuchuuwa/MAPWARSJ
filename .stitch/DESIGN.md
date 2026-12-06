---
name: MAPWAR Imperial Lacquer
colors:
  surface: '#14100c'
  surface-dim: '#0c0907'
  surface-bright: '#261f18'
  surface-container-lowest: '#080605'
  surface-container-low: '#120e0a'
  surface-container: '#1b1510'
  surface-container-high: '#251d16'
  surface-container-highest: '#32281e'
  on-surface: '#f5e6c8'
  on-surface-variant: '#ba9e7b'
  inverse-surface: '#f5e6c8'
  inverse-on-surface: '#14100c'
  outline: '#d4af37'
  outline-variant: '#6b5634'
  surface-tint: '#e8c77e'
  primary: '#e8c77e'
  on-primary: '#1a1206'
  primary-container: '#4a3210'
  on-primary-container: '#ffe8a8'
  inverse-primary: '#8f5a0a'
  secondary: '#52b2cc'
  on-secondary: '#061a24'
  secondary-container: '#133246'
  on-secondary-container: '#d2ecfa'
  tertiary: '#9c302f'
  on-tertiary: '#fff2ec'
  tertiary-container: '#5c1818'
  on-tertiary-container: '#ffd9d6'
  error: '#ef5350'
  on-error: '#2a0606'
  error-container: '#4a1212'
  on-error-container: '#ffd6d2'
  primary-fixed: '#ffe8a8'
  primary-fixed-dim: '#d4af37'
  on-primary-fixed: '#1c1305'
  on-primary-fixed-variant: '#543b12'
  secondary-fixed: '#cdeeff'
  secondary-fixed-dim: '#5a9aaa'
  on-secondary-fixed: '#071e2b'
  on-secondary-fixed-variant: '#19465c'
  tertiary-fixed: '#ffd9d6'
  tertiary-fixed-dim: '#c94a48'
  on-tertiary-fixed: '#2e0808'
  on-tertiary-fixed-variant: '#681b1d'
  background: '#14100c'
  on-background: '#f5e6c8'
  surface-variant: '#2b231b'
typography:
  display-lg:
    fontFamily: Noto Serif SC
    fontSize: 34px
    fontWeight: '900'
    lineHeight: 40px
    letterSpacing: 0.16em
  headline-md:
    fontFamily: Noto Serif SC
    fontSize: 17px
    fontWeight: '900'
    lineHeight: 22px
    letterSpacing: 0.1em
  body-base:
    fontFamily: Noto Serif SC
    fontSize: 13px
    fontWeight: '700'
    lineHeight: 18px
    letterSpacing: 0.04em
  body-bold:
    fontFamily: Noto Serif SC
    fontSize: 14px
    fontWeight: '900'
    lineHeight: 18px
    letterSpacing: 0.05em
  label-caps:
    fontFamily: Noto Serif SC
    fontSize: 11px
    fontWeight: '800'
    lineHeight: 14px
    letterSpacing: 0.08em
  stat-lg:
    fontFamily: JetBrains Mono
    fontSize: 16px
    fontWeight: '900'
    lineHeight: 20px
    letterSpacing: 0.02em
rounded:
  sm: 3px
  DEFAULT: 5px
  md: 6px
  lg: 8px
  xl: 10px
  full: 9999px
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  md: 12px
  lg: 18px
  xl: 24px
  gutter: 12px
  margin-mobile: 12px
  margin-desktop: 24px
---

# Design System: MAPWAR Imperial Lacquer (黑金玄漆 · 古典史诗战局系统)

## 1. Visual Theme & Atmosphere

MAPWAR 的界面视觉植根于《帝国时代 2：决定版》（Age of Empires II: DE）与《全面战争》系列的古典军事沙盘美学，以**「黑金玄漆（Black-Gold Lacquer）＋ 青铜铭牌 ＋ 朱砂官印」**为核心母体。所有 HUD 均悬浮于高细节的真实地形晕渲沙盘或等距视角千人战场之上，因此界面底板采用高不透明度的乌木玄漆渐变（`#1b1510` 至 `#0c0907`）配合克制的内发光细金边，确保战报文字与实时兵力在黄土、雪原、草甸与海面之上始终锋利可读，绝不出现浅白网页贴纸感或廉价霓虹发光。

整体布局遵循**「观影核心庄重居中、操控调试退边内敛」**的史诗纪录片原则。战役纪年、攻守兵力消长、名将铭牌与战策印章占据视觉重心，赋予历史事件录屏厚重的编年史仪式感；倍速、视角缩放、指令热键等交互控件则统一收束为低噪点的暗金微雕槽位，既保留即时操控手感，又不抢夺古战场的画面呼吸感。

## 2. Color Palette & Roles

### Primary Foundation (玄漆与青铜基底)
- **Obsidian Lacquer (`#14100c`)** — 主面板深层玄漆底色，阻隔底层复杂地形噪点。
- **Smoked Bronze Surface (`#1f1812` → `#0d0a07`)** — 顶栏冠冕、底部战局指挥台与军团牌的标准线性渐变基底。
- **Gilded Hairline (`#d4af37` / `rgba(218, 184, 118, 0.52)`)** — 面板外框细金线，搭配顶沿微弱象牙内高光（`rgba(255, 235, 175, 0.18)`）塑造金属倒角厚度。

### Accent & Interactive (攻守阵营与朱砂主交互)
- **Attacker Amber-Crimson (`#b84214` → `#f7b432`)** — 攻方阵营主色（鎏金赤火），用于攻方兵力条、集气槽与攻势徽章。
- **Defender Iron-Jade (`#1c4b64` → `#52b2cc`)** — 守方阵营主色（寒铁苍青），用于守方兵力条、集气槽与守御徽章。
- **Cinnabar Seal (`#9c302f` → `#681b1d`)** — 朱砂官印色，专用于「名将」竖印、攻城战型章与核心警示按钮。

### Typography & Text Hierarchy (古籍金石字阶)
- **Imperial Gold Gradient (`#fffbe0` → `#ffdf73` → `#d4951a`)** — 战役主标题与胜负定格大字的金属渐变字色。
- **Ivory Parchment (`#f5e6c8`)** — 一级正文、武将尊名、军团番号。
- **Aged Bronze (`#ba9e7b`)** — 次级说明、属性前缀标签、快捷键提示。

### Functional States (六计与科技兵符色)
- **Forge Copper (`#e07a38`)** — 冶铸近战类军事科技顶边与数值高亮。
- **Steel Frost (`#6eb8e8`)** — 步兵甲胄与水战类科技高亮。
- **Barding Amethyst (`#c28ef0`)** — 骑兵马铠类科技高亮。
- **Fletching Jade (`#5cd69d`)** — 弓矢骑射与野战类科技高亮。

## 3. Typography Rules

### Hierarchy & Weights
- **主字体（`Noto Serif SC`, `Songti SC`, `Cinzel`）**：全界面统一采用高字重（`700` / `900`）衬线体，呼应史书刊刻与金石碑铭质感；严禁混入无衬线白底表格字。
- **数值字体（`JetBrains Mono` / `tabular-nums`）**：所有实时跳动的兵力（`3.01万`）、倒计时（`8:09`）、缩放比例与战力倍率一律启用等宽数字（`font-variant-numeric: tabular-nums`），杜绝数字变化引发横条抖动。

### Spacing Principles
- 战役纪年标题保持 `2px–4px` 字距拉开史诗感；紧凑兵符徽章字距控制在 `0.3px–0.8px`，一律单行不折行（`white-space: nowrap`）。
- 字幕条（`SubtitleBanner`）严格锁定 1280–2560 分辨率下两行稳容 144 字，禁止缩窄净宽或放大字号。

## 4. Component Stylings

### Tactical Top Crown Bar (战术顶冠横幅)
- 贴顶居中的黑金玄漆牌匾，底部配双层鎏金边线，圆角 `0 0 10px 10px`。
- 左侧主视觉区放大展示「战型朱印 + 纪年战役鎏金名 + 沙漏倒计时」；右侧操控区以暗金细竖线分隔，将倍速、自动/待命、自定义暗金缩放滑轨、退出与控将收束为低视觉权重的微雕槽位。

### Bottom War Desk & Clash Bar (底部战局指挥台与兵力拉锯槽)
- **贴底兵力拉锯槽（高 `42px`）**：贯通全屏底边，顶沿镶嵌 `2px` 鎏金脊线；两侧兵力读数采用 `15px` 高对比浮雕黑金牌（攻方暖金框、守方苍青框），1080p 视频与移动端清晰可读。
- **六计战策台与军团/精锐牌**：统一采用乌木玄漆底＋内嵌暗金线；未激活战计呈沉稳乌金篆牌，首策与钦定战计点亮朱金/翠玉印章辉光。
- **乌金科技兵符牌**：摒弃浅白底贴纸，统一采用深玄漆底（`rgba(18, 14, 10, 0.92)`）配 `2px` 类别色金属顶边，上名下效垂直对齐。

### Commander Portrait Plaques (武将竖排铭牌组)
- 竖排武将名牌（`writing-mode: vertical-rl`）采用深檀乌金漆牌配上下金边封头；旁附朱砂金边「名将」官印与横排所属势力牌匾。

## 5. Layout Principles

### Grid & Structure
- 画面中央 80% 视野完整让渡给等距视角古战场与部队阵列；所有战术 UI 严格锚定于**顶冠中轴**与**底边 42px–120px 战局带**及**左下/右下立绘角**。
- 严格遵守立绘安全避让带（`272px–300px`），军团与科技兵符超出可用宽度时自动按 `transform-origin` 等比微缩，绝不压盖武将立绘或越过中线。

## 6. Design System Notes for Stitch Generation

### Language to Use
- 使用 *"Imperial black-gold lacquer HUD"*, *"burnished bronze hairline border"*, *"engraved dark wood tactical plaque"*, *"cinnabar wax seal badge"*, *"Age of Empires II Definitive Edition & Total War Three Kingdoms inspired historical war HUD"*。
- 严禁出现浅白卡片背景、大圆角现代 SaaS 胶囊、霓虹赛博紫蓝光效或原生浏览器灰白表单控件。
