/** Difficulty clock's answers and numbers. Kept apart from copy.ts so they load with that page, not the first one. */
export const DIFFICULTY_TEXT = {
    unitChange: 'estimated change',
    unitBlocks: (count: number) => (count === 1 ? 'block to the next change' : 'blocks to the next change'),
    headline: (blocks: string, date: string) => `The next difficulty change is in ${blocks}, around ${date}.`,
    blocks: (count: string, one: boolean) => `${count} ${one ? 'block' : 'blocks'}`,
    slower: (average: string, change: string) =>
        `Blocks have come every ${average} on average this period, slower than the 10-minute target, so mining is set to get about ${change} easier.`,
    faster: (average: string, change: string) =>
        `Blocks have come every ${average} on average this period, faster than the 10-minute target, so mining is set to get about ${change} harder.`,
    steady: (average: string) =>
        `Blocks have come every ${average} on average this period, right on the 10-minute target, so difficulty is set to stay about the same.`,
    previous: (change: string) => ` The last change was ${change}.`,
    noReading:
        'mempool.space did not give an estimate, so the date assumes one block every 10 minutes and there is no estimate of the change.',
    estimated: 'Offline: the height in the top bar is an estimate, so this is too.',
    rows: {
        next: 'Next change at block',
        blocks: 'Blocks to go',
        date: 'Around',
        found: 'Found this period',
        expected: 'At 10 minutes a block',
        average: 'Average time between blocks',
        change: 'Estimated change',
        previous: 'Last change',
    },
    unknown: 'Not reported',
    found: (found: string, progress: string) => `${found} of 2,016 (${progress})`,
    expected: (count: string) => `${count} by now`,
    dateEstimate: (date: string) => `${date}, at 10 minutes a block`,
    labels: {
        found: (count: string) => `Found ${count}`,
        behind: (count: string) => `Behind the pace ${count}`,
        ahead: (count: string) => `Ahead of the pace ${count}`,
        left: (count: string) => `To come ${count}`,
        pace: 'Average time between blocks',
        target: '10 min target',
    },
    caption: 'Each square is one block of this 2,016-block period, in order. Orange: found so far.',
    captionBehind: ' Blue: blocks a 10-minute pace would also have found by now.',
    captionAhead: ' Light: blocks found ahead of a 10-minute pace.',
    captionBar: ' The bar is the average time between blocks against the 10-minute target.',
    source: (api: string, clock: string, reading: boolean) =>
        `Height: ${api}, read at ${clock}${reading ? '. Change, pace and date: mempool.space estimate' : ''}.`,
} as const;
