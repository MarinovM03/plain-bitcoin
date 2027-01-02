import { heightFeed } from '../../data/height.ts';
import { fetchLine, fetchRecentTxid, fetchTx, minedFills, NotFound } from '../../data/mempool.ts';
import { detectSecret } from '../../model/address.ts';
import { blocksAway, confirmations, feeRate, isTxid, type TxFacts, type WaitingLine } from '../../model/tx.ts';
import { bindShareBar } from '../../postcard/bar.ts';
import { siteAddress } from '../../postcard/site.ts';
import { txPostcard } from '../../postcard/words.ts';
import { TX } from '../../ui/copy.ts';
import { TX_TEXT } from '../../ui/copy-tx.ts';
import { attachDrawn } from '../../ui/drawn.ts';
import { EMPTY_FIGURE } from '../../ui/output.ts';
import { rollText } from '../../ui/roll.ts';
import { mountParts } from '../../ui/scene-parts.ts';
import { TX_ZOOM_STEPS } from '../../ui/tx-view.ts';
import { find } from '../../util/dom.ts';
import { formatUtcClock, formatWhole } from '../../util/format.ts';

const REFRESH_MS = 30_000;
/** The scene shows this many of the newest mined blocks. */
const MINED_SHOWN = 4;
const EMPTY_LINE = {
    floors: [],
    fills: [],
    counts: [],
    rate: null,
    slab: null,
    confirmed: false,
    confirmedDepth: null,
} as const;

const fetcher = (url: string, init?: RequestInit) => window.fetch(url, init);

function rateText(rate: number): string {
    return rate.toLocaleString('en-GB', { maximumFractionDigits: rate < 10 ? 1 : 0 });
}

