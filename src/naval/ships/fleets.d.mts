export type FleetRole = 'flag' | 'main' | 'front' | 'back';
export interface Fleet { culture: string; age: 'a' | 'f' | 'c' | 'i'; flag: string; main: string; front: string; back: string; why: string }
export declare const FLEETS: Record<string, Fleet>;
