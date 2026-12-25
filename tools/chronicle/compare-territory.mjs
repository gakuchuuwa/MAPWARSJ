// node tools/chronicle/compare-territory.mjs [--trial]  只读项目数据，按图逐张处理。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import sharp from 'sharp';
import 'tsx/cjs';
import '../sim-preload.mjs';

const require = createRequire(import.meta.url);
const { CITIES_V2 } = require('../../src/data/cities_v2.ts');
const { CITY_FOUNDED_YEAR } = require('../../src/data/cityFoundedYears.ts');
const { FACTIONS } = require('../../src/data/factions.ts');
const { CHRONICLE_CITY_OWNERSHIP: table } = require('../../src/data/chronicle/ChronicleCityOwnership.ts');
const trial = process.argv.includes('--trial');
const root = process.env.TERRITORY_MAPS || 'C:/中国历史地图版本三';
const output = fileURLToPath(new URL('../../docs/AGENTS/疆域取色比对_' + (trial ? '试跑' : '第一段中国') + '/', import.meta.url));
const names = new Map(FACTIONS.map(f => [f.id, f.name]));
const name = id => !id ? '年表缺项' : id === 'panshu' ? '无主' : names.get(id) || id;

// region 是文化字段。按现有库补入跨文化据点，排除周边国家，完整范围随报告输出。
const regions = new Set(('CENTRAL NORTH WEI SONG BASHU JIANGNAN MING HEXI TANGUT DALI NANZHAO NORTHEAST ' +
    'WESTERN WESTERN_FEUDAL WESTERN_IMPERIAL WESTERN_CASTLE TIBET TIBET_IMPERIAL TIBET_CASTLE YARLUNG MOHE MANCHU JURCHEN').split(' '));
const omit = new Set('首里 和平 素可泰 铁岭关 琅勃拉邦 老官屯 加德满都 廷布 列城 喀吉尔 连云堡 菩提营 休循 尼布楚 雅克萨 格尔必齐'.split(' '));
const extra = new Set(('国内城 乌骨城 平郭 安市城 澳门 牡丹社 盏达 额尔齐斯 斯姆哈纳 弓月城 孛罗营 独山营 弱水畔 ' +
    '牛川 昌州 全宁 商都 增山 鸡鹿塞 受降城 高台梁 上都 光禄城 盛乐 也迷里 福海 应昌 和博克 饶乐水 武川镇 兴和城 净州塞 咸平 美稷 撒儿都鲁 ' +
    '鹰娑川 归化城 固尔札 塔城 赛汉塔拉 头曼城 乌孙北塞 淖毛湖 集宁 表氏 删丹 俱轮泊 捕鱼儿海').split(' '));
const cities = CITIES_V2.filter(c => c.lng >= 73 && c.lng <= 135.1 && c.lat >= 18 && c.lat < 54 &&
    ((regions.has(c.region) && !omit.has(c.name)) || extra.has(c.name)))
    .sort((a,b) => a.name.localeCompare(b.name,'zh-CN') || a.id.localeCompare(b.id));

