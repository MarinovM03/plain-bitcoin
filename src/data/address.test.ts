import { describe, expect, it, vi } from 'vitest';
import {
    explorerUrl,
    fetchAddressHistory,
    fetchChainStats,
    HISTORY_PAGE,
    parseChainStats,
    parseMoves,
} from './address.ts';

const ANSWER = {
    address: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
    chain_stats: { funded_txo_count: 3, funded_txo_sum: 7_000, spent_txo_count: 1, spent_txo_sum: 2_000, tx_count: 4 },
    mempool_stats: { funded_txo_count: 0, funded_txo_sum: 0, spent_txo_count: 1, spent_txo_sum: 500, tx_count: 1 },
};

describe('parseChainStats', () => {
    it('reads balance, totals and waiting transactions in sats', () => {
        expect(parseChainStats(ANSWER)).toEqual({
            balance: 5_000,
            received: 7_000,
            sent: 2_000,
            txCount: 4,
            receivedCount: 3,
            spentCount: 1,
            pendingTxCount: 1,
            pendingChange: -500,
        });
    });

    it('refuses answers that are missing fields or do not add up', () => {
        expect(parseChainStats(null)).toBeNull();
        expect(parseChainStats({ chain_stats: ANSWER.chain_stats })).toBeNull();
        expect(parseChainStats({ ...ANSWER, chain_stats: { ...ANSWER.chain_stats, funded_txo_sum: 1.5 } })).toBeNull();
        expect(parseChainStats({ ...ANSWER, chain_stats: { ...ANSWER.chain_stats, spent_txo_sum: 9_000 } })).toBeNull();
    });
});

describe('fetchChainStats', () => {
    it('asks mempool.space once, without credentials or referrer', async () => {
        const fetchImpl = vi.fn(async () => new Response(JSON.stringify(ANSWER)));
        const stats = await fetchChainStats(fetchImpl, ANSWER.address, new AbortController().signal);
        expect(stats.balance).toBe(5_000);
        expect(fetchImpl).toHaveBeenCalledOnce();
        expect(fetchImpl).toHaveBeenCalledWith(
            `https://mempool.space/api/address/${ANSWER.address}`,
            expect.objectContaining({ credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' }),
        );
    });

    it('fails on an error status or a strange answer', async () => {
        const signal = new AbortController().signal;
        await expect(fetchChainStats(async () => new Response('', { status: 429 }), 'x', signal)).rejects.toThrow();
        await expect(fetchChainStats(async () => new Response('{}'), 'x', signal)).rejects.toThrow();
    });

    it('stops when the page moves on', async () => {
        const controller = new AbortController();
        const fetchImpl = (_url: string, init?: RequestInit) =>
            new Promise<Response>((_resolve, reject) => {
                init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
            });
        const pending = fetchChainStats(fetchImpl, 'x', controller.signal);
        controller.abort();
        await expect(pending).rejects.toThrow('Aborted');
    });
});

const ME = 'bc1qme';
const tx = (n: number, time: number | null, from: boolean, to: boolean) => ({
    txid: n.toString(16).padStart(64, '0'),
    status: time === null ? { confirmed: false } : { confirmed: true, block_time: time },
    vin: [{ prevout: { scriptpubkey_address: from ? ME : 'bc1qsomeoneelse' } }],
    vout: [{ scriptpubkey_address: to ? ME : 'bc1qsomeoneelse' }],
});

describe('parseMoves', () => {
    it('reads each confirmed transaction as a spend, a receipt or both, and remembers the last id', () => {
        const parsed = parseMoves([tx(3, 300, true, true), tx(2, 200, false, true), tx(1, null, true, false)], ME);
        expect(parsed?.moves).toEqual([
            { time: 300, spent: true, received: true },
            { time: 200, spent: false, received: true },
        ]);
        expect(parsed?.last).toBe(tx(1, null, true, false).txid);
    });

    it('refuses an answer that is not a list, and skips entries it cannot read', () => {
        expect(parseMoves({}, ME)).toBeNull();
        expect(parseMoves([null, 'x', { status: { confirmed: true, block_time: -1 } }], ME)).toEqual({
            moves: [],
            last: null,
        });
    });
});

describe('fetchAddressHistory', () => {
    const page = (start: number, size: number) =>
        Array.from({ length: size }, (_, i) => tx(start - i, 10_000 - (start - i), i % 2 === 0, true));

    it('follows a full page with the next one, from the last id read, and calls a short history complete', async () => {
        const urls: string[] = [];
        const fetchImpl = vi.fn(async (url: string) => {
            urls.push(url);
            return new Response(JSON.stringify(urls.length === 1 ? page(100, HISTORY_PAGE) : page(75, 5)));
        });
        const history = await fetchAddressHistory(fetchImpl, ME, 30, new AbortController().signal);
        expect(history.moves).toHaveLength(30);
        expect(history.complete).toBe(true);
        expect(urls).toEqual([
            `https://mempool.space/api/address/${ME}/txs/chain`,
            `https://mempool.space/api/address/${ME}/txs/chain/${tx(76, null, false, false).txid}`,
        ]);
    });

    it('stops after two pages and says the history is only the newest part', async () => {
        const fetchImpl = vi.fn(async () => new Response(JSON.stringify(page(500, HISTORY_PAGE))));
        const history = await fetchAddressHistory(fetchImpl, ME, 5_000, new AbortController().signal);
        expect(fetchImpl).toHaveBeenCalledTimes(2);
        expect(history.moves).toHaveLength(HISTORY_PAGE * 2);
        expect(history.complete).toBe(false);
    });

    it('fails on an error status or a strange answer', async () => {
        const signal = new AbortController().signal;
        await expect(
            fetchAddressHistory(async () => new Response('', { status: 429 }), ME, 3, signal),
        ).rejects.toThrow();
        await expect(fetchAddressHistory(async () => new Response('{}'), ME, 3, signal)).rejects.toThrow();
    });
});

describe('explorerUrl', () => {
    it('links to the address page on mempool.space', () => {
        expect(explorerUrl('bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4')).toBe(
            'https://mempool.space/address/bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4',
        );
    });
});
