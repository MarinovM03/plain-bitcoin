import { describe, expect, it } from 'vitest';
import { blockLayout } from './block.ts';
import type { Gauge, SceneData } from './types.ts';

const VIEW = { width: 520, height: 300, mini: false };
const SIZES = [
    { width: 320, height: 160, mini: false },
    { width: 820, height: 560, mini: false },
    { width: 110, height: 70, mini: true },
];

const LABELS = {
    reward: 'Reward',
    rewardValue: '3.1614 BTC',
    newCoins: 'New coins 3.125 BTC',
    fees: 'Fees 0.0364 BTC',
    range: 'Fee rates paid, sat/vB',
    low: '1.5',
    median: 'Median 3',
    high: '141',
};

const DATA: SceneData = {
    id: 'block',
    newCoins: 312_500_000,
    fees: 3_636_310,
    range: [1.52, 2, 2.08, 3, 4, 5.03, 140.73],
    labels: LABELS,
};

const mark = (gauge: Gauge, key: string) => gauge.marks.find((entry) => entry.key === key);
const attr = (gauge: Gauge, key: string, name: string) => Number(mark(gauge, key)?.attrs[name]);

function sane(gauge: Gauge): void {
    const keys = new Set<string>();
    for (const entry of gauge.marks) {
        expect(keys.has(entry.key), `duplicate ${entry.key}`).toBe(false);
        keys.add(entry.key);
        for (const [name, value] of Object.entries(entry.attrs)) {
            if (typeof value === 'number') expect(Number.isFinite(value), `${entry.key}.${name}`).toBe(true);
        }
    }
}

describe('block gauge', () => {
    it('splits the bar by the real share of fees, with a visible sliver when the share is tiny', () => {
        const gauge = blockLayout(DATA, VIEW);
        sane(gauge);
        const fees = attr(gauge, 'fees', 'width');
        expect(fees).toBeCloseTo(Math.max(3, (VIEW.width * 3_636_310) / 316_136_310), 1);
        expect(attr(gauge, 'new', 'width') + fees).toBeCloseTo(VIEW.width, 1);
        const big = blockLayout({ ...DATA, fees: 312_500_000 }, VIEW);
        expect(attr(big, 'fees', 'width')).toBeCloseTo(VIEW.width / 2, 1);
    });

    it('puts the fee rates on a log scale with the median between the ends', () => {
        const gauge = blockLayout(DATA, VIEW);
        const median = attr(gauge, 'median', 'cx');
        const expected = ((Math.log(3) - Math.log(1.52)) / (Math.log(140.73) - Math.log(1.52))) * VIEW.width;
        expect(median).toBeCloseTo(expected, 0);
        expect(attr(gauge, 'band', 'x')).toBeLessThan(median);
        expect(mark(gauge, 'range-median')?.text).toBe('Median 3');
        expect(mark(gauge, 'range-high')?.text).toBe('141');
    });

    it('keeps the fee strip right under the reward in a tall box, the pair centred', () => {
        const tall = { width: 520, height: 560, mini: false };
        const gauge = blockLayout(DATA, tall);
        const under = attr(gauge, 'fees-label', 'y');
        const title = attr(gauge, 'range', 'y');
        expect(title - under).toBeLessThan(40);
        const above = attr(gauge, 'reward', 'y');
        const below = tall.height - attr(gauge, 'range-high', 'y');
        expect(Math.abs(above - below)).toBeLessThan(30);
    });

    it('draws only new coins, and no fee sliver, when the source reported no fees', () => {
        const gauge = blockLayout({ ...DATA, fees: null, range: null }, VIEW);
        expect(attr(gauge, 'new', 'width')).toBe(VIEW.width);
        expect(mark(gauge, 'fees')).toBeUndefined();
        expect(mark(gauge, 'median')).toBeUndefined();
    });

    it('drops the labels in a thumbnail and stays sane at every size and with odd input', () => {
        expect(blockLayout(DATA, SIZES[2] ?? VIEW).marks.some((entry) => entry.tag === 'text')).toBe(false);
        for (const size of SIZES) {
            sane(blockLayout(DATA, size));
            sane(blockLayout({ ...DATA, range: [0, 0] }, size));
            sane(blockLayout({ ...DATA, newCoins: 0, fees: 0, range: [Number.NaN, 5] }, size));
        }
    });
});
