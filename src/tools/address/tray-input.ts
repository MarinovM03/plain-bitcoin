import type { CharRole } from '../../gauges/types.ts';
import type { TrayInput } from '../../hero/bus.ts';
import type { Address, Analysis, InvalidAddress } from '../../model/address.ts';

export const EMPTY_TRAY: TrayInput = { chars: '', roles: [], state: 'empty', suspect: null, checksumBad: false };

export function charRoles(analysis: Address | InvalidAddress): CharRole[] {
    const roles: CharRole[] = Array.from({ length: analysis.text.length }, () => 'unknown');
    for (const part of analysis.parts) roles.fill(part.role, part.start, part.end);
    return roles;
}

/** Only text that reads as an address reaches the tiles; a seed, a key or anything else leaves the tray empty. */
export function trayInput(analysis: Analysis): TrayInput {
    if (analysis.kind === 'address')
        return { ...EMPTY_TRAY, chars: analysis.text, roles: charRoles(analysis), state: 'valid' };
    if (analysis.kind === 'invalid')
        return {
            chars: analysis.text,
            roles: charRoles(analysis),
            state: 'invalid',
            suspect: analysis.suspect,
            checksumBad: analysis.reason === 'checksum',
        };
    return EMPTY_TRAY;
}
