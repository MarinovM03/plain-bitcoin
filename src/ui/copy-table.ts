import type { CharRole } from '../gauges/types.ts';

/** Words for the tables behind the pictures, read by screen readers; loaded with the pictures. */
export const TABLE = {
    caption: 'The numbers in the picture',
    item: 'Item',
    value: 'Value',
    power: {
        today: 'Worth today',
        buys: (note: string) => `Buys ${note}`,
        needed: 'Cash needed to keep up',
    },
    fees: { wait: 'Wait', cost: 'Cost' },
    dca: {
        date: 'Date',
        value: 'Worth',
        invested: 'Put in',
        lump: 'All on day one',
    },
    notReported: 'Not reported',
    block: {
        band: (name: string) => `Fee rate, ${name.toLowerCase()} of transactions`,
        rates: (rates: string) => `${rates} sat/vB`,
        newCoins: 'New coins',
        fees: 'Fees',
    },
    difficulty: {
        found: 'Blocks found',
        behind: 'Behind a 10-minute pace',
        ahead: 'Ahead of a 10-minute pace',
        left: 'Rest of the period',
        average: 'Average time between blocks',
        target: 'Target',
        targetValue: '10 min',
    },
    quantum: { since: 'Key on chain since' },
    road: { era: 'Era', from: 'From', steps: 'Steps', you: 'Your date' },
    address: {
        part: 'Part',
        characters: 'Characters',
        typed: 'As typed',
        wrong: 'Cannot be right',
        at: (char: string, place: number) => `${char} at character ${place}`,
        count: 'Length',
        roles: {
            hrp: 'Network prefix',
            prefix: 'Prefix',
            separator: 'Separator',
            version: 'Version',
            program: 'Program',
            body: 'Body',
            checksum: 'Checksum',
            unknown: 'Unread',
        } satisfies Record<CharRole, string>,
    },
} as const;

/** Captions under a picture once it has an answer to draw. The ones shown before that are in copy.ts. */
export const CAPTION = {
    power: (log: boolean, year: string) =>
        `Blue: the money kept as cash. Orange: the same money put into bitcoin. Each column is its value today${log ? ', on a log scale' : ''}, and under it, what that buys in ${year} money. The dashed outline is what the cash would need to be today to keep up with prices.`,
    dca: 'Each line runs from the first buy to today. The orange dot is your answer.',
    fees: 'Each bar is the same payment at a different wait. The longer the bar, the more it costs.',
    feesFlat: 'Each bar is the same payment at a different wait. Right now they cost the same: waiting saves nothing.',
    stack: 'The orange line is what these coins were worth at each daily close, ending at the price now.',
    address: 'Each cell is one character, coloured by its part once the checksum proves the type.',
    addressBad: 'Each cell is one character. The orange one cannot be part of this address.',
    addressLoose: 'Each cell is one character. The checksum cells do not lock into place.',
} as const;

export const GAUGE = {
    waiting: 'Waiting for live data',
    miner: {
        none: 'No hashes yet',
        best: (best: string) => `Best: ${best} zero bits`,
        needed: (needed: string) => `${needed} win a block`,
    },
    tx: { next: 'sat/vB to get in, next block first', yours: 'Orange: the block yours is in line for' },
    halving: { now: (reward: string) => `${reward} a block now`, step: 'Each step is half' },
    left: { key: 'Orange: still to mine', square: '1 square: 100,000 BTC' },
    convert: { square: (sats: string) => `1 square: ${sats}` },
    power: {
        cash: 'Kept as cash',
        bitcoin: 'As bitcoin',
        log: 'Log scale · ×10 a line',
        thenValue: (value: string) => `= ${value}`,
        thenNote: (year: string) => `in ${year} money`,
        needed: (value: string) => `${value} to keep up`,
    },
    address: {
        stamp: (kind: string, valid: boolean) => `${kind}${valid ? ' · checksum valid' : ''}`,
        count: (count: number) => `${count} characters`,
    },
} as const;
