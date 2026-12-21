/** Bitcoin left: words used once its page has loaded. Kept apart from copy.ts so they stay off the first load. */
export const LEFT_TEXT = {
    ago: (age: string) => `${age} ago`,
    unknownTime: 'Time not known',
    halvingAt: (height: string, blocks: string) => `Block ${height}, in ${blocks} blocks`,
    halvingDay: (day: string) => `About ${day}, assuming 10-minute blocks`,
    halvingDayPaced: (day: string) => `About ${day}, at the pace since the last halving`,
    heightLabel: 'Block height: ',
    heightLive: (stamp: string) => `, checked ${stamp}. `,
    heightFallback: 'mempool.space, with blockstream.info if it does not answer',
    heightOffline: (height: string, stamp: string) =>
        `estimated offline from block ${height} (${stamp}) at one block every 10 minutes. `,
    supplyLabel: 'Supply: ',
    supplySource: "worked out from Bitcoin's issuance schedule, 50 BTC a block halving every 210,000 blocks.",
    kicker: (height: string) => `Live on block ${height}`,
    kickerEstimate: (height: string) => `Estimated block ${height}`,
    zoomNow: 'Close up on the cube being mined now. Each cube is 10,000 bitcoin.',
    sceneLabel: 'The stack of every bitcoin. Pick a part to see what it means.',
    close: 'Close',
    parts: {
        mined: {
            label: 'Mined so far',
            body: [
                'Every cube is 10,000 bitcoin. The solid orange ones have been mined: paid to miners as block rewards since 2009.',
                'They fill the stack from the bottom, one layer of 210 cubes at a time.',
            ],
        },
        left: {
            label: 'Still to mine',
            body: [
                'The glass cubes are the bitcoin still to come. There will never be more than these 2,100 cubes, 21 million bitcoin.',
                'The reward halves every 210,000 blocks, so cubes fill more slowly after each halving. At 10 minutes a block, the very last cube takes almost 90 years.',
            ],
        },
        now: {
            label: 'Being mined now',
            body: [
                'This cube is filling right now. Every new block adds its reward to it, and when it is full the next one starts.',
            ],
        },
    },
    minedNow: (btc: string, share: string) => `${btc} mined, ${share} of all there will ever be.`,
    leftNow: (btc: string) => `${btc} still to mine.`,
    cubeLast: (percent: string) =>
        `${percent} full. This is the last cube, and it never quite fills: the schedule stops just short of 21,000,000 bitcoin.`,
    cubeNow: (percent: string, reward: string, blocks: string, days: string) =>
        `${percent} full. At ${reward} a block it fills in about ${blocks} more blocks, about ${days} days.`,
} as const;
