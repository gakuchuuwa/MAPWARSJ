/**
 * 全库人物唯一身份与防重体检（只读 AST 扫描，违规非 0 退出）：
 *  ① 全库 generalId 唯一（FactionGenerals.ts 全部条目 ＋ BattlefieldCharacters.ts 战场人物，禁同表或跨表重复）；
 *  ② 全库姓名唯一（精确同名 ＋ 去空白/中点/连字符/括号归一化同名，含 FactionGenerals ＋ BattlefieldCharacters ＋ EventGenerals，含「势力＋武将」每势力只留 1 个，严格执行「全局不重名、同一人只一个 generalId」）；
 *  ③ 没有名字的武将统一叫「势力＋武将」，同势力只保留 1 个（主人 2026-12-31）；
 *  ④ 专图立绘路径唯一绑定（非空 portrait 不得被多个 generalId 共用）；
 *  ⑤ 人物各分表源码内禁同键重复声明（防 TS 对象字面量后者静默覆盖前者）；
 *  ⑥ 已合并旧重复 ID 回归锁死（每对只许保留唯一存活身份）。
 *
 * 运行：npm run general:identity-audit
 */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { FACTIONS } from '../src/data/factions';
import { isNamelessGeneralName, namelessGeneralName } from '../src/data/namelessGenerals';

type PersonRow = {
    source: '武将' | '战场人物' | '事件补录';
    faction: string;
    id: string;
    name: string;
    portrait: string;
    line: number;
};

const ROOT = process.cwd();

