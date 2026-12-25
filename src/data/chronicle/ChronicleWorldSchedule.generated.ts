/* 世界推演日程：暂空。禁止无史证估填；须按十二要素逐项史核后再写入。 */
export interface ChronicleWorldScheduleEvent {
  id: string;
  year: number;
  season: 0 | 1 | 2 | 3;
  title: string;
  lat: number;
  lng: number;
  category: '野战' | '攻城' | '守城' | '海战' | '受降';
  winner: 'attacker' | 'defender' | 'draw' | null;
  attackerGeneralId?: string;
  defenderGeneralId?: string;
  attackerFactionName?: string;
  defenderFactionName?: string;
  /** 有史载则填；缺省运行时按 1 季 */
  warDurationSeasons?: number;
}

export const CHRONICLE_WORLD_SCHEDULE: readonly ChronicleWorldScheduleEvent[] = [];
