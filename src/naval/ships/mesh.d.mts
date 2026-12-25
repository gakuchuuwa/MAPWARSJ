export type Vec3 = [number, number, number];
export declare const PI: number, TAU: number;
export declare function mul(c: number[], m: number): Vec3;
export declare function rng(seed: number): () => number;
export declare function strSeed(s: string): number;
export declare function noise(x: number, y: number, s?: number): number;
export declare function clamp(v: number, a?: number, b?: number): number;
export declare function step(a: number, b: number, v: number): number;
export declare function fbm(x: number, y: number, s: number): number;
export declare class Mesh {
    v: number[];
    beam(a: number[], b: number[], r: number, col: number[], r2?: number, m?: number): void;
    cyl(a: number[], b: number[], r: number, col: number[], r2?: number, n?: number, m?: number, cap?: boolean): void;
    box(x: number, y: number, z: number, l: number, w: number, h: number, col: number[], rot?: number, m?: number, top?: number[], tm?: number): void;
    ball(x: number, y: number, z: number, r: number, col: number[], n?: number, m?: number, kz?: number): void;
    quad(a: number[], b: number[], c: number[], d: number[], col: number[], m?: number, U?: number, V?: number): void;
    tri(a: number[], b: number[], c: number[], col: number[], m?: number): void;
}
