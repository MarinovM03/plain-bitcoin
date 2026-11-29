import { describe, expect, it } from 'vitest';
import { blockFacts, MAX_BLOCK_WEIGHT } from './block.ts';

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
