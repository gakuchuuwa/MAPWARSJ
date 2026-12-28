import type { FleetRole } from './fleets.mjs';
export interface Berth { id: string; role?: FleetRole; x: number; y: number; rot: number; L: number; B: number; W: number; i: number; g?: string; tie?: boolean; moor?: boolean }
export declare const ARRAYS: Record<string, { n: string; how: string; use: string }>;
export declare function deploy(ids: { id: string; role?: FleetRole }[], key: string, at?: { at?: [number, number]; rot?: number; spread?: number }): Berth[];
export declare function showCount(att: number, def: number, cap?: number, floor?: number): [number, number];
/** 史实战按年份换掉那年没有的船（STAND） */
export declare function inYear<F extends { flag: string; main: string; front: string; back: string }>(fleet: F, year: number): F;
export declare function muster(fleet: { flag: string; main: string; front: string; back: string }, n: number): { id: string; role: FleetRole }[];
