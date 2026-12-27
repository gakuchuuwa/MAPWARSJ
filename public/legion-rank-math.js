/** 军团战力榜的算法，网页和自检共用。只算晋级赛：双方都是五将各一万兵，不加史实胜负，才比得出军团强弱。 */

/** 起步垫两万人的平手仗（正好约一场的量）：场次少的军团不会凭一场大胜大败冲到头尾 */
const PRIOR = 20000;
/** 上阵不足这么多场，先不排名次 */
export const MIN_BATTLES = 5;

/**
 * 战力按「谁斩了谁」算，对手强弱算在内：战力 150 的军团碰上战力 100 的，每折 100 人能斩 150 人。
 * 100＝全体军团的中等水平。
 */
export function rankLegions(records) {
    const rows = new Map(), duels = new Map();
    const row = (name) => rows.get(name) ?? rows.set(name, { name, battles: 0, wins: 0, kills: 0, losses: 0, power: 100 }).get(name);
    for (const r of records) {
        if (r.kind !== '晋级赛') continue;
        // 一场里同一方两位武将带同一支军团，只算一场
        for (const [f, side] of [[0, 'attacker'], [1, 'defender']]) {
            const fought = new Set(r.pairs.map(p => r.legions[p[f]].legion));
            for (const name of fought) { row(name).battles++; if (r.winner === side) row(name).wins++; }
        }
        for (const [a, b, ab, ba] of r.pairs) {
            const x = r.legions[a].legion, y = r.legions[b].legion;
            row(x).kills += ab; row(x).losses += ba;
            row(y).kills += ba; row(y).losses += ab;
            if (x === y) continue;   // 同一支军团打自己，分不出强弱
            for (const [me, foe, win] of [[x, y, ab], [y, x, ba]]) {
                const list = duels.get(me) ?? duels.set(me, new Map()).get(me), d = list.get(foe) ?? { win: 0, all: 0 };
                d.win += win; d.all += ab + ba;
                list.set(foe, d);
            }
        }
    }
    let power = new Map([...rows.keys()].map(k => [k, 1]));
    for (let step = 0; step < 300; step++) {
        const next = new Map();
        for (const [me, s] of power) {
            let win = PRIOR / 2, share = PRIOR / (s + 1);
            for (const [foe, d] of duels.get(me) ?? []) { win += d.win; share += d.all / (s + power.get(foe)); }
            next.set(me, win / share);
        }
        const moved = Math.max(0, ...[...next].map(([k, v]) => Math.abs(v / power.get(k) - 1)));
        power = next;
        if (moved < 1e-6) break;
    }
    for (const r of rows.values()) r.power = 100 * power.get(r.name);
    return [...rows.values()].sort((a, b) => b.power - a.power);
}

/** 文件里一行一场；写到一半断电的残行跳过，同一场补写两遍只算一次 */
export function parseRecords(text, pending = []) {
    const seen = new Map();
    for (const line of text.split('\n')) {
        if (!line.trim()) continue;
        try { const r = JSON.parse(line); if (r?.id && r.pairs) seen.set(r.id, r); } catch { /* 残行 */ }
    }
    for (const r of pending) seen.set(r.id, r);
    return [...seen.values()].sort((a, b) => a.at < b.at ? -1 : 1);
}
