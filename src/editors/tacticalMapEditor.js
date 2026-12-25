// 战术地图编辑器（照 DE 场景编辑器的地形 / 高度 / 物件三页）：挂在 /scratch/_siege_preview.html（放 src 下：scratch 不在 Vite 监听里，改了不会重新加载）
// 改动每笔写进 public/data/map-edits/<键>.json（游戏开战叠加同一份）。左键画，右键或中键拖动镜头，滚轮缩放，Ctrl+Z 撤销。
import { emptyMapEdits, loadMapEdits, saveMapEdits, moveSprite, removeSprite, takeLegacyLocalEdits, dropLegacyLocalEdits, mapEditFileName, makeEditSprite, refreshDecorLift } from '/src/ui/scene13/Scene13MapEdits.ts';
import { MAX_TAC_ELEV, TAC_TILE_W, TAC_TILE_H, DE_ELEV_H } from '/src/ui/scene13/Scene13GroundLayerGL.ts';
import { isDeWaterTerrain } from '/src/ui/scene13/Scene13MapEdits.ts';
import { DE_TERRAIN_NAME_ZH } from '/src/data/battlefield/deTerrainNamesZh.ts';
import { DE_BUILDING_FOOTPRINT } from '/src/data/battlefield/deBuildingFootprint.ts';
import { DE_TERRAIN_MANIFEST } from '/src/data/battlefield/deTerrainData.ts';
import { deTerrainIsForest, deTerrainRollTreeAsset } from '/src/ui/scene13/Scene13DeTrees.ts';

// DE 地形（本地有贴图、去掉废弃/模组/未使用的 107 种，DE 原名）；-1 ＝还原成生成的地面
const RESTORE = -1;
const TERRAINS = Object.keys(DE_TERRAIN_NAME_ZH).map(Number);
const terrainTex = (tid) => '/SUCAI_TERRAIN/' + String(DE_TERRAIN_MANIFEST[tid].name_2).replace(/^g_/, '') + '.png';
const ELEV_OPS = [['raise', '升高'], ['lower', '降低'], ['set', '设为'], ['smooth', '平滑']];
const OBJ_OPS = [['place', '放置'], ['move', '选择/移动'], ['erase', '删除']];
const isStructure = (a) => a === '' || a.startsWith('BUILDING') || a.startsWith('ANIMAL:') || /GATE|WALL|TOWER/.test(a);

const CSS = `
#me-panel{position:fixed;left:0;right:272px;bottom:0;height:200px;z-index:10002;display:none;background:linear-gradient(#2a2117,#17120c);border-top:2px solid #8a6a34;color:#e8d8b0;font-size:12px}
#me-panel .tabs{display:flex;gap:2px;padding:4px 8px 0}
#me-panel .tabs button{background:#2b231a;color:#cbb98e;border:1px solid #5a4a30;border-bottom:none;padding:3px 16px;cursor:pointer;border-radius:4px 4px 0 0}
#me-panel .tabs button.on{background:#5a4424;color:#fff}
#me-panel .tabs .sp{flex:1}
#me-panel .body{display:flex;gap:14px;align-items:flex-start;padding:8px 10px;border-top:1px solid #5a4a30;height:154px;box-sizing:border-box}
#me-panel .tgrid{display:grid;grid-template-columns:repeat(auto-fill,74px);gap:3px;overflow-y:auto;height:118px;width:100%}
#me-panel .tcell{cursor:pointer;border:1px solid #3a3025;border-radius:3px;background:#1b1712;text-align:center;font-size:10px;line-height:12px;padding:1px;color:#d8c8a0}
#me-panel .tcell img{display:block;width:70px;height:34px;object-fit:cover}
#me-panel .tcell.on{border-color:#ffd070;background:#5a4424;color:#fff}
#me-panel .grp{display:flex;flex-direction:column;gap:4px}
#me-panel .grp>b{color:#d4a755;font-weight:normal}
#me-panel .row{display:flex;gap:4px;flex-wrap:wrap;align-items:center}
#me-panel .pick{background:#2b251e;color:#e8d8b0;border:1px solid #4a4035;padding:3px 10px;cursor:pointer;border-radius:3px}
#me-panel .pick.on{background:#7a5f2c;border-color:#d4a755;color:#fff}
#me-panel select,#me-panel input[type=text]{background:#111;color:#f0e6d2;border:1px solid #5a5040;padding:2px 4px}
#me-overlay{position:fixed;left:0;right:272px;bottom:200px;z-index:9600;display:none;cursor:crosshair}
#me-overlay canvas{position:absolute;inset:0;pointer-events:none}
#me-status{color:#9c8f74}
`;

