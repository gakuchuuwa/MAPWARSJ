// 只读诊断与年表修复预案生成工具（第一段中国块：前550—公元280，兼顾 checkTable 公元300边界）
// 用法：node tools/chronicle/plan-china-ownership-fixes.mjs
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
process.env.TSX_DISABLE_CACHE = '1';
await import('tsx/cjs');
await import('../sim-preload.mjs');

const require = createRequire(import.meta.url);

// 只在进程内载入修复前的 Git 版本，避免并行写入影响 285 段基准。--live 查当前表。
const baseline='26abd9b2d7c3ed4ae0546e163fc3cb8c84004388';
const live=process.argv.includes('--live');
if (!live) {
    const file='src/data/chronicle/ChronicleCityOwnership.ts';
    const source=execFileSync('git',['--no-optional-locks','show',baseline+':'+file],
        {cwd:fileURLToPath(new URL('../../',import.meta.url)),encoding:'utf8',maxBuffer:8*1024*1024});
    const data={};
    for (const line of source.split(/\r?\n/)) {
        const m=line.match(/^\s*['"]?(city_\w+)['"]?\s*:\s*(\[\[.*?\]\])/);
        if (m) data[m[1]]=JSON.parse(m[2].replaceAll("'",'"'));
    }
    const key=require.resolve('../../'+file);
    require.cache[key]={id:key,filename:key,loaded:true,exports:{CHRONICLE_CITY_OWNERSHIP:data}};
}
const { ownerAt, annualRow } = require('../../src/data/chronicle/WorldOwnership.ts');
const { worldWarRows, worldWarEvents, seasonSlot, dateAtSlot } = require('../../src/data/chronicle/WorldWarEvents.ts');
const { FACTION_SPAN: spans } = require('../../src/data/FactionLifeYears.ts');
const { FACTIONS } = require('../../src/data/factions.ts');
const { CITIES_V2 } = require('../../src/data/cities_v2.ts');
const { CITY_FOUNDED_YEAR } = require('../../src/data/cityFoundedYears.ts');
const { CHRONICLE_CITY_OWNERSHIP: table } = require('../../src/data/chronicle/ChronicleCityOwnership.ts');

const SEASONS = ['春', '夏', '秋', '冬'];
const cityMap = new Map(CITIES_V2.map(c => [c.id, c]));
const factionNames = new Map(FACTIONS.map(f => [f.id, f.name]));
const fname = id => (!id ? '未填' : id === 'panshu' ? '无主(panshu)' : `${factionNames.get(id) || id}(${id})`);
const cname = id => `${cityMap.get(id)?.name || id}(${id})`;

// 1. 事件涉及的 251 座据点（与 check-event-batch.mjs --table 完全同口径）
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

// 2. 中国范围据点（与 compare-territory.mjs 完全同口径 + 合并 eventCities）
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
const chinaScopeCities = CITIES_V2.filter(c =>
    eventCities.has(c.id) ||
    (c.lng >= 73 && c.lng <= 135.1 && c.lat >= 18 && c.lat < 54 &&
        ((regions.has(c.region) && !omit.has(c.name)) || extra.has(c.name)))
).sort((a, b) => a.id.localeCompare(b.id));

function ownershipStatus(id, slot) {
    const { year, season } = dateAtSlot(slot);
    const raw = ownerAt(id, year, season);
    const span = spans[raw];
    const reason = !span || raw === 'panshu' ? '' :
        year < span.start ? '未建立' : year > span.end ? '已灭亡' : '';
    return { year, season, raw, reason, span };
}

function nextTableEntryAfter(id, year) {
    const rows = table[id] || [];
    return rows.find(r => r[0] >= year);
}

// === A. 精确拆解 check-event-batch.mjs --table 的全部异常段（251 城，-550春..300冬） ===
const firstSlot = seasonSlot(-550, 0);
const stopSlot = seasonSlot(300, 3) + 1;
const tableSegments = [];
for (const id of [...eventCities].sort()) {
    const founded = CITY_FOUNDED_YEAR[id] ?? -9999;
    let seg = null;
    for (let s = firstSlot; s <= stopSlot; s++) {
        const cur = s < stopSlot ? ownershipStatus(id, s) : null;
        if (seg && (cur?.raw !== seg.raw || cur?.reason !== seg.reason)) {
            const dStart = dateAtSlot(seg.first);
            const dEnd = dateAtSlot(s - 1);
            const nextRow = nextTableEntryAfter(id, dEnd.year);
            tableSegments.push({
                cityId: id,
                founded,
                raw: seg.raw,
                reason: seg.reason,
                spanStart: seg.span.start,
                spanEnd: seg.span.end,
                firstSlot: seg.first,
                lastSlot: s - 1,
                startYear: dStart.year,
                entirelyBeforeFounded: dEnd.year < founded,
                partiallyBeforeFounded: dStart.year < founded && dEnd.year >= founded,
                nextFaction: nextRow ? nextRow[1] : null,
            });
            seg = null;
        }
        if (!seg && cur?.reason) seg = { ...cur, first: s };
    }
}

// 按死因政权聚类
const byFaction = new Map();
for (const seg of tableSegments) {
    const key = `${seg.raw}|${seg.reason}`;
    if (!byFaction.has(key)) {
        byFaction.set(key, {
            raw: seg.raw,
            reason: seg.reason,
            spanStart: seg.spanStart,
            spanEnd: seg.spanEnd,
            segments: [],
        });
    }
    byFaction.get(key).segments.push(seg);
}
const sortedClusters = [...byFaction.values()].sort((a, b) => b.segments.length - a.segments.length);


// B. 建城前只统计本段写入项；建城后并列史载年末与运行时逐季结果。
const scope = chinaScopeCities.map(c=>c.id);
const founded = id=>CITY_FOUNDED_YEAR[id];
const spring = y=>seasonSlot(y,0);
const year = s=>dateAtSlot(s).year;
const next = y=>year(spring(y)+4);
const stop280 = spring(281);
const shown = scope.filter(i=>founded(i)<=280);
const at = (i,y)=>(table[i]||[]).findLast(([t])=>t<=y);
const short = y=>y<0?'前'+(-y):String(y);
const row = r=>r?short(r[0])+' '+r[1]:'缺项';
const tally = (list,key)=>[...Map.groupBy(list,key)].sort((a,b)=>b[1].length-a[1].length);
const summary = (list,key,n=Infinity)=>tally(list,key).slice(0,n).map(([k,v])=>k+'×'+v.length).join('、')||'—';
const count = (list,test)=>list.filter(test).length;
const nCities = list=>new Set(list.map(x=>x.cityId)).size;
const when = s=>short(year(s))+SEASONS[dateAtSlot(s).season];
const period = (s,t)=>when(s)+'～'+when(t);
const blocks = (list,head,fn)=>{
    md.push('|'+head+'|','|'+head.split('|').map(()=>'---').join('|')+'|');
    for (const x of list) {
        const cells=fn(x);
        assert.equal(cells.length,head.split('|').length);
        md.push('|'+cells.map(v=>String(v).replaceAll('|','／').replaceAll('\n',' ')).join('|')+'|');
    }
    md.push('');
};
for(const i of scope) {
    assert(Number.isInteger(founded(i))&&founded(i)!==0,i);
    assert((!table[i]&&founded(i)>280)||(table[i]?.length&&table[i].every(([y],j)=>y&&(!j||table[i][j-1][0]<=y))),i+' 缺表或乱序');
}
const before = i=>(table[i]||[]).filter(([y])=>y>=-550&&y<=280&&y<founded(i));
const pre = scope.filter(i=>before(i).length);
const preRows = pre.flatMap(before);
const preAll = scope.flatMap(i=>(table[i]||[]).filter(([y])=>y<founded(i)));
const gaps=[], liveGaps=[], extraBad=[];
function collect(list,id,s,f,why) {
    if (!why) return;
    const last=list.at(-1);
    if (last?.cityId===id&&last.raw===f&&last.reason===why&&last.lastSlot===s-1) last.lastSlot=s;
    else list.push({cityId:id,raw:f,reason:why,firstSlot:s,lastSlot:s});
}
const missing = f=>f==='panshu'?'无主':!f?'缺项':'';
for (const id of shown) {
    for(let s=Math.max(firstSlot,spring(founded(id)));s<stop280;s++) {
        const c=ownershipStatus(id,s);
        const f=at(id,c.year)?.[1];
        collect(gaps,id,s,f,missing(f));
        collect(liveGaps,id,s,c.raw,missing(c.raw));
        if (!eventCities.has(id)) collect(extraBad,id,s,c.raw,c.reason);
    }
}
const bad=[...tableSegments,...extraBad];
const phase = x=>x.entirelyBeforeFounded?'全在建前':x.partiallyBeforeFounded?'跨建城':'已建';
const visible = x=>Math.max(x.firstSlot,spring(founded(x.cityId)))<=Math.min(x.lastSlot,stop280-1);
const pane = x=>period(x.firstSlot,x.lastSlot);
const rawGaps=gaps.filter(x=>x.raw==='panshu');
const livePanshu=liveGaps.filter(x=>x.raw==='panshu');

// C. 逐批核对原 JSON 与运行时快照，独立读年表，不能用本场战果证明本场正确。
const directory = new URL('../../剧本模式/01_事件与故事/',import.meta.url);
const read = url=>fs.readFileSync(url,'utf8').replace(/^\uFEFF/,'');
const batches=fs.readdirSync(directory).filter(f=>/^事件表_中国_第.*批_.*\.json$/.test(f)).sort()
    .map(f=>({name:f.split('_')[2],events:JSON.parse(read(new URL(f,directory))).事件}));
assert.deepEqual(batches.flatMap(b=>b.events),worldWarRows,'扫描期间事件有变动');
assert.equal(new Set(worldWarRows.map(e=>e.事件ID)).size,worldWarRows.length);
batches.sort((a,b)=>'一二三四五'.indexOf(a.name[1])-'一二三四五'.indexOf(b.name[1]));
const registered=e=>['登记','拆出'].includes(e.登记结论);
const events=worldWarRows.filter(registered);
const eligible=new Set(worldWarEvents.map(e=>e.id));
const refs=new Map();
for (const e of events) {
    const ids=new Set([e.所在据点,e.战后易主?.据点]);
    for(const k of ['攻方','守方']) {
        ids.add(e[k]?.出征据点);
        ids.add(e[k]?.去向);
        for(const p of e[k]?.途经??[]) ids.add(p.据点id);
    }
    for(const i of ids) if(cityMap.has(i)&&e.年<founded(i)) {
        if(!refs.has(i)) refs.set(i,[]);
        refs.get(i).push(e);
    }
}
const tx=events.filter(e=>e.战后易主).map(e=>{
    const {据点:id,前:from,后:to}=e.战后易主;
    const k=SEASONS.indexOf(e.季);
    assert(cityMap.has(id)&&to&&eligible.has(e.事件ID)&&k>=0&&Number.isInteger(e.时长月)&&e.时长月>0,e.事件ID);
    const start=seasonSlot(e.年,k), stop=start+Math.ceil(e.时长月/3), y=year(stop-1);
    return {e,id,from,to,start,stop,y};
}).sort((a,b)=>a.stop-b.stop||a.start-b.start);
assert.equal(tx.length,worldWarEvents.filter(e=>e.transfer).length);
for(const t of tx) {
    const {id,from,to,start,stop,y}=t;
    const c=ownershipStatus(id,start);
    t.before=c.reason?'panshu':c.raw;
    t.after=ownershipStatus(id,stop).raw;
    t.annual=annualRow(id,next(y));
    t.later=tx.find(o=>o.id===id&&o.stop>stop);
    t.same=t.later?.y===y;
    t.status=t.same?'同年再易主':t.annual?.[1]===to?'匹配':at(id,next(y))?.[1]===to?'迟一年':'不符';
    // 查至同城下一场结算或 300 年冬，列首次接管战果的异主项。
    const until=Math.min(t.later?.stop??stopSlot,stopSlot);
    t.change=table[id].find(([a,f])=>spring(next(a))>stop&&spring(next(a))<until&&f!==to);
    t.reverse=t.change?.[1]===from;
    t.pre=from!==t.before;
    t.post=to!==t.after;
    t.old=at(id,t.e.年)?.[1]!==to&&ownerAt(id,next(t.e.年),0)!==to;
}
const issues=tx.filter(t=>t.pre||t.post||(!t.same&&t.annual?.[1]!==t.to));

const currentStats = {
    table:tableSegments.length, extra:extraBad.length, pre:preRows.length, preCities:pre.length,
    raw:rawGaps.length, actual:livePanshu.length, absent:liveGaps.length-livePanshu.length,
    events:issues.map(t=>t.e.事件ID+' '+t.status+' 战前 '+t.before+'→结算 '+t.after),
    cityRows:Object.fromEntries(scope.map(i=>[i,table[i].filter(([y])=>y<=300)])),
    remaining:[...tableSegments,...extraBad,...liveGaps].map(x=>[cname(x.cityId),pane(x),x.reason,x.raw??'缺项'])
};
if (live && process.argv.includes('--json')) {
    fs.writeFileSync(1,JSON.stringify(currentStats));
    process.exit(0);
}
// 单独进程使模块缓存与战果状态互不影响，子进程只向标准输出返回当前检查结果。
const current=live?currentStats:JSON.parse(execFileSync(process.execPath,
    [fileURLToPath(import.meta.url),'--live','--json'],{encoding:'utf8',maxBuffer:8*1024*1024}));
const preDelta=i=>{
    const original=before(i).map(row);
    const now=current.cityRows[i].filter(([y])=>y>=-550&&y<=280&&y<founded(i)).map(row);
    const plus=now.filter(r=>!original.includes(r)).map(r=>'加 '+r);
    const minus=original.filter(r=>!now.includes(r)).map(r=>'减 '+r);
    return [...plus,...minus].join('、')||'—';
};
const currentRows=x=>{
    const a=current.cityRows[x.cityId];
    const r=a.findLast(([y])=>y<year(x.firstSlot)||y===-550);
    const changes=a.filter(([y])=>y>=year(x.firstSlot)&&y<year(x.lastSlot)&&y!==-550);
    return [row(r),...changes.map(row)].join(' → ');
};
// D. 只读现有报告和差异，不加载取色脚本。首位票来自年表本身，不能当独立史证。
const mapURL=f=>new URL('../../docs/AGENTS/疆域取色比对_第一段中国/'+f,import.meta.url);
const report=fs.existsSync(mapURL('报告.md'))?read(mapURL('报告.md')):'';
const csv=f=>read(mapURL(f)).trimEnd().split(/\r?\n/).slice(1).map(line=>
    [...line.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g)].map(m=>m[1].replaceAll('""','"')));
const diffs=[];
if(report) {
    const scopeCsv=csv('据点范围.csv');
    assert.deepEqual(new Set([...scopeCsv.map(c=>c[1]),...eventCities]),new Set(scope));
    for(const c of csv('不一致.csv')) {
        assert.equal(c.length,15);
        const [votes,total]=c[6].split('/').map(Number);
        const y=Number(c[0]), id=c[9], f=c[10], to=c[11];
        const match=at(id,y)?.[1]===f&&founded(id)<=y;
        const strong=!!(match&&y===Number(c[7])&&!c[13]&&votes>=5&&votes/total>=0.8&&
            spans[to]?.start<=y&&y<=spans[to]?.end);
        const overlap=list=>list.some(x=>x.cityId===id&&x.raw===f&&x.firstSlot<=spring(y)+3&&x.lastSlot>=spring(y));
        diffs.push({id,y,f,to,match,strong,dead:overlap(bad),blank:overlap(rawGaps),event:eventCities.has(id)});
    }
    assert.equal(diffs.length,Number(report.match(/不一致 (\d+)/)?.[1]),'取色报告与 CSV 不完整或版本不同');
}
const strong=diffs.filter(x=>x.strong);
const hints=x=>summary(strong.filter(d=>d.id===x.cityId&&d.f===x.raw&&d.y>=year(x.firstSlot)&&d.y<=year(x.lastSlot)),d=>d.to,3);

// 按“缺口首年”给出交接预案。带核字的分支只给取证方向，不凭存续窗口编造控制权。
const rules=new Map();
function rule(ids,kind,text) {
    for(const f of ids.split(' ')) rules.set(f,{kind,text});
}
rule('qin','秦末分封','前206 断秦。查《史记·项羽本纪》《高祖本纪》分封与收复；关中核雍、塞、翟，关东核各国，北塞另核匈奴。前202 后仍空者核汉及封国，不能把后项 han_d 一律前推。');
rule('dixiang','新末分治','23 断新。24 起按郡核 gengshi、王郎、刘永、成家、隗嚣、河西及当地归附；25 后再核刘秀。后项只提供去向。');
rule('jin','三家分晋','核本城后项 zhao／wei／han，确认三家辖地后把迟一年的交接移至前376，前375 春生效。');
rule('guanzhong_jun baibo xiliangjun','汉末过渡','平定地核 han_d 至 220，曹控区 [220,caowei]，有当地割据先分段。不能把 220 才建立的曹魏前推到 216。');
rule('yizhou_mu','益州交接','刘备实控区 [214,liubei_jun]、[220,shu]；南中核地方归附及 223 前后叛离，保留后续战果。');
rule('shu','蜀魏晋两次交接','对照成都年表，核魏接管后补 [263,caowei]、[265,xijin]，覆盖至下个有效交接，勿直接提前西晋。');
rule('yan_luwan','燕地交接','核燕地归汉及封国。卢绾个人奔匈奴不能证明燕地归匈奴，按当前 end 前194 衔接。');
rule('nan_xiongnu xiongnu wuhuan xianlingqiang','边郡分治','按郡核汉辖、部落迁徙、鲜卑或羌部接管，跨 220 另核魏，不能把部众归附等同于整城易手。');
rule('dai_chenyu','代地间隔','前204 后先核汉、赵，陈豨起年为前201，不能直接把下项提前到前203。');
rule('zhou','周地错挂','按彭城、虞城等本地辖境回查旧周条目，分核楚魏，不能按周亡直接涂秦。');
rule('shache','西域待证','100 为估计终年。核《后汉书·西域传》当地王统，伊逻卢优先核龟兹，不能提前数百年挂唐。');
rule('lvlin','绿林与更始','区分 lvlin 与 gengshi，25 后按当地接管核 han_d、赤眉或荆州割据。');
rule('qi chuguo','秦末复国','按当前存续含复国期，核灭齐、楚末战果和汉封国，不能按战国同名政权亡年统一切秦。');
rule('ouyue minyue yelang luoyue wiman_joseon qiong','地方并入','核汉置郡、迁徙与实控日期，确认后用 han_d，勿把迁空和郡治建立混作同日。');
const direct={
    yan:'qin',han:'qin',wu:'yue',jiangqi:'qi',yun:'jin',gongsun_d:'caowei',xiye:'yuchi',
    shuoning:'han_d',qi_zhangbu:'han_d',yan_pengchong:'han_d',chimei:'han_d',
    liuyong_liang:'han_d',chengjia:'han_d',dou_hexi:'han_d',dai_chenxi:'han_d'
};
for(const [f,to] of Object.entries(direct)) {
    const y=spans[f].end;
    rule(f,'亡后交接','核同城接收范围；若后项同向且无中间战事，改为 ['+y+','+to+']，'+short(next(y))+' 春接管。异向另核。');
}
const policy=x=>x.reason==='未建立'?{kind:'提前挂旗',text:'回溯前主至建国，核查生效季。'}:
    rules.get(x.raw)??{kind:'待核',text:'核当地接手方。'};
const mapNext=x=>nextTableEntryAfter(x.cityId,year(x.lastSlot));
function action(x){
    if(x.entirelyBeforeFounded) return refs.has(x.cityId)?'先核建年与事件':'重建首项后清建前';
    const start=Math.max(x.firstSlot,spring(founded(x.cityId)));
    const y=year(start), prefix=x.partiallyBeforeFounded?'从建年 '+short(y)+' 核首主，':'';
    const to=direct[x.raw]??(x.raw==='jin'?mapNext(x)?.[1]:null);
    if(to&&mapNext(x)?.[1]===to&&spans[to]?.start<=y&&spans[to].end>=year(x.lastSlot))
        return prefix+'核 ['+x.spanEnd+','+to+']';
    if(x.raw==='qin'&&y>=-202) return prefix+'核汉及当地封国';
    return prefix+policy(x).kind;
}
const candidates = {
    '沈阳':'yan','狄道':'qin','滇池':'dianguo','盘橐':'shule','渠莎':'shache','固玛':'pishan',
    '叶城':'xiye','伊逻卢':'qiuci','握瑟德':'gumo','无终':'wuzhong','华氏城':'mojietuo',
    '清远':'qin','黟寨':'qin'
};
for(const name of '媪围 海门 横浦关 鸡鹿塞 临戎 庐陵 邛都 上禄 宛温 汶山城 武都 阴平 越嶲 允吾 长泽 祖厉'.split(' ')) candidates[name]='han_d';
const leads={
    成都:'《牧誓》有蜀，但 gushu 起前400，先核早蜀实体',
    穹窿银:'象雄起前400，不能覆盖前500 起全段',
    花山:'骆越起前300，早段另查',
    钟离:'核钟离国及楚筑城，缺早期政权映射',
    且兰:'核且兰国与夜郎关系',
    广南:'句町存续止于 9 年，查后续郡县及当地王统',
    头曼城:'赵长城与匈奴控制须分时',
    巴彦乌拉:'东胡故地不足以推出全段控制',
    偏刀水:'汉代地名可见，控制方待查',
    巴里坤:'查蒲类与伊吾管辖',
    淖毛湖:'核伊吾屯戍变动',
    五峰燧:'核河西烽燧与魏接管时间',
    乌贪訾离:'核车师诸部',
    公主堡:'传说不足定主，查朅盘陀',
    石头城:'查蒲犁与朅盘陀',
    阿什库尔:'核汉戍所年代与持续时间',
    损中:'建年注释无属主，查西域地方国'
};
function review(x) {
    const name=cityMap.get(x.cityId).name, f=candidates[name];
    if(f) return '疑漏填，首段核 '+f+'（至多到 '+short(Math.min(year(x.lastSlot),spans[f].end))+'）';
    return (['成都','穹窿银','花山','钟离','且兰'].includes(name)?'实体或年代冲突，':'边地待证，')+(leads[name]||'核地方史料');
}
const md=[];
const add=(...lines)=>md.push(...lines,'');
const geoCount=chinaScopeCities.filter(c=>c.lng>=73&&c.lng<=135.1&&c.lat>=18&&c.lat<54&&
    ((regions.has(c.region)&&!omit.has(c.name))||extra.has(c.name)));
const geoIds=new Set(geoCount.map(c=>c.id));
const extended=scope.filter(i=>!geoIds.has(i));
const reverse=tx.filter(t=>t.reverse);
const timeline=tableSegments.filter(visible);
const edge=tableSegments.filter(x=>x.lastSlot>=stop280);
add('# 第一段中国据点年表修复预案 · 2026-12-13',
    '', '运行 `node tools/chronicle/plan-china-ownership-fixes.mjs` 只更新本报告。'+(live?'本次读取工作区年表。':'本次锁定修复前年表快照 '+baseline+'（并行修改期间保留原始基准），其他输入取工作区。传 --live 可按现表重新生成。')+'依据《总计划》第二节第 3 条，归属仅据战果、亡后接管、有出处的和平转移。下列候选须核属地，不能凭多数色写库。',
    '', '## 一、范围与处理顺序','',
    '- 原检查器口径为全部 '+worldWarRows.length+' 行的所在城、易主城、双方出发、去向及途经城，含未登记行。前550春至300冬共 **'+eventCities.size+' 城，异常 '+nCities(tableSegments)+' 城、'+tableSegments.length+' 段**。已灭亡 '+count(tableSegments,x=>x.reason==='已灭亡')+'，未建立 '+count(tableSegments,x=>x.reason==='未建立')+'。按原主和原因连续季合段，不滤建年。',
    '- '+summary(tableSegments,phase)+'。与本段建成后相交 '+timeline.length+' 段，另有事件城外 '+extraBad.length+' 段，共 '+(timeline.length+extraBad.length)+' 段。延伸到 281—300 的原段为 '+edge.map(x=>cname(x.cityId)+' '+pane(x)+'（建于'+short(x.founded)+'）').join('、')+'。',
    '- 取色范围 '+geoCount.length+' 城，加入事件独有 '+extended.length+' 城后共 '+scope.length+' 城，280 年底已建 '+shown.length+' 城。范围外补入 '+extended.map(cname).join('、')+'。这些跨境点仅按事件纳入。',
    '- 建前冗余候选 '+pre.length+' 城 '+preRows.length+' 项。建后年末 panshu '+nCities(rawGaps)+' 城 '+rawGaps.length+' 段，逐季实际 panshu '+nCities(livePanshu)+' 城 '+livePanshu.length+' 段。五批 '+events.length+' 场中 '+tx.length+' 场易主，战前、结算或独立年表冲突 '+issues.length+' 场。',
    '', '1. 先锁定第六节的易主与第四节的建年前事件，复核建城年。先补首主，再清建前项。年表 [Y,f] 通常次春生效，开局首项例外。仅删旧项会使部分城在建城当年缺基线，需先确定首项当年生效方案。事件即使早于建年也可能持续生效。',
    '2. 先处理同向接管与蜀魏晋两次交接，再拆秦末、新末、汉末等多方争地。按城合并修订，保留后续有效战果。最后逐条核边地、跨境及 281—300 尾段。',
    '3. 复验 `node tools/chronicle/check-event-batch.mjs --table` 及 `--all`，再跑本工具。须同时核无主、缺项、建年前事件及额外范围。仅把旧旗删成空值也能躲过 --table。');
if(!live) {
    add('### 并行修复后的工作区复验','',
        '**下文二至七节均为修复前基准。请先看此处复验，避免重复修改。** 当前列按同一组事件与建年数据另起进程读取工作区。二、三节末列给出原异常区间内当前生效的年表项（不叠加事件）。无色清零仍需查首主、史源和事件。',
        '', '工作区易主冲突 '+(current.events.join('、')||'无')+'。');
    blocks([['事件城存续异常段','table'],['其他已建城存续异常段','extra'],['建前有记录的城','preCities'],
        ['本段建前条目','pre'],['年末无主段','raw'],['实际无主段','actual'],['实际缺项段','absent']],
        '核查项|基准|工作区',([title,key])=>[title,currentStats[key],current[key]]);
    if(current.remaining.length) {
        add('#### 工作区仍需复核的逐季区间');
        blocks(current.remaining,'据点|季段|原因|原主',r=>r);
    }
}
add('## 二、事件城异常根因与规则','',
    '现用 FactionLifeYears 的起止年均含当年。han_d 现覆盖前209—220，不能据此区分两汉。按当前年表检查以下示例，零命中者不改。',
    '', ['dongjin','han_d','jiangdong','liubei_jun','caowei','shu','wei','gengshi','lvlin'].map(f=>f+' '+count(tableSegments,x=>x.raw===f)+' 段').join('，')+'。东晋始于 317，不能在 265 代魏。曹魏存续上限与西晋起年重叠不意味着各地自动易主。');
blocks(tally(tableSegments,x=>policy(x).kind),'根因|段数|本段建后相交|原主分布',([k,v])=>[k,v.length,count(v,visible),summary(v,x=>x.raw)]);
blocks(sortedClusters,'原主与原因|存续|段数|建后相交|下条记录分布（非结论）|交接规则',c=>[
    fname(c.raw)+' '+c.reason,short(c.spanStart)+'～'+short(c.spanEnd),c.segments.length,count(c.segments,visible),
    summary(c.segments,x=>x.nextFaction),policy(c).text]);
add('### 逐段定位','', '正数为公元年。写入项以史载年列出，异常按实际生效季列出。全在建前者先核建年，不给尚未建成的据点补旗。后项可能晚数百年。图证列为第七节严格筛选后同城同段的城年数。');
for(const c of sortedClusters) {
    add('#### '+fname(c.raw)+' · '+c.reason+' '+c.segments.length+' 段');
    blocks(c.segments,'据点|异常季段|建年及位置|起点年表项|下项|动作|图证|工作区项',x=>[
        cname(x.cityId),pane(x),short(x.founded)+' '+phase(x),row(annualRow(x.cityId,x.startYear)),row(mapNext(x)),action(x),hints(x),currentRows(x)]);
}
add('## 三、事件城以外已建据点的额外异常','',nCities(extraBad)+' 城 '+extraBad.length+' 段，已裁至建年和 280 冬，不计入第二节。');
blocks(extraBad,'据点|异常季段|异常主|下项|交接规则|图证|工作区项',x=>[cname(x.cityId),pane(x),x.raw+' '+x.reason,row(mapNext(x)),policy(x).text,hints(x),currentRows(x)]);

add('## 四、建城年与年表首项全表','',
    '首项对建年 '+summary(scope,i=>table[i][0][0]<founded(i)?'早':table[i][0][0]===founded(i)?'同年':'晚')+'。前550—280 内建前项 '+preRows.length+' 条，其中 panshu '+count(preRows,r=>r[1]==='panshu')+' 条；仅统计本段已建城为 '+count(pre,i=>founded(i)<=280)+' 城 '+pre.filter(i=>founded(i)<=280).flatMap(before).length+' 条。若连后世记录一起看，建前共 '+preAll.length+' 条。后世项不纳入本次改动。',
    '', '登记及拆出中 '+new Set([...refs.values()].flat()).size+' 场引用了 '+refs.size+' 座开战当年尚未建成的城，以下列出编号。含途经、去向，属于核年线索。起点取建年与前550之较晚者，280 后建者以「段外」标记。');
blocks(scope,'据点|建年|首项|起点年末／春季实主|本段建前数|本段建前全部条目|建前引用|工作区建前差异',i=>[
    cname(i),short(founded(i)),row(table[i][0]),founded(i)>280?'段外':row(at(i,Math.max(-550,founded(i))))+'／'+(ownerAt(i,Math.max(-550,founded(i)),0)||'缺项'),
    before(i).length,before(i).map(row).join('、')||'—',refs.get(i)?.map(e=>e.事件ID).join('、')||'—',preDelta(i)]);
add('## 五、建城后无主与缺项','',
    '年末取本年及以前最后一项，逐季取 ownerAt 原值。均从 max(前550, 建年) 到 280 冬，跨纪元跳过 0 年。无主只计明确的 panshu，缺项另计，亡国过滤造成的无色另见二、三节。',
    '', '年末折合 '+rawGaps.reduce((n,x)=>n+(x.lastSlot-x.firstSlot+1)/4,0)+' 城年，缺项 '+(gaps.length-rawGaps.length)+' 段。逐季无主 '+livePanshu.length+' 段，缺项 '+(liveGaps.length-livePanshu.length)+' 段。年末初判 '+summary(rawGaps,x=>review(x).split('，')[0])+'。按 cityFoundedYears 注释与存续表给出首段线索，跨朝代须再分段。边地待证表示现有项目材料不足，不能证明历史上没有政权。',
    '', '### 年表年末全量');
blocks(gaps,'据点|建年|年末区间|状态|写入项|后项|初判|图证',x=>[
    cname(x.cityId),short(founded(x.cityId)),short(year(x.firstSlot))+'～'+short(year(x.lastSlot)),x.reason,
    row(at(x.cityId,year(x.firstSlot))),row(table[x.cityId].find(([y])=>y>year(x.lastSlot))),review(x),hints(x)]);
add('### 实际逐季全量','', '若建城春季无主、当年已有实主条目，优先检查首项延迟，勿误判为整年漏写。');
blocks(liveGaps,'据点|事件城|建年|实际季段|状态|首季年表基线|同年末所记',x=>[
    cname(x.cityId),eventCities.has(x.cityId)?'是':'否',short(founded(x.cityId)),pane(x),x.reason,
    row(annualRow(x.cityId,year(x.firstSlot))),row(at(x.cityId,year(x.firstSlot)))]);
add('## 六、五批战后易主交叉核验','',
    '按开战季加时长求结算季，末战年 Y 取结算前一季所在年。战前按存续过滤，结算读 ownerAt，独立年表读 annualRow(城,Y 的次年)，与 checkFields 同口径。同城同末战年按最后一次结算核年末。另列 Y+1 年末及首次后续异主项，追到下一次同城结算前或 300 冬。后续回到原主须核史，不能自动判错。',
    '', '战前不符 '+count(tx,t=>t.pre)+'，结算不符 '+count(tx,t=>t.post)+'，独立年表 '+summary(tx,t=>t.status)+'。开战早于建年 '+count(tx,t=>t.e.年<founded(t.id))+' 场。后续首次异主回到战前方 '+reverse.length+' 场。');
blocks(batches,'批次|全行|登记及拆出|易主|未写易主',b=>{
    const a=b.events.filter(registered), n=count(a,e=>e.战后易主);
    return [b.name,b.events.length,a.length,n,a.length-n];
});
add('### 容易误报的场次','', '若只看开战年末和紧接着的春季，下列 '+count(tx,t=>t.old)+' 场会被标为未保持。');
blocks(tx.filter(t=>t.old),'事件|开战|结算|原因|独立年表',t=>[
    t.e.事件ID+' '+t.e.名称,when(t.start),when(t.stop),t.same?'同年后有 '+t.later.e.事件ID:'跨年，末战年 '+short(t.y),row(t.annual)+' '+t.status]);
add('### 逐场详情','', '后续项以写入年显示，次春生效。「回原主」只提示复核。「—」表示检查截止前没有不同归属的后续项。');
blocks(tx,'事件|开战→结算|城|事件前→后|战前／结算实主|开战年末／次年末|末战年 Y 及独立项|Y+1 年末|核验|首次后续异主项',t=>[
    t.e.事件ID+' '+t.e.名称,when(t.start)+'→'+when(t.stop),cname(t.id)+(t.e.年<founded(t.id)?' 建前':''),
    t.from+'→'+t.to,t.before+'／'+t.after,at(t.id,t.e.年)?.[1]+'／'+at(t.id,next(t.e.年))?.[1],
    short(t.y)+' 取 '+row(t.annual),at(t.id,next(t.y))?.[1]||'缺项',
    t.status+(t.pre?' 战前错':'')+(t.post?' 结算错':''),t.change?row(t.change)+(t.reverse?' 回原主':''):'—']);
add('## 七、疆域取色交叉印证');
if(report) {
    add('来源为[既有比对报告](疆域取色比对_第一段中国/报告.md)与同目录不一致.csv。未重跑取色。',
        '',report.split(/\r?\n/)[2],'', '原报告前 20 类如下。','',
        report.split(/\r?\n/).filter(l=>l.startsWith('|')).slice(0,22).join('\n'));
    const pair=d=>d.f+' → '+d.to;
    const linked=strong.filter(d=>d.dead||d.blank);
    add('### 同城同年筛选','',
        '排除借图、混色、推定方不在存续内、所选表与取色快照不同的记录。首位至少 5 票且占有效票至少 80% 才记为强线索。所选表或建年不符 '+count(diffs,d=>!d.match)+' 城年。强线索 '+strong.length+' 城年，交集 '+linked.length+' 城年。亡国异常按同一原主与实际季段相交，无主按年末相交。年末与次春存在一年错位。颜色由年表投票反推，不能独立证明归属；图上无色不作无主证据。');
    blocks(tally(linked,pair),'原主 → 图推|城年|事件城亡后|其他城亡后|年末无主|涉及城及命中年数',([key,v])=>[
        key,v.length,count(v,d=>d.dead&&d.event),count(v,d=>d.dead&&!d.event),count(v,d=>d.blank),summary(v,d=>cityMap.get(d.id).name)]);
    add('### 成片复核清单','', '同一方向至少三城在同一图年命中，且该城对该方向至少有两个独立同年图年支持。表中只列通过双重筛选的年份与城。');
    const zones=[];
    for(const [key,v] of tally(linked,pair)) {
        const multi=tally(v,d=>d.id).filter(([,a])=>a.length>=2).flatMap(([,a])=>a);
        const points=tally(multi,d=>d.y).filter(([,a])=>a.length>=3).flatMap(([,a])=>a);
        if(points.length) zones.push({key,points});
    }
    function intervals(list) {
        const runs=[];
        for(const y of [...new Set(list.map(d=>d.y))].sort((a,b)=>a-b)) {
            if(runs.length&&next(runs.at(-1)[1])===y) runs.at(-1)[1]=y;
            else runs.push([y,y]);
        }
        return runs.map(([a,b])=>a===b?short(a):short(a)+'～'+short(b)).join('、');
    }
    blocks(zones,'方向|城年|逐城实际命中年',z=>[z.key,z.points.length,tally(z.points,d=>d.id).map(([i,v])=>cname(i)+' '+intervals(v)).join('；')]);
    add('优先核汉置郡县的无主段、卢绾燕地和蜀亡后的巴蜀。蜀地即使后期密集指向西晋，仍须先补魏接管期。新末与秦末图推 han_d 只能做区域线索，项目现有同一 ID 跨两汉，不能据此跳过割据。');
} else add('未发现已完成的比对报告，未使用取色结果。');
add('---','数据依据为本次所选年表、建年注释、存续表、五批事件及既有取色报告。未把并行修订中的势力清单当作已定输入。规则给出可定位的改动和待核范围，不代表全部城的史源已逐一考订。');
if (!live) {
    assert.deepEqual([eventCities.size,tableSegments.length,nCities(tableSegments),events.length,tx.length],
        [251,285,179,381,74],'基准输入变化，核对事件、存续表或改用 --live');
}
const outPath=fileURLToPath(new URL('../../docs/AGENTS/年表修复预案_第一段中国_2026-12-13.md',import.meta.url));
fs.writeFileSync(outPath,md.join('\n'),'utf8');
console.log(outPath,md.slice(6,10),summary(tx,t=>t.status),'强线索',strong.length);
