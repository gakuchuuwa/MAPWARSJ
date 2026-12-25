/**
 * 战术陆战 / 战术海战 / 晋级赛专属仪式与战斗音效生成器。
 * 产出 48kHz 立体声 Ogg Vorbis（.aud），经 ffmpeg 混响与 EBU R128 响度标定。
 *
 * 用法：node tools/synth-battle-sfx.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SFX_DIR = path.join(ROOT, 'public/sfx');
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'mapwar-sfx-'));
const SR = 48000;

// 确定性伪随机，保证每次重新生成完全一致
let seed = 20261225 >>> 0;
function rnd() {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let x = Math.imul(seed ^ (seed >>> 15), seed | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}
const noise = () => rnd() * 2 - 1;

function makeStereo(sec) {
    const n = Math.ceil(sec * SR);
    return { n, L: new Float32Array(n), R: new Float32Array(n) };
}

function addStereo(dst, offsetSec, srcL, srcR, gain = 1, pan = 0) {
    const start = Math.round(offsetSec * SR);
    const gL = gain * Math.cos(((pan + 1) * Math.PI) / 4) * Math.SQRT2;
    const gR = gain * Math.sin(((pan + 1) * Math.PI) / 4) * Math.SQRT2;
    const len = Math.min(srcL.length, dst.n - start);
    for (let i = 0; i < len; i++) {
        if (start + i < 0) continue;
        dst.L[start + i] += srcL[i] * gL;
        dst.R[start + i] += (srcR ? srcR[i] : srcL[i]) * gR;
    }
}

/** 物理战鼓膜振模型：冲击瞬态 + 下潜基频 + 鼓腔泛音 + 蒙皮噪 */
function warDrum(f0, fEnd, dur, hitBright = 0.45, decay = 4.2) {
    const n = Math.round(dur * SR);
    const out = new Float32Array(n);
    let ph1 = 0, ph2 = 0, ph3 = 0, lp = 0;
    for (let i = 0; i < n; i++) {
        const t = i / SR;
        const f = fEnd + (f0 - fEnd) * Math.exp(-t * 24);
        ph1 += (2 * Math.PI * f) / SR;
        ph2 += (2 * Math.PI * f * 1.59) / SR;   // 圆形鼓膜 (1,1) 模态
        ph3 += (2 * Math.PI * f * 2.14) / SR;   // (2,1) 模态
        const env = Math.exp(-t * decay) * (1 - Math.exp(-t * 380));
        const body = Math.sin(ph1) * 0.72 + Math.sin(ph2) * 0.24 * Math.exp(-t * (decay * 1.4))
            + Math.sin(ph3) * 0.12 * Math.exp(-t * (decay * 2.0));
        const raw = noise();
        lp += (raw - lp) * hitBright;
        const slap = lp * Math.exp(-t * 58) * 0.55;
        out[i] = Math.tanh((body * env + slap) * 1.35);
    }
    return out;
}

/** 金属铜锣 / 镲片泛音点缀 */
function bronzeShimmer(baseFreq, dur, decay = 2.6, amp = 0.35) {
    const n = Math.round(dur * SR);
    const out = new Float32Array(n);
    const ratios = [1.0, 1.41, 1.73, 2.27, 2.89, 3.63, 4.41];
    const phases = ratios.map(() => rnd() * Math.PI * 2);
    let hpPrev = 0, hpOut = 0;
    for (let i = 0; i < n; i++) {
        const t = i / SR;
        const env = Math.exp(-t * decay) * (1 - Math.exp(-t * 90));
        let s = 0;
        for (let k = 0; k < ratios.length; k++) {
            phases[k] += (2 * Math.PI * baseFreq * ratios[k]) / SR;
            s += Math.sin(phases[k]) / (k + 1.2);
        }
        const raw = noise();
        hpOut = 0.92 * (hpOut + raw - hpPrev);
        hpPrev = raw;
        out[i] = (s * 0.65 + hpOut * 0.28 * Math.exp(-t * (decay * 1.6))) * env * amp;
    }
    return out;
}

