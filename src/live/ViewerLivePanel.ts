/**
 * YouTube 单平台直播互动面板。
 * 战术模式嵌入顶部控制栏，战略模式仅在直播已连接或按 F9 测试时贴底显示。
 * 晋级赛和乱斗只写怎么出兵；历史模式和史实战役暂时还写押注。真钱（Super Chat）先放一边，面板不显示。
 */
import type { ViewerLive } from './ViewerLive';
import { TroopStrip } from './TroopStrip';
import type { YouTubeOfficialBridge } from './YouTubeOfficialBridge';

const PANEL_ID = 'viewer-live-panel';
const FONT = "'Noto Serif SC', 'SimSun', serif";
const FS = { title: 15, main: 14, sub: 13, small: 12 } as const;
const FS_S13 = { title: 13.5, main: 13, sub: 12, small: 12 } as const;
const DESIGN_WIDTH = 1920;

export class ViewerLivePanel {
    private root: HTMLDivElement;
    private contentRow: HTMLDivElement;
    private body: HTMLDivElement;
    private toggleBtn: HTMLButtonElement;
    private dev: HTMLDivElement;
    private devOpen = false;
    // 🔴 [2026-11-13 主人令「控将开局最小化」]
    private collapsed = true;
    private inScene13Bar = false;
    private lastBodyHtml = '';
    private ytStatusEl: HTMLDivElement | null = null;
    private ytVideoInput: HTMLInputElement | null = null;
    /** 即时战斗（`?quickbattle=1`） */
    private readonly duel = new URLSearchParams(window.location.search).has('quickbattle');
    /** 乱斗的观众提示条；晋级赛那条由 QuickBattle 画 */
    private readonly strip = this.duel ? null : new TroopStrip();

