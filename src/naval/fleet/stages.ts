/**
 * 新海战逐场场面：水道什么样、岸在哪、海什么颜色、谁从哪边来、先后怎么打。
 * 手工登记的在这里，按布阵表自动搭的在 layout.ts；全部海战均走新海战场面。坐标一律用米，战场中心为原点，x 东、y 南。
 * 场面按「攻方在右」登记；攻方该在左边时整张转半圈（turned），不照镜子。
 */
import { rise, rough } from '../ships/shore.mjs';
import type { NavalSide } from '../NavalBattleSim';
import type { SeaLook } from './FleetGL';

/**
 * 号令：hold 原地列阵；back 船首朝敌倒桨后退；lane 顺着自己那一列往前开，近了就打；free 各船自己找敌船打。
 * flank 先绕到泊位登记的 goal 再说（两翼夹射用）；post 开到 goal 停住，只放箭不靠帮（隔着水射火箭、撤下来避风）。v 航速（米/秒，按场景时间）
 */
export interface FleetOrder { t: number; do: 'hold' | 'back' | 'lane' | 'free' | 'flank' | 'post'; v?: number }
/**
 * 一条船开战时的位置。second＝排在第二排，等前头有空档再上；
 * tie＝大索拴在一起，走不了；moor＝下了锚，起锚要工夫；wave＝听 waves 里第几套号令（1 起）；goal＝绕到哪去。
 */
export interface FleetBerth { x: number; y: number; rot: number; second?: boolean; tie?: boolean; moor?: boolean; wave?: number; goal?: readonly [number, number]; g?: string; role?: string;
    /** 这一条另换船型（盟军的船、番船）；bulk 船力占几份；brand 是点着了去撞的火船 */
    ship?: string; bulk?: number; brand?: boolean;
    /** 棕缆系石横锁水口的船：让人靠上砍断了缆，就顺水横漂，不再挡路 */
    cable?: boolean }