/** 铜管军号 / 船号：带起吹滑音、自然颤音、动态共振峰滤波 */
function brassNote(freq, dur, opts = {}) {
    const {
        attack = 0.14,
        release = 0.35,
        bright = 0.55,
        vibHz = 5.2,
        vibDepth = 0.0055,
        slideFrom = 0.94,
        breath = 0.04,
    } = opts;
    const n = Math.round(dur * SR);
    const out = new Float32Array(n);
    const harmonics = [1, 2, 3, 4, 5, 6, 7, 8];
    const weights = [1.0, 0.85, 0.68, 0.48, 0.32, 0.22, 0.14, 0.08];
    const ph = harmonics.map(() => rnd() * 0.2);
    let lp1 = 0, lp2 = 0, nLp = 0;
    for (let i = 0; i < n; i++) {
        const t = i / SR;
        const att = Math.min(1, t / attack);
        const rel = t > dur - release ? Math.max(0, (dur - t) / release) : 1;
        const env = (att * att) * (rel * rel);
        const slide = 1 - (1 - slideFrom) * Math.exp(-t * 14);
        const vib = 1 + Math.sin(2 * Math.PI * vibHz * t) * vibDepth * Math.min(1, t / 0.35);
        const f = freq * slide * vib;
        let s = 0;
        const dynBright = bright * (0.45 + 0.55 * env);
        for (let k = 0; k < harmonics.length; k++) {
            ph[k] += (2 * Math.PI * f * harmonics[k]) / SR;
            const roll = Math.pow(dynBright, k * 0.65);
            s += Math.sin(ph[k]) * weights[k] * roll;
        }
        nLp += (noise() - nLp) * 0.18;
        const raw = (s * 0.32 + nLp * breath) * env;
        lp1 += (raw - lp1) * (0.14 + 0.22 * dynBright);
        lp2 += (lp1 - lp2) * (0.20 + 0.25 * dynBright);
        out[i] = Math.tanh(lp2 * 1.45);
    }
    return out;
}

/** 软木/梆子清脆叩击 */
function woodTick(freq, dur) {
    const n = Math.round(dur * SR);
    const out = new Float32Array(n);
    let p1 = 0, p2 = 0, lp = 0;
    for (let i = 0; i < n; i++) {
        const t = i / SR;
        p1 += (2 * Math.PI * freq) / SR;
        p2 += (2 * Math.PI * freq * 2.74) / SR;
        const env = Math.exp(-t * 28) * (1 - Math.exp(-t * 600));
        lp += (noise() - lp) * 0.35;
        out[i] = (Math.sin(p1) * 0.72 + Math.sin(p2) * 0.25 * Math.exp(-t * 50) + lp * Math.exp(-t * 95) * 0.35) * env;
    }
    return out;
}

