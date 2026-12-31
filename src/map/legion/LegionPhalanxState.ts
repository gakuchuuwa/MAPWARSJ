
/** 战略地图上兵、船「多一个 / 少一个」的渐显、渐隐时长（ms） */
export const FIGURE_FADE_MS = 2000;

/** 正在渐隐退场的旧身影：复活前的尸体、换兵种前的旧兵、减掉的格位 */
export interface LegionGhost {
    index: number;
    slot: LegionSlotInfo;
    start: number;
    /** 换兵种时记下旧兵种；不填 = 跟该格位现在的兵种 */
    unitType?: string;
}

export interface LegionSlotInfo {
    state: 'ALIVE' | 'DYING' | 'DEAD';
    stateStartTime: number;
    type: 'infantry' | 'archer';
    deathDirection?: number;
    deadOffsetX?: number;
    deadOffsetY?: number;
    deadLat?: number;
    deadLng?: number;
    /** 渐显起点；不填 = 一直在场 */
    bornAt?: number;
    /** 上一帧战略地图画的兵种与相对军团中心的偏移（换兵种、减格位时给渐隐用） */
    unitType?: string;
    off?: { x: number; y: number };
}

export interface LegionUnitState {
    slots: LegionSlotInfo[];
    maxTroops: number;
    lastTroops: number;
    rows: number; // [NEW] Square Grid
    cols: number; // [NEW] Square Grid
    vitalitySeed: number;
    isFighting: boolean;
    lastDirection: number;
    spawnTick: number; // [NEW] Track creation time for animation
    ghosts: LegionGhost[];
}

/**
 * Manages state for AI LEGIONS.
 * Features: Mixed Formation (Infantry Front / Archer Rear).
 */
export class LegionPhalanxStateManager {
    private static states: Map<string, LegionUnitState> = new Map();

    private static seenUnits: Set<string> = new Set(); // [NEW] Track seen units to prevent re-spawn animation

    public static getState(unitId: string): LegionUnitState | undefined {
        return this.states.get(unitId);
    }

    /** 格位回到活人：原来的尸体渐隐，新兵渐显 */
    private static revive(state: LegionUnitState, index: number, tick: number): void {
        const slot = state.slots[index];
        state.ghosts.push({ index, slot: { ...slot }, start: tick });
        slot.state = 'ALIVE';
        slot.stateStartTime = tick;
        slot.bornAt = tick;
        slot.deathDirection = undefined;
        slot.deadOffsetX = undefined;
        slot.deadOffsetY = undefined;
        slot.deadLat = undefined;
        slot.deadLng = undefined;
    }

    /** 战斗结束：胜军补回满编（渐变，不瞬间跳变） */
    public static restore(unitId: string, tick: number): void {
        const state = this.states.get(unitId);
        if (!state) return;
        state.slots.forEach((slot, i) => { if (slot.state !== 'ALIVE') this.revive(state, i, tick); });
        state.isFighting = false;
        state.maxTroops = state.lastTroops;
    }

    public static reset(unitId: string) {
        this.states.delete(unitId);
        // Do NOT remove from seenUnits here, so if it's re-added (e.g. after battle reset), it won't play spawn anim again.
    }

    /** 军团彻底移除时释放状态，避免 seenUnits/states 无限增长导致长时间运行 OOM */
    public static dispose(unitId: string): void {
        this.states.delete(unitId);
        this.seenUnits.delete(unitId);
    }

    /**
     * Recalculates unit types (Infantry vs Archer).
     * Rule: Low Index (Center) = Archers. High Index (Outer) = Infantry.
     */
    private static recalculateTypes(state: LegionUnitState, totalCount: number) {
        if (totalCount === 9 || totalCount === 10) {   // 10 = 编制 9 + 主将队（2026-09-23）
            // [USER REQUEST] 3x3 Grid: Front 2 rows (0-5) Infantry, Back 1 row (6-8) Archers
            state.slots.forEach((slot, index) => {
                if (index >= 6) {
                    slot.type = 'archer';
                } else {
                    slot.type = 'infantry';
                }
            });
        } else {
            // Legacy / Default Logic (Inner 30% are archers)
            const archerCount = Math.floor(totalCount * 0.3);
            state.slots.forEach((slot, index) => {
                if (index < archerCount) {
                    slot.type = 'archer';
                } else {
                    slot.type = 'infantry';
                }
            });
        }
    }

