/**
 * 船上的兵器。两类分开管：
 *   一、重家伙（重弩、投石、喷火管、拍竿、火炮）——船模上画了几架就放几架，数 types.mjs 里的部件，不另登记。
 *   二、甲板上的人手里的家伙（标枪、石块、火罐、火绳枪）——模型上看不出来，按船型登记在 ARMS。
 *
 * ARMS 每条：[标枪几支, 其中石块占几成, 火罐几个, 火枪占几成]，都是一条船一轮的数目；火枪占几成＝放箭的那拨人里改放枪的。
 *   火枪只在帝国时代算数；写负数的是更早就有火铳的（按年代另有依据，城堡时代也算）。
 *
 * 依据：
 *   古地中海：修昔底德 7.70（叙拉古大港：甲板上的人不停投标枪、放箭、扔石头）；狄奥多罗斯 20.51（先放箭、发石，近了标枪如雨）。
 *   北欧、北海：先对射，近了掷矛、从船楼上往下砸石头，然后才跳帮；汉萨战船另带抛石机和射重箭的弩炮（Treibendes Werk）。
 *   拜占庭与阿拉伯：小抛石机和弩炮，射石、箭、标枪、火罐、铁蒺藜、石灰（Pryor、Jeffreys《德罗蒙时代》509 页）。
 *   十字军：1202 年威尼斯船队载着三百多架投石机出海（维尔阿杜安）。
 *   明代战船：《纪效新书》卷十八福船一条配标枪一百枝、鸟嘴铳十把、弩弓、火箭、灰罐、火砖，“标枪非两船相逼，不可用”。
 *   火罐：宋人灰炮、明人火砖灰罐、阿拉伯人石脑油罐、日本水军焙烙火矢。
 */
