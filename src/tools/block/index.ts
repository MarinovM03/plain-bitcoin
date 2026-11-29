import { type BlockExtras, fetchBlockExtras } from '../../data/block.ts';
import { heightFeed, type Tip } from '../../data/height.ts';
import { priceFeed } from '../../data/price.ts';
import { mountPicture } from '../../gauges/mount.ts';
import { blockFacts } from '../../model/block.ts';
import { bindShareBar } from '../../postcard/bar.ts';
import { siteAddress } from '../../postcard/site.ts';
import { type BlockText, blockText } from '../../postcard/words.ts';
import { BLOCK, PICTURE, TOOL_PAGE } from '../../ui/copy.ts';
import { BLOCK_TEXT } from '../../ui/copy-block.ts';
import { EMPTY_FIGURE } from '../../ui/output.ts';
import { find } from '../../util/dom.ts';
import { formatUtcClock } from '../../util/format.ts';

const AGE_TICK_MS = 15_000;
const NO_LABELS = { reward: '', rewardValue: '', newCoins: '', fees: '', range: '', low: '', median: '', high: '' };

const fetcher = (url: string, init?: RequestInit) => window.fetch(url, init);

function newest(tip: Tip) {
    const block = tip.blocks[0];
    return tip.source === 'live' && block?.height === tip.height ? block : null;
}

export function mountBlock(root: HTMLElement, siteUrl: string): () => void {
    const heights = heightFeed();
    const prices = priceFeed();
    const label = find(root, '#tool-result-label');
    const figure = find(root, '#tool-result-figure');
    const sentence = find(root, '#tool-result');
    const detail = find(root, '#tool-result-detail');
    const status = find(root, '#tool-result-status');
    const source = find(root, '#tool-source');
    const panel = find(root, '#block-detail');
    const numbers = find(root, '#block-numbers');
    const picture = mountPicture(root);

    let extras: BlockExtras | null = null;
    let asked: string | null = null;
    let text: BlockText | null = null;
    let announced = -1;
    let disposed = false;

    const share = bindShareBar(root, {
        postcard: () => text?.postcard ?? null,
        site: siteAddress(siteUrl),
        onStatus: (message) => {
            status.textContent = message;
        },
    });

    function say(message: string): void {
        text = null;
        const empty = document.createElement('span');
        empty.className = 'result__empty';
        empty.textContent = message;
        sentence.replaceChildren(empty);
        figure.textContent = EMPTY_FIGURE;
        detail.textContent = '';
        panel.hidden = true;
        share.setEnabled(false);
        picture.set({ id: 'block', newCoins: 0, fees: null, range: null, labels: NO_LABELS }, PICTURE.blockEmpty);
    }

    function render(): void {
        const tip = heights.tip;
        const block = newest(tip);
        if (!block) {
            say(tip.source === 'offline' ? BLOCK_TEXT.estimated : BLOCK.loading);
            return;
        }
        const readAt = tip.blocksAt ?? tip.checkedAt;
        const quote = prices.quote;
        const next = blockText({
            facts: blockFacts(block, extras),
            api: tip.api ?? 'mempool.space',
            readAt,
            now: Date.now(),
            usd: quote.source === 'last close' ? null : quote.value.usd,
        });
        text = next;
        label.textContent = `${TOOL_PAGE.resultLabel} · ${formatUtcClock(readAt)}`;
        const unit = document.createElement('span');
        unit.className = 'result__unit';
        unit.textContent = next.unit;
        figure.replaceChildren(next.figure, ' ', unit);
        sentence.textContent = next.headline;
        detail.textContent = next.detail;
        numbers.replaceChildren(
            ...next.rows.map((row) => {
                const item = document.createElement('div');
                item.className = 'stat';
                const term = document.createElement('dt');
                term.textContent = row.label;
                const value = document.createElement('dd');
                value.textContent = row.value;
                item.append(term, value);
                return item;
            }),
        );
        panel.hidden = false;
        picture.set(next.gauge, next.caption);
        source.textContent = BLOCK_TEXT.source(tip.api ?? 'mempool.space', formatUtcClock(readAt), extras !== null);
        share.setEnabled(true);
        share.refresh();
        if (announced !== block.height) {
            announced = block.height;
            status.textContent = next.headline;
        }
    }

    function load(): void {
        const tip = heights.tip;
        const block = newest(tip);
        if (!block?.hash || tip.api !== 'mempool.space' || asked === block.hash) return;
        const hash = block.hash;
        asked = hash;
        fetchBlockExtras(fetcher, hash)
            .then((next) => {
                if (disposed || asked !== hash) return;
                extras = next;
                render();
            })
            .catch(() => {});
    }

    const stopTip = heights.subscribe(() => {
        render();
        load();
    });
    const stopPrices = prices.subscribe(render);
    const ticker = window.setInterval(() => {
        if (!document.hidden && text) render();
    }, AGE_TICK_MS);
    render();
    load();

    return () => {
        disposed = true;
        window.clearInterval(ticker);
        stopTip();
        stopPrices();
        share.dispose();
        picture.dispose();
    };
}
