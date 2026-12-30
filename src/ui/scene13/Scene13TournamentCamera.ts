import type { TournamentShot } from '../../audio/TournamentAudio';
import type { Scene13WarLayer } from '../Scene13WarLayer';
import { LAST_FEW, countsAsTroop } from './Scene13Finale';
import type { WarCorpse, WarMan, WarSpawn } from './Scene13Types';

type Point = { x: number; y: number };
type CloseUp = 'skill' | 'breach' | 'last' | 'viewer';
type Side = 0 | 1;
type Watching = 'melee' | 'ranged' | 'siege' | 'march';

/** 🔴 [2026-12-30 主人定] 每次跨屏移动镜头（开局除外）先拉远到 80%，到位后越推越慢、用 120 秒推到 180%（一分钟、一分半主人都嫌快）；放计保持 80%，首次破石门 140%，最后一个兵 180% */
const ZOOM: Record<Exclude<CloseUp, 'viewer'>, number> = { skill: 0.8, breach: 1.4, last: 1.8 };
const PUSH_FROM = 0.8, PUSH_TO = 1.8, PUSH_SEC = 120, PUSH_POWER = 2;
/** 开局远景停几秒 */
const OPEN_SEC = 3;
/** 🔴 [2026-12-30 主人「开局全景推的也快」] 开局从全景推到 80% 约 10 秒（原约 4 秒）：每秒变约一成七，快到时放缓，收到与慢推起步同速，两段接得上 */
const OPEN_RATE = 0.16, OPEN_EASE = 0.5, PUSH_RATE = (PUSH_TO - PUSH_FROM) * PUSH_POWER / PUSH_SEC / PUSH_FROM;
/** 推拉最快每秒变约三成半，起步收尾都放缓，不猛推猛拉 */
const ZOOM_RATE = 0.35;
/** 一处交战至少多少个兵在动手；场上人少时按人少的一方降 */
const BATTLE_MEN = 20;
/** 隔多远以内算近战：贴身 65 加最大的体型半径，留一点余量 */
const MELEE_DIST = 120;
/** 别处热闹到眼前的几倍才换过去，且眼前至少看了多久（秒） */
const LIVELIER = 1.5, MIN_WATCH = 18;
/** 两处都打得大（另一处不少于眼前一半），各看多久（秒） */
const TURN_SEC = 30;
/** 后几批出阵：空档里看新主将那队几秒；出来超过多久还没轮到就不看了（秒） */
const ARRIVE_SEC = 4, ARRIVE_WAIT = 20;
/** 观众的兵上阵：每队在画面里露够几秒；过去看一趟最多几秒；多久没轮到就不看了（秒） */
const VIEWER_SEC = 4, VIEWER_TRIP = 8, VIEWER_WAIT = 60;
/** 有交战时，两趟看观众至少隔多久；刚看完放计、破门，先在战场上停多久（秒） */
const VIEWER_GAP = 25, VIEWER_REST = 6;
/** 画面中间的人不到最密处几成就挪过去，两次挪动至少隔多久（秒）；不到三成算空了，两秒就挪 */
const LIVELY = 0.6, EMPTY = 0.3, STILL_SEC = 10;

function within<T extends Point>(points: readonly T[], at: Point, w: number, h: number): T[] {
    return points.filter(p => Math.abs(p.x - at.x) < w / 2 && Math.abs(p.y - at.y) < h / 2);
}

function centroid(points: readonly Point[]): Point {
    return { x: points.reduce((s, p) => s + p.x, 0) / points.length, y: points.reduce((s, p) => s + p.y, 0) / points.length };
}

/** 画面正中（半宽半高）有几个 */
function core(points: readonly Point[], at: Point, w: number, h: number): number {
    return within(points, at, w / 2, h / 2).length;
}

