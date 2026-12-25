import type { Mesh } from './mesh.mjs';
export declare function land(mesh: Mesh, h: (x: number, y: number) => number, box: [number, number, number, number], r: () => number, o?: { cell?: number; trees?: number }): void;
export declare function camp(mesh: Mesh, h: (x: number, y: number) => number, x: number, y: number, w: number, d: number, r: () => number, c?: number[], flag?: number[], palis?: boolean): void;
export declare function rise(d: number, top: number, run: number): number;
export declare function rough(x: number, y: number, k?: number): number;
