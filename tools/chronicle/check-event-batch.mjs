// 事件表一批的检查：能不能开战、势力起止、战后易主和攻城守方是否对得上据点年表。
// 只读，不改文件。标准见 docs/02-design/事件表_格式与样板_2026-12-11.md「零之二」「零之三」
// 用法：node tools/chronicle/check-event-batch.mjs 第一批 | --all | --table
import fs from 'node:fs';
import sharp from 'sharp';
import { createRequire } from 'node:module';
import 'tsx/cjs';
import '../sim-preload.mjs';

const require = createRequire(import.meta.url);
const { ownerAt, annualRow } = require('../../src/data/chronicle/WorldOwnership.ts');
const { worldWarRows, worldWarEvents, getWorldWarEvent, seasonSlot, dateAtSlot } = require('../../src/data/chronicle/WorldWarEvents.ts');
const { FACTION_SPAN: spans } = require('../../src/data/FactionLifeYears.ts');
const { FACTIONS } = require('../../src/data/factions.ts');
const { CITIES_V2 } = require('../../src/data/cities_v2.ts');
const { BATTLEFIELDS } = require('../../src/data/Battlefields.ts');
const { GameTime } = require('../../src/app/GameTime.ts');
const { roadRegistry } = require('../../src/roads/RoadRegistry.ts');
const { buildWarQueue } = require('../../src/data/chronicle/WorldWarQueue.ts');
const { planWar, setWorldMarchLandMask, WORLD_MARCH_LAND_MASK } = require('../../src/data/chronicle/WorldMarchRoutes.ts');
const landMask = await sharp(fs.readFileSync(new URL('../../public/' + WORLD_MARCH_LAND_MASK, import.meta.url))).raw().toBuffer({resolveWithObject:true});
setWorldMarchLandMask(landMask.data, landMask.info.width, landMask.info.height, landMask.info.channels);
const D = GameTime.SEASON_DURATION;
const SEASONS = ['春', '夏', '秋', '冬'];
const sides = ['攻方','守方'];
const yearText = y => y < 0 ? '前' + -y : '公元' + y;
const stamp = slot => {
    const d = dateAtSlot(slot);
    return yearText(d.year) + '年' + SEASONS[d.season];
};
const start = e => seasonSlot(e.年, SEASONS.indexOf(e.季));
const timed = e => Number.isInteger(e.年) && e.年 !== 0 && SEASONS.includes(e.季) &&
    Number.isInteger(e.时长月) && e.时长月 > 0 && !['年','季','时长月'].some(k => /^待定/.test(e.依据?.[k]?.trim()));
const end = e => start(e) + Math.ceil(e.时长月 / 3);
const eventText = e => e.事件ID + ' ' + yearText(e.年) + '年' + (e.季 || '季未定') + ' ' + e.名称;
const leader = (e,k) => k + ' ' + (e[k]?.主将名 || '主将未定');
const coords = Object.fromEntries(CITIES_V2.map(c => [c.id,[c.lat,c.lng]]));
const cities = new Map(CITIES_V2.map(c => [c.id,c.name]));
const places = new Set([...cities.keys(), ...BATTLEFIELDS.map(b => b.id)]);
const factions = new Set(FACTIONS.map(f => f.id));
const life = Object.fromEntries(Object.entries(spans).map(([id,f]) => [id,[f.start,f.end]]));
const EVENT_KEYS = new Set(['事件ID','登记结论','名称','年','季','季内序','时长月','战场名','纬度','经度','所在据点','类型','天气','昼夜','攻方','守方','胜方','战后易主','势力灭亡','出处','知名度','依据']);
const SIDE_KEYS = new Set(['势力id','主将名','主将id','兵力','出征据点','途经','去向']);
const registered = worldWarRows.filter(e => ['登记','拆出'].includes(e.登记结论));
const agenda = registered.filter(timed).sort((a,b) => start(a)-start(b) || a.事件ID.localeCompare(b.事件ID));
const fieldNames = new Map(BATTLEFIELDS.map(b => [b.id,b.name]));
const chainedSides = new Set(); // 连续事件那一方（事件ID+攻方/守方），由推演排队得出
const city = id => (cities.get(id) || fieldNames.get(id) || '') + '(' + id + ')';

// ownerAt 给出原始归属，现场再按存续年过滤。保留原值才能解释无色城。
function ownership(id, slot) {
    const { year, season } = dateAtSlot(slot);
    const raw = ownerAt(id, year, season);
    const span = spans[raw];
    const reason = !span || raw === 'panshu' ? '' :
        year < span.start ? '未建立' : year > span.end ? '已灭亡' : '';
    const detail = reason ? raw + ' ' + reason + '，存续 ' + yearText(span.start) + '～' + yearText(span.end) : '';
    return { raw, reason, owner: reason ? 'panshu' : raw, text: reason ? '无色（' + detail + '）' : raw || '无归属记录' };
}