export interface FleetSideStage {
    /** 每条船开战时的位置：x、y、朝向；按旗舰、前锋、主力、后队的顺序发 */
    berths: (n: number) => FleetBerth[];
    orders: readonly FleetOrder[];
    /** 分头行动的几路各听各的 */
    waves?: readonly (readonly FleetOrder[])[];
    /** 火箭：从第几秒起射、几成是火箭 */
    fire?: { from: number; share: number };
    /** 船有多好点着：1 平常；涂了泥、蒙了湿毡的往下压；张着油绢帆的往上加，着了也难救 */
    dry?: number;
    /** 蒙着布帐、举盾伏着靠上去：到这一秒为止不还手，挨箭也伤得少 */
    screen?: number;
    /** 溃散时还能砍断大索冲出去的有几条，其余的落旗不走 */
    cut?: number;
    /** 船力（含士气）掉到几成就溃散 */
    breakAt: number;
    /** 每条船上放箭的人多不多（一轮几支） */
    archers: number;
    /** 队形有多乱：0 整齐，1 各顾各，挤在一起会自己撞自己 */
    loose: number;
    /** 多爱靠帮：1 平常，载重步兵多、靠抓钩吊桥吃饭的往上加 */
    board?: number;
    /** 火炮：第几秒起放、打多远（米）、装填几秒；close 不留炮距、直接贴上去 */
    guns?: { from?: number; range?: number; reload?: number; close?: boolean };
    /** 放箭的人里几成改放火枪、火铳：平常由船型和时代定（ships/arms.mjs），史书另有说法的场次才写 */
    muskets?: number;
    /** 铁链大钩：钩住了比自己小得多的船，拽一下沉一条；到第几秒为止（风停了船动不了，就钩不着了） */
    hook?: { to: number };
    /** 伏兵用哪种船，不写就用军团的前锋船 */
    scout?: string;
    /** 溃散往哪边逃（朝向） */
    exit: number;
    /** 【敌】伏兵从哪进场 */
    ambush: readonly (readonly [number, number, number])[];
}
/** 横拦水道的障碍物：浮桥斗楼、横江铁锁、木桩水栅、江底铁锥 */
export interface FleetBarrier {
    kind: 'bridge' | 'chain' | 'boom' | 'stakes';
    x: number; y0: number; y1: number;
    side: NavalSide;
    /** 每节结实程度（默认 1.2）；burn 能不能被火烧断 */
    hp?: number; burn?: boolean;
}
export interface FleetStage {
    /** 画出来的范围：左、上、宽、高 */
    world: readonly [number, number, number, number];
    /** 岸的高度场，水里为负 */
    height: (x: number, y: number) => number;
    sea: SeaLook;
    /** 岸上营寨：中心 x、y，宽、深 */
    camps: readonly (readonly [number, number, number, number])[];
    /** 画面上哪边是北（方位角，默认朝上）：史书写明风从谁那边来的场次，风向靠它对上 */
    north?: number;
    /** 半路起的大风：第几秒起、几时最猛、几时过去，往哪边刮（方位角） */
    storm?: { from: number; full: number; to: number; wind: number };
    /** 夜里开打，到第几秒天亮；dusk 打到第几秒天黑；night 整场夜战 */
    dawn?: number; dusk?: number; night?: boolean;
    /** 风一直往哪边刮（方位角）：史书只说「顺风」、没写方向的场次 */
    wind?: number;
    /** 到第几秒忽然风停（黄天荡无风日，海舟动不了） */
    calm?: number;
    /** 史书记作相持未决的仗：哪一方的船力折到几成就收手，两边都还剩着船（黄天荡） */
    part?: { side: NavalSide; at: number };
    /** 潮水／江流：最急时每秒几米、第几秒转向（不转向就写 -999）、往哪边流 */
    tide?: { v: number; turn: number; dir: number };
    /** 岸上火力点：火炮（缺省）、回回巨炮（trebuchet）、岸上投火（fire） */
    forts?: readonly { x: number; y: number; side: NavalSide; n: number; kind?: 'gun' | 'trebuchet' | 'fire' }[];
    /** 横江障碍物：浮桥、铁锁、水栅、铁锥 */
    barriers?: readonly FleetBarrier[];
    /** 岸上观战的高座（薛西斯在埃加列奥斯山脚设座；采石矶完颜亮高台挥小红旗） */
    seat?: readonly [number, number];
    /** 高座是谁的：缺省薛西斯；jin＝完颜亮的高台 */
    seatOf?: 'jin';
    /** 岸上列阵的步兵、骑兵：中心 x、y，宽、深；x＞0 是攻方的人 */
    troops?: readonly { x: number; y: number; w: number; d: number; horse?: boolean }[];
    /** 打起来以后镜头最少框多宽（米）：岸上有巨炮、人马的场次放宽些，别推得看不见岸 */
    wide?: number;
    /** 江面窄，镜头上下最多看到离江心多远（米），免得半个画面都是岸 */
    rim?: number;
    /** 连船四周起楼棚：崖山「四周起楼棚如城堞」；江湖上那几场史书没写，不起 */
    sheds?: boolean;
    /** 守方的船烧掉几成以后，火延到岸上守方的营寨（赤壁） */
    campFire?: number;
    /** 火船后头各系一条走舸，点了火的人靠它脱身（赤壁） */
    skiffs?: boolean;
    /** 转过半圈的场面：岸照原样建，画的时候整块转过去 */
    from?: FleetStage;
    attacker: FleetSideStage;
    defender: FleetSideStage;
}

const PI = Math.PI;
/** 横列：头一排 k 条占满水道，余下的排在后一排的空档里；旗舰居中 */
function ranks(n: number, x: number, y0: number, y1: number, rot: number, first: number, back: number) {
    const k = Math.min(n, first), out: FleetBerth[] = [], c = Math.cos(rot);
    const fill = (m: number, xx: number, a: number, b: number) => { const o = []; for (let i = 0; i < m; i++) o.push({ x: xx, y: a + (b - a) * (i + .5) / m, rot }); return o.sort((p, q) => Math.abs(p.y - (a + b) / 2) - Math.abs(q.y - (a + b) / 2)); };
    out.push(...fill(k, x, y0, y1)); if (n > k) out.push(...fill(n - k, x - c * back, y0, y1).map((b) => ({ ...b, second: true })));
    return out;
}

