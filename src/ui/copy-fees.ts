/** Send now?: words used once its page has loaded. Kept apart from copy.ts so they stay off the first load. */
export const FEES_TEXT = {
    headline: (type: string, sats: string, money: string) =>
        `A ${type} payment costs about ${sats} sats (${money}) to make the next block.`,
    headlineNoPrice: (type: string, sats: string) =>
        `A ${type} payment costs about ${sats} sats to make the next block.`,
    detail: (rate: string, vbytes: string, wait: string) =>
        `At ${rate} sat/vB for about ${vbytes} virtual bytes. ${wait}`,
    wait: (sats: string, money: string) => `No rush: about ${sats} sats (${money}).`,
    waitNoPrice: (sats: string) => `No rush: about ${sats} sats.`,
    loading: 'Reading the fee rates from mempool.space…',
    failed: "Couldn't reach mempool.space for the fee rates. Try again in a moment.",
    columns: { wait: 'Wait', rate: 'sat/vB', sats: 'Sats', money: 'Dollars' },
    source: (clock: string, price: string) =>
        `Fee rates: mempool.space, read at ${clock}, every 30 seconds while this page is open. Price: ${price}.`,
} as const;
