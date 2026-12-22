import { describe, expect, it } from 'vitest';
import { blockLayout } from './block.ts';
import type { Gauge, SceneData } from './types.ts';

const WIDE = { width: 640, height: 340, mini: false };
const NARROW = { width: 320, height: 560, mini: false };
const SIZES = [
    { width: 320, height: 160, mini: false },
    { width: 420, height: 330, mini: false },
    { width: 820, height: 560, mini: false },
    { width: 110, height: 70, mini: true },
];

const BANDS = ['Lowest 10%', '10 to 25%', '25 to 50%', '50 to 75%', '75 to 90%', 'Top 10%'].map((name, i) => ({
    name,
    rates: `${i + 1} to ${i + 2}`,
}));

const DATA: Extract<SceneData, { id: 'block' }> = {
    id: 'block',
    squares: 100,
    bands: [10, 15, 25, 25, 15, 10],
    newCoins: 312_500_000,
    fees: 3_636_310,
    labels: {
        key: 'Fee rate paid, sat/vB',
        bands: BANDS,
        reward: 'Reward',
        rewardValue: '3.1614 BTC',
        newCoins: 'New coins 3.125 BTC',
        fees: 'Fees 0.0364 BTC',
    },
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

/** Total area of a band's rects, in squares. */
function bandArea(gauge: Gauge, band: number, pitch: number): number {
    return (
        ['a', 'b', 'c']
            .map((part) => mark(gauge, `b${band}-${part}`))
            .reduce((sum, entry) => sum + (entry ? Number(entry.attrs.width) * Number(entry.attrs.height) : 0), 0) /
        (pitch * pitch)
    );
}

describe('block gauge', () => {
    it('sets the key and the reward closer in a short box, so no label runs out over the words below', () => {
        for (const view of [
            { width: 332, height: 208, mini: false },
            { width: 302, height: 190, mini: false },
        ]) {
            const gauge = blockLayout(DATA, view);
            expect(mark(gauge, 'key')).toBeDefined();
            expect(mark(gauge, 'reward-value')).toBeDefined();
            expect(mark(gauge, 'fees')).toBeDefined();
            expect(mark(gauge, 'new-label')).toBeUndefined();
            for (const { key, tag, attrs } of gauge.marks)
                if (tag === 'text') expect(Number(attrs.y), key).toBeLessThanOrEqual(view.height);
        }
        expect(mark(blockLayout(DATA, WIDE), 'key')).toBeDefined();
        expect(mark(blockLayout(DATA, WIDE), 'new-label')).toBeDefined();
    });

    it('tables the fee bands and the reward for screen readers, and nothing before a block is known', () => {
        const table = blockLayout(DATA, WIDE).table;
        expect(table?.head).toEqual(['Item', 'Value']);
        expect(table?.rows[0]).toEqual(['Fee rate, lowest 10% of transactions', '1 to 2 sat/vB']);
        expect(table?.rows.slice(-3)).toEqual([
            ['Reward', '3.1614 BTC'],
            ['New coins', '3.125 BTC'],
            ['Fees', '0.0363631 BTC'],
        ]);
        expect(blockLayout({ ...DATA, bands: null, fees: null }, WIDE).table?.rows).toEqual([
            ['Reward', '3.1614 BTC'],
            ['New coins', '3.125 BTC'],
            ['Fees', 'Not reported'],
        ]);
        expect(blockLayout({ ...DATA, squares: 0 }, WIDE).table).toBeUndefined();
    });

    it('gives every band exactly its squares, filling from the bottom, lowest rate first', () => {
        const gauge = blockLayout(DATA, WIDE);
        sane(gauge);
        const side = WIDE.height;
        const pitch = side / 10;
        DATA.bands?.forEach((count, band) => {
            expect(bandArea(gauge, band, pitch)).toBeCloseTo(count, 5);
        });
        expect(attr(gauge, 'b0-a', 'y')).toBeCloseTo(side - pitch, 5);
        expect(attr(gauge, 'b5-a', 'y')).toBeLessThan(attr(gauge, 'b0-a', 'y'));
        expect(gauge.summary).toContain('squares=100;cols=10');
    });

    it('cuts the layers into cells, one line between each column and each row', () => {
        const gauge = blockLayout({ ...DATA, squares: 97, bands: [10, 14, 24, 24, 15, 10] }, WIDE);
        expect(gauge.marks.filter((entry) => entry.key.startsWith('v'))).toHaveLength(9);
        expect(gauge.marks.filter((entry) => /^h\d/.test(entry.key))).toHaveLength(9);
    });

    it('keys each band from the top rate down, beside the squares when wide and under them when narrow', () => {
        const wide = blockLayout(DATA, WIDE);
        expect(attr(wide, 'k5', 'y')).toBeLessThan(attr(wide, 'k0', 'y'));
        expect(mark(wide, 'kr5')?.text).toBe('6 to 7');
        expect(attr(wide, 'k0', 'x')).toBeGreaterThan(WIDE.height);
        const narrow = blockLayout(DATA, NARROW);
        expect(attr(narrow, 'k0', 'x')).toBe(0);
        expect(attr(narrow, 'k5', 'y')).toBeGreaterThan(attr(narrow, 'b5-a', 'y'));
        expect(attr(narrow, 'fees-label', 'y')).toBeLessThanOrEqual(NARROW.height);
    });

    it('keeps a big block on a short, wide plot by moving the key beside it', () => {
        const landscape = blockLayout(DATA, { width: 420, height: 300, mini: false });
        expect(landscape.summary).toMatch(/side=(1[5-9]\d|2\d\d|300);/);
        expect(attr(landscape, 'k0', 'x')).toBeGreaterThan(150);
        expect(attr(landscape, 'fees-label', 'y')).toBeLessThanOrEqual(300);
    });

    it('puts the fees label under the new coins label when the two would meet', () => {
        const roomy = blockLayout(DATA, NARROW);
        expect(attr(roomy, 'fees-label', 'y')).toBe(attr(roomy, 'new-label', 'y'));
        const long = { ...DATA.labels, fees: 'Fees 0.05385893 BTC', newCoins: 'New coins 3.125 BTC' };
        const tight = blockLayout({ ...DATA, labels: long }, WIDE);
        expect(attr(tight, 'fees-label', 'y')).toBeGreaterThan(attr(tight, 'new-label', 'y'));
        expect(attr(tight, 'fees-label', 'y')).toBeLessThanOrEqual(WIDE.height);
    });

    it('splits the reward bar by the real share of fees, with a visible sliver when the share is tiny', () => {
        const gauge = blockLayout(DATA, WIDE);
        const width = WIDE.width - attr(gauge, 'well', 'x');
        const fees = attr(gauge, 'fees', 'width');
        expect(fees).toBeCloseTo(Math.max(3, (width * 3_636_310) / 316_136_310), 1);
        expect(attr(gauge, 'new', 'width') + fees).toBeCloseTo(width, 1);
        const big = blockLayout({ ...DATA, fees: 312_500_000 }, WIDE);
        expect(attr(big, 'fees', 'width')).toBeCloseTo(width / 2, 1);
    });

    it('draws plain squares, no key and no fee sliver when the source reported no fees', () => {
        const gauge = blockLayout({ ...DATA, fees: null, bands: null }, WIDE);
        expect(mark(gauge, 'b0-a')?.attrs.class).toBe('g-tone g-tone--plain');
        expect(mark(gauge, 'key')).toBeUndefined();
        expect(mark(gauge, 'fees')).toBeUndefined();
        expect(attr(gauge, 'new', 'width')).toBe(attr(gauge, 'well', 'width'));
    });

    it('shows an empty outline before a block is known', () => {
        const gauge = blockLayout({ ...DATA, squares: 0, bands: null, fees: null }, WIDE);
        expect(mark(gauge, 'ghost')).toBeDefined();
        expect(gauge.marks.some((entry) => entry.key.startsWith('b0'))).toBe(false);
    });

    it('drops labels and cell lines in a thumbnail and stays sane at every size and with odd input', () => {
        const thumb = blockLayout(DATA, SIZES[3] ?? WIDE);
        expect(thumb.marks.some((entry) => entry.tag === 'text' || entry.tag === 'line')).toBe(false);
        for (const size of SIZES) {
            sane(blockLayout(DATA, size));
            sane(blockLayout({ ...DATA, squares: 1, bands: [0, 0, 1, 0, 0, 0] }, size));
            sane(blockLayout({ ...DATA, squares: 4096, bands: [409, 615, 1024, 1024, 614, 410] }, size));
            sane(blockLayout({ ...DATA, squares: 7, bands: [5, 9, 9, 9, 9, 9], newCoins: 0, fees: 0 }, size));
        }
    });
});
