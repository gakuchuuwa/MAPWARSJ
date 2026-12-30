/**
 * 解说的语速（2026-12-29 主人「突然特快，忽然又特慢，听着就别扭了…战术中应该语速是快的，然后退到战略…可以慢慢降」）。
 * 晋级赛与乱斗共用，两条规矩：
 *   1. 阵上整体快、路上整体慢，各在一个窄档里随口气起伏，不再一句 1.24 一句 0.88；
 *   2. 挨着的两句，语速最多升 0.06、降 0.04，换了场面也是一句一句慢慢过去。
 * 语音照场面档合成（提前合成的才用得上），过渡的那一点差由播放速度补足，音调不变。
 */
import type { Tone } from './TournamentCommentary';

/** TONE 里口气的最慢、最快 */
const RAW = [0.88, 1.24] as const;
const FIGHT = [1.06, 1.20] as const, ROAD = [0.92, 1.02] as const;
export const PACE_UP = 0.06, PACE_DOWN = 0.04;

const cent = (n: number): number => Math.round(n * 100) / 100;

/** 这种口气在阵上（hot）或路上该念多快；合成就用它 */
export function sceneTone(tone: Tone, hot: boolean): Tone {
    const [lo, hi] = hot ? FIGHT : ROAD, k = Math.min(1, Math.max(0, (tone.rate - RAW[0]) / (RAW[1] - RAW[0])));
    return { rate: cent(lo + (hi - lo) * k), pitchHz: tone.pitchHz };
}

export class SpeechPace {
    private last: number | null = null;

    /** 接着上一句，这句实际念多快 */
    peek(rate: number): number {
        return this.last === null ? rate : cent(Math.min(this.last + PACE_UP, Math.max(this.last - PACE_DOWN, rate)));
    }

    /** 要开口了：记下实际语速 */
    take(tone: Tone): Tone {
        return { ...tone, pace: this.last = this.peek(tone.rate) };
    }
}
