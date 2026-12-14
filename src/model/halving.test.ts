import { describe, expect, it } from 'vitest';
import { eraBlockSeconds, halvingClock } from './halving.ts';

describe('halving clock', () => {
    it('counts the blocks to the next halving and the rewards either side', () => {
        const clock = halvingClock(1_000_000, 0, null);
        expect(clock.at).toBe(1_050_000);
        expect(clock.blocks).toBe(50_000);
        expect(clock.reward).toBe(312_500_000);
        expect(clock.nextReward).toBe(156_250_000);
        expect(clock.progress).toBeCloseTo(160_000 / 210_000);
        expect(clock.measured).toBe(false);
        expect(clock.estimatedAt).toBe(50_000 * 600 * 1000);
    });

    it('uses a measured pace when there is one', () => {
        const clock = halvingClock(1_049_999, 1000, 540);
        expect(clock.blocks).toBe(1);
        expect(clock.estimatedAt).toBe(1000 + 540_000);
        expect(clock.measured).toBe(true);
    });

    it('measures the pace since the last halving and refuses an early or unbelievable one', () => {
        const days = ['2012-11-28', '2016-07-09', '2020-05-11', '2024-04-20'];
        const halving = Date.UTC(2024, 3, 20) / 1000;
        expect(eraBlockSeconds(840_000 + 100_000, halving + 100_000 * 590, days)).toBe(590);
        expect(eraBlockSeconds(840_000 + 2_015, halving + 2_015 * 590, days)).toBeNull();
        expect(eraBlockSeconds(840_000 + 100_000, null, days)).toBeNull();
        expect(eraBlockSeconds(840_000 + 100_000, halving + 100_000 * 30, days)).toBeNull();
        expect(eraBlockSeconds(100_000, 1_300_000_000, days)).toBeNull();
    });
});
