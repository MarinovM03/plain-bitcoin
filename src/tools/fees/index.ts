import { heightFeed } from '../../data/height.ts';
import { fetchFees } from '../../data/mempool.ts';
import { priceFeed } from '../../data/price.ts';
import { mountPicture } from '../../gauges/mount.ts';
import { attach } from '../../hero/bus.ts';
import {
    count,
    type FeeCost,
    type FeeRates,
    feeCosts,
    MOST_COINS,
    PAYMENT_TYPES,
    type PaymentType,
    paymentSize,
    SPEEDS,
} from '../../model/fees.ts';
import { bindShareBar } from '../../postcard/bar.ts';
import { siteAddress } from '../../postcard/site.ts';
import { type FeesText, feesText, rateText } from '../../postcard/words.ts';
import { TOOL_PAGE } from '../../ui/copy.ts';
import { FEES_TEXT } from '../../ui/copy-fees.ts';
import { CAPTION } from '../../ui/copy-table.ts';
import { renderFeesTable } from '../../ui/fees-detail.ts';
import { EMPTY_FIGURE } from '../../ui/output.ts';
import { mountParts } from '../../ui/scene-parts.ts';
import { parseAmount } from '../../util/amount-input.ts';
import { coinWorth, FEE_COINS } from '../../util/coin-scale.ts';
import { find } from '../../util/dom.ts';
import { formatUtcClock, formatWhole } from '../../util/format.ts';
import { setHtml } from '../../util/trusted.ts';

const REFRESH_MS = 30_000;

const fetcher = (url: string, init?: RequestInit) => window.fetch(url, init);

export function mountFees(root: HTMLElement, siteUrl: string): () => void {
    const heights = heightFeed();
    const prices = priceFeed();
    const form = find<HTMLFormElement>(root, '.tool__inputs');
    const inputsField = find<HTMLInputElement>(root, '#fees-inputs');
    const outputsField = find<HTMLInputElement>(root, '#fees-outputs');
    const steps = [...form.querySelectorAll<HTMLButtonElement>('.count__step')];
    const stepped = (step: HTMLElement) => (step.dataset.count === inputsField.id ? inputsField : outputsField);
    const label = find(root, '#tool-result-label');
    const sentence = find(root, '#tool-result');
    const figure = find(root, '#tool-result-figure');
    const detail = find(root, '#tool-result-detail');
    const status = find(root, '#tool-result-status');
    const source = find(root, '#tool-source');
    const panel = find(root, '#fees-detail');
    setHtml(panel, renderFeesTable());
    const picture = mountPicture(root);

    const stage = find(root, '[data-machine="parcel"]');
    let payment: { vbytes: number; costs: readonly FeeCost[] } | null = null;
    const parts = mountParts(stage, {
        parts: FEES_TEXT.parts,
        sceneLabel: FEES_TEXT.sceneLabel,
        close: FEES_TEXT.close,
        now: (part) => {
            if (!payment) return '';
            if (part === 'parcel') return FEES_TEXT.parcelNow(formatWhole(payment.vbytes));
            const cost = payment.costs.find(({ speed }) => speed === part);
            if (!cost) return '';
            const worth = coinWorth(Math.max(...payment.costs.map(({ sats }) => sats)), FEE_COINS);
            return FEES_TEXT.speedNow(formatWhole(cost.sats), rateText(cost.rate), FEES_TEXT.coin(worth));
        },
        changed: () => show(),
    });
    const view = attach(stage, 'parcel', { vbytes: 0, sats: [] }, { page: true });
    function show(): void {
        for (const part of ['parcel', ...SPEEDS] as const) parts.offer(part, payment !== null);
        parts.refresh();
        view.set({
            vbytes: payment?.vbytes ?? 0,
            sats: payment?.costs.map(({ sats }) => sats) ?? [],
            focus: parts.focus,
            room: parts.room(),
        });
    }

    let rates: FeeRates | null = null;
    let readAt = 0;
    let text: FeesText | null = null;
    let disposed = false;

    const share = bindShareBar(root, {
        postcard: () => text?.postcard ?? null,
        site: siteAddress(siteUrl),
        onStatus: (message) => {
            status.textContent = message;
        },
    });

    const counted = (field: HTMLInputElement): number => count(parseAmount(field.value) ?? Number(field.defaultValue));

    const type = (): PaymentType => {
        const value = form.querySelector<HTMLInputElement>('input[name="fees-type"]:checked')?.value;
        return PAYMENT_TYPES.find((option) => option === value) ?? 'segwit';
    };

    function say(message: string): void {
        text = null;
        payment = null;
        show();
        const empty = document.createElement('span');
        empty.className = 'result__empty';
        empty.textContent = message;
        sentence.replaceChildren(empty);
        figure.textContent = EMPTY_FIGURE;
        detail.textContent = '';
        panel.hidden = true;
        share.setEnabled(false);
    }

    function showSteps(): void {
        for (const step of steps) {
            const next = counted(stepped(step)) + Number(step.dataset.step);
            step.disabled = next < 1 || next > MOST_COINS;
        }
    }

    function render(): void {
        showSteps();
        if (!rates) return;
        const vbytes = paymentSize(type(), counted(inputsField), counted(outputsField));
        const quote = prices.quote;
        const costs = feeCosts(rates, vbytes, quote.value.usd);
        const next = feesText({ type: type(), vbytes, costs, height: heights.tip.height, readAt });
        if (!next) return;
        text = next;
        payment = { vbytes, costs };
        show();
        label.textContent = `${TOOL_PAGE.resultLabel} · ${formatUtcClock(readAt)}`;
        figure.textContent = next.figure;
        sentence.textContent = next.headline;
        detail.textContent = next.detail;
        for (const [i, speed] of SPEEDS.entries()) {
            const cell = root.querySelector(`#fees-${speed}`);
            if (cell) cell.textContent = next.rows[i]?.line ?? '';
        }
        const flat = next.rows.every((row) => row.sats === next.rows[0]?.sats);
        picture.set({ id: 'fees', rows: next.rows }, flat ? CAPTION.feesFlat : CAPTION.fees);
        source.textContent = FEES_TEXT.source(formatUtcClock(readAt), quote.source);
        panel.hidden = false;
        share.setEnabled(true);
        share.refresh();
        status.textContent = next.headline;
    }

    async function refresh(): Promise<void> {
        try {
            const next = await fetchFees(fetcher);
            if (disposed) return;
            rates = next;
            readAt = Date.now();
            render();
        } catch {
            if (!disposed && !rates) say(FEES_TEXT.failed);
        }
    }

    form.addEventListener('input', render);
    form.addEventListener('change', render);
    // Safari fires no change event once the typed text has been regrouped, so this tidies on leaving the field.
    for (const field of [inputsField, outputsField]) {
        field.addEventListener('blur', () => {
            field.value = formatWhole(counted(field));
        });
    }
    for (const step of steps) {
        step.addEventListener('click', () => {
            const field = stepped(step);
            field.value = formatWhole(count(counted(field) + Number(step.dataset.step)));
            render();
        });
    }
    const timer = window.setInterval(() => {
        if (!document.hidden) void refresh();
    }, REFRESH_MS);
    const stopTip = heights.subscribe((_tip, change) => {
        if (change.blocks > 0) void refresh();
    });
    const stopPrices = prices.subscribe(render);
    say(FEES_TEXT.loading);
    showSteps();
    void refresh();

    return () => {
        disposed = true;
        window.clearInterval(timer);
        stopTip();
        stopPrices();
        share.dispose();
        picture.dispose();
        view.detach();
        parts.dispose();
    };
}
