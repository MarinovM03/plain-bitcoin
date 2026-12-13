import { describe, expect, it } from 'vitest';
import { blockFacts } from '../model/block.ts';
import { crateInput } from './crate-input.ts';

const HEADER = { hash: 'ab', height: 978_000, time: 1_796_000_000, txCount: 6_789, size: 1_500_000, weight: 3_990_000 };

describe('crateInput', () => {
    it('is an empty crate before a block is known', () => {
        expect(crateInput(null)).toEqual({ height: 0, cubes: 0, bands: null, newCoins: 0, fees: null });
    });

    it('gives every cube a fee band, and the reward as it was paid', () => {
        const detail = {
            height: 978_000,
            pool: 'Example',
            reward: 315_000_000,
            fees: 2_500_000,
            medianFee: 3,
            feeRange: [1, 2, 3, 4, 5, 6, 90],
        };
        const crate = crateInput(blockFacts(HEADER, detail));
        expect(crate.cubes).toBe(3_395);
        expect(crate.bands?.reduce((sum, count) => sum + count, 0)).toBe(crate.cubes);
        expect(crate.newCoins).toBe(312_500_000);
        expect(crate.fees).toBe(2_500_000);
    });

    it('leaves the fees and their bands out when nobody reported them', () => {
        const crate = crateInput(blockFacts(HEADER, null));
        expect(crate.cubes).toBe(3_395);
        expect(crate.bands).toBeNull();
        expect(crate.fees).toBeNull();
    });
});
