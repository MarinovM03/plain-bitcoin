import { describe, expect, it } from 'vitest';
import { dca } from '../../model/dca.ts';
import { dcaMarks } from './marks.ts';

const DATA = { start: '2020-01-01', closes: Array.from({ length: 29 }, () => 10_000) };
const INPUT = { amount: 100, frequency: 'weekly' as const, start: DATA.start, feePercent: 0 };

describe('dcaMarks', () => {
    it('ends on the last close when there is no newer price', () => {
        const outcome = dca(INPUT, DATA);
        if (!outcome.ok) throw new Error('expected a result');
        const marks = dcaMarks(outcome.result);
        expect(marks.t.at(-1)).toBe(Date.UTC(2020, 0, 29));
        expect(marks.value.at(-1)).toBe(500);
    });

    it('adds one mark at the live price, so the line ends on the answer', () => {
        const at = Date.UTC(2020, 1, 14, 12);
        const outcome = dca(INPUT, DATA, { at, price: 6_000 });
        if (!outcome.ok) throw new Error('expected a result');
        const marks = dcaMarks(outcome.result);
        expect(marks.t.at(-1)).toBe(at);
        expect(marks.value.at(-1)).toBe(outcome.result.valueNow);
        expect(marks.value.at(-1)).toBe(300);
        expect(marks.invested.at(-1)).toBe(500);
        expect(marks.lump.at(-1)).toBe(300);
        const closesOnly = dca(INPUT, DATA);
        if (!closesOnly.ok) throw new Error('expected a result');
        expect(marks.t.length).toBe(dcaMarks(closesOnly.result).t.length + 1);
    });
});
