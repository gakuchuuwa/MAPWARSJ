/**
 * 新海战的画面：WebGL2 实时画船、海、岸、烟火和箭。只管画，不管谁打谁。
 * 坐标一律用米：x 东、y 南、z 高；镜头给「画面中心、每米多少像素」。
 */
import { STRIDE, type PackedMesh } from '../ships/live.mjs';
import { hashByte } from './noiseTile';
import * as S from './fleetShaders';

/** 一条船（或一块漂浮物）这一帧的样子 */
export interface HullView {
    model: number;
    x: number; y: number; z: number; rot: number; roll: number; pitch: number;
    /** 桨拍（弧度）：往前划时递减 */
    phase: number;
    /** 甲板上还剩几成人、两舷断了几成桨、烧焦几成、插了几成箭 */
    crew: number; brokeL: number; brokeR: number; char: number; hits: number;
    color: readonly [number, number, number];
    seed: number; scale: number;
    /** 撞破的口子：船身前后位置（米）、哪一舷、多大 */
    holeX: number; holeSide: number; holeR: number;
}
/** 泡沫：船（oar≥0，长 宽 桨长 浓淡，v 航速 0～1）或一团翻花（oar＝-1，长＝半径） */
export interface FoamStamp { x: number; y: number; rot: number; v: number; len: number; wid: number; oar: number; k: number }
export interface Puff { x: number; y: number; z: number; r: number; rgb: readonly [number, number, number]; a: number; seed: number; flame?: boolean; /** 一团亮光：炮口、枪口、爆炸，夜里照样亮 */ glow?: boolean; h?: number; lean?: number; churn?: number }
/** 飞着的一样东西：kind 样子，len、wid 长短粗细（米，比真的放大些，远看才认得出）；圆的只看 wid */
export interface Dart { a: readonly [number, number, number]; b: readonly [number, number, number]; t0: number; dur: number; arc: number; kind: number; len: number; wid: number }
/** 与着色程序里的编号一致：箭、火箭、铁弹、标枪、重弩箭、石头、火罐、火枪弹、木屑 */
export const DART_KIND = { arrow: 0, fire: 1, iron: 2, javelin: 3, bolt: 4, stone: 5, pot: 6, ball: 7, chip: 8 } as const;
export interface SeaLook { deep: readonly [number, number, number]; light: readonly [number, number, number]; chop: number; fine: number; wave: number; haze?: readonly [number, number, number] }
export interface FleetGLInit {
    /** 战场范围（米）：左、上、宽、高 */
    world: readonly [number, number, number, number];
    /** 岸的高度场（米），水里为负 */
    height: (x: number, y: number) => number;
    sea: SeaLook;
}

const INST = 20, PUFF = 12, DART = 12, STAMP = 8, SHADOW = 2048, MAX_PUFF = 1400, MAX_DART = 4200, MAX_STAMP = 260;
interface Model { vao: WebGLVertexArrayObject; inst: WebGLBuffer; count: number; data: Float32Array; n: number; cap: number; shade: boolean }
interface Prog { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }
interface Target { fb: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number }

