import type { Tip } from '../../data/height.ts';
import { LEFT_PAGE } from '../../ui/copy.ts';
import { LEFT_TEXT } from '../../ui/copy-left.ts';
import { tipAge } from './counter.ts';

/** An estimated tip's time comes from the schedule, not a block, so only a live tip has an age. */
export function lastBlockLine(tip: Tip, now = Date.now()): string {
    if (tip.source === 'checking') return LEFT_PAGE.pending;
    const age = tip.source === 'live' ? tipAge(tip, now) : null;
    return age === null ? LEFT_TEXT.unknownTime : LEFT_TEXT.ago(age);
}
