// 第一段中国块（前550—公元280，兼顾 checkTable 公元300边界）据点年表亡国无色断档精确行级修补工具
// 只改涉及异常的据点行，保留其余全部行及行尾注释一字不动。
// 用法：node tools/chronicle/apply-china-ownership-fixes.mjs [--dry-run | --apply]
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import 'tsx/cjs';
import '../sim-preload.mjs';

const require = createRequire(import.meta.url);
const { worldWarRows, seasonSlot, dateAtSlot } = require('../../src/data/chronicle/WorldWarEvents.ts');
const { FACTION_SPAN: spans } = require('../../src/data/FactionLifeYears.ts');
const { CITIES_V2 } = require('../../src/data/cities_v2.ts');
const { CITY_FOUNDED_YEAR } = require('../../src/data/cityFoundedYears.ts');
const { CHRONICLE_CITY_OWNERSHIP: origTable } = require('../../src/data/chronicle/ChronicleCityOwnership.ts');

const applyMode = process.argv.includes('--apply');
const cityMap = new Map(CITIES_V2.map(c => [c.id, c]));

// 确定中国块目标据点集合（251 事件城 + compare-territory 中国范围据点）
const eventCities = new Set();
const addCity = id => { if (cityMap.has(id)) eventCities.add(id); };
for (const e of worldWarRows) {
    addCity(e.所在据点);
    addCity(e.战后易主?.据点);
    for (const k of ['攻方', '守方']) {
        addCity(e[k]?.出征据点);
        addCity(e[k]?.去向);
        for (const p of e[k]?.途经 ?? []) addCity(p.据点id);
    }
}
const regions = new Set((
    'CENTRAL NORTH WEI SONG BASHU JIANGNAN MING HEXI TANGUT DALI NANZHAO NORTHEAST ' +
    'WESTERN WESTERN_FEUDAL WESTERN_IMPERIAL WESTERN_CASTLE TIBET TIBET_IMPERIAL TIBET_CASTLE YARLUNG MOHE MANCHU JURCHEN'
).split(' '));
const omit = new Set('首里 和平 素可泰 铁岭关 琅勃拉邦 老官屯 加德满都 廷布 列城 喀吉尔 连云堡 菩提营 休循 尼布楚 雅克萨 格尔必齐'.split(' '));
const extra = new Set((
    '国内城 乌骨城 平郭 安市城 澳门 牡丹社 盏达 额尔齐斯 斯姆哈纳 弓月城 孛罗营 独山营 弱水畔 ' +
    '牛川 昌州 全宁 商都 增山 鸡鹿塞 受降城 高台梁 上都 光禄城 盛乐 也迷里 福海 应昌 和博克 饶乐水 武川镇 兴和城 净州塞 咸平 美稷 撒儿都鲁 ' +
    '鹰娑川 归化城 固尔札 塔城 赛汉塔拉 头曼城 乌孙北塞 淖毛湖 集宁 表氏 删丹 俱轮泊 捕鱼儿海'
).split(' '));
const targetCities = new Set(
    CITIES_V2.filter(c =>
        eventCities.has(c.id) ||
        (c.lng >= 73 && c.lng <= 135.1 && c.lat >= 18 && c.lat < 54 &&
            ((regions.has(c.region) && !omit.has(c.name)) || extra.has(c.name)))
    ).map(c => c.id)
);

// 秦亡（前206）楚汉之际区域分封判定（仅用于前205～前202无明确当年条目的秦遗留据点）
const qiCities206 = new Set([
    'city_jimo', 'city_langya', 'city_ju', 'city_juli', 'city_qingshiguan', 'city_juye', 'city_shijiudao',
    'city_linzi', 'city_licheng', 'city_weifang', 'city_boyang', 'city_qingchi'
]);
const zhaoCities206 = new Set([
    'city_liyang', 'city_fangzi', 'city_daomaguan', 'city_fanyang', 'city_feihu', 'city_zijingguan',
    'city_hejian', 'city_linqing', 'city_daming', 'city_handan', 'city_xingtai', 'city_zhending'
]);
const chuCities206 = new Set([
    'city_gusu', 'city_hangzhou', 'city_jiaxing', 'city_kuaiji', 'city_nanjing', 'city_yangzhou',
    'city_hefei', 'city_lujiang', 'city_mengcheng', 'city_qiaojun', 'city_qinqiu', 'city_xuanhu',
    'city_huangchuan', 'city_tancheng', 'city_lanling', 'city_sizhou', 'city_qingliuguan',
    'city_hongzhou', 'city_shunchang', 'city_jiuzi', 'city_qianshan', 'city_jingkou', 'city_changzhou'
]);

