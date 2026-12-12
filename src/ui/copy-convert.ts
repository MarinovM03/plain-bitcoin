/** Sats converter: words used once its page has loaded. Kept apart from copy.ts so they stay off the first load. */
export const CONVERT_TEXT = {
    noEuro: 'There is no euro price offline. It shows once a live price answers.',
    point: (perCoin: string) => `Each coin in the stack is ${perCoin}. Tap a part of the machine to see more.`,
    sceneLabel: 'A coin counter showing your amount. Pick a part to see what it means.',
    close: 'Close',
    parts: {
        coins: {
            label: 'The stack',
            body: [
                'Your amount as a pile of up to 1,000 coins. When it no longer fits, each coin becomes worth ten times more and the pile starts small again.',
                'Real bitcoin has no coins. It is a number on the network, and a sat is its smallest step.',
            ],
        },
        bitcoin: {
            label: 'In bitcoin',
            body: [
                'The amount written out in full. Orange drums are whole bitcoin.',
                'The eight dark drums after the point are sats: 100,000,000 of them make 1 BTC.',
            ],
        },
        money: {
            label: 'In money',
            body: ['The same amount at the price shown on this page. It rolls when the price moves.'],
        },
    },
    coinsNow: (coins: string, perCoin: string) => `${coins} ${coins === '1' ? 'coin' : 'coins'} of ${perCoin}`,
    bitcoinNow: (btc: string, sats: string) => `${btc} = ${sats}`,
    moneyNow: (money: string, price: string) => `${money} at ${price} for 1 BTC`,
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