/** 这一屏里最密的一团。不取整屏平均，免得两团人分在两边、画面对着中间空地 */
function heart(points: readonly Point[], at: Point, w: number, h: number): Point {
    const here = within(points, at, w, h);
    let best = here[0], top = 0;
    for (let i = 0; i < here.length; i += Math.ceil(here.length / 30)) {
        const n = core(here, here[i], w, h);
        if (n > top) { top = n; best = here[i]; }
    }
    return centroid(within(here, best, w / 2, h / 2));
}

/** 真的在动手：近战在砍、远程在射。看见敌人还在走的不算 */
function fighting(m: WarMan): boolean {
    return !!m.st && !!m.foe && m.foe.hp > 0;
}

/**
 * 每局一台导播镜头，所有战术战斗同一套（2026-12-28 主人令「请统一」）。只读战场，所有时长均按观众看到的秒数计算。
 * 🔴 [2026-12-23 主人「看的是交战」] 锁一块战场，不锁人：先近战，再对射，再攻城，同一等里哪一屏动手的兵最多就看哪里，
 * 乱入者、维序者、主将都只算一个兵；没人交战跟大部队。
 * 🔴 [2026-12-29 主人「开局的跟随镜头要跟乱入者这一方」] 开局到两军头一回交手，只跟乱入者那一方的大部队；晋级赛没有乱入者，随机先看一方。
 * 🔴 [2026-12-26 主人「第二批，第三批等出阵的时候，需要运镜吗，需要请改」] 后几批出阵：没人交战才平移过去看新主将带队走几秒；
 * 有交战就不离开，等打完那一批还在路上再去看；一开打马上回战场。
 * 🔴 [2026-12-26 主人「观众应该知道自己上阵了才好吧？当然，不能太频繁换」] 观众的兵上阵，正交战也平移过去看几秒再回战场，见 visitViewers。
 * 🔴 [2026-12-30 主人「每次移动镜头的时候，拉远到80%（开局除外）然后慢慢推进到180%，要用越推越慢的模式」；试看两轮后「还是快，改为120秒」]
 * 开局远景停 3 秒，再用约 10 秒慢慢推到 80%，接着慢推；此后每次跨屏移动镜头（换战场、追援军、看观众、跨屏回战场）先拉远到 80%，到位后按 120 秒缓出曲线越推越慢地推到 180%（同战区微调、行军跟随不拉远）；
 * 放计保持 80% 看全特效，破门拉近到 140%，最后一个兵直接 180% 慢动作特写收场（见 Scene13Finale）。
 */
export class TournamentCamera {
    /** 平时看的地方。看放计、破门时不动它，看完好拉回来 */
    private target?: Point;
    /** 刚看完放计或破门的地方 */
    private leaving?: Point;
    /** 眼下看的是近战、对射、攻城，还是行军 */
    private watching: Watching = 'march';
    /** 这一处看了多久 */
    private since = 0;
    /** 画面停了多久没动 */
    private still = 0;
    /** 这一处停手多久了 */
    private quiet = 0;
    private sampleIn = 0;
    private close?: Point & { kind: CloseUp; left: number; units?: WarMan[] };
    /** 赶上放计、还没看成的破门，放计看完就补 */
    private later?: TournamentCamera['close'];
    /** 刚出阵、还没看过的新一批（主将那队） */
    private arrivals: { units: WarMan[]; left: number; wait: number }[] = [];
    /** 刚上阵、还没在画面里露够的观众兵 */
    private recruits: { uid: string; units: WarMan[]; left: number; wait: number }[] = [];
    /** 这一场已经露过脸的观众。同一人再出兵不再专门去看 */
    private readonly greeted = new Set<string>();
    /** 离上一趟看观众、上一个特写各过了多久 */
    private sinceVisit = Infinity;
    private sinceClose = Infinity;
    private finishing = false;
    /** 画面此刻正中与缩放 */
    private shown?: Point;
    private shownZoom = 1;
    /** 镜头正中最远到得了哪里：画面不许露出地图边，见 Scene13WarLayer.clampTacticalPan */
    private reach = { x: 0, y: 0, dx: Infinity, dy: Infinity };
    private panSpeed = 0;
    private zoomSpeed = 0;
    /** 跨屏移动途中先拉远到 80%，拉到位且落位到目标附近后再开始慢推 */
    private pulling = false;
    /** 当前这一处已经慢推了多少秒（0 → PUSH_SEC，对应 80% → 180%） */
    private pushT = 0;
    /** 手动接管刚放开，第一帧顺着当前倍率接着慢推 */
    private released = false;
    /** 开局远景还剩多久 */
    private opening = OPEN_SEC;
    /** 开局正从全景往 80% 推，还没推到 */
    private entering = true;
    /** 行军时先看哪一方：乱入者那一方；没有乱入者就每场随机 */
    private readonly lead: Side;
    /** 两军交过手没有。没交手以前只跟乱入者一方 */
    private met = false;

