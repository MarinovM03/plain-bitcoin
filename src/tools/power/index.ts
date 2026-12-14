import { POWER_SERIES, powerData } from '../../data/power.ts';
import { livePrice, priceFeed } from '../../data/price.ts';
import { mountPicture } from '../../gauges/mount.ts';
import { attach } from '../../hero/bus.ts';
import { type PowerOutcome, type PowerResult, purchasingPower, sortedMonths, worstStart } from '../../model/power.ts';
import { barScale, sparkline } from '../../model/scale.ts';
import { bindShareBar } from '../../postcard/bar.ts';
import { siteAddress } from '../../postcard/site.ts';
import { type PowerText, powerText } from '../../postcard/words.ts';
import { PICTURE, TOOL_PAGE } from '../../ui/copy.ts';
import { POWER_TEXT } from '../../ui/copy-power.ts';
import { CAPTION, GAUGE } from '../../ui/copy-table.ts';
import { readMonthField, setMonthField } from '../../ui/field-behaviour.ts';
import { EMPTY_FIGURE } from '../../ui/output.ts';
import { POWER_DEFAULT_START, type PowerPreset } from '../../ui/power-view.ts';
import { mountParts } from '../../ui/scene-parts.ts';
import { bindViews } from '../../ui/view-switch.ts';
import { parseAmount } from '../../util/amount-input.ts';
import { find, link } from '../../util/dom.ts';
import { type Fiat, formatMoney, formatWhole } from '../../util/format.ts';
import { type Month, monthKeyLabel, monthValue, parseMonth, shiftMonth } from '../../util/month.ts';

const SETTLE_MS = 700;
const SPARK_WIDTH = 300;
const SPARK_HEIGHT = 48;

