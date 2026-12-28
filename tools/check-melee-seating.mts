/**
 * 乱斗开局摆位与整局据点绑定自检：
 *   · 每家势力都有唯一绑定据点，每座据点都归一家与它有关系的势力；
 *   · 几家争的城按「占据年数 × 名气」分占比；10 将以上大势力每局都在自己的起家地或国都；
 *   · 优先给大城、中城、险要安排势力，无将据点尽量是城寨，且不锁死多候选大势力；
 *   · 绑定据点归本家时可出征也可守城；被占领后不迁都、不亡国、不能出征，本家武将留城替占领方守城，直到原地复国；
 *   · 无绑定势力的据点整局无武将。
 * 用法：npm test -- melee-seating
 */
import assert from 'node:assert/strict';

const store = { getItem: () => null, setItem() {}, removeItem() {} };
Object.assign(globalThis, { localStorage: store, window: globalThis });
const { buildMeleeRoster, fillMeleeOwners, rollMeleeSeats } = await import('../src/events/meleeSeating');
const {
    idleMeleeGenerals,
    idleMeleeGuards,
    meleeCapitalOf,
    meleeSeatOf,
    pickMeleeRestorationFrom,
    settleMeleeRestoration,
    setMeleeTimeSource,
    syncMeleeRandomOwners,
} = await import('../src/events/meleeRandomOwners');
const { CITIES_V2 } = await import('../src/data/cities_v2');
const { FACTIONS } = await import('../src/data/factions');
const { MELEE_FACTION_LANDS, MELEE_FACTION_SEATS } = await import('../src/data/meleeFactionSeats');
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
const orphan = CITIES_V2.filter((c) => !roster.kinOfCity.get(c.id)?.size).map((c) => c.name);
assert.deepEqual(orphan, [], '没有相关势力的据点');

const ROUNDS = 200;
const capitals = new Map<string, Map<string, number>>();
const seatsByFaction = new Map<string, Set<string>>();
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
        const m = capitals.get(c) ?? new Map<string, number>();
        capitals.set(c, m.set(f, (m.get(f) ?? 0) + 1));
        const fs = seatsByFaction.get(f) ?? new Set<string>();
        seatsByFaction.set(f, fs.add(c));
    }
    const owners = fillMeleeOwners(roster, seats);
    for (const c of CITIES_V2) assert.ok(roster.kinOfCity.get(c.id)!.has(owners.get(c.id)!), `${c.name}归了不相干的势力`);
}

const avgEmpty = Object.fromEntries(Object.entries(emptyByType).map(([k, v]) => [k, +(v / ROUNDS).toFixed(1)]));
assert.ok(avgEmpty.stockade > 350, `无绑定据点的城寨太少：${JSON.stringify(avgEmpty)}`);
// 维也纳、圣彼得堡只有一家大势力想要，这家落在别的老家时就空着
assert.ok(avgEmpty.big_city <= 2, `大城空缺过多：${JSON.stringify(avgEmpty)}`);
for (const name of ['刘汉', '赵宋', '朱明', '罗马帝国']) {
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
syncMeleeRandomOwners(manager, true);
const none = new Set<string>();
const boundByCity = new Map<string, string>();
for (const f of roster.factions.keys()) {
    const s = meleeSeatOf(f);
    assert.ok(s, `${facName(f)} 开局没有绑定据点`);
    boundByCity.set(s!, f);
}
assert.equal(boundByCity.size, roster.factions.size, '开局有重复绑定据点');
for (const c of cities.values()) {
    const bound = boundByCity.get(c.id);
    const guards = houseOf(c.id, none);
    const sorties = [...new Set(idleMeleeGenerals(c.id, none).map((g) => roster.generals.get(g)!.factionId))];
    assert.deepEqual(guards, bound ? [bound] : [], `${c.name}开局的守将不对`);
    assert.deepEqual(sorties, bound ? [bound] : [], `${c.name}开局的出征武将不对`);
}

// 赵宋并掉东经 60° 以东大片据点：有绑定据点的原势力武将替赵宋守城、不能出征；无绑定据点仍无武将
for (const c of cities.values()) if (c.lng > 60 && c.factionId !== 'song') manager.updateCity(c.id, { factionId: 'song' });
setMeleeTimeSource(() => 1e9); // 都歇好了
let guardedByOldOwner = 0;
let unboundStillEmpty = 0;
for (const c of cities.values()) {
    if (c.lng <= 60) continue;
    const bound = boundByCity.get(c.id);
    const guards = houseOf(c.id, none);
    const sorties = idleMeleeGenerals(c.id, none);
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

// 李唐占领赵宋绑定据点 cap（赵宋仍占着别处）：不迁都、不能出征、赵宋武将留城替李唐守城
const cap = meleeSeatOf('song')!;
assert.equal(meleeCapitalOf('song'), cap, '赵宋绑定据点在手时 meleeCapitalOf 应为该城');
manager.updateCity(cap, { factionId: 'tang' });
assert.equal(meleeCapitalOf('song'), null, '绑定据点失守后不应迁都');
for (const c of cities.values()) {
    if (c.factionId === 'song') assert.deepEqual(idleMeleeGenerals(c.id, none), [], `${c.name}不应在赵宋丢失绑定据点后出征`);
}
setMeleeTimeSource(() => 2e9); // 歇满一年
assert.deepEqual(houseOf(cap, none), ['song'], '赵宋失守绑定据点后应由赵宋武将替李唐守城');
assert.deepEqual(idleMeleeGenerals(cap, none), [], '赵宋失守绑定据点后不能出征');

// 原地复国：pickMeleeRestorationFrom 选中赵宋与 cap；复国后恢复出征
const restored = pickMeleeRestorationFrom('tang', (id) => id !== cap);
assert.deepEqual(restored, { factionId: 'song', cityId: cap }, '复国未命中赵宋原绑定据点');
manager.updateCity(cap, { factionId: 'song' });
settleMeleeRestoration(cap);
assert.equal(meleeCapitalOf('song'), cap, '复国后 meleeCapitalOf 应恢复为原绑定据点');
assert.deepEqual(
    [...new Set(idleMeleeGenerals(cap, none).map((g) => roster.generals.get(g)!.factionId))],
    ['song'],
    '复国后赵宋应恢复从原绑定据点出征',
);

const single = [...roster.factions.values()].filter((f) => f.seats.length === 1).length;
const top = ['长安', '洛阳', '临淄', '大名', '京都', '哈拉和林', '米兰', '狄道', '君士坦丁堡', '北京'].map((n) => {
    const m = [...(capitals.get(CITIES_V2.find((c) => c.name === n)!.id) ?? [])].sort((a, b) => b[1] - a[1]);
    return `${n}：${m.slice(0, 5).map(([f, k]) => `${facName(f)}${Math.round(k / ROUNDS * 100)}%`).join('、') || '不作绑定据点'}`;
});
const hold = [...capitals].filter(([, m]) => [...m.values()].some((n) => n === ROUNDS)).length;
console.log(`乱斗摆位通过：${roster.factions.size} 家各绑一座据点，${CITIES_V2.length} 座据点都归有关系的势力，无将据点平均分布 ${JSON.stringify(avgEmpty)}。`);
console.log(`只有一座候选的 ${single} 家，每局绑定不变的据点 ${hold} 座。`);
console.log(top.join('\n'), `\n${cityName(cap)}＝赵宋绑定据点，替守 ${guardedByOldOwner} 座，无将空城 ${unboundStillEmpty} 座`);
