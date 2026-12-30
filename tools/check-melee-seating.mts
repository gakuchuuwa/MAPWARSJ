/**
 * 乱斗开局摆位与整局据点绑定自检：
 *   · 每家势力都有唯一绑定据点，每座据点都归一家与它有关系的势力；
 *   · 几家争的城按「占据年数 × 名气」分占比；10 将以上大势力每局都在自己的起家地或国都；
 *   · 符合历史在先：不论大小先回国都，国都全被别家占着才去退路；同等条件下大城、中城、小城、城寨依次先排，关隘要塞最后；不锁死多候选大势力；
 *   · 知名势力（武将十员以上或名将三员以上）先占知名据点：国都里有大城、中城的，占着它的普通势力若另有空着的国都，就得让出来；
 *   · 绑定据点归本家时可出征也可守城；被占领后不迁都、不亡国、不能出征，本家武将留城替占领方守城，直到原地复国；
 *   · 复国只在玩家找上门时发生：歇好了的本家武将才能据城起兵，换旗后马上能出征；只有普鲁势力会自己复国；
 *   · 没有势力落脚的关隘要塞各有一员武将把守，归他的势力；他只守关不出征，失守后替占领方守；
 *   · 其余无绑定势力的据点整局无武将。
 * 用法：npm test -- melee-seating
 */
import assert from 'node:assert/strict';

const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { localStorage: store, window: globalThis });
const { MELEE_PINNED_SEATS, buildMeleeRoster, fillMeleeOwners, hasFamousGeneral, isKnownFaction, rollMeleePassGuards, rollMeleeSeats } = await import('../src/events/meleeSeating');
const {
    captiveMeleeGenerals,
    getMeleeSaveState,
    idleMeleeGenerals,
    idleMeleeGuards,
    meleeBoundFactionOf,
    meleeCapitalOf,
    meleeSeatOf,
    meleeStationOf,
    nextPuruRestoration,
    remixMeleeGenerals,
    remixMeleeGuards,
    restoreMeleeWorld,
    setMeleeTimeSource,
    syncMeleeRandomOwners,
} = await import('../src/events/meleeRandomOwners');
const { CITIES_V2 } = await import('../src/data/cities_v2');
const { FACTIONS } = await import('../src/data/factions');
const { MELEE_FACTION_LANDS, MELEE_FACTION_SEATS } = await import('../src/data/meleeFactionSeats');
const { MELEE_PASS_GUARDS } = await import('../src/data/meleePassGuards');
const { MELEE_EXTRA_YEARS } = await import('../src/data/meleeSeatYears');
const { CHRONICLE_CITY_OWNERSHIP } = await import('../src/data/chronicle/ChronicleCityOwnership');

const facName = (id: string): string => FACTIONS.find((f) => f.id === id)?.name ?? id;
const cityById = new Map(CITIES_V2.map((c) => [c.id, c]));
const cityName = (id: string): string => cityById.get(id)?.name ?? id;
const roster = buildMeleeRoster();
const ids = new Set(CITIES_V2.map((c) => c.id));

