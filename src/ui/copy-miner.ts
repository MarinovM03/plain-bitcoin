/** Be a miner: words used once its page has loaded. Kept apart from copy.ts so they stay off the first load. */
export const MINER_TEXT = {
    kicker: (height: string) => `Live on block ${height}`,
    kickerSaved: (height: string) => `Saved block ${height}`,
    needs: (needed: string) => `A block needs about ${needed}. Every extra zero bit is twice as hard.`,
    stop: 'Stop',
    checking: 'Checking…',
    years: (count: string) => `${count} years`,
    realHash: (height: string) => `Block ${height} with its real nonce, hashed on your device`,
    realOk: (zeros: string, needed: string) =>
        `${zeros} zero bits. It beats the target of about ${needed}, so the block is valid.`,
    realBad: 'This hash does not beat the target.',
    offline: (day: string) => `Couldn't reach mempool.space. Using a real block saved on ${day}.`,
    source: (api: string, clock: string) => `Header from ${api}, read at ${clock}. Hashed on your device.`,
    sourceSaved: (day: string) => `Header saved from mempool.space on ${day}. Hashed on your device.`,
    hashLabel: 'Hash, newest byte first',
} as const;
