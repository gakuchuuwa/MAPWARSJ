/**
 * 战术战斗撞色时乱入者的对手换反差色自检（陆战、海战、晋级赛同一套）：不开游戏。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-away-colors.mts
 */
import { baseFactionId, colorsClash, contrastColorFor, paintColorOf, paintId } from '../src/data/AwayColors';
import { flagShapeOfFaction } from '../src/data/FlagShapes';
import { HISTORICAL_FACTION_COLORS as C } from '../src/data/HistoricalFactionColors';

(globalThis as any).window = globalThis;
const { FactionTintSystem } = await import('../src/systems/tinting/FactionTintSystem');

let bad = 0;
const ok = (cond: boolean, what: string) => { console.log(`${cond ? '合格' : '不合格'}  ${what}`); if (!cond) bad++; };
const ids = Object.keys(C), used = new Map<string, number>();
let pairs = 0, clash = 0, stuck = 0;
for (const a of ids) for (const d of ids) {
    if (a === d) continue;
    pairs++;
    if (!colorsClash(C[a], C[d])) continue;
    clash++;
    const contrast = contrastColorFor(C[a], C[d])!;
    used.set(contrast, (used.get(contrast) ?? 0) + 1);
    if (colorsClash(contrast, C[a])) stuck++;
}
console.log(`全部势力两两对阵，撞色的占 ${(clash / pairs * 100).toFixed(0)}%；反差色用到 ${[...used].map(([c, n]) => `${c} ${(n / clash * 100).toFixed(0)}%`).join('、')}`);
ok(stuck === 0, '对手换了反差色的，没有一场还撞着乱入者一方');
const romeColor = '#AE3139';   // 与挪威 #A92F36 近乎同色（撞色条件缩小后，原罗马共和国红已分得开）
const rome = contrastColorFor(C.nuowei, romeColor);
ok(!!rome, `挪威 ${C.nuowei} 打近乎同色的 ${romeColor}：挪威不变，对手换 ${rome}`);
ok(contrastColorFor('#DF0000', '#1F4FB0') === null, '红对蓝分得开，不换');
ok(contrastColorFor('#DF0000', '#F2B61C') === null, '红对黄分得开，不换');
ok(contrastColorFor('#1F4FB0', '#2352B2') === '#D99A1E', '蓝对蓝，对手换互补的金黄');
ok(contrastColorFor('#D0281E', '#D42B20') === '#1A8C8C', '红对红，对手换互补的青碧');
ok(contrastColorFor(C.nansong, C.donghan) === '#1A8C8C', '南宋对东汉同是红旗，对手换互补的青碧');
const id = paintId('luoma_gongheguo', rome!);
ok(/^[\w-]+$/.test(id) && baseFactionId(id) === 'luoma_gongheguo' && paintColorOf(id) === rome && paintColorOf('nuowei') === null, `编号 ${id} 能还原，也能当样式类名`);
ok(flagShapeOfFaction(id) === flagShapeOfFaction('luoma_gongheguo'), '换色不换旗形');
FactionTintSystem.bindFactionManager({ getFactions: () => [], getFactionColor: () => '#123456' } as any);
const t = FactionTintSystem.getTintColor(id), own = FactionTintSystem.getTintColor('luoma_gongheguo');
ok(FactionTintSystem.getTintHex(id) === rome && t?.r === parseInt(rome!.slice(1, 3), 16) && own?.r === 0x12, '兵的染色跟着反差色走，原色不受影响');
console.log(bad ? `不合格 ${bad} 项` : '全部合格');
process.exit(bad ? 1 : 0);