for (const [f, list] of Object.entries(MELEE_FACTION_SEATS)) {
    for (const [c] of list) assert.ok(ids.has(c), `${facName(f)} 的候选据点不存在：${c}`);
    assert.equal(new Set(list.map((s) => s[0])).size, list.length, `${facName(f)} 的候选据点有重复`);
}
for (const [f, list] of Object.entries(MELEE_FACTION_LANDS)) for (const c of list) assert.ok(ids.has(c), `${facName(f)} 的领地不存在：${c}`);
for (const [c, rows] of Object.entries(MELEE_EXTRA_YEARS)) {
    assert.ok(ids.has(c), `补充年数的据点不存在：${c}`);
    const table = CHRONICLE_CITY_OWNERSHIP[c] ?? [];
    for (const [f, from, to] of rows) {
        assert.ok(FACTIONS.some((x) => x.id === f), `补充年数的势力不存在：${f}`);
        assert.ok(from < to && !table.some(([y, g], i) => g === f && y < to && (table[i + 1]?.[0] ?? 1900) > from), `${cityName(c)}·${facName(f)} 的补充年数与归属表重叠或颠倒：${from}～${to}`);
    }
}
for (const [c, list] of Object.entries(MELEE_PASS_GUARDS)) {
    assert.equal(cityById.get(c)?.type, 'pass', `守关表里的${c}不是关隘要塞`);
    for (const g of list) {
        const rec = roster.generals.get(g);
        assert.ok(rec, `${cityName(c)}的守将不在乱斗名册里：${g}`);
        assert.ok(roster.factions.get(rec!.factionId)!.generals.length > 1, `${facName(rec!.factionId)}只有一员武将，派去守${cityName(c)}老家就空了`);
    }
}
const orphan = CITIES_V2.filter((c) => !roster.kinOfCity.get(c.id)?.size).map((c) => c.name);
assert.deepEqual(orphan, [], '没有相关势力的据点');

