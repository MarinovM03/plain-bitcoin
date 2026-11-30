import { type DifficultyReading, fetchDifficulty } from '../../data/difficulty.ts';
import { heightFeed } from '../../data/height.ts';
import { mountPicture } from '../../gauges/mount.ts';
import { difficultyClock } from '../../model/difficulty.ts';
import { bindShareBar } from '../../postcard/bar.ts';
import { siteAddress } from '../../postcard/site.ts';
import { type DifficultyText, difficultyText } from '../../postcard/words.ts';
import { DIFFICULTY, PICTURE, TOOL_PAGE } from '../../ui/copy.ts';
import { DIFFICULTY_TEXT } from '../../ui/copy-difficulty.ts';
import { EMPTY_FIGURE } from '../../ui/output.ts';
import { find } from '../../util/dom.ts';
import { formatUtcClock } from '../../util/format.ts';

/** The ten-minute count moves with the clock, so the picture is redrawn this often between blocks. */
const TICK_MS = 60_000;

const fetcher = (url: string, init?: RequestInit) => window.fetch(url, init);

export function mountDifficulty(root: HTMLElement, siteUrl: string): () => void {
    const heights = heightFeed();
    const label = find(root, '#tool-result-label');
    const figure = find(root, '#tool-result-figure');
    const sentence = find(root, '#tool-result');
    const detail = find(root, '#tool-result-detail');
    const status = find(root, '#tool-result-status');
    const source = find(root, '#tool-source');
    const panel = find(root, '#difficulty-detail');
    const numbers = find(root, '#difficulty-numbers');
    const picture = mountPicture(root);

    let reading: DifficultyReading | null = null;
    let state: 'idle' | 'asking' | 'failed' = 'idle';
    let asked = -1;
    let text: DifficultyText | null = null;
    let announced = '';
    let disposed = false;

    const share = bindShareBar(root, {
        postcard: () => text?.postcard ?? null,
        site: siteAddress(siteUrl),
        onStatus: (message) => {
            status.textContent = message;
        },
    });

    function loading(): void {
        text = null;
        const empty = document.createElement('span');
        empty.className = 'result__empty';
        empty.textContent = DIFFICULTY.loading;
        sentence.replaceChildren(empty);
        figure.textContent = EMPTY_FIGURE;
        detail.textContent = '';
        panel.hidden = true;
        share.setEnabled(false);
        picture.set(
            {
                id: 'difficulty',
                found: 0,
                expected: null,
                averageSeconds: null,
                labels: { found: '', gap: '', left: '', pace: '', average: '', target: '' },
            },
            PICTURE.difficultyEmpty,
        );
    }

    function render(): void {
        const tip = heights.tip;
        if (tip.source === 'checking') {
            loading();
            return;
        }
        const live = tip.source === 'live';
        const clock = difficultyClock(tip.height, Date.now(), live ? reading : null);
        const readAt = tip.checkedAt;
        const next = difficultyText({ clock, height: tip.height, api: tip.api ?? 'mempool.space', readAt });
        text = next;
        label.textContent = `${TOOL_PAGE.resultLabel} · ${formatUtcClock(readAt)}`;
        const unit = document.createElement('span');
        unit.className = 'result__unit';
        unit.textContent = next.unit;
        figure.replaceChildren(next.figure, ' ', unit);
        sentence.textContent = next.headline;
        const waiting = live && clock.change === null && state === 'asking';
        detail.textContent = !live ? DIFFICULTY_TEXT.estimated : waiting ? '' : next.detail;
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
        source.textContent = DIFFICULTY_TEXT.source(
            tip.api ?? 'mempool.space',
            formatUtcClock(readAt),
            clock.change !== null,
        );
        share.setEnabled(true);
        share.refresh();
        const heard = `${next.headline} ${next.figure}`;
        if (heard !== announced && !waiting) {
            announced = heard;
            status.textContent = next.headline;
        }
    }

    function load(): void {
        const tip = heights.tip;
        if (tip.source !== 'live' || tip.api !== 'mempool.space' || asked === tip.height) return;
        const height = tip.height;
        asked = height;
        state = 'asking';
        fetchDifficulty(fetcher)
            .then((next) => {
                if (disposed || asked !== height) return;
                reading = next;
                state = 'idle';
                render();
            })
            .catch(() => {
                if (disposed || asked !== height) return;
                state = 'failed';
                render();
            });
    }

    const stopTip = heights.subscribe(() => {
        load();
        render();
    });
    const ticker = window.setInterval(() => {
        if (!document.hidden && text) render();
    }, TICK_MS);
    load();
    render();

    return () => {
        disposed = true;
        window.clearInterval(ticker);
        stopTip();
        share.dispose();
        picture.dispose();
    };
}
