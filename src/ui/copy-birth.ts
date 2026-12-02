import { eraOf, HALVING_INTERVAL, subsidy } from '../model/supply.ts';
import { formatBtcExact } from '../util/format.ts';

/** Birth block's answers. Kept apart from copy.ts so they load with that page, not the first one. */
export const BIRTH_TEXT = {
    unit: 'block',
    share: (percent: number) => (percent < 1 ? 'less than 1%' : `${Math.round(percent)}%`),
    finding: 'Asking mempool.space…',
    failed: 'mempool.space did not answer. Try again in a minute.',
    noBlockYet: 'No block has been found on that day yet. Try again after the next one.',
    future: 'That day has not come yet. Pick today or a day before.',
    invalid: 'Pick a real day.',
    sameDay: (day: string, clock: string, pool: string | null) =>
        `On ${day}, the first block was found at ${clock} UTC${pool ? ` by ${pool}` : ''}.`,
    nextDay: (day: string, next: string, clock: string) =>
        `No block was found on ${day}. The next one came on ${next} at ${clock} UTC.`,
    genesisDay: (clock: string) => `On 3 January 2009, Bitcoin's very first block was found at ${clock} UTC.`,
    before: (day: string) =>
        `Bitcoin did not exist yet on ${day}. Its first block was found on 3 January 2009, at 18:15 UTC.`,
    detail: (txs: string, reward: string | null, issued: string, share: string) =>
        `It held ${txs}${reward ? ` and paid the miner ${reward}` : ''}. By then ${issued} BTC existed, ${share} of all there will ever be.`,
    genesisCoins: 'Its 50 BTC can never be spent: the software never added that first reward to the coins it tracks.',
    txs: (count: number, text: string) => `${text} ${count === 1 ? 'transaction' : 'transactions'}`,
    wrote: 'Its miner wrote',
    silent: 'Its miner left no words in it.',
    source: (stamp: string) =>
        `Block and the miner's words: mempool.space, read ${stamp}. Times are as the miner wrote them, in UTC.`,
    labels: {
        start: 'Block 0',
        now: (height: string) => `Now: ${height}`,
        you: (height: string) => `Your block: ${height}`,
    },
    caption:
        'The line runs from block 0 to the newest block, split where the reward halved. The orange mark is your block.',
    captionEmpty: 'The line runs from block 0 to the newest block, split where the reward halved.',
} as const;

/** Each era's reward up to the tip, for the labels over the line. */
export function eraRewards(tip: number): string[] {
    return Array.from({ length: eraOf(Math.max(0, tip)) + 1 }, (_, era) =>
        formatBtcExact(subsidy(era * HALVING_INTERVAL)),
    );
}
