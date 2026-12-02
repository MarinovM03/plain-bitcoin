import { describe, expect, it } from 'vitest';
import type { ChainStats } from '../data/address.ts';
import { keyByType, keyCheck } from './quantum.ts';

const STATS: ChainStats = { balance: 0, received: 0, sent: 0, txCount: 0, pendingTxCount: 0, pendingChange: 0 };

describe('keyByType', () => {
    it('knows which types keep only a hash of the key on chain, and that Taproot shows the key', () => {
        for (const type of ['p2pkh', 'p2wpkh', 'p2sh', 'p2wsh'] as const) expect(keyByType(type)).toBe('hidden');
        expect(keyByType('p2tr')).toBe('shown');
        expect(keyByType('future')).toBe('unknown');
    });
});

describe('keyCheck', () => {
    it('answers from the type alone before the chain is read', () => {
        expect(keyCheck('p2wpkh', null)).toEqual({
            state: 'hidden',
            checked: false,
            exposed: null,
            balance: null,
            spendWaiting: false,
        });
        expect(keyCheck('p2tr', null).state).toBe('shown');
    });

    it('keeps a hashed key hidden while the address has never spent, whatever it holds', () => {
        const check = keyCheck('p2wpkh', { ...STATS, received: 50_000, balance: 50_000, txCount: 1 });
        expect(check).toMatchObject({ state: 'hidden', checked: true, exposed: 0, balance: 50_000 });
    });

    it('calls the key revealed once the address has spent, and counts what still sits behind it', () => {
        const stats = { ...STATS, received: 90_000, sent: 40_000, balance: 50_000, txCount: 3 };
        expect(keyCheck('p2pkh', stats)).toMatchObject({ state: 'revealed', exposed: 50_000 });
        expect(keyCheck('p2sh', { ...stats, sent: 90_000, balance: 0 })).toMatchObject({
            state: 'revealed',
            exposed: 0,
        });
    });

    it('counts everything in a Taproot address as behind a key on chain, spent or not', () => {
        expect(keyCheck('p2tr', { ...STATS, received: 7_000, balance: 7_000 })).toMatchObject({
            state: 'shown',
            exposed: 7_000,
        });
    });

    it('notices a spend waiting to confirm, which puts a hidden key on chain now', () => {
        const check = keyCheck('p2wpkh', {
            ...STATS,
            received: 10_000,
            balance: 10_000,
            pendingTxCount: 1,
            pendingChange: -10_000,
        });
        expect(check).toMatchObject({ state: 'hidden', spendWaiting: true });
        const incoming = keyCheck('p2wpkh', { ...STATS, pendingTxCount: 1, pendingChange: 5_000 });
        expect(incoming.spendWaiting).toBe(false);
    });

    it('never guesses for a SegWit version with no rules yet', () => {
        expect(keyCheck('future', { ...STATS, balance: 1 })).toMatchObject({ state: 'unknown', checked: false });
    });
});
