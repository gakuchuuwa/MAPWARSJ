/** 验收：战场事件编辑器落盘逻辑 —— 更新不洗表、新增只 +1、生成的代码能过解析 */
import { saveBattlefieldEvent, type BattlefieldEventDraft } from '../tools/battlefield-event-save';

const ROOT = process.cwd();

function countOf(text: string, decl: string): number {
    // 与实现同口径的粗计数：顶层 `    {` 开头的行
    const at = text.indexOf(decl);
    const open = text.indexOf('[', at);
    const body = text.slice(open);
    return (body.match(/\n    \{/g) ?? []).length;
}

const base: BattlefieldEventDraft = {
    bfId: 'bf_tuile', bfName: '推罗', bfNote: '推罗围城战战场（前332年）', bfBriefing: '',
    year: -332, season: 0, type: 'siege',
    title: '推罗围城战', eventTitle: '公元前332年 推罗围城战',
    description: '马其顿军全面胜利：亚历山大填海筑堤攻破推罗。',
    battleDescription: '亚历山大填堤直逼海岛石墙，攻破推罗要塞。',
    lat: 33.2709, lng: 35.1962,
    attackerFactionId: 'maqidun', attackerGeneralId: 'gen_alexander_great',
    attackerTroops: 35000, attackerSourceCityId: 'city_salonica',
    defenderFactionId: 'kanan', defenderGeneralId: 'kanan_azemier',
    defenderTroops: 10000, defenderSourceCityId: '', defenderCityId: 'city_tuile',
    result: 'attacker_win',
    marchWaypoints: ['city_tuile'],
    cityUpdates: [{ cityId: 'city_tuile', factionId: 'maqidun' }],
};

let pass = true;
const check = (label: string, ok: boolean, extra = '') => {
    console.log((ok ? '✅ ' : '❌ ') + label + (extra ? '  ' + extra : ''));
    if (!ok) pass = false;
};

// ① 更新已有战役：条目数必须持平
const upd = saveBattlefieldEvent(ROOT, base);
check('更新模式', upd.mode === 'update', `mode=${upd.mode}`);

const bfText = upd.files[0].content;
const scText = upd.files[1].content;
const bfCount = countOf(bfText, 'export const BATTLEFIELDS');
const scCount = countOf(scText, 'export const HISTORICAL_EVENT_SCRIPT');
check('战场表条目数 = ' + upd.battlefields, upd.battlefields === bfCount, `粗计数=${bfCount}`);
check('剧本条目数 = ' + upd.script, upd.script > 0);
// 攻城战只有被攻打的据点，不写战场表（2026-09-24 主人定）
check('攻城战不往战场表写推罗条目', !/id:\s*'bf_tuile'/.test(bfText));
check('更新后仍含高加米拉条目（没被洗掉）', /id:\s*'bf_gaojiamila'/.test(bfText));
check('更新后仍含格拉尼库斯河条目（没被洗掉）', /id:\s*'bf_gelanikusihe'/.test(bfText));
check('攻城战写了 defenderCityId', /defenderCityId:\s*'city_tuile'/.test(scText));
check('攻城战写了战后归属', /cityUpdates:\s*\[\{\s*cityId:\s*'city_tuile'/.test(scText));

// 🔴 更新绝不许洗掉主人的史料注释（第一版重写整个对象，实测抹了 44 处考据）
const srcSc = (await import('node:fs')).readFileSync(`${ROOT}/src/data/HistoricalEventScript.ts`, 'utf-8');
const noteBefore = (srcSc.match(/史料/g) ?? []).length;
const noteAfter = (scText.match(/史料/g) ?? []).length;
check('史料注释一条没少', noteAfter === noteBefore, `${noteBefore} → ${noteAfter}`);
check('推罗的行内注释还在', scText.includes('推罗末代国王阿泽米尔库斯'));
check('推罗的季节注释还在', scText.includes('春（史料：1 月起围城'));
check('没有连续逗号（数组空洞）', !/,\s*,/.test(scText.replace(/\/\/[^\n]*/g, '')));
check('战场表没有连续逗号', !/,\s*,/.test(bfText.replace(/\/\/[^\n]*/g, '')));
// 新建攻城战不写 location 和 defenderFactionId
const addSiege = saveBattlefieldEvent(ROOT, {
    ...base,
    bfId: '',
    year: -320,
    title: '测试攻城战役',
    eventTitle: '公元前320年 测试攻城战役',
});
const newSiegeBlock = addSiege.files[1].content.slice(addSiege.files[1].content.indexOf("title: '测试攻城战役'"), addSiege.files[1].content.indexOf("title: '测试攻城战役'") + 900);
check('新建攻城战没写 location', !/location:/.test(newSiegeBlock));
check('新建攻城战没写 defenderFactionId', !/defenderFactionId:/.test(newSiegeBlock));
check('冒号后有空格（description: 不是 description:）', !/description:\S/.test(scText));

// ② 新增一场野战：条目数必须 +1，且按年份插在正确位置
const add: BattlefieldEventDraft = {
    ...base,
    bfId: 'bf_ceshi_yanshou', bfName: '测试地',
    bfNote: '',
    year: -321, type: 'field_battle',
    title: '测试战役', eventTitle: '公元前321年 测试战役',
    lat: 30.1234, lng: 31.5678,
    defenderCityId: '', defenderSourceCityId: 'city_salonica',
    marchWaypoints: [], cityUpdates: [],
};
const ins = saveBattlefieldEvent(ROOT, add);
check('新增模式', ins.mode === 'insert', `mode=${ins.mode}`);
check('战场表 +1', ins.battlefields === upd.battlefields + 1, `${upd.battlefields} → ${ins.battlefields}`);
check('剧本 +1', ins.script === upd.script + 1, `${upd.script} → ${ins.script}`);
check('野战写的是 fieldBattleData', /fieldBattleData:\s*\{/.test(ins.files[1].content));
// 野战的守方是军团，这两项必须写（与攻城战相反）
const fieldBlock = ins.files[1].content.slice(ins.files[1].content.indexOf("title: '测试战役'"));
check('野战写了 location', /location:\s*\{\s*lat:/.test(fieldBlock.slice(0, 900)));
check('野战写了 defenderFactionId', /defenderFactionId:/.test(fieldBlock.slice(0, 900)));
check('野战没写 defenderCityId', !/bf_ceshi[\s\S]{0,2000}?defenderCityId/.test(ins.files[0].content));

// ③ 非法输入必须被拦
const mustThrow = (label: string, d: Partial<BattlefieldEventDraft>) => {
    try {
        saveBattlefieldEvent(ROOT, { ...base, ...d } as BattlefieldEventDraft);
        check('拦下：' + label, false, '（居然没报错）');
    } catch {
        check('拦下：' + label, true);
    }
};
mustThrow('野战战场 id 写成 city_*', { type: 'field_battle', bfId: 'city_tuile' });
mustThrow('攻城战没填被攻据点', { bfId: 'bf_x', defenderCityId: '' });
mustThrow('兵力为 0', { bfId: 'bf_x2', attackerTroops: 0 });
mustThrow('没有守方武将', { bfId: 'bf_x3', defenderGeneralId: '' });

console.log(pass ? '\n✅ 全部通过' : '\n❌ 有失败项');
process.exit(pass ? 0 : 1);
