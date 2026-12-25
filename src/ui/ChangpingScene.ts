import { Scene13WarLayer, type Scene13WarInit } from './Scene13WarLayer';
import { getWorldWarEvent } from '../data/chronicle/WorldWarEvents';
import { getGeneralCulture } from '../data/GeneralCulture';
import { buildingStyleToRegionType } from '../systems/RegionSystem';
import { setCentenarianYearProvider, setGameModeProvider } from '../data/generalOnStage';

export function changpingSceneInit(): Scene13WarInit {
    const event = getWorldWarEvent('evt_0308');
    if (!event) throw new Error('演示事件资料未齐');
    return {
        title: event.title, battleEventId: 'chron:' + event.id, battleYear: event.year,
        battleType: 'field', calendarSeason: event.season, getYear: () => event.year,
        centerLat: event.lat, centerLng: event.lng, environmentSeed: event.id,
        // 与 bf_changping 的阵面和战略图一致，仅用于设定战术画面左右。
        attackerFromLat: event.lat, attackerFromLng: event.lng - 0.15,
        defenderFromLat: event.lat, defenderFromLng: event.lng + 0.15,
        attackerGeneralId: event.attacker.generalId!, defenderGeneralId: event.defender.generalId!,
        attackerFactionId: event.attacker.factionId, defenderFactionId: event.defender.factionId,
        attackerRegion: buildingStyleToRegionType(getGeneralCulture(event.attacker.generalId!))!,
        defenderRegion: buildingStyleToRegionType(getGeneralCulture(event.defender.generalId!))!,
        attackerTroops: event.attacker.troops, defenderTroops: event.defender.troops,
        classicBattle: true, historicalWinner: event.winner, forceClearWeather: true,
    };
}

/** 只在子文档运行。帧间只传显示文字和本地控制，不持有主局对象。 */
export function startChangpingScene(): void {
    const host = window.frameElement!;
    const report = (status: string) => host.dispatchEvent(new CustomEvent('changping-state', { detail: status }));
    document.body.replaceChildren();
    document.body.style.background = '#1b1c16';
    setGameModeProvider(() => 'centenarian');
    const event = getWorldWarEvent('evt_0308');
    if (!event) return;
    setCentenarianYearProvider(() => event.year);
    const layer = new Scene13WarLayer();
    let done = false, paused = false, previous = performance.now(), last = '';
    const update = (text: string) => {
        if (text !== last) { last = text; report(text); }
    };
    const finish = (message: string) => {
        done = true;
        update(message);
    };
    layer.onDecision = () => finish('演示结束');
    const frame = (now: number) => {
        if (done) return;
        const dt = Math.min(0.08, Math.max(0, (now - previous) / 1000));
        previous = now;
        try {
            if (!paused) layer.tick(dt);
            if (done) return;
            const troops = layer.getLiveTroops();
            if (paused) update('演示暂停');
            else if (troops && layer.getDeployRemainingSec() <= 0) {
                update('演示余兵　秦 ' + troops.attacker.toLocaleString() + '　赵 ' + troops.defender.toLocaleString());
            } else update('列阵中');
            requestAnimationFrame(frame);
        } catch (error) {
            console.error('[长平战术演示]', error);
            finish('演示加载失败');
        }
    };
    window.addEventListener('changping-control', e => {
        const op = (e as CustomEvent<string>).detail;
        if (op === 'pause') paused = !paused;
        if (op === 'in' || op === 'out') {
            const zoom = layer.tacticalZoom * (op === 'in' ? 1.2 : 1 / 1.2);
            layer.setTacticalZoomKeepCenter(Math.max(0.45, Math.min(2.5, zoom)));
        }
    });
    window.addEventListener('keydown', e => {
        if (e.key === 'Escape') host.dispatchEvent(new Event('changping-close'));
    });
    window.addEventListener('pagehide', () => { done = true; layer.stop('changping-close'); }, { once: true });
    try {
        layer.start(changpingSceneInit());
        if (!layer.isActive()) { finish('演示加载失败'); return; }
        requestAnimationFrame(frame);
    } catch (error) {
        console.error('[长平战术演示]', error);
        finish('演示加载失败');
    }
}