const ROUNDS = 200;
const RANKS = ['big_city', 'medium_city', 'small_city', 'stockade', 'pass'];
const rank = (id: string): number => RANKS.indexOf(cityById.get(id)!.type);
const capitals = new Map<string, Map<string, number>>();
const seatsByFaction = new Map<string, Set<string>>();
let guardCount = 0;
const pinnedCities = new Set(Object.values(MELEE_PINNED_SEATS));
/** 国都里有未锁大城、中城的知名势力（不含明确绑死在小城的），和它们真的落在大城、中城的次数 */
const knownWithCity = [...roster.factions.values()].filter((f) => {
    if (!isKnownFaction(f)) return false;
    const pin = MELEE_PINNED_SEATS[f.id];
    if (pin) return rank(pin) <= 1;
    return f.seats.some((s) => !pinnedCities.has(s.cityId) && rank(s.cityId) <= 1);
});
let knownSeated = 0;
/** 没用上守关表、临时找人去守的关隘 */
const offList = new Map<string, number>();
const emptyByType: Record<string, number> = { big_city: 0, medium_city: 0, pass: 0, small_city: 0, stockade: 0 };
for (let i = 0; i < ROUNDS; i++) {
    const seats = rollMeleeSeats(roster);
    assert.equal(seats.size, roster.factions.size, `没有绑定据点的势力：${[...roster.factions.keys()].filter((f) => !seats.has(f)).map(facName)}`);
    assert.equal(new Set(seats.values()).size, seats.size, '两家绑在同一座据点');
    const used = new Set(seats.values());
    for (const c of CITIES_V2) if (!used.has(c.id)) emptyByType[c.type] = (emptyByType[c.type] ?? 0) + 1;
    for (const [f, c] of seats) {
        const fac = roster.factions.get(f)!, listed = MELEE_FACTION_SEATS[f];
        assert.ok(fac.seats.some((s) => s.cityId === c) || fac.refuges.includes(c), `${facName(f)} 落在不相干的${cityName(c)}`);
        if (fac.generals.length >= 10) {
            assert.equal(listed.find((s) => s[0] === c)?.[1], Math.max(...listed.map((s) => s[1])), `大势力${facName(f)}不在老家，落在${cityName(c)}`);
        }
        // 🔴 [2026-12-29 主人「改，小势力先回国都」]
        if (!fac.seats.some((s) => s.cityId === c)) {
            const free = fac.seats.filter((s) => !used.has(s.cityId)).map((s) => cityName(s.cityId));
            assert.deepEqual(free, [], `${facName(f)}的国都空着，却落在${cityName(c)}`);
        }
        // 🔴 [2026-12-29 主人「优先大城，然后中城，然后小城，城寨。要符合历史」] 能去的国都或据守过的地方，不许有更高一档的空着（固定绑定除外）
        const better = (fac.seats.some((s) => s.cityId === c) ? fac.seats : fac.posts).filter((s) => !used.has(s.cityId) && rank(s.cityId) < rank(c));
        if (MELEE_PINNED_SEATS[f] !== c) {
            assert.deepEqual(better.map((s) => cityName(s.cityId)), [], `${facName(f)}有更高一档的据点空着，却落在${cityName(c)}`);
        }
        const m = capitals.get(c) ?? new Map<string, number>();
        capitals.set(c, m.set(f, (m.get(f) ?? 0) + 1));
        const fs = seatsByFaction.get(f) ?? new Set<string>();
        seatsByFaction.set(f, fs.add(c));
    }
    // 🔴 [2026-12-30 主人「要不然把据点和势力直接绑定吧」] 固定绑定名单里每家必在指定据点
    for (const [f, c] of Object.entries(MELEE_PINNED_SEATS)) {
        assert.equal(seats.get(f), c, `固定绑定失效：${facName(f)} 应在 ${cityName(c)}，却落在 ${cityName(seats.get(f) ?? '')}`);
    }
    // 🔴 [2026-12-30 主人「既是知名据点，又是知名势力……更加符合历史，也游戏合理」]
    const holderOf = new Map([...seats].map(([f, c]) => [c, f]));
    for (const f of knownWithCity) {
        const at = seats.get(f.id)!;
        if (rank(at) <= 1) { knownSeated++; continue; }
        if (MELEE_PINNED_SEATS[f.id] === at) continue;
        for (const s of f.seats.filter((x) => !pinnedCities.has(x.cityId) && rank(x.cityId) <= 1)) {
            const h = roster.factions.get(holderOf.get(s.cityId)!)!;
            const free = (isKnownFaction(h) || MELEE_PINNED_SEATS[h.id]) ? [] : h.seats.filter((x) => !used.has(x.cityId)).map((x) => cityName(x.cityId));
            assert.deepEqual(free, [], `${facName(h.id)}另有空着的国都，却占着${facName(f.id)}的${cityName(s.cityId)}`);
        }
    }
    const guards = rollMeleePassGuards(roster, seats);
    guardCount += guards.size;
    assert.equal(new Set(guards.values()).size, guards.size, '一员武将派去守两座关隘');
    for (const c of CITIES_V2) if (c.type === 'pass') assert.ok(used.has(c.id) !== guards.has(c.id), `${c.name}没有武将把守，或守将和落脚的势力重了`);
    const posted = new Set(guards.values());
    for (const [c, g] of guards) {
        const fac = roster.factions.get(roster.generals.get(g)!.factionId)!, left = fac.generals.filter((x) => !posted.has(x.id));
        assert.ok(left.length && (!hasFamousGeneral(fac) || left.some((x) => x.famous)), `${facName(fac.id)}的武将派去守${cityName(c)}以后，老家没有可跟的人`);
        if (!MELEE_PASS_GUARDS[c]?.includes(g)) offList.set(c, (offList.get(c) ?? 0) + 1);
    }
    const owners = fillMeleeOwners(roster, seats, guards);
    for (const [c, g] of guards) assert.equal(owners.get(c), roster.generals.get(g)!.factionId, `${cityName(c)}没归守将的势力`);
    for (const c of CITIES_V2) if (!guards.has(c.id)) assert.ok(roster.kinOfCity.get(c.id)!.has(owners.get(c.id)!), `${c.name}归了不相干的势力`);
}

const avgEmpty = Object.fromEntries(Object.entries(emptyByType).map(([k, v]) => [k, +(v / ROUNDS).toFixed(1)]));
const knownShare = knownSeated / ROUNDS / knownWithCity.length;
assert.ok(knownShare > 0.66, // 城不够分，69 家最多排得进 55 家；旧规则 63%，现在 69%
    `国都里有大城、中城的知名势力只有 ${(knownShare * 100).toFixed(0)}% 落在那里`);
