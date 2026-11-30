import { subsidy } from './supply.ts';

/** The consensus limit on a block's weight (BIP 141). */
export const MAX_BLOCK_WEIGHT = 4_000_000;

export interface BlockHeader {
    height: number;
    time: number | null;
    txCount: number | null;
    size: number | null;
    weight: number | null;
}

export interface BlockDetail {
    height: number;
    pool: string | null;
    fees: number;
    medianFee: number | null;
    feeRange: readonly number[] | null;
}

export interface BlockFacts {
    height: number;
    /** Seconds since the epoch, as the miner wrote it. */
    time: number | null;
    txCount: number | null;
    size: number | null;
    /** Share of the weight limit used, 0 to 1. */
    fullness: number | null;
    /** New coins this block was allowed to create, in sats. */
    newCoins: number;
    pool: string | null;
    /** Fees, the reward and the fee share are null until a source that reports fees has answered. */
    fees: number | null;
    reward: number | null;
    feeShare: number | null;
    medianFee: number | null;
    feeRange: readonly number[] | null;
}

export function blockFacts(header: BlockHeader, detail: BlockDetail | null): BlockFacts {
    const newCoins = subsidy(header.height);
    const own = detail?.height === header.height ? detail : null;
    const reward = own ? newCoins + own.fees : null;
    return {
        height: header.height,
        time: header.time,
        txCount: header.txCount,
        size: header.size,
        fullness: header.weight === null ? null : Math.min(1, header.weight / MAX_BLOCK_WEIGHT),
        newCoins,
        pool: own?.pool ?? null,
        fees: own?.fees ?? null,
        reward,
        feeShare: own && reward ? own.fees / reward : null,
        medianFee: own?.medianFee ?? null,
        feeRange: own?.feeRange ?? null,
    };
}

/** mempool.space reports the fee rates at these points of a block's transactions, ranked by rate. */
const PERCENTILES = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1] as const;

/** Past this many squares one square stands for several transactions, so a busy block still draws as cells. */
export const MAX_SQUARES = 4096;

export interface FeeBand {
    /** Lowest and highest rate in the band, sat/vB. */
    low: number;
    high: number;
    /** Share of the block's transactions in the band, 0 to 1. */
    share: number;
}

/** The six bands between the reported percentiles, lowest rate first; null unless all seven points came. */
export function feeBands(range: readonly number[] | null): FeeBand[] | null {
    if (!range || range.length !== PERCENTILES.length) return null;
    return PERCENTILES.slice(1).map((to, i) => ({
        low: range[i] ?? 0,
        high: range[i + 1] ?? 0,
        share: to - (PERCENTILES[i] ?? 0),
    }));
}

export function squaresFor(txCount: number): { per: number; squares: number } {
    if (!Number.isSafeInteger(txCount) || txCount <= 0) return { per: 1, squares: 0 };
    const per = Math.ceil(txCount / MAX_SQUARES);
    return { per, squares: Math.ceil(txCount / per) };
}

/** Squares per band, lowest rate first, rounded on the running total so they always add up to every square. */
export function bandSquares(squares: number, bands: readonly FeeBand[]): number[] {
    let total = 0;
    let before = 0;
    return bands.map((band) => {
        total += band.share;
        const upTo = Math.min(squares, Math.round(total * squares));
        const count = upTo - before;
        before = upTo;
        return count;
    });
}
