import type { Mesh } from './mesh.mjs';
import type { FleetRole } from './fleets.mjs';
import type { ShipSpec } from './types.mjs';
export declare const STRIDE: number;
export interface PackedMesh { data: ArrayBuffer; count: number; zMax: number }
export interface LiveShipModel extends PackedMesh { id: string; L: number; B: number; H: number; oar: number }
export declare const SPECIAL_SHIPS: Record<string, ShipSpec>;
export declare function specOf(id: string): ShipSpec;
export declare function packMesh(m: Mesh): PackedMesh;
export declare function liveShip(legion: string, role?: FleetRole, id?: string, opt?: Record<string, unknown>): LiveShipModel;
export declare function shields(): PackedMesh;
export declare function flotsam(): PackedMesh[];
export declare function rigging(): Record<'rope' | 'wall' | 'cloth', PackedMesh>;
export declare function barriers(): Record<'bridge' | 'chain' | 'boom' | 'stakes', PackedMesh>;