    public static update(
        unitId: string,
        troops: number,
        rows: number,
        cols: number,
        count: number,
        direction: number,
        tick: number,
        isFighting: boolean,
        center?: { x: number, y: number },
        unprojectFn?: (x: number, y: number) => { lat: number, lng: number },
        getOffsetFn?: (index: number) => { x: number, y: number },
        /** [2026-08-09 编队级阵亡] 13 场景：槽位死亡改由编队级（squadStates[i]='DEATH'）接管，
         *  跳过整军随机侵蚀（否则两套死亡逻辑打架：整军按比例随机杀槽位 + 编队按轮询扣光）。
         *  默认 false → 8/9/10 整军侵蚀逐像素不变。 */
        skipErosion: boolean = false
    ): LegionUnitState {
        let state = this.states.get(unitId);

        if (!state) {
            const slots: LegionSlotInfo[] = [];
            for (let i = 0; i < count; i++) {
                slots.push({ state: 'ALIVE', stateStartTime: tick, type: 'infantry' });
            }

            // [FIX] Check if we've seen this unit before
            // If seen, set spawnTick to way in the past so animation is skipped
            const hasSeen = this.seenUnits.has(unitId);
            this.seenUnits.add(unitId);
            const initialSpawnTick = hasSeen ? (tick - 99999) : tick;

            state = {
                slots,
                maxTroops: troops,
                lastTroops: troops,
                rows: rows,
                cols: cols,
                vitalitySeed: Math.floor(Math.random() * 1000),
                isFighting: isFighting,
                lastDirection: direction,
                spawnTick: initialSpawnTick, // [NEW] Set spawn time (skip if seen)
                ghosts: [],
            };
            this.states.set(unitId, state);
            this.recalculateTypes(state, count);
            return state;
        }

        if (state.ghosts.length) state.ghosts = state.ghosts.filter((g) => tick - g.start < FIGURE_FADE_MS);

        // Check Resize
        if (state.rows !== rows || state.cols !== cols || state.slots.length !== count) {
            state.rows = rows;
            state.cols = cols;
            // 减掉的格位渐隐，多出的格位渐显
            state.slots.splice(count).forEach((slot, i) => state!.ghosts.push({ index: count + i, slot, start: tick, unitType: slot.unitType }));
            state.slots.forEach((slot, i) => { if (slot.state !== 'ALIVE') this.revive(state!, i, tick); });
            for (let i = state.slots.length; i < count; i++) {
                state.slots.push({ state: 'ALIVE', stateStartTime: tick, type: 'infantry', bornAt: tick });
            }
            state.lastTroops = troops;
            state.maxTroops = troops;
            state.lastDirection = direction;
            this.recalculateTypes(state, count);
            return state;
        }

        if (state.lastDirection !== direction) {
            state.lastDirection = direction;
        }

        if (isFighting && !state.isFighting) {
            state.isFighting = true;
            // 整军 DEATH 可能以 troops=0 再进入「交战态」保尸体，禁止把 maxTroops 刷成 0
            if (troops > 0) state.maxTroops = troops;
        } else if (!isFighting && state.isFighting) {
            state.isFighting = false;
        }

        // Revival Logic（战损侵蚀的逆操作，2026-07-16）：
        // 【2026-08-10 修】必须与侵蚀同一个门控 —— 只关侵蚀不关复活，两套死亡逻辑照样打架：
        // 13 场景槽位由 squadStates[i]='DEATH' 杀（编队级轮询），复活却还按整军比例算，
        // targetAlive = ceil(9 × troops/maxTroops) 与「编队 i 扣光」的判据不同源（ceil 边界 +
        // 残兵不均分 + maxTroops/squadBaseTroops 捕获时机不同）→ 刚死的槽位下一帧被复活，
        // 再下一帧又被编队级杀掉，且每次重新 Math.random() 死亡朝向 → 尸体逐帧抽搐。
        if (!skipErosion)
        // 旧 bug：DEAD 格永不复活——打残过的军团补满兵后地图上仍缺人，直到缩放触发重建。
        // 按同一比例公式复活：① 新战斗开始 maxTroops 重置 → ratio=1 满员归位；
        // ② 和平期补员/伤兵归队 → 逐步复活。内圈先活（与"外圈先死"对称）。
        {
            const healthRatio = Math.min(1, Math.max(0, troops / Math.max(1, state.maxTroops)));
            const targetAlive = Math.ceil(state.slots.length * healthRatio);
            let currentAlive = 0;
            state.slots.forEach(s => { if (s.state === 'ALIVE') currentAlive++; });
            let reviveNeeded = targetAlive - currentAlive;
            if (reviveNeeded > 0) {
                const candidates: number[] = [];
                state.slots.forEach((s, i) => { if (s.state !== 'ALIVE') candidates.push(i); });
                candidates.sort((a, b) => a - b); // Low Index 先复活（内圈）
                for (let i = 0; i < candidates.length && reviveNeeded > 0; i++) {
                    this.revive(state, candidates[i], tick);
                    reviveNeeded--;
                }
            }
        }

        // Erosion Logic
        if (state.isFighting && troops < state.lastTroops && !skipErosion) {
            const healthRatio = Math.max(0, troops / Math.max(1, state.maxTroops));
            const totalSlots = state.slots.length;
            const targetAlive = Math.ceil(totalSlots * healthRatio);

            let currentAlive = 0;
            state.slots.forEach(s => { if (s.state === 'ALIVE') currentAlive++; });

            let killNeeded = currentAlive - targetAlive;
            const frameCap = Math.max(1, Math.floor(totalSlots * 0.05));
            if (killNeeded > frameCap) killNeeded = frameCap;

            if (killNeeded > 0) {
                // Kill Outer Ring First (High Index)
                const candidates: number[] = [];
                state.slots.forEach((s, i) => {
                    if (s.state === 'ALIVE') candidates.push(i);
                });
                // [USER REQUEST] Randomize casualties instead of outer ring first
                // candidates.sort((a, b) => b - a); // OLD: High to Low (Outer Ring)
                candidates.sort(() => Math.random() - 0.5); // NEW: Random Shuffle

                for (let i = 0; i < candidates.length && killNeeded > 0; i++) {
                    const idx = candidates[i];
                    const slot = state.slots[idx];
                    slot.state = 'DYING';
                    slot.stateStartTime = tick;
                    slot.deathDirection = Math.floor(Math.random() * 8); // Random death dir

                    if (getOffsetFn) {
                        const offset = getOffsetFn(idx);
                        slot.deadOffsetX = offset.x;
                        slot.deadOffsetY = offset.y;
                        if (center && unprojectFn) {
                            const world = unprojectFn(center.x + offset.x, center.y + offset.y);
                            slot.deadLat = world.lat;
                            slot.deadLng = world.lng;
                        }
                    }
                    killNeeded--;
                }
            }
        }

        state.lastTroops = troops;
        return state;
    }

    public static isVisualFrontline(state: LegionUnitState, index: number, direction: number): boolean {
        // [SIMPLIFIED] Outer 30% are frontline
        const total = state.slots.length;
        return index > total * 0.6;
    }
}