function checkTable() {
    const used = new Set();
    const use = id => { if (cities.has(id)) used.add(id); };
    for (const e of worldWarRows) {
        use(e.所在据点);
        use(e.战后易主?.据点);
        for (const k of sides) {
            use(e[k]?.出征据点);
            use(e[k]?.去向);
            for (const p of e[k]?.途经 ?? []) use(p.据点id);
        }
    }
    let dead = 0, early = 0, affected = 0;
    const first = seasonSlot(-550,0), stop = seasonSlot(300,3) + 1;
    for (const id of [...used].sort()) {
        let segment, found = false;
        for (let s = first; s <= stop; s++) {
            const current = s < stop ? ownership(id, s) : null;
            if (segment && (current?.raw !== segment.raw || current?.reason !== segment.reason)) {
                console.log(city(id), stamp(segment.first) + '～' + stamp(s-1), segment.text);
                if (segment.reason === '已灭亡') dead++; else early++;
                found = true;
                segment = null;
            }
            if (!segment && current?.reason) segment = { ...current, first:s };
        }
        if (found) affected++;
    }
    console.log('年表体检：前550年春～公元300年冬，涉及 ' + used.size + ' 城，异常 ' + affected +
        ' 城，共 ' + (dead+early) + ' 段，已灭亡 ' + dead + ' 段，未建立 ' + early + ' 段');
}

const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const batch = process.argv[2];
if (batch === '--table') {
    checkTable();
} else {
    const dir = new URL('../../剧本模式/01_事件与故事/',import.meta.url);
    const names = fs.readdirSync(dir).filter(f => /^事件表_中国_第.*批_.*\.json$/.test(f));
    const order = '一二三四五六七八九十';
    const batches = [...new Set(names.map(f => f.split('_')[2]))]
        .sort((a,b) => order.indexOf(a[1])-order.indexOf(b[1]));
    const snapshot = new Map(worldWarRows.map(e => [e.事件ID, e]));
    if (snapshot.size !== worldWarRows.length) throw Error('五批中有重复的事件 ID，请先核对');
    if (!batches.includes(batch) && batch !== '--all') {
        console.error('用法：node tools/chronicle/check-event-batch.mjs 第一批 | --all | --table');
        process.exitCode = 1;
    } else {
        roadRegistry.initialize(CITIES_V2);
        const issues = inspectTimeline();
        for (const key of batch === '--all' ? batches : [batch]) {
            const events = names.filter(f => f.split('_')[2] === key).flatMap(f =>
                JSON.parse(fs.readFileSync(new URL(f,dir),'utf8').replace(/^\uFEFF/,'')).事件);
            for (const e of events) {
                if (JSON.stringify(e) !== JSON.stringify(snapshot.get(e.事件ID)))
                    throw Error('检查期间事件表已变动，请重新运行');
            }
            report(key, events.filter(e => ['登记','拆出','缺据点'].includes(e.登记结论))
                .map(e => snapshot.get(e.事件ID)), issues);
        }
    }
}

// 只认本方、当地的起事证据，不能把兵力依据中通用的「起义初起」套给双方。
function localRevolt(e, k) {
    const why = e.依据 ?? {};
    const evidence = [why[k+'出征据点'],why[k+'势力'],why[k+'主将']];
    const common = [why.出征据点, why.主将].filter(Boolean).join('；');
    for (const clause of common.split(/[；。]/)) {
        if (clause.includes(k) || (e[k].主将名 && clause.includes(e[k].主将名))) evidence.push(clause);
    }
    return evidence.some(x => x && !/^待定/.test(x) &&
        /(?:就地|当地|本地|原地)(?:起事|起兵|反叛|作乱|起义)|叛变|叛乱据城|(?:在|于|据|自)[^。，；]{1,12}(?:反叛|作乱|起义|起事)/.test(x));
}