export class FleetGL {
    public readonly gl: WebGL2RenderingContext;
    public cam = { x: 0, y: 0, scale: 6 };
    public windAng = 0;
    /** 旗子飘的方向：正南正北的风，旗面会侧着只剩一条线，往旁边偏一点让人看得见 */
    private get flagAng(): number { const c = Math.cos(this.windAng), n = Math.sin(this.windAng); return Math.atan2(n * .36, c + (c < 0 ? -.6 : .6)); }
    public night = 0;
    /** 大风刮到几成：浪高起来，水色发青灰，远处发白 */
    public gale = 0;
    private tone(a: readonly number[], b: readonly number[]): [number, number, number] { const k = this.gale * .7; return [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k) as [number, number, number]; }
    /** 显卡这一帧画了多少毫秒（测得到才有） */
    public gpuMs = 0;
    public triangles = 0;
    private readonly models: Model[] = [];
    private readonly pr: Record<'ship' | 'shade' | 'wave' | 'sea' | 'fade' | 'stamp' | 'puff' | 'dart', Prog>;
    private readonly noise: WebGLTexture;
    private readonly shore: WebGLTexture;
    /** 火苗图，没载好之前是透明的一格 */
    private readonly flames: WebGLTexture;
    private readonly shadow: { fb: WebGLFramebuffer; tex: WebGLTexture };
    private wave: Target | null = null;
    private foam: [Target, Target];
    private readonly empty: WebGLVertexArrayObject;
    private readonly puffs: { vao: WebGLVertexArrayObject; buf: WebGLBuffer; data: Float32Array };
    private readonly darts: { vao: WebGLVertexArrayObject; buf: WebGLBuffer; data: Float32Array; next: number; dirty: boolean };
    private readonly stamps: { vao: WebGLVertexArrayObject; buf: WebGLBuffer; data: Float32Array };
    private readonly light = { a: new Float32Array(4), b: new Float32Array(4), c: new Float32Array(4) };
    private readonly timer: { ext: any; busy: WebGLQuery | null; on: boolean };

