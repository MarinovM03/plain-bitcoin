import { type Fetch, getText, TIMEOUT_MS } from './height.ts';

export const BLOCK_API = 'https://mempool.space/api/v1/block';
export const BLOCKS_API = 'https://mempool.space/api/v1/blocks';

/** What mempool.space adds to a block beyond the header: who found it and what it paid. Rates in sat/vB. */
export interface BlockExtras {
    height: number;
    hash: string;
    pool: string | null;
    /** New coins plus fees, in sats. */
    reward: number;
    fees: number;
    medianFee: number | null;
    /** The lowest, 10th, 25th, 50th, 75th and 90th percentile, and highest fee rate paid, ascending. */
    feeRange: readonly number[] | null;
}

function sats(value: unknown): number | null {
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function rate(value: unknown): number | null {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value < 1e7 ? value : null;
}

function range(value: unknown): readonly number[] | null {
    if (!Array.isArray(value) || value.length < 2 || value.length > 12) return null;
    const rates = value.map(rate);
    if (rates.some((entry) => entry === null)) return null;
    const sorted = rates as number[];
    return sorted.every((entry, i) => i === 0 || entry >= (sorted[i - 1] ?? 0)) ? sorted : null;
}

export function parseBlockExtras(json: unknown, hash: string): BlockExtras | null {
    if (typeof json !== 'object' || json === null) return null;
    const raw = json as Record<string, unknown>;
    if (raw.id !== hash) return null;
    const height = sats(raw.height);
    const extras = raw.extras;
    if (height === null || typeof extras !== 'object' || extras === null) return null;
    const { reward, totalFees, medianFee, feeRange, pool } = extras as Record<string, unknown>;
    const paid = sats(reward);
    const fees = sats(totalFees);
    if (paid === null || fees === null || fees > paid) return null;
    const name = typeof pool === 'object' && pool !== null ? (pool as { name?: unknown }).name : null;
    return {
        height,
        hash,
        pool: typeof name === 'string' && name.trim() !== '' && name.length <= 60 ? name.trim() : null,
        reward: paid,
        fees,
        medianFee: rate(medianFee),
        feeRange: range(feeRange),
    };
}

/** One block's pool and fees, by its hash. Only mempool.space reports them; Blockstream has no such call. */
export async function fetchBlockExtras(fetchImpl: Fetch, hash: string, timeoutMs = TIMEOUT_MS): Promise<BlockExtras> {
    if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error('Not a block hash');
    const extras = parseBlockExtras(JSON.parse(await getText(fetchImpl, `${BLOCK_API}/${hash}`, timeoutMs)), hash);
    if (!extras) throw new Error('Unexpected block from mempool.space');
    return extras;
}

/** Every block in a list answer whose extras can be trusted, each checked against its own hash. */
export function parseRecentExtras(json: unknown): BlockExtras[] {
    if (!Array.isArray(json)) return [];
    return json.slice(0, 30).flatMap((entry: unknown) => {
        const id = typeof entry === 'object' && entry !== null ? (entry as { id?: unknown }).id : null;
        if (typeof id !== 'string' || !/^[0-9a-f]{64}$/.test(id)) return [];
        const extras = parseBlockExtras(entry, id);
        return extras ? [extras] : [];
    });
}

/** The pool and fees of the blocks up to this height, newest first, in one request to mempool.space. */
export async function fetchRecentExtras(
    fetchImpl: Fetch,
    height: number,
    timeoutMs = TIMEOUT_MS,
): Promise<BlockExtras[]> {
    if (!Number.isSafeInteger(height) || height < 0) throw new Error('Not a block height');
    return parseRecentExtras(JSON.parse(await getText(fetchImpl, `${BLOCKS_API}/${height}`, timeoutMs)));
}