    /** mine：乱入者在哪一方，晋级赛不传 */
    constructor(private readonly mine?: Side) {
        this.lead = mine ?? (Math.random() < 0.5 ? 0 : 1);
    }

    /** 供混音联动：远景、破门、放计还是平常 */
    get shot(): TournamentShot {
        if (this.finishing) return 'mid';
        if (!this.close || this.close.kind === 'viewer') return this.opening > 0 ? 'wide' : 'mid';
        return this.close.kind === 'breach' ? 'breach' : 'close';
    }

    /**
     * 🔴 [2026-12-23 主人「武将技能释放的时候，怎么不运镜呀」] 每放一计都平移过去看；两计挨得近，头一计看满三秒就转过去。
     * 破门一座城只有一次（见 Scene13WarLayer.collapseOneWall），遇上放计就先让放计、看完再补；最后一个兵打断一切。units 给出就跟着这些人走。
     */
    focus(kind: CloseUp, at: Point, seconds: number, units?: WarMan[]): void {
        if (this.finishing) return;
        // 看观众的兵时放计、破门照样立刻转过去；那队没露够的，回头再补
        const now = this.close?.kind === 'viewer' ? undefined : this.close, next = { x: at.x, y: at.y, kind, left: seconds, units };
        if (kind === 'last') this.later = undefined;
        else if (now && kind === 'breach') { this.later = next; return; }
        else if (now?.kind === 'breach') { if (now.left > 2) this.later = now; }
        else if (now && !(now.kind === 'skill' && now.left <= 1.5)) return;
        this.close = next;
        this.pulling = false;
        if (kind === 'skill') this.pushT = 0;
        this.sampleIn = 0;
    }

    /** 新一批出阵，交来主将那队；什么时候看由镜头定，见 look */
    arrive(units: WarMan[]): void {
        if (units.length && !this.finishing) this.arrivals.push({ units, left: ARRIVE_SEC, wait: ARRIVE_WAIT });
    }

    /** 观众的一队兵上阵了；什么时候看由镜头定，见 visitViewers */
    enlist(uid: string, units: WarMan[]): void {
        if (units.length && !this.finishing && !this.greeted.has(uid)) this.recruits.push({ uid, units, left: VIEWER_SEC, wait: VIEWER_WAIT });
    }

    /** 刚上阵、还没露够脸的观众：名字写大些 */
    isFresh(uid: string): boolean {
        return !this.greeted.has(uid) && this.recruits.some(r => r.uid === uid);
    }

    /** 放计看哪些中计的兵：眼前画面里就有十个以上，便在眼前看，不飞去另一边 */
    nearby(units: WarMan[], w: number, h: number): WarMan[] {
        const here = this.target ? within(units, this.target, w, h) : [];
        return here.length >= 10 ? here : units;
    }

    /** 手动转场时丢掉已经错过的镜头，恢复时从当前画面平滑接回。 */
    release(): void {
        this.close = this.later = this.leaving = undefined;
        this.arrivals = [];
        this.recruits = [];
        this.pulling = this.entering = false;
        this.released = true;
        this.sampleIn = this.panSpeed = this.zoomSpeed = this.opening = 0;
    }

    /** 越推越慢：80% → 180%，共 PUSH_SEC 秒 */
    private pushZoom(t: number): number {
        const u = Math.max(0, Math.min(1, t / PUSH_SEC));
        return PUSH_FROM + (PUSH_TO - PUSH_FROM) * (1 - (1 - u) ** PUSH_POWER);
    }

