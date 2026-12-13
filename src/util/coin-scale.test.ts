import { describe, expect, it } from 'vitest';
import { coinWorth } from './coin-scale.ts';

describe('coinWorth', () => {
    it('is the smallest 1, 2 or 5 step that keeps the stack within its room', () => {
        expect(coinWorth(141, 48)).toBe(5);
        expect(coinWorth(48, 48)).toBe(1);
        expect(coinWorth(49, 48)).toBe(2);
        expect(coinWorth(314_500_000, 400)).toBe(1_000_000);
        expect(coinWorth(4_000_000_000, 400)).toBe(10_000_000);
    });

    it('is one sat a coin when there is nothing to stack', () => {
        for (const sats of [0, -5, Number.NaN]) expect(coinWorth(sats, 48)).toBe(1);
        expect(coinWorth(100, 0)).toBe(1);
    });
});
