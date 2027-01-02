/** Follow a transaction: words used once its page has loaded. Kept apart from copy.ts so they stay off the first load. */
export const TX_TEXT = {
    looking: 'Asking mempool.space…',
    invalid: 'A transaction id is 64 letters and numbers, 0 to 9 and a to f.',
    secret: 'That looks like a private key or seed, so the field was cleared and nothing was sent. This site never needs it.',
    notFound: 'mempool.space does not know this transaction. It may be too new, dropped, or mistyped.',
    failed: "Couldn't reach mempool.space. Try again in a moment.",
    next: 'Pays enough for the very next block.',
    away: (blocks: string) => `About ${blocks} blocks back in the line.`,
    behind: 'Pays less than everything in the next few blocks, so it may wait a long time.',
    confirmed: (height: string, count: string) => `Confirmed in block ${height}. ${count} confirmations so far.`,
    confirmedOne: (height: string) => `Confirmed in block ${height}, just now.`,
    detail: (fee: string, vsize: string) => `It pays ${fee} sats for ${vsize} virtual bytes.`,
    zoomClose: (tx: boolean) =>
        tx ? 'Close up on the block your transaction is in.' : 'Close up on the next block to be mined.',
    lineLabel: (index: string, floor: string, count: string) =>
        `Block +${index}: from ${floor} sat/vB, ${count} transactions`,
    sceneLabel: 'The waiting line as a loading dock. Pick a part to see what it does.',
    close: 'Close',
    parts: {
        next: {
            label: 'The next block',
            body: [
                'The crate past the gate is the block miners would build right now: the transactions that pay the most per byte, until it is full.',
                "Each small cube is a sixty-fourth of a block's space. When a miner finds a block, the crate slides away and the next one fills.",
            ],
        },
        line: {
            label: 'The waiting line',
            body: [
                'Every transaction waits here until a miner picks it, sorted by the fee it pays per byte.',
                'The front lane is the block after next, the middle lane the one after that, and the back lane everything later, piled up.',
            ],
        },
        mined: {
            label: 'Blocks just mined',
            body: ['The sealed crates are the newest real blocks, newest first, each filled to how full it was.'],
        },
        yours: {
            label: 'Your transaction',
            body: [
                'The white cube is the transaction you follow, placed by the fee it pays per byte. If it pays enough for the next block, it rides in the crate.',
                'Once it is mined, it sits in the block that holds it.',
            ],
        },
    },
    nextNow: (floor: string, count: string, percent: string) =>
        `From ${floor} sat/vB, ${count} transactions, ${percent}% full.`,
    lineNow: (count: string, front: string, middle: string, back: string) =>
        `${count} transactions behind it. Front lane from ${front} sat/vB, middle from ${middle} sat/vB, back lane from ${back} sat/vB.`,
    minedNow: (height: string, percent: string) => `Newest block ${height}, ${percent}% full.`,
    yoursNow: (rate: string, place: string) => `${rate} sat/vB. ${place}`,
    pending: 'Reading the waiting line…',
    source: (clock: string) =>
        `Waiting line from mempool.space, read at ${clock}. Updated every 30 seconds while this page is open.`,
} as const;
