const MAX_LENGTH = 100;
const ENDS = 4;
const INVISIBLE = /[\s\p{Cf}]/gu;
const BITCOIN_URI = /^bitcoin:/i;
const BECH32_PREFIX = /^(?:bc|tb|bcrt)1/i;

export type Comparison =
    | { kind: 'empty' }
    | { kind: 'long' }
    | { kind: 'same'; text: string; caseOnly: boolean }
    | {
          kind: 'differ';
          first: string;
          second: string;
          /** Per character of each text: true where it has no match in the other. */
          firstMarks: boolean[];
          secondMarks: boolean[];
          count: number;
          sameLength: boolean;
          endsMatch: boolean;
      };

/** What an address field holds once a pasted URI, spaces and invisible characters are set aside. */
export function addressText(raw: string): string {
    return raw
        .replace(INVISIBLE, '')
        .replace(BITCOIN_URI, '')
        .replace(/[?#].*$/, '');
}

function unmatched(first: string, second: string): [boolean[], boolean[]] {
    const rows = first.length + 1;
    const cols = second.length + 1;
    const table = new Uint8Array(rows * cols);
    const at = (i: number, j: number) => table[i * cols + j] ?? 0;
    for (let i = first.length - 1; i >= 0; i--) {
        for (let j = second.length - 1; j >= 0; j--) {
            table[i * cols + j] = first[i] === second[j] ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1));
        }
    }
    const firstMarks = Array.from({ length: first.length }, () => true);
    const secondMarks = Array.from({ length: second.length }, () => true);
    let i = 0;
    let j = 0;
    while (i < first.length && j < second.length) {
        if (first[i] === second[j]) {
            firstMarks[i++] = false;
            secondMarks[j++] = false;
        } else if (at(i + 1, j) >= at(i, j + 1)) {
            i++;
        } else {
            j++;
        }
    }
    return [firstMarks, secondMarks];
}

export function compareAddresses(rawFirst: string, rawSecond: string): Comparison {
    const first = addressText(rawFirst);
    const second = addressText(rawSecond);
    if (first === '' || second === '') return { kind: 'empty' };
    if (first.length > MAX_LENGTH || second.length > MAX_LENGTH) return { kind: 'long' };

    const caseless = BECH32_PREFIX.test(first) && BECH32_PREFIX.test(second);
    const a = caseless ? first.toLowerCase() : first;
    const b = caseless ? second.toLowerCase() : second;
    if (a === b) return { kind: 'same', text: first, caseOnly: first !== second };

    const sameLength = a.length === b.length;
    const [firstMarks, secondMarks] = sameLength
        ? [[...a].map((char, i) => char !== b[i]), [...b].map((char, i) => char !== a[i])]
        : unmatched(a, b);
    const ends = Math.min(ENDS, a.length, b.length);
    return {
        kind: 'differ',
        first,
        second,
        firstMarks,
        secondMarks,
        count: Math.max(firstMarks.filter(Boolean).length, secondMarks.filter(Boolean).length),
        sameLength,
        endsMatch: a.slice(0, ends) === b.slice(0, ends) && a.slice(-ends) === b.slice(-ends),
    };
}
