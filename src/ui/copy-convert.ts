/** Sats converter: words used once its page has loaded. Kept apart from copy.ts so they stay off the first load. */
export const CONVERT_TEXT = {
    noEuro: 'There is no euro price offline. It shows once a live price answers.',
    point: (perPoint: string) => `One point in the stack is ${perPoint}.`,
    pointRounded: (perPoint: string, points: string) =>
        `One point in the stack is ${perPoint}. ${points} points, rounded.`,
    counter:
        'The top row is the amount in bitcoin, written out in full: whole coins on the orange drums, then the eight digits after the point, which are sats. The row under it is the same amount in money.',
    perSat: (fiat: string) => `1 sat ≈ ${fiat}`,
    labelLive: (clock: string) => `live price, ${clock}`,
    empty: 'Type an amount, or drag the line.',
    tooBig: 'That is more than 21,000,000 BTC, the most there will ever be.',
    tooSmall: 'That is less than 1 sat, the smallest amount bitcoin can send.',
    invalid: 'Only plain numbers, like 100,000 or 0.01.',
    headline: (from: string, to: string) => `${from} = ${to}`,
    detail: (other: string) => `Also ${other}.`,
    live: (api: string, stamp: string) => `${api}, ${stamp}`,
    notUpdating: (api: string, stamp: string) => `${api}, ${stamp}, not updating`,
    lastClose: (day: string) => `last close, ${day}`,
    asOf: (price: string) => `price: ${price}`,
    sourceLabel: 'Price: ',
    sourceLive: (stamp: string) => `, checked ${stamp}. `,
    sourceFallback: 'mempool.space, with CoinGecko if it does not answer',
    sourceClose: (day: string) => ` daily close for ${day}, used until a live price answers. `,
    sourceUnits: '1 BTC = 100,000,000 sats.',
} as const;