export const STAGES: Record<string, FleetStage> = {
    /**
     * 萨拉米斯 前 480 年：上头是阿提卡（薛西斯设座观战），下头是萨拉米斯岛。
     * 希罗多德卷八 84：希腊人先倒桨后退，眼看要靠岸，帕勒涅人阿梅尼阿斯先冲出去撞上一条船，别的船跟着上；
     * 卷八 86：希腊人打得有秩序，波斯人乱了队形；埃斯库罗斯《波斯人》：船挤在窄处帮不上忙，自己人的铜撞角撞断自己人的桨。
     * 卷八 91：埃吉纳人在水道口截住往外逃的。
     */
    evt_0082: {
        world: [-440, -330, 880, 660],
        height: (x, y) => Math.max(rise(-y - 168 + rough(x, y) - (x + 60) * .04, 62, 170), rise(y - 176 + rough(x + 400, y) * 1.1 + (x < -120 ? (-120 - x) * .28 : 0), 42, 130)),
        sea: { deep: [20, 62, 84], light: [60, 118, 132], chop: .8, fine: 1, wave: 1.25 },
        camps: [[78, -222, 84, 40]],
        seat: [2, -186],
        attacker: {
            // 四列鱼贯驶入
            berths: (n) => { const out = []; for (let i = 0; i < n; i++) { const c = [1, 2, 0, 3][i % 4], r = Math.floor(i / 4); out.push({ x: 108 + r * 52 + [6, 0, 14, 20][c] + Math.sin(i * 5.1) * 7, y: -99 + c * 66 + Math.sin(i * 2.7) * 8, rot: PI + Math.sin(i * 1.7) * .08 }); } return out; },
            orders: [{ t: 0, do: 'lane', v: 3.1 }, { t: 46, do: 'free' }],
            breakAt: .36, archers: 6, loose: 1, exit: 0,
            ambush: [[-330, -70, 0], [-345, -20, 0], [-330, 40, 0]],
        },
        defender: {
            berths: (n) => ranks(n, -62, -146, 150, 0, 17, 52),
            orders: [{ t: 0, do: 'hold' }, { t: 12, do: 'back', v: 2 }, { t: 31, do: 'free' }],
            breakAt: .22, archers: 3, loose: .15, exit: PI,
            ambush: [[340, 120, PI], [350, 70, PI], [345, -80, PI]],
        },
    },
};

/** 整张场面转半圈（等于换到对岸去看） */
export function turned(s: FleetStage): FleetStage {
    const [x, y, w, h] = s.world, side = (q: FleetSideStage): FleetSideStage => ({ ...q, exit: q.exit + PI, berths: (n) => q.berths(n).map((b) => ({ ...b, x: -b.x, y: -b.y, rot: b.rot + PI, goal: b.goal && [-b.goal[0], -b.goal[1]] as const })), ambush: q.ambush.map(([a, b, r]) => [-a, -b, r + PI] as const) });
    return { from: s, north: (s.north ?? -PI / 2) + PI, storm: s.storm && { ...s.storm, wind: s.storm.wind + PI }, dawn: s.dawn, dusk: s.dusk, night: s.night, rim: s.rim, part: s.part, wind: s.wind === undefined ? undefined : s.wind + PI, calm: s.calm, tide: s.tide && { ...s.tide, dir: s.tide.dir + PI }, forts: s.forts?.map((f) => ({ ...f, x: -f.x, y: -f.y })), barriers: s.barriers?.map((b) => ({ ...b, x: -b.x, y0: -b.y1, y1: -b.y0 })), seat: s.seat && [-s.seat[0], -s.seat[1]], sheds: s.sheds, wide: s.wide, campFire: s.campFire, skiffs: s.skiffs, world: [-x - w, -y - h, w, h], height: (a, b) => s.height(-a, -b), sea: { ...s.sea, wave: s.sea.wave + PI }, camps: s.camps.map(([a, b, c, d]) => [-a, -b, c, d] as const), attacker: side(s.attacker), defender: side(s.defender) };
}