export function mountPower(root: HTMLElement, siteUrl: string): () => void {
    const feed = priceFeed();
    const form = find<HTMLFormElement>(root, '.tool__inputs');
    const amountInput = find<HTMLInputElement>(root, '#power-amount');
    const monthFieldset = find<HTMLFieldSetElement>(root, '.month-field');
    const presetButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-preset]')];
    const label = find(root, '#tool-result-label');
    const figure = find(root, '#tool-result');
    const big = find(root, '#tool-result-figure');
    const detail = find(root, '#tool-result-detail');
    const status = find(root, '#tool-result-status');
    const source = find(root, '#tool-source');
    const panel = find(root, '#power-detail');
    const scaleNote = find(root, '#power-scale');
    const pathLine = find(root, '#power-path');
    const spark = find<SVGSVGElement>(root, '#power-spark');
    const sparkBase = find<SVGLineElement>(spark, '.spark__base');
    const sparkLine = find<SVGPolylineElement>(spark, '.spark__line');

    const picture = mountPicture(root);
    const stage = find(root, '[data-machine="shelf"]');
    let boxes: number | null = null;
    let since = '';
    const shelfParts = mountParts(stage, {
        parts: POWER_TEXT.shelf.parts,
        sceneLabel: POWER_TEXT.shelf.sceneLabel,
        close: POWER_TEXT.shelf.close,
        now: (part) => {
            if (boxes === null) return '';
            if (part === 'now') return POWER_TEXT.shelf.kept(boxes);
            return part === 'lost' ? POWER_TEXT.shelf.lost(100 - boxes, since) : '';
        },
        changed: () => showShelf(),
    });
    const unbindViews = bindViews(root);
    const shelf = attach(stage, 'shelf', { kept: 1 }, { page: true });
    function showShelf(): void {
        shelfParts.offer('now', boxes !== null);
        shelfParts.offer('lost', boxes !== null && boxes < 100);
        shelfParts.refresh();
        shelf.set({ kept: (boxes ?? 100) / 100, focus: shelfParts.focus, room: shelfParts.room() });
    }
    const site = siteAddress(siteUrl);
    const months = sortedMonths(POWER_SERIES.USD.prices.months);
    const firstMonth = parseMonth(months[0] ?? '');
    const lastMonth = parseMonth(months.at(-1) ?? '');
    if (!firstMonth || !lastMonth) throw new Error('Bundled prices have no months');
    const first: Month = firstMonth;
    const last: Month = lastMonth;
    setMonthField(monthFieldset, readMonthField(monthFieldset) ?? POWER_DEFAULT_START, { min: first, max: last });

    const worstMonths = new Map<Fiat, Month | null>();
    let text: PowerText | null = null;
    let settleTimer = 0;
    const share = bindShareBar(root, {
        postcard: () => text?.postcard ?? null,
        site,
        onStatus: (message) => {
            window.clearTimeout(settleTimer);
            status.textContent = message;
        },
    });

    const currency = (): Fiat =>
        form.querySelector<HTMLInputElement>('input[name="power-currency"]:checked')?.value === 'GBP' ? 'GBP' : 'USD';

    function presetMonth(preset: PowerPreset, fiat: Fiat): Month | null {
        switch (preset) {
            case 'y2015':
                return POWER_DEFAULT_START;
            case 'fiveYears':
                return shiftMonth(last, -60);
            case 'oneYear':
                return shiftMonth(last, -12);
            case 'worst':
                if (!worstMonths.has(fiat)) worstMonths.set(fiat, parseMonth(worstStart(powerData(fiat)) ?? ''));
                return worstMonths.get(fiat) ?? null;
        }
    }

    function markPresets(start: Month, fiat: Fiat): void {
        for (const button of presetButtons) {
            const month = presetMonth(button.dataset.preset as PowerPreset, fiat);
            const pressed = month !== null && monthValue(month) === monthValue(start);
            button.setAttribute('aria-pressed', String(pressed));
        }
    }

    function settle(message: string): void {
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
        picture.set({ id: 'power', cash: 0, bitcoin: 0 }, PICTURE.powerEmpty);
        boxes = null;
        showShelf();
        share.setEnabled(false);
        settle(message);
    }

    function renderBars(result: PowerResult, words: PowerText): void {
        const scale = barScale([result.amount, result.btcValueNow]);
        const parts = [
            ['cash', words.cashValue, words.cashNote],
            ['btc', words.bitcoinValue, words.bitcoinNote],
        ] as const;
        parts.forEach(([kind, value, note], i) => {
            find(panel, `#power-${kind}-value`).textContent = value;
            find(panel, `#power-${kind}-note`).textContent = note;
            const fill = find(panel, `#power-${kind}-fill`);
            fill.style.setProperty('--fill', String(scale.widths[i] ?? 0));
            fill.parentElement?.style.setProperty('--decade', String(scale.decade));
        });
        panel.classList.toggle('power-detail--log', scale.log);
        scaleNote.hidden = !scale.log;
        scaleNote.textContent = scale.log ? POWER_TEXT.logScale(formatWhole(scale.ratio)) : '';
    }

    function renderPath(result: PowerResult, words: PowerText): void {
        pathLine.textContent = words.path;
        spark.classList.toggle('spark--empty', result.path.length === 0);
        const values = [result.amount, ...result.path.map((point) => point.value)];
        const line = sparkline(values, result.amount, SPARK_WIDTH, SPARK_HEIGHT);
        sparkLine.setAttribute('points', line.points);
        sparkBase.setAttribute('y1', String(line.baseY));
        sparkBase.setAttribute('y2', String(line.baseY));
    }

    function renderSources(result: PowerResult, fiat: Fiat): void {
        const { cpi, prices } = POWER_SERIES[fiat];
        const parts: (string | Node)[] = [
            POWER_TEXT.cpiLabel,
            link(POWER_TEXT.cpiSource[fiat], cpi.url),
            POWER_TEXT.cpiTo(monthKeyLabel(result.cpiMonth)),
            POWER_TEXT.priceLabel,
            link(POWER_TEXT.priceSource, prices.url),
            POWER_TEXT.priceTo(monthKeyLabel(result.priceMonth)),
        ];
        if (result.pricedAt !== null) parts.push(POWER_TEXT.pricedBy(feed.quote.source));
        if (fiat === 'GBP') parts.push(` ${POWER_TEXT.fxNote}`);
        source.replaceChildren(...parts);
    }

    function messageFor(outcome: Exclude<PowerOutcome, { ok: true }>, fiat: Fiat): string {
        const month = monthKeyLabel(outcome.month);
        if (outcome.reason === 'no-cpi') return POWER_TEXT.noCpi(month, fiat);
        if (outcome.reason === 'no-price') return POWER_TEXT.noPrice(month);
        return POWER_TEXT.empty;
    }

    function update(quiet = false): void {
        const fiat = currency();
        const start = readMonthField(monthFieldset) ?? POWER_DEFAULT_START;
        markPresets(start, fiat);
        const outcome = purchasingPower(
            parseAmount(amountInput.value) ?? 0,
            monthValue(start),
            powerData(fiat),
            livePrice(feed.quote, fiat),
        );
        if (!outcome.ok) {
            showMessage(messageFor(outcome, fiat));
            return;
        }
        const { result } = outcome;
        text = powerText(result, fiat, feed.quote);
        label.textContent = `${TOOL_PAGE.resultLabel} · ${text.asOf}`;
        figure.textContent = text.headline;
        big.textContent = formatMoney(result.equivalentNow, fiat);
        detail.textContent = text.bitcoin;
        const year = result.start.slice(0, 4);
        boxes = Math.round(Math.min(1, result.cashBuysNow / result.amount) * 100);
        since = year;
        showShelf();
        picture.set(
            {
                id: 'power',
                cash: result.amount,
                bitcoin: result.btcValueNow,
                cashLabel: text.cashValue,
                bitcoinLabel: text.bitcoinValue,
                needed: result.equivalentNow,
                neededLabel: formatMoney(result.equivalentNow, fiat),
                cashThen: formatMoney(result.cashBuysNow, fiat),
                bitcoinThen: formatMoney(result.btcRealNow, fiat),
                thenNote: GAUGE.power.thenNote(year),
            },
            CAPTION.power(barScale([result.amount, result.btcValueNow, result.equivalentNow]).log, year),
        );
        renderBars(result, text);
        renderPath(result, text);
        renderSources(result, fiat);
        panel.hidden = false;
        share.setEnabled(true);
        if (!quiet) settle(`${text.headline} ${text.bitcoin}`);
    }

    const years = find<HTMLInputElement>(root, '#power-years');
    const showYear = () => {
        const year = readMonthField(monthFieldset)?.year ?? first.year;
        years.value = String(year);
        years.style.setProperty('--at', String((year - first.year) / Math.max(1, last.year - first.year)));
    };
    years.addEventListener('input', () => {
        const year = Number(years.value);
        const month = year === first.year ? first.month : year === last.year ? Math.min(1, last.month) : 1;
        setMonthField(monthFieldset, { year, month });
        showYear();
        update();
    });
    form.addEventListener('input', showYear);
    form.addEventListener('change', showYear);
    form.addEventListener('input', () => update());
    form.addEventListener('change', () => update());
    for (const button of presetButtons) {
        button.addEventListener('click', () => {
            const month = presetMonth(button.dataset.preset as PowerPreset, currency());
            if (!month) return;
            setMonthField(monthFieldset, month);
            showYear();
            update();
        });
    }
    years.min = String(first.year);
    years.max = String(last.year);
    showYear();
    update();
    const stopPrices = feed.subscribe(() => {
        if (text) update(true);
    });

    return () => {
        stopPrices();
        window.clearTimeout(settleTimer);
        share.dispose();
        picture.dispose();
        shelf.detach();
        unbindViews();
        shelfParts.dispose();
    };
}
