import { describe, expect, it } from 'vitest';
import { analyseAddress } from '../../model/address.ts';
import { EMPTY_TRAY, trayInput } from './tray-input.ts';

const SEGWIT = 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq';

describe('the letter tray', () => {
    it('lays out a checked address with each character in its part', async () => {
        const tray = trayInput(await analyseAddress(SEGWIT));
        expect(tray.state).toBe('valid');
        expect(tray.chars).toBe(SEGWIT);
        expect(tray.roles.slice(0, 4)).toEqual(['hrp', 'hrp', 'separator', 'version']);
        expect(tray.roles.slice(-6)).toEqual(Array(6).fill('checksum'));
    });

    it('marks a typo and a checksum that does not add up', async () => {
        const tray = trayInput(await analyseAddress(`${SEGWIT.slice(0, -1)}p`));
        expect(tray.state).toBe('invalid');
        expect(tray.checksumBad).toBe(true);
        expect(tray.suspect).toBe(SEGWIT.length - 1);
    });

    const madeUp = (prefix: string) => `${prefix}${'A1b2C3d4E5'.repeat(11).slice(0, 107)}`;
    it.each([
        ['a seed phrase', 'made up words for a plain test of the guard only here'],
        ['a private key', `L${'x'.repeat(51)}`],
        ['an extended private key', madeUp('xprv')],
        ['an extended public key', madeUp('xpub')],
        ['a Lightning invoice', 'lnbc2500u1pvjluezpp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypq'],
        ['nothing', ''],
    ])('never puts %s on the tiles', async (_, text) => {
        expect(trayInput(await analyseAddress(text))).toEqual(EMPTY_TRAY);
    });
});
