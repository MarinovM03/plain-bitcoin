import { FEES } from './copy.ts';

const SAME_COINS = 'A coin is worth the same on all four steps, so the tallest pile costs the most.';

/** Cost to send: words used once its page has loaded. Kept apart from copy.ts so they stay off the first load. */
export const FEES_TEXT = {
    headline: (type: string, sats: string, money: string) =>
        `Sending any amount from a ${type} wallet costs about ${sats} sats (${money}) in the next block.`,
    headlineNoPrice: (type: string, sats: string) =>
        `Sending any amount from a ${type} wallet costs about ${sats} sats in the next block.`,
    detail: (rate: string, vbytes: string, wait: string) =>
        `At ${rate} sat/vB for about ${vbytes} virtual bytes. ${wait}`,
    wait: (sats: string, money: string) => `No rush: about ${sats} sats (${money}).`,
    waitNoPrice: (sats: string) => `No rush: about ${sats} sats.`,
    loading: 'Reading the fee rates from mempool.space…',
    failed: "Couldn't reach mempool.space for the fee rates. Try again in a moment.",
    columns: { wait: 'Wait', rate: 'sat/vB', sats: 'Sats', money: 'Dollars' },
    sceneLabel: 'Your payment on a scale, and what each wait costs in coins. Pick a part to see what it means.',
    close: 'Close',
    parts: {
        parcel: {
            label: 'Your payment',
            body: [
                'The scale reads its size in virtual bytes. Size has nothing to do with how much bitcoin you send.',
                'It grows with the pieces you spend and the addresses you pay. The parcel is drawn to fit the scale, so it grows more slowly than the number.',
            ],
        },
        next: {
            label: FEES.speeds.next,
            body: ['The rate it takes to be in the very next block, about 10 minutes away on average.', SAME_COINS],
        },
        halfHour: {
            label: '30 minutes',
            body: ['The rate it takes to be in one of the next three blocks or so.', SAME_COINS],
        },
        hour: {
            label: 'An hour',
            body: ['The rate it takes to be in one of the next six blocks or so.', SAME_COINS],
        },
        noRush: {
            label: FEES.speeds.noRush,
            body: [
                'The low rate for when waiting is fine. It can take hours, or longer if the network gets busy.',
                SAME_COINS,
            ],
        },
    },
    parcelNow: (vbytes: string) => `About ${vbytes} virtual bytes.`,
    speedNow: (sats: string, rate: string, coin: string) => `${sats} sats at ${rate} sat/vB. One coin here is ${coin}.`,
    coin: (sats: number) => (sats === 1 ? '1 sat' : `${sats.toLocaleString('en-GB')} sats`),
    tableHeading: 'Every wait',
    howHeading: 'How it is worked out',
    formula:
        'Fee = fee rate × size. Size ≈ fixed part + 68 vB per piece you spend (57.5 Taproot, 148 legacy) + 31 vB per address you pay (43 Taproot, 34 legacy).',
    caution:
        'These are estimates. Blocks come every 10 minutes on average, sometimes much later, and fees can jump. Some wallets do not let you pay less than 1 sat/vB.',
    source: (clock: string, price: string) =>
        `Fee rates: mempool.space, read at ${clock}, every 30 seconds while this page is open. Price: ${price}.`,
} as const;
