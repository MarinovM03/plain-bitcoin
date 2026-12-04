import { type ChainStats, fetchChainStats } from '../../data/address.ts';
import { mountPicture } from '../../gauges/mount.ts';
import type { SceneData } from '../../gauges/types.ts';
import { type Address, type Analysis, analyseAddress } from '../../model/address.ts';
import { keyCheck } from '../../model/quantum.ts';
import { bindShareBar } from '../../postcard/bar.ts';
import { siteAddress } from '../../postcard/site.ts';
import { quantumPostcard } from '../../postcard/words.ts';
import { PICTURE, QUANTUM } from '../../ui/copy.ts';
import { ADDRESS_TEXT } from '../../ui/copy-address.ts';
import { QUANTUM_TEXT } from '../../ui/copy-quantum.ts';
import { EMPTY_FIGURE } from '../../ui/output.ts';
import { find } from '../../util/dom.ts';
import { formatBtcExact, formatSats, formatUtcStamp } from '../../util/format.ts';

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

/** The explainer and the proposals, written in with DOM nodes once the page's code has loaded. */
function fillMore(root: HTMLElement): void {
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
    const lookupStatus = find(root, '#quantum-status');
    const picture = mountPicture(root);

    let address: Address | null = null;
    let stats: ChainStats | null = null;
    let checkedAt: number | null = null;
    let lookup: AbortController | null = null;
    let sequence = 0;
    let settleTimer = 0;

    const postcard = () => {
        if (!address) return null;
        const check = keyCheck(address.type, stats);
        if (check.state === 'unknown') return null;
        return quantumPostcard({ state: check.state, type: ADDRESS_TEXT.figures[address.type], checkedAt });
    };
    const share = bindShareBar(root, {
        postcard,
        site: siteAddress(siteUrl),
        onStatus: (message) => {
            window.clearTimeout(settleTimer);
            status.textContent = message;
        },
    });

    function scene(state: Extract<SceneData, { id: 'quantum' }>['state']): Extract<SceneData, { id: 'quantum' }> {
        return { id: 'quantum', state, labels: QUANTUM_TEXT.picture };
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
        const testnet = found.network === 'mainnet' ? '' : ` ${QUANTUM_TEXT.testnet}`;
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
                          detail: `${check.exposed ? QUANTUM_TEXT.shown.detail(amount(check.exposed)) : QUANTUM_TEXT.shown.empty}${waiting}`,
                      }
                    : {
                          figure: figureText,
                          headline: QUANTUM_TEXT.shownByType.headline,
                          detail: `${QUANTUM_TEXT.shownByType.detail}${testnet}`,
                      };
        }
    }

    function resetLookup(): void {
        lookup?.abort();
        lookup = null;
        stats = null;
        checkedAt = null;
        lookupStatus.hidden = true;
        lookupStatus.textContent = '';
        lookupButton.textContent = QUANTUM.lookUp;
    }

    function render(): void {
        const found = address;
        const mainnet = found?.network === 'mainnet' && found.type !== 'future';
        lookupButton.disabled = !mainnet || lookup !== null;
        if (!found) {
            share.setEnabled(false);
            return;
        }
        const check = keyCheck(found.type, stats);
        show(answerFor(found));
        picture.set(scene(check.state), QUANTUM_TEXT.captions[check.state]);
        source.textContent = QUANTUM_TEXT.source(checkedAt === null ? null : formatUtcStamp(checkedAt));
        share.setEnabled(check.state !== 'unknown');
        share.refresh();
    }

    function showOther(analysis: Exclude<Analysis, { kind: 'address' }>): void {
        address = null;
        resetLookup();
        lookupButton.disabled = true;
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
        lookup = controller;
        lookupButton.disabled = true;
        lookupButton.textContent = QUANTUM_TEXT.checking;
        try {
            const next = await fetchChainStats(window.fetch.bind(window), found.text, controller.signal);
            if (lookup !== controller) return;
            stats = next;
            checkedAt = Date.now();
        } catch {
            if (lookup !== controller) return;
            lookupStatus.hidden = false;
            lookupStatus.textContent = QUANTUM_TEXT.failed;
        }
        lookup = null;
        lookupButton.textContent = QUANTUM.lookUp;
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

    const onSubmit = (event: SubmitEvent) => event.preventDefault();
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
        lookup?.abort();
        window.clearTimeout(settleTimer);
        form.removeEventListener('submit', onSubmit);
        share.dispose();
        picture.dispose();
    };
}
