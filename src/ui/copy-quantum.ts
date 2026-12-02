/** Quantum check's answers and explainer. Kept apart from copy.ts so they load with that page, not the first one. */
export const QUANTUM_TEXT = {
    reviewed: '2 December 2026',
    figures: {
        hidden: 'Key hidden',
        shown: 'Key shown',
        revealed: 'Key revealed',
        unknown: 'Unknown',
        invalid: 'Not valid',
        xpub: 'xpub',
    },
    hiddenByType: {
        headline: 'This kind of address keeps its public key hidden until it spends.',
        detail: 'Only a hash of the key is in the address. Check it on chain to see whether it has spent before.',
    },
    hidden: {
        headline: 'This address has never spent, so it has not put its public key on chain.',
        detail: (balance: string | null) =>
            balance === null
                ? 'Only a hash of the key is there, and the address is empty.'
                : `Only a hash of the key is there. The ${balance} here is not exposed, as long as the same key was never used anywhere else.`,
    },
    revealed: {
        headline: 'Its public key went on chain when it spent before.',
        detail: (exposed: string) =>
            `${exposed} is still behind that key. To hide it again, move the coins to a fresh address you have never spent from.`,
        empty: 'The address is empty now, so nothing is exposed. Do not use it again.',
    },
    shownByType: {
        headline: 'A Taproot address shows its public key: the address is the key.',
        detail: 'Anyone can see the key before it ever spends. Check it on chain to see how much sits behind it.',
    },
    shown: {
        headline: 'A Taproot address shows its public key: the address is the key.',
        detail: (exposed: string) => `${exposed} is behind a key anyone can see.`,
        empty: 'It is empty, so nothing sits behind that key now.',
    },
    unknown: {
        headline: 'This is a SegWit version that has no rules yet.',
        detail: 'Nobody can say how its key will be used. Do not send coins to it.',
    },
    waiting: 'A spend from this address is waiting to confirm, which puts its key on chain now.',
    testnet:
        'This is a test network address. The answer comes from its type; only mainnet addresses can be checked on chain.',
    xpub: {
        headline: 'An extended public key shows every public key in a wallet.',
        detail: 'Keep it private. This page does not look it up.',
    },
    lightning: 'A Lightning invoice is not an address, so it has no key to check.',
    checking: 'Asking mempool.space…',
    failed: 'mempool.space did not answer. Try again in a minute.',
    source: (stamp: string | null) =>
        stamp === null
            ? 'Decided in your browser from the address type. Nothing was sent.'
            : `Type decided in your browser; spends and balance from mempool.space, checked ${stamp}.`,
    picture: {
        privateKey: 'Private key',
        publicKey: 'Public key',
        address: 'Address',
        never: 'never shared',
        hidden: 'hidden',
        onChain: 'on chain',
        isKey: 'is the key',
        need: 'What a quantum computer would need',
        behind: 'Hidden behind the hash',
    },
    captions: {
        hidden: 'The address is a hash of the public key. The key stays off chain until the address spends.',
        revealed: 'The address spent before, so its public key is on chain next to the hash.',
        shown: 'In Taproot the address is the public key itself, so the key is on chain from the start.',
        unknown: 'No rules yet for this kind of address, so the picture cannot say where its key stands.',
    },
    about: {
        heading: 'Why the public key matters',
        lines: [
            'Each coin is locked to a public key and unlocked with its private key. Today no computer can work back from a public key to its private key.',
            'A quantum computer big enough could. None is known to exist yet, and nobody knows when one will.',
            'Most addresses show only a hash of the public key, and a hash does not help such a computer. The key itself goes on chain when coins are spent from the address.',
            'So the coins that would be exposed are the ones whose key is already on chain: the earliest coins, paid straight to a public key; Taproot coins, whose address is the key; and any address that has spent and still holds coins.',
            'What you can do now: receive every payment to a fresh address, and leave nothing at an address that has spent. Most wallets already give a fresh address each time.',
            'This check reads one address. It cannot see whether the same key was ever used somewhere else.',
        ],
    },
    proposals: {
        heading: 'What Bitcoin developers propose',
        intro: 'Both are drafts. Nothing has changed in Bitcoin yet, and both need wide agreement before they could.',
        items: [
            {
                name: 'BIP 360, Pay-to-Merkle-Root',
                text: 'A new address type, starting bc1z, that keeps no public key in the coin. It does not add quantum-safe signatures yet; those would come in a later step.',
                url: 'https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki',
            },
            {
                name: 'BIP 361, Post Quantum Migration and Legacy Signature Sunset',
                text: 'Once a quantum-safe address type exists, a schedule announced years ahead: first stop sending to the old address types, later restrict spending with the old signatures.',
                url: 'https://github.com/bitcoin/bips/blob/master/bip-0361.mediawiki',
            },
        ],
        reviewed: (date: string) => `Last reviewed ${date}. Read on GitHub, in the BIPs repository.`,
    },
} as const;
