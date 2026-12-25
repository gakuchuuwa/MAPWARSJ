import {
    atSlot, maxYear, minYear, ordinal, ownershipChanges, parseYear, slot, yearAt, type AtlasDate,
} from './WorldAtlasHistory';
import { records, recordTime, yearLabel, type AtlasRecord } from './WorldAtlasEvents';

export type AtlasClock = {
    read: () => AtlasDate & { historical: boolean; paused: boolean; speed: number };
    togglePlayback: () => void;
    toggleSpeed: () => void;
    color: (faction: string) => string;
};

const seasons = '春夏秋冬';
// 事件表已覆盖到哪一年（随批次增加自动后移），之后的时段画斜纹表示「战事资料未覆盖」
const coveredTo = records.reduce((y, r) => Math.max(y, r.year), -550);
const when = (date: AtlasDate) => yearLabel(date.year) + ' 年 · ' + seasons[date.season];

/** 两条滑轨只写预览游标。播放、倍速仅在实时时间下可操作。 */
export class WorldAtlasTimeline {
    private readonly whole: HTMLInputElement;
    private readonly local: HTMLInputElement;
    private readonly input: HTMLInputElement;
    private readonly span: HTMLSelectElement;
    private readonly catalog: HTMLSelectElement;
    private selected: AtlasRecord | null = null;
    private readonly bars: HTMLCanvasElement;
    private readonly counts = ownershipChanges();
    private readonly resize: ResizeObserver;
    private left = -Infinity;
    private cursor: AtlasDate | null = null;
    private previous = '';
    private previewPlaying = false;
    private previewRateIndex = 0;
    private previewTimer = 0;
    private fineOpen = false;

    get preview(): AtlasDate | null { return this.cursor; }
    get record(): AtlasRecord | null { return this.selected; }

