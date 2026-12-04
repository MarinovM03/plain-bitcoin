/**
 * Glassnode, "Measuring Bitcoin's Quantum-Exposed Supply", published 20 May 2026: issued bitcoin by whether the
 * public key of the coins is already on chain. Updated by hand when Glassnode publishes a new reading.
 */
export const QUANTUM_SUPPLY = {
    asOf: '2026-05-20',
    source: 'https://research.glassnode.com/measuring-bitcoins-quantum-exposed-supply/',
    parts: [
        { id: 'hidden', millionBtc: 13.99, percent: 69.8 },
        { id: 'type', millionBtc: 1.92, percent: 9.6 },
        { id: 'use', millionBtc: 4.12, percent: 20.6 },
    ],
} as const;

export type QuantumSupplyPart = (typeof QUANTUM_SUPPLY.parts)[number]['id'];

export const HIDDEN_PERCENT = QUANTUM_SUPPLY.parts[0].percent;