function inspectTimeline() {
    const issues = new Map();
    const { plans, failures } = buildWarQueue(worldWarEvents);
    const scheduled = new Map(plans.map(plan => [plan.event.id, plan]));
    function add(e, k, type, message) {
        if (!issues.has(e)) issues.set(e, []);
        issues.get(e).push({type, message:leader(e,k) + ' ' + message});
    }
    for (const e of agenda) {
        const war = getWorldWarEvent(e.事件ID);
        const field = { year:e.年, season:SEASONS.indexOf(e.季), duration:Math.ceil(e.时长月 / 3),
            category:e.类型, cityId:e.所在据点, lat:e.纬度, lng:e.经度 };
        const located = Number.isFinite(e.纬度) && Number.isFinite(e.经度) && (e.类型 !== '攻城' || e.所在据点);
        const attack = e.攻方.出征据点, defend = e.类型 === '攻城' ? e.所在据点 : e.守方.出征据点;
        // 有的资料还缺势力，若两端已知仍可量出起兵季。缺出发地则不构造路线。
        const plan = war ? planWar(war) : located && attack && defend
            ? planWar({...field, attacker:{from:attack}, defender:{from:defend}}) : undefined;
        if (war && !plan) add(e,'攻方','无法核验',city(attack) + '、' + leader(e,'守方') + ' ' + city(defend) + ' 未能生成双方路线，起兵季未知');
        // 目录要素12（主人 12-14）：连续事件接着上一场走，不设出征点、不赶季节，不查推迟。
        const actual = scheduled.get(e.事件ID);
        if (!actual && plan && failures.has(e.事件ID)) add(e,'攻方','无法核验',failures.get(e.事件ID));
        for (const k of sides) {
            const t = e[k], id = t.主将id;
            const stationary = k === '守方' && e.类型 === '攻城';
            const from = stationary ? e.所在据点 : t.出征据点;
            // 攻城守军不出征，沿用攻城守方独立校验。
            // 连战一方从上一场战场接着走，不从据点起兵，不查出征据点归属
            const chained = !!actual?.previous[k === '攻方' ? 'attacker' : 'defender'];
            if (chained) chainedSides.add(e.事件ID + k);
            if (plan && t.势力id && !stationary && !chained && spans[t.势力id]?.start !== e.年 && !localRevolt(e,k)) {
                // 另一方连战时两方各自起兵，取这一方自己的起兵时刻
                const departure = Math.floor((actual ? actual.leave[k === '攻方' ? 'attacker' : 'defender'] : plan.departure) / D);
                const who = ownership(from, departure);
                if (who.owner !== t.势力id)
                    add(e,k,who.owner ? '出征异主' : '无法核验',stamp(departure) + '起兵，' + city(from) + ' 属 ' + who.text + '，本方 ' + t.势力id);
            }
        }
    }
    return issues;
}

