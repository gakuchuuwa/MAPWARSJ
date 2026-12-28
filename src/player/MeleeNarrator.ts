/**
 * 乱斗解说的接线：每 0.4 秒看一眼镜头跟着谁、往哪去、打成什么样，交给 MeleeCommentary 决定说什么。
 * 只在乱斗里开口；即时战斗、历史模式、环球航行都不管。
 */
import { audioManager } from '../audio/AudioManager';
import { speechAnnouncer } from '../audio/SpeechAnnouncer';
import type { GameApp } from '../app/GameApp';
import { isQuickBattleMode } from '../app/UnattendedStream';
import { getBattlefield, nearestBattlefieldId } from '../data/Battlefields';
import { cityLoreOf } from '../data/cityLore';
import { historicalRegionAt, MARCH_LANDMARKS } from '../data/marchGeography';
import { isBlankRebelFaction } from '../data/RebelFaction';
import { isWonderFounded } from '../data/wonderFoundedYears';
import { idleMeleeGuards, isMeleeFamous, isMeleeWorld, meleeCapitalOf, meleeStationOf } from '../events/meleeRandomOwners';
import type { Army } from '../legion/Army';
import { armyGenerals } from '../legion/MeleeCorps';
import { nearestStrategicRiver } from '../map/StrategicRiverProximity';
import type { City } from '../types/core';
import { normalizeLongitude, shortestLongitudeDelta } from '../utils/GeoLongitude';
import { envZoneAt } from '../world/environment/envZones';
import { localSeasonAtLat, type CalendarSeason4 } from '../world/environment/seasonalGround';
import { LandSeaSystem } from '../world/land-sea/LandSeaSystem';
import { MeleeCommentary, type MeleeArmy, type MeleeCity, type MeleeLive, type MeleeNeighbor, type MeleePlace, type MeleeView } from './MeleeCommentary';
import { rowClassOf } from '../types/LegionRowOrder';
import { climeOf } from './MeleeStorytelling';
import { RoadScout, headingOf } from './MeleeSurroundings';

const TICK_MS = 400;
/** 战略行军只报近在这一带的地名，公里 */
const NEAR_KM = 25;
/** 战术列阵推进时可遥望稍远的名山大川与奇观，公里 */
const TACTICAL_NEAR_KM = 35;
/** 左近，公里 */
const AROUND_KM = 120;
/** 挨着据点，算在它四郊 */
const OUTSKIRTS_KM = 30;

/** 骑马、赶车的兵；骆驼不算 */
const onHorse = (unit: string): boolean => /^(?:骑兵|弓骑|战车)$/.test(rowClassOf(unit)) && !unit.includes('camel');

export class MeleeNarrator {
    private readonly commentary: MeleeCommentary;
    private on = false;
    private readonly scout = new RoadScout();
    /** 左近各路人马上一眼隔多远，用来看是走近还是走远 */
    private apart = new Map<string, { km: number; closing: number }>();

    constructor(private readonly app: GameApp) {
        this.commentary = new MeleeCommentary({
            ready: () => audioManager.isUnlocked() && speechAnnouncer.canCommentate(),
            speak: (text, tone, done) => speechAnnouncer.speakCommentary(text, tone, done),
            prefetch: (text, tone) => speechAnnouncer.prefetchCommentary(text, tone),
            clearPrefetch: () => speechAnnouncer.clearCommentaryPrefetch(),
        }, (id) => this.factionName(id));
        window.setInterval(() => {
            try { this.tick(); } catch (e) { console.error('[乱斗解说]', e); }
        }, TICK_MS);
    }

    private tick(): void {
        const on = isMeleeWorld() && !isQuickBattleMode() && !this.app.playerHero?.isTourMode();
        if (on !== this.on) {
            this.on = on;
            audioManager.setCommentaryMix(on, 'melee');
            speechAnnouncer.setNarrator(on ? (e) => { this.commentary.note(e); return true; } : null);
            if (!on) this.commentary.stop();
        }
        if (on) this.commentary.update(this.look());
    }

    private factionName(id: string | null | undefined): string | null {
        if (!id || isBlankRebelFaction(id)) return null;
        const name = this.app.cityManager.getFactionName(id);
        return !name || name === '未知势力' || name === id ? null : name;
    }

    /** 名气大的在前，解说先提他 */
    private byFame(ids: string[]): string[] {
        return [...ids].sort((a, b) => Number(isMeleeFamous(b)) - Number(isMeleeFamous(a)));
    }

    private city(c: City | undefined | null, guards = false): MeleeCity | null {
        if (!c) return null;
        const factionName = this.factionName(c.factionId);
        return {
            id: c.id, name: c.name, pass: c.type === 'pass', lat: c.latitude, lng: c.longitude,
            factionId: factionName ? c.factionId! : null, factionName,
            capital: !!factionName && meleeCapitalOf(c.factionId) === c.id,
            guards: guards ? this.byFame(idleMeleeGuards(c.id, this.app.legionManager?.getActiveGeneralIds() ?? new Set())) : [],
            troops: c.troops,
        };
    }

