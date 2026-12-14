import { describe, expect, it } from 'vitest';
import type { Tip } from '../../data/height.ts';
import { MAX_SUPPLY, supplyAt } from '../../model/supply.ts';
import { arrivalLine, CUBE_SATS, cubeFilledAt, supplyLines, tipAge, tipLine } from './counter.ts';
import { lastBlockLine } from './last-block.ts';

const NOW = Date.UTC(2026, 9, 30, 18, 0, 0);

function tip(over: Partial<Tip>): Tip {
    return {
        height: 973_854,
        time: NOW / 1000 - 252,
        source: 'live',
        api: 'mempool.space',
        checkedAt: NOW,
        seenAt: NOW,
        blocks: [],
        blocksAt: null,
        ...over,
    };
}

describe('lastBlockLine', () => {
    it('gives an age for a live tip only', () => {
        expect(lastBlockLine(tip({}), NOW)).toBe('4 min 12 s ago');
        expect(lastBlockLine(tip({ source: 'offline' }), NOW)).toBe('Time not known');
        expect(lastBlockLine(tip({ source: 'checking' }), NOW)).toBe('Counting');
        expect(lastBlockLine(tip({ time: null }), NOW)).toBe('Time not known');
    });
});

describe('tipAge', () => {
    it('counts from the block timestamp', () => {
        expect(tipAge(tip({ seenAt: NOW }), NOW)).toBe('4 min 12 s');
    });

    it('counts from when the block was first seen if its timestamp is ahead of the clock', () => {
        expect(tipAge(tip({ time: NOW / 1000 + 600, seenAt: NOW - 30_000 }), NOW)).toBe('30 s');
    });

    it('has no age without a timestamp', () => {
        expect(tipAge(tip({ time: null }), NOW)).toBeNull();
    });
});

describe('tipLine', () => {
    it('labels live, checking and offline heights differently', () => {
        expect(tipLine(tip({}), NOW)).toBe('Block 973,854: 3.125 BTC issued, 4 min 12 s ago.');
        expect(tipLine(tip({ source: 'checking' }), NOW)).toBe('Estimated block 973,854. Checking the latest block.');
        expect(tipLine(tip({ source: 'offline' }), NOW)).toBe(
            'Estimated, offline: block 973,854, assuming a block every 10 minutes.',
        );
    });
});

describe('arrivalLine', () => {
    it('announces one block or a run of missed blocks', () => {
        expect(arrivalLine(973_855, 1)).toBe('Block 973,855: 3.125 BTC issued.');
        expect(arrivalLine(973_857, 3)).toBe('Blocks 973,855 to 973,857: 9.375 BTC issued.');
    });

    it('adds across a halving using each block’s own subsidy', () => {
        expect(arrivalLine(1_050_000, 2)).toBe('Blocks 1,049,999 to 1,050,000: 4.6875 BTC issued.');
    });
});

describe('supplyLines', () => {
    it('shows whole bitcoin mined and the blocks to the next halving', () => {
        expect(supplyLines(1_049_999)).toEqual(['20,343,750 of 21,000,000 BTC mined', 'Next halving in 1 block']);
        expect(supplyLines(840_000)).toEqual(['19,687,503 of 21,000,000 BTC mined', 'Next halving in 210,000 blocks']);
    });
});

describe('cubeFilledAt', () => {
    it('finds the first block that completes the cube being mined, across a halving too', () => {
        for (const height of [0, 199, 200, 209_990, 875_000, 979_725]) {
            const filled = cubeFilledAt(height);
            if (filled === null) throw new Error(`no cube ends after ${height}`);
            const cube = Math.floor(supplyAt(height).issued / CUBE_SATS);
            expect(Math.floor(supplyAt(filled).issued / CUBE_SATS)).toBe(cube + 1);
            expect(Math.floor(supplyAt(filled - 1).issued / CUBE_SATS)).toBe(cube);
        }
    });

    it('says the last cube never fills, since the schedule stops short of 21 million', () => {
        expect(MAX_SUPPLY % CUBE_SATS).not.toBe(0);
        expect(cubeFilledAt(6_929_999)).toBeNull();
        expect(cubeFilledAt(2_400_000)).toBeNull();
    });
});
