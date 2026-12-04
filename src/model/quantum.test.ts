import { describe, expect, it } from 'vitest';
import type { ChainStats } from '../data/address.ts';
import { keyByType, keyCheck, keySince } from './quantum.ts';

const STATS: ChainStats = {
    balance: 0,
    received: 0,
    sent: 0,
    txCount: 0,
    receivedCount: 0,
    spentCount: 0,
    pendingTxCount: 0,
    pendingChange: 0,
};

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

describe('keySince', () => {
    const MOVES = [
        { time: 300, spent: false, received: true },
        { time: 200, spent: true, received: false },
        { time: 150, spent: true, received: true },
        { time: 100, spent: false, received: true },
    ];

    it('dates a revealed key from the first spend, and Taproot from its first coins', () => {
        expect(keySince('revealed', { moves: MOVES, complete: true })).toEqual({ time: 150, certainty: 'first' });
        expect(keySince('shown', { moves: MOVES, complete: true })).toEqual({ time: 100, certainty: 'first' });
    });

    it('says "at least" when only the newest part of the history was read', () => {
        expect(keySince('revealed', { moves: MOVES, complete: false })).toEqual({ time: 150, certainty: 'earliest' });
    });

    it('says "before" when a revealed key spent only before the transactions read', () => {
        const incoming = [
            { time: 900, spent: false, received: true },
            { time: 800, spent: false, received: true },
        ];
        expect(keySince('revealed', { moves: incoming, complete: false })).toEqual({ time: 800, certainty: 'before' });
    });

    it('has no date for a hidden key, an unread history or one with no spend', () => {
        expect(keySince('hidden', { moves: MOVES, complete: true })).toBeNull();
        expect(keySince('revealed', null)).toBeNull();
        expect(
            keySince('revealed', { moves: [{ time: 300, spent: false, received: true }], complete: true }),
        ).toBeNull();
    });
});