/** 硬木撞击断裂 + 浪花溅射（海战撞角接舷） */
function shipRam(variant) {
    const st = makeStereo(1.35);
    // 1. 船体沉重低频闷撞
    const thud = warDrum(variant === 1 ? 82 : 74, 38, 0.85, 0.32, 5.2);
    addStereo(st, 0.0, thud, thud, 1.0, 0);
    // 2. 木板接连脆裂（3~4 声错开 25~90ms）
    const cracks = variant === 1 ? [0.02, 0.075, 0.14, 0.22] : [0.015, 0.06, 0.12, 0.19, 0.28];
    for (let c = 0; c < cracks.length; c++) {
        const len = Math.round(0.18 * SR);
        const buf = new Float32Array(len);
        let lp1 = 0, hpPrev = 0, hpOut = 0;
        const tone = 380 + c * 170 + (variant === 1 ? 0 : 90);
        let ph = 0;
        for (let i = 0; i < len; i++) {
            const t = i / SR;
            ph += (2 * Math.PI * tone) / SR;
            const raw = noise();
            hpOut = 0.86 * (hpOut + raw - hpPrev);
            hpPrev = raw;
            lp1 += (hpOut - lp1) * 0.42;
            const env = Math.exp(-t * (28 + c * 4)) * (1 - Math.exp(-t * 700));
            buf[i] = (lp1 * 0.85 + Math.sin(ph) * 0.22) * env;
        }
        addStereo(st, cracks[c], buf, buf, 0.52 / (1 + c * 0.15), (c % 2 ? 0.32 : -0.32));
    }
    // 3. 船头激起大浪水花
    const splashLen = Math.round(0.95 * SR);
    const spL = new Float32Array(splashLen), spR = new Float32Array(splashLen);
    let l1 = 0, r1 = 0, l2 = 0, r2 = 0;
    for (let i = 0; i < splashLen; i++) {
        const t = i / SR;
        const env = Math.sin(Math.min(1, t / 0.12) * Math.PI / 2) * Math.exp(-t * 3.1);
        l1 += (noise() - l1) * 0.22;
        r1 += (noise() - r1) * 0.22;
        l2 += (l1 - l2) * 0.08;
        r2 += (r1 - r2) * 0.08;
        spL[i] = (l1 - l2 * 0.5) * env * 0.55;
        spR[i] = (r1 - r2 * 0.5) * env * 0.55;
    }
    addStereo(st, 0.06, spL, spR, 0.72, 0);
    return st;
}

function writeWav(filePath, stereo) {
    const { n, L, R } = stereo;
    let peak = 1e-6;
    for (let i = 0; i < n; i++) {
        const a = Math.abs(L[i]), b = Math.abs(R[i]);
        if (a > peak) peak = a;
        if (b > peak) peak = b;
    }
    const scale = Math.min(1, 0.92 / peak);
    const dataBytes = n * 4;
    const buf = Buffer.alloc(44 + dataBytes);
    buf.write('RIFF', 0);
    buf.writeUInt32LE(36 + dataBytes, 4);
    buf.write('WAVE', 8);
    buf.write('fmt ', 12);
    buf.writeUInt32LE(16, 16);
    buf.writeUInt16LE(1, 20);
    buf.writeUInt16LE(2, 22);
    buf.writeUInt32LE(SR, 24);
    buf.writeUInt32LE(SR * 4, 28);
    buf.writeUInt16LE(4, 32);
    buf.writeUInt16LE(16, 34);
    buf.write('data', 36);
    buf.writeUInt32LE(dataBytes, 40);
    let off = 44;
    for (let i = 0; i < n; i++) {
        const l = Math.max(-1, Math.min(1, L[i] * scale));
        const r = Math.max(-1, Math.min(1, R[i] * scale));
        buf.writeInt16LE(Math.round(l * 32767), off);
        buf.writeInt16LE(Math.round(r * 32767), off + 2);
        off += 4;
    }
    fs.writeFileSync(filePath, buf);
}

function encodeAud(name, stereo, filterChain, targetLufs = -16.0, isShortPulse = false) {
    const wavPath = path.join(TMP_DIR, `${name}.wav`);
    const outPath = path.join(SFX_DIR, `${name}.aud`);
    writeWav(wavPath, stereo);
    const af = [
        filterChain,
        isShortPulse ? 'volume=-6dB,alimiter=limit=0.85' : `loudnorm=I=${targetLufs}:TP=-1.5:LRA=9`,
    ].filter(Boolean).join(',');
    const res = spawnSync('ffmpeg', [
        '-y', '-hide_banner', '-loglevel', 'error',
        '-i', wavPath,
        '-af', af,
        '-ar', String(SR), '-ac', '2',
        '-c:a', 'libvorbis', '-q:a', '5',
        '-f', 'ogg', outPath,
    ], { encoding: 'utf-8' });
    if (res.status !== 0) {
        throw new Error(`ffmpeg failed for ${name}: ${res.stderr}`);
    }
    const probe = spawnSync('ffmpeg', [
        '-hide_banner', '-nostats', '-i', outPath,
        '-af', isShortPulse ? 'volumedetect' : 'ebur128=framelog=quiet', '-f', 'null', '-',
    ], { encoding: 'utf-8' });
    const stderr = String(probe.stderr ?? '');
    const stat = isShortPulse
        ? `max=${stderr.match(/max_volume:\s*(-?\d+\.?\d*)\s*dB/)?.[1] ?? '?'} dB`
        : `${stderr.match(/Integrated loudness[\s\S]*?I:\s*(-?\d+\.?\d*)\s*LUFS/)?.[1] ?? '?'} LUFS`;
    console.log(`✓ ${name}.aud  ${stat}  (${(fs.statSync(outPath).size / 1024).toFixed(1)} KB)`);
}

