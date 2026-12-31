/**
 * 守城建筑：城墙城门倒塌、建筑挨打成废墟、箭塔与城内建筑射击。
 *
 * [2026-12-24 主人令整理 Scene13WarLayer.ts] 从主文件原样搬出，逻辑一行未改；写法同 Scene13Render.ts：
 * 函数以 `this: Scene13WarLayer` 调用，状态仍在战斗主类上。
 */
import type { Scene13WarLayer } from '../Scene13WarLayer';
import { DE_DESTR_FALLBACK, DE_RUBBLE_FALLBACK, destrCandidatesOf, destrFamilyOf, rubbleCandidatesOf } from '../../data/buildingDestructionAssets';
import { BLD_MIN_DESTROY_BASE, BLD_MIN_DESTROY_PER_SIDE, CITY_TYPE_BLD_FLOOR_MULT, CITY_TYPE_GATE_FLOOR_SEC, COLLAPSE_ANIM_DUR, DE_RULER_K, DE_TILE_PX, HERO_DAMAGE_TAKEN, UNIT_PX } from './Scene13CombatMath';
import { PROJ_SPEED_PX } from './Scene13ProjectilesAndFx';
import { SKILL_FRENZY_ATKSPD, SKILL_FRENZY_DMG } from './Scene13Skills';
import { noteShieldHit } from './Scene13SkillVfx';
import type { ArrowTower, CityBuildingEntry, DecorSprite, WarBuilding, WarMan } from './Scene13Types';
import { WALL_GATE_STATS, bldFootprintSide } from './Scene13UnitTables';

/** 守方据点建筑（箭塔 / 城堡 / 城内建筑）射击的抛射物：DE 火焰弓箭手 / 火箭车同款火箭（2026-11-04 主人令「射击才用火箭连射」） */
const DEF_BLD_PROJ = 'PROJ_ARROW_FIRE';

/** 守方建筑一轮齐射里各弓手松弦的随机错开上限（秒）：几人差不多同时放，不是同一点等间隔连发（2026-11-04 主人令） */
const DEF_BLD_RELEASE_JITTER = 0.4;

/** 城堡 / 奇观一轮齐射支数（驻守弓手最多） */
const DEF_BLD_SHOOTERS_CASTLE = 5;
/** 大型箭塔：一轮四箭；射程、攻击比小塔高，装填慢一点，免得守方太强 */
const GREAT_TOWER = { shooters: 4, range: 440, reload: 2.4, atk: 7 };

/**
 * 守方建筑一轮齐射支数 = 里面的弓手数：照 DE「驻军越多箭越多」按建筑大小分档
 * （2026-11-04 与主人议定）：城堡/奇观 5、城镇中心 4、兵营/靶场/马厩/市场/修道院/大学/攻城工坊 3、
 * 箭塔/哨站/铁匠铺 2、民居/磨坊/毡帐等小建筑 1。
 */
function defBuildingShooters(name: string): number {
    const n = name.toUpperCase();
    if (n.includes('CASTLE') || n.includes('WONDER') || n.includes('KREPOST')) return DEF_BLD_SHOOTERS_CASTLE;
    if (n.includes('TOWN_CENTER')) return 4;
    if (/BARRACKS|ARCHERY_RANGE|STABLE|MARKET|MONASTERY|UNIVERSITY|SIEGE_WORKSHOP/.test(n)) return 3;
    if (/TOWER|OUTPOST|BLACKSMITH/.test(n)) return 2;
    return 1;
}

/** 城角、城垛的方柱 */
export const isWallPost = (b: WarBuilding): boolean => /_POST|CORNER/.test(b.sprite.asset);

/** 按战场的等轴格沿墙线划段。另一道门和断墙截断本段；城角、城垛归进本段后到此为止，跟着这段墙一起掉血、一起塌
 *  （2026-12-31 主人「城墙四个角的城垛没有和四边城门城墙绑定在一起吗？请绑一起」）。两门间的墙和城角归较近的一门。 */
