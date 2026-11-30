import type { DifficultyReading } from '../data/difficulty.ts';
import { TARGET_BLOCK_SECONDS } from './supply.ts';

/** Blocks between difficulty changes (consensus rule). */
export const PERIOD = 2016;

export interface DifficultyClock {
    /** The first block at the new difficulty, and the blocks still to come before it, counting it. */
    nextHeight: number;
    blocks: number;
    /** Blocks found so far this period, counting the newest, out of PERIOD. */
    found: number;
    progress: number;
    /** When the change lands, in ms since the epoch: mempool.space's estimate, or ten minutes a block without it. */
    estimatedAt: number;
    /** The rest needs a reading of this same period from mempool.space; null without one. */
    change: number | null;
    averageSeconds: number | null;
    /** Blocks a ten-minute pace would have found since the period began. */
    expected: number | null;
    previousChange: number | null;
    periodStart: number | null;
}

export function difficultyClock(height: number, nowMs: number, reading: DifficultyReading | null): DifficultyClock {
    const nextHeight = (Math.floor(height / PERIOD) + 1) * PERIOD;
    const blocks = nextHeight - height;
    const found = PERIOD - blocks + 1;
    const own = reading?.nextHeight === nextHeight ? reading : null;
    return {
        nextHeight,
        blocks,
        found,
        progress: found / PERIOD,
        estimatedAt: own?.estimatedAt ?? nowMs + blocks * TARGET_BLOCK_SECONDS * 1000,
        change: own?.change ?? null,
        averageSeconds: own ? own.averageMs / 1000 : null,
        expected: own ? Math.min(PERIOD, Math.max(0, (nowMs - own.periodStart) / (TARGET_BLOCK_SECONDS * 1000))) : null,
        previousChange: own?.previousChange ?? null,
        periodStart: own?.periodStart ?? null,
    };
}
