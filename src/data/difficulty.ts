import { type Fetch, getText, TIMEOUT_MS } from './height.ts';

export const DIFFICULTY_API = 'https://mempool.space/api/v1/difficulty-adjustment';

/** mempool.space's reading of the current difficulty period. Percentages are percent, times are ms since the epoch. */
export interface DifficultyReading {
    /** The first block mined at the new difficulty. */
    nextHeight: number;
    /** Estimated change at that block, in percent: below zero means easier. */
    change: number;
    estimatedAt: number;
    /** Average time between blocks so far this period, in ms. */
    averageMs: number;
    /** When the current period began. */
    periodStart: number;
    /** The change at the start of the current period, in percent. */
    previousChange: number | null;
}

function finite(value: unknown, low: number, high: number): number | null {
    return typeof value === 'number' && Number.isFinite(value) && value >= low && value <= high ? value : null;
}

export function parseDifficulty(json: unknown): DifficultyReading | null {
    if (typeof json !== 'object' || json === null) return null;
    const raw = json as Record<string, unknown>;
    const nextHeight = raw.nextRetargetHeight;
    if (typeof nextHeight !== 'number' || !Number.isSafeInteger(nextHeight) || nextHeight <= 0) return null;
    if (nextHeight % 2016 !== 0) return null;
    const change = finite(raw.difficultyChange, -75, 300);
    const estimatedAt = finite(raw.estimatedRetargetDate, 1_230_000_000_000, 8_000_000_000_000);
    const averageMs = finite(raw.timeAvg, 1_000, 86_400_000);
    const periodStart = finite(raw.previousTime, 1_230_000_000, 8_000_000_000);
    if (change === null || estimatedAt === null || averageMs === null || periodStart === null) return null;
    return {
        nextHeight,
        change,
        estimatedAt,
        averageMs,
        periodStart: periodStart * 1000,
        previousChange: finite(raw.previousRetarget, -75, 300),
    };
}

/** The current difficulty period from mempool.space. Nothing about the visitor is sent. */
export async function fetchDifficulty(fetchImpl: Fetch, timeoutMs = TIMEOUT_MS): Promise<DifficultyReading> {
    const reading = parseDifficulty(JSON.parse(await getText(fetchImpl, DIFFICULTY_API, timeoutMs)));
    if (!reading) throw new Error('Unexpected difficulty answer from mempool.space');
    return reading;
}
