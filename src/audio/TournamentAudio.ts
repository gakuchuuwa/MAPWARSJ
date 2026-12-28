import type { SoundKey } from './AudioManager';

// 晋级赛与乱斗解说共用混音。以各音效原有的音量、分类滑杆为基准，依次为解说间歇、解说开口。
// 实测六计约 -13 LUFS，弓弦约 -33 LUFS，不能按同一比例压低。密集齐射另留叠加余量。
const LEVELS: Partial<Record<SoundKey, readonly [number, number]>> = {
    land_contact: [0.42, 0.21],
    battle_loop: [0.40, 0.20],
    naval_battle_loop: [0.42, 0.21],
    march_loop: [1, 0.5],
    cavalry_march_loop: [1, 0.5],
    player_march_loop: [1, 0.5],
    naval_march_loop: [1, 0.5],
    tradewind_sail_loop: [0.85, 0.45],
    arrow_fire: [1.35, 0.95],
    arrow_storm: [0.82, 0.44],
    battle_horn: [0.95, 0.60],
    naval_horn: [0.95, 0.60],
    naval_arrow_fire: [0.90, 0.50],
    naval_cannon_fire: [0.78, 0.42],
    naval_cannon_splash: [0.85, 0.48],
    naval_ram: [0.75, 0.40],
    gun_fire: [0.95, 0.62],
    explosion: [1.30, 0.95],
    siege_launch: [0.68, 0.36],
    siege_impact: [0.78, 0.42],
    wall_collapse: [0.52, 0.28],
    building_collapse: [1.35, 0.95],
    monk_cast: [0.50, 0.26],
    elephant_attack: [0.75, 0.40],
    elephant_die: [0.75, 0.40],
    battle_victory: [0.72, 0.34],
    tournament_wave_drum: [0.86, 0.46],
    tournament_sortie_horn: [0.80, 0.46],
    tournament_viewer_rally: [0.68, 0.36],
    tournament_champion_fanfare: [0.95, 0.48],
    general_skill: [0.58, 0.30],
    weather_sandstorm_loop: [0.24, 0.10],
};

/** 导播镜头在看什么，由 TournamentCamera 给出：开局远景、平常、放计或最后一个兵、破门 */
export type TournamentShot = 'wide' | 'mid' | 'close' | 'breach';

// 依次为音乐、战场声。只在解说间歇起作用，开口时仍按解说优先的音量，不受镜头影响。
export const SHOT_LEVELS: Record<TournamentShot, readonly [number, number]> = {
    wide: [1.10, 0.80],
    mid: [1, 1],
    close: [0.80, 1.15],
    breach: [1.10, 1.15],
};

export function tournamentBattleGain(key: SoundKey, speaking: boolean): number {
    const level = LEVELS[key];
    if (level) return level[speaking ? 1 : 0];
    if (key.startsWith('skill_')) return speaking ? 0.26 : 0.48;
    if (key.startsWith('weather_')) return speaking ? 0.23 : 0.48;
    return speaking ? 0.55 : 0.90;
}

/** 只接本届的短音效和云端语音。跨模式复用的背景音乐、环境循环保留原生立体声。 */
export class TournamentAudio {
    /** 解说停下时的时刻，供后起的音效接入同一条恢复曲线。 */
    releaseAt?: number;
    shot: TournamentShot = 'mid';
    private context?: AudioContext;
    private voice?: BiquadFilterNode;
    private voiceLevel?: GainNode;
    private effects?: DynamicsCompressorNode;
    private directions: ConvolverNode[] = [];
    private playing = 0;
    private leaving = false;

    /** 跟随游戏的解锁手势。Web Audio 不可用时仍由原来的音频元素播放。 */
    unlock(master: number): void {
        if (typeof AudioContext === 'undefined') return;
        if (this.context) {
            if (this.context.state === 'suspended') void this.context.resume().catch(() => {});
            return;
        }
        try {
            const ctx = this.context = new AudioContext({ latencyHint: 'interactive' });
            // 解说居中，轻收低频、稍抬辅音。主音量放在压缩之后，拉滑杆不改变压缩量。
            this.voice = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 75, Q: 0.7 });
            const presence = new BiquadFilterNode(ctx, { type: 'peaking', frequency: 2600, Q: 0.85, gain: 1.5 });
            const level = new DynamicsCompressorNode(ctx, { threshold: -16, knee: 10, ratio: 2.5, attack: 0.003, release: 0.18 });
            this.voiceLevel = new GainNode(ctx, { gain: master });
            this.voice.connect(presence).connect(level).connect(this.voiceLevel).connect(ctx.destination);

