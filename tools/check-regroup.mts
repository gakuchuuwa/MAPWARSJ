/**
 * 重新整队自检（离线推演，不开画面）：打完一批、下一批还在路上的空档里，队伍收不收得拢、归位抖不抖、胜负偏不偏。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-regroup.mts <种子> [off] [swap] [near] [mix] [crowd] [cup] [wing]
 *   off＝关掉重新整队作对照；swap＝左右互换（查偏向）；near＝第二批从近处来；mix＝强方自己的第二批也同时到，与老兵同队同位子；crowd＝弱方第二批只有三队，强方十队挤着去打；cup＝中排骑兵两翼、主将居中另见 wing；cup 是晋级赛环境（两座要塞的位置、战场中间一汪水）
 * 抖：没有敌人的兵，相邻两帧位移方向相反（各超过 0.15px）、转过脸 0.7 秒内又转回来、站走姿势 0.7 秒内来回变、走着走着停一两帧又走（一顿一顿），都折算成每人每秒。
 */
const node = (): any => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, getContext: () => null, appendChild() {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { window: globalThis, Image: class {}, Audio: class { addEventListener() {} }, HTMLElement: class {}, localStorage: store, sessionStorage: store,
  document: { ...node(), createElement: node, createElementNS: node, documentElement: node(), body: node(), head: node(), getElementById: () => null }, addEventListener() {}, removeEventListener() {}, screen: {}, devicePixelRatio: 1, innerWidth: 1920, innerHeight: 1080,
  location: { search: '', hostname: '', href: 'http://x/', protocol: 'http:' }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }) });
const { Scene13WarLayer } = await import('../src/ui/Scene13WarLayer') as any;
const args = process.argv.slice(2), SEED = Number(args[0] ?? 7), OFF = args.includes('off'), SWAP = args.includes('swap'), NEAR = args.includes('near'), MIX = args.includes('mix'), CROWD = args.includes('crowd'), CUP = args.includes('cup'), WING = args.includes('wing');
let seed = SEED;
Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const CX = 6000, CY = 3000, DT = 1 / 30, SP = 24;
const L = new Scene13WarLayer();
const adv = [{ x: 1, y: 0 }, { x: -1, y: 0 }], side = [{ x: 0, y: 1 }, { x: 0, y: 1 }];
const base = [{ x: CX - 900, y: CY }, { x: CX + 900, y: CY }];
Object.assign(L, { worldCX: CX, worldCY: CY, battleSec: 1, deployT: 0, battleType: 'field', advanceVec: adv, sideVec: side, spawnBases: base, spawnTick() {}, checkEnd() {}, regroupOn: !OFF });
const KEYS = ['militia', 'cavalier', 'archer'];
let id = 0; const spawns: any[] = [];
const wave = (f: 0 | 1, n: number, back = 0): any[] => { const out: any[] = [];
  for (let i = 0; i < 10; i++) { const cmd = i === 9, row = cmd ? (WING ? 1 : -1) : Math.floor(i / 3), wing = WING && !cmd && row === 1, col = cmd ? 0 : wing ? [-2, 2, 3][i % 3] : i % 3 - 1, key = cmd ? 'cavalier' : KEYS[row], lane = f * 10 + i;
    const x0 = base[f].x - adv[f].x * back + adv[f].x * (1 - row) * 260, y0 = CY + col * 330;
    spawns[lane] ??= { f, key, x: x0, y: y0, pool: 0, pop: 1, lane, row, spawned: 0, slotN: 0, wing: wing || undefined, commander: cmd || undefined };
    for (let k = 0; k < n; k++) { const dep = Math.floor(k / 10) * SP, slotY = (k % 10 - 4.5) * SP, x = x0 - adv[f].x * dep, y = y0 + slotY;
      out.push({ f, key, lane, zid: id++, x, y, tx: x, ty: y, prevX: x, prevY: y, anchorX: x, anchorY: y, y0: y, hp: L.statsFor(key, f).hp, dir: 0, ph: 0, st: 0, foe: null, next: Math.random() * .2, fightT: 0, aimT: 0, fadeT: 0, fadeMax: 1, sepX: 0, sepY: 0, netT: 0, stuckT: 0, stepMax: 0, jx: (Math.random() - .5) * 20, jy: (Math.random() - .5) * 20, dep, slotY, pop: 1, claims: 0, claimsNext: 0, atkers: 0, atkNext: 0, lock: 0, atkSt: 0, flag: false, fo: 0, march: false }); } }
  return out; };
