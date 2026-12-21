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
    /** Early in a period the estimate and this period's own pace can point different ways. */
    mixed: (average: string, faster: boolean, outlook: string) =>
        `Blocks have come every ${average} on average this period, ${faster ? 'faster' : 'slower'} than the 10-minute target. This early, mempool.space also counts blocks from before the period, and it expects ${outlook}.`,
    outlookSame: 'difficulty to stay about the same',
    outlook: (change: string, easier: boolean) => `mining to get about ${change} ${easier ? 'easier' : 'harder'}`,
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
        left: (count: string) => `Rest of the period ${count}`,
        pace: 'Average time between blocks',
        target: '10 min target',
    },
    caption: 'Each square is one block of this 2,016-block period, in order. Orange: found so far.',
    captionBehind: ' Blue: blocks a 10-minute pace would also have found by now.',
    captionAhead: ' Light: blocks found ahead of a 10-minute pace.',
    captionBar: ' The bar is the average time between blocks against the 10-minute target.',
    sceneLabel: 'A balance of blocks found against blocks expected. Pick a part to see what it means.',
    close: 'Close',
    parts: {
        expected: {
            label: 'On schedule',
            body: [
                'Bitcoin aims for one block every 10 minutes. These are the blocks that pace would have found since the period began.',
                'Each cube is 8 blocks.',
            ],
        },
        found: {
            label: 'Really found',
            body: [
                'These are the blocks miners have really found this period. The beam leans to the side with more, so down on this side means they come too fast.',
                'Each cube is 8 blocks. The beam is all the way over at a difference of 100.',
            ],
        },
        change: {
            label: 'Next change',
            body: [
                "The needle is mempool.space's estimate of the next change: harder to the right, easier to the left, 2% a mark. It stops at 10%.",
                'Early in a period the estimate also counts blocks from before it, so for a few days the needle and the pans can disagree.',
            ],
        },
        period: {
            label: 'Two weeks',
            body: [
                'Each lamp is 144 blocks, a day at 10 minutes a block. Fourteen make the 2,016 blocks of one period.',
                'When the last one fills, the difficulty changes and both pans start again from empty.',
            ],
        },
    },
    expectedNow: (count: string) => `${count} blocks by now.`,
    foundNow: (count: string) => `${count} of 2,016 blocks.`,
    changeNow: (change: string) => `${change} expected.`,
    periodNow: (blocks: string, date: string) => `${blocks} to go, around ${date}.`,
    source: (api: string, clock: string, reading: boolean) =>
        `Height: ${api}, read at ${clock}${reading ? '. Change, pace and date: mempool.space estimate' : ''}.`,
} as const;