    /** 由当前倍率反推慢推已走过几秒，供原地接续慢推 */
    private pushTimeOf(z: number): number {
        if (z <= PUSH_FROM) return 0;
        if (z >= PUSH_TO) return PUSH_SEC;
        const p = (z - PUSH_FROM) / (PUSH_TO - PUSH_FROM);
        return PUSH_SEC * (1 - (1 - p) ** (1 / PUSH_POWER));
    }

    /** 每秒取景五次，平移每帧推进一次，不随推演倍速重复。 */
    update(view: Scene13WarLayer, dt: number, ending: boolean): void {
        const cv = view.canvas;
        if (!cv?.width || !cv.height) return;
        const w = cv.width, h = cv.height, first = !this.target;
        this.since += dt;
        this.still += dt;
        if (this.released) {
            this.released = false;
            this.pushT = this.pushTimeOf(view.tacticalZoom);
        }
        if (ending && !this.finishing) {
            // 收场停在最后倒下的兵那里。自爆的不留尸体，看他炸开的地方
            const fallen = view.finale.corpse ?? this.lastFallen(view) ?? (this.close?.kind === 'last' ? this.close : undefined);
            this.release();
            this.released = false;
            this.finishing = true;
            // 🔴 [2026-12-23 主人「最后以特写收场」] 一直停在特写到退场，不拉回
            if (fallen) this.close = { x: fallen.x, y: fallen.y, kind: 'last', left: Infinity };
        }
        if (this.close && (this.close.left -= dt) <= 0) {
            // 🔴 [2026-12-23 主人「释放武将技后，镜头不拉回呀？放武将技的地方都没人了」] 看完马上重新判断：那里还热闹才留，否则拉回
            const endedKind = this.close.kind;
            this.leaving = { x: this.close.x, y: this.close.y };
            // 这一趟时间用满仍没露够的（贴着战场边、镜头对不正），也算看过，不反复去
            if (endedKind === 'viewer') for (const r of this.recruits) if (this.close.units!.includes(r.units[0])) this.greeted.add(r.uid);
            this.close = this.later;
            this.later = undefined;
            if (!this.close) {
                if (endedKind === 'skill') { this.pulling = false; this.pushT = 0; }
                else if (endedKind === 'last') { this.pulling = true; this.pushT = 0; }
                else if (endedKind === 'breach') { this.pulling = false; this.pushT = this.pushTimeOf(view.tacticalZoom); }
            }
            this.sampleIn = this.sinceClose = 0;
        }
        this.opening -= dt;
        for (const a of this.arrivals) a.wait -= dt;
        this.sampleIn -= dt;
        this.shown = { x: view.worldCX - view.tacticalPanX / view.tacticalZoom, y: view.worldCY - view.tacticalPanY / view.tacticalZoom };
        this.shownZoom = view.tacticalZoom;
        const [mapW, mapH] = view.fieldSize();
        this.reach = { x: view.worldCX, y: view.worldCY, dx: Math.max(0, mapW - w / this.shownZoom) / 2, dy: Math.max(0, mapH - h / this.shownZoom) / 2 };
        if (!this.finishing && this.opening <= 0) this.visitViewers(dt, view.tacticalZoom, w, h);
        if (first || (!this.finishing && this.sampleIn <= 0)) {
            this.watchLast(view.men, view.troopPools, view.finale.dying);
            this.look(view.men, { x: view.worldCX, y: view.worldCY }, w, h);
            this.sampleIn = 0.2;
        }
        const z = view.tacticalZoom;
        const x = view.worldCX - view.tacticalPanX / z, y = view.worldCY - view.tacticalPanY / z;
        const aim = this.close ?? (this.opening > 0 ? { x: view.worldCX, y: view.worldCY } : this.target!);
        // 贴着地图边的地方对不正，移到能到的最近处就算到位，否则会一直停在 80%
        const goal = this.reachable({ x: aim.x, y: aim.y - view.elevationLiftAt(aim.x, aim.y) - 32 });
        const dx = goal.x - x, dy = goal.y - y;
        const pushing = !this.finishing && this.opening <= 0 && (!this.close || this.close.kind === 'viewer');
        if (this.pulling && z <= PUSH_FROM + 0.02 && Math.abs(dx) <= w * 0.2 && Math.abs(dy) <= h * 0.2) {
            this.pulling = false;
            this.pushT = 0;
        }
        if (this.entering && this.opening <= 0 && z >= PUSH_FROM) {
            this.entering = false;
            // 画面总比目标慢一点点，先让出这一点，免得接上慢推时顿一下
            this.pushT = 1 / 1.5;
        }
        if (pushing && !this.pulling && !this.entering) this.pushT = Math.min(PUSH_SEC, this.pushT + dt);
        const target = this.frame(view);
        const distance = Math.hypot(dx, dy) * z, quick = !!this.close || this.finishing;
        const speed = Math.min(w * (quick ? 1 : 0.55), distance * (quick ? 2.8 : 1.2));
        this.panSpeed += (speed - this.panSpeed) * (1 - Math.exp(-9 * dt));
        const step = first || !distance ? 1 : Math.min(1, this.panSpeed * dt / distance);
        const off = Math.log(target.zoom / z);
        // 放计、破门、最后一个兵不等，照平常的快慢过去
        const slow = this.entering && this.opening <= 0 && pushing;
        const rate = slow ? Math.min(OPEN_RATE, PUSH_RATE + off * OPEN_EASE) : Math.max(-ZOOM_RATE, Math.min(ZOOM_RATE, off * 1.5));
        this.zoomSpeed += (rate - this.zoomSpeed) * (1 - Math.exp(-6 * dt));
        const zoom = first || (!slow && Math.abs(off) < 0.002) ? target.zoom : Math.max(view.tacticalMinZoom, z * Math.exp(this.zoomSpeed * dt));
        view.tacticalZoom = zoom;
        view.tacticalPanX = (view.worldCX - x - dx * step) * zoom;
        view.tacticalPanY = (view.worldCY - y - dy * step) * zoom;
    }

