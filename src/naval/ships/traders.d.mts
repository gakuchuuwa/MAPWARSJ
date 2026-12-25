import type { LiveShipModel } from './live.mjs';
export declare const TRADERS: Record<string, { n: string; y: [number, number]; why: string; L: number; B: number; H: number }>;
export declare function tradeShip(id: string, legion: string): LiveShipModel;
