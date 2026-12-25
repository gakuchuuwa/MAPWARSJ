export type ShipWay = 'ram' | 'board' | 'bow' | 'fire' | 'stone' | 'pole' | 'head' | 'side' | 'ferry';
export interface ShipSpec { n: string; y: [number, number]; w: ShipWay[]; why: string; L: number; B: number; H: number; oars?: { n: number; len: number }[]; masts?: unknown[]; x?: unknown[] }
export declare const WAY: Record<ShipWay, string>;
export declare const SHIPS: Record<string, ShipSpec>;