    /** 这一刻画面该对着哪里、多大 */
    private frame(view: Scene13WarLayer): Point & { zoom: number } {
        if (this.close) {
            const zoom = this.close.kind === 'viewer' ? (this.pulling || this.entering ? PUSH_FROM : this.pushZoom(this.pushT)) : ZOOM[this.close.kind];
            return { x: this.close.x, y: this.close.y, zoom };
        }
        if (this.opening > 0) return { x: view.worldCX, y: view.worldCY, zoom: view.tacticalMinZoom };
        return { x: this.target!.x, y: this.target!.y, zoom: this.pulling || this.entering ? PUSH_FROM : this.pushZoom(this.pushT) };
    }

    private reachable(p: Point): Point {
        const { x, y, dx, dy } = this.reach;
        return { x: Math.max(x - dx, Math.min(x + dx, p.x)), y: Math.max(y - dy, Math.min(y + dy, p.y)) };
    }

    /** 这一步算不算跨屏移动镜头：超过当前视口半屏（至少三成基础屏，避免高倍时微调误触发） */
    private isFarMove(from: Point, dest: Point, w: number, h: number, zoom: number): boolean {
        const to = this.reachable(dest);
        const z = Math.max(1, zoom);
        return Math.abs(to.x - from.x) > Math.max(w * 0.3, w / (2 * z))
            || Math.abs(to.y - from.y) > Math.max(h * 0.3, h / (2 * z));
    }

