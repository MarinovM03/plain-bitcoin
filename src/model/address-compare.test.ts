import { describe, expect, it } from 'vitest';
import { addressText, compareAddresses } from './address-compare.ts';

const SEGWIT = 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4';
const LEGACY = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa';

function swap(text: string, at: number, char: string): string {
    return `${text.slice(0, at)}${char}${text.slice(at + 1)}`;
}

function marked(marks: boolean[]): number[] {
    return marks.flatMap((mark, i) => (mark ? [i] : []));
}

describe('compareAddresses', () => {
    it('waits for both addresses', () => {
        expect(compareAddresses('', SEGWIT)).toEqual({ kind: 'empty' });
        expect(compareAddresses(SEGWIT, '   ')).toEqual({ kind: 'empty' });
    });

    it('finds the same address, ignoring spaces, invisible characters and a bitcoin: link', () => {
        expect(compareAddresses(SEGWIT, ` ${SEGWIT}\n`)).toEqual({ kind: 'same', text: SEGWIT, caseOnly: false });
        expect(compareAddresses(SEGWIT, `bitcoin:${SEGWIT}?amount=0.1`).kind).toBe('same');
        expect(compareAddresses(SEGWIT, `${SEGWIT.slice(0, 10)}​${SEGWIT.slice(10)}`).kind).toBe('same');
    });

    it('treats capital and small letters as the same in a bc1 address', () => {
        expect(compareAddresses(SEGWIT, SEGWIT.toUpperCase())).toEqual({ kind: 'same', text: SEGWIT, caseOnly: true });
    });

    it('treats a case change as a real difference in a 1 or 3 address', () => {
        const changed = swap(LEGACY, 3, 'Z');
        expect(changed).not.toBe(LEGACY);
        const result = compareAddresses(LEGACY, changed);
        expect(result.kind).toBe('differ');
        if (result.kind === 'differ') {
            expect(marked(result.firstMarks)).toEqual([3]);
            expect(result.count).toBe(1);
        }
    });

    it('marks each changed character in place when the lengths match', () => {
        const lookalike = swap(swap(swap(SEGWIT, 12, 'x'), 20, 'y'), 30, 'z');
        const result = compareAddresses(SEGWIT, lookalike);
        expect(result).toMatchObject({ kind: 'differ', count: 3, sameLength: true, endsMatch: true });
        if (result.kind === 'differ') {
            expect(marked(result.firstMarks)).toEqual([12, 20, 30]);
            expect(marked(result.secondMarks)).toEqual([12, 20, 30]);
        }
    });

    it('says when the ends differ too', () => {
        const result = compareAddresses(SEGWIT, swap(SEGWIT, SEGWIT.length - 1, 'q'));
        expect(result).toMatchObject({ kind: 'differ', count: 1, endsMatch: false });
    });

    it('aligns one extra character instead of marking everything after it', () => {
        const longer = `${SEGWIT.slice(0, 15)}m${SEGWIT.slice(15)}`;
        const result = compareAddresses(SEGWIT, longer);
        expect(result).toMatchObject({ kind: 'differ', count: 1, sameLength: false });
        if (result.kind === 'differ') {
            expect(marked(result.firstMarks)).toEqual([]);
            expect(marked(result.secondMarks)).toEqual([15]);
        }
    });

    it('marks every character of two unrelated addresses that has no match', () => {
        const result = compareAddresses(SEGWIT, LEGACY);
        expect(result.kind).toBe('differ');
        if (result.kind === 'differ') {
            expect(result.count).toBeGreaterThan(20);
            expect(result.firstMarks).toHaveLength(SEGWIT.length);
            expect(result.secondMarks).toHaveLength(LEGACY.length);
        }
    });

    it('refuses anything far longer than an address', () => {
        expect(compareAddresses(SEGWIT, 'a'.repeat(101))).toEqual({ kind: 'long' });
        expect(compareAddresses('2'.repeat(100_000), SEGWIT)).toEqual({ kind: 'long' });
    });
});

describe('addressText', () => {
    it('drops a bitcoin: link and its query', () => {
        expect(addressText(`BITCOIN:${LEGACY}?label=x#y`)).toBe(LEGACY);
    });
});