// ── 0. 开战号角提响：原声真峰 -13 dBFS，整体提 10 dB，不动原件 ──
{
    const res = spawnSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', path.join(SFX_DIR, 'battle_horn.aud'),
        '-af', 'volume=10dB', '-c:a', 'libvorbis', '-q:a', '6', '-f', 'ogg', path.join(SFX_DIR, 'battle_horn_loud.aud')], { encoding: 'utf-8' });
    if (res.status !== 0) throw new Error(`battle_horn_loud failed: ${res.stderr}`);
    console.log('✓ battle_horn_loud.aud');
}

// ── 1. 换将登台战鼓（2 套变体，沉厚大堂鼓双连击 + 轻铜锣泛音） ──
{
    const s1 = makeStereo(1.55);
    addStereo(s1, 0.02, warDrum(88, 56, 0.65, 0.42, 4.8), null, 0.72, -0.18);
    addStereo(s1, 0.24, warDrum(78, 50, 1.15, 0.46, 3.2), null, 1.0, 0.12);
    addStereo(s1, 0.24, bronzeShimmer(196, 1.2, 3.0, 0.16), null, 0.55, 0.0);
    encodeAud('tournament_wave_drum_1', s1, 'aecho=0.8:0.75:45|90:0.25|0.14,lowpass=f=4800', -16.5);

    const s2 = makeStereo(1.65);
    addStereo(s2, 0.02, warDrum(96, 62, 0.45, 0.45, 5.8), null, 0.62, -0.22);
    addStereo(s2, 0.18, warDrum(92, 60, 0.45, 0.45, 5.8), null, 0.74, 0.20);
    addStereo(s2, 0.36, warDrum(74, 48, 1.18, 0.48, 3.1), null, 1.0, 0.0);
    addStereo(s2, 0.36, bronzeShimmer(185, 1.2, 2.9, 0.15), null, 0.55, 0.0);
    encodeAud('tournament_wave_drum_2', s2, 'aecho=0.8:0.75:48|96:0.25|0.14,lowpass=f=4800', -16.5);
}

// ── 2. 第五将开城出击短号鼓（急鼓 + 真实战号紧凑剪裁叠加，与游戏原生音色浑然一体） ──
{
    const s = makeStereo(2.35);
    addStereo(s, 0.02, warDrum(92, 58, 0.38, 0.45, 6.2), null, 0.72, -0.2);
    addStereo(s, 0.16, warDrum(92, 58, 0.38, 0.45, 6.2), null, 0.80, 0.2);
    addStereo(s, 0.30, warDrum(74, 48, 1.25, 0.48, 3.2), null, 1.0, 0);
    addStereo(s, 0.30, bronzeShimmer(210, 1.2, 3.2, 0.14), null, 0.48, 0);
    const drumWav = path.join(TMP_DIR, 'sortie_drum.wav');
    writeWav(drumWav, s);
    const outPath = path.join(SFX_DIR, 'tournament_sortie_horn.aud');
    // 叠加原版 battle_horn 真实铜号段（略提音高 +2 半音更显急促出击感，时长收紧至 2.2s）
    const res = spawnSync('ffmpeg', [
        '-y', '-hide_banner', '-loglevel', 'error',
        '-i', drumWav,
        '-i', path.join(SFX_DIR, 'battle_horn.aud'),
        '-filter_complex',
        '[0:a]aecho=0.8:0.75:45|90:0.22|0.12[d];' +
        '[1:a]atrim=0.15:2.45,asetpts=PTS-STARTPTS,asetrate=48000*1.122,aresample=48000,afade=t=in:d=0.12,afade=t=out:st=1.65:d=0.45,volume=1.55[h];' +
        '[h]adelay=240|240[hd];' +
        '[d][hd]amix=inputs=2:duration=longest:normalize=0,atrim=0:2.45,loudnorm=I=-15.5:TP=-1.5:LRA=9[out]',
        '-map', '[out]', '-ar', '48000', '-ac', '2', '-c:a', 'libvorbis', '-q:a', '5', '-f', 'ogg', outPath,
    ], { encoding: 'utf-8' });
    if (res.status !== 0) throw new Error(`sortie_horn failed: ${res.stderr}`);
    console.log(`✓ tournament_sortie_horn.aud  (${(fs.statSync(outPath).size / 1024).toFixed(1)} KB)`);
}

