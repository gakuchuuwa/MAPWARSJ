/**
 * 把海战用的船模画成战略地图上的小图：一条船 32 个朝向，有桨的再画 6 拍划桨，拼成一张大图。
 * 光、做旧、投影跟海战画面是同一套着色程序，所以地图上看见的船，进了海战还是那条船。
 * 只在后台线程里用（出样图时也可以在页面里直接用）。
 */
import { STRIDE, liveShip, type LiveShipModel } from '../ships/live.mjs';
import { tradeShip } from '../ships/traders.mjs';
import { hashByte } from './noiseTile';
import * as S from './fleetShaders';

export const HEADINGS = 32;
const BEATS = 6, SHADOW = 1024, SS = 2, INST = 20, YK = .74, ZK = .70, SUN = [-.643582, -.371572, .669131], TAU = Math.PI * 2;

export interface ShipBakeJob {
    /** 船型 */
    ship: string;
    /** 军团名：定船身漆色、帆色、水手穿着 */
    legion: string;
    /** 旗色 0～1；null＝商船，不挂旗 */
    color: readonly [number, number, number] | null;
    /** 每米画几个像素 */
    ppm: number;
}
export interface ShipBake {
    image: ImageBitmap;
    beats: number;
    /** 船长（米） */
    length: number;
    /** 每格六个数：图上 x y 宽 高，船中心水面点在格里的 x y；先按朝向、再按桨拍 */
    cells: Int16Array;
}

interface Prog { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }

export class ShipBaker {
    private readonly canvas = new OffscreenCanvas(16, 16);
    private readonly gl: WebGL2RenderingContext;
    private readonly ship: Prog;
    private readonly shade: Prog;
    private readonly cast: Prog;
    private readonly noise: WebGLTexture;
    private readonly still: WebGLTexture;
    private readonly shadow: { fb: WebGLFramebuffer; tex: WebGLTexture };