// 强方先打垮弱方，弱方的第二批再从远处来
const S = SWAP ? 1 : 0, W = 1 - S as 0 | 1;
const A = wave(S as 0 | 1, 80), B = wave(W, 50);
if (CUP) {
  Object.assign(L, { canvas: {}, stepArrowTowers() {}, stepEffects() {}, tickScene13Skills() {}, convertSiegeEngines() {}, tickTournamentCommand() {}, tickViewerTroops() {},
    groundLayerGL: { isIce: false, isWaterAt: () => false, terrainSpeedAt: (x: number, y: number) => ((x - CX) / 260) ** 2 + ((y - CY + 350) / 200) ** 2 < 1 ? .35 : 1, elevationLevelAt: () => 0, elevationLiftAt: () => 0 },
    tournament: { pools: spawns, reserves: [[], []], gates: [], cultures: ['A', 'B'], waveOut: [5, 5], heirs: [[], []], standing: [new Set(), new Set()], fallen: [[], []], sentries: [0, 0], viewerSquads: [[], []] } }); }
L.spawns = spawns; L.men = SWAP ? [...B, ...A] : [...A, ...B];
const alive = (f: number): any[] => L.men.filter((m: any) => m.hp > 0 && m.f === f);
const rows: string[] = [];
let waved = -1, acc = { ms: 0, rev: 0, turn: 0, flip: 0, jerk: 0, sec: 0 }, gap = { rev: 0, turn: 0, flip: 0, jerk: 0, sec: 0 }, worst = new Map<number, number>();
const kinds: Record<string, any> = {}, shaking = new Map<number, string>(), samples: string[] = [];
const shape = (f: number): string => { const men = alive(f); if (!men.length) return '全灭';
  let same = 0, n = 0; for (let i = 0; i < men.length; i += 3) { const m = men[i]; n++;
    const d = men.filter(o => o !== m).map(o => [(o.x - m.x) ** 2 + (o.y - m.y) ** 2, o.lane === m.lane ? 1 : 0]).sort((a, b) => a[0] - b[0]).slice(0, 6); same += d.reduce((s, q) => s + q[1], 0) / Math.max(1, d.length); }
  const R: number[] = []; for (let l = f * 10; l < f * 10 + 10; l++) { const q = men.filter(m => m.lane === l); if (q.length < 6) continue;
    const x = q.reduce((s, m) => s + m.x, 0) / q.length, y = q.reduce((s, m) => s + m.y, 0) / q.length; R.push(Math.sqrt(q.reduce((s, m) => s + (m.x - x) ** 2 + (m.y - y) ** 2, 0) / q.length)); }
  return `${men.length}人 打${Math.round(men.filter(m => m.st !== 0).length / men.length * 100)}% 同队${Math.round(same / n * 100)}% 散开${Math.round(R.reduce((a, b) => a + b, 0) / Math.max(1, R.length))}${L.regroup?.[f] ? ' ' + L.regroup[f].phase : ''}`; };
