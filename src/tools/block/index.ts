import { type BlockExtras, fetchRecentExtras } from '../../data/block.ts';
import { type ChainBlock, heightFeed, type Tip } from '../../data/height.ts';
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
import { formatMinutes, formatUtcClock, formatWhole } from '../../util/format.ts';

const AGE_TICK_MS = 15_000;
const EXPLORER = 'https://mempool.space/block/';
const NO_LABELS = { key: '', bands: [], reward: '', rewardValue: '', newCoins: '', fees: '' };

const fetcher = (url: string, init?: RequestInit) => window.fetch(url, init);

interface Mark {
    text: string | null;
    /** Leading characters of `text` to leave unmarked, such as the "by" before a pool. */
    skip: number;
    className: string;
}

/** The sentence as text nodes with each mark's words in its own element; overlapping marks are left plain. */
function marked(sentence: string, marks: readonly Mark[]): Node[] {
    const spans: { start: number; end: number; className: string }[] = [];
    for (const mark of marks) {
        if (!mark.text) continue;
        const at = sentence.lastIndexOf(mark.text);
        if (at < 0) continue;
        const start = at + mark.skip;
        const end = at + mark.text.length;
        if (spans.some((span) => start < span.end && end > span.start)) continue;
        spans.push({ start, end, className: mark.className });
    }
    spans.sort((a, b) => a.start - b.start);
    const nodes: Node[] = [];
    let from = 0;
    for (const span of spans) {
        nodes.push(document.createTextNode(sentence.slice(from, span.start)));
        const element = document.createElement(span.className === 'result__pool' ? 'strong' : 'span');
        element.className = span.className;
        element.textContent = sentence.slice(span.start, span.end);
        nodes.push(element);
        from = span.end;
    }
    nodes.push(document.createTextNode(sentence.slice(from)));
    return nodes;
}

/** The blocks the feed has read, newest first, once the newest of them is the live tip. */
function recent(tip: Tip): readonly ChainBlock[] {
    return tip.source === 'live' && tip.blocks[0]?.height === tip.height ? tip.blocks : [];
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
    const explorer = find<HTMLAnchorElement>(root, '#block-explorer');
    const pick = find(root, '#block-pick');
    const pickRow = find(root, '#block-pick-row');
    const picture = mountPicture(root);

    const extras = new Map<number, BlockExtras>();
    let asked = -1;
    let chosen: number | null = null;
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
        pick.hidden = true;
        explorer.hidden = true;
        share.setEnabled(false);
        picture.set(
            { id: 'block', squares: 0, bands: null, newCoins: 0, fees: null, labels: NO_LABELS },
            PICTURE.blockEmpty,
        );
    }

    function age(block: ChainBlock): string | null {
        return block.time === null ? null : formatMinutes(Date.now() / 1000 - block.time);
    }

    function renderPick(blocks: readonly ChainBlock[], shown: ChainBlock): void {
        const busiest = Math.max(1, ...blocks.map((block) => block.txCount ?? 0));
        const buttons = blocks.map((block) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'pick';
            button.dataset.height = String(block.height);
            button.setAttribute('aria-pressed', String(block.height === shown.height));
            const txs = block.txCount === null ? null : formatWhole(block.txCount);
            const ago = age(block);
            button.setAttribute(
                'aria-label',
                BLOCK_TEXT.pick(
                    formatWhole(block.height),
                    txs === null ? null : `${txs} ${BLOCK_TEXT.unit(block.txCount ?? 0)}`,
                    ago === null ? null : BLOCK_TEXT.ago(ago),
                ),
            );
            const box = document.createElement('span');
            box.className = 'pick__box';
            box.setAttribute('aria-hidden', 'true');
            const fill = document.createElement('span');
            fill.className = 'pick__fill';
            fill.style.setProperty('--fill', String((block.txCount ?? 0) / busiest));
            box.append(fill);
            const when = document.createElement('span');
            when.className = 'pick__age';
            when.setAttribute('aria-hidden', 'true');
            when.textContent = block.time === null ? '' : BLOCK_TEXT.pickAge(Date.now() / 1000 - block.time);
            const height = document.createElement('span');
            height.className = 'pick__height';
            height.setAttribute('aria-hidden', 'true');
            height.textContent = formatWhole(block.height);
            const count = document.createElement('span');
            count.className = 'pick__txs';
            count.setAttribute('aria-hidden', 'true');
            count.textContent = block.txCount === null ? '' : BLOCK_TEXT.pickTxs(block.txCount);
            button.append(when, box, height, count);
            return button;
        });
        const focused = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.height : null;
        pickRow.replaceChildren(...buttons);
        if (focused) buttons.find((button) => button.dataset.height === focused)?.focus();
        pick.hidden = blocks.length < 2;
    }

    function render(): void {
        const tip = heights.tip;
        const blocks = recent(tip);
        const block = blocks.find((entry) => entry.height === chosen) ?? blocks[0];
        if (!block) {
            say(tip.source === 'offline' ? BLOCK_TEXT.estimated : BLOCK.loading);
            return;
        }
        if (block.height !== chosen) chosen = null;
        const readAt = tip.blocksAt ?? tip.checkedAt;
        const quote = prices.quote;
        const own = extras.get(block.height) ?? null;
        const next = blockText({
            facts: blockFacts(block, own),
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
        sentence.replaceChildren(
            ...marked(next.headline, [
                { text: next.pool === null ? null : ` by ${next.pool}`, skip: 4, className: 'result__pool' },
                { text: next.age, skip: 0, className: 'result__age' },
            ]),
        );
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
        explorer.hidden = block.hash === null;
        if (block.hash) explorer.href = `${EXPLORER}${block.hash}`;
        renderPick(blocks, block);
        picture.set(next.gauge, next.caption);
        source.textContent = BLOCK_TEXT.source(tip.api ?? 'mempool.space', formatUtcClock(readAt), own !== null);
        share.setEnabled(true);
        share.refresh();
        if (announced !== block.height) {
            announced = block.height;
            status.textContent = next.headline;
        }
    }

    function load(): void {
        const tip = heights.tip;
        const newest = recent(tip)[0];
        if (!newest || tip.api !== 'mempool.space' || asked === newest.height) return;
        const height = newest.height;
        asked = height;
        fetchRecentExtras(fetcher, height)
            .then((list) => {
                if (disposed || asked !== height) return;
                for (const entry of list) extras.set(entry.height, entry);
                render();
            })
            .catch(() => {});
    }

    pickRow.addEventListener('click', (event) => {
        const button = (event.target as Element).closest<HTMLButtonElement>('.pick');
        if (!button) return;
        const height = Number(button.dataset.height);
        chosen = height === recent(heights.tip)[0]?.height ? null : height;
        render();
    });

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
