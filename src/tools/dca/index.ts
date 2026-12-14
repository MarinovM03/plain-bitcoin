import { livePrice, priceFeed } from '../../data/price.ts';
import { mountPicture } from '../../gauges/mount.ts';
import type { DcaMarks } from '../../gauges/types.ts';
import { attach, type ColumnsInput } from '../../hero/bus.ts';
import { MAX_SATS } from '../../model/convert.ts';
import { type DailyCloses, type DcaOutcome, dca, FREQUENCIES, type Frequency } from '../../model/dca.ts';
import { bindShareBar } from '../../postcard/bar.ts';
import { siteAddress } from '../../postcard/site.ts';
import { type DcaText, dcaText } from '../../postcard/words.ts';
import { PICTURE, TOOL_PAGE } from '../../ui/copy.ts';
import { DCA_TEXT } from '../../ui/copy-dca.ts';
import { CAPTION } from '../../ui/copy-table.ts';
import { DCA_DEFAULT_START, DCA_ROWS, type DcaPreset } from '../../ui/dca-view.ts';
import { readMonthField, setMonthField } from '../../ui/field-behaviour.ts';
import { EMPTY_FIGURE } from '../../ui/output.ts';
import { mountParts } from '../../ui/scene-parts.ts';
import { bindViews } from '../../ui/view-switch.ts';
import { parseAmount } from '../../util/amount-input.ts';
import { find, link } from '../../util/dom.ts';
import { type Fiat, formatDay, isoDayMs } from '../../util/format.ts';
import { type Month, monthValue, parseMonth, shiftMonth } from '../../util/month.ts';
import { dcaMarks } from './marks.ts';

const SETTLE_MS = 700;
const DAY_MS = 86_400_000;

interface DailySeries extends DailyCloses {
    url: string;
}

const LOADERS: Record<Fiat, () => Promise<DailySeries>> = {
    GBP: () => import('../../data/prices/daily-gbp.ts').then((module) => module.default),
    USD: () => import('../../data/prices/daily-usd.ts').then((module) => module.default),
};

function lastDayMs(series: DailyCloses): number {
    return isoDayMs(series.start) + (series.closes.length - 1) * DAY_MS;
}

function endMonth(series: DailyCloses): Month {
    const last = new Date(lastDayMs(series));
    return { year: last.getUTCFullYear(), month: last.getUTCMonth() + 1 };
}