    constructor(
        private readonly root: HTMLElement,
        private readonly clock: AtlasClock,
        private readonly onChange: () => void,
    ) {
        root.className = 'wa-time';
        root.setAttribute('aria-label', '历史时间轴');
        root.innerHTML = `
          <div class="wat-bar">
            <div class="wat-group">
              <button class="wat-play" type="button">播放</button>
              <button class="wat-speed" type="button" aria-label="切换世界倍速">1×</button>
            </div>
            <div class="wat-group wat-stepping">
              <button class="wat-prev" type="button" aria-label="预览上一季">‹</button>
              <output></output>
              <button class="wat-next" type="button" aria-label="预览下一季">›</button>
            </div>
            <form class="wat-group">
              <input type="text" class="wat-year" aria-label="预览年份，公元前用前或负号" placeholder="年份 / 前260" maxlength="12" autocomplete="off">
              <button type="submit">预览</button>
            </form>
            <button class="wat-now" type="button" hidden>回到现在</button>
            <div class="wat-group wat-events">
              <button class="wat-earlier" type="button">上一场</button>
              <select class="wat-catalog" aria-label="按年浏览中国第一批登记战事"></select>
              <button class="wat-later" type="button">下一场</button>
            </div>
            <button class="wat-fine-toggle" type="button" aria-expanded="false">精调</button>
            <span class="wat-summary"></span>
          </div>
          <div class="wat-row">
            <div class="wat-label">全程</div>
            <div class="wat-axis">
              <canvas aria-label="中国第一批战事的登记场次，斜纹为资料范围外"></canvas>
              <i class="wat-live"></i><i class="wat-window"></i>
              <input class="wat-all" type="range" step="1" aria-label="全程选年">
              <div class="wat-marks"></div>
            </div>
          </div>
          <div class="wat-row wat-fine-row" hidden>
            <select class="wat-span" aria-label="局部时间范围">
              <option value="100">百年</option><option value="10" selected>十年</option><option value="1">一年</option>
            </select>
            <div class="wat-axis wat-fine">
              <div class="wat-intervals"></div>
              <input class="wat-local" type="range" step="1" aria-label="局部选季">
              <div class="wat-marks"></div>
            </div>
          </div>`;
        this.whole = root.querySelector('.wat-all')!;
        this.local = root.querySelector('.wat-local')!;
        this.input = root.querySelector('.wat-year')!;
        this.span = root.querySelector('.wat-span')!;
        this.catalog = root.querySelector('.wat-catalog')!;
        const option = (value: string, text: string) => {
            const item = document.createElement('option');
            item.value = value;
            item.textContent = text;
            this.catalog.appendChild(item);
        };
        option('', '中国战事 · ' + records.length + ' 场');
        records.forEach(r => option(r.id, r.row.名称 + '　' + recordTime(r)));
        this.catalog.onchange = () => {
            const r = records.find(r => r.id === this.catalog.value);
            if (r) this.pickRecord(r);
            else this.clearRecord();
        };
        this.bars = root.querySelector('canvas')!;
        this.whole.min = String(minYear);
        this.whole.max = String(maxYear);
        this.whole.oninput = () => { this.stopPreviewPlay(); this.chooseYear(yearAt(this.whole.valueAsNumber)); };
        this.local.oninput = () => { this.stopPreviewPlay(); this.chooseSeason(this.local.valueAsNumber); };
        this.span.onchange = () => this.render(true);
        this.el('.wat-prev').onclick = () => { this.stopPreviewPlay(); this.chooseSeason(slot(this.focus) - 1); };
        this.el('.wat-next').onclick = () => { this.stopPreviewPlay(); this.chooseSeason(slot(this.focus) + 1); };
        this.el('.wat-now').onclick = () => this.reset();
        this.el('.wat-fine-toggle').onclick = () => this.setFineOpen(!this.fineOpen);
        this.input.oninput = () => this.input.setCustomValidity('');
        root.querySelector('form')!.onsubmit = e => {
            e.preventDefault();
            const y = parseYear(this.input.value);
            if (y === null) {
                this.input.setCustomValidity('请输入' + yearLabel(yearAt(minYear)) + '年至' + yearAt(maxYear) + '年，纪年没有 0 年');
                this.input.reportValidity();
                return;
            }
            this.input.value = '';
            this.stopPreviewPlay();
            this.chooseYear(y);
        };
        this.el('.wat-play').onclick = () => {
            if (!this.cursor) this.clock.togglePlayback();
            else this.togglePreviewPlay();
            this.sync();
            if (this.cursor) this.render();
        };
        this.el('.wat-speed').onclick = () => {
            if (!this.cursor) this.clock.toggleSpeed();
            else this.previewRateIndex = (this.previewRateIndex + 1) % 3;
            this.sync();
            if (this.cursor) this.render();
        };
        let width = 0;
        this.resize = new ResizeObserver(() => {
            if (!root.clientWidth || root.clientWidth === width) return;
            width = root.clientWidth;
            this.paintBars();
            this.render(true);
        });
        this.resize.observe(root);
    }

    private el(selector: string): HTMLElement { return this.root.querySelector<HTMLElement>(selector)!; }
    private get focus(): AtlasDate { return this.cursor ?? this.clock.read(); }

    private setFineOpen(open: boolean): void {
        this.fineOpen = open;
        this.el('.wat-fine-row').hidden = !open;
        this.el('.wat-fine-toggle').setAttribute('aria-expanded', String(open));
    }

    private stopPreviewPlay(): void {
        this.previewPlaying = false;
        if (this.previewTimer) {
            clearInterval(this.previewTimer);
            this.previewTimer = 0;
        }
    }

    private togglePreviewPlay(): void {
        if (this.previewPlaying) {
            this.stopPreviewPlay();
            return;
        }
        this.previewPlaying = true;
        const rates = [1, 5, 10];
        this.previewTimer = window.setInterval(() => {
            if (!this.cursor || !this.previewPlaying) {
                this.stopPreviewPlay();
                return;
            }
            const step = rates[this.previewRateIndex];
            const nextOrd = Math.min(maxYear, ordinal(this.focus.year) + step);
            this.browse({ year: yearAt(nextOrd), season: this.focus.season }, true);
            if (nextOrd >= maxYear) {
                this.stopPreviewPlay();
                this.render();
            }
        }, 750);
    }

    private chooseYear(year: number): void {
        if (this.root.clientWidth < 560) this.span.value = '1';
        this.browse({ year, season: this.focus.season }, true);
    }

    pickRecord(record: AtlasRecord): void {
        this.stopPreviewPlay();
        this.setFineOpen(true);
        const date = record.start === null ? { year: record.year, season: this.focus.season } : atSlot(record.start);
        if (record.start === null && this.span.value === '1') this.span.value = '10';
        this.browse(date, true, record);
    }