    constructor() {
        const gl = this.canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, depth: true });
        if (!gl) throw new Error('这台电脑开不了 WebGL2');
        this.gl = gl;
        this.ship = this.program(S.SHIP_VS, S.SHIP_FS);
        this.shade = this.program(S.SHADE_VS, S.SHADE_FS);
        this.cast = this.program(S.CAST_VS, S.CAST_FS);
        const N = 256, tile = new Uint8Array(N * N);
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) tile[j * N + i] = hashByte(i, j);
        this.noise = this.texture(gl.R8, N, N, gl.RED, gl.UNSIGNED_BYTE, tile, gl.LINEAR, gl.REPEAT);
        this.still = this.texture(gl.RGBA8, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4), gl.NEAREST, gl.CLAMP_TO_EDGE);
        const tex = this.texture(gl.DEPTH_COMPONENT24, SHADOW, SHADOW, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, gl.LINEAR, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
        const fb = gl.createFramebuffer()!;
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
        this.shadow = { fb, tex };
    }

    public bake(job: ShipBakeJob): ShipBake {
        const gl = this.gl;
        if (gl.isContextLost()) throw new Error('画船的显卡画布断了');
        const m = job.color ? liveShip(job.legion, 'main', job.ship, { sail: 1, stuck: 0 }) : tradeShip(job.ship, job.legion);
        const beats = m.oar > 0 ? BEATS : 1, k = job.ppm, boxes = this.boxes(m, k);
        // ── 排版：同一朝向的几拍挨着放，一行放满换下一行
        const cells = new Int16Array(HEADINGS * beats * 6);
        const wide = Math.max(1024, Math.ceil(Math.max(...boxes.map((b) => b.w)) * beats));
        let x = 0, y = 0, row = 0;
        for (let h = 0; h < HEADINGS; h++) {
            const b = boxes[h];
            if (x + b.w * beats > wide) { x = 0; y += row; row = 0; }
            for (let i = 0; i < beats; i++) cells.set([x + i * b.w, y, b.w, b.h, b.ax, b.ay], (h * beats + i) * 6);
            x += b.w * beats; row = Math.max(row, b.h);
        }
        const sheet = new OffscreenCanvas(wide, y + row), g = sheet.getContext('2d')!;
        g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
        // ── 模型上显卡
        const inst = new Float32Array(INST), vao = gl.createVertexArray()!, vb = gl.createBuffer()!, ib = gl.createBuffer()!;
        gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, m.data, gl.STATIC_DRAW);
        const at = (i: number, n: number, type: number, norm: boolean, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, STRIDE, off); };
        at(0, 3, gl.FLOAT, false, 0); at(1, 4, gl.BYTE, true, 12); at(2, 4, gl.UNSIGNED_BYTE, true, 16); at(3, 2, gl.FLOAT, false, 20); at(4, 4, gl.FLOAT, false, 28);
        gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
        for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(5 + i); gl.vertexAttribPointer(5 + i, 4, gl.FLOAT, false, INST * 4, i * 16); gl.vertexAttribDivisor(5 + i, 1); }
        const W = Math.max(...boxes.map((b) => b.w)) * SS, H = Math.max(...boxes.map((b) => b.h)) * SS;
        if (this.canvas.width < W) this.canvas.width = W;
        if (this.canvas.height < H) this.canvas.height = H;
        // ── 影子图罩住整条船
        const reach = Math.hypot(m.L / 2 + 4, m.zMax + 1) * 1.05, l = Math.hypot(SUN[0], SUN[1]), ax = [SUN[1] / l, -SUN[0] / l, 0];
        const ay = [ax[1] * SUN[2], -ax[0] * SUN[2], ax[0] * SUN[1] - ax[1] * SUN[0]], span = 1 / (2 * reach);
        const light = (p: Prog) => { gl.uniform4f(p.u.uLA ?? null, ax[0], ax[1], ax[2], span); gl.uniform4f(p.u.uLB ?? null, ay[0], ay[1], ay[2], .5); gl.uniform4f(p.u.uLC ?? null, 2400, 0, 0, .5); };
        const [r, gr, b0] = job.color ?? [1, 1, 1];
        gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
        for (let h = 0; h < HEADINGS; h++) {
            const rot = h / HEADINGS * TAU, b = boxes[h], w = b.w * SS, hh = b.h * SS, s = k * SS;
            for (let i = 0; i < beats; i++) {
                const t = i / beats * TAU / 5.2, wind = rot + .5;
                inst.set([0, 0, 0, rot, 0, 0, -i / beats * TAU, 1, 0, 0, 0, 0, r, gr, b0, .37, 0, 0, 0, 1]);
                gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst);
                const cam: [number, number, number, number] = [(b.w / 2 - b.ax) / k, (b.h / 2 - b.ay) / (k * YK), 2 * s / w, 2 * s / hh];
                const use = (p: Prog) => { gl.useProgram(p.p); gl.uniform4f(p.u.uCam ?? null, ...cam); gl.uniform1f(p.u.uT ?? null, t); gl.uniform1f(p.u.uWindA ?? null, wind); this.bind(0, this.noise, p.u.uNoise); };
                gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadow.fb); gl.viewport(0, 0, SHADOW, SHADOW); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT);
                use(this.shade); light(this.shade); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.count, 1);
                gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, this.canvas.height - hh, w, hh);
                gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
                gl.depthFunc(gl.LESS); use(this.cast); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.count, 1);
                gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthFunc(gl.LEQUAL);
                const p = this.ship; use(p); light(p);
                this.bind(1, this.still, p.u.uWave); this.bind(2, this.shadow.tex, p.u.uShadow);
                gl.uniform4f(p.u.uWaveBox ?? null, 0, 0, 1, 1); gl.uniform1f(p.u.uChop ?? null, 0); gl.uniform1f(p.u.uOld ?? null, .55);
                gl.uniform2f(p.u.uRes ?? null, 1e5, 1e5); gl.uniform4f(p.u.uGrade ?? null, 0, 0, 0, 122); gl.uniform3f(p.u.uHaze ?? null, 138, 146, 148); gl.uniform1f(p.u.uNight ?? null, 0);
                gl.drawArraysInstanced(gl.TRIANGLES, 0, m.count, 1);
                const o = (h * beats + i) * 6;
                g.drawImage(this.canvas, 0, 0, w, hh, cells[o], cells[o + 1], b.w, b.h);
            }
        }
        gl.bindVertexArray(null); gl.deleteVertexArray(vao); gl.deleteBuffer(vb); gl.deleteBuffer(ib);
        const e = gl.getError();
        if (e) throw new Error(`画船出错 ${e}`);
        return { image: sheet.transferToImageBitmap(), beats, length: m.L, cells };
    }

    /** 每个朝向要多大一格：把顶点投下去量，旗子、桨留出活动的地方，影子也算进去 */
    private boxes(m: LiveShipModel, k: number): { w: number; h: number; ax: number; ay: number }[] {
        const f = new Float32Array(m.data), kind = new Int8Array(m.data), F = STRIDE / 4, sx = -SUN[0] / SUN[2] * .5, sy = -SUN[1] / SUN[2] * .5, out = [];
        for (let h = 0; h < HEADINGS; h++) {
            const c = Math.cos(h / HEADINGS * TAU), n = Math.sin(h / HEADINGS * TAU);
            let x0 = 0, x1 = 0, y0 = 0, y1 = 0;
            for (let i = 0; i < m.count; i++) {
                const o = i * F, q = kind[i * STRIDE + 15], z = Math.max(0, f[o + 2]);
                let px = f[o], py = f[o + 1], pad = 0;
                if (q === 2) { px = f[o + 7]; py = f[o + 8]; pad = f[o + 9] * 1.1; } else if (q === 1) pad = Math.abs(f[o + 7]) * .36;
                const wx = px * c - py * n, wy = px * n + py * c, sY = wy * YK - z * ZK;
                x0 = Math.min(x0, wx - pad); x1 = Math.max(x1, wx + pad, wx + sx * z + pad);
                y0 = Math.min(y0, sY - pad); y1 = Math.max(y1, sY + pad, (wy + sy * z) * YK + pad);
            }
            const ax = Math.ceil(-x0 * k) + 2, ay = Math.ceil(-y0 * k) + 2;
            out.push({ w: ax + Math.ceil(x1 * k) + 2, h: ay + Math.ceil(y1 * k) + 2, ax, ay });
        }
        return out;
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
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('画船的着色程序没编过：' + (gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s)).join(' ') + gl.getProgramInfoLog(p));
        const u: Prog['u'] = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
        for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i)!; u[a.name] = gl.getUniformLocation(p, a.name); }
        return { p, u };
    }
    private texture(inner: number, w: number, h: number, fmt: number, type: number, data: ArrayBufferView | null, filter: number, wrap: number): WebGLTexture {
        const gl = this.gl, t = gl.createTexture()!;
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, fmt, type, data);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
        return t;
    }
}