export function bindWallSections(this: Scene13WarLayer): void {
    const pieces = this.wallGates.map(b => ({ b, ab: this.tileAB(b.x, b.y) }));
    const nearest = new Map<WarBuilding, { gate: WarBuilding; distance: number }>();
    for (const { b: gate, ab } of pieces) {
        if (gate.key !== 'STONE_GATE') continue;
        // 在两条格轴中选门旁有连续墙件的一条。素材锚点有亚像素误差，按格留少量余量。
        const lines: { b: WarBuilding; offset: number }[][] = [[], []];
        const hits = [0, 0];
        for (const { b, ab: pos } of pieces) {
            if (b === gate || b.f !== gate.f) continue;
            for (let axis = 0; axis < 2; axis++) {
                if (Math.abs(pos[1 - axis] - ab[1 - axis]) > 0.25) continue;
                const offset = pos[axis] - ab[axis];
                lines[axis].push({ b, offset });
                if (Math.abs(offset) <= 4) hits[axis]++;
            }
        }
        const line = lines[hits[1] > hits[0] ? 1 : 0];
        line.sort((a, b) => Math.abs(a.offset) - Math.abs(b.offset));
        // 一格宽的篱笆门以相邻两扇合成一个门洞。
        if (!gate.section && gate.sprite.asset.includes('FENCE_GATE')) {
            const twin = line.find(p => Math.abs(p.offset) <= 1.25 && p.b.sprite.asset.includes('FENCE_GATE'));
            if (twin) gate.section = twin.b.section;
        }
        if (!gate.section) {
            const material = gate.maxHp >= WALL_GATE_STATS.FORTIFIED_GATE.hp ? 'fortified'
                : gate.maxHp <= WALL_GATE_STATS.WOOD_WALL.hp ? 'wood' : 'stone';
            gate.section = { gate, members: [], material };
            gate.maxHp *= 1.5;
            gate.hp *= 1.5;
        }
        gate.section.members.length = 0;
        for (const sign of [-1, 1]) {
            let prev = 0;
            for (const { b, offset } of line) {
                const distance = offset * sign;
                if (distance <= 0) continue;
                // 四格门洞的门心到第一节墙为 2.5 格，之后每格一节。
                if (distance - prev > (prev ? 1.25 : 2.75) || b.key === 'STONE_GATE') break;
                if (distance < (nearest.get(b)?.distance ?? Infinity)) nearest.set(b, { gate, distance });
                if (isWallPost(b)) break;
                prev = distance;
            }
        }
    }
    for (const { b } of pieces) {
        if (b.key !== 'STONE_GATE') b.section = nearest.get(b)?.gate.section;
        if (!b.section) continue;
        b.section.members.push(b);
        b.hp = b.section.gate.hp;
        b.maxHp = b.section.gate.maxHp;
    }
}

/** 营寨一边的营门带同一边的栅墙：血量规矩同城墙的墙段（见 bindWallSections）。 */
export function bindCampWalls(parts: WarBuilding[]): void {
    const gate = parts.find(b => b.key === 'STONE_GATE');
    if (!gate) return;
    const section = { gate, members: parts, material: 'wood' as const };
    gate.maxHp *= 1.5;
    for (const b of parts) {
        b.section = section;
        b.hp = b.maxHp = gate.maxHp;
    }
}

/** 解除阻挡，士兵随即可以通行。 */
function openWall(b: WarBuilding): void {
    b.sprite.obstruction = undefined;
    b.sprite.obstructionDisabled = true;
    if (b.extraSprites) for (const sp of b.extraSprites) { sp.obstruction = undefined; sp.obstructionDisabled = true; if (sp.asset.startsWith('DECAMP:')) sp.destroyed = true; }
}

/** 单个墙/门/垛段坍塌（严格对齐 DE empires2_x2_p1.dat）：
 *  - 石墙(Unit 117) / 垛墙(Unit 155)：按 `wallBreachRatio`（75%/50%/25%/0% 四档交错）定格在 D25 / D50 / D75 / FOUNDATION_1X1_RUBBLE，扬起 `FX_WALL_DUST` 尘土并解除阻挡；
 *  - 木栅栏(Unit 72) / 强木栅栏(Unit 119)：按 `wallBreachRatio` 阈值触发 `FX_WALL_DUST` + 切 `FOUNDATION_1X1_RUBBLE`；
 *  - 篱笆(Unit 1062)：按 `wallBreachRatio` 阈值触发 `FX_WALL_DUST` + 切 `BATTLEFIELD:FENCE_RUBBLE`；
 *  - 城门(Unit 64)：必须 0 血完全摧毁，照播 DE 独立 100 帧倒塌动画（`*_GATE_*_DESTR` → `*_GATE_*_RUBBLE`）。 */
