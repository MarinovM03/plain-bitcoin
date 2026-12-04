/** Follow a transaction: words used once its page has loaded. Kept apart from copy.ts so they stay off the first load. */
export const TX_TEXT = {
    looking: 'Asking mempool.space…',
    invalid: 'A transaction id is 64 letters and numbers, 0 to 9 and a to f.',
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
    source: (clock: string) =>
        `Waiting line from mempool.space, read at ${clock}. Updated every 30 seconds while this page is open.`,
} as const;
