import { describe, expect, it } from 'vitest';
import { HALVING_INTERVAL } from '../model/supply.ts';
import { fitCells, run } from './cells.ts';
import { machineLayout, STAIRS, SUPPLY_SQUARES } from './machines.ts';
import type { Gauge, SceneData } from './types.ts';

const SIZES = [
    { width: 302, height: 190, mini: false },
    { width: 734, height: 823, mini: false },
    { width: 110, height: 40, mini: false },
];

const attr = (gauge: Gauge, key: string, name: string) =>
    Number(gauge.marks.find((mark) => mark.key === key)?.attrs[name]);
const words = (gauge: Gauge) => gauge.marks.flatMap((mark) => mark.text ?? []).join(' | ');

/** Area drawn under a run's keys, in squares. */
function squares(gauge: Gauge, name: string): number {
    const pitch = Math.min(
        ...gauge.marks.filter((mark) => mark.key.startsWith('well-')).map((mark) => Number(mark.attrs.height)),
    );
    const area = gauge.marks
        .filter((mark) => mark.key.startsWith(`${name}-`))
        .reduce((sum, mark) => sum + Number(mark.attrs.width) * Number(mark.attrs.height), 0);
    return Math.round(area / pitch ** 2);
}

const DATA: SceneData[] = [
    { id: 'miner', needed: 78, best: 17 },
    { id: 'left', issued: 0.957 },
    { id: 'convert', sats: 1302 },
    { id: 'halving', height: 974_008 },
    { id: 'tx', floors: [4.2, 2.1, 1.01], fills: [1, 1, 0.64], slab: 2 },
    { id: 'waiting' },
];
const BROKEN: SceneData[] = [
    { id: 'miner', needed: Number.NaN, best: Number.NaN },
    { id: 'left', issued: Number.POSITIVE_INFINITY },
    { id: 'convert', sats: Number.NaN },
    { id: 'halving', height: -5 },
    { id: 'tx', floors: [Number.NaN], fills: [], slab: null },
];

describe('the flat drawings of the machines', () => {
    it('stay inside their box with finite numbers and unique keys, whatever the size or the data', () => {
        for (const data of [...DATA, ...BROKEN]) {
            for (const view of SIZES) {
                const gauge = machineLayout(data, view);
                expect(gauge.marks.length, data.id).toBeGreaterThan(0);
                expect(new Set(gauge.marks.map((mark) => mark.key)).size).toBe(gauge.marks.length);
                for (const { key, tag, attrs } of gauge.marks) {
                    for (const [name, value] of Object.entries(attrs))
                        if (typeof value === 'number') expect(Number.isFinite(value), `${key}.${name}`).toBe(true);
                    if (tag !== 'rect') continue;
                    expect(Number(attrs.x)).toBeGreaterThanOrEqual(0);
                    expect(Number(attrs.x) + Number(attrs.width)).toBeLessThanOrEqual(view.width + 0.1);
                    expect(Number(attrs.y) + Number(attrs.height)).toBeLessThanOrEqual(view.height + 0.1);
                }
            }
        }
    });

    it('lights one square per zero bit of the best hash, out of the bits a block needs', () => {
        const gauge = machineLayout({ id: 'miner', needed: 78, best: 17 }, SIZES[0] as (typeof SIZES)[0]);
        expect(squares(gauge, 'well')).toBe(78);
        expect(squares(gauge, 'best')).toBe(17);
        expect(words(gauge)).toBe('Best: 17 zero bits | 78 win a block');
        const none = machineLayout({ id: 'miner', needed: 78, best: -1 }, SIZES[0] as (typeof SIZES)[0]);
        expect(squares(none, 'best')).toBe(0);
        expect(words(none)).toContain('No hashes yet');
    });

    it('fills the supply to the share mined, and all of it at the end', () => {
        const at = (issued: number) => machineLayout({ id: 'left', issued }, SIZES[0] as (typeof SIZES)[0]).summary;
        expect(at(0.957)).toBe(`mined=200;of=${SUPPLY_SQUARES}`);
        expect(at(1)).toBe(`mined=210;of=${SUPPLY_SQUARES}`);
    });

    it('draws each halving step half as high as the one before, and the era now as far as it has come', () => {
        const gauge = machineLayout({ id: 'halving', height: HALVING_INTERVAL * 4.5 }, {
            ...SIZES[1],
            mini: false,
        } as never);
        for (let i = 1; i < 6; i += 1)
            expect(attr(gauge, `step${i}`, 'height')).toBeCloseTo(attr(gauge, `step${i - 1}`, 'height') / 2, 1);
        expect(attr(gauge, 'now', 'width')).toBeCloseTo(attr(gauge, 'step4', 'width') / 2, 1);
        expect(words(gauge)).toContain('3.125 BTC a block now');
        expect(machineLayout({ id: 'halving', height: 9e9 }, SIZES[0] as never).summary).toBe(`era=${STAIRS};done=100`);
    });

    it('says it waits for live data instead of drawing a line of blocks it does not have', () => {
        const gauge = machineLayout({ id: 'tx', floors: [], fills: [], slab: null }, SIZES[0] as never);
        expect(gauge.summary).toBe('waiting');
        expect(words(gauge)).toBe('Waiting for live data');
    });
});

describe('cells', () => {
    it('fits every square into the room, and draws a run as at most three rects', () => {
        for (const total of [1, 78, 79, 210, 1000]) {
            const shape = fitCells(total, 302, 160);
            expect(shape.cols * shape.rows).toBeGreaterThanOrEqual(total);
            expect(shape.cols * shape.pitch).toBeLessThanOrEqual(302);
            expect(shape.rows * shape.pitch).toBeLessThanOrEqual(160);
            expect(run('r', 0, total, shape, 0, 0, 'x').length).toBeLessThanOrEqual(3);
        }
    });
});
