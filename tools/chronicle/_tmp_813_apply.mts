import { readFileSync, writeFileSync } from 'node:fs';

const REMOVE = [
    'evt_0282', 'evt_0324', 'evt_0434', 'evt_0436', 'evt_0443',
    'evt_0444', 'evt_0459', 'evt_0610', 'evt_0614',
] as const;
const REMOVE_SET = new Set<string>(REMOVE);

const META: Record<string, { name: string; year: number }> = {
    evt_0282: { name: '济西之战', year: -284 },
    evt_0324: { name: '赵破匈奴雁门之战', year: -244 },
    evt_0434: { name: '奥罗斯科帕战役', year: -150 },
    evt_0436: { name: '埃克巴坦那战役', year: -148 },
    evt_0443: { name: '塞琉西亚战役', year: -141 },
    evt_0444: { name: '苏萨西原战役', year: -140 },
    evt_0459: { name: '单于王庭之战', year: -126 },
    evt_0610: { name: '莒县之战', year: 18 },
    evt_0614: { name: '成昌之战', year: 22 },
};

const SRC = '剧本模式/01_事件与故事/战争事件编年史_全二十四卷_前550至1870年_2526场纯史实引擎全库.json';
const CC = '剧本模式/99_GG任务与交付/CC定稿_九幕逐章表v3_2026-11-26.json';
const SPLIT = '剧本模式/99_GG任务与交付/主线61章切分表_按史实日期重排_2026-11-16.json';
const OWN = 'src/data/chronicle/ChronicleCityOwnership.ts';

// ── 源库：仅 0359 守方武将ID ──
const src = JSON.parse(readFileSync(SRC, 'utf8')) as { events: any[] };
const e359 = src.events.find((e) => e.事件ID === 'evt_0359');
if (!e359) throw new Error('缺 evt_0359');
const before359 = e359.守方武将ID;
e359.守方武将ID = 'xiou_qushuai';
for (const id of REMOVE) {
    if (!src.events.some((e) => e.事件ID === id)) throw new Error(`源库缺 ${id}，禁止继续`);
}
writeFileSync(SRC, `${JSON.stringify(src, null, 2)}\n`, 'utf8');
console.log('SRC 0359', before359, '→', e359.守方武将ID, 'keep9', REMOVE.every((id) => src.events.some((e) => e.事件ID === id)));

// ── CC ──
const cc = JSON.parse(readFileSync(CC, 'utf8')) as any;
cc.总场数 = 813;
cc.说明 = String(cc.说明 || '').replace(/822/g, '813') + '｜2026-11-28 第1–2幕净化 822→813（移出9场进支线池）';
const pool = cc['移出主线进支线池'] as any[];
for (const id of REMOVE) {
    if (!pool.some((x) => x.id === id)) {
        const m = META[id];
        pool.push({ id, name: m.name, year: m.year });
    }
}
const patchChapter = (no: number, eventsFilter: true, startYear?: number) => {
    const ch = cc.chapters.find((c: any) => c.章 === no);
    if (!ch) throw new Error(`缺章 ${no}`);
    ch.events = ch.events.filter((id: string) => !REMOVE_SET.has(id));
    ch.follow = (ch.follow || []).filter((f: any) => !REMOVE_SET.has(f.id));
    ch.场数 = ch.events.length;
    if (startYear != null) ch.起年 = startYear;
    return ch;
};
const c05 = patchChapter(5, true);
const c06 = patchChapter(6, true, -241);
const c08 = patchChapter(8, true);
const c09 = patchChapter(9, true, -129);
const c12 = patchChapter(12, true);
if (c05.场数 !== 15 || c06.场数 !== 16 || c08.场数 !== 15 || c09.场数 !== 14 || c12.场数 !== 15) {
    throw new Error(`场数不符 C05=${c05.场数} C06=${c06.场数} C08=${c08.场数} C09=${c09.场数} C12=${c12.场数}`);
}
writeFileSync(CC, `${JSON.stringify(cc, null, 1)}\n`, 'utf8');
console.log('CC', {
    total: cc.总场数,
    C05: c05.场数,
    C06: [c06.场数, c06.起年],
    C08: c08.场数,
    C09: [c09.场数, c09.起年],
    C12: c12.场数,
    pool9: REMOVE.filter((id) => pool.some((x) => x.id === id)).length,
});

// ── SPLIT ──
const split = JSON.parse(readFileSync(SPLIT, 'utf8')) as any;
split.总场数 = 813;
split.说明 = String(split.说明 || '').replace(/822/g, '813') + '｜2026-11-28 第1–2幕净化 822→813';
for (const no of [5, 6, 8, 9, 12]) {
    const ch = split.chapters.find((c: any) => c.章 === no);
    const srcCh = cc.chapters.find((c: any) => c.章 === no);
    ch.events = [...srcCh.events];
    ch.场数 = srcCh.场数;
    if (srcCh.起年 != null) ch.起年 = srcCh.起年;
}
split.order = split.order.filter((id: string) => !REMOVE_SET.has(id));
if (split.order.length !== 813) throw new Error(`order=${split.order.length}`);
writeFileSync(SPLIT, `${JSON.stringify(split, null, 2)}\n`, 'utf8');
console.log('SPLIT', split.总场数, split.order.length);

// ── Ownership ──
let own = readFileSync(OWN, 'utf8');
if (!own.includes("city_yalishanda:") || !own.includes("city_brundisium:")) throw new Error('ownership missing cities');
own = own.replace(
    /(city_yalishanda:\s*\[[^\]]*?)\[-30,\s*'luoma_diguo'\]/,
    "$1[-27, 'luoma_diguo']",
);
// brundisium: delete [-31,'luoma_diguo'] only (keep existing -27)
own = own.replace(
    /(city_brundisium:\s*\[[^\]]*?)\[-31,\s*'luoma_diguo'\],\s*/,
    '$1',
);
if (own.includes("city_yalishanda:") && /city_yalishanda:[^\n]*\[-30,\s*'luoma_diguo'\]/.test(own)) {
    throw new Error('yalishanda -30 still present');
}
if (/city_brundisium:[^\n]*\[-31,\s*'luoma_diguo'\]/.test(own)) {
    throw new Error('brundisium -31 still present');
}
const brCount = (own.match(/city_brundisium:[^\n]*/) || [''])[0].match(/\[-27,\s*'luoma_diguo'\]/g)?.length ?? 0;
if (brCount !== 1) throw new Error(`brundisium -27 count=${brCount}`);
writeFileSync(OWN, own, 'utf8');
console.log('OWN yalishanda/brundisium patched', { brCount });