// ── 3. 观众弹幕援军助阵梆鼓（短促利落不扰解说） ──
{
    const s = makeStereo(0.75);
    addStereo(s, 0.02, woodTick(620, 0.22), null, 0.72, -0.22);
    addStereo(s, 0.13, woodTick(780, 0.26), null, 0.85, 0.22);
    addStereo(s, 0.13, warDrum(118, 82, 0.52, 0.4, 7.2), null, 0.65, 0);
    addStereo(s, 0.14, bronzeShimmer(520, 0.52, 6.2, 0.12), null, 0.38, 0);
    encodeAud('tournament_viewer_rally', s, 'aecho=0.8:0.75:32:0.18,highpass=f=85', -17.5);
}

// ── 4. 总决赛夺冠凯旋礼乐（定音鼓滚奏 + 真实战号＋真实凯旋欢呼＋温暖低铜管和声，史诗无电子味） ──
{
    const s = makeStereo(5.9);
    // 0.0~1.05s 定音鼓渐强滚奏起势
    for (let i = 0; i < 10; i++) {
        const t = 0.04 + i * 0.095;
        const g = 0.24 + i * 0.075;
        addStereo(s, t, warDrum(96, 68, 0.38, 0.36, 6.2), null, g, (i % 2 ? 0.18 : -0.18));
    }
    // 宏大重鼓节拍 + 铜钹辉煌铺底
    addStereo(s, 1.02, warDrum(78, 52, 1.4, 0.45, 3.0), null, 1.05, 0);
    addStereo(s, 1.02, bronzeShimmer(260, 2.0, 2.2, 0.20), null, 0.65, -0.15);
    addStereo(s, 2.55, warDrum(72, 48, 1.8, 0.48, 2.4), null, 1.10, 0);
    addStereo(s, 2.55, bronzeShimmer(310, 2.8, 1.6, 0.26), null, 0.85, 0.12);
    // 极温暖柔和的圆号低频和声铺底（仅托底，低通 1400Hz 绝不发尖）
    const warmPad = (at, dur, notes, amp) => {
        notes.forEach(([f, pan, g]) => {
            addStereo(s, at, brassNote(f, dur, { attack: 0.28, release: 0.85, bright: 0.34, vibDepth: 0.004, slideFrom: 0.98 }), null, amp * g, pan);
        });
    };
    warmPad(1.02, 1.75, [[110.0, -0.35, 0.65], [164.81, 0.35, 0.60], [220.0, 0, 0.72]], 0.48);
    warmPad(2.55, 3.15, [[73.42, 0, 0.55], [146.83, -0.4, 0.70], [220.0, 0.4, 0.68], [293.66, 0, 0.78]], 0.56);

    const bedWav = path.join(TMP_DIR, 'champ_bed.wav');
    writeWav(bedWav, s);
    const outPath = path.join(SFX_DIR, 'tournament_champion_fanfare.aud');
    const res = spawnSync('ffmpeg', [
        '-y', '-hide_banner', '-loglevel', 'error',
        '-i', bedWav,
        '-i', path.join(SFX_DIR, 'battle_horn.aud'),
        '-i', path.join(SFX_DIR, 'battle_victory.aud'),
        '-filter_complex',
        '[0:a]lowpass=f=2200,aecho=0.8:0.85:70|145:0.30|0.18[bed];' +
        '[1:a]atrim=0.1:2.6,asetpts=PTS-STARTPTS,afade=t=in:d=0.15,afade=t=out:st=1.9:d=0.6,volume=1.35,adelay=980|980[h1];' +
        '[2:a]afade=t=in:d=0.18,afade=t=out:st=4.4:d=0.7,volume=0.88,adelay=1020|1020[vic];' +
        '[bed][h1][vic]amix=inputs=3:duration=longest:normalize=0,atrim=0:6.0,afade=t=out:st=5.3:d=0.7,loudnorm=I=-15.5:TP=-1.5:LRA=9[out]',
        '-map', '[out]', '-ar', '48000', '-ac', '2', '-c:a', 'libvorbis', '-q:a', '5', '-f', 'ogg', outPath,
    ], { encoding: 'utf-8' });
    if (res.status !== 0) throw new Error(`champion_fanfare failed: ${res.stderr}`);
    console.log(`✓ tournament_champion_fanfare.aud  (${(fs.statSync(outPath).size / 1024).toFixed(1)} KB)`);
}

