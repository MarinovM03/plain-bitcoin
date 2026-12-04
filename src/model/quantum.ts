import type { AddressHistory, ChainStats } from '../data/address.ts';
import type { AddressType } from './address.ts';

/**
 * Where an address's public key stands. `hidden`: only a hash of it is on chain. `shown`: the address is the key
 * (Taproot). `revealed`: the key went on chain when the address spent. `unknown`: a type with no rules yet.
 */
export type KeyState = 'hidden' | 'shown' | 'revealed' | 'unknown';

export interface KeyCheck {
    state: KeyState;
    /** Whether the chain was read; without it the answer comes from the address type alone. */
    checked: boolean;
    /** Sats sitting behind a key that is on chain; null before the chain is read. */
    exposed: number | null;
    balance: number | null;
    /** A spend from the address is waiting to confirm, which puts the key on chain now. */
    spendWaiting: boolean;
}

/** Types that put only a hash of the key (or script) in the address. */
const HASHED: ReadonlySet<AddressType> = new Set(['p2pkh', 'p2wpkh', 'p2sh', 'p2wsh']);

export function keyByType(type: AddressType): KeyState {
    if (HASHED.has(type)) return 'hidden';
    return type === 'p2tr' ? 'shown' : 'unknown';
}

export function keyCheck(type: AddressType, stats: ChainStats | null): KeyCheck {
    const byType = keyByType(type);
    if (!stats || byType === 'unknown') {
        return { state: byType, checked: false, exposed: null, balance: null, spendWaiting: false };
    }
    const state: KeyState = byType === 'hidden' && stats.sent > 0 ? 'revealed' : byType;
    return {
        state,
        checked: true,
        exposed: state === 'hidden' ? 0 : stats.balance,
        balance: stats.balance,
        spendWaiting: stats.pendingTxCount > 0 && stats.pendingChange < 0,
    };
}

export interface KeySince {
    /** Seconds since the epoch. */
    time: number;
    /**
     * `first`: the whole history was read, so this is when it happened. `earliest`: the oldest such move among the
     * newest transactions read; it may have happened before. `before`: none of those moves was read, so it happened
     * before this, the oldest transaction read.
     */
    certainty: 'first' | 'earliest' | 'before';
}

/**
 * When the key went on chain: for a revealed key, the address's first spend; for Taproot, its first coins, since the
 * address is the key. Null when the key is not on chain or nothing was read.
 */
export function keySince(state: KeyState, history: AddressHistory | null): KeySince | null {
    if (!history || (state !== 'revealed' && state !== 'shown')) return null;
    const oldest = (moves: readonly { time: number }[]) =>
        moves.reduce<number | null>((first, move) => (first === null || move.time < first ? move.time : first), null);
    const relevant = oldest(
        history.moves.filter((move) => (state === 'revealed' ? move.spent : move.received || move.spent)),
    );
    if (relevant !== null) return { time: relevant, certainty: history.complete ? 'first' : 'earliest' };
    const read = oldest(history.moves);
    return read !== null && !history.complete ? { time: read, certainty: 'before' } : null;
}