export function collapseOneWall(this: Scene13WarLayer, b: WarBuilding, quiet = false): void {
    // 🔴 [2026-12-23 主人「中间的城门被毁才拉近，而且只拉一次。其他不用拉镜头。因为中间城门被毁意味着城中的士兵要全军出击了」]
    //    晋级赛认这座城的中圈（tournamentMidGateDown），攻城战认守方头一座城门（isDefenderGateDestroyed）：都是城里守军全军出击的那一刻。要在下面改状态之前判
    if (!quiet && !b.campFence && b.key === 'STONE_GATE' && this.userInteractingTimer <= 0
        && (this.tournament ? this.tournamentWallRing(b) === 1 && !this.tournamentMidGateDown(b.f) : b.f === 1 && !this.isDefenderGateDestroyed())) {
        this.camera.focus('breach', b, 5.2);
    }
    openWall(b);
    // 🔴 [2026-10-15] 墙/门/垛塌都走这里 → 只在这一处播倒塌音，避免重复播放（城门带塌的那一段传 quiet，不重复播）
    if (!quiet) this.playBattleSound('wall_collapse', b.x, b.y);
    this.lastCollapseAt = performance.now();
    const br = this.wallBreachRatio(b);
    if (b.sprite.asset.includes('FENCE') || b.rubbleAsset === 'BATTLEFIELD:FENCE_RUBBLE') {
        // 🔴 [2026-10-16 主人令「篱笆的门，在坍塌的时候，错用了栅栏门，请修复，和DE保持一致，依然用篱笆门」
        //    ＋「栅栏和强木栅栏的坍塌怎么 爆炸效果？请检查，和DE保持一致」]
        //    篱笆门或 0% 破口档切 FENCE_RUBBLE；75%/50%/25% 破口档保留原贴图由 drawDecorSprite 绘制参差断木残桩。
        const a = b.sprite.asset;
        b.sprite.collapse = undefined;
        if (b.key === 'STONE_GATE' || br <= 0) {
            b.sprite.asset = 'BATTLEFIELD:FENCE_RUBBLE';
            b.sprite.frame = a.includes('GATE') ? 3 : a.includes('CORNER') ? 2 : (a.includes('POST') || a.endsWith('_N')) ? 4 : a.endsWith('_SE') ? 1 : 0;
        }
        this.spawnFx('FX_WALL_DUST', b.x, b.y - this.elevationLiftAt(b.x, b.y), 0);
    } else if (b.key === 'STONE_WALL' || b.key === 'FORTIFIED_WALL' || b.key === 'WOOD_WALL') {
        b.sprite.collapse = undefined;
        if (b.destrAssets && br > 0) {
            const stageIdx = br >= 0.75 ? 0 : (br >= 0.50 ? 1 : 2);
            b.sprite.asset = 'BUILDINGANIM:' + b.destrAssets[stageIdx];
            b.sprite.frame = 0;
        } else if (b.key !== 'WOOD_WALL' || br <= 0) {
            b.sprite.asset = 'BUILDINGANIM:FOUNDATION_1X1_RUBBLE';
            b.sprite.frame = 0;
        }
        this.spawnFx('FX_WALL_DUST', b.x, b.y - this.elevationLiftAt(b.x, b.y), 0);
    } else if (b.rubbleAsset) {
        this.collapseToRubble(b.sprite, b.rubbleAsset.slice(0, -'_RUBBLE'.length));
    } else {
        b.sprite.destroyed = true;
    }
    b.hp = 0;
}

/** 所有可能播放倒塌动画的装饰精灵（城墙/城门/箭塔/城内建筑/营寨）。 */
export function collapsibleSprites(this: Scene13WarLayer): DecorSprite[] {
    // 同一精灵可能同时挂在两张表上（如箭塔 = arrowTowers + defBuildings）⇒ 用 Set 去重，
    // 否则倒塌帧会被推进两次（播放速度变两倍）。
    const seen = new Set<DecorSprite>();
    const out: DecorSprite[] = [];
    const add = (sp: DecorSprite): void => {
        if (sp.indestructible || seen.has(sp)) return;
        seen.add(sp);
        out.push(sp);
    };
    for (const b of this.wallGates) add(b.sprite);
    for (const b of this.campWalls) add(b.sprite);
    for (const t of this.arrowTowers) add(t.sprite);
    for (const b of this.cityBuildings) add(b.sprite);
    // 🔴 [2026-10-15 主人令「有坍塌动画的都是建筑」] 营寨也登记为建筑（只在 defBuildings 里）⇒ 倒塌帧同样要推进
    for (const b of this.defBuildings) add(b.sprite);
    return out;
}

/**
 * 预载一件素材的「破损 / 倒塌 / 残骸」整条链（含 DE 同族与通用兜底）。
 * 🔴 [2026-10-15 主人令「所有建筑请和 DE 保持一致……蒙古包和其他建筑一样，都是先燃后塌」]
 *    城寨/蒙古包这类**场景装饰建筑 DE 没有 destruction 素材**（只有一帧静态图），
 *    这里按 `buildingDestructionAssets` 的同族表（棚屋/蒙古包 → DE 黑暗时代民居）与
 *    通用 1×1 兜底一起预载 —— 开战前全部就绪，战斗中切形态才不会因未加载而卡帧。
 */
