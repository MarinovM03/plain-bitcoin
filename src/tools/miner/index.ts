import { fetchHeader, type HeaderReading, SAVED_HEADER, savedHeader } from '../../data/header.ts';
import { heightFeed, type Tip } from '../../data/height.ts';
import { attach, PART_EVENT } from '../../hero/bus.ts';
import { checkHeader, difficultyFromBits, targetZeroBits } from '../../model/header.ts';
import { formatBigCount, formatHashrate, networkHashrate, soloYears } from '../../model/mining.ts';
import { bindShareBar } from '../../postcard/bar.ts';
import { siteAddress } from '../../postcard/site.ts';
import { minerPostcard } from '../../postcard/words.ts';
import { MINER } from '../../ui/copy.ts';
import { MINER_TEXT } from '../../ui/copy-miner.ts';
import type { HeaderField } from '../../ui/miner-view.ts';
import { rollText } from '../../ui/roll.ts';
import { find } from '../../util/dom.ts';
import { formatShortDay, formatUtcClock, formatUtcStamp, formatWhole, isoDayMs } from '../../util/format.ts';
import { scriptUrl } from '../../util/trusted.ts';
import type { HashBatch, WorkerOrder } from './protocol.ts';
import workerUrl from './worker.ts?worker&url';

const PARTS = ['rig', 'block', 'tray'] as const;
const CARD_GAP_PX = 16;
const MAX_ROOM = 0.55;
type Part = (typeof PARTS)[number];

function isPart(name: string | null): name is Part {
    return PARTS.includes(name as Part);
}

/** How long to wait for the live tip before hashing the saved block instead. */
const LIVE_WAIT_MS = 6_000;
/** Below this many zero bits a new best hash is too common to buzz the phone for. */
const BUZZ_FROM = 16;

function hashMarkup(target: HTMLElement, hash: string): void {
    const zeros = /^0*/.exec(hash)?.[0].length ?? 0;
    const lead = document.createElement('span');
    lead.className = 'hash-text__zeros';
    lead.textContent = hash.slice(0, zeros);
    target.replaceChildren(lead, document.createTextNode(hash.slice(zeros)));
    target.hidden = false;
}

function headerFields(reading: HeaderReading): Record<HeaderField, string> {
    const { header } = reading;
    return {
        version: `0x${header.version.toString(16)}`,
        previous: header.previous,
        merkle: header.merkleRoot,
        time: formatUtcStamp(header.time * 1000),
        bits: `0x${header.bits.toString(16)}`,
        nonce: formatWhole(header.nonce),
    };
}

