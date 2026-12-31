/**
 * BattleSceneLayer — 独立全屏战斗场景的生命周期控制
 *
 * 2026-08-09 主人定稿：战斗不进 ZOOM13 的旧方案作废，改独立战斗场景。
 *   上层 = Scene13WarLayer 全屏 canvas（独立屏幕坐标与等距网格）
 *   下层 = 战略地图（保持进入前的中心和 zoom，不参与战斗演出）
 *
 * 主要职责：
 *   1. 进场时暂停大战略、收起战略面板
 *   2. 场景激活期间维护战斗结束与残局停留生命周期
 *   3. 退场时解冻战斗、恢复大战略和面板
 */

import { GameConfig } from '../config/GameConfig'; // [2026-08-11 战败停留] FOLLOW_SWITCH_DELAY_MS 兜底
import { getGlobalUnitRenderer } from '../map/UnitRenderer';

export class BattleSceneLayer {
    /** 场景是否处于「激活」状态（演出中） */
    private active = false;
    /** 暂停钩子（GameApp 注入 timeSystem）：GlobalUnitRenderer 编队推进的暂停守卫用（用户手动暂停时编队停） */
    public pauseHook?: { setPaused(p: boolean): void; isGamePaused(): boolean };
    /** 战术层独立时钟只放行此军团所在的战斗。 */
    private followUnitId: string | null = null;
    /** [2026-08-10 13 独立时钟] 本次进场是否由**场景**把大战略暂停的（用户手动暂停不算）。
     *  true = 大地图停住、只有这场 13 战斗在跑（三国群英传/全面战争式的战术层）；
     *  用户自己按了暂停键进场的，标 false —— 那是真暂停，连战斗一起停。 */
    private strategyPausedByScene = false;
    /** 战术顶栏「暂停」键：只停战术推演，不改大战略的暂停状态（退出/重新进场自动清掉） */
    private tacticalPausedByUser = false;
    /** [2026-08-11 战败停留] 战败后保持 13 画面（冻结待命）到何时（performance.now 时间戳）。0 = 不停留 */
    private lingerUntil = 0;
    /** 本场 13 冻结着的战斗（BattleField 或 1v1 Battle）；退场时解冻，见 unfreezeScene13Battle */
    private frozenBattle: { scene13Frozen: boolean } | null = null;

    public isLingering(): boolean {
        return this.lingerUntil > 0;
    }

    /** 战斗开始 → 激活独立战斗画布并冻结大战略。
     *
     *  [2026-08-10 13 独立时钟·主人定稿] 进 13 **暂停大战略**：大地图（年历/AI/募兵/历史事件）
     *  停住，只有这场战斗按自己的时钟跑 —— 三国群英传 / 全面战争式的战略层 ⇄ 战术层分离。
     *  推翻 2026-08-09 的「进 13 不暂停」，理由：引擎给的 10~30 游戏秒装不下编队级演出
     *  （冲锋→接触→逐队阵亡），且大地图要快、战斗要慢的矛盾绑在一个时钟上无解。
     *  ⚠️ 用户自己按了暂停键的情况不接管（strategyPausedByScene=false），那是真暂停。 */
    public enter(followUnitId?: string | null): void {
        // 上一场淡出退场时面板还原是延后的（见 Scene13WarLayer.schedulePanelRestore）：新一场进场前必须先做掉
        (window as any).game?.scene13War?.flushPanelRestore?.();
        this.active = true;
        this.followUnitId = followUnitId ?? null;
        this.tacticalPausedByUser = false;
        // [2026-08-11 战败停留] 新战斗进场 → 取消残留的停留（上一场战败的 linger 不带到下一场）
        this.lingerUntil = 0;
        // 大战略暂停：仅在「本来没暂停」时接管，退场时原样还回去
        // 🔴 先置 strategyPausedByScene 再 setPaused(true)：setPaused 同步触发 onPauseChange
        //   （GameApp → audioManager.setGamePaused），回调里 isStrategyPausedByScene() 要能读到 true，
        //   否则 13 场景暂停会被当成用户真暂停，battle_loop 被停、13 战斗没有音效（2026-08-12 修）。
        if (this.pauseHook) {
            if (!this.pauseHook.isGamePaused()) {
                this.strategyPausedByScene = true;
                this.pauseHook.setPaused(true);
            } else {
                // 进场前用户已手动暂停：那是真暂停，不接管，退场时也不替用户解暂停
                this.strategyPausedByScene = false;
            }
        }

        // [2026-08-16 主人需求] 进入 13 战斗模式后，军团面板和军情面板自动收起（记录状态供退出时还原）
        const game = (window as any).game;
        game?.audioManager?.setGamePaused?.(false);
        game?.cameraFollowUI?.onEnterBattleScene13?.();
        game?.brawlFeedPanel?.onEnterBattleScene13?.();
    }

