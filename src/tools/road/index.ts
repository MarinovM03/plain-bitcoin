import { type DayBlock, fetchDayBlock, NoBlockYet } from '../../data/day-block.ts';
import { nextHalving } from '../../data/halvings.ts';
import { heightFeed } from '../../data/height.ts';
import { mountPicture } from '../../gauges/mount.ts';
import { attach, PART_EVENT } from '../../hero/bus.ts';
import { dayOf, dayStart, foundThatDay } from '../../model/day-block.ts';
import {
    type DayParts,
    dayMs,
    distanceFrom,
    EARLIEST_YEAR,
    GENESIS_DAY,
    gapFrom,
    nearestStep,
    parseDay,
    placeOn,
    precisionOf,
    sameDayOfYear,
    splitPasted,
    typedPart,
} from '../../model/road.ts';
import { SATS_PER_BTC, supplyAt } from '../../model/supply.ts';
import { bindShareBar } from '../../postcard/bar.ts';
import { siteAddress } from '../../postcard/site.ts';
import { roadPostcard } from '../../postcard/words.ts';
import { ROAD } from '../../ui/copy.ts';
import {
    ageWords,
    dayAndMonth,
    formatWhen,
    ROAD_STEPS,
    ROAD_TEXT,
    type RoadEntry,
    roadScene,
    roadTrail,
    STEP_ERAS,
    shownWhen,
    spanText,
} from '../../ui/copy-road.ts';
import { html } from '../../ui/html.ts';
import { EMPTY_FIGURE } from '../../ui/output.ts';
import { renderRoadAll, renderRoadCard, renderRoadStory } from '../../ui/road-steps.ts';
import { find } from '../../util/dom.ts';
import { formatDay, formatUtcClock, formatUtcStamp, formatWhole } from '../../util/format.ts';
import { setHtml } from '../../util/trusted.ts';

const ENTRIES = ROAD_STEPS;
const WHENS = ENTRIES.map((entry) => entry.when);
const RANK = { day: 0, month: 1, year: 2 } as const;
const PART_ORDER = ['day', 'month', 'year'] as const;
const SEPARATORS = new Set(['/', '.', '-', ' ', ',']);
const SWIPE = 40;
const ERA_NAMES = ROAD_TEXT.picture.eras;
const FIRST_STEP = Math.max(
    0,
    ENTRIES.findIndex((entry) => entry.id === 'block-0'),
);

interface Placed {
    day: string;
    place: string;
}

function placePhrase(day: string): Placed {
    const { before, during, after } = placeOn(day, WHENS);
    if (during.length > 0) {
        const sorted = [...during].sort(
            (a, b) => RANK[precisionOf(WHENS[a] ?? '')] - RANK[precisionOf(WHENS[b] ?? '')],
        );
        const precision = precisionOf(WHENS[sorted[0] ?? 0] ?? '');
        const names = sorted
            .filter((index) => precisionOf(WHENS[index] ?? '') === precision)
            .slice(0, 2)
            .map((index) => ENTRIES[index]?.short ?? '')
            .join(' and ');
        const phrase =
            precision === 'day'
                ? ROAD_TEXT.place.sameDay(names)
                : precision === 'month'
                  ? ROAD_TEXT.place.sameMonth(names)
                  : ROAD_TEXT.place.sameYear(names);
        return { day, place: phrase };
    }
    const first = ENTRIES[0];
    const last = ENTRIES.at(-1);
    const earlier = before === null ? undefined : ENTRIES[before];
    const later = after === null ? undefined : ENTRIES[after];
    let place = '';
    if (earlier && later) place = ROAD_TEXT.place.between(earlier, later);
    else if (later && first) place = ROAD_TEXT.place.beforeAll(first);
    else if (last) place = ROAD_TEXT.place.afterAll(last);
    return { day, place };
}

function headlineFor(day: string, block: DayBlock): string {
    const clock = formatUtcClock(block.time * 1000).replace(/ UTC$/, '');
    const dayText = formatDay((dayStart(day) ?? 0) * 1000);
    if (day === GENESIS_DAY) return ROAD_TEXT.block.genesisDay(clock);
    if (foundThatDay(block.time, day)) return ROAD_TEXT.block.sameDay(dayText, clock, block.pool);
    return ROAD_TEXT.block.nextDay(dayText, formatDay(block.time * 1000), clock);
}

