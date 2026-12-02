import { type BirthBlock, fetchBirthBlock, NoBlockYet } from '../../data/birth.ts';
import { heightFeed } from '../../data/height.ts';
import { mountPicture } from '../../gauges/mount.ts';
import type { SceneData } from '../../gauges/types.ts';
import { dayOf, dayStart, foundThatDay, GENESIS_DAY, isBeforeBitcoin } from '../../model/birth.ts';
import { issued, MAX_SUPPLY, SATS_PER_BTC, subsidy } from '../../model/supply.ts';
import { bindShareBar } from '../../postcard/bar.ts';
import { siteAddress } from '../../postcard/site.ts';
import { birthPostcard } from '../../postcard/words.ts';
import { BIRTH } from '../../ui/copy.ts';
import { BIRTH_TEXT, eraRewards } from '../../ui/copy-birth.ts';
import { BLOCK_TEXT } from '../../ui/copy-block.ts';
import { EMPTY_FIGURE } from '../../ui/output.ts';
import { find } from '../../util/dom.ts';
import { formatBtcExact, formatDay, formatUtcClock, formatUtcStamp, formatWhole } from '../../util/format.ts';

interface Found {
    day: string;
    block: BirthBlock;
    readAt: number;
    headline: string;
}

function today(): string {
    return dayOf(Date.now() / 1000);
}

function headlineFor(day: string, block: BirthBlock): string {
    const clock = formatUtcClock(block.time * 1000).replace(/ UTC$/, '');
    const dayText = formatDay((dayStart(day) ?? 0) * 1000);
    if (isBeforeBitcoin(day)) return BIRTH_TEXT.before(dayText);
    if (day === GENESIS_DAY) return BIRTH_TEXT.genesisDay(clock);
    if (foundThatDay(block.time, day)) return BIRTH_TEXT.sameDay(dayText, clock, block.pool);
    return BIRTH_TEXT.nextDay(dayText, formatDay(block.time * 1000), clock);
}

