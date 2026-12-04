import { describe, expect, it } from 'vitest';
import { sameOriginScript } from './trusted.ts';

describe('sameOriginScript', () => {
    const page = 'https://plainbitcoin.org/miner';

    it('resolves a script on the site to its full address', () => {
        expect(sameOriginScript('/sw.js', page)).toBe('https://plainbitcoin.org/sw.js');
        expect(sameOriginScript('/assets/worker-abc.js', page)).toBe('https://plainbitcoin.org/assets/worker-abc.js');
    });

    it('refuses a script from any other origin', () => {
        for (const url of [
            'https://evil.example/sw.js',
            '//evil.example/x.js',
            'data:text/javascript,1',
            'http://plainbitcoin.org/sw.js',
        ])
            expect(() => sameOriginScript(url, page)).toThrow(TypeError);
    });
});