const seen: any[] = []; let formed = 0, wrong = 0;
const T0 = Date.now(); let frames = 0, end = -1;
for (let t = 0, n = 0; t < 170 && Date.now() - T0 < 100000; t += DT, n++) {
  for (const m of L.men) { m._x = m.x; m._y = m.y; m._d = m.dir; m._i = m.idlePose; }
  const s0 = performance.now(); L.step(DT); acc.ms += performance.now() - s0; frames++;
  if (WING) for (const f of [0, 1]) { const g = L.regroup[f]; if (!g || g === seen[f]) continue; seen[f] = g;
    const q = L.men.filter((m: any) => m.hp > 0 && m.f === f && m.rg), at = (w: boolean) => q.filter((m: any) => !!spawns[m.lane].wing === w).map((m: any) => m.rg.lat), wings = at(true), main = at(false);
    if (wings.length < 12) continue; formed++; const lo = Math.min(...main), hi = Math.max(...main);
    if (wings.some((l: number) => l > lo && l < hi) || !wings.some((l: number) => l < lo) || !wings.some((l: number) => l > hi)) wrong++; }
  const inGap = waved > 0 && t - waved > 1.5 && !alive(S).some(m => m.foe);
  for (const m of L.men) { if (m.foe || m.st !== 0 || m._x === undefined) { m._vx = 0; m._vy = 0; continue; }
    const vx = m.x - m._x, vy = m.y - m._y, pv = Math.hypot(m._vx ?? 0, m._vy ?? 0), v = Math.hypot(vx, vy);
    const rev = v > .15 && pv > .15 && vx * m._vx + vy * m._vy < -0.2 * v * pv ? 1 : 0;
    let turn = 0, flip = 0;
    if (m.dir !== m._d) { turn = m._pd === m.dir && t - m._pt < .7 ? 1 : 0; m._pd = m._d; m._pt = t; }
    if (!!m.idlePose !== !!m._i) { flip = t - (m._ft ?? -9) < .7 ? 1 : 0; m._ft = t; }
    let jerk = 0; if (v < .02) m._still = (m._still ?? 0) + 1; else { if (m._still > 0 && m._still <= 2) jerk = 1; m._still = 0; }
    for (const q of inGap && m.f === S ? [acc, gap] : [acc]) { q.rev += rev; q.turn += turn; q.flip += flip; q.jerk += jerk; q.sec += DT; }
    const how = m.rg ? '整队·' + m.rg.g.phase : (m.noFoeSec ?? 0) >= 1 ? '归队' : '散开'; const h = kinds[how] ??= { rev: 0, turn: 0, flip: 0, jerk: 0, sec: 0 }; h.jerk += jerk; h.rev += rev; h.turn += turn; h.flip += flip; h.sec += DT;
    if (rev || turn || flip) { const k = (m._ev ??= []); k.push(t); while (k[0] < t - 1.5) k.shift(); if (k.length >= 5) { shaking.set(m.zid, how); if (samples.length < 4 && !m._logged) { m._logged = true; samples.push(`${t.toFixed(1)}秒 #${m.zid} 队${m.lane} ${m.key} ${how} rev${rev} turn${turn} flip${flip} 位(${m.x.toFixed(1)},${m.y.toFixed(1)}) 目标(${m.tx.toFixed(1)},${m.ty.toFixed(1)}) 速(${vx.toFixed(2)},${vy.toFixed(2)}) 推(${m.sepX.toFixed(2)},${m.sepY.toFixed(2)}) 脸${m.dir} 队级目标${L.laneTargets.has(m.lane)}`); } } }
    if (rev && m.f === S) worst.set(m.zid, (worst.get(m.zid) ?? 0) + 1);
    m._vx = vx; m._vy = vy; }
  if (n % 60 === 59 && (waved < 0 ? n % 300 === 299 : t - waved < 30)) rows.push(`${t.toFixed(0)}秒 | 强 ${shape(S)} | 弱 ${shape(W)}`);
  if (waved < 0 && alive(W).length < 25) { waved = t; rows.push(`—— ${t.toFixed(0)}秒：弱方只剩 ${alive(W).length} 人，第二批 800 人从${NEAR ? '近' : '远'}处来`); L.men.push(...wave(W, 80, NEAR ? 300 : CUP ? 800 : 1900).filter(m => !CROWD || m.lane % 10 < 3)); if (MIX) L.men.push(...wave(S as 0 | 1, 50, 300)); L.rosterVer++; L.sideVer++; }
  if (!alive(0).length || !alive(1).length) { end = t; break; }
}
const per = (q: any): string => `来回反向 ${(q.rev / Math.max(1, q.sec)).toFixed(3)}、转脸又转回 ${(q.turn / Math.max(1, q.sec)).toFixed(3)}、走站来回变 ${(q.flip / Math.max(1, q.sec)).toFixed(3)}、一顿一顿 ${(q.jerk / Math.max(1, q.sec)).toFixed(3)} 次/人·秒`;
console.log(`种子 ${SEED}${OFF ? ' 关' : ' 开'}${SWAP ? ' 左右互换' : ''}${NEAR ? ' 近' : ''}\n${rows.join('\n')}\n空档：${per(gap)}（${gap.sec.toFixed(0)} 人·秒）\n全场：${per(acc)}\n${Object.entries(kinds).map(([k, q]) => `  ${k}：${per(q)}（${q.sec.toFixed(0)} 人·秒）`).join('\n')}\n连着抖的人：${shaking.size}（1.5 秒里来回 5 次以上）${[...new Set(shaking.values())].join('、')}\n${samples.join('\n')}\n最抖 5 人反向次数：${[...worst.values()].sort((a, b) => b - a).slice(0, 5).join('、')}\n结束 ${end.toFixed(0)}秒 强余 ${alive(S).length} 弱余 ${alive(W).length} 每帧推演 ${(acc.ms / frames).toFixed(2)}ms 用时 ${((Date.now() - T0) / 1000).toFixed(0)}秒`);
if (WING) { console.log(`两翼整队 ${formed} 次，翼队没在最外侧 ${wrong} 次`); if (!formed || wrong) process.exit(1); }