assert.ok(avgEmpty.big_city < 0.5, `大城空缺过多：${JSON.stringify(avgEmpty)}`);
for (const name of ['秦国', '曹魏', '杨隋', '西晋', '东晋']) {
    const fid = FACTIONS.find((f) => f.name === name && roster.factions.has(f.id))?.id;
    assert.ok(fid, `找不到势力：${name}`);
    const seen = seatsByFaction.get(fid!)?.size ?? 0;
    assert.ok(seen >= 2, `${name} 在 ${ROUNDS} 局内锁死在同一座据点（仅 ${seen} 座）`);
}

const share = (city: string, fac: string): number =>
    (capitals.get(CITIES_V2.find((c) => c.name === city)!.id)?.get(FACTIONS.find((f) => f.name === fac && roster.factions.has(f.id))!.id) ?? 0) / ROUNDS;
for (const [city, fac] of [['斯巴达', '斯巴达'], ['雅典', '雅典'], ['罗马', '罗马共和国']]) assert.equal(share(city, fac), 1, `${city}没有每局归${fac}`);
assert.ok(share('君士坦丁堡', '拜占庭') > share('君士坦丁堡', '拉丁帝国') + 0.2, '君士坦丁堡没按占据年数分');
assert.ok(share('洛阳', '王郑') < 0.1, '占过两年的王郑不该常占洛阳');
assert.ok(share('苏恰瓦', '摩尔达维亚') > 0.2 && share('雅西', '摩尔达维亚') > 0.2 && share('霍京', '摩尔达维亚') === 0, '摩尔达维亚没回国都');

// 走真的开局、占领、失守不迁都与原地复国
const cities = new Map(CITIES_V2.map((c) => [c.id, { ...c }]));
const manager: any = {
    onOwnerChanged: null,
    getCities: () => [...cities.values()],
    getCity: (id: string) => cities.get(id),
    updateCity(id: string, patch: any) {
        const c = cities.get(id)!, from = c.factionId;
        Object.assign(c, patch);
        if (patch.factionId && from !== patch.factionId) this.onOwnerChanged?.(id, from, patch.factionId);
    },
    updateCityLabel() {},
};
const houseOf = (cityId: string, busy: ReadonlySet<string>): string[] =>
    [...new Set(idleMeleeGuards(cityId, busy).map((g) => roster.generals.get(g)!.factionId))];
syncMeleeRandomOwners(manager, 'melee');
const none = new Set<string>();
const boundByCity = new Map<string, string>();
for (const f of roster.factions.keys()) {
    const s = meleeSeatOf(f);
    assert.ok(s, `${facName(f)} 开局没有绑定据点`);
    boundByCity.set(s!, f);
}
assert.equal(boundByCity.size, roster.factions.size, '开局有重复绑定据点');
const passGuards = new Map(Object.entries(getMeleeSaveState()!.guards!));
for (const c of cities.values()) {
    const bound = boundByCity.get(c.id);
    const guards = houseOf(c.id, none);
    const guard = passGuards.get(c.id);
    if (guard) {
        assert.deepEqual(idleMeleeGuards(c.id, none), [guard], `${c.name}的守关武将不对`);
        assert.deepEqual(idleMeleeGenerals(c.id, none), [], `${c.name}的守关武将不该出征`);
        assert.equal(c.factionId, roster.generals.get(guard)!.factionId, `${c.name}没归守将的势力`);
        assert.equal(meleeStationOf(guard), c.id, '守关武将的驻地不对');
        assert.ok(!idleMeleeGuards(meleeSeatOf(c.factionId)!, none).includes(guard), '守关武将同时还在老家');
        continue;
    }
    const sorties = [...new Set(idleMeleeGenerals(c.id, none).map((g) => roster.generals.get(g)!.factionId))];
    assert.deepEqual(guards, bound ? [bound] : [], `${c.name}开局的守将不对`);
    assert.deepEqual(sorties, bound ? [bound] : [], `${c.name}开局的出征武将不对`);
}

