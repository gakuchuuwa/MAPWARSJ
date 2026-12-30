/** 乱斗语音接线回归：经 MeleeNarrator 读场景、地图与暂停状态，再把快照交给真正的解说队列。 */
import './dom-stub.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { setLandUseMaskData } from '../src/map/LandUseMask';
import { setStrategicForestMaskData } from '../src/map/StrategicForestMask';
import { audioManager } from '../src/audio/AudioManager';
import { tournamentBattleGain } from '../src/audio/TournamentAudio';
import { BATTLEFIELDS } from '../src/data/Battlefields';
import { CITIES_V2 } from '../src/data/cities_v2';
import { WONDER_COORD } from '../src/data/WonderCoords';
import { WONDER_NAME } from '../src/data/WonderNames';
import { nearestStrategicRiver, setStrategicRiverProximityData } from '../src/map/StrategicRiverProximity';
import { MeleeCommentary, type MeleeLive, type MeleeView } from '../src/player/MeleeCommentary';
import { MeleeNarrator } from '../src/player/MeleeNarrator';
import { RoadScout } from '../src/player/MeleeSurroundings';
import { getFactionIdOfGeneral } from '../src/data/FactionGenerals';
import { getClassicBattleById } from '../src/data/GeneralFirstBattles';
import { contactLines } from '../src/quickbattle/TournamentCommentary';
import { LandSeaSystem } from '../src/world/land-sea/LandSeaSystem';
import { LandTerrainSystem } from '../src/world/land-sea/LandTerrainSystem';

LandSeaSystem.isSeaAtMajority = () => false;   // 海陆掩膜、地形图要浏览器才能读，这里一律当平地
LandSeaSystem.getElevationSync = () => 200;
LandTerrainSystem.classifyAt = () => 'plain';
LandTerrainSystem.isMountainAt = () => false;

