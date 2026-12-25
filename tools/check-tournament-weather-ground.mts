/**
 * 晋级赛天气与地面核对：每个文化抽很多次布景，下雪必须是雪地，雪地上不许下雨刮沙、河水必须封冻；
 * 一届 63 场的地面要比随便抽更均匀，而且每座主场都是守方文化自己的城。
 * 用法：npx tsx --import ./tools/sim-preload.mjs tools/check-tournament-weather-ground.mts
 */
import sharp from 'sharp';
import { setWorldBaseData } from '../src/ui/scene13/WorldBaseMap';
import { resolveEnvironmentClimate, freezeWaterOnSnow, SNOW_GROUND_RE } from '../src/ui/scene13/Scene13EnvironmentGenerator';
import { rollTournamentClimate } from '../src/world/environment/cultureClimateAnchor';
import { rollTournamentVenue, tournamentGroundKind } from '../src/ui/scene13/Scene13TournamentVenue';
import { coerceWeatherKindForLocation } from '../src/world/environment/weatherCatalog';
import { CITIES_V2 } from '../src/data/cities_v2';

// 命令行没有浏览器：海拔瓦片不下载，按无海拔判
Object.assign(globalThis, { window: globalThis, Image: class {} });

const world = await sharp('public/world/world-base.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
setWorldBaseData(new Uint8ClampedArray(world.data), world.info.width, world.info.height);

const ROLLS = 200;
const cultures = [...new Set(CITIES_V2.map((c) => c.buildingStyle).filter(Boolean))] as string[];
const bad = new Map<string, number>();
const note = (what: string) => bad.set(what, (bad.get(what) ?? 0) + 1);
let total = 0, snowing = 0, fixed = 0, wetSnowGround = 0, snowGround = 0, frozen = 0, bareIce = 0;
const bases = new Map<string, number>();

for (const culture of cultures) for (let i = 0; i < ROLLS; i++) {
    const roll = rollTournamentClimate(culture);
    const at = { lat: roll.lat, lng: roll.lng, calendarSeason: roll.calendarSeason, buildingStyle: culture, isSiege: i % 2 === 1 };
    const isSnow = roll.weatherKind === 'SNOW' || roll.weatherKind === 'BLIZZARD';
    const plan = resolveEnvironmentClimate({ ...at, snowfall: isSnow });
    total++;
    const before = plan.groundTiles.water;
    freezeWaterOnSnow(plan);
    const { water, moatWater, sand } = plan.groundTiles;
    if (SNOW_GROUND_RE.test(plan.baseTerrain)) {
        snowGround++;
        bases.set(plan.baseTerrain, (bases.get(plan.baseTerrain) ?? 0) + 1);
        if (before !== 'ic2') frozen++;
        if (!/^(ice|ic2)$/.test(water ?? '') || moatWater !== water || sand !== 'ice_beach') note(`${culture} ${roll.region} 雪地上的水是 ${water}／${moatWater}，岸是 ${sand}`);
        if (water === plan.baseTerrain) note(`${culture} ${roll.region} 冰河与地面同一张贴图 ${water}`);
    } else if (/^ic/.test(water ?? '')) bareIce++;
    else if (water !== before) note(`${culture} ${roll.region} 不是雪地，水却被改成 ${water}`);
    if (isSnow) {
        snowing++;
        if (!SNOW_GROUND_RE.test(resolveEnvironmentClimate(at).baseTerrain)) fixed++;
        const { grass, dry, dirt, forest } = plan.groundTiles;
        for (const tile of [plan.baseTerrain, grass, dry, dirt, forest]) {
            if (!tile || !SNOW_GROUND_RE.test(tile)) note(`${culture} ${roll.region} 下雪，地面却是 ${tile}`);
        }
    }
    if (roll.weatherKind && SNOW_GROUND_RE.test(plan.baseTerrain)) {
        const shown = coerceWeatherKindForLocation(roll.weatherKind, { ...roll, isSea: false, isSnowGround: true });
        if (shown !== roll.weatherKind) wetSnowGround++;
        if (!/^(SNOW|BLIZZARD|SEA_FOG)$/.test(shown)) note(`${culture} ${roll.region} 雪地上却是 ${shown}`);
    }
}
console.log(`雪地 ${snowGround} 场，河水全部封冻，其中原先是活水的 ${frozen} 场；地面没雪、河已结冰的 ${bareIce} 场；雪地底图 ${[...bases].map(([k, n]) => k + '×' + n).join(' ')}`);
console.log(`${cultures.length} 个文化共 ${total} 场：下雪 ${snowing} 场，其中原先不是雪地的 ${fixed} 场；雪地上改掉的雨和沙 ${wetSnowGround} 场`);
// 一届的地面分布：抽两座挑少见的，对比随便抽一座
{
    const CUPS = 40;
    const homes = new Set(CITIES_V2.map((c) => `${c.buildingStyle}/${c.lat}/${c.lng}`));
    const season = (pick: (culture: string, seen: string[]) => ReturnType<typeof rollTournamentClimate>) => {
        const share = new Map<string, number>();
        let triples = 0;
        for (let cup = 0; cup < CUPS; cup++) {
            const seen: string[] = [];
            for (let m = 0; m < 63; m++) {
                const culture = cultures[Math.floor(Math.random() * cultures.length)], roll = pick(culture, seen);
                if (!homes.has(`${culture}/${roll.lat}/${roll.lng}`)) note(`${culture} 的主场不是自己的城`);
                const plan = resolveEnvironmentClimate({ lat: roll.lat, lng: roll.lng, calendarSeason: roll.calendarSeason, buildingStyle: culture, isSiege: false, snowfall: roll.weatherKind === 'SNOW' || roll.weatherKind === 'BLIZZARD' });
                const kind = tournamentGroundKind(plan.baseTerrain);
                if (kind === plan.baseTerrain) note(`${kind} 没有归到哪一类地面`);
                seen.push(kind);
                share.set(kind, (share.get(kind) ?? 0) + 100 / CUPS / 63);
                if (m > 1 && seen[m - 1] === kind && seen[m - 2] === kind && seen[m - 3] !== kind) triples++;
            }
        }
        return { share, triples: triples / CUPS };
    };
    const show = (s: ReturnType<typeof season>) => [...s.share].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n.toFixed(0)}%`).join('、') + `；连着三场同类 ${s.triples.toFixed(1)} 次`;
    const plain = season((culture) => rollTournamentClimate(culture)), even = season(rollTournamentVenue);
    console.log(`随便抽一座：${show(plain)}\n抽两座挑少见的：${show(even)}`);
    if (!(even.share.get('草地')! < plain.share.get('草地')! - 5) || even.triples > plain.triples * 0.75) note('地面没有变均匀');
}
for (const [what, n] of [...bad].slice(0, 20)) console.log(`  ✗ ${what}（${n} 次）`);
console.log(bad.size ? `不合格 ${bad.size} 种` : '全部合格');
process.exit(bad.size ? 1 : 0);