export function ensureDestrAssetsFor(this: Scene13WarLayer, name: string): void {
    this.ensureNatureAsset('BUILDING:' + name + '_DAMAGED');   // DE 部分建筑无破损档：有就切，没有跳过
    this.ensureNatureAsset('BUILDINGANIM:' + name + '_DESTR');
    this.ensureNatureAsset('BUILDINGANIM:' + name + '_RUBBLE');
    const fam = destrFamilyOf(name);
    if (fam !== name) {
        this.ensureNatureAsset('BUILDINGANIM:' + fam + '_DESTR');
        this.ensureNatureAsset('BUILDINGANIM:' + fam + '_RUBBLE');
    }
    this.ensureNatureAsset('BUILDINGANIM:' + DE_DESTR_FALLBACK);
    this.ensureNatureAsset('BUILDINGANIM:' + DE_RUBBLE_FALLBACK);
}

/**
 * 让装饰精灵播倒塌动画 → 切残骸：按「自身 → DE 同族 → 通用 1×1」逐级取素材，
 * 有 DESTR 就播（step 里 collapse.t 推进完切 rubble）；无 DESTR 就直接切 rubble。
 * 🔴 [2026-10-15 主人令「所有建筑受伤掉血、血没了就坍塌，和 DE 一样」]
 *    兜底链保证**任何建筑都不会血一归零就凭空消失**（棚屋/蒙古包/哨站一样播 DE 倒塌 → 留残骸）。
 *    时长一律 DE 的 `COLLAPSE_ANIM_DUR`(8.33s)。营寨装饰不是建筑，永不走这里。
 */
export function collapseToRubble(this: Scene13WarLayer, sprite: DecorSprite, name: string, customRubble?: string): void {
    if (sprite.indestructible) return;
    const destr = destrCandidatesOf(name).find((a) => this.natureCache[a]?.img?.complete);
    const rubble = rubbleCandidatesOf(name, customRubble).find((a) => this.natureCache[a]?.img?.complete) ?? null;
    if (destr) {
        sprite.asset = destr;
        sprite.frame = 0;
        sprite.collapse = { t: 0, dur: COLLAPSE_ANIM_DUR, rubbleAsset: rubble };
    } else if (rubble) {
        sprite.asset = rubble;
        sprite.frame = 0;
    }
}

/** 中心建筑：只在攻城战选，**只在守方建筑里选**（营寨是攻方建筑，永远不参与）。
 *  城堡优先，其次城镇中心，都没有取离城内建筑群中心最近的一栋（箭塔除外）。 */
export function pickCenterBuilding(this: Scene13WarLayer): WarBuilding | null {
    if (this.battleType !== 'siege') return null;
    const list = this.defBuildings.filter(b => b.f === 1 && !b.bld!.tower);
    if (list.length === 0) return null;
    const castle = list.find(b => b.key.startsWith('BLD:CASTLE:') || b.bld!.name.includes('CASTLE'));
    if (castle) return castle;
    const tc = list.find(b => b.bld!.name.includes('TOWN_CENTER'));
    if (tc) return tc;
    const cx = list.reduce((n, b) => n + b.x, 0) / list.length, cy = list.reduce((n, b) => n + b.y, 0) / list.length;
    let pick = list[0], pd = Infinity;
    for (const b of list) { const d = (b.x - cx) ** 2 + (b.y - cy) ** 2; if (d < pd) { pd = d; pick = b; } }
    return pick;
}

// 木门保留木墙的护甲类别，近防、远防各比木墙低一点。石门与加固门原本就比各自的墙低。
const WOOD_GATE = { ...WALL_GATE_STATS.WOOD_WALL, name: '木栅门', meleeArmor: 1, pierceArmor: 4 };
export function buildingDefense(part: WarBuilding) {
    if (part.key === 'STONE_GATE') {
        if (part.section?.material === 'wood') return WOOD_GATE;
        if (part.section?.material === 'fortified') return WALL_GATE_STATS.FORTIFIED_GATE;
    }
    return WALL_GATE_STATS[part.key] ?? WALL_GATE_STATS.STONE_WALL;
}

