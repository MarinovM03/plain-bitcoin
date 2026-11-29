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