export function mountBirth(root: HTMLElement, siteUrl: string): () => void {
    const heights = heightFeed();
    const form = find<HTMLFormElement>(root, '.tool__inputs');
    const input = find<HTMLInputElement>(root, '#birth-day');
    const button = find<HTMLButtonElement>(root, '#birth-find');
    const lookupStatus = find(root, '#birth-status');
    const figure = find(root, '#tool-result-figure');
    const sentence = find(root, '#tool-result');
    const detail = find(root, '#tool-result-detail');
    const status = find(root, '#tool-result-status');
    const source = find(root, '#tool-source');
    const message = find(root, '#birth-message');
    const messageLabel = find(root, '#birth-message-label');
    const messageText = find(root, '#birth-message-text');
    const panel = find(root, '#birth-detail');
    const numbers = find(root, '#birth-numbers');
    const picture = mountPicture(root);

    let found: Found | null = null;
    let asking = 0;
    let busy = false;

    const tip = () => Math.max(heights.tip.height, found?.block.height ?? 0);

    const share = bindShareBar(root, {
        postcard: () =>
            found
                ? birthPostcard({
                      day: formatDay((dayStart(found.day) ?? 0) * 1000),
                      height: found.block.height,
                      tip: tip(),
                      headline: found.headline,
                      readAt: found.readAt,
                  })
                : null,
        site: siteAddress(siteUrl),
        onStatus: (text) => {
            status.textContent = text;
        },
    });

    function scene(): SceneData {
        const top = tip();
        return {
            id: 'birth',
            height: found?.block.height ?? null,
            tip: top,
            labels: {
                start: BIRTH_TEXT.labels.start,
                now: BIRTH_TEXT.labels.now(formatWhole(top)),
                you: found ? BIRTH_TEXT.labels.you(formatWhole(found.block.height)) : '',
                rewards: eraRewards(top),
            },
        };
    }

    function drawPicture(): void {
        picture.set(scene, found ? BIRTH_TEXT.caption : BIRTH_TEXT.captionEmpty);
    }

    function row(label: string, value: string): HTMLDivElement {
        const item = document.createElement('div');
        item.className = 'stat';
        const term = document.createElement('dt');
        term.textContent = label;
        const description = document.createElement('dd');
        description.textContent = value;
        item.append(term, description);
        return item;
    }

    function clear(text: string): void {
        found = null;
        const empty = document.createElement('span');
        empty.className = 'result__empty';
        empty.textContent = text;
        sentence.replaceChildren(empty);
        figure.textContent = EMPTY_FIGURE;
        detail.textContent = '';
        message.hidden = true;
        panel.hidden = true;
        source.textContent = BIRTH.sourceIdle;
        share.setEnabled(false);
        drawPicture();
    }

    function show(next: Found): void {
        found = next;
        const { block } = next;
        const unit = document.createElement('span');
        unit.className = 'result__unit';
        unit.textContent = BIRTH_TEXT.unit;
        figure.replaceChildren(formatWhole(block.height), ' ', unit);
        sentence.textContent = next.headline;
        const coins = issued(block.height);
        const txs = block.txCount === null ? '?' : BIRTH_TEXT.txs(block.txCount, formatWhole(block.txCount));
        const facts = BIRTH_TEXT.detail(
            txs,
            block.reward === null ? null : formatBtcExact(block.reward),
            formatWhole(Math.floor(coins / SATS_PER_BTC)),
            BIRTH_TEXT.share((coins / MAX_SUPPLY) * 100),
        );
        detail.textContent = block.height === 0 ? `${facts} ${BIRTH_TEXT.genesisCoins}` : facts;
        message.hidden = false;
        messageLabel.textContent = block.message ? BIRTH_TEXT.wrote : BIRTH_TEXT.silent;
        messageText.textContent = block.message ?? '';
        messageText.hidden = block.message === null;
        numbers.replaceChildren(
            row(BLOCK_TEXT.rows.height, formatWhole(block.height)),
            row(BLOCK_TEXT.rows.found, formatUtcStamp(block.time * 1000)),
            row(BLOCK_TEXT.rows.pool, block.pool ?? BLOCK_TEXT.unknown),
            row(BLOCK_TEXT.rows.txs, block.txCount === null ? BLOCK_TEXT.unknown : formatWhole(block.txCount)),
            row(BLOCK_TEXT.rows.reward, block.reward === null ? BLOCK_TEXT.unknown : formatBtcExact(block.reward)),
            row(BLOCK_TEXT.rows.newCoins, formatBtcExact(subsidy(block.height))),
        );
        panel.hidden = false;
        source.textContent = BIRTH_TEXT.source(formatUtcStamp(next.readAt));
        status.textContent = next.headline;
        share.setEnabled(true);
        share.refresh();
        drawPicture();
    }

    function chosen(): string | null {
        const day = input.value;
        if (dayStart(day) === null) return null;
        return day > today() ? null : day;
    }

    function sync(): void {
        button.disabled = busy || chosen() === null;
    }

    async function findBlock(): Promise<void> {
        const day = chosen();
        if (day === null || busy) return;
        const mine = ++asking;
        busy = true;
        sync();
        button.textContent = BIRTH_TEXT.finding;
        lookupStatus.hidden = true;
        try {
            const block = await fetchBirthBlock((url, init) => window.fetch(url, init), day);
            if (mine === asking) show({ day, block, readAt: Date.now(), headline: headlineFor(day, block) });
        } catch (error) {
            if (mine === asking) {
                lookupStatus.hidden = false;
                lookupStatus.textContent = error instanceof NoBlockYet ? BIRTH_TEXT.noBlockYet : BIRTH_TEXT.failed;
            }
        } finally {
            if (mine === asking) {
                busy = false;
                button.textContent = BIRTH.find;
                sync();
            }
        }
    }

    function onInput(): void {
        asking += 1;
        busy = false;
        button.textContent = BIRTH.find;
        lookupStatus.hidden = true;
        if (input.value !== '' && dayStart(input.value) !== null && input.value > today()) {
            lookupStatus.hidden = false;
            lookupStatus.textContent = BIRTH_TEXT.future;
        }
        if (found?.day !== input.value) clear(BIRTH.empty);
        sync();
    }

    const onSubmit = (event: SubmitEvent) => {
        event.preventDefault();
        findBlock().catch(() => {});
    };
    form.addEventListener('submit', onSubmit);
    input.max = today();
    input.addEventListener('input', onInput);
    button.addEventListener('click', () => {
        findBlock().catch(() => {});
    });
    for (const chip of root.querySelectorAll<HTMLButtonElement>('[data-day]')) {
        chip.addEventListener('click', () => {
            input.value = chip.dataset.day ?? '';
            onInput();
            findBlock().catch(() => {});
        });
    }
    const stopTip = heights.subscribe(drawPicture);
    clear(BIRTH.empty);
    sync();

    return () => {
        asking += 1;
        stopTip();
        form.removeEventListener('submit', onSubmit);
        share.dispose();
        picture.dispose();
    };
}
