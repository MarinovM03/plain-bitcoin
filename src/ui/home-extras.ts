import { type BlockExtras, fetchRecentExtras } from '../data/block.ts';
import { type DifficultyReading, fetchDifficulty } from '../data/difficulty.ts';
import type { Tip } from '../data/height.ts';
import type { PriceQuote } from '../data/price.ts';
import type { SceneData } from '../gauges/types.ts';
import type { CrateInput, ScaleInput } from '../hero/bus.ts';
import { blockFacts } from '../model/block.ts';
import { difficultyClock } from '../model/difficulty.ts';
import { baseline, change, priceIn, visited, worth } from '../model/holding.ts';
import { recordVisit, sinceVisit } from '../model/visit.ts';
import { bindShareBar } from '../postcard/bar.ts';
import { siteAddress } from '../postcard/site.ts';
import { blockText, todayPostcard } from '../postcard/words.ts';
import { formatBtcExact, formatMoney, formatSats } from '../util/format.ts';
import { clearVisits, readHolding, readVisits, writeHolding, writeVisits } from '../util/store.ts';
import { HOME } from './copy.ts';
import { VISIT } from './copy-visit.ts';
import { crateInput } from './crate-input.ts';

export interface HomeReadings {
    tip(): Tip;
    quote(): PriceQuote;
    /** What a usual payment costs for the next block, as the strip shows it; null until the rates load. */
    fee(): string | null;
    /** The kept stack in sats, or null when nothing is kept, so its tile can draw it. */
    held(sats: number | null): void;
    chart(data: SceneData): void;
    crate(input: CrateInput): void;
    period(input: ScaleInput): void;
}

export interface HomeExtras {
    update(): void;
    dispose(): void;
}

type SetNow = (key: 'stack', figure: string, unit: string) => void;
type SetFact = (id: 'stack', figure: string) => void;

const live = (quote: PriceQuote) => quote.source !== 'last close' && !quote.stale;

/**
 * The parts of home that wait for first paint: the visitor's own stack and their last visit, read from this browser
 * only, and today's card, printed only from live readings.
 */
