import { describe, expect, it } from 'vitest';
import type { DifficultyReading } from '../data/difficulty.ts';
import { difficultyClock, PERIOD } from './difficulty.ts';

const NOW = Date.UTC(2026, 10, 30, 20, 30);
const READING: DifficultyReading = {
    nextHeight: 979_776,
    change: -8.99,
    estimatedAt: Date.UTC(2026, 11, 12),
    averageMs: 659_255,
    periodStart: NOW - 528.5 * 600_000,
    previousChange: 7.61,
};

describe('difficultyClock', () => {
    it('counts the blocks found this period and the blocks to the change from the height alone', () => {
        const clock = difficultyClock(978_241, NOW, null);
        expect(clock).toMatchObject({ nextHeight: 979_776, blocks: 1535, found: 482, change: null, expected: null });
        expect(clock.found + clock.blocks).toBe(PERIOD + 1);
        expect(clock.estimatedAt).toBe(NOW + 1535 * 600_000);
    });

    it('starts a fresh period on the first block at the new difficulty', () => {
        expect(difficultyClock(979_776, NOW, null)).toMatchObject({ nextHeight: 981_792, blocks: 2016, found: 1 });
        expect(difficultyClock(979_775, NOW, null)).toMatchObject({ nextHeight: 979_776, blocks: 1, found: 2016 });
    });

    it('takes the change, the pace and the date from a reading of the same period', () => {
        const clock = difficultyClock(978_241, NOW, READING);
        expect(clock.change).toBe(-8.99);
        expect(clock.averageSeconds).toBeCloseTo(659.255, 6);
        expect(clock.expected).toBeCloseTo(528.5, 6);
        expect(clock.estimatedAt).toBe(READING.estimatedAt);
        expect(clock.previousChange).toBe(7.61);
    });

    it('ignores a reading of another period, so a stale answer never describes the new one', () => {
        const clock = difficultyClock(979_780, NOW, READING);
        expect(clock).toMatchObject({ change: null, averageSeconds: null, expected: null });
    });

    it('keeps the ten-minute count inside the period', () => {
        const old = { ...READING, periodStart: NOW - 5000 * 600_000 };
        expect(difficultyClock(978_241, NOW, old).expected).toBe(PERIOD);
        expect(difficultyClock(978_241, NOW, { ...READING, periodStart: NOW + 60_000 }).expected).toBe(0);
    });
});
