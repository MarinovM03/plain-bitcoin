/** Halving clock: words used once its page has loaded. Kept apart from copy.ts so they stay off the first load. */
export const HALVING_TEXT = {
    kicker: (height: string) => `Live on block ${height}`,
    endsAbout: (year: string) => `about ${year}`,
    endsDone: (year: string) => year,
    eraNow: 'now',
    source: (api: string, clock: string) =>
        `Height from ${api}, read at ${clock}. Dates are estimates from block times.`,
    sourceEstimate: 'Height estimated at one block every 10 minutes: mempool.space did not answer.',
    sceneLabel: 'The halving clock. Pick a part to see what it means.',
    close: 'Close',
    parts: {
        done: {
            label: 'Eras done',
            body: [
                'Each ring is one era of 210,000 blocks, and its height is what a block paid: 50 BTC in the middle, then 25, then 12.5.',
                'Solid rings are finished. Their coins are already out there.',
            ],
        },
        now: {
            label: 'This era',
            body: [
                'The arm goes round once in 210,000 blocks, about four years. The bead at its end is the block shown.',
                'Each mark on the dial is 10,000 blocks. The lit ones are behind us in this era.',
            ],
        },
        next: {
            label: 'Where it halves',
            body: [
                'Every lap ends on this line. The block that reaches it pays half of what the one before it did, and the next ring starts.',
                'Nobody decides this. Every computer on the network checks the rule and turns down a block that pays itself more.',
            ],
        },
        later: {
            label: 'Eras to come',
            body: [
                'The glass rings have not started. Each one adds half as much new bitcoin as the ring before it, so the total creeps toward 21 million and stops.',
                'The clock draws nine eras. There are 33 in all, the last ending around the year 2140.',
            ],
        },
    },
    doneNow: (eras: string, share: string) => `${eras} done, ${share} of all bitcoin mined in them.`,
    doneNone: 'None yet at this block.',
    eraNowLine: (era: string, reward: string, percent: string) =>
        `Era ${era}: ${reward} a block, ${percent}% of the way round.`,
    nextNow: (blocks: string, reward: string) => `${blocks} blocks to go, then ${reward} a block.`,
    laterNow: (left: string) => `${left} still to come after this era.`,
} as const;
