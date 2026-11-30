import { describe, expect, it } from 'vitest';
import { bandSquares, blockFacts, feeBands, MAX_BLOCK_WEIGHT, MAX_SQUARES, squaresFor } from './block.ts';

const HEADER = { height: 978_114, time: 1_795_987_118, txCount: 3733, size: 1_398_885, weight: 3_993_927 };
const DETAIL = { height: 978_114, pool: 'F2Pool', fees: 3_636_310, medianFee: 3, feeRange: [1.5, 3, 140] };

describe('blockFacts', () => {
    it('splits the reward into new coins and fees', () => {
        const facts = blockFacts(HEADER, DETAIL);
        expect(facts.newCoins).toBe(312_500_000);
        expect(facts.fees).toBe(3_636_310);
        expect(facts.reward).toBe(316_136_310);
        expect(facts.feeShare).toBeCloseTo(3_636_310 / 316_136_310, 10);
        expect(facts.pool).toBe('F2Pool');
        expect(facts.fullness).toBeCloseTo(3_993_927 / MAX_BLOCK_WEIGHT, 10);
    });

    it('knows the new coins from the height alone when no fees have arrived', () => {
        const facts = blockFacts(HEADER, null);
        expect(facts).toMatchObject({ newCoins: 312_500_000, fees: null, reward: null, feeShare: null, pool: null });
    });

    it('ignores details that belong to another block', () => {
        expect(blockFacts(HEADER, { ...DETAIL, height: 978_113 }).fees).toBeNull();
    });

    it('uses the reward of the right era', () => {
        expect(blockFacts({ ...HEADER, height: 839_999 }, null).newCoins).toBe(625_000_000);
        expect(blockFacts({ ...HEADER, height: 1_050_000 }, null).newCoins).toBe(156_250_000);
    });

    it('leaves what the header left out as unknown', () => {
        expect(
            blockFacts({ height: 978_114, time: null, txCount: null, size: null, weight: null }, null),
        ).toMatchObject({
            time: null,
            txCount: null,
            fullness: null,
        });
    });
});

describe('fee bands and squares', () => {
    const RANGE = [1.01, 1.2, 1.76, 2.29, 3.48, 5.02, 474.93];

    it('turns the seven reported points into six bands of known shares', () => {
        const bands = feeBands(RANGE);
        expect(bands?.map((band) => band.share)).toEqual(
            [0.1, 0.15, 0.25, 0.25, 0.15, 0.1].map((x) => expect.closeTo(x, 10)),
        );
        expect(bands?.[0]).toMatchObject({ low: 1.01, high: 1.2 });
        expect(bands?.at(-1)).toMatchObject({ low: 5.02, high: 474.93 });
    });

    it('draws no bands from a range of another shape', () => {
        expect(feeBands(null)).toBeNull();
        expect(feeBands([1, 2, 3])).toBeNull();
    });

    it('gives one square per transaction until a block is very busy', () => {
        expect(squaresFor(3502)).toEqual({ per: 1, squares: 3502 });
        expect(squaresFor(MAX_SQUARES)).toEqual({ per: 1, squares: MAX_SQUARES });
        expect(squaresFor(7002)).toEqual({ per: 2, squares: 3501 });
        expect(squaresFor(0)).toEqual({ per: 1, squares: 0 });
    });

    it('splits the squares by band and never loses one to rounding', () => {
        const bands = feeBands(RANGE) ?? [];
        for (const squares of [1, 7, 297, 3502, 4096]) {
            const counts = bandSquares(squares, bands);
            expect(counts.reduce((sum, count) => sum + count, 0)).toBe(squares);
            expect(counts.every((count) => count >= 0)).toBe(true);
        }
        expect(bandSquares(100, bands)).toEqual([10, 15, 25, 25, 15, 10]);
    });
});
