/**
 * EdgeTtsClient.ts — 直连微软 Edge 在线 TTS，取回云健/云希 Neural 男声。
 *
 * 背景：云健(zh-CN-YunjianNeural)是 Edge 白嫖微软 Azure 的在线语音，新版 Edge 已把它
 * 从网页 Web Speech 接口撤除，网页点不到；本机系统语音又只剩女声（康康音库损坏）。
 * 故自建直连：走 Edge「朗读」用的同一个 WebSocket 端点合成 mp3，浏览器里直接播。
 * 2026-07-20 实测四种 Origin(扩展/localhost/vercel/空)握手全 101，微软不校验 Origin，
 * 本地 + Vercel 一份代码通吃，无需任何后端。鉴权参数与算法见 memory/kangkang-voice-registry-broken。
 *
 * 用法：edgeTtsClient.synthesize(text, { voice, rate }) → Promise<Blob>(audio/mpeg)。
 * 任何失败（网络/超时/协议变动）都 reject，调用方须回落 Web Speech，直播不能哑。
 */

const TRUSTED_CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const WIN_EPOCH = 11644473600; // 1601→1970 秒差
/** Edge 版本号：微软偶尔收紧校验，403 时优先更新此值（对齐 edge-tts 的 CHROMIUM_FULL_VERSION） */
const SEC_MS_GEC_VERSION = '1-150.0.7871.129';

/**
 * 🔴 [2026-09-16] 连不上时的熔断时长。
 * 原为 60s —— 一段战役背景播报就有 100+ 秒，60s 后熔断解除，中途又卡一次满额超时。
 * 放到 5 分钟：连不上就整段播报期间都别再试；网络恢复后仍会自动重试。
 */
// 🔴 [2026-11-24 主人「播报一直是云健，为什么有时候是云希」] 熔断期间每句都回落网页语音，而 Edge 网页语音里没有云健、
//    排第一的男声是云希 → 一次没连上就整整 5 分钟变云希。改：先当场重连一次，两次都没拿到音频才熔断，且只熔断 30 秒。
const DISABLE_MS = 30000;
const OUTPUT_FORMAT = 'audio-24khz-48kbitrate-mono-mp3';

// 🔴 [2026-11-14 主人定「改为一个声音，只用一套默认模式」] 全程只用云健一人；2026-10-22 的「探马故事旁白用晓晓」已废
export type EdgeVoice = 'zh-CN-YunjianNeural' | 'zh-CN-YunxiNeural' | 'zh-CN-XiaoxiaoNeural';

export interface EdgeTtsOptions {
    voice?: EdgeVoice;
    /** Web Speech 风格语速（1=正常），转成 SSML 百分比 */
    rate?: number;
    /** 音高微调（Hz，如 -2 沉稳叙事、-4 冷峻紧迫；默认 0） */
    pitchHz?: number;
    /** 句中分号（；）与句号（。）后的呼吸停顿毫秒数（如战略 450ms、战术 280ms） */
    breakMs?: number;
    /** 合成超时（ms）；超时 reject 让调用方回落 */
    timeoutMs?: number;
}

/** Sec-MS-GEC：Windows 文件时间取整到 5 分钟，拼 token 后 SHA256 大写十六进制 */
async function generateSecMsGec(): Promise<string> {
    let ticks = Date.now() / 1000 + WIN_EPOCH;
    ticks -= ticks % 300;        // 5 分钟粒度
    ticks *= 1e9 / 100;          // 秒 → 100ns
    const str = `${ticks.toFixed(0)}${TRUSTED_CLIENT_TOKEN}`;
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase();
}

function ratePercent(rate?: number): string {
    if (rate === undefined || !isFinite(rate)) return '+0%';
    const pct = Math.round((rate - 1) * 100);
    return `${pct >= 0 ? '+' : ''}${pct}%`;
}

function pitchHzStr(pitchHz?: number): string {
    if (pitchHz === undefined || !isFinite(pitchHz)) return '+0Hz';
    const hz = Math.round(pitchHz);
    return `${hz >= 0 ? '+' : ''}${hz}Hz`;
}

