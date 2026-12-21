import { describe, expect, it } from 'vitest';
import { difficultyLayout } from './difficulty.ts';
import type { Gauge, SceneData } from './types.ts';

const DESK = { width: 636, height: 352, mini: false };
const PHONE = { width: 330, height: 384, mini: false };
const SIZES = [
    { width: 320, height: 160, mini: false },
    { width: 420, height: 300, mini: false },
    { width: 900, height: 600, mini: false },
    { width: 300, height: 128, mini: true },
    { width: 60, height: 40, mini: true },
];

const DATA: Extract<SceneData, { id: 'difficulty' }> = {
    id: 'difficulty',
    found: 482,
    expected: 529,
    averageSeconds: 660,
    labels: {
        found: 'Found 482',
        gap: 'Behind the pace 47',
        left: 'Rest of the period 1,487',
        pace: 'Average time between blocks',
        average: '11 min 0 s',
        target: '10 min target',
    },
};

const mark = (gauge: Gauge, key: string) => gauge.marks.find((entry) => entry.key === key);
const attr = (gauge: Gauge, key: string, name: string) => Number(mark(gauge, key)?.attrs[name]);

/** Squares covered by a run's rects. */
function squares(gauge: Gauge, run: string): number {
    const pitch = Number(/pitch=([\d.]+)/.exec(gauge.summary)?.[1]);
    return (
        ['a', 'b', 'c']
            .map((part) => mark(gauge, `${run}-${part}`))
            .reduce((sum, entry) => sum + (entry ? Number(entry.attrs.width) * Number(entry.attrs.height) : 0), 0) /
        (pitch * pitch)
    );
}

function sane(gauge: Gauge): void {
    const keys = new Set<string>();
    for (const entry of gauge.marks) {
        expect(keys.has(entry.key), `duplicate ${entry.key}`).toBe(false);
        keys.add(entry.key);
        for (const value of Object.values(entry.attrs)) {
            if (typeof value === 'number') expect(Number.isFinite(value)).toBe(true);
        }
    }
}

describe('difficulty gauge', () => {
    it('never draws one part of the key over the next, at the widest its letters get', () => {
        const letter = 12 * 0.63;
        for (const width of [320, 440, 496, 640, 900]) {
            const gauge = difficultyLayout(DATA, { width, height: 360, mini: false });
            const parts = ['found', 'gap', 'left'].map((key) => ({
                from: attr(gauge, `k-${key}`, 'x'),
                line: attr(gauge, `k-${key}`, 'y'),
                to: attr(gauge, `kt-${key}`, 'x') + DATA.labels[key as 'found' | 'gap' | 'left'].length * letter,
            }));
            parts.slice(1).forEach((part, i) => {
                const before = parts[i];
                if (before && before.line === part.line) expect(part.from).toBeGreaterThan(before.to);
            });
        }
    });

    it('tables the same counts the squares show, and the average time against the target', () => {
        expect(difficultyLayout(DATA, DESK).table?.rows).toEqual([
            ['Blocks found', '482'],
            ['Behind a 10-minute pace', '47'],
            ['Rest of the period', '1,487'],
            ['Average time between blocks', '11 min 0 s'],
            ['Target', '10 min'],
        ]);
        expect(difficultyLayout({ ...DATA, expected: 470, averageSeconds: null }, DESK).table?.rows).toEqual([
            ['Blocks found', '482'],
            ['Ahead of a 10-minute pace', '12'],
            ['Rest of the period', '1,534'],
        ]);
        expect(difficultyLayout({ ...DATA, labels: { ...DATA.labels, found: '' } }, DESK).table).toBeUndefined();
    });

    it('lays all 2,016 blocks out as a full rectangle and colours exactly the found ones and the ones behind', () => {
        for (const view of [DESK, PHONE]) {
            const gauge = difficultyLayout(DATA, view);
            sane(gauge);
            const [, cols] = /cols=(\d+)/.exec(gauge.summary) ?? [];
            expect(2016 % Number(cols)).toBe(0);
            expect(squares(gauge, 'found')).toBeCloseTo(482, 5);
            expect(squares(gauge, 'behind')).toBeCloseTo(47, 5);
            expect(mark(gauge, 'ahead-a')).toBeUndefined();
        }
    });

    it('marks blocks found ahead of the ten-minute pace in their own colour', () => {
        const gauge = difficultyLayout({ ...DATA, found: 600, expected: 560 }, DESK);
        expect(squares(gauge, 'found')).toBeCloseTo(560, 5);
        expect(squares(gauge, 'ahead')).toBeCloseTo(40, 5);
        expect(mark(gauge, 'behind-a')).toBeUndefined();
    });

    it('uses whole-pixel squares and keeps the key and the bar to the grid width', () => {
        const gauge = difficultyLayout(DATA, DESK);
        const pitch = Number(/pitch=([\d.]+)/.exec(gauge.summary)?.[1]);
        expect(Number.isInteger(pitch)).toBe(true);
        const grid = attr(gauge, 'well', 'width');
        expect(attr(gauge, 'pace-well', 'width')).toBeCloseTo(grid, 5);
        expect(attr(gauge, 'pace-well', 'x')).toBeCloseTo(attr(gauge, 'well', 'x'), 5);
        expect(attr(gauge, 'target-label', 'y')).toBeLessThanOrEqual(DESK.height);
    });

    it('puts the 10-minute target where 600 seconds falls on the bar', () => {
        const gauge = difficultyLayout(DATA, DESK);
        const x = attr(gauge, 'pace-well', 'x');
        const width = attr(gauge, 'pace-well', 'width');
        const most = Math.max(900, 660 * 1.25);
        expect(attr(gauge, 'target', 'x1')).toBeCloseTo(x + (600 / most) * width, 1);
        expect(attr(gauge, 'pace-bar', 'width')).toBeCloseTo((660 / most) * width, 1);
    });

    it('without an estimate shows only the found blocks, no gap and no bar', () => {
        const gauge = difficultyLayout(
            { ...DATA, expected: null, averageSeconds: null, labels: { ...DATA.labels, gap: '', average: '' } },
            DESK,
        );
        expect(squares(gauge, 'found')).toBeCloseTo(482, 5);
        expect(mark(gauge, 'behind-a')).toBeUndefined();
        expect(mark(gauge, 'pace-bar')).toBeUndefined();
        expect(mark(gauge, 'k-gap')).toBeUndefined();
    });

    it('drops labels in a thumbnail and stays sane at every size and with odd input', () => {
        const thumb = difficultyLayout(DATA, SIZES[3] ?? DESK);
        expect(thumb.marks.some((entry) => entry.tag === 'text')).toBe(false);
        for (const size of SIZES) {
            sane(difficultyLayout(DATA, size));
            sane(difficultyLayout({ ...DATA, found: 1, expected: 0 }, size));
            sane(difficultyLayout({ ...DATA, found: 2016, expected: 2016 }, size));
            sane(difficultyLayout({ ...DATA, found: 5000, expected: Number.NaN, averageSeconds: 4000 }, size));
        }
    });
});
