import { GameConfig } from '../config/GameConfig';
import { GameTime } from './GameTime';

export enum Season {
    春 = 0,
    夏 = 1,
    秋 = 2,
    冬 = 3
}

/**
 * 游戏日历：春→夏→秋→冬→(nextYear)春 …
 * 1x 倍速：15 游戏秒/季，60 游戏秒/年；与历史事件调度无关。
 */
export class TimeSystem {
    private year: number;
    private season: Season;
    private accumulatedTime: number = 0;
    /** 累计游戏秒（2026-08-03 加）：暂停不累计、倍速自然加速；供战败冷却等绝对时间戳使用 */
    private elapsedGameSeconds: number = 0;
    private isPaused: boolean = true;

    constructor(startYear: number = GameConfig.TIME.TIMELINE_START_YEAR) {
        this.year = startYear;
        this.season = Season.春;
    }

    public setYear(year: number): void {
        this.year = year;
        this.notifyYearChange();
    }

    public setSeason(season: Season): void {
        if (season !== this.season) {
            this.jumpFadeFrom = this.season;
            this.jumpFadeStartMs = performance.now();
        }
        this.season = season;
        this.notifySeasonChange();
    }

    /** @param gameDelta 游戏时间秒数（=真实秒，倍速已删） */
    /**
     * 单帧最多补算几个季度（2026-06-12 性能）：正常游玩每帧只推进一点点，永远 ≤1 季；
     * 仅在卡顿/切后台再切回那一帧会欠下大量时间——封顶后把补算摊到接下来几帧，
     * 避免所有季度回调（复国/募兵/标签刷新）挤在一帧爆发造成顿挫。
     */
    private static readonly MAX_SEASON_CATCHUP_PER_UPDATE = 4;

    /** 🔴 [2026-11-13 编年史] 冻结历法：游戏照常走，季节与年份只由编年史跳年改变 */
    private calendarFrozen: () => boolean = () => false;
    public setCalendarFreezeProvider(fn: () => boolean): void {
        this.calendarFrozen = fn;
    }

    public update(gameDelta: number): void {
        if (this.isPaused || gameDelta <= 0) return;

        this.elapsedGameSeconds += gameDelta;
        if (this.calendarFrozen()) return;
        this.accumulatedTime += gameDelta;

        const seasonDuration = GameTime.SEASON_DURATION;
        let processed = 0;
        while (
            this.accumulatedTime >= seasonDuration &&
            processed < TimeSystem.MAX_SEASON_CATCHUP_PER_UPDATE
        ) {
            this.accumulatedTime -= seasonDuration;
            this.advanceSeason();
            processed++;
        }
        // 长时间后台等导致欠太多时，钳住溢出（下一帧继续补），避免无限堆积拖慢
        if (this.accumulatedTime > seasonDuration * 2) {
            this.accumulatedTime = seasonDuration;
        }
    }

    private advanceSeason(): void {
        if (this.season < Season.冬) {
            this.season++;
            this.notifySeasonChange();
            return;
        }

        this.nextYear();
    }

    public nextYear(): void {
        this.season = Season.春;
        this.year++;
        if (this.year === 0) {
            this.year = 1;
        }
        this.notifyYearChange();
        this.notifySeasonChange();
    }

    private onYearChangeCallbacks: ((year: number) => void)[] = [];
    private onSeasonChangeCallbacks: ((season: Season, year: number) => void)[] = [];

    public onYearChange(callback: (year: number) => void): void {
        this.onYearChangeCallbacks.push(callback);
    }

    public onSeasonChange(callback: (season: Season, year: number) => void): void {
        this.onSeasonChangeCallbacks.push(callback);
    }

    private notifyYearChange(): void {
        this.onYearChangeCallbacks.forEach(cb => cb(this.year));
    }

    private notifySeasonChange(): void {
        this.onSeasonChangeCallbacks.forEach(cb => cb(this.season, this.year));
    }

    public getFormattedDate(): string {
        const era = this.year < 0 ? '公元前' : '公元';
        const absYear = Math.abs(this.year);
        const periodName = ['春', '夏', '秋', '冬'][this.season];
        return `${era}${absYear}年 ${periodName}`;
    }

    public getYear(): number {
        return this.year;
    }