export function mountMiner(root: HTMLElement, siteUrl: string): () => void {
    const heights = heightFeed();
    const stage = find(root, '[data-machine="miner"]');
    const kicker = find(root, '#miner-kicker-text');
    const best = find(root, '#miner-best');
    const bestUnit = find(root, '#miner-best-unit');
    const needs = find(root, '#miner-needs');
    const run = find<HTMLButtonElement>(root, '#miner-run');
    const check = find<HTMLButtonElement>(root, '#miner-check');
    const bestHash = find(root, '#miner-hash');
    const source = find(root, '#tool-source');
    const status = find(root, '#miner-status');
    const stat = (id: string) => find(root, `#miner-${id}`);

    let reading: HeaderReading | null = null;
    let needed = 0;
    let worker: Worker | null = null;
    let running = false;
    let tries = 0;
    let bestZeros = -1;
    let nextNonce = 0;
    let rate = 0;
    let realZeros: number | null = null;
    let focus: Part | null = null;
    let disposed = false;
    let fallback = 0;

    const card = document.createElement('div');
    card.className = 'part-card';
    card.id = 'miner-part';
    card.hidden = true;
    const cardTitle = document.createElement('h2');
    cardTitle.className = 'part-card__title';
    cardTitle.id = 'miner-part-title';
    card.setAttribute('role', 'region');
    card.setAttribute('aria-labelledby', cardTitle.id);
    const cardText = [document.createElement('p'), document.createElement('p')];
    const cardNow = document.createElement('p');
    cardNow.className = 'part-card__now';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'button';
    close.textContent = MINER_TEXT.close;
    card.append(cardTitle, ...cardText, cardNow, close);

    const pins = PARTS.map((part) => {
        const pin = document.createElement('button');
        pin.type = 'button';
        pin.className = 'pin';
        pin.dataset.anchor = part;
        pin.setAttribute('aria-expanded', 'false');
        pin.setAttribute('aria-controls', card.id);
        pin.setAttribute('aria-label', MINER_TEXT.pins[part]);
        const words = document.createElement('span');
        words.className = 'pin__words';
        words.textContent = MINER_TEXT.pins[part];
        pin.append(words);
        pin.addEventListener('click', () => pick(focus === part ? null : part));
        return pin;
    });
    stage.append(...pins, card);
    stage.setAttribute('aria-label', MINER_TEXT.sceneLabel);

    const view = attach(
        stage,
        'miner',
        { needed: 79, best: -1, real: null, tally: null, focus: null, room: 0 },
        { page: true },
    );
    const push = (tally: readonly number[] | null) => {
        showNow();
        view.set({ needed: needed || 79, best: bestZeros, real: realZeros, tally, focus, room: roomForCard() });
    };

    /** The card sits under the scene; past this share of the box it covers the scene anyway, so none is kept. */
    function roomForCard(): number {
        if (!focus) {
            stage.removeAttribute('data-covered');
            return 0;
        }
        const below = Math.max(0, Math.round(stage.getBoundingClientRect().bottom - window.innerHeight));
        card.style.setProperty('--below', `${below}px`);
        const share = (card.offsetHeight + CARD_GAP_PX * 2 + below) / Math.max(1, stage.clientHeight);
        stage.toggleAttribute('data-covered', share > MAX_ROOM);
        return share > MAX_ROOM ? 0 : share;
    }

    function showNow(): void {
        if (!focus) return;
        const bits = String(needed || 79);
        const now =
            focus === 'rig'
                ? running
                    ? MINER_TEXT.rigNow(formatHashrate(rate))
                    : MINER_TEXT.rigIdle
                : focus === 'block'
                  ? bestZeros >= 0
                      ? MINER_TEXT.blockNow(String(bestZeros), bits)
                      : MINER_TEXT.blockIdle(bits)
                  : '';
        if (cardNow.textContent !== now) cardNow.textContent = now;
        cardNow.hidden = now === '';
    }

    function pick(part: Part | null): void {
        if (part === focus) return;
        focus = part;
        for (const pin of pins) pin.setAttribute('aria-expanded', String(pin.dataset.anchor === part));
        card.hidden = part === null;
        if (part) {
            cardTitle.textContent = MINER_TEXT.pins[part];
            MINER_TEXT.parts[part].forEach((words, i) => {
                const target = cardText[i];
                if (target) target.textContent = words;
            });
        }
        push(null);
    }

    // The box is only worth reading while the scene is live; its labels are hidden otherwise.
    const syncScene = () => {
        const live = document.documentElement.dataset.scene === 'live';
        if (live) {
            stage.removeAttribute('aria-hidden');
            stage.setAttribute('role', 'group');
        } else {
            stage.setAttribute('aria-hidden', 'true');
            stage.removeAttribute('role');
            pick(null);
        }
    };
    const sceneState = new MutationObserver(syncScene);
    sceneState.observe(document.documentElement, { attributes: true, attributeFilter: ['data-scene'] });
    syncScene();

    const onPart = (event: Event) => {
        const part = (event as CustomEvent<string | null>).detail;
        pick(isPart(part) && part !== focus ? part : null);
    };
    stage.addEventListener(PART_EVENT, onPart);
    // The box can reach below the screen before it sticks, so the card follows the box's visible edge.
    const onScroll = () => {
        if (focus) push(null);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    close.addEventListener('click', () => {
        const opener = pins.find((pin) => pin.dataset.anchor === focus);
        pick(null);
        opener?.focus();
    });
    const onKey = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && focus) pick(null);
    };
    document.addEventListener('keydown', onKey);

    const share = bindShareBar(root, {
        postcard: () =>
            reading && bestZeros >= 0
                ? minerPostcard({
                      height: reading.height,
                      tries,
                      best: bestZeros,
                      needed,
                      readAt: reading.readAt,
                      savedOn: formatShortDay(isoDayMs(SAVED_HEADER.asOf)),
                  })
                : null,
        site: siteAddress(siteUrl),
        onStatus: (message) => {
            status.textContent = message;
        },
    });

    function showStats(): void {
        stat('count').textContent = formatWhole(tries);
        stat('rate').textContent = rate > 0 ? formatHashrate(rate) : '—';
        if (!reading) return;
        const difficulty = difficultyFromBits(reading.header.bits);
        const network = networkHashrate(difficulty);
        stat('network').textContent = network ? formatHashrate(network) : '—';
        const years = rate > 0 ? soloYears(difficulty, rate) : null;
        stat('odds').textContent = years ? MINER_TEXT.years(formatBigCount(years)) : '—';
    }

    function use(next: HeaderReading): void {
        if (running) return;
        reading = next;
        needed = targetZeroBits(next.header.bits);
        nextNonce = 0;
        realZeros = null;
        const height = formatWhole(next.height);
        kicker.textContent = next.readAt === null ? MINER_TEXT.kickerSaved(height) : MINER_TEXT.kicker(height);
        needs.textContent = MINER_TEXT.needs(String(needed));
        source.textContent =
            next.readAt === null
                ? `${MINER_TEXT.offline(formatShortDay(isoDayMs(SAVED_HEADER.asOf)))} ${MINER_TEXT.sourceSaved(formatShortDay(isoDayMs(SAVED_HEADER.asOf)))}`
                : MINER_TEXT.source(SAVED_HEADER.source, formatUtcClock(next.readAt));
        const fields = headerFields(next);
        for (const [id, value] of Object.entries(fields)) {
            const target = root.querySelector<HTMLElement>(`#header-${id}`);
            if (target) target.textContent = value;
        }
        for (const id of ['real-label', 'real-hash'])
            root.querySelector<HTMLElement>(`#${id}`)?.setAttribute('hidden', '');
        find(root, '#real-verdict').textContent = '';
        run.disabled = false;
        showStats();
        push(null);
    }

    function onTip(tip: Tip): void {
        if (tip.source === 'offline' && !reading) {
            use(savedHeader());
            return;
        }
        const newest = tip.blocks[0];
        if (tip.source !== 'live' || !newest?.hash || newest.hash === reading?.hash || running) return;
        fetchHeader((url, init) => window.fetch(url, init), newest.hash, newest.height, Date.now())
            .then((next) => {
                if (!disposed) {
                    window.clearTimeout(fallback);
                    use(next);
                }
            })
            .catch(() => {
                if (!disposed && !reading) use(savedHeader());
            });
    }

    function onBatch(batch: HashBatch): void {
        tries += batch.count;
        nextNonce = batch.nextNonce;
        const now = (batch.count / Math.max(0.5, batch.ms)) * 1000;
        rate = rate === 0 ? now : rate * 0.85 + now * 0.15;
        if (batch.best && batch.best.zeros > bestZeros) {
            if (batch.best.zeros >= BUZZ_FROM && bestZeros >= 0) navigator.vibrate?.(14);
            bestZeros = batch.best.zeros;
            bestUnit.hidden = false;
            rollText(best, String(bestZeros));
            hashMarkup(bestHash, batch.best.hash);
            share.refresh();
        }
        push(Array.from(batch.histogram));
        showStats();
    }

    function stop(): void {
        running = false;
        worker?.postMessage({ type: 'stop' } satisfies WorkerOrder);
        run.textContent = MINER.start;
        run.setAttribute('aria-pressed', 'false');
    }

    function start(): void {
        if (!reading) return;
        worker ??= new Worker(scriptUrl(workerUrl), { type: 'module' });
        worker.onmessage = (event: MessageEvent<HashBatch>) => {
            if (running) onBatch(event.data);
        };
        running = true;
        worker.postMessage({ type: 'start', header: reading.header.bytes, nonce: nextNonce } satisfies WorkerOrder);
        run.textContent = MINER_TEXT.stop;
        run.setAttribute('aria-pressed', 'true');
    }

    run.addEventListener('click', () => (running ? stop() : start()));

    check.addEventListener('click', () => {
        if (!reading) return;
        const result = checkHeader(reading.header);
        realZeros = result.zeros;
        const label = find(root, '#real-label');
        label.textContent = MINER_TEXT.realHash(formatWhole(reading.height));
        label.hidden = false;
        hashMarkup(find(root, '#real-hash'), result.hash);
        find(root, '#real-verdict').textContent = result.meetsTarget
            ? MINER_TEXT.realOk(String(result.zeros), String(needed))
            : MINER_TEXT.realBad;
        push(null);
    });

    const hidden = () => {
        if (document.hidden && running) stop();
    };
    document.addEventListener('visibilitychange', hidden);

    const stopTip = heights.subscribe(onTip);
    onTip(heights.tip);
    fallback = window.setTimeout(() => {
        if (!reading && !disposed) use(savedHeader());
    }, LIVE_WAIT_MS);
    share.setEnabled(true);

    return () => {
        disposed = true;
        window.clearTimeout(fallback);
        stop();
        worker?.terminate();
        worker = null;
        sceneState.disconnect();
        stage.removeEventListener(PART_EVENT, onPart);
        window.removeEventListener('scroll', onScroll);
        document.removeEventListener('keydown', onKey);
        stopTip();
        document.removeEventListener('visibilitychange', hidden);
        share.dispose();
        view.detach();
    };
}
