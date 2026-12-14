import {
    type AddressHistory,
    type ChainStats,
    explorerUrl,
    fetchAddressHistory,
    fetchChainStats,
} from '../../data/address.ts';
import { QUANTUM_SUPPLY } from '../../data/quantum-supply.ts';
import { mountPicture } from '../../gauges/mount.ts';
import type { SceneData } from '../../gauges/types.ts';
import { attach, type VaultInput } from '../../hero/bus.ts';
import { type Address, type Analysis, analyseAddress } from '../../model/address.ts';
import { type KeySince, keyCheck, keySince } from '../../model/quantum.ts';
import { bindShareBar } from '../../postcard/bar.ts';
import { siteAddress } from '../../postcard/site.ts';
import { quantumPostcard } from '../../postcard/words.ts';
import { PICTURE, QUANTUM } from '../../ui/copy.ts';
import { ADDRESS_TEXT } from '../../ui/copy-address.ts';
import { QUANTUM_TEXT } from '../../ui/copy-quantum.ts';
import { EMPTY_FIGURE } from '../../ui/output.ts';
import { mountParts } from '../../ui/scene-parts.ts';
import { find } from '../../util/dom.ts';
import {
    formatBtcExact,
    formatDay,
    formatSats,
    formatShortDay,
    formatUtcStamp,
    formatWhole,
    isoDayMs,
} from '../../util/format.ts';

const SETTLE_MS = 700;

type Answer = { figure: string; headline: string | null; detail: string };

function amount(sats: number): string {
    return `${formatBtcExact(sats)} (${formatSats(sats)})`;
}

function heading(id: string, text: string): HTMLHeadingElement {
    const element = document.createElement('h2');
    element.id = id;
    element.className = 'details__title';
    element.textContent = text;
    return element;
}

function paragraph(text: string, className = 'note-line'): HTMLParagraphElement {
    const element = document.createElement('p');
    element.className = className;
    element.textContent = text;
    return element;
}

const percentText = (percent: number) => `${percent.toFixed(1)}%`;

/** How much of all issued bitcoin still has its public key off chain, as one bar split three ways. */
function fillSupply(root: HTMLElement): void {
    const section = find(root, '#quantum-supply');
    const words = QUANTUM_TEXT.supply;
    const [hidden] = QUANTUM_SUPPLY.parts;
    const figure = document.createElement('p');
    figure.className = 'quantum-supply__figure';
    const number = document.createElement('span');
    number.className = 'quantum-supply__number';
    number.textContent = percentText(hidden.percent);
    figure.append(number, ' ', words.line);
    const bar = document.createElement('div');
    bar.className = 'quantum-supply__bar';
    bar.setAttribute('aria-hidden', 'true');
    const legend = document.createElement('ul');
    legend.className = 'quantum-supply__legend';
    legend.setAttribute('aria-label', words.label);
    for (const part of QUANTUM_SUPPLY.parts) {
        const piece = document.createElement('span');
        piece.className = `quantum-supply__part quantum-supply__part--${part.id}`;
        piece.style.setProperty('--share', `${part.percent}%`);
        bar.append(piece);
        const item = document.createElement('li');
        item.className = `quantum-supply__item quantum-supply__item--${part.id}`;
        const amount = document.createElement('span');
        amount.className = 'quantum-supply__amount';
        amount.textContent = words.amount(part.millionBtc.toFixed(2), percentText(part.percent));
        item.append(words.parts[part.id], ' ', amount);
        legend.append(item);
    }
    const source = paragraph(words.source(formatDay(isoDayMs(QUANTUM_SUPPLY.asOf))), 'source-line');
    const link = document.createElement('a');
    link.href = QUANTUM_SUPPLY.source;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = `${words.method} `;
    const arrow = document.createElement('span');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '↗';
    link.append(arrow);
    source.append(' ', link);
    section.replaceChildren(heading('quantum-supply-heading', words.heading), figure, bar, legend, source);
    section.hidden = false;
}

