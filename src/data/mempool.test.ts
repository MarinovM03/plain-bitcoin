import { describe, expect, it, vi } from 'vitest';
import { fetchFees } from './mempool.ts';

const PRECISE = { fastestFee: 1, halfHourFee: 0.5, hourFee: 0.205, economyFee: 0.205, minimumFee: 0.162 };
const RECOMMENDED = { fastestFee: 1, halfHourFee: 1, hourFee: 1, economyFee: 1, minimumFee: 1 };

describe('fetchFees', () => {
    it('reads the precise rates in one request, so low ones are not rounded up', async () => {
        const fetch = vi.fn(async (_url: string) => new Response(JSON.stringify(PRECISE)));
        await expect(fetchFees(fetch)).resolves.toEqual({ next: 1, halfHour: 0.5, hour: 0.205, noRush: 0.205 });
        expect(fetch.mock.calls.map(([url]) => url)).toEqual(['https://mempool.space/api/v1/fees/precise']);
    });

    it.each([
        ['is gone', () => new Response('Not found', { status: 404 })],
        ['makes no sense', () => new Response('{}')],
    ])('takes the recommended rates when the precise answer %s', async (_why, precise) => {
        const fetch = vi.fn(async (url: string) =>
            url.endsWith('/precise') ? precise() : new Response(JSON.stringify(RECOMMENDED)),
        );
        await expect(fetchFees(fetch)).resolves.toEqual({ next: 1, halfHour: 1, hour: 1, noRush: 1 });
        expect(fetch).toHaveBeenCalledTimes(2);
    });

    it('asks once and fails when mempool.space cannot be reached', async () => {
        const fetch = vi.fn(async () => Promise.reject(new TypeError('offline')));
        await expect(fetchFees(fetch)).rejects.toThrow('offline');
        expect(fetch).toHaveBeenCalledTimes(1);
    });
});