            // 多发命中共用一条压缩器，城墙连塌不会压低解说。末级 0.48 正好抵消浏览器压缩器的自动增益（约 2 倍），不是额外衰减；哪种音效轻了改 LEVELS，别动这里。
            this.effects = new DynamicsCompressorNode(ctx, { threshold: -15, knee: 8, ratio: 4, attack: 0.003, release: 0.22 });
            this.effects.connect(new GainNode(ctx, { gain: 0.48 })).connect(ctx.destination);
            void this.loadDirections(ctx, this.effects).catch(error => {
                if (!this.leaving) console.warn('[晋级赛] KU100 未就绪，保留原声', error);
            });
        } catch (error) {
            void this.context?.close();
            this.context = undefined;
            console.warn('[晋级赛] 保留原声', error);
        }
    }

    private async loadDirections(ctx: AudioContext, effects: AudioNode): Promise<void> {
        // Benjamin Bernschütz / TH Köln，实测水平面左右各 60°。授权和采样顺序见同目录 NOTICE.txt。
        const response = await fetch('/sfx/ku100/front-60.wav');
        if (this.leaving) return;
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await ctx.decodeAudioData(await response.arrayBuffer());
        if (this.leaving) return;
        if (data.numberOfChannels !== 2 || Math.abs(data.duration - 0.13) > 0.0001) throw new Error('KU100 格式错误');
        // decodeAudioData 已按设备重采样。按时间切片并校正脉冲积分，保留两耳相对响度和时差。
        const rate = ctx.sampleRate;
        this.directions = Array.from({ length: 13 }, (_, index) => {
            const ir = ctx.createBuffer(2, Math.round(rate * 0.005), rate);
            for (let ear = 0; ear < 2; ear++) {
                const samples = ir.getChannelData(ear);
                data.copyFromChannel(samples, ear, Math.round(index * rate / 100));
                for (let i = 0; i < samples.length; i++) samples[i] *= 48000 / rate;
            }
            // 一方向一个共享卷积器。输入先合为单声道，再分送实测左右耳。
            const node = ctx.createConvolver();
            node.channelCountMode = 'explicit';
            node.channelCount = 1;
            node.normalize = false;
            node.buffer = ir;
            node.connect(effects);
            return node;
        });
    }

    setMasterVolume(master: number): void {
        if (this.voiceLevel) this.voiceLevel.gain.setTargetAtTime(master, this.voiceLevel.context.currentTime, 0.01);
    }

    /** pan 是声源相对于当前画面中心的位置，-1 在左边缘，+1 在右边缘。没有落点的声音保留立体声。 */
    connect(audio: HTMLAudioElement, pan?: number | 'voice'): (() => void) | undefined {
        const ctx = this.context;
        if (this.leaving || ctx?.state !== 'running') return;
        const input = pan === 'voice' ? this.voice
            : typeof pan === 'number' && this.directions.length
                ? this.directions[Math.round((Math.max(-1, Math.min(1, pan)) + 1) * 6)]
                : this.effects;
        if (!input) return;
        let source: MediaElementAudioSourceNode;
        try {
            source = ctx.createMediaElementSource(audio);
        } catch {
            // 设备拒绝接管媒体元素时，其原有播放链仍然可用。
            return;
        }
        source.connect(input);
        if (pan === 'voice') audio.volume = 1;
        this.playing++;
        let connected = true;
        const release = () => {
            if (!connected) return;
            connected = false;
            source.disconnect();
            audio.removeEventListener('pause', release);
            if (--this.playing === 0 && this.leaving) void ctx.close();
        };
        audio.addEventListener('pause', release);
        return release;
    }

    /** 切走时让当前一句自然说完，最后一个音源退出后释放设备。 */
    dispose(): void {
        this.leaving = true;
        if (!this.playing) void this.context?.close();
    }
}
