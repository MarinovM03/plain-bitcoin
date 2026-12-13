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
        key: 'Fee rate paid, sat/vB',
        bands: ['Lowest 10%', '10 to 25%', '25 to 50%', '50 to 75%', '75 to 90%', 'Top 10%'],
        rates: (low: string, high: string) => (low === high ? low : `${low} to ${high}`),
        reward: 'Reward',
        newCoins: (amount: string) => `New coins ${amount}`,
        fees: (amount: string) => `Fees ${amount}`,
        feesUnknown: 'Fees not reported',
    },
    squares: (per: number) => (per === 1 ? 'One square per transaction' : `One square per ${per} transactions`),
    caption: (squares: string, share: string) =>
        `${squares}, lowest fee rate at the bottom: the brighter the blue, the more it paid per vbyte. The bar is what the miner was paid: orange new coins, blue fees, ${share} of it.`,
    captionNoFees: (squares: string) =>
        `${squares}. mempool.space did not report the fee rates, so the squares are plain and the bar shows the new coins only.`,
    captionNoRates: (squares: string, share: string) =>
        `${squares}. mempool.space did not report the fee rates, so the squares are plain. The bar is what the miner was paid: orange new coins, blue fees, ${share} of it.`,
    pick: (height: string, txs: string | null, age: string | null) =>
        `Block ${height}${txs ? `, ${txs}` : ''}${age ? `, found ${age}` : ''}`,
    pickAge: (seconds: number) => {
        const minutes = Math.max(0, Math.floor(seconds / 60));
        if (minutes < 1) return '<1 min ago';
        return minutes < 60 ? `${minutes} min ago` : `${Math.floor(minutes / 60)}h ${minutes % 60}m ago`;
    },
    pickTxs: (count: number) => `${count < 1000 ? count : `${(count / 1000).toFixed(count < 10_000 ? 1 : 0)}k`} tx`,
    sceneLabel: 'The block as a crate of payments, and what its miner was paid. Pick a part to see what it means.',
    close: 'Close',
    parts: {
        payments: {
            label: 'The payments',
            body: [
                'The cubes are the payments in this block, sorted by the fee rate they paid. The darkest, at the bottom, paid the least.',
                'The pile shows how many there are, not how much space they took: one large payment can take the room of many small ones.',
            ],
        },
        best: {
            label: 'Paid the most',
            body: [
                'The brightest cubes are the tenth of the payments with the highest fee rates.',
                'Space in a block is limited, so miners take the ones that pay the most for it first.',
            ],
        },
        coins: {
            label: 'New coins',
            body: [
                'The orange coins did not exist before this block. The rules let the miner who finds a block create them.',
                'The amount halves every 210,000 blocks, about every four years.',
            ],
        },
        fees: {
            label: 'Fees',
            body: [
                'The blue coins are the fees of every payment in the crate, added up. They go to the same miner, on top of the new coins.',
            ],
        },
    },
    paymentsNow: (count: string, unit: string, per: number, full: string | null) =>
        `${count} ${unit}, ${per === 1 ? 'one' : per} to a cube.${full ? ` ${full} of the space used.` : ''}`,
    coinsNow: (amount: string, coin: string) => `${amount}. One coin here is ${coin}.`,
    feesNow: (amount: string, share: string) => `${amount}, ${share} of the reward.`,
    source: (api: string, clock: string, detail: boolean) =>
        `Block: ${api}, read at ${clock}${detail ? '. Pool and fees: mempool.space' : ''}. New coins worked out from the height.`,
} as const;
