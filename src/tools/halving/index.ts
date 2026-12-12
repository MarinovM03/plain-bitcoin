import { PAST_HALVINGS } from '../../data/halvings.ts';
import { heightFeed } from '../../data/height.ts';
import { attach } from '../../hero/bus.ts';
import { halvingClock, recentBlockSeconds } from '../../model/halving.ts';
import { HALVING_INTERVAL, issuedBeforeEra, MAX_SUPPLY, subsidy, supplyAt } from '../../model/supply.ts';
import { bindShareBar } from '../../postcard/bar.ts';
import { siteAddress } from '../../postcard/site.ts';
import { halvingPostcard } from '../../postcard/words.ts';
import { HALVING } from '../../ui/copy.ts';
import { HALVING_TEXT } from '../../ui/copy-halving.ts';
import { halvingLines, SCRUB_ERAS, SCRUB_STEP, scrubLine } from '../../ui/halving-view.ts';
import { rollText } from '../../ui/roll.ts';
import { mountParts } from '../../ui/scene-parts.ts';
import { find } from '../../util/dom.ts';
import { formatBtcExact, formatUtcClock, formatWhole, isoDayMs } from '../../util/format.ts';

function cell(text: string): HTMLTableCellElement {
    const element = document.createElement('td');
    element.textContent = text;
    return element;
}

export function mountHalving(root: HTMLElement, siteUrl: string): () => void {
    const heights = heightFeed();
    const kicker = find(root, '#halving-kicker');
    const blocks = find(root, '#halving-blocks');
    const sentence = find(root, '#halving-sentence');
    const when = find(root, '#halving-when');
    const scrub = find<HTMLInputElement>(root, '#halving-scrub');
    const line = find(root, '#halving-scrub-line');
    const now = find<HTMLButtonElement>(root, '#halving-now');
    const eras = find(root, '#halving-eras');
    const source = find(root, '#tool-source');
    const status = find(root, '#halving-status');
    let tip = heights.tip;
    let scrubbing = false;

    let shown = tip.height;

    const stage = find(root, '[data-machine="halving"]');
    const parts = mountParts(stage, {
        parts: HALVING_TEXT.parts,
        sceneLabel: HALVING_TEXT.sceneLabel,
        close: HALVING_TEXT.close,
        now: (part) => {
            const supply = supplyAt(shown);
            const era = Math.floor(shown / HALVING_INTERVAL);
            if (part === 'done')
                return era === 0
                    ? HALVING_TEXT.doneNone
                    : HALVING_TEXT.doneNow(String(era), `${((issuedBeforeEra(era) / MAX_SUPPLY) * 100).toFixed(1)}%`);
            if (part === 'now')
                return HALVING_TEXT.eraNowLine(
                    String(era + 1),
                    formatBtcExact(supply.subsidy),
                    String(Math.floor(((shown % HALVING_INTERVAL) / HALVING_INTERVAL) * 100)),
                );
            if (part === 'next')
                return HALVING_TEXT.nextNow(formatWhole(supply.blocksToHalving), formatBtcExact(supply.nextSubsidy));
            return HALVING_TEXT.laterNow(formatBtcExact(MAX_SUPPLY - issuedBeforeEra(era + 1)));
        },
        changed: () => show(shown),
    });
    const view = attach(stage, 'halving', { height: shown, focus: null, room: 0 }, { page: true });
    function show(height: number): void {
        shown = height;
        const era = Math.floor(height / HALVING_INTERVAL);
        parts.offer('done', era > 0);
        parts.offer('later', era < SCRUB_ERAS - 1);
        parts.refresh();
        view.set({ height, focus: parts.focus, room: parts.room() });
    }

    const pace = () => (tip.source === 'live' ? recentBlockSeconds(tip.blocks.map((block) => block.time)) : null);
    const clock = () => halvingClock(tip.height, Date.now(), pace());

    const share = bindShareBar(root, {
        postcard: () =>
            halvingPostcard({
                clock: clock(),
                height: tip.height,
                live: tip.source === 'live',
                checkedAt: tip.checkedAt,
            }),
        site: siteAddress(siteUrl),
        onStatus: (message) => {
            status.textContent = message;
        },
    });

    function endOf(era: number, current: ReturnType<typeof clock>): string {
        const past = PAST_HALVINGS[era];
        if (past) return HALVING_TEXT.endsDone(String(new Date(isoDayMs(past)).getUTCFullYear()));
        const eraNow = Math.floor(tip.height / HALVING_INTERVAL);
        const ms = current.estimatedAt + (era - eraNow) * HALVING_INTERVAL * current.pace * 1000;
        return HALVING_TEXT.endsAbout(String(new Date(ms).getUTCFullYear()));
    }

    function renderEras(): void {
        const current = clock();
        const eraNow = Math.floor(tip.height / HALVING_INTERVAL);
        const rows = Array.from({ length: SCRUB_ERAS }, (_, era) => {
            const row = document.createElement('tr');
            if (era === eraNow) row.className = 'era-table__now';
            const first = era * HALVING_INTERVAL;
            row.append(
                cell(era === eraNow ? `${era + 1} · ${HALVING_TEXT.eraNow}` : String(era + 1)),
                cell(`${formatWhole(first)} – ${formatWhole(first + HALVING_INTERVAL - 1)}`),
                cell(formatBtcExact(subsidy(first))),
                cell(endOf(era, current)),
            );
            return row;
        });
        eras.replaceChildren(...rows);
    }

    function render(): void {
        const current = clock();
        const height = formatWhole(tip.height);
        kicker.textContent = tip.source === 'live' ? HALVING_TEXT.kicker(height) : HALVING.kickerEstimate(height);
        rollText(blocks, formatWhole(current.blocks));
        const lines = halvingLines(current);
        sentence.textContent = lines.sentence;
        when.textContent = lines.when;
        source.textContent =
            tip.source === 'live' && tip.api
                ? HALVING_TEXT.source(tip.api, formatUtcClock(tip.checkedAt))
                : HALVING_TEXT.sourceEstimate;
        if (!scrubbing) {
            scrub.value = String(Math.round(tip.height / SCRUB_STEP));
            showScrub(tip.height);
            show(tip.height);
        }
        renderEras();
        share.refresh();
    }

    function showScrub(height: number): void {
        scrub.style.setProperty('--at', String(Number(scrub.value) / Number(scrub.max)));
        line.textContent = scrubLine(height);
    }

    scrub.addEventListener('input', () => {
        scrubbing = true;
        now.hidden = false;
        const height = Number(scrub.value) * SCRUB_STEP;
        showScrub(height);
        show(height);
    });
    now.addEventListener('click', () => {
        scrubbing = false;
        now.hidden = true;
        render();
        scrub.focus();
    });

    const stop = heights.subscribe((next) => {
        tip = next;
        render();
    });
    render();
    share.setEnabled(true);

    return () => {
        stop();
        share.dispose();
        view.detach();
        parts.dispose();
    };
}
