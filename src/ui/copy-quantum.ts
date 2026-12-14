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
    badge: {
        p2pkh: 'Legacy · P2PKH',
        p2sh: 'Script · P2SH',
        p2wpkh: 'Native SegWit · P2WPKH',
        p2wsh: 'SegWit script · P2WSH',
        p2tr: 'Taproot · P2TR',
        future: 'Future SegWit',
    },
    badgeKey: {
        hidden: 'key behind a hash',
        shown: 'key in the address',
        revealed: 'key revealed by a spend',
        unknown: 'no rules yet',
    },
    testnet: 'Test network',
    parts: {
        label: 'Inside the address',
        hashKey: (bytes: number) =>
            `Marked: a ${bytes}-byte hash of the public key. The key itself is not in the address.`,
        hashScript: (bytes: number) =>
            `Marked: a ${bytes}-byte hash of the script. The keys in it stay off chain until it spends.`,
        key: 'Marked: the public key itself, 32 bytes. Anyone can read it.',
        mixed: (what: string) =>
            `The hash of the ${what} is mixed into these characters with a checksum, so it has no place of its own.`,
        future: 'A program for a SegWit version that has no rules yet.',
    },
    since: {
        revealed: (date: string) => `Key on chain since ${date}, when the address first spent.`,
        revealedEarlier: (date: string) =>
            `Key on chain since ${date} or earlier: the oldest spend among its most recent transactions.`,
        revealedBefore: (date: string) =>
            `Key on chain since before ${date}: the address spent before its most recent transactions.`,
        shown: (date: string) => `Key on chain since ${date}, when the address first received coins.`,
        shownEarlier: (date: string) =>
            `Key on chain since ${date} or earlier: the oldest of its most recent transactions.`,
    },
    stats: {
        received: 'Received coins',
        spent: 'Spent',
        holds: 'Holds now',
        times: (one: boolean) => (one ? 'time' : 'times'),
    },
    keys: {
        toggle: 'What are these keys?',
        items: [
            {
                name: 'Private key',
                text: 'The secret that signs, and so spends, the coins. Whoever has it owns them. Never share it or type it into a website.',
            },
            {
                name: 'Public key',
                text: 'Made from the private key and safe to show. Anyone can use it to check a signature, but not to make one. Working back from it to the private key is what a big quantum computer could do.',
            },
            {
                name: 'Address',
                text: 'What you give out to receive coins. For most types it is a short hash of the public key, so the key itself stays off chain until the address spends.',
            },
        ],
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
        unused: 'Nobody has sent coins to it yet, so nothing sits behind that key.',
    },
    unknown: {
        headline: 'This is a SegWit version that has no rules yet.',
        detail: 'Nobody can say how its key will be used. Do not send coins to it.',
    },
    waiting: 'A spend from this address is waiting to confirm, which puts its key on chain now.',
    testnetNote:
        'This is a test network address. The answer comes from its type; only mainnet addresses can be checked on chain.',
    xpub: {
        headline: 'An extended public key shows every public key in a wallet.',
        detail: 'Keep it private. This page does not look it up.',
    },
    lightning: 'A Lightning invoice is not an address, so it has no key to check.',
    checking: 'Asking mempool.space…',
    readingHistory: 'Reading its transactions for the date…',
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
        onChainSince: (year: string) => `on chain since ${year}`,
        history: (count: string, all: boolean) => (all ? `All ${count} transactions` : `Last ${count} transactions`),
        spent: 'spent',
        received: 'received',
        sinceMark: 'key on chain',
        isKey: 'is the key',
        need: 'What a quantum computer would need',
        behind: 'Hidden behind the hash',
    },
    vault: {
        sceneLabel: 'The private key, the public key and the address, side by side. Pick one to see what it means.',
        close: 'Close',
        parts: {
            private: {
                label: 'Private key',
                body: [
                    'The secret that signs for the coins. It never goes on chain, in any kind of address.',
                    'A big enough quantum computer would try to work it out from the public key.',
                ],
            },
            public: {
                label: 'Public key',
                body: [
                    'Made from the private key, and checked against every signature.',
                    'The shutter is open when the key is on chain: in Taproot from the start, and in other kinds once the address has spent.',
                ],
            },
            address: {
                label: 'Address',
                body: [
                    'What you share to be paid, so it is out in the open.',
                    'Most kinds are a hash of the public key, which a quantum computer is not expected to undo. Taproot is the key itself.',
                ],
            },
        },
        now: {
            hidden: 'For this address: behind its hash, not on chain.',
            revealed: 'For this address: on chain, because it has spent.',
            shown: 'For this address: on chain, because the address is the key.',
            unknown: 'For this address: no rules yet for this kind.',
        },
    },
    captions: {
        hidden: 'The address is a hash of the public key. The key stays off chain until the address spends.',
        revealed: 'The address spent before, so its public key is on chain next to the hash.',
        shown: 'In Taproot the address is the public key itself, so the key is on chain from the start.',
        unknown: 'No rules yet for this kind of address, so the picture cannot say where its key stands.',
    },
    supply: {
        heading: 'All bitcoin',
        line: 'of all bitcoin has never shown its public key on chain. Only a hash of the key is there.',
        label: 'Issued bitcoin by whether its public key is on chain',
        parts: {
            hidden: 'Key never shown',
            type: 'Key shown by the address type: the earliest coins, bare multisig and Taproot',
            use: 'Key shown because the address has spent and still holds coins',
        },
        amount: (million: string, percent: string) => `${million} million BTC, ${percent}`,
        source: (date: string) =>
            `An estimate by Glassnode, published ${date}. Other counts differ by what they include.`,
        method: "Glassnode's method",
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