    private chooseSeason(n: number): void {
        const r = this.selected;
        this.browse(atSlot(n), false, r && r.start !== null && n >= r.start && n < r.start + r.duration ? r : null);
    }

    clearRecord(): void {
        if (this.selected) this.browse(this.focus);
    }

    private browse(value: AtlasDate, center = false, record: AtlasRecord | null = null): void {
        this.selected = record;
        this.cursor = value;
        this.render(center);
        this.onChange();
    }

    reset(): void {
        this.stopPreviewPlay();
        this.setFineOpen(false);
        this.input.value = '';
        this.input.setCustomValidity('');
        if (this.cursor) {
            this.cursor = null;
            this.selected = null;
            this.render(true);
            this.onChange();
        }
    }

    sync(): void {
        const d = this.clock.read();
        const key = [slot(d), d.historical, d.paused, d.speed].join('/');
        if (key === this.previous) return;
        this.previous = key;
        this.root.hidden = !d.historical;
        if (this.root.hidden) { this.stopPreviewPlay(); this.cursor = this.selected = null; return; }
        this.render();
    }

    private render(center = false): void {
        const live = this.clock.read(), d = this.focus;
        const n = Math.min(maxYear, Math.max(minYear, ordinal(d.year))), size = Number(this.span.value);
        const play = this.root.querySelector<HTMLButtonElement>('.wat-play')!;
        const speed = this.root.querySelector<HTMLButtonElement>('.wat-speed')!;
        const previewRates = [1, 5, 10];
        play.disabled = speed.disabled = false;
        if (this.cursor) {
            play.textContent = this.previewPlaying ? '暂停' : '播放';
            speed.textContent = previewRates[this.previewRateIndex] + '年';
        } else {
            play.textContent = live.paused ? '播放' : '暂停';
            speed.textContent = live.speed + '×';
        }
        this.root.classList.toggle('is-preview', !!this.cursor);
        const yearOnly = this.selected?.start === null;
        this.root.classList.toggle('wat-year-only', yearOnly);
        this.el('output').textContent = (this.cursor ? '预览 ' : '当前 ') +
            (yearOnly ? yearLabel(d.year) + ' 年' : when(d));
        this.catalog.value = this.selected?.id ?? '';
        const index = this.selected ? records.indexOf(this.selected) : records.findIndex(r =>
            r.year > d.year || r.year === d.year && (r.start === null || r.start >= slot(d)));
        const position = index < 0 ? records.length : index;
        const link = (s: string, event?: AtlasRecord) => {
            const button = this.root.querySelector<HTMLButtonElement>(s)!;
            button.disabled = !event;
            button.title = event ? recordTime(event) + ' ' + event.row.名称 : '';
            button.onclick = event ? () => this.pickRecord(event) : null;
        };
        link('.wat-earlier', records[position - 1]);
        link('.wat-later', records[position + (this.selected ? 1 : 0)]);
        this.el('.wat-now').hidden = !this.cursor;
        this.root.querySelector<HTMLButtonElement>('.wat-prev')!.disabled = yearOnly || slot(d) <= minYear * 4;
        this.root.querySelector<HTMLButtonElement>('.wat-next')!.disabled = yearOnly || slot(d) >= maxYear * 4 + 3;
        const covered = d.year >= -550 && d.year <= coveredTo;
        const count = records.filter(r => r.year === d.year).length;
        this.el('.wat-summary').textContent = (covered ? '本年登记 ' + count + ' 场' : '战事资料未覆盖') +
            (n === ordinal(d.year) ? ' · 归属变更 ' + this.counts[n - minYear] + ' 条' : '');
        this.whole.valueAsNumber = n;
        this.whole.setAttribute('aria-valuetext', yearLabel(d.year) + ' 年');
        const pct = (v: number) => ((v - minYear) / (maxYear - minYear)) * 100 + '%';
        const marker = this.el('.wat-live');
        marker.hidden = ordinal(live.year) < minYear || ordinal(live.year) > maxYear;
        marker.style.left = pct(ordinal(live.year));
        // 局部拖动时固定窗口，防止滑块随选中年左右漂移。
        if (center || n < this.left || n >= this.left + size) {
            this.left = Math.max(minYear, Math.min(maxYear - size + 1, n - Math.floor(size / 2)));
            const right = this.left + size - 1;
            this.local.min = String(this.left * 4);
            this.local.max = String(right * 4 + 3);
            const windowBar = this.el('.wat-window');
            windowBar.style.left = pct(this.left);
            windowBar.style.width = ((right - this.left) / (maxYear - minYear)) * 100 + '%';
            const wide = this.root.clientWidth >= 680;
            const years = wide ? [minYear,0,499,999,1499,maxYear] : [minYear,999,maxYear];
            this.marks('.wat-axis .wat-marks', years.map(v => [pct(v), yearLabel(yearAt(v)), v]),
                v => this.chooseYear(yearAt(v)));
            const ticks: [string, string, number][] = [];
            const step = size === 1 ? 1 : (size / 10) * (wide ? 1 : 5);
            const end = size === 1 ? 3 : size - 1;
            for (let i = 0; i <= end; i += step) {
                const offset = size === 1 ? i : i * 4;
                ticks.push([offset * 100 / (size * 4 - 1) + '%',
                    size === 1 ? seasons[i] : yearLabel(yearAt(this.left + i)), this.left * 4 + offset]);
            }
            if (size > 1 && end % step !== 0) ticks.push(['100%', yearLabel(yearAt(right)), right * 4]);
            this.marks('.wat-fine .wat-marks', ticks, v => this.chooseSeason(v + (size === 1 ? 0 : this.focus.season)));
            this.intervals(size);
        }
        this.local.valueAsNumber = slot(d);
        this.local.setAttribute('aria-valuetext', yearOnly ? yearLabel(d.year) + ' 年，季节待考' : when(d));
    }

