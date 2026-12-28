import type { Fleet } from './fleets.mjs';
import type { ShipSpec } from './types.mjs';
/** 甲板上的人一轮：标枪几支、其中石块几成、火罐几个、火枪几成 */
export interface HandArms { jav: number; rock: number; pot: number; gun: number }
/** 船模上架着的重家伙；bolts、stones 每架记 [船身前后几米, 离水多高] */
export interface Engines { bolts: [number, number][]; stones: [number, number][]; flame: number; pole: number; side: number; bow: number }
export declare const ARMS: Record<string, HandArms>;
export declare function armsOf(id: string, fleet?: Pick<Fleet, 'age' | 'culture'>): HandArms;
export declare function fitted(spec: ShipSpec, age?: Fleet['age']): ShipSpec;
export declare function enginesOf(spec: ShipSpec): Engines;
