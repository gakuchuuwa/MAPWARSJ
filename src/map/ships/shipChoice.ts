/**
 * 战略地图上谁坐什么船。军团船队：军团名 → 海战舰队谱（FLEETS），跟海战进场的船一条不差。
 * 商船：按航行所在地的文化和年份，从当时当地真有的货船里取。
 */
import { FLEETS } from '../../naval/ships/fleets.mjs';
import { SHIPS } from '../../naval/ships/types.mjs';
import { TRADERS } from '../../naval/ships/traders.mjs';
import { enginesOf, fitted } from '../../naval/ships/arms.mjs';
import { FACTION_COMPOSITIONS } from '../../data/FactionCompositions';
import { getCultureLegionName, getLegionNameOfGeneral } from '../../types/CultureFormations';
import { getGameMode } from '../../data/generalOnStage';
import type { RegionType } from '../../systems/RegionSystem';

export interface FleetShips { legion: string; flag: string; front: string; main: string; back: string }
const cache = new Map<string, FleetShips | null>();

/** 军团 → 四个位置的船；认军团名的次序与海战进场（GameAppCombatHooks）一致 */
export function fleetOf(factionId: string, generalId?: string | null, region?: string | null, name?: string | null): FleetShips | null {
    const key = `${factionId}|${generalId ?? ''}|${region ?? ''}|${name ?? ''}`;
    let f = cache.get(key);
    if (f === undefined) {
        if (cache.size > 4000) cache.clear();
        const tries = [factionId ? getLegionNameOfGeneral(factionId, generalId) : undefined, factionId ? FACTION_COMPOSITIONS[factionId]?.legionName : undefined, region ? getCultureLegionName(region as RegionType) : undefined, name ?? undefined];
        const legion = tries.find((n) => n && FLEETS[n]);
        f = null;
        if (legion) { const q = FLEETS[legion]; f = { legion, flag: q.flag, front: q.front, main: q.main, back: q.back }; }
        cache.set(key, f);
    }
    return f;
}
/** 单独一条指定的船（玩家独行的独木舟） */
export function soloFleet(ship: string, legion: string): FleetShips { return { legion, flag: ship, front: ship, main: ship, back: ship }; }

/** 旗舰船模上架着什么，大地图对射就放什么；跟正式海战同一条规矩（ships/arms.mjs），开火的画面和声音都问这里 */
export interface FleetWeapons { cannon: boolean; stone: boolean; flame: boolean }
const weapons = new Map<string, FleetWeapons>();
export function fleetWeapons(f: FleetShips): FleetWeapons {
    const key = `${f.legion}|${f.flag}`; let w = weapons.get(key);
    if (!w) {
        const spec = SHIPS[f.flag], e = spec ? enginesOf(fitted(spec, FLEETS[f.legion]?.age)) : null;
        weapons.set(key, w = { cannon: !!e && e.side + e.bow > 0, stone: !!e && e.stones.length > 0, flame: !!e && e.flame > 0 });
    }
    return w;
}

/** 船长（米） */
export function shipMeters(ship: string): number { return (SHIPS[ship] ?? TRADERS[ship])?.L ?? 24; }

const AMERICAS = new Set(['AMERICA', 'MAYANS', 'MESO']), ANDES = new Set(['ANDE', 'INCA', 'MUISCA']);
const CHINA_SEA = new Set(['CENTRAL', 'WEI', 'JIANGNAN', 'HUGUANG', 'BASHU', 'TIBET', 'NORTHEAST', 'KOREA', 'JAPAN', 'VIETNAMESE', 'MONGOL', 'XIANBEI', 'HEXI', 'ASIA', 'CEAS']);
const SOUTH_SEA = new Set(['KHMER', 'BURMESE', 'MALAY', 'SEAS']);
const INDIAN_OCEAN = new Set(['INDIA', 'PURU', 'BENGALIS', 'GURJARAS', 'MUGHAL', 'ETHIOPIANS', 'ORIE', 'BABYLON', 'WEST_ASIA', 'PERSIAN', 'SASANIAN', 'INDI', 'AFRICA', 'AFRI']);
const NORTH_SEA = new Set(['FRANKS', 'BURGUNDIANS', 'GERMANIC', 'TEUTONS', 'SAXONS', 'BRITONS', 'CELTS', 'DANES', 'VIKINGS', 'VARANGIANS', 'GOTHS', 'SLAVIC', 'POLES', 'LITHUANIANS', 'BOHEMIANS', 'WEST', 'SLAV']);
/** 按年份取：第一个「到这年为止」盖得住的 */
const until = (year: number, ...q: [number, string][]) => q.find(([y]) => year <= y)?.[1] ?? q[q.length - 1][1];
const junk = (y: number) => until(y, [629, 'fangchuan'], [960, 'kentoshi'], [1370, 'songhai'], [1680, 'fuchuan'], [9999, 'ganzeng']);
const north = (y: number) => until(y, [750, 'veneti'], [1150, 'knarr'], [1400, 'cog'], [1530, 'hulk'], [1720, 'pinnace'], [9999, 'brig']);
const med = (y: number) => until(y, [650, 'corbita'], [1100, 'serce'], [1350, 'nef'], [1600, 'carrack'], [1720, 'pinnace'], [9999, 'brig']);
const south = (y: number) => until(y, [400, 'sewn'], [1000, 'borobudur'], [1600, 'jong'], [9999, 'ganzeng']);

/**
 * 商船选型。form＝JUNK／MERCHANT_SHIP／TRADE_COG／TRANSPORT_SHIP／CANOE（环境商船的轮换位、玩家面板里手选的那几样），
 * 落到哪种真船看当地和年份：美洲在西班牙人到来以前只有独木舟和木筏，中国海到宋才有尖底大海船。
 */