function buildSsml(text: string, voice: EdgeVoice, rate?: number, pitchHz?: number, breakMs?: number): string {
    // 转义 SSML 特殊字符，防播报文本里的 & < > 破坏 XML
    let safe = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    // 句中分号（；）与非句尾句号（。）注入气口停顿，增强半文半白历史叙述的呼吸与顿挫感
    if (breakMs && breakMs > 0) {
        const ms = Math.round(breakMs);
        safe = safe.replace(/([；。])(?=.)/g, `$1<break time='${ms}ms'/>`);
    }
    return (
        `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='zh-CN'>` +
        `<voice name='${voice}'>` +
        `<prosody pitch='${pitchHzStr(pitchHz)}' rate='${ratePercent(rate)}' volume='+0%'>${safe}</prosody>` +
        `</voice></speak>`
    );
}

class EdgeTtsClient {
    /** 简单缓存：同一句(含 voice/rate)只合成一次，重复播报零延迟、省流量 */
    private cache = new Map<string, Blob>();
    private static readonly CACHE_MAX = 120;

    /** 运行时探测结果：一旦确认端点连不上（协议变动等），短期内不再重试，快速回落 */
    private disabledUntilMs = 0;

    isTemporarilyDisabled(): boolean {
        return Date.now() < this.disabledUntilMs;
    }

    async synthesize(text: string, opts: EdgeTtsOptions = {}): Promise<Blob> {
        const voice: EdgeVoice = opts.voice ?? 'zh-CN-YunjianNeural';
        const rate = opts.rate;
        const pitchHz = opts.pitchHz;
        const breakMs = opts.breakMs;
        // 握手连不上时 3.5s 快速回落 Web Speech；一旦握手成功或音频分片持续到达，按分片续期看门狗，
        // 避免 120~150 字长段（整段合成需 4~6s）在传输中途被 3.5s 总时长硬掐断并误触 5 分钟全局熔断。
        const connectTimeoutMs = opts.timeoutMs ?? 3500;
        const stallTimeoutMs = opts.timeoutMs ?? 6000;
        const maxTotalMs = Math.max(30000, connectTimeoutMs * 4);
        const key = `${voice}|${ratePercent(rate)}|${pitchHzStr(pitchHz)}|${breakMs ?? 0}|${text}`;

        const cached = this.cache.get(key);
        if (cached) return cached;
        if (this.isTemporarilyDisabled()) throw new Error('edge-tts temporarily disabled');
        if (typeof WebSocket === 'undefined' || typeof crypto?.subtle === 'undefined') {
            throw new Error('WebSocket/WebCrypto unavailable');
        }

        const once = () => this.connectOnce(key, text, voice, rate, pitchHz, breakMs, connectTimeoutMs, stallTimeoutMs, maxTotalMs);
        try {
            return await once();
        } catch (first) {
            // 偶发一次握手失败/断流很常见：当场再连一次云健，不急着换别的声音
            console.warn('[EdgeTTS] 云健第一次没连上，当场重试:', (first as Error)?.message ?? first);
            try {
                return await once();
            } catch (second) {
                if ((second as { noAudio?: boolean }).noAudio) {
                    this.disabledUntilMs = Date.now() + DISABLE_MS;
                }
                throw second;
            }
        }
    }

