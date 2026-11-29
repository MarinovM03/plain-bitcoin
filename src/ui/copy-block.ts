/** The last block's answers and numbers. Kept apart from copy.ts so they load with that page, not the first one. */
export const BLOCK_TEXT = {
    unit: (count: number) => (count === 1 ? 'transaction' : 'transactions'),
    headline: (height: string, txs: string | null, pool: string | null, age: string | null) =>
        `Block ${height}${txs ? ` holds ${txs} and` : ''} was found${pool ? ` by ${pool}` : ''}${age ? ` ${age}` : ''}.`,
    ago: (age: string) => `${age} ago`,
    detail: (reward: string, newCoins: string, fees: string, money: string | null) =>
        `It paid the miner ${reward}: ${newCoins} of new coins and ${fees} in fees${money ? ` (${money})` : ''}.`,
    detailNoFees: (newCoins: string) =>
        `It created ${newCoins} of new coins. mempool.space did not report its fees, so they are not shown.`,
    failed: "Couldn't reach mempool.space or Blockstream for the newest block. Try again in a moment.",
    estimated: 'Offline: no block to show. The height in the top bar is an estimate.',
    rows: {
        height: 'Height',
        found: 'Found',
        pool: 'Found by',
        txs: 'Transactions',
        size: 'Size',
        full: 'Block space used',
        reward: 'Reward',
        newCoins: 'New coins',
        fees: 'Fees',
        median: 'Median fee rate',
        range: 'Fee rates paid',
    },
    unknown: 'Not reported',
    poolUnknown: 'Unknown pool',
    size: (mb: string) => `${mb} MB`,
    full: (percent: string) => `${percent} of the weight limit`,
    rate: (rate: string) => `${rate} sat/vB`,
    range: (low: string, high: string) => `${low} to ${high} sat/vB`,
    share: (percent: string) => `${percent} of the reward`,
    labels: {
        reward: 'Reward',
        newCoins: (amount: string) => `New coins ${amount}`,
        fees: (amount: string) => `Fees ${amount}`,
        feesUnknown: 'Fees not reported',
        range: 'Fee rates paid, sat/vB',
        median: (rate: string) => `Median ${rate}`,
    },
    caption: (share: string) =>
        `Orange: new coins, set by the protocol. Blue: fees, ${share} of the reward. Below, every fee rate paid in the block, lowest to highest, on a log scale; the band is the middle half, the dot the median.`,
    captionNoFees:
        'Orange: new coins, set by the protocol. The fees were not reported, so the bar shows new coins only.',
    source: (api: string, clock: string, detail: boolean) =>
        `Block: ${api}, read at ${clock}${detail ? '. Pool and fees: mempool.space' : ''}. New coins worked out from the height.`,
} as const;