export async function initMapEditor({ layer, toolbar, hud }) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const btn = document.createElement('button');
  btn.className = 'action-btn'; btn.textContent = '🗺️ 地图编辑器';
  btn.title = '照 DE 场景编辑器：画地形、改高度、放删物件；改动按这张图存档，游戏开战时一并套用';
  toolbar.appendChild(btn);

  const panel = document.createElement('div'); panel.id = 'me-panel';
  panel.innerHTML = `<div class="tabs"><button data-tab="terrain">地形</button><button data-tab="elev">高度</button><button data-tab="obj">物件</button><span class="sp"></span>
    <label style="cursor:pointer;color:#e8d8b0;margin-right:8px"><input type="checkbox" id="me-grid"> 显示格子</label>
    <span id="me-status"></span>&nbsp;<button class="action-btn" id="me-undo" title="Ctrl+Z">↶ 撤销</button>
    <button class="action-btn" id="me-export">导出</button><button class="action-btn" id="me-import">导入</button>
    <button class="action-btn" id="me-reset" title="清掉这张图的全部手工改动，回到生成的原样">清除本图改动</button></div>
    <div class="body"></div>`;
  document.body.appendChild(panel);
  const overlay = document.createElement('div'); overlay.id = 'me-overlay';
  const ov = document.createElement('canvas'); overlay.appendChild(ov);
  document.body.appendChild(overlay);
  const body = panel.querySelector('.body');
  const statusEl = panel.querySelector('#me-status');

  const state = { tab: 'terrain', terrain: 0, tq: '', elevOp: 'raise', level: 4, objOp: 'place', asset: '', size: 3, snap: true };
  let on = false, key = null, edits = emptyMapEdits();
  const undo = [];
  const addedOf = new WeakMap();   // 精灵 → edits.add 里那一项

  const gl = () => layer.groundLayerGL;
  const VW = () => layer.worldCX * 2, VH = () => layer.worldCY * 2;
  const cam = () => ({ z: layer.tacticalZoom ?? 1, px: layer.tacticalPanX ?? 0, py: layer.tacticalPanY ?? 0 });
  const toWorld = (cx, cy) => {
    const c = layer.canvas, r = c.getBoundingClientRect(), { z, px, py } = cam();
    return { x: c.width / 2 + (cx - r.left - c.width / 2 - px) / z, y: c.height / 2 + (cy - r.top - c.height / 2 - py) / z };
  };
  const toScreen = (x, y) => {
    const c = layer.canvas, r = c.getBoundingClientRect(), { z, px, py } = cam();
    return { x: r.left + c.width / 2 + px + (x - c.width / 2) * z, y: r.top + c.height / 2 + py + (y - c.height / 2) * z };
  };
  // 屏幕上看到的地面点 → 地面原位（高地画面上抬了 lift，迭代扣回去）
  const groundAt = (w) => {
    let y = w.y;
    for (let k = 0; k < 4; k++) y = w.y + gl().elevationLiftAt(w.x, y, VW(), VH());
    return { x: w.x, y };
  };

  // 写盘排队：后一笔等前一笔写完，文件里永远是最新一份
  let saving = Promise.resolve();
  const persist = () => {
    const snap = JSON.parse(JSON.stringify(edits)), k = key;
    statusEl.textContent = '保存中…';
    saving = saving.then(() => saveMapEdits(k, snap))
      .then(() => { statusEl.textContent = `已存 · data/map-edits/${mapEditFileName(k)}.json`; })
      .catch((err) => { statusEl.textContent = '⚠️ 保存失败：' + err.message; statusEl.style.color = '#ff8070'; });
  };

  // ── 笔划：记录改前值供撤销 ──
  let stroke = null;
  const beginStroke = () => {
    stroke = { field: new Map(), paint: new Map(), elev: new Map(), moved: [], decor: layer.decorSprites.slice(), linkedSnap: linked().map((l) => (l ? l.slice() : null)), edits: JSON.stringify(edits), elevTouched: false };
  };
  const endStroke = () => {
    if (!stroke) return;
    if (stroke.field.size || stroke.paint.size || stroke.elev.size || stroke.moved.length || stroke.flipped || stroke.decor.length !== layer.decorSprites.length || stroke.edits !== JSON.stringify(edits)) {
      undo.push(stroke); if (undo.length > 60) undo.shift();
      if (stroke.elevTouched) refreshDecorLift(layer.decorSprites, gl(), VW(), VH());
      persist();
    }
    stroke = null;
  };
  const doUndo = () => {
    const s = undo.pop(); if (!s) { statusEl.textContent = '没有可撤销的了'; return; }
    const b = gl().editorBuffers();
    for (const [i, v] of s.field) { for (let c = 0; c < 4; c++) b.field[i * 4 + c] = v[c]; b.water[i] = v[0] / 255; b.forest[i] = v[2] / 255; }
    for (const [i, v] of s.paint) b.paint.set(v, i * 4);
    for (const [i, v] of s.elev) b.elev[i] = v;
    gl().markEdited(s.elev.size > 0); gl().flushFoundation();
    layer.decorSprites = s.decor;
    linked().forEach((l, k) => { if (l && s.linkedSnap[k]) l.splice(0, l.length, ...s.linkedSnap[k]); });
    for (const [sp, ox, oy] of s.moved) moveSprite(sp, ox, oy, linked());
    if (s.flipped) s.flipped.flip = !s.flipped.flip;
    edits = JSON.parse(s.edits);
    refreshDecorLift(layer.decorSprites, gl(), VW(), VH());
    persist();
  };

  // ── 地形：每格一种 DE 地形（盖在生成的地面上），格间由着色器四格加权过渡 ──
  const paintTerrain = (c) => {
    const tid = state.terrain;
    const slot = tid === RESTORE ? 0 : gl().paintSlots.indexOf(tid);
    if (slot < 0) { gl().ensurePaintTerrain(tid); statusEl.textContent = '地形贴图加载中…'; return; }
    const b = gl().editorBuffers(), N = b.N, r = state.size / 2;
    const water = tid !== RESTORE && isDeWaterTerrain(tid);
    const forest = tid !== RESTORE && deTerrainIsForest(tid);
    if (!edits.paint) edits.paint = {};
    for (let y = Math.max(0, Math.floor(c.gy - r - 1)); y <= Math.min(N - 1, Math.ceil(c.gy + r + 1)); y++) {
      for (let x = Math.max(0, Math.floor(c.gx - r - 1)); x <= Math.min(N - 1, Math.ceil(c.gx + r + 1)); x++) {
        if (Math.hypot(x + 0.5 - c.gx, y + 0.5 - c.gy) > r + 0.5) continue;
        const i = y * N + x;
        const prevTid = edits.paint[i]?.[0];
        if (prevTid === (tid === RESTORE ? undefined : tid)) continue;
        if (!stroke.paint.has(i)) stroke.paint.set(i, Array.from(b.paint.subarray(i * 4, i * 4 + 4)));
        if (tid === RESTORE) {
          b.paint.set([0, 0, 0, 0], i * 4); delete edits.paint[i];
        } else {
          b.paint.set([slot, water ? 255 : 0, 0, 255], i * 4); edits.paint[i] = [tid, 255];
          // 水地形＝水面（兵涉水、船行），陆地形把原来的水填掉
          const wantR = water ? 255 : 0;
          if (b.field[i * 4] !== wantR) {
            if (!stroke.field.has(i)) stroke.field.set(i, Array.from(b.field.subarray(i * 4, i * 4 + 4)));
            b.field[i * 4] = wantR; b.water[i] = wantR / 255;
            edits.field[i] = Array.from(b.field.subarray(i * 4, i * 4 + 4));
          }
          // DE：森林地形自带树（按该地形登记的树种与密度）
          if (forest) {
            const roll = (x * 73856093 ^ y * 19349663) >>> 0;
            const asset = deTerrainRollTreeAsset(tid, roll % 1000);
            if (asset) {
              const p = gl().cellToScreen(x + 0.3 + (roll % 40) / 100, y + 0.3 + ((roll >> 8) % 40) / 100, VW(), VH());
              placeObj(p, asset);
            }
          }
        }
      }
    }
    gl().markEdited(false); gl().flushFoundation();
  };

  // ── 高度（角点） ──
  const paintElev = (c) => {
    const b = gl().editorBuffers(), V = b.N + 1, r = state.size / 2, e = b.elev;
    const cells = [];
    for (let y = Math.max(0, Math.floor(c.gy - r - 1)); y <= Math.min(V - 1, Math.ceil(c.gy + r + 1)); y++) {
      for (let x = Math.max(0, Math.floor(c.gx - r - 1)); x <= Math.min(V - 1, Math.ceil(c.gx + r + 1)); x++) {
        const w = Math.min(1, Math.max(0, r + 0.5 - Math.hypot(x - c.gx, y - c.gy)));
        if (w > 0) cells.push([x, y, w]);
      }
    }
    const avg = (x, y) => {
      let s = 0, n = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < V && yy < V) { s += e[yy * V + xx]; n++; }
      }
      return n ? s / n : e[y * V + x];
    };
    const next = cells.map(([x, y, w]) => {
      const i = y * V + x, cur = e[i];
      let v = cur;
      if (state.elevOp === 'raise') v = cur + 0.25 * w;
      else if (state.elevOp === 'lower') v = cur - 0.25 * w;
      else if (state.elevOp === 'set') v = cur + (state.level - cur) * w;
      else v = cur + (avg(x, y) - cur) * 0.5 * w;
      return [i, Math.round(Math.max(0, Math.min(MAX_TAC_ELEV, v)) * 100) / 100];
    });
    for (const [i, v] of next) {
      if (!stroke.elev.has(i)) stroke.elev.set(i, e[i]);
      e[i] = v; edits.elev[i] = v;
    }
    stroke.elevTouched = true;
    gl().markEdited(true); gl().flushFoundation();
  };

  // ── 物件 ──
  // ── 建筑对齐格子（照 DE）：占地 nx×ny 格取自 DE 原版数据，每个方向格数奇数落格心、偶数落格角；
  //    树、石头、草丛不对齐，自由摆放（野外自然）。DE 数据里没有的摆设按图宽÷一格宽（96）估 ──
  const tilesOf = (asset, scale = 1) => {
    const fp = DE_BUILDING_FOOTPRINT[asset.replace(/^BUILDING(ANIM)?:/, '')];
    if (fp) return fp;
    const m = layer['natureCache']?.[asset]?.meta;
    const n = m ? Math.max(1, Math.floor(m.box_w * scale / TAC_TILE_W)) : 1;
    return [n, n];
  };
  const snaps = (asset) => state.snap && isStructure(asset);
  const snapPt = (g, [nx, ny]) => {
    const c = gl().screenToCell(g.x, g.y, VW(), VH());
    if (!c) return g;
    const f = (v, n) => (n % 2 ? Math.floor(v) + 0.5 : Math.round(v));
    return gl().cellToScreen(f(c.gx, nx), f(c.gy, ny), VW(), VH());
  };

  const placeObj = (g0, assetOverride, props) => {
    const asset = assetOverride || state.asset;
    if (!asset) return null;
    const g = snaps(asset) ? snapPt(g0, tilesOf(asset, props?.scale)) : g0;
    const o = { asset, x: Math.round(g.x * 10) / 10, y: Math.round(g.y * 10) / 10, flip: Math.random() < 0.5, frame: Math.floor(Math.random() * 64), ...(props || {}) };
    layer.ensureNatureAsset(o.asset);
    const sp = makeEditSprite(o);
    sp.lift = gl().elevationLiftAt(sp.x, sp.y, VW(), VH());
    edits.add.push(o); addedOf.set(sp, o);
    layer.decorSprites.push(sp);
    return sp;
  };
  // 点选物件：按脚点（树根/建筑底）离鼠标最近的；建筑大，范围放宽
  const pickObj = (cx, cy, allowBuildings) => {
    let best = null, bestD = Infinity;
    for (const sp of layer.decorSprites) {
      if (sp.destroyed || sp.asset.startsWith('ANIMAL:') || sp.asset === '') continue;
      const bld = isStructure(sp.asset);
      if (bld && !allowBuildings) continue;
      const p = toScreen(sp.x, sp.y - (sp.lift ?? 0));
      const d = Math.hypot(p.x - cx, p.y - cy);
      if (d < (bld ? 70 : 28) && d < bestD) { bestD = d; best = sp; }
    }
    return best;
  };
  const linked = () => [layer.wallGates, layer.defBuildings, layer.arrowTowers, layer.castleTowers, layer.cityBuildings];
  const near = (a, b) => Math.abs(a - b) < 1;
  // 挪动：按住物件拖到新位置；松手记账（新放的改 add，原有的记 move：原位 → 新位）
  let dragObj = null;
  const startMove = (cx, cy) => {
    const sp = pickObj(cx, cy, true);
    sel = sp;
    if (!sp) return;
    const g = groundAt(toWorld(cx, cy));
    dragObj = { sp, x0: sp.x, y0: sp.y, offX: sp.x - g.x, offY: sp.y - g.y };
  };
  const dragMove = (cx, cy) => {
    const sp = dragObj.sp, g0 = groundAt(toWorld(cx, cy));
    // 对齐时物件落脚点跟着鼠标所在格走；不对齐时保持按下时的偏移
    const g = snaps(sp.asset) ? snapPt(g0, tilesOf(sp.asset, sp.scale)) : { x: g0.x + dragObj.offX, y: g0.y + dragObj.offY };
    moveSprite(sp, Math.round(g.x * 10) / 10, Math.round(g.y * 10) / 10, linked());
    if (!isStructure(sp.asset)) sp.lift = gl().elevationLiftAt(sp.x, sp.y, VW(), VH());
  };
  const endMove = () => {
    const { sp, x0, y0 } = dragObj; dragObj = null;
    if (sp.x === x0 && sp.y === y0) return;
    stroke.moved.push([sp, x0, y0]);
    const added = addedOf.get(sp) || edits.add.find((o) => o.asset === sp.asset && near(o.x, x0) && near(o.y, y0));
    if (added) { added.x = sp.x; added.y = sp.y; return; }
    if (!edits.move) edits.move = [];
    const m = edits.move.find((v) => v[0] === sp.asset && near(v[3], x0) && near(v[4], y0));
    if (m) { m[3] = sp.x; m[4] = sp.y; } else edits.move.push([sp.asset, x0, y0, sp.x, sp.y]);
  };
  const eraseObj = (cx, cy) => eraseSprite(pickObj(cx, cy, true));
  const eraseSprite = (best) => {
    if (!best) return;
    if (sel === best) sel = null;
    layer.decorSprites = removeSprite(layer.decorSprites, best, linked());
    // 挪过的原有物件：按原位删，并撤掉挪动记录
    const mv = (edits.move || []).find((v) => v[0] === best.asset && near(v[3], best.x) && near(v[4], best.y));
    if (mv) { edits.move = edits.move.filter((v) => v !== mv); edits.del.push([best.asset, mv[1], mv[2]]); return; }
    const added = addedOf.get(best) || edits.add.find((o) => o.asset === best.asset && Math.abs(o.x - best.x) < 1 && Math.abs(o.y - best.y) < 1);
    if (added) edits.add = edits.add.filter((o) => o !== added);
    else edits.del.push([best.asset, best.x, best.y]);
  };

  // ── 选中 / 复制粘贴 / 镜像 ──
  let sel = null, clip = null, onMap = false;
  overlay.addEventListener('mouseenter', () => { onMap = true; });
  overlay.addEventListener('mouseleave', () => { onMap = false; });
  const live = (sp) => sp && !sp.destroyed && layer.decorSprites.includes(sp);
  const target = () => (live(sel) ? sel : (mouse && onMap ? pickObj(mouse.x, mouse.y, true) : null));
  const isAdded = (sp) => addedOf.get(sp) || edits.add.find((o) => o.asset === sp.asset && near(o.x, sp.x) && near(o.y, sp.y));
  const copySel = () => {
    const sp = target();
    if (!sp) { statusEl.textContent = '先选中一个物件（选择/移动 下点一下）'; return; }
    clip = { asset: sp.asset, flip: sp.flip, frame: sp.frame, scale: sp.scale };
    statusEl.textContent = '已复制，Ctrl+V 粘贴到鼠标处';
  };
  const pasteAt = () => {
    if (!clip) { statusEl.textContent = '还没复制物件'; return; }
    // 鼠标在地图上就粘到鼠标处；点按钮时（鼠标在面板上）粘到所选物件右边一个占地宽，没有所选就放镜头中央
    let g;
    if (mouse && onMap) g = groundAt(toWorld(mouse.x, mouse.y));
    else if (live(sel)) g = { x: sel.x + tilesOf(clip.asset, clip.scale)[0] * TAC_TILE_W, y: sel.y };
    else { const c = layer.canvas.getBoundingClientRect(); g = groundAt(toWorld(c.left + c.width / 2, c.top + c.height / 2)); }
    beginStroke();
    const props = { flip: clip.flip, frame: clip.frame };
    if (clip.scale !== undefined) props.scale = clip.scale;
    sel = placeObj(g, clip.asset, props);
    endStroke();
  };
  const mirrorSel = () => {
    const sp = target();
    if (!sp) { statusEl.textContent = '先选中一个物件'; return; }
    beginStroke();
    sp.flip = !sp.flip;
    stroke.flipped = sp;
    const added = isAdded(sp);
    if (added) added.flip = sp.flip;
    else {
      // 原有物件按原位记（挪过的取挪动前的位置）
      const mv = (edits.move || []).find((v) => v[0] === sp.asset && near(v[3], sp.x) && near(v[4], sp.y));
      const ox = mv ? mv[1] : sp.x, oy = mv ? mv[2] : sp.y;
      if (!edits.flip) edits.flip = [];
      const k = edits.flip.findIndex((v) => v[0] === sp.asset && near(v[1], ox) && near(v[2], oy));
      if (k >= 0) edits.flip.splice(k, 1); else edits.flip.push([sp.asset, ox, oy]);
    }
    endStroke();
  };
  const deleteSel = () => { if (!live(sel)) return; beginStroke(); eraseSprite(sel); endStroke(); };

  // 物件外框：按素材的图框与锚点算出屏幕上的整张图范围
  const spriteBox = (sp) => {
    const m = layer['natureCache']?.[sp.asset]?.meta, k = sp.scale ?? 1, z = cam().z;
    const foot = toScreen(sp.x, sp.y - (isStructure(sp.asset) ? 0 : (sp.lift ?? 0)));
    if (!m) return { x: foot.x - 20, y: foot.y - 40, w: 40, h: 44, foot };
    const ax = sp.flip ? m.box_w - m.anchor_x : m.anchor_x;
    return { x: foot.x - ax * k * z, y: foot.y - m.anchor_y * k * z, w: m.box_w * k * z, h: m.box_h * k * z, foot };
  };
  const drawSel = (g2, r, sp, color, dashed) => {
    const b = spriteBox(sp);
    g2.save();
    g2.setLineDash(dashed ? [6, 4] : []);
    g2.lineWidth = dashed ? 1.5 : 2.5; g2.strokeStyle = color;
    g2.shadowColor = color; g2.shadowBlur = dashed ? 0 : 8;
    g2.strokeRect(b.x - r.left, b.y - r.top, b.w, b.h);
    g2.beginPath(); g2.ellipse(b.foot.x - r.left, b.foot.y - r.top, 14, 7, 0, 0, Math.PI * 2); g2.stroke();
    g2.restore();
  };

  // ── 鼠标 ──
  let painting = false, panning = null, lastDab = 0, mouse = null;
  const dab = (cx, cy) => {
    const g = groundAt(toWorld(cx, cy));
    if (state.tab === 'obj') { state.objOp === 'place' ? placeObj(g) : state.objOp === 'move' ? startMove(cx, cy) : eraseObj(cx, cy); return; }
    const c = gl().screenToCell(g.x, g.y, VW(), VH()); if (!c) return;
    state.tab === 'terrain' ? paintTerrain(c) : paintElev(c);
  };
  overlay.addEventListener('contextmenu', (e) => e.preventDefault());
  overlay.addEventListener('mousedown', (e) => {
    e.preventDefault();
    if (e.button === 0) { beginStroke(); painting = true; lastDab = performance.now(); dab(e.clientX, e.clientY); }
    else panning = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener('mousemove', (e) => {
    mouse = { x: e.clientX, y: e.clientY };
    if (panning) {
      layer.tacticalPanX += e.clientX - panning.x; layer.tacticalPanY += e.clientY - panning.y;
      panning = { x: e.clientX, y: e.clientY }; layer.clampTacticalPan?.();
    } else if (dragObj) {
      dragMove(e.clientX, e.clientY);
    } else if (painting && state.tab !== 'obj' && performance.now() - lastDab > 40) {
      lastDab = performance.now(); dab(e.clientX, e.clientY);
    }
  });
  window.addEventListener('mouseup', () => { panning = null; if (dragObj) endMove(); if (painting) { painting = false; endStroke(); } });
  overlay.addEventListener('wheel', (e) => {
    e.preventDefault();
    const z = Math.max(0.15, Math.min(2.5, layer.tacticalZoom * Math.exp(-e.deltaY * 0.0015)));
    layer.setTacticalZoomKeepCenter(z);
  }, { passive: false });
  window.addEventListener('keydown', (e) => {
    // 只让开文字框（搜索/素材名）；拖过笔刷滑块后焦点停在滑块上，照样撤销
    if (!on || (e.target.tagName === 'INPUT' && e.target.type === 'text')) return;
    // 认物理键位：开着中文输入法时 e.key 是 'Process'，不是 'z'
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); doUndo(); }
    else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyC') { e.preventDefault(); copySel(); }
    else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyV') { e.preventDefault(); pasteAt(); }
    else if (!e.ctrlKey && e.code === 'KeyM') { e.preventDefault(); mirrorSel(); }
    else if (e.code === 'Delete') { e.preventDefault(); deleteSel(); }
    else if (e.code === 'Escape') sel = null;
  });

  // 笔刷外框（地面格是屏幕上 TW×TH 的格子，圆笔在屏幕上是 2:1 椭圆）
  // ── 显示格子：画地面格线，格角跟着高程抬起，坡上的格子贴着地面 ──
  let gridOn = localStorage.getItem('mapwar.mapEditor.grid') === '1';
  const gridChk = panel.querySelector('#me-grid');
  gridChk.checked = gridOn;
  gridChk.onchange = () => { gridOn = gridChk.checked; localStorage.setItem('mapwar.mapEditor.grid', gridOn ? '1' : '0'); };
  const drawGrid = (g2, r) => {
    const b = gl().editorBuffers(), N = b.N, V = N + 1;
    const w0 = toWorld(r.left, r.top), w1 = toWorld(r.right, r.bottom);
    const cx = (x) => (x - VW() / 2) / TAC_TILE_W + N / 2, cy = (y) => (y - VH() / 2) / TAC_TILE_H + N / 2;
    // 高地把格子往上抬，下边多算几行
    const x0 = Math.max(0, Math.floor(cx(w0.x)) - 1), x1 = Math.min(N, Math.ceil(cx(w1.x)) + 1);
    const y0 = Math.max(0, Math.floor(cy(w0.y)) - 1), y1 = Math.min(N, Math.ceil(cy(w1.y)) + Math.ceil(MAX_TAC_ELEV * DE_ELEV_H / TAC_TILE_H));
    const at = (x, y) => {
      const p = gl().cellToScreen(x, y, VW(), VH());
      const s = toScreen(p.x, p.y - b.elev[y * V + x] * DE_ELEV_H);
      return [s.x - r.left, s.y - r.top];
    };
    const line = (pts) => { g2.moveTo(...pts[0]); for (let k = 1; k < pts.length; k++) g2.lineTo(...pts[k]); };
    g2.lineWidth = 1;
    for (const major of [false, true]) {
      g2.strokeStyle = major ? 'rgba(255,230,160,0.55)' : 'rgba(255,255,255,0.22)';
      g2.beginPath();
      for (let y = y0; y <= y1; y++) {
        if ((y % 10 === 0) !== major) continue;
        const pts = []; for (let x = x0; x <= x1; x++) pts.push(at(x, y)); line(pts);
      }
      for (let x = x0; x <= x1; x++) {
        if ((x % 10 === 0) !== major) continue;
        const pts = []; for (let y = y0; y <= y1; y++) pts.push(at(x, y)); line(pts);
      }
      g2.stroke();
    }
  };

  const drawBrush = () => {
    if (on) requestAnimationFrame(drawBrush);
    const r = overlay.getBoundingClientRect();
    if (ov.width !== r.width || ov.height !== r.height) { ov.width = r.width; ov.height = r.height; }
    const g2 = ov.getContext('2d'); g2.clearRect(0, 0, ov.width, ov.height);
    if (gl() && gridOn) drawGrid(g2, r);
    if (state.tab === 'obj' && gl()) {
      if (live(sel)) drawSel(g2, r, sel, '#ffd24a', false);
      const hov = mouse && onMap && !dragObj && state.objOp !== 'place' ? pickObj(mouse.x, mouse.y, true) : null;
      if (hov && hov !== sel) drawSel(g2, r, hov, state.objOp === 'erase' ? '#ff5040' : '#fff2c0', true);
    }
    if (!mouse || !gl() || panning) return;
    // 对齐格子时画出物件要落的那几格（DE 的地基框）
    const fpAsset = dragObj ? dragObj.sp.asset : state.asset;
    if (state.tab === 'obj' && (state.objOp === 'place' || dragObj) && fpAsset && snaps(fpAsset)) {
      const [nx, ny] = tilesOf(fpAsset, dragObj?.sp.scale);
      const p = dragObj ? { x: dragObj.sp.x, y: dragObj.sp.y } : snapPt(groundAt(toWorld(mouse.x, mouse.y)), [nx, ny]);
      const lift = gl().elevationLiftAt(p.x, p.y, VW(), VH());
      const a = toScreen(p.x - nx * TAC_TILE_W / 2, p.y - ny * TAC_TILE_H / 2 - lift);
      const b = toScreen(p.x + nx * TAC_TILE_W / 2, p.y + ny * TAC_TILE_H / 2 - lift);
      g2.fillStyle = 'rgba(255,224,138,0.18)'; g2.strokeStyle = '#ffe08a'; g2.lineWidth = 1;
      g2.fillRect(a.x - r.left, a.y - r.top, b.x - a.x, b.y - a.y);
      g2.strokeRect(a.x - r.left, a.y - r.top, b.x - a.x, b.y - a.y);
      const cw = (b.x - a.x) / nx, ch = (b.y - a.y) / ny;
      g2.beginPath();
      for (let k = 1; k < nx; k++) { g2.moveTo(a.x - r.left + k * cw, a.y - r.top); g2.lineTo(a.x - r.left + k * cw, b.y - r.top); }
      for (let k = 1; k < ny; k++) { g2.moveTo(a.x - r.left, a.y - r.top + k * ch); g2.lineTo(b.x - r.left, a.y - r.top + k * ch); }
      g2.stroke();
      if (dragObj) return;
    }
    const { z } = cam();
    g2.strokeStyle = state.tab === 'obj' && state.objOp === 'erase' ? '#ff6050' : '#ffe08a'; g2.lineWidth = 1.5;
    g2.beginPath();
    if (state.tab === 'obj') g2.arc(mouse.x - r.left, mouse.y - r.top, state.objOp === 'erase' ? 28 : state.objOp === 'move' ? 14 : 6, 0, Math.PI * 2);
    else g2.ellipse(mouse.x - r.left, mouse.y - r.top, (state.size / 2 + 0.5) * TAC_TILE_W * z, (state.size / 2 + 0.5) * TAC_TILE_H * z, 0, 0, Math.PI * 2);
    g2.stroke();
  };

  // ── 面板 ──
  const pickRow = (items, cur, onPick) => {
    const row = document.createElement('div'); row.className = 'row';
    for (const it of items) {
      const b = document.createElement('button'); b.className = 'pick' + (it[0] === cur ? ' on' : '');
      b.textContent = it[1];
      b.onclick = () => { onPick(it[0]); render(); };
      row.appendChild(b);
    }
    return row;
  };
  const grp = (title, ...kids) => { const d = document.createElement('div'); d.className = 'grp'; d.innerHTML = `<b>${title}</b>`; kids.forEach((k) => d.appendChild(k)); return d; };
  const sizeCtl = () => {
    const row = document.createElement('div'); row.className = 'row';
    row.innerHTML = `<input type="range" min="1" max="30" value="${state.size}" style="width:140px"><span>${state.size} 格</span>`;
    row.firstChild.oninput = (e) => { state.size = +e.target.value; row.lastChild.textContent = state.size + ' 格'; };
    return row;
  };
  const selRow = () => {
    const row = document.createElement('div'); row.className = 'row';
    for (const [t, tip, fn] of [['复制', 'Ctrl+C', copySel], ['粘贴', 'Ctrl+V：粘到鼠标处', pasteAt], ['镜像', 'M：左右翻转', mirrorSel], ['删除', 'Delete', deleteSel]]) {
      const b = document.createElement('button'); b.className = 'pick'; b.textContent = t; b.title = tip;
      b.onclick = fn; row.appendChild(b);
    }
    return row;
  };
  const snapRow = () => {
    const row = document.createElement('label'); row.className = 'row'; row.style.cursor = 'pointer';
    row.innerHTML = `<input type="checkbox" ${state.snap ? 'checked' : ''}> 建筑对齐格子（树石自由放）`;
    row.firstChild.onchange = (e) => { state.snap = e.target.checked; };
    return row;
  };
  const assetList = () => [...new Set(layer.decorSprites.map((s) => s.asset).filter((a) => !isStructure(a)))].sort();
  const render = () => {
    panel.querySelectorAll('.tabs button[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === state.tab));
    body.innerHTML = '';
    if (state.tab === 'terrain') {
      const wrap = document.createElement('div'); wrap.className = 'grp'; wrap.style.flex = '1';
      const q = document.createElement('input'); q.type = 'text'; q.placeholder = '搜地形名…'; q.value = state.tq; q.style.width = '160px';
      const grid = document.createElement('div'); grid.className = 'tgrid';
      const fill = () => {
        grid.innerHTML = '';
        const cell = (tid, name, img) => {
          const d = document.createElement('div'); d.className = 'tcell' + (state.terrain === tid ? ' on' : ''); d.title = tid === RESTORE ? '擦掉手绘地形，露出生成的地面' : `DE 地形 ${tid}：${name}`;
          d.innerHTML = (img ? `<img loading="lazy" src="${img}">` : '<div style="height:34px;line-height:34px">⟲</div>') + name;
          d.onclick = () => { state.terrain = tid; if (tid !== RESTORE) gl().ensurePaintTerrain(tid).then((s) => { if (s < 0) statusEl.textContent = '⚠️ 一张图最多手绘 16 种地形'; }); fill(); };
          grid.appendChild(d);
        };
        cell(RESTORE, '还原', null);
        for (const tid of TERRAINS) {
          const n = DE_TERRAIN_NAME_ZH[tid];
          if (!state.tq || n.includes(state.tq)) cell(tid, n, terrainTex(tid));
        }
      };
      q.oninput = () => { state.tq = q.value.trim(); fill(); };
      fill();
      wrap.innerHTML = '<b>地形（DE 可用 ' + TERRAINS.length + ' 种）</b>'; wrap.append(q, grid);
      body.append(wrap, grp('笔刷大小', sizeCtl()));
    } else if (state.tab === 'elev') {
      const lv = document.createElement('div'); lv.className = 'row';
      lv.innerHTML = `<input type="range" min="0" max="${MAX_TAC_ELEV}" value="${state.level}" style="width:140px"><span>${state.level} 级</span>`;
      lv.firstChild.oninput = (e) => { state.level = +e.target.value; lv.lastChild.textContent = state.level + ' 级'; };
      body.append(grp('操作', pickRow(ELEV_OPS, state.elevOp, (v) => { state.elevOp = v; })), grp('「设为」的高度', lv), grp('笔刷大小', sizeCtl()));
    } else {
      const list = assetList();
      if (!state.asset) state.asset = list.find((a) => /TREE|PINE|OAK/.test(a)) || list[0] || '';
      const row = document.createElement('div'); row.className = 'row';
      row.innerHTML = `<input type="text" list="me-assets" value="${state.asset}" style="width:260px" placeholder="素材名（SUCAI_NATURE 目录名）"><datalist id="me-assets">${list.map((a) => `<option value="${a}">`).join('')}</datalist><span class="hint">可选本图已有的，也可直接输入别的素材名</span>`;
      row.firstChild.onchange = (e) => { state.asset = e.target.value.trim(); };
      body.append(grp('操作', pickRow(OBJ_OPS, state.objOp, (v) => { state.objOp = v; })), grp('物件', row), grp('格子', snapRow()), grp('所选物件', selRow()));
    }
  };
  panel.querySelectorAll('.tabs button[data-tab]').forEach((b) => { b.onclick = () => { state.tab = b.dataset.tab; render(); }; });
  panel.querySelector('#me-undo').onclick = doUndo;
  panel.querySelector('#me-export').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ key, edits })], { type: 'application/json' }));
    a.download = `地图改动_${key.replace(/[:]/g, '_')}.json`; a.click();
  };
  panel.querySelector('#me-import').onclick = () => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json';
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      const j = JSON.parse(await f.text());
      if (!j.edits || j.edits.v !== 1) { alert('不是地图改动文件'); return; }
      if (j.key !== key && !confirm(`文件是「${j.key}」的改动，当前是「${key}」，仍要套到当前图上？`)) return;
      await saveMapEdits(key, j.edits); location.reload();
    };
    inp.click();
  };
  panel.querySelector('#me-reset').onclick = async () => {
    if (!confirm('清掉这张图的全部手工改动？（无法撤销）')) return;
    await saving; await saveMapEdits(key, null); location.reload();
  };

  btn.onclick = async () => {
    if (!gl() || !layer.mapEditKey) { statusEl.textContent = ''; alert('地面还没生成完，稍等再点'); return; }
    on = !on;
    btn.classList.toggle('on', on);
    if (on && key !== layer.mapEditKey) {
      key = layer.mapEditKey;
      edits = (await loadMapEdits(key)) || emptyMapEdits();
      // 第一版存在浏览器里的改动：文件里还没有就搬进文件，刷新后套用
      const legacy = takeLegacyLocalEdits(key);
      if (legacy) {
        if (!Object.keys(edits.field).length && !Object.keys(edits.elev).length && !edits.add.length && !edits.del.length) {
          await saveMapEdits(key, legacy);
          dropLegacyLocalEdits(key);
          alert('已把之前存在浏览器里的改动搬进项目文件，点确定刷新后套用'); location.reload(); return;
        }
        dropLegacyLocalEdits(key);
      }
      undo.length = 0;
      statusEl.textContent = `存档 ${key}`;
    }
    panel.style.display = overlay.style.display = on ? 'block' : 'none';
    overlay.style.top = (toolbar.offsetTop + toolbar.offsetHeight) + 'px';
    if (hud) hud.style.bottom = on ? '208px' : '8px';
    render();
    if (on) drawBrush();
  };
}