/** The explainer and the proposals, written in with DOM nodes once the page's code has loaded. */
function fillMore(root: HTMLElement): void {
    fillSupply(root);
    const about = find(root, '#quantum-about');
    about.replaceChildren(
        heading('quantum-about-heading', QUANTUM_TEXT.about.heading),
        ...QUANTUM_TEXT.about.lines.map((line) => paragraph(line, 'quantum-more__line')),
    );
    about.hidden = false;
    const proposals = find(root, '#quantum-proposals');
    const list = document.createElement('ul');
    list.className = 'proposals';
    for (const item of QUANTUM_TEXT.proposals.items) {
        const entry = document.createElement('li');
        entry.className = 'proposals__item';
        const link = document.createElement('a');
        link.className = 'proposals__name';
        link.href = item.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = `${item.name} `;
        const arrow = document.createElement('span');
        arrow.setAttribute('aria-hidden', 'true');
        arrow.textContent = '↗';
        link.append(arrow);
        entry.append(link, paragraph(item.text, 'proposals__text'));
        list.append(entry);
    }
    proposals.replaceChildren(
        heading('quantum-proposals-heading', QUANTUM_TEXT.proposals.heading),
        paragraph(QUANTUM_TEXT.proposals.intro, 'quantum-more__line'),
        list,
        paragraph(QUANTUM_TEXT.proposals.reviewed(QUANTUM_TEXT.reviewed)),
    );
    proposals.hidden = false;
    const keys = find(root, '#quantum-keys');
    find(keys, 'summary').textContent = QUANTUM_TEXT.keys.toggle;
    find(keys, 'dl').replaceChildren(
        ...QUANTUM_TEXT.keys.items.flatMap((item) => [
            Object.assign(document.createElement('dt'), { className: 'key-help__name', textContent: item.name }),
            Object.assign(document.createElement('dd'), { className: 'key-help__text', textContent: item.text }),
        ]),
    );
    keys.hidden = false;
}

/** The year the key went on chain, only when the address's first spend or first coins were read. */
function certainYear(since: KeySince | null): string | null {
    return since?.certainty === 'first' ? String(new Date(since.time * 1000).getUTCFullYear()) : null;
}

