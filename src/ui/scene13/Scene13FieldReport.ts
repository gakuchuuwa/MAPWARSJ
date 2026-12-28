/**
 * 战场点数（2026-12-28 主人「战术地图上多介绍实时战斗」）：把场上的兵数一遍，给乱斗解说报实况用。
 * 只数、不改战局；每 0.4 秒最多一次，见 MeleeNarrator。人数都换算成兵数。
 */
import type { FieldReport } from '../../player/MeleeCommentary';
import { rowClassOf, type LegionRowClass } from '../../types/LegionRowOrder';
import type { Scene13WarLayer } from '../Scene13WarLayer';
import type { LegionTally } from './LegionTally';
import { flanking, hunting } from './Scene13CavalryFlank';
import { RANGED_TYPES } from './Scene13UnitTables';
import type { WarBuilding, WarMan } from './Scene13Types';

const classOf = new Map<string, LegionRowClass>();
const cls = (key: string): LegionRowClass => {
    let c = classOf.get(key);
    if (!c) classOf.set(key, c = rowClassOf(key));
    return c;
};
/** 城里的塔都登记在守方建筑里（arrowTowers 只有老式布局才用） */
const isTower = (b: WarBuilding): boolean => b.f === 1 && b.hp > 0 && !b.sprite.destroyed && /TOWER|OUTPOST|KEEP/.test(b.bld?.name ?? '');
/** 箭塔射程按最近的一档算（trackCityBuilding：320／360／400） */
const TOWER_REACH = 320;
/** 一翼双方合起来不到这么多精灵就不论胜负 */
const WING_MIN = 40;

export function fieldReport(w: Scene13WarLayer, tally: LegionTally): FieldReport {
    const per = w.troopsPerSprite, corps: FieldReport['corps'] = [{}, {}], pairs = new Map<string, FieldReport['clash'][number]>();
    const flank: [number, number] = [0, 0], hunt: [number, number] = [0, 0], guard: [number, number] = [0, 0];
    const siege = w.battleType === 'siege', ringed = siege && w.siegeWithWalls;
    const [A, D] = w.spawnBases, u = w.advanceVec[0], v = w.sideVec[0], span = (D.x - A.x) * u.x + (D.y - A.y) * u.y;
    const lat: { f: 0 | 1; s: number; n: number }[] = [];
    let atGate = 0, inside = 0, frontSum = 0, frontN = 0, sum = 0, sum2 = 0, men = 0, ahead = -Infinity, facing = Infinity;
    for (const m of w.men) {
        if (m.hp <= 0 || m.siegeW || m.hero) continue;
        const f = m.f, n = Math.max(1, m.pop), troops = n * per, c = cls(m.key), dx = m.x - A.x, dy = m.y - A.y;
        corps[f][c] = (corps[f][c] ?? 0) + troops;
        if (w.lineup ? !!m.leads && m.leads === w.sideGeneralId[f] : w.spawns[m.lane]?.commander) guard[f] += troops;
        const behind = hunting(w, m), round = !behind && flanking(m);
        if (behind) hunt[f] += troops; else if (round) flank[f] += troops;
        if (ringed && f === 0 && w.insideRing(m.x, m.y)) inside += troops;
        const along = dx * u.x + dy * u.y;
        if (f === 0) ahead = Math.max(ahead, along); else if (!m.guardPost) facing = Math.min(facing, along);
        const foe = m.st !== 0 ? m.foe : null;   // st：0＝走，1＝出手，2＝远程兵被贴身改用白刃
        if (!foe || foe.hp <= 0) continue;
        if ('sprite' in foe) {
            if (f === 0 && (foe as WarBuilding).key === 'STONE_GATE') atGate += troops;
            continue;
        }
        const on = cls((foe as WarMan).key), key = `${f}${c}${on}`, pair = pairs.get(key);
        if (m.st === 1) {   // 弓弩手叫人贴身、改用白刃的，不算他在放箭
            if (pair) pair.men += troops; else pairs.set(key, { f, by: c, on, men: troops });
        }
        // 战线、两翼只看短兵相接的：放箭的站在后头，绕到背后的也不算
        if (behind || round || m.st === 1 && RANGED_TYPES.has(m.key)) continue;
        frontSum += along * n;
        frontN += n;
        const s = dx * v.x + dy * v.y;
        lat.push({ f, s, n });
        sum += s * n;
        sum2 += s * s * n;
        men += n;
    }
    // 左右两翼：交手的人里，离中线远过半个标准差的各算一翼。攻方朝 u 走，横轴正向在他右手边
    let wings: FieldReport['wings'] = null;
    if (!siege && men >= WING_MIN * 3) {
        const mid = sum / men, sd = Math.sqrt(Math.max(0, sum2 / men - mid * mid)), left = [0, 0], right = [0, 0];
        for (const x of lat) if (x.s < mid - sd * 0.5) left[x.f] += x.n; else if (x.s > mid + sd * 0.5) right[x.f] += x.n;
        const l = left[0] + left[1], r = right[0] + right[1];
        if (sd > 120 && l >= WING_MIN && r >= WING_MIN) wings = [left[0] / l, right[0] / r];
    }
    let walls: FieldReport['walls'] = null;
    if (ringed && w.wallGates.length) {
        const gates = w.wallGates.filter(b => b.f === 1 && b.key === 'STONE_GATE').map(b => b.section?.gate ?? b);
        const gate = gates.length ? Math.min(...gates.map(b => Math.max(0, b.hp) / Math.max(1, b.maxHp))) : 1;
        const towers = w.defBuildings.filter(isTower), near = (m: WarMan): boolean => towers.some(t => (t.x - m.x) ** 2 + (t.y - m.y) ** 2 < TOWER_REACH ** 2);
        let underFire = 0;
        for (const m of w.men) if (m.f === 0 && m.hp > 0 && !m.siegeW && near(m)) underFire += Math.max(1, m.pop) * per;
        walls = { gate, towers: towers.length, underFire, atGate, inside };
    }
    const kills = tally.slain(), slain: FieldReport['slain'] = [[], []];
    tally.legions.forEach((x, i) => {
        const had = slain[x.f].find(s => s.id === x.generalId);
        if (had) had.men += kills[i] * per; else slain[x.f].push({ id: x.generalId, men: kills[i] * per });
    });
    for (const list of slain) list.sort((x, y) => y.men - x.men);
    return {
        corps, clash: [...pairs.values()].sort((x, y) => y.men - x.men), flank, hunt, guard, wings, walls, slain,
        regroup: [w.regroup[0]?.phase ?? null, w.regroup[1]?.phase ?? null],
        front: !siege && frontN >= WING_MIN && span > 0 ? frontSum / frontN / span : null,
        gap: !siege && Number.isFinite(ahead) && Number.isFinite(facing) ? facing - ahead : null,
    };
}
