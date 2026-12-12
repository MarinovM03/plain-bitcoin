import { describe, expect, it } from 'vitest';
import { MAX_SUPPLY, SATS_PER_BTC } from '../model/supply.ts';
import { GRID_DOTS, satsScale } from './sats-scale.ts';

describe('satsScale', () => {
    it('counts single sats until a thousand of them fill the stack', () => {
        expect(satsScale(1)).toEqual({ perDot: 1, filled: 1, partial: 0 });
        expect(satsScale(1000)).toEqual({ perDot: 1, filled: GRID_DOTS, partial: 0 });
        expect(satsScale(1001).perDot).toBe(10);
    });

    it('always adds back up to the amount, with no more than a thousand coins', () => {
        for (const sats of [7, 999, 1001, 2105, 123_456, 100_000, SATS_PER_BTC, 123_456_789, MAX_SUPPLY]) {
            const { perDot, filled, partial } = satsScale(sats);
            expect(filled + Math.ceil(partial)).toBeLessThanOrEqual(GRID_DOTS);
            expect((filled + partial) * perDot).toBeCloseTo(sats, 0);
        }
    });

    it('draws nothing for nothing', () => {
        expect(satsScale(0).filled).toBe(0);
        expect(satsScale(Number.NaN).filled).toBe(0);
    });
});