    /** 连一次微软端点合成一句；一帧音频都没收到就失败时，错误带 noAudio=true（由调用方决定是否熔断） */
    private async connectOnce(
        key: string,
        text: string,
        voice: EdgeVoice,
        rate: number | undefined,
        pitchHz: number | undefined,
        breakMs: number | undefined,
        connectTimeoutMs: number,
        stallTimeoutMs: number,
        maxTotalMs: number,
    ): Promise<Blob> {
        const gec = await generateSecMsGec();
        const url =
            `wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1` +
            `?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}&Sec-MS-GEC=${gec}&Sec-MS-GEC-Version=${SEC_MS_GEC_VERSION}`;

        return await new Promise<Blob>((resolve, reject) => {
            const ws = new WebSocket(url);
            ws.binaryType = 'arraybuffer';
            const chunks: ArrayBuffer[] = [];
            let done = false;
            let watchdog = 0;

            const finish = (err: Error | null, blob?: Blob) => {
                if (done) return;
                done = true;
                window.clearTimeout(watchdog);
                window.clearTimeout(totalTimer);
                try { ws.close(); } catch { /* ignore */ }
                if (err) {
                    (err as Error & { noAudio?: boolean }).noAudio = chunks.length === 0;
                    reject(err);
                } else if (blob) {
                    this.putCache(key, blob);
                    resolve(blob);
                } else {
                    reject(new Error('no audio'));
                }
            };

            const armWatchdog = (ms: number, reason: string) => {
                window.clearTimeout(watchdog);
                watchdog = window.setTimeout(() => {
                    // 🔴 [2026-09-16 / 2026-11-14 / 2026-11-24] 一帧音频都没收到（连不上/协议失效）才标 noAudio，
                    //    重试一次仍失败才熔断（见 synthesize）；已收到分片却中途卡住，只让当前句回落。
                    finish(new Error(reason));
                }, ms);
            };

            armWatchdog(connectTimeoutMs, 'edge-tts connect timeout');
            const totalTimer = window.setTimeout(() => {
                finish(new Error('edge-tts max total timeout'));
            }, maxTotalMs);

            ws.onopen = () => {
                armWatchdog(stallTimeoutMs, 'edge-tts first-chunk timeout');
                const now = new Date().toISOString();
                ws.send(
                    `X-Timestamp:${now}\r\nContent-Type:application/json; charset=utf-8\r\n` +
                    `Path:speech.config\r\n\r\n` +
                    JSON.stringify({
                        context: {
                            synthesis: {
                                audio: {
                                    metadataoptions: { sentenceBoundaryEnabled: false, wordBoundaryEnabled: false },
                                    outputFormat: OUTPUT_FORMAT,
                                },
                            },
                        },
                    }),
                );
                const reqId = (crypto.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/-/g, '');
                ws.send(
                    `X-RequestId:${reqId}\r\nContent-Type:application/ssml+xml\r\n` +
                    `X-Timestamp:${now}\r\nPath:ssml\r\n\r\n` +
                    buildSsml(text, voice, rate, pitchHz, breakMs),
                );
            };

            ws.onmessage = (ev: MessageEvent) => {
                if (typeof ev.data === 'string') {
                    if (ev.data.includes('Path:turn.end')) {
                        if (chunks.length === 0) { finish(new Error('empty audio')); return; }
                        finish(null, new Blob(chunks, { type: 'audio/mpeg' }));
                    }
                    return;
                }
                // 二进制帧：前 2 字节大端 = 头长度，之后为头，余下是 mp3 音频
                const buf = ev.data as ArrayBuffer;
                const view = new DataView(buf);
                if (buf.byteLength < 2) return;
                const headerLen = view.getUint16(0, false);
                const audioStart = 2 + headerLen;
                if (buf.byteLength > audioStart) {
                    chunks.push(buf.slice(audioStart));
                    armWatchdog(stallTimeoutMs, 'edge-tts stream stall');
                }
            };

            ws.onerror = () => {
                // 未收到音频即报错（多半网络不通或协议/版本变动）→ 短期禁用，避免每句都卡满超时
                finish(new Error('edge-tts ws error'));
            };
            ws.onclose = (ev: CloseEvent) => {
                if (!done) {
                    finish(new Error(`edge-tts closed ${ev.code}`));
                }
            };
        });
    }

    private putCache(key: string, blob: Blob): void {
        if (this.cache.size >= EdgeTtsClient.CACHE_MAX) {
            const oldest = this.cache.keys().next().value;
            if (oldest !== undefined) this.cache.delete(oldest);
        }
        this.cache.set(key, blob);
    }
}

export const edgeTtsClient = new EdgeTtsClient();