function normalizeRows(rows) {
    // 按年份升序；同一年份保留最后设置的一条；相邻重复势力若非首项可保留或去重（这里只去同年重复，不动原有有效冗余锚点以免影响注释语义）
    const byYear = new Map();
    for (const [y, f] of rows) byYear.set(y, f);
    return [...byYear.entries()].sort((a, b) => a[0] - b[0]);
}

function annualOwnerFromRows(rows, year) {
    for (let i = rows.length - 1; i >= 0; i--) {
        if (rows[i][0] < year || (i === 0 && rows[i][0] === year && year === -550)) return rows[i][1];
    }
    return undefined;
}

function hasAnomalyInWindow(id, rows, maxYear) {
    for (let y = -550; y <= maxYear; y++) {
        if (y === 0) continue;
        const f = annualOwnerFromRows(rows, y);
        const sp = spans[f];
        if (sp && f !== 'panshu' && (y < sp.start || y > sp.end)) {
            return { year: y, faction: f, span: sp };
        }
    }
    return null;
}

function fixCityRows(cityId, origRows) {
    const maxCheckYear = eventCities.has(cityId) ? 300 : 280;
    if (!hasAnomalyInWindow(cityId, origRows, maxCheckYear)) return null;

    let rows = origRows.map(r => [r[0], r[1]]);

    // 最多迭代 6 轮以处理串联灭亡（如 yizhou_mu 214 -> liubei_jun -> shu 263 -> caowei 265 -> xijin）
    for (let iter = 0; iter < 6; iter++) {
        let changed = false;
        rows = normalizeRows(rows);

        for (let i = 0; i < rows.length; i++) {
            const [y, f] = rows[i];
            if (y > maxCheckYear) break;
            if (!f || f === 'panshu' || !spans[f]) continue;
            const endY = spans[f].end;
            // 该条目在 (i===0 && y===-550 ? -550 : y+1) 生效，直到 nextRow[0] 年末（即 nextRow[0]+1 春切换）
            const effStart = (i === 0 && y === -550) ? -550 : (y === -1 ? 1 : y + 1);
            if (effStart > maxCheckYear) continue;
            const nextRow = rows[i + 1];
            const activeUntil = nextRow ? Math.min(maxCheckYear, nextRow[0]) : maxCheckYear;
            if (activeUntil <= endY) continue; // 在存续期内已交接，无异常

            // 出现了 activeUntil > endY（即 endY+1 年起该势力已灭亡却仍占城）
            const nextY = nextRow ? nextRow[0] : Infinity;
            const nextF = nextRow ? nextRow[1] : null;
            const firstDeadYear = endY === -1 ? 1 : endY + 1;

            // 规则 1：差 1 年的次年春生效笔误（nextY === firstDeadYear，且 nextF 在 firstDeadYear 已建立且未灭亡）
            if (nextRow && nextY === firstDeadYear && nextF && (nextF === 'panshu' || (spans[nextF] && spans[nextF].start <= firstDeadYear && spans[nextF].end >= firstDeadYear))) {
                rows[i + 1] = [endY, nextF];
                changed = true;
                break;
            }

            // 规则 2：按各灭亡政权史实「亡后归谁」精准补交接项（时间戳写 endY，故自 firstDeadYear 春生效）
            const inserts = [];
            if (f === 'qin') { // end -206
                if (nextF === 'minyue') {
                    inserts.push([-206, 'minyue']);
                } else if (nextF === 'nanyue') {
                    inserts.push([-206, 'nanyue']);
                } else if (nextF === 'xiongnu' && nextY <= -195) {
                    inserts.push([-206, 'xiongnu']);
                } else if (nextF === 'yan_luwan' && nextY <= -194) {
                    inserts.push([-206, 'han_d'], [-202, 'yan_luwan']);
                } else if (qiCities206.has(cityId) && nextY >= -203) {
                    inserts.push([-206, 'qi']);
                    if (nextY > -203) inserts.push([-203, 'han_d']);
                } else if (zhaoCities206.has(cityId) && nextY >= -204) {
                    inserts.push([-206, 'zhao']);
                    if (nextY > -204) inserts.push([-204, 'han_d']);
                } else if (chuCities206.has(cityId) && nextY >= -202) {
                    inserts.push([-206, 'chuguo']);
                    if (nextY > -202) inserts.push([-202, 'han_d']);
                } else {
                    inserts.push([-206, 'han_d']);
                }
            } else if (f === 'yan') { // end -222
                inserts.push([-222, 'qin']);
            } else if (f === 'han') { // end -230
                inserts.push([-230, 'qin']);
            } else if (f === 'wei') { // end -225
                inserts.push([-225, 'qin']);
            } else if (f === 'zhao') { // end -204
                inserts.push([-204, 'han_d']);
            } else if (f === 'qi') { // end -203
                inserts.push([-203, 'han_d']);
            } else if (f === 'chuguo') { // end -202
                inserts.push([-202, 'han_d']);
            } else if (f === 'jiangqi') { // end -386
                inserts.push([-386, 'qi']);
            } else if (f === 'jin') { // end -376
                inserts.push([-376, (nextF && ['zhao', 'wei', 'han'].includes(nextF)) ? nextF : 'wei']);
            } else if (f === 'wu') { // end -473
                inserts.push([-473, 'yue']);
            } else if (f === 'yun') { // end -525
                inserts.push([-525, 'jin']);
            } else if (f === 'zhou') { // end -249
                inserts.push([-249, (nextF && ['chuguo', 'wei', 'qin'].includes(nextF)) ? nextF : 'qin']);
            } else if (f === 'dai_chenyu') { // end -204
                inserts.push([-204, 'han_d']);
            } else if (f === 'dai_chenxi') { // end -196
                inserts.push([-196, 'han_d']);
            } else if (f === 'yan_luwan') { // end -194
                inserts.push([-194, 'han_d']);
            } else if (f === 'ouyue') { // end -138
                inserts.push([-138, 'han_d']);
            } else if (f === 'minyue') { // end -110
                inserts.push([-110, 'han_d']);
            } else if (f === 'wiman_joseon') { // end -108
                inserts.push([-108, 'han_d']);
            } else if (f === 'yelang') { // end -27
                inserts.push([-27, 'han_d']);
            } else if (f === 'dixiang') { // end 23
                if (nextF === 'chengjia' && nextY <= 36) {
                    inserts.push([23, 'chengjia']);
                } else if (nextF === 'shuoning' && nextY <= 34) {
                    inserts.push([23, 'shuoning']);
                } else if (nextF === 'dou_hexi' && nextY <= 36) {
                    inserts.push([23, 'dou_hexi']);
                } else if (nextF === 'liuyong_liang' && nextY <= 29) {
                    inserts.push([23, 'liuyong_liang']);
                } else {
                    inserts.push([23, 'gengshi']);
                    if (nextY > 25) inserts.push([25, 'han_d']);
                }
            } else if (f === 'gengshi') { // end 25
                inserts.push([25, 'han_d']);
            } else if (f === 'lvlin') { // end 25
                inserts.push([25, 'han_d']);
            } else if (f === 'chimei') { // end 27
                inserts.push([27, 'han_d']);
            } else if (f === 'qi_zhangbu' || f === 'liuyong_liang' || f === 'yan_pengchong') { // end 29
                inserts.push([29, 'han_d']);
            } else if (f === 'shuoning') { // end 34
                inserts.push([34, 'han_d']);
            } else if (f === 'chengjia' || f === 'dou_hexi') { // end 36
                inserts.push([36, 'han_d']);
            } else if (f === 'luoyue' || f === 'qiong') { // end 43
                inserts.push([43, 'han_d']);
            } else if (f === 'shache') { // end 100
                if (cityId === 'city_yiluolucheng') inserts.push([50, 'qiuci']);
                else if (cityId === 'city_ruoqiang') inserts.push([88, 'shanshan']);
                else inserts.push([88, 'shule']);
            } else if (f === 'xiye') {
                inserts.push([endY, 'yuchi']);
            } else if (f === 'xianlingqiang') { // end 120
                inserts.push([120, 'han_d']);
            } else if (f === 'xiliangjun') { // end 198
                inserts.push([198, 'han_d']);
            } else if (f === 'baibo') { // end 205
                inserts.push([205, 'han_d']);
                if (nextY > 220) inserts.push([220, 'caowei']);
            } else if (f === 'wuhuan') { // end 207
                inserts.push([207, 'xianbei']);
            } else if (f === 'yizhou_mu') { // end 214
                inserts.push([214, 'liubei_jun']);
                if (nextY > 220) inserts.push([220, 'shu']);
            } else if (f === 'liubei_jun') { // end 220
                inserts.push([220, 'shu']);
            } else if (f === 'jiangdong') { // end 221
                inserts.push([221, 'sunwu_d']);
            } else if (f === 'guanzhong_jun') { // end 215
                inserts.push([215, 'han_d']);
                if (nextY > 220) inserts.push([220, 'caowei']);
            } else if (f === 'nan_xiongnu' || f === 'xiongnu') { // end 216
                if (cityId === 'city_meiji') {
                    inserts.push([216, 'han_d']);
                    if (nextY > 220) inserts.push([220, 'caowei']);
                } else {
                    inserts.push([216, 'xianbei']);
                }
            } else if (f === 'gongsun_d') { // end 238
                inserts.push([238, 'caowei']);
                if (nextY > 265) inserts.push([265, 'xijin']);
            } else if (f === 'shu') { // end 263
                inserts.push([263, 'caowei']);
                if (nextY > 265) inserts.push([265, 'xijin']);
            } else if (f === 'caowei') { // end 266
                inserts.push([265, 'xijin']);
            } else if (f === 'sunwu_d') { // end 280
                inserts.push([280, 'xijin']);
            } else if (f === 'han_d') { // end 220
                inserts.push([220, 'caowei']);
            }

            if (inserts.length > 0) {
                for (const ins of inserts) {
                    if (!nextRow || ins[0] < nextY) rows.push(ins);
                }
                changed = true;
                break;
            }
        }
        if (!changed) break;
    }

    rows = normalizeRows(rows);
    return rows;
}

