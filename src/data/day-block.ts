import { coinbaseText, dayStart, GENESIS_DAY } from '../model/day-block.ts';
import { type Fetch, getText, TIMEOUT_MS } from './height.ts';

export const DAY_BLOCK_ORIGIN = 'https://mempool.space';

export interface DayBlock {
    height: number;
    hash: string;
    /** Seconds since the epoch, as the miner wrote it. */
    time: number;
    txCount: number | null;
    pool: string | null;
    /** What the miner was paid, new coins and fees, in sats; null when not reported. */
    reward: number | null;
    message: string | null;
}

/** The chain has no block yet on or after the day asked for: the tip came before it. */
export class NoBlockYet extends Error {}

const HASH = /^[0-9a-f]{64}$/;

function whole(value: unknown): number | null {
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/** The last block at or before a moment, from `/api/v1/mining/blocks/timestamp/{t}`. */
export function parseBlockAtTime(json: unknown): number | null {
    if (typeof json !== 'object' || json === null) return null;
    return whole((json as { height?: unknown }).height);
}

/** One block from a `/api/v1/blocks/{height}` list, checked against the height asked for. */
export function parseBlockEntry(json: unknown, height: number): Omit<DayBlock, 'message'> | null {
    if (!Array.isArray(json)) return null;
    const entry = json.find(
        (item: unknown) =>
            typeof item === 'object' && item !== null && (item as { height?: unknown }).height === height,
    ) as Record<string, unknown> | undefined;
    if (!entry) return null;
    const time = whole(entry.timestamp);
    if (typeof entry.id !== 'string' || !HASH.test(entry.id) || time === null) return null;
    const extras =
        typeof entry.extras === 'object' && entry.extras !== null ? (entry.extras as Record<string, unknown>) : {};
    const poolName =
        typeof extras.pool === 'object' && extras.pool !== null ? (extras.pool as { name?: unknown }).name : null;
    const pool =
        typeof poolName === 'string' && poolName.trim() !== '' && poolName !== 'Unknown' && poolName.length <= 60
            ? poolName.trim()
            : null;
    return { height, hash: entry.id, time, txCount: whole(entry.tx_count), pool, reward: whole(extras.reward) };
}

export function parseCoinbaseScript(json: unknown): string | null {
    if (typeof json !== 'object' || json === null) return null;
    const vin = (json as { vin?: unknown }).vin;
    const first = Array.isArray(vin) ? vin[0] : null;
    if (typeof first !== 'object' || first === null) return null;
    const { is_coinbase: coinbase, scriptsig } = first as Record<string, unknown>;
    return coinbase === true && typeof scriptsig === 'string' && scriptsig.length <= 400 ? scriptsig : null;
}

async function json(fetchImpl: Fetch, path: string, timeoutMs: number): Promise<unknown> {
    return JSON.parse(await getText(fetchImpl, `${DAY_BLOCK_ORIGIN}${path}`, timeoutMs));
}

async function message(fetchImpl: Fetch, hash: string, timeoutMs: number): Promise<string | null> {
    try {
        const txid = (await getText(fetchImpl, `${DAY_BLOCK_ORIGIN}/api/block/${hash}/txid/0`, timeoutMs)).trim();
        if (!HASH.test(txid)) return null;
        const script = parseCoinbaseScript(await json(fetchImpl, `/api/tx/${txid}`, timeoutMs));
        return script === null ? null : coinbaseText(script);
    } catch {
        return null;
    }
}

/**
 * The first block of a UTC day: the one after the last block before that midnight. On or before Bitcoin's first day
 * it is block 0. Only the day is sent, as a moment in time; the miner's words come from the block's first transaction.
 */
export async function fetchDayBlock(fetchImpl: Fetch, day: string, timeoutMs = TIMEOUT_MS): Promise<DayBlock> {
    const start = dayStart(day);
    if (start === null) throw new Error('Not a day');
    let height = 0;
    if (day > GENESIS_DAY) {
        const before = parseBlockAtTime(
            await json(fetchImpl, `/api/v1/mining/blocks/timestamp/${start - 1}`, timeoutMs),
        );
        if (before === null) throw new Error('Unexpected answer');
        height = before + 1;
    }
    const block = parseBlockEntry(await json(fetchImpl, `/api/v1/blocks/${height}`, timeoutMs), height);
    if (!block) throw new NoBlockYet();
    return { ...block, message: await message(fetchImpl, block.hash, timeoutMs) };
}