    constructor(private readonly live: ViewerLive, private readonly link: YouTubeOfficialBridge) {
        this.root = document.createElement('div');
        this.root.id = PANEL_ID;
        this.contentRow = document.createElement('div');
        this.contentRow.style.cssText = 'display:flex; align-items:center; justify-content:center; gap:8px;';
        this.body = document.createElement('div');
        this.toggleBtn = document.createElement('button');
        this.toggleBtn.type = 'button';
        this.toggleBtn.style.cssText = `
            flex-shrink:0; height:20px; padding:0 8px;
            background:linear-gradient(180deg, rgba(32,25,18,0.96) 0%, rgba(18,14,10,0.98) 100%);
            border:1px solid rgba(212,175,55,0.45); border-radius:4px;
            color:#dfc28c; font-family:${FONT}; font-size:11px; font-weight:700;
            display:inline-flex; align-items:center; justify-content:center; gap:4px;
            box-shadow:0 2px 8px rgba(0,0,0,0.45);
            cursor:pointer; white-space:nowrap; user-select:none; transition:all 0.2s ease;`;
        this.toggleBtn.addEventListener('mouseenter', () => {
            this.toggleBtn.style.color = '#ffd700';
            this.toggleBtn.style.borderColor = 'rgba(255, 215, 0, 0.85)';
            this.toggleBtn.style.background = 'rgba(45, 36, 26, 0.98)';
        });
        this.toggleBtn.addEventListener('mouseleave', () => {
            this.toggleBtn.style.color = '#dfc28c';
            this.toggleBtn.style.borderColor = 'rgba(212, 175, 55, 0.45)';
            this.toggleBtn.style.background = 'linear-gradient(180deg, rgba(32,25,18,0.96) 0%, rgba(18,14,10,0.98) 100%)';
        });
        this.toggleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            this.collapsed = !this.collapsed;
            this.syncCollapsedState();
            this.render();
        });
        this.contentRow.append(this.body, this.toggleBtn);
        this.dev = document.createElement('div');
        this.buildDev();
        this.applyStrategicBottomStyle();
        this.root.append(this.dev, this.contentRow);
        document.body.appendChild(this.root);
        this.syncCollapsedState();
        window.addEventListener('keydown', (e) => {
            if (e.key !== 'F9') return;
            e.preventDefault();
            this.devOpen = !this.devOpen;
            if (this.devOpen) this.collapsed = false;
            this.syncCollapsedState();
            this.render();
        }, true); // 捕获阶段：光标在输入框里时输入框会 stopPropagation，F9 漏给 Edge 变成阅读模式
        window.addEventListener('resize', () => this.updatePosition());
        window.setInterval(() => { this.render(); this.strip?.paint(this.live.chatOn() ? this.live.troopBoard() : null); }, 300);
        this.render();
    }

    public setCollapsed(collapsed: boolean): void {
        if (this.collapsed === collapsed) return;
        this.collapsed = collapsed;
        this.syncCollapsedState();
        this.render();
    }

    private syncCollapsedState(): void {
        this.body.style.display = this.collapsed ? 'none' : 'block';
        this.dev.style.display = !this.collapsed && this.devOpen ? 'block' : 'none';
        if (this.collapsed) {
            this.toggleBtn.innerHTML = this.inScene13Bar ? '<span>▼</span><span>弹幕</span>' : '<span>▲</span><span>弹幕</span>';
            this.toggleBtn.title = '展开弹幕面板';
            if (!this.inScene13Bar) {
                this.root.style.background = 'transparent';
                this.root.style.border = 'none';
                this.root.style.borderRadius = '0';
                this.root.style.padding = '0';
                this.root.style.boxShadow = 'none';
            }
        } else {
            this.toggleBtn.innerHTML = this.inScene13Bar ? '<span>▲</span><span>收起</span>' : '<span>▼</span><span>收起</span>';
            this.toggleBtn.title = '收起弹幕面板';
            if (!this.inScene13Bar) {
                this.root.style.background = 'linear-gradient(180deg, rgba(28,22,16,0.94) 0%, rgba(12,10,8,0.96) 100%)';
                this.root.style.border = '1px solid rgba(212,175,55,0.65)';
                this.root.style.borderRadius = '8px';
                this.root.style.padding = '4px 14px';
                this.root.style.boxShadow = '0 4px 16px rgba(0,0,0,0.6), inset 0 1px 1px rgba(255,225,130,0.22)';
            }
        }
    }

    private applyStrategicBottomStyle(): void {
        const bg = this.collapsed
            ? 'transparent'
            : 'linear-gradient(180deg, rgba(28,22,16,0.94) 0%, rgba(12,10,8,0.96) 100%)';
        const border = this.collapsed ? 'none' : '1px solid rgba(212,175,55,0.65)';
        const radius = this.collapsed ? '0' : '8px';
        const pad = this.collapsed ? '0' : '4px 14px';
        const shadow = this.collapsed ? 'none' : '0 4px 16px rgba(0,0,0,0.6), inset 0 1px 1px rgba(255,225,130,0.22)';

        this.root.style.cssText = `
            position:fixed; left:50%; bottom:0; top:auto; transform:translateX(-50%); transform-origin:bottom center;
            z-index:${this.duel ? 20060 : 10054}; width:max-content; max-width:94vw; display:block;
            background:${bg}; border:${border}; border-radius:${radius};
            padding:${pad}; color:#f5e6c8; font-family:${FONT}; font-size:${FS.sub}px; line-height:1.35;
            box-shadow:${shadow};
            pointer-events:auto; user-select:none;`;
        this.contentRow.style.alignItems = 'flex-end';
        this.dev.style.cssText = `display:${!this.collapsed && this.devOpen ? 'block' : 'none'}; width:380px; margin:0 auto 8px; padding-bottom:8px; border-bottom:1px dashed rgba(212,175,55,0.4); font-size:13px; line-height:1.5; text-align:left;`;
    }

    private applyScene13MergedStyle(): void {
        this.root.style.cssText = `
            order:10; position:relative; display:inline-flex; align-items:center; justify-content:center;
            width:auto; padding-left:8px; margin-left:2px;
            border-left:1px solid rgba(212,175,55,0.34);
            color:#f5e6c8; font-family:${FONT}; font-size:${FS_S13.sub}px; line-height:1.2;
            pointer-events:auto; user-select:none;`;
        this.contentRow.style.alignItems = 'center';
        this.dev.style.cssText = `display:${!this.collapsed && this.devOpen ? 'block' : 'none'}; position:absolute; top:calc(100% + 8px); right:0; width:380px; padding:10px 12px; background:rgba(18,14,10,0.96); border:1px solid rgba(212,175,55,0.6); border-radius:8px; box-shadow:0 6px 20px rgba(0,0,0,0.7); font-size:13px; line-height:1.5; text-align:left; z-index:10060; white-space:normal;`;
    }

    private updatePosition(): void {
        const s13Bar = document.getElementById('player-scene13-bar');
        const s13Active = !!(s13Bar && s13Bar.style.display !== 'none');
        if (s13Active && s13Bar) {
            if (!this.inScene13Bar || this.root.parentElement !== s13Bar) {
                this.inScene13Bar = true;
                this.root.append(this.contentRow, this.dev);
                this.applyScene13MergedStyle();
                this.syncCollapsedState();
                s13Bar.appendChild(this.root);
            }
            return;
        }
        if (this.inScene13Bar || this.root.parentElement !== document.body) {
            this.inScene13Bar = false;
            this.root.append(this.dev, this.contentRow);
            this.applyStrategicBottomStyle();
            this.syncCollapsedState();
            document.body.appendChild(this.root);
        }
        let bottomPx = 0;
        const combatCenter = document.querySelector<HTMLElement>('.combat-center');
        if (combatCenter && combatCenter.style.display !== 'none' && combatCenter.offsetHeight > 0) {
            const top = combatCenter.getBoundingClientRect().top;
            if (top > 0 && top < window.innerHeight) bottomPx = Math.max(6, Math.round(window.innerHeight - top + 6));
        }
        // 避开左下角时间/存档面板（#game-time-hud）与右下角小地图（.world-minimap）
        let leftEdge = 12;
        let rightEdge = window.innerWidth - 12;
        if (bottomPx < 220) {
            const timeHud = document.getElementById('game-time-hud');
            if (timeHud && timeHud.style.display !== 'none' && timeHud.offsetWidth > 0) {
                leftEdge = Math.max(leftEdge, Math.ceil(timeHud.getBoundingClientRect().right + 8));
            }
            const miniMap = document.querySelector<HTMLElement>('.world-minimap');
            if (miniMap && miniMap.style.display !== 'none' && miniMap.offsetWidth > 0) {
                rightEdge = Math.min(rightEdge, Math.floor(miniMap.getBoundingClientRect().left - 8));
            }
        }
        const availWidth = Math.max(320, rightEdge - leftEdge);
        const centerX = Math.round((leftEdge + rightEdge) / 2);
        let scale = Math.round(Math.max(1, window.innerWidth / DESIGN_WIDTH) * 100) / 100;
        const naturalWidth = this.root.offsetWidth;
        if (this.collapsed) {
            scale = 1;
        } else if (naturalWidth > 0 && naturalWidth * scale > availWidth) {
            scale = Math.max(0.65, Math.floor((availWidth / naturalWidth) * 100) / 100);
        }
        this.root.style.left = `${centerX}px`;
        this.root.style.bottom = `${bottomPx}px`;
        this.root.style.transform = `translateX(-50%) scale(${scale})`;
    }

    private render(): void {
        const s = this.live.snapshot();
        this.updatePosition();
        this.root.style.display = this.inScene13Bar ? 'inline-flex' : 'block';
        this.syncCollapsedState();
        const chat = s.lastChatAgo < 0 ? '还没收到弹幕' : `最近弹幕 ${s.lastChatAgo} 秒前`;
        if (this.ytStatusEl) {
            const vid = this.link.getVideo();
            const isConnected = (s.yt || '').includes('已连接');
            this.ytStatusEl.style.color = isConnected ? '#7cd4a0' : '#ffd700';
            this.ytStatusEl.textContent = `${s.yt || s.platform || '本地 YouTube 服务未连接'}${vid ? ` (${vid})` : ''} · ${chat}`;
        }
        if (this.ytVideoInput && document.activeElement !== this.ytVideoInput && !this.ytVideoInput.value.trim()) {
            const vid = this.link.getVideo();
            if (vid) this.ytVideoInput.value = vid;
        }
        if (this.collapsed) return;
        const f = this.inScene13Bar ? FS_S13 : FS;
        const esc = (t: string) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));
        const b = (t: string) => `<b style="color:#ffd700;">${t}</b>`;
        const sep = `<span style="color:rgba(212,175,55,0.45);margin:0 2px;">｜</span>`;
        const platform = (this.devOpen && !this.inScene13Bar)
            ? `<div style="font-size:13px;color:#8fd3ff;margin-bottom:4px;text-align:center;">${esc(s.platform || '本地 YouTube 服务未连接')}　${chat}${s.yt ? '<br>' + esc(s.yt) : ''}</div>`
            : '';
        const titleBadge = `<span style="font-size:${f.title}px;color:#ffd700;font-weight:900;letter-spacing:1px;text-shadow:0 1px 2px rgba(0,0,0,0.9);">📢 弹幕助阵</span>`;

        const subItems: string[] = [];
        const g = s.goal;
        if (s.yt || g.likes > 0 || g.subs > 0) {
            const pct = Math.min(100, Math.round(g.likeProg / g.likeStep * 100));
            const statTxt = this.inScene13Bar
                ? `赞${b(`${g.likeProg}/${g.likeStep}`)}${g.subs > 0 ? `·订${b(String(g.subs))}` : ''}·在线${b(String(g.viewers))}·在场${b(String(g.present))}`
                : `点赞 ${b(`${g.likeProg}/${g.likeStep}`)} 发分${g.subs > 0 ? ` · 订阅 ${b(String(g.subs))}` : ''} · 在线 ${b(String(g.viewers))} · 在场 ${b(String(g.present))}`;
            subItems.push(
                `<span style="display:inline-flex;align-items:center;gap:4px;">${statTxt}`
                + `<span style="display:inline-block;width:${this.inScene13Bar ? 32 : 44}px;height:5px;background:#3a2a16;border-radius:3px;overflow:hidden;vertical-align:middle;"><span style="display:block;height:5px;width:${pct}%;background:#d4af37;"></span></span></span>`
            );
        }
        if (s.top.length && !s.troopMode) {
            subItems.push(`<span>积分：${s.top.slice(0, this.inScene13Bar ? 2 : 3).map((t) =>
                `<span style="white-space:nowrap;${t.n > 0 ? 'color:#ffd700;' : ''}">${esc(t.name)} <b>${t.n}</b></span>`).join('　')}</span>`);
        }
        if (s.log.length) {
            const lastLog = esc(s.log[s.log.length - 1]);
            subItems.push(`<span title="${lastLog}" style="color:#cdbb95;display:inline-block;max-width:${this.inScene13Bar ? 140 : 210}px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:bottom;">${lastLog}</span>`);
        }

        // 🔴 [2026-10-29 主人令「把这些信息放到玩家信息面板，设计一行就行」]
        // 直播信息（点赞发分、在线、在场、积分）整合成单行，不再独立悬挂第二行
        const liveInfoPart = subItems.length
            ? `${sep}<span style="display:inline-flex;align-items:center;gap:6px;font-size:${f.small}px;">${subItems.join(sep)}</span>`
            : '';

        const teams = s.bet.teams;
        let mainRow: string;
        if (s.troopMode) {
            const how = teams ? `弹幕发 ${b('1')}，${b(esc(teams[0]))}出一队兵 · 发 ${b('2')}，${b(esc(teams[1]))}出一队兵`
                + `<span style="font-size:${f.sub}px;color:#e0cfa9;"> 已出 ${b(String(s.bet.troops[0]))} 队对 ${b(String(s.bet.troops[1]))} 队，赢了还兵符</span>`
                : s.on ? '这一场不收援兵' : `开战后弹幕发 ${b('1')} 帮攻方，发 ${b('2')} 帮守方，各出一队兵`;
            mainRow = `<div style="display:flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;">${titleBadge}${sep}<span style="font-size:${f.main}px;">${how}</span>${liveInfoPart}</div>`;
        } else         if (this.duel) {
            const [stakeA, stakeD, stakeT] = s.bet.stakes;
            // 即时战斗里的史实战役：乱入者／维序者／平局
            const n1 = '乱入者', n2 = '维序者';
            const betState = s.bet.open ? `${b('押1')}/${b('押2')}/${b('押平')} 押注中` : '交战中';
            const stakeTxt = `乱${b(String(stakeA))} 维${b(String(stakeD))} 平${b(String(stakeT))}`;
            const betLine = `<span style="font-size:${f.main}px;">${b(n1)} 对 ${b(n2)}（${betState}）`
                + `<span style="font-size:${f.sub}px;color:#e0cfa9;"> ${stakeTxt}</span></span>`;
            mainRow = `<div style="display:flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;">${titleBadge}${sep}${betLine}${liveInfoPart}</div>`;
        } else if (s.on) {
            const [stakeA, stakeD, stakeT] = s.bet.stakes;
            const phaseText = s.bet.open
                ? `⏳ 押注 ${b(`${Math.max(1, s.bet.remainSec)}秒`)}：${b('押1 分')}/${b('押2 分')}/${b('押平 分')}`
                : `⚔️ 乱入者(${s.counts[0]}人·押${b(String(stakeA))}) VS 维序者(${s.counts[1]}人·押${b(String(stakeD))})${stakeT > 0 ? `·平(押${b(String(stakeT))})` : ''}`;
            mainRow = `<div style="display:flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;">${this.inScene13Bar ? '' : titleBadge + sep}<span style="font-size:${f.main}px;">${phaseText}</span>${liveInfoPart}</div>`;
        } else {
            mainRow = `<div style="display:flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;">${titleBadge}${sep}<span style="font-size:${f.sub}px;color:#dfc28c;">开战后可以押注</span>${liveInfoPart}</div>`;
        }

        const nextHtml = platform + mainRow;
        if (this.lastBodyHtml !== nextHtml) {
            this.lastBodyHtml = nextHtml;
            this.body.innerHTML = nextHtml;
            this.updatePosition();
        }
    }

    private buildDev(): void {
        const label = document.createElement('div');
        label.textContent = '本地模拟测试（按 F9 收起；不能代替真实 YouTube 直播验收）';
        label.style.cssText = 'color:#8fd3ff;font-weight:700;margin-bottom:4px;';
        const name = document.createElement('input');
        name.value = '测试观众1';
        name.style.cssText = 'width:100%;box-sizing:border-box;margin-bottom:6px;background:#221a12;color:#f3e6c8;border:1px solid #6b5a3a;padding:3px 6px;';
        const cmdInput = document.createElement('input');
        cmdInput.placeholder = '输入弹幕回车发送（如：1 / 2 / 兵符）';
        cmdInput.style.cssText = name.style.cssText;
        cmdInput.addEventListener('keydown', (e) => {
            e.stopPropagation();
            if (e.key !== 'Enter' || !cmdInput.value.trim()) return;
            this.live.onChat(name.value, cmdInput.value.trim());
            cmdInput.value = '';
            this.render();
        });
        const row = (items: string[], onClick: (w: string) => void) => {
            const r = document.createElement('div');
            r.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;margin-bottom:6px;';
            for (const w of items) {
                const btn = document.createElement('button');
                btn.textContent = w;
                btn.style.cssText = 'flex:1;min-width:34px;padding:3px 4px;background:#3a2a16;color:#ffd700;border:1px solid #8a6a2a;border-radius:4px;cursor:pointer;';
                btn.addEventListener('click', () => onClick(w));
                r.appendChild(btn);
            }
            return r;
        };
        const send = (w: string) => { this.live.onChat(name.value, w, false); this.render(); };
        const ytLabel = document.createElement('div');
        ytLabel.textContent = '本场 YouTube 直播网址（免配额直连，回车或点「连接」）：';
        ytLabel.style.cssText = 'color:#8fd3ff;font-weight:700;margin-bottom:2px;';
        const ytStatus = document.createElement('div');
        ytStatus.style.cssText = 'color:#ffd700;font-size:12px;margin-bottom:4px;word-break:break-all;';
        this.ytStatusEl = ytStatus;
        const ytRow = document.createElement('div');
        ytRow.style.cssText = 'display:flex;gap:6px;margin-bottom:8px;align-items:center;';
        const ytVideo = document.createElement('input');
        ytVideo.value = this.link.getVideo();
        ytVideo.placeholder = '粘贴直播网址（如 https://youtube.com/live/xxxx）';
        ytVideo.style.cssText = 'flex:1;min-width:0;box-sizing:border-box;background:#221a12;color:#f3e6c8;border:1px solid #6b5a3a;padding:4px 6px;';
        this.ytVideoInput = ytVideo;
        const ytBtn = document.createElement('button');
        ytBtn.type = 'button';
        ytBtn.textContent = '连接直播';
        ytBtn.style.cssText = 'flex-shrink:0;padding:4px 10px;background:#3a2a16;color:#ffd700;border:1px solid #d4af37;border-radius:4px;font-weight:700;cursor:pointer;';
        const doConnect = () => {
            const val = ytVideo.value.trim();
            if (!val) return;
            ytBtn.textContent = '连接中…';
            void this.link.configure('', val).then((ok) => {
                ytBtn.textContent = ok ? '已连接' : '连接直播';
                if (ok) ytVideo.value = this.link.getVideo() || val;
                this.render();
            });
        };
        ytBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            doConnect();
        });
        ytVideo.addEventListener('keydown', (e: KeyboardEvent) => {
            e.stopPropagation();
            if (e.key !== 'Enter') return;
            doConnect();
        });
        ytRow.append(ytVideo, ytBtn);
        const modeRows: (HTMLElement | Node)[] = [row(['1', '2', '兵符'], send)];
        if (this.duel) {
            const betLabel = document.createElement('div');
            betLabel.textContent = '史实战役下注：';
            betLabel.style.cssText = 'color:#8fd3ff;font-size:12px;margin-bottom:2px;';
            modeRows.push(betLabel, row(['押1 5', '押2 5', '押和 2'], send));
        }
        this.dev.append(
            ytLabel, ytStatus, ytRow, label, name, cmdInput,
            ...modeRows,
            row(['点赞+10', '订阅+1', '在线+5'], (w) => {
                const g = this.live.snapshot().goal;
                if (w === '点赞+10') {
                    this.live.onLikeTotal(g.likes);
                    this.live.onLikeTotal(g.likes + 10);
                } else if (w === '订阅+1') {
                    this.live.onSubTotal(g.subs);
                    this.live.onSubTotal(g.subs + 1);
                } else {
                    this.live.onViewers(g.viewers);
                    this.live.onViewers(g.viewers + 5);
                }
                this.render();
            }),
        );
    }
}