const tsPath = fileURLToPath(new URL('../../src/data/chronicle/ChronicleCityOwnership.ts', import.meta.url));
const rawText = fs.readFileSync(tsPath, 'utf8');
const lines = rawText.split('\n');

let modifiedCount = 0;
const unresolved = [];
const sampleDiffs = [];

const newLines = lines.map(line => {
    const stripped = line.replace(/\r$/, '');
    const m = /^(\s*)(city_[a-z0-9_]+)(:\s*\[)(.*)(\],?)(\s*(?:\/\/.*)?)$/.exec(stripped);
    if (!m) return line;
    const hasCR = line.endsWith('\r');
    const [, indent, cityId, prefix, body, closeBracket, comment] = m;
    if (!targetCities.has(cityId)) return line;
    const origRows = origTable[cityId];
    if (!origRows) return line;

    const fixed = fixCityRows(cityId, origRows);
    if (!fixed) return line;

    const maxCheckYear = eventCities.has(cityId) ? 300 : 280;
    const rem = hasAnomalyInWindow(cityId, fixed, maxCheckYear);
    if (rem) unresolved.push({ cityId, ...rem });

    const serialized = fixed.map(([y, f]) => `[${y}, '${f}']`).join(', ');
    if (serialized === body) return line;

    modifiedCount++;
    if (sampleDiffs.length < 15) {
        sampleDiffs.push(`${cityId}:\n  OLD: ${body.slice(0, 120)}...\n  NEW: ${serialized.slice(0, 120)}...`);
    }
    return `${indent}${cityId}${prefix}${serialized}${closeBracket}${comment}${hasCR ? '\r' : ''}`;
});

console.log(`扫描中国块据点: ${targetCities.size} 座，需修补行: ${modifiedCount} 行，残余未决异常: ${unresolved.length} 处`);
if (unresolved.length > 0) {
    console.log('未决异常明细:', unresolved);
}
console.log('--- 前 8 条修补示例 ---');
console.log(sampleDiffs.slice(0, 8).join('\n'));

if (applyMode && unresolved.length === 0) {
    fs.writeFileSync(tsPath, newLines.join('\n'), 'utf8');
    console.log('已写入 ChronicleCityOwnership.ts（仅行内数组更新，其余行与注释零改动）。');
} else if (!applyMode) {
    console.log('当前为 dry-run 模式，未写入文件。');
}