// 副将、守将轮着上：没起兵、没打完仗先后不变；重排以后名将仍在前，蜀汉八位名将都有机会当副将
{
    const { pickCorpsStaff } = await import('../src/legion/MeleeCorps');
    const { isFamousGeneral } = await import('../src/legion/CorpsLineup');
    const shu = FACTIONS.find((f) => f.name === '蜀汉')!.id, seat = meleeSeatOf(shu)!, seen = new Set<string>();
    const famed = idleMeleeGenerals(seat, none).filter(isFamousGeneral);
    for (let i = 0; i < 200; i++) {
        const now = idleMeleeGenerals(seat, none);
        assert.deepEqual([idleMeleeGenerals(seat, none), idleMeleeGuards(seat, none)], [now, now], '还没起兵、没打完仗，先后却变了');
        assert.ok(now.slice(0, famed.length).every(isFamousGeneral), '重排以后名将不在前');
        for (const id of pickCorpsStaff(now[0], now)) seen.add(id);
        if (i % 2) remixMeleeGuards(seat); else remixMeleeGenerals(shu);
    }
    assert.deepEqual(famed.filter((id) => !seen.has(id)), [], '有名将一次副将都没当上');
}

// 北宋并掉东经 60° 以东大片据点：有绑定据点的原势力武将替北宋守城、不能出征；无绑定据点仍无武将
for (const c of cities.values()) if (c.lng > 60 && c.factionId !== 'song') manager.updateCity(c.id, { factionId: 'song' });
setMeleeTimeSource(() => 1e9); // 都歇好了
let guardedByOldOwner = 0;
let unboundStillEmpty = 0;
for (const c of cities.values()) {
    if (c.lng <= 60) continue;
    const bound = boundByCity.get(c.id);
    const guards = houseOf(c.id, none);
    const sorties = idleMeleeGenerals(c.id, none);
    const guard = passGuards.get(c.id);
    if (guard) {
        assert.deepEqual([idleMeleeGuards(c.id, none), sorties], [[guard], []], `${c.name}失守后应由原来的守将替占领方守`);
        continue;
    }
    if (bound && bound !== 'song') {
        assert.deepEqual(guards, [bound], `${c.name}失守后应由原绑定势力守城`);
        assert.deepEqual(sorties, [], `${c.name}失守后不能再出征`);
        guardedByOldOwner++;
    } else if (!bound) {
        assert.deepEqual(guards, [], `${c.name}无绑定势力却有守将`);
        assert.deepEqual(sorties, [], `${c.name}无绑定势力却能出征`);
        unboundStillEmpty++;
    }
}
assert.ok(guardedByOldOwner > 100, '并掉半个地图却没有绑定势力的武将替占领方守城');
assert.ok(unboundStillEmpty > 100, '并掉半个地图却没有保持无武将的无绑定据点');

// 李唐占领北宋绑定据点 cap（北宋仍占着别处）：不迁都、不能出征、北宋武将留城替李唐守城
const cap = meleeSeatOf('song')!;
assert.equal(meleeCapitalOf('song'), cap, '北宋绑定据点在手时 meleeCapitalOf 应为该城');
assert.deepEqual(captiveMeleeGenerals(cap), [], '据点还在本家手里，不该算失守');
manager.updateCity(cap, { factionId: 'tang' });
assert.deepEqual(captiveMeleeGenerals(cap), [], '刚丢了城的武将还在歇，不能马上复国');
assert.equal(meleeCapitalOf('song'), null, '绑定据点失守后不应迁都');
for (const c of cities.values()) {
    if (c.factionId === 'song') assert.deepEqual(idleMeleeGenerals(c.id, none), [], `${c.name}不应在北宋丢失绑定据点后出征`);
}
setMeleeTimeSource(() => 2e9); // 歇满一年
assert.deepEqual(houseOf(cap, none), ['song'], '北宋失守绑定据点后应由北宋武将替李唐守城');
assert.deepEqual(idleMeleeGenerals(cap, none), [], '北宋失守绑定据点后不能出征');