const A = (jav = 0, rock = 0, pot = 0, gun = 0) => ({ jav, rock, pot, gun });
const put = (ids, a) => Object.fromEntries(ids.split(' ').map(k => [k, a]));
export const ARMS = {
    // ── 古典 ──
    ...put('penteconter trireme phoenician quinquereme corvus liburna polyreme lembos bireme camara', A(5, .2)),
    ...put('nileship', A(2, .4)), ...put('veneti', A(3, .4)), ...put('hjortspring nydam', A(4, .15)),
    // ── 中国 ──
    ...put('dayi yuhuang tumao qiaochuan', A()),
    ...put('louchuan doujian mengchong wuya paijian huanglong', A(2, 1)), ...put('zouge haihu', A()),
    ...put('chechuan tiebi songhai duojiang yuanhai', A(0, 0, 2)), ...put('jinhai liaolou khujand', A()),
    ...put('chenhan', A(2, 1, 1, -.15)),
    ...put('fuchuan niaochuan guangchuan wugong', A(4, .15, 2, .4)), ...put('shuiju ganzeng', A(2, 0, 2, .5)),
    ...put('paochuan', A(0, 0, 2, .7)), ...put('amurship', A(0, 0, 0, .5)), ...put('erhai', A(3, .2)),
    // ── 朝鲜、日本 ──：高丽戈船靠船首铁角冲、舷边插短枪防人爬船，不登记投掷的；朝鲜水军的胜字铳筒是小铳，弓箭仍为主
    ...put('sillaship', A()), ...put('gwaseon', A()), ...put('panokseon', A(0, 0, 0, .25)), ...put('geobukseon', A(0, 0, 0, .4)),
    ...put('haniwa kentoshi genpei toi', A()), ...put('atake sekibune', A(0, 0, 0, .7)), ...put('kobaya', A(0, 0, 2, .5)), ...put('wokou', A(2, 0, 1, .35)),
    // ── 南海 ──：1390 年大越水军就用火铳了（《大越史记全书》卷八：“渴真令火銃齊發，着蓬莪貫於船板而死”）
    ...put('dongson phunan', A(3)), ...put('khmer cham', A(4)), ...put('daiviet gulou', A(3, 0, 1, -.25)),
    ...put('borobudur jong', A(3)), ...put('lancaran', A(3, 0, 0, .3)), ...put('karakoa', A(5)), ...put('waa', A(4, .5)), ...put('burma siam', A(3, 0, 0, .3)),
    // ── 印度、印度洋、非洲 ──
    ...put('gangaboat kalam indusboat sangara', A(3, 0, 0, .3)), ...put('nawara', A(0, 0, 0, .5)), ...put('ghurab gallivat omani', A(0, 0, 1, .8)),
    ...put('sewn mtepe', A(2, 0, 0, .4)), ...put('niger tankwa', A(3)),
    // ── 拜占庭、阿拉伯 ──
    ...put('dromon chelandion', A(4, .3, 1)), ...put('shini harraqa', A(3, 0, 2)),
    // ── 中世纪欧洲 ──
    ...put('galea nef cinque cog hulk balinger', A(3, .5)), ...put('longship drakkar rusboat ushkuy', A(4, .4)), ...put('birlinn', A(3, .3, 0, .3)), ...put('currach', A(3, .3)),
    // ── 火器时代欧洲、奥斯曼 ──
    ...put('caravel carrack', A(3, .3, 1, .6)), ...put('galleon wargalley lantern', A(0, 0, 1, .8)), ...put('galleass racebuilt pinnace vasa', A(0, 0, 0, .9)),
    ...put('galiot', A(0, 0, 1, .6)), ...put('frigate liner brig mistiko xebec ladya', A(0, 0, 0, 1)), ...put('chaika', A(0, 0, 0, .9)), ...put('sajka strug', A(0, 0, 0, .7)),
    // ── 各处的渡具、独木舟 ──
    ...put('logboat chimal mayasea elmbark igara dalca balsaraft totora', A(3, .2)), ...put('huapi muzhou matou', A(1)),
    ...put('yangpi niupi kelek quffa fangchuan', A()), ...put('pram', A(2, .3, 0, .6)),
};
/** 土耳其人、马格里布人的水兵到十六世纪仍以弓为主，火绳枪只占小半（勒班陀双方兵器的差别就在这里） */
const BOWMEN = new Set(['TURKS', 'BERBER', 'CUMAN', 'CENTRAL_ASIA']);
/** 帝国时代的火枪没有传到、或只零星几支的地方 */
const NO_GUNS = new Set(['AFRICA', 'AMERICA', 'MAYANS', 'INCA', 'MUISCA', 'MAPUCHE', 'TUPI']);
const NONE = A();
/** 这条船甲板上的人用什么：fleet 是它所属军团的舰队（看时代、文化） */
export function armsOf(id, fleet) {
    const a = ARMS[id] ?? NONE, age = fleet?.age ?? 'a', cul = fleet?.culture ?? ''; let gun = 0;
    if (age === 'i' && !NO_GUNS.has(cul)) gun = Math.abs(a.gun) * (BOWMEN.has(cul) ? .5 : 1); else if (age === 'c' && a.gun < 0) gun = -a.gun;
    return { ...a, gun };
}

const FIRE = new Set(['guns', 'bowguns']);
/** 火药以前没有火炮：同一种船从古用到今的（如缅甸战舟），古典、封建时代的军团开出来不带炮 */
export function fitted(spec, age) { return (age === 'a' || age === 'f') && spec.x?.some(q => FIRE.has(q[0])) ? { ...spec, x: spec.x.filter(q => !FIRE.has(q[0])) } : spec; }
/**
 * 船模上架了哪些重家伙：bolts 重弩、stones 投石（各记船身前后几米、多高）；flame 喷火管、pole 一舷几根拍竿、side 一舷几门炮、bow 船首几门炮。
 */
export function enginesOf(spec) {
    const r = { bolts: [], stones: [], flame: 0, pole: 0, side: 0, bow: 0 }, deck = spec.H + .4;
    for (const [k, o = {}] of spec.x ?? []) {
        const x = (o.t ?? .7) * spec.L / 2, z = deck + (o.up ?? 0);
        if (k === 'ballista') r.bolts.push([x, z + 1.1 * (o.k ?? 1) + .3]);
        else if (k === 'catapult') r.stones.push([x, deck + (o.up ?? .9) + 1.1 * (o.k ?? 1.7) + .4]);
        else if (k === 'trebuchet') r.stones.push([(o.t ?? -.1) * spec.L / 2, z + (o.h ?? 5) * 1.05]);
        else if (k === 'siphon') r.flame++;
        else if (k === 'paigan') r.pole += (o.at ?? [0, 0, 0]).length;
        else if (k === 'guns') r.side += o.n ?? 10;
        else if (k === 'bowguns') r.bow += o.n ?? 3;
    }
    return r;
}