    /**
     * [2026-11-07 统一收敛] 战术战斗结束后的唯一战场停留入口（默认 3 秒 FOLLOW_SWITCH_DELAY_MS）：
     * 联动 Scene13WarLayer.beginLinger()（全军待命、旗帜飘动、尸体渐隐），并启动退场倒计时；
     * 幂等保护：本场已进入停留倒计时则不再重复刷新时长，到期由 tick() 统一 exit()。
     */
    public beginLingerAfterDefeat(delayMs: number = GameConfig.LEGION.FOLLOW_SWITCH_DELAY_MS): void {
        const game = (window as any).game;
        game?.scene13War?.beginLinger?.();
        game?.navalWar?.beginLinger?.();   // [2026-11-16] 海战场面残局同样停留
        if (!this.active) return;
        if (this.lingerUntil > 0) return;
        this.lingerUntil = performance.now() + Math.max(0, delayMs);
    }

    /** 陆战／海战战术播报是否还在念（念不完不准 exit） */
    private isTacticalBriefingPending(): boolean {
        const game = (window as any).game;
        return !!(game?.scene13War?.isBattleBriefingSpeaking?.() || game?.navalWar?.isBattleBriefingSpeaking?.());
    }

    /** 每帧镜头跟随：追将领编队实际渲染中心（含攻城外推） */
    public tick(): void {
        if (!this.active) return;

        // 战场停留倒计时：未到期则保持战术残局画面，到期统一 exit()
        // 🔴 [2026-11-20 主人令] 战术播报未念完 → 不退出战术模式（残局画面继续留着）
        if (this.lingerUntil > 0) {
            if (performance.now() >= this.lingerUntil) {
                if (this.isTacticalBriefingPending()) return;
                this.lingerUntil = 0;
                this.exit();
            }
            return;
        }

        // [2026-08-10 13 独立时钟] 补接管：进场时用户正暂停着 → 当时没接管（尊重他按的暂停）。
        // 他一按「继续」，若不在这里补接管，这场战斗就退回「大地图一起跑」的老行为，
        // 战术层等于随「开战那一刻恰好暂停没暂停」随机失效。
        // 🔴 同样先置标志再 setPaused：onPauseChange 同步回调里 isStrategyPausedByScene 必须为 true，
        //   否则音频把这次暂停当用户真暂停 → battle_loop 被停（2026-08-12 与 enter 同步修）。
        if (!this.strategyPausedByScene && this.pauseHook && !this.pauseHook.isGamePaused()) {
            this.strategyPausedByScene = true;
            this.pauseHook.setPaused(true);
        }

        const game = (window as any).game;
        // 战斗结算可能先移除/切换当前跟拍军团；收尾必须继续认进场时保存的参战军团，
        // 否则 followedId 变空后会跳过残局待命与退场，战术场景永久停在最后一帧。
        const followedId = this.followUnitId ?? game?.cameraFollowUI?.getFollowedArmyId?.();
        if (followedId) {
            const fields: any[] = game?.combatSystem?.getActiveBattleFields?.() ?? [];
            const stillFieldFight = fields.some(
                (bf: any) => !bf?.isOver && bf?.hasParticipant?.(followedId),
            );
            const battles: any[] = game?.combatSystem?.getActiveBattles?.() ?? [];
            const still1v1 = battles.some(
                (b: any) => !b?.isOver
                    && (b?.attacker?.id === followedId || b?.defender?.id === followedId),
            );
            if (!stillFieldFight && !still1v1) {
                this.beginLingerAfterDefeat();
                return;
            }
        }
    }