export function tradeHull(form: string, style: string, year: number): { ship: string; legion: string } {
    let ship: string;
    if (form === 'CANOE') ship = AMERICAS.has(style) ? 'mayasea' : ANDES.has(style) ? 'balsaraft' : style === 'TUPI' ? 'igara' : style === 'MAPUCHE' ? 'dalca' : style === 'AFRICA' ? 'niger' : style === 'ETHIOPIANS' ? 'tankwa' : SOUTH_SEA.has(style) ? 'waa' : 'logboat';
    else if (form === 'JUNK') ship = junk(year);
    else if (form === 'TRADE_COG') ship = north(year);
    else if (CHINA_SEA.has(style)) ship = form === 'TRANSPORT_SHIP' ? junk(year) : 'sewn';   // 广州、泉州的蕃舶
    else if (SOUTH_SEA.has(style)) ship = form === 'TRANSPORT_SHIP' ? south(year) : 'sewn';
    else if (INDIAN_OCEAN.has(style)) ship = form === 'TRANSPORT_SHIP' && year > 1600 ? 'omani' : 'sewn';
    else if (NORTH_SEA.has(style)) ship = north(year);
    else ship = med(year);
    return { ship, legion: liveryLegion(style, year) };
}
/** 漆色和水手穿着取当地那个年代的军团 */
const livery = new Map<string, string>();
function liveryLegion(style: string, year: number): string {
    const age = year < 500 ? 0 : year < 1000 ? 1 : year < 1500 ? 2 : 3, key = `${style}${age}`;
    let hit = livery.get(key);
    if (!hit) {
        let gap = 9;
        for (const [n, f] of Object.entries(FLEETS)) { const d = Math.abs('afci'.indexOf(f.age) - age); if (f.culture === style && d < gap) { gap = d; hit = n; } }
        livery.set(key, hit ??= '城堡时代意大利雇兵军团');
    }
    return hit;
}
/** 乱斗不限年代：四个时代各取一年，古今船型同场 */
const MELEE_YEARS = [100, 800, 1300, 1650];
/** 取船型用的年份：历史模式＝当前年份；乱斗＝按 pick（0–1）从四个时代里挑一个 */
export function mapYear(pick: number): number {
    if (getGameMode() === 'melee') return MELEE_YEARS[Math.min(MELEE_YEARS.length - 1, Math.floor(pick * MELEE_YEARS.length))];
    const y = (window as unknown as { game?: { timeSystem?: { getYear?: () => number } } }).game?.timeSystem?.getYear?.();
    return typeof y === 'number' && Number.isFinite(y) ? y : 1;
}

/** 旧战船编号 → 自己做的船型。玩家独行时挑的船、个别认不出军团的船队用 */
const DE_SHIP: Record<string, string> = {
    CANOE: 'logboat', LOU_CHUAN: 'louchuan', DRAGON_SHIP: 'mengchong', JUNK: 'songhai', TURTLE_SHIP: 'geobukseon', ELITE_TURTLE_SHIP: 'geobukseon', HERO_ADMIRALYISUNSHIN: 'panokseon',
    TRIREME: 'trireme', HERO_THEMISTOCLES: 'trireme', HERO_DIONYSUS: 'trireme', HERO_AEGINETAN: 'trireme', HERO_ARTEMISIA: 'phoenician', BIREME: 'bireme', MONOREME: 'penteconter', LEMBOS: 'lembos', ELITE_LEMBOS: 'lembos', WAR_LEMBOS: 'lembos', HEAVY_LEMBOS: 'liburna', ANT_GALLEY: 'liburna', ANT_ELITE_GALLEY: 'quinquereme', ANT_WAR_GALLEY: 'polyreme', SHP_FLAGSHIP: 'polyreme', HERO_FLAGSHIPOFNEARCHOS: 'polyreme', LEVIATHAN: 'polyreme', BOARDING_GALLEY: 'corvus',
    DROMON: 'dromon', FIRE_GALLEY: 'chelandion', FIRE_SHIP: 'chelandion', FAST_FIRE_SHIP: 'chelandion', INCENDIARY_SHIP: 'harraqa', HEAVY_INCENDIARY_SHIP: 'harraqa', INCENDIARY_RAFT: 'harraqa', GALLEY: 'galea', WAR_GALLEY: 'galea', THIRISADAI: 'kalam', CATAPULT_SHIP: 'nef', ONAGER_SHIP: 'nef', CATAPULT_GALLEON: 'carrack',
    LONGBOAT: 'longship', ELITE_LONGBOAT: 'longship', DREKI: 'drakkar', HERO_DREKI: 'drakkar', HERO_LEIFERIKSON: 'longship', HERO_STOERTEBEKER: 'cog', THE_MIDDLEBROOK: 'cog', HULK: 'hulk', WAR_HULK: 'hulk', TRADE_COG: 'cog', CARRACK: 'carrack', CARAVEL: 'caravel', ELITE_CARAVEL: 'caravel', HERO_VASCODAGAMA: 'carrack', GALLEON: 'galleon', CANNON_GALLEON: 'galleon', ELITE_CANNON_GALLEON: 'galleon', MERCHANT_SHIP: 'sewn', TRANSPORT_SHIP: 'nef',
};
const deFleets = new Map<string, FleetShips>();
export function deShipFleet(id: string): FleetShips {
    let f = deFleets.get(id);
    if (!f) {
        const ship = DE_SHIP[id.toUpperCase()] ?? 'logboat', legion = Object.keys(FLEETS).find((n) => { const q = FLEETS[n]; return q.flag === ship || q.main === ship || q.front === ship || q.back === ship; }) ?? '封建时代丹人军团';
        deFleets.set(id, f = soloFleet(ship, legion));
    }
    return f;
}
