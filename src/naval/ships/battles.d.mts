/** [攻方阵, 守方阵, 水面, 特有的东西, 胜负在哪一刻定, 出处, 把握, 另注] */
export type BattleRow = [string, string, string, string, string, string, string, { lead?: 'a' | 'd'; x?: string[]; show?: [number, number] }?];
export declare const BATTLES: Record<string, BattleRow>;
export declare const RIVER: Record<string, { n: string; y: number; s: [number, number]; wz: string; win: string; r: BattleRow }>;
