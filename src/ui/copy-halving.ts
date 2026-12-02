/** Halving clock: words used once its page has loaded. Kept apart from copy.ts so they stay off the first load. */
export const HALVING_TEXT = {
    kicker: (height: string) => `Live on block ${height}`,
    endsAbout: (year: string) => `about ${year}`,
    endsDone: (year: string) => year,
    eraNow: 'now',
    source: (api: string, clock: string) =>
        `Height from ${api}, read at ${clock}. Dates are estimates from block times.`,
    sourceEstimate: 'Height estimated at one block every 10 minutes: mempool.space did not answer.',
} as const;
