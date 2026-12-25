/** 盖住战略地图的底幕：开局画面、进战场前的等待画面都画在它上面；选队画面自己有一张面板，底下露的也是这层战场图 */
import { escapeHtml, fitPortraits, sideHtml, talesHtml, topHtml, type StageSide } from './MatchStage';

/** 选队画面每次存下这一场是谁打谁，重开网页时开局画面先报出来（那时游戏还没加载完，读不到签表） */
const NEXT_KEY = 'mapwar.quickbattle.next';
export interface NextMatch { round: string; no: number; names: [string, string] }

export function rememberNextMatch(next: NextMatch | null): void {
    try {
        if (next) localStorage.setItem(NEXT_KEY, JSON.stringify(next));
        else localStorage.removeItem(NEXT_KEY);
    } catch { /* 存不了就不预告 */ }
}

function nextMatch(): NextMatch | null {
    try {
        const v = JSON.parse(localStorage.getItem(NEXT_KEY) ?? 'null') as NextMatch | null;
        return v && typeof v.round === 'string' && typeof v.no === 'number' && Array.isArray(v.names) && v.names.length === 2 ? v : null;
    } catch {
        return null;
    }
}

export interface BackdropMatchup {
    /** 左上：哪一轮，或战型 */
    round: string;
    /** 左上小字 */
    note?: string;
    title: string;
    place?: string;
    att: StageSide;
    def: StageSide;
    /** 两家小史；只给一条就占满整行 */
    tales: string[];
    /** 不放小史，改放这一段（决赛放两队一路胜过谁） */
    foot?: string;
}

const LOAD_HTML = '<div class="ms-load"><span class="ms-load-text"></span><span class="ms-tell"></span><div class="ms-bar"><i></i></div><span class="ms-load-num"></span></div>';

/** 开局画面。没有存下对阵就只报赛事 */
export function coverHtml(next: NextMatch | null): string {
    const size = next ? Math.min(190, Math.floor(2200 / (next.names[0].length + next.names[1].length + 1))) : 190;
    const [head, title, note] = next
        ? ['MAPWAR 文明晋级赛', `<span class="ms-red">${escapeHtml(next.names[0])}</span><i>对</i><span class="ms-blue">${escapeHtml(next.names[1])}</span>`,
            `${escapeHtml(next.round)}，第 ${next.no} 场，即将开战`]
        : ['MAPWAR 即时战斗', '万国名将', '文明晋级赛　史实战役　随机战役'];
    return `<div class="ms-cover"><small>${head}</small><h1 style="font-size:calc(var(--u) * ${size})">${title}</h1><p>${note}</p></div>${LOAD_HTML}`;
}

export type HomeMode = 'tournament' | 'classic' | 'random';
export const HOME_TITLES: Record<HomeMode, string> = { tournament: '文明晋级赛', classic: '史实战役', random: '随机战役' };

/** 首页：三种玩法并排 */
export function homeHtml(classicCount: number, next: NextMatch | null): string {
    const cards: [HomeMode, string, string, string][] = [
        ['tournament', HOME_TITLES.tournament, '64 个文明各出五将<br>单场淘汰，决出冠军',
            next ? `接着打　${next.round}，第 ${next.no} 场<br>${escapeHtml(next.names[0])} 对 ${escapeHtml(next.names[1])}` : '抽签开新一届'],
        ['classic', HOME_TITLES.classic, '从史书里挑一场仗<br>请当年的名将重打一遍', `共 ${classicCount} 场<br>按年份、战型、战役名查找`],
        ['random', HOME_TITLES.random, '不同时代的名将对阵<br>双方可以自己挑', '攻城战、野战、海战<br>不挑就随机抽'],
    ];
    return `<div class="ms-home"><small>MAPWAR 即时战斗</small><div class="ms-home-cards">${cards.map(([mode, title, text, more]) =>
        `<button type="button" class="ms-home-card" data-mode="${mode}"><strong>${title}</strong><p>${text}</p><em>${more}</em></button>`).join('')}</div><p class="ms-home-auto"></p></div>`;
}

/** 等待画面 */
export function matchHtml(m: BackdropMatchup): string {
    return `${topHtml(`<b>${escapeHtml(m.round)}</b>${escapeHtml(m.note ?? '')}`, m.title, m.place ? `<span>战场　${escapeHtml(m.place)}</span>` : '')}
        <div class="ms-pair">${sideHtml(m.att)}<span class="ms-vs">VS</span>${sideHtml(m.def)}</div>
        ${m.foot ?? talesHtml(m.tales)}
        ${LOAD_HTML}`;
}

export class Backdrop {
    private readonly el = document.createElement('div');
    private readonly stage = document.createElement('div');
    private done = -1;

    constructor() {
        this.el.id = 'quick-battle-backdrop';
        this.el.innerHTML = '<div class="qbb-bg"></div><div class="qbb-shade"></div>';
        this.stage.className = 'ms-stage';
        // 只有直播版开页就打下一场，别的版本开页先到首页，不预告对阵
        this.stage.innerHTML = coverHtml(import.meta.env.MODE === 'live' ? nextMatch() : null);
        this.el.appendChild(this.stage);
        document.body.appendChild(this.el);
        window.addEventListener('resize', () => fitPortraits(this.stage));
        this.show(true);
    }

    show(v: boolean): void {
        const d = v ? '' : 'none';
        if (this.el.style.display !== d) this.el.style.display = d;
        document.body.classList.toggle('qb-backdrop-on', v);
    }

    /** 首页。touched：主人动了鼠标，正在挑 */
    home(classicCount: number, pick: (mode: HomeMode) => void, touched: () => void): void {
        this.stage.style.display = '';
        this.stage.innerHTML = homeHtml(classicCount, nextMatch());
        for (const b of this.stage.querySelectorAll<HTMLButtonElement>('.ms-home-card')) b.onclick = () => pick(b.dataset.mode as HomeMode);
        // 画面自己变动也会触发 mousemove，位移是零的不算
        this.stage.querySelector<HTMLElement>('.ms-home')!.onmousemove = (e) => { if (e.movementX || e.movementY) touched(); };
    }

    /** 首页最下面一行：几秒后自动开始哪一种 */
    homeNote(text: string): void {
        const note = this.stage.querySelector('.ms-home-auto');
        if (note) note.textContent = text;
    }

    /** 等待画面 */
    match(data: BackdropMatchup): void {
        this.done = -1;
        this.stage.style.display = '';
        this.stage.innerHTML = matchHtml(data);
        fitPortraits(this.stage);
    }

    /** 只留战场图，上面归选队画面 */
    idle(): void {
        this.stage.style.display = 'none';
        this.stage.replaceChildren();
    }

    /** 走到几成（0～1），按实际做完的份数给 */
    progress(done: number, text: string): void {
        const label = this.stage.querySelector('.ms-load-text'), bar = this.stage.querySelector<HTMLElement>('.ms-bar i');
        if (!label || !bar) return;
        if (label.textContent !== text) label.textContent = text;
        if (done === this.done) return;
        this.done = done;
        bar.style.setProperty('--done', done.toFixed(3));
        this.stage.querySelector('.ms-load-num')!.textContent = `${Math.round(done * 100)}%`;
    }
}