/** 正面攻击和爆破共用结算。先按实际挨打部件的护甲算伤害，再扣所属城门的血。 */
export function hitBuilding(this: Scene13WarLayer, part: WarBuilding, damage: number): void {
    const section = part.section;
    const b = section?.gate ?? part;
    if (damage <= 0 || b.hp <= 0 || !this.wallStanding(b)) return;
    const firstHit = b.hitAt === undefined;
    b.hitAt ??= this.battleSec;
    const before = b.hp;
    b.hp -= damage;
    if (b.bld) {
        onDefBuildingHit.call(this, b);
        return;
    }
    if (section) {
        const row = b.campFence ? CITY_TYPE_GATE_FLOOR_SEC.stockade : this.defenderCityType ? CITY_TYPE_GATE_FLOOR_SEC[this.defenderCityType] : undefined;
        const floorSec = (row ?? { wood: 20, stone: 35, fortified: 42 })[section.material];
        const minHp = b.maxHp * (1 - (this.battleSec - b.hitAt) / floorSec);
        b.hp = Math.max(b.hp, minHp);
    }
    if (b.hp <= b.maxHp * this.wallBreachRatio(b)) {
        this.collapseOneWall(b);
        if (section) for (const member of section.members) {
            if (member === b) continue;
            if (member.key === 'STONE_GATE') { this.collapseOneWall(member, true); continue; }
            // 整段当场放行，墙体从门向两侧每 0.1 秒倒一节，各停在自己的随机破口档
            openWall(member);
            member.hp = 0;
            const tiles = Math.hypot(member.x - b.x, member.y - b.y) / Math.hypot(48, 24);
            this.pendingWallFalls.push({ b: member, at: this.battleSec + 0.1 * Math.max(0, tiles - 1.5) });
        }
        return;
    }
    if (!firstHit && b.hp === before) return;
    // 血量共用，破损各走各的：每节墙按自己的完好程度换档，只在跨档时换贴图。
    for (const member of section?.members ?? [b]) {
        member.hp = b.hp;
        member.hitAt = b.hitAt;
        if (!member.destrAssets) continue;
        const stage = Math.ceil(this.wallLookRatio(member) * 4);
        if (stage < Math.ceil(this.wallLookRatio(member, before) * 4)) {
            member.sprite.asset = 'BUILDINGANIM:' + member.destrAssets[3 - stage];
            member.sprite.frame = 0;
        }
    }
}

const bldSide = (sp: DecorSprite, name: string): number => sp.greatTower ? 3 : bldFootprintSide(name);

/** 建筑挨打后的表现：血≤50% 换破损贴图；血≤0 倒塌成残骸并停火。 */
export function onDefBuildingHit(this: Scene13WarLayer, b: WarBuilding): void {
    const sp = b.sprite, name = b.bld!.name;
    // 🔴 [2026-10-15 主人令「建筑被击毁的又太快了……按占的格子多少来设计，不要太长，比现在稍微长一点就行」]
    //    保底时间 = BLD_MIN_DESTROY_BASE + BLD_MIN_DESTROY_PER_SIDE × 占地边长（1×1 箭塔 7 秒 / 2×2 民居 10 / 3×3 兵营 13 / 4×4 城镇中心·城堡 16）。
    //    从首次挨打（hitAt）算起，血量不低于按保底时间线性掉到 0 的那条线 ⇒ 人再多也快不过保底；人少打得慢照常按实际伤害。
    //    实测改前（小城安定）：民居 7.4 秒、磨坊 10.1、铁匠铺 7.5、城镇中心 12 —— 大小建筑倒得一样快。
    if (sp.destroyed || sp.collapse || sp.asset.includes('_RUBBLE')) return;
    if (b.hitAt !== undefined) {
        const ct = this.defenderCityType;
        const cityMult = (ct && CITY_TYPE_BLD_FLOOR_MULT[ct]) ? CITY_TYPE_BLD_FLOOR_MULT[ct] : 1.0;
        const floorSec = (BLD_MIN_DESTROY_BASE + BLD_MIN_DESTROY_PER_SIDE * bldSide(sp, name)) * cityMult;
        const minHp = b.maxHp * (1 - (this.battleSec - b.hitAt) / floorSec);
        if (b.hp < minHp) b.hp = minHp;
    }
    if (b.hp <= 0) {
        if (b.bld!.tower) b.bld!.tower.down = true;
        for (const t of this.castleTowers) if (t.sprite === sp) t.down = true;
        for (const t of this.arrowTowers) if (t.sprite === sp) t.down = true;
        sp.obstruction = undefined;
        sp.obstructionDisabled = true;
        if (Array.isArray((sp as any).annexSprites)) for (const ax of (sp as any).annexSprites) { ax.destroyed = true; ax.obstruction = undefined; ax.obstructionDisabled = true; }
        this.playBattleSound('building_collapse', b.x, b.y);
        this.addBattleScorch(b.x, b.y, 26 + bldSide(sp, name) * 11, 'fire');
        this.collapseToRubble(sp, name, b.rubbleAsset);
        if (!sp.collapse && !sp.asset.includes('_RUBBLE') && sp.asset !== b.rubbleAsset) sp.destroyed = true;
    } else if (b.hp <= b.maxHp * 0.5) {
        const dmg = 'BUILDING:' + name + '_DAMAGED';
        if (sp.asset !== dmg && this.natureCache[dmg]?.img?.complete) { sp.asset = dmg; sp.frame = 0; }
    }
}

