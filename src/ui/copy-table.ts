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
