<div align="center">

# MAPWAR · 历史大乱斗

**A browser-based history war sandbox: 2,400 years of real battles, played out on a real-world map.**

**在真实地理地图上，按史书年份自动推演两千四百年的战争。**

[▶ Live demo · mapwar.vercel.app](https://mapwar.vercel.app) &nbsp;·&nbsp; [📺 YouTube live channel](https://www.youtube.com/@%E5%B2%B3%E4%B8%89%E5%86%A0) &nbsp;·&nbsp; TypeScript · Vite · Leaflet · Canvas 2D

![Battle of Xiangyang, 1134: Yue Fei's Song army against the Qi](docs/screenshots/battle-yue-fei.jpg)

</div>

---

## What it is

MAPWAR is a spectator-first strategy game built for live streams. A chronicle engine starts in 550 BC and walks forward year by year: historical factions rise and fall, armies march along real roads and sea lanes, and when two legions meet the game zooms from the strategic map into an isometric tactical battle.

Viewers watch the campaign unfold and can join as a wandering soldier who attaches to a legion, fights in its battles and climbs the ranks.

**History first.** Every year a stronghold appears, every change of banner, every famous commander follows the historical record. Factions that have vanished hand their cities back to the local culture; banners change only when an army passes, a battle ends, or the historical year turns.

## Features

| | |
|---|---|
| 🗺️ **Real-world strategic map** | Leaflet map with hillshade terrain, land/sea mask, rivers, vector road network and sea routes; about 1,500 strongholds, each with its own founding year and culture. |
| 📜 **Chronicle engine** | Nine acts and 817 historical events (550 BC – 1864 AD), from the rise of Persia to the 19th century, advanced automatically with narrated strategic broadcasts. |
| ⚔️ **Tactical battles** | Isometric siege and field battles with three-row formations, per-culture legions, elite tiers, siege weapons by era, and naval battles between fleets. |
| 🎯 **Quick battle** | Pick any of 816 historical battles by year, type or commander and fight it straight away. |
| 🏯 **Culture-driven look** | City walls, buildings and banners chosen by the stronghold's culture and era; generals carry hand-painted portraits. |
| 📺 **Live-stream interaction** | YouTube Live integration: viewers join as player heroes, earn merit and ranks, and influence battles. |
| 🛠️ **In-house editors** | Legion editor, battlefield editor, naval fleet editor, portrait tuner, skill editor and batch manager, all running in the browser. |

<table>
<tr>
<td><img src="docs/screenshots/strategic-map.jpg" alt="Strategic map, 550 BC"></td>
<td><img src="docs/screenshots/battle-pasargadae.jpg" alt="Battle of Pasargadae, 550 BC"></td>
</tr>
<tr>
<td align="center">Strategic map · Anatolia, 550 BC</td>
<td align="center">Battle of Pasargadae, 550 BC · Cyrus II vs. Astyages</td>
</tr>
</table>

## How it is built

- **Frontend:** TypeScript + Vite, Leaflet for the world map, Canvas 2D for tactical battles and effects.
- **Simulation:** deterministic headless runs (`tsx` + `tools/sim-preload.mjs`) so battles, marches and ownership can be audited from Node without a browser.
- **Data pipeline:** historical data (strongholds, factions, generals, routes, battles) is cross-checked against primary sources and guarded by audit scripts (`npm run legion:*`, `naval:*`, `city:*`).
- **AI-assisted team:** one human designer directs several AI agents — planning, coding, source verification, data audits and copywriting — with written rules in [`AGENTS.md`](AGENTS.md) and [`docs/AGENTS/`](docs/AGENTS).

## Run locally

```bash
npm install
npx vite          # game at http://localhost:5173
npm run build     # production build in dist/
```

`npm run dev` also starts the author's local helpers (auto-backup, portrait matting, live-stream server) and needs Python and extra keys.

## Roadmap

- **Live AI narrator.** Every engagement already has a strategic and a tactical broadcast, written offline and checked against the sources. The next step is a model that reads the live map state — positions, troop counts, terrain, who is winning — and calls the battle as it happens. This is what I want to build on Grok.
- **One famous battle at a time.** Each classic battle (starting with Cannae) gets its own historical battlefield, deployment and narration, then the next one.
- **Lighter repository.** Split the raw art pipeline out of the public repo so the game clones quickly.

## Assets & license

Source code, historical data, portraits and copy are © the author, all rights reserved; please ask before reuse. This is a non-commercial prototype: unit, building and map sprites are adapted from *Age of Empires II: Definitive Edition* under Microsoft's [Game Content Usage Rules](https://www.xbox.com/en-US/developers/rules), and remain the property of their owners. *Age of Empires* is a trademark of Microsoft; this project is not endorsed by or affiliated with Microsoft.

---

## 中文简介

MAPWAR 是一款面向直播的观赏型历史战争游戏。编年史引擎从公元前 550 年开始逐年推进：势力按史书年份兴亡，军团沿真实道路和海路行军，两军相遇时从战略地图切入等距视角的战术战斗。观众可以作为「乱入者」加入某支军团，随军作战、累积功劳、晋升官职。

**第一原则是符合历史**：据点出现的年份、换旗的时机、武将与军团的搭配，都以史书为准。

- **战略地图**：真实地形晕渲、海陆掩膜、河流、道路与海路，约 1500 个据点各有建城年和文化。
- **编年史**：九幕 817 场史实事件（前 550 年—1864 年）自动推进，配战略播报。
- **战术战斗**：攻城战、野战、海战；三排阵型、按文化编成的军团、精锐分级、按时代开放的攻城器械。
- **即时战斗**：816 场史实战役可按年份、战型、名将直接挑一场开打。
- **直播互动**：接入 YouTube 直播，观众以乱入者身份参战。
- **编辑器**：军团、战场、舰队、立绘调校、技能、批量管理，全部在浏览器里运行。

素材说明：兵种、建筑和地图素材改编自《帝国时代 2 决定版》，按微软游戏内容使用规则用于非商业原型，版权归原权利人；代码、史料数据、立绘和文案版权归作者所有。

文档索引见 [`docs/README.md`](docs/README.md)。旧版首页概览已移到 [`docs/01-overview/`](docs/01-overview/)。
