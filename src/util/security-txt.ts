import { SHARE } from '../ui/copy.ts';

/** RFC 9116 wants an expiry less than a year away, so every build writes a fresh one. */
const VALID_DAYS = 360;

export function securityTxt(siteUrl: string, now: Date): string {
    const expires = new Date(now.getTime() + VALID_DAYS * 86_400_000);
    expires.setUTCHours(0, 0, 0, 0);
    return [
        `Contact: https://x.com/${SHARE.handle.replace(/^@/, '')}`,
        `Expires: ${expires.toISOString().replace('.000Z', 'Z')}`,
        'Preferred-Languages: en',
        `Canonical: ${siteUrl}.well-known/security.txt`,
        '',
    ].join('\n');
}