export function mountHomeExtras(
    root: HTMLElement,
    site: string,
    read: HomeReadings,
    setNow: SetNow,
    setFact: SetFact,
): HomeExtras {
    let holding = readHolding();
    const status = root.querySelector<HTMLElement>('#now-status');
    const bar = bindShareBar(root.querySelector('.now') ?? root, {
        postcard: () => {
            const tip = read.tip();
            const quote = read.quote();
            if (tip.source !== 'live' || !live(quote)) return null;
            return todayPostcard({ height: tip.height, usd: quote.value.usd, fee: read.fee(), readAt: Date.now() });
        },
        site: siteAddress(site),
        onStatus: (message) => {
            if (status) status.textContent = message;
        },
    });

    function showStack(): void {
        if (!holding) {
            setNow('stack', HOME.stack.unset, HOME.now.stack.unit);
            setFact('stack', HOME.stack.unset);
            return;
        }
        const quote = read.quote();
        if (live(quote)) {
            const next = visited(holding, { at: Date.now(), usd: quote.value.usd, gbp: quote.value.gbp });
            if (next !== holding && writeHolding(next)) holding = next;
        }
        const { sats, fiat } = holding;
        const price = priceIn(quote.value, fiat);
        const amount = sats >= 1e6 ? formatBtcExact(sats) : formatSats(sats);
        const from = baseline(holding);
        const move = change(sats, priceIn(from.mark, fiat), price).money;
        setFact('stack', formatMoney(worth(sats, price), fiat));
        setNow(
            'stack',
            formatMoney(worth(sats, price), fiat),
            from.since === 'visit' && Math.abs(move) >= 0.005
                ? HOME.stack.moved(amount, move > 0, formatMoney(Math.abs(move), fiat))
                : HOME.stack.kept(amount),
        );
    }

    const sinceLine = root.querySelector<HTMLElement>('#now-since');
    let visits = readVisits();
    let recorded = false;
    let notice = false;

    function sinceButton(text: string, label: string | null, onClick: () => void): HTMLButtonElement {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'now__since-button';
        button.textContent = text;
        if (label) button.setAttribute('aria-label', label);
        button.addEventListener('click', onClick);
        return button;
    }

    function say(message: string): void {
        if (status) status.textContent = message;
    }

    function setLine(text: string, button?: HTMLButtonElement): void {
        if (!sinceLine) return;
        const words = document.createElement('span');
        words.className = 'now__since-text';
        words.textContent = text;
        sinceLine.replaceChildren(words, ...(button ? [button] : []));
    }

    function forget(): void {
        writeVisits('off');
        visits = 'off';
        notice = true;
        if (!sinceLine) return;
        const undo = sinceButton(VISIT.undo, null, () => {
            clearVisits();
            visits = null;
            recorded = false;
            setLine(VISIT.kept);
            say(VISIT.kept);
            showSince();
        });
        setLine(VISIT.forgotten, undo);
        undo.focus();
        say(VISIT.forgotten);
    }

    /** Since your last visit: one mark per page view from live readings, compared with the visit before. */
    function showSince(): void {
        const tip = read.tip();
        const quote = read.quote();
        if (!sinceLine || visits === 'off' || tip.source !== 'live' || !live(quote)) return;
        const mark = { at: Date.now(), height: tip.height, usd: quote.value.usd };
        if (!recorded) {
            const next = recordVisit(visits, mark);
            if (next !== visits) writeVisits(next);
            visits = next;
            recorded = true;
        }
        if (notice) return;
        const since = sinceVisit(visits, mark);
        sinceLine.hidden = since === null;
        if (!since) return;
        setLine(
            VISIT.line(since.elapsedMs, since.blocks, since.priceChange),
            sinceButton(VISIT.forget, VISIT.forgetLabel, forget),
        );
    }

    let blockHash: string | null = null;
    let blockExtras: BlockExtras | null = null;
    let disposed = false;

    /** The last block's tile: drawn from the feed's newest block at once, its fee split once mempool.space answers. */
    function drawBlock(): void {
        const tip = read.tip();
        const newest = tip.blocks[0];
        if (tip.source !== 'live' || newest?.height !== tip.height) return;
        const quote = read.quote();
        const facts = blockFacts(newest, blockExtras);
        read.crate(crateInput(facts));
        const text = blockText({
            facts,
            api: tip.api ?? 'mempool.space',
            readAt: tip.blocksAt ?? tip.checkedAt,
            now: Date.now(),
            usd: live(quote) ? quote.value.usd : null,
        });
        read.chart(text.gauge);
        const hash = newest.hash;
        if (!hash || tip.api !== 'mempool.space' || hash === blockHash) return;
        blockHash = hash;
        fetchRecentExtras((url, init) => window.fetch(url, init), newest.height)
            .then((list) => {
                const next = list.find((entry) => entry.hash === hash);
                if (disposed || blockHash !== hash || !next) return;
                blockExtras = next;
                drawBlock();
            })
            .catch(() => {});
    }

    let difficulty: DifficultyReading | null = null;
    let difficultyHeight = -1;

    /** The difficulty tile's balance: the count from the height, the rest once mempool.space answers. */
    function drawDifficulty(): void {
        const tip = read.tip();
        const { found, expected, change } = difficultyClock(tip.height, Date.now(), difficulty);
        read.period({ found, expected, change });
        if (tip.source !== 'live' || tip.api !== 'mempool.space' || difficultyHeight === tip.height) return;
        difficultyHeight = tip.height;
        fetchDifficulty((url, init) => window.fetch(url, init))
            .then((next) => {
                if (disposed) return;
                difficulty = next;
                drawDifficulty();
            })
            .catch(() => {
                difficultyHeight = -1;
            });
    }

    bar.setEnabled(true);
    showStack();
    drawBlock();
    drawDifficulty();
    showSince();
    read.held(holding?.sats ?? null);
    return {
        update() {
            showStack();
            drawBlock();
            drawDifficulty();
            showSince();
            bar.refresh();
        },
        dispose() {
            disposed = true;
            bar.dispose();
        },
    };
}