    private army(a: Army | undefined | null): MeleeArmy | null {
        const factionId = a && !a.isDestroyed ? a.getDisplayFactionId() : null, factionName = this.factionName(factionId);
        if (!a || !factionId || !factionName) return null;
        const corps = a.classicCorps;
        return {
            id: a.id, factionId, factionName, generals: armyGenerals(a), troops: a.getTroops(),
            cavalry: a.cultureSlots?.slice(0, 9).some(onHorse), standby: corps ? Math.max(0, corps.total - corps.sent) : 0,
        };
    }

    /** 随军看实时位置；战术列阵推进看本场坐标，不拿远处的战略跟拍对象充数。 */
    private around(at: { lat: number; lng: number }, year?: number, tactical = false): Pick<MeleeView, 'near' | 'around'> & { river: ReturnType<typeof nearestStrategicRiver>; town: City | null } {
        const nearKm = tactical ? TACTICAL_NEAR_KM : NEAR_KM;
        const k = Math.cos(at.lat * Math.PI / 180), out: { city: City; km: number }[] = [];
        const distance = (lat: number, lng: number) => Math.hypot(lat - at.lat, shortestLongitudeDelta(at.lng, lng) * k) * 111.3;
        const raw: MeleePlace[] = [];
        for (const m of this.app.map.getMonumentLayer()?.visibleMonuments ?? []) {
            const km = distance(m.lat, m.lng);
            if (km <= nearKm && isWonderFounded(m.assetKey, year)) raw.push({ kind: 'wonder', name: m.name, km });
        }
        for (const [name, lat, lng, kind] of MARCH_LANDMARKS) {
            const km = distance(lat, lng);
            if (km <= nearKm) raw.push({ kind, name, km });
        }
        const lngNorm = normalizeLongitude(at.lng);
        const river = nearestStrategicRiver(at.lat, lngNorm, nearKm, true);
        if (river?.name) raw.push({ kind: 'river', name: river.name, km: river.distKm });
        const id = nearestBattlefieldId(at.lat, at.lng), field = id && getBattlefield(id);
        if (field && (year == null || field.scriptYear <= year)) {
            const km = distance(field.lat, field.lng);
            if (km <= nearKm) raw.push({ kind: 'battlefield', name: field.name, site: field, km });
        }
        for (const city of this.app.cityManager.getCities()) {
            if (Math.abs(city.latitude - at.lat) * 111.3 >= AROUND_KM) continue;
            const km = distance(city.latitude, city.longitude);
            if (km < AROUND_KM) out.push({ city, km });
            if (km <= nearKm && (km < 14 || city.type === 'pass' || city.type === 'big_city' || cityLoreOf(city.id))) {
                raw.push({ kind: city.type === 'pass' ? 'pass' : 'city', name: city.name, site: this.city(city)!, km });
            }
        }
        const region = historicalRegionAt(at.lat, lngNorm);
        if (region) raw.push({ kind: 'region', name: region, km: nearKm });
        raw.sort((a, b) => a.km - b.km);
        const seen = new Set<string>(), near: MeleePlace[] = [];
        for (const item of raw) {
            if (seen.has(item.name)) continue;
            seen.add(item.name);
            near.push(item);
        }
        out.sort((a, b) => a.km - b.km);
        return {
            near, river,
            around: out.slice(0, 6).map(({ city: c, km }) => ({ ...this.city(c)!, km, bearing: headingOf(at, { lat: c.latitude, lng: c.longitude }) })),
            town: out[0]?.km < OUTSKIRTS_KM ? out[0].city : null,
        };
    }

    /** 左近的别路人马；正要去打的那一支不算 */
    private neighbors(at: { lat: number; lng: number }, self: string, goal: string | null): MeleeNeighbor[] {
        const k = Math.cos(at.lat * Math.PI / 180), out: MeleeNeighbor[] = [], seen = new Map<string, { km: number; closing: number }>();
        for (const a of this.app.legionManager?.getArmies() ?? []) {
            if (a.id === self || a.id === goal || a.isDestroyed) continue;
            const p = a.getPosition(), north = p.lat - at.lat;
            if (Math.abs(north) * 111.3 >= AROUND_KM) continue;
            const km = Math.hypot(north, shortestLongitudeDelta(at.lng, p.lng) * k) * 111.3;
            if (km >= AROUND_KM) continue;
            const army = this.army(a), was = this.apart.get(a.id);
            if (!army) continue;
            // 连着几眼都在走近才算
            const closing = !was ? 0 : km < was.km - 0.05 ? was.closing + 1 : 0;
            seen.set(a.id, { km, closing });
            out.push({ army, km, bearing: headingOf(at, p), fighting: a.getIsInCombat(), closing: closing >= 4 });
        }
        this.apart = seen;
        return out.sort((x, y) => x.km - y.km).slice(0, 4);
    }

