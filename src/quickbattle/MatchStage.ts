/**
 * 对阵画面的共用部件：晋级赛选队画面（QuickBattle.renderTournament）和进战场前的等待画面（Backdrop）用同一套，
 * 两张摆法一模一样，观众看到的是同一张：开战后只是右上角的倒数换成战场、最下面一行换成载入进度。样式全在 MatchStage.css，尺寸单位 --u 见那里的文件头。
 */
import { COMBAT_UI_SCALE } from '../config/combat-ui-tokens';
import { applyPortraitAdjustToElement } from '../config/PortraitAdjust';
import { resolvePortraitSourceFacing, shouldMirrorPortraitForSide } from '../config/portrait_defaults';
import { DEFAULT_PORTRAIT_ADJUST } from '../data/portrait_adjust';
import { getCultureEmblemFile } from '../data/CultureEmblems';
import './MatchStage.css';

/** 原版立绘框的高（主人的单张调校都是按它调的） */
const PORTRAIT_FRAME_H = Math.round(550 * COMBAT_UI_SCALE);

export type StageRole = 'att' | 'def';

export interface StageGeneral {
    name: string;
    portrait: string;
    /** 武将自己的势力 */
    power: string;
    famous?: boolean;
}

export interface StageSide {
    role: StageRole;
    /** 队名：主势力的名字 */
    name: string;
    /** 队名后面的小牌：所属文化 */
    chip?: string;
    /** 文化键，取旗面图案当队徽 */
    culture?: string;
    generals: StageGeneral[];
    /** 队名下面那一行；不写就列主势力和助阵势力 */
    facts?: string[];
    /** 冠军／亚军 */
    rank?: string;
    /** 观众口令：1 或 2；不写就不出那条横幅 */
    command?: 1 | 2;
}

export function escapeHtml(s: string): string {
    return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
}

/** 这一队有哪些势力参战，按出场先后，不重复 */
function powersOf(generals: readonly StageGeneral[]): string[] {
    return [...new Set(generals.map((g) => g.power))];
}

/** 字多的名字缩小一点放全，不截断。宽度按 --u 的格数给 */
export function fitText(text: string, size: number, width: number): string {
    const fit = Math.floor(width / text.length);
    return fit < size ? ` style="font-size:calc(var(--u) * ${fit})"` : '';
}

/** 主势力是参赛选手，武将不够时另有助阵势力（12-26 主人改名，原叫填补势力；2026-12-25 主人「应该是有一个主势力，武将不够的话，然后有一个填补势力」） */
function powersHtml(side: StageSide): string {
    const fill = powersOf(side.generals).filter((x) => x !== side.name);
    return `<b>主势力</b><span>${escapeHtml(side.name)}</span>${fill.length ? `<b>助阵势力</b>${fill.map((x) => `<span>${escapeHtml(x)}</span>`).join('')}` : ''}`;
}

export function sideHtml(side: StageSide): string {
    const emblem = getCultureEmblemFile(side.culture);
    const solo = side.generals.length === 1;
    const team = side.generals.map((g, i) => {
        const mirror = shouldMirrorPortraitForSide(side.role === 'att' ? 'attacker' : 'defender', resolvePortraitSourceFacing(undefined, g.portrait));
        return `<li>
            <div class="ms-photo">${g.portrait
                ? `<div class="ms-scale"><div class="ms-turn"${mirror ? ' style="transform:scaleX(-1)"' : ''}><div class="ms-clip"><img src="${escapeHtml(g.portrait)}" data-portrait-path="${escapeHtml(g.portrait)}" alt=""></div></div></div>`
                : '<span class="ms-no-photo">⚔</span>'}${g.famous ? '<em>名将</em>' : ''}</div>
            <div class="ms-who">${solo ? '' : `<i>${i + 1}</i>`}<b${solo ? '' : fitText(g.name, 34, 190)}>${escapeHtml(g.name)}</b></div>
            <div class="ms-power"${solo ? '' : fitText(g.power, 28, 214)}>${escapeHtml(g.power)}</div></li>`;
    }).join('');
    const facts = side.facts
        ? side.facts.map((x) => `<span>${escapeHtml(x)}</span>`).join('')
        : powersHtml(side);
    return `<article class="ms-side ms-${side.role}">
        <header class="ms-head">
            ${emblem ? `<i class="ms-emblem" style="--emblem:url(/culture-emblems/faction/${emblem}_w.png)"></i>` : ''}
            <div class="ms-title">
                <div class="ms-name"><strong>${escapeHtml(side.name)}</strong>${side.chip ? `<span>${escapeHtml(side.chip)}</span>` : ''}${side.rank ? `<em${side.rank === '亚军' ? ' class="ms-second"' : ''}>${escapeHtml(side.rank)}</em>` : ''}</div>
                <div class="ms-facts">${facts}</div>
            </div>
        </header>
        <ol class="ms-team${solo ? ' ms-solo' : ''}">${team}</ol>
        ${side.command ? `<div class="ms-order">弹幕发<b>${side.command}</b><span>助${escapeHtml(side.name)}</span><small data-count="${side.command - 1}">出一队兵助阵</small></div>` : ''}
    </article>`;
}

/** 顶上一条：左边哪一轮，中间第几场，右边倒数或战场 */
export function topHtml(left: string, title: string, right: string): string {
    return `<header class="ms-top"><div class="ms-round">${left}</div><h1>${escapeHtml(title)}</h1><div class="ms-right">${right}</div></header>`;
}

/** 两家小史；只给一条就占满整行 */
export function talesHtml(tales: readonly string[]): string {
    return `<div class="ms-tale">${tales.map((t) => `<div><p>${escapeHtml(t)}</p></div>`).join('')}</div>`;
}

/** 决赛：两队各自一路胜过谁 */
export function roadHtml(roads: readonly { role: StageRole; name: string; beaten: readonly string[] }[]): string {
    return `<div class="ms-roads">${roads.map((r) =>
        `<div class="ms-road ms-${r.role}"><b>${escapeHtml(r.name)}一路胜过</b><div>${r.beaten.map((x) => `<span>${escapeHtml(x)}</span>`).join('')}</div></div>`).join('')}</div>`;
}

/** 立绘等比放进画面：只改整框大小，主人调好的单张位置原样套用 */
export function fitPortraits(root: HTMLElement): void {
    for (const photo of root.querySelectorAll<HTMLElement>('.ms-photo')) {
        // 图宽是高的四分之三。五人并排可以互相压一点，但最宽到自己那格的 1.6 倍，边上的人才不会被切掉
        const h = Math.min(photo.clientHeight, photo.clientWidth * 1.6 / .75);
        if (h > 0) photo.style.setProperty('--fit', (h / PORTRAIT_FRAME_H).toFixed(4));
        const img = photo.querySelector<HTMLImageElement>('img');
        if (!img?.dataset.portraitPath) continue;
        applyPortraitAdjustToElement(img, img.dataset.portraitPath, DEFAULT_PORTRAIT_ADJUST);
        const missing = () => { photo.querySelector('.ms-scale')?.replaceWith(Object.assign(document.createElement('span'), { className: 'ms-no-photo', textContent: '⚔' })); };
        if (img.complete && img.naturalWidth === 0) missing();
        else img.onerror = missing;
    }
}
