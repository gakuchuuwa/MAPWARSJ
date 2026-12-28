/**
 * 战场上的观众提示条：顶栏下面一行字，左右各写发几帮哪队、已有几队，中间亮回执；不接鼠标，不挡战场。
 * 晋级赛和乱斗同一条：晋级赛由 QuickBattle 画，乱斗由 ViewerLivePanel 画。
 */
import type { ViewerLive } from './ViewerLive';
import './TroopStrip.css';

export class TroopStrip {
    private readonly root = document.createElement('div');

    constructor() {
        this.root.id = 'troop-strip';
        this.root.hidden = true;
        this.root.append(...['ts-att', 'ts-note', 'ts-def'].map((cls) => {
            const span = document.createElement('span');
            span.className = cls;
            return span;
        }));
        document.body.appendChild(this.root);
    }

    paint(board: ReturnType<ViewerLive['troopBoard']>): void {
        this.root.hidden = !board;
        if (!board) return;
        const side = (f: 0 | 1): string => board.open ? `发 ${f + 1} 助${board.names[f]}${board.counts[f] ? ` · 已有 ${board.counts[f]} 队` : ''}` : '';
        [side(0), board.notice, side(1)].forEach((text, i) => {
            const span = this.root.children[i];
            if (span.textContent !== text) span.textContent = text;
        });
    }
}