for (const [png, put] of [['strategic-forest-mask', setStrategicForestMaskData], ['land-use-hyde', setLandUseMaskData]] as const) {
    const { data, info } = await sharp(`public/world/${png}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    put(new Uint8ClampedArray(data), info.width, info.height);
}
const rivers = JSON.parse(readFileSync('public/data/ne_10m_rivers_lake_centerlines.geojson', 'utf8'));
setStrategicRiverProximityData(rivers);
assert.equal(nearestStrategicRiver(29.55, 103.76, 25, true)?.name, '岷江');
assert.equal(nearestStrategicRiver(26.07, 119.3, 25, true)?.name, '闽江');
assert.equal(nearestStrategicRiver(30.04, 31.23, 25, true)?.name, '尼罗河');
assert.equal(nearestStrategicRiver(0, 0, 25, true), null);

const cities = CITIES_V2.map(c => ({ ...c, latitude: c.lat, longitude: c.lng }));
const wonders = Object.entries(WONDER_COORD).map(([assetKey, coord]) => ({ ...coord, assetKey, name: WONDER_NAME[assetKey] }));
const athens = WONDER_COORD.GREEK_WONDER_ATHENIANS;
const field = BATTLEFIELDS.find(b => b.name === '定军山')!;
const pass = cities.find(c => c.id === 'city_tongguan')!;
const city = cities.find(c => c.id === 'city_changan')!;
let pos = { lat: 34.436, lng: 110.1292 }, held = false, moving = true, single = true, visible = true;
let season = 3, apart: any[] = [];
let battle = false, sea = false, paused = false, byScene = false, corrector = false, briefing = false, classic = false;
const raw: Omit<MeleeLive, 'names' | 'city'> & { cityId: string | null } = {
    key: 'land1', sea: false, cityId: null, mine: 0, deployLeft: 0, blooded: false, over: false,
    troops: [10000, 10000], initial: [10000, 10000], factionIds: ['a', 'b'], lead: [null, null], lineup: [[], []],
    out: [0, 0], fallen: [[], []], risen: [[], []], gate: false, casts: [0, 0], lastSix: [null, null],
    lastSkill: ['', ''], weather: null, rows: [[], []], engines: [0, 0],
};
const troop = {
    id: 'army', getDisplayFactionId: () => 'a', getTroops: () => 10000, getPosition: () => pos,
    getIsInCombat: () => battle, isMarching: () => moving, isMarchHeld: () => held,
};
const land = {
    isActive: () => battle && !sea, getMeleeLive: () => structuredClone(raw), isBattleBriefingSpeaking: () => briefing,
    marching: true, centerLat: athens.lat, centerLng: athens.lng, flagYear: undefined as number | undefined,
};
const app = {
    scene13War: land, navalWar: { ...land, isActive: () => battle && sea },
    battleScene: { isStrategyPausedByScene: () => byScene }, timeSystem: { isGamePaused: () => paused, getDisplaySeason: () => season, getYear: () => 700 },
    combatUI: { isCorrectorOpen: () => corrector },
    playerQuests: { huntingGeneralId: () => null, isClassicBriefingOn: () => classic, classicStory: () => null },
    cameraFollowUI: { getFollowedArmyId: () => single ? 'hero' : troop.id },
    playerHero: { id: 'hero', getPosition: () => pos, isTraveling: () => moving, isHeld: () => held },
    legionManager: { getLegionById: () => troop, getArmies: () => [troop, ...apart], getActiveGeneralIds: () => new Set<string>() },
    cityManager: { getCities: () => cities, getCity: (id: string) => cities.find(c => c.id === id),
        getFactionName: (id: string) => id === 'a' ? '秦国' : id === 'b' ? '赵国' : id },
    map: { getMonumentLayer: () => ({ visibleMonuments: visible ? wonders : [] }) },
};
// 跳过浏览器定时器和实际音箱，按游戏的 400 毫秒间隔取样。
const reader: { look(): MeleeView } = Object.assign(Object.create(MeleeNarrator.prototype), { app, scout: new RoadScout(), apart: new Map() });
const names = () => reader.look().near.map(p => p.name);
const spoken: string[] = [];
let ms = 10000, ready = true;
const voice = new MeleeCommentary({
    ready: () => ready, prefetch: () => {},
    speak: (text, _tone, done) => { spoken.push(text); done(); },
}, app.cityManager.getFactionName, () => ms, () => 0);
const step = (ticks = 1) => {
    for (let i = 0; i < ticks; i++) { ms += 400; voice.update(reader.look()); }
};

assert.equal(names()[0], '华山');
ready = false;
step();
pos = pass;
ready = true;
step();
assert.match(spoken[0], /潼关/);
assert.ok(!spoken[0].includes('华山'), '语音空闲时已经离开了华山');
pos = city;
assert.equal(names()[0], '长安');
pos = field;
assert.equal(names()[0], '定军山');
pos = { lat: 30.04, lng: 31.23 };
step(50);
assert.ok(spoken.some(s => s.includes('尼罗河')));
step(60);
assert.equal(spoken.filter(s => s.includes('尼罗河')).length, 1, `沿同一条河不可反复报河名：${spoken.join('｜')}`);
held = true;
assert.deepEqual(names(), []);
held = false;
single = false;
pos = { lat: 35.3579, lng: 138.7309 };
assert.equal(names()[0], '富士山');
moving = false;
assert.deepEqual(names(), []);
moving = true;
classic = true;
assert.equal(reader.look().hush, true);
classic = false;

battle = paused = true;
assert.equal(reader.look().hush, true, '手动暂停');
byScene = true;
assert.equal(reader.look().hush, false, '战术进场冻结大地图仍须播报');
corrector = true;
assert.equal(reader.look().hush, true);
corrector = false;
briefing = true;
const before = spoken.length;
step(4);
assert.equal(spoken.length, before, '给战术长段让声');
briefing = false;
land.flagYear = -500;
assert.ok(!names().includes('帕特农神庙'));
land.flagYear = -400;
assert.equal(names()[0], '帕特农神庙');
visible = false;
assert.ok(!names().includes('帕特农神庙'));
visible = true;
raw.deployLeft = 3;
assert.deepEqual(names(), []);
step();
assert.ok(spoken.length > before && spoken.at(-1)!.includes('秦国'), '大地图暂停时播出开阵兵力');
raw.deployLeft = 0;
step(6);
assert.ok(spoken.at(-1)!.includes('帕特农神庙'), '按战场所在地讲奇观');
assert.ok(!spoken.some(s => s.includes('富士山')), '不串用战略层位置');
raw.blooded = true;
assert.deepEqual(names(), []);
step();
assert.ok(contactLines('秦国', '赵国').includes(spoken.at(-1)!));
raw.troops[1] = 4800;
step(3);
assert.match(spoken.at(-1)!, /赵国/);
sea = raw.sea = true;
raw.key = 'sea1';
raw.blooded = false;
raw.fleet = { phase: 'approach', ships: [12, 12], flagDown: [false, false], upwind: null };
assert.equal(reader.look().hush, false);
assert.deepEqual(names(), []);
step();
raw.fleet.phase = 'exchange';
step();
assert.match(spoken.at(-1)!, /对射|射程/);

// 著名名山、大湖与历史地理区域均可按品类识别
battle = sea = raw.sea = paused = byScene = false;
single = true;
pos = city;
assert.deepEqual({ season: reader.look().march?.season, clime: reader.look().march?.clime }, { season: 3, clime: 'temperate' }, '关中冬天');
pos = { lat: -33.9, lng: 18.4 };
assert.equal(reader.look().march?.season, 1, '南半球时令相反');
battle = true;
assert.equal(reader.look().march, null, '交战时不写赶路的景');
battle = false;
pos = { lat: 36.256, lng: 117.108 };
assert.equal(reader.look().near[0]?.name, '泰山');
assert.equal(reader.look().near[0]?.kind, 'mountain');
pos = { lat: 29.3, lng: 112.95 };
assert.equal(reader.look().near[0]?.name, '洞庭湖');
assert.equal(reader.look().near[0]?.kind, 'region');
pos = { lat: 39.3, lng: 99.5 };
assert.ok(reader.look().near.some(p => p.name === '河西走廊' && p.kind === 'region'));

// 沿途实况：景物照当地真有的说
{
    const at = (lat: number, lng: number, from: [number, number] = [0, -0.1], when = 1) => {
        season = when;
        for (let i = 0; i <= 3; i++) { pos = { lat: lat + from[0] * (3 - i), lng: lng + from[1] * (3 - i) }; reader.look(); }
        return reader.look().march!;
    };
    const chengdu = at(30.72, 104.0), nile = at(30.6, 31.2), desert = at(24, 10), steppe = at(47.5, 104), congo = at(0.5, 22), attica = at(38.05, 23.8);
    console.log(Object.entries({ chengdu, nile, desert, steppe, congo, attica }).map(([k, m]) => `${k}：往${m.heading}，${m.wood}，树 ${m.trees}，兽 ${[...new Set(m.beasts)].join(' ')}，田 ${m.crop}，业 ${m.trade?.kind ?? '无'}`).join('\n'));
    assert.equal(chengdu.heading, '东');
    assert.equal(at(30.72, 104.0, [0.1, 0]).heading, '南');
    assert.equal(at(30.72, 104.0, [-0.1, 0.1]).heading, '西北');
    assert.equal(chengdu.crop, 'paddy', '成都平原种稻');
    assert.equal(nile.crop, 'nile', '尼罗河三角洲有田');
    assert.equal(desert.crop, null, '沙漠腹地没有田');
    assert.equal(desert.trees?.length, 0, '沙漠腹地没有树');
    assert.equal(steppe.crop, null, '漠北草原没有田');
    assert.equal(congo.wood, 'deep', '刚果雨林');
    assert.ok(!chengdu.beasts!.some(b => /LION|ELEPHANT|ZEBRA|IBEX|ARGALI|SNOWLEOPARD/.test(b)), '成都平原没有狮子、高山野羊');
    assert.ok(!congo.beasts!.some(b => /GAZELLE|ZEBRA|OSTRICH|HORSE/.test(b)), '密林里没有草原上的兽');
    assert.ok(!desert.beasts!.some(b => /FLAMINGO|STORK|CRANE|MONKEY|DEER/.test(b)), '沙漠腹地没有水鸟、林兽');
    // 渡河：从渭河南岸到北岸，只报一回
    single = false;
    const bank = nearestStrategicRiver(34.45, 109.6, 40, true)!;
    assert.equal(bank.name, '渭河');
    let crossed = 0;
    for (let lat = 34.3; lat < 35; lat += 0.02) { pos = { lat, lng: 109.6 }; if (reader.look().march?.crossed === '渭河') crossed++; }
    assert.ok(crossed >= 1 && crossed <= 6, `从渭河南走到北，报了 ${crossed} 眼渡河`);
    // 左近的别军：方位、远近、走近了没有
    pos = { lat: 34.6, lng: 112 };
    const rival = { ...troop, id: 'rival', getDisplayFactionId: () => 'b', getPosition: () => ({ lat: 34.6, lng: 112 + gapDeg }) };
    let gapDeg = 0.6;
    apart = [rival];
    assert.equal(reader.look().others?.[0]?.bearing, '东');
    assert.equal(reader.look().others?.[0]?.closing, false);
    for (let i = 0; i < 6; i++) { gapDeg -= 0.01; reader.look(); }
    gapDeg -= 0.01;
    const seenRival = reader.look();
    assert.equal(seenRival.others?.[0]?.army.factionName, '赵国');
    assert.equal(seenRival.others?.[0]?.closing, true, '连着走近，没认出来');
    assert.equal(reader.look().others?.length, 1, '自己这一军不算左近的别军');
    apart = [];
    season = 3;
}

// 真实语速下：开战播报 + 列阵推进期能播报战场山河，接战后按实况节奏播报且不连讲两段掌故
{
    let t = 0, busyUntil = 0;
    let finish: (() => void) | null = null;
    const log: { sec: number; text: string }[] = [];
    const liveVoice = new MeleeCommentary({
        ready: () => t >= busyUntil,
        prefetch: () => {},
        speak: (text, tone, done) => {
            log.push({ sec: +(t / 1000).toFixed(1), text });
            busyUntil = t + 600 + text.length * 215 / (tone.pace ?? tone.rate);
            finish = done;
        },
    }, id => id === 'shu' ? '蜀汉' : id === 'wei' ? '曹魏' : id, () => t, () => 0.1);
    const snap: MeleeLive = {
        key: 'realpace', sea: false, city: null, mine: 0, deployLeft: 5.2, blooded: false, over: false,
        troops: [24000, 22000], initial: [24000, 22000], names: ['蜀汉', '曹魏'], factionIds: ['shu', 'wei'],
        lead: ['shu_liubei', 'wei_caocao'], lineup: [['shu_liubei', 'shu_guanyu'], ['wei_caocao', 'wei_xiahoudun']],
        out: [1, 1], fallen: [[], []], risen: [[], []], gate: false, casts: [0, 0], lastSix: [null, null],
        lastSkill: ['', ''], weather: null, rows: [['infantry', 'cavalry', 'archer'], ['cavalry', 'infantry', 'archer']], engines: [0, 0],
    };
    liveVoice.note({ k: 'field', own: '蜀汉', foe: '曹魏', ju: 'balance', lead: 'shu_liubei', foeLead: 'wei_caocao' });
    for (; t < 60_000; t += 400) {
        if (t >= busyUntil && finish) { const f = finish; finish = null; f(); }
        snap.deployLeft = Math.max(0, +(5.2 - t / 1000).toFixed(2));
        snap.blooded = t >= 15_000;
        if (snap.blooded) { snap.troops[0] = Math.max(1000, snap.troops[0] - 90); snap.troops[1] = Math.max(1000, snap.troops[1] - 115); }
        liveVoice.update({
            hush: false, classic: null, seek: null, host: null, goal: null, around: [], capital: null, fighting: true,
            near: snap.deployLeft <= 0 && !snap.blooded ? [{ kind: 'mountain', name: '华山', km: 2 }, { kind: 'river', name: '渭河', km: 8 }] : [],
            live: structuredClone(snap),
        });
    }
    const geo = log.find(l => l.text.includes('华山'));
    assert.ok(geo && geo.sec < 15, `真实语速下推进期应播出华山：${JSON.stringify(log)}`);
    assert.ok(log.some(l => l.sec >= 15 && /人|上风|相当|差|兵|骑兵|步兵/.test(l.text)), `激战期应有实时战况播报：${JSON.stringify(log)}`);
}

// 乱斗解说与晋级赛共用混音总线：开口压低战场与行军音效、BGM 小幅平滑起伏，切出互不误关
{
    audioManager.setCommentaryMix(true, 'melee');
    assert.deepEqual(audioManager.getBgmDuckInfo(), { factor: 0.62, reason: '乱斗解说' });
    audioManager.setSpeechDucking(true);
    assert.deepEqual(audioManager.getBgmDuckInfo(), { factor: 0.46, reason: '乱斗解说' });
    for (const key of ['land_contact', 'march_loop', 'player_march_loop', 'arrow_storm', 'siege_launch', 'naval_cannon_fire', 'naval_horn'] as const) {
        assert.ok(tournamentBattleGain(key, true) < tournamentBattleGain(key, false), `${key} 开口时应低于间歇`);
    }
    audioManager.setCommentaryMix(false, 'tournament');
    assert.equal(audioManager.getBgmDuckInfo().reason, '乱斗解说', '关晋级赛混音不应误关乱斗');
    audioManager.setSpeechDucking(false);
    audioManager.setCommentaryMix(false, 'melee');
    assert.equal(audioManager.getBgmDuckInfo().reason, '无');
}
// 史实战役：乱斗只有直播解说一种播报。路上报一次战役名，开阵报一次，不把这一仗当旧事讲
{
    const fb = getClassicBattleById('jiujiang_zhouyu')!, foe = fb.enemyGeneralId!, story = { id: 'jiujiang_zhouyu', name: fb.battleName, generals: ['jiujiang_zhouyu', foe] };
    const wu = getFactionIdOfGeneral('jiujiang_zhouyu')!, wei = getFactionIdOfGeneral(foe)!, home = { ...city, id: 'city_x', name: '柴桑', pass: false, factionId: wu, factionName: '东吴', capital: false, guards: [] };
    const play = (classic: MeleeView['classic']) => {
        let t = 0, free = 0, finish: (() => void) | null = null;
        const log: string[] = [];
        const c = new MeleeCommentary({
            ready: () => t >= free, prefetch: () => {},
            speak: (text, tone, done) => { log.push(text); free = t + 600 + text.length * 215 / (tone.pace ?? tone.rate); finish = done; },
        }, id => id === wu ? '东吴' : id === wei ? '曹魏' : null, () => t, () => 0.1);
        const view = (sec: number, v: Partial<MeleeView>) => {
            const from = log.length;
            for (const end = t + sec * 1000; t < end; t += 400) {
                if (t >= free && finish) { const f = finish; finish = null; f(); }
                c.update({ hush: false, classic, seek: null, host: null, goal: null, near: [], around: [], capital: null, fighting: false, live: null, ...structuredClone(v) });
            }
            return log.slice(from);
        };
        const host = { id: 'h', factionId: wu, factionName: '东吴', generals: ['jiujiang_zhouyu'], troops: 20000 };
        const army = { id: 'f', factionId: wei, factionName: '曹魏', generals: [foe], troops: 30000 };
        const live: MeleeLive = {
            key: 'classic', sea: false, city: null, mine: 0, deployLeft: 5, blooded: false, over: false, troops: [20000, 30000], initial: [20000, 30000],
            names: ['东吴', '曹魏'], factionIds: [wu, wei], lead: ['jiujiang_zhouyu', foe], lineup: [['jiujiang_zhouyu'], [foe]], out: [1, 1], fallen: [[], []],
            gate: false, casts: [0, 0], lastSix: [null, null], lastSkill: ['', ''], weather: null, rows: [['infantry'], ['cavalry']], engines: [0, 0],
        };
        return {
            seek: view(90, { seek: { generalId: 'jiujiang_zhouyu', city: home } }), march: view(90, { host, goal: { city: null, army } }),
            open: view(5, { host, fighting: true, live }), fight: view(120, { host, fighting: true, live: { ...live, deployLeft: 0, blooded: true } }),
        };
    };
    const all = play(story), road = [...all.seek, ...all.march], text = [...road, ...all.open, ...all.fight], plain = play(null);
    assert.equal(road.filter(s => s.includes(fb.battleName)).length, 1, `路上只报一次战役名：${road.join('｜')}`);
    assert.equal(all.open.filter(s => s.includes(fb.battleName)).length, 1, '开阵报战役名和兵力');
    assert.ok(!all.fight.some(s => s.includes(fb.battleName)), '开打后不再提战役名');
    assert.ok(!text.some(s => /旧相识|旧怨|交过手|冤家路窄/.test(s)), `不把这一仗说成旧事：${text.join('｜')}`);
    assert.equal(new Set(text).size, text.length, '一句不重');
    assert.ok(!Object.values(plain).flat().some(s => /史册有名|就此开场/.test(s)), '平常的仗不报战役名');
    if (process.argv.includes('--print')) console.log(text.join('\n'));
}
console.log('史实战役只报一次、乱斗实况、行军地理、奇观年代、陆海战切换、混音与暂停让声均通过');