// 玩家找上门：歇好了的北宋武将据城复国，换旗后恢复出征
assert.equal(meleeBoundFactionOf(cap), 'song', '失守以后仍应查得到原绑定势力');
assert.ok(captiveMeleeGenerals(cap).length > 0 && captiveMeleeGenerals(cap).every((g) => roster.generals.get(g)!.factionId === 'song'), '能据城复国的应是北宋武将');
manager.updateCity(cap, { factionId: 'song' });
assert.deepEqual(captiveMeleeGenerals(cap), [], '复国以后不该还算失守');
assert.equal(meleeCapitalOf('song'), cap, '复国后 meleeCapitalOf 应恢复为原绑定据点');
assert.deepEqual(
    [...new Set(idleMeleeGenerals(cap, none).map((g) => roster.generals.get(g)!.factionId))],
    ['song'],
    '复国后北宋应恢复从原绑定据点出征',
);

// 只有普鲁势力会自己复国：把它们都救回来以后，别家丢了再多城也没有自动复国
let puru = 0;
for (let hit = nextPuruRestoration(() => false); hit; hit = nextPuruRestoration(() => false)) {
    assert.equal(roster.factions.get(hit.factionId)!.culture, 'PURU', `${facName(hit.factionId)}不是普鲁势力，却自己复国了`);
    manager.updateCity(hit.cityId, { factionId: hit.factionId });
    assert.equal(meleeCapitalOf(hit.factionId), hit.cityId, '普鲁复国后没拿回原据点');
    puru++;
}
assert.ok(puru > 0, '普鲁势力丢了城却没有自己复国');
assert.equal(nextPuruRestoration(() => true), null, '被围的城不该复国');
assert.ok([...cities.values()].filter((c) => captiveMeleeGenerals(c.id).length).length > 100, '别家失守的城应留着等玩家找上门');

// 存档再读，守关的还是那些人
{
    const save = getMeleeSaveState()!;
    restoreMeleeWorld(manager, JSON.parse(JSON.stringify(save)));
    assert.deepEqual(getMeleeSaveState()!.guards, save.guards, '读档后守关武将变了');
}

const single = [...roster.factions.values()].filter((f) => f.seats.length === 1).length;
const top = ['长安', '洛阳', '临淄', '大名', '京都', '哈拉和林', '米兰', '狄道', '君士坦丁堡', '北京'].map((n) => {
    const m = [...(capitals.get(CITIES_V2.find((c) => c.name === n)!.id) ?? [])].sort((a, b) => b[1] - a[1]);
    return `${n}：${m.slice(0, 5).map(([f, k]) => `${facName(f)}${Math.round(k / ROUNDS * 100)}%`).join('、') || '不作绑定据点'}`;
});
const hold = [...capitals].filter(([, m]) => [...m.values()].some((n) => n === ROUNDS)).length;
console.log(`乱斗摆位通过：${roster.factions.size} 家各绑一座据点，${CITIES_V2.length} 座据点都归有关系的势力，无将据点平均分布 ${JSON.stringify(avgEmpty)}。`);
console.log(`每局派武将守关 ${(guardCount / ROUNDS).toFixed(1)} 座，关隘要塞个个有武将；临时找人的：${[...offList].map(([c, n]) => `${cityName(c)}${n}`).join('、') || '无'}`);
console.log(`只有一座候选的 ${single} 家，每局绑定不变的据点 ${hold} 座。`);
console.log(top.join('\n'), `\n${cityName(cap)}＝北宋绑定据点，替守 ${guardedByOldOwner} 座，无将空城 ${unboundStillEmpty} 座`);
