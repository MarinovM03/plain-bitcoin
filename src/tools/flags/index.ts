import { BIP39_WORDS } from '../../data/bip39.ts';
import { detectKey } from '../../model/address.ts';
import { type Flag, findFlags, looksLikeSeed, MAX_MESSAGE, markedPieces, type Severity } from '../../model/flags.ts';
import { bindShareBar } from '../../postcard/bar.ts';
import { siteAddress } from '../../postcard/site.ts';
import { flagsPostcard } from '../../postcard/words.ts';
import { FLAGS, PICTURE } from '../../ui/copy.ts';
import { FLAGS_TEXT } from '../../ui/copy-flags.ts';
import { EMPTY_FIGURE } from '../../ui/output.ts';
import { find } from '../../util/dom.ts';

const SETTLE_MS = 600;
const QUOTES = 3;
const SEED_WORDS = new Set(BIP39_WORDS);

function element<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    className: string,
    text = '',
): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
}

export function mountFlags(root: HTMLElement, siteUrl: string): () => void {
    const form = find<HTMLFormElement>(root, '.tool__inputs');
    const input = find<HTMLTextAreaElement>(root, '#flags-input');
    const pasteButton = find<HTMLButtonElement>(root, '#flags-paste');
    const guard = find(root, '#flags-guard');
    const figure = find(root, '#tool-result-figure');
    const sentence = find(root, '#tool-result');
    const detail = find(root, '#tool-result-detail');
    const status = find(root, '#tool-result-status');
    const found = find(root, '#flags-found');
    const list = find(root, '#flags-list');
    const marked = find(root, '#flags-text');
    const caption = find(root, '#flags-caption');
    const source = find(root, '#tool-source');

    let flags: Flag[] = [];
    let settleTimer = 0;

    const share = bindShareBar(root, {
        postcard: () => (flags.length > 0 || input.value.trim() !== '' ? flagsPostcard(flags) : null),
        site: siteAddress(siteUrl),
        onStatus: (text) => {
            window.clearTimeout(settleTimer);
            status.textContent = text;
        },
    });

    function empty(target: HTMLElement, text: string): void {
        target.replaceChildren(element('span', 'result__empty', text));
    }

    function reset(): void {
        flags = [];
        figure.textContent = EMPTY_FIGURE;
        empty(sentence, FLAGS.empty);
        detail.textContent = '';
        found.hidden = true;
        list.replaceChildren();
        empty(marked, FLAGS.empty);
        caption.textContent = PICTURE.flagsEmpty;
        source.textContent = '';
        share.setEnabled(false);
    }

    function item(flag: Flag, text: string): HTMLLIElement {
        const words = FLAGS_TEXT.flags[flag.id];
        const entry = element('li', `flag flag--${flag.severity}`);
        const top = element('p', 'flag__top');
        top.append(
            element('span', 'flag__severity', FLAGS_TEXT.severity[flag.severity]),
            element('span', 'flag__title', words.title),
        );
        const quotes = element('p', 'flag__quotes');
        const seen = new Set<string>();
        for (const span of flag.spans) {
            const quote = text.slice(span.start, span.end).trim();
            if (quote === '' || seen.has(quote.toLowerCase()) || seen.size >= QUOTES) continue;
            seen.add(quote.toLowerCase());
            quotes.append(element('q', 'flag__quote', quote));
        }
        entry.append(top, quotes, element('p', 'flag__why', words.why));
        return entry;
    }

    function render(): void {
        const text = input.value.slice(0, MAX_MESSAGE);
        if (text.trim() === '') {
            reset();
            return;
        }
        flags = findFlags(text);
        const count = (severity: Severity) => flags.filter((flag) => flag.severity === severity).length;
        const [high, medium, low] = [count('high'), count('medium'), count('low')];
        const red = high + medium;
        const unit = element('span', 'result__unit', FLAGS_TEXT.unit(red));
        figure.replaceChildren(String(red), ' ', unit);
        const verdict =
            high > 0 ? FLAGS_TEXT.verdict.high : medium > 0 ? FLAGS_TEXT.verdict.medium : FLAGS_TEXT.verdict.none;
        sentence.textContent = verdict;
        detail.textContent = flags.length > 0 ? FLAGS_TEXT.detail(high, medium, low) : '';
        list.replaceChildren(...flags.map((flag) => item(flag, text)));
        found.hidden = flags.length === 0;
        marked.replaceChildren(
            ...markedPieces(text, flags).map((piece) =>
                piece.severity === null
                    ? document.createTextNode(piece.text)
                    : element('mark', `flag-mark flag-mark--${piece.severity}`, piece.text),
            ),
        );
        caption.textContent = FLAGS_TEXT.caption;
        source.textContent = FLAGS_TEXT.source;
        share.setEnabled(true);
        share.refresh();
        window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(() => {
            status.textContent = `${verdict} ${detail.textContent ?? ''}`.trim();
        }, SETTLE_MS);
    }

    function check(): void {
        guard.hidden = true;
        if (looksLikeSeed(input.value, SEED_WORDS) || detectKey(input.value) !== null) {
            input.value = '';
            guard.textContent = FLAGS_TEXT.secret;
            guard.hidden = false;
        }
        render();
    }

    async function paste(): Promise<void> {
        try {
            input.value = (await navigator.clipboard.readText()).slice(0, MAX_MESSAGE);
        } catch {
            return;
        }
        check();
    }

    const onSubmit = (event: SubmitEvent) => event.preventDefault();
    form.addEventListener('submit', onSubmit);
    input.addEventListener('input', check);
    for (const button of root.querySelectorAll<HTMLButtonElement>('[data-sample]')) {
        button.addEventListener('click', () => {
            input.value = FLAGS_TEXT.samples[Number(button.dataset.sample)] ?? '';
            check();
        });
    }
    if (typeof navigator.clipboard?.readText === 'function') {
        pasteButton.hidden = false;
        pasteButton.addEventListener('click', () => {
            paste().catch(() => {});
        });
    }
    check();

    return () => {
        window.clearTimeout(settleTimer);
        form.removeEventListener('submit', onSubmit);
        input.value = '';
        share.dispose();
    };
}