function normalizePersonName(s: string): string {
    return (s ?? '').replace(/[\s·・\-—–_'’"“”()（）\[\]【】]/g, '');
}

function normalizePortraitPath(p: string): string {
    if (!p) return '';
    const s = p.replace(/\\/g, '/').trim().toLowerCase();
    const i = s.indexOf('/assets/');
    if (i >= 0) return s.slice(i);
    const j = s.indexOf('assets/');
    if (j >= 0) return '/' + s.slice(j);
    return s;
}

function propNameText(name: ts.PropertyName): string | null {
    if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) return name.text;
    return null;
}

function unwrapExpr(expr: ts.Expression): ts.Expression {
    let cur = expr;
    while (ts.isAsExpression(cur) || ts.isSatisfiesExpression(cur) || ts.isParenthesizedExpression(cur)) {
        cur = cur.expression;
    }
    return cur;
}

function findExportedObjectLiteral(relPath: string, exportVarName: string): { sf: ts.SourceFile; obj: ts.ObjectLiteralExpression } {
    const abs = path.join(ROOT, relPath);
    const text = fs.readFileSync(abs, 'utf8');
    const sf = ts.createSourceFile(abs, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    let obj: ts.ObjectLiteralExpression | null = null;
    const visit = (node: ts.Node): void => {
        if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === exportVarName && node.initializer) {
            const init = unwrapExpr(node.initializer);
            if (ts.isObjectLiteralExpression(init)) obj = init;
        }
        if (!obj) ts.forEachChild(node, visit);
    };
    visit(sf);
    if (!obj) throw new Error(`找不到导出对象 ${exportVarName} (${relPath})`);
    return { sf, obj };
}

function readStringProp(obj: ts.ObjectLiteralExpression, field: string): string {
    for (const p of obj.properties) {
        if (!ts.isPropertyAssignment(p)) continue;
        if (propNameText(p.name) !== field) continue;
        const v = unwrapExpr(p.initializer);
        if (ts.isStringLiteral(v) || ts.isNoSubstitutionTemplateLiteral(v)) return v.text;
    }
    return '';
}

/** 用 TS AST 提取文件内指定导出对象字面量的顶层键与行号（抓运行时看不见的源码重复键） */
function scanDuplicateTopKeys(relPath: string, exportVarName: string): Array<{ key: string; lines: number[] }> {
    const { sf, obj } = findExportedObjectLiteral(relPath, exportVarName);
    const keyLines = new Map<string, number[]>();
    for (const prop of obj.properties) {
        if (!ts.isPropertyAssignment(prop) && !ts.isShorthandPropertyAssignment(prop)) continue;
        const key = propNameText(prop.name);
        if (!key) continue;
        const line = sf.getLineAndCharacterOfPosition(prop.getStart(sf)).line + 1;
        const arr = keyLines.get(key) ?? [];
        arr.push(line);
        keyLines.set(key, arr);
    }
    return [...keyLines.entries()]
        .filter(([, lines]) => lines.length > 1)
        .map(([key, lines]) => ({ key, lines }));
}

/** 纯 AST 扫描 FactionGenerals.ts 与 BattlefieldCharacters.ts 全量人物条目（不触发运行时副作用，亦不怕同键覆盖） */
function collectSourcePeople(): PersonRow[] {
    const rows: PersonRow[] = [];

    // 1. FACTION_GENERALS（同时支持单对象与数组写法）
    const fg = findExportedObjectLiteral('src/data/FactionGenerals.ts', 'FACTION_GENERALS');
    for (const prop of fg.obj.properties) {
        if (!ts.isPropertyAssignment(prop)) continue;
        const fid = propNameText(prop.name) ?? '';
        const val = unwrapExpr(prop.initializer);
        const items: ts.ObjectLiteralExpression[] = [];
        if (ts.isObjectLiteralExpression(val)) {
            items.push(val);
        } else if (ts.isArrayLiteralExpression(val)) {
            for (const el of val.elements) {
                const u = unwrapExpr(el);
                if (ts.isObjectLiteralExpression(u)) items.push(u);
            }
        }
        for (const item of items) {
            rows.push({
                source: '武将',
                faction: readStringProp(item, 'factionId') || fid,
                id: readStringProp(item, 'generalId'),
                name: readStringProp(item, 'generalName'),
                portrait: readStringProp(item, 'portrait'),
                line: fg.sf.getLineAndCharacterOfPosition(item.getStart(fg.sf)).line + 1,
            });
        }
    }

    // 2. BATTLEFIELD_CHARACTERS
    const bf = findExportedObjectLiteral('src/data/BattlefieldCharacters.ts', 'BATTLEFIELD_CHARACTERS');
    for (const prop of bf.obj.properties) {
        if (!ts.isPropertyAssignment(prop)) continue;
        const key = propNameText(prop.name) ?? '';
        const val = unwrapExpr(prop.initializer);
        if (!ts.isObjectLiteralExpression(val)) continue;
        rows.push({
            source: '战场人物',
            faction: readStringProp(val, 'factionId'),
            id: readStringProp(val, 'generalId') || key,
            name: readStringProp(val, 'generalName'),
            portrait: readStringProp(val, 'portrait'),
            line: bf.sf.getLineAndCharacterOfPosition(val.getStart(bf.sf)).line + 1,
        });
    }

    // 3. EventGenerals.generated.json（跳过沿用战场人物 ID 的条目）
    const bfIds = new Set(rows.filter((r) => r.source === '战场人物').map((r) => r.id));
    const evPath = path.join(ROOT, 'src/data/chronicle/EventGenerals.generated.json');
    if (fs.existsSync(evPath)) {
        const evList = JSON.parse(fs.readFileSync(evPath, 'utf8')) as Array<{
            generalId?: string; generalName?: string; factionId?: string; portrait?: string; battlefield?: boolean;
        }>;
        evList.forEach((g, idx) => {
            if (!g?.generalId) return;
            if (g.battlefield && bfIds.has(g.generalId)) return;
            rows.push({
                source: '事件补录',
                faction: g.factionId ?? '',
                id: g.generalId,
                name: g.generalName ?? '',
                portrait: g.portrait ?? '',
                line: idx + 2,
            });
        });
    }

    return rows;
}

const rows = collectSourcePeople();
const fgCount = rows.filter((r) => r.source === '武将').length;
const bfCount = rows.filter((r) => r.source === '战场人物').length;
const evCount = rows.filter((r) => r.source === '事件补录').length;
let errors = 0;

console.log(`全库人物共 ${rows.length} 条（据点武将 ${fgCount} ＋ 战场人物 ${bfCount} ＋ 事件补录 ${evCount}），唯一 generalId ${new Set(rows.map((r) => r.id)).size}`);

// ① 全库 generalId 唯一
const byId = new Map<string, PersonRow[]>();
for (const r of rows) {
    if (!r.id) {
        errors++;
        console.log(`  ❌ 空 generalId：${r.source}「${r.name}」@ ${r.faction} (L${r.line})`);
        continue;
    }
    (byId.get(r.id) ?? byId.set(r.id, []).get(r.id)!).push(r);
}
console.log('\n① 全库 generalId 唯一性（据点武将 ＋ 战场人物）:');
let dupIdCount = 0;
for (const [id, list] of byId) {
    if (list.length > 1) {
        dupIdCount++;
        errors++;
        console.log(`  ❌ ${id} 出现 ${list.length} 次：${list.map((r) => `${r.source}「${r.name}」@${r.faction}(L${r.line})`).join('、')}`);
    }
}
if (!dupIdCount) console.log('  ✅ 0 重复');

// ② 全库姓名唯一（精确同名 + 归一化同名，含「势力＋武将」每势力只保留 1 个）
console.log('\n② 全库姓名唯一性（精确同名 ＋ 异写归一化同名，含势力武将去重）:');
const byNormName = new Map<string, PersonRow[]>();
let emptyNameCount = 0;
for (const r of rows) {
    const norm = normalizePersonName(r.name);
    if (!norm) {
        emptyNameCount++;
        errors++;
        console.log(`  ❌ 空姓名：${r.source} ${r.id} @ ${r.faction} (L${r.line})`);
        continue;
    }
    (byNormName.get(norm) ?? byNormName.set(norm, []).get(norm)!).push(r);
}
let dupNameCount = 0;
for (const [, list] of byNormName) {
    const ids = [...new Set(list.map((r) => r.id))];
    if (ids.length > 1) {
        dupNameCount++;
        errors++;
        const exactSame = new Set(list.map((r) => r.name)).size === 1;
        console.log(
            exactSame
                ? `  ❌ 重名「${list[0].name}」→ ${list.map((r) => `${r.id}（${r.source}·${r.faction}·L${r.line}）`).join('、')}`
                : `  ❌ 异写同名 → ${list.map((r) => `「${r.name}」${r.id}（${r.source}·${r.faction}·L${r.line}）`).join('、')}`,
        );
    }
}
if (!dupNameCount && !emptyNameCount) console.log('  ✅ 0 重名');

// ③ 没有名字的武将统一叫「势力＋武将」
console.log('\n③ 没有名字的武将统一叫「势力＋武将」:');
const factionNames = new Map<string, string>(FACTIONS.map((f) => [f.id, f.name]));
let roleClashCount = 0;
for (const r of rows) {
    const titleOnly = /(首领|主将|守将|统帅|统领|头目|渠帅|豪帅)$/.test(r.name);
    if (!titleOnly && !isNamelessGeneralName(r.name)) continue;
    const want = namelessGeneralName(factionNames.get(r.faction) ?? r.faction);
    if (r.name === want) continue;
    roleClashCount++;
    errors++;
    console.log(`  ❌ ${r.source}「${r.name}」（${r.id}@${r.faction}·L${r.line}）应叫「${want}」`);
}
if (!roleClashCount) console.log('  ✅ 0 冲突');

// ④ 专图立绘共用检出
console.log('\n④ 专图立绘唯一绑定检出:');
const byPortrait = new Map<string, PersonRow[]>();
for (const r of rows) {
    const pp = normalizePortraitPath(r.portrait);
    if (!pp) continue;
    (byPortrait.get(pp) ?? byPortrait.set(pp, []).get(pp)!).push(r);
}
let sharedPortraitCount = 0;
for (const [, list] of byPortrait) {
    const ids = [...new Set(list.map((r) => r.id))];
    if (ids.length > 1) {
        sharedPortraitCount++;
        errors++;
        console.log(`  ❌ 立绘 ${list[0].portrait} 共用 → ${list.map((r) => `${r.source}「${r.name}」(${r.id}@${r.faction})`).join('、')}`);
    }
}
if (!sharedPortraitCount) console.log('  ✅ 0 共用');

// ⑤ 各人物表源码顶层重复键检出（防静默覆盖）
console.log('\n⑤ 人物各表源码重复键检出:');
const KEY_TABLES: Array<[string, string]> = [
    ['src/data/FactionGenerals.ts', 'FACTION_GENERALS'],
    ['src/data/BattlefieldCharacters.ts', 'BATTLEFIELD_CHARACTERS'],
    ['src/data/GeneralLifeYears.ts', 'GENERAL_LIFE_YEARS'],
    ['src/data/GeneralCenturies.ts', 'GENERAL_CENTURIES'],
    ['src/data/GeneralEra.ts', 'GENERAL_ERA'],
    ['src/data/GeneralCulture.ts', 'GENERAL_CULTURE'],
    ['src/data/general-skills/profiles.ts', 'GENERAL_PROFILES'],
    ['src/data/GeneralFirstBattles.ts', 'GENERAL_FIRST_BATTLES'],
    ['src/data/GeneralExtraClassicBattles.ts', 'GENERAL_EXTRA_CLASSIC_BATTLES'],
];
let dupKeyCount = 0;
for (const [relPath, varName] of KEY_TABLES) {
    const dups = scanDuplicateTopKeys(relPath, varName);
    for (const d of dups) {
        dupKeyCount++;
        errors++;
        console.log(`  ❌ ${relPath} (${varName}) 重复键 ${d.key}（第 ${d.lines.join(', ')} 行）`);
    }
}
if (!dupKeyCount) console.log('  ✅ 0 重复键');

// ⑥ 已合并旧重复 ID 回归锁死（每对只能剩唯一存活身份）
console.log('\n⑥ 历史合并旧 ID 回归锁死（每对只许剩 1 个身份）:');
const aliasPairs: Array<[string, string[]]> = [
    ['塞乌特斯', ['gen_seuthes_iii', 'bfe_seuthes']],
    ['金首露', ['gaya_jinshoulu', 'jiaye_jiaye']],
    ['科图阿图斯', ['gen_kaernute_kotuatousi', 'kaernute_kotuatousi']],
    ['斯提里科', ['bfe_stilicho', 'bfe_cb_luoma_diguo_10']],
    ['瓦伦提尼安三世', ['luoma_diguo_gen_511', 'luoma_diguo_gen_187']],
    ['卢基乌斯·西庇阿', ['bfe_cb_luoma_diguo_5', 'luoma_gongheguo_gen_53']],
    ['萨福克伯爵（威廉·德·拉·波尔）', ['gen_suffolk', 'bfe_cb_yinggelan_1']],
    ['雷蒙德四世', ['gen_raymond_iv', 'bfe_cb_lunbadi_1']],
    ['大諲譔', ['bohai_dayinzhuan', 'bfe_cb_bohai_1']],
    ['欧墨涅斯（欧迈尼斯）', ['bfe_cb_maqidun_1', 'maqidun_eumenes']],
    ['拜达（维什涅韦茨基）', ['gen_vyshnevetsky', 'litaowan_weishennieweiciji']],
    ['尼古拉斯·冯·萨尔姆', ['habusibao_gen_694', 'habusibao_shouling']],
    ['齐亚德·伊本·萨利赫', ['abasi_gen_491', 'abasi_shouling']],
    ['居伊·德·勃艮第', ['brionne_gen_586', 'brionne_shouling']],
    ['英布', ['liu_yingbu', 'huainan_shouling']],
    ['尼堪外兰', ['haixi_nvzhen_gen_703', 'nikan_wailan_shouling']],
    ['卢基乌斯·阿弗拉尼乌斯', ['pompeians_gen_90', 'pompeians_shouling']],
    ['李歆', ['bfe_cb_yangguan_1', 'shu_gen_292']],
];
let aliasRegressionCount = 0;
for (const [label, ids] of aliasPairs) {
    const live = ids.filter((id) => byId.has(id));
    if (live.length !== 1) {
        aliasRegressionCount++;
        errors++;
        console.log(`  ❌ ${label}：现存 ${live.length ? live.join('、') : '（无）'}`);
    }
}
if (!aliasRegressionCount) console.log(`  ✅ 全部 ${aliasPairs.length} 组均为唯一身份`);

console.log(`\n结论：${errors === 0 ? '✅ 全库人物无重复身份/重名' : `❌ 发现 ${errors} 处重复/违规`}`);
if (errors > 0) process.exit(1);
