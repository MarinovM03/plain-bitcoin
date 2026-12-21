import { eraBlockSeconds, type HalvingClock, halvingClock } from '../model/halving.ts';
import type { Tip } from './height.ts';

/** The day each past halving block was mined (UTC), from the timestamps of blocks 210,000, 420,000, 630,000 and 840,000. */
export const PAST_HALVINGS = ['2012-11-28', '2016-07-09', '2020-05-11', '2024-04-20'] as const;

/** The next halving as every page dates it: at the pace since the last halving when the tip is live, else at 10 minutes. */
export function nextHalving(tip: Pick<Tip, 'height' | 'time' | 'source'>, nowMs: number): HalvingClock {
    const pace = tip.source === 'live' ? eraBlockSeconds(tip.height, tip.time, PAST_HALVINGS) : null;
    return halvingClock(tip.height, nowMs, pace);
}