    /** 赶路时的时令、水土、水陆、路程与四周实况，写景的话只照这个说 */
    private march(at: { lat: number; lng: number }, to: { lat: number; lng: number } | null, river: ReturnType<typeof nearestStrategicRiver>, town: City | null): MeleeView['march'] {
        const lng = normalizeLongitude(at.lng), sea = LandSeaSystem.isSeaAtMajority(at.lat, lng);
        const season = localSeasonAtLat((this.app.timeSystem.getDisplaySeason() & 3) as CalendarSeason4, at.lat);
        return {
            ...this.scout.survey(at, sea, season === 3, this.app.timeSystem.getYear(), river, town),
            season, sea,
            clime: climeOf(envZoneAt(at.lat, lng)),
            leftKm: to && Math.hypot(to.lat - at.lat, shortestLongitudeDelta(at.lng, to.lng) * Math.cos(at.lat * Math.PI / 180)) * 111.3,
        };
    }

    private live(): MeleeLive | null {
        const { scene13War: land, navalWar: sea, cityManager } = this.app;
        const raw = land?.isActive() || land?.lingering ? land.getMeleeLive() : sea?.isActive() ? sea.getMeleeLive() : null;
        if (!raw) return null;
        const { cityId, ...rest } = raw, c = cityId ? cityManager.getCity(cityId) : null;
        const name = (f: 0 | 1): string => this.factionName(raw.factionIds[f]) ?? (f === 1 && c ? `${c.name}守军` : '敌军');
        return { ...rest, city: c ? { id: c.id, name: c.name } : null, names: [name(0), name(1)] };
    }

    private look(): MeleeView {
        const { playerHero: hero, playerQuests: quests, legionManager, cityManager, cameraFollowUI, aiController, timeSystem } = this.app;
        const live = this.live(), followed = cameraFollowUI.getFollowedArmyId();
        const single = !!hero && followed === hero.id;
        const troop = !single && followed ? legionManager?.getLegionById(followed) : undefined, host = this.army(troop);
        // 单骑：正要去投谁
        const man = single ? quests?.huntingGeneralId() ?? null : null;
        const afield = !!man && !!legionManager?.getActiveGeneralIds().has(man);
        const target = troop && host ? aiController?.getArmyTargetInfo(troop.id) : null;
        const aim = target?.strategicCityId ?? null, chase = target?.strategicArmyId ?? null;
        const land = this.app.scene13War, fighting = troop?.getIsInCombat() === true;
        let at: { lat: number; lng: number } | null = null;
        if (live) {
            if (!live.sea && !live.over && !live.blooded && live.deployLeft <= 0 && land?.marching) {
                const siege = live.city && cityManager.getCity(live.city.id);
                if (siege) at = { lat: siege.latitude, lng: siege.longitude };
                else if (land.centerLat != null && land.centerLng != null) at = { lat: land.centerLat, lng: land.centerLng };
            }
        } else if (!fighting) {
            if (single && hero.isTraveling() && !hero.isHeld()) at = hero.getPosition();
            else if (host && troop?.isMarching() && !troop.isMarchHeld()) at = troop.getPosition();
        }
        const station = man && !afield ? cityManager.getCity(meleeStationOf(man) ?? '') : null;
        const quarry = chase ? legionManager?.getLegionById(chase) : null, dest = station ?? (quarry || !aim ? null : cityManager.getCity(aim));
        const to = quarry && !quarry.isDestroyed ? quarry.getPosition() : dest ? { lat: dest.latitude, lng: dest.longitude } : null;
        // 和 GameAppLoop 的战术时钟一致：进场只暂停大地图，手动暂停或打开校正器才停战。
        const { river, town, ...sites } = at ? this.around(at, live ? land?.flagYear : undefined, !!live) : { river: null, town: null, near: [], around: [] };
        const paused = timeSystem.isGamePaused() && !(live && this.app.battleScene?.isStrategyPausedByScene());
        return {
            hush: paused || this.app.combatUI?.isCorrectorOpen() === true || quests?.isClassicBriefingOn() === true
                || this.app.scene13War?.isBattleBriefingSpeaking() === true || this.app.navalWar?.isBattleBriefingSpeaking() === true,
            classic: quests?.classicStory() ?? null,
            seek: man ? { generalId: man, city: this.city(station) } : null,
            host,
            ownerOf: (id) => cityManager.getCity(id)?.factionId ?? null,
            goal: chase ? { city: null, army: this.army(legionManager?.getLegionById(chase)) } : aim ? { city: this.city(cityManager.getCity(aim), true), army: null } : null,
            ...sites,
            capital: host ? this.city(cityManager.getCity(meleeCapitalOf(host.factionId) ?? '')) : null,
            march: at && !live ? this.march(at, to, river, town) : null,
            others: at && host && !live ? this.neighbors(at, troop!.id, chase) : [],
            fighting,
            live,
        };
    }
}