// 200.jpg 的城点（含郡治）和海岸地物，像素以左上角为原点。后组仅用于独立检验。
const fit = [
    ['敦煌',94.66,40.14,1716,715], ['大同',113.3,40.08,2487,717],
    ['洛阳',112.45,34.62,2454,950], ['彭城',117.18,34.27,2650,972],
    ['南郑',107.02,33.07,2231,1020], ['会稽',120.582,29.987,2775,1138],
    ['江阳',105.42,28.87,2153,1198], ['番禺',113.26,23.12,2473,1428],
    ['海南南端',109.5,18.2,2325,1624], ['青海湖中心',100.18,36.88,1942,860],
    ['成山头',122.7,37.4,2864,847], ['邯郸',114.49,36.61,2542,865]
];
const check = [
    ['张掖',100.45,38.93,1945,768], ['晋阳',112.55,37.87,2447,829],
    ['临淄',118.43,36.88,2708,865], ['合肥',117.23,31.82,2649,1066],
    ['长沙',112.97,28.19,2481,1203], ['江陵',112.18,30.35,2453,1127],
    ['常德',111.69,29.03,2418,1182], ['台湾南端',120.85,21.9,2785,1468],
    ['成都',104.07,30.57,2081,1124], ['襄平',123.17,41.27,2879,679]
];
const sum = xs => xs.reduce((a,b)=>a+b,0);
const mean = xs => sum(xs)/xs.length;
function axis(i) {
    const u = mean(fit.map(p=>p[i])), v = mean(fit.map(p=>p[i+2]));
    const slope = sum(fit.map(p=>(p[i]-u)*(p[i+2]-v))) / sum(fit.map(p=>(p[i]-u)**2));
    return { slope, at: t => v + (t-u)*slope };
}
const X = axis(1), Y = axis(2);
function residual([,lng,lat,x,y]) {
    return 111.2 * Math.hypot((X.at(lng)-x)/X.slope*Math.cos(lat*Math.PI/180),(Y.at(lat)-y)/Y.slope);
}
const ordinal = y => y > 0 ? y-1 : y;
const maps = [];
for (const folder of ['公元前','中国历史地图第三版']) {
    for (const file of fs.readdirSync(path.join(root,folder))) {
        const m = /^q?(\d+)(?:\.(\d+))?(?:\.(\d+))?/i.exec(file);
        if (!m || !/\.(jpg|png)$/i.test(file)) continue;
        // 此 PNG 图题是前209年；同年有正常单年图。
        const year = file === 'Q210年.png' ? -209 : Number(m[1])*(folder==='公元前'?-1:1);
        if (!year) continue;
        const rank = /\(2\)|年.png/.test(file) ? -1 : /^q0\d/.test(file) ? 30000 :
            !m[2] ? 20000 : Number(m[2])*100 + Number(m[3]||0) + (file.includes('下') ? 0.5 : 0);
        maps.push({year,rank,file,src:path.join(root,folder,file)});
    }
}
const years = trial ? [-260,200] : Array.from({length:831},(_,i)=>i-550).filter(Boolean);
const nearest = y => maps.reduce((a,b) => {
    const d = Math.abs(ordinal(b.year)-ordinal(y))-Math.abs(ordinal(a.year)-ordinal(y));
    return d<0 || (!d && (b.year<a.year || b.year===a.year && b.rank>a.rank)) ? b : a;
});