function checkFields(e) {
    const p = [];
    const y = e['年'], siege = e['类型'] === '攻城';
    if (!['登记', '拆出'].includes(e['登记结论'])) p.push('登记结论是' + e['登记结论']);
    // 🔴 2026-12-13 主人「改写的写，不该写的别写」「该删除的都给我删除」：事件表只许有下面这些项（26 项格式＋运行用的 事件ID/登记结论/季内序/依据）。
    // 势力名不写（按势力 id 取势力表名字）；副将、与原库差异、不登记理由不写；不登记的仗放 不登记清单_中国.json
    for (const k of Object.keys(e)) if (!EVENT_KEYS.has(k)) p.push('多写了「' + k + '」');
    for (const s of ['攻方', '守方']) {
        for (const k of Object.keys(e[s] ?? {})) if (!SIDE_KEYS.has(k)) p.push(s + '多写了「' + k + '」');
        for (const v of e[s]?.途经 ?? []) if (typeof v !== 'object' || !v.名 || !Number.isFinite(v.纬度) || !Number.isFinite(v.经度)) p.push(s + '途经要写 {名,纬度,经度,据点id}');
    }
    if (e['势力灭亡'] && ![e['攻方']?.势力id, e['守方']?.势力id].includes(e['势力灭亡'])) p.push('势力灭亡要写这一场某一方的势力 id');
    if (!SEASONS.includes(e['季'])) p.push('季');
    if (!(e['时长月'] > 0)) p.push('时长月');
    if (!Number.isFinite(e['纬度']) || !Number.isFinite(e['经度'])) p.push('坐标');
    if (siege && !e['所在据点']) p.push('攻城没有所在据点');
    if (!e['所在据点']) p.push('所在据点');
    // 🔴 2026-12-13 主人「起名字要对照维基百科」：名称用中文维基条目名，没有条目用「地名之战」；拦住自拼的描述性名字；一时一地，名称只许一个地点（维基写「祝阿、临淄之战」的取本场战场那一处）。堕三都是维基条目名
    const nm = e['名称'] ?? '';
    if (nm !== '堕三都' && (!/(之战|之役|之乱|战役|起义)$/.test(nm) || /攻城战|围城战|决战|大捷|血战|覆没|突围|奇袭|伏击|大破|击破|平定|讨灭|攻灭/.test(nm) || /、/.test(nm))) p.push('名称要用维基条目名或「地名之战」，现在是「' + nm + '」');
    // 🔴 2026-12-13 主人定「用XX」：战场名只写当时地名，不带战役后缀、方位描述、修饰语（见 docs/AGENTS/player-rules-verbatim.md 七）
    const bn = e['战场名'] ?? '';
    if (!bn || [...bn].length > 6 || /之战|战役|会战|之役|原野|一带|城外|城下|近郊|郊外|山谷|峡谷|河谷|谷地|重镇|都城|国都|王都|塞外|荒原|草原|近海|水域|附近|边境|交界|南麓|北麓|东麓|西麓|、/.test(bn) || ([...bn].length > 3 && /[与至及]/.test(bn))) p.push('战场名只写地名，现在是「' + bn + '」');
    for (const k of ['所在据点']) if (e[k] && !places.has(e[k])) p.push(k + '不存在 ' + e[k]);
    for (const s of ['攻方', '守方']) {
        const x = e[s], id = x['势力id'];
        if (!id) p.push(s + '势力id');
        else if (!factions.has(id)) p.push(s + '势力不在势力表 ' + id);
        else if (!life[id]) p.push(s + '势力没有起止年 ' + id);
        else if (y < life[id][0] || y > life[id][1]) p.push(`${s}势力 ${id} 起止 ${life[id].join('~')} 不含 ${y}`);
        if (x['兵力'] == null) p.push(s + '兵力');
        const chained = chainedSides.has(e.事件ID + s);
        if (!x['出征据点'] && !(s === '守方' && siege) && !chained) p.push(s + '出征据点');
        if (x['出征据点'] && chained) p.push(s + '连续事件不设出征点（目录要素12），现在写了 ' + x['出征据点']);
        // 目录要素13：败方原地解散，其他军团按连战或返程规则处理。
        if (x['去向'] && !/^无/.test(x['去向'])) p.push(s + '去向只写「无：…」，败方原地解散，现在是「' + x['去向'] + '」');
        // 推算的出发地离战场不超过 600 km；史载的照书；最近己方据点、同一武将原地出征（目录要素12）不限
        const from = coords[x['出征据点']], why = e['依据']?.[s + '出征据点'] ?? e['依据']?.['出征据点'] ?? '';
        if (from && Number.isFinite(e['纬度']) && km(e['纬度'], e['经度'], ...from) > 600 && !/^史载/.test(why) && !/规则③|规则①|同一武将不解散军团/.test(why)) p.push(`${s}出征据点 ${x['出征据点']} 离战场超过 600 km，又不是史载`);
        if (x['出征据点'] && !places.has(x['出征据点'])) p.push(s + '出征据点不存在 ' + x['出征据点']);
    }
    for (const v of Object.values(e['依据'] || {})) if (/^待定/.test(v)) { p.push('依据还有待定'); break; }
    const tr = e.战后易主;
    if (tr?.据点 && timed(e)) {
        const before = ownership(tr.据点, start(e));
        if (before.owner !== tr.前) p.push('易主前：' + city(tr.据点) + ' 属 ' + before.text + '，事件写 ' + tr.前);
        // 独立比较年表，不能用已经叠加本场易主的结果证明本场正确。
        const lastYear = dateAtSlot(end(e)-1).year;
        const later = agenda.some(o => o.战后易主?.据点 === tr.据点 && end(o) > end(e) && dateAtSlot(end(o)-1).year === lastYear);
        const after = annualRow(tr.据点, dateAtSlot(seasonSlot(lastYear,0)+4).year)?.[1];
        if (!later && after !== tr.后) p.push('易主后：年表 ' + city(tr.据点) + ' 在 ' + yearText(lastYear) + '年后属 ' + (after || '无年表') + '，事件写 ' + tr.后);
    }
    if (siege && e.所在据点 && !e.依据?.攻城守方 && timed(e)) {
        const before = ownership(e.所在据点, start(e));
        if (before.owner !== e.守方.势力id) p.push('攻城守方：' + city(e.所在据点) + ' 属 ' + before.text + '，守方是 ' + e.守方.势力id + '（叛乱据城、或一带里另一座城的，在依据里写明）');
    }
    return p;
}

function report(key, events, issues) {
    const counts = {基础:0,出征异主:0,无法核验:0};
    let bad = 0;
    for (const e of events) {
        const base = checkFields(e);
        const findings = issues.get(e) ?? [];
        if (base.length || findings.some(f => !f.type.endsWith('提醒'))) bad++;
        if (base.length) {
            counts.基础 += base.length;
            console.log(eventText(e),sides.map(k=>leader(e,k)).join(' / '),'[基础]',base.join('；'));
        }
        for (const f of findings) {
            counts[f.type]++;
            console.log(eventText(e),'[' + f.type + ']',f.message);
        }
    }
    console.log(key + ' 分项：' + Object.entries(counts).map(([k,v])=>k+' '+v).join('，') + '（提醒不计错）');
    console.log(key + '：' + events.length + ' 场，全对 ' + (events.length-bad) + ' 场，有问题 ' + bad + ' 场');
}