    /** 换个地方看。挪出半屏以上，或行军变成开打，才算另一处，重新计时；跨屏移动（开局除外）先拉远到 80% */
    private go(at: Point, watching: Watching, w: number, h: number): void {
        const from = this.target;
        const ref = this.shown ?? from;
        if (from && ref && this.opening <= 0 && this.isFarMove(ref, at, w, h, this.shownZoom)) {
            this.pulling = true;
            this.pushT = 0;
        }
        if (!from || watching !== this.watching || Math.abs(at.x - from.x) > w / 2 || Math.abs(at.y - from.y) > h / 2) this.since = 0;
        this.target = { x: at.x, y: at.y };
        this.watching = watching;
        if (watching !== 'march') this.met = true;
        this.still = this.quiet = 0;
    }

    /** 决定看哪里：近战、对射、攻城依次找，都没有就跟大部队。 */
    private look(men: readonly WarMan[], center: Point, w: number, h: number): void {
        if (this.close) {
            const alive = this.close.units?.filter(m => m.hp > 0);
            if (alive?.length) Object.assign(this.close, centroid(alive));
            return;
        }
        const field = [0, 0];
        const close = new Set<WarMan>(), all = new Set<WarMan>(), siege: Point[] = [];
        for (const m of men) {
            if (m.hp <= 0) continue;
            if (!m.siegeW) field[m.f]++;
            if (!fighting(m)) continue;
            const foe = m.foe!;
            // 砍门拆屋取兵与目标的中点，远程射城门也能同时看到门
            if ('sprite' in foe) { siege.push({ x: (m.x + foe.x) / 2, y: (m.y + foe.y) / 2 }); continue; }
            all.add(m).add(foe);
            if (Math.hypot(m.x - foe.x, m.y - foe.y) <= MELEE_DIST) close.add(m).add(foe);
        }
        const need = Math.max(2, Math.min(BATTLE_MEN, field[0], field[1]));
        /** 这一屏有几个人在打；不成交战为 0。双方都得有人，一群人射一个人不算 */
        const clash = (points: readonly WarMan[]) => (at: Point, enough = need) => {
            const here = within(points, at, w, h), mine = here.filter(m => m.f === 0).length;
            return here.length >= enough && Math.min(mine, here.length - mine) >= Math.max(1, enough * 0.2) ? here.length : 0;
        };
        const melee = [...close], ranged = [...all];
        // 🔴 [2026-12-23 主人「镜头是不是应该一直回归战斗的地方，优先近战。其次远程。」] 从上往下找，上一等有就不看下一等
        const ranks: { kind: Watching; points: readonly Point[]; score: (at: Point, enough?: number) => number; enough: number }[] = [
            { kind: 'melee', points: melee, score: clash(melee), enough: need / 2 },
            { kind: 'ranged', points: ranged, score: clash(ranged), enough: need / 2 },
            { kind: 'siege', points: siege, enough: 3, score: (at, enough = Math.min(5, siege.length)) => {
                const n = within(siege, at, w, h).length;
                return n >= enough ? n : 0;
            } },
        ];

        const now = this.target, spot = this.leaving, rank = ranks.findIndex(r => r.kind === this.watching);
        this.leaving = undefined;
        if (now && rank >= 0) {
            const { points, score, enough } = ranks[rank];
            // 眼前打到剩一半人还算没打完，免得在门槛上下来回换
            const here = score(now, enough);
            if (here > 0) {
                this.quiet = 0;
                if (this.since >= 5) for (const r of ranks.slice(0, rank)) {
                    const better = this.pick(r.points, r.score, w, h);
                    if (better) return this.go(better, r.kind, w, h);
                }
                if (this.since >= MIN_WATCH) {
                    const away = points.filter(p => Math.abs(p.x - now.x) > w / 2 || Math.abs(p.y - now.y) > h / 2);
                    const other = this.pick(away, score, w, h);
                    const apart = other && (Math.abs(other.x - now.x) > w * 0.8 || Math.abs(other.y - now.y) > h * 0.8);
                    if (apart && score(other) >= here * (this.since >= TURN_SEC ? 0.5 : LIVELIER)) return this.go(other, this.watching, w, h);
                }
                const mid = heart(points, now, w, h), most = core(points, mid, w, h);
                if (spot) {
                    const same = Math.abs(spot.x - now.x) < w / 2 && Math.abs(spot.y - now.y) < h / 2;
                    return this.go(same && core(points, spot, w, h) >= most * LIVELY ? spot : mid, this.watching, w, h);
                }
                const left = core(points, now, w, h) / most;
                if (left < LIVELY && this.still >= (left < EMPTY ? 2 : STILL_SEC)) this.go(mid, this.watching, w, h);
                return;
            }
            if (!spot && (this.quiet += 0.2) < 1.5) return;   // 刀起刀落之间的空档不算打完
        }
        for (const r of ranks) {
            const at = this.pick(r.points, r.score, w, h);
            if (at) return this.go(at, r.kind, w, h);
        }
        this.go(this.newcomers(w, h) ?? this.mainBody(men, w, h) ?? now ?? center, 'march', w, h);
    }

