/**
 * @deprecated 世界推演日程已改由两书导入生成：
 *   npx tsx tools/chronicle/import-two-book-world.mts
 * 本脚本会用全库 ~2500 场覆盖 `ChronicleWorldSchedule.generated.ts`，勿再跑。
 * 从编年史全库 JSON 生成战略层世界推演用精简日程表。
 * 跑法：npx tsx tools/chronicle/gen-world-schedule.mts
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const SRC = path.join(ROOT, '剧本模式/01_事件与故事/战争事件编年史_全二十四卷_前550至1870年_2526场纯史实引擎全库.json');
const OUT = path.join(ROOT, 'src/data/chronicle/ChronicleWorldSchedule.generated.ts');

const SEASON: Record<string, 0 | 1 | 2 | 3> = { 春: 0, 夏: 1, 秋: 2, 冬: 3 };
const VALID_CAT = new Set(['野战', '攻城', '守城', '海战', '受降']);
const GEN_ID = /^[a-z][a-z0-9_]*$/i;

type Raw = Record<string, unknown>;

function genId(v: unknown): string | undefined {
    const s = String(v ?? '').trim();
    return GEN_ID.test(s) ? s : undefined;
}

function winnerOf(v: unknown): 'attacker' | 'defender' | 'draw' | null {
    const s = String(v ?? '').trim().toLowerCase();
    if (s === 'attacker' || s === 'defender' || s === 'draw') return s;
    return null;
}

const raw = JSON.parse(fs.readFileSync(SRC, 'utf8')) as { events: Raw[] };
const events: Record<string, unknown>[] = [];
let skipped = 0;

for (const e of raw.events) {
    const id = String(e['事件ID'] ?? '').trim();
    const year = Number(e['年份year']);
    const season = SEASON[String(e['季节'] ?? '')] ?? 0;
    const lat = Number(e['纬度lat']);
    const lng = Number(e['经度lng']);
    if (!id || !Number.isFinite(year) || !Number.isFinite(lat) || !Number.isFinite(lng)) {
        skipped++;
        continue;
    }
    const catRaw = String(e['战役属性'] ?? e['战斗类型'] ?? '野战');
    const category = VALID_CAT.has(catRaw) ? catRaw : '野战';
    const row: Record<string, unknown> = {
        id,
        year,
        season,
        title: String(e['事件名称'] ?? id),
        lat,
        lng,
        category,
        winner: winnerOf(e['胜方阵营']),
    };
    const atkG = genId(e['攻方武将ID']);
    const defG = genId(e['守方武将ID']);
    const atkName = String(e['攻击方势力'] ?? '').trim();
    const defName = String(e['防守方势力'] ?? '').trim();
    if (atkG) row.attackerGeneralId = atkG;
    if (defG) row.defenderGeneralId = defG;
    if (atkName) row.attackerFactionName = atkName;
    if (defName) row.defenderFactionName = defName;
    events.push(row);
}

const header = `/* 自动生成，勿手改：tools/chronicle/gen-world-schedule.mts ← 编年史全库 JSON */\n`
    + `export interface ChronicleWorldScheduleEvent {\n`
    + `  id: string;\n`
    + `  year: number;\n`
    + `  season: 0 | 1 | 2 | 3;\n`
    + `  title: string;\n`
    + `  lat: number;\n`
    + `  lng: number;\n`
    + `  category: '野战' | '攻城' | '守城' | '海战' | '受降';\n`
    + `  winner: 'attacker' | 'defender' | 'draw' | null;\n`
    + `  attackerGeneralId?: string;\n`
    + `  defenderGeneralId?: string;\n`
    + `  attackerFactionName?: string;\n`
    + `  defenderFactionName?: string;\n`
    + `  /** 有史载则填；缺省运行时按 1 季 */\n`
    + `  warDurationSeasons?: number;\n`
    + `}\n\n`
    + `export const CHRONICLE_WORLD_SCHEDULE: readonly ChronicleWorldScheduleEvent[] = `;

fs.writeFileSync(OUT, `${header}${JSON.stringify(events, null, 2)};\n`, 'utf8');
console.log(`wrote ${events.length} events → ${path.relative(ROOT, OUT)} (skipped ${skipped})`);
