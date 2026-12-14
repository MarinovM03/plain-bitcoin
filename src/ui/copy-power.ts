import type { Fiat } from '../util/format.ts';

const CPI_PLACE: Record<Fiat, string> = { GBP: 'UK', USD: 'US' };

function months(count: number): string {
    return `${count} ${count === 1 ? 'month' : 'months'}`;
}

/** Inflation melt's answers, notes and sources. Kept apart from copy.ts so they load with that page, not the first one. */
export const POWER_TEXT = {
    empty: 'Type an amount to see the answer.',
    noPrice: (month: string) => `There is no bitcoin close for ${month}. Pick another month.`,
    noCpi: (month: string, currency: Fiat) =>
        `No ${CPI_PLACE[currency]} CPI was published for ${month}, so that month is a gap. Pick another month.`,
    headline: (amount: string, when: string, worth: string) => `${amount} in ${when} is worth ${worth} today.`,
    bitcoin: (value: string, btc: string) => `As bitcoin, it would be ${value} today (${btc}).`,
    asOf: (close: string) => `today = close, ${close}`,
    pricedBy: (api: string) => `, and today's bitcoin value at the ${api} price`,
    asOfPriced: (cpiMonth: string, api: string, clock: string) => `today = CPI ${cpiMonth}, ${api} ${clock}`,
    buysThen: (value: string) => `Buys what ${value} bought then.`,
    logScale: (times: string) =>
        `One bar is ${times} times the other, so the bars use a log scale: each tick is ten times more.`,
    pathFall: (fall: string, peak: string, peakMonth: string, trough: string, troughMonth: string) =>
        `Its worst fall on the way was ${fall}, from ${peak} in ${peakMonth} to ${trough} in ${troughMonth}.`,
    pathNoFall: 'It closed every month after the start at a new high.',
    pathNeverBelow: (amount: string) => `It never closed a month below ${amount}.`,
    pathBelow: (count: number, amount: string, low: string, month: string) =>
        `It spent ${months(count)} below ${amount}, the lowest ${low} in ${month}.`,
    noPath: 'No month has closed since the start yet, so there is no path to show.',
    cpiSource: {
        GBP: 'Office for National Statistics, CPI index D7BT',
        USD: 'US Bureau of Labor Statistics, CPI-U, via FRED',
    } satisfies Record<Fiat, string>,
    cpiShort: { GBP: 'ONS', USD: 'BLS' } satisfies Record<Fiat, string>,
    cpiLabel: 'CPI: ',
    cpiTo: (month: string) => `, to ${month}. `,
    priceLabel: 'Bitcoin: ',
    priceSource: 'Coin Metrics reference price',
    priceTo: (month: string) => `, month-end closes to ${month}.`,
    fxNote: "Pounds use the Federal Reserve's last USD/GBP rate of each month.",
    shelf: {
        sceneLabel: 'A shop shelf of 100 boxes, emptied by rising prices. Pick a part to see what it means.',
        close: 'Close',
        parts: {
            start: {
                label: 'Then',
                body: ['The whole shelf is what your cash bought in its year: 100 boxes of the usual shopping.'],
            },
            now: {
                label: 'Now',
                body: ['The boxes still standing are what the same cash buys today, from official consumer prices.'],
            },
            lost: {
                label: 'Lost',
                body: ['Each gap is a box the cash no longer buys. Move the year to watch the shelf fill or empty.'],
            },
        },
        kept: (boxes: number) => `Today the same cash buys ${boxes} of the 100 boxes.`,
        lost: (boxes: number, year: string) => `${boxes} boxes gone since ${year}.`,
    },
} as const;