// ── 5. 海战低沉船号（浑厚低音号角 + 海风空旷感） ──
{
    const s = makeStereo(2.9);
    // 深沉船号：A2 (110Hz) 稳健展开，叠 E3 (164.81Hz) 五度泛音
    addStereo(s, 0.08, brassNote(110.0, 2.55, { attack: 0.32, release: 0.75, bright: 0.42, vibHz: 4.1, vibDepth: 0.0045, slideFrom: 0.90, breath: 0.07 }), null, 0.95, -0.08);
    addStereo(s, 0.14, brassNote(164.81, 2.45, { attack: 0.38, release: 0.78, bright: 0.38, vibHz: 4.3, vibDepth: 0.004, slideFrom: 0.92, breath: 0.05 }), null, 0.52, 0.14);
    addStereo(s, 0.05, warDrum(66, 46, 0.9, 0.28, 3.6), null, 0.48, 0);
    // 轻海浪风声底衬
    const wind = new Float32Array(s.n);
    let lp = 0;
    for (let i = 0; i < s.n; i++) {
        const t = i / SR;
        lp += (noise() - lp) * 0.04;
        const env = Math.sin(Math.min(1, t / 0.4) * Math.PI / 2) * Math.max(0, Math.min(1, (2.9 - t) / 0.6));
        wind[i] = lp * env * 0.18;
    }
    addStereo(s, 0, wind, wind, 0.6, 0);
    encodeAud('naval_horn', s, 'aecho=0.8:0.88:95|195:0.35|0.22,lowpass=f=3600', -16.0);
}

// ── 6. 海战战船撞击接舷（2 套变体） ──
encodeAud('naval_ram_1', shipRam(1), 'aecho=0.8:0.75:42|88:0.22|0.12,volume=+4dB', -15.5);
encodeAud('naval_ram_2', shipRam(2), 'aecho=0.8:0.75:46|94:0.22|0.12,volume=+3dB', -15.5);

// ── 7. 签表倒计时轻鼓点（极克制短脉冲，峰值 -6 dB） ──
{
    const s = makeStereo(0.32);
    addStereo(s, 0.01, woodTick(540, 0.24), null, 0.85, 0);
    addStereo(s, 0.01, warDrum(150, 110, 0.24, 0.25, 11), null, 0.45, 0);
    encodeAud('ui_countdown_tick', s, 'aecho=0.8:0.7:28:0.15,highpass=f=90', -22.0, true);
}

fs.rmSync(TMP_DIR, { recursive: true, force: true });
console.log('全部新音效生成完毕。');
