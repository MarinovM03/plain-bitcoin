import { describe, expect, it, vi } from 'vitest';
import {
    BLOCK_API,
    BLOCKS_API,
    fetchBlockExtras,
    fetchRecentExtras,
    parseBlockExtras,
    parseRecentExtras,
} from './block.ts';

const HASH = '000000000000000000014dafb2e415b03a91b8d814f84fc876cf8ec164bc25fd';

const ANSWER = {
    id: HASH,
    height: 978_114,
    tx_count: 3733,
    extras: {
        reward: 316_136_310,
        totalFees: 3_636_310,
        medianFee: 3,
        feeRange: [1.52, 2.0047, 2.082, 3.0116, 4, 5.0267, 140.73],
        pool: { id: 36, name: 'F2Pool', slug: 'f2pool' },
    },
};

describe('parseBlockExtras', () => {
    it('reads the pool, reward, fees and fee range', () => {
        expect(parseBlockExtras(ANSWER, HASH)).toEqual({
            height: 978_114,
            hash: HASH,
            pool: 'F2Pool',
            reward: 316_136_310,
            fees: 3_636_310,
            medianFee: 3,
            feeRange: [1.52, 2.0047, 2.082, 3.0116, 4, 5.0267, 140.73],
        });
    });

    it('rejects another block, a missing reward or fees above the reward', () => {
        expect(parseBlockExtras({ ...ANSWER, id: 'f'.repeat(64) }, HASH)).toBeNull();
        expect(parseBlockExtras({ ...ANSWER, extras: { ...ANSWER.extras, reward: undefined } }, HASH)).toBeNull();
        expect(parseBlockExtras({ ...ANSWER, extras: { ...ANSWER.extras, totalFees: 4e8 } }, HASH)).toBeNull();
        expect(parseBlockExtras({ ...ANSWER, extras: null }, HASH)).toBeNull();
        expect(parseBlockExtras('nope', HASH)).toBeNull();
    });

    it('leaves out a pool name or fee range it cannot trust, and keeps the rest', () => {
        const odd = parseBlockExtras(
            { ...ANSWER, extras: { ...ANSWER.extras, pool: { name: '' }, feeRange: [5, 2, 9], medianFee: -1 } },
            HASH,
        );
        expect(odd).toMatchObject({ pool: null, feeRange: null, medianFee: null, fees: 3_636_310 });
        expect(parseBlockExtras({ ...ANSWER, extras: { ...ANSWER.extras, pool: 'x'.repeat(80) } }, HASH)?.pool).toBe(
            null,
        );
    });
});

describe('fetchBlockExtras', () => {
    it('asks mempool.space for one block by its hash, without cookies or referrer', async () => {
        const fetch = vi.fn(async () => new Response(JSON.stringify(ANSWER)));
        await expect(fetchBlockExtras(fetch, HASH)).resolves.toMatchObject({ pool: 'F2Pool' });
        expect(fetch).toHaveBeenCalledWith(
            `${BLOCK_API}/${HASH}`,
            expect.objectContaining({ credentials: 'omit', referrerPolicy: 'no-referrer' }),
        );
    });

    it('never sends anything that is not a block hash', async () => {
        const fetch = vi.fn();
        await expect(fetchBlockExtras(fetch, '../address/bc1q')).rejects.toThrow();
        expect(fetch).not.toHaveBeenCalled();
    });

    it('fails on an error status or an answer it cannot read', async () => {
        await expect(fetchBlockExtras(async () => new Response('', { status: 503 }), HASH)).rejects.toThrow();
        await expect(fetchBlockExtras(async () => new Response('{}'), HASH)).rejects.toThrow();
    });
});

describe('fetchRecentExtras', () => {
    const OLDER = {
        ...ANSWER,
        id: `1${HASH.slice(1)}`,
        height: 978_113,
        extras: { ...ANSWER.extras, pool: { name: 'ViaBTC' } },
    };

    it('reads every block in the list, each by its own hash, and skips the ones it cannot trust', () => {
        const blocks = parseRecentExtras([ANSWER, OLDER, { ...ANSWER, id: 'nope' }, { id: HASH }, null]);
        expect(blocks.map((block) => [block.height, block.pool])).toEqual([
            [978_114, 'F2Pool'],
            [978_113, 'ViaBTC'],
        ]);
        expect(parseRecentExtras({ blocks: [] })).toEqual([]);
    });

    it('asks mempool.space once for the blocks up to a height, without cookies or referrer', async () => {
        const fetch = vi.fn(async () => new Response(JSON.stringify([ANSWER, OLDER])));
        await expect(fetchRecentExtras(fetch, 978_114)).resolves.toHaveLength(2);
        expect(fetch).toHaveBeenCalledWith(
            `${BLOCKS_API}/978114`,
            expect.objectContaining({ credentials: 'omit', referrerPolicy: 'no-referrer' }),
        );
    });

    it('never sends anything that is not a height', async () => {
        const fetch = vi.fn();
        await expect(fetchRecentExtras(fetch, Number.NaN)).rejects.toThrow();
        await expect(fetchRecentExtras(fetch, -1)).rejects.toThrow();
        expect(fetch).not.toHaveBeenCalled();
    });
});
