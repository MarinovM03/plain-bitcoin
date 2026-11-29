/** Compare two addresses, on Address check. Kept apart from copy.ts so it loads with that page, not the first one. */
export const COMPARE = {
    heading: 'Compare two addresses',
    intro: 'Paste the address you meant to use and the one your wallet shows. Every character that differs lights up. Nothing is sent.',
    field: 'Address to compare with',
    placeholder: 'Paste the second address',
    first: 'First',
    second: 'Second',
    needsFirst: 'Put an address in the field at the top too.',
    long: 'That is too long to be a Bitcoin address.',
    same: 'Same address',
    sameWhy: 'Every character matches.',
    sameCase: 'Every character matches. Capital and small letters count the same in a bc1 address.',
    differ: 'Not the same address',
    at: (positions: readonly number[]) =>
        positions.length === 1
            ? `Different at character ${positions[0]}.`
            : `Different at characters ${positions.slice(0, -1).join(', ')} and ${positions.at(-1)}.`,
    count: (count: number) => `${count} characters differ.`,
    lengths: (first: number, second: number) => `They have different lengths: ${first} and ${second} characters.`,
    lookalike:
        'The start and end match, which is how lookalike scam addresses are made. Check the whole address before you send.',
} as const;
