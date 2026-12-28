/**
 * 商船：战略地图上来往的货船、玩家环球航行坐的船。
 *   船型大多直接取战船谱里本来就能载货的帆船；古地中海、北欧那几百年没有合用的，补在这里。
 *   一律卸掉盾牌、撞角、火炮，少量水手，本色帆，不挂旗。
 */
import { BASE, SHIPS } from './types.mjs';
import { liveryOf } from './fleets.mjs';
import { LiveShip, packMesh } from './live.mjs';
const { round, long, sq, lat, M } = BASE, WARM = [150, 104, 62], DARK = [84, 60, 42];
export const TRADERS = {
    corbita: { n: '罗马圆腹商船', y: [-600, 650], why: '奥斯蒂亚、比布鲁斯石刻上的运粮船：圆腹、大横帆、船首斜桅小帆、双侧舵；马德拉格德吉安沉船长约 40 米，寻常商船二十来米', ...round(24, 7.4, 3, { sb: 1.8, ss: 2.8, hull: [132, 90, 54], bands: [[.86, 1, 'TRIM']] }), tiers: [{ t0: -.86, t1: -.50, h: 1.7, in: .84, c: WARM, win: { n: 2 } }], masts: [{ t: .04, h: 15, sail: sq(12, 8.6, { pat: 0 }) }, { t: .74, h: 7, rake: .5, stay: 0, rig: 0, sail: sq(4.6, 3.4, { pat: 0 }) }], x: [['steer', { len: 6 }]], crew: M('greek', 8, { hat: 0 }) },
    serce: { n: '拜占庭三角帆商船', y: [600, 1200], why: '亚瑟阿达（7 世纪）、塞尔切利马尼（11 世纪）两条沉船：短而宽、平底、两桅三角帆', ...round(18, 6, 2.4, { sb: 1.4, ss: 1.8, hull: [128, 88, 54] }), masts: [{ t: .34, h: 12, sail: lat(0, 12, { pat: 0 }) }, { t: -.26, h: 10, stay: .5, sail: lat(0, 9, { pat: 0 }) }], x: [['steer', { len: 5 }]], crew: M('greek', 7, { hat: 0 }) },
    knarr: { n: '北欧货船', y: [750, 1250], why: '斯库勒莱乌 1 号：长 16 米、宽 4.8 米，舷高腹宽，靠一面横帆走冰岛、格陵兰', ...long(16, 4.8, 2.1, { sb: 2.2, ss: 2.2, hull: [128, 88, 54], bands: [[.88, 1, DARK]], thwarts: 5 }), masts: [{ t: .04, h: 11, sail: sq(9.4, 7, { pat: 0 }) }], x: [['steer', { len: 4 }]], crew: M('norse', 6, { hat: 0 }) },
};
const DROP = new Set(['ram', 'shields', 'guns', 'trebuchet', 'ballista', 'catapult', 'eyes']);
/** 商船的模型：legion 只用来定当地的船身漆色和水手穿着 */
export function tradeShip(id, legion) {
    const { flag, ...q } = TRADERS[id] ?? SHIPS[id], ly = liveryOf(legion), crew = q.crew && { ...q.crew, n: Math.min(8, q.crew.n ?? 8), sh: null, sp: 0, spf: 0, bow: 0 };
    const spec = { id, ...q, flag: 0, x: (q.x ?? []).filter(v => !DROP.has(v[0])), ...(crew ? { crew } : {}) };
    const s = new LiveShip(spec, { ...ly, liv: { ...ly.liv, SAIL: [214, 197, 160], SAIL2: [196, 172, 132], PAT: 0 }, seed: id, sail: 1, pack: 1, flag: false, stuck: 0 }).build();
    return { ...packMesh(s), id, L: q.L, B: q.B, H: q.H, oar: Math.max(0, ...(q.oars ?? []).map(o => o.len)) };
}