function mostPrecise(indexes: readonly number[]): number | undefined {
    return [...indexes].sort((a, b) => RANK[precisionOf(WHENS[a] ?? '')] - RANK[precisionOf(WHENS[b] ?? '')])[0];
}

function gapFor(entry: RoadEntry, day: string): string {
    const gap = gapFrom(entry.when, day);
    const words = ROAD_TEXT.gap;
    if (gap.side === 'before') return words.before(spanText(gap.span));
    if (gap.side === 'after') return words.after(spanText(gap.span));
    return gap.precision === 'day' ? words.day : gap.precision === 'month' ? words.month : words.year;
}

/** The steps either side of the date, and the one that holds it, nearest first in time. */
function aroundOf(day: string): { label: string; index: number }[] {
    const { before, during, after } = placeOn(day, WHENS);
    const labels = ROAD_TEXT.around;
    const cards: { label: string; index: number }[] = [];
    if (before !== null) cards.push({ label: labels.before, index: before });
    const holding = mostPrecise(during);
    if (holding !== undefined) {
        const precision = precisionOf(WHENS[holding] ?? '');
        cards.push({ label: labels[precision], index: holding });
    }
    if (after !== null) cards.push({ label: labels.after, index: after });
    return cards;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const stepHash = (id: string) => `${location.pathname}${location.search}${id === '' ? '' : `#${id}`}`;

export function mountRoad(root: HTMLElement, siteUrl: string): () => void {
    const heights = heightFeed();
    const form = find<HTMLFormElement>(root, '.tool__inputs');
    const parts = {
        day: find<HTMLInputElement>(root, '#road-day'),
        month: find<HTMLInputElement>(root, '#road-month'),
        year: find<HTMLInputElement>(root, '#road-year'),
    };
    const order = [parts.day, parts.month, parts.year];
    const problem = find(root, '#road-problem');
    const figure = find(root, '#tool-result-figure');
    const sentence = find(root, '#tool-result');
    const status = find(root, '#tool-result-status');
    const source = find(root, '#tool-source');
    const blockPanel = find(root, '#road-block');
    const button = find<HTMLButtonElement>(root, '#road-find');
    const buttonLabel = find(button, '.button__label');
    const lookupStatus = find(root, '#road-status');
    const found = find(root, '#road-found');
    const foundTitle = find(root, '#road-found-title');
    const foundLine = find(root, '#road-found-line');
    const wordsLabel = find(root, '#road-words-label');
    const wordsText = find(root, '#road-words-text');
    const explorer = find<HTMLAnchorElement>(root, '#road-explorer');
    const around = find(root, '#road-around');
    const aroundCards = find(root, '#road-around-cards');
    const also = find(root, '#road-also');
    const story = find(root, '#road-story');
    setHtml(story, renderRoadStory());
    const previousButton = find<HTMLButtonElement>(story, '#road-prev');
    const nextButton = find<HTMLButtonElement>(story, '#road-next-step');
    const count = find(story, '#road-count');
    const card = find(story, '#road-card');
    const storyStatus = find(story, '#road-story-status');
    const eraButtons = [...story.querySelectorAll<HTMLButtonElement>('[data-era]')];
    const list = find(root, '#road-list');
    setHtml(list, renderRoadAll());
    const rows = [...list.querySelectorAll<HTMLButtonElement>('.road-row[data-step]')];
    const next = find(list, '#road-next');
    const plot = find(root, '#picture-plot');
    const frame = plot.closest<HTMLElement>('.picture') ?? story;
    const picture = mountPicture(root);

    let placed: Placed | null = null;
    let selected = FIRST_STEP;
    let asking = 0;
    let busy = false;
    let swipeFrom: { x: number; y: number } | null = null;

    const youOf = (day: string) => ({
        ms: dayMs(day),
        label: ROAD_TEXT.picture.date(day.slice(0, 4)),
        year: day.slice(0, 4),
    });
    const scene = () => roadScene(Date.now(), placed ? youOf(placed.day) : null, selected);
    const stops = scene();
    const dots = stops.id === 'road' ? stops.dots : [];
    const stage = find(root, '[data-machine="trail"]');
    const trail = attach(stage, 'trail', roadTrail(stops), { page: true });
    const onStop = (event: Event) => {
        const part = (event as CustomEvent<string | null>).detail;
        const step = part?.startsWith('step-') ? Number(part.slice(5)) : Number.NaN;
        if (Number.isInteger(step)) select(step, true);
    };
    stage.addEventListener(PART_EVENT, onStop);

    const share = bindShareBar(root, {
        postcard: () => {
            if (!placed) return null;
            const distance = distanceFrom(placed.day);
            const age = ageWords(distance);
            const data = scene();
            if (data.id !== 'road') return null;
            return roadPostcard({
                date: formatDay(dayMs(placed.day)),
                side: distance.side,
                age: `${formatWhole(age.count)} ${age.word}`,
                eras: data.eras.map((era) => era.start),
                dots: data.dots,
                you: data.you ?? 0,
            });
        },
        site: siteAddress(siteUrl),
        onStatus: (text) => {
            status.textContent = text;
        },
    });

    function drawPicture(): void {
        picture.set(scene, placed ? ROAD_TEXT.caption : ROAD_TEXT.captionEmpty);
        trail.set(roadTrail(scene()));
    }

    function eraOf(index: number): string {
        return STEP_ERAS[index] ?? 'bitcoin';
    }

    function showStep(): void {
        const entry = ENTRIES[selected];
        if (!entry) return;
        const era = eraOf(selected);
        const gap = placed ? gapFor(entry, placed.day) : null;
        setHtml(card, renderRoadCard(entry, ERA_NAMES[era as keyof typeof ERA_NAMES], gap, era));
        count.textContent = ROAD_TEXT.story.count(selected + 1, ENTRIES.length);
        previousButton.disabled = selected === 0;
        nextButton.disabled = selected === ENTRIES.length - 1;
        for (const eraButton of eraButtons)
            eraButton.setAttribute('aria-pressed', String(eraButton.dataset.era === era));
        for (const row of rows) {
            if (Number(row.dataset.step) === selected) row.setAttribute('aria-current', 'step');
            else row.removeAttribute('aria-current');
        }
        story.dataset.step = entry.id;
    }

    /** Opens a step. A step the visitor picked goes in the address, so the link opens it; never the typed date. */
    function select(index: number, picked: boolean): void {
        const target = Math.min(ENTRIES.length - 1, Math.max(0, index));
        const entry = ENTRIES[target];
        if (!entry) return;
        selected = target;
        showStep();
        drawPicture();
        if (picked) {
            history.replaceState(history.state, '', stepHash(entry.id));
            storyStatus.textContent = `${ROAD_TEXT.story.count(target + 1, ENTRIES.length)}. ${shownWhen(entry)}: ${entry.title}`;
            card.classList.remove('is-moving');
            void card.offsetWidth;
            card.classList.add('is-moving');
        } else if (location.hash !== '') {
            history.replaceState(history.state, '', stepHash(''));
        }
    }

    function showAround(day: string): void {
        setHtml(
            aroundCards,
            html`${aroundOf(day).flatMap(({ label, index }) => {
                const entry = ENTRIES[index];
                if (!entry) return [];
                const gap = gapFrom(entry.when, day).side === 'during' ? null : gapFor(entry, day);
                return [renderRoadCard(entry, label, gap, eraOf(index))];
            })}`,
        );
        const shared = ENTRIES[sameDayOfYear(day, WHENS)[0] ?? -1];
        also.hidden = shared === undefined;
        also.textContent = shared ? ROAD_TEXT.answer.also(dayAndMonth(day), shared) : '';
        around.hidden = false;
    }

    function resetBlock(): void {
        asking += 1;
        busy = false;
        buttonLabel.textContent = ROAD.find;
        lookupStatus.hidden = true;
        found.hidden = true;
    }

    function clear(text: string, warning: string | null): void {
        placed = null;
        const empty = document.createElement('span');
        empty.className = 'result__empty';
        empty.textContent = text;
        sentence.replaceChildren(empty);
        figure.textContent = EMPTY_FIGURE;
        problem.hidden = warning === null;
        problem.textContent = warning ?? '';
        blockPanel.hidden = true;
        around.hidden = true;
        source.textContent = ROAD.sourceIdle;
        share.setEnabled(false);
        showStep();
        drawPicture();
    }

    function show(day: string): void {
        placed = placePhrase(day);
        const distance = distanceFrom(day);
        const age = ageWords(distance);
        const ageText = `${formatWhole(age.count)} ${age.word}`;
        const unitText = document.createElement('span');
        unitText.className = 'result__unit';
        unitText.textContent = ` ${age.word}`;
        figure.replaceChildren(formatWhole(age.count), unitText);
        if (distance.side !== 'same') {
            const side = document.createElement('span');
            side.className = `result__unit road-side road-side--${distance.side}`;
            side.textContent = ` ${ROAD_TEXT.side[distance.side]}`;
            figure.append(side);
        }
        const date = formatDay(dayMs(day));
        const { answer } = ROAD_TEXT;
        sentence.textContent =
            distance.side === 'same'
                ? answer.same
                : distance.side === 'before'
                  ? answer.before(date, ageText, placed.place)
                  : answer.after(date, ageText, placed.place);
        status.textContent = sentence.textContent;
        problem.hidden = true;
        blockPanel.hidden = day < GENESIS_DAY;
        button.disabled = busy;
        source.textContent = ROAD.sourceIdle;
        share.setEnabled(true);
        share.refresh();
        showAround(day);
        select(nearestStep(day, WHENS), false);
    }

    function today(): string {
        return dayOf(Date.now() / 1000);
    }

    function values(): DayParts {
        return { day: parts.day.value, month: parts.month.value, year: parts.year.value };
    }

    function onChange(): void {
        const typed = values();
        const day = parseDay(typed);
        if (placed?.day !== day) resetBlock();
        const complete = typed.day.trim() !== '' && typed.month.trim() !== '' && typed.year.trim().length === 4;
        if (!complete) clear(ROAD.empty, null);
        else if (day === null) clear(ROAD.empty, ROAD_TEXT.invalid);
        else if (Number(day.slice(0, 4)) < EARLIEST_YEAR) clear(ROAD.empty, ROAD_TEXT.tooEarly);
        else if (day > today()) clear(ROAD.empty, ROAD_TEXT.future);
        else if (placed?.day !== day) show(day);
    }

    function fill(next: DayParts): void {
        parts.day.value = next.day;
        parts.month.value = next.month;
        parts.year.value = next.year;
        onChange();
    }

    function onPartInput(event: Event): void {
        const input = event.currentTarget as HTMLInputElement;
        const at = order.indexOf(input);
        const part = PART_ORDER[at] ?? 'year';
        const typed = typedPart(part, input.value);
        if (typed.value !== input.value) input.value = typed.value;
        if (at < order.length - 1 && typed.full) order[at + 1]?.focus();
        onChange();
        if (typed.refused && part !== 'year') {
            problem.hidden = false;
            problem.textContent = ROAD_TEXT.refused[part];
        }
    }

    function onPartKey(event: KeyboardEvent): void {
        const input = event.currentTarget as HTMLInputElement;
        const at = order.indexOf(input);
        if (SEPARATORS.has(event.key)) {
            event.preventDefault();
            if (input.value !== '' && at < order.length - 1) order[at + 1]?.focus();
        } else if (event.key === 'Backspace' && input.value === '' && at > 0) {
            event.preventDefault();
            const previous = order[at - 1];
            previous?.focus();
            if (previous) previous.value = previous.value.slice(0, -1);
            onChange();
        }
    }

    function onPaste(event: ClipboardEvent): void {
        const pasted = splitPasted(event.clipboardData?.getData('text') ?? '');
        if (!pasted) return;
        event.preventDefault();
        fill(pasted);
        parts.year.focus();
    }

    function showBlock(day: string, block: DayBlock, readAt: number): void {
        foundTitle.textContent = `${ROAD_TEXT.block.unit} ${formatWhole(block.height)}`;
        foundLine.textContent = headlineFor(day, block);
        wordsLabel.textContent = block.message ? ROAD_TEXT.block.wrote : ROAD_TEXT.block.silent;
        wordsText.textContent = block.message ?? '';
        wordsText.hidden = block.message === null;
        explorer.href = `https://mempool.space/block/${block.hash}`;
        explorer.textContent = `${ROAD_TEXT.block.explorer} `;
        const arrow = document.createElement('span');
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = '↗';
        explorer.append(arrow);
        found.hidden = false;
        source.textContent = ROAD_TEXT.block.source(formatUtcStamp(readAt));
        status.textContent = `${foundTitle.textContent}. ${foundLine.textContent}`;
    }

    async function findBlock(): Promise<void> {
        const day = placed?.day;
        if (day === undefined || day < GENESIS_DAY || busy) return;
        const mine = ++asking;
        busy = true;
        button.disabled = true;
        buttonLabel.textContent = ROAD_TEXT.block.finding;
        lookupStatus.hidden = true;
        try {
            const block = await fetchDayBlock((url, init) => window.fetch(url, init), day);
            if (mine === asking) showBlock(day, block, Date.now());
        } catch (error) {
            if (mine === asking) {
                lookupStatus.hidden = false;
                lookupStatus.textContent =
                    error instanceof NoBlockYet ? ROAD_TEXT.block.noBlockYet : ROAD_TEXT.block.failed;
            }
        } finally {
            if (mine === asking) {
                busy = false;
                button.disabled = false;
                buttonLabel.textContent = ROAD.find;
            }
        }
    }

    function showNext(): void {
        const { height } = heights.tip;
        if (height <= 0) return;
        const supply = supplyAt(height);
        const at = new Date(nextHalving(heights.tip, Date.now()).estimatedAt).toISOString();
        find(next, '#road-next-when').textContent = ROAD_TEXT.next.when(formatWhen(at.slice(0, 7)));
        find(next, '#road-next-title').textContent = ROAD_TEXT.next.title(
            String(supply.subsidy / SATS_PER_BTC),
            String(supply.nextSubsidy / SATS_PER_BTC),
        );
        find(next, '#road-next-why').textContent = ROAD_TEXT.next.why(
            formatWhole(supply.nextHalving),
            formatWhole(height),
        );
        next.hidden = false;
    }

    const onSubmit = (event: SubmitEvent) => {
        event.preventDefault();
        parts.year.blur();
    };
    form.addEventListener('submit', onSubmit);
    for (const input of order) {
        input.addEventListener('input', onPartInput);
        input.addEventListener('keydown', onPartKey);
        input.addEventListener('paste', onPaste);
    }
    button.addEventListener('click', () => {
        findBlock().catch(() => {});
    });
    for (const chip of root.querySelectorAll<HTMLButtonElement>('[data-day]')) {
        chip.addEventListener('click', () => {
            const [year = '', month = '', day = ''] = (chip.dataset.day ?? '').split('-');
            fill({ day, month, year });
        });
    }
    previousButton.addEventListener('click', () => select(selected - 1, true));
    nextButton.addEventListener('click', () => select(selected + 1, true));
    for (const eraButton of eraButtons) {
        eraButton.addEventListener('click', () => {
            const first = STEP_ERAS.indexOf(eraButton.dataset.era as (typeof STEP_ERAS)[number]);
            if (first >= 0) select(first, true);
        });
    }
    for (const row of rows) {
        row.addEventListener('click', () => {
            select(Number(row.dataset.step), true);
            story.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
        });
    }
    const onPlot = (event: MouseEvent) => {
        const box = plot.getBoundingClientRect();
        if (box.width <= 0) return;
        const at = (event.clientX - box.left) / box.width;
        let best = 0;
        dots.forEach((dot, index) => {
            if (Math.abs(dot - at) < Math.abs((dots[best] ?? 0) - at)) best = index;
        });
        select(best, true);
    };
    plot.addEventListener('click', onPlot);
    const onKey = (event: KeyboardEvent) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const target = event.target as Node | null;
        if (target !== document.body && !frame.contains(target)) return;
        if (event.key === 'ArrowLeft') select(selected - 1, true);
        else if (event.key === 'ArrowRight') select(selected + 1, true);
        else return;
        event.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    card.addEventListener('pointerdown', (event) => {
        swipeFrom = event.pointerType === 'mouse' ? null : { x: event.clientX, y: event.clientY };
    });
    card.addEventListener('pointerup', (event) => {
        if (!swipeFrom) return;
        const dx = event.clientX - swipeFrom.x;
        const dy = event.clientY - swipeFrom.y;
        swipeFrom = null;
        if (Math.abs(dx) >= SWIPE && Math.abs(dx) > Math.abs(dy) * 1.5) select(selected + (dx < 0 ? 1 : -1), true);
    });
    card.addEventListener('pointercancel', () => {
        swipeFrom = null;
    });

    const stopTip = heights.subscribe(showNext);
    showNext();
    clear(ROAD.empty, null);
    const linked = ENTRIES.findIndex((entry) => `#${entry.id}` === location.hash);
    if (linked >= 0) {
        select(linked, true);
        story.scrollIntoView({ block: 'start' });
    }

    return () => {
        asking += 1;
        stopTip();
        form.removeEventListener('submit', onSubmit);
        plot.removeEventListener('click', onPlot);
        document.removeEventListener('keydown', onKey);
        share.dispose();
        picture.dispose();
        stage.removeEventListener(PART_EVENT, onStop);
        trail.detach();
    };
}
