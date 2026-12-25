import type { GameApp } from '../app/GameApp';
import { getGameMode } from '../data/generalOnStage';
import { getWorldWarEvent, startSlot, seasonSlot } from '../data/chronicle/WorldWarEvents';
import { isWorldWarActive, worldWarDeparture } from '../data/chronicle/ChronicleWorldSim';
import { GameTime } from '../app/GameTime';
import './changping.css';

const params = new URLSearchParams(location.search);
export const previewChangpingMap = params.get('atlas') === 'changping';
export const isChangpingDemo = params.get('demo') === 'changping' && !previewChangpingMap;

export function installChangping(app: GameApp, play: () => void, openMap: (id: string) => void): void {
    const event = getWorldWarEvent('evt_0308');
    if (!event) return;
    const time = app.timeSystem;
    const locate = () => {
        app.cameraFollowUI.parkCamera();
        app.map.getLeafletMap().panTo([event.lat, event.lng], { animate: false });
    };
    const panel = document.createElement('section');
    panel.className = 'cp-bar';
    panel.hidden = true;
    panel.innerHTML = `
        <div><strong>长平之战</strong><span class="cp-phase"></span></div>
        <button class="cp-atlas">查看势力</button>
        <button class="cp-locate">定位长平</button>
        <button class="cp-watch">进入战术地图</button>
        <button class="cp-restart">重看开战</button>`;
    const dialog = document.createElement('dialog');
    dialog.className = 'cp-stage';
    dialog.setAttribute('aria-label', '长平之战战术演示');
    dialog.innerHTML = `
        <header>
            <button class="cp-back">‹ 返回战略</button>
            <strong>长平之战</strong><span>战术演示</span>
            <span class="cp-live"></span>
        </header>
        <section class="cp-field"></section>
        <footer>
            <div class="cp-teams"></div>
            <span class="cp-status"></span>
            <div class="cp-controls">
                <button data-op="out" aria-label="缩小战术图">−</button>
                <button data-op="in" aria-label="放大战术图">+</button>
                <button data-op="pause">暂停演示</button>
                <button data-op="replay">重播</button>
            </div>
        </footer>`;
    document.body.append(panel, dialog);
    const watch = panel.querySelector<HTMLButtonElement>('.cp-watch')!;
    const restart = panel.querySelector<HTMLButtonElement>('.cp-restart')!;
    const field = dialog.querySelector<HTMLElement>('.cp-field')!;
    const status = dialog.querySelector<HTMLElement>('.cp-status')!;
    const pause = dialog.querySelector<HTMLButtonElement>('[data-op=pause]')!;
    const side = (team: typeof event.attacker | typeof event.defender, count: number) =>
        team.factionName + ' · ' + team.name + ' ' + count.toLocaleString();
    dialog.querySelector('.cp-teams')!.textContent = '演示规模　' + side(event.attacker, event.attacker.troops) +
        '　/　' + side(event.defender, event.defender.troops);
    let pendingAuto = isChangpingDemo, autoAt = 0;
    const busy = () => app.scene13War.isActive() || app.battleScene?.isActive() || app.navalWar?.isActive();
    function mount() {
        const frame = document.createElement('iframe');
        frame.title = '长平 · 丹水河谷';
        status.textContent = '载入长平战场…';
        pause.textContent = '暂停演示';
        pause.disabled = true;
        frame.addEventListener('changping-state', e => {
            const text = (e as CustomEvent<string>).detail;
            status.textContent = text;
            pause.disabled = text === '演示结束' || text === '演示加载失败';
        });
        frame.addEventListener('changping-close', () => dialog.close());
        frame.src = '?scene=changping';
        field.replaceChildren(frame);
    }
    function open() {
        if (busy() || dialog.open || document.querySelector('dialog[open]')) return;
        pendingAuto = false;
        dialog.showModal();
        mount();
    }
    dialog.addEventListener('close', () => field.replaceChildren());
    dialog.addEventListener('keydown', e => e.stopPropagation());
    dialog.querySelector<HTMLButtonElement>('.cp-back')!.onclick = () => dialog.close();
    dialog.querySelectorAll<HTMLButtonElement>('[data-op]').forEach(b => {
        b.onclick = () => {
            const op = b.dataset.op;
            if (op === 'replay') { mount(); return; }
            field.querySelector('iframe')?.contentWindow?.dispatchEvent(new CustomEvent('changping-control', { detail: op }));
            if (op === 'pause') b.textContent = b.textContent === '暂停演示' ? '继续演示' : '暂停演示';
        };
    });
    watch.onclick = open;
    panel.querySelector<HTMLButtonElement>('.cp-atlas')!.onclick = () => {
        pendingAuto = false;
        openMap(event.id);
    };
    restart.onclick = () => location.reload();
    panel.querySelector<HTMLButtonElement>('.cp-locate')!.onclick = locate;
    const refresh = () => {
        const remaining = startSlot(event) - seasonSlot(time.getYear(), time.getSeason());
        const phase = remaining > 0 ? 'before' : remaining <= -event.duration ? 'after' : 'active';
        const active = isWorldWarActive(event.id);
        const demo = isChangpingDemo && getGameMode() === 'centenarian';
        const after = demo && (phase === 'after' || time.getYear() > event.year);
        panel.hidden = busy() || dialog.open || (!demo && !active);
        if (busy() && dialog.open) dialog.close();
        if (panel.hidden && !dialog.open) return;
        if (demo && active && pendingAuto) {
            if (!autoAt) autoAt = time.getElapsedGameSeconds() + 3;
            if (time.getElapsedGameSeconds() >= autoAt) open();
        }
        const label = active ? '秦赵交战中' : after ? '秦胜 · 长子归秦' :
            phase === 'before' ? '距夏季开战 ' + Math.ceil(time.getTimeToNextSeason() + (remaining - 1) * GameTime.SEASON_DURATION) + ' 秒' : '长平战例';
        const stamp = time.getFormattedDate() + '　' + label;
        panel.querySelector('.cp-phase')!.textContent = stamp;
        dialog.querySelector('.cp-live')!.textContent = '世界　' + stamp;
        watch.hidden = !active && !after;
        watch.textContent = after ? '战术回放' : '进入战术地图';
        restart.hidden = !after;
    };
    // 日历与结算只由现有 GameAppLoop 更新。此处轮询仅刷新观察入口。
    if (isChangpingDemo) {
        const start = worldWarDeparture(event.id) ?? { year: event.year, season: 0 };
        time.setSeason(start.season);
        app.jumpToYear(start.year);
        locate();
        if (time.isGamePaused()) play();
    }
    if (previewChangpingMap) openMap(event.id);
    refresh();
    window.setInterval(refresh, 250);
}
