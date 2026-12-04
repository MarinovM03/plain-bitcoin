export const ADDRESS_API = { name: 'mempool.space', origin: 'https://mempool.space' } as const;

export const ADDRESS_TIMEOUT_MS = 8_000;

export interface ChainStats {
    balance: number;
    received: number;
    sent: number;
    txCount: number;
    /** How many times coins arrived at the address, and how many of those it has spent. */
    receivedCount: number;
    spentCount: number;
    pendingTxCount: number;
    pendingChange: number;
}

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

function count(value: unknown): number | null {
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function side(json: unknown) {
    if (typeof json !== 'object' || json === null) return null;
    const stats = json as Record<string, unknown>;
    const funded = count(stats.funded_txo_sum);
    const spent = count(stats.spent_txo_sum);
    const txs = count(stats.tx_count);
    const fundedCount = count(stats.funded_txo_count) ?? 0;
    const spentCount = count(stats.spent_txo_count) ?? 0;
    return funded === null || spent === null || txs === null ? null : { funded, spent, txs, fundedCount, spentCount };
}

export function parseChainStats(json: unknown): ChainStats | null {
    if (typeof json !== 'object' || json === null) return null;
    const body = json as Record<string, unknown>;
    const chain = side(body.chain_stats);
    const pending = side(body.mempool_stats);
    if (!chain || !pending || chain.spent > chain.funded) return null;
    return {
        balance: chain.funded - chain.spent,
        received: chain.funded,
        sent: chain.spent,
        txCount: chain.txs,
        receivedCount: chain.fundedCount,
        spentCount: chain.spentCount,
        pendingTxCount: pending.txs,
        pendingChange: pending.funded - pending.spent,
    };
}

export function explorerUrl(address: string): string {
    return `${ADDRESS_API.origin}/address/${encodeURIComponent(address)}`;
}

export async function fetchChainStats(
    fetchImpl: Fetch,
    address: string,
    signal: AbortSignal,
    timeoutMs = ADDRESS_TIMEOUT_MS,
): Promise<ChainStats> {
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal.addEventListener('abort', abort);
    const timer = setTimeout(abort, timeoutMs);
    try {
        const response = await fetchImpl(`${ADDRESS_API.origin}/api/address/${encodeURIComponent(address)}`, {
            signal: controller.signal,
            cache: 'no-store',
            credentials: 'omit',
            referrerPolicy: 'no-referrer',
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const stats = parseChainStats(await response.json());
        if (!stats) throw new Error('Unexpected answer');
        return stats;
    } finally {
        clearTimeout(timer);
        signal.removeEventListener('abort', abort);
    }
}

/** One confirmed transaction that touched an address: when, and which way the coins went. */
export interface AddressMove {
    /** Block time, in seconds since the epoch. */
    time: number;
    spent: boolean;
    received: boolean;
}

export interface AddressHistory {
    /** Newest first. */
    moves: AddressMove[];
    /** True when these are all of the address's confirmed transactions, so the oldest one is its first. */
    complete: boolean;
}

/** Esplora pages an address's confirmed transactions 25 at a time, newest first. */
export const HISTORY_PAGE = 25;

export function parseMoves(json: unknown, address: string): { moves: AddressMove[]; last: string | null } | null {
    if (!Array.isArray(json)) return null;
    const moves: AddressMove[] = [];
    let last: string | null = null;
    for (const entry of json as unknown[]) {
        if (typeof entry !== 'object' || entry === null) continue;
        const tx = entry as Record<string, unknown>;
        const status = tx.status as Record<string, unknown> | undefined;
        const time = count(status?.block_time);
        if (typeof tx.txid === 'string' && /^[0-9a-f]{64}$/.test(tx.txid)) last = tx.txid;
        if (status?.confirmed !== true || time === null) continue;
        const from = Array.isArray(tx.vin)
            ? (tx.vin as Record<string, unknown>[]).some(
                  (input) => (input?.prevout as Record<string, unknown> | undefined)?.scriptpubkey_address === address,
              )
            : false;
        const to = Array.isArray(tx.vout)
            ? (tx.vout as Record<string, unknown>[]).some((output) => output?.scriptpubkey_address === address)
            : false;
        moves.push({ time, spent: from, received: to });
    }
    return { moves, last };
}

/**
 * The address's most recent confirmed transactions, up to `pages` pages, newest first. Only the address already
 * sent with the balance lookup goes out again, on the same tap.
 */
export async function fetchAddressHistory(
    fetchImpl: Fetch,
    address: string,
    total: number,
    signal: AbortSignal,
    pages = 2,
    timeoutMs = ADDRESS_TIMEOUT_MS,
): Promise<AddressHistory> {
    const moves: AddressMove[] = [];
    let after: string | null = null;
    for (let page = 0; page < pages && moves.length < total; page++) {
        const controller = new AbortController();
        const abort = () => controller.abort();
        signal.addEventListener('abort', abort);
        const timer = setTimeout(abort, timeoutMs);
        try {
            const path = `/api/address/${encodeURIComponent(address)}/txs/chain${after ? `/${after}` : ''}`;
            const response = await fetchImpl(`${ADDRESS_API.origin}${path}`, {
                signal: controller.signal,
                cache: 'no-store',
                credentials: 'omit',
                referrerPolicy: 'no-referrer',
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const parsed = parseMoves(await response.json(), address);
            if (!parsed) throw new Error('Unexpected answer');
            moves.push(...parsed.moves);
            if (parsed.last === null || parsed.moves.length < HISTORY_PAGE) break;
            after = parsed.last;
        } finally {
            clearTimeout(timer);
            signal.removeEventListener('abort', abort);
        }
    }
    return { moves, complete: moves.length >= total };
}