    constructor(public readonly canvas: HTMLCanvasElement, private readonly init: FleetGLInit) {
        const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, powerPreference: 'high-performance' });
        if (!gl) throw new Error('这台电脑开不了 WebGL2');
        if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('显卡不支持浮点画布');
        this.gl = gl;
        this.pr = {
            ship: this.program(S.SHIP_VS, S.SHIP_FS), shade: this.program(S.SHADE_VS, S.SHADE_FS),
            wave: this.program(S.WAVE_VS, S.WAVE_FS), sea: this.program(S.SEA_VS, S.SEA_FS),
            fade: this.program(S.FADE_VS, S.FADE_FS), stamp: this.program(S.STAMP_VS, S.STAMP_FS),
            puff: this.program(S.PUFF_VS, S.PUFF_FS), dart: this.program(S.DART_VS, S.DART_FS),
        };
        const N = 256, tile = new Uint8Array(N * N);
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) tile[j * N + i] = hashByte(i, j);
        this.noise = this.texture(gl.R8, N, N, gl.RED, gl.UNSIGNED_BYTE, tile, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
        gl.generateMipmap(gl.TEXTURE_2D);
        // 岸：高度场压成一张小图，近岸水色和拍岸浪都看它
        const [wx, wy, ww, wh] = init.world, sw = Math.round(ww / 1.6), sh = Math.round(wh / 1.6), depth = new Uint8Array(sw * sh);
        for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) depth[j * sw + i] = Math.max(0, Math.min(255, (init.height(wx + (i + .5) / sw * ww, wy + (j + .5) / sh * wh) + 6) / 8 * 255));
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        this.shore = this.texture(gl.R8, sw, sh, gl.RED, gl.UNSIGNED_BYTE, depth, gl.LINEAR, gl.CLAMP_TO_EDGE);
        this.flames = this.texture(gl.RGBA8, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4), gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
        gl.generateMipmap(gl.TEXTURE_2D);
        void this.loadFlames().catch((e) => console.warn('海战火苗图没载上', e));
        const st = this.texture(gl.DEPTH_COMPONENT24, SHADOW, SHADOW, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, gl.LINEAR, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
        const sfb = gl.createFramebuffer()!;
        gl.bindFramebuffer(gl.FRAMEBUFFER, sfb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, st, 0);
        this.shadow = { fb: sfb, tex: st };
        const fw = Math.min(2048, Math.round(ww / .5)), fh = Math.min(2048, Math.round(wh / .5));
        this.foam = [this.target(gl.RG8, gl.RG, gl.UNSIGNED_BYTE, fw, fh), this.target(gl.RG8, gl.RG, gl.UNSIGNED_BYTE, fw, fh)];
        this.empty = gl.createVertexArray()!;
        this.puffs = this.instanced(PUFF, MAX_PUFF);
        this.darts = { ...this.instanced(DART, MAX_DART), next: 0, dirty: true };
        for (let i = 0; i < MAX_DART; i++) this.darts.data[i * DART + 4 + 3] = 1e-3;
        for (let i = 0; i < MAX_DART; i++) this.darts.data[i * DART + 3] = -1e6;
        this.stamps = this.instanced(STAMP, MAX_STAMP);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        this.timer = { ext: gl.getExtension('EXT_disjoint_timer_query_webgl2'), busy: null, on: false };
        const e = gl.getError();
        if (e) throw new Error(`海战画面初始化出错 ${e}`);
    }

    /** 全游戏共用的火苗图（与陆战、战略攻城火同一套，tools/fire/bake-flames.mjs 烤）：三种样子各 48 帧，横条太长，拼成 12×12 格 */
    private async loadFlames(): Promise<void> {
        const strips = await Promise.all([0, 1, 2].map(async (i) => { const im = new Image(); im.src = `/SUCAI_FX/FLAME/LARGE/dir0${i}/fly_0.png`; await im.decode(); return im; }));
        const gl = this.gl, w = strips[0].naturalWidth / 48, h = strips[0].naturalHeight, cv = document.createElement('canvas');
        if (gl.isContextLost()) return;
        cv.width = w * 12; cv.height = h * 12;
        const g = cv.getContext('2d')!;
        strips.forEach((im, k) => { for (let r = 0; r < 4; r++) g.drawImage(im, r * 12 * w, 0, 12 * w, h, 0, (k * 4 + r) * h, 12 * w, h); });
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.flames);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.generateMipmap(gl.TEXTURE_2D);
    }

    /** 加一种模型，返回编号；cap＝同时最多几个，shade＝投不投影子 */
    public addModel(m: PackedMesh, cap = 48, shade = true): number {
        const gl = this.gl, vao = gl.createVertexArray()!, vb = gl.createBuffer()!, inst = gl.createBuffer()!, data = new Float32Array(cap * INST);
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, vb);
        gl.bufferData(gl.ARRAY_BUFFER, m.data, gl.STATIC_DRAW);
        const at = (i: number, n: number, type: number, norm: boolean, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, STRIDE, off); };
        at(0, 3, gl.FLOAT, false, 0); at(1, 4, gl.BYTE, true, 12); at(2, 4, gl.UNSIGNED_BYTE, true, 16); at(3, 2, gl.FLOAT, false, 20); at(4, 4, gl.FLOAT, false, 28);
        gl.bindBuffer(gl.ARRAY_BUFFER, inst);
        gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
        for (let k = 0; k < 5; k++) { gl.enableVertexAttribArray(5 + k); gl.vertexAttribPointer(5 + k, 4, gl.FLOAT, false, INST * 4, k * 16); gl.vertexAttribDivisor(5 + k, 1); }
        gl.bindVertexArray(null);
        this.models.push({ vao, inst, count: m.count, data, n: 0, cap, shade });
        return this.models.length - 1;
    }

    /** 射一支箭（起点、落点、起射时刻都按画面时间 t） */
    public shoot(d: Dart): void {
        const q = this.darts, o = q.next * DART;
        q.next = (q.next + 1) % MAX_DART;
        q.data.set([d.a[0], d.a[1], d.a[2], d.t0, d.b[0], d.b[1], d.b[2], d.dur, d.arc, d.len, d.kind, d.wid], o);
        q.dirty = true;
    }

    /** 画一帧。t 画面时间（秒），dt 离上一帧多久 */
    public draw(hulls: readonly HullView[], foams: readonly FoamStamp[], puffs: readonly Puff[], t: number, dt: number): void {
        const gl = this.gl;
        if (gl.isContextLost()) throw new Error('海战画面断了');
        const W = this.canvas.width, H = this.canvas.height, sx = 2 * this.cam.scale / W, sy = 2 * this.cam.scale / H;
        const cam: [number, number, number, number] = [this.cam.x, this.cam.y, sx, sy];
        const hx = 1 / sx, hy = 1 / sy / .74;
        this.beginTimer();
        // ── 每条船的数据
        for (const m of this.models) m.n = 0;
        this.triangles = 0;
        for (const h of hulls) {
            const m = this.models[h.model];
            if (!m || m.n >= m.cap) continue;
            const pad = h.scale > 1.5 ? 60 : 45;
            if (h.seed >= 0 && (Math.abs(h.x - cam[0]) > hx + pad || h.y - cam[1] < -hy - pad || h.y - cam[1] > hy + pad + h.scale)) continue;
            m.data.set([h.x, h.y, h.z, h.rot, h.roll, h.pitch, h.phase, h.crew, h.brokeL, h.brokeR, h.char, h.hits, h.color[0], h.color[1], h.color[2], Math.abs(h.seed), h.holeX, h.holeSide, h.holeR, h.scale], m.n++ * INST);
        }
        for (const m of this.models) if (m.n) { gl.bindBuffer(gl.ARRAY_BUFFER, m.inst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.data, 0, m.n * INST); this.triangles += m.n * m.count / 3; }
        gl.disable(gl.BLEND);
        this.drawWave(cam, hx, hy, t, W, H);
        this.drawFoam(foams, t, dt);
        this.drawShade(cam, hx, hy, t);
        // ── 正画：船和岸先画，海面贴在后头
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, W, H);
        gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
        gl.clearColor(.1, .16, .2, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const wb = this.waveBox(cam, hx, hy);
        const ship = this.use('ship', cam, t);
        this.common(ship, W, H, wb);
        gl.uniform1f(ship.u.uWindA!, this.flagAng); gl.uniform1f(ship.u.uOld!, .62);
        for (const m of this.models) if (m.n) { gl.bindVertexArray(m.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.count, m.n); }
        const sea = this.use('sea', cam, t), L = this.init.sea;
        this.common(sea, W, H, wb);
        gl.uniform3f(sea.u.uDeep!, ...this.tone(L.deep, [34, 48, 54])); gl.uniform3f(sea.u.uLight!, ...this.tone(L.light, [104, 118, 118]));
        gl.uniform4f(sea.u.uWorld!, ...this.init.world as [number, number, number, number]);
        this.bind(3, this.foam[0].tex, sea.u.uFoam); this.bind(4, this.shore, sea.u.uShore);
        gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 6);
        // ── 箭
        const q = this.darts;
        gl.bindBuffer(gl.ARRAY_BUFFER, q.buf);
        if (q.dirty) { gl.bufferSubData(gl.ARRAY_BUFFER, 0, q.data); q.dirty = false; }
        const dp = this.use('dart', cam, t);
        this.look(dp, W, H);
        gl.bindVertexArray(q.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, MAX_DART);
        // ── 烟、火、水花
        const n = Math.min(MAX_PUFF, puffs.length);
        if (n) {
            const list = puffs.length > MAX_PUFF ? puffs.slice(puffs.length - MAX_PUFF) : puffs.slice();
            list.sort((a, b) => a.y - b.y);
            const d = this.puffs.data;
            for (let i = 0; i < n; i++) { const p = list[i]; d.set([p.x, p.y, p.z, p.r, p.rgb[0], p.rgb[1], p.rgb[2], p.a, p.seed, p.flame ? 1 : p.glow ? 2 : 0, p.h ?? 0, p.flame ? p.lean ?? 0 : p.churn ?? .25], i * PUFF); }
            gl.bindBuffer(gl.ARRAY_BUFFER, this.puffs.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * PUFF);
            const pp = this.use('puff', cam, t);
            this.look(pp, W, H); this.bind(1, this.flames, pp.u.uFlame);
            gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
            gl.bindVertexArray(this.puffs.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
            gl.depthMask(true); gl.disable(gl.BLEND);
        }
        gl.bindVertexArray(null);
        this.endTimer();
    }

    public destroy(): void {
        const lose = this.gl.getExtension('WEBGL_lose_context');
        this.models.length = 0;
        lose?.loseContext();
    }

    // ───────────── 各遍 ─────────────
    private waveBox(cam: readonly number[], hx: number, hy: number): [number, number, number, number] { return [cam[0] - hx - 14, cam[1] - hy - 14, hx * 2 + 28, hy * 2 + 40]; }

    private drawWave(cam: [number, number, number, number], hx: number, hy: number, t: number, W: number, H: number): void {
        const gl = this.gl, w = Math.max(64, W >> 1), h = Math.max(64, H >> 1);
        if (!this.wave || this.wave.w !== w || this.wave.h !== h) {
            if (this.wave) { gl.deleteTexture(this.wave.tex); gl.deleteFramebuffer(this.wave.fb); }
            this.wave = this.target(gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, w, h);
        }
        const p = this.use('wave', cam, t), b = this.waveBox(cam, hx, hy), L = this.init.sea;
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.wave.fb); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST);
        gl.uniform4f(p.u.uWaveBox!, ...b); gl.uniform2f(p.u.uSea!, L.wave, L.fine);
        gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    private drawFoam(foams: readonly FoamStamp[], t: number, dt: number): void {
        const gl = this.gl, [cur, nxt] = this.foam, f = this.pr.fade;
        gl.bindFramebuffer(gl.FRAMEBUFFER, nxt.fb); gl.viewport(0, 0, nxt.w, nxt.h); gl.disable(gl.DEPTH_TEST);
        gl.useProgram(f.p); this.bind(0, cur.tex, f.u.uPrev);
        const k = Math.min(.1, dt);
        gl.uniform4f(f.u.uFade!, 1 / cur.w, 1 / cur.h, Math.exp(-k / 9), Math.min(.6, k * 5));
        gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 6);
        const n = Math.min(MAX_STAMP, foams.length), d = this.stamps.data;
        if (n) {
            for (let i = 0; i < n; i++) { const q = foams[i]; d.set([q.x, q.y, q.rot, q.v, q.len, q.wid, q.oar, q.k], i * STAMP); }
            gl.bindBuffer(gl.ARRAY_BUFFER, this.stamps.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * STAMP);
            const p = this.use('stamp', [0, 0, 1, 1], t);
            gl.uniform4f(p.u.uWorld!, ...this.init.world as [number, number, number, number]);
            gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
            gl.bindVertexArray(this.stamps.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n);
            gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
        }
        this.foam = [nxt, cur];
    }

    /** 影子图：从太阳那头看，刚好罩住画面 */
    private drawShade(cam: [number, number, number, number], hx: number, hy: number, t: number): void {
        const gl = this.gl, SUN = [-.643582, -.371572, .669131], l = Math.hypot(SUN[0], SUN[1]), ax = [SUN[1] / l, -SUN[0] / l, 0];
        const ay = [ax[1] * SUN[2], -ax[0] * SUN[2], ax[0] * SUN[1] - ax[1] * SUN[0]];
        let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
        for (const x of [cam[0] - hx - 6, cam[0] + hx + 20]) for (const y of [cam[1] - hy - 6, cam[1] + hy + 26]) for (const z of [0, 16]) {
            const a = x * ax[0] + y * ax[1], b = x * ay[0] + y * ay[1] + z * ay[2];
            a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b);
        }
        // 边长按档位取整、中心按格子对齐，镜头慢慢走时影子边不抖
        const span = Math.pow(1.08, Math.ceil(Math.log(Math.max(a1 - a0, b1 - b0)) / Math.log(1.08))), k = 1 / span, px = span / SHADOW;
        const ca = Math.round((a0 + a1) / 2 / px) * px, cb = Math.round((b0 + b1) / 2 / px) * px, L = this.light;
        L.a.set([ax[0], ax[1], ax[2], k]); L.b.set([ay[0], ay[1], ay[2], .5 - ca * k]); L.c.set([2400, 0, 0, .5 - cb * k]);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadow.fb); gl.viewport(0, 0, SHADOW, SHADOW);
        gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
        const p = this.use('shade', cam, t);
        gl.uniform1f(p.u.uWindA!, this.flagAng); this.lightTo(p);
        for (const m of this.models) if (m.n && m.shade) { gl.bindVertexArray(m.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.count, m.n); }
    }

    // ───────────── 小工具 ─────────────
    private use(k: keyof FleetGL['pr'], cam: readonly [number, number, number, number], t: number): Prog {
        const p = this.pr[k], gl = this.gl;
        gl.useProgram(p.p); gl.uniform4f(p.u.uCam ?? null, ...cam); gl.uniform1f(p.u.uT ?? null, t); this.bind(0, this.noise, p.u.uNoise);
        return p;
    }
    private look(p: Prog, W: number, H: number): void {
        const gl = this.gl, h = this.tone(this.init.sea.haze ?? [138, 146, 148], [150, 158, 160]);
        gl.uniform2f(p.u.uRes ?? null, W, H); gl.uniform4f(p.u.uGrade ?? null, .22 + .26 * this.gale, .02 + .13 * this.gale, .26 + .12 * this.gale, 120); gl.uniform3f(p.u.uHaze ?? null, h[0], h[1], h[2]); gl.uniform1f(p.u.uNight ?? null, this.night);
    }
    private lightTo(p: Prog): void { const gl = this.gl, L = this.light; gl.uniform4fv(p.u.uLA ?? null, L.a); gl.uniform4fv(p.u.uLB ?? null, L.b); gl.uniform4fv(p.u.uLC ?? null, L.c); }
    private common(p: Prog, W: number, H: number, wb: [number, number, number, number]): void {
        const gl = this.gl;
        this.look(p, W, H); this.lightTo(p); this.bind(1, this.wave!.tex, p.u.uWave); this.bind(2, this.shadow.tex, p.u.uShadow);
        gl.uniform4f(p.u.uWaveBox ?? null, ...wb); gl.uniform1f(p.u.uChop ?? null, this.init.sea.chop * (1 + this.gale * .9));
    }
    private bind(unit: number, tex: WebGLTexture, loc: WebGLUniformLocation | null | undefined): void {
        if (!loc) return;
        const gl = this.gl;
        gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(loc, unit);
    }
    private program(vs: string, fs: string): Prog {
        const gl = this.gl, p = gl.createProgram()!;
        for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
            const s = gl.createShader(type)!;
            gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
        }
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('海战着色程序没编过：' + (gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s)).join(' ') + gl.getProgramInfoLog(p));
        const u: Prog['u'] = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
        for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i)!; u[a.name] = gl.getUniformLocation(p, a.name); }
        return { p, u };
    }
    private texture(inner: number, w: number, h: number, fmt: number, type: number, data: ArrayBufferView | null, filter: number, wrap: number): WebGLTexture {
        const gl = this.gl, t = gl.createTexture()!;
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, fmt, type, data);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
        return t;
    }
    private target(inner: number, fmt: number, type: number, w: number, h: number): Target {
        const gl = this.gl, tex = this.texture(inner, w, h, fmt, type, null, gl.LINEAR, gl.CLAMP_TO_EDGE), fb = gl.createFramebuffer()!;
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
        return { fb, tex, w, h };
    }
    private instanced(floats: number, cap: number): { vao: WebGLVertexArrayObject; buf: WebGLBuffer; data: Float32Array } {
        const gl = this.gl, vao = gl.createVertexArray()!, buf = gl.createBuffer()!, data = new Float32Array(floats * cap);
        gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
        for (let i = 0; i < floats / 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, floats * 4, i * 16); gl.vertexAttribDivisor(i, 1); }
        gl.bindVertexArray(null);
        return { vao, buf, data };
    }
    private beginTimer(): void {
        const T = this.timer, gl = this.gl;
        if (!T.ext) return;
        if (T.busy) {
            if (!gl.getQueryParameter(T.busy, gl.QUERY_RESULT_AVAILABLE)) return;
            if (!gl.getParameter(T.ext.GPU_DISJOINT_EXT)) this.gpuMs = gl.getQueryParameter(T.busy, gl.QUERY_RESULT) / 1e6;
            gl.deleteQuery(T.busy); T.busy = null;
        }
        T.busy = gl.createQuery(); T.on = true; gl.beginQuery(T.ext.TIME_ELAPSED_EXT, T.busy!);
    }
    private endTimer(): void { const T = this.timer; if (T.on) { this.gl.endQuery(T.ext.TIME_ELAPSED_EXT); T.on = false; } }
}
