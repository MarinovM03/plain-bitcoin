/** Bitcoin left: words used once its page has loaded. Kept apart from copy.ts so they stay off the first load. */
export const LEFT_TEXT = {
    ago: (age: string) => `${age} ago`,
    unknownTime: 'Time not known',
    estimatedTime: (age: string) => `About ${age} ago (estimated)`,
    halvingAt: (height: string, blocks: string) => `Block ${height}, in ${blocks} blocks`,
    halvingDay: (day: string) => `About ${day}, assuming 10-minute blocks`,
    heightLabel: 'Block height: ',
    heightLive: (stamp: string) => `, checked ${stamp}. `,
    heightFallback: 'mempool.space, with blockstream.info if it does not answer',
    heightOffline: (height: string, stamp: string) =>
        `estimated offline from block ${height} (${stamp}) at one block every 10 minutes. `,
    supplyLabel: 'Supply: ',
    supplySource: "worked out from Bitcoin's issuance schedule, 50 BTC a block halving every 210,000 blocks.",
    kicker: (height: string) => `Live on block ${height}`,
    kickerEstimate: (height: string) => `Estimated block ${height}`,
    zoomCoins: 'Down at the layer being mined now. Each cell is one whole bitcoin.',
} as const;