export function mountDca(root: HTMLElement, siteUrl: string): () => void {
    const form = find<HTMLFormElement>(root, '.tool__inputs');
    const amountInput = find<HTMLInputElement>(root, '#dca-amount');
    const feeInput = find<HTMLInputElement>(root, '#dca-fee');
    const monthFieldset = find<HTMLFieldSetElement>(root, '.month-field');
    const presetButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-preset]')];
    const label = find(root, '#tool-result-label');
    const figure = find(root, '#tool-result');
    const big = find(root, '#tool-result-figure');
    const detail = find(root, '#tool-result-detail');
    const status = find(root, '#tool-result-status');
    const source = find(root, '#tool-source');
    const panel = find(root, '#dca-detail');
    const notes = find(root, '#dca-notes');
    const lumpToggle = find<HTMLInputElement>(root, '#dca-compare');
    const lumpKey = find(root, '.picture__key-item--lump');

    const picture = mountPicture(root);
    const stage = find(root, '[data-machine="columns"]');
    const NO_PLAN: ColumnsInput = { t: [], invested: [], worth: [] };
    let plan = NO_PLAN;
    const columnParts = mountParts(stage, {
        parts: DCA_TEXT.columns.parts,
        sceneLabel: DCA_TEXT.columns.sceneLabel,
        close: DCA_TEXT.columns.close,
        now: (part) => {
            if (!text) return '';
            if (part === 'worth') return DCA_TEXT.columns.worth(text.rows.worth);
            return part === 'cash' ? DCA_TEXT.columns.cash(text.rows.invested) : '';
        },
        changed: () => showColumns(),
    });
    const unbindViews = bindViews(root);
    const columns = attach(stage, 'columns', NO_PLAN, { page: true });
    function showColumns(): void {
        for (const part of ['worth', 'cash', 'year'] as const) columnParts.offer(part, plan.t.length > 0);
        columnParts.refresh();
        columns.set({ ...plan, focus: columnParts.focus, room: columnParts.room() });
    }
    const site = siteAddress(siteUrl);
    const prices = priceFeed();
    const loaded = new Map<Fiat, DailySeries>();
    let text: DcaText | null = null;
    let settleTimer = 0;
    let request = 0;
    let disposed = false;
    const share = bindShareBar(root, {
        postcard: () => text?.postcard ?? null,
        site,
        onStatus: (message) => {
            window.clearTimeout(settleTimer);
            status.textContent = message;
        },
    });

    const currency = (): Fiat =>
        root.querySelector<HTMLInputElement>('input[name="dca-currency"]:checked')?.value === 'GBP' ? 'GBP' : 'USD';

    const frequency = (): Frequency => {
        const value = root.querySelector<HTMLSelectElement>('#dca-often')?.value;
        return FREQUENCIES.find((option) => option === value) ?? 'weekly';
    };

    function presetMonth(preset: DcaPreset, last: Month): Month {
        switch (preset) {
            case 'y2020':
                return DCA_DEFAULT_START;
            case 'fiveYears':
                return shiftMonth(last, -60);
            case 'oneYear':
                return shiftMonth(last, -12);
        }
    }

    function markPresets(start: Month, last: Month): void {
        for (const button of presetButtons) {
            const month = presetMonth(button.dataset.preset as DcaPreset, last);
            button.setAttribute('aria-pressed', String(monthValue(month) === monthValue(start)));
        }
    }

    function settle(message: string, quiet = false): void {
        if (quiet) return;
        window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(() => {
            status.textContent = message;
        }, SETTLE_MS);
    }

    function showMessage(message: string): void {
        text = null;
        label.textContent = TOOL_PAGE.resultLabel;
        const empty = document.createElement('span');
        empty.className = 'result__empty';
        empty.textContent = message;
        figure.replaceChildren(empty);
        big.textContent = EMPTY_FIGURE;
        detail.textContent = '';
        panel.hidden = true;
        picture.set(
            { id: 'dca', fiat: currency(), worth: '', alt: '', t: [], value: [], invested: [], lump: [] },
            PICTURE.dcaEmpty,
        );
        plan = NO_PLAN;
        showColumns();
        share.setEnabled(false);
        settle(message);
    }

    function messageFor(outcome: Exclude<DcaOutcome, { ok: true }>, series: DailyCloses): string {
        if (outcome.reason === 'fee') return DCA_TEXT.badFee;
        if (outcome.reason === 'after-data') return DCA_TEXT.afterData(formatDay(lastDayMs(series)));
        return DCA_TEXT.empty;
    }

    // The chart, the answer and the postcard read the same marks: the last one is the figure above.
    function renderChart(words: DcaText, marks: DcaMarks, fiat: Fiat): void {
        picture.set({ id: 'dca', fiat, worth: words.rows.worth, alt: words.chartAlt, ...marks }, CAPTION.dca);
    }

    function renderNotes(words: DcaText): void {
        notes.replaceChildren(
            ...words.notes.map((line) => {
                const paragraph = document.createElement('p');
                paragraph.className = 'note-line';
                paragraph.textContent = line;
                return paragraph;
            }),
        );
    }

    function renderSource(series: DailySeries, fiat: Fiat): void {
        const parts: (string | Node)[] = [
            DCA_TEXT.sourceLabel,
            link(DCA_TEXT.source, series.url),
            DCA_TEXT.sourceTo(formatDay(lastDayMs(series))),
        ];
        if (fiat === 'GBP') parts.push(` ${DCA_TEXT.fxNote}`);
        source.replaceChildren(...parts);
    }

    function render(series: DailySeries, fiat: Fiat, quiet = false): void {
        const last = endMonth(series);
        const start = readMonthField(monthFieldset) ?? DCA_DEFAULT_START;
        markPresets(start, last);
        const fee = feeInput.value.trim() === '' ? 0 : (parseAmount(feeInput.value) ?? Number.NaN);
        const outcome = dca(
            {
                amount: parseAmount(amountInput.value) ?? 0,
                frequency: frequency(),
                start: `${monthValue(start)}-01`,
                feePercent: fee,
            },
            series,
            livePrice(prices.quote, fiat),
        );
        if (!outcome.ok) {
            showMessage(messageFor(outcome, series));
            return;
        }
        // More sats than can ever exist cannot be written down honestly, and would not fit a safe integer.
        if (outcome.result.sats > MAX_SATS || outcome.result.lumpSum.sats > MAX_SATS) {
            showMessage(DCA_TEXT.tooBig);
            return;
        }
        const lumpOn = lumpToggle.checked;
        lumpKey.hidden = !lumpOn;
        const full = dcaMarks(outcome.result);
        const marks = lumpOn ? full : { ...full, lump: [] };
        text = dcaText(outcome.result, fiat, marks, prices.quote);
        label.textContent = `${TOOL_PAGE.resultLabel} · ${text.asOf}`;
        figure.textContent = text.headline;
        big.textContent = text.rows.worth;
        detail.textContent = text.detail;
        for (const row of DCA_ROWS) find(panel, `#dca-${row}`).textContent = text.rows[row];
        renderChart(text, marks, fiat);
        plan = { t: full.t, invested: full.invested, worth: full.value };
        showColumns();
        renderNotes(text);
        renderSource(series, fiat);
        panel.hidden = false;
        share.setEnabled(true);
        settle(`${text.headline} ${text.detail}`, quiet);
    }

    async function seriesFor(fiat: Fiat): Promise<DailySeries> {
        const cached = loaded.get(fiat);
        if (cached) return cached;
        const series = await LOADERS[fiat]();
        loaded.set(fiat, series);
        const first = parseMonth(series.start.slice(0, 7));
        if (first) {
            setMonthField(monthFieldset, readMonthField(monthFieldset) ?? DCA_DEFAULT_START, {
                min: first,
                max: endMonth(series),
            });
        }
        return series;
    }

    function update(quiet = false): void {
        const fiat = currency();
        const mine = ++request;
        const cached = loaded.get(fiat);
        if (cached) {
            render(cached, fiat, quiet);
            return;
        }
        seriesFor(fiat)
            .then((series) => {
                if (!disposed && mine === request) render(series, fiat);
            })
            .catch(() => {
                if (!disposed && mine === request) showMessage(DCA_TEXT.loadFailed);
            });
    }

    // The start presets and the fee sit in a second form below the answer; both forms feed the same answer.
    for (const inputs of [form, find<HTMLFormElement>(root, '.tool__more')]) {
        inputs.addEventListener('input', () => update());
        inputs.addEventListener('change', () => update());
    }
    lumpToggle.addEventListener('change', () => update());
    for (const button of presetButtons) {
        button.addEventListener('click', () => {
            const series = loaded.get(currency());
            if (!series) return;
            setMonthField(monthFieldset, presetMonth(button.dataset.preset as DcaPreset, endMonth(series)));
            update();
        });
    }
    update();
    const stopPrices = prices.subscribe(() => {
        if (text) update(true);
    });

    return () => {
        disposed = true;
        stopPrices();
        window.clearTimeout(settleTimer);
        share.dispose();
        picture.dispose();
        columns.detach();
        unbindViews();
        columnParts.dispose();
    };
}
