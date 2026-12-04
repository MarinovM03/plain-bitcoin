import { describe, expect, it } from 'vitest';
import { securityTxt } from './security-txt.ts';

describe('securityTxt', () => {
    it('names the contact, a canonical address and an expiry under a year away', () => {
        const text = securityTxt('https://plainbitcoin.org/', new Date('2026-12-04T21:30:00Z'));
        expect(text).toBe(
            [
                'Contact: https://x.com/PlainBTC',
                'Expires: 2027-11-29T00:00:00Z',
                'Preferred-Languages: en',
                'Canonical: https://plainbitcoin.org/.well-known/security.txt',
                '',
            ].join('\n'),
        );
    });
});
