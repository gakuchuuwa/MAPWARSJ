/**
 * 播报势力自检：历史模式念武将自己的势力（据点被占也不改口），主线逐场要与那一场定的势力一致；
 * 两边武将本是一家时不许念成自己打自己；乱斗照旧念军团眼下的势力。
 * 用法：npm test -- speech-faction
 */
import assert from 'node:assert/strict';

const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { localStorage: store, window: globalThis });
const { setGameModeProvider, setCentenarianYearProvider } = await import('../src/data/generalOnStage');
const D = await import('../src/data/chronicle/ChronicleDirector');
const { getFactionIdOfGeneral } = await import('../src/data/FactionGenerals');
const { speechFactionId, speechFactionPair } = await import('../src/audio/SpeechFaction');
let mode: 'centenarian' | 'melee' = 'centenarian', year = 0;
setGameModeProvider(() => mode);
setCentenarianYearProvider(() => year);

D.startChronicle();
let n = 0, special = 0;
for (let ev = D.currentChronicleEvent(); ev; ev = D.advanceChronicle()) {
    const b = ev.battle;
    if (!b) continue;
    year = b.battleYear ?? ev.year;
    const own = D.resolveChronicleLeadFactionId({ leadFactionId: b.leadFactionId ?? ev.leadFactionId, generalId: b.generalId });
    assert.equal(speechFactionId(b.generalId, '占领方'), own ?? '占领方', `${b.battleName} 我方`);
    if (own !== getFactionIdOfGeneral(b.generalId)) special++;
    if (b.enemyGeneralId && b.enemyFactionId !== 'panshu') assert.equal(speechFactionId(b.enemyGeneralId, '占领方'), b.enemyFactionId, `${b.battleName} 敌方`);
    const [x, y] = speechFactionPair(b.generalId, '甲', b.generalId, '乙');
    assert.deepEqual([x, y], ['甲', '乙'], `${b.battleName} 自己打自己`);
    n++;
}
assert.ok(n > 500 && special > 0, `只查到 ${n} 场`);
assert.equal(speechFactionId(null, '占领方'), '占领方');
mode = 'melee';
assert.equal(speechFactionId('shanyue_sunce', '占领方'), '占领方');
console.log(`通过：主线 ${n} 场念的势力都对，其中 ${special} 场我方另有当场势力`);
