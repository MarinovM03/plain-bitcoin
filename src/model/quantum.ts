import type { ChainStats } from '../data/address.ts';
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