/** 记录一座可射箭建筑（供 30 秒随机三形态 + 未坍塌射箭用）。name = 素材名（如 ASIA_HOUSE_AGE3 / CHIN_CASTLE_AGE3）。 */
export function trackCityBuilding(this: Scene13WarLayer, sp: DecorSprite, kind?: string, customName?: string, f: 0 | 1 = 1): void {
    const name = customName || (sp.asset.startsWith('BUILDING:') ? sp.asset.slice('BUILDING:'.length) : sp.asset.replace(/^DECAMP:/, ''));
    // 🔴 [2026-10-15 主人令「九建筑和箭塔一样的攻击效果和特效」] 射程/装填/攻击力与城墙内侧箭塔同档
    //    （瞭望 320/2.2/5、警戒 360/2.0/6、高级 400/1.8/7），不再用窗台冷箭（240/3.2/3）。
    const isCastle = name.includes('CASTLE');
    const towerProfile = this.tournament
        ? (isCastle ? { range: 420, reload: 1.8, atk: 11 } : { range: 360, reload: 2.0, atk: 6 })
        : name.includes('_TOWER_AGE4')
            ? { range: 400, reload: 1.8, atk: 7 }
            : (this.defenderCityType === 'small_city' || this.defenderCityType === 'stockade')
                ? { range: 320, reload: 2.2, atk: 5 }
                : (this.defenderCityType === 'medium_city' || this.defenderCityType === 'pass')
                    ? { range: 360, reload: 2.0, atk: 6 }
                    : { range: 400, reload: 1.8, atk: 7 };
    if (sp.greatTower) { Object.assign(towerProfile, GREAT_TOWER); kind = 'GREAT_TOWER'; }
    this.cityBuildings.push({
        sprite: sp,
        name,
        f,
        cd: 1.0 + Math.random() * 2.5, // 错开初始开火时刻
        range: towerProfile.range,
        reload: towerProfile.reload,
        atk: towerProfile.atk,
    });
    this.registerDefBuilding(sp, name, undefined, kind, f);
    this.ensureProj('PROJ_ARROW');
    this.ensureProj(DEF_BLD_PROJ);   // 火箭连射素材开战前预载，第一轮齐射就有图
    // 🔴 开战前预载破损/残骸/倒塌动画素材（否则切形态时 pending>0 整场冻结）
    // 🔴 [2026-10-15 主人令「所有建筑和 DE 一致、蒙古包也先燃后塌」] 改走同族链+通用兜底预载：
    //    棚屋/蒙古包/哨站这些 DE 没有 destruction 素材的，也要在开战前把兜底素材备齐
    this.ensureDestrAssetsFor(name);
}

/**
 * 🔴 [2026-08-29 主人需求] 城墙内侧并列箭塔开火：
 *    找射程内最近的攻方士兵（f=0），冷却到点齐射火箭（fireDefBuildingVolley，2026-11-04 起）+
 *    🔴 [主人需求] 真实穿透伤害（一发 = atk，照 DE 箭塔科技 5/6/7、城堡 11）。
 *    塔在 30 秒随机切成破损/残骸（或保持完整继续射）后才停止射击。
 */
export function stepArrowTowers(this: Scene13WarLayer, dt: number): void {
    if (this.battleType !== 'siege' && !this.deCampaignMapId && !this.tournament) return;
    for (const t of this.arrowTowers) stepTowerShoot.call(this, t, dt);
    for (const c of this.castleTowers) stepTowerShoot.call(this, c, dt);
    // 🔴 [2026-12-28 主人令「一半为可以射箭，可以被摧毁的。只有射箭的设计为可以被摧毁的」]：
    //    驻了弓手的房屋（哪些驻见 siegeGarrison）没坍塌就放箭；晋级赛双方要塞建筑均按所属阵营射箭
    for (const b of this.cityBuildings) stepCityBuildingShoot.call(this, b, dt);
}

