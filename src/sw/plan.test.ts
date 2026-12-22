import { describe, expect, it } from 'vitest';
import { isAsset, isImmutable, keepable, pageAddresses, pageKey, precacheFiles, staleCaches } from './plan.ts';

describe('precacheFiles', () => {
    it('keeps the app, fonts and icons and leaves out the 3D, link previews, the worker and host files', () => {
        expect(
            precacheFiles([
                'index.html',
                'miner/index.html',
                'assets/index-abc.js',
                'assets/index-abc.css',
                'assets/tool-block-abc.js',
                'assets/hero-abc.js',
                'assets/hero-scene-wall-abc.js',
                'fonts/ibm-plex-mono-500.woff2',
                'icons/icon-192.png',
                'manifest.webmanifest',
                'favicon.svg',
                'og/block.png',
                '.well-known/security.txt',
                'og.png',
                'sw.js',
                '_headers',
                'robots.txt',
                'assets\\words-abc.js',
            ]),
        ).toEqual([
            '/assets/index-abc.css',
            '/assets/index-abc.js',
            '/assets/tool-block-abc.js',
            '/assets/words-abc.js',
            '/favicon.svg',
            '/fonts/ibm-plex-mono-500.woff2',
            '/icons/icon-192.png',
            '/manifest.webmanifest',
        ]);
    });
});

describe('pageKey', () => {
    const pages = pageAddresses(['miner', 'block']);

    it('finds a page with or without a trailing slash, and home', () => {
        expect(pages).toEqual(['/', '/miner', '/block']);
        expect(pageKey('/', pages)).toBe('/');
        expect(pageKey('/miner', pages)).toBe('/miner');
        expect(pageKey('/block/', pages)).toBe('/block');
    });

    it('is null for anything that is not a page', () => {
        expect(pageKey('/nope', pages)).toBeNull();
        expect(pageKey('/assets/index-abc.js', pages)).toBeNull();
        expect(pageKey('/miner/extra', pages)).toBeNull();
    });
});

describe('isImmutable and staleCaches', () => {
    it('keeps only hashed code, styles and fonts as they load', () => {
        expect(isImmutable('/assets/hero-abc.js')).toBe(true);
        expect(isImmutable('/fonts/a.woff2')).toBe(true);
        expect(isImmutable('/og/block.png')).toBe(false);
        expect(isImmutable('/sw.js')).toBe(false);
    });

    it('clears every older cache of this site and nothing else', () => {
        expect(staleCaches(['plain-bitcoin-a', 'plain-bitcoin-b', 'other-app'], 'plain-bitcoin-b')).toEqual([
            'plain-bitcoin-a',
        ]);
    });
});

describe('isAsset', () => {
    const answer = (type: string, status = 200) => new Response('', { status, headers: { 'content-type': type } });

    it('refuses the home page a host sends in place of a file it no longer has', () => {
        expect(isAsset(answer('text/html; charset=utf-8'))).toBe(false);
        expect(isAsset(answer('text/javascript', 404))).toBe(false);
        expect(isAsset(answer('text/javascript'))).toBe(true);
        expect(isAsset(answer('font/woff2'))).toBe(true);
    });
});

describe('keepable', () => {
    const ORIGIN = 'https://plainbitcoin.org';

    it('takes only the hashed files of this site from what a page says it loaded', () => {
        expect(
            keepable(
                [
                    `${ORIGIN}/assets/hero-abc.js`,
                    `${ORIGIN}/assets/hero-abc.js`,
                    `${ORIGIN}/fonts/a.woff2`,
                    `${ORIGIN}/og/block.png`,
                    `${ORIGIN}/assets/x.js?v=1`,
                    'https://mempool.space/api/blocks/tip/height',
                    'not a url',
                    42,
                ],
                ORIGIN,
            ),
        ).toEqual(['/assets/hero-abc.js', '/fonts/a.woff2']);
    });

    it('ignores anything that is not a list, and a list too long to trust', () => {
        expect(keepable({ keep: [] }, ORIGIN)).toEqual([]);
        expect(keepable(null, ORIGIN)).toEqual([]);
        const many = Array.from({ length: 500 }, (_, i) => `${ORIGIN}/assets/f${i}.js`);
        expect(keepable(many, ORIGIN)).toHaveLength(200);
    });
});
