import type { CrateInput } from '../hero/bus.ts';
import { type BlockFacts, bandSquares, feeBands, squaresFor } from '../model/block.ts';

/** A block as the numbers its crate is drawn from; empty before one is known. */
export function crateInput(facts: BlockFacts | null): CrateInput {
    if (!facts) return { height: 0, cubes: 0, bands: null, newCoins: 0, fees: null };
    const { squares } = squaresFor(facts.txCount ?? 0);
    const bands = feeBands(facts.feeRange);
    return {
        height: facts.height,
        cubes: squares,
        bands: bands ? bandSquares(squares, bands) : null,
        newCoins: facts.newCoins,
        fees: facts.fees,
    };
}