    /** 战斗结束 → 解除冻结并恢复大战略；战略地图镜头始终未被本场景改动。 */
    public exit(): void {
        if (!this.active) return;
        // 🔴 [2026-11-20 主人令] 战术播报未念完 → 不退出战术模式（改挂残局轮询，念完再退）
        if (this.isTacticalBriefingPending()) {
            if (this.lingerUntil <= 0) this.lingerUntil = performance.now();
            return;
        }
        this.active = false;
        this.lingerUntil = 0;
        this.followUnitId = null;
        this.tacticalPausedByUser = false;
        // [2026-08-11 13 v2] 自愈/外部终结路径：演出层一并停（正常结束走 onRegionalBattleEnd 停）
        (window as any).game?.scene13War?.stop?.('场景自愈退出');
        (window as any).game?.navalWar?.stop?.();   // [2026-11-16] 海战场面一并收掉
        // 🔴 [2026-08-12 修永久冻结] 退场必须把引擎的冻结还回去。
        //   scene13Frozen 原本**只有 forceScene13Result 一条清除路径**（演出判负才走），
        //   而这里是「演出没判负就退场」的路 —— 跟拍目标一换，自愈判据
        //   hasParticipant(新 followedId) 为假 → 判定"没仗打了" → exit，
        //   可那场仗根本没结束，只是被冻着 → update() 永远第一行 return → **永远不结束**，
        //   双方永久 isExternalCombat：军团不再行军、城永远打不下（主人 2026-08-12 实锤）。
        //   这里不补判负结果——演出没给出结论，就把这仗**交还引擎按八环自己打完**，
        //   语义最正、改动最小。BattleField/Battle 里另有 120s 看门狗兜底第四条退场路。
        this.unfreezeScene13Battle();
        // [2026-08-10 13 独立时钟] 只还回**自己**暂停的那次；用户手动暂停进场的不动，
        // 否则退场会替用户把暂停解掉（他按的暂停凭空消失）。
        if (this.strategyPausedByScene) {
            this.strategyPausedByScene = false;
            this.pauseHook?.setPaused(false);
        }
        // [2026-08-17 主人需求] 13 战斗模式结束后，恢复展开军团面板与军情面板
        // 面板还原：`scene13War.stop()` 里已按「延后到淡出过半」处理（两处各调一次是重复的，且会让面板与画布消失同帧弹出）；
        // 只有演出层不在时才在这里兜底直接还原。
        const game = (window as any).game;
        if (!game?.scene13War) {
            game?.cameraFollowUI?.onExitBattleScene13?.();
            game?.brawlFeedPanel?.onExitBattleScene13?.();
        }
        // 🔴 [2026-09-12 主人定] 残局结束退场 → 重置尸体计时，让战略地图重新渐隐 15 秒
        //    （否则 FOLLOW_SWITCH_DELAY_MS 残局时长会吞掉 CORPSE_DISPLAY_MS 尸体时长，地图上看不到阵亡）。
        getGlobalUnitRenderer()?.resetCorpseTimers();
    }

    /**
     * 记下本场 13 冻结的那个战斗对象（BattleField 或 1v1 Battle），退场时据此解冻。
     * 由 GameAppCombatHooks 在置 scene13Frozen = true 的同一处调用。
     */
    public setFrozenBattle(b: { scene13Frozen: boolean } | null): void {
        if (this.frozenBattle && this.frozenBattle !== b && this.frozenBattle.scene13Frozen) {
            this.frozenBattle.scene13Frozen = false;
        }
        this.frozenBattle = b;
    }

    /** 退场解冻：演出没判负就把这场仗交还引擎（已判负的话 scene13Frozen 早已是 false，这里空过） */
    private unfreezeScene13Battle(): void {
        const b = this.frozenBattle;
        this.frozenBattle = null;
        if (b && b.scene13Frozen) {
            b.scene13Frozen = false;
            console.warn('🔓 [BattleScene] 退场时演出未判负 → 解冻战斗，交还引擎按八环推演');
        }
    }

    public isActive(): boolean {
        return this.active;
    }

    /**
     * [2026-08-10 13 独立时钟] 当前的「暂停」是不是场景为了跑战术层而接管的？
     * true  → 大地图停着，但这场 13 战斗要继续推进（GameAppLoop 放行 / 编队推进不冻结）
     * false → 真暂停（用户按的）或没在场景里，一切照停
     */
    public isStrategyPausedByScene(): boolean {
        return this.active && this.strategyPausedByScene;
    }

    /** 战术顶栏暂停键：暂停/继续本场战术推演（不影响大战略暂停归属，退出时清掉） */
    public setTacticalPaused(paused: boolean): void {
        this.tacticalPausedByUser = paused;
    }

    public isTacticalPaused(): boolean {
        return this.active && this.tacticalPausedByUser;
    }

    /** 跟拍中的军团 id（GameAppLoop 用它筛出「只推进这一场战斗」） */
    public getFollowUnitId(): string | null {
        return this.followUnitId;
    }
}
