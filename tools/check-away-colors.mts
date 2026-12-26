/**
 * 晋级赛撞色换客场色自检：不开游戏。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-away-colors.mts
 */
import { awayColorFor, baseFactionId, colorsClash, paintColorOf, paintId } from '../src/data/AwayColors';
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
    const away = awayColorFor(C[a], C[d])!;
    used.set(away, (used.get(away) ?? 0) + 1);
    if (colorsClash(away, C[d])) stuck++;
}
console.log(`全部势力两两对阵，撞色的占 ${(clash / pairs * 100).toFixed(0)}%；客场色用到 ${[...used].map(([c, n]) => `${c} ${(n / clash * 100).toFixed(0)}%`).join('、')}`);
ok(stuck === 0, '换了客场色的，没有一场还撞着守方');
const rome = awayColorFor(C.luoma_gongheguo, C.nuowei);
ok(!!rome, `罗马共和国 ${C.luoma_gongheguo} 打挪威 ${C.nuowei}：罗马换 ${rome}`);
ok(awayColorFor('#DF0000', '#1F4FB0') === null, '红对蓝分得开，不换');
ok(awayColorFor('#DF0000', '#F2B61C') === null, '红对黄分得开，不换');
ok(awayColorFor('#1F4FB0', '#2A5EA0') === '#D0281E', '蓝对蓝，攻方换朱红');
const id = paintId('luoma_gongheguo', rome!);
ok(/^[\w-]+$/.test(id) && baseFactionId(id) === 'luoma_gongheguo' && paintColorOf(id) === rome && paintColorOf('nuowei') === null, `编号 ${id} 能还原，也能当样式类名`);
ok(flagShapeOfFaction(id) === flagShapeOfFaction('luoma_gongheguo'), '换色不换旗形');
FactionTintSystem.bindFactionManager({ getFactions: () => [], getFactionColor: () => '#123456' } as any);
const t = FactionTintSystem.getTintColor(id), own = FactionTintSystem.getTintColor('luoma_gongheguo');
ok(FactionTintSystem.getTintHex(id) === rome && t?.r === parseInt(rome!.slice(1, 3), 16) && own?.r === 0x12, '兵的染色跟着客场色走，原色不受影响');
console.log(bad ? `不合格 ${bad} 项` : '全部合格');
process.exit(bad ? 1 : 0);