    // 季节已知按持续季数画实线。时间未核到季的记录只占年度档，落在另一行。
    private intervals(years: number): void {
        const strip = this.el('.wat-intervals'), slots = years * 4;
        strip.replaceChildren();
        for (const record of records) {
            const annual = record.start === null;
            if (annual && years === 1) continue;
            const from = (record.start ?? ordinal(record.year) * 4) - this.left * 4;
            const until = from + (annual ? 4 : record.duration);
            if (from >= slots || until <= 0) continue;
            // 滑块的首末季中心分别在 0% 和 100%。
            const start = Math.max(0, from - 0.5);
            const end = Math.min(slots - 1, until - 0.5);
            const b = document.createElement('button');
            b.type = 'button';
            b.className = annual ? 'wat-annual' : 'wat-dated';
            b.title = record.row.名称 + '　' + recordTime(record);
            b.setAttribute('aria-label', b.title);
            b.style.left = start * 100 / (slots - 1) + '%';
            b.style.width = (end - start) * 100 / (slots - 1) + '%';
            b.onclick = () => this.pickRecord(record);
            strip.appendChild(b);
        }
    }

    private marks(selector: string, ticks: [string, string, number][], pick: (value: number) => void): void {
        this.el(selector).replaceChildren(...ticks.map(([left, text, value]) => {
            const mark = document.createElement('span');
            mark.style.left = left;
            mark.textContent = text;
            mark.onclick = () => pick(value);
            return mark;
        }));
    }

    private paintBars(): void {
        const canvas = this.bars, w = canvas.clientWidth, h = canvas.clientHeight;
        if (w < 2 || !h) return;
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d')!;
        const bins = new Uint32Array(Math.floor(w / 2));
        for (const r of records) bins[Math.floor((ordinal(r.year) - minYear) / this.counts.length * bins.length)]++;
        const end = Math.ceil((ordinal(coveredTo) - minYear + 1) * w / this.counts.length);
        ctx.strokeStyle = '#aa9b7c45';
        ctx.beginPath();
        for (let x = end; x < w; x += 7) { ctx.moveTo(x, h); ctx.lineTo(x + h, 0); }
        ctx.stroke();
        const max = Math.max(1, ...bins);
        ctx.fillStyle = '#b99a60';
        bins.forEach((v,i) => {
            if (v) ctx.fillRect(i * 2, h, 1.5, -Math.max(2, Math.round(h * Math.sqrt(v / max))));
        });
    }

    destroy(): void {
        this.stopPreviewPlay();
        this.resize.disconnect();
    }
}
