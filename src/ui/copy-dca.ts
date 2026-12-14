/** Steady stacking's answers and notes. Kept apart from copy.ts so they load with that page, not the first one. */
export const DCA_TEXT = {
    every: { weekly: 'a week', fortnightly: 'every two weeks', monthly: 'a month' },
    empty: 'Type an amount for each buy to see the answer.',
    badFee: 'The fee must be less than 100%.',
    tooBig: 'That would buy more bitcoin than will ever exist. Try a smaller amount.',
    loadFailed: 'The price history did not load. Check the connection and try again.',
    afterData: (day: string) => `The prices end on ${day}. Pick an earlier start.`,
    headline: (amount: string, every: string, since: string, worth: string) =>
        `${amount} ${every} since ${since} is worth ${worth} today.`,
    detail: (invested: string, buys: string, btc: string) => `${invested} put in over ${buys}, buying ${btc}.`,
    asOf: (day: string) => `today = close, ${day}`,
    asOfPriced: (api: string, clock: string) => `today = ${api} ${clock}`,
    buys: (count: number) => `${count.toLocaleString('en-GB')} ${count === 1 ? 'buy' : 'buys'}`,
    buysRange: (buys: string, first: string, last: string) => `${buys}, ${first} to ${last}`,
    perBtc: (value: string) => `${value} per bitcoin`,
    fall: (fall: string, peak: string, peakDay: string, trough: string, troughDay: string) =>
        `${fall}, from ${peak} on ${peakDay} to ${trough} on ${troughDay}`,
    noFall: 'None: it closed every day at a new high',
    lump: (worth: string, btc: string, day: string) => `Worth ${worth} today: ${btc} bought on ${day}`,
    feesNone: 'Fees not included.',
    feesPaid: (percent: string, fees: string) => `Includes a ${percent} fee on each buy, ${fees} in total.`,
    clamped: (day: string) => `Prices start on ${day}, so the first buy is that day.`,
    lumpNote: 'One lump sum puts the same total in at once, on the first buy day.',
    chartAlt: (worth: string, invested: string) =>
        `Line chart. Buying a little at a time ends worth ${worth} for ${invested} put in.`,
    chartAltLump: (lump: string) => ` One lump sum ends worth ${lump}.`,
    cardKey: { value: 'your bitcoin', invested: 'cash put in', lump: 'all on day one' },
    sourceLabel: 'Bitcoin: ',
    source: 'Coin Metrics reference price',
    sourceTo: (day: string) => `, daily closes to ${day}. All dates UTC.`,
    fxNote: "Pounds use the Federal Reserve's USD/GBP rate for each day.",
    columns: {
        sceneLabel: 'The plan as two rows of columns over time. Pick a part to see what it means.',
        close: 'Close',
        parts: {
            worth: {
                label: 'Worth',
                body: ['The back row in orange is what the bitcoin bought so far was worth on each date.'],
            },
            cash: {
                label: 'Cash in',
                body: ['The front row in blue is the cash put in by each date. It only ever grows by the same step.'],
            },
            year: {
                label: 'A year',
                body: ['Each lit line on the floor is where a new year starts.'],
            },
        },
        worth: (money: string) => `Worth ${money} at the end.`,
        cash: (money: string) => `${money} put in.`,
    },
} as const;