export function mountTx(root: HTMLElement, siteUrl: string): () => void {
    const heights = heightFeed();
    const form = find<HTMLFormElement>(root, '#tx-form');
    const input = find<HTMLInputElement>(root, '#tx-id');
    const pick = find<HTMLButtonElement>(root, '#tx-pick');
    const rate = find(root, '#tx-rate');
    const unit = find(root, '#tx-unit');
    const sentence = find(root, '#tx-sentence');
    const detail = find(root, '#tx-detail');
    const hash = find(root, '#tx-hash');
    const list = find(root, '#tx-line');
    const source = find(root, '#tool-source');
    const status = find(root, '#tx-status');
    const zoom = find<HTMLInputElement>(root, '#tx-zoom');
    const zoomLine = find(root, '#tx-zoom-line');

    let line: WaitingLine | null = null;
    let lineAt = 0;
    let tx: TxFacts | null = null;
    let txAt = 0;
    let asking = 0;
    let disposed = false;
    let held = 0;

    const stage = find(root, '[data-machine="queue"]');
    const parts = mountParts(stage, {
        parts: TX_TEXT.parts,
        sceneLabel: TX_TEXT.sceneLabel,
        close: TX_TEXT.close,
        now: (part) => {
            if (part === 'mined') {
                const fill = minedFills(heights.tip)[0];
                return fill === undefined
                    ? ''
                    : TX_TEXT.minedNow(formatWhole(heights.tip.height), String(Math.round(fill * 100)));
            }
            if (part === 'yours') return tx ? TX_TEXT.yoursNow(rateText(feeRate(tx)), sentence.textContent ?? '') : '';
            if (!line) return TX_TEXT.pending;
            const { floors, fills, counts } = line;
            if (part === 'next')
                return TX_TEXT.nextNow(
                    rateText(floors[0] ?? 0),
                    formatWhole(counts[0] ?? 0),
                    String(Math.round((fills[0] ?? 0) * 100)),
                );
            return TX_TEXT.lineNow(
                formatWhole(counts.slice(1).reduce((sum, count) => sum + count, 0)),
                rateText(floors[1] ?? 0),
                rateText(floors[2] ?? 0),
                rateText(floors[floors.length - 1] ?? 0),
            );
        },
        changed: () => push(),
    });
    const view = attachDrawn(
        stage,
        'queue',
        { ...EMPTY_LINE, mined: minedFills(heights.tip), height: heights.tip.height, focus: null, room: 0 },
        { page: true },
        ({ floors, fills, slab }) => ({ id: 'tx', floors, fills, slab }),
    );

    const slab = () => (tx && line ? blocksAway(feeRate(tx), line.floors) : null);

    function place(): string {
        const at = slab();
        if (at === 1) return TX_TEXT.next;
        return at === null ? TX_TEXT.behind : TX_TEXT.away(String(at));
    }

    const share = bindShareBar(root, {
        postcard: () =>
            tx
                ? txPostcard({
                      txid: tx.txid,
                      rate: feeRate(tx),
                      place: place(),
                      confirmedIn: tx.blockHeight,
                      confirmations: confirmations(heights.tip.height, tx.blockHeight),
                      readAt: txAt,
                      floors: line?.floors ?? [],
                      slab: slab(),
                  })
                : null,
        site: siteAddress(siteUrl),
        onStatus: (message) => {
            status.textContent = message;
        },
    });

    function push(): void {
        const depth = tx?.blockHeight == null ? null : heights.tip.height - tx.blockHeight;
        parts.offer('yours', tx !== null && !(tx.confirmed && (depth ?? 0) >= MINED_SHOWN));
        parts.refresh();
        view.set({
            floors: line?.floors ?? [],
            fills: line?.fills ?? [],
            counts: line?.counts ?? [],
            rate: tx ? feeRate(tx) : null,
            slab: slab(),
            confirmed: tx?.confirmed === true,
            confirmedDepth: depth,
            mined: minedFills(heights.tip),
            height: heights.tip.height,
            zoom: held,
            focus: parts.focus,
            room: parts.room(),
        });
    }

    function sayZoom(): void {
        zoomLine.textContent = held === 0 ? TX.zoomAll : TX_TEXT.zoomClose(tx !== null);
    }

    zoom.addEventListener('input', () => {
        held = Number(zoom.value) / TX_ZOOM_STEPS;
        zoom.style.setProperty('--at', String(held));
        sayZoom();
        push();
    });

    function renderLine(): void {
        if (!line) return;
        const items = line.floors.map((floor, index) => {
            const item = document.createElement('li');
            item.textContent = TX_TEXT.lineLabel(
                String(index + 1),
                rateText(floor),
                formatWhole(line?.counts[index] ?? 0),
            );
            if (slab() === index + 1 && tx && !tx.confirmed) item.className = 'line-list__mine';
            return item;
        });
        list.replaceChildren(...items);
        source.textContent = TX_TEXT.source(formatUtcClock(lineAt));
    }

    function renderTx(): void {
        if (!tx) return;
        unit.hidden = false;
        rollText(rate, rateText(feeRate(tx)));
        if (tx.confirmed && tx.blockHeight !== null) {
            const count = confirmations(heights.tip.height, tx.blockHeight);
            sentence.textContent =
                count <= 1
                    ? TX_TEXT.confirmedOne(formatWhole(tx.blockHeight))
                    : TX_TEXT.confirmed(formatWhole(tx.blockHeight), formatWhole(count));
        } else {
            sentence.textContent = place();
        }
        detail.textContent = TX_TEXT.detail(formatWhole(tx.fee), formatWhole(Math.round(tx.vsize)));
        hash.textContent = tx.txid;
        hash.hidden = false;
        share.setEnabled(true);
        share.refresh();
    }

    function say(message: string): void {
        sentence.textContent = message;
    }

    /** A new question clears the last answer at once, so its rate, id and postcard never stand under another. */
    function forget(): void {
        if (!tx) return;
        tx = null;
        unit.hidden = true;
        rollText(rate, EMPTY_FIGURE);
        detail.textContent = '';
        hash.textContent = '';
        hash.hidden = true;
        share.setEnabled(false);
        sayZoom();
        renderLine();
        push();
    }

    async function refreshLine(): Promise<void> {
        try {
            const next = await fetchLine(fetcher);
            if (disposed) return;
            line = next;
            lineAt = Date.now();
            renderLine();
            renderTx();
            push();
        } catch {
            if (!line && !disposed)
                list.replaceChildren(Object.assign(document.createElement('li'), { textContent: TX_TEXT.failed }));
        }
    }

    async function follow(txid: string, quiet = false): Promise<void> {
        const ask = ++asking;
        if (!quiet) {
            forget();
            say(TX_TEXT.looking);
        }
        try {
            const next = await fetchTx(fetcher, txid);
            if (disposed || ask !== asking) return;
            tx = next;
            txAt = Date.now();
            sayZoom();
            renderTx();
            renderLine();
            push();
        } catch (error) {
            if (disposed || ask !== asking) return;
            const unknown = error instanceof NotFound;
            // A background refresh that cannot get through leaves the last answer standing.
            if (quiet && !unknown) return;
            forget();
            say(unknown ? TX_TEXT.notFound : TX_TEXT.failed);
        }
    }

    input.addEventListener('input', () => {
        if (!detectSecret(input.value)) return;
        input.value = '';
        asking += 1;
        forget();
        say(TX_TEXT.secret);
    });

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const text = input.value.trim();
        if (!isTxid(text)) {
            asking += 1;
            forget();
            say(TX_TEXT.invalid);
            return;
        }
        void follow(text.toLowerCase());
    });

    pick.addEventListener('click', async () => {
        const ask = ++asking;
        forget();
        say(TX_TEXT.looking);
        try {
            const txid = await fetchRecentTxid(fetcher);
            if (disposed || ask !== asking) return;
            input.value = txid;
            await follow(txid);
        } catch {
            if (!disposed && ask === asking) say(TX_TEXT.failed);
        }
    });

    const timer = window.setInterval(() => {
        if (document.hidden) return;
        void refreshLine();
        if (tx && !tx.confirmed) void follow(tx.txid, true);
    }, REFRESH_MS);
    const stopTip = heights.subscribe(() => {
        renderTx();
        push();
    });
    void refreshLine();

    return () => {
        disposed = true;
        window.clearInterval(timer);
        stopTip();
        share.dispose();
        view.detach();
        parts.dispose();
    };
}