    /**
     * 观众的兵上阵，过去看几秒，让发弹幕的人看见自己的名字。先来的先看，挨得近的几队一趟看完；
     * 本来就在画面里的算看过，不为他挪镜头。每人每场专看一次；有交战时两趟至少隔 VIEWER_GAP，放计、破门、最后一个兵都排在前面。
     */
    private visitViewers(dt: number, zoom: number, w: number, h: number): void {
        this.sinceVisit += dt;
        this.sinceClose += dt;
        const visiting = this.close?.kind === 'viewer', at = this.shown!;
        const spots: { r: TournamentCamera['recruits'][number]; at: Point; seen: boolean }[] = [];
        this.recruits = this.recruits.filter(r => {
            const alive = r.units.filter(m => m.hp > 0);
            if ((r.wait -= dt) <= 0 || alive.length < r.units.length / 4 || this.greeted.has(r.uid)) return false;
            const c = centroid(alive), seen = zoom > 0.75 && within([c], at, w * 0.8 / zoom, h * 0.7 / zoom).length > 0;
            if (seen && (r.left -= dt) <= 0) { this.greeted.add(r.uid); return false; }
            spots.push({ r, at: c, seen });
            return true;
        });
        if (visiting) {
            this.sinceVisit = 0;
            // 这一趟要看的都露够了就回战场
            if (!this.recruits.some(r => this.close!.units!.includes(r.units[0]))) this.close!.left = 0;
            return;
        }
        const next = spots.find(s => !s.seen);
        if (!next || this.close || (this.watching !== 'march' && (this.sinceVisit < VIEWER_GAP || this.sinceClose < VIEWER_REST))) return;
        const group = spots.filter(s => within([s.at], next.at, w / 2, h / 2).length);
        const dest = centroid(group.map(s => s.at));
        this.close = { ...dest, kind: 'viewer', left: VIEWER_TRIP, units: group.flatMap(s => s.r.units) };
        if (this.isFarMove(at, dest, w, h, zoom)) {
            this.pulling = true;
            this.pushT = 0;
        }
        this.sampleIn = 0;
    }

    /** 空档里该看的新一批。两批前后脚出来就挨个看；已经接敌、被打散或过了时候的不看。镜头到了跟前才开始计时 */
    private newcomers(w: number, h: number): Point | undefined {
        while (this.arrivals.length) {
            const next = this.arrivals[0], alive = next.units.filter(m => m.hp > 0);
            if (next.left > 0 && (next.wait > 0 || next.left < ARRIVE_SEC) && alive.length >= next.units.length / 2 && !alive.some(m => m.foe)) {
                const at = centroid(alive);
                if (this.shown && within([this.shown], at, w / 2, h / 2).length) next.left -= 0.2;
                return at;
            }
            this.arrivals.shift();
        }
        return undefined;
    }

    /** 挑分数最高的一屏；相差不到两成就挑离当前画面近的。 */
    private pick(points: readonly Point[], score: (at: Point) => number, w: number, h: number): Point | undefined {
        const found: { at: Point; n: number }[] = [];
        for (let i = 0; i < points.length; i += Math.ceil(points.length / 40)) {
            const n = score(points[i]);
            if (n > 0) found.push({ at: points[i], n });
        }
        if (!found.length) return undefined;
        const top = Math.max(...found.map(p => p.n)), from = this.target;
        const far = (p: Point) => from ? Math.hypot(p.x - from.x, p.y - from.y) : 0;
        const best = found.filter(p => p.n >= top * 0.8).reduce((p, q) => far(q.at) < far(p.at) || (far(q.at) === far(p.at) && q.n > p.n) ? q : p);
        return heart(points, best.at, w, h);
    }