    /**
     * 当前季节已过去的比例 0~1（用于植被四季**渐变**过渡，见 VegetationLayer）。
     * 单纯读 accumulatedTime / SEASON_DURATION，不改变任何推进逻辑。
     */
    public getSeasonProgress(): number {
        const dur = GameTime.SEASON_DURATION;
        if (!(dur > 0)) return 0;
        return Math.min(1, Math.max(0, this.accumulatedTime / dur));
    }

    public getSeason(): Season {
        return this.season;
    }

    public isGamePaused(): boolean {
        return this.isPaused;
    }

    /**
     * 🔴 [2026-10-02 主人令「在玩家面板中添加一个十倍加速按钮」] **对局倍速**（战略层）。
     *   口径：把每帧的 `gameDelta` 乘上这个倍数（`GameAppLoop` 两处），于是**战略层的一切**——季节/年份推进、
     *   军团行军、AI、募兵、战败冷却——**一起**快 10 倍；**战术层 13 不受影响**（它走真实秒，主人定「13 战斗固定 1 分钟」）。
     *   ⚠️ 播报（TTS）是真实时间的，不跟着加速：10× 下行军播报仍按原速念，
     *      而「到点没念完就在城下停驻」那条规矩照旧 —— 所以军团会比 1× 时更频繁地在挂点等旁白念完。
     */
    private speedMultiplier = 1;

    /** 当前对局倍速（1 = 常规） */
    public getSpeed(): number {
        return this.speedMultiplier;
    }

    /** 设对局倍速（夹在 1~10；1 = 常规） */
    public setSpeed(mult: number): void {
        const v = Number.isFinite(mult) ? Math.max(1, Math.min(10, mult)) : 1;
        this.speedMultiplier = v;
    }

    /** 累计游戏秒（暂停冻结、倍速加速）；供战败冷却等绝对时间戳使用 */
    public getElapsedGameSeconds(): number {
        return this.elapsedGameSeconds;
    }

    private onPauseChangeCallbacks: ((paused: boolean) => void)[] = [];

    public setPaused(paused: boolean): void {
        if (this.isPaused !== paused) {
            this.isPaused = paused;
            this.notifyPauseChange();
        }
    }

    public onPauseChange(callback: (paused: boolean) => void): void {
        this.onPauseChangeCallbacks.push(callback);
    }

    private notifyPauseChange(): void {
        this.onPauseChangeCallbacks.forEach(cb => cb(this.isPaused));
    }

    /** 距离下一季还剩多少游戏秒 */
    public getTimeToNextSeason(): number {
        return Math.max(0, GameTime.SEASON_DURATION - this.accumulatedTime);
    }

    /**
     * 跳季渐变（2026-11-26 主人「现在是瞬间变，改为渐变就行」）：setSeason 直接跳季（编年史战后换季等）时，
     * 地形／城郊／植被三层在 JUMP_FADE_SEC 真实秒内从旧季淡到新季。只给画面用：游戏逻辑照读 getSeason()，立即是新季。
     * 三层原本按「当季→下一季＋季末倒计时」渐变，这里在跳季期间把三者换成「旧季→新季＋跳季倒计时」，三层公式不用改。
     */
    private static readonly JUMP_FADE_SEC = 5;
    private jumpFadeFrom: Season | null = null;
    private jumpFadeStartMs = 0;

    private jumpFadeRemainSec(): number | null {
        if (this.jumpFadeFrom === null) return null;
        const remain = TimeSystem.JUMP_FADE_SEC - (performance.now() - this.jumpFadeStartMs) / 1000;
        if (remain <= 0) {
            this.jumpFadeFrom = null;
            return null;
        }
        return remain;
    }

    /** 画面上的当季（跳季渐变中＝旧季） */
    public getDisplaySeason(): Season {
        return this.jumpFadeRemainSec() !== null ? this.jumpFadeFrom! : this.season;
    }

    /** 画面上渐变的目标季（跳季渐变中＝新季，否则＝下一季） */
    public getDisplayNextSeason(): Season {
        return this.jumpFadeRemainSec() !== null ? this.season : ((this.season + 1) % 4) as Season;
    }

    /** 画面渐变倒计时（跳季渐变中＝跳季剩余秒，否则＝离下一季剩余秒） */
    public getDisplayTimeToNextSeason(): number {
        return this.jumpFadeRemainSec() ?? this.getTimeToNextSeason();
    }
}