export function mountQuantum(root: HTMLElement, siteUrl: string): () => void {
    const form = find<HTMLFormElement>(root, '.tool__inputs');
    const input = find<HTMLInputElement>(root, '#quantum-input');
    const pasteButton = find<HTMLButtonElement>(root, '#quantum-paste');
    const guard = find(root, '#quantum-guard');
    const figure = find(root, '#tool-result-figure');
    const sentence = find(root, '#tool-result');
    const detail = find(root, '#tool-result-detail');
    const status = find(root, '#tool-result-status');
    const source = find(root, '#tool-source');
    const lookupButton = find<HTMLButtonElement>(root, '#quantum-lookup');
    const lookupLabel = find(lookupButton, '.button__label');
    const lookupStatus = find(root, '#quantum-status');
    const typeBadge = find(root, '#quantum-type');
    const parts = find(root, '#quantum-parts');
    const partsText = find(root, '#quantum-parts-text');
    const partsNote = find(root, '#quantum-parts-note');
    const sinceLine = find(root, '#quantum-since');
    const statsList = find(root, '#quantum-stats');
    const explorer = find<HTMLAnchorElement>(root, '#quantum-explorer');
    const picture = mountPicture(root);
    const frame = root.querySelector<HTMLElement>('.picture');
    const stage = find(root, '[data-machine="vault"]');
    let keyState: VaultInput['state'] = 'empty';
    const vaultParts = mountParts(stage, {
        parts: QUANTUM_TEXT.vault.parts,
        sceneLabel: QUANTUM_TEXT.vault.sceneLabel,
        close: QUANTUM_TEXT.vault.close,
        now: (part) => (part === 'public' && keyState !== 'empty' ? QUANTUM_TEXT.vault.now[keyState] : ''),
        changed: () => showVault(),
    });
    const vault = attach(stage, 'vault', { state: 'empty' }, { page: true });
    function showVault(): void {
        vaultParts.refresh();
        vault.set({ state: keyState, focus: vaultParts.focus, room: vaultParts.room() });
    }

    let address: Address | null = null;
    let stats: ChainStats | null = null;
    let checkedAt: number | null = null;
    let history: AddressHistory | null = null;
    let lookup: AbortController | null = null;
    let reading: AbortController | null = null;
    let historyPending = false;
    let sequence = 0;
    let settleTimer = 0;

    const postcard = () => {
        if (!address) return null;
        const check = keyCheck(address.type, stats);
        if (check.state === 'unknown') return null;
        return quantumPostcard({
            state: check.state,
            type: ADDRESS_TEXT.figures[address.type],
            checkedAt,
            sinceYear: certainYear(keySince(check.state, history)),
        });
    };
    const share = bindShareBar(root, {
        postcard,
        site: siteAddress(siteUrl),
        onStatus: (message) => {
            window.clearTimeout(settleTimer);
            status.textContent = message;
        },
    });

    function scene(
        state: Extract<SceneData, { id: 'quantum' }>['state'],
        since: KeySince | null = null,
    ): Extract<SceneData, { id: 'quantum' }> {
        const labels = QUANTUM_TEXT.picture;
        const year = certainYear(since);
        const moves = history?.moves ?? [];
        const times = moves.map((move) => move.time);
        return {
            id: 'quantum',
            state,
            labels: { ...labels, keyOnChain: year === null ? labels.onChain : labels.onChainSince(year) },
            history:
                history && moves.length > 0
                    ? {
                          moves: moves.map((move) => ({ time: move.time, spent: move.spent })),
                          since: since === null || since.certainty === 'before' ? null : since.time,
                          labels: {
                              title: labels.history(formatWhole(moves.length), history.complete),
                              from: formatShortDay(Math.min(...times) * 1000),
                              to: formatShortDay(Math.max(...times) * 1000),
                              since: labels.sinceMark,
                              spent: labels.spent,
                              received: labels.received,
                          },
                      }
                    : undefined,
        };
    }

    function span(text: string, className: string): HTMLSpanElement {
        const node = document.createElement('span');
        node.className = className;
        node.textContent = text;
        return node;
    }

    /** The type and where its key stands, as a badge under the field. */
    function showType(found: Address): void {
        const byType = keyCheck(found.type, stats).state;
        const items = [
            span('', `key-type__dot key-type__dot--${byType}`),
            span(QUANTUM_TEXT.badge[found.type], 'key-type__name'),
            span(QUANTUM_TEXT.badgeKey[byType], 'key-type__key'),
        ];
        if (found.network !== 'mainnet') items.push(span(QUANTUM_TEXT.testnet, 'key-type__net'));
        typeBadge.replaceChildren(...items);
        typeBadge.hidden = false;
    }

    /** The address in its parts, with the hash of the key, or the key itself, marked. */
    function showParts(found: Address): void {
        const marked = found.encoding === 'base58check' ? 'body' : 'program';
        const kind = found.type === 'p2tr' ? 'key' : found.type === 'future' ? 'future' : 'hash';
        partsText.replaceChildren(
            ...found.parts.map((part) =>
                span(
                    found.text.slice(part.start, part.end),
                    `part part--${part.role}${part.role === marked ? ` quantum-mark quantum-mark--${kind}` : ''}`,
                ),
            ),
        );
        const note =
            found.type === 'p2tr'
                ? QUANTUM_TEXT.parts.key
                : found.type === 'future'
                  ? QUANTUM_TEXT.parts.future
                  : found.encoding === 'base58check'
                    ? QUANTUM_TEXT.parts.mixed(found.type === 'p2sh' ? 'script' : 'key')
                    : found.type === 'p2wsh'
                      ? QUANTUM_TEXT.parts.hashScript(found.programBytes)
                      : QUANTUM_TEXT.parts.hashKey(found.programBytes);
        partsNote.textContent = note;
        parts.hidden = false;
    }

    function stat(name: string, value: HTMLElement[], kind: string): HTMLDivElement {
        const item = document.createElement('div');
        item.className = `quantum-stats__item quantum-stats__item--${kind}`;
        const term = document.createElement('dt');
        term.textContent = name;
        const data = document.createElement('dd');
        data.append(...value);
        item.append(term, data);
        return item;
    }

    /** Once the chain is read: when the key went on chain, and how often the address received and spent. */
    function showHistory(found: Address): KeySince | null {
        frame?.toggleAttribute('data-history', history !== null && history.moves.length > 0);
        const check = keyCheck(found.type, stats);
        const since = keySince(check.state, history);
        sinceLine.hidden = since === null && !historyPending;
        sinceLine.classList.toggle('quantum-since--waiting', historyPending);
        if (historyPending) sinceLine.textContent = QUANTUM_TEXT.readingHistory;
        else if (since) {
            const date = formatShortDay(since.time * 1000);
            const words = QUANTUM_TEXT.since;
            sinceLine.textContent =
                check.state === 'revealed'
                    ? since.certainty === 'first'
                        ? words.revealed(date)
                        : since.certainty === 'earliest'
                          ? words.revealedEarlier(date)
                          : words.revealedBefore(date)
                    : since.certainty === 'first'
                      ? words.shown(date)
                      : words.shownEarlier(date);
        }
        statsList.hidden = stats === null;
        if (stats) {
            const words = QUANTUM_TEXT.stats;
            const counted = (count: number) => [
                span(formatWhole(count), 'quantum-stats__number'),
                span(words.times(count === 1), 'quantum-stats__unit'),
            ];
            statsList.replaceChildren(
                stat(words.received, counted(stats.receivedCount), 'received'),
                stat(words.spent, counted(stats.spentCount), stats.spentCount > 0 ? 'spent' : 'none'),
                stat(words.holds, [span(formatBtcExact(stats.balance), 'quantum-stats__number')], 'holds'),
            );
        }
        return since;
    }

    function show(answer: Answer): void {
        if (answer.headline === null) {
            const empty = document.createElement('span');
            empty.className = 'result__empty';
            empty.textContent = answer.detail;
            sentence.replaceChildren(empty);
            detail.textContent = '';
        } else {
            sentence.textContent = answer.headline;
            detail.textContent = answer.detail;
        }
        figure.textContent = answer.figure;
        window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(() => {
            status.textContent = answer.headline === null ? answer.detail : `${answer.headline} ${answer.detail}`;
        }, SETTLE_MS);
    }

    function answerFor(found: Address): Answer {
        const check = keyCheck(found.type, stats);
        const waiting = check.spendWaiting ? ` ${QUANTUM_TEXT.waiting}` : '';
        const testnet = found.network === 'mainnet' ? '' : ` ${QUANTUM_TEXT.testnetNote}`;
        const figureText = QUANTUM_TEXT.figures[check.state];
        switch (check.state) {
            case 'unknown':
                return {
                    figure: figureText,
                    headline: QUANTUM_TEXT.unknown.headline,
                    detail: QUANTUM_TEXT.unknown.detail,
                };
            case 'hidden':
                return check.checked
                    ? {
                          figure: figureText,
                          headline: QUANTUM_TEXT.hidden.headline,
                          detail: `${QUANTUM_TEXT.hidden.detail(check.balance ? amount(check.balance) : null)}${waiting}`,
                      }
                    : {
                          figure: figureText,
                          headline: QUANTUM_TEXT.hiddenByType.headline,
                          detail: `${QUANTUM_TEXT.hiddenByType.detail}${testnet}`,
                      };
            case 'revealed':
                return {
                    figure: figureText,
                    headline: QUANTUM_TEXT.revealed.headline,
                    detail: `${check.exposed ? QUANTUM_TEXT.revealed.detail(amount(check.exposed)) : QUANTUM_TEXT.revealed.empty}${waiting}`,
                };
            case 'shown':
                return check.checked
                    ? {
                          figure: figureText,
                          headline: QUANTUM_TEXT.shown.headline,
                          detail: `${check.exposed ? QUANTUM_TEXT.shown.detail(amount(check.exposed)) : stats?.received === 0 ? QUANTUM_TEXT.shown.unused : QUANTUM_TEXT.shown.empty}${waiting}`,
                      }
                    : {
                          figure: figureText,
                          headline: QUANTUM_TEXT.shownByType.headline,
                          detail: `${QUANTUM_TEXT.shownByType.detail}${testnet}`,
                      };
        }
    }

    function resetLookup(): void {
        reading?.abort();
        reading = null;
        lookup = null;
        historyPending = false;
        stats = null;
        checkedAt = null;
        history = null;
        sinceLine.hidden = true;
        statsList.hidden = true;
        lookupStatus.hidden = true;
        lookupStatus.textContent = '';
        lookupLabel.textContent = QUANTUM.lookUp;
    }

    function render(): void {
        const found = address;
        const mainnet = found?.network === 'mainnet' && found.type !== 'future';
        lookupButton.disabled = !mainnet || lookup !== null;
        explorer.hidden = !mainnet;
        if (found && mainnet) explorer.href = explorerUrl(found.text);
        if (!found) {
            share.setEnabled(false);
            return;
        }
        const check = keyCheck(found.type, stats);
        show(answerFor(found));
        showType(found);
        showParts(found);
        const since = showHistory(found);
        keyState = check.state;
        showVault();
        picture.set(scene(check.state, since), QUANTUM_TEXT.captions[check.state]);
        source.textContent = QUANTUM_TEXT.source(checkedAt === null ? null : formatUtcStamp(checkedAt));
        share.setEnabled(check.state !== 'unknown');
        share.refresh();
    }

    function showOther(analysis: Exclude<Analysis, { kind: 'address' }>): void {
        address = null;
        resetLookup();
        lookupButton.disabled = true;
        explorer.hidden = true;
        typeBadge.hidden = true;
        parts.hidden = true;
        frame?.removeAttribute('data-history');
        keyState = 'empty';
        showVault();
        share.setEnabled(false);
        source.textContent = QUANTUM.sourceIdle;
        picture.set(scene('empty'), PICTURE.quantumEmpty);
        switch (analysis.kind) {
            case 'empty':
                show({ figure: EMPTY_FIGURE, headline: null, detail: QUANTUM.empty });
                return;
            case 'secret':
                input.value = '';
                guard.textContent = ADDRESS_TEXT.secret;
                guard.hidden = false;
                show({ figure: EMPTY_FIGURE, headline: null, detail: QUANTUM.empty });
                return;
            case 'extended-public':
                show({
                    figure: QUANTUM_TEXT.figures.xpub,
                    headline: QUANTUM_TEXT.xpub.headline,
                    detail: QUANTUM_TEXT.xpub.detail,
                });
                return;
            case 'lightning':
                show({
                    figure: EMPTY_FIGURE,
                    headline: ADDRESS_TEXT.lightningHeadline,
                    detail: QUANTUM_TEXT.lightning,
                });
                return;
            case 'invalid':
                show({
                    figure: QUANTUM_TEXT.figures.invalid,
                    headline: ADDRESS_TEXT.invalid[analysis.reason],
                    detail: '',
                });
                return;
        }
    }

    async function analyse(): Promise<void> {
        const current = ++sequence;
        const analysis = await analyseAddress(input.value);
        if (current !== sequence) return;
        guard.hidden = true;
        if (analysis.kind !== 'address') {
            showOther(analysis);
            return;
        }
        if (analysis.text !== address?.text) resetLookup();
        address = analysis;
        render();
    }

    async function check(): Promise<void> {
        const found = address;
        if (!found || lookupButton.disabled) return;
        resetLookup();
        const controller = new AbortController();
        reading = controller;
        lookup = controller;
        lookupButton.disabled = true;
        lookupLabel.textContent = QUANTUM_TEXT.checking;
        let next: ChainStats | null = null;
        try {
            next = await fetchChainStats(window.fetch.bind(window), found.text, controller.signal);
        } catch {
            if (reading !== controller) return;
            lookupStatus.hidden = false;
            lookupStatus.textContent = QUANTUM_TEXT.failed;
        }
        if (reading !== controller) return;
        lookup = null;
        lookupLabel.textContent = QUANTUM.lookUp;
        stats = next;
        checkedAt = next === null ? null : Date.now();
        historyPending = next !== null && (next.sent > 0 || (found.type === 'p2tr' && next.received > 0));
        render();
        if (!next || !historyPending) return;
        const read = await fetchAddressHistory(
            window.fetch.bind(window),
            found.text,
            next.txCount,
            controller.signal,
        ).catch(() => null);
        if (reading !== controller) return;
        history = read;
        historyPending = false;
        render();
    }

    async function paste(): Promise<void> {
        try {
            input.value = await navigator.clipboard.readText();
        } catch {
            guard.textContent = ADDRESS_TEXT.pasteBlocked;
            guard.hidden = false;
            return;
        }
        await analyse();
    }

    const onSubmit = (event: SubmitEvent) => {
        event.preventDefault();
        analyse()
            .then(check)
            .catch(() => {});
    };
    form.addEventListener('submit', onSubmit);
    input.addEventListener('input', () => {
        analyse().catch(() => {});
    });
    lookupButton.addEventListener('click', () => {
        check().catch(() => {});
    });
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-sample]')) {
        button.addEventListener('click', () => {
            input.value = button.dataset.sample ?? '';
            analyse().catch(() => {});
        });
    }
    if (typeof navigator.clipboard?.readText === 'function') {
        pasteButton.hidden = false;
        pasteButton.addEventListener('click', () => {
            paste().catch(() => {});
        });
    }
    fillMore(root);
    picture.set(scene('empty'), PICTURE.quantumEmpty);
    analyse().catch(() => {});

    return () => {
        sequence += 1;
        reading?.abort();
        window.clearTimeout(settleTimer);
        form.removeEventListener('submit', onSubmit);
        share.dispose();
        picture.dispose();
        vault.detach();
        vaultParts.dispose();
    };
}