/** 单座塔/城堡：射程内有攻方士兵就按装填齐射一轮火箭，每支真实穿透伤害（见 fireDefBuildingVolley）。 */
function stepTowerShoot(this: Scene13WarLayer, t: ArrowTower, dt: number): void {
    if (t.down || t.sprite.destroyed || t.sprite.collapse) return;   // 已塌不再射
    // 🔴 塔贴图未加载（素材不存在/未就绪）→ 不画也不射（看不见的塔开火更假）
    const towerNa = this.natureCache[t.sprite.asset];
    if (!towerNa?.img?.complete) return;
    t.cd -= dt;
    if (t.cd > 0) return;
    // 塔顶开火点：贴图锚点在塔基，抬到塔身上部
    const isCastle = this.castleTowers.includes(t);
    const name = t.sprite.asset.replace(/^BUILDING:/, '');
    const shooters = isCastle ? DEF_BLD_SHOOTERS_CASTLE : defBuildingShooters(name);
    if (!this.fireDefBuildingVolley(t.x, t.y, UNIT_PX * 0.8, t.range, t.atk, shooters, name)) { t.cd = 0.25; return; }
    // 【攻】振己威：攻速加成（装填缩短），与士兵同口径
    t.cd = t.reload / (this.skillFrenzyTimer[1] > 0 ? SKILL_FRENZY_ATKSPD : 1.0);
}

/**
 * 🔴 [2026-11-04 主人令「射击才用火箭连射」+ 同日「不要做连续一个点射 5 箭，
 *    除了弩不符合历史」] 守方建筑一轮齐射 = **建筑里几名弓手各从一个射口放一支火箭**：
 *    · 射口沿建筑上沿横向排开（按占地宽度），不是同一点连发；
 *    · 几支差不多同时松弦，每支随机错开 0~DEF_BLD_RELEASE_JITTER 秒；
 *    · 每支各挑射程内一个攻方兵（可重复挑中同一人），落点各自独立；
 *    · 每支单独结算一次 DE 箭塔穿透伤害（射中谁伤谁，画面与伤害一致）。
 *    支数 = 里面的弓手数，照 DE「驻军越多箭越多」按建筑大小定（defBuildingShooters）。
 *    箭塔 / 城堡 / 城内建筑三条射击路共用这一处。射程内无敌返回 false。
 */
export function fireDefBuildingVolley(this: Scene13WarLayer, baseX: number, baseY: number, lift: number, range: number, atk: number, shooters: number, name: string, shooterF: 0 | 1 = 1): boolean {
    const fireY = baseY - lift;
    const srcElev = this.elevationLevelAt(baseX, baseY);
    // 射程内全部敌方士兵（受高地平滑射程加成：每高 1 级射程 +5%，最高 +35%）
    const inRange: WarMan[] = [];
    for (const m of this.men) {
        if (m.f === shooterF || m.hp <= 0 || m.unseen) continue;
        const dElev = srcElev - this.elevationLevelAt(m.x, m.y);
        const elevRangeMul = dElev > 0.2 ? (1.0 + Math.min(7, dElev) * 0.05) : 1.0;
        const effRange = range * DE_RULER_K * elevRangeMul * this.landWx.range;   // 塔档按旧尺（1 格 = 40px）记数，换到地图尺
        if ((m.x - baseX) ** 2 + (m.y - fireY) ** 2 <= effRange * effRange) inRange.push(m);
    }
    if (inRange.length === 0) return false;
    // 🔴 [2026-11-08 主人令「建筑射箭套用音效，arrow_storm.aud，不要其他的。但是是一个10秒的，不要连播」]
    //    箭塔放箭只播 arrow_storm（10s 整段），不再播 tower_arrow_flame、也不叠别的音效；
    //    12s 冷却由 AudioManager 管（10s + 2s 空档），所以是多座塔同时开火也只起一段，不会连播。
    this.playBattleSound('arrow_storm', baseX, fireY);
    // 射口横向排开：占地边长（格）× 地图尺的 0.7 作为射口总宽，单个弓手居中
    const span = shooters > 1 ? bldFootprintSide(name) * DE_TILE_PX * 0.7 : 0;
    const startLift = this.elevationLiftAt(baseX, baseY);
    const speed = PROJ_SPEED_PX[DEF_BLD_PROJ] ?? PROJ_SPEED_PX.PROJ_ARROW ?? 440;
    const frenzy = this.skillFrenzyTimer[shooterF] > 0 ? SKILL_FRENZY_DMG : 1.0;
    for (let i = 0; i < shooters; i++) {
        const alive = inRange.filter((m) => m.hp > 0);
        if (alive.length === 0) break;
        const foe = alive[(Math.random() * alive.length) | 0];
        const fx = baseX + (shooters > 1 ? (i / (shooters - 1) - 0.5) * span : 0);
        const fy = fireY + (Math.random() - 0.5) * UNIT_PX * 0.2;
        // 真实伤害：穿透，一发 = atk（DE 箭塔科技 5/6/7、城堡 11）；吃发射方八环 sideBonus · 白热化，
        // 以及 DE 高地伤害倍率（高打低 +25%、低打高 -25%）。远程：不计围攻人数、不吃围殴加成。
        const target = this.statsFor(foe.key, foe.f, !('sprite' in foe) && foe.hero === true);
        const dmg = Math.max(1, atk - target.pierceArmor);
        const dElev = srcElev - this.elevationLevelAt(foe.x, foe.y);
        const elevDmgMul = dElev >= 0.4 ? 1.25 : (dElev <= -0.4 ? 0.75 : 1.0);
        const skillMul = frenzy * this.panicTakenMul(foe) * this.shieldTakenMul(foe);
        // 晴天箭箭都中；风雨雾雪里按弓箭同一折扣射偏
        const hit = Math.random() < this.landWx.acc;
        if (hit) {
            if (this.skillShieldTimer[foe.f] > 0) noteShieldHit(foe, performance.now() * 0.001, true);
            foe.hp -= dmg * elevDmgMul * this.sideBonus[shooterF] * this.attritionMul() * skillMul
                * this.waterDmgMul(null, foe, false)   // 半渡而击：射水里的兵 ×1.25
                * (foe.hero ? HERO_DAMAGE_TAKEN : 1);   // 玩家免伤，与士兵刀箭同口径
        }
        // 🔴 [2026-09-09] 玩家被射倒走落马重整（heroDown），不变尸体永久离场
        if (foe.hp <= 0) {
            if (foe.hero) this.heroDown(foe);
            else this.pushCorpse(foe);
        }
        const ax = foe.x - fx, ay = foe.y - fy;
        const ad = Math.hypot(ax, ay) || 1;
        const aim = Math.atan2(ay, ax) + (hit ? 0 : (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.3));
        this.arrows.push({
            x: fx, y: fy,
            dx: Math.cos(aim), dy: Math.sin(aim), len: ad,
            t: 0, dur: ad / speed, f: shooterF, proj: DEF_BLD_PROJ,
            delay: Math.random() * DEF_BLD_RELEASE_JITTER,
            towerFlight: { startLift, endLift: this.elevationLiftAt(foe.x, foe.y) },
        });
    }
    return true;
}

