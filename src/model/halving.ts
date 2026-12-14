import { HALVING_INTERVAL, supplyAt, TARGET_BLOCK_SECONDS } from './supply.ts';

const SLOWEST = 3600;
const FASTEST = 60;
/** One difficulty period: fewer blocks than this since the halving say too little about the pace. */
const FEWEST_BLOCKS = 2016;

/**
 * Average seconds per block since this era's halving, from the tip's time and the day the halving block was mined
 * (UTC midnight, so the answer is off by at most a day across the whole era). Null early in an era, or when the
 * answer is not a believable block pace.
 */
export function eraBlockSeconds(height: number, tipTime: number | null, halvingDays: readonly string[]): number | null {
    const era = Math.floor(height / HALVING_INTERVAL);
    const day = halvingDays[era - 1];
    const blocks = height - era * HALVING_INTERVAL;
    if (tipTime === null || !Number.isFinite(tipTime) || day === undefined || blocks < FEWEST_BLOCKS) return null;
    const pace = (tipTime - Date.parse(`${day}T00:00:00Z`) / 1000) / blocks;
    return pace >= FASTEST && pace <= SLOWEST ? pace : null;
}

export interface HalvingClock {
    blocks: number;
    /** The block that pays the smaller reward first. */
    at: number;
    /** Sats each block pays now, and after the halving. */
    reward: number;
    nextReward: number;
    /** How far through the 210,000 blocks between halvings the chain is, 0 to 1. */
    progress: number;
    /** When the halving lands at the given pace, in ms since the epoch. */
    estimatedAt: number;
    /** Seconds per block the estimate assumes, and whether that came from recent blocks. */
    pace: number;
    measured: boolean;
}

export function halvingClock(height: number, nowMs: number, recentPace: number | null): HalvingClock {
    const supply = supplyAt(height);
    const pace = recentPace ?? TARGET_BLOCK_SECONDS;
    return {
        blocks: supply.blocksToHalving,
        at: supply.nextHalving,
        reward: supply.subsidy,
        nextReward: supply.nextSubsidy,
        progress: 1 - supply.blocksToHalving / HALVING_INTERVAL,
        estimatedAt: nowMs + supply.blocksToHalving * pace * 1000,
        pace,
        measured: recentPace !== null,
    };
}
