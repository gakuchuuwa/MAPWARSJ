/**
 * node tools/chronicle/import-event-generals.mjs [--write] [--only 第四批 --only 第五批]
 * 主人原话：「武将没有名字的，就按势力，例如燕国，就写燕国武将，属于普将，每个燕国武将，都统一用这个。」
 * 默认只看计划。--write 生成补录表并仅回写主将名、主将id、依据里的对应主将说明。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { pinyin } from 'pinyin-pro';
import 'tsx/cjs';
import '../sim-preload.mjs';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../../', import.meta.url));
const dir = path.join(root, '剧本模式/01_事件与故事');
const output = path.join(root, 'src/data/chronicle/EventGenerals.generated.json');
const original = fs.readFileSync(output, 'utf8');
const previous = new Map(JSON.parse(original).map(g => [g.generalId, g]));
const { FACTION_GENERALS } = require('../../src/data/FactionGenerals.ts');
const { GENERAL_LIFE_YEARS: life } = require('../../src/data/GeneralLifeYears.ts');
const { getAllBattlefieldCharacters } = require('../../src/data/BattlefieldCharacters.ts');
const factions = new Map(require('../../src/data/factions.ts').FACTIONS.map(f => [f.id, f.name]));
const generals = Object.values(FACTION_GENERALS).flat();
const raw = new Map(generals.filter(g => !previous.has(g.generalId)).map(g => [g.generalId, g]));
assert.equal(generals.length, raw.size + previous.size, '武将表存在重复 ID');
const battle = new Map(getAllBattlefieldCharacters().map(g => [g.generalId, g]));
const byName = new Map();
for (const g of raw.values()) {
    if (!byName.has(g.generalName)) byName.set(g.generalName, []);
    byName.get(g.generalName).push(g);
}

// 本库异体字、称号及战场人物按时代核对。保留事件表的原名。
const aliases = {
    囊瓦: 'bfe2_zi_chang', 王陵: 'qin_wangling', 内史腾: 'qin_teng', 庞暖: 'zhao_pangnuan',
    陈余: 'bfe3_18', 稽粥: 'bfe3_24', 老上单于稽粥: 'bfe3_24', 伊稚斜: 'xiongnu_yizhixie',
    于丹: 'yudan_taizi', 且鞮侯: 'bfe3_38', 狐鹿姑: 'xiongnu_gen_83',
    南单于比: 'nan_xiongnu_gen_164', 南单于檀: 'nan_xiongnu_gen_184', 万氏尸逐鞮单于檀: 'nan_xiongnu_gen_184',
    东川王忧位居: 'gaogouli_gen_284', 高定: 'sou_gaodingyuan',
};
// 经典战表的同一人物沿用原 ID（伊阙的公孙喜在事件表带韩军）。
const battleIds = { 公孙喜: 'bfe_cb_wei_1', 国书: 'bfe_cb_qi_1', 阖闾: 'bfe_cb_wu_1', 赵弘: 'bfe_cb_baibo_2', 钟会: 'bfe_cb_caowei_4' };
const roles = new Set(['守丞','将尉','北地廉县守城弩手','右贤王','左贤王','左鹿蠡王','匈奴右谷蠡王','蓝鞮日逐王','伊蠡王','呼衍王','月氏王','龟兹国王','烧何大帅','檀石槐西路大人']);  // CC 12-13：呼衍王是北匈奴世袭职号，120—151 年不是库里那个呼衍王
function unnamed(name) {
    return !name || roles.has(name) || /(?:守将|部帅|主帅|守帅|骑帅|统帅|渠帅|豪帅|统领|守尉|将)$/.test(name);
}
function romanize(name) {
    const text = pinyin(name, { toneType: 'none', type: 'array', v: true }).join('').toLowerCase().replaceAll('ü','v');
    assert.match(text, /^[a-z0-9]+$/, '请核对拼音 ' + name);
    return text;
}
function inEra(id, year) {
    const span = life[id] ?? previous.get(id);
    return span && year >= (span.birth ?? span.from) - 3 && year <= (span.death ?? span.to) + 3;
}
const review = new Set();
function existing(name, year, factionId) {
    // 绿林王匡、新莽太师王匡和东汉末王匡并非一人，见两场的原依据。
    if (name === '王匡' && ['lvlin','dixiang'].includes(factionId)) return;
    const alias = aliases[name];
    if (alias && raw.has(alias) && inEra(alias, year)) return alias;
    const matches = (byName.get(name) ?? []).filter(g => inEra(g.generalId, year));
    if (matches.length === 1) {
        const candidate = matches[0].generalId;
        if (life[candidate].death < year || life[candidate].birth > year) review.add(name + year + ' 与库中生卒有偏差');
        return candidate;
    }
    if (matches.length > 1) throw Error('同名同代须人工判别 ' + name + year);
    const id = battleIds[name];
    if (id && battle.get(id)?.generalName === name && Math.abs(year - ({公孙喜:-293,国书:-484,阖闾:-506,赵弘:184,钟会:263})[name]) < 30) return id;
}
const files = fs.readdirSync(dir).filter(x => /^事件表_中国_第.*批_.*\.json$/.test(x)).sort().map(name => {
    const file = path.join(dir, name);
    const text = fs.readFileSync(file, 'utf8');
    const doc = JSON.parse(text);
    return { file, text, doc };
});
// 限定批次时只补空缺，不重写已有主将和补录条目。
const only = process.argv.flatMap((arg, i) => arg === '--only' ? [process.argv[i + 1]] : []);
const scoped = only.length > 0;
if (only.some(batch => !batch || !files.some(f => path.basename(f.file).includes(batch))))
    throw Error('找不到 --only 指定的批次');
const writable = scoped ? files.filter(f => only.some(batch => path.basename(f.file).includes(batch))) : files;
const writeRows = new Set(writable.flatMap(f => f.doc.事件));
const rows = files.flatMap(f => f.doc.事件).filter(e => ['登记','拆出'].includes(e.登记结论))
    .sort((a,b) => a.年 - b.年 || '春夏秋冬'.indexOf(a.季) - '春夏秋冬'.indexOf(b.季) || a.事件ID.localeCompare(b.事件ID));
// 先看整批再认通用将。原来缺势力的临时 ID 后来可能与一个已经存在的 ID 指向同一势力。
const bound = new Map();
for (const e of rows) for (const key of ['攻方','守方']) {
    const t = e[key];
    if (!t.势力id || !unnamed(t.主将名?.trim()) || !previous.get(t.主将id)?.generic) continue;
    if (!bound.has(t.主将id)) bound.set(t.主将id, new Set());
    bound.get(t.主将id).add(t.势力id);
}
const canonical = new Map(), retired = new Set();
// 武将表里正式建档的「势力＋武将」优先作该势力的唯一通用武将（同势力只保留一个，优先标准 势力_wujiang）
for (const g of raw.values()) {
    if (!g.factionId || !g.generalName?.endsWith('武将')) continue;
    const old = canonical.get(g.factionId);
    if (!old || g.generalId === g.factionId + '_wujiang') canonical.set(g.factionId, g);
}
if (canonical.has('xianlingqiang') && !canonical.has('xianlian_qiang')) canonical.set('xianlian_qiang', canonical.get('xianlingqiang'));
for (const g of previous.values()) {
    if (!g.generic) continue;
    const ids = bound.get(g.generalId);
    const fid = ids?.size === 1 ? [...ids][0] : g.factionId;
    if (!fid) continue;
    const old = canonical.get(fid);
    if (old && raw.has(old.generalId)) { retired.add(g.generalId); continue; }
    // 优先使用原本就挂在本势力的条目，其次选标准拼音编号。
    const score = x => Number(x.factionId === fid) * 2 + Number(x.generalId === fid + '_wujiang');
    if (!old || score(g) > score(old)) {
        if (old) retired.add(old.generalId);
        canonical.set(fid, g);
    } else retired.add(g.generalId);
}
const groups = new Map(), imported = new Map(), reused = new Set(), added = new Set();
const matched = new Set();
const taken = new Set([...raw.keys(), ...battle.keys(), ...previous.keys(), ...Object.keys(life)]);
let filled = 0, renamed = 0;
for (const e of rows) for (const k of ['攻方','守方']) {
    const team = e[k], name = team.主将名?.trim(), fid = team.势力id || undefined;
    if (scoped && (!writeRows.has(e) || team.主将id)) continue;
    const old = previous.get(team.主将id);
    const generic = unnamed(name);
    const faction = factions.get(fid);
    // 赵氏与赵国保留各自的势力编号，通用武将统一显示国名。
    const label = generic ? (fid === 'zhao_shi' || fid === 'zhao' ? '赵国武将' : faction + '武将') : name;
    const cityId = (k === '守方' && ['攻城','守城'].includes(e.类型) ? e.所在据点 : team.出征据点) || undefined;
    const key = generic ? '军:' + (fid || faction) : name === '王匡' ? name + ':' + fid : name;
    if (!fid) throw Error('缺少势力标识 ' + e.事件ID + k);
    if (!fid || !cityId) review.add(e.事件ID + k + ' ' + name + ' 缺' + (!fid ? '势力' : '') + (!cityId ? '据点' : ''));
    let id = team.主将id || undefined;
    if (generic) {
        id = fid ? canonical.get(fid)?.generalId : old?.generic && !retired.has(old.generalId) ? old.generalId : undefined;
    }
    if (!generic && old && (old.generic || (old.sourceName ?? old.generalName) !== name)) id = undefined;
    if (id) assert(raw.has(id) || previous.has(id) || battle.has(id), '未知主将id ' + id);
    if (!id && !generic) id = existing(name, e.年, fid);
    const group = groups.get(key) ?? [];
    group.push({e, k, team, name, fid, label, cityId, id, generic});
    groups.set(key, group);
}

for (const entries of groups.values()) {
    const generations = [];
    for (const item of entries) {
        const { id, generic, e } = item;
        // 显式 ID 优先。无编号同名记录只与相近时代的一人合并。
        let group = generations.find(g => id && g.id === id);
        group ??= generations.find(g => (!g.id || !id) && (generic || e.年 - g.first < 60) &&
            (!g.id || !raw.has(g.id) || inEra(g.id, e.年)));
        if (!group) {
            group = { id, first: e.年, members: [] };
            generations.push(group);
        }
        group.id ??= id;
        group.members.push(item);
    }
    for (const group of generations) {
        const first = group.members[0];
        let id = group.id;
        // 部分批次重新导入原始文稿时，原有编号可能全为空。先找以前补录的条目。
        if (!id) {
            const prior = [...previous.values()].filter(g => {
                if (!!g.generic !== first.generic || (g.sourceName ?? g.generalName) !== first.label) return false;
                if (first.generic) return !first.fid && !g.factionId && !bound.has(g.generalId) && !retired.has(g.generalId);
                if (first.label === '王匡' && g.factionId !== first.fid) return false;
                return first.e.年 >= g.from - 30 && first.e.年 <= g.to + 30;
            });
            if (prior.length > 1) throw Error('请核对旧补录编号 ' + first.label);
            id = prior[0]?.generalId;
        }
        if (!id) {
            const prefix = first.fid;
            const base = prefix + '_' + (first.generic ? 'wujiang' : romanize(first.label));
            id = base;
            for (let n = 2; taken.has(id); n++) id = base + '_' + n;
            taken.add(id);
            added.add(id);
        }
        if (raw.has(id) || battle.has(id)) reused.add(id);
        if (!raw.has(id)) {
            const list = imported.get(id) ?? [];
            list.push(...group.members);
            imported.set(id, list);
        }
        for (const {e, k, team, name, label, generic} of group.members) {
            if (!team.主将id) {
                filled++;
                if (!added.has(id)) matched.add(id);
            }
            if (generic && team.主将名 !== label && (!scoped || !team.主将名)) {
                e.依据 ??= {};
                const key = k + '主将';
                const note = '原写「' + (name || '空白') + '」，按主人规则用' + label;
                e.依据[key] = [e.依据[key], note].filter(Boolean).join('。');
                team.主将名 = label;
                renamed++;
            }
            team.主将id = id;
        }
    }
}

const generated = new Map(previous);
if (!scoped) for (const id of retired) generated.delete(id);
for (const [generalId, members] of imported) {
    if (scoped && previous.has(generalId)) continue;
    members.sort((a,b) => a.e.年 - b.e.年);
    const first = members[0], changes = [];
    let current = first.fid;
    for (const m of members) {
        if (!m.fid || m.fid === current) continue;
        changes.push({year:m.e.年, factionId:m.fid});
        current = m.fid;
    }
    // 原文只写了王号、职号，显示名已改成「势力＋武将」的，重新生成时保持；立绘与精锐一并保留
    const prev = previous.get(generalId);
    const sourceName = prev?.sourceName;
    generated.set(generalId, {
        generalId, generalName:sourceName ? factions.get(first.fid) + '武将' : first.label, sourceName, factionId:first.fid, cityId:first.cityId,
        from:first.e.年, to:members.at(-1).e.年, generic:first.generic || undefined,
        battlefield:battle.has(generalId) || undefined, portrait:prev?.portrait,
        eliteName:prev?.eliteName, eliteTier:prev?.eliteTier,
        changes:changes.length ? changes : undefined
    });
}
const data = [...generated.values()].sort((a,b) => a.generalId.localeCompare(b.generalId,'en'));
const genericIds = data.filter(g => g.generic && g.factionId).map(g => g.factionId);
assert.equal(new Set(genericIds).size, genericIds.length, '同势力通用武将重复');
const next = '[\n' + data.map(g => '  ' + JSON.stringify(g)).join(',\n') + '\n]\n';
for (const e of rows) for (const k of ['攻方','守方']) {
    if (!writeRows.has(e)) continue;
    const id = e[k].主将id;
    assert(id && (raw.has(id) || generated.has(id)), e.事件ID + k);
}
function protectedValues(doc) {
    for (const e of doc.事件) if (['登记','拆出'].includes(e.登记结论)) for (const k of ['攻方','守方']) {
        delete e[k].主将名;
        delete e[k].主将id;
        delete e.依据[k+'主将'];
    }
    return doc;
}
const writes = [{file:output,text:original,next:scoped && added.size === 0 ? original : next}];
for (const f of writable) {
    const after = JSON.stringify(f.doc, null, 2).replaceAll('\n', f.text.includes('\r\n') ? '\r\n' : '\n') + f.text.slice(f.text.trimEnd().length);
    assert.deepEqual(protectedValues(JSON.parse(after)),protectedValues(JSON.parse(f.text)));
    writes.push({...f,next:after});
}
const changed = writes.filter(f=>f.next!==f.text);
function verify(f) {
    assert.equal(fs.readFileSync(f.file,'utf8') === f.text,true,'文件刚刚被修改，请重新运行 ' + f.file);
}
if (process.argv.includes('--write')) {
    writes.forEach(verify);
    for (const f of changed) {
        const temp = f.file + '.tt-' + process.pid;
        fs.writeFileSync(temp, f.next, { flag:'wx' });
        try {
            verify(f);
            fs.renameSync(temp, f.file);
        } finally {
            if (fs.existsSync(temp)) fs.unlinkSync(temp);
        }
    }
}
const generic = data.filter(g=>g.generic);
console.log(JSON.stringify({登记拆出:rows.length,填空:filled,改称:renamed,新建:added.size,空缺复用:matched.size,全表复用旧库:reused.size,其中战场人物:data.filter(g=>g.battlefield).length,补录表:data.length,通用:generic.length,合并旧编号:retired.size,缺势力:data.filter(g=>!g.factionId).length,缺据点:data.filter(g=>!g.cityId).length,变动文件:changed.length}));
console.log('通用武将',generic.map(g=>g.generalName).join('、'));
console.log('需核对', '王匡分绿林和新莽。左右贤王、左鹿蠡王、右谷蠡王、蓝鞮日逐王、伊蠡王、呼衍王按职号归通用。');
console.log('资料缺项', [...review].join('；'));

