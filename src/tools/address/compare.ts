import { detectSecret } from '../../model/address.ts';
import { addressText, type Comparison, compareAddresses } from '../../model/address-compare.ts';
import { renderCompare } from '../../ui/compare-view.ts';
import { ADDRESS_TEXT } from '../../ui/copy-address.ts';
import { COMPARE } from '../../ui/copy-compare.ts';
import { find } from '../../util/dom.ts';
import { setHtml } from '../../util/trusted.ts';

const LISTED = 6;

function marked(text: string, marks: boolean[]): Node[] {
    const nodes: Node[] = [];
    let start = 0;
    for (let i = 1; i <= text.length; i++) {
        if (i < text.length && marks[i] === marks[start]) continue;
        const piece = text.slice(start, i);
        if (marks[start]) {
            const mark = document.createElement('mark');
            mark.className = 'compare__diff';
            mark.textContent = piece;
            nodes.push(mark);
        } else {
            nodes.push(document.createTextNode(piece));
        }
        start = i;
    }
    return nodes;
}

function why(result: Extract<Comparison, { kind: 'differ' }>): string {
    const where = result.firstMarks.flatMap((mark, i) => (mark ? [i + 1] : []));
    const lead = !result.sameLength
        ? COMPARE.lengths(result.first.length, result.second.length)
        : result.count <= LISTED
          ? COMPARE.at(where)
          : COMPARE.count(result.count);
    return result.endsMatch ? `${lead} ${COMPARE.lookalike}` : lead;
}

/** The second field on Address check: compares what it holds with the main field, in the browser only. */
export function mountCompare(root: HTMLElement, mainInput: HTMLInputElement): { update: () => void } {
    const section = find(root, '#address-compare');
    setHtml(section, renderCompare());
    const input = find<HTMLInputElement>(root, '#compare-input');
    const pasteButton = find<HTMLButtonElement>(root, '#compare-paste');
    const guard = find(root, '#compare-guard');
    const result = find(root, '#compare-result');
    const verdict = find(root, '#compare-verdict');
    const detail = find(root, '#compare-why');
    const rows = find(root, '#compare-rows');
    const first = find(root, '#compare-first');
    const second = find(root, '#compare-second');

    function show(state: 'same' | 'differ' | 'note', headline: string, line: string): void {
        result.hidden = false;
        result.dataset.state = state;
        verdict.textContent = headline;
        detail.textContent = line;
    }

    function update(): void {
        guard.hidden = true;
        section.hidden = mainInput.value.trim() === '';
        if (section.hidden) {
            input.value = '';
            result.hidden = true;
            return;
        }
        if (detectSecret(input.value)) {
            input.value = '';
            guard.textContent = ADDRESS_TEXT.secret;
            guard.hidden = false;
        }
        rows.hidden = true;
        if (input.value.trim() === '') {
            result.hidden = true;
            return;
        }
        const comparison = compareAddresses(mainInput.value, input.value);
        switch (comparison.kind) {
            case 'empty':
                result.hidden = true;
                return;
            case 'long':
                show('note', COMPARE.long, '');
                return;
            case 'same':
                show('same', COMPARE.same, comparison.caseOnly ? COMPARE.sameCase : COMPARE.sameWhy);
                first.replaceChildren(comparison.text);
                second.replaceChildren(addressText(input.value));
                rows.hidden = false;
                return;
            case 'differ':
                show('differ', COMPARE.differ, why(comparison));
                first.replaceChildren(...marked(comparison.first, comparison.firstMarks));
                second.replaceChildren(...marked(comparison.second, comparison.secondMarks));
                rows.hidden = false;
                return;
        }
    }

    async function paste(): Promise<void> {
        try {
            input.value = await navigator.clipboard.readText();
        } catch {
            guard.textContent = ADDRESS_TEXT.pasteBlocked;
            guard.hidden = false;
            return;
        }
        update();
    }

    input.addEventListener('input', update);
    if (typeof navigator.clipboard?.readText === 'function') {
        pasteButton.hidden = false;
        pasteButton.addEventListener('click', () => {
            paste().catch(() => {});
        });
    }
    return { update };
}
