/**
 * 晋级赛自动运镜自检：喂假坐标，只核镜头，不跑战斗。
 * 用法：npm run -s tournament:camera-check
 */
import { TournamentCamera } from '../src/ui/scene13/Scene13TournamentCamera';
import { countsAsTroop, crossFade, FINALE_LINGER_MS, fewLeft, TournamentFinale } from '../src/ui/scene13/Scene13Finale';

const bad: string[] = [];
const ok = (cond: boolean, what: string) => { console.log(`${cond ? '合格' : '不合格'}  ${what}`); if (!cond) bad.push(what); };
const CX = 1280, CY = 720, W = 2560, H = 1440;
/** 全部场次：平时倍率出了 80%～180%，或没有跨屏移动却往回缩的帧数；推拉最快一秒变多少（对数） */
let zoomOff = 0, zoomFast = 0;

/** 默认跳过开局远景，直接看平时 */
function stage(open = false, mine?: 0 | 1) {
    const view: any = {
        canvas: { width: W, height: H }, worldCX: CX, worldCY: CY, tacticalZoom: 1, tacticalMinZoom: 0.25, tacticalPanX: 0, tacticalPanY: 0,
        men: [], tournament: {}, troopPools: [{ f: 0, pool: 1 }, { f: 1, pool: 1 }], finale: new TournamentFinale(), corpses: [], elevationLiftAt: () => 0, fieldSize: () => [20000, 20000],
    };
    const cam = new TournamentCamera(mine);
    if (!open) cam.release();
    let calm = 0;
    const at = () => ({ x: CX - view.tacticalPanX / view.tacticalZoom, y: CY - view.tacticalPanY / view.tacticalZoom, z: view.tacticalZoom as number });
    const run = (sec: number, each?: () => void, ending = false, fps = 60) => {
        for (let i = 0; i < sec * fps; i++) {
            each?.();
            const z = view.tacticalZoom, first = !(cam as any).target;
            cam.update(view, 1 / fps, ending);
            if (!first) zoomFast = Math.max(zoomFast, Math.abs(Math.log(view.tacticalZoom / z)) * fps);
            calm = cam.shot === 'mid' && !ending ? calm + 1 / fps : 0;
            if (calm > 7 && !(cam as any).entering && (view.tacticalZoom < 0.799 || view.tacticalZoom > 1.801 || (z > 0.83 && view.tacticalZoom < z - 1e-6 && !(cam as any).pulling && calm > 10))) zoomOff++;
        }
        return at();
    };
    return { view, cam, at, run };
}
/** 一团兵：side 方 n 人散在 (x,y) 四周，不在动手 */
function clump(side: 0 | 1, n: number, x: number, y: number, r: number): any[] {
    return Array.from({ length: n }, (_, i) => {
        const a = i * 2.4, d = r * Math.sqrt((i + 0.5) / n);
        return { f: side, key: 'none', hp: 1, pop: 1, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.6, st: 0, foe: null };
    });
}
/** 两军厮杀，各 n 人捉对 */
function fight(x: number, y: number, r: number, n = 60): any[] {
    const a = clump(0, n, x, y, r), b = clump(1, n, x + 40, y, r);
    a.forEach((m, i) => { m.st = b[i].st = 1; m.foe = b[i]; b[i].foe = m; });
    return [...a, ...b];
}
/** 两军对射，各 n 人，隔 400 像素 */
function volley(x: number, y: number, r: number, n: number): any[] {
    const a = clump(0, n, x - 200, y, r), b = clump(1, n, x + 200, y, r);
    a.forEach((m, i) => { m.st = b[i].st = 1; m.foe = b[i]; b[i].foe = m; });
    return [...a, ...b];
}
/** n 个兵砍门拆屋 */
const wreck = (side: 0 | 1, x: number, y: number, r: number, n: number) => clump(side, n, x, y, r).map(m => Object.assign(m, { st: 1, foe: { x: m.x, y: m.y, hp: 1, sprite: {} } }));
const near = (s: ReturnType<typeof stage>, x: number, y: number) => Math.hypot(s.at().x - x, s.at().y - y + 32);

{
    const cup = stage(true, 0), battle = stage(true, 0);
    const hero = { ...clump(0, 1, CX, CY + 1900, 1)[0], hero: true };
    Object.assign(battle.view, { tournament: null, heroMan: hero, heroInput: { dx: 1, dy: 0 } });
    cup.view.men = battle.view.men = [hero, ...clump(0, 200, CX - 2000, CY, 400), ...clump(1, 200, CX + 2000, CY, 400)];
    let same = true;
    for (let i = 0; i < 900; i++) {
        if (i === 540) cup.view.men = battle.view.men = [hero, ...fight(CX + 900, CY, 400, 20)];
        const a = cup.run(1 / 60), b = battle.run(1 / 60);
        if (a.x !== b.x || a.y !== b.y || a.z !== b.z) same = false;
    }
    ok(same, '战术模式操控玩家时，开局至接战的镜头位置和缩放逐帧与晋级赛一致');
}