sharp.cache(false);
const W = 2400, H = 1400;
const points = cities.map(c => [Math.round(X.at(c.lng)*W/4000), Math.round(Y.at(c.lat)*H/2333)]);
const channels = [0,1,2];
const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const hex = rgb => '#' + Buffer.from(rgb.map(Math.round)).toString('hex');
async function samples(map) {
    const img = sharp(map.src);
    const {width,height} = await img.metadata();
    if (Math.abs(width/height-W/H)>.003 || width<W) throw Error('底图尺寸异常 '+map.file);
    const data = await img.resize(W,H,{fit:'fill'}).removeAlpha().toColourspace('srgb').raw().toBuffer();
    return points.map(([x,y]) => {
        const pixels = [];
        for(let dy=-5;dy<=5;dy++) for(let dx=-5;dx<=5;dx++) {
            if(dx*dx+dy*dy>25) continue;
            const i = ((y+dy)*W+x+dx)*3;
            pixels.push([data[i],data[i+1],data[i+2]]);
        }
        // 先剔除最暗的字、道路、阴影及最亮的标记，再取各通道中位数。
        pixels.sort((a,b)=>sum(a)-sum(b));
        const rgb = channels.map(k=>pixels.slice(20,74).map(p=>p[k]).sort((a,b)=>a-b)[27]);
        const max = Math.max(...rgb);
        const tone = rgb.map(v=>v*220/Math.max(max,1));
        return {rgb,tone,weak:pixels.filter(p=>distance(p,rgb)>60).length>32};
    });
}
// 以早期地图未涂色的西部地形作参照，避免把荒漠和雪山识别为政权。
const base = await samples(nearest(-553));
function groupColors(swatches) {
    const groups = [];
    for (const [i,s] of swatches.entries()) {
        const c = cities[i];
        if (Math.max(...s.rgb)<82 || (s.rgb[2]<110 && s.rgb[0]<32 && s.rgb[1]<65) || (c.lng<101 || c.lat>46) && distance(s.rgb,base[i].rgb)<24) continue;
        let best, min = 31;
        for(const g of groups) {
            const d = Math.hypot(distance(g.tone,s.tone),0.45*(g.light-Math.max(...s.rgb)));
            if(d<min){ min=d; best=g; }
        }
        if (!best) {
            best = {tone:s.tone,light:Math.max(...s.rgb),indices:[]};
            groups.push(best);
        }
        best.indices.push(i);
        best.light += (Math.max(...s.rgb)-best.light)/best.indices.length;
        best.tone = channels.map(k=>best.tone[k]+(s.tone[k]-best.tone[k])/best.indices.length);
        s.group = best;
    }
    return groups;
}
const rankVotes = votes => [...votes].sort((a,b)=>b[1]-a[1]);
function vote(groups,rows) {
    for(const g of groups) {
        const votes = new Map();
        for(const i of g.indices) {
            const {id,built} = rows[i];
            if (built && id && id!=='panshu') votes.set(id,(votes.get(id)||0)+1);
        }
        const ranked = rankVotes(votes);
        const [first,n] = ranked[0] || ['',0];
        const total = sum([...votes.values()]);
        g.id = n>=2 && n*2>total ? first : '';
        g.score = n+'/'+total;
        g.reason = ranked.map(([k,v])=>name(k)+'('+k+')×'+v).join('、') || '无有效票';
    }
}
fs.mkdirSync(output,{recursive:true});
function csv(file,header) {
    const fd = fs.openSync(path.join(output,file+'.csv'),'w');
    fs.writeSync(fd,'\uFEFF'+header+'\r\n');
    return {write(lines) {
        if(lines.length) fs.writeSync(fd,lines.map(line=>line.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n');
    },close(){fs.closeSync(fd);}};
}
const header = '年份,据点,年表写的,图上看到的,取色,归组色,首位票数/有效票,图年,图名,据点ID,年表ID,推定ID,建城年,局部混色,候选票';
const diff = csv('不一致',header), unknown = csv('未定色',header), early = csv('建城前差异及未定色',header);
const logs = csv('逐年选图','年份,图年,文件,相差年,已建,一致,异主,图上无色,未定色,建城前');
const scope = csv('据点范围','据点,ID,经度,纬度,建城年,缩图X,缩图Y');
scope.write(cities.map((c,i)=>[c.name,c.id,c.lng,c.lat,CITY_FOUNDED_YEAR[c.id],...points[i]]));
scope.close();
const counts = new Map(), totals = [0,0,0,0,0,0], used = new Set();
let current,swatches,groups, exact=0, gap=0;
for (const year of years) {
    const map = nearest(year);
    if (map!==current) {
        swatches = await samples(map);
        groups = groupColors(swatches);
        current = map;
        used.add(map.file);
    }
    const delta = Math.abs(ordinal(year)-ordinal(map.year));
    if (!delta) exact++;
    gap = Math.max(gap,delta);
    const rows = cities.map(c=>({
        id:table[c.id]?.findLast(r=>r[0]<=year)?.[1],
        built:CITY_FOUNDED_YEAR[c.id]<=year
    }));
    vote(groups,rows);
    const mismatches=[], unclassified=[], before=[];
    const stats = [0,0,0,0,0,0];
    for(const [i,c] of cities.entries()) {
        const {id,built} = rows[i], s=swatches[i], g=s.group;
        const seen = !g ? '图上无色' : g.id ? name(g.id) : '颜色未定';
        const line = [year,c.name,name(id),seen,hex(s.rgb),g && hex(g.tone),g?.score,map.year,map.file,c.id,id,g?.id,CITY_FOUNDED_YEAR[c.id],s.weak?'是':'',g?.reason];
        if (trial && (year<0?'长安 北京 晋阳 临淄 会稽':'许昌 邯郸 江陵 姑苏 番禺').split(' ').includes(c.name))
            console.log(line.slice(0,7).join(' '),points[i].join('/'));
        if(!built) {
            stats[5]++;
            if(!g || !g.id || g.id!==id) before.push(line);
            continue;
        }
        stats[0]++;
        if(g && !g.id){ stats[4]++; unclassified.push(line); continue; }
        if(g && g.id===id){ stats[1]++; continue; }
        stats[g?2:3]++;
        mismatches.push(line);
        const label = name(id)+(id?' ('+id+')':'')+' → '+seen+(g?' ('+g.id+')':'');
        counts.set(label,(counts.get(label)||0)+1);
    }
    stats.forEach((v,i)=>totals[i]+=v);
    logs.write([[year,map.year,map.file,delta,...stats]]);
    diff.write(mismatches);
    unknown.write(unclassified);
    early.write(before);
}
for(const out of [logs,diff,unknown,early]) out.close();
const [active,same,other,none,unresolved,unbuilt] = totals;
const errors = check.map(residual);
const report = [
    '# 疆域图取色比对 · '+(trial?'前260年与公元200年':'前550年至公元280年'),
    '',
    '已建据点共 '+active+' 城年，一致 '+same+'，**不一致 '+(other+none)+'**（推定异主 '+other+'，图上无色 '+none+'）。另有未定色 '+unresolved+'，建城前 '+unbuilt+' 城年。每年每城计一次，不代表独立事件数。',
    '',
    '先查 [不一致](不一致.csv) 中同年有图、非混色的异主行。[未定色](未定色.csv) 和 [建城前](建城前差异及未定色.csv) 不计入排名。无色也可能是底图暗、海岸或定位偏移，不能据此改作无主。',
    '',
    '## 不一致前 20 类','', '|年表 → 图上推定|城年|','|---|---:|',
    ...rankVotes(counts).slice(0,20).map(([key,n])=>'|'+key+'|'+n+'|'),
    '', '## 覆盖和判读','',
    '- [据点范围](据点范围.csv) 共 '+cities.length+' 处，按库内文化区及跨区点名单近似选取，边疆范围待核。每个坐标均取样。以史载年末最后一条不晚于该年的记录为准，不叠加事件和次年春生效逻辑。',
    '- [逐年选图](逐年选图.csv) 共 '+years.length+' 年，无公元零年。同年有图 '+exact+' 年，使用 '+used.size+' 张图，最远借图 '+gap+' 年。等距取较早年，同年优先 q 补零版、普通单年版、年内较晚分图。Q210年.png 题为前209年，按图题归年。其余按文件名，未逐张核图题。',
    '- 先缩至 2400×1400，取半径 5 像素圆内去暗去亮中位色。最高通道低于 82、近暗蓝海色 或西北部近似前553年底色记无色。归一化最高通道至 220，归一化 RGB 与 0.45 倍峰值亮度构成的距离小于 31 就近归组。偏离局部中位色超过 60 的像素超过 32 个，标混色。',
    '- 每年独立投票，已建且有归属的据点一城一票，无主不投。至少两票且严格过半才定名。颜色由年表反推，无法独立发现整片同错，近似色、异色同国、少数割据与跨年借图均须回看原图。',
    '', '## 定位误差','',
    '等距圆柱近似，左上为原点。4000×2333 图 x = '+X.slope.toFixed(4)+' × 经度 + ('+X.at(0).toFixed(3)+')，y = '+Y.slope.toFixed(4)+' × 纬度 + '+Y.at(0).toFixed(3)+'。其他尺寸按宽高等比换算。',
    '',
    '200.jpg 上 '+fit.length+' 点分轴最小二乘，另 '+check.length+' 个留出点平均误差 '+mean(errors).toFixed(1)+' km，最大 '+Math.max(...errors).toFixed(1)+' km。含原图标点与项目坐标差异，西域及东北远端为外推，不能把该误差当作全图上限。','',
    '|用途|地物|经度|纬度|原图 x|原图 y|偏差 km|','|---|---|---:|---:|---:|---:|---:|',
    ...[...fit,...check].map(p=>'|'+(fit.includes(p)?'拟合':'留出')+'|'+p.join('|')+'|'+residual(p).toFixed(1)+'|'),
    '', '复跑命令为 `node tools/chronicle/compare-territory.mjs'+(trial?' --trial':'')+'`。',''
];
fs.writeFileSync(path.join(output,'报告.md'),report.join('\n'));
console.log(report[2],report.find(l=>l.startsWith('200.jpg')),cities.length,used.size,gap);