    /** 大部队：正在走的兵里，人最多、离敌人最近的一队。站岗的不看；正跟着的一队没被甩开一半就不换。 */
    private mainBody(men: readonly WarMan[], w: number, h: number): Point | undefined {
        const alive = men.filter(m => m.hp > 0 && !m.siegeW);
        const only = !this.met && alive.some(m => m.f === this.mine) ? this.mine : undefined;
        const seen = only === undefined ? alive : alive.filter(m => m.f === only);
        const walking = seen.filter(m => !m.idlePose && !m.guardPost);
        const crowd = walking.length >= 5 ? walking : seen;
        let best: Point | undefined, top = 0;
        for (const f of [0, 1] as const) {
            const own = crowd.filter(m => m.f === f), foes = alive.filter(m => m.f !== f);
            const worth = (group: readonly Point[]) => {
                const at = centroid(group), every = Math.ceil(foes.length / 60);
                let near = Infinity;
                for (let i = 0; i < foes.length; i += every) near = Math.min(near, Math.hypot(foes[i].x - at.x, foes[i].y - at.y));
                return group.length * (foes.length ? 2000 / (2000 + near) : 1) * (f === this.lead ? 1.1 : 1);
            };
            const spots: { at: Point; bonus: number }[] = this.target && this.watching === 'march' ? [{ at: this.target, bonus: 1.5 }] : [];
            for (let i = 0; i < own.length; i += Math.ceil(own.length / 20)) spots.push({ at: own[i], bonus: 1 });
            for (const { at, bonus } of spots) {
                const group = within(own, at, w, h);
                if (!group.length) continue;
                const n = worth(group) * bonus;
                if (n > top) { top = n; best = centroid(group); }
            }
        }
        return best;
    }

    /** 一方再无后援、只剩三个兵以内：盯住正在交手的一个，直到他倒下。没人打他时不看，免得对着躲在城里的兵空等。 */
    private watchLast(men: readonly WarMan[], pools: readonly WarSpawn[], dying: WarMan | null): void {
        if (dying) return this.focus('last', dying, 3, [dying]);
        for (const f of [0, 1] as const) {
            if (pools.some(p => p.f === f && p.pool > 0)) continue;
            const left = men.filter(m => m.f === f && countsAsTroop(m));
            if (!left.length || left.length > LAST_FEW) continue;
            const engaged = left.filter(m => fighting(m) || men.some(o => o.foe === m && fighting(o)));
            if (!engaged.length) continue;
            const now = this.close?.kind === 'last' ? this.close.units?.[0] : undefined;
            const from = this.target ?? engaged[0];
            const far = (m: WarMan) => (m.x - from.x) ** 2 + (m.y - from.y) ** 2;
            const pick = now && engaged.includes(now) ? now : engaged.reduce((p, m) => far(m) < far(p) ? m : p);
            this.focus('last', pick, 3, [pick]);
            return;
        }
    }

    /** 刚被打光的一方，最后倒下的那个兵。到时限按兵力判胜、或末尾几个兵被夺走时没有。 */
    private lastFallen(view: Scene13WarLayer): Point | undefined {
        const from = this.target;
        let best: WarCorpse | undefined;
        for (const c of view.corpses) {
            if (c.t > 1 || view.men.some(m => m.f === c.f && countsAsTroop(m))) continue;
            const nearer = !best || c.t < best.t - 0.05
                || (c.t < best.t + 0.05 && !!from && Math.hypot(c.x - from.x, c.y - from.y) < Math.hypot(best.x - from.x, best.y - from.y));
            if (nearer) best = c;
        }
        return best;
    }
}
