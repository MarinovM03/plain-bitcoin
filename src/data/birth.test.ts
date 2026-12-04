import { describe, expect, it, vi } from 'vitest';
import { fetchBirthBlock, NoBlockYet, parseBlockAtTime, parseBlockEntry, parseCoinbaseScript } from './birth.ts';

const HASH = `${'0'.repeat(16)}14f8d8773d458f5a2decb8293043fa72cda035e583f14ce7`;
const TXID = 'a'.repeat(64);
const ENTRY = {
    id: HASH,
    height: 356002,
    timestamp: 1431389109,
    tx_count: 419,
    extras: { reward: 2506281456, pool: { id: 22, name: 'Eligius' } },
};
const COINBASE = {
    vin: [{ is_coinbase: true, scriptsig: `03a26e05${'07'}${Buffer.from('Eligius').toString('hex')}` }],
};

function fakeFetch(answers: Record<string, unknown>) {
    const calls: string[] = [];
    const fetch = vi.fn(async (url: string) => {
        calls.push(url);
        const path = url.replace('https://mempool.space', '');
        if (!(path in answers)) return new Response('', { status: 404 });
        const body = answers[path];
        return new Response(typeof body === 'string' ? body : JSON.stringify(body));
    });
    return { fetch, calls };
}

describe('parsers', () => {
    it('reads the height at a moment, one block from a list, and a coinbase script', () => {
        expect(parseBlockAtTime({ height: 356001, hash: HASH })).toBe(356001);
        expect(parseBlockAtTime({ height: -1 })).toBeNull();
        expect(parseBlockEntry([{ ...ENTRY, height: 356003 }, ENTRY], 356002)).toEqual({
            height: 356002,
            hash: HASH,
            time: 1431389109,
            txCount: 419,
            pool: 'Eligius',
            reward: 2506281456,
        });
        expect(parseBlockEntry([ENTRY], 356003)).toBeNull();
        expect(parseBlockEntry([{ ...ENTRY, id: 'nope' }], 356002)).toBeNull();
        expect(parseBlockEntry([{ ...ENTRY, extras: { pool: { name: 'Unknown' } } }], 356002)?.pool).toBeNull();
        expect(parseCoinbaseScript(COINBASE)).toMatch(/^03a26e05/);
        expect(parseCoinbaseScript({ vin: [{ is_coinbase: false, scriptsig: '00' }] })).toBeNull();
    });
});

describe('fetchBirthBlock', () => {
    it('finds the block after the last one before midnight, with its miner words, sending only the moment', async () => {
        const { fetch, calls } = fakeFetch({
            '/api/v1/mining/blocks/timestamp/1431388799': { height: 356001 },
            '/api/v1/blocks/356002': [ENTRY],
            [`/api/block/${HASH}/txid/0`]: TXID,
            [`/api/tx/${TXID}`]: COINBASE,
        });
        await expect(fetchBirthBlock(fetch, '2015-05-12')).resolves.toMatchObject({
            height: 356002,
            pool: 'Eligius',
            message: 'Eligius',
        });
        expect(calls[0]).toBe('https://mempool.space/api/v1/mining/blocks/timestamp/1431388799');
        expect(fetch).toHaveBeenCalledWith(
            expect.any(String),
            expect.objectContaining({ credentials: 'omit', referrerPolicy: 'no-referrer' }),
        );
    });

    it('goes straight to block 0 on or before Bitcoin’s first day', async () => {
        const { fetch, calls } = fakeFetch({ '/api/v1/blocks/0': [{ ...ENTRY, height: 0 }] });
        await expect(fetchBirthBlock(fetch, '1990-06-01')).resolves.toMatchObject({ height: 0, message: null });
        expect(calls[0]).toBe('https://mempool.space/api/v1/blocks/0');
    });

    it('says there is no block yet when the chain has not reached that day', async () => {
        const { fetch } = fakeFetch({
            '/api/v1/mining/blocks/timestamp/1431388799': { height: 356001 },
            '/api/v1/blocks/356002': [{ ...ENTRY, height: 356001 }],
        });
        await expect(fetchBirthBlock(fetch, '2015-05-12')).rejects.toBeInstanceOf(NoBlockYet);
    });

    it('fails on a network error instead of calling it no block, and refuses a day that does not exist', async () => {
        const { fetch } = fakeFetch({ '/api/v1/mining/blocks/timestamp/1431388799': { height: 356001 } });
        const error = await fetchBirthBlock(fetch, '2015-05-12').catch((reason: unknown) => reason);
        expect(error).toBeInstanceOf(Error);
        expect(error).not.toBeInstanceOf(NoBlockYet);
        await expect(fetchBirthBlock(fetch, '2015-02-30')).rejects.toThrow('Not a day');
    });
});