{ // 开局：没人交战，跟一方大部队走，直到接战
    const s = stage(true);
    const L = clump(0, 200, CX - 2600, CY, 400), R = clump(1, 200, CX + 2600, CY, 400);
    const hero = Object.assign(clump(0, 1, CX - 2600, CY + 1900, 1)[0], { hero: true });
    s.view.men = [hero, ...L, ...R];
    s.cam.update(s.view, 0, false);
    const open = s.at(), held = s.run(2.8);
    ok(open.z === 0.25 && held.z === 0.25 && near(s, CX, CY) < 1, '开局第一帧就是全场远景 25%，停三秒');
    const zs: number[] = [];
    while (s.at().z < 0.8 && zs.length < 1800) { s.run(1 / 60); zs.push(s.at().z); }
    const took = zs.length / 60, before = Math.log(zs[zs.length - 1] / zs[zs.length - 31]) * 2, after: number[] = [];
    for (let i = 0; i < 120; i++) { const z = s.at().z; s.run(1 / 60); after.push(Math.log(s.at().z / z) * 60); }
    ok(took > 8 && took < 11 && zs.every((z, i) => !i || z >= zs[i - 1]), `开局从全景推到 80% 用 ${took.toFixed(1)} 秒，不猛推、不往回缩`);
    ok(Math.min(...after) > before * 0.5 && Math.max(...after) < before * 1.5, `推到 80% 后接着慢推，不顿不冲（每秒 ${(before * 100).toFixed(1)}% → ${(Math.min(...after) * 100).toFixed(1)}%～${(Math.max(...after) * 100).toFixed(1)}%）`);
    const side = s.at().x < CX ? L : R;
    ok(s.at().z >= 0.8 && s.at().z < 1.2 && near(s, side === L ? CX - 2600 : CX + 2600, CY) < 150, '开局推近后落在一方大部队，不看单独的乱入者');
    let lost = 0;
    s.run(14, () => {
        for (const m of L) m.x += 120 / 60;
        for (const m of R) m.x -= 120 / 60;
        const mid = side.reduce((t, m) => t + m.x, 0) / side.length;
        if (Math.abs(s.at().x - mid) > 500) lost++;
    });
    ok(!lost, '行军一直跟着同一队，不来回换边');
}
for (const mine of [0, 1] as const) { // 乱入者一方人少、离得远、还站着没动，开局照样跟他们；接战后回到交战处
    const s = stage(true, mine), few = clump(mine, 60, CX - 2600, CY, 300), many = clump(mine ? 0 : 1, 300, CX + 1500, CY, 400);
    for (const m of few) m.idlePose = true;
    s.view.men = [...many, ...few];
    s.run(9);
    let lost = 0;
    s.run(8, () => { for (const m of many) m.x -= 1; if (near(s, CX - 2600, CY) > 300) lost++; });
    s.view.men = fight(CX + 900, CY, 400);
    s.run(8);
    ok(!lost && near(s, CX + 900, CY) < 400, `开局一直跟乱入者一方（${mine ? '守方' : '攻方'}），接战后看交战处`);
}
{ // 混战抖动
    const s = stage();
    s.view.men = fight(CX, CY, 600);
    s.run(6);
    let still = 0, prev = s.at(), n = 0;
    s.run(60, () => {
        const c = s.at();
        n++;
        if (Math.hypot(c.x - prev.x, c.y - prev.y) < 0.3) still++;
        prev = c;
        for (const m of s.view.men) if (Math.random() < 0.02) m.st = m.st ? 0 : 1;
    });
    ok(still / n > 0.95, `士兵不停出手收手一分钟，镜头静止 ${Math.round(still / n * 100)}%`);
}
{ // 一整场乱仗：战线漂移、宽窄变化；双方名将各约 31 秒放一计，一分半破一次门。去看放计、看完拉回是该动的，平时自己挪的另外数
    const s = stage(), MIN = 8, next = [20, 33];
    let t = 0, n = 0, moving = false, stillFor = 9, moves = 0, own = 0, still = 0, seen = 0, casts = 0, shown = 0, watch = 0, after = 9;
    let fx = CX, fy = CY, spot = { x: 0, y: 0 }, prev = s.at();
    s.run(MIN * 60, () => {
        const c = s.at();
        n++; t += 1 / 60;
        after = s.cam.shot === 'mid' ? after + 1 / 60 : 0;
        if (Math.hypot(c.x - prev.x, c.y - prev.y) < 0.5) { still++; stillFor += 1 / 60; if (stillFor > 0.5) moving = false; } else { if (!moving) { moves++; if (after > 1) own++; } moving = true; stillFor = 0; }
        if (s.view.men.filter((m: any) => Math.abs(m.x - c.x) < W / 2 / c.z && Math.abs(m.y - c.y) < H / 2 / c.z).length >= s.view.men.length * 0.25) seen++;
        prev = c;
        if (n % 12 === 1) {
            fx = CX + Math.sin(t / 23) * 1500 + (Math.random() - 0.5) * 300; fy = CY + Math.sin(t / 17) * 700 + (Math.random() - 0.5) * 200;
            s.view.men = fight(fx, fy, 700 + 500 * Math.sin(t / 11) + Math.random() * 200);
        }
        if (watch > 0 && (watch -= 1 / 60) <= 0 && Math.hypot(c.x - spot.x, c.y - spot.y + 32) < 200) shown++;
        for (const f of [0, 1]) if (t > next[f] && t > next[1 - f] - 31 + 3.4) {
            next[f] = t + 31;
            spot = { x: fx + (Math.random() - 0.5) * 1000, y: fy + (Math.random() - 0.5) * 500 };
            s.cam.focus('skill', spot, 4.5);
            casts++; watch = 2.5;
        }
        if (n === 5400) s.cam.focus('breach', { x: fx + 600, y: fy }, 5.2);
    });
    ok(shown >= casts * 0.9, `放计 ${casts} 次，${shown} 次在 2.5 秒内平移到落点`);
    ok(own / MIN <= 4 && seen / n > 0.95,
        `乱仗 ${MIN} 分钟：平时每分钟自己挪 ${(own / MIN).toFixed(1)} 次，连放计带拉回共 ${(moves / MIN).toFixed(1)} 次，静止 ${Math.round(still / n * 100)}%，画面里看得到四分之一以上的兵 ${Math.round(seen / n * 100)}%`);
}
{ // 怎么算交战
    const lone = stage();
    const hero = Object.assign(clump(0, 1, CX - 3000, CY, 1)[0], { hero: true, st: 1 });
    const archers = clump(1, 30, CX - 2700, CY, 100).map(m => Object.assign(m, { st: 2, foe: hero }));
    hero.foe = archers[0];
    lone.view.men = [...fight(CX + 900, CY, 400, 20), hero, ...archers];
    lone.run(8);
    let gone = 0;
    lone.run(60, () => { if (near(lone, CX + 900, CY) > 600) gone++; });
    ok(!gone, '乱入者独自出城，三十个弓手射他一个，镜头仍看二十对二十的厮杀');

    const chase = stage();
    const far = clump(0, 200, CX - 2500, CY, 500), foes = clump(1, 200, CX - 2200, CY, 500);
    far.forEach((m, i) => { m.foe = foes[i]; foes[i].foe = m; });
    chase.view.men = [...far, ...foes, ...fight(CX + 2000, CY, 300, 15)];
    chase.run(6);
    ok(near(chase, CX + 2000, CY) < 300, '四百人只看见敌人还在走，三十人已经动手，看动手的');

    const mix = stage();
    mix.view.men = [...volley(CX - 2200, CY, 300, 100), ...fight(CX + 2200, CY, 300, 25)];
    mix.run(8);
    let away = 0;
    mix.run(60, () => { if (near(mix, CX + 2200, CY) > 400) away++; });
    ok(!away, '两百人对射、五十人肉搏，一直看肉搏');
    mix.view.men = mix.view.men.slice(0, 200);
    mix.run(8);
    const shoot = near(mix, CX - 2200, CY) < 400;
    mix.view.men.push(...fight(CX + 2200, CY, 300, 25));
    mix.run(10);
    ok(shoot && near(mix, CX + 2200, CY) < 400, '肉搏打完去看对射，别处又肉搏起来就回去');

    const raze = stage();
    raze.view.men = [...wreck(0, CX - 2200, CY, 400, 200), ...fight(CX + 2200, CY, 400, 30)];
    raze.run(8);
    let off = 0;
    raze.run(60, () => { if (raze.at().x < CX) off++; });
    ok(!off, '两百人拆屋、六十人厮杀，一直看厮杀');

    const gate = stage();
    gate.view.men = [...wreck(0, CX - 2200, CY, 300, 60), ...clump(1, 100, CX + 2000, CY, 300)];
    gate.run(6);
    const atGate = near(gate, CX - 2200, CY) < 300;
    gate.view.men.push(...fight(CX + 1500, CY, 300, 20));
    gate.run(8);
    ok(atGate && near(gate, CX + 1500, CY) < 300, '没人厮杀时看砍城门，别处一打起来就过去');
}
{ // 两处同时大打：先看人多的，各看三十秒轮流；一处热闹得多就提前过去
    const s = stage(), L = CX - 3300, R = CX + 3300;
    s.view.men = [...fight(L, CY, 400, 80), ...fight(R, CY, 400, 60)];
    s.run(3);
    ok(near(s, L, CY) < 200, '两城同时交手，先看人多的左边');
    let right = 0, visits = 0, onR = false;
    s.run(120, () => {
        const r = near(s, R, CY) < 500;
        if (r !== onR && (r || near(s, L, CY) < 500)) { visits++; onR = r; }
        if (r) right += 1 / 60;
    });
    ok(visits >= 3 && visits <= 4 && right > 40 && right < 75, `两分钟换边 ${visits} 次，右边看了 ${Math.round(right)} 秒`);
    const both = [...clump(0, 40, L, CY, 300), ...clump(0, 90, R, CY, 300)];
    const q = stage();
    q.view.men = fight(L, CY, 400, 40);
    q.run(5);
    ok(q.cam.nearby(both, W, H).length === 40 && q.cam.nearby(both.slice(35), W, H).length === 95, '两处都中计，看眼前这一处；眼前不足十个才去别处');
    q.view.men.push(...fight(R, CY, 400, 100));
    const early = q.run(10).x < CX;
    q.run(9);
    ok(early && near(q, R, CY) < 400, '别处热闹一倍半以上：看满十八秒才过去');
}
{ // 战线慢慢移动：偏出四分之一才跟，不丢
    const s = stage();
    s.view.men = fight(CX, CY, 400);
    s.run(5);
    let worst = 0;
    s.run(60, () => { for (const m of s.view.men) m.x += 40 / 60; worst = Math.max(worst, Math.abs(s.at().x - s.view.men.reduce((t: number, m: any) => t + m.x, 0) / 120)); });
    ok(worst < W * 0.4, `战线一分钟移了 2400 像素，离画面中心最远 ${Math.round(worst)} 像素`);
}
{ // 一处打完：别处还在打就过去，留几个散兵拖着也照样换；都打完就跟大队走
    for (const stragglers of [0, 3]) {
        const s = stage();
        const A = fight(CX - 1900, CY - 600, 400, 70), B = fight(CX + 1900, CY + 600, 400, 60);
        s.view.men = [...A, ...B];
        s.run(10);
        const from = s.at().x;
        s.view.men = [...A.slice(0, stragglers), ...A.slice(70, 70 + stragglers), ...B];
        let wait = 0;
        s.run(12, () => { if (Math.abs(s.at().x - CX - 1900) > 640) wait += 1 / 60; });
        ok(from < CX && wait < 5, `左边打完${stragglers ? `剩 ${stragglers} 对散兵` : ''}，${wait.toFixed(1)} 秒后镜头已在右边战场`);
    }
    const s = stage();
    const guards = clump(1, 150, CX + 3400, CY, 400).map(m => ({ ...m, idlePose: true })), army = fight(CX - 1500, CY, 500, 120);
    const won = army.slice(0, 120);
    s.view.men = [...army, ...guards];
    s.run(10);
    s.view.men = [...won, ...guards];
    for (const m of won) { m.foe = null; m.st = 0; }
    let out = 0;
    s.run(35, () => { for (const m of won) m.x += 110 / 60; if (won.filter(m => Math.abs(m.x - s.at().x) < W / 2).length < 100) out++; });
    ok(!out, '打完后大队走了 3800 像素，一直在画面里，不去看站岗的');
}
{ // 放计、破门
    const s = stage(), spot = { x: CX + 700, y: CY + 300 }, other = { x: CX - 300, y: CY };
    s.view.men = fight(CX, CY, 900);
    s.run(8);
    s.cam.focus('skill', spot, 4.5);
    let reach = 0;
    s.run(4.4, () => { if (near(s, spot.x, spot.y) > 60) reach += 1 / 60; });
    const far0 = s.at().z;
    ok(reach > 0.5 && reach < 2.6 && s.cam.shot === 'close', `放计平移 ${reach.toFixed(1)} 秒到位，其余时间停在落点`);
    s.run(5);
    ok(far0 < 0.82 && far0 > 0.79 && s.at().z > 0.85 && s.at().z < 1.1, `放计拉远到 ${Math.round(far0 * 100)}%，看完从 80% 重新慢推，5 秒后 ${Math.round(s.at().z * 100)}%`);
    ok(near(s, CX, CY) < 250, `放计处在战场边上：看完拉回主战场，离中心 ${Math.round(near(s, CX, CY))} 像素`);
    const v = stage(), gone = { x: CX + 1500, y: CY - 300 };
    v.view.men = [...fight(CX, CY, 400), ...fight(CX + 1150, CY, 60, 8)];
    v.run(8);
    v.cam.focus('skill', gone, 4.5);
    v.run(4.6);
    let empty = 0;
    v.run(6, () => { if (near(v, CX, CY) > 400) empty += 1 / 60; });
    ok(empty < 2.5, `放计处没人了、画面边上还有十来个人在打：${empty.toFixed(1)} 秒拉回主战场`);
    const u = stage(), hot = { x: CX + 150, y: CY };
    u.view.men = fight(CX, CY, 400);
    u.run(8);
    u.cam.focus('skill', hot, 4.5);
    u.run(4.6);
    const stay = u.at();
    ok(Math.abs(u.run(8).x - stay.x) < 5, '放计处就在激战中心：看完不再挪动');
    const far = stage();
    far.view.men = [...fight(CX - 3000, CY, 400, 80), ...fight(CX + 3000, CY, 400, 40)];
    far.run(3);
    far.cam.focus('skill', { x: CX + 3000, y: CY }, 4.5);
    far.run(4.4);
    const there = near(far, CX + 3000, CY) < 200;
    far.run(6);
    ok(there && near(far, CX - 3000, CY) < 300, '另一座城放计：过去看完，拉回原来的战场');
    s.cam.focus('skill', spot, 4.5);
    s.run(3.4);
    s.cam.focus('skill', other, 4.5);
    s.run(2.5);
    ok(s.cam.shot === 'close' && near(s, other.x, other.y) < 80, '对面紧接着放计，镜头转过去');
    s.run(9);
    s.cam.focus('breach', spot, 5.2);
    const inn = s.run(5).z;
    s.run(6);
    ok(inn > 1.35 && s.at().z > 1.39 && s.at().z < 1.65, `破门拉近到 ${Math.round(inn * 100)}%，看完就在近处接着慢推，6 秒后 ${Math.round(s.at().z * 100)}%`);
    s.run(62);
    s.cam.focus('breach', spot, 5.2);
    s.run(1);
    s.cam.focus('skill', other, 4.5);
    ok(s.cam.shot === 'close' && s.run(4.4).z < 0.9, '看破门时有人放计，马上转去看放计、拉远');
    s.run(3);
    ok(s.cam.shot === 'breach' && near(s, spot.x, spot.y) < 80 && s.at().z > 1.2, '放计看完，回来把破门看完');
    s.run(12);
    s.cam.focus('skill', other, 4.5);
    s.run(1);
    s.cam.focus('breach', spot, 5.2);
    const wait = s.cam.shot === 'close';
    s.run(3.6 + 4);
    ok(wait && s.cam.shot === 'breach' && near(s, spot.x, spot.y) < 80, '正看放计时破门：先看完放计，再过去看破门');
    s.run(12);
    const t = stage(), raid = clump(0, 40, CX + 1300, CY - 900, 150);
    t.view.men = [...fight(CX, CY, 500), ...raid];
    t.run(8);
    t.cam.focus('skill', { x: CX + 1300, y: CY - 900 }, 4.5, raid);
    t.run(4.4, () => { for (const m of raid) { m.x -= 170 / 60; m.y += 120 / 60; } });
    ok(near(t, raid.reduce((q, m) => q + m.x / 40, 0), raid.reduce((q, m) => q + m.y / 40, 0)) < 200, '伏兵杀出，镜头跟着他们冲');
}
{ // 最后一个兵
    const s = stage();
    s.view.men = fight(CX, CY, 500);
    s.run(8);
    const win = s.view.men.filter((m: any) => m.f === 0), last = clump(1, 1, CX + 800, CY + 300, 1)[0];
    last.st = 1; last.foe = win[0]; win.forEach((m: any) => { m.foe = null; m.st = 0; }); win[0].foe = last; win[0].st = 1;
    s.view.men = [...win, last];
    s.view.troopPools = [{ f: 0, pool: 0 }, { f: 1, pool: 1 }];
    s.run(0.5);
    ok(s.cam.shot === 'mid', '后面还有援军，只剩一个兵也不盯');
    s.view.troopPools[1].pool = 0;
    s.run(4);
    ok(near(s, last.x, last.y) < 60 && s.at().z > 1.7, `再无后援，镜头移到最后一个兵，拉近到 ${Math.round(s.at().z * 100)}%`);
    const rescue = clump(1, 50, CX + 3000, CY, 40);
    s.view.men = [...win, last, ...rescue];
    s.run(3.2);
    ok(s.cam.shot === 'mid', '观众援军赶到，三秒内放开最后一个兵');
    s.run(5);
    ok(s.at().z < 1.2, `随后拉远重新慢推，不一直停在特写，此时 ${Math.round(s.at().z * 100)}%`);
    s.view.men = [...win, last];
    s.run(4);
    last.hp = 0;
    s.view.men = win;
    s.view.corpses = [{ x: CX - 900, y: CY, f: 0, t: 0 }, { x: last.x, y: last.y, f: 1, t: 0 }];
    s.run(5, undefined, true);
    ok(near(s, last.x, last.y) < 60 && s.at().z > 1.79, `他倒下后一直停在特写 ${Math.round(s.at().z * 100)}%，直到退场`);
    const t = stage();
    t.view.men = fight(CX, CY, 500);
    t.run(8);
    t.view.men = t.view.men.filter((m: any) => m.f === 1);
    t.view.corpses = Array.from({ length: 40 }, (_, i) => ({ x: CX - 600 + i, y: CY, f: 0, t: 0.02 }));
    const end = t.run(4, undefined, true);
    ok(Math.abs(end.x - CX + 580) < 60 && end.z > 1.7, '一计清场没有预兆，也以最后倒下的兵特写收场');
}
{ // 最后一个兵的慢动作：掉血快慢不同、镜头还在远处，都要看得清
    for (const cup of [true, false]) for (const [name, sec, away] of [['单挑慢慢磨', 6, 300], ['众人围上来', 0.8, 300], ['在战场另一头被一下打死', 0.05, 2600]] as const) {
        const s = stage(), cut = s.view.finale as TournamentFinale, pools = [{ f: 0, pool: 0 }, { f: 1, pool: 0 }] as any;
        if (!cup) s.view.tournament = null;
        s.view.troopPools = pools;
        const win = clump(0, 60, CX, CY, 300), last = Object.assign(clump(1, 1, CX + away, CY + 200, 1)[0], { hp: 100 });
        last.st = 1; last.foe = win[0]; win[0].foe = last; win[0].st = 1;
        s.view.men = [...win, last];
        let slowBefore = 0, early = 0, t = 0, fall = 0, seen = 0, dead = -1;
        const FPS = 60, REAL = 1 / FPS, SCENE = REAL * 1.7;
        for (let i = 0; i < 60 * FPS && (dead < 0 || t - dead < FINALE_LINGER_MS / 1000); i++) {
            t += REAL;
            const dt = SCENE * cut.rate;
            if (dead < 0) {
                if (t > 3) last.hp -= 100 / sec * dt;
                if (cut.rate < 0.5) slowBefore += REAL;
                if (t < 3 && cut.slow) early++;
                if (last.hp <= 0) {
                    dead = t;
                    s.view.men = win;
                    s.view.corpses = [cut.corpse = { x: last.x, y: last.y, f: 1, t: 0 } as any];
                    cut.settle();
                }
            } else {
                fall += dt;
                if (fall < 3 && s.at().z > 1.6 && near(s, last.x, last.y) < 200) seen += dt;
            }
            cut.update(s.view.men, pools, dt, REAL, s.view.tacticalZoom);
            s.cam.update(s.view, REAL, dead >= 0);
        }
        ok(!early && fall > 3.3 && seen > 2 && Math.abs(s.at().z - 1.8) < 0.01 && (sec < 0.8 || slowBefore > 0.5),
            `${cup ? "晋级赛" : "普通战斗"} ${name}：倒下前慢动作 ${slowBefore.toFixed(1)} 秒，倒地过程 ${Math.round(seen / 3 * 100)}% 在特写里，退场前早已倒完，拉近到 ${Math.round(s.at().z * 100)}%`);
    }
    const cut = new TournamentFinale(), none = [{ f: 0, pool: 0 }, { f: 1, pool: 0 }] as any;
    const a = clump(0, 11, CX, CY, 50), b = clump(1, 200, CX, CY, 300);
    ok(!fewLeft(0, [...a, ...b], none) && fewLeft(0, [...a.slice(1), ...b], none) && !fewLeft(0, a.slice(1), [{ f: 0, pool: 5 }] as any), '只剩十个兵、再无后援起不许逃跑；还有后援不算');
    cut.update([a[0], ...b], none, 0.03, 0.017, 1);
    ok(cut.standsFirm(a[0]) && !cut.standsFirm(b[0]) && !cut.slow, '最后一个兵站住不跑；没人打他时不放慢');
    a[0].f = 1;
    ok(!cut.settle() && countsAsTroop(a[0]), '最后一个兵是被夺走的，没人倒下，不放慢动作');
}
{ // 后几批出阵
    const troop = (x: number) => { const all = clump(1, 200, x, CY, 700); return { all, lead: all.slice(0, 40) }; };
    const spot = CX + 3400;
    { // 空档：战场上只剩一方在整队，新一批从远处出来
        const s = stage(), home = clump(0, 200, CX, CY, 400);
        s.view.men = home; s.run(6);
        const b = troop(spot); s.view.men = [...home, ...b.all]; s.cam.arrive(b.lead);
        let seen = 0, z = 9; s.run(9, () => { for (const m of b.all) m.x -= 85 / 60; if (near(s, b.lead[0].x, CY) < 500) seen += 1 / 60; z = Math.min(z, s.view.tacticalZoom); });
        ok(seen > 4 && z < 0.83, `没人交战时新一批出阵，拉远到 ${Math.round(z * 100)}% 过去看了 ${seen.toFixed(1)} 秒`);
        s.view.men = [...fight(CX, CY, 400, 100), ...b.all]; s.run(4);
        ok(near(s, CX, CY) < 400, '看着新一批时别处开打，马上回战场');
    }
    { // 正打着：不离开；打完那一批还在路上，再去看
        const s = stage(), war = fight(CX, CY, 400, 80);
        s.view.men = war; s.run(6);
        const b = troop(spot); s.view.men = [...war, ...b.all]; s.cam.arrive(b.lead);
        let far = 0; s.run(8, () => { far = Math.max(far, near(s, CX, CY)); });
        for (const m of war) { m.st = 0; m.foe = null; } s.view.men = [...war.filter(m => m.f === 0), ...b.all];
        s.run(5);
        ok(far < 500 && near(s, spot, CY) < 500, '正在交战不离开；打完了再去看还在路上的新一批');
    }
    { // 来得太久、已经接敌的不补看；两边同时出阵挨个看
        const s = stage(), war = fight(CX, CY, 400, 80), b = troop(spot);
        s.view.men = [...war, ...b.all]; s.run(2); s.cam.arrive(b.lead); s.run(21);
        ok((s.cam as any).newcomers(W, H) === undefined, '出来超过 20 秒没轮到就不补看');
        const t = stage(), p = clump(0, 200, CX - 3400, CY, 700), q = troop(spot);
        t.view.men = [...p, ...q.all]; t.run(1); t.cam.arrive(p.slice(0, 40)); t.cam.arrive(q.lead);
        let l = 0, r = 0; t.run(20, () => { if (near(t, CX - 3400, CY) < 500) l += 1 / 60; if (near(t, spot, CY) < 500) r += 1 / 60; });
        ok(l > 3.5 && r > 3.5, `两边同时出阵，左边看 ${l.toFixed(1)} 秒、右边看 ${r.toFixed(1)} 秒`);
    }
}
{ // 观众的兵上阵
    const troop = (x: number, y = CY) => clump(1, 50, x, y, 150), FAR = CX + 3200;
    const visit = (s: ReturnType<typeof stage>, sec: number, x: number, y = CY) => { let t = 0; s.run(sec, () => { if (near(s, x, y) < 500) t += 1 / 60; }); return t; };
    { // 正交战也过去看，看完回战场；同一人再出兵、隔得太近的下一位都不立刻去
        const s = stage(), war = fight(CX, CY, 400, 80), a = troop(FAR), b = troop(FAR);
        s.view.men = [...war, ...a]; s.run(8); s.cam.enlist('甲', a);
        const saw = visit(s, 9, FAR);
        ok(saw > 3 && saw < 7 && near(s, CX, CY) < 400, `正交战时观众的兵上阵，过去看 ${saw.toFixed(1)} 秒，随后回战场`);
        s.view.men = [...war, ...a, ...b]; s.cam.enlist('甲', b);
        ok(visit(s, 40, FAR) === 0, '同一位观众再出一队，不再专门去看');
        const c = troop(FAR), d = troop(-FAR + 2 * CX); s.view.men = [...war, ...c, ...d];
        s.cam.enlist('乙', c); s.run(9); s.cam.enlist('丙', d);
        const soon = visit(s, 15, -FAR + 2 * CX), later = visit(s, 20, -FAR + 2 * CX);
        ok(soon === 0 && later > 3, `又来一位，隔够 25 秒才去，看 ${later.toFixed(1)} 秒`);
    }
    { // 挨得近的一趟看完；本来就在画面里的不挪
        const s = stage(), war = fight(CX, CY, 400, 80), many = [-300, 0, 300].map(y => troop(FAR, CY + y));
        s.view.men = [...war, ...many.flat()]; s.run(8); many.forEach((m, i) => s.cam.enlist(`众${i}`, m)); s.run(9);
        ok((s.cam as any).greeted.size === 3, '挨着的三位观众一趟看完');
        const near1 = troop(CX + 300); s.view.men = [...war, ...near1]; s.run(30); s.cam.enlist('近', near1);
        let far = 0; s.run(6, () => { far = Math.max(far, near(s, CX, CY)); });
        ok(far < 400 && (s.cam as any).greeted.has('近'), '本来就在画面里的，镜头不动也算看过');
    }
    { // 放计打断，回头补看；开局先远景
        const s = stage(), war = fight(CX, CY, 400, 80), a = troop(FAR);
        s.view.men = [...war, ...a]; s.run(8); s.cam.enlist('甲', a); s.run(1.5);
        s.cam.focus('skill', { x: CX - 2000, y: CY }, 4.5); const z = s.run(3);
        ok(near(s, CX - 2000, CY) < 400 && z.z < 0.9, '看着观众时放计，立刻转去看放计');
        ok(visit(s, 40, FAR) > 2, '没露够的，回头再补看');
        const t = stage(true), l = troop(CX - 3200), r = troop(FAR);
        t.view.men = [...l, ...r]; t.cam.enlist('左', l); t.cam.enlist('右', r);
        t.run(2.8); const wide = t.at().z; t.run(20);
        ok(wide === 0.25 && (t.cam as any).greeted.size === 2, '开局远景照旧，之后两边观众的兵挨个看');
    }
    { // 贴着战场边，镜头对不正
        const s = stage(), a = troop(FAR), home = clump(0, 200, CX, CY, 400);
        s.view.men = [...home, ...a]; s.run(8); s.cam.enlist('边', a);
        ok(s.cam.isFresh('边'), '刚上阵的名字放大');
        const lim = CX + 1500; let trips = 0, was = false;
        s.run(40, () => { s.view.tacticalPanX = Math.max(CX - lim, s.view.tacticalPanX); const on = (s.cam as any).close?.kind === 'viewer'; if (on && !was) trips++; was = on; });
        ok(trips === 1 && !s.cam.isFresh('边'), '站在战场边上对不正的，只去一趟');
    }
    { // 最后一个兵不让
        const s = stage(), war = fight(CX, CY, 400, 80), a = troop(FAR);
        s.view.men = [...war, ...a]; s.run(8); s.cam.focus('last', war[0], 30, [war[0]]); s.cam.enlist('甲', a);
        ok(visit(s, 15, FAR) === 0, '盯最后一个兵时不去看观众');
    }
}
{ // 慢动作里两帧之间的过渡：不透明的兵身子不透，半透明的总浓淡不变，一路连着不跳
    let thin = 0, jump = 0;
    for (const alpha of [1, 0.7, 0.38]) {
        let was = crossFade(alpha, 0);
        for (let k = 0; k <= 1.0001; k += 0.01) {
            const now = crossFade(alpha, Math.min(1, k));
            thin = Math.max(thin, Math.abs(1 - (1 - now[0]) * (1 - now[1]) - alpha));
            jump = Math.max(jump, Math.abs(now[0] - was[0]), Math.abs(now[1] - was[1]));
            was = now;
        }
        ok(crossFade(alpha, 0)[1] === 0 && crossFade(alpha, 1)[0] === 0, `浓淡 ${alpha}：起头只有前一帧，末了只有后一帧`);
    }
    ok(thin < 1e-9 && jump < 0.03, '两帧过渡不透不亮、不跳');
}
{ // 换战场：先拉远到 80% 再过去，到位后越推越慢，120 秒到 180%
    const s = stage();
    s.view.men = fight(CX - 2000, CY, 400);
    s.run(135);
    const top = s.at().z;
    s.view.men = fight(CX + 2000, CY, 400);
    let low = 9, t = 0;
    s.run(12, () => { if (near(s, CX + 2000, CY) > 500 || (s.cam as any).pulling) { t += 1 / 60; low = Math.min(low, s.view.tacticalZoom); } });
    ok(Math.abs(top - 1.8) < 0.01 && low < 0.83, `一处看满 120 秒推到 ${Math.round(top * 100)}%，换战场先拉远到 ${Math.round(low * 100)}%，${t.toFixed(1)} 秒后到位`);
    const zs = [s.at().z, s.run(10).z, s.run(10).z, s.run(10).z, s.run(10).z, s.run(80).z], up = zs.slice(1, 5).map((z, i) => z - zs[i]);
    ok(zs[2] - zs[1] < 0.16, `起步不冲：到位后头十几秒，十秒只推近 ${Math.round((zs[2] - zs[1]) * 100)} 个百分点`);
    ok(up.every((d, i) => d > 0 && (!i || d < up[i - 1])) && Math.abs(zs[5] - 1.8) < 0.01, `越推越慢：每十秒 ${zs.map(z => Math.round(z * 100) + '%').join(' → ')}`);
}
{ // 贴着地图边打，画面被边界挡住对不正，照样推近
    const s = stage(), v = s.view;
    v.fieldSize = () => [7616, 3808];
    const clamp = () => { const x = Math.max(0, (7616 * v.tacticalZoom - W) / 2), y = Math.max(0, (3808 * v.tacticalZoom - H) / 2); v.tacticalPanX = Math.max(-x, Math.min(x, v.tacticalPanX)); v.tacticalPanY = Math.max(-y, Math.min(y, v.tacticalPanY)); };
    v.men = fight(CX, CY, 400); s.run(20, clamp);
    v.men = fight(CX + 3400, CY + 1600, 400); s.run(135, clamp);
    ok(s.at().z > 1.75, `在地图角上打，看满 120 秒也推到 ${Math.round(s.at().z * 100)}%，不卡在 80%`);
}
{ // 平时倍率、手动缩放、帧率
    ok(zoomOff === 0, '以上所有场面，平时都在 80%～180% 之间，不跨屏就不往回缩');
    ok(zoomFast <= 0.351, `推拉最快每秒变 ${Math.round((Math.exp(zoomFast) - 1) * 100)}%，没有猛推猛拉`);
    const s = stage();
    s.view.men = fight(CX, CY, 500);
    s.run(8);
    s.view.tacticalZoom = 0.5;
    s.view.tacticalPanX *= 0.5; s.view.tacticalPanY *= 0.5;
    s.cam.release();
    const back = s.run(6).z;
    ok(back >= 0.8 && back < 1.1, `手动缩到 50% 后慢慢接回慢推，6 秒后 ${Math.round(back * 100)}%`);
    const [p, q] = [30, 60].map(fps => { const t = stage(); t.view.men = fight(CX + 900, CY, 300); t.run(3, undefined, false, fps); t.cam.focus('breach', { x: CX - 500, y: CY }, 5); return t.run(1, undefined, false, fps); });
    ok(Math.abs(p.x - q.x) < 40, '30 帧与 60 帧走位一致');
}
console.log(bad.length ? `不合格 ${bad.length} 项` : '全部合格');
process.exit(bad.length ? 1 : 0);
