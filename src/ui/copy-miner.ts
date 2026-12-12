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
    sceneLabel: 'The mining rig. Pick a part to see what it does.',
    close: 'Close',
    parts: {
        rig: {
            label: 'Your device',
            body: [
                'This is the phone or computer you are reading on. When you press Start, it takes the real block header, runs it through SHA-256 twice and looks at the result. Then it changes the nonce by one and tries again.',
                'Real miners do the same work on chips built only for it, trillions of times a second.',
            ],
        },
        block: {
            label: 'The block it is building',
            body: [
                'This is the block your device is trying to finish. A hash only counts if it starts with enough zero bits, and the cubes fill in as your best hash gets closer.',
                'Each extra zero bit is twice as hard as the one before, so the last cubes take far longer than the first. Check the real block and it fills all the way, because its hash did win.',
            ],
        },
        tray: {
            label: 'Payments in the block',
            body: [
                'A real block carries a few thousand payments. The cubes here stand for them.',
                'Your device never needs the payments themselves. Their fingerprint, the Merkle root, sits in the header, so changing any payment would change every hash.',
            ],
        },
    },
    rigNow: (rate: string) => `Running at ${rate}.`,
    rigIdle: 'Stopped. Press Start to run it.',
    blockNow: (best: string, needed: string) => `Your best so far: ${best} zero bits. The block needs about ${needed}.`,
    blockIdle: (needed: string) => `No hashes yet. The block needs about ${needed} zero bits.`,
    offline: (day: string) => `Couldn't reach mempool.space. Using a real block saved on ${day}.`,
    source: (api: string, clock: string) => `Header from ${api}, read at ${clock}. Hashed on your device.`,
    sourceSaved: (day: string) => `Header saved from mempool.space on ${day}. Hashed on your device.`,
    hashLabel: 'Hash, newest byte first',
} as const;