/**
 * 驻了弓手、还没坍塌的房屋齐射火箭（2026-11-04 起，见 fireDefBuildingVolley），
 *    攻击/射程/装填与城墙内侧箭塔同档（瞭望 5/320/2.2、警戒 6/360/2.0、高级 7/400/1.8）。
 *    关键规则：坍塌即停火。未坍塌时正常射击；一旦切为残骸或被投石车砸毁，立即熄火！
 *    （注：旧版城池的城堡已在 castleTowers 中射击，这里跳过避免重复）。
 */
function stepCityBuildingShoot(this: Scene13WarLayer, b: CityBuildingEntry, dt: number): void {
    // 城堡已在 castleTowers 独立射击（旧版城池才有），跳过；新版城池里城堡只登记为普通建筑，照常射
    if (b.name.includes('CASTLE') && this.castleTowers.some((c) => c.sprite === b.sprite)) return;
    if (this.arrowTowers.some((t) => t.sprite === b.sprite)) return;
    // 坍塌即停火：已销毁、正在倒塌、或已切成 RUBBLE 残骸，立即停止射击
    if (b.sprite.destroyed || b.sprite.collapse || b.sprite.asset.includes('_RUBBLE')) return;
    // 建筑贴图未就绪不射
    const bNa = this.natureCache[b.sprite.asset];
    if (!bNa?.img?.complete) return;

    b.cd = (b.cd ?? 0) - dt;
    if (b.cd > 0) return;

    // 窗台/屋檐开火点：贴图锚点在底基，抬到建筑中上部
    const shooterF: 0 | 1 = b.f ?? 1;
    const great = b.sprite.greatTower;
    const shooters = great ? GREAT_TOWER.shooters : defBuildingShooters(b.name);
    if (!this.fireDefBuildingVolley(b.sprite.x, b.sprite.y, UNIT_PX * (great ? 1.8 : 0.6), b.range ?? 320, b.atk ?? 5, shooters, b.name, shooterF)) {
        b.cd = 0.3;   // 无目标或超出射程，稍后再寻
        return;
    }
    // 【攻】振己威：攻速加成（装填缩短），与士兵同口径
    b.cd = (b.reload ?? 2.2) / (this.skillFrenzyTimer[shooterF] > 0 ? SKILL_FRENZY_ATKSPD : 1.0);
}
