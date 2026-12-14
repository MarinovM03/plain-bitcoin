import { describe, expect, it } from 'vitest';
import { nextHalving } from './halvings.ts';

const HALVING_2024 = Date.UTC(2024, 3, 20) / 1000;

describe('nextHalving', () => {
    it('dates a live tip at the pace since the last halving', () => {
        const tip = { height: 940_000, time: HALVING_2024 + 100_000 * 590, source: 'live' } as const;
        const clock = nextHalving(tip, 0);
        expect(clock.measured).toBe(true);
        expect(clock.pace).toBe(590);
        expect(clock.estimatedAt).toBe(110_000 * 590 * 1000);
    });

    it('dates an estimated tip at ten minutes a block', () => {
        for (const source of ['checking', 'offline'] as const) {
            const clock = nextHalving({ height: 940_000, time: HALVING_2024 + 100_000 * 590, source }, 0);
            expect(clock.measured).toBe(false);
            expect(clock.pace).toBe(600);
        }
    });
});
